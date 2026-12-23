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

export function createPointerMoveSimulations(ctx: createCanvasPointerMoveHandlerCtx) {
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


  return (e: React.PointerEvent<HTMLCanvasElement>, latestPt: BezierPoint): boolean => {
    // Fast 0-allocation guard for 120Hz Apple Pencil drawing
    if (
      !draggingAtomHandleRef.current &&
      !draggingForceHandleRef.current &&
      !draggingSpringAmpHandleRef.current &&
      !draggingSpringGraphResizeRef.current &&
      !draggingSpringGraphRef.current &&
      !draggingGravityGraphResizeRef?.current &&
      !draggingGravityGraphRef?.current &&
      !draggingSpringMassRef.current &&
      !draggingProposalCornerRef.current &&
      !mathGraphDragRef.current &&
      !waveGuideDragRef.current
    ) {
      if (!heatSim.handlePointerMove(latestPt.x, latestPt.y)) return false;
      return true;
    }
    // 0-heat. Interactive Heat & Thermodynamics Simulation Move / Drag:
    if (heatSim.handlePointerMove(latestPt.x, latestPt.y)) {
      wakeSimCanvas();
      return true;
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
      return true;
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
        return true;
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
        return true;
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
        return true;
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
        return true;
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
        return true;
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
        return true;
      }

      if (dragF.kind === 'pendulum-bob') {
        if (!dragF.hasMoved && Math.hypot(latestPt.x - dragF.startX, latestPt.y - dragF.startY) <= 6) {
          return true;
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
        return true;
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
      wakeSimCanvas?.();
      return true;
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
      return true;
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
      return true;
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
      return true;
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
      return true;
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
      wakeSimCanvas?.();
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
      return true;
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
        return true;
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
      return true;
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
      return true;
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
      return true;
    }


    return false;
  };
}
