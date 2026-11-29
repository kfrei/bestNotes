import type { Notebook, NotePage, StrokeObject, CircuitSimConfig } from '../../../types/note';

const EMPTY_CIRCUIT_SIMS: CircuitSimConfig[] = [];

export function getValidCircuitSims(page: NotePage): CircuitSimConfig[] {
  if (!page.circuitSims || page.circuitSims.length === 0) return EMPTY_CIRCUIT_SIMS;
  const strokeIdSet = new Set(page.strokes.map((s) => s.id));
  return page.circuitSims.filter((sim) =>
    sim.strokeIds.some((id) => strokeIdSet.has(id))
  );
}

export function getAllNotebookCircuitSims(
  nb: Notebook
): { pageId: string; pageIdx: number; sim: CircuitSimConfig }[] {
  const list: { pageId: string; pageIdx: number; sim: CircuitSimConfig }[] = [];
  nb.pages.forEach((p, pageIdx) => {
    const valid = getValidCircuitSims(p);
    for (const sim of valid) {
      list.push({ pageId: p.id, pageIdx, sim });
    }
  });
  return list;
}

export function getActiveCircuitSim(page: NotePage): CircuitSimConfig | null {
  const valid = getValidCircuitSims(page);
  if (valid.length === 0) return null;
  return valid.find((sim) => sim.id === page.activeCircuitSimId) || valid[0];
}

export function getNextDefaultCircuitSimName(nb: Notebook, page?: NotePage): string {
  const allEntries = getAllNotebookCircuitSims(nb);
  const usedNames = new Set(allEntries.map((e) => e.sim.name.trim().toLowerCase()));
  if (page) {
    for (const s of getValidCircuitSims(page)) {
      usedNames.add(s.name.trim().toLowerCase());
    }
  }
  for (let i = 1; i <= 99; i++) {
    const candidate = `κύκλωμα${i}`;
    if (!usedNames.has(candidate)) return candidate;
  }
  return `κύκλωμα${usedNames.size + 1}`;
}

export function isExplicitCircuitComponentShape(shapeType?: string): boolean {
  return (
    shapeType === 'battery' ||
    shapeType === 'voltage-source' ||
    shapeType === 'bulb' ||
    shapeType === 'bulb-symbol' ||
    shapeType === 'resistor' ||
    shapeType === 'switch' ||
    shapeType === 'switch-blade' ||
    shapeType === 'switch-knob' ||
    shapeType === 'fan' ||
    shapeType === 'fan-blade' ||
    shapeType === 'fan-hub' ||
    shapeType === 'ammeter' ||
    shapeType === 'ammeter-needle' ||
    shapeType === 'ammeter-label' ||
    shapeType === 'voltmeter' ||
    shapeType === 'voltmeter-needle' ||
    shapeType === 'voltmeter-label'
  );
}

export function isCircuitEligibleStroke(s: StrokeObject): boolean {
  if (s.tool === 'highlighter') return false;
  if (s.arrowStart || s.arrowEnd) return false;
  if (isExplicitCircuitComponentShape(s.shapeType)) return true;
  if (s.points[0]?.twist === 999) return false;
  if (s.fillStyle && s.fillStyle !== 'none') return false;
  if (!s.isShape) {
    return s.points.length >= 2;
  }
  if (s.shapeType === 'line') {
    return s.points.length >= 2;
  }
  return false;
}

export function isCircuitSimConnectedStroke(s: StrokeObject): boolean {
  if (s.tool === 'highlighter') return false;
  if (s.arrowStart || s.arrowEnd) return false;
  if (isExplicitCircuitComponentShape(s.shapeType)) return true;
  if (s.points[0]?.twist === 999) return false;
  if (s.fillStyle && s.fillStyle !== 'none') return false;
  if (!s.isShape) return false;
  if (s.shapeType === 'line') {
    return s.points.length >= 2;
  }
  return false;
}
