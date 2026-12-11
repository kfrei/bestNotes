import React from 'react';
import { Globe } from 'lucide-react';
import { useI18n } from './I18nContext';
import { LOCALE_OPTIONS } from './types';

interface LanguageSwitcherProps {
  /** Compact variant for Landing/Library, dark variant for Editor top bar */
  variant?: 'default' | 'compact' | 'dark';
  className?: string;
}

/**
 * Single-button Two-Tier Liquid Glass Language Switcher (🌐 ΕΛ / 🌐 EN).
 * Shows ONLY the active language alongside the Globe icon; clicking cycles through available languages.
 */
export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  variant = 'default',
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
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#263961] hover:bg-[#31487a] text-[11px] font-semibold text-sky-100 hover:text-white transition select-none cursor-pointer ${className}`}
      >
        <Globe className="w-3.5 h-3.5 text-sky-300 shrink-0" />
        <span>{currentOpt.shortLabel}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleCycleLanguage}
      title={tooltip}
      aria-label={tooltip}
      data-no-i18n="true"
      className={`inline-flex items-center gap-1.5 rounded-lg bg-[#fdfbf7]/80 hover:bg-[#efeadd]/90 backdrop-blur-md border border-[#dfd8cb] shadow-[inset_0_1px_0_rgba(255,255,255,0.92)] text-[#1b2a4a] font-semibold tracking-wide transition select-none cursor-pointer ${
        variant === 'compact' ? 'px-2.5 py-1.5 text-[11.5px]' : 'px-3 py-1.5 text-[12px]'
      } ${className}`}
    >
      <Globe
        className={`${variant === 'compact' ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-[#234978] shrink-0`}
      />
      <span>{currentOpt.shortLabel}</span>
    </button>
  );
};
