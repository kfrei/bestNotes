import React from "react";
import { Atom, Plus, RotateCcw, Ruler, X } from "lucide-react";
import { CircuitSimConfig, StrokeObject, getPageLogicalHeight, getPageLogicalWidth } from "../../types/note";
import { WarmStudioToggle } from "../WarmStudioToggle";
import { SimStepPlaybackCard } from "../../simulations/ui/SimStepPlaybackCard";
import { autoAlignAndConnectCircuit, getActiveCircuitSim, getCircuitComponentsWithTerminals, getValidCircuitSims, recognizeHandDrawnCircuitSymbols, runScopedCircuitOperationOnPage } from "../../simulations";
import { getMonotonicIsoTimestamp, saveUserEditedSessionIds } from "../../services/storage";
import { getPeriodicElementByZ } from "../../utils/periodicTableData";
import type { Notebook, NotePage, ForceSimConfig, AtomSimConfig } from "../../types/note";


const LazyGravityControlPanel = React.lazy(() =>
  import("../../simulations/modules/gravity/GravityControlPanel").then((m) => ({ default: m.GravityControlPanel }))
);
const LazyCircuitControlPanel = React.lazy(() =>
  import("../../simulations/modules/circuits/CircuitControlPanel").then((m) => ({ default: m.CircuitControlPanel }))
);
const LazyHeatControlPanel = React.lazy(() =>
  import("../../simulations/modules/heat/HeatControlPanel").then((m) => ({ default: m.HeatControlPanel }))
);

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

  const [springStepSec, setSpringStepSec] = React.useState(0.05);
  const [pendulumStepSec, setPendulumStepSec] = React.useState(0.05);
  const [, setStepUiTick] = React.useState(0);

  const stepSpringByDelta = (direction: -1 | 1, dt: number) => {
    const nextT = Math.max(0, Math.round((springSimElapsedRef.current + direction * dt) * 1000) / 1000);
    springSimElapsedRef.current = nextT;
    springSimLastFrameTimeRef.current = null;
    wakeSimCanvas?.();
    renderStaticSceneRef.current?.();
    setStepUiTick((t) => t + 1);
  };

  const stepPendulumByDelta = (fSim: ForceSimConfig, direction: -1 | 1, dt: number) => {
    const L = fSim.rodLengthPx || 230;
    const L_m = Math.max(0.2, L / 230);
    const G = 9.81;
    let pState = pendulumPhysRef.current[fSim.id];
    if (!pState) {
      pState = {
        ang: fSim.pendulumAngleRad ?? Math.PI / 4,
        av: fSim.pendulumAngVel ?? 0,
        lastTime: performance.now(),
        trajectory: [],
        elapsedSec: 0,
      };
      pendulumPhysRef.current[fSim.id] = pState;
    }
    const subSteps = Math.max(12, Math.round(dt * 400));
    const subDt = dt / subSteps;
    if (direction === 1) {
      for (let k = 0; k < subSteps; k++) {
        const aa = (-G / L_m) * Math.sin(pState.ang);
        pState.av += aa * subDt;
        pState.ang += pState.av * subDt;
      }
      pState.elapsedSec = Math.round(((pState.elapsedSec || 0) + dt) * 1000) / 1000;
    } else {
      for (let k = 0; k < subSteps; k++) {
        pState.ang -= pState.av * subDt;
        const aa = (-G / L_m) * Math.sin(pState.ang);
        pState.av -= aa * subDt;
      }
      pState.elapsedSec = Math.max(0, Math.round(((pState.elapsedSec || 0) - dt) * 1000) / 1000);
    }
    pState.lastTime = performance.now();
    wakeSimCanvas?.();
    setStepUiTick((t) => t + 1);
  };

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
                      gravityOffsetsRef.current.clear();
                      gravityHiddenStrokeIdsRef.current.clear();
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
                  /* ==========================================================
                     TAB 2: "🌀 ΕΛΑΤΗΡΙΑ" (Harmonic Oscillation & Live Graphs)
                     ========================================================== */
                  (() => {
                    const allSpringSims = getAllNotebookSpringSims(activeNotebook);
                    const activeSpring = getActiveSpringSim(activePage);
                    const nextSpringLabel = getNextDefaultSpringSimName(activePage);
                    const hasSelectedSpring =
                      selectedStrokeIds.length > 0 &&
                      activePage.strokes.some(
                        (s) => selectedStrokeIds.includes(s.id) && s.shapeType === 'spring'
                      );

                    return (
                      <div className="space-y-2.5">
                        {/* 1. Named Spring Simulations Selector (ελατήριο1, ελατήριο2, ...) */}
                        <div className="ipados-liquid-card bg-white/45 backdrop-blur-md rounded-2xl p-2.5 border border-white/80 shadow-2xs space-y-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              registerOrActivateSpringSimFromLasso();
                            }}
                            className={`w-full py-1.5 px-2.5 rounded-lg font-semibold text-[11px] flex items-center justify-center gap-1.5 shadow-2xs transition cursor-pointer ${
                              hasSelectedSpring
                                ? 'bg-[#234978] hover:bg-[#1c3c63] text-white'
                                : 'bg-[#efebe3] hover:bg-[#e4ded2] text-[#234978] border border-[#dfd8cb]'
                            }`}
                            title="Επιλέξτε στο χαρτί όλα τα αντικείμενα του ελατηρίου (στήριγμα, ελατήριο, σώμα) και πατήστε για δημιουργία νέας προσομοίωσης"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Νέο Ελατήριο ({nextSpringLabel})</span>
                          </button>

                          {allSpringSims.length > 0 || otherNotebookSims.springs.length > 0 ? (
                            <>
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                                  Ενεργό Ελατήριο:
                                </span>
                              </div>
                              <div className="flex flex-wrap gap-1">
                                {allSpringSims.map((entry: any) => {
                                  const { sim, pageId: spPageId, pageIdx: spPageIdx } = entry;
                                  const isCurrent =
                                    spPageId === activePage.id && activeSpring?.id === sim.id;
                                  const isEditingThis = editingSpringSimId === sim.id;
                                  const commitSpringName = () => {
                                    const trimmed = editingSpringSimName.trim() || sim.name;
                                    const targetNb = notebooksRef.current.find((n: any) => n.id === activeNotebook.id);
                                    const targetPg = targetNb?.pages.find((p: any) => p.id === spPageId);
                                    if (targetPg && trimmed !== sim.name) pushUndoSnapshot(targetPg);
                                    const nextNbs = notebooksRef.current.map((nb: any) =>
                                      nb.id !== activeNotebook.id
                                        ? nb
                                        : {
                                            ...nb,
                                            updatedAt: getMonotonicIsoTimestamp(),
                                            pages: nb.pages.map((p: any) =>
                                              p.id !== spPageId
                                                ? p
                                                : {
                                                    ...p,
                                                    springSims: (p.springSims || []).map((s: any) =>
                                                      s.id === sim.id ? { ...s, name: trimmed } : s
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
                                    setEditingSpringSimId(null);
                                  };
                                  const simLocationLabel = `📁 ${activeNotebook.folder || 'Γενικά'} / ${activeNotebook.title}`;
                                  return (
                                    <div
                                      key={sim.id}
                                      className={`relative group inline-flex items-center rounded-lg border text-[11px] font-bold transition ${
                                        isCurrent
                                          ? 'bg-emerald-50 text-emerald-700 border-emerald-500/60 shadow-2xs'
                                          : 'bg-[#fdfbf7] text-slate-900 border-[#dfd8cb] hover:bg-[#efebe3]'
                                      }`}
                                    >
                                      {!isEditingThis && (
                                        <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute left-0 bottom-full mb-1.5 z-50 w-max max-w-[215px] px-2 py-1 rounded-lg bg-[#1b2a4a] text-white text-[10px] font-medium shadow-md leading-snug whitespace-normal break-words">
                                          {simLocationLabel}
                                        </span>
                                      )}
                                      {isEditingThis ? (
                                        <input
                                          type="text"
                                          value={editingSpringSimName}
                                          autoFocus
                                          onChange={(e) => setEditingSpringSimName(e.target.value)}
                                          onBlur={commitSpringName}
                                          onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                              e.preventDefault();
                                              commitSpringName();
                                            } else if (e.key === 'Escape') {
                                              e.preventDefault();
                                              setEditingSpringSimId(null);
                                            }
                                          }}
                                          className="w-16 px-1.5 py-0.5 m-0.5 rounded bg-white border border-[#234978] text-[11px] font-bold text-[#234978] focus:outline-none"
                                        />
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setNotebooks((prev) =>
                                              prev.map((nb) =>
                                                nb.id !== activeNotebook.id
                                                  ? nb
                                                  : {
                                                      ...nb,
                                                      pages: nb.pages.map((p) =>
                                                        p.id === spPageId
                                                          ? { ...p, activeSpringSimId: sim.id }
                                                          : p
                                                      ),
                                                    }
                                              )
                                            );
                                            setSelectedStrokeIds([]);
                                            scrollToSpringSim(spPageIdx, sim);
                                          }}
                                          className="pl-2 pr-1 py-1 cursor-pointer flex items-center gap-1"
                                        >
                                          <span>{sim.name}</span>
                                        </button>
                                      )}
                                      {!isEditingThis && (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setEditingSpringSimId(sim.id);
                                            setEditingSpringSimName(sim.name);
                                          }}
                                          className={`px-1 py-1 text-[10px] cursor-pointer transition ${
                                            isCurrent
                                              ? 'text-emerald-700/80 hover:text-emerald-900'
                                              : 'text-slate-500 hover:text-slate-900'
                                          }`}
                                          title={`Μετονομασία "${sim.name}"`}
                                        >
                                          ✎
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const targetNb = notebooksRef.current.find((n: any) => n.id === activeNotebook.id);
                                          const targetPg = targetNb?.pages.find((p: any) => p.id === spPageId);
                                          if (targetPg) pushUndoSnapshot(targetPg);
                                          const nextNbs = notebooksRef.current.map((nb: any) => {
                                            if (nb.id !== activeNotebook.id) return nb;
                                            const nextPages = nb.pages.map((p: any) => {
                                              if (p.id !== spPageId) return p;
                                              const remaining = (p.springSims || []).filter(
                                                (s: any) => s.id !== sim.id
                                              );
                                              const nextActiveId =
                                                p.activeSpringSimId === sim.id
                                                  ? remaining[0]?.id
                                                  : p.activeSpringSimId;
                                              return {
                                                ...p,
                                                springSims: remaining,
                                                activeSpringSimId: nextActiveId,
                                              };
                                            });
                                            const anyLeft = nextPages.some(
                                              (p: any) => getValidSpringSims(p).length > 0
                                            );
                                            if (!anyLeft) {
                                              setIsSpringSimulating(false);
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
                                          staticPageRenderCacheRef.current.delete(spPageId);
                                          queueMicrotask(() => renderStaticSceneRef.current?.());
                                        }}
                                        className={`pr-1.5 pl-0.5 py-1 text-[10px] cursor-pointer transition ${
                                          isCurrent
                                            ? 'text-emerald-700/80 hover:text-[#b91c1c]'
                                            : 'text-slate-500 hover:text-[#b91c1c]'
                                        }`}
                                        title={`Αφαίρεση "${sim.name}"`}
                                      >
                                        ✕
                                      </button>
                                    </div>
                                  );
                                })}
                                {otherNotebookSims.springs.map((ext: any) => {
                                  const extLocationLabel = `📁 ${ext.notebookFolder} / ${ext.notebookTitle}`;
                                  return (
                                    <button
                                      key={`${ext.notebookId}:${ext.simId}`}
                                      type="button"
                                      onClick={() => jumpToExternalSim(ext)}
                                      className="relative group inline-flex items-center px-2 py-1 rounded-lg border text-[11px] font-semibold bg-slate-100/90 text-slate-500 border-slate-300/80 hover:bg-slate-200/80 hover:text-slate-800 hover:border-slate-400/70 transition cursor-pointer"
                                    >
                                      <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute left-0 bottom-full mb-1.5 z-50 w-max max-w-[215px] px-2 py-1 rounded-lg bg-[#1b2a4a] text-white text-[10px] font-medium shadow-md leading-snug whitespace-normal break-words text-left">
                                        {extLocationLabel}
                                      </span>
                                      <span>{ext.simName}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </>
                          ) : (
                            <div className="text-[10.5px] font-medium text-[#64748b] bg-[#f7f5f0] border border-[#e8e2d6] rounded-lg p-2 leading-snug text-center">
                              Επιλέξτε με το <b>Λάσο</b> στο χαρτί όλα τα αντικείμενα του συστήματος (ταβάνι/πάτωμα, ελατήριο, σώμα) και πατήστε <b>+ Νέο Ελατήριο ({nextSpringLabel})</b>.
                            </div>
                          )}
                        </div>

                        {activeSpring && (
                          <>
                            {/* 1B. Two-Mode Switcher on the SAME Spring Setup: Hooke's Law (F_ελ - Δl) vs Simple Harmonic Oscillation (Α.Α.Τ.) */}
                            <div className="grid grid-cols-2 gap-1 bg-[#efebe3] p-1 rounded-lg border border-[#dfd8cb]">
                              <button
                                type="button"
                                onClick={() => {
                                  setIsSpringSimulating(false);
                                  setIsSpringPaused(false);
                                  springSimElapsedRef.current = 0;
                                  springSimLastFrameTimeRef.current = null;
                                  setSpringPhaseShiftAnim(null);
                                  updateActiveSpringSimConfig((sim: any) => ({
                                    ...sim,
                                    showAmplitudeLines: false,
                                    showPositionScale: false,
                                    initialPhaseMode: 'eq',
                                  }));
                                }}
                                className={`py-1.5 px-2 rounded-md text-[10.5px] font-bold transition cursor-pointer flex items-center justify-center gap-1 ${
                                  !activeSpring.showAmplitudeLines
                                    ? 'bg-[#234978] text-white shadow-xs'
                                    : 'text-[#475569] hover:text-[#234978] hover:bg-[#fdfbf7]'
                                }`}
                                title="Μελέτη Ελαστικής Παραμόρφωσης & Νόμου του Hooke (Fελ = k·Δl) με χάρακα, πίνακα τιμών και διάγραμμα Fελ–Δl"
                              >
                                <Ruler className="w-3.5 h-3.5" />
                                <span>Νόμος Hooke</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  updateActiveSpringSimConfig((sim: any) => ({
                                    ...sim,
                                    showAmplitudeLines: true,
                                    showPositionScale: true,
                                  }));
                                }}
                                className={`py-1.5 px-2 rounded-md text-[10.5px] font-bold transition cursor-pointer flex items-center justify-center gap-1 ${
                                  activeSpring.showAmplitudeLines
                                    ? 'bg-[#234978] text-white shadow-xs'
                                    : 'text-[#475569] hover:text-[#234978] hover:bg-[#fdfbf7]'
                                }`}
                                title="Μελέτη Απλής Αρμονικής Ταλάντωσης με κλίμακα θέσης (+A / 0 / -A), πλάτος και διαγράμματα x(t), υ(t), α(t)"
                              >
                                <span>〰 Ταλάντωση (Α.Α.Τ.)</span>
                              </button>
                            </div>

                            {activeSpring.showAmplitudeLines ? (
                              <>
                                {/* 2. Primary Play / Pause / Resume / Clear / Stop Oscillation Controls */}
                                {!isSpringSimulating ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      springSimElapsedRef.current = 0;
                                      springSimLastFrameTimeRef.current = null;
                                      setIsSpringPaused(false);
                                      setIsSpringSimulating(true);
                                    }}
                                    className="w-full py-1.5 px-2.5 rounded-lg bg-[#234978] hover:bg-[#1c3c63] text-white font-semibold text-[11px] flex items-center justify-center gap-1.5 shadow-2xs transition cursor-pointer"
                                  >
                                    <span>▶ Έναρξη Αμείωτης Ταλάντωσης</span>
                                  </button>
                                ) : (
                                  <div className="space-y-1.5">
                                    <div className="grid grid-cols-2 gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => setIsSpringPaused((p: any) => !p)}
                                        className={`py-1.5 px-2 rounded-lg font-semibold text-[11px] flex items-center justify-center gap-1 border shadow-2xs transition cursor-pointer ${
                                          isSpringPaused
                                            ? 'bg-[#234978] hover:bg-[#1c3c63] text-white border-[#234978]'
                                            : 'bg-[#fdfbf7] hover:bg-[#efebe3] text-[#2c3e50] border-[#dfd8cb]'
                                        }`}
                                        title={
                                          isSpringPaused
                                            ? 'Συνέχιση ταλάντωσης και διαγραμμάτων από το σημείο παύσης'
                                            : 'Προσωρινή παύση ταλάντωσης και διαγραμμάτων'
                                        }
                                      >
                                        <span>
                                          {isSpringPaused ? '▶ Συνέχεια' : '❚❚ Παύση'}
                                        </span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          springSimElapsedRef.current = 0;
                                          springSimLastFrameTimeRef.current = null;
                                          setSpringGraphClearTick((t: any) => t + 1);
                                        }}
                                        className="py-1.5 px-2 rounded-lg bg-[#fdfbf7] hover:bg-[#efebe3] border border-[#dfd8cb] text-[#2c3e50] font-semibold text-[11px] flex items-center justify-center gap-1 shadow-2xs transition cursor-pointer"
                                        title="Καθαρισμός των καμπυλών στα διαγράμματα x(t), υ(t), α(t)"
                                      >
                                        <RotateCcw className="w-3 h-3" />
                                        <span>Καθαρισμός</span>
                                      </button>
                                    </div>
                                    {isSpringPaused && (
                                      <SimStepPlaybackCard
                                        stepSec={springStepSec}
                                        onStepSecChange={setSpringStepSec}
                                        onStepBack={() => stepSpringByDelta(-1, springStepSec)}
                                        onStepForward={() => stepSpringByDelta(1, springStepSec)}
                                        canStepBack={springSimElapsedRef.current > 0.0005}
                                        elapsedSec={springSimElapsedRef.current}
                                      />
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setIsSpringSimulating(false);
                                        setIsSpringPaused(false);
                                        springSimElapsedRef.current = 0;
                                        springSimLastFrameTimeRef.current = null;
                                        setSpringGraphClearTick((t: any) => t + 1);
                                      }}
                                      className="w-full py-1 px-2 rounded-lg bg-[#fdf6f6] hover:bg-[#fae8e8] border border-[#f3d4d4] text-[#b91c1c] font-semibold text-[10.5px] flex items-center justify-center gap-1 shadow-2xs transition cursor-pointer"
                                      title="Διακοπή ταλάντωσης και καθαρισμός διαγραμμάτων"
                                    >
                                      <span>■ Διακοπή & Επαναφορά</span>
                                    </button>
                                  </div>
                                )}

                                {/* 3. Initial Phase / Starting Position Selector (x=0, +A, -A) */}
                                <div className="ipados-liquid-card bg-white/45 backdrop-blur-md rounded-2xl p-2.5 border border-white/80 shadow-2xs space-y-1.5">
                                  <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                                      Αρχική Θέση (t = 0):
                                    </span>
                                    <span className="text-[9.5px] text-[#94a3b8] font-medium">
                                      ή σύρε το σώμα
                                    </span>
                                  </div>
                                  <div className="grid grid-cols-4 gap-1">
                                    {(
                                      [
                                        { id: 'minusA', label: 'Από -A', title: 'Αρχική θέση x₀ = -A (υ₀ = 0)' },
                                        { id: 'eq', label: 'Από 0 (υ↑)', title: 'Από Θ.Ι. (x₀ = 0) με αρχική ταχύτητα προς τα πάνω (+A)' },
                                        { id: 'eqDown', label: 'Από 0 (υ↓)', title: 'Από Θ.Ι. (x₀ = 0) με αρχική ταχύτητα προς τα κάτω (-A)' },
                                        { id: 'plusA', label: 'Από +A', title: 'Αρχική θέση x₀ = +A (υ₀ = 0)' },
                                      ] as const
                                    ).map((opt) => (
                                      <button
                                        key={opt.id}
                                        type="button"
                                        title={opt.title}
                                        onClick={() => {
                                          const amp = Math.max(16, activeSpring.amplitudePx || 55);
                                          const targetDisp =
                                            opt.id === 'minusA' ? -amp : opt.id === 'plusA' ? amp : 0;
                                          const nudgeDir =
                                            opt.id === 'eq' ? 1 : opt.id === 'eqDown' ? -1 : undefined;
                                          springSimElapsedRef.current = 0;
                                          springSimLastFrameTimeRef.current = null;
                                          setSpringGraphClearTick((t: any) => t + 1);
                                          setSpringPhaseShiftAnim({
                                            simId: activeSpring.id,
                                            fromDispPx: lastSpringRenderedDispRef.current,
                                            toDispPx: targetDisp,
                                            nudgeDir,
                                            startTime: performance.now(),
                                          });
                                          updateActiveSpringSimConfig((sim: any) => ({
                                            ...sim,
                                            initialPhaseMode: opt.id,
                                          }));
                                        }}
                                        className={`py-1 px-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                                          activeSpring.initialPhaseMode === opt.id
                                            ? 'bg-[#234978] text-white border-[#234978] shadow-2xs'
                                            : 'bg-[#fdfbf7] text-[#475569] border-[#dfd8cb] hover:bg-[#efebe3]'
                                        }`}
                                      >
                                        {opt.label}
                                      </button>
                                    ))}
                                  </div>
                                </div>

                                {/* 4. Mass (m), Stiffness (k) & Coupled Frequency f = (1/2π)√(k/m) Sliders */}
                                {(() => {
                                  const maxMVal = Math.max(5.0, Math.ceil(activeSpring.mass));
                                  const curM = Math.max(0.4, Math.min(maxMVal, activeSpring.mass));
                                  const curK = Math.max(0.4, Math.min(2.5, activeSpring.stiffness));
                                  const curRootRatio = Math.sqrt(curK / curM); // √(k/m)
                                  const curFreqHz = curRootRatio / (2 * Math.PI); // f = (1/2π)√(k/m)
                                  const minRootRatio = Math.min(0.45, curRootRatio);
                                  const maxRootRatio = Math.max(1.72, curRootRatio);
                                  const minFreqHz = minRootRatio / (2 * Math.PI);
                                  const maxFreqHz = maxRootRatio / (2 * Math.PI);

                                  return (
                                    <div className="ipados-liquid-card bg-white/45 backdrop-blur-md rounded-2xl p-2.5 border border-white/80 shadow-2xs space-y-2">
                                      <div className="space-y-0.5">
                                        <div className="flex items-center justify-between text-[10.5px] font-bold text-[#2c3e50]">
                                          <span>⚖ Μάζα Σώματος (m):</span>
                                          <span className="text-[#234978] font-extrabold">
                                            {curM.toFixed(2)} kg
                                          </span>
                                        </div>
                                        <input
                                          type="range"
                                          min="0.4"
                                          max={maxMVal}
                                          step="0.05"
                                          value={curM}
                                          onChange={(e) => {
                                            const val = parseFloat(e.target.value);
                                            const oldRatio = Math.sqrt(curK / curM);
                                            const newRatio = Math.sqrt(curK / val);
                                            if (isSpringSimulating && newRatio > 1e-4) {
                                              springSimElapsedRef.current *= oldRatio / newRatio;
                                            }
                                            updateActiveSpringSimConfig((sim: any) => ({
                                              ...sim,
                                              mass: val,
                                            }));
                                          }}
                                          className="w-full accent-[#234978] cursor-pointer"
                                        />
                                      </div>

                                      <div className="space-y-0.5">
                                        <div className="flex items-center justify-between text-[10.5px] font-bold text-[#2c3e50]">
                                          <span>🌀 Σταθερά Ελατηρίου (k):</span>
                                          <span className="text-[#234978] font-extrabold">
                                            {curK.toFixed(2)} N/m
                                          </span>
                                        </div>
                                        <input
                                          type="range"
                                          min="0.4"
                                          max="2.5"
                                          step="0.05"
                                          value={curK}
                                          onChange={(e) => {
                                            const val = parseFloat(e.target.value);
                                            const oldRatio = Math.sqrt(curK / curM);
                                            const newRatio = Math.sqrt(val / curM);
                                            if (isSpringSimulating && newRatio > 1e-4) {
                                              springSimElapsedRef.current *= oldRatio / newRatio;
                                            }
                                            updateActiveSpringSimConfig((sim: any) => ({
                                              ...sim,
                                              stiffness: val,
                                            }));
                                          }}
                                          className="w-full accent-[#234978] cursor-pointer"
                                        />
                                      </div>

                                      <div className="space-y-0.5 pt-1 border-t border-[#e8e2d6]">
                                        <div className="flex items-center justify-between text-[10.5px] font-bold text-[#2c3e50]">
                                          <span title="f = (1 / 2π) · √(k / m)">
                                            〰 Συχνότητα f = <span className="font-serif italic">1/2π √(k/m)</span>:
                                          </span>
                                          <span className="text-[#234978] font-extrabold">
                                            {curFreqHz.toFixed(2)} Hz
                                          </span>
                                        </div>
                                        <input
                                          type="range"
                                          min={minFreqHz.toFixed(4)}
                                          max={maxFreqHz.toFixed(4)}
                                          step="0.003"
                                          value={curFreqHz}
                                          onChange={(e) => {
                                            const nextFreq = parseFloat(e.target.value);
                                            const targetRootRatio = Math.max(
                                              0.4,
                                              Math.min(2.5, nextFreq * 2 * Math.PI)
                                            );
                                            const r = targetRootRatio * targetRootRatio;
                                            const oldR = Math.max(1e-4, curK / curM);
                                            const desiredM = curM * Math.pow(oldR / r, 0.12);
                                            const mLow = Math.max(0.4, 0.4 / r);
                                            const mHigh = Math.min(2.5, 2.5 / r);
                                            const nextM = Math.max(
                                              mLow,
                                              Math.min(mHigh, desiredM)
                                            );
                                            const nextK = Math.max(
                                              0.4,
                                              Math.min(2.5, nextM * r)
                                            );
                                            const oldRatio = Math.sqrt(curK / curM);
                                            const newRatio = Math.sqrt(nextK / nextM);
                                            if (isSpringSimulating && newRatio > 1e-4) {
                                              springSimElapsedRef.current *= oldRatio / newRatio;
                                            }
                                            updateActiveSpringSimConfig((sim: any) => ({
                                              ...sim,
                                              mass: Number(nextM.toFixed(3)),
                                              stiffness: Number(nextK.toFixed(3)),
                                            }));
                                          }}
                                          className="w-full accent-[#234978] cursor-pointer"
                                        />
                                      </div>
                                    </div>
                                  );
                                })()}

                                {/* 5. Canvas Display Checkboxes (Unified Position Scale + Amplitude +A/-A & Θ.Ι., Natural Length l₀, Force Vectors) */}
                                <div className="ipados-liquid-card bg-white/45 backdrop-blur-md rounded-2xl p-2.5 border border-white/80 shadow-2xs space-y-1.5 divide-y divide-[#e8e2d6]/70">
                                  <WarmStudioToggle
                                    checked={activeSpring.showAmplitudeLines}
                                    onChange={(checked) => {
                                      if (!checked) {
                                        setIsSpringSimulating(false);
                                        setIsSpringPaused(false);
                                        springSimElapsedRef.current = 0;
                                        springSimLastFrameTimeRef.current = null;
                                        setSpringPhaseShiftAnim(null);
                                      }
                                      updateActiveSpringSimConfig((sim: any) => ({
                                        ...sim,
                                        showAmplitudeLines: checked,
                                        showPositionScale: checked,
                                        initialPhaseMode: checked ? sim.initialPhaseMode : 'eq',
                                      }));
                                    }}
                                    icon={<Ruler className="w-3.5 h-3.5" />}
                                    label="Κλίμακα & Πλάτος (+A / -A)"
                                    className="w-full"
                                  />

                                  {activeSpring.naturalSpringStrokeId && (
                                    <div className="pt-1.5">
                                      <WarmStudioToggle
                                        checked={activeSpring.showNaturalSpring}
                                        onChange={(checked) => {
                                          updateActiveSpringSimConfig((sim: any) => ({
                                            ...sim,
                                            showNaturalSpring: checked,
                                          }));
                                          renderStaticSceneRef.current();
                                        }}
                                        label="Φυσικό Μήκος (l₀)"
                                        className="w-full"
                                      />
                                    </div>
                                  )}

                                  <div className="pt-1.5">
                                    <WarmStudioToggle
                                      checked={activeSpring.showForceVectors}
                                      onChange={(checked) => {
                                        updateActiveSpringSimConfig((sim: any) => ({
                                          ...sim,
                                          showForceVectors: checked,
                                        }));
                                      }}
                                      label="Διανύσματα Δυνάμεων (W, Fελ, ΣF)"
                                      className="w-full"
                                    />
                                  </div>
                                </div>

                                {/* 6. Live Animated Diagrams Checkboxes: x(t) [Red], υ(t) [Green], α(t) [Purple] */}
                                <div className="ipados-liquid-card bg-white/45 backdrop-blur-md rounded-2xl p-2.5 border border-white/80 shadow-2xs space-y-2">
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                                      Ζωντανά Διαγράμματα:
                                    </span>
                                    <div className="flex items-center gap-2">
                                      {(activeSpring.graphs.xt.visible ||
                                        activeSpring.graphs.vt.visible ||
                                        activeSpring.graphs.at.visible ||
                                        activeSpring.graphs.ku?.visible) && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            springSimElapsedRef.current = 0;
                                            springSimLastFrameTimeRef.current = null;
                                            setSpringGraphClearTick((t: any) => t + 1);
                                          }}
                                          className="text-[9.5px] font-semibold text-[#234978] hover:underline cursor-pointer"
                                          title="Καθαρισμός των καμπυλών στα διαγράμματα"
                                        >
                                          Καθαρισμός
                                        </button>
                                      )}
                                      {(activeSpring.graphs.xt.customMoved ||
                                        activeSpring.graphs.vt.customMoved ||
                                        activeSpring.graphs.at.customMoved ||
                                        activeSpring.graphs.ku?.customMoved) && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            updateActiveSpringSimConfig((sim: any) => ({
                                              ...sim,
                                              graphs: {
                                                ...sim.graphs,
                                                xt: { ...sim.graphs.xt, customMoved: false },
                                                vt: { ...sim.graphs.vt, customMoved: false },
                                                at: { ...sim.graphs.at, customMoved: false },
                                                ...(sim.graphs.ku
                                                  ? { ku: { ...sim.graphs.ku, customMoved: false } }
                                                  : {}),
                                              },
                                            }));
                                          }}
                                          className="text-[9.5px] font-semibold text-[#234978] hover:underline cursor-pointer"
                                          title="Επαναφέρει τα διαγράμματα δίπλα στο ελατήριο"
                                        >
                                          Στοίχιση
                                        </button>
                                      )}
                                    </div>
                                  </div>

                                  <div className="space-y-1.5 divide-y divide-[#e8e2d6]/70">
                                    <WarmStudioToggle
                                      checked={activeSpring.graphs.xt.visible}
                                      onChange={(checked) => {
                                        updateActiveSpringSimConfig((sim: any) => ({
                                          ...sim,
                                          graphs: {
                                            ...sim.graphs,
                                            xt: { ...sim.graphs.xt, visible: checked },
                                          },
                                        }));
                                      }}
                                      icon={<span className="w-2.5 h-2.5 rounded-full bg-[#b45309] inline-block" />}
                                      label="Θέση – Χρόνος x(t)"
                                      className="w-full"
                                    />

                                    <div className="pt-1.5">
                                      <WarmStudioToggle
                                        checked={activeSpring.graphs.vt.visible}
                                        onChange={(checked) => {
                                          updateActiveSpringSimConfig((sim: any) => ({
                                            ...sim,
                                            graphs: {
                                              ...sim.graphs,
                                              vt: { ...sim.graphs.vt, visible: checked },
                                            },
                                          }));
                                        }}
                                        icon={<span className="w-2.5 h-2.5 rounded-full bg-[#7c3aed] inline-block" />}
                                        label="Ταχύτητα – Χρόνος υ(t)"
                                        className="w-full"
                                      />
                                    </div>

                                    <div className="pt-1.5">
                                      <WarmStudioToggle
                                        checked={activeSpring.graphs.at.visible}
                                        onChange={(checked) => {
                                          updateActiveSpringSimConfig((sim: any) => ({
                                            ...sim,
                                            graphs: {
                                              ...sim.graphs,
                                              at: { ...sim.graphs.at, visible: checked },
                                            },
                                          }));
                                        }}
                                        icon={<span className="w-2.5 h-2.5 rounded-full bg-[#059669] inline-block" />}
                                        label="Επιτάχυνση – Χρόνος α(t)"
                                        className="w-full"
                                      />
                                    </div>

                                    <div className="pt-1.5">
                                      <WarmStudioToggle
                                        checked={Boolean(activeSpring.graphs.ku?.visible)}
                                        onChange={(checked) => {
                                          updateActiveSpringSimConfig((sim: any) => ({
                                            ...sim,
                                            graphs: {
                                              ...sim.graphs,
                                              ku: {
                                                ...(sim.graphs.ku || { visible: false, customMoved: false }),
                                                visible: checked,
                                              },
                                            },
                                          }));
                                        }}
                                        icon={
                                          <span className="inline-flex items-center gap-0.5">
                                            <span className="w-2 h-2 rounded-full bg-[#2563eb] inline-block" />
                                            <span className="w-2 h-2 rounded-full bg-[#059669] inline-block" />
                                          </span>
                                        }
                                        label="Ενέργεια – Χρόνος K, U(t)"
                                        className="w-full"
                                      />
                                    </div>
                                  </div>
                                </div>
                              </>
                            ) : (
                              <div className="bg-[#fdfbf7] border border-[#e8e2d6] rounded-xl p-2.5 space-y-1.5 divide-y divide-[#e8e2d6]/70">
                                <WarmStudioToggle
                                  checked={Boolean(activeSpring.showHookeCanvasTable)}
                                  onChange={(checked) => {
                                    updateActiveSpringSimConfig((sim: any) => ({
                                      ...sim,
                                      showHookeCanvasTable: checked,
                                    }));
                                  }}
                                  label="Πίνακας Τιμών Fελ – Δl (στον καμβά)"
                                  className="w-full"
                                />
                                <div className="pt-1.5">
                                  <WarmStudioToggle
                                    checked={Boolean(activeSpring.graphs.hooke?.visible)}
                                    onChange={(checked) => {
                                      updateActiveSpringSimConfig((sim: any) => ({
                                        ...sim,
                                        graphs: {
                                          ...sim.graphs,
                                          hooke: {
                                            ...(sim.graphs.hooke || {}),
                                            visible: checked,
                                          },
                                        },
                                      }));
                                    }}
                                    label="Διάγραμμα Fελ – Δl (στον καμβά)"
                                    className="w-full"
                                  />
                                </div>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })()
                ) : simActiveCategory === 'forces' ? (
                  (() => {
                    const validForceSims = getValidForceSims(activePage);
                    const curMode = forceSimSubTab;
                    const activeForce =
                      validForceSims.find(
                        (s) => s.id === activePage.activeForceSimId && s.mode === curMode
                      ) ||
                      validForceSims.find((s) => s.mode === curMode) ||
                      null;
                    const curStep = activeForce?.step || 0;
                    const nextForceLabel = getNextDefaultForceSimName(activePage, curMode);
                    const newForceBtnLabel =
                      curMode === 'pendulum'
                        ? `Νέο Εκκρεμές (${nextForceLabel})`
                        : curMode === 'incline'
                        ? `Νέο Κεκλιμένο (${nextForceLabel})`
                        : curMode === 'synthesis'
                        ? `Νέες Δυνάμεις (${nextForceLabel})`
                        : `Νέα Δύναμη (${nextForceLabel})`;
                    const emptyForceHint =
                      curMode === 'pendulum'
                        ? 'Επιλέξτε με το Λάσο στο χαρτί το ταβάνι, το νήμα και το σφαιρίδιο και πατήστε «+ Νέο Εκκρεμές».'
                        : curMode === 'incline'
                        ? 'Επιλέξτε με το Λάσο στο χαρτί το κεκλιμένο επίπεδο (με ή χωρίς σώμα) και πατήστε «+ Νέο Κεκλιμένο».'
                        : curMode === 'synthesis'
                        ? 'Επιλέξτε με το Λάσο στο χαρτί τα 2 διανύσματα δυνάμεων και πατήστε «+ Νέες Δυνάμεις».'
                        : 'Επιλέξτε με το Λάσο στο χαρτί το διάνυσμα δύναμης και πατήστε «+ Νέα Δύναμη».';

                    return (
                      <div className="space-y-2">
                        {/* 1. 4 Sub-Modes Grid (Ανάλυση, Σύνθεση, Κεκλιμένο, Εκκρεμές) — Cool Gray sub-menu distinct from top beige tabs */}
                        <div className="grid grid-cols-2 gap-1 bg-slate-200/75 p-1 rounded-xl border border-slate-300/80">
                          {(
                            [
                              { id: 'analysis', label: 'Ανάλυση F' },
                              { id: 'synthesis', label: 'Σύνθεση F₁+F₂' },
                              { id: 'incline', label: 'Κεκλιμένο' },
                              { id: 'pendulum', label: 'Εκκρεμές' },
                            ] as const
                          ).map((tab) => (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => createOrActivateForceSim(tab.id, false)}
                              className={`py-1.5 px-2 rounded-lg text-[10.5px] font-bold transition cursor-pointer flex items-center justify-center gap-1 ${
                                curMode === tab.id
                                  ? 'bg-slate-700 text-white shadow-xs'
                                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
                              }`}
                            >
                              <span>{tab.label}</span>
                            </button>
                          ))}
                        </div>

                        {/* 2. Active Force Simulations List (εκκρεμές1, κεκλιμένο1, δυνάμεις1, δύναμη1, ...) */}
                        <div className="ipados-liquid-card bg-white/45 backdrop-blur-md rounded-2xl p-2.5 border border-white/80 shadow-2xs space-y-2">
                          <button
                            type="button"
                            onClick={() => {
                              registerOrActivateForceSimFromLasso(curMode);
                            }}
                            className={`w-full py-1.5 px-2.5 rounded-lg font-semibold text-[11px] flex items-center justify-center gap-1.5 shadow-2xs transition cursor-pointer ${
                              selectedStrokeIds.length > 0
                                ? 'bg-[#234978] hover:bg-[#1c3c63] text-white'
                                : 'bg-[#efebe3] hover:bg-[#e4ded2] text-[#234978] border border-[#dfd8cb]'
                            }`}
                            title="Επιλέξτε όλα τα σχετικά αντικείμενα/γραμμές στο χαρτί με το Λάσο και πατήστε για δημιουργία προσομοίωσης"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>{newForceBtnLabel}</span>
                          </button>

                          {(() => {
                            const subTabForceSims = validForceSims.filter(
                              (s) => s.mode === forceSimSubTab
                            );
                            const subTabExternalForceSims = otherNotebookSims.forces.filter(
                              (ext: any) => ext.forceMode === forceSimSubTab
                            );
                            const hasAnySubTabSims =
                              subTabForceSims.length > 0 || subTabExternalForceSims.length > 0;
                            return (
                              <>
                                {hasAnySubTabSims && (
                                  <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                                      Ενεργή Προσομοίωση:
                                    </span>
                                  </div>
                                )}

                                {hasAnySubTabSims ? (
                                  <div className="flex flex-wrap gap-1">
                                    {subTabForceSims.map((sim) => {
                                      const isCurrent = activeForce?.id === sim.id;
                                      const forceLocationLabel = `📁 ${activeNotebook.folder || 'Γενικά'} / ${activeNotebook.title}`;
                                      return (
                                        <div
                                          key={sim.id}
                                          className={`relative group inline-flex items-center rounded-lg border text-[11px] font-bold transition ${
                                            isCurrent
                                              ? 'bg-emerald-50 text-emerald-700 border-emerald-500/60 shadow-2xs'
                                              : 'bg-[#fdfbf7] text-slate-900 border-[#dfd8cb] hover:bg-[#efebe3]'
                                          }`}
                                        >
                                          <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute left-0 bottom-full mb-1.5 z-50 w-max max-w-[215px] px-2 py-1 rounded-lg bg-[#1b2a4a] text-white text-[10px] font-medium shadow-md leading-snug whitespace-normal break-words">
                                            {forceLocationLabel}
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setForceSimSubTab(sim.mode);
                                              updateActivePage(
                                                (p) => ({ ...p, activeForceSimId: sim.id }),
                                                false
                                              );
                                            }}
                                            className="px-2.5 py-1 flex items-center cursor-pointer"
                                          >
                                            <span>{sim.name}</span>
                                          </button>
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              updateActivePage((p) => {
                                                const rem = (p.forceSims || []).filter(
                                                  (x) => x.id !== sim.id
                                                );
                                                return {
                                                  ...p,
                                                  forceSims: rem,
                                                  activeForceSimId:
                                                    p.activeForceSimId === sim.id
                                                      ? rem[0]?.id
                                                      : p.activeForceSimId,
                                                };
                                              });
                                            }}
                                            className={`px-1.5 py-1 rounded-r-lg transition cursor-pointer ${
                                              isCurrent
                                                ? 'text-emerald-700/80 hover:text-[#b91c1c]'
                                                : 'text-slate-500 hover:text-[#b91c1c]'
                                            }`}
                                            title={`Αφαίρεση προσομοίωσης "${sim.name}" (τα σχήματα παραμένουν στη σελίδα)`}
                                          >
                                            ✕
                                          </button>
                                        </div>
                                      );
                                    })}
                                    {subTabExternalForceSims.map((ext: any) => {
                                      const isSameNb = ext.notebookId === activeNotebook.id;
                                      const extLocationLabel = `📁 ${ext.notebookFolder} / ${ext.notebookTitle}`;
                                      return (
                                        <button
                                          key={`${ext.notebookId}:${ext.simId}`}
                                          type="button"
                                          onClick={() => jumpToExternalSim(ext)}
                                          className={`relative group inline-flex items-center px-2 py-1 rounded-lg border text-[11px] transition cursor-pointer ${
                                            isSameNb
                                              ? 'font-bold bg-[#fdfbf7] text-slate-900 border-[#dfd8cb] hover:bg-[#efebe3]'
                                              : 'font-semibold bg-slate-100/90 text-slate-500 border-slate-300/80 hover:bg-slate-200/80 hover:text-slate-800 hover:border-slate-400/70'
                                          }`}
                                        >
                                          <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute left-0 bottom-full mb-1.5 z-50 w-max max-w-[215px] px-2 py-1 rounded-lg bg-[#1b2a4a] text-white text-[10px] font-medium shadow-md leading-snug whitespace-normal break-words text-left">
                                            {extLocationLabel}
                                          </span>
                                          <span>{ext.simName}</span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                ) : (
                                  <p className="text-[10.5px] text-[#64748b] text-center py-1 leading-snug">
                                    {emptyForceHint}
                                  </p>
                                )}
                              </>
                            );
                          })()}
                        </div>

                        {/* 3. Mode-Specific Interactive Controls */}
                        {activeForce && activeForce.mode === 'analysis' && (
                          <div className="ipados-liquid-card bg-white/45 backdrop-blur-md rounded-2xl p-2.5 border border-white/80 shadow-2xs space-y-2">
                            {curStep === 0 && activeForce.anMode !== 'F' ? (
                              <div className="flex flex-col gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleForceSimAction(activeForce, 'start-analysis')}
                                  className="w-full py-2 px-3 rounded-xl bg-[#234978] hover:bg-[#1c3c63] text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer transition"
                                >
                                  <span>📐 Ανάλυση Δύναμης (Fx, Fy)</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleForceSimAction(activeForce, 'convert-to-synthesis')}
                                  className="w-full py-1.5 px-3 rounded-xl bg-[#efebe3] hover:bg-[#e4ded2] text-[#2c3e50] border border-[#dfd8cb] font-bold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer transition"
                                >
                                  <span>➕ Μετατροπή σε Σύνθεση</span>
                                </button>
                              </div>
                            ) : (
                              <div className="space-y-1.5">
                                <div className="flex items-center justify-between gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleForceSimAction(activeForce, 'prev-step')}
                                    disabled={curStep <= 0}
                                    className="flex-1 py-1 rounded-lg bg-[#efebe3] hover:bg-[#e4ded2] disabled:opacity-40 text-[#2c3e50] font-bold text-xs border border-[#dfd8cb] cursor-pointer transition"
                                  >
                                    ◀ Προηγ.
                                  </button>
                                  <span className="text-[11px] font-bold text-[#234978]">
                                    Βήμα {curStep}/6
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleForceSimAction(activeForce, 'next-step')}
                                    disabled={curStep >= 6}
                                    className="flex-1 py-1 rounded-lg bg-[#234978] hover:bg-[#1c3c63] disabled:opacity-40 text-white font-bold text-xs cursor-pointer transition"
                                  >
                                    Επόμ. ▶
                                  </button>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleForceSimAction(activeForce, 'reset')}
                                  className="w-full py-1.5 px-3 rounded-lg bg-[#efebe3] hover:bg-[#e4ded2] text-[#2c3e50] border border-[#dfd8cb] font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer transition"
                                >
                                  <span>↺ Επαναφορά</span>
                                </button>
                              </div>
                            )}

                            {isForceSimAtIntegerValues(activeForce, activePage) ? (
                              <div className="pt-1.5 border-t border-[#dfd8cb]/60">
                                <WarmStudioToggle
                                  checked={Boolean(activeForce.showCalc)}
                                  onChange={() => handleForceSimAction(activeForce, 'toggle-calc')}
                                  label="Υπολογισμοί"
                                  badge={
                                    <span className="text-[9.5px] font-semibold text-[#234978] bg-[#efebe3] border border-[#dfd8cb] px-1.5 py-0.5 rounded-full">
                                      🧲
                                    </span>
                                  }
                                  className="w-full"
                                />
                              </div>
                            ) : (
                              <div className="pt-1.5 border-t border-[#dfd8cb]/60 text-[10.5px] text-[#94a3b8] text-center select-none">
                                Υπολογισμοί (απαιτούνται ακέραιες συνιστώσες)
                              </div>
                            )}
                          </div>
                        )}

                        {activeForce && activeForce.mode === 'synthesis' && (
                          <div className="ipados-liquid-card bg-white/45 backdrop-blur-md rounded-2xl p-2.5 border border-white/80 shadow-2xs space-y-2">
                            {/* Mode selection: Direct vs Step-by-step */}
                            <div className="grid grid-cols-2 gap-1 bg-[#efebe3] p-0.5 rounded-xl border border-[#dfd8cb]">
                              <button
                                type="button"
                                onClick={() => handleForceSimAction(activeForce, 'mode-direct')}
                                className={`py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                                  !activeForce.synthesisStepMode
                                    ? 'bg-[#234978] text-white shadow-2xs'
                                    : 'text-[#475569] hover:text-[#0f172a]'
                                }`}
                              >
                                Άμεση
                              </button>
                              <button
                                type="button"
                                onClick={() => handleForceSimAction(activeForce, 'mode-step')}
                                className={`py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                                  activeForce.synthesisStepMode
                                    ? 'bg-[#234978] text-white shadow-2xs'
                                    : 'text-[#475569] hover:text-[#0f172a]'
                                }`}
                              >
                                Βηματική
                              </button>
                            </div>

                            {curStep === 0 ? (
                              <button
                                type="button"
                                onClick={() => handleForceSimAction(activeForce, 'start-synthesis')}
                                className="w-full py-2 px-3 rounded-xl bg-[#234978] hover:bg-[#1c3c63] text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer transition"
                              >
                                <span>➕ Σύνθεση Δυνάμεων (ΣF)</span>
                              </button>
                            ) : (
                              <div className="space-y-1.5">
                                {activeForce.synthesisStepMode && (
                                  <div className="flex items-center justify-between gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleForceSimAction(activeForce, 'prev-step')}
                                      disabled={curStep <= 0}
                                      className="flex-1 py-1 rounded-lg bg-[#efebe3] hover:bg-[#e4ded2] disabled:opacity-40 text-[#2c3e50] font-bold text-xs border border-[#dfd8cb] cursor-pointer transition"
                                    >
                                      ◀ Προηγ.
                                    </button>
                                    <span className="text-[11px] font-bold text-[#234978]">
                                      Βήμα {curStep}/3
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleForceSimAction(activeForce, 'next-step')}
                                      disabled={curStep >= 3}
                                      className="flex-1 py-1 rounded-lg bg-[#234978] hover:bg-[#1c3c63] disabled:opacity-40 text-white font-bold text-xs cursor-pointer transition"
                                    >
                                      Επόμ. ▶
                                    </button>
                                  </div>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleForceSimAction(activeForce, 'reset')}
                                  className="w-full py-1.5 px-3 rounded-lg bg-[#efebe3] hover:bg-[#e4ded2] text-[#2c3e50] border border-[#dfd8cb] font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer transition"
                                >
                                  <span>↺ Επαναφορά</span>
                                </button>
                              </div>
                            )}

                            {isForceSimAtIntegerValues(activeForce, activePage) ? (
                              <div className="pt-1.5 border-t border-[#dfd8cb]/60">
                                <WarmStudioToggle
                                  checked={Boolean(activeForce.showCalc)}
                                  onChange={() => handleForceSimAction(activeForce, 'toggle-calc')}
                                  label="Υπολογισμοί"
                                  badge={
                                    <span className="text-[9.5px] font-semibold text-[#234978] bg-[#efebe3] border border-[#dfd8cb] px-1.5 py-0.5 rounded-full">
                                      🧲
                                    </span>
                                  }
                                  className="w-full"
                                />
                              </div>
                            ) : (
                              <div className="pt-1.5 border-t border-[#dfd8cb]/60 text-[10.5px] text-[#94a3b8] text-center select-none">
                                Υπολογισμοί (απαιτούνται ακέραιες συνιστώσες)
                              </div>
                            )}
                          </div>
                        )}

                        {activeForce && activeForce.mode === 'incline' && (
                          <div className="ipados-liquid-card bg-white/45 backdrop-blur-md rounded-2xl p-2.5 border border-white/80 shadow-2xs space-y-2">
                            <p className="text-[10px] text-[#64748b] leading-snug">
                              Σύρε την <b>πράσινη λαβή</b> στην κορυφή του κεκλιμένου (0°–90°) για αλλαγή γωνίας θ.
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  handleForceSimAction(activeForce, 'toggle-forces')
                                }
                                className={`flex-1 py-1.5 px-2 rounded-lg font-bold text-[11px] cursor-pointer transition ${
                                  activeForce.showForces
                                    ? 'bg-[#234978] text-white shadow-2xs'
                                    : 'bg-[#efebe3] text-[#2c3e50] hover:bg-[#e4ded2] border border-[#dfd8cb]'
                                }`}
                              >
                                Δυνάμεις (B, N)
                              </button>
                              {activeForce.showForces && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleForceSimAction(activeForce, 'start-incline-an')
                                  }
                                  className={`flex-1 py-1.5 px-2 rounded-lg font-bold text-[11px] cursor-pointer transition ${
                                    activeForce.anMode === 'B'
                                      ? 'bg-[#234978] text-white shadow-2xs'
                                      : 'bg-[#efebe3] text-[#2c3e50] hover:bg-[#e4ded2] border border-[#dfd8cb]'
                                  }`}
                                >
                                  Ανάλυση B
                                </button>
                              )}
                            </div>
                            {activeForce.showForces && activeForce.anMode === 'B' && (
                              <div className="flex items-center justify-between gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleForceSimAction(activeForce, 'prev-step')}
                                  disabled={curStep <= 0}
                                  className="flex-1 py-1 rounded-lg bg-[#efebe3] hover:bg-[#e4ded2] disabled:opacity-40 text-[#2c3e50] font-bold text-xs border border-[#dfd8cb] cursor-pointer transition"
                                >
                                  ◀ Προηγ.
                                </button>
                                <span className="text-[11px] font-bold text-[#234978]">
                                  Βήμα {curStep}/6
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleForceSimAction(activeForce, 'next-step')}
                                  disabled={curStep >= 6}
                                  className="flex-1 py-1 rounded-lg bg-[#234978] hover:bg-[#1c3c63] disabled:opacity-40 text-white font-bold text-xs cursor-pointer transition"
                                >
                                  Επόμ. ▶
                                </button>
                              </div>
                            )}
                            <div className="pt-1.5 border-t border-[#dfd8cb]/60">
                              <WarmStudioToggle
                                checked={Boolean(activeForce.showCalc)}
                                onChange={() => handleForceSimAction(activeForce, 'toggle-calc')}
                                label="Υπολογισμοί"
                                className="w-full"
                              />
                            </div>
                          </div>
                        )}

                        {activeForce && activeForce.mode === 'pendulum' && (() => {
                          const curLenM = Math.max(
                            0.3,
                            Math.min(2.0, Math.round((activeForce.rodLengthPx || 230) / 23) * 0.1)
                          );
                          const curMaxRad =
                            activeForce.pendulumMaxAngleRad ||
                            pendulumPhysRef.current[activeForce.id]?.maxAngleRad ||
                            Math.PI / 4;
                          const curMaxDeg = Math.round((curMaxRad * 180) / Math.PI);

                          const setPendulumLen = (newM: number) => {
                            const clampedM = Math.max(0.3, Math.min(2.0, Math.round(newM * 10) / 10));
                            const nextPx = Math.round(clampedM * 230);
                            const px = activeForce.originX;
                            const py = activeForce.originY;
                            const pState = pendulumPhysRef.current[activeForce.id];
                            const curAng = pState ? pState.ang : (activeForce.pendulumAngleRad ?? 0);
                            const bx = px + nextPx * Math.sin(curAng);
                            const by = py + nextPx * Math.cos(curAng);
                            if (pState) {
                              pState.visitedSteps?.clear();
                            }
                            updateActivePage(
                              (page) => ({
                                ...page,
                                strokes: page.strokes.map((st) => {
                                  if (st.id === activeForce.primaryStrokeId) {
                                    return {
                                      ...st,
                                      points: [
                                        { x: px, y: py, pressure: 0.7 },
                                        { x: bx, y: by, cx: (px + bx) / 2, cy: (py + by) / 2, pressure: 0.7 },
                                      ],
                                    };
                                  }
                                  if (st.id === activeForce.secondaryStrokeId && st.points.length >= 4) {
                                    let minX = Infinity,
                                      maxX = -Infinity,
                                      minY = Infinity,
                                      maxY = -Infinity;
                                    for (const pt of st.points) {
                                      if (pt.x < minX) minX = pt.x;
                                      if (pt.x > maxX) maxX = pt.x;
                                      if (pt.y < minY) minY = pt.y;
                                      if (pt.y > maxY) maxY = pt.y;
                                    }
                                    const oldCx = (minX + maxX) / 2;
                                    const oldCy = (minY + maxY) / 2;
                                    const sdx = bx - oldCx;
                                    const sdy = by - oldCy;
                                    return {
                                      ...st,
                                      points: st.points.map((pt) => ({
                                        ...pt,
                                        x: pt.x + sdx,
                                        y: pt.y + sdy,
                                        ...(pt.cx !== undefined ? { cx: pt.cx + sdx } : {}),
                                        ...(pt.cy !== undefined ? { cy: pt.cy + sdy } : {}),
                                      })),
                                    };
                                  }
                                  return st;
                                }),
                                forceSims: (page.forceSims || []).map((s) =>
                                  s.id === activeForce.id ? { ...s, rodLengthPx: nextPx } : s
                                ),
                              }),
                              false
                            );
                          };

                          const setPendulumAmp = (deg: number) => {
                            const rad = (deg * Math.PI) / 180;
                            const pState = pendulumPhysRef.current[activeForce.id];
                            if (pState) {
                              pState.maxAngleRad = rad;
                              pState.visitedSteps?.clear();
                            }
                            updateActivePage(
                              (page) => ({
                                ...page,
                                forceSims: (page.forceSims || []).map((s) =>
                                  s.id === activeForce.id ? { ...s, pendulumMaxAngleRad: rad } : s
                                ),
                              }),
                              false
                            );
                          };

                          return (
                            <div className="ipados-liquid-card bg-white/45 backdrop-blur-md rounded-2xl p-2.5 border border-white/80 shadow-2xs space-y-2">
                              {/* 1-4. Action Controls Grid (2 κουμπιά ανά γραμμή, χωρίς εικονίδια) */}
                              <div className="grid grid-cols-2 gap-2">
                                {/* Play / Pause */}
                                <button
                                  type="button"
                                  onClick={() => handleForceSimAction(activeForce, 'toggle-pause')}
                                  className={`w-full py-2 px-2.5 rounded-xl font-bold text-xs flex items-center justify-center cursor-pointer transition shadow-2xs ${
                                    activeForce.isPaused
                                      ? 'bg-[#234978] hover:bg-[#1c3c63] text-white shadow-xs'
                                      : 'bg-[#efebe3] hover:bg-[#e4ded2] text-[#2c3e50] border border-[#dfd8cb]'
                                  }`}
                                >
                                  <span>{activeForce.isPaused ? 'Συνέχεια' : 'Παύση'}</span>
                                </button>

                                {/* Forces (Δυνάμεις) */}
                                <button
                                  type="button"
                                  onClick={() => handleForceSimAction(activeForce, 'toggle-forces')}
                                  className={`w-full py-2 px-2.5 rounded-xl font-bold text-xs flex items-center justify-center cursor-pointer transition shadow-2xs ${
                                    activeForce.showForces
                                      ? 'bg-[#234978] text-white shadow-xs'
                                      : 'bg-[#efebe3] hover:bg-[#e4ded2] text-[#2c3e50] border border-[#dfd8cb]'
                                  }`}
                                >
                                  <span>Δυνάμεις</span>
                                </button>

                                {/* Stopwatch (Χρονόμετρο) - Pendulum */}
                                <button
                                  type="button"
                                  onClick={togglePendulumStopwatch}
                                  className={`w-full py-2 px-2.5 rounded-xl font-bold text-xs flex items-center justify-center cursor-pointer transition shadow-2xs ${
                                    showPendulumStopwatch
                                      ? 'bg-[#234978] text-white shadow-xs'
                                      : 'bg-[#efebe3] hover:bg-[#e4ded2] text-[#2c3e50] border border-[#dfd8cb]'
                                  }`}
                                  title="Εμφάνιση / Απόκρυψη ψηφιακού χρονομέτρου για το εκκρεμές"
                                >
                                  <span>Χρονόμετρο</span>
                                </button>

                                {/* Trajectory (Τροχιά) */}
                                <button
                                  type="button"
                                  onClick={() => handleForceSimAction(activeForce, 'toggle-trajectory')}
                                  className={`w-full py-2 px-2.5 rounded-xl font-bold text-xs flex items-center justify-center cursor-pointer transition shadow-2xs ${
                                    activeForce.showTrajectory
                                      ? 'bg-[#234978] text-white shadow-xs'
                                      : 'bg-[#efebe3] hover:bg-[#e4ded2] text-[#2c3e50] border border-[#dfd8cb]'
                                  }`}
                                >
                                  <span>Τροχιά</span>
                                </button>
                              </div>

                              {activeForce.isPaused && (
                                <SimStepPlaybackCard
                                  stepSec={pendulumStepSec}
                                  onStepSecChange={setPendulumStepSec}
                                  onStepBack={() => stepPendulumByDelta(activeForce, -1, pendulumStepSec)}
                                  onStepForward={() => stepPendulumByDelta(activeForce, 1, pendulumStepSec)}
                                  canStepBack={true}
                                  elapsedSec={pendulumPhysRef.current[activeForce.id]?.elapsedSec ?? 0}
                                />
                              )}

                              {/* 5. Length Card (Μήκος Νήματος L - μόνο slider και τιμή L) */}
                              <div className="bg-[#fdfbf7]/90 rounded-xl p-2.5 border border-[#dfd8cb] space-y-2">
                                <div className="flex items-center justify-between text-[11px]">
                                  <span className="font-bold text-[#1e293b]">Μήκος Νήματος:</span>
                                  <span className="font-mono font-bold text-[#234978] bg-[#efebe3] px-2 py-0.5 rounded-md border border-[#dfd8cb]">
                                    L = {curLenM.toFixed(1)} m
                                  </span>
                                </div>
                                <input
                                  type="range"
                                  min="0.3"
                                  max="2.0"
                                  step="0.1"
                                  value={curLenM}
                                  onChange={(e) => setPendulumLen(parseFloat(e.target.value))}
                                  className="w-full accent-[#234978] cursor-pointer h-2"
                                />
                              </div>

                              {/* 6. Amplitude Card (Πλάτος Ταλάντωσης θmax - μόνο η τιμή, και ΜΟΝΟ όταν ξεκινήσει η ταλάντωση) */}
                              {(!activeForce.isPaused || curMaxDeg >= 5) && (
                                <div className="bg-[#fdfbf7]/90 rounded-xl p-2.5 border border-[#dfd8cb] flex items-center justify-between text-[11px]">
                                  <span className="font-bold text-[#1e293b]">Πλάτος Ταλάντωσης:</span>
                                  <span className="font-mono font-bold text-[#234978] bg-[#efebe3] px-2 py-0.5 rounded-md border border-[#dfd8cb]">
                                    θmax = {curMaxDeg}°
                                  </span>
                                </div>
                              )}

                              {/* 7. Forces Analysis & Resultant (when Forces are active) */}
                              {activeForce.showForces && (
                                <button
                                  type="button"
                                  onClick={() => handleForceSimAction(activeForce, 'toggle-resultant')}
                                  className={`w-full py-1.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition shadow-2xs ${
                                    activeForce.showResultant
                                      ? 'bg-[#234978] text-white shadow-xs'
                                      : 'bg-[#efebe3] hover:bg-[#e4ded2] text-[#2c3e50] border border-[#dfd8cb]'
                                  }`}
                                >
                                  <span>Συνισταμένη (ΣF)</span>
                                </button>
                              )}

                              {activeForce.isPaused && activeForce.showForces && (
                                <>
                                  <div className="grid grid-cols-2 gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleForceSimAction(activeForce, 'start-an-T')}
                                      className={`py-1.5 px-2 rounded-lg font-bold text-[11px] cursor-pointer transition ${
                                        activeForce.anMode === 'T'
                                          ? 'bg-[#234978] text-white'
                                          : 'bg-[#efebe3] text-[#2c3e50] hover:bg-[#e4ded2] border border-[#dfd8cb]'
                                      }`}
                                    >
                                      Ανάλυση Τ
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleForceSimAction(activeForce, 'start-an-B')}
                                      className={`py-1.5 px-2 rounded-lg font-bold text-[11px] cursor-pointer transition ${
                                        activeForce.anMode === 'B'
                                          ? 'bg-[#234978] text-white'
                                          : 'bg-[#efebe3] text-[#2c3e50] hover:bg-[#e4ded2] border border-[#dfd8cb]'
                                      }`}
                                    >
                                      Ανάλυση B
                                    </button>
                                  </div>
                                  {(activeForce.anMode === 'T' || activeForce.anMode === 'B') && (
                                    <div className="flex items-center justify-between gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => handleForceSimAction(activeForce, 'prev-step')}
                                        disabled={curStep <= 0}
                                        className="flex-1 py-1 rounded-lg bg-[#efebe3] hover:bg-[#e4ded2] disabled:opacity-40 text-[#2c3e50] font-bold text-xs border border-[#dfd8cb] cursor-pointer transition"
                                      >
                                        ◀ Προηγ.
                                      </button>
                                      <span className="text-[11px] font-bold text-[#234978]">
                                        Βήμα {curStep}/6
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => handleForceSimAction(activeForce, 'next-step')}
                                        disabled={curStep >= 6}
                                        className="flex-1 py-1 rounded-lg bg-[#234978] hover:bg-[#1c3c63] disabled:opacity-40 text-white font-bold text-xs cursor-pointer transition"
                                      >
                                        Επόμ. ▶
                                      </button>
                                    </div>
                                  )}
                                </>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    );
                  })()
                ) : simActiveCategory === 'atoms' ? (
                  (() => {
                    const validAtomSims = getValidAtomSims(activePage);
                    const activeAtomSim = getActiveAtomSim(activePage);
                    const selectedAtomNode =
                      activeAtomSim?.atoms.find(
                        (a: any) => a.id === activeAtomSim.selectedAtomId
                      ) || activeAtomSim?.atoms[activeAtomSim.atoms.length - 1];

                    return (
                      <div className="space-y-2.5">
                        {/* 1. Κουμπί Εμφάνισης Draggable Περιοδικού Πίνακα (Περίοδοι 1–6, Ομάδες 1–18) */}
                        <button
                          type="button"
                          onClick={() => setShowPeriodicTableModal((v: any) => !v)}
                          className={`w-full py-2 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 shadow-2xs transition cursor-pointer ${
                            showPeriodicTableModal
                              ? 'bg-[#234978] text-white shadow-xs'
                              : 'bg-[#234978] hover:bg-[#1c3c63] text-white'
                          }`}
                        >
                          <Atom className="w-3.5 h-3.5" />
                          <span>Περιοδικός Πίνακας</span>
                        </button>

                        {/* 2. Ενεργή Προσομοίωση Ατόμου & Λίστα Ατόμων στη σκηνή */}
                        <div className="ipados-liquid-card bg-white/45 backdrop-blur-md rounded-2xl p-2.5 border border-white/80 shadow-2xs space-y-2">
                          <button
                            type="button"
                            onClick={() => {
                              registerOrActivateAtomSimFromLasso();
                            }}
                            className={`w-full py-1.5 px-2.5 rounded-lg font-semibold text-[11px] flex items-center justify-center gap-1.5 shadow-2xs transition cursor-pointer ${
                              selectedStrokeIds.length > 0
                                ? 'bg-[#234978] hover:bg-[#1c3c63] text-white'
                                : 'bg-[#efebe3] hover:bg-[#e4ded2] text-[#234978] border border-[#dfd8cb]'
                            }`}
                            title="Επιλέξτε με το Λάσο το σχέδιο ατόμου (πυρήνα & τροχιές) στο χαρτί και πατήστε για δημιουργία νέας προσομοίωσης"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Νέο Άτομο ({getNextDefaultAtomSimName(activePage)})</span>
                          </button>

                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                              Προσομοιώσεις Ατόμου:
                            </span>
                            {activeAtomSim && (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    assignPeriodicElementToAtomSim(
                                      selectedAtomNode?.z || 2,
                                      true
                                    );
                                    setShowPeriodicTableModal(true);
                                  }}
                                  className="px-2 py-0.5 rounded-md bg-[#efebe3] hover:bg-[#e4ded2] border border-[#dfd8cb] text-[#234978] text-[10px] font-bold cursor-pointer transition"
                                  title="Προσθήκη νέου ατόμου δίπλα στο υπάρχον για χημικό δεσμό"
                                >
                                  + Άτομο Δίπλα
                                </button>
                              </div>
                            )}
                          </div>

                          {validAtomSims.length > 0 || otherNotebookSims.atoms.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {validAtomSims.map((sim) => {
                                const isCurrent = activeAtomSim?.id === sim.id;
                                const atomLocationLabel = `📁 ${activeNotebook.folder || 'Γενικά'} / ${activeNotebook.title}`;
                                return (
                                  <div
                                    key={sim.id}
                                    className={`relative group inline-flex items-center rounded-lg border text-[11px] font-bold transition ${
                                      isCurrent
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-500/60 shadow-2xs'
                                        : 'bg-[#fdfbf7] text-slate-900 border-[#dfd8cb] hover:bg-[#efebe3]'
                                    }`}
                                  >
                                    <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute left-0 bottom-full mb-1.5 z-50 w-max max-w-[215px] px-2 py-1 rounded-lg bg-[#1b2a4a] text-white text-[10px] font-medium shadow-md leading-snug whitespace-normal break-words">
                                      {atomLocationLabel}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateActivePage((p) => ({
                                          ...p,
                                          activeAtomSimId: sim.id,
                                          atomSims: (p.atomSims || []).map((s) =>
                                            s.id === sim.id
                                              ? s.showReactionEquation === false &&
                                                s.showAtomsBelowReaction === false
                                                ? { ...s, show3DMolecule: true }
                                                : s.showReactionEquation &&
                                                  s.showAtomsBelowReaction === false &&
                                                  !s.show3DMolecule
                                                ? { ...s, showAtomsBelowReaction: true }
                                                : s
                                              : s
                                          ),
                                        }))
                                      }
                                      className="px-2 py-1 flex items-center gap-1 cursor-pointer"
                                    >
                                      <span>
                                        {sim.showReactionEquation === false &&
                                        sim.showAtomsBelowReaction === false &&
                                        sim.reactionEquationText
                                          ? sim.reactionEquationText
                                          : sim.name}
                                      </span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        updateActivePage((p) => {
                                          const rem = (p.atomSims || []).filter(
                                            (x) => x.id !== sim.id
                                          );
                                          return {
                                            ...p,
                                            atomSims: rem,
                                            activeAtomSimId:
                                              p.activeAtomSimId === sim.id
                                                ? rem[0]?.id
                                                : p.activeAtomSimId,
                                          };
                                        });
                                      }}
                                      className={`px-1.5 py-1 rounded-r-lg transition cursor-pointer ${
                                        isCurrent
                                          ? 'text-emerald-700/80 hover:text-[#b91c1c]'
                                          : 'text-slate-500 hover:text-[#b91c1c]'
                                      }`}
                                      title={`Διαγραφή προσομοίωσης "${sim.name}"`}
                                    >
                                      ✕
                                    </button>
                                  </div>
                                );
                              })}
                              {otherNotebookSims.atoms.map((ext: any) => {
                                const isSameNb = ext.notebookId === activeNotebook.id;
                                const extLocationLabel = `📁 ${ext.notebookFolder} / ${ext.notebookTitle}`;
                                return (
                                  <button
                                    key={`${ext.notebookId}:${ext.simId}`}
                                    type="button"
                                    onClick={() => jumpToExternalSim(ext)}
                                    className={`relative group inline-flex items-center px-2 py-1 rounded-lg border text-[11px] transition cursor-pointer ${
                                      isSameNb
                                        ? 'font-bold bg-[#fdfbf7] text-slate-900 border-[#dfd8cb] hover:bg-[#efebe3]'
                                        : 'font-semibold bg-slate-100/90 text-slate-500 border-slate-300/80 hover:bg-slate-200/80 hover:text-slate-800 hover:border-slate-400/70'
                                    }`}
                                  >
                                    <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute left-0 bottom-full mb-1.5 z-50 w-max max-w-[215px] px-2 py-1 rounded-lg bg-[#1b2a4a] text-white text-[10px] font-medium shadow-md leading-snug whitespace-normal break-words text-left">
                                      {extLocationLabel}
                                    </span>
                                    <span>{ext.simName}</span>
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <p className="text-[10.5px] text-[#64748b] text-center py-1 leading-snug">
                              Ζωγράφισε πυρήνα & τροχιές, επίλεξέ τα με το <b>Λάσο</b> και πάτα <b>+ Νέο Άτομο</b>, ή επίλεξε στοιχείο από τον Περιοδικό Πίνακα!
                            </p>
                          )}

                          {/* Επιλογή ποιο άτομο της σκηνής ενημερώνεται από τον Περιοδικό Πίνακα */}
                          {activeAtomSim && activeAtomSim.atoms.length > 0 && (
                            <div className="pt-2 border-t border-[#e8e2d6] space-y-1">
                              <span className="text-[9.5px] font-bold text-[#64748b] block">
                                Άτομα στη σκηνή (κλικ για επιλογή):
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {activeAtomSim.atoms.map((atNode: any) => {
                                  const el = getPeriodicElementByZ(atNode.z);
                                  const isSel = selectedAtomNode?.id === atNode.id;
                                  return (
                                    <div
                                      key={atNode.id}
                                      className={`inline-flex items-center rounded-lg border text-[10.5px] font-bold transition ${
                                        isSel
                                          ? 'bg-[#234978] text-white border-[#234978]'
                                          : 'bg-[#fdfbf7] text-[#2c3e50] border-[#dfd8cb] hover:bg-[#efebe3]'
                                      }`}
                                    >
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateActivePage((p) => ({
                                            ...p,
                                            atomSims: (p.atomSims || []).map((s) =>
                                              s.id === activeAtomSim.id
                                                ? {
                                                    ...s,
                                                    selectedAtomId: atNode.id,
                                                    showAtomsBelowReaction: true,
                                                    show3DMolecule: false,
                                                  }
                                                : s
                                            ),
                                          }))
                                        }
                                        className="px-2 py-0.5 cursor-pointer"
                                      >
                                        {el.z},{el.a}
                                        {el.symbol} ({el.nameEl})
                                      </button>
                                      {activeAtomSim.atoms.length > 1 && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            updateActivePage((p) => ({
                                              ...p,
                                              atomSims: (p.atomSims || []).map((s) => {
                                                if (s.id !== activeAtomSim.id) return s;
                                                const remAtoms = s.atoms.filter(
                                                  (a) => a.id !== atNode.id
                                                );
                                                return {
                                                  ...s,
                                                  atoms: remAtoms,
                                                  selectedAtomId: remAtoms[0]?.id,
                                                  bonds: [],
                                                };
                                              }),
                                            }))
                                          }
                                          className="px-1 py-0.5 opacity-75 hover:opacity-100 cursor-pointer"
                                          title="Αφαίρεση αυτού του ατόμου"
                                        >
                                          ✕
                                        </button>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* 3. Επιλογή Εμφάνισης Τροχιών (Όλες vs Μόνο Εξωτερική με αχνές διακεκομμένες τις εσωτερικές) */}
                        {activeAtomSim && (
                          <div className="ipados-liquid-card bg-white/45 backdrop-blur-md rounded-2xl p-2.5 border border-white/80 shadow-2xs space-y-2">
                            <span className="text-[10px] font-bold text-[#64748b] uppercase tracking-wider block">
                              Εμφάνιση Τροχιών:
                            </span>
                            <div className="grid grid-cols-3 gap-1 bg-[#efebe3] p-1 rounded-xl border border-[#dfd8cb]">
                              {(
                                [
                                  { id: 'auto', label: 'Αυτόματα (≤3)' },
                                  { id: 'all', label: 'Όλες' },
                                  { id: 'valence-only', label: 'Μόνο εξωτ.' },
                                ] as const
                              ).map((opt) => (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() =>
                                    updateActivePage((p) => ({
                                      ...p,
                                      atomSims: (p.atomSims || []).map((s) =>
                                        s.id === activeAtomSim.id
                                          ? { ...s, shellDisplayMode: opt.id }
                                          : s
                                      ),
                                    }))
                                  }
                                  className={`py-1.5 px-1 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                                    activeAtomSim.shellDisplayMode === opt.id
                                      ? 'bg-[#234978] text-white shadow-2xs'
                                      : 'text-[#475569] hover:text-[#234978] hover:bg-[#fdfbf7]'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>

                            <div className="pt-1 border-t border-[#e8e2d6]">
                              <WarmStudioToggle
                                checked={activeAtomSim.isRotating !== false}
                                onChange={() =>
                                  handleAtomSimAction(activeAtomSim, 'toggle-rotation')
                                }
                                label="Περιστροφή ζευγών e⁻ (2-2)"
                                className="w-full"
                              />
                            </div>
                          </div>
                        )}

                        {/* 4. Χημική Αντίδραση & 2s Κίνηση Ηλεκτρονίων (➔) */}
                        {activeAtomSim && (
                          <div className="ipados-liquid-card bg-white/45 backdrop-blur-md rounded-2xl p-2.5 border border-white/80 shadow-2xs space-y-2">
                            <span className="text-[10px] font-bold text-[#64748b] uppercase tracking-wider block">
                              Χημικοί Δεσμοί & Αντίδραση:
                            </span>
                            <p className="text-[10px] text-[#64748b] leading-snug">
                              Σύρε ένα <b>εξωτερικό ηλεκτρόνιο</b> σε διπλανό άτομο για <b>Ετεροπολικό</b> ή <b>Ομοιοπολικό</b> δεσμό.
                            </p>
                            <div className="flex flex-col gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  handleAtomSimAction(activeAtomSim, 'toggle-reaction-eq')
                                }
                                className="w-full py-1.5 px-2.5 rounded-lg bg-[#efebe3] hover:bg-[#e4ded2] border border-[#dfd8cb] text-[#2c3e50] font-bold text-[10.5px] transition cursor-pointer"
                              >
                                {activeAtomSim.showReactionEquation
                                  ? 'Απόκρυψη Εξίσωσης Αντίδρασης'
                                  : 'Εμφάνιση Αντίδρασης από τα Άτομα'}
                              </button>

                              {activeAtomSim.atoms.length >= 2 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleAtomSimAction(
                                      activeAtomSim,
                                      'play-reaction-arrow'
                                    )
                                  }
                                  className="w-full py-1.5 px-2.5 rounded-lg bg-[#efebe3] hover:bg-[#e4ded2] border border-[#dfd8cb] text-[#2c3e50] font-bold text-[10.5px] transition cursor-pointer"
                                >
                                  Κίνηση Ηλεκτρονίων Αντίδρασης (2s)
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() =>
                                  handleAtomSimAction(activeAtomSim, 'toggle-oxidation-numbers')
                                }
                                className={`w-full py-1.5 px-2.5 rounded-lg font-bold text-[10.5px] transition cursor-pointer ${
                                  activeAtomSim.showOxidationNumbers
                                    ? 'bg-[#234978] hover:bg-[#1c3c63] text-white shadow-2xs'
                                    : 'bg-[#efebe3] hover:bg-[#e4ded2] border border-[#dfd8cb] text-[#2c3e50]'
                                }`}
                              >
                                {activeAtomSim.showOxidationNumbers
                                  ? 'Αριθμοί Οξείδωσης (Α.Ο.): Εμφανείς ✓'
                                  : 'Αριθμοί Οξείδωσης (Α.Ο.)'}
                              </button>

                              {activeAtomSim.showReactionEquation && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleAtomSimAction(
                                      activeAtomSim,
                                      'toggle-atoms-below'
                                    )
                                  }
                                  className="w-full py-1.5 px-2.5 rounded-lg bg-[#efebe3] hover:bg-[#e4ded2] border border-[#dfd8cb] text-[#2c3e50] font-bold text-[10.5px] transition cursor-pointer"
                                >
                                  {activeAtomSim.showAtomsBelowReaction === false
                                    ? 'Εμφάνιση Δομής Ατόμων κάτω από την Αντίδραση'
                                    : 'Απόκρυψη Δομής Ατόμων κάτω από την Αντίδραση'}
                                </button>
                              )}

                              {(activeAtomSim.bonds || []).length > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleAtomSimAction(activeAtomSim, 'reset-bonds')
                                  }
                                  className="w-full py-1.5 px-2.5 rounded-lg bg-[#efebe3] hover:bg-[#e4ded2] border border-[#dfd8cb] text-[#2c3e50] font-bold text-[10.5px] transition cursor-pointer"
                                >
                                  Επαναφορά Ηλεκτρονίων & Δεσμών
                                </button>
                              )}
                            </div>

                            {/* 5. 3D Μοριακή Δομή & Χρωματικό Νέφος Κατανομής Φορτίου (δ⁺ / δ⁻) */}
                            {(() => {
                              const any3DVisible = validAtomSims.some((s) => Boolean(s.show3DMolecule));
                              const cloudChecked =
                                validAtomSims.find((s) => s.show3DMolecule)?.showChargeCloud !== false;
                              return (
                                <div className="pt-2 border-t border-[#e8e2d6] space-y-1.5">
                                  <span className="text-[10px] font-bold text-[#64748b] uppercase tracking-wider block">
                                    3D Μόριο & Νέφος Φορτίου (δ⁺/δ⁻):
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleAtomSimAction(activeAtomSim, 'toggle-3d-molecule')
                                    }
                                    className={`w-full py-1.5 px-2.5 rounded-lg font-bold text-[10.5px] transition cursor-pointer ${
                                      any3DVisible
                                        ? 'bg-[#234978] text-white shadow-2xs'
                                        : 'bg-[#efebe3] hover:bg-[#e4ded2] border border-[#dfd8cb] text-[#2c3e50]'
                                    }`}
                                  >
                                    {any3DVisible
                                      ? 'Απόκρυψη 3D Μορίου & Νέφους Φορτίου'
                                      : 'Εμφάνιση 3D Μορίου & Νέφους Φορτίου (δ⁺/δ⁻)'}
                                  </button>

                                  {any3DVisible && (
                                    <div className="pt-1 border-t border-[#e8e2d6]">
                                      <WarmStudioToggle
                                        checked={cloudChecked}
                                        onChange={() =>
                                          handleAtomSimAction(
                                            validAtomSims.find((s) => s.show3DMolecule) || activeAtomSim,
                                            'toggle-charge-cloud'
                                          )
                                        }
                                        label="Χρωματικό νέφος φορτίου (δ⁻ / δ⁺)"
                                        className="w-full"
                                      />
                                    </div>
                                  )}
                                </div>
                              );
                            })()}
                          </div>
                        )}
                      </div>
                    );
                  })()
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
                      if (willRun && !showHeatStopwatch) {
                        toggleHeatStopwatch();
                      }
                      heatSim.toggleRun();
                      setHeatStopwatchRunning(willRun);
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
