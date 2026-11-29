import type { BezierPoint, ShapePresetType, StrokeObject } from '../../types/note';
import { distance, perpendicularDistance, rdpSimplify, smoothStrokeToBezier } from './coreStrokePrimitives';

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
