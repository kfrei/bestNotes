/**
 * On-demand KaTeX JS + CSS loader (`vendor-math` ~77.5 kB gzip).
 * Ensures neither `vendor-math.js` nor `katex.min.css` blocks Library cold start on mobile/iPad.
 */

type KatexModule = typeof import('katex').default;

const KATEX_CSS_ID = 'eb-katex-stylesheet';
const KATEX_CSS_HREF = 'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css';

let cachedKatex: KatexModule | null = null;
let katexPromise: Promise<KatexModule> | null = null;

export function ensureKatexStylesheet(): void {
  if (typeof document === 'undefined' || !document.head) return;
  if (document.getElementById(KATEX_CSS_ID)) return;
  const link = document.createElement('link');
  link.id = KATEX_CSS_ID;
  link.rel = 'stylesheet';
  link.href = KATEX_CSS_HREF;
  link.crossOrigin = 'anonymous';
  document.head.appendChild(link);
}

export function getCachedKatex(): KatexModule | null {
  return cachedKatex;
}

export function loadKatex(): Promise<KatexModule> {
  ensureKatexStylesheet();
  if (cachedKatex) return Promise.resolve(cachedKatex);
  if (!katexPromise) {
    katexPromise = import('katex').then((mod) => {
      cachedKatex = mod.default || (mod as unknown as KatexModule);
      return cachedKatex;
    });
  }
  return katexPromise;
}
