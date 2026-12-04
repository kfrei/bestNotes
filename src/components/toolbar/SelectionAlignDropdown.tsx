import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Target } from 'lucide-react';

export type AlignMode =
  | 'left'
  | 'center-x'
  | 'right'
  | 'top'
  | 'center-y'
  | 'bottom'
  | 'center-both'
  | 'distribute-x'
  | 'distribute-y';

interface SelectionAlignDropdownProps {
  onAlign: (mode: AlignMode) => void;
  canDistribute?: boolean;
}

export const SelectionAlignDropdown: React.FC<SelectionAlignDropdownProps> = ({
  onAlign,
  canDistribute = false,
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('pointerdown', handlePointerDown, true);
    return () => window.removeEventListener('pointerdown', handlePointerDown, true);
  }, [open]);

  const trigger = (mode: AlignMode) => {
    onAlign(mode);
    setOpen(false);
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`flex items-center gap-1 px-2.5 py-0.5 rounded-lg border font-semibold whitespace-nowrap cursor-pointer transition ${
          open
            ? 'bg-[#234978] text-white border-[#1b3a60] shadow-xs'
            : 'bg-[#fdfbf7] hover:bg-[#ece7dc] border-[#dfd8cb] text-[#234978]'
        }`}
        title="Κεντράρισμα & Στοίχιση επιλεγμένων (όλες οι επιλογές)"
      >
        <Target className="w-3.5 h-3.5" />
        <span>Κεντράρισμα</span>
        <ChevronDown
          className={`w-3 h-3 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          data-ui-panel="true"
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute top-full left-0 mt-1.5 z-[70] min-w-[276px] ipados-liquid-glass bg-[#fdfbf7]/92 backdrop-blur-2xl backdrop-saturate-200 border border-white/85 rounded-xl shadow-[0_14px_36px_-8px_rgba(27,42,74,0.20),inset_0_1px_0_rgba(255,255,255,0.92)] ring-1 ring-[#dfd8cb]/70 p-2 flex flex-col gap-1.5"
        >
          <div className="px-1 text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
            Οριζοντια Στοιχιση
          </div>
          <div className="grid grid-cols-3 gap-1 bg-[#ece7dc]/80 p-0.5 rounded-lg border border-[#dfd8cb]">
            <button
              type="button"
              onClick={() => trigger('left')}
              className="flex items-center justify-center gap-1 px-2 py-1 rounded-lg hover:bg-[#fdfbf7] text-[#2c3e50] font-medium text-[11px] transition cursor-pointer"
              title="Στοίχιση Αριστερά"
            >
              <svg className="w-3.5 h-3.5 text-[#234978] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <line x1="4" y1="3" x2="4" y2="21" />
                <rect x="7" y="6" width="13" height="4" rx="1" fill="currentColor" fillOpacity="0.25" />
                <rect x="7" y="14" width="8" height="4" rx="1" />
              </svg>
              <span>Αριστερά</span>
            </button>
            <button
              type="button"
              onClick={() => trigger('center-x')}
              className="flex items-center justify-center gap-1 px-2 py-1 rounded-lg hover:bg-[#fdfbf7] text-[#2c3e50] font-medium text-[11px] transition cursor-pointer"
              title="Κεντράρισμα Οριζόντια (X)"
            >
              <svg className="w-3.5 h-3.5 text-[#234978] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <line x1="12" y1="3" x2="12" y2="21" />
                <rect x="4" y="6" width="16" height="4" rx="1" fill="currentColor" fillOpacity="0.25" />
                <rect x="7" y="14" width="10" height="4" rx="1" />
              </svg>
              <span>Κέντρο X</span>
            </button>
            <button
              type="button"
              onClick={() => trigger('right')}
              className="flex items-center justify-center gap-1 px-2 py-1 rounded-lg hover:bg-[#fdfbf7] text-[#2c3e50] font-medium text-[11px] transition cursor-pointer"
              title="Στοίχιση Δεξιά"
            >
              <svg className="w-3.5 h-3.5 text-[#234978] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <line x1="20" y1="3" x2="20" y2="21" />
                <rect x="4" y="6" width="13" height="4" rx="1" fill="currentColor" fillOpacity="0.25" />
                <rect x="9" y="14" width="8" height="4" rx="1" />
              </svg>
              <span>Δεξιά</span>
            </button>
          </div>

          <div className="px-1 pt-0.5 text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
            Κατακορυφη Στοιχιση
          </div>
          <div className="grid grid-cols-3 gap-1 bg-[#ece7dc]/80 p-0.5 rounded-lg border border-[#dfd8cb]">
            <button
              type="button"
              onClick={() => trigger('top')}
              className="flex items-center justify-center gap-1 px-2 py-1 rounded-lg hover:bg-[#fdfbf7] text-[#2c3e50] font-medium text-[11px] transition cursor-pointer"
              title="Στοίχιση Πάνω"
            >
              <svg className="w-3.5 h-3.5 text-[#234978] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <line x1="3" y1="4" x2="21" y2="4" />
                <rect x="6" y="7" width="4" height="13" rx="1" fill="currentColor" fillOpacity="0.25" />
                <rect x="14" y="7" width="4" height="8" rx="1" />
              </svg>
              <span>Πάνω</span>
            </button>
            <button
              type="button"
              onClick={() => trigger('center-y')}
              className="flex items-center justify-center gap-1 px-2 py-1 rounded-lg hover:bg-[#fdfbf7] text-[#2c3e50] font-medium text-[11px] transition cursor-pointer"
              title="Κεντράρισμα Κατακόρυφα (Y)"
            >
              <svg className="w-3.5 h-3.5 text-[#234978] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <line x1="3" y1="12" x2="21" y2="12" />
                <rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor" fillOpacity="0.25" />
                <rect x="14" y="7" width="4" height="10" rx="1" />
              </svg>
              <span>Κέντρο Y</span>
            </button>
            <button
              type="button"
              onClick={() => trigger('bottom')}
              className="flex items-center justify-center gap-1 px-2 py-1 rounded-lg hover:bg-[#fdfbf7] text-[#2c3e50] font-medium text-[11px] transition cursor-pointer"
              title="Στοίχιση Κάτω"
            >
              <svg className="w-3.5 h-3.5 text-[#234978] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <line x1="3" y1="20" x2="21" y2="20" />
                <rect x="6" y="4" width="4" height="13" rx="1" fill="currentColor" fillOpacity="0.25" />
                <rect x="14" y="9" width="4" height="8" rx="1" />
              </svg>
              <span>Κάτω</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 pt-0.5">
            <button
              type="button"
              onClick={() => trigger('center-both')}
              className="flex-1 flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#234978] hover:bg-[#1c3c63] text-white font-semibold text-[11px] shadow-2xs transition cursor-pointer"
              title="Απόλυτο Κεντράρισμα (X + Y)"
            >
              <Target className="w-3.5 h-3.5" />
              <span>Κέντρο X+Y</span>
            </button>
            {canDistribute && (
              <>
                <button
                  type="button"
                  onClick={() => trigger('distribute-x')}
                  className="px-2 py-1.5 rounded-lg bg-[#ece7dc] hover:bg-[#e2dccf] border border-[#dfd8cb] text-[#234978] font-semibold text-[11px] transition cursor-pointer whitespace-nowrap"
                  title="Ισότιμη Οριζόντια Κατανομή (X)"
                >
                  ↔ X
                </button>
                <button
                  type="button"
                  onClick={() => trigger('distribute-y')}
                  className="px-2 py-1.5 rounded-lg bg-[#ece7dc] hover:bg-[#e2dccf] border border-[#dfd8cb] text-[#234978] font-semibold text-[11px] transition cursor-pointer whitespace-nowrap"
                  title="Ισότιμη Κατακόρυφη Κατανομή (Y)"
                >
                  ↕ Y
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
