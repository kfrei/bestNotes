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


import type { createCanvasPointerDownHandlerCtx } from "./handleCanvasPointerDown";

export function createPointerDownSimulations(ctx: createCanvasPointerDownHandlerCtx) {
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


  return (
    e: React.PointerEvent<HTMLCanvasElement>,
    pt: BezierPoint,
    targetPage: NotePage,
    pageIdx: number,
    effectiveTool: ToolType,
    isPen: boolean
  ): boolean => {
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
              return true;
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
          return true;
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
        return true;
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
        return true;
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
          return true;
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
          return true;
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
            return true;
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
          return true;
        }

        if (hadOpenCalc) {
          e.preventDefault();
          isDrawingRef.current = false;
          activePointerIdRef.current = null;
          activePointerTypeRef.current = null;
          return true;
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
          return true;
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
            return true;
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
              return true;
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
          return true;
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
          return true;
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
          return true;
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
          return true;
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
          return true;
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
          return true;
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
          return true;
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
          return true;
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
        return true;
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
            return true;
          }
          lastAngleTapRef.current = { time: now, x: pt.x, y: pt.y, pageId: targetPage.id };
        }
        return true;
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
          return true;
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
        return true;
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
        return true;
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
        return true;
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
        return true;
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
            return true;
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
          return true;
        }
      }

      // In Live PDF Hooke's Law mode, students CANNOT move/resize/close the table, diagram, or amplitude handles —
      // only table row clicks (0B), "✓ Γραμμή" toggle (0C), weight hanging/unhooking, ruler, and Reset are allowed!
      if (!(isLivePdfMode && isHookeMultiSpringPage(targetPage))) {
      // 1) Check Blue Square Amplitude Handles (□) — works in Sim panel, Live PDF, or any non-pen tool when guides are visible
      if (isSpringPanelOrLivePdf || !isPenLikeTool) {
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
          wakeSimCanvas?.();
          activePointerIdRef.current = e.pointerId;
          activePointerTypeRef.current = e.pointerType;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
          isDrawingRef.current = true;
          return true;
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
          return true;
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
          return true;
        }
        // When writing with pen/highlighter, hit either the left 56px vertical axis OR the horizontal axis band
        // (and only if Spring Sim panel is active) so writing annotations inside a diagram is never blocked.
        // With Lasso/Hand/other tools, the full diagram is draggable!
        const inFullGraphBox =
          pt.x >= gb.x &&
          pt.x <= gb.x + gb.width &&
          pt.y >= gb.y &&
          pt.y <= gb.y + gb.height;
        const hitSpringVertAxis = pt.x <= gb.x + Math.min(56, gb.width);
        const horizAxisRefY =
          gb.key === 'ku' || gb.key === 'hooke'
            ? gb.y + gb.height - 20
            : gb.origY ?? gb.y + gb.height / 2;
        const hitSpringHorizAxis = Math.abs(pt.y - horizAxisRefY) <= 20;
        const canDragSpringGraph =
          inFullGraphBox &&
          (!isPenLikeTool ||
            (isSpringPanelOrLivePdf && (hitSpringVertAxis || hitSpringHorizAxis)));
        if (canDragSpringGraph) {
          if (
            gb.key === 'hooke' &&
            activeTool !== 'lasso' &&
            !(isSpringPanelOrLivePdf && (hitSpringVertAxis || hitSpringHorizAxis))
          ) {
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
          return true;
        }
      }

      // 3) Interactive Position Pointer Arrow on the Left Grey Scale (posPointerPt / posScaleBox) OR Direct Pulling of the Mass Block
      const activeSpringForDrag = getActiveSpringSim(activePage);
      const canInteractOscGuides =
        isSpringPanelOrLivePdf ||
        (!isPenLikeTool && Boolean(activeSpringForDrag?.showAmplitudeLines));
      const hitPosScale =
        canInteractOscGuides && (
        (spHit.posPointerPt &&
          Math.hypot(pt.x - spHit.posPointerPt.x, pt.y - spHit.posPointerPt.y) <= 26) ||
        (spHit.posScaleBox &&
          pt.x >= spHit.posScaleBox.minX - 6 &&
          pt.x <= spHit.posScaleBox.maxX + 6 &&
          pt.y >= spHit.posScaleBox.minY - 6 &&
          pt.y <= spHit.posScaleBox.maxY + 6));
      const hitMassBlock =
        canInteractOscGuides &&
        (isSpringSimulating ||
          isLivePdfMode ||
          (activeTool !== 'lasso' &&
            Boolean(activeSpringForDrag?.showAmplitudeLines))) &&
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
        const curSpring = activeSpringForDrag;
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
        wakeSimCanvas?.();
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
        return true;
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
            return true;
          }
        }
      }

      for (let gIdx = grHit.graphBoxes.length - 1; gIdx >= 0; gIdx--) {
        const gb = grHit.graphBoxes[gIdx];
        const inGravBox =
          pt.x >= gb.x &&
          pt.x <= gb.x + gb.width &&
          pt.y >= gb.y &&
          pt.y <= gb.y + gb.height;
        const hitGravVertAxis = pt.x <= gb.x + Math.min(56, gb.width);
        const gravHorizY =
          gb.key === 'ku' ? gb.y + gb.height - 20 : gb.origY ?? gb.y + gb.height / 2;
        const hitGravHorizAxis = Math.abs(pt.y - gravHorizY) <= 20;
        if (
          inGravBox &&
          (!isPenLikeTool || (isGravityPanelActive && (hitGravVertAxis || hitGravHorizAxis)))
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
          return true;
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
          return true;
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
        return true;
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
        return true;
      }
      return true;
    }


    return false;
  };
}
