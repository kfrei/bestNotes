export type LassoOcrHandlersMod = typeof import('./lassoOcrAndMathHandlers');

let cachedPromise: Promise<LassoOcrHandlersMod> | null = null;

export function loadLassoOcrHandlers(): Promise<LassoOcrHandlersMod> {
  if (!cachedPromise) {
    cachedPromise = import('./lassoOcrAndMathHandlers');
  }
  return cachedPromise;
}
