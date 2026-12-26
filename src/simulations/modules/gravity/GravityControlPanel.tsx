import React from 'react';
import { Play, Pause, RotateCcw, ScanSearch, Bookmark, BookmarkCheck, Trash2 } from 'lucide-react';
import type { GravityBodyState, GravityEnergyStats, GravityLabConfig } from './types';
import { getGravitySpringsForBodies } from './gravitySpringBumpers';
import { SimStepPlaybackCard } from '../../ui/SimStepPlaybackCard';
import { SimulationObjectRibbon } from '../../ui/SimulationObjectRibbon';
import type { SimulationObjectItem } from '../../types';

const GRAVITY_SIMULATION_OBJECTS: readonly SimulationObjectItem[] = [
  { id: 'spring', nameEl: 'Ελατήριο', category: 'mechanics', shapePreset: 'spring' },
  { id: 'rectangle', nameEl: 'Σώμα (Ορθογώνιο)', category: 'mechanics', shapePreset: 'rectangle' },
  { id: 'ellipse', nameEl: 'Σφαιρίδιο', category: 'mechanics', shapePreset: 'ellipse' },
  { id: 'pulley', nameEl: 'Τροχαλία', category: 'mechanics', shapePreset: 'pulley' },
] as const;

// Fine 0.02 steps across realistic physics range (0.02..1.00), then rapid high-friction steps up to 20.0 for instant stop
const FRICTION_MU_STEPS: number[] = [
  ...Array.from({ length: 50 }, (_, i) => Number(((i + 1) * 0.02).toFixed(2))),
  1.2,
  1.5,
  2.0,
  3.0,
  5.0,
  8.0,
  12.0,
  20.0,
];

function frictionMuToSliderIndex(mu: number): number {
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < FRICTION_MU_STEPS.length; i++) {
    const d = Math.abs(FRICTION_MU_STEPS[i] - mu);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return bestIdx;
}

interface GravityControlPanelProps {
  config: GravityLabConfig;
  setConfig: React.Dispatch<React.SetStateAction<GravityLabConfig>>;
  isRunning: boolean;
  onToggleRun: () => void;
  onReset: () => void;
  onStepGravity?: (direction: -1 | 1, stepSec: number) => void;
  canStepBack?: boolean;
  elapsedSec?: number;
  onLoadFromLasso: () => void;
  onPinSelectedAsFloor: () => void;
  onClearScene: () => void;
  lassoSelectedCount: number;
  hasBoundScene: boolean;
  bodies: GravityBodyState[];
  segmentCount: number;
  energy: GravityEnergyStats;
  onToggleBodyPin: (strokeId: string) => void;
  onSetInitialSpeed?: (speedMs: number) => void;
  hasSavedPreset?: boolean;
  savedPresetCount?: number;
  onSavePresetToPage?: (asNew?: boolean) => void;
  onRemovePresetFromPage?: () => void;
  selectedShapePreset?: string | null;
  onSelectMechanicsObject?: (presetId: string, label: string) => void;
}

export const GravityControlPanel: React.FC<GravityControlPanelProps> = ({
  config,
  setConfig,
  isRunning,
  onToggleRun,
  onReset,
  onStepGravity,
  canStepBack = false,
  elapsedSec = 0,
  onLoadFromLasso,
  onPinSelectedAsFloor,
  onClearScene,
  lassoSelectedCount,
  hasBoundScene,
  bodies,
  segmentCount,
  energy,
  onToggleBodyPin,
  onSetInitialSpeed,
  hasSavedPreset = false,
  savedPresetCount = 0,
  onSavePresetToPage,
  onRemovePresetFromPage,
  selectedShapePreset,
  onSelectMechanicsObject,
}) => {
  const [editingSpeed, setEditingSpeed] = React.useState(false);
  const [speedDraft, setSpeedDraft] = React.useState('');
  const [flashBadge, setFlashBadge] = React.useState(false);
  const [stepSec, setStepSec] = React.useState(0.05);
  const maxE = Math.max(
    0.5,
    energy.totalJ,
    energy.kineticJ + energy.potentialJ + (energy.elasticJ || 0)
  );
  const kPct = Math.min(100, (energy.kineticJ / maxE) * 100);
  const uPct = Math.min(100, (energy.potentialJ / maxE) * 100);
  const uElPct = Math.min(100, ((energy.elasticJ || 0) / maxE) * 100);
  const dynamicBodies = bodies.filter((b) => !b.pinned);
  const activeTrackedId =
    config.trackedBodyId === 'system'
      ? 'system'
      : config.trackedBodyId && dynamicBodies.some((b) => b.strokeId === config.trackedBodyId)
      ? config.trackedBodyId
      : dynamicBodies[0]?.strokeId || 'system';

  const commitSpeedEdit = () => {
    setEditingSpeed(false);
    if (!onSetInitialSpeed) return;
    const normalized = speedDraft.trim().replace(',', '.');
    const parsed = Number(normalized);
    if (!Number.isFinite(parsed) || parsed < 0) return;
    const clamped = Math.min(60, Math.round(parsed * 10) / 10);
    onSetInitialSpeed(clamped);
    setFlashBadge(true);
    window.setTimeout(() => setFlashBadge(false), 560);
  };

  return (
    <div className="space-y-3 text-xs text-[#2c3e50]">
      {/* Lasso Selection Binding Button (Explicit user-controlled study scope!) */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onLoadFromLasso}
          className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg font-bold transition cursor-pointer border text-[11px] ${
            lassoSelectedCount > 0
              ? 'bg-[#d6cbb8] hover:bg-[#c8baa3] text-[#2c251d] border-[#bfb097] shadow-2xs'
              : 'bg-[#efebe3] hover:bg-[#e5ded1] text-[#5c5346] border-[#dfd8cb]'
          }`}
          title="Φόρτωση μόνο των σχημάτων που έχεις επιλέξει με το Λάσο"
        >
          <ScanSearch className="w-3.5 h-3.5" />
          <span>
            {lassoSelectedCount > 0
              ? `Φόρτωση από Λάσο (${lassoSelectedCount})`
              : 'Επίλεξε με Λάσο & Πάτα εδώ'}
          </span>
        </button>
        {hasBoundScene && (
          <button
            type="button"
            onClick={onClearScene}
            className="px-2 py-1.5 rounded-lg bg-[#efebe3] hover:bg-rose-100 text-[#64748b] hover:text-rose-700 border border-[#dfd8cb] text-[11px] font-semibold transition cursor-pointer"
            title="Καθαρισμός ενεργής σκηνής Μηχανικής"
          >
            ✕
          </button>
        )}
      </div>

      {onSelectMechanicsObject && (
        <SimulationObjectRibbon
          objects={GRAVITY_SIMULATION_OBJECTS}
          selectedObjectId={selectedShapePreset}
          columns={4}
          buttonHeightClass="h-10"
          onSelectObject={(obj) => onSelectMechanicsObject(obj.id, obj.nameEl)}
        />
      )}

      {lassoSelectedCount > 0 && (
        <button
          type="button"
          onClick={onPinSelectedAsFloor}
          className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-semibold transition cursor-pointer"
          title="Καρφίτσωμα επιλεγμένου σχήματος ως ακίνητο δάπεδο/τροχιά (π.χ. εξωτερικός κύκλος, τεταρτοκύκλιο)"
        >
          <span>📌</span>
          <span>Ορισμός ως Ακίνητο Δάπεδο</span>
        </button>
      )}

      {!hasBoundScene && (
        <div className="px-2.5 py-2 rounded-lg bg-[#f5f1e8] border border-[#e3ddd2] text-[11px] text-[#5c5346] leading-snug">
          Επίλεξε με το <strong>Λάσο</strong> μόνο το σώμα και το δάπεδο/καμπύλη που θέλεις να
          μελετήσεις και πάτα <strong>«Φόρτωση από Λάσο»</strong> (ή απευθείας{' '}
          <strong>Έναρξη</strong>).
        </div>
      )}

      {/* Primary Transport Row */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onToggleRun}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg font-bold transition cursor-pointer shadow-xs ${
            isRunning
              ? 'bg-amber-600 hover:bg-amber-700 text-white'
              : 'bg-[#234978] hover:bg-[#1b3a61] text-white'
          }`}
        >
          {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span>{isRunning ? 'Παύση' : 'Έναρξη'}</span>
        </button>
        <button
          type="button"
          onClick={onReset}
          className="p-2 rounded-lg bg-[#efebe3] hover:bg-[#d6cbb8] text-[#2c3e50] border border-[#dfd8cb] transition cursor-pointer"
          title="Επαναφορά στην αρχική θέση"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Save / Update / Add 2nd Simulation on Page (for Unified Mini-Player & Live PDF!) */}
      {hasBoundScene && onSavePresetToPage && (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSavePresetToPage(false)}
            className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
              hasSavedPreset
                ? 'bg-[#ecfdf5] hover:bg-[#d1fae5] text-[#047857] border-[#a7f3d0]'
                : 'bg-white/75 hover:bg-white text-[#1b2a4a] border-[#dfd8cb]'
            }`}
            title="Αποθηκεύει την προσομοίωση στη σελίδα για 1-κλικ εκτέλεση (και στο Live PDF)"
          >
            {hasSavedPreset ? (
              <BookmarkCheck className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Bookmark className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>
              {hasSavedPreset
                ? `Αποθηκευμένη (${Math.max(1, savedPresetCount)}) · Ενημέρωση`
                : 'Αποθήκευση Προσομοίωσης'}
            </span>
          </button>
          {hasSavedPreset && (
            <button
              type="button"
              onClick={() => onSavePresetToPage(true)}
              className="px-2 py-1.5 rounded-lg bg-white/75 hover:bg-white text-[#234978] border border-[#dfd8cb] text-[10.5px] font-bold transition cursor-pointer whitespace-nowrap"
              title="Προσθήκη και νέας προσομοίωσης στην ίδια σελίδα (εμφανίζει ‹ 1/2 ›)"
            >
              + Νέα
            </button>
          )}
          {hasSavedPreset && onRemovePresetFromPage && (
            <button
              type="button"
              onClick={onRemovePresetFromPage}
              className="p-1.5 rounded-lg bg-white/75 hover:bg-rose-50 text-[#64748b] hover:text-rose-600 border border-[#dfd8cb] transition cursor-pointer"
              title="Αφαίρεση αποθηκευμένων προσομοιώσεων Μηχανικής από τη σελίδα"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Step-by-Step Playback Controls (visible when paused with a bound dynamic body) */}
      {!isRunning && onStepGravity && hasBoundScene && bodies.some((b) => !b.pinned) && (
        <SimStepPlaybackCard
          stepSec={stepSec}
          onStepSecChange={setStepSec}
          onStepBack={() => onStepGravity(-1, stepSec)}
          onStepForward={() => onStepGravity(1, stepSec)}
          canStepBack={canStepBack}
          elapsedSec={elapsedSec}
        />
      )}

      {/* Scene Summary Pill */}
      <div className="px-2.5 py-1.5 rounded-lg bg-[#f5f1e8] border border-[#e3ddd2] flex items-center justify-between text-[11px]">
        <span>
          Σώματα: <strong>{bodies.filter((b) => !b.pinned).length}</strong> · Επιφάνειες:{' '}
          <strong>{segmentCount > 0 ? '✓' : '—'}</strong>
        </span>
        {editingSpeed && !isRunning ? (
          <span className="inline-flex items-center gap-1 text-[#234978] font-semibold">
            <span>u =</span>
            <input
              type="text"
              inputMode="decimal"
              autoFocus
              value={speedDraft}
              onChange={(e) => setSpeedDraft(e.target.value)}
              onBlur={commitSpeedEdit}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitSpeedEdit();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  setEditingSpeed(false);
                }
              }}
              className="w-11 px-1 py-0.5 text-center rounded bg-white border border-[#2563eb] text-[#1b2a4a] font-bold text-[11px] outline-none"
            />
            <span>m/s</span>
          </span>
        ) : !isRunning && onSetInitialSpeed && bodies.some((b) => !b.pinned) ? (
          <button
            type="button"
            onClick={() => {
              setSpeedDraft(energy.speedMs.toFixed(1));
              setEditingSpeed(true);
            }}
            className={`px-1.5 py-0.5 -mr-1 rounded transition cursor-pointer ${
              flashBadge
                ? 'bg-blue-100 text-[#1d4ed8] ring-2 ring-blue-400/70'
                : 'text-[#64748b] hover:bg-[#e5ded1] hover:text-[#1d4ed8]'
            }`}
            title="Κλικ για επεξεργασία αρχικής ταχύτητας u₀"
          >
            u = <strong className="underline decoration-dotted underline-offset-2">{energy.speedMs.toFixed(1)}</strong> m/s
          </button>
        ) : (
          <span className="text-[#64748b]">
            u = <strong>{energy.speedMs.toFixed(1)}</strong> m/s
          </span>
        )}
      </div>

      {/* Contextual Stickmen Signed Forces F / F₁, F₂ (-40..+40 N each + Live Net Resultant Fολ!) */}
      {(() => {
        const activePushers = bodies.flatMap((b) => (!b.pinned && b.pushers ? b.pushers : []));
        if (activePushers.length === 0) return null;
        const multi = activePushers.length >= 2;
        const getForceVal = (p: (typeof activePushers)[number]) =>
          config.pusherForcesN[p.strokeId] !== undefined
            ? config.pusherForcesN[p.strokeId]
            : p.dir * (Math.abs(config.pushForceN) || 14);
        const netForceN = activePushers.reduce((sum, p) => sum + getForceVal(p), 0);
        return (
          <div className="space-y-2 p-2.5 rounded-lg bg-white/55 border border-[#e3ddd2]">
            {activePushers.map((p, idx) => {
              const fVal = getForceVal(p);
              return (
                <div
                  key={p.strokeId}
                  className={idx > 0 ? 'pt-2 border-t border-[#ece7dc] space-y-1' : 'space-y-1'}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold flex items-center gap-1.5">
                      {multi && (
                        <span
                          className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
                          style={{ backgroundColor: p.color || '#2563eb' }}
                        />
                      )}
                      <span>
                        {multi ? `Δύναμη ${p.label}` : 'Δύναμη'}{' '}
                        <span className="text-[#64748b] font-normal">
                          ({fVal > 0 ? '→' : fVal < 0 ? '←' : '0'})
                        </span>
                      </span>
                    </span>
                    <span className="font-bold text-[#234978]">
                      {fVal > 0 ? `+${fVal.toFixed(0)}` : fVal.toFixed(0)} N
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-40}
                    max={40}
                    step={1}
                    value={fVal}
                    onChange={(e) => {
                      const nextVal = parseFloat(e.target.value);
                      setConfig((c) => ({
                        ...c,
                        pushForceN: multi ? c.pushForceN : nextVal,
                        pusherForcesN: { ...c.pusherForcesN, [p.strokeId]: nextVal },
                      }));
                    }}
                    className="w-full accent-[#234978]"
                  />
                  <div className="flex items-center justify-between text-[10px] text-[#64748b] font-medium">
                    <span>← -40 N</span>
                    <button
                      type="button"
                      onClick={() =>
                        setConfig((c) => ({
                          ...c,
                          pushForceN: multi ? c.pushForceN : 0,
                          pusherForcesN: { ...c.pusherForcesN, [p.strokeId]: 0 },
                        }))
                      }
                      className="px-1.5 py-0.5 rounded hover:bg-[#e5dfd3] text-[#2c3e50] cursor-pointer"
                      title="Μηδενισμός δύναμης"
                    >
                      0
                    </button>
                    <span>+40 N →</span>
                  </div>
                </div>
              );
            })}

            {multi && (
              <div className="pt-1.5 border-t border-[#e3ddd2] flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#475569]">Συνισταμένη ΣF</span>
                <span
                  className={`font-bold ${
                    Math.abs(netForceN) < 0.2 ? 'text-emerald-700' : 'text-[#234978]'
                  }`}
                >
                  {Math.abs(netForceN) < 0.2
                    ? '0 N (Ισορροπία)'
                    : `${netForceN > 0 ? '+' : ''}${netForceN.toFixed(0)} N (${
                        netForceN > 0 ? '→' : '←'
                      })`}
                </span>
              </div>
            )}
          </div>
        );
      })()}

      {/* Elastic Collisions, Friction & Air Drag Toggles */}
      <div className="space-y-2 p-2.5 rounded-lg bg-white/55 border border-[#e3ddd2]">
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={config.restitution >= 0.99}
              onChange={(e) =>
                setConfig((c) => ({
                  ...c,
                  restitution: e.target.checked ? 1.0 : 0.78,
                }))
              }
              className="accent-[#234978] rounded"
            />
            <span>Ελαστικές Κρούσεις</span>
          </label>
          <span className="text-[11px] font-bold text-[#234978]">
            {config.restitution >= 0.99
              ? 'ON (Ιδανικό)'
              : `e=${config.restitution.toFixed(2)}`}
          </span>
        </div>
        {config.restitution < 0.99 && (
          <input
            type="range"
            min={0}
            max={0.98}
            step={0.02}
            value={config.restitution}
            onChange={(e) => setConfig((c) => ({ ...c, restitution: parseFloat(e.target.value) }))}
            className="w-full accent-[#234978]"
          />
        )}

        <div className="flex items-center justify-between pt-1 border-t border-[#ece7dc]">
          <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={config.frictionEnabled}
              onChange={(e) => setConfig((c) => ({ ...c, frictionEnabled: e.target.checked }))}
              className="accent-[#234978] rounded"
            />
            <span>Τριβή Επιφάνειας (μ)</span>
          </label>
          <span className="text-[11px] font-bold text-[#234978]">
            {config.frictionEnabled
              ? config.frictionMu >= 10
                ? config.frictionMu.toFixed(0)
                : config.frictionMu.toFixed(2)
              : 'OFF (Ιδανικό)'}
          </span>
        </div>
        {config.frictionEnabled && (
          <input
            type="range"
            min={0}
            max={FRICTION_MU_STEPS.length - 1}
            step={1}
            value={frictionMuToSliderIndex(config.frictionMu)}
            onChange={(e) => {
              const idx = Math.max(0, Math.min(FRICTION_MU_STEPS.length - 1, parseInt(e.target.value, 10) || 0));
              setConfig((c) => ({ ...c, frictionMu: FRICTION_MU_STEPS[idx] }));
            }}
            className="w-full accent-[#234978]"
          />
        )}

        <div className="flex items-center justify-between pt-1 border-t border-[#ece7dc]">
          <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={config.airDragEnabled}
              onChange={(e) => setConfig((c) => ({ ...c, airDragEnabled: e.target.checked }))}
              className="accent-[#234978] rounded"
            />
            <span>Αντίσταση Αέρα</span>
          </label>
          <span className="text-[11px] font-bold text-[#234978]">
            {config.airDragEnabled ? 'ON' : 'OFF (Κενό)'}
          </span>
        </div>

        <div className="flex items-center justify-between pt-1 border-t border-[#ece7dc]">
          <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={config.pageBoundsEnabled}
              onChange={(e) => setConfig((c) => ({ ...c, pageBoundsEnabled: e.target.checked }))}
              className="accent-[#234978] rounded"
            />
            <span>Όρια Σελίδας</span>
          </label>
          <span className="text-[11px] font-bold text-[#234978]">
            {config.pageBoundsEnabled ? 'ON' : 'OFF (Ελεύθερο)'}
          </span>
        </div>

        <div className="flex items-center justify-between pt-1 border-t border-[#ece7dc]">
          <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={config.guideRailEnabled}
              onChange={(e) => setConfig((c) => ({ ...c, guideRailEnabled: e.target.checked }))}
              className="accent-[#234978] rounded"
            />
            <span>Τροχιά-Οδηγός</span>
          </label>
          <span className="text-[11px] font-bold text-[#234978]">
            {config.guideRailEnabled ? 'ON' : 'OFF (Ελεύθερο)'}
          </span>
        </div>
      </div>

      {/* Multi-Body Tracked Selector (Pendulum m₁ vs Floor Block m₂ vs Whole System) */}
      {dynamicBodies.length >= 2 && (
        <div className="space-y-1.5 p-2.5 rounded-lg bg-[#eef4fa]/80 border border-[#bfd1e6]">
          <div className="text-[10px] font-bold text-[#234978] uppercase">
            ΣΩΜΑ ΔΙΑΓΡΑΜΜΑΤΩΝ &amp; ΕΝΕΡΓΕΙΑΣ
          </div>
          <div className="flex flex-wrap gap-1">
            {dynamicBodies.map((bd) => {
              const active = activeTrackedId === bd.strokeId;
              return (
                <button
                  key={bd.strokeId}
                  type="button"
                  onClick={() => setConfig((c) => ({ ...c, trackedBodyId: bd.strokeId }))}
                  className={`px-2 py-1 rounded-md text-[10.5px] font-bold border transition cursor-pointer ${
                    active
                      ? 'bg-[#1b2a4a] text-white border-[#1b2a4a] shadow-2xs'
                      : 'bg-white text-[#1b2a4a] border-[#c8d6e5] hover:border-[#234978]'
                  }`}
                >
                  {bd.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setConfig((c) => ({ ...c, trackedBodyId: 'system' }))}
              className={`px-2 py-1 rounded-md text-[10.5px] font-bold border transition cursor-pointer ${
                activeTrackedId === 'system'
                  ? 'bg-[#5b21b6] text-white border-[#5b21b6] shadow-2xs'
                  : 'bg-white text-[#5b21b6] border-[#d4c4eb] hover:border-[#5b21b6]'
              }`}
            >
              Σύστημα (Ε ολ.)
            </button>
          </div>
        </div>
      )}

      {/* Per-Body Mass Controls + 1-Click Equal Masses (m₁ = m₂) */}
      {hasBoundScene && dynamicBodies.length >= 1 && (() => {
        const getEffectiveMass = (bd: GravityBodyState) => {
          const ov = config.bodyMassOverrides?.[bd.strokeId];
          const val = ov !== undefined && Number.isFinite(ov) ? ov : bd.mass;
          return Math.round(val * 10) / 10;
        };
        const firstMass = getEffectiveMass(dynamicBodies[0]);
        const areAllEqual =
          dynamicBodies.length >= 2 &&
          dynamicBodies.every((bd) => Math.abs(getEffectiveMass(bd) - firstMass) < 0.05);

        const handleEqualizeMasses = () => {
          const target = Math.max(0.5, Math.min(10, Math.round(firstMass * 2) / 2 || 2));
          setConfig((c) => {
            const nextOverrides: Record<string, number> = { ...(c.bodyMassOverrides || {}) };
            for (const bd of dynamicBodies) {
              nextOverrides[bd.strokeId] = target;
            }
            return { ...c, bodyMassOverrides: nextOverrides };
          });
        };

        return (
          <div className="space-y-2 p-2.5 rounded-lg bg-white/60 border border-[#e3ddd2]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold text-[#1b2a4a] uppercase">
                ΜΑΖΕΣ ΣΩΜΑΤΩΝ
              </span>
              {dynamicBodies.length >= 2 && (
                <button
                  type="button"
                  onClick={handleEqualizeMasses}
                  title="Ορισμός ίσων μαζών για πλήρη μεταφορά ορμής σε ελαστική κρούση"
                  className={`px-2 py-0.5 rounded-[5px] text-[10px] font-bold border transition cursor-pointer ${
                    areAllEqual
                      ? 'bg-[#047857] text-white border-[#047857] shadow-2xs'
                      : 'bg-[#eef4fa] text-[#1b2a4a] border-[#bfd1e6] hover:bg-[#1b2a4a] hover:text-white hover:border-[#1b2a4a]'
                  }`}
                >
                  {areAllEqual ? '✓ m₁ = m₂' : 'm₁ = m₂'}
                </button>
              )}
            </div>
            <div className="space-y-1.5">
              {dynamicBodies.map((bd) => {
                const effM = getEffectiveMass(bd);
                return (
                  <div key={bd.strokeId} className="space-y-0.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-[#1b2a4a]">{bd.label}</span>
                      <span className="font-bold text-[#234978] tabular-nums">
                        {effM.toFixed(1)} kg
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={10}
                      step={0.5}
                      value={Math.max(0.5, Math.min(10, effM))}
                      onChange={(e) => {
                        const nextM = Number(e.target.value);
                        setConfig((c) => ({
                          ...c,
                          bodyMassOverrides: {
                            ...(c.bodyMassOverrides || {}),
                            [bd.strokeId]: nextM,
                          },
                        }));
                      }}
                      className="w-full accent-[#1b2a4a] cursor-pointer"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* Spring Stiffness (k or k₁, k₂ + k₁=k₂) & Initial Compression Δx₀ */}
      {hasBoundScene && (() => {
        const sceneSprings = [...getGravitySpringsForBodies(bodies)].sort((a, b) =>
          (a.label || '').localeCompare(b.label || '')
        );
        const showSpringCard =
          sceneSprings.length > 0 ||
          energy.elasticJ !== undefined ||
          (config.springK ?? 45) !== 45;
        if (!showSpringCard) return null;

        const getEffectiveK = (strokeId: string, fallbackK: number) =>
          Math.round(config.springKOverrides?.[strokeId] ?? config.springK ?? fallbackK);

        const hasAttachedSpring = sceneSprings.some((sp) => Boolean(sp.attachedBodyId));
        const twoBodyVertSpring = sceneSprings.find(
          (sp) => sp.attachedBodyAId && sp.attachedBodyId && Math.abs(sp.dirX) < 0.2
        );
        let liftOffThresholdM: number | null = null;
        if (twoBodyVertSpring) {
          const topBody = bodies.find((b) => b.strokeId === twoBodyVertSpring.attachedBodyId);
          const botBody = bodies.find((b) => b.strokeId === twoBodyVertSpring.attachedBodyAId);
          if (topBody && botBody) {
            const mTop = config.bodyMassOverrides?.[topBody.strokeId] ?? topBody.mass;
            const mBot = config.bodyMassOverrides?.[botBody.strokeId] ?? botBody.mass;
            const effK = getEffectiveK(twoBodyVertSpring.strokeId, twoBodyVertSpring.k);
            if (effK > 0) {
              liftOffThresholdM = ((2 * mTop + mBot) * config.gravity) / effK;
            }
          }
        }

        const isAllEqualK =
          sceneSprings.length >= 2 &&
          sceneSprings.every(
            (sp) =>
              getEffectiveK(sp.strokeId, sp.k) ===
              getEffectiveK(sceneSprings[0].strokeId, sceneSprings[0].k)
          );

        return (
          <div className="space-y-2 p-2.5 rounded-lg bg-white/55 border border-[#e3ddd2]">
            {sceneSprings.length >= 2 ? (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wide text-[#c2410c]">
                    ΣΤΑΘΕΡΕΣ ΕΛΑΤΗΡΙΩΝ
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const targetK = getEffectiveK(sceneSprings[0].strokeId, sceneSprings[0].k);
                      const nextOverrides: Record<string, number> = {
                        ...(config.springKOverrides || {}),
                      };
                      for (const sp of sceneSprings) {
                        nextOverrides[sp.strokeId] = targetK;
                      }
                      setConfig((c) => ({ ...c, springKOverrides: nextOverrides }));
                    }}
                    className={`px-2 py-0.5 rounded-[5px] text-[10px] font-bold transition cursor-pointer ${
                      isAllEqualK
                        ? 'bg-[#ea580c] text-white'
                        : 'bg-[#fdfbf7] border border-[#e3ddd2] text-[#c2410c] hover:bg-[#fff7ed]'
                    }`}
                  >
                    {isAllEqualK ? '✓ k₁ = k₂' : 'k₁ = k₂'}
                  </button>
                </div>
                <div className="space-y-1.5">
                  {sceneSprings.map((sp, idx) => {
                    const effK = getEffectiveK(sp.strokeId, sp.k);
                    const lbl = sp.label || `k${idx + 1}`;
                    return (
                      <div key={sp.strokeId} className="space-y-0.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-[#c2410c]">{lbl} · Ελατήριο</span>
                          <span className="font-bold text-[#1b2a4a] tabular-nums">{effK} N/m</span>
                        </div>
                        <input
                          type="range"
                          min={10}
                          max={200}
                          step={5}
                          value={Math.max(10, Math.min(200, effK))}
                          onChange={(e) => {
                            const nextK = Number(e.target.value);
                            setConfig((c) => ({
                              ...c,
                              springKOverrides: {
                                ...(c.springKOverrides || {}),
                                [sp.strokeId]: nextK,
                              },
                            }));
                          }}
                          className="w-full accent-[#c2410c] cursor-pointer"
                        />
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[#c2410c]">Σταθερά Ελατηρίου (k)</span>
                  <span className="font-bold text-[#1b2a4a] tabular-nums">
                    {Math.round(config.springK ?? 45)} N/m
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={200}
                  step={5}
                  value={Math.max(10, Math.min(200, Math.round(config.springK ?? 45)))}
                  onChange={(e) => setConfig((c) => ({ ...c, springK: Number(e.target.value) }))}
                  className="w-full accent-[#c2410c] cursor-pointer"
                />
              </div>
            )}

            {hasAttachedSpring && (
              <div className="pt-1.5 border-t border-[#e8e2d6] space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[#1b2a4a]">
                    {(config.springInitCompressionM ?? 0) > 0.01
                      ? 'Αρχική Συσπείρωση (Δx₀)'
                      : (config.springInitCompressionM ?? 0) < -0.01
                      ? 'Αρχική Επιμήκυνση (Δx₀)'
                      : 'Αρχική Θέση (Φυσικό Μήκος)'}
                  </span>
                  <span className="font-bold text-[#c2410c] tabular-nums">
                    {(config.springInitCompressionM ?? 0) > 0
                      ? `+${(config.springInitCompressionM ?? 0).toFixed(2)} m`
                      : `${(config.springInitCompressionM ?? 0).toFixed(2)} m`}
                  </span>
                </div>
                <input
                  type="range"
                  min={-1.0}
                  max={2.0}
                  step={0.05}
                  disabled={isRunning}
                  value={Math.max(-1.0, Math.min(2.0, config.springInitCompressionM ?? 0))}
                  onChange={(e) =>
                    setConfig((c) => ({
                      ...c,
                      springInitCompressionM: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-[#c2410c] cursor-pointer disabled:opacity-50"
                />
                <div className="flex items-center justify-between text-[9.5px] text-[#64748b]">
                  <span>Επιμήκυνση (−)</span>
                  <button
                    type="button"
                    disabled={isRunning}
                    onClick={() => setConfig((c) => ({ ...c, springInitCompressionM: 0 }))}
                    className="underline hover:text-[#1b2a4a] cursor-pointer disabled:opacity-50"
                  >
                    Φυσικό Μήκος (0)
                  </button>
                  <span>Συσπείρωση (+)</span>
                </div>
                {liftOffThresholdM !== null && (
                  <div className="text-[10px] text-[#64748b] flex items-center justify-between pt-0.5">
                    <span>Αποκόλληση κάτω σώματος:</span>
                    <span className="font-bold text-[#234978] tabular-nums">
                      Δx₀ &gt; {liftOffThresholdM.toFixed(2)} m
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {/* Live Energy Bars (K, U, Uελ, E) — fixed single-line widths & stable Uελ row so card height never jumps */}
      {config.showEnergy && (() => {
        const hasSceneSprings = getGravitySpringsForBodies(bodies).length > 0;
        const showElasticRow = hasSceneSprings || (energy.elasticJ || 0) > 0.01;
        return (
        <div className="space-y-1.5 p-2.5 rounded-lg bg-white/55 border border-[#e3ddd2]">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold">Μηχανική Ενέργεια</span>
            <span className="font-bold text-[#234978] tabular-nums whitespace-nowrap">E = {energy.totalJ.toFixed(1)} J</span>
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[10px]">
              <span className="w-[70px] shrink-0 whitespace-nowrap tabular-nums text-[#2563eb] font-bold">K = {energy.kineticJ.toFixed(1)}</span>
              <div className="flex-1 h-2 rounded bg-[#ece7dc] overflow-hidden">
                <div className="h-full bg-[#2563eb] transition-all duration-75" style={{ width: `${kPct}%` }} />
              </div>
            </div>
            {(() => {
              const uFlash = config.showApexLevel
                ? Math.max(0, Math.min(1, energy.uFlashIntensity ?? 0))
                : 0;
              const uPulse = uFlash > 0.02 ? Math.sin(uFlash * Math.PI) : 0;
              return (
                <div className="flex items-center gap-2 text-[10px]">
                  <span
                    className="w-[70px] shrink-0 whitespace-nowrap tabular-nums font-bold transition-colors duration-100"
                    style={{
                      color: uPulse > 0.15 ? '#047857' : '#059669',
                      textShadow: uPulse > 0.1 ? `0 0 ${Math.round(8 * uPulse)}px rgba(16,185,129,0.75)` : undefined,
                    }}
                  >
                    U = {energy.potentialJ.toFixed(1)}
                  </span>
                  <div
                    className="flex-1 h-2 rounded bg-[#ece7dc] overflow-hidden transition-shadow duration-100"
                    style={{
                      boxShadow:
                        uPulse > 0.05
                          ? `0 0 ${Math.round(10 * uPulse)}px rgba(16,185,129,${(0.75 * uPulse).toFixed(2)}), 0 0 0 1px rgba(16,185,129,${(0.55 * uPulse).toFixed(2)})`
                          : undefined,
                    }}
                  >
                    <div
                      className="h-full transition-all duration-75"
                      style={{
                        width: `${uPct}%`,
                        backgroundColor: uPulse > 0.15 ? '#10b981' : '#059669',
                      }}
                    />
                  </div>
                </div>
              );
            })()}
            {showElasticRow && (
              <div className="flex items-center gap-2 text-[10px]">
                <span className="w-[70px] shrink-0 whitespace-nowrap tabular-nums text-[#ea580c] font-bold">
                  Uελ = {(energy.elasticJ || 0).toFixed(1)}
                </span>
                <div className="flex-1 h-2 rounded bg-[#ece7dc] overflow-hidden">
                  <div
                    className="h-full bg-[#ea580c] transition-all duration-75"
                    style={{ width: `${uElPct}%` }}
                  />
                </div>
              </div>
            )}
          </div>
          <div className="flex items-center justify-between pt-1.5 border-t border-[#ece7dc]">
            <label className="flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(config.showApexLevel)}
                onChange={(e) => setConfig((c) => ({ ...c, showApexLevel: e.target.checked }))}
                className="accent-[#059669] rounded"
              />
              <span>Ανώτερο Επίπεδο</span>
            </label>
          </div>
        </div>
        );
      })()}

      {/* Transparent On-Canvas Graphs (x-t, y-t, K & U - t, u-t, ux-t, uy-t) */}
      <div className="space-y-1.5 p-2.5 rounded-lg bg-white/55 border border-[#e3ddd2]">
        <div className="text-[10px] font-bold text-[#64748b] uppercase">Διαγραμματα</div>
        <div className="grid grid-cols-3 gap-x-2 gap-y-1.5 text-[11px]">
          <label className="flex items-center gap-1 font-semibold cursor-pointer whitespace-nowrap">
            <input
              type="checkbox"
              checked={Boolean(config.graphs?.xt?.visible)}
              onChange={(e) =>
                setConfig((c) => ({
                  ...c,
                  graphs: {
                    ...c.graphs,
                    xt: { ...(c.graphs?.xt || { visible: false }), visible: e.target.checked },
                  },
                }))
              }
              className="accent-[#92400e] rounded"
            />
            <span className="text-[#92400e] italic font-serif font-bold">x - t</span>
          </label>
          <label className="flex items-center gap-1 font-semibold cursor-pointer whitespace-nowrap">
            <input
              type="checkbox"
              checked={Boolean(config.graphs?.yt?.visible)}
              onChange={(e) =>
                setConfig((c) => ({
                  ...c,
                  graphs: {
                    ...c.graphs,
                    yt: { ...(c.graphs?.yt || { visible: false }), visible: e.target.checked },
                  },
                }))
              }
              className="accent-[#0d9488] rounded"
            />
            <span className="text-[#0d9488] italic font-serif font-bold">y - t</span>
          </label>
          <label className="flex items-center gap-1 font-semibold cursor-pointer whitespace-nowrap">
            <input
              type="checkbox"
              checked={Boolean(config.graphs?.ku?.visible)}
              onChange={(e) =>
                setConfig((c) => ({
                  ...c,
                  graphs: {
                    ...c.graphs,
                    ku: { ...(c.graphs?.ku || { visible: false }), visible: e.target.checked },
                  },
                }))
              }
              className="accent-[#2563eb] rounded"
            />
            <span className="font-bold">
              <span className="text-[#2563eb]">K</span>,{' '}
              <span className="text-[#059669]">U</span>{' '}
              <span className="text-[#2c3e50] italic font-serif">- t</span>
            </span>
          </label>
          <label className="flex items-center gap-1 font-semibold cursor-pointer whitespace-nowrap">
            <input
              type="checkbox"
              checked={Boolean(config.graphs?.ut?.visible)}
              onChange={(e) =>
                setConfig((c) => ({
                  ...c,
                  graphs: {
                    ...c.graphs,
                    ut: { ...(c.graphs?.ut || { visible: false }), visible: e.target.checked },
                  },
                }))
              }
              className="accent-[#9333ea] rounded"
            />
            <span className="text-[#9333ea] italic font-serif font-bold">u - t</span>
          </label>
          <label className="flex items-center gap-1 font-semibold cursor-pointer whitespace-nowrap">
            <input
              type="checkbox"
              checked={Boolean(config.graphs?.uxt?.visible)}
              onChange={(e) =>
                setConfig((c) => ({
                  ...c,
                  graphs: {
                    ...c.graphs,
                    uxt: { ...(c.graphs?.uxt || { visible: false }), visible: e.target.checked },
                  },
                }))
              }
              className="accent-[#4f46e5] rounded"
            />
            <span className="text-[#4f46e5] italic font-serif font-bold">uₓ - t</span>
          </label>
          <label className="flex items-center gap-1 font-semibold cursor-pointer whitespace-nowrap">
            <input
              type="checkbox"
              checked={Boolean(config.graphs?.uyt?.visible)}
              onChange={(e) =>
                setConfig((c) => ({
                  ...c,
                  graphs: {
                    ...c.graphs,
                    uyt: { ...(c.graphs?.uyt || { visible: false }), visible: e.target.checked },
                  },
                }))
              }
              className="accent-[#db2777] rounded"
            />
            <span className="text-[#db2777] italic font-serif font-bold">uᵧ - t</span>
          </label>
        </div>
        <div className="pt-1.5 mt-1 border-t border-[#ece7dc] flex items-center justify-between gap-2">
          <span className="text-[10px] font-semibold text-[#64748b] whitespace-nowrap">
            Αρχή (0,0)
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setConfig((c) => ({ ...c, graphOriginMode: 'bottom-left' }))}
              title="Το (0,0) είναι στο αριστερότερο και κατώτερο σημείο της τροχιάς (x ≥ 0, y = ύψος ≥ 0)"
              className={`px-2 py-0.5 text-[10px] font-semibold rounded-md transition-colors cursor-pointer ${
                (config.graphOriginMode ?? 'bottom-left') === 'bottom-left'
                  ? 'bg-[#1b2a4a] text-white'
                  : 'bg-[#f4f1ea] text-[#475569] hover:bg-[#e8e3d9]'
              }`}
            >
              Έδαφος
            </button>
            <button
              type="button"
              onClick={() => setConfig((c) => ({ ...c, graphOriginMode: 'start' }))}
              title="Το (0,0) είναι η αρχική θέση του σώματος (μετατόπιση Δx, Δy)"
              className={`px-2 py-0.5 text-[10px] font-semibold rounded-md transition-colors cursor-pointer ${
                config.graphOriginMode === 'start'
                  ? 'bg-[#1b2a4a] text-white'
                  : 'bg-[#f4f1ea] text-[#475569] hover:bg-[#e8e3d9]'
              }`}
            >
              Εκκίνηση
            </button>
          </div>
        </div>
      </div>

      {/* Vector Overlay Checkboxes (all unchecked by default; Forces <-> Net Force mutually exclusive!) + Trail */}
      <div className="space-y-1.5 p-2.5 rounded-lg bg-white/55 border border-[#e3ddd2]">
        <div className="text-[10px] font-bold text-[#64748b] uppercase">Διανύσματα</div>
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <label className="flex items-center gap-1 font-semibold cursor-pointer whitespace-nowrap">
            <input
              type="checkbox"
              checked={config.showVelocity}
              onChange={(e) =>
                setConfig((c) => ({ ...c, showVelocity: e.target.checked }))
              }
              className="accent-[#2563eb] rounded"
            />
            <span>Ταχύτητα</span>
          </label>
          <label className="flex items-center gap-1 font-semibold cursor-pointer whitespace-nowrap">
            <input
              type="checkbox"
              checked={config.showForces}
              onChange={(e) =>
                setConfig((c) => ({
                  ...c,
                  showForces: e.target.checked,
                  showNetForce: e.target.checked ? false : c.showNetForce,
                }))
              }
              className="accent-[#234978] rounded"
            />
            <span>Δυνάμεις</span>
          </label>
          <label className="flex items-center gap-1 font-semibold cursor-pointer whitespace-nowrap">
            <input
              type="checkbox"
              checked={config.showNetForce}
              onChange={(e) =>
                setConfig((c) => ({
                  ...c,
                  showNetForce: e.target.checked,
                  showForces: e.target.checked ? false : c.showForces,
                }))
              }
              className="accent-[#7c3aed] rounded"
            />
            <span>ΣF</span>
          </label>
        </div>
        <div className="pt-1.5 border-t border-[#ece7dc]">
          <button
            type="button"
            onClick={() => setConfig((c) => ({ ...c, showTrail: !c.showTrail }))}
            className={`w-full py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
              config.showTrail
                ? 'bg-[#d6cbb8] text-[#2c251d] border border-[#bfb097]'
                : 'bg-[#efebe3] text-[#64748b]'
            }`}
          >
            Ίχνος Τροχιάς
          </button>
        </div>
      </div>

      {/* 1-Click Dynamic <-> Pinned Body List */}
      {bodies.length > 0 && (
        <div className="space-y-1 p-2 rounded-lg bg-[#f5f1e8] border border-[#e3ddd2]">
          <div className="text-[10px] font-bold text-[#64748b] uppercase">
            Σώματα Σκηνής (κλικ για Κινούμενο ↔ Καρφιτσωμένο)
          </div>
          <div className="max-h-28 overflow-y-auto space-y-1">
            {bodies.map((bd) => (
              <button
                key={bd.strokeId}
                type="button"
                onClick={() => onToggleBodyPin(bd.strokeId)}
                className="w-full flex items-center justify-between px-2 py-1 rounded-md bg-white/75 hover:bg-[#ebe4d7] border border-[#e3ddd2] text-[11px] cursor-pointer transition"
              >
                <span className="flex items-center gap-1.5 font-semibold">
                  <span
                    className="w-2.5 h-2.5 rounded-full inline-block"
                    style={{ backgroundColor: bd.color }}
                  />
                  <span>{bd.label}</span>
                  {bd.tether && <span className="text-[9px] text-[#64748b]">(Νήμα)</span>}
                  {bd.v0ArrowStrokeId && <span className="text-[9px] text-[#2563eb]">(v₀)</span>}
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                    bd.pinned
                      ? 'bg-[#e5ded1] text-[#5c5346]'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {bd.pinned ? '📌 Δάπεδο' : '🟢 Κινούμενο'}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
