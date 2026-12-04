import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { AtomSimConfig } from '../../types/note';
import {
  buildAtomNodesAndBondsForTerm,
  formatChemEquationText,
  getNaturalOuterOrbitRadiusPx,
  parseChemicalReactionToAtomSetup,
  validateAndCorrectChemicalEquation,
} from '../../utils/periodicTableData';

interface InlineReactionTextEditorProps {
  atomSim: AtomSimConfig;
  applyColorToEditingReactionRef: React.MutableRefObject<((color: string) => boolean) | null>;
  onCommit: (updater: (prev: AtomSimConfig) => AtomSimConfig) => void;
  onClose: () => void;
  onWakeSimCanvas?: () => void;
}

function buildInitialDisplayEquation(atomSim: AtomSimConfig): string {
  const rawForCheck = atomSim.userRawReactionText || atomSim.reactionEquationText || '';
  const chemVal = validateAndCorrectChemicalEquation(rawForCheck, atomSim.reactionEquationText);
  return chemVal.segments
    .map((sg) => {
      const t = sg.text.trim();
      if (t === '→' || t === '->' || t === '⟶') return '  ⟶  ';
      if (t === '+') return '  +  ';
      return sg.text;
    })
    .join('')
    .replace(/\s{4,}/g, '  ')
    .trim();
}

function countNonWs(str: string): number {
  let n = 0;
  for (const ch of Array.from(str)) {
    if (!/\s/.test(ch)) n++;
  }
  return n;
}

/**
 * Remaps existing per-character colors when the user inserts/deletes text inside the inline editor,
 * preserving prefix and suffix colors seamlessly.
 */
function remapCharColorsOnEdit(
  prevText: string,
  nextText: string,
  prevColors: string[],
  fallbackColor: string
): string[] {
  const prevNonWs = Array.from(prevText).filter((c) => !/\s/.test(c));
  const nextNonWs = Array.from(nextText).filter((c) => !/\s/.test(c));
  if (nextNonWs.length === 0) return [];
  if (prevColors.length === 0) return nextNonWs.map(() => fallbackColor);

  let prefix = 0;
  const maxPrefix = Math.min(prevNonWs.length, nextNonWs.length);
  while (prefix < maxPrefix && prevNonWs[prefix] === nextNonWs[prefix]) {
    prefix++;
  }

  let suffix = 0;
  const maxSuffix = Math.min(prevNonWs.length - prefix, nextNonWs.length - prefix);
  while (
    suffix < maxSuffix &&
    prevNonWs[prevNonWs.length - 1 - suffix] === nextNonWs[nextNonWs.length - 1 - suffix]
  ) {
    suffix++;
  }

  const out: string[] = new Array(nextNonWs.length).fill(fallbackColor);
  for (let i = 0; i < prefix; i++) {
    out[i] = prevColors[i] || fallbackColor;
  }
  const insertedFillColor =
    prefix > 0 ? prevColors[prefix - 1] || fallbackColor : fallbackColor;
  for (let i = prefix; i < nextNonWs.length - suffix; i++) {
    out[i] = insertedFillColor;
  }
  for (let i = 0; i < suffix; i++) {
    out[nextNonWs.length - 1 - i] = prevColors[prevNonWs.length - 1 - i] || fallbackColor;
  }
  return out;
}

export const InlineReactionTextEditor: React.FC<InlineReactionTextEditorProps> = ({
  atomSim,
  applyColorToEditingReactionRef,
  onCommit,
  onClose,
  onWakeSimCanvas,
}) => {
  const initialEq = useMemo(() => buildInitialDisplayEquation(atomSim), [atomSim.id]);
  const baseColor = atomSim.reactionTextColor || '#0f172a';
  const initialColors = useMemo(() => {
    const n = countNonWs(initialEq);
    const existing = atomSim.reactionCharColors;
    return Array.from({ length: n }, (_, i) =>
      existing && existing[i] ? existing[i] : baseColor
    );
  }, [atomSim.id, initialEq, baseColor]);

  const [draftText, setDraftText] = useState<string>(initialEq);
  const [draftColors, setDraftColors] = useState<string[]>(initialColors);
  const [draftBaseColor, setDraftBaseColor] = useState<string>(baseColor);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const selectionRef = useRef<{ start: number; end: number }>({ start: 0, end: 0 });
  const draftTextRef = useRef(draftText);
  const draftColorsRef = useRef(draftColors);
  const draftBaseColorRef = useRef(draftBaseColor);
  const committedRef = useRef(false);

  draftTextRef.current = draftText;
  draftColorsRef.current = draftColors;
  draftBaseColorRef.current = draftBaseColor;

  // Compute exact position matching renderAtomOverlay.ts
  const { simCenterX, topBarY, rScale } = useMemo(() => {
    const atoms = atomSim.atoms || [];
    let minSimX = Infinity;
    let maxSimX = -Infinity;
    let minSimY = Infinity;
    for (const at of atoms) {
      const rOut = at.outerRadiusPx || getNaturalOuterOrbitRadiusPx(at.z);
      if (at.x - rOut < minSimX) minSimX = at.x - rOut;
      if (at.x + rOut > maxSimX) maxSimX = at.x + rOut;
      if (at.y - rOut < minSimY) minSimY = at.y - rOut;
    }
    const scale = Math.max(0.55, Math.min(3.0, atomSim.reactionScale || 1));
    const cx =
      atomSim.reactionBarX !== undefined
        ? atomSim.reactionBarX
        : Number.isFinite(minSimX)
        ? (minSimX + maxSimX) / 2
        : 360;
    const topY =
      atomSim.reactionBarY !== undefined
        ? atomSim.reactionBarY
        : Number.isFinite(minSimY)
        ? Math.max(22, minSimY - 54)
        : 120;
    return { simCenterX: cx, topBarY: topY, rScale: scale };
  }, [atomSim]);

  const commitAndClose = () => {
    if (committedRef.current) return;
    committedRef.current = true;
    const rawNext = draftTextRef.current.trim().replace(/⟶/g, '→');
    const curColors = draftColorsRef.current;
    const curBase = draftBaseColorRef.current;

    if (!rawNext) {
      onClose();
      onWakeSimCanvas?.();
      return;
    }

    const prevNorm = initialEq.trim().replace(/⟶/g, '→');
    const isTextChanged = rawNext !== prevNorm;
    const allUniform =
      curColors.length > 0 && curColors.every((c) => c.toLowerCase() === curColors[0].toLowerCase());
    const finalBaseColor = allUniform ? curColors[0] : curBase;
    const finalCharColors = allUniform ? undefined : curColors;

    if (!isTextChanged) {
      onCommit((prev) => ({
        ...prev,
        reactionTextColor: finalBaseColor,
        reactionCharColors: finalCharColors,
        userRawReactionText: rawNext,
      }));
      onClose();
      onWakeSimCanvas?.();
      return;
    }

    const validation = validateAndCorrectChemicalEquation(rawNext);
    const parsed = parseChemicalReactionToAtomSetup(rawNext);
    const finalEq =
      validation.correctedEquation || formatChemEquationText(rawNext) || parsed.equationDisplay;
    const rhsPart = (finalEq.split(/→|->|-->/)[1] || finalEq).trim();
    const primaryProduct = (rhsPart.split('+')[0] || rhsPart).trim();
    const atomsY = topBarY + 145;
    const built = buildAtomNodesAndBondsForTerm(primaryProduct, simCenterX, atomsY);

    const finalNonWsCount = countNonWs(finalEq);
    const remappedColors =
      finalCharColors && finalCharColors.length === finalNonWsCount
        ? finalCharColors
        : finalCharColors
        ? remapCharColorsOnEdit(rawNext, finalEq, finalCharColors, finalBaseColor)
        : undefined;

    onCommit((prev) => ({
      ...prev,
      reactionEquationText: finalEq,
      userRawReactionText: rawNext,
      reactionTextColor: finalBaseColor,
      reactionCharColors: remappedColors,
      atoms: built.atoms.length > 0 ? built.atoms : prev.atoms,
      bonds: built.atoms.length > 0 ? built.bonds : prev.bonds,
      selectedAtomId: built.atoms[0]?.id ?? prev.selectedAtomId,
    }));
    onClose();
    onWakeSimCanvas?.();
  };

  // Focus input on mount
  useEffect(() => {
    const inp = inputRef.current;
    if (inp) {
      inp.focus();
      const len = inp.value.length;
      inp.setSelectionRange(len, len);
      selectionRef.current = { start: len, end: len };
    }
  }, []);

  // Register live color-application handler so top color palette paints ONLY the selected range!
  useEffect(() => {
    applyColorToEditingReactionRef.current = (colorHex: string) => {
      const inp = inputRef.current;
      const domStart = inp && inp.selectionStart !== null ? inp.selectionStart : 0;
      const domEnd = inp && inp.selectionEnd !== null ? inp.selectionEnd : 0;
      const start = domEnd > domStart ? domStart : selectionRef.current.start;
      const end = domEnd > domStart ? domEnd : selectionRef.current.end;
      const text = draftTextRef.current;
      const chars = Array.from(text);

      if (end > start) {
        // Map UTF-16 selection [start, end) to non-whitespace character indices
        const nextColors = [...draftColorsRef.current];
        let utf16Pos = 0;
        let nonWsIdx = 0;
        let touched = false;
        for (const ch of chars) {
          const chLen = ch.length;
          const chStart = utf16Pos;
          const chEnd = utf16Pos + chLen;
          if (!/\s/.test(ch)) {
            if (chStart >= start && chEnd <= end) {
              nextColors[nonWsIdx] = colorHex;
              touched = true;
            }
            nonWsIdx++;
          }
          utf16Pos = chEnd;
        }
        if (touched) {
          setDraftColors(nextColors);
        }
      } else {
        // No selection range -> recolor the entire reaction uniformly
        const totalNonWs = countNonWs(text);
        setDraftBaseColor(colorHex);
        setDraftColors(Array.from({ length: totalNonWs }, () => colorHex));
      }

      // Restore focus & selection range cleanly so user can keep editing/recoloring
      if (inp) {
        window.requestAnimationFrame(() => {
          inp.focus();
          try {
            inp.setSelectionRange(start, end);
          } catch {
            // ignore
          }
        });
      }
      return true;
    };

    return () => {
      applyColorToEditingReactionRef.current = null;
    };
  }, [applyColorToEditingReactionRef]);

  // Commit & close when clicking outside the inline editor (ignoring clicks on top toolbar/color palette!)
  useEffect(() => {
    const handleOutsidePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (rootRef.current?.contains(target)) return;
      if (
        target.closest(
          '[data-sticky-app-nav="true"], [data-ui-panel="true"], [data-contextual-subbar="true"], header, [data-popover-panel], [data-popover-trigger]'
        )
      ) {
        return;
      }
      commitAndClose();
    };
    window.addEventListener('pointerdown', handleOutsidePointerDown, true);
    return () => window.removeEventListener('pointerdown', handleOutsidePointerDown, true);
  }, []);

  const syncSelection = () => {
    const inp = inputRef.current;
    if (!inp) return;
    selectionRef.current = {
      start: inp.selectionStart ?? 0,
      end: inp.selectionEnd ?? 0,
    };
  };

  const fontSizePx = 15.5 * rScale;
  const boxHeightPx = Math.max(32, 34 * rScale);

  // Build colored mirror spans matching draftText character-for-character
  const mirrorNodes = useMemo(() => {
    const chars = Array.from(draftText);
    const out: React.ReactNode[] = [];
    let nonWsIdx = 0;
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      if (/\s/.test(ch)) {
        out.push(<span key={i}>{ch === ' ' ? '\u00A0' : ch}</span>);
      } else {
        const col = draftColors[nonWsIdx++] || draftBaseColor;
        out.push(
          <span key={i} style={{ color: col }}>
            {ch}
          </span>
        );
      }
    }
    return out;
  }, [draftText, draftColors, draftBaseColor]);

  return (
    <div
      ref={rootRef}
      data-reaction-inline-editor="true"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{
        position: 'absolute',
        left: simCenterX,
        top: topBarY,
        transform: 'translateX(-50%)',
        height: boxHeightPx,
        zIndex: 66,
      }}
      className="inline-flex items-center px-3 bg-transparent border-[1.2px] border-dashed border-[#64748b]"
    >
      {/* 4 matching corner dots identical to the selected reaction frame */}
      <span className="pointer-events-none absolute -top-[3.5px] -left-[3.5px] w-[7px] h-[7px] rounded-full bg-[#64748b]" />
      <span className="pointer-events-none absolute -top-[3.5px] -right-[3.5px] w-[7px] h-[7px] rounded-full bg-[#64748b]" />
      <span className="pointer-events-none absolute -bottom-[3.5px] -left-[3.5px] w-[7px] h-[7px] rounded-full bg-[#64748b]" />
      <span className="pointer-events-none absolute -bottom-[3.5px] -right-[3.5px] w-[7px] h-[7px] rounded-full bg-[#64748b]" />

      <div
        className="relative inline-flex items-center"
        style={{
          fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          fontSize: `${fontSizePx}px`,
          fontWeight: 700,
          lineHeight: 1.15,
          letterSpacing: '0px',
        }}
      >
        {/* Colored mirror layer (sizes the container & displays live per-character colors) */}
        <div
          aria-hidden="true"
          className="whitespace-pre pointer-events-none select-none min-w-[60px] px-0.5"
        >
          {mirrorNodes.length > 0 ? mirrorNodes : '\u00A0'}
        </div>

        {/* Native transparent input overlaid 1:1 on top for silky native selection & typing */}
        <input
          ref={inputRef}
          type="text"
          value={draftText}
          spellCheck={false}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          onChange={(e) => {
            const nextVal = e.target.value;
            setDraftColors((prev) =>
              remapCharColorsOnEdit(draftTextRef.current, nextVal, prev, draftBaseColorRef.current)
            );
            setDraftText(nextVal);
            syncSelection();
          }}
          onSelect={syncSelection}
          onKeyUp={syncSelection}
          onPointerUp={syncSelection}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Enter') {
              e.preventDefault();
              commitAndClose();
            } else if (e.key === 'Escape') {
              e.preventDefault();
              committedRef.current = true;
              onClose();
              onWakeSimCanvas?.();
            }
          }}
          style={{
            color: 'transparent',
            caretColor: '#234978',
            fontFamily: 'inherit',
            fontSize: 'inherit',
            fontWeight: 'inherit',
            lineHeight: 'inherit',
            letterSpacing: 'inherit',
          }}
          className="absolute inset-0 w-full h-full bg-transparent border-0 outline-none px-0.5 selection:bg-[#2563eb]/25"
        />
      </div>
    </div>
  );
};
