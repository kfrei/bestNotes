import type React from "react";
import { loadFirebase } from "../../services/firebaseLazy";
import { ACTIVE_NOTEBOOK_STORAGE_KEY, AUTH_FLAG_STORAGE_KEY, DEFAULT_SHOWCASE_FOLDER_COLOR, DEFAULT_SHOWCASE_FOLDER_ICON, DEFAULT_SHOWCASE_FOLDER_NAME, UI_SESSION_STORAGE_KEY, buildShowcaseCloneFromNotebook, cleanNotebookForStorage, findInitialShowcaseSeedMatches, hasNotebookCloudDirtyPages, isShowcaseNotebook, saveLibraryShelfCache, saveNotebooksToLocalAndIdb, saveShowcaseMetaToFirestore, saveShowcaseNotebookToFirestoreChunked, serializeNotebookForFirestore } from "../../services/storage";
import { normalizeGreekSearchText } from "../../utils/search/greekSmartNotebookSearch";
import { ACIDS_NOTEBOOK_ID, BASES_NOTEBOOK_ID, CELL_BIOLOGY_NOTEBOOK_ID, CONDUCTORS_CURRENT_NOTEBOOK_ID, DAVINCI_NOTEBOOK_ID, EINSTEIN_NOTEBOOK_ID, ELECTRICAL_RESISTANCE_NOTEBOOK_ID, ELECTRIC_CIRCUIT_NOTEBOOK_ID, PHOTOSYNTHESIS_NOTEBOOK_ID, VOLCANO_NOTEBOOK_ID, WATER_CHEMISTRY_NOTEBOOK_ID, WATER_PHASES_NOTEBOOK_ID, WATER_PHASE_CHANGES_NOTEBOOK_ID, WEIGHT_NOTEBOOK_ID } from "../../data/seedIds";
import { NotePage, Notebook, TextObject, getPageLogicalHeight, getPageLogicalWidth } from "../../types/note";
import { loadGravityEngine } from "../../simulations/modules/gravity/lazyGravityEngine";
import { trackFeatureUse } from "../../utils/featureUsageTracker";
import type { StrokeObject } from "../../types/note";


export function runAppEffect_2(fnCtx: Record<string, any> & {

}): void | (() => void) {
  const {
    libraryRightPaneRef,
    libraryTreeAnimTimerRef,
    libraryTreeAsideRef,
    libraryTreeMountedElRef,
    libraryTreePrevOpenRef,
    showLibraryTreeSidebar
  } = fnCtx;

    const asideEl = libraryTreeAsideRef.current;
    const paneEl = libraryRightPaneRef.current;
    if (!asideEl || !paneEl) {
      libraryTreeMountedElRef.current = null;
      return;
    }

    if (libraryTreeAnimTimerRef.current !== null) {
      window.clearTimeout(libraryTreeAnimTimerRef.current);
      libraryTreeAnimTimerRef.current = null;
    }

    const SIDEBAR_W = 288;
    const DURATION_MS = 340;
    const EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';
    const isDesktop = window.innerWidth >= 768;
    const isFirstMount = libraryTreeMountedElRef.current !== asideEl;
    const prevOpen = libraryTreePrevOpenRef.current;

    libraryTreeMountedElRef.current = asideEl;
    libraryTreePrevOpenRef.current = showLibraryTreeSidebar;

    if (isFirstMount || prevOpen === showLibraryTreeSidebar) {
      // Snap immediately without animating on initial mount / re-entering Library
      asideEl.style.transition = 'none';
      asideEl.style.willChange = 'auto';
      paneEl.style.transition = 'none';
      paneEl.style.willChange = 'auto';
      paneEl.style.transform = '';
      if (showLibraryTreeSidebar) {
        asideEl.style.visibility = 'visible';
        asideEl.style.transform = 'translate3d(0px, 0, 0)';
        paneEl.style.marginLeft = isDesktop ? `${SIDEBAR_W}px` : '0px';
      } else {
        asideEl.style.visibility = 'hidden';
        asideEl.style.transform = 'translate3d(-100%, 0, 0)';
        paneEl.style.marginLeft = '0px';
      }
      return;
    }

    if (!isDesktop) {
      // Mobile (< 768px): pure GPU overlay drawer slide
      paneEl.style.transition = 'none';
      paneEl.style.willChange = 'auto';
      paneEl.style.marginLeft = '0px';
      paneEl.style.transform = '';
      if (showLibraryTreeSidebar) {
        asideEl.style.visibility = 'visible';
        asideEl.style.transition = 'none';
        asideEl.style.willChange = 'transform';
        asideEl.style.transform = 'translate3d(-100%, 0, 0)';
        void asideEl.offsetWidth;
        asideEl.style.transition = `transform ${DURATION_MS}ms ${EASING}`;
        asideEl.style.transform = 'translate3d(0px, 0, 0)';
        libraryTreeAnimTimerRef.current = window.setTimeout(() => {
          asideEl.style.willChange = 'auto';
          libraryTreeAnimTimerRef.current = null;
        }, DURATION_MS + 20);
      } else {
        asideEl.style.willChange = 'transform';
        asideEl.style.transition = `transform ${DURATION_MS}ms ${EASING}`;
        asideEl.style.transform = 'translate3d(-100%, 0, 0)';
        libraryTreeAnimTimerRef.current = window.setTimeout(() => {
          asideEl.style.visibility = 'hidden';
          asideEl.style.willChange = 'auto';
          libraryTreeAnimTimerRef.current = null;
        }, DURATION_MS + 20);
      }
      return;
    }

    // Desktop & iPad (>= 768px): Synchronized GPU FLIP scaleX + translate3d push/pull
    // Right edge stays pinned to viewport right (zero clipping, zero end-snap jump, 0 reflows during slide!)
    const containerW = paneEl.parentElement?.clientWidth || window.innerWidth;
    const narrowedW = Math.max(320, containerW - SIDEBAR_W);
    const fullScaleX = containerW / narrowedW;

    if (showLibraryTreeSidebar) {
      // OPENING: settle marginLeft once at frame 0 while GPU scaleX from right-edge keeps visual left at 0px,
      // then smoothly compress scaleX -> 1 in exact 1:1 lockstep with sidebar translate3d(-288px -> 0px).
      asideEl.style.visibility = 'visible';
      asideEl.style.transition = 'none';
      asideEl.style.willChange = 'transform';
      asideEl.style.transform = `translate3d(-${SIDEBAR_W}px, 0, 0)`;

      paneEl.style.transition = 'none';
      paneEl.style.willChange = 'transform';
      paneEl.style.marginLeft = `${SIDEBAR_W}px`;
      paneEl.style.transformOrigin = '100% 0%';
      paneEl.style.transform = `scaleX(${fullScaleX}) translateZ(0)`;

      void asideEl.offsetWidth;

      const gpuTransition = `transform ${DURATION_MS}ms ${EASING}`;
      asideEl.style.transition = gpuTransition;
      paneEl.style.transition = gpuTransition;
      asideEl.style.transform = 'translate3d(0px, 0, 0)';
      paneEl.style.transform = 'scaleX(1) translateZ(0)';

      libraryTreeAnimTimerRef.current = window.setTimeout(() => {
        paneEl.style.transition = 'none';
        paneEl.style.transform = '';
        paneEl.style.transformOrigin = '';
        paneEl.style.willChange = 'auto';
        asideEl.style.transition = 'none';
        asideEl.style.transform = 'translate3d(0px, 0, 0)';
        asideEl.style.willChange = 'auto';
        libraryTreeAnimTimerRef.current = null;
      }, DURATION_MS + 16);
    } else {
      // CLOSING: mirror of opening — settle marginLeft = 0 once at frame 0 while GPU scaleX(narrowedW/containerW)
      // from right edge holds visual left at +288px, then smoothly expand scaleX -> 1 in 1:1 lockstep with sidebar.
      // At 340ms the layout is ALREADY final -> ZERO end-snap jump!
      const invScaleX = narrowedW / containerW;

      paneEl.style.transition = 'none';
      paneEl.style.willChange = 'transform';
      paneEl.style.marginLeft = '0px';
      paneEl.style.transformOrigin = '100% 0%';
      paneEl.style.transform = `scaleX(${invScaleX}) translateZ(0)`;

      asideEl.style.transition = 'none';
      asideEl.style.willChange = 'transform';
      asideEl.style.transform = 'translate3d(0px, 0, 0)';

      void asideEl.offsetWidth;

      const gpuTransition = `transform ${DURATION_MS}ms ${EASING}`;
      asideEl.style.transition = gpuTransition;
      paneEl.style.transition = gpuTransition;
      asideEl.style.transform = `translate3d(-${SIDEBAR_W}px, 0, 0)`;
      paneEl.style.transform = 'scaleX(1) translateZ(0)';

      libraryTreeAnimTimerRef.current = window.setTimeout(() => {
        paneEl.style.transition = 'none';
        paneEl.style.transform = '';
        paneEl.style.transformOrigin = '';
        paneEl.style.willChange = 'auto';
        asideEl.style.transition = 'none';
        asideEl.style.visibility = 'hidden';
        asideEl.style.willChange = 'auto';
        libraryTreeAnimTimerRef.current = null;
      }, DURATION_MS + 16);
    }

    return () => {
      if (libraryTreeAnimTimerRef.current !== null) {
        window.clearTimeout(libraryTreeAnimTimerRef.current);
        libraryTreeAnimTimerRef.current = null;
      }
    };
  
}


export function runAppEffect_3(fnCtx: Record<string, any> & {
  activeNotebookLiveRef: React.MutableRefObject<Notebook>;
  notebooks: Notebook[];
  notebooksRef: React.MutableRefObject<Notebook[]>;
}): void | (() => void) {
  const {
    activeNotebookId,
    activeNotebookLiveRef,
    activePageIndexLiveRef,
    buildCurrentSessionSnapshot,
    currentUser,
    initialAuthUid,
    notebooks,
    notebooksRef
  } = fnCtx;

    const flushSessionBeforeReload = () => {
      if (fnCtx.isLivePdfModeRef?.current) return;
      const uid = currentUser?.uid || initialAuthUid;
      if (!uid) return;
      try {
        const serialized = JSON.stringify(buildCurrentSessionSnapshot());
        localStorage.setItem(`${UI_SESSION_STORAGE_KEY}_latest`, serialized);
        localStorage.setItem(`${UI_SESSION_STORAGE_KEY}_${uid}`, serialized);
        const allNbs = notebooksRef.current && notebooksRef.current.length > 0 ? notebooksRef.current : notebooks;
        if (allNbs && allNbs.length > 0) {
          if (uid) {
            saveLibraryShelfCache(uid, allNbs);
          }
          const curActive =
            allNbs.find((n) => n.id === activeNotebookId) ||
            allNbs.find((n) => n.id === activeNotebookLiveRef.current?.id) ||
            allNbs[0];
          if (curActive) {
            // Embed latest live heat simulation into the active page so nothing is lost on reload
            const rawLiveHeat = localStorage.getItem('bestnotes_heat_sim_live_backup');
            if (rawLiveHeat && Array.isArray(curActive.pages) && curActive.pages.length > 0) {
              try {
                const liveHeat = JSON.parse(rawLiveHeat);
                const pIdx = Math.min(activePageIndexLiveRef.current, curActive.pages.length - 1);
                const curPage = curActive.pages[pIdx];
                if (curPage && liveHeat && Array.isArray(curPage.heatSims) && curPage.heatSims.length > 0) {
                  const safeLive = { ...liveHeat, isRunning: false };
                  const curSims = curPage.heatSims;
                  if (curSims.some((s) => s.id === safeLive.id)) {
                    curPage.heatSims = curSims.map((s) => (s.id === safeLive.id ? safeLive : s));
                    curPage.activeHeatSimId = safeLive.id;
                  }
                }
              } catch {
                // ignore
              }
            }
            const activeStr = JSON.stringify(cleanNotebookForStorage(curActive));
            if (activeStr.length <= 1_800_000) {
              if (uid) localStorage.setItem(`${ACTIVE_NOTEBOOK_STORAGE_KEY}_${uid}`, activeStr);
              localStorage.setItem(`${ACTIVE_NOTEBOOK_STORAGE_KEY}_latest`, activeStr);
            }
          }
        }
      } catch {
        // ignore
      }
    };
    window.addEventListener('beforeunload', flushSessionBeforeReload);
    window.addEventListener('pagehide', flushSessionBeforeReload);
    return () => {
      window.removeEventListener('beforeunload', flushSessionBeforeReload);
      window.removeEventListener('pagehide', flushSessionBeforeReload);
    };
  
}


export function runAppEffect_4(fnCtx: Record<string, any> & {

}): void | (() => void) {
  const {
    applyNavHistoryEntry,
    navHistoryIndexRef,
    navHistoryStackRef,
    navigateAppHistory,
    viewMode,
    workspaceRef
  } = fnCtx;

    try {
      if (!window.history.state || typeof window.history.state.bestNotesNavIdx !== 'number') {
        window.history.replaceState({ bestNotesNavIdx: navHistoryIndexRef.current }, '');
      }
    } catch {
      // ignore
    }

    const onPopState = (ev: PopStateEvent) => {
      if (fnCtx.isLivePdfModeRef?.current) return;
      const targetIdx = ev.state?.bestNotesNavIdx;
      const stack = navHistoryStackRef.current;
      const curIdx = navHistoryIndexRef.current;
      if (typeof targetIdx === 'number' && targetIdx >= 0 && targetIdx < stack.length && targetIdx !== curIdx) {
        const dir = targetIdx < curIdx ? 'back' : 'forward';
        navHistoryIndexRef.current = targetIdx;
        applyNavHistoryEntry(stack[targetIdx], dir);
      } else {
        // Browser triggered back without state index -> step back inside BestNotes and keep history alive
        const moved = navigateAppHistory('back', true);
        if (moved) {
          try {
            window.history.pushState({ bestNotesNavIdx: navHistoryIndexRef.current }, '');
          } catch {
            // ignore
          }
        }
      }
    };

    let libTouchSwipe: {
      startMidX: number;
      startMidY: number;
      lastMidX: number;
      lastMidY: number;
      initialDist: number;
      lastDist: number;
      startTime: number;
      active: boolean;
    } | null = null;

    const onGlobalTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 2) {
        libTouchSwipe = null;
        return;
      }
      // If inside the Editor canvas workspace, let the Editor's own pinchStateRef handle 2-finger gestures
      const targetEl = e.target as HTMLElement | null;
      if (viewMode === 'editor' && workspaceRef.current && targetEl && workspaceRef.current.contains(targetEl)) {
        libTouchSwipe = null;
        return;
      }
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      const midX = (t1.clientX + t2.clientX) / 2;
      const midY = (t1.clientY + t2.clientY) / 2;
      libTouchSwipe = {
        startMidX: midX,
        startMidY: midY,
        lastMidX: midX,
        lastMidY: midY,
        initialDist: dist,
        lastDist: dist,
        startTime: performance.now(),
        active: true,
      };
    };

    const onGlobalTouchMove = (e: TouchEvent) => {
      if (!libTouchSwipe?.active || e.touches.length !== 2) return;
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      libTouchSwipe.lastDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      libTouchSwipe.lastMidX = (t1.clientX + t2.clientX) / 2;
      libTouchSwipe.lastMidY = (t1.clientY + t2.clientY) / 2;
      const dx = libTouchSwipe.lastMidX - libTouchSwipe.startMidX;
      const dy = libTouchSwipe.lastMidY - libTouchSwipe.startMidY;
      if (Math.abs(dx) > 28 && Math.abs(dx) > Math.abs(dy) * 1.6 && e.cancelable) {
        e.preventDefault();
      }
    };

    const onGlobalTouchEnd = (e: TouchEvent) => {
      if (!libTouchSwipe?.active) return;
      if (e.touches.length > 0) return;
      const st = libTouchSwipe;
      libTouchSwipe = null;
      const elapsed = performance.now() - st.startTime;
      const dx = st.lastMidX - st.startMidX;
      const dy = st.lastMidY - st.startMidY;
      const distChange = Math.abs(st.lastDist - st.initialDist);
      if (
        elapsed >= 40 &&
        elapsed <= 600 &&
        distChange < 50 &&
        Math.abs(dx) >= 75 &&
        Math.abs(dx) > Math.abs(dy) * 1.8
      ) {
        if (dx > 0) {
          navigateAppHistory('back');
        } else {
          navigateAppHistory('forward');
        }
      }
    };

    const onGlobalWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const targetEl = e.target as HTMLElement | null;
      // If inside the Editor workspace, the Editor's own onWheel handles it
      if (viewMode === 'editor' && workspaceRef.current && targetEl && workspaceRef.current.contains(targetEl)) {
        return;
      }
      // Allow horizontal scrolling inside explicitly scrollable horizontal strips/code/tables
      if (targetEl?.closest('[data-allow-horizontal-scroll="true"]')) {
        return;
      }
      if (Math.abs(e.deltaX) >= 38 && Math.abs(e.deltaX) > Math.abs(e.deltaY) * 2.0) {
        if (e.cancelable) e.preventDefault();
        if (e.deltaX < 0) {
          navigateAppHistory('back');
        } else {
          navigateAppHistory('forward');
        }
      }
    };

    window.addEventListener('popstate', onPopState);
    window.addEventListener('touchstart', onGlobalTouchStart, { passive: true });
    window.addEventListener('touchmove', onGlobalTouchMove, { passive: false });
    window.addEventListener('touchend', onGlobalTouchEnd, { passive: true });
    window.addEventListener('wheel', onGlobalWheel, { passive: false });
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('touchstart', onGlobalTouchStart);
      window.removeEventListener('touchmove', onGlobalTouchMove);
      window.removeEventListener('touchend', onGlobalTouchEnd);
      window.removeEventListener('wheel', onGlobalWheel);
    };
  
}


export function runAppEffect_5(fnCtx: Record<string, any> & {
  notebooks: Notebook[];
}): void | (() => void) {
  const {
    autoTaggedSigSetRef,
    canUseAutoTags,
    currentUser,
    hasCompletedInitialCloudLoadRef,
    notebooks,
    triggerSmartAutoTagsForNotebook,
    viewMode
  } = fnCtx;

    if (!canUseAutoTags) return;
    if (currentUser && !hasCompletedInitialCloudLoadRef.current) return;
    const genericShapeTagNorms = new Set([
      'σχημα',
      'γωνια',
      'γραμμη',
      'σχεδιο',
      'σημειωση',
      'πολυγωνο',
    ]);
    const untaggedCandidate = notebooks.find((nb) => {
      if ((nb.pages?.length || 0) > 3) return false;
      const strokeCount = (nb.pages || []).reduce((acc, p) => acc + (p.strokes?.length || 0), 0);
      const freehandCount = (nb.pages || []).reduce(
        (acc, p) => acc + (p.strokes || []).filter((s) => !s.isShape).length,
        0
      );
      const imageCount = (nb.pages || []).reduce(
        (acc, p) => acc + (p.images?.length || 0) + (p.backgroundDataUrl ? 1 : 0),
        0
      );
      const textCount = (nb.pages || []).reduce((acc, p) => acc + (p.texts?.length || 0), 0);
      if (strokeCount < 3 && imageCount === 0 && textCount === 0) return false;

      const existingTags = nb.tags || [];
      const onlyGenericTags =
        existingTags.length > 0 &&
        existingTags.every((t) => genericShapeTagNorms.has(normalizeGreekSearchText(t)));

      // Skip if notebook already has >= 4 non-generic tags, or has non-generic tags with no freehand writing
      if (existingTags.length > 0 && !onlyGenericTags) {
        if (existingTags.length >= 4 || freehandCount < 3) return false;
      }

      const sig = `${nb.id}:${freehandCount}:${strokeCount}:${imageCount}:${textCount}`;
      return !autoTaggedSigSetRef.current.has(sig);
    });
    if (!untaggedCandidate) return;

    const strokeCount = (untaggedCandidate.pages || []).reduce(
      (acc, p) => acc + (p.strokes?.length || 0),
      0
    );
    const freehandCount = (untaggedCandidate.pages || []).reduce(
      (acc, p) => acc + (p.strokes || []).filter((s) => !s.isShape).length,
      0
    );
    const imageCount = (untaggedCandidate.pages || []).reduce(
      (acc, p) => acc + (p.images?.length || 0) + (p.backgroundDataUrl ? 1 : 0),
      0
    );
    const textCount = (untaggedCandidate.pages || []).reduce(
      (acc, p) => acc + (p.texts?.length || 0),
      0
    );
    const sig = `${untaggedCandidate.id}:${freehandCount}:${strokeCount}:${imageCount}:${textCount}`;

    const delayMs = viewMode === 'library' ? 600 : 3500;
    const timer = window.setTimeout(() => {
      autoTaggedSigSetRef.current.add(sig);
      void triggerSmartAutoTagsForNotebook(untaggedCandidate, [], true);
    }, delayMs);

    return () => window.clearTimeout(timer);
  
}


export function runAppEffect_6(fnCtx: Record<string, any> & {
  notebooksRef: React.MutableRefObject<Notebook[]>;
}): void | (() => void) {
  const {
    changeNotebookFolder,
    confirmDeleteNotebookInLibraryRef,
    dragOverFolderNameRef,
    draggingLibraryNbIdRef,
    duplicateNotebookInLibraryRef,
    lastLibraryDragEndAtRef,
    libraryPointerDragRef,
    notebooksRef,
    setDragOverFolderName,
    setDraggingLibraryNbId,
    setFolderPickerNbId,
    setLibraryTagEditorNbId,
    setLibraryTouchDrag,
    viewMode
  } = fnCtx;

    const TOUCH_DRAG_CANCEL_MOVE_PX = 10;

    const clearPendingHoldTimer = (drag: any) => {
      if (drag && drag.holdTimerId != null) {
        window.clearTimeout(drag.holdTimerId);
        drag.holdTimerId = null;
      }
    };

    if (viewMode !== 'library') {
      clearPendingHoldTimer(libraryPointerDragRef.current);
      libraryPointerDragRef.current = null;
      draggingLibraryNbIdRef.current = null;
      dragOverFolderNameRef.current = null;
      setDraggingLibraryNbId(null);
      setDragOverFolderName(null);
      setLibraryTouchDrag(null);
      return;
    }

    const handleGlobalPointerMove = (ev: PointerEvent) => {
      const drag = libraryPointerDragRef.current;
      if (!drag || ev.pointerId !== drag.pointerId) return;

      const dx = ev.clientX - drag.startX;
      const dy = ev.clientY - drag.startY;
      const dist = Math.hypot(dx, dy);

      if (!drag.active) {
        if (drag.requiresHold) {
          if (dist >= TOUCH_DRAG_CANCEL_MOVE_PX) {
            clearPendingHoldTimer(drag);
            libraryPointerDragRef.current = null;
          } else {
            drag.currX = ev.clientX;
            drag.currY = ev.clientY;
          }
          return;
        }
        if (dist < 8) return;
        drag.active = true;
        draggingLibraryNbIdRef.current = drag.nbId;
        setDraggingLibraryNbId(drag.nbId);
        setFolderPickerNbId(null);
        setLibraryTagEditorNbId(null);
      }

      ev.preventDefault();
      drag.currX = ev.clientX;
      drag.currY = ev.clientY;
      drag.isCopyMode = Boolean(ev.shiftKey);
      setLibraryTouchDrag({
        nbId: drag.nbId,
        title: drag.title,
        coverColor: drag.coverColor,
        sourceFolder: drag.sourceFolder,
        isCopyMode: drag.isCopyMode,
        currX: ev.clientX,
        currY: ev.clientY,
      });

      // Auto-scroll Library container when dragging near top or bottom edges
      const libScrollEl = document.querySelector('[data-library-scroll-container]') as HTMLElement | null;
      if (libScrollEl) {
        const rect = libScrollEl.getBoundingClientRect();
        if (ev.clientY < rect.top + 70) {
          libScrollEl.scrollTop -= 10;
        } else if (ev.clientY > rect.bottom - 70) {
          libScrollEl.scrollTop += 10;
        }
      }

      const hitEl = document.elementFromPoint(ev.clientX, ev.clientY);
      const folderDropEl = hitEl?.closest('[data-library-folder-drop]') as HTMLElement | null;
      const targetFolder = folderDropEl?.getAttribute('data-library-folder-drop') || null;
      if (dragOverFolderNameRef.current !== targetFolder) {
        dragOverFolderNameRef.current = targetFolder;
        setDragOverFolderName(targetFolder);
      }
    };

    const handleGlobalTouchMove = (ev: TouchEvent) => {
      const drag = libraryPointerDragRef.current;
      if (!drag) return;
      if (drag.active) {
        if (ev.cancelable) ev.preventDefault();
        return;
      }
      if (drag.requiresHold) {
        if (ev.touches.length !== 1) {
          clearPendingHoldTimer(drag);
          libraryPointerDragRef.current = null;
          return;
        }
        const t = ev.touches[0];
        const dist = Math.hypot(t.clientX - drag.startX, t.clientY - drag.startY);
        if (dist >= TOUCH_DRAG_CANCEL_MOVE_PX) {
          clearPendingHoldTimer(drag);
          libraryPointerDragRef.current = null;
        }
      }
    };

    const handleGlobalScroll = () => {
      const drag = libraryPointerDragRef.current;
      if (drag && !drag.active && drag.requiresHold) {
        clearPendingHoldTimer(drag);
        libraryPointerDragRef.current = null;
      }
    };

    const handleGlobalContextMenu = (ev: MouseEvent) => {
      const drag = libraryPointerDragRef.current;
      if (drag && (drag.active || drag.requiresHold)) {
        ev.preventDefault();
      }
    };

    const handleGlobalShiftToggle = (ev: KeyboardEvent) => {
      if (ev.key !== 'Shift') return;
      const drag = libraryPointerDragRef.current;
      if (!drag || !drag.active) return;
      const nextCopy = ev.type === 'keydown' ? true : Boolean(ev.shiftKey);
      if (drag.isCopyMode !== nextCopy) {
        drag.isCopyMode = nextCopy;
        setLibraryTouchDrag((prev: any) => (prev ? { ...prev, isCopyMode: nextCopy } : null));
      }
    };

    const finishGlobalPointerDrag = (ev: PointerEvent, cancelled: boolean) => {
      const drag = libraryPointerDragRef.current;
      if (!drag || ev.pointerId !== drag.pointerId) return;
      clearPendingHoldTimer(drag);
      libraryPointerDragRef.current = null;

      if (drag.active) {
        lastLibraryDragEndAtRef.current = Date.now();
        const isCopy = Boolean(ev.shiftKey || drag.isCopyMode);
        let targetFolder = dragOverFolderNameRef.current;
        if (!cancelled) {
          const hitEl = document.elementFromPoint(ev.clientX, ev.clientY);
          const folderDropEl = hitEl?.closest('[data-library-folder-drop]') as HTMLElement | null;
          targetFolder = folderDropEl?.getAttribute('data-library-folder-drop') || targetFolder;
        }

        draggingLibraryNbIdRef.current = null;
        dragOverFolderNameRef.current = null;
        setDraggingLibraryNbId(null);
        setDragOverFolderName(null);
        setLibraryTouchDrag(null);

        if (!cancelled && targetFolder !== null) {
          if (targetFolder === '__TRASH__') {
            const draggedNb = notebooksRef.current.find((n) => n.id === drag.nbId);
            if (draggedNb) {
              confirmDeleteNotebookInLibraryRef.current?.(draggedNb);
            }
          } else {
            const destFolder = targetFolder === '__ROOT__' ? '' : targetFolder;
            if (isCopy) {
              const draggedNb = notebooksRef.current.find((n) => n.id === drag.nbId);
              if (draggedNb) {
                duplicateNotebookInLibraryRef.current?.(draggedNb, destFolder);
              }
            } else if (destFolder !== drag.sourceFolder) {
              changeNotebookFolder(drag.nbId, destFolder);
            }
          }
        }
      }
    };

    const handleGlobalPointerUp = (ev: PointerEvent) => finishGlobalPointerDrag(ev, false);
    const handleGlobalPointerCancel = (ev: PointerEvent) => finishGlobalPointerDrag(ev, true);

    window.addEventListener('pointermove', handleGlobalPointerMove, { passive: false });
    window.addEventListener('touchmove', handleGlobalTouchMove, { passive: false });
    window.addEventListener('scroll', handleGlobalScroll, { capture: true, passive: true });
    window.addEventListener('contextmenu', handleGlobalContextMenu);
    window.addEventListener('pointerup', handleGlobalPointerUp);
    window.addEventListener('pointercancel', handleGlobalPointerCancel);
    window.addEventListener('keydown', handleGlobalShiftToggle);
    window.addEventListener('keyup', handleGlobalShiftToggle);
    return () => {
      clearPendingHoldTimer(libraryPointerDragRef.current);
      window.removeEventListener('pointermove', handleGlobalPointerMove);
      window.removeEventListener('touchmove', handleGlobalTouchMove);
      window.removeEventListener('scroll', handleGlobalScroll, true);
      window.removeEventListener('contextmenu', handleGlobalContextMenu);
      window.removeEventListener('pointerup', handleGlobalPointerUp);
      window.removeEventListener('pointercancel', handleGlobalPointerCancel);
      window.removeEventListener('keydown', handleGlobalShiftToggle);
      window.removeEventListener('keyup', handleGlobalShiftToggle);
    };
  
}


export function runAppEffect_7(fnCtx: Record<string, any> & {
  notebooks: Notebook[];
}): void | (() => void) {
  const {
    cloudInitialLoaded,
    currentUser,
    deviceIdRef,
    hasLoadedShowcaseMeta,
    hasTriggeredInitialShowcaseSeedRef,
    isAdminUser,
    notebooks,
    publicShowcaseMeta,
    showToast,
    showcaseMasterNotebooksRef
  } = fnCtx;

    if (!isAdminUser || !currentUser || !cloudInitialLoaded || !hasLoadedShowcaseMeta) return;
    if (hasTriggeredInitialShowcaseSeedRef.current) return;
    if (publicShowcaseMeta?.seeded === true) {
      hasTriggeredInitialShowcaseSeedRef.current = true;
      return;
    }

    const matches = findInitialShowcaseSeedMatches(notebooks);
    if (matches.length === 0) return;

    hasTriggeredInitialShowcaseSeedRef.current = true;
    const todayIso = new Date().toISOString();
    const targetFolderName = publicShowcaseMeta?.folderName || DEFAULT_SHOWCASE_FOLDER_NAME;
    const targetFolderColor = publicShowcaseMeta?.folderColor || DEFAULT_SHOWCASE_FOLDER_COLOR;
    const targetFolderIcon = publicShowcaseMeta?.folderIcon || DEFAULT_SHOWCASE_FOLDER_ICON;

    void (async () => {
      try {
        let savedCount = 0;
        for (const match of matches) {
          const cloned = buildShowcaseCloneFromNotebook(
            match.source,
            match.showcaseId,
            targetFolderName,
            todayIso
          );
          const dataJson = serializeNotebookForFirestore(cloned);
          await saveShowcaseNotebookToFirestoreChunked(cloned, dataJson, deviceIdRef.current);
          showcaseMasterNotebooksRef.current.set(cloned.id, structuredClone(cloned));
          savedCount++;
        }
        await saveShowcaseMetaToFirestore({
          folderName: targetFolderName,
          folderColor: targetFolderColor,
          folderIcon: targetFolderIcon,
          seeded: true,
          seededAt: todayIso,
          updatedAt: todayIso,
          deviceId: deviceIdRef.current,
        });
        showToast(
          `✨ Δημιουργήθηκε ο δημόσιος φάκελος Demo «${targetFolderName}» με ${savedCount} σημειώσεις!`
        );
      } catch (err) {
        console.error('[Showcase] Initial Admin seed error:', err);
        hasTriggeredInitialShowcaseSeedRef.current = false;
      }
    })();
  
}


export function runAppEffect_24(fnCtx: Record<string, any> & {

}): void | (() => void) {
  const {
    aiAnimateModal,
    isLiveTvBroadcasting,
    prevTrackedFlagsRef,
    rulerState,
    showLayersPanel,
    showLiveTvMenu,
    showMathModal,
    showPeriodicTableModal,
    showSettingsModal,
    showShapeLibraryPanel,
    showSimulationPanel,
    showThumbnailsModal,
    simActiveCategory,
    viewMode
  } = fnCtx;

    const prev = prevTrackedFlagsRef.current;
    const isLiveTvActive = Boolean(showLiveTvMenu || isLiveTvBroadcasting);
    const hasAiAnimate = Boolean(aiAnimateModal);
    const rulerVisible = Boolean(rulerState.visible);
    const simCatStr = simActiveCategory || '';

    if (viewMode === 'library' && prev.viewMode !== 'library') {
      trackFeatureUse('library_view');
    }
    if (showSimulationPanel && !prev.showSimulationPanel) {
      trackFeatureUse('sim_panel_open');
    }
    if (
      showSimulationPanel &&
      simCatStr &&
      (!prev.showSimulationPanel || simCatStr !== prev.simCategory)
    ) {
      if (simCatStr === 'circuits') trackFeatureUse('sim_circuits');
      else if (simCatStr === 'heat') trackFeatureUse('sim_heat');
      else if (simCatStr === 'gravity') trackFeatureUse('sim_gravity');
      else if (simCatStr === 'atoms') trackFeatureUse('sim_atoms');
      else trackFeatureUse('sim_mechanics');
    }
    if (isLiveTvActive && !prev.showLiveTv) trackFeatureUse('live_tv_open');
    if (showShapeLibraryPanel && !prev.showShapeLibraryPanel) trackFeatureUse('shape_library_open');
    if (showLayersPanel && !prev.showLayersPanel) trackFeatureUse('layers_panel');
    if (showThumbnailsModal && !prev.showThumbnailsModal) trackFeatureUse('thumbnails_modal');
    if (showMathModal && !prev.showMathModal) trackFeatureUse('math_latex_modal');
    if (showSettingsModal && !prev.showSettingsModal) trackFeatureUse('page_settings_modal');
    if (showPeriodicTableModal && !prev.showPeriodicTableModal) trackFeatureUse('periodic_table_open');
    if (hasAiAnimate && !prev.hasAiAnimate) trackFeatureUse('ai_animate_open');
    if (rulerVisible && !prev.rulerVisible) trackFeatureUse('ruler_toggle');

    prevTrackedFlagsRef.current = {
      viewMode,
      showSimulationPanel,
      simCategory: simCatStr,
      showLiveTv: isLiveTvActive,
      showShapeLibraryPanel,
      showLayersPanel,
      showThumbnailsModal,
      showMathModal,
      showSettingsModal,
      showPeriodicTableModal,
      hasAiAnimate,
      rulerVisible,
    };
  
}
