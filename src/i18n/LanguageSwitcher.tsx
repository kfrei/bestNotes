import React from 'react';
import { Globe } from 'lucide-react';
import { useI18n } from './I18nContext';
import { LOCALE_OPTIONS } from './types';

interface LanguageSwitcherProps {
  /** 'library' matches New Folder height; 'landing' matches h-9 header buttons; 'dark' matches Editor top bar */
  variant?: 'library' | 'landing' | 'dark';
  className?: string;
}

/**
 * Single-button Language Switcher (🌐 GR / 🌐 EN).
 * Shows ONLY the Globe icon + active language; clicking cycles through available languages.
 */
export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  variant = 'library',
  className = '',
}) => {
  const { locale, setLocale } = useI18n();
  const activeOptions = LOCALE_OPTIONS.filter((o) => o.available);
  const currentIdx = Math.max(
    0,
    activeOptions.findIndex((o) => o.code === locale)
  );
  const currentOpt = activeOptions[currentIdx] || activeOptions[0];
  const nextOpt = activeOptions[(currentIdx + 1) % activeOptions.length] || activeOptions[0];

  const handleCycleLanguage = () => {
    setLocale(nextOpt.code);
  };

  const tooltip = `${currentOpt.nativeLabel} → ${nextOpt.nativeLabel}`;

  if (variant === 'dark') {
    return (
      <button
        type="button"
        onClick={handleCycleLanguage}
        title={tooltip}
        aria-label={tooltip}
        data-no-i18n="true"
        className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#263961] hover:bg-[#31487a] text-[11px] font-semibold text-sky-100 hover:text-white transition select-none cursor-pointer ${className}`}
      >
        <Globe className="w-3.5 h-3.5 text-sky-300 shrink-0" />
        <span>{currentOpt.shortLabel}</span>
      </button>
    );
  }

  if (variant === 'landing') {
    return (
      <button
        type="button"
        onClick={handleCycleLanguage}
        title={tooltip}
        aria-label={tooltip}
        data-no-i18n="true"
        className={`h-9 px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs sm:text-[13px] font-bold inline-flex items-center justify-center gap-1.5 shadow-2xs transition select-none cursor-pointer ${className}`}
      >
        <Globe className="w-3.5 h-3.5 text-slate-600 shrink-0" />
        <span>{currentOpt.shortLabel}</span>
      </button>
    );
  }

  // 'library' variant — exact same height, padding, border, radius & font size as adjacent "New Folder" button
  return (
    <button
      type="button"
      onClick={handleCycleLanguage}
      title={tooltip}
      aria-label={tooltip}
      data-no-i18n="true"
      className={`flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-2 sm:py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300/90 text-slate-700 text-[11.5px] sm:text-[14px] font-semibold whitespace-nowrap shadow-2xs transition select-none cursor-pointer ${className}`}
    >
      <Globe className="w-3.5 h-3.5 sm:w-[17px] sm:h-[17px] text-slate-600 stroke-[2] shrink-0" />
      <span>{currentOpt.shortLabel}</span>
    </button>
  );
};
