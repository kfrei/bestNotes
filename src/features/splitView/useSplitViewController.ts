import { useCallback, useEffect, useRef, useState } from 'react';
import type React from 'react';
import type { Notebook } from '../../types/note';

export type SplitSide = 'left' | 'right';

export interface SplitViewState {
  active: boolean;
  leftNotebookId: string;
  rightNotebookId: string;
  activeSide: SplitSide;
  /** Left pane width fraction (0.28..0.72, default 0.5) */
  splitRatio: number;
}

export interface SplitPaneSavedScroll {
  pageIndex: number;
  scrollTop: number;
  zoom: number;
}

export interface UseSplitViewControllerParams {
  notebooks: Notebook[];
  activeNotebookId: string;
  activePageIndex: number;
  openNotebookIds: string[];
  viewMode: 'landing' | 'editor' | 'library';
  zoomRef: React.MutableRefObject<number>;
  panRef: React.MutableRefObject<{ x: number; y: number }>;
  setActiveNotebookId: React.Dispatch<React.SetStateAction<string>>;
  setActivePageIndex: React.Dispatch<React.SetStateAction<number>>;
  setOpenNotebookIds: React.Dispatch<React.SetStateAction<string[]>>;
  setPan: React.Dispatch<React.SetStateAction<{ x: number; y: number }>>;
  setZoom: React.Dispatch<React.SetStateAction<number>>;
  activeDrawingPageIndexRef: React.MutableRefObject<number>;
  pauseAndReleaseSimulationsRef: React.MutableRefObject<(opts?: { closingTab?: boolean }) => void>;
  onCreateNewBlankForSplit?: () => Notebook | null;
  showToast: (msg: string) => void;
}

export function useSplitViewController(params: UseSplitViewControllerParams) {
  const {
    notebooks,
    activeNotebookId,
    activePageIndex,
    openNotebookIds,
    viewMode,
    zoomRef,
    panRef,
    setActiveNotebookId,
    setActivePageIndex,
    setOpenNotebookIds,
    setPan,
    setZoom,
    activeDrawingPageIndexRef,
    pauseAndReleaseSimulationsRef,
    onCreateNewBlankForSplit,
    showToast,
  } = params;

  const [splitState, setSplitState] = useState<SplitViewState>({
    active: false,
    leftNotebookId: '',
    rightNotebookId: '',
    activeSide: 'left',
    splitRatio: 0.5,
  });

  const [showSplitPicker, setShowSplitPicker] = useState<boolean>(false);

  // Preserve independent scroll/page/zoom per notebook while toggling active side
  const paneViewStateRef = useRef<Map<string, SplitPaneSavedScroll>>(new Map());

  // Automatically close split view when leaving editor or if either notebook disappears
  useEffect(() => {
    if (!splitState.active) return;
    if (viewMode !== 'editor') {
      setShowSplitPicker(false);
      return;
    }
    const hasLeft = notebooks.some((n) => n.id === splitState.leftNotebookId);
    const hasRight = notebooks.some((n) => n.id === splitState.rightNotebookId);
    if (!hasLeft || !hasRight) {
      setSplitState((prev) => ({ ...prev, active: false }));
    }
  }, [notebooks, splitState.active, splitState.leftNotebookId, splitState.rightNotebookId, viewMode]);

  // Keep the active split slot synced if the user switches tabs in the top tab bar
  useEffect(() => {
    if (!splitState.active || !activeNotebookId) return;
    setSplitState((prev) => {
      if (!prev.active) return prev;
      const isSameDocSplit = prev.leftNotebookId === prev.rightNotebookId;
      // If user clicked the other split notebook's tab (when showing 2 different docs), just flip activeSide!
      if (!isSameDocSplit && prev.activeSide === 'left' && activeNotebookId === prev.rightNotebookId) {
        return { ...prev, activeSide: 'right' };
      }
      if (!isSameDocSplit && prev.activeSide === 'right' && activeNotebookId === prev.leftNotebookId) {
        return { ...prev, activeSide: 'left' };
      }
      if (prev.activeSide === 'left' && prev.leftNotebookId !== activeNotebookId) {
        return { ...prev, leftNotebookId: activeNotebookId };
      }
      if (prev.activeSide === 'right' && prev.rightNotebookId !== activeNotebookId) {
        return { ...prev, rightNotebookId: activeNotebookId };
      }
      return prev;
    });
  }, [activeNotebookId, splitState.active]);

  const openSplitWithNotebook = useCallback(
    (targetNotebookId: string, targetSide: SplitSide = 'right') => {
      if (!targetNotebookId) return;
      const currentActiveId = activeNotebookId || notebooks[0]?.id || '';
      if (!currentActiveId) return;

      if (!openNotebookIds.includes(targetNotebookId)) {
        setOpenNotebookIds((prev) => (prev.includes(targetNotebookId) ? prev : [...prev, targetNotebookId]));
      }

      setSplitState((prev) => ({
        active: true,
        leftNotebookId: targetSide === 'right' ? currentActiveId : targetNotebookId,
        rightNotebookId: targetSide === 'right' ? targetNotebookId : currentActiveId,
        activeSide: targetSide === 'right' ? 'left' : 'right',
        splitRatio: prev.active ? prev.splitRatio : 0.5,
      }));
      setShowSplitPicker(false);
    },
    [activeNotebookId, notebooks, openNotebookIds, setOpenNotebookIds]
  );

  const openSplitWithNewBlankNotebook = useCallback(() => {
    if (!onCreateNewBlankForSplit) return;
    const created = onCreateNewBlankForSplit();
    if (!created) return;
    const currentActiveId = activeNotebookId || notebooks[0]?.id || '';
    if (!currentActiveId) return;

    setSplitState((prev) => ({
      active: true,
      leftNotebookId: currentActiveId,
      rightNotebookId: created.id,
      activeSide: 'right',
      splitRatio: prev.active ? prev.splitRatio : 0.5,
    }));
    setActiveNotebookId(created.id);
    setActivePageIndex(0);
    activeDrawingPageIndexRef.current = 0;
    panRef.current = { x: 0, y: 0 };
    setPan({ x: 0, y: 0 });
    setShowSplitPicker(false);
  }, [
    activeDrawingPageIndexRef,
    activeNotebookId,
    notebooks,
    onCreateNewBlankForSplit,
    panRef,
    setActiveNotebookId,
    setActivePageIndex,
    setPan,
  ]);

  const switchActiveSplitSide = useCallback(
    (nextSide: SplitSide, clickedPageIndex?: number) => {
      if (!splitState.active || splitState.activeSide === nextSide) return;
      const outgoingSide = splitState.activeSide;
      const outgoingId =
        outgoingSide === 'left'
          ? splitState.leftNotebookId
          : splitState.rightNotebookId;
      const incomingId =
        nextSide === 'left' ? splitState.leftNotebookId : splitState.rightNotebookId;
      if (!incomingId) return;

      // Save outgoing active pane view state keyed by side+notebookId (supports same notebook open twice!)
      paneViewStateRef.current.set(`${outgoingSide}:${outgoingId}`, {
        pageIndex: activePageIndex,
        scrollTop: Math.max(0, -(panRef.current?.y || 0)),
        zoom: zoomRef.current || 1,
      });

      pauseAndReleaseSimulationsRef.current({ closingTab: false });

      const savedIncoming = paneViewStateRef.current.get(`${nextSide}:${incomingId}`);
      const nextPageIdx =
        typeof clickedPageIndex === 'number' && clickedPageIndex >= 0
          ? clickedPageIndex
          : savedIncoming?.pageIndex ?? 0;

      setSplitState((prev) => ({ ...prev, activeSide: nextSide }));
      if (incomingId !== activeNotebookId) {
        setActiveNotebookId(incomingId);
      }
      setActivePageIndex(nextPageIdx);
      activeDrawingPageIndexRef.current = nextPageIdx;
      if (savedIncoming && Number.isFinite(savedIncoming.zoom)) {
        zoomRef.current = savedIncoming.zoom;
        setZoom(savedIncoming.zoom);
      }
      if (savedIncoming && Number.isFinite(savedIncoming.scrollTop)) {
        const nextY = -Math.max(0, savedIncoming.scrollTop);
        panRef.current = { x: 0, y: nextY };
        setPan({ x: 0, y: nextY });
      } else {
        panRef.current = { x: 0, y: 0 };
        setPan({ x: 0, y: 0 });
      }
    },
    [
      activeDrawingPageIndexRef,
      activeNotebookId,
      activePageIndex,
      panRef,
      pauseAndReleaseSimulationsRef,
      setActiveNotebookId,
      setActivePageIndex,
      setPan,
      setZoom,
      splitState.active,
      splitState.activeSide,
      splitState.leftNotebookId,
      splitState.rightNotebookId,
      zoomRef,
    ]
  );

  const closeSplitView = useCallback(() => {
    setSplitState((prev) => ({ ...prev, active: false }));
    setShowSplitPicker(false);
  }, []);

  const setSplitRatio = useCallback((nextRatio: number) => {
    const clamped = Math.max(0.28, Math.min(0.72, nextRatio));
    setSplitState((prev) => ({ ...prev, splitRatio: clamped }));
  }, []);

  const secondaryNotebookId = splitState.active
    ? splitState.activeSide === 'left'
      ? splitState.rightNotebookId
      : splitState.leftNotebookId
    : '';

  const secondaryNotebook = secondaryNotebookId
    ? notebooks.find((n) => n.id === secondaryNotebookId) || null
    : null;

  return {
    splitState,
    secondaryNotebook,
    showSplitPicker,
    setShowSplitPicker,
    openSplitWithNotebook,
    openSplitWithNewBlankNotebook,
    switchActiveSplitSide,
    closeSplitView,
    setSplitRatio,
    paneViewStateRef,
  };
}
