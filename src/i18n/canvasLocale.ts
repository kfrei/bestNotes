import { detectInitialLocale, type AppLocale } from './types';

let activeCanvasLocale: AppLocale =
  typeof window !== 'undefined' ? detectInitialLocale() : 'el';
let activeCanvasIsGreek: boolean = activeCanvasLocale === 'el';

let dictTranslator: ((elText: string, locale: AppLocale) => string) | null = null;

export function registerCanvasDictTranslator(
  fn: (elText: string, locale: AppLocale) => string
): void {
  dictTranslator = fn;
}

export function syncCanvasLocale(next: AppLocale): void {
  const changed = activeCanvasLocale !== next;
  activeCanvasLocale = next;
  activeCanvasIsGreek = next === 'el';
  if (changed && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('eb-locale-change', { detail: { locale: next } }));
  }
}

export function getActiveCanvasLocale(): AppLocale {
  return activeCanvasLocale;
}

export function isCanvasGreek(): boolean {
  return activeCanvasIsGreek;
}

/**
 * Zero-allocation 120Hz canvas label selector:
 * returns `elText` when Greek is active, otherwise `enText`.
 */
export function tc(elText: string, enText: string): string {
  return activeCanvasIsGreek ? elText : enText;
}

/**
 * Translates dynamic catalog/chemistry strings (e.g. `el.nameEl`, `mol3D.nameEl`) on canvas
 * via the loaded dictionary when `locale !== 'el'`.
 */
export function tCanvasDict(elText: string): string {
  if (activeCanvasIsGreek || !elText || !dictTranslator) return elText;
  return dictTranslator(elText, activeCanvasLocale);
}
