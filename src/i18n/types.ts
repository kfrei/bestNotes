export type AppLocale = 'el' | 'en' | 'de' | 'fr';

export interface LocaleOption {
  code: AppLocale;
  shortLabel: string;
  nativeLabel: string;
  available: boolean;
}

export const LOCALE_OPTIONS: readonly LocaleOption[] = [
  { code: 'el', shortLabel: 'ΕΛ', nativeLabel: 'Ελληνικά', available: true },
  { code: 'en', shortLabel: 'EN', nativeLabel: 'English', available: true },
  { code: 'de', shortLabel: 'DE', nativeLabel: 'Deutsch', available: false },
  { code: 'fr', shortLabel: 'FR', nativeLabel: 'Français', available: false },
];

export const ACTIVE_LOCALES: readonly AppLocale[] = ['el', 'en'];

export const LOCALE_STORAGE_KEY = 'explainboards_locale_v1';

/**
 * Tutorial videos rule:
 * - Greek ('el') shows the Greek narrated videos.
 * - English ('en') and all other non-Greek languages ('de', 'fr', ...) show the English narrated videos.
 */
export function getTutorialVideoLocale(locale: AppLocale): 'el' | 'en' {
  return locale === 'el' ? 'el' : 'en';
}

export function detectInitialLocale(): AppLocale {
  if (typeof window === 'undefined') return 'el';
  try {
    const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved === 'el' || saved === 'en' || saved === 'de' || saved === 'fr') {
      return ACTIVE_LOCALES.includes(saved) ? saved : 'en';
    }
    const navLang = (
      (navigator.languages && navigator.languages[0]) ||
      navigator.language ||
      'el'
    ).toLowerCase();
    if (navLang.startsWith('el')) return 'el';
    return 'en';
  } catch {
    return 'el';
  }
}
