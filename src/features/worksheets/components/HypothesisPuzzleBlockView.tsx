import React, { useMemo, useState } from 'react';
import { CheckCircle2, Pencil, Plus, RotateCcw, Sparkles, X } from 'lucide-react';
import {
  splitSentenceIntoHypothesisPieces,
  type HypothesisPieceRole,
  type HypothesisPuzzlePiece,
  type HypothesisPuzzleWorksheetBlock,
} from '../types';
import { resolveWorksheetFontStyle } from './WorksheetTypographyPopover';
import {
  playWorksheetCorrectChime,
  playWorksheetPerfectFanfare,
  playWorksheetWrongTone,
} from '../worksheetAudioFeedback';
import { setWorksheetBlockStatus } from '../worksheetIndexUtils';

/**
 * Real curved interlocking Jigsaw / Scratch-style puzzle piece!
 * Left socket & right circular knob are crisp fixed-aspect SVG paths so text never distorts.
 */
interface JigsawPieceProps {
  text: string;
  hasLeftSocket: boolean;
  hasRightTab: boolean;
  fill: string;
  stroke: string;
  textColor: string;
  dashed?: boolean;
  clickable?: boolean;
  draggable?: boolean;
  showRemoveX?: boolean;
  title?: string;
  fontStyle?: React.CSSProperties;
  onClick?: () => void;
  onDragStart?: (e: React.DragEvent) => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
}

const JigsawPiece: React.FC<JigsawPieceProps> = ({
  text,
  hasLeftSocket,
  hasRightTab,
  fill,
  stroke,
  textColor,
  dashed = false,
  clickable = false,
  draggable = false,
  showRemoveX = false,
  title,
  fontStyle,
  onClick,
  onDragStart,
  onDragOver,
  onDrop,
}) => {
  const dashAttr = dashed ? '3 2.5' : undefined;
  return (
    <div
      role={clickable ? 'button' : undefined}
      tabIndex={clickable ? 0 : undefined}
      draggable={draggable}
      onPointerDown={(e) => {
        if (clickable || draggable) e.stopPropagation();
      }}
      onClick={(e) => {
        if (!onClick) return;
        e.stopPropagation();
        onClick();
      }}
      onKeyDown={(e) => {
        if (!clickable || !onClick) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      title={title}
      style={{
        marginLeft: hasLeftSocket ? '-9px' : '0px',
        filter: 'drop-shadow(0 1px 1.5px rgba(27,42,74,0.10))',
      }}
      className={`group/piece relative inline-flex items-stretch h-[34px] select-none transition-transform ${
        clickable ? 'cursor-pointer hover:z-20 hover:-translate-y-[1px] active:scale-[0.98]' : ''
      }`}
    >
      {/* Left Cap: either rounded outer edge OR curved circular jigsaw socket */}
      <svg width="11" height="34" viewBox="0 0 11 34" className="shrink-0 overflow-visible">
        {hasLeftSocket ? (
          <>
            <path
              d="M 11,0.75 L 1.5,0.75 L 1.5,11.2 C 1.5,12.6 4.4,11.8 6.4,11.8 C 8.9,11.8 10.4,14.1 10.4,17 C 10.4,19.9 8.9,22.2 6.4,22.2 C 4.4,22.2 1.5,21.4 1.5,22.8 L 1.5,33.25 L 11,33.25 Z"
              fill={fill}
            />
            <path
              d="M 11,0.75 L 1.5,0.75 L 1.5,11.2 C 1.5,12.6 4.4,11.8 6.4,11.8 C 8.9,11.8 10.4,14.1 10.4,17 C 10.4,19.9 8.9,22.2 6.4,22.2 C 4.4,22.2 1.5,21.4 1.5,22.8 L 1.5,33.25 L 11,33.25"
              fill="none"
              stroke={stroke}
              strokeWidth="1.25"
              strokeDasharray={dashAttr}
            />
          </>
        ) : (
          <>
            <path
              d="M 11,0.75 L 6,0.75 Q 0.75,0.75 0.75,6 L 0.75,28 Q 0.75,33.25 6,33.25 L 11,33.25 Z"
              fill={fill}
            />
            <path
              d="M 11,0.75 L 6,0.75 Q 0.75,0.75 0.75,6 L 0.75,28 Q 0.75,33.25 6,33.25 L 11,33.25"
              fill="none"
              stroke={stroke}
              strokeWidth="1.25"
              strokeDasharray={dashAttr}
            />
          </>
        )}
      </svg>

      {/* Center Body: scales cleanly to any text length */}
      <div
        style={{
          backgroundColor: fill,
          borderTop: `1.25px ${dashed ? 'dashed' : 'solid'} ${stroke}`,
          borderBottom: `1.25px ${dashed ? 'dashed' : 'solid'} ${stroke}`,
          color: textColor,
          ...fontStyle,
        }}
        className="flex items-center px-2 text-xs font-bold whitespace-nowrap"
      >
        <span>{text}</span>
        {showRemoveX && (
          <span className="ml-1.5 inline-flex items-center justify-center w-4 h-4 rounded bg-white/65 border border-[#cfc8ba]/80 text-[#5c768d] group-hover/piece:bg-[#f8ecee] group-hover/piece:border-[#d9a5ae] group-hover/piece:text-[#7f1d2d] transition-colors shrink-0">
            <X className="w-2.5 h-2.5" />
          </span>
        )}
      </div>

      {/* Right Cap: either curved circular jigsaw knob/tab OR rounded outer edge */}
      <svg width="11" height="34" viewBox="0 0 11 34" className="shrink-0 overflow-visible">
        {hasRightTab ? (
          <>
            <path
              d="M 0,0.75 L 1.5,0.75 L 1.5,11.2 C 1.5,12.6 4.4,11.8 6.4,11.8 C 8.9,11.8 10.4,14.1 10.4,17 C 10.4,19.9 8.9,22.2 6.4,22.2 C 4.4,22.2 1.5,21.4 1.5,22.8 L 1.5,33.25 L 0,33.25 Z"
              fill={fill}
            />
            <path
              d="M 0,0.75 L 1.5,0.75 L 1.5,11.2 C 1.5,12.6 4.4,11.8 6.4,11.8 C 8.9,11.8 10.4,14.1 10.4,17 C 10.4,19.9 8.9,22.2 6.4,22.2 C 4.4,22.2 1.5,21.4 1.5,22.8 L 1.5,33.25 L 0,33.25"
              fill="none"
              stroke={stroke}
              strokeWidth="1.25"
              strokeDasharray={dashAttr}
            />
          </>
        ) : (
          <>
            <path
              d="M 0,0.75 L 5,0.75 Q 10.25,0.75 10.25,6 L 10.25,28 Q 10.25,33.25 5,33.25 L 0,33.25 Z"
              fill={fill}
            />
            <path
              d="M 0,0.75 L 5,0.75 Q 10.25,0.75 10.25,6 L 10.25,28 Q 10.25,33.25 5,33.25 L 0,33.25"
              fill="none"
              stroke={stroke}
              strokeWidth="1.25"
              strokeDasharray={dashAttr}
            />
          </>
        )}
      </svg>
    </div>
  );
};

function getRolePalette(
  role: HypothesisPieceRole,
  state: 'normal' | 'empty' | 'correct' | 'wrong' = 'normal'
): { fill: string; stroke: string; textColor: string } {
  if (state === 'correct') return { fill: '#e8f5ee', stroke: '#236b47', textColor: '#236b47' };
  if (state === 'wrong') return { fill: '#f8ecee', stroke: '#7f1d2d', textColor: '#7f1d2d' };
  if (role === 'fixed') return { fill: '#1b2a4a', stroke: '#1b2a4a', textColor: '#ffffff' };
  if (role === 'verb') {
    return state === 'empty'
      ? { fill: '#f3f7fa', stroke: '#7b95ad', textColor: '#5c768d' }
      : { fill: '#dfe7ef', stroke: '#7b95ad', textColor: '#1b2a4a' };
  }
  return state === 'empty'
    ? { fill: '#faf7f0', stroke: '#b8b0a0', textColor: '#5c768d' }
    : { fill: '#ece9e1', stroke: '#b8b0a0', textColor: '#1b2a4a' };
}

export interface HypothesisPuzzleBlockViewProps {
  block: HypothesisPuzzleWorksheetBlock;
  locale: 'el' | 'en';
  isStudentMode: boolean;
  onUpdateBlock: (next: HypothesisPuzzleWorksheetBlock, recordUndo: boolean) => void;
}

export const HypothesisPuzzleBlockView: React.FC<HypothesisPuzzleBlockViewProps> = ({
  block,
  locale,
  isStudentMode,
  onUpdateBlock,
}) => {
  const isEl = locale === 'el';
  const [newVerbAlt, setNewVerbAlt] = useState('');
  const [newVarAlt, setNewVarAlt] = useState('');

  // Student answers: piece.id -> chosen word
  const [studentSlots, setStudentSlots] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<'none' | 'perfect' | 'wrong' | 'recorded'>('none');

  const fontStyle = resolveWorksheetFontStyle(block.fontFamily, false);
  const pieces = block.pieces || [];

  const verbBank = useMemo(() => {
    const set = new Set<string>();
    pieces.filter((p) => p.role === 'verb').forEach((p) => set.add(p.text));
    (block.verbAlternatives || []).filter(Boolean).forEach((w) => set.add(w));
    return Array.from(set);
  }, [block.verbAlternatives, pieces]);

  const variableBank = useMemo(() => {
    const set = new Set<string>();
    pieces.filter((p) => p.role === 'variable').forEach((p) => set.add(p.text));
    (block.variableAlternatives || []).filter(Boolean).forEach((w) => set.add(w));
    return Array.from(set);
  }, [block.variableAlternatives, pieces]);

  const cycleRole = (pieceId: string) => {
    const order: HypothesisPieceRole[] = ['fixed', 'verb', 'variable'];
    const nextPieces: HypothesisPuzzlePiece[] = pieces.map((p) => {
      if (p.id !== pieceId) return p;
      const nextRole = order[(order.indexOf(p.role) + 1) % order.length];
      return { ...p, role: nextRole };
    });
    onUpdateBlock({ ...block, pieces: nextPieces }, true);
  };

  // --- TEACHER MODE ---
  if (!isStudentMode) {
    return (
      <div className="space-y-2.5" style={fontStyle}>
        {/* 1. Teacher types the single correct sentence -> auto-splits into jigsaw pieces */}
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-[10.5px]">
            <span className="font-bold text-[#5c768d]">
              {isEl
                ? 'Γράψε τη σωστή πρόταση-υπόθεση (χωρίζεται αυτόματα σε puzzle):'
                : 'Type the correct hypothesis sentence (auto-splits into puzzle pieces):'}
            </span>
            <button
              type="button"
              onClick={() =>
                onUpdateBlock(
                  { ...block, gradingMode: block.gradingMode === 'check' ? 'open' : 'check' },
                  true
                )
              }
              className="px-2 py-0.5 rounded-[5px] bg-[#fdfbf7] hover:bg-white border border-[#b9c4ce] text-[#4a6278] font-bold cursor-pointer shrink-0"
              title={
                isEl
                  ? 'Εναλλαγή ανάμεσα σε αυτόματο έλεγχο ✓/✕ ή ανοιχτή καταγραφή υπόθεσης πριν το πείραμα'
                  : 'Switch between auto-check ✓/✕ or open pre-experiment hypothesis recording'
              }
            >
              {block.gradingMode === 'check'
                ? isEl ? 'Έλεγχος ✓/✕' : 'Auto-Check ✓/✕'
                : isEl ? 'Ανοιχτή Υπόθεση' : 'Open Hypothesis'}
            </button>
          </div>

          <div className="group/ed relative">
            <input
              type="text"
              value={block.sentence}
              onChange={(e) => {
                const nextSentence = e.target.value;
                onUpdateBlock(
                  {
                    ...block,
                    sentence: nextSentence,
                    pieces: splitSentenceIntoHypothesisPieces(nextSentence),
                  },
                  false
                );
              }}
              placeholder={
                isEl
                  ? 'π.χ. Όταν αυξάνεται η πίεση, τότε αυξάνεται η θερμοκρασία'
                  : 'e.g. When the pressure increases, then the temperature increases'
              }
              style={{ color: block.titleColor || '#1b2a4a' }}
              className="w-full pl-2 pr-6 py-1 rounded-md bg-[#fdfbf7]/90 border border-[#cfc8ba] text-xs font-bold hover:border-[#4a6278]/70 focus:outline-none focus:border-[#234978] transition-colors"
            />
            <Pencil className="w-3 h-3 text-[#5c768d] absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover/ed:opacity-80 group-focus-within/ed:opacity-80 transition-opacity pointer-events-none" />
          </div>
        </div>

        {/* 2. Interactive Jigsaw Preview: Teacher clicks any piece to toggle Fixed / Verb / Variable */}
        <div className="rounded-lg bg-[#fdfbf7]/75 border border-[#dfd8cb] p-2 space-y-1.5">
          <div className="flex flex-wrap items-center gap-y-1.5">
            {pieces.map((p, idx) => {
              const pal = getRolePalette(p.role);
              return (
                <JigsawPiece
                  key={p.id}
                  text={p.text}
                  hasLeftSocket={idx > 0}
                  hasRightTab={idx < pieces.length - 1}
                  fill={pal.fill}
                  stroke={pal.stroke}
                  textColor={pal.textColor}
                  clickable
                  fontStyle={fontStyle}
                  onClick={() => cycleRole(p.id)}
                  title={
                    isEl
                      ? `Ρόλος: ${p.role === 'fixed' ? 'Σταθερό' : p.role === 'verb' ? 'Ρήμα/Μεταβολή' : 'Μεταβλητή'} (κλικ για αλλαγή)`
                      : `Role: ${p.role} (click to cycle)`
                  }
                />
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[10px] text-[#5c768d] font-semibold">
            <span>{isEl ? 'Κλικ σε κομμάτι για αλλαγή:' : 'Click piece to toggle:'}</span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-[3px] bg-[#1b2a4a]" />
              {isEl ? 'Σταθερό' : 'Fixed'}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-[3px] bg-[#dfe7ef] border border-[#7b95ad]" />
              {isEl ? 'Ρήμα/Μεταβολή' : 'Verb/Change'}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-[3px] bg-[#ece9e1] border border-[#b8b0a0]" />
              {isEl ? 'Μεταβλητή/Μέγεθος' : 'Variable'}
            </span>
          </div>
        </div>

        {/* 3. Alternative Words (Distractors) for Verbs & Variables */}
        <div className="grid grid-cols-2 gap-2 text-[11px]">
          {/* Verb Alternatives */}
          <div className="rounded-lg bg-[#dfe7ef]/35 border border-[#b9c4ce] p-1.5 space-y-1">
            <div className="text-[10px] font-bold text-[#4a6278]">
              {isEl ? 'Εναλλακτικά Ρήματα / Μεταβολές' : 'Alternative Verbs / Changes'}
            </div>
            <div className="flex flex-wrap gap-1">
              {(block.verbAlternatives || []).map((w) => (
                <span
                  key={w}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#dfe7ef] border border-[#a9bac9] text-[10.5px] font-bold text-[#1b2a4a]"
                >
                  <span>{w}</span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateBlock(
                        { ...block, verbAlternatives: block.verbAlternatives.filter((x) => x !== w) },
                        true
                      )
                    }
                    className="text-[#5c768d] hover:text-[#7f1d2d] cursor-pointer"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex items-center gap-1">
              <input
                type="text"
                value={newVerbAlt}
                onChange={(e) => setNewVerbAlt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newVerbAlt.trim()) {
                    e.preventDefault();
                    onUpdateBlock(
                      {
                        ...block,
                        verbAlternatives: Array.from(new Set([...(block.verbAlternatives || []), newVerbAlt.trim()])),
                      },
                      true
                    );
                    setNewVerbAlt('');
                  }
                }}
                placeholder={isEl ? '+ π.χ. μειώνεται' : '+ e.g. decreases'}
                className="flex-1 min-w-0 px-1.5 py-0.5 rounded bg-white/90 border border-[#cfc8ba] text-[10.5px] focus:outline-none focus:border-[#234978]"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newVerbAlt.trim()) return;
                  onUpdateBlock(
                    {
                      ...block,
                      verbAlternatives: Array.from(new Set([...(block.verbAlternatives || []), newVerbAlt.trim()])),
                    },
                    true
                  );
                  setNewVerbAlt('');
                }}
                className="p-1 rounded bg-[#4a6278] text-white hover:bg-[#1b2a4a] cursor-pointer shrink-0"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Variable Alternatives */}
          <div className="rounded-lg bg-[#ece9e1]/55 border border-[#cfc8ba] p-1.5 space-y-1">
            <div className="text-[10px] font-bold text-[#5c768d]">
              {isEl ? 'Εναλλακτικές Μεταβλητές / Μεγέθη' : 'Alternative Variables'}
            </div>
            <div className="flex flex-wrap gap-1">
              {(block.variableAlternatives || []).map((w) => (
                <span
                  key={w}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#ece9e1] border border-[#c9c3b6] text-[10.5px] font-bold text-[#1b2a4a]"
                >
                  <span>{w}</span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateBlock(
                        { ...block, variableAlternatives: block.variableAlternatives.filter((x) => x !== w) },
                        true
                      )
                    }
                    className="text-[#5c768d] hover:text-[#7f1d2d] cursor-pointer"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex items-center gap-1">
              <input
                type="text"
                value={newVarAlt}
                onChange={(e) => setNewVarAlt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newVarAlt.trim()) {
                    e.preventDefault();
                    onUpdateBlock(
                      {
                        ...block,
                        variableAlternatives: Array.from(
                          new Set([...(block.variableAlternatives || []), newVarAlt.trim()])
                        ),
                      },
                      true
                    );
                    setNewVarAlt('');
                  }
                }}
                placeholder={isEl ? '+ π.χ. ο όγκος' : '+ e.g. the volume'}
                className="flex-1 min-w-0 px-1.5 py-0.5 rounded bg-white/90 border border-[#cfc8ba] text-[10.5px] focus:outline-none focus:border-[#234978]"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newVarAlt.trim()) return;
                  onUpdateBlock(
                    {
                      ...block,
                      variableAlternatives: Array.from(
                        new Set([...(block.variableAlternatives || []), newVarAlt.trim()])
                      ),
                    },
                    true
                  );
                  setNewVarAlt('');
                }}
                className="p-1 rounded bg-[#4a6278] text-white hover:bg-[#1b2a4a] cursor-pointer shrink-0"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- STUDENT MODE ---
  const interactivePieces = pieces.filter((p) => p.role !== 'fixed');
  const allFilled = interactivePieces.length > 0 && interactivePieces.every((p) => Boolean(studentSlots[p.id]));
  const hasAnyFilled = Object.keys(studentSlots).length > 0;

  const handleResetStudent = () => {
    setStudentSlots({});
    setChecked(false);
    setFeedbackMsg('none');
    setWorksheetBlockStatus(block.id, 'pending');
  };

  const placeWordInRole = (role: 'verb' | 'variable', word: string) => {
    const emptySlot = pieces.find((p) => p.role === role && !studentSlots[p.id]);
    const targetSlot = emptySlot || [...pieces].reverse().find((p) => p.role === role);
    if (!targetSlot) return;
    setStudentSlots((prev) => ({ ...prev, [targetSlot.id]: word }));
    setChecked(false);
    setFeedbackMsg('none');
    setWorksheetBlockStatus(block.id, 'pending');
  };

  const handleCheckOrRecord = () => {
    if (!allFilled) {
      playWorksheetWrongTone();
      return;
    }
    if (block.gradingMode === 'open') {
      setChecked(true);
      setFeedbackMsg('recorded');
      setWorksheetBlockStatus(block.id, 'correct');
      playWorksheetCorrectChime();
      return;
    }
    const allCorrect = interactivePieces.every(
      (p) => (studentSlots[p.id] || '').trim().toLowerCase() === p.text.trim().toLowerCase()
    );
    setChecked(true);
    if (allCorrect) {
      setFeedbackMsg('perfect');
      setWorksheetBlockStatus(block.id, 'correct');
      playWorksheetPerfectFanfare();
    } else {
      setFeedbackMsg('wrong');
      setWorksheetBlockStatus(block.id, 'wrong');
      playWorksheetWrongTone();
    }
  };

  return (
    <div className="space-y-2.5" style={fontStyle}>
      {/* Assembled Jigsaw Sentence */}
      <div
        className={`rounded-lg border p-2.5 transition-all duration-300 ${
          allFilled
            ? 'bg-[#fdfbf7]/94 border-[#b9c4ce] shadow-xs'
            : 'bg-[#fdfbf7]/80 border-[#dfd8cb]'
        }`}
      >
        <div className="flex flex-wrap items-center gap-y-2">
          {pieces.map((p, idx) => {
            if (p.role === 'fixed') {
              const pal = getRolePalette('fixed');
              return (
                <JigsawPiece
                  key={p.id}
                  text={p.text}
                  hasLeftSocket={idx > 0}
                  hasRightTab={idx < pieces.length - 1}
                  fill={pal.fill}
                  stroke={pal.stroke}
                  textColor={pal.textColor}
                  fontStyle={fontStyle}
                />
              );
            }

            const chosen = studentSlots[p.id];
            let state: 'normal' | 'empty' | 'correct' | 'wrong' = chosen ? 'normal' : 'empty';
            if (checked && chosen && block.gradingMode === 'check') {
              state = chosen.trim().toLowerCase() === p.text.trim().toLowerCase() ? 'correct' : 'wrong';
            } else if (checked && chosen && block.gradingMode === 'open') {
              state = 'correct';
            }
            const pal = getRolePalette(p.role, state);

            return (
              <JigsawPiece
                key={p.id}
                text={
                  chosen ||
                  (p.role === 'verb'
                    ? isEl ? '… μεταβολή …' : '… change …'
                    : isEl ? '… μέγεθος …' : '… variable …')
                }
                hasLeftSocket={idx > 0}
                hasRightTab={idx < pieces.length - 1}
                fill={pal.fill}
                stroke={pal.stroke}
                textColor={pal.textColor}
                dashed={!chosen}
                clickable={Boolean(chosen)}
                showRemoveX={Boolean(chosen)}
                fontStyle={fontStyle}
                title={chosen ? (isEl ? 'Κλικ για αφαίρεση' : 'Click to remove') : undefined}
                onClick={() => {
                  if (!chosen) return;
                  setStudentSlots((prev) => {
                    const next = { ...prev };
                    delete next[p.id];
                    return next;
                  });
                  setChecked(false);
                  setFeedbackMsg('none');
                  setWorksheetBlockStatus(block.id, 'pending');
                }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const payload = e.dataTransfer.getData('text/plain');
                  const [dragRole, ...rest] = payload.split(':');
                  const dragWord = rest.join(':');
                  if (dragRole === p.role && dragWord) {
                    setStudentSlots((prev) => ({ ...prev, [p.id]: dragWord }));
                    setChecked(false);
                    setFeedbackMsg('none');
                    setWorksheetBlockStatus(block.id, 'pending');
                  }
                }}
              />
            );
          })}
        </div>
      </div>

      {/* Categorized Jigsaw Piece Bank — softly dims once all slots are filled so eyes stay focused on the hypothesis */}
      <div
        className={`grid grid-cols-2 gap-2 transition-all duration-300 ${
          allFilled ? 'opacity-25 grayscale-[35%] hover:opacity-85 hover:grayscale-0' : 'opacity-100'
        }`}
      >
        {verbBank.length > 0 && (
          <div className="space-y-1">
            <div className="text-[9.5px] font-bold tracking-wider text-[#4a6278]">
              {isEl ? 'ΜΕΤΑΒΟΛΗ (ΡΗΜΑΤΑ)' : 'CHANGE (VERBS)'}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {verbBank.map((w) => {
                const pal = getRolePalette('verb');
                return (
                  <JigsawPiece
                    key={`vb-${w}`}
                    text={w}
                    hasLeftSocket={false}
                    hasRightTab
                    fill={pal.fill}
                    stroke={pal.stroke}
                    textColor={pal.textColor}
                    clickable
                    draggable
                    fontStyle={fontStyle}
                    onClick={() => placeWordInRole('verb', w)}
                    onDragStart={(e) => e.dataTransfer.setData('text/plain', `verb:${w}`)}
                  />
                );
              })}
            </div>
          </div>
        )}

        {variableBank.length > 0 && (
          <div className="space-y-1">
            <div className="text-[9.5px] font-bold tracking-wider text-[#5c768d]">
              {isEl ? 'ΜΕΤΑΒΛΗΤΕΣ / ΜΕΓΕΘΗ' : 'VARIABLES / QUANTITIES'}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {variableBank.map((w) => {
                const pal = getRolePalette('variable');
                return (
                  <JigsawPiece
                    key={`vr-${w}`}
                    text={w}
                    hasLeftSocket={false}
                    hasRightTab
                    fill={pal.fill}
                    stroke={pal.stroke}
                    textColor={pal.textColor}
                    clickable
                    draggable
                    fontStyle={fontStyle}
                    onClick={() => placeWordInRole('variable', w)}
                    onDragStart={(e) => e.dataTransfer.setData('text/plain', `variable:${w}`)}
                  />
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Footer: Feedback & Check/Record */}
      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#dfd8cb]/80">
        <div className="text-[11px] font-bold min-w-0">
          {feedbackMsg === 'perfect' && (
            <span className="inline-flex items-center gap-1 text-[#236b47]">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              {isEl ? 'Άριστα! Η υπόθεση είναι σωστή!' : 'Perfect! Your hypothesis is correct!'}
            </span>
          )}
          {feedbackMsg === 'wrong' && (
            <span className="text-[#7f1d2d]">
              {isEl
                ? '✕ Συντακτικά σωστή πρόταση, αλλά η υπόθεση δεν επιβεβαιώνεται — ξαναδοκίμασε!'
                : '✕ Syntactically valid, but scientifically incorrect — try again!'}
            </span>
          )}
          {feedbackMsg === 'recorded' && (
            <span className="inline-flex items-center gap-1 text-[#236b47]">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              {isEl ? 'Η υπόθεσή σου καταγράφηκε!' : 'Your hypothesis was recorded!'}
            </span>
          )}
          {feedbackMsg === 'none' && (
            <span className="font-semibold text-[#5c768d]">
              {isEl ? 'Πάτα ή σύρε τα κομμάτια puzzle για να φτιάξεις την υπόθεσή σου' : 'Tap or drag puzzle pieces to build your hypothesis'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={!hasAnyFilled && !checked}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={handleResetStudent}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#fdfbf7]/90 hover:bg-white disabled:opacity-40 border border-[#cfc8ba] text-[#4a6278] hover:text-[#1b2a4a] text-[11px] font-bold transition cursor-pointer disabled:cursor-not-allowed"
            title={isEl ? 'Επαναφορά στο αρχικό' : 'Reset to initial state'}
          >
            <RotateCcw className="w-3 h-3" />
            <span>{isEl ? 'Επαναφορά' : 'Reset'}</span>
          </button>
          <button
            type="button"
            disabled={!allFilled}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={handleCheckOrRecord}
            className="px-2.5 py-1 rounded-lg bg-[#1b2a4a] hover:bg-[#234978] disabled:opacity-40 text-white text-[11px] font-bold transition cursor-pointer disabled:cursor-not-allowed"
          >
            {block.gradingMode === 'open'
              ? isEl ? '✓ Καταγραφή' : '✓ Record'
              : isEl ? '✓ Έλεγχος' : '✓ Check'}
          </button>
        </div>
      </div>
    </div>
  );
};
