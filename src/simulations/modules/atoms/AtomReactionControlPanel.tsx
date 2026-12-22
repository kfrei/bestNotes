import React from "react";
import { Atom, Plus, RotateCcw, X } from "lucide-react";
import { WarmStudioToggle } from "../../../components/WarmStudioToggle";
import { getPeriodicElementByZ } from "../../../utils/periodicTableData";
import type { SimulationHostPanelCtx } from "../../../components/panels/SimulationHostPanel";

export const AtomReactionControlPanel: React.FC<{ ctx: SimulationHostPanelCtx }> = ({ ctx }) => {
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
    <>{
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
                            <span>Νέο Άτομο</span>
                          </button>

                          {validAtomSims.length === 1 ? (
                            (() => {
                              const sim = validAtomSims[0];
                              const singleLabel =
                                sim.showReactionEquation === false &&
                                sim.showAtomsBelowReaction === false &&
                                sim.reactionEquationText
                                  ? sim.reactionEquationText
                                  : 'Ενεργή Προσομοίωση Ατόμου';
                              return (
                                <div className="flex items-center justify-between gap-1 px-2 py-1 rounded-lg bg-emerald-50/80 border border-emerald-500/40 text-emerald-800 text-[11px] font-semibold">
                                  <span className="flex items-center gap-1.5 min-w-0 truncate">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                                    <span className="truncate">{singleLabel}</span>
                                  </span>
                                  <div className="flex items-center gap-1 shrink-0">
                                    {activeAtomSim && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          assignPeriodicElementToAtomSim(
                                            selectedAtomNode?.z || 2,
                                            true
                                          );
                                          setShowPeriodicTableModal(true);
                                        }}
                                        className="px-1.5 py-0.5 rounded-md bg-white/80 hover:bg-white border border-emerald-500/30 text-[#234978] text-[10px] font-bold cursor-pointer transition"
                                        title="Προσθήκη νέου ατόμου δίπλα στο υπάρχον για χημικό δεσμό"
                                      >
                                        + Άτομο Δίπλα
                                      </button>
                                    )}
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
                                      className="px-1 py-0.5 text-[10px] text-emerald-700/80 hover:text-[#b91c1c] cursor-pointer transition"
                                      title="Διαγραφή προσομοίωσης"
                                    >
                                      ✕
                                    </button>
                                  </div>
                                </div>
                              );
                            })()
                          ) : validAtomSims.length >= 2 ? (
                            <>
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                                  ΑΤΟΜΑ ΣΕΛΙΔΑΣ ({validAtomSims.length}):
                                </span>
                                {activeAtomSim && (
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
                                )}
                              </div>
                              <div className="flex flex-wrap gap-1">
                                {validAtomSims.map((sim, idx) => {
                                  const isCurrent = activeAtomSim?.id === sim.id;
                                  const chipLabel =
                                    sim.showReactionEquation === false &&
                                    sim.showAtomsBelowReaction === false &&
                                    sim.reactionEquationText
                                      ? sim.reactionEquationText
                                      : `#${idx + 1}`;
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
                                        className="pl-2 pr-1 py-1 flex items-center gap-1 cursor-pointer"
                                      >
                                        <span>{chipLabel}</span>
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
                                        className={`pr-1.5 pl-0.5 py-1 rounded-r-lg transition cursor-pointer ${
                                          isCurrent
                                            ? 'text-emerald-700/80 hover:text-[#b91c1c]'
                                            : 'text-slate-500 hover:text-[#b91c1c]'
                                        }`}
                                        title={`Διαγραφή προσομοίωσης #${idx + 1}`}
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

    }</>
  );
};
