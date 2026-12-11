import { useEffect, useState } from 'react';
import type { MindMapLibraryItem } from '../data/mindMapsCatalog';
import type { StickerCatalogItem } from '../data/stickersCatalog';
import {
  getStickerNormalizedHaystack,
  matchesGreekSearchTokens,
  normalizeGreekText,
  scoreMindMapItemSearch,
} from '../utils/greekSearchHelpers';
import {
  getLocalizedStemVectorUrl,
  hasBakedGreekRasterText,
} from './manifests/greekBakedRasterAssets';
import type { AppLocale } from './types';

export { getLocalizedStemVectorUrl, hasBakedGreekRasterText };

export interface ShapeLibraryLocaleDict {
  titles: Readonly<Record<string, string>>;
  chapters: Readonly<Record<string, string>>;
  tags: Readonly<Record<string, string>>;
}

const SHAPE_LIB_LOADERS: Partial<
  Record<Exclude<AppLocale, 'el'>, () => Promise<ShapeLibraryLocaleDict>>
> = {
  en: async () => {
    const mod = await import('./dictionaries/en/shapeLibraryCatalog.en');
    return {
      titles: mod.EN_SHAPE_LIB_TITLES,
      chapters: mod.EN_SHAPE_LIB_CHAPTERS,
      tags: mod.EN_SHAPE_LIB_TAGS,
    };
  },
  // Future locales (de, fr, es) plug in here as isolated lazy chunks
};

const cachedShapeLibDicts = new Map<AppLocale, ShapeLibraryLocaleDict>();

export function useShapeLibraryLocaleCatalog(locale: AppLocale): ShapeLibraryLocaleDict | null {
  const [dict, setDict] = useState<ShapeLibraryLocaleDict | null>(() =>
    locale === 'el' ? null : cachedShapeLibDicts.get(locale) || cachedShapeLibDicts.get('en') || null
  );

  useEffect(() => {
    let cancelled = false;
    if (locale === 'el') {
      setDict(null);
      return;
    }
    const existing = cachedShapeLibDicts.get(locale);
    if (existing) {
      setDict(existing);
      return;
    }
    const loader = SHAPE_LIB_LOADERS[locale] || SHAPE_LIB_LOADERS.en;
    if (!loader) return;
    void loader().then((loaded) => {
      cachedShapeLibDicts.set(locale, loaded);
      if (!cancelled) {
        setDict(loaded);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [locale]);

  return dict;
}

export function localizeCatalogTitle(
  title: string,
  locale: AppLocale,
  dict: ShapeLibraryLocaleDict | null
): string {
  if (locale === 'el' || !dict || !title) return title;
  const trimmed = title.trim();
  if (dict.titles[trimmed]) return dict.titles[trimmed];
  // Handle slight punctuation/decimal variations on saved favorites (e.g. "0,9 N" vs "0.9 N")
  const dotVariant = trimmed.replace(/(\d),(\d)/g, '$1.$2');
  if (dict.titles[dotVariant]) return dict.titles[dotVariant];
  return title;
}

export function localizeCatalogChapter(
  chapterTitle: string,
  locale: AppLocale,
  dict: ShapeLibraryLocaleDict | null
): string {
  if (locale === 'el' || !dict || !chapterTitle) return chapterTitle;
  return dict.chapters[chapterTitle.trim()] || chapterTitle;
}

export function localizeCatalogTag(
  tag: string,
  locale: AppLocale,
  dict: ShapeLibraryLocaleDict | null
): string {
  if (locale === 'el' || !dict || !tag) return tag;
  return dict.tags[tag.trim()] || dict.tags[tag.trim().toLowerCase()] || tag;
}

const GRADE_TO_EN: Readonly<Record<string, string>> = {
  "Ε' Δημοτικού": 'Grade 5',
  "ΣΤ' Δημοτικού": 'Grade 6',
  "Α' Γυμνασίου": 'Grade 7',
  "Α' Γυμν.": 'Grade 7',
  "Β' Γυμνασίου": 'Grade 8',
  "Β' Γυμν.": 'Grade 8',
  "Γ' Γυμνασίου": 'Grade 9',
  "Γ' Γυμν.": 'Grade 9',
  "Α' Λυκείου": 'Grade 10',
  "Α' Λυκ.": 'Grade 10',
  "Β' Λυκείου": 'Grade 11',
  "Β' Λυκ.": 'Grade 11',
  "Γ' Λυκείου": 'Grade 12',
  "Γ' Λυκ.": 'Grade 12',
};

export function localizeGradeText(grade: string, locale: AppLocale): string {
  if (locale === 'el' || !grade) return grade;
  const compact = grade.replace(' Γυμνασίου', ' Γυμν.').replace(' Λυκείου', ' Λυκ.');
  return GRADE_TO_EN[grade] || GRADE_TO_EN[compact] || compact;
}

export function localizeChapterCode(chapter: string, locale: AppLocale): string {
  if (locale === 'el' || !chapter) return chapter;
  return chapter
    .replace(/^Κεφ\.\s*2\s*\(Οικολογία\)$/, 'Ch. 2 (Ecology)')
    .replace(/^Κεφ\.\s*/, 'Ch. ')
    .replace(/^Εν\.\s*/, 'Unit ')
    .replace(/^Τεύχος\s*Β[΄']?$/, 'Vol. B')
    .replace(/^Γεωγρ\.\s*ΣΤ[΄']?$/, 'Geog. 6')
    .replace(/^Α(\d)/, 'A$1')
    .replace(/^Β(\d)/, 'B$1')
    .replace(/^Γ(\d)/, 'C$1')
    .replace(/^Α\.(\d)/, 'A.$1')
    .replace(/^Β\.(\d)/, 'B.$1')
    .replace(/^Γ\.(\d)/, 'C.$1');
}

export function localizeGradeAndChapterBadge(
  grade: string,
  chapter: string,
  locale: AppLocale
): string {
  if (locale === 'el') {
    return `${grade.replace(' Γυμνασίου', ' Γυμν.').replace(' Λυκείου', ' Λυκ.')} • ${chapter}`;
  }
  return `${localizeGradeText(grade, locale)} • ${localizeChapterCode(chapter, locale)}`;
}

function scoreEnglishTokens(haystackLower: string, titleLower: string, rawQuery: string): number {
  const tokens = rawQuery
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.length === 0) return 0;
  let score = 0;
  for (const tok of tokens) {
    if (!haystackLower.includes(tok)) return 0;
    score += titleLower.includes(tok) ? 12 : 5;
  }
  if (titleLower.startsWith(tokens[0])) score += 8;
  return score;
}

export function scoreLocalizedScienceSearch(
  item: MindMapLibraryItem,
  rawQuery: string,
  qNorm: string,
  locale: AppLocale,
  dict: ShapeLibraryLocaleDict | null
): number {
  const greekScore = scoreMindMapItemSearch(item, qNorm);
  if (locale === 'el' || !dict) return greekScore;

  const enTitle = localizeCatalogTitle(item.title, locale, dict).toLowerCase();
  const enChap = localizeCatalogChapter(item.chapterTitle, locale, dict).toLowerCase();
  const enTags = item.tags.map((t) => localizeCatalogTag(t, locale, dict).toLowerCase()).join(' ');
  const enGrade = localizeGradeText(item.grade, locale).toLowerCase();
  const hay = `${enTitle} ${enChap} ${enTags} ${enGrade} ${(item.englishKey || '').toLowerCase()}`;
  const enScore = scoreEnglishTokens(hay, enTitle, rawQuery);
  return Math.max(greekScore, enScore);
}

export function matchesLocalizedStickerSearch(
  item: StickerCatalogItem,
  rawQuery: string,
  qNorm: string,
  locale: AppLocale,
  dict: ShapeLibraryLocaleDict | null
): boolean {
  if (matchesGreekSearchTokens(getStickerNormalizedHaystack(item), qNorm)) return true;
  if (locale === 'el' || !dict) return false;

  const enTitle = localizeCatalogTitle(item.title, locale, dict).toLowerCase();
  const enTags = item.tags.map((t) => localizeCatalogTag(t, locale, dict).toLowerCase()).join(' ');
  const hay = `${enTitle} ${enTags} ${item.id.toLowerCase()} ${item.iconifyId.toLowerCase()}`;
  return scoreEnglishTokens(hay, enTitle, rawQuery) > 0;
}

export function matchesLocalizedFavoriteSearch(
  item: { title: string; tags?: string[] },
  rawQuery: string,
  qNorm: string,
  locale: AppLocale,
  dict: ShapeLibraryLocaleDict | null
): boolean {
  const greekHay = normalizeGreekText(`${item.title} ${(item.tags || []).join(' ')}`);
  if (matchesGreekSearchTokens(greekHay, qNorm)) return true;
  if (locale === 'el' || !dict) return false;

  const enTitle = localizeCatalogTitle(item.title, locale, dict).toLowerCase();
  const enTags = (item.tags || [])
    .map((t) => localizeCatalogTag(t, locale, dict).toLowerCase())
    .join(' ');
  return scoreEnglishTokens(`${enTitle} ${enTags}`, enTitle, rawQuery) > 0;
}
