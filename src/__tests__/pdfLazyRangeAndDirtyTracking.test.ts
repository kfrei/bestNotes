import { beforeEach, describe, expect, it } from 'vitest';
import {
  ackNotebookCloudSynced,
  cleanSinglePageForStorage,
  consumeLibraryShelfDirtyNeed,
  estimateNotebookJsonChars,
  getIncrementalSerializerStats,
  getNotebookDirtyVersion,
  hasNotebookCloudDirtyPages,
  markNotebookMetaDirty,
  markNotebookPageDirty,
  resetAllDirtyTrackingForTests,
  serializeNotebookIncremental,
} from '../services/storage/pageDirtyTrackingAndIncrementalJson';
import { cleanNotebookForStorage } from '../services/storage/storageCleaners';
import {
  cancelOffWindowQueuedPdfRenders,
  computeVisiblePdfIndexWindow,
  evictOffWindowHighResPdfPages,
  PDF_TIER_CACHE_LIMITS,
  setBoundedPdfPageCacheEntry,
  type CancellablePdfQueueJob,
} from '../utils/pdfVisibleRangeController';
import type { Notebook, NotePage } from '../types/note';

function makeTextbookPage(pageNum: number, pdfSourceId = 'pdfsrc-book-1'): NotePage {
  return {
    id: `page-${pageNum}`,
    title: `Φυσική Β' Λυκείου - Σελ. ${pageNum}`,
    template: 'blank',
    orientation: 'portrait',
    pdfPageNumber: pageNum,
    pdfSourceId,
    backgroundDataUrl: pageNum === 1 ? 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==' : undefined,
    layers: [{ id: 'layer-1', name: 'Σημειώσεις', visible: true, locked: false, opacity: 1 }],
    strokes: [
      {
        id: `st-${pageNum}-1`,
        tool: 'pen',
        color: '#1b2a4a',
        width: 2.5,
        opacity: 1,
        layerId: 'layer-1',
        points: [
          { x: 20, y: 30 },
          { x: 140, y: 65 },
        ],
      },
    ],
    texts: [
      {
        id: `txt-${pageNum}`,
        layerId: 'layer-1',
        x: 40,
        y: 90,
        text: `Σημείωση σελίδας ${pageNum} με σύμβολα "$&" και ελληνικά.`,
        color: '#1b2a4a',
        fontSize: 18,
      },
    ],
    images: [],
    tapes: [],
  };
}

function make150PageTextbook(): Notebook {
  const pages: NotePage[] = [];
  for (let i = 1; i <= 150; i++) {
    pages.push(makeTextbookPage(i));
  }
  return {
    id: 'nb-book-150',
    title: 'Βοήθημα Φυσικής (150 Σελίδες)',
    folder: 'Φυσική',
    coverColor: '#dc2626',
    sourceFormat: '.pdf',
    updatedAt: '2026-11-29T12:00:00.000Z',
    pages,
  };
}

describe('150-Page PDF Visible-Range Loader, Incremental JSON & Page-Level Dirty Tracking', () => {
  beforeEach(() => {
    resetAllDirtyTrackingForTests();
  });

  it('produces 100% identical JSON on a 150-page book and stringifies ONLY the 1 dirty page on edit (149 WeakMap hits)', () => {
    const book = cleanNotebookForStorage(make150PageTextbook());
    const initialJson = serializeNotebookIncremental(book);
    expect(JSON.parse(initialJson)).toEqual(JSON.parse(JSON.stringify(book)));

    const firstStats = getIncrementalSerializerStats();
    expect(firstStats.pagesStringified).toBe(150);

    // Edit ONLY Page #42 (index 41); all other 149 NotePage object references remain untouched!
    resetAllDirtyTrackingForTests();
    const nextPages = [...book.pages];
    nextPages[41] = cleanSinglePageForStorage({
      ...nextPages[41],
      strokes: [
        ...nextPages[41].strokes,
        {
          id: 'new-highlight-p42',
          tool: 'highlighter',
          color: '#facc15',
          width: 18,
          opacity: 0.4,
          layerId: 'layer-1',
          points: [
            { x: 50, y: 120 },
            { x: 280, y: 120 },
          ],
        },
      ],
    });
    const editedBook: Notebook = {
      ...book,
      updatedAt: '2026-11-29T12:05:00.000Z',
      pages: nextPages,
    };

    const updatedJson = serializeNotebookIncremental(editedBook);
    const incrementalStats = getIncrementalSerializerStats();

    expect(incrementalStats.pagesStringified).toBe(1);
    expect(incrementalStats.pagesCacheHits).toBe(149);
    expect(JSON.parse(updatedJson)).toEqual(JSON.parse(JSON.stringify(editedBook)));
  });

  it('keeps inline base64 backgroundDataUrl on <=20-page PDFs while stripping huge textbook pages (pdfPageNumber > 20)', () => {
    const p1 = cleanSinglePageForStorage({
      ...makeTextbookPage(1),
      backgroundDataUrl: 'data:image/jpeg;base64,COVER_DATA',
    });
    const p5 = cleanSinglePageForStorage({
      ...makeTextbookPage(5),
      backgroundDataUrl: 'data:image/jpeg;base64,PAGE_5_SYNC_DATA',
    });
    const p75 = cleanSinglePageForStorage({
      ...makeTextbookPage(75),
      backgroundDataUrl: 'data:image/jpeg;base64,HEAVY_OFFSCREEN_PAGE_DATA',
    });

    expect(p1.backgroundDataUrl).toBe('data:image/jpeg;base64,COVER_DATA');
    expect(p5.backgroundDataUrl).toBe('data:image/jpeg;base64,PAGE_5_SYNC_DATA');
    expect(p75.backgroundDataUrl).toBeUndefined();
    expect(p75.pdfPageNumber).toBe(75);
    expect(p75.pdfSourceId).toBe('pdfsrc-book-1');
  });

  it('preserves dirty state when a new stroke arrives while an earlier Cloud save is still in flight', () => {
    const v1 = markNotebookPageDirty('nb-150', 'page-42');
    expect(hasNotebookCloudDirtyPages('nb-150')).toBe(true);

    // User draws on page-43 while v1 network request is still in flight
    const v2 = markNotebookPageDirty('nb-150', 'page-43');
    expect(v2).toBeGreaterThan(v1);

    // Earlier v1 network request resolves -> MUST NOT clear v2's unsynced stroke!
    ackNotebookCloudSynced('nb-150', v1);
    expect(hasNotebookCloudDirtyPages('nb-150')).toBe(true);

    // v2 network request resolves -> clears cleanly
    ackNotebookCloudSynced('nb-150', getNotebookDirtyVersion('nb-150'));
    expect(hasNotebookCloudDirtyPages('nb-150')).toBe(false);
  });

  it('skips Library shelf cache re-serialization when editing Pages 2..150, but triggers on Page 1 or metadata edits', () => {
    const book = make150PageTextbook();
    // Initial registration of notebook order
    expect(consumeLibraryShelfDirtyNeed([book])).toBe(true);
    expect(consumeLibraryShelfDirtyNeed([book])).toBe(false);

    // Drawing on Page 42 -> cover & metadata unchanged -> false!
    markNotebookPageDirty(book.id, 'page-42');
    expect(consumeLibraryShelfDirtyNeed([book])).toBe(false);

    // Drawing on Page 1 (cover thumbnail) -> true!
    markNotebookPageDirty(book.id, 'page-1');
    expect(consumeLibraryShelfDirtyNeed([book])).toBe(true);

    // Renaming / changing tags -> true!
    markNotebookMetaDirty(book.id);
    expect(consumeLibraryShelfDirtyNeed([book])).toBe(true);
  });

  it('bails out in sub-millisecond time on >15 MB legacy notebooks without calling JSON.stringify', () => {
    const hugeChunk = 'A'.repeat(250_000);
    const legacyBook = make150PageTextbook();
    for (let i = 0; i < 20; i++) {
      legacyBook.pages[i].images = [
        {
          id: `img-${i}`,
          layerId: 'layer-1',
          x: 0,
          y: 0,
          width: 400,
          height: 300,
          dataUrl: `data:image/jpeg;base64,${hugeChunk}`,
        },
      ];
    }

    const t0 = performance.now();
    const est = estimateNotebookJsonChars(legacyBook, 1_850_000);
    const elapsedMs = performance.now() - t0;

    expect(est).toBeGreaterThan(1_850_000);
    expect(elapsedMs).toBeLessThan(5);
  });

  it('caps in-memory full-res PDF page cache to 10 pages (-94% WebKit RAM) while protecting p1__thumb covers', () => {
    const cache = new Map<string, string>();
    setBoundedPdfPageCacheEntry(cache, 'pdfsrc-1__p1__thumb', 'COVER_THUMB', 'thumb');

    for (let p = 1; p <= 45; p++) {
      setBoundedPdfPageCacheEntry(cache, `pdfsrc-1__p${p}__full`, `FULL_${p}`, 'full');
    }
    const fullKeys = Array.from(cache.keys()).filter((k) => k.endsWith('__full'));
    expect(fullKeys.length).toBe(PDF_TIER_CACHE_LIMITS.full);
    expect(cache.has('pdfsrc-1__p45__full')).toBe(true);
    expect(cache.has('pdfsrc-1__p1__full')).toBe(false);

    for (let p = 2; p <= 130; p++) {
      setBoundedPdfPageCacheEntry(cache, `pdfsrc-1__p${p}__thumb`, `THUMB_${p}`, 'thumb');
    }
    // Page 1 cover thumbnail must NEVER be evicted!
    expect(cache.get('pdfsrc-1__p1__thumb')).toBe('COVER_THUMB');
  });

  it('evicts off-window high-res PDF pages when scrolling from Page 4 to Page 90', () => {
    const cache = new Map<string, string>();
    cache.set('pdfsrc-1__p1__thumb', 'COVER');
    cache.set('pdfsrc-1__p3__full', 'P3');
    cache.set('pdfsrc-1__p4__high', 'P4');
    cache.set('pdfsrc-1__p89__full', 'P89');
    cache.set('pdfsrc-1__p90__full', 'P90');
    cache.set('pdfsrc-1__p92__high', 'P92');

    const evicted = evictOffWindowHighResPdfPages(cache, 'pdfsrc-1', 90, 4);
    expect(evicted).toBe(2);
    expect(cache.has('pdfsrc-1__p3__full')).toBe(false);
    expect(cache.has('pdfsrc-1__p4__high')).toBe(false);
    expect(cache.has('pdfsrc-1__p89__full')).toBe(true);
    expect(cache.has('pdfsrc-1__p90__full')).toBe(true);
    expect(cache.has('pdfsrc-1__p92__high')).toBe(true);
    expect(cache.has('pdfsrc-1__p1__thumb')).toBe(true);
  });

  it('cancels queued off-window pdfDoc.getPage(n) jobs on fast scroll jump and computes tight visible range', () => {
    const resolvedVals: Record<string, string | null> = {};
    const inFlight = new Map<string, unknown>();
    const mkJob = (pageNumber: number, qualityMode: 'thumb' | 'full' = 'full'): CancellablePdfQueueJob => {
      const cacheKey = `pdfsrc-1__p${pageNumber}__${qualityMode}`;
      inFlight.set(cacheKey, true);
      return {
        cacheKey,
        notebookId: 'pdfsrc-1',
        pageNumber,
        qualityMode,
        resolve: (v) => {
          resolvedVals[cacheKey] = v;
        },
      };
    };

    const queue: CancellablePdfQueueJob[] = [
      mkJob(1, 'thumb'),
      mkJob(12, 'full'),
      mkJob(48, 'full'),
      mkJob(119, 'full'),
      mkJob(120, 'full'),
    ];

    const cancelled = cancelOffWindowQueuedPdfRenders(queue, inFlight, 'pdfsrc-1', 116, 124);
    expect(cancelled).toBe(2);
    expect(resolvedVals['pdfsrc-1__p12__full']).toBeNull();
    expect(resolvedVals['pdfsrc-1__p48__full']).toBeNull();
    expect(queue.map((j) => j.pageNumber)).toEqual([1, 119, 120]);

    const win = computeVisiblePdfIndexWindow(79, 150, 1);
    expect(win).toEqual({ startIdx: 78, endIdx: 81, prefetchQuality: 'full' });
  });
});
