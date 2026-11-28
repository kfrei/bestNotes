/**
 * Lazy loader for the heavy 8,270-line Physics Oscillation & 2D Math Graph Engine.
 * Keeps oscillationAndGraphPlotter.ts completely out of the initial startup JS bundle
 * until the user actually plots an equation or wave diagram.
 */
import type { WaveTwoVarDetection, MathGraphPenTipState } from './oscillationAndGraphPlotter';

export type { WaveTwoVarDetection, MathGraphPenTipState };

export type MathGraphModule = typeof import('./oscillationAndGraphPlotter');

let cachedModule: MathGraphModule | null = null;
let pendingPromise: Promise<MathGraphModule> | null = null;

export function getCachedMathGraphEngine(): MathGraphModule | null {
  return cachedModule;
}

export function loadMathGraphEngine(): Promise<MathGraphModule> {
  if (cachedModule) return Promise.resolve(cachedModule);
  if (!pendingPromise) {
    pendingPromise = import('./oscillationAndGraphPlotter').then((m) => {
      cachedModule = m;
      return m;
    });
  }
  return pendingPromise;
}
