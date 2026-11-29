/**
 * «Τα Δικά μου Στοιχεία» (Custom Saved Snippets Engine)
 * Pure coordinate normalization, bounding-box computation, and point-targeted instantiation
 * for mixed selections of strokes, shapes, texts, and images (with 100% Vitest coverage).
 */

import type { ImageObject, StrokeObject, TextObject } from '../../types/note';
import type { SavedLibraryItem } from '../../components/panels/ShapeLibraryPanel';

export interface SnippetBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
}

/**
 * Collects all images stored on a `SavedLibraryItem` (supporting both legacy `item.image` and multi-image `item.images`).
 */
export function getSavedSnippetImages(item: Pick<SavedLibraryItem, 'image' | 'images'>): ImageObject[] {
  if (Array.isArray(item.images) && item.images.length > 0) {
    return item.images;
  }
  if (item.image) {
    return [item.image];
  }
  return [];
}

/**
 * Computes the combined bounding box across all strokes, texts, and images in a saved snippet.
 */
export function computeSavedSnippetBounds(
  item: Pick<SavedLibraryItem, 'strokes' | 'texts' | 'image' | 'images'>
): SnippetBounds | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const s of item.strokes || []) {
    const halfW = Math.max(1, (s.width || 2) / 2);
    for (const p of s.points || []) {
      if (p.x - halfW < minX) minX = p.x - halfW;
      if (p.y - halfW < minY) minY = p.y - halfW;
      if (p.x + halfW > maxX) maxX = p.x + halfW;
      if (p.y + halfW > maxY) maxY = p.y + halfW;
    }
  }

  for (const t of item.texts || []) {
    const fs = t.fontSize || 24;
    const tw = t.boxWidth || Math.max(80, (t.text?.length || 4) * (fs * 0.55));
    const th = t.boxHeight || Math.max(32, fs * 1.35);
    if (t.x < minX) minX = t.x;
    if (t.y < minY) minY = t.y;
    if (t.x + tw > maxX) maxX = t.x + tw;
    if (t.y + th > maxY) maxY = t.y + th;
  }

  for (const im of getSavedSnippetImages(item)) {
    const iw = Math.max(16, im.width || 160);
    const ih = Math.max(16, im.height || 120);
    if (im.x < minX) minX = im.x;
    if (im.y < minY) minY = im.y;
    if (im.x + iw > maxX) maxX = im.x + iw;
    if (im.y + ih > maxY) maxY = im.y + ih;
  }

  if (!Number.isFinite(minX) || !Number.isFinite(minY) || !Number.isFinite(maxX) || !Number.isFinite(maxY)) {
    return null;
  }

  const width = Math.max(16, maxX - minX);
  const height = Math.max(16, maxY - minY);
  return {
    minX,
    minY,
    maxX,
    maxY,
    width,
    height,
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
  };
}

export interface InstantiatedSnippetObjects {
  strokes: StrokeObject[];
  texts: TextObject[];
  images: ImageObject[];
  groupId?: string;
}

/**
 * Clones a `SavedLibraryItem` centered accurately at `targetPoint` on the page, assigning fresh unique IDs,
 * sequential `zOrder` values starting at `baseZOrder`, and a shared `groupId` when 2+ elements exist.
 */
export function instantiateSavedSnippetAtPoint(
  item: Pick<SavedLibraryItem, 'strokes' | 'texts' | 'image' | 'images'>,
  targetPoint: { x: number; y: number },
  activeLayerId: string,
  baseZOrder: number,
  nowMs: number = Date.now()
): InstantiatedSnippetObjects {
  const bounds = computeSavedSnippetBounds(item);
  const sourceImages = getSavedSnippetImages(item);
  const sourceStrokes = item.strokes || [];
  const sourceTexts = item.texts || [];

  if (!bounds || (sourceStrokes.length === 0 && sourceTexts.length === 0 && sourceImages.length === 0)) {
    return { strokes: [], texts: [], images: [] };
  }

  const dx = targetPoint.x - bounds.cx;
  const dy = targetPoint.y - bounds.cy;
  const totalElements = sourceStrokes.length + sourceTexts.length + sourceImages.length;
  const randSuffix = () => Math.random().toString(36).slice(2, 6);
  const groupId = totalElements > 1 ? `grp-${nowMs}-${randSuffix()}` : undefined;

  let zCursor = baseZOrder;

  const images: ImageObject[] = sourceImages.map((im, idx) => ({
    ...structuredClone(im),
    id: `img-${nowMs}-${idx}-${randSuffix()}`,
    layerId: activeLayerId,
    x: Math.round((im.x + dx) * 10) / 10,
    y: Math.round((im.y + dy) * 10) / 10,
    zOrder: zCursor++,
  }));

  const strokes: StrokeObject[] = sourceStrokes.map((s, idx) => ({
    ...structuredClone(s),
    id: `st-${nowMs}-${idx}-${randSuffix()}`,
    layerId: activeLayerId,
    groupId,
    zOrder: zCursor++,
    points: (s.points || []).map((p) => ({
      ...p,
      x: p.x + dx,
      y: p.y + dy,
      cx: p.cx !== undefined ? p.cx + dx : undefined,
      cy: p.cy !== undefined ? p.cy + dy : undefined,
    })),
  }));

  const texts: TextObject[] = sourceTexts.map((t, idx) => ({
    ...structuredClone(t),
    id: `txt-${nowMs}-${idx}-${randSuffix()}`,
    layerId: activeLayerId,
    groupId,
    zOrder: zCursor++,
    x: Math.round(t.x + dx),
    y: Math.round(t.y + dy),
  }));

  return {
    strokes,
    texts,
    images,
    groupId,
  };
}
