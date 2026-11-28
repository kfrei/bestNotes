/**
 * Lazy loader for the 1,646-line Gravity Lab Physics Engine (geometry, solver, renderer, scene builder).
 * Loads strictly on-demand when the user opens the Gravity tab inside the Simulation panel.
 */
export type GravityEngineModule = typeof import('./GravityLabEngine');

let cachedGravityEngine: GravityEngineModule | null = null;
let pendingGravityEngine: Promise<GravityEngineModule> | null = null;

export function getCachedGravityEngine(): GravityEngineModule | null {
  return cachedGravityEngine;
}

export function loadGravityEngine(): Promise<GravityEngineModule> {
  if (cachedGravityEngine) return Promise.resolve(cachedGravityEngine);
  if (!pendingGravityEngine) {
    pendingGravityEngine = import('./GravityLabEngine').then((m) => {
      cachedGravityEngine = m;
      return m;
    });
  }
  return pendingGravityEngine;
}
