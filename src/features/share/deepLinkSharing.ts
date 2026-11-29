/**
 * Shareable Deep Links (`?showcase=...` & `?video=...`) for Public Showcase Notes & Tutorial Videos.
 * Pure helpers (zero React/Firebase dependencies) so they can be unit-tested directly with Vitest.
 */

import type { Notebook } from '../../types/note';
import { isShowcaseNotebook, normalizeShowcaseTitle } from '../../services/storage/publicShowcaseLogic';
import {
  TUTORIAL_VIDEOS_CATALOG,
  getTutorialVideoById,
  resolveNotebookTutorialVideo,
  type TutorialVideoId,
} from '../tutorials/tutorialVideosCatalog';

const GREEK_TO_LATIN_MAP: Readonly<Record<string, string>> = {
  α: 'a',
  β: 'v',
  γ: 'g',
  δ: 'd',
  ε: 'e',
  ζ: 'z',
  η: 'i',
  θ: 'th',
  ι: 'i',
  κ: 'k',
  λ: 'l',
  μ: 'm',
  ν: 'n',
  ξ: 'x',
  ο: 'o',
  π: 'p',
  ρ: 'r',
  σ: 's',
  ς: 's',
  τ: 't',
  υ: 'y',
  φ: 'f',
  χ: 'ch',
  ψ: 'ps',
  ω: 'o',
};

/**
 * Converts any Greek/Latin title into a clean ELOT-743 URL-safe ASCII slug
 * (e.g. `Διαφορά Δυναμικού` -> `diafora-dynamikou`, `Η Φωτοσύνθεση` -> `i-fotosynthesi`).
 */
export function slugifyGreekOrLatinTitle(raw: string): string {
  const normalized = (raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/ου/g, 'ou')
    .replace(/μπ/g, 'mp')
    .replace(/ντ/g, 'nt')
    .replace(/γκ/g, 'gk')
    .replace(/γγ/g, 'ng')
    .replace(/τσ/g, 'ts')
    .replace(/τζ/g, 'tz');

  let transliterated = '';
  for (const ch of normalized) {
    if (GREEK_TO_LATIN_MAP[ch] !== undefined) {
      transliterated += GREEK_TO_LATIN_MAP[ch];
    } else {
      transliterated += ch;
    }
  }

  return transliterated
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Produces a clean, memorable slug for any Public Showcase notebook:
 * - Tutorial notebooks use their exact tutorial id (`nomos-hooke`, `diafora-dynamikou`, `kyklos-nerou`)
 * - Other showcase notebooks use their clean transliterated title slug (fallback to `nb.id`)
 */
export function buildShowcaseShareSlug(
  nb: Pick<Notebook, 'id' | 'title' | 'tutorialVideoId'>
): string {
  const linkedVideo = resolveNotebookTutorialVideo(nb);
  if (linkedVideo) {
    return linkedVideo.id;
  }
  const titleSlug = slugifyGreekOrLatinTitle(nb.title || '');
  return titleSlug || nb.id;
}

function resolveCanonicalOrigin(explicitOrigin?: string): string {
  if (explicitOrigin) return explicitOrigin.replace(/\/+$/, '');
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, '');
  }
  return 'https://explainboards.web.app';
}

export function buildShowcaseShareUrl(
  nb: Pick<Notebook, 'id' | 'title' | 'tutorialVideoId'>,
  explicitOrigin?: string
): string {
  const base = resolveCanonicalOrigin(explicitOrigin);
  const slug = buildShowcaseShareSlug(nb);
  return `${base}/?showcase=${encodeURIComponent(slug)}`;
}

export function buildVideoShareUrl(
  videoId: TutorialVideoId | string,
  explicitOrigin?: string
): string {
  const base = resolveCanonicalOrigin(explicitOrigin);
  return `${base}/?video=${encodeURIComponent(videoId)}`;
}

export interface ParsedDeepLinkParams {
  showcaseParam: string | null;
  videoParam: TutorialVideoId | null;
  liveParam: string | null;
}

export function parseInitialDeepLinkParams(search?: string): ParsedDeepLinkParams {
  try {
    const rawSearch =
      typeof search === 'string'
        ? search
        : typeof window !== 'undefined'
        ? window.location.search
        : '';
    if (!rawSearch) {
      return { showcaseParam: null, videoParam: null, liveParam: null };
    }
    const params = new URLSearchParams(rawSearch);
    const rawShowcase = (params.get('showcase') || params.get('note') || '').trim();
    const rawVideo = (params.get('video') || '').trim();
    const rawLive = (params.get('live') || '').trim();

    let resolvedVideo: TutorialVideoId | null = null;
    if (rawVideo) {
      const direct = getTutorialVideoById(rawVideo);
      if (direct) {
        resolvedVideo = direct.id;
      } else {
        const rawSlug = slugifyGreekOrLatinTitle(rawVideo);
        const bySlug = TUTORIAL_VIDEOS_CATALOG.find(
          (v) => v.id === rawSlug || slugifyGreekOrLatinTitle(v.shortTitle) === rawSlug
        );
        if (bySlug) resolvedVideo = bySlug.id;
      }
    }

    return {
      showcaseParam: rawShowcase || null,
      videoParam: resolvedVideo,
      liveParam: rawLive || null,
    };
  } catch {
    return { showcaseParam: null, videoParam: null, liveParam: null };
  }
}

/**
 * Resolves `?showcase=<param>` against loaded notebooks (prioritizing Public Showcase notebooks).
 * Matches by exact ID, tutorial video ID, transliterated slug, or normalized Greek title.
 */
export function resolveShowcaseNotebookFromParam(
  showcaseParam: string | null | undefined,
  notebooks: readonly Notebook[]
): Notebook | null {
  const raw = (showcaseParam || '').trim();
  if (!raw || notebooks.length === 0) return null;

  const showcaseOnly = notebooks.filter((nb) => isShowcaseNotebook(nb));
  if (showcaseOnly.length === 0) return null;

  const lowerRaw = raw.toLowerCase();
  const normGreekRaw = normalizeShowcaseTitle(raw);
  const slugRaw = slugifyGreekOrLatinTitle(raw);

  // 1. Exact ID match (with or without `showcase-` / `showcase-tutorial-` prefix)
  const byId = showcaseOnly.find(
    (nb) =>
      nb.id.toLowerCase() === lowerRaw ||
      nb.id.toLowerCase() === `showcase-${lowerRaw}` ||
      nb.id.toLowerCase() === `showcase-tutorial-${lowerRaw}`
  );
  if (byId) return byId;

  // 2. Match via linked tutorial video id (e.g. `?showcase=nomos-hooke` or `?showcase=kyklos-nerou`)
  const byVideo = showcaseOnly.find((nb) => {
    const vid = resolveNotebookTutorialVideo(nb);
    return Boolean(vid && (vid.id === lowerRaw || vid.id === slugRaw));
  });
  if (byVideo) return byVideo;

  // 3. Match via normalized Greek title or transliterated Latin slug
  const byTitleOrSlug = showcaseOnly.find((nb) => {
    const normTitle = normalizeShowcaseTitle(nb.title || '');
    if (normTitle && normTitle === normGreekRaw) return true;
    const nbSlug = slugifyGreekOrLatinTitle(nb.title || '');
    return Boolean(nbSlug && slugRaw && nbSlug === slugRaw);
  });
  if (byTitleOrSlug) return byTitleOrSlug;

  return null;
}

export async function copyShareUrlToClipboard(url: string): Promise<boolean> {
  if (!url) return false;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
      return true;
    }
  } catch {
    // Fallback below for older iOS WebKit / non-HTTPS local preview
  }

  try {
    if (typeof document === 'undefined') return false;
    const ta = document.createElement('textarea');
    ta.value = url;
    ta.setAttribute('readonly', 'true');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    ta.style.pointerEvents = 'none';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

export function clearDeepLinkParamsFromUrl(): void {
  try {
    if (typeof window === 'undefined' || !window.history?.replaceState) return;
    const url = new URL(window.location.href);
    const hadParams =
      url.searchParams.has('showcase') ||
      url.searchParams.has('note') ||
      url.searchParams.has('video');
    if (!hadParams) return;
    url.searchParams.delete('showcase');
    url.searchParams.delete('note');
    url.searchParams.delete('video');
    const nextSearch = url.searchParams.toString();
    const cleanUrl = `${url.pathname}${nextSearch ? `?${nextSearch}` : ''}${url.hash}`;
    window.history.replaceState({}, '', cleanUrl);
  } catch {
    // ignore
  }
}
