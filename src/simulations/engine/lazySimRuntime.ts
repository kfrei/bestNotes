import type { runSimCanvasLoopEffectCtx } from './simCanvasLoopEffect';
import type { CircuitCompletionContext } from '../modules/circuits/circuitCompletionController';
import type { ForceSimActionContext } from '../modules/forces/forceSimActions';
import type { AtomSimActionContext } from '../modules/atoms/atomSimActions';
import type { createForceSimActivatorCtx } from '../modules/forces/createOrActivateForceSim';
import type { AtomSimConfig, ForceSimConfig, ForceSimMode, StrokeObject } from '../../types/note';

type SimLoopModule = typeof import('./simCanvasLoopEffect');
let cachedSimLoopMod: SimLoopModule | null = null;
let simLoopPromise: Promise<SimLoopModule> | null = null;

export function runLazySimCanvasLoopEffect(
  enabled: boolean,
  ctx: runSimCanvasLoopEffectCtx
): void | (() => void) {
  if (!enabled) {
    const simCanvas = ctx.simCanvasRef?.current;
    if (simCanvas) {
      const sCtx = simCanvas.getContext('2d');
      if (sCtx) {
        sCtx.save();
        sCtx.setTransform(1, 0, 0, 1, 0, 0);
        sCtx.clearRect(0, 0, simCanvas.width, simCanvas.height);
        sCtx.restore();
      }
    }
    if (ctx.atomOverlayHitRef?.current) {
      ctx.atomOverlayHitRef.current.nuclei = [];
      ctx.atomOverlayHitRef.current.electrons = [];
      ctx.atomOverlayHitRef.current.buttons = [];
      ctx.atomOverlayHitRef.current.resizeHandles = [];
      ctx.atomOverlayHitRef.current.reactionCards = [];
    }
    return;
  }
  if (cachedSimLoopMod) {
    return cachedSimLoopMod.runSimCanvasLoopEffect(ctx);
  }
  let cancelled = false;
  let cleanup: void | (() => void);
  if (!simLoopPromise) {
    simLoopPromise = import('./simCanvasLoopEffect').then((mod) => {
      cachedSimLoopMod = mod;
      return mod;
    });
  }
  void simLoopPromise.then((mod) => {
    if (cancelled) return;
    cleanup = mod.runSimCanvasLoopEffect(ctx);
  });
  return () => {
    cancelled = true;
    if (typeof cleanup === 'function') cleanup();
  };
}

let circuitCompletionPromise: Promise<typeof import('../modules/circuits/circuitCompletionController')> | null = null;
function loadCircuitCompletion() {
  if (!circuitCompletionPromise) {
    circuitCompletionPromise = import('../modules/circuits/circuitCompletionController');
  }
  return circuitCompletionPromise;
}

export function createLazyCircuitCompletionController(ctxParams: CircuitCompletionContext) {
  return {
    handleStartCircuitCompletion: (
      overridePageStrokes?: StrokeObject[],
      overrideSelectedIds?: string[],
      extraReplaceIds?: Set<string>,
      extraRemoveTextIds?: Set<string>
    ) => {
      void loadCircuitCompletion().then((m) =>
        m
          .createCircuitCompletionController(ctxParams)
          .handleStartCircuitCompletion(
            overridePageStrokes,
            overrideSelectedIds,
            extraReplaceIds,
            extraRemoveTextIds
          )
      );
    },
    acceptCircuitCompletionProposal: () => {
      void loadCircuitCompletion().then((m) =>
        m.createCircuitCompletionController(ctxParams).acceptCircuitCompletionProposal()
      );
    },
    cancelCircuitCompletionProposal: () => {
      void loadCircuitCompletion().then((m) =>
        m.createCircuitCompletionController(ctxParams).cancelCircuitCompletionProposal()
      );
    },
    handleConvertActiveCircuitMode: (targetMode: 'pictorial' | 'schematic') => {
      void loadCircuitCompletion().then((m) =>
        m.createCircuitCompletionController(ctxParams).handleConvertActiveCircuitMode(targetMode)
      );
    },
  };
}

let forceActionsPromise: Promise<typeof import('../modules/forces/forceSimActions')> | null = null;
export function runLazyForceSimAction(
  sim: ForceSimConfig | null,
  action: string,
  ctxParams: ForceSimActionContext
): void {
  if (!forceActionsPromise) {
    forceActionsPromise = import('../modules/forces/forceSimActions');
  }
  void forceActionsPromise.then((m) => m.executeForceSimAction(sim, action, ctxParams));
}

let forceActivatorPromise: Promise<typeof import('../modules/forces/createOrActivateForceSim')> | null = null;
export function runLazyForceSimActivator(
  ctx: createForceSimActivatorCtx,
  mode: ForceSimMode,
  forceCreateNew = false
): void {
  if (!forceActivatorPromise) {
    forceActivatorPromise = import('../modules/forces/createOrActivateForceSim');
  }
  void forceActivatorPromise.then((m) => m.createForceSimActivator(ctx)(mode, forceCreateNew));
}

let atomActionsPromise: Promise<typeof import('../modules/atoms/atomSimActions')> | null = null;
export function runLazyAtomSimAction(
  sim: AtomSimConfig | null,
  action: string,
  ctxParams: AtomSimActionContext
): void {
  if (!atomActionsPromise) {
    atomActionsPromise = import('../modules/atoms/atomSimActions');
  }
  void atomActionsPromise.then((m) => m.executeAtomSimAction(sim, action, ctxParams));
}
