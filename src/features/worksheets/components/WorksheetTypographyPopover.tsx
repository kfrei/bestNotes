import React, { useEffect, useRef } from 'react';
import { Bold } from 'lucide-react';
import type { WorksheetFontKey } from '../types';

export const WORKSHEET_FONT_OPTIONS: Array<{
  id: WorksheetFontKey;
  labelEl: string;
  labelEn: string;
}> = [
  { id: 'sans', labelEl: 'Τυπωμένο', labelEn: 'Clean Sans' },
  { id: 'marker', labelEl: 'Πένα', labelEn: 'Pen' },
  { id: 'niki', labelEl: 'Νίκη', labelEn: 'Niki' },
  { id: 'akrivi', labelEl: 'Ακριβή', labelEn: 'Akrivi' },
  { id: 'calligraphic', labelEl: 'Καλλιγραφική', labelEn: 'Calligraphic' },
  { id: 'neohellenic', labelEl: 'Ρέουσα', labelEn: 'Flowing' },
];

export const WORKSHEET_TITLE_COLORS: Array<{ hex: string; labelEl: string; labelEn: string }> = [
  { hex: '#1b2a4a', labelEl: 'Μπλε-Μαύρο (Προεπιλογή)', labelEn: 'Navy Black (Default)' },
  { hex: '#234978', labelEl: 'Μπλε ExplainBoards', labelEn: 'ExplainBoards Blue' },
  { hex: '#4a6278', labelEl: 'Μπλε-Γκρι RAF', labelEn: 'RAF Blue-Grey' },
  { hex: '#7f1d2d', labelEl: 'Κόκκινο Βουργουνδίας', labelEn: 'Burgundy' },
  { hex: '#236b47', labelEl: 'Πράσινο', labelEn: 'Forest Green' },
  { hex: '#8c5319', labelEl: 'Ζεστό Κεχριμπάρι', labelEn: 'Warm Ochre' },
];

export function resolveWorksheetFontStyle(
  fontKey: WorksheetFontKey | undefined,
  isBold: boolean
): React.CSSProperties {
  switch (fontKey) {
    case 'marker':
      return {
        fontFamily: isBold
          ? "'ExplainBoardsPenBold', 'ExplainBoardsPen', cursive"
          : "'ExplainBoardsPen', cursive",
        fontWeight: isBold ? 700 : 400,
        fontSynthesis: 'none',
      };
    case 'niki':
      return {
        fontFamily: isBold
          ? "'ExplainBoardsNikiBold', 'ExplainBoardsNiki', cursive"
          : "'ExplainBoardsNiki', cursive",
        fontWeight: isBold ? 700 : 400,
        fontSynthesis: 'none',
      };
    case 'akrivi':
      return {
        fontFamily: isBold
          ? "'ExplainBoardsAkriviBold', 'ExplainBoardsAkrivi', cursive"
          : "'ExplainBoardsAkrivi', cursive",
        fontWeight: isBold ? 700 : 400,
        fontSynthesis: 'none',
      };
    case 'calligraphic':
      return {
        fontFamily: "'ExplainBoardsHand', 'Caveat', cursive",
        fontWeight: isBold ? 700 : 400,
      };
    case 'neohellenic':
      return {
        fontFamily: "'GFS Neohellenic', 'Segoe UI', sans-serif",
        fontWeight: isBold ? 700 : 400,
      };
    case 'sans':
    default:
      return {
        fontWeight: isBold ? 700 : 500,
      };
  }
}

export interface WorksheetTypographyPopoverProps {
  locale: 'el' | 'en';
  fontFamily?: WorksheetFontKey;
  isBold?: boolean;
  titleColor?: string;
  onChange: (patch: {
    fontFamily?: WorksheetFontKey;
    isBold?: boolean;
    titleColor?: string;
  }) => void;
  onClose: () => void;
}

export const WorksheetTypographyPopover: React.FC<WorksheetTypographyPopoverProps> = ({
  locale,
  fontFamily = 'sans',
  isBold = true,
  titleColor = '#1b2a4a',
  onChange,
  onClose,
}) => {
  const isEl = locale === 'el';
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onPointerDownOutside = (e: PointerEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('pointerdown', onPointerDownOutside, true);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDownOutside, true);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  return (
    <div
      ref={popoverRef}
      onPointerDown={(e) => e.stopPropagation()}
      style={{
        backgroundColor: 'rgba(253, 251, 247, 0.94)',
        backdropFilter: 'blur(28px) saturate(190%)',
        WebkitBackdropFilter: 'blur(28px) saturate(190%)',
      }}
      className="absolute right-0 top-7 z-[120] w-[236px] rounded-xl border border-[#dfd8cb] shadow-[0_16px_38px_-8px_rgba(27,42,74,0.28),inset_0_1px_0_rgba(255,255,255,0.98)] p-2.5 space-y-2.5 text-[#1b2a4a]"
    >
      {/* Font Family */}
      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#5c768d]">
            {isEl ? 'ΓΡΑΜΜΑΤΟΣΕΙΡΑ' : 'FONT'}
          </span>
          <button
            type="button"
            onClick={() => onChange({ isBold: !isBold })}
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] border text-[10.5px] font-bold transition cursor-pointer ${
              isBold
                ? 'bg-[#1b2a4a] border-[#1b2a4a] text-white'
                : 'bg-[#fdfbf7] border-[#cfc8ba] text-[#4a6278] hover:bg-white'
            }`}
            title={isEl ? 'Έντονα (Bold)' : 'Bold'}
          >
            <Bold className="w-3 h-3" />
            <span>Bold</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1">
          {WORKSHEET_FONT_OPTIONS.map((opt) => {
            const active = fontFamily === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChange({ fontFamily: opt.id })}
                style={resolveWorksheetFontStyle(opt.id, false)}
                className={`px-2 py-1 rounded-md border text-[11.5px] text-left truncate transition cursor-pointer ${
                  active
                    ? 'bg-[#1b2a4a] border-[#1b2a4a] text-white'
                    : 'bg-[#fdfbf7]/85 border-[#dfd8cb] text-[#1b2a4a] hover:bg-white'
                }`}
              >
                {isEl ? opt.labelEl : opt.labelEn}
              </button>
            );
          })}
        </div>
      </div>

      {/* Title Color (answers stay clean black/navy) */}
      <div className="space-y-1 pt-1.5 border-t border-[#dfd8cb]/80">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#5c768d]">
            {isEl ? 'ΧΡΩΜΑ ΤΙΤΛΟΥ / ΕΡΩΤΗΣΗΣ' : 'TITLE / PROMPT COLOR'}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {WORKSHEET_TITLE_COLORS.map((c) => {
            const active = (titleColor || '#1b2a4a').toLowerCase() === c.hex.toLowerCase();
            return (
              <button
                key={c.hex}
                type="button"
                onClick={() => onChange({ titleColor: c.hex })}
                className={`w-5 h-5 rounded-full border-2 transition cursor-pointer ${
                  active ? 'border-[#1b2a4a] scale-110 shadow-xs' : 'border-white/90 hover:scale-105'
                }`}
                style={{ backgroundColor: c.hex }}
                title={isEl ? c.labelEl : c.labelEn}
              />
            );
          })}
          <button
            type="button"
            onClick={onClose}
            className="ml-auto px-1.5 py-0.5 rounded-[5px] text-[10px] font-bold text-[#4a6278] hover:bg-[#ece9e1] cursor-pointer"
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
};
