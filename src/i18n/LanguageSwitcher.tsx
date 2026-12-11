import React from 'react';
import { Globe } from 'lucide-react';
import { useI18n } from './I18nContext';
import { LOCALE_OPTIONS } from './types';

interface LanguageSwitcherProps {
  /** Compact variant for Editor top bar, default for Landing Page & Library header */
  variant?: 'default' | 'compact' | 'dark';
  className?: string;
}

/**
 * Two-Tier Liquid Glass Language Switcher (ΕΛ | EN) with lightly-rounded rectangular corners.
 * Prepared for future DE / FR locales.
 */
export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  variant = 'default',
  className = '',
}) => {
  const { locale, setLocale } = useI18n();
  const activeOptions = LOCALE_OPTIONS.filter((o) => o.available);

  if (variant === 'dark') {
    return (
      <div
        className={`inline-flex items-center gap-0.5 rounded-lg bg-white/10 border border-white/15 p-0.5 select-none ${className}`}
        role="group"
        aria-label="Language"
        data-no-i18n="true"
      >
        <Globe className="w-3.5 h-3.5 text-slate-300 ml-1 mr-0.5 shrink-0" />
        {activeOptions.map((opt) => {
          const isActive = locale === opt.code;
          return (
            <button
              key={opt.code}
              type="button"
              onClick={() => setLocale(opt.code)}
              title={opt.nativeLabel}
              className={`px-1.5 py-0.5 rounded-[5px] text-[11px] font-semibold tracking-wide transition cursor-pointer ${
                isActive
                  ? 'bg-white text-[#1b2a4a] shadow-sm'
                  : 'text-slate-200 hover:bg-white/15 hover:text-white'
              }`}
            >
              {opt.shortLabel}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      className={`inline-flex items-center gap-0.5 rounded-lg bg-[#fdfbf7]/75 backdrop-blur-md border border-[#dfd8cb] shadow-[inset_0_1px_0_rgba(255,255,255,0.92)] p-0.5 select-none ${className}`}
      role="group"
      aria-label="Language"
      data-no-i18n="true"
    >
      <Globe
        className={`${variant === 'compact' ? 'w-3 h-3 ml-1' : 'w-3.5 h-3.5 ml-1.5'} text-[#234978]/80 mr-0.5 shrink-0`}
      />
      {activeOptions.map((opt) => {
        const isActive = locale === opt.code;
        return (
          <button
            key={opt.code}
            type="button"
            onClick={() => setLocale(opt.code)}
            title={opt.nativeLabel}
            className={`${
              variant === 'compact' ? 'px-1.5 py-0.5 text-[10.5px]' : 'px-2 py-1 text-[11.5px]'
            } rounded-[5px] font-semibold tracking-wide transition cursor-pointer ${
              isActive
                ? 'bg-[#1b2a4a] text-white shadow-sm'
                : 'text-[#334155] hover:bg-[#ece7dc] hover:text-[#1b2a4a]'
            }`}
          >
            {opt.shortLabel}
          </button>
        );
      })}
    </div>
  );
};
