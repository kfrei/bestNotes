import React from "react";
import { Plus, RotateCcw, X } from "lucide-react";
import { WarmStudioToggle } from "../../../components/WarmStudioToggle";
import { SimStepPlaybackCard } from "../../ui/SimStepPlaybackCard";
import { SimulationObjectRibbon } from "../../ui/SimulationObjectRibbon";
import type { SimulationObjectItem } from "../../types";
import { getPageLogicalHeight, getPageLogicalWidth, type ForceSimConfig } from "../../../types/note";
import type { SimulationHostPanelCtx } from "../../../components/panels/SimulationHostPanel";

const FORCE_READY_OBJECTS: readonly SimulationObjectItem[] = [
  { id: 'inclined-plane', nameEl: 'Κεκλιμένο', category: 'mechanics', shapePreset: 'inclined-plane' },
  { id: 'pendulum', nameEl: 'Εκκρεμές', category: 'mechanics', shapePreset: 'pendulum' },
] as const;

export const ForceAndPendulumControlPanel: React.FC<{ ctx: SimulationHostPanelCtx }> = ({ ctx }) => {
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

  const [pendulumStepSec, setPendulumStepSec] = React.useState(0.05);
  const [, setStepUiTick] = React.useState(0);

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
    <>{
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
                    const newForceBtnLabel =
                      curMode === 'pendulum'
                        ? 'Νέο Εκκρεμές'
                        : curMode === 'incline'
                        ? 'Νέο Κεκλιμένο'
                        : curMode === 'synthesis'
                        ? 'Νέες Δυνάμεις'
                        : 'Νέα Δύναμη';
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

                        {/* 1B. Ready-Made Presets: 1-Click Inclined Plane & 1-Click Pendulum (ceiling + string + bob) */}
                        <SimulationObjectRibbon
                          objects={FORCE_READY_OBJECTS}
                          columns={2}
                          buttonHeightClass="h-10"
                          showLabels
                          onSelectObject={(obj) => {
                            if (obj.id === 'inclined-plane') {
                              createOrActivateForceSim('incline', true);
                              wakeSimCanvas?.();
                              showToast('✨ Προστέθηκε έτοιμο Κεκλιμένο Επίπεδο!');
                            } else if (obj.id === 'pendulum') {
                              createOrActivateForceSim('pendulum', true);
                              wakeSimCanvas?.();
                              showToast('✨ Προστέθηκε έτοιμο Εκκρεμές!');
                            }
                          }}
                        />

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
                            return subTabForceSims.length === 1 ? (
                              (() => {
                                const sim = subTabForceSims[0];
                                return (
                                  <div className="flex items-center justify-between px-2 py-1 rounded-lg bg-emerald-50/80 border border-emerald-500/40 text-emerald-800 text-[11px] font-semibold">
                                    <span className="flex items-center gap-1.5">
                                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                                      <span>Ενεργή Προσομοίωση</span>
                                    </span>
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
                                      className="px-1 py-0.5 text-[10px] text-emerald-700/80 hover:text-[#b91c1c] cursor-pointer transition"
                                      title="Αφαίρεση προσομοίωσης (τα σχήματα παραμένουν στη σελίδα)"
                                    >
                                      ✕
                                    </button>
                                  </div>
                                );
                              })()
                            ) : subTabForceSims.length >= 2 ? (
                              <>
                                <div className="flex items-center justify-between">
                                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                                    ΠΡΟΣΟΜΟΙΩΣΕΙΣ ΣΕΛΙΔΑΣ ({subTabForceSims.length}):
                                  </span>
                                </div>
                                <div className="flex flex-wrap gap-1">
                                  {subTabForceSims.map((sim, idx) => {
                                    const isCurrent = activeForce?.id === sim.id;
                                    return (
                                      <div
                                        key={sim.id}
                                        className={`inline-flex items-center rounded-lg border text-[11px] font-bold transition ${
                                          isCurrent
                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-500/60 shadow-2xs'
                                            : 'bg-[#fdfbf7] text-slate-900 border-[#dfd8cb] hover:bg-[#efebe3]'
                                        }`}
                                      >
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setForceSimSubTab(sim.mode);
                                            updateActivePage(
                                              (p) => ({ ...p, activeForceSimId: sim.id }),
                                              false
                                            );
                                          }}
                                          className="pl-2 pr-1 py-1 flex items-center cursor-pointer"
                                        >
                                          <span>#{idx + 1}</span>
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
                                          className={`pr-1.5 pl-0.5 py-1 rounded-r-lg transition cursor-pointer ${
                                            isCurrent
                                              ? 'text-emerald-700/80 hover:text-[#b91c1c]'
                                              : 'text-slate-500 hover:text-[#b91c1c]'
                                          }`}
                                          title={`Αφαίρεση προσομοίωσης #${idx + 1} (τα σχήματα παραμένουν στη σελίδα)`}
                                        >
                                          ✕
                                        </button>
                                      </div>
                                    );
                                  })}
                                </div>
                              </>
                            ) : (
                              <p className="text-[10.5px] text-[#64748b] text-center py-1 leading-snug">
                                {emptyForceHint}
                              </p>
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

    }</>
  );
};
