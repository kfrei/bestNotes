import type { BezierPoint, StrokeObject } from '../../types/note';

/**
 * Prepares the strokes of a generated math diagram for progressive drawing animation:
 * - Closed contour loops (e.g. heart curve) are rotated so point 0 is at the top peak (minimum y).
 * - Open curves / lines are oriented left-to-right (or top-to-bottom if vertical).
 */
export function prepareMathGraphStrokesForAnimation(strokes: StrokeObject[]): StrokeObject[] {
  return strokes.map((s) => {
    if (!s.id.includes('-crv-') || s.shapeType === 'ellipse' || s.shapeType === 'circle') {
      return s;
    }
    const pts = s.points;
    if (pts.length < 2) return s;

    // Check if closed contour loop (start and end within 18px)
    const isClosedLoop =
      pts.length >= 6 &&
      Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y) <= 18;

    if (isClosedLoop) {
      let topIdx = 0;
      let minY = Infinity;
      for (let i = 0; i < pts.length; i++) {
        if (pts[i].y < minY) {
          minY = pts[i].y;
          topIdx = i;
        }
      }
      const corePts =
        Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y) < 2
          ? pts.slice(0, -1)
          : pts;
      const safeTopIdx = Math.min(topIdx, corePts.length - 1);
      const rotated = [
        ...corePts.slice(safeTopIdx),
        ...corePts.slice(0, safeTopIdx),
        { ...corePts[safeTopIdx] },
      ];
      return { ...s, points: rotated };
    }

    // For open curves / lines, ensure left-to-right drawing direction
    const first = pts[0];
    const last = pts[pts.length - 1];
    if (first.x > last.x + 2) {
      return { ...s, points: [...pts].reverse() };
    }
    return s;
  });
}

export interface MathGraphPenTipState {
  x: number;
  y: number;
  tiltDeg: number;
  opacity: number;
}

/**
 * Computes both the intermediate `StrokeObject[]` frame and the synchronized hand-pen nib position
 * (`penTip`) at `elapsedMs` (out of `totalDurationMs`, default 2840ms):
 * 1. 0ms - 350ms: Hand draws the horizontal X-axis (`-axx`) from left to right.
 * 2. 350ms - 700ms: Hand draws the vertical Y-axis (`-axy`) from bottom to top (total axes = 0.7s).
 * 3. 700ms - 2700ms: Hand draws each curve stroke (`-crv-`) sequentially from start to end (total graph = 2.0s)
 *    so the pen nib coincides with the exact point being drawn at every instant.
 * 4. 2350ms - 2840ms: Smooth fade-in of dashed projection guides and quantitative tick marks, while the hand lifts off.
 */
export function computeMathGraphAnimationFrameWithPen(
  preparedStrokes: StrokeObject[],
  elapsedMs: number,
  totalDurationMs = 2840
): { strokes: StrokeObject[]; penTip: MathGraphPenTipState | null } {
  if (elapsedMs >= totalDurationMs) {
    return { strokes: preparedStrokes, penTip: null };
  }

  const xAxisEndMs = 350;
  const yAxisEndMs = 700;
  const curveStartMs = 700;
  const curveEndMs = 2700;
  const curveDrawDuration = curveEndMs - curveStartMs;
  const guidesStartMs = 2350;
  const guidesFadeDuration = Math.max(1, totalDurationMs - guidesStartMs);

  const easeInOut = (u: number) => {
    const c = Math.min(1, Math.max(0, u));
    return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
  };

  const xAxisU = easeInOut(elapsedMs / xAxisEndMs);
  const yAxisU = easeInOut((elapsedMs - xAxisEndMs) / (yAxisEndMs - xAxisEndMs));
  const rawCurveTotalU = Math.min(1, Math.max(0, (elapsedMs - curveStartMs) / curveDrawDuration));
  const guidesAlpha = Math.min(1, Math.max(0, (elapsedMs - guidesStartMs) / guidesFadeDuration));

  const curveStrokes = preparedStrokes.filter((s) => s.id.includes('-crv-'));
  const numCurves = Math.max(1, curveStrokes.length);
  const curveIndexMap = new Map<string, number>();
  curveStrokes.forEach((cs, idx) => curveIndexMap.set(cs.id, idx));

  const out: StrokeObject[] = [];
  let penTip: MathGraphPenTipState | null = null;
  let lastCurveEndPt: { x: number; y: number } | null = null;

  const sliceStrokeWithTip = (
    s: StrokeObject,
    progress: number
  ): { stroke: StrokeObject | null; tip: { x: number; y: number; dx: number; dy: number } | null } => {
    // Circle or Ellipse: sweep clockwise starting from top peak (theta = -pi/2)
    if ((s.shapeType === 'ellipse' || s.shapeType === 'circle') && s.points.length >= 4) {
      const topPt = s.points[0];
      const rightPt = s.points[1];
      const botPt = s.points[2];
      const leftPt = s.points[3];
      const cx = (rightPt.x + leftPt.x) / 2;
      const cy = (botPt.y + topPt.y) / 2;
      const rx = Math.abs(rightPt.x - leftPt.x) / 2;
      const ry = Math.abs(botPt.y - topPt.y) / 2;
      if (progress <= 0.004) {
        return {
          stroke: null,
          tip: { x: topPt.x, y: topPt.y, dx: 1, dy: 0 },
        };
      }
      if (progress >= 0.998) {
        return {
          stroke: s,
          tip: { x: topPt.x, y: topPt.y, dx: 1, dy: 0 },
        };
      }
      const steps = Math.max(4, Math.ceil(76 * progress));
      const maxAngle = Math.PI * 2 * progress;
      const arcPts: BezierPoint[] = [];
      for (let i = 0; i <= steps; i++) {
        const theta = -Math.PI / 2 + (maxAngle * i) / steps;
        arcPts.push({
          x: cx + rx * Math.cos(theta),
          y: cy + ry * Math.sin(theta),
          pressure: 0.7,
        });
      }
      const endTheta = -Math.PI / 2 + maxAngle;
      const last = arcPts[arcPts.length - 1];
      return {
        stroke: {
          ...s,
          isShape: false,
          shapeType: undefined,
          points: arcPts,
        },
        tip: {
          x: last.x,
          y: last.y,
          dx: -rx * Math.sin(endTheta),
          dy: ry * Math.cos(endTheta),
        },
      };
    }

    const pts = s.points;
    if (pts.length === 2) {
      const p0 = pts[0];
      const p1 = pts[1];
      if (progress <= 0.004) {
        return {
          stroke: null,
          tip: { x: p0.x, y: p0.y, dx: p1.x - p0.x, dy: p1.y - p0.y },
        };
      }
      if (progress >= 0.998) {
        return {
          stroke: s,
          tip: { x: p1.x, y: p1.y, dx: p1.x - p0.x, dy: p1.y - p0.y },
        };
      }
      const tx = p0.x + (p1.x - p0.x) * progress;
      const ty = p0.y + (p1.y - p0.y) * progress;
      return {
        stroke: {
          ...s,
          arrowEnd: progress > 0.88 ? s.arrowEnd : false,
          points: [
            p0,
            {
              x: tx,
              y: ty,
              pressure: 0.7,
            },
          ],
        },
        tip: { x: tx, y: ty, dx: p1.x - p0.x, dy: p1.y - p0.y },
      };
    }

    if (pts.length > 2) {
      if (progress <= 0.004) {
        return {
          stroke: null,
          tip: {
            x: pts[0].x,
            y: pts[0].y,
            dx: pts[1].x - pts[0].x,
            dy: pts[1].y - pts[0].y,
          },
        };
      }
      const cumLen: number[] = [0];
      let totalLen = 0;
      for (let i = 1; i < pts.length; i++) {
        totalLen += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
        cumLen.push(totalLen);
      }
      if (totalLen <= 1e-4 || progress >= 0.998) {
        const last = pts[pts.length - 1];
        const prev = pts[Math.max(0, pts.length - 2)];
        return {
          stroke: s,
          tip: { x: last.x, y: last.y, dx: last.x - prev.x, dy: last.y - prev.y },
        };
      }
      const targetLen = totalLen * progress;
      const slicedPts: BezierPoint[] = [pts[0]];
      let segDx = pts[1].x - pts[0].x;
      let segDy = pts[1].y - pts[0].y;
      for (let i = 1; i < pts.length; i++) {
        if (cumLen[i] <= targetLen) {
          slicedPts.push(pts[i]);
          segDx = pts[i].x - pts[i - 1].x;
          segDy = pts[i].y - pts[i - 1].y;
        } else {
          const segLen = cumLen[i] - cumLen[i - 1];
          const frac = segLen > 1e-5 ? (targetLen - cumLen[i - 1]) / segLen : 1;
          segDx = pts[i].x - pts[i - 1].x;
          segDy = pts[i].y - pts[i - 1].y;
          slicedPts.push({
            x: pts[i - 1].x + segDx * frac,
            y: pts[i - 1].y + segDy * frac,
            pressure: 0.7,
          });
          break;
        }
      }
      const last = slicedPts[slicedPts.length - 1];
      return {
        stroke: slicedPts.length >= 2 ? { ...s, points: slicedPts } : null,
        tip: {
          x: last.x,
          y: last.y,
          dx: segDx,
          dy: segDy,
        },
      };
    }

    return { stroke: s, tip: null };
  };

  for (const s of preparedStrokes) {
    const isXAxis = s.id.includes('-axx');
    const isYAxis = s.id.includes('-axy');
    const isLegacyAxisLabel = /-lblx|-lbly|-ly-|-lx-|-lt-/.test(s.id);
    const isCurve = s.id.includes('-crv-');

    if (isXAxis) {
      const { stroke, tip } = sliceStrokeWithTip(s, xAxisU);
      if (stroke) out.push(stroke);
      if (elapsedMs < xAxisEndMs && tip) {
        penTip = {
          x: tip.x,
          y: tip.y,
          tiltDeg: 0,
          opacity: 1,
        };
      }
      continue;
    }

    if (isYAxis) {
      if (elapsedMs < xAxisEndMs) continue;
      const { stroke, tip } = sliceStrokeWithTip(s, yAxisU);
      if (stroke) out.push(stroke);
      if (elapsedMs >= xAxisEndMs && elapsedMs < yAxisEndMs && tip) {
        penTip = {
          x: tip.x,
          y: tip.y,
          tiltDeg: 0,
          opacity: 1,
        };
      }
      continue;
    }

    if (isLegacyAxisLabel) {
      if (elapsedMs >= xAxisEndMs) {
        out.push(s);
      }
      continue;
    }

    if (isCurve) {
      if (elapsedMs < curveStartMs) continue;
      const cIdx = curveIndexMap.get(s.id) ?? 0;
      const segStart = cIdx / numCurves;
      const segEnd = (cIdx + 1) / numCurves;

      if (rawCurveTotalU <= segStart) {
        if (!penTip && cIdx === 0) {
          const { tip } = sliceStrokeWithTip(s, 0);
          if (tip) {
            penTip = { x: tip.x, y: tip.y, tiltDeg: 0, opacity: 1 };
          }
        }
        continue;
      }
      if (rawCurveTotalU >= segEnd) {
        out.push(s);
        const { tip } = sliceStrokeWithTip(s, 1);
        if (tip) lastCurveEndPt = { x: tip.x, y: tip.y };
        continue;
      }

      const localRawU = (rawCurveTotalU - segStart) / Math.max(1e-5, segEnd - segStart);
      const localProgress = easeInOut(localRawU);
      const { stroke, tip } = sliceStrokeWithTip(s, localProgress);
      if (stroke) out.push(stroke);
      if (tip) {
        lastCurveEndPt = { x: tip.x, y: tip.y };
        penTip = {
          x: tip.x,
          y: tip.y,
          tiltDeg: 0,
          opacity: 1,
        };
      }
      continue;
    }

    // Dashed Projection Guides & Quantitative Tick Marks
    if (guidesAlpha > 0.01) {
      out.push(guidesAlpha >= 0.995 ? s : { ...s, opacity: (s.opacity ?? 1) * guidesAlpha });
    }
  }

  // Smooth lift-off fade after the curve finishes (2600ms .. 2740ms)
  if (!penTip && elapsedMs >= curveEndMs && elapsedMs < totalDurationMs && lastCurveEndPt) {
    const fadeOut = Math.max(0, 1 - (elapsedMs - curveEndMs) / Math.max(1, totalDurationMs - curveEndMs));
    if (fadeOut > 0.02) {
      penTip = {
        x: lastCurveEndPt.x + (1 - fadeOut) * 6,
        y: lastCurveEndPt.y - (1 - fadeOut) * 6,
        tiltDeg: 0,
        opacity: fadeOut,
      };
    }
  }

  return { strokes: out, penTip };
}

export function computeMathGraphAnimationFrame(
  preparedStrokes: StrokeObject[],
  elapsedMs: number,
  totalDurationMs = 2840
): StrokeObject[] {
  return computeMathGraphAnimationFrameWithPen(preparedStrokes, elapsedMs, totalDurationMs).strokes;
}


