import type React from "react";
import { loadFirebase } from "../services/firebaseLazy";
import { ACTIVE_NOTEBOOK_STORAGE_KEY, AUTH_FLAG_STORAGE_KEY, DEFAULT_SHOWCASE_FOLDER_COLOR, DEFAULT_SHOWCASE_FOLDER_ICON, DEFAULT_SHOWCASE_FOLDER_NAME, UI_SESSION_STORAGE_KEY, buildShowcaseCloneFromNotebook, cleanNotebookForStorage, findInitialShowcaseSeedMatches, hasNotebookCloudDirtyPages, isShowcaseNotebook, saveLibraryShelfCache, saveNotebooksToLocalAndIdb, saveShowcaseMetaToFirestore, saveShowcaseNotebookToFirestoreChunked, serializeNotebookForFirestore } from "../services/storage";
import { normalizeGreekSearchText } from "../utils/search/greekSmartNotebookSearch";
import { ACIDS_NOTEBOOK_ID, BASES_NOTEBOOK_ID, CELL_BIOLOGY_NOTEBOOK_ID, CONDUCTORS_CURRENT_NOTEBOOK_ID, DAVINCI_NOTEBOOK_ID, EINSTEIN_NOTEBOOK_ID, ELECTRICAL_RESISTANCE_NOTEBOOK_ID, ELECTRIC_CIRCUIT_NOTEBOOK_ID, PHOTOSYNTHESIS_NOTEBOOK_ID, VOLCANO_NOTEBOOK_ID, WATER_CHEMISTRY_NOTEBOOK_ID, WATER_PHASES_NOTEBOOK_ID, WATER_PHASE_CHANGES_NOTEBOOK_ID, WEIGHT_NOTEBOOK_ID } from "../data/seedIds";
import { NotePage, Notebook, TextObject, getPageLogicalHeight, getPageLogicalWidth } from "../types/note";
import { loadGravityEngine } from "../simulations/modules/gravity/lazyGravityEngine";
import { trackFeatureUse } from "../utils/featureUsageTracker";
import type { StrokeObject } from "../types/note";

export function runAppEffect_1(fnCtx: Record<string, any> & {

}): void | (() => void) {
  const {
    currentUser,
    driveAccessToken,
    driveAutoSyncIntervalMin,
    driveEmail,
    driveNeedsFullScopeConsentRef,
    saveDriveCredentials,
    setDriveOfflineLinked
  } = fnCtx;

    if (!currentUser || (!driveEmail && !driveAccessToken)) return;
    let cancelled = false;

    const maybeRefreshDriveSilently = async () => {
      if (cancelled || document.visibilityState === 'hidden') return;
      const nowDate = new Date();
      const nowMins = nowDate.getHours() * 60 + nowDate.getMinutes();
      // During smart schedule, avoid waking Cloud Functions overnight (20:30..07:45) unless user actively triggers sync
      if (driveAutoSyncIntervalMin === -1 && (nowMins < 7 * 60 + 45 || nowMins > 20 * 60 + 30)) {
        return;
      }
      let issuedAtMs = 0;
      try {
        issuedAtMs = Number(localStorage.getItem('bestnotes_drive_token_time_v3') || '0');
      } catch {
        // ignore
      }
      const ageMs = Date.now() - issuedAtMs;
      // Proactively refresh every 30 minutes in background so the 60-min token never expires mid-session!
      const needsRefresh = !driveAccessToken || !issuedAtMs || ageMs >= 30 * 60 * 1000;
      if (!needsRefresh) return;

      const { refreshGoogleDriveTokenSilently } = await loadFirebase();
      const silent = await refreshGoogleDriveTokenSilently(ageMs >= 45 * 60 * 1000);
      if (!cancelled && silent?.accessToken) {
        driveNeedsFullScopeConsentRef.current = false;
        setDriveOfflineLinked(true);
        try {
          localStorage.setItem('bestnotes_drive_offline_linked_v1', '1');
        } catch {
          // ignore
        }
        saveDriveCredentials(silent.accessToken, silent.email || driveEmail || currentUser.email || null);
      }
    };

    void maybeRefreshDriveSilently();
    const intervalId = window.setInterval(() => {
      void maybeRefreshDriveSilently();
    }, 10 * 60 * 1000);
    const onVisWake = () => {
      if (document.visibilityState === 'visible') {
        void maybeRefreshDriveSilently();
      }
    };
    document.addEventListener('visibilitychange', onVisWake);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisWake);
    };
  
}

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

export function runAppEffect_8(fnCtx: Record<string, any> & {
  notebooks: Notebook[];
}): void | (() => void) {
  const {
    cloudIdleSyncTimerRef,
    cloudMaxWaitSyncTimerRef,
    currentUser,
    hasCompletedInitialCloudLoadRef,
    hasLoadedIndexedDbRef,
    hasPendingDrivePdfSyncRef,
    isAdminUserRef,
    isAnySimRunning,
    lastSyncedJsonMapRef,
    notebooks,
    performCloudFirestoreSyncNow,
    setIsDirty,
    setSyncStatus,
    userEditedInSessionRef
  } = fnCtx;

    if (!currentUser) return;
    if (fnCtx.isLivePdfModeRef?.current) return;
    // CRITICAL: Never overwrite IndexedDB with stale localStorage state before initial IndexedDB load has completed!
    if (!hasLoadedIndexedDbRef.current) return;
    const uid = currentUser.uid;
    const timer = window.setTimeout(() => {
      if (fnCtx.isLivePdfModeRef?.current) return;
      saveNotebooksToLocalAndIdb(uid, notebooks, { incrementalOnly: true });
      if (!hasCompletedInitialCloudLoadRef.current) return;
      let anyUnsynced = false;
      for (const nb of notebooks) {
        try {
          if (isShowcaseNotebook(nb) && !isAdminUserRef.current) {
            continue;
          }
          if (!userEditedInSessionRef.current.has(nb.id)) {
            continue;
          }
          // O(1) Page-Level Dirty Check: skips full-notebook JSON.stringify 250ms after every stroke!
          if (hasNotebookCloudDirtyPages(nb.id)) {
            anyUnsynced = true;
            break;
          }
          const dataJson = serializeNotebookForFirestore(nb);
          if (lastSyncedJsonMapRef.current.get(nb.id) !== dataJson) {
            anyUnsynced = true;
            break;
          }
        } catch {
          // ignore
        }
      }
      if (anyUnsynced) {
        // Never waste CPU/network on Cloud Sync or Drive PDF sync while a live physics/circuit simulation is actively running!
        if (isAnySimRunning) {
          if (cloudIdleSyncTimerRef.current !== null) {
            window.clearTimeout(cloudIdleSyncTimerRef.current);
            cloudIdleSyncTimerRef.current = null;
          }
          if (cloudMaxWaitSyncTimerRef.current !== null) {
            window.clearTimeout(cloudMaxWaitSyncTimerRef.current);
            cloudMaxWaitSyncTimerRef.current = null;
          }
          return;
        }
        hasPendingDrivePdfSyncRef.current = true;
        setIsDirty(true);
        setSyncStatus('dirty');
        // 10s idle debounce after last stroke batch
        if (cloudIdleSyncTimerRef.current !== null) {
          window.clearTimeout(cloudIdleSyncTimerRef.current);
        }
        cloudIdleSyncTimerRef.current = window.setTimeout(() => {
          cloudIdleSyncTimerRef.current = null;
          // Do NOT prematurely mark synced here; pushNotebookToCloudTracked marks 'synced' ONLY after Firestore confirms the write!
          performCloudFirestoreSyncNow();
        }, 10000);
        // 45s max-wait during continuous writing so long non-stop writing still checkpoints to Cloud
        if (cloudMaxWaitSyncTimerRef.current === null) {
          cloudMaxWaitSyncTimerRef.current = window.setTimeout(() => {
            cloudMaxWaitSyncTimerRef.current = null;
            performCloudFirestoreSyncNow();
          }, 45000);
        }
      }
    }, 250);
    return () => {
      window.clearTimeout(timer);
    };
  
}

export function runAppEffect_9(fnCtx: Record<string, any> & {
  notebooksRef: React.MutableRefObject<Notebook[]>;
}): void | (() => void) {
  const {
    commitUserFoldersChange,
    currentUser,
    customFoldersRef,
    driveSyncMetaPushTimerRef,
    inFlightSavesMapRef,
    lastSyncedMetaRef,
    notebooksRef,
    performCloudFirestoreSyncNow,
    pushDriveSyncMetaToCloud,
    userEditedFoldersInSessionRef,
    userEditedInSessionRef
  } = fnCtx;

    if (!currentUser) return;
    let wakeSyncTimer: number | null = null;
    const scheduleWakeSyncAfterSnapshot = () => {
      if (userEditedInSessionRef.current.size === 0 || inFlightSavesMapRef.current.size > 0) {
        return;
      }
      if (wakeSyncTimer !== null) window.clearTimeout(wakeSyncTimer);
      // Give live Firestore onSnapshot 1.8s on wake-up to deliver newer Cloud edits from another device
      // before flushing any genuine pending local edits (which also run a strict server pre-read guard).
      wakeSyncTimer = window.setTimeout(() => {
        wakeSyncTimer = null;
        if (userEditedInSessionRef.current.size > 0 && inFlightSavesMapRef.current.size === 0) {
          performCloudFirestoreSyncNow();
        }
      }, 1800);
    };
    const flushOnVisibilityChange = () => {
      if (fnCtx.isLivePdfModeRef?.current) return;
      if (document.visibilityState === 'hidden') {
        if (wakeSyncTimer !== null) {
          window.clearTimeout(wakeSyncTimer);
          wakeSyncTimer = null;
        }
        saveNotebooksToLocalAndIdb(currentUser.uid, notebooksRef.current);
        performCloudFirestoreSyncNow();
        if (driveSyncMetaPushTimerRef.current !== null) {
          pushDriveSyncMetaToCloud(true);
        }
        if (
          userEditedFoldersInSessionRef.current &&
          JSON.stringify(customFoldersRef.current) !== lastSyncedMetaRef.current.folders
        ) {
          commitUserFoldersChange(customFoldersRef.current);
        }
      } else if (document.visibilityState === 'visible') {
        // iPadOS / Safari wake-from-sleep guard: let onSnapshot pull newer Cloud changes first!
        scheduleWakeSyncAfterSnapshot();
      }
    };
    const flushOnWakeFocus = () => {
      scheduleWakeSyncAfterSnapshot();
    };
    const flushOnPageHide = () => {
      if (fnCtx.isLivePdfModeRef?.current) return;
      saveNotebooksToLocalAndIdb(currentUser.uid, notebooksRef.current);
      performCloudFirestoreSyncNow();
      if (driveSyncMetaPushTimerRef.current !== null) {
        pushDriveSyncMetaToCloud(true);
      }
      if (
        userEditedFoldersInSessionRef.current &&
        JSON.stringify(customFoldersRef.current) !== lastSyncedMetaRef.current.folders
      ) {
        commitUserFoldersChange(customFoldersRef.current);
      }
    };
    const flushOnOnline = () => {
      scheduleWakeSyncAfterSnapshot();
    };
    document.addEventListener('visibilitychange', flushOnVisibilityChange);
    window.addEventListener('focus', flushOnWakeFocus);
    window.addEventListener('pageshow', flushOnWakeFocus);
    window.addEventListener('pagehide', flushOnPageHide);
    window.addEventListener('beforeunload', flushOnPageHide);
    window.addEventListener('online', flushOnOnline);
    return () => {
      if (wakeSyncTimer !== null) {
        window.clearTimeout(wakeSyncTimer);
        wakeSyncTimer = null;
      }
      document.removeEventListener('visibilitychange', flushOnVisibilityChange);
      window.removeEventListener('focus', flushOnWakeFocus);
      window.removeEventListener('pageshow', flushOnWakeFocus);
      window.removeEventListener('pagehide', flushOnPageHide);
      window.removeEventListener('beforeunload', flushOnPageHide);
      window.removeEventListener('online', flushOnOnline);
    };
  
}

export function runAppEffect_10(fnCtx: Record<string, any> & {
  notebooks: Notebook[];
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
}): void | (() => void) {
  const {
    checkedLegacyImgIdsRef,
    currentUser,
    hasCompletedInitialCloudLoadRef,
    notebooks,
    setNotebooks
  } = fnCtx;

    if (currentUser && !hasCompletedInitialCloudLoadRef.current) return;
    for (const nb of notebooks) {
      for (const p of nb.pages || []) {
        for (const im of p.images || []) {
          if (
            im.dataUrl &&
            im.dataUrl.startsWith('data:image/png') &&
            im.dataUrl.length > 150000 &&
            !checkedLegacyImgIdsRef.current.has(im.id)
          ) {
            checkedLegacyImgIdsRef.current.add(im.id);
            const targetNbId = nb.id;
            const targetPageId = p.id;
            const targetImgId = im.id;
            const srcUrl = im.dataUrl;
            const imgEl = new Image();
            imgEl.onload = () => {
              try {
                const maxDim = 1350;
                const scale = Math.min(1, maxDim / Math.max(1, imgEl.naturalWidth || 1, imgEl.naturalHeight || 1));
                const c = document.createElement('canvas');
                c.width = Math.max(1, Math.round((imgEl.naturalWidth || 400) * scale));
                c.height = Math.max(1, Math.round((imgEl.naturalHeight || 400) * scale));
                const ctx = c.getContext('2d');
                if (!ctx) return;
                ctx.drawImage(imgEl, 0, 0, c.width, c.height);
                void import('../utils/image/imageSegmentationAndSobel').then(
                  ({ encodeCanvasOptimizedDataUrl }) => {
                    try {
                      const optUrl = encodeCanvasOptimizedDataUrl(c);
                      if (optUrl.length < srcUrl.length * 0.75) {
                        setNotebooks((prev) =>
                          prev.map((n) =>
                            n.id !== targetNbId
                              ? n
                              : {
                                  ...n,
                                  pages: n.pages.map((pg) =>
                                    pg.id !== targetPageId
                                      ? pg
                                      : {
                                          ...pg,
                                          images: (pg.images || []).map((imgItem) =>
                                            imgItem.id !== targetImgId
                                              ? imgItem
                                              : {
                                                  ...imgItem,
                                                  dataUrl: optUrl,
                                                  originalDataUrl:
                                                    imgItem.originalDataUrl &&
                                                    !imgItem.originalDataUrl.startsWith('data:')
                                                      ? imgItem.originalDataUrl
                                                      : undefined,
                                                }
                                          ),
                                        }
                                  ),
                                }
                          )
                        );
                      }
                    } catch {
                      // ignore
                    }
                  }
                );
              } catch {
                // ignore
              }
            };
            imgEl.src = srcUrl;
          }
        }
      }
    }
  
}

export function runAppEffect_11(fnCtx: Record<string, any> & {
  notebooks: Notebook[];
}): void | (() => void) {
  const {
    cloudInitialLoaded,
    currentUser,
    driveAccessToken,
    handleSyncFolderTreeToGoogleDrive,
    hasLoadedIndexedDbRef,
    hasResumedPendingFolderSyncRef,
    notebooks,
    setSyncingDriveFolderPath
  } = fnCtx;

    if (hasResumedPendingFolderSyncRef.current) return;
    if (!driveAccessToken) return;
    let parsed: {
      folderPath?: string;
      completedFolderPaths?: string[];
      completedNotebookIds?: string[];
      updatedAt?: number;
    } | null = null;
    try {
      const raw = localStorage.getItem('bestnotes_pending_drive_folder_sync_v1');
      if (!raw) return;
      parsed = JSON.parse(raw);
    } catch {
      return;
    }
    if (
      !parsed ||
      typeof parsed.folderPath !== 'string' ||
      !parsed.folderPath.trim() ||
      typeof parsed.updatedAt !== 'number' ||
      Date.now() - parsed.updatedAt >= 15 * 60 * 1000
    ) {
      try {
        localStorage.removeItem('bestnotes_pending_drive_folder_sync_v1');
      } catch {
        // ignore
      }
      setSyncingDriveFolderPath(null);
      return;
    }

    // Wait for Auth + IndexedDB / Cloud notebooks & folders to hydrate before resuming
    let expectsLoggedInUser = false;
    try {
      expectsLoggedInUser = localStorage.getItem(AUTH_FLAG_STORAGE_KEY) === 'true';
    } catch {
      // ignore
    }
    if (expectsLoggedInUser && (!currentUser || (!cloudInitialLoaded && !hasLoadedIndexedDbRef.current))) {
      return;
    }
    const delayMs = notebooks.length > 0 ? 500 : 1800;
    const targetPath = parsed.folderPath.trim();
    const resumeFolders = Array.isArray(parsed.completedFolderPaths)
      ? parsed.completedFolderPaths
      : [];
    const resumeNotebooks = Array.isArray(parsed.completedNotebookIds)
      ? parsed.completedNotebookIds
      : [];

    const timer = window.setTimeout(() => {
      if (hasResumedPendingFolderSyncRef.current) return;
      hasResumedPendingFolderSyncRef.current = true;
      void handleSyncFolderTreeToGoogleDrive(targetPath, {
        completedFolderPaths: resumeFolders,
        completedNotebookIds: resumeNotebooks,
        isAutoResume: true,
      });
    }, delayMs);

    return () => window.clearTimeout(timer);
  
}

export function runAppEffect_12(fnCtx: Record<string, any> & {
  notebooks: Notebook[];
  notebooksRef: React.MutableRefObject<Notebook[]>;
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
}): void | (() => void) {
  const {
    allRemotePrimaryIdsRef,
    currentUser,
    deletedCloudNotebooks,
    hasCompletedInitialCloudLoadRef,
    hasLoadedIndexedDbRef,
    notebooks,
    notebooksRef,
    pushNotebookToCloudTracked,
    setNotebooks
  } = fnCtx;

    if (!currentUser || !hasLoadedIndexedDbRef.current || !hasCompletedInitialCloudLoadRef.current) {
      return;
    }
    const seedKey = 'bestnotes_volcano_seeded_v1';
    try {
      const status = localStorage.getItem(seedKey);
      if (status === 'deleted' || status === 'present') return;
    } catch {
      // ignore
    }
    if (allRemotePrimaryIdsRef.current.has(VOLCANO_NOTEBOOK_ID)) {
      return;
    }
    if (deletedCloudNotebooks.some((n: any) => n.id === VOLCANO_NOTEBOOK_ID)) {
      return;
    }

    const existingVolcano = notebooks.find(
      (n) =>
        n.id === VOLCANO_NOTEBOOK_ID ||
        normalizeGreekSearchText(n.title || '').includes('ηφαιστει')
    );
    const waterCycleNb = notebooks.find((n) => {
      const norm = normalizeGreekSearchText(n.title || '');
      return norm.includes('κυκλ') && norm.includes('νερ');
    });
    if (!waterCycleNb && !existingVolcano) {
      return;
    }

    if (existingVolcano) {
      try {
        localStorage.setItem(seedKey, 'present');
      } catch {
        // ignore
      }
      if (
        existingVolcano.id === VOLCANO_NOTEBOOK_ID &&
        !existingVolcano.folder &&
        waterCycleNb?.folder
      ) {
        const updatedVolcano = {
          ...existingVolcano,
          folder: waterCycleNb.folder,
          updatedAt: existingVolcano.updatedAt || '2026-11-04T18:00:00.000Z',
        };
        setNotebooks((prev) =>
          prev.map((n) => (n.id === VOLCANO_NOTEBOOK_ID ? updatedVolcano : n))
        );
        if (currentUser) {
          pushNotebookToCloudTracked(currentUser.uid, updatedVolcano);
        }
      }
      return;
    }

    const timer = window.setTimeout(async () => {
      if (currentUser && (!hasLoadedIndexedDbRef.current || !hasCompletedInitialCloudLoadRef.current)) {
        return;
      }
      if (allRemotePrimaryIdsRef.current.has(VOLCANO_NOTEBOOK_ID)) return;
      try {
        const status = localStorage.getItem(seedKey);
        if (status === 'deleted' || status === 'present') return;
      } catch {
        // ignore
      }
      const curList = notebooksRef.current;
      if (
        curList.some(
          (n) =>
            n.id === VOLCANO_NOTEBOOK_ID ||
            normalizeGreekSearchText(n.title || '').includes('ηφαιστει')
        )
      ) {
        return;
      }
      const wc = curList.find((n) => {
        const norm = normalizeGreekSearchText(n.title || '');
        return norm.includes('κυκλ') && norm.includes('νερ');
      });
      const { buildVolcanoCreationNotebook } = await import('../data/seeds');
      const volcanoNb = buildVolcanoCreationNotebook(wc?.folder || '');
      try {
        localStorage.setItem(seedKey, 'present');
      } catch {
        // ignore
      }
      setNotebooks((prev) => {
        if (prev.some((n) => n.id === VOLCANO_NOTEBOOK_ID)) return prev;
        return [volcanoNb, ...prev];
      });
      if (currentUser) {
        pushNotebookToCloudTracked(currentUser.uid, volcanoNb);
      }
    }, 900);

    return () => window.clearTimeout(timer);
  
}

export function runAppEffect_13(fnCtx: Record<string, any> & {
  notebooks: Notebook[];
  notebooksRef: React.MutableRefObject<Notebook[]>;
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
}): void | (() => void) {
  const {
    allRemotePrimaryIdsRef,
    currentUser,
    deletedCloudNotebooks,
    hasCompletedInitialCloudLoadRef,
    hasLoadedIndexedDbRef,
    notebooks,
    notebooksRef,
    pushNotebookToCloudTracked,
    setNotebooks
  } = fnCtx;

    if (!currentUser || !hasLoadedIndexedDbRef.current || !hasCompletedInitialCloudLoadRef.current) {
      return;
    }
    const hasWaterCycle = notebooks.some((n) => {
      const norm = normalizeGreekSearchText(n.title || '');
      return norm.includes('κυκλ') && norm.includes('νερ');
    });
    if (!hasWaterCycle) {
      return;
    }
    const seedSpecs = [
      { id: PHOTOSYNTHESIS_NOTEBOOK_ID, seedKey: 'bestnotes_photosynthesis_seeded_v1' },
      { id: ACIDS_NOTEBOOK_ID, seedKey: 'bestnotes_acids_seeded_v1' },
      { id: BASES_NOTEBOOK_ID, seedKey: 'bestnotes_bases_seeded_v1' },
      { id: WEIGHT_NOTEBOOK_ID, seedKey: 'bestnotes_weight_seeded_v1' },
      { id: WATER_PHASES_NOTEBOOK_ID, seedKey: 'bestnotes_water_phases_seeded_v1' },
      { id: DAVINCI_NOTEBOOK_ID, seedKey: 'bestnotes_davinci_seeded_v1' },
      { id: EINSTEIN_NOTEBOOK_ID, seedKey: 'bestnotes_einstein_seeded_v1' },
      { id: WATER_CHEMISTRY_NOTEBOOK_ID, seedKey: 'bestnotes_water_chemistry_seeded_v1' },
      { id: WATER_PHASE_CHANGES_NOTEBOOK_ID, seedKey: 'bestnotes_water_phase_changes_seeded_v1' },
      { id: CELL_BIOLOGY_NOTEBOOK_ID, seedKey: 'bestnotes_cell_biology_seeded_v1' },
      { id: ELECTRICAL_RESISTANCE_NOTEBOOK_ID, seedKey: 'bestnotes_electrical_resistance_seeded_v1' },
      { id: ELECTRIC_CIRCUIT_NOTEBOOK_ID, seedKey: 'bestnotes_electric_circuit_seeded_v1' },
      { id: CONDUCTORS_CURRENT_NOTEBOOK_ID, seedKey: 'bestnotes_conductors_current_seeded_v1' },
    ];

    const missingSpecs = seedSpecs.filter((spec) => {
      if (allRemotePrimaryIdsRef.current.has(spec.id)) return false;
      try {
        const status = localStorage.getItem(spec.seedKey);
        if (status === 'deleted' || status === 'present') return false;
      } catch {
        // ignore
      }
      if (deletedCloudNotebooks.some((n: any) => n.id === spec.id)) return false;
      if (notebooks.some((n) => n.id === spec.id)) {
        try {
          localStorage.setItem(spec.seedKey, 'present');
        } catch {
          // ignore
        }
        return false;
      }
      return true;
    });

    if (missingSpecs.length === 0) return;

    const timer = window.setTimeout(async () => {
      if (currentUser && (!hasLoadedIndexedDbRef.current || !hasCompletedInitialCloudLoadRef.current)) {
        return;
      }
      const curList = notebooksRef.current;
      const wc = curList.find((n) => {
        const norm = normalizeGreekSearchText(n.title || '');
        return norm.includes('κυκλ') && norm.includes('νερ');
      });
      const defaultFolder = wc?.folder || '';
      const seedsMod = await import('../data/seeds');
      const buildersById: Record<string, (folder: string) => Notebook> = {
        [PHOTOSYNTHESIS_NOTEBOOK_ID]: seedsMod.buildPhotosynthesisNotebook,
        [ACIDS_NOTEBOOK_ID]: seedsMod.buildAcidsNotebook,
        [BASES_NOTEBOOK_ID]: seedsMod.buildBasesNotebook,
        [WEIGHT_NOTEBOOK_ID]: seedsMod.buildWeightMeasurementNotebook,
        [WATER_PHASES_NOTEBOOK_ID]: seedsMod.buildWaterPhasesNotebook,
        [DAVINCI_NOTEBOOK_ID]: () => seedsMod.buildDaVinciNotebook('Γενικά'),
        [EINSTEIN_NOTEBOOK_ID]: () => seedsMod.buildEinsteinNotebook('Γενικά'),
        [WATER_CHEMISTRY_NOTEBOOK_ID]: seedsMod.buildWaterChemistryNotebook,
        [WATER_PHASE_CHANGES_NOTEBOOK_ID]: seedsMod.buildWaterPhaseChangesNotebook,
        [CELL_BIOLOGY_NOTEBOOK_ID]: seedsMod.buildCellBiologyNotebook,
        [ELECTRICAL_RESISTANCE_NOTEBOOK_ID]: seedsMod.buildElectricalResistanceNotebook,
        [ELECTRIC_CIRCUIT_NOTEBOOK_ID]: seedsMod.buildElectricCircuitNotebook,
        [CONDUCTORS_CURRENT_NOTEBOOK_ID]: seedsMod.buildConductorsAndCurrentNotebook,
      };
      const created: Notebook[] = [];

      for (const spec of missingSpecs) {
        if (allRemotePrimaryIdsRef.current.has(spec.id)) continue;
        try {
          const status = localStorage.getItem(spec.seedKey);
          if (status === 'deleted' || status === 'present') continue;
        } catch {
          // ignore
        }
        if (curList.some((n) => n.id === spec.id)) continue;
        const builder = buildersById[spec.id];
        if (!builder) continue;
        const nb = builder(defaultFolder);
        try {
          localStorage.setItem(spec.seedKey, 'present');
        } catch {
          // ignore
        }
        created.push(nb);
      }

      if (created.length === 0) return;

      setNotebooks((prev) => {
        const fresh = created.filter((nb) => !prev.some((p) => p.id === nb.id));
        if (fresh.length === 0) return prev;
        return [...fresh, ...prev];
      });

      if (currentUser) {
        for (const nb of created) {
          pushNotebookToCloudTracked(currentUser.uid, nb);
        }
      }
    }, 950);

    return () => window.clearTimeout(timer);
  
}

export function runAppEffect_14(fnCtx: Record<string, any> & {
  notebooks: Notebook[];
}): void | (() => void) {
  const {
    canUseGoogleDriveSyncRef,
    driveAccessToken,
    driveAutoSyncIntervalMin,
    driveOfflineLinked,
    getCurrentSmartDriveSyncSlotKey,
    hasPendingDrivePdfSyncRef,
    lastDriveAutoSyncAt,
    lastDriveScheduledSlotRef,
    notebooks,
    performAllNotebooksDrivePdfSync,
    performDrivePdfSync,
    secondsToNextDrivePdfSyncRef
  } = fnCtx;

    const INCREMENTAL_DRIVE_SYNC_INTERVAL_MS = 30 * 60 * 1000; // 30 minutes
    let lastIncrementalDriveSyncAt = lastDriveAutoSyncAt || Date.now();
    let scheduleCheckCooldownSec = 60;

    const interval = window.setInterval(() => {
      // Google Drive PDF Sync (/BestNotes):
      //    a) Incremental sync every 30 minutes after editing the active note
      //    b) Scheduled automatic full sync:
      //       - Smart Schedule (-1): 08:00, 09:00, 10:00, 11:00, 12:00, 13:00, 14:00 (1h), then 16:00, 18:00, 20:00 (2h)
      //       - Fixed Interval (30/60/120/240 min)
      if (!canUseGoogleDriveSyncRef.current) return;

      if (secondsToNextDrivePdfSyncRef.current > 0) {
        secondsToNextDrivePdfSyncRef.current -= 1;
      }
      scheduleCheckCooldownSec -= 1;

      if (scheduleCheckCooldownSec > 0 && secondsToNextDrivePdfSyncRef.current > 0) {
        return;
      }
      if (scheduleCheckCooldownSec <= 0) {
        scheduleCheckCooldownSec = 60;
      }

      let isScheduledDue = false;
      let pendingSlotKey: string | null = null;

      if (driveAutoSyncIntervalMin === -1 && notebooks.length > 0) {
        const curSlot = getCurrentSmartDriveSyncSlotKey(new Date());
        if (curSlot && curSlot !== lastDriveScheduledSlotRef.current) {
          isScheduledDue = true;
          pendingSlotKey = curSlot;
        }
      } else if (driveAutoSyncIntervalMin > 0 && notebooks.length > 0) {
        const intervalMs = Math.max(15, driveAutoSyncIntervalMin) * 60 * 1000;
        isScheduledDue = Date.now() - lastDriveAutoSyncAt >= intervalMs;
      }

      const isIncrementalDue =
        hasPendingDrivePdfSyncRef.current &&
        secondsToNextDrivePdfSyncRef.current <= 0 &&
        Date.now() - lastIncrementalDriveSyncAt >= INCREMENTAL_DRIVE_SYNC_INTERVAL_MS;

      if ((driveAccessToken || driveOfflineLinked) && (isScheduledDue || isIncrementalDue)) {
        hasPendingDrivePdfSyncRef.current = false;
        lastIncrementalDriveSyncAt = Date.now();
        secondsToNextDrivePdfSyncRef.current = 1800;
        if (isScheduledDue) {
          if (pendingSlotKey) {
            lastDriveScheduledSlotRef.current = pendingSlotKey;
            try {
              localStorage.setItem('bestnotes_drive_last_slot_v1', pendingSlotKey);
            } catch {
              // ignore
            }
          }
          void performAllNotebooksDrivePdfSync(undefined, true);
        } else {
          void performDrivePdfSync(false);
        }
      }
    }, 1000);
    return () => clearInterval(interval);
  
}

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
      if (el.isContentEditable || el.closest('[contenteditable="true"]')) return true;
      if (el.tagName === 'TEXTAREA') {
        // Canvas text boxes are controlled React textareas where native browser undo breaks;
        // let our own Undo/Redo stack handle Cmd+Z inside canvas text boxes!
        if (el.closest('[data-text-id]')) return false;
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

export function runAppEffect_18(fnCtx: Record<string, any> & {
  activeNotebookLiveRef: React.MutableRefObject<Notebook>;
}): void | (() => void) {
  const {
    activeNotebookLiveRef,
    activePageIndexLiveRef,
    gravityBodiesRef,
    gravityConfigRef,
    gravityElapsedSecRef,
    gravityGraphSamplesRef,
    gravityHiddenStrokeIdsRef,
    gravityOffsetsRef,
    gravitySegmentsRef,
    gravityStepHistoryRef,
    isGravityRunning,
    liveTvSenderRef,
    renderStaticSceneRef,
    setGravityEnergyStats,
    setGravityStepMeta,
    setIsGravityRunning,
    showSimulationPanel,
    simActiveCategory
  } = fnCtx;

    if (!isGravityRunning || !showSimulationPanel || simActiveCategory !== 'gravity') return;
    let rafId = 0;
    let cancelled = false;
    let lastTs = performance.now();
    let lastUiTs = 0;
    let outOfBoundsSinceMs: number | null = null;

    let gravityEngCached: Awaited<ReturnType<typeof loadGravityEngine>> | null = null;
    void loadGravityEngine().then((gravityEng) => {
      if (cancelled) return;
      gravityEngCached = gravityEng;
      if (gravityStepHistoryRef?.current && gravityStepHistoryRef.current.snapshots.length === 0) {
        gravityEng.recordGravitySnapshot(
          gravityStepHistoryRef.current,
          gravityBodiesRef.current,
          gravityElapsedSecRef?.current ?? 0,
          gravityGraphSamplesRef?.current ?? [],
          true
        );
      }
      lastTs = performance.now();
      const tick = (now: number) => {
        if (cancelled) return;
        const dtSec = Math.min(0.033, Math.max(0.001, (now - lastTs) / 1000));
        lastTs = now;
        const curPage =
          activeNotebookLiveRef.current.pages[activePageIndexLiveRef.current] ||
          activeNotebookLiveRef.current.pages[0];
        const pW = curPage ? getPageLogicalWidth(curPage) : 794;
        const pH = curPage ? getPageLogicalHeight(curPage) : 1123;

        gravityEng.stepGravityScene(
          gravityBodiesRef.current,
          gravitySegmentsRef.current,
          gravityConfigRef.current,
          dtSec,
          pW,
          pH
        );

        // Record live telemetry sample for Mechanics transparent graphs (x-t, u-t, K/U-t)
        if (gravityElapsedSecRef && gravityGraphSamplesRef) {
          gravityElapsedSecRef.current += dtSec;
          const samplesArr = gravityGraphSamplesRef.current;
          const prevSample = samplesArr.length > 0 ? samplesArr[samplesArr.length - 1] : null;
          if (!prevSample || gravityElapsedSecRef.current - prevSample.t >= 0.025) {
            const eStats = gravityEng.computeGravityEnergyStats(
              gravityBodiesRef.current,
              gravitySegmentsRef.current,
              gravityConfigRef.current,
              pH
            );
            samplesArr.push(
              gravityEng.sampleGravityGraphPoint(
                gravityBodiesRef.current,
                eStats.kineticJ,
                eStats.potentialJ,
                gravityElapsedSecRef.current,
                gravitySegmentsRef.current,
                eStats.refFloorY
              )
            );
            if (samplesArr.length > 900) {
              samplesArr.splice(0, samplesArr.length - 900);
            }
          }
          if (gravityStepHistoryRef?.current) {
            gravityEng.recordGravitySnapshot(
              gravityStepHistoryRef.current,
              gravityBodiesRef.current,
              gravityElapsedSecRef.current,
              samplesArr,
              false
            );
          }
        }

        const offsets = gravityOffsetsRef.current;
        offsets.clear();
        let hasDynamicBody = false;
        let allDynamicOutOfPage = true;
        let allDynamicAtRest = true;
        for (const b of gravityBodiesRef.current) {
          if (!b.pinned) {
            hasDynamicBody = true;
            if (!b.onGround || (b.restSeconds ?? 0) < 0.75) {
              allDynamicAtRest = false;
            }
            const halfW = b.shapeKind === 'ball' ? b.radius : b.halfW;
            const halfH = b.shapeKind === 'ball' ? b.radius : b.halfH;
            const isOutsidePage =
              b.cx + halfW < 0 ||
              b.cx - halfW > pW ||
              b.cy + halfH < 0 ||
              b.cy - halfH > pH;
            if (!isOutsidePage) {
              allDynamicOutOfPage = false;
            }

            const dx = b.cx - b.initCx;
            const dy = b.cy - b.initCy;
            const dAngle =
              b.shapeKind === 'box' ? (b.angle ?? b.initAngle ?? 0) - (b.initAngle ?? 0) : 0;
            offsets.set(b.strokeId, {
              dx,
              dy,
              dAngle,
              pivotX: b.initCx,
              pivotY: b.initCy,
            });
            if (b.pushers && b.pushers.length > 0) {
              for (const p of b.pushers) {
                offsets.set(p.strokeId, { dx, dy });
              }
            }
          }
        }

        renderStaticSceneRef.current();
        if (liveTvSenderRef?.current) {
          liveTvSenderRef.current.sendGravityOffsets(
            Array.from(offsets.entries()),
            gravityHiddenStrokeIdsRef?.current
              ? Array.from(gravityHiddenStrokeIdsRef.current)
              : undefined
          );
        }

        // Auto-pause cleanly once all dynamic bodies have come to complete rest (friction / drag / inelastic stop)
        if (hasDynamicBody && allDynamicAtRest) {
          for (const b of gravityBodiesRef.current) {
            if (!b.pinned) {
              b.vx = 0;
              b.vy = 0;
              b.trail = [{ x: b.cx, y: b.cy }];
            }
          }
          setGravityEnergyStats(
            gravityEng.computeGravityEnergyStats(
              gravityBodiesRef.current,
              gravitySegmentsRef.current,
              gravityConfigRef.current,
              pH
            )
          );
          renderStaticSceneRef.current();
          cancelled = true;
          setIsGravityRunning(false);
          return;
        }

        // Auto-pause 1 second after all dynamic bodies have exited the page bounds
        if (hasDynamicBody && allDynamicOutOfPage) {
          if (outOfBoundsSinceMs === null) {
            outOfBoundsSinceMs = now;
          } else if (now - outOfBoundsSinceMs >= 1000) {
            setGravityEnergyStats(
              gravityEng.computeGravityEnergyStats(
                gravityBodiesRef.current,
                gravitySegmentsRef.current,
                gravityConfigRef.current,
                pH
              )
            );
            cancelled = true;
            setIsGravityRunning(false);
            return;
          }
        } else {
          outOfBoundsSinceMs = null;
        }

        if (now - lastUiTs >= 70) {
          lastUiTs = now;
          setGravityEnergyStats(
            gravityEng.computeGravityEnergyStats(
              gravityBodiesRef.current,
              gravitySegmentsRef.current,
              gravityConfigRef.current,
              pH
            )
          );
        }

        rafId = window.requestAnimationFrame(tick);
      };

      rafId = window.requestAnimationFrame(tick);
    });
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      if (gravityEngCached && gravityStepHistoryRef?.current && gravityBodiesRef.current.length > 0) {
        gravityEngCached.recordGravitySnapshot(
          gravityStepHistoryRef.current,
          gravityBodiesRef.current,
          gravityElapsedSecRef?.current ?? 0,
          gravityGraphSamplesRef?.current ?? [],
          true
        );
        setGravityStepMeta?.({
          elapsedSec: gravityElapsedSecRef?.current ?? 0,
          canStepBack: gravityStepHistoryRef.current.cursorIdx > 0,
        });
      }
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

export function runAppEffect_20(fnCtx: Record<string, any> & {
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
}): void | (() => void) {
  const {
    activeLayerId,
    editingTextId,
    hasExternalFocusSinceInternalCopyRef,
    insertImageDataUrlOnPage,
    internalClipboardRef,
    lastLassoEmptyTapPtRef,
    lastPasteHandledAtRef,
    pasteFromInternalClipboard,
    setSelectedTextId,
    showMathModal,
    showToast,
    strokeColor,
    updateActivePage,
    viewMode
  } = fnCtx;

    const onWindowBlur = () => {
      hasExternalFocusSinceInternalCopyRef.current = true;
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        hasExternalFocusSinceInternalCopyRef.current = true;
      }
    };
    window.addEventListener('blur', onWindowBlur);
    document.addEventListener('visibilitychange', onVisibilityChange);

    const onWindowPaste = (e: ClipboardEvent) => {
      if (viewMode !== 'editor' || editingTextId !== null || showMathModal) return;
      const target = e.target as HTMLElement | null;
      const isBgPasteSink = Boolean(target?.getAttribute?.('data-bg-paste-sink') === 'true');
      if (
        target &&
        !isBgPasteSink &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable ||
          target.closest('[contenteditable="true"]'))
      ) {
        return;
      }

      const cleanupBgSink = () => {
        if (isBgPasteSink && target) {
          target.innerHTML = '';
          try {
            target.blur();
          } catch {
            // ignore
          }
        }
      };

      // 0. If the native paste event carries ANY external payload (image, file, HTML <img>, URI, or non-marker text),
      //    the system clipboard is newer than our internal copy → mark the internal clipboard as stale so the
      //    toolbar Paste button won't later resurrect an old internal object (iPad Chrome often skips blur/visibility events
      //    when switching tabs, so this is the reliable signal there).
      {
        const cdPeek = e.clipboardData;
        const peekPlain = (cdPeek?.getData('text/plain') || '').trim();
        const ownPngLen = internalClipboardRef.current?.copiedPngByteLength;
        const ownPlain = internalClipboardRef.current?.copiedPlainText;
        let hasExternalPayload = Boolean(
          (cdPeek?.getData('text/uri-list') || '').trim() ||
            /<img[^>]+src=/i.test(cdPeek?.getData('text/html') || '') ||
            (peekPlain &&
              peekPlain !== '__EXPLAINBOARDS_INTERNAL__' &&
              (!ownPlain || peekPlain !== ownPlain))
        );
        if (!hasExternalPayload && cdPeek?.files && cdPeek.files.length > 0) {
          for (let i = 0; i < cdPeek.files.length; i++) {
            const f = cdPeek.files[i];
            if (!(ownPngLen && f.type === 'image/png' && f.size === ownPngLen)) {
              hasExternalPayload = true;
              break;
            }
          }
        }
        if (!hasExternalPayload && cdPeek?.items) {
          for (let i = 0; i < cdPeek.items.length; i++) {
            if (cdPeek.items[i].type.startsWith('image/')) {
              const f = cdPeek.items[i].getAsFile();
              if (!(ownPngLen && cdPeek.items[i].type === 'image/png' && f && f.size === ownPngLen)) {
                hasExternalPayload = true;
                break;
              }
            }
          }
        }
        if (hasExternalPayload) {
          hasExternalFocusSinceInternalCopyRef.current = true;
          if (internalClipboardRef.current?.wasCut) {
            internalClipboardRef.current = { ...internalClipboardRef.current, wasCut: false };
          }
        }
      }

      // 1. Check clipboardData.items for image/* (prefer browser-decodable formats over image/tiff)
      const items = e.clipboardData?.items;
      if (items) {
        const preferredOrder = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml'];
        const imgItems: DataTransferItem[] = [];
        for (let i = 0; i < items.length; i++) {
          if (items[i].type.startsWith('image/')) imgItems.push(items[i]);
        }
        imgItems.sort((a, b) => {
          const ia = preferredOrder.indexOf(a.type);
          const ib = preferredOrder.indexOf(b.type);
          return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
        });
        for (const item of imgItems) {
          const file = item.getAsFile();
          if (file && file.size > 0) {
            e.preventDefault();
            lastPasteHandledAtRef.current = performance.now();
            cleanupBgSink();
            if (
              item.type === 'image/png' &&
              internalClipboardRef.current?.copiedPngByteLength &&
              file.size === internalClipboardRef.current.copiedPngByteLength &&
              pasteFromInternalClipboard()
            ) {
              return;
            }
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result === 'string') {
                insertImageDataUrlOnPage(reader.result);
              }
            };
            reader.readAsDataURL(file);
            return;
          }
        }
      }

      // 2. Check clipboardData.files for image files (e.g. Finder / Desktop file copy)
      const files = e.clipboardData?.files;
      if (files && files.length > 0) {
        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          if (file.type.startsWith('image/') && file.size > 0) {
            e.preventDefault();
            lastPasteHandledAtRef.current = performance.now();
            cleanupBgSink();
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result === 'string') {
                insertImageDataUrlOnPage(reader.result);
              }
            };
            reader.readAsDataURL(file);
            return;
          }
        }
      }

      // 3. Check HTML clipboard for <img src="...">
      const htmlData = e.clipboardData?.getData('text/html');
      if (htmlData) {
        const imgSrcMatch = htmlData.match(/<img[^>]+src=["']([^"']+)["']/i);
        const decodedSrc = imgSrcMatch?.[1]?.replace(/&amp;/g, '&');
        if (decodedSrc && /^(?:data:image\/|https?:\/\/|blob:)/i.test(decodedSrc)) {
          e.preventDefault();
          lastPasteHandledAtRef.current = performance.now();
          cleanupBgSink();
          insertImageDataUrlOnPage(decodedSrc);
          return;
        }
      }

      // 3B. Check text/uri-list (commonly populated by iPad Safari/Chrome on Copy Image)
      const uriList = e.clipboardData?.getData('text/uri-list');
      if (uriList) {
        const uriLine = uriList
          .split(/\r?\n/)
          .map((l) => l.trim())
          .find((l) => l && !l.startsWith('#'));
        if (uriLine && /^(?:data:image\/|https?:\/\/|blob:)/i.test(uriLine)) {
          e.preventDefault();
          lastPasteHandledAtRef.current = performance.now();
          cleanupBgSink();
          insertImageDataUrlOnPage(uriLine);
          return;
        }
      }

      // 4. Check plain text from external copy BEFORE internalClipboardRef so external copies from other apps always win!
      const plainTxt = (e.clipboardData?.getData('text/plain') || '').trim();
      if (plainTxt && plainTxt !== '__EXPLAINBOARDS_INTERNAL__') {
        e.preventDefault();
        lastPasteHandledAtRef.current = performance.now();
        cleanupBgSink();
        if (/^data:image\//i.test(plainTxt) || /^https?:\/\/\S+\.(?:png|jpe?g|webp|gif|svg)(?:\?\S*)?$/i.test(plainTxt)) {
          insertImageDataUrlOnPage(plainTxt);
          return;
        }
        const tapPt = lastLassoEmptyTapPtRef.current;
        const newTxt: TextObject = {
          id: `txt-${Date.now()}`,
          x: tapPt ? Math.max(12, Math.round(tapPt.x - 40)) : 160,
          y: tapPt ? Math.max(12, Math.round(tapPt.y - 16)) : 200,
          text: plainTxt,
          color: strokeColor,
          fontSize: 18,
          layerId: activeLayerId,
        };
        updateActivePage((page) => ({ ...page, texts: [...(page.texts || []), newTxt] }));
        setSelectedTextId(newTxt.id);
        showToast('📥 Επικόλληση κειμένου από το πρόχειρο!');
        return;
      }

      // 4B. If iOS WebKit inserts a pasted <img> directly into the invisible background paste sink DOM, harvest it cleanly
      if (isBgPasteSink && target) {
        window.setTimeout(() => {
          const domImg = target.querySelector('img');
          if (domImg && domImg.src) {
            lastPasteHandledAtRef.current = performance.now();
            const src = domImg.src.replace(/&amp;/g, '&');
            cleanupBgSink();
            insertImageDataUrlOnPage(src);
            return;
          }
          cleanupBgSink();
        }, 25);
        return;
      }

      // 5. Internal ExplainBoards Clipboard
      if (internalClipboardRef.current) {
        e.preventDefault();
        lastPasteHandledAtRef.current = performance.now();
        cleanupBgSink();
        pasteFromInternalClipboard();
        return;
      }
      cleanupBgSink();
    };
    window.addEventListener('paste', onWindowPaste);
    return () => {
      window.removeEventListener('paste', onWindowPaste);
      window.removeEventListener('blur', onWindowBlur);
      document.removeEventListener('visibilitychange', onVisibilityChange);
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

export function runAppEffect_22(fnCtx: Record<string, any> & {
  activePage: NotePage;
  getStrokeBounds: (stroke: StrokeObject) => { minX: number; minY: number; maxX: number; maxY: number };
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
}): void | (() => void) {
  const {
    activePage,
    applySpringSimParametersToStrokes,
    computeEquilibriumLengthPx,
    getReferenceNaturalLengthPxForSpring,
    getSpringTerminalsAndWidthVec,
    getStrokeBounds,
    getValidSpringSims,
    getWeightChainIds,
    isDrawingRef,
    isSpringSimulating,
    scaleAndMoveMassStrokeToBox,
    springSettleAnim,
    updateActivePage
  } = fnCtx;

    if (isSpringSimulating || springSettleAnim || isDrawingRef.current) return;
    const sims = getValidSpringSims(activePage);
    if (
      sims.length === 0 &&
      !activePage.strokes.some((s) => s.shapeType === 'hooked-weight')
    ) {
      return;
    }
    const hasOversizedHookedWeight = activePage.strokes.some((s) => {
      if (s.shapeType !== 'hooked-weight') return false;
      const b = getStrokeBounds(s);
      return Math.abs(b.maxX - b.minX - 25) > 1.5 || Math.abs(b.maxY - b.minY - 48) > 1.5;
    });
    const needsSimSync = sims.some((sm: any) => {
      if (sm.showAmplitudeLines) return false;
      const eqSp = activePage.strokes.find((s) => s.id === sm.eqSpringStrokeId);
      const massSt = activePage.strokes.find((s) => s.id === sm.massStrokeId);
      if (!eqSp || !massSt) return false;
      const chainCount = getWeightChainIds(activePage, sm.massStrokeId).length;
      if (chainCount <= 0) return false;
      const expectedMass = chainCount * 1.0;
      const spInfo = getSpringTerminalsAndWidthVec(eqSp);
      const fixedPt = sm.fixedEnd === 'start' ? spInfo.startTerm : spInfo.endTerm;
      const freePt = sm.fixedEnd === 'start' ? spInfo.endTerm : spInfo.startTerm;
      const dLen = Math.max(12, spInfo.length);
      const ux = (freePt.x - fixedPt.x) / dLen;
      const uy = (freePt.y - fixedPt.y) / dLen;
      const refNatLen = getReferenceNaturalLengthPxForSpring(
        activePage,
        eqSp.id,
        fixedPt,
        freePt,
        sm.naturalLengthPx
      );
      const expectedEqLen = computeEquilibriumLengthPx(
        refNatLen,
        ux,
        uy,
        expectedMass,
        1.0
      );
      return (
        Math.abs(spInfo.length - expectedEqLen) > 0.5 ||
        Math.abs(sm.naturalLengthPx - refNatLen) > 0.5 ||
        Math.abs(sm.mass - expectedMass) > 0.01 ||
        Math.abs(sm.stiffness - 1.0) > 0.01
      );
    });

    if (!needsSimSync && !hasOversizedHookedWeight) return;

    updateActivePage((page) => {
      let curPage: NotePage = {
        ...page,
        strokes: page.strokes.map((s) => {
          if (s.shapeType !== 'hooked-weight') return s;
          const b = getStrokeBounds(s);
          if (Math.abs(b.maxX - b.minX - 25) <= 1.5 && Math.abs(b.maxY - b.minY - 48) <= 1.5) {
            return s;
          }
          return scaleAndMoveMassStrokeToBox(
            s,
            (b.minX + b.maxX) / 2,
            (b.minY + b.maxY) / 2,
            25,
            48
          );
        }),
      };
      const curActiveId = page.activeSpringSimId;
      for (const sm of getValidSpringSims(curPage)) {
        if (sm.showAmplitudeLines) continue;
        const eqSp = curPage.strokes.find((s) => s.id === sm.eqSpringStrokeId);
        if (!eqSp) continue;
        const chainCount = getWeightChainIds(curPage, sm.massStrokeId).length;
        if (chainCount <= 0) continue;
        const expectedMass = chainCount * 1.0;
        const spInfo = getSpringTerminalsAndWidthVec(eqSp);
        const fixedPt = sm.fixedEnd === 'start' ? spInfo.startTerm : spInfo.endTerm;
        const freePt = sm.fixedEnd === 'start' ? spInfo.endTerm : spInfo.startTerm;
        const refNatLen = getReferenceNaturalLengthPxForSpring(
          curPage,
          eqSp.id,
          fixedPt,
          freePt,
          sm.naturalLengthPx
        );
        curPage = applySpringSimParametersToStrokes(curPage, {
          ...sm,
          naturalLengthPx: refNatLen,
          baseMassWidthPx: 25,
          baseMassHeightPx: 48,
          mass: expectedMass,
          stiffness: 1.0,
        });
      }
      return {
        ...curPage,
        activeSpringSimId: curActiveId || curPage.activeSpringSimId,
      };
    }, false);
  
}

export function runAppEffect_23(fnCtx: Record<string, any> & {
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
}): void | (() => void) {
  const {
    hasHdmiReceiverRef,
    hdmiChannelRef,
    isCleanProjectorMode,
    latestHdmiPayloadRef,
    setActiveNotebookId,
    setActivePageIndex,
    setIsSimulating,
    setNotebooks,
    setSimCircuitSwitchClosed,
    setSimFlowDirection,
    setSimParticleStyle,
    setSimShowDarkWireTrack,
    setSimShowElectrons,
    setSimSpeedMultiplier,
    setViewMode
  } = fnCtx;

    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel('bestnotes_hdmi_live_v1');
    hdmiChannelRef.current = ch;
    if (!isCleanProjectorMode) {
      ch.onmessage = (ev) => {
        const d = ev.data;
        if (d?.type === 'hdmi-ready') {
          hasHdmiReceiverRef.current = true;
          if (latestHdmiPayloadRef.current) {
            ch.postMessage(latestHdmiPayloadRef.current);
          }
        } else if (d?.type === 'hdmi-bye') {
          hasHdmiReceiverRef.current = false;
        }
      };
      // Discover any already-open ?hdmi=1 projector window
      ch.postMessage({ type: 'hdmi-ping' });
    } else {
      ch.onmessage = (ev) => {
        const d = ev.data;
        if (d?.type === 'hdmi-ping') {
          ch.postMessage({ type: 'hdmi-ready' });
          return;
        }
        if (d?.type === 'sync-state') {
          if (d.activeNotebook && d.activeNotebook.id) {
            setNotebooks((prev) => {
              const exists = prev.some((n) => n.id === d.activeNotebook.id);
              return exists
                ? prev.map((n) => (n.id === d.activeNotebook.id ? d.activeNotebook : n))
                : [d.activeNotebook, ...prev];
            });
          }
          if (d.activeNotebookId) setActiveNotebookId(d.activeNotebookId);
          if (typeof d.activePageIndex === 'number') setActivePageIndex(d.activePageIndex);
          if (typeof d.isSimulating === 'boolean') setIsSimulating(d.isSimulating);
          if (typeof d.simCircuitSwitchClosed === 'boolean') {
            setSimCircuitSwitchClosed(d.simCircuitSwitchClosed);
          }
          if (typeof d.simShowElectrons === 'boolean') setSimShowElectrons(d.simShowElectrons);
          if (d.simParticleStyle) setSimParticleStyle(d.simParticleStyle);
          if (d.simFlowDirection) setSimFlowDirection(d.simFlowDirection);
          if (typeof d.simShowDarkWireTrack === 'boolean') {
            setSimShowDarkWireTrack(d.simShowDarkWireTrack);
          }
          if (typeof d.simSpeedMultiplier === 'number') {
            setSimSpeedMultiplier(d.simSpeedMultiplier);
          }
          setViewMode('editor');
        }
      };
      ch.postMessage({ type: 'hdmi-ready' });
    }
    return () => {
      if (isCleanProjectorMode) {
        try {
          ch.postMessage({ type: 'hdmi-bye' });
        } catch {
          // ignore
        }
      }
      hdmiChannelRef.current = null;
      ch.close();
    };
  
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
