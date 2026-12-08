import React from "react";
import { Plus, RotateCcw, Ruler, X } from "lucide-react";
import { WarmStudioToggle } from "../../../components/WarmStudioToggle";
import { SimStepPlaybackCard } from "../../ui/SimStepPlaybackCard";
import { getMonotonicIsoTimestamp } from "../../../services/storage";
import { getPageLogicalHeight, getPageLogicalWidth } from "../../../types/note";
import type { SimulationHostPanelCtx } from "../../../components/panels/SimulationHostPanel";

export const SpringControlPanel: React.FC<{ ctx: SimulationHostPanelCtx }> = ({ ctx }) => {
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
  const [, setStepUiTick] = React.useState(0);

  const stepSpringByDelta = (direction: -1 | 1, dt: number) => {
    const nextT = Math.max(0, Math.round((springSimElapsedRef.current + direction * dt) * 1000) / 1000);
    springSimElapsedRef.current = nextT;
    springSimLastFrameTimeRef.current = null;
    wakeSimCanvas?.();
    renderStaticSceneRef.current?.();
    setStepUiTick((t) => t + 1);
  };

  return (
    <>{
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

    }</>
  );
};
