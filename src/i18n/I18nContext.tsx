import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  ACTIVE_LOCALES,
  AppLocale,
  detectInitialLocale,
  getTutorialVideoLocale,
  LOCALE_STORAGE_KEY,
} from './types';
import { EN_UI_DICT, translatePatternToEn } from './dictionaries/en';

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

export function translateUiString(elText: string, locale: AppLocale, enOverride?: string): string {
  if (locale === 'el' || !elText) return elText;
  if (enOverride) return enOverride;
  const trimmed = elText.trim();
  const exact = EN_UI_DICT[trimmed];
  if (exact) {
    // Preserve leading/trailing whitespace if present
    if (trimmed.length === elText.length) return exact;
    return elText.replace(trimmed, exact);
  }
  const patterned = translatePatternToEn(trimmed);
  if (patterned) {
    if (trimmed.length === elText.length) return patterned;
    return elText.replace(trimmed, patterned);
  }
  return elText;
}

// WeakMaps store original Greek text/attributes so switching EN -> EL restores 100% faithfully with 0 reload.
const originalTextMap = new WeakMap<Text, string>();
const originalAttrMap = new WeakMap<Element, Record<string, string>>();
const GREEK_CHAR_RE = /[Α-Ωα-ωΆ-Ώά-ώ]/;
const TRANSLATABLE_ATTRS = ['title', 'aria-label', 'placeholder'] as const;

function shouldSkipElement(el: Element | null): boolean {
  if (!el) return true;
  const tag = el.tagName;
  if (
    tag === 'SCRIPT' ||
    tag === 'STYLE' ||
    tag === 'CANVAS' ||
    tag === 'SVG' ||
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

function applyLocaleToNode(root: Node, locale: AppLocale): void {
  if (locale === 'el') {
    // Restore any previously translated text nodes & attributes back to original Greek
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let node: Node | null = walker.currentNode;
    while (node) {
      if (node.nodeType === Node.TEXT_NODE) {
        const orig = originalTextMap.get(node as Text);
        if (orig !== undefined && node.nodeValue !== orig) {
          node.nodeValue = orig;
        }
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        const el = node as Element;
        const origAttrs = originalAttrMap.get(el);
        if (origAttrs) {
          for (const attr of TRANSLATABLE_ATTRS) {
            if (origAttrs[attr] !== undefined && el.getAttribute(attr) !== origAttrs[attr]) {
              el.setAttribute(attr, origAttrs[attr]);
            }
          }
        }
      }
      node = walker.nextNode();
    }
    return;
  }

  // Non-Greek locale: translate matching Greek UI strings & attributes cleanly
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let node: Node | null = walker.currentNode;
  while (node) {
    if (node.nodeType === Node.TEXT_NODE) {
      const parent = node.parentElement;
      if (parent && !shouldSkipElement(parent)) {
        const val = node.nodeValue || '';
        if (GREEK_CHAR_RE.test(val)) {
          if (!originalTextMap.has(node as Text)) {
            originalTextMap.set(node as Text, val);
          }
          const orig = originalTextMap.get(node as Text) || val;
          const next = translateUiString(orig, locale);
          if (next !== val) {
            node.nodeValue = next;
          }
        }
      }
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as Element;
      if (!shouldSkipElement(el)) {
        for (const attr of TRANSLATABLE_ATTRS) {
          const cur = el.getAttribute(attr);
          if (cur && GREEK_CHAR_RE.test(cur)) {
            let store = originalAttrMap.get(el);
            if (!store) {
              store = {};
              originalAttrMap.set(el, store);
            }
            if (store[attr] === undefined) {
              store[attr] = cur;
            }
            const next = translateUiString(store[attr], locale);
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

  const setLocale = useCallback((next: AppLocale) => {
    const resolved: AppLocale = ACTIVE_LOCALES.includes(next) ? next : 'en';
    setLocaleState(resolved);
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, resolved);
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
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
    applyLocaleToNode(document.body, locale);

    if (locale === 'el') return;

    let rafId = 0;
    const pendingRoots = new Set<Node>();
    const flush = () => {
      rafId = 0;
      pendingRoots.forEach((n) => {
        if (document.body.contains(n)) {
          applyLocaleToNode(n, locale);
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
  }, [locale]);

  const t = useCallback(
    (elText: string, enOverride?: string) => translateUiString(elText, locale, enOverride),
    [locale]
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
