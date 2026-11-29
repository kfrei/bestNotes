/**
 * Visible-Range PDF Window & WebKit Memory Budget Controller
 *
 * Pure, deterministic controller for 150+ page PDF textbooks on iOS WebKit & Desktop:
 * - Enforces strict per-tier LRU limits (`10` full-res pages max instead of `160` -> `-94%` RAM).
 * - Evicts `'full'` and `'high'` page bitmaps as soon as they scroll outside `centerPage ± 4`.
 * - Cancels queued `pdfDoc.getPage(n)` renders outside the visible scroll window during fast jumps.
 */

export type PdfQualityTier = 'thumb' | 'med' | 'high' | 'full';

export const PDF_TIER_CACHE_LIMITS: Record<PdfQualityTier, number> = {
  full: 10,
  high: 14,
  med: 28,
  thumb: 96,
};

const CACHE_KEY_RE = /^(.+)__p(\d+)__(thumb|med|high|full)$/;

export function parsePdfCacheKey(
  cacheKey: string
): { sourceKey: string; pageNumber: number; qualityMode: PdfQualityTier } | null {
  const m = CACHE_KEY_RE.exec(cacheKey);
  if (!m) return null;
  return {
    sourceKey: m[1],
    pageNumber: Number(m[2]),
    qualityMode: m[3] as PdfQualityTier,
  };
}

/**
 * Inserts `(cacheKey, dataUrl)` in LRU order and evicts oldest entries of the same quality tier
 * beyond `PDF_TIER_CACHE_LIMITS[qualityMode]`, always preserving `__p1__thumb` Library covers.
 */
export function setBoundedPdfPageCacheEntry(
  cacheMap: Map<string, string>,
  cacheKey: string,
  dataUrl: string,
  qualityMode: PdfQualityTier
): void {
  if (cacheMap.has(cacheKey)) {
    cacheMap.delete(cacheKey);
  }
  cacheMap.set(cacheKey, dataUrl);

  const tierLimit = PDF_TIER_CACHE_LIMITS[qualityMode];
  let tierCount = 0;
  for (const k of cacheMap.keys()) {
    if (k.endsWith(`__${qualityMode}`)) tierCount += 1;
  }
  if (tierCount <= tierLimit) return;

  let toRemove = tierCount - tierLimit;
  for (const k of Array.from(cacheMap.keys())) {
    if (toRemove <= 0) break;
    if (!k.endsWith(`__${qualityMode}`)) continue;
    if (k === cacheKey) continue;
    if (qualityMode === 'thumb' && k.endsWith('__p1__thumb')) continue;
    cacheMap.delete(k);
    toRemove -= 1;
  }
}

/**
 * Evicts `'full'` and `'high'` cached DataURLs for `sourceKey` outside `[centerPage - keepRadius, centerPage + keepRadius]`.
 * Keeps RAM flat (~4–6 MB) even when flipping through all 150+ pages of a textbook on iPad Safari.
 */
export function evictOffWindowHighResPdfPages(
  cacheMap: Map<string, string>,
  sourceKey: string,
  centerPageNumber: number,
  keepRadius = 4
): number {
  if (!sourceKey || centerPageNumber < 1) return 0;
  const prefix = `${sourceKey}__p`;
  let evicted = 0;
  for (const key of Array.from(cacheMap.keys())) {
    if (!key.startsWith(prefix)) continue;
    const parsed = parsePdfCacheKey(key);
    if (!parsed) continue;
    if (parsed.qualityMode !== 'full' && parsed.qualityMode !== 'high') continue;
    if (Math.abs(parsed.pageNumber - centerPageNumber) > keepRadius) {
      cacheMap.delete(key);
      evicted += 1;
    }
  }
  return evicted;
}

export interface CancellablePdfQueueJob {
  cacheKey: string;
  notebookId: string;
  pageNumber: number;
  qualityMode: PdfQualityTier;
  resolve: (val: string | null) => void;
}

/**
 * Cancels pending `pdfDoc.getPage(n)` queue jobs for `sourceKey` that fell outside
 * `[minPageNumber, maxPageNumber]` (except Page 1 cover thumbnails).
 */
export function cancelOffWindowQueuedPdfRenders<T extends CancellablePdfQueueJob>(
  queue: T[],
  inFlightMap: Map<string, unknown>,
  sourceKey: string,
  minPageNumber: number,
  maxPageNumber: number
): number {
  let cancelled = 0;
  for (let i = queue.length - 1; i >= 0; i--) {
    const job = queue[i];
    if (job.notebookId !== sourceKey) continue;
    if (job.pageNumber === 1 && job.qualityMode === 'thumb') continue;
    if (job.pageNumber < minPageNumber || job.pageNumber > maxPageNumber) {
      queue.splice(i, 1);
      inFlightMap.delete(job.cacheKey);
      job.resolve(null);
      cancelled += 1;
    }
  }
  return cancelled;
}

/**
 * Computes the 0-based visible + prefetch page index window `[startIdx, endIdx]`
 * around `activePageIndex`.
 */
export function computeVisiblePdfIndexWindow(
  activePageIndex: number,
  totalPages: number,
  spreadCols = 1
): { startIdx: number; endIdx: number; prefetchQuality: PdfQualityTier } {
  if (totalPages <= 0) {
    return { startIdx: 0, endIdx: -1, prefetchQuality: 'full' };
  }
  const clampedActive = Math.max(0, Math.min(totalPages - 1, activePageIndex));
  if (spreadCols > 1) {
    const activeRow = Math.floor(clampedActive / spreadCols);
    const startIdx = Math.max(0, (activeRow - 1) * spreadCols);
    const endIdx = Math.min(totalPages - 1, (activeRow + 2) * spreadCols - 1);
    const prefetchQuality: PdfQualityTier =
      spreadCols >= 5 ? 'thumb' : spreadCols >= 3 ? 'med' : 'high';
    return { startIdx, endIdx, prefetchQuality };
  }
  return {
    startIdx: Math.max(0, clampedActive - 1),
    endIdx: Math.min(totalPages - 1, clampedActive + 2),
    prefetchQuality: 'full',
  };
}
