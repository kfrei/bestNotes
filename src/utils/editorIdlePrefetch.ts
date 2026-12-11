/**
 * Silent Background Prefetcher (`requestIdleCallback`) for Editor Chunks, Handwriting `.otf` Fonts,
 * Editor Google Font Families & KaTeX Stylesheet.
 *
 * - Keeps Library cold start ultra-lean (< 280 KB gzip JS, 0 preloaded `.otf` fonts, 1 non-blocking UI font).
 * - Once Library folders mount (or immediately if booting directly into `viewMode === 'editor'`),
 *   warms up Editor chunks and handwriting fonts during browser idle slices with 0 main-thread jank.
 */

import { ensureKatexStylesheet } from './lazyKatex';

const EDITOR_GOOGLE_FONTS_ID = 'eb-editor-google-fonts';
const EDITOR_GOOGLE_FONTS_HREF =
  'https://fonts.googleapis.com/css2?family=Alegreya+Sans:ital,wght@0,500;0,700;1,500;1,700&family=Arima:wght@500;600;700&family=Comic+Relief:wght@400;700&family=GFS+Neohellenic:ital,wght@0,400;0,700;1,400;1,700&family=Mansalva&family=Mynerve&family=Playpen+Sans:wght@400;500;700;800&family=Ysabeau+Infant:ital,wght@0,500;0,700;1,500;1,700&display=swap';

let hasInjectedEditorFontsCss = false;
let hasWarmedOtfFonts = false;
let hasScheduledIdlePrefetch = false;

function runWhenBrowserIdle(cb: () => void, fallbackDelayMs = 450): void {
  if (typeof window === 'undefined') return;
  const ric = (window as unknown as { requestIdleCallback?: (fn: () => void, opts?: { timeout: number }) => number })
    .requestIdleCallback;
  if (typeof ric === 'function') {
    ric(cb, { timeout: 2200 });
  } else {
    window.setTimeout(cb, fallbackDelayMs);
  }
}

/**
 * Injects the 8 Editor-only Google Font families (`Alegreya Sans`, `Arima`, `Comic Relief`,
 * `GFS Neohellenic`, `Mansalva`, `Mynerve`, `Playpen Sans`, `Ysabeau Infant`) + `katex.min.css`.
 */
export function ensureEditorFontsStylesheet(): void {
  if (typeof document === 'undefined' || !document.head) return;
  if (!hasInjectedEditorFontsCss && !document.getElementById(EDITOR_GOOGLE_FONTS_ID)) {
    hasInjectedEditorFontsCss = true;
    const link = document.createElement('link');
    link.id = EDITOR_GOOGLE_FONTS_ID;
    link.rel = 'stylesheet';
    link.href = EDITOR_GOOGLE_FONTS_HREF;
    document.head.appendChild(link);
  }
  ensureKatexStylesheet();
}

/**
 * Warms up the 4 primary Greek handwriting `.otf` fonts (`ExplainBoardsPen`, `ExplainBoardsPenBold`,
 * `ExplainBoardsHand`, `ExplainBoardsHandBold`) in memory once Editor is opened or during idle time.
 */
export function warmUpHandwritingOtfFonts(): void {
  if (hasWarmedOtfFonts || typeof document === 'undefined') return;
  hasWarmedOtfFonts = true;
  try {
    if (document.fonts && typeof document.fonts.load === 'function') {
      void Promise.all([
        document.fonts.load('20px ExplainBoardsPen'),
        document.fonts.load('bold 20px ExplainBoardsPenBold'),
        document.fonts.load('20px ExplainBoardsNiki'),
        document.fonts.load('bold 20px ExplainBoardsNikiBold'),
        document.fonts.load('20px ExplainBoardsAkrivi'),
        document.fonts.load('bold 20px ExplainBoardsAkriviBold'),
        document.fonts.load('20px ExplainBoardsHand'),
        document.fonts.load('bold 20px ExplainBoardsHandBold'),
      ]).catch(() => {});
    }
  } catch {
    // ignore
  }
}

/**
 * Immediate warmup used when booting directly into `viewMode === 'editor'`.
 */
export function ensureEditorAssetsReadyImmediately(): void {
  ensureEditorFontsStylesheet();
  warmUpHandwritingOtfFonts();
}

/**
 * Schedules a single staggered `requestIdleCallback` pipeline after the Library folders appear:
 * Stage 1 (idle): Editor core runtime (`canvas-tools` + `simulations`) + `EditorPagesWorkspace` + `EditorTopToolbar`
 * Stage 2 (next idle): `.otf` handwriting fonts + Editor Google Fonts + KaTeX CSS
 */
export function scheduleEditorIdlePrefetch(
  stage1Loaders: Array<() => Promise<unknown>>,
  stage2Loaders: Array<() => Promise<unknown>> = []
): void {
  if (hasScheduledIdlePrefetch || typeof window === 'undefined') return;
  hasScheduledIdlePrefetch = true;

  runWhenBrowserIdle(() => {
    void Promise.allSettled(stage1Loaders.map((fn) => fn())).then(() => {
      runWhenBrowserIdle(() => {
        ensureEditorFontsStylesheet();
        warmUpHandwritingOtfFonts();
        if (stage2Loaders.length > 0) {
          void Promise.allSettled(stage2Loaders.map((fn) => fn()));
        }
      }, 600);
    });
  }, 450);
}
