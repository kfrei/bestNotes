import React from "react";
import { BezierPoint, StrokeObject, TextObject, ToolType, getPageLogicalHeight, getPageLogicalWidth } from "../../types/note";
import { computeFreehandKeyNodeIndices, computeImageSobelEdgeMap, distance } from "../../utils/geometryAndAlgorithms";
import { isLocalPointOnRotateArc, NE_CORNER_RESIZE_INNER_RADIUS } from "../hitTest/canvasHitTestHelpers";
import { findAngleVertexAtPoint, hitTestAngleArmHandle, isSameAngleEditor } from "../../utils/interactiveAngleTool";
import { getActiveCircuitSim, toggleSwitchStrokeGroup } from "../../simulations";
import { triggerHookeGraphDotPulse } from "../../simulations/modules/springs/renderSpringOverlay";
import { isHookeMultiSpringPage } from "../../features/livePdf/hookeLivePdfLock";
import { getNaturalOuterOrbitRadiusPx, normalizeCovalentAtomPositions } from "../../utils/periodicTableData";
import type { NotePage, Notebook } from "../../types/note";
import type { GravityGraphKey } from "../../simulations/modules/gravity/types";


import type { createCanvasPointerDownHandlerCtx } from "./handleCanvasPointerDown";

export function createPointerDownSelectionAndTools(ctx: createCanvasPointerDownHandlerCtx) {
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
    isPen: boolean,
    isAdditiveSelect: boolean,
    aCtx: CanvasRenderingContext2D | null
  ): boolean => {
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
                return true;
              }
              if (
                bp.inDx !== undefined &&
                bp.inDy !== undefined &&
                Math.hypot(pt.x - (bp.x + bp.inDx), pt.y - (bp.y + bp.inDy)) <= bezierGripHitRadius
              ) {
                pushUndoSnapshot(targetPage);
                setDraggingNodeIdx({ index: bezNode.nodeIdx, isControl: true, handleSide: 'in' });
                isDrawingRef.current = true;
                return true;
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
              return true;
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
              return true;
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
              return true;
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
            return true;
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
          return true;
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
          const hadNodeSel =
            Boolean(activeNodeStrokeId) || selectedStrokeIds.length > 0 || Boolean(selectedImageId);
          setActiveNodeStrokeId(null);
          setSelectedStrokeIds([]);
          setSelectedImageId(null);
          setDraggingNodeIdx(null);
          if (hadNodeSel) {
            setActiveTool('pen');
          }
        }
      }
      return true;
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
          return true;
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
              return true;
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
              return true;
            }
            if (Math.abs(localX - cntCx) <= cntPillW / 2 + 2.5) {
              handleAlignSelected('center-both');
              return true;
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
          // A. Check Top-Right Curved Rotation Arc Handle outside the NE corner (hw, -hh)
          //    (Strictly excludes distFromNE < NE_CORNER_RESIZE_INNER_RADIUS so the NE dot & immediate inward zone always Resize!)
          const isNearRotateArc = isLocalPointOnRotateArc(localX, localY, hw, hh, 12);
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
            return true;
          }

          // A2. NE Corner Resize Priority: clicking directly on the NE corner dot OR slightly inward near it
          //     triggers proportional NE corner resize instead of being swallowed by the inner move core or rotate arc.
          const distFromNE = Math.hypot(localX - hw, localY + hh);
          const neDirectResizeR = Math.min(
            NE_CORNER_RESIZE_INNER_RADIUS + 0.5,
            Math.max(8.5, Math.min(hw, hh) * 0.42)
          );
          if (distFromNE <= neDirectResizeR) {
            clearActiveOverlay();
            pushUndoSnapshot(targetPage);
            const trueHw = selBounds.hw;
            const trueHh = selBounds.hh;
            const oppWorldX = bcx + (-trueHw) * cosA - trueHh * sinA;
            const oppWorldY = bcy + (-trueHw) * sinA + trueHh * cosA;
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
              sideSignX: 1,
              sideSignY: -1,
            };
            isDrawingRef.current = true;
            return true;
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
              return true;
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
                return true;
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
                return true;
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
                return true;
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
            return true;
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
          return true;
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
      return true;
    }


    return false;
  };
}
