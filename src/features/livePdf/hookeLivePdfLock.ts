import type { Notebook, NotePage, StrokeObject } from '../../types/note';

let baselineNotebookSnapshot: Notebook | null = null;

export function setLivePdfBaselineNotebookSnapshot(nb: Notebook | null): void {
  baselineNotebookSnapshot = nb;
}

export function getLivePdfBaselinePage(pageId: string): NotePage | null {
  if (!baselineNotebookSnapshot) return null;
  return baselineNotebookSnapshot.pages.find((p) => p.id === pageId) || null;
}

/**
 * Returns true when a page represents a Hooke's Law multi-spring / table-diagram experiment.
 */
export function isHookeMultiSpringPage(page: NotePage | null | undefined): boolean {
  if (!page) return false;
  const springCount = (page.strokes || []).filter((s) => s.shapeType === 'spring').length;
  if (springCount >= 2) return true;
  return (page.springSims || []).some(
    (sm) => Boolean(sm.showHookeCanvasTable) || Boolean(sm.graphs?.hooke?.visible)
  );
}

function getStrokeBBox(s: StrokeObject): { minX: number; maxX: number; minY: number; maxY: number } {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of s.points || []) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, maxX, minY, maxY };
}

function getChainRootWeightId(page: NotePage, weightId: string): string {
  const visited = new Set<string>();
  let cur = weightId;
  while (cur && !visited.has(cur)) {
    visited.add(cur);
    const st = (page.strokes || []).find((s) => s.id === cur);
    if (!st || !st.attachedToWeightId) break;
    cur = st.attachedToWeightId;
  }
  return cur;
}

function getAttachedWeightCountForSpring(page: NotePage, springStrokeId: string): number {
  const sim = (page.springSims || []).find((sm) => sm.eqSpringStrokeId === springStrokeId);
  if (!sim || !sim.massStrokeId) return 0;
  const rootExists = (page.strokes || []).some((s) => s.id === sim.massStrokeId);
  if (!rootExists) return 0;
  const visited = new Set<string>();
  const queue = [sim.massStrokeId];
  while (queue.length > 0) {
    const id = queue.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);
    for (const s of page.strokes || []) {
      if (s.attachedToWeightId === id && !visited.has(s.id)) {
        queue.push(s.id);
      }
    }
  }
  return visited.size;
}

/**
 * Returns the original springStrokeId that a weight belonged to in the teacher's initial Live PDF snapshot.
 * Used in Hooke's Law Live PDF so each weight only magnet-snaps back to its own home spring.
 */
export function getWeightHomeSpringId(pageId: string, weightStrokeId: string): string | null {
  const basePage = getLivePdfBaselinePage(pageId);
  if (!basePage) return null;
  const rootId = getChainRootWeightId(basePage, weightStrokeId);
  const sim = (basePage.springSims || []).find((sm) => sm.massStrokeId === rootId);
  return sim?.eqSpringStrokeId || null;
}

/**
 * In Hooke's Law Live PDF, hides elongation annotations (`l₁`, `l₂`, `l₃` & dashed elongation lines)
 * belonging to any spring whose current hanging weight count differs from the teacher's initial state.
 * Re-attaching the original weights (or pressing Reset) restores them immediately.
 */
export function computeHiddenHookeAnnotationIds(currentPage: NotePage): Set<string> {
  const hidden = new Set<string>();
  const basePage = getLivePdfBaselinePage(currentPage.id);
  if (!basePage || !isHookeMultiSpringPage(basePage)) return hidden;

  const baseSprings = (basePage.strokes || []).filter((s) => s.shapeType === 'spring');
  if (baseSprings.length === 0) return hidden;

  // Estimate natural L0 bottom Y from the unloaded spring (0 weights), if present
  let l0BottomY = Infinity;
  for (const sp of baseSprings) {
    const cnt = getAttachedWeightCountForSpring(basePage, sp.id);
    if (cnt === 0) {
      const sb = getStrokeBBox(sp);
      if (Number.isFinite(sb.maxY)) {
        l0BottomY = Math.min(l0BottomY, sb.maxY);
      }
    }
  }

  for (const sp of baseSprings) {
    const baseCount = getAttachedWeightCountForSpring(basePage, sp.id);
    if (baseCount <= 0) continue;
    const curCount = getAttachedWeightCountForSpring(currentPage, sp.id);
    if (curCount === baseCount) continue;

    // This spring has had weights removed/changed — hide its color-matched l_i labels & vertical dashed lines
    const basePointer = (basePage.strokes || []).find(
      (s) => s.attachedToSpringId === sp.id && s.shapeType === 'spring-pointer'
    );
    const spBox = getStrokeBBox(sp);
    const spCx = (spBox.minX + spBox.maxX) / 2;
    const ptrColor = (basePointer?.color || '').toLowerCase();
    const zoneTopY = Number.isFinite(l0BottomY) ? l0BottomY - 14 : spBox.minY;
    const zoneBotY = spBox.maxY + 22;

    for (const s of currentPage.strokes || []) {
      if (
        s.shapeType === 'spring' ||
        s.shapeType === 'hooked-weight' ||
        s.shapeType === 'spring-pointer' ||
        s.springSupport
      ) {
        continue;
      }
      const sColor = (s.color || '').toLowerCase();
      if (!ptrColor || sColor !== ptrColor) continue;
      const b = getStrokeBBox(s);
      if (!Number.isFinite(b.minX)) continue;
      const cx = (b.minX + b.maxX) / 2;
      const cy = (b.minY + b.maxY) / 2;
      if (cy >= zoneTopY && cy <= zoneBotY && cx >= spCx - 35 && cx <= spCx + 140) {
        hidden.add(s.id);
      }
    }
  }

  return hidden;
}
