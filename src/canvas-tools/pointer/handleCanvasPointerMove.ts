import type { ParallelSnapGuide } from "../geometry/computeParallelNodeSnap";
import React from "react";
import { A4_GRID_STEP_PX, BezierPoint, NotePage, SpringSimConfig, StrokeObject, ToolType, getPageLogicalHeight, getPageLogicalWidth } from "../../types/note";
import { adaptCircuitWiresOnComponentMove, adaptCircuitWiresOnScaleTransform, classifyCircuitStrokeKind, expandWholeCircuitStrokeIds, getCircuitComponentsWithTerminals, getCircuitWireRailSnapDelta, repairCircuitMeterStrokes } from "../../simulations";
import {
  SPRING_MASS_SHAPE_TYPES,
  findBestPerpendicularSupportForSpring,
  resolveFixedEndForMassAttachment,
} from "../../simulations/modules/springs/springSupportGeometry";
import { applyAngleArmMoveToStrokes, computeSnappedAngleArmPosition, getAngleGeometry } from "../../utils/interactiveAngleTool";
import { computeFreehandKeyNodeIndices, computeInclinedPlaneBlockPoints, convertOpenStrokeToBezierSplinePoints, deformStrokeAtKeyNode, distance, isScribbleEraseGesture, recognizeAndSnapShape, recomputeAutoSmoothHandles, reverseBezierPointsExact, snapMagneticLassoPoint, tryMatchShadowCornerOnBox, tryMatchSphereEquatorOnCircle, weldFreehandEndpointsSmoothly } from "../../utils/geometryAndAlgorithms";
import { getWeightHomeSpringId, isHookeMultiSpringPage } from "../../features/livePdf/hookeLivePdfLock";
import { isLocalPointOnRotateArc, selectionRotateHoverState } from "../hitTest/canvasHitTestHelpers";
import type { Notebook } from "../../types/note";
import { findGravityMagneticAnchor, straightenGravityRopeEndpoints } from "../../simulations/modules/gravity/gravityMagneticSnap";

import { createPointerMoveSimulations } from "./pointerMoveSimulations";
import { createPointerMoveNodeAndCrop } from "./pointerMoveNodeAndCrop";
import { createPointerMoveSelectionTransform } from "./pointerMoveSelectionTransform";
export interface createCanvasPointerMoveHandlerCtx {
  activeNotebookLiveRef: React.MutableRefObject<Notebook>;
  activePage: NotePage;
  getStrokeBounds: (stroke: StrokeObject) => { minX: number; minY: number; maxX: number; maxY: number };
  selectedImageId: string | null;
  selectedImageIds: string[];
  selectedLassoTextIds: string[];
  selectedStrokeIds: string[];
  setSelectedStrokeIds: React.Dispatch<React.SetStateAction<string[]>>;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createCanvasPointerMoveHandler(ctx: createCanvasPointerMoveHandlerCtx) {
  const {
    activeAngleEditorRef,
    activeBezierNodeRef,
    activeCanvasRef,
    activeCtxRef,
    activeDeleteNodeRef,
    activeDrawingPageIndexRef,
    activeLayerId,
    activeNodeStrokeId,
    activeNotebookLiveRef,
    activePage,
    activePageIndexLiveRef,
    activePointerIdRef,
    activePointerTypeRef,
    activeTool,
    addNodeLongPressRef,
    applySpringSimParametersToStrokes,
    applyTightLassoCropToImage,
    arrowEnd,
    attachMassToSpringAndCreateEquilibriumClone,
    attachPointerToSpring,
    attachVectorsForSynthesis,
    attachWeightToWeightChain,
    atomOverlayHitRef,
    buildForceArrowStroke,
    buildSpringQuadCorners,
    canDeleteStrokeNode,
    cancelAddNodeLongPress,
    cancelEndpointSnapPulse,
    cancelLaserTimers,
    cancelNodeMagnetTimer,
    circuitProposal,
    clearActiveOverlay,
    computeHoverAddNodePoint,
    computeParallelNodeSnap,
    currentStrokePtsRef,
    draggingAngleArmRef,
    draggingAtomHandleRef,
    draggingForceHandleRef,
    draggingGravityGraphRef,
    draggingGravityGraphResizeRef,
    draggingNodeIdx,
    draggingProposalCornerRef,
    draggingSpringAmpHandleRef,
    draggingSpringGraphRef,
    draggingSpringGraphResizeRef,
    draggingSpringMassRef,
    draggingTextRef,
    drawEraserCursorOverlay,
    drawIncrementalSegment,
    drawOneToOneSnapOverlay,
    drawParallelSnapGuidesOverlay,
    drawRedNodeTrashOverlay,
    drawSmartAlignmentGuidesForBox,
    drawTwoPointSegment,
    edgeMapRef,
    endpointSnapHoverRef,
    endpointTapDownRef,
    eraseAtPoints,
    evalCircuitProposalSpan,
    fillStyle,
    fillTransparency,
    finalizeLassoSelection,
    findHoveredNodeOnStroke,
    findNearestStrokeEndpoint,
    getActiveForceSim,
    getActiveSpringSim,
    getCanvasPointFromNative,
    getEraserRadius,
    getReferenceSnapBoxes,
    getSelectionBounds,
    getSelectionCombinedBox,
    getSpringTerminalsAndWidthVec,
    getStrokeBounds,
    getValidFreehandKeyNodeIndices,
    getValidSpringSims,
    getWeightChainIds,
    getWeightChainRootId,
    gravityConfigRef,
    setGravityConfig,
    heatSim,
    heatStopwatchRunning,
    holdAnchorPtRef,
    holdTimerRef,
    holdToSnapEnabled,
    hoverAddNodePreviewRef,
    imageCropMode,
    isDraggingSelectionRef,
    isDrawingRef,
    isLivePdfMode,
    isNearExactInt,
    isPointNearSegment,
    isSpringSimulating,
    knifeCutPtsRef,
    knifeCutTargetId,
    lassoModeRef,
    lassoPolygonRef,
    lastCreatedShapeIdsRef,
    lastEraserPtRef,
    lastHoldMoveTimeRef,
    lastPenActivityTimeRef,
    lastPenLiftTimeRef,
    lastRawCanvasPtRef,
    lineStyle,
    mathGraphDragRef,
    midpointAddNodePulseRafRef,
    nodeMagnetTimerRef,
    orientSpringWidthVec,
    penTapTrackRef,
    pencilHoverTwistRef,
    pendingPhysicsMagnetRef,
    pendulumPhysRef,
    pinchStateRef,
    renderLaserOverlay,
    renderLiveOverlayStroke,
    renderStaticSceneRef,
    scribbleToEraseEnabled,
    selectedImageId,
    selectedImageIds,
    selectedLassoTextIds,
    selectedReactionSimIdsRef,
    selectedStrokeIds,
    selectionTransformRef,
    setActiveAngleEditor,
    setActiveNodeStrokeId,
    setCircuitProposal,
    setCropPolygonPts,
    setDraggingNodeIdx,
    setImageCropMode,
    setNodeMagnetState,
    setSelectedStrokeIds,
    setSpringSettleAnim,
    setSqueezePalettePos,
    shapePreset,
    showSimulationPanel,
    showToast,
    simActiveCategory,
    snapAndAttachSpringToSupport,
    snappedCurrentStrokeRef,
    springSettleAnimRef,
    springSimElapsedRef,
    stopMidpointAddNodePulse,
    strokeColor,
    suppressNextUndoRecordRef,
    symmetricBezierHandlesRef,
    syncAttachedPointersOnSpring,
    triggerEndpointSnapPulse,
    tryMatchManualArrowheadOnLine,
    unhookingDragStrokeIdsRef,
    updateActivePage,
    updateActiveSpringSimConfig,
    wakeSimCanvas,
    wasHoveringHeatGraphRef,
    waveGuideDragRef,
    withSuppressedUndo,
    zoomRef,
    CANVAS_DPR
  } = ctx;

  // Pre-bound 0-allocation sub-handlers (created once per render, 0 closures on 120Hz pointermove)
  const handleSimMove = createPointerMoveSimulations(ctx);
  const handleNodeAndCropMove = createPointerMoveNodeAndCrop(ctx);
  const handleSelectionTransformMove = createPointerMoveSelectionTransform(ctx);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (addNodeLongPressRef.current) {
      const checkPt = getCanvasPointFromNative(e.clientX, e.clientY, e.pressure);
      if (
        Math.hypot(
          checkPt.x - addNodeLongPressRef.current.startX,
          checkPt.y - addNodeLongPressRef.current.startY
        ) > 10
      ) {
        cancelAddNodeLongPress();
      }
    }
    if (!isDrawingRef.current) {
      // Lightweight hover feedback for the Top-Right Rotation Arc & NE corner (redraws ONLY on enter/leave!)
      if (selectedStrokeIds.length > 0 || selectedImageId || selectedImageIds.length > 0) {
        const selB = getSelectionBounds();
        let nextRotHover = false;
        if (selB) {
          const hPt = getCanvasPointFromNative(e.clientX, e.clientY, e.pressure);
          const pad = 8;
          const hw = selB.hw + pad;
          const hh = selB.hh + pad;
          const ang = selB.angle || 0;
          const cosA = Math.cos(ang);
          const sinA = Math.sin(ang);
          const dx = hPt.x - selB.cx;
          const dy = hPt.y - selB.cy;
          const localX = dx * cosA + dy * sinA;
          const localY = -dx * sinA + dy * cosA;
          nextRotHover = isLocalPointOnRotateArc(localX, localY, hw, hh);
        }
        if (nextRotHover !== selectionRotateHoverState.hovered) {
          selectionRotateHoverState.hovered = nextRotHover;
          renderStaticSceneRef.current();
        }
      } else if (selectionRotateHoverState.hovered) {
        selectionRotateHoverState.hovered = false;
        renderStaticSceneRef.current();
      }
      if (activePage.heatSims && activePage.heatSims.length > 0) {
        const hoverPt = getCanvasPointFromNative(e.clientX, e.clientY, e.pressure);
        heatSim.handleHover(hoverPt.x, hoverPt.y);
        if (!heatStopwatchRunning) {
          const isOverVisibleGraph = activePage.heatSims.some((hs) =>
            (hs.graphs || (hs.graph ? [hs.graph] : [])).some(
              (g) =>
                g.visible &&
                hoverPt.x >= g.x - 16 &&
                hoverPt.x <= g.x + g.width + 16 &&
                hoverPt.y >= g.y - 16 &&
                hoverPt.y <= g.y + g.height + 16
            )
          );
          if (isOverVisibleGraph || wasHoveringHeatGraphRef.current) {
            wasHoveringHeatGraphRef.current = isOverVisibleGraph;
            wakeSimCanvas();
          }
        }
      }
      // Apple Pencil Pro Hover Barrel Roll (`twist` sensor in Safari):
      // Rotating the Apple Pencil Pro >= 46° between the fingers while hovering in place opens the Floating Squeeze Palette!
      if (e.pointerType === 'pen') {
        const nev = e.nativeEvent as PointerEvent;
        const twist = typeof nev.twist === 'number' ? nev.twist : 0;
        const nowHover = performance.now();
        const curHover = pencilHoverTwistRef.current;
        if (
          !curHover ||
          nowHover - curHover.baseTime > 380 ||
          Math.hypot(e.clientX - curHover.baseX, e.clientY - curHover.baseY) > 36
        ) {
          pencilHoverTwistRef.current = {
            baseTwist: twist,
            baseTime: nowHover,
            baseX: e.clientX,
            baseY: e.clientY,
            lastTriggerTime: curHover?.lastTriggerTime || 0,
          };
        } else {
          let deltaTwist = Math.abs(twist - curHover.baseTwist);
          if (deltaTwist > 180) deltaTwist = 360 - deltaTwist;
          if (deltaTwist >= 46 && nowHover - curHover.lastTriggerTime > 650) {
            curHover.lastTriggerTime = nowHover;
            curHover.baseTwist = twist;
            curHover.baseTime = nowHover;
            const hoverPt = getCanvasPointFromNative(e.clientX, e.clientY, e.pressure);
            const pW = getPageLogicalWidth(activePage);
            const pH = getPageLogicalHeight(activePage);
            const px = Math.max(130, Math.min(pW - 130, hoverPt.x));
            const py = Math.max(70, Math.min(pH - 70, hoverPt.y));
            setSqueezePalettePos((curr: any) => (curr ? null : { x: px, y: py }));
            showToast('🌀 Apple Pencil Pro Twist: Παλέτα Εργαλείων (Squeeze)!');
          }
        }
      }

      if (activeTool === 'direct-node' && activeNodeStrokeId && e.pointerType !== 'touch') {
        const target = activePage.strokes.find((s) => s.id === activeNodeStrokeId);
        const hoverPt = getCanvasPointFromNative(e.clientX, e.clientY, e.pressure);

        // 1. Check if cursor is hovering over an existing node OR over its adjacent Purple Bézier / Red Trash Bin buttons
        if (target) {
          const s = 1 / Math.min(2.4, Math.max(0.85, zoomRef.current));
          const bezNode = activeBezierNodeRef.current;
          if (bezNode && bezNode.strokeId === target.id && target.isShape) {
            const bp = target.points[bezNode.nodeIdx];
            if (
              bp &&
              ((bp.outDx !== undefined &&
                bp.outDy !== undefined &&
                Math.hypot(hoverPt.x - (bp.x + bp.outDx), hoverPt.y - (bp.y + bp.outDy)) <= 16 * s) ||
                (bp.inDx !== undefined &&
                  bp.inDy !== undefined &&
                  Math.hypot(hoverPt.x - (bp.x + bp.inDx), hoverPt.y - (bp.y + bp.inDy)) <= 16 * s))
            ) {
              hoverAddNodePreviewRef.current = null;
              e.currentTarget.style.cursor = 'grab';
              clearActiveOverlay();
              return;
            }
          }

          const curDel = activeDeleteNodeRef.current;
          const curCanDel = curDel ? canDeleteStrokeNode(target, curDel.nodeIdx) : false;
          const isNearExistingDelBtn =
            curDel &&
            curDel.strokeId === target.id &&
            ((curCanDel && Math.hypot(hoverPt.x - curDel.btnX, hoverPt.y - curDel.btnY) <= 16 * s) ||
              Math.hypot(hoverPt.x - (curDel.bezierBtnX ?? curDel.x - 32 * s), hoverPt.y - (curDel.bezierBtnY ?? curDel.y - 30 * s)) <= 16 * s ||
              Math.hypot(hoverPt.x - curDel.x, hoverPt.y - curDel.y) <= 16 * s ||
              (curCanDel && isPointNearSegment(hoverPt, { x: curDel.x, y: curDel.y }, { x: curDel.btnX, y: curDel.btnY }, 12 * s)) ||
              isPointNearSegment(
                hoverPt,
                { x: curDel.x, y: curDel.y },
                { x: curDel.bezierBtnX ?? curDel.x - 32 * s, y: curDel.bezierBtnY ?? curDel.y - 30 * s },
                12 * s
              ));

          const hoveredNode = isNearExistingDelBtn ? curDel : findHoveredNodeOnStroke(hoverPt, target, 18 * s);
          if (hoveredNode) {
            hoverAddNodePreviewRef.current = null;
            activeDeleteNodeRef.current = hoveredNode;
            e.currentTarget.style.cursor = 'pointer';
            drawRedNodeTrashOverlay(hoveredNode);
            return;
          }
        }

        const preview = target ? computeHoverAddNodePoint(hoverPt, target) : null;
        if (preview) {
          hoverAddNodePreviewRef.current = preview;
          e.currentTarget.style.cursor = 'pointer';

          const drawHoverAddNodeBox = (pulsePhase = 1) => {
            const curPrev = hoverAddNodePreviewRef.current;
            if (!curPrev) return;
            clearActiveOverlay();
            const aCtx = activeCtxRef.current;
            if (!aCtx) return;
            const uiS = 1 / Math.min(2.4, Math.max(0.85, zoomRef.current));
            const boxSize = (curPrev.isMidpointSnap ? 14 : 12) * uiS;
            const half = boxSize / 2;
            aCtx.save();

            if (curPrev.isMidpointSnap) {
              // Pulsing red midpoint beacon ring + crisp red "+" button
              const ringR = (9 + pulsePhase * 5.5) * uiS;
              aCtx.strokeStyle = `rgba(239, 68, 68, ${(0.72 - pulsePhase * 0.45).toFixed(2)})`;
              aCtx.lineWidth = 2 * uiS;
              aCtx.beginPath();
              aCtx.arc(curPrev.x, curPrev.y, ringR, 0, Math.PI * 2);
              aCtx.stroke();

              aCtx.shadowColor = `rgba(239, 68, 68, ${(0.35 + pulsePhase * 0.35).toFixed(2)})`;
              aCtx.shadowBlur = (6 + pulsePhase * 5) * uiS;
              aCtx.fillStyle = pulsePhase > 0.5 ? '#ef4444' : '#dc2626';
              aCtx.strokeStyle = '#ffffff';
              aCtx.lineWidth = 1.8 * uiS;
              aCtx.beginPath();
              aCtx.rect(curPrev.x - half, curPrev.y - half, boxSize, boxSize);
              aCtx.fill();
              aCtx.stroke();

              aCtx.shadowColor = 'transparent';
              aCtx.strokeStyle = '#ffffff';
              aCtx.lineWidth = 1.8 * uiS;
              aCtx.lineCap = 'round';
              const arm = 3.2 * uiS;
              aCtx.beginPath();
              aCtx.moveTo(curPrev.x - arm, curPrev.y);
              aCtx.lineTo(curPrev.x + arm, curPrev.y);
              aCtx.moveTo(curPrev.x, curPrev.y - arm);
              aCtx.lineTo(curPrev.x, curPrev.y + arm);
              aCtx.stroke();
            } else {
              aCtx.shadowColor = 'rgba(15, 23, 42, 0.14)';
              aCtx.shadowBlur = 4 * uiS;
              aCtx.shadowOffsetY = 1 * uiS;
              aCtx.fillStyle = 'rgba(255, 255, 255, 0.92)';
              aCtx.strokeStyle = '#94a3b8';
              aCtx.lineWidth = 1.5 * uiS;
              aCtx.beginPath();
              aCtx.rect(curPrev.x - half, curPrev.y - half, boxSize, boxSize);
              aCtx.fill();
              aCtx.stroke();

              aCtx.shadowColor = 'transparent';
              aCtx.strokeStyle = '#475569';
              aCtx.lineWidth = 1.5 * uiS;
              aCtx.lineCap = 'round';
              const arm = 2.9 * uiS;
              aCtx.beginPath();
              aCtx.moveTo(curPrev.x - arm, curPrev.y);
              aCtx.lineTo(curPrev.x + arm, curPrev.y);
              aCtx.moveTo(curPrev.x, curPrev.y - arm);
              aCtx.lineTo(curPrev.x, curPrev.y + arm);
              aCtx.stroke();
            }
            aCtx.restore();
          };

          if (preview.isMidpointSnap) {
            if (midpointAddNodePulseRafRef.current === null) {
              const stepPulse = (nowTs: number) => {
                if (!hoverAddNodePreviewRef.current?.isMidpointSnap) {
                  midpointAddNodePulseRafRef.current = null;
                  return;
                }
                const phase = 0.5 + 0.5 * Math.sin(nowTs / 145);
                drawHoverAddNodeBox(phase);
                midpointAddNodePulseRafRef.current = window.requestAnimationFrame(stepPulse);
              };
              midpointAddNodePulseRafRef.current = window.requestAnimationFrame(stepPulse);
            }
          } else {
            stopMidpointAddNodePulse();
            drawHoverAddNodeBox(0);
          }
        } else if (hoverAddNodePreviewRef.current) {
          stopMidpointAddNodePulse();
          hoverAddNodePreviewRef.current = null;
          e.currentTarget.style.cursor = '';
          clearActiveOverlay();
        } else {
          stopMidpointAddNodePulse();
          e.currentTarget.style.cursor = '';
          clearActiveOverlay();
        }
      } else if (hoverAddNodePreviewRef.current) {
        stopMidpointAddNodePulse();
        hoverAddNodePreviewRef.current = null;
        e.currentTarget.style.cursor = '';
        clearActiveOverlay();
      }

      // Magnetic endpoint hover indicator: brief ~300ms converging ring ONLY when approaching very close (<= 8px)
      // to a real geometric line/curve endpoint (never on short handwriting letters, and never right after lifting pen!)
      if (
        (activeTool === 'pen' || activeTool === 'pencil' || activeTool === 'shape') &&
        e.pointerType !== 'touch' &&
        activePage.strokes.length > 0 &&
        performance.now() - lastPenLiftTimeRef.current >= 380
      ) {
        const hoverPt = getCanvasPointFromNative(e.clientX, e.clientY, e.pressure);
        const isGravitySimActive = Boolean(showSimulationPanel && simActiveCategory === 'gravity');
        const isGravitySnapHover =
          isGravitySimActive &&
          (activeTool === 'pen' ||
            activeTool === 'pencil' ||
            (activeTool === 'shape' &&
              (shapePreset === 'line' ||
                shapePreset === 'spring' ||
                shapePreset === 'arrow' ||
                shapePreset === 'auto')));
        const gravHoverHit = isGravitySnapHover
          ? findGravityMagneticAnchor(hoverPt, activePage.strokes, null, 15)
          : null;
        const hit = findNearestStrokeEndpoint(hoverPt, activePage.strokes, 12, true);
        if (gravHoverHit && (!hit || gravHoverHit.dist <= hit.dist)) {
          if (!endpointSnapHoverRef.current || endpointSnapHoverRef.current.key !== gravHoverHit.key) {
            triggerEndpointSnapPulse(gravHoverHit.x, gravHoverHit.y, gravHoverHit.key, '#059669');
          }
        } else if (hit) {
          const key = `${hit.strokeId}:${hit.endIdx}`;
          if (!endpointSnapHoverRef.current || endpointSnapHoverRef.current.key !== key) {
            const col = strokeColor && strokeColor.toLowerCase() !== '#ffffff' ? strokeColor : '#2563eb';
            triggerEndpointSnapPulse(hit.x, hit.y, key, col);
          }
        } else if (endpointSnapHoverRef.current) {
          const prev = endpointSnapHoverRef.current;
          if (Math.hypot(hoverPt.x - prev.x, hoverPt.y - prev.y) > 15) {
            cancelEndpointSnapPulse();
          }
        }
      } else if (endpointSnapHoverRef.current && endpointSnapHoverRef.current.rafId !== null) {
        cancelEndpointSnapPulse();
      }
      return;
    }
    const effectiveTool: ToolType = activeTool;
    if (draggingTextRef.current || effectiveTool === 'text') return;
    if (activePointerIdRef.current !== null && e.pointerId !== activePointerIdRef.current) return;
    if (activePointerTypeRef.current !== null && e.pointerType !== activePointerTypeRef.current) return;
    if (e.pointerType === 'pen' && e.pressure === 0 && e.buttons === 0) return;

    if (e.pointerType === 'pen') {
      lastPenActivityTimeRef.current = performance.now();
      pinchStateRef.current = null;
    } else if (pinchStateRef.current?.active) {
      return;
    }

    // Collect coalesced high-frequency Apple Pencil events (up to 240Hz on iPad Pro)
    const nativeEv = e.nativeEvent as PointerEvent;
    const coalesced = nativeEv.getCoalescedEvents ? nativeEv.getCoalescedEvents() : [nativeEv];
    const prevRawPt = lastRawCanvasPtRef.current;
    const latestPt = getCanvasPointFromNative(e.clientX, e.clientY, e.pressure);
    const activeStrokePts = currentStrokePtsRef.current;
    const isLatestStaleOriginJump =
      activeTool !== 'shape' &&
      activeStrokePts.length >= 2 &&
      distance(activeStrokePts[activeStrokePts.length - 1], activeStrokePts[0]) >= 7.0 &&
      distance(latestPt, activeStrokePts[0]) <= 4.5 &&
      distance(activeStrokePts[activeStrokePts.length - 1], latestPt) >=
        Math.max(6.0, distance(activeStrokePts[activeStrokePts.length - 1], activeStrokePts[0]) * 0.68);
    if (!isLatestStaleOriginJump) {
      lastRawCanvasPtRef.current = latestPt;
    }
    if (endpointTapDownRef.current) {
      const epDist = Math.hypot(
        latestPt.x - endpointTapDownRef.current.startX,
        latestPt.y - endpointTapDownRef.current.startY
      );
      if (epDist > endpointTapDownRef.current.maxDist) {
        endpointTapDownRef.current.maxDist = epDist;
      }
    }
    if (e.pointerType === 'pen' && penTapTrackRef.current) {
      const distFromStart = Math.hypot(
        latestPt.x - penTapTrackRef.current.startX,
        latestPt.y - penTapTrackRef.current.startY
      );
      if (distFromStart > penTapTrackRef.current.maxDist) {
        penTapTrackRef.current.maxDist = distFromStart;
      }
    }

    // 0-knife. Live red dashed knife cut path preview while dragging
    if (knifeCutTargetId && knifeCutPtsRef.current.length > 0) {
      const kPts = knifeCutPtsRef.current;
      const lastK = kPts[kPts.length - 1];
      if (Math.hypot(latestPt.x - lastK.x, latestPt.y - lastK.y) >= 3) {
        kPts.push({ x: latestPt.x, y: latestPt.y });
      }
      const c = activeCanvasRef.current;
      const ctx = activeCtxRef.current;
      if (c && ctx) {
        ctx.save();
        ctx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);
        ctx.clearRect(0, 0, c.width / CANVAS_DPR, c.height / CANVAS_DPR);
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(kPts[0].x, kPts[0].y);
        for (let i = 1; i < kPts.length; i++) {
          ctx.lineTo(kPts[i].x, kPts[i].y);
        }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(kPts[0].x, kPts[0].y, 3.5, 0, Math.PI * 2);
        ctx.arc(latestPt.x, latestPt.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      return;
    }

    // 0-angle. Interactive Angle Arm Dragging (live soft-snap at 30°, 45°, 60°, 90°, 120°):
    if (draggingAngleArmRef.current && activeAngleEditorRef.current) {
      const dragAng = draggingAngleArmRef.current;
      const curAngleEd = activeAngleEditorRef.current;
      const liveNb = activeNotebookLiveRef.current;
      const livePage =
        liveNb.pages.find((p) => p.id === dragAng.pageId) ||
        liveNb.pages[activeDrawingPageIndexRef.current ?? activePageIndexLiveRef.current] ||
        activePage;
      const geom = getAngleGeometry(livePage.strokes, curAngleEd);
      if (geom) {
        const fixedArmPt = dragAng.arm === 'A' ? geom.armB : geom.armA;
        const snapped = computeSnappedAngleArmPosition(latestPt, geom.vertex, fixedArmPt);
        const shouldRecordUndo = !dragAng.recordedUndo;
        if (shouldRecordUndo) {
          dragAng.recordedUndo = true;
          suppressNextUndoRecordRef.current = false;
        }
        updateActivePage(
          (page) => ({
            ...page,
            strokes: applyAngleArmMoveToStrokes(page.strokes, curAngleEd, dragAng.arm, snapped),
          }),
          shouldRecordUndo
        );
        if (curAngleEd.snappedDeg !== snapped.snappedDeg) {
          setActiveAngleEditor((prev: any) =>
            prev ? { ...prev, snappedDeg: snapped.snappedDeg } : prev
          );
        }
      }
      return;
    }

    // Delegated zero-allocation sub-handlers (Simulations -> Node/Crop -> Selection/Transform)
    if (handleSimMove(e, latestPt)) return;
    if (handleNodeAndCropMove(e, latestPt, coalesced)) return;
    if (handleSelectionTransformMove(e, latestPt, coalesced)) return;

    // 4. Eraser (supports both Whole-Stroke and Pixel / Segment Splitting along coalesced path!)
    if (effectiveTool === 'eraser') {
      const samplePts: { x: number; y: number }[] = [];
      let prevPt = lastEraserPtRef.current || latestPt;
      const stepSize = Math.max(2.5, getEraserRadius() * 0.45);
      for (const ce of coalesced) {
        const rawPt = getCanvasPointFromNative(ce.clientX, ce.clientY, ce.pressure);
        const dist = distance(prevPt, rawPt);
        if (dist > stepSize) {
          const steps = Math.min(28, Math.ceil(dist / stepSize));
          for (let k = 1; k <= steps; k++) {
            const t = k / steps;
            samplePts.push({
              x: prevPt.x + t * (rawPt.x - prevPt.x),
              y: prevPt.y + t * (rawPt.y - prevPt.y),
            });
          }
        } else {
          samplePts.push(rawPt);
        }
        prevPt = rawPt;
      }
      lastEraserPtRef.current = prevPt;
      drawEraserCursorOverlay(latestPt);
      if (samplePts.length > 0) {
        eraseAtPoints(samplePts);
      }
      return;
    }

    // 5. Laser Pointer on active page overlay canvas (exact 1:1 page coordinates!)
    if (activeTool === 'laser') {
      cancelLaserTimers();
      for (const ce of coalesced) {
        if (ce.clientX === 0 && ce.clientY === 0) continue;
        if (e.pointerType === 'pen' && ce.pressure === 0 && e.buttons === 0) continue;
        const rawPt = getCanvasPointFromNative(ce.clientX, ce.clientY, ce.pressure);
        const pts = currentStrokePtsRef.current;
        if (pts.length === 0 || distance(pts[pts.length - 1], rawPt) >= 1.0) {
          pts.push(rawPt);
        }
      }
      renderLaserOverlay(1);
      return;
    }

    // 6. ZERO-LATENCY, SILKY-SMOOTH PEN / PENCIL / HIGHLIGHTER / SHAPE INKING AT 2x RETINA!
    let needsFullOverlayRedraw = false;
    for (const ce of coalesced) {
      if (ce.clientX === 0 && ce.clientY === 0) continue;
      if (e.pointerType === 'pen' && ce.pressure === 0 && e.buttons === 0) continue;
      const rawPt = getCanvasPointFromNative(ce.clientX, ce.clientY, ce.pressure);
      const pts = currentStrokePtsRef.current;

      if (pts.length > 0) {
        let prev = pts[pts.length - 1];
        let d = distance(prev, rawPt);
        // Filter sub-pixel digitizer stair-steps (< 1.5px) so live wet ink is completely smooth ("εντελώς λείο")!
        if (d < 1.5) continue;

        if (activeTool !== 'shape' && pts.length >= 2) {
          const startPt = pts[0];
          const prevDistP0 = distance(prev, startPt);
          const rawDistP0 = distance(rawPt, startPt);
          // 1. Stale-P_0 Origin Replay Filter:
          // Reject a single-frame jump back to the pointerdown origin P_0 when the pen is already >= 7px away
          if (
            prevDistP0 >= 7.0 &&
            d >= Math.max(6.0, prevDistP0 * 0.65) &&
            rawDistP0 <= Math.min(6.0, prevDistP0 * 0.42)
          ) {
            continue;
          }
          if (
            coalesced.length > 1 &&
            prevDistP0 >= 7.0 &&
            rawDistP0 <= 7.5 &&
            distance(latestPt, startPt) >= rawDistP0 + 5.0
          ) {
            continue;
          }
          // 2. Intra-Coalesced Spike Filter:
          // Reject an intermediate coalesced sample that jumps >= 7.5px away from both `prev` and `latestPt`
          if (coalesced.length > 1 && ce !== coalesced[coalesced.length - 1]) {
            const dToLatest = distance(rawPt, latestPt);
            const dPrevToLatest = distance(prev, latestPt);
            if (d >= 7.5 && dToLatest >= 7.5 && dPrevToLatest <= Math.min(d, dToLatest) * 0.45) {
              continue;
            }
          }
          // 3. 1-Frame Spike Rollback (Live Self-Healing):
          // If the previous sample `prev` was a 1-frame teleport spike away from `pts[pts.length - 2]` and `rawPt` is back on track, pop `prev`!
          if (pts.length >= 3) {
            const prev2 = pts[pts.length - 2];
            const dOut = distance(prev2, prev);
            const dBack = d;
            const dBridge = distance(prev2, rawPt);
            const prev2DistP0 = distance(prev2, startPt);
            const wasP0Spike =
              prev2DistP0 >= 6.5 &&
              prevDistP0 <= Math.max(4.5, prev2DistP0 * 0.58) &&
              rawDistP0 >= prevDistP0 + 3.5 &&
              dBridge <= Math.max(10.0, dOut * 0.65);
            const wasNeedleSpike =
              dOut >= 7.5 && dBack >= 6.5 && dBridge <= Math.min(dOut, dBack) * 0.44;
            if (wasP0Spike || wasNeedleSpike) {
              pts.pop();
              prev = pts[pts.length - 1];
              d = distance(prev, rawPt);
              needsFullOverlayRedraw = true;
              if (d < 1.5) continue;
            }
          }
        }

        const alpha = Math.max(0.36, Math.min(0.72, 1 - 0.5 * Math.exp(-d / 15)));
        const smoothedPt: BezierPoint = {
          x: prev.x + alpha * (rawPt.x - prev.x),
          y: prev.y + alpha * (rawPt.y - prev.y),
          pressure: (prev.pressure ?? 0.5) * 0.45 + (rawPt.pressure ?? 0.5) * 0.55,
        };
        pts.push(smoothedPt);
      } else {
        pts.push(rawPt);
      }

      // If not yet snapped and using solid opaque pen/pencil, draw only the new incremental Bezier segment in 0.02ms!
      // (Highlighter uses single-path renderLiveOverlayStroke below so semi-transparent segments never overlap into dark circles/bands while drawing!)
      if (
        !needsFullOverlayRedraw &&
        !snappedCurrentStrokeRef.current &&
        lineStyle === 'solid' &&
        !arrowEnd &&
        activeTool !== 'shape' &&
        activeTool !== 'tape' &&
        activeTool !== 'highlighter'
      ) {
        if (pts.length === 2) {
          drawTwoPointSegment(pts[0], pts[1]);
        } else if (pts.length >= 3) {
          drawIncrementalSegment(pts[pts.length - 3], pts[pts.length - 2], pts[pts.length - 1]);
        }
      }
    }

    if (
      needsFullOverlayRedraw ||
      snappedCurrentStrokeRef.current ||
      lineStyle !== 'solid' ||
      arrowEnd ||
      activeTool === 'shape' ||
      activeTool === 'tape' ||
      activeTool === 'highlighter'
    ) {
      // Live magnetic endpoint snap + visual ring for the END point while drawing lines/arrows/quarter-circles/springs
      const isGravitySimActive = Boolean(showSimulationPanel && simActiveCategory === 'gravity');
      const isLineLikeDraw =
        snappedCurrentStrokeRef.current?.shapeType === 'line' ||
        (activeTool === 'shape' &&
          (shapePreset === 'line' ||
            shapePreset === 'arrow' ||
            shapePreset === 'double-arrow' ||
            shapePreset === 'quarter-circle' ||
            shapePreset === 'auto' ||
            (isGravitySimActive && shapePreset === 'spring')));
      let endSnapHit: { x: number; y: number; strokeId: string; endIdx: 0 | 1; dist: number } | null = null;
      if (isLineLikeDraw && currentStrokePtsRef.current.length >= 2) {
        const startPtDraw = currentStrokePtsRef.current[0];
        if (distance(startPtDraw, latestPt) >= 16) {
          const candHit = findNearestStrokeEndpoint(latestPt, activePage.strokes, 14, true);
          if (candHit && distance(startPtDraw, candHit) >= 14) {
            endSnapHit = candHit;
          }
          if (isGravitySimActive) {
            const gravEndHit = findGravityMagneticAnchor(latestPt, activePage.strokes, startPtDraw, 15);
            if (
              gravEndHit &&
              distance(startPtDraw, gravEndHit) >= 14 &&
              (!endSnapHit || gravEndHit.dist <= endSnapHit.dist)
            ) {
              endSnapHit = {
                x: gravEndHit.x,
                y: gravEndHit.y,
                strokeId: gravEndHit.strokeId,
                endIdx: 1,
                dist: gravEndHit.dist,
              };
            }
          }
        }
      }
      if (endSnapHit) {
        const lastIdx = currentStrokePtsRef.current.length - 1;
        if (lastIdx >= 1) {
          currentStrokePtsRef.current[lastIdx] = {
            ...currentStrokePtsRef.current[lastIdx],
            x: endSnapHit.x,
            y: endSnapHit.y,
          };
        }
        if (lastRawCanvasPtRef.current) {
          lastRawCanvasPtRef.current = {
            ...lastRawCanvasPtRef.current,
            x: endSnapHit.x,
            y: endSnapHit.y,
          };
        }
        setNodeMagnetState({
          strokeId: endSnapHit.strokeId,
          draggedKeyPosIdx: endSnapHit.endIdx,
          targetX: endSnapHit.x,
          targetY: endSnapHit.y,
          progress: 100,
        });
      } else if (isLineLikeDraw) {
        setNodeMagnetState(null);
      }

      // Pulley ropes: box edge ↔ pulley rim -> force a perfectly horizontal / vertical rope
      if (isGravitySimActive && isLineLikeDraw && currentStrokePtsRef.current.length >= 2) {
        const pts = currentStrokePtsRef.current;
        const lastI = pts.length - 1;
        const straight = straightenGravityRopeEndpoints(pts[0], pts[lastI], activePage.strokes);
        if (straight) {
          pts[0] = { ...pts[0], x: straight.a.x, y: straight.a.y };
          pts[lastI] = { ...pts[lastI], x: straight.b.x, y: straight.b.y };
          if (lastRawCanvasPtRef.current) {
            lastRawCanvasPtRef.current = { ...lastRawCanvasPtRef.current, x: straight.b.x, y: straight.b.y };
          }
        }
      }

      if (snappedCurrentStrokeRef.current && snappedCurrentStrokeRef.current.shapeType === 'line') {
        const start = currentStrokePtsRef.current[0];
        let x1 = start.x;
        let y1 = start.y;
        let x2 = endSnapHit ? endSnapHit.x : latestPt.x;
        let y2 = endSnapHit ? endSnapHit.y : latestPt.y;
        const lineLen = Math.hypot(x2 - x1, y2 - y1);
        const angleDeg = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
        const absAngle = Math.abs(angleDeg);
        if (!endSnapHit) {
          if (absAngle < 5 || absAngle > 175) y2 = y1;
          else if (Math.abs(absAngle - 90) < 5) x2 = x1;
        } else if (lineLen >= 18 && (absAngle < 4 || absAngle > 176 || Math.abs(absAngle - 90) < 4)) {
          // End snapped to an existing node: keep (x2, y2) locked to the node and level the free start end
          // to exact 0° horizontal or 90° vertical (if start isn't already anchored on another vertex)
          let startAnchoredOnVertex = false;
          for (const st of activePage.strokes) {
            if (!st.points || st.points.length === 0) continue;
            const firstPt = st.points[0];
            const lastPt = st.points[st.points.length - 1];
            if (
              Math.hypot(firstPt.x - x1, firstPt.y - y1) <= 4.5 ||
              Math.hypot(lastPt.x - x1, lastPt.y - y1) <= 4.5
            ) {
              startAnchoredOnVertex = true;
              break;
            }
          }
          if (!startAnchoredOnVertex) {
            if (absAngle < 4 || absAngle > 176) y1 = y2;
            else if (Math.abs(absAngle - 90) < 4) x1 = x2;
          }
        }

        snappedCurrentStrokeRef.current = {
          shapeType: 'line',
          points: [
            { x: x1, y: y1, pressure: 0.7 },
            { x: x2, y: y2, cx: (x1 + x2) / 2, cy: (y1 + y2) / 2, pressure: 0.7 },
          ],
        };
      }
      renderLiveOverlayStroke();
    }

    // Hold-to-Snap (~0.56s stationary hold at end of stroke in Pen, Pencil, Highlighter, or Shape tool):
    // Reset timer on any active writing movement so normal handwriting letters NEVER snap into shapes!
    if (
      holdToSnapEnabled &&
      ['pen', 'pencil', 'highlighter', 'shape'].includes(activeTool) &&
      !snappedCurrentStrokeRef.current
    ) {
      const stepDist = prevRawPt ? distance(prevRawPt, latestPt) : 0;
      const distFromHoldAnchor = holdAnchorPtRef.current
        ? distance(holdAnchorPtRef.current, latestPt)
        : Infinity;
      const movedFromHoldAnchor =
        !holdAnchorPtRef.current ||
        distFromHoldAnchor >= 5.5 ||
        stepDist >= 2.0;
      if (movedFromHoldAnchor) {
        holdAnchorPtRef.current = { x: latestPt.x, y: latestPt.y };
        lastHoldMoveTimeRef.current = performance.now();
      }
      if (movedFromHoldAnchor || !holdTimerRef.current) {
        if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
        holdTimerRef.current = window.setTimeout(() => {
          holdTimerRef.current = null;
          if (!isDrawingRef.current || currentStrokePtsRef.current.length < 2) return;
          const ptsForSnap =
            lastRawCanvasPtRef.current &&
            distance(
              currentStrokePtsRef.current[currentStrokePtsRef.current.length - 1],
              lastRawCanvasPtRef.current
            ) >= 1.5
              ? [...currentStrokePtsRef.current, lastRawCanvasPtRef.current]
              : currentStrokePtsRef.current;
          if (
            !arrowEnd &&
            (['pen', 'pencil'].includes(activeTool) ||
              (activeTool === 'shape' && (shapePreset === 'auto' || shapePreset === 'line')))
          ) {
            const shadowBoxMatch = tryMatchShadowCornerOnBox(
              ptsForSnap,
              activePage.strokes,
              activeLayerId
            );
            if (shadowBoxMatch) {
              isDrawingRef.current = false;
              currentStrokePtsRef.current = [];
              snappedCurrentStrokeRef.current = null;
              holdAnchorPtRef.current = null;
              lastCreatedShapeIdsRef.current = [shadowBoxMatch.updatedBox.id];
              clearActiveOverlay();
              updateActivePage((page) => ({
                ...page,
                strokes: page.strokes
                  .filter((st) => st.id !== shadowBoxMatch.removedCompanionStrokeId)
                  .map((st) =>
                    st.id === shadowBoxMatch.updatedBox.id ? shadowBoxMatch.updatedBox : st
                  ),
              }));
              return;
            }
            const sphereMatch = tryMatchSphereEquatorOnCircle(
              ptsForSnap,
              activePage.strokes,
              activeLayerId
            );
            if (sphereMatch) {
              isDrawingRef.current = false;
              currentStrokePtsRef.current = [];
              snappedCurrentStrokeRef.current = null;
              holdAnchorPtRef.current = null;
              lastCreatedShapeIdsRef.current = [sphereMatch.id];
              clearActiveOverlay();
              updateActivePage((page) => ({
                ...page,
                strokes: page.strokes.map((st) =>
                  st.id === sphereMatch.id ? sphereMatch : st
                ),
              }));
              return;
            }
          }
          if (['pen', 'pencil', 'highlighter'].includes(activeTool)) {
            const manualArrow = tryMatchManualArrowheadOnLine(
              ptsForSnap,
              activePage.strokes,
              activeLayerId
            );
            if (manualArrow) {
              isDrawingRef.current = false;
              currentStrokePtsRef.current = [];
              snappedCurrentStrokeRef.current = null;
              holdAnchorPtRef.current = null;
              lastCreatedShapeIdsRef.current = [manualArrow.id];
              clearActiveOverlay();
              updateActivePage((page) => ({
                ...page,
                strokes: page.strokes.map((s) => (s.id === manualArrow.id ? manualArrow : s)),
              }));
              return;
            }
          }
          if (activeTool !== 'shape') {
            let minX = Infinity,
              minY = Infinity,
              maxX = -Infinity,
              maxY = -Infinity;
            for (const p of ptsForSnap) {
              if (p.x < minX) minX = p.x;
              if (p.y < minY) minY = p.y;
              if (p.x > maxX) maxX = p.x;
              if (p.y > maxY) maxY = p.y;
            }
            if (Math.hypot(maxX - minX, maxY - minY) < 18) return;
            // Never let Hold-to-Snap turn a Scribble-to-Erase zig-zag into a geometric shape!
            if (scribbleToEraseEnabled && isScribbleEraseGesture(ptsForSnap).isScribble) {
              return;
            }
          }
          const rawSnapped = recognizeAndSnapShape(
            ptsForSnap,
            activeTool === 'shape' ? shapePreset : 'auto'
          );
          const isDisallowedPenMathCurve =
            activeTool !== 'shape' &&
            rawSnapped !== null &&
            (rawSnapped.shapeType === 'sine' ||
              rawSnapped.shapeType === 'cosine' ||
              rawSnapped.shapeType === 'parabola' ||
              rawSnapped.shapeType === 'hyperbola');
          const snapped = isDisallowedPenMathCurve ? null : rawSnapped;
          if (snapped) {
            snappedCurrentStrokeRef.current = snapped;
            renderLiveOverlayStroke();
          }
        }, 560);
      }
    }
  };

  return handlePointerMove;
}
