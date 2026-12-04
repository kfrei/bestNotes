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
];

interface ChemElementTile {
  label: string;
  nonWsIndices: number[];
}

interface ChemCompoundGroup {
  tiles: ChemElementTile[];
}

/**
 * Groups equation characters into proper chemistry tokens following IUPAC element notation:
 * - Uppercase + trailing lowercase letters (+ attached subscripts/charge superscripts):
 *   e.g. `Cl`, `Na`, `Ba`, `Ca`, `Fe`, `H₂`, `Ca²⁺`, `O`, `H`
 * - Separate tokens for coefficients (`2`), parentheses (`(`, `)₂`), `+`, and `⟶`.
 * Also groups contiguous tiles into compound chunks so `NaCl` or `NaOH` never breaks mid-formula across lines.
 */
function tokenizeEquationToChemGroups(equationStr: string): {
  groups: ChemCompoundGroup[];
  totalNonWs: number;
} {
  const chars = Array.from(equationStr);
  const groups: ChemCompoundGroup[] = [];
  let currentGroup: ChemElementTile[] = [];
  let cIdx = 0;
  let i = 0;

  const isSubOrSup = (ch: string) => /[₀₁₂₃₄₅₆₇₈₉⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]/.test(ch);

  while (i < chars.length) {
    const ch = chars[i];
    if (/\s/.test(ch)) {
      if (currentGroup.length > 0) {
        groups.push({ tiles: currentGroup });
        currentGroup = [];
      }
      i++;
      continue;
    }

    // Chemical element: Uppercase letter + any lowercase continuation (`Cl`, `Na`, `Ba`, `Ca`, `Fe`...) + attached subscripts/charges (`H₂`, `Ca²⁺`)
    if (/[A-Z]/.test(ch)) {
      let label = ch;
      const indices: number[] = [cIdx++];
      i++;
      while (i < chars.length && /[a-z]/.test(chars[i])) {
        label += chars[i];
        indices.push(cIdx++);
        i++;
      }
      while (i < chars.length && isSubOrSup(chars[i])) {
        label += chars[i];
        indices.push(cIdx++);
        i++;
      }
      currentGroup.push({ label, nonWsIndices: indices });
      continue;
    }

    // Closing parenthesis with trailing subscript/charge like `)₂` or `)⁻`
    if (ch === ')' || ch === ']') {
      let label = ch;
      const indices: number[] = [cIdx++];
      i++;
      while (i < chars.length && isSubOrSup(chars[i])) {
        label += chars[i];
        indices.push(cIdx++);
        i++;
      }
      currentGroup.push({ label, nonWsIndices: indices });
      continue;
    }

    // Multi-digit stoichiometric coefficient (e.g., `2`, `10`)
    if (/[0-9]/.test(ch)) {
      let label = ch;
      const indices: number[] = [cIdx++];
      i++;
      while (i < chars.length && /[0-9]/.test(chars[i])) {
        label += chars[i];
        indices.push(cIdx++);
        i++;
      }
      currentGroup.push({ label, nonWsIndices: indices });
      continue;
    }

    // Single symbol (`+`, `⟶`, `(`, etc.)
    currentGroup.push({ label: ch, nonWsIndices: [cIdx++] });
    i++;
  }

  if (currentGroup.length > 0) {
    groups.push({ tiles: currentGroup });
  }

  return { groups, totalNonWs: cIdx };
}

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
  const chemParsed = useMemo(() => tokenizeEquationToChemGroups(equationStr), [equationStr]);

  const currentColors = useMemo(() => {
    const existing = atomSim.reactionCharColors;
    return Array.from({ length: chemParsed.totalNonWs }, (_, idx) =>
      existing && existing[idx] ? existing[idx] : baseColor
    );
  }, [atomSim.reactionCharColors, chemParsed.totalNonWs, baseColor]);

  const paintIndices = (indices: number[], colorHex: string) => {
    onUpdateAtomSim((prev) => {
      const prevBase = prev.reactionTextColor || '#0f172a';
      const nextArr = Array.from({ length: chemParsed.totalNonWs }, (_, i) =>
        prev.reactionCharColors && prev.reactionCharColors[i]
          ? prev.reactionCharColors[i]
          : prevBase
      );
      let changed = false;
      for (const idx of indices) {
        if (nextArr[idx] !== colorHex) {
          nextArr[idx] = colorHex;
          changed = true;
        }
      }
      if (!changed) return prev;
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
    if (!cleanedInput) {
      setOpen(false);
      return;
    }

    const prevNorm = (atomSim.reactionEquationText || atomSim.userRawReactionText || '')
      .trim()
      .replace(/⟶/g, '→');

    // If the user didn't modify the equation text, preserve all painted element colors,
    // sync userRawReactionText if stale (e.g. clearing an old `2·H2O` dot), and close!
    if (cleanedInput === prevNorm) {
      if (atomSim.userRawReactionText && atomSim.userRawReactionText.trim() !== cleanedInput) {
        onUpdateAtomSim((prev) => ({
          ...prev,
          userRawReactionText: cleanedInput,
        }));
        onWakeSimCanvas?.();
      }
      setOpen(false);
      return;
    }

    const validation = validateAndCorrectChemicalEquation(cleanedInput);
    const parsed = parseChemicalReactionToAtomSetup(cleanedInput);
    const finalEq =
      validation.correctedEquation || formatChemEquationText(cleanedInput) || parsed.equationDisplay;
    const finalNorm = finalEq.trim().replace(/⟶/g, '→');
    if (finalNorm === prevNorm) {
      setOpen(false);
      return;
    }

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
        title="Επεξεργασία κειμένου & χρωματισμός στοιχείων της αντίδρασης"
      >
        <Palette className="w-3.5 h-3.5" />
        <span>Χρώματα &amp; Κείμενο</span>
      </button>

      {open && (
        <div
          data-ui-panel="true"
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute top-full left-0 mt-1.5 z-[75] min-w-[340px] max-w-[480px] bg-[#fdfbf7]/92 backdrop-blur-2xl backdrop-saturate-150 border border-[#dfd8cb] rounded-xl shadow-[0_18px_42px_-10px_rgba(27,42,74,0.24),inset_0_1px_0_rgba(255,255,255,0.95)] p-3 flex flex-col gap-2.5"
        >
          {/* 1. 5-Color Brush Picker */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
              Χρωματισμος Στοιχειων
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
          </div>

          {/* 2. Interactive Chemical Element Tiles (Cl, Na, Ba, Ca, Fe, H₂, etc.) */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 bg-[#ffffff]/95 border border-[#dfd8cb] rounded-lg px-2.5 py-2 select-none">
            {chemParsed.groups.map((grp, gIdx) => (
              <div key={`grp-${gIdx}`} className="inline-flex items-center gap-0.5 whitespace-nowrap">
                {grp.tiles.map((tile, tIdx) => {
                  const tileChars = Array.from(tile.label);
                  return (
                    <button
                      key={`tile-${gIdx}-${tIdx}`}
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        isPaintingRef.current = true;
                        paintIndices(tile.nonWsIndices, brushColor);
                      }}
                      onPointerEnter={() => {
                        if (isPaintingRef.current) {
                          paintIndices(tile.nonWsIndices, brushColor);
                        }
                      }}
                      className="min-w-[24px] h-7 px-1.5 rounded-[5px] hover:bg-[#ece7dc] active:scale-95 font-bold text-[15px] leading-none flex items-center justify-center cursor-pointer transition"
                      title={`Χρωματισμός «${tile.label}»`}
                    >
                      {tileChars.map((ch, chIdx) => (
                        <span
                          key={chIdx}
                          style={{
                            color: currentColors[tile.nonWsIndices[chIdx]] || baseColor,
                          }}
                        >
                          {ch}
                        </span>
                      ))}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          {/* 3. Edit reaction equation text */}
          <div className="pt-1.5 border-t border-[#dfd8cb]/80 flex flex-col gap-1.5">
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
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-white border border-[#dfd8cb] focus:border-[#234978] focus:outline-none text-[12px] font-semibold text-[#0f172a]"
                placeholder="π.χ. HCl + NaOH → NaCl + H2O"
              />
              <button
                type="button"
                onClick={handleApplyEquationText}
                className="px-3 py-1.5 rounded-lg bg-[#234978] hover:bg-[#1c3c63] text-white font-semibold text-[11px] whitespace-nowrap cursor-pointer transition"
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
