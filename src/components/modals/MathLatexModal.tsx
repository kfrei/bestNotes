import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import katex from 'katex';
import { ensureKatexStylesheet } from '../../utils/lazyKatex';
import { Calculator, X } from 'lucide-react';
import {
  getEffectivePaperColor,
  getPageLogicalHeight,
  getPageLogicalWidth,
  isDarkPaperColor,
  type NotePage,
  type StrokeObject,
  type TextObject,
} from '../../types/note';
import {
  solveMathExpressionOffline,
  splitAndCleanMathLatexLines,
} from '../../utils/geometryAndAlgorithms';
import {
  loadMathGraphEngine,
  type WaveTwoVarDetection,
} from '../../stem-engines/mathGraphs/lazyMathGraphs';

export interface WaveDiagramPromptPayload {
  candEq: string;
  displayEq: string;
  info: WaveTwoVarDetection;
  centerX: number;
  centerY: number;
  diagW: number;
  diagH: number;
  axisInk: string;
  targetLayerId: string;
  sourceTextId?: string;
}

export interface MathLatexModalProps {
  open: boolean;
  onClose: () => void;
  mathInput: string;
  setMathInput: React.Dispatch<React.SetStateAction<string>>;
  activePage: NotePage;
  activeLayerId: string;
  selectedTextId: string | null;
  strokeColor: string;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  setWaveDiagramPrompt: React.Dispatch<React.SetStateAction<WaveDiagramPromptPayload | null>>;
  animateAndCommitMathGraph: (
    graphBuilt: {
      strokes: StrokeObject[];
      texts?: TextObject[];
      groupId: string;
      kindLabel: string;
    },
    extraUpdater?: (page: NotePage) => NotePage
  ) => void;
  showToast: (msg: string) => void;
}

const LATEX_CHIPS = [
  { label: 'Κλάσμα', code: '\\frac{a}{b}', tip: 'Κλάσμα \\frac{αριθμητής}{παρονομαστής}' },
  { label: 'Δείκτης', code: '_{1}', tip: 'Κάτω δείκτης _{1}' },
  { label: 'Εκθέτης', code: '^{2}', tip: 'Εκθέτης / Δύναμη ^{2}' },
  { label: 'Συνεπάγεται', code: ' \\implies ', tip: 'Συνεπάγεται \\implies' },
  { label: 'Βέλος', code: ' \\rightarrow ', tip: 'Δεξιόστροφο βέλος \\rightarrow' },
  { label: 'Επί', code: ' \\cdot ', tip: 'Τελεία πολλαπλασιασμού \\cdot' },
  { label: 'Δέλτα', code: '\\Delta ', tip: 'Σύμβολο μεταβολής \\Delta' },
  { label: 'Ρίζα', code: '\\sqrt{x}', tip: 'Τετραγωνική ρίζα \\sqrt{x}' },
  { label: 'Συν/Πλην', code: ' \\pm ', tip: 'Συν ή πλην \\pm' },
  { label: 'Μονάδα', code: '\\text{ C}', tip: 'Μονάδα μέτρησης \\text{ C}' },
];

const MathLatexModalInner: React.FC<MathLatexModalProps> = ({
  open,
  onClose,
  mathInput,
  setMathInput,
  activePage,
  activeLayerId,
  selectedTextId,
  strokeColor,
  updateActivePage,
  setWaveDiagramPrompt,
  animateAndCommitMathGraph,
  showToast,
}) => {
  const [mathEquationToSolve, setMathEquationToSolve] = useState<string>('15 * t = 90');
  const mathTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [isEntered, setIsEntered] = useState(false);
  const [isSettled, setIsSettled] = useState(false);
  const [popoverGeom, setPopoverGeom] = useState<{
    left: number;
    top: number;
    width: number;
    maxHeight: number;
    originX: number;
  }>({
    left: 16,
    top: 76,
    width: 548,
    maxHeight: 680,
    originX: 274,
  });

  useEffect(() => {
    if (open) ensureKatexStylesheet();
  }, [open]);

  // Anchor directly below the top toolbar Calculator button ([data-popover-trigger="math"])
  useLayoutEffect(() => {
    if (!open) return;
    const computeGeometry = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const width = Math.min(548, vw - 24);
      const triggerEl = document.querySelector('[data-popover-trigger="math"]') as HTMLElement | null;
      const rect = triggerEl?.getBoundingClientRect();
      const top = rect ? Math.max(64, Math.round(rect.bottom + 14)) : 76;
      const idealLeft = rect
        ? Math.round(rect.left + rect.width / 2 - width / 2)
        : Math.round((vw - width) / 2);
      const left = Math.max(12, Math.min(vw - width - 12, idealLeft));
      const maxHeight = Math.max(300, vh - top - 16);
      const originX = rect
        ? Math.max(24, Math.min(width - 24, Math.round(rect.left + rect.width / 2 - left)))
        : Math.round(width / 2);
      setPopoverGeom({ left, top, width, maxHeight, originX });
    };
    computeGeometry();
    window.addEventListener('resize', computeGeometry);
    return () => window.removeEventListener('resize', computeGeometry);
  }, [open]);

  // Spring unfurl from the top button, then clear transform so backdrop-filter genuinely blurs canvas below
  useEffect(() => {
    if (!open) {
      setIsEntered(false);
      setIsSettled(false);
      return;
    }
    setIsEntered(false);
    setIsSettled(false);
    let settleTimer: number | null = null;
    const rafId = window.requestAnimationFrame(() => {
      setIsEntered(true);
      settleTimer = window.setTimeout(() => {
        setIsSettled(true);
      }, 300);
    });
    return () => {
      window.cancelAnimationFrame(rafId);
      if (settleTimer !== null) window.clearTimeout(settleTimer);
    };
  }, [open]);

  // Close on outside click or Escape without dimming the canvas
  useEffect(() => {
    if (!open) return;
    const onPointerDownOutside = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (panelRef.current?.contains(target)) return;
      if (target.closest('[data-popover-trigger="math"]')) return;
      onClose();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('pointerdown', onPointerDownOutside, true);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDownOutside, true);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const isEditingExistingMath = (activePage.texts || []).some(
    (t) => t.id === selectedTextId && t.isMath
  );

  return (
    <div
      ref={panelRef}
      data-ui-panel="true"
      data-popover-panel="math"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      style={{
        left: popoverGeom.left,
        top: popoverGeom.top,
        width: popoverGeom.width,
        maxHeight: popoverGeom.maxHeight,
        transformOrigin: `${popoverGeom.originX}px 0px`,
        backdropFilter: 'blur(24px) saturate(190%)',
        WebkitBackdropFilter: 'blur(24px) saturate(190%)',
        opacity: isEntered ? 1 : 0,
        transform: isSettled
          ? undefined
          : isEntered
            ? 'translate3d(0, 0, 0) scale(1)'
            : 'translate3d(0, -10px, 0) scale(0.94)',
        transition: isSettled
          ? undefined
          : 'opacity 220ms cubic-bezier(0.22, 1, 0.36, 1), transform 280ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
      className="fixed z-[100020] rounded-2xl ipados-liquid-glass bg-[#fdfbf7]/36 text-[#2c3e50] border border-white/85 p-5 overflow-y-auto shadow-[0_22px_54px_-12px_rgba(27,42,74,0.22),0_4px_18px_-4px_rgba(27,42,74,0.08),inset_0_1px_1px_rgba(255,255,255,0.95)] ring-1 ring-black/5 space-y-3"
    >
        <div className="flex items-center justify-between pb-1.5 border-b border-[#dfd8cb]/60">
          <h2 id="mathDialogTitle" className="text-[15px] font-bold text-[#234978] flex items-center gap-2">
            <Calculator className="w-4.5 h-4.5 text-[#234978]" />
            <span>Μετατροπή σε LaTeX &amp; Offline CAS Solver</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-[#fdfbf7]/60 hover:bg-white/85 border border-white/80 text-[#64748b] hover:text-[#234978] transition cursor-pointer"
            title="Κλείσιμο"
            aria-label="Κλείσιμο"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#475569] mb-1">
            Επίλυση Εξίσωσης Φυσικής / Μαθηματικών (100% Εγγενώς &amp; Offline CAS):
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={mathEquationToSolve}
              onChange={(e) => setMathEquationToSolve(e.target.value)}
              placeholder="π.χ. 15 * t = 90 ή 20 * 3600 / 1000"
              className="flex-1 px-3 py-2 rounded-lg bg-white/70 border border-white/85 text-sm text-[#2c3e50] placeholder:text-[#94a3b8] focus:bg-white/90 focus:border-[#234978] focus:ring-1 focus:ring-[#234978]/30 select-text outline-none shadow-2xs"
            />
            <button
              onClick={() => {
                const res = solveMathExpressionOffline(mathEquationToSolve);
                setMathInput(res.latex);
              }}
              className="px-4 py-2 rounded-lg bg-[#234978] hover:bg-[#1c3c63] text-white text-xs font-bold cursor-pointer transition shadow-2xs"
            >
              🧮 Λύσε
            </button>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="block text-xs font-semibold text-[#475569]">
              Κώδικας LaTeX (πατήστε Enter για νέα σειρά εξίσωσης):
            </label>
            <button
              type="button"
              onClick={() => {
                const cleaned = splitAndCleanMathLatexLines(mathInput);
                if (cleaned.length === 1) {
                  const line = cleaned[0];
                  const arrowMatches = [...line.matchAll(/(\\Rightarrow|\\Leftrightarrow|\\implies)/g)];
                  if (arrowMatches.length >= 2) {
                    const midMatch = arrowMatches[Math.floor(arrowMatches.length / 2)];
                    if (midMatch.index !== undefined) {
                      const part1 = line.slice(0, midMatch.index).trim();
                      const part2 = line.slice(midMatch.index).trim();
                      setMathInput(`${part1}\n${part2}`);
                      return;
                    }
                  }
                }
                setMathInput(cleaned.join('\n'));
              }}
              className="px-2.5 py-1 rounded-lg bg-[#fdfbf7]/65 hover:bg-white/85 border border-white/85 text-[#234978] text-[11px] font-bold cursor-pointer transition shadow-2xs"
              title="Αυτόματος χωρισμός μεγάλης συνεπαγωγής σε 2 σειρές"
            >
              ↵ Χωρισμός σε 2 σειρές
            </button>
          </div>
          <textarea
            ref={mathTextareaRef}
            rows={3}
            value={mathInput}
            onChange={(e) => setMathInput(e.target.value)}
            placeholder="Γράψτε μία εξίσωση ανά σειρά (πατήστε Enter για νέα σειρά)..."
            className="w-full px-3 py-2 rounded-lg bg-white/70 border border-white/85 text-sm font-mono text-[#234978] placeholder:text-[#94a3b8] focus:bg-white/90 focus:border-[#234978] focus:ring-1 focus:ring-[#234978]/30 select-text resize-y leading-relaxed outline-none shadow-2xs"
          />
        </div>

        {/* Quick LaTeX Reference Chips */}
        <div className="space-y-2 pt-0.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#234978] flex items-center gap-1.5">
              <span>⌨️ Βασική κωδικοποίηση LaTeX:</span>
            </span>
            <span className="text-[10.5px] font-medium text-[#475569]">
              (Πατήστε για αυτόματη εισαγωγή)
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {LATEX_CHIPS.map((chip, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  if (mathTextareaRef.current) {
                    const ta = mathTextareaRef.current;
                    const start = ta.selectionStart ?? mathInput.length;
                    const end = ta.selectionEnd ?? mathInput.length;
                    const nextVal = mathInput.slice(0, start) + chip.code + mathInput.slice(end);
                    setMathInput(nextVal);
                    setTimeout(() => {
                      ta.focus();
                      const newPos = start + chip.code.length;
                      ta.setSelectionRange(newPos, newPos);
                    }, 0);
                  } else {
                    setMathInput((prev) => (prev ? `${prev} ${chip.code}` : chip.code));
                  }
                }}
                className="px-2 py-1 rounded-lg bg-[#fdfbf7]/65 hover:bg-white/90 active:scale-95 border border-white/85 text-xs text-[#234978] hover:border-[#234978]/40 transition cursor-pointer flex items-center gap-1.5 shadow-2xs"
                title={chip.tip}
              >
                <span className="text-[10px] font-semibold text-[#64748b]">{chip.label}</span>
                <span className="font-bold font-mono text-[#234978] bg-white/80 px-1 py-0.2 rounded border border-[#dfd8cb]/60">
                  {chip.code}
                </span>
              </button>
            ))}
          </div>

          <div className="p-2.5 rounded-xl bg-[#fdfbf7]/58 border border-white/80 text-[11px] text-[#475569] leading-relaxed shadow-2xs">
            <div className="font-bold text-[#234978] mb-1 flex items-center gap-1.5">
              <span>💡 Πώς γράφουμε σε LaTeX:</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-[10.5px]">
              <div>
                • <strong>Κλάσμα:</strong>{' '}
                <code className="font-mono text-[#234978] font-bold bg-[#efebe3] px-1 py-0.2 rounded">
                  \frac&#123;q&#125;&#123;t&#125;
                </code>
              </div>
              <div>
                • <strong>Συνεπάγεται &amp; Βέλος:</strong>{' '}
                <code className="font-mono text-[#234978] font-bold bg-[#efebe3] px-1 py-0.2 rounded">
                  \implies
                </code>
                ,{' '}
                <code className="font-mono text-[#234978] font-bold bg-[#efebe3] px-1 py-0.2 rounded">
                  \rightarrow
                </code>
              </div>
              <div>
                • <strong>Δείκτης / Εκθέτης:</strong>{' '}
                <code className="font-mono text-[#234978] font-bold bg-[#efebe3] px-1 py-0.2 rounded">
                  v_&#123;0&#125;
                </code>
                ,{' '}
                <code className="font-mono text-[#234978] font-bold bg-[#efebe3] px-1 py-0.2 rounded">
                  t^&#123;2&#125;
                </code>
              </div>
              <div>
                • <strong>Πολλαπλασιασμός:</strong>{' '}
                <code className="font-mono text-[#234978] font-bold bg-[#efebe3] px-1 py-0.2 rounded">
                  \cdot
                </code>{' '}
                (π.χ.{' '}
                <code className="font-mono text-[#234978] bg-[#efebe3] px-1 py-0.2 rounded">
                  2 \cdot 15
                </code>
                )
              </div>
              <div>
                • <strong>Μονάδες μέτρησης:</strong>{' '}
                <code className="font-mono text-[#234978] font-bold bg-[#efebe3] px-1 py-0.2 rounded">
                  \text&#123; C&#125;
                </code>
                ,{' '}
                <code className="font-mono text-[#234978] font-bold bg-[#efebe3] px-1 py-0.2 rounded">
                  \text&#123; m/s&#125;
                </code>
              </div>
              <div>
                • <strong>Νέα σειρά:</strong> Πατήστε{' '}
                <strong className="text-[#234978]">Enter</strong> για ξεχωριστές γραμμές
              </div>
            </div>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-white/55 border border-white/80 text-[#2c3e50] overflow-x-auto shadow-2xs">
          <div className="flex flex-col items-start gap-2">
            {splitAndCleanMathLatexLines(
              mathInput ||
                'I = \\frac{q}{t} \\implies q = I \\cdot t \\implies q = 2 \\cdot 15 \\implies q = 30\\text{ C}'
            ).map((rowLatex, rIdx) => (
              <div
                key={rIdx}
                dangerouslySetInnerHTML={{
                  __html: katex.renderToString(rowLatex, {
                    throwOnError: false,
                    displayMode: true,
                  }),
                }}
              />
            ))}
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <button
            onClick={async () => {
              const cleanedLines = splitAndCleanMathLatexLines(mathInput);
              const normalizedLatex =
                cleanedLines.length > 0 ? cleanedLines.join('\n') : mathInput.trim();
              const selMathTxt = (activePage.texts || []).find(
                (t) => t.id === selectedTextId && t.isMath
              );
              let targetX = 160;
              let targetY = 220;
              let targetW = Math.max(150, normalizedLatex.length * 10);
              let targetH = 48;
              let updatedOrNewTxt: TextObject | null = null;
              if (selMathTxt) {
                const domEl = document.querySelector(
                  `[data-text-id="${selMathTxt.id}"]`
                ) as HTMLElement | null;
                targetX = selMathTxt.x;
                targetY = selMathTxt.y;
                targetW = selMathTxt.boxWidth || domEl?.offsetWidth || 180;
                targetH = selMathTxt.boxHeight || domEl?.offsetHeight || 48;
                updatedOrNewTxt = {
                  ...selMathTxt,
                  latex: normalizedLatex,
                  text: normalizedLatex,
                };
              } else {
                updatedOrNewTxt = {
                  id: `math-${Date.now()}`,
                  x: targetX,
                  y: targetY,
                  text: normalizedLatex,
                  latex: normalizedLatex,
                  isMath: true,
                  color: strokeColor,
                  fontSize: 20,
                  layerId: activeLayerId,
                };
              }
              const pW = getPageLogicalWidth(activePage);
              const pH = getPageLogicalHeight(activePage);
              const diagW = 240;
              const diagH = 240;
              let centerX = targetX + targetW + 56 + diagW / 2;
              let centerY = Math.max(
                diagH / 2 + 24,
                Math.min(pH - diagH / 2 - 24, targetY + targetH / 2)
              );
              if (centerX + diagW / 2 + 24 > pW) {
                centerX = Math.max(
                  diagW / 2 + 24,
                  Math.min(pW - diagW / 2 - 24, targetX + targetW / 2)
                );
                centerY = Math.min(pH - diagH / 2 - 24, targetY + targetH + 48 + diagH / 2);
              }
              const axisInk = isDarkPaperColor(getEffectivePaperColor(activePage))
                ? '#f8fafc'
                : '#0f172a';
              const {
                detectWaveTwoVarEquation,
                tryBuildOscillationDiagramStrokes,
                buildMathGraphStrokesFromEquation,
              } = await loadMathGraphEngine();
              const wDet = detectWaveTwoVarEquation(normalizedLatex);
              if (wDet && wDet.isWaveXT && !wDet.forcedMode) {
                updateActivePage((page) => ({
                  ...page,
                  texts: selMathTxt
                    ? (page.texts || []).map((t) =>
                        t.id === selMathTxt.id && updatedOrNewTxt ? updatedOrNewTxt : t
                      )
                    : [...(page.texts || []), ...(updatedOrNewTxt ? [updatedOrNewTxt] : [])],
                }));
                onClose();
                setWaveDiagramPrompt({
                  candEq: normalizedLatex,
                  displayEq: normalizedLatex,
                  info: wDet,
                  centerX,
                  centerY,
                  diagW,
                  diagH,
                  axisInk,
                  targetLayerId: activeLayerId,
                  sourceTextId: updatedOrNewTxt?.id,
                });
                return;
              }
              const graphRes =
                tryBuildOscillationDiagramStrokes(
                  normalizedLatex,
                  centerX,
                  centerY,
                  diagW,
                  diagH,
                  '#dc2626',
                  axisInk,
                  activeLayerId
                ) ||
                buildMathGraphStrokesFromEquation(
                  normalizedLatex,
                  centerX,
                  centerY,
                  diagW,
                  diagH,
                  '#dc2626',
                  axisInk,
                  activeLayerId
                );
              if (!graphRes) {
                showToast('⚠️ Δεν αναγνωρίστηκε έγκυρη εξίσωση για σχεδίαση διαγράμματος!');
                return;
              }
              animateAndCommitMathGraph(graphRes, (page) => ({
                ...page,
                texts: selMathTxt
                  ? (page.texts || []).map((t) =>
                      t.id === selMathTxt.id && updatedOrNewTxt ? updatedOrNewTxt : t
                    )
                  : [...(page.texts || []), ...(updatedOrNewTxt ? [updatedOrNewTxt] : [])],
              }));
              onClose();
              showToast(`📈 Διάγραμμα (${graphRes.kindLabel}): Σχεδιάζεται δίπλα στην εξίσωση!`);
            }}
            className="px-4 py-2 rounded-lg bg-[#fdfbf7]/75 hover:bg-white/95 border border-white/85 text-[#234978] text-xs font-bold cursor-pointer transition shadow-2xs"
          >
            📈 Εισαγωγή + Διάγραμμα δίπλα
          </button>
          <button
            onClick={() => {
              const cleanedLines = splitAndCleanMathLatexLines(mathInput);
              const normalizedLatex =
                cleanedLines.length > 0 ? cleanedLines.join('\n') : mathInput.trim();
              const selMathTxt = (activePage.texts || []).find(
                (t) => t.id === selectedTextId && t.isMath
              );
              if (selMathTxt) {
                updateActivePage((page) => ({
                  ...page,
                  texts: (page.texts || []).map((t) =>
                    t.id === selMathTxt.id
                      ? { ...t, latex: normalizedLatex, text: normalizedLatex }
                      : t
                  ),
                }));
              } else {
                const newTxt: TextObject = {
                  id: `math-${Date.now()}`,
                  x: 160,
                  y: 220,
                  text: normalizedLatex,
                  latex: normalizedLatex,
                  isMath: true,
                  color: strokeColor,
                  fontSize: 20,
                  layerId: activeLayerId,
                };
                updateActivePage((page) => ({ ...page, texts: [...(page.texts || []), newTxt] }));
              }
              onClose();
            }}
            className="px-4 py-2 rounded-lg bg-[#234978] hover:bg-[#1c3c63] text-white text-xs font-bold cursor-pointer transition shadow-xs"
          >
            {isEditingExistingMath
              ? '✓ Ενημέρωση Εξίσωσης'
              : '+ Εισαγωγή Εξίσωσης στη Σελίδα'}
          </button>
        </div>
    </div>
  );
};

export const MathLatexModal = React.memo(MathLatexModalInner);
