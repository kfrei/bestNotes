import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';
import type { TextFontStyle } from '../../types/note';
import { useI18n } from '../../i18n/I18nContext';

interface FontOption {
  id: TextFontStyle;
  labelEl: string;
  labelEn: string;
}

const FONT_OPTIONS: FontOption[] = [
  { id: 'calligraphic', labelEl: 'Καλλιγραφική', labelEn: 'Calligraphic' },
  { id: 'marker', labelEl: 'Πένα', labelEn: 'Pen' },
  { id: 'niki', labelEl: 'Νίκη', labelEn: 'Niki' },
  { id: 'akrivi', labelEl: 'Ακριβή', labelEn: 'Akrivi' },
  { id: 'fun', labelEl: 'Fun', labelEn: 'Fun' },
  { id: 'pop', labelEl: 'Pop', labelEn: 'Pop' },
  { id: 'diary', labelEl: 'Diary', labelEn: 'Diary' },
  { id: 'mansalva', labelEl: 'Μαρκαδόρος', labelEn: 'Marker' },
  { id: 'handwritten', labelEl: 'Χειρόγραφο', labelEn: 'Handwritten' },
  { id: 'neohellenic', labelEl: 'Ρέουσα', labelEn: 'Flowing' },
  { id: 'sans', labelEl: 'Τυπωμένο', labelEn: 'Printed' },
];

interface FontFamilyDropdownProps {
  currentFontFamily: TextFontStyle;
  currentBold: boolean;
  getTextFontCss: (font: TextFontStyle, bold?: boolean) => React.CSSProperties;
  onSelectFont: (font: TextFontStyle) => void;
  onDirectTap?: () => void;
}

export const FontFamilyDropdown: React.FC<FontFamilyDropdownProps> = ({
  currentFontFamily,
  currentBold,
  getTextFontCss,
  onSelectFont,
  onDirectTap,
}) => {
  const { locale } = useI18n();
  const isEn = locale === 'en';
  const [isOpen, setIsOpen] = useState(false);
  const [entered, setEntered] = useState(false);
  const [settled, setSettled] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; originX: number }>({
    top: 108,
    left: 160,
    originX: 80,
  });

  const btnRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  const activeOpt = FONT_OPTIONS.find((f) => f.id === currentFontFamily) || FONT_OPTIONS[0];

  useEffect(() => {
    if (!isOpen) {
      setEntered(false);
      setSettled(false);
      return;
    }
    setEntered(false);
    setSettled(false);
    let settleTimer: number | null = null;
    const rafId = window.requestAnimationFrame(() => {
      setEntered(true);
      settleTimer = window.setTimeout(() => setSettled(true), 280);
    });
    const onOutside = (e: Event) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (btnRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setIsOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('pointerdown', onOutside, true);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      window.removeEventListener('pointerdown', onOutside, true);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  const handleToggle = () => {
    onDirectTap?.();
    if (!isOpen) {
      const rect = btnRef.current?.getBoundingClientRect();
      if (rect) {
        const popW = 212;
        const left = Math.max(
          10,
          Math.min(window.innerWidth - popW - 10, Math.round(rect.left + rect.width / 2 - popW / 2))
        );
        const originX = Math.max(
          16,
          Math.min(popW - 16, Math.round(rect.left + rect.width / 2 - left))
        );
        setPos({ top: Math.round(rect.bottom + 10), left, originX });
      }
    }
    setIsOpen((v) => !v);
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onMouseDown={(e) => {
          // Keep <textarea> focus when opening the font dropdown
          e.preventDefault();
        }}
        onPointerDown={() => onDirectTap?.()}
        onClick={handleToggle}
        className={`inline-flex items-center justify-between gap-2 min-w-[114px] max-w-[144px] px-2.5 py-1 rounded-lg border text-[12px] transition cursor-pointer shrink-0 select-none ${
          isOpen
            ? 'bg-[#234978] text-white border-[#1b3a60] shadow-xs'
            : 'bg-[#fdfbf7]/85 hover:bg-[#fdfbf7] text-[#1b2a4a] border-[#dfd8cb] shadow-2xs'
        }`}
        title={isEn ? `Font: ${activeOpt.labelEn}` : `Γραμματοσειρά: ${activeOpt.labelEl}`}
      >
        <span
          style={{ ...getTextFontCss(activeOpt.id, currentBold), lineHeight: 1.4 }}
          className="text-[13px] whitespace-nowrap overflow-visible py-0.5"
        >
          {isEn ? activeOpt.labelEn : activeOpt.labelEl}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180 opacity-90' : 'opacity-65'
          }`}
        />
      </button>

      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={panelRef}
            role="listbox"
            aria-label={isEn ? 'Font family' : 'Γραμματοσειρά'}
            data-ui-panel="true"
            onMouseDown={(e) => {
              // Keep <textarea> focus while interacting with the dropdown
              e.preventDefault();
            }}
            onPointerDown={(e) => {
              e.stopPropagation();
              onDirectTap?.();
            }}
            onWheel={(e) => e.stopPropagation()}
            style={{
              top: pos.top,
              left: pos.left,
              width: 212,
              transformOrigin: `${pos.originX}px 0px`,
              backdropFilter: 'blur(24px) saturate(190%)',
              WebkitBackdropFilter: 'blur(24px) saturate(190%)',
              opacity: entered ? 1 : 0,
              transform: settled
                ? undefined
                : entered
                  ? 'translate3d(0, 0, 0) scale(1)'
                  : 'translate3d(0, -8px, 0) scale(0.95)',
              transition: settled
                ? undefined
                : 'opacity 180ms cubic-bezier(0.22, 1, 0.36, 1), transform 240ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
            className="fixed z-[100025] rounded-2xl ipados-liquid-glass bg-[#fdfbf7]/36 border border-white/85 shadow-[0_18px_46px_-10px_rgba(27,42,74,0.22),0_4px_16px_-4px_rgba(27,42,74,0.08),inset_0_1px_1px_rgba(255,255,255,0.95)] ring-1 ring-black/5 p-1.5 max-h-[calc(100vh-116px)] overflow-y-auto select-none"
          >
            <div className="flex flex-col gap-0.5">
              {FONT_OPTIONS.map((fOpt) => {
                const isSelected = currentFontFamily === fOpt.id;
                const label = isEn ? fOpt.labelEn : fOpt.labelEl;
                return (
                  <button
                    key={fOpt.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      onDirectTap?.();
                      onSelectFont(fOpt.id);
                      setIsOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-1 rounded-lg text-left transition cursor-pointer ${
                      isSelected
                        ? 'bg-[#234978] text-white shadow-2xs'
                        : 'text-[#1b2a4a] hover:bg-white/75'
                    }`}
                  >
                    <span
                      style={{ ...getTextFontCss(fOpt.id, currentBold), lineHeight: 1.45 }}
                      className="text-[14px] whitespace-nowrap overflow-visible pt-0.5"
                    >
                      {label}
                    </span>
                    {isSelected && <Check className="w-3.5 h-3.5 shrink-0 opacity-95" />}
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
