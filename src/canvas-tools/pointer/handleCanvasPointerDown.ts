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
import { findGravityMagneticAnchor } from "../../simulations/modules/gravity/gravityMagneticSnap";

import { createPointerDownSimulations } from "./pointerDownSimulations";
import { createPointerDownSelectionAndTools } from "./pointerDownSelectionAndTools";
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
    isAdminViewerMode,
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

  // Pre-bound 0-allocation sub-handlers
  const handleSimDown = createPointerDownSimulations(ctx);
  const handleSelectionAndToolsDown = createPointerDownSelectionAndTools(ctx);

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

      // When Pencil-Only Mode is ON (or in Live PDF Student View / Read-Only Admin Viewer), 1 finger on a simulation/selectable object interacts with it;
      // 1 finger on empty paper scrolls the page smoothly!
      if (pencilOnlyMode || isLivePdfMode || isAdminViewerMode) {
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
    if (handleSimDown(e, pt, targetPage, pageIdx, effectiveTool, isPen)) return;

    // Strictly Read-Only Admin Viewer Mode: all simulation interactions above are allowed,
    // while canvas drawing, erasing, lasso editing, shapes, and text mutations are blocked.
    if (isAdminViewerMode) {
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

    if (handleSelectionAndToolsDown(e, pt, targetPage, pageIdx, effectiveTool, isPen, isAdditiveSelect, aCtx)) return;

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
      // Mechanics ("Μηχανική") magnetic snap for ropes, support rods & springs to pulley center/rim and body edge centers
      const isGravitySimActive = Boolean(showSimulationPanel && simActiveCategory === 'gravity');
      const isGravitySnapTool =
        effectiveTool === 'pen' ||
        effectiveTool === 'pencil' ||
        (effectiveTool === 'shape' &&
          (shapePreset === 'line' ||
            shapePreset === 'spring' ||
            shapePreset === 'arrow' ||
            shapePreset === 'auto'));
      if (isGravitySimActive && isGravitySnapTool) {
        const gravHit = findGravityMagneticAnchor(pt, targetPage.strokes, null, 15);
        if (gravHit && (!joinSnapHit || gravHit.dist < joinSnapHit.dist)) {
          startPt = { ...pt, x: gravHit.x, y: gravHit.y };
        }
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
