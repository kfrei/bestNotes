import type { BezierPoint } from '../../types/note';

export function distance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/**
 * Removes 1-to-4 sample digitizer / coalesced-event teleport spikes (such as a delayed
 * compatibility pointer event replaying the initial pointerdown origin P_0 mid-stroke,
 * which pulls the EMA filter 72%-92% of the way back toward P_0 and creates an internal
 * V-chord inside letters like θ, μ, λ, υ, ο, ε, π, α).
 */
export function filterFreehandTeleportSpikes(rawPoints: BezierPoint[]): BezierPoint[] {
  if (rawPoints.length < 4) return rawPoints;

  const p0 = rawPoints[0];
  const out: BezierPoint[] = [rawPoints[0]];
  let i = 1;

  while (i < rawPoints.length) {
    const prev = out[out.length - 1];
    const cur = rawPoints[i];
    const dOut = distance(prev, cur);
    const prevDistP0 = distance(prev, p0);
    const curDistP0 = distance(cur, p0);

    // Check if `cur` is the start of a genuine digitizer teleport spike (e.g. stale P_0 replay
    // jumping >= 16px straight back to origin, or an extreme 1-sample >= 26px needle glitch).
    // Thresholds are intentionally strict so sharp handwriting corners (Δ, Μ, Ν, Λ, Α) are NEVER touched!
    if (i < rawPoints.length - 1 && dOut >= 16.0) {
      const jumpsTowardP0 =
        prevDistP0 >= 18.0 &&
        curDistP0 <= 3.5 &&
        prevDistP0 - curDistP0 >= 14.0;

      let matchedSkipCount = 0;
      const maxWindow = Math.min(3, rawPoints.length - 1 - i);
      for (let m = maxWindow; m >= 1; m--) {
        const resumePt = rawPoints[i + m];
        const dBridge = distance(prev, resumePt);
        const resumeDistP0 = distance(resumePt, p0);
        const lastSpikePt = rawPoints[i + m - 1];
        const dBack = distance(lastSpikePt, resumePt);

        // Case A: Stale-P_0 origin replay spike + brief EMA recovery (1 to 3 samples)
        if (
          jumpsTowardP0 &&
          resumeDistP0 >= Math.max(curDistP0 + 10.0, prevDistP0 * 0.72) &&
          dBridge <= Math.max(8.0, dOut * 0.45)
        ) {
          matchedSkipCount = m;
          break;
        }

        // Case B: Extreme 1-sample digitizer teleport needle (>= 26px out and immediately back)
        if (
          m === 1 &&
          dOut >= 26.0 &&
          dBack >= 26.0 &&
          dBridge <= Math.min(dOut, dBack) * 0.22
        ) {
          matchedSkipCount = m;
          break;
        }
      }

      if (matchedSkipCount > 0) {
        i += matchedSkipCount;
        continue;
      }
    }

    // Also guard against a single trailing stale-P_0 teleport on the very last sample of a long stroke
    if (
      i === rawPoints.length - 1 &&
      out.length >= 6 &&
      dOut >= 18.0 &&
      prevDistP0 >= 20.0 &&
      curDistP0 <= 3.5
    ) {
      const prev2 = out[out.length - 2];
      const prevStep = distance(prev2, prev);
      if (dOut >= Math.max(18.0, prevStep * 4.0)) {
        i++;
        continue;
      }
    }

    out.push(cur);
    i++;
  }

  return out;
}

/**
 * Inspects an already-committed freehand Bezier stroke (`!s.isShape`), recovers its
 * pre-spline control points, strips any stale-P_0 teleport spikes, and rebuilds the
 * C1-continuous Quadratic Bezier spline if a spike was found.
 */
export function repairFreehandStrokeTeleportSpikes(points: BezierPoint[]): {
  points: BezierPoint[];
  repaired: boolean;
} {
  if (!points || points.length < 6 || points[0]?.twist === 999) {
    return { points, repaired: false };
  }
  const hasMidpointSplineControls = points
    .slice(2, -1)
    .every((p) => p.cx !== undefined && p.cy !== undefined);
  if (!hasMidpointSplineControls) {
    const cleanedDirect = filterFreehandTeleportSpikes(points);
    if (cleanedDirect.length !== points.length) {
      return { points: smoothStrokeToBezier(cleanedDirect), repaired: true };
    }
    return { points, repaired: false };
  }

  const rawPts: BezierPoint[] = [{ ...points[0], cx: undefined, cy: undefined }];
  for (let k = 2; k < points.length - 1; k++) {
    const pt = points[k];
    rawPts.push({
      x: pt.cx ?? pt.x,
      y: pt.cy ?? pt.y,
      pressure: pt.pressure,
      tiltX: pt.tiltX,
      tiltY: pt.tiltY,
      twist: pt.twist,
    });
  }
  const last = points[points.length - 1];
  rawPts.push({
    x: last.x,
    y: last.y,
    pressure: last.pressure,
    tiltX: last.tiltX,
    tiltY: last.tiltY,
    twist: last.twist,
  });

  const cleaned = filterFreehandTeleportSpikes(rawPts);
  if (cleaned.length !== rawPts.length) {
    return { points: smoothStrokeToBezier(cleaned), repaired: true };
  }
  return { points, repaired: false };
}

/**
 * Converts raw Apple Pencil points into smooth Quadratic Bezier curves with StreamLine filtering.
 */
export function smoothStrokeToBezier(rawPoints: BezierPoint[], _streamline = 0.54): BezierPoint[] {
  const cleanedPoints = filterFreehandTeleportSpikes(rawPoints);
  if (cleanedPoints.length === 0) return [];
  if (cleanedPoints.length === 1) return [{ ...cleanedPoints[0] }];
  if (cleanedPoints.length === 2) {
    const p0 = cleanedPoints[0];
    const p1 = cleanedPoints[1];
    return [
      { ...p0 },
      {
        ...p1,
        cx: (p0.x + p1.x) / 2,
        cy: (p0.y + p1.y) / 2,
      },
    ];
  }

  /*
   * NOTE (Backup / Restore Point):
   * Post-stroke StreamLine EMA + 2-pass Gaussian-Laplacian relaxation ("στρώσιμο" after lifting the pencil)
   * is disabled per user request ("οτι γραφω ας μενει ιδιο ... θα το δουμε πολυ πολυ μετα") so the committed
   * stroke matches 100% what was drawn live on the canvas without shifting or morphing on pointerUp.
   */
  const pts = cleanedPoints;

  // Exact 1:1 C1-continuous Quadratic Bezier Midpoint Spline matching drawIncrementalSegment live ink!
  const result: BezierPoint[] = [{ ...pts[0] }];
  const firstMidX = (pts[0].x + pts[1].x) / 2;
  const firstMidY = (pts[0].y + pts[1].y) / 2;
  result.push({
    x: firstMidX,
    y: firstMidY,
    cx: (pts[0].x + firstMidX) / 2,
    cy: (pts[0].y + firstMidY) / 2,
    pressure: pts[0].pressure,
    tiltX: pts[0].tiltX,
    tiltY: pts[0].tiltY,
    twist: pts[0].twist,
  });

  for (let i = 1; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const midX = (p0.x + p1.x) / 2;
    const midY = (p0.y + p1.y) / 2;
    result.push({
      x: midX,
      y: midY,
      cx: p0.x,
      cy: p0.y,
      pressure: p0.pressure,
      tiltX: p0.tiltX,
      tiltY: p0.tiltY,
      twist: p0.twist,
    });
  }

  const last = pts[pts.length - 1];
  const prevEnd = result[result.length - 1];
  result.push({
    x: last.x,
    y: last.y,
    cx: (prevEnd.x + last.x) / 2,
    cy: (prevEnd.y + last.y) / 2,
    pressure: last.pressure,
    tiltX: last.tiltX,
    tiltY: last.tiltY,
    twist: last.twist,
  });

  return result;
}

/**
 * Ramer-Douglas-Peucker polygon simplification for corner detection.
 */
export function rdpSimplify(pts: BezierPoint[], epsilon: number): BezierPoint[] {
  if (pts.length < 3) return pts;
  let dmax = 0;
  let index = 0;
  const end = pts.length - 1;

  for (let i = 1; i < end; i++) {
    const d = perpendicularDistance(pts[i], pts[0], pts[end]);
    if (d > dmax) {
      index = i;
      dmax = d;
    }
  }

  if (dmax > epsilon) {
    const rec1 = rdpSimplify(pts.slice(0, index + 1), epsilon);
    const rec2 = rdpSimplify(pts.slice(index, end + 1), epsilon);
    return rec1.slice(0, rec1.length - 1).concat(rec2);
  } else {
    return [pts[0], pts[end]];
  }
}

export function perpendicularDistance(
  pt: { x: number; y: number },
  lineStart: { x: number; y: number },
  lineEnd: { x: number; y: number }
): number {
  const dx = lineEnd.x - lineStart.x;
  const dy = lineEnd.y - lineStart.y;
  const mag = Math.hypot(dx, dy);
  if (mag === 0) return distance(pt, lineStart);
  return Math.abs(dy * pt.x - dx * pt.y + lineEnd.x * lineStart.y - lineEnd.y * lineStart.x) / mag;
}

/**
 * Detects if a stroke is a deliberate "Scribble-to-Erase" gesture.
 * Sample-rate independent (works equally on 60Hz mouse and 240Hz Apple Pencil Pro)
 * and omnidirectional (horizontal, vertical, or diagonal zig-zag scribbles).
 */
export function isScribbleEraseGesture(pts: BezierPoint[]): { isScribble: boolean; bounds?: { minX: number; minY: number; maxX: number; maxY: number } } {
  if (pts.length < 14) return { isScribble: false };
  let pathLen = 0;
  let minX = pts[0].x,
    minY = pts[0].y,
    maxX = pts[0].x,
    maxY = pts[0].y;

  // Resample into directional steps >= 7px so 120Hz/240Hz micro-steps never miss reversals
  const stepVecs: Array<{ dx: number; dy: number; len: number }> = [];
  let anchorX = pts[0].x;
  let anchorY = pts[0].y;

  for (let i = 1; i < pts.length; i++) {
    const p = pts[i];
    const prev = pts[i - 1];
    pathLen += Math.hypot(p.x - prev.x, p.y - prev.y);
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;

    const sdx = p.x - anchorX;
    const sdy = p.y - anchorY;
    const sLen = Math.hypot(sdx, sdy);
    if (sLen >= 7) {
      stepVecs.push({ dx: sdx / sLen, dy: sdy / sLen, len: sLen });
      anchorX = p.x;
      anchorY = p.y;
    }
  }

  const diag = Math.hypot(maxX - minX, maxY - minY);
  if (diag < 22 || stepVecs.length < 6) return { isScribble: false };

  let xReversals = 0;
  let yReversals = 0;
  let sharpReversals = 0;
  let lastXSign = 0;
  let lastYSign = 0;
  let prevDir: { dx: number; dy: number } | null = null;

  for (const v of stepVecs) {
    if (Math.abs(v.dx) >= 0.42) {
      const sx = v.dx > 0 ? 1 : -1;
      if (lastXSign !== 0 && sx !== lastXSign) xReversals++;
      lastXSign = sx;
    }
    if (Math.abs(v.dy) >= 0.42) {
      const sy = v.dy > 0 ? 1 : -1;
      if (lastYSign !== 0 && sy !== lastYSign) yReversals++;
      lastYSign = sy;
    }
    if (prevDir) {
      const dot = v.dx * prevDir.dx + v.dy * prevDir.dy;
      if (dot < -0.25) {
        sharpReversals++;
      }
    }
    prevDir = v;
  }

  const axisReversals = Math.max(xReversals, yReversals);
  const density = pathLen / Math.max(1, diag);

  // Deliberate back-and-forth scribble in any direction (horizontal, vertical, or diagonal):
  // - At least 4 reversals on the main axis OR 3 sharp >105° turnbacks, AND dense path (>= 3.1x diagonal)
  if ((axisReversals >= 4 || sharpReversals >= 3) && density >= 3.1) {
    return {
      isScribble: true,
      bounds: { minX: minX - 10, minY: minY - 10, maxX: maxX + 10, maxY: maxY + 10 },
    };
  }
  return { isScribble: false };
}
