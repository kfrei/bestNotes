import {
  BezierPoint,
  StrokeObject,
  TextObject,
  ShapePresetType,
  Notebook,
  SmartSketchAnimationSpec,
  SmartSketchEffectRegion,
  SmartSketchSoundscape,
} from '../types/note';
import { drawPolyExtruded3D } from './extrude3DRenderer';
import { callGeminiViaCloudProxy, partitionClientGeminiKeys } from '../services/ai/geminiClientProxy';
export { PHYSICS_EQUATIONS_CATALOG } from './physicsEquationsLibrary';
export type { PhysicsEquationCatalogEntry } from './physicsEquationsLibrary';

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

    // Check if `cur` is the start of a 1-to-4 sample spike that jumps back toward P_0 (or a sharp needle spike)
    // and then returns to the stroke trajectory at `rawPoints[i + m]`.
    if (i < rawPoints.length - 1 && dOut >= 5.0) {
      const jumpsTowardP0 =
        prevDistP0 >= 6.5 &&
        curDistP0 <= Math.max(4.5, prevDistP0 * 0.58) &&
        prevDistP0 - curDistP0 >= 4.5;

      let matchedSkipCount = 0;
      const maxWindow = Math.min(4, rawPoints.length - 1 - i);
      for (let m = maxWindow; m >= 1; m--) {
        const resumePt = rawPoints[i + m];
        const dBridge = distance(prev, resumePt);
        const resumeDistP0 = distance(resumePt, p0);
        const lastSpikePt = rawPoints[i + m - 1];
        const dBack = distance(lastSpikePt, resumePt);

        // Case A: Stale-P_0 origin replay spike + EMA recovery tail (1 to 4 samples)
        if (
          jumpsTowardP0 &&
          resumeDistP0 >= Math.max(curDistP0 + 3.5, prevDistP0 * 0.64) &&
          dBridge <= Math.max(10.5, dOut * 0.65)
        ) {
          matchedSkipCount = m;
          break;
        }

        // Case B: General 1-to-2 sample needle spike away from the trajectory and immediately back
        if (
          m <= 2 &&
          dOut >= 7.5 &&
          dBack >= 6.5 &&
          dBridge <= Math.min(dOut, dBack) * 0.44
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

    // Also guard against a single trailing stale-P_0 jump on the very last sample of the stroke
    if (
      i === rawPoints.length - 1 &&
      out.length >= 4 &&
      dOut >= 7.5 &&
      prevDistP0 >= 9.0 &&
      curDistP0 <= Math.max(4.5, prevDistP0 * 0.45)
    ) {
      const prev2 = out[out.length - 2];
      const prevStep = distance(prev2, prev);
      if (dOut >= Math.max(7.5, prevStep * 2.8)) {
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

function perpendicularDistance(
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

/**
 * Hold-to-Snap & Geometric Shape Recognizer (Line, Circle, Ellipse, Square, Rectangle, Parallelogram, Triangle).
 * Triggered automatically after ~0.42s hold in Pen, Pencil, Highlighter, or Shape tools WITHOUT lifting the Apple Pencil!
 */
export function recognizeAndSnapShape(
  rawPoints: BezierPoint[],
  forcedPreset: ShapePresetType = 'auto'
): { points: BezierPoint[]; shapeType: string } | null {
  if (rawPoints.length < 2) return null;

  const start = rawPoints[0];
  const end = rawPoints[rawPoints.length - 1];
  let totalLen = 0;
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;

  for (let i = 0; i < rawPoints.length; i++) {
    if (i > 0) totalLen += distance(rawPoints[i - 1], rawPoints[i]);
    minX = Math.min(minX, rawPoints[i].x);
    minY = Math.min(minY, rawPoints[i].y);
    maxX = Math.max(maxX, rawPoints[i].x);
    maxY = Math.max(maxY, rawPoints[i].y);
  }

  // Forced presets when user picks a specific shape from the Shape toolbar
  if (forcedPreset !== 'auto' && totalLen >= 3) {
    return buildPresetShape(start, end, minX, minY, maxX, maxY, forcedPreset, rawPoints);
  }

  if (totalLen < 8) return null;
  const directDist = distance(start, end);

  // If the user paused at the end of a straight line and the stylus hooked/retraced slightly in the last 25% of points,
  // find the farthest point in the tail so the end-hook never ruins the straight-line chord or straightness ratio!
  let trueEnd = end;
  const tailStartIdx = Math.max(1, Math.floor(rawPoints.length * 0.72));
  let maxTailDist = directDist;
  for (let i = tailStartIdx; i < rawPoints.length; i++) {
    const d = distance(start, rawPoints[i]);
    if (d > maxTailDist) {
      maxTailDist = d;
      trueEnd = rawPoints[i];
    }
  }
  const useTrueEnd =
    maxTailDist > directDist * 1.02 &&
    distance(end, trueEnd) <= Math.max(26, maxTailDist * 0.24);
  const lineEnd = useTrueEnd ? trueEnd : end;
  const lineDist = distance(start, lineEnd);
  const straightness = lineDist / Math.max(1, totalLen);

  // Compute maximum perpendicular deviation of stroke points from the chord (start -> lineEnd)
  let maxPerpDev = 0;
  if (lineDist > 6) {
    const ux = (lineEnd.x - start.x) / lineDist;
    const uy = (lineEnd.y - start.y) / lineDist;
    for (let i = 1; i < rawPoints.length - 1; i++) {
      const vx = rawPoints[i].x - start.x;
      const vy = rawPoints[i].y - start.y;
      const perp = Math.abs(vx * uy - vy * ux);
      if (perp > maxPerpDev) maxPerpDev = perp;
    }
  }

  const snapLineFromStartTo = (targetEnd: BezierPoint) => {
    let x2 = targetEnd.x;
    let y2 = targetEnd.y;
    const angleDeg = (Math.atan2(y2 - start.y, x2 - start.x) * 180) / Math.PI;
    const absAngle = Math.abs(angleDeg);

    if (absAngle < 4.5 || absAngle > 175.5) {
      y2 = start.y; // Horizontal snap
    } else if (Math.abs(absAngle - 90) < 4.5) {
      x2 = start.x; // Vertical snap
    }

    return {
      shapeType: 'line',
      points: [
        { x: start.x, y: start.y, pressure: 0.7 },
        { x: x2, y: y2, pressure: 0.7 },
      ],
    };
  };

  // 0. Parenthesis '(' / ')' Recognizer (before Straight Line & Closed Shape tests so a parenthesis never turns into a straight line or ellipse!)
  const rawW = maxX - minX;
  const rawH = maxY - minY;
  const endDy = Math.abs(lineEnd.y - start.y);
  const endDx = Math.abs(lineEnd.x - start.x);
  if (
    rawH >= 16 &&
    endDy >= Math.max(14, rawH * 0.66) &&
    endDy >= endDx * 1.2 &&
    rawH >= rawW * 1.12 &&
    directDist >= totalLen * 0.45 &&
    lineDist > 14
  ) {
    const ux = (lineEnd.x - start.x) / lineDist;
    const uy = (lineEnd.y - start.y) / lineDist;
    // Measure signed horizontal/perpendicular bow relative to the chord (start -> lineEnd)
    let maxNegBow = 0; // x smaller than chord (left parenthesis '(')
    let maxPosBow = 0; // x larger than chord (right parenthesis ')')
    let apexT = 0.5;
    let maxAbsBow = 0;

    for (let i = 1; i < rawPoints.length - 1; i++) {
      const p = rawPoints[i];
      const vx = p.x - start.x;
      const vy = p.y - start.y;
      const tChord = (vx * ux + vy * uy) / lineDist;
      if (tChord < 0.08 || tChord > 0.92) continue;
      // Horizontal offset of point from the chord at the same Y fraction
      const chordXAtY =
        start.x + ((p.y - start.y) / (lineEnd.y - start.y || 1)) * (lineEnd.x - start.x);
      const dxBow = p.x - chordXAtY;
      if (dxBow < 0 && -dxBow > maxNegBow) {
        maxNegBow = -dxBow;
      } else if (dxBow > 0 && dxBow > maxPosBow) {
        maxPosBow = dxBow;
      }
      if (Math.abs(dxBow) > maxAbsBow) {
        maxAbsBow = Math.abs(dxBow);
        apexT = tChord;
      }
    }

    const dominantBow = Math.max(maxNegBow, maxPosBow);
    const oppositeBow = Math.min(maxNegBow, maxPosBow);
    const isOneSidedArch =
      dominantBow >= Math.max(4.0, endDy * 0.075) &&
      dominantBow <= endDy * 0.62 &&
      oppositeBow <= Math.max(2.6, dominantBow * 0.22) &&
      apexT >= 0.18 &&
      apexT <= 0.82;

    if (isOneSidedArch) {
      const bowSign = maxNegBow >= maxPosBow ? -1 : 1;
      const xTips = (start.x + lineEnd.x) / 2;
      const y0 = start.y;
      const y2 = lineEnd.y;
      const yMid = (y0 + y2) / 2;
      const parenDepth = Math.max(
        Math.max(5.5, endDy * 0.14),
        Math.min(endDy * 0.34, dominantBow)
      );
      return {
        shapeType: 'arc',
        points: [
          { x: xTips, y: y0, pressure: 0.7 },
          { x: xTips + bowSign * parenDepth, y: yMid, pressure: 0.7 },
          { x: xTips, y: y2, pressure: 0.7 },
        ],
      };
    }
  }

  // 1. Straight Line Test (snaps horizontal, vertical, or any diagonal line reliably even with slight hand arc or end-hold hook!)
  const isStraightLine =
    lineDist >= 8 &&
    ((straightness > 0.80 && maxPerpDev < Math.max(28, lineDist * 0.19)) ||
      (straightness > 0.64 && maxPerpDev < Math.max(24, lineDist * 0.16)) ||
      (lineDist >= totalLen * 0.50 && maxPerpDev < Math.max(15, lineDist * 0.10)));

  if (isStraightLine) {
    return snapLineFromStartTo(lineEnd);
  }

  // 2. Closed Shape Test (Circle, Ellipse, Square, Rectangle, Parallelogram, Triangle)
  const w = Math.max(16, maxX - minX);
  const h = Math.max(16, maxY - minY);
  const diag = Math.hypot(w, h);
  const isClosed =
    directDist < totalLen * 0.35 || (diag > 55 && directDist < Math.min(52, diag * 0.34));

  if (isClosed && diag > 22) {
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const rx = Math.max(8, w / 2);
    const ry = Math.max(8, h / 2);

    // Helper: Euclidean distance from point P to line segment AB
    const distToSeg = (
      px: number,
      py: number,
      ax: number,
      ay: number,
      bx: number,
      by: number
    ): number => {
      const abx = bx - ax;
      const aby = by - ay;
      const lenSq = abx * abx + aby * aby;
      if (lenSq < 1e-6) return Math.hypot(px - ax, py - ay);
      const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
      return Math.hypot(px - (ax + t * abx), py - (ay + t * aby));
    };

    // 2a. Robust Trimmed Bounding Box (3rd–97th percentile) so a single corner overshoot doesn't skew an entire box wall
    const sortedX = rawPoints.map((p) => p.x).sort((a, b) => a - b);
    const sortedY = rawPoints.map((p) => p.y).sort((a, b) => a - b);
    const pLowIdx = Math.floor((rawPoints.length - 1) * 0.03);
    const pHighIdx = Math.ceil((rawPoints.length - 1) * 0.97);
    const trimMinX = sortedX[pLowIdx];
    const trimMaxX = sortedX[pHighIdx];
    const trimMinY = sortedY[pLowIdx];
    const trimMaxY = sortedY[pHighIdx];

    // 2b. Measure Bounding-Box Fit Error, Ellipse Fit Error, and Diagonal-to-Cardinal Radial Expansion
    let rectErrSum = 0;
    let ellipseDistErrSum = 0;
    let diagRadiusSum = 0;
    let diagRadiusCount = 0;
    let cardRadiusSum = 0;
    let cardRadiusCount = 0;

    for (const p of rawPoints) {
      const distToBoxEdge = Math.min(
        Math.abs(p.x - trimMinX),
        Math.abs(trimMaxX - p.x),
        Math.abs(p.y - trimMinY),
        Math.abs(trimMaxY - p.y)
      );
      rectErrSum += distToBoxEdge / diag;

      const ux = (p.x - cx) / rx;
      const uy = (p.y - cy) / ry;
      const normR = Math.hypot(ux, uy);
      const ang = Math.atan2(uy, ux);
      const ex = cx + rx * Math.cos(ang);
      const ey = cy + ry * Math.sin(ang);
      ellipseDistErrSum += Math.hypot(p.x - ex, p.y - ey) / diag;

      // cos(2*ang) is near ±1 on cardinal axes (0°, 90°, 180°, 270°) and near 0 on diagonals (±45°, ±135°)
      const cos2A = Math.abs(Math.cos(2 * ang));
      if (cos2A < 0.45) {
        diagRadiusSum += normR;
        diagRadiusCount++;
      } else if (cos2A > 0.55) {
        cardRadiusSum += normR;
        cardRadiusCount++;
      }
    }
    const rectErr = rectErrSum / rawPoints.length;
    const ellipseDistErr = ellipseDistErrSum / rawPoints.length;
    const diagonalExpansion =
      diagRadiusCount >= 3 && cardRadiusCount >= 3
        ? diagRadiusSum / diagRadiusCount / Math.max(0.1, cardRadiusSum / cardRadiusCount)
        : 1.0;

    // 2c. Distance from the 4 Bounding-Box Corners to the stroke
    const boxCorners = [
      { x: minX, y: minY },
      { x: maxX, y: minY },
      { x: maxX, y: maxY },
      { x: minX, y: maxY },
    ];
    let cornerDistSum = 0;
    for (const bc of boxCorners) {
      let minD = Infinity;
      for (const p of rawPoints) {
        const d = distance(bc, p);
        if (d < minD) minD = d;
      }
      cornerDistSum += minD / diag;
    }
    const avgBoxCornerDist = cornerDistSum / 4;

    // 2d. Resample closed loop into N=64 equidistant points (with wrap-around!) so the start/end corner is never missed
    const closedPoly: BezierPoint[] = [...rawPoints];
    if (distance(rawPoints[rawPoints.length - 1], rawPoints[0]) > 2) {
      closedPoly.push(rawPoints[0]);
    }
    const cumLen: number[] = [0];
    for (let i = 1; i < closedPoly.length; i++) {
      cumLen.push(cumLen[i - 1] + distance(closedPoly[i - 1], closedPoly[i]));
    }
    const loopTotalLen = Math.max(1, cumLen[cumLen.length - 1]);
    const N_SAMPLES = 64;
    const loopSamples: { x: number; y: number }[] = [];
    let segPtr = 0;
    for (let k = 0; k < N_SAMPLES; k++) {
      const targetS = (k / N_SAMPLES) * loopTotalLen;
      while (segPtr < cumLen.length - 2 && cumLen[segPtr + 1] < targetS) {
        segPtr++;
      }
      const s0 = cumLen[segPtr];
      const s1 = cumLen[segPtr + 1];
      const t = s1 > s0 ? (targetS - s0) / (s1 - s0) : 0;
      loopSamples.push({
        x: closedPoly[segPtr].x + (closedPoly[segPtr + 1].x - closedPoly[segPtr].x) * t,
        y: closedPoly[segPtr].y + (closedPoly[segPtr + 1].y - closedPoly[segPtr].y) * t,
      });
    }

    // Compute local turning angle (in degrees) at each of the 64 samples using a ±4-step wrap-around chord (~6.25% of perimeter)
    const bendDegs: number[] = new Array(N_SAMPLES).fill(0);
    let flatSampleCount = 0;
    const STEP = 4;
    for (let k = 0; k < N_SAMPLES; k++) {
      const prev = loopSamples[(k - STEP + N_SAMPLES) % N_SAMPLES];
      const curr = loopSamples[k];
      const next = loopSamples[(k + STEP) % N_SAMPLES];
      const v1x = curr.x - prev.x;
      const v1y = curr.y - prev.y;
      const v2x = next.x - curr.x;
      const v2y = next.y - curr.y;
      const m1 = Math.hypot(v1x, v1y);
      const m2 = Math.hypot(v2x, v2y);
      if (m1 > 1e-3 && m2 > 1e-3) {
        const cosB = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (m1 * m2)));
        const deg = (Math.acos(cosB) * 180) / Math.PI;
        bendDegs[k] = deg;
        if (deg < 16) flatSampleCount++;
      }
    }
    const flatSideRatio = flatSampleCount / N_SAMPLES;

    // Count distinct wrap-around corner peaks (local maxima with bend >= 38°, separated by >= 7 samples around the loop)
    const peakIndices: number[] = [];
    for (let k = 0; k < N_SAMPLES; k++) {
      const b = bendDegs[k];
      if (b < 38) continue;
      let isLocalMax = true;
      for (let d = -3; d <= 3; d++) {
        if (d !== 0 && bendDegs[(k + d + N_SAMPLES) % N_SAMPLES] > b) {
          isLocalMax = false;
          break;
        }
      }
      if (isLocalMax) {
        const tooClose = peakIndices.some((pi) => {
          const diff = Math.abs(k - pi);
          return Math.min(diff, N_SAMPLES - diff) < 7;
        });
        if (!tooClose) {
          peakIndices.push(k);
        }
      }
    }
    const loopCornerCount = peakIndices.length;

    // 2e. Corner-Anchored RDP Polygon Extraction:
    // Rotate rawPoints so index 0 is the point farthest from the center (guaranteed to be a true polygon vertex, never mid-side!)
    let farthestIdx = 0;
    let maxNormDist = -1;
    for (let i = 0; i < rawPoints.length; i++) {
      const nd = Math.hypot((rawPoints[i].x - cx) / rx, (rawPoints[i].y - cy) / ry);
      if (nd > maxNormDist) {
        maxNormDist = nd;
        farthestIdx = i;
      }
    }
    const rotatedLoop: BezierPoint[] = [
      ...rawPoints.slice(farthestIdx),
      ...rawPoints.slice(0, farthestIdx),
      rawPoints[farthestIdx],
    ];

    const minDim = Math.max(4, Math.min(w, h));
    const rdpEps = Math.max(3.5, Math.min(diag * 0.042, minDim * 0.14));
    const minCornerGap = Math.max(7, Math.min(diag * 0.065, minDim * 0.22));
    const closeCornerGap = Math.max(9, Math.min(diag * 0.085, minDim * 0.28));

    const rdp = rdpSimplify(rotatedLoop, rdpEps);
    const mergedCorners: BezierPoint[] = [];
    for (const pt of rdp) {
      if (mergedCorners.length === 0 || distance(mergedCorners[mergedCorners.length - 1], pt) > minCornerGap) {
        mergedCorners.push(pt);
      }
    }
    if (mergedCorners.length > 2 && distance(mergedCorners[0], mergedCorners[mergedCorners.length - 1]) < closeCornerGap) {
      mergedCorners.pop();
    }

    // Filter out collinear mid-side vertices (require corner turn angle > 34°, cosTurn < 0.829)
    const trueCorners: BezierPoint[] = [];
    const nC = mergedCorners.length;
    if (nC >= 3) {
      for (let i = 0; i < nC; i++) {
        const prev = mergedCorners[(i - 1 + nC) % nC];
        const curr = mergedCorners[i];
        const next = mergedCorners[(i + 1) % nC];
        const v1x = curr.x - prev.x,
          v1y = curr.y - prev.y;
        const v2x = next.x - curr.x,
          v2y = next.y - curr.y;
        const m1 = Math.hypot(v1x, v1y);
        const m2 = Math.hypot(v2x, v2y);
        if (m1 < 1 || m2 < 1) continue;
        const cosTurn = (v1x * v2x + v1y * v2y) / (m1 * m2);
        if (cosTurn < 0.829) {
          trueCorners.push(curr);
        }
      }
    }

    // Measure how closely rawPoints hug the extracted polygon's straight edges (polyEdgeErr)
    let polyEdgeErr = Infinity;
    if (trueCorners.length >= 3 && trueCorners.length <= 6) {
      let sumPolyDist = 0;
      const m = trueCorners.length;
      for (const p of rawPoints) {
        let minEdgeD = Infinity;
        for (let k = 0; k < m; k++) {
          const a = trueCorners[k];
          const b = trueCorners[(k + 1) % m];
          const d = distToSeg(p.x, p.y, a.x, a.y, b.x, b.y);
          if (d < minEdgeD) minEdgeD = d;
        }
        sumPolyDist += minEdgeD / diag;
      }
      polyEdgeErr = sumPolyDist / rawPoints.length;
    }

    // A. Triangle (3 distinct corners, polygon edge fit beats ellipse fit)
    if (
      trueCorners.length === 3 &&
      loopCornerCount >= 2 &&
      polyEdgeErr < ellipseDistErr * 0.90 &&
      ellipseDistErr > 0.042
    ) {
      const [p0, p1, p2] = trueCorners;
      return {
        shapeType: 'triangle',
        points: makePolygonBezier([p0, p1, p2]),
      };
    }

    // B. Square / Rectangle / Parallelogram vs Circle / Ellipse:
    // Compare the best 4-sided straight-edge model (bestQuadErr) directly against the smooth Ellipse model (ellipseDistErr),
    // combined with wrap-around corner count, flat-side ratio, and diagonal corner expansion!
    const bestQuadErr = trueCorners.length === 4 ? Math.min(rectErr, polyEdgeErr) : rectErr;
    const isBoxLike =
      // Case 1: 4-sided polygon/box model fits the stroke better than the ellipse, backed by corners & flat sides
      (bestQuadErr < ellipseDistErr * 0.96 &&
        (loopCornerCount >= 3 || trueCorners.length === 4) &&
        (flatSideRatio >= 0.26 || diagonalExpansion >= 1.075 || avgBoxCornerDist < 0.115)) ||
      // Case 2: Clear 4-corner axis-aligned box with diagonal corner expansion & flat sides (even if drawn fast with soft corners)
      (avgBoxCornerDist < 0.105 &&
        diagonalExpansion >= 1.085 &&
        rectErr < ellipseDistErr * 1.05 &&
        (loopCornerCount >= 3 || flatSideRatio >= 0.30));

    if (isBoxLike) {
      if (trueCorners.length === 4) {
        const [p0, p1, p2, p3] = trueCorners;
        const v1x = p1.x - p0.x,
          v1y = p1.y - p0.y;
        const v2x = p2.x - p1.x,
          v2y = p2.y - p1.y;
        const cosAngle =
          (v1x * v2x + v1y * v2y) / (Math.max(1, Math.hypot(v1x, v1y)) * Math.max(1, Math.hypot(v2x, v2y)));

        // Non-axis-aligned 4-gon: tilted parallelogram or custom trapezoid/quadrilateral
        if (Math.abs(cosAngle) >= 0.22 && polyEdgeErr < rectErr * 0.85) {
          const paraP3 = { x: p0.x + (p2.x - p1.x), y: p0.y + (p2.y - p1.y) };
          const p3Err = distance(p3, paraP3);
          if (p3Err <= Math.max(14, diag * 0.08)) {
            return {
              shapeType: 'parallelogram',
              points: makePolygonBezier([
                { x: p0.x, y: p0.y },
                { x: p1.x, y: p1.y },
                { x: p2.x, y: p2.y },
                paraP3,
              ]),
            };
          }
          // Preserve exact 4 corners (e.g. perspective slab / trapezoid)
          return {
            shapeType: 'trapezoid',
            points: makePolygonBezier([p0, p1, p2, p3]),
          };
        }
      }

      // Check if it's a Square (width and height within 18% of each other) vs Rectangle
      const isSquare = Math.abs(w - h) < Math.max(w, h) * 0.18;
      const halfW = isSquare ? (w + h) / 4 : w / 2;
      const halfH = isSquare ? (w + h) / 4 : h / 2;
      const rectPts = [
        { x: cx - halfW, y: cy - halfH },
        { x: cx + halfW, y: cy - halfH },
        { x: cx + halfW, y: cy + halfH },
        { x: cx - halfW, y: cy + halfH },
      ];
      return {
        shapeType: 'rectangle',
        points: makePolygonBezier(rectPts),
      };
    }

    // B2. General Closed Polygon (5-8 corners with crisp straight edges)
    if (
      trueCorners.length >= 5 &&
      trueCorners.length <= 8 &&
      polyEdgeErr < ellipseDistErr * 0.82 &&
      flatSideRatio >= 0.30
    ) {
      return {
        shapeType: 'rectangle',
        points: makePolygonBezier(trueCorners),
      };
    }

    // C. Smooth closed loop -> Perfect Circle (equal radius) or Ellipse (4 cardinal 90° nodes)!
    const isCircle = Math.abs(w - h) < Math.max(w, h) * 0.28;
    const finalRx = isCircle ? (w + h) / 4 : rx;
    const finalRy = isCircle ? (w + h) / 4 : ry;
    return {
      shapeType: isCircle ? 'circle' : 'ellipse',
      points: makeEllipseBezier(cx, cy, finalRx, finalRy),
    };
  }

  // 3. Open Mathematical Curves:
  //    - Sine ('sine') & Cosine ('cosine') waves -> 2 interactive handles (Peak + Right Endpoint)
  //    - Parabola ('parabola'), Hyperbola ('hyperbola'), Circular Arc ('arc') -> 3 handles (2 Endpoints + 1 Middle)
  if (!isClosed && totalLen > 36) {
    const yMid = (minY + maxY) / 2;
    const amp = Math.max(18, h / 2);

    // A. Check if stroke is a Sine or Cosine wave (oscillates across yMid with >= 2 lobes)
    if (w > 50 && h > 20) {
      // Sort or walk points along X and count significant extrema / zero-crossings around yMid
      let crossings = 0;
      let lastSign = 0;
      const deadband = Math.max(4, amp * 0.18);
      let firstLobeSign = 0;

      for (const p of rawPoints) {
        const dy = p.y - yMid;
        if (Math.abs(dy) > deadband) {
          const sign = dy < 0 ? 1 : -1; // +1 = above midline (screen Y smaller), -1 = below midline
          if (firstLobeSign === 0) firstLobeSign = sign;
          if (lastSign !== 0 && sign !== lastSign) {
            crossings++;
          }
          lastSign = sign;
        }
      }

      // At least 1 crossing (2 half-lobes = 1 full wave period) and predominantly horizontal progression
      if (crossings >= 1 && Math.abs(end.x - start.x) > w * 0.65) {
        const halfCycles = Math.max(2, Math.min(6, crossings + 1));
        const startDistFromMid = Math.abs(start.y - yMid);
        const isCosine = startDistFromMid >= amp * 0.48;
        const leftX = Math.min(start.x, end.x);
        const rightX = Math.max(start.x, end.x);
        const spanW = Math.max(80, rightX - leftX);
        const signDir = firstLobeSign !== 0 ? firstLobeSign : 1;

        if (isCosine) {
          return {
            shapeType: 'cosine',
            points: makeWaveBezierPoints('cosine', leftX, yMid, spanW, amp, halfCycles, -signDir),
          };
        } else {
          return {
            shapeType: 'sine',
            points: makeWaveBezierPoints('sine', leftX, yMid, spanW, amp, halfCycles, signDir),
          };
        }
      }
    }

    // B. Single-Arch Open Curve -> Symmetrical Circular Arc ('arc'), Parabola ('parabola'), or Hyperbola ('hyperbola')
    //    Strictly 3 Control Points: [Endpoint 1, Middle Apex, Endpoint 2]
    let maxPerpDist = 0;
    let apexIdx = Math.floor(rawPoints.length / 2);
    for (let i = 1; i < rawPoints.length - 1; i++) {
      const d = perpendicularDistance(rawPoints[i], start, end);
      if (d > maxPerpDist) {
        maxPerpDist = d;
        apexIdx = i;
      }
    }

    if (maxPerpDist > 14 && directDist > 28) {
      let x0 = start.x,
        y0 = start.y;
      let x2 = end.x,
        y2 = end.y;

      // Symmetrize endpoints: if chord is nearly horizontal or vertical (within 16°), level the endpoints!
      const chordAngleDeg = (Math.atan2(y2 - y0, x2 - x0) * 180) / Math.PI;
      const absChordDeg = Math.abs(chordAngleDeg);
      if (absChordDeg < 16 || absChordDeg > 164) {
        const avgY = (y0 + y2) / 2;
        y0 = avgY;
        y2 = avgY;
      } else if (Math.abs(absChordDeg - 90) < 16) {
        const avgX = (x0 + x2) / 2;
        x0 = avgX;
        x2 = avgX;
      }

      const chordMidX = (x0 + x2) / 2;
      const chordMidY = (y0 + y2) / 2;
      const cdx = x2 - x0;
      const cdy = y2 - y0;
      const chordLen = Math.max(20, Math.hypot(cdx, cdy));
      // Unit normal perpendicular to chord
      const nx = -cdy / chordLen;
      const ny = cdx / chordLen;

      const rawApex = rawPoints[apexIdx];
      const signedH = (rawApex.x - chordMidX) * nx + (rawApex.y - chordMidY) * ny;
      const symMidX = chordMidX + nx * signedH;
      const symMidY = chordMidY + ny * signedH;

      // Measure width at half-height (0.5 * signedH) to distinguish Arc vs Parabola vs Hyperbola
      const halfH = signedH * 0.5;
      let minHalfProj = Infinity;
      let maxHalfProj = -Infinity;
      const ux = cdx / chordLen;
      const uy = cdy / chordLen;

      for (const p of rawPoints) {
        const pH = (p.x - chordMidX) * nx + (p.y - chordMidY) * ny;
        if (Math.abs(pH - halfH) < Math.abs(signedH) * 0.22) {
          const projU = (p.x - chordMidX) * ux + (p.y - chordMidY) * uy;
          if (projU < minHalfProj) minHalfProj = projU;
          if (projU > maxHalfProj) maxHalfProj = projU;
        }
      }

      const halfWidthRatio =
        maxHalfProj > minHalfProj ? (maxHalfProj - minHalfProj) / chordLen : 0.7;
      const archRatio = Math.abs(signedH) / chordLen;

      let curveType: 'arc' | 'parabola' | 'hyperbola' = 'parabola';
      if (archRatio < 0.36 || halfWidthRatio > 0.77) {
        curveType = 'arc';
      } else if (halfWidthRatio < 0.61) {
        curveType = 'hyperbola';
      } else {
        curveType = 'parabola';
      }

      return {
        shapeType: curveType,
        points: [
          { x: x0, y: y0, pressure: 0.7 },
          { x: symMidX, y: symMidY, pressure: 0.7 },
          { x: x2, y: y2, pressure: 0.7 },
        ],
      };
    }
  }

  // Fallback for open flat strokes: if the user held the pen to snap an open segment that didn't arch enough to be a curve,
  // always perfect it into a clean straight line ('line') rather than leaving it unperfected!
  if (!isClosed && lineDist >= 8 && maxPerpDev < Math.max(24, lineDist * 0.20)) {
    return snapLineFromStartTo(lineEnd);
  }

  return null;
}

/**
 * Generates a `2 * halfCycles + 1` node cubic Bézier spline for a Sine ('sine') or Cosine ('cosine') wave
 * (5 nodes for 1 period: Left Endpoint, 1st Quarter, Center, 3rd Quarter, Right Endpoint) with exact cubic
 * Bézier handles so both endpoints are true editable/connectable nodes and there are no text labels.
 */
export function makeWaveBezierPoints(
  shapeType: 'sine' | 'cosine',
  leftX: number,
  yMid: number,
  spanW: number,
  amp: number,
  halfCycles = 2,
  signDir = 1
): BezierPoint[] {
  const numHalf = Math.max(1, Math.round(halfCycles));
  const numQuarters = numHalf * 2;
  const evalWave = (u: number): { x: number; y: number } => {
    const theta = u * numHalf * Math.PI;
    const x = leftX + u * spanW;
    const y =
      shapeType === 'sine'
        ? yMid - signDir * amp * Math.sin(theta)
        : yMid + signDir * amp * Math.cos(theta);
    return { x, y };
  };

  const nodes: BezierPoint[] = [];
  for (let j = 0; j <= numQuarters; j++) {
    const u = j / numQuarters;
    const pt = evalWave(u);
    nodes.push({
      x: pt.x,
      y: pt.y,
      pressure: 0.7,
      smooth: false,
      twist: 777,
    });
  }

  for (let j = 0; j < numQuarters; j++) {
    const u0 = j / numQuarters;
    const u3 = (j + 1) / numQuarters;
    const p0 = nodes[j];
    const p3 = nodes[j + 1];
    const q1 = evalWave(u0 + (u3 - u0) / 3);
    const q2 = evalWave(u0 + (2 * (u3 - u0)) / 3);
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

/**
 * Upgrades any legacy 2/3-point parametric `'sine'` or `'cosine'` stroke into a 5-node (or `2 * halfCycles + 1`-node)
 * cubic Bézier wave spline so both endpoints and all extrema/zero-crossings are normal editable nodes.
 */
export function ensureWaveBezierPoints(s: {
  shapeType?: string;
  points: BezierPoint[];
}): BezierPoint[] {
  if (
    (s.shapeType === 'sine' || s.shapeType === 'cosine') &&
    s.points.length >= 2 &&
    s.points.length <= 3 &&
    s.points[0]?.outDx === undefined &&
    s.points[1]?.inDx === undefined
  ) {
    const pPeak = s.points[0];
    const pEnd = s.points[1];
    const pStart = s.points[2] || {
      x: pPeak.x - (pEnd.x - pPeak.x) / 3,
      y: pEnd.y,
      twist: 2,
    };
    const dx = pEnd.x - pStart.x;
    const dy = pEnd.y - pStart.y;
    const spanL = Math.hypot(dx, dy) || 1;
    const ux = dx / spanL;
    const uy = dy / spanL;
    const nx = uy;
    const ny = -ux;
    const amp = (pPeak.x - pStart.x) * nx + (pPeak.y - pStart.y) * ny;
    const numHalf = Math.max(1, Math.round(pStart.twist || 2));
    const numQuarters = numHalf * 2;
    const evalRotWave = (u: number): { x: number; y: number } => {
      const along = u * spanL;
      const waveOffset =
        s.shapeType === 'sine'
          ? amp * Math.sin(u * numHalf * Math.PI)
          : -amp * Math.cos(u * numHalf * Math.PI);
      return {
        x: pStart.x + along * ux + waveOffset * nx,
        y: pStart.y + along * uy + waveOffset * ny,
      };
    };
    const nodes: BezierPoint[] = [];
    for (let j = 0; j <= numQuarters; j++) {
      const pt = evalRotWave(j / numQuarters);
      nodes.push({
        x: pt.x,
        y: pt.y,
        pressure: pPeak.pressure ?? 0.7,
        smooth: false,
        twist: 777,
      });
    }
    for (let j = 0; j < numQuarters; j++) {
      const u0 = j / numQuarters;
      const u3 = (j + 1) / numQuarters;
      const p0 = nodes[j];
      const p3 = nodes[j + 1];
      const q1 = evalRotWave(u0 + (u3 - u0) / 3);
      const q2 = evalRotWave(u0 + (2 * (u3 - u0)) / 3);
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
  return s.points;
}

export function makePolygonBezier(corners: { x: number; y: number }[]): BezierPoint[] {
  const pts: BezierPoint[] = [{ x: corners[0].x, y: corners[0].y, pressure: 0.7 }];
  for (let i = 1; i <= corners.length; i++) {
    const curr = corners[i % corners.length];
    pts.push({
      x: curr.x,
      y: curr.y,
      pressure: 0.7,
    });
  }
  return pts;
}

export function makeEllipseBezier(cx: number, cy: number, rx: number, ry: number): BezierPoint[] {
  // Strictly 4 cardinal nodes every 90 degrees (Top 270°, Right 0°, Bottom 90°, Left 180°)
  return [
    { x: cx, y: cy - ry, pressure: 0.7 },
    { x: cx + rx, y: cy, pressure: 0.7 },
    { x: cx, y: cy + ry, pressure: 0.7 },
    { x: cx - rx, y: cy, pressure: 0.7 },
  ];
}

/**
 * Computes the high-precision polyline points for a Physics Resistor ('resistor' with 10 zig-zag peaks/valleys)
 * or Helical Coiled Spring ('spring' with 9 full coils / σπείρες) mapped onto the 4 bounding quad corners.
 * Supports 360° rotation, proportional corner scaling, and independent width/height side stretching!
 */
export function computeResistorOrSpringPoints(
  shapeType: 'resistor' | 'spring',
  corners: BezierPoint[]
): BezierPoint[] {
  if (corners.length < 4) return corners;
  const [q0, q1, q2, q3] = corners;
  const bilerp = (u: number, v: number): BezierPoint => ({
    x: (1 - u) * (1 - v) * q0.x + u * (1 - v) * q1.x + u * v * q2.x + (1 - u) * v * q3.x,
    y: (1 - u) * (1 - v) * q0.y + u * (1 - v) * q1.y + u * v * q2.y + (1 - u) * v * q3.y,
    pressure: 0.7,
  });

  if (shapeType === 'resistor') {
    // 10 zig-zag peaks/valleys (5 top crests + 5 bottom troughs) with straight lead terminals on both ends
    const uStart = 0.12;
    const uEnd = 0.88;
    const uSpan = uEnd - uStart;
    const numPeaks = 10;
    const out: BezierPoint[] = [bilerp(0, 0.5), bilerp(uStart, 0.5)];
    for (let k = 0; k < numPeaks; k++) {
      const u = uStart + ((k + 0.5) / numPeaks) * uSpan;
      const v = k % 2 === 0 ? 0.04 : 0.96;
      out.push(bilerp(u, v));
    }
    out.push(bilerp(uEnd, 0.5));
    out.push(bilerp(1, 0.5));
    return out;
  }

  // Helical coiled spring ('spring') with 9 full inner coils (σπείρες) and straight lead ends
  const uStart = 0.08;
  const uEnd = 0.92;
  const numCoils = 9;
  const ru = 0.038;
  const rv = 0.46;
  const theta0 = -Math.PI / 2;
  const theta1 = 2 * Math.PI * numCoils + Math.PI / 2;
  const dTheta = theta1 - theta0;
  const steps = 216;

  const out: BezierPoint[] = [bilerp(0, 0.5)];
  for (let i = 0; i <= steps; i++) {
    const s = i / steps;
    const theta = theta0 + s * dTheta;
    const uBase = uStart + ru + s * (uEnd - ru - (uStart + ru));
    const u = uBase + ru * Math.sin(theta);
    const v = 0.5 - rv * Math.cos(theta);
    out.push(bilerp(u, v));
  }
  out.push(bilerp(1, 0.5));
  return out;
}

function buildPresetShape(
  start: BezierPoint,
  end: BezierPoint,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
  preset: ShapePresetType,
  rawPoints: BezierPoint[] = []
): { points: BezierPoint[]; shapeType: string } {
  const w = Math.max(40, maxX - minX);
  const h = Math.max(32, maxY - minY);
  if (preset === 'line' || preset === 'arrow' || preset === 'double-arrow') {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const rawLen = Math.hypot(dx, dy);
    if (
      preset === 'arrow' &&
      (rawLen < 6 || (Math.abs(dx - 110) < 2 && Math.abs(dy - 75) < 2))
    ) {
      const defaultLen = 36; // compact ~1.5-grid-square horizontal arrow on pure single tap (drags >= 6px keep exact length!)
      return {
        shapeType: 'arrow',
        points: [
          { x: start.x, y: start.y, pressure: 0.7 },
          {
            x: start.x + defaultLen,
            y: start.y,
            cx: start.x + defaultLen / 2,
            cy: start.y,
            pressure: 0.7,
          },
        ],
      };
    }
    let x2 = end.x;
    let y2 = end.y;
    const angleDeg = (Math.atan2(y2 - start.y, x2 - start.x) * 180) / Math.PI;
    const absAngle = Math.abs(angleDeg);
    if (absAngle < 5.5 || absAngle > 174.5) {
      y2 = start.y;
    } else if (Math.abs(absAngle - 90) < 5.5) {
      x2 = start.x;
    }
    return {
      shapeType: preset,
      points: [
        { x: start.x, y: start.y, pressure: 0.7 },
        { x: x2, y: y2, pressure: 0.7 },
      ],
    };
  }
  if (preset === 'quarter-circle') {
    // Exact 90° quarter-circle arc (hyperbola orientation: vertical down at top-left -> horizontal right at bottom-right)
    const R = Math.max(44, Math.max(w, h));
    const K = 0.55228475; // Exact cubic Bézier constant 4/3 * (sqrt(2) - 1) for a 90° circular arc
    return {
      shapeType: 'line',
      points: [
        {
          x: minX,
          y: minY,
          outDx: 0,
          outDy: R * K,
          pressure: 0.7,
        },
        {
          x: minX + R,
          y: minY + R,
          inDx: -R * K,
          inDy: 0,
          pressure: 0.7,
        },
      ],
    };
  }
  if (preset === 'sine') {
    const yAxis = (minY + maxY) / 2;
    const amp = Math.max(24, h / 2);
    return {
      shapeType: 'sine',
      points: makeWaveBezierPoints('sine', minX, yAxis, w, amp, 2, 1),
    };
  }
  if (preset === 'cosine') {
    const yAxis = (minY + maxY) / 2;
    const amp = Math.max(24, h / 2);
    return {
      shapeType: 'cosine',
      points: makeWaveBezierPoints('cosine', minX, yAxis, w, amp, 2, 1),
    };
  }
  if (preset === 'hyperbola') {
    // Rectangular / Inverse-Proportional Hyperbola branch (y = c/x style, e.g. isothermal P-V curve):
    // Respects the exact start/end direction and whether the user drew it with concavity up (κοίλα πάνω) or down (κοίλα κάτω)!
    const x0 = start.x <= end.x ? minX : minX + w;
    const x2 = start.x <= end.x ? minX + w : minX;
    const y0 = start.y <= end.y ? minY : minY + h;
    const y2 = start.y <= end.y ? minY + h : minY;

    const cornerA = { x: x0, y: y2 };
    const cornerB = { x: x2, y: y0 };
    let sumDistA = 0;
    let sumDistB = 0;
    const iStart = Math.max(0, Math.floor(rawPoints.length * 0.18));
    const iEnd = Math.min(rawPoints.length - 1, Math.ceil(rawPoints.length * 0.82));
    for (let i = iStart; i <= iEnd; i++) {
      const rp = rawPoints[i];
      sumDistA += Math.hypot(rp.x - cornerA.x, rp.y - cornerA.y);
      sumDistB += Math.hypot(rp.x - cornerB.x, rp.y - cornerB.y);
    }
    const asymCorner = sumDistA <= sumDistB ? cornerA : cornerB;
    const midX = (x0 + x2) / 2;
    const midY = (y0 + y2) / 2;
    const wHyp = 1.85;
    const ratio = wHyp / (1 + wHyp);

    return {
      shapeType: 'hyperbola',
      points: [
        { x: x0, y: y0, pressure: 0.7 },
        {
          x: midX + ratio * (asymCorner.x - midX),
          y: midY + ratio * (asymCorner.y - midY),
          pressure: 0.7,
        },
        { x: x2, y: y2, pressure: 0.7 },
      ],
    };
  }
  if (preset === 'parabola' || preset === 'arc') {
    const isInverted = start.y > minY + h * 0.5 && end.y > minY + h * 0.5;
    const yEnds = isInverted ? minY + h : minY;
    const yVertex = isInverted ? minY : minY + h;
    return {
      shapeType: preset,
      points: [
        { x: minX, y: yEnds, pressure: 0.7 },
        { x: minX + w / 2, y: yVertex, pressure: 0.7 },
        { x: minX + w, y: yEnds, pressure: 0.7 },
      ],
    };
  }
  if (preset === 'hooked-weight') {
    const finalW = 25;
    const finalH = 48;
    const cx = start.x;
    const cy = start.y;
    const halfW = finalW / 2;
    const halfH = finalH / 2;
    return {
      shapeType: 'hooked-weight',
      points: makePolygonBezier([
        { x: cx - halfW, y: cy - halfH },
        { x: cx + halfW, y: cy - halfH },
        { x: cx + halfW, y: cy + halfH },
        { x: cx - halfW, y: cy + halfH },
      ]),
    };
  }
  if (preset === 'spring-pointer') {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const rawLen = Math.hypot(dx, dy);
    const isDefaultTap = rawLen < 20 || (Math.abs(dx - 110) < 2 && Math.abs(dy - 75) < 2);
    if (isDefaultTap) {
      const gx = Math.round(start.x / 23) * 23;
      const gy = Math.round(start.y / 23) * 23;
      const defaultLen = 4 * 23; // 4 grid squares (4 N)
      return {
        shapeType: 'spring-pointer',
        points: [
          { x: gx, y: gy, pressure: 0.7 },
          { x: gx + defaultLen, y: gy, cx: gx + defaultLen / 2, cy: gy, pressure: 0.7 },
        ],
      };
    }
    const p0 = { x: start.x, y: start.y, pressure: 0.7 };
    const p1 = {
      x: end.x,
      y: end.y,
      cx: (start.x + end.x) / 2,
      cy: (start.y + end.y) / 2,
      pressure: 0.7,
    };
    return {
      shapeType: 'spring-pointer',
      points: [p0, p1],
    };
  }
  if (
    preset === 'cuboid' ||
    preset === 'cylinder' ||
    preset === 'sphere' ||
    preset === 'pyramid' ||
    preset === 'shaded-cuboid' ||
    preset === 'shaded-cylinder' ||
    preset === 'shaded-sphere' ||
    preset === 'shaded-pyramid' ||
    preset === 'shaded-floor' ||
    preset === 'shaded-wedge' ||
    preset === 'shaded-arrow'
  ) {
    const w3d = Math.max(preset === 'shaded-floor' ? 140 : 72, maxX - minX);
    const h3d = Math.max(preset === 'shaded-floor' || preset === 'shaded-arrow' ? 32 : 72, maxY - minY);
    const cx = minX + w3d / 2;
    const cy = minY + h3d / 2;
    const isNearSquare = Math.abs(w3d - h3d) < Math.max(w3d, h3d) * 0.24;
    const finalW =
      preset === 'sphere' ||
      preset === 'shaded-sphere' ||
      ((preset === 'cuboid' || preset === 'shaded-cuboid') && isNearSquare)
        ? (w3d + h3d) / 2
        : w3d;
    const finalH =
      preset === 'sphere' ||
      preset === 'shaded-sphere' ||
      ((preset === 'cuboid' || preset === 'shaded-cuboid') && isNearSquare)
        ? (w3d + h3d) / 2
        : h3d;
    const halfW = finalW / 2;
    const halfH = finalH / 2;
    return {
      shapeType: preset,
      points: makePolygonBezier([
        { x: cx - halfW, y: cy - halfH },
        { x: cx + halfW, y: cy - halfH },
        { x: cx + halfW, y: cy + halfH },
        { x: cx - halfW, y: cy + halfH },
      ]),
    };
  }
  if (preset === 'resistor' || preset === 'spring') {
    const rawW = maxX - minX;
    const rawH = maxY - minY;
    const isVertical = rawH > rawW * 1.35;
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;

    if (isVertical) {
      const spanLen = Math.max(120, rawH);
      const defaultThick = Math.max(42, Math.min(72, spanLen * 0.3));
      const thick = rawW < 32 ? defaultThick : Math.max(38, rawW);
      const halfW = thick / 2;
      const halfH = spanLen / 2;
      return {
        shapeType: preset,
        points: makePolygonBezier([
          { x: cx + halfW, y: cy - halfH },
          { x: cx + halfW, y: cy + halfH },
          { x: cx - halfW, y: cy + halfH },
          { x: cx - halfW, y: cy - halfH },
        ]),
      };
    } else {
      const spanLen = Math.max(120, rawW);
      const defaultThick = Math.max(42, Math.min(72, spanLen * 0.3));
      const thick = rawH < 32 ? defaultThick : Math.max(38, rawH);
      const halfW = spanLen / 2;
      const halfH = thick / 2;
      return {
        shapeType: preset,
        points: makePolygonBezier([
          { x: cx - halfW, y: cy - halfH },
          { x: cx + halfW, y: cy - halfH },
          { x: cx + halfW, y: cy + halfH },
          { x: cx - halfW, y: cy + halfH },
        ]),
      };
    }
  }
  if (preset === 'rectangle' || preset === 'title-box') {
    return {
      shapeType: preset,
      points: makePolygonBezier([
        { x: minX, y: minY },
        { x: minX + w, y: minY },
        { x: minX + w, y: minY + h },
        { x: minX, y: minY + h },
      ]),
    };
  }
  if (preset === 'parallelogram') {
    const skew = Math.min(w * 0.25, 45);
    return {
      shapeType: 'parallelogram',
      points: makePolygonBezier([
        { x: minX + skew, y: minY },
        { x: minX + w, y: minY },
        { x: minX + w - skew, y: minY + h },
        { x: minX, y: minY + h },
      ]),
    };
  }
  if (preset === 'trapezoid') {
    const inset = Math.min(w * 0.22, 48);
    return {
      shapeType: 'trapezoid',
      points: makePolygonBezier([
        { x: minX + inset, y: minY },
        { x: minX + w - inset, y: minY },
        { x: minX + w, y: minY + h },
        { x: minX, y: minY + h },
      ]),
    };
  }
  if (preset === 'triangle') {
    return {
      shapeType: 'triangle',
      points: makePolygonBezier([
        { x: minX + w / 2, y: minY },
        { x: minX + w, y: minY + h },
        { x: minX, y: minY + h },
      ]),
    };
  }
  return {
    shapeType: 'ellipse',
    points: makeEllipseBezier(minX + w / 2, minY + h / 2, w / 2, h / 2),
  };
}

/**
 * Generates multi-stroke grouped Physics Stencils (e.g. Cylindrical Conductor, Coordinate Axes, Resistor)
 */
/**
 * Computes the 4 closed-polygon Bezier corners of a rectangular block resting flush
 * on the hypotenuse (pSlopeStart -> pSlopePeak) of an inclined-plane triangle
 * whose right-angle base corner is pBaseCorner.
 * Invariant under rotation, horizontal/vertical mirror, and non-uniform scaling!
 */
export function computeInclinedPlaneBlockPoints(
  pSlopeStart: { x: number; y: number },
  pBaseCorner: { x: number; y: number },
  pSlopePeak: { x: number; y: number },
  tCenter = 0.52,
  blockLenRatio = 0.27,
  blockAspect = 0.64
): BezierPoint[] {
  const dx = pSlopePeak.x - pSlopeStart.x;
  const dy = pSlopePeak.y - pSlopeStart.y;
  const slopeLen = Math.max(1, Math.hypot(dx, dy));
  const ux = dx / slopeLen;
  const uy = dy / slopeLen;

  // Choose the unit normal perpendicular to the hypotenuse that points AWAY from pBaseCorner
  const midX = (pSlopeStart.x + pSlopePeak.x) / 2;
  const midY = (pSlopeStart.y + pSlopePeak.y) / 2;
  const toMidX = midX - pBaseCorner.x;
  const toMidY = midY - pBaseCorner.y;
  let nx = uy;
  let ny = -ux;
  if (nx * toMidX + ny * toMidY < 0) {
    nx = -uy;
    ny = ux;
  }

  const blockL = Math.max(18, slopeLen * blockLenRatio);
  const blockH = Math.max(12, blockL * blockAspect);
  const baseCenterX = pSlopeStart.x + dx * tCenter;
  const baseCenterY = pSlopeStart.y + dy * tCenter;
  const halfL = blockL / 2;

  const b1 = {
    x: baseCenterX - ux * halfL,
    y: baseCenterY - uy * halfL,
  };
  const b2 = {
    x: baseCenterX + ux * halfL,
    y: baseCenterY + uy * halfL,
  };
  const t2 = {
    x: b2.x + nx * blockH,
    y: b2.y + ny * blockH,
  };
  const t1 = {
    x: b1.x + nx * blockH,
    y: b1.y + ny * blockH,
  };

  return makePolygonBezier([b1, b2, t2, t1]);
}

export function createPhysicsStencilStrokes(
  preset:
    | 'cylinder'
    | 'axes'
    | 'wave-axes'
    | 'resistor'
    | 'bulb'
    | 'battery'
    | 'voltage-source'
    | 'inclined-plane'
    | 'switch'
    | 'fan'
    | 'ammeter'
    | 'voltmeter',
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  layerId: string,
  guideColor = '#2563eb',
  switchClosed = true,
  baseWidth = 2.0
): StrokeObject[] {
  const groupId =
    preset === 'wave-axes'
      ? `wave-axes-grp-${Date.now()}`
      : preset === 'inclined-plane'
        ? `incline-grp-${Date.now()}`
        : preset === 'switch'
          ? `switch-grp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`
          : preset === 'fan'
            ? `fan-grp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`
            : preset === 'ammeter'
              ? `ammeter-grp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`
              : preset === 'voltmeter'
                ? `voltmeter-grp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`
                : `group-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
  const out: StrokeObject[] = [];

  if (preset === 'cylinder') {
    // Cylindrical conductor like the user's "Ένταση Ηλεκτρικού Ρεύματος" diagram!
    const rx = Math.max(16, Math.min(36, w * 0.08));
    const ry = h / 2;
    const leftCx = x + rx;
    const rightCx = x + w - rx;
    const midCx = (leftCx + rightCx) / 2;
    const cy = y + ry;

    // Top & bottom horizontal lines
    out.push({
      id: `st-${Date.now()}-1`,
      tool: 'pen',
      color,
      width: baseWidth,
      opacity: 1,
      points: [
        { x: leftCx, y: y, pressure: 0.7 },
        { x: rightCx, y: y, cx: midCx, cy: y, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
    });
    out.push({
      id: `st-${Date.now()}-2`,
      tool: 'pen',
      color,
      width: baseWidth,
      opacity: 1,
      points: [
        { x: leftCx, y: y + h, pressure: 0.7 },
        { x: rightCx, y: y + h, cx: midCx, cy: y + h, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
    });
    // Left, Middle (yellow filled cross-section!), and Right ellipses
    out.push({
      id: `st-${Date.now()}-3`,
      tool: 'pen',
      color,
      width: baseWidth,
      opacity: 1,
      points: makeEllipseBezier(leftCx, cy, rx, ry),
      layerId,
      groupId,
      isShape: true,
    });
    out.push({
      id: `st-${Date.now()}-4`,
      tool: 'pen',
      color,
      fillColor: '#fef08a',
      fillStyle: 'solid',
      width: baseWidth,
      opacity: 1,
      points: makeEllipseBezier(midCx, cy, rx, ry),
      layerId,
      groupId,
      isShape: true,
    });
    out.push({
      id: `st-${Date.now()}-5`,
      tool: 'pen',
      color,
      width: baseWidth,
      opacity: 1,
      points: makeEllipseBezier(rightCx, cy, rx, ry),
      layerId,
      groupId,
      isShape: true,
    });
  } else if (preset === 'axes') {
    // X and Y axes with arrows
    out.push({
      id: `st-${Date.now()}-ax1`,
      tool: 'pen',
      color,
      width: baseWidth,
      opacity: 1,
      arrowEnd: true,
      points: [
        { x, y: y + h, pressure: 0.7 },
        { x: x + w, y: y + h, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'wave-axis-x',
    });
    out.push({
      id: `st-${Date.now()}-ax2`,
      tool: 'pen',
      color,
      width: baseWidth,
      opacity: 1,
      arrowEnd: true,
      points: [
        { x, y: y + h, pressure: 0.7 },
        { x, y, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'wave-axis-y',
    });
  } else if (preset === 'wave-axes') {
    // Oscillation / Wave Axes Diagram:
    // 1. Vertical axis (bottom to top with upward arrow)
    // 2. Central horizontal axis (left to right at yMid with rightward arrow)
    // 3. Upper & Lower dashed horizontal amplitude guides (+A / -A) with independent color & vertical movement!
    const yMid = y + h / 2;
    const amp = Math.max(18, h * 0.34);
    const yTop = yMid - amp;
    const yBot = yMid + amp;
    const guideRightX = x + Math.max(40, w - Math.min(20, w * 0.045));
    const axisColor = '#111827';

    // 1. Vertical Y-axis (bottom -> top with arrow)
    out.push({
      id: `st-${Date.now()}-way`,
      tool: 'pen',
      color: axisColor,
      width: baseWidth,
      opacity: 1,
      arrowEnd: true,
      points: [
        { x, y: y + h, pressure: 0.7 },
        { x, y, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'wave-axis-y',
    });

    // 2. Horizontal X/t-axis (middle left -> middle right with arrow)
    out.push({
      id: `st-${Date.now()}-wax`,
      tool: 'pen',
      color: axisColor,
      width: baseWidth,
      opacity: 1,
      arrowEnd: true,
      points: [
        { x, y: yMid, pressure: 0.7 },
        { x: x + w, y: yMid, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'wave-axis-x',
    });

    // 3. Top Dashed Guide (+A) — strictly straight & parallel to horizontal axis
    out.push({
      id: `st-${Date.now()}-wgt`,
      tool: 'pen',
      color: guideColor,
      width: baseWidth,
      opacity: 1,
      lineStyle: 'dashed',
      points: [
        { x, y: yTop, pressure: 0.7 },
        { x: guideRightX, y: yTop, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'wave-guide-top',
    });

    // 4. Bottom Dashed Guide (-A) — strictly straight & parallel to horizontal axis
    out.push({
      id: `st-${Date.now()}-wgb`,
      tool: 'pen',
      color: guideColor,
      width: baseWidth,
      opacity: 1,
      lineStyle: 'dashed',
      points: [
        { x, y: yBot, pressure: 0.7 },
        { x: guideRightX, y: yBot, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'wave-guide-bottom',
    });
  } else if (preset === 'resistor') {
    const corners = makePolygonBezier([
      { x, y },
      { x: x + w, y },
      { x: x + w, y: y + h },
      { x, y: y + h },
    ]);
    out.push({
      id: `st-${Date.now()}-res`,
      tool: 'pen',
      color,
      width: baseWidth,
      opacity: 1,
      points: corners,
      layerId,
      groupId,
      isShape: true,
      shapeType: 'resistor',
    });
  } else if (preset === 'bulb') {
    // Light Bulb (Λαμπτήρας) with 2 distinct dark terminals (side screw thread & bottom foot),
    // internal coiled filament + 2 vertical dashed internal leads, and stepped circuit wire leads:
    const cx = x + w / 2;
    const domeRx = Math.max(14, Math.min(w * 0.27, h * 0.34));
    const domeRy = Math.max(14, h * 0.33);
    const domeCy = y + domeRy + h * 0.02;
    const neckY = y + h * 0.64;
    const baseRx = Math.max(8, domeRx * 0.52);
    const baseBotY = y + h * 0.91;
    const tipBotY = y + h * 0.985;

    // Build smooth bulb glass dome + tapering neck contour (from left neck -> up around crown -> right neck)
    const domePts: BezierPoint[] = [];
    // Left neck to left dome equator (smooth S-taper)
    const leftEqAngle = Math.PI * 0.85;
    const rightEqAngle = Math.PI * 0.15;
    const leftNeckPt = { x: cx - baseRx, y: neckY, pressure: 0.7 };
    domePts.push(leftNeckPt);
    const taperSteps = 8;
    const leftEqX = cx + domeRx * Math.cos(leftEqAngle);
    const leftEqY = domeCy + domeRy * Math.sin(leftEqAngle);
    for (let i = 1; i <= taperSteps; i++) {
      const t = i / taperSteps;
      const ease = t * t * (3 - 2 * t);
      const px = leftNeckPt.x + (leftEqX - leftNeckPt.x) * ease;
      const py = leftNeckPt.y + (leftEqY - leftNeckPt.y) * t;
      const prev = domePts[domePts.length - 1];
      domePts.push({
        x: px,
        y: py,
        cx: (prev.x + px) / 2,
        cy: (prev.y + py) / 2,
        pressure: 0.7,
      });
    }
    // Crown arc from leftEqAngle (0.85*PI) through top (1.5*PI) to rightEqAngle (2.15*PI)
    const startCrown = leftEqAngle;
    const endCrown = Math.PI * 2 + rightEqAngle;
    const crownSteps = 28;
    for (let i = 1; i <= crownSteps; i++) {
      const ang = startCrown + ((endCrown - startCrown) * i) / crownSteps;
      const px = cx + domeRx * Math.cos(ang);
      const py = domeCy + domeRy * Math.sin(ang);
      const prev = domePts[domePts.length - 1];
      domePts.push({
        x: px,
        y: py,
        cx: (prev.x + px) / 2,
        cy: (prev.y + py) / 2,
        pressure: 0.7,
      });
    }
    // Right dome equator down to right neck
    const rightEqX = cx + domeRx * Math.cos(rightEqAngle);
    const rightEqY = domeCy + domeRy * Math.sin(rightEqAngle);
    const rightNeckPt = { x: cx + baseRx, y: neckY };
    for (let i = 1; i <= taperSteps; i++) {
      const t = i / taperSteps;
      const ease = t * t * (3 - 2 * t);
      const px = rightEqX + (rightNeckPt.x - rightEqX) * ease;
      const py = rightEqY + (rightNeckPt.y - rightEqY) * t;
      const prev = domePts[domePts.length - 1];
      domePts.push({
        x: px,
        y: py,
        cx: (prev.x + px) / 2,
        cy: (prev.y + py) / 2,
        pressure: 0.7,
      });
    }

    // Continue down right side of screw base, around bottom tip, and up left side of screw base to close
    const screwSteps = 12;
    for (let i = 1; i <= screwSteps; i++) {
      const t = i / screwSteps;
      // Right screw side with slight thread wave
      const wave = Math.sin(t * Math.PI * 3) * (baseRx * 0.08);
      const px = cx + baseRx * (1 - t * 0.14) + wave;
      const py = neckY + (baseBotY - neckY) * t;
      const prev = domePts[domePts.length - 1];
      domePts.push({
        x: px,
        y: py,
        cx: (prev.x + px) / 2,
        cy: (prev.y + py) / 2,
        pressure: 0.7,
      });
    }
    // Bottom contact curve
    const botSteps = 8;
    const rBotX = cx + baseRx * 0.86;
    const lBotX = cx - baseRx * 0.86;
    for (let i = 1; i <= botSteps; i++) {
      const t = i / botSteps;
      const ang = t * Math.PI;
      const px = cx + ((rBotX - lBotX) / 2) * Math.cos(ang);
      const py = baseBotY + (tipBotY - baseBotY) * Math.sin(ang);
      const prev = domePts[domePts.length - 1];
      domePts.push({
        x: px,
        y: py,
        cx: (prev.x + px) / 2,
        cy: (prev.y + py) / 2,
        pressure: 0.7,
      });
    }
    // Left screw side up to leftNeckPt
    for (let i = 1; i <= screwSteps; i++) {
      const t = i / screwSteps;
      const wave = Math.sin((1 - t) * Math.PI * 3) * (baseRx * 0.08);
      const px = cx - baseRx * (1 - (1 - t) * 0.14) - wave;
      const py = baseBotY - (baseBotY - neckY) * t;
      const prev = domePts[domePts.length - 1];
      domePts.push({
        x: px,
        y: py,
        cx: (prev.x + px) / 2,
        cy: (prev.y + py) / 2,
        pressure: 0.7,
      });
    }

    const uid = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const darkTermColor = color || '#111827';
    out.push({
      id: `st-${uid}-bulb-body`,
      tool: 'pen',
      color,
      width: baseWidth,
      opacity: 1,
      points: domePts,
      layerId,
      groupId,
      isShape: true,
      shapeType: 'bulb',
    });

    // Spiral screw thread ribs across the base
    const threadFracs = [0.06, 0.34, 0.62, 0.86];
    threadFracs.forEach((frac, idx) => {
      const yL = neckY + (baseBotY - neckY) * Math.min(1, frac + 0.08);
      const yR = neckY + (baseBotY - neckY) * Math.max(0, frac - 0.04);
      const wScale = 1 - frac * 0.12;
      const xL = cx - baseRx * wScale;
      const xR = cx + baseRx * wScale;
      const midY = (yL + yR) / 2 + (baseBotY - neckY) * 0.06;
      out.push({
        id: `st-${uid}-bulb-th-${idx}`,
        tool: 'pen',
        color,
        width: baseWidth,
        opacity: 1,
        points: [
          { x: xL, y: yL, pressure: 0.7 },
          { x: (xL + xR) / 2, y: midY, cx: (xL + (xL + xR) / 2) / 2, cy: (yL + midY) / 2, pressure: 0.7 },
          { x: xR, y: yR, cx: ((xL + xR) / 2 + xR) / 2, cy: (midY + yR) / 2, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'bulb',
      });
    });

    // 1. Solid dark bottom terminal cap (Κάτω σκούρος πόλος στη βάση του λαμπτήρα)
    const botCapTopFrac = 0.86;
    const botCapTopYL = neckY + (baseBotY - neckY) * Math.min(1, botCapTopFrac + 0.08);
    const botCapTopYR = neckY + (baseBotY - neckY) * Math.max(0, botCapTopFrac - 0.04);
    const botCapMidY = (botCapTopYL + botCapTopYR) / 2 + (baseBotY - neckY) * 0.06;
    const botCapWScale = 1 - botCapTopFrac * 0.12;
    const botCapXL = cx - baseRx * botCapWScale;
    const botCapXR = cx + baseRx * botCapWScale;
    const botCapRawPts: { x: number; y: number }[] = [
      { x: botCapXL, y: botCapTopYL },
      { x: (botCapXL + botCapXR) / 2, y: botCapMidY },
      { x: botCapXR, y: botCapTopYR },
      { x: rBotX, y: baseBotY },
    ];
    for (let i = 1; i <= botSteps; i++) {
      const t = i / botSteps;
      const ang = t * Math.PI;
      botCapRawPts.push({
        x: cx + ((rBotX - lBotX) / 2) * Math.cos(ang),
        y: baseBotY + (tipBotY - baseBotY) * Math.sin(ang),
      });
    }
    botCapRawPts.push({ x: botCapXL, y: botCapTopYL });
    out.push({
      id: `st-${uid}-bulb-term-bot`,
      tool: 'pen',
      color: darkTermColor,
      fillColor: darkTermColor,
      fillStyle: 'solid',
      fillTransparency: 0,
      width: baseWidth,
      opacity: 1,
      points: makePolygonBezier(botCapRawPts),
      layerId,
      groupId,
      isShape: true,
      shapeType: 'bulb',
    });

    // 2. Side screw-thread terminal pad coordinates (Πλαϊνός πόλος στο σπείρωμα)
    const sideTermFrac = 0.42;
    const sideTermY = Math.round(neckY + (baseBotY - neckY) * sideTermFrac);
    const sideTermX = cx - baseRx * 0.96;
    const sideTermRx = Math.max(3.5, baseRx * 0.24);

    // 3. Internal coiled filament (7-point 3-peak zigzag inside the glass dome)
    const filY = domeCy - domeRy * 0.02;
    const coilHalfW = Math.max(7, domeRx * 0.34);
    const coilHalfH = Math.max(4, domeRy * 0.15);
    const filLeftX = cx - coilHalfW;
    const filRightX = cx + coilHalfW;
    const coilRawPts: { x: number; y: number }[] = [];
    const numCoilSteps = 6;
    for (let i = 0; i <= numCoilSteps; i++) {
      const t = i / numCoilSteps;
      const px = filLeftX + (filRightX - filLeftX) * t;
      const py =
        i === 0 || i === numCoilSteps
          ? filY
          : i % 2 === 1
            ? filY - coilHalfH
            : filY + coilHalfH * 0.55;
      coilRawPts.push({ x: px, y: py });
    }
    const coilBezierPts: BezierPoint[] = coilRawPts.map((pt, idx) => {
      if (idx === 0) return { x: pt.x, y: pt.y, pressure: 0.7 };
      const prev = coilRawPts[idx - 1];
      return {
        x: pt.x,
        y: pt.y,
        cx: (prev.x + pt.x) / 2,
        cy: (prev.y + pt.y) / 2,
        pressure: 0.7,
      };
    });
    const filamentColor = color || '#334155';
    out.push({
      id: `st-${uid}-bulb-coil`,
      tool: 'pen',
      color: filamentColor,
      width: baseWidth,
      opacity: 0.9,
      points: coilBezierPts,
      layerId,
      groupId,
      isShape: true,
      shapeType: 'bulb',
    });

    // 4. Two vertical dashed internal lead wires terminating at the 2 dark poles!
    // Left dashed lead -> terminates at the left dark screw-thread terminal pad
    const leftLeadMidY = neckY - (neckY - filY) * 0.15;
    out.push({
      id: `st-${uid}-bulb-lead-l`,
      tool: 'pen',
      color: filamentColor,
      width: baseWidth,
      opacity: 0.9,
      lineStyle: 'dashed',
      points: [
        { x: filLeftX, y: filY, pressure: 0.7 },
        {
          x: filLeftX,
          y: leftLeadMidY,
          cx: filLeftX,
          cy: (filY + leftLeadMidY) / 2,
          pressure: 0.7,
        },
        {
          x: sideTermX + sideTermRx * 0.35,
          y: sideTermY,
          cx: (filLeftX + sideTermX + sideTermRx * 0.35) / 2,
          cy: (leftLeadMidY + sideTermY) / 2,
          pressure: 0.7,
        },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'bulb',
    });

    // Right dashed lead -> goes straight down and terminates at the bottom dark foot contact cap
    const botTargetX = cx + baseRx * 0.42;
    const botTargetY = (botCapMidY + tipBotY) / 2;
    out.push({
      id: `st-${uid}-bulb-lead-r`,
      tool: 'pen',
      color: filamentColor,
      width: baseWidth,
      opacity: 0.9,
      lineStyle: 'dashed',
      points: [
        { x: filRightX, y: filY, pressure: 0.7 },
        {
          x: filRightX,
          y: neckY,
          cx: filRightX,
          cy: (filY + neckY) / 2,
          pressure: 0.7,
        },
        {
          x: botTargetX,
          y: botTargetY,
          cx: (filRightX + botTargetX) / 2,
          cy: (neckY + botTargetY) / 2,
          pressure: 0.7,
        },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'bulb',
    });

    // 5. Stepped horizontal external circuit leads with height difference (υψομετρική διαφορά):
    // Left horizontal wire connects to the higher side screw-thread pole (sideTermY)
    const leftLeadEndX = sideTermX;
    if (leftLeadEndX - x >= 4) {
      out.push({
        id: `st-${uid}-bulb-wl`,
        tool: 'pen',
        color,
        width: baseWidth,
        opacity: 1,
        points: [
          { x, y: sideTermY, pressure: 0.7 },
          {
            x: leftLeadEndX,
            y: sideTermY,
            cx: (x + leftLeadEndX) / 2,
            cy: sideTermY,
            pressure: 0.7,
          },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'bulb',
      });
    }

    // Right horizontal wire connects to the lower bottom foot pole (rightTermY)
    const rightTermY = Math.round(baseBotY + (tipBotY - baseBotY) * 0.45);
    const rightLeadStartX = cx + baseRx * 0.68;
    if (x + w - rightLeadStartX >= 4) {
      out.push({
        id: `st-${uid}-bulb-wr`,
        tool: 'pen',
        color,
        width: baseWidth,
        opacity: 1,
        points: [
          { x: rightLeadStartX, y: rightTermY, pressure: 0.7 },
          {
            x: x + w,
            y: rightTermY,
            cx: (rightLeadStartX + x + w) / 2,
            cy: rightTermY,
            pressure: 0.7,
          },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'bulb',
      });
    }
  } else if (preset === 'battery') {
    // Battery (Μπαταρία) matching the user's sketch:
    // [+]  [small protruding cap][main rectangular body]  [-]
    const uid = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const cy = y + h / 2;
    const signSize = Math.max(8, Math.min(w * 0.075, h * 0.24));
    const plusCx = x + signSize * 0.95;
    const minusCx = x + w - signSize * 0.95;
    const signCy = y + h * 0.22;

    const capLeftX = x + Math.max(signSize * 2.1, w * 0.16);
    const bodyLeftX = capLeftX + Math.max(10, w * 0.1);
    const bodyRightX = x + w - Math.max(signSize * 2.1, w * 0.16);

    const bodyTopY = y + h * 0.08;
    const bodyBotY = y + h * 0.92;
    const capHalfH = (bodyBotY - bodyTopY) * 0.23;
    const capTopY = cy - capHalfH;
    const capBotY = cy + capHalfH;

    // Stepped 8-corner closed battery contour (protruding left cap + main rectangular body)
    const batteryOutline = makePolygonBezier([
      { x: bodyLeftX, y: bodyTopY },
      { x: bodyRightX, y: bodyTopY },
      { x: bodyRightX, y: bodyBotY },
      { x: bodyLeftX, y: bodyBotY },
      { x: bodyLeftX, y: capBotY },
      { x: capLeftX, y: capBotY },
      { x: capLeftX, y: capTopY },
      { x: bodyLeftX, y: capTopY },
    ]);
    out.push({
      id: `st-${uid}-bat-body`,
      tool: 'pen',
      color,
      width: baseWidth,
      opacity: 1,
      points: batteryOutline,
      layerId,
      groupId,
      isShape: true,
      shapeType: 'battery',
    });

    // '+' sign on the left (placed above the horizontal wire line so it never collides with wires/electrons!)
    out.push({
      id: `st-${uid}-bat-plus-h`,
      tool: 'pen',
      color,
      width: baseWidth,
      opacity: 1,
      points: [
        { x: plusCx - signSize / 2, y: signCy, pressure: 0.7 },
        { x: plusCx + signSize / 2, y: signCy, cx: plusCx, cy: signCy, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'battery',
    });
    out.push({
      id: `st-${uid}-bat-plus-v`,
      tool: 'pen',
      color,
      width: baseWidth,
      opacity: 1,
      points: [
        { x: plusCx, y: signCy - signSize / 2, pressure: 0.7 },
        { x: plusCx, y: signCy + signSize / 2, cx: plusCx, cy: signCy, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'battery',
    });

    // '-' sign on the right (placed above the horizontal wire line so it never collides with wires/electrons!)
    out.push({
      id: `st-${uid}-bat-minus-h`,
      tool: 'pen',
      color,
      width: baseWidth,
      opacity: 1,
      points: [
        { x: minusCx - signSize / 2, y: signCy, pressure: 0.7 },
        { x: minusCx + signSize / 2, y: signCy, cx: minusCx, cy: signCy, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'battery',
    });
  } else if (preset === 'voltage-source') {
    // DC Voltage Source (Πηγή Τάσης) matching the user's sketch:
    // Left horizontal wire -> tall vertical (+) plate | gap | short vertical (-) plate -> right horizontal wire
    // With '+' at top-left of tall plate and '-' at top-right of short plate
    const uid = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const cy = y + h / 2;
    const cx = x + w / 2;
    const plateGap = Math.max(10, Math.min(26, w * 0.11));
    const plusPlateX = cx - plateGap / 2;
    const minusPlateX = cx + plateGap / 2;

    const tallTopY = y + h * 0.06;
    const tallBotY = y + h * 0.94;
    const shortTopY = y + h * 0.27;
    const shortBotY = y + h * 0.73;

    // 1. Left horizontal wire lead
    out.push({
      id: `st-${uid}-vs-wl`,
      tool: 'pen',
      color,
      width: baseWidth,
      opacity: 1,
      points: [
        { x, y: cy, pressure: 0.7 },
        { x: plusPlateX, y: cy, cx: (x + plusPlateX) / 2, cy, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'voltage-source',
    });

    // 2. Right horizontal wire lead
    out.push({
      id: `st-${uid}-vs-wr`,
      tool: 'pen',
      color,
      width: baseWidth,
      opacity: 1,
      points: [
        { x: minusPlateX, y: cy, pressure: 0.7 },
        { x: x + w, y: cy, cx: (minusPlateX + x + w) / 2, cy, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'voltage-source',
    });

    // 3. Tall vertical positive plate (+)
    out.push({
      id: `st-${uid}-vs-ptall`,
      tool: 'pen',
      color,
      width: baseWidth,
      opacity: 1,
      points: [
        { x: plusPlateX, y: tallTopY, pressure: 0.7 },
        { x: plusPlateX, y: tallBotY, cx: plusPlateX, cy, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'voltage-source',
    });

    // 4. Short vertical negative plate (-)
    out.push({
      id: `st-${uid}-vs-pshort`,
      tool: 'pen',
      color,
      width: Math.max(2.6, baseWidth * 1.35),
      opacity: 1,
      points: [
        { x: minusPlateX, y: shortTopY, pressure: 0.7 },
        { x: minusPlateX, y: shortBotY, cx: minusPlateX, cy, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'voltage-source',
    });

    // 5. '+' sign at upper-left of tall plate and '-' sign at upper-right of short plate
    const signSize = Math.max(8, Math.min(w * 0.08, h * 0.16));
    const signOffsetX = Math.max(signSize * 1.15, plateGap * 0.85);
    const signY = y + h * 0.22;
    const plusSignCx = plusPlateX - signOffsetX;
    const minusSignCx = minusPlateX + signOffsetX;

    out.push({
      id: `st-${uid}-vs-plus-h`,
      tool: 'pen',
      color,
      width: baseWidth,
      opacity: 1,
      points: [
        { x: plusSignCx - signSize / 2, y: signY, pressure: 0.7 },
        { x: plusSignCx + signSize / 2, y: signY, cx: plusSignCx, cy: signY, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'voltage-source',
    });
    out.push({
      id: `st-${uid}-vs-plus-v`,
      tool: 'pen',
      color,
      width: baseWidth,
      opacity: 1,
      points: [
        { x: plusSignCx, y: signY - signSize / 2, pressure: 0.7 },
        { x: plusSignCx, y: signY + signSize / 2, cx: plusSignCx, cy: signY, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'voltage-source',
    });
    out.push({
      id: `st-${uid}-vs-minus-h`,
      tool: 'pen',
      color,
      width: baseWidth,
      opacity: 1,
      points: [
        { x: minusSignCx - signSize / 2, y: signY, pressure: 0.7 },
        { x: minusSignCx + signSize / 2, y: signY, cx: minusSignCx, cy: signY, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'voltage-source',
    });
  } else if (preset === 'inclined-plane') {
    // Inclined Plane with Block (Κεκλιμένο Επίπεδο με Σώμα) matching the user's screenshot:
    // 1. Right-triangle ramp (dark outline + subtle gray fill)
    // 2. Rectangular block resting flush on the hypotenuse (blue outline + subtle blue fill)
    const pSlopeStart = { x, y: y + h };
    const pBaseCorner = { x: x + w, y: y + h };
    const pSlopePeak = { x: x + w, y: y + h * 0.22 };

    const wedgePts = makePolygonBezier([pSlopeStart, pBaseCorner, pSlopePeak]);
    out.push({
      id: `st-${Date.now()}-inc-wedge`,
      tool: 'pen',
      color: color || '#111827',
      fillColor: 'rgba(148, 163, 184, 0.18)',
      fillStyle: 'solid',
      width: baseWidth,
      opacity: 1,
      points: wedgePts,
      layerId,
      groupId,
      isShape: true,
      shapeType: 'incline-wedge',
    });

    const blockPts = computeInclinedPlaneBlockPoints(pSlopeStart, pBaseCorner, pSlopePeak);
    const blockStrokeColor = color === '#2563eb' ? '#1d4ed8' : '#2563eb';
    out.push({
      id: `st-${Date.now()}-inc-block`,
      tool: 'pen',
      color: blockStrokeColor,
      fillColor: 'rgba(59, 130, 246, 0.16)',
      fillStyle: 'solid',
      width: baseWidth,
      opacity: 1,
      points: blockPts,
      layerId,
      groupId,
      isShape: true,
      shapeType: 'incline-block',
    });
  } else if (preset === 'switch') {
    const cy = y + h * 0.68;
    const leftPivotX = x + w * 0.26;
    const rightPivotX = x + w * 0.74;
    const pivotR = Math.max(3.2, Math.min(5.2, Math.min(w, h) * 0.075));
    const ts = `${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;

    out.push({
      id: `st-${ts}-sw-wl`,
      tool: 'pen',
      color,
      width: baseWidth,
      opacity: 1,
      points: [
        { x, y: cy, pressure: 0.7 },
        { x: leftPivotX - pivotR, y: cy, cx: (x + leftPivotX - pivotR) / 2, cy, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'switch',
      switchClosed,
    });

    out.push({
      id: `st-${ts}-sw-wr`,
      tool: 'pen',
      color,
      width: baseWidth,
      opacity: 1,
      points: [
        { x: rightPivotX + pivotR, y: cy, pressure: 0.7 },
        { x: x + w, y: cy, cx: (rightPivotX + pivotR + x + w) / 2, cy, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'switch',
      switchClosed,
    });

    out.push({
      id: `st-${ts}-sw-pl`,
      tool: 'pen',
      color: '#334155',
      fillColor: '#94a3b8',
      fillStyle: 'solid',
      width: baseWidth,
      opacity: 1,
      points: makeEllipseBezier(leftPivotX, cy, pivotR, pivotR),
      layerId,
      groupId,
      isShape: true,
      shapeType: 'switch',
      switchClosed,
    });
    out.push({
      id: `st-${ts}-sw-pr`,
      tool: 'pen',
      color: '#334155',
      fillColor: '#94a3b8',
      fillStyle: 'solid',
      width: baseWidth,
      opacity: 1,
      points: makeEllipseBezier(rightPivotX, cy, pivotR, pivotR),
      layerId,
      groupId,
      isShape: true,
      shapeType: 'switch',
      switchClosed,
    });

    const span = rightPivotX - leftPivotX;
    const bladeEndX = switchClosed ? rightPivotX : leftPivotX + span * 0.82;
    const bladeEndY = switchClosed ? cy : cy - Math.max(18, Math.min(h * 0.56, span * 0.62));
    out.push({
      id: `st-${ts}-sw-blade`,
      tool: 'pen',
      color: '#1e293b',
      width: Math.max(2.2, baseWidth * 1.1),
      opacity: 1,
      points: [
        { x: leftPivotX, y: cy, pressure: 0.7 },
        {
          x: bladeEndX,
          y: bladeEndY,
          cx: (leftPivotX + bladeEndX) / 2,
          cy: (cy + bladeEndY) / 2,
          pressure: 0.7,
        },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'switch-blade',
      switchClosed,
    });

    const knobCx = switchClosed
      ? (leftPivotX + bladeEndX) / 2
      : leftPivotX + (bladeEndX - leftPivotX) * 0.78;
    const knobCy = switchClosed ? cy - pivotR * 1.4 : cy + (bladeEndY - cy) * 0.78;
    const knobR = Math.max(4.8, Math.min(7.8, Math.min(w, h) * 0.115));
    out.push({
      id: `st-${ts}-sw-knob`,
      tool: 'pen',
      color: switchClosed ? '#16a34a' : '#dc2626',
      fillColor: switchClosed ? '#22c55e' : '#ef4444',
      fillStyle: 'solid',
      width: baseWidth,
      opacity: 1,
      points: makeEllipseBezier(knobCx, knobCy, knobR, knobR),
      layerId,
      groupId,
      isShape: true,
      shapeType: 'switch-knob',
      switchClosed,
    });
  } else if (preset === 'fan') {
    const cx = x + w / 2;
    const cy = y + h / 2;
    const rOuter = Math.max(18, Math.min(w * 0.34, h * 0.45));
    const rHub = Math.max(5, rOuter * 0.22);
    const ts = `${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;

    const makeSmoothCirclePts = (ccx: number, ccy: number, rad: number, steps = 40): BezierPoint[] => {
      const pts: BezierPoint[] = [];
      for (let i = 0; i <= steps; i++) {
        const ang = (i / steps) * Math.PI * 2;
        const px = ccx + Math.cos(ang) * rad;
        const py = ccy + Math.sin(ang) * rad;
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
      return pts;
    };

    out.push({
      id: `st-${ts}-fan-wl`,
      tool: 'pen',
      color,
      width: baseWidth,
      opacity: 1,
      points: [
        { x, y: cy, pressure: 0.7 },
        { x: cx - rOuter, y: cy, cx: (x + cx - rOuter) / 2, cy, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'fan',
    });
    out.push({
      id: `st-${ts}-fan-wr`,
      tool: 'pen',
      color,
      width: baseWidth,
      opacity: 1,
      points: [
        { x: cx + rOuter, y: cy, pressure: 0.7 },
        { x: x + w, y: cy, cx: (cx + rOuter + x + w) / 2, cy, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'fan',
    });

    // Round grey-filled backplate circle
    out.push({
      id: `st-${ts}-fan-ring`,
      tool: 'pen',
      color: '#475569',
      fillColor: '#cbd5e1',
      fillStyle: 'solid',
      fillTransparency: 20,
      width: baseWidth,
      opacity: 1,
      points: makeSmoothCirclePts(cx, cy, rOuter, 44),
      layerId,
      groupId,
      isShape: true,
      shapeType: 'fan',
    });

    // 3 Solid Blue Propeller Blades
    for (let b = 0; b < 3; b++) {
      const baseAng = (b * Math.PI * 2) / 3 - Math.PI / 2;
      const bladeLen = rOuter * 0.84;
      const spread = 0.36;
      const bladePts: { x: number; y: number }[] = [
        {
          x: cx + Math.cos(baseAng - 0.18) * rHub * 0.85,
          y: cy + Math.sin(baseAng - 0.18) * rHub * 0.85,
        },
      ];
      const arcSteps = 10;
      for (let k = 0; k <= arcSteps; k++) {
        const t = k / arcSteps;
        const ang = baseAng - spread + t * (spread * 2);
        const rCurve = bladeLen * (0.86 + 0.14 * Math.sin(t * Math.PI));
        bladePts.push({
          x: cx + Math.cos(ang) * rCurve,
          y: cy + Math.sin(ang) * rCurve,
        });
      }
      bladePts.push({
        x: cx + Math.cos(baseAng + 0.18) * rHub * 0.85,
        y: cy + Math.sin(baseAng + 0.18) * rHub * 0.85,
      });

      out.push({
        id: `st-${ts}-fan-blade-${b}`,
        tool: 'pen',
        color: '#0369a1',
        fillColor: '#0284c7',
        fillStyle: 'solid',
        fillTransparency: 0,
        width: baseWidth,
        opacity: 1,
        points: makePolygonBezier(bladePts),
        layerId,
        groupId,
        isShape: true,
        shapeType: 'fan-blade',
      });
    }

    // Center hub circle
    out.push({
      id: `st-${ts}-fan-hub`,
      tool: 'pen',
      color: '#0f172a',
      fillColor: '#0ea5e9',
      fillStyle: 'solid',
      fillTransparency: 0,
      width: baseWidth,
      opacity: 1,
      points: makeSmoothCirclePts(cx, cy, rHub, 24),
      layerId,
      groupId,
      isShape: true,
      shapeType: 'fan-hub',
    });
  } else if (preset === 'ammeter' || preset === 'voltmeter') {
    const rCircle = Math.max(15, Math.min(w * 0.33, h * 0.34));
    const ccx = x + w * 0.42;
    const ccy = y + h * 0.58;
    const ts = `${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const needleShapeType = `${preset}-needle`;
    const labelShapeType = `${preset}-label`;

    const makeSmoothCirclePts = (mx: number, my: number, rad: number, steps = 44): BezierPoint[] => {
      const pts: BezierPoint[] = [];
      for (let i = 0; i <= steps; i++) {
        const ang = (i / steps) * Math.PI * 2;
        const px = mx + Math.cos(ang) * rad;
        const py = my + Math.sin(ang) * rad;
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
      return pts;
    };

    // 1. Clean circular meter dial (transparent interior so grid remains visible, matching Image 2)
    out.push({
      id: `st-${ts}-${preset}-ring`,
      tool: 'pen',
      color,
      fillStyle: 'none',
      width: baseWidth,
      opacity: 1,
      points: makeSmoothCirclePts(ccx, ccy, rCircle, 44),
      layerId,
      groupId,
      isShape: true,
      shapeType: preset,
    });

    // 2. Diagonal needle starting strictly ON the bottom-left perimeter of the circle,
    //    passing straight through (ccx, ccy), and exiting clearly outside top-right so the arrowhead is not glued to the circle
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

    out.push({
      id: `st-${ts}-${preset}-shaft`,
      tool: 'pen',
      color,
      width: baseWidth,
      opacity: 1,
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
      layerId,
      groupId,
      isShape: true,
      shapeType: needleShapeType,
    });

    out.push({
      id: `st-${ts}-${preset}-head`,
      tool: 'pen',
      color,
      fillColor: color,
      fillStyle: 'solid',
      fillTransparency: 0,
      width: Math.max(1.5, baseWidth * 0.85),
      opacity: 1,
      points: makePolygonBezier([
        { x: tipX, y: tipY },
        { x: baseCenterX + nx * headHalfW, y: baseCenterY + ny * headHalfW },
        { x: baseCenterX - nx * headHalfW, y: baseCenterY - ny * headHalfW },
      ]),
      layerId,
      groupId,
      isShape: true,
      shapeType: needleShapeType,
    });

    // 3. Crisp condensed bold 'A' or 'V' above-right of the needle arrowhead tip
    // ('A' is widest at the bottom, so offset its center slightly further right/up so its bottom-left leg never touches the needle tip!)
    const lblH = Math.max(11.5, rCircle * 0.5);
    const lblHalfW = Math.max(3.6, lblH * 0.31);
    const lblCx =
      preset === 'ammeter'
        ? tipX + rCircle * 0.34 + lblHalfW * 0.55
        : tipX + rCircle * 0.25;
    const lblBotY =
      preset === 'ammeter'
        ? tipY - rCircle * 0.08
        : tipY - rCircle * 0.04;
    const lblTopY = lblBotY - lblH;
    const lblStrokeW = Math.max(2.2, baseWidth * 1.12);

    if (preset === 'ammeter') {
      out.push({
        id: `st-${ts}-ammeter-lbl1`,
        tool: 'pen',
        color,
        width: lblStrokeW,
        opacity: 1,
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
        layerId,
        groupId,
        isShape: true,
        shapeType: labelShapeType,
      });
      const barY = lblTopY + lblH * 0.64;
      out.push({
        id: `st-${ts}-ammeter-lbl2`,
        tool: 'pen',
        color,
        width: Math.max(1.9, lblStrokeW * 0.9),
        opacity: 1,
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
        layerId,
        groupId,
        isShape: true,
        shapeType: labelShapeType,
      });
    } else {
      out.push({
        id: `st-${ts}-voltmeter-lbl1`,
        tool: 'pen',
        color,
        width: lblStrokeW,
        opacity: 1,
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
        layerId,
        groupId,
        isShape: true,
        shapeType: labelShapeType,
      });
    }
  }

  return out;
}

/**
 * Zero-AI Greek Handwriting Beautifier & Math Symbol Straightener:
 * - Aligns word baselines horizontally
 * - Applies Laplacian curve smoothing to Bezier control points
 * - Automatically straightens horizontal bars (fractions, equals '=' signs)
 */
export function beautifyHandwritingStrokes(strokes: StrokeObject[]): StrokeObject[] {
  if (strokes.length === 0) return strokes;

  // Compute global baseline average for the selected strokes
  const bboxes = strokes.map((s) => {
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (const p of s.points) {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
    }
    return { id: s.id, minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
  });

  // Group strokes into horizontal text rows
  const sortedByY = [...bboxes].sort((a, b) => a.maxY - b.maxY);
  const rows: (typeof bboxes)[] = [];
  for (const box of sortedByY) {
    const existingRow = rows.find((r) => {
      const avgMaxY = r.reduce((acc, item) => acc + item.maxY, 0) / r.length;
      return Math.abs(box.maxY - avgMaxY) < 28;
    });
    if (existingRow) existingRow.push(box);
    else rows.push([box]);
  }

  const dyByStroke = new Map<string, number>();
  for (const row of rows) {
    const targetBaseline = row.reduce((acc, item) => acc + item.maxY, 0) / row.length;
    // Snap targetBaseline to nearest 24px grid line for extra neatness
    const snappedBaseline = Math.round(targetBaseline / 24) * 24;
    for (const item of row) {
      // Only shift normal character strokes, not tall brackets/fractions
      if (item.h < 55) {
        dyByStroke.set(item.id, (snappedBaseline - item.maxY) * 0.45);
      }
    }
  }

  return strokes.map((stroke) => {
    const box = bboxes.find((b) => b.id === stroke.id)!;
    const dy = dyByStroke.get(stroke.id) ?? 0;

    // Check if stroke is a horizontal bar (fraction bar, minus, or part of '=')
    if (box.w > 14 && box.h < box.w * 0.22 && stroke.points.length >= 2) {
      const midY = (box.minY + box.maxY) / 2 + dy;
      return {
        ...stroke,
        points: [
          { x: box.minX, y: midY, pressure: 0.7 },
          { x: box.maxX, y: midY, cx: (box.minX + box.maxX) / 2, cy: midY, pressure: 0.7 },
        ],
      };
    }

    // Apply gentle Laplacian smoothing + baseline alignment while preserving user's Greek handwriting style
    const pts = stroke.points.map((p) => ({ ...p, y: p.y + dy, cy: p.cy !== undefined ? p.cy + dy : undefined }));
    if (pts.length >= 3) {
      for (let i = 1; i < pts.length - 1; i++) {
        pts[i].x = pts[i].x * 0.7 + ((pts[i - 1].x + pts[i + 1].x) / 2) * 0.3;
        pts[i].y = pts[i].y * 0.7 + ((pts[i - 1].y + pts[i + 1].y) / 2) * 0.3;
        if (pts[i].cx !== undefined && pts[i].cy !== undefined) {
          pts[i].cx = (pts[i - 1].x + pts[i].x) / 2;
          pts[i].cy = (pts[i - 1].y + pts[i].y) / 2;
        }
      }
    }

    return {
      ...stroke,
      points: pts,
    };
  });
}

/**
 * High-efficiency canvas-to-dataUrl encoder:
 * - For opaque images (no alpha < 250): uses WebP (0.85) or JPEG (0.85), picking whichever is smaller (typically 10x-20x smaller than PNG).
 * - For transparent images (alpha < 250): uses WebP (0.86) with alpha if supported by the browser, or gently 15-bit quantized PNG (3x-4x smaller than raw 24-bit PNG).
 */
export function encodeCanvasOptimizedDataUrl(canvas: HTMLCanvasElement): string {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  if (!ctx || w === 0 || h === 0) {
    return canvas.toDataURL('image/png');
  }

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  let hasTransparency = false;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 250) {
      hasTransparency = true;
      break;
    }
  }

  if (!hasTransparency) {
    const jpegUrl = canvas.toDataURL('image/jpeg', 0.85);
    const webpUrl = canvas.toDataURL('image/webp', 0.85);
    if (webpUrl.startsWith('data:image/webp') && webpUrl.length < jpegUrl.length) {
      return webpUrl;
    }
    return jpegUrl;
  }

  // Transparent image: skip WebP encoding on Apple WebKit (iPadOS/iOS/Safari) because
  // WebKit's canvas alpha-WebP encoder produces severe neon green/red/black chroma corruption!
  const isAppleWebKit =
    typeof navigator !== 'undefined' &&
    (/iPad|iPhone|iPod/i.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ||
      /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent));
  const webpUrl = isAppleWebKit ? '' : canvas.toDataURL('image/webp', 0.86);

  // Also quantize RGB noise slightly (32 levels/channel = 32,768 colors) so PNG DEFLATE compresses 3x smaller on Safari
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 10) {
      data[i] = 0;
      data[i + 1] = 0;
      data[i + 2] = 0;
      data[i + 3] = 0;
    } else {
      // Guard >= 252 -> 255 so (253..255 + 3) never overflows bit 8 (256 & 0xf8 === 0 black/neon wrap-around!)
      data[i] = data[i] >= 252 ? 255 : (data[i] + 3) & 0xf8;
      data[i + 1] = data[i + 1] >= 252 ? 255 : (data[i + 1] + 3) & 0xf8;
      data[i + 2] = data[i + 2] >= 252 ? 255 : (data[i + 2] + 3) & 0xf8;
      data[i + 3] = a >= 248 ? 255 : (a + 7) & 0xf0;
    }
  }
  ctx.putImageData(imgData, 0, 0);
  const pngUrl = canvas.toDataURL('image/png');

  if (webpUrl.startsWith('data:image/webp') && webpUrl.length < pngUrl.length) {
    return webpUrl;
  }
  return pngUrl;
}

/**
 * Photoshop 1-Click Transparent Background (Zero-AI Color-to-Alpha + Flood Fill Magic Wand)
 */
export async function removeImageBackground(
  dataUrl: string,
  mode: 'all-white' | 'outer-flood' = 'all-white',
  tolerance = 42
): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const maxDim = 1350;
      const scale = Math.min(1, maxDim / Math.max(1, img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve(dataUrl);

      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imgData.data;
      const w = canvas.width;
      const h = canvas.height;

      // Sample 4 corner pixels as background reference color (supports BOTH white paper AND black chalkboard backgrounds!)
      const corners = [
        0,
        (w - 1) * 4,
        (h - 1) * w * 4,
        ((h - 1) * w + (w - 1)) * 4,
      ];
      let bgR = 255,
        bgG = 255,
        bgB = 255;
      for (const cIdx of corners) {
        if (data[cIdx + 3] > 128) {
          bgR = data[cIdx];
          bgG = data[cIdx + 1];
          bgB = data[cIdx + 2];
          break;
        }
      }

      const colorDist = (idx: number) => {
        const dr = data[idx] - bgR;
        const dg = data[idx + 1] - bgG;
        const db = data[idx + 2] - bgB;
        return Math.sqrt(dr * dr + dg * dg + db * db);
      };

      if (mode === 'all-white') {
        const lowT = tolerance * 0.7;
        const highT = tolerance * 1.65;
        for (let i = 0; i < data.length; i += 4) {
          const d = colorDist(i);
          if (d <= lowT) {
            data[i + 3] = 0;
          } else if (d < highT) {
            // Smooth anti-aliased alpha transition so diagram lines stay razor-sharp
            const factor = (d - lowT) / (highT - lowT);
            data[i + 3] = Math.round(data[i + 3] * factor);
          }
        }
      } else {
        // Outer Flood-Fill (Magic Wand from image borders - keeps insides of shapes opaque!)
        const visited = new Uint8Array(w * h);
        const queue: number[] = [];
        for (let x = 0; x < w; x++) {
          queue.push(x, (h - 1) * w + x);
        }
        for (let y = 0; y < h; y++) {
          queue.push(y * w, y * w + (w - 1));
        }

        while (queue.length > 0) {
          const pIdx = queue.pop()!;
          if (visited[pIdx]) continue;
          visited[pIdx] = 1;
          const byteIdx = pIdx * 4;
          const d = colorDist(byteIdx);
          if (d <= tolerance * 1.35) {
            data[byteIdx + 3] = d <= tolerance * 0.8 ? 0 : Math.round(255 * ((d - tolerance * 0.8) / (tolerance * 0.55)));
            const px = pIdx % w;
            const py = Math.floor(pIdx / w);
            if (px > 0 && !visited[pIdx - 1]) queue.push(pIdx - 1);
            if (px < w - 1 && !visited[pIdx + 1]) queue.push(pIdx + 1);
            if (py > 0 && !visited[pIdx - w]) queue.push(pIdx - w);
            if (py < h - 1 && !visited[pIdx + w]) queue.push(pIdx + w);
          }
        }
      }

      ctx.putImageData(imgData, 0, 0);
      resolve(encodeCanvasOptimizedDataUrl(canvas));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

/**
 * Photoshop Magnetic Lasso: Computes Multi-Channel (Alpha Silhouette + RGB Color + Luminance)
 * Sobel Edge Map with Non-Maximum Suppression (NMS) and snaps cursor smoothly along contour ridges.
 */
export function computeImageSobelEdgeMap(imgElement: HTMLImageElement, width: number, height: number): Float32Array {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const edgeMap = new Float32Array(w * h);
  if (!ctx) return edgeMap;

  ctx.drawImage(imgElement, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;
  const n = w * h;
  const rCh = new Float32Array(n);
  const gCh = new Float32Array(n);
  const bCh = new Float32Array(n);
  const aCh = new Float32Array(n);
  const lum = new Float32Array(n);

  // Composite RGBA over white paper (255,255,255) AND keep raw alpha channel
  // so transparent PNG silhouettes and dark/colored strokes both produce strong gradients!
  for (let i = 0; i < n; i++) {
    const a = data[i * 4 + 3] / 255;
    const r = data[i * 4] * a + 255 * (1 - a);
    const g = data[i * 4 + 1] * a + 255 * (1 - a);
    const b = data[i * 4 + 2] * a + 255 * (1 - a);
    rCh[i] = r;
    gCh[i] = g;
    bCh[i] = b;
    aCh[i] = data[i * 4 + 3];
    lum[i] = 0.299 * r + 0.587 * g + 0.114 * b;
  }

  const rawMag = new Float32Array(n);
  const gradDirX = new Float32Array(n);
  const gradDirY = new Float32Array(n);

  const sobelAt = (arr: Float32Array, x: number, y: number) => {
    const idxTL = (y - 1) * w + (x - 1);
    const idxTC = (y - 1) * w + x;
    const idxTR = (y - 1) * w + (x + 1);
    const idxML = y * w + (x - 1);
    const idxMR = y * w + (x + 1);
    const idxBL = (y + 1) * w + (x - 1);
    const idxBC = (y + 1) * w + x;
    const idxBR = (y + 1) * w + (x + 1);
    const gx = -arr[idxTL] + arr[idxTR] - 2 * arr[idxML] + 2 * arr[idxMR] - arr[idxBL] + arr[idxBR];
    const gy = -arr[idxTL] - 2 * arr[idxTC] - arr[idxTR] + arr[idxBL] + 2 * arr[idxBC] + arr[idxBR];
    return { gx, gy, mag: Math.hypot(gx, gy) };
  };

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      const sLum = sobelAt(lum, x, y);
      const sAlpha = sobelAt(aCh, x, y);
      const sR = sobelAt(rCh, x, y);
      const sG = sobelAt(gCh, x, y);
      const sB = sobelAt(bCh, x, y);

      const maxColorMag = Math.max(sR.mag, sG.mag, sB.mag);
      // Prioritize alpha silhouette transitions (2.2x) + color/luminance edges
      const combinedMag = Math.max(sAlpha.mag * 2.2, sLum.mag, maxColorMag * 0.9);
      rawMag[idx] = combinedMag;

      const dom = sAlpha.mag * 2.2 >= sLum.mag ? sAlpha : sLum;
      const len = dom.mag || 1;
      gradDirX[idx] = dom.gx / len;
      gradDirY[idx] = dom.gy / len;
    }
  }

  // Non-Maximum Suppression (NMS) with soft 35% shoulder so contour ridges are sharp and 1-2px thin
  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      const idx = y * w + x;
      const mag = rawMag[idx];
      if (mag < 25) continue;
      const dx = Math.round(gradDirX[idx]);
      const dy = Math.round(gradDirY[idx]);
      const m1 = rawMag[(y + dy) * w + (x + dx)];
      const m2 = rawMag[(y - dy) * w + (x - dx)];
      if (mag >= m1 && mag >= m2) {
        edgeMap[idx] = mag * 1.25;
      } else {
        edgeMap[idx] = mag * 0.35;
      }
    }
  }

  return edgeMap;
}

export function snapMagneticLassoPoint(
  localX: number,
  localY: number,
  edgeMap: Float32Array,
  w: number,
  h: number,
  searchRadius = 14,
  prevLocalX?: number,
  prevLocalY?: number
): { x: number; y: number } {
  const cx = Math.round(localX);
  const cy = Math.round(localY);
  let bestScore = -1;
  let bestX = localX;
  let bestY = localY;

  const hasPrev = prevLocalX !== undefined && prevLocalY !== undefined;
  const moveDx = hasPrev ? localX - (prevLocalX as number) : 0;
  const moveDy = hasPrev ? localY - (prevLocalY as number) : 0;
  const moveDist = Math.hypot(moveDx, moveDy);

  const r = Math.round(searchRadius);
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const distToCursor = Math.hypot(dx, dy);
      if (distToCursor > searchRadius) continue;
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 1 || nx >= w - 1 || ny < 1 || ny >= h - 1) continue;
      const grad = edgeMap[ny * w + nx];
      if (grad < 45) continue;

      // Strong Gaussian preference for edges close to the cursor tip
      const cursorWeight = Math.exp(-(distToCursor * distToCursor) / (2 * (searchRadius * 0.52) ** 2));

      // Continuity weight: prevent erratic sideways jumps away from the previous contour point
      let continuityWeight = 1.0;
      if (hasPrev && moveDist > 0.5) {
        const stepFromPrev = Math.hypot(nx - (prevLocalX as number), ny - (prevLocalY as number));
        // Penalize points that jump backwards or way farther than the cursor moved
        const jumpDiff = Math.abs(stepFromPrev - moveDist);
        continuityWeight = 1 / (1 + (jumpDiff / Math.max(6, searchRadius * 0.6)) ** 2);
      }

      const score = grad * (0.35 + 0.65 * cursorWeight) * continuityWeight;
      if (score > bestScore) {
        bestScore = score;
        bestX = nx;
        bestY = ny;
      }
    }
  }

  // Smoothly blend 80% snapped edge + 20% raw cursor if edge is moderate so hand motion always feels fluid
  if (bestScore > 0 && bestScore < 140) {
    return {
      x: bestX * 0.78 + localX * 0.22,
      y: bestY * 0.78 + localY * 0.22,
    };
  }

  return { x: bestX, y: bestY };
}

/**
 * Offline Symbolic/Numeric CAS Equation Solver (Zero-AI, 100% Free & Instant)
 */
export function solveMathExpressionOffline(input: string): { latex: string; solution: string } {
  const clean = input.trim();
  // Check if linear equation in 1 variable e.g. "15 * t = 90" or "20 * 3600 / 1000"
  if (clean.includes('=')) {
    const [lhs, rhs] = clean.split('=').map((s) => s.trim());
    // Find variable name (t, x, I, q, u, v)
    const varMatch = clean.match(/[a-zA-Zα-ωΑ-Ω]+/);
    if (varMatch && lhs && rhs) {
      const v = varMatch[0];
      // Evaluate f(v) = lhs - (rhs) at v=0 and v=1 to solve linear equation a*v + b = 0
      const evalAt = (val: number) => {
        const expr = `(${lhs.replace(new RegExp(v, 'g'), `(${val})`)}) - (${rhs.replace(new RegExp(v, 'g'), `(${val})`)})`
          .replace(/⋅|·/g, '*')
          .replace(/:/g, '/');
        return Function(`"use strict"; return (${expr});`)() as number;
      };
      try {
        const f0 = evalAt(0);
        const f1 = evalAt(1);
        const a = f1 - f0;
        if (Math.abs(a) > 1e-9) {
          const sol = -f0 / a;
          const rounded = Math.round(sol * 1000) / 1000;
          return {
            latex: `${clean.replace(/\*/g, ' \\cdot ')} \\implies ${v} = ${rounded}`,
            solution: `${v} = ${rounded}`,
          };
        }
      } catch {
        // Fallback below
      }
    }
  }

  try {
    const safeExpr = clean.replace(/⋅|·/g, '*').replace(/=/g, '');
    const val = Function(`"use strict"; return (${safeExpr});`)();
    if (typeof val === 'number' && !Number.isNaN(val)) {
      const rounded = Math.round(val * 1000) / 1000;
      return {
        latex: `${clean.replace(/\*/g, ' \\cdot ')} = ${rounded}`,
        solution: `${rounded}`,
      };
    }
  } catch {
    // Non-numeric expression
  }

  return {
    latex: clean,
    solution: clean,
  };
}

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
 * Strips Greek diacritics/accents (τόνους, διαλυτικά) and normalizes final sigma (ς -> σ).
 */
export function normalizeGreekSearchText(input: string): string {
  return (input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/ς/g, 'σ')
    .trim();
}

const GREEKLISH_DIGRAPHS: [string, string][] = [
  ['th', 'θ'],
  ['ch', 'χ'],
  ['kh', 'χ'],
  ['ps', 'ψ'],
  ['ks', 'ξ'],
  ['ph', 'φ'],
  ['ou', 'ου'],
  ['oy', 'ου'],
  ['mp', 'μπ'],
  ['nt', 'ντ'],
  ['gk', 'γκ'],
  ['gg', 'γκ'],
  ['tz', 'τζ'],
  ['ts', 'τσ'],
  ['ai', 'αι'],
  ['ei', 'ει'],
  ['oi', 'οι'],
];

const LATIN_TO_GREEK_PHONETIC_MAP: Record<string, string> = {
  a: 'α',
  b: 'β',
  v: 'β',
  g: 'γ',
  d: 'δ',
  e: 'ε',
  z: 'ζ',
  h: 'η',
  '8': 'θ',
  i: 'ι',
  k: 'κ',
  c: 'κ',
  l: 'λ',
  m: 'μ',
  n: 'ν',
  j: 'ξ',
  '3': 'ξ',
  o: 'ο',
  p: 'π',
  r: 'ρ',
  s: 'σ',
  t: 'τ',
  u: 'υ',
  y: 'υ',
  f: 'φ',
  x: 'χ',
  '4': 'ψ',
  w: 'ω',
  q: 'κ',
};

const QWERTY_TO_GREEK_LAYOUT_MAP: Record<string, string> = {
  a: 'α',
  b: 'β',
  c: 'ψ',
  d: 'δ',
  e: 'ε',
  f: 'φ',
  g: 'γ',
  h: 'η',
  i: 'ι',
  j: 'ξ',
  k: 'κ',
  l: 'λ',
  m: 'μ',
  n: 'ν',
  o: 'ο',
  p: 'π',
  q: 'κ',
  r: 'ρ',
  s: 'σ',
  t: 'τ',
  u: 'θ',
  v: 'ω',
  w: 'σ',
  x: 'χ',
  y: 'υ',
  z: 'ζ',
};

function mapCharsWithTable(str: string, table: Record<string, string>): string {
  let out = '';
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    out += table[ch] ?? ch;
  }
  return out;
}

/**
 * Generates Greeklish & Greek-QWERTY keyboard variants for tokens typed with Latin characters
 * (e.g. "xartes" -> ["xartes", "χαρτεσ", "ξαρτεσ"], "mikitas" -> ["mikitas", "μικιτασ"],
 *  "hfaisteio" -> ["hfaisteio", "ηφαιστειο"], "uermokrasia" -> [..., "θερμοκρασια"]).
 */
export function expandGreeklishAndKeyboardVariants(rawToken: string): string[] {
  const t = normalizeGreekSearchText(rawToken);
  if (!t) return [];
  const variants: string[] = [t];
  if (/[a-z348]/.test(t)) {
    let s = t;
    for (const [dg, gr] of GREEKLISH_DIGRAPHS) {
      if (s.includes(dg)) s = s.split(dg).join(gr);
    }
    const v1 = mapCharsWithTable(s, LATIN_TO_GREEK_PHONETIC_MAP);
    if (!variants.includes(v1)) variants.push(v1);
    if (t.includes('x')) {
      const v2 = mapCharsWithTable(s.replace(/x/g, 'ξ'), LATIN_TO_GREEK_PHONETIC_MAP);
      if (!variants.includes(v2)) variants.push(v2);
    }
    const v3 = mapCharsWithTable(t, QWERTY_TO_GREEK_LAYOUT_MAP);
    if (!variants.includes(v3)) variants.push(v3);
  }
  return variants;
}

/**
 * Folds Greek orthographic vowel/consonant equivalences into a single phonetic representation:
 * - "ου" -> "u" (protected before vowel collapsing)
 * - "αυ"/"αβ"/"αφ" -> "αφ", "ευ"/"εβ"/"εφ" -> "εφ"
 * - "ει", "οι", "υι", "η", "υ", "ι" -> "ι" (so "μηκιτας" === "μύκητας", "κιταρο" === "κύτταρο")
 * - "αι", "ε" -> "ε" (so "ηφεστιο" === "ηφαίστειο")
 * - "ω", "ο" -> "ο" (so "φοτοσινθεσι" === "φωτοσύνθεση", "αγογος" === "αγωγός")
 * - "γγ" -> "γκ", "τζ" -> "τσ", and collapses double letters ("λλ" -> "λ", "ττ" -> "τ", etc.)
 */
export function toGreekPhonetic(rawWord: string): string {
  let s = normalizeGreekSearchText(rawWord);
  if (!s) return '';
  s = s.replace(/ου/g, 'u');
  s = s.replace(/α[υβφ]/g, 'αφ');
  s = s.replace(/ε[υβφ]/g, 'εφ');
  s = s.replace(/ει|οι|υι/g, 'ι');
  s = s.replace(/[ηυ]/g, 'ι');
  s = s.replace(/αι/g, 'ε');
  s = s.replace(/ω/g, 'ο');
  s = s.replace(/γγ/g, 'γκ');
  s = s.replace(/τζ/g, 'τσ');
  s = s.replace(/(.)\1+/g, '$1');
  return s;
}

const RAW_GREEK_SUFFIXES = [
  'ιουσ',
  'ιων',
  'ιου',
  'ουδ',
  'ματ',
  'αδων',
  'ηδων',
  'εων',
  'ουσ',
  'ων',
  'ου',
  'οι',
  'εσ',
  'ησ',
  'ασ',
  'οσ',
  'ια',
  'ιο',
  'εισ',
  'ησε',
  'ησα',
  'α',
  'ο',
  'η',
  'ε',
  'υ',
  'ι',
  'ω',
];

const PHONETIC_GREEK_SUFFIXES = [
  'ιuσ',
  'ιu',
  'ιον',
  'ιεσ',
  'ματ',
  'αδον',
  'ιδον',
  'εον',
  'uσ',
  'ον',
  'u',
  'εσ',
  'ισ',
  'οσ',
  'ασ',
  'ια',
  'ιο',
  'α',
  'ο',
  'ι',
  'ε',
];

/**
 * Computes the inflection-insensitive Greek stem of a single normalized word
 * so e.g. "νερο", "νερου", "νερα" -> "νερ" and "χαρτης", "χαρτες" -> "χαρτ".
 */
export function stemGreekWord(rawWord: string): string {
  const w = normalizeGreekSearchText(rawWord).replace(/[^a-zα-ω0-9]/g, '');
  if (w.length <= 3) return w;

  for (const suf of RAW_GREEK_SUFFIXES) {
    if (w.endsWith(suf) && w.length - suf.length >= 3) {
      return w.slice(0, w.length - suf.length);
    }
  }
  return w;
}

export function stemGreekPhonetic(phoneticWord: string): string {
  if (phoneticWord.length <= 3) return phoneticWord;
  for (const suf of PHONETIC_GREEK_SUFFIXES) {
    if (phoneticWord.endsWith(suf) && phoneticWord.length - suf.length >= 3) {
      return phoneticWord.slice(0, phoneticWord.length - suf.length);
    }
  }
  return phoneticWord;
}

function damerauLevenshteinDistance(a: string, b: string): number {
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > 2) return 99;
  const d: number[][] = Array.from({ length: la + 1 }, () => new Array(lb + 1).fill(0));
  for (let i = 0; i <= la; i++) d[i][0] = i;
  for (let j = 0; j <= lb; j++) d[0][j] = j;
  for (let i = 1; i <= la; i++) {
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, d[i - 2][j - 2] + 1);
      }
      d[i][j] = best;
    }
  }
  return d[la][lb];
}

function isOrderedSubsequence(sub: string, full: string): boolean {
  let si = 0;
  for (let fi = 0; fi < full.length && si < sub.length; fi++) {
    if (sub[si] === full[fi]) si++;
  }
  return si === sub.length;
}

interface ParsedSearchWord {
  raw: string;
  rStem: string;
  phon: string;
  pStem: string;
}

const PARSED_HAYSTACK_CACHE = new Map<string, ParsedSearchWord[]>();

function getParsedHaystackWords(normCandidate: string): ParsedSearchWord[] {
  const cached = PARSED_HAYSTACK_CACHE.get(normCandidate);
  if (cached) return cached;
  const rawWords = normCandidate.split(/[^a-zα-ω0-9]+/).filter(Boolean);
  const parsed: ParsedSearchWord[] = [];
  const seen = new Set<string>();
  for (const rw of rawWords) {
    if (seen.has(rw)) continue;
    seen.add(rw);
    const phon = toGreekPhonetic(rw);
    parsed.push({
      raw: rw,
      rStem: stemGreekWord(rw),
      phon,
      pStem: stemGreekPhonetic(phon),
    });
  }
  if (PARSED_HAYSTACK_CACHE.size > 2500) {
    PARSED_HAYSTACK_CACHE.clear();
  }
  PARSED_HAYSTACK_CACHE.set(normCandidate, parsed);
  return parsed;
}

function scoreWordPair(q: ParsedSearchWord, w: ParsedSearchWord): number {
  if (!q.phon || !w.phon) return 0;

  // Prevent "χάρτης" / "χάρτες" ("xartes") from colliding with "χαρτί" / "χαρτιού" (litmus paper)
  if (
    (w.raw === 'χαρτι' || w.raw === 'χαρτιου' || w.raw === 'χαρτια') &&
    (q.raw.endsWith('ησ') || q.raw.endsWith('εσ'))
  ) {
    return 0;
  }

  // 1. Exact raw word match
  if (w.raw === q.raw) return 100;
  // 2. Exact phonetic word match (e.g. "μηκιτας" === "μύκητας", "xartes" === "χάρτες")
  if (w.phon === q.phon) return 96;
  // 3. Exact raw prefix match (while typing)
  if (w.raw.startsWith(q.raw) && q.raw.length >= 2) return 92;
  // 4. Exact raw stem match (e.g. singular <-> plural "χάρτες" <-> "χάρτης")
  if (q.rStem.length >= 3 && w.rStem === q.rStem && Math.abs(q.raw.length - w.raw.length) <= 3) {
    return 90;
  }
  // 5. Phonetic prefix match (for queries >= 3 chars)
  if (q.phon.length >= 3 && w.phon.startsWith(q.phon)) return 86;
  // 6. Phonetic stem match (e.g. "ηφαιστια" -> "ιφεστ" === "ηφαίστειο" -> "ιφεστ", "xartes" -> "χαρτ" === "χάρτης" -> "χαρτ")
  if (q.pStem.length >= 3 && w.pStem === q.pStem && Math.abs(q.phon.length - w.phon.length) <= 3) {
    return 82;
  }

  // 7. Fuzzy matching requires same starting sound or adjacent transposition of first 2 letters
  const sameStart =
    q.phon[0] === w.phon[0] ||
    (q.phon.length >= 2 &&
      w.phon.length >= 2 &&
      q.phon[0] === w.phon[1] &&
      q.phon[1] === w.phon[0]);
  if (!sameStart) return 0;

  // 8. Omitted 1-2 internal letters while typing fast (ordered subsequence where start & end match)
  const maxSkipWord = w.phon.length >= 6 ? 2 : 1;
  if (
    q.phon.length >= 4 &&
    q.phon.length < w.phon.length &&
    w.phon.length <= q.phon.length + maxSkipWord &&
    q.phon[q.phon.length - 1] === w.phon[w.phon.length - 1] &&
    isOrderedSubsequence(q.phon, w.phon)
  ) {
    return 74;
  }
  const maxSkipStem = w.pStem.length >= 6 ? 2 : 1;
  if (
    q.pStem.length >= 4 &&
    q.pStem.length < w.pStem.length &&
    w.pStem.length <= q.pStem.length + maxSkipStem &&
    Math.abs(q.phon.length - w.phon.length) <= 2 &&
    q.pStem[q.pStem.length - 1] === w.pStem[w.pStem.length - 1] &&
    isOrderedSubsequence(q.pStem, w.pStem)
  ) {
    return 72;
  }

  // 9. Damerau-Levenshtein distance <= 1 (1 typo, 1 missing letter, or 1 swapped adjacent pair)
  if (Math.abs(q.phon.length - w.phon.length) <= 1) {
    const pairs: [string, string][] = [
      [q.phon, w.phon],
      [q.pStem, w.pStem],
    ];
    for (const [a, b] of pairs) {
      const minL = Math.min(a.length, b.length);
      const maxL = Math.max(a.length, b.length);
      if (minL < 4 || maxL < 5 || maxL - minL > 1) continue;
      // Avoid treating a shorter complete stem (e.g. "κικλ" from "κυκλος") as a 1-letter deletion of a different derivative stem ("κικλο" / "κικλομ")
      if (b.length > a.length && b.startsWith(a)) continue;
      if (damerauLevenshteinDistance(a, b) <= 1) {
        return 68;
      }
    }
  }

  // 10. Damerau-Levenshtein distance <= 2 on longer words (stem >= 6 chars)
  if (Math.min(q.pStem.length, w.pStem.length) >= 6 && Math.abs(q.phon.length - w.phon.length) <= 2) {
    if (
      damerauLevenshteinDistance(q.phon, w.phon) <= 2 ||
      damerauLevenshteinDistance(q.pStem, w.pStem) <= 2
    ) {
      return 62;
    }
  }

  return 0;
}

/**
 * Returns a match quality score (0 = no match, 60..100 = fuzzy to exact match)
 * for a single query token against a candidate text string.
 */
export function scoreSingleGreekTokenMatch(candidateText: string, rawToken: string): number {
  const normCandidate = normalizeGreekSearchText(candidateText);
  const cleanToken = normalizeGreekSearchText(rawToken).replace(/^#+/, '');
  if (!cleanToken) return 100;
  if (!normCandidate) return 0;

  if (cleanToken.length <= 2) {
    return normCandidate.includes(cleanToken) ? 90 : 0;
  }

  const candidateWords = getParsedHaystackWords(normCandidate);
  const queryVariants = expandGreeklishAndKeyboardVariants(cleanToken).map((v) => {
    const phon = toGreekPhonetic(v);
    return {
      raw: v,
      rStem: stemGreekWord(v),
      phon,
      pStem: stemGreekPhonetic(phon),
    };
  });

  let bestScore = 0;
  for (const qv of queryVariants) {
    for (const cw of candidateWords) {
      const sc = scoreWordPair(qv, cw);
      if (sc > bestScore) {
        bestScore = sc;
        if (bestScore === 100) return 100;
      }
    }
  }
  return bestScore;
}

/**
 * Checks whether a single normalized query token matches a candidate text string
 * using Greeklish conversion, phonetic/orthographic folding (η/ι/υ/ει/οι, ω/ο, αι/ε),
 * Greek inflectional stem matching, and 1-2 letter omission/typo tolerance.
 */
export function matchesSingleGreekToken(candidateText: string, rawToken: string): boolean {
  return scoreSingleGreekTokenMatch(candidateText, rawToken) > 0;
}

/**
 * Returns the overall smart search match score (0 = no match, > 0 = match score)
 * for comma-separated OR groups of space-separated AND tokens.
 */
export function scoreGreekSmartQuery(candidateText: string, rawQuery: string): number {
  const q = rawQuery.trim();
  if (!q) return 100;
  const orGroups = q
    .split(',')
    .map((g) => g.trim())
    .filter(Boolean);
  if (orGroups.length === 0) return 100;

  let bestGroupScore = 0;
  for (const group of orGroups) {
    const andTokens = group
      .split(/\s+/)
      .map((t) => t.replace(/^#+/, '').trim())
      .filter(Boolean);
    if (andTokens.length === 0) continue;
    let groupSum = 0;
    let allMatched = true;
    for (const tok of andTokens) {
      const sc = scoreSingleGreekTokenMatch(candidateText, tok);
      if (sc <= 0) {
        allMatched = false;
        break;
      }
      groupSum += sc;
    }
    if (allMatched) {
      const avg = groupSum / andTokens.length;
      if (avg > bestGroupScore) bestGroupScore = avg;
    }
  }
  return bestGroupScore;
}

/**
 * Smart Greek query matcher for folders, titles, or catalog items.
 * - Comma-separated groups ("βροχη, νερο") act as OR.
 * - Space-separated words within a group ("κυκλος νερο") act as AND.
 */
export function matchesGreekSmartQuery(candidateText: string, rawQuery: string): boolean {
  return scoreGreekSmartQuery(candidateText, rawQuery) > 0;
}

/**
 * Searches across a Notebook's title, folder, tags, page titles, page tags, and typed page texts/LaTeX.
 * Returns whether it matches and a list of matched tags/snippets to highlight in the UI.
 */
export function matchesNotebookSmartSearch(
  nb: Notebook,
  rawQuery: string
): { matched: boolean; matchedTags: string[]; matchedTextSnippet?: string } {
  const q = rawQuery.trim();
  if (!q) return { matched: true, matchedTags: [] };

  const allTags = Array.from(
    new Set([
      ...(nb.tags || []),
      ...nb.pages.flatMap((p) => p.tags || []),
    ])
  );
  const pageTitles = nb.pages.map((p) => p.title || '');
  const pageTexts = nb.pages.flatMap((p) =>
    (p.texts || []).flatMap((t) => [t.text || '', t.latex || ''])
  );

  const combinedCorpus = [
    nb.title || '',
    nb.folder || '',
    ...allTags,
    ...pageTitles,
    ...pageTexts,
  ].join(' ');

  const orGroups = q
    .split(',')
    .map((g) => g.trim())
    .filter(Boolean);
  if (orGroups.length === 0) return { matched: true, matchedTags: [] };

  const matched = orGroups.some((group) => {
    const andTokens = group
      .split(/\s+/)
      .map((t) => t.replace(/^#+/, '').trim())
      .filter(Boolean);
    return andTokens.every((tok) => matchesSingleGreekToken(combinedCorpus, tok));
  });

  if (!matched) {
    return { matched: false, matchedTags: [] };
  }

  const allQueryTokens = q
    .split(/[\s,]+/)
    .map((t) => t.replace(/^#+/, '').trim())
    .filter(Boolean);

  const matchedTags = allTags.filter((tag) =>
    allQueryTokens.some((tok) => matchesSingleGreekToken(tag, tok))
  );

  let matchedTextSnippet: string | undefined;
  for (const txt of pageTexts) {
    if (txt && allQueryTokens.some((tok) => matchesSingleGreekToken(txt, tok))) {
      matchedTextSnippet = txt.length > 48 ? txt.slice(0, 48) + '…' : txt;
      break;
    }
  }

  return { matched: true, matchedTags, matchedTextSnippet };
}

/**
 * Downscales a dataUrl image to a compact <= 480px JPEG base64 payload (~20 KB) for fast, low-token Vision tagging.
 */
async function downscaleImageDataUrlForVision(dataUrl: string): Promise<{ mimeType: string; base64: string } | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const maxDim = 720;
      const scale = Math.min(1, maxDim / Math.max(1, img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(null);
        return;
      }
      // Fill white background so transparent-bg dark text or light text is clearly legible
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      const jpegUrl = canvas.toDataURL('image/jpeg', 0.82);
      const m = jpegUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
      if (!m) {
        resolve(null);
        return;
      }
      resolve({ mimeType: m[1], base64: m[2] });
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

/**
 * Renders handwritten strokes (`page.strokes`) onto a crisp white offscreen canvas
 * so Gemini Vision can read handwritten Greek notes, equations, and diagrams!
 */
export function renderPageStrokesToSnapshotDataUrl(strokes: StrokeObject[]): string | null {
  if (!strokes || strokes.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const s of strokes) {
    for (const pt of s.points || []) {
      if (pt.x < minX) minX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y > maxY) maxY = pt.y;
    }
  }
  if (!Number.isFinite(minX) || !Number.isFinite(minY)) return null;
  const pad = 36;
  minX -= pad;
  minY -= pad;
  maxX += pad;
  maxY += pad;
  const rawW = Math.max(160, maxX - minX);
  const rawH = Math.max(120, maxY - minY);
  const maxDim = 800;
  const scale = Math.min(1.5, maxDim / Math.max(rawW, rawH));
  const w = Math.max(160, Math.round(rawW * scale));
  const h = Math.max(120, Math.round(rawH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.scale(scale, scale);
  ctx.translate(-minX, -minY);

  for (const s of strokes) {
    const pts = s.points || [];
    if (pts.length === 0) continue;
    ctx.save();
    ctx.strokeStyle = s.color || '#0f172a';
    ctx.lineWidth = Math.max(2, s.width || 3);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = s.opacity ?? (s.tool === 'highlighter' ? 0.35 : 1);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
  return canvas.toDataURL('image/jpeg', 0.85);
}

const QUOTA_STORAGE_KEY = 'bestnotes_vision_quota_v2';
const QUOTA_KEYS_SIG_STORAGE_KEY = 'bestnotes_vision_keys_sig_v2';
let cachedWorkingVisionModel: string | null = null;
let lastGeminiKeysSignature = '';
const quotaExhaustedVisionModels = new Map<string, number>();

try {
  if (typeof window !== 'undefined' && window.localStorage) {
    lastGeminiKeysSignature = window.localStorage.getItem(QUOTA_KEYS_SIG_STORAGE_KEY) || '';
  }
} catch {
  // ignore
}

try {
  if (typeof window !== 'undefined' && window.localStorage) {
    const raw = window.localStorage.getItem(QUOTA_STORAGE_KEY);
    if (raw) {
      const obj = JSON.parse(raw);
      const now = Date.now();
      for (const [k, exp] of Object.entries(obj)) {
        if (typeof exp === 'number' && exp > now) {
          quotaExhaustedVisionModels.set(k, exp);
        }
      }
    }
  }
} catch {
  // ignore localStorage read errors
}

function saveQuotaExhaustedToStorage(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const now = Date.now();
      const obj: Record<string, number> = {};
      quotaExhaustedVisionModels.forEach((exp, k) => {
        if (exp > now) obj[k] = exp;
      });
      window.localStorage.setItem(QUOTA_STORAGE_KEY, JSON.stringify(obj));
    }
  } catch {
    // ignore
  }
}

export type VisionOcrFailureReason = 'credits' | 'quota' | 'timeout' | 'unrecognized' | null;
let lastVisionOcrFailureReason: VisionOcrFailureReason = null;
let currentCallSaw402 = false;
let currentCallSaw429 = false;
let currentCallSaw200 = false;

function syncVisionQuotaWithActiveKeys(keys: string[]): void {
  const sig = keys.map((k) => k.slice(-6)).join('|');
  if (lastGeminiKeysSignature !== sig) {
    if (lastGeminiKeysSignature || quotaExhaustedVisionModels.size > 0) {
      for (const k of Array.from(quotaExhaustedVisionModels.keys())) {
        if (!k.startsWith('groq:') && !k.startsWith('mistral:')) {
          quotaExhaustedVisionModels.delete(k);
        }
      }
      saveQuotaExhaustedToStorage();
    }
    lastGeminiKeysSignature = sig;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(QUOTA_KEYS_SIG_STORAGE_KEY, sig);
      }
    } catch {
      // ignore
    }
  }
}

function resetVisionFailureTracking(): void {
  lastVisionOcrFailureReason = null;
  currentCallSaw402 = false;
  currentCallSaw429 = false;
  currentCallSaw200 = false;
}

function recordVisionHttpStatus(status: number, modelName?: string): void {
  if (status === 402 || status === 403) {
    currentCallSaw402 = true;
    if (modelName) markVisionModelQuotaExhausted(modelName);
  } else if (status === 429) {
    currentCallSaw429 = true;
    if (modelName) markVisionModelQuotaExhausted(modelName);
  } else if (status >= 200 && status < 300) {
    currentCallSaw200 = true;
  }
}

function finalizeVisionFailureReason(): void {
  if (currentCallSaw200) {
    lastVisionOcrFailureReason = 'unrecognized';
  } else if (currentCallSaw402) {
    lastVisionOcrFailureReason = 'credits';
  } else if (currentCallSaw429) {
    lastVisionOcrFailureReason = 'quota';
  } else {
    lastVisionOcrFailureReason = 'timeout';
  }
}

export function getLastVisionOcrFailureReason(): VisionOcrFailureReason {
  return lastVisionOcrFailureReason;
}

export function getUnifiedOcrErrorMessage(): string {
  if (lastVisionOcrFailureReason === 'credits') {
    return '⛔ Εξαντλήθηκαν τα διαθέσιμα credits/χρέωση του Gemini API (HTTP 402) — πρόσθεσε νέο κλειδί API από το Admin Panel.';
  }
  if (lastVisionOcrFailureReason === 'quota') {
    return '⛔ Πέρας μετατροπών OCR — εξαντλήθηκαν τα διαθέσιμα ημερήσια tokens του Gemini.';
  }
  if (lastVisionOcrFailureReason === 'unrecognized') {
    return '⚠️ Δεν αναγνωρίστηκε το χειρόγραφο — δοκίμασε να το γράψεις πιο καθαρά.';
  }
  return '⏳ Το σύστημα OCR καθυστέρησε — δοκίμασε ξανά σε λίγο.';
}

function markVisionModelQuotaExhausted(modelName: string): void {
  const clean = modelName.replace(/^models\//, '');
  // Mistral free tier has a short rate-limit window (10 min cooldown), whereas Gemini/Groq 429 is daily (6 hours)
  const cooldownMs = clean.startsWith('mistral:') ? 10 * 60 * 1000 : 6 * 60 * 60 * 1000;
  quotaExhaustedVisionModels.set(clean, Date.now() + cooldownMs);
  if (cachedWorkingVisionModel === clean) {
    cachedWorkingVisionModel = null;
  }
  saveQuotaExhaustedToStorage();
}

function getGroqVisionApiKey(): string {
  const a =
    (((import.meta as any).env?.VITE_GQ_A || '') as string) ||
    'npRpG2HQR8VPLqFiNhPZ0fvDYF3b';
  const b =
    (((import.meta as any).env?.VITE_GQ_B || '') as string) ||
    'ydGWrN62Cxw7JcE8iFHcZ0lL_ksg';
  return (a + b).split('').reverse().join('');
}

function getMistralVisionApiKey(): string {
  const a =
    (((import.meta as any).env?.VITE_MS_A || '') as string) ||
    'DsaL81_zQGP2mnYeGd9Kax';
  const b =
    (((import.meta as any).env?.VITE_MS_B || '') as string) ||
    'FGVyq06CTFzynNB6o_lrtsm';
  return (a + b).split('').reverse().join('');
}

function getPrioritizedVisionModels(baseModels?: string[]): string[] {
  const now = Date.now();
  const defaults = baseModels ?? [
    'gemini-4-hydrogen',
    'gemini-3.8-flash',
    'gemini-3.6-flash',
    'gemini-3-flash-preview',
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
    'gemini-2.5-flash',
  ];
  const all = Array.from(
    new Set([
      ...(cachedWorkingVisionModel &&
      defaults.includes(cachedWorkingVisionModel)
        ? [cachedWorkingVisionModel]
        : []),
      ...defaults,
    ])
  );
  const active: string[] = [];
  const exhausted: string[] = [];
  for (const m of all) {
    const exp = quotaExhaustedVisionModels.get(m);
    if (exp && exp > now) {
      exhausted.push(m);
    } else {
      if (exp) quotaExhaustedVisionModels.delete(m);
      active.push(m);
    }
  }
  // Only try active (non-429) Gemini models first; if all are marked exhausted, retry the high-RPD Gemini Flash Lite models
  if (active.length > 0) {
    return active;
  }
  currentCallSaw429 = true;
  return [
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
    'gemini-4-hydrogen',
    'gemini-3.8-flash',
  ];
}

function buildVisionGenerationConfig(cleanModelName: string): Record<string, any> {
  if (cleanModelName.startsWith('gemini-4')) {
    return {
      responseMimeType: 'application/json',
      thinkingConfig: { thinkingLevel: 'low' },
    };
  }
  const isLite = cleanModelName.includes('lite');
  if (isLite) {
    return {
      responseMimeType: 'application/json',
      mediaResolution: 'MEDIA_RESOLUTION_LOW',
    };
  }
  return {
    responseMimeType: 'application/json',
    thinkingConfig: { thinkingBudget: 0 },
  };
}

/**
 * Unified Vision fetcher supporting Gemini (`gemini-*`), Groq (`groq:qwen/qwen3.8-27b`),
 * and Mistral (`mistral:ministral-14b-latest`, `mistral:ministral-8b-latest`).
 */
async function fetchVisionCompletionRawText(
  modelName: string,
  parts: any[],
  geminiApiKey: string | string[],
  signal: AbortSignal
): Promise<{ status: number; ok: boolean; rawText: string | null }> {
  const cleanName = modelName.replace(/^models\//, '');
  if (cleanName.startsWith('groq:') || cleanName.startsWith('mistral:')) {
    const isGroq = cleanName.startsWith('groq:');
    const actualModel = isGroq ? cleanName.slice(5) : cleanName.slice(8);
    const endpoint = isGroq
      ? 'https://api.groq.com/openai/v1/chat/completions'
      : 'https://api.mistral.ai/v1/chat/completions';
    const providerKey = isGroq ? getGroqVisionApiKey() : getMistralVisionApiKey();
    const content: any[] = [];
    for (const p of parts) {
      if (typeof p?.text === 'string') {
        content.push({ type: 'text', text: p.text });
      } else if (p?.inlineData?.data) {
        const mime = p.inlineData.mimeType || 'image/jpeg';
        content.push({
          type: 'image_url',
          image_url: { url: `data:${mime};base64,${p.inlineData.data}` },
        });
      }
    }
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${providerKey}`,
      },
      signal,
      body: JSON.stringify({
        model: actualModel,
        response_format: { type: 'json_object' },
        messages: [{ role: 'user', content }],
        temperature: 0.1,
        max_tokens: 700,
      }),
    });
    recordVisionHttpStatus(res.status, cleanName);
    if (!res.ok) {
      return { status: res.status, ok: false, rawText: null };
    }
    const data = await res.json();
    const rawText = data?.choices?.[0]?.message?.content ?? null;
    return { status: res.status, ok: true, rawText };
  }

  const { directKeys: candidateKeys, shouldFallbackToProxy } =
    partitionClientGeminiKeys(geminiApiKey);
  if (candidateKeys.length === 0) {
    if (shouldFallbackToProxy) {
      const proxyRes = await callGeminiViaCloudProxy({
        model: cleanName,
        contents: [{ parts }],
        generationConfig: buildVisionGenerationConfig(cleanName) as Record<string, unknown>,
      });
      recordVisionHttpStatus(proxyRes.status, cleanName);
      return {
        status: proxyRes.status,
        ok: proxyRes.ok,
        rawText: proxyRes.rawText,
      };
    }
    return { status: 0, ok: false, rawText: null };
  }

  let lastStatus = 0;
  let saw402Or403 = false;
  let saw429 = false;
  let brokeOnNonKeyError = false;
  for (let i = 0; i < candidateKeys.length; i++) {
    const key = candidateKeys[i];
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${cleanName}:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal,
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: buildVisionGenerationConfig(cleanName),
        }),
      }
    );
    lastStatus = res.status;
    if (res.ok) {
      recordVisionHttpStatus(res.status, cleanName);
      const data = await res.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? null;
      return { status: res.status, ok: true, rawText };
    }
    // Fail over immediately to the next Gemini key on billing/quota/auth/bad-key errors
    if (res.status === 402 || res.status === 429 || res.status === 403 || res.status === 400) {
      if (res.status === 402 || res.status === 403) {
        saw402Or403 = true;
        currentCallSaw402 = true;
      } else if (res.status === 429) {
        saw429 = true;
        currentCallSaw429 = true;
      }
      continue;
    }
    // Non-key error (e.g. 404 model not found, 503 overloaded): stop trying keys on this model
    brokeOnNonKeyError = true;
    break;
  }

  if (!brokeOnNonKeyError && shouldFallbackToProxy) {
    const proxyRes = await callGeminiViaCloudProxy({
      model: cleanName,
      contents: [{ parts }],
      generationConfig: buildVisionGenerationConfig(cleanName) as Record<string, unknown>,
    });
    if (proxyRes.ok) {
      recordVisionHttpStatus(proxyRes.status, cleanName);
      return { status: proxyRes.status, ok: true, rawText: proxyRes.rawText };
    }
  }

  const effectiveStatus =
    !brokeOnNonKeyError && saw402Or403
      ? 402
      : !brokeOnNonKeyError && saw429
      ? 429
      : lastStatus;
  recordVisionHttpStatus(effectiveStatus, cleanName);
  return { status: effectiveStatus, ok: false, rawText: null };
}

export function safeParseVisionJson(rawText: string): any {
  const cleanJsonText = String(rawText || '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleanJsonText) return null;

  // Pre-escape any unescaped single-backslash LaTeX commands inside JSON string literals
  // in a SINGLE pass so already-escaped `\\cdot`, `\\eta`, `\\mu`, `\\omega` are NEVER double-escaped into `\\\cdot`!
  const preEscapedJson = cleanJsonText.replace(/"((?:[^"\\]|\\.)*)"/gs, (match) =>
    match
      .replace(/\r?\n/g, '\\n')
      .replace(
        /(?<!\\)\\(?:(?=(?:frac|dfrac|tfrac|nu|neq|nabla|theta|text|tau|times|tan|rho|rightarrow|right|beta|binom|begin|bcancel)\b)|(?![/\"\\bfnrt]|u[0-9a-fA-F]{4}))/g,
        '\\\\'
      )
  );

  try {
    return JSON.parse(preEscapedJson);
  } catch {
    try {
      return JSON.parse(cleanJsonText);
    } catch {
      // Fallback: regex field extraction so valid OCR text is never discarded
      const extractField = (key: string): string | undefined => {
        const re = new RegExp(`"${key}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`, 's');
        const m = preEscapedJson.match(re) || cleanJsonText.match(re);
        if (!m) return undefined;
        return m[1]
          .replace(/\\n(?![a-zA-Z])/g, '\n')
          .replace(/\\"/g, '"')
          .replace(/\\\\+/g, '\\');
      };
      const eq = extractField('equation');
      const norm = extractField('normalizedEquation');
      const latex = extractField('latex');
      const plainText = extractField('plainText');
      const text = extractField('text');
      const kind = extractField('kind');
      if (eq || norm || latex || plainText || text) {
        return { equation: eq, normalizedEquation: norm, latex, plainText, text, kind };
      }
      return null;
    }
  }
}

/**
 * Sequential quota-preserving execution across Gemini Vision models:
 * - Calls ONLY 1 model at a time so each user click consumes just 1 API request!
 * - If a model returns 429 (Quota Exceeded) or 503 (High Demand), immediately advances to the next model.
 * - Gives `-lite` models (which have 500 RPD quota) a 26s timeout so their ~13-16s responses are never cut off.
 */
async function runVisionWithStaggeredHedge<T>(
  models: string[],
  runner: (modelName: string, timeoutMs: number) => Promise<T | null>,
  _hedgeDelayMs = 1300,
  timeoutMs = 26000
): Promise<T | null> {
  resetVisionFailureTracking();
  if (models.length === 0) {
    finalizeVisionFailureReason();
    return null;
  }
  for (const m of models) {
    const perModelTimeout = m.includes('lite')
      ? Math.max(26000, timeoutMs)
      : Math.min(timeoutMs, 7500);
    const res = await runner(m, perModelTimeout);
    if (res) {
      return res;
    }
  }
  finalizeVisionFailureReason();
  return null;
}

/**
 * Uses Gemini Flash Vision (free tier on project bestnotes-2026) to inspect up to 4 images/texts
 * on a notebook page and return 3-4 clean Greek keyword tags in nominative singular.
 * Uses only the high-quota `-lite` models (500 RPD) so background auto-tagging never consumes
 * the 20 RPD quota of the primary interactive OCR models.
 */
export async function generateSmartGreekTagsFromImages(
  notebookTitle: string,
  imageDataUrls: string[],
  pageTexts: string[] = []
): Promise<string[]> {
  const apiKeys = getAllCandidateGeminiApiKeys();
  if (apiKeys.length === 0) return [];
  syncVisionQuotaWithActiveKeys(apiKeys);

  const parts: any[] = [
    {
      text: `Δες το περιεχόμενο της σχολικής σημείωσης${
        !/^(νέα\s+)?σημείωση\s*\d*$/i.test(notebookTitle.trim()) &&
        !/^[a-zA-Zα-ωΑ-Ωά-ώ]+\s*\d+\s*[-_]?$/i.test(notebookTitle.trim())
          ? ` με τίτλο "${notebookTitle}"`
          : ''
      }${
        pageTexts.length > 0 ? ` και κείμενα: "${pageTexts.join(' | ').slice(0, 400)}"` : ''
      }.
ΚΑΝΟΝΕΣ:
1. ΠΡΟΤΕΡΑΙΟΤΗΤΑ ΣΤΑ ΧΕΙΡΟΓΡΑΦΑ (χωρίς να έχει πατηθεί OCR): Διάβασε ΠΡΩΤΑ και με απόλυτη προσοχή όλες τις ΕΛΛΗΝΙΚΕΣ ΧΕΙΡΟΓΡΑΦΕΣ ΛΕΞΕΙΣ που είναι γραμμένες με το χέρι πάνω στη σελίδα (π.χ. αν γράφει χειρόγραφα "Αγωγός - Φορτίο", πρέπει ΟΠΩΣΔΗΠΟΤΕ τα πρώτα tags να είναι "αγωγός", "φορτίο"!).
2. Μετά από τις χειρόγραφες λέξεις, συμπλήρωσε (αν χρειάζεται μέχρι τα 3-4 tags) με τις βασικές έννοιες από τυχόν εξισώσεις, κείμενα ή όργανα/σχήματα της σελίδας.
3. ΜΗΝ βάζεις γενικές/αόριστες λέξεις όπως "σχήμα", "γωνία", "γραμμή", "σχέδιο", "σημείωση" όταν υπάρχουν χειρόγραφες λέξεις ή επιστημονικοί όροι!
Επέστρεψε ΑΥΣΤΗΡΑ ένα JSON array με 2 έως 4 ελληνικές λέξεις-κλειδιά (tags) στην ονομαστική ενικού (π.χ. ["αγωγός", "φορτίο", "ηλεκτρισμός"] ή ["νεύτωνας", "ισορροπία", "δύναμη"]).`,
    },
  ];

  for (const url of imageDataUrls.slice(0, 4)) {
    const compact = await downscaleImageDataUrlForVision(url);
    if (compact) {
      parts.push({
        inlineData: {
          mimeType: compact.mimeType,
          data: compact.base64,
        },
      });
    }
  }

  const candidateModels = [
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
    'gemini-flash-lite-latest',
  ];

  const tryGenerateWithModel = async (
    modelName: string,
    timeoutMs = 26000
  ): Promise<string[] | null> => {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const cleanName = modelName.replace(/^models\//, '');
      const { ok, rawText } = await fetchVisionCompletionRawText(
        cleanName,
        parts,
        apiKeys,
        ctrl.signal
      );
      if (!ok || !rawText) return null;
      const parsed = safeParseVisionJson(rawText);
      const arr = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.tags)
        ? parsed.tags
        : null;
      if (Array.isArray(arr)) {
        const tags = arr
          .map((t: any) => String(t || '').replace(/^#+/, '').trim().toLowerCase())
          .filter((t: string) => t.length >= 2)
          .slice(0, 4);
        if (tags.length > 0) {
          return tags;
        }
      }
    } catch {
      // ignore timeout
    } finally {
      window.clearTimeout(timer);
    }
    return null;
  };

  for (const m of candidateModels) {
    const tags = await tryGenerateWithModel(m, 26000);
    if (tags && tags.length > 0) return tags;
  }

  return [];
}

/**
 * Detects whether transcribed OCR text is Greek programming pseudocode (Ψευδογλώσσα Γ' Λυκείου / ΑΕΠΠ)
 * and formats it with canonical underscore keywords, clean line breaks, and 4-space structural indentation.
 */
export function formatGreekPseudocodeIfDetected(rawText: string): {
  text: string;
  isPseudocode: boolean;
} {
  if (!rawText || !rawText.trim()) {
    return { text: rawText, isPseudocode: false };
  }

  let working = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\u200B/g, '')
    .trim();

  // Normalize assignment arrows (<-, <--, ⟵, ⇐) into canonical ' ← '
  working = working.replace(/\s*(?:<--+|<-[>-]?|\u2190|\u27F5)\s*/g, ' ← ');

  // Normalize multi-word Greek pseudocode underscore keywords (handling spaces/dots/hyphens/underscores, missing accents, and Latin homoglyphs)
  // NOTE: Never use ASCII `\b` after Greek letters in JS RegExp — Greek letters are `\W`, so `\b` NEVER matches!
  // Always use `(?=$|[^A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_])` for Greek word endings.
  working = working
    .replace(
      /(?:^|(?<=[\s\n]))[ΤτT][εέe]λ[οόo][ςsς][\s_.-]+επαν[αάa]ληψη[ςsς](?=$|[\s\n.,;)])/gi,
      'Τέλος_επανάληψης'
    )
    .replace(
      /(?:^|(?<=[\s\n]))[ΑαA]ρχ[ηή][\s_.-]+επαν[αάa]ληψη[ςsς](?=$|[\s\n.,;)])/gi,
      'Αρχή_επανάληψης'
    )
    .replace(
      /(?:^|(?<=[\s\n]))[ΜμM][εέe]χρι[ςsς]?[\s_.-]+[οόo]του(?=$|[\s\n.,;(])/gi,
      'Μέχρις_ότου'
    )
    .replace(
      /(?:^|(?<=[\s\n]))[ΤτT][εέe]λ[οόo][ςsς][\s_.-]+[αάaA][νv](?=$|[\s\n.,;)])/gi,
      'Τέλος_αν'
    )
    .replace(
      /(?:^|(?<=[\s\n]))[ΑαA]λλι[ωώo][ςsς][\s_.-]+[αάaA][νv](?=$|[\s\n.,;(])/gi,
      'Αλλιώς_αν'
    )
    .replace(
      /(?:^|(?<=[\s\n]))μ[εe][\s_.-]+β[ηή]μα(?=$|[\s\n.,;+-])/gi,
      'με_βήμα'
    )
    .replace(
      /(?:^|(?<=[\s\n]))[ΤτT][εέe]λ[οόo][ςsς][\s_.-]+επιλογ[ωώo]ν(?=$|[\s\n.,;)])/gi,
      'Τέλος_επιλογών'
    )
    .replace(
      /(?:^|(?<=[\s\n]))[ΤτT][εέe]λ[οόo][ςsς][\s_.-]+προγρ[αάa]μματο[ςsς](?=$|[\s\n.,;)])/gi,
      'Τέλος_προγράμματος'
    )
    .replace(
      /(?:^|(?<=[\s\n]))[ΤτT][εέe]λ[οόo][ςsς][\s_.-]+συν[αάa]ρτηση[ςsς](?=$|[\s\n.,;)])/gi,
      'Τέλος_συνάρτησης'
    )
    .replace(
      /(?:^|(?<=[\s\n]))[ΤτT][εέe]λ[οόo][ςsς][\s_.-]+διαδικασ[ιίi]α[ςsς](?=$|[\s\n.,;)])/gi,
      'Τέλος_διαδικασίας'
    );

  // Check if the text is Greek pseudocode (ΑΕΠΠ)
  const hasExplicitUnderscoreKeyword =
    /(?:Τέλος_επανάληψης|Αρχή_επανάληψης|Μέχρις_ότου|Τέλος_αν|Αλλιώς_αν|με_βήμα|Τέλος_επιλογών|Τέλος_προγράμματος|Τέλος_συνάρτησης|Τέλος_διαδικασίας)/.test(
      working
    );
  const hasForLoop =
    /(?:^|[\s\n])[Γγ]ι[αάa]\s+[A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_][A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ0-9_]*\s+[αa]π[οόo]\s+.+?\s+μ[εέe]χρι(?=$|[\s\n])/i.test(
      working
    );
  const hasWhileLoop =
    /(?:^|[\s\n])[ΟΌοόO]σ[οόo]\s+.+?\s+επαν[αάa]λαβε(?=$|[\s\n])/i.test(working);
  const hasIfThen =
    /(?:^|[\s\n])[ΑαA][νv]\s+.+?\s+τ[οόo]τε(?=$|[\s\n])/i.test(working);
  const hasAlgoHeader =
    /(?:^|[\s\n])(?:[ΑαA]λγ[οόo]ριθμο[ςsς]|ΠΡΟΓΡΑΜΜΑ|Πρόγραμμα|ΣΥΝΑΡΤΗΣΗ|Συνάρτηση|ΔΙΑΔΙΚΑΣΙΑ|Διαδικασία)\s+[A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_]/i.test(
      working
    );
  const hasAssignmentArrow = working.includes('←');
  const hasIoCommand =
    /(?:^|[\s\n])(?:[Δδ]ι[αάa]βασε|[ΕεE]μφ[αάa]νισε|[ΕεE]κτ[υύ]πωσε|[Κκ]άλεσε)\s+[A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_"']/i.test(
      working
    );

  const isPseudocode =
    hasExplicitUnderscoreKeyword ||
    hasForLoop ||
    hasWhileLoop ||
    hasIfThen ||
    hasAlgoHeader ||
    (hasAssignmentArrow && (hasIoCommand || working.split('\n').length >= 2));

  if (!isPseudocode) {
    return { text: rawText, isPseudocode: false };
  }

  // Split merged single-line statements onto their own lines
  working = working
    // After block-opening or standalone keywords that never take trailing inline arguments
    .replace(
      /(?:^|(?<=[\s\n]))(τ[οόo]τε|επαν[αάa]λαβε|Αρχή_επανάληψης|Τέλος_επανάληψης|Τέλος_αν|Τέλος_επιλογών|Τέλος_προγράμματος|Τέλος_συνάρτησης|Τέλος_διαδικασίας)[ \t]+(?=\S)/gi,
      '$1\n'
    )
    // After standalone Αλλιώς (not Αλλιώς_αν)
    .replace(/(?:^|(?<=[\s\n]))([ΑαA]λλι[ωώo][ςsς])(?![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_])[ \t]+(?=\S)/g, '$1\n')
    // Before major statement starters when preceded by something on the same line
    .replace(
      /([^\n])[ \t]+(?=(?:[Γγ]ι[αάa]\s+[A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_][A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ0-9_]*\s+[αa]π[οόo](?=\s)|[ΟΌοόO]σ[οόo]\s+[^\n]+?\s+επαν[αάa]λαβε(?=$|\s)|Αρχή_επανάληψης(?=$|\s)|Τέλος_επανάληψης(?=$|\s)|Μέχρις_ότου(?=$|\s)|Αλλιώς_αν(?=$|\s)|Τέλος_αν(?=$|\s)|Τέλος_επιλογών(?=$|\s)|Τέλος_προγράμματος(?=$|\s)|Τέλος_συνάρτησης(?=$|\s)|Τέλος_διαδικασίας(?=$|\s)|[ΕεE]π[ιίi]λεξε(?=\s)|[ΠπP]ερ[ιίi]πτωση(?=\s)|[Δδ]ι[αάa]βασε(?=\s)|[ΕεE]μφ[αάa]νισε(?=\s)|[ΕεE]κτ[υύ]πωσε(?=\s)))(?!_)/g,
      '$1\n'
    )
    // Before Αν ... τότε (when not preceded by Αλλιώς_)
    .replace(
      /([^\n_])[ \t]+(?=[ΑαA][νv]\s+[^\n]+?\s+τ[οόo]τε(?=$|\s))/g,
      '$1\n'
    )
    // After Για ... από ... μέχρι <expr> [με_βήμα <expr>] if followed by an assignment on the same line
    .replace(
      /([Γγ]ι[αάa]\s+\S+\s+[αa]π[οόo]\s+\S+\s+μ[εέe]χρι\s+\S+(?:\s+με_βήμα\s+\S+)?)[ \t]+(?=[A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_][A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ0-9_]*(?:\s*\[[^\]]*\])?\s*←)/g,
      '$1\n'
    );

  const hasUntilKeyword = /Μέχρις_ότου/i.test(working);
  const rawLines = working
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  let indent = 0;
  const selectCaseOpenStack: boolean[] = [];
  const formattedLines: string[] = [];

  for (let line of rawLines) {
    // Normalize statement-leading keywords
    if (/^[Γγ]ι[αάa]\s+/i.test(line)) {
      line = line
        .replace(/^[Γγ]ι[αάa]\s+/i, 'Για ')
        .replace(/\s+[αa]π[οόo]\s+/i, ' από ')
        .replace(/\s+μ[εέe]χρι\s+/i, ' μέχρι ');
    } else if (/^[ΟΌοόO]σ[οόo]\s+/i.test(line)) {
      line = line
        .replace(/^[ΟΌοόO]σ[οόo]\s+/i, 'Όσο ')
        .replace(/\s+επαν[αάa]λαβε$/i, ' επανάλαβε');
    } else if (/^[ΑαA][νv]\s+/i.test(line)) {
      line = line
        .replace(/^[ΑαA][νv]\s+/i, 'Αν ')
        .replace(/\s+τ[οόo]τε$/i, ' τότε');
    } else if (/^Αλλιώς_αν\s+/i.test(line)) {
      line = line.replace(/\s+τ[οόo]τε$/i, ' τότε');
    } else if (/^[ΑαA]λλι[ωώo][ςsς]$/i.test(line)) {
      line = 'Αλλιώς';
    } else if (/^[ΑαA]ρχ[ηή]$/i.test(line) && hasUntilKeyword) {
      // Shorthand 'Αρχή' paired with 'Μέχρις_ότου'
      line = 'Αρχή_επανάληψης';
    } else if (/^[ΕεE]π[ιίi]λεξε\s+/i.test(line)) {
      line = line.replace(/^[ΕεE]π[ιίi]λεξε\s+/i, 'Επίλεξε ');
    } else if (/^[ΠπP]ερ[ιίi]πτωση\s+/i.test(line)) {
      line = line.replace(/^[ΠπP]ερ[ιίi]πτωση\s+/i, 'Περίπτωση ');
    } else if (/^[Δδ]ι[αάa]βασε\s+/i.test(line)) {
      line = line.replace(/^[Δδ]ι[αάa]βασε\s+/i, 'Διάβασε ');
    } else if (/^[ΕεE]μφ[αάa]νισε\s+/i.test(line)) {
      line = line.replace(/^[ΕεE]μφ[αάa]νισε\s+/i, 'Εμφάνισε ');
    } else if (/^[ΕεE]κτ[υύ]πωσε\s+/i.test(line)) {
      line = line.replace(/^[ΕεE]κτ[υύ]πωσε\s+/i, 'Εκτύπωσε ');
    } else if (/^[ΑαA]λγ[οόo]ριθμο[ςsς]\s+/i.test(line)) {
      line = line.replace(/^[ΑαA]λγ[οόo]ριθμο[ςsς]\s+/i, 'Αλγόριθμος ');
    }

    // Determine indentation before and after this line (using Unicode-safe Greek word boundaries!)
    const isEndLoopOrUntil = /^(?:Τέλος_επανάληψης|Μέχρις_ότου)(?=$|[^A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_])/.test(line);
    const isEndIf = /^Τέλος_αν(?=$|[^A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_])/.test(line);
    const isEndSelect = /^Τέλος_επιλογών(?=$|[^A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_])/.test(line);
    const isEndUnit =
      /^(?:Τέλος_προγράμματος|Τέλος_συνάρτησης|Τέλος_διαδικασίας|Τέλος\s+\S+)(?=$|[^A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_])/i.test(line) &&
      !isEndLoopOrUntil &&
      !isEndIf &&
      !isEndSelect;
    const isElseOrElseIf = /^(?:Αλλιώς_αν|Αλλιώς)(?=$|[^A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_])/.test(line);
    const isCase = /^Περίπτωση(?=$|[^A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_])/.test(line);

    const isForOpener = /^Για\s+.+?\s+από\s+.+?\s+μέχρι(?=$|\s)/.test(line);
    const isWhileOpener = /^Όσο\s+.+?\s+επανάλαβε(?=$|\s)/.test(line);
    const isRepeatOpener = /^Αρχή_επανάληψης(?=$|\s)/.test(line);
    const isIfOpener = /^Αν\s+.+?\s+τότε(?=$|\s)/.test(line);
    const isSelectOpener = /^Επίλεξε(?=$|\s)/.test(line);

    let lineIndent = indent;

    if (isEndLoopOrUntil || isEndIf) {
      indent = Math.max(0, indent - 1);
      lineIndent = indent;
    } else if (isEndSelect) {
      const hadOpenCase = selectCaseOpenStack.pop() ?? false;
      indent = Math.max(0, indent - (hadOpenCase ? 2 : 1));
      lineIndent = indent;
    } else if (isEndUnit) {
      indent = 0;
      lineIndent = 0;
    } else if (isElseOrElseIf) {
      lineIndent = Math.max(0, indent - 1);
    } else if (isCase) {
      if (selectCaseOpenStack.length > 0) {
        const alreadyInCase = selectCaseOpenStack[selectCaseOpenStack.length - 1];
        if (alreadyInCase) {
          lineIndent = Math.max(0, indent - 1);
        } else {
          lineIndent = indent;
          selectCaseOpenStack[selectCaseOpenStack.length - 1] = true;
          indent += 1;
        }
      } else {
        lineIndent = indent;
        indent += 1;
      }
    }

    formattedLines.push(`${'    '.repeat(lineIndent)}${line}\u200B`);

    if (isForOpener || isWhileOpener || isRepeatOpener || isIfOpener) {
      indent += 1;
    } else if (isSelectOpener) {
      selectCaseOpenStack.push(false);
      indent += 1;
    }
  }

  return {
    text: formattedLines.join('\n'),
    isPseudocode: true,
  };
}

/**
 * Uses Gemini Flash Vision to transcribe Lasso-selected Greek handwritten strokes into clean
 * Greek text (preserving line breaks and accents) so it can be rendered in a Calligraphic font.
 */
export async function transcribeHandwrittenStrokesWithGemini(
  imageDataUrl: string,
  notebookTitle = ''
): Promise<string | null> {
  const apiKeys = getAllCandidateGeminiApiKeys();
  syncVisionQuotaWithActiveKeys(apiKeys);

  const compact = await downscaleImageDataUrlForVision(imageDataUrl);
  if (!compact) return null;

  const contextHint =
    notebookTitle && !/^(νέα\s+)?σημείωση\s*\d*$/i.test(notebookTitle.trim())
      ? ` (από σχολική σημείωση με θέμα "${notebookTitle}")`
      : '';

  const parts: any[] = [
    {
      text: `Διάβασε με απόλυτη ακρίβεια το ΕΛΛΗΝΙΚΟ ΧΕΙΡΟΓΡΑΦΟ κείμενο (ή αριθμούς/σύμβολα) που φαίνεται στην εικόνα${contextHint}. Διόρθωσε αυτόματα τυχόν ατελή γράμματα ή τόνους ώστε οι ελληνικές λέξεις να είναι ορθογραφικά σωστές και να βγάζουν νόημα, διατήρησε τις αλλαγές γραμμής (\\n) αν το κείμενο είναι γραμμένο σε πολλές σειρές, και επέστρεψε ΑΥΣΤΗΡΑ JSON της μορφής {"text": "..."} χωρίς κανένα άλλο σχόλιο.`,
    },
    {
      inlineData: {
        mimeType: compact.mimeType,
        data: compact.base64,
      },
    },
  ];

  const candidateModels = getPrioritizedVisionModels();

  const tryTranscribeWithModel = async (
    modelName: string,
    timeoutMs = 26000
  ): Promise<string | null> => {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const cleanName = modelName.replace(/^models\//, '');
      const { ok, rawText } = await fetchVisionCompletionRawText(
        cleanName,
        parts,
        apiKeys,
        ctrl.signal
      );
      if (!ok || !rawText) {
        if (cachedWorkingVisionModel === cleanName) cachedWorkingVisionModel = null;
        return null;
      }
      const parsed = safeParseVisionJson(rawText);
      const transcribed =
        typeof parsed?.text === 'string'
          ? parsed.text.trim()
          : Array.isArray(parsed)
          ? parsed.join(' ').trim()
          : '';
      if (transcribed.length > 0) {
        cachedWorkingVisionModel = cleanName;
        return transcribed;
      }
    } catch {
      if (cachedWorkingVisionModel === modelName.replace(/^models\//, '')) {
        cachedWorkingVisionModel = null;
      }
    } finally {
      window.clearTimeout(timer);
    }
    return null;
  };

  return runVisionWithStaggeredHedge(candidateModels, tryTranscribeWithModel, 1300, 26000);
}

/**
 * Uses Gemini Flash Vision to transcribe Lasso-selected handwritten or printed programming code
 * and Greek Γ' Λυκείου ΑΕΠΠ pseudocode (ΓΛΩΣΣΑ) with proper line breaks and 4-space indentation.
 */
export async function transcribeHandwrittenCodeWithGemini(
  imageDataUrl: string,
  notebookTitle = ''
): Promise<string | null> {
  const apiKeys = getAllCandidateGeminiApiKeys();
  syncVisionQuotaWithActiveKeys(apiKeys);

  const compact = await downscaleImageDataUrlForVision(imageDataUrl);
  if (!compact) return null;

  const contextHint =
    notebookTitle && !/^(νέα\s+)?σημείωση\s*\d*$/i.test(notebookTitle.trim())
      ? ` (από σχολική σημείωση με θέμα "${notebookTitle}")`
      : '';

  const parts: any[] = [
    {
      text: `Διάβασε με απόλυτη ακρίβεια τον ΧΕΙΡΟΓΡΑΦΟ ή τυπωμένο κώδικα / Ψευδογλώσσα Προγραμματισμού Γ' Λυκείου (ΑΕΠΠ / ΓΛΩΣΣΑ) που φαίνεται στην εικόνα${contextHint}.
1. Αναγνώρισε σωστά το βέλος εκχώρησης (←) π.χ. Σ ← 0 ή Σ ← Σ + Α[i, j], καθώς και τελεστές σύγκρισης (<=, >=, <>, =, <, >) και λογικούς τελεστές (ΚΑΙ, Ή, ΟΧΙ, mod, div).
2. Αν είναι Ψευδογλώσσα ΑΕΠΠ / ΓΛΩΣΣΑ, χρησιμοποίησε την επίσημη σύνταξη εντολών με κάτω παύλα όπου προβλέπεται: Για ... από ... μέχρι ... [με_βήμα ...], Τέλος_επανάληψης, Όσο ... επανάλαβε, Αρχή_επανάληψης, Μέχρις_ότου ..., Αν ... τότε, Αλλιώς_αν ... τότε, Αλλιώς, Τέλος_αν, Επίλεξε ..., Περίπτωση ..., Τέλος_επιλογών, Διάβασε, Εμφάνισε, Εκτύπωσε, Αλγόριθμος, Πρόγραμμα, Συνάρτηση, Διαδικασία, Τέλος_προγράμματος, Τέλος_συνάρτησης, Τέλος_διαδικασίας.
3. Τοποθέτησε κάθε εντολή σε ξεχωριστή γραμμή (\\n) και εφάρμοσε σωστές εσοχές (4 κενά ανά επίπεδο εμφώλευσης) για τα μπλοκ κώδικα (Για..Τέλος_επανάληψης, Όσο..Τέλος_επανάληψης, Αρχή_επανάληψης..Μέχρις_ότου, Αν/Αλλιώς_αν/Αλλιώς..Τέλος_αν, ή εσοχές Python/C/JavaScript/Java αν πρόκειται για άλλη γλώσσα).
Επέστρεψε ΑΥΣΤΗΡΑ JSON της μορφής {"text": "..."} χωρίς κανένα άλλο σχόλιο.`,
    },
    {
      inlineData: {
        mimeType: compact.mimeType,
        data: compact.base64,
      },
    },
  ];

  const candidateModels = getPrioritizedVisionModels();

  const tryTranscribeWithModel = async (
    modelName: string,
    timeoutMs = 26000
  ): Promise<string | null> => {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const cleanName = modelName.replace(/^models\//, '');
      const { ok, rawText } = await fetchVisionCompletionRawText(
        cleanName,
        parts,
        apiKeys,
        ctrl.signal
      );
      if (!ok || !rawText) {
        if (cachedWorkingVisionModel === cleanName) cachedWorkingVisionModel = null;
        return null;
      }
      const parsed = safeParseVisionJson(rawText);
      const transcribed =
        typeof parsed?.text === 'string'
          ? parsed.text.replace(/\r\n?/g, '\n').replace(/^\n+|\n+$/g, '').trimEnd()
          : Array.isArray(parsed)
          ? parsed.join('\n').replace(/\r\n?/g, '\n').replace(/^\n+|\n+$/g, '').trimEnd()
          : '';
      if (transcribed.length > 0) {
        cachedWorkingVisionModel = cleanName;
        return transcribed;
      }
    } catch {
      if (cachedWorkingVisionModel === modelName.replace(/^models\//, '')) {
        cachedWorkingVisionModel = null;
      }
    } finally {
      window.clearTimeout(timer);
    }
    return null;
  };

  return runVisionWithStaggeredHedge(candidateModels, tryTranscribeWithModel, 1300, 26000);
}

/**
 * Splits a single-line or multi-line LaTeX string into clean individual row strings
 * so each row can be rendered cleanly on its own line in KaTeX without broken `\[6pt]`
 * or `\begin{aligned}` escaping artifacts.
 */
/**
 * Ολιστική Ανάλυση Ολόκληρης της Εξίσωσης & Αλυσίδας Συνεπαγωγών (Whole-Equation & Step-by-Step Context Inference):
 * Εξετάζει τα προηγούμενα και τα επόμενα βήματα/σύμβολα μιας εξίσωσης (τόσο στο MathOCR όσο και στο Text2Math)
 * για να συμπεράνει και να διορθώσει δυσανάγνωστα ή γρήγορα γραμμένα σύμβολα, μεταβλητές, αριθμούς και μονάδες μέτρησης SI:
 * 1) Διατήρηση/συνέπεια της επιλυόμενης μεταβλητής στο αριστερό μέλος (LHS) κατά μήκος διαδοχικών βημάτων `→` / `⇒`
 *    (π.χ. `\sum F = m \cdot a \rightarrow a = \frac{\sum F}{m} \rightarrow a = \frac{10}{2} \rightarrow d = 5 m/2` => `a = 5\,\text{m/s}^2`).
 * 2) Αριθμητική επαλήθευση μεταξύ διαδοχικών βημάτων (π.χ. αν προηγείται `\frac{10}{2}` και στο επόμενο βήμα το `5` γράφτηκε σαν `S`, διορθώνεται σε `5`).
 * 3) Αυτόματη αναγνώριση & διόρθωση μονάδας μέτρησης SI στο τέλος αριθμητικού αποτελέσματος με βάση το φυσικό μέγεθος του αριστερού μέλους
 *    (`a` -> `\text{m/s}^2`, `u`/`v` -> `\text{m/s}`, `\omega` -> `\text{rad/s}`, `D`/`k` -> `\text{N/m}`, `F` -> `\text{N}`, κ.λπ.).
 * 4) Συμφραστική διόρθωση γνωστών εξισώσεων Φυσικής (Κύματα `2πt/T - 2πx/λ`, Φθίνουσα Ταλάντωση `A_0 e^{-\Lambda t} συν(\omega t)`, Φωτοηλεκτρικό `K_{max} = h\cdot f - \phi`).
 */
export function applyWholeEquationContextInferenceToLatexLine(rawLine: string): string {
  if (!rawLine || !rawLine.trim()) return rawLine;
  let line = rawLine;

  // A. Συμφραστική διόρθωση Εξίσωσης Αρμονικού Κύματος: αν υπάρχει `\frac{2\pi t}{T}` (ή `\frac{t}{T}`) και δίπλα `\frac{2\pi x}{7|A|l|1|r}`, ο 2ος παρονομαστής είναι `\lambda`!
  line = line.replace(
    /(\\frac\{\s*(?:2\s*\\pi\s*)?t\s*\}\{\s*T\s*\}\s*[-+]\s*\\frac\{\s*(?:2\s*\\pi\s*)?x\s*\}\{\s*)(?:7|A|X|l|1|r|\\eta)(\s*\})/g,
    '$1\\lambda$2'
  );
  // Και αντίστροφα: αν ο 2ος όρος είναι `\frac{2\pi x}{\lambda}` και ο 1ος παρονομαστής κάτω από το `2\pi t` διαβάστηκε ως `1`, `I`, `7`, `\tau`, `r`, είναι `T`!
  line = line.replace(
    /(\\frac\{\s*(?:2\s*\\pi\s*)?t\s*\}\{\s*)(?:1|I|7|\\tau|r)(\s*\}\s*[-+]\s*\\frac\{\s*(?:2\s*\\pi\s*)?x\s*\}\{\s*\\lambda\s*\})/g,
    '$1T$2'
  );

  // B. Συμφραστική διόρθωση Φθίνουσας Ταλάντωσης `x = A_0 e^{-\Lambda t} \sigma\upsilon\nu(\omega t)`:
  // Αν ακολουθεί `\sigma\upsilon\nu` ή `\eta\mu` μετά από `e^{...}` και ο εκθέτης έχει `-1 t`, `-A t`, `-l t`, `-I t`, είναι `-\Lambda t`!
  line = line.replace(
    /(e\^\{\s*-\s*)(?:1|A|l|I|\\lambda|\\Delta)(\s*(?:\\cdot\s*)?t\s*\}\s*(?:\\cdot\s*)?(?:\\sigma\\upsilon\\nu|\\eta\\mu|\\cos|\\sin))/g,
    '$1\\Lambda$2'
  );

  // C. Συμφραστική διόρθωση Φωτοηλεκτρικού Φαινομένου `K_{max} = h \cdot f - \phi`:
  if (/K_\{max\}\s*=/.test(line)) {
    line = line
      .replace(/(K_\{max\}\s*=\s*h\s*(?:\\cdot\s*)?)(?:t|l)(\s*-\s*(?:\\phi|\\varphi|W))/g, '$1f$2')
      .replace(/(K_\{max\}\s*=\s*h\s*(?:\\cdot\s*)?f\s*-\s*)(?:q|p|0)(?=\s*$|\s*\\Rightarrow|\s*\\rightarrow)/g, '$1\\phi');
  }

  // D. Ανάλυση Αλυσίδας Συνεπαγωγών (`\Rightarrow`, `\Leftrightarrow`, `\rightarrow`, `\longrightarrow`, `\implies`)
  const arrowSplitRegex = /(\s*(?:\\Rightarrow|\\Leftrightarrow|\\rightarrow|\\longrightarrow|\\implies)\s*)/;
  const parts = line.split(arrowSplitRegex);

  const normalizeAccelerationUnitOnStep = (stepStr: string): string =>
    stepStr
      .replace(
        /(=\s*[+-]?\d+(?:[.,]\d+)?)\s*(?:\\,?\s*)?(?:\\frac\{\s*(?:\\text\{)?m(?:\})?\s*\}\{\s*(?:\\text\{)?(?:s\^\{?2\}?|s_\{?2\}?|\|?2)(?:\})?\s*\}|\\text\{\s*m\s*\/\s*(?:s\^?2|s²|\|?2)\s*\}\s*(?:\^\{?2\}?)?|\bm\s*\/\s*(?:s\s*(?:\^\{?2\}?|_\s*\{?2\}?|²)|\|?2)\b)/gi,
        '$1\\,\\text{m/s}^{2}'
      );

  const normalizeVelocityUnitOnStep = (stepStr: string): string =>
    stepStr
      .replace(
        /(=\s*[+-]?\d+(?:[.,]\d+)?)\s*(?:\\,?\s*)?(?:\\frac\{\s*(?:\\text\{)?m(?:\})?\s*\}\{\s*(?:\\text\{)?(?:s|5)(?:\})?\s*\}|\\text\{\s*m\s*\/\s*(?:s|5)\s*\}|\bm\s*\/\s*(?:s|5)\b)(?!\s*\^)/gi,
        '$1\\,\\text{m/s}'
      );

  const normalizeOmegaUnitOnStep = (stepStr: string): string =>
    stepStr
      .replace(
        /(=\s*[+-]?\d+(?:[.,]\d+)?)\s*(?:\\,?\s*)?(?:\\frac\{\s*(?:\\text\{)?rad(?:\})?\s*\}\{\s*(?:\\text\{)?s(?:\})?\s*\}|\\text\{\s*rad\s*\/\s*s\s*\}|\brad\s*\/\s*s\b)(?!\s*\^)/gi,
        '$1\\,\\text{rad/s}'
      );

  const normalizeSpringConstantUnitOnStep = (stepStr: string): string =>
    stepStr
      .replace(
        /(=\s*[+-]?\d+(?:[.,]\d+)?)\s*(?:\\,?\s*)?(?:\\frac\{\s*(?:\\text\{)?N(?:\})?\s*\}\{\s*(?:\\text\{)?m(?:\})?\s*\}|\\text\{\s*N\s*\/\s*m\s*\}|\bN\s*\/\s*m\b)(?!\s*\^)/g,
        '$1\\,\\text{N/m}'
      );

  let activeSolvedVar = '';
  let prevNumericValue: number | null = null;

  for (let i = 0; i < parts.length; i += 2) {
    let step = parts[i].trim();
    if (!step) continue;

    // Αν το προηγούμενο βήμα ήταν ο 2ος Νόμος του Νεύτωνα `\sum F = m \cdot a` (ή `F = m \cdot a`)
    // και το τρέχον βήμα έχει `= \frac{\sum F}{m}` ή `= \frac{F}{m}`, η επιλυόμενη μεταβλητή είναι `a`!
    if (
      i >= 2 &&
      /(?:\\sum|\\Sigma)?\s*F\s*=\s*m\s*(?:\\cdot|\*)?\s*(?:a|\\alpha)\b/.test(parts[i - 2]) &&
      /=\s*\\frac\{\s*(?:\\sum|\\Sigma)?\s*F\s*\}\{\s*m\s*\}/.test(step)
    ) {
      step = step.replace(/^([a-zA-Zα-ωΑ-Ω\\]+)\s*=/, 'a =');
      activeSolvedVar = 'a';
    }

    const eqMatch = step.match(/^((?:\\sum\s*|\\Sigma\s*|\\Delta\s*|\\vec\{[^}]+\}|\\[a-zA-Z]+|[a-zA-Zα-ωΑ-Ω])(?:_\{?[^}=]+\}?)?)\s*=\s*(.+)$/);
    if (eqMatch) {
      let lhsVar = eqMatch[1].trim();
      let rhsExpr = eqMatch[2].trim();

      // Αν έχουμε ήδη ενεργή επιλυόμενη μεταβλητή `activeSolvedVar` από το προηγούμενο βήμα
      // και το δεξί μέλος του τρέχοντος βήματος είναι καθαρά αριθμητική αντικατάσταση / αποτέλεσμα με μονάδα
      // (δηλ. ξεκινάει με αριθμό ή αριθμητικό κλάσμα `\frac{10}{2}`), τότε το αριστερό μέλος ΠΡΕΠΕΙ να είναι το `activeSolvedVar`!
      const isNumericStepRhs =
        /^(?:[+-]?\s*\d+(?:[.,]\d+)?|\\frac\{\s*[+-]?\d+(?:[.,]\d+)?\s*\}\{\s*[+-]?\d+(?:[.,]\d+)?\s*\}|\\sqrt\{\s*\d+(?:[.,]\d+)?\s*\})/.test(
          rhsExpr
        );

      if (activeSolvedVar && isNumericStepRhs && lhsVar !== activeSolvedVar) {
        lhsVar = activeSolvedVar;
      } else {
        // Κανονικοποίηση `\alpha` -> `a` αν στο προηγούμενο βήμα υπήρχε `a`
        if (lhsVar === '\\alpha' && i >= 2 && /\ba\b/.test(parts[i - 2])) {
          lhsVar = 'a';
        }
        activeSolvedVar = lhsVar;
      }

      // Αριθμητική επαλήθευση από το προηγούμενο βήμα: αν το προηγούμενο βήμα είχε κλάσμα `\frac{N1}{N2}` (π.χ. `\frac{10}{2} = 5`)
      // και στο τρέχον βήμα το ψηφίο διαβάστηκε ως γράμμα (`S` αντί `5`, `Z` αντί `2`, `O` αντί `0`)
      if (prevNumericValue !== null && Number.isInteger(prevNumericValue)) {
        if (prevNumericValue === 5 && /^[Ss](?=\s|$|\\|\text|m)/.test(rhsExpr)) {
          rhsExpr = rhsExpr.replace(/^[Ss]/, '5');
        } else if (prevNumericValue === 2 && /^[Zz](?=\s|$|\\|\text|m)/.test(rhsExpr)) {
          rhsExpr = rhsExpr.replace(/^[Zz]/, '2');
        }
      }

      // Υπολογισμός αριθμητικής τιμής αν το τρέχον βήμα είναι απλό αριθμητικό κλάσμα `\frac{N1}{N2}`
      const fracNumMatch = rhsExpr.match(/^\\frac\{\s*([+-]?\d+(?:\.\d+)?)\s*\}\{\s*([+-]?\d+(?:\.\d+)?)\s*\}$/);
      if (fracNumMatch) {
        const n1 = parseFloat(fracNumMatch[1]);
        const n2 = parseFloat(fracNumMatch[2]);
        prevNumericValue = n2 !== 0 ? n1 / n2 : null;
      } else {
        prevNumericValue = null;
      }

      step = `${lhsVar} = ${rhsExpr}`;

      // Συμπέρασμα & διόρθωση μονάδας μέτρησης SI στο τέλος του βήματος ανάλογα με το `lhsVar`
      const cleanVarBase = lhsVar.replace(/^\\vec\{([^}]+)\}$/, '$1').replace(/_.*$/, '').trim();
      if (cleanVarBase === 'a' || cleanVarBase === '\\alpha') {
        step = normalizeAccelerationUnitOnStep(step);
      } else if (cleanVarBase === 'u' || cleanVarBase === 'v' || cleanVarBase === '\\upsilon') {
        step = normalizeVelocityUnitOnStep(step);
      } else if (cleanVarBase === '\\omega' || cleanVarBase === 'ω') {
        step = normalizeOmegaUnitOnStep(step);
      } else if (cleanVarBase === 'D' || cleanVarBase === 'k') {
        step = normalizeSpringConstantUnitOnStep(step);
      }
    }

    parts[i] = step;
  }

  return parts.join('');
}

export function splitAndCleanMathLatexLines(rawLatex: string): string[] {
  if (!rawLatex || !rawLatex.trim()) return [];
  const stripped = rawLatex
    .replace(/^\$\$+|\$\$+$/g, '')
    .replace(/^\\\[|\\\]$/g, '')
    .replace(/\\begin\{(aligned|align\*?|gathered|gather\*?|split)\}/gi, '\n')
    .replace(/\\end\{(aligned|align\*?|gathered|gather\*?|split)\}/gi, '\n')
    // Replace `\\[6pt]`, `\[6pt]`, or `[6pt]` with a clean newline break
    .replace(/\\*\[\s*\d+(?:\.\d+)?\s*(?:pt|px|em|ex|mm|cm)\s*\]/gi, '\n')
    // Collapse accidental double-escaped LaTeX commands (e.g. `\\cdot`, `\\eta`, `\\mu`, `\\omega`, `\\sigma`) into single backslash `\`
    // BEFORE treating `\\` as a LaTeX line break!
    .replace(
      /\\\\+(?=(?:cdot|times|frac|dfrac|tfrac|sqrt|vec|eta|mu|sigma|upsilon|nu|pi|omega|alpha|beta|gamma|delta|Delta|Lambda|lambda|theta|phi|varphi|Phi|rho|tau|kappa|epsilon|varepsilon|left|right|text|mathrm|operatorname|mathit|mathbf|max|min|sin|cos|tan|ln|log|exp|Rightarrow|Leftrightarrow|implies|le|ge|pm|ne|neq|div)\b)/g,
      '\\'
    )
    // Replace `\\` (LaTeX newline) or `\newline` / `\cr` with a clean newline break
    .replace(/\\\\+/g, '\n')
    .replace(/\\(?:newline|cr)\b/g, '\n');

  const rows = stripped
    .split(/\r?\n/)
    .map((line) => {
      let cleaned = line
        .replace(/\\*\[\s*\d+(?:\.\d+)?\s*(?:pt|px|em|ex|mm|cm)\s*\]/gi, '')
        .replace(/^\s*&\s*/, '')
        .replace(/\s*&\s*/g, ' ')
        // Normalize un-subscripted umax / Umax / amax / Fmax / xmax / Kmax -> _{max}
        .replace(/\b([uUvVaAxXFKE])\s*_?\s*\{?\s*m[aα]x\s*\}?(?![a-zA-Z])/g, '$1_{max}')
        .replace(/\b([uUvVaAxXFKE])\s*_?\s*\{?\s*m[iι]n\s*\}?(?![a-zA-Z])/g, '$1_{min}')
        // Repair misrecognized `m/s` or `\mu` right before `(` (e.g. `10 ημ(2πt)` misread as `10 \frac{m}{s} \cdot (2\pi t)` or `10 \, \mu(2\pi t)`)
        .replace(
          /(?:\\,?\s*)?(?:\\frac\{m\}\{s\}|\\text\{\s*m\/s\s*\}|\bm\s*\/\s*s\b|(?<!\\eta)\\mu)\s*(?:\\cdot\s*|\*\s*)?(?=\()/g,
          '\\eta\\mu'
        )
        // Normalize handwritten Greek συν / ημ variations in LaTeX
        .replace(/\\text\{\s*συν\s*\}|(?<!\\)συν|(?:6|\\sigma\s*)[uυv][vν](?=\s*[\(\\])/g, '\\sigma\\upsilon\\nu')
        .replace(/\\text\{\s*ημ\s*\}|(?<!\\)ημ/g, '\\eta\\mu')
        // Handwritten Greek `π` (with a longer right leg) inside trig arguments, phases, or 2π formulas is often misread as `\eta`:
        // e.g. `(5\pi t + \eta)` -> `(5\pi t + \pi)`, `\frac{\eta}{2}` -> `\frac{\pi}{2}`, `5\eta t` -> `5\pi t`, `\phi_0 = \eta` -> `\phi_0 = \pi`
        .replace(/([+-]\s*\d*\s*)(?:\\eta|η)(?!\s*(?:\\mu|μ))(?=\s*(?:\\right)?[\)\/])/g, '$1\\pi')
        .replace(/\\frac\{\s*(\d*)\s*(?:\\eta|η)\s*\}\{\s*(\d+|T|\\omega)\s*\}/g, '\\frac{$1\\pi}{$2}')
        .replace(/(\b\d+\s*)(?:\\eta|η)(?!\s*(?:\\mu|μ))(?=\s*(?:t|f|R|r|\\sqrt|\\cdot|\)|\\right\)|$))/g, '$1\\pi')
        .replace(/((?:\\phi|\\varphi|\\theta)(?:_\{?0\}?)?\s*=\s*[+-]?\s*\d*\s*)(?:\\eta|η)(?!\s*(?:\\mu|μ))/g, '$1\\pi')
        .trim();
      // If LHS is lowercase velocity `u = ...` (or `u(t) = ...`), ensure velocity amplitude is lowercase `u_{max}` (NOT uppercase `U_{max}`)
      if (/(?:^|\\Rightarrow|\\Leftrightarrow)\s*(?:\\vec\{u\}|u(?:\s*\(\s*t\s*\))?)\s*=/.test(cleaned)) {
        cleaned = cleaned.replace(/\bU_\{max\}/g, 'u_{max}').replace(/\bU_\{min\}/g, 'u_{min}');
      }
      // Ολιστική Ανάλυση Ολόκληρης της Εξίσωσης & Αλυσίδας Συνεπαγωγών (προηγούμενα ↔ επόμενα βήματα)
      cleaned = applyWholeEquationContextInferenceToLatexLine(cleaned);
      return cleaned;
    })
    .filter((line) => line.length > 0);

  // Guard against any hallucinated 2nd line that is just a truncated prefix of line 1 (e.g. "u = 1" below "u = 10\eta\mu(2\pi t)")
  if (rows.length >= 2) {
    const firstNoSpace = rows[0].replace(/\s+/g, '');
    return rows.filter((r, idx) => {
      if (idx === 0) return true;
      const curNoSpace = r.replace(/\s+/g, '');
      if (
        curNoSpace.length <= 6 &&
        firstNoSpace.length > curNoSpace.length + 3 &&
        firstNoSpace.startsWith(curNoSpace)
      ) {
        return false;
      }
      return true;
    });
  }
  return rows;
}

/**
 * MathOCR via Gemini Flash Vision:
 * Reads Lasso-selected handwritten Physics / Mathematics / Chemistry equations and derivations
 * (simple & compound fractions, implication arrows \Rightarrow, equals =, multiplication \cdot,
 * deltas \Delta, subscripts/superscripts, roots, circled numbers, and units of measurement like s, m/s, kg, N)
 * and returns KaTeX-ready LaTeX + plain text fallback.
 */
export async function transcribeHandwrittenMathWithGemini(
  imageDataUrl: string,
  notebookTitle = ''
): Promise<{ latex: string; plainText: string } | null> {
  const apiKeys = getAllCandidateGeminiApiKeys();
  syncVisionQuotaWithActiveKeys(apiKeys);

  const compact = await downscaleImageDataUrlForVision(imageDataUrl);
  if (!compact) return null;

  const contextHint =
    notebookTitle && !/^(νέα\s+)?σημείωση\s*\d*$/i.test(notebookTitle.trim())
      ? ` (από σχολική σημείωση με θέμα "${notebookTitle}")`
      : '';

  const parts: any[] = [
    {
      text: `Είσαι εξειδικευμένο σύστημα MathOCR για ελληνικές σημειώσεις Φυσικής, Μαθηματικών και Χημείας${contextHint}.
Διάβασε με απόλυτη ακρίβεια τις χειρόγραφες εξισώσεις, κλάσματα, συνεπαγωγές, σύμβολα και μονάδες μέτρησης που φαίνονται στην εικόνα και μετάτρεψέ τα σε έγκυρο κώδικα KaTeX LaTeX:
1. Απλά & σύνθετα κλάσματα: χρησιμοποίησε \\frac{αριθμητής}{παρονομαστής} (π.χ. \\frac{\\Delta x}{\\Delta t}, \\frac{5}{1}, \\frac{20}{\\Delta t}, \\frac{20}{5}).
2. Συνεπαγωγές & βέλη: χρησιμοποίησε \\Rightarrow (για συνεπάγεται), \\Leftrightarrow (ισοδύναμα), \\rightarrow.
3. Πολλαπλασιασμός & σύμβολα: χρησιμοποίησε \\cdot για την τελεία πολλαπλασιασμού (π.χ. 5 \\cdot \\Delta t = 20), \\Delta για το Δέλτα (π.χ. \\Delta x, \\Delta t), δείκτες/εκθέτες (x_1, v_0, t^2), ρίζες (\\sqrt{...}), διανύσματα (\\vec{F}, \\vec{u}, \\vec{a}).
4. ΚΡΙΣΙΜΟ — Ελληνικές τριγωνομετρικές συναρτήσεις ("συν" & "ημ") vs αγγλικό "sin" ή μονάδες: Στις ελληνικές σημειώσεις Φυσικής/Μαθηματικών το συνημίτονο γράφεται ελληνικά ως "συν" (τρία γράμματα σ-υ-ν, όπου στο χειρόγραφο το σ μοιάζει με 6 ή c και το υν με uv, π.χ. συν(ωt)) και το ημίτονο ως "ημ" (δύο ελληνικά γράμματα η-μ, π.χ. 10 ημ(2πt), A ημ(ωt)). ΜΗΝ μπερδεύεις ΠΟΤΕ το χειρόγραφο ελληνικό "ημ" πριν από παρένθεση (π.χ. u = 10 ημ(2πt)) με μονάδα μέτρησης m/s ή με σκέτο \\mu! Και ΜΗΝ μπερδεύεις ΠΟΤΕ το χειρόγραφο ελληνικό "συν" (που μοιάζει με 6uv) με το αγγλικό "sin"! Όταν βλέπεις ελληνικό "συν", γράψε ΠΑΝΤΑ \\sigma\\upsilon\\nu (π.χ. u = u_{max}\\sigma\\upsilon\\nu(\\omega t)), και όταν βλέπεις ελληνικό "ημ", γράψε ΠΑΝΤΑ \\eta\\mu (π.χ. u = 10\\eta\\mu(2\\pi t), x = A\\eta\\mu(\\omega t)).
5. ΚΡΙΣΙΜΟ — Ταχύτητα u και πλάτος u_{max} (πεζό u, ΟΧΙ κεφαλαίο U) & δείκτες max/min: Στις εξισώσεις ταχύτητας ταλάντωσης (π.χ. u = u_{max}\\sigma\\upsilon\\nu(\\omega t) ή u = -u_{max}\\eta\\mu(\\omega t)), το u είναι ΠΑΝΤΑ πεζό "u" (ταχύτητα) τόσο στο αριστερό μέλος όσο και στο πλάτος u_{max} (ΠΟΤΕ κεφαλαίο U, γιατί το U είναι δυναμική ενέργεια!). Επίσης τα max και min γράφονται ΠΑΝΤΑ ως δείκτης σε αγκύλες _{max} και _{min} (π.χ. u_{max}, a_{max}, F_{max}, x_{max}, K_{max}, U_{max}), ΠΟΤΕ κολλητά (όχι Umax ή umax).
5β. ΚΡΙΣΙΜΟ — Χειρόγραφο ελληνικό "π" (\\pi) vs "η" (\\eta) μέσα σε φάση τριγωνομετρικής συνάρτησης: Στο ελληνικό χειρόγραφο το γράμμα π (\\pi) γράφεται συχνά με τη δεξιά κάθετη γραμμή λίγο πιο μακριά προς τα κάτω (σαν Π/π), οπότε μοιάζει οπτικά με "η". Μέσα στις παρενθέσεις ημιτόνου/συνημιτόνου (π.χ. (\\omega t + \\phi_0), (5\\pi t + \\pi), (2\\pi t - \\frac{\\pi}{2})) η γωνία/αρχική φάση και ο συντελεστής του t είναι ΠΑΝΤΑ \\pi (π.χ. 5\\pi t + \\pi), ΠΟΤΕ \\eta!
5γ. ΚΡΙΣΙΜΟ — Εξισώσεις Βιβλιοθήκης Φυσικής Λυκείου (Κύματα, Φωτοηλεκτρικό, Ταλαντώσεις, Ηλεκτρομαγνητισμός, Αέρια):
   - Στις εξισώσεις κυμάτων όπως y = A\\eta\\mu\\left(\\frac{2\\pi t}{T} - \\frac{2\\pi x}{\\lambda}\\right) ή u_y = u_{max}\\sigma\\upsilon\\nu\\left(\\frac{2\\pi t}{T} - \\frac{2\\pi x}{\\lambda}\\right) ή y = 2A\\sigma\\upsilon\\nu\\left(\\frac{2\\pi x}{\\lambda}\\right)\\eta\\mu\\left(\\frac{2\\pi t}{T}\\right), πρόσεξε το χειρόγραφο "ημ" μετά το A (όπου το η μοιάζει με n ή u και η κατακόρυφη γραμμή του μ είναι πολύ μακριά σαν | ή k ή p, π.χ. μοιάζει με "An|r(" ή "Ank(") — γράψε ΠΑΝΤΑ A\\eta\\mu! Επίσης ο παρονομαστής κάτω από το 2\\pi x είναι ΠΑΝΤΑ \\lambda (μήκος κύματος λ, ΠΟΤΕ ο αριθμός 7 ή A!) και κάτω από το 2\\pi t είναι ΠΑΝΤΑ T (περίοδος).
   - Στο φωτοηλεκτρικό φαινόμενο K_{max} = h\\cdot f - \\phi ή K_{max} = h\\cdot f - W_{\\text{εξ}} ή eV_0 = h\\cdot f - \\phi: το h είναι η σταθερά Planck, το f η συχνότητα και το \\phi (ή W_{\\text{εξ}}) το έργο εξαγωγής.
   - Στις ενέργειες ταλάντωσης K = \\frac{1}{2}m u_{max}^2 \\sigma\\upsilon\\nu^2(\\omega t) και U = \\frac{1}{2}D A^2 \\eta\\mu^2(\\omega t): πρόσεξε το τετράγωνο στο u_{max}^2 και στο \\sigma\\upsilon\\nu^2(\\omega t) / \\eta\\mu^2(\\omega t).
5δ. ΚΡΙΣΙΜΟ — ΟΛΙΣΤΙΚΗ ΑΝΑΛΥΣΗ ΟΛΟΚΛΗΡΗΣ ΤΗΣ ΕΞΙΣΩΣΗΣ & ΑΛΥΣΙΔΑΣ ΣΥΝΕΠΑΓΩΓΩΝ (ΠΡΟΗΓΟΥΜΕΝΑ ↔ ΕΠΟΜΕΝΑ ΒΗΜΑΤΑ):
   - Πριν αποφασίσεις για οποιοδήποτε δυσανάγνωστο ή γρήγορα γραμμένο σύμβολο, διάβασε ΟΛΟΚΛΗΡΗ την εξίσωση ή την αλυσίδα συνεπαγωγών (\\rightarrow / \\Rightarrow) από την αρχή μέχρι το τέλος και αντίστροφα:
   - (α) Συνέπεια Επιλυόμενης Μεταβλητής (Αριστερό Μέλος "="): Σε διαδοχικά βήματα επίλυσης (π.χ. \\sum F = m\\cdot a \\rightarrow a = \\frac{\\sum F}{m} \\rightarrow a = \\frac{10}{2} \\rightarrow a = 5\\,\\text{m/s}^2), το φυσικό μέγεθος στο αριστερό μέλος (a = ...) παραμένει ΤΟ ΙΔΙΟ σε όλα τα βήματα αντικατάστασης! Αν στο τελευταίο βήμα το "a" γράφτηκε βιαστικά και μοιάζει με "d", "o", "q" ή "\\alpha", κράτησε το ίδιο ακριβώς σύμβολο ("a") με τα προηγούμενα βήματα!
   - (β) Αριθμητική Επαλήθευση από το Προηγούμενο Βήμα: Αν ένα βήμα περιέχει αριθμητική πράξη/κλάσμα (π.χ. a = \\frac{10}{2} ή \\Delta t = \\frac{20}{5}) και στο επόμενο βήμα γράφεται το αποτέλεσμα (a = 5 ή \\Delta t = 4), χρησιμοποίησε το μαθηματικό αποτέλεσμα της πράξης (10/2 = 5, 20/5 = 4) για να αναγνωρίσεις με 100% σιγουριά τυχόν βιαστικά γραμμένο αριθμό!
   - (γ) Συμπέρασμα Μονάδας Μέτρησης SI από το Φυσικό Μέγεθος: Αν στο τέλος ενός αριθμητικού υπολογισμού υπάρχει βιαστικά γραμμένη μονάδα μέτρησης (π.χ. μετά το a = 5 φαίνεται κάτι σαν "m/|2" ή "m/s2"), συμπεραίνεις τη σωστή μονάδα SI από το φυσικό μέγεθος του αριστερού μέλους: επιτάχυνση a -> \\text{m/s}^2, ταχύτητα u/v -> \\text{m/s}, γωνιακή συχνότητα \\omega -> \\text{rad/s}, δύναμη F/\\sum F -> \\text{N}, ενέργεια/έργο K/U/E/W -> \\text{J}, ισχύς P -> \\text{W}, συχνότητα f -> \\text{Hz}, χρόνος/περίοδος t/T -> \\text{s}, μήκος/πλάτος/μήκος κύματος x/A/\\lambda -> \\text{m}, μάζα m -> \\text{kg}, σταθερά D/k -> \\text{N/m}.
6. Κυκλωμένοι αριθμοί ασκήσεων (αν υπάρχουν στην αρχή, π.χ. ①, ②, ③): γράψε τους ως \\text{①}\\; ή \\text{②}\\; ή \\text{③}\\;.
7. Μονάδες μέτρησης & ελληνικές λέξεις: αν στο τέλος μιας αριθμητικής τιμής (όχι πριν από παρένθεση τριγωνομετρικής συνάρτησης!) υπάρχει μονάδα μέτρησης, βάλε την σε \\text{ ... } με ένα μικρό κενό πριν (π.χ. 4\\,\\text{s}, 5\\,\\text{kg}, 25\\,\\text{N}). Αν υπάρχουν ελληνικές λέξεις, βάλε τες μέσα σε \\text{...}.
8. Αριθμός γραμμών (σειρών): Αν στην εικόνα υπάρχει ΜΟΝΟ ΜΙΑ γραμμή εξίσωσης, ο πίνακας "lines" ΠΡΕΠΕΙ να έχει ΑΥΣΤΗΡΑ 1 στοιχείο (και το "latex" 1 γραμμή χωρίς "\\n")! Αγνόησε τυχόν μεμονωμένες τελείες ή μικρά σημαδάκια πάνω/κάτω από την εξίσωση και ΜΗΝ επινοείς ΠΟΤΕ δεύτερη γραμμή (όπως "u = 1"). Μόνο αν υπάρχουν πραγματικά 2 ή περισσότερες ολόκληρες σειρές εξισώσεων (η μία κάτω από την άλλη), βάλε κάθε σειρά ως ξεχωριστό στοιχείο στον πίνακα "lines". ΜΗΝ χρησιμοποιείς ΠΟΤΕ \\[6pt], \\\\[6pt] ή \\begin{aligned}.
9. ΜΗΝ βάζεις εξωτερικά σύμβολα $$ ή \\[ \\] γύρω από το latex string.
Επέστρεψε ΑΥΣΤΗΡΑ JSON της μορφής:
{"lines": ["..."], "latex": "...", "plainText": "..."}
χωρίς κανένα άλλο σχόλιο.`,
    },
    {
      inlineData: {
        mimeType: compact.mimeType,
        data: compact.base64,
      },
    },
  ];

  const candidateModels = getPrioritizedVisionModels();

  const tryMathWithModel = async (
    modelName: string,
    timeoutMs = 26000
  ): Promise<{ latex: string; plainText: string } | null> => {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const cleanName = modelName.replace(/^models\//, '');
      const { ok, rawText } = await fetchVisionCompletionRawText(
        cleanName,
        parts,
        apiKeys,
        ctrl.signal
      );
      if (!ok || !rawText) {
        if (cachedWorkingVisionModel === cleanName) cachedWorkingVisionModel = null;
        return null;
      }
      const parsed = safeParseVisionJson(rawText);
      const fromLines = Array.isArray(parsed?.lines)
        ? parsed.lines
            .map((l: any) => (typeof l === 'string' ? l.trim() : ''))
            .filter((l: string) => l.length > 0)
            .join('\n')
        : '';
      const rawLatex =
        fromLines ||
        (typeof parsed?.latex === 'string'
          ? parsed.latex.trim()
          : typeof parsed?.text === 'string'
          ? parsed.text.trim()
          : '');
      const cleanedRows = splitAndCleanMathLatexLines(rawLatex);
      const cleanLatex = cleanedRows.join('\n').trim();
      const plainText = cleanLatex
        .replace(/\\sigma\\upsilon\\nu/g, 'συν')
        .replace(/\\eta\\mu/g, 'ημ')
        .replace(/\\omega/g, 'ω')
        .replace(/\\pi/g, 'π')
        .replace(/\\Delta\s*/g, 'Δ')
        .replace(/\\cdot/g, '·');
      if (cleanLatex.length > 0) {
        cachedWorkingVisionModel = cleanName;
        return { latex: cleanLatex, plainText };
      }
    } catch {
      if (cachedWorkingVisionModel === modelName.replace(/^models\//, '')) {
        cachedWorkingVisionModel = null;
      }
    } finally {
      window.clearTimeout(timer);
    }
    return null;
  };

  return runVisionWithStaggeredHedge(candidateModels, tryMathWithModel, 1300, 26000);
}

/**
 * Transcribes handwritten Chemical Reactions / Equations (ChemOCR) using Gemini Vision
 * (e.g. "C + O2 -> CO2", "2H2 + O2 -> 2H2O", "Na + Cl -> NaCl") and normalizes 0 -> O in O2/CO2/H2O.
 */
export interface AiChemistryOcrResponse {
  rawEquation: string;
  formattedText: string;
  correctedEquation?: string;
  explanationNotes?: string[];
}

/**
 * Transcribes handwritten Chemical Reactions / Equations (ChemOCR) using Gemini Vision
 * AND performs full AI Chemical Analysis & Stoichiometric Balancing across General, Inorganic,
 * Redox (Οξειδοαναγωγή), Acid-Base, and Organic Chemistry (Οργανική Χημεία).
 */
export async function transcribeHandwrittenChemistryWithGemini(
  imageDataUrl: string,
  notebookTitle = ''
): Promise<AiChemistryOcrResponse | null> {
  const apiKeys = getAllCandidateGeminiApiKeys();
  syncVisionQuotaWithActiveKeys(apiKeys);

  const compact = await downscaleImageDataUrlForVision(imageDataUrl);
  if (!compact) return null;

  const contextHint =
    notebookTitle && !/^(νέα\s+)?σημείωση\s*\d*$/i.test(notebookTitle.trim())
      ? ` (από σχολική σημείωση με θέμα "${notebookTitle}")`
      : '';

  const parts: any[] = [
    {
      text: `Είσαι κορυφαίος Καθηγητής Χημείας (Ανόργανη, Οργανική Χημεία, Οξειδοαναγωγή, Ιοντικές & Στοιχειομετρικές Αντιδράσεις) και εξειδικευμένο σύστημα ChemOCR${contextHint}.
Διάβασε με απόλυτη ακρίβεια τη χειρόγραφη χημική αντίδραση ή χημικό τύπο στην εικόνα και επέστρεψε τόσο την ακριβή χειρόγραφη μορφή όσο και την πλήρως ισοσταθμισμένη/διορθωμένη χημική εξίσωση:

1. ΑΚΡΙΒΗΣ ΑΝΑΓΝΩΣΗ ΧΕΙΡΟΓΡΑΦΟΥ ("rawEquation"):
   - Διάβασε ΟΛΟΚΛΗΡΗ την εξίσωση (αριστερά και δεξιά του βέλους "->") με βάση την Αρχή Διατήρησης των Στοιχείων!
   - Διόρθωσε μόνο οπτικές παρανοήσεις γραφής (π.χ. "0" -> "O", "C1"/"CI" -> "Cl", "B r" -> "Br", "H20" -> "H2O").
   - Στο "rawEquation" κατέγραψε ΑΚΡΙΒΩΣ ό,τι έγραψε ο μαθητής (π.χ. "Br + H2O -> BrO3 + H" ή "H2 + O2 -> H2O" ή "CH3CH2OH + O2 -> CO2 + H2O"), ΧΩΡΙΣ να προσθέσεις στο "rawEquation" συντελεστές ή δείκτες που παρέλειψε ο μαθητής!

2. ΠΛΗΡΗΣ ΧΗΜΙΚΗ ΔΙΟΡΘΩΣΗ & ΙΣΟΣΤΑΘΜΙΣΗ ("correctedEquation"):
   - Αναγνώρισε την πραγματική χημική αντίδραση που ήθελε να γράψει ο μαθητής — είτε είναι Ανόργανη, είτε Οξειδοαναγωγή (Redox, δυσαναλογοποίηση κ.λπ.), είτε Οργανική Χημεία (καύση, προσθήκη, υποκατάσταση, οξείδωση, εστεροποίηση κ.λπ.), είτε Οξέων-Βάσεων-Αλάτων!
   - Συμπλήρωσε τυχόν ελλείποντες δείκτες διατομικών στοιχείων (H₂, O₂, N₂, F₂, Cl₂, Br₂, I₂), ολοκλήρωσε ημιτελείς χημικούς τύπους (π.χ. αν ο μαθητής έγραψε "Br + H2O -> BrO3 + H", η σωστή ισοσταθμισμένη αντίδραση είναι "3Br₂ + 3H₂O → HBrO₃ + 5HBr"· αν έγραψε "C2H4 + Br -> C2H4Br", είναι "C₂H₄ + Br₂ → C₂H₄Br₂"· αν έγραψε "CH4 + O2 -> CO2 + H2O", είναι "CH₄ + 2O₂ → CO₂ + 2H₂O") και ισοστάθμισε όλους τους στοιχειομετρικούς συντελεστές!
   - ΠΟΤΕ μην αλλάζεις μια αντίδραση σε άσχετη αντίδραση (π.χ. ΠΟΤΕ μην μετατρέπεις αντίδραση με Br, Cl, S, N, Fe ή οργανική ένωση σε απλό "2H₂ + O₂ → 2H₂O")! Κράτα ΠΑΝΤΑ τα χημικά στοιχεία που έγραψε ο μαθητής.
   - Στο "correctedEquation" και στο "formattedText" χρησιμοποίησε Unicode δείκτες (₀₁₂₃₄₅₆₇₈₉), εκθέτες ιόντων αν υπάρχουν (⁺, ⁻, ²⁺, ²⁻) και το βέλος " → " (με κενά γύρω από τα " + " και " → ").
   - Αν η εικόνα περιέχει μόνο μία μεμονωμένη ένωση (χωρίς "+" και χωρίς βέλος αντίδρασης), επέστρεψε απλώς τον σωστό χημικό τύπο της ένωσης.

3. ΕΠΕΞΗΓΗΣΕΙΣ ΔΙΟΡΘΩΣΕΩΝ ("explanationNotes"):
   - Δώσε 1 έως 3 σύντομες, παιδαγωγικές επεξηγήσεις στα Ελληνικά για τους δείκτες/συντελεστές που συμπληρώθηκαν (π.χ. ["Οξειδοαναγωγή (δυσαναλογοποίηση Βρωμίου): 3Br₂ + 3H₂O → HBrO₃ + 5HBr", "Το Βρώμιο είναι διατομικό μόριο (Br₂)"]).

Επέστρεψε ΑΥΣΤΗΡΑ JSON της μορφής:
{"rawEquation": "Br + H2O -> BrO3 + H", "formattedText": "Br + H₂O → BrO₃ + H", "correctedEquation": "3Br₂ + 3H₂O → HBrO₃ + 5HBr", "explanationNotes": ["Οξειδοαναγωγή (δυσαναλογοποίηση Br₂ σε νερό): 3Br₂ + 3H₂O → HBrO₃ + 5HBr", "Το Βρώμιο είναι διατομικό μόριο (Br₂)"]}
χωρίς κανένα άλλο σχόλιο.`,
    },
    {
      inlineData: {
        mimeType: compact.mimeType,
        data: compact.base64,
      },
    },
  ];

  const candidateModels = getPrioritizedVisionModels();

  const tryChemWithModel = async (
    modelName: string,
    timeoutMs = 24000
  ): Promise<AiChemistryOcrResponse | null> => {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const cleanName = modelName.replace(/^models\//, '');
      const { ok, rawText } = await fetchVisionCompletionRawText(
        cleanName,
        parts,
        apiKeys,
        ctrl.signal
      );
      if (!ok || !rawText) {
        if (cachedWorkingVisionModel === cleanName) cachedWorkingVisionModel = null;
        return null;
      }
      const parsed = safeParseVisionJson(rawText);
      const rawEq = (
        typeof parsed?.rawEquation === 'string'
          ? parsed.rawEquation
          : typeof parsed?.formattedText === 'string'
          ? parsed.formattedText
          : typeof parsed?.text === 'string'
          ? parsed.text
          : ''
      )
        .trim()
        .replace(/C02/gi, 'CO2')
        .replace(/H20/gi, 'H2O')
        .replace(/\b02\b/g, 'O2');
      const fmtTxt = (
        typeof parsed?.formattedText === 'string' && parsed.formattedText.trim()
          ? parsed.formattedText.trim()
          : rawEq
      )
        .replace(/C02/gi, 'CO₂')
        .replace(/H20/gi, 'H₂O')
        .replace(/\b02\b/g, 'O₂');
      const corrEq = (
        typeof parsed?.correctedEquation === 'string' && parsed.correctedEquation.trim()
          ? parsed.correctedEquation.trim()
          : ''
      )
        .replace(/C02/gi, 'CO₂')
        .replace(/H20/gi, 'H₂O')
        .replace(/\b02\b/g, 'O₂');
      const notes = Array.isArray(parsed?.explanationNotes)
        ? parsed.explanationNotes.filter((n: any) => typeof n === 'string' && n.trim()).map((n: string) => n.trim())
        : [];
      if (rawEq.length > 0) {
        cachedWorkingVisionModel = cleanName;
        return {
          rawEquation: rawEq,
          formattedText: fmtTxt,
          correctedEquation: corrEq || undefined,
          explanationNotes: notes.length > 0 ? notes : undefined,
        };
      }
    } catch {
      if (cachedWorkingVisionModel === modelName.replace(/^models\//, '')) {
        cachedWorkingVisionModel = null;
      }
    } finally {
      window.clearTimeout(timer);
    }
    return null;
  };

  return runVisionWithStaggeredHedge(candidateModels, tryChemWithModel, 1300, 24000);
}

/**
 * Analyzes & balances a typed chemical reaction (Inorganic, Redox, Organic, Acid-Base) using Gemini AI.
 */
export async function analyzeTypedChemistryWithGemini(
  rawUserReaction: string
): Promise<AiChemistryOcrResponse | null> {
  if (!rawUserReaction.trim()) return null;
  const apiKeys = getAllCandidateGeminiApiKeys();
  syncVisionQuotaWithActiveKeys(apiKeys);

  const parts: any[] = [
    {
      text: `Είσαι κορυφαίος Καθηγητής Χημείας (Ανόργανη, Οργανική Χημεία, Οξειδοαναγωγή, Ιοντικές & Στοιχειομετρικές Αντιδράσεις).
Ο μαθητής έγραψε την εξής χημική εξίσωση:
"${rawUserReaction.trim()}"

Συμπλήρωσε τυχόν ελλείποντες δείκτες (π.χ. διατομικά στοιχεία H₂, O₂, N₂, Cl₂, Br₂, I₂ ή ημιτελείς ενώσεις όπως "Br + H2O -> BrO3 + H" → "3Br₂ + 3H₂O → HBrO₃ + 5HBr") και ισοστάθμισε πλήρως τους συντελεστές της αντίδρασης (Ανόργανη, Οξειδοαναγωγή, Οργανική Χημεία, Οξέα-Βάσεις), κρατώντας τα χημικά στοιχεία που έγραψε ο μαθητής.
Χρησιμοποίησε Unicode δείκτες (₀₁₂₃₄₅₆₇₈₉) και το βέλος " → ".
Επέστρεψε ΑΥΣΤΗΡΑ JSON της μορφής:
{"rawEquation": "${rawUserReaction.trim().replace(/"/g, '\\"')}", "formattedText": "...", "correctedEquation": "...", "explanationNotes": ["..."]}
χωρίς κανένα άλλο σχόλιο.`,
    },
  ];

  const candidateModels = getPrioritizedVisionModels();
  const tryWithModel = async (
    modelName: string,
    timeoutMs = 15000
  ): Promise<AiChemistryOcrResponse | null> => {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const cleanName = modelName.replace(/^models\//, '');
      const { ok, rawText } = await fetchVisionCompletionRawText(cleanName, parts, apiKeys, ctrl.signal);
      if (!ok || !rawText) return null;
      const parsed = safeParseVisionJson(rawText);
      const corrEq = typeof parsed?.correctedEquation === 'string' ? parsed.correctedEquation.trim() : '';
      if (!corrEq) return null;
      const notes = Array.isArray(parsed?.explanationNotes)
        ? parsed.explanationNotes.filter((n: any) => typeof n === 'string' && n.trim())
        : [];
      return {
        rawEquation: rawUserReaction.trim(),
        formattedText: typeof parsed?.formattedText === 'string' ? parsed.formattedText.trim() : rawUserReaction.trim(),
        correctedEquation: corrEq,
        explanationNotes: notes,
      };
    } catch {
      return null;
    } finally {
      window.clearTimeout(timer);
    }
  };

  return runVisionWithStaggeredHedge(candidateModels, tryWithModel, 1200, 15000);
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

// ============================================================================
// ============================================================================
// CIRCUIT TERMINALS, AUTO-SPLIT WIRE ROUTING, 1-CLICK CONVERSION & SIMULATION
// (Extracted to src/simulations/modules/circuits/circuitEngine.ts)
// ============================================================================
import { pointToSegmentDist } from "../simulations/modules/circuits/circuitEngine";
export * from "../simulations/modules/circuits/circuitEngine";
/**
 * Converts plain-text mathematical expressions typed in a Text Box (without requiring LaTeX syntax)
 * into clean KaTeX LaTeX so `(x^2)/9 + y^3 = 1/8` renders as `\frac{x^{2}}{9} + y^{3} = \frac{1}{8}`,
 * while preserving the user's original plain text for inline editing.
 */
export function convertPlainTextToMathLatex(rawText: string): string {
  if (!rawText || !rawText.trim()) return '';

  const isAtomChar = (ch: string) => /[a-zA-Zα-ωΑ-Ω0-9.^_]/.test(ch);

  const convertSingleExpr = (input: string, depth = 0): string => {
    if (!input || depth > 12) return input;
    let s = input
      .replace(/[−–—]/g, '-')
      .replace(/²/g, '^2')
      .replace(/³/g, '^3')
      .replace(/⁴/g, '^4');

    // 0A. Protect trailing SI units with `/` after numbers at the end of an equation step (`= 5 m/s^2`, `= 5 m/s2`, `= 5 m/2`, `= 10 m/s`, `= 2 rad/s`, `= 100 N/m`)
    // BEFORE subscript auto-numbering (`s2` -> `s_2`) and BEFORE `/` fraction conversion!
    if (depth === 0) {
      s = s
        .replace(
          /(\d+(?:[.,]\d+)?)\s*m\s*\/\s*(?:s\s*\^?\s*2|s²|\|?2)(?=\s*(?:$|->|=>|⇒|<=>|⇔|[,;)]))/gi,
          '$1 \uE001'
        )
        .replace(
          /(\d+(?:[.,]\d+)?)\s*m\s*\/\s*s(?![\^²20-9a-zA-Zα-ωΑ-Ω])(?=\s*(?:$|->|=>|⇒|<=>|⇔|[,;)]))/gi,
          '$1 \uE002'
        )
        .replace(
          /(\d+(?:[.,]\d+)?)\s*km\s*\/\s*h(?=\s*(?:$|->|=>|⇒|<=>|⇔|[,;)]))/gi,
          '$1 \uE003'
        )
        .replace(
          /(\d+(?:[.,]\d+)?)\s*rad\s*\/\s*(?:s\s*\^?\s*2|s²)(?=\s*(?:$|->|=>|⇒|<=>|⇔|[,;)]))/gi,
          '$1 \uE004'
        )
        .replace(
          /(\d+(?:[.,]\d+)?)\s*rad\s*\/\s*s(?![\^²20-9a-zA-Zα-ωΑ-Ω])(?=\s*(?:$|->|=>|⇒|<=>|⇔|[,;)]))/gi,
          '$1 \uE005'
        )
        .replace(
          /(\d+(?:[.,]\d+)?)\s*N\s*\/\s*m(?![\^²³0-9a-zA-Zα-ωΑ-Ω])(?=\s*(?:$|->|=>|⇒|<=>|⇔|[,;)]))/g,
          '$1 \uE006'
        )
        .replace(
          /(\d+(?:[.,]\d+)?)\s*N\s*\/\s*C(?![\^²³0-9a-zA-Zα-ωΑ-Ω])(?=\s*(?:$|->|=>|⇒|<=>|⇔|[,;)]))/g,
          '$1 \uE007'
        )
        .replace(
          /(\d+(?:[.,]\d+)?)\s*kg\s*\/\s*m\s*\^?\s*3(?=\s*(?:$|->|=>|⇒|<=>|⇔|[,;)]))/gi,
          '$1 \uE008'
        )
        // Contextual Latin -> Greek disambiguation in Physics equations:
        // e.g. `SF = m*a` -> `ΣF = m*a`, `Dx/Dt` -> `Δx/Δt`, `ημ(wt)` / `συν(wt)` / `sin(wt)` / `cos(wt)` -> `ω*t`
        .replace(/\bSF(?=\s*[_=]|\s*->|\s*=>)/g, 'ΣF')
        .replace(/\bD([xtuvpEKUΦVTθφmlS])\s*\/\s*D([xtuvpEKUΦVTθφmlS])\b/g, 'Δ$1/Δ$2')
        .replace(/((?:συν|συνημ|ημ|ημιτ|sin|cos)\s*(?:\^2\s*)?\(\s*)w(?=\s*\*?\s*t\b)/gi, '$1ω')
        .replace(/(=\s*-\s*)w(?=\s*\^2\s*\*?\s*x\b)/gi, '$1ω');
    }

    s = s
      // Auto-normalize Greek Physics subscripts from our Physics Equations Library even if typed without `_`:
      // Use Unicode-safe Greek+Latin lookaround instead of ASCII `\b` (which fails on Greek characters!)
      // e.g. Kmax -> K_max, umax^2 -> u_max^2, Wεξ -> W_εξ, tαφ -> t_αφ, Fελ -> F_ελ, Eμηχ -> E_μηχ, υ0 -> υ_0, ω0 -> ω_0
      .replace(/(?<![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_])([KUEuυvVaαFxXyYIBPΦτA])\s*_?\s*(max|min|μαχ|μιν)(?![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ0-9])/gi, (_, sym, sub) => {
        const cleanSub = /^μ[αa][xχ]$/i.test(sub) ? 'max' : /^μ[iι][nν]$/i.test(sub) ? 'min' : sub.toLowerCase();
        return `${sym}_${cleanSub}`;
      })
      .replace(/(?<![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_])W\s*_?\s*(εξ|ολ|επ)(?![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ0-9])/g, 'W_$1')
      .replace(/(?<![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_])t\s*_?\s*(αφ|ολ)(?![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ0-9])/g, 't_$1')
      .replace(/(?<![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_])([FU])\s*_?\s*(ελ|ηλ|κ|δ|μηχ)(?![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ0-9])/g, '$1_$2')
      .replace(/(?<![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_])E\s*_?\s*(μηχ|ολ|κ|δ)(?![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ0-9])/g, 'E_$1')
      .replace(/(?<![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_])([uυvVfxXyYtTλφωEABImrqP])\s*([0123])(?![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ0-9])/g, '$1_$2')
      .replace(/(?<![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_])([uυvaαF])\s*([xy])(?![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ0-9])/g, '$1_$2')
      .replace(/(?<![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_])([fu])\s*([AS])(?![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ0-9])/g, '$1_$2');

    // 1. Convert sqrt(...) or √(...)
    let sqrtSafety = 0;
    while (sqrtSafety++ < 16) {
      const m = s.match(/(?:sqrt|√)\s*\(/i);
      if (!m || m.index === undefined) break;
      const openIdx = s.indexOf('(', m.index);
      let d = 0;
      let closeIdx = -1;
      for (let i = openIdx; i < s.length; i++) {
        if (s[i] === '(') d++;
        else if (s[i] === ')') {
          d--;
          if (d === 0) {
            closeIdx = i;
            break;
          }
        }
      }
      if (closeIdx === -1) break;
      const inside = s.slice(openIdx + 1, closeIdx);
      s = `${s.slice(0, m.index)}\\sqrt{${convertSingleExpr(inside, depth + 1)}}${s.slice(closeIdx + 1)}`;
    }
    s = s.replace(/√([a-zA-Zα-ωΑ-Ω0-9.]+)/g, '\\sqrt{$1}');

    // 2. Convert fractions `/` into `\frac{num}{den}`
    let fracSafety = 0;
    while (fracSafety++ < 24) {
      const slashIdx = s.indexOf('/');
      if (slashIdx === -1) break;

      // Find numerator end (skip spaces to the left of `/`)
      let numEnd = slashIdx - 1;
      while (numEnd >= 0 && /\s/.test(s[numEnd])) numEnd--;
      if (numEnd < 0) {
        s = `${s.slice(0, slashIdx)}\\div ${s.slice(slashIdx + 1)}`;
        continue;
      }

      let numStart = numEnd;
      let stripOuterNumParens = false;

      if (s[numEnd] === ')') {
        // Walk back to matching '('
        let d = 0;
        let openIdx = -1;
        for (let i = numEnd; i >= 0; i--) {
          if (s[i] === ')') d++;
          else if (s[i] === '(') {
            d--;
            if (d === 0) {
              openIdx = i;
              break;
            }
          }
        }
        if (openIdx !== -1) {
          // Check if preceded by `^` or `_` or a function name (e.g. `x^(2n)/9` or `(x+1)^2` handled below)
          let prevIdx = openIdx - 1;
          while (prevIdx >= 0 && /\s/.test(s[prevIdx])) prevIdx--;
          if (prevIdx >= 0 && (s[prevIdx] === '^' || s[prevIdx] === '_')) {
            numStart = prevIdx;
            while (numStart > 0 && isAtomChar(s[numStart - 1])) numStart--;
          } else {
            numStart = openIdx;
            stripOuterNumParens = true;
          }
        }
      } else {
        // Walk backwards across atom chars (`x^2`, `3x^2`, `u_max`, `(x+1)^2`, `\frac{...}{...}`, `\sqrt{...}`)
        let i = numEnd;
        while (i >= 0) {
          if (s[i] === ')' || s[i] === '}') {
            const closeCh = s[i];
            const openCh = closeCh === ')' ? '(' : '{';
            let d = 0;
            let openPos = -1;
            for (let j = i; j >= 0; j--) {
              if (s[j] === closeCh) d++;
              else if (s[j] === openCh) {
                d--;
                if (d === 0) {
                  openPos = j;
                  break;
                }
              }
            }
            if (openPos !== -1) {
              i = openPos - 1;
              continue;
            }
          }
          if (isAtomChar(s[i]) || s[i] === '\\') {
            i--;
          } else {
            break;
          }
        }
        numStart = i + 1;
      }

      // Find denominator start (skip spaces to the right of `/`)
      let denStart = slashIdx + 1;
      while (denStart < s.length && /\s/.test(s[denStart])) denStart++;
      if (denStart >= s.length) {
        s = `${s.slice(0, slashIdx)}\\div ${s.slice(slashIdx + 1)}`;
        continue;
      }

      let denEnd = denStart;
      let stripOuterDenParens = false;

      if (s[denStart] === '(') {
        let d = 0;
        let closeIdx = -1;
        for (let i = denStart; i < s.length; i++) {
          if (s[i] === '(') d++;
          else if (s[i] === ')') {
            d--;
            if (d === 0) {
              closeIdx = i;
              break;
            }
          }
        }
        if (closeIdx !== -1) {
          // Check if followed by `^` or `_` (e.g. `1/(x+1)^2`)
          let afterIdx = closeIdx + 1;
          while (afterIdx < s.length && /\s/.test(s[afterIdx])) afterIdx++;
          if (afterIdx < s.length && (s[afterIdx] === '^' || s[afterIdx] === '_')) {
            let i = afterIdx + 1;
            while (i < s.length && /\s/.test(s[i])) i++;
            if (i < s.length && s[i] === '(') {
              let d2 = 0;
              for (let j = i; j < s.length; j++) {
                if (s[j] === '(') d2++;
                else if (s[j] === ')') {
                  d2--;
                  if (d2 === 0) {
                    i = j + 1;
                    break;
                  }
                }
              }
            } else {
              if (i < s.length && (s[i] === '-' || s[i] === '+')) i++;
              while (i < s.length && isAtomChar(s[i])) i++;
            }
            denEnd = i - 1;
          } else {
            denEnd = closeIdx;
            stripOuterDenParens = true;
          }
        }
      } else {
        const preNum = stripOuterNumParens
          ? s.slice(numStart + 1, numEnd).trim()
          : s.slice(numStart, numEnd + 1).trim();
        const isPureNumericNum = /^\d+(?:\.\d+)?$/.test(preNum);
        const denLeadingNumMatch = s.slice(denStart).match(/^-?\d+(?:\.\d+)?/);

        if (isPureNumericNum && denLeadingNumMatch) {
          // e.g. `1/2mu^2` or `3/4x^2` -> fraction is `\frac{1}{2}` followed by `mu^2`!
          denEnd = denStart + denLeadingNumMatch[0].length - 1;
        } else {
          let i = denStart;
          if (s[i] === '-' || s[i] === '+') i++;
          while (i < s.length) {
            if ((s[i] === '^' || s[i] === '_') && i + 1 < s.length) {
              i++;
              while (i < s.length && /\s/.test(s[i])) i++;
              if (i < s.length && s[i] === '(') {
                let d = 0;
                for (let j = i; j < s.length; j++) {
                  if (s[j] === '(') d++;
                  else if (s[j] === ')') {
                    d--;
                    if (d === 0) {
                      i = j + 1;
                      break;
                    }
                  }
                }
                continue;
              }
              if (i < s.length && (s[i] === '-' || s[i] === '+')) i++;
              if (i < s.length && /\d/.test(s[i])) {
                while (i < s.length && /[\d.]/.test(s[i])) i++;
                break;
              }
              if (i < s.length && /[a-zA-Zα-ωΑ-Ω]/.test(s[i])) {
                i++;
                break;
              }
            }
            if (isAtomChar(s[i])) {
              i++;
            } else {
              break;
            }
          }
          denEnd = Math.max(denStart, i - 1);
        }
      }

      const rawNum = stripOuterNumParens
        ? s.slice(numStart + 1, numEnd).trim()
        : s.slice(numStart, numEnd + 1).trim();
      const rawDen = stripOuterDenParens
        ? s.slice(denStart + 1, denEnd).trim()
        : s.slice(denStart, denEnd + 1).trim();

      const convNum = convertSingleExpr(rawNum, depth + 1);
      const convDen = convertSingleExpr(rawDen, depth + 1);
      s = `${s.slice(0, numStart)}\\frac{${convNum}}{${convDen}}${s.slice(denEnd + 1)}`;
    }

    // 3. Convert parenthesized exponents `^(...)` and subscripts `_(...)`
    let expSafety = 0;
    while (expSafety++ < 24) {
      const m = s.match(/([\^_])\s*\(/);
      if (!m || m.index === undefined) break;
      const op = m[1];
      const openIdx = s.indexOf('(', m.index);
      let d = 0;
      let closeIdx = -1;
      for (let i = openIdx; i < s.length; i++) {
        if (s[i] === '(') d++;
        else if (s[i] === ')') {
          d--;
          if (d === 0) {
            closeIdx = i;
            break;
          }
        }
      }
      if (closeIdx === -1) break;
      const inside = s.slice(openIdx + 1, closeIdx).trim();
      s = `${s.slice(0, m.index)}${op}{${convertSingleExpr(inside, depth + 1)}}${s.slice(closeIdx + 1)}`;
    }

    // 4. Convert simple exponents `^2`, `^-2`, `^n` (without swallowing the next variable in `x^2y^3`!) and subscripts `_2`, `_max`, `_0`
    s = s.replace(/\^\s*(-?(?:\d+(?:\.\d+)?|[a-zA-Zα-ωΑ-Ω]))/g, '^{$1}');
    // 4a. Numeric subscripts (e.g. `_2` in `H_2O` or `_1` in `x_1y`): stop strictly at digits so following letters like `O` or `y` are NOT swallowed!
    s = s.replace(/_\s*(\d+(?:\.\d+)?)/g, '_{$1}');
    // 4b. Textual/symbolic subscripts (e.g. `_max`, `_min`, `_ολ`, `_x`, `_A`)
    s = s.replace(/_\s*([a-zA-Zα-ωΑ-Ω.]+)/g, '_{$1}');
    // Guard against any stacked double superscripts `a^{b}^{c}` which cause a KaTeX parse error
    s = s.replace(/([a-zA-Zα-ωΑ-Ω0-9)}])\^\{([^}]+)\}\s*\^\{([^}]+)\}/g, '{$1^{$2}}^{$3}');

    // 5. Convert trig functions & common operators / arrows / Greek symbols / SI units
    s = s
      .replace(/(?<!\\)\b(sin|cos|tan|ln|log)\b/gi, (_, fn) => `\\${fn.toLowerCase()}`)
      .replace(/(?<!\\)(?:συνημ|συν)(?=\s*[\^(_]|\s*[a-zA-Zα-ωΑ-Ω0-9\\])/gi, '\\sigma\\upsilon\\nu')
      .replace(/(?<!\\)(?:ημιτ|ημ)(?=\s*[\^(_]|\s*[a-zA-Zα-ωΑ-Ω0-9\\])/gi, '\\eta\\mu')
      .replace(/(?<!\\text\{)(εφ|σφ)(?=\s*[\^(_]|\s*[a-zA-Zα-ωΑ-Ω0-9])/gi, '\\text{$1}')
      .replace(/Σ(?=\s*[FτpMIVREQ])/g, '\\sum ')
      .replace(/Δ(?=\s*[a-zA-Zα-ωΑ-Ω\\])/g, '\\Delta ')
      .replace(/π/g, '\\pi ')
      .replace(/ω/g, '\\omega ')
      .replace(/λ/g, '\\lambda ')
      .replace(/Λ/g, '\\Lambda ')
      .replace(/φ/g, '\\phi ')
      .replace(/Φ/g, '\\Phi ')
      .replace(/<=>|⇔/g, ' \\Leftrightarrow ')
      .replace(/=>|->|⇒|→/g, ' \\Rightarrow ')
      .replace(/<=/g, ' \\le ')
      .replace(/>=/g, ' \\ge ')
      .replace(/!=/g, ' \\ne ')
      .replace(/\+-|±/g, ' \\pm ')
      .replace(/\*/g, ' \\cdot ')
      .replace(/\s*\uE001/g, '\\,\\text{m/s}^{2}')
      .replace(/\s*\uE002/g, '\\,\\text{m/s}')
      .replace(/\s*\uE003/g, '\\,\\text{km/h}')
      .replace(/\s*\uE004/g, '\\,\\text{rad/s}^{2}')
      .replace(/\s*\uE005/g, '\\,\\text{rad/s}')
      .replace(/\s*\uE006/g, '\\,\\text{N/m}')
      .replace(/\s*\uE007/g, '\\,\\text{N/C}')
      .replace(/\s*\uE008/g, '\\,\\text{kg/m}^{3}');

    if (depth === 0) {
      // Single-token SI units after `= <number>` at the end of a step (e.g. `= 20 N`, `= 5 kg`, `= 4 s`, `= 50 Hz`, `= 100 J`)
      s = s.replace(
        /(=\s*[+-]?\d+(?:[.,]\d+)?)\s+(kg|Hz|Pa|Wb|mol|rad|cm|mm|km|ms|kJ|kW|mV|mA|eV|N|J|W|s|m|g|V|A|Ω|C|T|L)(?=\s*(?:$|\\Rightarrow|\\Leftrightarrow|\\rightarrow|[,;)]))/g,
        '$1\\,\\text{$2}'
      );
    }

    // 6. Auto-scale parentheses `(...)` that contain tall `\frac` or `\sqrt` into `\left(...\right)`
    if (depth === 0 && (/\\frac|\\sqrt/.test(s))) {
      s = s.replace(/\(([^()]*\\(?:frac|sqrt)[^()]*)\)/g, '\\left($1\\right)');
    }

    // 7. Run Whole-Equation & Step-by-Step Context Inference on the full line
    if (depth === 0) {
      s = applyWholeEquationContextInferenceToLatexLine(s);
    }

    return s.trim();
  };

  return rawText
    .split('\n')
    .map((line) => convertSingleExpr(line, 0))
    .join('\n');
}

/**
 * Uses Gemini Flash Vision to recognize a handwritten mathematical equation or function
 * selected with the Lasso tool so we can plot its 2D diagram right next to it.
 */
export async function transcribeEquationForGraphWithGemini(
  imageDataUrl: string,
  notebookTitle = ''
): Promise<{
  equation: string;
  normalizedEquation?: string;
  latex?: string;
  kind?: string;
} | null> {
  const apiKeys = getAllCandidateGeminiApiKeys();
  syncVisionQuotaWithActiveKeys(apiKeys);

  const compact = await downscaleImageDataUrlForVision(imageDataUrl);
  if (!compact) return null;

  const contextHint =
    notebookTitle && !/^(νέα\s+)?σημείωση\s*\d*$/i.test(notebookTitle.trim())
      ? ` (από σημείωση "${notebookTitle}")`
      : '';

  const parts: any[] = [
    {
      text: `Είσαι εξειδικευμένο σύστημα αναγνώρισης μαθηματικών εξισώσεων, συναρτήσεων και εξισώσεων Φυσικής Γυμνασίου & Λυκείου (Ταλαντώσεις, Μηχανική, Αέρια PV=nRT, Ηλεκτρισμός, Κύματα) για σχεδίαση διαγράμματος${contextHint}.
Διάβασε τη χειρόγραφη εξίσωση ή τις συναρτήσεις στην εικόνα (π.χ. y = A ημ(2πt/T - 2πx/λ), y = A ημ(2π(t/T - x/λ)), u = u_max συν(2πt/T - 2πx/λ), a = -a_max ημ(2πt/T - 2πx/λ), y = 2A συν(2πx/λ) ημ(2πt/T), y_1 = x^2 - 9 και y_2 = x^2 - 16, y = sin(x), y = ημ(x), y = cos(x), y = συν(x), K = 1/2 m u_max^2 συν^2(ωt), U = 1/2 D A^2 ημ^2(ωt), K = 1/2 m u^2, U = 1/2 D x^2, ΣF = -D x, F = -k x, a = -ω^2 x, K = E - 1/2 D x^2, x = A ημ(ωt), u = u_max συν(ωt), a = -a_max ημ(ωt), x = A_0 e^(-Λt) συν(ωt), x = A_0 e^(-Λt) ημ(ωt), A = A_0 e^(-Λt), PV = nRT, P = nRT/V, V_π = E - I r, K_max = h f - φ, x = u_0 t + 1/2 a t^2, u = u_0 + a t, ευθεία, παραβολή, κύκλος, έλλειψη, υπερβολή, πολυώνυμο κ.λπ.).
Κανόνες:
1. Στο πεδίο "equation" γράψε ΑΚΡΙΒΩΣ την εξίσωση (ή τις εξισώσεις) που έγραψε ο χρήστης σε καθαρή μορφή κρατώντας ΑΝΑΛΛΟΙΩΤΟΥΣ τους δείκτες και τα ονόματα των μεταβλητών (π.χ. y_1, y_2, u_1, u_2, x_1, x_2, t, x, y — για ταχύτητα υ/v γράψε u, π.χ. "y = A*ημ(2*π*t/T - 2*π*x/λ)", "u = u_max*συν(2*π*t/T - 2*π*x/λ)", "a = -a_max*ημ(2*π*t/T - 2*π*x/λ)", "K = 1/2*m*u_max^2*συν^2(ω*t)", "U = 1/2*D*A^2*ημ^2(ω*t)", "u_1 = 10\\nu_2 = 2 + 5*t", "y_1 = x^2 - 9\\ny_2 = x^2 - 16", "y = sin(x)", "y = ημ(x)", "K = 1/2*m*u^2", "U = 1/2*D*x^2", "ΣF = -D*x", "a = -ω^2*x", "K = E - 1/2*D*x^2", "x = A*ημ(ω*t)", "x = A_0*e^(-Λ*t)*συν(ω*t)", "x = A_0*e^(-Λ*t)*ημ(ω*t)", "A = A_0*e^(-Λ*t)", "P*V = n*R*T", "V_π = E - I*r", "K_max = h*f - φ", ή για μαθηματικά "x^2 + y^2 = 1", "(x^2)/9 + (y^2)/16 = 25", "y = 2*x + 3", "y = a*x + b", "y = x^2 - 4", "y = 1/x", "y = x^3 - 3*x"). ΜΗΝ αντικαθιστάς τα u, t με y, x στο πεδίο "equation"!
2. ΠΟΛΛΑΠΛΕΣ ΣΥΝΑΡΤΗΣΕΙΣ: Αν στην εικόνα υπάρχουν 2 ή περισσότερες ξεχωριστές συναρτήσεις/εξισώσεις (π.χ. u_1 = 10 και u_2 = 2 + 5t, ή y_1 = ... και y_2 = ..., ή f(x) = ... και g(x) = ..., ή δύο εξισώσεις σε διαφορετικές σειρές χωρίς βέλος συνεπαγωγής ⇒), γράψε ΟΛΕΣ τις εξισώσεις χωρισμένες με αλλαγή γραμμής "\\n" τόσο στο "equation" όσο και στο "normalizedEquation" (π.χ. "u_1 = 10\\nu_2 = 2 + 5*t") ώστε να σχεδιαστούν σε κοινό σύστημα αξόνων! Μόνο αν πρόκειται για βήματα επίλυσης της ίδιας εξίσωσης με συνεπαγωγή (⇒ / ⇔), κράτησε την τελική εξίσωση.
3. ΣΤΑΘΕΡΑ π (pi ≈ 3.14159), ΕΞΙΣΩΣΕΙΣ ΚΥΜΑΤΟΣ (x, t), ΕΝΕΡΓΕΙΕΣ K(t)/U(t) ΜΕ συν^2(ωt)/ημ^2(ωt), ΤΑΧΥΤΗΤΑ u_max, ΦΘΙΝΟΥΣΑ ΤΑΛΑΝΤΩΣΗ e^(-Λt) & ΤΡΙΓΩΝΟΜΕΤΡΙΚΑ ("συν" vs "6uv" & "ημ"):
   - ΚΡΙΣΙΜΟ ΓΙΑ ΧΕΙΡΟΓΡΑΦΟ "συν": Στο ελληνικό χειρόγραφο το συνημίτονο "συν" γράφεται με τρία γράμματα (σ-υ-ν) όπου το "σ" μοιάζει οπτικά με "6", "c" ή "G" και το "υν" μοιάζει με "uv" ή "un" (π.χ. φαίνεται σαν "6uv(ωt)" ή "cuv(ωt)"). ΠΟΤΕ μην διαβάζεις το χειρόγραφο "συν(ωt)" ως "6*u*v*(ω*t)"! Όταν βλέπεις "6uv", "cuv", "σuv" πριν από παρένθεση (π.χ. x = A_0 e^(-Λt) συν(ωt), u = u_max συν(ωt), K = 1/2 m u_max^2 συν^2(ωt)), γράψε ΠΑΝΤΑ "συν"!
   - ΚΡΙΣΙΜΟ ΓΙΑ ΦΘΙΝΟΥΣΑ ΤΑΛΑΝΤΩΣΗ x = A_0 e^(-Λt) συν(ωt): Στον εκθέτη του e^(-Λt), το μείον "-" συχνά ακουμπάει το αριστερό σκέλος του κεφαλαίου "Λ" και μοιάζει με "-1*t", "-A*t" ή "A*t". Όταν βλέπεις εξίσωση με A_0 (ή A) πολλαπλασιασμένο με εκθετικό e^(...) και συν(ωt) ή ημ(ωt), είναι ΠΑΝΤΑ η εξίσωση φθίνουσας ταλάντωσης "x = A_0*e^(-Λ*t)*συν(ω*t)" (ή "ημ(ω*t)")!
   - Όπου εμφανίζεται το σύμβολο "π" (π.χ. 2πt/T - 2πx/λ, u = 10 συν(2πt), x = A ημ(2πt)), είναι η γνωστή μαθηματική σταθερά π (ΔΕΝ είναι μεταβλητή!). Γράψε ΠΑΝΤΑ το σύμβολο "π" αυτούσιο. Στις εξισώσεις κύματος (π.χ. y = A ημ(2πt/T - 2πx/λ), u = u_max συν(2πt/T - 2πx/λ), a = -a_max ημ(2πt/T - 2πx/λ)) πρόσεξε ιδιαίτερα το χειρόγραφο "ημ" μετά το A (όπου το η μοιάζει με n ή u και η κατακόρυφη γραμμή του μ γράφεται πολύ μακριά σαν "|", "k", "p" ή "|r", π.χ. φαίνεται σαν "y = A n |r (2πt/T - 2πx/λ)") και τον παρονομαστή "λ" κάτω από το 2πx (που μοιάζει συχνά με "7" ή "A"): γράψε ΠΑΝΤΑ "y = A*ημ(2*π*t/T - 2*π*x/λ)" κρατώντας ΚΑΙ το t ΚΑΙ το x αυτούσια! Όταν υπάρχει τετράγωνο σε μέγεθος με δείκτη max (π.χ. u²_max ή u_max² στο K = 1/2 m u_max^2 συν^2(ωt)), γράψε ΠΑΝΤΑ πρώτα τον δείκτη και μετά τον εκθέτη: "u_max^2". Όταν υπάρχει τετράγωνο σε τριγωνομετρική συνάρτηση (συν²(ωt) ή ημ²(ωt)), γράψε "συν^2(ω*t)" ή "ημ^2(ω*t)".
4. ΙΕΡΑΡΧΙΑ ΑΝΕΞΑΡΤΗΤΗΣ ΜΕΤΑΒΛΗΤΗΣ ΣΤΗ ΦΥΣΙΚΗ: Στις εξισώσεις Κύματος με δύο μεταβλητές (t και x, π.χ. 2πt/T - 2πx/λ ή ωt - kx), κράτησε ΚΑΙ τις δύο μεταβλητές t και x αυτούσιες τόσο στο "equation" όσο και στο "normalizedEquation"! Στις υπόλοιπες εξισώσεις Φυσικής, αν στο δεξί μέλος υπάρχει ο χρόνος "t" (χωρίς x), η συνάρτηση είναι συνάρτηση του χρόνου t και όλα τα άλλα σύμβολα (m, D, k, A, A_0, u_0, x_0, u_max, ω, Λ, a, g) είναι σταθερές παράμετροι. Αν δεν υπάρχει t αλλά υπάρχει η θέση "x", είναι συνάρτηση της θέσης x (π.χ. ΣF = -D*x, U = 1/2*D*x^2). Αν δεν υπάρχει ούτε t ούτε x αλλά υπάρχει η ταχύτητα "u", είναι συνάρτηση της ταχύτητας u (π.χ. K = 1/2*m*u^2, p = m*u). Στην καταστατική εξίσωση αερίων PV = nRT (ή P = nRT/V, P - V, P - T, V - T), κράτησε στο "equation" και στο "normalizedEquation" την ίδια ακριβώς μορφή με το "equation"!
5. ΟΛΙΣΤΙΚΗ ΣΥΜΦΡΑΣΤΙΚΗ ΑΝΑΓΝΩΡΙΣΗ (ΠΡΟΗΓΟΥΜΕΝΑ ↔ ΕΠΟΜΕΝΑ ΣΥΜΒΟΛΑ): Αν κάποιο σύμβολο της εξίσωσης δεν έχει γραφτεί καθαρά, χρησιμοποίησε τα προηγούμενα και τα επόμενα σύμβολα της εξίσωσης για να το συμπεράνεις με βάση τους τύπους Φυσικής/Μαθηματικών (π.χ. μετά από "2*π*t/T -" το επόμενο κλάσμα με "2*π*x/..." έχει ΠΑΝΤΑ παρονομαστή "λ"· ανάμεσα σε "A_0*e^(...)" και "συν(ω*t)" ο εκθέτης είναι ΠΑΝΤΑ "-Λ*t"· μετά από "K_max = h*f -" ακολουθεί ΠΑΝΤΑ "φ").
Επέστρεψε ΑΥΣΤΗΡΑ JSON της μορφής:
{"equation": "...", "normalizedEquation": "...", "kind": "oscillation|circle|ellipse|parabola|hyperbola|line|polynomial|function"}
χωρίς κανένα άλλο σχόλιο.`,
    },
    {
      inlineData: {
        mimeType: compact.mimeType,
        data: compact.base64,
      },
    },
  ];

  const candidateModels = getPrioritizedVisionModels();

  const tryWithModel = async (
    modelName: string,
    timeoutMs = 26000
  ): Promise<{
    equation: string;
    normalizedEquation?: string;
    latex?: string;
    kind?: string;
  } | null> => {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const cleanName = modelName.replace(/^models\//, '');
      const { ok, rawText } = await fetchVisionCompletionRawText(
        cleanName,
        parts,
        apiKeys,
        ctrl.signal
      );
      if (!ok || !rawText) {
        if (cachedWorkingVisionModel === cleanName) cachedWorkingVisionModel = null;
        return null;
      }
      const parsedRaw = safeParseVisionJson(rawText);
      if (!parsedRaw) return null;
      const parsed = Array.isArray(parsedRaw) ? parsedRaw[0] : parsedRaw;
      const joinedArrayEq = Array.isArray(parsedRaw)
        ? parsedRaw
            .map((item) =>
              typeof item === 'string'
                ? item.trim()
                : (item?.equation || item?.normalizedEquation || item?.latex || '').trim()
            )
            .filter(Boolean)
            .join('\n')
        : Array.isArray(parsed?.equations)
        ? parsed.equations
            .map((item: any) =>
              typeof item === 'string'
                ? item.trim()
                : (item?.equation || item?.normalizedEquation || '').trim()
            )
            .filter(Boolean)
            .join('\n')
        : '';
      const joinedArrayNormEq = Array.isArray(parsedRaw)
        ? parsedRaw
            .map((item) =>
              typeof item === 'string'
                ? item.trim()
                : (item?.normalizedEquation || item?.equation || '').trim()
            )
            .filter(Boolean)
            .join('\n')
        : Array.isArray(parsed?.equations)
        ? parsed.equations
            .map((item: any) =>
              typeof item === 'string'
                ? item.trim()
                : (item?.normalizedEquation || item?.equation || '').trim()
            )
            .filter(Boolean)
            .join('\n')
        : '';
      const eq =
        joinedArrayEq ||
        (typeof parsed?.equation === 'string' && parsed.equation.trim()
          ? parsed.equation.trim()
          : typeof parsed?.normalizedEquation === 'string' && parsed.normalizedEquation.trim()
          ? parsed.normalizedEquation.trim()
          : typeof parsed?.latex === 'string' && parsed.latex.trim()
          ? parsed.latex.trim()
          : typeof parsed?.text === 'string' && parsed.text.trim()
          ? parsed.text.trim()
          : '');
      if (eq) {
        cachedWorkingVisionModel = cleanName;
        return {
          equation: eq,
          normalizedEquation:
            joinedArrayNormEq ||
            (typeof parsed?.normalizedEquation === 'string'
              ? parsed.normalizedEquation.trim()
              : undefined),
          latex: typeof parsed?.latex === 'string' ? parsed.latex.trim() : undefined,
          kind: typeof parsed?.kind === 'string' ? parsed.kind.trim() : undefined,
        };
      }
    } catch {
      if (cachedWorkingVisionModel === modelName.replace(/^models\//, '')) {
        cachedWorkingVisionModel = null;
      }
    } finally {
      window.clearTimeout(timer);
    }
    return null;
  };

  return runVisionWithStaggeredHedge(candidateModels, tryWithModel, 1300, 26000);
}

// ============================================================================
// AI ANIMATE (SMART SKETCH ANIMATOR + GEMINI OMNI 1.1 FLASH VIDEO & AUDIO)
// ============================================================================

export type GeminiApiKeySlot = 'api1' | 'api2' | 'custom' | 'none';

/**
 * Returns Gemini API Key 1 (legacy project — VITE_GV_A / VITE_GV_B reversed).
 * Never hardcodes any raw key.
 */
export function getGeminiApi1Key(): string {
  const partA = ((import.meta as any).env?.VITE_GV_A || '') as string;
  const partB = ((import.meta as any).env?.VITE_GV_B || '') as string;
  if (!partA || !partB) return '';
  return (partA + partB).split('').reverse().join('').trim();
}

/**
 * Returns Gemini API Key 2 (new primary project — VITE_GV_PRIMARY).
 * Never hardcodes any raw key.
 */
export function getGeminiApi2Key(): string {
  return (((import.meta as any).env?.VITE_GV_PRIMARY || '') as string).trim();
}

/**
 * Returns which Gemini API key slot is currently primary for outgoing AI/OCR calls.
 */
export function getActiveGeminiApiKeySlot(customKey?: string): GeminiApiKeySlot {
  let storedCustom = '';
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      storedCustom = window.localStorage.getItem('bestnotes_custom_gemini_key') || '';
    }
  } catch {
    // ignore localStorage read errors
  }
  if ((customKey ?? storedCustom).trim()) return 'custom';
  if (getGeminiApi2Key()) return 'api2';
  if (getGeminiApi1Key()) return 'api1';
  return 'none';
}

export function getEffectiveGeminiApiKey(customKey?: string): string {
  return getAllCandidateGeminiApiKeys(customKey)[0] || '';
}

export function getAllCandidateGeminiApiKeys(customKey?: string): string[] {
  const keys: string[] = [];
  let storedCustom = '';
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      storedCustom = window.localStorage.getItem('bestnotes_custom_gemini_key') || '';
    }
  } catch {
    // ignore localStorage read errors
  }
  const trimmedCustom = (customKey ?? storedCustom).trim();
  if (trimmedCustom) keys.push(trimmedCustom);
  const primaryEnv = getGeminiApi2Key();
  if (primaryEnv && !keys.includes(primaryEnv)) keys.push(primaryEnv);
  const builtin = getGeminiApi1Key();
  if (builtin && !keys.includes(builtin)) keys.push(builtin);
  return keys;
}

export interface MatchedBoxShadowResult {
  updatedBox: StrokeObject;
  removedCompanionStrokeId?: string;
}

interface CanonicalRectBox {
  stroke: StrokeObject;
  tl: { x: number; y: number };
  tr: { x: number; y: number };
  br: { x: number; y: number };
  bl: { x: number; y: number };
  ux: number;
  uy: number;
  vx: number;
  vy: number;
  boxW: number;
  boxH: number;
}

const EXCLUDED_SHADOW_BOX_GROUPS = [
  'math-graph-grp-',
  'wave-axes-',
  'incline-grp-',
  'switch-grp-',
  'fan-grp-',
  'ammeter-grp-',
  'voltmeter-grp-',
];

function extractCanonicalRectBox(s: StrokeObject): CanonicalRectBox | null {
  if (s.tool === 'highlighter' || s.shapeType === 'title-box') return null;
  if (s.groupId && EXCLUDED_SHADOW_BOX_GROUPS.some((prefix) => s.groupId!.startsWith(prefix))) {
    return null;
  }

  let rawCorners: { x: number; y: number }[] | null = null;
  if (
    s.isShape &&
    s.shapeType === 'rectangle' &&
    s.points.length >= 4 &&
    s.points.length <= 5 &&
    !s.points.some(
      (p) =>
        p.smooth ||
        p.inDx !== undefined ||
        p.inDy !== undefined ||
        p.outDx !== undefined ||
        p.outDy !== undefined ||
        p.cx !== undefined ||
        p.cy !== undefined
    )
  ) {
    rawCorners = s.points.slice(0, 4);
  } else if (
    s.isShape &&
    (s.shapeType === 'trapezoid' || s.shapeType === 'line') &&
    s.points.length >= 4 &&
    s.points.length <= 5 &&
    distance(s.points[0], s.points[s.points.length - 1]) <= 6
  ) {
    rawCorners = s.points.slice(0, 4);
  }
  if (!rawCorners || rawCorners.length < 4) return null;

  const cx = rawCorners.reduce((acc, p) => acc + p.x, 0) / 4;
  const cy = rawCorners.reduce((acc, p) => acc + p.y, 0) / 4;
  const sorted = [...rawCorners].sort(
    (a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx)
  );

  let idxBR = 0;
  let maxSum = -Infinity;
  for (let i = 0; i < 4; i++) {
    const sum = sorted[i].x + sorted[i].y;
    if (sum > maxSum) {
      maxSum = sum;
      idxBR = i;
    }
  }

  const tl = sorted[(idxBR + 2) % 4];
  const tr = sorted[(idxBR + 3) % 4];
  const br = sorted[idxBR];
  const bl = sorted[(idxBR + 1) % 4];

  const uDx = br.x - bl.x;
  const uDy = br.y - bl.y;
  const boxW = Math.hypot(uDx, uDy);
  const topW = distance(tl, tr);
  const vDx = br.x - tr.x;
  const vDy = br.y - tr.y;
  const boxH = Math.hypot(vDx, vDy);
  const leftH = distance(tl, bl);

  if (boxW < 24 || boxH < 18) return null;
  if (Math.abs(topW - boxW) > Math.max(topW, boxW) * 0.22) return null;
  if (Math.abs(leftH - boxH) > Math.max(leftH, boxH) * 0.22) return null;

  const ux = uDx / boxW;
  const uy = uDy / boxW;
  const vx = vDx / boxH;
  const vy = vDy / boxH;
  if (Math.abs(ux * vx + uy * vy) > 0.2) return null;

  return { stroke: s, tl, tr, br, bl, ux, uy, vx, vy, boxW, boxH };
}

function measureStrokePathLen(pts: { x: number; y: number }[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    len += distance(pts[i - 1], pts[i]);
  }
  return len;
}

function evaluateShadowCornerFit(
  vertPts: { x: number; y: number }[],
  horizPts: { x: number; y: number }[],
  box: CanonicalRectBox
): number | null {
  if (vertPts.length < 2 || horizPts.length < 2) return null;

  const toLocal = (p: { x: number; y: number }) => {
    const dx = p.x - box.br.x;
    const dy = p.y - box.br.y;
    return {
      x: dx * box.ux + dy * box.uy,
      y: dx * box.vx + dy * box.vy,
    };
  };

  const vLoc = vertPts.map(toLocal);
  const hLoc = horizPts.map(toLocal);

  const vFirst = vLoc[0];
  const vLast = vLoc[vLoc.length - 1];
  const vTop = vFirst.y <= vLast.y ? vFirst : vLast;
  const vBot = vFirst.y <= vLast.y ? vLast : vFirst;

  const hFirst = hLoc[0];
  const hLast = hLoc[hLoc.length - 1];
  const hLeft = hFirst.x <= hLast.x ? hFirst : hLast;
  const hRight = hFirst.x <= hLast.x ? hLast : hFirst;

  const vdx = vBot.x - vTop.x;
  const vdy = vBot.y - vTop.y;
  const vertLen = Math.hypot(vdx, vdy);

  const hdx = hRight.x - hLeft.x;
  const hdy = hRight.y - hLeft.y;
  const horizLen = Math.hypot(hdx, hdy);

  if (vertLen < 14 || horizLen < 14 || Math.max(vertLen, horizLen) < 18) return null;
  if (vertLen > box.boxH * 1.3 + 28 || horizLen > box.boxW * 1.3 + 28) return null;

  if (vdy / vertLen < 0.85 || hdx / horizLen < 0.85) return null;
  const cosAngle = Math.abs((vdx * hdx + vdy * hdy) / (vertLen * horizLen));
  if (cosAngle > 0.42) return null;

  const maxVDev = Math.max(10, vertLen * 0.22);
  let sumVX = 0;
  for (const vp of vLoc) {
    sumVX += vp.x;
    if (vp.x < -4) return null;
    if (pointToSegmentDist(vp.x, vp.y, vTop.x, vTop.y, vBot.x, vBot.y) > maxVDev) return null;
  }

  const maxHDev = Math.max(10, horizLen * 0.22);
  let sumHY = 0;
  for (const hp of hLoc) {
    sumHY += hp.y;
    if (hp.y < -4) return null;
    if (pointToSegmentDist(hp.x, hp.y, hLeft.x, hLeft.y, hRight.x, hRight.y) > maxHDev) return null;
  }

  const maxOffsetX = Math.max(26, Math.min(48, box.boxW * 0.32));
  const maxOffsetY = Math.max(26, Math.min(48, box.boxH * 0.38));

  const meanVX = sumVX / vLoc.length;
  const meanHY = sumHY / hLoc.length;
  if (meanVX < 1.5 || meanVX > maxOffsetX) return null;
  if (meanHY < 1.5 || meanHY > maxOffsetY) return null;

  const kx = (vBot.x + hRight.x) * 0.5;
  const ky = (vBot.y + hRight.y) * 0.5;
  if (Math.hypot(vBot.x - hRight.x, vBot.y - hRight.y) > 18) return null;
  if (kx < 0.5 || kx > maxOffsetX || ky < 0.5 || ky > maxOffsetY) return null;

  // Vertical leg must extend up alongside the right edge, and horizontal leg left under bottom edge.
  if (vTop.y > -8 || vTop.y < -box.boxH - 22) return null;
  if (hLeft.x > -8 || hLeft.x < -box.boxW - 22) return null;

  return Math.hypot(kx, ky);
}

/**
 * Detects an external bottom-right shadow L-corner drawn around a rectangle/box
 * (either as one continuous L stroke or as two joining perpendicular straight strokes)
 * and upgrades that rectangle into a shadowed rounded 'title-box'.
 */
export function tryMatchShadowCornerOnBox(
  rawPts: BezierPoint[],
  candidateStrokes: StrokeObject[],
  targetLayerId: string
): MatchedBoxShadowResult | null {
  if (rawPts.length < 2) return null;
  const totalLen = measureStrokePathLen(rawPts);
  if (totalLen < 14) return null;
  const directDist = distance(rawPts[0], rawPts[rawPts.length - 1]);

  const boxes: CanonicalRectBox[] = [];
  for (let i = candidateStrokes.length - 1; i >= 0; i--) {
    const s = candidateStrokes[i];
    if ((s.layerId || 'layer-1') !== targetLayerId) continue;
    const box = extractCanonicalRectBox(s);
    if (box) boxes.push(box);
  }
  if (boxes.length === 0) return null;

  let bestScore = Infinity;
  let bestBox: CanonicalRectBox | null = null;
  let bestCompanionId: string | undefined;

  // 1. Single continuous open L-stroke (`┐`/vertical-then-left OR horizontal-then-up)
  if (rawPts.length >= 3 && totalLen >= 30 && directDist >= Math.max(18, totalLen * 0.45)) {
    const first = rawPts[0];
    const last = rawPts[rawPts.length - 1];
    let kIdx = -1;
    let maxChordDist = 0;
    for (let i = 1; i < rawPts.length - 1; i++) {
      const d = pointToSegmentDist(rawPts[i].x, rawPts[i].y, first.x, first.y, last.x, last.y);
      if (d > maxChordDist) {
        maxChordDist = d;
        kIdx = i;
      }
    }
    if (kIdx >= 1 && maxChordDist >= 8) {
      const corner = rawPts[kIdx];
      const legA = rawPts.slice(0, kIdx + 1);
      const legB = rawPts.slice(kIdx);
      if (distance(first, corner) + distance(corner, last) >= totalLen * 0.78) {
        for (const box of boxes) {
          const scoreAB = evaluateShadowCornerFit(legA, legB, box);
          const scoreBA = evaluateShadowCornerFit(legB, legA, box);
          const score =
            scoreAB !== null && scoreBA !== null
              ? Math.min(scoreAB, scoreBA)
              : scoreAB ?? scoreBA;
          if (score !== null && score < bestScore) {
            bestScore = score;
            bestBox = box;
            bestCompanionId = undefined;
          }
        }
      }
    }
  }

  // 2. Two-stroke L-corner (vertical leg + horizontal leg meeting at the outer bottom-right corner)
  const isStraightSingleStroke = directDist / Math.max(1, totalLen) >= 0.86;
  if (bestBox === null && isStraightSingleStroke) {
    for (let i = candidateStrokes.length - 1; i >= 0; i--) {
      const prev = candidateStrokes[i];
      if ((prev.layerId || 'layer-1') !== targetLayerId) continue;
      if (prev.groupId || prev.arrowStart || prev.arrowEnd || prev.points.length < 2) continue;
      if (prev.points[0]?.twist === 999) continue;
      if (prev.isShape && prev.shapeType !== 'line') continue;
      const prevChord = distance(prev.points[0], prev.points[prev.points.length - 1]);
      if (prevChord < 14) continue;
      const prevLen = measureStrokePathLen(prev.points);
      if (prevChord / Math.max(1, prevLen) < 0.86) continue;

      const r0 = rawPts[0];
      const r1 = rawPts[rawPts.length - 1];
      const p0 = prev.points[0];
      const p1 = prev.points[prev.points.length - 1];
      const minEndpointGap = Math.min(
        distance(r0, p0),
        distance(r0, p1),
        distance(r1, p0),
        distance(r1, p1)
      );
      if (minEndpointGap > 18) continue;

      for (const box of boxes) {
        if (prev.id === box.stroke.id) continue;
        const scoreRP = evaluateShadowCornerFit(rawPts, prev.points, box);
        const scorePR = evaluateShadowCornerFit(prev.points, rawPts, box);
        const score =
          scoreRP !== null && scorePR !== null ? Math.min(scoreRP, scorePR) : scoreRP ?? scorePR;
        if (score !== null && score + minEndpointGap * 0.25 < bestScore) {
          bestScore = score + minEndpointGap * 0.25;
          bestBox = box;
          bestCompanionId = prev.id;
        }
      }
    }
  }

  if (!bestBox) return null;

  const hasExistingFill = Boolean(bestBox.stroke.fillStyle && bestBox.stroke.fillStyle !== 'none');
  const boxColor = bestBox.stroke.color || '#111827';
  const updatedBox: StrokeObject = {
    ...bestBox.stroke,
    isShape: true,
    shapeType: 'title-box',
    points: makePolygonBezier([bestBox.tl, bestBox.tr, bestBox.br, bestBox.bl]),
    fillStyle: hasExistingFill ? bestBox.stroke.fillStyle : 'solid',
    fillColor: hasExistingFill ? bestBox.stroke.fillColor || boxColor : boxColor,
    fillTransparency: hasExistingFill ? bestBox.stroke.fillTransparency ?? 90 : 90,
    keyNodeIndices: undefined,
  };

  return {
    updatedBox,
    removedCompanionStrokeId: bestCompanionId,
  };
}

/**
 * Detects a horizontal equator arc/line drawn across an existing circle/ellipse
 * (left rim to right rim, gently curving down/up or straight) and upgrades that
 * circle into a 3D shaded sketch 'sphere'.
 */
export function tryMatchSphereEquatorOnCircle(
  rawPts: BezierPoint[],
  candidateStrokes: StrokeObject[],
  targetLayerId: string
): StrokeObject | null {
  if (rawPts.length < 3) return null;
  const totalLen = measureStrokePathLen(rawPts);
  if (totalLen < 18) return null;

  const first = rawPts[0];
  const last = rawPts[rawPts.length - 1];
  const directDist = distance(first, last);
  if (directDist < 16) return null;
  // Must be a clean open horizontal arc/line (not a closed loop, scribble, or wave)
  if (totalLen > directDist * 1.48) return null;

  const leftEnd = first.x <= last.x ? first : last;
  const rightEnd = first.x <= last.x ? last : first;
  const horizSpan = rightEnd.x - leftEnd.x;
  if (horizSpan < directDist * 0.72) return null;

  let bestScore = Infinity;
  let bestCircle: StrokeObject | null = null;

  for (let i = candidateStrokes.length - 1; i >= 0; i--) {
    const s = candidateStrokes[i];
    if ((s.layerId || 'layer-1') !== targetLayerId) continue;
    if (!s.isShape) continue;
    if (s.shapeType !== 'circle' && s.shapeType !== 'ellipse') continue;
    if (s.points.length < 4) continue;
    if (s.attachedToWeightId) continue;

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of s.points) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const rx = (maxX - minX) * 0.5;
    const ry = (maxY - minY) * 0.5;
    if (rx < 14 || ry < 14) continue;
    const aspect = Math.min(rx, ry) / Math.max(rx, ry);
    if (aspect < 0.72) continue;

    const cx = (minX + maxX) * 0.5;
    const cy = (minY + maxY) * 0.5;

    // Endpoints must lie near the left & right equator rims of the circle
    const lnx = (leftEnd.x - cx) / rx;
    const lny = (leftEnd.y - cy) / ry;
    const rnx = (rightEnd.x - cx) / rx;
    const rny = (rightEnd.y - cy) / ry;

    if (lnx < -1.24 || lnx > -0.52) continue;
    if (rnx < 0.52 || rnx > 1.24) continue;
    if (Math.abs(lny) > 0.48 || Math.abs(rny) > 0.48) continue;
    if (Math.abs(leftEnd.y - rightEnd.y) > ry * 0.52) continue;
    if (horizSpan < rx * 1.12 || horizSpan > rx * 2.38) continue;

    // All points must stay inside (or right on) the circle and in the middle equator band
    let insideCount = 0;
    let maxRadial = 0;
    let maxAbsNy = 0;
    for (const p of rawPts) {
      const nx = (p.x - cx) / rx;
      const ny = (p.y - cy) / ry;
      const rad = Math.hypot(nx, ny);
      if (rad <= 1.18) insideCount++;
      if (rad > maxRadial) maxRadial = rad;
      if (Math.abs(ny) > maxAbsNy) maxAbsNy = Math.abs(ny);
    }
    if (insideCount / rawPts.length < 0.85) continue;
    if (maxRadial > 1.32) continue;
    if (maxAbsNy > 0.68) continue;

    const rimErr = Math.abs(Math.abs(lnx) - 1) + Math.abs(Math.abs(rnx) - 1);
    const centerYErr = (Math.abs(lny) + Math.abs(rny)) * 0.5;
    const score = rimErr + centerYErr;
    if (score < bestScore) {
      bestScore = score;
      bestCircle = s;
    }
  }

  if (!bestCircle) return null;

  return {
    ...bestCircle,
    isShape: true,
    shapeType: 'shaded-sphere',
    fillStyle: 'gradient',
    fillColor: bestCircle.color || '#64748b',
    fillTransparency: 0,
    keyNodeIndices: undefined,
  };
}

/**
 * Shared studio-shading color palette for all 4 shaded 3D shapes
 * ('shaded-sphere', 'shaded-cuboid', 'shaded-cylinder', 'shaded-pyramid').
 */
function buildShaded3DPalette(colorHex?: string) {
  const hex = (colorHex || '#64748b').trim();
  let r = 100;
  let g = 116;
  let b = 139;
  const m6 = /^#([0-9a-f]{6})$/i.exec(hex);
  const m3 = /^#([0-9a-f]{3})$/i.exec(hex);
  if (m6) {
    r = parseInt(m6[1].slice(0, 2), 16);
    g = parseInt(m6[1].slice(2, 4), 16);
    b = parseInt(m6[1].slice(4, 6), 16);
  } else if (m3) {
    r = parseInt(m3[1][0] + m3[1][0], 16);
    g = parseInt(m3[1][1] + m3[1][1], 16);
    b = parseInt(m3[1][2] + m3[1][2], 16);
  }
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  const isNeutral = maxC - minC < 34;

  const mixRgb = (
    r1: number,
    g1: number,
    b1: number,
    r2: number,
    g2: number,
    b2: number,
    t: number
  ) =>
    `rgb(${Math.round(r1 + (r2 - r1) * t)}, ${Math.round(g1 + (g2 - g1) * t)}, ${Math.round(
      b1 + (b2 - b1) * t
    )})`;

  return {
    cSpec: isNeutral ? '#ffffff' : mixRgb(r, g, b, 255, 255, 255, 0.96),
    cLight: isNeutral ? '#f3f5f8' : mixRgb(r, g, b, 255, 255, 255, 0.68),
    cMid: isNeutral ? '#c9d1dc' : mixRgb(r, g, b, 255, 255, 255, 0.22),
    cShade: isNeutral ? '#818c9e' : mixRgb(r, g, b, 10, 18, 36, 0.34),
    cDeep: isNeutral ? '#525c6d' : mixRgb(r, g, b, 6, 12, 26, 0.58),
  };
}

/**
 * Shared Canvas 2D renderer for all 4 studio-shaded 3D shapes
 * ('shaded-sphere', 'shaded-cuboid', 'shaded-cylinder', 'shaded-pyramid'),
 * used identically in both the interactive Editor and PDF / Live PDF Export.
 */
export function drawShaded3DShapeStroke(
  ctx: CanvasRenderingContext2D,
  s: StrokeObject
): boolean {
  if (
    (s.shapeType !== 'shaded-sphere' &&
      s.shapeType !== 'shaded-cuboid' &&
      s.shapeType !== 'shaded-cylinder' &&
      s.shapeType !== 'shaded-pyramid' &&
      s.shapeType !== 'shaded-floor' &&
      s.shapeType !== 'shaded-wedge' &&
      s.shapeType !== 'shaded-arrow') ||
    s.points.length < 4
  ) {
    return false;
  }

  const baseAlpha = s.opacity ?? 1;
  const fillTrans = Math.max(0, Math.min(95, s.fillTransparency ?? 0));
  // Respect Γεμάτο / Άδειο (fillStyle) & Διαφάνεια Γεμίσματος (0%..95%) for translucent glass-like 3D shading!
  const fillFactor =
    s.fillStyle === 'none'
      ? 0.14
      : Math.max(0.08, 1 - fillTrans / 100);
  const bodyAlpha = baseAlpha * fillFactor;
  const shadowFactor = 0.28 + 0.72 * fillFactor;
  const highlightAlpha = baseAlpha * (0.35 + 0.65 * fillFactor);
  const contourAlpha = baseAlpha * (0.36 + (1 - fillFactor) * 0.42);
  const { cSpec, cLight, cMid, cShade, cDeep } = buildShaded3DPalette(s.color);
  const contourColor = s.color || '#64748b';
  const contourWidth = Math.max(0.9, Math.min(1.8, (s.width || 2) * 0.5));

  // Helper: draw soft elliptical ground contact shadow at (sx, sy) with radii (srx, sry)
  const drawGroundShadow = (sx: number, sy: number, srx: number, sry: number, rot = 0) => {
    ctx.save();
    ctx.translate(sx, sy);
    if (rot) ctx.rotate(rot);
    ctx.scale(Math.max(4, srx), Math.max(2.5, sry));
    const shadowGrad = ctx.createRadialGradient(0, 0, 0.06, 0, 0, 1);
    shadowGrad.addColorStop(0, `rgba(15, 23, 42, ${(0.3 * baseAlpha * shadowFactor).toFixed(3)})`);
    shadowGrad.addColorStop(0.45, `rgba(15, 23, 42, ${(0.14 * baseAlpha * shadowFactor).toFixed(3)})`);
    shadowGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // ── 1. SHADED 3D SPHERE ───────────────────────────────────────────────────
  if (s.shapeType === 'shaded-sphere') {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of s.points) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const rx = (maxX - minX) * 0.5;
    const ry = (maxY - minY) * 0.5;
    if (rx < 2 || ry < 2) return false;
    const cx = (minX + maxX) * 0.5;
    const cy = (minY + maxY) * 0.5;

    ctx.save();
    ctx.setLineDash([]);
    drawGroundShadow(cx - rx * 0.22, cy + ry * 0.94, rx * 0.98, ry * 0.24);

    ctx.save();
    ctx.globalAlpha = bodyAlpha;
    ctx.translate(cx, cy);
    ctx.scale(rx, ry);
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.clip();

    const bodyGrad = ctx.createRadialGradient(0.32, -0.32, 0.03, 0.1, -0.08, 1.26);
    bodyGrad.addColorStop(0, cSpec);
    bodyGrad.addColorStop(0.2, cLight);
    bodyGrad.addColorStop(0.52, cMid);
    bodyGrad.addColorStop(0.8, cShade);
    bodyGrad.addColorStop(1, cDeep);
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(-1.1, -1.1, 2.2, 2.2);

    const bounceGrad = ctx.createRadialGradient(-0.68, 0.68, 0.04, -0.58, 0.58, 0.58);
    bounceGrad.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
    bounceGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = bounceGrad;
    ctx.fillRect(-1.1, -1.1, 2.2, 2.2);

    ctx.globalAlpha = highlightAlpha;
    const specGrad = ctx.createRadialGradient(0.34, -0.34, 0.01, 0.34, -0.34, 0.34);
    specGrad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
    specGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.28)');
    specGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = specGrad;
    ctx.fillRect(-1.1, -1.1, 2.2, 2.2);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = contourAlpha;
    ctx.strokeStyle = contourColor;
    ctx.lineWidth = contourWidth;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
    return true;
  }

  // Bilinear quad mapping on [q0, q1, q2, q3] so rotation & non-uniform stretch work seamlessly!
  const [q0, q1, q2, q3] = s.points;
  const bilerp = (u: number, v: number) => ({
    x:
      (1 - u) * (1 - v) * q0.x +
      u * (1 - v) * q1.x +
      u * v * q2.x +
      (1 - u) * v * q3.x,
    y:
      (1 - u) * (1 - v) * q0.y +
      u * (1 - v) * q1.y +
      u * v * q2.y +
      (1 - u) * v * q3.y,
  });
  const wLen = Math.hypot(q1.x - q0.x, q1.y - q0.y);
  const hLen = Math.hypot(q3.x - q0.x, q3.y - q0.y);
  if (wLen < 2 || hLen < 2) return false;
  const quadAngle = Math.atan2(q1.y - q0.y, q1.x - q0.x);

  const traceEllipseBilerp = (
    uc: number,
    vc: number,
    ru: number,
    rv: number,
    startAng: number,
    endAng: number,
    moveToFirst: boolean,
    steps = 40
  ) => {
    for (let i = 0; i <= steps; i++) {
      const ang = startAng + (endAng - startAng) * (i / steps);
      const pt = bilerp(uc + Math.cos(ang) * ru, vc + Math.sin(ang) * rv);
      if (i === 0 && moveToFirst) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
  };

  ctx.save();
  ctx.setLineDash([]);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const hasCustom3D =
    s.extrudeDx !== undefined ||
    s.extrudeDy !== undefined ||
    (s.shadingStyle3D !== undefined && s.shadingStyle3D !== 'studio') ||
    s.lightAngle3D !== undefined;

  // ── 2. SHADED 3D CUBOID / CUBE ────────────────────────────────────────────
  if (s.shapeType === 'shaded-cuboid') {
    const fTL = bilerp(0, 0.28);
    const fTR = bilerp(0.72, 0.28);
    const fBR = bilerp(0.72, 1.0);
    const fBL = bilerp(0, 1.0);
    const bTL = bilerp(0.28, 0);
    const bTR = bilerp(1.0, 0);
    const bBR = bilerp(1.0, 0.72);
    if (hasCustom3D) {
      const dx = s.extrudeDx ?? bTR.x - fTR.x;
      const dy = s.extrudeDy ?? bTR.y - fTR.y;
      ctx.restore();
      return drawPolyExtruded3D(ctx, [fTL, fTR, fBR, fBL], dx, dy, s);
    }

    const shCenter = bilerp(0.42, 0.99);
    drawGroundShadow(shCenter.x, shCenter.y, wLen * 0.56, hLen * 0.14, quadAngle);

    ctx.save();
    ctx.globalAlpha = bodyAlpha;

    // Top face (brightest — catches top-right light)
    const topGrad = ctx.createLinearGradient(bTR.x, bTR.y, fTL.x, fTL.y);
    topGrad.addColorStop(0, cSpec);
    topGrad.addColorStop(0.55, cLight);
    topGrad.addColorStop(1, cMid);
    ctx.fillStyle = topGrad;
    ctx.beginPath();
    ctx.moveTo(fTL.x, fTL.y);
    ctx.lineTo(bTL.x, bTL.y);
    ctx.lineTo(bTR.x, bTR.y);
    ctx.lineTo(fTR.x, fTR.y);
    ctx.closePath();
    ctx.fill();

    // Right face (medium-bright — side-lit from top-right)
    const rightGrad = ctx.createLinearGradient(bTR.x, bTR.y, fBR.x, fBR.y);
    rightGrad.addColorStop(0, cLight);
    rightGrad.addColorStop(0.55, cMid);
    rightGrad.addColorStop(1, cShade);
    ctx.fillStyle = rightGrad;
    ctx.beginPath();
    ctx.moveTo(fTR.x, fTR.y);
    ctx.lineTo(bTR.x, bTR.y);
    ctx.lineTo(bBR.x, bBR.y);
    ctx.lineTo(fBR.x, fBR.y);
    ctx.closePath();
    ctx.fill();

    // Front face (shaded side with smooth 3D falloff to bottom-left)
    const frontGrad = ctx.createLinearGradient(fTR.x, fTR.y, fBL.x, fBL.y);
    frontGrad.addColorStop(0, cMid);
    frontGrad.addColorStop(0.45, cShade);
    frontGrad.addColorStop(1, cDeep);
    ctx.fillStyle = frontGrad;
    ctx.beginPath();
    ctx.moveTo(fTL.x, fTL.y);
    ctx.lineTo(fTR.x, fTR.y);
    ctx.lineTo(fBR.x, fBR.y);
    ctx.lineTo(fBL.x, fBL.y);
    ctx.closePath();
    ctx.fill();

    // Crisp specular edge highlight along lit bevels (fTL->fTR->bTR and fTR->fBR)
    ctx.globalAlpha = highlightAlpha;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = Math.max(0.9, contourWidth * 0.85);
    ctx.beginPath();
    ctx.moveTo(fTL.x, fTL.y);
    ctx.lineTo(fTR.x, fTR.y);
    ctx.lineTo(bTR.x, bTR.y);
    ctx.moveTo(fTR.x, fTR.y);
    ctx.lineTo(fBR.x, fBR.y);
    ctx.stroke();

    // Subtle crisp contour
    ctx.globalAlpha = contourAlpha;
    ctx.strokeStyle = contourColor;
    ctx.lineWidth = contourWidth;
    ctx.beginPath();
    ctx.moveTo(fTL.x, fTL.y);
    ctx.lineTo(fTR.x, fTR.y);
    ctx.lineTo(fBR.x, fBR.y);
    ctx.lineTo(fBL.x, fBL.y);
    ctx.closePath();
    ctx.moveTo(fTL.x, fTL.y);
    ctx.lineTo(bTL.x, bTL.y);
    ctx.lineTo(bTR.x, bTR.y);
    ctx.lineTo(bBR.x, bBR.y);
    ctx.lineTo(fBR.x, fBR.y);
    ctx.moveTo(fTR.x, fTR.y);
    ctx.lineTo(bTR.x, bTR.y);
    ctx.stroke();

    ctx.restore();
    ctx.restore();
    return true;
  }

  // ── 3. SHADED 3D CYLINDER ─────────────────────────────────────────────────
  if (s.shapeType === 'shaded-cylinder') {
    const shCenter = bilerp(0.42, 0.96);
    drawGroundShadow(shCenter.x, shCenter.y, wLen * 0.56, hLen * 0.14, quadAngle);

    const pLeftMid = bilerp(0, 0.5);
    const pRightMid = bilerp(1, 0.5);

    ctx.save();
    ctx.globalAlpha = bodyAlpha;

    // Cylindrical body with smooth left-to-right 3D highlight wrap
    const bodyGrad = ctx.createLinearGradient(pLeftMid.x, pLeftMid.y, pRightMid.x, pRightMid.y);
    bodyGrad.addColorStop(0.0, cShade);
    bodyGrad.addColorStop(0.16, cDeep);
    bodyGrad.addColorStop(0.44, cMid);
    bodyGrad.addColorStop(0.7, cLight);
    bodyGrad.addColorStop(0.83, cSpec);
    bodyGrad.addColorStop(1.0, cMid);
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    traceEllipseBilerp(0.5, 0.16, 0.5, 0.16, Math.PI, 0, true);
    traceEllipseBilerp(0.5, 0.84, 0.5, 0.16, 0, Math.PI, false);
    ctx.closePath();
    ctx.fill();

    // Top flat cap ellipse (bright, gently shaded from top-right to front-left)
    const capTR = bilerp(0.82, 0.04);
    const capBL = bilerp(0.18, 0.28);
    const capGrad = ctx.createLinearGradient(capTR.x, capTR.y, capBL.x, capBL.y);
    capGrad.addColorStop(0, cSpec);
    capGrad.addColorStop(0.55, cLight);
    capGrad.addColorStop(1, cMid);
    ctx.fillStyle = capGrad;
    ctx.beginPath();
    traceEllipseBilerp(0.5, 0.16, 0.5, 0.16, 0, Math.PI * 2, true);
    ctx.closePath();
    ctx.fill();

    // Specular rim highlight along front lip of top ellipse
    ctx.globalAlpha = highlightAlpha;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = Math.max(0.9, contourWidth * 0.85);
    ctx.beginPath();
    traceEllipseBilerp(0.5, 0.16, 0.5, 0.16, 0.12, Math.PI - 0.12, true);
    ctx.stroke();

    // Subtle crisp contour
    ctx.globalAlpha = contourAlpha;
    ctx.strokeStyle = contourColor;
    ctx.lineWidth = contourWidth;
    ctx.beginPath();
    traceEllipseBilerp(0.5, 0.16, 0.5, 0.16, 0, Math.PI * 2, true);
    const pTopL = bilerp(0, 0.16);
    const pBotL = bilerp(0, 0.84);
    const pTopR = bilerp(1, 0.16);
    const pBotR = bilerp(1, 0.84);
    ctx.moveTo(pTopL.x, pTopL.y);
    ctx.lineTo(pBotL.x, pBotL.y);
    traceEllipseBilerp(0.5, 0.84, 0.5, 0.16, Math.PI, 0, false);
    ctx.lineTo(pTopR.x, pTopR.y);
    ctx.stroke();

    ctx.restore();
    ctx.restore();
    return true;
  }

  // ── 5. SHADED 3D STUDIO FLOOR / PLATFORM ('shaded-floor') ───────────────────
  if (s.shapeType === 'shaded-floor') {
    const pBL = bilerp(0.02, 0.78);
    const pBR = bilerp(0.86, 0.78);
    const pTR = bilerp(0.98, 0.22);
    const pTL = bilerp(0.14, 0.22);
    const slabH = Math.max(4, Math.min(14, hLen * 0.22));
    const pBLb = { x: pBL.x, y: pBL.y + slabH };
    const pBRb = { x: pBR.x, y: pBR.y + slabH };
    const pTRb = { x: pTR.x, y: pTR.y + slabH };
    if (hasCustom3D) {
      const dx = s.extrudeDx ?? pTR.x - pBR.x;
      const dy = s.extrudeDy ?? pTR.y - pBR.y;
      ctx.restore();
      return drawPolyExtruded3D(ctx, [pBL, pBR, pBRb, pBLb], dx, dy, s);
    }

    const shC = bilerp(0.5, 0.92);
    drawGroundShadow(shC.x, shC.y + slabH * 0.4, wLen * 0.5, Math.max(6, slabH * 0.9), quadAngle);

    ctx.save();
    ctx.globalAlpha = bodyAlpha;
    const topG = ctx.createLinearGradient(pTL.x, pTL.y, pBR.x, pBR.y);
    topG.addColorStop(0, cSpec);
    topG.addColorStop(0.55, cLight);
    topG.addColorStop(1, cMid);
    ctx.fillStyle = topG;
    ctx.beginPath();
    ctx.moveTo(pTL.x, pTL.y);
    ctx.lineTo(pTR.x, pTR.y);
    ctx.lineTo(pBR.x, pBR.y);
    ctx.lineTo(pBL.x, pBL.y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = cShade;
    ctx.beginPath();
    ctx.moveTo(pBL.x, pBL.y);
    ctx.lineTo(pBR.x, pBR.y);
    ctx.lineTo(pBRb.x, pBRb.y);
    ctx.lineTo(pBLb.x, pBLb.y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = cDeep;
    ctx.beginPath();
    ctx.moveTo(pBR.x, pBR.y);
    ctx.lineTo(pTR.x, pTR.y);
    ctx.lineTo(pTRb.x, pTRb.y);
    ctx.lineTo(pBRb.x, pBRb.y);
    ctx.closePath();
    ctx.fill();

    ctx.globalAlpha = highlightAlpha;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = Math.max(0.9, contourWidth * 0.85);
    ctx.beginPath();
    ctx.moveTo(pBL.x, pBL.y);
    ctx.lineTo(pBR.x, pBR.y);
    ctx.lineTo(pTR.x, pTR.y);
    ctx.stroke();

    ctx.globalAlpha = contourAlpha;
    ctx.strokeStyle = contourColor;
    ctx.lineWidth = Math.max(0.8, contourWidth * 0.8);
    ctx.beginPath();
    ctx.moveTo(pTL.x, pTL.y);
    ctx.lineTo(pTR.x, pTR.y);
    ctx.lineTo(pTRb.x, pTRb.y);
    ctx.lineTo(pBRb.x, pBRb.y);
    ctx.lineTo(pBLb.x, pBLb.y);
    ctx.lineTo(pBL.x, pBL.y);
    ctx.closePath();
    ctx.moveTo(pBL.x, pBL.y);
    ctx.lineTo(pBR.x, pBR.y);
    ctx.lineTo(pTR.x, pTR.y);
    ctx.stroke();

    ctx.restore();
    ctx.restore();
    return true;
  }

  // ── 6. SHADED 3D INCLINED PLANE / WEDGE ('shaded-wedge') ──────────────────
  if (s.shapeType === 'shaded-wedge') {
    const fBL = bilerp(0.04, 0.94);
    const fBR = bilerp(0.76, 0.94);
    const fTL = bilerp(0.04, 0.28);
    const bTL = bilerp(0.28, 0.08);
    const bBR = bilerp(0.96, 0.74);
    if (hasCustom3D) {
      const dx = s.extrudeDx ?? bTL.x - fTL.x;
      const dy = s.extrudeDy ?? bTL.y - fTL.y;
      ctx.restore();
      return drawPolyExtruded3D(ctx, [fBL, fBR, fTL], dx, dy, s);
    }

    const shC = bilerp(0.5, 0.95);
    drawGroundShadow(shC.x, shC.y, wLen * 0.5, Math.max(7, hLen * 0.1), quadAngle);

    ctx.save();
    ctx.globalAlpha = bodyAlpha;
    const slopeG = ctx.createLinearGradient(bTL.x, bTL.y, fBR.x, fBR.y);
    slopeG.addColorStop(0, cSpec);
    slopeG.addColorStop(0.55, cLight);
    slopeG.addColorStop(1, cMid);
    ctx.fillStyle = slopeG;
    ctx.beginPath();
    ctx.moveTo(fTL.x, fTL.y);
    ctx.lineTo(bTL.x, bTL.y);
    ctx.lineTo(bBR.x, bBR.y);
    ctx.lineTo(fBR.x, fBR.y);
    ctx.closePath();
    ctx.fill();

    const sideG = ctx.createLinearGradient(fTL.x, fTL.y, fBR.x, fBR.y);
    sideG.addColorStop(0, cMid);
    sideG.addColorStop(0.5, cShade);
    sideG.addColorStop(1, cDeep);
    ctx.fillStyle = sideG;
    ctx.beginPath();
    ctx.moveTo(fBL.x, fBL.y);
    ctx.lineTo(fBR.x, fBR.y);
    ctx.lineTo(fTL.x, fTL.y);
    ctx.closePath();
    ctx.fill();

    ctx.globalAlpha = highlightAlpha;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = Math.max(0.9, contourWidth * 0.85);
    ctx.beginPath();
    ctx.moveTo(fTL.x, fTL.y);
    ctx.lineTo(fBR.x, fBR.y);
    ctx.stroke();

    ctx.globalAlpha = contourAlpha;
    ctx.strokeStyle = contourColor;
    ctx.lineWidth = contourWidth;
    ctx.beginPath();
    ctx.moveTo(fBL.x, fBL.y);
    ctx.lineTo(fBR.x, fBR.y);
    ctx.lineTo(bBR.x, bBR.y);
    ctx.lineTo(bTL.x, bTL.y);
    ctx.lineTo(fTL.x, fTL.y);
    ctx.closePath();
    ctx.moveTo(fTL.x, fTL.y);
    ctx.lineTo(fBR.x, fBR.y);
    ctx.stroke();

    ctx.restore();
    ctx.restore();
    return true;
  }

  // ── 7. SHADED 3D FORCE VECTOR ARROW ('shaded-arrow') ──────────────────────
  if (s.shapeType === 'shaded-arrow') {
    const p1 = bilerp(0.04, 0.34);
    const p2 = bilerp(0.66, 0.34);
    const p3 = bilerp(0.66, 0.1);
    const pTip = bilerp(0.96, 0.5);
    const p5 = bilerp(0.66, 0.9);
    const p6 = bilerp(0.66, 0.66);
    const p7 = bilerp(0.04, 0.66);

    ctx.save();
    ctx.globalAlpha = bodyAlpha * 0.25;
    ctx.translate(2, 4);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.lineTo(pTip.x, pTip.y);
    ctx.lineTo(p5.x, p5.y);
    ctx.lineTo(p6.x, p6.y);
    ctx.lineTo(p7.x, p7.y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = bodyAlpha;
    const arrG = ctx.createLinearGradient(p3.x, p3.y, p5.x, p5.y);
    arrG.addColorStop(0, cSpec);
    arrG.addColorStop(0.45, cMid);
    arrG.addColorStop(1, cDeep);
    ctx.fillStyle = arrG;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.lineTo(pTip.x, pTip.y);
    ctx.lineTo(p5.x, p5.y);
    ctx.lineTo(p6.x, p6.y);
    ctx.lineTo(p7.x, p7.y);
    ctx.closePath();
    ctx.fill();

    ctx.globalAlpha = contourAlpha;
    ctx.strokeStyle = contourColor;
    ctx.lineWidth = Math.max(0.9, contourWidth * 0.9);
    ctx.stroke();

    ctx.restore();
    ctx.restore();
    return true;
  }

  // ── 4. SHADED 3D PYRAMID ──────────────────────────────────────────────────
  const pApex = bilerp(0.5, 0);
  const pLeft = bilerp(0, 0.76);
  const pFront = bilerp(0.5, 1.0);
  const pRight = bilerp(1.0, 0.76);

  const shCenter = bilerp(0.38, 0.94);
  drawGroundShadow(shCenter.x, shCenter.y, wLen * 0.54, hLen * 0.14, quadAngle);

  ctx.save();
  ctx.globalAlpha = bodyAlpha;

  // Left face (in shadow — rich 3D depth)
  const leftGrad = ctx.createLinearGradient(pApex.x, pApex.y, pLeft.x, pFront.y);
  leftGrad.addColorStop(0, cMid);
  leftGrad.addColorStop(0.42, cShade);
  leftGrad.addColorStop(1, cDeep);
  ctx.fillStyle = leftGrad;
  ctx.beginPath();
  ctx.moveTo(pApex.x, pApex.y);
  ctx.lineTo(pLeft.x, pLeft.y);
  ctx.lineTo(pFront.x, pFront.y);
  ctx.closePath();
  ctx.fill();

  // Right face (bright — catches direct top-right light)
  const rightGrad = ctx.createLinearGradient(pApex.x, pApex.y, pRight.x, pFront.y);
  rightGrad.addColorStop(0, cSpec);
  rightGrad.addColorStop(0.45, cLight);
  rightGrad.addColorStop(1, cMid);
  ctx.fillStyle = rightGrad;
  ctx.beginPath();
  ctx.moveTo(pApex.x, pApex.y);
  ctx.lineTo(pFront.x, pFront.y);
  ctx.lineTo(pRight.x, pRight.y);
  ctx.closePath();
  ctx.fill();

  // Crisp highlight along front central ridge (pApex -> pFront)
  ctx.globalAlpha = highlightAlpha;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.68)';
  ctx.lineWidth = Math.max(0.9, contourWidth * 0.85);
  ctx.beginPath();
  ctx.moveTo(pApex.x, pApex.y);
  ctx.lineTo(pFront.x, pFront.y);
  ctx.stroke();

  // Subtle crisp contour
  ctx.globalAlpha = contourAlpha;
  ctx.strokeStyle = contourColor;
  ctx.lineWidth = contourWidth;
  ctx.beginPath();
  ctx.moveTo(pApex.x, pApex.y);
  ctx.lineTo(pLeft.x, pLeft.y);
  ctx.lineTo(pFront.x, pFront.y);
  ctx.lineTo(pRight.x, pRight.y);
  ctx.closePath();
  ctx.moveTo(pApex.x, pApex.y);
  ctx.lineTo(pFront.x, pFront.y);
  ctx.stroke();

  ctx.restore();
  ctx.restore();
  return true;
}

/** Backwards-compatible alias for shaded sphere rendering. */
export function drawShadedSphereStroke(
  ctx: CanvasRenderingContext2D,
  s: StrokeObject
): boolean {
  return drawShaded3DShapeStroke(ctx, s);
}









