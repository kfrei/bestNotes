import type React from 'react';
import type { Notebook } from '../../types/note';

export interface PullAddPageUiState {
  side: 'top' | 'bottom';
  progress: number;
  armed?: boolean;
}

export interface PullToAddPageInternalState {
  rawPullPx: number;
  visualOverscrollPx: number;
  holdRafId: number | null;
  springBackRafId: number | null;
  holdStartMs: number | null;
  didTriggerThisGesture: boolean;
  lastReportedProgress: number;
  lastReportedArmed: boolean;
}

export function createInitialPullToAddPageState(): PullToAddPageInternalState {
  return {
    rawPullPx: 0,
    visualOverscrollPx: 0,
    holdRafId: null,
    springBackRafId: null,
    holdStartMs: null,
    didTriggerThisGesture: false,
    lastReportedProgress: -1,
    lastReportedArmed: false,
  };
}

export function computeBottomMinPanY(
  wsHeight: number,
  totalDocH: number,
  zoom: number,
  isCleanProjectorMode: boolean
): number {
  const topHeaderAllowance = isCleanProjectorMode ? 0 : Math.round(32 * zoom);
  // Account for workspaceRef pt-[98px] (floating Liquid Glass toolbar + sub-bar clearance)
  // plus comfortable bottom breathing room (~56px scaled, min 48px) so the bottom edge of the
  // last page and "+ Σελίδα Μετά" are ALWAYS cleanly visible at any zoom (100%, 123%, 150%+).
  const workspaceTopPad = isCleanProjectorMode ? 0 : 98;
  const bottomFooterAllowance = isCleanProjectorMode
    ? 0
    : workspaceTopPad + Math.max(48, Math.round(56 * zoom));
  const scaledDocH = zoom * totalDocH;
  const maxPanY = topHeaderAllowance;
  return Math.min(maxPanY, wsHeight - scaledDocH - bottomFooterAllowance);
}

export interface PullToAddPageControllerCtx {
  stateRef: React.MutableRefObject<PullToAddPageInternalState>;
  activeNotebookLiveRef: React.MutableRefObject<Notebook>;
  applyPaperTransformDirect: (
    nextZoom: number,
    nextPanX: number,
    nextPanY: number,
    commitReactState?: boolean,
    keepActivePage?: boolean
  ) => void;
  insertPageAtIndexRef: React.MutableRefObject<(insertIdx: number) => void>;
  isCleanProjectorMode: boolean;
  isLightweightDocMode: boolean;
  isMultiPageSpreadEnabledRef: React.MutableRefObject<boolean>;
  isTvReceiverModeRef: React.MutableRefObject<boolean>;
  outsidePanDragRef: React.MutableRefObject<any>;
  panRef: React.MutableRefObject<{ x: number; y: number }>;
  pinchStateRef: React.MutableRefObject<any>;
  setPullAddPageState: React.Dispatch<React.SetStateAction<PullAddPageUiState | null>>;
  totalDocumentHeightRef: React.MutableRefObject<number>;
  workspaceRef: React.MutableRefObject<HTMLDivElement | null>;
  zoomRef: React.MutableRefObject<number>;
  getMultiPageSpreadCols: (zoom: number, spreadEnabled: boolean, pageCount: number) => number;
}

export interface BottomPullUpdateParams {
  mode: 'delta' | 'absolute';
  rawNextPanY: number;
  deltaY?: number;
  zoom: number;
  panX: number;
}

// Tuned for crisp iPadOS 120Hz tactile feel:
// - Peek starts right after pulling past bottom edge (14px)
// - Magnet locks on at 42px and fills quickly over 620ms
// - Soft hysteresis (26px) prevents finger tremor from cancelling fill
const REVEAL_THRESHOLD_PX = 14;
const ARM_THRESHOLD_PX = 42;
const DISARM_THRESHOLD_PX = 26;
const HOLD_DURATION_MS = 620;
const MAX_RUBBER_BAND_PX = 104;
const SPRING_BACK_DURATION_MS = 170;

export function createPullToAddPageController(ctx: PullToAddPageControllerCtx) {
  const {
    stateRef,
    activeNotebookLiveRef,
    applyPaperTransformDirect,
    insertPageAtIndexRef,
    isCleanProjectorMode,
    isLightweightDocMode,
    isMultiPageSpreadEnabledRef,
    isTvReceiverModeRef,
    outsidePanDragRef,
    panRef,
    pinchStateRef,
    setPullAddPageState,
    totalDocumentHeightRef,
    workspaceRef,
    zoomRef,
    getMultiPageSpreadCols,
  } = ctx;

  const cancelHoldRaf = () => {
    const st = stateRef.current;
    if (st.holdRafId !== null) {
      window.cancelAnimationFrame(st.holdRafId);
      st.holdRafId = null;
    }
    st.holdStartMs = null;
  };

  const cancelSpringBackRaf = () => {
    const st = stateRef.current;
    if (st.springBackRafId !== null) {
      window.cancelAnimationFrame(st.springBackRafId);
      st.springBackRafId = null;
    }
  };

  const emitUiState = (next: PullAddPageUiState | null) => {
    const st = stateRef.current;
    if (!next) {
      if (st.lastReportedProgress !== -1 || st.lastReportedArmed) {
        st.lastReportedProgress = -1;
        st.lastReportedArmed = false;
        setPullAddPageState(null);
      }
      return;
    }
    const armed = Boolean(next.armed);
    if (st.lastReportedProgress !== next.progress || st.lastReportedArmed !== armed) {
      st.lastReportedProgress = next.progress;
      st.lastReportedArmed = armed;
      setPullAddPageState({ side: next.side, progress: next.progress, armed });
    }
  };

  const isEligible = (zoom: number): boolean => {
    if (isCleanProjectorMode || isLightweightDocMode || isTvReceiverModeRef.current) {
      return false;
    }
    const pageCount = activeNotebookLiveRef.current?.pages?.length || 1;
    const cols = getMultiPageSpreadCols(zoom, isMultiPageSpreadEnabledRef.current, pageCount);
    return cols <= 1;
  };

  const triggerAddPageAtBottom = () => {
    const st = stateRef.current;
    cancelHoldRaf();
    cancelSpringBackRaf();
    st.didTriggerThisGesture = true;
    st.rawPullPx = 0;
    st.visualOverscrollPx = 0;
    emitUiState(null);

    // End active finger pan/pinch so lifting the finger does not fire momentum after the page jump
    outsidePanDragRef.current = null;
    pinchStateRef.current = null;

    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(12);
      } catch {
        // Ignore browsers without vibration permission
      }
    }

    const pageCount = activeNotebookLiveRef.current?.pages?.length ?? 1;
    insertPageAtIndexRef.current(pageCount);
  };

  const startMagnetHoldLoop = () => {
    const st = stateRef.current;
    if (st.holdRafId !== null) return;
    st.holdStartMs = performance.now();

    const step = (now: number) => {
      const cur = stateRef.current;
      if (cur.holdStartMs === null || cur.didTriggerThisGesture) {
        cur.holdRafId = null;
        return;
      }
      const elapsed = now - cur.holdStartMs;
      const pct = Math.min(100, Math.max(18, Math.round(18 + (elapsed / HOLD_DURATION_MS) * 82)));
      emitUiState({ side: 'bottom', progress: pct, armed: true });

      if (elapsed >= HOLD_DURATION_MS) {
        triggerAddPageAtBottom();
        return;
      }
      cur.holdRafId = window.requestAnimationFrame(step);
    };

    st.holdRafId = window.requestAnimationFrame(step);
  };

  /**
   * Evaluates active finger pull at the bottom edge of the last page.
   * Returns `true` when bottom rubber-band overscroll is active (transform already applied).
   */
  const updateBottomPull = (params: BottomPullUpdateParams): boolean => {
    const { mode, rawNextPanY, deltaY = 0, zoom, panX } = params;
    const st = stateRef.current;

    if (!isEligible(zoom) || st.didTriggerThisGesture) {
      if (st.visualOverscrollPx > 0 || st.rawPullPx > 0 || st.holdRafId !== null) {
        cancelHoldRaf();
        st.rawPullPx = 0;
        st.visualOverscrollPx = 0;
        emitUiState(null);
      }
      return st.didTriggerThisGesture;
    }

    const wsHeight = workspaceRef.current?.clientHeight || window.innerHeight || 820;
    const minPanY = computeBottomMinPanY(
      wsHeight,
      totalDocumentHeightRef.current,
      zoom,
      isCleanProjectorMode
    );

    if (mode === 'delta') {
      if (st.rawPullPx > 0) {
        // Pulling further upward (deltaY < 0) increases tension; moving back down (deltaY > 0) releases it
        st.rawPullPx = Math.max(0, st.rawPullPx - deltaY);
      } else if (rawNextPanY < minPanY && panRef.current.y <= minPanY + 6) {
        // Smooth entry into overscroll only once already seated at the bottom edge (cap first step to 24px)
        st.rawPullPx = Math.min(24, minPanY - rawNextPanY);
      } else {
        st.rawPullPx = 0;
      }
    } else {
      // Absolute mode (2-finger vertical pan without zoom)
      st.rawPullPx = rawNextPanY < minPanY ? minPanY - rawNextPanY : 0;
    }

    if (st.rawPullPx <= 0.5) {
      if (st.visualOverscrollPx > 0 || st.holdRafId !== null || st.lastReportedProgress !== -1) {
        cancelHoldRaf();
        st.rawPullPx = 0;
        st.visualOverscrollPx = 0;
        emitUiState(null);
      }
      return false;
    }

    cancelSpringBackRaf();

    // Logarithmic/hyperbolic iPadOS-style rubber-band resistance
    const visualPx = Math.min(
      MAX_RUBBER_BAND_PX,
      (st.rawPullPx * 0.5) / (1 + st.rawPullPx * 0.0034)
    );
    st.visualOverscrollPx = visualPx;
    applyPaperTransformDirect(zoom, panX, minPanY - visualPx, false);

    if (st.rawPullPx >= ARM_THRESHOLD_PX) {
      startMagnetHoldLoop();
    } else if (st.rawPullPx >= REVEAL_THRESHOLD_PX) {
      if (st.holdRafId !== null && st.rawPullPx < DISARM_THRESHOLD_PX) {
        cancelHoldRaf();
      }
      if (st.holdRafId === null) {
        const prePct = Math.max(
          4,
          Math.min(
            18,
            Math.round(
              ((st.rawPullPx - REVEAL_THRESHOLD_PX) /
                Math.max(1, ARM_THRESHOLD_PX - REVEAL_THRESHOLD_PX)) *
                18
            )
          )
        );
        emitUiState({ side: 'bottom', progress: prePct, armed: false });
      }
    } else {
      cancelHoldRaf();
      emitUiState(null);
    }

    return true;
  };

  /**
   * Releases bottom pull on finger lift or gesture cancel.
   * Smoothly springs back to exact `minPanY` (0 RAF when settled) and returns `true`
   * if overscroll/add-page was active so caller suppresses flick momentum.
   */
  const stopPullToAddPage = (animateSnapBack = true): boolean => {
    const st = stateRef.current;
    cancelHoldRaf();
    cancelSpringBackRaf();
    emitUiState(null);

    const wasTriggered = st.didTriggerThisGesture;
    const startVisual = st.visualOverscrollPx;
    st.rawPullPx = 0;
    st.didTriggerThisGesture = false;

    if (wasTriggered) {
      st.visualOverscrollPx = 0;
      return true;
    }

    if (startVisual <= 0.5) {
      st.visualOverscrollPx = 0;
      return false;
    }

    const zoom = zoomRef.current;
    const wsHeight = workspaceRef.current?.clientHeight || window.innerHeight || 820;
    const minPanY = computeBottomMinPanY(
      wsHeight,
      totalDocumentHeightRef.current,
      zoom,
      isCleanProjectorMode
    );

    if (!animateSnapBack) {
      st.visualOverscrollPx = 0;
      applyPaperTransformDirect(zoom, panRef.current.x, minPanY, true);
      return true;
    }

    const startTime = performance.now();
    const springStep = (now: number) => {
      const cur = stateRef.current;
      const t = Math.min(1, (now - startTime) / SPRING_BACK_DURATION_MS);
      const eased = 1 - Math.pow(1 - t, 3);
      const remaining = startVisual * (1 - eased);
      const liveZoom = zoomRef.current;
      const liveWsH = workspaceRef.current?.clientHeight || window.innerHeight || 820;
      const liveMinPanY = computeBottomMinPanY(
        liveWsH,
        totalDocumentHeightRef.current,
        liveZoom,
        isCleanProjectorMode
      );

      if (t >= 1 || remaining <= 0.4) {
        cur.visualOverscrollPx = 0;
        cur.springBackRafId = null;
        applyPaperTransformDirect(liveZoom, panRef.current.x, liveMinPanY, true);
        return;
      }

      cur.visualOverscrollPx = remaining;
      applyPaperTransformDirect(liveZoom, panRef.current.x, liveMinPanY - remaining, false);
      cur.springBackRafId = window.requestAnimationFrame(springStep);
    };

    st.springBackRafId = window.requestAnimationFrame(springStep);
    return true;
  };

  return {
    updateBottomPull,
    stopPullToAddPage,
  };
}
