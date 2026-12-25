import React from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  GripVertical,
  Zap,
  Clock,
  X,
} from 'lucide-react';
import type { NotePage, SavedGravityPreset } from '../../types/note';
import type { GravityBodyState, GravityGraphKey, GravityLabConfig } from '../modules/gravity/types';
import { getGravitySpringsForBodies } from '../modules/gravity/gravitySpringBumpers';
import {
  getUnifiedMiniSimEntries,
  type UnifiedMiniSimEntry,
} from './unifiedMiniSimEntries';
import { SimStepPlaybackCard } from './SimStepPlaybackCard';

export interface UniversalMiniSimPlayerBarProps {
  page: NotePage;
  isLivePdfMode: boolean;
  isAdminViewerMode?: boolean;
  ctx: Record<string, any>;
}

const QUICK_GRAPH_CHIPS: Array<{ key: GravityGraphKey; label: string }> = [
  { key: 'xt', label: 'x-t' },
  { key: 'yt', label: 'y-t' },
  { key: 'ut', label: 'u-t' },
  { key: 'ku', label: 'K,U-t' },
];

export const UniversalMiniSimPlayerBar: React.FC<UniversalMiniSimPlayerBarProps> = ({
  page,
  isLivePdfMode,
  isAdminViewerMode = false,
  ctx,
}) => {
  const entries = React.useMemo(() => getUnifiedMiniSimEntries(page), [page]);
  const [activeIdx, setActiveIdx] = React.useState(0);
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const [miniStepSec, setMiniStepSec] = React.useState(0.05);
  const [, setMiniStepTick] = React.useState(0);
  const [dragOffset, setDragOffset] = React.useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragStateRef = React.useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  // Reset index when switching pages or when entries shrink
  React.useEffect(() => {
    setActiveIdx(0);
    setSettingsOpen(false);
  }, [page.id]);

  const safeIdx = entries.length > 0 ? Math.min(activeIdx, entries.length - 1) : 0;
  const activeEntry: UnifiedMiniSimEntry | undefined = entries[safeIdx];

  if (!activeEntry) return null;

  const handleDragPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: dragOffset.x,
      origY: dragOffset.y,
    };
  };

  const handleDragPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - st.startClientX;
    const dy = e.clientY - st.startClientY;
    const maxX = Math.max(120, Math.round(window.innerWidth * 0.44));
    const minY = isLivePdfMode ? -8 : -54;
    const maxY = Math.max(200, window.innerHeight - 210);
    setDragOffset({
      x: Math.max(-maxX, Math.min(maxX, st.origX + dx)),
      y: Math.max(minY, Math.min(maxY, st.origY + dy)),
    });
  };

  const handleDragPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    e.stopPropagation();
    dragStateRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const selectEntryAt = (nextIdx: number) => {
    if (entries.length === 0) return;
    const wrapped = ((nextIdx % entries.length) + entries.length) % entries.length;
    const nextEntry = entries[wrapped];
    setActiveIdx(wrapped);
    if (!nextEntry) return;
    if (nextEntry.category === 'gravity' && nextEntry.gravityPreset) {
      ctx.loadSavedGravityPreset?.(false, nextEntry.gravityPreset);
    } else if (nextEntry.category === 'circuits' && nextEntry.simId) {
      ctx.updateActivePage?.((p: NotePage) => ({ ...p, activeCircuitSimId: nextEntry.simId }), false);
      ctx.wakeSimCanvas?.();
    } else if (nextEntry.category === 'springs' && nextEntry.simId) {
      ctx.updateActivePage?.((p: NotePage) => ({ ...p, activeSpringSimId: nextEntry.simId }), false);
      ctx.wakeSimCanvas?.();
    } else if (nextEntry.category === 'forces' && nextEntry.simId) {
      ctx.updateActivePage?.((p: NotePage) => ({ ...p, activeForceSimId: nextEntry.simId }), false);
      ctx.wakeSimCanvas?.();
    } else if (nextEntry.category === 'heat' && nextEntry.simId) {
      ctx.updateActivePage?.((p: NotePage) => ({ ...p, activeHeatSimId: nextEntry.simId }), false);
      ctx.wakeSimCanvas?.();
    } else if (nextEntry.category === 'atoms' && nextEntry.simId) {
      ctx.updateActivePage?.((p: NotePage) => ({ ...p, activeAtomSimId: nextEntry.simId }), false);
      ctx.wakeSimCanvas?.();
    }
  };

  const openFullSimForActive = () => {
    setSettingsOpen(false);
    const catMap: Record<UnifiedMiniSimEntry['category'], string> = {
      gravity: 'gravity',
      circuits: 'circuits',
      springs: 'springs',
      forces: 'forces',
      heat: 'heat',
      atoms: 'atoms',
    };
    ctx.setSimActiveCategory?.(catMap[activeEntry.category]);
    ctx.setShowSimulationPanel?.(true);
  };

  // --- Category-specific live state & handlers ---
  const gravityConfig: GravityLabConfig = ctx.gravityConfig;
  const setGravityConfig: React.Dispatch<React.SetStateAction<GravityLabConfig>> = ctx.setGravityConfig;
  const gravityBodies: GravityBodyState[] = ctx.gravityBodiesUi || [];
  const gravityHasBound = (ctx.gravityBoundCount || 0) > 0;
  const activeGravityPreset: SavedGravityPreset | undefined = activeEntry.gravityPreset;

  const activeCircuit =
    activeEntry.category === 'circuits'
      ? (page.circuitSims || []).find((c) => c.id === activeEntry.simId) || (page.circuitSims || [])[0]
      : undefined;
  const activeSpring =
    activeEntry.category === 'springs'
      ? (page.springSims || []).find((s) => s.id === activeEntry.simId) || (page.springSims || [])[0]
      : undefined;
  const activeForce =
    activeEntry.category === 'forces'
      ? (page.forceSims || []).find((f) => f.id === activeEntry.simId) || (page.forceSims || [])[0]
      : undefined;
  const activeHeat =
    activeEntry.category === 'heat'
      ? (page.heatSims || []).find((h) => h.id === activeEntry.simId) || (page.heatSims || [])[0]
      : undefined;
  const activeAtom =
    activeEntry.category === 'atoms'
      ? (page.atomSims || []).find((a) => a.id === activeEntry.simId) || (page.atomSims || [])[0]
      : undefined;

  // Determine running state for active entry
  let isRunning = false;
  if (activeEntry.category === 'gravity') {
    isRunning = Boolean(ctx.isGravityRunning);
  } else if (activeEntry.category === 'circuits') {
    isRunning = Boolean(ctx.isSimulating) && activeCircuit?.switchClosed !== false;
  } else if (activeEntry.category === 'springs') {
    isRunning = Boolean(ctx.isSpringSimulating) && !Boolean(ctx.isSpringPaused);
  } else if (activeEntry.category === 'forces') {
    isRunning =
      activeForce?.mode === 'pendulum'
        ? activeForce.isPaused === false
        : Boolean(ctx.forceSimAnim?.simId === activeForce?.id && ctx.forceSimAnim?.playing);
  } else if (activeEntry.category === 'heat') {
    isRunning = Boolean(activeHeat?.isRunning);
  } else if (activeEntry.category === 'atoms') {
    isRunning = Boolean(ctx.atomReactionAnim?.simId === activeAtom?.id && ctx.atomReactionAnim?.playing);
  }

  const handlePlayPause = () => {
    if (activeEntry.category === 'gravity') {
      if (!gravityHasBound) {
        ctx.loadSavedGravityPreset?.(true, activeGravityPreset);
        return;
      }
      ctx.setIsGravityRunning?.((r: boolean) => !r);
      return;
    }
    if (activeEntry.category === 'circuits') {
      if (activeCircuit && activeCircuit.switchClosed === false && !isRunning) {
        ctx.updateActivePage?.(
          (p: NotePage) => ({
            ...p,
            activeCircuitSimId: activeCircuit.id,
            circuitSims: (p.circuitSims || []).map((c) =>
              c.id === activeCircuit.id ? { ...c, switchClosed: true } : c
            ),
          }),
          false
        );
        ctx.setIsSimulating?.(true);
      } else {
        ctx.setIsSimulating?.((v: boolean) => !v);
      }
      ctx.wakeSimCanvas?.();
      return;
    }
    if (activeEntry.category === 'springs') {
      if (activeSpring) {
        ctx.updateActivePage?.((p: NotePage) => ({ ...p, activeSpringSimId: activeSpring.id }), false);
      }
      if (!ctx.isSpringSimulating) {
        ctx.setIsSpringSimulating?.(true);
        ctx.setIsSpringPaused?.(false);
      } else {
        ctx.setIsSpringPaused?.((p: boolean) => !p);
      }
      ctx.wakeSimCanvas?.();
      return;
    }
    if (activeEntry.category === 'forces' && activeForce) {
      ctx.updateActivePage?.((p: NotePage) => ({ ...p, activeForceSimId: activeForce.id }), false);
      if (activeForce.mode === 'pendulum') {
        ctx.handleForceSimAction?.(activeForce, 'toggle-pause');
      } else if (activeForce.mode === 'analysis') {
        const curStep = activeForce.step || 0;
        ctx.handleForceSimAction?.(activeForce, curStep === 0 ? 'start-analysis' : 'next-step');
      } else if (activeForce.mode === 'synthesis') {
        const curStep = activeForce.step || 0;
        ctx.handleForceSimAction?.(activeForce, curStep === 0 ? 'start-synthesis' : 'next-step');
      } else if (activeForce.mode === 'incline') {
        const curStep = activeForce.step || 0;
        ctx.handleForceSimAction?.(activeForce, curStep === 0 ? 'start-incline-an' : 'next-step');
      } else {
        ctx.handleForceSimAction?.(activeForce, 'next-step');
      }
      ctx.wakeSimCanvas?.();
      return;
    }
    if (activeEntry.category === 'heat' && activeHeat) {
      const willRun = !activeHeat.isRunning;
      if (willRun) {
        if (!ctx.showHeatStopwatch) {
          ctx.toggleHeatStopwatch?.(true);
        }
        ctx.heatSim?.startHeatingAndSim?.();
        ctx.setHeatStopwatchRunning?.(true);
      } else {
        ctx.heatSim?.pauseHeatingAndSim?.();
        ctx.setHeatStopwatchRunning?.(false);
      }
      ctx.wakeSimCanvas?.();
      return;
    }
    if (activeEntry.category === 'atoms' && activeAtom) {
      ctx.updateActivePage?.((p: NotePage) => ({ ...p, activeAtomSimId: activeAtom.id }), false);
      ctx.handleAtomSimAction?.(activeAtom, 'toggle-rotation');
      ctx.wakeSimCanvas?.();
    }
  };

  const handleReset = () => {
    if (activeEntry.category === 'gravity') {
      if (!gravityHasBound) {
        ctx.loadSavedGravityPreset?.(false, activeGravityPreset);
        return;
      }
      ctx.resetGravityScene?.();
      return;
    }
    if (activeEntry.category === 'springs') {
      ctx.setIsSpringSimulating?.(false);
      ctx.setIsSpringPaused?.(false);
      if (ctx.springSimElapsedRef) ctx.springSimElapsedRef.current = 0;
      ctx.wakeSimCanvas?.();
      return;
    }
    if (activeEntry.category === 'forces' && activeForce) {
      ctx.handleForceSimAction?.(activeForce, 'reset');
      ctx.wakeSimCanvas?.();
      return;
    }
    if (activeEntry.category === 'heat' && activeHeat) {
      ctx.heatSim?.resetSim?.();
      ctx.setHeatStopwatchRunning?.(false);
      ctx.setHeatStopwatchElapsedMs?.(0);
      if (ctx.heatStopwatchLiveMsRef) ctx.heatStopwatchLiveMsRef.current = 0;
      ctx.wakeSimCanvas?.();
      return;
    }
    if (activeEntry.category === 'atoms' && activeAtom) {
      ctx.handleAtomSimAction?.(activeAtom, 'reset-bonds');
      ctx.wakeSimCanvas?.();
    }
  };

  // Gravity-specific helpers
  const dynamicBodies = gravityBodies.filter((b) => !b.pinned);
  const sceneSprings = [...getGravitySpringsForBodies(gravityBodies)].sort((a, b) =>
    (a.label || '').localeCompare(b.label || '')
  );
  const hasAttachedSpring = sceneSprings.some((sp) => Boolean(sp.attachedBodyId));
  const anyGravityGraphVisible = Boolean(
    gravityConfig?.graphs?.xt?.visible ||
    gravityConfig?.graphs?.yt?.visible ||
    gravityConfig?.graphs?.ut?.visible ||
    gravityConfig?.graphs?.uxt?.visible ||
    gravityConfig?.graphs?.uyt?.visible ||
    gravityConfig?.graphs?.ku?.visible
  );
  const getEffectiveMass = (bd: GravityBodyState) =>
    gravityConfig?.bodyMassOverrides?.[bd.strokeId] ?? bd.mass;
  const getEffectiveK = (strokeId: string, fallbackK: number) =>
    Math.round(gravityConfig?.springKOverrides?.[strokeId] ?? gravityConfig?.springK ?? fallbackK);

  const twoBodyVertSpring = sceneSprings.find(
    (sp) => sp.attachedBodyAId && sp.attachedBodyId && Math.abs(sp.dirX) < 0.2
  );
  let liftOffThresholdM: number | null = null;
  if (twoBodyVertSpring && gravityConfig) {
    const topBody = gravityBodies.find((b) => b.strokeId === twoBodyVertSpring.attachedBodyId);
    const botBody = gravityBodies.find((b) => b.strokeId === twoBodyVertSpring.attachedBodyAId);
    if (topBody && botBody) {
      const effK = getEffectiveK(twoBodyVertSpring.strokeId, twoBodyVertSpring.k);
      if (effK > 0) {
        liftOffThresholdM =
          ((2 * getEffectiveMass(topBody) + getEffectiveMass(botBody)) * gravityConfig.gravity) / effK;
      }
    }
  }

  const handleToggleGravityForces = () => {
    if (!gravityHasBound) {
      ctx.loadSavedGravityPreset?.(false, activeGravityPreset);
    }
    setGravityConfig((c) => {
      const next = !c.showForces;
      return { ...c, showForces: next, showNetForce: next ? false : c.showNetForce };
    });
  };

  const handleToggleGravityAllGraphs = (checked: boolean) => {
    if (!gravityHasBound) {
      ctx.loadSavedGravityPreset?.(false, activeGravityPreset);
    }
    setGravityConfig((c) => {
      const nextGraphs = { ...c.graphs };
      const targetKeys: GravityGraphKey[] =
        activeGravityPreset?.visibleGraphKeys && activeGravityPreset.visibleGraphKeys.length > 0
          ? activeGravityPreset.visibleGraphKeys
          : ['ku', 'ut'];
      if (checked) {
        for (const k of targetKeys) {
          nextGraphs[k] = { ...(nextGraphs[k] || { visible: false }), visible: true };
        }
      } else {
        (['xt', 'yt', 'ut', 'uxt', 'uyt', 'ku'] as GravityGraphKey[]).forEach((k) => {
          nextGraphs[k] = { ...(nextGraphs[k] || { visible: false }), visible: false };
        });
      }
      return { ...c, graphs: nextGraphs };
    });
  };

  const toggleSingleGravityGraph = (key: GravityGraphKey) => {
    if (!gravityHasBound) {
      ctx.loadSavedGravityPreset?.(false, activeGravityPreset);
    }
    setGravityConfig((c) => ({
      ...c,
      graphs: {
        ...c.graphs,
        [key]: {
          ...(c.graphs[key] || { visible: false }),
          visible: !c.graphs[key]?.visible,
        },
      },
    }));
  };

  const supportsStepPlayback =
    (activeEntry.category === 'gravity' && Boolean(ctx.stepGravityByDelta)) ||
    (activeEntry.category === 'springs' && Boolean(activeSpring)) ||
    (activeEntry.category === 'forces' && activeForce?.mode === 'pendulum');

  const stepElapsedSec =
    activeEntry.category === 'gravity'
      ? Number(ctx.gravityStepMeta?.elapsedSec ?? 0)
      : activeEntry.category === 'springs'
      ? Number(ctx.springSimElapsedRef?.current ?? 0)
      : activeEntry.category === 'forces' && activeForce?.mode === 'pendulum'
      ? Number(ctx.pendulumPhysRef?.current?.[activeForce.id]?.elapsedSec ?? 0)
      : 0;

  const canStepBack =
    activeEntry.category === 'gravity'
      ? Boolean(ctx.gravityStepMeta?.canStepBack)
      : activeEntry.category === 'springs'
      ? stepElapsedSec > 0.0005
      : activeEntry.category === 'forces' && activeForce?.mode === 'pendulum'
      ? true
      : false;

  const handleStepByDelta = (direction: -1 | 1) => {
    if (activeEntry.category === 'gravity') {
      if (!gravityHasBound) {
        ctx.loadSavedGravityPreset?.(false, activeGravityPreset);
      }
      ctx.stepGravityByDelta?.(direction, miniStepSec);
      setMiniStepTick((t) => t + 1);
      return;
    }
    if (activeEntry.category === 'springs' && activeSpring) {
      ctx.updateActivePage?.((p: NotePage) => ({ ...p, activeSpringSimId: activeSpring.id }), false);
      if (!ctx.isSpringSimulating) {
        ctx.setIsSpringSimulating?.(true);
        ctx.setIsSpringPaused?.(true);
      }
      if (ctx.springSimElapsedRef) {
        const nextT = Math.max(
          0,
          Math.round((ctx.springSimElapsedRef.current + direction * miniStepSec) * 1000) / 1000
        );
        ctx.springSimElapsedRef.current = nextT;
      }
      if (ctx.springSimLastFrameTimeRef) {
        ctx.springSimLastFrameTimeRef.current = null;
      }
      ctx.wakeSimCanvas?.();
      ctx.renderStaticSceneRef?.current?.();
      setMiniStepTick((t) => t + 1);
      return;
    }
    if (activeEntry.category === 'forces' && activeForce?.mode === 'pendulum' && ctx.pendulumPhysRef) {
      const L = activeForce.rodLengthPx || 230;
      const L_m = Math.max(0.2, L / 230);
      const G = 9.81;
      let pState = ctx.pendulumPhysRef.current[activeForce.id];
      if (!pState) {
        pState = {
          ang: activeForce.pendulumAngleRad ?? Math.PI / 4,
          av: activeForce.pendulumAngVel ?? 0,
          lastTime: performance.now(),
          trajectory: [],
          elapsedSec: 0,
        };
        ctx.pendulumPhysRef.current[activeForce.id] = pState;
      }
      const subSteps = Math.max(12, Math.round(miniStepSec * 400));
      const subDt = miniStepSec / subSteps;
      if (direction === 1) {
        for (let k = 0; k < subSteps; k++) {
          const aa = (-G / L_m) * Math.sin(pState.ang);
          pState.av += aa * subDt;
          pState.ang += pState.av * subDt;
        }
        pState.elapsedSec = Math.round(((pState.elapsedSec || 0) + miniStepSec) * 1000) / 1000;
      } else {
        for (let k = 0; k < subSteps; k++) {
          pState.ang -= pState.av * subDt;
          const aa = (-G / L_m) * Math.sin(pState.ang);
          pState.av -= aa * subDt;
        }
        pState.elapsedSec = Math.max(
          0,
          Math.round(((pState.elapsedSec || 0) - miniStepSec) * 1000) / 1000
        );
      }
      pState.lastTime = performance.now();
      ctx.wakeSimCanvas?.();
      setMiniStepTick((t) => t + 1);
    }
  };

  const handleToggleSettings = () => {
    if (!settingsOpen && activeEntry.category === 'gravity' && !gravityHasBound) {
      ctx.loadSavedGravityPreset?.(false, activeGravityPreset);
    }
    setSettingsOpen((v) => !v);
  };

  const playLabel =
    activeEntry.category === 'circuits'
      ? isRunning
        ? 'Παύση'
        : 'Ροή'
      : activeEntry.category === 'heat'
      ? isRunning
        ? 'Παύση'
        : 'Εκκίνηση'
      : activeEntry.category === 'forces' &&
        activeForce &&
        activeForce.mode !== 'pendulum' &&
        (activeForce.step || 0) > 0
      ? 'Επόμενο Βήμα'
      : isRunning
      ? 'Παύση'
      : 'Έναρξη';

  return (
    <div
      data-ui-panel="true"
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      style={{
        top: isLivePdfMode ? 58 : isAdminViewerMode ? 194 : 158,
        transform: `translate3d(calc(-50% + ${dragOffset.x}px), ${dragOffset.y}px, 0)`,
      }}
      className="fixed left-1/2 z-[100010] flex flex-col items-center gap-2 select-none print:hidden"
    >
      {/* Unified Draggable Liquid Glass Mini Simulation Player Bar */}
      <div className="ipados-liquid-glass rounded-xl pl-1.5 pr-2 py-1.5 flex items-center gap-1.5 bg-[#fdfbf7]/74 backdrop-blur-2xl backdrop-saturate-180 border border-white/85 ring-1 ring-[#1b2a4a]/14 shadow-[0_12px_32px_-8px_rgba(27,42,74,0.24),inset_0_1px_0_rgba(255,255,255,0.95)]">
        {/* Drag Handle */}
        <div
          onPointerDown={handleDragPointerDown}
          onPointerMove={handleDragPointerMove}
          onPointerUp={handleDragPointerUp}
          onPointerCancel={handleDragPointerUp}
          title="Σύρε για μετακίνηση"
          style={{ touchAction: 'none' }}
          className="h-8 w-5 rounded-md flex items-center justify-center text-[#94a3b8] hover:text-[#475569] hover:bg-black/5 cursor-grab active:cursor-grabbing transition"
        >
          <GripVertical className="w-3.5 h-3.5" />
        </div>

        {/* Multi-Simulation Switcher ‹ 1/2 › (ONLY visible when 2+ simulations exist on this page!) */}
        {entries.length >= 2 && (
          <div className="h-8 px-1 rounded-lg bg-[#f3efe6]/90 border border-[#e3ddd2] flex items-center gap-0.5 text-[11px] font-bold text-[#1b2a4a]">
            <button
              type="button"
              onClick={() => selectEntryAt(safeIdx - 1)}
              className="w-5 h-6 rounded hover:bg-white/80 flex items-center justify-center cursor-pointer"
              title="Προηγούμενη προσομοίωση"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="px-1 whitespace-nowrap max-w-[105px] truncate" title={activeEntry.label}>
              {activeEntry.label}
            </span>
            <span className="text-[10px] text-[#64748b] tabular-nums pr-0.5">
              {safeIdx + 1}/{entries.length}
            </span>
            <button
              type="button"
              onClick={() => selectEntryAt(safeIdx + 1)}
              className="w-5 h-6 rounded hover:bg-white/80 flex items-center justify-center cursor-pointer"
              title="Επόμενη προσομοίωση"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Primary Play / Pause */}
        <button
          type="button"
          onClick={handlePlayPause}
          className={`h-8 px-3 rounded-lg text-xs font-bold text-white flex items-center gap-1.5 transition cursor-pointer shadow-xs ${
            isRunning
              ? 'bg-[#ea580c] hover:bg-[#c2410c]'
              : 'bg-[#1b2a4a] hover:bg-[#234978]'
          }`}
        >
          {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span>{playLabel}</span>
        </button>

        {/* Secondary Action (Reset for physics/heat/atoms, Switch ON/OFF for circuits) */}
        {activeEntry.category === 'circuits' && activeCircuit ? (
          <button
            type="button"
            onClick={() => {
              const nextClosed = activeCircuit.switchClosed === false;
              ctx.updateActivePage?.(
                (p: NotePage) => ({
                  ...p,
                  activeCircuitSimId: activeCircuit.id,
                  circuitSims: (p.circuitSims || []).map((c) =>
                    c.id === activeCircuit.id ? { ...c, switchClosed: nextClosed } : c
                  ),
                }),
                false
              );
              if (nextClosed && !ctx.isSimulating) ctx.setIsSimulating?.(true);
              ctx.wakeSimCanvas?.();
            }}
            className={`h-8 px-2.5 rounded-lg text-xs font-bold flex items-center gap-1 transition cursor-pointer ${
              activeCircuit.switchClosed !== false
                ? 'bg-[#ecfdf5] border border-[#a7f3d0] text-[#047857]'
                : 'bg-white/80 hover:bg-white border border-[#dfd8cb] text-[#475569]'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>{activeCircuit.switchClosed !== false ? 'Κλειστός' : 'Ανοιχτός'}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handleReset}
            title="Επαναφορά"
            className="w-8 h-8 rounded-lg bg-white/80 hover:bg-white border border-[#dfd8cb] text-[#1b2a4a] flex items-center justify-center transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        )}

        {/* Compact Step-by-Step ◀ / ▶ buttons right on the bar when paused (Gravity, SHM Springs, Pendulum) */}
        {supportsStepPlayback && !isRunning && (
          <div className="h-8 px-1 rounded-lg bg-[#f3efe6]/90 border border-[#dfd8cb] flex items-center gap-0.5">
            <button
              type="button"
              disabled={!canStepBack}
              onClick={() => handleStepByDelta(-1)}
              title={`Προηγούμενο βήμα (−${miniStepSec.toFixed(2).replace('.', ',')} s)`}
              className={`w-6 h-6 rounded-md flex items-center justify-center transition ${
                canStepBack
                  ? 'bg-white/85 hover:bg-[#e5ded1] text-[#1b2a4a] cursor-pointer'
                  : 'text-[#94a3b8] opacity-50 cursor-not-allowed'
              }`}
            >
              <svg className="w-2.5 h-2.5 fill-current" viewBox="0 0 12 12" aria-hidden="true">
                <path d="M9.5 1.75L2.5 6l7 4.25V1.75z" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => handleStepByDelta(1)}
              title={`Επόμενο βήμα (+${miniStepSec.toFixed(2).replace('.', ',')} s)`}
              className="w-6 h-6 rounded-md bg-white/85 hover:bg-[#e5ded1] text-[#1b2a4a] flex items-center justify-center transition cursor-pointer"
            >
              <svg className="w-2.5 h-2.5 fill-current" viewBox="0 0 12 12" aria-hidden="true">
                <path d="M2.5 1.75L9.5 6l-7 4.25V1.75z" />
              </svg>
            </button>
          </div>
        )}

        {/* Quick 3rd Toggle (Gravity: Δυνάμεις | Heat: Χρονόμετρο) */}
        {activeEntry.category === 'gravity' && (
          <button
            type="button"
            onClick={handleToggleGravityForces}
            className={`h-8 px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition cursor-pointer ${
              gravityConfig?.showForces
                ? 'bg-[#eff6ff] border border-[#93c5fd] text-[#1d4ed8] font-bold'
                : 'bg-white/80 hover:bg-white border border-[#dfd8cb] text-[#1b2a4a]'
            }`}
          >
            <span>Δυνάμεις</span>
          </button>
        )}
        {activeEntry.category === 'heat' && (
          <button
            type="button"
            onClick={() => ctx.toggleHeatStopwatch?.()}
            title="Εμφάνιση / Απόκρυψη Χρονομέτρου"
            className={`h-8 px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition cursor-pointer ${
              ctx.showHeatStopwatch
                ? 'bg-[#eff6ff] border border-[#93c5fd] text-[#1d4ed8] font-bold'
                : 'bg-white/80 hover:bg-white border border-[#dfd8cb] text-[#1b2a4a]'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Χρονόμετρο</span>
          </button>
        )}

        {/* Settings Popover Trigger (opens downward) */}
        <button
          type="button"
          onClick={handleToggleSettings}
          className={`h-8 px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition cursor-pointer ${
            settingsOpen
              ? 'bg-[#1b2a4a] text-white border border-[#1b2a4a]'
              : 'bg-white/80 hover:bg-white border border-[#dfd8cb] text-[#475569] hover:text-[#1b2a4a]'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>Ρυθμίσεις</span>
          {settingsOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </button>
      </div>

      {/* Essential-Only Downward Settings Popover (True Warm Liquid Glass) */}
      {settingsOpen && (
        <div className="ipados-liquid-glass w-[300px] max-w-[92vw] rounded-xl p-3 space-y-2.5 text-[#1b2a4a] bg-[#fdfbf7]/72 backdrop-blur-2xl backdrop-saturate-180 border border-white/85 ring-1 ring-[#1b2a4a]/12 shadow-[0_16px_38px_-10px_rgba(27,42,74,0.22),inset_0_1px_0_rgba(255,255,255,0.95)]">
          <div className="flex items-center justify-between gap-2 border-b border-[#1b2a4a]/10 pb-1.5">
            <span className="text-[11px] font-bold text-[#1b2a4a] truncate">
              {activeEntry.label}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              {!isLivePdfMode && (
                <button
                  type="button"
                  onClick={openFullSimForActive}
                  className="flex items-center gap-1 text-[10.5px] font-semibold text-[#234978] hover:text-[#1b2a4a] cursor-pointer"
                >
                  <span>Πλήρες Sim</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                title="Κλείσιμο ρυθμίσεων"
                className="w-6 h-6 rounded-md bg-white/60 hover:bg-white/95 border border-white/80 text-[#475569] hover:text-[#1b2a4a] flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Step-by-Step Playback Slider Card when paused (Gravity, SHM Springs, Pendulum) */}
          {supportsStepPlayback && !isRunning && (
            <SimStepPlaybackCard
              stepSec={miniStepSec}
              onStepSecChange={setMiniStepSec}
              onStepBack={() => handleStepByDelta(-1)}
              onStepForward={() => handleStepByDelta(1)}
              canStepBack={canStepBack}
              elapsedSec={stepElapsedSec}
            />
          )}

          {/* 1. GRAVITY / MECHANICS ESSENTIAL CONTROLS */}
          {activeEntry.category === 'gravity' && gravityConfig && (
            <>
              {dynamicBodies.length > 0 && (
                <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px]">
                  {dynamicBodies.slice(0, 4).map((bd, idx) => {
                    const effM = getEffectiveMass(bd);
                    const shortLabel =
                      dynamicBodies.length >= 2 ? `m${['₁', '₂', '₃', '₄'][idx] || idx + 1}` : 'Μάζα m';
                    return (
                      <div key={bd.strokeId} className="space-y-0.5">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-[#1b2a4a]">{shortLabel}</span>
                          <span className="font-bold text-[#234978] tabular-nums">{effM.toFixed(1)} kg</span>
                        </div>
                        <input
                          type="range"
                          min={0.5}
                          max={10}
                          step={0.5}
                          value={Math.max(0.5, Math.min(10, effM))}
                          onChange={(e) => {
                            const nextM = Number(e.target.value);
                            setGravityConfig((c) => ({
                              ...c,
                              bodyMassOverrides: { ...(c.bodyMassOverrides || {}), [bd.strokeId]: nextM },
                            }));
                          }}
                          className="w-full accent-[#1b2a4a] cursor-pointer"
                        />
                      </div>
                    );
                  })}
                </div>
              )}

              {(() => {
                const v0Body = dynamicBodies.find(
                  (bd) => Boolean(bd.v0ArrowStrokeId) || Math.hypot(bd.initVx, bd.initVy) > 12
                );
                const hasV0Control =
                  Boolean(v0Body) ||
                  (typeof gravityConfig.initialSpeedMs === 'number' && Number.isFinite(gravityConfig.initialSpeedMs));
                if (!hasV0Control || !ctx.setGravityInitialSpeed) return null;
                const currentV0Ms =
                  typeof gravityConfig.initialSpeedMs === 'number' && Number.isFinite(gravityConfig.initialSpeedMs)
                    ? gravityConfig.initialSpeedMs
                    : v0Body
                    ? Number((Math.hypot(v0Body.initVx, v0Body.initVy) / 60).toFixed(1))
                    : 0;
                return (
                  <div className="space-y-0.5 text-[11px] pt-1 border-t border-[#ece7dc]">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#1d4ed8]">Αρχική ταχύτητα u₀</span>
                      <span className="font-bold text-[#1d4ed8] tabular-nums">{currentV0Ms.toFixed(1)} m/s</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={25}
                      step={0.5}
                      disabled={isRunning}
                      value={Math.max(0, Math.min(25, currentV0Ms))}
                      onChange={(e) => {
                        ctx.setGravityInitialSpeed?.(Number(e.target.value));
                      }}
                      className="w-full accent-[#2563eb] cursor-pointer disabled:opacity-45"
                    />
                  </div>
                );
              })()}

              {sceneSprings.length > 0 && (
                <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px] pt-1 border-t border-[#ece7dc]">
                  {sceneSprings.length === 1 ? (
                    <div className="space-y-0.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#c2410c]">k</span>
                        <span className="font-bold tabular-nums">{Math.round(gravityConfig.springK ?? 45)} N/m</span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={200}
                        step={5}
                        value={Math.max(10, Math.min(200, Math.round(gravityConfig.springK ?? 45)))}
                        onChange={(e) => setGravityConfig((c) => ({ ...c, springK: Number(e.target.value) }))}
                        className="w-full accent-[#c2410c] cursor-pointer"
                      />
                    </div>
                  ) : (
                    sceneSprings.slice(0, 2).map((sp, idx) => {
                      const effK = getEffectiveK(sp.strokeId, sp.k);
                      return (
                        <div key={sp.strokeId} className="space-y-0.5">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-[#c2410c]">{sp.label || `k${idx + 1}`}</span>
                            <span className="font-bold tabular-nums">{effK} N/m</span>
                          </div>
                          <input
                            type="range"
                            min={10}
                            max={200}
                            step={5}
                            value={Math.max(10, Math.min(200, effK))}
                            onChange={(e) => {
                              const nextK = Number(e.target.value);
                              setGravityConfig((c) => ({
                                ...c,
                                springKOverrides: { ...(c.springKOverrides || {}), [sp.strokeId]: nextK },
                              }));
                            }}
                            className="w-full accent-[#c2410c] cursor-pointer"
                          />
                        </div>
                      );
                    })
                  )}

                  {hasAttachedSpring && (
                    <div className={`space-y-0.5 ${sceneSprings.length >= 2 ? 'col-span-2' : ''}`}>
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#c2410c]">Δx₀</span>
                        <span className="font-bold tabular-nums">
                          {(gravityConfig.springInitCompressionM ?? 0) > 0
                            ? `+${(gravityConfig.springInitCompressionM ?? 0).toFixed(2)} m`
                            : `${(gravityConfig.springInitCompressionM ?? 0).toFixed(2)} m`}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={-1.0}
                        max={2.0}
                        step={0.05}
                        disabled={isRunning}
                        value={Math.max(-1.0, Math.min(2.0, gravityConfig.springInitCompressionM ?? 0))}
                        onChange={(e) =>
                          setGravityConfig((c) => ({ ...c, springInitCompressionM: Number(e.target.value) }))
                        }
                        className="w-full accent-[#c2410c] cursor-pointer disabled:opacity-50"
                      />
                      {liftOffThresholdM !== null && (
                        <div className="text-[9.5px] text-[#64748b] flex items-center justify-between">
                          <span>Αποκόλληση κάτω:</span>
                          <span className="font-bold text-[#234978] tabular-nums">
                            Δx₀ &gt; {liftOffThresholdM.toFixed(2)} m
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-1.5 pt-1.5 border-t border-[#ece7dc] text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={gravityConfig.frictionEnabled}
                      onChange={(e) => setGravityConfig((c) => ({ ...c, frictionEnabled: e.target.checked }))}
                      className="accent-[#1b2a4a]"
                    />
                    <span>Τριβή (μ)</span>
                  </label>
                  <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={gravityConfig.showNetForce}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setGravityConfig((c) => ({
                          ...c,
                          showNetForce: checked,
                          showForces: checked ? false : c.showForces,
                        }));
                      }}
                      className="accent-[#7c3aed]"
                    />
                    <span>ΣF</span>
                  </label>
                  <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={anyGravityGraphVisible}
                      onChange={(e) => handleToggleGravityAllGraphs(e.target.checked)}
                      className="accent-[#234978]"
                    />
                    <span>Διαγράμματα</span>
                  </label>
                </div>

                {gravityConfig.frictionEnabled && (
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold text-[#64748b] w-11 tabular-nums">
                      μ = {gravityConfig.frictionMu.toFixed(2)}
                    </span>
                    <input
                      type="range"
                      min={0.02}
                      max={1.0}
                      step={0.02}
                      value={Math.min(1.0, Math.max(0.02, gravityConfig.frictionMu))}
                      onChange={(e) => setGravityConfig((c) => ({ ...c, frictionMu: Number(e.target.value) }))}
                      className="flex-1 accent-[#1b2a4a] cursor-pointer"
                    />
                  </div>
                )}

                {anyGravityGraphVisible && (
                  <div className="flex items-center gap-1 pt-0.5">
                    {QUICK_GRAPH_CHIPS.map((g) => {
                      const active = Boolean(gravityConfig.graphs?.[g.key]?.visible);
                      return (
                        <button
                          key={g.key}
                          type="button"
                          onClick={() => toggleSingleGravityGraph(g.key)}
                          className={`flex-1 py-0.5 rounded-[5px] text-[10px] font-bold transition cursor-pointer ${
                            active
                              ? 'bg-[#1b2a4a] text-white'
                              : 'bg-white/80 border border-[#dfd8cb] text-[#475569] hover:text-[#1b2a4a]'
                          }`}
                        >
                          {g.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}

          {/* 2. CIRCUITS ESSENTIAL CONTROLS */}
          {activeEntry.category === 'circuits' && activeCircuit && (
            <div className="space-y-2 text-[11px]">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const nextDir =
                      (activeCircuit.flowDirection || ctx.simFlowDirection) === 'electrons'
                        ? 'conventional'
                        : 'electrons';
                    ctx.updateActivePage?.(
                      (p: NotePage) => ({
                        ...p,
                        circuitSims: (p.circuitSims || []).map((c) =>
                          c.id === activeCircuit.id ? { ...c, flowDirection: nextDir } : c
                        ),
                      }),
                      false
                    );
                    ctx.wakeSimCanvas?.();
                  }}
                  className="flex-1 py-1.5 px-2 rounded-lg bg-white/80 hover:bg-white border border-[#dfd8cb] font-bold text-[#1b2a4a] cursor-pointer"
                >
                  {(activeCircuit.flowDirection || ctx.simFlowDirection) === 'electrons'
                    ? 'e⁻ Ροή Ηλεκτρονίων'
                    : 'I Συμβατική Φορά'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextShow = activeCircuit.showElectrons === false;
                    ctx.updateActivePage?.(
                      (p: NotePage) => ({
                        ...p,
                        circuitSims: (p.circuitSims || []).map((c) =>
                          c.id === activeCircuit.id ? { ...c, showElectrons: nextShow } : c
                        ),
                      }),
                      false
                    );
                    ctx.wakeSimCanvas?.();
                  }}
                  className={`py-1.5 px-2.5 rounded-lg border font-bold cursor-pointer ${
                    activeCircuit.showElectrons !== false
                      ? 'bg-[#eff6ff] border-[#93c5fd] text-[#1d4ed8]'
                      : 'bg-white/80 border-[#dfd8cb] text-[#64748b]'
                  }`}
                >
                  Φορτία
                </button>
              </div>
              <div className="space-y-0.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#475569]">Ταχύτητα ροής</span>
                  <span className="font-bold tabular-nums">{Number(ctx.simSpeedMultiplier ?? 1).toFixed(1)}×</span>
                </div>
                <input
                  type="range"
                  min={0.3}
                  max={2.5}
                  step={0.1}
                  value={Number(ctx.simSpeedMultiplier ?? 1)}
                  onChange={(e) => ctx.setSimSpeedMultiplier?.(Number(e.target.value))}
                  className="w-full accent-[#1b2a4a] cursor-pointer"
                />
              </div>
            </div>
          )}

          {/* 3. SPRINGS / HOOKE ESSENTIAL CONTROLS */}
          {activeEntry.category === 'springs' && activeSpring && (
            <div className="space-y-2 text-[11px]">
              <div className="space-y-0.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#c2410c]">Σταθερά k</span>
                  <span className="font-bold tabular-nums">{(activeSpring.stiffness ?? 1).toFixed(1)}×</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={2.5}
                  step={0.1}
                  value={activeSpring.stiffness ?? 1}
                  onChange={(e) => {
                    const nextK = Number(e.target.value);
                    ctx.updateActiveSpringSimConfig?.({ stiffness: nextK });
                  }}
                  className="w-full accent-[#c2410c] cursor-pointer"
                />
              </div>
              <div className="space-y-0.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#1b2a4a]">Πλάτος A</span>
                  <span className="font-bold tabular-nums">{Math.round(activeSpring.amplitudePx ?? 40)} px</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={120}
                  step={5}
                  value={Math.round(activeSpring.amplitudePx ?? 40)}
                  onChange={(e) => {
                    const nextA = Number(e.target.value);
                    ctx.updateActiveSpringSimConfig?.({ amplitudePx: nextA });
                  }}
                  className="w-full accent-[#1b2a4a] cursor-pointer"
                />
              </div>
            </div>
          )}

          {/* 4. HEAT ESSENTIAL CONTROLS */}
          {activeEntry.category === 'heat' && activeHeat && (
            <div className="space-y-2 text-[11px]">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#475569]">Ταχύτητα Θέρμανσης</span>
                <div className="flex items-center gap-1">
                  {[1, 2, 4].map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => ctx.setHeatSimSpeed?.(spd)}
                      className={`px-2 py-0.5 rounded-[5px] text-[10.5px] font-bold cursor-pointer ${
                        Number(ctx.heatSimSpeed ?? 1) === spd
                          ? 'bg-[#ea580c] text-white'
                          : 'bg-white/80 border border-[#dfd8cb] text-[#475569]'
                      }`}
                    >
                      {spd}×
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 5. FORCES / ATOMS BRIEF STATUS */}
          {(activeEntry.category === 'forces' || activeEntry.category === 'atoms') && (
            <div className="text-[11px] text-[#475569]">
              Χρησιμοποίησε <strong>Έναρξη / Παύση</strong> και <strong>↺</strong> για να εκτελέσεις την αποθηκευμένη προσομοίωση.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
