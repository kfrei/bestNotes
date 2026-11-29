import type { BezierPoint, StrokeObject } from '../../types/note';
import { pointToSegmentDist } from '../../simulations/modules/circuits/circuitSymbolClassifierAndTerminals';
import { distance, perpendicularDistance, rdpSimplify, smoothStrokeToBezier } from './coreStrokePrimitives';
import { computeResistorOrSpringPoints, ensureWaveBezierPoints } from './physicsStencilsAndShapeRecognition';

/**
 * Extracts a sparse, meaningful set of Key Node indices for a freehand stroke:
 * - Always includes the 2 endpoints (index 0 and index n - 1)
 * - Places interior nodes strictly at distinct peaks, valleys, and sharp turning corners ("διακριτές κορυφές")
 *   (e.g. ~5 interior peaks -> ~7 total nodes for a multi-peak wave, and capped at 8-10 nodes even for complex lines).
 */
export function computeFreehandKeyNodeIndices(pts: BezierPoint[]): number[] {
  const n = pts.length;
  if (n === 0) return [];
  if (n === 1) return [0];
  if (n === 2) return [0, 1];
  if (n <= 5) return pts.map((_, idx) => idx);

  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  const cumLen = new Float64Array(n);
  cumLen[0] = 0;

  for (let i = 0; i < n; i++) {
    const p = pts[i];
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
    if (i > 0) {
      cumLen[i] = cumLen[i - 1] + distance(pts[i - 1], p);
    }
  }

  const totalLen = cumLen[n - 1];
  const diag = Math.hypot(maxX - minX, maxY - minY);
  if (totalLen < 24 || diag < 16) {
    return [0, Math.floor((n - 1) / 2), n - 1];
  }

  // Lightly smooth a copy of points (3 passes) so 1-2px hand tremor never triggers false peaks
  let sm = pts.map((p) => ({ x: p.x, y: p.y }));
  for (let pass = 0; pass < 3; pass++) {
    const next = sm.map((p) => ({ ...p }));
    for (let i = 1; i < n - 1; i++) {
      next[i].x = 0.25 * sm[i - 1].x + 0.5 * sm[i].x + 0.25 * sm[i + 1].x;
      next[i].y = 0.25 * sm[i - 1].y + 0.5 * sm[i].y + 0.25 * sm[i + 1].y;
    }
    sm = next;
  }

  // 1. Compute local turning angle (0..180 deg) at each interior point over an arc-length window
  const lookDist = Math.max(10, Math.min(28, diag * 0.09, totalLen * 0.065));
  const turnDeg = new Float64Array(n);
  for (let i = 1; i < n - 1; i++) {
    let prev = i - 1;
    while (prev > 0 && cumLen[i] - cumLen[prev] < lookDist) prev--;
    let next = i + 1;
    while (next < n - 1 && cumLen[next] - cumLen[i] < lookDist) next++;

    const v1x = sm[i].x - sm[prev].x;
    const v1y = sm[i].y - sm[prev].y;
    const v2x = sm[next].x - sm[i].x;
    const v2y = sm[next].y - sm[i].y;
    const m1 = Math.hypot(v1x, v1y);
    const m2 = Math.hypot(v2x, v2y);
    if (m1 > 1e-3 && m2 > 1e-3) {
      const cosA = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (m1 * m2)));
      turnDeg[i] = (Math.acos(cosA) * 180) / Math.PI;
    }
  }

  // 2. Hysteresis 1D Local Extrema detector (finds true crests & troughs without slope noise)
  const findHysteresisExtrema = (coord: 'x' | 'y', prom: number): { idx: number; prominence: number }[] => {
    const out: { idx: number; prominence: number }[] = [];
    let minVal = sm[0][coord];
    let maxVal = sm[0][coord];
    let minIdx = 0;
    let maxIdx = 0;
    let mode: 'max' | 'min' | 'both' = 'both';

    for (let i = 1; i < n; i++) {
      const v = sm[i][coord];
      if (mode === 'both') {
        if (v > maxVal) {
          maxVal = v;
          maxIdx = i;
        }
        if (v < minVal) {
          minVal = v;
          minIdx = i;
        }
        if (maxVal - v >= prom && maxIdx > 0) {
          out.push({ idx: maxIdx, prominence: maxVal - minVal });
          minVal = v;
          minIdx = i;
          mode = 'min';
        } else if (v - minVal >= prom && minIdx > 0) {
          out.push({ idx: minIdx, prominence: maxVal - minVal });
          maxVal = v;
          maxIdx = i;
          mode = 'max';
        }
      } else if (mode === 'max') {
        if (v > maxVal) {
          maxVal = v;
          maxIdx = i;
        } else if (maxVal - v >= prom) {
          out.push({ idx: maxIdx, prominence: maxVal - minVal });
          minVal = v;
          minIdx = i;
          mode = 'min';
        }
      } else {
        if (v < minVal) {
          minVal = v;
          minIdx = i;
        } else if (v - minVal >= prom) {
          out.push({ idx: minIdx, prominence: maxVal - minVal });
          maxVal = v;
          maxIdx = i;
          mode = 'max';
        }
      }
    }
    return out;
  };

  const prominenceThreshold = Math.max(5.5, diag * 0.042);
  const yExtrema = findHysteresisExtrema('y', prominenceThreshold);
  const xExtrema = findHysteresisExtrema('x', prominenceThreshold * 1.15);

  const candidateMap = new Map<number, number>(); // idx -> score
  const minEndArc = Math.max(12, Math.min(30, totalLen * 0.055));

  const addCandidate = (rawIdx: number, bonusScore: number) => {
    // Refine within a small local neighborhood to sit right on the sharpest apex of the peak
    let bestIdx = rawIdx;
    let bestTurn = turnDeg[rawIdx];
    for (let j = Math.max(1, rawIdx - 4); j <= Math.min(n - 2, rawIdx + 4); j++) {
      if (Math.abs(cumLen[j] - cumLen[rawIdx]) <= lookDist * 0.65 && turnDeg[j] > bestTurn * 1.05) {
        bestTurn = turnDeg[j];
        bestIdx = j;
      }
    }
    if (cumLen[bestIdx] < minEndArc || totalLen - cumLen[bestIdx] < minEndArc) return;
    const score = bestTurn + bonusScore;
    const prevScore = candidateMap.get(bestIdx) ?? -1;
    if (score > prevScore) {
      candidateMap.set(bestIdx, score);
    }
  };

  for (const ex of yExtrema) addCandidate(ex.idx, 45 + Math.min(40, ex.prominence * 0.4));
  for (const ex of xExtrema) addCandidate(ex.idx, 35 + Math.min(35, ex.prominence * 0.35));

  // Also include sharp local turning-angle peaks (e.g., diagonal corners that don't reverse X or Y)
  for (let i = 2; i < n - 2; i++) {
    if (turnDeg[i] >= 36 && turnDeg[i] >= turnDeg[i - 1] && turnDeg[i] >= turnDeg[i + 1]) {
      addCandidate(i, 15);
    }
  }

  // 3. Sort candidates along the stroke and merge any candidates that are too close to each other
  const sortedCandidates = Array.from(candidateMap.entries())
    .map(([idx, score]) => ({ idx, score }))
    .sort((a, b) => a.idx - b.idx);

  const minNodeArc = Math.max(16, Math.min(40, totalLen * 0.068, diag * 0.095));
  const minNodeEuclid = Math.max(12, diag * 0.065);
  const merged: { idx: number; score: number }[] = [];

  for (const cand of sortedCandidates) {
    if (merged.length === 0) {
      merged.push(cand);
      continue;
    }
    const prev = merged[merged.length - 1];
    const arcDiff = cumLen[cand.idx] - cumLen[prev.idx];
    const euclidDiff = distance(pts[cand.idx], pts[prev.idx]);
    if (arcDiff < minNodeArc || euclidDiff < minNodeEuclid) {
      if (cand.score > prev.score) {
        merged[merged.length - 1] = cand;
      }
    } else {
      merged.push(cand);
    }
  }

  // 4. Cap maximum interior nodes so even very complex lines have a clean, small set of nodes (e.g. <= 7 interior + 2 ends = <= 9 nodes)
  const maxInterior = totalLen > diag * 3.2 ? 7 : 6;
  let finalInteriorIndices: number[];
  if (merged.length > maxInterior) {
    finalInteriorIndices = [...merged]
      .sort((a, b) => b.score - a.score)
      .slice(0, maxInterior)
      .map((c) => c.idx)
      .sort((a, b) => a - b);
  } else {
    finalInteriorIndices = merged.map((c) => c.idx);
  }

  // 5. Fallback for smooth single-arch or gentle curves that had 0 or 1 extrema:
  //    Add the point(s) of maximum perpendicular deviation from the chord so the user still has 1-2 middle nodes to bend the line!
  if (finalInteriorIndices.length === 0) {
    let bestIdx = Math.floor((n - 1) / 2);
    let maxDev = -1;
    for (let i = 1; i < n - 1; i++) {
      const d = perpendicularDistance(pts[i], pts[0], pts[n - 1]);
      if (d > maxDev) {
        maxDev = d;
        bestIdx = i;
      }
    }
    if (totalLen >= 80 && n >= 7) {
      const q1 = Math.max(1, Math.floor((n - 1) / 3));
      const q2 = Math.min(n - 2, Math.floor(((n - 1) * 2) / 3));
      finalInteriorIndices = q1 !== q2 ? [q1, q2] : [bestIdx];
    } else {
      finalInteriorIndices = [bestIdx];
    }
  }

  return [0, ...finalInteriorIndices, n - 1];
}

/**
 * Smoothly deforms a freehand stroke when the user drags one of its sparse Key Nodes (`keyNodePosIdx`),
 * using a C1-continuous Cosine Hermite bell curve anchored at the neighboring key nodes (`keyNodePosIdx - 1` and `keyNodePosIdx + 1`).
 */
export function deformStrokeAtKeyNode(
  pts: BezierPoint[],
  keyNodeIndices: number[],
  keyNodePosIdx: number,
  targetX: number,
  targetY: number
): BezierPoint[] {
  const n = pts.length;
  if (n === 0 || keyNodePosIdx < 0 || keyNodePosIdx >= keyNodeIndices.length) return pts;

  const centerIdx = Math.max(0, Math.min(n - 1, keyNodeIndices[keyNodePosIdx]));
  const dx = targetX - pts[centerIdx].x;
  const dy = targetY - pts[centerIdx].y;
  if (Math.abs(dx) < 1e-4 && Math.abs(dy) < 1e-4) return pts;

  const isWeldedClosed =
    pts[0]?.twist === 999 &&
    keyNodeIndices.length >= 3 &&
    (keyNodePosIdx === 0 || keyNodePosIdx === keyNodeIndices.length - 1);

  if (isWeldedClosed) {
    // Move BOTH the start segment [0 .. keyNodeIndices[1]] and end segment [keyNodeIndices[last-1] .. n-1] together as 1 unified node!
    const firstInteriorIdx = Math.min(n - 1, Math.max(1, keyNodeIndices[1]));
    const lastInteriorIdx = Math.max(0, Math.min(n - 2, keyNodeIndices[keyNodeIndices.length - 2]));

    const cumStart = new Float64Array(firstInteriorIdx + 1);
    for (let i = 1; i <= firstInteriorIdx; i++) {
      cumStart[i] = cumStart[i - 1] + distance(pts[i - 1], pts[i]);
    }
    const startSpan = Math.max(1e-4, cumStart[firstInteriorIdx]);

    const cumEnd = new Float64Array(n);
    for (let i = lastInteriorIdx + 1; i < n; i++) {
      cumEnd[i] = cumEnd[i - 1] + distance(pts[i - 1], pts[i]);
    }
    const endSpan = Math.max(1e-4, cumEnd[n - 1] - cumEnd[lastInteriorIdx]);

    const weights = new Float64Array(n);
    for (let i = 0; i <= firstInteriorIdx; i++) {
      const v = cumStart[i] / startSpan; // 0 at idx=0 -> 1 at firstInteriorIdx
      weights[i] = Math.max(weights[i], 0.5 + 0.5 * Math.cos(Math.PI * v));
    }
    for (let i = lastInteriorIdx; i < n; i++) {
      const u = (cumEnd[i] - cumEnd[lastInteriorIdx]) / endSpan; // 0 at lastInteriorIdx -> 1 at n-1
      weights[i] = Math.max(weights[i], 0.5 - 0.5 * Math.cos(Math.PI * u));
    }
    weights[0] = 1.0;
    weights[n - 1] = 1.0;

    return pts.map((p, i) => {
      const w = weights[i];
      const wPrev = i > 0 ? weights[i - 1] : w;
      const wCtrl = 0.5 * (wPrev + w);
      if (w === 0 && wCtrl === 0) return p;
      return {
        ...p,
        x: p.x + w * dx,
        y: p.y + w * dy,
        cx: p.cx !== undefined ? p.cx + wCtrl * dx : undefined,
        cy: p.cy !== undefined ? p.cy + wCtrl * dy : undefined,
      };
    });
  }

  const leftIdx = keyNodePosIdx > 0 ? Math.max(0, keyNodeIndices[keyNodePosIdx - 1]) : 0;
  const rightIdx =
    keyNodePosIdx < keyNodeIndices.length - 1
      ? Math.min(n - 1, keyNodeIndices[keyNodePosIdx + 1])
      : n - 1;

  // Precompute cumulative arc lengths along [leftIdx .. rightIdx]
  const cum = new Float64Array(n);
  for (let i = leftIdx + 1; i <= rightIdx; i++) {
    cum[i] = cum[i - 1] + distance(pts[i - 1], pts[i]);
  }

  const leftSpan = Math.max(1e-4, cum[centerIdx] - cum[leftIdx]);
  const rightSpan = Math.max(1e-4, cum[rightIdx] - cum[centerIdx]);

  const weights = new Float64Array(n);
  weights[centerIdx] = 1.0;

  if (centerIdx > leftIdx) {
    for (let i = leftIdx; i < centerIdx; i++) {
      if (keyNodePosIdx === 0 && i === leftIdx) {
        weights[i] = 1.0;
      } else {
        const u = (cum[i] - cum[leftIdx]) / leftSpan; // 0 at leftIdx -> 1 at centerIdx
        weights[i] = 0.5 - 0.5 * Math.cos(Math.PI * u);
      }
    }
  }

  if (rightIdx > centerIdx) {
    for (let i = centerIdx + 1; i <= rightIdx; i++) {
      if (keyNodePosIdx === keyNodeIndices.length - 1 && i === rightIdx) {
        weights[i] = 1.0;
      } else {
        const v = (cum[i] - cum[centerIdx]) / rightSpan; // 0 at centerIdx -> 1 at rightIdx
        weights[i] = 0.5 + 0.5 * Math.cos(Math.PI * v);
      }
    }
  }

  return pts.map((p, i) => {
    const w = weights[i];
    const wPrev = i > 0 ? weights[i - 1] : w;
    const wCtrl = 0.5 * (wPrev + w);
    if (w === 0 && wCtrl === 0) return p;
    return {
      ...p,
      x: p.x + w * dx,
      y: p.y + w * dy,
      cx: p.cx !== undefined ? p.cx + wCtrl * dx : undefined,
      cy: p.cy !== undefined ? p.cy + wCtrl * dy : undefined,
    };
  });
}

/**
 * Magnetically welds and smoothly blends the two endpoints of a freehand stroke into a single unified vertex
 * at `(targetX, targetY)`, smoothing the transition near the seam and marking `twist: 999` on `pts[0]` and `pts[n-1]`
 * so they behave permanently as 1 single node!
 */
export function weldFreehandEndpointsSmoothly(
  pts: BezierPoint[],
  keyNodeIndices: number[],
  draggedKeyPosIdx: number,
  targetX: number,
  targetY: number
): BezierPoint[] {
  if (pts.length < 3) return pts;
  const deformed = deformStrokeAtKeyNode(pts, keyNodeIndices, draggedKeyPosIdx, targetX, targetY);
  const n = deformed.length;
  const res = deformed.map((p) => ({ ...p }));

  // Lock both endpoints to exact targetX, targetY and mark twist = 999 (welded single node)
  res[0].x = targetX;
  res[0].y = targetY;
  res[0].twist = 999;
  res[n - 1].x = targetX;
  res[n - 1].y = targetY;
  res[n - 1].twist = 999;

  // Apply 2 passes of gentle Laplacian smoothing near the seam (points 1..min(5, n-2) and max(1, n-6)..n-2)
  // so the curve enters and leaves the welded vertex with zero jagged step ("ψιλοτέλεια ένωση")!
  const seamWindow = Math.min(5, Math.floor((n - 2) / 3));
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 1; i <= seamWindow; i++) {
      const prev = res[i - 1];
      const curr = res[i];
      const next = res[i + 1];
      curr.x = 0.25 * prev.x + 0.5 * curr.x + 0.25 * next.x;
      curr.y = 0.25 * prev.y + 0.5 * curr.y + 0.25 * next.y;
    }
    for (let i = n - 2; i >= n - 1 - seamWindow && i >= 1; i--) {
      const prev = res[i - 1];
      const curr = res[i];
      const next = res[i + 1];
      curr.x = 0.25 * prev.x + 0.5 * curr.x + 0.25 * next.x;
      curr.y = 0.25 * prev.y + 0.5 * curr.y + 0.25 * next.y;
    }
  }

  // Recompute smooth midpoint quadratic Bézier control points (cx, cy) near both ends
  for (let i = 1; i < n; i++) {
    if (i <= seamWindow + 1 || i >= n - 1 - seamWindow) {
      res[i].cx = (res[i - 1].x + res[i].x) / 2;
      res[i].cy = (res[i - 1].y + res[i].y) / 2;
    }
  }

  return res;
}

/**
 * Checks whether a freehand stroke forms a closed (or nearly closed) loop where one end touches/approaches the other,
 * so it can be filled automatically when drawn with Fill ON (without waiting for Hold-to-Snap!) or toggled via Lasso.
 */
export function isFreehandLoopClosed(pts: BezierPoint[], lenientForManualToggle = false): boolean {
  const n = pts.length;
  if (pts[0]?.twist === 999 && n >= 2) return true;
  if (n < 5) return false;

  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  let totalLen = 0;

  for (let i = 0; i < n; i++) {
    const p = pts[i];
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
    if (i > 0) {
      totalLen += distance(pts[i - 1], p);
    }
  }

  const w = maxX - minX;
  const h = maxY - minY;
  const diag = Math.hypot(w, h);

  // Must have a meaningful 2D area (never treat small handwritten letters/digits as closed shapes!)
  if (diag < 42 || Math.min(w, h) < 16 || totalLen < Math.max(95, diag * 1.85)) {
    return false;
  }

  const directDist = distance(pts[0], pts[n - 1]);
  const closeThreshold = lenientForManualToggle
    ? Math.min(48, Math.max(12, diag * 0.28), totalLen * 0.14)
    : Math.min(28, Math.max(10, diag * 0.18), totalLen * 0.10);

  if (directDist <= closeThreshold) {
    return true;
  }

  // Also check if the ending tail crossed or touched near the starting tail (first 15% vs last 15% of points)
  const headCount = Math.max(2, Math.floor(n * 0.15));
  const tailStart = Math.min(n - 2, Math.ceil(n * 0.85));
  const crossThreshold = lenientForManualToggle
    ? Math.min(32, Math.max(10, diag * 0.22))
    : Math.min(20, Math.max(8, diag * 0.14));

  for (let i = 0; i < headCount; i++) {
    for (let j = tailStart; j < n; j++) {
      if (distance(pts[i], pts[j]) <= crossThreshold) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Tessellates parametric shapes (4-node circle/ellipse, 2-node sine/cosine, 3-node parabola/hyperbola/arc)
 * into a high-resolution polyline of BezierPoints when intersected by the Pixel Eraser.
 */
function tessellateParametricShapeForErase(s: StrokeObject): BezierPoint[] {
  if ((s.shapeType === 'ellipse' || s.shapeType === 'circle') && s.points.length === 4) {
    const pts = s.points;
    const kappa = 0.55228475;
    const out: BezierPoint[] = [];
    const stepsPerQuad = 24;
    for (let i = 0; i < 4; i++) {
      const pA = pts[i];
      const pB = pts[(i + 1) % 4];
      const pPrev = pts[(i + 3) % 4];
      const pNext = pts[(i + 2) % 4];
      const cp1x = pA.x + ((pB.x - pPrev.x) / 2) * kappa;
      const cp1y = pA.y + ((pB.y - pPrev.y) / 2) * kappa;
      const cp2x = pB.x - ((pNext.x - pA.x) / 2) * kappa;
      const cp2y = pB.y - ((pNext.y - pA.y) / 2) * kappa;
      const startStep = i === 0 ? 0 : 1;
      for (let step = startStep; step <= stepsPerQuad; step++) {
        const t = step / stepsPerQuad;
        const u = 1 - t;
        const x =
          u * u * u * pA.x +
          3 * u * u * t * cp1x +
          3 * u * t * t * cp2x +
          t * t * t * pB.x;
        const y =
          u * u * u * pA.y +
          3 * u * u * t * cp1y +
          3 * u * t * t * cp2y +
          t * t * t * pB.y;
        out.push({ x, y, pressure: pA.pressure ?? 0.7 });
      }
    }
    return out;
  }

  if ((s.shapeType === 'sine' || s.shapeType === 'cosine') && s.points.length >= 2) {
    const wavePts = ensureWaveBezierPoints(s);
    const out: BezierPoint[] = [];
    for (let i = 0; i < wavePts.length - 1; i++) {
      const pA = wavePts[i];
      const pB = wavePts[i + 1];
      const ctrl = getCubicSegmentControlPoints(pA, pB);
      const segSteps = 20;
      for (let k = i === 0 ? 0 : 1; k <= segSteps; k++) {
        const t = k / segSteps;
        const u = 1 - t;
        if (ctrl) {
          out.push({
            x: u * u * u * pA.x + 3 * u * u * t * ctrl.cp1x + 3 * u * t * t * ctrl.cp2x + t * t * t * pB.x,
            y: u * u * u * pA.y + 3 * u * u * t * ctrl.cp1y + 3 * u * t * t * ctrl.cp2y + t * t * t * pB.y,
            pressure: pA.pressure ?? 0.7,
          });
        } else {
          out.push({
            x: pA.x + t * (pB.x - pA.x),
            y: pA.y + t * (pB.y - pA.y),
            pressure: pA.pressure ?? 0.7,
          });
        }
      }
    }
    return out;
  }

  if ((s.shapeType === 'parabola' || s.shapeType === 'arc') && s.points.length === 3) {
    const [p0, pMid, p2] = s.points;
    const ctrlX = 2 * pMid.x - (p0.x + p2.x) / 2;
    const ctrlY = 2 * pMid.y - (p0.y + p2.y) / 2;
    const steps = 56;
    const out: BezierPoint[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const u = 1 - t;
      out.push({
        x: u * u * p0.x + 2 * u * t * ctrlX + t * t * p2.x,
        y: u * u * p0.y + 2 * u * t * ctrlY + t * t * p2.y,
        pressure: p0.pressure ?? 0.7,
      });
    }
    return out;
  }

  if (s.shapeType === 'hyperbola' && s.points.length === 3) {
    const [p0, pMid, p2] = s.points;
    const wHyp = 1.85;
    const midX = (p0.x + p2.x) / 2;
    const midY = (p0.y + p2.y) / 2;
    const ctrlX = midX + ((1 + wHyp) / wHyp) * (pMid.x - midX);
    const ctrlY = midY + ((1 + wHyp) / wHyp) * (pMid.y - midY);
    const steps = 64;
    const out: BezierPoint[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const u = 1 - t;
      const b0 = u * u;
      const b1 = 2 * wHyp * u * t;
      const b2 = t * t;
      const denom = b0 + b1 + b2;
      out.push({
        x: (b0 * p0.x + b1 * ctrlX + b2 * p2.x) / denom,
        y: (b0 * p0.y + b1 * ctrlY + b2 * p2.y) / denom,
        pressure: p0.pressure ?? 0.7,
      });
    }
    return out;
  }

  if ((s.shapeType === 'resistor' || s.shapeType === 'spring') && s.points.length >= 4) {
    return computeResistorOrSpringPoints(s.shapeType, s.points);
  }

  return s.points;
}

/**
 * Returns the exact drawn polyline sub-paths for 3D shapes ('cuboid', 'cylinder', 'sphere', 'pyramid')
 * so hit-testing and erasing operate strictly on the visible 3D wireframe curves/edges (never the invisible bounding box).
 */
export function get3DShapeSubPaths(s: StrokeObject): BezierPoint[][] {
  if (
    (s.shapeType !== 'cuboid' &&
      s.shapeType !== 'cylinder' &&
      s.shapeType !== 'sphere' &&
      s.shapeType !== 'pyramid' &&
      s.shapeType !== 'hooked-weight') ||
    s.points.length < 4
  ) {
    return [];
  }

  const [p0, p1, p2, p3] = s.points;
  const pr = p0.pressure ?? 0.7;
  const bilerp = (u: number, v: number): BezierPoint => ({
    x: (1 - u) * (1 - v) * p0.x + u * (1 - v) * p1.x + u * v * p2.x + (1 - u) * v * p3.x,
    y: (1 - u) * (1 - v) * p0.y + u * (1 - v) * p1.y + u * v * p2.y + (1 - u) * v * p3.y,
    pressure: pr,
  });

  const sampleEllipseBilerp = (
    uc: number,
    vc: number,
    ru: number,
    rv: number,
    startAng = 0,
    endAng = Math.PI * 2,
    steps = 48
  ): BezierPoint[] => {
    const pts: BezierPoint[] = [];
    for (let i = 0; i <= steps; i++) {
      const ang = startAng + ((endAng - startAng) * i) / steps;
      pts.push(bilerp(uc + ru * Math.cos(ang), vc + rv * Math.sin(ang)));
    }
    return pts;
  };

  if (s.shapeType === 'hooked-weight') {
    const bTL = bilerp(0.10, 0.20);
    const bTR = bilerp(0.90, 0.20);
    const bBR = bilerp(0.90, 0.80);
    const bBL = bilerp(0.10, 0.80);
    const topStemBot = bilerp(0.5, 0.20);
    const topStemTop = bilerp(0.5, 0.13);
    const botStemTop = bilerp(0.5, 0.80);
    const botStemBot = bilerp(0.5, 0.87);
    return [
      [bTL, bTR, bBR, bBL, bTL],
      [topStemBot, topStemTop],
      sampleEllipseBilerp(0.5, 0.068, 0.19, 0.064, Math.PI * 0.5, Math.PI * 2.15, 24),
      [botStemTop, botStemBot],
      sampleEllipseBilerp(0.5, 0.932, 0.19, 0.064, -Math.PI * 0.5, Math.PI * 1.15, 24),
    ];
  }

  if (s.shapeType === 'sphere') {
    return [
      sampleEllipseBilerp(0.5, 0.5, 0.5, 0.5, 0, Math.PI * 2, 48),
      sampleEllipseBilerp(0.5, 0.5, 0.5, 0.18, 0, Math.PI, 28),
    ];
  }

  if (s.shapeType === 'cylinder') {
    const topLeft = bilerp(0, 0.14);
    const topRight = bilerp(1, 0.14);
    const botLeft = bilerp(0, 0.86);
    const botRight = bilerp(1, 0.86);
    return [
      sampleEllipseBilerp(0.5, 0.14, 0.5, 0.14, 0, Math.PI * 2, 40),
      sampleEllipseBilerp(0.5, 0.86, 0.5, 0.14, 0, Math.PI * 2, 40),
      [topLeft, botLeft],
      [topRight, botRight],
    ];
  }

  if (s.shapeType === 'cuboid') {
    const fTL = bilerp(0, 0.26);
    const fTR = bilerp(0.78, 0.26);
    const fBR = bilerp(0.78, 1.0);
    const fBL = bilerp(0, 1.0);
    const bTL = bilerp(0.22, 0);
    const bTR = bilerp(1.0, 0);
    const bBR = bilerp(1.0, 0.74);
    return [
      [fTL, fTR, fBR, fBL, fTL],
      [fTL, bTL, bTR, fTR],
      [bTR, bBR, fBR],
    ];
  }

  // 'pyramid'
  const pApex = bilerp(0.5, 0);
  const pLeft = bilerp(0, 0.76);
  const pFront = bilerp(0.5, 1.0);
  const pRight = bilerp(1.0, 0.76);
  return [
    [pApex, pLeft, pFront, pRight, pApex],
    [pApex, pFront],
  ];
}

/**
 * Pixel-accurate Eraser ("Ακριβείας / Pixel"):
 * Analytically intersects a stroke (including 2-point straight lines, polygons, parametric curves, and freehand curves)
 * against the eraser circle (center, radius), removing ONLY the exact segment(s) inside the circle
 * and splitting the stroke into clean independent sub-strokes where needed.
 */
export function eraseStrokeByCircle(
  s: StrokeObject,
  center: { x: number; y: number },
  radius: number
): { modified: boolean; pieces: StrokeObject[] } {
  if (s.points.length === 0) return { modified: false, pieces: [] };

  const strokeHalfW = s.tool === 'highlighter' ? (s.width || 3) * 1.9 : Math.min(4, (s.width || 2) * 0.5);
  const effRadius = Math.max(2, radius + strokeHalfW);

  // Ultra-fast raw control-point AABB pre-rejection BEFORE 3D sub-path generation or parametric curve tessellation!
  // Parametric shapes (springs, resistors, sine waves, 3D extrusions) stay within ~48px of their defining points.
  const fastMargin = effRadius + (s.shapeType ? 56 : 6);
  let rawMinX = Infinity,
    rawMinY = Infinity,
    rawMaxX = -Infinity,
    rawMaxY = -Infinity;
  for (let i = 0; i < s.points.length; i++) {
    const p = s.points[i];
    if (p.x < rawMinX) rawMinX = p.x;
    if (p.y < rawMinY) rawMinY = p.y;
    if (p.x > rawMaxX) rawMaxX = p.x;
    if (p.y > rawMaxY) rawMaxY = p.y;
    if (p.cx !== undefined && p.cy !== undefined) {
      if (p.cx < rawMinX) rawMinX = p.cx;
      if (p.cy < rawMinY) rawMinY = p.cy;
      if (p.cx > rawMaxX) rawMaxX = p.cx;
      if (p.cy > rawMaxY) rawMaxY = p.cy;
    }
  }
  if (
    center.x < rawMinX - fastMargin ||
    center.x > rawMaxX + fastMargin ||
    center.y < rawMinY - fastMargin ||
    center.y > rawMaxY + fastMargin
  ) {
    return { modified: false, pieces: [s] };
  }

  // If 3D shape ('cuboid', 'cylinder', 'sphere', 'pyramid'), test against its true drawn 3D sub-paths (never the invisible 4-corner bounding box!)
  const subPaths3D = get3DShapeSubPaths(s);
  if (subPaths3D.length > 0) {
    let hit3D = false;
    for (const sp of subPaths3D) {
      for (let i = 1; i < sp.length; i++) {
        const a = sp[i - 1];
        const b = sp[i];
        const vx = b.x - a.x;
        const vy = b.y - a.y;
        const lenSq = vx * vx + vy * vy;
        const t = lenSq > 0.001 ? Math.max(0, Math.min(1, ((center.x - a.x) * vx + (center.y - a.y) * vy) / lenSq)) : 0;
        const projX = a.x + t * vx;
        const projY = a.y + t * vy;
        if (Math.hypot(center.x - projX, center.y - projY) <= effRadius) {
          hit3D = true;
          break;
        }
      }
      if (hit3D) break;
    }
    if (!hit3D) {
      return { modified: false, pieces: [s] };
    }
    // Convert hit 3D shape into its independent sub-path strokes and erase the touched segment(s)
    const piecesOut: StrokeObject[] = [];
    const grpId = s.groupId || `grp-3d-${s.id}`;
    subPaths3D.forEach((sp, idx) => {
      const subStroke: StrokeObject = {
        ...s,
        id: `${s.id}-3d-${idx}`,
        isShape: false,
        shapeType: undefined,
        fillStyle: 'none',
        fillColor: undefined,
        groupId: grpId,
        points: sp,
      };
      const subRes = eraseStrokeByCircle(subStroke, center, radius);
      piecesOut.push(...subRes.pieces);
    });
    return { modified: true, pieces: piecesOut };
  }

  const isParametric =
    ((s.shapeType === 'ellipse' || s.shapeType === 'circle') && s.points.length === 4) ||
    ((s.shapeType === 'sine' || s.shapeType === 'cosine') && s.points.length >= 2) ||
    ((s.shapeType === 'parabola' || s.shapeType === 'arc' || s.shapeType === 'hyperbola') && s.points.length === 3) ||
    ((s.shapeType === 'resistor' || s.shapeType === 'spring') && s.points.length >= 4);

  const basePts = isParametric ? tessellateParametricShapeForErase(s) : s.points;

  // Quick bounding-box rejection
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (const p of basePts) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
    if (p.cx !== undefined && p.cy !== undefined) {
      if (p.cx < minX) minX = p.cx;
      if (p.cy < minY) minY = p.cy;
      if (p.cx > maxX) maxX = p.cx;
      if (p.cy > maxY) maxY = p.cy;
    }
  }
  if (
    center.x < minX - effRadius ||
    center.x > maxX + effRadius ||
    center.y < minY - effRadius ||
    center.y > maxY + effRadius
  ) {
    return { modified: false, pieces: [s] };
  }

  // Single-point dot
  if (basePts.length === 1) {
    if (distance(basePts[0], center) <= effRadius) {
      return { modified: true, pieces: [] };
    }
    return { modified: false, pieces: [s] };
  }

  // Expand any non-collinear quadratic Bezier segment that lies near the eraser circle into fine linear steps
  const expandedPts: BezierPoint[] = [{ ...basePts[0], cx: undefined, cy: undefined }];
  for (let i = 1; i < basePts.length; i++) {
    const pA = basePts[i - 1];
    const pB = basePts[i];
    if (pB.cx !== undefined && pB.cy !== undefined) {
      const midX = (pA.x + pB.x) / 2;
      const midY = (pA.y + pB.y) / 2;
      const ctrlDev = Math.hypot(pB.cx - midX, pB.cy - midY);
      const segMinX = Math.min(pA.x, pB.x, pB.cx) - effRadius;
      const segMaxX = Math.max(pA.x, pB.x, pB.cx) + effRadius;
      const segMinY = Math.min(pA.y, pB.y, pB.cy) - effRadius;
      const segMaxY = Math.max(pA.y, pB.y, pB.cy) + effRadius;
      const nearCircle =
        center.x >= segMinX && center.x <= segMaxX && center.y >= segMinY && center.y <= segMaxY;

      if (ctrlDev > 0.5 && nearCircle) {
        const approxLen = distance(pA, { x: pB.cx, y: pB.cy }) + distance({ x: pB.cx, y: pB.cy }, pB);
        const subSteps = Math.max(3, Math.min(14, Math.ceil(approxLen / 3)));
        for (let k = 1; k <= subSteps; k++) {
          const t = k / subSteps;
          const u = 1 - t;
          expandedPts.push({
            x: u * u * pA.x + 2 * u * t * pB.cx + t * t * pB.x,
            y: u * u * pA.y + 2 * u * t * pB.cy + t * t * pB.y,
            pressure: (pA.pressure ?? 0.65) + t * ((pB.pressure ?? 0.65) - (pA.pressure ?? 0.65)),
            tiltX: pB.tiltX,
            tiltY: pB.tiltY,
            twist: pB.twist,
          });
        }
        continue;
      }
    }
    expandedPts.push(pB);
  }

  let modified = false;
  const chains: BezierPoint[][] = [];
  let currentChain: BezierPoint[] = [];
  const rSq = effRadius * effRadius;

  for (let i = 1; i < expandedPts.length; i++) {
    const A = expandedPts[i - 1];
    const B = expandedPts[i];
    const dx = B.x - A.x;
    const dy = B.y - A.y;
    const a = dx * dx + dy * dy;
    const segLen = Math.sqrt(a);

    if (segLen < 1e-4) {
      if (distance(A, center) <= effRadius) {
        modified = true;
        if (currentChain.length >= 2) {
          chains.push(currentChain);
        }
        currentChain = [];
      }
      continue;
    }

    const fx = A.x - center.x;
    const fy = A.y - center.y;
    const b = 2 * (fx * dx + fy * dy);
    const c = fx * fx + fy * fy - rSq;
    const disc = b * b - 4 * a * c;

    let intersects = false;
    let t1 = -1;
    let t2 = -1;

    if (disc > 0) {
      const sqrtDisc = Math.sqrt(disc);
      t1 = (-b - sqrtDisc) / (2 * a);
      t2 = (-b + sqrtDisc) / (2 * a);
      if (t2 > 0 && t1 < 1) {
        intersects = true;
      }
    }

    if (!intersects) {
      if (currentChain.length === 0) {
        currentChain.push({ ...A, cx: undefined, cy: undefined });
      }
      currentChain.push({ ...B });
    } else {
      modified = true;
      const lerpPt = (t: number): BezierPoint => ({
        x: A.x + t * dx,
        y: A.y + t * dy,
        pressure: (A.pressure ?? 0.65) + t * ((B.pressure ?? 0.65) - (A.pressure ?? 0.65)),
        tiltX: A.tiltX,
        tiltY: A.tiltY,
        twist: A.twist,
      });

      // 1. Portion of segment A -> B before entering the eraser circle (t in [0, t1])
      if (t1 > 0) {
        const q1 = lerpPt(t1);
        if (currentChain.length === 0) {
          if (t1 * segLen >= 0.6) {
            chains.push([{ ...A, cx: undefined, cy: undefined }, q1]);
          }
        } else {
          if (t1 * segLen >= 0.25) {
            currentChain.push(q1);
          }
          if (currentChain.length >= 2) {
            chains.push(currentChain);
          }
          currentChain = [];
        }
      } else {
        // Point A itself is inside or on the boundary of the eraser circle
        if (currentChain.length >= 2) {
          chains.push(currentChain);
        }
        currentChain = [];
      }

      // 2. Portion of segment A -> B after exiting the eraser circle (t in [t2, 1])
      if (t2 < 1) {
        const q2 = lerpPt(t2);
        if ((1 - t2) * segLen >= 0.25) {
          currentChain = [q2, { ...B, cx: undefined, cy: undefined }];
        }
      }
    }
  }

  if (!modified) {
    return { modified: false, pieces: [s] };
  }

  if (currentChain.length >= 2) {
    chains.push(currentChain);
  }

  // If the original stroke was a closed loop (e.g. rectangle, triangle, circle, closed freehand)
  // and was cut elsewhere, weld the last chain and the first chain across the original seam!
  const origFirst = basePts[0];
  const origLast = basePts[basePts.length - 1];
  if (basePts.length >= 3 && distance(origFirst, origLast) < 1.5 && chains.length >= 2) {
    const firstChain = chains[0];
    const lastChain = chains[chains.length - 1];
    if (distance(lastChain[lastChain.length - 1], firstChain[0]) < 1.5) {
      chains[0] = [...lastChain, ...firstChain.slice(1)];
      chains.pop();
    }
  }

  // Filter out microscopic dust chains (< 1.0px total length)
  const validChains = chains.filter((ch) => {
    if (ch.length < 2) return false;
    let len = 0;
    for (let i = 1; i < ch.length; i++) {
      len += distance(ch[i - 1], ch[i]);
      if (len >= 1.0) return true;
    }
    return false;
  });

  if (validChains.length === 0) {
    return { modified: true, pieces: [] };
  }

  const wasStraightLine =
    s.shapeType === 'line' ||
    s.shapeType === 'arrow' ||
    s.shapeType === 'double-arrow' ||
    basePts.length === 2;

  const pieces: StrokeObject[] = validChains.map((ch, idx) => {
    const pieceId =
      idx === 0
        ? s.id
        : `${s.id}-seg${idx}-${Math.random().toString(36).slice(2, 6)}`;
    const endsAtOriginalEnd = distance(ch[ch.length - 1], origLast) < 1.2;
    const startsAtOriginalStart = distance(ch[0], origFirst) < 1.2;

    if (wasStraightLine && ch.length === 2) {
      const p0 = ch[0];
      const p1 = ch[1];
      const keepArrowEnd = Boolean(
        (s.arrowEnd || s.shapeType === 'arrow' || s.shapeType === 'double-arrow') && endsAtOriginalEnd
      );
      const keepArrowStart = Boolean(
        (s.arrowStart || s.shapeType === 'double-arrow') && startsAtOriginalStart
      );
      return {
        ...s,
        id: pieceId,
        isShape: true,
        shapeType:
          keepArrowStart && keepArrowEnd
            ? 'double-arrow'
            : keepArrowEnd && (s.shapeType === 'arrow' || s.shapeType === 'double-arrow')
            ? 'arrow'
            : 'line',
        arrowEnd: keepArrowEnd,
        arrowStart: keepArrowStart,
        fillStyle: 'none',
        fillColor: undefined,
        keyNodeIndices: undefined,
        points: [
          { ...p0, cx: undefined, cy: undefined },
          { ...p1, cx: (p0.x + p1.x) / 2, cy: (p0.y + p1.y) / 2 },
        ],
      };
    }

    return {
      ...s,
      id: pieceId,
      isShape: false,
      shapeType: undefined,
      arrowEnd: Boolean(
        (s.arrowEnd || s.shapeType === 'arrow' || s.shapeType === 'double-arrow') && endsAtOriginalEnd
      ),
      arrowStart: Boolean((s.arrowStart || s.shapeType === 'double-arrow') && startsAtOriginalStart),
      fillStyle: 'none',
      fillColor: undefined,
      points: ch,
      keyNodeIndices: computeFreehandKeyNodeIndices(ch),
    };
  });

  return { modified: true, pieces };
}

/**
 * Returns the two cubic Bézier control points `(cp1x, cp1y, cp2x, cp2y)` for a segment `pA -> pB`
 * when either `pA` has outgoing Illustrator handle `(outDx, outDy)` or `pB` has incoming handle `(inDx, inDy)`,
 * or `null` if the segment does not use cubic Bézier tangent handles.
 */
export function getCubicSegmentControlPoints(
  pA: BezierPoint,
  pB: BezierPoint
): { cp1x: number; cp1y: number; cp2x: number; cp2y: number } | null {
  const hasOutA = pA.outDx !== undefined && pA.outDy !== undefined;
  const hasInB = pB.inDx !== undefined && pB.inDy !== undefined;
  if (!hasOutA && !hasInB) return null;

  const hInBx = hasInB ? pB.x + (pB.inDx as number) : pB.x;
  const hInBy = hasInB ? pB.y + (pB.inDy as number) : pB.y;
  const hOutAx = hasOutA ? pA.x + (pA.outDx as number) : pA.x;
  const hOutAy = hasOutA ? pA.y + (pA.outDy as number) : pA.y;

  const cp1x = hasOutA ? hOutAx : pA.x + 0.5 * (hInBx - pA.x);
  const cp1y = hasOutA ? hOutAy : pA.y + 0.5 * (hInBy - pA.y);
  const cp2x = hasInB ? hInBx : pB.x + 0.5 * (hOutAx - pB.x);
  const cp2y = hasInB ? hInBy : pB.y + 0.5 * (hOutAy - pB.y);
  return { cp1x, cp1y, cp2x, cp2y };
}

/**
 * Recomputes symmetrical Catmull-Rom / Cardinal Bézier tangent handles (`inDx, inDy, outDx, outDy`)
 * for all nodes in `pts` that have `smooth === true` and have not been manually locked (`twist !== 777`).
 * Guarantees that dragging an interior node on a line creates a 100% symmetrical smooth arch (τόξο)!
 */
export function recomputeAutoSmoothHandles(pts: BezierPoint[], isClosed = false): BezierPoint[] {
  if (pts.length < 2) return pts;
  const out = pts.map((p) => ({ ...p }));
  const n = out.length;
  const hasClosingDup = isClosed && n > 2 && distance(out[0], out[n - 1]) < 1.5;
  const uniqueN = hasClosingDup ? n - 1 : n;

  for (let i = 0; i < uniqueN; i++) {
    const p = out[i];
    if (!p.smooth || p.twist === 777) continue;

    if (isClosed && uniqueN >= 3) {
      const pPrev = out[(i - 1 + uniqueN) % uniqueN];
      const pNext = out[(i + 1) % uniqueN];
      const tx = pNext.x - pPrev.x;
      const ty = pNext.y - pPrev.y;
      const tLen = Math.hypot(tx, ty) || 1;
      const ux = tx / tLen;
      const uy = ty / tLen;
      const dPrev = distance(p, pPrev);
      const dNext = distance(pNext, p);
      p.inDx = -ux * dPrev * 0.36;
      p.inDy = -uy * dPrev * 0.36;
      p.outDx = ux * dNext * 0.36;
      p.outDy = uy * dNext * 0.36;
      p.cx = undefined;
      p.cy = undefined;
    } else if (i > 0 && i < n - 1) {
      const pPrev = out[i - 1];
      const pNext = out[i + 1];
      const tx = pNext.x - pPrev.x;
      const ty = pNext.y - pPrev.y;
      const tLen = Math.hypot(tx, ty) || 1;
      const ux = tx / tLen;
      const uy = ty / tLen;
      const dPrev = distance(p, pPrev);
      const dNext = distance(pNext, p);
      p.inDx = -ux * dPrev * 0.38;
      p.inDy = -uy * dPrev * 0.38;
      p.outDx = ux * dNext * 0.38;
      p.outDy = uy * dNext * 0.38;
      p.cx = undefined;
      p.cy = undefined;
      if (out[i + 1]) {
        out[i + 1].cx = undefined;
        out[i + 1].cy = undefined;
      }
    } else if (i === 0 && n >= 2) {
      const pNext = out[1];
      p.outDx = (pNext.x - p.x) * 0.38;
      p.outDy = (pNext.y - p.y) * 0.38;
      p.inDx = -p.outDx;
      p.inDy = -p.outDy;
      p.cx = undefined;
      p.cy = undefined;
    } else if (i === n - 1 && n >= 2) {
      const pPrev = out[n - 2];
      p.inDx = (pPrev.x - p.x) * 0.38;
      p.inDy = (pPrev.y - p.y) * 0.38;
      p.outDx = -p.inDx;
      p.outDy = -p.inDy;
      p.cx = undefined;
      p.cy = undefined;
    }
  }

  if (hasClosingDup && uniqueN >= 3) {
    out[n - 1] = {
      ...out[n - 1],
      x: out[0].x,
      y: out[0].y,
      inDx: out[0].inDx,
      inDy: out[0].inDy,
      outDx: out[0].outDx,
      outDy: out[0].outDy,
      smooth: out[0].smooth,
      twist: out[0].twist,
    };
  }

  return out;
}

/**
 * Reverses a `BezierPoint[]` spline array so the drawn curve remains 100% identical pixel-for-pixel,
 * upgrading any quadratic `(cx, cy)` control points to cubic `(inDx, inDy, outDx, outDy)` and swapping
 * incoming/outgoing tangent handles on every vertex.
 */
export function isQuadraticSegmentCollinear(
  prev: BezierPoint,
  curr: BezierPoint,
  tol = 1.5
): boolean {
  if (curr.cx === undefined || curr.cy === undefined) return false;
  return pointToSegmentDist(curr.cx, curr.cy, prev.x, prev.y, curr.x, curr.y) <= tol;
}

function upgradeQuadraticSegmentIfCurved(prev: BezierPoint, curr: BezierPoint): void {
  if (curr.cx === undefined || curr.cy === undefined) return;
  if (prev.outDx !== undefined || curr.inDx !== undefined) return;
  if (isQuadraticSegmentCollinear(prev, curr)) {
    // Keep geometrically straight segments linear (no synthetic horizontal/vertical cubic
    // tangents that turn into an S-curve if an endpoint is later offset orthogonally).
    curr.cx = undefined;
    curr.cy = undefined;
    return;
  }
  prev.outDx = (2 / 3) * (curr.cx - prev.x);
  prev.outDy = (2 / 3) * (curr.cy - prev.y);
  curr.inDx = (2 / 3) * (curr.cx - curr.x);
  curr.inDy = (2 / 3) * (curr.cy - curr.y);
  curr.cx = undefined;
  curr.cy = undefined;
}

export function reverseBezierPointsExact(pts: BezierPoint[]): BezierPoint[] {
  const n = pts.length;
  if (n === 0) return [];
  const upgraded = pts.map((p) => ({ ...p }));
  for (let i = 1; i < n; i++) {
    upgradeQuadraticSegmentIfCurved(upgraded[i - 1], upgraded[i]);
  }
  const out: BezierPoint[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const p = upgraded[i];
    out.push({
      ...p,
      inDx: p.outDx,
      inDy: p.outDy,
      outDx: p.inDx,
      outDy: p.inDy,
      cx: undefined,
      cy: undefined,
    });
  }
  return out;
}

/**
 * Converts any open stroke (`!s.isShape` freehand curve, 3-point parabola/arc/hyperbola, or `'line'` spline)
 * into a sparse cubic Bézier spline (`BezierPoint[]`) that preserves the exact curve geometry and key nodes.
 */
export function convertOpenStrokeToBezierSplinePoints(s: StrokeObject): BezierPoint[] {
  if (!s.isShape) {
    const kIndices =
      s.keyNodeIndices && s.keyNodeIndices.length >= 2
        ? s.keyNodeIndices
        : computeFreehandKeyNodeIndices(s.points);
    const nodes: BezierPoint[] = kIndices.map((kIdx) => {
      const kp = s.points[Math.max(0, Math.min(s.points.length - 1, kIdx))];
      return {
        x: kp.x,
        y: kp.y,
        pressure: kp.pressure ?? 0.7,
        smooth: false,
        twist: 777,
      };
    });

    const sampleAtFraction = (idxA: number, idxB: number, frac: number): { x: number; y: number } => {
      if (idxB <= idxA) {
        const p = s.points[idxA];
        return { x: p.x, y: p.y };
      }
      let totalArc = 0;
      const cum: number[] = [0];
      for (let i = idxA + 1; i <= idxB; i++) {
        totalArc += distance(s.points[i - 1], s.points[i]);
        cum.push(totalArc);
      }
      if (totalArc < 1e-4) {
        const p = s.points[idxA];
        return { x: p.x, y: p.y };
      }
      const targetArc = totalArc * frac;
      for (let k = 1; k < cum.length; k++) {
        if (cum[k] >= targetArc) {
          const segStart = cum[k - 1];
          const segLen = Math.max(1e-4, cum[k] - segStart);
          const u = (targetArc - segStart) / segLen;
          const p1 = s.points[idxA + k - 1];
          const p2 = s.points[idxA + k];
          return {
            x: p1.x + u * (p2.x - p1.x),
            y: p1.y + u * (p2.y - p1.y),
          };
        }
      }
      const pEnd = s.points[idxB];
      return { x: pEnd.x, y: pEnd.y };
    };

    for (let pos = 0; pos < kIndices.length - 1; pos++) {
      const idxA = Math.max(0, Math.min(s.points.length - 1, kIndices[pos]));
      const idxB = Math.max(0, Math.min(s.points.length - 1, kIndices[pos + 1]));
      const p0 = nodes[pos];
      const p3 = nodes[pos + 1];
      const q1 = sampleAtFraction(idxA, idxB, 1 / 3);
      const q2 = sampleAtFraction(idxA, idxB, 2 / 3);
      const cp1x = (-5 * p0.x + 18 * q1.x - 9 * q2.x + 2 * p3.x) / 6;
      const cp1y = (-5 * p0.y + 18 * q1.y - 9 * q2.y + 2 * p3.y) / 6;
      const cp2x = (2 * p0.x - 9 * q1.x + 18 * q2.x - 5 * p3.x) / 6;
      const cp2y = (2 * p0.y - 9 * q1.y + 18 * q2.y - 5 * p3.y) / 6;
      p0.outDx = cp1x - p0.x;
      p0.outDy = cp1y - p0.y;
      p3.inDx = cp2x - p3.x;
      p3.inDy = cp2y - p3.y;
    }
    return nodes;
  }

  if (
    (s.shapeType === 'parabola' || s.shapeType === 'arc' || s.shapeType === 'hyperbola') &&
    s.points.length >= 3
  ) {
    const rawPts = s.points.map((p, idx) => ({
      ...p,
      smooth: idx === 1,
    }));
    return recomputeAutoSmoothHandles(rawPts, false);
  }

  if (s.shapeType === 'sine' || s.shapeType === 'cosine') {
    return ensureWaveBezierPoints(s).map((p) => ({ ...p }));
  }

  const out = s.points.map((p) => ({ ...p }));
  for (let i = 1; i < out.length; i++) {
    upgradeQuadraticSegmentIfCurved(out[i - 1], out[i]);
  }
  return out;
}
