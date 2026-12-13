import { resolveSmartEmbedUrl, type WorksheetBlockKind, type WorksheetBlockObject } from './types';

export interface FavoriteWorksheetBlockItem {
  id: string;
  label: string;
  kind: WorksheetBlockKind;
  savedAt: string;
  block: WorksheetBlockObject;
}

const FAVS_STORAGE_KEY = 'explainboards_favorite_worksheet_blocks_v1';
const CLIPBOARD_STORAGE_KEY = 'explainboards_copied_worksheet_block_v1';
const FAVS_EVENT = 'eb-worksheet-favs-changed';
const CLIP_EVENT = 'eb-worksheet-clipboard-changed';
const MAX_FAVORITES = 40;

function deepCloneBlock<T>(obj: T): T {
  try {
    return JSON.parse(JSON.stringify(obj));
  } catch {
    return { ...obj };
  }
}

export function deriveWorksheetBlockLabel(block: WorksheetBlockObject, locale: 'el' | 'en'): string {
  const isEl = locale === 'el';
  const rawTitle = (block.title || '').trim();
  if (rawTitle) return rawTitle.slice(0, 42);
  if (block.kind === 'data-table') {
    const cols = block.columns.filter(Boolean).join(' · ');
    return cols ? cols.slice(0, 42) : isEl ? 'Πίνακας Τιμών' : 'Data Table';
  }
  if (block.kind === 'graph') {
    return `${block.yLabel || 'y'} – ${block.xLabel || 'x'}`.slice(0, 42);
  }
  if (block.kind === 'youtube-video') {
    const res = resolveSmartEmbedUrl(block.youtubeUrl || block.videoId || '', locale);
    if (res.label) return res.label.slice(0, 42);
    return isEl ? 'Βίντεο / Embed' : 'Video / Embed';
  }
  if (block.kind === 'multiple-choice') {
    return (block.prompt || (isEl ? 'Πολλαπλής Επιλογής' : 'Multiple Choice')).slice(0, 42);
  }
  if (block.kind === 'true-false') {
    return (block.statement || (isEl ? 'Σωστό / Λάθος' : 'True / False')).slice(0, 42);
  }
  if (block.kind === 'cloze-drag') {
    return (block.template || (isEl ? 'Συμπλήρωση Κενού' : 'Fill in the Blanks')).slice(0, 42);
  }
  if (block.kind === 'student-upload') {
    return (block.prompt || (isEl ? 'Ανέβασμα / Απάντηση' : 'Upload / Response')).slice(0, 42);
  }
  if (block.kind === 'hypothesis-puzzle') {
    return (block.sentence || (isEl ? 'Υπόθεση (Puzzle)' : 'Hypothesis Puzzle')).slice(0, 42);
  }
  if (block.kind === 'section-header') {
    return (block.title || (isEl ? 'Ενότητα' : 'Section')).slice(0, 42);
  }
  return isEl ? 'Αντικείμενο Φύλλου' : 'Worksheet Block';
}

export function loadFavoriteWorksheetBlocks(): FavoriteWorksheetBlockItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(FAVS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistFavorites(items: FavoriteWorksheetBlockItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(FAVS_STORAGE_KEY, JSON.stringify(items.slice(0, MAX_FAVORITES)));
    window.dispatchEvent(new CustomEvent(FAVS_EVENT));
  } catch {
    // ignore quota error
  }
}

export function saveFavoriteWorksheetBlock(
  block: WorksheetBlockObject,
  locale: 'el' | 'en'
): FavoriteWorksheetBlockItem {
  const existing = loadFavoriteWorksheetBlocks();
  const item: FavoriteWorksheetBlockItem = {
    id: `ws-fav-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    label: deriveWorksheetBlockLabel(block, locale),
    kind: block.kind,
    savedAt: new Date().toISOString(),
    block: deepCloneBlock(block),
  };
  persistFavorites([item, ...existing]);
  return item;
}

export function removeFavoriteWorksheetBlock(favId: string): void {
  const existing = loadFavoriteWorksheetBlocks();
  persistFavorites(existing.filter((item) => item.id !== favId));
}

export function subscribeFavoriteWorksheetBlocks(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(FAVS_EVENT, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(FAVS_EVENT, listener);
    window.removeEventListener('storage', listener);
  };
}

export function copyWorksheetBlockToClipboard(block: WorksheetBlockObject): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(CLIPBOARD_STORAGE_KEY, JSON.stringify(deepCloneBlock(block)));
    window.dispatchEvent(new CustomEvent(CLIP_EVENT));
  } catch {
    // ignore
  }
}

export function getCopiedWorksheetBlock(): WorksheetBlockObject | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(CLIPBOARD_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && parsed.kind ? (parsed as WorksheetBlockObject) : null;
  } catch {
    return null;
  }
}

export function subscribeCopiedWorksheetBlock(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(CLIP_EVENT, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(CLIP_EVENT, listener);
    window.removeEventListener('storage', listener);
  };
}

export function cloneWorksheetBlockForInsert(
  source: WorksheetBlockObject,
  x: number,
  y: number,
  existingPageBlocks: WorksheetBlockObject[],
  layerId?: string,
  zOrder?: number
): WorksheetBlockObject {
  const cloned = deepCloneBlock(source);
  const newId = `ws-${cloned.kind.slice(0, 3)}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
  cloned.id = newId;
  cloned.x = x;
  cloned.y = y;
  cloned.createdAt = new Date().toISOString();
  if (layerId) cloned.layerId = layerId;
  if (zOrder !== undefined) cloned.zOrder = zOrder;

  // If pasting a linked graph onto a page that doesn't have that table ID, detach cleanly
  if (cloned.kind === 'graph' && cloned.linkedTableId) {
    const hasTable = existingPageBlocks.some(
      (b) => b.kind === 'data-table' && b.id === cloned.linkedTableId
    );
    if (!hasTable) {
      cloned.linkedTableId = undefined;
    }
  }
  return cloned;
}
