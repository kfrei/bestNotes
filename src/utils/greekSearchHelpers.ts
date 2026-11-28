import type { MindMapLibraryItem } from '../data/mindMapsCatalog';
import type { StickerCatalogItem } from '../data/stickersCatalog';
import { scoreGreekSmartQuery } from './geometryAndAlgorithms';

export function normalizeGreekText(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ς/g, 'σ');
}

const STICKER_HAYSTACK_CACHE = new WeakMap<StickerCatalogItem, string>();
export function getStickerNormalizedHaystack(item: StickerCatalogItem): string {
  const cached = STICKER_HAYSTACK_CACHE.get(item);
  if (cached !== undefined) return cached;
  const norm = normalizeGreekText(
    `${item.title} ${item.category} ${item.tags.join(' ')} ${item.iconifyId}`
  );
  STICKER_HAYSTACK_CACHE.set(item, norm);
  return norm;
}

const MINDMAP_HAYSTACK_CACHE = new WeakMap<
  MindMapLibraryItem,
  { primary: string; titleAndTags: string }
>();
export function getMindMapHaystacks(item: MindMapLibraryItem) {
  const cached = MINDMAP_HAYSTACK_CACHE.get(item);
  if (cached) return cached;
  const titleAndTags = `${item.title} ${item.tags.join(' ')}`;
  const primary = `${titleAndTags} ${item.chapterTitle} ${item.chapter} ${item.subject} ${item.grade} ${item.englishKey}`;
  const entry = { primary, titleAndTags };
  MINDMAP_HAYSTACK_CACHE.set(item, entry);
  return entry;
}

export function matchesGreekSearchTokens(haystackNorm: string, qNorm: string): boolean {
  if (!qNorm) return true;
  return scoreGreekSmartQuery(haystackNorm, qNorm) > 0;
}

export function scoreMindMapItemSearch(item: MindMapLibraryItem, qNorm: string): number {
  if (!qNorm) return 100;
  const { primary, titleAndTags } = getMindMapHaystacks(item);
  const baseScore = scoreGreekSmartQuery(primary, qNorm);
  if (baseScore <= 0) return 0;
  const titleAndTagsScore = scoreGreekSmartQuery(titleAndTags, qNorm);
  return titleAndTagsScore > 0 ? baseScore + titleAndTagsScore * 0.25 : baseScore;
}
