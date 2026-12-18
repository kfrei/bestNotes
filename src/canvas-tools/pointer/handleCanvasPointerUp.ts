import React from "react";
import { BezierPoint, FillStyleType, StrokeObject, TapeObject, ToolType, getPageLogicalHeight, getPageLogicalWidth } from "../../types/note";
import { computeFreehandKeyNodeIndices, createPhysicsStencilStrokes, distance, isScribbleEraseGesture, recognizeAndSnapShape, smoothStrokeToBezier, tryMatchShadowCornerOnBox, tryMatchSphereEquatorOnCircle } from "../../utils/geometryAndAlgorithms";
import { getPeriodicElementByZ } from "../../utils/periodicTableData";
import { sliceShapeWithPath } from "../../utils/shapeSliceOps";
import { splitWiresAndSyncPageSims, toggleSwitchStrokeGroup } from "../../simulations";
import { syncSpringSimsAfterMassTransform } from "../../simulations/modules/springs/springSupportGeometry";
import { trackFeatureUse } from "../../utils/featureUsageTracker";
import {
  detectCrossPageDropTarget,
  transferCanvasObjectsAcrossPages,
} from "../selection/crossPageTransfer";
import { clearLockedMirrorDrag } from "../nodes/nodeMirrorSymmetry";
import type { NotePage, Notebook } from "../../types/note";

export interface createCanvasPointerUpHandlerCtx {
  activeNotebookLiveRef: React.MutableRefObject<Notebook>;
  activePage: NotePage;
  getStrokeBounds: (stroke: StrokeObject) => { minX: number; minY: number; maxX: number; maxY: number };
  selectedImageId: string | null;
  selectedImageIds: string[];
  selectedLassoTextIds: string[];
  selectedStrokeIds: string[];
  setSelectedImageIds: React.Dispatch<React.SetStateAction<string[]>>;
  setSelectedLassoTextIds: React.Dispatch<React.SetStateAction<string[]>>;
  setSelectedStrokeIds: React.Dispatch<React.SetStateAction<string[]>>;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createCanvasPointerUpHandler(ctx: createCanvasPointerUpHandlerCtx) {
  const {
    activeDrawingPageIndexRef,
    activeLayerId,
    activeNotebookLiveRef,
    activePage,
    activePageIndex,
    activePointerIdRef,
    activePointerTypeRef,
    activeTool,
    applySideEdgeCropToImage,
    applyTightLassoCropToImage,
    arrowEnd,
    attachMassToSpringAndCreateEquilibriumClone,
    attachPointerToSpring,
    attachWeightToWeightChain,
    bondAtomsByElectronDrag,
    cancelAddNodeLongPress,
    cancelLaserTimers,
    cancelNodeMagnetTimer,
    clearActiveOverlay,
    clearGlobalLaserCanvas,
    commitLiveEraserStateIfNeeded,
    currentStrokePtsRef,
    doubleTapEmptyEraserEnabled,
    draggingAngleArmRef,
    draggingAtomHandleRef,
    draggingForceHandleRef,
    draggingGravityGraphRef,
    draggingGravityGraphResizeRef,
    draggingProposalCornerRef,
    draggingSpringAmpHandleRef,
    draggingSpringGraphRef,
    draggingSpringGraphResizeRef,
    draggingSpringMassRef,
    drawStrokeOnContext,
    endpointSnapHoverRef,
    endpointTapDownRef,
    fillGradient,
    fillStyle,
    fillTransparency,
    finalizeLassoSelection,
    findSelectableObjectAtPagePoint,
    flushPendingSimDragCommit,
    focusAndPlaceCaretInTextBox,
    getActiveAtomSim,
    getNextPageZOrder,
    getSpringTerminalsAndWidthVec,
    getStrokeBounds,
    getTextCaretAndWordAtPoint,
    getValidSpringSims,
    getWeightChainIds,
    getWeightChainRootId,
    handleAtomSimAction,
    heatSim,
    holdAnchorPtRef,
    holdTimerRef,
    holdToSnapEnabled,
    imageCropMode,
    isDraggingSelectionRef,
    isDrawingRef,
    isPagePointOnTextGlyphs,
    isPointNearStroke,
    isShapeWithoutNodes,
    isTvReceiverModeRef,
    knifeCutPtsRef,
    knifeCutTargetId,
    laserClearTimerRef,
    laserFadeRafRef,
    laserStrokesRef,
    lassoPolygonRef,
    lastCreatedShapeIdsRef,
    lastEndpointTapRef,
    lastEraserPtRef,
    lastHoldMoveTimeRef,
    lastNonEraserToolRef,
    lastPenActivityTimeRef,
    lastPenLiftTimeRef,
    lastRawCanvasPtRef,
    lastRealPenStrokeEndTimeRef,
    lastStationaryPenTapRef,
    lastTextTapRef,
    lineStyle,
    liveTvSenderRef,
    mathGraphDragRef,
    penSubType,
    penTapTrackRef,
    pendingPhysicsMagnetRef,
    pendulumPhysRef,
    renderLaserOverlay,
    renderStaticSceneRef,
    rulerState,
    scheduleCoalescedStaticRender,
    scribbleToEraseEnabled,
    selectedImageId,
    selectedImageIds,
    selectedLassoTextIds,
    selectedStrokeIds,
    selectionTransformRef,
    setActiveAngleEditor,
    setActiveNodeStrokeId,
    setActiveTool,
    setCropPolygonPts,
    setDraggingNodeIdx,
    setImageCropMode,
    setKnifeCutTargetId,
    setNodeMagnetState,
    setPendulumStopwatchElapsedMs,
    setPendulumStopwatchRunning,
    setSelectedImageId,
    setSelectedImageIds,
    setSelectedLassoTextIds,
    setSelectedReactionSimId,
    setSelectedStrokeIds,
    setSelectedTextId,
    setShowToolSubBar,
    setSpringGraphClearTick,
    shapePreset,
    shapeSliceStyle,
    showPendulumStopwatch,
    showSimulationPanel,
    showToast,
    simActiveCategory,
    snappedCurrentStrokeRef,
    staticCanvasRef,
    staticPageRenderCacheRef,
    strokeColor,
    strokeWidth,
    suppressNextUndoRecordRef,
    tryMatchManualArrowheadOnLine,
    unhookingDragStrokeIdsRef,
    updateActivePage,
    waveGuideColor,
    waveGuideDragRef,
    withSuppressedUndo,
    CANVAS_DPR
  } = ctx;

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    // Ignore palm/finger pointerup or pointercancel events while Apple Pencil (or another active pointerId) is drawing!
    if (activePointerIdRef.current !== null && e.pointerId !== activePointerIdRef.current) return;

    if (e.pointerType === 'pen') {
      lastPenActivityTimeRef.current = performance.now();
    }
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore pointer capture release errors
    }

    activePointerIdRef.current = null;
    activePointerTypeRef.current = null;

    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    cancelAddNodeLongPress();
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    flushPendingSimDragCommit();

    // 0-knife. Complete 1-shot Shape Knife Cut with full Undo-First Guarantee!
    if (knifeCutTargetId && knifeCutPtsRef.current.length > 0) {
      const cutPts = [...knifeCutPtsRef.current];
      knifeCutPtsRef.current = [];
      clearActiveOverlay();
      const targetId = knifeCutTargetId;
      setKnifeCutTargetId(null);
      const target = activePage.strokes.find((s) => s.id === targetId);
      if (target && cutPts.length >= 2) {
        const baseZ = Math.max(target.zOrder ?? 0, getNextPageZOrder(activePage));
        const pieces = sliceShapeWithPath(target, cutPts, baseZ, shapeSliceStyle);
        if (pieces.length >= 2) {
          suppressNextUndoRecordRef.current = false;
          updateActivePage(
            (page) => ({
              ...page,
              strokes: [...page.strokes.filter((s) => s.id !== target.id), ...pieces],
            }),
            true
          );
          setSelectedStrokeIds(pieces.map((p) => p.id));
          showToast(`✂️ Το σχήμα κόπηκε σε ${pieces.length} ανεξάρτητα κομμάτια!`);
        } else {
          showToast('ℹ️ Η γραμμή κοπής πρέπει να διαπερνά το σχήμα για να το χωρίσει!');
        }
      }
      return;
    }

    if (draggingAngleArmRef.current) {
      draggingAngleArmRef.current = null;
      isDrawingRef.current = false;
      activePointerIdRef.current = null;
      activePointerTypeRef.current = null;
      setActiveAngleEditor((prev: any) => (prev ? { ...prev, draggingArm: null } : prev));
      return;
    }

    if (heatSim.handlePointerUp()) {
      renderStaticSceneRef.current();
      return;
    }

    if (draggingAtomHandleRef.current) {
      const finishedAtomDrag = draggingAtomHandleRef.current;
      draggingAtomHandleRef.current = null;
      if (
        finishedAtomDrag.kind === 'reaction-card-move' &&
        finishedAtomDrag.pendingButtonAction &&
        Math.hypot(
          finishedAtomDrag.curX - finishedAtomDrag.startX,
          finishedAtomDrag.curY - finishedAtomDrag.startY
        ) <= 18
      ) {
        const targetSim =
          (activePage.atomSims || []).find((s) => s.id === finishedAtomDrag.simId) ||
          getActiveAtomSim(activePage);
        withSuppressedUndo(() => handleAtomSimAction(targetSim, finishedAtomDrag.pendingButtonAction!));
        return;
      }
      if (finishedAtomDrag.kind === 'valence-electron') {
        const targetSim = (activePage.atomSims || []).find(
          (s) => s.id === finishedAtomDrag.simId
        );
        if (targetSim) {
          for (const cand of targetSim.atoms) {
            if (cand.id === finishedAtomDrag.atomId) continue;
            const el = getPeriodicElementByZ(cand.z);
            const candR =
              cand.outerRadiusPx || Math.min(115, 44 + el.shells.length * 18);
            if (
              Math.hypot(
                finishedAtomDrag.curX - cand.x,
                finishedAtomDrag.curY - cand.y
              ) <=
              candR + 38
            ) {
              bondAtomsByElectronDrag(
                finishedAtomDrag.simId,
                finishedAtomDrag.atomId,
                cand.id
              );
              showToast('⚡ Δημιουργήθηκε χημικός δεσμός μεταξύ των δύο ατόμων!');
              break;
            }
          }
        }
      }
      return;
    }

    if (draggingForceHandleRef.current) {
      const finishedForceDrag = draggingForceHandleRef.current;
      draggingForceHandleRef.current = null;
      setNodeMagnetState(null);
      if (
        (finishedForceDrag.kind === 'origin' || finishedForceDrag.kind === 'free-vec-origin') &&
        finishedForceDrag.magnetTargetStrokeId
      ) {
        const fSim = (activePage.forceSims || []).find((f) => f.id === finishedForceDrag.simId);
        const draggedVecId =
          finishedForceDrag.kind === 'free-vec-origin'
            ? finishedForceDrag.strokeId
            : fSim?.primaryStrokeId;
        const targetStroke = activePage.strokes.find(
          (s) => s.id === finishedForceDrag.magnetTargetStrokeId
        );
        const existingSimOnTargetSp =
          targetStroke?.shapeType === 'spring'
            ? getValidSpringSims(activePage).find(
                (sm: any) =>
                  sm.eqSpringStrokeId === targetStroke.id ||
                  sm.naturalSpringStrokeId === targetStroke.id
              )
            : undefined;
        if (
          draggedVecId &&
          draggedVecId !== finishedForceDrag.magnetTargetStrokeId &&
          targetStroke?.shapeType === 'spring' &&
          existingSimOnTargetSp
        ) {
          withSuppressedUndo(() => {
            if (fSim) {
              updateActivePage(
                (p) => ({
                  ...p,
                  forceSims: (p.forceSims || []).filter((f) => f.id !== fSim.id),
                  activeForceSimId: p.activeForceSimId === fSim.id ? undefined : p.activeForceSimId,
                }),
                false
              );
            }
            attachPointerToSpring(targetStroke.id, draggedVecId);
          });
          renderStaticSceneRef.current();
          return;
        }
      }
      if (finishedForceDrag.kind === 'pendulum-bob') {
        const fSim = (activePage.forceSims || []).find((f) => f.id === finishedForceDrag.simId);
        const pState = pendulumPhysRef.current[finishedForceDrag.simId];
        if (fSim && pState) {
          const curA = pState.ang;
          const absA = Math.abs(curA);
          const wasSimpleClick = !finishedForceDrag.hasMoved;

          if (wasSimpleClick) {
            if (fSim.isPaused && absA > 0.02) {
              // 1-Click on displaced pendulum bob -> Start oscillation!
              pState.av = 0;
              pState.lastTime = performance.now();
              pState.maxAngleRad = absA;
              if (showPendulumStopwatch) {
                setPendulumStopwatchRunning(true);
              }
              updateActivePage(
                (p) => ({
                  ...p,
                  forceSims: (p.forceSims || []).map((f) =>
                    f.id === fSim.id
                      ? {
                          ...f,
                          isPaused: false,
                          pendulumAngleRad: curA,
                          pendulumInitialAngleRad: curA,
                          pendulumMaxAngleRad: absA,
                          angleDeg: Math.round((absA * 180) / Math.PI),
                        }
                      : f
                  ),
                }),
                false
              );
            } else if (!fSim.isPaused) {
              // 1-Click on swinging pendulum bob -> Pause oscillation at current position!
              pState.av = 0;
              pState.lastTime = performance.now();
              if (showPendulumStopwatch) {
                setPendulumStopwatchRunning(false);
              }
              updateActivePage(
                (p) => ({
                  ...p,
                  forceSims: (p.forceSims || []).map((f) =>
                    f.id === fSim.id
                      ? {
                          ...f,
                          isPaused: true,
                          pendulumAngleRad: curA,
                        }
                      : f
                  ),
                }),
                false
              );
            }
          } else {
            pState.av = 0;
            pState.lastTime = performance.now();
            // After dragging to an extreme position:
            // If the pendulum stopwatch is open, releasing starts oscillation & stopwatch;
            // otherwise hold at the extreme position (isPaused: true) so a single click on the bob starts it!
            const shouldStayPaused = !showPendulumStopwatch;
            if (absA > 0.04) {
              pState.maxAngleRad = absA;
              if (showPendulumStopwatch) {
                setPendulumStopwatchElapsedMs(0);
                setPendulumStopwatchRunning(true);
              }
              updateActivePage(
                (p) => ({
                  ...p,
                  forceSims: (p.forceSims || []).map((f) =>
                    f.id === fSim.id
                      ? {
                          ...f,
                          isPaused: shouldStayPaused,
                          pendulumAngleRad: curA,
                          pendulumInitialAngleRad: curA,
                          pendulumMaxAngleRad: absA,
                          angleDeg: Math.round((absA * 180) / Math.PI),
                        }
                      : f
                  ),
                }),
                false
              );
            } else {
              // Snapped and locked at vertical equilibrium (θ = 0)
              pState.ang = 0;
              pState.av = 0;
              pState.maxAngleRad = 0;
              if (showPendulumStopwatch) {
                setPendulumStopwatchRunning(false);
                setPendulumStopwatchElapsedMs(0);
              }
              updateActivePage(
                (p) => ({
                  ...p,
                  forceSims: (p.forceSims || []).map((f) =>
                    f.id === fSim.id
                      ? {
                          ...f,
                          isPaused: true,
                          pendulumAngleRad: 0,
                          pendulumInitialAngleRad: 0,
                          pendulumMaxAngleRad: 0,
                          angleDeg: 0,
                        }
                      : f
                  ),
                }),
                false
              );
            }
          }
        }
      }
      renderStaticSceneRef.current();
      return;
    }

    if (draggingSpringAmpHandleRef.current) {
      draggingSpringAmpHandleRef.current = null;
      renderStaticSceneRef.current();
      return;
    }

    if (draggingSpringGraphResizeRef.current) {
      draggingSpringGraphResizeRef.current = null;
      renderStaticSceneRef.current();
      return;
    }

    if (draggingSpringGraphRef.current) {
      draggingSpringGraphRef.current = null;
      renderStaticSceneRef.current();
      return;
    }

    if (draggingGravityGraphResizeRef?.current) {
      draggingGravityGraphResizeRef.current = null;
      renderStaticSceneRef.current();
      return;
    }

    if (draggingGravityGraphRef?.current) {
      draggingGravityGraphRef.current = null;
      renderStaticSceneRef.current();
      return;
    }

    if (draggingSpringMassRef.current) {
      draggingSpringMassRef.current = null;
      setSpringGraphClearTick((t: any) => t + 1);
      renderStaticSceneRef.current();
      return;
    }

    if (draggingProposalCornerRef.current) {
      draggingProposalCornerRef.current = null;
      renderStaticSceneRef.current();
      return;
    }

    if (mathGraphDragRef.current) {
      mathGraphDragRef.current = null;
      clearActiveOverlay();
      renderStaticSceneRef.current();
      return;
    }

    if (waveGuideDragRef.current) {
      waveGuideDragRef.current = null;
      clearActiveOverlay();
      renderStaticSceneRef.current();
      return;
    }

    const effectiveTool: ToolType = activeTool;

    // 1. Finish Image Crop (Rectangle, Diameter-Drag Circle, Freehand Lasso, or Magnetic Lasso)
    if (
      (imageCropMode === 'rect' || imageCropMode === 'circle') &&
      selectedImageId &&
      lassoPolygonRef.current.length >= 2
    ) {
      clearActiveOverlay();
      const [p0, p1] = lassoPolygonRef.current;
      lassoPolygonRef.current = [];
      const imgObj = activePage.images.find((im) => im.id === selectedImageId);
      if (imgObj && p0 && p1) {
        if (imageCropMode === 'rect') {
          const minX = Math.min(p0.x, p1.x);
          const maxX = Math.max(p0.x, p1.x);
          const minY = Math.min(p0.y, p1.y);
          const maxY = Math.max(p0.y, p1.y);
          if (maxX - minX >= 8 && maxY - minY >= 8) {
            const rectPoly = [
              { x: minX, y: minY },
              { x: maxX, y: minY },
              { x: maxX, y: maxY },
              { x: minX, y: maxY },
            ];
            applyTightLassoCropToImage(imgObj, rectPoly, false);
            showToast('✂️ Ορθογώνια περικοπή εικόνας ολοκληρώθηκε!');
          }
        } else {
          const cx = (p0.x + p1.x) / 2;
          const cy = (p0.y + p1.y) / 2;
          const r = Math.hypot(p1.x - p0.x, p1.y - p0.y) / 2;
          if (r >= 6) {
            const SEGMENTS = 72;
            const circlePoly = Array.from({ length: SEGMENTS }, (_, i) => {
              const ang = (i / SEGMENTS) * Math.PI * 2;
              return { x: cx + Math.cos(ang) * r, y: cy + Math.sin(ang) * r };
            });
            applyTightLassoCropToImage(imgObj, circlePoly, false);
            showToast('⭕ Κυκλική περικοπή εικόνας ολοκληρώθηκε!');
          }
        }
      }
      setImageCropMode('none');
      setCropPolygonPts([]);
      return;
    }

    if (imageCropMode !== 'none' && selectedImageId && lassoPolygonRef.current.length >= 3) {
      clearActiveOverlay();
      const poly = lassoPolygonRef.current;
      lassoPolygonRef.current = [];
      const imgObj = activePage.images.find((im) => im.id === selectedImageId);
      if (imgObj) {
        applyTightLassoCropToImage(imgObj, poly, imageCropMode === 'magnetic');
        showToast(
          imageCropMode === 'magnetic'
            ? '🧲 Magnetic Lasso Crop ολοκληρώθηκε!'
            : '✂️ Ελεύθερο Lasso Crop ολοκληρώθηκε!'
        );
      }
      setImageCropMode('none');
      setCropPolygonPts([]);
      return;
    }

    if (effectiveTool === 'direct-node') {
      cancelNodeMagnetTimer();
      clearLockedMirrorDrag();
      clearActiveOverlay();
      setDraggingNodeIdx(null);
      selectionTransformRef.current = null;
      isDraggingSelectionRef.current = null;
      return;
    }

    if (effectiveTool === 'laser') {
      if (currentStrokePtsRef.current.length > 0) {
        laserStrokesRef.current.push([...currentStrokePtsRef.current]);
        currentStrokePtsRef.current = [];
      }
      cancelLaserTimers();
      renderLaserOverlay(1);
      // Keep all drawn laser circles/strokes on screen for 0.8 seconds (800ms, 20% faster than 1000ms) after lifting the pencil,
      // then smoothly fade out over 0.28 seconds (280ms, 20% faster than 350ms)!
      laserClearTimerRef.current = window.setTimeout(() => {
        laserClearTimerRef.current = null;
        if (isDrawingRef.current) return;
        const fadeStart = performance.now();
        const fadeDurationMs = 280;
        const stepFade = (now: number) => {
          if (isDrawingRef.current) {
            laserFadeRafRef.current = null;
            return;
          }
          const t = Math.min(1, (now - fadeStart) / fadeDurationMs);
          if (t < 1) {
            // Smooth ease-out fade curve
            const alpha = Math.pow(1 - t, 1.4);
            renderLaserOverlay(alpha);
            laserFadeRafRef.current = window.requestAnimationFrame(stepFade);
          } else {
            laserFadeRafRef.current = null;
            laserStrokesRef.current = [];
            clearActiveOverlay();
            clearGlobalLaserCanvas();
          }
        };
        laserFadeRafRef.current = window.requestAnimationFrame(stepFade);
      }, 800);
      return;
    }

    if (effectiveTool === 'tape' && currentStrokePtsRef.current.length >= 2) {
      clearActiveOverlay();
      const first = currentStrokePtsRef.current[0];
      const last = currentStrokePtsRef.current[currentStrokePtsRef.current.length - 1];
      if (distance(first, last) > 20) {
        const newTape: TapeObject = {
          id: `tape-${Date.now()}`,
          x1: first.x,
          y1: first.y,
          x2: last.x,
          y2: last.y,
          width: 28,
          color: '#f59e0b',
          revealed: false,
          layerId: activeLayerId,
        };
        updateActivePage((page) => ({ ...page, tapes: [...(page.tapes || []), newTape] }));
      }
      currentStrokePtsRef.current = [];
      return;
    }

    // 2. Finish Lasso Selection
    if (effectiveTool === 'lasso' || selectionTransformRef.current || isDraggingSelectionRef.current) {
      unhookingDragStrokeIdsRef.current.clear();
      const pendingPhys = pendingPhysicsMagnetRef.current;
      pendingPhysicsMagnetRef.current = null;
      cancelNodeMagnetTimer();
      clearActiveOverlay();
      if (pendingPhys) {
        selectionTransformRef.current = null;
        isDraggingSelectionRef.current = null;
        withSuppressedUndo(() => {
          if (
            pendingPhys.kind === 'weight-to-weight' &&
            pendingPhys.parentWeightId &&
            pendingPhys.childWeightId
          ) {
            attachWeightToWeightChain(pendingPhys.parentWeightId, pendingPhys.childWeightId);
          } else if (
            pendingPhys.kind === 'mass-to-spring' &&
            pendingPhys.massStrokeId
          ) {
            attachMassToSpringAndCreateEquilibriumClone(
              pendingPhys.springStrokeId,
              pendingPhys.massStrokeId,
              pendingPhys.fixedEnd
            );
          } else if (
            pendingPhys.kind === 'pointer-to-spring' &&
            pendingPhys.pointerStrokeId
          ) {
            attachPointerToSpring(pendingPhys.springStrokeId, pendingPhys.pointerStrokeId);
          }
        });
        if (ctx.isLivePdfMode) {
          setSelectedStrokeIds([]);
          setActiveNodeStrokeId(null);
          setShowToolSubBar(false);
        }
        return;
      }
      if (selectionTransformRef.current || isDraggingSelectionRef.current) {
        const finishedTf = selectionTransformRef.current;
        const dragOrigin = isDraggingSelectionRef.current;
        selectionTransformRef.current = null;
        isDraggingSelectionRef.current = null;

        if (
          finishedTf &&
          (finishedTf.mode === 'move' ||
            finishedTf.mode === 'scale' ||
            finishedTf.mode === 'scale-x' ||
            finishedTf.mode === 'scale-y')
        ) {
          const pW = getPageLogicalWidth(activePage);
          const pH = getPageLogicalHeight(activePage);
          updateActivePage((page) => {
            let changed = false;
            const nextImages = (page.images || []).map((im) => {
              const matchesSelection =
                (!finishedTf.targetImageId && !finishedTf.targetImageIds?.length) ||
                im.id === finishedTf.targetImageId ||
                finishedTf.targetImageIds?.includes(im.id);
              if (!matchesSelection) return im;

              let nx = im.x;
              let ny = im.y;
              let nw = im.width;
              let nh = im.height;
              if (Math.abs(nx) <= 1.5) nx = 0;
              if (Math.abs(ny) <= 1.5) ny = 0;
              if (Math.abs(nx + nw - pW) <= 1.5) {
                if (Math.abs(nx) <= 1.5) nw = pW;
                else nx = pW - nw;
              }
              if (Math.abs(ny + nh - pH) <= 1.5) {
                if (Math.abs(ny) <= 1.5) nh = pH;
                else ny = pH - nh;
              }
              if (nx !== im.x || ny !== im.y || nw !== im.width || nh !== im.height) {
                changed = true;
                return { ...im, x: Math.round(nx), y: Math.round(ny), width: Math.round(nw), height: Math.round(nh) };
              }
              return im;
            });
            const transformedIds =
              finishedTf.targetStrokeIds && finishedTf.targetStrokeIds.length > 0
                ? finishedTf.targetStrokeIds
                : selectedStrokeIds;
            const springSync =
              finishedTf.mode === 'scale' ||
              finishedTf.mode === 'scale-x' ||
              finishedTf.mode === 'scale-y' ||
              finishedTf.mode === 'move'
                ? syncSpringSimsAfterMassTransform(
                    page,
                    transformedIds,
                    getStrokeBounds,
                    getSpringTerminalsAndWidthVec,
                    getWeightChainIds
                  )
                : { changed: false, nextSpringSims: page.springSims || [] };
            if (changed || springSync.changed) {
              return {
                ...page,
                ...(changed ? { images: nextImages } : {}),
                ...(springSync.changed ? { springSims: springSync.nextSpringSims } : {}),
              };
            }
            return page;
          }, false);
        }
        if (ctx.isLivePdfMode) {
          setSelectedStrokeIds([]);
          setActiveNodeStrokeId(null);
          setShowToolSubBar(false);
          renderStaticSceneRef.current();
          return;
        }
        if (finishedTf?.mode === 'crop-side' && finishedTf.cropEdge && (finishedTf.cropInsetPx || 0) >= 4) {
          const targetId = finishedTf.targetImageId || selectedImageId;
          const imgObj = targetId ? activePage.images.find((im) => im.id === targetId) : undefined;
          if (imgObj) {
            applySideEdgeCropToImage(imgObj, finishedTf.cropEdge, finishedTf.cropInsetPx || 0);
          }
        } else if (finishedTf?.mode === 'move' && selectedStrokeIds.length > 0) {
          const movedDist = dragOrigin
            ? Math.hypot(finishedTf.startX - dragOrigin.startX, finishedTf.startY - dragOrigin.startY)
            : 10;
          if (movedDist < 6) {
            const ptUp = { x: finishedTf.startX, y: finishedTf.startY };
            const lockedTxtLayerIds = new Set(
              activePage.layers.filter((l) => !l.visible || l.locked).map((l) => l.id)
            );
            const tappedTxt = [...(activePage.texts || [])]
              .reverse()
              .find((t) => {
                if (lockedTxtLayerIds.has(t.layerId)) return false;
                if (t.groupId?.startsWith('math-graph-grp-') || t.id.startsWith('math-graph-txt-')) {
                  return false;
                }
                return isPagePointOnTextGlyphs(ptUp, t, 6);
              });
            if (tappedTxt) {
              setSelectedStrokeIds([]);
              setSelectedImageIds([]);
              setSelectedImageId(null);
              setActiveNodeStrokeId(null);
              setSelectedLassoTextIds([]);
              const { caretIndex, wordStart, wordEnd } = getTextCaretAndWordAtPoint(
                tappedTxt.id,
                tappedTxt.text || '',
                e.clientX,
                e.clientY
              );
              const now = performance.now();
              const prevTap = lastTextTapRef.current;
              const isDoubleTap = Boolean(
                prevTap &&
                  prevTap.textId === tappedTxt.id &&
                  now - prevTap.time < 480 &&
                  Math.hypot(e.clientX - prevTap.clientX, e.clientY - prevTap.clientY) <= 34
              );
              if (isDoubleTap && wordEnd > wordStart) {
                lastTextTapRef.current = null;
                focusAndPlaceCaretInTextBox(tappedTxt.id, wordStart, wordEnd);
              } else {
                lastTextTapRef.current = {
                  textId: tappedTxt.id,
                  time: now,
                  clientX: e.clientX,
                  clientY: e.clientY,
                };
                focusAndPlaceCaretInTextBox(tappedTxt.id, caretIndex, caretIndex);
              }
            } else {
              // Check if the user tapped directly on a Switch ('switch') to toggle it ON/OFF!
              const swStroke = activePage.strokes.find((s) => {
                if (
                  !selectedStrokeIds.includes(s.id) ||
                  (s.shapeType !== 'switch' &&
                    s.shapeType !== 'switch-blade' &&
                    s.shapeType !== 'switch-knob')
                ) {
                  return false;
                }
                const sb = getStrokeBounds(s);
                return (
                  ptUp.x >= sb.minX - 18 &&
                  ptUp.x <= sb.maxX + 18 &&
                  ptUp.y >= sb.minY - 18 &&
                  ptUp.y <= sb.maxY + 18
                );
              });
              if (swStroke) {
                const swKey = swStroke.groupId || swStroke.id;
                updateActivePage((page) => {
                  const oldSwIds = new Set(
                    page.strokes.filter((s) => (s.groupId || s.id) === swKey).map((s) => s.id)
                  );
                  const toggled = toggleSwitchStrokeGroup(page.strokes, swKey);
                  const newSwIds = toggled.strokes
                    .filter((s) => (s.groupId || s.id) === swKey)
                    .map((s) => s.id);
                  setSelectedStrokeIds((prev) => {
                    const otherSelected = prev.filter((id) => !oldSwIds.has(id));
                    return otherSelected.length > 0 ? [...otherSelected, ...newSwIds] : newSwIds;
                  });
                  return { ...page, strokes: toggled.strokes };
                }, false);
              } else {
                // If user tapped (without dragging) on empty space or an inner object inside a multi-object selection box, deselect or narrow selection!
                const hitAtTap = findSelectableObjectAtPagePoint(ptUp, activePage);
                if (!hitAtTap) {
                  setSelectedStrokeIds([]);
                  setSelectedImageIds([]);
                  setSelectedImageId(null);
                  setActiveNodeStrokeId(null);
                  setSelectedLassoTextIds([]);
                } else if (
                  e.pointerType === 'touch' &&
                  hitAtTap.type === 'stroke' &&
                  selectedStrokeIds.length + selectedImageIds.length + selectedLassoTextIds.length >
                    hitAtTap.memberIds.length
                ) {
                  const grpId = hitAtTap.stroke.groupId;
                  const memberImgIds = grpId
                    ? (activePage.images || []).filter((im) => im.groupId === grpId).map((im) => im.id)
                    : [];
                  const memberTextIds =
                    grpId && !grpId.startsWith('math-graph-grp-')
                      ? (activePage.texts || []).filter((t) => t.groupId === grpId).map((t) => t.id)
                      : [];
                  setSelectedStrokeIds(hitAtTap.memberIds);
                  setSelectedImageIds(memberImgIds);
                  setSelectedImageId(memberImgIds[0] || null);
                  setSelectedLassoTextIds(memberTextIds);
                  setActiveNodeStrokeId(
                    hitAtTap.memberIds.length === 1 &&
                      memberImgIds.length === 0 &&
                      memberTextIds.length === 0
                      ? hitAtTap.memberIds[0]
                      : null
                  );
                }
              }
            }
          } else if (showSimulationPanel && simActiveCategory === 'circuits') {
            // Auto-split any wire directly under a newly dropped/moved circuit component
            // ONLY when Simulation -> Circuits ("Κυκλώματα") is actively open!
            updateActivePage(
              (page) => splitWiresAndSyncPageSims(page, page.strokes, selectedStrokeIds),
              false
            );
          }
        } else if (
          finishedTf?.mode === 'move' &&
          selectedLassoTextIds.length > 0
        ) {
          const movedDist = dragOrigin
            ? Math.hypot(finishedTf.startX - dragOrigin.startX, finishedTf.startY - dragOrigin.startY)
            : 10;
          if (movedDist < 10) {
            const ptUp = { x: finishedTf.startX, y: finishedTf.startY };
            const tappedTxt = [...(activePage.texts || [])]
              .reverse()
              .find((t) => {
                if (!selectedLassoTextIds.includes(t.id)) return false;
                return isPagePointOnTextGlyphs(ptUp, t, 6);
              });
            if (tappedTxt) {
              setSelectedStrokeIds([]);
              setSelectedImageIds([]);
              setSelectedImageId(null);
              const { caretIndex, wordStart, wordEnd } = getTextCaretAndWordAtPoint(
                tappedTxt.id,
                tappedTxt.text || '',
                e.clientX,
                e.clientY
              );
              const now = performance.now();
              const prevTap = lastTextTapRef.current;
              const isDoubleTap = Boolean(
                prevTap &&
                  prevTap.textId === tappedTxt.id &&
                  now - prevTap.time < 480 &&
                  Math.hypot(e.clientX - prevTap.clientX, e.clientY - prevTap.clientY) <= 34
              );
              if (isDoubleTap && wordEnd > wordStart) {
                lastTextTapRef.current = null;
                focusAndPlaceCaretInTextBox(tappedTxt.id, wordStart, wordEnd);
              } else {
                lastTextTapRef.current = {
                  textId: tappedTxt.id,
                  time: now,
                  clientX: e.clientX,
                  clientY: e.clientY,
                };
                focusAndPlaceCaretInTextBox(tappedTxt.id, caretIndex, caretIndex);
              }
            }
          }
        }
        // Universal Cross-Page Drag Drop: if user dragged any image, stroke/shape, text, or group
        // onto another page (previous or next), transfer the entire selection cleanly to that page!
        if (finishedTf?.mode === 'move' && ctx.notebooksRef && ctx.setNotebooks) {
          const movedDistCross = dragOrigin
            ? Math.hypot(finishedTf.startX - dragOrigin.startX, finishedTf.startY - dragOrigin.startY)
            : 10;
          if (movedDistCross >= 6) {
            const crossTarget = detectCrossPageDropTarget(e.clientX, e.clientY, activePageIndex);
            if (crossTarget) {
              const effImgIds =
                selectedImageIds.length > 0
                  ? selectedImageIds
                  : selectedImageId
                  ? [selectedImageId]
                  : [];
              const didTransfer = transferCanvasObjectsAcrossPages({
                activeNotebookId: activeNotebookLiveRef.current.id,
                sourcePageIdx: activePageIndex,
                target: crossTarget,
                strokeIds: selectedStrokeIds,
                imageIds: effImgIds,
                textIds: selectedLassoTextIds,
                getStrokeBounds,
                notebooksRef: ctx.notebooksRef,
                setNotebooks: ctx.setNotebooks,
                activeDrawingPageIndexRef,
                setActivePageIndex: ctx.setActivePageIndex,
                userEditedInSessionRef: ctx.userEditedInSessionRef,
                setIsDirty: ctx.setIsDirty,
                pushUndoSnapshot: ctx.pushUndoSnapshot,
                clonePageFast: ctx.clonePageFast,
                showToast,
              });
              if (didTransfer) {
                renderStaticSceneRef.current();
                return;
              }
            }
          }
        }
        renderStaticSceneRef.current();
        return;
      }
      // Apple Pencil Fast Double-Tap in Empty Space while in Lasso:
      // 1st tap deselects & arms; 2nd fast tap (<= 320ms, far from strokes) switches to Eraser (and next double-tap returns to Pen!)
      const lassoTapTrack = e.pointerType === 'pen' ? penTapTrackRef.current : null;
      penTapTrackRef.current = null;
      const nowLassoUp = performance.now();
      const isLassoEmptyMicroTap =
        doubleTapEmptyEraserEnabled &&
        lassoTapTrack !== null &&
        nowLassoUp - lassoTapTrack.startTime <= 190 &&
        lassoTapTrack.maxDist <= 7 &&
        !activePage.strokes.some((s) =>
          isPointNearStroke({ x: lassoTapTrack.startX, y: lassoTapTrack.startY }, s, 36, false, true)
        );
      if (isLassoEmptyMicroTap && lassoTapTrack) {
        const prevTap = lastStationaryPenTapRef.current;
        if (
          prevTap &&
          nowLassoUp - prevTap.time >= 35 &&
          nowLassoUp - prevTap.time <= 320 &&
          Math.hypot(lassoTapTrack.startX - prevTap.x, lassoTapTrack.startY - prevTap.y) <= 22
        ) {
          lastStationaryPenTapRef.current = null;
          lassoPolygonRef.current = [];
          setSelectedStrokeIds([]);
          setSelectedImageId(null);
          setSelectedImageIds([]);
          setSelectedTextId(null);
          setSelectedLassoTextIds([]);
          setSelectedReactionSimId(null);
          lastNonEraserToolRef.current = 'pen';
          setActiveTool('eraser');
          trackFeatureUse('double_tap_eraser');
          showToast('🧹 Διπλό Tap σε κενό: Εναλλαγή σε Σβήστρα!');
          return;
        }
        finalizeLassoSelection([...lassoPolygonRef.current], e.shiftKey);
        lastStationaryPenTapRef.current = {
          time: nowLassoUp,
          x: lassoTapTrack.startX,
          y: lassoTapTrack.startY,
          strokeId: '',
        };
        return;
      } else if (e.pointerType === 'pen') {
        lastStationaryPenTapRef.current = null;
      }
      finalizeLassoSelection([...lassoPolygonRef.current], e.shiftKey);
      return;
    }

    const nowUp = performance.now();

    // Double-Tap on any open line/stroke endpoint (Pen / Pencil / Shape, works with Apple Pencil, Mouse & Touch):
    // Toggles an arrowhead right on that exact tapped end (and tapping the other end creates a double-arrow ↔)!
    const epTap = endpointTapDownRef.current;
    endpointTapDownRef.current = null;
    const isEndpointMicroTap =
      epTap !== null &&
      epTap.hit !== null &&
      nowUp - epTap.startTime <= 260 &&
      epTap.maxDist <= 8 &&
      (activeTool === 'pen' || activeTool === 'pencil' || activeTool === 'shape');

    if (isEndpointMicroTap && epTap && epTap.hit) {
      const prevEp = lastEndpointTapRef.current;
      if (
        prevEp &&
        prevEp.strokeId === epTap.hit.strokeId &&
        prevEp.endIdx === epTap.hit.endIdx &&
        nowUp - prevEp.time >= 35 &&
        nowUp - prevEp.time <= 420
      ) {
        const targetId = epTap.hit.strokeId;
        const tappedEnd = epTap.hit.endIdx;
        const strayDotId = prevEp.dotStrokeId;
        lastEndpointTapRef.current = null;
        lastStationaryPenTapRef.current = null;
        penTapTrackRef.current = null;
        currentStrokePtsRef.current = [];
        snappedCurrentStrokeRef.current = null;
        clearActiveOverlay();
        updateActivePage(
          (page) => ({
            ...page,
            strokes: page.strokes
              .filter((s) => !strayDotId || s.id !== strayDotId)
              .map((s) => {
                if (s.id !== targetId) return s;
                const hasStart = Boolean(s.arrowStart || s.shapeType === 'double-arrow');
                const hasEnd = Boolean(
                  s.arrowEnd || s.shapeType === 'arrow' || s.shapeType === 'double-arrow'
                );
                const nextStart = tappedEnd === 0 ? !hasStart : hasStart;
                const nextEnd = tappedEnd === 1 ? !hasEnd : hasEnd;
                const isLineLikeShape =
                  Boolean(s.isShape) &&
                  (!s.shapeType ||
                    s.shapeType === 'line' ||
                    s.shapeType === 'arrow' ||
                    s.shapeType === 'double-arrow');
                // Canonical 1-way arrow when tapping start of a 2-point straight line (so Forces & Mechanics recognize it too!)
                if (isLineLikeShape && s.points.length === 2 && nextStart && !nextEnd) {
                  return {
                    ...s,
                    points: [s.points[1], s.points[0]],
                    shapeType: 'arrow' as const,
                    arrowStart: false,
                    arrowEnd: true,
                  };
                }
                return {
                  ...s,
                  arrowStart: nextStart,
                  arrowEnd: nextEnd,
                  ...(isLineLikeShape
                    ? {
                        shapeType: (nextStart && nextEnd
                          ? 'double-arrow'
                          : nextEnd
                          ? 'arrow'
                          : 'line') as StrokeObject['shapeType'],
                      }
                    : {}),
                };
              }),
          }),
          true
        );
        return;
      }
      // Record 1st tap on this endpoint (dotStrokeId gets filled below if a dot stroke is committed)
      lastEndpointTapRef.current = {
        time: nowUp,
        strokeId: epTap.hit.strokeId,
        endIdx: epTap.hit.endIdx,
        dotStrokeId: '',
      };
    } else if (epTap && epTap.maxDist > 8) {
      lastEndpointTapRef.current = null;
    }

    // Apple Pencil Fast Double-Tap in Empty Space (far from any stroke/line, Web/PWA fallback until native):
    // Two very quick stationary micro-taps (duration <= 190ms, movement <= 7px) at the same empty spot (<= 22px,
    // inter-tap 35..320ms, >= 36px away from every existing stroke) toggles Pen/Pencil <-> Eraser!
    const tapTrack = e.pointerType === 'pen' ? penTapTrackRef.current : null;
    penTapTrackRef.current = null;
    const prevStationaryTap = lastStationaryPenTapRef.current;
    const isEmptyDoubleTapTool =
      activeTool === 'pen' || activeTool === 'pencil' || activeTool === 'eraser';
    const isStationaryPenMicroTapRaw =
      doubleTapEmptyEraserEnabled &&
      isEmptyDoubleTapTool &&
      tapTrack !== null &&
      nowUp - tapTrack.startTime <= 190 &&
      tapTrack.maxDist <= 7;
    const isStationaryPenMicroTap =
      isStationaryPenMicroTapRaw &&
      tapTrack !== null &&
      !activePage.strokes.some(
        (s) =>
          s.id !== prevStationaryTap?.strokeId &&
          isPointNearStroke({ x: tapTrack.startX, y: tapTrack.startY }, s, 36, false, true)
      );

    if (isStationaryPenMicroTap && tapTrack) {
      const prevTap = prevStationaryTap;
      if (
        prevTap &&
        nowUp - prevTap.time >= 35 &&
        nowUp - prevTap.time <= 320 &&
        Math.hypot(tapTrack.startX - prevTap.x, tapTrack.startY - prevTap.y) <= 22
      ) {
        lastStationaryPenTapRef.current = null;
        commitLiveEraserStateIfNeeded();
        currentStrokePtsRef.current = [];
        lastEraserPtRef.current = null;
        snappedCurrentStrokeRef.current = null;
        clearActiveOverlay();
        if (prevTap.strokeId) {
          const dotId = prevTap.strokeId;
          updateActivePage(
            (page) => ({
              ...page,
              strokes: page.strokes.filter((s) => s.id !== dotId),
            }),
            false
          );
        }
        if (activeTool === 'eraser') {
          trackFeatureUse('double_tap_eraser');
          const nextTool = lastNonEraserToolRef.current || 'pen';
          setActiveTool(nextTool);
          showToast('✏️ Διπλό Tap σε κενό: Εναλλαγή σε Μολύβι!');
        } else {
          trackFeatureUse('double_tap_eraser');
          lastNonEraserToolRef.current = activeTool;
          setActiveTool('eraser');
          showToast('🧹 Διπλό Tap σε κενό: Εναλλαγή σε Σβήστρα!');
        }
        return;
      }
    } else if (e.pointerType === 'pen') {
      lastRealPenStrokeEndTimeRef.current = nowUp;
      lastStationaryPenTapRef.current = null;
    }

    if (effectiveTool === 'eraser') {
      commitLiveEraserStateIfNeeded();
      if (isStationaryPenMicroTap && tapTrack) {
        lastStationaryPenTapRef.current = {
          time: nowUp,
          x: tapTrack.startX,
          y: tapTrack.startY,
          strokeId: '',
        };
      }
      lastEraserPtRef.current = null;
      clearActiveOverlay();
      if (!isTvReceiverModeRef.current && liveTvSenderRef.current) {
        const latestNb = activeNotebookLiveRef.current;
        liveTvSenderRef.current.sendLiveErase({
          pageId: (latestNb.pages[activeDrawingPageIndexRef.current ?? activePageIndex] || activePage).id,
          removedIds: [],
          cursorPt: null,
        });
        liveTvSenderRef.current.sendPages({
          notebookId: latestNb.id || 'nb-tv-live',
          notebookTitle: latestNb.title || 'Live Σημείωση',
          activePageIndex: activeDrawingPageIndexRef.current ?? activePageIndex,
          pages: latestNb.pages,
        });
      }
      return;
    }

    if (!['pen', 'pencil', 'highlighter', 'shape'].includes(activeTool)) {
      clearActiveOverlay();
      return;
    }
    setNodeMagnetState(null);
    const rawPts = currentStrokePtsRef.current;
    currentStrokePtsRef.current = [];
    if (rawPts.length === 0) {
      clearActiveOverlay();
      return;
    }
    // Preserve short micro-strokes (like Greek accents / τόνοι) that moved < 1.5px,
    // and ensure the final endpoint is included without ever appending a stale-P_0 or palm jump!
    if (lastRawCanvasPtRef.current) {
      const endDist = distance(rawPts[rawPts.length - 1], lastRawCanvasPtRef.current);
      const isValidFinalTail =
        activeTool === 'shape'
          ? endDist > 1.5
          : rawPts.length === 1
            ? endDist > 0.35 && endDist <= 12
            : endDist > 1.5 &&
              endDist <= 8.0 &&
              (rawPts.length < 3 ||
                distance(lastRawCanvasPtRef.current, rawPts[0]) >=
                  Math.min(6.0, distance(rawPts[rawPts.length - 1], rawPts[0]) * 0.55));
      if (isValidFinalTail) {
        rawPts.push(lastRawCanvasPtRef.current);
      }
    }

    // 3. Check Scribble-to-Erase Gesture (works in Pen & Pencil; only erases when touching at least 1 unlocked stroke)
    if (
      scribbleToEraseEnabled &&
      (activeTool === 'pen' || activeTool === 'pencil') &&
      !snappedCurrentStrokeRef.current
    ) {
      const scribble = isScribbleEraseGesture(rawPts);
      if (scribble.isScribble && scribble.bounds) {
        const lockedLayers = new Set(activePage.layers.filter((l) => l.locked).map((l) => l.id));
        const hitStrokeIds = new Set<string>();
        for (const s of activePage.strokes) {
          if (lockedLayers.has(s.layerId)) continue;
          if (rawPts.some((pt: any) => isPointNearStroke(pt, s, 16, false))) {
            hitStrokeIds.add(s.id);
          }
        }
        if (hitStrokeIds.size > 0) {
          clearActiveOverlay();
          suppressNextUndoRecordRef.current = false;
          updateActivePage(
            (page) => ({
              ...page,
              strokes: page.strokes.filter((s) => !hitStrokeIds.has(s.id)),
            }),
            true
          );
          showToast('🧹 Scribble-to-Erase!');
          return;
        }
      }
    }

    // 3b. Heat Laboratory Apparatus Stencils ('burner', 'tripod', 'beaker', 'wide-basin', 'flask', 'thermometer')
    if (
      activeTool === 'shape' &&
      (shapePreset === 'burner' ||
        shapePreset === 'tripod' ||
        shapePreset === 'beaker' ||
        shapePreset === 'wide-basin' ||
        shapePreset === 'flask' ||
        shapePreset === 'thermometer')
    ) {
      clearActiveOverlay();
      let minX = Infinity,
        minY = Infinity,
        maxX = -Infinity,
        maxY = -Infinity;
      for (const p of rawPts) {
        minX = Math.min(minX, p.x);
        minY = Math.min(minY, p.y);
        maxX = Math.max(maxX, p.x);
        maxY = Math.max(maxY, p.y);
      }
      const rawW = maxX - minX;
      const rawH = maxY - minY;
      const isSingleTap = Math.hypot(rawW, rawH) < 15;

      const defDims: Record<string, { w: number; h: number }> = {
        burner: { w: 70, h: 110 },
        tripod: { w: 120, h: 140 },
        beaker: { w: 110, h: 130 },
        'wide-basin': { w: 200, h: 90 },
        flask: { w: 110, h: 140 },
        thermometer: { w: 24, h: 160 },
      };
      const def = defDims[shapePreset] || { w: 100, h: 120 };
      const finalW = isSingleTap ? def.w : Math.max(def.w, rawW);
      const finalH = isSingleTap ? def.h : Math.max(def.h, rawH);
      const spawnX = isSingleTap ? minX - finalW / 2 : minX;
      const spawnY = isSingleTap ? minY - finalH / 2 : minY;

      heatSim.handleAddObjectWithBounds(shapePreset, {
        minX: spawnX,
        minY: spawnY,
        maxX: spawnX + finalW,
        maxY: spawnY + finalH,
      });
      snappedCurrentStrokeRef.current = null;
      renderStaticSceneRef.current();
      return;
    }

    // 4. Physics Grouped Stencils ('axes', 'wave-axes', 'bulb', 'battery', 'voltage-source', 'inclined-plane', 'switch', 'fan')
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
        shapePreset === 'voltmeter')
    ) {
      clearActiveOverlay();
      let minX = Infinity,
        minY = Infinity,
        maxX = -Infinity,
        maxY = -Infinity;
      for (const p of rawPts) {
        minX = Math.min(minX, p.x);
        minY = Math.min(minY, p.y);
        maxX = Math.max(maxX, p.x);
        maxY = Math.max(maxY, p.y);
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
      const isMeterSingleTap =
        (shapePreset === 'ammeter' || shapePreset === 'voltmeter') &&
        Math.hypot(maxX - minX, maxY - minY) < 10;
      const spawnX = isMeterSingleTap ? minX - w * 0.42 : minX;
      const spawnY = isMeterSingleTap ? minY - h * 0.58 : minY;
      const stencilStrokes = createPhysicsStencilStrokes(
        shapePreset,
        spawnX,
        spawnY,
        w,
        h,
        strokeColor,
        activeLayerId,
        waveGuideColor,
        true,
        strokeWidth || 2.0
      );
      const createdIds = stencilStrokes.map((s) => s.id);
      lastCreatedShapeIdsRef.current = createdIds;
      updateActivePage((page) => {
        const combined = [...page.strokes, ...stencilStrokes];
        if (
          shapePreset === 'bulb' ||
          shapePreset === 'battery' ||
          shapePreset === 'voltage-source' ||
          shapePreset === 'switch' ||
          shapePreset === 'fan' ||
          shapePreset === 'ammeter' ||
          shapePreset === 'voltmeter'
        ) {
          return splitWiresAndSyncPageSims(page, combined, createdIds);
        }
        return { ...page, strokes: combined };
      });
      setSelectedStrokeIds(createdIds);
      setSelectedImageId(null);
      setSelectedImageIds([]);
      setActiveNodeStrokeId(null);
      setActiveTool('lasso');
      setShowToolSubBar(true);
      snappedCurrentStrokeRef.current = null;
      return;
    }

    // 5. Commit Bezier Stroke or Snapped Shape
    let finalPts: BezierPoint[];
    let isShape = false;
    let shapeType: string | undefined;

    const holdElapsedMs = performance.now() - lastHoldMoveTimeRef.current;

    if (snappedCurrentStrokeRef.current) {
      finalPts = snappedCurrentStrokeRef.current.points;
      isShape = true;
      shapeType = snappedCurrentStrokeRef.current.shapeType;
    } else if (activeTool === 'shape') {
      const effectiveShapePts =
        shapePreset !== 'auto' &&
        (rawPts.length < 2 || distance(rawPts[0], rawPts[rawPts.length - 1]) < 6)
          ? [
              rawPts[0],
              {
                x:
                  rawPts[0].x +
                  (shapePreset === 'title-box'
                    ? 280
                    : shapePreset === 'shaded-floor'
                      ? 220
                      : shapePreset === 'shaded-wedge'
                        ? 140
                        : shapePreset === 'shaded-arrow'
                          ? 128
                          : 110),
                y:
                  rawPts[0].y +
                  (shapePreset === 'ellipse' ||
                  shapePreset === 'sphere' ||
                  shapePreset === 'shaded-sphere' ||
                  shapePreset === 'shaded-cuboid' ||
                  shapePreset === 'shaded-cylinder' ||
                  shapePreset === 'shaded-pyramid'
                    ? 110
                    : shapePreset === 'shaded-floor'
                      ? 54
                      : shapePreset === 'shaded-wedge'
                        ? 96
                        : shapePreset === 'shaded-arrow'
                          ? 46
                          : 75),
                pressure: 0.7,
              },
            ]
          : rawPts;
      const snapped = recognizeAndSnapShape(effectiveShapePts, shapePreset);
      if (snapped) {
        finalPts = snapped.points;
        isShape = true;
        shapeType = snapped.shapeType;
      } else {
        finalPts = smoothStrokeToBezier(rawPts);
      }
    } else if (
      holdToSnapEnabled &&
      ['pen', 'pencil', 'highlighter'].includes(activeTool) &&
      holdElapsedMs >= 520
    ) {
      let minX = Infinity,
        minY = Infinity,
        maxX = -Infinity,
        maxY = -Infinity;
      for (const p of rawPts) {
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
      }
      const rawSnapped =
        Math.hypot(maxX - minX, maxY - minY) >= 18 ? recognizeAndSnapShape(rawPts, 'auto') : null;
      const snapped =
        rawSnapped &&
        rawSnapped.shapeType !== 'sine' &&
        rawSnapped.shapeType !== 'cosine' &&
        rawSnapped.shapeType !== 'parabola' &&
        rawSnapped.shapeType !== 'hyperbola'
          ? rawSnapped
          : null;
      if (snapped) {
        finalPts = snapped.points;
        isShape = true;
        shapeType = snapped.shapeType;
      } else {
        finalPts = smoothStrokeToBezier(rawPts);
      }
    } else {
      finalPts = smoothStrokeToBezier(rawPts);
    }

    snappedCurrentStrokeRef.current = null;
    holdAnchorPtRef.current = null;

    // Auto-chain straight lines into a continuous polyline and auto-close into a fillable polygon
    // whenever a new straight line starts (or ends) right at an open endpoint of an existing line of the same color/layer!
    // Works immediately with the Shape tool ('line' / 'auto') AND with Hold-to-Snap (>= 520ms) in Pen/Pencil.
    const ALMOST_TOUCH_LINE_TOL = activeTool === 'shape' ? 14 : 10;
    const CLOSE_POLYGON_RING_TOL = activeTool === 'shape' ? 18 : 14;
    const hasCubicBezierHandles = (pts: BezierPoint[]): boolean =>
      pts.some(
        (p) =>
          (p.outDx !== undefined && Math.abs(p.outDx) > 0.5) ||
          (p.outDy !== undefined && Math.abs(p.outDy) > 0.5) ||
          (p.inDx !== undefined && Math.abs(p.inDx) > 0.5) ||
          (p.inDy !== undefined && Math.abs(p.inDy) > 0.5)
      );
    const isCandidateOpenLine = (s: StrokeObject): boolean =>
      Boolean(
        s.isShape &&
          s.shapeType === 'line' &&
          !s.groupId &&
          !s.arrowStart &&
          !s.arrowEnd &&
          s.points.length >= 2 &&
          s.points[0]?.twist !== 999 &&
          !hasCubicBezierHandles(s.points) &&
          s.color === strokeColor &&
          (s.layerId || 'layer-1') === activeLayerId
      );

    let weldedIntoExistingStroke: StrokeObject | null = null;
    let weldedRemoveSecondaryId: string | null = null;
    let weldedClosedIntoPolygon = false;

    if (
      !arrowEnd &&
      (['pen', 'pencil'].includes(activeTool) ||
        (activeTool === 'shape' && (shapePreset === 'auto' || shapePreset === 'line')))
    ) {
      const shadowBoxMatch = tryMatchShadowCornerOnBox(
        rawPts,
        activePage.strokes,
        activeLayerId
      );
      if (shadowBoxMatch) {
        weldedIntoExistingStroke = shadowBoxMatch.updatedBox;
        weldedRemoveSecondaryId = shadowBoxMatch.removedCompanionStrokeId ?? null;
      } else {
        const sphereMatch = tryMatchSphereEquatorOnCircle(
          rawPts,
          activePage.strokes,
          activeLayerId
        );
        if (sphereMatch) {
          weldedIntoExistingStroke = sphereMatch;
        }
      }
    }

    if (!weldedIntoExistingStroke && ['pen', 'pencil', 'highlighter'].includes(activeTool) && !arrowEnd) {
      const manualArrow = tryMatchManualArrowheadOnLine(rawPts, activePage.strokes, activeLayerId);
      if (manualArrow) {
        weldedIntoExistingStroke = manualArrow;
      }
    }

    if (
      !weldedIntoExistingStroke &&
      isShape &&
      shapeType === 'line' &&
      finalPts.length === 2 &&
      !hasCubicBezierHandles(finalPts) &&
      !arrowEnd &&
      shapePreset !== 'arrow' &&
      shapePreset !== 'quarter-circle' &&
      (activeTool === 'shape' || holdElapsedMs >= 520)
    ) {
      const p0 = finalPts[0];
      const p1 = finalPts[1];
      const newDx = p1.x - p0.x;
      const newDy = p1.y - p0.y;
      const newLen = Math.hypot(newDx, newDy);
      type EndpointMatch = {
        stroke: StrokeObject;
        which: 'start' | 'end';
        dist: number;
      };
      let match0: EndpointMatch | null = null;
      let match1: EndpointMatch | null = null;

      const isNonParallelToStrokeEnd = (s: StrokeObject, which: 'start' | 'end'): boolean => {
        if (newLen < 1e-3 || s.points.length < 2) return false;
        const a = which === 'start' ? s.points[0] : s.points[s.points.length - 2];
        const b = which === 'start' ? s.points[1] : s.points[s.points.length - 1];
        const sDx = b.x - a.x;
        const sDy = b.y - a.y;
        const sLen = Math.hypot(sDx, sDy);
        if (sLen < 1e-3) return false;
        const crossSin = Math.abs(newDx * sDy - newDy * sDx) / (newLen * sLen);
        // Require >= ~10° angle between segments so two parallel/codirectional lines NEVER collapse into one line,
        // while allowing shallow obtuse polygon corners (up to 170°)!
        return crossSin >= 0.18;
      };

      for (const s of activePage.strokes) {
        if (!isCandidateOpenLine(s)) continue;
        const sStart = s.points[0];
        const sEnd = s.points[s.points.length - 1];
        const d0Start = distance(p0, sStart);
        const d0End = distance(p0, sEnd);
        if (d0Start <= d0End) {
          if (
            d0Start <= CLOSE_POLYGON_RING_TOL &&
            isNonParallelToStrokeEnd(s, 'start') &&
            (!match0 || d0Start < match0.dist)
          ) {
            match0 = { stroke: s, which: 'start', dist: d0Start };
          }
        } else {
          if (
            d0End <= CLOSE_POLYGON_RING_TOL &&
            isNonParallelToStrokeEnd(s, 'end') &&
            (!match0 || d0End < match0.dist)
          ) {
            match0 = { stroke: s, which: 'end', dist: d0End };
          }
        }

        const d1Start = distance(p1, sStart);
        const d1End = distance(p1, sEnd);
        if (d1Start <= d1End) {
          if (
            d1Start <= CLOSE_POLYGON_RING_TOL &&
            isNonParallelToStrokeEnd(s, 'start') &&
            (!match1 || d1Start < match1.dist)
          ) {
            match1 = { stroke: s, which: 'start', dist: d1Start };
          }
        } else {
          if (
            d1End <= CLOSE_POLYGON_RING_TOL &&
            isNonParallelToStrokeEnd(s, 'end') &&
            (!match1 || d1End < match1.dist)
          ) {
            match1 = { stroke: s, which: 'end', dist: d1End };
          }
        }
      }

      // Require at least one endpoint to be strictly within ALMOST_TOUCH_LINE_TOL (8px)
      const m0Strict = match0 && match0.dist <= ALMOST_TOUCH_LINE_TOL;
      const m1Strict = match1 && match1.dist <= ALMOST_TOUCH_LINE_TOL;
      if (!m0Strict && !m1Strict) {
        match0 = null;
        match1 = null;
      } else {
        if (match0 && !m0Strict && !m1Strict) match0 = null;
        if (match1 && !m1Strict && !m0Strict) match1 = null;
      }

      // Prevent both ends of the new segment from matching the exact same endpoint of the same stroke
      if (
        match0 &&
        match1 &&
        match0.stroke.id === match1.stroke.id &&
        match0.which === match1.which
      ) {
        if (match0.dist <= match1.dist) {
          match1 = null;
        } else {
          match0 = null;
        }
      }

      if (match0 || match1) {
        const isNewHoriz = Math.abs(p1.y - p0.y) < 1.5;
        const isNewVert = Math.abs(p1.x - p0.x) < 1.5;
        let chainPts: { x: number; y: number }[] = [];
        let primaryStroke: StrokeObject = (match0 ?? match1)!.stroke;
        let closeLoop = false;

        if (match0 && match1 && match0.stroke.id === match1.stroke.id) {
          // Both ends of the new line touch the opposite open ends of the SAME stroke!
          primaryStroke = match0.stroke;
          const basePts = primaryStroke.points.map((pt) => ({ x: pt.x, y: pt.y }));
          if (basePts.length >= 3) {
            // Align the closing corner if the closing segment is strictly horizontal or vertical
            const idxCloseFrom = match0.which === 'end' ? basePts.length - 1 : 0;
            const idxCloseTo = match0.which === 'end' ? 0 : basePts.length - 1;
            if (isNewHoriz) {
              basePts[idxCloseFrom].y = basePts[idxCloseTo].y;
            } else if (isNewVert) {
              basePts[idxCloseFrom].x = basePts[idxCloseTo].x;
            }
            chainPts = basePts;
            closeLoop = true;
          } else {
            // Only 1 existing segment (2 vertices) — cannot form a 2-gon, so just attach at the closer endpoint
            const useM0 = match0.dist <= match1.dist;
            const m = useM0 ? match0 : match1;
            const freeP = useM0 ? p1 : p0;
            const adjFree = { x: freeP.x, y: freeP.y };
            chainPts = m.which === 'end' ? [...basePts, adjFree] : [adjFree, ...basePts];
          }
        } else if (match0 && match1 && match0.stroke.id !== match1.stroke.id) {
          // The new line bridges two separate open 'line' strokes!
          primaryStroke = match0.stroke;
          const secondaryStroke = match1.stroke;
          weldedRemoveSecondaryId = secondaryStroke.id;
          const ptsA = primaryStroke.points.map((pt) => ({ x: pt.x, y: pt.y }));
          const ptsB = secondaryStroke.points.map((pt) => ({ x: pt.x, y: pt.y }));
          const orientedA = match0.which === 'end' ? ptsA : ptsA.slice().reverse();
          const orientedB = match1.which === 'start' ? ptsB : ptsB.slice().reverse();
          chainPts = [...orientedA, ...orientedB];
          if (
            chainPts.length >= 4 &&
            distance(chainPts[0], chainPts[chainPts.length - 1]) <= CLOSE_POLYGON_RING_TOL
          ) {
            chainPts.pop();
            closeLoop = true;
          }
        } else {
          // Single endpoint match (either match0 or match1)
          const m = (match0 ?? match1)!;
          const freeP = match0 ? p1 : p0;
          primaryStroke = m.stroke;
          const basePts = primaryStroke.points.map((pt) => ({ x: pt.x, y: pt.y }));
          const weldPt =
            m.which === 'start' ? basePts[0] : basePts[basePts.length - 1];
          const oppPt =
            m.which === 'start' ? basePts[basePts.length - 1] : basePts[0];
          const adjFree = { x: freeP.x, y: freeP.y };
          if (
            basePts.length >= 3 &&
            distance(adjFree, oppPt) <= CLOSE_POLYGON_RING_TOL
          ) {
            if (isNewHoriz) {
              weldPt.y = oppPt.y;
            } else if (isNewVert) {
              weldPt.x = oppPt.x;
            }
            chainPts = basePts;
            closeLoop = true;
          } else {
            chainPts = m.which === 'end' ? [...basePts, adjFree] : [adjFree, ...basePts];
          }
        }

        // Do not convert into a closed filled polygon if any vertex or edge is attached to / crosses a circuit component
        if (closeLoop && chainPts.length >= 3) {
          const attachedToCircuitComp = activePage.strokes.some((cs) => {
            if (
              cs.shapeType !== 'battery' &&
              cs.shapeType !== 'voltage-source' &&
              cs.shapeType !== 'bulb' &&
              cs.shapeType !== 'bulb-symbol' &&
              cs.shapeType !== 'resistor' &&
              cs.shapeType !== 'switch' &&
              cs.shapeType !== 'fan' &&
              cs.shapeType !== 'ammeter' &&
              cs.shapeType !== 'voltmeter'
            ) {
              return false;
            }
            if (
              chainPts.some((v) =>
                cs.points.some((cp) => Math.hypot(cp.x - v.x, cp.y - v.y) <= 42)
              )
            ) {
              return true;
            }
            for (let k = 0; k < chainPts.length; k++) {
              const a = chainPts[k];
              const b = chainPts[(k + 1) % chainPts.length];
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const lenSq = dx * dx + dy * dy;
              if (lenSq < 1) continue;
              for (const cp of cs.points) {
                const t = Math.max(0, Math.min(1, ((cp.x - a.x) * dx + (cp.y - a.y) * dy) / lenSq));
                const projX = a.x + t * dx;
                const projY = a.y + t * dy;
                if (Math.hypot(cp.x - projX, cp.y - projY) <= 42) return true;
              }
            }
            return false;
          });
          if (attachedToCircuitComp) {
            closeLoop = false;
            chainPts = [...chainPts, { x: chainPts[0].x, y: chainPts[0].y }];
          }
        }

        if (closeLoop && chainPts.length >= 3) {
          const polyShapeType =
            chainPts.length === 3
              ? 'triangle'
              : chainPts.length === 4
              ? 'trapezoid'
              : 'rectangle';
          const closedPolyPts: BezierPoint[] = [
            ...chainPts.map((v, idx) => ({
              x: v.x,
              y: v.y,
              pressure: 0.7,
              twist: idx === 0 ? 999 : undefined,
            })),
            {
              x: chainPts[0].x,
              y: chainPts[0].y,
              pressure: 0.7,
              twist: 999,
            },
          ];
          const polyFillStyle: FillStyleType =
            fillStyle !== 'none'
              ? fillStyle
              : primaryStroke.fillStyle && primaryStroke.fillStyle !== 'none'
              ? primaryStroke.fillStyle
              : 'none';
          weldedIntoExistingStroke = {
            ...primaryStroke,
            isShape: true,
            shapeType: polyShapeType,
            points: closedPolyPts,
            fillStyle: polyFillStyle,
            fillColor:
              polyFillStyle !== 'none'
                ? primaryStroke.fillColor || primaryStroke.color
                : undefined,
            fillTransparency: primaryStroke.fillTransparency ?? fillTransparency,
            keyNodeIndices: undefined,
          };
          weldedClosedIntoPolygon = true;
        } else if (chainPts.length >= 2) {
          const openLinePts: BezierPoint[] = chainPts.map((v, idx) => ({
            x: v.x,
            y: v.y,
            cx: idx > 0 ? (chainPts[idx - 1].x + v.x) / 2 : undefined,
            cy: idx > 0 ? (chainPts[idx - 1].y + v.y) / 2 : undefined,
            pressure: 0.7,
          }));
          weldedIntoExistingStroke = {
            ...primaryStroke,
            isShape: true,
            shapeType: 'line',
            points: openLinePts,
            keyNodeIndices: undefined,
          };
        }
      }
    }

    if (weldedIntoExistingStroke) {
      const updatedStroke = weldedIntoExistingStroke;
      lastCreatedShapeIdsRef.current = [updatedStroke.id];
      clearActiveOverlay();
      // ALWAYS guarantee Undo records the exact pre-weld state!
      suppressNextUndoRecordRef.current = false;
      updateActivePage((page) => {
        const nextStrokes = page.strokes
          .filter((s) => s.id !== weldedRemoveSecondaryId)
          .map((s) => (s.id === updatedStroke.id ? updatedStroke : s));
        const nextSims = page.circuitSims
          ? page.circuitSims.map((sim) => {
              const hasPrimaryOrSecondary =
                sim.strokeIds.includes(updatedStroke.id) ||
                (weldedRemoveSecondaryId ? sim.strokeIds.includes(weldedRemoveSecondaryId) : false);
              if (!hasPrimaryOrSecondary) return sim;
              const filtered = sim.strokeIds.filter((id) => id !== weldedRemoveSecondaryId);
              if (!filtered.includes(updatedStroke.id)) filtered.push(updatedStroke.id);
              return { ...sim, strokeIds: filtered };
            })
          : page.circuitSims;
        return { ...page, strokes: nextStrokes, circuitSims: nextSims };
      }, true);
      staticPageRenderCacheRef.current.delete(activePage.id);
      queueMicrotask(() => renderStaticSceneRef.current?.());

      if (activeTool === 'shape' && weldedClosedIntoPolygon) {
        setSelectedStrokeIds([updatedStroke.id]);
        setSelectedImageId(null);
        setSelectedImageIds([]);
        setActiveNodeStrokeId(isShapeWithoutNodes(updatedStroke) ? null : updatedStroke.id);
        setActiveTool('lasso');
        setShowToolSubBar(true);
      }
      return;
    }

    // Never auto-close or auto-fill un-snapped freehand pen/pencil/highlighter handwriting strokes!
    // Only snapped geometric shapes (isShape === true) can receive automatic fill on pointerUp.
    const canAutoFillStroke =
      isShape &&
      shapeType !== 'line' &&
      shapeType !== 'arrow' &&
      shapeType !== 'spring-pointer' &&
      shapeType !== 'double-arrow' &&
      shapeType !== 'resistor' &&
      shapeType !== 'spring' &&
      shapeType !== 'sine' &&
      shapeType !== 'cosine' &&
      shapeType !== 'parabola' &&
      shapeType !== 'hyperbola' &&
      shapeType !== 'arc' &&
      shapeType !== 'title-box';

    // Respect the selected fillStyle ('none' for outline-only when "Χωρίς Γέμισμα" is active).
    // Exception: 'title-box' ALWAYS comes filled with 90% transparency regardless of toolbar fill/transparency state!
    const isShaded3DShape =
      shapeType === 'shaded-cuboid' ||
      shapeType === 'shaded-cylinder' ||
      shapeType === 'shaded-sphere' ||
      shapeType === 'shaded-pyramid' ||
      shapeType === 'shaded-floor' ||
      shapeType === 'shaded-wedge' ||
      shapeType === 'shaded-arrow';
    const commitFillStyle: FillStyleType =
      isShaded3DShape
        ? 'gradient'
        : shapeType === 'title-box'
          ? 'solid'
          : shapeType === 'hooked-weight'
            ? fillStyle !== 'none'
              ? fillStyle
              : 'solid'
            : canAutoFillStroke
              ? fillStyle
              : 'none';

    const existingFreePtrCount =
      shapeType === 'spring-pointer'
        ? activePage.strokes.filter(
            (s) => s.shapeType === 'spring-pointer' && !s.attachedToSpringId
          ).length
        : 0;
    const freeVecPalette = ['#dc2626', '#2563eb', '#16a34a', '#9333ea', '#ea580c'];
    const newStroke: StrokeObject = {
      id: `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      tool: activeTool === 'highlighter' ? 'highlighter' : activeTool === 'pencil' ? 'pencil' : 'pen',
      penType: penSubType,
      color:
        shapeType === 'spring-pointer'
          ? freeVecPalette[existingFreePtrCount % freeVecPalette.length]
          : strokeColor,
      fillColor:
        commitFillStyle !== 'none'
          ? shapeType === 'hooked-weight' && fillStyle === 'none'
            ? '#94a3b8'
            : strokeColor
          : undefined,
      fillStyle: commitFillStyle,
      fillTransparency: isShaded3DShape ? 0 : shapeType === 'title-box' ? 90 : fillTransparency,
      fillGradient: isShaded3DShape ? 0 : fillGradient,
      width: activeTool === 'highlighter' ? Math.max(16, strokeWidth * 4.5) : strokeWidth,
      opacity: activeTool === 'highlighter' ? 0.42 : 1,
      lineStyle,
      arrowEnd: arrowEnd || shapePreset === 'arrow' || shapeType === 'spring-pointer',
      points: finalPts,
      layerId: activeLayerId,
      isShape,
      shapeType,
      keyNodeIndices: !isShape ? computeFreehandKeyNodeIndices(finalPts) : undefined,
    };

    if (activeTool === 'shape' || isShape) {
      lastCreatedShapeIdsRef.current = [newStroke.id];
    } else {
      lastCreatedShapeIdsRef.current = [];
    }

    // Synchronously draw onto staticCanvasRef at 2x Retina BEFORE clearing activeCanvasRef so there is 0ms gap!
    if (newStroke.tool !== 'highlighter') {
      const sCtx = staticCanvasRef.current?.getContext('2d');
      if (sCtx) {
        sCtx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);
        drawStrokeOnContext(sCtx, newStroke);
      }
    } else {
      // Highlighters are placed in the background layer behind shapes, text & handwriting: trigger instant re-render!
      scheduleCoalescedStaticRender();
    }
    clearActiveOverlay();

    // Never run hand-drawn battery/circuit guessing live on pen/pencil strokes!
    // Hand-drawn circuit recognition ONLY runs when explicitly triggered inside Simulation -> Circuits ("Κυκλώματα").
    updateActivePage((page) => {
      const isHighlighter = newStroke.tool === 'highlighter';
      const strokeZ = isHighlighter
        ? -10000 + (page.strokes || []).filter((s) => s.tool === 'highlighter').length
        : getNextPageZOrder(page);
      const combined = [...page.strokes, { ...newStroke, zOrder: strokeZ }];
      if (newStroke.shapeType === 'resistor') {
        return splitWiresAndSyncPageSims(page, combined, [newStroke.id]);
      }
      // Fast O(1) incremental staticCanvas cache promotion:
      // Plain non-highlighter freehand strokes on the top layer were ALREADY drawn onto staticCanvasRef at 2x Retina above!
      // When they don't overlap text boxes, tape strips, or ruler overlays, promote cachedEntry.strokes so useLayoutEffect skips the 20.13 MB full-page replay!
      if (
        !isHighlighter &&
        !isShape &&
        !rulerState.visible &&
        (page.tapes?.length || 0) === 0 &&
        activeLayerId === (page.layers?.[0]?.id ?? activeLayerId)
      ) {
        const cachedEntry = staticPageRenderCacheRef.current.get(page.id);
        if (
          cachedEntry &&
          cachedEntry.wasActive &&
          cachedEntry.canvas === staticCanvasRef.current &&
          cachedEntry.strokes === page.strokes
        ) {
          const overlapsAnyText =
            Boolean(page.texts && page.texts.length > 0) &&
            (() => {
              const sb = getStrokeBounds(newStroke);
              return page.texts!.some((t) => {
                const tw = t.boxWidth || 200;
                const th = t.boxHeight || (t.fontSize || 20) * 1.5;
                return (
                  sb.minX <= t.x + tw &&
                  sb.maxX >= t.x &&
                  sb.minY <= t.y + th &&
                  sb.maxY >= t.y
                );
              });
            })();
          if (!overlapsAnyText) {
            cachedEntry.strokes = combined;
          }
        }
      }
      return {
        ...page,
        strokes: combined,
      };
    });

    if (
      activeTool === 'shape' &&
      isShape &&
      newStroke.shapeType !== 'line'
    ) {
      setSelectedStrokeIds([newStroke.id]);
      setSelectedImageId(null);
      setSelectedImageIds([]);
      setActiveNodeStrokeId(isShapeWithoutNodes(newStroke) ? null : newStroke.id);
      setActiveTool('lasso');
      setShowToolSubBar(true);
    }

    // Allow attaching extra hooked-weights or spring-pointer onto an ALREADY registered SpringSimConfig,
    // AND auto-snapping hooked-weight / spring-pointer onto unloaded springs when Sim -> Springs is open.
    if (isShape && newStroke.shapeType === 'hooked-weight') {
      const nb = getStrokeBounds(newStroke);
      const mW = Math.max(16, nb.maxX - nb.minX);
      const mH = Math.max(16, nb.maxY - nb.minY);
      const topHookX = (nb.minX + nb.maxX) / 2;
      const topHookY = nb.minY;
      const massCx = topHookX;
      const massCy = (nb.minY + nb.maxY) / 2;
      const isSpringsTabOpen = showSimulationPanel && simActiveCategory === 'springs';
      const validSims = getValidSpringSims(activePage);
      let matchedParentWeightId: string | null = null;
      let matchedUnloadedSpringId: string | null = null;
      let matchedUnloadedSpringFixedEnd: 'start' | 'end' | undefined = undefined;
      let bestDist = 72;
      for (const other of activePage.strokes) {
        if (other.id === newStroke.id) continue;
        if (other.shapeType === 'spring') {
          const existingSimOnSp = validSims.find(
            (sm: any) => sm.eqSpringStrokeId === other.id
          );
          if (!existingSimOnSp) {
            if (
              !isSpringsTabOpen ||
              validSims.some((sm: any) => sm.naturalSpringStrokeId === other.id)
            ) {
              continue;
            }
            const spInfo = getSpringTerminalsAndWidthVec(other);
            let fixedEnd: 'start' | 'end' = other.springSupport?.fixedEnd || 'start';
            if (!other.springSupport?.fixedEnd) {
              const dStart = Math.hypot(
                spInfo.startTerm.x - massCx,
                spInfo.startTerm.y - massCy
              );
              const dEnd = Math.hypot(
                spInfo.endTerm.x - massCx,
                spInfo.endTerm.y - massCy
              );
              fixedEnd = dStart >= dEnd ? 'start' : 'end';
            }
            const fixedPt = fixedEnd === 'start' ? spInfo.startTerm : spInfo.endTerm;
            const freePt = fixedEnd === 'start' ? spInfo.endTerm : spInfo.startTerm;
            const ux = (freePt.x - fixedPt.x) / spInfo.length;
            const uy = (freePt.y - fixedPt.y) / spInfo.length;
            const candHalf = Math.abs(ux) * (mW / 2) + Math.abs(uy) * (mH / 2);
            const candAttachX = massCx - ux * candHalf;
            const candAttachY = massCy - uy * candHalf;
            const dAttach = Math.hypot(candAttachX - freePt.x, candAttachY - freePt.y);
            const dTopHook = Math.hypot(topHookX - freePt.x, topHookY - freePt.y);
            const dFree = Math.min(dAttach, dTopHook);
            if (dFree < bestDist) {
              bestDist = dFree;
              matchedUnloadedSpringId = other.id;
              matchedUnloadedSpringFixedEnd = fixedEnd;
              matchedParentWeightId = null;
            }
            continue;
          }
          const existingChain = getWeightChainIds(activePage, existingSimOnSp.massStrokeId);
          const tailId = existingChain[existingChain.length - 1];
          const tailSt = tailId ? activePage.strokes.find((s) => s.id === tailId) : undefined;
          if (tailSt) {
            const tb = getStrokeBounds(tailSt);
            const dTail = Math.hypot(topHookX - (tb.minX + tb.maxX) / 2, topHookY - tb.maxY);
            if (dTail < bestDist) {
              bestDist = dTail;
              matchedParentWeightId = tailSt.id;
              matchedUnloadedSpringId = null;
            }
          }
        } else if (other.shapeType === 'hooked-weight') {
          const rootId = getWeightChainRootId(activePage, other.id);
          const attachedSimOnOther = validSims.find(
            (sm: any) => sm.massStrokeId === rootId
          );
          if (!attachedSimOnOther) continue;
          const chain = getWeightChainIds(activePage, rootId);
          const tailId = chain[chain.length - 1] || other.id;
          const tailSt = activePage.strokes.find((s) => s.id === tailId) || other;
          const tb = getStrokeBounds(tailSt);
          const botHookX = (tb.minX + tb.maxX) / 2;
          const botHookY = tb.maxY;
          const dW = Math.hypot(topHookX - botHookX, topHookY - botHookY);
          if (dW < bestDist) {
            bestDist = dW;
            matchedParentWeightId = tailSt.id;
            matchedUnloadedSpringId = null;
          }
        }
      }
      if (matchedParentWeightId) {
        const pid = matchedParentWeightId;
        window.setTimeout(() => {
          withSuppressedUndo(() => attachWeightToWeightChain(pid, newStroke.id));
        }, 10);
      } else if (matchedUnloadedSpringId) {
        const sid = matchedUnloadedSpringId;
        const fe = matchedUnloadedSpringFixedEnd;
        window.setTimeout(() => {
          withSuppressedUndo(() => attachMassToSpringAndCreateEquilibriumClone(sid, newStroke.id, fe));
        }, 10);
      }
    } else if (
      isShape &&
      newStroke.shapeType === 'spring-pointer' &&
      newStroke.points.length >= 2
    ) {
      const tailX = newStroke.points[0].x;
      const tailY = newStroke.points[0].y;
      const headPt = newStroke.points[newStroke.points.length - 1];
      const midX = (tailX + headPt.x) / 2;
      const midY = (tailY + headPt.y) / 2;
      const isSpringsTabOpen = showSimulationPanel && simActiveCategory === 'springs';
      let matchedSpringId: string | null = null;
      let bestDist = 82;
      for (const other of activePage.strokes) {
        if (other.id === newStroke.id || other.shapeType !== 'spring') continue;
        const existingSimOnSp = getValidSpringSims(activePage).find(
          (sm: any) => sm.eqSpringStrokeId === other.id || sm.naturalSpringStrokeId === other.id
        );
        if (!existingSimOnSp && !isSpringsTabOpen) continue;
        const spInfo = getSpringTerminalsAndWidthVec(other);
        const fixedEnd: 'start' | 'end' =
          existingSimOnSp?.fixedEnd || other.springSupport?.fixedEnd || 'start';
        const freePt = fixedEnd === 'start' ? spInfo.endTerm : spInfo.startTerm;
        const dTail = Math.hypot(tailX - freePt.x, tailY - freePt.y);
        const dMid = Math.hypot(midX - freePt.x, midY - freePt.y);
        const dSp = Math.min(dTail, dMid);
        if (dSp < bestDist) {
          bestDist = dSp;
          matchedSpringId = other.id;
        }
      }
      if (matchedSpringId) {
        const sid = matchedSpringId;
        window.setTimeout(() => {
          withSuppressedUndo(() => attachPointerToSpring(sid, newStroke.id));
        }, 10);
      }
    }

    lastPenLiftTimeRef.current = nowUp;
    if (newStroke.points.length >= 2) {
      const endPt = newStroke.points[newStroke.points.length - 1];
      endpointSnapHoverRef.current = {
        key: `${newStroke.id}:1`,
        x: endPt.x,
        y: endPt.y,
        rafId: null,
      };
    }

    if (isEndpointMicroTap && lastEndpointTapRef.current) {
      lastEndpointTapRef.current.dotStrokeId = newStroke.id;
    }

    if (isStationaryPenMicroTap && tapTrack) {
      lastStationaryPenTapRef.current = {
        time: nowUp,
        x: tapTrack.startX,
        y: tapTrack.startY,
        strokeId: newStroke.id,
      };
    }
  };

  return handlePointerUp;
}
