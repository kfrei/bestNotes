import type {
  GravityBodyState,
  GravityGraphSample,
  GravityLabConfig,
  GravitySegment,
} from './types';
import { stepGravityScene, computeGravityEnergyStats } from './gravityPhysicsStep';
import { sampleGravityGraphPoint } from './gravityGraphsRenderer';

export interface GravityBodySnapshot {
  strokeId: string;
  cx: number;
  cy: number;
  vx: number;
  vy: number;
  angle: number;
  normalX: number;
  normalY: number;
  normalForceN: number;
  frictionForceN: number;
  onGround: boolean;
  trail: { x: number; y: number }[];
  apexMarks: NonNullable<GravityBodyState['apexMarks']>;
  prevStepVy?: number;
  restSeconds: number;
}

export interface GravityStepSnapshot {
  t: number;
  bodies: GravityBodySnapshot[];
  sampleCount: number;
}

export interface GravityStepHistoryState {
  snapshots: GravityStepSnapshot[];
  cursorIdx: number;
  savedSamples: GravityGraphSample[];
}

const MAX_HISTORY_SNAPSHOTS = 1500; // 15s at 0.01s fine-grained intervals
const RECORD_INTERVAL_SEC = 0.01;

export function createGravityStepHistory(): GravityStepHistoryState {
  return {
    snapshots: [],
    cursorIdx: -1,
    savedSamples: [],
  };
}

export function clearGravityStepHistory(history: GravityStepHistoryState): void {
  history.snapshots = [];
  history.cursorIdx = -1;
  history.savedSamples = [];
}

function captureBodySnapshots(bodies: GravityBodyState[]): GravityBodySnapshot[] {
  return bodies.map((b) => ({
    strokeId: b.strokeId,
    cx: b.cx,
    cy: b.cy,
    vx: b.vx,
    vy: b.vy,
    angle: b.angle ?? b.initAngle ?? 0,
    normalX: b.normalX,
    normalY: b.normalY,
    normalForceN: b.normalForceN,
    frictionForceN: b.frictionForceN,
    onGround: b.onGround,
    trail: b.trail.map((pt) => ({ x: pt.x, y: pt.y })),
    apexMarks: (b.apexMarks || []).map((m) => ({ ...m })),
    prevStepVy: b.prevStepVy,
    restSeconds: b.restSeconds ?? 0,
  }));
}

function applyBodySnapshots(bodies: GravityBodyState[], snaps: GravityBodySnapshot[]): void {
  const byId = new Map(snaps.map((s) => [s.strokeId, s]));
  for (const b of bodies) {
    const s = byId.get(b.strokeId);
    if (!s) continue;
    b.cx = s.cx;
    b.cy = s.cy;
    b.vx = s.vx;
    b.vy = s.vy;
    b.angle = s.angle;
    b.normalX = s.normalX;
    b.normalY = s.normalY;
    b.normalForceN = s.normalForceN;
    b.frictionForceN = s.frictionForceN;
    b.onGround = s.onGround;
    b.trail = s.trail.map((pt) => ({ x: pt.x, y: pt.y }));
    b.apexMarks = s.apexMarks.map((m) => ({ ...m }));
    b.prevStepVy = s.prevStepVy;
    b.restSeconds = s.restSeconds;
    b.uFlashUntilMs = 0;
  }
}

/**
 * Records a lightweight snapshot into the step-history buffer (throttled to ~0.05s unless force=true).
 * If the user had stepped backwards before resuming, future snapshots beyond cursorIdx are truncated.
 */
export function recordGravitySnapshot(
  history: GravityStepHistoryState,
  bodies: GravityBodyState[],
  elapsedSec: number,
  graphSamples: GravityGraphSample[],
  force = false
): void {
  if (bodies.length === 0) return;

  // If resuming from a scrubbed-back position, drop future branch
  if (history.cursorIdx >= 0 && history.cursorIdx < history.snapshots.length - 1) {
    history.snapshots.length = history.cursorIdx + 1;
    const keptSampleCount = history.snapshots[history.cursorIdx]?.sampleCount ?? graphSamples.length;
    history.savedSamples.length = Math.min(history.savedSamples.length, keptSampleCount);
  }

  const last = history.snapshots.length > 0 ? history.snapshots[history.snapshots.length - 1] : null;
  if (!force && last && elapsedSec - last.t < RECORD_INTERVAL_SEC - 1e-4) {
    return;
  }

  // Sync savedSamples tail with live graphSamples
  if (graphSamples.length > history.savedSamples.length) {
    for (let i = history.savedSamples.length; i < graphSamples.length; i++) {
      history.savedSamples.push(graphSamples[i]);
    }
  } else if (history.savedSamples.length === 0 && graphSamples.length > 0) {
    history.savedSamples = [...graphSamples];
  }

  history.snapshots.push({
    t: elapsedSec,
    bodies: captureBodySnapshots(bodies),
    sampleCount: history.savedSamples.length,
  });

  if (history.snapshots.length > MAX_HISTORY_SNAPSHOTS) {
    history.snapshots.splice(0, history.snapshots.length - MAX_HISTORY_SNAPSHOTS);
  }
  history.cursorIdx = history.snapshots.length - 1;
}

export function syncGravityOffsetsMap(
  bodies: GravityBodyState[],
  offsets: Map<string, { dx: number; dy: number; dAngle?: number; pivotX?: number; pivotY?: number }>
): void {
  offsets.clear();
  for (const b of bodies) {
    if (!b.pinned) {
      const dx = b.cx - b.initCx;
      const dy = b.cy - b.initCy;
      const dAngle =
        b.shapeKind === 'box' ? (b.angle ?? b.initAngle ?? 0) - (b.initAngle ?? 0) : 0;
      offsets.set(b.strokeId, {
        dx,
        dy,
        dAngle,
        pivotX: b.initCx,
        pivotY: b.initCy,
      });
      if (b.pushers && b.pushers.length > 0) {
        for (const p of b.pushers) {
          offsets.set(p.strokeId, { dx, dy });
        }
      }
    }
  }
}

export interface StepGravityTimelineParams {
  direction: -1 | 1;
  stepSec: number;
  history: GravityStepHistoryState;
  bodies: GravityBodyState[];
  segments: GravitySegment[];
  config: GravityLabConfig;
  pageWidth: number;
  pageHeight: number;
  elapsedSecRef: { current: number };
  graphSamplesRef: { current: GravityGraphSample[] };
  offsetsRef: {
    current: Map<string, { dx: number; dy: number; dAngle?: number; pivotX?: number; pivotY?: number }>;
  };
}

export interface StepGravityTimelineResult {
  changed: boolean;
  elapsedSec: number;
  canStepBack: boolean;
  energyStats: ReturnType<typeof computeGravityEnergyStats>;
}

/**
 * Steps the paused Gravity simulation backward or forward by `stepSec` (0.05..0.25s).
 * Stepping backward scrubs through recorded snapshots; stepping forward replays future
 * history if scrubbed back, or runs fresh physics substeps when at the live edge.
 */
export function stepGravityTimeline(params: StepGravityTimelineParams): StepGravityTimelineResult {
  const {
    direction,
    stepSec,
    history,
    bodies,
    segments,
    config,
    pageWidth,
    pageHeight,
    elapsedSecRef,
    graphSamplesRef,
    offsetsRef,
  } = params;

  const clampedStep = Math.max(0.01, Math.min(0.1, Math.round(stepSec * 100) / 100));

  // Ensure initial snapshot exists before stepping from t = 0
  if (history.snapshots.length === 0 && bodies.length > 0) {
    recordGravitySnapshot(history, bodies, elapsedSecRef.current, graphSamplesRef.current, true);
  }

  let changed = false;

  if (direction === -1) {
    if (history.cursorIdx > 0) {
      const curT = history.snapshots[history.cursorIdx].t;
      const targetT = Math.max(0, curT - clampedStep);
      // Find snapshot closest to targetT strictly before cursorIdx
      let bestIdx = history.cursorIdx - 1;
      let bestDiff = Math.abs(history.snapshots[bestIdx].t - targetT);
      for (let i = history.cursorIdx - 2; i >= 0; i--) {
        const diff = Math.abs(history.snapshots[i].t - targetT);
        if (diff <= bestDiff + 1e-4) {
          bestDiff = diff;
          bestIdx = i;
        } else {
          break;
        }
      }
      history.cursorIdx = bestIdx;
      const snap = history.snapshots[bestIdx];
      applyBodySnapshots(bodies, snap.bodies);
      elapsedSecRef.current = snap.t;
      graphSamplesRef.current = history.savedSamples.slice(0, snap.sampleCount);
      changed = true;
    }
  } else {
    // Forward: replay future history if we had stepped backwards
    if (history.cursorIdx >= 0 && history.cursorIdx < history.snapshots.length - 1) {
      const curT = history.snapshots[history.cursorIdx].t;
      const targetT = curT + clampedStep;
      const lastIdx = history.snapshots.length - 1;
      if (targetT <= history.snapshots[lastIdx].t + 0.005) {
        let bestIdx = history.cursorIdx + 1;
        let bestDiff = Math.abs(history.snapshots[bestIdx].t - targetT);
        for (let i = history.cursorIdx + 2; i <= lastIdx; i++) {
          const diff = Math.abs(history.snapshots[i].t - targetT);
          if (diff <= bestDiff + 1e-4) {
            bestDiff = diff;
            bestIdx = i;
          } else {
            break;
          }
        }
        history.cursorIdx = bestIdx;
        const snap = history.snapshots[bestIdx];
        applyBodySnapshots(bodies, snap.bodies);
        elapsedSecRef.current = snap.t;
        graphSamplesRef.current = history.savedSamples.slice(0, snap.sampleCount);
        changed = true;
      } else {
        // Jump to end of recorded history, then simulate remaining delta
        const lastSnap = history.snapshots[lastIdx];
        history.cursorIdx = lastIdx;
        applyBodySnapshots(bodies, lastSnap.bodies);
        elapsedSecRef.current = lastSnap.t;
        graphSamplesRef.current = history.savedSamples.slice(0, lastSnap.sampleCount);
        const remDt = Math.max(0.005, targetT - lastSnap.t);
        advancePhysicsByDt(
          remDt,
          history,
          bodies,
          segments,
          config,
          pageWidth,
          pageHeight,
          elapsedSecRef,
          graphSamplesRef
        );
        changed = true;
      }
    } else if (bodies.length > 0) {
      // Live edge: simulate forward by clampedStep in smooth 1/60s substeps
      advancePhysicsByDt(
        clampedStep,
        history,
        bodies,
        segments,
        config,
        pageWidth,
        pageHeight,
        elapsedSecRef,
        graphSamplesRef
      );
      changed = true;
    }
  }

  syncGravityOffsetsMap(bodies, offsetsRef.current);
  const energyStats = computeGravityEnergyStats(bodies, segments, config, pageHeight);

  return {
    changed,
    elapsedSec: elapsedSecRef.current,
    canStepBack: history.cursorIdx > 0,
    energyStats,
  };
}

function advancePhysicsByDt(
  totalDt: number,
  history: GravityStepHistoryState,
  bodies: GravityBodyState[],
  segments: GravitySegment[],
  config: GravityLabConfig,
  pageWidth: number,
  pageHeight: number,
  elapsedSecRef: { current: number },
  graphSamplesRef: { current: GravityGraphSample[] }
): void {
  const steps = Math.max(1, Math.round(totalDt / 0.01));
  const subDt = totalDt / steps;
  for (let i = 0; i < steps; i++) {
    stepGravityScene(bodies, segments, config, subDt, pageWidth, pageHeight);
    elapsedSecRef.current += subDt;
    const samplesArr = graphSamplesRef.current;
    const prevSample = samplesArr.length > 0 ? samplesArr[samplesArr.length - 1] : null;
    if (!prevSample || elapsedSecRef.current - prevSample.t >= 0.025 || i === steps - 1) {
      const eStats = computeGravityEnergyStats(bodies, segments, config, pageHeight);
      const pt = sampleGravityGraphPoint(
        bodies,
        eStats.kineticJ,
        eStats.potentialJ,
        elapsedSecRef.current,
        segments,
        eStats.refFloorY
      );
      samplesArr.push(pt);
      history.savedSamples.push(pt);
      if (samplesArr.length > 900) {
        samplesArr.splice(0, samplesArr.length - 900);
      }
    }
    recordGravitySnapshot(
      history,
      bodies,
      elapsedSecRef.current,
      graphSamplesRef.current,
      i === steps - 1
    );
  }
}
