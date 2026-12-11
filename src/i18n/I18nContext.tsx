import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  ACTIVE_LOCALES,
  AppLocale,
  detectInitialLocale,
  getTutorialVideoLocale,
  LOCALE_STORAGE_KEY,
} from './types';
import { registerCanvasDictTranslator, syncCanvasLocale } from './canvasLocale';

export interface LocaleDictionaryModule {
  dict: Readonly<Record<string, string>>;
  translatePattern?: (raw: string) => string | null;
}

/**
 * Per-language dynamic lazy loaders (Vite code-splitting).
 * - Greek ('el') loads 0 KB of translations.
 * - Each non-Greek language loads ONLY its own separate chunk on demand.
 */
const LOCALE_LOADERS: Partial<Record<Exclude<AppLocale, 'el'>, () => Promise<LocaleDictionaryModule>>> = {
  en: async () => {
    const mod = await import('./dictionaries/en');
    return { dict: mod.EN_UI_DICT, translatePattern: mod.translatePatternToEn };
  },
  // Future languages plug in here as isolated lazy chunks:
  // de: async () => { const mod = await import('./dictionaries/de'); return { dict: mod.DE_UI_DICT, translatePattern: mod.translatePatternToDe }; },
  // fr: async () => { const mod = await import('./dictionaries/fr'); return { dict: mod.FR_UI_DICT, translatePattern: mod.translatePatternToFr }; },
};

const loadedLocaleCache = new Map<AppLocale, LocaleDictionaryModule>();

async function ensureLocaleLoaded(locale: AppLocale): Promise<LocaleDictionaryModule | null> {
  if (locale === 'el') return null;
  const cached = loadedLocaleCache.get(locale);
  if (cached) return cached;
  const loader = LOCALE_LOADERS[locale] || LOCALE_LOADERS.en;
  if (!loader) return null;
  const mod = await loader();
  loadedLocaleCache.set(locale, mod);
  return mod;
}

export interface I18nContextValue {
  locale: AppLocale;
  setLocale: (next: AppLocale) => void;
  isGreek: boolean;
  tutorialVideoLocale: 'el' | 'en';
  /** Translate a Greek UI string into the active locale (zero-overhead passthrough when 'el'). */
  t: (elText: string, enOverride?: string) => string;
}

const I18nContext = createContext<I18nContextValue>({
  locale: 'el',
  setLocale: () => {},
  isGreek: true,
  tutorialVideoLocale: 'el',
  t: (elText) => elText,
});

export function translateUiString(
  elText: string,
  locale: AppLocale,
  enOverride?: string,
  mod?: LocaleDictionaryModule | null
): string {
  if (locale === 'el' || !elText) return elText;
  if (enOverride) return enOverride;

  const activeMod = mod ?? loadedLocaleCache.get(locale) ?? loadedLocaleCache.get('en');
  if (!activeMod) return elText;

  // Normalize multiline JSX whitespace so wrapped text nodes match exact dictionary keys
  const normalized = elText.replace(/\s+/g, ' ').trim();
  if (!normalized) return elText;

  const exact = activeMod.dict[normalized];
  if (exact) {
    const lead = elText.match(/^\s*/)?.[0] || '';
    const trail = elText.match(/\s*$/)?.[0] || '';
    return `${lead}${exact}${trail}`;
  }

  if (activeMod.translatePattern) {
    const patterned = activeMod.translatePattern(normalized);
    if (patterned) {
      const lead = elText.match(/^\s*/)?.[0] || '';
      const trail = elText.match(/\s*$/)?.[0] || '';
      return `${lead}${patterned}${trail}`;
    }
  }

  // Fallback: unwrap leading/trailing punctuation/brackets around a Greek core phrase
  const wrapMatch = normalized.match(
    /^([+•·—\-:()[\]«»"'→←↔↑↓\s]+)?(.*[Α-Ωα-ωΆ-Ώά-ώ].*?)([+•·—\-:()[\]«»"'→←↔↑↓\s]+)?$/
  );
  if (wrapMatch) {
    const pre = wrapMatch[1] || '';
    const core = (wrapMatch[2] || '').trim();
    const post = wrapMatch[3] || '';
    if (core && core !== normalized) {
      const coreExact =
        activeMod.dict[core] || (activeMod.translatePattern ? activeMod.translatePattern(core) : null);
      if (coreExact) {
        const lead = elText.match(/^\s*/)?.[0] || '';
        const trail = elText.match(/\s*$/)?.[0] || '';
        return `${lead}${pre}${coreExact}${post}${trail}`;
      }
    }
  }

  return elText;
}

registerCanvasDictTranslator((elText, loc) => translateUiString(elText, loc));

// WeakMaps store original Greek text/attributes AND the last string written by i18n,
// so whenever React dynamically updates a node (e.g. 'Επισκέπτης' -> 'Πλάνο ULTRA'),
// we detect `val !== lastTranslated` and translate the NEW React value instead of stale cache!
const originalTextMap = new WeakMap<Text, string>();
const lastTranslatedTextMap = new WeakMap<Text, string>();
const originalAttrMap = new WeakMap<Element, Record<string, string>>();
const lastTranslatedAttrMap = new WeakMap<Element, Record<string, string>>();
const GREEK_CHAR_RE = /[Α-Ωα-ωΆ-Ώά-ώ]/;
const TRANSLATABLE_ATTRS = ['title', 'aria-label', 'placeholder'] as const;

function shouldSkipElement(el: Element | null): boolean {
  if (!el) return true;
  const tag = el.tagName.toUpperCase();
  if (
    tag === 'SCRIPT' ||
    tag === 'STYLE' ||
    tag === 'CANVAS' ||
    tag === 'TEXTAREA' ||
    tag === 'CODE' ||
    tag === 'PRE'
  ) {
    return true;
  }
  if (el.getAttribute('contenteditable') === 'true' || el.getAttribute('data-no-i18n') === 'true') {
    return true;
  }
  if (el.closest('[contenteditable="true"], [data-no-i18n="true"], .katex')) {
    return true;
  }
  return false;
}

function applyLocaleToNode(
  root: Node,
  locale: AppLocale,
  mod: LocaleDictionaryModule | null
): void {
  if (locale === 'el') {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let node: Node | null = walker.currentNode;
    while (node) {
      if (node.nodeType === Node.TEXT_NODE) {
        const textNode = node as Text;
        const lastWritten = lastTranslatedTextMap.get(textNode);
        const orig = originalTextMap.get(textNode);
        // Only restore `orig` if the DOM still holds our translated value (haven't been mutated by React since)
        if (orig !== undefined && (lastWritten === undefined || textNode.nodeValue === lastWritten)) {
          if (textNode.nodeValue !== orig) {
            textNode.nodeValue = orig;
          }
        }
        lastTranslatedTextMap.delete(textNode);
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        const el = node as Element;
        const origAttrs = originalAttrMap.get(el);
        const writtenAttrs = lastTranslatedAttrMap.get(el);
        if (origAttrs) {
          for (const attr of TRANSLATABLE_ATTRS) {
            const origVal = origAttrs[attr];
            const lastVal = writtenAttrs?.[attr];
            if (origVal !== undefined && (lastVal === undefined || el.getAttribute(attr) === lastVal)) {
              if (el.getAttribute(attr) !== origVal) {
                el.setAttribute(attr, origVal);
              }
            }
          }
        }
        lastTranslatedAttrMap.delete(el);
      }
      node = walker.nextNode();
    }
    return;
  }

  if (!mod) return;

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let node: Node | null = walker.currentNode;
  while (node) {
    if (node.nodeType === Node.TEXT_NODE) {
      const textNode = node as Text;
      const parent = textNode.parentElement;
      if (parent && !shouldSkipElement(parent)) {
        const val = textNode.nodeValue || '';
        const lastWritten = lastTranslatedTextMap.get(textNode);
        if (lastWritten !== undefined && val !== lastWritten) {
          // React dynamically mutated this Text node (e.g. 'Επισκέπτης' -> 'Πλάνο ULTRA' or 'Κανένα' -> '100%')
          if (GREEK_CHAR_RE.test(val)) {
            originalTextMap.set(textNode, val);
          } else {
            originalTextMap.delete(textNode);
            lastTranslatedTextMap.delete(textNode);
          }
        } else if (lastWritten === undefined && GREEK_CHAR_RE.test(val)) {
          originalTextMap.set(textNode, val);
        }
        const orig = originalTextMap.get(textNode);
        if (orig && GREEK_CHAR_RE.test(orig)) {
          const next = translateUiString(orig, locale, undefined, mod);
          lastTranslatedTextMap.set(textNode, next);
          if (next !== val) {
            textNode.nodeValue = next;
          }
        }
      }
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as Element;
      if (!shouldSkipElement(el)) {
        for (const attr of TRANSLATABLE_ATTRS) {
          const cur = el.getAttribute(attr);
          if (!cur) continue;
          let store = originalAttrMap.get(el);
          let writtenStore = lastTranslatedAttrMap.get(el);
          const lastWritten = writtenStore?.[attr];
          if (lastWritten !== undefined && cur !== lastWritten) {
            if (GREEK_CHAR_RE.test(cur)) {
              if (!store) {
                store = {};
                originalAttrMap.set(el, store);
              }
              store[attr] = cur;
            } else {
              if (store) delete store[attr];
              if (writtenStore) delete writtenStore[attr];
            }
          } else if (lastWritten === undefined && GREEK_CHAR_RE.test(cur)) {
            if (!store) {
              store = {};
              originalAttrMap.set(el, store);
            }
            store[attr] = cur;
          }
          const origAttr = store?.[attr];
          if (origAttr && GREEK_CHAR_RE.test(origAttr)) {
            const next = translateUiString(origAttr, locale, undefined, mod);
            if (!writtenStore) {
              writtenStore = {};
              lastTranslatedAttrMap.set(el, writtenStore);
            }
            writtenStore[attr] = next;
            if (next !== cur) {
              el.setAttribute(attr, next);
            }
          }
        }
      }
    }
    node = walker.nextNode();
  }
}

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [locale, setLocaleState] = useState<AppLocale>(() => detectInitialLocale());
  const [activeMod, setActiveMod] = useState<LocaleDictionaryModule | null>(() =>
    locale === 'el' ? null : loadedLocaleCache.get(locale) || null
  );

  const setLocale = useCallback((next: AppLocale) => {
    const resolved: AppLocale = ACTIVE_LOCALES.includes(next) ? next : 'en';
    setLocaleState(resolved);
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, resolved);
    } catch {
      // ignore storage errors
    }
  }, []);

  // Lazy-load active locale dictionary chunk on demand (0 KB loaded when 'el')
  useEffect(() => {
    let cancelled = false;
    if (locale === 'el') {
      setActiveMod(null);
      return;
    }
    const cached = loadedLocaleCache.get(locale);
    if (cached) {
      setActiveMod(cached);
      return;
    }
    void ensureLocaleLoaded(locale).then((mod) => {
      if (!cancelled) {
        setActiveMod(mod);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('eb-locale-change', { detail: { locale } }));
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [locale]);

  useEffect(() => {
    syncCanvasLocale(locale);
    if (typeof document === 'undefined') return;
    document.documentElement.lang = locale;
    document.title =
      locale === 'el'
        ? 'ExplainBoards — Διαδραστικός Πίνακας & Σημειώσεις STEM'
        : 'ExplainBoards — Interactive STEM Whiteboard & Notes';
  }, [locale]);

  // Zero-overhead DOM sync: runs ONLY when locale !== 'el' (and once on switch back to 'el' to restore).
  useEffect(() => {
    if (typeof document === 'undefined' || !document.body) return;
    if (locale !== 'el' && !activeMod) return;

    applyLocaleToNode(document.body, locale, activeMod);

    if (locale === 'el') return;

    let rafId = 0;
    const pendingRoots = new Set<Node>();
    const flush = () => {
      rafId = 0;
      pendingRoots.forEach((n) => {
        if (document.body.contains(n)) {
          applyLocaleToNode(n, locale, activeMod);
        }
      });
      pendingRoots.clear();
    };

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === 'childList') {
          m.addedNodes.forEach((n) => {
            if (n.nodeType === Node.ELEMENT_NODE || n.nodeType === Node.TEXT_NODE) {
              pendingRoots.add(n.nodeType === Node.TEXT_NODE && n.parentNode ? n.parentNode : n);
            }
          });
        } else if (m.type === 'characterData' && m.target.parentNode) {
          pendingRoots.add(m.target.parentNode);
        }
      }
      if (pendingRoots.size > 0 && !rafId) {
        rafId = window.requestAnimationFrame(flush);
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    return () => {
      observer.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [locale, activeMod]);

  const t = useCallback(
    (elText: string, enOverride?: string) => translateUiString(elText, locale, enOverride, activeMod),
    [locale, activeMod]
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale,
      isGreek: locale === 'el',
      tutorialVideoLocale: getTutorialVideoLocale(locale),
      t,
    }),
    [locale, setLocale, t]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
