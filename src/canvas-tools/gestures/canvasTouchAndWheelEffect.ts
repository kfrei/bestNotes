import type React from "react";
import { ToolType } from "../../types/note";
import type { NotePage } from "../../types/note";

export interface runCanvasTouchAndWheelEffectCtx {
  activePage: NotePage;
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

export function runCanvasTouchAndWheelEffect(ctx: runCanvasTouchAndWheelEffectCtx): void | (() => void) {
  const {
    activeCanvasRef,
    activeCtxRef,
    activeNodeStrokeId,
    activePage,
    activePointerIdRef,
    activePointerTypeRef,
    activeTool,
    applyPaperTransformDirect,
    applyTextDragMove,
    cancelScrollMomentum,
    canvasRectRef,
    checkPullToAddPageHold,
    commitLiveEraserStateIfNeeded,
    currentStrokePtsRef,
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
    editingTextId,
    fingerEmptyTapTrackRef,
    handleRedo,
    handleUndo,
    holdTimerRef,
    isClientPointOnSelectableOrLasso,
    isDraggingSelectionRef,
    isDrawingRef,
    isMultiPageSpreadEnabledRef,
    lassoPolygonRef,
    lastFingerEmptyTapRef,
    lastNonEraserToolRef,
    lastPenActivityTimeRef,
    navigateAppHistory,
    outsidePanDragRef,
    panRef,
    paperTransformElRef,
    pencilOnlyMode,
    pinchStateRef,
    releaseActiveTextBox,
    selectedImageId,
    selectedImageIds,
    selectedLassoTextIds,
    selectedReactionSimIdRef,
    selectedReactionSimIdsRef,
    selectedSpringGraphKey,
    selectedGravityGraphKeys,
    selectedStrokeIds,
    selectedTextId,
    selectionTransformRef,
    setActiveNodeStrokeId,
    setActiveTool,
    setImageCropMode,
    setPan,
    setSelectedImageId,
    setSelectedImageIds,
    setSelectedLassoTextIds,
    setSelectedReactionSimId,
    setSelectedReactionSimIds,
    setSelectedSpringGraphKey,
    setSelectedGravityGraphKeys,
    setSelectedStrokeIds,
    setSqueezePalettePos,
    setZoom,
    showToast,
    snappedCurrentStrokeRef,
    startScrollMomentum,
    stopPullToAddPageHold,
    syncActivePageFromPanY,
    triggerPageControlsVisibility,
    updateActivePage,
    viewMode,
    workspaceRef,
    zoomRef,
    CANVAS_DPR
  } = ctx;

    const ws = workspaceRef.current;
    if (!ws || viewMode !== 'editor') return;

    const hasStylusTouch = (touches: TouchList): boolean => {
      for (let i = 0; i < touches.length; i++) {
        if ((touches[i] as any).touchType === 'stylus') return true;
      }
      return false;
    };

    const getDirectFingerTouches = (touches: TouchList): Touch[] => {
      const out: Touch[] = [];
      for (let i = 0; i < touches.length; i++) {
        const t = touches[i] as any;
        if (t.touchType === 'stylus') continue;
        out.push(touches[i]);
      }
      return out;
    };

    // Balanced iPadOS finger-speed curve:
    // - Slow/precision drag (<= 0.28 px/ms) -> exact 1:1 tracking
    // - Brisk swipe (> 0.28 px/ms) -> smooth boost up to 2.15x so multi-page scrolling feels brisk yet controlled
    const computeFingerSpeedGain = (speedPxPerMs: number): number => {
      if (speedPxPerMs <= 0.28) return 1.0;
      return 1.0 + Math.min(1.15, (speedPxPerMs - 0.28) * 0.72);
    };

    const initPinchFromTouches = (t1: Touch, t2: Touch, touchCount: number) => {
      outsidePanDragRef.current = null;
      fingerEmptyTapTrackRef.current = null;
      draggingTextRef.current = null;

      // Cancel any accidental 1-finger 'touch' dot or drag that started milliseconds before the 2nd finger landed
      if (holdTimerRef.current) {
        window.clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
      if (isDrawingRef.current && activePointerTypeRef.current !== 'pen') {
        commitLiveEraserStateIfNeeded();
        isDrawingRef.current = false;
        activePointerIdRef.current = null;
        activePointerTypeRef.current = null;
        currentStrokePtsRef.current = [];
        snappedCurrentStrokeRef.current = null;
        lassoPolygonRef.current = [];
        isDraggingSelectionRef.current = null;
        selectionTransformRef.current = null;
        const c = activeCanvasRef.current;
        const ctx = activeCtxRef.current;
        if (c && ctx) {
          ctx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);
          ctx.clearRect(0, 0, c.width / CANVAS_DPR, c.height / CANVAS_DPR);
        }
      }

      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      const midX = (t1.clientX + t2.clientX) / 2;
      const midY = (t1.clientY + t2.clientY) / 2;

      const paperRect = paperTransformElRef.current?.getBoundingClientRect();
      // Since paperTransformElRef uses transformOrigin: '50% 0', compute paperOffsetX relative to its horizontal center!
      const originScreenX = paperRect
        ? paperRect.left + paperRect.width / 2
        : (workspaceRef.current?.clientWidth || window.innerWidth) / 2;
      const originScreenY = paperRect ? paperRect.top : 0;
      const paperOffsetX = (midX - originScreenX) / zoomRef.current;
      const paperOffsetY = (midY - originScreenY) / zoomRef.current;
      const now = performance.now();

      pinchStateRef.current = {
        active: true,
        initialDist: Math.max(20, dist),
        lastDist: Math.max(20, dist),
        initialZoom: zoomRef.current,
        initialPanX: panRef.current.x,
        initialPanY: panRef.current.y,
        startMidX: midX,
        startMidY: midY,
        lastMidX: midX,
        lastMidY: midY,
        lastMoveTime: now,
        velocityY: 0,
        accumBoostY: 0,
        paperOffsetX,
        paperOffsetY,
        startTime: now,
        maxMoved: 0,
        touchCount: Math.max(pinchStateRef.current?.touchCount || 0, touchCount),
      };
    };

    let flowPinch: {
      scrollEl: HTMLElement;
      initialDist: number;
      initialZoom: number;
      startMidX: number;
      startMidY: number;
      contentX: number;
      contentY: number;
    } | null = null;
    let flowPinchRafId: number | null = null;

    const scheduleFlowZoomCommit = () => {
      if (flowPinchRafId !== null) return;
      flowPinchRafId = window.requestAnimationFrame(() => {
        flowPinchRafId = null;
        setZoom(zoomRef.current);
      });
    };

    const onTouchStart = (e: TouchEvent) => {
      cancelScrollMomentum();
      const targetEl =
        e.target instanceof Element ? e.target : (e.target as Node | null)?.parentElement || null;
      const flowScrollEl = targetEl?.closest('[data-flow-page-scroll="true"]') as HTMLElement | null;
      if (flowScrollEl) {
        const directFlowTouches = getDirectFingerTouches(e.touches);
        if (directFlowTouches.length >= 2) {
          if (e.cancelable) e.preventDefault();
          const t1 = directFlowTouches[0];
          const t2 = directFlowTouches[1];
          const rect = flowScrollEl.getBoundingClientRect();
          const midX = (t1.clientX + t2.clientX) / 2;
          const midY = (t1.clientY + t2.clientY) / 2;
          const curZ = Math.min(2.0, Math.max(0.5, Number.isFinite(zoomRef.current) ? zoomRef.current : 1));
          flowPinch = {
            scrollEl: flowScrollEl,
            initialDist: Math.max(20, Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY)),
            initialZoom: curZ,
            startMidX: midX,
            startMidY: midY,
            contentX: (flowScrollEl.scrollLeft + (midX - rect.left)) / curZ,
            contentY: (flowScrollEl.scrollTop + (midY - rect.top)) / curZ,
          };
        } else {
          flowPinch = null;
        }
        return;
      }

      // Only block touch gestures if the Apple Pencil is physically touching the glass right now
      if (hasStylusTouch(e.touches) || (isDrawingRef.current && activePointerTypeRef.current === 'pen')) {
        const isOnTextBoxHandleOrDrag = Boolean(
          targetEl?.closest('[data-text-resize], [data-text-drag]') &&
            !targetEl?.closest('button, input, select, a')
        );
        if (
          !(e.target instanceof HTMLCanvasElement) &&
          !targetEl?.closest('button, input, textarea, select, a, [data-ui-panel="true"], [data-text-box="true"]') &&
          (selectedTextId !== null || editingTextId !== null)
        ) {
          releaseActiveTextBox();
        }
        if ((e.target instanceof HTMLCanvasElement || isOnTextBoxHandleOrDrag) && e.cancelable) {
          e.preventDefault();
        }
        outsidePanDragRef.current = null;
        pinchStateRef.current = null;
        return;
      }

      const directTouches = getDirectFingerTouches(e.touches);

      // Case B (PRIORITY #1): 2+ fingers anywhere (even over an active text box!) -> Pinch-to-Zoom & 2-Finger Pan
      // Keeps selectedTextId & its dark floating toolbar active continuously, just like zooming on Mac Mini!
      if (directTouches.length >= 2) {
        if (e.cancelable) e.preventDefault();
        initPinchFromTouches(directTouches[0], directTouches[1], directTouches.length);
        return;
      }

      if (draggingTextRef.current) {
        if (
          (draggingTextRef.current.resizeHandle || draggingTextRef.current.startedOnDragBar) &&
          e.cancelable
        ) {
          e.preventDefault();
        }
        outsidePanDragRef.current = null;
        pinchStateRef.current = null;
        return;
      }

      if (
        targetEl &&
        targetEl.closest('button, input, textarea, select, a, [data-ui-panel="true"], [data-text-box="true"]')
      ) {
        if (
          targetEl.closest('[data-text-resize], [data-text-drag]') &&
          !targetEl.closest('button, input, select, a') &&
          e.cancelable
        ) {
          e.preventDefault();
        }
        outsidePanDragRef.current = null;
        return;
      }
      const isOutsideCanvas = !(e.target instanceof HTMLCanvasElement);

      // Case A: 1 finger touching OUTSIDE the paper canvas OR 1 finger on paper when Pencil-Only Mode is ON -> Scroll pages like Word!
      // IMPORTANT:
      // - Keep any selectedTextId (and its dark floating toolbar) active during finger scroll/zoom!
      // - Works even when Laser ('laser') is active so finger scrolling up/down is always smooth while Apple Pencil / Mouse draws the laser on the page!
      // - In Pencil-Only Mode, if the 1 finger touches an active Lasso selection box/handle or Text Box,
      //   do NOT scroll — let handlePointerDown / text box handlers drag, resize, or rotate it!
      if (
        directTouches.length === 1 &&
        (isOutsideCanvas || pencilOnlyMode || Boolean(ctx.isLivePdfMode))
      ) {
        const t = directTouches[0] as any;
        if (!isOutsideCanvas && ((t.radiusX && t.radiusX > 78) || (t.radiusY && t.radiusY > 78))) {
          return;
        }
        if (!isOutsideCanvas && isClientPointOnSelectableOrLasso(t.clientX, t.clientY, e.target)) {
          outsidePanDragRef.current = null;
          fingerEmptyTapTrackRef.current = null;
          return;
        }

        fingerEmptyTapTrackRef.current = {
          active: true,
          startX: t.clientX,
          startY: t.clientY,
          startTime: performance.now(),
          maxMoved: 0,
        };

        outsidePanDragRef.current = {
          active: true,
          startClientX: t.clientX,
          startClientY: t.clientY,
          lastClientX: t.clientX,
          lastClientY: t.clientY,
          lastMoveTime: performance.now(),
          velocityY: 0,
          initialPanX: panRef.current.x,
          initialPanY: panRef.current.y,
        };
        return;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      const targetEl =
        e.target instanceof Element ? e.target : (e.target as Node | null)?.parentElement || null;
      const flowScrollEl = targetEl?.closest('[data-flow-page-scroll="true"]') as HTMLElement | null;
      if (flowScrollEl) {
        const directFlowTouches = getDirectFingerTouches(e.touches);
        if (directFlowTouches.length >= 2) {
          if (e.cancelable) e.preventDefault();
          const t1 = directFlowTouches[0];
          const t2 = directFlowTouches[1];
          const rect = flowScrollEl.getBoundingClientRect();
          const midX = (t1.clientX + t2.clientX) / 2;
          const midY = (t1.clientY + t2.clientY) / 2;
          const currDist = Math.max(20, Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY));
          if (!flowPinch) {
            const curZ = Math.min(2.0, Math.max(0.5, Number.isFinite(zoomRef.current) ? zoomRef.current : 1));
            flowPinch = {
              scrollEl: flowScrollEl,
              initialDist: currDist,
              initialZoom: curZ,
              startMidX: midX,
              startMidY: midY,
              contentX: (flowScrollEl.scrollLeft + (midX - rect.left)) / curZ,
              contentY: (flowScrollEl.scrollTop + (midY - rect.top)) / curZ,
            };
          }
          const nextZoom = Math.min(
            2.0,
            Math.max(0.5, flowPinch.initialZoom * (currDist / flowPinch.initialDist))
          );
          zoomRef.current = nextZoom;
          scheduleFlowZoomCommit();
          const targetScrollLeft = Math.max(0, flowPinch.contentX * nextZoom - (midX - rect.left));
          const targetScrollTop = Math.max(0, flowPinch.contentY * nextZoom - (midY - rect.top));
          flowScrollEl.scrollLeft = targetScrollLeft;
          flowScrollEl.scrollTop = targetScrollTop;
        } else {
          flowPinch = null;
        }
        return;
      }
      if (hasStylusTouch(e.touches) || (isDrawingRef.current && activePointerTypeRef.current === 'pen')) {
        const isOnTextBoxNonButton =
          targetEl?.closest('[data-text-box="true"]') &&
          !targetEl?.closest('button, input, select, a');
        if (
          (e.target instanceof HTMLCanvasElement ||
            isOnTextBoxNonButton ||
            draggingTextRef.current) &&
          e.cancelable
        ) {
          e.preventDefault();
        }
        if (draggingTextRef.current && e.touches.length > 0) {
          applyTextDragMove(e.touches[0].clientX, e.touches[0].clientY);
        }
        outsidePanDragRef.current = null;
        pinchStateRef.current = null;
        return;
      }

      const directTouches = getDirectFingerTouches(e.touches);

      // Case B (PRIORITY #1): 2-finger pinch & pan across Word-style pages (120Hz zero-drift closed-form GPU transform)
      if (directTouches.length >= 2) {
        if (e.cancelable) e.preventDefault();
        if (!pinchStateRef.current?.active) {
          initPinchFromTouches(directTouches[0], directTouches[1], directTouches.length);
        }
        const st = pinchStateRef.current;
        if (!st) return;
        draggingTextRef.current = null;
        outsidePanDragRef.current = null;
        st.touchCount = Math.max(st.touchCount, directTouches.length);

        const t1 = directTouches[0];
        const t2 = directTouches[1];
        const currDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
        const currMidX = (t1.clientX + t2.clientX) / 2;
        const currMidY = (t1.clientY + t2.clientY) / 2;

        const moved =
          Math.hypot(currMidX - st.startMidX, currMidY - st.startMidY) +
          Math.abs(currDist - st.initialDist);
        if (moved > st.maxMoved) st.maxMoved = moved;

        const now = performance.now();
        const rawDt = now - st.lastMoveTime;
        const stepMidX = currMidX - st.lastMidX;
        const stepMidY = currMidY - st.lastMidY;
        const isPureTwoFingerVertPan =
          Math.abs(currDist - st.initialDist) < 22 && Math.abs(stepMidY) >= Math.abs(stepMidX);
        if (rawDt >= 2) {
          const dt = Math.min(60, rawDt);
          const instVy = stepMidY / dt;
          const panGain = isPureTwoFingerVertPan ? computeFingerSpeedGain(Math.abs(instVy)) : 1.0;
          const boostedVy = instVy * panGain;
          if (Math.abs(stepMidY) < 1.5 && rawDt < 18 && Math.abs(st.velocityY) > 0.35) {
            st.velocityY *= 0.88;
          } else {
            st.velocityY = st.velocityY * 0.45 + boostedVy * 0.55;
          }
          st.accumBoostY += stepMidY * (panGain - 1.0);
          st.lastMoveTime = now;
        }
        st.lastDist = currDist;
        st.lastMidX = currMidX;
        st.lastMidY = currMidY;

        const minZ = isMultiPageSpreadEnabledRef.current ? 0.15 : 0.2;
        const newZoom = Math.min(10, Math.max(minZ, st.initialZoom * (currDist / st.initialDist)));
        const nextPanX =
          st.initialPanX + (currMidX - st.startMidX) - st.paperOffsetX * (newZoom - st.initialZoom);
        const nextPanY =
          st.initialPanY +
          (currMidY - st.startMidY) +
          st.accumBoostY -
          st.paperOffsetY * (newZoom - st.initialZoom);

        if (Math.abs(newZoom - st.initialZoom) < 0.04) {
          const handledBottomPull = checkPullToAddPageHold({
            mode: 'absolute',
            rawNextPanY: nextPanY,
            zoom: newZoom,
            panX: nextPanX,
          });
          if (!handledBottomPull) {
            applyPaperTransformDirect(newZoom, nextPanX, nextPanY, false);
          }
        } else {
          stopPullToAddPageHold(false);
          applyPaperTransformDirect(newZoom, nextPanX, nextPanY, false);
        }
        return;
      }

      // If 1-finger drag-and-drop (or resize/rotate) of a Lasso-selected shape/image, Node handle, or Text Box is active, prevent page scroll!
      if (
        (isDrawingRef.current &&
          (selectionTransformRef.current ||
            isDraggingSelectionRef.current ||
            draggingNodeIdx !== null ||
            draggingProposalCornerRef.current !== null ||
            draggingForceHandleRef.current !== null ||
            draggingAtomHandleRef.current !== null ||
            draggingSpringAmpHandleRef.current !== null ||
            draggingSpringGraphResizeRef.current !== null ||
            draggingSpringGraphRef.current !== null ||
            draggingSpringMassRef.current !== null ||
            draggingGravityGraphResizeRef?.current !== null ||
            draggingGravityGraphRef?.current !== null)) ||
        draggingTextRef.current
      ) {
        if (e.cancelable) e.preventDefault();
        if (draggingTextRef.current && e.touches.length > 0) {
          applyTextDragMove(e.touches[0].clientX, e.touches[0].clientY);
        }
        outsidePanDragRef.current = null;
        return;
      }

      // Case A: 1-finger velocity-sensitive scroll through Word-style pages
      if (directTouches.length === 1) {
        const t = directTouches[0];
        if (fingerEmptyTapTrackRef.current?.active) {
          const movedDist = Math.hypot(
            t.clientX - fingerEmptyTapTrackRef.current.startX,
            t.clientY - fingerEmptyTapTrackRef.current.startY
          );
          if (movedDist > fingerEmptyTapTrackRef.current.maxMoved) {
            fingerEmptyTapTrackRef.current.maxMoved = movedDist;
          }
          if (movedDist > 26) {
            fingerEmptyTapTrackRef.current.active = false;
          }
        }
        if (outsidePanDragRef.current?.active) {
          if (e.cancelable) e.preventDefault();
          const drag = outsidePanDragRef.current;
          const now = performance.now();
          const rawDt = now - drag.lastMoveTime;
          const stepDx = t.clientX - drag.lastClientX;
          const stepDy = t.clientY - drag.lastClientY;
          let gain = 1.0;
          if (rawDt >= 2) {
            const dt = Math.min(60, rawDt);
            const instVy = stepDy / dt;
            gain = computeFingerSpeedGain(Math.abs(instVy));
            const boostedVy = instVy * gain;
            // Protect flick momentum from 120Hz finger lift-off micro-jitter (|stepDy| < 1.5px in < 18ms)
            if (Math.abs(stepDy) < 1.5 && rawDt < 18 && Math.abs(drag.velocityY) > 0.35) {
              drag.velocityY *= 0.88;
            } else {
              drag.velocityY = drag.velocityY * 0.45 + boostedVy * 0.55;
            }
            drag.lastMoveTime = now;
          } else {
            gain = computeFingerSpeedGain(Math.abs(drag.velocityY));
          }
          drag.lastClientX = t.clientX;
          drag.lastClientY = t.clientY;

          const nextPanX = panRef.current.x + stepDx;
          const nextPanY = panRef.current.y + stepDy * gain;
          const handledBottomPull = ctx.isLivePdfMode
            ? false
            : checkPullToAddPageHold({
                mode: 'delta',
                rawNextPanY: nextPanY,
                deltaY: stepDy,
                zoom: zoomRef.current,
                panX: nextPanX,
              });
          if (!handledBottomPull) {
            applyPaperTransformDirect(zoomRef.current, nextPanX, nextPanY, false);
          }
          return;
        }
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      const targetEl =
        e.target instanceof Element ? e.target : (e.target as Node | null)?.parentElement || null;
      if (targetEl?.closest('[data-flow-page-scroll="true"]') || flowPinch) {
        const remainingDirect = getDirectFingerTouches(e.touches);
        if (remainingDirect.length < 2 && flowPinch) {
          flowPinch = null;
          if (flowPinchRafId !== null) {
            window.cancelAnimationFrame(flowPinchRafId);
            flowPinchRafId = null;
          }
          setZoom(zoomRef.current);
        }
        if (targetEl?.closest('[data-flow-page-scroll="true"]')) {
          return;
        }
      }
      const changedDirectTouches = getDirectFingerTouches(e.changedTouches);
      if (changedDirectTouches.length === 0) {
        return;
      }

      const directTouches = getDirectFingerTouches(e.touches);
      let hadBottomOverscroll = false;
      if (directTouches.length === 0) {
        hadBottomOverscroll = ctx.isLivePdfMode ? false : Boolean(stopPullToAddPageHold(true));
        if (fingerEmptyTapTrackRef.current) {
          const mod = fingerEmptyTapTrackRef.current;
          fingerEmptyTapTrackRef.current = null;
          const nowTap = performance.now();
          if (
            e.type === 'touchend' &&
            mod.active &&
            mod.maxMoved <= 22 &&
            nowTap - mod.startTime <= 420
          ) {
            const hasAnySelectedObj =
              selectedStrokeIds.length > 0 ||
              selectedImageIds.length > 0 ||
              Boolean(selectedImageId) ||
              Boolean(activeNodeStrokeId) ||
              selectedLassoTextIds.length > 0 ||
              Boolean(selectedTextId) ||
              Boolean(editingTextId) ||
              Boolean(selectedSpringGraphKey) ||
              (selectedGravityGraphKeys?.length || 0) > 0 ||
              Boolean(selectedReactionSimIdRef.current) ||
              (selectedReactionSimIdsRef?.current?.length || 0) > 0 ||
              (activePage.atomSims || []).some((s) => Boolean(s.selectedAtomId));
            if (hasAnySelectedObj) {
              if (selectedTextId || editingTextId) {
                releaseActiveTextBox();
              }
              if (selectedStrokeIds.length > 0) setSelectedStrokeIds([]);
              if (selectedImageIds.length > 0) setSelectedImageIds([]);
              if (selectedImageId) setSelectedImageId(null);
              if (activeNodeStrokeId) setActiveNodeStrokeId(null);
              if (selectedLassoTextIds.length > 0) setSelectedLassoTextIds([]);
              if (selectedSpringGraphKey) setSelectedSpringGraphKey(null);
              if (selectedGravityGraphKeys?.length) setSelectedGravityGraphKeys?.([]);
              if (selectedReactionSimIdRef.current) {
                selectedReactionSimIdRef.current = null;
                setSelectedReactionSimId(null);
              }
              if (selectedReactionSimIdsRef?.current?.length) {
                selectedReactionSimIdsRef.current = [];
                setSelectedReactionSimIds?.([]);
              }
              setImageCropMode('none');
              if ((activePage.atomSims || []).some((s) => Boolean(s.selectedAtomId))) {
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
              lastFingerEmptyTapRef.current = null;
            } else if (!ctx.isLivePdfMode && pencilOnlyMode && nowTap - mod.startTime <= 320) {
              const prevFingerTap = lastFingerEmptyTapRef.current;
              if (
                prevFingerTap &&
                nowTap - prevFingerTap.time >= 45 &&
                nowTap - prevFingerTap.time <= 360 &&
                Math.hypot(mod.startX - prevFingerTap.clientX, mod.startY - prevFingerTap.clientY) <= 36
              ) {
                lastFingerEmptyTapRef.current = null;
                const nextTool: ToolType =
                  activeTool === 'eraser' ? lastNonEraserToolRef.current || 'pen' : 'eraser';
                if (activeTool !== 'eraser') {
                  lastNonEraserToolRef.current = activeTool;
                }
                setActiveTool(nextTool);
                const canvas = activeCanvasRef.current;
                if (canvas) {
                  const rect = canvas.getBoundingClientRect();
                  if (rect.width > 0 && rect.height > 0) {
                    const logicalW = canvas.width / CANVAS_DPR;
                    const logicalH = canvas.height / CANVAS_DPR;
                    const px = Math.max(
                      150,
                      Math.min(logicalW - 150, (mod.startX - rect.left) * (logicalW / rect.width))
                    );
                    const py = Math.max(
                      70,
                      Math.min(logicalH - 70, (mod.startY - rect.top) * (logicalH / rect.height))
                    );
                    setSqueezePalettePos({ x: px, y: py });
                  }
                }
                showToast(
                  nextTool === 'eraser'
                    ? '🧹 Διπλό Tap: Εναλλαγή σε Σβήστρα (+ Παλέτα)!'
                    : '✏️ Διπλό Tap: Εναλλαγή σε Πένα (+ Παλέτα)!'
                );
              } else {
                lastFingerEmptyTapRef.current = {
                  time: nowTap,
                  clientX: mod.startX,
                  clientY: mod.startY,
                };
              }
            }
          }
        }
      }
      if (outsidePanDragRef.current?.active && directTouches.length === 0) {
        const drag = outsidePanDragRef.current;
        outsidePanDragRef.current = null;
        triggerPageControlsVisibility();
        if (
          !hadBottomOverscroll &&
          performance.now() - drag.lastMoveTime < 120 &&
          Math.abs(drag.velocityY) > 0.14
        ) {
          startScrollMomentum(drag.velocityY);
        } else if (!hadBottomOverscroll) {
          setPan({ ...panRef.current });
          syncActivePageFromPanY(panRef.current.y);
        }
        return;
      }
      if (!pinchStateRef.current?.active) return;
      if (directTouches.length === 0) {
        const st = pinchStateRef.current;
        const elapsed = performance.now() - st.startTime;
        pinchStateRef.current = null;
        canvasRectRef.current = null;

        const totalDx = st.lastMidX - st.startMidX;
        const totalDy = st.lastMidY - st.startMidY;
        const distChange = Math.abs(st.lastDist - st.initialDist);

        // 1) 2-Finger Horizontal Swipe Left/Right (when not pinching/zooming & at normal <=112% zoom) -> Back / Forward Navigation!
        if (
          !ctx.isLivePdfMode &&
          st.touchCount === 2 &&
          elapsed >= 50 &&
          elapsed <= 520 &&
          distChange < 42 &&
          st.initialZoom <= 1.12 &&
          Math.abs(totalDx) >= 90 &&
          Math.abs(totalDx) > Math.abs(totalDy) * 2.1
        ) {
          applyPaperTransformDirect(st.initialZoom, st.initialPanX, st.initialPanY, true);
          if (totalDx > 0) {
            navigateAppHistory('back');
          } else {
            navigateAppHistory('forward');
          }
          return;
        }

        // 2) Goodnotes 6 Gesture: Quick 2-finger tap = Undo, Quick 3-finger tap = Redo
        if (
          !ctx.isLivePdfMode &&
          elapsed < 260 &&
          st.maxMoved < 14 &&
          performance.now() - lastPenActivityTimeRef.current > 400
        ) {
          if (st.touchCount === 2) {
            handleUndo();
            showToast('↩️ 2-Finger Tap: Αναίρεση (Undo)');
          } else if (st.touchCount >= 3) {
            handleRedo();
            showToast('↪️ 3-Finger Tap: Επανάληψη (Redo)');
          }
        } else {
          triggerPageControlsVisibility();
          setZoom(zoomRef.current);
          if (
            !hadBottomOverscroll &&
            performance.now() - st.lastMoveTime < 120 &&
            Math.abs(st.velocityY) > 0.14 &&
            Math.abs(zoomRef.current - st.initialZoom) < 0.08
          ) {
            startScrollMomentum(st.velocityY);
          } else if (!hadBottomOverscroll) {
            setPan({ ...panRef.current });
            syncActivePageFromPanY(panRef.current.y);
          }
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      const targetEl = e.target as HTMLElement | null;
      if (targetEl && (targetEl.closest('[data-popover-panel]') || targetEl.closest('[data-ui-panel="true"]'))) {
        return;
      }
      if (targetEl?.closest('[data-flow-page-scroll="true"]')) {
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          const factor = Math.exp(-e.deltaY * 0.0035);
          const nextZoom = Math.min(2.0, Math.max(0.5, zoomRef.current * factor));
          zoomRef.current = nextZoom;
          setZoom(nextZoom);
        }
        return;
      }
      e.preventDefault();
      if (e.ctrlKey || e.metaKey || e.altKey) {
        const paperRect = paperTransformElRef.current?.getBoundingClientRect();
        const oldZoom = zoomRef.current;
        const factor = Math.exp(-e.deltaY * 0.0045);
        const minZ = isMultiPageSpreadEnabledRef.current ? 0.15 : 0.2;
        const newZoom = Math.min(10, Math.max(minZ, oldZoom * factor));
        const originScreenX = paperRect
          ? paperRect.left + paperRect.width / 2
          : (workspaceRef.current?.clientWidth || window.innerWidth) / 2;
        const originScreenY = paperRect ? paperRect.top : 0;
        const offsetX = (e.clientX - originScreenX) / oldZoom;
        const offsetY = (e.clientY - originScreenY) / oldZoom;
        const newPanX = panRef.current.x - offsetX * (newZoom - oldZoom);
        const newPanY = panRef.current.y - offsetY * (newZoom - oldZoom);
        applyPaperTransformDirect(newZoom, newPanX, newPanY, true);
      } else {
        // Mac Trackpad 2-Finger Horizontal Swipe Left/Right (when at normal <=112% zoom) -> Back / Forward Navigation!
        if (
          !ctx.isLivePdfMode &&
          zoomRef.current <= 1.12 &&
          Math.abs(e.deltaX) >= 42 &&
          Math.abs(e.deltaX) > Math.abs(e.deltaY) * 2.2
        ) {
          if (e.deltaX < 0) {
            navigateAppHistory('back');
          } else {
            navigateAppHistory('forward');
          }
          return;
        }
        const nextPanY = panRef.current.y - e.deltaY;
        applyPaperTransformDirect(zoomRef.current, panRef.current.x - e.deltaX, nextPanY, false);
      }
    };

    ws.addEventListener('touchstart', onTouchStart, { passive: false });
    ws.addEventListener('touchmove', onTouchMove, { passive: false });
    ws.addEventListener('touchend', onTouchEnd, { passive: false });
    ws.addEventListener('touchcancel', onTouchEnd, { passive: false });
    ws.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      if (flowPinchRafId !== null) {
        window.cancelAnimationFrame(flowPinchRafId);
        flowPinchRafId = null;
      }
      stopPullToAddPageHold(false);
      ws.removeEventListener('touchstart', onTouchStart);
      ws.removeEventListener('touchmove', onTouchMove);
      ws.removeEventListener('touchend', onTouchEnd);
      ws.removeEventListener('touchcancel', onTouchEnd);
      ws.removeEventListener('wheel', onWheel);
    };
  
}
