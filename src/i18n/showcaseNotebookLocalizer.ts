import type { Notebook, TextObject } from '../types/note';
import type { AppLocale } from './types';
import { getActiveCanvasLocale } from './canvasLocale';
import type {
  ShowcaseNotebookTranslation,
  ShowcaseTextTranslation,
} from './dictionaries/en/showcaseNotebooks.en';

interface ShowcaseLocalePack {
  notebooks: Readonly<Record<string, ShowcaseNotebookTranslation>>;
  titleToId: Readonly<Record<string, string>>;
  layerNames: Readonly<Record<string, string>>;
  tagFallback: Readonly<Record<string, string>>;
}

let cachedEnPack: ShowcaseLocalePack | null = null;
let loadingPromise: Promise<ShowcaseLocalePack | null> | null = null;

function normalizeKey(s: string): string {
  return (s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export async function ensureShowcaseLocalePackLoaded(
  locale: AppLocale
): Promise<ShowcaseLocalePack | null> {
  if (locale === 'el') return null;
  if (cachedEnPack) return cachedEnPack;
  if (!loadingPromise) {
    loadingPromise = import('./dictionaries/en/showcaseNotebooks.en')
      .then((mod) => {
        cachedEnPack = {
          notebooks: mod.SHOWCASE_NOTEBOOKS_EN,
          titleToId: mod.SHOWCASE_TITLE_TO_ID_EN,
          layerNames: mod.SHOWCASE_LAYER_NAMES_EN,
          tagFallback: mod.SHOWCASE_TAG_FALLBACK_EN,
        };
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('eb-showcase-i18n-ready'));
        }
        return cachedEnPack;
      })
      .catch(() => null)
      .finally(() => {
        loadingPromise = null;
      });
  }
  return loadingPromise;
}

/**
 * Re-computes inline `spans` character ranges so colored prefixes (years, `1.`, organelle names before `:`,
 * second-line reaction chains, or Hooke's red first-line header) align accurately with the English string.
 */
function adaptTranslatedSpans(
  orig: TextObject,
  nextText: string
): TextObject['spans'] {
  const spans = orig.spans;
  if (!spans || spans.length === 0) return undefined;

  // Hooke's Law spring constant note: color entire first line bold red calligraphic
  if (orig.id === 'txt-1793728811565-liju') {
    const nl = nextText.indexOf('\n');
    const end = nl > 0 ? nl : nextText.length;
    return [
      {
        start: 0,
        end,
        bold: true,
        fontSize: 26,
        color: '#dc2626',
        fontFamily: 'calligraphic',
      },
    ];
  }

  // Single span rules
  if (spans.length === 1) {
    const sp = spans[0];
    // Prefix year `1665` or bullet `1.` at start=0
    if (sp.start === 0 && (sp.end === 2 || sp.end === 4)) {
      return [{ ...sp, start: 0, end: Math.min(sp.end, nextText.length) }];
    }
    // Organelle prefix `Nucleus:` up to & including ':'
    if (sp.start === 0) {
      const colonIdx = nextText.indexOf(':');
      if (colonIdx > 0 && colonIdx <= 26) {
        return [{ ...sp, start: 0, end: colonIdx + 1 }];
      }
    }
    // Water phases second-line endothermic/exothermic chain (`start > 0` after first `\n`)
    if (sp.start > 0) {
      const nl = nextText.indexOf('\n');
      if (nl >= 0 && nl + 1 < nextText.length) {
        return [{ ...sp, start: nl + 1, end: nextText.length }];
      }
    }
  }

  return undefined;
}

export function isLocalizedShowcaseProjection(nb: Notebook | null | undefined): boolean {
  return Boolean(nb && (nb as any).__localizedShowcaseLocale);
}

/**
 * Projects an immutable Greek master Showcase notebook into the active UI language (`en`, etc.)
 * while keeping 100% of its `images`, `strokes`, and interactive simulations untouched.
 */
export function localizeShowcaseNotebookSync(
  masterNb: Notebook,
  locale: AppLocale = getActiveCanvasLocale()
): Notebook {
  const cloned = structuredClone(masterNb);
  if (locale === 'el') {
    delete (cloned as any).__localizedShowcaseLocale;
    return cloned;
  }

  if (!cachedEnPack) {
    void ensureShowcaseLocalePackLoaded(locale);
    return cloned;
  }

  const entry =
    cachedEnPack.notebooks[cloned.id] ||
    cachedEnPack.notebooks[cachedEnPack.titleToId[normalizeKey(cloned.title || '')] || ''];

  (cloned as any).__localizedShowcaseLocale = locale;

  if (!entry) {
    // Fallback: translate tags & layer names if a new showcase notebook was added later
    if (Array.isArray(cloned.tags)) {
      cloned.tags = cloned.tags.map(
        (tg) => cachedEnPack!.tagFallback[tg] || cachedEnPack!.tagFallback[tg.toLowerCase()] || tg
      );
    }
    return cloned;
  }

  cloned.title = entry.title;
  cloned.tags = [...entry.tags];
  // Clear any cached raster preview so card thumbnails render live English texts cleanly
  delete (cloned as any).coverPreviewDataUrl;

  cloned.pages = (cloned.pages || []).map((page, pIdx) => {
    const nextLayers = (page.layers || []).map((layer) => ({
      ...layer,
      name: cachedEnPack!.layerNames[layer.name] || layer.name,
    }));

    const nextTexts = (page.texts || []).map((t) => {
      const tr: string | ShowcaseTextTranslation | undefined = entry.textsById[t.id];
      if (!tr) return t;
      const nextStr = typeof tr === 'string' ? tr : tr.text;
      const nextSpans = adaptTranslatedSpans(t, nextStr);
      const updated: TextObject = {
        ...t,
        text: nextStr,
        ...(typeof tr === 'object' && tr.latex ? { latex: tr.latex } : {}),
        ...(typeof tr === 'object' && tr.fontSize ? { fontSize: tr.fontSize } : {}),
      };
      delete (updated as any).richHtml;
      delete (updated as any).charColors;
      if (nextSpans) {
        updated.spans = nextSpans;
      } else {
        delete updated.spans;
      }
      return updated;
    });

    const nextBlocks = Array.isArray((page as any).worksheetBlocks) && entry.worksheetBlocksById
      ? (page as any).worksheetBlocks.map((blk: any) => {
          const btr = entry.worksheetBlocksById?.[blk.id];
          if (!btr) return { ...blk, locale };
          const nextBlk: any = { ...blk, locale };
          if (btr.title !== undefined) nextBlk.title = btr.title;
          if (btr.prompt !== undefined) nextBlk.prompt = btr.prompt;
          if (btr.statement !== undefined) nextBlk.statement = btr.statement;
          if (btr.template !== undefined) nextBlk.template = btr.template;
          if (btr.distractors) nextBlk.distractors = [...btr.distractors];
          if (btr.sentence !== undefined) nextBlk.sentence = btr.sentence;
          if (btr.piecesById && Array.isArray(blk.pieces)) {
            nextBlk.pieces = blk.pieces.map((pc: any) => ({
              ...pc,
              text: btr.piecesById?.[pc.id] ?? pc.text,
            }));
          }
          if (btr.verbAlternatives) nextBlk.verbAlternatives = [...btr.verbAlternatives];
          if (btr.variableAlternatives) nextBlk.variableAlternatives = [...btr.variableAlternatives];
          if (btr.optionsById && Array.isArray(blk.options)) {
            nextBlk.options = blk.options.map((opt: any) => ({
              ...opt,
              text: btr.optionsById?.[opt.id] ?? opt.text,
            }));
          }
          if (btr.columns) nextBlk.columns = [...btr.columns];
          if (btr.xLabel !== undefined) nextBlk.xLabel = btr.xLabel;
          if (btr.yLabel !== undefined) nextBlk.yLabel = btr.yLabel;
          return nextBlk;
        })
      : (page as any).worksheetBlocks;

    const nextPage = {
      ...page,
      title:
        pIdx === 0 && entry.pageTitle
          ? entry.pageTitle
          : typeof page.title === 'string' && page.title.startsWith('Σελίδα ')
          ? page.title.replace('Σελίδα ', 'Page ')
          : page.title,
      layers: nextLayers,
      texts: nextTexts,
      ...(nextBlocks ? { worksheetBlocks: nextBlocks } : {}),
    };
    delete (nextPage as any).previewDataUrl;
    return nextPage;
  });

  return cloned;
}
