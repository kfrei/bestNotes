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
import { applyNodeMirrorSymmetryOnDrag, getNodeMirrorAxis } from "../nodes/nodeMirrorSymmetry";
import type { Notebook } from "../../types/note";


import type { createCanvasPointerMoveHandlerCtx } from "./handleCanvasPointerMove";

export function createPointerMoveNodeAndCrop(ctx: createCanvasPointerMoveHandlerCtx) {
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


  return (e: React.PointerEvent<HTMLCanvasElement>, latestPt: BezierPoint, coalesced: PointerEvent[]): boolean => {
    if (!(imageCropMode !== 'none' && selectedImageId) && !(activeTool === 'direct-node' && activeNodeStrokeId && draggingNodeIdx)) {
      return false;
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
          return true;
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
          return true;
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
      return true;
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
            const mirrorAxisActive = getNodeMirrorAxis() !== 'off';
            if (!mirrorAxisActive && ellipseCircleRecenter && (s.shapeType === 'ellipse' || s.shapeType === 'circle') && newPts.length === 4) {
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
              s.shapeType === 'polygon' ||
              s.shapeType === 'cuboid' ||
              s.shapeType === 'cylinder' ||
              s.shapeType === 'sphere' ||
              s.shapeType === 'pyramid' ||
              s.shapeType === 'resistor' ||
              s.shapeType === 'spring';
            if (mirrorAxisActive) {
              applyNodeMirrorSymmetryOnDrag({
                stroke: s,
                newPts,
                dragIdx: draggingNodeIdx.index,
                isControl: Boolean(draggingNodeIdx.isControl),
                handleSide: draggingNodeIdx.handleSide,
                isClosedPoly,
              });
            }
            if (isClosedPoly && draggingNodeIdx.index === 0 && newPts.length > 1) {
              const syncedZero = newPts[0];
              newPts[newPts.length - 1] = {
                ...newPts[newPts.length - 1],
                x: syncedZero.x,
                y: syncedZero.y,
                inDx: syncedZero.inDx,
                inDy: syncedZero.inDy,
                outDx: syncedZero.outDx,
                outDy: syncedZero.outDy,
                smooth: syncedZero.smooth,
                twist: syncedZero.twist,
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
      return true;
    }


    return false;
  };
}
