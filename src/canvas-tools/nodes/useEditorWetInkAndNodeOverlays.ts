/**
 * 120Hz Wet-Ink Overlay, Eraser Cursor & Direct-Node / Smart-Alignment Helpers
 * Pure synchronous builder extracted from `src/App.tsx` (0 React hooks, 0ms pointer overhead).
 */

import type { BezierPoint, TextObject } from '../../types/note';
import {
  createRenderLiveOverlayStroke,
  createProjectPointOntoRenderedSegment,
  createComputeHoverAddNodePoint,
  createInsertNodeAtHoverPreview,
  createDrawParallelSnapGuidesOverlay,
  createHandleToggleNodeBezier,
  createHandleDeleteSingleNode,
  createDrawSmartAlignmentGuidesForBox,
  createEraseAtPoints,
  createTryMatchManualArrowheadOnLine,
} from './nodeAndOverlayHelpers';
import { createParallelNodeSnapper } from '../geometry/computeParallelNodeSnap';
import {
  createFindHoveredNodeOnStroke,
  createGetReferenceSnapBoxes,
  createGetSelectionCombinedBox,
  createDrawOneToOneSnapOverlay,
} from '../geometry/boundsAndDiagramHelpers';

export function buildEditorWetInkAndNodeOverlays(deps: Record<string, any>) {
  const {
    CANVAS_DPR,
    activeBezierNodeRef,
    activeCanvasRef,
    activeCtxRef,
    activeDrawingPageIndexRef,
    activeLayerId,
    activeNotebook,
    activeNotebookLiveRef,
    activePage,
    activePageIndex,
    activeTool,
    arrowEnd,
    canDeleteStrokeNode,
    canvasRectRef,
    clearActiveOverlay,
    currentActivePageIdForRuler,
    currentStrokePtsRef,
    drawStrokeOnContext,
    eraserDidModifyRef,
    eraserRenderRafRef,
    eraserSize,
    eraserSubType,
    eraserUndoRecordedRef,
    fillStyle,
    fillTransparency,
    getEffectiveRulerGeometry,
    getStrokeBounds,
    getTextVisualBounds,
    getValidFreehandKeyNodeIndices,
    isActivelyErasingRef,
    isPointNearStroke,
    isShapeWithoutNodes,
    isTvReceiverModeRef,
    lastWetInkBroadcastMsRef,
    lineStyle,
    liveTvSenderRef,
    notebooksRef,
    penSubType,
    pushUndoSnapshot,
    remoteUpdatedAtMapRef,
    renderStaticSceneRef,
    rulerState,
    rulersByPageId,
    setFocusedNodeUiSynced,
    shapePreset,
    showToast,
    snappedCurrentStrokeRef,
    strokeColor,
    strokeWidth,
    textSmartAlignBridgeRef,
    updateActivePage,
    waveGuideColor,
    zoomRef,
  } = deps;

  const renderLiveOverlayStroke = (
    ...args: Parameters<ReturnType<typeof createRenderLiveOverlayStroke>>
  ) =>
    createRenderLiveOverlayStroke({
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
      CANVAS_DPR,
    })(...args);

  const broadcastCurrentWetInk60fps = () => {
    if (isTvReceiverModeRef.current || !liveTvSenderRef.current) return;
    const now = performance.now();
    if (now - lastWetInkBroadcastMsRef.current < 16) return;
    lastWetInkBroadcastMsRef.current = now;
    const pts = currentStrokePtsRef.current;
    if (pts.length === 0) return;
    liveTvSenderRef.current.sendLiveInk({
      active: true,
      pageId: activePage.id,
      isLaser: false,
      tool: activeTool === 'highlighter' ? 'highlighter' : activeTool === 'pencil' ? 'pencil' : 'pen',
      penType: penSubType,
      lineStyle,
      color: strokeColor,
      width: activeTool === 'highlighter' ? Math.max(16, strokeWidth * 4.5) : strokeWidth,
      opacity: activeTool === 'highlighter' ? 0.42 : 1,
      pts: pts.slice(-240),
    });
  };

  const applyWetInkBrushStyle = (ctx: CanvasRenderingContext2D) => {
    ctx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);
    ctx.strokeStyle = strokeColor;
    const isHl = activeTool === 'highlighter';
    const W = isHl ? Math.max(16, strokeWidth * 4.5) : strokeWidth;
    ctx.lineWidth = W;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (isHl) {
      const blur = Math.max(2, Math.min(6, W * 0.08));
      if (typeof (ctx as any).filter === 'string') {
        ctx.filter = `blur(${blur}px)`;
      } else {
        ctx.shadowColor = strokeColor;
        ctx.shadowBlur = blur;
      }
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = 0.38;
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
  };

  const drawInitialDot = (pt: BezierPoint) => {
    const ctx = activeCtxRef.current;
    if (!ctx) return;
    ctx.save();
    applyWetInkBrushStyle(ctx);
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineTo(pt.x + 0.08, pt.y + 0.08);
    ctx.stroke();
    ctx.restore();
    broadcastCurrentWetInk60fps();
  };

  const drawTwoPointSegment = (p0: BezierPoint, p1: BezierPoint) => {
    const ctx = activeCtxRef.current;
    if (!ctx) return;
    ctx.save();
    applyWetInkBrushStyle(ctx);
    const midX = (p0.x + p1.x) / 2;
    const midY = (p0.y + p1.y) / 2;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(midX, midY);
    ctx.stroke();
    ctx.restore();
    broadcastCurrentWetInk60fps();
  };

  const drawIncrementalSegment = (pPrev2: BezierPoint, pPrev1: BezierPoint, pCurr: BezierPoint) => {
    const ctx = activeCtxRef.current;
    if (!ctx) return;
    ctx.save();
    applyWetInkBrushStyle(ctx);
    const mid1X = (pPrev2.x + pPrev1.x) / 2;
    const mid1Y = (pPrev2.y + pPrev1.y) / 2;
    const mid2X = (pPrev1.x + pCurr.x) / 2;
    const mid2Y = (pPrev1.y + pCurr.y) / 2;
    ctx.beginPath();
    ctx.moveTo(mid1X, mid1Y);
    ctx.quadraticCurveTo(pPrev1.x, pPrev1.y, mid2X, mid2Y);
    ctx.stroke();
    ctx.restore();
    broadcastCurrentWetInk60fps();
  };

  const getCanvasPointFromNative = (clientX: number, clientY: number, pressure = 0.55): BezierPoint => {
    const canvas = activeCanvasRef.current!;
    const rect = canvasRectRef.current || canvas.getBoundingClientRect();
    const logicalW = canvas.width / CANVAS_DPR;
    const logicalH = canvas.height / CANVAS_DPR;
    const scaleX = logicalW / rect.width;
    const scaleY = logicalH / rect.height;
    let x = (clientX - rect.left) * scaleX;
    let y = (clientY - rect.top) * scaleY;

    const drawPageObj = activeNotebook.pages[activeDrawingPageIndexRef.current] || activePage;
    const drawPageId = drawPageObj?.id || activePage.id || currentActivePageIdForRuler;
    const drawPageRuler = rulersByPageId[drawPageId] || drawPageObj?.ruler || rulerState;
    if (drawPageRuler.visible && ['pen', 'pencil', 'highlighter'].includes(activeTool)) {
      const rGeom = getEffectiveRulerGeometry(drawPageRuler, logicalW, logicalH);
      const dx = x - rGeom.centerX;
      const dy = y - rGeom.centerY;
      const localY = -dx * rGeom.sinA + dy * rGeom.cosA;
      const localX = dx * rGeom.cosA + dy * rGeom.sinA;
      const halfRulerW = rGeom.effectiveRulerW / 2;
      const halfRulerH = rGeom.rulerH / 2;
      if (Math.abs(localY) < halfRulerH + 18 && Math.abs(localX) <= halfRulerW + 12) {
        const snapLocalY = localY >= 0 ? halfRulerH : -halfRulerH;
        x = rGeom.centerX + localX * rGeom.cosA - snapLocalY * rGeom.sinA;
        y = rGeom.centerY + localX * rGeom.sinA + snapLocalY * rGeom.cosA;
      }
    }

    return {
      x,
      y,
      pressure: pressure > 0 ? pressure : 0.55,
    };
  };

  const isPointInPolygon = (pt: { x: number; y: number }, poly: { x: number; y: number }[]) => {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i].x;
      const yi = poly[i].y;
      const xj = poly[j].x;
      const yj = poly[j].y;
      const intersect =
        yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-9) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  };

  const projectPointOntoRenderedSegment = (
    ...args: Parameters<ReturnType<typeof createProjectPointOntoRenderedSegment>>
  ) => createProjectPointOntoRenderedSegment({})(...args);

  const computeHoverAddNodePoint = (
    ...args: Parameters<ReturnType<typeof createComputeHoverAddNodePoint>>
  ) =>
    createComputeHoverAddNodePoint({
      getValidFreehandKeyNodeIndices,
      isShapeWithoutNodes,
      projectPointOntoRenderedSegment,
      zoomRef,
    })(...args);

  const insertNodeAtHoverPreview = (
    ...args: Parameters<ReturnType<typeof createInsertNodeAtHoverPreview>>
  ) => createInsertNodeAtHoverPreview({ computeHoverAddNodePoint })(...args);

  const findHoveredNodeOnStroke = (
    ...args: Parameters<ReturnType<typeof createFindHoveredNodeOnStroke>>
  ) =>
    createFindHoveredNodeOnStroke({
      getValidFreehandKeyNodeIndices,
      isShapeWithoutNodes,
      zoomRef,
    })(...args);

  const drawRedNodeTrashOverlay = (delNode: {
    strokeId?: string;
    nodeIdx?: number;
    x: number;
    y: number;
    btnX: number;
    btnY: number;
    bezierBtnX?: number;
    bezierBtnY?: number;
  }) => {
    clearActiveOverlay();
    const aCtx = activeCtxRef.current;
    if (!aCtx) return;
    const s = 1 / Math.min(2.4, Math.max(0.85, zoomRef.current));
    aCtx.save();
    aCtx.strokeStyle = 'rgba(37, 99, 235, 0.45)';
    aCtx.lineWidth = 2.2 * s;
    aCtx.beginPath();
    aCtx.arc(delNode.x, delNode.y, 9.5 * s, 0, Math.PI * 2);
    aCtx.stroke();
    aCtx.restore();
    if (delNode.strokeId !== undefined && delNode.nodeIdx !== undefined) {
      setFocusedNodeUiSynced({ strokeId: delNode.strokeId, nodeIdx: delNode.nodeIdx });
    }
  };

  const computeParallelNodeSnap = createParallelNodeSnapper({});

  const drawParallelSnapGuidesOverlay = (
    ...args: Parameters<ReturnType<typeof createDrawParallelSnapGuidesOverlay>>
  ) =>
    createDrawParallelSnapGuidesOverlay({ activeCanvasRef, activeCtxRef, CANVAS_DPR })(...args);

  const handleToggleNodeBezier = (
    ...args: Parameters<ReturnType<typeof createHandleToggleNodeBezier>>
  ) =>
    createHandleToggleNodeBezier({
      activeBezierNodeRef,
      activePage,
      pushUndoSnapshot,
      showToast,
      updateActivePage,
    })(...args);

  const handleDeleteSingleNode = (
    ...args: Parameters<ReturnType<typeof createHandleDeleteSingleNode>>
  ) =>
    createHandleDeleteSingleNode({
      activePage,
      canDeleteStrokeNode,
      pushUndoSnapshot,
      showToast,
      updateActivePage,
    })(...args);

  const getTextAlignmentBox = (
    t: TextObject
  ): { minX: number; maxX: number; minY: number; maxY: number; cx: number; cy: number } => {
    const domEl = document.querySelector(`[data-text-id="${t.id}"]`) as HTMLElement | null;
    const w = domEl && domEl.offsetWidth > 0 ? domEl.offsetWidth : t.boxWidth || 0;
    const h = domEl && domEl.offsetHeight > 0 ? domEl.offsetHeight : t.boxHeight || 0;
    if (w <= 0 || h <= 0) {
      const vb = getTextVisualBounds(t);
      return {
        minX: vb.minX,
        maxX: vb.maxX,
        minY: vb.minY,
        maxY: vb.maxY,
        cx: vb.cx,
        cy: vb.cy,
      };
    }
    return {
      minX: t.x,
      maxX: t.x + w,
      minY: t.y,
      maxY: t.y + h,
      cx: t.x + w / 2,
      cy: t.y + h / 2,
    };
  };

  const getReferenceSnapBoxes = (
    ...args: Parameters<ReturnType<typeof createGetReferenceSnapBoxes>>
  ) => createGetReferenceSnapBoxes({ activePage, getStrokeBounds, getTextAlignmentBox })(...args);

  const getSelectionCombinedBox = (
    ...args: Parameters<ReturnType<typeof createGetSelectionCombinedBox>>
  ) =>
    createGetSelectionCombinedBox({ activePage, getStrokeBounds, getTextAlignmentBox })(...args);

  const drawSmartAlignmentGuidesForBox = (
    ...args: Parameters<ReturnType<typeof createDrawSmartAlignmentGuidesForBox>>
  ) =>
    createDrawSmartAlignmentGuidesForBox({ activeCtxRef, activePage, clearActiveOverlay })(...args);

  textSmartAlignBridgeRef.current = {
    getReferenceSnapBoxes,
    drawSmartAlignmentGuidesForBox,
    clearActiveOverlay,
  };

  const drawOneToOneSnapOverlay = (
    ...args: Parameters<ReturnType<typeof createDrawOneToOneSnapOverlay>>
  ) => createDrawOneToOneSnapOverlay({ activeCtxRef, clearActiveOverlay })(...args);

  const getEraserRadius = () => {
    if (eraserSize === 'small') {
      return eraserSubType === 'precision' ? 6 : 10;
    }
    if (eraserSize === 'medium') {
      return eraserSubType === 'precision' ? 13 : 18;
    }
    return eraserSubType === 'precision' ? 46 : 60;
  };

  const drawEraserCursorOverlay = (pt: { x: number; y: number }) => {
    const canvas = activeCanvasRef.current;
    const ctx = activeCtxRef.current;
    if (!canvas || !ctx) return;
    const r = getEraserRadius();
    ctx.save();
    ctx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);
    ctx.clearRect(0, 0, canvas.width / CANVAS_DPR, canvas.height / CANVAS_DPR);
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
    if (eraserSubType === 'precision') {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.12)';
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = 'rgba(220, 38, 38, 0.85)';
      ctx.setLineDash([3, 2]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 1.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(220, 38, 38, 0.9)';
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(148, 163, 184, 0.18)';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(71, 85, 105, 0.75)';
      ctx.stroke();
    }
    ctx.restore();
  };

  const eraseAtPoints = (...args: Parameters<ReturnType<typeof createEraseAtPoints>>) =>
    createEraseAtPoints({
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
      updateActivePage,
    })(...args);

  const tryMatchManualArrowheadOnLine = (
    ...args: Parameters<ReturnType<typeof createTryMatchManualArrowheadOnLine>>
  ) => createTryMatchManualArrowheadOnLine({})(...args);

  return {
    computeHoverAddNodePoint,
    computeParallelNodeSnap,
    drawEraserCursorOverlay,
    drawIncrementalSegment,
    drawInitialDot,
    drawOneToOneSnapOverlay,
    drawParallelSnapGuidesOverlay,
    drawRedNodeTrashOverlay,
    drawSmartAlignmentGuidesForBox,
    drawTwoPointSegment,
    eraseAtPoints,
    findHoveredNodeOnStroke,
    getCanvasPointFromNative,
    getEraserRadius,
    getReferenceSnapBoxes,
    getSelectionCombinedBox,
    handleDeleteSingleNode,
    handleToggleNodeBezier,
    insertNodeAtHoverPreview,
    isPointInPolygon,
    renderLiveOverlayStroke,
    tryMatchManualArrowheadOnLine,
  };
}
