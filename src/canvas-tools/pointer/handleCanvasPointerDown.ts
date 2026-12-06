import React from "react";
import { BezierPoint, StrokeObject, TextObject, ToolType, getPageLogicalHeight, getPageLogicalWidth } from "../../types/note";
import { computeFreehandKeyNodeIndices, computeImageSobelEdgeMap, distance } from "../../utils/geometryAndAlgorithms";
import { findAngleVertexAtPoint, hitTestAngleArmHandle, isSameAngleEditor } from "../../utils/interactiveAngleTool";
import { getActiveCircuitSim, toggleSwitchStrokeGroup } from "../../simulations";
import { triggerHookeGraphDotPulse } from "../../simulations/modules/springs/renderSpringOverlay";
import { isHookeMultiSpringPage } from "../../features/livePdf/hookeLivePdfLock";
import { getNaturalOuterOrbitRadiusPx, normalizeCovalentAtomPositions } from "../../utils/periodicTableData";
import type { NotePage, Notebook } from "../../types/note";
import type { GravityGraphKey } from "../../simulations/modules/gravity/types";

export interface createCanvasPointerDownHandlerCtx {
  activeNotebook: Notebook;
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

export function createCanvasPointerDownHandler(ctx: createCanvasPointerDownHandlerCtx) {
  const {
    acceptCircuitCompletionProposal,
    activeAngleEditorRef,
    activeBezierNodeRef,
    activeCanvasRef,
    activeChemCorrectionRef,
    activeCtxRef,
    activeDeleteNodeRef,
    activeDrawingPageIndexRef,
    activeLayerId,
    activeNodeStrokeId,
    activeNotebook,
    activePage,
    activePageIndex,
    activePageIndexLiveRef,
    activePointerIdRef,
    activePointerTypeRef,
    activeTool,
    addNodeLongPressRef,
    atomOverlayHitRef,
    autoSwitchHitRef,
    autoSwitchHitsRef,
    cancelAddNodeLongPress,
    cancelCircuitCompletionProposal,
    cancelEndpointSnapPulse,
    cancelLaserTimers,
    cancelNodeMagnetTimer,
    cancelScrollMomentum,
    canvasRectRef,
    circuitProposal,
    clearActiveOverlay,
    computeHoverAddNodePoint,
    currentStrokePtsRef,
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
    draggingTextRef,
    drawEraserCursorOverlay,
    drawInitialDot,
    edgeMapRef,
    editingTextId,
    endpointTapDownRef,
    eraseAtPoints,
    eraserDidModifyRef,
    eraserUndoRecordedRef,
    findNearestStrokeEndpoint,
    findSelectableObjectAtPagePoint,
    fingerEmptyTapTrackRef,
    focusAndPlaceCaretInTextBox,
    forceOverlayHitRef,
    forceSimAnimRef,
    getActiveAtomSim,
    getActiveForceSim,
    getActiveSpringSim,
    getCanvasPointFromNative,
    getEffectiveTextBold,
    getEffectiveTextFontFamily,
    getEffectiveTextShadow,
    getSelectionBounds,
    getStrokeBounds,
    gravityOverlayHitRef,
    getTextCaretAndWordAtPoint,
    getValidFreehandKeyNodeIndices,
    handleAlignSelected,
    handleAtomSimAction,
    handleForceSimAction,
    handleGroupSelected,
    handleUngroupSelected,
    heatSim,
    hitTestMathGraphHandle,
    hitTestWaveAxesGuideHandle,
    holdAnchorPtRef,
    hoverAddNodePreviewRef,
    imageCropMode,
    imageElementsCacheRef,
    insertNodeAtHoverPreview,
    isActivelyErasingRef,
    isClientPointInLassoSelection,
    isClientPointOnSelectableOrLasso,
    isClientPointOnTextElementGlyphs,
    isDraggingSelectionRef,
    isDrawingRef,
    isLivePdfMode,
    isMoveOnlyLassoSelection,
    isPagePointOnTextGlyphs,
    isPointNearStroke,
    isReadyMadeSimComponent,
    isShapeWithoutNodes,
    isSimulating,
    isSpringPaused,
    isSpringSimulating,
    knifeCutPtsRef,
    knifeCutTargetId,
    laserPageIdRef,
    laserStrokesRef,
    lassoAdditiveRef,
    lassoPolygonRef,
    lastAngleTapRef,
    lastChemCorrectionClickTimeRef,
    lastCreatedShapeIdsRef,
    lastEraserPtRef,
    lastHoldMoveTimeRef,
    lastPenActivityTimeRef,
    lastRawCanvasPtRef,
    lastTextCreatedTimeRef,
    lastTextTapRef,
    lastReactionTapRef,
    livePdfSimButtonsRef,
    mathGraphDragRef,
    outsidePanDragRef,
    penTapTrackRef,
    pencilOnlyMode,
    pinchStateRef,
    proposalOverlayHitRef,
    pushUndoSnapshot,
    releaseActiveTextBox,
    renderLaserOverlay,
    renderStaticSceneRef,
    resetStudentLivePdfSandbox,
    resolveMathGraphDiagram,
    resolveTextResizeHandleFromRect,
    resolveWaveAxesDiagram,
    selectedImageId,
    selectedImageIds,
    selectedGravityGraphKeys,
    selectedLassoTextIds,
    selectedReactionSimIdRef,
    selectedReactionSimIdsRef,
    selectedSpringGraphKeys,
    selectedStrokeIds,
    selectedTextId,
    selectionTransformRef,
    setActiveAngleEditor,
    setActiveChemCorrection,
    setActiveNodeStrokeId,
    setActivePageIndex,
    setActiveTool,
    setDraggingNodeIdx,
    setEditingCaretRange,
    setEditingReactionSimId,
    setEditingTextId,
    setFocusedNodeUiSynced,
    setForceSimAnim,
    setHookeLineAnim,
    setImageCropMode,
    setIsSimulating,
    setIsSpringPaused,
    setIsSpringSimulating,
    setSelectedHookeSpringId,
    setSelectedGravityGraphKeys,
    setSelectedImageId,
    setSelectedImageIds,
    setSelectedLassoTextIds,
    setSelectedReactionSimId,
    setSelectedReactionSimIds,
    setSelectedSpringGraphKey,
    setSelectedSpringGraphKeys,
    setSelectedStrokeIds,
    setSelectedTextId,
    setShowToolSubBar,
    setSimCircuitSwitchClosed,
    setSpringGraphClearTick,
    setSqueezePalettePos,
    setTextAlign,
    setTextBold,
    setTextFontFamily,
    setTextFontSize,
    setTextShadow,
    setWaveGuideColor,
    shapePreset,
    shiftKeyPressedRef,
    showSimulationPanel,
    showToast,
    simActiveCategory,
    simCircuitSwitchClosed,
    snappedCurrentStrokeRef,
    springOverlayHitRef,
    springSimElapsedRef,
    springSimLastFrameTimeRef,
    squeezePalettePos,
    staticCanvasMapRef,
    staticCanvasRef,
    stopPullToAddPageHold,
    strokeColor,
    suppressNextUndoRecordRef,
    textAlign,
    textBold,
    textEditUndoRecordedForIdRef,
    textFontFamily,
    textFontSize,
    textShadow,
    unhookingDragStrokeIdsRef,
    updateActivePage,
    updateActiveSpringSimConfig,
    wakeSimCanvas,
    waveGuideDragRef,
    zoomRef,
    CANVAS_DPR
  } = ctx;

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>, pageIdx = activePageIndex) => {
    if (draggingTextRef.current) return;
    const isPen = e.pointerType === 'pen';

    // If a text box is currently selected/editing in Lasso or Text mode and the user touches or puts the Pencil within 32px of its border,
    // treat it as resizing/moving that text box (never intercept when a drawing tool like Pen/Pencil/Highlighter/Shape/Eraser is active!).
    const currentActiveTxtId = selectedTextId || editingTextId;
    if (
      currentActiveTxtId &&
      pageIdx === activePageIndex &&
      (activeTool === 'lasso' || activeTool === 'text')
    ) {
      const activeTxtEl = document.querySelector(
        `[data-text-id="${currentActiveTxtId}"]`
      ) as HTMLElement | null;
      const targetPageForTxt = activeNotebook.pages[pageIdx] || activePage;
      const activeTxtObj = (targetPageForTxt.texts || []).find((t) => t.id === currentActiveTxtId);
      if (activeTxtEl && activeTxtObj) {
        const rect = activeTxtEl.getBoundingClientRect();
        const edgeHandle = resolveTextResizeHandleFromRect(e.clientX, e.clientY, rect, 14);
        const isOnTextGlyphs = isClientPointOnTextElementGlyphs(e.clientX, e.clientY, activeTxtEl, 6);
        if (edgeHandle || isOnTextGlyphs) {
          if (edgeHandle) {
            e.preventDefault();
          }
          e.stopPropagation();
          outsidePanDragRef.current = null;
          cancelScrollMomentum();
          const curBoxW = activeTxtEl.offsetWidth || (activeTxtObj.isMath ? 0 : activeTxtObj.boxWidth) || 180;
          const curBoxH = activeTxtEl.offsetHeight || (activeTxtObj.isMath ? 0 : activeTxtObj.boxHeight) || 48;
          draggingTextRef.current = {
            id: activeTxtObj.id,
            pageIdx,
            pointerId: e.pointerId,
            startClientX: e.clientX,
            startClientY: e.clientY,
            origX: activeTxtObj.x,
            origY: activeTxtObj.y,
            origW: curBoxW,
            origH: curBoxH,
            origFontSize: activeTxtObj.fontSize,
            pW: getPageLogicalWidth(targetPageForTxt),
            pH: getPageLogicalHeight(targetPageForTxt),
            resizeHandle: edgeHandle || undefined,
            moved: false,
            wasAlreadySelected: true,
            wasAlreadyEditing: editingTextId === activeTxtObj.id,
            startedOnTextarea: false,
          };
          setSelectedTextId(activeTxtObj.id);
          return;
        } else {
          setSelectedTextId(null);
          setEditingTextId(null);
        }
      }
    }

    if (isPen) {
      // If a pen stroke is already actively drawing with another pointerId, ignore duplicate pointerdown
      if (
        isDrawingRef.current &&
        activePointerTypeRef.current === 'pen' &&
        activePointerIdRef.current !== null &&
        activePointerIdRef.current !== e.pointerId
      ) {
        return;
      }
      // APPLE PENCIL HARDWARE PRIORITY:
      // Always register Apple Pencil contact immediately! Cancel any palm-induced pinch/pan state.
      lastPenActivityTimeRef.current = performance.now();
      pinchStateRef.current = null;
      outsidePanDragRef.current = null;
      fingerEmptyTapTrackRef.current = null;
      stopPullToAddPageHold();
      cancelScrollMomentum();

      // If a stray palm 'touch' stroke was in progress, wipe it immediately so the Apple Pencil takes over!
      if (isDrawingRef.current && activePointerTypeRef.current === 'touch') {
        isDrawingRef.current = false;
        currentStrokePtsRef.current = [];
        snappedCurrentStrokeRef.current = null;
        clearActiveOverlay();
      }
    } else if (e.pointerType === 'touch') {
      const nev = e.nativeEvent as PointerEvent;
      if ((nev.width && nev.width > 72) || (nev.height && nev.height > 72)) return;

      if (
        (isDrawingRef.current && activePointerTypeRef.current === 'pen') ||
        performance.now() - lastPenActivityTimeRef.current < 240
      ) {
        return;
      }
      if (isDrawingRef.current && activePointerIdRef.current !== null && activePointerIdRef.current !== e.pointerId) return;

      if (pinchStateRef.current?.active) return;

      const hadActiveTextOnTouch = Boolean(selectedTextId || editingTextId);

      // When Pencil-Only Mode is ON (or in Live PDF Student View), 1 finger on a simulation/selectable object interacts with it;
      // 1 finger on empty paper scrolls the page smoothly!
      if (pencilOnlyMode || isLivePdfMode) {
        if (isClientPointOnSelectableOrLasso(e.clientX, e.clientY, e.currentTarget)) {
          outsidePanDragRef.current = null;
          fingerEmptyTapTrackRef.current = null;
          cancelScrollMomentum();
        } else {
          return;
        }
      } else {
        if (hadActiveTextOnTouch) {
          releaseActiveTextBox();
          if (
            activeTool === 'text' &&
            !isClientPointOnSelectableOrLasso(e.clientX, e.clientY, e.currentTarget)
          ) {
            return;
          }
        }
        // When Finger Drawing is enabled (!pencilOnlyMode) or Laser is active, let the finger act like the pencil for the active tool
        outsidePanDragRef.current = null;
        cancelScrollMomentum();
      }
    } else {
      // Block delayed compatibility mouse events synthesized by the browser ~35-60ms after Apple Pencil / touch contact
      if (
        (isDrawingRef.current && activePointerTypeRef.current && activePointerTypeRef.current !== 'mouse') ||
        performance.now() - lastPenActivityTimeRef.current < 260
      ) {
        return;
      }
      if (
        isDrawingRef.current &&
        activePointerIdRef.current !== null &&
        activePointerIdRef.current !== e.pointerId
      ) {
        return;
      }
    }

    const effectiveTool: ToolType = activeTool;

    // Switch active page immediately if user touches another page in the Word-style vertical stack!
    const targetPage = activeNotebook.pages[pageIdx] || activePage;
    activeDrawingPageIndexRef.current = pageIdx;
    activePageIndexLiveRef.current = pageIdx;
    if (pageIdx !== activePageIndex) {
      setActivePageIndex(pageIdx);
    }

    const stCanvas = staticCanvasMapRef.current.get(targetPage.id);
    if (stCanvas) staticCanvasRef.current = stCanvas;
    activeCanvasRef.current = e.currentTarget;
    const aCtx =
      (e.currentTarget.getContext('2d', { desynchronized: true }) as CanvasRenderingContext2D) ||
      e.currentTarget.getContext('2d');
    if (aCtx) {
      aCtx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);
      aCtx.imageSmoothingEnabled = true;
      aCtx.imageSmoothingQuality = 'high';
      activeCtxRef.current = aCtx;
    }

    if (squeezePalettePos) {
      setSqueezePalettePos(null);
    }

    const activeLayer = targetPage.layers.find((l) => l.id === activeLayerId);
    if (activeLayer?.locked && ['pen', 'pencil', 'highlighter', 'eraser', 'shape'].includes(effectiveTool)) {
      showToast('🔒 Το επιλεγμένο Layer είναι κλειδωμένο!');
      return;
    }

    canvasRectRef.current = e.currentTarget.getBoundingClientRect();
    const pt = getCanvasPointFromNative(e.clientX, e.clientY, e.pressure);
    const isIgnoredPencilOnlyTouch =
      e.pointerType === 'touch' &&
      pencilOnlyMode &&
      effectiveTool !== 'lasso' &&
      effectiveTool !== 'direct-node';
    if (!isIgnoredPencilOnlyTouch) {
      lastRawCanvasPtRef.current = pt;
    }
    if (isPen) {
      penTapTrackRef.current = {
        startTime: performance.now(),
        startX: pt.x,
        startY: pt.y,
        maxDist: 0,
      };
    } else {
      penTapTrackRef.current = null;
    }

    // 0a-knife. 1-Shot Shape Knife Cut Mode: draw a red dashed cut line/angle across the selected shape!
    if (knifeCutTargetId) {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      activePointerIdRef.current = e.pointerId;
      activePointerTypeRef.current = e.pointerType;
      isDrawingRef.current = true;
      knifeCutPtsRef.current = [{ x: pt.x, y: pt.y }];
      return;
    }

    // 0a-0. Interactive Circuit Completion Proposal ("✨ Ολοκλήρωση"):
    //       1-Tap on "✓ Αποδοχή" check button, "✕" cancel button, or drag any of the 4 Corner Nodes (tl, tr, br, bl)!
    // 0-livepdf. Interactive Play/Stop & Switch Pills on Simulation Borders in Live PDF Mode
    if (isLivePdfMode && livePdfSimButtonsRef.current.length > 0) {
      const curZ = Math.max(0.3, zoomRef?.current || 1);
      const liveBtnPad =
        e.pointerType === 'touch' && curZ < 0.75 ? Math.min(26, Math.round(11 / curZ)) : 4;
      for (const lBtn of livePdfSimButtonsRef.current) {
        if (
          pt.x >= lBtn.x1 - liveBtnPad &&
          pt.x <= lBtn.x2 + liveBtnPad &&
          pt.y >= lBtn.y1 - liveBtnPad &&
          pt.y <= lBtn.y2 + liveBtnPad
        ) {
          e.preventDefault();
          if (lBtn.kind === 'circuit-play') {
            setIsSimulating((v: any) => !v);
          } else if (lBtn.kind === 'circuit-switch') {
            const targetSimId = lBtn.simId;
            const curSim = (activePage.circuitSims || []).find(
              (s) => !targetSimId || s.id === targetSimId
            );
            const nextClosed = curSim
              ? !curSim.switchClosed
              : !simCircuitSwitchClosed;
            if (nextClosed) {
              setIsSimulating(true);
            }
            updateActivePage((page) => ({
              ...page,
              circuitSims: (page.circuitSims || []).map((s) =>
                !targetSimId || s.id === targetSimId
                  ? { ...s, switchClosed: nextClosed }
                  : s
              ),
            }));
            if (!targetSimId || targetSimId === getActiveCircuitSim(activePage)?.id) {
              setSimCircuitSwitchClosed(nextClosed);
            }
          } else if (lBtn.kind === 'circuit-flow') {
            const targetSimId = lBtn.simId;
            const curSim = (activePage.circuitSims || []).find(
              (s) => !targetSimId || s.id === targetSimId
            );
            if (curSim && curSim.switchClosed === false) {
              return;
            }
            const curShow = typeof curSim?.showElectrons === 'boolean' ? curSim.showElectrons : true;
            const curDir: 'electrons' | 'conventional' = curSim?.flowDirection || 'electrons';
            // Cycle: e⁻ (electrons) -> I (conventional) -> OFF -> e⁻ (electrons)
            let nextShow = true;
            let nextDir: 'electrons' | 'conventional' = 'electrons';
            if (curShow && curDir === 'electrons') {
              nextShow = true;
              nextDir = 'conventional';
            } else if (curShow && curDir === 'conventional') {
              nextShow = false;
              nextDir = 'electrons';
            } else {
              nextShow = true;
              nextDir = 'electrons';
            }
            if (nextShow) {
              setIsSimulating(true);
            }
            updateActivePage(
              (page) => ({
                ...page,
                circuitSims: (page.circuitSims || []).map((s) =>
                  !targetSimId || s.id === targetSimId
                    ? { ...s, showElectrons: nextShow, flowDirection: nextDir }
                    : s
                ),
              }),
              false
            );
            showToast(
              !nextShow
                ? 'Φορτία κυκλώματος: Κρυφά'
                : nextDir === 'electrons'
                ? '🟢 Κίνηση Ηλεκτρονίων (e⁻ : από − προς +)'
                : '🔵 Συμβατική Φορά Ρεύματος (I : από + προς −)'
            );
          } else if (lBtn.kind === 'spring-play') {
            if (isSpringSimulating && !isSpringPaused) {
              // Stop -> return spring cleanly to exact equilibrium position for ruler measurement!
              setIsSpringSimulating(false);
              setIsSpringPaused(false);
              springSimElapsedRef.current = 0;
              springSimLastFrameTimeRef.current = null;
              setSpringGraphClearTick((t: any) => t + 1);
            } else {
              setIsSpringSimulating(true);
              setIsSpringPaused(false);
            }
          } else if (lBtn.kind === 'spring-reset') {
            resetStudentLivePdfSandbox?.();
          } else if (lBtn.kind === 'force-play') {
            updateActivePage(
              (page) => ({
                ...page,
                forceSims: (page.forceSims || []).map((s) =>
                  !lBtn.simId || s.id === lBtn.simId ? { ...s, isPaused: !s.isPaused } : s
                ),
              }),
              false
            );
          } else if (lBtn.kind === 'atom-play') {
            updateActivePage(
              (page) => ({
                ...page,
                atomSims: (page.atomSims || []).map((s) =>
                  !lBtn.simId || s.id === lBtn.simId
                    ? { ...s, isRotating: s.isRotating === false ? true : false }
                    : s
                ),
              }),
              false
            );
          }
          isDrawingRef.current = false;
          activePointerIdRef.current = null;
          activePointerTypeRef.current = null;
          return;
        }
      }
    }

    if (circuitProposal && circuitProposal.pageId === targetPage.id && proposalOverlayHitRef.current) {
      const hit = proposalOverlayHitRef.current;
      if (
        pt.x >= hit.acceptBox.x1 - 6 &&
        pt.x <= hit.acceptBox.x2 + 6 &&
        pt.y >= hit.acceptBox.y1 - 6 &&
        pt.y <= hit.acceptBox.y2 + 6
      ) {
        e.preventDefault();
        acceptCircuitCompletionProposal();
        isDrawingRef.current = false;
        activePointerIdRef.current = null;
        activePointerTypeRef.current = null;
        return;
      }
      if (
        pt.x >= hit.cancelBox.x1 - 6 &&
        pt.x <= hit.cancelBox.x2 + 6 &&
        pt.y >= hit.cancelBox.y1 - 6 &&
        pt.y <= hit.cancelBox.y2 + 6
      ) {
        e.preventDefault();
        cancelCircuitCompletionProposal();
        isDrawingRef.current = false;
        activePointerIdRef.current = null;
        activePointerTypeRef.current = null;
        return;
      }
      const cornerOrder: ('tl' | 'tr' | 'br' | 'bl')[] = ['tl', 'tr', 'br', 'bl'];
      for (const cKey of cornerOrder) {
        const cPt = hit.corners[cKey];
        if (Math.hypot(pt.x - cPt.x, pt.y - cPt.y) <= 30) {
          e.preventDefault();
          draggingProposalCornerRef.current = cKey;
          activePointerIdRef.current = e.pointerId;
          activePointerTypeRef.current = e.pointerType;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
          isDrawingRef.current = true;
          return;
        }
      }
    }

    // 0a-forces. Interactive Forces Simulation Canvas Buttons & Handles:
    //            - On-Canvas Pill Buttons (Ανάλυση, Σύνθεση, Δυνάμεις, Παύση, Τροχιά, Συνισταμένη, ◀, ▶, Υπολογισμοί)
    //            - Draggable Vector Tips (F, F1, F2, or Free Vector Tip >), Origin Dot, Green Incline Peak Handle, Paused Pendulum Bob & Calc Card
    if (
      forceOverlayHitRef.current &&
      ((showSimulationPanel && simActiveCategory === 'forces') || isLivePdfMode) &&
      effectiveTool !== 'eraser' &&
      effectiveTool !== 'laser'
    ) {
      const fHit = forceOverlayHitRef.current;
      const curForceSim = getActiveForceSim(targetPage);
      if (!fHit.simId || (curForceSim && curForceSim.id === fHit.simId)) {
        // 1) Check 'calc-box' FIRST so clicking inside the calculation box drags it instead of dismissing it
        const calcHandle = fHit.handles.find((h: any) => h.kind === 'calc-box');
        if (
          calcHandle &&
          Math.abs(pt.x - calcHandle.x) <= (calcHandle.w || 236) / 2 &&
          Math.abs(pt.y - calcHandle.y) <= (calcHandle.h || 110) / 2
        ) {
          e.preventDefault();
          if (selectedStrokeIds.length > 0) setSelectedStrokeIds([]);
          if (activeNodeStrokeId) setActiveNodeStrokeId(null);
          forceSimAnimRef.current = null;
          setForceSimAnim(null);
          pushUndoSnapshot(targetPage);
          draggingForceHandleRef.current = {
            simId: fHit.simId,
            kind: 'calc-box',
            startX: pt.x,
            startY: pt.y,
            origOriginX: curForceSim?.originX ?? calcHandle.x,
            origOriginY: curForceSim?.originY ?? calcHandle.y,
            origCalcX: calcHandle.x - (calcHandle.w || 236) / 2,
            origCalcY: calcHandle.y - (calcHandle.h || 110) / 2,
          };
          activePointerIdRef.current = e.pointerId;
          activePointerTypeRef.current = e.pointerType;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
          isDrawingRef.current = true;
          return;
        }

        // If calculations are open and user clicked anywhere outside calc-box, close them & uncheck checkbox!
        const hadOpenCalc = (targetPage.forceSims || []).some((s) => Boolean(s.showCalc));
        if (hadOpenCalc) {
          updateActivePage(
            (page) => ({
              ...page,
              forceSims: (page.forceSims || []).map((s) =>
                s.showCalc ? { ...s, showCalc: false } : s
              ),
            }),
            false
          );
        }

        for (const btn of fHit.buttons) {
          if (
            pt.x >= btn.x1 - 4 &&
            pt.x <= btn.x2 + 4 &&
            pt.y >= btn.y1 - 4 &&
            pt.y <= btn.y2 + 4
          ) {
            e.preventDefault();
            if (selectedStrokeIds.length > 0) setSelectedStrokeIds([]);
            if (activeNodeStrokeId) setActiveNodeStrokeId(null);
            handleForceSimAction(
              curForceSim ? { ...curForceSim, showCalc: false } : null,
              btn.action
            );
            isDrawingRef.current = false;
            activePointerIdRef.current = null;
            activePointerTypeRef.current = null;
            return;
          }
        }
        // Always allow dragging active Force Sim vector tips (F1, F2, F), origin dot, pendulum bob & incline peak
        // even while in Lasso mode (so right after creating a force sim, dragging any arrow tip smoothly changes its angle
        // while keeping its F₁/F₂/F name fixed!). Pick the CLOSEST matching handle so closely-spaced arrows never collide.
        let bestHandle: (typeof fHit.handles)[number] | null = null;
        let bestHandleDist = Infinity;
        for (const h of fHit.handles) {
          if (h.kind === 'calc-box') continue;
          if (
            effectiveTool === 'lasso' &&
            h.kind !== 'pendulum-bob' &&
            h.kind !== 'incline-peak' &&
            h.kind !== 'f1-tip' &&
            h.kind !== 'f2-tip' &&
            h.kind !== 'analysis-tip' &&
            h.kind !== 'origin'
          ) {
            continue;
          }
          const d = Math.hypot(pt.x - h.x, pt.y - h.y);
          if (d <= h.r && d < bestHandleDist) {
            bestHandleDist = d;
            bestHandle = h;
          }
        }
        if (bestHandle) {
          const h = bestHandle;
          e.preventDefault();
          if (selectedStrokeIds.length > 0) setSelectedStrokeIds([]);
          if (activeNodeStrokeId) setActiveNodeStrokeId(null);
          forceSimAnimRef.current = null;
          setForceSimAnim(null);
          pushUndoSnapshot(targetPage);
          const targetVecStroke = h.strokeId
            ? targetPage.strokes.find((s) => s.id === h.strokeId)
            : curForceSim?.primaryStrokeId
            ? targetPage.strokes.find((s) => s.id === curForceSim.primaryStrokeId)
            : undefined;
          const initOx =
            targetVecStroke && targetVecStroke.points.length >= 2
              ? targetVecStroke.points[0].x
              : curForceSim?.originX ?? h.x;
          const initOy =
            targetVecStroke && targetVecStroke.points.length >= 2
              ? targetVecStroke.points[0].y
              : curForceSim?.originY ?? h.y;
          draggingForceHandleRef.current = {
            simId: fHit.simId,
            kind: h.kind,
            strokeId: h.strokeId,
            startX: pt.x,
            startY: pt.y,
            origOriginX: initOx,
            origOriginY: initOy,
            origCalcX: h.x - (h.w || 236) / 2,
            origCalcY: h.y - (h.h || 110) / 2,
          };
          activePointerIdRef.current = e.pointerId;
          activePointerTypeRef.current = e.pointerType;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
          isDrawingRef.current = true;
          renderStaticSceneRef.current();
          return;
        }

        if (hadOpenCalc) {
          e.preventDefault();
          isDrawingRef.current = false;
          activePointerIdRef.current = null;
          activePointerTypeRef.current = null;
          return;
        }
      }
    }

    // 0a-atoms. Interactive Atom Simulation Canvas Buttons, Reaction Card Selection/Resize/Drag, Valence Electrons & Nuclei:
    const hasUnifiedMultiReactionSel = (selectedReactionSimIdsRef?.current?.length || 0) > 0;
    const hasReactionOverlayCard = (atomOverlayHitRef.current?.reactionCards?.length || 0) > 0;
    const allowReactionInteraction =
      !hasUnifiedMultiReactionSel &&
      ((showSimulationPanel && simActiveCategory === 'atoms') ||
        isLivePdfMode ||
        (hasReactionOverlayCard &&
          (effectiveTool === 'lasso' ||
            effectiveTool === 'text' ||
            Boolean(selectedReactionSimIdRef.current))));
    if (
      atomOverlayHitRef.current &&
      allowReactionInteraction &&
      effectiveTool !== 'eraser' &&
      effectiveTool !== 'laser'
    ) {
      const aHit = atomOverlayHitRef.current;

      // 0-btn) Priority 1: Explicit 3D Window Controls (☁️ Νέφος ON/OFF, ✕ Close, 3D Molecule Tabs) & Reaction View Toggle (2D/3D, ➔, Bond Label)
      // Execute immediately on pointerdown with generous touch/pen padding so they never get swallowed by reaction card drag or 3D card drag on iPad!
      for (const btn of [...aHit.buttons].reverse()) {
        const isImmediateControlBtn =
          btn.action === 'toggle-charge-cloud' ||
          btn.action === 'close-3d-molecule' ||
          btn.action === 'close-2d-atoms' ||
          btn.action === 'delete-atom-sim' ||
          btn.action.startsWith('select-3d-mol:') ||
          btn.action === 'toggle-reaction-view-mode' ||
          btn.action === 'toggle-reaction-flow' ||
          btn.action === 'toggle-bond-label';
        if (!isImmediateControlBtn) continue;
        if (
          pt.x >= btn.x1 - 8 &&
          pt.x <= btn.x2 + 8 &&
          pt.y >= btn.y1 - 8 &&
          pt.y <= btn.y2 + 8
        ) {
          e.preventDefault();
          if (selectedStrokeIds.length > 0) setSelectedStrokeIds([]);
          if (activeNodeStrokeId) setActiveNodeStrokeId(null);
          const targetAtomSim =
            (targetPage.atomSims || []).find((s) => s.id === btn.simId) ||
            getActiveAtomSim(targetPage);
          handleAtomSimAction(targetAtomSim, btn.action);
          isDrawingRef.current = false;
          activePointerIdRef.current = null;
          activePointerTypeRef.current = null;
          return;
        }
      }

      // 0-corner) Corner Resize Handles of Selected Reaction Equation Card (tight 10px radius so they never swallow taps on compounds!)
      if (selectedReactionSimIdRef.current) {
        const selRc = (aHit.reactionCards || []).find(
          (rc: any) => rc.simId === selectedReactionSimIdRef.current
        );
        if (selRc) {
          const corners = [
            { x: selRc.x1, y: selRc.y1 },
            { x: selRc.x2, y: selRc.y1 },
            { x: selRc.x1, y: selRc.y2 },
            { x: selRc.x2, y: selRc.y2 },
          ];
          const hitCorner = corners.find((c) => Math.hypot(pt.x - c.x, pt.y - c.y) <= 16);
          if (hitCorner) {
            e.preventDefault();
            pushUndoSnapshot(targetPage);
            const cardCenterY = (selRc.y1 + selRc.y2) / 2;
            draggingAtomHandleRef.current = {
              simId: selRc.simId,
              kind: 'reaction-card-resize',
              atomId: selRc.simId,
              startX: pt.x,
              startY: pt.y,
              origAtomX: selRc.cx,
              origAtomY: cardCenterY,
              curX: pt.x,
              curY: pt.y,
              origCentralR: Math.max(24, Math.hypot(pt.x - selRc.cx, pt.y - cardCenterY)),
              origScale: selRc.scale,
            };
            activePointerIdRef.current = e.pointerId;
            activePointerTypeRef.current = e.pointerType;
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore
            }
            isDrawingRef.current = true;
            return;
          }
        }
      }

      const startReactionCardMove = (
        rc: NonNullable<typeof aHit.reactionCards>[number],
        pendingAction?: string
      ) => {
        e.preventDefault();
        // Διπλό κλικ πάνω σε αντίδραση (με κλειστό Sim) -> άμεσο inline text edit πάνω στο χαρτί!
        if (!showSimulationPanel && !isLivePdfMode && setEditingReactionSimId) {
          const nowTap = performance.now();
          const prevTap = lastReactionTapRef?.current;
          const isDoubleTap =
            e.detail >= 2 ||
            (prevTap && prevTap.simId === rc.simId && nowTap - prevTap.ts < 380);
          if (isDoubleTap) {
            if (lastReactionTapRef) lastReactionTapRef.current = null;
            selectedReactionSimIdRef.current = rc.simId;
            setSelectedReactionSimId(rc.simId);
            setEditingReactionSimId(rc.simId);
            wakeSimCanvas?.();
            return;
          }
          if (lastReactionTapRef) {
            lastReactionTapRef.current = { simId: rc.simId, ts: nowTap };
          }
        }
        if (selectedStrokeIds.length > 0) setSelectedStrokeIds([]);
        if (selectedImageIds.length > 0) setSelectedImageIds([]);
        if (selectedImageId) setSelectedImageId(null);
        if (activeNodeStrokeId) setActiveNodeStrokeId(null);
        if (selectedTextId) setSelectedTextId(null);
        pushUndoSnapshot(targetPage);
        selectedReactionSimIdRef.current = rc.simId;
        setSelectedReactionSimId(rc.simId);
        const targetSimForCard = (targetPage.atomSims || []).find((s) => s.id === rc.simId);
        draggingAtomHandleRef.current = {
          simId: rc.simId,
          kind: 'reaction-card-move',
          atomId: rc.simId,
          startX: pt.x,
          startY: pt.y,
          origAtomX: rc.cx,
          origAtomY: rc.topY,
          curX: pt.x,
          curY: pt.y,
          origMol3DBoxX: targetSimForCard?.mol3DBoxX,
          origMol3DBoxY: targetSimForCard?.mol3DBoxY,
          origAtomsSnapshot: normalizeCovalentAtomPositions(
            targetSimForCard?.atoms || [],
            targetSimForCard?.bonds
          ).map((a) => ({
            id: a.id,
            x: a.x,
            y: a.y,
            r: a.outerRadiusPx || getNaturalOuterOrbitRadiusPx(a.z),
          })),
          pendingButtonAction: pendingAction,
        };
        activePointerIdRef.current = e.pointerId;
        activePointerTypeRef.current = e.pointerType;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        isDrawingRef.current = true;
      };

      // 0-term) Priority 2: Clicking directly on the letters of ANY Reactant or Product Compound (`click-reaction-term:...`)
      // ONLY opens 2D/3D atom models when the Sim panel is open (or Live PDF); when Sim is closed, clicking selects/drags the reaction cleanly!
      const matchingTermBtns =
        showSimulationPanel || isLivePdfMode
          ? [...aHit.buttons]
              .reverse()
              .filter(
                (b) =>
                  b.action.startsWith('click-reaction-term:') &&
                  pt.x >= b.x1 &&
                  pt.x <= b.x2 &&
                  pt.y >= b.y1 &&
                  pt.y <= b.y2
              )
              .sort((a, b) => {
                const cxA = (a.x1 + a.x2) * 0.5;
                const cxB = (b.x1 + b.x2) * 0.5;
                return Math.abs(pt.x - cxA) - Math.abs(pt.x - cxB);
              })
          : [];
      for (const btn of matchingTermBtns.slice(0, 1)) {
        if (btn) {
          // Αν η κάρτα αντίδρασης είναι ΗΔΗ επιλεγμένη (μπλε περίγραμμα), επέτρεψε το drag της κάρτας από οπουδήποτε, και αν απλώς γίνει κλικ χωρίς μετακίνηση εκτέλεσε το click-reaction-term!
          if (selectedReactionSimIdRef.current === btn.simId) {
            const selRc = (aHit.reactionCards || []).find((rc: any) => rc.simId === btn.simId);
            if (selRc) {
              startReactionCardMove(selRc, btn.action);
              return;
            }
          }

          e.preventDefault();
          if (selectedStrokeIds.length > 0) setSelectedStrokeIds([]);
          if (selectedImageIds.length > 0) setSelectedImageIds([]);
          if (selectedImageId) setSelectedImageId(null);
          if (activeNodeStrokeId) setActiveNodeStrokeId(null);
          if (selectedTextId) setSelectedTextId(null);
          const targetAtomSim =
            (targetPage.atomSims || []).find((s) => s.id === btn.simId) ||
            getActiveAtomSim(targetPage);

          // Check if the tap ALSO hit a red corrected coefficient/subscript inside this compound
          const matchedCorrBtn = [...aHit.buttons]
            .reverse()
            .find(
              (b) =>
                b.simId === btn.simId &&
                b.action.startsWith('click-chem-correction:') &&
                pt.x >= b.x1 &&
                pt.x <= b.x2 &&
                pt.y >= b.y1 &&
                pt.y <= b.y2
            );

          if (matchedCorrBtn && targetAtomSim) {
            handleAtomSimAction(targetAtomSim, matchedCorrBtn.action);
            handleAtomSimAction(targetAtomSim, btn.action);
          } else {
            if (activeChemCorrectionRef.current) {
              activeChemCorrectionRef.current = null;
              setActiveChemCorrection(null);
            }
            handleAtomSimAction(targetAtomSim, btn.action);
          }

          isDrawingRef.current = false;
          activePointerIdRef.current = null;
          activePointerTypeRef.current = null;
          return;
        }
      }

      // 0-corr) Fallback if a red corrected coefficient/subscript was clicked
      for (const btn of [...aHit.buttons].reverse()) {
        if (!btn.action.startsWith('click-chem-correction:')) continue;
        if (
          pt.x >= btn.x1 &&
          pt.x <= btn.x2 &&
          pt.y >= btn.y1 &&
          pt.y <= btn.y2
        ) {
          e.preventDefault();
          if (selectedStrokeIds.length > 0) setSelectedStrokeIds([]);
          if (activeNodeStrokeId) setActiveNodeStrokeId(null);
          const targetAtomSim =
            (targetPage.atomSims || []).find((s) => s.id === btn.simId) ||
            getActiveAtomSim(targetPage);
          handleAtomSimAction(targetAtomSim, btn.action);
          const matchedTermBtn = [...aHit.buttons]
            .reverse()
            .find(
              (b) =>
                b.simId === btn.simId &&
                b.action.startsWith('click-reaction-term:') &&
                pt.x >= b.x1 - 4 &&
                pt.x <= b.x2 + 4 &&
                pt.y >= b.y1 &&
                pt.y <= b.y2
            );
          if (matchedTermBtn && targetAtomSim) {
            handleAtomSimAction(targetAtomSim, matchedTermBtn.action);
          }
          isDrawingRef.current = false;
          activePointerIdRef.current = null;
          activePointerTypeRef.current = null;
          return;
        }
      }

      // Clicking anywhere else on the canvas immediately dismisses any open chemical correction message
      if (
        activeChemCorrectionRef.current &&
        performance.now() - lastChemCorrectionClickTimeRef.current > 180
      ) {
        activeChemCorrectionRef.current = null;
        setActiveChemCorrection(null);
      }

      // 1) Any remaining On-Canvas Reaction / Atom Buttons (excluding compound terms and correction digits so they never steal card border/whitespace clicks!)
      for (const btn of [...aHit.buttons].reverse()) {
        if (
          btn.action.startsWith('click-reaction-term:') ||
          btn.action.startsWith('click-chem-correction:')
        ) {
          continue;
        }
        if (
          pt.x >= btn.x1 - 4 &&
          pt.x <= btn.x2 + 4 &&
          pt.y >= btn.y1 - 4 &&
          pt.y <= btn.y2 + 4
        ) {
          e.preventDefault();
          if (selectedStrokeIds.length > 0) setSelectedStrokeIds([]);
          if (activeNodeStrokeId) setActiveNodeStrokeId(null);
          const targetAtomSim =
            (targetPage.atomSims || []).find((s) => s.id === btn.simId) ||
            getActiveAtomSim(targetPage);
          handleAtomSimAction(targetAtomSim, btn.action);
          isDrawingRef.current = false;
          activePointerIdRef.current = null;
          activePointerTypeRef.current = null;
          return;
        }
      }

      // 1a) Grabbing the Reaction Card arrow (→), '+' sign, or background/border selects & drags the whole Reaction Card
      for (const rc of [...(aHit.reactionCards || [])].reverse()) {
        if (
          pt.x >= rc.x1 - 6 &&
          pt.x <= rc.x2 + 6 &&
          pt.y >= rc.y1 - 6 &&
          pt.y <= rc.y2 + 6
        ) {
          startReactionCardMove(rc);
          return;
        }
      }
    }

    if (selectedReactionSimIdRef.current) {
      selectedReactionSimIdRef.current = null;
      setSelectedReactionSimId(null);
    }

    if (activeChemCorrectionRef.current) {
      activeChemCorrectionRef.current = null;
      setActiveChemCorrection(null);
    }

    if (
      atomOverlayHitRef.current &&
      ((showSimulationPanel && simActiveCategory === 'atoms') || isLivePdfMode) &&
      effectiveTool !== 'eraser' &&
      effectiveTool !== 'laser'
    ) {
      const aHit = atomOverlayHitRef.current;

      // 1b) Uniform Radial Resize Handle (⤡) on the selected atom's outer orbit (or central atom for proportional molecule scaling)
      for (const rh of aHit.resizeHandles || []) {
        if (Math.hypot(pt.x - rh.hx, pt.y - rh.hy) <= rh.r) {
          e.preventDefault();
          if (selectedStrokeIds.length > 0) setSelectedStrokeIds([]);
          if (activeNodeStrokeId) setActiveNodeStrokeId(null);
          pushUndoSnapshot(targetPage);
          const targetSimForResize = (targetPage.atomSims || []).find((s) => s.id === rh.simId);
          const centralAt = targetSimForResize?.atoms.find((a) => a.id === rh.atomId);
          const centralOrigR = centralAt
            ? centralAt.outerRadiusPx || getNaturalOuterOrbitRadiusPx(centralAt.z)
            : Math.hypot(rh.hx - rh.cx, rh.hy - rh.cy);
          draggingAtomHandleRef.current = {
            simId: rh.simId,
            kind: 'atom-resize',
            atomId: rh.atomId,
            startX: pt.x,
            startY: pt.y,
            origAtomX: rh.cx,
            origAtomY: rh.cy,
            curX: pt.x,
            curY: pt.y,
            origCentralR: centralOrigR,
            origAtomsSnapshot: normalizeCovalentAtomPositions(
              targetSimForResize?.atoms || [],
              targetSimForResize?.bonds
            ).map((a) => ({
              id: a.id,
              x: a.x,
              y: a.y,
              r: a.outerRadiusPx || getNaturalOuterOrbitRadiusPx(a.z),
            })),
          };
          activePointerIdRef.current = e.pointerId;
          activePointerTypeRef.current = e.pointerType;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
          isDrawingRef.current = true;
          return;
        }
      }

      // 2) Outer Valence Electrons (drag an outer electron onto another atom to form an Ionic or Covalent bond!)
      for (const elHit of aHit.electrons) {
        if (Math.hypot(pt.x - elHit.x, pt.y - elHit.y) <= elHit.r) {
          e.preventDefault();
          if (selectedStrokeIds.length > 0) setSelectedStrokeIds([]);
          if (activeNodeStrokeId) setActiveNodeStrokeId(null);
          draggingAtomHandleRef.current = {
            simId: elHit.simId,
            kind: 'valence-electron',
            atomId: elHit.atomId,
            electronIdx: elHit.electronIdx,
            startX: pt.x,
            startY: pt.y,
            origAtomX: elHit.x,
            origAtomY: elHit.y,
            curX: pt.x,
            curY: pt.y,
          };
          activePointerIdRef.current = e.pointerId;
          activePointerTypeRef.current = e.pointerType;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
          isDrawingRef.current = true;
          return;
        }
      }

      // 3) Atom Nucleus or Atom Selection with Lasso (click to select atom without dashed box, or drag to reposition!)
      for (const nucHit of aHit.nuclei) {
        const distToAtomCenter = Math.hypot(pt.x - nucHit.x, pt.y - nucHit.y);
        const hitThreshold =
          activeTool === 'lasso' || activeTool === 'direct-node'
            ? nucHit.outerR + 8
            : nucHit.r + 4;
        if (distToAtomCenter <= hitThreshold) {
          e.preventDefault();
          if (selectedStrokeIds.length > 0) setSelectedStrokeIds([]);
          if (activeNodeStrokeId) setActiveNodeStrokeId(null);
          pushUndoSnapshot(targetPage);
          updateActivePage(
            (page) => ({
              ...page,
              activeAtomSimId: nucHit.simId,
              atomSims: (page.atomSims || []).map((s) => ({
                ...s,
                selectedAtomId: s.id === nucHit.simId ? nucHit.atomId : undefined,
              })),
            }),
            false
          );
          const targetSimForNuc = (targetPage.atomSims || []).find((s) => s.id === nucHit.simId);
          draggingAtomHandleRef.current = {
            simId: nucHit.simId,
            kind: 'atom-nucleus',
            atomId: nucHit.atomId,
            startX: pt.x,
            startY: pt.y,
            origAtomX: nucHit.x,
            origAtomY: nucHit.y,
            curX: pt.x,
            curY: pt.y,
            origAtomsSnapshot: normalizeCovalentAtomPositions(
              targetSimForNuc?.atoms || [],
              targetSimForNuc?.bonds
            ).map((a) => ({
              id: a.id,
              x: a.x,
              y: a.y,
              r: a.outerRadiusPx || getNaturalOuterOrbitRadiusPx(a.z),
            })),
          };
          activePointerIdRef.current = e.pointerId;
          activePointerTypeRef.current = e.pointerType;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
          isDrawingRef.current = true;
          return;
        }
      }

      // 4) Draggable 3D Molecule Card & Smooth 3D Molecule Rotation with Mouse
      for (const b3d of aHit.mol3DBoxes || []) {
        if (
          pt.x >= b3d.x1 &&
          pt.x <= b3d.x2 &&
          pt.y >= b3d.y1 &&
          pt.y <= b3d.y2
        ) {
          e.preventDefault();
          if (selectedStrokeIds.length > 0) setSelectedStrokeIds([]);
          if (activeNodeStrokeId) setActiveNodeStrokeId(null);
          pushUndoSnapshot(targetPage);
          const isOverMolecule =
            pt.y >= b3d.y1 + 32 && Math.hypot(pt.x - b3d.cx3d, pt.y - b3d.cy3d) <= b3d.molR;
          draggingAtomHandleRef.current = {
            simId: b3d.simId,
            kind: isOverMolecule ? 'mol-3d-rotate' : 'mol-3d-box',
            atomId: b3d.simId,
            startX: pt.x,
            startY: pt.y,
            origAtomX: isOverMolecule ? b3d.origYaw : b3d.origX,
            origAtomY: isOverMolecule ? b3d.origPitch : b3d.origY,
            curX: pt.x,
            curY: pt.y,
          };
          activePointerIdRef.current = e.pointerId;
          activePointerTypeRef.current = e.pointerType;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
          isDrawingRef.current = true;
          return;
        }
      }

      // Αν ο χρήστης έκανε κλικ εκτός οποιουδήποτε ατόμου στον καμβά, αποεπίλεξε το τρέχον άτομο!
      if ((targetPage.atomSims || []).some((s) => Boolean(s.selectedAtomId))) {
        updateActivePage(
          (page) => ({
            ...page,
            atomSims: (page.atomSims || []).map((s) =>
              s.selectedAtomId ? { ...s, selectedAtomId: undefined } : s
            ),
          }),
          false
        );
      }
    }

    // 0-angle. Interactive Angle Measurement & Arm Dragging (Double-click / Double-tap on any angle vertex)
    if (activeAngleEditorRef.current && activeAngleEditorRef.current.pageId === targetPage.id) {
      const curAngleEd = activeAngleEditorRef.current;
      const angleHit = hitTestAngleArmHandle(pt, targetPage.strokes, curAngleEd, 26);
      if (angleHit === 'A' || angleHit === 'B') {
        e.preventDefault();
        activeDrawingPageIndexRef.current = pageIdx;
        draggingAngleArmRef.current = {
          arm: angleHit,
          pageId: targetPage.id,
          recordedUndo: false,
        };
        setActiveAngleEditor({ ...curAngleEd, draggingArm: angleHit });
        isDrawingRef.current = true;
        activePointerIdRef.current = e.pointerId;
        activePointerTypeRef.current = e.pointerType;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        return;
      }
      if (angleHit === 'vertex') {
        if (e.pointerType !== 'mouse') {
          const now = Date.now();
          const prevTap = lastAngleTapRef.current;
          if (
            prevTap &&
            prevTap.pageId === targetPage.id &&
            now - prevTap.time < 380 &&
            Math.hypot(pt.x - prevTap.x, pt.y - prevTap.y) <= 24
          ) {
            lastAngleTapRef.current = null;
            setActiveAngleEditor(null);
            return;
          }
          lastAngleTapRef.current = { time: now, x: pt.x, y: pt.y, pageId: targetPage.id };
        }
        return;
      }
      // Clicked outside handles & vertex -> dismiss angle editor and proceed normally
      setActiveAngleEditor(null);
    } else if (
      e.pointerType !== 'mouse' &&
      (activeTool === 'lasso' || activeTool === 'direct-node' || activeTool === 'shape')
    ) {
      // Touch / Apple Pencil double-tap detection on angle vertices
      const now = Date.now();
      const prevTap = lastAngleTapRef.current;
      if (
        prevTap &&
        prevTap.pageId === targetPage.id &&
        now - prevTap.time < 380 &&
        Math.hypot(pt.x - prevTap.x, pt.y - prevTap.y) <= 24
      ) {
        const lockedIds = new Set(
          targetPage.layers.filter((l) => !l.visible || l.locked).map((l) => l.id)
        );
        const foundAngle = findAngleVertexAtPoint(pt, targetPage.strokes, lockedIds, targetPage.id, 26);
        if (foundAngle) {
          lastAngleTapRef.current = null;
          e.preventDefault();
          const existingIdx = (targetPage.angleMarks || []).findIndex((m) =>
            isSameAngleEditor({ pageId: targetPage.id, armA: m.armA, armB: m.armB }, foundAngle)
          );
          suppressNextUndoRecordRef.current = false;
          if (existingIdx >= 0) {
            updateActivePage(
              (page) => ({
                ...page,
                angleMarks: (page.angleMarks || []).filter((_, i) => i !== existingIdx),
              }),
              true
            );
            setActiveAngleEditor(null);
          } else {
            const newMark = {
              id: `ang-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              armA: { ...foundAngle.armA },
              armB: { ...foundAngle.armB },
            };
            updateActivePage(
              (page) => ({
                ...page,
                angleMarks: [...(page.angleMarks || []), newMark],
              }),
              true
            );
            setSelectedStrokeIds([]);
            setSelectedImageIds([]);
            setSelectedImageId(null);
            setSelectedLassoTextIds([]);
            setActiveNodeStrokeId(null);
            setActiveAngleEditor(foundAngle);
          }
          return;
        }
      }
      lastAngleTapRef.current = { time: now, x: pt.x, y: pt.y, pageId: targetPage.id };
    }

    // 0-heat. Interactive Heat & Thermodynamics Simulation Canvas Interactions (ONLY when Sim panel is open on Heat, Live PDF, or Eraser)
    if (
      heatSim.activeHeatSim &&
      ((showSimulationPanel && simActiveCategory === 'heat') || isLivePdfMode || activeTool === 'eraser')
    ) {
      if (heatSim.handlePointerDown(e, pt.x, pt.y, activeTool)) {
        e.preventDefault();
        wakeSimCanvas();
        if (heatSim.isDragging()) {
          isDrawingRef.current = true;
          activePointerIdRef.current = e.pointerId;
          activePointerTypeRef.current = e.pointerType;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
        } else {
          // Action button was clicked (Fill [💧], Edit pencil [✎], Flame toggle [🔥], or Trash [🗑️])!
          // Mark drawing as false so pointerUp does not deselect or create unwanted shapes!
          isDrawingRef.current = false;
          activePointerIdRef.current = null;
          activePointerTypeRef.current = null;
        }
        return;
      }
    }

    // 0a-spring. Interactive Spring Simulation Canvas Handles:
    //            1) Blue Square Handles (□) on the +A / -A blue dashed lines (symmetric amplitude sliding)
    //            2) Draggable Live Graph Cards (x(t), υ(t), α(t), Hooke) & Resize Handles — ALWAYS draggable/selectable even when Sim panel is closed!
    //            3) Direct Mass Block pulling along the oscillation axis to release into SHM!
    if (
      springOverlayHitRef.current &&
      effectiveTool !== 'eraser' &&
      effectiveTool !== 'laser'
    ) {
      const spHit = springOverlayHitRef.current;
      const isSpringPanelOrLivePdf = Boolean(
        (showSimulationPanel && simActiveCategory === 'springs') || isLivePdfMode
      );
      const isPenLikeTool = effectiveTool === 'pen' || effectiveTool === 'highlighter';

      // 0) Check On-Canvas "⏸ Παύση / ▶ Συνέχεια", "🧹 Καθαρισμός" & "⏹" Pill Buttons (only when Spring Sim panel or Live PDF is active)
      if (
        isSpringPanelOrLivePdf &&
        spHit.pauseBtnBox &&
        pt.x >= spHit.pauseBtnBox.x1 - 6 &&
        pt.x <= spHit.pauseBtnBox.x2 + 6 &&
        pt.y >= spHit.pauseBtnBox.y1 - 6 &&
        pt.y <= spHit.pauseBtnBox.y2 + 6
      ) {
        e.preventDefault();
        setIsSpringPaused((p: any) => !p);
        isDrawingRef.current = false;
        activePointerIdRef.current = null;
        activePointerTypeRef.current = null;
        return;
      }
      if (
        isSpringPanelOrLivePdf &&
        spHit.clearBtnBox &&
        pt.x >= spHit.clearBtnBox.x1 - 6 &&
        pt.x <= spHit.clearBtnBox.x2 + 6 &&
        pt.y >= spHit.clearBtnBox.y1 - 6 &&
        pt.y <= spHit.clearBtnBox.y2 + 6
      ) {
        e.preventDefault();
        springSimElapsedRef.current = 0;
        springSimLastFrameTimeRef.current = null;
        setSpringGraphClearTick((t: any) => t + 1);
        isDrawingRef.current = false;
        activePointerIdRef.current = null;
        activePointerTypeRef.current = null;
        return;
      }
      if (
        isSpringPanelOrLivePdf &&
        spHit.stopBtnBox &&
        pt.x >= spHit.stopBtnBox.x1 - 6 &&
        pt.x <= spHit.stopBtnBox.x2 + 6 &&
        pt.y >= spHit.stopBtnBox.y1 - 6 &&
        pt.y <= spHit.stopBtnBox.y2 + 6
      ) {
        e.preventDefault();
        setIsSpringSimulating(false);
        setIsSpringPaused(false);
        springSimElapsedRef.current = 0;
        springSimLastFrameTimeRef.current = null;
        setSpringGraphClearTick((t: any) => t + 1);
        isDrawingRef.current = false;
        activePointerIdRef.current = null;
        activePointerTypeRef.current = null;
        return;
      }

      // 0B) Check Hooke Table of Values Interactive Blue Dots (○ -> ●) & Full Row Click (pulses corresponding point on graph!)
      if (isSpringPanelOrLivePdf && spHit.hookeTableDotBtns && spHit.hookeTableDotBtns.length > 0) {
        for (const dBtn of spHit.hookeTableDotBtns) {
          const hitDot = Math.hypot(pt.x - dBtn.x, pt.y - dBtn.y) <= dBtn.r + 4;
          const hitRow =
            !hitDot &&
            Boolean(
              dBtn.rowBox &&
                pt.x >= dBtn.rowBox.x1 &&
                pt.x <= dBtn.rowBox.x2 &&
                pt.y >= dBtn.rowBox.y1 &&
                pt.y <= dBtn.rowBox.y2
            );
          if (hitDot || hitRow) {
            e.preventDefault();
            let willBePlotted = true;
            updateActivePage((page) => {
              const curSim = getActiveSpringSim(page);
              const existingList = curSim?.hookePlottedWeights || [];
              const isAlreadyPlotted = existingList.includes(dBtn.weightsCount);
              const nextPlotted = hitDot
                ? isAlreadyPlotted
                  ? existingList.filter((w: any) => w !== dBtn.weightsCount)
                  : [...existingList, dBtn.weightsCount]
                : isAlreadyPlotted
                ? existingList
                : [...existingList, dBtn.weightsCount];
              willBePlotted = nextPlotted.includes(dBtn.weightsCount);
              return {
                ...page,
                springSims: (page.springSims || []).map((sm) => ({
                  ...sm,
                  hookePlottedWeights: nextPlotted,
                })),
              };
            }, !isLivePdfMode);
            if (willBePlotted) {
              triggerHookeGraphDotPulse(dBtn.weightsCount);
              wakeSimCanvas?.();
            }
            isDrawingRef.current = false;
            activePointerIdRef.current = null;
            activePointerTypeRef.current = null;
            return;
          }
        }
      }

      // 0C) Check Hooke Diagram Green Checkbox (☐ Γραμμή -> ☑ Γραμμή with 2s Pencil Animation!)
      if (isSpringPanelOrLivePdf && spHit.hookeDiagramLineCheckbox) {
        const cb = spHit.hookeDiagramLineCheckbox;
        if (
          pt.x >= cb.x - 4 &&
          pt.x <= cb.x + cb.width + 4 &&
          pt.y >= cb.y - 4 &&
          pt.y <= cb.y + cb.height + 4
        ) {
          e.preventDefault();
          const curSim = getActiveSpringSim(activePage);
          const currentlyDrawn =
            Boolean(curSim?.hookeLineDrawn) ||
            (activePage.springSims || []).some((sm) => sm.hookeLineDrawn);
          const nextDrawn = !currentlyDrawn;
          updateActivePage(
            (page) => ({
              ...page,
              springSims: (page.springSims || []).map((sm) => ({
                ...sm,
                hookeLineDrawn: nextDrawn,
              })),
            }),
            true
          );
          if (nextDrawn) {
            setHookeLineAnim({ simId: spHit.simId, startTime: performance.now() });
          } else {
            setHookeLineAnim(null);
          }
          isDrawingRef.current = false;
          activePointerIdRef.current = null;
          activePointerTypeRef.current = null;
          return;
        }
      }

      // In Live PDF Hooke's Law mode, students CANNOT move/resize/close the table, diagram, or amplitude handles —
      // only table row clicks (0B), "✓ Γραμμή" toggle (0C), weight hanging/unhooking, ruler, and Reset are allowed!
      if (!(isLivePdfMode && isHookeMultiSpringPage(targetPage))) {
      // 1) Check Blue Square Amplitude Handles (□)
      if (isSpringPanelOrLivePdf) {
      for (const hPt of spHit.ampHandles) {
        if (Math.hypot(pt.x - hPt.x, pt.y - hPt.y) <= 24) {
          e.preventDefault();
          pushUndoSnapshot(targetPage);
          draggingSpringAmpHandleRef.current = {
            simId: spHit.simId,
            eqCenterX: spHit.eqCenterX,
            eqCenterY: spHit.eqCenterY,
            oscUx: spHit.oscUx,
            oscUy: spHit.oscUy,
          };
          activePointerIdRef.current = e.pointerId;
          activePointerTypeRef.current = e.pointerType;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
          isDrawingRef.current = true;
          return;
        }
      }
      }

      // 1B) Check Diagram Width (↔) & Height (↕) Resize Handles (works whenever diagrams are visible!)
      if (isSpringPanelOrLivePdf || !isPenLikeTool) {
      for (const rh of spHit.graphResizeHandles) {
        if (Math.hypot(pt.x - rh.x, pt.y - rh.y) <= 22) {
          e.preventDefault();
          pushUndoSnapshot(targetPage);
          // Find all visible diagrams that are vertically stacked in the same column (|gx_other - gx_this| <= 32)
          const stackedKeys = spHit.graphBoxes
            .filter((gb: any) => Math.abs(gb.x - rh.gx) <= 32)
            .map((gb: any) => gb.key);
          if (!stackedKeys.includes(rh.key)) stackedKeys.push(rh.key);
          draggingSpringGraphResizeRef.current = {
            simId: spHit.simId,
            graphKey: rh.key,
            mode: rh.mode,
            axisLeftX: rh.axisLeftX,
            axisMidY: rh.axisMidY,
            gx: rh.gx,
            stackedKeys,
            syncSpringAmp: !rh.customMoved,
          };
          activePointerIdRef.current = e.pointerId;
          activePointerTypeRef.current = e.pointerType;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
          isDrawingRef.current = true;
          return;
        }
      }
      }

      // 2) Check Live Graph Cards (Close '✕' button or Drag Card — supports multi-select group drag!)
      for (let gIdx = spHit.graphBoxes.length - 1; gIdx >= 0; gIdx--) {
        const gb = spHit.graphBoxes[gIdx];
        if (Math.hypot(pt.x - gb.closePt.x, pt.y - gb.closePt.y) <= gb.closePt.r + 6) {
          e.preventDefault();
          updateActiveSpringSimConfig((sim: any) => ({
            ...sim,
            graphs: {
              ...sim.graphs,
              [gb.key]: { ...(sim.graphs[gb.key] || { visible: true }), visible: false },
            },
          }));
          isDrawingRef.current = false;
          activePointerIdRef.current = null;
          activePointerTypeRef.current = null;
          return;
        }
        // When writing with pen/highlighter, only hit the left 54px vertical axis (and only if Spring Sim panel is active)
        // so writing annotations inside a diagram is never blocked. With Lasso/Hand/other tools, the full diagram is draggable!
        const effectiveHitW = isPenLikeTool
          ? isSpringPanelOrLivePdf
            ? Math.min(54, gb.width)
            : 0
          : gb.width;
        if (
          effectiveHitW > 0 &&
          pt.x >= gb.x &&
          pt.x <= gb.x + effectiveHitW &&
          pt.y >= gb.y &&
          pt.y <= gb.y + gb.height
        ) {
          if (gb.key === 'hooke' && activeTool !== 'lasso') {
            continue;
          }
          const curSelectedKeys: ('xt' | 'vt' | 'at' | 'ku' | 'hooke')[] = Array.isArray(selectedSpringGraphKeys)
            ? selectedSpringGraphKeys
            : [];
          const isPartOfMultiSelection = curSelectedKeys.includes(gb.key);
          const keysToDrag: ('xt' | 'vt' | 'at' | 'ku' | 'hooke')[] = isPartOfMultiSelection
            ? curSelectedKeys
            : [gb.key];
          if (!isPartOfMultiSelection) {
            if (setSelectedSpringGraphKeys) {
              setSelectedSpringGraphKeys([gb.key]);
            } else {
              setSelectedSpringGraphKey(gb.key);
            }
            setSelectedStrokeIds([]);
            setSelectedImageIds([]);
            setSelectedImageId(null);
            setSelectedTextId(null);
            setSelectedLassoTextIds([]);
          }
          const multiItems = keysToDrag
            .map((k) => {
              const found = spHit.graphBoxes.find((b: any) => b.key === k);
              if (!found) return null;
              return {
                graphKey: k,
                origBoxX: found.origX ?? found.x,
                origBoxY: found.origY ?? found.y,
                halfAxisH: found.halfAxisH,
              };
            })
            .filter(Boolean) as {
            graphKey: 'xt' | 'vt' | 'at' | 'ku' | 'hooke';
            origBoxX: number;
            origBoxY: number;
            halfAxisH?: number;
          }[];
          e.preventDefault();
          pushUndoSnapshot(targetPage);
          draggingSpringGraphRef.current = {
            simId: spHit.simId,
            graphKey: gb.key,
            startX: pt.x,
            startY: pt.y,
            origBoxX: gb.origX ?? gb.x,
            origBoxY: gb.origY ?? gb.y,
            eqCenterY: spHit.eqCenterY,
            halfAxisH: gb.halfAxisH,
            snappedToEqY: null,
            multiItems: multiItems.length > 0 ? multiItems : undefined,
          };
          wakeSimCanvas?.();
          activePointerIdRef.current = e.pointerId;
          activePointerTypeRef.current = e.pointerType;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
          isDrawingRef.current = true;
          return;
        }
      }

      // 3) Interactive Position Pointer Arrow on the Left Grey Scale (posPointerPt / posScaleBox) OR Direct Pulling of the Mass Block
      const hitPosScale =
        isSpringPanelOrLivePdf && (
        (spHit.posPointerPt &&
          Math.hypot(pt.x - spHit.posPointerPt.x, pt.y - spHit.posPointerPt.y) <= 26) ||
        (spHit.posScaleBox &&
          pt.x >= spHit.posScaleBox.minX - 6 &&
          pt.x <= spHit.posScaleBox.maxX + 6 &&
          pt.y >= spHit.posScaleBox.minY - 6 &&
          pt.y <= spHit.posScaleBox.maxY + 6));
      const hitMassBlock =
        isSpringPanelOrLivePdf &&
        (isSpringSimulating ||
          isLivePdfMode ||
          (showSimulationPanel &&
            simActiveCategory === 'springs' &&
            activeTool !== 'lasso' &&
            Boolean(getActiveSpringSim(activePage)?.showAmplitudeLines))) &&
        pt.x >= spHit.massBox.minX - 8 &&
        pt.x <= spHit.massBox.maxX + 8 &&
        pt.y >= spHit.massBox.minY - 8 &&
        pt.y <= spHit.massBox.maxY + 8;

      if (hitPosScale || hitMassBlock) {
        e.preventDefault();
        if (isSpringSimulating && !isSpringPaused) {
          setIsSpringPaused(true);
        }
        pushUndoSnapshot(targetPage);
        const curSpring = getActiveSpringSim(activePage);
        const amp = Math.max(16, curSpring?.amplitudePx || 55);
        const snapTol = Math.max(11, Math.min(16, amp * 0.22));
        const relX = pt.x - spHit.eqCenterX;
        const relY = pt.y - spHit.eqCenterY;
        const rawDisp = relX * spHit.oscUx + relY * spHit.oscUy;
        let initDisp = Math.round(Math.max(-amp, Math.min(amp, rawDisp)));
        if (Math.abs(initDisp - amp) <= snapTol) initDisp = amp;
        else if (Math.abs(initDisp + amp) <= snapTol) initDisp = -amp;
        else if (Math.abs(initDisp) <= snapTol) initDisp = 0;

        draggingSpringMassRef.current = {
          simId: spHit.simId,
          eqCenterX: spHit.eqCenterX,
          eqCenterY: spHit.eqCenterY,
          oscUx: spHit.oscUx,
          oscUy: spHit.oscUy,
          currentDisplacementPx: initDisp,
        };
        updateActiveSpringSimConfig((sim: any) => {
          if (sim.id !== spHit.simId) return sim;
          const a = Math.max(16, sim.amplitudePx || 55);
          const sinVal = Math.max(-1, Math.min(1, initDisp / a));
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
            initDisp === a
              ? 'plusA'
              : initDisp === -a
              ? 'minusA'
              : initDisp === 0
              ? 'eq'
              : 'custom';
          return {
            ...sim,
            initialPhaseMode: nextMode,
            customInitialPhaseRad: baseTheta,
          };
        }, false);
        activePointerIdRef.current = e.pointerId;
        activePointerTypeRef.current = e.pointerType;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        isDrawingRef.current = true;
        renderStaticSceneRef.current();
        return;
      }
      } // end if (!(isLivePdfMode && isHookeMultiSpringPage(targetPage)))
    }

    // 0a-gravity-graphs. Interactive Transparent Mechanics Graphs (x-t, u-t, K & U - t):
    //                    Resize Handles (↔ / ↕) & Draggable / Multi-Selectable Diagrams!
    if (
      gravityOverlayHitRef?.current &&
      draggingGravityGraphRef &&
      draggingGravityGraphResizeRef &&
      effectiveTool !== 'eraser' &&
      effectiveTool !== 'laser'
    ) {
      const grHit = gravityOverlayHitRef.current;
      const isGravityPanelActive = Boolean(showSimulationPanel && simActiveCategory === 'gravity');
      const isPenLikeTool = effectiveTool === 'pen' || effectiveTool === 'highlighter';

      if (isGravityPanelActive || !isPenLikeTool) {
        for (const rh of grHit.graphResizeHandles) {
          if (Math.hypot(pt.x - rh.x, pt.y - rh.y) <= 22) {
            e.preventDefault();
            const stackedKeys = grHit.graphBoxes
              .filter((gb: any) => Math.abs((gb.origX ?? gb.x) - rh.gx) <= 32)
              .map((gb: any) => gb.key);
            if (!stackedKeys.includes(rh.key)) stackedKeys.push(rh.key);
            draggingGravityGraphResizeRef.current = {
              graphKey: rh.key,
              mode: rh.mode,
              axisLeftX: rh.axisLeftX,
              axisRefY: rh.axisRefY,
              gx: rh.gx,
              stackedKeys,
            };
            activePointerIdRef.current = e.pointerId;
            activePointerTypeRef.current = e.pointerType;
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore
            }
            isDrawingRef.current = true;
            return;
          }
        }
      }

      for (let gIdx = grHit.graphBoxes.length - 1; gIdx >= 0; gIdx--) {
        const gb = grHit.graphBoxes[gIdx];
        const effectiveHitW = isPenLikeTool
          ? isGravityPanelActive
            ? Math.min(54, gb.width)
            : 0
          : gb.width;
        if (
          effectiveHitW > 0 &&
          pt.x >= gb.x &&
          pt.x <= gb.x + effectiveHitW &&
          pt.y >= gb.y &&
          pt.y <= gb.y + gb.height
        ) {
          const curSel: GravityGraphKey[] = Array.isArray(selectedGravityGraphKeys)
            ? selectedGravityGraphKeys
            : [];
          const isPartOfMulti = curSel.includes(gb.key);
          const keysToDrag: GravityGraphKey[] = isPartOfMulti ? curSel : [gb.key];
          if (!isPartOfMulti) {
            setSelectedGravityGraphKeys?.([gb.key]);
            setSelectedStrokeIds([]);
            setSelectedImageIds([]);
            setSelectedImageId(null);
            setSelectedTextId(null);
            setSelectedLassoTextIds([]);
          }
          const multiItems = keysToDrag
            .map((k) => {
              const found = grHit.graphBoxes.find((b: any) => b.key === k);
              if (!found) return null;
              return {
                graphKey: k,
                origBoxX: found.origX ?? found.x,
                origBoxY: found.origY ?? found.y,
              };
            })
            .filter(Boolean) as {
            graphKey: GravityGraphKey;
            origBoxX: number;
            origBoxY: number;
          }[];
          e.preventDefault();
          draggingGravityGraphRef.current = {
            graphKey: gb.key,
            startX: pt.x,
            startY: pt.y,
            origBoxX: gb.origX ?? gb.x,
            origBoxY: gb.origY ?? gb.y,
            multiItems: multiItems.length > 0 ? multiItems : undefined,
          };
          renderStaticSceneRef.current?.();
          activePointerIdRef.current = e.pointerId;
          activePointerTypeRef.current = e.pointerType;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
          isDrawingRef.current = true;
          return;
        }
      }
    }

    // Clicked outside any Spring or Gravity diagram -> deselect selected diagrams immediately
    if (Array.isArray(selectedGravityGraphKeys) && selectedGravityGraphKeys.length > 0) {
      setSelectedGravityGraphKeys?.([]);
      renderStaticSceneRef.current?.();
    }
    if (Array.isArray(selectedSpringGraphKeys) && selectedSpringGraphKeys.length > 0) {
      setSelectedSpringGraphKeys?.([]);
      setSelectedSpringGraphKey?.(null);
      wakeSimCanvas?.();
    }

    // 0a. Instant 1-Tap Circuit Switch Toggle on the Automatic Left Vertical Wire Switch (ONLY when Sim panel is open on Circuits or Live PDF)
    if ((showSimulationPanel && simActiveCategory === 'circuits') || isLivePdfMode) {
      const activeCircuitSim = getActiveCircuitSim(targetPage);
      const hits =
        autoSwitchHitsRef.current.length > 0
          ? autoSwitchHitsRef.current
          : autoSwitchHitRef.current
          ? [autoSwitchHitRef.current]
          : [];
      for (const sw of hits) {
        const bladeTipX = sw.x + 25;
        const bladeTipY = sw.yTop + 4;
        const knobX = sw.closed ? sw.x + 14.5 : sw.x + (bladeTipX - sw.x) * 0.78;
        const knobY = sw.closed ? sw.yCenter : sw.yBottom + (bladeTipY - sw.yBottom) * 0.78;
        if (
          Math.hypot(pt.x - knobX, pt.y - knobY) <= 36 ||
          (Math.abs(pt.x - sw.x) <= 32 && pt.y >= sw.yTop - 16 && pt.y <= sw.yBottom + 16)
        ) {
          const targetSimId = sw.simId;
          const nextClosed = !sw.closed;
          sw.closed = nextClosed;
          setIsSimulating(true);
          if (targetSimId) {
            updateActivePage((page) => ({
              ...page,
              circuitSims: (page.circuitSims || []).map((cs) =>
                cs.id === targetSimId ? { ...cs, switchClosed: nextClosed } : cs
              ),
              activeCircuitSimId: targetSimId,
            }));
            setSimCircuitSwitchClosed(nextClosed);
          }
          const matchedSim = targetSimId
            ? (targetPage.circuitSims || []).find((s) => s.id === targetSimId)
            : activeCircuitSim;
          const simLabel = matchedSim?.name ? ` [${matchedSim.name}]` : '';
          showToast(
            nextClosed
              ? `🟢${simLabel} Ο διακόπτης έκλεισε (ON) — Ρέει ρεύμα!`
              : `🔴${simLabel} Ο διακόπτης άνοιξε (OFF) — Διακοπή ρεύματος!`
          );
          isDrawingRef.current = false;
          activePointerIdRef.current = null;
          activePointerTypeRef.current = null;
          return;
        }
      }
    }
    if (
      isSimulating ||
      isLivePdfMode ||
      (showSimulationPanel && !(effectiveTool === 'lasso' && selectedStrokeIds.length > 1))
    ) {
      const hitSwitchKnob = targetPage.strokes.find((s) => {
        if (s.shapeType !== 'switch-knob' && s.shapeType !== 'switch-blade') return false;
        const sb = getStrokeBounds(s);
        const cx = (sb.minX + sb.maxX) / 2;
        const cy = (sb.minY + sb.maxY) / 2;
        return Math.hypot(pt.x - cx, pt.y - cy) <= 26;
      });
      if (hitSwitchKnob) {
        const swKey = hitSwitchKnob.groupId || hitSwitchKnob.id;
        let closedAfterToggle = false;
        updateActivePage((page) => {
          const toggled = toggleSwitchStrokeGroup(page.strokes, swKey);
          closedAfterToggle = Boolean(toggled.newClosedState);
          showToast(
            toggled.newClosedState
              ? '🟢 Διακόπτης ΚΛΕΙΣΤΟΣ (Ροή Ρεύματος ON)'
              : '🔴 Διακόπτης ΑΝΟΙΧΤΟΣ (Κύκλωμα Ανοιχτό OFF)'
          );
          return { ...page, strokes: toggled.strokes };
        });
        if (closedAfterToggle && isLivePdfMode) {
          setIsSimulating(true);
        }
        return;
      }
    }

    // In Live PDF Student View, allow hanging/unhooking lab weights (`0,1 kg`) & spring pointers on springs without exposing Lasso edit tools!
    if (isLivePdfMode) {
      const hiddenOrLockedLayerIds = new Set(
        targetPage.layers.filter((l) => !l.visible || l.locked).map((l) => l.id)
      );
      const isHookeLockedLivePdf = isHookeMultiSpringPage(targetPage);
      let hitLiveWeightStroke: StrokeObject | null = null;
      const curWeightZ = Math.max(0.3, zoomRef?.current || 1);
      const liveWeightHitTol =
        e.pointerType === 'touch' && curWeightZ < 0.75
          ? Math.min(28, Math.round(13 / curWeightZ))
          : 12;
      for (let i = targetPage.strokes.length - 1; i >= 0; i--) {
        const s = targetPage.strokes[i];
        if (hiddenOrLockedLayerIds.has(s.layerId)) continue;
        if (isHookeLockedLivePdf) {
          // Hooke's Law Live PDF: ONLY hanging/unhooking weights (`0,1 kg`) — never move arrows/pointers/lines!
          if (s.shapeType !== 'hooked-weight') continue;
        } else {
          if (s.shapeType !== 'hooked-weight' && s.shapeType !== 'spring-pointer') continue;
        }
        if (isPointNearStroke(pt, s, liveWeightHitTol, s.shapeType === 'hooked-weight')) {
          hitLiveWeightStroke = s;
          break;
        }
      }
      if (hitLiveWeightStroke) {
        e.preventDefault();
        clearActiveOverlay();
        const wb = getStrokeBounds(hitLiveWeightStroke);
        const wcx = (wb.minX + wb.maxX) / 2;
        const wcy = (wb.minY + wb.maxY) / 2;
        const nextIds = [hitLiveWeightStroke.id];
        setSelectedStrokeIds(nextIds);
        setSelectedImageIds([]);
        setSelectedImageId(null);
        setActiveNodeStrokeId(null);
        setShowToolSubBar(false);
        unhookingDragStrokeIdsRef.current = new Set();
        selectionTransformRef.current = {
          mode: 'move',
          startX: pt.x,
          startY: pt.y,
          centerX: wcx,
          centerY: wcy,
          anchorX: wcx,
          anchorY: wcy,
          initialDist: 1,
          initialAngle: 0,
          targetStrokeIds: nextIds,
        };
        isDraggingSelectionRef.current = { startX: pt.x, startY: pt.y };
        activePointerIdRef.current = e.pointerId;
        activePointerTypeRef.current = e.pointerType;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        isDrawingRef.current = true;
        return;
      }
      return;
    }

    // 0. Wave Axes ('wave-axes') Interactive Dashed Guide Handles ([ ↕ ] independent, [ ±A ] symmetric height, [ ⇅ ] parallel):
    // Allows moving the 2 dashed guide lines up/down independently, narrowing/widening height symmetrically (±A),
    // or shifting both together without changing the axes!
    if (
      !isMoveOnlyLassoSelection &&
      (effectiveTool === 'lasso' ||
        effectiveTool === 'direct-node' ||
        (effectiveTool === 'shape' && (shapePreset === 'wave-axes' || lastCreatedShapeIdsRef.current.length > 0)))
    ) {
      const candidateIds =
        selectedStrokeIds.length > 0
          ? selectedStrokeIds
          : activeNodeStrokeId
          ? [activeNodeStrokeId]
          : lastCreatedShapeIdsRef.current;
      let targetWaveDiag = resolveWaveAxesDiagram(targetPage, candidateIds);
      let waveMode = targetWaveDiag ? hitTestWaveAxesGuideHandle(pt, targetWaveDiag, true) : null;
      if (!waveMode) {
        const seenWaveGroups = new Set<string>();
        for (let i = targetPage.strokes.length - 1; i >= 0; i--) {
          const st = targetPage.strokes[i];
          if (st.groupId && st.groupId.startsWith('wave-axes-') && !seenWaveGroups.has(st.groupId)) {
            seenWaveGroups.add(st.groupId);
            const candidateDiag = resolveWaveAxesDiagram(targetPage, [st.id]);
            if (candidateDiag) {
              const m = hitTestWaveAxesGuideHandle(pt, candidateDiag, effectiveTool !== 'shape');
              if (m) {
                targetWaveDiag = candidateDiag;
                waveMode = m;
                break;
              }
            }
          }
        }
      }
      if (targetWaveDiag && waveMode && (targetWaveDiag.guideTop || targetWaveDiag.guideBottom)) {
        e.preventDefault();
        pushUndoSnapshot(targetPage);
        const refGuide = targetWaveDiag.guideTop || targetWaveDiag.guideBottom!;
        if (!selectedStrokeIds.includes(refGuide.id)) {
          setSelectedStrokeIds(targetWaveDiag.memberIds);
        }
        setWaveGuideColor(refGuide.color || '#2563eb');
        setShowToolSubBar(true);
        waveGuideDragRef.current = {
          groupId: targetWaveDiag.groupId,
          mode: waveMode,
          startPt: { x: pt.x, y: pt.y },
          startTopT: targetWaveDiag.tTop,
          startBotT: targetWaveDiag.tBot,
          tMid: targetWaveDiag.tMid,
          axisLen: targetWaveDiag.axisLen,
          ux: targetWaveDiag.ux,
          uy: targetWaveDiag.uy,
          topBasePts: targetWaveDiag.guideTop ? targetWaveDiag.guideTop.points.map((p: any) => ({ ...p })) : [],
          botBasePts: targetWaveDiag.guideBottom ? targetWaveDiag.guideBottom.points.map((p: any) => ({ ...p })) : [],
        };
        isDrawingRef.current = true;
        return;
      }

      // 0b. Generated Math & Oscillation Diagram Extrema Handles (`[ ↕ ]`, `[ ↔ ]`, `[ ±A ]`, or dashed guide lines):
      let targetMathDiag = resolveMathGraphDiagram(targetPage, candidateIds);
      let mathMode = targetMathDiag ? hitTestMathGraphHandle(pt, targetMathDiag, true) : null;
      if (!mathMode) {
        const seenMathGroups = new Set<string>();
        for (let i = targetPage.strokes.length - 1; i >= 0; i--) {
          const st = targetPage.strokes[i];
          if (st.groupId && st.groupId.startsWith('math-graph-grp-') && !seenMathGroups.has(st.groupId)) {
            seenMathGroups.add(st.groupId);
            const candidateDiag = resolveMathGraphDiagram(targetPage, [st.id]);
            if (candidateDiag) {
              const m = hitTestMathGraphHandle(pt, candidateDiag, false);
              if (m) {
                targetMathDiag = candidateDiag;
                mathMode = m;
                break;
              }
            }
          }
        }
      }
      if (targetMathDiag && mathMode) {
        e.preventDefault();
        pushUndoSnapshot(targetPage);
        if (!selectedStrokeIds.includes(targetMathDiag.memberIds[0])) {
          setSelectedStrokeIds(targetMathDiag.memberIds);
        }
        const baseStrokes = new Map<string, BezierPoint[]>();
        const labelBounds = new Map<string, { minX: number; maxX: number; minY: number; maxY: number }>();
        for (const ms of targetMathDiag.members) {
          baseStrokes.set(
            ms.id,
            ms.points.map((p: any) => ({ ...p }))
          );
          if (/-[ms]-\d+$/.test(ms.id)) {
            const prefix = ms.id.replace(/-[ms]-\d+$/, '');
            const cur = labelBounds.get(prefix) || {
              minX: Infinity,
              maxX: -Infinity,
              minY: Infinity,
              maxY: -Infinity,
            };
            for (const p of ms.points) {
              if (p.x < cur.minX) cur.minX = p.x;
              if (p.x > cur.maxX) cur.maxX = p.x;
              if (p.y < cur.minY) cur.minY = p.y;
              if (p.y > cur.maxY) cur.maxY = p.y;
            }
            labelBounds.set(prefix, cur);
          }
        }
        const labelCenters = new Map<string, { cx: number; cy: number }>();
        labelBounds.forEach((b, prefix) => {
          labelCenters.set(prefix, {
            cx: (b.minX + b.maxX) / 2,
            cy: (b.minY + b.maxY) / 2,
          });
        });

        const baseTexts = new Map<string, { x: number; y: number }>();
        for (const t of targetPage.texts || []) {
          if (t.groupId === targetMathDiag.groupId) {
            baseTexts.set(t.id, { x: t.x, y: t.y });
          }
        }

        mathGraphDragRef.current = {
          groupId: targetMathDiag.groupId,
          mode: mathMode,
          originX: targetMathDiag.originX,
          originY: targetMathDiag.originY,
          cMinY: targetMathDiag.cMinY,
          cMaxY: targetMathDiag.cMaxY,
          startDistX: Math.max(16, Math.abs(pt.x - targetMathDiag.originX)),
          startDistY: Math.max(16, Math.abs(pt.y - targetMathDiag.originY)),
          baseStrokes,
          labelCenters,
          baseTexts,
        };
        isDrawingRef.current = true;
        return;
      }
    }

    // 0A. Text Tool ('text'): Tap on canvas to insert a new inline Text Box (or if tapping an existing text box, give cursor in it; or if tapping empty space while one is selected, release it!)
    if (effectiveTool === 'text') {
      e.preventDefault();
      if (selectedStrokeIds.length > 0) setSelectedStrokeIds([]);
      if (activeNodeStrokeId) setActiveNodeStrokeId(null);
      if (selectedImageId) setSelectedImageId(null);

      const lockedTxtLayerIds = new Set(
        targetPage.layers.filter((l) => !l.visible || l.locked).map((l) => l.id)
      );
      const txtListForHit = targetPage.texts || [];
      let tappedExistingTxt: TextObject | null = null;
      for (let idx = txtListForHit.length - 1; idx >= 0; idx--) {
        const candTxt = txtListForHit[idx];
        if (lockedTxtLayerIds.has(candTxt.layerId)) continue;
        if (
          candTxt.groupId?.startsWith('math-graph-grp-') ||
          candTxt.id.startsWith('math-graph-txt-')
        ) {
          continue;
        }
        if (isPagePointOnTextGlyphs(pt, candTxt, 6)) {
          tappedExistingTxt = candTxt;
          break;
        }
      }

      if (tappedExistingTxt) {
        if (
          (editingTextId && editingTextId !== tappedExistingTxt.id) ||
          (selectedTextId && selectedTextId !== tappedExistingTxt.id)
        ) {
          releaseActiveTextBox();
        }
        setSelectedLassoTextIds([]);
        setSelectedStrokeIds([]);
        setSelectedImageIds([]);
        setSelectedImageId(null);
        setActiveNodeStrokeId(null);
        setTextFontSize(tappedExistingTxt.fontSize);
        setTextBold(getEffectiveTextBold(tappedExistingTxt));
        setTextShadow(getEffectiveTextShadow(tappedExistingTxt));
        setTextFontFamily(getEffectiveTextFontFamily(tappedExistingTxt));
        setTextAlign(tappedExistingTxt.textAlign || 'left');
        setShowToolSubBar(true);
        const { caretIndex, wordStart, wordEnd } = getTextCaretAndWordAtPoint(
          tappedExistingTxt.id,
          tappedExistingTxt.text || '',
          e.clientX,
          e.clientY
        );
        const now = performance.now();
        const prevTap = lastTextTapRef.current;
        const isDoubleTap = Boolean(
          prevTap &&
            prevTap.textId === tappedExistingTxt.id &&
            now - prevTap.time < 480 &&
            Math.hypot(e.clientX - prevTap.clientX, e.clientY - prevTap.clientY) <= 34
        );
        if (isDoubleTap && wordEnd > wordStart) {
          lastTextTapRef.current = null;
          focusAndPlaceCaretInTextBox(tappedExistingTxt.id, wordStart, wordEnd);
        } else {
          lastTextTapRef.current = {
            textId: tappedExistingTxt.id,
            time: now,
            clientX: e.clientX,
            clientY: e.clientY,
          };
          focusAndPlaceCaretInTextBox(tappedExistingTxt.id, caretIndex, caretIndex);
        }
        return;
      }

      if (editingTextId || selectedTextId) {
        releaseActiveTextBox();
        return;
      }

      const pW = getPageLogicalWidth(targetPage);
      const pH = getPageLogicalHeight(targetPage);
      const nextX = Math.round(pt.x);
      const nextY = Math.round(pt.y - textFontSize * 0.6);

      const newTxt: TextObject = {
        id: `txt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        x: nextX,
        y: nextY,
        text: '',
        color: strokeColor,
        fontSize: textFontSize,
        bold: textBold,
        shadow: textShadow,
        fontFamily: textFontFamily,
        textAlign,
        layerId: activeLayerId,
        zOrder:
          (targetPage.images?.length || 0) +
          (targetPage.strokes?.length || 0) +
          (targetPage.texts?.length || 0) +
          1,
      };
      lastTextCreatedTimeRef.current = performance.now();
      textEditUndoRecordedForIdRef.current = newTxt.id;
      updateActivePage((page) => ({
        ...page,
        texts: [...(page.texts || []), newTxt],
      }));
      setEditingCaretRange({ textId: newTxt.id, start: 0, end: 0 });
      setSelectedTextId(newTxt.id);
      setEditingTextId(newTxt.id);
      setShowToolSubBar(true);
      return;
    }

    if (
      e.pointerType === 'touch' &&
      pencilOnlyMode &&
      effectiveTool !== 'lasso' &&
      effectiveTool !== 'direct-node'
    ) {
      return;
    }

    activePointerIdRef.current = e.pointerId;
    activePointerTypeRef.current = e.pointerType;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors on rapid consecutive touches
    }

    const isAdditiveSelect = Boolean(e.shiftKey || shiftKeyPressedRef.current);
    const prevSelectedTextIdForAdditive = isAdditiveSelect && selectedTextId && !editingTextId ? selectedTextId : null;
    const prevActiveTextIdBeforeRelease = selectedTextId || editingTextId;
    const prevEditingTextIdBeforeRelease = editingTextId;

    if (selectedTextId || editingTextId) {
      releaseActiveTextBox();
      if (prevSelectedTextIdForAdditive) {
        setSelectedLassoTextIds((prev) =>
          prev.includes(prevSelectedTextIdForAdditive) ? prev : [...prev, prevSelectedTextIdForAdditive]
        );
      }
    }

    // 0. 1-Finger Touch on any Shape, Group, Stroke, Image, or Text Box:
    //    - Only auto-select & drag when Lasso ('lasso') or Nodes ('direct-node') is active so 1-finger touch in Pen mode always allows Hold-to-Erase, 1-Finger Double-Tap, or Page Scroll!
    if (
      e.pointerType === 'touch' &&
      effectiveTool === 'lasso' &&
      !(!isAdditiveSelect && isClientPointInLassoSelection(e.clientX, e.clientY, e.currentTarget))
    ) {
      // Check Text Boxes FIRST so nearby strokes/arrows don't steal 1-finger taps meant for a text box!
      const lockedTxtLayerIds = new Set(
        targetPage.layers.filter((l) => !l.visible || l.locked).map((l) => l.id)
      );
      const layerRankMap = new Map(
        targetPage.layers.map((l, lIdx) => [l.id, targetPage.layers.length - lIdx])
      );
      const txtListForTouch = targetPage.texts || [];
      const selectableObj = findSelectableObjectAtPagePoint(pt, targetPage);
      for (let idx = txtListForTouch.length - 1; idx >= 0; idx--) {
        const candTxt = txtListForTouch[idx];
        if (lockedTxtLayerIds.has(candTxt.layerId)) continue;
        if (
          candTxt.groupId?.startsWith('math-graph-grp-') ||
          candTxt.id.startsWith('math-graph-txt-')
        ) {
          continue;
        }
        const txtDomEl = document.querySelector(
          `[data-text-id="${candTxt.id}"]`
        ) as HTMLElement | null;
        if (isPagePointOnTextGlyphs(pt, candTxt, 6)) {
          if (selectableObj) {
            const txtRank = layerRankMap.get(candTxt.layerId) ?? 1;
            const txtZ =
              candTxt.zOrder ??
              (targetPage.images?.length || 0) + (targetPage.strokes?.length || 0) + idx + 1;
            const txtScore = txtRank * 1000000 + txtZ;
            if (selectableObj.score > txtScore) {
              // Stroke or image is in front of this text box! Allow the stroke to be selected instead.
              continue;
            }
          }
          const grpId = candTxt.groupId;
          const grpStrokes = grpId
            ? targetPage.strokes.filter((s) => s.groupId === grpId).map((s) => s.id)
            : [];
          const grpImgs = grpId
            ? (targetPage.images || []).filter((im) => im.groupId === grpId).map((im) => im.id)
            : [];
          const grpTxts = grpId
            ? (targetPage.texts || []).filter((t) => t.groupId === grpId).map((t) => t.id)
            : [candTxt.id];
          if (grpId && grpStrokes.length + grpImgs.length + grpTxts.length >= 2) {
            setSelectedLassoTextIds(grpTxts);
            setSelectedStrokeIds(grpStrokes);
            setSelectedImageIds(grpImgs);
            setSelectedImageId(grpImgs[0] || null);
            setSelectedTextId(null);
            setEditingTextId(null);
            setActiveNodeStrokeId(null);
            setShowToolSubBar(true);
            return;
          }
          try {
            e.currentTarget.releasePointerCapture(e.pointerId);
          } catch {
            // ignore
          }
          activePointerIdRef.current = null;
          activePointerTypeRef.current = null;
          const curBoxW = txtDomEl?.offsetWidth || (candTxt.isMath ? 0 : candTxt.boxWidth) || 180;
          const curBoxH = txtDomEl?.offsetHeight || (candTxt.isMath ? 0 : candTxt.boxHeight) || 36;
          draggingTextRef.current = {
            id: candTxt.id,
            pageIdx,
            pointerId: e.pointerId,
            startClientX: e.clientX,
            startClientY: e.clientY,
            origX: candTxt.x,
            origY: candTxt.y,
            origW: curBoxW,
            origH: curBoxH,
            origFontSize: candTxt.fontSize,
            pW: getPageLogicalWidth(targetPage),
            pH: getPageLogicalHeight(targetPage),
            moved: false,
            wasAlreadySelected:
              prevActiveTextIdBeforeRelease === candTxt.id ||
              selectedLassoTextIds.includes(candTxt.id),
            wasAlreadyEditing: prevEditingTextIdBeforeRelease === candTxt.id,
            startedOnTextarea: false,
          };
          setSelectedLassoTextIds([]);
          setSelectedStrokeIds([]);
          setSelectedImageIds([]);
          setSelectedImageId(null);
          setActiveNodeStrokeId(null);
          setSelectedTextId(candTxt.id);
          setTextFontSize(candTxt.fontSize);
          setTextBold(getEffectiveTextBold(candTxt));
          setTextShadow(getEffectiveTextShadow(candTxt));
          setTextFontFamily(getEffectiveTextFontFamily(candTxt));
          setTextAlign(candTxt.textAlign || 'left');
          setShowToolSubBar(true);
          return;
        }
      }

      const fingerHit = selectableObj || findSelectableObjectAtPagePoint(pt, targetPage);
      if (fingerHit) {
        if (activeTool !== 'lasso') {
          setActiveTool('lasso');
        }
        setShowToolSubBar(true);
        setImageCropMode('none');
        if (fingerHit.type === 'stroke') {
          const grpId = fingerHit.stroke.groupId;
          const memberImgIds = grpId
            ? (targetPage.images || []).filter((im) => im.groupId === grpId).map((im) => im.id)
            : [];
          const memberTextIds =
            grpId && !grpId.startsWith('math-graph-grp-')
              ? (targetPage.texts || []).filter((t) => t.groupId === grpId).map((t) => t.id)
              : [];
          const curImgIds =
            selectedImageIds.length > 0 ? selectedImageIds : selectedImageId ? [selectedImageId] : [];
          const curTxtIds = prevSelectedTextIdForAdditive
            ? Array.from(new Set([...selectedLassoTextIds, prevSelectedTextIdForAdditive]))
            : selectedLassoTextIds;
          const hasExistingSel =
            selectedStrokeIds.length > 0 || curImgIds.length > 0 || curTxtIds.length > 0;
          const allAlreadySelected =
            fingerHit.memberIds.every((id: any) => selectedStrokeIds.includes(id)) &&
            memberImgIds.every((id) => curImgIds.includes(id)) &&
            memberTextIds.every((id) => curTxtIds.includes(id));

          const nextStrokeIds =
            isAdditiveSelect && hasExistingSel
              ? allAlreadySelected &&
                selectedStrokeIds.length + curImgIds.length + curTxtIds.length >
                  fingerHit.memberIds.length + memberImgIds.length + memberTextIds.length
                ? selectedStrokeIds.filter((id) => !fingerHit.memberIds.includes(id))
                : Array.from(new Set([...selectedStrokeIds, ...fingerHit.memberIds]))
              : fingerHit.memberIds;

          const nextImgIds =
            isAdditiveSelect && hasExistingSel
              ? allAlreadySelected &&
                selectedStrokeIds.length + curImgIds.length + curTxtIds.length >
                  fingerHit.memberIds.length + memberImgIds.length + memberTextIds.length
                ? curImgIds.filter((id) => !memberImgIds.includes(id))
                : Array.from(new Set([...curImgIds, ...memberImgIds]))
              : memberImgIds;

          const nextTxtIds =
            isAdditiveSelect && hasExistingSel
              ? allAlreadySelected &&
                selectedStrokeIds.length + curImgIds.length + curTxtIds.length >
                  fingerHit.memberIds.length + memberImgIds.length + memberTextIds.length
                ? curTxtIds.filter((id) => !memberTextIds.includes(id))
                : Array.from(new Set([...curTxtIds, ...memberTextIds]))
              : memberTextIds;

          setSelectedStrokeIds(nextStrokeIds);
          setSelectedImageIds(nextImgIds);
          setSelectedImageId(nextImgIds[0] || null);
          setSelectedLassoTextIds(nextTxtIds);
          setActiveNodeStrokeId(
            nextStrokeIds.length === 1 && nextImgIds.length === 0 && nextTxtIds.length === 0
              ? nextStrokeIds[0]
              : null
          );
          if (isAdditiveSelect && nextStrokeIds.length + nextImgIds.length + nextTxtIds.length >= 2) {
            showToast(
              `➕ Επιλέχθηκαν ${nextStrokeIds.length + nextImgIds.length + nextTxtIds.length} αντικείμενα! Πάτησε «Group» (ή G) για ομαδοποίηση.`
            );
          }
          unhookingDragStrokeIdsRef.current = new Set(
            nextStrokeIds.filter((id: any) => {
              const st = targetPage.strokes.find((s) => s.id === id);
              return (
                Boolean(st?.attachedToWeightId) ||
                (targetPage.springSims || []).some((sm) => sm.massStrokeId === id) ||
                targetPage.strokes.some((o) => o.attachedToWeightId === id)
              );
            })
          );
          selectionTransformRef.current = {
            mode: 'move',
            startX: pt.x,
            startY: pt.y,
            centerX: fingerHit.bounds.cx,
            centerY: fingerHit.bounds.cy,
            anchorX: fingerHit.bounds.cx,
            anchorY: fingerHit.bounds.cy,
            initialDist: 1,
            initialAngle: 0,
            targetStrokeIds: nextStrokeIds,
            targetImageId: nextImgIds[0] || null,
            targetImageIds: nextImgIds,
          };
        } else {
          const grpId = fingerHit.image.groupId;
          const memberImgIds = grpId
            ? (targetPage.images || []).filter((im) => im.groupId === grpId).map((im) => im.id)
            : [fingerHit.image.id];
          const memberStrokeIds = grpId
            ? targetPage.strokes.filter((s) => s.groupId === grpId).map((s) => s.id)
            : [];
          const memberTextIds =
            grpId && !grpId.startsWith('math-graph-grp-')
              ? (targetPage.texts || []).filter((t) => t.groupId === grpId).map((t) => t.id)
              : [];
          const curImgIds =
            selectedImageIds.length > 0 ? selectedImageIds : selectedImageId ? [selectedImageId] : [];
          const curTxtIds = prevSelectedTextIdForAdditive
            ? Array.from(new Set([...selectedLassoTextIds, prevSelectedTextIdForAdditive]))
            : selectedLassoTextIds;
          const hasExistingSel =
            selectedStrokeIds.length > 0 || curImgIds.length > 0 || curTxtIds.length > 0;
          const allAlreadySelected =
            memberImgIds.every((id) => curImgIds.includes(id)) &&
            memberStrokeIds.every((id) => selectedStrokeIds.includes(id)) &&
            memberTextIds.every((id) => curTxtIds.includes(id));

          const nextImgIds =
            isAdditiveSelect && hasExistingSel
              ? allAlreadySelected &&
                selectedStrokeIds.length + curImgIds.length + curTxtIds.length >
                  memberStrokeIds.length + memberImgIds.length + memberTextIds.length
                ? curImgIds.filter((id) => !memberImgIds.includes(id))
                : Array.from(new Set([...curImgIds, ...memberImgIds]))
              : memberImgIds;

          const nextStrokeIds =
            isAdditiveSelect && hasExistingSel
              ? allAlreadySelected &&
                selectedStrokeIds.length + curImgIds.length + curTxtIds.length >
                  memberStrokeIds.length + memberImgIds.length + memberTextIds.length
                ? selectedStrokeIds.filter((id) => !memberStrokeIds.includes(id))
                : Array.from(new Set([...selectedStrokeIds, ...memberStrokeIds]))
              : memberStrokeIds;

          const nextTxtIds =
            isAdditiveSelect && hasExistingSel
              ? allAlreadySelected &&
                selectedStrokeIds.length + curImgIds.length + curTxtIds.length >
                  memberStrokeIds.length + memberImgIds.length + memberTextIds.length
                ? curTxtIds.filter((id) => !memberTextIds.includes(id))
                : Array.from(new Set([...curTxtIds, ...memberTextIds]))
              : memberTextIds;

          setSelectedImageIds(nextImgIds);
          setSelectedImageId(nextImgIds[0] || null);
          setSelectedStrokeIds(nextStrokeIds);
          setSelectedLassoTextIds(nextTxtIds);
          setActiveNodeStrokeId(null);
          if (isAdditiveSelect && nextStrokeIds.length + nextImgIds.length + nextTxtIds.length >= 2) {
            showToast(
              `➕ Επιλέχθηκαν ${nextStrokeIds.length + nextImgIds.length + nextTxtIds.length} αντικείμενα! Πάτησε «Group» (ή G) για ομαδοποίηση.`
            );
          }
          unhookingDragStrokeIdsRef.current = new Set(
            nextStrokeIds.filter((id) => {
              const st = targetPage.strokes.find((s) => s.id === id);
              return (
                Boolean(st?.attachedToWeightId) ||
                (targetPage.springSims || []).some((sm) => sm.massStrokeId === id) ||
                targetPage.strokes.some((o) => o.attachedToWeightId === id)
              );
            })
          );
          selectionTransformRef.current = {
            mode: 'move',
            startX: pt.x,
            startY: pt.y,
            centerX: fingerHit.bounds.cx,
            centerY: fingerHit.bounds.cy,
            anchorX: fingerHit.bounds.cx,
            anchorY: fingerHit.bounds.cy,
            initialDist: 1,
            initialAngle: 0,
            targetStrokeIds: nextStrokeIds,
            targetImageId: nextImgIds[0] || null,
            targetImageIds: nextImgIds,
          };
        }
        pushUndoSnapshot(targetPage);
        isDraggingSelectionRef.current = { startX: pt.x, startY: pt.y };
        isDrawingRef.current = true;
        return;
      }

      if (pencilOnlyMode) {
        return;
      }
    }

    // CRITICAL PENCIL-ONLY GUARD:
    // When Pencil-Only Mode is ON, a finger ('touch') must NEVER fall through into Pen, Pencil,
    // Highlighter, Eraser, Shape, or Tape drawing (even if the touch started over a text box or simulation area)!
    if (
      e.pointerType === 'touch' &&
      pencilOnlyMode &&
      effectiveTool !== 'lasso' &&
      effectiveTool !== 'direct-node'
    ) {
      isDrawingRef.current = false;
      activePointerIdRef.current = null;
      activePointerTypeRef.current = null;
      return;
    }

    // 1. Image Crop Mode
    if (imageCropMode !== 'none' && selectedImageId) {
      const imgObj = activePage.images.find((im) => im.id === selectedImageId);
      if (imgObj) {
        isDrawingRef.current = true;
        if (imageCropMode === 'magnetic') {
          const imgEl = imageElementsCacheRef.current.get(imgObj.dataUrl);
          if (imgEl) {
            edgeMapRef.current = {
              id: imgObj.id,
              map: computeImageSobelEdgeMap(imgEl, imgObj.width, imgObj.height),
              w: Math.round(imgObj.width),
              h: Math.round(imgObj.height),
            };
          }
        }
        lassoPolygonRef.current = [{ x: pt.x, y: pt.y }];
        return;
      }
    }

    // 2. Tape Tool
    if (effectiveTool === 'tape') {
      const hitTape = (activePage.tapes || []).find((t) => {
        const midX = (t.x1 + t.x2) / 2;
        const midY = (t.y1 + t.y2) / 2;
        return distance(pt, { x: midX, y: midY }) < 35;
      });
      if (hitTape) {
        updateActivePage((p) => ({
          ...p,
          tapes: p.tapes.map((t) => (t.id === hitTape.id ? { ...t, revealed: !t.revealed } : t)),
        }));
        return;
      }
      isDrawingRef.current = true;
      currentStrokePtsRef.current = [pt];
      return;
    }

    // 3. Direct Node Editing ("Λευκό Βελάκι"):
    //    - Circle/Ellipse: strictly 4 nodes at 90°
    //    - Parabola/Hyperbola/Arc: strictly 3 nodes (2 Endpoints + 1 Middle Curvature)
    //    - Sine/Cosine: strictly 2 nodes (0: Peak [up/down only], 1: Right Endpoint [left/right only])
    //    - Freehand Line/Curve (!target.isShape): sparse Key Nodes (2 endpoints + ~5 distinct peaks/vertices)
    if (effectiveTool === 'direct-node') {
      cancelNodeMagnetTimer();
      cancelAddNodeLongPress();
      const nodeUiScale = 1 / Math.min(2.4, Math.max(0.85, zoomRef.current));
      const nodeHitRadius = (e.pointerType === 'touch' ? 24 : 18) * nodeUiScale;
      const bezierGripHitRadius = (e.pointerType === 'touch' ? 20 : 16) * nodeUiScale;
      if (activeNodeStrokeId) {
        const activeTargetStroke = activePage.strokes.find((s) => s.id === activeNodeStrokeId);
        const target = activeTargetStroke;

        // 0a. HIGHEST PRIORITY: Check if user grabbed one of the two Circular Illustrator Bézier Tangent Grips (● in or ● out)
        // (Purple Bézier Toggle & Red Delete are now crisp Retina DOM buttons at z-[62] with their own exact onPointerDown!)
        if (target && !isShapeWithoutNodes(target)) {
          const bezNode = activeBezierNodeRef.current;
          if (bezNode && bezNode.strokeId === target.id && target.isShape) {
            const bp = target.points[bezNode.nodeIdx];
            if (bp) {
              if (
                bp.outDx !== undefined &&
                bp.outDy !== undefined &&
                Math.hypot(pt.x - (bp.x + bp.outDx), pt.y - (bp.y + bp.outDy)) <= bezierGripHitRadius
              ) {
                pushUndoSnapshot(targetPage);
                setDraggingNodeIdx({ index: bezNode.nodeIdx, isControl: true, handleSide: 'out' });
                isDrawingRef.current = true;
                return;
              }
              if (
                bp.inDx !== undefined &&
                bp.inDy !== undefined &&
                Math.hypot(pt.x - (bp.x + bp.inDx), pt.y - (bp.y + bp.inDy)) <= bezierGripHitRadius
              ) {
                pushUndoSnapshot(targetPage);
                setDraggingNodeIdx({ index: bezNode.nodeIdx, isControl: true, handleSide: 'in' });
                isDrawingRef.current = true;
                return;
              }
            }
          }
        }

        if (target && !isShapeWithoutNodes(target)) {

          if (!target.isShape) {
            const keyIndices = getValidFreehandKeyNodeIndices(target);
            const isWeldedClosed =
              target.points[0]?.twist === 999 &&
              keyIndices.length >= 3 &&
              distance(target.points[0], target.points[target.points.length - 1]) <= 8;
            let bestK = -1;
            let bestDist = nodeHitRadius;
            for (let k = 0; k < keyIndices.length; k++) {
              if (isWeldedClosed && k === keyIndices.length - 1) continue;
              const p = target.points[keyIndices[k]];
              if (p) {
                const d = distance(pt, p);
                if (d < bestDist) {
                  bestDist = d;
                  bestK = k;
                }
              }
            }
            if (bestK >= 0) {
              if (hoverAddNodePreviewRef.current) {
                hoverAddNodePreviewRef.current = null;
                clearActiveOverlay();
              }
              const hitPt = target.points[keyIndices[bestK]];
              if (hitPt) {
                activeDeleteNodeRef.current = {
                  strokeId: target.id,
                  nodeIdx: bestK,
                  x: hitPt.x,
                  y: hitPt.y,
                  btnX: hitPt.x + 32 * nodeUiScale,
                  btnY: hitPt.y - 30 * nodeUiScale,
                  bezierBtnX: hitPt.x - 32 * nodeUiScale,
                  bezierBtnY: hitPt.y - 30 * nodeUiScale,
                };
                setFocusedNodeUiSynced({ strokeId: target.id, nodeIdx: bestK });
                renderStaticSceneRef.current();
              }
              if (!target.keyNodeIndices || target.keyNodeIndices.length < 2) {
                updateActivePage(
                  (page) => ({
                    ...page,
                    strokes: page.strokes.map((s) =>
                      s.id === target.id ? { ...s, keyNodeIndices: keyIndices } : s
                    ),
                  }),
                  false
                );
              }
              pushUndoSnapshot(targetPage);
              setDraggingNodeIdx({ index: bestK, isControl: false });
              isDrawingRef.current = true;
              return;
            }
          } else {
            const isThreePtCurve =
              target.shapeType === 'parabola' ||
              target.shapeType === 'hyperbola' ||
              target.shapeType === 'arc';
            const isClosedPoly =
              ((target.shapeType === 'line' ||
                target.shapeType === 'sine' ||
                target.shapeType === 'cosine') &&
                target.points.length >= 3 &&
                target.points[0]?.twist === 999) ||
              target.shapeType === 'rectangle' ||
              target.shapeType === 'parallelogram' ||
              target.shapeType === 'trapezoid' ||
              target.shapeType === 'triangle' ||
              target.shapeType === 'cuboid' ||
              target.shapeType === 'cylinder' ||
              target.shapeType === 'sphere' ||
              target.shapeType === 'pyramid' ||
              target.shapeType === 'resistor' ||
              target.shapeType === 'spring';
            const nodeCount = isThreePtCurve
              ? Math.min(3, target.points.length)
              : isClosedPoly
              ? Math.max(1, target.points.length - 1)
              : target.points.length;

            let bestIdx = -1;
            let bestDist = nodeHitRadius;
            for (let i = 0; i < nodeCount; i++) {
              const p = target.points[i];
              if (p) {
                const d = distance(pt, p);
                if (d < bestDist) {
                  bestDist = d;
                  bestIdx = i;
                }
              }
            }
            if (bestIdx >= 0) {
              if (hoverAddNodePreviewRef.current) {
                hoverAddNodePreviewRef.current = null;
                clearActiveOverlay();
              }
              const hitPt = target.points[bestIdx];
              if (hitPt && target.shapeType !== 'stickman' && target.shapeType !== 'stickman-3d') {
                activeDeleteNodeRef.current = {
                  strokeId: target.id,
                  nodeIdx: bestIdx,
                  x: hitPt.x,
                  y: hitPt.y,
                  btnX: hitPt.x + 32 * nodeUiScale,
                  btnY: hitPt.y - 30 * nodeUiScale,
                  bezierBtnX: hitPt.x - 32 * nodeUiScale,
                  bezierBtnY: hitPt.y - 30 * nodeUiScale,
                };
                setFocusedNodeUiSynced({ strokeId: target.id, nodeIdx: bestIdx });
                if (hitPt.smooth || hitPt.inDx !== undefined || hitPt.outDx !== undefined) {
                  activeBezierNodeRef.current = { strokeId: target.id, nodeIdx: bestIdx };
                } else {
                  activeBezierNodeRef.current = null;
                }
                renderStaticSceneRef.current();
              } else {
                activeDeleteNodeRef.current = null;
                setFocusedNodeUiSynced(null);
                activeBezierNodeRef.current = null;
              }
              pushUndoSnapshot(targetPage);
              setDraggingNodeIdx({ index: bestIdx, isControl: false });
              isDrawingRef.current = true;
              return;
            }
          }

          // When clicking with a mouse on the sliding "+ Add Node" preview box along the line or curve, immediately insert the new node!
          const hoverPreview =
            hoverAddNodePreviewRef.current && hoverAddNodePreviewRef.current.strokeId === target.id
              ? hoverAddNodePreviewRef.current
              : e.pointerType === 'mouse'
              ? computeHoverAddNodePoint(pt, target)
              : null;
          if (
            e.pointerType === 'mouse' &&
            hoverPreview &&
            Math.hypot(pt.x - hoverPreview.x, pt.y - hoverPreview.y) <= 22
          ) {
            hoverAddNodePreviewRef.current = null;
            clearActiveOverlay();
            pushUndoSnapshot(targetPage);
            let newDragIdx: number | null = null;
            updateActivePage(
              (page) => ({
                ...page,
                strokes: page.strokes.map((s) => {
                  if (s.id !== target.id) return s;
                  const res = insertNodeAtHoverPreview(s, hoverPreview);
                  newDragIdx = res.newDragIdx;
                  return res.stroke;
                }),
              }),
              false
            );
            if (newDragIdx !== null) {
              setDraggingNodeIdx({ index: newDragIdx, isControl: false });
              isDrawingRef.current = true;
              showToast('➕ Προστέθηκε νέος κόμβος (Node)!');
              return;
            }
          }

          // Far from nodes, touching ON the stroke/shape itself:
          // - Hold still (~420ms) on the perimeter -> ADD a new Node!
          // - Drag immediately (moves > 10px) -> Drag/Move the shape (while keeping Nodes mode active)!
          if (isPointNearStroke(pt, target, 24, true)) {
            pushUndoSnapshot(targetPage);
            const pressX = pt.x;
            const pressY = pt.y;
            const targetId = target.id;
            const b = getStrokeBounds(target);
            const memberIds = target.groupId
              ? activePage.strokes.filter((s) => s.groupId === target.groupId).map((s) => s.id)
              : [target.id];
            setSelectedStrokeIds(memberIds);
            selectionTransformRef.current = {
              mode: 'move',
              startX: pt.x,
              startY: pt.y,
              centerX: (b.minX + b.maxX) / 2,
              centerY: (b.minY + b.maxY) / 2,
              anchorX: (b.minX + b.maxX) / 2,
              anchorY: (b.minY + b.maxY) / 2,
              initialDist: 1,
              initialAngle: 0,
              targetStrokeIds: memberIds,
              targetImageId: null,
            };
            isDraggingSelectionRef.current = { startX: pt.x, startY: pt.y };
            isDrawingRef.current = true;

            if (isPointNearStroke(pt, target, 24, false)) {
              const timerId = window.setTimeout(() => {
                addNodeLongPressRef.current = null;
                let newDragIdx: number | null = null;

                updateActivePage(
                  (page) => ({
                    ...page,
                    strokes: page.strokes.map((s) => {
                      if (s.id !== targetId) return s;
                      const longPressPreview = computeHoverAddNodePoint({ x: pressX, y: pressY }, s, 28);
                      if (longPressPreview) {
                        const res = insertNodeAtHoverPreview(s, longPressPreview);
                        newDragIdx = res.newDragIdx;
                        return res.stroke;
                      }
                      return s;
                    }),
                  }),
                  false
                );

                if (newDragIdx !== null) {
                  selectionTransformRef.current = null;
                  isDraggingSelectionRef.current = null;
                  setDraggingNodeIdx({ index: newDragIdx, isControl: false });
                  isDrawingRef.current = true;
                  showToast('➕ Προστέθηκε νέος κόμβος (Node) στο σημείο!');
                }
              }, 420);

              addNodeLongPressRef.current = {
                timerId,
                startX: pressX,
                startY: pressY,
              };
            }
            return;
          }
        }
      }
      const hit = activePage.strokes.find((s) => isPointNearStroke(pt, s, 20));
      if (hit) {
        if (isShapeWithoutNodes(hit)) {
          const members = hit.groupId
            ? activePage.strokes.filter((s) => s.groupId === hit.groupId).map((s) => s.id)
            : [hit.id];
          setSelectedStrokeIds(members);
          setActiveNodeStrokeId(null);
          setActiveTool('lasso');
          return;
        }
        // If an older ellipse/circle had >4 points, normalize it to 4 cardinal 90° points immediately!
        if ((hit.shapeType === 'ellipse' || hit.shapeType === 'circle') && hit.points.length > 4) {
          const b = getStrokeBounds(hit);
          const cx = (b.minX + b.maxX) / 2;
          const cy = (b.minY + b.maxY) / 2;
          const rx = Math.max(12, (b.maxX - b.minX) / 2);
          const ry = Math.max(12, (b.maxY - b.minY) / 2);
          const fourPts: BezierPoint[] = [
            { x: cx, y: cy - ry, pressure: 0.7 },
            { x: cx + rx, y: cy, pressure: 0.7 },
            { x: cx, y: cy + ry, pressure: 0.7 },
            { x: cx - rx, y: cy, pressure: 0.7 },
          ];
          updateActivePage(
            (page) => ({
              ...page,
              strokes: page.strokes.map((s) => (s.id === hit.id ? { ...s, points: fourPts } : s)),
            }),
            false
          );
        } else if (!hit.isShape && (!hit.keyNodeIndices || hit.keyNodeIndices.length < 2)) {
          const keyIndices = computeFreehandKeyNodeIndices(hit.points);
          updateActivePage(
            (page) => ({
              ...page,
              strokes: page.strokes.map((s) =>
                s.id === hit.id ? { ...s, keyNodeIndices: keyIndices } : s
              ),
            }),
            false
          );
        }
        const members = hit.groupId
          ? activePage.strokes.filter((s) => s.groupId === hit.groupId).map((s) => s.id)
          : [hit.id];
        if (isAdditiveSelect && selectedStrokeIds.length > 0) {
          const combined = Array.from(new Set([...selectedStrokeIds, ...members]));
          setSelectedStrokeIds(combined);
          setActiveNodeStrokeId(combined.length === 1 ? combined[0] : null);
          setActiveTool('lasso');
          showToast(`➕ Επιλέχθηκαν ${combined.length} σχήματα! Πάτησε «Group» (ή G) για ομαδοποίηση.`);
        } else {
          setActiveNodeStrokeId(hit.id);
          setSelectedStrokeIds(members);
        }
      } else {
        if (!isAdditiveSelect) {
          setActiveNodeStrokeId(null);
          setSelectedStrokeIds([]);
          setSelectedImageId(null);
          setDraggingNodeIdx(null);
        }
      }
      return;
    }

    // Highlight the corresponding row in light-blue (σιέλ) in the Hooke Table of Values when clicking any spring on the canvas
    if (effectiveTool === 'lasso' && targetPage.springSims && targetPage.springSims.length > 0) {
      for (let i = targetPage.strokes.length - 1; i >= 0; i--) {
        const s = targetPage.strokes[i];
        if (s.shapeType !== 'spring') continue;
        if (isPointNearStroke(pt, s, 9, false)) {
          setSelectedHookeSpringId(s.id);
          break;
        }
      }
    }

    // 4. Lasso & Transform Tool (Move + 4-Corner Proportional Resize + 360° Rotate Handle on Oriented Bounding Box!)
    if (effectiveTool === 'lasso') {
      const parentWeightIdsOnPage = new Set<string>();
      for (let i = 0; i < targetPage.strokes.length; i++) {
        const aw = targetPage.strokes[i].attachedToWeightId;
        if (aw) parentWeightIdsOnPage.add(aw);
      }
      // Direct 1-Step Touch/Click & Drag on any Chained/Hanging Weight, Pointer Arrow, or Spring:
      // If the user touches a specific weight, pointer, or spring directly on its drawn line/body, grab THAT exact object immediately!
      if (!isAdditiveSelect) {
        const lockedLayerIdsForWeight = new Set(
          targetPage.layers.filter((l) => !l.visible || l.locked).map((l) => l.id)
        );
        let directWeightHit: StrokeObject | null = null;
        for (let i = targetPage.strokes.length - 1; i >= 0; i--) {
          const s = targetPage.strokes[i];
          if (lockedLayerIdsForWeight.has(s.layerId)) continue;
          const isForceSimStroke = (targetPage.forceSims || []).some(
            (fs) => fs.primaryStrokeId === s.id || fs.secondaryStrokeId === s.id
          );
          if (
            !isForceSimStroke &&
            (s.shapeType === 'spring-pointer' || Boolean(s.attachedToSpringId))
          ) {
            if (isPointNearStroke(pt, s, 9, false)) {
              directWeightHit = s;
              break;
            }
          }
        }
        if (!directWeightHit) {
          for (let i = targetPage.strokes.length - 1; i >= 0; i--) {
            const s = targetPage.strokes[i];
            if (lockedLayerIdsForWeight.has(s.layerId)) continue;
            const isChainOrHookedWeight =
              s.shapeType === 'hooked-weight' ||
              Boolean(s.attachedToWeightId) ||
              (targetPage.springSims || []).some((sm) => sm.massStrokeId === s.id) ||
              parentWeightIdsOnPage.has(s.id);
            if (!isChainOrHookedWeight) continue;
            if (isPointNearStroke(pt, s, 9, s.shapeType === 'hooked-weight')) {
              directWeightHit = s;
              break;
            }
          }
        }
        if (!directWeightHit) {
          for (let i = targetPage.strokes.length - 1; i >= 0; i--) {
            const s = targetPage.strokes[i];
            if (lockedLayerIdsForWeight.has(s.layerId)) continue;
            if (s.shapeType !== 'spring') continue;
            if (isPointNearStroke(pt, s, 9, false)) {
              directWeightHit = s;
              break;
            }
          }
        }
        if (
          directWeightHit &&
          !selectedStrokeIds.includes(directWeightHit.id)
        ) {
          clearActiveOverlay();
          pushUndoSnapshot(targetPage);
          if (directWeightHit.shapeType === 'spring') {
            setSelectedHookeSpringId(directWeightHit.id);
          }
          const wb = getStrokeBounds(directWeightHit);
          const wcx = (wb.minX + wb.maxX) / 2;
          const wcy = (wb.minY + wb.maxY) / 2;
          const nextIds = [directWeightHit.id];
          setSelectedStrokeIds(nextIds);
          setSelectedImageIds([]);
          setSelectedImageId(null);
          setActiveNodeStrokeId(directWeightHit.id);
          setShowToolSubBar(true);
          unhookingDragStrokeIdsRef.current = new Set();
          selectionTransformRef.current = {
            mode: 'move',
            startX: pt.x,
            startY: pt.y,
            centerX: wcx,
            centerY: wcy,
            anchorX: wcx,
            anchorY: wcy,
            initialDist: 1,
            initialAngle: 0,
            targetStrokeIds: nextIds,
          };
          isDraggingSelectionRef.current = { startX: pt.x, startY: pt.y };
          isDrawingRef.current = true;
          return;
        }
      }

      const selBounds = getSelectionBounds();
      if (selBounds) {
        const pad = 8;
        const hw = selBounds.hw + pad;
        const hh = selBounds.hh + pad;
        const bcx = selBounds.cx;
        const bcy = selBounds.cy;
        const angle = selBounds.angle || 0;
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);

        // Transform pointer pt into the rotated selection box's local coordinate system
        const dx = pt.x - bcx;
        const dy = pt.y - bcy;
        const localX = dx * cosA + dy * sinA;
        const localY = -dx * sinA + dy * cosA;
        const pHForSel = getPageLogicalHeight(targetPage);
        const groupPillLocalY = bcy + hh + 38 > pHForSel ? -hh - 22 : hh + 22;

        const effectiveImgIds =
          selectedImageIds.length > 0 ? selectedImageIds : selectedImageId ? [selectedImageId] : [];
        const selStrokesList = activePage.strokes.filter((st) => selectedStrokeIds.includes(st.id));
        const selImagesList = (activePage.images || []).filter((im) => effectiveImgIds.includes(im.id));
        const activeUserGrpIds = new Set<string>();
        for (const st of selStrokesList) {
          if (st.groupId && !st.groupId.startsWith('math-graph-grp-')) activeUserGrpIds.add(st.groupId);
        }
        for (const im of selImagesList) {
          if (im.groupId && !im.groupId.startsWith('math-graph-grp-')) activeUserGrpIds.add(im.groupId);
        }
        const selTextsList = (activePage.texts || []).filter(
          (t) =>
            selectedLassoTextIds.includes(t.id) ||
            (t.groupId && !t.groupId.startsWith('math-graph-grp-') && activeUserGrpIds.has(t.groupId))
        );
        const totalSelCount = selStrokesList.length + selImagesList.length + selTextsList.length;

        // 0. Check Floating On-Canvas "Group / Ungroup", "Κείμενο μόνο" & "Κέντραρε" Quick Action Pills below (or above) Selection Frame!
        if (!isMoveOnlyLassoSelection && totalSelCount >= 2 && Math.abs(localY - groupPillLocalY) <= 15) {
          const firstGrpId =
            selStrokesList[0]?.groupId || selImagesList[0]?.groupId || selTextsList[0]?.groupId;
          const allSameGroup =
            Boolean(firstGrpId) &&
            selStrokesList.every((st) => st.groupId === firstGrpId) &&
            selImagesList.every((im) => im.groupId === firstGrpId) &&
            selTextsList.every((t) => t.groupId === firstGrpId);
          const isSimComponent =
            isReadyMadeSimComponent(selStrokesList, activePage);

          if (!isSimComponent) {
            const hasMixedTextAndShapes =
              selTextsList.length > 0 && (selStrokesList.length > 0 || selImagesList.length > 0);
            const grpPillW = allSameGroup ? 80 : 68;
            const txtOnlyPillW = 80;
            const cntPillW = 64;
            const pillGap = 5;
            const totalRowW = hasMixedTextAndShapes
              ? grpPillW + pillGap + txtOnlyPillW + pillGap + cntPillW
              : grpPillW + pillGap + cntPillW;
            const rowStartX = -totalRowW / 2;
            const grpCx = rowStartX + grpPillW / 2;
            const txtOnlyCx = rowStartX + grpPillW + pillGap + txtOnlyPillW / 2;
            const cntCx = hasMixedTextAndShapes
              ? rowStartX + grpPillW + pillGap + txtOnlyPillW + pillGap + cntPillW / 2
              : rowStartX + grpPillW + pillGap + cntPillW / 2;

            if (Math.abs(localX - grpCx) <= grpPillW / 2 + 2.5) {
              if (allSameGroup) {
                handleUngroupSelected();
              } else {
                handleGroupSelected();
              }
              return;
            }
            if (hasMixedTextAndShapes && Math.abs(localX - txtOnlyCx) <= txtOnlyPillW / 2 + 2.5) {
              setSelectedStrokeIds([]);
              setSelectedImageIds([]);
              setSelectedImageId(null);
              setActiveNodeStrokeId(null);
              setShowToolSubBar(true);
              if (selTextsList.length === 1) {
                setSelectedLassoTextIds([]);
                const singleTxt = selTextsList[0];
                const txtLen = (singleTxt.text || '').length;
                focusAndPlaceCaretInTextBox(singleTxt.id, txtLen, txtLen);
              } else {
                setSelectedLassoTextIds(selTextsList.map((t) => t.id));
                const firstTxt = selTextsList[0];
                const txtLen = (firstTxt.text || '').length;
                focusAndPlaceCaretInTextBox(firstTxt.id, txtLen, txtLen);
              }
              return;
            }
            if (Math.abs(localX - cntCx) <= cntPillW / 2 + 2.5) {
              handleAlignSelected('center-both');
              return;
            }
          }
        }

        const isSelectedAttachedWeight =
          selImagesList.length === 0 &&
          selTextsList.length === 0 &&
          selStrokesList.length > 0 &&
          selStrokesList.every(
            (st) =>
              st.shapeType === 'spring-pointer' ||
              Boolean(st.attachedToWeightId)
          );

        if (!isAdditiveSelect) {
          if (!isMoveOnlyLassoSelection && !isSelectedAttachedWeight) {
          // A. Check Top-Right Curved Rotation Arc Handle hugging the NE corner (hw, -hh) — including the arrowhead & tight outer rim
          const distFromNE = Math.hypot(localX - hw, localY + hh);
          const angFromNE = Math.atan2(localY + hh, localX - hw);
          const rotTipX = hw + 11.5 * Math.cos(0.14 * Math.PI);
          const rotTipY = -hh + 11.5 * Math.sin(0.14 * Math.PI);
          const isNearRotateArc =
            (distFromNE >= 5.5 &&
              distFromNE <= 28 &&
              angFromNE >= -0.92 * Math.PI &&
              angFromNE <= 0.38 * Math.PI) ||
            Math.hypot(localX - rotTipX, localY - rotTipY) <= 13;
          if (selTextsList.length === 0 && isNearRotateArc) {
            clearActiveOverlay();
            pushUndoSnapshot(targetPage);
            selectionTransformRef.current = {
              mode: 'rotate',
              startX: pt.x,
              startY: pt.y,
              centerX: bcx,
              centerY: bcy,
              anchorX: bcx,
              anchorY: bcy,
              initialDist: Math.max(10, distance(pt, { x: bcx, y: bcy })),
              initialAngle: Math.atan2(pt.y - bcy, pt.x - bcx),
              frameAngle: angle,
              appliedAngle: angle,
            };
            isDrawingRef.current = true;
            return;
          }

          // Inner Core Move Priority: cover the ENTIRE shape + contour (+2px inside the pad=8 frame) for all shapes
          // so dragging near the border never accidentally triggers corner/side resize handles; resize handles remain grabbable from the dashed frame outward!
          const isSmallSelectionBody = Math.min(selBounds.hw, selBounds.hh) <= 45;
          const innerMoveHw = Math.min(hw - 3, selBounds.hw + 2);
          const innerMoveHh = Math.min(hh - 3, selBounds.hh + 2);
          const isInsideInnerMoveCore =
            Math.abs(localX) <= innerMoveHw && Math.abs(localY) <= innerMoveHh;
          const adaptiveCornerHitR = isSmallSelectionBody
            ? Math.min(13, Math.max(9.5, Math.min(hw, hh) * 0.42))
            : Math.min(16, Math.max(12, Math.min(hw, hh) * 0.45));
          const adaptiveSideHitR = isSmallSelectionBody
            ? Math.min(13, Math.max(9.5, Math.min(hw, hh) * 0.4))
            : Math.min(17, Math.max(12, Math.min(hw, hh) * 0.44));

          if (!isInsideInnerMoveCore) {
          // B1. Check 4 Corner Proportional Resize Handles (NW, NE, SE, SW — Blue #234978 dots)
          const trueHw = selBounds.hw;
          const trueHh = selBounds.hh;
          const localCorners = [
            { lx: -hw, ly: -hh, oppLx: trueHw, oppLy: trueHh, sx: -1, sy: -1 },
            { lx: hw, ly: -hh, oppLx: -trueHw, oppLy: trueHh, sx: 1, sy: -1 },
            { lx: hw, ly: hh, oppLx: -trueHw, oppLy: -trueHh, sx: 1, sy: 1 },
            { lx: -hw, ly: hh, oppLx: trueHw, oppLy: -trueHh, sx: -1, sy: 1 },
          ];
          for (const c of localCorners) {
            if (Math.hypot(localX - c.lx, localY - c.ly) < adaptiveCornerHitR) {
              clearActiveOverlay();
              pushUndoSnapshot(targetPage);
              const oppWorldX = bcx + c.oppLx * cosA - c.oppLy * sinA;
              const oppWorldY = bcy + c.oppLx * sinA + c.oppLy * cosA;
              selectionTransformRef.current = {
                mode: 'scale',
                startX: pt.x,
                startY: pt.y,
                centerX: bcx,
                centerY: bcy,
                anchorX: oppWorldX,
                anchorY: oppWorldY,
                initialDist: Math.max(12, distance(pt, { x: oppWorldX, y: oppWorldY })),
                initialAngle: 0,
                frameAngle: angle,
                sideSignX: c.sx,
                sideSignY: c.sy,
              };
              isDrawingRef.current = true;
              return;
            }
          }

          // B2. Check 4 Mid-Side Handles:
          //     - For Selected Images: BOTH Orange Stretch Dots (● at -sideOff) AND Green Side Crop Bars (▬/▮ at +sideOff)!
          //     - For Selected Shapes/Strokes: 4 Orange Stretch Dots (● at 0)
          if (selectedImageId && selImagesList.length === 1 && selStrokesList.length === 0 && selTextsList.length === 0) {
            const sideOffX = Math.min(22, Math.max(12, hw * 0.34));
            const sideOffY = Math.min(22, Math.max(12, hh * 0.34));

            // 1. Check 4 Green Side Crop Bars (▬/▮ at +sideOff, or the Green Crop icon right outside it) -> Inward Side Crop ('crop-side')
            const imgCropHandles: {
              lx: number;
              ly: number;
              ix: number;
              iy: number;
              oppLx: number;
              oppLy: number;
              edge: 'top' | 'right' | 'bottom' | 'left';
              sx: number;
              sy: number;
            }[] = [
              { lx: sideOffX, ly: -hh, ix: sideOffX, iy: -hh - 15, oppLx: 0, oppLy: hh, edge: 'top', sx: 0, sy: -1 },
              { lx: hw, ly: sideOffY, ix: hw + 15, iy: sideOffY, oppLx: -hw, oppLy: 0, edge: 'right', sx: 1, sy: 0 },
              { lx: sideOffX, ly: hh, ix: sideOffX, iy: hh + 15, oppLx: 0, oppLy: -hh, edge: 'bottom', sx: 0, sy: 1 },
              { lx: -hw, ly: sideOffY, ix: -hw - 15, iy: sideOffY, oppLx: hw, oppLy: 0, edge: 'left', sx: -1, sy: 0 },
            ];
            for (const ch of imgCropHandles) {
              if (
                Math.hypot(localX - ch.lx, localY - ch.ly) < 17 ||
                (ch.edge === 'right' && Math.hypot(localX - ch.ix, localY - ch.iy) < 14)
              ) {
                clearActiveOverlay();
                pushUndoSnapshot(targetPage);
                const oppWorldX = bcx + ch.oppLx * cosA - ch.oppLy * sinA;
                const oppWorldY = bcy + ch.oppLx * sinA + ch.oppLy * cosA;
                selectionTransformRef.current = {
                  mode: 'crop-side',
                  cropEdge: ch.edge,
                  cropInsetPx: 0,
                  startX: pt.x,
                  startY: pt.y,
                  centerX: bcx,
                  centerY: bcy,
                  anchorX: oppWorldX,
                  anchorY: oppWorldY,
                  initialDist: 1,
                  initialAngle: 0,
                  frameAngle: angle,
                  sideSignX: ch.sx,
                  sideSignY: ch.sy,
                  targetImageId: selectedImageId,
                };
                isDrawingRef.current = true;
                return;
              }
            }

            // 2. Check 4 Orange Stretch Dots (● at -sideOff, or the Orange Resize Arrow on the Right side) -> One-Side Stretch ('scale-x' / 'scale-y')
            const imgStretchHandles: {
              lx: number;
              ly: number;
              ax: number;
              ay: number;
              oppLx: number;
              oppLy: number;
              mode: 'scale-x' | 'scale-y';
              sx: number;
              sy: number;
            }[] = [
              { lx: -sideOffX, ly: -hh, ax: -sideOffX, ay: -hh - 14, oppLx: 0, oppLy: selBounds.hh, mode: 'scale-y', sx: 0, sy: -1 },
              { lx: hw, ly: -sideOffY, ax: hw + 14, ay: -sideOffY, oppLx: -selBounds.hw, oppLy: 0, mode: 'scale-x', sx: 1, sy: 0 },
              { lx: -sideOffX, ly: hh, ax: -sideOffX, ay: hh + 14, oppLx: 0, oppLy: -selBounds.hh, mode: 'scale-y', sx: 0, sy: 1 },
              { lx: -hw, ly: -sideOffY, ax: -hw - 14, ay: -sideOffY, oppLx: selBounds.hw, oppLy: 0, mode: 'scale-x', sx: -1, sy: 0 },
            ];
            for (const sh of imgStretchHandles) {
              if (
                Math.hypot(localX - sh.lx, localY - sh.ly) < 17 ||
                (sh.sx === 1 && Math.hypot(localX - sh.ax, localY - sh.ay) < 14)
              ) {
                clearActiveOverlay();
                pushUndoSnapshot(targetPage);
                const oppWorldX = bcx + sh.oppLx * cosA - sh.oppLy * sinA;
                const oppWorldY = bcy + sh.oppLx * sinA + sh.oppLy * cosA;
                const rx = pt.x - oppWorldX;
                const ry = pt.y - oppWorldY;
                const initialSpan =
                  sh.mode === 'scale-x'
                    ? Math.max(16, Math.abs(rx * cosA + ry * sinA))
                    : Math.max(16, Math.abs(-rx * sinA + ry * cosA));
                selectionTransformRef.current = {
                  mode: sh.mode,
                  startX: pt.x,
                  startY: pt.y,
                  centerX: bcx,
                  centerY: bcy,
                  anchorX: oppWorldX,
                  anchorY: oppWorldY,
                  initialDist: initialSpan,
                  initialAngle: 0,
                  frameAngle: angle,
                  sideSignX: sh.sx,
                  sideSignY: sh.sy,
                  curWidth: selBounds.hw * 2,
                  curHeight: selBounds.hh * 2,
                  targetImageId: selectedImageId,
                };
                isDrawingRef.current = true;
                return;
              }
            }
          } else if (selTextsList.length === 0) {
            const mathDiagForSides = resolveMathGraphDiagram(targetPage, selectedStrokeIds);
            const hide1DStretchForOrthonormalXY = Boolean(mathDiagForSides?.isOrthonormalXY);
            const localSides: {
              lx: number;
              ly: number;
              ax: number;
              ay: number;
              oppLx: number;
              oppLy: number;
              mode: 'scale-x' | 'scale-y';
              sx: number;
              sy: number;
            }[] = hide1DStretchForOrthonormalXY
              ? []
              : [
                  { lx: 0, ly: -hh, ax: 0, ay: -hh - 14, oppLx: 0, oppLy: selBounds.hh, mode: 'scale-y', sx: 0, sy: -1 },
                  { lx: hw, ly: 0, ax: hw + 14, ay: 0, oppLx: -selBounds.hw, oppLy: 0, mode: 'scale-x', sx: 1, sy: 0 },
                  { lx: 0, ly: hh, ax: 0, ay: hh + 14, oppLx: 0, oppLy: -selBounds.hh, mode: 'scale-y', sx: 0, sy: 1 },
                  { lx: -hw, ly: 0, ax: -hw - 14, ay: 0, oppLx: selBounds.hw, oppLy: 0, mode: 'scale-x', sx: -1, sy: 0 },
                ];
            for (const m of localSides) {
              if (
                Math.hypot(localX - m.lx, localY - m.ly) < adaptiveSideHitR ||
                Math.hypot(localX - m.ax, localY - m.ay) < 15
              ) {
                clearActiveOverlay();
                pushUndoSnapshot(targetPage);
                const oppWorldX = bcx + m.oppLx * cosA - m.oppLy * sinA;
                const oppWorldY = bcy + m.oppLx * sinA + m.oppLy * cosA;
                const rx = pt.x - oppWorldX;
                const ry = pt.y - oppWorldY;
                const initialSpan =
                  m.mode === 'scale-x'
                    ? Math.max(16, Math.abs(rx * cosA + ry * sinA))
                    : Math.max(16, Math.abs(-rx * sinA + ry * cosA));
                selectionTransformRef.current = {
                  mode: m.mode,
                  startX: pt.x,
                  startY: pt.y,
                  centerX: bcx,
                  centerY: bcy,
                  anchorX: oppWorldX,
                  anchorY: oppWorldY,
                  initialDist: initialSpan,
                  initialAngle: 0,
                  frameAngle: angle,
                  sideSignX: m.sx,
                  sideSignY: m.sy,
                  curWidth: selBounds.hw * 2,
                  curHeight: selBounds.hh * 2,
                };
                isDrawingRef.current = true;
                return;
              }
            }
          }
          }
          }

          // C. Check inside rotated selection bounding box -> Move when dragging a multi-object/circuit selection, small body interior (filled or unfilled), OR clicking on a selected stroke, stencil, text glyph, or image
          const isCompactBodyInteriorGrab =
            Math.max(selBounds.hw * 2, selBounds.hh * 2) <= 130 &&
            Math.abs(localX) <= Math.min(hw - 2, selBounds.hw + 3) &&
            Math.abs(localY) <= Math.min(hh - 2, selBounds.hh + 3);
          const canMoveSelectionAtPt =
            Math.abs(localX) <= hw + 14 &&
            Math.abs(localY) <= (isSelectedAttachedWeight ? Math.max(hh + 14, 18) : hh + 14) &&
            (totalSelCount >= 2 ||
              isCompactBodyInteriorGrab ||
              selStrokesList.some((st) => {
                if (isPointNearStroke(pt, st, 18, true, true)) return true;
                if (
                  st.shapeType === 'bulb' ||
                  st.shapeType === 'battery' ||
                  st.shapeType === 'voltage-source' ||
                  st.shapeType === 'switch' ||
                  st.shapeType === 'switch-blade' ||
                  st.shapeType === 'switch-knob' ||
                  st.shapeType === 'resistor' ||
                  st.shapeType === 'fan' ||
                  st.shapeType === 'fan-blade' ||
                  st.shapeType === 'fan-hub' ||
                  st.shapeType === 'ammeter' ||
                  st.shapeType === 'ammeter-needle' ||
                  st.shapeType === 'ammeter-label' ||
                  st.shapeType === 'voltmeter' ||
                  st.shapeType === 'voltmeter-needle' ||
                  st.shapeType === 'voltmeter-label'
                ) {
                  const sb = getStrokeBounds(st);
                  return (
                    pt.x >= sb.minX - 12 &&
                    pt.x <= sb.maxX + 12 &&
                    pt.y >= sb.minY - 12 &&
                    pt.y <= sb.maxY + 12
                  );
                }
                return false;
              }) ||
              selTextsList.some((t) => isPagePointOnTextGlyphs(pt, t, 6)) ||
              selImagesList.some(
                (im) => pt.x >= im.x && pt.x <= im.x + im.width && pt.y >= im.y && pt.y <= im.y + im.height
              ));
          if (canMoveSelectionAtPt) {
            clearActiveOverlay();
            pushUndoSnapshot(targetPage);
            unhookingDragStrokeIdsRef.current = new Set();
            selectionTransformRef.current = {
              mode: 'move',
              startX: pt.x,
              startY: pt.y,
              centerX: bcx,
              centerY: bcy,
              anchorX: bcx,
              anchorY: bcy,
              initialDist: 1,
              initialAngle: 0,
            };
            isDraggingSelectionRef.current = { startX: pt.x, startY: pt.y };
            isDrawingRef.current = true;
            return;
          }
        }
      }

      // Direct 1-Step Touch/Click & Drag on any Lab Weight (or Hanging Weight on a Spring/Chain) in Lasso mode:
      // Allows touching any weight with the Lasso and immediately dragging it left/right to unhook or hang it!
      if (!isAdditiveSelect) {
        const lockedLayerIds = new Set(
          targetPage.layers.filter((l) => !l.visible || l.locked).map((l) => l.id)
        );
        let hitWeightStroke: StrokeObject | null = null;
        for (let i = targetPage.strokes.length - 1; i >= 0; i--) {
          const s = targetPage.strokes[i];
          if (lockedLayerIds.has(s.layerId)) continue;
          const isAttachedOrHookedWeight =
            s.shapeType === 'hooked-weight' ||
            s.shapeType === 'spring-pointer' ||
            s.shapeType === 'arrow' ||
            Boolean(s.arrowEnd) ||
            s.shapeType === 'spring' ||
            Boolean(s.attachedToSpringId) ||
            Boolean(s.attachedToWeightId) ||
            (targetPage.springSims || []).some((sm) => sm.massStrokeId === s.id) ||
            parentWeightIdsOnPage.has(s.id);
          if (!isAttachedOrHookedWeight) continue;
          if (isPointNearStroke(pt, s, 9, s.shapeType === 'hooked-weight')) {
            hitWeightStroke = s;
            break;
          }
        }
        if (hitWeightStroke) {
          clearActiveOverlay();
          pushUndoSnapshot(targetPage);
          if (hitWeightStroke.shapeType === 'spring') {
            setSelectedHookeSpringId(hitWeightStroke.id);
          }
          const wb = getStrokeBounds(hitWeightStroke);
          const wcx = (wb.minX + wb.maxX) / 2;
          const wcy = (wb.minY + wb.maxY) / 2;
          const nextIds = [hitWeightStroke.id];
          setSelectedStrokeIds(nextIds);
          setSelectedImageIds([]);
          setSelectedImageId(null);
          setActiveNodeStrokeId(hitWeightStroke.id);
          setShowToolSubBar(true);
          unhookingDragStrokeIdsRef.current = new Set();
          selectionTransformRef.current = {
            mode: 'move',
            startX: pt.x,
            startY: pt.y,
            centerX: wcx,
            centerY: wcy,
            anchorX: wcx,
            anchorY: wcy,
            initialDist: 1,
            initialAngle: 0,
            targetStrokeIds: nextIds,
          };
          isDraggingSelectionRef.current = { startX: pt.x, startY: pt.y };
          isDrawingRef.current = true;
          return;
        }
      }

      // Start Lasso trajectory so the Lasso ALWAYS follows the Apple Pencil 1:1 at 0ms (even over an unselected image or shape!).
      // If the user simply taps (< 16px path length), finalizeLassoSelection will select the tapped shape or image on pointerUp!
      e.preventDefault();
      if (!isAdditiveSelect && selectedReactionSimIdsRef?.current?.length) {
        selectedReactionSimIdsRef.current = [];
        setSelectedReactionSimIds?.([]);
      }
      lassoAdditiveRef.current = isAdditiveSelect;
      selectionTransformRef.current = null;
      isDraggingSelectionRef.current = null;
      lassoPolygonRef.current = [{ x: pt.x, y: pt.y }];
      isDrawingRef.current = true;

      // 0ms First-Contact Bright Green Dot/Ring on active overlay canvas so the pencil responds on the 1st touch!
      if (aCtx) {
        aCtx.save();
        aCtx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);
        aCtx.strokeStyle = '#22c55e';
        aCtx.fillStyle = '#ffffff';
        aCtx.lineWidth = 1.8;
        aCtx.beginPath();
        aCtx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2);
        aCtx.fill();
        aCtx.stroke();
        aCtx.restore();
      }
      return;
    }

    // 5. Eraser (0ms Direct Hardware Eraser — zero React re-renders during drag!)
    if (effectiveTool === 'eraser') {
      e.preventDefault();
      if (selectedStrokeIds.length > 0) setSelectedStrokeIds([]);
      if (activeNodeStrokeId) setActiveNodeStrokeId(null);
      if (selectedImageId) setSelectedImageId(null);
      isActivelyErasingRef.current = true;
      eraserDidModifyRef.current = false;
      eraserUndoRecordedRef.current = false;
      isDrawingRef.current = true;
      lastEraserPtRef.current = pt;
      drawEraserCursorOverlay(pt);
      eraseAtPoints([pt]);
      return;
    }

    // 6. Pen / Pencil / Highlighter / Shape / Laser -> Deselect any previous shape/image & Start 0ms Direct Ink!
    e.preventDefault();
    cancelEndpointSnapPulse();
    if (selectedStrokeIds.length > 0) setSelectedStrokeIds([]);
    if (activeNodeStrokeId) setActiveNodeStrokeId(null);
    if (selectedImageId) setSelectedImageId(null);
    let startPt = pt;
    let downSnapHit: { strokeId: string; endIdx: 0 | 1; x: number; y: number; dist: number } | null = null;
    if (effectiveTool === 'pen' || effectiveTool === 'pencil' || effectiveTool === 'shape') {
      const joinSnapHit = findNearestStrokeEndpoint(pt, targetPage.strokes, 12, true);
      if (joinSnapHit) {
        startPt = { ...pt, x: joinSnapHit.x, y: joinSnapHit.y };
      }
      downSnapHit = findNearestStrokeEndpoint(pt, targetPage.strokes, 14, false);
      endpointTapDownRef.current = {
        startTime: performance.now(),
        startX: pt.x,
        startY: pt.y,
        maxDist: 0,
        hit: downSnapHit
          ? {
              strokeId: downSnapHit.strokeId,
              endIdx: downSnapHit.endIdx,
              x: downSnapHit.x,
              y: downSnapHit.y,
            }
          : null,
      };
    } else {
      endpointTapDownRef.current = null;
    }
    isDrawingRef.current = true;
    snappedCurrentStrokeRef.current = null;
    currentStrokePtsRef.current = [startPt];
    holdAnchorPtRef.current = { x: startPt.x, y: startPt.y };
    lastHoldMoveTimeRef.current = performance.now();
    if (effectiveTool === 'laser') {
      if (laserPageIdRef.current !== targetPage.id) {
        laserStrokesRef.current = [];
        laserPageIdRef.current = targetPage.id;
      }
      cancelLaserTimers();
      renderLaserOverlay(1);
    } else if (['pen', 'pencil'].includes(effectiveTool)) {
      drawInitialDot(startPt);
    }
  };

  return handlePointerDown;
}
