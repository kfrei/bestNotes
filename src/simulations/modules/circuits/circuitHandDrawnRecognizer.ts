import type { BezierPoint, ShapePresetType, StrokeObject, TextObject } from '../../../types/note';
import { distance, rdpSimplify } from '../../../utils/geometry/coreStrokePrimitives';
import {
  computeResistorOrSpringPoints,
  createPhysicsStencilStrokes,
  makePolygonBezier,
} from '../../../utils/geometry/physicsStencilsAndShapeRecognition';
import {
  classifyCircuitStrokeKind,
  getCircuitComponentsWithTerminals,
  pointToSegmentDist,
  splitWiresUnderCircuitComponent,
  type CircuitComponentInfo,
  type CircuitComponentKind,
} from './circuitSymbolClassifierAndTerminals';

export interface HandDrawnCircuitRecognitionResult {
  changed: boolean;
  strokes: StrokeObject[];
  removedStrokeIds: string[];
  addedCompStrokeIds: string[];
  addedWireStrokeIds?: string[];
  removedTextIds: string[];
}

export function getStrokeBBoxHelper(s: StrokeObject): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
} {
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (const p of s.points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  if (!Number.isFinite(minX)) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0, w: 0, h: 0, cx: 0, cy: 0 };
  }
  const w = maxX - minX;
  const h = maxY - minY;
  return { minX, minY, maxX, maxY, w, h, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
}

function classifyHandwrittenMeterLetter(
  cluster: StrokeObject[]
): 'ammeter' | 'voltmeter' | null {
  if (cluster.length === 0 || cluster.length > 4) return null;
  let gMinX = Infinity,
    gMinY = Infinity,
    gMaxX = -Infinity,
    gMaxY = -Infinity;
  for (const s of cluster) {
    for (const p of s.points) {
      if (p.x < gMinX) gMinX = p.x;
      if (p.y < gMinY) gMinY = p.y;
      if (p.x > gMaxX) gMaxX = p.x;
      if (p.y > gMaxY) gMaxY = p.y;
    }
  }
  const gw = gMaxX - gMinX;
  const gh = gMaxY - gMinY;
  if (gh < 6 || gw < 3.8 || gw / gh < 0.16 || gw / gh > 2.65) return null;

  const isInvertedVStroke = (s: StrokeObject, lMinY: number, lW: number, lH: number): boolean => {
    const pts = s.points;
    if (pts.length < 3) return false;
    const p0 = pts[0];
    const pN = pts[pts.length - 1];
    let topPt = pts[0];
    for (const p of pts) {
      if (p.y < topPt.y) topPt = p;
    }
    if (topPt.y > lMinY + Math.max(3, lH * 0.12)) return false;
    if (p0.y < lMinY + lH * 0.44 || pN.y < lMinY + lH * 0.44) return false;
    const footSpan = Math.abs(pN.x - p0.x);
    if (footSpan < Math.max(3.8, lW * 0.30)) return false;
    const minFootX = Math.min(p0.x, pN.x);
    const maxFootX = Math.max(p0.x, pN.x);
    return topPt.x >= minFootX - lW * 0.22 && topPt.x <= maxFootX + lW * 0.22;
  };

  // 1. Test Handwritten 'A' / 'Α'
  if (cluster.length >= 2) {
    for (const bar of cluster) {
      const bb = getStrokeBBoxHelper(bar);
      const isHorizBar =
        bb.w >= Math.max(3.0, gw * 0.18) &&
        bb.h <= Math.max(9.5, bb.w * 0.72) &&
        bb.cy >= gMinY + gh * 0.22 &&
        bb.cy <= gMinY + gh * 0.90;
      if (!isHorizBar) continue;

      const legs = cluster.filter((s) => s.id !== bar.id);
      let lMinX = Infinity,
        lMinY = Infinity,
        lMaxX = -Infinity,
        lMaxY = -Infinity;
      for (const ls of legs) {
        for (const p of ls.points) {
          if (p.x < lMinX) lMinX = p.x;
          if (p.y < lMinY) lMinY = p.y;
          if (p.x > lMaxX) lMaxX = p.x;
          if (p.y > lMaxY) lMaxY = p.y;
        }
      }
      const lW = lMaxX - lMinX;
      const lH = lMaxY - lMinY;
      if (lH < gh * 0.68 || lW < Math.max(4.0, lH * 0.18)) continue;
      if (bb.maxX < lMinX - 6 || bb.minX > lMaxX + 6) continue;

      if (legs.length === 1) {
        if (isInvertedVStroke(legs[0], lMinY, lW, lH)) return 'ammeter';
      } else {
        const sortedLegs = [...legs].sort(
          (a, b) => getStrokeBBoxHelper(b).h - getStrokeBBoxHelper(a).h
        );
        if (isInvertedVStroke(sortedLegs[0], lMinY, lW, lH)) return 'ammeter';
        const legA = sortedLegs[0];
        const legB = sortedLegs[1];
        const ba = getStrokeBBoxHelper(legA);
        const bb2 = getStrokeBBoxHelper(legB);
        if (ba.h >= lH * 0.50 && bb2.h >= lH * 0.50 && legA.points.length >= 2 && legB.points.length >= 2) {
          const a0 = legA.points[0];
          const a1 = legA.points[legA.points.length - 1];
          const aTop = a0.y <= a1.y ? a0 : a1;
          const aBot = a0.y <= a1.y ? a1 : a0;
          const b0 = legB.points[0];
          const b1 = legB.points[legB.points.length - 1];
          const bTop = b0.y <= b1.y ? b0 : b1;
          const bBot = b0.y <= b1.y ? b1 : b0;
          const topDist = distance(aTop, bTop);
          const botSpanX = Math.abs(aBot.x - bBot.x);
          const topSpanX = Math.abs(aTop.x - bTop.x);
          if (
            topDist <= Math.max(15, lW * 0.62) &&
            botSpanX >= Math.max(4.5, lW * 0.34) &&
            (botSpanX > topSpanX * 1.18 || (topDist <= 9 && botSpanX >= 5.5))
          ) {
            return 'ammeter';
          }
        }
      }
    }
  } else if (cluster.length === 1) {
    // Single-stroke continuous 'A' (up to top peak, down to opposite foot, then across for crossbar)
    const s = cluster[0];
    const pts = s.points;
    if (!s.isShape && pts.length >= 8) {
      let pathLen = 0;
      let topPt = pts[0];
      let hasBL = false;
      let hasBR = false;
      for (let i = 0; i < pts.length; i++) {
        if (i > 0) pathLen += distance(pts[i - 1], pts[i]);
        if (pts[i].y < topPt.y) topPt = pts[i];
        if (pts[i].x <= gMinX + gw * 0.38 && pts[i].y >= gMinY + gh * 0.62) hasBL = true;
        if (pts[i].x >= gMaxX - gw * 0.38 && pts[i].y >= gMinY + gh * 0.62) hasBR = true;
      }
      if (
        pathLen >= gh * 2.30 &&
        pathLen <= gh * 6.2 &&
        hasBL &&
        hasBR &&
        topPt.x >= gMinX + gw * 0.10 &&
        topPt.x <= gMaxX - gw * 0.10
      ) {
        const tailStart = Math.floor(pts.length * 0.48);
        let hasCrossSeg = false;
        for (let i = tailStart; i < pts.length - 1 && !hasCrossSeg; i++) {
          for (let j = i + 1; j < pts.length; j++) {
            const dx = Math.abs(pts[j].x - pts[i].x);
            const dy = Math.abs(pts[j].y - pts[i].y);
            if (
              dx >= gw * 0.30 &&
              dy <= dx * 0.65 &&
              pts[i].y >= gMinY + gh * 0.24 &&
              pts[i].y <= gMinY + gh * 0.90 &&
              pts[j].y >= gMinY + gh * 0.24 &&
              pts[j].y <= gMinY + gh * 0.90
            ) {
              hasCrossSeg = true;
              break;
            }
          }
        }
        if (hasCrossSeg) return 'ammeter';
      }
    }
  }

  // 2. Test Handwritten 'V' (no horizontal crossbar)
  const hasAnyHorizBar = cluster.some((s) => {
    const bb = getStrokeBBoxHelper(s);
    return bb.w >= 4 && bb.h <= bb.w * 0.55;
  });
  if (hasAnyHorizBar) return null;

  if (cluster.length === 1) {
    const s = cluster[0];
    const pts = s.points;
    const isSnappedOpenUpCurve =
      (s.shapeType === 'parabola' || s.shapeType === 'hyperbola' || s.shapeType === 'arc') &&
      pts.length === 3;
    if ((!s.isShape && pts.length >= 3) || isSnappedOpenUpCurve) {
      const p0 = pts[0];
      const pN = pts[pts.length - 1];
      const topSpanX = Math.abs(pN.x - p0.x);
      if (
        p0.y <= gMinY + gh * 0.45 &&
        pN.y <= gMinY + gh * 0.45 &&
        topSpanX >= Math.max(4.2, gw * 0.42) &&
        distance(p0, pN) >= Math.max(4.2, gw * 0.42)
      ) {
        let botIdx = 0;
        let pathLen = 0;
        for (let i = 0; i < pts.length; i++) {
          if (i > 0) pathLen += distance(pts[i - 1], pts[i]);
          if (pts[i].y > pts[botIdx].y) botIdx = i;
        }
        const botPt = pts[botIdx];
        const minTopX = Math.min(p0.x, pN.x);
        const maxTopX = Math.max(p0.x, pN.x);
        if (
          botIdx > 0 &&
          botIdx < pts.length - 1 &&
          botPt.x >= minTopX + topSpanX * 0.08 &&
          botPt.x <= maxTopX - topSpanX * 0.08 &&
          pathLen >= gh * 1.42 &&
          pathLen <= Math.hypot(gw, gh) * 2.95
        ) {
          let monotonicDownUp = true;
          let maxYSoFar = pts[0].y;
          for (let i = 1; i <= botIdx; i++) {
            if (pts[i].y > maxYSoFar) maxYSoFar = pts[i].y;
            if (pts[i].y < maxYSoFar - gh * 0.25) {
              monotonicDownUp = false;
              break;
            }
          }
          let minYAfter = pts[botIdx].y;
          for (let i = botIdx + 1; i < pts.length && monotonicDownUp; i++) {
            if (pts[i].y < minYAfter) minYAfter = pts[i].y;
            if (pts[i].y > minYAfter + gh * 0.25) {
              monotonicDownUp = false;
              break;
            }
          }
          if (monotonicDownUp) return 'voltmeter';
        }
      }
    }
  } else if (cluster.length === 2) {
    const [legA, legB] = cluster;
    const okTypeA = !legA.isShape || legA.shapeType === 'line';
    const okTypeB = !legB.isShape || legB.shapeType === 'line';
    const ba = getStrokeBBoxHelper(legA);
    const bb = getStrokeBBoxHelper(legB);
    if (
      okTypeA &&
      okTypeB &&
      legA.points.length >= 2 &&
      legB.points.length >= 2 &&
      ba.h >= gh * 0.56 &&
      bb.h >= gh * 0.56 &&
      ba.w <= ba.h * 1.65 &&
      bb.w <= bb.h * 1.65
    ) {
      const a0 = legA.points[0];
      const a1 = legA.points[legA.points.length - 1];
      const aTop = a0.y <= a1.y ? a0 : a1;
      const aBot = a0.y <= a1.y ? a1 : a0;
      const b0 = legB.points[0];
      const b1 = legB.points[legB.points.length - 1];
      const bTop = b0.y <= b1.y ? b0 : b1;
      const bBot = b0.y <= b1.y ? b1 : b0;
      const botDist = distance(aBot, bBot);
      const topSpanX = Math.abs(aTop.x - bTop.x);
      if (
        aTop.y <= gMinY + gh * 0.40 &&
        bTop.y <= gMinY + gh * 0.40 &&
        aBot.y >= gMinY + gh * 0.65 &&
        bBot.y >= gMinY + gh * 0.65 &&
        botDist <= Math.max(14, gw * 0.48) &&
        topSpanX >= Math.max(5.0, gw * 0.45) &&
        (topSpanX >= botDist * 1.35 || (botDist <= 8.5 && topSpanX >= 5.5))
      ) {
        return 'voltmeter';
      }
    }
  }

  return null;
}

/**
 * Recognizes hand-drawn Ammeters ('A'/'Α' + circle), Voltmeters ('V' + circle),
 * Pictorial & Schematic Batteries, Voltage Sources (long + short parallel plates),
 * Pictorial & Schematic Light Bulbs, Zig-Zag Resistors, and Freehand Wires
 * drawn by the user on/in an electric circuit and converts them into crisp interactive stencils.
 */
export function recognizeHandDrawnCircuitSymbols(
  strokes: StrokeObject[],
  texts: TextObject[] = [],
  options?: {
    requireCircuitContext?: boolean;
    explicitCircuitIntent?: boolean;
    convertFreehandWires?: boolean;
  }
): HandDrawnCircuitRecognitionResult {
  const requireContext = options?.requireCircuitContext ?? false;
  const explicitCircuitIntent = options?.explicitCircuitIntent ?? false;
  const convertFreehandWires = options?.convertFreehandWires ?? false;
  if (strokes.length === 0) {
    return {
      changed: false,
      strokes,
      removedStrokeIds: [],
      addedCompStrokeIds: [],
      addedWireStrokeIds: [],
      removedTextIds: [],
    };
  }

  const hasExistingCircuitCompOnPage = strokes.some((s) => classifyCircuitStrokeKind(s) !== null);
  const consumedStrokeIds = new Set<string>();
  const consumedTextIds = new Set<string>();
  const replacements = new Map<string, StrokeObject[]>();
  const addedCompStrokeIds: string[] = [];

  const isWireLikeStroke = (ws: StrokeObject, excludeIds: Set<string>): boolean => {
    if (excludeIds.has(ws.id) || classifyCircuitStrokeKind(ws) !== null) return false;
    if (ws.tool === 'highlighter' || ws.points.length < 2) return false;
    if (ws.shapeType && ws.shapeType !== 'line') return false;
    if (ws.points[0]?.twist === 999) return false;
    const p0 = ws.points[0];
    const p1 = ws.points[ws.points.length - 1];
    return distance(p0, p1) >= 18;
  };

  const circleTouchesOrCrossesWire = (
    cx: number,
    cy: number,
    r: number,
    excludeIds: Set<string>
  ): boolean => {
    for (const ws of strokes) {
      if (!isWireLikeStroke(ws, excludeIds)) continue;
      for (let k = 0; k < ws.points.length - 1; k++) {
        const a = ws.points[k];
        const b = ws.points[k + 1];
        const sdx = b.x - a.x;
        const sdy = b.y - a.y;
        const lenSq = sdx * sdx + sdy * sdy;
        if (lenSq < 64) continue;
        const isHV =
          Math.abs(sdy) <= Math.max(20, Math.abs(sdx) * 0.36) ||
          Math.abs(sdx) <= Math.max(20, Math.abs(sdy) * 0.36);
        if (!isHV) continue;
        const t = Math.max(0, Math.min(1, ((cx - a.x) * sdx + (cy - a.y) * sdy) / lenSq));
        const projX = a.x + t * sdx;
        const projY = a.y + t * sdy;
        const dCenter = Math.hypot(cx - projX, cy - projY);
        if (dCenter <= r + 38) return true;
      }
    }
    return false;
  };

  // Find candidate hand-drawn circles / ellipses
  for (const cs of strokes) {
    if (consumedStrokeIds.has(cs.id) || classifyCircuitStrokeKind(cs) !== null) continue;
    if (cs.tool === 'highlighter' || cs.points.length < 4) continue;

    const cb = getStrokeBBoxHelper(cs);
    if (cb.w < 22 || cb.h < 22 || cb.w > 180 || cb.h > 180) continue;
    const aspect = cb.w / cb.h;
    if (aspect < 0.55 || aspect > 1.82) continue;

    let isCircleCand = cs.shapeType === 'circle' || cs.shapeType === 'ellipse';
    if (!isCircleCand && !cs.isShape && cs.points.length >= 7) {
      const pFirst = cs.points[0];
      const pLast = cs.points[cs.points.length - 1];
      const diag = Math.hypot(cb.w, cb.h);
      if (distance(pFirst, pLast) <= Math.max(26, diag * 0.42)) {
        const rx = Math.max(10, cb.w / 2);
        const ry = Math.max(10, cb.h / 2);
        let errSum = 0;
        for (const p of cs.points) {
          const nr = Math.hypot((p.x - cb.cx) / rx, (p.y - cb.cy) / ry);
          errSum += Math.abs(nr - 1);
        }
        if (errSum / cs.points.length <= 0.27) {
          isCircleCand = true;
        }
      }
    }
    if (!isCircleCand) continue;

    const cx = cb.cx;
    const cy = cb.cy;
    const r = Math.max(15, Math.min(58, (cb.w + cb.h) / 4));

    // Look for an optional diagonal needle/slash/arrow stroke crossing through the circle
    const needleIds: string[] = [];
    let needleUpperTip: { x: number; y: number } | null = null;
    for (const ns of strokes) {
      if (ns.id === cs.id || consumedStrokeIds.has(ns.id) || classifyCircuitStrokeKind(ns) !== null) {
        continue;
      }
      if (ns.tool === 'highlighter' || ns.points.length < 2) continue;
      if (
        ns.isShape &&
        ns.shapeType !== 'line' &&
        ns.shapeType !== 'arrow' &&
        ns.shapeType !== 'spring-pointer'
      ) {
        continue;
      }
      if (!ns.isShape && ns.points.length > 3) {
        // Check straightness for freehand diagonal slash
        let pLen = 0;
        for (let i = 1; i < ns.points.length; i++) pLen += distance(ns.points[i - 1], ns.points[i]);
        if (distance(ns.points[0], ns.points[ns.points.length - 1]) < pLen * 0.76) continue;
      }
      const p0 = ns.points[0];
      const p1 = ns.points[ns.points.length - 1];
      const chord = distance(p0, p1);
      if (chord < r * 1.15 || chord > r * 4.4) continue;
      const deg = Math.abs((Math.atan2(p1.y - p0.y, p1.x - p0.x) * 180) / Math.PI);
      const isDiag = (deg >= 16 && deg <= 76) || (deg >= 104 && deg <= 164);
      if (!isDiag) continue;
      // Closest distance from circle center (cx, cy) to segment (p0, p1)
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const t = Math.max(0, Math.min(1, ((cx - p0.x) * dx + (cy - p0.y) * dy) / (dx * dx + dy * dy)));
      const dMid = Math.hypot(cx - (p0.x + t * dx), cy - (p0.y + t * dy));
      if (dMid <= r * 0.58) {
        needleIds.push(ns.id);
        needleUpperTip = p0.y <= p1.y ? p0 : p1;
        break;
      }
    }

    // Also detect any tiny manual 45° arrowhead sitting right on needleUpperTip (apex at top-right corner, no crossbar)
    const needleTipHeadIds: string[] = [];
    if (needleUpperTip) {
      for (const hs of strokes) {
        if (
          hs.id === cs.id ||
          needleIds.includes(hs.id) ||
          consumedStrokeIds.has(hs.id) ||
          classifyCircuitStrokeKind(hs) !== null ||
          hs.tool === 'highlighter'
        ) {
          continue;
        }
        const hb = getStrokeBBoxHelper(hs);
        if (hb.w < 3 || hb.h < 3 || hb.w > r * 0.95 || hb.h > r * 0.95) continue;
        const nearTip = hs.points.some((p) => distance(p, needleUpperTip!) <= 15);
        if (!nearTip) continue;
        // Only treat as needle arrowhead if it is NOT itself 'A' or 'V'
        if (classifyHandwrittenMeterLetter([hs]) === null) {
          // Check if its apex is near (hb.maxX, hb.minY) or (hb.minX, hb.minY) right at the tip
          if (distance({ x: hb.maxX, y: hb.minY }, needleUpperTip) <= 16) {
            needleTipHeadIds.push(hs.id);
          }
        }
      }
    }

    // A. Check Typed TextObject ('A'/'Α' or 'V') inside or near the circle
    let matchedKind: 'ammeter' | 'voltmeter' | null = null;
    let matchedLetterInside = false;
    let matchedTextId: string | null = null;
    let matchedLetterStrokeIds: string[] = [];

    for (const tx of texts) {
      if (consumedTextIds.has(tx.id)) continue;
      const clean = (tx.text || '').trim();
      let txKind: 'ammeter' | 'voltmeter' | null = null;
      if (clean === 'A' || clean === 'Α' || clean === 'a' || clean === 'α') txKind = 'ammeter';
      else if (clean === 'V' || clean === 'v') txKind = 'voltmeter';
      if (!txKind) continue;
      const fs = tx.fontSize || 24;
      const tcx = tx.x + fs * 0.35;
      const tcy = tx.y + fs * 0.55;
      const dCenter = Math.hypot(tcx - cx, tcy - cy);
      const dTip = needleUpperTip ? Math.hypot(tcx - needleUpperTip.x, tcy - needleUpperTip.y) : Infinity;
      if (dCenter <= r * 2.5 || dTip <= Math.max(44, r * 1.35)) {
        matchedKind = txKind;
        matchedLetterInside = dCenter <= r * 0.85;
        matchedTextId = tx.id;
        break;
      }
    }

    // B. Check Handwritten 'A'/'Α' or 'V' strokes inside or near the circle
    if (!matchedKind) {
      const excludeSet = new Set<string>([cs.id, ...needleIds, ...needleTipHeadIds]);
      const candStrokes: StrokeObject[] = [];
      for (const ls of strokes) {
        if (excludeSet.has(ls.id) || consumedStrokeIds.has(ls.id)) continue;
        if (classifyCircuitStrokeKind(ls) !== null || ls.tool === 'highlighter') continue;
        if (ls.shapeType === 'circle' || ls.shapeType === 'ellipse' || ls.shapeType === 'rectangle') {
          continue;
        }
        const lb = getStrokeBBoxHelper(ls);
        if (lb.w < 2.5 && lb.h < 2.5) continue;
        if (lb.w > Math.max(60, r * 2.15) || lb.h > Math.max(64, r * 2.25)) continue;
        if (Math.hypot(lb.w, lb.h) > Math.max(76, r * 2.55)) continue;
        const dCenter = Math.hypot(lb.cx - cx, lb.cy - cy);
        const dTip = needleUpperTip
          ? Math.hypot(lb.cx - needleUpperTip.x, lb.cy - needleUpperTip.y)
          : Infinity;
        if (dCenter <= r * 2.55 || dTip <= Math.max(44, r * 1.4)) {
          candStrokes.push(ls);
        }
      }

      // Group spatially close letter strokes (bbox gap <= 14px) into letter clusters
      const visited = new Uint8Array(candStrokes.length);
      const clusters: StrokeObject[][] = [];
      for (let i = 0; i < candStrokes.length; i++) {
        if (visited[i]) continue;
        visited[i] = 1;
        const grp: StrokeObject[] = [candStrokes[i]];
        let b0 = getStrokeBBoxHelper(candStrokes[i]);
        let gMinX = b0.minX,
          gMinY = b0.minY,
          gMaxX = b0.maxX,
          gMaxY = b0.maxY;
        let grew = true;
        while (grew && grp.length < 4) {
          grew = false;
          for (let j = 0; j < candStrokes.length; j++) {
            if (visited[j]) continue;
            const bj = getStrokeBBoxHelper(candStrokes[j]);
            const gapX = Math.max(0, gMinX - bj.maxX, bj.minX - gMaxX);
            const gapY = Math.max(0, gMinY - bj.maxY, bj.minY - gMaxY);
            if (gapX <= 14 && gapY <= 14) {
              visited[j] = 1;
              grp.push(candStrokes[j]);
              gMinX = Math.min(gMinX, bj.minX);
              gMinY = Math.min(gMinY, bj.minY);
              gMaxX = Math.max(gMaxX, bj.maxX);
              gMaxY = Math.max(gMaxY, bj.maxY);
              grew = true;
              if (grp.length >= 4) break;
            }
          }
        }
        clusters.push(grp);
      }

      // Sort clusters so inside-the-circle or closest-to-needle-tip clusters are tested first
      clusters.sort((ca, cb2) => {
        const ba = getStrokeBBoxHelper(ca[0]);
        const bb = getStrokeBBoxHelper(cb2[0]);
        const da = needleUpperTip
          ? Math.min(Math.hypot(ba.cx - cx, ba.cy - cy), Math.hypot(ba.cx - needleUpperTip.x, ba.cy - needleUpperTip.y))
          : Math.hypot(ba.cx - cx, ba.cy - cy);
        const db = needleUpperTip
          ? Math.min(Math.hypot(bb.cx - cx, bb.cy - cy), Math.hypot(bb.cx - needleUpperTip.x, bb.cy - needleUpperTip.y))
          : Math.hypot(bb.cx - cx, bb.cy - cy);
        return da - db;
      });

      for (const grp of clusters) {
        const kind = classifyHandwrittenMeterLetter(grp);
        if (kind) {
          let lMinX = Infinity,
            lMinY = Infinity,
            lMaxX = -Infinity,
            lMaxY = -Infinity;
          for (const gs of grp) {
            for (const p of gs.points) {
              if (p.x < lMinX) lMinX = p.x;
              if (p.y < lMinY) lMinY = p.y;
              if (p.x > lMaxX) lMaxX = p.x;
              if (p.y > lMaxY) lMaxY = p.y;
            }
          }
          const lcx = (lMinX + lMaxX) / 2;
          const lcy = (lMinY + lMaxY) / 2;
          const lh = lMaxY - lMinY;
          const dCircle = Math.hypot(lcx - cx, lcy - cy);
          matchedKind = kind;
          matchedLetterInside = dCircle <= r * 0.62 && lh >= r * 0.36;
          matchedLetterStrokeIds = grp.map((gs) => gs.id);
          break;
        }
      }
    }

    if (matchedKind) {
      const allInvolved = new Set<string>([
        cs.id,
        ...needleIds,
        ...needleTipHeadIds,
        ...matchedLetterStrokeIds,
      ]);
      const hasWire = circleTouchesOrCrossesWire(cx, cy, r, allInvolved);
      const passesContext =
        !requireContext ||
        needleIds.length > 0 ||
        hasWire ||
        hasExistingCircuitCompOnPage ||
        (matchedLetterInside && r <= 50);

      if (passesContext) {
        const boxW = r / 0.33;
        const boxH = r / 0.33;
        const boxX = cx - boxW * 0.42;
        const boxY = cy - boxH * 0.58;
        const meterStrokes = createPhysicsStencilStrokes(
          matchedKind,
          boxX,
          boxY,
          boxW,
          boxH,
          cs.color || '#111827',
          cs.layerId || 'layer-1'
        );
        for (const id of allInvolved) consumedStrokeIds.add(id);
        if (matchedTextId) consumedTextIds.add(matchedTextId);
        replacements.set(cs.id, meterStrokes);
        for (const ms of meterStrokes) addedCompStrokeIds.push(ms.id);
        continue;
      }
    }

    // C. Hand-drawn Schematic or Pictorial Lamp on a circle/dome:
    //    (1) Circle + 'X' cross inside, OR
    //    (2) Circle/dome + internal filament (loop/coil/M/arch) and/or screw-base lines right underneath!
    const innerFilamentIds: string[] = [];
    const innerDiagStrokes: { id: string; slope: number }[] = [];
    for (const ds of strokes) {
      if (ds.id === cs.id || consumedStrokeIds.has(ds.id) || classifyCircuitStrokeKind(ds) !== null) {
        continue;
      }
      if (ds.tool === 'highlighter' || ds.points.length < 2) continue;
      const db = getStrokeBBoxHelper(ds);
      if (Math.hypot(db.cx - cx, db.cy - cy) > r * 0.65) continue;
      if (db.w > cb.w * 1.15 || db.h > cb.h * 1.15) continue;
      if (Math.hypot(db.w, db.h) < Math.max(7, r * 0.40)) continue;
      innerFilamentIds.push(ds.id);

      if (!ds.isShape || ds.shapeType === 'line') {
        const p0 = ds.points[0];
        const p1 = ds.points[ds.points.length - 1];
        const chord = distance(p0, p1);
        const dx = p1.x - p0.x;
        const dy = p1.y - p0.y;
        if (chord >= r * 0.75 && chord <= r * 2.4 && Math.abs(dx) >= r * 0.30 && Math.abs(dy) >= r * 0.30) {
          innerDiagStrokes.push({ id: ds.id, slope: dy / dx });
        }
      }
    }

    const baseStrokeIds: string[] = [];
    for (const bs of strokes) {
      if (
        bs.id === cs.id ||
        innerFilamentIds.includes(bs.id) ||
        consumedStrokeIds.has(bs.id) ||
        classifyCircuitStrokeKind(bs) !== null ||
        bs.tool === 'highlighter' ||
        bs.points.length < 2
      ) {
        continue;
      }
      const bb = getStrokeBBoxHelper(bs);
      if (bb.w > cb.w * 0.92 || bb.h > cb.h * 0.85) continue;
      if (Math.hypot(bb.w, bb.h) > Math.max(92, cb.w * 1.35)) continue;
      if (Math.hypot(bb.w, bb.h) < 4) continue;
      if (
        Math.abs(bb.cx - cx) <= cb.w * 0.52 &&
        bb.cy >= cb.maxY - cb.h * 0.26 &&
        bb.cy <= cb.maxY + cb.h * 0.82 &&
        bb.minY >= cy - cb.h * 0.10
      ) {
        baseStrokeIds.push(bs.id);
      }
    }

    const posDiag = innerDiagStrokes.find((d) => d.slope > 0.30 && d.slope < 3.1);
    const negDiag = innerDiagStrokes.find((d) => d.slope < -0.30 && d.slope > -3.1);
    const hasXCross = Boolean(posDiag && negDiag);
    const isPictorialBulbWithBase = baseStrokeIds.length >= 1 && (innerFilamentIds.length >= 1 || !requireContext);
    const isLassoCircleWithFilament = !requireContext && innerFilamentIds.length >= 1;

    if (hasXCross || isPictorialBulbWithBase || isLassoCircleWithFilament) {
      const lampInvolved = new Set<string>([
        cs.id,
        ...innerFilamentIds,
        ...(isPictorialBulbWithBase ? baseStrokeIds : []),
      ]);
      const hasWire = circleTouchesOrCrossesWire(cx, cy, r + 14, lampInvolved);
      if (!requireContext || hasWire || hasExistingCircuitCompOnPage || (hasXCross && baseStrokeIds.length >= 1)) {
        const bw = 96;
        const bh = 88;
        const bx = cx - bw / 2;
        const by = isPictorialBulbWithBase ? cb.minY : cy - bh * 0.848;
        const bulbStrokes = createPhysicsStencilStrokes(
          'bulb',
          bx,
          by,
          bw,
          bh,
          cs.color || '#111827',
          cs.layerId || 'layer-1'
        );
        for (const id of lampInvolved) consumedStrokeIds.add(id);
        replacements.set(cs.id, bulbStrokes);
        for (const bs of bulbStrokes) addedCompStrokeIds.push(bs.id);
      }
    }
  }

  // C2. Single-stroke Pear / Lightbulb Silhouette (wide rounded top dome + narrower bottom screw neck, or open-bottom arch dome + screw base!)
  for (const ps of strokes) {
    if (consumedStrokeIds.has(ps.id) || classifyCircuitStrokeKind(ps) !== null) continue;
    if (ps.tool === 'highlighter' || ps.points.length < 5) continue;
    const pb = getStrokeBBoxHelper(ps);
    if (pb.w < 18 || pb.h < 24 || pb.w > 165 || pb.h > 190) continue;

    // Open-bottom dome/arch ('arc', 'parabola', or inverted-U freehand) + bottom base/filament strokes
    const pFirst = ps.points[0];
    const pLast = ps.points[ps.points.length - 1];
    const diag = Math.hypot(pb.w, pb.h);
    const isArchDome =
      ((ps.shapeType === 'arc' || ps.shapeType === 'parabola') &&
        ps.points.length === 3 &&
        ps.points[1].y < Math.min(pFirst.y, pLast.y) - pb.h * 0.35) ||
      (!ps.isShape &&
        pFirst.y >= pb.minY + pb.h * 0.45 &&
        pLast.y >= pb.minY + pb.h * 0.45 &&
        distance(pFirst, pLast) <= pb.w * 0.92);

    // Closed pear silhouette: top 55% is wide dome, bottom 26% narrows into screw neck (and top 22% is NOT narrower than middle, distinguishing from vertical AA battery!)
    let isPearBulb = false;
    if (!ps.isShape && ps.points.length >= 8 && pb.h >= pb.w * 0.85 && pb.h <= pb.w * 2.35 && distance(pFirst, pLast) <= Math.max(36, diag * 0.50)) {
      let topMinX = Infinity, topMaxX = -Infinity;
      let upperMinX = Infinity, upperMaxX = -Infinity;
      let lowerMinX = Infinity, lowerMaxX = -Infinity;
      for (const pt of ps.points) {
        if (pt.y <= pb.minY + pb.h * 0.25) {
          if (pt.x < topMinX) topMinX = pt.x;
          if (pt.x > topMaxX) topMaxX = pt.x;
        }
        if (pt.y <= pb.minY + pb.h * 0.58) {
          if (pt.x < upperMinX) upperMinX = pt.x;
          if (pt.x > upperMaxX) upperMaxX = pt.x;
        }
        if (pt.y >= pb.maxY - pb.h * 0.26) {
          if (pt.x < lowerMinX) lowerMinX = pt.x;
          if (pt.x > lowerMaxX) lowerMaxX = pt.x;
        }
      }
      const topW = Number.isFinite(topMinX) ? topMaxX - topMinX : 0;
      const upperW = Number.isFinite(upperMinX) ? upperMaxX - upperMinX : 0;
      const lowerW = Number.isFinite(lowerMinX) ? lowerMaxX - lowerMinX : 0;
      if (
        upperW >= pb.w * 0.84 &&
        topW >= lowerW * 0.92 &&
        lowerW >= upperW * 0.14 &&
        lowerW <= upperW * 0.74
      ) {
        isPearBulb = true;
      }
    }

    if (!isPearBulb && !isArchDome) continue;

    const extraBulbIds: string[] = [];
    for (const es of strokes) {
      if (es.id === ps.id || consumedStrokeIds.has(es.id) || classifyCircuitStrokeKind(es) !== null) continue;
      if (es.tool === 'highlighter') continue;
      const eb = getStrokeBBoxHelper(es);
      if (eb.w > pb.w * 1.05 || eb.h > pb.h * 1.05 || Math.hypot(eb.w, eb.h) > Math.max(92, pb.w * 1.35)) continue;
      const insideDome =
        eb.cx >= pb.minX - 8 &&
        eb.cx <= pb.maxX + 8 &&
        eb.cy >= pb.minY - 6 &&
        eb.cy <= pb.maxY + pb.h * 0.72;
      if (insideDome) extraBulbIds.push(es.id);
    }

    if (isArchDome && extraBulbIds.length === 0) continue;
    const involved = new Set<string>([ps.id, ...extraBulbIds]);
    const hasWire = circleTouchesOrCrossesWire(pb.cx, pb.cy, Math.max(pb.w, pb.h) * 0.55, involved);
    if (requireContext && !hasWire && !hasExistingCircuitCompOnPage) continue;

    const bw = 96;
    const bh = 88;
    const bx = pb.cx - bw / 2;
    const by = pb.minY;
    const bulbStrokes = createPhysicsStencilStrokes(
      'bulb',
      bx,
      by,
      bw,
      bh,
      ps.color || '#111827',
      ps.layerId || 'layer-1'
    );
    for (const id of involved) consumedStrokeIds.add(id);
    replacements.set(ps.id, bulbStrokes);
    for (const bs of bulbStrokes) addedCompStrokeIds.push(bs.id);
  }

  // Helper: check if a bounding box encloses an already-recognized component deep inside its interior (meaning it's an outer circuit wire loop!)
  const boxEnclosesComponent = (minX: number, minY: number, maxX: number, maxY: number): boolean => {
    for (const [repAnchorId] of replacements) {
      const orig = strokes.find((st) => st.id === repAnchorId);
      if (!orig) continue;
      const ob = getStrokeBBoxHelper(orig);
      if (ob.cx > minX + 12 && ob.cx < maxX - 12 && ob.cy > minY + 12 && ob.cy < maxY - 12) {
        return true;
      }
    }
    for (const st of strokes) {
      if (classifyCircuitStrokeKind(st) === null) continue;
      const ob = getStrokeBBoxHelper(st);
      if (ob.cx > minX + 12 && ob.cx < maxX - 12 && ob.cy > minY + 12 && ob.cy < maxY - 12) {
        return true;
      }
    }
    return false;
  };

  // D1. Hand-drawn Pictorial Battery ('battery'):
  //     Supports:
  //     - 1-stroke stepped battery outline (main rectangle with narrower protruding button cap on left, right, or top),
  //     - 1-stroke OR multi-stroke (2..5 lines) rectangular/cylindrical box + small protruding cap nub,
  //     - Box + '+' / '-' polarity signs or typed '+'/'-'/'1.5V'/'9V' text,
  //     - Box + internal cell-band divider line!
  interface HandBoxCand {
    strokeIds: string[];
    primary: StrokeObject;
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
    w: number;
    h: number;
    cx: number;
    cy: number;
    isSteppedBattery: boolean;
  }

  const boxCandidates: HandBoxCand[] = [];

  // (a) Single-stroke boxes, cylinders, or stepped battery silhouettes
  for (const bs of strokes) {
    if (consumedStrokeIds.has(bs.id) || classifyCircuitStrokeKind(bs) !== null) continue;
    if (bs.tool === 'highlighter' || bs.points.length < 4) continue;
    const bb = getStrokeBBoxHelper(bs);
    if (bb.w < 22 || bb.h < 14 || bb.w > 225 || bb.h > 165) continue;
    const ratio = bb.w / bb.h;
    if (ratio < 0.30 || ratio > 4.2) continue;
    if (boxEnclosesComponent(bb.minX, bb.minY, bb.maxX, bb.maxY)) continue;

    const isSnappedBox =
      bs.shapeType === 'rectangle' ||
      bs.shapeType === 'parallelogram' ||
      bs.shapeType === 'cuboid' ||
      bs.shapeType === 'cylinder';
    const p0 = bs.points[0];
    const pLast = bs.points[bs.points.length - 1];
    const diag = Math.hypot(bb.w, bb.h);
    const isClosedFreehand =
      !bs.isShape && bs.points.length >= 5 && distance(p0, pLast) <= Math.max(38, diag * 0.50);
    if (!isSnappedBox && !isClosedFreehand) continue;

    // Exclude smooth near-circular loops without corners unless they have stepped battery profile
    let isSteppedBattery = false;
    if (!bs.isShape && bs.points.length >= 7) {
      if (bb.w >= bb.h * 1.05) {
        let lMinY = Infinity, lMaxY = -Infinity;
        let mrMinY = Infinity, mrMaxY = -Infinity;
        let rMinY = Infinity, rMaxY = -Infinity;
        let mlMinY = Infinity, mlMaxY = -Infinity;
        for (const p of bs.points) {
          if (p.x <= bb.minX + bb.w * 0.25) {
            if (p.y < lMinY) lMinY = p.y;
            if (p.y > lMaxY) lMaxY = p.y;
          }
          if (p.x >= bb.minX + bb.w * 0.33 && p.x <= bb.maxX - bb.w * 0.06) {
            if (p.y < mrMinY) mrMinY = p.y;
            if (p.y > mrMaxY) mrMaxY = p.y;
          }
          if (p.x >= bb.maxX - bb.w * 0.25) {
            if (p.y < rMinY) rMinY = p.y;
            if (p.y > rMaxY) rMaxY = p.y;
          }
          if (p.x >= bb.minX + bb.w * 0.06 && p.x <= bb.maxX - bb.w * 0.33) {
            if (p.y < mlMinY) mlMinY = p.y;
            if (p.y > mlMaxY) mlMaxY = p.y;
          }
        }
        const lSpan = Number.isFinite(lMinY) ? lMaxY - lMinY : 0;
        const mrSpan = Number.isFinite(mrMinY) ? mrMaxY - mrMinY : 0;
        const rSpan = Number.isFinite(rMinY) ? rMaxY - rMinY : 0;
        const mlSpan = Number.isFinite(mlMinY) ? mlMaxY - mlMinY : 0;
        if (
          (lSpan >= bb.h * 0.16 && lSpan <= bb.h * 0.76 && mrSpan >= bb.h * 0.85) ||
          (rSpan >= bb.h * 0.16 && rSpan <= bb.h * 0.76 && mlSpan >= bb.h * 0.85)
        ) {
          isSteppedBattery = true;
        }
      } else if (bb.h > bb.w * 1.08) {
        let tMinX = Infinity, tMaxX = -Infinity;
        let mMinX = Infinity, mMaxX = -Infinity;
        let bMinX = Infinity, bMaxX = -Infinity;
        for (const p of bs.points) {
          if (p.y <= bb.minY + bb.h * 0.25) {
            if (p.x < tMinX) tMinX = p.x;
            if (p.x > tMaxX) tMaxX = p.x;
          }
          if (p.y >= bb.minY + bb.h * 0.34 && p.y <= bb.maxY - bb.h * 0.22) {
            if (p.x < mMinX) mMinX = p.x;
            if (p.x > mMaxX) mMaxX = p.x;
          }
          if (p.y >= bb.maxY - bb.h * 0.22) {
            if (p.x < bMinX) bMinX = p.x;
            if (p.x > bMaxX) bMaxX = p.x;
          }
        }
        const tSpan = Number.isFinite(tMinX) ? tMaxX - tMinX : 0;
        const mSpan = Number.isFinite(mMinX) ? mMaxX - mMinX : 0;
        const bSpan = Number.isFinite(bMinX) ? bMaxX - bMinX : 0;
        if (tSpan >= bb.w * 0.16 && tSpan <= bb.w * 0.74 && mSpan >= bb.w * 0.85 && bSpan >= bb.w * 0.76) {
          isSteppedBattery = true;
        }
      }

      if (!isSteppedBattery && Math.abs(bb.w - bb.h) <= Math.max(bb.w, bb.h) * 0.35) {
        const rx = Math.max(10, bb.w / 2);
        const ry = Math.max(10, bb.h / 2);
        let errSum = 0;
        for (const p of bs.points) {
          errSum += Math.abs(Math.hypot((p.x - bb.cx) / rx, (p.y - bb.cy) / ry) - 1);
        }
        // Pure smooth circle (not oblong rectangle/box) -> leave for bulb/circle logic unless it has battery cap/polarity!
        if (errSum / bs.points.length <= 0.14) continue;
      }
    }

    boxCandidates.push({
      strokeIds: [bs.id],
      primary: bs,
      minX: bb.minX,
      minY: bb.minY,
      maxX: bb.maxX,
      maxY: bb.maxY,
      w: bb.w,
      h: bb.h,
      cx: bb.cx,
      cy: bb.cy,
      isSteppedBattery,
    });
  }

  // (b) Multi-stroke (2..5 strokes) hand-drawn boxes (e.g. 4 separate wall lines or 2 L-brackets)
  const wallPool = strokes.filter((s) => {
    if (consumedStrokeIds.has(s.id) || classifyCircuitStrokeKind(s) !== null) return false;
    if (s.tool === 'highlighter' || s.points.length < 2) return false;
    if (s.isShape && s.shapeType !== 'line') return false;
    if (boxCandidates.some((bc) => bc.strokeIds.includes(s.id))) return false;
    const b = getStrokeBBoxHelper(s);
    const d = Math.hypot(b.w, b.h);
    return d >= 12 && d <= 220;
  });
  const wallVisited = new Uint8Array(wallPool.length);
  for (let i = 0; i < wallPool.length; i++) {
    if (wallVisited[i]) continue;
    wallVisited[i] = 1;
    const grp: StrokeObject[] = [wallPool[i]];
    let grew = true;
    while (grew && grp.length < 5) {
      grew = false;
      for (let j = 0; j < wallPool.length; j++) {
        if (wallVisited[j]) continue;
        const cand = wallPool[j];
        const touchesGrp = grp.some((m) => {
          const mp0 = m.points[0];
          const mp1 = m.points[m.points.length - 1];
          const cp0 = cand.points[0];
          const cp1 = cand.points[cand.points.length - 1];
          return (
            distance(mp0, cp0) <= 20 ||
            distance(mp0, cp1) <= 20 ||
            distance(mp1, cp0) <= 20 ||
            distance(mp1, cp1) <= 20
          );
        });
        if (touchesGrp) {
          // Only merge if combined bbox stays compact (<= 220x165)
          let tMinX = Infinity, tMinY = Infinity, tMaxX = -Infinity, tMaxY = -Infinity;
          for (const ms of [...grp, cand]) {
            for (const p of ms.points) {
              if (p.x < tMinX) tMinX = p.x;
              if (p.y < tMinY) tMinY = p.y;
              if (p.x > tMaxX) tMaxX = p.x;
              if (p.y > tMaxY) tMaxY = p.y;
            }
          }
          if (tMaxX - tMinX <= 225 && tMaxY - tMinY <= 165) {
            wallVisited[j] = 1;
            grp.push(cand);
            grew = true;
            if (grp.length >= 5) break;
          }
        }
      }
    }
    if (grp.length >= 2) {
      let gMinX = Infinity, gMinY = Infinity, gMaxX = -Infinity, gMaxY = -Infinity;
      for (const ms of grp) {
        for (const p of ms.points) {
          if (p.x < gMinX) gMinX = p.x;
          if (p.y < gMinY) gMinY = p.y;
          if (p.x > gMaxX) gMaxX = p.x;
          if (p.y > gMaxY) gMaxY = p.y;
        }
      }
      const gw = gMaxX - gMinX;
      const gh = gMaxY - gMinY;
      if (gw >= 34 && gh >= 22 && gw <= 225 && gh <= 165 && !boxEnclosesComponent(gMinX, gMinY, gMaxX, gMaxY)) {
        let totalPts = 0;
        let wallPts = 0;
        let topMinX = Infinity, topMaxX = -Infinity;
        let botMinX = Infinity, botMaxX = -Infinity;
        let leftMinY = Infinity, leftMaxY = -Infinity;
        let rightMinY = Infinity, rightMaxY = -Infinity;
        const tolX = Math.max(6, gw * 0.22);
        const tolY = Math.max(6, gh * 0.22);
        for (const ms of grp) {
          for (const p of ms.points) {
            totalPts++;
            const onTop = p.y <= gMinY + tolY;
            const onBot = p.y >= gMaxY - tolY;
            const onLeft = p.x <= gMinX + tolX;
            const onRight = p.x >= gMaxX - tolX;
            if (onTop || onBot || onLeft || onRight) wallPts++;
            if (onTop) {
              topMinX = Math.min(topMinX, p.x);
              topMaxX = Math.max(topMaxX, p.x);
            }
            if (onBot) {
              botMinX = Math.min(botMinX, p.x);
              botMaxX = Math.max(botMaxX, p.x);
            }
            if (onLeft) {
              leftMinY = Math.min(leftMinY, p.y);
              leftMaxY = Math.max(leftMaxY, p.y);
            }
            if (onRight) {
              rightMinY = Math.min(rightMinY, p.y);
              rightMaxY = Math.max(rightMaxY, p.y);
            }
          }
        }
        const closedWalls =
          totalPts >= 4 &&
          wallPts / totalPts >= 0.80 &&
          topMaxX - topMinX >= gw * 0.55 &&
          botMaxX - botMinX >= gw * 0.55 &&
          leftMaxY - leftMinY >= gh * 0.55 &&
          rightMaxY - rightMinY >= gh * 0.55;
        if (closedWalls) {
          boxCandidates.push({
            strokeIds: grp.map((s) => s.id),
            primary: grp[0],
            minX: gMinX,
            minY: gMinY,
            maxX: gMaxX,
            maxY: gMaxY,
            w: gw,
            h: gh,
            cx: (gMinX + gMaxX) / 2,
            cy: (gMinY + gMaxY) / 2,
            isSteppedBattery: false,
          });
        }
      }
    }
  }

  for (const bc of boxCandidates) {
    if (bc.strokeIds.some((id) => consumedStrokeIds.has(id))) continue;
    const boxIdSet = new Set<string>(bc.strokeIds);

    // 1. Protruding battery cap nub on Left, Right, or Top wall
    const capIds: string[] = [];
    for (const cs of strokes) {
      if (boxIdSet.has(cs.id) || consumedStrokeIds.has(cs.id) || classifyCircuitStrokeKind(cs) !== null) continue;
      if (cs.tool === 'highlighter' || cs.points.length < 2) continue;
      const cb = getStrokeBBoxHelper(cs);
      if (Math.max(cb.w, cb.h) < 3.5) continue;
      if (Math.hypot(cb.w, cb.h) > Math.max(64, Math.max(bc.w, bc.h) * 0.85)) continue;

      // Reject pure straight horizontal/vertical wire leads (e.g. a 2-point straight wire going away from the box)
      if (cs.shapeType === 'line' && cs.points.length === 2 && (cb.h <= 3 || cb.w <= 3) && Math.max(cb.w, cb.h) > 22) {
        continue;
      }

      const isLeftCap =
        cb.minX < bc.minX - 2 &&
        cb.maxX >= bc.minX - 10 &&
        cb.minX <= bc.minX + 10 &&
        cb.w <= Math.max(32, bc.w * 0.42) &&
        cb.h >= bc.h * 0.16 &&
        cb.h <= bc.h * 0.80 &&
        Math.abs(cb.cy - bc.cy) <= bc.h * 0.34 &&
        (cs.points.length >= 3 || cb.h >= 8);
      const isRightCap =
        cb.maxX > bc.maxX + 2 &&
        cb.minX <= bc.maxX + 10 &&
        cb.maxX >= bc.maxX - 10 &&
        cb.w <= Math.max(32, bc.w * 0.42) &&
        cb.h >= bc.h * 0.16 &&
        cb.h <= bc.h * 0.80 &&
        Math.abs(cb.cy - bc.cy) <= bc.h * 0.34 &&
        (cs.points.length >= 3 || cb.h >= 8);
      const isTopCap =
        cb.minY < bc.minY - 2 &&
        cb.maxY >= bc.minY - 10 &&
        cb.minY <= bc.minY + 10 &&
        cb.h <= Math.max(32, bc.h * 0.42) &&
        cb.w >= bc.w * 0.14 &&
        cb.w <= bc.w * 0.76 &&
        Math.abs(cb.cx - bc.cx) <= bc.w * 0.36 &&
        (cs.points.length >= 3 || cb.w >= 8);

      if (isLeftCap || isRightCap || isTopCap) {
        capIds.push(cs.id);
      }
    }

    // 2. '+' / '-' polarity strokes or typed '+'/'-'/'1.5V'/'9V' text near/inside the box
    const signIds: string[] = [];
    let hasPlusSign = false;
    const nearbyShortStrokes = strokes.filter((ss) => {
      if (boxIdSet.has(ss.id) || capIds.includes(ss.id) || consumedStrokeIds.has(ss.id)) return false;
      if (classifyCircuitStrokeKind(ss) !== null || ss.tool === 'highlighter') return false;
      const sb = getStrokeBBoxHelper(ss);
      if (Math.max(sb.w, sb.h) < 3 || Math.max(sb.w, sb.h) > 40) return false;
      return (
        sb.cx >= bc.minX - 46 &&
        sb.cx <= bc.maxX + 46 &&
        sb.cy >= bc.minY - 36 &&
        sb.cy <= bc.maxY + 36
      );
    });
    for (let i = 0; i < nearbyShortStrokes.length; i++) {
      const s1 = nearbyShortStrokes[i];
      const b1 = getStrokeBBoxHelper(s1);
      const isH1 = b1.w >= 3.5 && b1.h <= Math.max(8, b1.w * 0.50);
      const isV1 = b1.h >= 3.5 && b1.w <= Math.max(8, b1.h * 0.50);
      if (isH1) {
        for (let j = 0; j < nearbyShortStrokes.length; j++) {
          if (i === j) continue;
          const s2 = nearbyShortStrokes[j];
          const b2 = getStrokeBBoxHelper(s2);
          const isV2 = b2.h >= 3.5 && b2.w <= Math.max(8, b2.h * 0.50);
          if (isV2 && Math.hypot(b1.cx - b2.cx, b1.cy - b2.cy) <= 14) {
            hasPlusSign = true;
            if (!signIds.includes(s1.id)) signIds.push(s1.id);
            if (!signIds.includes(s2.id)) signIds.push(s2.id);
          }
        }
      } else if (isV1) {
        // handled when paired with horizontal stroke
      }
    }
    if (hasPlusSign || bc.isSteppedBattery || capIds.length > 0) {
      for (const ss of nearbyShortStrokes) {
        if (signIds.includes(ss.id)) continue;
        const sb = getStrokeBBoxHelper(ss);
        if (sb.w >= 3.5 && sb.w <= 30 && sb.h <= Math.max(7, sb.w * 0.45)) {
          signIds.push(ss.id);
        }
      }
    }

    const matchedBatTextIds: string[] = [];
    for (const tx of texts) {
      if (consumedTextIds.has(tx.id)) continue;
      const clean = (tx.text || '').trim();
      if (!/^(\+|-|−|\+\s*\/?\s*-|\d+([.,]\d+)?\s*v|e)$/i.test(clean)) continue;
      const fs = tx.fontSize || 22;
      const tcx = tx.x + fs * 0.4;
      const tcy = tx.y + fs * 0.5;
      if (tcx >= bc.minX - 44 && tcx <= bc.maxX + 44 && tcy >= bc.minY - 36 && tcy <= bc.maxY + 36) {
        matchedBatTextIds.push(tx.id);
      }
    }

    // 3. Internal cell-band divider line across the battery body
    const dividerIds: string[] = [];
    for (const ds of strokes) {
      if (
        boxIdSet.has(ds.id) ||
        capIds.includes(ds.id) ||
        signIds.includes(ds.id) ||
        consumedStrokeIds.has(ds.id) ||
        classifyCircuitStrokeKind(ds) !== null ||
        ds.tool === 'highlighter'
      ) {
        continue;
      }
      const db = getStrokeBBoxHelper(ds);
      if (
        bc.w >= bc.h * 1.12 &&
        db.cx >= bc.minX + bc.w * 0.14 &&
        db.cx <= bc.maxX - bc.w * 0.14 &&
        Math.abs(db.cy - bc.cy) <= bc.h * 0.25 &&
        db.h >= bc.h * 0.62 &&
        db.h <= bc.h * 1.22 &&
        db.w <= Math.max(12, db.h * 0.32)
      ) {
        dividerIds.push(ds.id);
      } else if (
        bc.h > bc.w * 1.12 &&
        db.cy >= bc.minY + bc.h * 0.14 &&
        db.cy <= bc.maxY - bc.h * 0.14 &&
        Math.abs(db.cx - bc.cx) <= bc.w * 0.25 &&
        db.w >= bc.w * 0.62 &&
        db.w <= bc.w * 1.22 &&
        db.h <= Math.max(12, db.w * 0.32)
      ) {
        dividerIds.push(ds.id);
      }
    }

    const allBatInvolved = new Set<string>([
      ...bc.strokeIds,
      ...capIds,
      ...signIds,
      ...dividerIds,
    ]);
    const hasWire = circleTouchesOrCrossesWire(bc.cx, bc.cy, Math.max(bc.w, bc.h) * 0.55, allBatInvolved);
    const isTier1Battery =
      bc.isSteppedBattery ||
      capIds.length > 0 ||
      hasPlusSign ||
      matchedBatTextIds.length > 0 ||
      (dividerIds.length > 0 && (!requireContext || hasWire || hasExistingCircuitCompOnPage));

    if (!isTier1Battery) continue;
    if (
      requireContext &&
      !hasWire &&
      !hasExistingCircuitCompOnPage &&
      !hasPlusSign &&
      matchedBatTextIds.length === 0 &&
      !(bc.isSteppedBattery && capIds.length >= 0) &&
      capIds.length === 0
    ) {
      continue;
    }

    const bw = Math.max(70, Math.min(104, Math.round(Math.max(bc.w, bc.h))));
    const bh = Math.max(40, Math.min(58, Math.round(bw * 0.56)));
    const bx = bc.cx - bw / 2;
    const by = bc.cy - bh / 2;
    const batStrokes = createPhysicsStencilStrokes(
      'battery',
      bx,
      by,
      bw,
      bh,
      bc.primary.color || '#111827',
      bc.primary.layerId || 'layer-1'
    );
    for (const id of allBatInvolved) consumedStrokeIds.add(id);
    for (const tid of matchedBatTextIds) consumedTextIds.add(tid);
    replacements.set(bc.primary.id, batStrokes);
    for (const bs of batStrokes) addedCompStrokeIds.push(bs.id);
  }

  // D2. Hand-drawn Schematic Voltage Source (Long + Short parallel plates, vertical OR horizontal, relaxed hand wobble!)
  const plateBars = strokes.filter((s) => {
    if (consumedStrokeIds.has(s.id) || classifyCircuitStrokeKind(s) !== null) return false;
    if (s.tool === 'highlighter' || s.points.length < 2) return false;
    if (s.isShape && s.shapeType !== 'line') return false;
    const b = getStrokeBBoxHelper(s);
    const isVertPlate = b.h >= 8 && b.h <= 145 && b.w <= Math.max(16, b.h * 0.42);
    const isHorizPlate = b.w >= 8 && b.w <= 145 && b.h <= Math.max(16, b.w * 0.42);
    if (!isVertPlate && !isHorizPlate) return false;
    let pLen = 0;
    for (let i = 1; i < s.points.length; i++) pLen += distance(s.points[i - 1], s.points[i]);
    return distance(s.points[0], s.points[s.points.length - 1]) >= pLen * 0.72;
  });

  for (let i = 0; i < plateBars.length; i++) {
    const a = plateBars[i];
    if (consumedStrokeIds.has(a.id)) continue;
    const ba = getStrokeBBoxHelper(a);
    const aIsVert = ba.h >= ba.w;
    for (let j = i + 1; j < plateBars.length; j++) {
      const b = plateBars[j];
      if (consumedStrokeIds.has(b.id)) continue;
      const bb = getStrokeBBoxHelper(b);
      const bIsVert = bb.h >= bb.w;
      if (aIsVert !== bIsVert) continue;

      const gap = aIsVert ? Math.abs(ba.cx - bb.cx) : Math.abs(ba.cy - bb.cy);
      if (gap < 6 || gap > 52) continue;
      const longBox = (aIsVert ? ba.h >= bb.h : ba.w >= bb.w) ? ba : bb;
      const shortBox = longBox === ba ? bb : ba;
      const longLen = aIsVert ? longBox.h : longBox.w;
      const shortLen = aIsVert ? shortBox.h : shortBox.w;
      if (longLen < 26 || shortLen < 8 || longLen < shortLen * 1.24 || shortLen > longLen * 0.80) continue;
      const alignOff = aIsVert ? Math.abs(ba.cy - bb.cy) : Math.abs(ba.cx - bb.cx);
      if (alignOff > longLen * 0.22) continue;
      // Real voltage-source plates are centered: the long plate extends past BOTH ends of the short plate (rejects 'η' where tops align!)
      const extendsBothEnds = aIsVert
        ? longBox.minY < shortBox.minY - 2.5 && longBox.maxY > shortBox.maxY + 2.5
        : longBox.minX < shortBox.minX - 2.5 && longBox.maxX > shortBox.maxX + 2.5;
      if (!extendsBothEnds) continue;

      // Reject if any stroke bridges across the gap between the two plates (e.g. 'π', 'Π', 'Η', 'η' arch/crossbar!)
      const minPlateCoord = aIsVert ? Math.min(ba.cx, bb.cx) : Math.min(ba.cy, bb.cy);
      const maxPlateCoord = aIsVert ? Math.max(ba.cx, bb.cx) : Math.max(ba.cy, bb.cy);
      const hasBridgingStroke = strokes.some((bs) => {
        if (bs.id === a.id || bs.id === b.id || consumedStrokeIds.has(bs.id)) return false;
        const bsb = getStrokeBBoxHelper(bs);
        if (aIsVert) {
          return (
            bsb.minX <= minPlateCoord + 4 &&
            bsb.maxX >= maxPlateCoord - 4 &&
            bsb.maxY >= Math.min(ba.minY, bb.minY) - 8 &&
            bsb.minY <= Math.max(ba.maxY, bb.maxY) + 8 &&
            bsb.w <= gap + 28
          );
        }
        return (
          bsb.minY <= minPlateCoord + 4 &&
          bsb.maxY >= maxPlateCoord - 4 &&
          bsb.maxX >= Math.min(ba.minX, bb.minX) - 8 &&
          bsb.minX <= Math.max(ba.maxX, bb.maxX) + 8 &&
          bsb.h <= gap + 28
        );
      });
      if (hasBridgingStroke) continue;

      const pairSet = new Set<string>([a.id, b.id]);
      const midX = (ba.cx + bb.cx) / 2;
      const midY = (ba.cy + bb.cy) / 2;
      // Swallow any '+' / '-' short strokes right next to the plates
      for (const ss of strokes) {
        if (pairSet.has(ss.id) || consumedStrokeIds.has(ss.id) || classifyCircuitStrokeKind(ss) !== null) continue;
        const sb = getStrokeBBoxHelper(ss);
        if (Math.max(sb.w, sb.h) <= 28 && Math.hypot(sb.cx - midX, sb.cy - midY) <= 44) {
          pairSet.add(ss.id);
        }
      }
      const touchesWire = circleTouchesOrCrossesWire(midX, midY, gap / 2 + 16, pairSet);
      if (requireContext && !touchesWire && !hasExistingCircuitCompOnPage) continue;

      const vw = 72;
      const vh = Math.max(46, Math.min(72, Math.round(longLen * 1.05)));
      const vx = midX - vw / 2;
      const vy = midY - vh / 2;
      const vsStrokes = createPhysicsStencilStrokes(
        'voltage-source',
        vx,
        vy,
        vw,
        vh,
        a.color || '#111827',
        a.layerId || 'layer-1'
      );
      for (const id of pairSet) consumedStrokeIds.add(id);
      replacements.set(a.id, vsStrokes);
      for (const vs of vsStrokes) addedCompStrokeIds.push(vs.id);
      break;
    }
  }

  // E. Hand-drawn Zig-Zag Resistor ('/\/\/\')
  for (const rs of strokes) {
    if (consumedStrokeIds.has(rs.id) || classifyCircuitStrokeKind(rs) !== null) continue;
    if (rs.isShape || rs.tool === 'highlighter' || rs.points.length < 6) continue;
    const rb = getStrokeBBoxHelper(rs);
    if (rb.w < 24 || rb.w > 185 || rb.h < 10 || rb.h > 95 || rb.w < rb.h * 1.15) continue;
    if (distance(rs.points[0], rs.points[rs.points.length - 1]) < rb.w * 0.48) continue;

    let pathLen = 0;
    let crossings = 0;
    let lastSign = 0;
    const dead = Math.max(2.8, rb.h * 0.16);
    for (let i = 0; i < rs.points.length; i++) {
      if (i > 0) pathLen += distance(rs.points[i - 1], rs.points[i]);
      const dy = rs.points[i].y - rb.cy;
      if (Math.abs(dy) >= dead) {
        const sgn = dy > 0 ? 1 : -1;
        if (lastSign !== 0 && sgn !== lastSign) crossings++;
        lastSign = sgn;
      }
    }
    if (crossings >= 3 && pathLen >= rb.w * 1.55) {
      const inv = new Set<string>([rs.id]);
      const hasWire = circleTouchesOrCrossesWire(rb.cx, rb.cy, rb.w * 0.55, inv);
      if (requireContext && !hasWire && !hasExistingCircuitCompOnPage) continue;
      const rw = Math.max(68, Math.min(92, Math.round(rb.w)));
      const rh = 36;
      const rx = rb.cx - rw / 2;
      const ry = rb.cy - rh / 2;
      const resStroke: StrokeObject = {
        id: `st-${Date.now()}-hres-${Math.random().toString(36).slice(2, 6)}`,
        tool: 'pen',
        color: rs.color || '#111827',
        width: 2.0,
        opacity: 1,
        points: makePolygonBezier([
          { x: rx, y: ry },
          { x: rx + rw, y: ry },
          { x: rx + rw, y: ry + rh },
          { x: rx, y: ry + rh },
        ]),
        layerId: rs.layerId || 'layer-1',
        isShape: true,
        shapeType: 'resistor',
      };
      consumedStrokeIds.add(rs.id);
      replacements.set(rs.id, [resStroke]);
      addedCompStrokeIds.push(resStroke.id);
    }
  }

  // F. Tier-2 Explicit Circuit Intent Fallback (ONLY when user explicitly clicks Sim / Ένωση / Ολοκλήρωση on a Lasso selection!):
  //    If the user sketched a hasty plain rectangular box (as Battery) + circle/load (as Bulb) without '+'/'-' or cap nub,
  //    recognize them cleanly!
  if (explicitCircuitIntent) {
    const hasForceArrow = strokes.some(
      (s) => Boolean(s.arrowEnd || s.shapeType === 'arrow' || s.shapeType === 'spring-pointer')
    );
    const hasSourceAlready =
      strokes.some(
        (s) =>
          !consumedStrokeIds.has(s.id) &&
          (s.shapeType === 'battery' || s.shapeType === 'voltage-source')
      ) ||
      Array.from(replacements.values()).some((arr) =>
        arr.some((s) => s.shapeType === 'battery' || s.shapeType === 'voltage-source')
      );

    if (!hasSourceAlready && !hasForceArrow) {
      const remainingBoxes = boxCandidates
        .filter(
          (bc) =>
            !bc.strokeIds.some((id) => consumedStrokeIds.has(id)) &&
            !boxEnclosesComponent(bc.minX, bc.minY, bc.maxX, bc.maxY) &&
            strokes.length > bc.strokeIds.length
        )
        .sort((a, b) => {
          const scoreA = a.w >= a.h ? 2 : 1;
          const scoreB = b.w >= b.h ? 2 : 1;
          if (scoreB !== scoreA) return scoreB - scoreA;
          return a.w * a.h - b.w * b.h;
        });

      if (remainingBoxes.length > 0) {
        const bc = remainingBoxes[0];
        const bw = Math.max(70, Math.min(104, Math.round(Math.max(bc.w, bc.h))));
        const bh = Math.max(40, Math.min(58, Math.round(bw * 0.56)));
        const batStrokes = createPhysicsStencilStrokes(
          'battery',
          bc.cx - bw / 2,
          bc.cy - bh / 2,
          bw,
          bh,
          bc.primary.color || '#111827',
          bc.primary.layerId || 'layer-1'
        );
        for (const id of bc.strokeIds) consumedStrokeIds.add(id);
        replacements.set(bc.primary.id, batStrokes);
        for (const bs of batStrokes) addedCompStrokeIds.push(bs.id);
      }
    }

    const hasSourceNow =
      strokes.some(
        (s) =>
          !consumedStrokeIds.has(s.id) &&
          (s.shapeType === 'battery' || s.shapeType === 'voltage-source')
      ) ||
      Array.from(replacements.values()).some((arr) =>
        arr.some((s) => s.shapeType === 'battery' || s.shapeType === 'voltage-source')
      );
    const hasLoadOrMeterNow =
      strokes.some((s) => {
        if (consumedStrokeIds.has(s.id)) return false;
        const k = classifyCircuitStrokeKind(s);
        return k !== null && k !== 'battery' && k !== 'voltage-source';
      }) ||
      Array.from(replacements.values()).some((arr) =>
        arr.some((s) => {
          const k = classifyCircuitStrokeKind(s);
          return k !== null && k !== 'battery' && k !== 'voltage-source';
        })
      );

    if (hasSourceNow && !hasLoadOrMeterNow && !hasForceArrow) {
      for (const cs of strokes) {
        if (consumedStrokeIds.has(cs.id) || classifyCircuitStrokeKind(cs) !== null) continue;
        if (cs.tool === 'highlighter' || cs.points.length < 4) continue;
        const cb = getStrokeBBoxHelper(cs);
        if (cb.w < 18 || cb.h < 18 || cb.w > 155 || cb.h > 155) continue;
        if (cb.w / cb.h < 0.52 || cb.w / cb.h > 1.85) continue;
        const p0 = cs.points[0];
        const pN = cs.points[cs.points.length - 1];
        const isCirc =
          cs.shapeType === 'circle' ||
          cs.shapeType === 'ellipse' ||
          (!cs.isShape && cs.points.length >= 6 && distance(p0, pN) <= Math.max(30, Math.hypot(cb.w, cb.h) * 0.45));
        if (!isCirc) continue;
        const bw = 96;
        const bh = 88;
        const bulbStrokes = createPhysicsStencilStrokes(
          'bulb',
          cb.cx - bw / 2,
          cb.cy - bh * 0.848,
          bw,
          bh,
          cs.color || '#111827',
          cs.layerId || 'layer-1'
        );
        consumedStrokeIds.add(cs.id);
        replacements.set(cs.id, bulbStrokes);
        for (const bs of bulbStrokes) addedCompStrokeIds.push(bs.id);
        break;
      }
    }
  }

  // G. Freehand Wire Corner-Splitting & Straightening (when convertFreehandWires === true):
  //    Turns remaining hand-drawn freehand wire strokes (including L-shaped / U-shaped / rectangular wire paths!)
  //    into clean 2-point `shapeType: 'line'` segments so circuit alignment & simulation handle them 100% natively!
  const addedWireStrokeIds: string[] = [];
  const hasAnyCircuitElementNow =
    addedCompStrokeIds.length > 0 || strokes.some((s) => classifyCircuitStrokeKind(s) !== null);

  if (convertFreehandWires && hasAnyCircuitElementNow) {
    for (const ws of strokes) {
      if (consumedStrokeIds.has(ws.id) || classifyCircuitStrokeKind(ws) !== null) continue;
      if (ws.isShape || ws.tool === 'highlighter' || ws.points.length < 2) continue;
      const wb = getStrokeBBoxHelper(ws);
      const diag = Math.hypot(wb.w, wb.h);
      if (diag < 14) continue;

      const simplified = rdpSimplify(ws.points, Math.max(9, diag * 0.062));
      const verts: { x: number; y: number }[] = [];
      for (const pt of simplified) {
        if (verts.length === 0 || distance(verts[verts.length - 1], pt) >= 12) {
          verts.push({ x: pt.x, y: pt.y });
        }
      }
      if (verts.length < 2) {
        const p0 = ws.points[0];
        const pN = ws.points[ws.points.length - 1];
        if (distance(p0, pN) >= 12) {
          verts.length = 0;
          verts.push({ x: p0.x, y: p0.y }, { x: pN.x, y: pN.y });
        }
      }
      if (verts.length < 2) continue;

      // Orthogonalize nearly horizontal/vertical legs (<= 14°) while keeping consecutive vertices welded
      for (let k = 0; k < verts.length - 1; k++) {
        const a = verts[k];
        const b = verts[k + 1];
        const dx = Math.abs(b.x - a.x);
        const dy = Math.abs(b.y - a.y);
        if (dx >= 14 && dy <= dx * 0.25) {
          const avgY = (a.y + b.y) / 2;
          a.y = avgY;
          b.y = avgY;
        } else if (dy >= 14 && dx <= dy * 0.25) {
          const avgX = (a.x + b.x) / 2;
          a.x = avgX;
          b.x = avgX;
        }
      }

      const wireSegStrokes: StrokeObject[] = [];
      for (let k = 0; k < verts.length - 1; k++) {
        const a = verts[k];
        const b = verts[k + 1];
        if (distance(a, b) < 8) continue;
        const wid = `st-${Date.now()}-hw-${k}-${Math.random().toString(36).slice(2, 6)}`;
        wireSegStrokes.push({
          ...ws,
          id: wid,
          isShape: true,
          shapeType: 'line',
          fillStyle: 'none',
          fillColor: undefined,
          keyNodeIndices: undefined,
          points: [
            { x: a.x, y: a.y, pressure: 0.7 },
            {
              x: b.x,
              y: b.y,
              cx: (a.x + b.x) / 2,
              cy: (a.y + b.y) / 2,
              pressure: 0.7,
            },
          ],
        });
        addedWireStrokeIds.push(wid);
      }

      if (wireSegStrokes.length > 0) {
        consumedStrokeIds.add(ws.id);
        replacements.set(ws.id, wireSegStrokes);
      }
    }
  }

  if (consumedStrokeIds.size === 0) {
    return {
      changed: false,
      strokes,
      removedStrokeIds: [],
      addedCompStrokeIds: [],
      addedWireStrokeIds: [],
      removedTextIds: [],
    };
  }

  const nextStrokes: StrokeObject[] = [];
  for (const s of strokes) {
    const rep = replacements.get(s.id);
    if (rep) {
      nextStrokes.push(...rep);
      continue;
    }
    if (consumedStrokeIds.has(s.id)) continue;
    nextStrokes.push(s);
  }

  return {
    changed: true,
    strokes: nextStrokes,
    removedStrokeIds: Array.from(consumedStrokeIds),
    addedCompStrokeIds,
    addedWireStrokeIds,
    removedTextIds: Array.from(consumedTextIds),
  };
}
