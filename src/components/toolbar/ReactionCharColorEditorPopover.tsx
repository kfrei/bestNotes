import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Palette, RotateCcw } from 'lucide-react';
import type { AtomSimConfig } from '../../types/note';
import {
  buildAtomNodesAndBondsForTerm,
  formatChemEquationText,
  parseChemicalReactionToAtomSetup,
  validateAndCorrectChemicalEquation,
} from '../../utils/periodicTableData';

const QUICK_CHEM_COLORS = [
  { hex: '#dc2626', label: 'Κόκκινο' },
  { hex: '#0f172a', label: 'Μαύρο' },
  { hex: '#2563eb', label: 'Μπλε' },
  { hex: '#16a34a', label: 'Πράσινο' },
  { hex: '#9333ea', label: 'Μωβ' },
  { hex: '#ea580c', label: 'Πορτοκαλί' },
  { hex: '#0891b2', label: 'Τυρκουάζ' },
];

interface ReactionCharColorEditorPopoverProps {
  atomSim: AtomSimConfig;
  onUpdateAtomSim: (updater: (prev: AtomSimConfig) => AtomSimConfig) => void;
  onWakeSimCanvas?: () => void;
}

export const ReactionCharColorEditorPopover: React.FC<ReactionCharColorEditorPopoverProps> = ({
  atomSim,
  onUpdateAtomSim,
  onWakeSimCanvas,
}) => {
  const [open, setOpen] = useState(false);
  const [brushColor, setBrushColor] = useState<string>('#dc2626');
  const [draftEquation, setDraftEquation] = useState<string>(
    atomSim.reactionEquationText || atomSim.userRawReactionText || ''
  );
  const rootRef = useRef<HTMLDivElement | null>(null);
  const isPaintingRef = useRef(false);

  const equationStr = useMemo(() => {
    const rawForCheck = atomSim.userRawReactionText || atomSim.reactionEquationText || '';
    const chemVal = validateAndCorrectChemicalEquation(rawForCheck, atomSim.reactionEquationText);
    return chemVal.segments
      .map((sg) => {
        const t = sg.text.trim();
        if (t === '→' || t === '->' || t === '⟶') return ' ⟶ ';
        if (t === '+') return ' + ';
        return sg.text;
      })
      .join('')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }, [atomSim.userRawReactionText, atomSim.reactionEquationText]);

  useEffect(() => {
    if (open) {
      setDraftEquation(atomSim.reactionEquationText || atomSim.userRawReactionText || '');
    }
  }, [open, atomSim.id, atomSim.reactionEquationText, atomSim.userRawReactionText]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handlePointerUp = () => {
      isPaintingRef.current = false;
    };
    window.addEventListener('pointerdown', handlePointerDown, true);
    window.addEventListener('pointerup', handlePointerUp, true);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown, true);
      window.removeEventListener('pointerup', handlePointerUp, true);
    };
  }, [open]);

  const baseColor = atomSim.reactionTextColor || '#0f172a';
  const charTokens = useMemo(() => {
    const chars = Array.from(equationStr);
    const out: { char: string; nonWsIdx: number | null }[] = [];
    let cIdx = 0;
    for (const ch of chars) {
      if (/\s/.test(ch)) {
        out.push({ char: ch, nonWsIdx: null });
      } else {
        out.push({ char: ch, nonWsIdx: cIdx++ });
      }
    }
    return { tokens: out, totalNonWs: cIdx };
  }, [equationStr]);

  const currentColors = useMemo(() => {
    const existing = atomSim.reactionCharColors;
    return Array.from({ length: charTokens.totalNonWs }, (_, idx) =>
      existing && existing[idx] ? existing[idx] : baseColor
    );
  }, [atomSim.reactionCharColors, charTokens.totalNonWs, baseColor]);

  const paintCharAt = (nonWsIdx: number, colorHex: string) => {
    onUpdateAtomSim((prev) => {
      const prevBase = prev.reactionTextColor || '#0f172a';
      const nextArr = Array.from({ length: charTokens.totalNonWs }, (_, i) =>
        prev.reactionCharColors && prev.reactionCharColors[i]
          ? prev.reactionCharColors[i]
          : prevBase
      );
      if (nextArr[nonWsIdx] === colorHex) return prev;
      nextArr[nonWsIdx] = colorHex;
      return {
        ...prev,
        reactionCharColors: nextArr,
      };
    });
    onWakeSimCanvas?.();
  };

  const handleResetColors = () => {
    onUpdateAtomSim((prev) => ({
      ...prev,
      reactionCharColors: undefined,
    }));
    onWakeSimCanvas?.();
  };

  const handleApplyEquationText = () => {
    const cleanedInput = draftEquation.trim().replace(/⟶/g, '→');
    if (!cleanedInput) return;
    const validation = validateAndCorrectChemicalEquation(cleanedInput);
    const parsed = parseChemicalReactionToAtomSetup(cleanedInput);
    const finalEq =
      validation.correctedEquation || formatChemEquationText(cleanedInput) || parsed.equationDisplay;
    const rhsPart = (finalEq.split(/→|->|-->/)[1] || finalEq).trim();
    const primaryProduct = (rhsPart.split('+')[0] || rhsPart).trim();
    const cx = atomSim.reactionBarX ?? 360;
    const atomsY = (atomSim.reactionBarY ?? 120) + 145;
    const built = buildAtomNodesAndBondsForTerm(primaryProduct, cx, atomsY);

    onUpdateAtomSim((prev) => ({
      ...prev,
      reactionEquationText: finalEq,
      userRawReactionText: cleanedInput,
      reactionCharColors: undefined,
      atoms: built.atoms.length > 0 ? built.atoms : prev.atoms,
      bonds: built.atoms.length > 0 ? built.bonds : prev.bonds,
      selectedAtomId: built.atoms[0]?.id ?? prev.selectedAtomId,
    }));
    onWakeSimCanvas?.();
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
        title="Επεξεργασία κειμένου & χρωματισμός επιμέρους χαρακτήρων της αντίδρασης"
      >
        <Palette className="w-3.5 h-3.5" />
        <span>Χρώματα &amp; Κείμενο</span>
      </button>

      {open && (
        <div
          data-ui-panel="true"
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute top-full left-0 mt-1.5 z-[75] min-w-[330px] max-w-[440px] ipados-liquid-glass bg-[#fdfbf7]/94 backdrop-blur-2xl backdrop-saturate-200 border border-white/85 rounded-xl shadow-[0_16px_40px_-8px_rgba(27,42,74,0.22),inset_0_1px_0_rgba(255,255,255,0.94)] ring-1 ring-[#dfd8cb]/75 p-3 flex flex-col gap-2.5"
        >
          {/* 1. Brush color picker */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
              Πατα η συρε στους χαρακτηρες για χρωμα
            </span>
            {atomSim.reactionCharColors && atomSim.reactionCharColors.length > 0 && (
              <button
                type="button"
                onClick={handleResetColors}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] text-[10px] font-semibold text-[#64748b] hover:text-[#234978] hover:bg-[#ece7dc] transition cursor-pointer"
                title="Επαναφορά ενιαίου χρώματος"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Επαναφορά</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {QUICK_CHEM_COLORS.map((c) => {
              const isSelected = brushColor.toLowerCase() === c.hex.toLowerCase();
              return (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => setBrushColor(c.hex)}
                  title={c.label}
                  className={`w-6 h-6 rounded-lg border transition cursor-pointer flex items-center justify-center ${
                    isSelected
                      ? 'ring-2 ring-[#234978] ring-offset-1 border-white scale-105'
                      : 'border-black/15 hover:scale-105'
                  }`}
                  style={{ backgroundColor: c.hex }}
                >
                  {isSelected && <Check className="w-3.5 h-3.5 text-white drop-shadow-xs" />}
                </button>
              );
            })}
            <label
              title="Άλλο χρώμα"
              className="w-6 h-6 rounded-lg border border-[#dfd8cb] bg-white hover:bg-[#ece7dc] flex items-center justify-center cursor-pointer overflow-hidden text-[10px] font-bold text-[#475569]"
            >
              <input
                type="color"
                value={brushColor}
                onChange={(e) => setBrushColor(e.target.value)}
                className="w-8 h-8 cursor-pointer border-0 p-0 bg-transparent"
              />
            </label>
          </div>

          {/* 2. Interactive character tiles */}
          <div className="flex flex-wrap items-center gap-0.5 bg-white/80 border border-[#dfd8cb] rounded-lg px-2 py-2 select-none">
            {charTokens.tokens.map((tok, i) => {
              if (tok.nonWsIdx === null) {
                return <span key={`sp-${i}`} className="w-1.5" />;
              }
              const idx = tok.nonWsIdx;
              const col = currentColors[idx] || baseColor;
              return (
                <button
                  key={`ch-${idx}`}
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    isPaintingRef.current = true;
                    paintCharAt(idx, brushColor);
                  }}
                  onPointerEnter={() => {
                    if (isPaintingRef.current) {
                      paintCharAt(idx, brushColor);
                    }
                  }}
                  className="min-w-[22px] h-7 px-1 rounded-[5px] hover:bg-[#ece7dc] active:scale-95 font-bold text-[15px] leading-none flex items-center justify-center cursor-pointer transition"
                  style={{ color: col }}
                  title={`Χρωματισμός «${tok.char}»`}
                >
                  {tok.char}
                </button>
              );
            })}
          </div>

          {/* 3. Edit reaction equation text */}
          <div className="pt-1 border-t border-[#dfd8cb]/70 flex flex-col gap-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
              Επεξεργασια Κειμενου Αντιδρασης
            </span>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={draftEquation}
                onChange={(e) => setDraftEquation(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleApplyEquationText();
                  }
                }}
                className="flex-1 min-w-0 px-2.5 py-1 rounded-lg bg-white border border-[#dfd8cb] focus:border-[#234978] focus:outline-none text-[12px] font-semibold text-[#0f172a]"
                placeholder="π.χ. HCl + NaOH → NaCl + H2O"
              />
              <button
                type="button"
                onClick={handleApplyEquationText}
                className="px-2.5 py-1 rounded-lg bg-[#234978] hover:bg-[#1c3c63] text-white font-semibold text-[11px] whitespace-nowrap cursor-pointer transition"
              >
                Εφαρμογή
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
