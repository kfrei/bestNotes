import type { SavedGravityPreset } from '../../../types/note';
import type { GravityGraphKey, GravityLabConfig } from './types';
import { DEFAULT_GRAVITY_CONFIG } from './types';

const ALL_GRAPH_KEYS: GravityGraphKey[] = ['xt', 'yt', 'ut', 'uxt', 'uyt', 'ku'];

export function buildSavedGravityPresetFromState(
  strokeIds: string[],
  imageIds: string[],
  pinnedOverrides: Record<string, boolean>,
  config: GravityLabConfig
): SavedGravityPreset {
  const visibleGraphKeys = ALL_GRAPH_KEYS.filter((k) => Boolean(config.graphs?.[k]?.visible));
  const preset: SavedGravityPreset = {
    strokeIds: [...strokeIds],
    imageIds: imageIds.length > 0 ? [...imageIds] : undefined,
    pinnedOverrides: Object.keys(pinnedOverrides).length > 0 ? { ...pinnedOverrides } : undefined,
    gravity: config.gravity,
    restitution: config.restitution,
    frictionEnabled: config.frictionEnabled,
    frictionMu: config.frictionMu,
    airDragEnabled: config.airDragEnabled,
    airDragCoeff: config.airDragCoeff,
    pageBoundsEnabled: config.pageBoundsEnabled,
    guideRailEnabled: config.guideRailEnabled,
    showForces: config.showForces,
    showNetForce: config.showNetForce,
    showVelocity: config.showVelocity,
    showTrail: config.showTrail,
    showApexLevel: config.showApexLevel,
    trackedBodyId: config.trackedBodyId,
    bodyMassOverrides:
      config.bodyMassOverrides && Object.keys(config.bodyMassOverrides).length > 0
        ? { ...config.bodyMassOverrides }
        : undefined,
    springK: config.springK,
    springKOverrides:
      config.springKOverrides && Object.keys(config.springKOverrides).length > 0
        ? { ...config.springKOverrides }
        : undefined,
    springInitCompressionM: config.springInitCompressionM ?? 0,
    initialSpeedMs:
      typeof config.initialSpeedMs === 'number' && Number.isFinite(config.initialSpeedMs)
        ? config.initialSpeedMs
        : undefined,
    pusherForcesN:
      config.pusherForcesN && Object.keys(config.pusherForcesN).length > 0
        ? { ...config.pusherForcesN }
        : undefined,
    visibleGraphKeys: visibleGraphKeys.length > 0 ? visibleGraphKeys : undefined,
    savedAt: new Date().toISOString(),
  };
  return preset;
}

export function applySavedGravityPresetToConfig(
  prev: GravityLabConfig,
  preset: SavedGravityPreset
): GravityLabConfig {
  const nextGraphs = { ...DEFAULT_GRAVITY_CONFIG.graphs, ...(prev.graphs || {}) };
  const visSet = new Set(preset.visibleGraphKeys || []);
  for (const k of ALL_GRAPH_KEYS) {
    nextGraphs[k] = {
      ...(nextGraphs[k] || { visible: false }),
      visible: visSet.has(k),
    };
  }
  return {
    ...prev,
    gravity: preset.gravity ?? prev.gravity,
    restitution: preset.restitution ?? prev.restitution,
    frictionEnabled: preset.frictionEnabled ?? false,
    frictionMu: preset.frictionMu ?? prev.frictionMu,
    airDragEnabled: preset.airDragEnabled ?? false,
    airDragCoeff: preset.airDragCoeff ?? prev.airDragCoeff,
    pageBoundsEnabled: preset.pageBoundsEnabled ?? true,
    guideRailEnabled: preset.guideRailEnabled ?? true,
    showForces: preset.showForces ?? false,
    showNetForce: preset.showNetForce ?? false,
    showVelocity: preset.showVelocity ?? false,
    showTrail: preset.showTrail ?? true,
    showApexLevel: preset.showApexLevel ?? false,
    trackedBodyId: preset.trackedBodyId,
    bodyMassOverrides: preset.bodyMassOverrides ? { ...preset.bodyMassOverrides } : {},
    springK: preset.springK ?? 45,
    springKOverrides: preset.springKOverrides ? { ...preset.springKOverrides } : {},
    springInitCompressionM: preset.springInitCompressionM ?? 0,
    initialSpeedMs:
      typeof preset.initialSpeedMs === 'number' && Number.isFinite(preset.initialSpeedMs)
        ? preset.initialSpeedMs
        : undefined,
    pusherForcesN: preset.pusherForcesN ? { ...preset.pusherForcesN } : {},
    graphs: nextGraphs,
  };
}
