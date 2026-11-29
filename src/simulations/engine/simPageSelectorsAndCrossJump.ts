/**
 * Pure Simulation Page Selectors, Default Naming, Arrow Builders & Cross-Notebook Scanner
 * Extracted from `src/App.tsx` so simulation validation & cross-file scanning are modular and 100% unit-testable.
 */

import type {
  AtomSimConfig,
  ForceSimConfig,
  ForceSimMode,
  Notebook,
  NotePage,
  SpringSimConfig,
  StrokeObject,
} from '../../types/note';
import { getCachedEditorEngines } from '../../canvas-tools/lazyEditorEngines';
import { getAllNotebookCircuitSims as getAllNotebookCircuitSimsHelper } from '../modules/circuits/circuitPageSelectors';

const EMPTY_SPRING_SIMS: SpringSimConfig[] = [];

export function selectValidSpringSims(page: NotePage): SpringSimConfig[] {
  if (!page.springSims || page.springSims.length === 0) return EMPTY_SPRING_SIMS;
  const strokeIdSet = new Set(page.strokes.map((s) => s.id));
  return page.springSims.filter(
    (sim) => strokeIdSet.has(sim.eqSpringStrokeId) && strokeIdSet.has(sim.massStrokeId)
  );
}

export function selectAllNotebookSpringSims(
  nb: Notebook
): { pageId: string; pageIdx: number; sim: SpringSimConfig }[] {
  const list: { pageId: string; pageIdx: number; sim: SpringSimConfig }[] = [];
  nb.pages.forEach((p, pageIdx) => {
    const valid = selectValidSpringSims(p);
    for (const sim of valid) {
      list.push({ pageId: p.id, pageIdx, sim });
    }
  });
  return list;
}

export function selectActiveSpringSim(page: NotePage): SpringSimConfig | null {
  const valid = selectValidSpringSims(page);
  if (valid.length === 0) return null;
  return valid.find((sim) => sim.id === page.activeSpringSimId) || valid[0];
}

export function computeNextDefaultSpringSimName(activeNotebook: Notebook, page?: NotePage): string {
  const allEntries = selectAllNotebookSpringSims(activeNotebook);
  const usedNames = new Set(allEntries.map((e) => e.sim.name.trim().toLowerCase()));
  if (page) {
    for (const s of selectValidSpringSims(page)) {
      usedNames.add(s.name.trim().toLowerCase());
    }
  }
  for (let i = 1; i <= 99; i++) {
    const candidate = `ελατήριο${i}`;
    if (!usedNames.has(candidate)) return candidate;
  }
  return `ελατήριο${usedNames.size + 1}`;
}

export function selectValidForceSims(page: NotePage): ForceSimConfig[] {
  const strokeMap = new Map(page.strokes.map((s) => [s.id, s]));
  return (page.forceSims || []).filter((sim) => {
    if (sim.primaryStrokeId) {
      const pSt = strokeMap.get(sim.primaryStrokeId);
      if (!pSt || pSt.attachedToSpringId) return false;
      if (
        sim.mode === 'analysis' &&
        (!sim.step || sim.step === 0) &&
        (!sim.anMode || sim.anMode === 'none') &&
        pSt.shapeType === 'arrow' &&
        pSt.points.length >= 2
      ) {
        const p0 = pSt.points[0];
        const hasBranchingSiblingArrow = page.strokes.some(
          (other) =>
            other.id !== pSt.id &&
            (other.shapeType === 'arrow' || Boolean(other.arrowEnd)) &&
            other.points.length >= 2 &&
            Math.hypot(other.points[0].x - p0.x, other.points[0].y - p0.y) <= 45
        );
        if (hasBranchingSiblingArrow) return false;
      }
    }
    if (
      (sim.mode === 'synthesis' || sim.mode === 'incline' || sim.mode === 'pendulum') &&
      sim.secondaryStrokeId
    ) {
      const sSt = strokeMap.get(sim.secondaryStrokeId);
      if (!sSt || sSt.attachedToSpringId) return false;
    }
    return true;
  });
}

export function selectActiveForceSim(
  page: NotePage,
  forceSimSubTab: ForceSimMode
): ForceSimConfig | null {
  const valid = selectValidForceSims(page);
  if (valid.length === 0) return null;
  return (
    valid.find((sim) => sim.id === page.activeForceSimId) ||
    valid.find((sim) => sim.mode === forceSimSubTab) ||
    valid[0]
  );
}

export function computeNextDefaultForceSimName(
  activeNotebook: Notebook,
  forceSimSubTab: ForceSimMode,
  page?: NotePage,
  mode?: ForceSimMode
): string {
  const effectiveMode: ForceSimMode = mode || forceSimSubTab || 'analysis';
  const prefix =
    effectiveMode === 'pendulum'
      ? 'εκκρεμές'
      : effectiveMode === 'incline'
      ? 'κεκλιμένο'
      : effectiveMode === 'synthesis'
      ? 'δυνάμεις'
      : 'δύναμη';
  const usedNames = new Set<string>();
  for (const p of activeNotebook.pages) {
    for (const s of selectValidForceSims(p)) {
      usedNames.add(s.name.trim().toLowerCase());
    }
  }
  if (page) {
    for (const s of selectValidForceSims(page)) {
      usedNames.add(s.name.trim().toLowerCase());
    }
  }
  for (let i = 1; i <= 99; i++) {
    const candidate = `${prefix}${i}`;
    if (!usedNames.has(candidate)) return candidate;
  }
  return `${prefix}${usedNames.size + 1}`;
}

export function simplifyRootTextPure(n: number): string {
  const rounded = Math.round(n);
  if (rounded <= 0) return '0';
  const root = Math.sqrt(rounded);
  if (Number.isInteger(root)) return root.toString();
  let outside = 1;
  let inside = rounded;
  let d = 2;
  while (d * d <= inside) {
    if (inside % (d * d) === 0) {
      inside = Math.floor(inside / (d * d));
      outside *= d;
    } else {
      d++;
    }
  }
  if (outside === 1) return `√${inside}`;
  return `${outside}√${inside}`;
}

export function isNearExactIntPure(v: number, tol = 0.035): boolean {
  return Math.abs(v - Math.round(v)) <= tol;
}

export function buildForceArrowStrokePure(
  id: string,
  ox: number,
  oy: number,
  tx: number,
  ty: number,
  color: string,
  layerId: string,
  groupId?: string,
  shapeType: 'spring-pointer' | 'arrow' = 'arrow'
): StrokeObject {
  return {
    id,
    tool: 'pen',
    color,
    width: 3.4,
    opacity: 1,
    lineStyle: 'solid',
    arrowEnd: true,
    isShape: true,
    shapeType,
    layerId,
    groupId,
    points: [
      { x: ox, y: oy, pressure: 0.7 },
      { x: tx, y: ty, cx: (ox + tx) / 2, cy: (oy + ty) / 2, pressure: 0.7 },
    ],
  };
}

export function selectValidAtomSims(page: NotePage): AtomSimConfig[] {
  const normFn = getCachedEditorEngines()?.normalizeCovalentAtomPositions;
  return (page.atomSims || [])
    .filter((s) => s && Array.isArray(s.atoms) && s.atoms.length > 0)
    .map((s) => ({
      ...s,
      atoms: normFn ? normFn(s.atoms, s.bonds) : s.atoms,
    }));
}

export function selectActiveAtomSim(page: NotePage): AtomSimConfig | null {
  const valid = selectValidAtomSims(page);
  if (valid.length === 0) return null;
  if (page.activeAtomSimId) {
    const found = valid.find((s) => s.id === page.activeAtomSimId);
    if (found) return found;
  }
  return valid[valid.length - 1];
}

export function computeNextDefaultAtomSimName(activeNotebook: Notebook, page: NotePage): string {
  const used = new Set<string>();
  for (const p of activeNotebook.pages) {
    for (const s of selectValidAtomSims(p)) {
      used.add(s.name.trim().toLowerCase());
    }
  }
  for (const s of selectValidAtomSims(page)) {
    used.add(s.name.trim().toLowerCase());
  }
  for (let i = 1; i <= 99; i++) {
    const candidate = `άτομο${i}`;
    if (!used.has(candidate)) return candidate;
  }
  return `άτομο${used.size + 1}`;
}

export interface ExternalSimJumpTarget {
  notebookId: string;
  notebookTitle: string;
  notebookFolder: string;
  pageId: string;
  pageIdx: number;
  simId: string;
  simName: string;
  category: 'circuits' | 'springs' | 'forces' | 'heat' | 'atoms';
  switchClosed?: boolean;
  flowDirection?: 'electrons' | 'conventional';
  forceMode?: ForceSimConfig['mode'];
  strokeIds?: string[];
  centerY?: number;
}

export function scanOtherNotebookSims(
  notebooks: Notebook[],
  curNbId: string,
  curPageId: string,
  showSimulationPanel: boolean,
  simActiveCategory: string | null
): {
  circuits: ExternalSimJumpTarget[];
  springs: ExternalSimJumpTarget[];
  forces: ExternalSimJumpTarget[];
  heat: ExternalSimJumpTarget[];
  atoms: ExternalSimJumpTarget[];
} {
  const empty = {
    circuits: [] as ExternalSimJumpTarget[],
    springs: [] as ExternalSimJumpTarget[],
    forces: [] as ExternalSimJumpTarget[],
    heat: [] as ExternalSimJumpTarget[],
    atoms: [] as ExternalSimJumpTarget[],
  };
  if (!showSimulationPanel) return empty;

  for (const nb of notebooks) {
    const isOtherNb = nb.id !== curNbId;
    const nbFolder = nb.folder || 'Γενικά';
    const nbTitle = nb.title || 'Σημείωση';
    if (simActiveCategory === 'circuits' && isOtherNb) {
      for (const entry of getAllNotebookCircuitSimsHelper(nb)) {
        empty.circuits.push({
          notebookId: nb.id,
          notebookTitle: nbTitle,
          notebookFolder: nbFolder,
          pageId: entry.pageId,
          pageIdx: entry.pageIdx,
          simId: entry.sim.id,
          simName: entry.sim.name,
          category: 'circuits',
          switchClosed: entry.sim.switchClosed,
          flowDirection: entry.sim.flowDirection,
          strokeIds: entry.sim.strokeIds,
        });
      }
    } else if (simActiveCategory === 'springs' && isOtherNb) {
      nb.pages.forEach((pg, pIdx) => {
        const validIds = new Set(pg.strokes.map((s) => s.id));
        for (const sp of pg.springSims || []) {
          if (!validIds.has(sp.eqSpringStrokeId)) continue;
          empty.springs.push({
            notebookId: nb.id,
            notebookTitle: nbTitle,
            notebookFolder: nbFolder,
            pageId: pg.id,
            pageIdx: pIdx,
            simId: sp.id,
            simName: sp.name,
            category: 'springs',
            strokeIds: [
              sp.eqSpringStrokeId,
              sp.massStrokeId,
              sp.naturalSpringStrokeId,
              sp.supportStrokeId,
            ].filter(Boolean) as string[],
          });
        }
      });
    } else if (simActiveCategory === 'forces') {
      nb.pages.forEach((pg, pIdx) => {
        if (!isOtherNb && pg.id === curPageId) return;
        for (const fs of selectValidForceSims(pg)) {
          empty.forces.push({
            notebookId: nb.id,
            notebookTitle: nbTitle,
            notebookFolder: nbFolder,
            pageId: pg.id,
            pageIdx: pIdx,
            simId: fs.id,
            simName: fs.name,
            category: 'forces',
            forceMode: fs.mode,
            strokeIds: [fs.primaryStrokeId, fs.secondaryStrokeId].filter(Boolean) as string[],
            centerY: fs.originY,
          });
        }
      });
    } else if (simActiveCategory === 'heat') {
      nb.pages.forEach((pg, pIdx) => {
        if (!isOtherNb && pg.id === curPageId) return;
        for (const hs of pg.heatSims || []) {
          if (!hs || ((hs.objects?.length || 0) === 0 && (hs.history?.length || 0) === 0)) continue;
          const ys = (hs.objects || []).map((o) => o.y).filter((y) => Number.isFinite(y));
          const avgY = ys.length > 0 ? ys.reduce((a, b) => a + b, 0) / ys.length : undefined;
          empty.heat.push({
            notebookId: nb.id,
            notebookTitle: nbTitle,
            notebookFolder: nbFolder,
            pageId: pg.id,
            pageIdx: pIdx,
            simId: hs.id,
            simName: hs.name || 'θερμότητα1',
            category: 'heat',
            centerY: avgY,
          });
        }
      });
    } else if (simActiveCategory === 'atoms') {
      nb.pages.forEach((pg, pIdx) => {
        if (!isOtherNb && pg.id === curPageId) return;
        for (const asim of pg.atomSims || []) {
          const label =
            asim.showReactionEquation === false &&
            asim.showAtomsBelowReaction === false &&
            asim.reactionEquationText
              ? asim.reactionEquationText
              : asim.name;
          const firstNodeY = asim.atoms?.[0]?.y;
          empty.atoms.push({
            notebookId: nb.id,
            notebookTitle: nbTitle,
            notebookFolder: nbFolder,
            pageId: pg.id,
            pageIdx: pIdx,
            simId: asim.id,
            simName: label || 'άτομο1',
            category: 'atoms',
            centerY: firstNodeY,
          });
        }
      });
    }
  }
  return empty;
}

export function computeSpringTerminalsAndWidthVec(
  springStroke: StrokeObject,
  getStrokeBounds: (s: StrokeObject) => { minX: number; minY: number; maxX: number; maxY: number }
) {
  const pts = springStroke.points;
  if (pts.length < 4) {
    const b = getStrokeBounds(springStroke);
    const startTerm = { x: (b.minX + b.maxX) / 2, y: b.minY };
    const endTerm = { x: (b.minX + b.maxX) / 2, y: b.maxY };
    const w = Math.max(24, b.maxX - b.minX);
    const h = Math.max(32, b.maxY - b.minY);
    return {
      startTerm,
      endTerm,
      widthVec: { x: w, y: 0 },
      springWidth: w,
      length: h,
      ux: 0,
      uy: 1,
    };
  }
  const [q0, q1, q2, q3] = pts;
  const startTerm = { x: (q0.x + q3.x) / 2, y: (q0.y + q3.y) / 2 };
  const endTerm = { x: (q1.x + q2.x) / 2, y: (q1.y + q2.y) / 2 };
  const widthVec = {
    x: (q3.x - q0.x + (q2.x - q1.x)) / 2,
    y: (q3.y - q0.y + (q2.y - q1.y)) / 2,
  };
  const springWidth = Math.max(16, Math.hypot(widthVec.x, widthVec.y));
  const dx = endTerm.x - startTerm.x;
  const dy = endTerm.y - startTerm.y;
  const length = Math.max(24, Math.hypot(dx, dy));
  return {
    startTerm,
    endTerm,
    widthVec,
    springWidth,
    length,
    ux: dx / length,
    uy: dy / length,
  };
}
