import type React from "react";
import { loadFirebase } from "../../services/firebaseLazy";
import { ACTIVE_NOTEBOOK_STORAGE_KEY, AUTH_FLAG_STORAGE_KEY, DEFAULT_SHOWCASE_FOLDER_COLOR, DEFAULT_SHOWCASE_FOLDER_ICON, DEFAULT_SHOWCASE_FOLDER_NAME, UI_SESSION_STORAGE_KEY, buildShowcaseCloneFromNotebook, cleanNotebookForStorage, findInitialShowcaseSeedMatches, hasNotebookCloudDirtyPages, isShowcaseNotebook, saveLibraryShelfCache, saveNotebooksToLocalAndIdb, saveShowcaseMetaToFirestore, saveShowcaseNotebookToFirestoreChunked, serializeNotebookForFirestore } from "../../services/storage";
import { normalizeGreekSearchText } from "../../utils/search/greekSmartNotebookSearch";
import { ACIDS_NOTEBOOK_ID, BASES_NOTEBOOK_ID, CELL_BIOLOGY_NOTEBOOK_ID, CONDUCTORS_CURRENT_NOTEBOOK_ID, DAVINCI_NOTEBOOK_ID, EINSTEIN_NOTEBOOK_ID, ELECTRICAL_RESISTANCE_NOTEBOOK_ID, ELECTRIC_CIRCUIT_NOTEBOOK_ID, PHOTOSYNTHESIS_NOTEBOOK_ID, VOLCANO_NOTEBOOK_ID, WATER_CHEMISTRY_NOTEBOOK_ID, WATER_PHASES_NOTEBOOK_ID, WATER_PHASE_CHANGES_NOTEBOOK_ID, WEIGHT_NOTEBOOK_ID } from "../../data/seedIds";
import { NotePage, Notebook, TextObject, getPageLogicalHeight, getPageLogicalWidth } from "../../types/note";
import { loadGravityEngine } from "../../simulations/modules/gravity/lazyGravityEngine";
import { trackFeatureUse } from "../../utils/featureUsageTracker";
import type { StrokeObject } from "../../types/note";


export function runAppEffect_15(fnCtx: Record<string, any> & {

}): void | (() => void) {
  const {
    folderPickerNbId,
    libraryTagEditorNbId,
    openLassoOcrMenu,
    setActiveAngleEditor,
    setFolderPickerNbId,
    setLibraryTagEditorNbId,
    setOpenLassoOcrMenu,
    setShareMenuTarget,
    setShowColorPopover,
    setShowFillTransPopover,
    setShowMathModal,
    setShowPixelSizeDropdown,
    setShowSettingsModal,
    setShowShapeLibraryPanel,
    setShowTagsPopover,
    setShowThumbnailsModal,
    setShowUserDropdown,
    setShowWidthPopover,
    shareMenuTarget,
    showColorPopover,
    showFillTransPopover,
    showMathModal,
    showPixelSizeDropdown,
    showSettingsModal,
    showShapeLibraryPanel,
    showTagsPopover,
    showThumbnailsModal,
    showUserDropdown,
    showWidthPopover
  } = fnCtx;

    if (
      !showWidthPopover &&
      !showColorPopover &&
      !showFillTransPopover &&
      !showShapeLibraryPanel &&
      !showThumbnailsModal &&
      !showMathModal &&
      !showSettingsModal &&
      !showUserDropdown &&
      !showTagsPopover &&
      !openLassoOcrMenu &&
      !showPixelSizeDropdown &&
      !libraryTagEditorNbId &&
      !folderPickerNbId &&
      !shareMenuTarget
    ) {
      return;
    }

    const handleOutsidePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      // If click/tap is inside any open popover or modal panel, keep it open
      if (target.closest('[data-popover-panel]')) {
        return;
      }

      // If click/tap is on one of the popover trigger buttons, close the OTHER popovers and let the button's onClick toggle its own popover
      const triggerEl = target.closest('[data-popover-trigger]') as HTMLElement | null;
      if (triggerEl) {
        const triggerType = triggerEl.getAttribute('data-popover-trigger');
        if (triggerType !== 'width') setShowWidthPopover(false);
        if (triggerType !== 'color') setShowColorPopover(false);
        if (triggerType !== 'fill-trans') setShowFillTransPopover(false);
        if (triggerType !== 'library') setShowShapeLibraryPanel(false);
        if (triggerType !== 'thumbnails') setShowThumbnailsModal(false);
        if (triggerType !== 'math') setShowMathModal(false);
        if (triggerType !== 'settings') setShowSettingsModal(false);
        if (triggerType !== 'user') setShowUserDropdown(false);
        if (triggerType !== 'tags') setShowTagsPopover(false);
        if (triggerType !== 'lasso-ocr') setOpenLassoOcrMenu(null);
        if (triggerType !== 'pixel-size') setShowPixelSizeDropdown(false);
        if (triggerType !== 'lib-tags') setLibraryTagEditorNbId(null);
        if (triggerType !== 'lib-folder') setFolderPickerNbId(null);
        if (triggerType !== 'share-menu') setShareMenuTarget(null);
        return;
      }

      // Clicked anywhere outside -> close all open popovers/modals while preserving the last selected option
      setShowWidthPopover(false);
      setShowColorPopover(false);
      setShowFillTransPopover(false);
      setShowShapeLibraryPanel(false);
      setShowThumbnailsModal(false);
      setShowMathModal(false);
      setShowSettingsModal(false);
      setShowUserDropdown(false);
      setShowTagsPopover(false);
      setOpenLassoOcrMenu(null);
      setShowPixelSizeDropdown(false);
      setLibraryTagEditorNbId(null);
      setFolderPickerNbId(null);
      setShareMenuTarget(null);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowWidthPopover(false);
        setShowColorPopover(false);
        setShowFillTransPopover(false);
        setShowShapeLibraryPanel(false);
        setShowThumbnailsModal(false);
        setShowMathModal(false);
        setShowSettingsModal(false);
        setShowUserDropdown(false);
        setShowTagsPopover(false);
        setOpenLassoOcrMenu(null);
        setShowPixelSizeDropdown(false);
        setLibraryTagEditorNbId(null);
        setFolderPickerNbId(null);
        setShareMenuTarget(null);
        setActiveAngleEditor(null);
      }
    };

    window.addEventListener('pointerdown', handleOutsidePointerDown, true);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handleOutsidePointerDown, true);
      window.removeEventListener('keydown', handleKeyDown);
    };
  
}


export function runAppEffect_16(fnCtx: Record<string, any> & {

}): void | (() => void) {
  const {
    panRef,
    paperTransformElRef,
    setZoom,
    workspaceRef,
    zoomRef
  } = fnCtx;

    const preventNativeBrowserZoom = (e: Event) => {
      e.preventDefault();
    };

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) {
        const target = e.target as HTMLElement | null;
        if (workspaceRef.current && target && workspaceRef.current.contains(target)) {
          // Handled by workspaceRef's onWheel listener with exact focal-point math
          return;
        }
        e.preventDefault();
        const nextZoom = Math.min(10, Math.max(0.15, zoomRef.current - e.deltaY * 0.008));
        zoomRef.current = nextZoom;
        if (paperTransformElRef.current) {
          paperTransformElRef.current.style.transform = `translate3d(${panRef.current.x}px, ${panRef.current.y}px, 0) scale(${nextZoom})`;
        }
        setZoom(nextZoom);
      }
    };

    const handleNavTouchMove = (e: TouchEvent) => {
      const target = e.target as HTMLElement | null;
      if (e.touches.length > 1 && target?.closest('[data-sticky-app-nav="true"], [data-contextual-subbar="true"]')) {
        if (e.cancelable) e.preventDefault();
      }
    };

    const lockWindowScroll = () => {
      if (window.scrollX !== 0 || window.scrollY !== 0) {
        window.scrollTo(0, 0);
      }
      if (document.documentElement.scrollTop !== 0) {
        document.documentElement.scrollTop = 0;
      }
      if (document.body.scrollTop !== 0) {
        document.body.scrollTop = 0;
      }
    };

    window.addEventListener('gesturestart', preventNativeBrowserZoom, { passive: false });
    window.addEventListener('gesturechange', preventNativeBrowserZoom, { passive: false });
    window.addEventListener('gestureend', preventNativeBrowserZoom, { passive: false });
    window.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('touchmove', handleNavTouchMove, { passive: false });
    window.addEventListener('scroll', lockWindowScroll, { passive: true });
    window.visualViewport?.addEventListener('scroll', lockWindowScroll);
    window.visualViewport?.addEventListener('resize', lockWindowScroll);

    return () => {
      window.removeEventListener('gesturestart', preventNativeBrowserZoom);
      window.removeEventListener('gesturechange', preventNativeBrowserZoom);
      window.removeEventListener('gestureend', preventNativeBrowserZoom);
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('touchmove', handleNavTouchMove);
      window.removeEventListener('scroll', lockWindowScroll);
      window.visualViewport?.removeEventListener('scroll', lockWindowScroll);
      window.visualViewport?.removeEventListener('resize', lockWindowScroll);
    };
  
}


export function runAppEffect_17(fnCtx: Record<string, any> & {

}): void | (() => void) {
  const {
    handleRedoRef,
    handleUndoRef,
    showMathModal,
    viewMode
  } = fnCtx;

    if (viewMode !== 'editor') return;

    const isDedicatedTextEntryInput = (el: HTMLElement | null): boolean => {
      if (!el) return false;
      // Canvas text boxes AND worksheet block inputs/textareas are controlled React inputs
      // where native browser undo breaks or gets stuck; always let our own Undo/Redo stack handle Cmd+Z!
      if (el.closest('[data-text-id]') || el.closest('[data-worksheet-block-id]')) {
        return false;
      }
      if (el.isContentEditable || el.closest('[contenteditable="true"]')) return true;
      if (el.tagName === 'TEXTAREA') {
        return true;
      }
      if (el.tagName === 'INPUT') {
        const type = ((el as HTMLInputElement).type || 'text').toLowerCase();
        // Only actual text-typing inputs have native undo; range/color/checkbox/radio/button must NEVER block Cmd+Z!
        return (
          type === 'text' ||
          type === 'search' ||
          type === 'email' ||
          type === 'password' ||
          type === 'number' ||
          type === 'url' ||
          type === 'tel'
        );
      }
      return false;
    };

    let lastUndoRedoAt = 0;

    const triggerUndoOrRedo = (isRedo: boolean) => {
      const now = performance.now();
      if (now - lastUndoRedoAt < 80) return;
      lastUndoRedoAt = now;
      if (isRedo) {
        handleRedoRef.current();
      } else {
        handleUndoRef.current();
      }
    };

    const onCaptureUndoRedoKeyDown = (e: KeyboardEvent) => {
      if (fnCtx.isLivePdfModeRef?.current) return;
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      if (showMathModal) return;

      const code = e.code || '';
      const key = (e.key || '').toLowerCase();
      const keyCode = e.keyCode || e.which || 0;

      const isUndoKey = code === 'KeyZ' || key === 'z' || key === 'ζ' || keyCode === 90;
      const isRedoYKey = code === 'KeyY' || key === 'y' || key === 'υ' || keyCode === 89;
      if (!isUndoKey && !isRedoYKey) return;

      const activeEl = (document.activeElement as HTMLElement | null) || (e.target as HTMLElement | null);
      if (isDedicatedTextEntryInput(activeEl)) return;

      e.preventDefault();
      e.stopPropagation();
      triggerUndoOrRedo(Boolean(isRedoYKey || e.shiftKey));
    };

    const onNativeUndo = () => {
      if (fnCtx.isLivePdfModeRef?.current || showMathModal) return;
      const activeEl = document.activeElement as HTMLElement | null;
      if (isDedicatedTextEntryInput(activeEl)) {
        try {
          document.execCommand('undo');
        } catch {
          // ignore
        }
        return;
      }
      triggerUndoOrRedo(false);
    };

    const onNativeRedo = () => {
      if (fnCtx.isLivePdfModeRef?.current || showMathModal) return;
      const activeEl = document.activeElement as HTMLElement | null;
      if (isDedicatedTextEntryInput(activeEl)) {
        try {
          document.execCommand('redo');
        } catch {
          // ignore
        }
        return;
      }
      triggerUndoOrRedo(true);
    };

    const onBeforeInputUndoRedo = (e: InputEvent) => {
      if (fnCtx.isLivePdfModeRef?.current || showMathModal) return;
      if (e.inputType !== 'historyUndo' && e.inputType !== 'historyRedo') return;
      const activeEl = (document.activeElement as HTMLElement | null) || (e.target as HTMLElement | null);
      if (isDedicatedTextEntryInput(activeEl)) return;
      e.preventDefault();
      triggerUndoOrRedo(e.inputType === 'historyRedo');
    };

    window.addEventListener('keydown', onCaptureUndoRedoKeyDown, { capture: true });
    window.addEventListener('explainboards:native-undo', onNativeUndo);
    window.addEventListener('explainboards:native-redo', onNativeRedo);
    window.addEventListener('beforeinput', onBeforeInputUndoRedo as EventListener, { capture: true });
    return () => {
      window.removeEventListener('keydown', onCaptureUndoRedoKeyDown, { capture: true });
      window.removeEventListener('explainboards:native-undo', onNativeUndo);
      window.removeEventListener('explainboards:native-redo', onNativeRedo);
      window.removeEventListener('beforeinput', onBeforeInputUndoRedo as EventListener, { capture: true });
    };
  
}


export function runAppEffect_19(fnCtx: Record<string, any> & {
  activeNotebook: Notebook;
}): void | (() => void) {
  const {
    activeNotebook,
    applyPaperTransformDirect,
    isCleanProjectorMode,
    lastObservedNotebookIdRef,
    lastObservedWsWidthRef,
    pageWidth,
    panRef,
    viewMode,
    workspaceRef,
    zoomRef
  } = fnCtx;

    if (viewMode !== 'editor') {
      lastObservedNotebookIdRef.current = null;
      return;
    }
    const ws = workspaceRef.current;
    if (!ws) return;

    const syncResponsivePageWidth = (forceFit = false) => {
      const wsWidth = ws.clientWidth || window.innerWidth;
      if (wsWidth <= 0) return;
      const pW = Math.max(200, pageWidth);
      const horizMargin = Math.min(28, Math.max(8, Math.round(wsWidth * 0.02)));
      // Cap initial auto-fit at 140% (1.4) so wide screens don't over-magnify pages to ~179% on open
      const fitWidthZoom = Math.min(1.4, Math.max(0.2, (wsWidth - horizMargin) / pW));

      const prevWsW = lastObservedWsWidthRef.current;
      const prevNbId = lastObservedNotebookIdRef.current;
      const didWsWidthChange = prevWsW !== null && Math.abs(wsWidth - prevWsW) >= 4;
      const didNotebookChange = prevNbId !== activeNotebook.id;
      lastObservedWsWidthRef.current = wsWidth;
      lastObservedNotebookIdRef.current = activeNotebook.id;

      const curZoom = zoomRef.current;
      if (forceFit || didNotebookChange || prevWsW === null) {
        if (Math.abs(fitWidthZoom - curZoom) > 0.002 || panRef.current.y === 0) {
          const topAllow = isCleanProjectorMode ? 0 : Math.round(32 * fitWidthZoom);
          const nextPanY =
            panRef.current.y >= 0
              ? topAllow
              : curZoom > 0.05
              ? panRef.current.y * (fitWidthZoom / curZoom)
              : panRef.current.y;
          applyPaperTransformDirect(fitWidthZoom, 0, nextPanY, true);
        }
      } else if (didWsWidthChange && prevWsW > 0) {
        // Scale zoom proportionally when the browser window itself is widened/narrowed
        const scaledZoom = Math.min(3.5, Math.max(0.2, curZoom * (wsWidth / prevWsW)));
        const nextPanY = curZoom > 0.05 ? panRef.current.y * (scaledZoom / curZoom) : panRef.current.y;
        applyPaperTransformDirect(scaledZoom, 0, nextPanY, true);
      }
    };

    syncResponsivePageWidth(false);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => {
        syncResponsivePageWidth(false);
      });
      ro.observe(ws);
    }

    const onWinResize = () => syncResponsivePageWidth(false);
    window.addEventListener('resize', onWinResize);

    return () => {
      if (ro) ro.disconnect();
      window.removeEventListener('resize', onWinResize);
    };
  
}


export function runAppEffect_21(fnCtx: Record<string, any> & {

}): void | (() => void) {
  const {
    applyTextDragMove,
    draggingTextRef,
    finishTextDrag,
    lastProgrammaticSelectionTimeRef,
    pendingCaretSelectionRef,
    pinchStateRef,
    textSmartAlignBridgeRef
  } = fnCtx;

    const onWinPointerMove = (ev: PointerEvent) => {
      if (pinchStateRef.current?.active) {
        if (draggingTextRef.current?.moved) {
          textSmartAlignBridgeRef.current?.clearActiveOverlay();
        }
        draggingTextRef.current = null;
        return;
      }
      const d = draggingTextRef.current;
      if (!d) return;
      if (d.pointerId !== undefined && ev.pointerId !== d.pointerId) return;
      applyTextDragMove(ev.clientX, ev.clientY);
    };
    const onWinPointerUp = (ev: PointerEvent) => {
      const d = draggingTextRef.current;
      if (!d) return;
      if (d.pointerId !== undefined && ev.pointerId !== d.pointerId) return;
      finishTextDrag();
    };
    const onWinPointerCancel = (ev: PointerEvent) => {
      const d = draggingTextRef.current;
      if (!d) return;
      if (d.pointerId !== undefined && ev.pointerId !== d.pointerId) return;
      if (d.moved) {
        textSmartAlignBridgeRef.current?.clearActiveOverlay();
      }
      draggingTextRef.current = null;
    };
    const onWinTouchMove = (ev: TouchEvent) => {
      if (ev.touches.length >= 2 || pinchStateRef.current?.active) {
        if (draggingTextRef.current?.moved) {
          textSmartAlignBridgeRef.current?.clearActiveOverlay();
        }
        draggingTextRef.current = null;
        return;
      }
      const d = draggingTextRef.current;
      if (!d || ev.touches.length === 0) return;
      const t = ev.touches[0];
      applyTextDragMove(t.clientX, t.clientY);
      if (
        (d.moved || d.resizeHandle || d.startedOnDragBar) &&
        ev.cancelable
      ) {
        ev.preventDefault();
      }
    };
    const onWinTouchEnd = (ev: TouchEvent) => {
      if (draggingTextRef.current) {
        if (ev.touches.length === 0) {
          finishTextDrag();
        }
        return;
      }
      const pending = pendingCaretSelectionRef.current;
      if (
        pending &&
        ev.touches.length === 0 &&
        performance.now() - lastProgrammaticSelectionTimeRef.current < 450
      ) {
        const ta = document.querySelector(
          `[data-text-id="${pending.textId}"] textarea`
        ) as HTMLTextAreaElement | null;
        if (ta) {
          const maxLen = ta.value.length;
          const clampedS = Math.max(0, Math.min(maxLen, pending.start));
          const clampedE = Math.max(clampedS, Math.min(maxLen, pending.end));
          try {
            ta.focus({ preventScroll: true });
          } catch {
            ta.focus();
          }
          try {
            ta.setSelectionRange(clampedS, clampedE);
          } catch {
            // ignore
          }
        }
      }
    };
    const onWinTouchCancel = () => {
      if (draggingTextRef.current?.moved) {
        textSmartAlignBridgeRef.current?.clearActiveOverlay();
      }
      draggingTextRef.current = null;
    };
    window.addEventListener('pointermove', onWinPointerMove, { passive: true });
    window.addEventListener('pointerup', onWinPointerUp);
    window.addEventListener('pointercancel', onWinPointerCancel);
    window.addEventListener('touchmove', onWinTouchMove, { passive: false });
    window.addEventListener('touchend', onWinTouchEnd);
    window.addEventListener('touchcancel', onWinTouchCancel);
    return () => {
      window.removeEventListener('pointermove', onWinPointerMove);
      window.removeEventListener('pointerup', onWinPointerUp);
      window.removeEventListener('pointercancel', onWinPointerCancel);
      window.removeEventListener('touchmove', onWinTouchMove);
      window.removeEventListener('touchend', onWinTouchEnd);
      window.removeEventListener('touchcancel', onWinTouchCancel);
    };
  
}

