import type { StrokeObject } from '../../../types/note';

export interface SpringTerminalInfo {
  startTerm: { x: number; y: number };
  endTerm: { x: number; y: number };
  length: number;
}

export interface SpringPerpSupportHit {
  supportStrokeId: string;
  fixedEnd: 'start' | 'end';
  attachPt: { x: number; y: number };
  segP0: { x: number; y: number };
  segP1: { x: number; y: number };
  dist: number;
}

export const SPRING_MASS_SHAPE_TYPES: readonly string[] = [
  'hooked-weight',
  'rectangle',
  'ellipse',
  'circle',
  'parallelogram',
  'trapezoid',
  'triangle',
  'cuboid',
  'sphere',
  'cylinder',
  'shaded-cuboid',
  'shaded-cylinder',
  'shaded-sphere',
  'shaded-pyramid',
];

function isCandidateSupportStroke(cand: StrokeObject, excludeIds: Set<string>): boolean {
  if (excludeIds.has(cand.id)) return false;
  if (cand.shapeType === 'spring') return false;
  if (cand.arrowStart || cand.arrowEnd || cand.shapeType === 'arrow' || cand.shapeType === 'double-arrow') {
    return false;
  }
  if (cand.groupId?.startsWith('math-graph-grp-') || cand.groupId?.startsWith('wave-axes-')) {
    return false;
  }
  if (!cand.points || cand.points.length < 2) return false;
  // Support walls/ceilings/floors: straight lines, L-shaped polylines, wedges, platforms, or freehand wall lines
  return (
    cand.shapeType === 'line' ||
    cand.shapeType === 'shaded-floor' ||
    cand.shapeType === 'shaded-wedge' ||
    cand.shapeType === 'incline-wedge' ||
    !cand.shapeType
  );
}

/**
 * Finds the closest segment on `strokes` that is roughly PERPENDICULAR (transverse, |dot| <= maxParallelDot)
 * to the spring axis (`sAx, sAy`) for a single spring terminal point.
 *
 * This prevents a horizontal floor running underneath a horizontal spring (|dot| ≈ 1.0)
 * from ever hijacking the spring anchor away from the vertical wall (|dot| ≈ 0.0),
 * and supports L-shaped wall+floor polylines by inspecting every individual segment.
 */
export function findPerpendicularSupportForTerminal(
  term: { x: number; y: number },
  fixedEnd: 'start' | 'end',
  springAxisX: number,
  springAxisY: number,
  strokes: StrokeObject[],
  excludeIds: Set<string>,
  maxDistPx: number,
  maxParallelDot = 0.6
): SpringPerpSupportHit | null {
  let best: SpringPerpSupportHit | null = null;

  for (const cand of strokes) {
    if (!isCandidateSupportStroke(cand, excludeIds)) continue;
    const pts = cand.points;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const sdx = p1.x - p0.x;
      const sdy = p1.y - p0.y;
      const segLen = Math.hypot(sdx, sdy);
      if (segLen < 24) continue;

      const tx = sdx / segLen;
      const ty = sdy / segLen;
      // Ignore segments roughly parallel to the spring (e.g. horizontal sliding floor under a horizontal spring!)
      if (Math.abs(tx * springAxisX + ty * springAxisY) > maxParallelDot) {
        continue;
      }

      const segLenSq = segLen * segLen;
      const tRaw = ((term.x - p0.x) * sdx + (term.y - p0.y) * sdy) / segLenSq;
      if (tRaw < -0.08 || tRaw > 1.08) continue;
      const tClamped = Math.max(0, Math.min(1, tRaw));
      const projX = p0.x + tClamped * sdx;
      const projY = p0.y + tClamped * sdy;
      const d = Math.hypot(term.x - projX, term.y - projY);

      if (d <= maxDistPx && (!best || d < best.dist)) {
        best = {
          supportStrokeId: cand.id,
          fixedEnd,
          attachPt: { x: projX, y: projY },
          segP0: p0,
          segP1: p1,
          dist: d,
        };
      }
    }
  }

  return best;
}

/**
 * Finds the best perpendicular support hit across BOTH terminals of a dragged spring
 * (used by the live `spring-to-support` magnet while dragging a spring).
 */
export function findBestPerpendicularSupportForSpring(
  startTerm: { x: number; y: number },
  endTerm: { x: number; y: number },
  strokes: StrokeObject[],
  excludeIds: Set<string>,
  maxDistPx = 14
): SpringPerpSupportHit | null {
  const len = Math.hypot(endTerm.x - startTerm.x, endTerm.y - startTerm.y);
  if (len < 1e-4) return null;
  const sAx = (endTerm.x - startTerm.x) / len;
  const sAy = (endTerm.y - startTerm.y) / len;

  const hitStart = findPerpendicularSupportForTerminal(
    startTerm,
    'start',
    sAx,
    sAy,
    strokes,
    excludeIds,
    maxDistPx
  );
  const hitEnd = findPerpendicularSupportForTerminal(
    endTerm,
    'end',
    sAx,
    sAy,
    strokes,
    excludeIds,
    maxDistPx
  );

  if (hitStart && hitEnd) {
    return hitStart.dist <= hitEnd.dist ? hitStart : hitEnd;
  }
  return hitStart || hitEnd;
}

/**
 * Resolves the true `fixedEnd` and optional `supportStrokeId` when attaching a mass to a spring
 * (both during live magnetic hover and on explicit "+ Νέο Ελατήριο" Lasso registration).
 *
 * Guarantees:
 * 1. Stale or parallel-floor `springSupport` records are discarded if no perpendicular support
 *    segment actually touches that terminal.
 * 2. Perpendicular walls/ceilings (including the vertical leg of an L-shaped wall+floor polyline!)
 *    correctly lock `fixedEnd` to the anchored wall side.
 * 3. When neither (or both) ends touch a perpendicular wall, `fixedEnd` is ALWAYS chosen as the
 *    terminal FARTHER from `massCenter`, so the mass attaches to the end it approaches instead of
 *    ever teleporting to the opposite side!
 */
export function resolveFixedEndForMassAttachment(
  springStroke: StrokeObject,
  info: SpringTerminalInfo,
  massCenter: { x: number; y: number },
  strokes: StrokeObject[],
  excludeIds: Set<string>,
  preferredFixedEnd?: 'start' | 'end'
): { fixedEnd: 'start' | 'end'; supportStrokeId?: string } {
  const len = Math.max(1e-4, info.length);
  const sAx = (info.endTerm.x - info.startTerm.x) / len;
  const sAy = (info.endTerm.y - info.startTerm.y) / len;

  // 1. Validate stored springSupport (must still have a perpendicular segment touching that terminal!)
  if (springStroke.springSupport?.supportStrokeId && springStroke.springSupport.fixedEnd) {
    const supStroke = strokes.find((s) => s.id === springStroke.springSupport!.supportStrokeId);
    if (supStroke) {
      const storedEnd = springStroke.springSupport.fixedEnd;
      const storedTerm = storedEnd === 'start' ? info.startTerm : info.endTerm;
      const validHit = findPerpendicularSupportForTerminal(
        storedTerm,
        storedEnd,
        sAx,
        sAy,
        [supStroke],
        excludeIds,
        28
      );
      if (validHit) {
        return { fixedEnd: storedEnd, supportStrokeId: supStroke.id };
      }
    }
  }

  // 2. Scan page for a perpendicular wall/ceiling touching either terminal (<= 28px)
  const hitStart = findPerpendicularSupportForTerminal(
    info.startTerm,
    'start',
    sAx,
    sAy,
    strokes,
    excludeIds,
    28
  );
  const hitEnd = findPerpendicularSupportForTerminal(
    info.endTerm,
    'end',
    sAx,
    sAy,
    strokes,
    excludeIds,
    28
  );

  if (hitStart && !hitEnd) {
    return { fixedEnd: 'start', supportStrokeId: hitStart.supportStrokeId };
  }
  if (hitEnd && !hitStart) {
    return { fixedEnd: 'end', supportStrokeId: hitEnd.supportStrokeId };
  }

  // 3. Fallback (neither or both ends near a wall): prefer the end FARTHER from the mass!
  const dStartToMass = Math.hypot(
    info.startTerm.x - massCenter.x,
    info.startTerm.y - massCenter.y
  );
  const dEndToMass = Math.hypot(
    info.endTerm.x - massCenter.x,
    info.endTerm.y - massCenter.y
  );

  if (Math.abs(dStartToMass - dEndToMass) > 8) {
    const resolvedEnd: 'start' | 'end' = dStartToMass >= dEndToMass ? 'start' : 'end';
    const matchingHit = resolvedEnd === 'start' ? hitStart : hitEnd;
    return { fixedEnd: resolvedEnd, supportStrokeId: matchingHit?.supportStrokeId };
  }

  if (preferredFixedEnd) {
    const matchingHit = preferredFixedEnd === 'start' ? hitStart : hitEnd;
    return { fixedEnd: preferredFixedEnd, supportStrokeId: matchingHit?.supportStrokeId };
  }

  const defaultEnd: 'start' | 'end' = dStartToMass >= dEndToMass ? 'start' : 'end';
  return {
    fixedEnd: defaultEnd,
    supportStrokeId: (defaultEnd === 'start' ? hitStart : hitEnd)?.supportStrokeId,
  };
}

/** Returns true when a spring axis is predominantly horizontal (Horizontal SHM / Οριζόντια Ταλάντωση). */
export function isHorizontalSpringAxis(ux: number, uy: number): boolean {
  return Math.abs(ux) > Math.abs(uy) * 1.15;
}

/**
 * Syncs `baseMassWidthPx`, `baseMassHeightPx`, and `massPerpOffsetPx` on any `SpringSimConfig`
 * whose `massStrokeId` was just resized/adjusted by the user via Lasso, so subsequent pointer drags
 * or oscillation frames NEVER revert the mass block back to its old dimensions or push it off the floor!
 */
export function syncSpringSimsAfterMassTransform(
  page: import('../../../types/note').NotePage,
  transformedStrokeIds: string[],
  getStrokeBounds: (s: StrokeObject) => { minX: number; minY: number; maxX: number; maxY: number },
  getSpringTerminalsAndWidthVec: (s: StrokeObject) => SpringTerminalInfo,
  getWeightChainIds: (page: import('../../../types/note').NotePage, rootId: string) => string[]
): { changed: boolean; nextSpringSims: import('../../../types/note').SpringSimConfig[] } {
  const sims = page.springSims || [];
  if (sims.length === 0 || transformedStrokeIds.length === 0) {
    return { changed: false, nextSpringSims: sims };
  }
  const idSet = new Set(transformedStrokeIds);
  let changed = false;

  const nextSpringSims = sims.map((sm) => {
    if (!idSet.has(sm.massStrokeId)) return sm;
    const massSt = page.strokes.find((s) => s.id === sm.massStrokeId);
    const eqSp = page.strokes.find((s) => s.id === sm.eqSpringStrokeId);
    if (!massSt || !eqSp || massSt.shapeType === 'hooked-weight') return sm;

    const mb = getStrokeBounds(massSt);
    const curW = Math.max(16, mb.maxX - mb.minX);
    const curH = Math.max(16, mb.maxY - mb.minY);
    const curCx = (mb.minX + mb.maxX) * 0.5;
    const curCy = (mb.minY + mb.maxY) * 0.5;

    const chainLen = getWeightChainIds(page, massSt.id).length;
    const scaleM = chainLen > 1 ? 1.0 : Math.pow(Math.max(0.2, sm.mass), 0.38);
    const nextBaseW = Math.max(16, curW / scaleM);
    const nextBaseH = Math.max(16, curH / scaleM);

    const spInfo = getSpringTerminalsAndWidthVec(eqSp);
    const fixedPt = sm.fixedEnd === 'start' ? spInfo.startTerm : spInfo.endTerm;
    const freePt = sm.fixedEnd === 'start' ? spInfo.endTerm : spInfo.startTerm;
    const dLen = Math.max(12, Math.hypot(freePt.x - fixedPt.x, freePt.y - fixedPt.y));
    const ux = (freePt.x - fixedPt.x) / dLen;
    const uy = (freePt.y - fixedPt.y) / dLen;
    const perpX = -uy;
    const perpY = ux;
    const rawPerpOffset = (curCx - freePt.x) * perpX + (curCy - freePt.y) * perpY;
    const nextPerpOffset = Math.abs(rawPerpOffset) < 1.5 ? 0 : Math.round(rawPerpOffset * 10) / 10;

    if (
      Math.abs(nextBaseW - sm.baseMassWidthPx) > 0.4 ||
      Math.abs(nextBaseH - sm.baseMassHeightPx) > 0.4 ||
      Math.abs(nextPerpOffset - (sm.massPerpOffsetPx || 0)) > 0.4
    ) {
      changed = true;
      return {
        ...sm,
        baseMassWidthPx: nextBaseW,
        baseMassHeightPx: nextBaseH,
        massPerpOffsetPx: nextPerpOffset,
      };
    }
    return sm;
  });

  return { changed, nextSpringSims };
}
