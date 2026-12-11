import type { Ring } from 'polygon-clipping';
import type { BezierPoint } from '../types/note';

interface Pt2 {
  x: number;
  y: number;
}

interface CubicSeg {
  p0: Pt2;
  c1: Pt2;
  c2: Pt2;
  p3: Pt2;
}

const dist = (a: Pt2, b: Pt2) => Math.hypot(b.x - a.x, b.y - a.y);

function normalize(x: number, y: number): Pt2 {
  const len = Math.hypot(x, y);
  return len > 1e-9 ? { x: x / len, y: y / len } : { x: 1, y: 0 };
}

function dot(a: Pt2, b: Pt2): number {
  return a.x * b.x + a.y * b.y;
}

function evalCubic(seg: CubicSeg, t: number): Pt2 {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  return {
    x:
      mt2 * mt * seg.p0.x +
      3 * mt2 * t * seg.c1.x +
      3 * mt * t2 * seg.c2.x +
      t2 * t * seg.p3.x,
    y:
      mt2 * mt * seg.p0.y +
      3 * mt2 * t * seg.c1.y +
      3 * mt * t2 * seg.c2.y +
      t2 * t * seg.p3.y,
  };
}

/** Remove consecutive near-duplicate points and strictly collinear interior points on a cyclic ring. */
function cleanCyclicRing(ring: Ring): Pt2[] {
  const raw: Pt2[] = [];
  for (let i = 0; i < ring.length; i++) {
    const p = { x: ring[i][0], y: ring[i][1] };
    if (raw.length === 0 || dist(raw[raw.length - 1], p) >= 0.3) {
      raw.push(p);
    }
  }
  if (raw.length >= 2 && dist(raw[0], raw[raw.length - 1]) < 0.3) {
    raw.pop();
  }
  if (raw.length < 3) return raw;

  // Iterative collinear cleanup along straight sides (keeps curved arcs untouched)
  let pts = raw;
  for (let pass = 0; pass < 2; pass++) {
    const next: Pt2[] = [];
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const prev = pts[(i - 1 + n) % n];
      const curr = pts[i];
      const nxt = pts[(i + 1) % n];
      const d1 = dist(prev, curr);
      const d2 = dist(curr, nxt);
      const chord = dist(prev, nxt);
      if (d1 < 0.25 || d2 < 0.25) continue;
      if (chord > 1e-6) {
        const perp =
          Math.abs((nxt.x - prev.x) * (prev.y - curr.y) - (prev.x - curr.x) * (nxt.y - prev.y)) /
          chord;
        const v1 = normalize(curr.x - prev.x, curr.y - prev.y);
        const v2 = normalize(nxt.x - curr.x, nxt.y - curr.y);
        const cosTurn = Math.max(-1, Math.min(1, dot(v1, v2)));
        const turnDeg = (Math.acos(cosTurn) * 180) / Math.PI;
        if (perp < 0.12 && turnDeg < 1.5) {
          continue;
        }
      }
      next.push(curr);
    }
    if (next.length < 3 || next.length === pts.length) {
      pts = next.length >= 3 ? next : pts;
      break;
    }
    pts = next;
  }
  return pts;
}

/** Fit a single cubic Bézier segment to a point chain using Schneider's least-squares method. */
function fitSingleCubic(pts: Pt2[], tHat1: Pt2, tHat2: Pt2): CubicSeg {
  const n = pts.length;
  const p0 = pts[0];
  const p3 = pts[n - 1];
  const chordLen = Math.max(1e-4, dist(p0, p3));

  if (n <= 2) {
    const a = chordLen / 3;
    return {
      p0,
      c1: { x: p0.x + tHat1.x * a, y: p0.y + tHat1.y * a },
      c2: { x: p3.x + tHat2.x * a, y: p3.y + tHat2.y * a },
      p3,
    };
  }

  // Chord-length parameterization
  const u: number[] = new Array(n).fill(0);
  for (let i = 1; i < n; i++) {
    u[i] = u[i - 1] + dist(pts[i - 1], pts[i]);
  }
  const totalLen = Math.max(1e-6, u[n - 1]);
  for (let i = 1; i < n; i++) {
    u[i] /= totalLen;
  }

  let c00 = 0;
  let c01 = 0;
  let c11 = 0;
  let x0 = 0;
  let x1 = 0;

  for (let i = 0; i < n; i++) {
    const t = u[i];
    const mt = 1 - t;
    const b0 = mt * mt * mt;
    const b1 = 3 * mt * mt * t;
    const b2 = 3 * mt * t * t;
    const b3 = t * t * t;

    const a1x = tHat1.x * b1;
    const a1y = tHat1.y * b1;
    const a2x = tHat2.x * b2;
    const a2y = tHat2.y * b2;

    c00 += a1x * a1x + a1y * a1y;
    c01 += a1x * a2x + a1y * a2y;
    c11 += a2x * a2x + a2y * a2y;

    const tmpX = pts[i].x - (p0.x * (b0 + b1) + p3.x * (b2 + b3));
    const tmpY = pts[i].y - (p0.y * (b0 + b1) + p3.y * (b2 + b3));

    x0 += a1x * tmpX + a1y * tmpY;
    x1 += a2x * tmpX + a2y * tmpY;
  }

  const det = c00 * c11 - c01 * c01;
  let alphaL = chordLen / 3;
  let alphaR = chordLen / 3;
  if (Math.abs(det) > 1e-6) {
    alphaL = (c11 * x0 - c01 * x1) / det;
    alphaR = (c00 * x1 - c01 * x0) / det;
  }

  // Guard against degenerate/negative handles
  const segDist = chordLen;
  const eps = 1e-4 * segDist;
  if (alphaL < eps || alphaR < eps || alphaL > totalLen * 1.15 || alphaR > totalLen * 1.15) {
    alphaL = segDist / 3;
    alphaR = segDist / 3;
  }

  return {
    p0,
    c1: { x: p0.x + tHat1.x * alphaL, y: p0.y + tHat1.y * alphaL },
    c2: { x: p3.x + tHat2.x * alphaR, y: p3.y + tHat2.y * alphaR },
    p3,
  };
}

function computeMaxError(pts: Pt2[], seg: CubicSeg): { maxErr: number; splitIdx: number } {
  const n = pts.length;
  const u: number[] = new Array(n).fill(0);
  for (let i = 1; i < n; i++) {
    u[i] = u[i - 1] + dist(pts[i - 1], pts[i]);
  }
  const totalLen = Math.max(1e-6, u[n - 1]);
  let maxErr = 0;
  let splitIdx = Math.floor(n / 2);

  for (let i = 1; i < n - 1; i++) {
    const t = u[i] / totalLen;
    const q = evalCubic(seg, t);
    const err = dist(pts[i], q);
    if (err > maxErr) {
      maxErr = err;
      splitIdx = i;
    }
  }
  return { maxErr, splitIdx };
}

/** 2nd-order endpoint tangent estimate (eliminates chord-angle bias on circular/elliptical arcs). */
function estimateStartTangent(chain: Pt2[]): Pt2 {
  if (chain.length >= 3) {
    const p0 = chain[0];
    const p1 = chain[1];
    const p2 = chain[2];
    const d1 = dist(p0, p1);
    const d2 = dist(p1, p2);
    if (d1 > 1e-4 && d2 > 1e-4) {
      // Quadratic Lagrange derivative at t=0 for non-uniform spacing (0, d1, d1+d2)
      const h1 = d1;
      const h2 = d2;
      const w0 = -(2 * h1 + h2) / (h1 * (h1 + h2));
      const w1 = (h1 + h2) / (h1 * h2);
      const w2 = -h1 / (h2 * (h1 + h2));
      return normalize(
        w0 * p0.x + w1 * p1.x + w2 * p2.x,
        w0 * p0.y + w1 * p1.y + w2 * p2.y
      );
    }
  }
  return normalize(chain[1].x - chain[0].x, chain[1].y - chain[0].y);
}

function estimateEndTangent(chain: Pt2[]): Pt2 {
  const m = chain.length;
  if (m >= 3) {
    const rev = [chain[m - 1], chain[m - 2], chain[m - 3]];
    return estimateStartTangent(rev);
  }
  return normalize(chain[m - 2].x - chain[m - 1].x, chain[m - 2].y - chain[m - 1].y);
}

/** Total cumulative turning angle (in radians) along a smooth chain. */
function computeChainSweepRad(chain: Pt2[]): number {
  let total = 0;
  for (let i = 1; i < chain.length - 1; i++) {
    const v1 = normalize(chain[i].x - chain[i - 1].x, chain[i].y - chain[i - 1].y);
    const v2 = normalize(chain[i + 1].x - chain[i].x, chain[i + 1].y - chain[i].y);
    total += Math.acos(Math.max(-1, Math.min(1, dot(v1, v2))));
  }
  return total;
}

/** Recursively fit a smooth point chain into the minimal number of cubic Bézier segments within `maxError` px. */
function fitCubicChain(
  pts: Pt2[],
  tHat1: Pt2,
  tHat2: Pt2,
  maxError: number,
  depth = 0
): CubicSeg[] {
  if (pts.length <= 2) {
    return [fitSingleCubic(pts, tHat1, tHat2)];
  }
  // Pre-split long sweeping arcs (> 105°) into evenly-spaced ~80-95° chunks so circular arcs
  // produce exact minimal 3–4 node cubic Béziers (matching native 4-node circles!).
  if (depth === 0 && pts.length >= 8) {
    const sweepRad = computeChainSweepRad(pts);
    const maxChunkRad = (100 * Math.PI) / 180;
    if (sweepRad > maxChunkRad) {
      const chunkCount = Math.ceil(sweepRad / ((92 * Math.PI) / 180));
      const cutIndices: number[] = [0];
      for (let k = 1; k < chunkCount; k++) {
        cutIndices.push(Math.round((k * (pts.length - 1)) / chunkCount));
      }
      cutIndices.push(pts.length - 1);
      const out: CubicSeg[] = [];
      for (let k = 0; k < chunkCount; k++) {
        const a = cutIndices[k];
        const b = cutIndices[k + 1];
        if (b <= a) continue;
        const sub = pts.slice(a, b + 1);
        const subT1 =
          k === 0
            ? tHat1
            : normalize(pts[a + 1].x - pts[a - 1].x, pts[a + 1].y - pts[a - 1].y);
        const subT2 =
          k === chunkCount - 1
            ? tHat2
            : normalize(pts[b - 1].x - pts[b + 1].x, pts[b - 1].y - pts[b + 1].y);
        out.push(...fitCubicChain(sub, subT1, subT2, maxError, 1));
      }
      return out;
    }
  }
  const seg = fitSingleCubic(pts, tHat1, tHat2);
  const { maxErr, splitIdx } = computeMaxError(pts, seg);
  if (maxErr <= maxError || depth >= 6 || pts.length <= 4) {
    return [seg];
  }

  // Clamp splitIdx away from endpoints so recursion always shrinks
  const idx = Math.max(1, Math.min(pts.length - 2, splitIdx));
  const tHatCenter = normalize(pts[idx + 1].x - pts[idx - 1].x, pts[idx + 1].y - pts[idx - 1].y);
  const left = fitCubicChain(
    pts.slice(0, idx + 1),
    tHat1,
    { x: -tHatCenter.x, y: -tHatCenter.y },
    maxError,
    depth + 1
  );
  const right = fitCubicChain(
    pts.slice(idx),
    tHatCenter,
    tHat2,
    maxError,
    depth + 1
  );
  return [...left, ...right];
}

function isChainStraight(pts: Pt2[], tol = 0.45): boolean {
  if (pts.length <= 2) return true;
  const a = pts[0];
  const b = pts[pts.length - 1];
  const chord = dist(a, b);
  if (chord < 1e-4) return true;
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i];
    const perp = Math.abs((b.x - a.x) * (a.y - p.y) - (a.x - p.x) * (b.y - a.y)) / chord;
    if (perp > tol) return false;
  }
  return true;
}

/**
 * Convert a closed polygon-clipping `Ring` into a clean, Illustrator-grade minimal `BezierPoint[]` path:
 * - Preserves sharp polygon corners & straight edges with zero extra nodes.
 * - Fits smooth curved arcs (e.g. circles/ellipses combined with rectangles) into minimal cubic Bézier curves
 *   (typically 3–4 nodes for a circle instead of 50–72 tiny polyline vertices!).
 */
export function ringToMinimalBezierPoints(ring: Ring, isHole = false): BezierPoint[] {
  const pts = cleanCyclicRing(ring);
  const n = pts.length;
  if (n < 3) return [];

  // 1. Detect sharp corners (G0 discontinuities)
  const cornerIndices: number[] = [];
  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n];
    const curr = pts[i];
    const nxt = pts[(i + 1) % n];
    const dIn = dist(prev, curr);
    const dOut = dist(curr, nxt);
    const vIn = normalize(curr.x - prev.x, curr.y - prev.y);
    const vOut = normalize(nxt.x - curr.x, nxt.y - curr.y);
    const cosTurn = Math.max(-1, Math.min(1, dot(vIn, vOut)));
    const turnDeg = (Math.acos(cosTurn) * 180) / Math.PI;

    const isSharpAngle = turnDeg >= 22;
    const isStraightToCurveJunction =
      (dIn >= 22 && dOut <= 14 && turnDeg >= 4) || (dOut >= 22 && dIn <= 14 && turnDeg >= 4);
    const isBetweenTwoLongEdges = dIn >= 22 && dOut >= 22 && turnDeg >= 6;

    if (isSharpAngle || isStraightToCurveJunction || isBetweenTwoLongEdges) {
      cornerIndices.push(i);
    }
  }

  // 2. If the entire ring is smooth (0 sharp corners, e.g. an intact circle/ellipse),
  //    split at 4 cardinal extrema (top, right, bottom, left) so it yields 4 crisp smooth nodes!
  let splitIndices = cornerIndices;
  let allSmoothRing = false;
  if (splitIndices.length === 0) {
    allSmoothRing = true;
    let idxTop = 0;
    let idxRight = 0;
    let idxBottom = 0;
    let idxLeft = 0;
    for (let i = 1; i < n; i++) {
      if (pts[i].y < pts[idxTop].y) idxTop = i;
      if (pts[i].x > pts[idxRight].x) idxRight = i;
      if (pts[i].y > pts[idxBottom].y) idxBottom = i;
      if (pts[i].x < pts[idxLeft].x) idxLeft = i;
    }
    const unique = Array.from(new Set([idxTop, idxRight, idxBottom, idxLeft])).sort((a, b) => a - b);
    splitIndices = unique.length >= 2 ? unique : [0, Math.floor(n / 2)];
  }

  // 3. Build chains between consecutive split indices around the cyclic ring
  interface NodeDraft {
    x: number;
    y: number;
    smooth: boolean;
    inDx?: number;
    inDy?: number;
    outDx?: number;
    outDy?: number;
  }

  const nodes: NodeDraft[] = [];
  const k = splitIndices.length;

  const round2 = (v: number) => Math.round(v * 100) / 100;

  for (let c = 0; c < k; c++) {
    const startIdx = splitIndices[c];
    const endIdx = splitIndices[(c + 1) % k];

    const chain: Pt2[] = [];
    let idx = startIdx;
    while (true) {
      chain.push(pts[idx]);
      if (idx === endIdx) break;
      idx = (idx + 1) % n;
      if (chain.length > n + 1) break;
    }

    // Ensure the starting node of this chain exists in `nodes`
    if (nodes.length === 0) {
      nodes.push({
        x: round2(chain[0].x),
        y: round2(chain[0].y),
        smooth: allSmoothRing,
      });
    }
    const startNode = nodes[nodes.length - 1];

    if (isChainStraight(chain, 0.45)) {
      // Pure straight edge -> no Bezier handles on this segment
      if (c < k - 1) {
        nodes.push({
          x: round2(chain[chain.length - 1].x),
          y: round2(chain[chain.length - 1].y),
          smooth: allSmoothRing,
        });
      }
      continue;
    }

    // Curved chain -> estimate end tangents cleanly with 2nd-order accuracy (or cyclic neighbors if allSmoothRing)
    const tHat1 = allSmoothRing
      ? normalize(
          pts[(startIdx + 1) % n].x - pts[(startIdx - 1 + n) % n].x,
          pts[(startIdx + 1) % n].y - pts[(startIdx - 1 + n) % n].y
        )
      : estimateStartTangent(chain);

    const tHat2 = allSmoothRing
      ? normalize(
          pts[(endIdx - 1 + n) % n].x - pts[(endIdx + 1) % n].x,
          pts[(endIdx - 1 + n) % n].y - pts[(endIdx + 1) % n].y
        )
      : estimateEndTangent(chain);

    const segs = fitCubicChain(chain, tHat1, tHat2, 0.75);

    for (let s = 0; s < segs.length; s++) {
      const seg = segs[s];
      const currStart = s === 0 ? startNode : nodes[nodes.length - 1];
      currStart.outDx = round2(seg.c1.x - seg.p0.x);
      currStart.outDy = round2(seg.c1.y - seg.p0.y);

      const isLastSegOfRing = c === k - 1 && s === segs.length - 1;
      if (isLastSegOfRing) {
        // Closing segment ends back at nodes[0]
        nodes[0].inDx = round2(seg.c2.x - seg.p3.x);
        nodes[0].inDy = round2(seg.c2.y - seg.p3.y);
      } else {
        const isInteriorSmooth = s < segs.length - 1 || allSmoothRing;
        nodes.push({
          x: round2(seg.p3.x),
          y: round2(seg.p3.y),
          smooth: isInteriorSmooth,
          inDx: round2(seg.c2.x - seg.p3.x),
          inDy: round2(seg.c2.y - seg.p3.y),
        });
      }
    }
  }

  if (nodes.length < 3) return [];

  // 4. Emit closed BezierPoint[] (closing duplicate vertex at end carries nodes[0]'s incoming handle).
  //    Mark fitted interior smooth nodes with `twist: 777` so dragging a single node/handle never triggers
  //    `recomputeAutoSmoothHandles` to overwrite the fitted circular Bézier handles of neighboring nodes.
  const out: BezierPoint[] = nodes.map((nd, idx) => ({
    x: nd.x,
    y: nd.y,
    pressure: 0.5,
    smooth: nd.smooth,
    ...(nd.inDx !== undefined && nd.inDy !== undefined ? { inDx: nd.inDx, inDy: nd.inDy } : {}),
    ...(nd.outDx !== undefined && nd.outDy !== undefined
      ? { outDx: nd.outDx, outDy: nd.outDy }
      : {}),
    ...(idx === 0 ? { twist: isHole ? 888 : 999 } : nd.smooth ? { twist: 777 } : {}),
  }));

  const first = nodes[0];
  out.push({
    x: first.x,
    y: first.y,
    pressure: 0.5,
    smooth: first.smooth,
    ...(first.inDx !== undefined && first.inDy !== undefined
      ? { inDx: first.inDx, inDy: first.inDy }
      : {}),
    ...(first.outDx !== undefined && first.outDy !== undefined
      ? { outDx: first.outDx, outDy: first.outDy }
      : {}),
    ...(!isHole ? { twist: 999 } : {}),
  });

  return out;
}
