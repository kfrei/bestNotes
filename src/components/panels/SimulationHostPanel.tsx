import React from "react";
import { Atom, Library, Plus, RotateCcw, Ruler, X } from "lucide-react";
import { CircuitSimConfig, StrokeObject, getPageLogicalHeight, getPageLogicalWidth } from "../../types/note";
import { WarmStudioToggle } from "../WarmStudioToggle";
import { SimStepPlaybackCard } from "../../simulations/ui/SimStepPlaybackCard";
import { autoAlignAndConnectCircuit, getActiveCircuitSim, getCircuitComponentsWithTerminals, getValidCircuitSims, recognizeHandDrawnCircuitSymbols, runScopedCircuitOperationOnPage } from "../../simulations";
import { getMonotonicIsoTimestamp, saveUserEditedSessionIds } from "../../services/storage";
import { getPeriodicElementByZ } from "../../utils/periodicTableData";
import type { Notebook, NotePage, ForceSimConfig, AtomSimConfig } from "../../types/note";

import { SpringControlPanel } from "../../simulations/modules/springs/SpringControlPanel";
import { ForceAndPendulumControlPanel } from "../../simulations/modules/forces/ForceAndPendulumControlPanel";
import { AtomReactionControlPanel } from "../../simulations/modules/atoms/AtomReactionControlPanel";

const LazyGravityControlPanel = React.lazy(() =>
  import("../../simulations/modules/gravity/GravityControlPanel").then((m) => ({ default: m.GravityControlPanel }))
);
const LazyCircuitControlPanel = React.lazy(() =>
  import("../../simulations/modules/circuits/CircuitControlPanel").then((m) => ({ default: m.CircuitControlPanel }))
);
const LazyHeatControlPanel = React.lazy(() =>
  import("../../simulations/modules/heat/HeatControlPanel").then((m) => ({ default: m.HeatControlPanel }))
);
const LazySimLibraryModal = React.lazy(() =>
  import("../../simulations/ui/SimLibraryModal").then((m) => ({ default: m.SimLibraryModal }))
);
import { SIM_LIBRARY_ITEMS } from "../../simulations/ui/simLibraryCatalog";
import { useI18n } from "../../i18n/I18nContext";

export interface SimulationHostPanelCtx {
  activeNotebook: Notebook;
  activePage: NotePage;
  selectedStrokeIds: string[];
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  setSelectedStrokeIds: React.Dispatch<React.SetStateAction<string[]>>;
  getValidForceSims: (page: NotePage) => ForceSimConfig[];
  getValidAtomSims: (page: NotePage) => AtomSimConfig[];
  [key: string]: any;
}

export const SimulationHostPanel: React.FC<{ ctx: SimulationHostPanelCtx }> = ({ ctx }) => {
  const { locale } = useI18n();
  const isEn = locale === 'en';
  const [showSimLibraryModal, setShowSimLibraryModal] = React.useState(false);
  const [simLibraryAnchorRect, setSimLibraryAnchorRect] = React.useState<{
    top: number;
    left: number;
    right: number;
    bottom: number;
  } | null>(null);
  const simLibraryBtnRef = React.useRef<HTMLButtonElement | null>(null);
  const {
    acceptCircuitCompletionProposal,
    activeCanvasRef,
    activeNotebook,
    activeNotebookLiveRef,
    activePage,
    assignPeriodicElementToAtomSim,
    cancelCircuitCompletionProposal,
    circuitProposal,
    clearGravityScene,
    createOrActivateForceSim,
    editingSimId,
    editingSimName,
    editingSpringSimId,
    editingSpringSimName,
    forceSimSubTab,
    getActiveAtomSim,
    getActiveForceSim,
    getActiveSpringSim,
    getAllNotebookSpringSims,
    getCanvasPointFromNative,
    getNextDefaultAtomSimName,
    getNextDefaultForceSimName,
    getNextDefaultSimName,
    getNextDefaultSpringSimName,
    getValidAtomSims,
    getValidForceSims,
    getValidSpringSims,
    gravityBodiesRef,
    gravityBodiesUi,
    gravityBoundCount,
    gravityConfig,
    gravityEnergyStats,
    gravityHiddenStrokeIdsRef,
    gravityOffsetsRef,
    gravitySegmentCount,
    handleAtomSimAction,
    handleConvertActiveCircuitMode,
    handleForceSimAction,
    handleStartCircuitCompletion,
    heatSim,
    isCircuitSimVisibleInViewport,
    isForceSimAtIntegerValues,
    isGravityRunning,
    isSimulating,
    isSpringPaused,
    isSpringSimulating,
    jumpToExternalSim,
    lastDetectedSimIdRef,
    lastSpringRenderedDispRef,
    loadGravityFromLasso,
    notebooksRef,
    otherNotebookSims,
    pendulumPhysRef,
    pinSelectedAsGravityFloor,
    pushUndoSnapshot,
    registerOrActivateAtomSimFromLasso,
    registerOrActivateForceSimFromLasso,
    registerOrActivateSimFromLasso,
    registerOrActivateSpringSimFromLasso,
    renderStaticSceneRef,
    resetGravityScene,
    stepGravityByDelta,
    gravityStepMeta,
    scrollToCircuitSim,
    scrollToSpringSim,
    selectedImageId,
    selectedImageIds = [],
    selectedStrokeIds,
    setActiveTool,
    setCircuitAlignFlashStart,
    setEditingSimId,
    setEditingSimName,
    setEditingSpringSimId,
    setEditingSpringSimName,
    setForceSimSubTab,
    setGravityConfig,
    setGravityInitialSpeed,
    setHeatStopwatchElapsedMs,
    setHeatStopwatchRunning,
    setIsDirty,
    setIsGravityRunning,
    setIsSimulating,
    setIsSpringPaused,
    setIsSpringSimulating,
    setNotebooks,
    setSelectedStrokeIds,
    setShapePreset,
    setShowPeriodicTableModal,
    setShowSimulationPanel,
    setSimActiveCategory,
    setSimCircuitSwitchClosed,
    setSimFlowDirection,
    setSimPanelPos,
    setSimParticleStyle,
    setSimShowDarkWireTrack,
    setSimShowElectrons,
    setSimSpeedMultiplier,
    setSpringGraphClearTick,
    setSpringPhaseShiftAnim,
    setSyncStatus,
    showHeatStopwatch,
    showPendulumStopwatch,
    showPeriodicTableModal,
    showToast,
    simActiveCategory,
    simCircuitSwitchClosed,
    simFlowDirection,
    simPanelDragRef,
    simPanelPos,
    simShowDarkWireTrack,
    simShowElectrons,
    simSpeedMultiplier,
    springSimElapsedRef,
    springSimLastFrameTimeRef,
    staticPageRenderCacheRef,
    toggleGravityBodyPin,
    toggleHeatStopwatch,
    togglePendulumStopwatch,
    updateActivePage,
    updateActiveSpringSimConfig,
    userEditedInSessionRef,
    wakeSimCanvas,
    LazyHeatControlPanel
  } = ctx;

  return (
              <div
                data-ui-panel="true"
                data-popover-panel="simulation"
                style={{ left: simPanelPos.x, top: Math.max(108, simPanelPos.y) }}
                onPointerDown={(e) => e.stopPropagation()}
                onWheel={(e) => e.stopPropagation()}
                className="fixed z-[100012] w-76 max-h-[82vh] overflow-y-auto overflow-x-hidden rounded-2xl ipados-liquid-glass bg-[#fdfbf7]/38 backdrop-blur-2xl backdrop-saturate-200 border border-white/85 shadow-[0_16px_40px_-8px_rgba(0,0,0,0.14),0_4px_16px_-2px_rgba(0,0,0,0.05),inset_0_1px_1px_rgba(255,255,255,0.95)] ring-1 ring-black/5 p-3.5 text-[#2c3e50] space-y-2.5 select-none"
              >
                {/* Compact Draggable Header ("Προσομοίωση") */}
                <div
                  onPointerDown={(e) => {
                    if ((e.target as HTMLElement).closest('button')) return;
                    e.stopPropagation();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    simPanelDragRef.current = {
                      startClientX: e.clientX,
                      startClientY: e.clientY,
                      origX: simPanelPos.x,
                      origY: simPanelPos.y,
                    };
                  }}
                  onPointerMove={(e) => {
                    const drag = simPanelDragRef.current;
                    if (!drag) return;
                    const nextX = Math.max(
                      8,
                      Math.min(window.innerWidth - 280, drag.origX + (e.clientX - drag.startClientX))
                    );
                    const nextY = Math.max(
                      8,
                      Math.min(window.innerHeight - 120, drag.origY + (e.clientY - drag.startClientY))
                    );
                    const nextPos = { x: nextX, y: nextY };
                    drag.lastPos = nextPos;
                    setSimPanelPos(nextPos);
                  }}
                  onPointerUp={() => {
                    const lastPos = simPanelDragRef.current?.lastPos;
                    simPanelDragRef.current = null;
                    if (lastPos) {
                      try {
                        localStorage.setItem('bestnotes_sim_panel_pos', JSON.stringify(lastPos));
                      } catch {
                        // ignore
                      }
                    }
                  }}
                  onPointerCancel={() => {
                    simPanelDragRef.current = null;
                  }}
                  style={{ touchAction: 'none' }}
                  className="flex items-center justify-between pb-1.5 border-b border-[#e8e2d6] cursor-grab active:cursor-grabbing"
                  title="Σύρε από εδώ για μετακίνηση του παραθύρου Προσομοίωσης"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#234978]" />
                    <span className="text-xs font-bold text-[#234978]">
                      Προσομοίωση
                    </span>
                    <span className="text-[11px] text-[#a8a29e] font-bold ml-0.5">⠿</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowSimulationPanel(false);
                      // Pause active motion when closing the control panel, while keeping all simulations visible on paper
                      if (isSimulating) setIsSimulating(false);
                      if (isGravityRunning) setIsGravityRunning(false);
                      clearGravityScene();
                      if (isSpringSimulating && !isSpringPaused) setIsSpringPaused(true);
                      if (!showHeatStopwatch && heatSim.activeHeatSim?.isRunning) {
                        heatSim.pauseHeatingAndSim();
                      }
                      const curF = getActiveForceSim(activePage);
                      if (curF && curF.mode === 'pendulum' && !curF.isPaused && !showPendulumStopwatch) {
                        const pSt = pendulumPhysRef.current[curF.id];
                        updateActivePage(
                          (p) => ({
                            ...p,
                            forceSims: (p.forceSims || []).map((f) =>
                              f.id === curF.id
                                ? { ...f, isPaused: true, pendulumAngleRad: pSt?.ang ?? f.pendulumAngleRad }
                                : f
                            ),
                          }),
                          false
                        );
                      }
                      renderStaticSceneRef.current();
                    }}
                    className="p-1 rounded-lg hover:bg-[#efebe3] text-[#64748b] hover:text-[#234978] cursor-pointer transition"
                    title="Κλείσιμο παραθύρου"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Top Standalone Simulations Library Button ("Βιβλιοθήκη") */}
                <button
                  ref={simLibraryBtnRef}
                  type="button"
                  onClick={() => {
                    if (showSimLibraryModal) {
                      setShowSimLibraryModal(false);
                      return;
                    }
                    const btn = simLibraryBtnRef.current;
                    if (btn) {
                      const bRect = btn.getBoundingClientRect();
                      const panelEl = btn.closest('[data-ui-panel="true"]') as HTMLElement | null;
                      const pRect = panelEl ? panelEl.getBoundingClientRect() : bRect;
                      setSimLibraryAnchorRect({
                        top: bRect.top,
                        bottom: bRect.bottom,
                        left: pRect.left,
                        right: pRect.right,
                      });
                    }
                    setShowSimLibraryModal(true);
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg border shadow-2xs transition active:scale-[0.985] cursor-pointer ${
                    showSimLibraryModal
                      ? 'bg-[#1b2a4a] text-white border-[#1b2a4a]'
                      : 'bg-[#fdfbf7]/85 hover:bg-white border-[#d9d1c2] hover:border-[#234978]/50 text-[#1b2a4a]'
                  }`}
                  title={
                    isEn
                      ? 'Open Interactive Simulations Library (Video Motion Analysis, Electricity, Biology & more)'
                      : 'Άνοιγμα Βιβλιοθήκης Διαδραστικών Προσομοιώσεων (Video Motion Analysis, Ηλεκτρισμός κ.ά.)'
                  }
                >
                  <span className="flex items-center gap-2 text-xs font-semibold">
                    <Library className={`w-3.5 h-3.5 ${showSimLibraryModal ? 'text-white' : 'text-[#234978]'}`} />
                    <span>{isEn ? 'Library' : 'Βιβλιοθήκη'}</span>
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded-[5px] text-[10px] font-semibold ${
                      showSimLibraryModal
                        ? 'bg-white/20 text-white'
                        : 'bg-[#234978]/12 text-[#234978]'
                    }`}
                  >
                    {SIM_LIBRARY_ITEMS.length}
                  </span>
                </button>

                {showSimLibraryModal && (
                  <React.Suspense fallback={null}>
                    <LazySimLibraryModal
                      anchorRect={simLibraryAnchorRect}
                      onClose={() => setShowSimLibraryModal(false)}
                      onOpenSimTab={(item) => {
                        setShowSimLibraryModal(false);
                        ctx.openSimLibraryTab?.(item);
                      }}
                      onEmbedSimInPage={(item) => {
                        ctx.embedSimInActivePage?.(item);
                        setShowSimulationPanel(false);
                      }}
                    />
                  </React.Suspense>
                )}

                {/* Top-Level Physics & Chemistry Simulation Category Switcher (Horizontal Swipeable / Scrollable) */}
                <div
                  onWheel={(e) => {
                    if (e.deltaY !== 0 && !e.deltaX) {
                      e.currentTarget.scrollLeft += e.deltaY;
                    }
                  }}
                  className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#efebe3]/65 backdrop-blur-md border border-white/70 shadow-inner select-none"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSimActiveCategory('circuits');
                      if (!isSimulating) {
                        const existingCircuitSim = getActiveCircuitSim(activePage);
                        if (existingCircuitSim) {
                          setSimCircuitSwitchClosed(Boolean(existingCircuitSim.switchClosed));
                          setIsSimulating(true);
                        }
                      }
                    }}
                    className={`shrink-0 py-1 px-1.5 rounded-md text-[11px] font-bold whitespace-nowrap flex items-center justify-center transition cursor-pointer ${
                      simActiveCategory === 'circuits'
                        ? 'bg-[#234978] text-white shadow-xs'
                        : 'text-[#475569] hover:text-[#234978] hover:bg-[#fdfbf7]'
                    }`}
                  >
                    <span>Κυκλώματα</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSimActiveCategory('springs')}
                    className={`shrink-0 py-1 px-1.5 rounded-md text-[11px] font-bold whitespace-nowrap flex items-center justify-center transition cursor-pointer ${
                      simActiveCategory === 'springs'
                        ? 'bg-[#234978] text-white shadow-xs'
                        : 'text-[#475569] hover:text-[#234978] hover:bg-[#fdfbf7]'
                    }`}
                  >
                    <span>Ελατήρια</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSimActiveCategory('forces');
                      const existingF = getActiveForceSim(activePage);
                      if (existingF) {
                        setForceSimSubTab(existingF.mode);
                      }
                    }}
                    className={`shrink-0 py-1 px-1.5 rounded-md text-[11px] font-bold whitespace-nowrap flex items-center justify-center transition cursor-pointer ${
                      simActiveCategory === 'forces'
                        ? 'bg-[#234978] text-white shadow-xs'
                        : 'text-[#475569] hover:text-[#234978] hover:bg-[#fdfbf7]'
                    }`}
                  >
                    <span>Δυνάμεις</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSimActiveCategory('heat');
                    }}
                    className={`shrink-0 py-1 px-1.5 rounded-md text-[11px] font-bold whitespace-nowrap flex items-center justify-center transition cursor-pointer ${
                      simActiveCategory === 'heat'
                        ? 'bg-[#234978] text-white shadow-xs'
                        : 'text-[#475569] hover:text-[#234978] hover:bg-[#fdfbf7]'
                    }`}
                  >
                    <span>Θερμότητα</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSimActiveCategory('atoms');
                    }}
                    className={`shrink-0 py-1 px-1.5 rounded-md text-[11px] font-bold whitespace-nowrap flex items-center justify-center transition cursor-pointer ${
                      simActiveCategory === 'atoms'
                        ? 'bg-[#234978] text-white shadow-xs'
                        : 'text-[#475569] hover:text-[#234978] hover:bg-[#fdfbf7]'
                    }`}
                  >
                    <span>Άτομο</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSimActiveCategory('gravity');
                    }}
                    className={`shrink-0 py-1 px-1.5 rounded-md text-[11px] font-bold whitespace-nowrap flex items-center justify-center transition cursor-pointer ${
                      simActiveCategory === 'gravity'
                        ? 'bg-[#234978] text-white shadow-xs'
                        : 'text-[#475569] hover:text-[#234978] hover:bg-[#fdfbf7]'
                    }`}
                  >
                    <span>Μηχανική</span>
                  </button>
                </div>

                <React.Suspense fallback={null}>
                {simActiveCategory === 'gravity' ? (
                  <LazyGravityControlPanel
                    config={gravityConfig}
                    setConfig={setGravityConfig}
                    isRunning={isGravityRunning}
                    onToggleRun={() => {
                      if (!isGravityRunning) {
                        const effImgCount =
                          selectedImageIds.length > 0
                            ? selectedImageIds.length
                            : selectedImageId
                            ? 1
                            : 0;
                        // If user currently has a Lasso selection (strokes and/or images), load it automatically on Play!
                        if (selectedStrokeIds.length > 0 || effImgCount > 0) {
                          const ok = loadGravityFromLasso();
                          if (!ok) return;
                        } else if (gravityBodiesRef.current.length === 0) {
                          showToast('ℹ️ Επίλεξε πρώτα με το Λάσο το σώμα και το δάπεδο/καμπύλη!');
                          return;
                        }
                      }
                      setIsGravityRunning((r: any) => !r);
                    }}
                    onReset={resetGravityScene}
                    onStepGravity={stepGravityByDelta}
                    canStepBack={Boolean(gravityStepMeta?.canStepBack)}
                    elapsedSec={gravityStepMeta?.elapsedSec ?? 0}
                    onLoadFromLasso={loadGravityFromLasso}
                    onPinSelectedAsFloor={pinSelectedAsGravityFloor}
                    onClearScene={clearGravityScene}
                    lassoSelectedCount={
                      selectedStrokeIds.length +
                      (selectedImageIds.length > 0
                        ? selectedImageIds.length
                        : selectedImageId
                        ? 1
                        : 0)
                    }
                    hasBoundScene={gravityBoundCount > 0}
                    bodies={gravityBodiesUi}
                    segmentCount={gravitySegmentCount}
                    energy={gravityEnergyStats}
                    onToggleBodyPin={toggleGravityBodyPin}
                    onSetInitialSpeed={setGravityInitialSpeed}
                    hasSavedPreset={Boolean(
                      activePage?.savedGravityPreset ||
                        (activePage?.savedGravityPresets && activePage.savedGravityPresets.length > 0)
                    )}
                    savedPresetCount={
                      activePage?.savedGravityPresets?.length ||
                      (activePage?.savedGravityPreset ? 1 : 0)
                    }
                    onSavePresetToPage={ctx.saveCurrentGravityPresetToPage}
                    onRemovePresetFromPage={ctx.removeGravityPresetFromPage}
                    selectedShapePreset={ctx.activeTool === 'shape' ? ctx.shapePreset : null}
                    onSelectMechanicsObject={(presetId, label) => {
                      setShapePreset(presetId);
                      setActiveTool('shape');
                      if (ctx.lastCreatedShapeIdsRef) {
                        ctx.lastCreatedShapeIdsRef.current = [];
                      }
                      showToast(`⚙️ Έτοιμο για σχεδίαση: ${label}`);
                    }}
                  />
                ) : simActiveCategory === 'circuits' ? (
                  <LazyCircuitControlPanel
                    activeNotebook={activeNotebook}
                    activePage={activePage}
                    otherNotebookSims={otherNotebookSims.circuits}
                    onJumpToExternalSim={(ext) =>
                      jumpToExternalSim({ ...ext, category: 'circuits' })
                    }
                    selectedStrokeIds={selectedStrokeIds}
                    selectedShapePreset={ctx.activeTool === 'shape' ? ctx.shapePreset : null}
                    onSelectCircuitObject={(presetId, label) => {
                      setShapePreset(presetId);
                      setActiveTool('shape');
                      if (ctx.lastCreatedShapeIdsRef) {
                        ctx.lastCreatedShapeIdsRef.current = [];
                      }
                      showToast(`⚡ Έτοιμο για σχεδίαση: ${label}`);
                    }}
                    isSimulating={isSimulating}
                    simCircuitSwitchClosed={simCircuitSwitchClosed}
                    simShowElectrons={simShowElectrons}
                    simFlowDirection={simFlowDirection}
                    simShowDarkWireTrack={simShowDarkWireTrack}
                    simSpeedMultiplier={simSpeedMultiplier}
                    editingSimId={editingSimId}
                    editingSimName={editingSimName}
                    setEditingSimId={setEditingSimId}
                    setEditingSimName={setEditingSimName}
                    onCommitSimName={(simPageId, simId, trimmed) => {
                      userEditedInSessionRef.current.add(activeNotebook.id);
                      saveUserEditedSessionIds(userEditedInSessionRef.current);
                      const targetNb = notebooksRef.current.find((n: any) => n.id === activeNotebook.id);
                      const targetPg = targetNb?.pages.find((p: any) => p.id === simPageId);
                      if (targetPg) pushUndoSnapshot(targetPg);
                      const nextNbs = notebooksRef.current.map((nb: any) =>
                        nb.id !== activeNotebook.id
                          ? nb
                          : {
                              ...nb,
                              updatedAt: getMonotonicIsoTimestamp(),
                              pages: nb.pages.map((p: any) =>
                                p.id !== simPageId
                                  ? p
                                  : {
                                      ...p,
                                      circuitSims: (p.circuitSims || []).map((s: any) =>
                                        s.id === simId ? { ...s, name: trimmed } : s
                                      ),
                                    }
                              ),
                            }
                      );
                      notebooksRef.current = nextNbs;
                      const updatedNb = nextNbs.find((n: any) => n.id === activeNotebook.id);
                      if (updatedNb) activeNotebookLiveRef.current = updatedNb;
                      setNotebooks(nextNbs);
                      setIsDirty(true);
                      setSyncStatus('dirty');
                      setEditingSimId(null);
                    }}
                    onSelectSim={({ sim, pageId: simPageId, pageIdx: simPageIdx }) => {
                      lastDetectedSimIdRef.current = sim.id;
                      const nextNbs = notebooksRef.current.map((nb: any) =>
                        nb.id !== activeNotebook.id
                          ? nb
                          : {
                              ...nb,
                              pages: nb.pages.map((p: any) =>
                                p.id !== simPageId
                                  ? p
                                  : {
                                      ...p,
                                      circuitSims: (p.circuitSims || []).map((cs: any) =>
                                        cs.id === p.activeCircuitSimId
                                          ? { ...cs, switchClosed: simCircuitSwitchClosed }
                                          : cs
                                      ),
                                      activeCircuitSimId: sim.id,
                                    }
                              ),
                            }
                      );
                      notebooksRef.current = nextNbs;
                      const updatedNb = nextNbs.find((n: any) => n.id === activeNotebook.id);
                      if (updatedNb) activeNotebookLiveRef.current = updatedNb;
                      setNotebooks(nextNbs);
                      setSelectedStrokeIds([]);
                      setIsSimulating(true);
                      setSimCircuitSwitchClosed(Boolean(sim.switchClosed));
                      if (sim.flowDirection) setSimFlowDirection(sim.flowDirection);
                      if (typeof sim.showElectrons === "boolean") setSimShowElectrons(sim.showElectrons);
                      if (typeof sim.speedMultiplier === "number") setSimSpeedMultiplier(sim.speedMultiplier);
                      if (typeof sim.showDarkWireTrack === "boolean") setSimShowDarkWireTrack(sim.showDarkWireTrack);
                      if (!isCircuitSimVisibleInViewport(simPageIdx, sim)) {
                        scrollToCircuitSim(simPageIdx, sim);
                      }
                    }}
                    onRemoveSim={({ sim, pageId: simPageId }) => {
                      userEditedInSessionRef.current.add(activeNotebook.id);
                      saveUserEditedSessionIds(userEditedInSessionRef.current);
                      const targetNb = notebooksRef.current.find((n: any) => n.id === activeNotebook.id);
                      const targetPg = targetNb?.pages.find((p: any) => p.id === simPageId);
                      if (targetPg) pushUndoSnapshot(targetPg);
                      const nextNbs = notebooksRef.current.map((nb: any) => {
                        if (nb.id !== activeNotebook.id) return nb;
                        const nextPages = nb.pages.map((p: any) => {
                          if (p.id !== simPageId) return p;
                          const remaining = (p.circuitSims || []).filter((s: any) => s.id !== sim.id);
                          const nextActiveId =
                            p.activeCircuitSimId === sim.id ? remaining[0]?.id : p.activeCircuitSimId;
                          let nextStrokes = p.strokes;
                          if (sim.rawStrokesBackup && sim.rawStrokesBackup.length > 0) {
                            const simIdSet = new Set(sim.strokeIds);
                            const kept = p.strokes.filter((s: any) => !simIdSet.has(s.id));
                            nextStrokes = [...kept, ...sim.rawStrokesBackup];
                          }
                          return {
                            ...p,
                            strokes: nextStrokes,
                            circuitSims: remaining,
                            activeCircuitSimId: nextActiveId,
                          };
                        });
                        const anyLeft = nextPages.some((p: any) => getValidCircuitSims(p).length > 0);
                        if (!anyLeft) {
                          setIsSimulating(false);
                        }
                        return {
                          ...nb,
                          updatedAt: getMonotonicIsoTimestamp(),
                          pages: nextPages,
                        };
                      });
                      notebooksRef.current = nextNbs;
                      const updatedNb = nextNbs.find((n: any) => n.id === activeNotebook.id);
                      if (updatedNb) activeNotebookLiveRef.current = updatedNb;
                      setNotebooks(nextNbs);
                      setIsDirty(true);
                      setSyncStatus('dirty');
                      staticPageRenderCacheRef.current.delete(simPageId);
                      queueMicrotask(() => renderStaticSceneRef.current?.());
                      showToast(
                        `🗑️ Το κύκλωμα "${sim.name}" αφαιρέθηκε. Το σχέδιο παραμένει ως απλό σκίτσο!`
                      );
                    }}
                    onRegisterFromLasso={() => {
                      registerOrActivateSimFromLasso();
                    }}
                    onTogglePlayPause={() => {
                      if (!isSimulating) {
                        const activeSim = getActiveCircuitSim(activePage);
                        if (!activeSim) {
                          showToast(
                            '🎯 Επιλέξτε με το Λάσο το κύκλωμα στο χαρτί και πατήστε «+ Νέο Κύκλωμα»!'
                          );
                          return;
                        }
                        setSimCircuitSwitchClosed(Boolean(activeSim.switchClosed));
                        setIsSimulating(true);
                      } else {
                        setIsSimulating(false);
                      }
                    }}
                    onJoinAndAlign={() => {
                      const activeSim = getActiveCircuitSim(activePage);
                      if (selectedStrokeIds.length > 0) {
                        const rawSelSet = new Set(selectedStrokeIds);
                        const selGroupIds = new Set(
                          activePage.strokes
                            .filter((s) => rawSelSet.has(s.id) && s.groupId)
                            .map((s) => s.groupId!)
                        );
                        const expandedStrokes = activePage.strokes.filter(
                          (s) => rawSelSet.has(s.id) || (s.groupId && selGroupIds.has(s.groupId))
                        );
                        const expandedIdSet = new Set(expandedStrokes.map((s) => s.id));
                        const joinHandRec = recognizeHandDrawnCircuitSymbols(
                          expandedStrokes,
                          activePage.texts || [],
                          {
                            requireCircuitContext: false,
                            explicitCircuitIntent: true,
                            convertFreehandWires: true,
                          }
                        );
                        const alignedSubset = autoAlignAndConnectCircuit(
                          joinHandRec.changed ? joinHandRec.strokes : expandedStrokes
                        );
                        const alignedIds = alignedSubset.map((s) => s.id);
                        const replaceJoinSet = new Set<string>([
                          ...expandedIdSet,
                          ...(joinHandRec.changed ? joinHandRec.removedStrokeIds : []),
                        ]);
                        const removeJoinTextSet = new Set<string>(
                          joinHandRec.changed ? joinHandRec.removedTextIds : []
                        );

                        const compsInJoin = getCircuitComponentsWithTerminals(alignedSubset);
                        const compIdsInJoin = new Set<string>();
                        for (const c of compsInJoin) {
                          for (const id of c.strokeIds) compIdsInJoin.add(id);
                        }
                        const extWireCount = alignedSubset.filter(
                          (s) =>
                            !compIdsInJoin.has(s.id) &&
                            s.isShape &&
                            (!s.shapeType || s.shapeType === "line")
                        ).length;

                        if (compsInJoin.length > 0 && extWireCount === 0) {
                          const nextStrokesSnapshot: StrokeObject[] = [];
                          let insertedOpen = false;
                          for (const s of activePage.strokes) {
                            if (replaceJoinSet.has(s.id)) {
                              if (!insertedOpen) {
                                nextStrokesSnapshot.push(...alignedSubset);
                                insertedOpen = true;
                              }
                              continue;
                            }
                            nextStrokesSnapshot.push(s);
                          }
                          if (!insertedOpen) nextStrokesSnapshot.push(...alignedSubset);
                          handleStartCircuitCompletion(
                            nextStrokesSnapshot,
                            alignedIds,
                            replaceJoinSet,
                            removeJoinTextSet
                          );
                          return;
                        }

                        const validSimsNow = getValidCircuitSims(activePage);
                        const matchingSim = validSimsNow.find((sim) => {
                          const overlap = sim.strokeIds.filter((id) => replaceJoinSet.has(id)).length;
                          return (
                            overlap >=
                            Math.max(1, Math.min(sim.strokeIds.length, replaceJoinSet.size) * 0.4)
                          );
                        });
                        const targetSimId =
                          matchingSim?.id ||
                          `sim-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
                        const targetSimName =
                          matchingSim?.name || getNextDefaultSimName(activePage);

                        updateActivePage((page) => {
                          const nextStrokes: StrokeObject[] = [];
                          let inserted = false;
                          for (const s of page.strokes) {
                            if (replaceJoinSet.has(s.id)) {
                              if (!inserted) {
                                nextStrokes.push(...alignedSubset);
                                inserted = true;
                              }
                              continue;
                            }
                            nextStrokes.push(s);
                          }
                          if (!inserted) nextStrokes.push(...alignedSubset);
                          const currentValid = getValidCircuitSims(page);
                          const nextSims: CircuitSimConfig[] = matchingSim
                            ? currentValid.map((sim) =>
                                sim.id === matchingSim.id
                                  ? {
                                      ...sim,
                                      strokeIds: alignedIds,
                                      switchClosed:
                                        typeof sim.switchClosed === "boolean"
                                          ? sim.switchClosed
                                          : false,
                                      flowDirection: sim.flowDirection || "electrons",
                                      showElectrons:
                                        typeof sim.showElectrons === "boolean"
                                          ? sim.showElectrons
                                          : true,
                                      speedMultiplier:
                                        typeof sim.speedMultiplier === "number"
                                          ? sim.speedMultiplier
                                          : 1.0,
                                      showDarkWireTrack:
                                        typeof sim.showDarkWireTrack === "boolean"
                                          ? sim.showDarkWireTrack
                                          : false,
                                      componentMode: sim.componentMode || "pictorial",
                                    }
                                  : sim
                              )
                            : [
                                ...currentValid,
                                {
                                  id: targetSimId,
                                  name: targetSimName,
                                  strokeIds: alignedIds,
                                  switchClosed: false,
                                  flowDirection: "electrons",
                                  showElectrons: true,
                                  speedMultiplier: 1.0,
                                  showDarkWireTrack: false,
                                  componentMode: "pictorial",
                                },
                              ];
                          return {
                            ...page,
                            strokes: nextStrokes,
                            texts:
                              removeJoinTextSet.size > 0
                                ? (page.texts || []).filter((t) => !removeJoinTextSet.has(t.id))
                                : page.texts,
                            circuitSims: nextSims,
                            activeCircuitSimId: targetSimId,
                          };
                        });
                        setSelectedStrokeIds([]);
                        setCircuitAlignFlashStart(performance.now());
                        setIsSimulating(true);
                        showToast(`📐 [${targetSimName}] Τα στοιχεία αναγνωρίστηκαν & οι αγωγοί ενώθηκαν!`);
                        return;
                      }
                      if (!activeSim) {
                        showToast("🎯 Επιλέξτε πρώτα ένα κύκλωμα με το Λάσο!");
                        return;
                      }
                      updateActivePage((page) =>
                        runScopedCircuitOperationOnPage(
                          page,
                          (sub) => autoAlignAndConnectCircuit(sub),
                          activeSim.id
                        )
                      );
                      setSelectedStrokeIds([]);
                      setCircuitAlignFlashStart(performance.now());
                      setIsSimulating(true);
                      showToast(`📐 [${activeSim.name}] Οι αγωγοί ευθυγραμμίστηκαν & ενώθηκαν!`);
                    }}
                    onStartCompletion={() => handleStartCircuitCompletion()}
                    hasActiveProposal={Boolean(circuitProposal && circuitProposal.pageId === activePage.id)}
                    onAcceptProposal={() => acceptCircuitCompletionProposal()}
                    onCancelProposal={() => cancelCircuitCompletionProposal()}
                    onToggleSwitch={(next) => {
                      const activeSim = getActiveCircuitSim(activePage);
                      setSimCircuitSwitchClosed(next);
                      if (activeSim) {
                        updateActivePage((page) => ({
                          ...page,
                          circuitSims: (page.circuitSims || []).map((s) =>
                            s.id === activeSim.id ? { ...s, switchClosed: next } : s
                          ),
                        }));
                      }
                      setIsSimulating(true);
                      if (activeSim) {
                        showToast(
                          next
                            ? `🟢 [${activeSim.name}] Διακόπτης: Κλειστός`
                            : `🔴 [${activeSim.name}] Διακόπτης: Ανοιχτός`
                        );
                      }
                    }}
                    onConvertMode={(mode) => handleConvertActiveCircuitMode(mode)}
                    onChangeShowElectrons={(checked) => {
                      const activeSim = getActiveCircuitSim(activePage);
                      setSimShowElectrons(checked);
                      if (activeSim) {
                        updateActivePage((page) => ({
                          ...page,
                          circuitSims: (page.circuitSims || []).map((s) =>
                            s.id === activeSim.id ? { ...s, showElectrons: checked } : s
                          ),
                        }));
                      }
                    }}
                    onChangeFlowDirection={(dir) => {
                      const activeSim = getActiveCircuitSim(activePage);
                      setSimFlowDirection(dir);
                      setSimParticleStyle(dir === "conventional" ? "blue-electrons" : "green-energy");
                      if (activeSim) {
                        updateActivePage((page) => ({
                          ...page,
                          circuitSims: (page.circuitSims || []).map((s) =>
                            s.id === activeSim.id ? { ...s, flowDirection: dir } : s
                          ),
                        }));
                      }
                    }}
                    onChangeDarkWireTrack={(checked) => {
                      const activeSim = getActiveCircuitSim(activePage);
                      setSimShowDarkWireTrack(checked);
                      if (activeSim) {
                        updateActivePage((page) => ({
                          ...page,
                          circuitSims: (page.circuitSims || []).map((s) =>
                            s.id === activeSim.id ? { ...s, showDarkWireTrack: checked } : s
                          ),
                        }));
                      }
                    }}
                    onChangeSpeedMultiplier={(val) => {
                      const activeSim = getActiveCircuitSim(activePage);
                      setSimSpeedMultiplier(val);
                      if (activeSim) {
                        updateActivePage((page) => ({
                          ...page,
                          circuitSims: (page.circuitSims || []).map((s) =>
                            s.id === activeSim.id ? { ...s, speedMultiplier: val } : s
                          ),
                        }));
                      }
                    }}
                  />
                ) : simActiveCategory === 'springs' ? (
                <SpringControlPanel ctx={ctx} />
                ) : simActiveCategory === 'forces' ? (
                <ForceAndPendulumControlPanel ctx={ctx} />
                ) : simActiveCategory === 'atoms' ? (
                <AtomReactionControlPanel ctx={ctx} />
                ) : simActiveCategory === 'heat' ? (
                  <LazyHeatControlPanel
                    sim={heatSim.activeHeatSim}
                    locationLabel={`📁 ${activeNotebook.folder || 'Γενικά'} / ${activeNotebook.title}`}
                    otherNotebookSims={otherNotebookSims.heat}
                    onJumpToExternalSim={(ext: any) =>
                      jumpToExternalSim({ ...ext, category: 'heat' })
                    }
                    onToggleRun={() => {
                      const willRun = !heatSim.activeHeatSim?.isRunning;
                      if (willRun) {
                        if (!showHeatStopwatch) {
                          toggleHeatStopwatch(true);
                        }
                        heatSim.startHeatingAndSim();
                        setHeatStopwatchRunning(true);
                      } else {
                        heatSim.pauseHeatingAndSim();
                        setHeatStopwatchRunning(false);
                      }
                    }}
                    onReset={() => {
                      heatSim.resetSim();
                      setHeatStopwatchRunning(false);
                      setHeatStopwatchElapsedMs(0);
                    }}
                    onToggleGraph={heatSim.toggleGraph}
                    showStopwatch={showHeatStopwatch}
                    ambientTemperature={heatSim.activeHeatSim?.ambientTemperature ?? 20}
                    onSetAmbientTemperature={heatSim.setAmbientTemperature}
                    onToggleStopwatch={toggleHeatStopwatch}
                    onToggleBurner={heatSim.toggleBurner}
                    onFillContainer={() => {
                      heatSim.handleFillContainer();
                      renderStaticSceneRef.current?.();
                    }}
                    onAddObject={(type: any) => {
                      let spawnX = 340;
                      let spawnY = 400;
                      if (activeCanvasRef.current) {
                        try {
                          const pt = getCanvasPointFromNative(window.innerWidth / 2, window.innerHeight / 2);
                          if (Number.isFinite(pt.x) && Number.isFinite(pt.y)) {
                            const pW = getPageLogicalWidth(activePage);
                            const pH = getPageLogicalHeight(activePage);
                            spawnX = Math.max(90, Math.min(pW - 90, pt.x));
                            spawnY = Math.max(110, Math.min(pH - 110, pt.y));
                          }
                        } catch {
                          spawnX = 340;
                          spawnY = 400;
                        }
                      }
                      heatSim.handleAddObject(type, spawnX, spawnY);
                      setShapePreset(type);
                      setActiveTool('shape');
                      renderStaticSceneRef.current?.();
                      showToast('✨ Προστέθηκε στο χαρτί!');
                    }}
                    selectedStrokeIdsCount={selectedStrokeIds.length}
                    onConvertLassoSketch={() => {
                      const converted = heatSim.handleConvertLassoSketch(selectedStrokeIds, activePage.strokes);
                      if (converted) {
                        setSelectedStrokeIds([]);
                        showToast('✨ Το σκίτσο μετατράπηκε επιτυχώς σε εργαστηριακό αντικείμενο!');
                      } else {
                        showToast('ℹ️ Δεν αναγνωρίστηκε εργαστηριακό αντικείμενο από το σκίτσο.');
                      }
                    }}
                  />
                ) : null}
                </React.Suspense>
              </div>
  );
};

export default SimulationHostPanel;
