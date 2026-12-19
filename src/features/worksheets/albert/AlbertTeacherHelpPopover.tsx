import React, { useEffect, useRef, useState } from 'react';
import { GripHorizontal, Loader2, Sparkles, X } from 'lucide-react';
import type { WorksheetBlockObject, WorksheetHelpMode } from '../types';
import {
  PEDAGOGICAL_STRATEGIES,
  SKILL_TAG_SPECS,
  type WorksheetPedagogicalStrategy,
  type WorksheetSkillTag,
} from '../pedagogicalStrategies';
import { ALBERT_AVATAR_URL, generateAlbertHint } from './albertTutorService';

export interface AlbertTeacherHelpPopoverProps {
  block: WorksheetBlockObject;
  locale: 'el' | 'en';
  onUpdateBlock: (next: WorksheetBlockObject, recordUndo: boolean) => void;
  onClose: () => void;
}

/**
 * Two-Tier Warm Liquid Glass Popover for Teachers to configure Albert's help level per closed-ended question:
 * - Draggable by its header + resizable from the bottom-right corner so long hint text is never clipped.
 * - 'none': No help button shown to the student (default — quiz/exam mode)
 * - 'hint': Static guiding hint shown by Albert (can be auto-generated with AI & edited by the teacher; 0 student AI cost)
 * - 'agent': Open 3-level Socratic AI Science Tutor (guided inquiry, never reveals the answer)
 */
export const AlbertTeacherHelpPopover: React.FC<AlbertTeacherHelpPopoverProps> = ({
  block,
  locale,
  onUpdateBlock,
  onClose,
}) => {
  const isEl = locale === 'el';
  const helpMode: WorksheetHelpMode = block.helpMode || 'none';
  const [isGenHint, setIsGenHint] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [size, setSize] = useState<{ w: number; h: number | null }>({ w: 326, h: null });
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    mode: 'move' | 'resize';
    startClientX: number;
    startClientY: number;
    scale: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  useEffect(() => {
    const onPointerDownOutside = (e: PointerEvent) => {
      if (dragRef.current) return;
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onPointerMove = (e: PointerEvent) => {
      const st = dragRef.current;
      if (!st) return;
      const dx = (e.clientX - st.startClientX) / st.scale;
      const dy = (e.clientY - st.startClientY) / st.scale;
      if (st.mode === 'move') {
        setOffset({ x: Math.round(st.origX + dx), y: Math.round(st.origY + dy) });
      } else {
        const nextW = Math.round(Math.max(290, Math.min(560, st.origW + dx)));
        const nextH = Math.round(Math.max(230, Math.min(520, st.origH + dy)));
        const dw = nextW - st.origW;
        // Compensate `right-1` anchoring so the left edge stays pinned and the bottom-right corner tracks the pointer 1:1
        setOffset({ x: Math.round(st.origX + dw), y: st.origY });
        setSize({ w: nextW, h: nextH });
      }
    };
    const onPointerUp = () => {
      dragRef.current = null;
    };
    window.addEventListener('pointerdown', onPointerDownOutside, true);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointerdown', onPointerDownOutside, true);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [onClose]);

  const beginDrag = (mode: 'move' | 'resize', e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const el = popoverRef.current;
    const rect = el?.getBoundingClientRect();
    const logicalW = el?.offsetWidth || size.w;
    const logicalH = el?.offsetHeight || size.h || 260;
    const scale = rect && logicalW > 0 ? Math.max(0.25, rect.width / logicalW) : 1;
    dragRef.current = {
      mode,
      startClientX: e.clientX,
      startClientY: e.clientY,
      scale,
      origX: offset.x,
      origY: offset.y,
      origW: logicalW,
      origH: logicalH,
    };
  };

  const setMode = (nextMode: WorksheetHelpMode) => {
    setGenError(null);
    onUpdateBlock({ ...block, helpMode: nextMode }, true);
  };

  const handleGenerateHint = async () => {
    if (isGenHint) return;
    setIsGenHint(true);
    setGenError(null);
    try {
      const hint = await generateAlbertHint(block, locale);
      onUpdateBlock(
        {
          ...block,
          helpMode: helpMode === 'none' ? 'hint' : helpMode,
          hintText: hint,
        },
        true
      );
    } catch (err: any) {
      setGenError(
        err?.message ||
          (isEl
            ? 'Αδυναμία δημιουργίας υπόδειξης αυτή τη στιγμή.'
            : 'Could not generate hint right now.')
      );
    } finally {
      setIsGenHint(false);
    }
  };

  return (
    <div
      ref={popoverRef}
      data-popover-panel="true"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{
        width: `${size.w}px`,
        height: size.h ? `${size.h}px` : undefined,
        transform: offset.x || offset.y ? `translate(${offset.x}px, ${offset.y}px)` : undefined,
        backgroundColor: 'rgba(253, 251, 247, 0.84)',
        backdropFilter: 'blur(28px) saturate(190%)',
        WebkitBackdropFilter: 'blur(28px) saturate(190%)',
      }}
      className="absolute right-1 top-1 z-[120] flex flex-col rounded-xl border border-white/90 ring-1 ring-[#cfc8ba]/85 shadow-[0_18px_42px_-12px_rgba(27,42,74,0.28),inset_0_1px_0_rgba(255,255,255,0.96)] p-3 text-[#1b2a4a] space-y-2.5"
    >
      {/* Draggable Header */}
      <div
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          beginDrag('move', e);
        }}
        className="flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing select-none shrink-0"
        title={isEl ? 'Σύρε από εδώ για μετακίνηση' : 'Drag header to move'}
      >
        <div className="flex items-center gap-2 min-w-0">
          <GripHorizontal className="w-3.5 h-3.5 text-[#5c768d]/75 shrink-0" />
          <img
            src={ALBERT_AVATAR_URL}
            alt="Αλβέρτος"
            className="w-8 h-8 rounded-full object-cover border-2 border-[#234978]/25 shrink-0 pointer-events-none"
          />
          <div className="min-w-0">
            <div className="text-[11.5px] font-extrabold text-[#1b2a4a] leading-tight truncate">
              {isEl ? 'Βοήθεια Αλβέρτου (Μαθητής)' : 'Albert Help (Student)'}
            </div>
            <div className="text-[10px] text-[#5c768d] leading-tight truncate">
              {isEl ? 'Επίπεδο καθοδήγησης για αυτή την ερώτηση' : 'Guidance level for this question'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-md text-[#5c768d] hover:text-[#1b2a4a] hover:bg-white/80 cursor-pointer shrink-0"
          title={isEl ? 'Κλείσιμο' : 'Close'}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 3-Mode Segmented Control */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#ece7dc]/85 border border-[#d6cfc2] text-[10.5px] shrink-0">
        <button
          type="button"
          onClick={() => setMode('none')}
          className={`py-1 px-1.5 rounded-md font-bold transition cursor-pointer ${
            helpMode === 'none'
              ? 'bg-[#1b2a4a] text-white shadow-2xs'
              : 'text-[#4a6278] hover:text-[#1b2a4a]'
          }`}
        >
          {isEl ? 'Χωρίς' : 'None'}
        </button>
        <button
          type="button"
          onClick={() => setMode('hint')}
          className={`py-1 px-1.5 rounded-md font-bold transition cursor-pointer ${
            helpMode === 'hint'
              ? 'bg-[#1b2a4a] text-white shadow-2xs'
              : 'text-[#4a6278] hover:text-[#1b2a4a]'
          }`}
        >
          {isEl ? 'Μικρό Hint' : 'Short Hint'}
        </button>
        <button
          type="button"
          onClick={() => setMode('agent')}
          className={`py-1 px-1.5 rounded-md font-bold transition cursor-pointer ${
            helpMode === 'agent'
              ? 'bg-[#1b2a4a] text-white shadow-2xs'
              : 'text-[#4a6278] hover:text-[#1b2a4a]'
          }`}
        >
          {isEl ? 'Ανοιχτός AI' : 'Open AI'}
        </button>
      </div>

      {/* Mode Details */}
      {helpMode === 'none' && (
        <div className="rounded-lg bg-[#f3f0e8]/85 border border-[#dfd8cb] p-2 text-[10.5px] text-[#5c768d] leading-snug">
          {isEl
            ? 'Δεν εμφανίζεται κουμπί βοήθειας στον μαθητή (ιδανικό για αξιολόγηση / διαγώνισμα).'
            : 'No help button is shown to the student (ideal for quizzes / assessments).'}
        </div>
      )}

      {helpMode === 'hint' && (
        <div className="flex-1 min-h-0 flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2 shrink-0">
            <span className="text-[10.5px] font-bold text-[#4a6278]">
              {isEl ? 'Υπόδειξη Αλβέρτου (χωρίς λύση)' : 'Albert Hint (no spoilers)'}
            </span>
            <button
              type="button"
              disabled={isGenHint}
              onClick={handleGenerateHint}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] bg-[#234978] hover:bg-[#1b2a4a] disabled:opacity-60 text-white text-[10.5px] font-bold transition cursor-pointer"
            >
              {isGenHint ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Sparkles className="w-3 h-3" />
              )}
              <span>{isGenHint ? (isEl ? 'Γράφει…' : 'Writing…') : isEl ? 'AI Hint' : 'AI Hint'}</span>
            </button>
          </div>
          <textarea
            rows={4}
            value={block.hintText || ''}
            onChange={(e) => onUpdateBlock({ ...block, hintText: e.target.value }, false)}
            placeholder={
              isEl
                ? 'Γράψε μια σύντομη υπόδειξη ή πάτα «AI Hint» για αυτόματη δημιουργία...'
                : 'Write a short guiding hint or click "AI Hint" to generate one...'
            }
            className="w-full flex-1 min-h-[98px] rounded-lg bg-white/95 border border-[#cfc8ba] focus:border-[#234978] p-2 text-[11.5px] text-[#1b2a4a] leading-snug focus:outline-none resize-none"
          />
          <div className="text-[9.5px] text-[#5c768d] shrink-0 pr-4">
            {isEl
              ? 'Αποθηκεύεται στο φύλλο — 0 AI tokens όταν το ανοίγουν οι μαθητές.'
              : 'Saved inside the worksheet — zero AI tokens when students view it.'}
          </div>
        </div>
      )}

      {helpMode === 'agent' && (
        <div className="flex-1 min-h-0 flex flex-col gap-2">
          <div className="rounded-lg bg-[#eef4fa]/90 border border-[#bfd1e6] p-2 text-[10.5px] text-[#1b2a4a] space-y-1 leading-snug shrink-0">
            <div className="font-extrabold flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-[#234978]" />
              <span>{isEl ? 'Σωκρατικός Βοηθός Αλβέρτος (3 επίπεδα)' : 'Socratic Tutor Albert (3 levels)'}</span>
            </div>
            <div className="text-[#4a6278]">
              {isEl
                ? 'Καθοδηγεί τον μαθητή με απλές ερωτήσεις διερεύνησης. Ποτέ δεν δίνει έτοιμη την απάντηση — ο διάλογος καταγράφεται στα στατιστικά.'
                : 'Guides the student step-by-step with inquiry questions. Never reveals the answer — dialogue is logged in Teacher stats.'}
            </div>
          </div>

          {/* Pedagogical Strategy & Skill Tag Alignment */}
          <div className="grid grid-cols-2 gap-1.5 shrink-0">
            <label className="space-y-0.5">
              <span className="block text-[9.5px] font-bold text-[#4a6278]">
                {isEl ? 'Στρατηγική Αλβέρτου:' : 'Albert Strategy:'}
              </span>
              <select
                value={block.pedagogicalStrategy || ''}
                onChange={(e) =>
                  onUpdateBlock(
                    {
                      ...block,
                      pedagogicalStrategy:
                        (e.target.value as WorksheetPedagogicalStrategy) || undefined,
                    },
                    true
                  )
                }
                className="w-full px-1.5 py-1 rounded-md bg-white/95 border border-[#cfc8ba] text-[10.5px] font-bold text-[#1b2a4a] focus:outline-none focus:border-[#234978]"
              >
                <option value="">{isEl ? 'Γενική Σωκρατική' : 'General Socratic'}</option>
                {PEDAGOGICAL_STRATEGIES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.shortLabelEl}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-0.5">
              <span className="block text-[9.5px] font-bold text-[#4a6278]">
                {isEl ? 'Δεξιότητα:' : 'Skill Tag:'}
              </span>
              <select
                value={block.skillTag || ''}
                onChange={(e) =>
                  onUpdateBlock(
                    {
                      ...block,
                      skillTag: (e.target.value as WorksheetSkillTag) || undefined,
                    },
                    true
                  )
                }
                className="w-full px-1.5 py-1 rounded-md bg-white/95 border border-[#cfc8ba] text-[10.5px] font-bold text-[#1b2a4a] focus:outline-none focus:border-[#234978]"
              >
                <option value="">{isEl ? '— Χωρίς —' : '— None —'}</option>
                {(Object.keys(SKILL_TAG_SPECS) as WorksheetSkillTag[]).map((k) => (
                  <option key={k} value={k}>
                    {SKILL_TAG_SPECS[k].shortEl}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Max Turns Selector: 5 or 10 Q&A turns */}
          <div className="flex items-center justify-between gap-2 shrink-0">
            <span className="text-[10.5px] font-bold text-[#4a6278]">
              {isEl ? 'Όριο ερωταπαντήσεων:' : 'Max Q&A turns:'}
            </span>
            <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-[#ece7dc]/90 border border-[#d6cfc2] text-[10.5px]">
              {([5, 10] as const).map((n) => {
                const active = (block.albertMaxTurns === 10 ? 10 : 5) === n;
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => onUpdateBlock({ ...block, albertMaxTurns: n }, true)}
                    className={`px-2 py-0.5 rounded-md font-bold transition cursor-pointer ${
                      active
                        ? 'bg-[#1b2a4a] text-white shadow-2xs'
                        : 'text-[#4a6278] hover:text-[#1b2a4a]'
                    }`}
                  >
                    {isEl ? `Έως ${n}` : `Up to ${n}`}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex-1 min-h-0 flex flex-col gap-1">
            <span className="text-[10px] font-bold text-[#4a6278] shrink-0">
              {isEl ? 'Προαιρετική οδηγία στον Αλβέρτο (τι να τονίσει):' : 'Optional teacher note for Albert:'}
            </span>
            <textarea
              rows={2}
              value={block.hintText || ''}
              onChange={(e) => onUpdateBlock({ ...block, hintText: e.target.value }, false)}
              placeholder={
                isEl
                  ? 'π.χ. Θύμισέ τους το πείραμα με τα βαρίδια...'
                  : 'e.g. Remind them of the spring experiment...'
              }
              className="w-full flex-1 min-h-[54px] rounded-lg bg-white/95 border border-[#cfc8ba] focus:border-[#234978] px-2 py-1.5 text-[11px] text-[#1b2a4a] focus:outline-none resize-none"
            />
          </div>
        </div>
      )}

      {genError && (
        <div className="rounded-md bg-rose-50 border border-rose-200 px-2 py-1 text-[10.5px] text-rose-700 font-semibold shrink-0">
          {genError}
        </div>
      )}

      {/* Bottom-Right Diagonal Resize Grip */}
      <div
        onPointerDown={(e) => beginDrag('resize', e)}
        title={isEl ? 'Σύρε για αλλαγή μεγέθους' : 'Drag to resize'}
        className="absolute bottom-1 right-1 w-4 h-4 cursor-nwse-resize flex items-end justify-end p-0.5 text-[#5c768d]/70 hover:text-[#1b2a4a] select-none"
      >
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
          <path d="M9 1L1 9M9 5L5 9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      </div>
    </div>
  );
};

