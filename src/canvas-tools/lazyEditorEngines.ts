import type { PullToAddPageInternalState } from './gestures/pullToAddPageController';

export type EditorEnginesRuntimeMod = typeof import('./editorEnginesRuntime');

let cachedEditorEngines: EditorEnginesRuntimeMod | null = null;
let editorEnginesPromise: Promise<EditorEnginesRuntimeMod> | null = null;

export function getCachedEditorEngines(): EditorEnginesRuntimeMod | null {
  return cachedEditorEngines;
}

export function loadEditorEngines(): Promise<EditorEnginesRuntimeMod> {
  if (cachedEditorEngines) return Promise.resolve(cachedEditorEngines);
  if (!editorEnginesPromise) {
    editorEnginesPromise = import('./editorEnginesRuntime').then((mod) => {
      cachedEditorEngines = mod;
      return mod;
    });
  }
  return editorEnginesPromise;
}

export function createInitialPullToAddPageStateLite(): PullToAddPageInternalState {
  return {
    rawPullPx: 0,
    visualOverscrollPx: 0,
    holdRafId: null,
    springBackRafId: null,
    holdStartMs: null,
    didTriggerThisGesture: false,
    lastReportedProgress: -1,
    lastReportedArmed: false,
  };
}
