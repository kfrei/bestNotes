/**
 * Global Application Modals, Download/Share Popover, Global Laser Canvas & Upgrade Host
 * Extracted from `src/App.tsx` to keep the top-level shell concise and declarative.
 */

import React from 'react';
import { Download, FileText, Link2 } from 'lucide-react';
import type { Notebook, NotePage } from '../../types/note';
import { isShowcaseNotebook } from '../../services/storage';
import { buildShowcaseShareUrl, copyShareUrlToClipboard } from '../../features/share/deepLinkSharing';
import { DeletePageConfirmModal } from './DeletePageConfirmModal';
import { NativeShareSheetModal, WaveDiagramChoiceModal } from './index';
import { FullscreenLaserCanvas } from '../../simulations/ui/FullscreenLaserCanvas';
import { LiquidUpgradeModal } from '../../features/plans';

const LazyRichHoverTooltipHost = React.lazy(() =>
  import('../RichHoverTooltip').then((m) => ({ default: m.RichHoverTooltipHost }))
);

const LazyAuthModal = React.lazy(() =>
  import('../LandingPage').then((m) => ({ default: m.AuthModal }))
);
const LazyHeatLiquidConfigModal = React.lazy(() =>
  import('../../simulations/modules/heat/HeatLiquidConfigModal').then((m) => ({
    default: m.HeatLiquidConfigModal,
  }))
);
const LazyHeatGraphChoiceModal = React.lazy(() =>
  import('../../simulations/modules/heat/HeatGraphChoiceModal').then((m) => ({
    default: m.HeatGraphChoiceModal,
  }))
);
const LazyPageSettingsModal = React.lazy(() =>
  import('./PageSettingsModal').then((m) => ({ default: m.PageSettingsModal }))
);
const LazyPageThumbnailsModal = React.lazy(() =>
  import('./PageThumbnailsModal').then((m) => ({
    default: m.PageThumbnailsModal,
  }))
);
const LazyMathLatexModal = React.lazy(() =>
  import('./MathLatexModal').then((m) => ({ default: m.MathLatexModal }))
);
const LazyAiAnimateStudioModal = React.lazy(() =>
  import('./AiAnimateStudioModal').then((m) => ({
    default: m.AiAnimateStudioModal,
  }))
);
const LazyTutorialVideoModal = React.lazy(() => import('./TutorialVideoModal'));

export interface AppGlobalModalsHostProps {
  ctx: {
    notebooks: Notebook[];
    activeNotebook: Notebook;
    activePage: NotePage;
    activePageIndex: number;
    activeLayerId: string;
    [key: string]: any;
  };
}

export const AppGlobalModalsHost: React.FC<AppGlobalModalsHostProps> = ({ ctx }) => {
  const {
    notebooks,
    activeNotebook,
    activePage,
    activePageIndex,
    activeLayerId,
    activeTool,
    activePlan,
    aiAnimateModal,
    animateAndCommitMathGraph,
    assignNotebookTutorialVideo,
    authMode,
    BezierNodesIcon,
    CANVAS_DPR,
    closeTutorialModal,
    confirmDeletePageAtIndex,
    consumeAiQuotaOrOpenModal,
    currentUser,
    customGeminiKey,
    deletePageAtIndex,
    reorderPageAtIndex,
    doubleTapEmptyEraserEnabled,
    getNextPageZOrder,
    globalLaserCanvasRef,
    globalLaserCtxRef,
    handleConfirmWaveDiagramMode,
    handleDownloadActiveNotebookPdf,
    handleExportBestnotesFile,
    handleGlobalLaserPointerDown,
    handleGlobalLaserPointerMove,
    handleGlobalLaserPointerUp,
    handleRotatePage,
    heatSim,
    holdToSnapEnabled,
    isAdminUser,
    isAiUnavailable,
    isLightweightDocMode,
    mathInput,
    modalTargetNotebook,
    pendingDeletePage,
    pendingShareFile,
    renderStaticSceneRef,
    renderSvgPageTextsPreview,
    resolvePageBackgroundUrl,
    scribbleToEraseEnabled,
    scrollToPageIndex,
    selectedTextId,
    setAiAnimateModal,
    setAuthMode,
    setDoubleTapEmptyEraserEnabled,
    setHoldToSnapEnabled,
    setMathInput,
    setPendingDeletePage,
    setPendingShareFile,
    setScribbleToEraseEnabled,
    setShareMenuTarget,
    setShowAuthModal,
    setShowMathModal,
    setShowSettingsModal,
    setShowThumbnailsModal,
    setUpgradeModalContext,
    setWaveDiagramPrompt,
    shareMenuTarget,
    showAuthModal,
    showMathModal,
    showSettingsModal,
    showThumbnailsModal,
    showToast,
    strokeColor,
    subscriptionPlans,
    thumbnailCols,
    tutorialModalState,
    updateActivePage,
    upgradeModalContext,
    userAiUsage,
    waveDiagramPrompt,
  } = ctx;

  return (
    <>
      {/* MULTI-PAGE THUMBNAIL GRID VIEW (Lazy-loaded on open) */}
      {showThumbnailsModal && (
        <React.Suspense fallback={null}>
          <LazyPageThumbnailsModal
            open={showThumbnailsModal}
            onClose={() => setShowThumbnailsModal(false)}
            activeNotebook={activeNotebook}
            activePageIndex={activePageIndex}
            thumbnailCols={thumbnailCols}
            isLightweightDocMode={isLightweightDocMode}
            scrollToPageIndex={scrollToPageIndex}
            deletePageAtIndex={deletePageAtIndex}
            reorderPageAtIndex={reorderPageAtIndex}
            resolvePageBackgroundUrl={resolvePageBackgroundUrl}
            renderSvgPageTextsPreview={renderSvgPageTextsPreview}
          />
        </React.Suspense>
      )}

      {/* MATH / LATEX CONVERTER & OFFLINE CAS SOLVER MODAL (Lazy-loaded on open) */}
      {showMathModal && (
        <React.Suspense fallback={null}>
          <LazyMathLatexModal
            open={showMathModal}
            onClose={() => setShowMathModal(false)}
            mathInput={mathInput}
            setMathInput={setMathInput}
            activePage={activePage}
            activeLayerId={activeLayerId}
            selectedTextId={selectedTextId}
            strokeColor={strokeColor}
            updateActivePage={updateActivePage}
            setWaveDiagramPrompt={setWaveDiagramPrompt}
            animateAndCommitMathGraph={animateAndCommitMathGraph}
            showToast={showToast}
          />
        </React.Suspense>
      )}

      {/* SETTINGS MODAL (Lazy-loaded on open) */}
      {showSettingsModal && (
        <React.Suspense fallback={null}>
          <LazyPageSettingsModal
            open={showSettingsModal}
            onClose={() => setShowSettingsModal(false)}
            activePage={activePage}
            updateActivePage={updateActivePage}
            onRotatePage={handleRotatePage}
            holdToSnapEnabled={holdToSnapEnabled}
            onChangeHoldToSnap={setHoldToSnapEnabled}
            scribbleToEraseEnabled={scribbleToEraseEnabled}
            onChangeScribbleToErase={setScribbleToEraseEnabled}
            doubleTapEmptyEraserEnabled={doubleTapEmptyEraserEnabled}
            onChangeDoubleTapEmptyEraser={setDoubleTapEmptyEraserEnabled}
            bezierNodesIcon={<BezierNodesIcon className="w-3.5 h-3.5 text-[#64748b] shrink-0" />}
          />
        </React.Suspense>
      )}

      {/* Liquid Glass Confirmation Modal before deleting/clearing a page */}
      <DeletePageConfirmModal
        pendingDeletePage={pendingDeletePage}
        onCancel={() => setPendingDeletePage(null)}
        onConfirm={confirmDeletePageAtIndex}
      />

      {/* 1-Tap Instant Native Share Sheet Modal */}
      <NativeShareSheetModal
        pendingShareFile={pendingShareFile}
        onClose={() => setPendingShareFile(null)}
        onToast={showToast}
      />

      {/* Wave 2-Variable Diagram Mode Choice Modal */}
      <WaveDiagramChoiceModal
        waveDiagramPrompt={waveDiagramPrompt}
        onConfirm={handleConfirmWaveDiagramMode}
        onClose={() => setWaveDiagramPrompt(null)}
      />

      {/* AI ANIMATE STUDIO MODAL (Lazy-loaded on open) */}
      {aiAnimateModal && (
        <React.Suspense fallback={null}>
          <LazyAiAnimateStudioModal
            modal={aiAnimateModal}
            setModal={setAiAnimateModal}
            activePage={activePage}
            activeLayerId={activeLayerId}
            customGeminiKey={customGeminiKey}
            currentUser={currentUser}
            isAiUnavailable={isAiUnavailable}
            consumeAiQuotaOrOpenModal={consumeAiQuotaOrOpenModal}
            getNextPageZOrder={getNextPageZOrder}
            updateActivePage={updateActivePage}
            showToast={showToast}
          />
        </React.Suspense>
      )}

      {/* Global Fixed Download & Share Link Menu (PDF, .bestnotes & Showcase Share Link) */}
      {shareMenuTarget &&
        shareMenuTarget.mode !== 'library-gear' &&
        (() => {
          const targetNb =
            notebooks.find((n) => n.id === shareMenuTarget.notebookId) || activeNotebook;
          return (
            <div
              data-popover-panel="share-menu"
              onClick={(e) => e.stopPropagation()}
              style={{
                position: 'fixed',
                left: shareMenuTarget.x,
                top: shareMenuTarget.openUpward ? undefined : shareMenuTarget.y,
                bottom: shareMenuTarget.openUpward
                  ? window.innerHeight - shareMenuTarget.y
                  : undefined,
                width: 224,
              }}
              className="ipados-liquid-glass bg-[#fdfbf7]/95 backdrop-blur-2xl backdrop-saturate-200 border border-white/85 rounded-2xl shadow-[0_16px_40px_-8px_rgba(0,0,0,0.18),0_4px_16px_-2px_rgba(0,0,0,0.06),inset_0_1px_1px_rgba(255,255,255,0.95)] ring-1 ring-black/5 p-2 z-[100010] space-y-1 text-left"
            >
              <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#64748b] truncate">
                Λήψη «{targetNb.title}»
              </div>
              {isShowcaseNotebook(targetNb) && (
                <button
                  type="button"
                  onClick={async () => {
                    setShareMenuTarget(null);
                    const url = buildShowcaseShareUrl(targetNb);
                    const ok = await copyShareUrlToClipboard(url);
                    if (ok) {
                      showToast(
                        `🔗 Αντιγράφηκε ο σύνδεσμος της σημείωσης «${targetNb.title}» για αποστολή σε μαθητές!`
                      );
                    }
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-[#efebe3] text-[#234978] text-xs font-semibold transition cursor-pointer text-left"
                >
                  <Link2 className="w-4 h-4 text-[#234978] shrink-0" />
                  <span>Αντιγραφή Συνδέσμου</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setShareMenuTarget(null);
                  void handleDownloadActiveNotebookPdf(targetNb);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-[#efebe3] text-[#2c3e50] hover:text-[#234978] text-xs font-semibold transition cursor-pointer text-left"
              >
                <FileText className="w-4 h-4 text-[#234978] shrink-0" />
                <span>Λήψη PDF (.pdf)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShareMenuTarget(null);
                  handleExportBestnotesFile(targetNb);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-[#efebe3] text-[#2c3e50] hover:text-[#234978] text-xs font-semibold transition cursor-pointer text-left"
              >
                <Download className="w-4 h-4 text-[#234978] shrink-0" />
                <span>Λήψη .bestnotes</span>
              </button>
            </div>
          );
        })()}

      {/* Global Firebase Auth Modal (Lazy-loaded only when opened) */}
      {showAuthModal && (
        <React.Suspense fallback={null}>
          <LazyAuthModal
            isOpen={showAuthModal}
            onClose={() => setShowAuthModal(false)}
            mode={authMode}
            setMode={setAuthMode}
            onSuccess={() => {
              setShowAuthModal(false);
              showToast('🎉 Συνδέθηκες επιτυχώς στο BestNotes Cloud!');
            }}
          />
        </React.Suspense>
      )}

      {/* Heat Simulation Liquid Configuration Glass Modal */}
      {Boolean(heatSim.editingContainer) && (
        <React.Suspense fallback={null}>
          <LazyHeatLiquidConfigModal
            isOpen={Boolean(heatSim.editingContainer)}
            container={heatSim.editingContainer}
            onClose={() => heatSim.setEditingContainer(null)}
            onSave={(updated) => {
              heatSim.setEditingContainer(updated);
              heatSim.updateActiveHeatSim((prev: any) => {
                const newTemp = updated.containerState?.temperature;
                const syncDipped = !prev.isRunning && typeof newTemp === 'number';
                return {
                  ...prev,
                  objects: prev.objects.map((o: any) => {
                    if (o.id === updated.id) return updated;
                    if (
                      syncDipped &&
                      o.type === 'thermometer' &&
                      o.thermometerState &&
                      o.thermometerState.dippedVesselId === updated.id
                    ) {
                      return {
                        ...o,
                        thermometerState: {
                          ...o.thermometerState,
                          temperature: newTemp,
                        },
                      };
                    }
                    return o;
                  }),
                };
              });
              renderStaticSceneRef.current?.();
            }}
          />
        </React.Suspense>
      )}

      {/* Heat Simulation Multi-Curve / New Graph Choice Glass Modal */}
      {Boolean(heatSim.graphChoicePrompt?.isOpen) && (
        <React.Suspense fallback={null}>
          <LazyHeatGraphChoiceModal
            isOpen={Boolean(heatSim.graphChoicePrompt?.isOpen)}
            targetContainer={heatSim.graphChoicePrompt?.targetContainer || null}
            onChoose={heatSim.handleGraphChoice}
            onClose={heatSim.cancelGraphChoice}
          />
        </React.Suspense>
      )}

      {/* Progressive 60fps Tutorial Video Modal */}
      {tutorialModalState.isOpen && (
        <React.Suspense fallback={null}>
          <LazyTutorialVideoModal
            isOpen={tutorialModalState.isOpen}
            initialVideoId={tutorialModalState.videoId}
            targetNotebook={modalTargetNotebook}
            isAdminUser={isAdminUser}
            onAssignNotebookVideo={assignNotebookTutorialVideo}
            onClose={closeTutorialModal}
          />
        </React.Suspense>
      )}

      {/* Viewport-Level Global Red Laser Pointer Canvas */}
      <FullscreenLaserCanvas
        canvasRef={(el) => {
          globalLaserCanvasRef.current = el;
          if (el) {
            const c =
              (el.getContext('2d', { desynchronized: true }) as CanvasRenderingContext2D) ||
              el.getContext('2d');
            if (c) {
              c.imageSmoothingEnabled = true;
              c.imageSmoothingQuality = 'high';
              globalLaserCtxRef.current = c;
            }
          } else {
            globalLaserCtxRef.current = null;
          }
        }}
        activeTool={activeTool}
        onPointerDown={handleGlobalLaserPointerDown}
        onPointerMove={handleGlobalLaserPointerMove}
        onPointerUp={handleGlobalLaserPointerUp}
        dpr={CANVAS_DPR}
      />
      <React.Suspense fallback={null}>
        <LazyRichHoverTooltipHost />
      </React.Suspense>
      <LiquidUpgradeModal
        isOpen={Boolean(upgradeModalContext)}
        onClose={() => setUpgradeModalContext(null)}
        context={upgradeModalContext}
        plans={subscriptionPlans}
        currentPlan={activePlan}
        isAuthenticated={Boolean(currentUser)}
        aiUsage={userAiUsage}
        onSignInGoogle={() => {
          setAuthMode('signin');
          setShowAuthModal(true);
        }}
      />
    </>
  );
};
