import type { BezierPoint, StrokeObject } from '../../../types/note';
import { distance, rdpSimplify } from '../../../utils/geometry/coreStrokePrimitives';
import {
  computeResistorOrSpringPoints,
  createPhysicsStencilStrokes,
  makePolygonBezier,
} from '../../../utils/geometry/physicsStencilsAndShapeRecognition';
import {
  getCubicSegmentControlPoints,
  isQuadraticSegmentCollinear,
} from '../../../utils/geometry/bezierNodesAndCircleErase';

export function pointToSegmentDist(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}


export type CircuitComponentKind =
  | 'battery'
  | 'voltage-source'
  | 'bulb'
  | 'resistor'
  | 'switch'
  | 'fan'
  | 'ammeter'
  | 'voltmeter';

export interface CircuitComponentInfo {
  key: string; // groupId or stroke.id
  kind: CircuitComponentKind;
  strokeIds: string[];
  color: string;
  layerId: string;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  cx: number;
  cy: number;
  w: number;
  h: number;
  leftTerm: { x: number; y: number };
  rightTerm: { x: number; y: number };
  topTerm?: { x: number; y: number };
  bottomTerm?: { x: number; y: number };
  circleCx?: number;
  circleCy?: number;
  circleR?: number;
  orientation?: 'h' | 'v';
  switchClosed?: boolean;
}

export function classifyCircuitStrokeKind(s: StrokeObject): CircuitComponentKind | null {
  const st = s.shapeType;
  if (st === 'battery') return 'battery';
  if (st === 'voltage-source') return 'voltage-source';
  if (st === 'bulb') return 'bulb';
  if (st === 'resistor') return 'resistor';
  if (st === 'switch' || st === 'switch-blade' || st === 'switch-knob') return 'switch';
  if (st === 'fan' || st === 'fan-blade' || st === 'fan-hub') return 'fan';
  if (st === 'ammeter' || st === 'ammeter-needle' || st === 'ammeter-label') return 'ammeter';
  if (st === 'voltmeter' || st === 'voltmeter-needle' || st === 'voltmeter-label') return 'voltmeter';
  return null;
}

const circuitCompsByArrayCache = new WeakMap<StrokeObject[], CircuitComponentInfo[]>();
const circuitCompsBySigCache = new Map<string, CircuitComponentInfo[]>();

function buildCircuitStrokesFastSig(strokes: StrokeObject[]): string | null {
  // Hash ONLY circuit components and straight wire lines — completely ignoring freehand handwriting strokes!
  // Pages with 2,000+ handwritten strokes + a circuit remain 100% O(1) cached with no 96-stroke bailout.
  let count = 0;
  let sig = '';
  for (let i = 0; i < strokes.length; i++) {
    const s = strokes[i];
    const kind = classifyCircuitStrokeKind(s);
    const isWireCandidate = kind === null && s.isShape && s.shapeType === 'line';
    if (kind === null && !isWireCandidate) continue;
    count++;
    if (count > 240) return null;
    const p0 = s.points[0];
    const pN = s.points[s.points.length - 1];
    sig += `${s.id},${kind || 'L'},${s.points.length},${p0 ? Math.round(p0.x * 2) : 0},${p0 ? Math.round(p0.y * 2) : 0},${pN ? Math.round(pN.x * 2) : 0},${pN ? Math.round(pN.y * 2) : 0};`;
  }
  return `${count}:${sig}`;
}

export function getCircuitComponentsWithTerminals(
  strokes: StrokeObject[]
): CircuitComponentInfo[] {
  if (!strokes || strokes.length === 0) return [];
  const cachedByRef = circuitCompsByArrayCache.get(strokes);
  if (cachedByRef) return cachedByRef;

  let hasAnyCircuitComp = false;
  for (let i = 0; i < strokes.length; i++) {
    if (classifyCircuitStrokeKind(strokes[i]) !== null) {
      hasAnyCircuitComp = true;
      break;
    }
  }
  if (!hasAnyCircuitComp) {
    const empty: CircuitComponentInfo[] = [];
    circuitCompsByArrayCache.set(strokes, empty);
    return empty;
  }

  const fastSig = buildCircuitStrokesFastSig(strokes);
  if (fastSig) {
    const cachedBySig = circuitCompsBySigCache.get(fastSig);
    if (cachedBySig) {
      circuitCompsByArrayCache.set(strokes, cachedBySig);
      return cachedBySig;
    }
  }

  interface CompCandidate {
    stroke: StrokeObject;
    kind: CircuitComponentKind;
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
  }

  // Detect whether a groupId is a dedicated single-component group or a macro "sim group" (shared across multiple component kinds or wires)
  const groupKinds = new Map<string, Set<CircuitComponentKind>>();
  const groupHasWire = new Set<string>();
  for (const s of strokes) {
    if (!s.groupId) continue;
    const kind = classifyCircuitStrokeKind(s);
    if (kind) {
      let set = groupKinds.get(s.groupId);
      if (!set) {
        set = new Set();
        groupKinds.set(s.groupId, set);
      }
      set.add(kind);
    } else {
      groupHasWire.add(s.groupId);
    }
  }

  const candidates: CompCandidate[] = [];
  for (const s of strokes) {
    const kind = classifyCircuitStrokeKind(s);
    if (!kind) continue;
    let sMinX = Infinity,
      sMinY = Infinity,
      sMaxX = -Infinity,
      sMaxY = -Infinity;
    for (const p of s.points) {
      if (p.x < sMinX) sMinX = p.x;
      if (p.y < sMinY) sMinY = p.y;
      if (p.x > sMaxX) sMaxX = p.x;
      if (p.y > sMaxY) sMaxY = p.y;
    }
    if (!Number.isFinite(sMinX)) continue;
    candidates.push({
      stroke: s,
      kind,
      minX: sMinX,
      minY: sMinY,
      maxX: sMaxX,
      maxY: sMaxY,
    });
  }

  const visited = new Uint8Array(candidates.length);
  const clusters: { key: string; kind: CircuitComponentKind; strokes: StrokeObject[] }[] = [];

  for (let i = 0; i < candidates.length; i++) {
    if (visited[i]) continue;
    visited[i] = 1;
    const seed = candidates[i];
    const clusterStrokes: StrokeObject[] = [seed.stroke];
    let cMinX = seed.minX;
    let cMinY = seed.minY;
    let cMaxX = seed.maxX;
    let cMaxY = seed.maxY;

    const seedGrp = seed.stroke.groupId;
    const isDedicatedCompGroup =
      Boolean(seedGrp) &&
      (groupKinds.get(seedGrp!)?.size ?? 0) === 1 &&
      !groupHasWire.has(seedGrp!);

    let added = true;
    while (added) {
      added = false;
      for (let j = 0; j < candidates.length; j++) {
        if (visited[j]) continue;
        const cand = candidates[j];
        // Never merge strokes of different component kinds (e.g. bulb vs fan vs battery), even when grouped as one "sim group"!
        if (cand.kind !== seed.kind) continue;

        // Never merge two distinct components that belong to DIFFERENT groupIds (e.g. a duplicated bulb/fan overlapping the original!)
        const candGrp = cand.stroke.groupId;
        if (seedGrp && candGrp && seedGrp !== candGrp) continue;
        if (isDedicatedCompGroup && candGrp !== seedGrp) continue;

        const sameDedicatedGroup = isDedicatedCompGroup && candGrp === seedGrp;
        const gapX = Math.max(0, cMinX - cand.maxX, cand.minX - cMaxX);
        const gapY = Math.max(0, cMinY - cand.maxY, cand.minY - cMaxY);
        const spatiallyClose = gapX <= 16 && gapY <= 16;

        if (spatiallyClose || sameDedicatedGroup) {
          visited[j] = 1;
          clusterStrokes.push(cand.stroke);
          cMinX = Math.min(cMinX, cand.minX);
          cMinY = Math.min(cMinY, cand.minY);
          cMaxX = Math.max(cMaxX, cand.maxX);
          cMaxY = Math.max(cMaxY, cand.maxY);
          added = true;
        }
      }
    }

    const key = `comp-${seed.kind}-${seed.stroke.id}`;
    clusters.push({ key, kind: seed.kind, strokes: clusterStrokes });
  }

  const out: CircuitComponentInfo[] = [];
  for (const entry of clusters) {
    const key = entry.key;
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    let switchClosed: boolean | undefined;
    for (const s of entry.strokes) {
      if (s.switchClosed !== undefined) {
        switchClosed = s.switchClosed;
      }
      for (const p of s.points) {
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
      }
    }
    if (!Number.isFinite(minX)) continue;
    const w = Math.max(12, maxX - minX);
    const h = Math.max(12, maxY - minY);
    let cx = (minX + maxX) / 2;
    let cy = (minY + maxY) / 2;

    let leftTerm = { x: minX, y: cy };
    let rightTerm = { x: maxX, y: cy };
    let topTerm: { x: number; y: number } | undefined;
    let bottomTerm: { x: number; y: number } | undefined;
    let circleCx: number | undefined;
    let circleCy: number | undefined;
    let circleR: number | undefined;
    let orientation: 'h' | 'v' | undefined;

    if (entry.kind === 'ammeter' || entry.kind === 'voltmeter') {
      const ringStroke = entry.strokes.find(
        (s) => s.shapeType === entry.kind && s.points.length >= 4
      );
      if (ringStroke) {
        let rMinX = Infinity,
          rMinY = Infinity,
          rMaxX = -Infinity,
          rMaxY = -Infinity;
        for (const p of ringStroke.points) {
          if (p.x < rMinX) rMinX = p.x;
          if (p.y < rMinY) rMinY = p.y;
          if (p.x > rMaxX) rMaxX = p.x;
          if (p.y > rMaxY) rMaxY = p.y;
        }
        if (Number.isFinite(rMinX)) {
          circleCx = (rMinX + rMaxX) / 2;
          circleCy = (rMinY + rMaxY) / 2;
          circleR = Math.max(10, (rMaxX - rMinX + (rMaxY - rMinY)) / 4);
        }
      }
      if (circleCx === undefined || circleCy === undefined || circleR === undefined) {
        circleR = Math.max(14, Math.min(w, h) * 0.33);
        circleCx = minX + w * 0.42;
        circleCy = minY + h * 0.58;
      }
      cx = circleCx;
      cy = circleCy;

      // Detect whether wires attach vertically (top/bottom of circle) or horizontally (left/right of circle)
      const entryIdSet = new Set(entry.strokes.map((s) => s.id));
      let horizScore = 0;
      let vertScore = 0;
      const topPt = { x: circleCx, y: circleCy - circleR };
      const botPt = { x: circleCx, y: circleCy + circleR };
      const leftPt = { x: circleCx - circleR, y: circleCy };
      const rightPt = { x: circleCx + circleR, y: circleCy };
      const snapTol = Math.max(52, circleR * 1.55);

      for (const ws of strokes) {
        if (entryIdSet.has(ws.id) || classifyCircuitStrokeKind(ws) !== null) continue;
        if (ws.tool === 'highlighter' || ws.points.length < 2) continue;
        if (ws.shapeType && ws.shapeType !== 'line') continue;
        if (ws.points[0]?.twist === 999) continue;

        // 1. Check overall wire stroke endpoints and orientation (handles both straight lines & freehand strokes)
        const pStart = ws.points[0];
        const pEnd = ws.points[ws.points.length - 1];
        const overallDx = Math.abs(pEnd.x - pStart.x);
        const overallDy = Math.abs(pEnd.y - pStart.y);
        const isOverallV = overallDy >= Math.max(16, overallDx * 1.15);
        const isOverallH = overallDx >= Math.max(16, overallDy * 1.15);

        if (isOverallV) {
          const dStartT = distance(pStart, topPt);
          const dEndT = distance(pEnd, topPt);
          const dStartB = distance(pStart, botPt);
          const dEndB = distance(pEnd, botPt);
          if (Math.min(dStartT, dEndT) <= snapTol) vertScore += 3;
          if (Math.min(dStartB, dEndB) <= snapTol) vertScore += 3;
          const strokeMidX = (pStart.x + pEnd.x) / 2;
          if (Math.abs(strokeMidX - circleCx) <= Math.max(45, circleR * 1.6)) {
            const segMinY = Math.min(pStart.y, pEnd.y);
            const segMaxY = Math.max(pStart.y, pEnd.y);
            if (segMaxY >= topPt.y - 45 && segMinY <= botPt.y + 45) {
              vertScore += 3;
            }
          }
        } else if (isOverallH) {
          const dStartL = distance(pStart, leftPt);
          const dEndL = distance(pEnd, leftPt);
          const dStartR = distance(pStart, rightPt);
          const dEndR = distance(pEnd, rightPt);
          if (Math.min(dStartL, dEndL) <= snapTol) horizScore += 3;
          if (Math.min(dStartR, dEndR) <= snapTol) horizScore += 3;
          const strokeMidY = (pStart.y + pEnd.y) / 2;
          if (Math.abs(strokeMidY - circleCy) <= Math.max(45, circleR * 1.6)) {
            const segMinX = Math.min(pStart.x, pEnd.x);
            const segMaxX = Math.max(pStart.x, pEnd.x);
            if (segMaxX >= leftPt.x - 45 && segMinX <= rightPt.x + 45) {
              horizScore += 3;
            }
          }
        }

        // 2. Also sample segments along the stroke with step size adapted to freehand point density
        const ptStep = Math.max(1, Math.min(6, Math.floor(ws.points.length / 8)));
        for (let k = 0; k < ws.points.length - ptStep; k += ptStep) {
          const a = ws.points[k];
          const b = ws.points[k + ptStep];
          const sdx = Math.abs(b.x - a.x);
          const sdy = Math.abs(b.y - a.y);
          if (Math.hypot(sdx, sdy) < 5) continue;
          const isH = sdy <= Math.max(20, sdx * 0.4);
          const isV = sdx <= Math.max(20, sdy * 0.4);
          if (isH) {
            const dL = Math.min(distance(a, leftPt), distance(b, leftPt));
            const dR = Math.min(distance(a, rightPt), distance(b, rightPt));
            if (dL <= snapTol) horizScore += 2;
            if (dR <= snapTol) horizScore += 2;
            if (
              Math.min(a.x, b.x) < leftPt.x - 4 &&
              Math.max(a.x, b.x) > rightPt.x + 4 &&
              Math.abs((a.y + b.y) / 2 - circleCy) <= circleR * 1.35
            ) {
              horizScore += 3;
            }
            if (Math.abs((a.y + b.y) / 2 - circleCy) <= Math.max(34, circleR * 1.3)) {
              if (Math.abs(Math.max(a.x, b.x) - leftPt.x) <= snapTol || Math.abs(Math.min(a.x, b.x) - rightPt.x) <= snapTol) {
                horizScore += 2;
              }
            }
          } else if (isV) {
            const dT = Math.min(distance(a, topPt), distance(b, topPt));
            const dB = Math.min(distance(a, botPt), distance(b, botPt));
            if (dT <= snapTol) vertScore += 2;
            if (dB <= snapTol) vertScore += 2;
            if (
              Math.min(a.y, b.y) < topPt.y - 4 &&
              Math.max(a.y, b.y) > botPt.y + 4 &&
              Math.abs((a.x + b.x) / 2 - circleCx) <= circleR * 1.35
            ) {
              vertScore += 3;
            }
            if (Math.abs((a.x + b.x) / 2 - circleCx) <= Math.max(34, circleR * 1.3)) {
              if (Math.abs(Math.max(a.y, b.y) - topPt.y) <= snapTol || Math.abs(Math.min(a.y, b.y) - botPt.y) <= snapTol) {
                vertScore += 2;
              }
            }
          }
        }
      }

      if (vertScore === 0 && horizScore === 0) {
        // Fallback: check proximity to any external straight wire segment
        for (const ws of strokes) {
          if (entryIdSet.has(ws.id) || classifyCircuitStrokeKind(ws) !== null) continue;
          if (ws.tool === 'highlighter' || ws.points.length < 2) continue;
          if (ws.shapeType && ws.shapeType !== 'line') continue;
          const pStart = ws.points[0];
          const pEnd = ws.points[ws.points.length - 1];
          const sdx = Math.abs(pEnd.x - pStart.x);
          const sdy = Math.abs(pEnd.y - pStart.y);
          const isH = sdy <= Math.max(20, sdx * 0.35);
          const isV = sdx <= Math.max(20, sdy * 0.35);
          if (isV && Math.abs((pStart.x + pEnd.x) / 2 - circleCx) <= Math.max(45, circleR * 1.6)) {
            const segMinY = Math.min(pStart.y, pEnd.y);
            const segMaxY = Math.max(pStart.y, pEnd.y);
            if (segMaxY >= topPt.y - 70 && segMinY <= botPt.y + 70) {
              vertScore += 2;
            }
          } else if (isH && Math.abs((pStart.y + pEnd.y) / 2 - circleCy) <= Math.max(45, circleR * 1.6)) {
            const segMinX = Math.min(pStart.x, pEnd.x);
            const segMaxX = Math.max(pStart.x, pEnd.x);
            if (segMaxX >= leftPt.x - 70 && segMinX <= rightPt.x + 70) {
              horizScore += 2;
            }
          }
        }
      }

      topTerm = topPt;
      bottomTerm = botPt;
      if (vertScore > horizScore && vertScore > 0) {
        orientation = 'v';
        leftTerm = topPt;
        rightTerm = botPt;
      } else {
        orientation = 'h';
        leftTerm = leftPt;
        rightTerm = rightPt;
      }
    } else if (entry.kind === 'bulb') {
      const wlStroke = entry.strokes.find((s) => s.id.includes('-bulb-wl'));
      const wrStroke = entry.strokes.find((s) => s.id.includes('-bulb-wr'));
      const leftY =
        wlStroke && wlStroke.points.length > 0
          ? wlStroke.points[0].y
          : minY + h * 0.753;
      const rightY =
        wrStroke && wrStroke.points.length > 0
          ? wrStroke.points[wrStroke.points.length - 1].y
          : minY + h * 0.944;
      const leftX = wlStroke ? minX : cx - Math.max(8, w * 0.23);
      const rightX = wrStroke ? maxX : cx + Math.max(8, w * 0.23);
      leftTerm = { x: leftX, y: leftY };
      rightTerm = { x: rightX, y: rightY };
    } else if (entry.kind === 'switch') {
      const wireY = minY + h * 0.68;
      leftTerm = { x: minX, y: wireY };
      rightTerm = { x: maxX, y: wireY };
    } else if (entry.kind === 'battery') {
      const bodyStroke = entry.strokes.find((s) => s.points.length >= 6);
      if (bodyStroke) {
        let bMinX = Infinity;
        let bMaxX = -Infinity;
        let bMinY = Infinity;
        let bMaxY = -Infinity;
        for (const p of bodyStroke.points) {
          if (p.x < bMinX) bMinX = p.x;
          if (p.x > bMaxX) bMaxX = p.x;
          if (p.y < bMinY) bMinY = p.y;
          if (p.y > bMaxY) bMaxY = p.y;
        }
        const bCy = Number.isFinite(bMinY) && Number.isFinite(bMaxY) ? (bMinY + bMaxY) / 2 : cy;
        leftTerm = { x: Number.isFinite(bMinX) ? bMinX : minX + w * 0.16, y: bCy };
        rightTerm = { x: Number.isFinite(bMaxX) ? bMaxX : maxX - w * 0.16, y: bCy };
      } else {
        leftTerm = { x: minX + w * 0.16, y: cy };
        rightTerm = { x: maxX - w * 0.16, y: cy };
      }
    }

    const primaryStroke = entry.strokes[0];
    out.push({
      key,
      kind: entry.kind,
      strokeIds: entry.strokes.map((s) => s.id),
      color: primaryStroke.color || '#111827',
      layerId: primaryStroke.layerId,
      minX,
      minY,
      maxX,
      maxY,
      cx,
      cy,
      w,
      h,
      leftTerm,
      rightTerm,
      topTerm,
      bottomTerm,
      circleCx,
      circleCy,
      circleR,
      orientation,
      switchClosed: entry.kind === 'switch' ? (switchClosed ?? true) : undefined,
    });
  }

  circuitCompsByArrayCache.set(strokes, out);
  if (fastSig) {
    if (circuitCompsBySigCache.size >= 64) {
      const oldest = circuitCompsBySigCache.keys().next().value;
      if (oldest !== undefined) circuitCompsBySigCache.delete(oldest);
    }
    circuitCompsBySigCache.set(fastSig, out);
  }
  return out;
}

/**
 * Ensures all Ammeter and Voltmeter components have a true 1:1 circular ring,
 * a single crisp -45° needle, and clean 'A'/'V' label spacing (so 'A' never touches the needle tip,
 * and no duplicate or squished needle strokes remain after a non-uniform resize).
 */
export function repairCircuitMeterStrokes(strokes: StrokeObject[]): {
  strokes: StrokeObject[];
  repaired: boolean;
} {
  if (!strokes || strokes.length === 0) return { strokes, repaired: false };
  const comps = getCircuitComponentsWithTerminals(strokes).filter(
    (c) => c.kind === 'ammeter' || c.kind === 'voltmeter'
  );
  if (comps.length === 0) return { strokes, repaired: false };

  let repaired = false;
  const updatedById = new Map<string, StrokeObject>();
  const removedIds = new Set<string>();

  for (const comp of comps) {
    const memberStrokes = strokes.filter((s) => comp.strokeIds.includes(s.id));
    const ringStroke = memberStrokes.find(
      (s) => s.shapeType === comp.kind && s.points.length >= 4
    );
    if (!ringStroke) continue;

    let rMinX = Infinity,
      rMinY = Infinity,
      rMaxX = -Infinity,
      rMaxY = -Infinity;
    for (const p of ringStroke.points) {
      if (p.x < rMinX) rMinX = p.x;
      if (p.y < rMinY) rMinY = p.y;
      if (p.x > rMaxX) rMaxX = p.x;
      if (p.y > rMaxY) rMaxY = p.y;
    }
    if (!Number.isFinite(rMinX)) continue;

    const ccx = (rMinX + rMaxX) / 2;
    const ccy = (rMinY + rMaxY) / 2;
    const rW = rMaxX - rMinX;
    const rH = rMaxY - rMinY;
    const rCircle = Math.max(12, (rW + rH) / 4);

    const ang = -Math.PI / 4;
    const pivX = ccx - Math.SQRT1_2 * rCircle;
    const pivY = ccy + Math.SQRT1_2 * rCircle;
    const needleLen = rCircle * 2.60;
    const tipX = pivX + Math.cos(ang) * needleLen;
    const tipY = pivY + Math.sin(ang) * needleLen;
    const headLen = Math.max(8.0, rCircle * 0.32);
    const headHalfW = headLen * 0.52;
    const shaftEndX = tipX - Math.cos(ang) * headLen * 0.78;
    const shaftEndY = tipY - Math.sin(ang) * headLen * 0.78;
    const baseCenterX = tipX - Math.cos(ang) * headLen;
    const baseCenterY = tipY - Math.sin(ang) * headLen;
    const nx = -Math.sin(ang);
    const ny = Math.cos(ang);

    const lblH = Math.max(11.5, rCircle * 0.5);
    const lblHalfW = Math.max(3.6, lblH * 0.31);
    const lblCx =
      comp.kind === 'ammeter'
        ? tipX + rCircle * 0.34 + lblHalfW * 0.55
        : tipX + rCircle * 0.25;
    const lblBotY =
      comp.kind === 'ammeter'
        ? tipY - rCircle * 0.08
        : tipY - rCircle * 0.04;
    const lblTopY = lblBotY - lblH;

    // 1. Check if ring is squished into an ellipse
    if (Math.abs(rW - rH) > 1.2) {
      const steps = 44;
      const pts: BezierPoint[] = [];
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const px = ccx + Math.cos(a) * rCircle;
        const py = ccy + Math.sin(a) * rCircle;
        const prev = pts.length > 0 ? pts[pts.length - 1] : null;
        pts.push({
          x: px,
          y: py,
          cx: prev ? (prev.x + px) / 2 : undefined,
          cy: prev ? (prev.y + py) / 2 : undefined,
          pressure: 0.7,
          twist: i === 0 || i === steps ? 999 : undefined,
        });
      }
      updatedById.set(ringStroke.id, { ...ringStroke, points: pts });
      repaired = true;
    }

    // 2. Check needle strokes (deduplicate if multiple shafts/heads exist, and snap to exact -45° chord)
    const needleStrokes = memberStrokes.filter(
      (s) => s.shapeType === 'ammeter-needle' || s.shapeType === 'voltmeter-needle'
    );
    const shaftStrokes = needleStrokes.filter((s) => s.points.length === 2);
    const headStrokes = needleStrokes.filter((s) => s.points.length >= 3);

    if (shaftStrokes.length > 1) {
      for (let i = 1; i < shaftStrokes.length; i++) {
        removedIds.add(shaftStrokes[i].id);
        repaired = true;
      }
    }
    if (headStrokes.length > 1) {
      for (let i = 1; i < headStrokes.length; i++) {
        removedIds.add(headStrokes[i].id);
        repaired = true;
      }
    }

    if (shaftStrokes.length >= 1) {
      const sh = shaftStrokes[0];
      const d0 = Math.hypot(sh.points[0].x - pivX, sh.points[0].y - pivY);
      const d1 = Math.hypot(sh.points[1].x - shaftEndX, sh.points[1].y - shaftEndY);
      if (d0 > 1.2 || d1 > 1.2) {
        updatedById.set(sh.id, {
          ...sh,
          points: [
            { x: pivX, y: pivY, pressure: 0.7 },
            {
              x: shaftEndX,
              y: shaftEndY,
              cx: (pivX + shaftEndX) / 2,
              cy: (pivY + shaftEndY) / 2,
              pressure: 0.7,
            },
          ],
        });
        repaired = true;
      }
    }

    if (headStrokes.length >= 1) {
      const hd = headStrokes[0];
      const dTip = Math.hypot(hd.points[0].x - tipX, hd.points[0].y - tipY);
      if (dTip > 1.2) {
        const w1 = { x: baseCenterX + nx * headHalfW, y: baseCenterY + ny * headHalfW };
        const w2 = { x: baseCenterX - nx * headHalfW, y: baseCenterY - ny * headHalfW };
        updatedById.set(hd.id, {
          ...hd,
          points: [
            { x: tipX, y: tipY, pressure: 0.7, twist: 999 },
            { x: w1.x, y: w1.y, cx: (tipX + w1.x) / 2, cy: (tipY + w1.y) / 2, pressure: 0.7 },
            { x: w2.x, y: w2.y, cx: (w1.x + w2.x) / 2, cy: (w1.y + w2.y) / 2, pressure: 0.7 },
            { x: tipX, y: tipY, cx: (w2.x + tipX) / 2, cy: (w2.y + tipY) / 2, pressure: 0.7, twist: 999 },
          ],
        });
        repaired = true;
      }
    }

    // 3. Check 'A' or 'V' label strokes so 'A' never overlaps the needle tip
    const labelStrokes = memberStrokes.filter(
      (s) => s.shapeType === 'ammeter-label' || s.shapeType === 'voltmeter-label'
    );
    if (comp.kind === 'ammeter' && labelStrokes.length >= 1) {
      const archStroke = labelStrokes.find((s) => s.points.length === 3) || labelStrokes[0];
      const barStroke = labelStrokes.find((s) => s.points.length === 2);
      const targetLeftFootX = lblCx - lblHalfW;
      const curLeftFoot = archStroke.points[0];
      if (
        Math.hypot(curLeftFoot.x - targetLeftFootX, curLeftFoot.y - lblBotY) > 1.2
      ) {
        updatedById.set(archStroke.id, {
          ...archStroke,
          points: [
            { x: lblCx - lblHalfW, y: lblBotY, pressure: 0.7 },
            {
              x: lblCx,
              y: lblTopY,
              cx: (lblCx - lblHalfW + lblCx) / 2,
              cy: (lblBotY + lblTopY) / 2,
              pressure: 0.7,
            },
            {
              x: lblCx + lblHalfW,
              y: lblBotY,
              cx: (lblCx + lblCx + lblHalfW) / 2,
              cy: (lblTopY + lblBotY) / 2,
              pressure: 0.7,
            },
          ],
        });
        if (barStroke) {
          const barY = lblTopY + lblH * 0.64;
          updatedById.set(barStroke.id, {
            ...barStroke,
            points: [
              { x: lblCx - lblHalfW * 0.64, y: barY, pressure: 0.7 },
              {
                x: lblCx + lblHalfW * 0.64,
                y: barY,
                cx: lblCx,
                cy: barY,
                pressure: 0.7,
              },
            ],
          });
        }
        repaired = true;
      }
    } else if (comp.kind === 'voltmeter' && labelStrokes.length >= 1) {
      const vStroke = labelStrokes.find((s) => s.points.length === 3) || labelStrokes[0];
      if (vStroke.points.length === 3) {
        const curBotVertex = vStroke.points[1];
        if (Math.hypot(curBotVertex.x - lblCx, curBotVertex.y - lblBotY) > 1.2) {
          updatedById.set(vStroke.id, {
            ...vStroke,
            points: [
              { x: lblCx - lblHalfW, y: lblTopY, pressure: 0.7 },
              {
                x: lblCx,
                y: lblBotY,
                cx: (lblCx - lblHalfW + lblCx) / 2,
                cy: (lblTopY + lblBotY) / 2,
                pressure: 0.7,
              },
              {
                x: lblCx + lblHalfW,
                y: lblTopY,
                cx: (lblCx + lblCx + lblHalfW) / 2,
                cy: (lblBotY + lblTopY) / 2,
                pressure: 0.7,
              },
            ],
          });
          repaired = true;
        }
      }
    }
  }

  if (!repaired) return { strokes, repaired: false };
  const nextStrokes = strokes
    .filter((s) => !removedIds.has(s.id))
    .map((s) => updatedById.get(s.id) || s);
  return { strokes: nextStrokes, repaired: true };
}

export function splitWiresUnderCircuitComponent(
  strokes: StrokeObject[],
  componentStrokeIds: string[]
): StrokeObject[] {
  if (componentStrokeIds.length === 0) return strokes;
  const compSet = new Set(componentStrokeIds);
  const targetStrokes = strokes.filter((s) => compSet.has(s.id));
  if (targetStrokes.length === 0) return strokes;

  const comps = getCircuitComponentsWithTerminals(strokes).filter((c) =>
    c.strokeIds.some((id) => compSet.has(id))
  );
  if (comps.length === 0) return strokes;

  let currentStrokes = [...strokes];

  for (const comp of comps) {
    // For circular meters (ammeter / voltmeter), support centering & wire-splitting on BOTH horizontal and vertical wires!
    if (comp.kind === 'ammeter' || comp.kind === 'voltmeter') {
      let ccx = comp.circleCx ?? comp.cx;
      let ccy = comp.circleCy ?? comp.cy;
      const rC = comp.circleR ?? Math.max(14, Math.min(comp.w, comp.h) * 0.35);
      const idSet = new Set(comp.strokeIds);
      const SNAP_R = 44;

      // Pass 1: Find the closest crossing or terminal-approaching horizontal or vertical wire to center the circle dead-on the wire!
      let bestSnapAxis: 'h' | 'v' | null = null;
      let bestSnapDist = Math.max(46, rC * 1.85);
      let snapTargetCoord = 0;

      for (const s of currentStrokes) {
        if (idSet.has(s.id) || classifyCircuitStrokeKind(s) !== null) continue;
        if (
          !(s.shapeType === 'line' || (!s.isShape && s.points.length >= 2)) ||
          s.points.length < 2 ||
          s.points.length > 3
        ) {
          continue;
        }
        const p0 = s.points[0];
        const p1 = s.points[s.points.length - 1];
        const sdx = Math.abs(p1.x - p0.x);
        const sdy = Math.abs(p1.y - p0.y);
        const segLen = Math.hypot(sdx, sdy);
        if (segLen < 12) continue;
        const isH = sdy <= Math.max(20, sdx * 0.35);
        const isV = sdx <= Math.max(20, sdy * 0.35);
        if (isH) {
          const wireY = (p0.y + p1.y) / 2;
          const minWX = Math.min(p0.x, p1.x);
          const maxWX = Math.max(p0.x, p1.x);
          const crosses = minWX < ccx - rC - 4 && maxWX > ccx + rC + 4;
          const touchesSide =
            Math.hypot(p0.x - (ccx - rC), p0.y - ccy) <= SNAP_R ||
            Math.hypot(p1.x - (ccx - rC), p1.y - ccy) <= SNAP_R ||
            Math.hypot(p0.x - (ccx + rC), p0.y - ccy) <= SNAP_R ||
            Math.hypot(p1.x - (ccx + rC), p1.y - ccy) <= SNAP_R;
          const perpD = Math.abs(ccy - wireY);
          if ((crosses || touchesSide) && perpD <= bestSnapDist) {
            bestSnapDist = perpD;
            bestSnapAxis = 'h';
            snapTargetCoord = wireY;
          }
        } else if (isV) {
          const wireX = (p0.x + p1.x) / 2;
          const minWY = Math.min(p0.y, p1.y);
          const maxWY = Math.max(p0.y, p1.y);
          const crosses = minWY < ccy - rC - 4 && maxWY > ccy + rC + 4;
          const touchesTopBot =
            Math.hypot(p0.x - ccx, p0.y - (ccy - rC)) <= SNAP_R ||
            Math.hypot(p1.x - ccx, p1.y - (ccy - rC)) <= SNAP_R ||
            Math.hypot(p0.x - ccx, p0.y - (ccy + rC)) <= SNAP_R ||
            Math.hypot(p1.x - ccx, p1.y - (ccy + rC)) <= SNAP_R;
          const perpD = Math.abs(ccx - wireX);
          if ((crosses || touchesTopBot) && perpD <= bestSnapDist) {
            bestSnapDist = perpD;
            bestSnapAxis = 'v';
            snapTargetCoord = wireX;
          }
        }
      }

      if (bestSnapAxis === 'h') {
        const dy = snapTargetCoord - ccy;
        if (Math.abs(dy) >= 0.25) {
          currentStrokes = currentStrokes.map((st) =>
            idSet.has(st.id)
              ? {
                  ...st,
                  points: st.points.map((pt) => ({
                    ...pt,
                    y: pt.y + dy,
                    cy: pt.cy !== undefined ? pt.cy + dy : undefined,
                  })),
                }
              : st
          );
          ccy = snapTargetCoord;
        }
      } else if (bestSnapAxis === 'v') {
        const dx = snapTargetCoord - ccx;
        if (Math.abs(dx) >= 0.25) {
          currentStrokes = currentStrokes.map((st) =>
            idSet.has(st.id)
              ? {
                  ...st,
                  points: st.points.map((pt) => ({
                    ...pt,
                    x: pt.x + dx,
                    cx: pt.cx !== undefined ? pt.cx + dx : undefined,
                  })),
                }
              : st
          );
          ccx = snapTargetCoord;
        }
      }

      // Pass 2: Split or endpoint-snap horizontal OR vertical wires right at the circle perimeter!
      const meterNext: StrokeObject[] = [];
      const leftTerm = { x: ccx - rC, y: ccy };
      const rightTerm = { x: ccx + rC, y: ccy };
      const topTerm = { x: ccx, y: ccy - rC };
      const botTerm = { x: ccx, y: ccy + rC };

      for (const s of currentStrokes) {
        if (idSet.has(s.id) || classifyCircuitStrokeKind(s) !== null) {
          meterNext.push(s);
          continue;
        }
        if (
          (s.shapeType === 'line' || (!s.isShape && s.points.length >= 2)) &&
          s.points.length >= 2 &&
          s.points.length <= 3
        ) {
          const pStart = s.points[0];
          const pEnd = s.points[s.points.length - 1];
          const sdx = Math.abs(pEnd.x - pStart.x);
          const sdy = Math.abs(pEnd.y - pStart.y);
          const segLen = Math.hypot(sdx, sdy);
          const isH = sdy <= Math.max(20, sdx * 0.35);
          const isV = sdx <= Math.max(20, sdy * 0.35);

          if (isH && segLen > rC * 2.15) {
            const wireY = (pStart.y + pEnd.y) / 2;
            if (
              Math.min(pStart.x, pEnd.x) < leftTerm.x - 4 &&
              Math.max(pStart.x, pEnd.x) > rightTerm.x + 4 &&
              Math.abs(wireY - ccy) <= Math.max(28, rC * 1.2)
            ) {
              const leftEndPt = pStart.x <= pEnd.x ? pStart : pEnd;
              const rightEndPt = pStart.x <= pEnd.x ? pEnd : pStart;
              meterNext.push(
                {
                  ...s,
                  id: `st-${Date.now()}-mw1-${Math.random().toString(36).slice(2, 5)}`,
                  fillStyle: 'none',
                  fillColor: undefined,
                  isShape: true,
                  shapeType: 'line',
                  points: [
                    { x: leftEndPt.x, y: ccy, pressure: 0.7 },
                    {
                      x: leftTerm.x,
                      y: ccy,
                      cx: (leftEndPt.x + leftTerm.x) / 2,
                      cy: ccy,
                      pressure: 0.7,
                    },
                  ],
                },
                {
                  ...s,
                  id: `st-${Date.now()}-mw2-${Math.random().toString(36).slice(2, 5)}`,
                  fillStyle: 'none',
                  fillColor: undefined,
                  isShape: true,
                  shapeType: 'line',
                  points: [
                    { x: rightTerm.x, y: ccy, pressure: 0.7 },
                    {
                      x: rightEndPt.x,
                      y: ccy,
                      cx: (rightTerm.x + rightEndPt.x) / 2,
                      cy: ccy,
                      pressure: 0.7,
                    },
                  ],
                }
              );
              continue;
            }
          }

          if (isV && segLen > rC * 1.2) {
            const wireX = (pStart.x + pEnd.x) / 2;
            const wMinY = Math.min(pStart.y, pEnd.y);
            const wMaxY = Math.max(pStart.y, pEnd.y);
            if (Math.abs(wireX - ccx) <= Math.max(28, rC * 1.2)) {
              if (wMinY < topTerm.y - 4 && wMaxY > botTerm.y + 4) {
                const topEndPt = pStart.y <= pEnd.y ? pStart : pEnd;
                const botEndPt = pStart.y <= pEnd.y ? pEnd : pStart;
                meterNext.push(
                  {
                    ...s,
                    id: `st-${Date.now()}-mvw1-${Math.random().toString(36).slice(2, 5)}`,
                    fillStyle: 'none',
                    fillColor: undefined,
                    isShape: true,
                    shapeType: 'line',
                    points: [
                      { x: ccx, y: topEndPt.y, pressure: 0.7 },
                      {
                        x: ccx,
                        y: topTerm.y,
                        cx: ccx,
                        cy: (topEndPt.y + topTerm.y) / 2,
                        pressure: 0.7,
                      },
                    ],
                  },
                  {
                    ...s,
                    id: `st-${Date.now()}-mvw2-${Math.random().toString(36).slice(2, 5)}`,
                    fillStyle: 'none',
                    fillColor: undefined,
                    isShape: true,
                    shapeType: 'line',
                    points: [
                      { x: ccx, y: botTerm.y, pressure: 0.7 },
                      {
                        x: ccx,
                        y: botEndPt.y,
                        cx: ccx,
                        cy: (botTerm.y + botEndPt.y) / 2,
                        pressure: 0.7,
                      },
                    ],
                  }
                );
                continue;
              } else if (wMinY < topTerm.y - 4 && wMaxY > topTerm.y - 2) {
                const topEndPt = pStart.y <= pEnd.y ? pStart : pEnd;
                meterNext.push({
                  ...s,
                  points: [
                    { x: ccx, y: topEndPt.y, pressure: 0.7 },
                    { x: ccx, y: topTerm.y, cx: ccx, cy: (topEndPt.y + topTerm.y) / 2, pressure: 0.7 },
                  ],
                });
                continue;
              } else if (wMaxY > botTerm.y + 4 && wMinY < botTerm.y + 2) {
                const botEndPt = pStart.y >= pEnd.y ? pStart : pEnd;
                meterNext.push({
                  ...s,
                  points: [
                    { x: ccx, y: botTerm.y, pressure: 0.7 },
                    { x: ccx, y: botEndPt.y, cx: ccx, cy: (botTerm.y + botEndPt.y) / 2, pressure: 0.7 },
                  ],
                });
                continue;
              }
            }
          }

          if (isH && s.points.length === 2) {
            const dSL = distance(pStart, leftTerm);
            const dSR = distance(pStart, rightTerm);
            const dEL = distance(pEnd, leftTerm);
            const dER = distance(pEnd, rightTerm);
            if (dSL <= SNAP_R || dSR <= SNAP_R || dEL <= SNAP_R || dER <= SNAP_R) {
              const n0 = { ...pStart };
              const n1 = { ...pEnd };
              if (dSL <= SNAP_R && dSL <= dSR && n1.x < leftTerm.x) {
                n0.x = leftTerm.x;
                n0.y = ccy;
                if (Math.abs(n1.y - ccy) <= 24) n1.y = ccy;
              } else if (dSR <= SNAP_R && n1.x > rightTerm.x) {
                n0.x = rightTerm.x;
                n0.y = ccy;
                if (Math.abs(n1.y - ccy) <= 24) n1.y = ccy;
              }
              if (dEL <= SNAP_R && dEL <= dER && n0.x < leftTerm.x) {
                n1.x = leftTerm.x;
                n1.y = ccy;
                if (Math.abs(n0.y - ccy) <= 24) n0.y = ccy;
              } else if (dER <= SNAP_R && n0.x > rightTerm.x) {
                n1.x = rightTerm.x;
                n1.y = ccy;
                if (Math.abs(n0.y - ccy) <= 24) n0.y = ccy;
              }
              n1.cx = (n0.x + n1.x) / 2;
              n1.cy = (n0.y + n1.y) / 2;
              meterNext.push({ ...s, points: [n0, n1] });
              continue;
            }
          }

          if (isV && s.points.length === 2) {
            const dST = distance(pStart, topTerm);
            const dSB = distance(pStart, botTerm);
            const dET = distance(pEnd, topTerm);
            const dEB = distance(pEnd, botTerm);
            if (dST <= SNAP_R || dSB <= SNAP_R || dET <= SNAP_R || dEB <= SNAP_R) {
              const n0 = { ...pStart };
              const n1 = { ...pEnd };
              if (dST <= SNAP_R && dST <= dSB && n1.y < topTerm.y) {
                n0.x = ccx;
                n0.y = topTerm.y;
                if (Math.abs(n1.x - ccx) <= 24) n1.x = ccx;
              } else if (dSB <= SNAP_R && n1.y > botTerm.y) {
                n0.x = ccx;
                n0.y = botTerm.y;
                if (Math.abs(n1.x - ccx) <= 24) n1.x = ccx;
              }
              if (dET <= SNAP_R && dET <= dEB && n0.y < topTerm.y) {
                n1.x = ccx;
                n1.y = topTerm.y;
                if (Math.abs(n0.x - ccx) <= 24) n0.x = ccx;
              } else if (dEB <= SNAP_R && n0.y > botTerm.y) {
                n1.x = ccx;
                n1.y = botTerm.y;
                if (Math.abs(n0.x - ccx) <= 24) n0.x = ccx;
              }
              n1.cx = (n0.x + n1.x) / 2;
              n1.cy = (n0.y + n1.y) / 2;
              meterNext.push({ ...s, points: [n0, n1] });
              continue;
            }
          }
        }
        meterNext.push(s);
      }
      currentStrokes = meterNext;
      continue;
    }

    const nextStrokes: StrokeObject[] = [];
    const padX = Math.max(6, comp.w * 0.08);
    const padY = Math.max(8, comp.h * 0.12);
    const boxMinX = comp.minX - padX;
    const boxMaxX = comp.maxX + padX;
    const boxMinY = comp.minY - padY;
    const boxMaxY = comp.maxY + padY;

    for (const s of currentStrokes) {
      if (compSet.has(s.id) || classifyCircuitStrokeKind(s) !== null) {
        nextStrokes.push(s);
        continue;
      }

      if (
        (s.shapeType === 'line' || (!s.isShape && s.points.length >= 2)) &&
        s.points.length >= 2
      ) {
        const pStart = s.points[0];
        const pEnd = s.points[s.points.length - 1];
        const segLen = Math.hypot(pEnd.x - pStart.x, pEnd.y - pStart.y);
        const isHorizontalSeg =
          Math.abs(pEnd.y - pStart.y) <= Math.max(20, Math.abs(pEnd.x - pStart.x) * 0.35);

        const isNearlyStraight =
          s.points.length <= 3 && isHorizontalSeg && segLen > comp.w * 1.15;
        if (isNearlyStraight) {
          const midTermX = (comp.leftTerm.x + comp.rightTerm.x) / 2;
          const midTermY = (comp.leftTerm.y + comp.rightTerm.y) / 2;
          const dx = pEnd.x - pStart.x;
          const dy = pEnd.y - pStart.y;
          const lenSq = dx * dx + dy * dy;
          const tProj =
            lenSq > 1
              ? ((midTermX - pStart.x) * dx + (midTermY - pStart.y) * dy) / lenSq
              : -1;
          if (tProj > 0.08 && tProj < 0.92) {
            const projX = pStart.x + tProj * dx;
            const projY = pStart.y + tProj * dy;
            const perpDist = Math.hypot(midTermX - projX, midTermY - projY);
            const crossesHorizontally =
              Math.min(pStart.x, pEnd.x) < comp.leftTerm.x - 6 &&
              Math.max(pStart.x, pEnd.x) > comp.rightTerm.x + 6 &&
              perpDist <= Math.max(28, comp.h * 0.55);

            if (crossesHorizontally) {
              const leftEndPt = pStart.x <= pEnd.x ? pStart : pEnd;
              const rightEndPt = pStart.x <= pEnd.x ? pEnd : pStart;
              const yLeft = comp.kind === 'bulb' ? comp.leftTerm.y : leftEndPt.y;
              const yRight = comp.kind === 'bulb' ? comp.rightTerm.y : rightEndPt.y;
              const wire1: StrokeObject = {
                ...s,
                id: `st-${Date.now()}-w1-${Math.random().toString(36).slice(2, 5)}`,
                groupId: s.groupId,
                fillStyle: 'none',
                fillColor: undefined,
                originalCircuitType: undefined,
                circuitBox: undefined,
                isShape: true,
                shapeType: 'line',
                points: [
                  { x: leftEndPt.x, y: yLeft, pressure: 0.7 },
                  {
                    x: comp.leftTerm.x,
                    y: yLeft,
                    cx: (leftEndPt.x + comp.leftTerm.x) / 2,
                    cy: yLeft,
                    pressure: 0.7,
                  },
                ],
              };
              const wire2: StrokeObject = {
                ...s,
                id: `st-${Date.now()}-w2-${Math.random().toString(36).slice(2, 5)}`,
                groupId: s.groupId,
                fillStyle: 'none',
                fillColor: undefined,
                originalCircuitType: undefined,
                circuitBox: undefined,
                isShape: true,
                shapeType: 'line',
                points: [
                  { x: comp.rightTerm.x, y: yRight, pressure: 0.7 },
                  {
                    x: rightEndPt.x,
                    y: yRight,
                    cx: (comp.rightTerm.x + rightEndPt.x) / 2,
                    cy: yRight,
                    pressure: 0.7,
                  },
                ],
              };
              nextStrokes.push(wire1, wire2);
              continue;
            }
          }
        }

        const dStartL = distance(pStart, comp.leftTerm);
        const dStartR = distance(pStart, comp.rightTerm);
        const dEndL = distance(pEnd, comp.leftTerm);
        const dEndR = distance(pEnd, comp.rightTerm);
        const SNAP_R = 34;

        // Only snap horizontal 2-point wires to component horizontal terminals (never pull vertical wires inward!)
        if (
          isHorizontalSeg &&
          (dStartL <= SNAP_R || dStartR <= SNAP_R || dEndL <= SNAP_R || dEndR <= SNAP_R) &&
          s.points.length === 2 &&
          !(
            pStart.x >= boxMinX &&
            pStart.x <= boxMaxX &&
            pStart.y >= boxMinY &&
            pStart.y <= boxMaxY &&
            pEnd.x >= boxMinX &&
            pEnd.x <= boxMaxX &&
            pEnd.y >= boxMinY &&
            pEnd.y <= boxMaxY
          )
        ) {
          const newP0 = { ...pStart };
          const newP1 = { ...pEnd };
          if (dStartL <= SNAP_R && dStartL <= dStartR && newP1.x < comp.leftTerm.x) {
            newP0.x = comp.leftTerm.x;
            if (comp.kind === 'bulb' || Math.abs(newP1.y - comp.leftTerm.y) <= 28) {
              newP0.y = comp.leftTerm.y;
              newP1.y = comp.leftTerm.y;
            } else {
              newP0.y = comp.leftTerm.y;
            }
          } else if (dStartR <= SNAP_R && newP1.x > comp.rightTerm.x) {
            newP0.x = comp.rightTerm.x;
            if (comp.kind === 'bulb' || Math.abs(newP1.y - comp.rightTerm.y) <= 28) {
              newP0.y = comp.rightTerm.y;
              newP1.y = comp.rightTerm.y;
            } else {
              newP0.y = comp.rightTerm.y;
            }
          }
          if (dEndL <= SNAP_R && dEndL <= dEndR && newP0.x < comp.leftTerm.x) {
            newP1.x = comp.leftTerm.x;
            if (comp.kind === 'bulb' || Math.abs(newP0.y - comp.leftTerm.y) <= 28) {
              newP1.y = comp.leftTerm.y;
              newP0.y = comp.leftTerm.y;
            } else {
              newP1.y = comp.leftTerm.y;
            }
          } else if (dEndR <= SNAP_R && newP0.x > comp.rightTerm.x) {
            newP1.x = comp.rightTerm.x;
            if (comp.kind === 'bulb' || Math.abs(newP0.y - comp.rightTerm.y) <= 28) {
              newP1.y = comp.rightTerm.y;
              newP0.y = comp.rightTerm.y;
            } else {
              newP1.y = comp.rightTerm.y;
            }
          }
          newP1.cx = (newP0.x + newP1.x) / 2;
          newP1.cy = (newP0.y + newP1.y) / 2;
          nextStrokes.push({
            ...s,
            points: [newP0, newP1],
          });
          continue;
        }
      }

      nextStrokes.push(s);
    }
    currentStrokes = nextStrokes;
  }

  return currentStrokes;
}

interface ExternalWireLine {
  stroke: StrokeObject;
  p0Idx: number;
  p1Idx: number;
  p0: BezierPoint;
  p1: BezierPoint;
  orient: 'h' | 'v';
  wireCoord: number; // y for 'h', x for 'v'
}

export function isVerticalCircuitComponent(c: CircuitComponentInfo): boolean {
  return (
    c.orientation === 'v' ||
    ((c.kind === 'switch' || c.kind === 'resistor' || c.kind === 'battery' || c.kind === 'fan') &&
      c.h > c.w * 1.18)
  );
}

export function extractCircuitWireSegments(
  strokes: StrokeObject[],
  includeStroke: (s: StrokeObject) => boolean,
  excludeCompStrokeIds?: Set<string>
): ExternalWireLine[] {
  const out: ExternalWireLine[] = [];
  for (const s of strokes) {
    if (!includeStroke(s)) continue;
    if (excludeCompStrokeIds?.has(s.id) || classifyCircuitStrokeKind(s) !== null) continue;
    if (s.tool === 'highlighter' || s.arrowStart || s.arrowEnd || s.points.length < 2) continue;
    if ((s.fillStyle || 'none') !== 'none') continue;
    if (s.points[0]?.twist === 999) continue;
    const isLineShape = Boolean(s.isShape && s.shapeType === 'line');
    if (!isLineShape && !(!s.isShape && s.points.length === 2)) continue;

    if (s.points.length === 2 || !isLineShape) {
      const p0Idx = 0;
      const p1Idx = s.points.length - 1;
      const p0 = s.points[p0Idx];
      const p1 = s.points[p1Idx];
      const dx = Math.abs(p1.x - p0.x);
      const dy = Math.abs(p1.y - p0.y);
      if (Math.hypot(dx, dy) < 6) continue;
      if (dy <= Math.max(10, dx * 0.22)) {
        out.push({ stroke: s, p0Idx, p1Idx, p0, p1, orient: 'h', wireCoord: (p0.y + p1.y) / 2 });
      } else if (dx <= Math.max(10, dy * 0.22)) {
        out.push({ stroke: s, p0Idx, p1Idx, p0, p1, orient: 'v', wireCoord: (p0.x + p1.x) / 2 });
      }
    } else {
      for (let i = 0; i < s.points.length - 1; i++) {
        const p0 = s.points[i];
        const p1 = s.points[i + 1];
        const dx = Math.abs(p1.x - p0.x);
        const dy = Math.abs(p1.y - p0.y);
        if (Math.hypot(dx, dy) < 6) continue;
        if (dy <= Math.max(10, dx * 0.22)) {
          out.push({ stroke: s, p0Idx: i, p1Idx: i + 1, p0, p1, orient: 'h', wireCoord: (p0.y + p1.y) / 2 });
        } else if (dx <= Math.max(10, dy * 0.22)) {
          out.push({ stroke: s, p0Idx: i, p1Idx: i + 1, p0, p1, orient: 'v', wireCoord: (p0.x + p1.x) / 2 });
        }
      }
    }
  }
  return out;
}

function extractExternalCircuitWireLines(
  strokes: StrokeObject[],
  movingStrokeIds: Set<string>
): ExternalWireLine[] {
  return extractCircuitWireSegments(strokes, (s) => !movingStrokeIds.has(s.id));
}

function getWireSegBounds(w: ExternalWireLine): {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
} {
  return {
    minX: Math.min(w.p0.x, w.p1.x),
    maxX: Math.max(w.p0.x, w.p1.x),
    minY: Math.min(w.p0.y, w.p1.y),
    maxY: Math.max(w.p0.y, w.p1.y),
  };
}

function isWirePassThroughAtPoint(
  w: ExternalWireLine,
  px: number,
  py: number,
  crossTol = 24,
  passMargin = 24
): boolean {
  const b = getWireSegBounds(w);
  if (w.orient === 'h') {
    return Math.abs(py - w.wireCoord) <= crossTol && b.minX < px - passMargin && b.maxX > px + passMargin;
  }
  return Math.abs(px - w.wireCoord) <= crossTol && b.minY < py - passMargin && b.maxY > py + passMargin;
}

export function getCompTerminalList(c: CircuitComponentInfo): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [c.leftTerm, c.rightTerm];
  if (c.kind === 'bulb' || !isVerticalCircuitComponent(c)) {
    pts.push({ x: c.minX, y: c.leftTerm.y }, { x: c.maxX, y: c.rightTerm.y });
  } else {
    pts.push({ x: c.cx, y: c.minY }, { x: c.cx, y: c.maxY });
  }
  return pts;
}

function findWiresReachableFromComponents(
  comps: CircuitComponentInfo[],
  allWires: ExternalWireLine[]
): Set<string> {
  const reachable = new Set<string>();
  if (comps.length === 0 || allWires.length === 0) return reachable;

  const segKey = (w: ExternalWireLine) => `${w.stroke.id}:${w.p0Idx}`;
  const queue: ExternalWireLine[] = [];

  for (const w of allWires) {
    let touchesComp = false;
    for (const c of comps) {
      for (const term of getCompTerminalList(c)) {
        if (pointToSegmentDist(term.x, term.y, w.p0.x, w.p0.y, w.p1.x, w.p1.y) <= 30) {
          touchesComp = true;
          break;
        }
      }
      if (touchesComp) break;
    }
    if (touchesComp) {
      reachable.add(segKey(w));
      queue.push(w);
    }
  }

  let qi = 0;
  while (qi < queue.length) {
    const cur = queue[qi++];
    for (const nxt of allWires) {
      const k = segKey(nxt);
      if (reachable.has(k)) continue;
      const connected =
        pointToSegmentDist(cur.p0.x, cur.p0.y, nxt.p0.x, nxt.p0.y, nxt.p1.x, nxt.p1.y) <= 26 ||
        pointToSegmentDist(cur.p1.x, cur.p1.y, nxt.p0.x, nxt.p0.y, nxt.p1.x, nxt.p1.y) <= 26 ||
        pointToSegmentDist(nxt.p0.x, nxt.p0.y, cur.p0.x, cur.p0.y, cur.p1.x, cur.p1.y) <= 26 ||
        pointToSegmentDist(nxt.p1.x, nxt.p1.y, cur.p0.x, cur.p0.y, cur.p1.x, cur.p1.y) <= 26;
      if (connected) {
        reachable.add(k);
        queue.push(nxt);
      }
    }
  }

  return reachable;
}

/**
 * Returns subtle magnetic rail snap deltas so sliding a connected circuit component
 * or circuit wire segment along its horizontal/vertical loop rails stays razor-level.
 */
export function getCircuitWireRailSnapDelta(
  strokes: StrokeObject[],
  movingStrokeIds: Set<string>,
  candDx: number,
  candDy: number,
  snapRadius = 6.5
): { snapDx: number; snapDy: number } {
  if (movingStrokeIds.size === 0) return { snapDx: 0, snapDy: 0 };
  let hasAnyMovingCircuitOrLine = false;
  for (let i = 0; i < strokes.length; i++) {
    const s = strokes[i];
    if (!movingStrokeIds.has(s.id)) continue;
    if ((s.isShape && s.shapeType === 'line') || classifyCircuitStrokeKind(s) !== null) {
      hasAnyMovingCircuitOrLine = true;
      break;
    }
  }
  if (!hasAnyMovingCircuitOrLine) return { snapDx: 0, snapDy: 0 };
  const comps = getCircuitComponentsWithTerminals(strokes);
  const movedComps = comps.filter((c) => c.strokeIds.every((id) => movingStrokeIds.has(id)));
  if (movedComps.length === 0) {
    if (comps.length === 0 || movingStrokeIds.size === 0) return { snapDx: 0, snapDy: 0 };
    const compStrokeIds = new Set<string>();
    for (const c of comps) {
      for (const id of c.strokeIds) compStrokeIds.add(id);
    }
    const movingWires = extractCircuitWireSegments(
      strokes,
      (s) => movingStrokeIds.has(s.id),
      compStrokeIds
    );
    if (movingWires.length === 0) return { snapDx: 0, snapDy: 0 };
    const stationaryWires = extractCircuitWireSegments(
      strokes,
      (s) => !movingStrokeIds.has(s.id),
      compStrokeIds
    );
    const reachable = findWiresReachableFromComponents(comps, [...movingWires, ...stationaryWires]);
    const circuitMovingWires = movingWires.filter((w) => reachable.has(`${w.stroke.id}:${w.p0Idx}`));
    if (circuitMovingWires.length === 0) return { snapDx: 0, snapDy: 0 };

    const allVert = circuitMovingWires.every((w) => w.orient === 'v');
    const allHoriz = circuitMovingWires.every((w) => w.orient === 'h');
    const wireSnapRad = Math.max(snapRadius, 7.5);
    let snapDx = 0;
    let snapDy = 0;
    if (allVert && Math.abs(candDy) <= wireSnapRad && Math.abs(candDx) > 0.5) {
      snapDy = -candDy;
    } else if (allVert && Math.abs(candDx) <= wireSnapRad && Math.abs(candDy) > wireSnapRad) {
      snapDx = -candDx;
    } else if (allHoriz && Math.abs(candDx) <= wireSnapRad && Math.abs(candDy) > 0.5) {
      snapDx = -candDx;
    } else if (allHoriz && Math.abs(candDy) <= wireSnapRad && Math.abs(candDx) > wireSnapRad) {
      snapDy = -candDy;
    }
    return { snapDx, snapDy };
  }

  if (movedComps.length >= 2) {
    return { snapDx: 0, snapDy: 0 };
  }

  const extWires = extractExternalCircuitWireLines(strokes, movingStrokeIds);
  if (extWires.length === 0) return { snapDx: 0, snapDy: 0 };

  let snapDx = 0;
  let snapDy = 0;
  let bestDistY = snapRadius;
  let bestDistX = snapRadius;

  for (const mc of movedComps) {
    const isVert = isVerticalCircuitComponent(mc);
    if (!isVert) {
      const prevL = mc.leftTerm;
      const prevR = mc.rightTerm;
      const candYL = prevL.y + candDy;
      const candYR = prevR.y + candDy;
      for (const w of extWires) {
        if (w.orient !== 'h') continue;
        const wStartIsLeft = w.p0.x <= w.p1.x;
        const leftPt = wStartIsLeft ? w.p0 : w.p1;
        const rightPt = wStartIsLeft ? w.p1 : w.p0;
        const matchesLeft =
          leftPt.x < prevL.x - 4 &&
          rightPt.x >= prevL.x - 28 &&
          rightPt.x <= Math.max(prevL.x + 28, mc.cx + 14) &&
          Math.abs(rightPt.y - prevL.y) <= 28;
        const matchesRight =
          rightPt.x > prevR.x + 4 &&
          leftPt.x <= prevR.x + 28 &&
          leftPt.x >= prevL.x + 4 &&
          Math.abs(leftPt.y - prevR.y) <= 28;
        if (matchesLeft) {
          const dyOff = w.wireCoord - candYL;
          if (Math.abs(dyOff) < bestDistY) {
            bestDistY = Math.abs(dyOff);
            snapDy = dyOff;
          }
        } else if (matchesRight) {
          const dyOff = w.wireCoord - candYR;
          if (Math.abs(dyOff) < bestDistY) {
            bestDistY = Math.abs(dyOff);
            snapDy = dyOff;
          }
        }
      }
    } else {
      const prevT = mc.orientation === 'v' ? mc.leftTerm : { x: mc.cx, y: mc.minY };
      const prevB = mc.orientation === 'v' ? mc.rightTerm : { x: mc.cx, y: mc.maxY };
      const candXT = prevT.x + candDx;
      const candXB = prevB.x + candDx;
      for (const w of extWires) {
        if (w.orient !== 'v') continue;
        const wStartIsTop = w.p0.y <= w.p1.y;
        const topPt = wStartIsTop ? w.p0 : w.p1;
        const botPt = wStartIsTop ? w.p1 : w.p0;
        const matchesTop =
          topPt.y < prevT.y - 4 &&
          botPt.y >= prevT.y - 28 &&
          botPt.y <= Math.max(prevT.y + 28, mc.cy + 14) &&
          Math.abs(botPt.x - prevT.x) <= 28;
        const matchesBot =
          botPt.y > prevB.y + 4 &&
          topPt.y <= prevB.y + 28 &&
          topPt.y >= prevT.y + 4 &&
          Math.abs(topPt.x - prevB.x) <= 28;
        if (matchesTop) {
          const dxOff = w.wireCoord - candXT;
          if (Math.abs(dxOff) < bestDistX) {
            bestDistX = Math.abs(dxOff);
            snapDx = dxOff;
          }
        } else if (matchesBot) {
          const dxOff = w.wireCoord - candXB;
          if (Math.abs(dxOff) < bestDistX) {
            bestDistX = Math.abs(dxOff);
            snapDx = dxOff;
          }
        }
      }
    }
  }

  return { snapDx, snapDy };
}

export function isCubicSegmentCollinear(prev: BezierPoint, curr: BezierPoint, tol = 2.0): boolean {
  const ctrl = getCubicSegmentControlPoints(prev, curr);
  if (!ctrl) return false;
  return (
    pointToSegmentDist(ctrl.cp1x, ctrl.cp1y, prev.x, prev.y, curr.x, curr.y) <= tol &&
    pointToSegmentDist(ctrl.cp2x, ctrl.cp2y, prev.x, prev.y, curr.x, curr.y) <= tol
  );
}

/**
 * Updates quadratic `(cx, cy)` midpoints and strips dormant collinear cubic handles
 * on segments touched by `editedIndices`, so adapted multi-segment wires stay straight
 * instead of bowing or warping into cubic S-curves while genuine curves shift cleanly.
 */
function updateEditedLineWireHandles(
  beforeEditPts: BezierPoint[],
  pts: BezierPoint[],
  editedIndices: ReadonlySet<number>,
  refPts: BezierPoint[] = beforeEditPts
): void {
  if (editedIndices.size === 0) return;
  for (let i = 1; i < pts.length; i++) {
    if (!editedIndices.has(i - 1) && !editedIndices.has(i)) continue;
    const befPrev = beforeEditPts[i - 1];
    const befCurr = beforeEditPts[i];
    const refPrev = refPts[i - 1] ?? befPrev;
    const refCurr = refPts[i] ?? befCurr;

    if (befCurr?.cx !== undefined && befCurr?.cy !== undefined) {
      const wasLinear =
        (refPrev && refCurr && isQuadraticSegmentCollinear(refPrev, refCurr, 2.0)) ||
        (befPrev && befCurr && isQuadraticSegmentCollinear(befPrev, befCurr, 2.0));
      if (wasLinear) {
        pts[i] = {
          ...pts[i],
          cx: (pts[i - 1].x + pts[i].x) / 2,
          cy: (pts[i - 1].y + pts[i].y) / 2,
        };
      } else if (befPrev) {
        const avgDx = (pts[i - 1].x - befPrev.x + (pts[i].x - befCurr.x)) / 2;
        const avgDy = (pts[i - 1].y - befPrev.y + (pts[i].y - befCurr.y)) / 2;
        pts[i] = {
          ...pts[i],
          cx: befCurr.cx + avgDx,
          cy: befCurr.cy + avgDy,
        };
      }
    }

    const hadFlatCubic =
      (refPrev && refCurr && isCubicSegmentCollinear(refPrev, refCurr, 2.0)) ||
      (befPrev && befCurr && isCubicSegmentCollinear(befPrev, befCurr, 2.0));
    if (hadFlatCubic) {
      pts[i - 1] = { ...pts[i - 1], outDx: undefined, outDy: undefined };
      pts[i] = { ...pts[i], inDx: undefined, inDy: undefined };
    }
  }
}

function adaptCircuitLoopFromSegments(
  prevStrokes: StrokeObject[],
  nextStrokes: StrokeObject[],
  movingStrokeIds: Set<string>,
  prevComps: CircuitComponentInfo[],
  mode: 'move' | 'scale-x' | 'scale-y',
  dx: number,
  dy: number,
  alreadyAdaptedStrokeIds?: Set<string>
): StrokeObject[] {
  if (prevComps.length === 0 || movingStrokeIds.size === 0) return nextStrokes;

  const compStrokeIds = new Set<string>();
  const movedCompKeys = new Set<string>();
  for (const c of prevComps) {
    for (const id of c.strokeIds) compStrokeIds.add(id);
    if (c.strokeIds.every((id) => movingStrokeIds.has(id))) {
      movedCompKeys.add(c.key);
    }
  }

  const movingWires = extractCircuitWireSegments(
    prevStrokes,
    (s) => movingStrokeIds.has(s.id),
    compStrokeIds
  );
  if (movingWires.length === 0) return nextStrokes;

  const stationaryWires = extractCircuitWireSegments(
    prevStrokes,
    (s) => !movingStrokeIds.has(s.id),
    compStrokeIds
  );
  const allWires = [...movingWires, ...stationaryWires];
  const reachable = findWiresReachableFromComponents(prevComps, allWires);
  const segKey = (w: ExternalWireLine) => `${w.stroke.id}:${w.p0Idx}`;
  const activeMovingWires = movingWires.filter((w) => reachable.has(segKey(w)));
  if (activeMovingWires.length === 0) return nextStrokes;

  const nextStrokeMap = new Map(nextStrokes.map((s) => [s.id, s]));
  const segDeltaMap = new Map<string, { dx: number; dy: number }>();
  for (const w of activeMovingWires) {
    if (mode === 'move') {
      segDeltaMap.set(segKey(w), { dx, dy });
    } else {
      const ns = nextStrokeMap.get(w.stroke.id);
      const np0 = ns?.points[w.p0Idx];
      const np1 = ns?.points[w.p1Idx];
      if (!np0 || !np1) {
        segDeltaMap.set(segKey(w), { dx: 0, dy: 0 });
      } else {
        const sDx = mode === 'scale-x' ? ((np0.x - w.p0.x) + (np1.x - w.p1.x)) / 2 : 0;
        const sDy = mode === 'scale-y' ? ((np0.y - w.p0.y) + (np1.y - w.p1.y)) / 2 : 0;
        segDeltaMap.set(segKey(w), { dx: sDx, dy: sDy });
      }
    }
  }

  const vertexEdits = new Map<string, Map<number, { x?: number; y?: number }>>();
  const setVertexCoord = (strokeId: string, ptIdx: number, axis: 'x' | 'y', val: number) => {
    let map = vertexEdits.get(strokeId);
    if (!map) {
      map = new Map();
      vertexEdits.set(strokeId, map);
    }
    const prev = map.get(ptIdx) || {};
    prev[axis] = val;
    map.set(ptIdx, prev);
  };

  const strokeShifts = new Map<string, { dx: number; dy: number }>();
  const addStrokeShift = (strokeId: string, sdx: number, sdy: number) => {
    if (movingStrokeIds.has(strokeId) || alreadyAdaptedStrokeIds?.has(strokeId)) return;
    const prev = strokeShifts.get(strokeId) || { dx: 0, dy: 0 };
    if (Math.abs(sdx) > 1e-4 && Math.abs(prev.dx) < 1e-4) prev.dx = sdx;
    if (Math.abs(sdy) > 1e-4 && Math.abs(prev.dy) < 1e-4) prev.dy = sdy;
    strokeShifts.set(strokeId, prev);
  };

  const isEndpointPinnedToUnmovedComp = (
    pt: { x: number; y: number },
    expectedCompOrient: 'h' | 'v'
  ): boolean => {
    for (const c of prevComps) {
      if (movedCompKeys.has(c.key) || strokeShifts.has(c.strokeIds[0])) continue;
      const cVert = isVerticalCircuitComponent(c);
      if ((expectedCompOrient === 'v') !== cVert) continue;
      for (const term of getCompTerminalList(c)) {
        if (distance(pt, term) <= 28) return true;
      }
    }
    return false;
  };

  const findTouchingCompForSegOrPt = (
    seg: ExternalWireLine | null,
    pt: { x: number; y: number } | null,
    orient: 'h' | 'v',
    skipKeys: Set<string>
  ): CircuitComponentInfo | null => {
    for (const c of prevComps) {
      if (skipKeys.has(c.key)) continue;
      const cVert = isVerticalCircuitComponent(c);
      if ((orient === 'v') !== cVert) continue;
      const terms = [c.leftTerm, c.rightTerm];
      if (seg) {
        for (const t of terms) {
          if (pointToSegmentDist(t.x, t.y, seg.p0.x, seg.p0.y, seg.p1.x, seg.p1.y) <= 28) {
            return c;
          }
        }
      }
      if (pt) {
        if (distance(pt, c.leftTerm) <= 28 || distance(pt, c.rightTerm) <= 28) {
          return c;
        }
      }
    }
    return null;
  };

  const collectCollinearBranch = (
    seeds: ExternalWireLine[],
    orient: 'h' | 'v'
  ): { wireSegs: ExternalWireLine[]; comps: CircuitComponentInfo[] } => {
    const wireSegs: ExternalWireLine[] = [];
    const comps: CircuitComponentInfo[] = [];
    const seenSegs = new Set<string>();
    const seenComps = new Set<string>();
    const frontierPts: { x: number; y: number }[] = [];
    const frontierSegs: ExternalWireLine[] = [];

    const addSeg = (w: ExternalWireLine) => {
      const k = segKey(w);
      if (seenSegs.has(k)) return;
      seenSegs.add(k);
      wireSegs.push(w);
      frontierSegs.push(w);
      frontierPts.push(w.p0, w.p1);
    };

    for (const s of seeds) {
      if (s.orient === orient) addSeg(s);
    }

    let pi = 0;
    let si = 0;
    while (pi < frontierPts.length || si < frontierSegs.length) {
      while (si < frontierSegs.length) {
        const seg = frontierSegs[si++];
        const comp = findTouchingCompForSegOrPt(seg, null, orient, seenComps);
        if (comp) {
          seenComps.add(comp.key);
          comps.push(comp);
          frontierPts.push(comp.leftTerm, comp.rightTerm);
        }
      }
      if (pi >= frontierPts.length) break;
      const pt = frontierPts[pi++];

      for (const w of allWires) {
        if (w.orient !== orient) continue;
        const k = segKey(w);
        if (seenSegs.has(k)) continue;
        const nearDist = Math.min(distance(pt, w.p0), distance(pt, w.p1));
        if (nearDist <= 22) {
          addSeg(w);
        }
      }

      const comp = findTouchingCompForSegOrPt(null, pt, orient, seenComps);
      if (comp) {
        seenComps.add(comp.key);
        comps.push(comp);
        frontierPts.push(comp.leftTerm, comp.rightTerm);
      }
    }

    return { wireSegs, comps };
  };

  interface BranchSegRef {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    coord: number; // oldY for 'h', oldX for 'v'
  }

  const getHorizontalBranchSegments = (branch: {
    wireSegs: ExternalWireLine[];
    comps: CircuitComponentInfo[];
  }): BranchSegRef[] => {
    const segs: BranchSegRef[] = [];
    for (const w of branch.wireSegs) {
      const b = getWireSegBounds(w);
      segs.push({ ...b, coord: w.wireCoord });
    }
    for (const c of branch.comps) {
      segs.push({
        minX: c.minX,
        maxX: c.maxX,
        minY: Math.min(c.leftTerm.y, c.rightTerm.y),
        maxY: Math.max(c.leftTerm.y, c.rightTerm.y),
        coord: c.leftTerm.y,
      });
      if (Math.abs(c.rightTerm.y - c.leftTerm.y) > 2) {
        segs.push({
          minX: c.cx,
          maxX: c.maxX,
          minY: c.rightTerm.y,
          maxY: c.rightTerm.y,
          coord: c.rightTerm.y,
        });
      }
    }
    return segs;
  };

  const getVerticalBranchSegments = (branch: {
    wireSegs: ExternalWireLine[];
    comps: CircuitComponentInfo[];
  }): BranchSegRef[] => {
    const segs: BranchSegRef[] = [];
    for (const w of branch.wireSegs) {
      const b = getWireSegBounds(w);
      segs.push({ ...b, coord: w.wireCoord });
    }
    for (const c of branch.comps) {
      const topY = c.orientation === 'v' ? Math.min(c.leftTerm.y, c.rightTerm.y) : c.minY;
      const botY = c.orientation === 'v' ? Math.max(c.leftTerm.y, c.rightTerm.y) : c.maxY;
      segs.push({
        minX: c.leftTerm.x,
        maxX: c.rightTerm.x,
        minY: topY,
        maxY: botY,
        coord: c.cx,
      });
    }
    return segs;
  };

  const movingH = activeMovingWires.filter((w) => w.orient === 'h');
  const movingV = activeMovingWires.filter((w) => w.orient === 'v');

  // --- PASS 1: VERTICAL LOOP / BRANCH PULL (when mode === 'move' or 'scale-y') ---
  if (mode !== 'scale-x') {
    const seedDeltaY = new Map<string, number>();
    const hSeeds: ExternalWireLine[] = [];

    for (const mh of movingH) {
      const d = segDeltaMap.get(segKey(mh))?.dy ?? 0;
      if (Math.abs(d) > 0.05) {
        hSeeds.push(mh);
        seedDeltaY.set(segKey(mh), d);
      }
    }

    if (mode === 'move' && Math.abs(dy) > 1e-4) {
      for (const mv of movingV) {
        const ends: { pt: { x: number; y: number }; idx: number }[] = [
          { pt: mv.p0, idx: mv.p0Idx },
          { pt: mv.p1, idx: mv.p1Idx },
        ];
        for (const ep of ends) {
          const passH = stationaryWires.find(
            (sw) => sw.orient === 'h' && isWirePassThroughAtPoint(sw, ep.pt.x, ep.pt.y)
          );
          if (passH) {
            setVertexCoord(mv.stroke.id, ep.idx, 'y', passH.wireCoord);
            continue;
          }
          if (isEndpointPinnedToUnmovedComp(ep.pt, 'v')) {
            setVertexCoord(mv.stroke.id, ep.idx, 'y', ep.pt.y);
            continue;
          }
          for (const hw of stationaryWires) {
            if (hw.orient !== 'h') continue;
            const dEnd = Math.min(distance(ep.pt, hw.p0), distance(ep.pt, hw.p1));
            if (dEnd <= 24) {
              hSeeds.push(hw);
              seedDeltaY.set(segKey(hw), dy);
            }
          }
        }
      }
    }

    if (mode === 'scale-y') {
      for (const mv of movingV) {
        for (const ep of [
          { pt: mv.p0, idx: mv.p0Idx },
          { pt: mv.p1, idx: mv.p1Idx },
        ]) {
          const passH = stationaryWires.find(
            (sw) => sw.orient === 'h' && isWirePassThroughAtPoint(sw, ep.pt.x, ep.pt.y)
          );
          if (passH && Math.abs((segDeltaMap.get(segKey(mv))?.dy ?? 0)) < 0.05) {
            setVertexCoord(mv.stroke.id, ep.idx, 'y', passH.wireCoord);
          } else if (isEndpointPinnedToUnmovedComp(ep.pt, 'v')) {
            setVertexCoord(mv.stroke.id, ep.idx, 'y', ep.pt.y);
          }
        }
      }
    }

    if (hSeeds.length > 0) {
      const processedSeeds = new Set<string>();
      for (const seed of hSeeds) {
        if (processedSeeds.has(segKey(seed))) continue;
        const targetDy = seedDeltaY.get(segKey(seed)) ?? dy;
        if (Math.abs(targetDy) < 1e-4) continue;

        const branchH = collectCollinearBranch([seed], 'h');
        for (const w of branchH.wireSegs) processedSeeds.add(segKey(w));

        const branchSegs = getHorizontalBranchSegments(branchH);
        const branchWireIdSet = new Set(branchH.wireSegs.map((w) => segKey(w)));
        const branchCompStrokeSet = new Set<string>();
        for (const c of branchH.comps) {
          for (const id of c.strokeIds) branchCompStrokeSet.add(id);
        }

        let minDy = -Infinity;
        let maxDy = Infinity;

        type AttachedVEnd = {
          vw: ExternalWireLine;
          ptIdx: number;
          segY: number;
        };
        const attachedVEnds: AttachedVEnd[] = [];

        for (const vw of stationaryWires) {
          if (vw.orient !== 'v') continue;
          if (branchWireIdSet.has(segKey(vw)) || branchCompStrokeSet.has(vw.stroke.id)) continue;

          const topIsP0 = vw.p0.y <= vw.p1.y;
          const topPt = topIsP0 ? vw.p0 : vw.p1;
          const topIdx = topIsP0 ? vw.p0Idx : vw.p1Idx;
          const botPt = topIsP0 ? vw.p1 : vw.p0;
          const botIdx = topIsP0 ? vw.p1Idx : vw.p0Idx;
          const vLen = Math.abs(botPt.y - topPt.y);

          for (const seg of branchSegs) {
            const xInSeg = vw.wireCoord >= seg.minX - 24 && vw.wireCoord <= seg.maxX + 24;
            if (!xInSeg) continue;
            const dTop = Math.abs(topPt.y - seg.coord);
            const dBot = Math.abs(botPt.y - seg.coord);

            if (topPt.y < seg.coord - 24 && botPt.y > seg.coord + 24) {
              minDy = Math.max(minDy, topPt.y + 2 - seg.coord);
              maxDy = Math.min(maxDy, botPt.y - 2 - seg.coord);
            } else if (
              dTop <= 24 &&
              botPt.y > seg.coord + 12 &&
              vLen >= 10 &&
              !isEndpointPinnedToUnmovedComp(topPt, 'v')
            ) {
              maxDy = Math.min(maxDy, botPt.y - 8 - seg.coord);
              attachedVEnds.push({ vw, ptIdx: topIdx, segY: seg.coord });
              break;
            } else if (
              dBot <= 24 &&
              topPt.y < seg.coord - 12 &&
              vLen >= 10 &&
              !isEndpointPinnedToUnmovedComp(botPt, 'v')
            ) {
              minDy = Math.max(minDy, topPt.y + 8 - seg.coord);
              attachedVEnds.push({ vw, ptIdx: botIdx, segY: seg.coord });
              break;
            }
          }
        }

        const effDy = Math.max(minDy, Math.min(maxDy, targetDy));

        for (const w of branchH.wireSegs) {
          if (movingStrokeIds.has(w.stroke.id)) {
            if (Math.abs(effDy - targetDy) > 1e-4 || mode === 'scale-y') {
              setVertexCoord(w.stroke.id, w.p0Idx, 'y', w.p0.y + effDy);
              setVertexCoord(w.stroke.id, w.p1Idx, 'y', w.p1.y + effDy);
            }
          } else if (!alreadyAdaptedStrokeIds?.has(w.stroke.id)) {
            // Shift only the horizontal segment's vertices (preserves welded multi-segment polylines like C-loops!)
            setVertexCoord(w.stroke.id, w.p0Idx, 'y', w.p0.y + effDy);
            setVertexCoord(w.stroke.id, w.p1Idx, 'y', w.p1.y + effDy);
          }
        }
        for (const c of branchH.comps) {
          if (movedCompKeys.has(c.key)) continue;
          for (const sid of c.strokeIds) {
            addStrokeShift(sid, 0, effDy);
          }
        }
        for (const ae of attachedVEnds) {
          setVertexCoord(ae.vw.stroke.id, ae.ptIdx, 'y', ae.segY + effDy);
        }
        for (const mv of movingV) {
          for (const bw of branchH.wireSegs) {
            const d0 = Math.min(distance(mv.p0, bw.p0), distance(mv.p0, bw.p1));
            const d1 = Math.min(distance(mv.p1, bw.p0), distance(mv.p1, bw.p1));
            if (d0 <= 24 && d0 <= d1) {
              setVertexCoord(mv.stroke.id, mv.p0Idx, 'y', mv.p0.y + effDy);
            } else if (d1 <= 24 && d1 < d0) {
              setVertexCoord(mv.stroke.id, mv.p1Idx, 'y', mv.p1.y + effDy);
            }
          }
        }
      }
    }
  }

  // --- PASS 2: HORIZONTAL LOOP / BRANCH PULL (when mode === 'move' or 'scale-x') ---
  if (mode !== 'scale-y') {
    const seedDeltaX = new Map<string, number>();
    const vSeeds: ExternalWireLine[] = [];

    for (const mv of movingV) {
      const d = segDeltaMap.get(segKey(mv))?.dx ?? 0;
      if (Math.abs(d) > 0.05 || mode === 'move') {
        vSeeds.push(mv);
        seedDeltaX.set(segKey(mv), d);
      }
    }

    if (mode === 'scale-x') {
      // Keep moving horizontal endpoints attached to stationary components pinned during horizontal stretch!
      for (const mh of movingH) {
        if (isEndpointPinnedToUnmovedComp(mh.p0, 'h')) {
          setVertexCoord(mh.stroke.id, mh.p0Idx, 'x', mh.p0.x);
        }
        if (isEndpointPinnedToUnmovedComp(mh.p1, 'h')) {
          setVertexCoord(mh.stroke.id, mh.p1Idx, 'x', mh.p1.x);
        }
      }
    }

    if (mode === 'move' && Math.abs(dx) > 1e-4) {
      for (const mh of movingH) {
        for (const ep of [
          { pt: mh.p0, idx: mh.p0Idx },
          { pt: mh.p1, idx: mh.p1Idx },
        ]) {
          if (isEndpointPinnedToUnmovedComp(ep.pt, 'h')) {
            setVertexCoord(mh.stroke.id, ep.idx, 'x', ep.pt.x);
            continue;
          }
          const passV = stationaryWires.find(
            (sw) => sw.orient === 'v' && isWirePassThroughAtPoint(sw, ep.pt.x, ep.pt.y)
          );
          if (passV) {
            vSeeds.push(passV);
            seedDeltaX.set(segKey(passV), dx);
            continue;
          }
          for (const vw of stationaryWires) {
            if (vw.orient !== 'v') continue;
            const dEnd = Math.min(distance(ep.pt, vw.p0), distance(ep.pt, vw.p1));
            if (dEnd <= 24) {
              vSeeds.push(vw);
              seedDeltaX.set(segKey(vw), dx);
            }
          }
        }
      }
    }

    if (vSeeds.length > 0) {
      const processedSeeds = new Set<string>();
      for (const seed of vSeeds) {
        if (processedSeeds.has(segKey(seed))) continue;
        const targetDx = seedDeltaX.get(segKey(seed)) ?? dx;

        const branchV = collectCollinearBranch([seed], 'v');
        for (const w of branchV.wireSegs) processedSeeds.add(segKey(w));

        const branchSegs = getVerticalBranchSegments(branchV);
        const branchWireIdSet = new Set(branchV.wireSegs.map((w) => segKey(w)));
        const branchCompStrokeSet = new Set<string>();
        for (const c of branchV.comps) {
          for (const id of c.strokeIds) branchCompStrokeSet.add(id);
        }

        let minDx = -Infinity;
        let maxDx = Infinity;

        type AttachedHEnd = {
          hw: ExternalWireLine;
          ptIdx: number;
          segX: number;
        };
        const attachedHEnds: AttachedHEnd[] = [];

        for (const hw of stationaryWires) {
          if (hw.orient !== 'h') continue;
          if (branchWireIdSet.has(segKey(hw)) || branchCompStrokeSet.has(hw.stroke.id)) continue;

          const leftIsP0 = hw.p0.x <= hw.p1.x;
          const leftPt = leftIsP0 ? hw.p0 : hw.p1;
          const leftIdx = leftIsP0 ? hw.p0Idx : hw.p1Idx;
          const rightPt = leftIsP0 ? hw.p1 : hw.p0;
          const rightIdx = leftIsP0 ? hw.p1Idx : hw.p0Idx;
          const hLen = Math.abs(rightPt.x - leftPt.x);

          for (const seg of branchSegs) {
            const yInSeg = hw.wireCoord >= seg.minY - 24 && hw.wireCoord <= seg.maxY + 24;
            if (!yInSeg) continue;
            const dLeft = Math.abs(leftPt.x - seg.coord);
            const dRight = Math.abs(rightPt.x - seg.coord);

            if (leftPt.x < seg.coord - 24 && rightPt.x > seg.coord + 24) {
              minDx = Math.max(minDx, leftPt.x + 2 - seg.coord);
              maxDx = Math.min(maxDx, rightPt.x - 2 - seg.coord);
            } else if (
              dLeft <= 24 &&
              rightPt.x > seg.coord + 12 &&
              hLen >= 10 &&
              !isEndpointPinnedToUnmovedComp(leftPt, 'h')
            ) {
              maxDx = Math.min(maxDx, rightPt.x - 8 - seg.coord);
              attachedHEnds.push({ hw, ptIdx: leftIdx, segX: seg.coord });
              break;
            } else if (
              dRight <= 24 &&
              leftPt.x < seg.coord - 12 &&
              hLen >= 10 &&
              !isEndpointPinnedToUnmovedComp(rightPt, 'h')
            ) {
              minDx = Math.max(minDx, leftPt.x + 8 - seg.coord);
              attachedHEnds.push({ hw, ptIdx: rightIdx, segX: seg.coord });
              break;
            }
          }
        }

        const effDx = Math.max(minDx, Math.min(maxDx, targetDx));

        for (const w of branchV.wireSegs) {
          if (movingStrokeIds.has(w.stroke.id)) {
            if (Math.abs(effDx - targetDx) > 1e-4 || mode === 'scale-x') {
              setVertexCoord(w.stroke.id, w.p0Idx, 'x', w.p0.x + effDx);
              setVertexCoord(w.stroke.id, w.p1Idx, 'x', w.p1.x + effDx);
            }
          } else if (!alreadyAdaptedStrokeIds?.has(w.stroke.id)) {
            setVertexCoord(w.stroke.id, w.p0Idx, 'x', w.p0.x + effDx);
            setVertexCoord(w.stroke.id, w.p1Idx, 'x', w.p1.x + effDx);
          }
        }
        for (const c of branchV.comps) {
          if (movedCompKeys.has(c.key)) continue;
          for (const sid of c.strokeIds) {
            addStrokeShift(sid, effDx, 0);
          }
        }
        for (const ae of attachedHEnds) {
          setVertexCoord(ae.hw.stroke.id, ae.ptIdx, 'x', ae.segX + effDx);
        }
        for (const mh of movingH) {
          for (const bw of branchV.wireSegs) {
            const d0 = Math.min(distance(mh.p0, bw.p0), distance(mh.p0, bw.p1));
            const d1 = Math.min(distance(mh.p1, bw.p0), distance(mh.p1, bw.p1));
            if (d0 <= 24 && d0 <= d1) {
              setVertexCoord(mh.stroke.id, mh.p0Idx, 'x', mh.p0.x + effDx);
            } else if (d1 <= 24 && d1 < d0) {
              setVertexCoord(mh.stroke.id, mh.p1Idx, 'x', mh.p1.x + effDx);
            }
          }
        }
      }
    }
  }

  if (vertexEdits.size === 0 && strokeShifts.size === 0) return nextStrokes;

  const prevStrokeMap = new Map(prevStrokes.map((s) => [s.id, s]));

  return nextStrokes.map((s) => {
    const shift = strokeShifts.get(s.id);
    const vEdit = vertexEdits.get(s.id);
    if (!shift && !vEdit) return s;

    let pts = s.points.map((p) => ({ ...p }));
    if (shift && (Math.abs(shift.dx) > 1e-4 || Math.abs(shift.dy) > 1e-4)) {
      pts = pts.map((p) => ({
        ...p,
        x: p.x + shift.dx,
        y: p.y + shift.dy,
        cx: p.cx !== undefined ? p.cx + shift.dx : undefined,
        cy: p.cy !== undefined ? p.cy + shift.dy : undefined,
      }));
    }
    if (vEdit) {
      const refPts = prevStrokeMap.get(s.id)?.points ?? s.points;
      const beforeEditPts = pts.map((p) => ({ ...p }));
      const editedIndices = new Set<number>();
      for (const [idx, coords] of vEdit.entries()) {
        if (idx < 0 || idx >= pts.length) continue;
        pts[idx] = {
          ...pts[idx],
          x: coords.x !== undefined ? coords.x : pts[idx].x,
          y: coords.y !== undefined ? coords.y : pts[idx].y,
        };
        editedIndices.add(idx);
      }
      updateEditedLineWireHandles(beforeEditPts, pts, editedIndices, refPts);
    }

    return {
      ...s,
      circuitBox:
        shift && s.circuitBox
          ? {
              ...s.circuitBox,
              cx: s.circuitBox.cx + shift.dx,
              termY: s.circuitBox.termY + shift.dy,
            }
          : s.circuitBox,
      points: pts,
    };
  });
}

/**
 * Adapts connected circuit branches/components when scaling a wire frame via Lasso orange side handles
 * ('scale-x' or 'scale-y'), keeping connected horizontal/vertical circuit rails & bulbs/batteries intact.
 */
export function adaptCircuitWiresOnScaleTransform(
  prevStrokes: StrokeObject[],
  nextStrokes: StrokeObject[],
  movingStrokeIds: Set<string>,
  scaleMode: 'scale-x' | 'scale-y'
): StrokeObject[] {
  if (movingStrokeIds.size === 0) return nextStrokes;
  let hasMovingWireLine = false;
  let hasMovingComp = false;
  for (let i = 0; i < prevStrokes.length; i++) {
    const s = prevStrokes[i];
    if (!movingStrokeIds.has(s.id)) continue;
    if (s.isShape && s.shapeType === 'line') hasMovingWireLine = true;
    else if (classifyCircuitStrokeKind(s) !== null) hasMovingComp = true;
    if (hasMovingWireLine && hasMovingComp) break;
  }
  if (!hasMovingWireLine && !hasMovingComp) return nextStrokes;
  const prevComps = getCircuitComponentsWithTerminals(prevStrokes);
  if (prevComps.length === 0) return nextStrokes;
  const movedComps = prevComps.filter((c) => c.strokeIds.every((id) => movingStrokeIds.has(id)));
  if (movedComps.length > 0 || !hasMovingWireLine) return nextStrokes;

  return adaptCircuitLoopFromSegments(
    prevStrokes,
    nextStrokes,
    movingStrokeIds,
    prevComps,
    scaleMode,
    0,
    0
  );
}

/**
 * Live-adapts connected circuit wires (and orthogonal corners / T-risers) when one or more
 * circuit components (bulb, battery, resistor, switch, fan, ammeter, voltmeter, voltage-source)
 * or circuit wire segments are moved by (dx, dy) via pointer drag or arrow-key nudge.
 */
export function adaptCircuitWiresOnComponentMove(
  prevStrokes: StrokeObject[],
  nextStrokes: StrokeObject[],
  movingStrokeIds: Set<string>,
  dx: number,
  dy: number
): StrokeObject[] {
  if ((Math.abs(dx) < 1e-4 && Math.abs(dy) < 1e-4) || movingStrokeIds.size === 0) {
    return nextStrokes;
  }
  let hasMovingWireLine = false;
  let hasMovingComp = false;
  for (let i = 0; i < prevStrokes.length; i++) {
    const s = prevStrokes[i];
    if (!movingStrokeIds.has(s.id)) continue;
    if (s.isShape && s.shapeType === 'line') hasMovingWireLine = true;
    else if (classifyCircuitStrokeKind(s) !== null) hasMovingComp = true;
    if (hasMovingWireLine && hasMovingComp) break;
  }
  if (!hasMovingWireLine && !hasMovingComp) return nextStrokes;

  const prevComps = getCircuitComponentsWithTerminals(prevStrokes);
  if (prevComps.length === 0) return nextStrokes;
  const movedComps = prevComps.filter((c) => c.strokeIds.every((id) => movingStrokeIds.has(id)));
  if (movedComps.length === 0) {
    if (!hasMovingWireLine) return nextStrokes;
    return adaptCircuitLoopFromSegments(
      prevStrokes,
      nextStrokes,
      movingStrokeIds,
      prevComps,
      'move',
      dx,
      dy
    );
  }

  const movedKeySet = new Set(movedComps.map((c) => c.key));
  const unmovedComps = prevComps.filter((c) => !movedKeySet.has(c.key));

  // When an entire connected multi-component circuit is being moved together (all components in its
  // wire network are in `movedComps`), translate the circuit rigidly as a single cohesive unit
  // (including any connected parallel-voltmeter or loop wire that might not have been in `movingStrokeIds`)
  // without warping wires against unrelated lines on the page!
  if (movedComps.length >= 2) {
    const compStrokeIds = new Set<string>();
    for (const c of prevComps) {
      for (const id of c.strokeIds) compStrokeIds.add(id);
    }
    const movingWires = extractCircuitWireSegments(
      prevStrokes,
      (s) => movingStrokeIds.has(s.id),
      compStrokeIds
    );
    const stationaryWires = extractCircuitWireSegments(
      prevStrokes,
      (s) => !movingStrokeIds.has(s.id),
      compStrokeIds
    );
    const allWires = [...movingWires, ...stationaryWires];
    const reachableFromMoved = findWiresReachableFromComponents(movedComps, allWires);
    const reachableWireSegs = allWires.filter((w) =>
      reachableFromMoved.has(`${w.stroke.id}:${w.p0Idx}`)
    );
    const hasConnectedUnmovedComp = unmovedComps.some((uc) =>
      getCompTerminalList(uc).some((term) =>
        reachableWireSegs.some(
          (w) => pointToSegmentDist(term.x, term.y, w.p0.x, w.p0.y, w.p1.x, w.p1.y) <= 30
        )
      )
    );
    if (!hasConnectedUnmovedComp) {
      const missedCircuitWireIds = new Set<string>();
      for (const sw of stationaryWires) {
        if (reachableFromMoved.has(`${sw.stroke.id}:${sw.p0Idx}`)) {
          missedCircuitWireIds.add(sw.stroke.id);
        }
      }
      if (missedCircuitWireIds.size === 0) {
        return nextStrokes;
      }
      return nextStrokes.map((s) =>
        !missedCircuitWireIds.has(s.id)
          ? s
          : {
              ...s,
              points: s.points.map((p) => ({
                ...p,
                x: p.x + dx,
                y: p.y + dy,
                cx: p.cx !== undefined ? p.cx + dx : undefined,
                cy: p.cy !== undefined ? p.cy + dy : undefined,
              })),
            }
      );
    }
  }

  const extWires = extractExternalCircuitWireLines(prevStrokes, movingStrokeIds);
  if (extWires.length === 0) {
    return adaptCircuitLoopFromSegments(
      prevStrokes,
      nextStrokes,
      movingStrokeIds,
      prevComps,
      'move',
      dx,
      dy
    );
  }

  const wireEdits = new Map<string, Map<number, { x: number; y: number }>>();
  const setWireVertex = (wId: string, ptIdx: number, x: number, y: number) => {
    let map = wireEdits.get(wId);
    if (!map) {
      map = new Map();
      wireEdits.set(wId, map);
    }
    map.set(ptIdx, { x, y });
  };

  const isPinnedByUnmovedComp = (px: number, py: number, movedOrient: 'h' | 'v'): boolean => {
    for (const uc of unmovedComps) {
      const uVert = isVerticalCircuitComponent(uc);
      if (movedOrient === 'h' && !uVert) {
        if (
          distance({ x: px, y: py }, uc.leftTerm) <= 30 ||
          distance({ x: px, y: py }, uc.rightTerm) <= 30 ||
          (px >= uc.minX - 16 && px <= uc.maxX + 16 && Math.abs(py - uc.cy) <= 30)
        ) {
          return true;
        }
      } else if (movedOrient === 'v' && uVert) {
        const uTop = uc.orientation === 'v' ? uc.leftTerm : { x: uc.cx, y: uc.minY };
        const uBot = uc.orientation === 'v' ? uc.rightTerm : { x: uc.cx, y: uc.maxY };
        if (
          distance({ x: px, y: py }, uTop) <= 30 ||
          distance({ x: px, y: py }, uBot) <= 30 ||
          (py >= uc.minY - 16 && py <= uc.maxY + 16 && Math.abs(px - uc.cx) <= 30)
        ) {
          return true;
        }
      }
    }
    return false;
  };

  const hasUnmovedCompBetweenX = (xA: number, xB: number, refY: number): boolean => {
    const lo = Math.min(xA, xB) + 6;
    const hi = Math.max(xA, xB) - 6;
    if (lo >= hi) return false;
    return unmovedComps.some((uc) => uc.cx >= lo && uc.cx <= hi && Math.abs(uc.cy - refY) <= 36);
  };

  const hasUnmovedCompBetweenY = (yA: number, yB: number, refX: number): boolean => {
    const lo = Math.min(yA, yB) + 6;
    const hi = Math.max(yA, yB) - 6;
    if (lo >= hi) return false;
    return unmovedComps.some((uc) => uc.cy >= lo && uc.cy <= hi && Math.abs(uc.cx - refX) <= 36);
  };

  for (const mc of movedComps) {
    const isVert = isVerticalCircuitComponent(mc);

    if (!isVert) {
      const prevL = mc.leftTerm;
      const prevR = mc.rightTerm;
      const newL = { x: prevL.x + dx, y: prevL.y + dy };
      const newR = { x: prevR.x + dx, y: prevR.y + dy };

      for (const w of extWires) {
        if (w.orient !== 'h') continue;
        const wStartIsLeft = w.p0.x <= w.p1.x;
        const leftIdx = wStartIsLeft ? w.p0Idx : w.p1Idx;
        const rightIdx = wStartIsLeft ? w.p1Idx : w.p0Idx;
        const leftPt = wStartIsLeft ? w.p0 : w.p1;
        const rightPt = wStartIsLeft ? w.p1 : w.p0;

        // 1. Horizontal wire approaching from the LEFT into mc.leftTerm
        const attachesLeft =
          leftPt.x < prevL.x - 4 &&
          rightPt.x >= prevL.x - 28 &&
          rightPt.x <= Math.max(prevL.x + 28, mc.cx + 14) &&
          Math.abs(rightPt.y - prevL.y) <= 28 &&
          !hasUnmovedCompBetweenX(leftPt.x, prevL.x, prevL.y);

        // 2. Horizontal wire approaching from the RIGHT into mc.rightTerm (also trims overlaps inside body!)
        const attachesRight =
          !attachesLeft &&
          rightPt.x > prevR.x + 4 &&
          leftPt.x <= prevR.x + 28 &&
          leftPt.x >= prevL.x + 4 &&
          Math.abs(leftPt.y - prevR.y) <= 28 &&
          !hasUnmovedCompBetweenX(prevR.x, rightPt.x, prevR.y);

        if (!attachesLeft && !attachesRight) continue;

        const innerIdx = attachesLeft ? rightIdx : leftIdx;
        const outerIdx = attachesLeft ? leftIdx : rightIdx;
        const innerOldPt = attachesLeft ? rightPt : leftPt;
        const outerPt = attachesLeft ? leftPt : rightPt;
        const targetTerm = attachesLeft ? newL : newR;

        // Avoid flipping wire direction backward if component is dragged all the way past the far rail
        if (attachesLeft && targetTerm.x <= outerPt.x + 2) continue;
        if (attachesRight && targetTerm.x >= outerPt.x - 2) continue;

        setWireVertex(w.stroke.id, innerIdx, targetTerm.x, targetTerm.y);

        if (
          Math.abs(targetTerm.y - outerPt.y) > 0.1 &&
          !isPinnedByUnmovedComp(outerPt.x, outerPt.y, 'h')
        ) {
          setWireVertex(w.stroke.id, outerIdx, outerPt.x, targetTerm.y);

          // Extend/shrink any vertical corner or T-riser wire whose endpoint meets this horizontal wire
          const spanMinX = Math.min(outerPt.x, innerOldPt.x, targetTerm.x) - 20;
          const spanMaxX = Math.max(outerPt.x, innerOldPt.x, targetTerm.x) + 20;
          for (const vw of extWires) {
            if (vw.orient !== 'v') continue;
            if (vw.stroke.id === w.stroke.id && (vw.p0Idx === outerIdx || vw.p1Idx === outerIdx)) {
              // Shared corner vertex on the same polyline is already updated via outerIdx
              continue;
            }
            if (vw.wireCoord < spanMinX || vw.wireCoord > spanMaxX) continue;
            const d0 = Math.abs(vw.p0.y - outerPt.y);
            const d1 = Math.abs(vw.p1.y - outerPt.y);
            if (d0 <= 24 && d0 <= d1 && Math.hypot(vw.p1.x - vw.p0.x, vw.p1.y - vw.p0.y) > 16) {
              setWireVertex(vw.stroke.id, vw.p0Idx, vw.p0.x, targetTerm.y);
            } else if (
              d1 <= 24 &&
              d1 < d0 &&
              Math.hypot(vw.p1.x - vw.p0.x, vw.p1.y - vw.p0.y) > 16
            ) {
              setWireVertex(vw.stroke.id, vw.p1Idx, vw.p1.x, targetTerm.y);
            }
          }
        }
      }
    } else {
      const prevT = mc.orientation === 'v' ? mc.leftTerm : { x: mc.cx, y: mc.minY };
      const prevB = mc.orientation === 'v' ? mc.rightTerm : { x: mc.cx, y: mc.maxY };
      const newT = { x: prevT.x + dx, y: prevT.y + dy };
      const newB = { x: prevB.x + dx, y: prevB.y + dy };

      for (const w of extWires) {
        if (w.orient !== 'v') continue;
        const wStartIsTop = w.p0.y <= w.p1.y;
        const topIdx = wStartIsTop ? w.p0Idx : w.p1Idx;
        const botIdx = wStartIsTop ? w.p1Idx : w.p0Idx;
        const topPt = wStartIsTop ? w.p0 : w.p1;
        const botPt = wStartIsTop ? w.p1 : w.p0;

        const attachesTop =
          topPt.y < prevT.y - 4 &&
          botPt.y >= prevT.y - 28 &&
          botPt.y <= Math.max(prevT.y + 28, mc.cy + 14) &&
          Math.abs(botPt.x - prevT.x) <= 28 &&
          !hasUnmovedCompBetweenY(topPt.y, prevT.y, prevT.x);

        const attachesBot =
          !attachesTop &&
          botPt.y > prevB.y + 4 &&
          topPt.y <= prevB.y + 28 &&
          topPt.y >= prevT.y + 4 &&
          Math.abs(topPt.x - prevB.x) <= 28 &&
          !hasUnmovedCompBetweenY(prevB.y, botPt.y, prevB.x);

        if (!attachesTop && !attachesBot) continue;

        const innerIdx = attachesTop ? botIdx : topIdx;
        const outerIdx = attachesTop ? topIdx : botIdx;
        const innerOldPt = attachesTop ? botPt : topPt;
        const outerPt = attachesTop ? topPt : botPt;
        const targetTerm = attachesTop ? newT : newB;

        if (attachesTop && targetTerm.y <= outerPt.y + 2) continue;
        if (attachesBot && targetTerm.y >= outerPt.y - 2) continue;

        setWireVertex(w.stroke.id, innerIdx, targetTerm.x, targetTerm.y);

        if (
          Math.abs(targetTerm.x - outerPt.x) > 0.1 &&
          !isPinnedByUnmovedComp(outerPt.x, outerPt.y, 'v')
        ) {
          setWireVertex(w.stroke.id, outerIdx, targetTerm.x, outerPt.y);

          const spanMinY = Math.min(outerPt.y, innerOldPt.y, targetTerm.y) - 20;
          const spanMaxY = Math.max(outerPt.y, innerOldPt.y, targetTerm.y) + 20;
          for (const hw of extWires) {
            if (hw.orient !== 'h') continue;
            if (hw.stroke.id === w.stroke.id && (hw.p0Idx === outerIdx || hw.p1Idx === outerIdx)) {
              // Shared corner vertex on the same polyline is already updated via outerIdx
              continue;
            }
            if (hw.wireCoord < spanMinY || hw.wireCoord > spanMaxY) continue;
            const d0 = Math.abs(hw.p0.x - outerPt.x);
            const d1 = Math.abs(hw.p1.x - outerPt.x);
            if (d0 <= 24 && d0 <= d1 && Math.hypot(hw.p1.x - hw.p0.x, hw.p1.y - hw.p0.y) > 16) {
              setWireVertex(hw.stroke.id, hw.p0Idx, targetTerm.x, hw.p0.y);
            } else if (
              d1 <= 24 &&
              d1 < d0 &&
              Math.hypot(hw.p1.x - hw.p0.x, hw.p1.y - hw.p0.y) > 16
            ) {
              setWireVertex(hw.stroke.id, hw.p1Idx, targetTerm.x, hw.p1.y);
            }
          }
        }
      }
    }
  }

  const adaptedAfterComps =
    wireEdits.size === 0
      ? nextStrokes
      : nextStrokes.map((s) => {
          const vEdit = wireEdits.get(s.id);
          if (!vEdit || s.points.length < 2) return s;
          const pts = s.points.map((p) => ({ ...p }));
          const editedIndices = new Set<number>();
          for (const [idx, pos] of vEdit.entries()) {
            if (idx < 0 || idx >= pts.length) continue;
            pts[idx] = { ...pts[idx], x: pos.x, y: pos.y };
            editedIndices.add(idx);
          }
          updateEditedLineWireHandles(s.points, pts, editedIndices);
          return { ...s, points: pts };
        });

  return adaptCircuitLoopFromSegments(
    prevStrokes,
    adaptedAfterComps,
    movingStrokeIds,
    prevComps,
    'move',
    dx,
    dy,
    new Set(wireEdits.keys())
  );
}

export function toggleSwitchStrokeGroup(
  strokes: StrokeObject[],
  switchKeyOrStrokeId: string
): { strokes: StrokeObject[]; newClosedState: boolean } {
  const comps = getCircuitComponentsWithTerminals(strokes);
  const swComp = comps.find(
    (c) =>
      c.kind === 'switch' &&
      (c.key === switchKeyOrStrokeId || c.strokeIds.includes(switchKeyOrStrokeId))
  );
  if (!swComp) return { strokes, newClosedState: true };

  const nextClosed = !(swComp.switchClosed ?? true);
  const replacementStrokes = createPhysicsStencilStrokes(
    'switch',
    swComp.minX,
    swComp.minY,
    swComp.w,
    swComp.h,
    swComp.color,
    swComp.layerId,
    '#2563eb',
    nextClosed
  ).map((s) => ({ ...s, groupId: swComp.key }));

  const removeSet = new Set(swComp.strokeIds);
  const out: StrokeObject[] = [];
  let inserted = false;
  for (const s of strokes) {
    if (removeSet.has(s.id)) {
      if (!inserted) {
        out.push(...replacementStrokes);
        inserted = true;
      }
      continue;
    }
    out.push(s);
  }
  return { strokes: out, newClosedState: nextClosed };
}
