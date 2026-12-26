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


import type { createCanvasPointerMoveHandlerCtx } from "./handleCanvasPointerMove";

interface AxisBounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

function getStrokeAxisBounds(s: StrokeObject | undefined): AxisBounds | null {
  if (!s || !s.points || s.points.length < 2) return null;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of s.points) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const w = maxX - minX;
  const h = maxY - minY;
  if (!Number.isFinite(w) || !Number.isFinite(h) || w < 2 || h < 2) return null;
  return { x: minX, y: minY, w, h };
}

export function createPointerMoveSelectionTransform(ctx: createCanvasPointerMoveHandlerCtx) {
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
    if (activeTool !== 'lasso' && !selectionTransformRef.current) {
      return false;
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
            return true;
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
            return true;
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
          return true;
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
            const cornerObjSnapT = e.altKey
              ? 0
              : Math.min(1.6, 1.6 / Math.pow(Math.max(0.5, zoomRef.current || 1), 1.25));
            const tryScaleCandidate = (
              candVal: number,
              curVal: number,
              anchorVal: number,
              targetVal: number,
              maxAllowedDiff = cornerObjSnapT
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
              return true;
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
            return true;
          }

          const tfAny = tf as any;
          if (!tfAny.origTextStateMap) {
            tfAny.origTextStateMap = {};
            tfAny.cumTextScale = 1;
          }
          tfAny.cumTextScale = (tfAny.cumTextScale || 1) * scaleFactor;
          const cumTextScale: number = tfAny.cumTextScale;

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
                          const origMap = tfAny.origTextStateMap as Record<
                            string,
                            { x: number; y: number; fontSize: number; boxWidth?: number }
                          >;
                          if (!origMap[t.id]) {
                            origMap[t.id] = {
                              x: t.x,
                              y: t.y,
                              fontSize: t.fontSize,
                              boxWidth: t.boxWidth,
                            };
                          }
                          const orig = origMap[t.id];
                          const isTblTxt = t.id.startsWith('txt-tbl-');
                          // For table texts, compute position, width & fontSize directly from the table's outer frame bounds (0% drift!)
                          if (isTblTxt && t.groupId) {
                            const outerStroke = page.strokes.find(
                              (s) => s.groupId === t.groupId && s.id.endsWith('-outer')
                            );
                            const curOuter = getStrokeAxisBounds(outerStroke);
                            if (curOuter) {
                              if (!tfAny.origTableOuterMap) tfAny.origTableOuterMap = {};
                              if (!tfAny.origTableOuterMap[t.groupId]) {
                                tfAny.origTableOuterMap[t.groupId] = { ...curOuter };
                              }
                              const origOuter: AxisBounds = tfAny.origTableOuterMap[t.groupId];
                              const nextOuter: AxisBounds = {
                                x: tf.anchorX + (curOuter.x - tf.anchorX) * scaleFactor,
                                y: tf.anchorY + (curOuter.y - tf.anchorY) * scaleFactor,
                                w: curOuter.w * scaleFactor,
                                h: curOuter.h * scaleFactor,
                              };
                              const exactSX = nextOuter.w / Math.max(1, origOuter.w);
                              const exactSY = nextOuter.h / Math.max(1, origOuter.h);
                              const exactFontScale = Math.min(exactSX, exactSY);
                              const nextFontSize = Math.max(
                                6,
                                Math.min(180, Number((orig.fontSize * exactFontScale).toFixed(2)))
                              );
                              const relX = (orig.x - origOuter.x) / Math.max(1, origOuter.w);
                              const origCenterY = orig.y + orig.fontSize * 0.7;
                              const relCY = (origCenterY - origOuter.y) / Math.max(1, origOuter.h);
                              const nextX = nextOuter.x + relX * nextOuter.w;
                              const nextY = nextOuter.y + relCY * nextOuter.h - nextFontSize * 0.7;
                              const nextBoxWidth = orig.boxWidth
                                ? Math.max(16, Number((orig.boxWidth * exactSX).toFixed(1)))
                                : undefined;
                              return {
                                ...t,
                                x: nextX,
                                y: nextY,
                                fontSize: nextFontSize,
                                boxWidth: nextBoxWidth,
                                boxHeight: undefined,
                              };
                            }
                          }
                          const padLeft = isTblTxt ? 0 : 12;
                          const padTop = isTblTxt ? 0 : 6;
                          const nextFontSize = Math.max(
                            6,
                            Math.min(240, Number((orig.fontSize * cumTextScale).toFixed(2)))
                          );
                          return {
                            ...t,
                            x: tf.anchorX + (orig.x + padLeft - tf.anchorX) * cumTextScale - padLeft,
                            y: tf.anchorY + (orig.y + padTop - tf.anchorY) * cumTextScale - padTop,
                            fontSize: nextFontSize,
                            boxWidth: orig.boxWidth
                              ? Math.max(16, Number((orig.boxWidth * cumTextScale).toFixed(1)))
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
          return true;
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
          return true;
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
              const curZoom = Math.max(0.5, zoomRef.current || 1);
              const PAGE_EDGE_SNAP = e.altKey ? 0 : selImagesList.length > 0 ? 20 : 12;
              const SNAP_T = e.altKey
                ? 0
                : Math.min(1.6, 1.6 / Math.pow(curZoom, 1.25));
              if (tf.mode === 'scale-x') {
                const candMinX = tf.anchorX + (curBox.minX - tf.anchorX) * scaleFactor;
                const candMaxX = tf.anchorX + (curBox.maxX - tf.anchorX) * scaleFactor;
                const candCx = (candMinX + candMaxX) / 2;
                let bestDiffX = Infinity;
                let snappedScaleX: number | null = null;
                const trySnapX = (candVal: number, curVal: number, targetVal: number, maxDiff = SNAP_T) => {
                  const diff = Math.abs(candVal - targetVal);
                  const denom = curVal - tf.anchorX;
                  if (diff <= maxDiff && diff < bestDiffX && Math.abs(denom) > 8) {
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

                if (snappedScaleX === null && SNAP_T > 0 && refBoxes.length > 0) {
                  for (const ref of refBoxes) {
                    for (const refX of [ref.minX, ref.cx, ref.maxX]) {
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
                let bestDiffY = Infinity;
                let snappedScaleY: number | null = null;
                const trySnapY = (candVal: number, curVal: number, targetVal: number, maxDiff = SNAP_T) => {
                  const diff = Math.abs(candVal - targetVal);
                  const denom = curVal - tf.anchorY;
                  if (diff <= maxDiff && diff < bestDiffY && Math.abs(denom) > 8) {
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

                if (snappedScaleY === null && SNAP_T > 0 && refBoxes.length > 0) {
                  for (const ref of refBoxes) {
                    for (const refY of [ref.minY, ref.cy, ref.maxY]) {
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
            return true;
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

          const tfStretchAny = tf as any;
          if (!tfStretchAny.origStretchTextMap) {
            tfStretchAny.origStretchTextMap = {};
            tfStretchAny.cumStretchX = 1;
            tfStretchAny.cumStretchY = 1;
          }
          if (isWholeCircuitSideStretch || tf.mode === 'scale-x') {
            tfStretchAny.cumStretchX = (tfStretchAny.cumStretchX || 1) * scaleFactor;
          }
          if (isWholeCircuitSideStretch || tf.mode === 'scale-y') {
            tfStretchAny.cumStretchY = (tfStretchAny.cumStretchY || 1) * scaleFactor;
          }
          const cumSX: number = tfStretchAny.cumStretchX || 1;
          const cumSY: number = tfStretchAny.cumStretchY || 1;
          const stretchPointFromOrig = (px: number, py: number) => {
            const dx = px - tf.anchorX;
            const dy = py - tf.anchorY;
            const lx = (dx * cosF + dy * sinF) * cumSX;
            const ly = (-dx * sinF + dy * cosF) * cumSY;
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
              const selUserGroupIds = new Set(
                page.strokes
                  .filter(
                    (s) =>
                      expandedSideStretchSet.has(s.id) &&
                      s.groupId &&
                      !s.groupId.startsWith('math-graph-grp-')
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
              const isCircuitsSimOpen = Boolean(
                showSimulationPanel && simActiveCategory === 'circuits'
              );
              const rawAdaptedStrokes =
                isCircuitsSimOpen &&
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
                  selMathGroupIds.size > 0 ||
                  selUserGroupIds.size > 0 ||
                  selectedLassoTextIds.length > 0
                    ? (page.texts || []).map((t) => {
                        if (t.groupId && selMathGroupIds.has(t.groupId)) {
                          const sp = stretchPoint(t.x + 10, t.y + 8);
                          return { ...t, x: sp.x - 10, y: sp.y - 8 };
                        }
                        if (
                          selectedLassoTextIds.includes(t.id) ||
                          (t.groupId &&
                            !t.groupId.startsWith('math-graph-grp-') &&
                            selUserGroupIds.has(t.groupId))
                        ) {
                          const origMap = tfStretchAny.origStretchTextMap as Record<
                            string,
                            { x: number; y: number; fontSize: number; boxWidth?: number }
                          >;
                          if (!origMap[t.id]) {
                            origMap[t.id] = {
                              x: t.x,
                              y: t.y,
                              fontSize: t.fontSize,
                              boxWidth: t.boxWidth,
                            };
                          }
                          const orig = origMap[t.id];
                          // For table texts during side-stretch (scale-x / scale-y), sync directly to the stretched outer frame bounds
                          // and scale fontSize smoothly with Math.min(exactSX, exactSY) so text NEVER overflows or wraps awkwardly!
                          if (t.id.startsWith('txt-tbl-') && t.groupId) {
                            const origOuterStroke = page.strokes.find(
                              (s) => s.groupId === t.groupId && s.id.endsWith('-outer')
                            );
                            const stretchedOuterStroke = adaptedStrokes.find(
                              (s) => s.groupId === t.groupId && s.id.endsWith('-outer')
                            );
                            const curOuter = getStrokeAxisBounds(origOuterStroke);
                            const nextOuter = getStrokeAxisBounds(stretchedOuterStroke);
                            if (curOuter && nextOuter) {
                              if (!tfStretchAny.origTableOuterMap) tfStretchAny.origTableOuterMap = {};
                              if (!tfStretchAny.origTableOuterMap[t.groupId]) {
                                tfStretchAny.origTableOuterMap[t.groupId] = { ...curOuter };
                              }
                              const origOuter: AxisBounds = tfStretchAny.origTableOuterMap[t.groupId];
                              const exactSX = nextOuter.w / Math.max(1, origOuter.w);
                              const exactSY = nextOuter.h / Math.max(1, origOuter.h);
                              const exactFontScale = Math.min(exactSX, exactSY);
                              const nextFontSize = Math.max(
                                6,
                                Math.min(180, Number((orig.fontSize * exactFontScale).toFixed(2)))
                              );
                              const relX = (orig.x - origOuter.x) / Math.max(1, origOuter.w);
                              const origCenterY = orig.y + orig.fontSize * 0.7;
                              const relCY = (origCenterY - origOuter.y) / Math.max(1, origOuter.h);
                              const nextX = nextOuter.x + relX * nextOuter.w;
                              const nextY = nextOuter.y + relCY * nextOuter.h - nextFontSize * 0.7;
                              const nextBoxWidth = orig.boxWidth
                                ? Math.max(16, Number((orig.boxWidth * exactSX).toFixed(1)))
                                : undefined;
                              return {
                                ...t,
                                x: nextX,
                                y: nextY,
                                fontSize: nextFontSize,
                                boxWidth: nextBoxWidth,
                                boxHeight: undefined,
                              };
                            }
                          }
                          const halfTextH = orig.fontSize * 0.72;
                          if (orig.boxWidth) {
                            const pLeft = stretchPointFromOrig(orig.x, orig.y + halfTextH);
                            const pRight = stretchPointFromOrig(
                              orig.x + orig.boxWidth,
                              orig.y + halfTextH
                            );
                            const nextX = Math.min(pLeft.x, pRight.x);
                            const nextY = (pLeft.y + pRight.y) * 0.5 - halfTextH;
                            const nextBoxWidth = Math.max(
                              16,
                              Number(Math.hypot(pRight.x - pLeft.x, pRight.y - pLeft.y).toFixed(1))
                            );
                            return {
                              ...t,
                              x: nextX,
                              y: nextY,
                              boxWidth: nextBoxWidth,
                              boxHeight: undefined,
                            };
                          }
                          const sp = stretchPointFromOrig(orig.x + 10, orig.y + halfTextH);
                          return {
                            ...t,
                            x: sp.x - 10,
                            y: sp.y - halfTextH,
                          };
                        }
                        return t;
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
          return true;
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
            const curZoom = Math.max(0.5, zoomRef.current || 1);
            // Zoom-aware fine snap: stays helpful at 100% zoom, shrinks smoothly when zoomed in
            // (200%-500%) so sub-pixel alignment never jumps past target; Alt/Option disables snap.
            const SNAP_T = e.altKey
              ? 0
              : isPureTextLassoMove
              ? Math.min(3.5, 3.5 / curZoom)
              : Math.min(1.6, 1.6 / Math.pow(curZoom, 1.25));
            const PAGE_CENTER_SNAP_T = e.altKey ? 0 : Math.min(6.0, 6.0 / curZoom);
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
                // Left / Right edge snaps (including center axis ref.cx for exact wire-to-component alignment)
                for (const sx of [candMinX, candMaxX]) {
                  for (const rx of [ref.minX, ref.cx, ref.maxX]) {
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
                // Top / Bottom edge snaps (including center axis ref.cy for exact wire-to-resistor alignment)
                for (const sy of [candMinY, candMaxY]) {
                  for (const ry of [ref.minY, ref.cy, ref.maxY]) {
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

          if (
            showSimulationPanel &&
            simActiveCategory === 'circuits' &&
            targetStrokeIdList.length > 0 &&
            targetImgIdList.length === 0
          ) {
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
            const isCircuitsSimOpen = Boolean(
              showSimulationPanel && simActiveCategory === 'circuits'
            );
            const movingStrokeSet = new Set<string>(
              isCircuitsSimOpen
                ? expandWholeCircuitStrokeIds(page, targetStrokeIdList)
                : targetStrokeIdList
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

            if (isCircuitsSimOpen) {
              movedStrokes = adaptCircuitWiresOnComponentMove(
                page.strokes,
                movedStrokes,
                movingStrokeSet,
                dx,
                dy
              );
            }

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
        return true;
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
        return true;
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
        return true;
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
      return true;
    }


    return false;
  };
}
