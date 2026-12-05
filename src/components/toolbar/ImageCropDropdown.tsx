import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Circle, Lasso, Magnet, Scissors, Square } from 'lucide-react';

export type ImageCropModeType = 'none' | 'freehand' | 'rect' | 'circle' | 'magnetic';

interface ImageCropDropdownProps {
  imageCropMode: ImageCropModeType;
  onSelectMode: (mode: ImageCropModeType) => void;
}

const CROP_OPTIONS: {
  mode: Exclude<ImageCropModeType, 'none'>;
  label: string;
  subtitle: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    mode: 'freehand',
    label: 'Απλό Λάσο',
    subtitle: 'Ελεύθερο περίγραμμα',
    Icon: Lasso,
  },
  {
    mode: 'rect',
    label: 'Ορθογώνιο',
    subtitle: 'Έτοιμο πλαίσιο περικοπής',
    Icon: Square,
  },
  {
    mode: 'circle',
    label: 'Κύκλος',
    subtitle: 'Σύρε από άκρη σε άκρη',
    Icon: Circle,
  },
  {
    mode: 'magnetic',
    label: 'Μαγνητικό Λάσο',
    subtitle: 'Κολλάει στις ακμές',
    Icon: Magnet,
  },
];

export const ImageCropDropdown: React.FC<ImageCropDropdownProps> = ({
  imageCropMode,
  onSelectMode,
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('pointerdown', onOutside, true);
    return () => window.removeEventListener('pointerdown', onOutside, true);
  }, [open]);

  const activeOpt = CROP_OPTIONS.find((o) => o.mode === imageCropMode);
  const ActiveIcon = activeOpt ? activeOpt.Icon : Scissors;
  const isActive = imageCropMode !== 'none';

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-semibold cursor-pointer transition whitespace-nowrap ${
          isActive || open
            ? 'bg-[#234978] border-[#234978] text-white shadow-2xs'
            : 'bg-[#fdfbf7]/85 hover:bg-[#ece7dc] border-[#dfd8cb] text-[#1b2a4a]'
        }`}
        title="Περικοπή εικόνας (Λάσο, Ορθογώνιο, Κύκλος, Μαγνητικό)"
      >
        <ActiveIcon className="w-3.5 h-3.5 shrink-0" />
        <span>{activeOpt ? activeOpt.label : 'Lasso Crop'}</span>
        <ChevronDown
          className={`w-3 h-3 opacity-80 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute right-0 sm:left-0 sm:right-auto top-full mt-2 w-[236px] z-[100020] rounded-2xl bg-[#fdfbf7]/92 backdrop-blur-2xl border border-white/85 shadow-[0_14px_38px_-12px_rgba(27,42,74,0.22),inset_0_1px_0_rgba(255,255,255,0.94)] p-2 text-left"
        >
          <div className="px-2 pt-0.5 pb-1.5 text-[10px] font-bold tracking-wider text-[#64748b] uppercase">
            ΠΕΡΙΚΟΠΗ ΕΙΚΟΝΑΣ
          </div>
          <div className="space-y-1">
            {CROP_OPTIONS.map((opt) => {
              const Icon = opt.Icon;
              const selected = imageCropMode === opt.mode;
              return (
                <button
                  key={opt.mode}
                  type="button"
                  onClick={() => {
                    onSelectMode(selected ? 'none' : opt.mode);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl transition cursor-pointer text-left ${
                    selected
                      ? 'bg-[#234978] text-white shadow-xs'
                      : 'hover:bg-[#ece7dc]/85 text-[#1b2a4a]'
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border ${
                      selected
                        ? 'bg-white/15 border-white/25 text-white'
                        : 'bg-[#f5f1e8] border-[#dfd8cb] text-[#234978]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[12px] font-bold leading-tight">{opt.label}</span>
                    <span
                      className={`block text-[10.5px] leading-tight mt-0.5 ${
                        selected ? 'text-white/80' : 'text-[#64748b]'
                      }`}
                    >
                      {opt.subtitle}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
