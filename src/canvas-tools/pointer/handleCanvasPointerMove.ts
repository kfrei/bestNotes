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
          nextRotHover = isLocalPointOnRotateArc(localX, localY, hw, hh, 13);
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
        const hit = findNearestStrokeEndpoint(hoverPt, activePage.strokes, 12, true);
        if (hit) {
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

    // 0-heat. Interactive Heat & Thermodynamics Simulation Move / Drag:
    if (heatSim.handlePointerMove(latestPt.x, latestPt.y)) {
      wakeSimCanvas();
      return;
    }

    // 0-atoms. Interactive Atom Simulation Handle Dragging (Nucleus reposition, Uniform Resize, or Outer Valence Electron drag):
    if (draggingAtomHandleRef.current) {
      const dragAt = draggingAtomHandleRef.current;
      dragAt.curX = latestPt.x;
      dragAt.curY = latestPt.y;
      if (dragAt.kind === 'atom-nucleus') {
        const pW = getPageLogicalWidth(activePage);
        const pH = getPageLogicalHeight(activePage);
        const dx = latestPt.x - dragAt.startX;
        const dy = latestPt.y - dragAt.startY;
        const nextX = Math.round(Math.max(60, Math.min(pW - 60, dragAt.origAtomX + dx)));
        const nextY = Math.round(Math.max(70, Math.min(pH - 60, dragAt.origAtomY + dy)));
        updateActivePage(
          (page) => ({
            ...page,
            atomSims: (page.atomSims || []).map((s) => {
              if (s.id !== dragAt.simId) return s;
              const isCompound = (s.bonds || []).length > 0 && s.atoms.length >= 2;
              if (isCompound && dragAt.origAtomsSnapshot?.length) {
                return {
                  ...s,
                  atoms: s.atoms.map((a) => {
                    const snap = dragAt.origAtomsSnapshot!.find((it: any) => it.id === a.id);
                    if (!snap) return a;
                    return {
                      ...a,
                      x: Math.round(Math.max(40, Math.min(pW - 40, snap.x + dx))),
                      y: Math.round(Math.max(50, Math.min(pH - 40, snap.y + dy))),
                    };
                  }),
                };
              }
              return {
                ...s,
                atoms: s.atoms.map((a) =>
                  a.id === dragAt.atomId ? { ...a, x: nextX, y: nextY } : a
                ),
              };
            }),
          }),
          false
        );
      } else if (dragAt.kind === 'atom-resize') {
        const nextRadius = Math.round(
          Math.max(
            26,
            Math.min(165, Math.hypot(latestPt.x - dragAt.origAtomX, latestPt.y - dragAt.origAtomY))
          )
        );
        updateActivePage(
          (page) => ({
            ...page,
            atomSims: (page.atomSims || []).map((s) => {
              if (s.id !== dragAt.simId) return s;
              const isCompound = (s.bonds || []).length > 0 && s.atoms.length >= 2;
              if (isCompound && dragAt.origAtomsSnapshot?.length) {
                const baseR = Math.max(12, dragAt.origCentralR || 64);
                const scaleRatio = Math.max(0.42, Math.min(2.6, nextRadius / baseR));
                return {
                  ...s,
                  atoms: s.atoms.map((a) => {
                    const snap = dragAt.origAtomsSnapshot!.find((it: any) => it.id === a.id);
                    if (!snap) return a;
                    return {
                      ...a,
                      outerRadiusPx: Math.round(Math.max(16, Math.min(185, snap.r * scaleRatio))),
                      x: Math.round(dragAt.origAtomX + (snap.x - dragAt.origAtomX) * scaleRatio),
                      y: Math.round(dragAt.origAtomY + (snap.y - dragAt.origAtomY) * scaleRatio),
                    };
                  }),
                };
              }
              return {
                ...s,
                atoms: s.atoms.map((a) =>
                  a.id === dragAt.atomId ? { ...a, outerRadiusPx: nextRadius } : a
                ),
              };
            }),
          }),
          false
        );
      } else if (dragAt.kind === 'mol-3d-rotate') {
        const targetYaw = dragAt.origAtomX + (latestPt.x - dragAt.startX) * 0.0085;
        const targetPitch = Math.max(
          -1.35,
          Math.min(1.35, dragAt.origAtomY - (latestPt.y - dragAt.startY) * 0.0075)
        );
        updateActivePage(
          (page) => ({
            ...page,
            atomSims: (page.atomSims || []).map((s) => {
              if (s.id !== dragAt.simId) return s;
              const curYaw = s.rot3DYaw ?? dragAt.origAtomX;
              const curPitch = s.rot3DPitch ?? dragAt.origAtomY;
              return {
                ...s,
                rot3DYaw: curYaw + (targetYaw - curYaw) * 0.28,
                rot3DPitch: curPitch + (targetPitch - curPitch) * 0.28,
              };
            }),
          }),
          false
        );
      } else if (dragAt.kind === 'mol-3d-box') {
        const pW = getPageLogicalWidth(activePage);
        const pH = getPageLogicalHeight(activePage);
        const nextBoxX = Math.round(
          Math.max(8, Math.min(pW - 448, dragAt.origAtomX + (latestPt.x - dragAt.startX)))
        );
        const nextBoxY = Math.round(
          Math.max(8, Math.min(pH - 232, dragAt.origAtomY + (latestPt.y - dragAt.startY)))
        );
        updateActivePage(
          (page) => ({
            ...page,
            atomSims: (page.atomSims || []).map((s) =>
              s.id === dragAt.simId
                ? {
                    ...s,
                    mol3DBoxX: nextBoxX,
                    mol3DBoxY: nextBoxY,
                  }
                : s
            ),
          }),
          false
        );
      } else if (dragAt.kind === 'reaction-card-move') {
        const dx = latestPt.x - dragAt.startX;
        const dy = latestPt.y - dragAt.startY;
        if (Math.hypot(dx, dy) > 18) {
          dragAt.pendingButtonAction = undefined;
        }
        if (Math.hypot(dx, dy) > 14) {
          const pW = getPageLogicalWidth(activePage);
          const pH = getPageLogicalHeight(activePage);
          const nextBarX = Math.round(Math.max(70, Math.min(pW - 70, dragAt.origAtomX + dx)));
          const nextBarY = Math.round(Math.max(10, Math.min(pH - 48, dragAt.origAtomY + dy)));
          const actualDx = nextBarX - dragAt.origAtomX;
          const actualDy = nextBarY - dragAt.origAtomY;
          updateActivePage(
            (page) => ({
              ...page,
              atomSims: (page.atomSims || []).map((s) => {
                if (s.id !== dragAt.simId) return s;
                return {
                  ...s,
                  reactionBarX: nextBarX,
                  reactionBarY: nextBarY,
                  mol3DBoxX:
                    dragAt.origMol3DBoxX !== undefined
                      ? Math.round(dragAt.origMol3DBoxX + actualDx)
                      : s.mol3DBoxX,
                  mol3DBoxY:
                    dragAt.origMol3DBoxY !== undefined
                      ? Math.round(dragAt.origMol3DBoxY + actualDy)
                      : s.mol3DBoxY,
                  atoms: dragAt.origAtomsSnapshot?.length
                    ? s.atoms.map((a) => {
                        const snap = dragAt.origAtomsSnapshot!.find((it: any) => it.id === a.id);
                        if (!snap) return a;
                        return {
                          ...a,
                          x: Math.round(snap.x + actualDx),
                          y: Math.round(snap.y + actualDy),
                        };
                      })
                    : s.atoms,
                };
              }),
            }),
            false
          );
        }
      } else if (dragAt.kind === 'reaction-card-resize') {
        const curDist = Math.max(
          12,
          Math.hypot(latestPt.x - dragAt.origAtomX, latestPt.y - dragAt.origAtomY)
        );
        const baseDist = Math.max(24, dragAt.origCentralR || 100);
        const baseScale = dragAt.origScale || 1;
        const nextScale =
          Math.round(Math.max(0.55, Math.min(3.0, baseScale * (curDist / baseDist))) * 100) /
          100;
        updateActivePage(
          (page) => ({
            ...page,
            atomSims: (page.atomSims || []).map((s) =>
              s.id === dragAt.simId ? { ...s, reactionScale: nextScale } : s
            ),
          }),
          false
        );
      }
      return;
    }

    // 0-forces. Interactive Forces Simulation Handle Dragging:
    if (draggingForceHandleRef.current) {
      const dragF = draggingForceHandleRef.current;
      const U = A4_GRID_STEP_PX;
      const pW = getPageLogicalWidth(activePage);
      const pH = getPageLogicalHeight(activePage);

      if (dragF.kind === 'calc-box') {
        const nextX = Math.round(
          Math.max(8, Math.min(pW - 244, (dragF.origCalcX ?? 40) + (latestPt.x - dragF.startX)))
        );
        const nextY = Math.round(
          Math.max(8, Math.min(pH - 130, (dragF.origCalcY ?? 40) + (latestPt.y - dragF.startY)))
        );
        updateActivePage(
          (page) => ({
            ...page,
            forceSims: (page.forceSims || []).map((s) =>
              s.id === dragF.simId ? { ...s, calcBoxPos: { x: nextX, y: nextY } } : s
            ),
          }),
          false
        );
        return;
      }

      const smoothVectorUnitsFromPointer = (
        ox: number,
        oy: number,
        mode: 'analysis' | 'synthesis' | 'free' = 'analysis',
        otherVec?: { x: number; y: number }
      ) => {
        let rawX = (latestPt.x - ox) / U;
        let rawY = (oy - latestPt.y) / U;
        const rawMag = Math.hypot(rawX, rawY);
        if (rawMag >= 0.4) {
          const rawDeg = (Math.atan2(rawY, rawX) * 180) / Math.PI;
          if (Math.abs(rawDeg) <= 2.5 || Math.abs(Math.abs(rawDeg) - 180) <= 2.5) {
            rawY = 0;
          } else if (Math.abs(rawDeg - 90) <= 2.5 || Math.abs(rawDeg + 90) <= 2.5) {
            rawX = 0;
          }
        }

        // Magnetic pull toward all-integer Pythagorean points:
        // - In 'analysis': (ix, iy) where |ix|>=1, |iy|>=1 and sqrt(ix^2 + iy^2) is an integer (e.g. 3-4-5, 6-8-10, 5-12-13, 9-12-15, etc. in any quadrant)
        // - In 'synthesis': (ix, iy) where F1, F2, and ΣF are all integers (or clean integer axis ticks so setting up F1/F2 is effortless)
        let bestSnap: { x: number; y: number; dist: number } | null = null;
        const minIx = Math.floor(rawX) - 1;
        const maxIx = Math.ceil(rawX) + 1;
        const minIy = Math.floor(rawY) - 1;
        const maxIy = Math.ceil(rawY) + 1;

        for (let ix = minIx; ix <= maxIx; ix++) {
          for (let iy = minIy; iy <= maxIy; iy++) {
            const dist = Math.hypot(rawX - ix, rawY - iy);
            const mSelf = Math.hypot(ix, iy);
            if (mSelf < 1) continue;

            if (mode === 'analysis' || mode === 'free') {
              const isPythagoreanAllInt =
                Math.abs(ix) >= 1 &&
                Math.abs(iy) >= 1 &&
                isNearExactInt(mSelf, 1e-5);
              if (isPythagoreanAllInt && dist <= 0.68) {
                if (!bestSnap || dist < bestSnap.dist) {
                  bestSnap = { x: ix, y: iy, dist };
                }
              }
            } else if (mode === 'synthesis') {
              const isSelfIntMag = isNearExactInt(mSelf, 1e-5);
              if (!isSelfIntMag) continue;
              const oxU = otherVec?.x ?? 0;
              const oyU = otherVec?.y ?? 0;
              const mOther = Math.hypot(oxU, oyU);
              const mSum = Math.hypot(ix + oxU, iy + oyU);
              const isFullSynthInt =
                mOther >= 0.95 &&
                isNearExactInt(oxU) &&
                isNearExactInt(oyU) &&
                isNearExactInt(mOther) &&
                isNearExactInt(mSum, 1e-5);
              const isAxisIntTick = (ix === 0 || iy === 0) && dist <= 0.36;
              if ((isFullSynthInt && dist <= 0.68) || isAxisIntTick) {
                if (!bestSnap || dist < bestSnap.dist) {
                  bestSnap = { x: ix, y: iy, dist };
                }
              }
            }
          }
        }

        if (bestSnap) {
          return { cx: bestSnap.x, cy: bestSnap.y, snappedInt: true };
        }

        let cx = Math.round(rawX * 10) / 10;
        let cy = Math.round(rawY * 10) / 10;
        if (Math.hypot(cx, cy) < 0.8) {
          const ang = Math.atan2(rawY, rawX);
          cx = Math.round(Math.cos(ang) * 10) / 10 || 1;
          cy = Math.round(Math.sin(ang) * 10) / 10;
        }
        return { cx, cy, snappedInt: false };
      };

      if (dragF.kind === 'free-vec-tip' && dragF.strokeId) {
        const targetVecId = dragF.strokeId;
        updateActivePage((page) => {
          const vStroke = page.strokes.find((st) => st.id === targetVecId);
          if (!vStroke || vStroke.points.length < 2) return page;
          const ox = vStroke.points[0].x;
          const oy = vStroke.points[0].y;
          const { cx, cy } = smoothVectorUnitsFromPointer(ox, oy, 'free');
          const tx = ox + cx * U;
          const ty = oy - cy * U;
          return {
            ...page,
            strokes: page.strokes.map((st) =>
              st.id === targetVecId
                ? buildForceArrowStroke(
                    st.id,
                    ox,
                    oy,
                    tx,
                    ty,
                    st.color || '#dc2626',
                    st.layerId,
                    st.groupId,
                    'arrow'
                  )
                : st
            ),
            forceSims: (page.forceSims || []).map((s) => {
              if (s.mode === 'analysis' && s.primaryStrokeId === targetVecId) {
                const locked =
                  Math.abs(cx) >= 0.95 &&
                  Math.abs(cy) >= 0.95 &&
                  isNearExactInt(cx) &&
                  isNearExactInt(cy) &&
                  isNearExactInt(Math.hypot(cx, cy));
                return {
                  ...s,
                  fxUnits: cx,
                  fyUnits: cy,
                  ...(locked ? {} : { showCalc: false }),
                };
              }
              if (s.mode === 'synthesis' && s.primaryStrokeId === targetVecId) {
                return { ...s, f1xUnits: cx, f1yUnits: cy };
              }
              if (s.mode === 'synthesis' && s.secondaryStrokeId === targetVecId) {
                return { ...s, f2xUnits: cx, f2yUnits: cy };
              }
              return s;
            }),
          };
        }, false);
        return;
      }

      if (dragF.kind === 'analysis-tip') {
        updateActivePage((page) => {
          const fSim = (page.forceSims || []).find((s) => s.id === dragF.simId);
          if (!fSim) return page;
          const pStroke = page.strokes.find((st) => st.id === fSim.primaryStrokeId);
          const ox = pStroke && pStroke.points.length >= 2 ? pStroke.points[0].x : fSim.originX;
          const oy = pStroke && pStroke.points.length >= 2 ? pStroke.points[0].y : fSim.originY;
          const { cx, cy } = smoothVectorUnitsFromPointer(ox, oy, 'analysis');
          const tx = ox + cx * U;
          const ty = oy - cy * U;
          const locked =
            Math.abs(cx) >= 0.95 &&
            Math.abs(cy) >= 0.95 &&
            isNearExactInt(cx) &&
            isNearExactInt(cy) &&
            isNearExactInt(Math.hypot(cx, cy));
          return {
            ...page,
            strokes: page.strokes.map((st) =>
              st.id === fSim.primaryStrokeId
                ? buildForceArrowStroke(
                    st.id,
                    ox,
                    oy,
                    tx,
                    ty,
                    st.color || '#1976d2',
                    st.layerId,
                    st.groupId,
                    'arrow'
                  )
                : st
            ),
            forceSims: (page.forceSims || []).map((s) =>
              s.id === dragF.simId
                ? {
                    ...s,
                    fxUnits: cx,
                    fyUnits: cy,
                    ...(locked ? {} : { showCalc: false }),
                  }
                : s
            ),
          };
        }, false);
        return;
      }

      if (dragF.kind === 'f1-tip' || dragF.kind === 'f2-tip') {
        updateActivePage((page) => {
          const fSim = (page.forceSims || []).find((s) => s.id === dragF.simId);
          if (!fSim) return page;
          const s1 = page.strokes.find((st) => st.id === fSim.primaryStrokeId);
          const s2 = page.strokes.find((st) => st.id === fSim.secondaryStrokeId);
          const ox = s1 && s1.points.length >= 2 ? s1.points[0].x : fSim.originX;
          const oy = s1 && s1.points.length >= 2 ? s1.points[0].y : fSim.originY;
          const otherStroke = dragF.kind === 'f1-tip' ? s2 : s1;
          const otherX =
            otherStroke && otherStroke.points.length >= 2
              ? (otherStroke.points[otherStroke.points.length - 1].x - ox) / U
              : dragF.kind === 'f1-tip'
              ? fSim.f2xUnits ?? 0
              : fSim.f1xUnits ?? 8;
          const otherY =
            otherStroke && otherStroke.points.length >= 2
              ? (oy - otherStroke.points[otherStroke.points.length - 1].y) / U
              : dragF.kind === 'f1-tip'
              ? fSim.f2yUnits ?? 6
              : fSim.f1yUnits ?? 0;
          const { cx: rx, cy: ry } = smoothVectorUnitsFromPointer(ox, oy, 'synthesis', {
            x: otherX,
            y: otherY,
          });
          const tx = ox + rx * U;
          const ty = oy - ry * U;
          const targetStrokeId =
            dragF.kind === 'f1-tip' ? fSim.primaryStrokeId : fSim.secondaryStrokeId;
          const defaultCol = dragF.kind === 'f1-tip' ? '#d35400' : '#2980b9';
          const lockedSynth =
            Math.hypot(rx, ry) >= 0.95 &&
            Math.hypot(otherX, otherY) >= 0.95 &&
            isNearExactInt(rx) &&
            isNearExactInt(ry) &&
            isNearExactInt(otherX) &&
            isNearExactInt(otherY) &&
            isNearExactInt(Math.hypot(rx, ry)) &&
            isNearExactInt(Math.hypot(otherX, otherY)) &&
            isNearExactInt(Math.hypot(rx + otherX, ry + otherY));
          return {
            ...page,
            strokes: page.strokes.map((st) =>
              st.id === targetStrokeId
                ? buildForceArrowStroke(
                    st.id,
                    ox,
                    oy,
                    tx,
                    ty,
                    st.color || defaultCol,
                    st.layerId,
                    st.groupId,
                    'arrow'
                  )
                : st
            ),
            forceSims: (page.forceSims || []).map((s) =>
              s.id === dragF.simId
                ? {
                    ...s,
                    ...(dragF.kind === 'f1-tip'
                      ? { f1xUnits: rx, f1yUnits: ry }
                      : { f2xUnits: rx, f2yUnits: ry }),
                    ...(s.synthesisStepMode ? { step: 0, showCalc: false } : {}),
                    ...(lockedSynth ? {} : { showCalc: false }),
                  }
                : s
            ),
          };
        }, false);
        return;
      }

      if (dragF.kind === 'origin' || dragF.kind === 'free-vec-origin') {
        let nx = Math.round(
          Math.max(24, Math.min(pW - 24, dragF.origOriginX + (latestPt.x - dragF.startX)))
        );
        let ny = Math.round(
          Math.max(24, Math.min(pH - 24, dragF.origOriginY + (latestPt.y - dragF.startY)))
        );
        const curFSim = (activePage.forceSims || []).find((s) => s.id === dragF.simId);
        const draggedPrimaryId =
          dragF.kind === 'free-vec-origin'
            ? dragF.strokeId || ''
            : curFSim?.primaryStrokeId || '';
        const draggedSecondaryId =
          dragF.kind === 'origin' ? curFSim?.secondaryStrokeId || '' : '';

        // Check if the dragged origin is within 76px of a spring's free end OR within 64px of another standalone force vector's origin -> Magnetic Snap!
        let matchedSpring: { id: string; x: number; y: number; dist: number } | null = null;
        if (!draggedSecondaryId) {
          for (const other of activePage.strokes) {
            if (other.id === draggedPrimaryId || other.shapeType !== 'spring') continue;
            const spInfo = getSpringTerminalsAndWidthVec(other);
            const existingSimOnSp = getValidSpringSims(activePage).find(
              (sm: any) => sm.eqSpringStrokeId === other.id || sm.naturalSpringStrokeId === other.id
            );
            let fixedEnd: 'start' | 'end' =
              existingSimOnSp?.fixedEnd || other.springSupport?.fixedEnd || 'start';
            if (!existingSimOnSp && !other.springSupport) {
              const dStart = Math.hypot(spInfo.startTerm.x - nx, spInfo.startTerm.y - ny);
              const dEnd = Math.hypot(spInfo.endTerm.x - nx, spInfo.endTerm.y - ny);
              fixedEnd = dStart >= dEnd ? 'start' : 'end';
            }
            const freePt = fixedEnd === 'start' ? spInfo.endTerm : spInfo.startTerm;
            const dSp = Math.hypot(nx - freePt.x, ny - freePt.y);
            if (dSp <= 76 && (!matchedSpring || dSp < matchedSpring.dist)) {
              matchedSpring = { id: other.id, x: freePt.x, y: freePt.y, dist: dSp };
            }
          }
        }

        let matchedOtherVec: StrokeObject | null = null;
        let bestOriginDist = 12;
        if (!matchedSpring) {
          for (const other of activePage.strokes) {
            if (
              other.id === draggedPrimaryId ||
              other.id === draggedSecondaryId ||
              other.attachedToSpringId ||
              other.points.length < 2 ||
              (other.shapeType !== 'spring-pointer' &&
                other.shapeType !== 'arrow' &&
                !other.arrowEnd) ||
              (other.groupId &&
                (other.groupId.startsWith('axes-') ||
                  other.groupId.startsWith('wave-axes-') ||
                  other.groupId.startsWith('math-graph-')))
            ) {
              continue;
            }
            const dOrig = Math.hypot(nx - other.points[0].x, ny - other.points[0].y);
            if (dOrig <= bestOriginDist) {
              bestOriginDist = dOrig;
              matchedOtherVec = other;
            }
          }
        }

        if (matchedSpring) {
          nx = Math.round(matchedSpring.x);
          ny = Math.round(matchedSpring.y);
          dragF.magnetCandidateId = undefined;
          dragF.magnetStartTime = undefined;
          dragF.magnetTargetStrokeId = matchedSpring.id;
          setNodeMagnetState({
            strokeId: draggedPrimaryId,
            draggedKeyPosIdx: 0,
            targetX: nx,
            targetY: ny,
            progress: 100,
          });
        } else if (matchedOtherVec) {
          const nowT = performance.now();
          if (dragF.magnetCandidateId !== matchedOtherVec.id || !dragF.magnetStartTime) {
            dragF.magnetCandidateId = matchedOtherVec.id;
            dragF.magnetStartTime = nowT;
            dragF.magnetTargetStrokeId = undefined;
          }
          const elapsed = nowT - dragF.magnetStartTime;
          const pct = Math.min(100, (elapsed / 900) * 100);
          if (elapsed >= 900) {
            nx = Math.round(matchedOtherVec.points[0].x);
            ny = Math.round(matchedOtherVec.points[0].y);
            dragF.magnetTargetStrokeId = matchedOtherVec.id;
          } else {
            dragF.magnetTargetStrokeId = undefined;
          }
          setNodeMagnetState({
            strokeId: draggedPrimaryId,
            draggedKeyPosIdx: 0,
            targetX: Math.round(matchedOtherVec.points[0].x),
            targetY: Math.round(matchedOtherVec.points[0].y),
            progress: pct,
          });
        } else if (dragF.magnetTargetStrokeId || dragF.magnetCandidateId) {
          dragF.magnetTargetStrokeId = undefined;
          dragF.magnetCandidateId = undefined;
          dragF.magnetStartTime = undefined;
          setNodeMagnetState(null);
        }

        updateActivePage((page) => {
          if (dragF.kind === 'free-vec-origin' && dragF.strokeId) {
            const vSt = page.strokes.find((st) => st.id === dragF.strokeId);
            if (!vSt || vSt.points.length < 2) return page;
            const dx = nx - vSt.points[0].x;
            const dy = ny - vSt.points[0].y;
            if (dx === 0 && dy === 0) return page;
            return {
              ...page,
              strokes: page.strokes.map((st) =>
                st.id === dragF.strokeId
                  ? {
                      ...st,
                      points: st.points.map((pt) => ({
                        ...pt,
                        x: pt.x + dx,
                        y: pt.y + dy,
                        ...(pt.cx !== undefined ? { cx: pt.cx + dx } : {}),
                        ...(pt.cy !== undefined ? { cy: pt.cy + dy } : {}),
                      })),
                    }
                  : st
              ),
            };
          }
          const fSim = (page.forceSims || []).find((s) => s.id === dragF.simId);
          if (!fSim) return page;
          const pStroke = page.strokes.find((st) => st.id === fSim.primaryStrokeId);
          const oldOx = pStroke && pStroke.points.length >= 2 ? pStroke.points[0].x : fSim.originX;
          const oldOy = pStroke && pStroke.points.length >= 2 ? pStroke.points[0].y : fSim.originY;
          const dx = nx - oldOx;
          const dy = ny - oldOy;
          if (dx === 0 && dy === 0) return page;
          return {
            ...page,
            strokes: page.strokes.map((st) => {
              if (st.id === fSim.primaryStrokeId || st.id === fSim.secondaryStrokeId) {
                return {
                  ...st,
                  points: st.points.map((pt) => ({
                    ...pt,
                    x: pt.x + dx,
                    y: pt.y + dy,
                    ...(pt.cx !== undefined ? { cx: pt.cx + dx } : {}),
                    ...(pt.cy !== undefined ? { cy: pt.cy + dy } : {}),
                  })),
                };
              }
              return st;
            }),
            forceSims: (page.forceSims || []).map((s) =>
              s.id === dragF.simId ? { ...s, originX: nx, originY: ny } : s
            ),
          };
        }, false);
        return;
      }

      if (dragF.kind === 'incline-peak') {
        updateActivePage((page) => {
          const fSim = (page.forceSims || []).find((s) => s.id === dragF.simId);
          if (!fSim) return page;
          const wedge = page.strokes.find((st) => st.id === fSim.primaryStrokeId);
          if (!wedge || wedge.points.length < 3) return page;
          const pStart = wedge.points[0];
          const lenPx =
            fSim.inclineLenPx ||
            Math.max(140, Math.hypot(wedge.points[2].x - pStart.x, wedge.points[2].y - pStart.y));
          const dx = latestPt.x - pStart.x;
          const dy = pStart.y - latestPt.y;
          let na = Math.atan2(dy, dx);
          if (na < 0) na = 0;
          if (na > Math.PI / 2) na = Math.PI / 2;
          // Gentle magnetic snap to exact 0° and 90° limiting cases
          if (na < (1.5 * Math.PI) / 180) na = 0;
          else if (na > (88.5 * Math.PI) / 180) na = Math.PI / 2;
          const topX = pStart.x + lenPx * Math.cos(na);
          const topY = pStart.y - lenPx * Math.sin(na);
          const pSlopeStart = { x: pStart.x, y: pStart.y };
          const pBaseCorner = { x: topX, y: pStart.y };
          const pSlopePeak = { x: topX, y: topY };
          const isOpenAngle = wedge.points[2]?.twist === 888;
          const nextWedgePts = [
            { x: pSlopeStart.x, y: pSlopeStart.y, pressure: 0.7 },
            {
              x: pBaseCorner.x,
              y: pBaseCorner.y,
              cx: (pSlopeStart.x + pBaseCorner.x) / 2,
              cy: (pSlopeStart.y + pBaseCorner.y) / 2,
              pressure: 0.7,
            },
            {
              x: pSlopePeak.x,
              y: pSlopePeak.y,
              cx: (pBaseCorner.x + pSlopePeak.x) / 2,
              cy: (pBaseCorner.y + pSlopePeak.y) / 2,
              pressure: 0.7,
              ...(isOpenAngle ? { twist: 888 } : {}),
            },
            {
              x: pSlopeStart.x,
              y: pSlopeStart.y,
              cx: (pSlopePeak.x + pSlopeStart.x) / 2,
              cy: (pSlopePeak.y + pSlopeStart.y) / 2,
              pressure: 0.7,
            },
          ];
          const nextBlockPts = computeInclinedPlaneBlockPoints(
            pSlopeStart,
            pBaseCorner,
            pSlopePeak
          );
          return {
            ...page,
            strokes: page.strokes.map((st) => {
              if (st.id === fSim.primaryStrokeId) {
                return { ...st, points: nextWedgePts };
              }
              if (st.id === fSim.secondaryStrokeId) {
                return { ...st, points: nextBlockPts };
              }
              return st;
            }),
            forceSims: (page.forceSims || []).map((s) =>
              s.id === dragF.simId
                ? { ...s, inclineAngleDeg: Math.round((na * 180) / Math.PI) }
                : s
            ),
          };
        }, false);
        return;
      }

      if (dragF.kind === 'pendulum-bob') {
        if (!dragF.hasMoved && Math.hypot(latestPt.x - dragF.startX, latestPt.y - dragF.startY) <= 6) {
          return;
        }
        dragF.hasMoved = true;
        const curForceSim = getActiveForceSim(activePage);
        if (curForceSim && curForceSim.id === dragF.simId) {
          const px = curForceSim.originX;
          const py = curForceSim.originY;
          const dx = latestPt.x - px;
          const dy = Math.max(20, latestPt.y - py);
          const rawAng = Math.atan2(dx, dy);

          // When in pause, snap & lock to vertical, and allow dragging up/down to adjust length L!
          const isPaused = Boolean(curForceSim.isPaused);
          const isNearVertical = isPaused && (Math.abs(dx) <= 32 || Math.abs(rawAng) < 0.15);

          let nextAng: number;
          let nextRodL: number = curForceSim.rodLengthPx || 230;

          if (isNearVertical) {
            // Snapped and magnetically locked to vertical equilibrium axis!
            nextAng = 0;
            // Dragging vertically alters length: strictly 0.1m step (23px) from 0.3m (69px) to 2.0m (460px)!
            const rawLen = Math.max(69, Math.min(460, dy));
            const stepPx = 23; // 0.1m
            nextRodL = Math.round(rawLen / stepPx) * stepPx;
          } else {
            nextAng = Math.max(-Math.PI * 0.45, Math.min(Math.PI * 0.45, rawAng));
          }

          pendulumPhysRef.current[curForceSim.id] = {
            ang: nextAng,
            av: 0,
            lastTime: performance.now(),
            trajectory: [],
            visitedSteps: new Set<number>(),
            maxAngleRad:
              Math.abs(nextAng) > 0.04
                ? Math.abs(nextAng)
                : pendulumPhysRef.current[curForceSim.id]?.maxAngleRad ?? 0,
          };

          const bx = px + nextRodL * Math.sin(nextAng);
          const by = py + nextRodL * Math.cos(nextAng);

          updateActivePage(
            (page) => ({
              ...page,
              strokes: page.strokes.map((st) => {
                if (st.id === curForceSim.primaryStrokeId) {
                  return {
                    ...st,
                    points: [
                      { x: px, y: py, pressure: 0.7 },
                      { x: bx, y: by, cx: (px + bx) / 2, cy: (py + by) / 2, pressure: 0.7 },
                    ],
                  };
                }
                if (st.id === curForceSim.secondaryStrokeId && st.points.length >= 4) {
                  let minX = Infinity,
                    maxX = -Infinity,
                    minY = Infinity,
                    maxY = -Infinity;
                  for (const pt of st.points) {
                    if (pt.x < minX) minX = pt.x;
                    if (pt.x > maxX) maxX = pt.x;
                    if (pt.y < minY) minY = pt.y;
                    if (pt.y > maxY) maxY = pt.y;
                  }
                  const oldCx = (minX + maxX) / 2;
                  const oldCy = (minY + maxY) / 2;
                  const sdx = bx - oldCx;
                  const sdy = by - oldCy;
                  return {
                    ...st,
                    points: st.points.map((pt) => ({
                      ...pt,
                      x: pt.x + sdx,
                      y: pt.y + sdy,
                      ...(pt.cx !== undefined ? { cx: pt.cx + sdx } : {}),
                      ...(pt.cy !== undefined ? { cy: pt.cy + sdy } : {}),
                    })),
                  };
                }
                return st;
              }),
              forceSims: (page.forceSims || []).map((s) =>
                s.id === dragF.simId
                  ? {
                      ...s,
                      rodLengthPx: nextRodL,
                      pendulumAngleRad: nextAng,
                      pendulumMaxAngleRad:
                        Math.abs(nextAng) > 0.04 ? Math.abs(nextAng) : s.pendulumMaxAngleRad,
                    }
                  : s
              ),
            }),
            false
          );
        }
        return;
      }
    }

    // 0-spring. Interactive Spring Simulation Dragging (Symmetric Blue Amplitude Handles, Draggable Graph Cards, or Mass Pulling):
    if (draggingSpringAmpHandleRef.current) {
      const dragAmp = draggingSpringAmpHandleRef.current;
      const relX = latestPt.x - dragAmp.eqCenterX;
      const relY = latestPt.y - dragAmp.eqCenterY;
      const proj = Math.abs(relX * dragAmp.oscUx + relY * dragAmp.oscUy);
      const nextAmp = Math.round(Math.max(18, Math.min(220, proj)));
      updateActiveSpringSimConfig(
        (sim: any) =>
          sim.id !== dragAmp.simId
            ? sim
            : {
                ...sim,
                amplitudePx: nextAmp,
                graphs: {
                  xt: { ...sim.graphs.xt, height: sim.graphs.xt.customMoved ? sim.graphs.xt.height : nextAmp },
                  vt: { ...sim.graphs.vt, height: sim.graphs.vt.customMoved ? sim.graphs.vt.height : nextAmp },
                  at: { ...sim.graphs.at, height: sim.graphs.at.customMoved ? sim.graphs.at.height : nextAmp },
                },
              },
        false
      );
      return;
    }

    if (draggingSpringGraphResizeRef.current) {
      const dragR = draggingSpringGraphResizeRef.current;
      if (dragR.mode === 'scale') {
        const nextW = Math.round(
          Math.max(160, Math.min(520, latestPt.x - dragR.gx))
        );
        const nextHalfH = Math.round(
          Math.max(35, Math.min(140, Math.max(35, (latestPt.y - dragR.axisMidY) / 2)))
        );
        updateActiveSpringSimConfig((sim: any) => {
          if (sim.id !== dragR.simId) return sim;
          const nextGraphs = { ...sim.graphs };
          for (const k of dragR.stackedKeys) {
            nextGraphs[k] = {
              ...(nextGraphs[k] || { visible: true }),
              width: nextW,
              height: nextHalfH,
            };
          }
          return { ...sim, graphs: nextGraphs };
        }, false);
      } else if (dragR.mode === 'width') {
        const minW = dragR.graphKey === 'hooke' ? 160 : 220;
        const maxW = dragR.graphKey === 'hooke' ? 520 : 680;
        const nextW = Math.round(
          Math.max(minW, Math.min(maxW, latestPt.x - dragR.axisLeftX + 32))
        );
        updateActiveSpringSimConfig((sim: any) => {
          if (sim.id !== dragR.simId) return sim;
          const nextGraphs = { ...sim.graphs };
          for (const k of dragR.stackedKeys) {
            nextGraphs[k] = { ...(nextGraphs[k] || { visible: true }), width: nextW };
          }
          return { ...sim, graphs: nextGraphs };
        }, false);
      } else {
        const isEnergy = dragR.graphKey === 'ku';
        const minHalfH = dragR.graphKey === 'hooke' ? 35 : 24;
        const rawHalfH = isEnergy
          ? (dragR.axisMidY - latestPt.y) / 2
          : Math.abs(latestPt.y - dragR.axisMidY);
        const nextHalfH = Math.round(Math.max(minHalfH, Math.min(180, rawHalfH)));
        const anchoredGy = isEnergy
          ? Math.max(8, Math.round(dragR.axisMidY - 28 - nextHalfH * 2))
          : null;
        updateActiveSpringSimConfig((sim: any) => {
          if (sim.id !== dragR.simId) return sim;
          const nextGraphs = { ...sim.graphs };
          for (const k of dragR.stackedKeys) {
            const prevCfg = nextGraphs[k] || { visible: true };
            if (isEnergy && k === 'ku' && anchoredGy !== null) {
              nextGraphs[k] = {
                ...prevCfg,
                height: nextHalfH,
                x: prevCfg.customMoved && prevCfg.x !== undefined ? prevCfg.x : dragR.gx,
                y: anchoredGy,
                customMoved: true,
              };
            } else {
              nextGraphs[k] = { ...prevCfg, height: nextHalfH };
            }
          }
          return {
            ...sim,
            amplitudePx:
              dragR.syncSpringAmp && dragR.graphKey !== 'hooke' && !isEnergy
                ? nextHalfH
                : sim.amplitudePx,
            graphs: nextGraphs,
          };
        }, false);
      }
      return;
    }

    if (draggingSpringGraphRef.current) {
      const dragG = draggingSpringGraphRef.current;
      const pW = getPageLogicalWidth(activePage);
      const pH = getPageLogicalHeight(activePage);
      const dx = latestPt.x - dragG.startX;
      let dy = latestPt.y - dragG.startY;
      const itemsToMove =
        dragG.multiItems && dragG.multiItems.length > 0
          ? dragG.multiItems
          : [
              {
                graphKey: dragG.graphKey,
                origBoxX: dragG.origBoxX,
                origBoxY: dragG.origBoxY,
                halfAxisH: dragG.halfAxisH,
              },
            ];

      // Magnetic snap to Equilibrium (Θ.Ι.): lock the diagram's horizontal t-axis exactly to eqCenterY when within ±14px!
      dragG.snappedToEqY = null;
      if (typeof dragG.eqCenterY === 'number') {
        const SNAP_TOL_PX = 14;
        // Prefer x-t diagram as primary snap anchor when multi-dragging, otherwise the dragged diagram itself
        const anchorItem =
          itemsToMove.find((it: any) => it.graphKey === 'xt' && typeof it.halfAxisH === 'number') ||
          itemsToMove.find((it: any) => it.graphKey === dragG.graphKey && typeof it.halfAxisH === 'number') ||
          itemsToMove.find((it: any) => typeof it.halfAxisH === 'number');
        if (anchorItem && typeof anchorItem.halfAxisH === 'number') {
          const snapTargetY = Math.round(dragG.eqCenterY - anchorItem.halfAxisH);
          const candidateY = anchorItem.origBoxY + dy;
          if (Math.abs(candidateY - snapTargetY) <= SNAP_TOL_PX) {
            dy = snapTargetY - anchorItem.origBoxY;
            dragG.snappedToEqY = dragG.eqCenterY;
          }
        }
      }

      updateActiveSpringSimConfig(
        (sim: any) => {
          if (sim.id !== dragG.simId) return sim;
          const nextGraphs = { ...sim.graphs };
          for (const it of itemsToMove) {
            const nextX = Math.round(Math.max(8, Math.min(pW - 140, it.origBoxX + dx)));
            const nextY = Math.round(Math.max(8, Math.min(pH - 90, it.origBoxY + dy)));
            nextGraphs[it.graphKey] = {
              ...(nextGraphs[it.graphKey] || { visible: true }),
              x: nextX,
              y: nextY,
              customMoved: true,
            };
          }
          return {
            ...sim,
            graphs: nextGraphs,
          };
        },
        false
      );
      wakeSimCanvas?.();
      return;
    }

    if (draggingGravityGraphResizeRef?.current && setGravityConfig && gravityConfigRef) {
      const rz = draggingGravityGraphResizeRef.current;
      const pW = getPageLogicalWidth(activePage);
      const nextGraphs = { ...gravityConfigRef.current.graphs };
      if (rz.mode === 'width') {
        const nextW = Math.round(
          Math.max(160, Math.min(pW - rz.gx - 20, latestPt.x - rz.gx + 8))
        );
        for (const k of rz.stackedKeys) {
          nextGraphs[k] = { ...(nextGraphs[k] || { visible: true }), width: nextW };
        }
      } else {
        const originMode = gravityConfigRef.current.graphOriginMode ?? 'bottom-left';
        const isPosOnly =
          rz.graphKey === 'ku' ||
          (originMode === 'bottom-left' && (rz.graphKey === 'xt' || rz.graphKey === 'yt'));
        const rawHalf = isPosOnly
          ? (rz.axisRefY - latestPt.y) / 2
          : Math.abs(latestPt.y - rz.axisRefY);
        const nextH = Math.round(Math.max(26, Math.min(140, rawHalf)));
        const TOP_PAD = 26;
        const anchoredGy = Math.max(
          8,
          Math.round(isPosOnly ? rz.axisRefY - TOP_PAD - nextH * 2 : rz.axisRefY - TOP_PAD - nextH)
        );
        for (const k of rz.stackedKeys) {
          const prevCfg = nextGraphs[k] || { visible: true };
          if (k === rz.graphKey) {
            nextGraphs[k] = {
              ...prevCfg,
              height: nextH,
              x: prevCfg.customMoved && prevCfg.x !== undefined ? prevCfg.x : rz.gx,
              y: anchoredGy,
              customMoved: true,
            };
          } else {
            nextGraphs[k] = { ...prevCfg, height: nextH };
          }
        }
      }
      gravityConfigRef.current = { ...gravityConfigRef.current, graphs: nextGraphs };
      setGravityConfig((c: any) => ({ ...c, graphs: nextGraphs }));
      renderStaticSceneRef.current();
      return;
    }

    if (draggingGravityGraphRef?.current && setGravityConfig && gravityConfigRef) {
      const dragG = draggingGravityGraphRef.current;
      const pW = getPageLogicalWidth(activePage);
      const pH = getPageLogicalHeight(activePage);
      const dx = latestPt.x - dragG.startX;
      const dy = latestPt.y - dragG.startY;
      const itemsToMove =
        dragG.multiItems && dragG.multiItems.length > 0
          ? dragG.multiItems
          : [{ graphKey: dragG.graphKey, origBoxX: dragG.origBoxX, origBoxY: dragG.origBoxY }];
      const nextGraphs = { ...gravityConfigRef.current.graphs };
      for (const it of itemsToMove) {
        const nextX = Math.round(Math.max(8, Math.min(pW - 140, it.origBoxX + dx)));
        const nextY = Math.round(Math.max(8, Math.min(pH - 90, it.origBoxY + dy)));
        nextGraphs[it.graphKey] = {
          ...(nextGraphs[it.graphKey] || { visible: true }),
          x: nextX,
          y: nextY,
          customMoved: true,
        };
      }
      gravityConfigRef.current = { ...gravityConfigRef.current, graphs: nextGraphs };
      setGravityConfig((c: any) => ({ ...c, graphs: nextGraphs }));
      renderStaticSceneRef.current();
      return;
    }

    if (draggingSpringMassRef.current) {
      const dragM = draggingSpringMassRef.current;
      const curSpring = getActiveSpringSim(activePage);
      const amp = Math.max(16, curSpring?.amplitudePx || 55);
      const snapTol = Math.max(11, Math.min(16, amp * 0.22));
      const relX = latestPt.x - dragM.eqCenterX;
      const relY = latestPt.y - dragM.eqCenterY;
      const rawDisp = relX * dragM.oscUx + relY * dragM.oscUy;
      let disp = Math.round(Math.max(-amp, Math.min(amp, rawDisp)));
      // Magnetic snap at +A, 0 (Θ.Ι.), and -A
      if (Math.abs(disp - amp) <= snapTol) disp = amp;
      else if (Math.abs(disp + amp) <= snapTol) disp = -amp;
      else if (Math.abs(disp) <= snapTol) disp = 0;

      draggingSpringMassRef.current = {
        ...dragM,
        currentDisplacementPx: disp,
      };
      updateActiveSpringSimConfig((sim: any) => {
        if (sim.id !== dragM.simId) return sim;
        const a = Math.max(16, sim.amplitudePx || 55);
        const sinVal = Math.max(-1, Math.min(1, disp / a));
        const baseTheta = Math.asin(sinVal);
        const om =
          2.6 *
          Math.sqrt(sim.stiffness / Math.max(0.2, sim.mass));
        const el = springSimElapsedRef.current;
        if (isSpringSimulating && el > 0.005) {
          return {
            ...sim,
            initialPhaseMode: 'custom',
            customInitialPhaseRad: baseTheta - om * el,
          };
        }
        const nextMode =
          disp === a
            ? 'plusA'
            : disp === -a
            ? 'minusA'
            : disp === 0
            ? 'eq'
            : 'custom';
        return {
          ...sim,
          initialPhaseMode: nextMode,
          customInitialPhaseRad: baseTheta,
        };
      }, false);
      return;
    }

    // 0-prop. Interactive 4-Corner Wire Sliding for Circuit Completion Proposal ("✨ Ολοκλήρωση"):
    //         Moves horizontal/vertical wire lines AND grabs the components on that horizontal branch to move them up/down with the wire!
    if (draggingProposalCornerRef.current && circuitProposal && circuitProposal.pageId === activePage.id) {
      const corner = draggingProposalCornerRef.current;
      const prop = circuitProposal;
      const pW = getPageLogicalWidth(activePage);
      const pH = getPageLogicalHeight(activePage);

      let nextXLeft = prop.xLeft;
      let nextXRight = prop.xRight;
      let nextYTop = prop.yTop;
      let nextYBot = prop.yBot;

      if (corner === 'tl' || corner === 'bl') {
        nextXLeft = Math.round(
          Math.max(20, Math.min(prop.minCompLeftX - 24, latestPt.x))
        );
      }
      if (corner === 'tr' || corner === 'br') {
        nextXRight = Math.round(
          Math.min(pW - 20, Math.max(prop.maxCompRightX + 24, latestPt.x))
        );
      }
      if (corner === 'tl' || corner === 'tr') {
        const rawTopY = corner === 'tr' ? latestPt.y - (prop.topRightYOffset || 0) : latestPt.y;
        nextYTop = Math.round(
          Math.max(40, Math.min(prop.yBot - 70, rawTopY))
        );
      }
      if (corner === 'bl' || corner === 'br') {
        const rawBotY = corner === 'br' ? latestPt.y - (prop.botRightYOffset || 0) : latestPt.y;
        nextYBot = Math.round(
          Math.min(pH - 40, Math.max(prop.yTop + 70, rawBotY))
        );
      }

      if (
        nextXLeft === prop.xLeft &&
        nextXRight === prop.xRight &&
        nextYTop === prop.yTop &&
        nextYBot === prop.yBot
      ) {
        return;
      }

      const dyTop = nextYTop - prop.yTop;
      const dyBot = nextYBot - prop.yBot;
      const dxLeft = nextXLeft - prop.xLeft;
      const dxRight = nextXRight - prop.xRight;

      const nextProp = {
        ...prop,
        xLeft: nextXLeft,
        xRight: nextXRight,
        yTop: nextYTop,
        yBot: nextYBot,
      };
      setCircuitProposal(nextProp);

      // Update any existing solid wire strokes bound to the rectangle spans AND move top/bottom/vertical branch components with their wire!
      const spanMap = new Map<string, { x1: number; y1: number; x2: number; y2: number }>();
      for (const sp of nextProp.spans) {
        if (sp.existingStrokeId) {
          spanMap.set(sp.existingStrokeId, evalCircuitProposalSpan(nextProp, sp));
        }
      }
      const topCompSet = new Set(prop.topCompStrokeIds);
      const botCompSet = new Set(prop.botCompStrokeIds);
      const rightCompSet = new Set(prop.rightCompStrokeIds || []);
      const leftCompSet = new Set(prop.leftCompStrokeIds || []);

      if (spanMap.size > 0 || dyTop !== 0 || dyBot !== 0 || dxLeft !== 0 || dxRight !== 0) {
        updateActivePage(
          (page) => ({
            ...page,
            strokes: page.strokes.map((s) => {
              const coords = spanMap.get(s.id);
              if (coords) {
                return {
                  ...s,
                  points: [
                    { x: coords.x1, y: coords.y1, pressure: 0.7 },
                    {
                      x: coords.x2,
                      y: coords.y2,
                      cx: (coords.x1 + coords.x2) / 2,
                      cy: (coords.y1 + coords.y2) / 2,
                      pressure: 0.7,
                    },
                  ],
                };
              }
              const compDy = topCompSet.has(s.id)
                ? dyTop
                : botCompSet.has(s.id)
                ? dyBot
                : 0;
              const compDx = rightCompSet.has(s.id)
                ? dxRight
                : leftCompSet.has(s.id)
                ? dxLeft
                : 0;
              if (compDy !== 0 || compDx !== 0) {
                return {
                  ...s,
                  circuitBox: s.circuitBox
                    ? {
                        ...s.circuitBox,
                        cx: s.circuitBox.cx + compDx,
                        termY: s.circuitBox.termY + compDy,
                      }
                    : undefined,
                  points: s.points.map((pt) => ({
                    ...pt,
                    x: pt.x + compDx,
                    cx: pt.cx !== undefined ? pt.cx + compDx : undefined,
                    y: pt.y + compDy,
                    cy: pt.cy !== undefined ? pt.cy + compDy : undefined,
                  })),
                };
              }
              return s;
            }),
          }),
          false
        );
      }
      return;
    }

    // 0a. Generated Math & Oscillation Diagram Interactive Extrema Dragging (`[ ↕ ]`, `[ ↔ ]`, `[ ±A ]`):
    // Stretches the curve, dashed guides, ticks, and extrema labels relative to the axes origin without distorting glyph aspect ratio!
    if (mathGraphDragRef.current) {
      const mg = mathGraphDragRef.current;
      const rawScaleX = Math.max(
        0.32,
        Math.min(2.4, Math.abs(latestPt.x - mg.originX) / mg.startDistX)
      );
      const rawScaleY = Math.max(
        0.32,
        Math.min(2.4, Math.abs(latestPt.y - mg.originY) / mg.startDistY)
      );
      const uniformScale = Math.max(
        0.32,
        Math.min(
          2.4,
          Math.hypot(latestPt.x - mg.originX, latestPt.y - mg.originY) /
            Math.max(12, Math.hypot(mg.startDistX, mg.startDistY))
        )
      );
      const scaleX =
        mg.mode === 'both'
          ? uniformScale
          : mg.mode === 'scale-x'
          ? rawScaleX
          : 1;
      const scaleY =
        mg.mode === 'both'
          ? uniformScale
          : mg.mode === 'scale-y'
          ? rawScaleY
          : 1;

      updateActivePage(
        (page) => ({
          ...page,
          texts: (page.texts || []).map((t) => {
            if (t.groupId !== mg.groupId) return t;
            const baseT = mg.baseTexts.get(t.id);
            if (!baseT) return t;
            if (t.id.endsWith('-lx') || t.id.endsWith('-ly')) return t;
            let dx = 0;
            let dy = 0;
            const approxCx = baseT.x + 12;
            const approxCy = baseT.y + 8;
            if (t.id.includes('-clbl-')) {
              dx = (approxCx - mg.originX) * (scaleX - 1);
              dy = (approxCy - mg.originY) * (scaleY - 1);
            } else if (
              t.id.endsWith('-ll') ||
              t.id.endsWith('-lr') ||
              t.id.endsWith('-la1') ||
              t.id.endsWith('-la2') ||
              t.id.includes('-xlbl-')
            ) {
              dx = (approxCx - mg.originX) * (scaleX - 1);
            } else if (t.id.endsWith('-lt')) {
              dy = (mg.cMinY - mg.originY) * (scaleY - 1);
            } else {
              dy = (approxCy - mg.originY) * (scaleY - 1);
            }
            return {
              ...t,
              x: Math.round(baseT.x + dx),
              y: Math.round(baseT.y + dy),
            };
          }),
          strokes: page.strokes.map((s) => {
            if (s.groupId !== mg.groupId) return s;
            const basePts = mg.baseStrokes.get(s.id);
            if (!basePts) return s;

            // Keep the coordinate axes and axis-tip titles fixed while the curve & extrema adjust along the axes
            if (
              s.id.endsWith('-axx') ||
              s.id.endsWith('-axy') ||
              s.id.includes('-lblx') ||
              s.id.includes('-lbly')
            ) {
              return s;
            }

            // Vector text glyphs (`-m-`, `-s-`): translate each label's center with its extremum without squishing the letters!
            if (/-[ms]-\d+$/.test(s.id)) {
              const prefix = s.id.replace(/-[ms]-\d+$/, '');
              if (prefix.endsWith('-lx') || prefix.endsWith('-ly')) {
                return s;
              }
              const lc = mg.labelCenters.get(prefix);
              let dx = 0;
              let dy = 0;
              if (
                prefix.endsWith('-ll') ||
                prefix.endsWith('-lr') ||
                prefix.endsWith('-la1') ||
                prefix.endsWith('-la2') ||
                prefix.includes('-xlbl-')
              ) {
                dx = lc ? (lc.cx - mg.originX) * (scaleX - 1) : 0;
              } else if (prefix.endsWith('-lt')) {
                dy = (mg.cMinY - mg.originY) * (scaleY - 1);
              } else {
                dy = lc ? (lc.cy - mg.originY) * (scaleY - 1) : 0;
              }
              return {
                ...s,
                points: basePts.map((p: any) => ({
                  ...p,
                  x: p.x + dx,
                  y: p.y + dy,
                })),
              };
            }

            if (s.id.includes('-xtick-')) {
              return {
                ...s,
                points: basePts.map((p: any) => ({
                  ...p,
                  x: mg.originX + (p.x - mg.originX) * scaleX,
                  y: p.y,
                })),
              };
            }
            if (s.id.includes('-ytick-')) {
              return {
                ...s,
                points: basePts.map((p: any) => ({
                  ...p,
                  x: p.x,
                  y: mg.originY + (p.y - mg.originY) * scaleY,
                })),
              };
            }

            return {
              ...s,
              points: basePts.map((p: any) => ({
                ...p,
                x: mg.originX + (p.x - mg.originX) * scaleX,
                y: mg.originY + (p.y - mg.originY) * scaleY,
              })),
            };
          }),
        }),
        false
      );
      return;
    }

    // 0. Wave Axes ('wave-axes') Interactive Dashed Guide Dragging:
    // Moves top/bottom dashed guides independently ([ ↕ ]), symmetrically ([ ±A ]), or in parallel ([ ⇅ ]) without changing the axes!
    if (waveGuideDragRef.current) {
      const wg = waveGuideDragRef.current;
      const deltaT = (latestPt.x - wg.startPt.x) * wg.ux + (latestPt.y - wg.startPt.y) * wg.uy;
      let dTop = 0;
      let dBot = 0;
      if (wg.mode === 'top-independent') {
        const newTopT = Math.max(8, Math.min(wg.startBotT - 12, wg.startTopT + deltaT));
        dTop = newTopT - wg.startTopT;
      } else if (wg.mode === 'bottom-independent') {
        const newBotT = Math.max(wg.startTopT + 12, Math.min(wg.axisLen - 8, wg.startBotT + deltaT));
        dBot = newBotT - wg.startBotT;
      } else if (wg.mode === 'symmetric-top' || wg.mode === 'symmetric-bottom') {
        const maxAllowedAmp = Math.max(10, Math.min(wg.tMid - 8, wg.axisLen - 8 - wg.tMid));
        const baseAmp =
          wg.mode === 'symmetric-top'
            ? wg.tMid - wg.startTopT - deltaT
            : wg.startBotT - wg.tMid + deltaT;
        const newAmp = Math.max(8, Math.min(maxAllowedAmp, baseAmp));
        dTop = wg.tMid - newAmp - wg.startTopT;
        dBot = wg.tMid + newAmp - wg.startBotT;
      } else if (wg.mode === 'parallel') {
        const clampedDelta = Math.max(
          8 - wg.startTopT,
          Math.min(wg.axisLen - 8 - wg.startBotT, deltaT)
        );
        dTop = clampedDelta;
        dBot = clampedDelta;
      }

      updateActivePage(
        (page) => ({
          ...page,
          strokes: page.strokes.map((s) => {
            if (s.groupId !== wg.groupId) return s;
            if (s.shapeType === 'wave-guide-top') {
              return {
                ...s,
                points: wg.topBasePts.map((p: any) => ({
                  ...p,
                  x: p.x + dTop * wg.ux,
                  y: p.y + dTop * wg.uy,
                  cx: undefined,
                  cy: undefined,
                  inDx: undefined,
                  inDy: undefined,
                  outDx: undefined,
                  outDy: undefined,
                })),
              };
            }
            if (s.shapeType === 'wave-guide-bottom') {
              return {
                ...s,
                points: wg.botBasePts.map((p: any) => ({
                  ...p,
                  x: p.x + dBot * wg.ux,
                  y: p.y + dBot * wg.uy,
                  cx: undefined,
                  cy: undefined,
                  inDx: undefined,
                  inDy: undefined,
                  outDx: undefined,
                  outDy: undefined,
                })),
              };
            }
            return s;
          }),
        }),
        false
      );
      return;
    }

    // 1. Image Crop Mode (Freehand Lasso, Ready Rectangle, Diameter-Drag Circle, or Magnetic Lasso)
    if (imageCropMode !== 'none' && selectedImageId) {
      const imgObj = activePage.images.find((im) => im.id === selectedImageId);
      if (imgObj) {
        // 1A. Rectangle or Diameter-Drag Circle Crop (start point = one corner / one edge of the circle!)
        if (imageCropMode === 'rect' || imageCropMode === 'circle') {
          const poly = lassoPolygonRef.current;
          if (poly.length === 0) {
            poly.push({ x: latestPt.x, y: latestPt.y });
          } else if (poly.length === 1) {
            poly.push({ x: latestPt.x, y: latestPt.y });
          } else {
            poly[1] = { x: latestPt.x, y: latestPt.y };
          }
          const startPt = poly[0];
          const curPt = poly[1];
          const ctx = activeCtxRef.current;
          const c = activeCanvasRef.current;
          if (ctx && c && startPt && curPt) {
            ctx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);
            ctx.clearRect(0, 0, c.width / CANVAS_DPR, c.height / CANVAS_DPR);
            ctx.save();
            ctx.strokeStyle = '#2563eb';
            ctx.fillStyle = 'rgba(37, 99, 235, 0.09)';
            ctx.lineWidth = 2.2;
            ctx.setLineDash([6, 4]);

            if (imageCropMode === 'rect') {
              const rx = Math.min(startPt.x, curPt.x);
              const ry = Math.min(startPt.y, curPt.y);
              const rw = Math.abs(curPt.x - startPt.x);
              const rh = Math.abs(curPt.y - startPt.y);
              ctx.beginPath();
              ctx.rect(rx, ry, rw, rh);
              ctx.fill();
              ctx.stroke();

              // Corner anchor dots
              ctx.setLineDash([]);
              ctx.fillStyle = '#ffffff';
              for (const [cxp, cyp] of [
                [rx, ry],
                [rx + rw, ry],
                [rx + rw, ry + rh],
                [rx, ry + rh],
              ]) {
                ctx.beginPath();
                ctx.arc(cxp, cyp, 4.2, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
              }
            } else {
              // Exact Circle where startPt is one edge and curPt is the opposite edge (diameter drag!)
              const cx = (startPt.x + curPt.x) / 2;
              const cy = (startPt.y + curPt.y) / 2;
              const r = Math.hypot(curPt.x - startPt.x, curPt.y - startPt.y) / 2;
              if (r >= 2) {
                ctx.beginPath();
                ctx.arc(cx, cy, r, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();

                // Faint diameter guide line + center crosshair + edge anchor dots
                ctx.strokeStyle = 'rgba(37, 99, 235, 0.45)';
                ctx.lineWidth = 1.3;
                ctx.setLineDash([3, 3]);
                ctx.beginPath();
                ctx.moveTo(startPt.x, startPt.y);
                ctx.lineTo(curPt.x, curPt.y);
                ctx.stroke();

                ctx.setLineDash([]);
                ctx.strokeStyle = '#2563eb';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.moveTo(cx - 4, cy);
                ctx.lineTo(cx + 4, cy);
                ctx.moveTo(cx, cy - 4);
                ctx.lineTo(cx, cy + 4);
                ctx.stroke();

                ctx.fillStyle = '#ffffff';
                ctx.lineWidth = 2;
                for (const ptAnchor of [startPt, curPt]) {
                  ctx.beginPath();
                  ctx.arc(ptAnchor.x, ptAnchor.y, 4.8, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.stroke();
                }
              }
            }
            ctx.restore();
          }
          return;
        }

        // 1B. Freehand / Magnetic Lasso Crop on active overlay canvas (NO fill, auto-closes near start point!)
        for (const ce of coalesced) {
          const rawPt = getCanvasPointFromNative(ce.clientX, ce.clientY, ce.pressure);
          let nextX = rawPt.x;
          let nextY = rawPt.y;
          if (imageCropMode === 'magnetic' && edgeMapRef.current && edgeMapRef.current.id === imgObj.id) {
            const poly = lassoPolygonRef.current;
            const prevPt = poly.length > 0 ? poly[poly.length - 1] : undefined;
            const snapped = snapMagneticLassoPoint(
              rawPt.x - imgObj.x,
              rawPt.y - imgObj.y,
              edgeMapRef.current.map,
              edgeMapRef.current.w,
              edgeMapRef.current.h,
              14,
              prevPt ? prevPt.x - imgObj.x : undefined,
              prevPt ? prevPt.y - imgObj.y : undefined
            );
            nextX = imgObj.x + snapped.x;
            nextY = imgObj.y + snapped.y;
          }
          const poly = lassoPolygonRef.current;
          if (poly.length === 0 || distance(poly[poly.length - 1], { x: nextX, y: nextY }) >= 1.2) {
            poly.push({ x: nextX, y: nextY });
          }
        }

        const poly = lassoPolygonRef.current;
        let pathLen = 0;
        let maxDistFromStart = 0;
        for (let i = 1; i < poly.length; i++) {
          pathLen += distance(poly[i - 1], poly[i]);
          const d0 = distance(poly[i], poly[0]);
          if (d0 > maxDistFromStart) maxDistFromStart = d0;
        }

        // Auto-close Image Lasso Crop ONLY after first leaving the start area (maxDistFromStart >= 65px) and then returning within <= 18px!
        if (
          maxDistFromStart >= 65 &&
          pathLen >= 160 &&
          poly.length >= 12 &&
          distance(poly[poly.length - 1], poly[0]) <= 18
        ) {
          clearActiveOverlay();
          lassoPolygonRef.current = [];
          isDrawingRef.current = false;
          activePointerIdRef.current = null;
          activePointerTypeRef.current = null;
          applyTightLassoCropToImage(imgObj, poly, imageCropMode === 'magnetic');
          setImageCropMode('none');
          setCropPolygonPts([]);
          showToast(
            imageCropMode === 'magnetic'
              ? '🧲 Magnetic Lasso Crop έκλεισε αυτόματα!'
              : '✂️ Ελεύθερο Lasso Crop έκλεισε αυτόματα!'
          );
          return;
        }

        const ctx = activeCtxRef.current;
        const c = activeCanvasRef.current;
        if (ctx && c && poly.length > 1) {
          ctx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);
          ctx.clearRect(0, 0, c.width / CANVAS_DPR, c.height / CANVAS_DPR);
          ctx.save();
          ctx.strokeStyle = imageCropMode === 'magnetic' ? '#10b981' : '#f59e0b';
          ctx.lineWidth = 2.2;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.moveTo(poly[0].x, poly[0].y);
          for (let i = 1; i < poly.length; i++) {
            ctx.lineTo(poly[i].x, poly[i].y);
          }
          ctx.stroke();

          // Start-point target ring so user sees where to close the loop
          ctx.setLineDash([]);
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(poly[0].x, poly[0].y, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }
      return;
    }

    // 2. Direct Node Editing (syncs closing point for polygons, 4 nodes for ellipses, 3 curvature handles for Parabola/Hyperbola/Arc, 2 constrained handles for Sine/Cosine, & smooth Cosine-Hermite deformation + 1s Magnetic Endpoint Fusion for Freehand & Bézier Curves!)
    if (activeTool === 'direct-node' && activeNodeStrokeId && draggingNodeIdx) {
      const activeTargetStroke = activePage.strokes.find((s) => s.id === activeNodeStrokeId);
      let snapTargetPt: { x: number; y: number } | null = null;

      if (activeTargetStroke && !draggingNodeIdx.isControl) {
        let draggedEndSide: 'start' | 'end' | null = null;
        let canSelfClose = false;

        if (!activeTargetStroke.isShape) {
          const keyIndices = getValidFreehandKeyNodeIndices(activeTargetStroke);
          const isAlreadyWelded =
            activeTargetStroke.points[0]?.twist === 999 &&
            distance(
              activeTargetStroke.points[0],
              activeTargetStroke.points[activeTargetStroke.points.length - 1]
            ) <= 8;
          if (!isAlreadyWelded && activeTargetStroke.points.length >= 2) {
            if (draggingNodeIdx.index === 0) draggedEndSide = 'start';
            else if (draggingNodeIdx.index === keyIndices.length - 1) draggedEndSide = 'end';
            canSelfClose = keyIndices.length >= 3 && activeTargetStroke.points.length >= 6;
          }
        } else {
          const st = activeTargetStroke.shapeType;
          const isOpenShapeType =
            st === 'line' ||
            st === 'arrow' ||
            st === 'double-arrow' ||
            st === 'sine' ||
            st === 'cosine' ||
            st === 'parabola' ||
            st === 'hyperbola' ||
            st === 'arc';
          const isAlreadyWelded =
            activeTargetStroke.points[0]?.twist === 999 && activeTargetStroke.points.length >= 3;
          if (isOpenShapeType && !isAlreadyWelded && activeTargetStroke.points.length >= 2) {
            const lastNodeIdx =
              st === 'parabola' || st === 'hyperbola' || st === 'arc'
                ? Math.min(2, activeTargetStroke.points.length - 1)
                : activeTargetStroke.points.length - 1;
            if (draggingNodeIdx.index === 0) draggedEndSide = 'start';
            else if (draggingNodeIdx.index === lastNodeIdx) draggedEndSide = 'end';
            canSelfClose =
              activeTargetStroke.points.length >= 3 ||
              activeTargetStroke.points.some(
                (p) => p.inDx !== undefined || p.outDx !== undefined || p.cx !== undefined
              );
          }
        }

        if (draggedEndSide) {
          const hiddenOrLockedLayerIds = new Set(
            activePage.layers.filter((l) => !l.visible || l.locked).map((l) => l.id)
          );
          let bestMatch: {
            targetStrokeId: string;
            targetEndSide: 'start' | 'end';
            x: number;
            y: number;
            dist: number;
          } | null = null;

          // 1. Check opposite endpoint of the SAME stroke (Self-Closing)
          if (canSelfClose) {
            const otherEndPt =
              draggedEndSide === 'start'
                ? activeTargetStroke.points[activeTargetStroke.points.length - 1]
                : activeTargetStroke.points[0];
            const otherEndSide: 'start' | 'end' = draggedEndSide === 'start' ? 'end' : 'start';
            if (otherEndPt) {
              const d = distance(latestPt, otherEndPt);
              if (d <= 26) {
                bestMatch = {
                  targetStrokeId: activeTargetStroke.id,
                  targetEndSide: otherEndSide,
                  x: otherEndPt.x,
                  y: otherEndPt.y,
                  dist: d,
                };
              }
            }
          }

          // 2. Check open endpoints of OTHER open strokes on the same page (Multi-Stroke Weld!)
          for (const other of activePage.strokes) {
            if (
              other.id === activeTargetStroke.id ||
              other.points.length < 2 ||
              hiddenOrLockedLayerIds.has(other.layerId)
            ) {
              continue;
            }
            const otherIsOpen =
              classifyCircuitStrokeKind(other) === null &&
              !(
                other.groupId &&
                (other.groupId.startsWith('axes-') ||
                  other.groupId.startsWith('wave-axes-') ||
                  other.groupId.startsWith('wave-guide-'))
              ) &&
              ((!other.isShape && other.points[0]?.twist !== 999) ||
                (other.isShape &&
                  (other.shapeType === 'line' ||
                    other.shapeType === 'arrow' ||
                    other.shapeType === 'spring-pointer' ||
                    other.shapeType === 'double-arrow' ||
                    other.shapeType === 'sine' ||
                    other.shapeType === 'cosine' ||
                    other.shapeType === 'parabola' ||
                    other.shapeType === 'hyperbola' ||
                    other.shapeType === 'arc') &&
                  other.points[0]?.twist !== 999));
            if (!otherIsOpen) continue;

            const startPt = other.points[0];
            const endPt = other.points[other.points.length - 1];
            const isBothForceVectors =
              (activeTargetStroke.shapeType === 'spring-pointer' ||
                activeTargetStroke.shapeType === 'arrow' ||
                Boolean(activeTargetStroke.arrowEnd)) &&
              (other.shapeType === 'spring-pointer' ||
                other.shapeType === 'arrow' ||
                Boolean(other.arrowEnd));
            const startSnapTol = 12;
            if (startPt) {
              const dStart = distance(latestPt, startPt);
              if (dStart <= startSnapTol && (!bestMatch || dStart < bestMatch.dist)) {
                bestMatch = {
                  targetStrokeId: other.id,
                  targetEndSide: 'start',
                  x: startPt.x,
                  y: startPt.y,
                  dist: dStart,
                };
              }
            }
            if (endPt && !isBothForceVectors) {
              const dEnd = distance(latestPt, endPt);
              if (dEnd <= 12 && (!bestMatch || dEnd < bestMatch.dist)) {
                bestMatch = {
                  targetStrokeId: other.id,
                  targetEndSide: 'end',
                  x: endPt.x,
                  y: endPt.y,
                  dist: dEnd,
                };
              }
            }
          }

          if (bestMatch) {
            if (bestMatch.dist <= 6) {
              snapTargetPt = { x: bestMatch.x, y: bestMatch.y };
            }
            const curTimer = nodeMagnetTimerRef.current;
            if (
              !curTimer ||
              curTimer.strokeId !== activeTargetStroke.id ||
              curTimer.targetStrokeId !== bestMatch.targetStrokeId ||
              curTimer.targetEndSide !== bestMatch.targetEndSide ||
              curTimer.draggedEndSide !== draggedEndSide
            ) {
              cancelNodeMagnetTimer();
              const timerObj = {
                strokeId: activeTargetStroke.id,
                draggedKeyPosIdx: draggingNodeIdx.index,
                draggedEndSide,
                targetStrokeId: bestMatch.targetStrokeId,
                targetEndSide: bestMatch.targetEndSide,
                targetX: bestMatch.x,
                targetY: bestMatch.y,
                startTime: performance.now(),
                rafId: null as number | null,
              };
              nodeMagnetTimerRef.current = timerObj;
              setNodeMagnetState({
                strokeId: timerObj.strokeId,
                draggedKeyPosIdx: timerObj.draggedKeyPosIdx,
                targetX: timerObj.targetX,
                targetY: timerObj.targetY,
                progress: 0,
              });

              const targetOtherSt = activePage.strokes.find((s) => s.id === timerObj.targetStrokeId);
              const isVecOriginPair =
                timerObj.targetStrokeId !== timerObj.strokeId &&
                timerObj.draggedEndSide === 'start' &&
                timerObj.targetEndSide === 'start' &&
                (activeTargetStroke.shapeType === 'spring-pointer' ||
                  targetOtherSt?.shapeType === 'spring-pointer' ||
                  (showSimulationPanel && simActiveCategory === 'forces')) &&
                (activeTargetStroke.shapeType === 'spring-pointer' ||
                  activeTargetStroke.shapeType === 'arrow' ||
                  Boolean(activeTargetStroke.arrowEnd)) &&
                Boolean(
                  targetOtherSt &&
                    (targetOtherSt.shapeType === 'spring-pointer' ||
                      targetOtherSt.shapeType === 'arrow' ||
                      Boolean(targetOtherSt.arrowEnd))
                );
              const magnetDurationMs = isVecOriginPair ? 900 : 1000;

              const stepMagnet = (now: number) => {
                if (nodeMagnetTimerRef.current !== timerObj) return;
                const elapsed = now - timerObj.startTime;
                const pct = Math.min(100, (elapsed / magnetDurationMs) * 100);
                setNodeMagnetState({
                  strokeId: timerObj.strokeId,
                  draggedKeyPosIdx: timerObj.draggedKeyPosIdx,
                  targetX: timerObj.targetX,
                  targetY: timerObj.targetY,
                  progress: pct,
                });

                if (elapsed >= magnetDurationMs) {
                  nodeMagnetTimerRef.current = null;
                  setNodeMagnetState(null);
                  setDraggingNodeIdx(null);
                  isDrawingRef.current = false;
                  clearActiveOverlay();

                  if (isVecOriginPair) {
                    attachVectorsForSynthesis(timerObj.targetStrokeId, timerObj.strokeId);
                    return;
                  }

                  if (timerObj.targetStrokeId === timerObj.strokeId) {
                    // Self-Closing Weld (1 stroke -> closed perimeter with 1 unified seam node)
                    updateActivePage(
                      (page) => ({
                        ...page,
                        strokes: page.strokes.map((s) => {
                          if (s.id !== timerObj.strokeId) return s;
                          if (!s.isShape) {
                            const sKeys =
                              s.keyNodeIndices && s.keyNodeIndices.length >= 2
                                ? s.keyNodeIndices
                                : computeFreehandKeyNodeIndices(s.points);
                            const weldedPts = weldFreehandEndpointsSmoothly(
                              s.points,
                              sKeys,
                              timerObj.draggedKeyPosIdx,
                              timerObj.targetX,
                              timerObj.targetY
                            );
                            return {
                              ...s,
                              points: weldedPts,
                              keyNodeIndices: sKeys,
                              fillStyle: fillStyle !== 'none' ? fillStyle : s.fillStyle,
                              fillColor: fillStyle !== 'none' ? s.color : s.fillColor,
                              fillTransparency: s.fillTransparency ?? fillTransparency,
                            };
                          }

                          const splinePts = convertOpenStrokeToBezierSplinePoints(s);
                          const n = splinePts.length;
                          if (n < 2) return s;
                          const dragIdx = timerObj.draggedEndSide === 'start' ? 0 : n - 1;
                          splinePts[dragIdx] = {
                            ...splinePts[dragIdx],
                            x: timerObj.targetX,
                            y: timerObj.targetY,
                          };
                          const firstPt = splinePts[0];
                          const lastPt = splinePts[n - 1];
                          const seamPt: BezierPoint = {
                            ...firstPt,
                            x: timerObj.targetX,
                            y: timerObj.targetY,
                            inDx: lastPt.inDx,
                            inDy: lastPt.inDy,
                            outDx: firstPt.outDx,
                            outDy: firstPt.outDy,
                            smooth: false,
                            twist: 999,
                            cx: undefined,
                            cy: undefined,
                          };
                          splinePts[0] = { ...seamPt };
                          splinePts[n - 1] = { ...seamPt };
                          return {
                            ...s,
                            isShape: true,
                            shapeType: 'line',
                            points: splinePts,
                            keyNodeIndices: undefined,
                            fillStyle: fillStyle !== 'none' ? fillStyle : s.fillStyle,
                            fillColor: fillStyle !== 'none' ? s.color : s.fillColor,
                            fillTransparency: s.fillTransparency ?? fillTransparency,
                          };
                        }),
                      }),
                      true
                    );
                    showToast('🧲 Οι 2 άκρες ενώθηκαν σε 1 ενιαίο κόμβο (Κλειστό Σχήμα)!');
                  } else {
                    // Multi-Stroke Weld (2 separate strokes -> 1 unified stroke + 1 welded node at the joint!)
                    let alsoClosedOtherEnd = false;
                    updateActivePage((page) => {
                      const s1 = page.strokes.find((st) => st.id === timerObj.strokeId);
                      const s2 = page.strokes.find((st) => st.id === timerObj.targetStrokeId);
                      if (!s1 || !s2) return page;

                      let mergedStroke: StrokeObject;

                      if (!s1.isShape && !s2.isShape) {
                        // Both are freehand strokes: merge dense points & keyNodeIndices seamlessly
                        const keys1Raw =
                          s1.keyNodeIndices && s1.keyNodeIndices.length >= 2
                            ? s1.keyNodeIndices
                            : computeFreehandKeyNodeIndices(s1.points);
                        const pts1Deformed = deformStrokeAtKeyNode(
                          s1.points,
                          keys1Raw,
                          timerObj.draggedKeyPosIdx,
                          timerObj.targetX,
                          timerObj.targetY
                        );
                        const n1 = pts1Deformed.length;
                        let chain1Pts = pts1Deformed.map((p) => ({ ...p }));
                        let chain1Keys = [...keys1Raw];
                        if (timerObj.draggedEndSide === 'start') {
                          chain1Pts.reverse();
                          for (let i = 0; i < chain1Pts.length; i++) {
                            if (i === 0) {
                              chain1Pts[i].cx = undefined;
                              chain1Pts[i].cy = undefined;
                            } else {
                              chain1Pts[i].cx = (chain1Pts[i - 1].x + chain1Pts[i].x) / 2;
                              chain1Pts[i].cy = (chain1Pts[i - 1].y + chain1Pts[i].y) / 2;
                            }
                          }
                          chain1Keys = [...keys1Raw].reverse().map((k) => n1 - 1 - k);
                        }

                        const keys2Raw =
                          s2.keyNodeIndices && s2.keyNodeIndices.length >= 2
                            ? s2.keyNodeIndices
                            : computeFreehandKeyNodeIndices(s2.points);
                        const n2 = s2.points.length;
                        let chain2Pts = s2.points.map((p) => ({ ...p }));
                        let chain2Keys = [...keys2Raw];
                        if (timerObj.targetEndSide === 'end') {
                          chain2Pts.reverse();
                          for (let i = 0; i < chain2Pts.length; i++) {
                            if (i === 0) {
                              chain2Pts[i].cx = undefined;
                              chain2Pts[i].cy = undefined;
                            } else {
                              chain2Pts[i].cx = (chain2Pts[i - 1].x + chain2Pts[i].x) / 2;
                              chain2Pts[i].cy = (chain2Pts[i - 1].y + chain2Pts[i].y) / 2;
                            }
                          }
                          chain2Keys = [...keys2Raw].reverse().map((k) => n2 - 1 - k);
                        }

                        chain1Pts[chain1Pts.length - 1].x = timerObj.targetX;
                        chain1Pts[chain1Pts.length - 1].y = timerObj.targetY;
                        chain2Pts[0].x = timerObj.targetX;
                        chain2Pts[0].y = timerObj.targetY;

                        const tailPts = chain2Pts.slice(1).map((p, idx) => {
                          const prev = idx === 0 ? chain1Pts[chain1Pts.length - 1] : chain2Pts[idx];
                          return {
                            ...p,
                            cx: (prev.x + p.x) / 2,
                            cy: (prev.y + p.y) / 2,
                          };
                        });
                        let combinedPts = [...chain1Pts, ...tailPts];
                        const offset = chain1Pts.length - 1;
                        const combinedKeys = [
                          ...chain1Keys,
                          ...chain2Keys.slice(1).map((k) => k + offset),
                        ];

                        // If the remaining two open endpoints are also touching (<= 28px), weld them closed too!
                        if (
                          combinedKeys.length >= 3 &&
                          distance(combinedPts[0], combinedPts[combinedPts.length - 1]) <= 28
                        ) {
                          alsoClosedOtherEnd = true;
                          combinedPts = weldFreehandEndpointsSmoothly(
                            combinedPts,
                            combinedKeys,
                            0,
                            combinedPts[combinedPts.length - 1].x,
                            combinedPts[combinedPts.length - 1].y
                          );
                        }

                        mergedStroke = {
                          ...s1,
                          points: combinedPts,
                          keyNodeIndices: combinedKeys,
                          fillStyle:
                            alsoClosedOtherEnd && fillStyle !== 'none' ? fillStyle : s1.fillStyle,
                          fillColor:
                            alsoClosedOtherEnd && fillStyle !== 'none' ? s1.color : s1.fillColor,
                          fillTransparency: s1.fillTransparency ?? fillTransparency,
                        };
                      } else {
                        // At least one stroke is a Bézier spline / shape: convert both to cubic Bézier splines & weld at 1 single node!
                        const pts1 = convertOpenStrokeToBezierSplinePoints(s1);
                        const pts2 = convertOpenStrokeToBezierSplinePoints(s2);
                        const dragIdx = timerObj.draggedEndSide === 'start' ? 0 : pts1.length - 1;
                        pts1[dragIdx] = {
                          ...pts1[dragIdx],
                          x: timerObj.targetX,
                          y: timerObj.targetY,
                        };

                        const chain1 =
                          timerObj.draggedEndSide === 'start'
                            ? reverseBezierPointsExact(pts1)
                            : pts1;
                        const chain2 =
                          timerObj.targetEndSide === 'end'
                            ? reverseBezierPointsExact(pts2)
                            : pts2;

                        const end1 = chain1[chain1.length - 1];
                        const start2 = chain2[0];
                        const jointPt: BezierPoint = {
                          x: timerObj.targetX,
                          y: timerObj.targetY,
                          pressure: end1.pressure ?? start2.pressure ?? 0.7,
                          inDx: end1.inDx,
                          inDy: end1.inDy,
                          outDx: start2.outDx,
                          outDy: start2.outDy,
                          smooth: false,
                          twist: 777,
                        };

                        const combinedPts: BezierPoint[] = [
                          ...chain1.slice(0, -1),
                          jointPt,
                          ...chain2.slice(1),
                        ];

                        // If the remaining two open endpoints are also touching (<= 28px), weld them closed too!
                        if (
                          combinedPts.length >= 3 &&
                          distance(combinedPts[0], combinedPts[combinedPts.length - 1]) <= 28
                        ) {
                          alsoClosedOtherEnd = true;
                          const firstPt = combinedPts[0];
                          const lastPt = combinedPts[combinedPts.length - 1];
                          const closeSeamPt: BezierPoint = {
                            ...firstPt,
                            x: lastPt.x,
                            y: lastPt.y,
                            inDx: lastPt.inDx,
                            inDy: lastPt.inDy,
                            outDx: firstPt.outDx,
                            outDy: firstPt.outDy,
                            smooth: false,
                            twist: 999,
                            cx: undefined,
                            cy: undefined,
                          };
                          combinedPts[0] = { ...closeSeamPt };
                          combinedPts[combinedPts.length - 1] = { ...closeSeamPt };
                        }

                        const keepWaveShapeType =
                          !alsoClosedOtherEnd &&
                          s1.shapeType === s2.shapeType &&
                          (s1.shapeType === 'sine' || s1.shapeType === 'cosine')
                            ? s1.shapeType
                            : 'line';

                        mergedStroke = {
                          ...s1,
                          isShape: true,
                          shapeType: keepWaveShapeType,
                          points: combinedPts,
                          keyNodeIndices: undefined,
                          fillStyle:
                            alsoClosedOtherEnd && fillStyle !== 'none' ? fillStyle : s1.fillStyle,
                          fillColor:
                            alsoClosedOtherEnd && fillStyle !== 'none' ? s1.color : s1.fillColor,
                          fillTransparency: s1.fillTransparency ?? fillTransparency,
                        };
                      }

                      return {
                        ...page,
                        strokes: page.strokes
                          .filter((st) => st.id !== timerObj.targetStrokeId)
                          .map((st) => (st.id === timerObj.strokeId ? mergedStroke : st)),
                      };
                    }, true);

                    showToast(
                      alsoClosedOtherEnd
                        ? '🧲 Τα 2 σχήματα ενώθηκαν σε 1 ενιαίο κλειστό σχήμα!'
                        : '🧲 Οι 2 γραμμές ενώθηκαν σε 1 ενιαίο κόμβο & σχήμα!'
                    );
                  }
                  return;
                }
                timerObj.rafId = window.requestAnimationFrame(stepMagnet);
              };
              timerObj.rafId = window.requestAnimationFrame(stepMagnet);
            }
          } else if (nodeMagnetTimerRef.current) {
            const dFromMagnet = Math.hypot(
              latestPt.x - nodeMagnetTimerRef.current.targetX,
              latestPt.y - nodeMagnetTimerRef.current.targetY
            );
            if (dFromMagnet > 28) {
              cancelNodeMagnetTimer();
            }
          }
        }
      }

      let parallelSnapGuides: ParallelSnapGuide[] = [];
      let ellipseCircleRecenter: { n1Idx: number; n1Pt: { x: number; y: number }; n2Idx: number; n2Pt: { x: number; y: number } } | null = null;
      if (activeTargetStroke && !draggingNodeIdx.isControl && !snapTargetPt) {
        if (activeTargetStroke.isShape) {
          const st = activeTargetStroke.shapeType;
          if ((st === 'ellipse' || st === 'circle') && activeTargetStroke.points.length === 4) {
            const idx = draggingNodeIdx.index;
            const oppIdx = (idx + 2) % 4;
            const n1Idx = (idx + 1) % 4;
            const n2Idx = (idx + 3) % 4;
            const oppPt = activeTargetStroke.points[oppIdx];
            const n1 = activeTargetStroke.points[n1Idx];
            const n2 = activeTargetStroke.points[n2Idx];
            const perpDx = n2.x - n1.x;
            const perpDy = n2.y - n1.y;
            const perpDiam = Math.hypot(perpDx, perpDy);
            if (perpDiam >= 18) {
              const midPerp = { x: (n1.x + n2.x) / 2, y: (n1.y + n2.y) / 2 };
              let ux = -perpDy / perpDiam;
              let uy = perpDx / perpDiam;
              if ((midPerp.x - oppPt.x) * ux + (midPerp.y - oppPt.y) * uy < 0) {
                ux = -ux;
                uy = -uy;
              }
              const vx = latestPt.x - oppPt.x;
              const vy = latestPt.y - oppPt.y;
              const projAlong = vx * ux + vy * uy;
              const dPerp = Math.abs(-vx * uy + vy * ux);
              const snapTol = Math.max(15, Math.min(28, perpDiam * 0.11));
              if (dPerp <= 20 && Math.abs(projAlong - perpDiam) <= snapTol) {
                const circlePt = {
                  x: oppPt.x + perpDiam * ux,
                  y: oppPt.y + perpDiam * uy,
                };
                const newCenter = {
                  x: oppPt.x + (perpDiam / 2) * ux,
                  y: oppPt.y + (perpDiam / 2) * uy,
                };
                const halfPerpX = perpDx / 2;
                const halfPerpY = perpDy / 2;
                snapTargetPt = circlePt;
                ellipseCircleRecenter = {
                  n1Idx,
                  n1Pt: { x: newCenter.x - halfPerpX, y: newCenter.y - halfPerpY },
                  n2Idx,
                  n2Pt: { x: newCenter.x + halfPerpX, y: newCenter.y + halfPerpY },
                };
                parallelSnapGuides = [
                  {
                    anchor: oppPt,
                    snapped: circlePt,
                    refEdge: [ellipseCircleRecenter.n1Pt, ellipseCircleRecenter.n2Pt],
                    kind: 'symmetry',
                    symmetryAxis: [oppPt, circlePt],
                    badgeLabel: perpDiam < 116 ? '1:1' : '◯ Κύκλος (1:1)',
                  },
                ];
              }
            }
          }
          const hasBezierCurvedHandles = activeTargetStroke.points.some((p, pIdx, arr) => {
            const hasNonZeroIn =
              p.inDx !== undefined && p.inDy !== undefined && Math.hypot(p.inDx, p.inDy) > 1.5;
            const hasNonZeroOut =
              p.outDx !== undefined && p.outDy !== undefined && Math.hypot(p.outDx, p.outDy) > 1.5;
            if (Boolean(p.smooth) || hasNonZeroIn || hasNonZeroOut) {
              return true;
            }
            if (p.cx !== undefined && p.cy !== undefined && pIdx > 0) {
              const prev = arr[pIdx - 1];
              const dxSeg = p.x - prev.x;
              const dySeg = p.y - prev.y;
              const lenSeg = Math.hypot(dxSeg, dySeg);
              if (lenSeg > 1) {
                const crossDist = Math.abs((p.cx - prev.x) * dySeg - (p.cy - prev.y) * dxSeg) / lenSeg;
                return crossDist > 1.5;
              }
            }
            return false;
          });
          const isCurvedSpecial =
            st === 'ellipse' ||
            st === 'circle' ||
            st === 'parabola' ||
            st === 'hyperbola' ||
            st === 'arc' ||
            st === 'sine' ||
            st === 'cosine';
          if (!isCurvedSpecial && !hasBezierCurvedHandles && activeTargetStroke.points.length >= 2) {
            const isClosedLoop =
              (st === 'line' &&
                activeTargetStroke.points.length >= 3 &&
                activeTargetStroke.points[0]?.twist === 999) ||
              st === 'rectangle' ||
              st === 'parallelogram' ||
              st === 'trapezoid' ||
              st === 'triangle' ||
              st === 'cuboid' ||
              st === 'cylinder' ||
              st === 'sphere' ||
              st === 'pyramid' ||
              st === 'resistor' ||
              st === 'spring';
            const uniqueVertices = isClosedLoop
              ? activeTargetStroke.points.slice(0, Math.max(1, activeTargetStroke.points.length - 1))
              : activeTargetStroke.points;
            // Snap canonical geometric shapes (Triangles = 3, Quadrilaterals = 4) AND any open straight line / polyline (>= 2 nodes)
            const isCanonicalStraightGeometry =
              (isClosedLoop && uniqueVertices.length >= 3 && uniqueVertices.length <= 4) ||
              (!isClosedLoop && uniqueVertices.length >= 2);
            if (isCanonicalStraightGeometry) {
              const snapRes = computeParallelNodeSnap(
                latestPt,
                uniqueVertices,
                draggingNodeIdx.index,
                isClosedLoop
              );
              snapTargetPt = snapRes.snappedPt;
              parallelSnapGuides = snapRes.guides;
            }
          }

          // Perpendicular Bisector (Midpoint Symmetry Axis) Snap between immediate prev & next neighbor nodes!
          // Works automatically on Mac Mini & iPad (within 10px of center axis), or hard-locks when Shift is held!
          if (!snapTargetPt && activeTargetStroke.points.length >= 3) {
            const isClosedLoopAny =
              (st === 'line' &&
                activeTargetStroke.points.length >= 3 &&
                activeTargetStroke.points[0]?.twist === 999) ||
              st === 'rectangle' ||
              st === 'parallelogram' ||
              st === 'trapezoid' ||
              st === 'triangle' ||
              st === 'cuboid' ||
              st === 'cylinder' ||
              st === 'sphere' ||
              st === 'pyramid' ||
              st === 'resistor' ||
              st === 'spring';
            const uPts = isClosedLoopAny
              ? activeTargetStroke.points.slice(0, Math.max(1, activeTargetStroke.points.length - 1))
              : activeTargetStroke.points;
            const nU = uPts.length;
            const idx = draggingNodeIdx.index;
            if (nU >= 3 && idx >= 0 && idx < nU) {
              const hasPrev = isClosedLoopAny || idx > 0;
              const hasNext = isClosedLoopAny || idx < nU - 1;
              if (hasPrev && hasNext) {
                const prevPt = uPts[(idx - 1 + nU) % nU];
                const nextPt = uPts[(idx + 1) % nU];
                const edgeDx = nextPt.x - prevPt.x;
                const edgeDy = nextPt.y - prevPt.y;
                const edgeLen = Math.hypot(edgeDx, edgeDy);
                if (edgeLen > 16) {
                  const ux = edgeDx / edgeLen;
                  const uy = edgeDy / edgeLen;
                  const nx = -uy;
                  const ny = ux;
                  const midX = (prevPt.x + nextPt.x) / 2;
                  const midY = (prevPt.y + nextPt.y) / 2;
                  const relX = latestPt.x - midX;
                  const relY = latestPt.y - midY;
                  const alongEdgeDist = Math.abs(relX * ux + relY * uy);
                  const perpCoord = relX * nx + relY * ny;
                  const uiS = 1 / Math.min(2.4, Math.max(0.85, zoomRef.current));
                  const shiftLocked = Boolean(e.shiftKey);
                  const snapTol = shiftLocked ? 9999 : 10 * uiS;
                  if (alongEdgeDist <= snapTol) {
                    const snappedMidAxisPt = {
                      x: midX + perpCoord * nx,
                      y: midY + perpCoord * ny,
                    };
                    snapTargetPt = snappedMidAxisPt;
                    parallelSnapGuides = [
                      {
                        anchor: { x: midX, y: midY },
                        snapped: snappedMidAxisPt,
                        refEdge: [prevPt, nextPt],
                        kind: 'symmetry',
                        symmetryAxis: [{ x: midX, y: midY }, snappedMidAxisPt],
                        badgeLabel: '⏊ Μέσο',
                      },
                    ];
                  }
                }
              }
            }
          }
        }
      }

      const targetX = snapTargetPt ? snapTargetPt.x : latestPt.x;
      const targetY = snapTargetPt ? snapTargetPt.y : latestPt.y;

      updateActivePage(
        (page) => ({
          ...page,
          strokes: page.strokes.map((s) => {
            if (s.id !== activeNodeStrokeId) return s;

            // Freehand Line / Curve (!s.isShape): smoothly deform around the dragged Key Node!
            if (!s.isShape) {
              const keyIndices = getValidFreehandKeyNodeIndices(s);
              const deformedPts = deformStrokeAtKeyNode(
                s.points,
                keyIndices,
                draggingNodeIdx.index,
                targetX,
                targetY
              );
              return { ...s, points: deformedPts, keyNodeIndices: keyIndices };
            }

            const newPts = [...s.points];
            const targetPt = { ...newPts[draggingNodeIdx.index] };

            if (draggingNodeIdx.isControl) {
              if (draggingNodeIdx.handleSide === 'out' || draggingNodeIdx.handleSide === 'in') {
                const hdx = latestPt.x - targetPt.x;
                const hdy = latestPt.y - targetPt.y;
                const hDist = Math.hypot(hdx, hdy);
                targetPt.smooth = targetPt.twist === 999 ? false : true;
                targetPt.twist = targetPt.twist === 999 ? 999 : 777; // Mark manual user-adjusted Bézier handle while preserving welded seam flag!
                const isSymmetricDrag = Boolean(
                  e.shiftKey || symmetricBezierHandlesRef.current
                );
                if (draggingNodeIdx.handleSide === 'out') {
                  targetPt.outDx = hdx;
                  targetPt.outDy = hdy;
                  if (isSymmetricDrag && targetPt.inDx !== undefined && targetPt.inDy !== undefined && hDist > 1) {
                    targetPt.inDx = -hdx;
                    targetPt.inDy = -hdy;
                  }
                } else {
                  targetPt.inDx = hdx;
                  targetPt.inDy = hdy;
                  if (isSymmetricDrag && targetPt.outDx !== undefined && targetPt.outDy !== undefined && hDist > 1) {
                    targetPt.outDx = -hdx;
                    targetPt.outDy = -hdy;
                  }
                }
              } else {
                targetPt.cx = latestPt.x;
                targetPt.cy = latestPt.y;
              }
            } else {
              const dx = targetX - targetPt.x;
              const dy = targetY - targetPt.y;
              targetPt.x = targetX;
              targetPt.y = targetY;
              if (newPts.length === 2 && (s.arrowEnd || s.shapeType === 'wave-axis-x' || s.shapeType === 'wave-axis-y' || s.shapeType === 'line' || s.shapeType === 'arrow' || s.shapeType === 'spring-pointer')) {
                targetPt.cx = undefined;
                targetPt.cy = undefined;
                if (newPts[1]) {
                  newPts[1] = { ...newPts[1], cx: undefined, cy: undefined };
                }
              } else {
                if (targetPt.cx !== undefined && targetPt.cy !== undefined) {
                  targetPt.cx += dx * 0.5;
                  targetPt.cy += dy * 0.5;
                }
                const nextSegIdx = draggingNodeIdx.index + 1;
                if (nextSegIdx < newPts.length) {
                  const nextPt = newPts[nextSegIdx];
                  if (nextPt.cx !== undefined && nextPt.cy !== undefined) {
                    newPts[nextSegIdx] = {
                      ...nextPt,
                      cx: nextPt.cx + dx * 0.5,
                      cy: nextPt.cy + dy * 0.5,
                    };
                  }
                }
              }
            }
            newPts[draggingNodeIdx.index] = targetPt;
            if (ellipseCircleRecenter && (s.shapeType === 'ellipse' || s.shapeType === 'circle') && newPts.length === 4) {
              newPts[ellipseCircleRecenter.n1Idx] = {
                ...newPts[ellipseCircleRecenter.n1Idx],
                x: ellipseCircleRecenter.n1Pt.x,
                y: ellipseCircleRecenter.n1Pt.y,
              };
              newPts[ellipseCircleRecenter.n2Idx] = {
                ...newPts[ellipseCircleRecenter.n2Idx],
                x: ellipseCircleRecenter.n2Pt.x,
                y: ellipseCircleRecenter.n2Pt.y,
              };
            }
            const isClosedPoly =
              ((s.shapeType === 'line' ||
                s.shapeType === 'sine' ||
                s.shapeType === 'cosine') &&
                s.points.length >= 3 &&
                s.points[0]?.twist === 999) ||
              s.shapeType === 'rectangle' ||
              s.shapeType === 'parallelogram' ||
              s.shapeType === 'trapezoid' ||
              s.shapeType === 'triangle' ||
              s.shapeType === 'cuboid' ||
              s.shapeType === 'cylinder' ||
              s.shapeType === 'sphere' ||
              s.shapeType === 'pyramid' ||
              s.shapeType === 'resistor' ||
              s.shapeType === 'spring';
            if (isClosedPoly && draggingNodeIdx.index === 0 && newPts.length > 1) {
              newPts[newPts.length - 1] = {
                ...newPts[newPts.length - 1],
                x: targetPt.x,
                y: targetPt.y,
                inDx: targetPt.inDx,
                inDy: targetPt.inDy,
                outDx: targetPt.outDx,
                outDy: targetPt.outDy,
                smooth: targetPt.smooth,
                twist: targetPt.twist,
              };
            }
            const finalPts = newPts.some((p) => p.smooth && p.twist !== 777)
              ? recomputeAutoSmoothHandles(newPts, isClosedPoly)
              : newPts;
            return { ...s, points: finalPts };
          }),
        }),
        false
      );
      drawParallelSnapGuidesOverlay(parallelSnapGuides);
      return;
    }

    // 3. Lasso Selection or Transform (Move, 4-Corner Proportional Resize, 360° Rotate)
    if (activeTool === 'lasso' || selectionTransformRef.current) {
      if (selectionTransformRef.current) {
        const tf = selectionTransformRef.current;
        const effectiveImgIds =
          tf.targetImageIds && tf.targetImageIds.length > 0
            ? tf.targetImageIds
            : selectedImageIds.length > 0
            ? selectedImageIds
            : selectedImageId
            ? [selectedImageId]
            : [];
        const selImagesList = (activePage.images || []).filter((im) => effectiveImgIds.includes(im.id));
        const selStrokesList = activePage.strokes.filter((s) => selectedStrokeIds.includes(s.id));

        // A. 360° Rotation around selection center (with ±6° Magnetic Snap to exact 0° / 90° / 180° / 270° / 360°)
        if (tf.mode === 'rotate') {
          const currPointerAngle = Math.atan2(latestPt.y - tf.centerY, latestPt.x - tf.centerX);
          const rawDelta = currPointerAngle - tf.initialAngle;
          const baseAngleRad = tf.frameAngle || 0;
          const rawTotalRad = baseAngleRad + rawDelta;
          const rawTotalDeg = (rawTotalRad * 180) / Math.PI;

          // Lock to exact 0° / 90° / 180° / 270° / 360° (every multiple of 90°) when within ±6°
          const nearest90Deg = Math.round(rawTotalDeg / 90) * 90;
          const isSnapped90 = Math.abs(rawTotalDeg - nearest90Deg) <= 6;
          const snappedTotalDeg = isSnapped90 ? nearest90Deg : Math.round(rawTotalDeg);
          const snappedTotalRad = (snappedTotalDeg * Math.PI) / 180;

          const prevAppliedRad = tf.appliedAngle ?? baseAngleRad;
          const dAngle = snappedTotalRad - prevAppliedRad;
          if (Math.abs(dAngle) < 1e-7) {
            return;
          }
          tf.appliedAngle = snappedTotalRad;
          const cosA = Math.cos(dAngle);
          const sinA = Math.sin(dAngle);

          if (selectedImageId && selImagesList.length === 1 && selStrokesList.length === 0) {
            const normDeg = ((snappedTotalDeg % 360) + 360) % 360;
            updateActivePage(
              (page) => ({
                ...page,
                images: page.images.map((im) =>
                  im.id === selectedImageId ? { ...im, rotation: normDeg } : im
                ),
              }),
              false
            );
            return;
          }

          const dAngleDeg = (dAngle * 180) / Math.PI;
          updateActivePage(
            (page) => {
              const selMathGroupIds = new Set(
                page.strokes
                  .filter(
                    (s) => selectedStrokeIds.includes(s.id) && s.groupId?.startsWith('math-graph-grp-')
                  )
                  .map((s) => s.groupId as string)
              );
              return {
                ...page,
                texts:
                  selMathGroupIds.size > 0
                    ? (page.texts || []).map((t) => {
                        if (!t.groupId || !selMathGroupIds.has(t.groupId)) return t;
                        const cx = t.x + 10;
                        const cy = t.y + 8;
                        const rx = cx - tf.centerX;
                        const ry = cy - tf.centerY;
                        return {
                          ...t,
                          x: tf.centerX + rx * cosA - ry * sinA - 10,
                          y: tf.centerY + rx * sinA + ry * cosA - 8,
                        };
                      })
                    : page.texts,
                images: (page.images || []).map((im) => {
                  if (!effectiveImgIds.includes(im.id)) return im;
                  const oldCx = im.x + im.width / 2;
                  const oldCy = im.y + im.height / 2;
                  const rx = oldCx - tf.centerX;
                  const ry = oldCy - tf.centerY;
                  const nextCx = tf.centerX + rx * cosA - ry * sinA;
                  const nextCy = tf.centerY + rx * sinA + ry * cosA;
                  const nextDeg = (((im.rotation || 0) + dAngleDeg) % 360 + 360) % 360;
                  return {
                    ...im,
                    x: nextCx - im.width / 2,
                    y: nextCy - im.height / 2,
                    rotation: Math.round(nextDeg),
                  };
                }),
                strokes: (() => {
                  const effectiveRotSet = new Set(
                    expandWholeCircuitStrokeIds(page, selectedStrokeIds)
                  );
                  return page.strokes.map((s) => {
                    if (!effectiveRotSet.has(s.id)) return s;
                    const nextRot = (s.rotation || 0) + dAngle;
                    const cleanRot =
                      Math.abs(nextRot - snappedTotalRad) < 1e-3 ? snappedTotalRad : nextRot;
                    return {
                      ...s,
                      rotation: cleanRot,
                      circuitBox: s.circuitBox
                        ? {
                            ...s.circuitBox,
                            cx:
                              tf.centerX +
                              (s.circuitBox.cx - tf.centerX) * cosA -
                              (s.circuitBox.termY - tf.centerY) * sinA,
                            termY:
                              tf.centerY +
                              (s.circuitBox.cx - tf.centerX) * sinA +
                              (s.circuitBox.termY - tf.centerY) * cosA,
                          }
                        : undefined,
                      points: s.points.map((p) => {
                        const rx = p.x - tf.centerX;
                        const ry = p.y - tf.centerY;
                        const nextPt: BezierPoint = {
                          ...p,
                          x: tf.centerX + rx * cosA - ry * sinA,
                          y: tf.centerY + rx * sinA + ry * cosA,
                        };
                        if (p.cx !== undefined && p.cy !== undefined) {
                          const rcx = p.cx - tf.centerX;
                          const rcy = p.cy - tf.centerY;
                          nextPt.cx = tf.centerX + rcx * cosA - rcy * sinA;
                          nextPt.cy = tf.centerY + rcx * sinA + rcy * cosA;
                        }
                        if (p.inDx !== undefined && p.inDy !== undefined) {
                          nextPt.inDx = p.inDx * cosA - p.inDy * sinA;
                          nextPt.inDy = p.inDx * sinA + p.inDy * cosA;
                        }
                        if (p.outDx !== undefined && p.outDy !== undefined) {
                          nextPt.outDx = p.outDx * cosA - p.outDy * sinA;
                          nextPt.outDy = p.outDx * sinA + p.outDy * cosA;
                        }
                        return nextPt;
                      }),
                    };
                  });
                })(),
                forceSims: (page.forceSims || []).map((fs) => {
                  const movesPivot =
                    Boolean(fs.primaryStrokeId && selectedStrokeIds.includes(fs.primaryStrokeId)) ||
                    Boolean(fs.supportStrokeId && selectedStrokeIds.includes(fs.supportStrokeId)) ||
                    Boolean(fs.secondaryStrokeId && selectedStrokeIds.includes(fs.secondaryStrokeId));
                  if (movesPivot) {
                    const rx = fs.originX - tf.centerX;
                    const ry = fs.originY - tf.centerY;
                    return {
                      ...fs,
                      originX: tf.centerX + rx * cosA - ry * sinA,
                      originY: tf.centerY + rx * sinA + ry * cosA,
                    };
                  }
                  return fs;
                }),
              };
            },
            false
          );
          return;
        }

        // B1. Proportional Resize from 4 Corners (Blue #234978 dots — preserves exact aspect ratio!)
        if (tf.mode === 'scale') {
          const refBoxes = getReferenceSnapBoxes(selectedStrokeIds, effectiveImgIds, selectedLassoTextIds);
          const curBox = getSelectionCombinedBox(selectedStrokeIds, effectiveImgIds, 0, 0, selectedLassoTextIds);
          const pW = getPageLogicalWidth(activePage);
          const pH = getPageLogicalHeight(activePage);
          const isSingleImgResize =
            Boolean(selectedImageId) &&
            selImagesList.length === 1 &&
            selStrokesList.length === 0 &&
            selectedLassoTextIds.length === 0;

          const rawCurrDist = Math.max(12, distance(latestPt, { x: tf.anchorX, y: tf.anchorY }));
          let currDist = rawCurrDist;
          let scaleFactor = Math.max(0.85, Math.min(1.18, currDist / tf.initialDist));
          let cornerSnapOverride: { x: number; y: number; w: number; h: number } | null = null;

          if (curBox && Math.abs(tf.frameAngle || 0) < 0.05) {
            const candMinX = tf.anchorX + (curBox.minX - tf.anchorX) * scaleFactor;
            const candMaxX = tf.anchorX + (curBox.maxX - tf.anchorX) * scaleFactor;
            const candMinY = tf.anchorY + (curBox.minY - tf.anchorY) * scaleFactor;
            const candMaxY = tf.anchorY + (curBox.maxY - tf.anchorY) * scaleFactor;

            const CORNER_SNAP_T = isSingleImgResize ? 18 : 14;
            const EDGE_SNAP_T = isSingleImgResize ? 12 : 9;

            const sx = tf.sideSignX || 1;
            const sy = tf.sideSignY || 1;
            const targetCornerX = sx === -1 ? 0 : pW;
            const targetCornerY = sy === -1 ? 0 : pH;
            const draggedCornerX = sx === -1 ? candMinX : candMaxX;
            const draggedCornerY = sy === -1 ? candMinY : candMaxY;
            const curCornerX = sx === -1 ? curBox.minX : curBox.maxX;
            const curCornerY = sy === -1 ? curBox.minY : curBox.maxY;

            let bestScaleSnap: number | null = null;
            let bestDiff = Infinity;
            const tryScaleCandidate = (
              candVal: number,
              curVal: number,
              anchorVal: number,
              targetVal: number,
              maxAllowedDiff = 2.4
            ) => {
              const diff = Math.abs(candVal - targetVal);
              const denom = curVal - anchorVal;
              if (diff <= maxAllowedDiff && diff < bestDiff && Math.abs(denom) > 8) {
                const reqScale = (targetVal - anchorVal) / denom;
                if (reqScale >= 0.70 && reqScale <= 1.35) {
                  bestDiff = diff;
                  bestScaleSnap = reqScale;
                  return true;
                }
              }
              return false;
            };

            // 1. Magnetic Snap to the Page Corner when dragging the corner handle near (0, 0), (pW, 0), (0, pH), or (pW, pH)
            const distToPageCorner = Math.hypot(draggedCornerX - targetCornerX, draggedCornerY - targetCornerY);
            if (
              distToPageCorner <= CORNER_SNAP_T ||
              (Math.abs(draggedCornerX - targetCornerX) <= EDGE_SNAP_T &&
                Math.abs(draggedCornerY - targetCornerY) <= EDGE_SNAP_T)
            ) {
              if (isSingleImgResize) {
                const targetW = Math.max(24, Math.abs(targetCornerX - tf.anchorX));
                const targetH = Math.max(24, Math.abs(targetCornerY - tf.anchorY));
                cornerSnapOverride = {
                  x: Math.min(targetCornerX, tf.anchorX),
                  y: Math.min(targetCornerY, tf.anchorY),
                  w: targetW,
                  h: targetH,
                };
              } else {
                if (Math.abs(draggedCornerX - targetCornerX) < Math.abs(draggedCornerY - targetCornerY)) {
                  tryScaleCandidate(draggedCornerX, curCornerX, tf.anchorX, targetCornerX, EDGE_SNAP_T);
                } else {
                  tryScaleCandidate(draggedCornerY, curCornerY, tf.anchorY, targetCornerY, EDGE_SNAP_T);
                }
              }
            } else {
              // 2. Magnetic Snap to Page Edges (flush to x = 0, x = pW, y = 0, y = pH)
              let snappedEdge = false;
              if (Math.abs(draggedCornerX - targetCornerX) <= EDGE_SNAP_T) {
                snappedEdge = tryScaleCandidate(draggedCornerX, curCornerX, tf.anchorX, targetCornerX, EDGE_SNAP_T);
              }
              if (!snappedEdge && Math.abs(draggedCornerY - targetCornerY) <= EDGE_SNAP_T) {
                tryScaleCandidate(draggedCornerY, curCornerY, tf.anchorY, targetCornerY, EDGE_SNAP_T);
              }
            }

            if (bestScaleSnap !== null) {
              scaleFactor = bestScaleSnap;
              currDist = tf.initialDist * scaleFactor;
            }

            if (!cornerSnapOverride && bestScaleSnap === null && Math.abs(rawCurrDist - tf.initialDist) < 0.25) {
              return;
            }

            const finalMinX = cornerSnapOverride
              ? cornerSnapOverride.x
              : Math.min(
                  tf.anchorX + (curBox.minX - tf.anchorX) * scaleFactor,
                  tf.anchorX + (curBox.maxX - tf.anchorX) * scaleFactor
                );
            const finalMaxX = cornerSnapOverride
              ? cornerSnapOverride.x + cornerSnapOverride.w
              : Math.max(
                  tf.anchorX + (curBox.minX - tf.anchorX) * scaleFactor,
                  tf.anchorX + (curBox.maxX - tf.anchorX) * scaleFactor
                );
            const finalMinY = cornerSnapOverride
              ? cornerSnapOverride.y
              : Math.min(
                  tf.anchorY + (curBox.minY - tf.anchorY) * scaleFactor,
                  tf.anchorY + (curBox.maxY - tf.anchorY) * scaleFactor
                );
            const finalMaxY = cornerSnapOverride
              ? cornerSnapOverride.y + cornerSnapOverride.h
              : Math.max(
                  tf.anchorY + (curBox.minY - tf.anchorY) * scaleFactor,
                  tf.anchorY + (curBox.maxY - tf.anchorY) * scaleFactor
                );
            drawSmartAlignmentGuidesForBox(
              {
                minX: finalMinX,
                maxX: finalMaxX,
                minY: finalMinY,
                maxY: finalMaxY,
                cx: (finalMinX + finalMaxX) / 2,
                cy: (finalMinY + finalMaxY) / 2,
              },
              refBoxes
            );
          }

          tf.initialDist = currDist;

          if (
            selectedImageId &&
            selImagesList.length === 1 &&
            selStrokesList.length === 0 &&
            selectedLassoTextIds.length === 0
          ) {
            const fAngle = tf.frameAngle || 0;
            const cosF = Math.cos(fAngle);
            const sinF = Math.sin(fAngle);
            const sx = tf.sideSignX || 1;
            const sy = tf.sideSignY || 1;

            updateActivePage(
              (page) => ({
                ...page,
                images: page.images.map((im) => {
                  if (im.id !== selectedImageId) return im;
                  if (cornerSnapOverride) {
                    const sxRatio = cornerSnapOverride.w / Math.max(1, im.width);
                    const syRatio = cornerSnapOverride.h / Math.max(1, im.height);
                    return {
                      ...im,
                      x: cornerSnapOverride.x,
                      y: cornerSnapOverride.y,
                      width: cornerSnapOverride.w,
                      height: cornerSnapOverride.h,
                      clipPolygon: im.clipPolygon?.map((cp) => ({
                        x: cp.x * sxRatio,
                        y: cp.y * syRatio,
                      })),
                    };
                  }
                  // Clamp scaleFactor uniformly so the aspect ratio of elongated images NEVER distorts into a square!
                  const minSide = Math.max(1, Math.min(im.width, im.height));
                  const clampedScale = Math.max(24 / minSide, scaleFactor);
                  const newW = im.width * clampedScale;
                  const newH = im.height * clampedScale;
                  const dW = newW - im.width;
                  const dH = newH - im.height;
                  const oldCx = im.x + im.width / 2;
                  const oldCy = im.y + im.height / 2;
                  const nextCx = oldCx + (dW / 2) * sx * cosF + (dH / 2) * sy * -sinF;
                  const nextCy = oldCy + (dW / 2) * sx * sinF + (dH / 2) * sy * cosF;
                  return {
                    ...im,
                    x: nextCx - newW / 2,
                    y: nextCy - newH / 2,
                    width: newW,
                    height: newH,
                    clipPolygon: im.clipPolygon?.map((cp) => ({
                      x: cp.x * clampedScale,
                      y: cp.y * clampedScale,
                    })),
                  };
                }),
              }),
              false
            );
            return;
          }

          updateActivePage(
            (page) => {
              const selMathGroupIds = new Set(
                page.strokes
                  .filter(
                    (s) => selectedStrokeIds.includes(s.id) && s.groupId?.startsWith('math-graph-grp-')
                  )
                  .map((s) => s.groupId as string)
              );
              const selUserGroupIds = new Set<string>();
              for (const s of page.strokes) {
                if (
                  selectedStrokeIds.includes(s.id) &&
                  s.groupId &&
                  !s.groupId.startsWith('math-graph-grp-')
                ) {
                  selUserGroupIds.add(s.groupId);
                }
              }
              for (const im of page.images || []) {
                if (
                  effectiveImgIds.includes(im.id) &&
                  im.groupId &&
                  !im.groupId.startsWith('math-graph-grp-')
                ) {
                  selUserGroupIds.add(im.groupId);
                }
              }
              const selRxIds: string[] = selectedReactionSimIdsRef?.current || [];
              return {
                ...page,
                atomSims:
                  selRxIds.length > 0
                    ? (page.atomSims || []).map((s) => {
                        if (!selRxIds.includes(s.id)) return s;
                        const hitRc = atomOverlayHitRef?.current?.reactionCards?.find(
                          (rc: any) => rc.simId === s.id
                        );
                        const baseX = s.reactionBarX ?? hitRc?.cx ?? 400;
                        const baseY = s.reactionBarY ?? hitRc?.topY ?? 90;
                        const baseScale = s.reactionScale ?? hitRc?.scale ?? 1;
                        const nextX = tf.anchorX + (baseX - tf.anchorX) * scaleFactor;
                        const nextY = tf.anchorY + (baseY - tf.anchorY) * scaleFactor;
                        const nextScale = Math.max(0.55, Math.min(2.4, baseScale * scaleFactor));
                        const dRx = nextX - baseX;
                        const dRy = nextY - baseY;
                        return {
                          ...s,
                          reactionBarX: nextX,
                          reactionBarY: nextY,
                          reactionScale: nextScale,
                          mol3DBoxX: s.mol3DBoxX !== undefined ? s.mol3DBoxX + dRx : undefined,
                          mol3DBoxY: s.mol3DBoxY !== undefined ? s.mol3DBoxY + dRy : undefined,
                          atoms: s.atoms.map((a) => ({ ...a, x: a.x + dRx, y: a.y + dRy })),
                        };
                      })
                    : page.atomSims,
                texts:
                  selMathGroupIds.size > 0 ||
                  selUserGroupIds.size > 0 ||
                  selectedLassoTextIds.length > 0
                    ? (page.texts || []).map((t) => {
                        if (t.groupId && selMathGroupIds.has(t.groupId)) {
                          const cx = t.x + 10;
                          const cy = t.y + 8;
                          return {
                            ...t,
                            x: tf.anchorX + (cx - tf.anchorX) * scaleFactor - 10,
                            y: tf.anchorY + (cy - tf.anchorY) * scaleFactor - 8,
                          };
                        }
                        if (
                          selectedLassoTextIds.includes(t.id) ||
                          (t.groupId &&
                            !t.groupId.startsWith('math-graph-grp-') &&
                            selUserGroupIds.has(t.groupId))
                        ) {
                          const padLeft = 12;
                          const padTop = 6;
                          const nextFontSize = Math.max(
                            8,
                            Math.min(240, Number((t.fontSize * scaleFactor).toFixed(2)))
                          );
                          return {
                            ...t,
                            x: tf.anchorX + (t.x + padLeft - tf.anchorX) * scaleFactor - padLeft,
                            y: tf.anchorY + (t.y + padTop - tf.anchorY) * scaleFactor - padTop,
                            fontSize: nextFontSize,
                            boxWidth: t.boxWidth
                              ? Math.max(36, Math.round(t.boxWidth * scaleFactor) + 2)
                              : undefined,
                            boxHeight: undefined,
                          };
                        }
                        return t;
                      })
                    : page.texts,
                images: (page.images || []).map((im) => {
                  if (!effectiveImgIds.includes(im.id)) return im;
                  const minSide = Math.max(1, Math.min(im.width, im.height));
                  const clampedScale = Math.max(24 / minSide, scaleFactor);
                  return {
                    ...im,
                    x: tf.anchorX + (im.x - tf.anchorX) * clampedScale,
                    y: tf.anchorY + (im.y - tf.anchorY) * clampedScale,
                    width: im.width * clampedScale,
                    height: im.height * clampedScale,
                    clipPolygon: im.clipPolygon?.map((cp) => ({
                      x: cp.x * clampedScale,
                      y: cp.y * clampedScale,
                    })),
                  };
                }),
                strokes: (() => {
                  const effectiveScaleSet = new Set(
                    expandWholeCircuitStrokeIds(page, selectedStrokeIds)
                  );
                  const scaledStrokes = page.strokes.map((s) => {
                    if (!effectiveScaleSet.has(s.id)) return s;
                    return {
                      ...s,
                      circuitBox: s.circuitBox
                        ? {
                            cx: tf.anchorX + (s.circuitBox.cx - tf.anchorX) * scaleFactor,
                            termY: tf.anchorY + (s.circuitBox.termY - tf.anchorY) * scaleFactor,
                            pictorialW: s.circuitBox.pictorialW * scaleFactor,
                            pictorialH: s.circuitBox.pictorialH * scaleFactor,
                            schematicW: s.circuitBox.schematicW * scaleFactor,
                            schematicH: s.circuitBox.schematicH * scaleFactor,
                          }
                        : undefined,
                      points: s.points.map((p) => ({
                        ...p,
                        x: tf.anchorX + (p.x - tf.anchorX) * scaleFactor,
                        y: tf.anchorY + (p.y - tf.anchorY) * scaleFactor,
                        cx: p.cx !== undefined ? tf.anchorX + (p.cx - tf.anchorX) * scaleFactor : undefined,
                        cy: p.cy !== undefined ? tf.anchorY + (p.cy - tf.anchorY) * scaleFactor : undefined,
                        inDx: p.inDx !== undefined ? p.inDx * scaleFactor : undefined,
                        inDy: p.inDy !== undefined ? p.inDy * scaleFactor : undefined,
                        outDx: p.outDx !== undefined ? p.outDx * scaleFactor : undefined,
                        outDy: p.outDy !== undefined ? p.outDy * scaleFactor : undefined,
                      })),
                    };
                  });
                  return repairCircuitMeterStrokes(scaledStrokes).strokes;
                })(),
                forceSims: (page.forceSims || []).map((fs) => {
                  const movesPivot =
                    Boolean(fs.primaryStrokeId && selectedStrokeIds.includes(fs.primaryStrokeId)) ||
                    Boolean(fs.supportStrokeId && selectedStrokeIds.includes(fs.supportStrokeId)) ||
                    Boolean(fs.secondaryStrokeId && selectedStrokeIds.includes(fs.secondaryStrokeId));
                  if (movesPivot) {
                    return {
                      ...fs,
                      originX: tf.anchorX + (fs.originX - tf.anchorX) * scaleFactor,
                      originY: tf.anchorY + (fs.originY - tf.anchorY) * scaleFactor,
                      rodLengthPx: fs.rodLengthPx ? Math.round(fs.rodLengthPx * scaleFactor) : fs.rodLengthPx,
                    };
                  }
                  return fs;
                }),
              };
            },
            false
          );
          return;
        }

        // B1b. Side-Edge Crop for Selected Image (drag any of the 4 Side Crop Bars inward!)
        if (tf.mode === 'crop-side' && tf.cropEdge) {
          const targetId = tf.targetImageId || selectedImageId;
          const imgObj = targetId ? activePage.images.find((im) => im.id === targetId) : undefined;
          if (imgObj) {
            const fAngle = tf.frameAngle || 0;
            const cosF = Math.cos(fAngle);
            const sinF = Math.sin(fAngle);
            const dx = latestPt.x - tf.centerX;
            const dy = latestPt.y - tf.centerY;
            const localX = dx * cosF + dy * sinF;
            const localY = -dx * sinF + dy * cosF;
            const halfW = imgObj.width / 2;
            const halfH = imgObj.height / 2;
            let inset = 0;
            if (tf.cropEdge === 'left') {
              inset = Math.max(0, Math.min(imgObj.width - 24, localX - -halfW));
            } else if (tf.cropEdge === 'right') {
              inset = Math.max(0, Math.min(imgObj.width - 24, halfW - localX));
            } else if (tf.cropEdge === 'top') {
              inset = Math.max(0, Math.min(imgObj.height - 24, localY - -halfH));
            } else if (tf.cropEdge === 'bottom') {
              inset = Math.max(0, Math.min(imgObj.height - 24, halfH - localY));
            }
            tf.cropInsetPx = inset;
            renderStaticSceneRef.current();
          }
          return;
        }

        // B2. Aspect-Ratio Stretch (Widen/Narrow or Taller/Shorter) from 4 Mid-Side Handles (Orange #f97316 dots!)
        //     Includes 1:1 Magnetic Pull & Lock when stretching an Ellipse -> Circle (◯ Κύκλος) or Rectangle -> Square (□ Τετράγωνο)!
        if (tf.mode === 'scale-x' || tf.mode === 'scale-y') {
          const fAngle = tf.frameAngle || 0;
          const cosF = Math.cos(fAngle);
          const sinF = Math.sin(fAngle);
          const refBoxes = getReferenceSnapBoxes(selectedStrokeIds, effectiveImgIds, selectedLassoTextIds);
          const curBox = getSelectionCombinedBox(selectedStrokeIds, effectiveImgIds, 0, 0, selectedLassoTextIds);

          const selB = getSelectionBounds();
          const curW = tf.curWidth ?? (selB ? selB.hw * 2 : 0);
          const curH = tf.curHeight ?? (selB ? selB.hh * 2 : 0);

          const rawRx = latestPt.x - tf.anchorX;
          const rawRy = latestPt.y - tf.anchorY;
          const rawSpan =
            tf.mode === 'scale-x'
              ? Math.max(16, Math.abs(rawRx * cosF + rawRy * sinF))
              : Math.max(16, Math.abs(-rawRx * sinF + rawRy * cosF));

          const canSnap1to1Shape =
            selStrokesList.length === 1 &&
            selImagesList.length === 0 &&
            selStrokesList[0].isShape &&
            ((selStrokesList[0].shapeType === 'ellipse' ||
              selStrokesList[0].shapeType === 'circle') ||
              ((selStrokesList[0].shapeType === 'rectangle' ||
                selStrokesList[0].shapeType === 'title-box' ||
                selStrokesList[0].shapeType === 'parallelogram' ||
                selStrokesList[0].shapeType === 'trapezoid' ||
                selStrokesList[0].shapeType === 'cuboid' ||
                selStrokesList[0].shapeType === 'cylinder' ||
                selStrokesList[0].shapeType === 'sphere' ||
                selStrokesList[0].shapeType === 'pyramid' ||
                (selStrokesList[0].shapeType === 'line' &&
                  selStrokesList[0].points.length === 5 &&
                  selStrokesList[0].points[0]?.twist === 999)) &&
                !selStrokesList[0].points.some(
                  (p) =>
                    Boolean(p.smooth) ||
                    p.inDx !== undefined ||
                    p.inDy !== undefined ||
                    p.outDx !== undefined ||
                    p.outDy !== undefined ||
                    p.cx !== undefined ||
                    p.cy !== undefined
                )));

          const curDim = tf.mode === 'scale-x' ? curW : curH;
          const targetDim = tf.mode === 'scale-x' ? curH : curW;
          const candDim = curDim * (rawSpan / Math.max(1, tf.initialDist));
          const snapTol1to1 =
            targetDim < 80
              ? Math.max(8, targetDim * 0.16)
              : Math.max(14, Math.min(28, targetDim * 0.11));
          const isSnapped1to1 =
            canSnap1to1Shape &&
            curW >= 8 &&
            curH >= 8 &&
            Math.abs(candDim - targetDim) <= snapTol1to1;

          let scaleFactor: number;

          if (isSnapped1to1) {
            scaleFactor = targetDim / Math.max(1, curDim);
            tf.initialDist = Math.max(8, tf.initialDist * scaleFactor);
            if (tf.mode === 'scale-x') {
              tf.curWidth = targetDim;
              tf.curHeight = curH;
            } else {
              tf.curWidth = curW;
              tf.curHeight = targetDim;
            }

            const sx = tf.sideSignX || 0;
            const sy = tf.sideSignY || 0;
            const snapCx =
              tf.mode === 'scale-x'
                ? tf.anchorX + sx * (targetDim / 2) * cosF
                : tf.anchorX - sy * (targetDim / 2) * sinF;
            const snapCy =
              tf.mode === 'scale-x'
                ? tf.anchorY + sx * (targetDim / 2) * sinF
                : tf.anchorY + sy * (targetDim / 2) * cosF;

            const isCircleLike =
              selStrokesList.length > 0 &&
              selStrokesList.every(
                (s) =>
                  s.shapeType === 'ellipse' ||
                  s.shapeType === 'circle' ||
                  s.shapeType === 'sphere' ||
                  s.shapeType === 'cylinder'
              );
            drawOneToOneSnapOverlay(
              snapCx,
              snapCy,
              targetDim / 2,
              fAngle,
              isCircleLike ? 'circle' : 'square'
            );
          } else {
            const rx = latestPt.x - tf.anchorX;
            const ry = latestPt.y - tf.anchorY;
            const rawCurrSpan =
              tf.mode === 'scale-x'
                ? Math.max(16, Math.abs(rx * cosF + ry * sinF))
                : Math.max(16, Math.abs(-rx * sinF + ry * cosF));
            const rawDeltaSpan = rawCurrSpan - tf.initialDist;
            // Fine-step precision damping (0.58x for small movements < 3.5px) so orange handles allow ultra-fine height/width matching!
            const fineGain = Math.abs(rawDeltaSpan) < 3.5 ? 0.58 : 0.85;
            const dampedSpan = Math.max(12, tf.initialDist + rawDeltaSpan * fineGain);
            scaleFactor = Math.max(0.85, Math.min(1.18, dampedSpan / Math.max(1, tf.initialDist)));

            // Snap the ACTUAL visual shape edge (curBox.minX/maxX or curBox.minY/maxY — NOT the +10px padded orange handle!)
            // with a gentle 2.2px snap tolerance so peaks/troughs land 100% flush on dashed guide lines,
            // and magnetic snapping flush to page edges (x = 0, x = pW, y = 0, y = pH)!
            if (curBox && Math.abs(fAngle) < 0.05) {
              const pW = getPageLogicalWidth(activePage);
              const pH = getPageLogicalHeight(activePage);
              const PAGE_EDGE_SNAP = selImagesList.length > 0 ? 20 : 12;
              const SNAP_T = 2.2;
              if (tf.mode === 'scale-x') {
                const candMinX = tf.anchorX + (curBox.minX - tf.anchorX) * scaleFactor;
                const candMaxX = tf.anchorX + (curBox.maxX - tf.anchorX) * scaleFactor;
                const candCx = (candMinX + candMaxX) / 2;
                let bestDiffX = SNAP_T;
                let snappedScaleX: number | null = null;
                const trySnapX = (candVal: number, curVal: number, targetVal: number, maxDiff = SNAP_T) => {
                  const diff = Math.abs(candVal - targetVal);
                  const denom = curVal - tf.anchorX;
                  if (diff <= maxDiff && Math.abs(denom) > 8) {
                    const reqScale = (targetVal - tf.anchorX) / denom;
                    if (reqScale >= 0.70 && reqScale <= 1.35) {
                      bestDiffX = diff;
                      snappedScaleX = reqScale;
                      return true;
                    }
                  }
                  return false;
                };

                // Check page edges first
                if (tf.sideSignX === -1 && Math.abs(candMinX - 0) <= PAGE_EDGE_SNAP) {
                  trySnapX(candMinX, curBox.minX, 0, PAGE_EDGE_SNAP);
                } else if (tf.sideSignX === 1 && Math.abs(candMaxX - pW) <= PAGE_EDGE_SNAP) {
                  trySnapX(candMaxX, curBox.maxX, pW, PAGE_EDGE_SNAP);
                }

                if (snappedScaleX === null && refBoxes.length > 0) {
                  for (const ref of refBoxes) {
                    for (const refX of [ref.minX, ref.maxX]) {
                      trySnapX(candMinX, curBox.minX, refX);
                      trySnapX(candMaxX, curBox.maxX, refX);
                    }
                    trySnapX(candCx, curBox.cx, ref.cx);
                  }
                }
                if (snappedScaleX !== null) {
                  scaleFactor = snappedScaleX;
                }
              } else {
                const candMinY = tf.anchorY + (curBox.minY - tf.anchorY) * scaleFactor;
                const candMaxY = tf.anchorY + (curBox.maxY - tf.anchorY) * scaleFactor;
                const candCy = (candMinY + candMaxY) / 2;
                let bestDiffY = SNAP_T;
                let snappedScaleY: number | null = null;
                const trySnapY = (candVal: number, curVal: number, targetVal: number, maxDiff = SNAP_T) => {
                  const diff = Math.abs(candVal - targetVal);
                  const denom = curVal - tf.anchorY;
                  if (diff <= maxDiff && Math.abs(denom) > 8) {
                    const reqScale = (targetVal - tf.anchorY) / denom;
                    if (reqScale >= 0.70 && reqScale <= 1.35) {
                      bestDiffY = diff;
                      snappedScaleY = reqScale;
                      return true;
                    }
                  }
                  return false;
                };

                // Check page edges first
                if (tf.sideSignY === -1 && Math.abs(candMinY - 0) <= PAGE_EDGE_SNAP) {
                  trySnapY(candMinY, curBox.minY, 0, PAGE_EDGE_SNAP);
                } else if (tf.sideSignY === 1 && Math.abs(candMaxY - pH) <= PAGE_EDGE_SNAP) {
                  trySnapY(candMaxY, curBox.maxY, pH, PAGE_EDGE_SNAP);
                }

                if (snappedScaleY === null && refBoxes.length > 0) {
                  for (const ref of refBoxes) {
                    for (const refY of [ref.minY, ref.maxY]) {
                      trySnapY(candMinY, curBox.minY, refY);
                      trySnapY(candMaxY, curBox.maxY, refY);
                    }
                    trySnapY(candCy, curBox.cy, ref.cy);
                  }
                }
                if (snappedScaleY !== null) {
                  scaleFactor = snappedScaleY;
                }
              }
            }

            tf.initialDist = Math.max(8, tf.initialDist * scaleFactor);
            if (tf.mode === 'scale-x') {
              tf.curWidth = curW * scaleFactor;
              tf.curHeight = curH;
            } else {
              tf.curWidth = curW;
              tf.curHeight = curH * scaleFactor;
            }

            if (curBox && Math.abs(fAngle) < 0.05) {
              const finalMinX =
                tf.mode === 'scale-x'
                  ? Math.min(
                      tf.anchorX + (curBox.minX - tf.anchorX) * scaleFactor,
                      tf.anchorX + (curBox.maxX - tf.anchorX) * scaleFactor
                    )
                  : curBox.minX;
              const finalMaxX =
                tf.mode === 'scale-x'
                  ? Math.max(
                      tf.anchorX + (curBox.minX - tf.anchorX) * scaleFactor,
                      tf.anchorX + (curBox.maxX - tf.anchorX) * scaleFactor
                    )
                  : curBox.maxX;
              const finalMinY =
                tf.mode === 'scale-y'
                  ? Math.min(
                      tf.anchorY + (curBox.minY - tf.anchorY) * scaleFactor,
                      tf.anchorY + (curBox.maxY - tf.anchorY) * scaleFactor
                    )
                  : curBox.minY;
              const finalMaxY =
                tf.mode === 'scale-y'
                  ? Math.max(
                      tf.anchorY + (curBox.minY - tf.anchorY) * scaleFactor,
                      tf.anchorY + (curBox.maxY - tf.anchorY) * scaleFactor
                    )
                  : curBox.maxY;
              drawSmartAlignmentGuidesForBox(
                {
                  minX: finalMinX,
                  maxX: finalMaxX,
                  minY: finalMinY,
                  maxY: finalMaxY,
                  cx: (finalMinX + finalMaxX) / 2,
                  cy: (finalMinY + finalMaxY) / 2,
                },
                refBoxes
              );
            } else {
              clearActiveOverlay();
            }
          }

          if (selectedImageId && selImagesList.length === 1 && selStrokesList.length === 0) {
            const sx = tf.sideSignX || 0;
            const sy = tf.sideSignY || 0;
            updateActivePage(
              (page) => ({
                ...page,
                images: page.images.map((im) => {
                  if (im.id !== selectedImageId) return im;
                  if (tf.mode === 'scale-x') {
                    const newW = Math.max(24, im.width * scaleFactor);
                    const actualScaleX = newW / Math.max(1, im.width);
                    const dW = newW - im.width;
                    const oldCx = im.x + im.width / 2;
                    const oldCy = im.y + im.height / 2;
                    const nextCx = oldCx + (dW / 2) * sx * cosF;
                    const nextCy = oldCy + (dW / 2) * sx * sinF;
                    return {
                      ...im,
                      x: nextCx - newW / 2,
                      y: nextCy - im.height / 2,
                      width: newW,
                      clipPolygon: im.clipPolygon?.map((cp) => ({
                        x: cp.x * actualScaleX,
                        y: cp.y,
                      })),
                    };
                  } else {
                    const newH = Math.max(24, im.height * scaleFactor);
                    const actualScaleY = newH / Math.max(1, im.height);
                    const dH = newH - im.height;
                    const oldCx = im.x + im.width / 2;
                    const oldCy = im.y + im.height / 2;
                    const nextCx = oldCx + (dH / 2) * sy * -sinF;
                    const nextCy = oldCy + (dH / 2) * sy * cosF;
                    return {
                      ...im,
                      x: nextCx - im.width / 2,
                      y: nextCy - newH / 2,
                      height: newH,
                      clipPolygon: im.clipPolygon?.map((cp) => ({
                        x: cp.x,
                        y: cp.y * actualScaleY,
                      })),
                    };
                  }
                }),
              }),
              false
            );
            return;
          }

          // Stretch selected Shapes / Strokes / Images / Groups along local X ('scale-x') or local Y ('scale-y') axis!
          // For multi-component circuits, preserve 1:1 component aspect ratio & wire connections uniformly when dragging any side handle!
          const expandedSideStretchIds = expandWholeCircuitStrokeIds(activePage, selectedStrokeIds);
          const expandedSideStretchSet = new Set(expandedSideStretchIds);
          const isWholeCircuitSideStretch =
            effectiveImgIds.length === 0 &&
            getCircuitComponentsWithTerminals(
              activePage.strokes.filter((s) => expandedSideStretchSet.has(s.id))
            ).length >= 2;
          if (isWholeCircuitSideStretch) {
            tf.curWidth = curW * scaleFactor;
            tf.curHeight = curH * scaleFactor;
          }
          const stretchPoint = (px: number, py: number) => {
            const dx = px - tf.anchorX;
            const dy = py - tf.anchorY;
            const lx =
              (dx * cosF + dy * sinF) *
              (isWholeCircuitSideStretch || tf.mode === 'scale-x' ? scaleFactor : 1);
            const ly =
              (-dx * sinF + dy * cosF) *
              (isWholeCircuitSideStretch || tf.mode === 'scale-y' ? scaleFactor : 1);
            return {
              x: tf.anchorX + lx * cosF - ly * sinF,
              y: tf.anchorY + lx * sinF + ly * cosF,
            };
          };

          updateActivePage(
            (page) => {
              const selMathGroupIds = new Set(
                page.strokes
                  .filter(
                    (s) =>
                      expandedSideStretchSet.has(s.id) && s.groupId?.startsWith('math-graph-grp-')
                  )
                  .map((s) => s.groupId as string)
              );
              const stretchedStrokes = page.strokes.map((s) => {
                  if (!expandedSideStretchSet.has(s.id)) return s;
                  // Keep the lightbulb icon on 'idea-bulb-box' at exact 1:1 aspect ratio & fixed size during horizontal ('scale-x') stretch!
                  if (
                    tf.mode === 'scale-x' &&
                    !isWholeCircuitSideStretch &&
                    s.id.startsWith('stk-banner-idea-bulb-box-') &&
                    s.shapeType !== 'banner-body' &&
                    s.groupId
                  ) {
                    const companionBox = page.strokes.find(
                      (bs) =>
                        bs.groupId === s.groupId &&
                        bs.id.startsWith('stk-banner-idea-bulb-box-') &&
                        bs.shapeType === 'banner-body' &&
                        expandedSideStretchSet.has(bs.id) &&
                        bs.points.length >= 2
                    );
                    if (companionBox) {
                      // Measure how much the right edge of the idea box moves along local X
                      let oldMaxLx = -Infinity;
                      for (const bp of companionBox.points) {
                        const lx = (bp.x - tf.anchorX) * cosF + (bp.y - tf.anchorY) * sinF;
                        if (lx > oldMaxLx) oldMaxLx = lx;
                      }
                      const newMaxLx = oldMaxLx * scaleFactor;
                      const deltaLx = newMaxLx - oldMaxLx;
                      const shiftX = deltaLx * cosF;
                      const shiftY = deltaLx * sinF;
                      return {
                        ...s,
                        points: s.points.map((p) => ({
                          ...p,
                          x: p.x + shiftX,
                          y: p.y + shiftY,
                          ...(p.cx !== undefined && p.cy !== undefined
                            ? { cx: p.cx + shiftX, cy: p.cy + shiftY }
                            : {}),
                        })),
                      };
                    }
                  }
                  // Keep inclined-plane block a true 90° rectangle sitting flush on the stretched slope when grouped
                  if (s.shapeType === 'incline-block' && s.groupId) {
                    const companionWedge = page.strokes.find(
                      (ws) =>
                        ws.groupId === s.groupId &&
                        ws.shapeType === 'incline-wedge' &&
                        expandedSideStretchSet.has(ws.id) &&
                        ws.points.length >= 3
                    );
                    if (companionWedge) {
                      const pSlopeStart = stretchPoint(
                        companionWedge.points[0].x,
                        companionWedge.points[0].y
                      );
                      const pBaseCorner = stretchPoint(
                        companionWedge.points[1].x,
                        companionWedge.points[1].y
                      );
                      const pSlopePeak = stretchPoint(
                        companionWedge.points[2].x,
                        companionWedge.points[2].y
                      );
                      return {
                        ...s,
                        points: computeInclinedPlaneBlockPoints(
                          pSlopeStart,
                          pBaseCorner,
                          pSlopePeak
                        ),
                      };
                    }
                  }
                  const nextShapeType =
                    selectedStrokeIds.length === 1 &&
                    (s.shapeType === 'ellipse' || s.shapeType === 'circle')
                      ? isSnapped1to1
                        ? 'circle'
                        : 'ellipse'
                      : s.shapeType;
                  // Keep vector math labels (`-m-`, `-s-` inside `math-graph-grp-...`) un-squished during 1D aspect-ratio stretch
                  if (
                    s.groupId?.startsWith('math-graph-grp-') &&
                    (/-[ms]-\d+$/.test(s.id) || s.id.includes('-lblx') || s.id.includes('-lbly'))
                  ) {
                    const prefix = /-[ms]-\d+$/.test(s.id)
                      ? s.id.replace(/-[ms]-\d+$/, '')
                      : s.id.replace(/\d+$/, '');
                    const sibs = page.strokes.filter(
                      (st) => st.groupId === s.groupId && st.id.startsWith(prefix)
                    );
                    let lMinX = Infinity,
                      lMaxX = -Infinity,
                      lMinY = Infinity,
                      lMaxY = -Infinity;
                    for (const sb of sibs) {
                      for (const pt of sb.points) {
                        if (pt.x < lMinX) lMinX = pt.x;
                        if (pt.x > lMaxX) lMaxX = pt.x;
                        if (pt.y < lMinY) lMinY = pt.y;
                        if (pt.y > lMaxY) lMaxY = pt.y;
                      }
                    }
                    if (Number.isFinite(lMinX)) {
                      const lCx = (lMinX + lMaxX) / 2;
                      const lCy = (lMinY + lMaxY) / 2;
                      const sCenter = stretchPoint(lCx, lCy);
                      const tDx = sCenter.x - lCx;
                      const tDy = sCenter.y - lCy;
                      return {
                        ...s,
                        points: s.points.map((p) => ({
                          ...p,
                          x: p.x + tDx,
                          y: p.y + tDy,
                        })),
                      };
                    }
                  }
                  const nextCircuitBox = s.circuitBox
                    ? (() => {
                        const cPt = stretchPoint(s.circuitBox.cx, s.circuitBox.termY);
                        const sxF =
                          isWholeCircuitSideStretch || tf.mode === 'scale-x' ? scaleFactor : 1;
                        const syF =
                          isWholeCircuitSideStretch || tf.mode === 'scale-y' ? scaleFactor : 1;
                        return {
                          cx: cPt.x,
                          termY: cPt.y,
                          pictorialW: s.circuitBox.pictorialW * sxF,
                          pictorialH: s.circuitBox.pictorialH * syF,
                          schematicW: s.circuitBox.schematicW * sxF,
                          schematicH: s.circuitBox.schematicH * syF,
                        };
                      })()
                    : undefined;
                  return {
                    ...s,
                    shapeType: nextShapeType,
                    circuitBox: nextCircuitBox,
                    points: s.points.map((p) => {
                      const sp = stretchPoint(p.x, p.y);
                      const nextPt: BezierPoint = {
                        ...p,
                        x: sp.x,
                        y: sp.y,
                      };
                      if (p.cx !== undefined && p.cy !== undefined) {
                        const sc = stretchPoint(p.cx, p.cy);
                        nextPt.cx = sc.x;
                        nextPt.cy = sc.y;
                      }
                      if (p.inDx !== undefined && p.inDy !== undefined) {
                        const sinPt = stretchPoint(p.x + p.inDx, p.y + p.inDy);
                        nextPt.inDx = sinPt.x - sp.x;
                        nextPt.inDy = sinPt.y - sp.y;
                      }
                      if (p.outDx !== undefined && p.outDy !== undefined) {
                        const soutPt = stretchPoint(p.x + p.outDx, p.y + p.outDy);
                        nextPt.outDx = soutPt.x - sp.x;
                        nextPt.outDy = soutPt.y - sp.y;
                      }
                      return nextPt;
                    }),
                  };
                });
              const rawAdaptedStrokes =
                !isWholeCircuitSideStretch &&
                (tf.mode === 'scale-x' || tf.mode === 'scale-y') &&
                expandedSideStretchIds.length > 0 &&
                effectiveImgIds.length === 0
                  ? adaptCircuitWiresOnScaleTransform(
                      page.strokes,
                      stretchedStrokes,
                      expandedSideStretchSet,
                      tf.mode
                    )
                  : stretchedStrokes;
              const adaptedStrokes = repairCircuitMeterStrokes(rawAdaptedStrokes).strokes;
              const selRxIds: string[] = selectedReactionSimIdsRef?.current || [];
              return {
                ...page,
                atomSims:
                  selRxIds.length > 0
                    ? (page.atomSims || []).map((s) => {
                        if (!selRxIds.includes(s.id)) return s;
                        const hitRc = atomOverlayHitRef?.current?.reactionCards?.find(
                          (rc: any) => rc.simId === s.id
                        );
                        const baseX = s.reactionBarX ?? hitRc?.cx ?? 400;
                        const baseY = s.reactionBarY ?? hitRc?.topY ?? 90;
                        const baseScale = s.reactionScale ?? hitRc?.scale ?? 1;
                        const nextX = tf.anchorX + (baseX - tf.anchorX) * scaleFactor;
                        const nextY = tf.anchorY + (baseY - tf.anchorY) * scaleFactor;
                        const nextScale = Math.max(0.55, Math.min(2.4, baseScale * scaleFactor));
                        const dRx = nextX - baseX;
                        const dRy = nextY - baseY;
                        return {
                          ...s,
                          reactionBarX: nextX,
                          reactionBarY: nextY,
                          reactionScale: nextScale,
                          mol3DBoxX: s.mol3DBoxX !== undefined ? s.mol3DBoxX + dRx : undefined,
                          mol3DBoxY: s.mol3DBoxY !== undefined ? s.mol3DBoxY + dRy : undefined,
                          atoms: s.atoms.map((a) => ({ ...a, x: a.x + dRx, y: a.y + dRy })),
                        };
                      })
                    : page.atomSims,
                texts:
                  selMathGroupIds.size > 0
                    ? (page.texts || []).map((t) => {
                        if (!t.groupId || !selMathGroupIds.has(t.groupId)) return t;
                        const sp = stretchPoint(t.x + 10, t.y + 8);
                        return { ...t, x: sp.x - 10, y: sp.y - 8 };
                      })
                    : page.texts,
                images: (page.images || []).map((im) => {
                  if (!effectiveImgIds.includes(im.id)) return im;
                  const p0 = stretchPoint(im.x, im.y);
                  const p1 = stretchPoint(im.x + im.width, im.y + im.height);
                  const newX = Math.min(p0.x, p1.x);
                  const newY = Math.min(p0.y, p1.y);
                  const newW = Math.max(24, Math.abs(p1.x - p0.x));
                  const newH = Math.max(24, Math.abs(p1.y - p0.y));
                  const sxRatio = newW / Math.max(1, im.width);
                  const syRatio = newH / Math.max(1, im.height);
                  return {
                    ...im,
                    x: newX,
                    y: newY,
                    width: newW,
                    height: newH,
                    clipPolygon: im.clipPolygon?.map((cp) => ({
                      x: cp.x * sxRatio,
                      y: cp.y * syRatio,
                    })),
                  };
                }),
                strokes: adaptedStrokes,
              };
            },
            false
          );
          return;
        }

        // C. Move selection (moves ALL selected images AND ALL selected strokes simultaneously + Illustrator Magnetic Smart Alignment!)
        const targetImgIdList =
          tf.targetImageIds && tf.targetImageIds.length > 0
            ? tf.targetImageIds
            : tf.targetImageId
            ? [tf.targetImageId]
            : effectiveImgIds;
        const targetStrokeIdList =
          tf.targetStrokeIds && tf.targetStrokeIds.length > 0 ? tf.targetStrokeIds : selectedStrokeIds;

        const stepMoveDist = Math.hypot(latestPt.x - tf.startX, latestPt.y - tf.startY);
        const moveFineGain = stepMoveDist < 2.8 ? 0.65 : 1.0;
        const rawDx = (latestPt.x - tf.startX) * moveFineGain;
        const rawDy = (latestPt.y - tf.startY) * moveFineGain;
        const movingGroupIds = new Set<string>();
        for (const sid of targetStrokeIdList) {
          const st = activePage.strokes.find((s) => s.id === sid);
          if (st?.groupId) movingGroupIds.add(st.groupId);
        }
        for (const iid of targetImgIdList) {
          const im = (activePage.images || []).find((m) => m.id === iid);
          if (im?.groupId) movingGroupIds.add(im.groupId);
        }
        const excludedTxtIdsForMove = Array.from(
          new Set([
            ...selectedLassoTextIds,
            ...(activePage.texts || [])
              .filter((t) => t.groupId && movingGroupIds.has(t.groupId))
              .map((t) => t.id),
          ])
        );
        const refBoxes = getReferenceSnapBoxes(targetStrokeIdList, targetImgIdList, excludedTxtIdsForMove);
        const curBox = getSelectionCombinedBox(
          targetStrokeIdList,
          targetImgIdList,
          0,
          0,
          selectedLassoTextIds
        );

        let snapDx = 0;
        let snapDy = 0;

        // ======================================================================
        // FAST GREEN PHYSICS MAGNET (0.48s = Half Weld Time!) for Springs:
        // 1) Spring -> Ceiling / Floor / Wall / Inclined Plane Support Line
        // 2) Mass Body <-> Free End of Spring (creates Equilibrium Clone next to l₀)
        // ======================================================================
        let matchedPhysicsMagnet: {
          kind:
            | 'spring-to-support'
            | 'mass-to-spring'
            | 'weight-to-weight'
            | 'pointer-to-spring'
            | 'vector-to-vector'
            | 'rod-to-support'
            | 'bob-to-rod'
            | 'block-to-incline';
          springStrokeId: string;
          supportStrokeId?: string;
          fixedEnd?: 'start' | 'end';
          massStrokeId?: string;
          parentWeightId?: string;
          childWeightId?: string;
          pointerStrokeId?: string;
          targetX: number;
          targetY: number;
          snapDx: number;
          snapDy: number;
          dist: number;
        } | null = null;

        if (targetImgIdList.length === 0 && targetStrokeIdList.length === 1) {
          const draggedSt = activePage.strokes.find((s) => s.id === targetStrokeIdList[0]);
          const hiddenOrLockedLayerIds = new Set(
            activePage.layers.filter((l) => !l.visible || l.locked).map((l) => l.id)
          );
          const massShapeTypes = SPRING_MASS_SHAPE_TYPES;

          // Spring-to-Ceiling/Floor/Wall Support Magnet (ONLY transverse/perpendicular walls/ceilings <= 14px!)
          if (draggedSt && draggedSt.shapeType === 'spring') {
            const spInfo = getSpringTerminalsAndWidthVec(draggedSt);
            const movedStart = { x: spInfo.startTerm.x + rawDx, y: spInfo.startTerm.y + rawDy };
            const movedEnd = { x: spInfo.endTerm.x + rawDx, y: spInfo.endTerm.y + rawDy };
            const excludeIds = new Set<string>([draggedSt.id]);
            for (const other of activePage.strokes) {
              if (
                hiddenOrLockedLayerIds.has(other.layerId) ||
                other.attachedToSpringId === draggedSt.id ||
                !other.isShape
              ) {
                excludeIds.add(other.id);
              }
            }
            const supHit = findBestPerpendicularSupportForSpring(
              movedStart,
              movedEnd,
              activePage.strokes,
              excludeIds,
              14
            );
            if (supHit) {
              const term = supHit.fixedEnd === 'start' ? movedStart : movedEnd;
              matchedPhysicsMagnet = {
                kind: 'spring-to-support',
                springStrokeId: draggedSt.id,
                supportStrokeId: supHit.supportStrokeId,
                fixedEnd: supHit.fixedEnd,
                targetX: supHit.attachPt.x,
                targetY: supHit.attachPt.y,
                snapDx: supHit.attachPt.x - term.x,
                snapDy: supHit.attachPt.y - term.y,
                dist: supHit.dist,
              };
            }
          }

          // STRICT EXPLICIT SIMULATIONS ONLY:
          // Never auto-create a Pendulum, Incline, Force Synthesis, or new Spring Sim while dragging static shapes!
          // Only allow hanging/detaching extra weights or ruler pointer on an ALREADY registered SpringSimConfig
          // (or attaching a mass to an unloaded spring while Sim -> Springs tab is open).
          if (
            draggedSt &&
            draggedSt.isShape &&
            massShapeTypes.includes(draggedSt.shapeType || '') &&
            !draggedSt.attachedToWeightId &&
            !getValidSpringSims(activePage).some((sm: any) => sm.massStrokeId === draggedSt.id)
          ) {
            const mb = getStrokeBounds(draggedSt);
            const mW = Math.max(16, mb.maxX - mb.minX);
            const mH = Math.max(16, mb.maxY - mb.minY);
            const candCx = (mb.minX + mb.maxX) / 2 + rawDx;
            const candCy = (mb.minY + mb.maxY) / 2 + rawDy;
            const hookOverlap = draggedSt.shapeType === 'hooked-weight' ? -4 : 0;
            const draggedDescendants = new Set(getWeightChainIds(activePage, draggedSt.id));
            const wasUnhookedInThisDrag = unhookingDragStrokeIdsRef.current.has(draggedSt.id);
            const hookSnapRadius = wasUnhookedInThisDrag ? 48 : 72;
            const hookeHomeSpringId =
              isLivePdfMode && isHookeMultiSpringPage(activePage)
                ? getWeightHomeSpringId(activePage.id, draggedSt.id)
                : null;

            for (const other of activePage.strokes) {
              if (
                other.id === draggedSt.id ||
                hiddenOrLockedLayerIds.has(other.layerId)
              ) {
                continue;
              }
              if (other.shapeType === 'spring') {
                if (hookeHomeSpringId && other.id !== hookeHomeSpringId) {
                  continue;
                }
                const validSims = getValidSpringSims(activePage);
                const existingSimOnSp = validSims.find(
                  (sm: any) => sm.eqSpringStrokeId === other.id
                );
                if (!existingSimOnSp) {
                  // Auto-snap mass onto unloaded spring when Sim -> Springs tab is open OR in Live PDF Student View
                  if (
                    !((showSimulationPanel && simActiveCategory === 'springs') || Boolean(isLivePdfMode)) ||
                    validSims.some((sm: any) => sm.naturalSpringStrokeId === other.id)
                  ) {
                    continue;
                  }
                  const spInfo = getSpringTerminalsAndWidthVec(other);
                  const excludeForSupport = new Set<string>([other.id, draggedSt.id]);
                  for (const stItem of activePage.strokes) {
                    if (hiddenOrLockedLayerIds.has(stItem.layerId)) {
                      excludeForSupport.add(stItem.id);
                    }
                  }
                  const { fixedEnd } = resolveFixedEndForMassAttachment(
                    other,
                    spInfo,
                    { x: candCx, y: candCy },
                    activePage.strokes,
                    excludeForSupport
                  );
                  const fixedPt = fixedEnd === 'start' ? spInfo.startTerm : spInfo.endTerm;
                  const freePt = fixedEnd === 'start' ? spInfo.endTerm : spInfo.startTerm;
                  const ux = (freePt.x - fixedPt.x) / spInfo.length;
                  const uy = (freePt.y - fixedPt.y) / spInfo.length;
                  const halfSpan = (w: number, h: number) =>
                    Math.abs(ux) * (w / 2) + Math.abs(uy) * (h / 2);
                  const candHalf = halfSpan(mW, mH);
                  const candAttachX = candCx - ux * candHalf;
                  const candAttachY = candCy - uy * candHalf;
                  const floorGap =
                    uy < -0.45 ? 2 : draggedSt.shapeType === 'hooked-weight' ? -2 : 0;
                  const dFree = Math.hypot(candAttachX - freePt.x, candAttachY - freePt.y);
                  if (dFree <= hookSnapRadius && (!matchedPhysicsMagnet || dFree < matchedPhysicsMagnet.dist)) {
                    matchedPhysicsMagnet = {
                      kind: 'mass-to-spring',
                      springStrokeId: other.id,
                      massStrokeId: draggedSt.id,
                      fixedEnd,
                      targetX: freePt.x,
                      targetY: freePt.y,
                      snapDx: freePt.x + ux * floorGap - candAttachX,
                      snapDy: freePt.y + uy * floorGap - candAttachY,
                      dist: dFree,
                    };
                  }
                  continue;
                }
                const spInfo = getSpringTerminalsAndWidthVec(other);
                const fixedPt =
                  existingSimOnSp.fixedEnd === 'start' ? spInfo.startTerm : spInfo.endTerm;
                const freePt =
                  existingSimOnSp.fixedEnd === 'start' ? spInfo.endTerm : spInfo.startTerm;
                const ux = (freePt.x - fixedPt.x) / spInfo.length;
                const uy = (freePt.y - fixedPt.y) / spInfo.length;
                const halfSpan = (w: number, h: number) =>
                  Math.abs(ux) * (w / 2) + Math.abs(uy) * (h / 2);
                const existingChain = getWeightChainIds(activePage, existingSimOnSp.massStrokeId);
                if (existingChain.length > 0 && !existingChain.includes(draggedSt.id)) {
                  const tailId = existingChain[existingChain.length - 1];
                  const tailSt = activePage.strokes.find((s) => s.id === tailId);
                  if (tailSt) {
                    const tb = getStrokeBounds(tailSt);
                    const tw = Math.max(14, tb.maxX - tb.minX);
                    const th = Math.max(14, tb.maxY - tb.minY);
                    const tailCx = (tb.minX + tb.maxX) / 2;
                    const tailCy = (tb.minY + tb.maxY) / 2;
                    const tailHalf = halfSpan(tw, th);
                    const tailAttachX = tailCx + ux * tailHalf;
                    const tailAttachY = tailCy + uy * tailHalf;
                    const candHalf = halfSpan(mW, mH);
                    const candAttachX = candCx - ux * candHalf;
                    const candAttachY = candCy - uy * candHalf;
                    const dTail = Math.hypot(
                      candAttachX - tailAttachX,
                      candAttachY - tailAttachY
                    );
                    if (dTail <= hookSnapRadius && (!matchedPhysicsMagnet || dTail < matchedPhysicsMagnet.dist)) {
                      matchedPhysicsMagnet = {
                        kind: 'weight-to-weight',
                        springStrokeId: tailSt.id,
                        parentWeightId: tailSt.id,
                        childWeightId: draggedSt.id,
                        targetX: tailAttachX,
                        targetY: tailAttachY,
                        snapDx: tailAttachX + ux * hookOverlap - candAttachX,
                        snapDy: tailAttachY + uy * hookOverlap - candAttachY,
                        dist: dTail,
                      };
                    }
                  }
                }
              } else if (
                other.isShape &&
                massShapeTypes.includes(other.shapeType || '') &&
                !draggedDescendants.has(other.id)
              ) {
                const otherRootId = getWeightChainRootId(activePage, other.id);
                const attachedSimOnOther = getValidSpringSims(activePage).find(
                  (sm: any) => sm.massStrokeId === otherRootId
                );
                if (!attachedSimOnOther) continue;
                if (hookeHomeSpringId && attachedSimOnOther.eqSpringStrokeId !== hookeHomeSpringId) {
                  continue;
                }
                const otherChain = getWeightChainIds(activePage, otherRootId);
                if (otherChain.includes(draggedSt.id)) continue;
                let ux = 0;
                let uy = 1;
                const eqSp = activePage.strokes.find(
                  (s) => s.id === attachedSimOnOther.eqSpringStrokeId
                );
                if (eqSp) {
                  const spInfo = getSpringTerminalsAndWidthVec(eqSp);
                  const fixedPt =
                    attachedSimOnOther.fixedEnd === 'start' ? spInfo.startTerm : spInfo.endTerm;
                  const freePt =
                    attachedSimOnOther.fixedEnd === 'start' ? spInfo.endTerm : spInfo.startTerm;
                  ux = (freePt.x - fixedPt.x) / spInfo.length;
                  uy = (freePt.y - fixedPt.y) / spInfo.length;
                }
                const halfSpan = (w: number, h: number) =>
                  Math.abs(ux) * (w / 2) + Math.abs(uy) * (h / 2);
                const tailId = otherChain[otherChain.length - 1] || other.id;
                const tailSt = activePage.strokes.find((s) => s.id === tailId) || other;
                const tb = getStrokeBounds(tailSt);
                const tw = Math.max(14, tb.maxX - tb.minX);
                const th = Math.max(14, tb.maxY - tb.minY);
                const tailCx = (tb.minX + tb.maxX) / 2;
                const tailCy = (tb.minY + tb.maxY) / 2;
                const tailHalf = halfSpan(tw, th);
                const tailAttachX = tailCx + ux * tailHalf;
                const tailAttachY = tailCy + uy * tailHalf;

                const ob = getStrokeBounds(other);
                const ow = Math.max(14, ob.maxX - ob.minX);
                const oh = Math.max(14, ob.maxY - ob.minY);
                const otherCx = (ob.minX + ob.maxX) / 2;
                const otherCy = (ob.minY + ob.maxY) / 2;
                const otherHalf = halfSpan(ow, oh);
                const otherAttachX = otherCx + ux * otherHalf;
                const otherAttachY = otherCy + uy * otherHalf;

                const candHalf = halfSpan(mW, mH);
                const candAttachX = candCx - ux * candHalf;
                const candAttachY = candCy - uy * candHalf;

                const dToTailHook = Math.hypot(
                  candAttachX - tailAttachX,
                  candAttachY - tailAttachY
                );
                const dToOther = Math.hypot(
                  candAttachX - otherAttachX,
                  candAttachY - otherAttachY
                );
                const d = Math.min(dToTailHook, dToOther);
                if (d <= hookSnapRadius && (!matchedPhysicsMagnet || d < matchedPhysicsMagnet.dist)) {
                  matchedPhysicsMagnet = {
                    kind: 'weight-to-weight',
                    springStrokeId: tailSt.id,
                    parentWeightId: tailSt.id,
                    childWeightId: draggedSt.id,
                    targetX: tailAttachX,
                    targetY: tailAttachY,
                    snapDx: tailAttachX + ux * hookOverlap - candAttachX,
                    snapDy: tailAttachY + uy * hookOverlap - candAttachY,
                    dist: d,
                  };
                }
              }
            }
          } else if (
            draggedSt &&
            draggedSt.shapeType === 'spring-pointer' &&
            draggedSt.points.length >= 2
          ) {
            const candTailX = draggedSt.points[0].x + rawDx;
            const candTailY = draggedSt.points[0].y + rawDy;
            const lastPt = draggedSt.points[draggedSt.points.length - 1];
            const candHeadX = lastPt.x + rawDx;
            const candHeadY = lastPt.y + rawDy;
            const candMidX = (candTailX + candHeadX) / 2;
            const candMidY = (candTailY + candHeadY) / 2;
            const wasUnhookedInThisDrag = unhookingDragStrokeIdsRef.current.has(draggedSt.id);
            for (const other of activePage.strokes) {
              if (
                other.id === draggedSt.id ||
                other.id === draggedSt.attachedToSpringId ||
                hiddenOrLockedLayerIds.has(other.layerId) ||
                other.shapeType !== 'spring'
              ) {
                continue;
              }
              const existingSimOnSp = getValidSpringSims(activePage).find(
                (sm: any) => sm.eqSpringStrokeId === other.id || sm.naturalSpringStrokeId === other.id
              );
              if (!existingSimOnSp && !(showSimulationPanel && simActiveCategory === 'springs')) {
                continue;
              }
              const spInfo = getSpringTerminalsAndWidthVec(other);
              const fixedEnd: 'start' | 'end' =
                existingSimOnSp?.fixedEnd || other.springSupport?.fixedEnd || 'start';
              const freePt = fixedEnd === 'start' ? spInfo.endTerm : spInfo.startTerm;
              const dTail = Math.hypot(candTailX - freePt.x, candTailY - freePt.y);
              const dMid = Math.hypot(candMidX - freePt.x, candMidY - freePt.y);
              const d = Math.min(dTail, dMid);
              const snapRadius = wasUnhookedInThisDrag ? 48 : 84;
              if (d <= snapRadius && (!matchedPhysicsMagnet || d < matchedPhysicsMagnet.dist)) {
                matchedPhysicsMagnet = {
                  kind: 'pointer-to-spring',
                  springStrokeId: other.id,
                  pointerStrokeId: draggedSt.id,
                  targetX: freePt.x,
                  targetY: freePt.y,
                  snapDx: freePt.x - candTailX,
                  snapDy: freePt.y - candTailY,
                  dist: d,
                };
              }
            }
          }
        }

        // Wave-to-Wave Magnetic Endpoint Snap & 1.0s Weld (Sine ↔ Sine or Cosine ↔ Cosine in Lasso Move mode!)
        let matchedWaveEndpoint: {
          draggedStrokeId: string;
          draggedEndSide: 'start' | 'end';
          targetStrokeId: string;
          targetEndSide: 'start' | 'end';
          targetX: number;
          targetY: number;
          snapDx: number;
          snapDy: number;
          dist: number;
        } | null = null;

        if (targetImgIdList.length === 0 && targetStrokeIdList.length === 1) {
          const isOpenLassoWeldable = (st: StrokeObject) =>
            st.points.length >= 2 &&
            st.points[0]?.twist !== 999 &&
            classifyCircuitStrokeKind(st) === null &&
            st.shapeType !== 'spring-pointer' &&
            st.shapeType !== 'arrow' &&
            !st.arrowEnd &&
            !st.attachedToSpringId &&
            !(
              st.groupId &&
              (st.groupId.startsWith('axes-') ||
                st.groupId.startsWith('wave-axes-') ||
                st.groupId.startsWith('wave-guide-'))
            ) &&
            (!st.isShape ||
              st.shapeType === 'line' ||
              st.shapeType === 'double-arrow' ||
              st.shapeType === 'sine' ||
              st.shapeType === 'cosine' ||
              st.shapeType === 'parabola' ||
              st.shapeType === 'hyperbola' ||
              st.shapeType === 'arc');

          const draggedWave = activePage.strokes.find((s) => s.id === targetStrokeIdList[0]);
          if (draggedWave && isOpenLassoWeldable(draggedWave)) {
            const hiddenOrLockedLayerIds = new Set(
              activePage.layers.filter((l) => !l.visible || l.locked).map((l) => l.id)
            );
            const candStart = {
              x: draggedWave.points[0].x + rawDx,
              y: draggedWave.points[0].y + rawDy,
            };
            const candEnd = {
              x: draggedWave.points[draggedWave.points.length - 1].x + rawDx,
              y: draggedWave.points[draggedWave.points.length - 1].y + rawDy,
            };

            for (const other of activePage.strokes) {
              if (
                other.id === draggedWave.id ||
                !isOpenLassoWeldable(other) ||
                hiddenOrLockedLayerIds.has(other.layerId)
              ) {
                continue;
              }
              const otherStart = other.points[0];
              const otherEnd = other.points[other.points.length - 1];
              const pairs: {
                dragSide: 'start' | 'end';
                candPt: { x: number; y: number };
                targetSide: 'start' | 'end';
                targetPt: { x: number; y: number };
              }[] = [
                { dragSide: 'start', candPt: candStart, targetSide: 'end', targetPt: otherEnd },
                { dragSide: 'end', candPt: candEnd, targetSide: 'start', targetPt: otherStart },
                { dragSide: 'start', candPt: candStart, targetSide: 'start', targetPt: otherStart },
                { dragSide: 'end', candPt: candEnd, targetSide: 'end', targetPt: otherEnd },
              ];
              for (const pr of pairs) {
                const d = distance(pr.candPt, pr.targetPt);
                if (d <= 12 && (!matchedWaveEndpoint || d < matchedWaveEndpoint.dist)) {
                  matchedWaveEndpoint = {
                    draggedStrokeId: draggedWave.id,
                    draggedEndSide: pr.dragSide,
                    targetStrokeId: other.id,
                    targetEndSide: pr.targetSide,
                    targetX: pr.targetPt.x,
                    targetY: pr.targetPt.y,
                    snapDx: pr.targetPt.x - pr.candPt.x,
                    snapDy: pr.targetPt.y - pr.candPt.y,
                    dist: d,
                  };
                }
              }
            }
          }
        }

        if (matchedPhysicsMagnet) {
          if (matchedPhysicsMagnet.kind !== 'vector-to-vector' || matchedPhysicsMagnet.dist <= 5) {
            snapDx = matchedPhysicsMagnet.snapDx;
            snapDy = matchedPhysicsMagnet.snapDy;
          }
          const curPhys = pendingPhysicsMagnetRef.current;
          const isSameTarget =
            curPhys &&
            curPhys.kind === matchedPhysicsMagnet.kind &&
            curPhys.springStrokeId === matchedPhysicsMagnet.springStrokeId &&
            curPhys.supportStrokeId === matchedPhysicsMagnet.supportStrokeId &&
            curPhys.fixedEnd === matchedPhysicsMagnet.fixedEnd &&
            curPhys.massStrokeId === matchedPhysicsMagnet.massStrokeId &&
            curPhys.parentWeightId === matchedPhysicsMagnet.parentWeightId &&
            curPhys.childWeightId === matchedPhysicsMagnet.childWeightId &&
            curPhys.pointerStrokeId === matchedPhysicsMagnet.pointerStrokeId;

          if (!isSameTarget) {
            cancelNodeMagnetTimer();
            const physObj = {
              kind: matchedPhysicsMagnet.kind,
              springStrokeId: matchedPhysicsMagnet.springStrokeId,
              supportStrokeId: matchedPhysicsMagnet.supportStrokeId,
              fixedEnd: matchedPhysicsMagnet.fixedEnd,
              massStrokeId: matchedPhysicsMagnet.massStrokeId,
              parentWeightId: matchedPhysicsMagnet.parentWeightId,
              childWeightId: matchedPhysicsMagnet.childWeightId,
              pointerStrokeId: matchedPhysicsMagnet.pointerStrokeId,
              targetX: matchedPhysicsMagnet.targetX,
              targetY: matchedPhysicsMagnet.targetY,
              startTime: performance.now(),
            };
            pendingPhysicsMagnetRef.current = physObj;
            const timerObj = {
              strokeId: physObj.springStrokeId,
              draggedKeyPosIdx: 0,
              draggedEndSide: 'start' as const,
              targetStrokeId:
                physObj.supportStrokeId ||
                physObj.massStrokeId ||
                physObj.childWeightId ||
                physObj.pointerStrokeId ||
                '',
              targetEndSide: 'end' as const,
              targetX: physObj.targetX,
              targetY: physObj.targetY,
              startTime: physObj.startTime,
              rafId: null as number | null,
            };
            nodeMagnetTimerRef.current = timerObj;
            setNodeMagnetState({
              strokeId: timerObj.strokeId,
              draggedKeyPosIdx: 0,
              targetX: physObj.targetX,
              targetY: physObj.targetY,
              progress: 0,
            });

            // 900ms hold for vector-to-vector synthesis; 180ms for spring/pendulum/incline assembly
            const FAST_MAGNET_MS =
              physObj.kind === 'vector-to-vector'
                ? 900
                : physObj.kind === 'pointer-to-spring' ||
                  physObj.kind === 'weight-to-weight' ||
                  physObj.kind === 'mass-to-spring' ||
                  physObj.kind === 'rod-to-support' ||
                  physObj.kind === 'bob-to-rod' ||
                  physObj.kind === 'block-to-incline'
                ? 180
                : 380;
            const stepPhysicsMagnet = (now: number) => {
              if (nodeMagnetTimerRef.current !== timerObj) return;
              const elapsed = now - timerObj.startTime;
              const pct = Math.min(100, (elapsed / FAST_MAGNET_MS) * 100);
              setNodeMagnetState({
                strokeId: timerObj.strokeId,
                draggedKeyPosIdx: 0,
                targetX: physObj.targetX,
                targetY: physObj.targetY,
                progress: pct,
              });

              if (elapsed >= FAST_MAGNET_MS) {
                nodeMagnetTimerRef.current = null;
                pendingPhysicsMagnetRef.current = null;
                setNodeMagnetState(null);
                selectionTransformRef.current = null;
                isDraggingSelectionRef.current = null;
                isDrawingRef.current = false;
                clearActiveOverlay();
                withSuppressedUndo(() => {
                  if (
                    physObj.kind === 'weight-to-weight' &&
                    physObj.parentWeightId &&
                    physObj.childWeightId
                  ) {
                    attachWeightToWeightChain(physObj.parentWeightId, physObj.childWeightId);
                  } else if (
                    physObj.kind === 'mass-to-spring' &&
                    physObj.massStrokeId
                  ) {
                    attachMassToSpringAndCreateEquilibriumClone(
                      physObj.springStrokeId,
                      physObj.massStrokeId,
                      physObj.fixedEnd
                    );
                  } else if (physObj.kind === 'pointer-to-spring' && physObj.pointerStrokeId) {
                    attachPointerToSpring(physObj.springStrokeId, physObj.pointerStrokeId);
                  } else if (
                    physObj.kind === 'spring-to-support' &&
                    physObj.supportStrokeId &&
                    physObj.fixedEnd
                  ) {
                    snapAndAttachSpringToSupport(
                      physObj.springStrokeId,
                      physObj.supportStrokeId,
                      physObj.fixedEnd,
                      { x: physObj.targetX, y: physObj.targetY }
                    );
                  }
                });
                if (isLivePdfMode) {
                  setSelectedStrokeIds([]);
                  setActiveNodeStrokeId(null);
                }
                return;
              }
              timerObj.rafId = window.requestAnimationFrame(stepPhysicsMagnet);
            };
            timerObj.rafId = window.requestAnimationFrame(stepPhysicsMagnet);
          } else {
            pendingPhysicsMagnetRef.current = {
              ...curPhys,
              targetX: matchedPhysicsMagnet.targetX,
              targetY: matchedPhysicsMagnet.targetY,
            };
          }
        } else if (matchedWaveEndpoint) {
          if (matchedWaveEndpoint.dist <= 5) {
            snapDx = matchedWaveEndpoint.snapDx;
            snapDy = matchedWaveEndpoint.snapDy;
          }
          const curTimer = nodeMagnetTimerRef.current;
          if (
            !curTimer ||
            curTimer.strokeId !== matchedWaveEndpoint.draggedStrokeId ||
            curTimer.targetStrokeId !== matchedWaveEndpoint.targetStrokeId ||
            curTimer.targetEndSide !== matchedWaveEndpoint.targetEndSide ||
            curTimer.draggedEndSide !== matchedWaveEndpoint.draggedEndSide
          ) {
            cancelNodeMagnetTimer();
            const timerObj = {
              strokeId: matchedWaveEndpoint.draggedStrokeId,
              draggedKeyPosIdx: matchedWaveEndpoint.draggedEndSide === 'start' ? 0 : 1,
              draggedEndSide: matchedWaveEndpoint.draggedEndSide,
              targetStrokeId: matchedWaveEndpoint.targetStrokeId,
              targetEndSide: matchedWaveEndpoint.targetEndSide,
              targetX: matchedWaveEndpoint.targetX,
              targetY: matchedWaveEndpoint.targetY,
              startTime: performance.now(),
              rafId: null as number | null,
            };
            nodeMagnetTimerRef.current = timerObj;
            setNodeMagnetState({
              strokeId: timerObj.strokeId,
              draggedKeyPosIdx: timerObj.draggedKeyPosIdx,
              targetX: timerObj.targetX,
              targetY: timerObj.targetY,
              progress: 0,
            });

            const stepWaveMagnet = (now: number) => {
              if (nodeMagnetTimerRef.current !== timerObj) return;
              const elapsed = now - timerObj.startTime;
              const pct = Math.min(100, (elapsed / 1000) * 100);
              setNodeMagnetState({
                strokeId: timerObj.strokeId,
                draggedKeyPosIdx: timerObj.draggedKeyPosIdx,
                targetX: timerObj.targetX,
                targetY: timerObj.targetY,
                progress: pct,
              });

              if (elapsed >= 1000) {
                nodeMagnetTimerRef.current = null;
                setNodeMagnetState(null);
                selectionTransformRef.current = null;
                isDraggingSelectionRef.current = null;
                isDrawingRef.current = false;
                clearActiveOverlay();

                let mergedWaveType: string | undefined;
                let alsoClosedOtherEnd = false;
                updateActivePage((page) => {
                  const s1 = page.strokes.find((st) => st.id === timerObj.strokeId);
                  const s2 = page.strokes.find((st) => st.id === timerObj.targetStrokeId);
                  if (!s1 || !s2) return page;
                  mergedWaveType =
                    s1.shapeType === s2.shapeType && (s1.shapeType === 'sine' || s1.shapeType === 'cosine')
                      ? s1.shapeType
                      : undefined;

                  let mergedStroke: StrokeObject;

                  if (!s1.isShape && !s2.isShape) {
                    // Both strokes are freehand curves/lines: preserve exact freehand points & key nodes!
                    const keys1 =
                      s1.keyNodeIndices && s1.keyNodeIndices.length >= 2
                        ? s1.keyNodeIndices
                        : computeFreehandKeyNodeIndices(s1.points);
                    const keys2 =
                      s2.keyNodeIndices && s2.keyNodeIndices.length >= 2
                        ? s2.keyNodeIndices
                        : computeFreehandKeyNodeIndices(s2.points);

                    const dragKeyPos = timerObj.draggedEndSide === 'start' ? 0 : keys1.length - 1;
                    const deformed1 = deformStrokeAtKeyNode(
                      s1.points,
                      keys1,
                      dragKeyPos,
                      timerObj.targetX,
                      timerObj.targetY
                    );
                    const pts2 = s2.points.map((p) => ({ ...p }));

                    let chain1: BezierPoint[];
                    let chain1Keys: number[];
                    if (timerObj.draggedEndSide === 'start') {
                      chain1 = [...deformed1].reverse();
                      const n1 = deformed1.length;
                      chain1Keys = [...keys1].reverse().map((k) => n1 - 1 - k);
                    } else {
                      chain1 = deformed1;
                      chain1Keys = [...keys1];
                    }

                    let chain2: BezierPoint[];
                    let chain2Keys: number[];
                    if (timerObj.targetEndSide === 'end') {
                      chain2 = [...pts2].reverse();
                      const n2 = pts2.length;
                      chain2Keys = [...keys2].reverse().map((k) => n2 - 1 - k);
                    } else {
                      chain2 = pts2;
                      chain2Keys = [...keys2];
                    }

                    const offset = chain1.length - 1;
                    let combinedPts = [...chain1, ...chain2.slice(1)];
                    const combinedKeys = [
                      ...chain1Keys,
                      ...chain2Keys.slice(1).map((k) => k + offset),
                    ];

                    if (
                      combinedKeys.length >= 3 &&
                      distance(combinedPts[0], combinedPts[combinedPts.length - 1]) <= 32
                    ) {
                      alsoClosedOtherEnd = true;
                      combinedPts = weldFreehandEndpointsSmoothly(
                        combinedPts,
                        combinedKeys,
                        0,
                        combinedPts[combinedPts.length - 1].x,
                        combinedPts[combinedPts.length - 1].y
                      );
                    }

                    mergedStroke = {
                      ...s1,
                      points: combinedPts,
                      keyNodeIndices: combinedKeys,
                      fillStyle:
                        alsoClosedOtherEnd && fillStyle !== 'none' ? fillStyle : s1.fillStyle,
                      fillColor:
                        alsoClosedOtherEnd && fillStyle !== 'none' ? s1.color : s1.fillColor,
                      fillTransparency: s1.fillTransparency ?? fillTransparency,
                    };
                  } else {
                    // At least one stroke is a Bézier spline / shape: convert both to cubic Bézier splines & weld at 1 single node!
                    const pts1 = convertOpenStrokeToBezierSplinePoints(s1);
                    const pts2 = convertOpenStrokeToBezierSplinePoints(s2);
                    const dragIdx = timerObj.draggedEndSide === 'start' ? 0 : pts1.length - 1;
                    pts1[dragIdx] = {
                      ...pts1[dragIdx],
                      x: timerObj.targetX,
                      y: timerObj.targetY,
                    };

                    const chain1 =
                      timerObj.draggedEndSide === 'start'
                        ? reverseBezierPointsExact(pts1)
                        : pts1;
                    const chain2 =
                      timerObj.targetEndSide === 'end'
                        ? reverseBezierPointsExact(pts2)
                        : pts2;

                    const end1 = chain1[chain1.length - 1];
                    const start2 = chain2[0];
                    const jointPt: BezierPoint = {
                      x: timerObj.targetX,
                      y: timerObj.targetY,
                      pressure: end1.pressure ?? start2.pressure ?? 0.7,
                      inDx: end1.inDx,
                      inDy: end1.inDy,
                      outDx: start2.outDx,
                      outDy: start2.outDy,
                      smooth: false,
                      twist: 777,
                    };

                    const combinedPts: BezierPoint[] = [
                      ...chain1.slice(0, -1),
                      jointPt,
                      ...chain2.slice(1),
                    ];

                    if (
                      combinedPts.length >= 3 &&
                      distance(combinedPts[0], combinedPts[combinedPts.length - 1]) <= 32
                    ) {
                      alsoClosedOtherEnd = true;
                      const firstPt = combinedPts[0];
                      const lastPt = combinedPts[combinedPts.length - 1];
                      const closeSeamPt: BezierPoint = {
                        ...firstPt,
                        x: lastPt.x,
                        y: lastPt.y,
                        inDx: lastPt.inDx,
                        inDy: lastPt.inDy,
                        outDx: firstPt.outDx,
                        outDy: firstPt.outDy,
                        smooth: false,
                        twist: 999,
                        cx: undefined,
                        cy: undefined,
                      };
                      combinedPts[0] = { ...closeSeamPt };
                      combinedPts[combinedPts.length - 1] = { ...closeSeamPt };
                    }

                    const keepWaveShapeType =
                      !alsoClosedOtherEnd &&
                      s1.shapeType === s2.shapeType &&
                      (s1.shapeType === 'sine' || s1.shapeType === 'cosine')
                        ? s1.shapeType
                        : 'line';

                    mergedStroke = {
                      ...s1,
                      isShape: true,
                      shapeType: keepWaveShapeType,
                      points: combinedPts,
                      keyNodeIndices: undefined,
                      fillStyle:
                        alsoClosedOtherEnd && fillStyle !== 'none' ? fillStyle : s1.fillStyle,
                      fillColor:
                        alsoClosedOtherEnd && fillStyle !== 'none' ? s1.color : s1.fillColor,
                      fillTransparency: s1.fillTransparency ?? fillTransparency,
                    };
                  }

                  return {
                    ...page,
                    strokes: page.strokes
                      .filter((st) => st.id !== timerObj.targetStrokeId)
                      .map((st) => (st.id === timerObj.strokeId ? mergedStroke : st)),
                  };
                }, true);

                setSelectedStrokeIds([timerObj.strokeId]);
                setActiveNodeStrokeId(timerObj.strokeId);
                showToast(
                  alsoClosedOtherEnd
                    ? '🧲 Οι 2 γραμμές ενώθηκαν σε 1 ενιαίο κλειστό σχήμα!'
                    : mergedWaveType === 'cosine'
                    ? '🧲 Τα 2 συνημίτονα ενώθηκαν σε 1 ενιαίο κύμα!'
                    : mergedWaveType === 'sine'
                    ? '🧲 Τα 2 ημίτονα ενώθηκαν σε 1 ενιαίο κύμα!'
                    : '🧲 Οι 2 γραμμές ενώθηκαν σε 1 ενιαίο κόμβο & σχήμα!'
                );
                return;
              }
              timerObj.rafId = window.requestAnimationFrame(stepWaveMagnet);
            };
            timerObj.rafId = window.requestAnimationFrame(stepWaveMagnet);
          }
        } else {
          pendingPhysicsMagnetRef.current = null;
          if (nodeMagnetTimerRef.current) {
            cancelNodeMagnetTimer();
          }
          const isAttachedOrUnhookingWeight = targetStrokeIdList.some((sid: any) => {
            if (unhookingDragStrokeIdsRef.current.has(sid)) return true;
            const st = activePage.strokes.find((s) => s.id === sid);
            return (
              Boolean(st?.attachedToWeightId) ||
              Boolean(st?.attachedToSpringId) ||
              st?.shapeType === 'spring-pointer' ||
              st?.shapeType === 'spring' ||
              (activePage.springSims || []).some((sm) => sm.massStrokeId === sid)
            );
          });
          if (curBox && !isAttachedOrUnhookingWeight) {
            // Magnetic center-to-endpoint snap when dragging a single sphere/circle onto the end
            // of a straight 2-point line segment (pendulum rod/string assembly — never on curved arcs/quarter-circles!)
            let snappedSphereToLineEnd = false;
            if (
              targetStrokeIdList.length === 1 &&
              targetImgIdList.length === 0 &&
              selectedLassoTextIds.length === 0
            ) {
              const draggedSphere = activePage.strokes.find((s) => s.id === targetStrokeIdList[0]);
              const isSphereLike =
                draggedSphere &&
                (draggedSphere.shapeType === 'circle' ||
                  draggedSphere.shapeType === 'sphere' ||
                  draggedSphere.shapeType === 'shaded-sphere' ||
                  draggedSphere.shapeType === 'ellipse');
              if (isSphereLike) {
                const candCxSphere = curBox.cx + rawDx;
                const candCySphere = curBox.cy + rawDy;
                const hiddenLayerIds = new Set(
                  (activePage.layers || [])
                    .filter((l) => l.visible === false || l.locked)
                    .map((l) => l.id)
                );
                let bestLineEnd: { x: number; y: number; strokeId: string; endIdx: 0 | 1; dist: number } | null = null;
                for (const other of activePage.strokes) {
                  if (
                    other.id === draggedSphere.id ||
                    hiddenLayerIds.has(other.layerId) ||
                    other.shapeType !== 'line' ||
                    other.points.length !== 2
                  ) {
                    continue;
                  }
                  const hasCurve = other.points.some(
                    (p) =>
                      (p.outDx !== undefined && Math.abs(p.outDx) > 0.5) ||
                      (p.outDy !== undefined && Math.abs(p.outDy) > 0.5) ||
                      (p.inDx !== undefined && Math.abs(p.inDx) > 0.5) ||
                      (p.inDy !== undefined && Math.abs(p.inDy) > 0.5) ||
                      (p.cx !== undefined && p.cy !== undefined)
                  );
                  if (hasCurve) continue;
                  const p0 = other.points[0];
                  const p1 = other.points[1];
                  const len = Math.hypot(p1.x - p0.x, p1.y - p0.y);
                  const isMostlyHoriz = Math.abs(p1.y - p0.y) < Math.abs(p1.x - p0.x) * 0.25;
                  if (len < 20 || isMostlyHoriz) continue;
                  const d0 = Math.hypot(candCxSphere - p0.x, candCySphere - p0.y);
                  if (d0 <= 14 && (!bestLineEnd || d0 < bestLineEnd.dist)) {
                    bestLineEnd = { x: p0.x, y: p0.y, strokeId: other.id, endIdx: 0, dist: d0 };
                  }
                  const d1 = Math.hypot(candCxSphere - p1.x, candCySphere - p1.y);
                  if (d1 <= 14 && (!bestLineEnd || d1 < bestLineEnd.dist)) {
                    bestLineEnd = { x: p1.x, y: p1.y, strokeId: other.id, endIdx: 1, dist: d1 };
                  }
                }
                if (bestLineEnd) {
                  snapDx = bestLineEnd.x - candCxSphere;
                  snapDy = bestLineEnd.y - candCySphere;
                  snappedSphereToLineEnd = true;
                  setNodeMagnetState({
                    strokeId: draggedSphere.id,
                    draggedKeyPosIdx: 0,
                    targetX: bestLineEnd.x,
                    targetY: bestLineEnd.y,
                    progress: 100,
                  });
                } else {
                  setNodeMagnetState(null);
                }
              }
            }

            const isPureTextLassoMove =
              selectedLassoTextIds.length > 0 &&
              targetStrokeIdList.length === 0 &&
              targetImgIdList.length === 0;
            const hasImagesInMove = targetImgIdList.length > 0;
            const pW = getPageLogicalWidth(activePage);
            const pH = getPageLogicalHeight(activePage);
            const SNAP_T = isPureTextLassoMove ? 3.8 : 2.2;
            const PAGE_CENTER_SNAP_T = 6.5;
            const pageCenterX = pW / 2;
            const candMinX = curBox.minX + rawDx;
            const candMaxX = curBox.maxX + rawDx;
            const candCx = curBox.cx + rawDx;
            const candMinY = curBox.minY + rawDy;
            const candMaxY = curBox.maxY + rawDy;
            const candCy = curBox.cy + rawDy;

            let bestDiffX = snappedSphereToLineEnd ? 0 : SNAP_T;
            let bestDiffY = snappedSphereToLineEnd ? 0 : SNAP_T;

            // Magnetic Snap to Page Corners & Page Edges (especially for Images and Selection)
            const PAGE_CORNER_SNAP = hasImagesInMove ? 28 : 20;
            const PAGE_EDGE_SNAP = hasImagesInMove ? 22 : 14;

            let snappedPageX = false;
            let snappedPageY = false;

            // 1. Check 4 Page Corners:
            // Top-Left: (0, 0)
            if (
              Math.hypot(candMinX, candMinY) <= PAGE_CORNER_SNAP ||
              (Math.abs(candMinX) <= PAGE_EDGE_SNAP && Math.abs(candMinY) <= PAGE_EDGE_SNAP)
            ) {
              snapDx = -candMinX;
              snapDy = -candMinY;
              snappedPageX = true;
              snappedPageY = true;
            }
            // Top-Right: (pW, 0)
            else if (
              Math.hypot(candMaxX - pW, candMinY) <= PAGE_CORNER_SNAP ||
              (Math.abs(candMaxX - pW) <= PAGE_EDGE_SNAP && Math.abs(candMinY) <= PAGE_EDGE_SNAP)
            ) {
              snapDx = pW - candMaxX;
              snapDy = -candMinY;
              snappedPageX = true;
              snappedPageY = true;
            }
            // Bottom-Left: (0, pH)
            else if (
              Math.hypot(candMinX, candMaxY - pH) <= PAGE_CORNER_SNAP ||
              (Math.abs(candMinX) <= PAGE_EDGE_SNAP && Math.abs(candMaxY - pH) <= PAGE_EDGE_SNAP)
            ) {
              snapDx = -candMinX;
              snapDy = pH - candMaxY;
              snappedPageX = true;
              snappedPageY = true;
            }
            // Bottom-Right: (pW, pH)
            else if (
              Math.hypot(candMaxX - pW, candMaxY - pH) <= PAGE_CORNER_SNAP ||
              (Math.abs(candMaxX - pW) <= PAGE_EDGE_SNAP && Math.abs(candMaxY - pH) <= PAGE_EDGE_SNAP)
            ) {
              snapDx = pW - candMaxX;
              snapDy = pH - candMaxY;
              snappedPageX = true;
              snappedPageY = true;
            }

            // 2. If not corner-snapped, check individual Page Edges:
            if (!snappedPageX) {
              if (Math.abs(candMinX) <= PAGE_EDGE_SNAP) {
                snapDx = -candMinX;
                snappedPageX = true;
              } else if (Math.abs(candMaxX - pW) <= PAGE_EDGE_SNAP) {
                snapDx = pW - candMaxX;
                snappedPageX = true;
              }
            }

            if (!snappedPageY) {
              if (Math.abs(candMinY) <= PAGE_EDGE_SNAP) {
                snapDy = -candMinY;
                snappedPageY = true;
              } else if (Math.abs(candMaxY - pH) <= PAGE_EDGE_SNAP) {
                snapDy = pH - candMaxY;
                snappedPageY = true;
              }
            }

            // 3. Magnetic Snap to Horizontal Page Center (pW / 2) if not already snapped on X
            if (!snappedPageX) {
              const dPageCx = Math.abs(candCx - pageCenterX);
              if (dPageCx <= PAGE_CENTER_SNAP_T) {
                snapDx = pageCenterX - candCx;
                snappedPageX = true;
              }
            }

            // 4. Check refBoxes (other objects) on unsnapped axes
            for (const ref of refBoxes) {
              if (!snappedPageX) {
                // Center X snap
                const dCx = Math.abs(candCx - ref.cx);
                if (dCx <= bestDiffX) {
                  bestDiffX = dCx;
                  snapDx = ref.cx - candCx;
                }
                // Left / Right edge snaps
                for (const sx of [candMinX, candMaxX]) {
                  for (const rx of [ref.minX, ref.maxX]) {
                    const dEdgeX = Math.abs(sx - rx);
                    if (dEdgeX < bestDiffX) {
                      bestDiffX = dEdgeX;
                      snapDx = rx - sx;
                    }
                  }
                }
              }

              if (!snappedPageY) {
                // Center Y snap
                const dCy = Math.abs(candCy - ref.cy);
                if (dCy <= bestDiffY) {
                  bestDiffY = dCy;
                  snapDy = ref.cy - candCy;
                }
                // Top / Bottom edge snaps
                for (const sy of [candMinY, candMaxY]) {
                  for (const ry of [ref.minY, ref.maxY]) {
                    const dEdgeY = Math.abs(sy - ry);
                    if (dEdgeY < bestDiffY) {
                      bestDiffY = dEdgeY;
                      snapDy = ry - sy;
                    }
                  }
                }
              }
            }
          }

          if (targetStrokeIdList.length > 0 && targetImgIdList.length === 0) {
            const snapCircuitSet = new Set<string>(targetStrokeIdList);
            if (movingGroupIds.size > 0) {
              for (const st of activePage.strokes) {
                if (st.groupId && movingGroupIds.has(st.groupId)) snapCircuitSet.add(st.id);
              }
            }
            const railSnap = getCircuitWireRailSnapDelta(
              activePage.strokes,
              snapCircuitSet,
              rawDx + snapDx,
              rawDy + snapDy
            );
            if (railSnap.snapDx !== 0) snapDx += railSnap.snapDx;
            if (railSnap.snapDy !== 0) snapDy += railSnap.snapDy;
          }
        }

        const dx = rawDx + snapDx;
        const dy = rawDy + snapDy;
        tf.startX += dx;
        tf.startY += dy;

        if (curBox) {
          drawSmartAlignmentGuidesForBox(
            {
              minX: curBox.minX + dx,
              maxX: curBox.maxX + dx,
              minY: curBox.minY + dy,
              maxY: curBox.maxY + dy,
              cx: curBox.cx + dx,
              cy: curBox.cy + dy,
            },
            refBoxes
          );
        }

        let didScheduleUnhook = false;

        updateActivePage(
          (page) => {
            let unhookedAnimToTrigger: {
              simId: string;
              fromLengthPx: number;
              springStrokeId?: string;
              fixedEnd?: 'start' | 'end';
            } | null = null;
            let unhookedToastMsg: string | null = null;
            const movingStrokeSet = new Set<string>(
              expandWholeCircuitStrokeIds(page, targetStrokeIdList)
            );
            for (const sid of targetStrokeIdList) {
              const st = page.strokes.find((s) => s.id === sid);
              const isAttachedToSpringOrParent =
                Boolean(st?.attachedToWeightId) ||
                Boolean(st?.attachedToSpringId) ||
                (page.springSims || []).some((sm) => sm.massStrokeId === sid);
              if (!isAttachedToSpringOrParent) {
                for (const cid of getWeightChainIds(page, sid)) {
                  movingStrokeSet.add(cid);
                }
              }
              if (st?.shapeType === 'spring') {
                for (const ps of page.strokes) {
                  if (ps.attachedToSpringId === st.id) {
                    movingStrokeSet.add(ps.id);
                  }
                }
                for (const sm of page.springSims || []) {
                  if (sm.eqSpringStrokeId === st.id || sm.naturalSpringStrokeId === st.id) {
                    for (const wid of getWeightChainIds(page, sm.massStrokeId)) {
                      movingStrokeSet.add(wid);
                    }
                  }
                }
              }
            }

            let unhookedRootId: string | null = null;
            let unhookedSpringSimIdToRemove: string | null = null;
            let promotedRootForSim: { simId: string; newRootId: string } | null = null;
            const relinkedChildToParent = new Map<string, string | undefined>();
            const unhookedPointerIds = new Set<string>();
            let restoredNaturalSpringCorners: {
              springId: string;
              corners: BezierPoint[];
              natFreePt: { x: number; y: number };
            } | null = null;

            for (const sid of targetStrokeIdList) {
              const s = page.strokes.find((st) => st.id === sid);
              if (!s) continue;
              const sb = getStrokeBounds(s);
              const sw = Math.max(14, sb.maxX - sb.minX);
              const sh = Math.max(14, sb.maxY - sb.minY);
              const candCx = (sb.minX + sb.maxX) / 2 + dx;
              const candCy = (sb.minY + sb.maxY) / 2 + dy;

              // Case 0: `s` is a red pointer needle attached to a spring -> unhook when dragged away!
              if (s.attachedToSpringId && !movingStrokeSet.has(s.attachedToSpringId)) {
                const sp = page.strokes.find((p) => p.id === s.attachedToSpringId);
                if (sp && s.points.length >= 2) {
                  const spInfo = getSpringTerminalsAndWidthVec(sp);
                  const existingSim = (page.springSims || []).find(
                    (sm) => sm.eqSpringStrokeId === sp.id
                  );
                  const fixedEnd =
                    existingSim?.fixedEnd || sp.springSupport?.fixedEnd || 'start';
                  const freePt = fixedEnd === 'start' ? spInfo.endTerm : spInfo.startTerm;
                  const candTailX = s.points[0].x + dx;
                  const candTailY = s.points[0].y + dy;
                  if (Math.hypot(candTailX - freePt.x, candTailY - freePt.y) > 22) {
                    unhookingDragStrokeIdsRef.current.add(s.id);
                    unhookedPointerIds.add(s.id);
                    unhookedToastMsg = '📍 Ο δείκτης αφαιρέθηκε από το ελατήριο!';
                  }
                } else {
                  unhookedPointerIds.add(s.id);
                }
              }

              // Case 1: `s` is hooked onto a parent weight in the chain -> unhook when dragged sideways/away!
              if (s.attachedToWeightId && !movingStrokeSet.has(s.attachedToWeightId)) {
                const parentSt = page.strokes.find((p) => p.id === s.attachedToWeightId);
                if (parentSt) {
                  const chainRootId = getWeightChainRootId(page, parentSt.id);
                  const attachedSimForChain = (page.springSims || []).find(
                    (sm) => sm.massStrokeId === chainRootId
                  );
                  let ux = 0;
                  let uy = 1;
                  if (attachedSimForChain) {
                    const eqSp = page.strokes.find(
                      (sp) => sp.id === attachedSimForChain.eqSpringStrokeId
                    );
                    if (eqSp) {
                      const spInfo = getSpringTerminalsAndWidthVec(eqSp);
                      const fixedPt =
                        attachedSimForChain.fixedEnd === 'start'
                          ? spInfo.startTerm
                          : spInfo.endTerm;
                      const freePt =
                        attachedSimForChain.fixedEnd === 'start'
                          ? spInfo.endTerm
                          : spInfo.startTerm;
                      ux = (freePt.x - fixedPt.x) / spInfo.length;
                      uy = (freePt.y - fixedPt.y) / spInfo.length;
                    }
                  }
                  const halfSpan = (w: number, h: number) =>
                    Math.abs(ux) * (w / 2) + Math.abs(uy) * (h / 2);
                  const pb = getStrokeBounds(parentSt);
                  const pw = Math.max(14, pb.maxX - pb.minX);
                  const ph = Math.max(14, pb.maxY - pb.minY);
                  const parentCx = (pb.minX + pb.maxX) / 2;
                  const parentCy = (pb.minY + pb.maxY) / 2;
                  const parentEndX = parentCx + ux * halfSpan(pw, ph);
                  const parentEndY = parentCy + uy * halfSpan(pw, ph);
                  const candStartX = candCx - ux * halfSpan(sw, sh);
                  const candStartY = candCy - uy * halfSpan(sw, sh);
                  const relDx = candStartX - parentEndX;
                  const relDy = candStartY - parentEndY;
                  const perpDist = Math.abs(relDx * -uy + relDy * ux);
                  const dHook = Math.hypot(relDx, relDy);
                  if (perpDist > 14 || dHook > 22) {
                    unhookingDragStrokeIdsRef.current.add(s.id);
                    relinkedChildToParent.set(s.id, undefined);
                    for (const childCandidate of page.strokes) {
                      if (
                        childCandidate.id !== s.id &&
                        childCandidate.attachedToWeightId === s.id
                      ) {
                        relinkedChildToParent.set(childCandidate.id, parentSt.id);
                      }
                    }
                    unhookedRootId = chainRootId;
                  }
                } else {
                  relinkedChildToParent.set(s.id, undefined);
                }
              }

              // Case 2: `s` is the root weight hooked directly onto a spring -> unhook when dragged sideways/away!
              const attachedSimOnRoot = (page.springSims || []).find(
                (sm) => sm.massStrokeId === s.id
              );
              if (
                attachedSimOnRoot &&
                !movingStrokeSet.has(attachedSimOnRoot.eqSpringStrokeId)
              ) {
                const eqSp = page.strokes.find(
                  (sp) => sp.id === attachedSimOnRoot.eqSpringStrokeId
                );
                if (eqSp) {
                  const spInfo = getSpringTerminalsAndWidthVec(eqSp);
                  const freePt =
                    attachedSimOnRoot.fixedEnd === 'start' ? spInfo.endTerm : spInfo.startTerm;
                  const fixedPt =
                    attachedSimOnRoot.fixedEnd === 'start' ? spInfo.startTerm : spInfo.endTerm;
                  const ux = (freePt.x - fixedPt.x) / spInfo.length;
                  const uy = (freePt.y - fixedPt.y) / spInfo.length;
                  const sHalf = Math.abs(ux) * (sw / 2) + Math.abs(uy) * (sh / 2);
                  const candStartX = candCx - ux * sHalf;
                  const candStartY = candCy - uy * sHalf;
                  const relDx = candStartX - freePt.x;
                  const relDy = candStartY - freePt.y;
                  const perpDist = Math.abs(relDx * -uy + relDy * ux);
                  const dHook = Math.hypot(relDx, relDy);
                  if (perpDist > 14 || dHook > 24) {
                    unhookingDragStrokeIdsRef.current.add(s.id);
                    const childBelow = page.strokes.find(
                      (c) => c.id !== s.id && c.attachedToWeightId === s.id
                    );
                    if (childBelow) {
                      relinkedChildToParent.set(childBelow.id, undefined);
                      promotedRootForSim = {
                        simId: attachedSimOnRoot.id,
                        newRootId: childBelow.id,
                      };
                      unhookedRootId = childBelow.id;
                    } else {
                      unhookedSpringSimIdToRemove = attachedSimOnRoot.id;
                      const natFreePt = {
                        x: fixedPt.x + ux * attachedSimOnRoot.naturalLengthPx,
                        y: fixedPt.y + uy * attachedSimOnRoot.naturalLengthPx,
                      };
                      const natStart =
                        attachedSimOnRoot.fixedEnd === 'start' ? fixedPt : natFreePt;
                      const natEnd =
                        attachedSimOnRoot.fixedEnd === 'start' ? natFreePt : fixedPt;
                      const wVec = orientSpringWidthVec(
                        ux,
                        uy,
                        attachedSimOnRoot.baseSpringWidthPx,
                        spInfo.widthVec
                      );
                      restoredNaturalSpringCorners = {
                        springId: eqSp.id,
                        corners: buildSpringQuadCorners(natStart, natEnd, wVec),
                        natFreePt,
                      };
                      unhookedAnimToTrigger = {
                        simId: `unhook-${eqSp.id}`,
                        fromLengthPx: spInfo.length,
                        springStrokeId: eqSp.id,
                        fixedEnd: attachedSimOnRoot.fixedEnd,
                      };
                      unhookedToastMsg =
                        '🪝 Το βαρίδιο ξεκρεμάστηκε — το ελατήριο επιστρέφει στο φυσικό του μήκος l₀!';
                    }
                  }
                }
              }
            }

            let movedStrokes = page.strokes.map((s) => {
              if (restoredNaturalSpringCorners && s.id === restoredNaturalSpringCorners.springId) {
                return {
                  ...s,
                  points: restoredNaturalSpringCorners.corners,
                };
              }
              const hasRelink = relinkedChildToParent.has(s.id);
              const nextAttachedToWeightId = hasRelink
                ? relinkedChildToParent.get(s.id)
                : s.attachedToWeightId;
              const nextAttachedToSpringId = unhookedPointerIds.has(s.id)
                ? undefined
                : s.attachedToSpringId;
              if (!movingStrokeSet.has(s.id)) {
                return hasRelink || unhookedPointerIds.has(s.id)
                  ? {
                      ...s,
                      attachedToWeightId: nextAttachedToWeightId,
                      attachedToSpringId: nextAttachedToSpringId,
                    }
                  : s;
              }
              return {
                ...s,
                attachedToWeightId: nextAttachedToWeightId,
                attachedToSpringId: nextAttachedToSpringId,
                circuitBox: s.circuitBox
                  ? {
                      ...s.circuitBox,
                      cx: s.circuitBox.cx + dx,
                      termY: s.circuitBox.termY + dy,
                    }
                  : undefined,
                points: s.points.map((p) => ({
                  ...p,
                  x: p.x + dx,
                  y: p.y + dy,
                  cx: p.cx !== undefined ? p.cx + dx : undefined,
                  cy: p.cy !== undefined ? p.cy + dy : undefined,
                })),
              };
            });

            if (restoredNaturalSpringCorners) {
              movedStrokes = syncAttachedPointersOnSpring(
                movedStrokes,
                restoredNaturalSpringCorners.springId,
                restoredNaturalSpringCorners.natFreePt
              );
            }

            movedStrokes = adaptCircuitWiresOnComponentMove(
              page.strokes,
              movedStrokes,
              movingStrokeSet,
              dx,
              dy
            );

            const selMathGroupIds = new Set(
              page.strokes
                .filter(
                  (s) =>
                    movingStrokeSet.has(s.id) && s.groupId?.startsWith('math-graph-grp-')
                )
                .map((s) => s.groupId as string)
            );
            const selUserGroupIds = new Set<string>();
            for (const s of page.strokes) {
              if (
                movingStrokeSet.has(s.id) &&
                s.groupId &&
                !s.groupId.startsWith('math-graph-grp-')
              ) {
                selUserGroupIds.add(s.groupId);
              }
            }
            for (const im of page.images || []) {
              if (
                targetImgIdList.includes(im.id) &&
                im.groupId &&
                !im.groupId.startsWith('math-graph-grp-')
              ) {
                selUserGroupIds.add(im.groupId);
              }
            }

            let nextSpringSims = page.springSims || [];
            if (unhookedPointerIds.size > 0) {
              const springsLosingPointer = new Set(
                page.strokes
                  .filter((st) => unhookedPointerIds.has(st.id) && st.attachedToSpringId)
                  .map((st) => st.attachedToSpringId as string)
              );
              if (springsLosingPointer.size > 0) {
                nextSpringSims = nextSpringSims.map((sm) =>
                  springsLosingPointer.has(sm.eqSpringStrokeId)
                    ? { ...sm, hookeMeasurements: [] }
                    : sm
                );
              }
            }
            if (unhookedSpringSimIdToRemove) {
              nextSpringSims = nextSpringSims.filter(
                (sm) => sm.id !== unhookedSpringSimIdToRemove
              );
            } else if (promotedRootForSim) {
              nextSpringSims = nextSpringSims.map((sm) =>
                sm.id === promotedRootForSim!.simId
                  ? { ...sm, massStrokeId: promotedRootForSim!.newRootId }
                  : sm
              );
            }

            const nextForceSims = (page.forceSims || []).map((fs) => {
              const movesPivot =
                Boolean(fs.primaryStrokeId && movingStrokeSet.has(fs.primaryStrokeId)) ||
                Boolean(fs.supportStrokeId && movingStrokeSet.has(fs.supportStrokeId)) ||
                Boolean(fs.secondaryStrokeId && movingStrokeSet.has(fs.secondaryStrokeId));
              if (movesPivot) {
                return {
                  ...fs,
                  originX: fs.originX + dx,
                  originY: fs.originY + dy,
                };
              }
              return fs;
            });

            for (const fs of page.forceSims || []) {
              const movesPivot =
                Boolean(fs.primaryStrokeId && movingStrokeSet.has(fs.primaryStrokeId)) ||
                Boolean(fs.supportStrokeId && movingStrokeSet.has(fs.supportStrokeId)) ||
                Boolean(fs.secondaryStrokeId && movingStrokeSet.has(fs.secondaryStrokeId));
              if (movesPivot && pendulumPhysRef.current[fs.id]) {
                const pSt = pendulumPhysRef.current[fs.id];
                if (pSt.trajectory && pSt.trajectory.length > 0) {
                  pSt.trajectory = pSt.trajectory.map((pt: any) => ({
                    x: pt.x + dx,
                    y: pt.y + dy,
                  }));
                }
              }
            }

            const selRxIdsForMove: string[] = selectedReactionSimIdsRef?.current || [];
            let nextPage: NotePage = {
              ...page,
              atomSims:
                selRxIdsForMove.length > 0
                  ? (page.atomSims || []).map((s) => {
                      if (!selRxIdsForMove.includes(s.id)) return s;
                      const hitRc = atomOverlayHitRef?.current?.reactionCards?.find(
                        (rc: any) => rc.simId === s.id
                      );
                      const baseX = s.reactionBarX ?? hitRc?.cx ?? 400;
                      const baseY = s.reactionBarY ?? hitRc?.topY ?? 90;
                      return {
                        ...s,
                        reactionBarX: baseX + dx,
                        reactionBarY: baseY + dy,
                        mol3DBoxX: s.mol3DBoxX !== undefined ? s.mol3DBoxX + dx : undefined,
                        mol3DBoxY: s.mol3DBoxY !== undefined ? s.mol3DBoxY + dy : undefined,
                        atoms: s.atoms.map((a) => ({ ...a, x: a.x + dx, y: a.y + dy })),
                      };
                    })
                  : page.atomSims,
              texts:
                selMathGroupIds.size > 0 ||
                selUserGroupIds.size > 0 ||
                selectedLassoTextIds.length > 0
                  ? (page.texts || []).map((t) =>
                      (t.groupId &&
                        (selMathGroupIds.has(t.groupId) || selUserGroupIds.has(t.groupId))) ||
                      selectedLassoTextIds.includes(t.id)
                        ? { ...t, x: t.x + dx, y: t.y + dy }
                        : t
                    )
                  : page.texts,
              images: (page.images || []).map((im) =>
                targetImgIdList.includes(im.id) ? { ...im, x: im.x + dx, y: im.y + dy } : im
              ),
              strokes: movedStrokes,
              springSims: nextSpringSims,
              forceSims: nextForceSims,
              activeSpringSimId:
                unhookedSpringSimIdToRemove &&
                page.activeSpringSimId === unhookedSpringSimIdToRemove
                  ? nextSpringSims[0]?.id
                  : page.activeSpringSimId,
            };

            if (unhookedRootId) {
              const remainingChain = getWeightChainIds(nextPage, unhookedRootId);
              const attachedSim = getValidSpringSims(nextPage).find(
                (sm: any) => sm.massStrokeId === unhookedRootId
              );
              if (attachedSim) {
                const eqSp = nextPage.strokes.find(
                  (sp) => sp.id === attachedSim.eqSpringStrokeId
                );
                const prevLen = eqSp
                  ? getSpringTerminalsAndWidthVec(eqSp).length
                  : attachedSim.naturalLengthPx;
                const updatedSim: SpringSimConfig = {
                  ...attachedSim,
                  mass: Math.max(1.0, remainingChain.length * 1.0),
                };
                nextPage = applySpringSimParametersToStrokes(nextPage, updatedSim);
                unhookedAnimToTrigger = {
                  simId: attachedSim.id,
                  fromLengthPx: prevLen,
                };
                unhookedToastMsg = `🪝 Ξεκρεμάστηκε βαρίδιο (έμειναν ${remainingChain.length} — νέα επιμήκυνση Hooke!)`;
              }
            }

            if (!didScheduleUnhook && (unhookedAnimToTrigger || unhookedToastMsg)) {
              didScheduleUnhook = true;
              const animInfo = unhookedAnimToTrigger;
              const toastText = unhookedToastMsg;
              const nextAnim = animInfo
                ? {
                    ...animInfo,
                    startTime: performance.now(),
                  }
                : null;
              if (nextAnim) {
                springSettleAnimRef.current = nextAnim;
              }
              queueMicrotask(() => {
                if (nextAnim) {
                  setSpringSettleAnim(nextAnim);
                }
                if (toastText) {
                  showToast(toastText);
                }
              });
            }

            return nextPage;
          },
          false
        );
        return;
      }

      // Draw Lasso trajectory directly on overlay canvas
      const poly = lassoPolygonRef.current;

      // Rectangular Marquee Selection mode: drag diagonally from start point to current point
      if (lassoModeRef.current === 'rect') {
        const startPt = poly[0] || latestPt;
        const curPt = latestPt;
        const dragDist = Math.hypot(curPt.x - startPt.x, curPt.y - startPt.y);
        if (dragDist < 8) {
          lassoPolygonRef.current = [startPt, curPt];
        } else {
          const minX = Math.min(startPt.x, curPt.x);
          const maxX = Math.max(startPt.x, curPt.x);
          const minY = Math.min(startPt.y, curPt.y);
          const maxY = Math.max(startPt.y, curPt.y);
          lassoPolygonRef.current = [
            startPt,
            { x: minX, y: minY },
            { x: maxX, y: minY },
            { x: maxX, y: maxY },
            { x: minX, y: maxY },
          ];
          const ctx = activeCtxRef.current;
          const c = activeCanvasRef.current;
          if (ctx && c) {
            ctx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);
            ctx.clearRect(0, 0, c.width / CANVAS_DPR, c.height / CANVAS_DPR);
            ctx.save();
            ctx.fillStyle = 'rgba(34, 197, 94, 0.07)';
            ctx.fillRect(minX, minY, maxX - minX, maxY - minY);
            ctx.strokeStyle = '#22c55e';
            ctx.lineWidth = 1.75;
            ctx.setLineDash([7, 7]);
            ctx.strokeRect(minX, minY, maxX - minX, maxY - minY);
            ctx.setLineDash([]);
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = '#22c55e';
            ctx.lineWidth = 1.8;
            for (const corner of [startPt, curPt]) {
              ctx.beginPath();
              ctx.arc(corner.x, corner.y, 4.2, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            }
            ctx.restore();
          }
        }
        return;
      }

      for (const ce of coalesced) {
        const rawPt = getCanvasPointFromNative(ce.clientX, ce.clientY, ce.pressure);
        if (poly.length === 0 || distance(poly[poly.length - 1], rawPt) >= 0.8) {
          poly.push({ x: rawPt.x, y: rawPt.y });
        }
      }

      let pathLen = 0;
      let maxDistFromStart = 0;
      for (let i = 1; i < poly.length; i++) {
        pathLen += distance(poly[i - 1], poly[i]);
        const d0 = distance(poly[i], poly[0]);
        if (d0 > maxDistFromStart) maxDistFromStart = d0;
      }

      // Auto-close Lasso ONLY after first moving away from the start (maxDistFromStart >= 65px & pathLen >= 160px)
      // and then returning very close (<= 18px) to the start point!
      if (
        maxDistFromStart >= 65 &&
        pathLen >= 160 &&
        poly.length >= 12 &&
        distance(poly[poly.length - 1], poly[0]) <= 18
      ) {
        finalizeLassoSelection([...poly], e.shiftKey);
        return;
      }

      const ctx = activeCtxRef.current;
      const c = activeCanvasRef.current;
      if (ctx && c && poly.length >= 1) {
        ctx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);
        ctx.clearRect(0, 0, c.width / CANVAS_DPR, c.height / CANVAS_DPR);
        ctx.save();
        // Bright Green (#22c55e) thinner dashed Lasso line with wider, clearly visible gaps ([8, 9]) and NO fill!
        ctx.strokeStyle = '#22c55e';
        ctx.lineWidth = 1.65;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.setLineDash([8, 9]);
        if (poly.length > 1) {
          ctx.beginPath();
          ctx.moveTo(poly[0].x, poly[0].y);
          for (let i = 1; i < poly.length; i++) {
            ctx.lineTo(poly[i].x, poly[i].y);
          }
          ctx.stroke();
        }

        // Draw bright-green start-point target ring so the user sees where the Lasso started
        ctx.setLineDash([]);
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#22c55e';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(poly[0].x, poly[0].y, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      return;
    }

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
      // Live magnetic endpoint snap + visual ring for the END point while drawing lines/arrows/quarter-circles
      const isLineLikeDraw =
        snappedCurrentStrokeRef.current?.shapeType === 'line' ||
        (activeTool === 'shape' &&
          (shapePreset === 'line' ||
            shapePreset === 'arrow' ||
            shapePreset === 'double-arrow' ||
            shapePreset === 'quarter-circle' ||
            shapePreset === 'auto'));
      let endSnapHit: { x: number; y: number; strokeId: string; endIdx: 0 | 1; dist: number } | null = null;
      if (isLineLikeDraw && currentStrokePtsRef.current.length >= 2) {
        const startPtDraw = currentStrokePtsRef.current[0];
        if (distance(startPtDraw, latestPt) >= 16) {
          const candHit = findNearestStrokeEndpoint(latestPt, activePage.strokes, 14, true);
          if (candHit && distance(startPtDraw, candHit) >= 14) {
            endSnapHit = candHit;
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
