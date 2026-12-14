/**
 * Page-Level Dirty Tracking & Incremental O(1) Per-Page JSON Serializer
 *
 * Eliminates monolithic 15–30 MB `JSON.stringify` stalls and iOS WebKit heap spikes on
 * 150+ page PDF textbooks & workbooks:
 * 1. Tracks exact dirty `pageId`s (and `'__meta__'`) per notebook with monotonic version guards.
 * 2. Memoizes cleaned `NotePage` objects and their serialized JSON strings in `WeakMap`s, so
 *    editing 1 page of a 150-page workbook stringifies ONLY that 1 page while reusing the
 *    149 unchanged page JSON strings in O(1).
 * 3. Provides sub-millisecond payload size estimation with early exit (`stopAfterChars`) so
 *    multi-MB notebooks never trigger wasted `localStorage` `JSON.stringify` attempts.
 */

import type { Notebook, NotePage } from '../../types/note';
import { compactStrokeForStorage } from './storageCleaners';

export const META_DIRTY_TOKEN = '__meta__';

interface NotebookDirtyRecord {
  cloudDirtyPages: Set<string>;
  idbDirtyPages: Set<string>;
  libraryShelfDirtyPages: Set<string>;
  version: number;
}

const dirtyRegistry = new Map<string, NotebookDirtyRecord>();

function getOrCreateDirtyRecord(nbId: string): NotebookDirtyRecord {
  let rec = dirtyRegistry.get(nbId);
  if (!rec) {
    rec = {
      cloudDirtyPages: new Set<string>(),
      idbDirtyPages: new Set<string>(),
      libraryShelfDirtyPages: new Set<string>(),
      version: 0,
    };
    dirtyRegistry.set(nbId, rec);
  }
  return rec;
}

/**
 * Marks a specific page (or `'__meta__'` for title/folder/tags/page-list structure changes)
 * dirty across local IndexedDB, Library shelf cache, and Cloud sync trackers in O(1).
 */
export function markNotebookPageDirty(nbId: string, pageId: string = META_DIRTY_TOKEN): number {
  if (!nbId) return 0;
  const rec = getOrCreateDirtyRecord(nbId);
  rec.version += 1;
  const token = pageId || META_DIRTY_TOKEN;
  rec.cloudDirtyPages.add(token);
  rec.idbDirtyPages.add(token);
  rec.libraryShelfDirtyPages.add(token);
  return rec.version;
}

export function markNotebookMetaDirty(nbId: string): number {
  return markNotebookPageDirty(nbId, META_DIRTY_TOKEN);
}

export function getNotebookDirtyVersion(nbId: string): number {
  return dirtyRegistry.get(nbId)?.version ?? 0;
}

export function hasNotebookCloudDirtyPages(nbId: string): boolean {
  const rec = dirtyRegistry.get(nbId);
  return Boolean(rec && rec.cloudDirtyPages.size > 0);
}

export function getNotebookCloudDirtyPages(nbId: string): ReadonlySet<string> {
  return dirtyRegistry.get(nbId)?.cloudDirtyPages ?? new Set<string>();
}

/**
 * Clears cloud dirty flags ONLY if no newer stroke/edit incremented `version` while
 * the Firestore network save was in flight.
 */
export function ackNotebookCloudSynced(nbId: string, syncedVersion?: number): void {
  const rec = dirtyRegistry.get(nbId);
  if (!rec) return;
  if (typeof syncedVersion === 'number' && rec.version !== syncedVersion) {
    return;
  }
  rec.cloudDirtyPages.clear();
}

/**
 * Atomically snapshots and clears pending IndexedDB dirty pages for a notebook.
 */
export function consumeNotebookIdbDirtyPages(nbId: string): {
  hasAnyDirty: boolean;
  metaDirty: boolean;
  dirtyPageIds: string[];
} {
  const rec = dirtyRegistry.get(nbId);
  if (!rec || rec.idbDirtyPages.size === 0) {
    return { hasAnyDirty: false, metaDirty: false, dirtyPageIds: [] };
  }
  const metaDirty = rec.idbDirtyPages.has(META_DIRTY_TOKEN);
  const dirtyPageIds: string[] = [];
  for (const id of rec.idbDirtyPages) {
    if (id !== META_DIRTY_TOKEN) dirtyPageIds.push(id);
  }
  rec.idbDirtyPages.clear();
  return { hasAnyDirty: true, metaDirty, dirtyPageIds };
}

/**
 * Returns true if any notebook in `nbs` has dirty metadata or dirty cover page (`pages[0]`),
 * or if the set of notebook IDs changed since the last Library shelf cache write.
 * Drawing on Pages 2..150 of a PDF book returns `false`, skipping redundant shelf `JSON.stringify`!
 */
let lastShelfNotebookOrderSig = '';

export function consumeLibraryShelfDirtyNeed(nbs: Notebook[]): boolean {
  const orderSig = nbs.map((n) => `${n.id}:${n.pages?.length || 0}`).join('|');
  let needed = orderSig !== lastShelfNotebookOrderSig;
  lastShelfNotebookOrderSig = orderSig;

  for (let i = 0; i < nbs.length; i++) {
    const nb = nbs[i];
    const rec = dirtyRegistry.get(nb.id);
    if (!rec || rec.libraryShelfDirtyPages.size === 0) continue;
    const coverPageId = nb.pages?.[0]?.id;
    if (
      rec.libraryShelfDirtyPages.has(META_DIRTY_TOKEN) ||
      (coverPageId && rec.libraryShelfDirtyPages.has(coverPageId))
    ) {
      needed = true;
    }
    rec.libraryShelfDirtyPages.clear();
  }
  return needed;
}

export function resetAllDirtyTrackingForTests(): void {
  dirtyRegistry.clear();
  lastShelfNotebookOrderSig = '';
  serializerStats.pagesStringified = 0;
  serializerStats.pagesCacheHits = 0;
}

// ============================================================================
// Per-Page WeakMap Cleaning & Incremental O(1) JSON Serialization
// ============================================================================

const cleanedPageWeakCache = new WeakMap<NotePage, NotePage>();
const pageJsonKeepBgCache = new WeakMap<NotePage, string>();
const pageJsonStrippedBgCache = new WeakMap<NotePage, string>();

const serializerStats = {
  pagesStringified: 0,
  pagesCacheHits: 0,
};

export function getIncrementalSerializerStats(): {
  pagesStringified: number;
  pagesCacheHits: number;
} {
  return { ...serializerStats };
}

export function cleanSinglePageForStorage(p: NotePage): NotePage {
  const cached = cleanedPageWeakCache.get(p);
  if (cached) return cached;

  const strokes = p.strokes || [];
  let anyStrokeChanged = false;
  const cleanStrokes = strokes.map((s) => {
    const cs = compactStrokeForStorage(s);
    if (cs !== s) anyStrokeChanged = true;
    return cs;
  });

  // Keep inline base64 `backgroundDataUrl` for standard PDFs up to 20 pages (`pdfPageNumber <= 20`)
  // so every page syncs cleanly across devices (iPad <-> Mac Chrome); only strip on huge textbooks (`> 20` pages)!
  const shouldStripPdfPageBg =
    typeof p.pdfPageNumber === 'number' &&
    p.pdfPageNumber > 20 &&
    Boolean(p.backgroundDataUrl && p.backgroundDataUrl.startsWith('data:'));

  const imgs = p.images || [];
  let anyImgChanged = false;
  for (let i = 0; i < imgs.length; i++) {
    const im = imgs[i];
    if (im.originalDataUrl && im.originalDataUrl.startsWith('data:')) {
      anyImgChanged = true;
      break;
    }
  }

  const texts = p.texts || [];
  const cleanTexts = texts.filter((t) => {
    if (!t) return false;
    if (t.isMath) {
      return Boolean(
        (t.text && t.text.trim().length > 0) || (t.latex && t.latex.trim().length > 0)
      );
    }
    return Boolean(t.text && t.text.trim().length > 0);
  });
  const textsChanged = cleanTexts.length !== texts.length;

  const heatSims = p.heatSims;
  let anyHeatChanged = false;
  const cleanHeatSims = heatSims
    ? heatSims.map((hs) => {
        const hist = hs.history || [];
        const needsHistCompact = hist.length > 400;
        const needsPause = Boolean(hs.isRunning);
        if (!needsHistCompact && !needsPause) return hs;
        anyHeatChanged = true;
        const stride = needsHistCompact ? Math.ceil(hist.length / 400) : 1;
        return {
          ...hs,
          isRunning: false,
          history: needsHistCompact
            ? hist.filter(
                (_, hIdx) => hIdx === 0 || hIdx === hist.length - 1 || hIdx % stride === 0
              )
            : hist,
        };
      })
    : undefined;

  const forceSims = p.forceSims;
  let anyForceChanged = false;
  const cleanForceSims = forceSims
    ? forceSims.map((fs) => {
        if (fs.isPaused !== false) return fs;
        anyForceChanged = true;
        return { ...fs, isPaused: true };
      })
    : undefined;

  if (
    !anyStrokeChanged &&
    !anyImgChanged &&
    !textsChanged &&
    !anyHeatChanged &&
    !anyForceChanged &&
    !shouldStripPdfPageBg
  ) {
    cleanedPageWeakCache.set(p, p);
    return p;
  }

  const result: NotePage = {
    ...p,
    ...(shouldStripPdfPageBg ? { backgroundDataUrl: undefined } : {}),
    strokes: anyStrokeChanged ? cleanStrokes : p.strokes,
    texts: textsChanged ? cleanTexts : p.texts,
    heatSims: anyHeatChanged ? cleanHeatSims : p.heatSims,
    forceSims: anyForceChanged ? cleanForceSims : p.forceSims,
    images: anyImgChanged
      ? imgs.map((im) => ({
          ...im,
          originalDataUrl:
            im.originalDataUrl && im.originalDataUrl.startsWith('data:')
              ? undefined
              : im.originalDataUrl,
        }))
      : p.images,
  };

  cleanedPageWeakCache.set(p, result);
  cleanedPageWeakCache.set(result, result);
  return result;
}

function serializeCleanedPage(cleanedPage: NotePage, stripBg: boolean): string {
  if (stripBg && cleanedPage.backgroundDataUrl) {
    const hit = pageJsonStrippedBgCache.get(cleanedPage);
    if (hit !== undefined) {
      serializerStats.pagesCacheHits += 1;
      return hit;
    }
    serializerStats.pagesStringified += 1;
    const json = JSON.stringify({ ...cleanedPage, backgroundDataUrl: undefined });
    pageJsonStrippedBgCache.set(cleanedPage, json);
    return json;
  }

  const hit = pageJsonKeepBgCache.get(cleanedPage);
  if (hit !== undefined) {
    serializerStats.pagesCacheHits += 1;
    return hit;
  }
  serializerStats.pagesStringified += 1;
  const json = JSON.stringify(cleanedPage);
  pageJsonKeepBgCache.set(cleanedPage, json);
  return json;
}

const PAGES_SENTINEL = '__EB_PAGES_SLOT_9f8a7b6c5d__';
const QUOTED_PAGES_SENTINEL = `"${PAGES_SENTINEL}"`;

/**
 * Serializes a `Notebook` into exact JSON while reusing cached per-page JSON strings
 * for every unchanged `NotePage` reference (`O(1)` per unchanged page!).
 */
export function serializeNotebookIncremental(
  cleanedNb: Notebook,
  options?: { stripSecondaryPageBackgrounds?: boolean }
): string {
  const pages = cleanedNb.pages || [];
  const stripSecondary = Boolean(options?.stripSecondaryPageBackgrounds);
  const pageJsons = new Array<string>(pages.length);
  for (let i = 0; i < pages.length; i++) {
    pageJsons[i] = serializeCleanedPage(pages[i], stripSecondary && i > 0);
  }
  const envelopeJson = JSON.stringify({
    ...cleanedNb,
    pages: PAGES_SENTINEL as unknown as NotePage[],
  });
  const joinedPages = `[${pageJsons.join(',')}]`;
  return envelopeJson.replace(QUOTED_PAGES_SENTINEL, () => joinedPages);
}

/**
 * Sub-millisecond upper/approximate JSON character estimator with early exit (`stopAfterChars`).
 * Prevents synchronous 15–30 MB `JSON.stringify` allocations on iOS WebKit when checking
 * whether a notebook or library fits inside `localStorage`'s ~1.8 MB budget.
 */
export function estimateNotebookJsonChars(
  nb: Notebook,
  stopAfterChars = 1_850_000
): number {
  let chars = 256 + (nb.title?.length || 0) * 2;
  const pages = nb.pages || [];
  for (let i = 0; i < pages.length; i++) {
    const pg = pages[i];
    chars += 220 + (pg.backgroundDataUrl?.length || 0);
    const strokes = pg.strokes;
    if (strokes && strokes.length > 0) {
      for (let s = 0; s < strokes.length; s++) {
        chars += 110 + (strokes[s].points?.length || 0) * 34;
        if (chars > stopAfterChars) return chars;
      }
    }
    const imgs = pg.images;
    if (imgs && imgs.length > 0) {
      for (let k = 0; k < imgs.length; k++) {
        chars += 140 + (imgs[k].dataUrl?.length || 0);
        if (chars > stopAfterChars) return chars;
      }
    }
    const texts = pg.texts;
    if (texts && texts.length > 0) {
      for (let t = 0; t < texts.length; t++) {
        chars += 120 + (texts[t].text?.length || 0) + (texts[t].latex?.length || 0);
      }
    }
    if (pg.heatSims && pg.heatSims.length > 0) {
      for (let h = 0; h < pg.heatSims.length; h++) {
        chars += 900 + Math.min(400, pg.heatSims[h].history?.length || 0) * 140;
      }
    }
    if (chars > stopAfterChars) return chars;
  }
  return chars;
}
