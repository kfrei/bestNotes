/**
 * Floating Overlays & Lazy Panels Host for the 120Hz Editor Workspace
 * Keeps `src/App.tsx` JSX concise while rendering Live TV receiver badges,
 * Showcase video floating pill, Shape Library, Simulation Host, Stopwatches,
 * Periodic Table, and Layers panels on demand.
 */

import React from 'react';
import { ToastHost } from '../ToastHost';
import { ShowcaseTutorialFloatingPill } from '../canvas/ShowcaseTutorialFloatingPill';
import { StopwatchWidget } from '../../simulations';
import { isShowcaseNotebook } from '../../services/storage';
import type { SimulationHostPanelCtx } from './SimulationHostPanel';

const LazyShapeLibraryPanel = React.lazy(() =>
  import('./ShapeLibraryPanel').then((m) => ({
    default: m.ShapeLibraryPanel,
  }))
);
const LazySimulationHostPanel = React.lazy(() => import('./SimulationHostPanel'));
const LazyUniversalMiniSimPlayerBar = React.lazy(() =>
  import('../../simulations/ui/UniversalMiniSimPlayerBar').then((m) => ({
    default: m.UniversalMiniSimPlayerBar,
  }))
);
const LazyPeriodicTableWindow = React.lazy(() =>
  import('./PeriodicTableWindow').then((m) => ({
    default: m.PeriodicTableWindow,
  }))
);
const LazyLayersFloatingPanel = React.lazy(() =>
  import('./LayersFloatingPanel').then((m) => ({
    default: m.LayersFloatingPanel,
  }))
);

export interface EditorFloatingPanelsHostProps {
  ctx: Record<string, any>;
  simPanelCtx: SimulationHostPanelCtx;
}

export const EditorFloatingPanelsHost: React.FC<EditorFloatingPanelsHostProps> = ({
  ctx,
  simPanelCtx,
}) => {
  const {
    activeLayerId,
    activeNotebook,
    activePage,
    assignPeriodicElementToAtomSim,
    copiedLayerClip,
    currentUser,
    dismissFloatingPillForNotebook,
    dismissedFloatingNoteIds,
    editingLibItemId,
    editingLibTagsInput,
    editingLibTitle,
    fillGradient,
    fillStyle,
    fillTransparency,
    getActiveAtomSim,
    getActiveForceSim,
    getNextPageZOrder,
    getStickyNavBottom,
    handleForceSimAction,
    handleInsertFromShapeLibrary,
    heatSim,
    heatSimSpeed,
    heatStopwatchElapsedMs,
    heatStopwatchLiveMsRef,
    heatStopwatchPos,
    heatStopwatchRunning,
    heatStopwatchWidth,
    insertImageDataUrlOnPage,
    internalClipboardRef,
    isBrowserFullscreen,
    isCleanProjectorMode,
    isLivePdfMode,
    isTvReceiverMode,
    isTvReceiverModeRef,
    lastLassoEmptyTapPtRef,
    librarySubjectFilter,
    libraryTab,
    liveTvRxMode,
    openTutorialModal,
    pan,
    pasteFromInternalClipboard,
    pendulumStopwatchAccumMsRef,
    pendulumStopwatchElapsedMs,
    pendulumStopwatchPos,
    pendulumStopwatchRunning,
    pendulumStopwatchWidth,
    resolveNotebookTutorialVideo,
    selectedImageId,
    selectedImageIds,
    selectedLassoTextIds,
    selectedStrokeIds,
    selectedTextId,
    setActiveLayerId,
    setActiveNodeStrokeId,
    setActiveTool,
    setCopiedLayerClip,
    setEditingLibItemId,
    setEditingLibTagsInput,
    setEditingLibTitle,
    setHeatSimSpeed,
    setHeatStopwatchElapsedMs,
    setHeatStopwatchPos,
    setHeatStopwatchRunning,
    setHeatStopwatchWidth,
    setIsCleanProjectorMode,
    setIsTvReceiverMode,
    setLibraryGradeFilter,
    setLibrarySubjectFilter,
    setLibraryTab,
    setPendulumStopwatchElapsedMs,
    setPendulumStopwatchPos,
    setPendulumStopwatchRunning,
    setPendulumStopwatchWidth,
    setSelectedImageId,
    setSelectedStrokeIds,
    setSelectedTextId,
    setShapeLibrary,
    setShowHeatStopwatch,
    setShowLayersPanel,
    setShowPendulumStopwatch,
    setShowPeriodicTableModal,
    setShowShapeLibraryPanel,
    setStickerCategoryFilter,
    setStickerColorStyleFilter,
    setStrokeColor,
    setViewMode,
    shapeLibrary,
    showHeatStopwatch,
    showLayersPanel,
    showPendulumStopwatch,
    showPeriodicTableModal,
    showShapeLibraryPanel,
    showSimulationPanel,
    showToast,
    stickerCategoryFilter,
    stickerColorStyleFilter,
    strokeColor,
    strokeWidth,
    suppressNextUndoRecordRef,
    updateActivePage,
  } = ctx;

  const isNativeHdmiRx =
    typeof window !== 'undefined' && window.location.search.includes('nativeHdmi=1');

  return (
    <>
      {isTvReceiverMode && !isNativeHdmiRx && !isBrowserFullscreen && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            const docEl = document.documentElement as any;
            if (docEl.requestFullscreen) void docEl.requestFullscreen().catch(() => {});
            else if (docEl.webkitRequestFullscreen) docEl.webkitRequestFullscreen();
          }}
          className="fixed top-3 right-3 z-50 flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-900 text-white text-xs font-bold shadow-lg cursor-pointer"
        >
          <span>⛶ Πλήρης Οθόνη 16:9 (Απόκρυψη μπαρών Chrome)</span>
        </button>
      )}
      {isTvReceiverMode && !isNativeHdmiRx && (
        <div className="fixed bottom-2 left-2 z-50 flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-900/60 text-white text-[10px] font-medium opacity-20 hover:opacity-95 transition">
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              liveTvRxMode === 'webrtc'
                ? 'bg-emerald-400'
                : liveTvRxMode === 'cloud'
                ? 'bg-sky-400'
                : 'bg-amber-400 animate-pulse'
            }`}
          />
          <span>
            {liveTvRxMode === 'webrtc'
              ? '16:9 P2P Live'
              : liveTvRxMode === 'cloud'
              ? '16:9 Cloud Live'
              : 'Σύνδεση...'}
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (document.fullscreenElement && document.exitFullscreen) {
                void document.exitFullscreen().catch(() => {});
              }
              isTvReceiverModeRef.current = false;
              setIsTvReceiverMode(false);
              setIsCleanProjectorMode(false);
              setViewMode(currentUser ? 'editor' : 'landing');
            }}
            className="ml-1 px-1.5 py-0.5 rounded bg-white/15 hover:bg-white/30 text-[9.5px] cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}
      {!isNativeHdmiRx && <ToastHost />}
      {!isCleanProjectorMode && !isTvReceiverMode && !isLivePdfMode && (
        <ShowcaseTutorialFloatingPill
          video={resolveNotebookTutorialVideo(activeNotebook)}
          isShowcaseNote={isShowcaseNotebook(activeNotebook)}
          dismissed={dismissedFloatingNoteIds.has(activeNotebook.id)}
          onOpenVideo={(video) =>
            openTutorialModal({ videoId: video.id, notebookId: activeNotebook.id })
          }
          onDismiss={() => dismissFloatingPillForNotebook(activeNotebook.id)}
        />
      )}

      {showShapeLibraryPanel && (
        <React.Suspense fallback={null}>
          <LazyShapeLibraryPanel
            onClose={() => setShowShapeLibraryPanel(false)}
            libraryTab={libraryTab}
            setLibraryTab={setLibraryTab}
            librarySubjectFilter={librarySubjectFilter}
            setLibrarySubjectFilter={setLibrarySubjectFilter}
            setLibraryGradeFilter={setLibraryGradeFilter}
            stickerCategoryFilter={stickerCategoryFilter}
            setStickerCategoryFilter={setStickerCategoryFilter}
            stickerColorStyleFilter={stickerColorStyleFilter}
            setStickerColorStyleFilter={setStickerColorStyleFilter}
            shapeLibrary={shapeLibrary}
            setShapeLibrary={setShapeLibrary}
            editingLibItemId={editingLibItemId}
            setEditingLibItemId={setEditingLibItemId}
            editingLibTitle={editingLibTitle}
            setEditingLibTitle={setEditingLibTitle}
            editingLibTagsInput={editingLibTagsInput}
            setEditingLibTagsInput={setEditingLibTagsInput}
            activePage={activePage}
            activeLayerId={activeLayerId}
            pan={pan}
            strokeColor={strokeColor}
            setStrokeColor={setStrokeColor}
            strokeWidth={strokeWidth}
            fillStyle={fillStyle}
            fillTransparency={fillTransparency}
            fillGradient={fillGradient}
            setActiveTool={setActiveTool}
            setSelectedStrokeIds={setSelectedStrokeIds}
            setSelectedImageId={setSelectedImageId}
            setSelectedTextId={setSelectedTextId}
            lastLassoEmptyTapPtRef={lastLassoEmptyTapPtRef}
            suppressNextUndoRecordRef={suppressNextUndoRecordRef}
            getNextPageZOrder={getNextPageZOrder}
            updateActivePage={updateActivePage}
            insertImageDataUrlOnPage={insertImageDataUrlOnPage}
            handleInsertFromShapeLibrary={handleInsertFromShapeLibrary}
            showToast={showToast}
          />
        </React.Suspense>
      )}

      {showSimulationPanel && (
        <React.Suspense fallback={null}>
          <LazySimulationHostPanel ctx={simPanelCtx} />
        </React.Suspense>
      )}

      {!showSimulationPanel && !isCleanProjectorMode && activePage && (
        <React.Suspense fallback={null}>
          <LazyUniversalMiniSimPlayerBar
            page={activePage}
            isLivePdfMode={Boolean(isLivePdfMode)}
            isAdminViewerMode={Boolean(ctx?.isAdminViewerMode || ctx?.isGuestReadOnly)}
            ctx={ctx}
          />
        </React.Suspense>
      )}

      {showPendulumStopwatch && (
        <StopwatchWidget
          key="stopwatch-pendulum"
          readOnly={isTvReceiverMode}
          pos={pendulumStopwatchPos}
          width={pendulumStopwatchWidth}
          running={pendulumStopwatchRunning}
          elapsedMs={pendulumStopwatchElapsedMs}
          getLiveElapsedMs={() => pendulumStopwatchAccumMsRef.current}
          onPosChange={setPendulumStopwatchPos}
          onWidthChange={setPendulumStopwatchWidth}
          onClose={() => setShowPendulumStopwatch(false)}
          sourceTitle="Εκκρεμές"
          sourceBadgeColor="blue"
          storagePrefix="pendulum"
          onTogglePlayPause={() => {
            const nextRunning = !pendulumStopwatchRunning;
            if (!nextRunning) {
              setPendulumStopwatchElapsedMs(pendulumStopwatchAccumMsRef.current);
            }
            setPendulumStopwatchRunning(nextRunning);
            const activeSim = getActiveForceSim(activePage);
            if (activeSim && activeSim.mode === 'pendulum') {
              handleForceSimAction(activeSim, nextRunning ? 'resume' : 'pause');
            }
          }}
          onReset={() => {
            setPendulumStopwatchRunning(false);
            pendulumStopwatchAccumMsRef.current = 0;
            setPendulumStopwatchElapsedMs(0);
            const activeSim = getActiveForceSim(activePage);
            if (activeSim && activeSim.mode === 'pendulum') {
              handleForceSimAction(activeSim, 'reset-pendulum-initial');
            }
          }}
        />
      )}

      {showHeatStopwatch && (
        <StopwatchWidget
          key="stopwatch-heat"
          readOnly={isTvReceiverMode}
          pos={heatStopwatchPos}
          width={heatStopwatchWidth}
          running={heatStopwatchRunning}
          elapsedMs={heatStopwatchElapsedMs}
          getLiveElapsedMs={() => heatStopwatchLiveMsRef.current}
          onPosChange={setHeatStopwatchPos}
          onWidthChange={setHeatStopwatchWidth}
          onClose={() => {
            setShowHeatStopwatch(false);
            setHeatStopwatchRunning(false);
            setHeatStopwatchElapsedMs(heatStopwatchLiveMsRef.current);
            heatSim.pauseHeatingAndSim();
          }}
          storagePrefix="heat"
          speedMultiplier={heatSimSpeed}
          onCycleSpeed={() =>
            setHeatSimSpeed((prev: number) => (prev === 1 ? 2 : prev === 2 ? 5 : 1))
          }
          onTogglePlayPause={() => {
            const nextRunning = !heatStopwatchRunning;
            if (!nextRunning) {
              setHeatStopwatchElapsedMs(heatStopwatchLiveMsRef.current);
            }
            setHeatStopwatchRunning(nextRunning);
            if (nextRunning) {
              heatSim.startHeatingAndSim();
            } else {
              heatSim.pauseHeatingAndSim();
            }
          }}
          onReset={() => {
            setHeatStopwatchRunning(false);
            heatStopwatchLiveMsRef.current = 0;
            setHeatStopwatchElapsedMs(0);
            heatSim.resetSim();
          }}
        />
      )}

      {showPeriodicTableModal && (
        <React.Suspense fallback={null}>
          <LazyPeriodicTableWindow
            open={showPeriodicTableModal}
            onClose={() => setShowPeriodicTableModal(false)}
            activePage={activePage}
            getActiveAtomSim={getActiveAtomSim}
            assignPeriodicElementToAtomSim={assignPeriodicElementToAtomSim}
            getStickyNavBottom={getStickyNavBottom}
          />
        </React.Suspense>
      )}

      {showLayersPanel && (
        <React.Suspense fallback={null}>
          <LazyLayersFloatingPanel
            open={showLayersPanel}
            onClose={() => setShowLayersPanel(false)}
            activePage={activePage}
            activeLayerId={activeLayerId}
            setActiveLayerId={setActiveLayerId}
            copiedLayerClip={copiedLayerClip}
            setCopiedLayerClip={setCopiedLayerClip}
            internalClipboardRef={internalClipboardRef}
            lastLassoEmptyTapPtRef={lastLassoEmptyTapPtRef}
            selectedStrokeIds={selectedStrokeIds}
            selectedImageId={selectedImageId}
            selectedImageIds={selectedImageIds}
            selectedLassoTextIds={selectedLassoTextIds}
            selectedTextId={selectedTextId}
            setSelectedStrokeIds={setSelectedStrokeIds}
            setSelectedImageId={setSelectedImageId}
            setActiveNodeStrokeId={setActiveNodeStrokeId}
            getStickyNavBottom={getStickyNavBottom}
            getNextPageZOrder={getNextPageZOrder}
            updateActivePage={updateActivePage}
            pasteFromInternalClipboard={pasteFromInternalClipboard}
            showToast={showToast}
          />
        </React.Suspense>
      )}
    </>
  );
};
