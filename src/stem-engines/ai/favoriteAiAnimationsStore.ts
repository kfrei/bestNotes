import type { GeneratedAiAnimation } from './aiAnimationGenerator';

export interface SavedFavoriteAiAnimation extends GeneratedAiAnimation {
  id: string;
  savedAt: string;
}

const STORAGE_KEY = 'explainboards_favorite_ai_animations_v1';
const MAX_FAVORITES = 30;

export function loadFavoriteAiAnimations(): SavedFavoriteAiAnimation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedFavoriteAiAnimation =>
        Boolean(item && typeof item.id === 'string' && typeof item.title === 'string' && typeof item.htmlDoc === 'string')
    );
  } catch {
    return [];
  }
}

function persistFavoriteAiAnimations(items: SavedFavoriteAiAnimation[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_FAVORITES)));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function findFavoriteAnimationMatch(
  items: SavedFavoriteAiAnimation[],
  animation: GeneratedAiAnimation
): SavedFavoriteAiAnimation | undefined {
  return items.find((f) => f.htmlDoc === animation.htmlDoc);
}

export function toggleFavoriteAiAnimation(
  animation: GeneratedAiAnimation
): { favorites: SavedFavoriteAiAnimation[]; isNowFavorite: boolean } {
  const existing = loadFavoriteAiAnimations();
  const match = findFavoriteAnimationMatch(existing, animation);
  if (match) {
    const next = existing.filter((f) => f.id !== match.id);
    persistFavoriteAiAnimations(next);
    return { favorites: next, isNowFavorite: false };
  }
  const entry: SavedFavoriteAiAnimation = {
    ...animation,
    id: `fav-anim-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    savedAt: new Date().toISOString(),
  };
  const next = [entry, ...existing].slice(0, MAX_FAVORITES);
  persistFavoriteAiAnimations(next);
  return { favorites: next, isNowFavorite: true };
}

export function removeFavoriteAiAnimationById(id: string): SavedFavoriteAiAnimation[] {
  const next = loadFavoriteAiAnimations().filter((f) => f.id !== id);
  persistFavoriteAiAnimations(next);
  return next;
}
