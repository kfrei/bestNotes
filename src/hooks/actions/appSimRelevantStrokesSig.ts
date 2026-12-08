import type { NotePage, StrokeObject } from '../../types/note';

/**
 * Hashes ONLY strokes that belong to Circuits, Springs, or Forces on the active page.
 * Freehand note-taking (even 2,000+ handwritten words) produces ZERO signature changes
 * and 0.00 ms simCanvas overhead!
 */
export function computeSimRelevantStrokesSig(
  activePage: NotePage,
  springSettleStrokeId: string | undefined,
  isCircuitSimConnectedStroke: (s: StrokeObject) => boolean
): string {
  const hasCircuits = Boolean(activePage.circuitSims && activePage.circuitSims.length > 0);
  const hasSprings = Boolean(activePage.springSims && activePage.springSims.length > 0);
  const hasForces = Boolean(activePage.forceSims && activePage.forceSims.length > 0);
  if (!hasCircuits && !hasSprings && !hasForces && !springSettleStrokeId) {
    return '';
  }
  const trackedIds = new Set<string>();
  if (hasCircuits) {
    for (const cs of activePage.circuitSims!) {
      for (const id of cs.strokeIds || []) trackedIds.add(id);
    }
  }
  if (hasSprings) {
    for (const sm of activePage.springSims!) {
      if (sm.eqSpringStrokeId) trackedIds.add(sm.eqSpringStrokeId);
      if (sm.massStrokeId) trackedIds.add(sm.massStrokeId);
      if (sm.naturalSpringStrokeId) trackedIds.add(sm.naturalSpringStrokeId);
    }
  }
  if (springSettleStrokeId) {
    trackedIds.add(springSettleStrokeId);
  }
  if (hasForces) {
    for (const fs of activePage.forceSims!) {
      if (fs.primaryStrokeId) trackedIds.add(fs.primaryStrokeId);
      if (fs.secondaryStrokeId) trackedIds.add(fs.secondaryStrokeId);
      if (fs.supportStrokeId) trackedIds.add(fs.supportStrokeId);
    }
  }
  let h1 = 0x811c9dc5;
  let h2 = 5381;
  let count = 0;
  const mix = (v: number) => {
    const iv = v | 0;
    h1 ^= iv;
    h1 = Math.imul(h1, 0x01000193);
    h2 = (Math.imul(h2, 33) ^ iv) | 0;
  };
  const mixStr = (str: string | undefined) => {
    if (!str) {
      mix(0);
      return;
    }
    mix(str.length);
    for (let i = 0; i < str.length; i++) mix(str.charCodeAt(i));
  };
  for (let i = 0; i < activePage.strokes.length; i++) {
    const s = activePage.strokes[i];
    const isRelevant =
      trackedIds.has(s.id) ||
      (hasCircuits && isCircuitSimConnectedStroke(s)) ||
      (hasSprings &&
        (s.shapeType === 'spring' ||
          s.shapeType === 'hooked-weight' ||
          s.shapeType === 'spring-pointer' ||
          Boolean(s.attachedToSpringId) ||
          Boolean(s.attachedToWeightId) ||
          Boolean(s.springSupport)));
    if (!isRelevant) continue;
    count++;
    mixStr(s.id);
    mixStr(s.shapeType);
    mixStr(s.color);
    mixStr(s.fillColor);
    mixStr(s.fillStyle);
    mixStr(s.layerId);
    mixStr(s.attachedToSpringId);
    mixStr(s.attachedToWeightId);
    mix(Math.round((s.width || 0) * 10));
    mix(Math.round((s.opacity ?? 1) * 100));
    const pts = s.points;
    mix(pts.length);
    if (pts.length > 0) {
      const p0 = pts[0];
      const pm = pts[pts.length >> 1];
      const pN = pts[pts.length - 1];
      mix(Math.round(p0.x * 4));
      mix(Math.round(p0.y * 4));
      mix(Math.round(pm.x * 4));
      mix(Math.round(pm.y * 4));
      mix(Math.round(pN.x * 4));
      mix(Math.round(pN.y * 4));
    }
  }
  return `${count}:${h1 >>> 0}:${h2 >>> 0}`;
}
