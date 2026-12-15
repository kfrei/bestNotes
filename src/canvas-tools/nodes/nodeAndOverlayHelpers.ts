import type React from "react";
import { BezierPoint, FillStyleType, NotePage, Notebook, StrokeObject, TextObject, getEffectivePaperColor, getPageLogicalHeight, getPageLogicalWidth, isDarkPaperColor } from "../../types/note";
import { HeatSimConfig, createHeatObjectFromRecognition, renderHeatSimulation } from "../../simulations";
import { computeFreehandKeyNodeIndices, convertOpenStrokeToBezierSplinePoints, createPhysicsStencilStrokes, distance, eraseStrokeByCircle, getCubicSegmentControlPoints, recognizeAndSnapShape, recomputeAutoSmoothHandles } from "../../utils/geometryAndAlgorithms";
import { getMonotonicIsoTimestamp } from "../../services/storage";
import type { ParallelSnapGuide } from "../../canvas-tools/geometry/computeParallelNodeSnap";
import { tc, tCanvasDict } from "../../i18n/canvasLocale";

export interface createRenderLiveOverlayStrokeCtx {
  activePage: NotePage;
  [key: string]: any;
}

export function createRenderLiveOverlayStroke(fnCtx: createRenderLiveOverlayStrokeCtx) {
  const {
    activeCanvasRef,
    activeCtxRef,
    activeLayerId,
    activePage,
    activeTool,
    arrowEnd,
    currentStrokePtsRef,
    drawStrokeOnContext,
    fillStyle,
    fillTransparency,
    isTvReceiverModeRef,
    lastWetInkBroadcastMsRef,
    lineStyle,
    liveTvSenderRef,
    penSubType,
    shapePreset,
    snappedCurrentStrokeRef,
    strokeColor,
    strokeWidth,
    waveGuideColor,
    CANVAS_DPR
  } = fnCtx;

  const renderLiveOverlayStroke = () => {
    const c = activeCanvasRef.current;
    const ctx = activeCtxRef.current;
    if (!c || !ctx) return;
    ctx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);
    ctx.clearRect(0, 0, c.width / CANVAS_DPR, c.height / CANVAS_DPR);

    if (
      activeTool === 'shape' &&
      (shapePreset === 'axes' ||
        shapePreset === 'wave-axes' ||
        shapePreset === 'bulb' ||
        shapePreset === 'battery' ||
        shapePreset === 'voltage-source' ||
        shapePreset === 'inclined-plane' ||
        shapePreset === 'switch' ||
        shapePreset === 'fan' ||
        shapePreset === 'ammeter' ||
        shapePreset === 'voltmeter') &&
      currentStrokePtsRef.current.length >= 2
    ) {
      let minX = Infinity,
        minY = Infinity,
        maxX = -Infinity,
        maxY = -Infinity;
      for (const p of currentStrokePtsRef.current) {
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
      }
      const minW =
        shapePreset === 'bulb'
          ? 104
          : shapePreset === 'switch' || shapePreset === 'fan'
            ? 84
            : shapePreset === 'ammeter' || shapePreset === 'voltmeter'
              ? 76
              : shapePreset === 'battery' || shapePreset === 'voltage-source'
                ? 96
                : shapePreset === 'inclined-plane'
                  ? 130
                  : 120;
      const minH =
        shapePreset === 'bulb'
          ? 88
          : shapePreset === 'switch'
            ? 48
            : shapePreset === 'fan'
              ? 68
              : shapePreset === 'ammeter' || shapePreset === 'voltmeter'
                ? 76
                : shapePreset === 'battery'
                  ? 52
                  : shapePreset === 'voltage-source'
                    ? 68
                    : shapePreset === 'inclined-plane'
                      ? 90
                      : shapePreset === 'wave-axes'
                        ? 110
                        : 65;
      const w = Math.max(minW, maxX - minX);
      const h = Math.max(minH, maxY - minY);
      const previewStencils = createPhysicsStencilStrokes(
        shapePreset,
        minX,
        minY,
        w,
        h,
        strokeColor,
        activeLayerId,
        waveGuideColor,
        true,
        strokeWidth || 2.0
      );
      for (const st of previewStencils) {
        drawStrokeOnContext(ctx, st);
      }
      return;
    }

    if (
      activeTool === 'shape' &&
      (shapePreset === 'burner' ||
        shapePreset === 'tripod' ||
        shapePreset === 'beaker' ||
        shapePreset === 'wide-basin' ||
        shapePreset === 'flask' ||
        shapePreset === 'thermometer') &&
      currentStrokePtsRef.current.length >= 2
    ) {
      let minX = Infinity,
        minY = Infinity,
        maxX = -Infinity,
        maxY = -Infinity;
      for (const p of currentStrokePtsRef.current) {
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
      }
      const rawW = maxX - minX;
      const rawH = maxY - minY;
      const defDims: Record<string, { w: number; h: number }> = {
        burner: { w: 70, h: 110 },
        tripod: { w: 120, h: 140 },
        beaker: { w: 110, h: 130 },
        'wide-basin': { w: 200, h: 90 },
        flask: { w: 110, h: 140 },
        thermometer: { w: 24, h: 160 },
      };
      const def = defDims[shapePreset] || { w: 100, h: 120 };
      const w = Math.max(def.w, rawW);
      const h = Math.max(def.h, rawH);
      const previewObj = createHeatObjectFromRecognition(
        shapePreset,
        { minX, minY, maxX: minX + w, maxY: minY + h },
        'overlay-preview'
      );
      const previewSim: HeatSimConfig = {
        id: 'overlay-preview-sim',
        name: 'Preview',
        objects: [previewObj],
        elapsedSec: 0,
        isRunning: false,
        graph: { visible: false, x: 0, y: 0, width: 260, height: 180 },
        history: [],
      };
      ctx.save();
      ctx.globalAlpha = 0.85;
      renderHeatSimulation(ctx, previewSim, {
        isDark: isDarkPaperColor(getEffectivePaperColor(activePage)),
      });
      ctx.restore();
      return;
    }

    const liveForcedShape =
      !snappedCurrentStrokeRef.current &&
      activeTool === 'shape' &&
      shapePreset !== 'auto' &&
      shapePreset !== 'axes' &&
      shapePreset !== 'wave-axes' &&
      shapePreset !== 'bulb' &&
      shapePreset !== 'battery' &&
      shapePreset !== 'voltage-source' &&
      shapePreset !== 'inclined-plane' &&
      shapePreset !== 'switch' &&
      shapePreset !== 'fan' &&
      shapePreset !== 'ammeter' &&
      shapePreset !== 'voltmeter' &&
      shapePreset !== 'burner' &&
      shapePreset !== 'tripod' &&
      shapePreset !== 'beaker' &&
      shapePreset !== 'wide-basin' &&
      shapePreset !== 'flask' &&
      shapePreset !== 'thermometer' &&
      currentStrokePtsRef.current.length >= 2
        ? recognizeAndSnapShape(currentStrokePtsRef.current, shapePreset)
        : null;
    const activeSnap = snappedCurrentStrokeRef.current || liveForcedShape;

    const pts = activeSnap ? activeSnap.points : currentStrokePtsRef.current;
    if (pts.length === 0) return;

    // Show shape fill when shape is completed/snapped OR when actively drawing a preset shape in the Shape tool.
    // In Pen/Pencil mode, if a shape is formed via Hold-to-Snap (snappedCurrentStrokeRef.current), auto-fill it with color while Pen stays in 'none'!
    const isCompletedShape = Boolean(activeSnap);
    const snapType = activeSnap?.shapeType;
    const isFillableSnapShape =
      isCompletedShape &&
      snapType !== 'line' &&
      snapType !== 'arrow' &&
      snapType !== 'double-arrow' &&
      snapType !== 'resistor' &&
      snapType !== 'spring' &&
      snapType !== 'sine' &&
      snapType !== 'cosine' &&
      snapType !== 'parabola' &&
      snapType !== 'hyperbola' &&
      snapType !== 'arc' &&
      snapType !== 'title-box';
    const isTitleBoxSnap = isCompletedShape && snapType === 'title-box';
    const liveFillStyle: FillStyleType = isTitleBoxSnap
      ? 'solid'
      : isFillableSnapShape
        ? fillStyle
        : 'none';
    const previewStroke: StrokeObject = {
      id: 'live',
      tool: activeTool === 'highlighter' ? 'highlighter' : activeTool === 'pencil' ? 'pencil' : 'pen',
      color: strokeColor,
      fillColor: liveFillStyle !== 'none' ? strokeColor : undefined,
      fillStyle: liveFillStyle,
      fillTransparency: isTitleBoxSnap ? 90 : fillTransparency,
      width: activeTool === 'highlighter' ? Math.max(16, strokeWidth * 4.5) : strokeWidth,
      opacity: activeTool === 'highlighter' ? 0.42 : 1,
      lineStyle,
      arrowStart: shapePreset === 'double-arrow',
      arrowEnd: arrowEnd || shapePreset === 'arrow' || shapePreset === 'double-arrow',
      points: pts,
      layerId: activeLayerId,
      isShape: isCompletedShape,
      shapeType: activeSnap?.shapeType,
    };
    drawStrokeOnContext(ctx, previewStroke);
    if (!isTvReceiverModeRef.current && liveTvSenderRef.current) {
      const now = performance.now();
      if (now - lastWetInkBroadcastMsRef.current >= 16) {
        lastWetInkBroadcastMsRef.current = now;
        liveTvSenderRef.current.sendLiveInk({
          active: pts.length > 0,
          pageId: activePage.id,
          isLaser: false,
          tool: previewStroke.tool,
          penType: penSubType,
          lineStyle: previewStroke.lineStyle,
          color: previewStroke.color,
          width: previewStroke.width,
          opacity: previewStroke.opacity,
          pts: pts.slice(-240),
        });
      }
    }
  };

  return renderLiveOverlayStroke;
}

export interface createProjectPointOntoRenderedSegmentCtx {

  [key: string]: any;
}

export function createProjectPointOntoRenderedSegment(fnCtx: createProjectPointOntoRenderedSegmentCtx) {

  const projectPointOntoRenderedSegment = (
    pt: { x: number; y: number },
    pA: BezierPoint,
    pB: BezierPoint,
    tMin = 0,
    tMax = 1
  ): {
    x: number;
    y: number;
    d: number;
    t: number;
    c1x?: number;
    c1y?: number;
    c2x?: number;
    c2y?: number;
  } => {
    const cubicCtrl = getCubicSegmentControlPoints(pA, pB);
    if (cubicCtrl) {
      const { cp1x, cp1y, cp2x, cp2y } = cubicCtrl;
      let bestT = (tMin + tMax) / 2;
      let bestD = Infinity;
      const coarseSteps = 28;
      for (let s = 0; s <= coarseSteps; s++) {
        const t = tMin + ((tMax - tMin) * s) / coarseSteps;
        const u = 1 - t;
        const bx = u * u * u * pA.x + 3 * u * u * t * cp1x + 3 * u * t * t * cp2x + t * t * t * pB.x;
        const by = u * u * u * pA.y + 3 * u * u * t * cp1y + 3 * u * t * t * cp2y + t * t * t * pB.y;
        const d = Math.hypot(pt.x - bx, pt.y - by);
        if (d < bestD) {
          bestD = d;
          bestT = t;
        }
      }
      const span = (tMax - tMin) / coarseSteps;
      const fineMin = Math.max(tMin, bestT - span);
      const fineMax = Math.min(tMax, bestT + span);
      for (let s = 0; s <= 8; s++) {
        const t = fineMin + ((fineMax - fineMin) * s) / 8;
        const u = 1 - t;
        const bx = u * u * u * pA.x + 3 * u * u * t * cp1x + 3 * u * t * t * cp2x + t * t * t * pB.x;
        const by = u * u * u * pA.y + 3 * u * u * t * cp1y + 3 * u * t * t * cp2y + t * t * t * pB.y;
        const d = Math.hypot(pt.x - bx, pt.y - by);
        if (d < bestD) {
          bestD = d;
          bestT = t;
        }
      }
      const u = 1 - bestT;
      const px =
        u * u * u * pA.x + 3 * u * u * bestT * cp1x + 3 * u * bestT * bestT * cp2x + bestT * bestT * bestT * pB.x;
      const py =
        u * u * u * pA.y + 3 * u * u * bestT * cp1y + 3 * u * bestT * bestT * cp2y + bestT * bestT * bestT * pB.y;
      return {
        x: px,
        y: py,
        d: bestD,
        t: bestT,
      };
    }

    if (pB.cx !== undefined && pB.cy !== undefined) {
      const cx = pB.cx;
      const cy = pB.cy;
      let bestT = (tMin + tMax) / 2;
      let bestD = Infinity;
      const coarseSteps = 24;
      for (let s = 0; s <= coarseSteps; s++) {
        const t = tMin + ((tMax - tMin) * s) / coarseSteps;
        const u = 1 - t;
        const bx = u * u * pA.x + 2 * u * t * cx + t * t * pB.x;
        const by = u * u * pA.y + 2 * u * t * cy + t * t * pB.y;
        const d = Math.hypot(pt.x - bx, pt.y - by);
        if (d < bestD) {
          bestD = d;
          bestT = t;
        }
      }
      const span = (tMax - tMin) / coarseSteps;
      const fineMin = Math.max(tMin, bestT - span);
      const fineMax = Math.min(tMax, bestT + span);
      for (let s = 0; s <= 8; s++) {
        const t = fineMin + ((fineMax - fineMin) * s) / 8;
        const u = 1 - t;
        const bx = u * u * pA.x + 2 * u * t * cx + t * t * pB.x;
        const by = u * u * pA.y + 2 * u * t * cy + t * t * pB.y;
        const d = Math.hypot(pt.x - bx, pt.y - by);
        if (d < bestD) {
          bestD = d;
          bestT = t;
        }
      }
      const u = 1 - bestT;
      const px = u * u * pA.x + 2 * u * bestT * cx + bestT * bestT * pB.x;
      const py = u * u * pA.y + 2 * u * bestT * cy + bestT * bestT * pB.y;
      return {
        x: px,
        y: py,
        d: bestD,
        t: bestT,
        c1x: pA.x + bestT * (cx - pA.x),
        c1y: pA.y + bestT * (cy - pA.y),
        c2x: cx + bestT * (pB.x - cx),
        c2y: cy + bestT * (pB.y - cy),
      };
    }

    const dx = pB.x - pA.x;
    const dy = pB.y - pA.y;
    const lenSq = dx * dx + dy * dy;
    const t =
      lenSq > 1e-4
        ? Math.max(tMin, Math.min(tMax, ((pt.x - pA.x) * dx + (pt.y - pA.y) * dy) / lenSq))
        : (tMin + tMax) / 2;
    const px = pA.x + t * dx;
    const py = pA.y + t * dy;
    return {
      x: px,
      y: py,
      d: Math.hypot(pt.x - px, pt.y - py),
      t,
    };
  };

  return projectPointOntoRenderedSegment;
}

export interface createComputeHoverAddNodePointCtx {

  [key: string]: any;
}

export function createComputeHoverAddNodePoint(fnCtx: createComputeHoverAddNodePointCtx) {
  const {
    getValidFreehandKeyNodeIndices,
    isShapeWithoutNodes,
    projectPointOntoRenderedSegment,
    zoomRef
  } = fnCtx;

  const computeHoverAddNodePoint = (
    pt: { x: number; y: number },
    target: StrokeObject,
    maxDist = 18
  ): {
    strokeId: string;
    x: number;
    y: number;
    segIdx?: number;
    segT?: number;
    isMidpointSnap?: boolean;
    freehandIdx?: number;
    c1x?: number;
    c1y?: number;
    c2x?: number;
    c2y?: number;
    convertCurveSampleIdx?: number;
    sampledCurvePoints?: BezierPoint[];
    sampledBaseKeyIndices?: number[];
  } | null => {
    if (!target || isShapeWithoutNodes(target) || target.shapeType === 'stickman' || target.shapeType === 'stickman-3d') return null;

    // 1. Freehand Stroke / Curve (!target.isShape): evaluate continuous Quadratic Bézier & linear segments along the entire curve!
    if (!target.isShape) {
      if (target.points.length < 2) return null;
      const keyIndices = getValidFreehandKeyNodeIndices(target);
      const isWeldedClosed =
        target.points[0]?.twist === 999 &&
        keyIndices.length >= 3 &&
        distance(target.points[0], target.points[target.points.length - 1]) <= 8;
      for (let k = 0; k < keyIndices.length; k++) {
        if (isWeldedClosed && k === keyIndices.length - 1) continue;
        const p = target.points[keyIndices[k]];
        if (p && distance(pt, p) < 22) {
          return null;
        }
      }

      let bestSeg = -1;
      let bestDist = maxDist;
      let bestProjX = pt.x;
      let bestProjY = pt.y;
      let bestT = 0.5;
      let bestC1x: number | undefined;
      let bestC1y: number | undefined;
      let bestC2x: number | undefined;
      let bestC2y: number | undefined;

      for (let i = 0; i < target.points.length - 1; i++) {
        const proj = projectPointOntoRenderedSegment(pt, target.points[i], target.points[i + 1], 0, 1);
        if (proj.d < bestDist) {
          let nearExistingKey = false;
          for (let k = 0; k < keyIndices.length; k++) {
            const kp = target.points[keyIndices[k]];
            if (kp && Math.hypot(proj.x - kp.x, proj.y - kp.y) < 18) {
              nearExistingKey = true;
              break;
            }
          }
          if (nearExistingKey) continue;
          bestDist = proj.d;
          bestSeg = i;
          bestProjX = proj.x;
          bestProjY = proj.y;
          bestT = proj.t;
          bestC1x = proj.c1x;
          bestC1y = proj.c1y;
          bestC2x = proj.c2x;
          bestC2y = proj.c2y;
        }
      }

      if (bestSeg >= 0) {
        let nearIdx = -1;
        let nearDist = 4.5;
        for (let i = Math.max(1, bestSeg - 1); i <= Math.min(target.points.length - 2, bestSeg + 2); i++) {
          if (keyIndices.includes(i)) continue;
          const d = Math.hypot(bestProjX - target.points[i].x, bestProjY - target.points[i].y);
          if (d < nearDist) {
            nearDist = d;
            nearIdx = i;
          }
        }
        return {
          strokeId: target.id,
          x: bestProjX,
          y: bestProjY,
          segIdx: bestSeg,
          segT: bestT,
          freehandIdx: nearIdx >= 1 ? nearIdx : undefined,
          c1x: bestC1x,
          c1y: bestC1y,
          c2x: bestC2x,
          c2y: bestC2y,
        };
      }
      return null;
    }

    // 2. 3-Node Open Curves ('parabola', 'arc', 'hyperbola'): sample the exact mathematical curve!
    if (
      (target.shapeType === 'parabola' ||
        target.shapeType === 'arc' ||
        target.shapeType === 'hyperbola') &&
      target.points.length >= 3
    ) {
      for (let i = 0; i < 3; i++) {
        const p = target.points[i];
        if (p && distance(pt, p) < 22) return null;
      }
      const [p0, pMid, p2] = target.points;
      const N = 64;
      const rawSamples: { x: number; y: number }[] = [];
      if (target.shapeType === 'hyperbola') {
        const wHyp = 1.85;
        const midX = (p0.x + p2.x) / 2;
        const midY = (p0.y + p2.y) / 2;
        const ctrlX = midX + ((1 + wHyp) / wHyp) * (pMid.x - midX);
        const ctrlY = midY + ((1 + wHyp) / wHyp) * (pMid.y - midY);
        for (let k = 0; k <= N; k++) {
          const t = k / N;
          const u = 1 - t;
          const b0 = u * u;
          const b1 = 2 * wHyp * u * t;
          const b2 = t * t;
          const denom = b0 + b1 + b2;
          rawSamples.push({
            x: (b0 * p0.x + b1 * ctrlX + b2 * p2.x) / denom,
            y: (b0 * p0.y + b1 * ctrlY + b2 * p2.y) / denom,
          });
        }
      } else {
        const ctrlX = 2 * pMid.x - (p0.x + p2.x) / 2;
        const ctrlY = 2 * pMid.y - (p0.y + p2.y) / 2;
        for (let k = 0; k <= N; k++) {
          const t = k / N;
          const u = 1 - t;
          rawSamples.push({
            x: u * u * p0.x + 2 * u * t * ctrlX + t * t * p2.x,
            y: u * u * p0.y + 2 * u * t * ctrlY + t * t * p2.y,
          });
        }
      }

      let bestDist = maxDist;
      let bestProjX = pt.x;
      let bestProjY = pt.y;
      let bestSampleIdx = -1;
      for (let k = 0; k < N; k++) {
        const sA = rawSamples[k];
        const sB = rawSamples[k + 1];
        const dx = sB.x - sA.x;
        const dy = sB.y - sA.y;
        const lenSq = dx * dx + dy * dy;
        const t = lenSq > 1e-4 ? Math.max(0, Math.min(1, ((pt.x - sA.x) * dx + (pt.y - sA.y) * dy) / lenSq)) : 0.5;
        const px = sA.x + t * dx;
        const py = sA.y + t * dy;
        const d = Math.hypot(pt.x - px, pt.y - py);
        if (d < bestDist) {
          if (
            Math.hypot(px - p0.x, py - p0.y) < 18 ||
            Math.hypot(px - pMid.x, py - pMid.y) < 18 ||
            Math.hypot(px - p2.x, py - p2.y) < 18
          ) {
            continue;
          }
          bestDist = d;
          bestProjX = px;
          bestProjY = py;
          bestSampleIdx = t < 0.5 ? k : k + 1;
        }
      }

      if (bestSampleIdx >= 1) {
        let idx = Math.max(2, Math.min(N - 2, bestSampleIdx));
        if (idx === 32) idx = bestProjX < pMid.x ? 30 : 34;
        const sampledPts: BezierPoint[] = rawSamples.map((sp, k) => ({
          x: k === idx ? bestProjX : sp.x,
          y: k === idx ? bestProjY : sp.y,
          cx: k > 0 ? (rawSamples[k - 1].x + (k === idx ? bestProjX : sp.x)) / 2 : undefined,
          cy: k > 0 ? (rawSamples[k - 1].y + (k === idx ? bestProjY : sp.y)) / 2 : undefined,
          pressure: 0.7,
        }));
        return {
          strokeId: target.id,
          x: bestProjX,
          y: bestProjY,
          convertCurveSampleIdx: idx,
          sampledCurvePoints: sampledPts,
          sampledBaseKeyIndices: [0, 32, N],
        };
      }
      return null;
    }

    // 4. Circle / Ellipse ('circle', 'ellipse'): sample each cubic Bézier arc between adjacent perimeter nodes!
    if ((target.shapeType === 'circle' || target.shapeType === 'ellipse') && target.points.length >= 3) {
      const pts = target.points;
      const n = pts.length;
      for (let i = 0; i < n; i++) {
        if (distance(pt, pts[i]) < 22) return null;
      }
      const kappa = 0.55228475 * (4 / n);
      let bestSeg = -1;
      let bestDist = maxDist;
      let bestProjX = pt.x;
      let bestProjY = pt.y;
      for (let i = 0; i < n; i++) {
        const pA = pts[i];
        const pB = pts[(i + 1) % n];
        const pPrev = pts[(i - 1 + n) % n];
        const pNext = pts[(i + 2) % n];
        const cp1x = pA.x + ((pB.x - pPrev.x) / 2) * kappa;
        const cp1y = pA.y + ((pB.y - pPrev.y) / 2) * kappa;
        const cp2x = pB.x - ((pNext.x - pA.x) / 2) * kappa;
        const cp2y = pB.y - ((pNext.y - pA.y) / 2) * kappa;
        for (let k = 2; k <= 22; k++) {
          const t = k / 24;
          const u = 1 - t;
          const bx = u * u * u * pA.x + 3 * u * u * t * cp1x + 3 * u * t * t * cp2x + t * t * t * pB.x;
          const by = u * u * u * pA.y + 3 * u * u * t * cp1y + 3 * u * t * t * cp2y + t * t * t * pB.y;
          const d = Math.hypot(pt.x - bx, pt.y - by);
          if (d < bestDist && distance({ x: bx, y: by }, pA) >= 18 && distance({ x: bx, y: by }, pB) >= 18) {
            bestDist = d;
            bestSeg = i;
            bestProjX = bx;
            bestProjY = by;
          }
        }
      }
      if (bestSeg >= 0) {
        return {
          strokeId: target.id,
          x: bestProjX,
          y: bestProjY,
          segIdx: bestSeg,
        };
      }
      return null;
    }

    // 5. Editable Polygons, Lines & Waves ('rectangle', 'square', 'parallelogram', 'trapezoid', 'triangle', 'polygon', etc.)
    const isEditablePoly =
      target.shapeType === 'rectangle' ||
      target.shapeType === 'square' ||
      target.shapeType === 'parallelogram' ||
      target.shapeType === 'trapezoid' ||
      target.shapeType === 'triangle' ||
      target.shapeType === 'rhombus' ||
      target.shapeType === 'diamond' ||
      target.shapeType === 'pentagon' ||
      target.shapeType === 'hexagon' ||
      target.shapeType === 'star' ||
      target.shapeType === 'polygon' ||
      target.shapeType === 'line' ||
      target.shapeType === 'arrow' ||
      target.shapeType === 'double-arrow' ||
      target.shapeType === 'sine' ||
      target.shapeType === 'cosine';
    if (!isEditablePoly || target.points.length < 2) return null;

    const isClosedPoly =
      target.shapeType === 'rectangle' ||
      target.shapeType === 'square' ||
      target.shapeType === 'parallelogram' ||
      target.shapeType === 'trapezoid' ||
      target.shapeType === 'triangle' ||
      target.shapeType === 'rhombus' ||
      target.shapeType === 'diamond' ||
      target.shapeType === 'pentagon' ||
      target.shapeType === 'hexagon' ||
      target.shapeType === 'star' ||
      target.shapeType === 'polygon';
    const nodeCount = isClosedPoly ? Math.max(1, target.points.length - 1) : target.points.length;
    for (let i = 0; i < nodeCount; i++) {
      const p = target.points[i];
      if (p && distance(pt, p) < 22) {
        return null;
      }
    }

    let bestSeg = -1;
    let bestDist = maxDist;
    let bestProjX = pt.x;
    let bestProjY = pt.y;
    let bestT = 0.5;
    let bestC1x: number | undefined;
    let bestC1y: number | undefined;
    let bestC2x: number | undefined;
    let bestC2y: number | undefined;

    for (let i = 0; i < target.points.length - 1; i++) {
      const pA = target.points[i];
      const pB = target.points[i + 1];
      if (pB.twist === 888) continue; // Skip invisible subpath hole jumps
      const proj = projectPointOntoRenderedSegment(pt, pA, pB, 0.06, 0.94);
      if (proj.d < bestDist && distance(proj, pA) >= 18 && distance(proj, pB) >= 18) {
        bestDist = proj.d;
        bestSeg = i;
        bestProjX = proj.x;
        bestProjY = proj.y;
        bestT = proj.t;
        bestC1x = proj.c1x;
        bestC1y = proj.c1y;
        bestC2x = proj.c2x;
        bestC2y = proj.c2y;
      }
    }
    if (bestSeg >= 0) {
      const pA = target.points[bestSeg];
      const pB = target.points[bestSeg + 1];
      const isStraightSegment =
        target.shapeType !== 'sine' &&
        target.shapeType !== 'cosine' &&
        bestC1x === undefined &&
        bestC2x === undefined &&
        pA?.outDx === undefined &&
        pA?.outDy === undefined &&
        pB?.inDx === undefined &&
        pB?.inDy === undefined;

      let isMidpointSnap = false;
      if (isStraightSegment && pA && pB) {
        const segLen = Math.hypot(pB.x - pA.x, pB.y - pA.y);
        const midX = (pA.x + pB.x) / 2;
        const midY = (pA.y + pB.y) / 2;
        const s = 1 / Math.min(2.4, Math.max(0.85, zoomRef.current));
        const snapDist = Math.min(11 * s, segLen * 0.14);
        if (
          segLen >= 28 &&
          (Math.hypot(bestProjX - midX, bestProjY - midY) <= snapDist ||
            Math.abs(bestT - 0.5) <= 0.045)
        ) {
          bestProjX = midX;
          bestProjY = midY;
          bestT = 0.5;
          isMidpointSnap = true;
        }
      }

      return {
        strokeId: target.id,
        x: bestProjX,
        y: bestProjY,
        segIdx: bestSeg,
        segT: bestT,
        isMidpointSnap,
        c1x: bestC1x,
        c1y: bestC1y,
        c2x: bestC2x,
        c2y: bestC2y,
      };
    }
    return null;
  };

  return computeHoverAddNodePoint;
}

export interface createInsertNodeAtHoverPreviewCtx {

  [key: string]: any;
}

export function createInsertNodeAtHoverPreview(fnCtx: createInsertNodeAtHoverPreviewCtx) {
  const {
    computeHoverAddNodePoint
  } = fnCtx;

  const insertNodeAtHoverPreview = (
    s: StrokeObject,
    hoverPreview: NonNullable<ReturnType<typeof computeHoverAddNodePoint>>
  ): { stroke: StrokeObject; newDragIdx: number | null } => {
    // A. Converting a 3-node curve ('parabola', 'arc', 'hyperbola') or wave ('sine', 'cosine') into a multi-node deformable curve
    if (
      hoverPreview.sampledCurvePoints &&
      hoverPreview.sampledBaseKeyIndices &&
      typeof hoverPreview.convertCurveSampleIdx === 'number'
    ) {
      const nextKeys = Array.from(
        new Set([...hoverPreview.sampledBaseKeyIndices, hoverPreview.convertCurveSampleIdx])
      ).sort((a, b) => a - b);
      return {
        stroke: {
          ...s,
          isShape: false,
          shapeType: undefined,
          points: hoverPreview.sampledCurvePoints,
          keyNodeIndices: nextKeys,
        },
        newDragIdx: nextKeys.indexOf(hoverPreview.convertCurveSampleIdx),
      };
    }

    // B. Freehand stroke / curve (!s.isShape)
    if (!s.isShape && s.points.length >= 2) {
      const kIndices =
        s.keyNodeIndices && s.keyNodeIndices.length >= 2
          ? s.keyNodeIndices
          : computeFreehandKeyNodeIndices(s.points);

      if (typeof hoverPreview.freehandIdx === 'number' && !kIndices.includes(hoverPreview.freehandIdx)) {
        const nextPts = [...s.points];
        nextPts[hoverPreview.freehandIdx] = {
          ...nextPts[hoverPreview.freehandIdx],
          x: hoverPreview.x,
          y: hoverPreview.y,
        };
        const nextKeys = Array.from(new Set([...kIndices, hoverPreview.freehandIdx])).sort((a, b) => a - b);
        return {
          stroke: { ...s, points: nextPts, keyNodeIndices: nextKeys },
          newDragIdx: nextKeys.indexOf(hoverPreview.freehandIdx),
        };
      }

      if (typeof hoverPreview.segIdx === 'number' && hoverPreview.segIdx < s.points.length - 1) {
        const segIdx = hoverPreview.segIdx;
        const pA = s.points[segIdx];
        const pB = s.points[segIdx + 1];
        const segLen = distance(pA, pB);
        const nextPts = [...s.points];

        if (segLen > 18) {
          // Subdivide long/stretched segment into 5 smooth points so C1 Cosine-Hermite deformation around the new node is silky-smooth
          const tMid = hoverPreview.segT ?? 0.5;
          const tList = [
            0.25 * tMid,
            0.6 * tMid,
            tMid,
            tMid + 0.4 * (1 - tMid),
            tMid + 0.75 * (1 - tMid),
          ];
          const evalAt = (t: number) => {
            if (pB.cx !== undefined && pB.cy !== undefined) {
              const u = 1 - t;
              return {
                x: u * u * pA.x + 2 * u * t * pB.cx + t * t * pB.x,
                y: u * u * pA.y + 2 * u * t * pB.cy + t * t * pB.y,
              };
            }
            return {
              x: pA.x + t * (pB.x - pA.x),
              y: pA.y + t * (pB.y - pA.y),
            };
          };
          const inserted: BezierPoint[] = tList.map((tVal, idx) => {
            const pos = idx === 2 ? { x: hoverPreview.x, y: hoverPreview.y } : evalAt(tVal);
            return {
              x: pos.x,
              y: pos.y,
              pressure: 0.7,
            };
          });
          nextPts.splice(segIdx + 1, 0, ...inserted);
          for (let j = segIdx + 1; j <= segIdx + 6 && j < nextPts.length; j++) {
            nextPts[j] = {
              ...nextPts[j],
              cx: (nextPts[j - 1].x + nextPts[j].x) / 2,
              cy: (nextPts[j - 1].y + nextPts[j].y) / 2,
            };
          }
          const newKeyPtIdx = segIdx + 3;
          const shiftedKeys = kIndices.map((k) => (k > segIdx ? k + 5 : k));
          const nextKeys = Array.from(new Set([...shiftedKeys, newKeyPtIdx])).sort((a, b) => a - b);
          return {
            stroke: { ...s, points: nextPts, keyNodeIndices: nextKeys },
            newDragIdx: nextKeys.indexOf(newKeyPtIdx),
          };
        }

        const newPt: BezierPoint = {
          x: hoverPreview.x,
          y: hoverPreview.y,
          cx: hoverPreview.c1x,
          cy: hoverPreview.c1y,
          pressure: 0.7,
        };
        nextPts.splice(segIdx + 1, 0, newPt);
        if (hoverPreview.c2x !== undefined && hoverPreview.c2y !== undefined && nextPts[segIdx + 2]) {
          nextPts[segIdx + 2] = {
            ...nextPts[segIdx + 2],
            cx: hoverPreview.c2x,
            cy: hoverPreview.c2y,
          };
        }
        const newKeyPtIdx = segIdx + 1;
        const shiftedKeys = kIndices.map((k) => (k > segIdx ? k + 1 : k));
        const nextKeys = Array.from(new Set([...shiftedKeys, newKeyPtIdx])).sort((a, b) => a - b);
        return {
          stroke: { ...s, points: nextPts, keyNodeIndices: nextKeys },
          newDragIdx: nextKeys.indexOf(newKeyPtIdx),
        };
      }
    }

    // C. Geometric shape (polygon, line, arrow, sine, cosine, circle, ellipse)
    if (s.isShape && typeof hoverPreview.segIdx === 'number' && s.points.length >= 2) {
      const segIdx = hoverPreview.segIdx;
      const isLineOrArrow =
        s.shapeType === 'line' ||
        s.shapeType === 'arrow' ||
        s.shapeType === 'double-arrow' ||
        s.shapeType === 'sine' ||
        s.shapeType === 'cosine';
      const isClosedPoly =
        s.shapeType === 'rectangle' ||
        s.shapeType === 'square' ||
        s.shapeType === 'parallelogram' ||
        s.shapeType === 'trapezoid' ||
        s.shapeType === 'triangle' ||
        s.shapeType === 'rhombus' ||
        s.shapeType === 'diamond' ||
        s.shapeType === 'pentagon' ||
        s.shapeType === 'hexagon' ||
        s.shapeType === 'star' ||
        s.shapeType === 'polygon';
      let nextPts = s.points.map((p) => ({ ...p }));
      if (isLineOrArrow && nextPts.length === 2) {
        // Clear any legacy midpoint cx/cy on straight 2-point lines so both halves curve 100% symmetrically!
        nextPts[0] = { ...nextPts[0], cx: undefined, cy: undefined };
        nextPts[1] = { ...nextPts[1], cx: undefined, cy: undefined };
      }

      const pA = nextPts[segIdx];
      const pB = nextPts[segIdx + 1];
      const hasCubicOnSeg =
        pA &&
        pB &&
        ((pA.outDx !== undefined && pA.outDy !== undefined) ||
          (pB.inDx !== undefined && pB.inDy !== undefined));

      if (hasCubicOnSeg) {
        // Exact de Casteljau cubic Bézier subdivision at t so inserting a node on a curved arc
        // preserves the curve geometry to 0.00px without distorting neighboring nodes!
        const t = typeof hoverPreview.segT === 'number' ? Math.max(0.05, Math.min(0.95, hoverPreview.segT)) : 0.5;
        const mt = 1 - t;
        const c1x = pA.x + (pA.outDx ?? 0);
        const c1y = pA.y + (pA.outDy ?? 0);
        const c2x = pB.x + (pB.inDx ?? 0);
        const c2y = pB.y + (pB.inDy ?? 0);

        const q0x = mt * pA.x + t * c1x;
        const q0y = mt * pA.y + t * c1y;
        const q1x = mt * c1x + t * c2x;
        const q1y = mt * c1y + t * c2y;
        const q2x = mt * c2x + t * pB.x;
        const q2y = mt * c2y + t * pB.y;

        const r0x = mt * q0x + t * q1x;
        const r0y = mt * q0y + t * q1y;
        const r1x = mt * q1x + t * q2x;
        const r1y = mt * q1y + t * q2y;

        const mx = mt * r0x + t * r1x;
        const my = mt * r0y + t * r1y;

        nextPts[segIdx] = {
          ...pA,
          outDx: q0x - pA.x,
          outDy: q0y - pA.y,
        };
        nextPts[segIdx + 1] = {
          ...pB,
          inDx: q2x - pB.x,
          inDy: q2y - pB.y,
        };
        nextPts.splice(segIdx + 1, 0, {
          x: mx,
          y: my,
          inDx: r0x - mx,
          inDy: r0y - my,
          outDx: r1x - mx,
          outDy: r1y - my,
          smooth: true,
          twist: 777,
          pressure: 0.7,
        });
        // Keep closing duplicate vertex in sync with points[0] when splitting the first or last segment
        if (isClosedPoly && nextPts.length >= 4 && !nextPts.some((p) => p.twist === 888)) {
          if (segIdx === 0) {
            nextPts[nextPts.length - 1] = {
              ...nextPts[nextPts.length - 1],
              outDx: nextPts[0].outDx,
              outDy: nextPts[0].outDy,
            };
          } else if (segIdx + 2 === nextPts.length - 1) {
            nextPts[0] = {
              ...nextPts[0],
              inDx: nextPts[nextPts.length - 1].inDx,
              inDy: nextPts[nextPts.length - 1].inDy,
            };
          }
        }
      } else {
        nextPts.splice(segIdx + 1, 0, {
          x: hoverPreview.x,
          y: hoverPreview.y,
          cx: isLineOrArrow ? undefined : hoverPreview.c1x,
          cy: isLineOrArrow ? undefined : hoverPreview.c1y,
          smooth: isLineOrArrow ? true : undefined,
          pressure: 0.7,
        });
        if (!isLineOrArrow && hoverPreview.c2x !== undefined && hoverPreview.c2y !== undefined && nextPts[segIdx + 2]) {
          nextPts[segIdx + 2] = {
            ...nextPts[segIdx + 2],
            cx: hoverPreview.c2x,
            cy: hoverPreview.c2y,
          };
        }
        if (isLineOrArrow || nextPts.some((p) => p.smooth && p.twist !== 777)) {
          nextPts = recomputeAutoSmoothHandles(nextPts, isClosedPoly);
        }
      }
      return {
        stroke: { ...s, points: nextPts },
        newDragIdx: segIdx + 1,
      };
    }

    return { stroke: s, newDragIdx: null };
  };

  return insertNodeAtHoverPreview;
}

export interface createDrawParallelSnapGuidesOverlayCtx {

  [key: string]: any;
}

export function createDrawParallelSnapGuidesOverlay(fnCtx: createDrawParallelSnapGuidesOverlayCtx) {
  const {
    activeCanvasRef,
    activeCtxRef,
    CANVAS_DPR
  } = fnCtx;

  const drawParallelSnapGuidesOverlay = (guides: ParallelSnapGuide[]) => {
    const aCtx = activeCtxRef.current;
    const aCanvas = activeCanvasRef.current;
    if (!aCtx || !aCanvas) return;
    aCtx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);
    aCtx.clearRect(0, 0, aCanvas.width / CANVAS_DPR, aCanvas.height / CANVAS_DPR);
    if (guides.length === 0) return;

    const drawParallelTicksAtMidpoint = (
      pA: { x: number; y: number },
      pB: { x: number; y: number },
      color = '#059669'
    ) => {
      const dx = pB.x - pA.x;
      const dy = pB.y - pA.y;
      const len = Math.hypot(dx, dy);
      if (len < 24) return;
      const ux = dx / len;
      const uy = dy / len;
      const nx = -uy;
      const ny = ux;
      const mx = (pA.x + pB.x) / 2;
      const my = (pA.y + pB.y) / 2;
      // Draw two angled "//" tick marks across the midpoint
      const tx = ux * 3.5 + nx * 6.5;
      const ty = uy * 3.5 + ny * 6.5;
      for (const offset of [-3.2, 3.2]) {
        const cx = mx + ux * offset;
        const cy = my + uy * offset;
        aCtx.strokeStyle = '#ffffff';
        aCtx.lineWidth = 3.6;
        aCtx.beginPath();
        aCtx.moveTo(cx - tx, cy - ty);
        aCtx.lineTo(cx + tx, cy + ty);
        aCtx.stroke();

        aCtx.strokeStyle = color;
        aCtx.lineWidth = 2;
        aCtx.beginPath();
        aCtx.moveTo(cx - tx, cy - ty);
        aCtx.lineTo(cx + tx, cy + ty);
        aCtx.stroke();
      }
    };

    const drawEqualAngleArc = (
      vertex: { x: number; y: number },
      arm1: { x: number; y: number },
      arm2: { x: number; y: number }
    ) => {
      const d1 = Math.hypot(arm1.x - vertex.x, arm1.y - vertex.y);
      const d2 = Math.hypot(arm2.x - vertex.x, arm2.y - vertex.y);
      if (d1 < 22 || d2 < 22) return;
      const r = Math.min(22, d1 * 0.28, d2 * 0.28);
      const a1 = Math.atan2(arm1.y - vertex.y, arm1.x - vertex.x);
      const a2 = Math.atan2(arm2.y - vertex.y, arm2.x - vertex.x);
      let diff = a2 - a1;
      while (diff <= -Math.PI) diff += Math.PI * 2;
      while (diff > Math.PI) diff -= Math.PI * 2;
      const anticlockwise = diff < 0;

      aCtx.save();
      aCtx.fillStyle = 'rgba(139, 92, 246, 0.16)';
      aCtx.beginPath();
      aCtx.moveTo(vertex.x, vertex.y);
      aCtx.arc(vertex.x, vertex.y, r, a1, a2, anticlockwise);
      aCtx.closePath();
      aCtx.fill();

      aCtx.strokeStyle = '#7c3aed';
      aCtx.lineWidth = 2.2;
      aCtx.beginPath();
      aCtx.arc(vertex.x, vertex.y, r, a1, a2, anticlockwise);
      aCtx.stroke();
      aCtx.restore();
    };

    const drawExtendedDashedLine = (pA: { x: number; y: number }, pB: { x: number; y: number }, ext: number) => {
      const dx = pB.x - pA.x;
      const dy = pB.y - pA.y;
      const len = Math.hypot(dx, dy);
      if (len < 1) return;
      const ux = dx / len;
      const uy = dy / len;
      aCtx.beginPath();
      aCtx.moveTo(pA.x - ux * ext, pA.y - uy * ext);
      aCtx.lineTo(pB.x + ux * ext, pB.y + uy * ext);
      aCtx.stroke();
    };

    aCtx.save();
    aCtx.lineCap = 'round';
    for (const g of guides) {
      const isSym = g.kind === 'symmetry';
      aCtx.strokeStyle = isSym ? '#7c3aed' : '#10b981';
      aCtx.lineWidth = 2;
      aCtx.setLineDash([6, 4]);
      drawExtendedDashedLine(g.anchor, g.snapped, 24);
      if (g.refEdge) {
        drawExtendedDashedLine(g.refEdge[0], g.refEdge[1], 18);
      }
      if (g.symmetryAxis) {
        aCtx.strokeStyle = '#8b5cf6';
        aCtx.lineWidth = 1.8;
        aCtx.setLineDash([4, 4]);
        drawExtendedDashedLine(g.symmetryAxis[0], g.symmetryAxis[1], 22);
      }
      aCtx.setLineDash([]);
      if (g.refEdge) {
        drawParallelTicksAtMidpoint(g.anchor, g.snapped, isSym ? '#7c3aed' : '#059669');
        drawParallelTicksAtMidpoint(g.refEdge[0], g.refEdge[1], isSym ? '#7c3aed' : '#059669');
      }
      if (g.angleArcs) {
        for (const arc of g.angleArcs) {
          drawEqualAngleArc(arc.vertex, arc.arm1, arc.arm2);
        }
      }
      if (g.symmetryAxis) {
        const mx = (g.symmetryAxis[0].x + g.symmetryAxis[1].x) / 2;
        const my = (g.symmetryAxis[0].y + g.symmetryAxis[1].y) / 2;
        aCtx.font = 'bold 11px sans-serif';
        const label = g.badgeLabel ? tCanvasDict(g.badgeLabel) : tc('⚖️ Συμμετρικό', '⚖️ Symmetric');
        const tw = aCtx.measureText(label).width;
        aCtx.fillStyle = 'rgba(255, 255, 255, 0.94)';
        aCtx.strokeStyle = '#7c3aed';
        aCtx.lineWidth = 1.5;
        aCtx.beginPath();
        aCtx.roundRect(mx - tw / 2 - 7, my - 10, tw + 14, 20, 10);
        aCtx.fill();
        aCtx.stroke();
        aCtx.fillStyle = '#5b21b6';
        aCtx.fillText(label, mx - tw / 2, my + 4);
      }
    }
    aCtx.restore();
  };

  return drawParallelSnapGuidesOverlay;
}

export interface createHandleToggleNodeBezierCtx {
  activePage: NotePage;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createHandleToggleNodeBezier(fnCtx: createHandleToggleNodeBezierCtx) {
  const {
    activeBezierNodeRef,
    activePage,
    pushUndoSnapshot,
    showToast,
    updateActivePage
  } = fnCtx;

  const handleToggleNodeBezier = (strokeId: string, nodeIdx: number) => {
    const target = activePage.strokes.find((s) => s.id === strokeId);
    if (!target) return;

    const alreadyOpen =
      activeBezierNodeRef.current?.strokeId === strokeId &&
      activeBezierNodeRef.current?.nodeIdx === nodeIdx;

    if (alreadyOpen && target.isShape) {
      const pt = target.points[nodeIdx];
      if (pt && (pt.smooth || pt.inDx !== undefined || pt.outDx !== undefined)) {
        // Second click on 〰️ while Bézier handles are visible: convert node to sharp straight corner (∧) and hide handles!
        activeBezierNodeRef.current = null;
        pushUndoSnapshot(activePage);
        const isClosedPoly =
          (target.shapeType === 'line' &&
            target.points.length >= 3 &&
            target.points[0]?.twist === 999) ||
          target.shapeType === 'rectangle' ||
          target.shapeType === 'parallelogram' ||
          target.shapeType === 'trapezoid' ||
          target.shapeType === 'triangle' ||
          target.shapeType === 'polygon';
        updateActivePage(
          (page) => ({
            ...page,
            strokes: page.strokes.map((s) => {
              if (s.id !== strokeId) return s;
              const nextPts = s.points.map((p, idx) =>
                idx === nodeIdx || (isClosedPoly && nodeIdx === 0 && idx === s.points.length - 1)
                  ? {
                      ...p,
                      smooth: false,
                      twist: p.twist === 999 ? 999 : undefined,
                      inDx: undefined,
                      inDy: undefined,
                      outDx: undefined,
                      outDy: undefined,
                    }
                  : p
              );
              return { ...s, points: nextPts };
            }),
          }),
          false
        );
        showToast('📐 Ο κόμβος έγινε ευθύγραμμος (Γωνία)!');
        return;
      }
    }

    pushUndoSnapshot(activePage);
    updateActivePage(
      (page) => ({
        ...page,
        strokes: page.strokes.map((s) => {
          if (s.id !== strokeId) return s;

          // If freehand stroke (!s.isShape), convert its sparse Key Nodes into an editable smooth Bézier spline ('line')!
          if (!s.isShape) {
            const wasWeldedClosed = s.points[0]?.twist === 999;
            const splinePts = convertOpenStrokeToBezierSplinePoints(s).map((p, pos, arr) => ({
              ...p,
              smooth: pos === nodeIdx,
              twist:
                wasWeldedClosed && (pos === 0 || pos === arr.length - 1)
                  ? 999
                  : pos === nodeIdx
                  ? undefined
                  : 777,
            }));
            const smoothPts = recomputeAutoSmoothHandles(splinePts, wasWeldedClosed);
            return {
              ...s,
              isShape: true,
              shapeType: 'line',
              points: smoothPts,
              keyNodeIndices: undefined,
            };
          }

          // If 3-point curve ('parabola', 'arc', 'hyperbola'), convert to 3-node Bézier spline ('line') so handles are freely adjustable!
          if (
            (s.shapeType === 'parabola' || s.shapeType === 'arc' || s.shapeType === 'hyperbola') &&
            s.points.length >= 3
          ) {
            const rawPts = s.points.map((p, idx) => ({
              ...p,
              smooth: idx === 1 || idx === nodeIdx,
            }));
            const smoothPts = recomputeAutoSmoothHandles(rawPts, false);
            return {
              ...s,
              shapeType: 'line',
              points: smoothPts,
            };
          }

          // If Circle / Ellipse (cyclic N points without duplicate closing vertex), initialize exact kappa handles
          // on nodeIdx so toggling Bézier handles ON preserves the exact circle/ellipse shape with zero jump!
          if ((s.shapeType === 'circle' || s.shapeType === 'ellipse') && s.points.length >= 3) {
            const n = s.points.length;
            const kappa = 0.55228475 * (4 / n);
            const pPrev = s.points[(nodeIdx - 1 + n) % n];
            const pNext = s.points[(nodeIdx + 1) % n];
            const outDx = ((pNext.x - pPrev.x) / 2) * kappa;
            const outDy = ((pNext.y - pPrev.y) / 2) * kappa;
            const nextPts = s.points.map((p, idx) =>
              idx === nodeIdx
                ? {
                    ...p,
                    smooth: true,
                    twist: 777,
                    outDx,
                    outDy,
                    inDx: -outDx,
                    inDy: -outDy,
                  }
                : p
            );
            return { ...s, points: nextPts };
          }

          const isClosedPoly =
            (s.shapeType === 'line' &&
              s.points.length >= 3 &&
              s.points[0]?.twist === 999) ||
            s.shapeType === 'rectangle' ||
            s.shapeType === 'parallelogram' ||
            s.shapeType === 'trapezoid' ||
            s.shapeType === 'triangle' ||
            s.shapeType === 'polygon';
          const nextPts = s.points.map((p, idx) =>
            idx === nodeIdx
              ? { ...p, smooth: true, twist: p.twist === 999 ? 999 : undefined }
              : p
          );
          return {
            ...s,
            points: recomputeAutoSmoothHandles(nextPts, isClosedPoly),
          };
        }),
      }),
      false
    );

    activeBezierNodeRef.current = { strokeId, nodeIdx };
    showToast('〰️ Εμφανίστηκε η γραμμή Bézier! Σύρε τις μωβ τελείες για καμπυλότητα & κοίλα.');
  };

  return handleToggleNodeBezier;
}

export interface createHandleDeleteSingleNodeCtx {
  activePage: NotePage;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createHandleDeleteSingleNode(fnCtx: createHandleDeleteSingleNodeCtx) {
  const {
    activePage,
    canDeleteStrokeNode,
    pushUndoSnapshot,
    showToast,
    updateActivePage
  } = fnCtx;

  const handleDeleteSingleNode = (strokeId: string, nodeIdx: number) => {
    const target = activePage.strokes.find((s) => s.id === strokeId);
    if (!target || !canDeleteStrokeNode(target, nodeIdx)) return;

    if (!target.isShape) {
      const keyIndices =
        target.keyNodeIndices && target.keyNodeIndices.length >= 2
          ? target.keyNodeIndices
          : computeFreehandKeyNodeIndices(target.points);
      if (keyIndices.length <= 2) {
        showToast('⚠️ Η γραμμή χρειάζεται τουλάχιστον 2 κόμβους!');
        return;
      }
      pushUndoSnapshot(activePage);
      updateActivePage(
        (page) => ({
          ...page,
          strokes: page.strokes.map((s) => {
            if (s.id !== strokeId) return s;
            const kList =
              s.keyNodeIndices && s.keyNodeIndices.length >= 2
                ? [...s.keyNodeIndices]
                : computeFreehandKeyNodeIndices(s.points);
            if (kList.length <= 2) return s;

            if (nodeIdx === 0) {
              const cutIdx = kList[1];
              const nextPts = s.points.slice(cutIdx);
              const nextKeys = kList.slice(1).map((idx) => idx - cutIdx);
              return { ...s, points: nextPts, keyNodeIndices: nextKeys };
            }
            if (nodeIdx === kList.length - 1) {
              const cutIdx = kList[kList.length - 2];
              const nextPts = s.points.slice(0, cutIdx + 1);
              const nextKeys = kList.slice(0, -1);
              return { ...s, points: nextPts, keyNodeIndices: nextKeys };
            }

            // Interior node: smoothly straighten between kList[nodeIdx - 1] and kList[nodeIdx + 1] and remove kList[nodeIdx]
            const prevIdx = kList[nodeIdx - 1];
            const nextIdx = kList[nodeIdx + 1];
            const pA = s.points[prevIdx];
            const pB = s.points[nextIdx];
            const nextPts = [...s.points];
            const span = Math.max(1, nextIdx - prevIdx);
            for (let i = prevIdx + 1; i <= nextIdx; i++) {
              const t = (i - prevIdx) / span;
              const nx = i === nextIdx ? pB.x : pA.x + (pB.x - pA.x) * t;
              const ny = i === nextIdx ? pB.y : pA.y + (pB.y - pA.y) * t;
              nextPts[i] = {
                ...nextPts[i],
                x: nx,
                y: ny,
                cx: nextPts[i].cx !== undefined ? (nextPts[i - 1].x + nx) / 2 : undefined,
                cy: nextPts[i].cy !== undefined ? (nextPts[i - 1].y + ny) / 2 : undefined,
              };
            }
            const nextKeys = kList.filter((_, k) => k !== nodeIdx);
            return { ...s, points: nextPts, keyNodeIndices: nextKeys };
          }),
        }),
        false
      );
      showToast('🗑️ Ο κόμβος διαγράφηκε!');
      return;
    }

    if (target.shapeType === 'circle' || target.shapeType === 'ellipse') {
      if (target.points.length <= 3) {
        showToast('⚠️ Ο κύκλος/έλλειψη χρειάζεται τουλάχιστον 3 κόμβους!');
        return;
      }
      pushUndoSnapshot(activePage);
      updateActivePage(
        (page) => ({
          ...page,
          strokes: page.strokes.map((s) =>
            s.id === strokeId ? { ...s, points: s.points.filter((_, idx) => idx !== nodeIdx) } : s
          ),
        }),
        false
      );
      showToast('🗑️ Ο κόμβος διαγράφηκε!');
      return;
    }

    const isClosedPoly =
      (target.shapeType === 'line' &&
        target.points.length >= 3 &&
        target.points[0]?.twist === 999) ||
      target.shapeType === 'rectangle' ||
      target.shapeType === 'square' ||
      target.shapeType === 'parallelogram' ||
      target.shapeType === 'trapezoid' ||
      target.shapeType === 'triangle' ||
      target.shapeType === 'rhombus' ||
      target.shapeType === 'diamond' ||
      target.shapeType === 'pentagon' ||
      target.shapeType === 'hexagon' ||
      target.shapeType === 'star' ||
      target.shapeType === 'polygon';
    if (isClosedPoly) {
      const hasClosingDup =
        target.points.length >= 2 &&
        distance(target.points[0], target.points[target.points.length - 1]) <= 2;
      const uniqueVerts = hasClosingDup ? target.points.length - 1 : target.points.length;
      if (uniqueVerts <= 3) {
        showToast('⚠️ Ένα κλειστό πολύγωνο χρειάζεται τουλάχιστον 3 κόμβους!');
        return;
      }
      pushUndoSnapshot(activePage);
      updateActivePage(
        (page) => ({
          ...page,
          strokes: page.strokes.map((s) => {
            if (s.id !== strokeId) return s;
            const wasWelded = s.points[0]?.twist === 999;
            const hasDup =
              s.points.length >= 2 &&
              distance(s.points[0], s.points[s.points.length - 1]) <= 2;
            const origRing = hasDup ? s.points.slice(0, -1) : [...s.points];
            const delIdx = ((nodeIdx % origRing.length) + origRing.length) % origRing.length;
            const ring = origRing.filter((_, idx) => idx !== delIdx).map((p) => ({ ...p }));
            if (wasWelded && ring.length > 0) {
              ring[0] = { ...ring[0], twist: 999 };
            }
            ring.push({ ...ring[0] });
            return { ...s, points: ring };
          }),
        }),
        false
      );
      showToast('🗑️ Ο κόμβος διαγράφηκε!');
      return;
    }

    const isOpenPoly =
      target.shapeType === 'line' ||
      target.shapeType === 'arrow' ||
      target.shapeType === 'double-arrow';
    if (isOpenPoly) {
      if (target.points.length <= 2) {
        showToast('⚠️ Η γραμμή χρειάζεται τουλάχιστον 2 κόμβους!');
        return;
      }
      pushUndoSnapshot(activePage);
      updateActivePage(
        (page) => ({
          ...page,
          strokes: page.strokes.map((s) => {
            if (s.id !== strokeId) return s;
            return { ...s, points: s.points.filter((_, idx) => idx !== nodeIdx) };
          }),
        }),
        false
      );
      showToast('🗑️ Ο κόμβος διαγράφηκε!');
      return;
    }

    const isThreePtCurve =
      target.shapeType === 'parabola' ||
      target.shapeType === 'hyperbola' ||
      target.shapeType === 'arc';
    if (isThreePtCurve && nodeIdx === 1 && target.points.length >= 3) {
      pushUndoSnapshot(activePage);
      updateActivePage(
        (page) => ({
          ...page,
          strokes: page.strokes.map((s) => {
            if (s.id !== strokeId) return s;
            const nextPts = [...s.points];
            nextPts[1] = {
              ...nextPts[1],
              x: (nextPts[0].x + nextPts[2].x) / 2,
              y: (nextPts[0].y + nextPts[2].y) / 2,
            };
            return { ...s, points: nextPts };
          }),
        }),
        false
      );
      showToast('🗑️ Ο μεσαίος κόμβος καμπυλότητας επανήλθε στην ευθεία!');
      return;
    }

    showToast('⚠️ Αυτός ο κόμβος είναι βασικός για το συγκεκριμένο σχήμα.');
  };

  return handleDeleteSingleNode;
}

export interface createDrawSmartAlignmentGuidesForBoxCtx {
  activePage: NotePage;
  [key: string]: any;
}

export function createDrawSmartAlignmentGuidesForBox(fnCtx: createDrawSmartAlignmentGuidesForBoxCtx) {
  const {
    activeCtxRef,
    activePage,
    clearActiveOverlay
  } = fnCtx;

  const drawSmartAlignmentGuidesForBox = (
    selBox: { minX: number; maxX: number; minY: number; maxY: number; cx: number; cy: number },
    refBoxes: { minX: number; maxX: number; minY: number; maxY: number; cx: number; cy: number }[]
  ) => {
    clearActiveOverlay();
    const aCtx = activeCtxRef.current;
    if (!aCtx) return;

    const EPS = 0.9;
    const pageW = getPageLogicalWidth(activePage);
    const pageH = getPageLogicalHeight(activePage);
    const pageCenterX = pageW / 2;
    const isSnappedToPageCenterX = Math.abs(selBox.cx - pageCenterX) <= 1.8;
    const isSnappedPageLeft = Math.abs(selBox.minX - 0) <= 1.5;
    const isSnappedPageRight = Math.abs(selBox.maxX - pageW) <= 1.5;
    const isSnappedPageTop = Math.abs(selBox.minY - 0) <= 1.5;
    const isSnappedPageBottom = Math.abs(selBox.maxY - pageH) <= 1.5;
    const vLines: { x: number; y1: number; y2: number }[] = [];
    const hLines: { y: number; x1: number; x2: number }[] = [];
    const centerLinks: {
      axis: 'x' | 'y' | 'both';
      selCx: number;
      selCy: number;
      refCx: number;
      refCy: number;
    }[] = [];

    for (const ref of refBoxes) {
      // 1. Check Center-to-Center alignment (X, Y, or Both -> draws '+' crosshair!)
      const matchCenterX = Math.abs(selBox.cx - ref.cx) <= EPS;
      const matchCenterY = Math.abs(selBox.cy - ref.cy) <= EPS;
      if (matchCenterX && matchCenterY) {
        centerLinks.push({
          axis: 'both',
          selCx: selBox.cx,
          selCy: selBox.cy,
          refCx: ref.cx,
          refCy: ref.cy,
        });
      } else if (matchCenterX) {
        centerLinks.push({
          axis: 'x',
          selCx: selBox.cx,
          selCy: selBox.cy,
          refCx: ref.cx,
          refCy: ref.cy,
        });
      } else if (matchCenterY) {
        centerLinks.push({
          axis: 'y',
          selCx: selBox.cx,
          selCy: selBox.cy,
          refCx: ref.cx,
          refCy: ref.cy,
        });
      }

      // 2. Check Vertical Edge alignments (Left/Right of active vs Left/Right/Center of ref)
      const selVEdges = [selBox.minX, selBox.maxX];
      const refVEdges = [ref.minX, ref.maxX];
      for (const sx of selVEdges) {
        for (const rx of refVEdges) {
          if (Math.abs(sx - rx) <= EPS) {
            vLines.push({
              x: rx,
              y1: Math.min(selBox.minY, ref.minY) - 14,
              y2: Math.max(selBox.maxY, ref.maxY) + 14,
            });
          }
        }
      }

      // 3. Check Horizontal Edge alignments (Top/Bottom of active vs Top/Bottom/Center of ref)
      const selHEdges = [selBox.minY, selBox.maxY];
      const refHEdges = [ref.minY, ref.maxY];
      for (const sy of selHEdges) {
        for (const ry of refHEdges) {
          if (Math.abs(sy - ry) <= EPS) {
            hLines.push({
              y: ry,
              x1: Math.min(selBox.minX, ref.minX) - 14,
              x2: Math.max(selBox.maxX, ref.maxX) + 14,
            });
          }
        }
      }
    }

    if (
      !isSnappedToPageCenterX &&
      !isSnappedPageLeft &&
      !isSnappedPageRight &&
      !isSnappedPageTop &&
      !isSnappedPageBottom &&
      vLines.length === 0 &&
      hLines.length === 0 &&
      centerLinks.length === 0
    ) {
      return;
    }

    aCtx.save();

    // Helper to draw crisp dashed page edge guides with halo
    const drawPageEdgeGuide = (x1: number, y1: number, x2: number, y2: number) => {
      aCtx.save();
      aCtx.setLineDash([6, 5]);
      aCtx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      aCtx.lineWidth = 3.2;
      aCtx.beginPath();
      aCtx.moveTo(x1, y1);
      aCtx.lineTo(x2, y2);
      aCtx.stroke();

      aCtx.strokeStyle = '#ef4444';
      aCtx.lineWidth = 1.8;
      aCtx.beginPath();
      aCtx.moveTo(x1, y1);
      aCtx.lineTo(x2, y2);
      aCtx.stroke();
      aCtx.restore();
    };

    if (isSnappedPageLeft) drawPageEdgeGuide(0, 0, 0, pageH);
    if (isSnappedPageRight) drawPageEdgeGuide(pageW, 0, pageW, pageH);
    if (isSnappedPageTop) drawPageEdgeGuide(0, 0, pageW, 0);
    if (isSnappedPageBottom) drawPageEdgeGuide(0, pageH, pageW, pageH);

    if (isSnappedToPageCenterX) {
      drawPageEdgeGuide(pageCenterX, 0, pageCenterX, pageH);
    }

    // Draw thin red Edge Alignment lines (with subtle white halo for visibility on dark/grey fills)
    for (const vl of vLines) {
      aCtx.setLineDash([]);
      aCtx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      aCtx.lineWidth = 2.8;
      aCtx.beginPath();
      aCtx.moveTo(vl.x, vl.y1);
      aCtx.lineTo(vl.x, vl.y2);
      aCtx.stroke();

      aCtx.strokeStyle = '#ef4444';
      aCtx.lineWidth = 1.25;
      aCtx.beginPath();
      aCtx.moveTo(vl.x, vl.y1);
      aCtx.lineTo(vl.x, vl.y2);
      aCtx.stroke();
    }

    for (const hl of hLines) {
      aCtx.setLineDash([]);
      aCtx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      aCtx.lineWidth = 2.8;
      aCtx.beginPath();
      aCtx.moveTo(hl.x1, hl.y);
      aCtx.lineTo(hl.x2, hl.y);
      aCtx.stroke();

      aCtx.strokeStyle = '#ef4444';
      aCtx.lineWidth = 1.25;
      aCtx.beginPath();
      aCtx.moveTo(hl.x1, hl.y);
      aCtx.lineTo(hl.x2, hl.y);
      aCtx.stroke();
    }

    // Helper to draw a crisp Illustrator-style red '+' Crosshair (σταυρόνημα) at a center point
    const drawRedCenterCrosshair = (cx: number, cy: number, isConcentric: boolean) => {
      const arm = isConcentric ? 11 : 8.5;
      aCtx.setLineDash([]);
      // White halo
      aCtx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      aCtx.lineWidth = 3.2;
      aCtx.beginPath();
      aCtx.moveTo(cx - arm, cy);
      aCtx.lineTo(cx + arm, cy);
      aCtx.moveTo(cx, cy - arm);
      aCtx.lineTo(cx, cy + arm);
      aCtx.stroke();

      // Crisp red '+' crosshair
      aCtx.strokeStyle = '#ef4444';
      aCtx.lineWidth = 1.5;
      aCtx.beginPath();
      aCtx.moveTo(cx - arm, cy);
      aCtx.lineTo(cx + arm, cy);
      aCtx.moveTo(cx, cy - arm);
      aCtx.lineTo(cx, cy + arm);
      aCtx.stroke();

      if (isConcentric) {
        aCtx.beginPath();
        aCtx.arc(cx, cy, 3.8, 0, Math.PI * 2);
        aCtx.stroke();
      }
    };

    for (const cl of centerLinks) {
      if (cl.axis === 'x' || cl.axis === 'both') {
        const yMin = Math.min(cl.selCy, cl.refCy) - 14;
        const yMax = Math.max(cl.selCy, cl.refCy) + 14;
        aCtx.setLineDash([4, 3]);
        aCtx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
        aCtx.lineWidth = 1.15;
        aCtx.beginPath();
        aCtx.moveTo(cl.refCx, yMin);
        aCtx.lineTo(cl.refCx, yMax);
        aCtx.stroke();
      }
      if (cl.axis === 'y' || cl.axis === 'both') {
        const xMin = Math.min(cl.selCx, cl.refCx) - 14;
        const xMax = Math.max(cl.selCx, cl.refCx) + 14;
        aCtx.setLineDash([4, 3]);
        aCtx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
        aCtx.lineWidth = 1.15;
        aCtx.beginPath();
        aCtx.moveTo(xMin, cl.refCy);
        aCtx.lineTo(xMax, cl.refCy);
        aCtx.stroke();
      }
      drawRedCenterCrosshair(cl.selCx, cl.selCy, cl.axis === 'both');
      if (Math.hypot(cl.selCx - cl.refCx, cl.selCy - cl.refCy) > 4) {
        drawRedCenterCrosshair(cl.refCx, cl.refCy, false);
      }
    }

    // Draw magnetic corner crosshairs if snapped flush to any of the 4 page corners
    if (isSnappedPageLeft && isSnappedPageTop) drawRedCenterCrosshair(0, 0, true);
    if (isSnappedPageRight && isSnappedPageTop) drawRedCenterCrosshair(pageW, 0, true);
    if (isSnappedPageLeft && isSnappedPageBottom) drawRedCenterCrosshair(0, pageH, true);
    if (isSnappedPageRight && isSnappedPageBottom) drawRedCenterCrosshair(pageW, pageH, true);

    aCtx.restore();
  };

  return drawSmartAlignmentGuidesForBox;
}

export interface createEraseAtPointsCtx {
  activeNotebookLiveRef: React.MutableRefObject<Notebook>;
  activePage: NotePage;
  getStrokeBounds: (stroke: StrokeObject) => { minX: number; minY: number; maxX: number; maxY: number };
  notebooksRef: React.MutableRefObject<Notebook[]>;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createEraseAtPoints(fnCtx: createEraseAtPointsCtx) {
  const {
    activeDrawingPageIndexRef,
    activeNotebookLiveRef,
    activePage,
    activePageIndex,
    eraserDidModifyRef,
    eraserRenderRafRef,
    eraserSubType,
    eraserUndoRecordedRef,
    getEraserRadius,
    getStrokeBounds,
    isActivelyErasingRef,
    isPointNearStroke,
    isTvReceiverModeRef,
    liveTvSenderRef,
    notebooksRef,
    pushUndoSnapshot,
    remoteUpdatedAtMapRef,
    renderStaticSceneRef,
    updateActivePage
  } = fnCtx;

  const eraseAtPoints = (ptsToErase: { x: number; y: number }[]) => {
    if (ptsToErase.length === 0) return;
    const targetIdx = activeDrawingPageIndexRef.current ?? activePageIndex;
    const liveNb = activeNotebookLiveRef.current;
    const livePage = liveNb.pages[targetIdx] || activePage;
    const lockedLayerIds = new Set(livePage.layers.filter((l) => l.locked).map((l) => l.id));
    const eraseRadius = getEraserRadius();
    const lastPt = ptsToErase[ptsToErase.length - 1];
    const cursorPayload = {
      x: Math.round(lastPt.x * 10) / 10,
      y: Math.round(lastPt.y * 10) / 10,
      r: eraseRadius,
    };

    // Compute batch AABB once so 99% of strokes on dense pages are skipped in O(1) via WeakMap getStrokeBounds!
    let bMinX = Infinity,
      bMinY = Infinity,
      bMaxX = -Infinity,
      bMaxY = -Infinity;
    for (let i = 0; i < ptsToErase.length; i++) {
      const p = ptsToErase[i];
      if (p.x < bMinX) bMinX = p.x;
      if (p.y < bMinY) bMinY = p.y;
      if (p.x > bMaxX) bMaxX = p.x;
      if (p.y > bMaxY) bMaxY = p.y;
    }

    const filterOrphanedMathGraphTexts = (
      texts: TextObject[],
      remainingStrokes: StrokeObject[]
    ): { nextTexts: TextObject[]; textsChanged: boolean } => {
      if (!texts || texts.length === 0) return { nextTexts: texts, textsChanged: false };
      let survivingMathGroups: Set<string> | null = null;
      let changed = false;
      const nextTexts = texts.filter((t) => {
        if (lockedLayerIds.has(t.layerId)) return true;
        const isMathTxt =
          t.groupId?.startsWith('math-graph-grp-') || t.id.startsWith('math-graph-txt-');
        if (!isMathTxt) return true;
        if (!survivingMathGroups) {
          survivingMathGroups = new Set<string>();
          for (let i = 0; i < remainingStrokes.length; i++) {
            const g = remainingStrokes[i].groupId;
            if (g && g.startsWith('math-graph-grp-')) survivingMathGroups.add(g);
          }
        }
        const hasParentStrokes = Boolean(t.groupId && survivingMathGroups.has(t.groupId));
        if (!hasParentStrokes) {
          changed = true;
          return false;
        }
        return true;
      });
      return { nextTexts: changed ? nextTexts : texts, textsChanged: changed };
    };

    const computeErasedPage = (page: NotePage): { nextPage: NotePage; modified: boolean } => {
      if (eraserSubType === 'stroke' || eraserSubType === 'highlighter-only') {
        const removedIds: string[] = [];
        const filtered = page.strokes.filter((s) => {
          if (lockedLayerIds.has(s.layerId)) return true;
          if (eraserSubType === 'highlighter-only' && s.tool !== 'highlighter') return true;
          const pad =
            eraseRadius +
            (s.tool === 'highlighter' ? (s.width || 3) * 1.9 : (s.width || 2) * 0.5) +
            6;
          const sb = getStrokeBounds(s);
          if (
            sb.maxX < bMinX - pad ||
            sb.minX > bMaxX + pad ||
            sb.maxY < bMinY - pad ||
            sb.minY > bMaxY + pad
          ) {
            return true;
          }
          const hit = ptsToErase.some((pt) => isPointNearStroke(pt, s, eraseRadius, false, true));
          if (hit) removedIds.push(s.id);
          return !hit;
        });
        const { nextTexts, textsChanged } = filterOrphanedMathGraphTexts(page.texts || [], filtered);
        if (removedIds.length === 0 && !textsChanged) return { nextPage: page, modified: false };
        if (removedIds.length > 0 && !isTvReceiverModeRef.current && liveTvSenderRef.current) {
          liveTvSenderRef.current.sendLiveErase({
            pageId: page.id,
            removedIds,
            addedStrokes: [],
            cursorPt: cursorPayload,
          });
        }
        return {
          nextPage: {
            ...page,
            strokes: removedIds.length > 0 ? filtered : page.strokes,
            texts: nextTexts,
          },
          modified: true,
        };
      } else {
        // Pixel / Segment Eraser ('precision'):
        // Pre-filter each stroke once against the batch AABB before running exact circle-segment splitting!
        const nextStrokes: StrokeObject[] = [];
        let anyModified = false;
        const origIds = new Set<string>();

        for (let sIdx = 0; sIdx < page.strokes.length; sIdx++) {
          const s = page.strokes[sIdx];
          origIds.add(s.id);
          if (lockedLayerIds.has(s.layerId)) {
            nextStrokes.push(s);
            continue;
          }
          const pad =
            eraseRadius +
            (s.tool === 'highlighter' ? (s.width || 3) * 1.9 : (s.width || 2) * 0.5) +
            (s.shapeType ? 48 : 8);
          const sb = getStrokeBounds(s);
          if (
            sb.maxX < bMinX - pad ||
            sb.minX > bMaxX + pad ||
            sb.maxY < bMinY - pad ||
            sb.minY > bMaxY + pad
          ) {
            nextStrokes.push(s);
            continue;
          }

          let pieces: StrokeObject[] = [s];
          for (let pIdx = 0; pIdx < ptsToErase.length && pieces.length > 0; pIdx++) {
            const pt = ptsToErase[pIdx];
            const splitPieces: StrokeObject[] = [];
            for (let k = 0; k < pieces.length; k++) {
              const res = eraseStrokeByCircle(pieces[k], pt, eraseRadius);
              if (res.modified) {
                anyModified = true;
                splitPieces.push(...res.pieces);
              } else {
                splitPieces.push(pieces[k]);
              }
            }
            pieces = splitPieces;
          }
          for (let k = 0; k < pieces.length; k++) {
            nextStrokes.push(pieces[k]);
          }
        }

        const { nextTexts, textsChanged } = filterOrphanedMathGraphTexts(
          page.texts || [],
          anyModified ? nextStrokes : page.strokes
        );
        if (!anyModified && !textsChanged) return { nextPage: page, modified: false };
        if (anyModified && !isTvReceiverModeRef.current && liveTvSenderRef.current) {
          const finalIds = new Set(nextStrokes.map((s) => s.id));
          const removedIds: string[] = [];
          origIds.forEach((id) => {
            if (!finalIds.has(id)) removedIds.push(id);
          });
          const addedStrokes = nextStrokes.filter((s) => !origIds.has(s.id));
          liveTvSenderRef.current.sendLiveErase({
            pageId: page.id,
            removedIds,
            addedStrokes,
            cursorPt: cursorPayload,
          });
        }
        return {
          nextPage: {
            ...page,
            strokes: anyModified ? nextStrokes : page.strokes,
            texts: nextTexts,
          },
          modified: true,
        };
      }
    };

    if (isActivelyErasingRef.current) {
      const { nextPage, modified } = computeErasedPage(livePage);
      if (modified) {
        if (!eraserUndoRecordedRef.current) {
          eraserUndoRecordedRef.current = true;
          pushUndoSnapshot(livePage);
        }
        eraserDidModifyRef.current = true;
        const nextPages = liveNb.pages.map((p, idx) => (idx === targetIdx ? nextPage : p));
        const nextNb: Notebook = {
          ...liveNb,
          updatedAt: getMonotonicIsoTimestamp(
            liveNb.updatedAt,
            remoteUpdatedAtMapRef.current.get(liveNb.id)
          ),
          pages: nextPages,
        };
        activeNotebookLiveRef.current = nextNb;
        notebooksRef.current = notebooksRef.current.map((nb) =>
          nb.id === nextNb.id ? nextNb : nb
        );
        if (eraserRenderRafRef.current === null) {
          eraserRenderRafRef.current = window.requestAnimationFrame(() => {
            eraserRenderRafRef.current = null;
            renderStaticSceneRef.current(false);
          });
        }
      } else if (!isTvReceiverModeRef.current && liveTvSenderRef.current) {
        liveTvSenderRef.current.sendLiveErase({
          pageId: livePage.id,
          removedIds: [],
          cursorPt: cursorPayload,
        });
      }
      return;
    }

    let didEraseStrokes = false;
    updateActivePage((page) => {
      const { nextPage, modified } = computeErasedPage(page);
      didEraseStrokes = modified;
      return nextPage;
    }, false);

    if (!didEraseStrokes && !isTvReceiverModeRef.current && liveTvSenderRef.current) {
      liveTvSenderRef.current.sendLiveErase({
        pageId: livePage.id,
        removedIds: [],
        cursorPt: cursorPayload,
      });
    }
  };

  return eraseAtPoints;
}

export interface createTryMatchManualArrowheadOnLineCtx {

  [key: string]: any;
}

export function createTryMatchManualArrowheadOnLine(fnCtx: createTryMatchManualArrowheadOnLineCtx) {

  const tryMatchManualArrowheadOnLine = (
    rawPts: BezierPoint[],
    candidateStrokes: StrokeObject[],
    targetLayerId: string
  ): StrokeObject | null => {
    if (rawPts.length < 3 || candidateStrokes.length === 0) return null;
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity,
      totalLen = 0;
    for (let i = 0; i < rawPts.length; i++) {
      const p = rawPts[i];
      if (i > 0) totalLen += distance(rawPts[i - 1], p);
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    const diag = Math.hypot(maxX - minX, maxY - minY);
    const directDist = distance(rawPts[0], rawPts[rawPts.length - 1]);

    // Only inspect the most recent stroke on the target layer so handwriting near older lines is never converted!
    let targetCandidate: StrokeObject | null = null;
    for (let idx = candidateStrokes.length - 1; idx >= 0; idx--) {
      const cand = candidateStrokes[idx];
      if ((cand.layerId || 'layer-1') === targetLayerId) {
        targetCandidate = cand;
        break;
      }
    }
    if (!targetCandidate) return null;
    const s = targetCandidate;
    if (s.groupId || s.points.length < 2 || s.points[0]?.twist === 999) return null;

    const isAutoLineOrArrow =
      s.isShape &&
      (s.shapeType === 'line' || s.shapeType === 'arrow' || s.shapeType === 'implies') &&
      s.points.length === 2;

    const p0Check = s.points[0];
    const p1Check = s.points[s.points.length - 1];
    const shaftDx = p1Check.x - p0Check.x;
    const shaftDy = p1Check.y - p0Check.y;
    const isHorizontalShaft =
      Math.abs(shaftDx) >= 24 && Math.abs(shaftDy) <= Math.max(8, Math.abs(shaftDx) * 0.25);
    const useRelaxedChevron = isAutoLineOrArrow || isHorizontalShaft;

    // Two-tier gating:
    // - Snapped straight lines (`isAutoLineOrArrow`) or horizontal shafts (`isHorizontalShaft`, for quick `—` + `>` => `⇒`)
    //   accept compact/slightly-curved hand-drawn V tips naturally.
    // - Non-horizontal freehand strokes stay ultra-strict so Greek handwriting (μ, ρ, π, 1, -, =) NEVER becomes an arrow!
    const minDiag = useRelaxedChevron ? 7 : 10;
    const minTotalLen = useRelaxedChevron ? 10 : 14;
    const minDirect = useRelaxedChevron ? Math.max(5.5, diag * 0.3) : Math.max(8, diag * 0.34);
    const maxDirectRatio = useRelaxedChevron ? 0.94 : 0.82;
    if (diag < minDiag || diag > 78 || totalLen < minTotalLen || totalLen > 140) return null;
    // Reject straight lines always; for non-relaxed freehand also reject closed loops (like ρ, ο, 0, α).
    // For relaxed snapped/horizontal shafts, closed triangular arrowheads ('▷') at the exact tip are allowed and checked below.
    if (directDist / Math.max(1, totalLen) > maxDirectRatio) {
      return null;
    }
    const isOpenChevronCandidate = directDist > minDirect;
    if (!useRelaxedChevron && !isOpenChevronCandidate) {
      return null;
    }

    let isStraightFreehand = false;
    if (!isAutoLineOrArrow && !s.isShape && s.points.length >= 2) {
      let sPathLen = 0;
      for (let k = 1; k < s.points.length; k++) {
        sPathLen += distance(s.points[k - 1], s.points[k]);
      }
      const sChord = distance(s.points[0], s.points[s.points.length - 1]);
      // For horizontal lines (for `—` + `>` => `⇒`), allow compact straight shafts (>= 26px, >= 0.93 straightness).
      // For non-horizontal freehand shafts, require >= 65px & >= 0.95 straightness so letter stems (μ, ρ, π, 1) are NEVER matched.
      if (isHorizontalShaft) {
        if (sChord >= 26 && sChord / Math.max(1, sPathLen) >= 0.93) {
          isStraightFreehand = true;
        }
      } else if (sChord >= 65 && sChord / Math.max(1, sPathLen) >= 0.95) {
        isStraightFreehand = true;
      }
    }
    if (!isAutoLineOrArrow && !isStraightFreehand) return null;

    const p0 = s.points[0];
    const p1 = s.points[s.points.length - 1];
    const lineLen = distance(p0, p1);
    const minLineLen = useRelaxedChevron ? 26 : 60;
    const maxDiagForShaft = useRelaxedChevron
      ? Math.min(72, Math.max(32, lineLen * 0.85))
      : Math.min(72, lineLen * 0.6);
    if (lineLen < minLineLen || diag > maxDiagForShaft) return null;

    const endpoints: { which: 'end' | 'start'; E: BezierPoint; A: BezierPoint }[] = [];
    if (!s.arrowEnd) endpoints.push({ which: 'end', E: p1, A: p0 });
    if (!s.arrowStart) endpoints.push({ which: 'start', E: p0, A: p1 });

    for (const ep of endpoints) {
      const ux = (ep.E.x - ep.A.x) / lineLen;
      const uy = (ep.E.y - ep.A.y) / lineLen;
      const nx = -uy;
      const ny = ux;

      let apexIdx = 0;
      let maxLx = -Infinity;
      let minLx = Infinity;
      let minLy = Infinity;
      let maxLy = -Infinity;
      const lxArr: number[] = [];
      const lyArr: number[] = [];

      for (let i = 0; i < rawPts.length; i++) {
        const dx = rawPts[i].x - ep.E.x;
        const dy = rawPts[i].y - ep.E.y;
        const lx = dx * ux + dy * uy;
        const ly = dx * nx + dy * ny;
        lxArr.push(lx);
        lyArr.push(ly);
        if (lx > maxLx) {
          maxLx = lx;
          apexIdx = i;
        }
        if (lx < minLx) minLx = lx;
        if (ly < minLy) minLy = ly;
        if (ly > maxLy) maxLy = ly;
      }

      if (apexIdx <= 0 || apexIdx >= rawPts.length - 1) continue;
      const apexPt = rawPts[apexIdx];
      const apexLy = lyArr[apexIdx];
      const perpSpan = maxLy - minLy;

      // Apex must sit directly on/at (or slightly ahead of / inset from) the tip of the line endpoint E
      if (distance(apexPt, ep.E) > (useRelaxedChevron ? 40 : 14)) continue;
      if (maxLx < (useRelaxedChevron ? -18 : -5) || maxLx > (useRelaxedChevron ? 38 : 16)) continue;
      if (minLx < -48 || minLx > (useRelaxedChevron ? 16 : -4)) continue;
      if (maxLx - minLx < (useRelaxedChevron ? 3.5 : 6)) continue;
      if (perpSpan < (useRelaxedChevron ? 7 : 9) || perpSpan > 58) continue;
      if (Math.abs(apexLy) > (useRelaxedChevron ? 16 : 8)) continue;

      const firstLx = lxArr[0];
      const lastLx = lxArr[rawPts.length - 1];
      const firstLy = lyArr[0];
      const lastLy = lyArr[rawPts.length - 1];

      let leg1PathLen = 0;
      for (let i = 1; i <= apexIdx; i++) {
        leg1PathLen += distance(rawPts[i - 1], rawPts[i]);
      }
      let leg2PathLen = 0;
      for (let i = apexIdx + 1; i < rawPts.length; i++) {
        leg2PathLen += distance(rawPts[i - 1], rawPts[i]);
      }

      const leg1Chord = distance(rawPts[0], apexPt);
      const leg2Chord = distance(apexPt, rawPts[rawPts.length - 1]);

      // Both legs of the '>' chevron must straddle opposite sides of the shaft.
      // Slightly more natural curve/angle tolerance on snapped straight shafts & horizontal implies shafts,
      // while keeping non-horizontal freehand shafts ultra-strict so handwriting never triggers false arrows.
      const isStrictChevronV =
        isOpenChevronCandidate &&
        (useRelaxedChevron
          ? leg1Chord >= 4.5 &&
            leg2Chord >= 4.5 &&
            leg1Chord <= 48 &&
            leg2Chord <= 48 &&
            Math.min(leg1Chord, leg2Chord) >= Math.max(leg1Chord, leg2Chord) * 0.3 &&
            leg1Chord / Math.max(1, leg1PathLen) >= 0.68 &&
            leg2Chord / Math.max(1, leg2PathLen) >= 0.68 &&
            leg1Chord + leg2Chord >= totalLen * 0.7 &&
            maxLx - firstLx >= Math.max(2, leg1Chord * 0.18) &&
            maxLx - lastLx >= Math.max(2, leg2Chord * 0.18) &&
            firstLy * lastLy < 0 &&
            Math.min(Math.abs(firstLy), Math.abs(lastLy)) >= 2.0 &&
            Math.abs(firstLy - lastLy) >= 6.5
          : leg1Chord >= 7 &&
            leg2Chord >= 7 &&
            leg1Chord <= 42 &&
            leg2Chord <= 42 &&
            Math.min(leg1Chord, leg2Chord) >= Math.max(leg1Chord, leg2Chord) * 0.45 &&
            leg1Chord / Math.max(1, leg1PathLen) >= 0.88 &&
            leg2Chord / Math.max(1, leg2PathLen) >= 0.88 &&
            leg1Chord + leg2Chord >= totalLen * 0.88 &&
            maxLx - firstLx >= Math.max(6, leg1Chord * 0.48) &&
            maxLx - lastLx >= Math.max(6, leg2Chord * 0.48) &&
            firstLy * lastLy < 0 &&
            Math.min(Math.abs(firstLy), Math.abs(lastLy)) >= 4 &&
            Math.abs(firstLy - lastLy) >= 9);

      // Also accept a small hand-drawn closed/semi-closed triangle arrowhead ('▷') right at the tip of a snapped/horizontal shaft!
      const isClosedTriangleHead =
        useRelaxedChevron &&
        !isStrictChevronV &&
        diag <= 64 &&
        minLx >= -28 &&
        minLx <= 14 &&
        maxLx >= 3 &&
        maxLx <= 38 &&
        maxLx - minLx >= 5 &&
        minLy <= -2.5 &&
        maxLy >= 2.5 &&
        perpSpan >= 7 &&
        perpSpan <= 54 &&
        Math.abs(apexLy) <= 13 &&
        leg1PathLen >= 5 &&
        leg2PathLen >= 5;

      if (!isStrictChevronV && !isClosedTriangleHead) continue;

      const tipAdvance = Math.max(0, Math.min(34, maxLx));
      const newTipPt: BezierPoint = {
        x: ep.E.x + ux * tipAdvance,
        y: ep.E.y + uy * tipAdvance,
        pressure: 0.7,
      };
      const tailPt: BezierPoint = {
        x: ep.A.x,
        y: ep.A.y,
        pressure: 0.7,
      };

      // Horizontal line + hand-drawn '>' => Mathematical Implies (`⇒`) or If-And-Only-If (`⇔`)!
      // (Single horizontal arrow `→` remains 1-click via double-tap on the line endpoint;
      //  vertical/diagonal lines with manual '>' keep standard vector `'arrow'` / `'double-arrow'`.)
      const isHorizontalImplies =
        s.shapeType === 'implies' ||
        (Math.abs(ep.E.x - ep.A.x) >= 24 &&
          Math.abs(ep.E.y - ep.A.y) <= Math.max(10, Math.abs(ep.E.x - ep.A.x) * 0.25));

      if (isHorizontalImplies) {
        const midY = (tailPt.y + newTipPt.y) / 2;
        tailPt.y = midY;
        newTipPt.y = midY;
      }

      if (ep.which === 'end') {
        const isDouble = Boolean(s.arrowStart);
        return {
          ...s,
          isShape: true,
          shapeType: isHorizontalImplies
            ? isDouble
              ? 'iff'
              : 'implies'
            : isDouble
            ? 'double-arrow'
            : 'arrow',
          arrowEnd: true,
          arrowStart: isDouble ? true : false,
          points: [
            tailPt,
            {
              ...newTipPt,
              cx: (tailPt.x + newTipPt.x) / 2,
              cy: (tailPt.y + newTipPt.y) / 2,
            },
          ],
          keyNodeIndices: undefined,
        };
      } else if (s.arrowEnd) {
        return {
          ...s,
          isShape: true,
          shapeType: isHorizontalImplies ? 'iff' : 'double-arrow',
          arrowStart: true,
          arrowEnd: true,
          points: [
            newTipPt,
            {
              ...tailPt,
              cx: (newTipPt.x + tailPt.x) / 2,
              cy: (newTipPt.y + tailPt.y) / 2,
            },
          ],
          keyNodeIndices: undefined,
        };
      } else {
        return {
          ...s,
          isShape: true,
          shapeType: isHorizontalImplies ? 'implies' : 'arrow',
          arrowEnd: true,
          arrowStart: false,
          points: [
            tailPt,
            {
              ...newTipPt,
              cx: (tailPt.x + newTipPt.x) / 2,
              cy: (tailPt.y + newTipPt.y) / 2,
            },
          ],
          keyNodeIndices: undefined,
        };
      }
    }
    return null;
  };

  return tryMatchManualArrowheadOnLine;
}
