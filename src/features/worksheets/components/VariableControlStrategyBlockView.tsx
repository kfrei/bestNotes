import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  FlaskConical,
  Lock,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Timer,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import type { VariableControlItem, VariableControlWorksheetBlock } from '../types';
import { resolveWorksheetFontStyle } from './WorksheetTypographyPopover';
import {
  playWorksheetPerfectFanfare,
  playWorksheetWrongTone,
} from '../worksheetAudioFeedback';
import { setWorksheetBlockStatus } from '../worksheetIndexUtils';
import { recordStudentStepAnswer } from '../../teacherPortal/studentSessionStore';

type VariableRole = 'vary' | 'constant';

interface StudentVariableChoice {
  role: VariableRole;
  constantIdx: number;
  varyIndices: number[];
}

export interface VariableControlStrategyBlockViewProps {
  block: VariableControlWorksheetBlock;
  locale: 'el' | 'en';
  isStudentMode: boolean;
  onUpdateBlock: (next: VariableControlWorksheetBlock, recordUndo: boolean) => void;
  /** Live summary of student's current role/slider choices for Albert AI Tutor */
  onStudentSelectionChange?: (summary: string) => void;
}

function makeVarId(): string {
  return `vc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function buildInitialChoices(
  variables: VariableControlItem[]
): Record<string, StudentVariableChoice> {
  const map: Record<string, StudentVariableChoice> = {};
  variables.forEach((v, idx) => {
    const len = Math.max(1, v.sliderValues.length);
    const mid = Math.min(1, len - 1);
    const varyDefaults =
      len >= 3 ? [0, Math.floor((len - 1) / 2), len - 1] : len === 2 ? [0, 1] : [0];
    map[v.id] = {
      role: idx === 0 ? 'vary' : 'constant',
      constantIdx: mid,
      varyIndices: varyDefaults,
    };
  });
  return map;
}

export const VariableControlStrategyBlockView: React.FC<
  VariableControlStrategyBlockViewProps
> = ({ block, locale, isStudentMode, onUpdateBlock, onStudentSelectionChange }) => {
  const isEl = locale === 'el';
  const fontStyle = resolveWorksheetFontStyle(block.fontFamily, block.isBold ?? false);

  // Teacher can toggle between editing the variables and previewing the student experience
  const [teacherTab, setTeacherTab] = useState<'edit' | 'preview'>('edit');
  const showStudentUi = isStudentMode || teacherTab === 'preview';

  const [choices, setChoices] = useState<Record<string, StudentVariableChoice>>(() =>
    buildInitialChoices(block.variables)
  );
  const [trialMeasurements, setTrialMeasurements] = useState<Record<number, string>>({});
  const [checkedStatus, setCheckedStatus] = useState<'idle' | 'ok' | 'warn' | 'error'>('idle');
  const [feedbackText, setFeedbackText] = useState<string>('');
  const [rawSliderDrafts, setRawSliderDrafts] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const v of block.variables) init[v.id] = v.sliderValues.join(', ');
    return init;
  });

  // Keep student choices & raw drafts synchronized whenever teacher adds/edits/removes variables
  useEffect(() => {
    setChoices((prev) => {
      const next: Record<string, StudentVariableChoice> = {};
      block.variables.forEach((v, idx) => {
        const len = Math.max(1, v.sliderValues.length);
        const existing = prev[v.id];
        if (existing) {
          const validVary = existing.varyIndices.filter((i) => i >= 0 && i < len);
          next[v.id] = {
            role: existing.role,
            constantIdx: Math.min(existing.constantIdx, len - 1),
            varyIndices:
              validVary.length > 0 ? validVary : len >= 2 ? [0, len - 1] : [0],
          };
        } else {
          const mid = Math.min(1, len - 1);
          next[v.id] = {
            role: idx === 0 && Object.keys(prev).length === 0 ? 'vary' : 'constant',
            constantIdx: mid,
            varyIndices: len >= 3 ? [0, Math.floor((len - 1) / 2), len - 1] : len === 2 ? [0, 1] : [0],
          };
        }
      });
      return next;
    });
    setRawSliderDrafts((prev) => {
      const next: Record<string, string> = {};
      for (const v of block.variables) {
        next[v.id] = prev[v.id] ?? v.sliderValues.join(', ');
      }
      return next;
    });
  }, [block.variables]);

  // Build live CVS diagnostic summary for Albert AI Tutor whenever student tweaks roles/sliders
  const liveAlbertSelectionSummary = useMemo(() => {
    const varyingParts: string[] = [];
    const constantParts: string[] = [];
    const varyingVars: VariableControlItem[] = [];

    for (const v of block.variables) {
      const ch = choices[v.id];
      if (!ch) continue;
      if (ch.role === 'vary') {
        varyingVars.push(v);
        const vals = ch.varyIndices
          .map((i) => v.sliderValues[i])
          .filter((x) => x !== undefined)
          .join(', ');
        varyingParts.push(`${v.name} [${vals}${v.unit ? ' ' + v.unit : ''}]`);
      } else {
        const val = v.sliderValues[ch.constantIdx] ?? v.sliderValues[0] ?? '—';
        constantParts.push(`${v.name} = ${val}${v.unit ? ' ' + v.unit : ''}`);
      }
    }

    let diagCode = 'VALID';
    if (varyingVars.length === 0) {
      diagCode = '0_VARYING';
    } else if (varyingVars.length > 1) {
      diagCode = '2_VARYING';
    } else {
      const chosen = varyingVars[0];
      const count = choices[chosen.id]?.varyIndices.length || 0;
      if (count < 2) {
        diagCode = 'SINGLE_VALUE';
      } else if (block.expectedVaryVariableId && chosen.id !== block.expectedVaryVariableId) {
        diagCode = 'WRONG_TARGET';
      }
    }

    const varyStr = varyingParts.length > 0 ? varyingParts.join(', ') : (isEl ? 'καμία' : 'none');
    const constStr = constantParts.length > 0 ? constantParts.join(', ') : (isEl ? 'καμία' : 'none');
    return `DIAGNOSIS=${diagCode} | ${isEl ? 'ΜΕΤΑΒΑΛΛΩ' : 'VARY'}: ${varyStr} | ${isEl ? 'ΣΤΑΘΕΡΗ' : 'CONSTANT'}: ${constStr}`;
  }, [block.expectedVaryVariableId, block.variables, choices, isEl]);

  useEffect(() => {
    onStudentSelectionChange?.(liveAlbertSelectionSummary);
  }, [liveAlbertSelectionSummary, onStudentSelectionChange]);

  const stopDrag = (e: React.PointerEvent | React.MouseEvent) => {
    e.stopPropagation();
  };

  const setVarRole = (varId: string, role: VariableRole) => {
    setChoices((prev) => ({
      ...prev,
      [varId]: { ...(prev[varId] || { role, constantIdx: 0, varyIndices: [0, 1] }), role },
    }));
    setCheckedStatus('idle');
    setFeedbackText('');
  };

  const setConstantIdx = (varId: string, idx: number) => {
    setChoices((prev) => ({
      ...prev,
      [varId]: {
        ...(prev[varId] || { role: 'constant', constantIdx: idx, varyIndices: [0, 1] }),
        constantIdx: idx,
      },
    }));
    setCheckedStatus('idle');
    setFeedbackText('');
  };

  const toggleVaryIdx = (varId: string, idx: number) => {
    setChoices((prev) => {
      const cur = prev[varId] || { role: 'vary', constantIdx: 0, varyIndices: [0, 1] };
      const exists = cur.varyIndices.includes(idx);
      let nextIndices = exists
        ? cur.varyIndices.filter((i) => i !== idx)
        : [...cur.varyIndices, idx].sort((a, b) => a - b);
      if (nextIndices.length === 0) nextIndices = [idx];
      return {
        ...prev,
        [varId]: { ...cur, varyIndices: nextIndices },
      };
    });
    setCheckedStatus('idle');
    setFeedbackText('');
  };

  const handleResetStudent = () => {
    setChoices(buildInitialChoices(block.variables));
    setTrialMeasurements({});
    setCheckedStatus('idle');
    setFeedbackText('');
    setWorksheetBlockStatus(block.id, 'pending');
  };

  const handleCheckStrategy = () => {
    const varyingVars = block.variables.filter((v) => choices[v.id]?.role === 'vary');

    if (varyingVars.length === 0) {
      setCheckedStatus('warn');
      setFeedbackText(
        isEl
          ? 'Επίλεξε 1 μεταβλητή σε «ΜΕΤΑΒΑΛΛΩ» για να δοκιμάσεις πώς επηρεάζει το αποτέλεσμα.'
          : 'Select 1 variable to VARY so you can test how it affects the result.'
      );
      playWorksheetWrongTone();
      setWorksheetBlockStatus(block.id, 'wrong');
      return;
    }

    if (varyingVars.length > 1) {
      const names = varyingVars.map((v) => v.name).join(' & ');
      setCheckedStatus('error');
      setFeedbackText(
        isEl
          ? `Προσοχή! Μεταβάλλεις ${varyingVars.length} μεταβλητές ταυτόχρονα (${names}). Για δίκαιη δοκιμή άλλαζε μόνο 1 κάθε φορά!`
          : `Careful! You are varying ${varyingVars.length} variables at once (${names}). For a fair test, vary only 1 at a time!`
      );
      playWorksheetWrongTone();
      setWorksheetBlockStatus(block.id, 'wrong');
      if (isStudentMode) {
        recordStudentStepAnswer({
          blockId: block.id,
          blockKind: 'variable-control',
          blockTitle: block.title,
          status: 'wrong',
          answerSummary: `Varying ${varyingVars.length}: ${names}`,
        });
      }
      return;
    }

    const chosen = varyingVars[0];
    const chosenIndices = choices[chosen.id]?.varyIndices || [];
    if (chosenIndices.length < 2) {
      setCheckedStatus('warn');
      setFeedbackText(
        isEl
          ? `Επίλεξε τουλάχιστον 2 διαφορετικές τιμές δοκιμής στο slider για τη μεταβλητή «${chosen.name}».`
          : `Select at least 2 different trial values on the slider for "${chosen.name}".`
      );
      playWorksheetWrongTone();
      setWorksheetBlockStatus(block.id, 'wrong');
      return;
    }

    if (block.expectedVaryVariableId && chosen.id !== block.expectedVaryVariableId) {
      const targetVar = block.variables.find((v) => v.id === block.expectedVaryVariableId);
      setCheckedStatus('warn');
      setFeedbackText(
        isEl
          ? `Έχεις σωστό κανόνα (1 μεταβλητή), αλλά σε αυτή τη δραστηριότητα διερευνούμε τη μεταβλητή «${targetVar?.name || ''}».`
          : `Good fair-test rule (1 variable), but this activity focuses on varying "${targetVar?.name || ''}".`
      );
      playWorksheetWrongTone();
      setWorksheetBlockStatus(block.id, 'wrong');
      return;
    }

    const valsSummary = chosenIndices
      .map((i) => chosen.sliderValues[i])
      .filter((x) => x !== undefined)
      .join(', ');
    setCheckedStatus('ok');
    setFeedbackText(
      isEl
        ? `Σωστή στρατηγική! Μεταβάλλεις μόνο «${chosen.name}» (${valsSummary}${chosen.unit ? ' ' + chosen.unit : ''}) και κρατάς σταθερές τις υπόλοιπες.`
        : `Great fair test! You vary only "${chosen.name}" (${valsSummary}${chosen.unit ? ' ' + chosen.unit : ''}) and keep all others constant.`
    );
    playWorksheetPerfectFanfare();
    setWorksheetBlockStatus(block.id, 'correct');

    if (isStudentMode) {
      recordStudentStepAnswer({
        blockId: block.id,
        blockKind: 'variable-control',
        blockTitle: block.title,
        status: 'correct',
        answerSummary: `${chosen.name}: [${valsSummary}]`,
      });
    }
  };

  // Compute trial rows for the live Trial Plan table
  const trialRows = useMemo(() => {
    const varyingVars = block.variables.filter((v) => choices[v.id]?.role === 'vary');
    const count =
      varyingVars.length === 1
        ? Math.max(1, choices[varyingVars[0].id]?.varyIndices.length || 1)
        : varyingVars.length > 1
        ? Math.max(
            1,
            ...varyingVars.map((v) => choices[v.id]?.varyIndices.length || 1)
          )
        : 1;

    return Array.from({ length: count }, (_, trialIdx) => ({
      trialIdx,
      cells: block.variables.map((v) => {
        const ch = choices[v.id];
        if (!ch) return { text: v.sliderValues[0] || '—', isVary: false };
        if (ch.role === 'vary') {
          const valIdx =
            ch.varyIndices[Math.min(trialIdx, ch.varyIndices.length - 1)] ?? 0;
          const val = v.sliderValues[valIdx] ?? '—';
          return { text: `${val}${v.unit ? ' ' + v.unit : ''}`, isVary: true };
        }
        const val = v.sliderValues[ch.constantIdx] ?? v.sliderValues[0] ?? '—';
        return { text: `${val}${v.unit ? ' ' + v.unit : ''}`, isVary: false };
      }),
    }));
  }, [block.variables, choices]);

  // Teacher editing helpers
  const updateVariable = (
    varId: string,
    patch: Partial<VariableControlItem>,
    recordUndo = false
  ) => {
    const nextVars = block.variables.map((v) =>
      v.id === varId ? { ...v, ...patch } : v
    );
    onUpdateBlock({ ...block, variables: nextVars }, recordUndo);
  };

  const handleAddVariable = () => {
    const nextNum = block.variables.length + 1;
    const newVar: VariableControlItem = {
      id: makeVarId(),
      name: isEl ? `Μεταβλητή ${nextNum}` : `Variable ${nextNum}`,
      unit: '',
      sliderValues: ['10', '20', '30', '40'],
    };
    setRawSliderDrafts((prev) => ({
      ...prev,
      [newVar.id]: newVar.sliderValues.join(', '),
    }));
    onUpdateBlock({ ...block, variables: [...block.variables, newVar] }, true);
  };

  const handleRemoveVariable = (varId: string) => {
    if (block.variables.length <= 1) return;
    const nextVars = block.variables.filter((v) => v.id !== varId);
    const nextExpected =
      block.expectedVaryVariableId === varId ? undefined : block.expectedVaryVariableId;
    onUpdateBlock(
      { ...block, variables: nextVars, expectedVaryVariableId: nextExpected },
      true
    );
  };

  return (
    <div className="space-y-3" style={fontStyle}>
      {/* Top sub-bar: Prompt + Teacher Edit/Preview toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[12px] text-[#475569] min-w-0">
          <FlaskConical className="w-3.5 h-3.5 text-[#234978] shrink-0" />
          <span className="font-medium text-[#1b2a4a] truncate">
            {block.prompt ||
              (isEl
                ? 'Επίλεξε 1 μεταβλητή για αλλαγή και κράτησε τις υπόλοιπες σταθερές.'
                : 'Choose 1 variable to vary and keep the rest constant.')}
          </span>
        </div>

        {!isStudentMode && (
          <div
            onPointerDown={stopDrag}
            className="inline-flex bg-[#f1ede4] p-0.5 rounded-lg border border-[#dfd8cb] shrink-0"
          >
            <button
              type="button"
              onClick={() => setTeacherTab('edit')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition ${
                teacherTab === 'edit'
                  ? 'bg-[#1b2a4a] text-white shadow-sm'
                  : 'text-[#64748b] hover:text-[#1b2a4a]'
              }`}
            >
              {isEl ? 'Καθηγητής' : 'Teacher'}
            </button>
            <button
              type="button"
              onClick={() => setTeacherTab('preview')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition ${
                teacherTab === 'preview'
                  ? 'bg-[#1b2a4a] text-white shadow-sm'
                  : 'text-[#64748b] hover:text-[#1b2a4a]'
              }`}
            >
              {isEl ? 'Μαθητής' : 'Student'}
            </button>
          </div>
        )}
      </div>

      {/* TEACHER EDIT MODE */}
      {!showStudentUi ? (
        <div
          onPointerDown={stopDrag}
          className="space-y-3 rounded-xl border border-[#e5dfd3] bg-[#faf7f0]/75 p-3"
        >
          {/* Inquiry Prompt + Measured Variable */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="sm:col-span-6 space-y-1">
              <label className="block text-[10px] font-bold tracking-wider text-[#64748b]">
                {isEl ? 'ΕΡΩΤΗΜΑ ΔΙΕΡΕΥΝΗΣΗΣ' : 'INQUIRY QUESTION'}
              </label>
              <input
                type="text"
                value={block.prompt}
                onChange={(e) =>
                  onUpdateBlock({ ...block, prompt: e.target.value }, false)
                }
                onBlur={() => onUpdateBlock({ ...block }, true)}
                placeholder={
                  isEl
                    ? 'π.χ. Από τι εξαρτάται η περίοδος του εκκρεμούς;'
                    : 'e.g. What affects the pendulum period?'
                }
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#d6cfc0] bg-white text-[12px] text-[#1b2a4a] focus:outline-none focus:border-[#234978]"
              />
            </div>

            <div className="sm:col-span-4 space-y-1">
              <label className="block text-[10px] font-bold tracking-wider text-[#0f766e]">
                {isEl ? 'ΤΙ ΘΑ ΜΕΤΡΗΘΕΙ (ΑΠΟΤΕΛΕΣΜΑ)' : 'WHAT WILL BE MEASURED'}
              </label>
              <input
                type="text"
                value={block.measuredName}
                onChange={(e) =>
                  onUpdateBlock({ ...block, measuredName: e.target.value }, false)
                }
                onBlur={() => onUpdateBlock({ ...block }, true)}
                placeholder={isEl ? 'π.χ. Περίοδος ταλάντωσης T' : 'e.g. Period T'}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#99f6e4] bg-[#f0fdfa] text-[12px] font-medium text-[#134e4a] focus:outline-none focus:border-[#0f766e]"
              />
            </div>

            <div className="sm:col-span-2 space-y-1">
              <label className="block text-[10px] font-bold tracking-wider text-[#0f766e]">
                {isEl ? 'ΜΟΝΑΔΑ' : 'UNIT'}
              </label>
              <input
                type="text"
                value={block.measuredUnit}
                onChange={(e) =>
                  onUpdateBlock({ ...block, measuredUnit: e.target.value }, false)
                }
                onBlur={() => onUpdateBlock({ ...block }, true)}
                placeholder="s"
                className="w-full px-2 py-1.5 rounded-lg border border-[#99f6e4] bg-[#f0fdfa] text-[12px] text-center text-[#134e4a] focus:outline-none focus:border-[#0f766e]"
              />
            </div>
          </div>

          {/* Variables List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold tracking-wider text-[#64748b] flex items-center gap-1">
                <SlidersHorizontal className="w-3 h-3 text-[#234978]" />
                {isEl
                  ? 'ΜΕΤΑΒΛΗΤΕΣ & ΠΡΟΕΠΙΛΕΓΜΕΝΕΣ ΤΙΜΕΣ SLIDER'
                  : 'VARIABLES & PREDEFINED SLIDER VALUES'}
              </span>
              <button
                type="button"
                onClick={handleAddVariable}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1b2a4a] hover:bg-[#234978] text-white text-[11px] font-semibold transition"
              >
                <Plus className="w-3 h-3" />
                {isEl ? 'Προσθήκη Μεταβλητής' : 'Add Variable'}
              </button>
            </div>

            <div className="space-y-2">
              {block.variables.map((v, idx) => (
                <div
                  key={v.id}
                  className="rounded-lg border border-[#dfd8cb] bg-white p-2.5 grid grid-cols-1 sm:grid-cols-12 gap-2 items-end"
                >
                  <div className="sm:col-span-4 space-y-0.5">
                    <label className="block text-[10px] font-semibold text-[#64748b]">
                      {isEl ? `Μεταβλητή ${idx + 1}` : `Variable ${idx + 1}`}
                    </label>
                    <input
                      type="text"
                      value={v.name}
                      onChange={(e) =>
                        updateVariable(v.id, { name: e.target.value }, false)
                      }
                      onBlur={() => onUpdateBlock({ ...block }, true)}
                      className="w-full px-2 py-1 rounded-md border border-[#d6cfc0] text-[12px] font-medium text-[#1b2a4a] focus:outline-none focus:border-[#234978]"
                    />
                  </div>
                  <div className="sm:col-span-2 space-y-0.5">
                    <label className="block text-[10px] font-semibold text-[#64748b]">
                      {isEl ? 'Μονάδα' : 'Unit'}
                    </label>
                    <input
                      type="text"
                      value={v.unit}
                      onChange={(e) =>
                        updateVariable(v.id, { unit: e.target.value }, false)
                      }
                      onBlur={() => onUpdateBlock({ ...block }, true)}
                      placeholder="cm"
                      className="w-full px-2 py-1 rounded-md border border-[#d6cfc0] text-[12px] text-[#1b2a4a] focus:outline-none focus:border-[#234978]"
                    />
                  </div>
                  <div className="sm:col-span-5 space-y-0.5">
                    <label className="block text-[10px] font-semibold text-[#64748b]">
                      {isEl ? 'Τιμές Slider (με κόμμα)' : 'Slider Values (comma-separated)'}
                    </label>
                    <input
                      type="text"
                      value={rawSliderDrafts[v.id] ?? v.sliderValues.join(', ')}
                      onChange={(e) => {
                        const raw = e.target.value;
                        setRawSliderDrafts((prev) => ({ ...prev, [v.id]: raw }));
                        const parsed = raw
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean);
                        if (parsed.length >= 2) {
                          updateVariable(v.id, { sliderValues: parsed }, false);
                        }
                      }}
                      onBlur={() => onUpdateBlock({ ...block }, true)}
                      placeholder="20, 40, 60, 80, 100"
                      className="w-full px-2 py-1 rounded-md border border-[#d6cfc0] font-mono text-[11px] text-[#1b2a4a] focus:outline-none focus:border-[#234978]"
                    />
                  </div>
                  <div className="sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      disabled={block.variables.length <= 1}
                      onClick={() => handleRemoveVariable(v.id)}
                      title={isEl ? 'Διαγραφή μεταβλητής' : 'Remove variable'}
                      className="p-1.5 rounded-md border border-[#fecaca] text-[#b91c1c] hover:bg-[#fef2f2] disabled:opacity-40 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Optional expected varying variable selector */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#e8e2d6]">
            <span className="text-[11px] text-[#64748b]">
              {isEl
                ? 'Κανόνας ελέγχου (ποια μεταβλητή πρέπει να μεταβάλλει ο μαθητής):'
                : 'Grading rule (which variable must be varied):'}
            </span>
            <select
              value={block.expectedVaryVariableId || ''}
              onChange={(e) =>
                onUpdateBlock(
                  {
                    ...block,
                    expectedVaryVariableId: e.target.value || undefined,
                  },
                  true
                )
              }
              className="px-2.5 py-1 rounded-lg border border-[#d6cfc0] bg-white text-[11px] font-medium text-[#1b2a4a] focus:outline-none focus:border-[#234978]"
            >
              <option value="">
                {isEl
                  ? 'Οποιαδήποτε (αρκεί να αλλάζει μόνο 1)'
                  : 'Any single variable (fair test rule)'}
              </option>
              {block.variables.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      ) : (
        /* STUDENT INTERACTIVE VIEW */
        <div onPointerDown={stopDrag} className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            {/* LEFT: Variables with Vary / Constant segmented controls & Sliders */}
            <div className="md:col-span-7 space-y-2.5">
              <div className="text-[10px] font-bold tracking-wider text-[#64748b]">
                {isEl ? 'ΜΕΤΑΒΛΗΤΕΣ ΠΕΙΡΑΜΑΤΟΣ' : 'EXPERIMENT VARIABLES'}
              </div>

              {block.variables.map((v) => {
                const ch = choices[v.id] || {
                  role: 'constant' as VariableRole,
                  constantIdx: 0,
                  varyIndices: [0, Math.min(1, v.sliderValues.length - 1)],
                };
                const isVary = ch.role === 'vary';
                const len = Math.max(1, v.sliderValues.length);
                const selectedVaryLabels = ch.varyIndices
                  .map((i) => v.sliderValues[i])
                  .filter((x) => x !== undefined)
                  .join(', ');

                return (
                  <div
                    key={v.id}
                    className={`rounded-xl border p-3 transition ${
                      isVary
                        ? 'border-[#f59e0b] bg-[#fffbeb]/85 shadow-sm'
                        : 'border-[#dfd8cb] bg-white/95'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-[13px] font-bold text-[#1b2a4a]">
                        {v.name}
                        {v.unit ? (
                          <span className="ml-1 text-[11px] font-normal text-[#64748b]">
                            ({v.unit})
                          </span>
                        ) : null}
                      </div>

                      <div className="inline-flex bg-[#f1ede4] p-0.5 rounded-lg border border-[#dfd8cb]">
                        <button
                          type="button"
                          onClick={() => setVarRole(v.id, 'vary')}
                          className={`px-2 py-0.5 rounded-[5px] text-[10px] font-bold tracking-wide transition ${
                            isVary
                              ? 'bg-[#d97706] text-white shadow-sm'
                              : 'text-[#64748b] hover:text-[#1b2a4a]'
                          }`}
                        >
                          {isEl ? 'ΜΕΤΑΒΑΛΛΩ' : 'VARY'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setVarRole(v.id, 'constant')}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] text-[10px] font-bold tracking-wide transition ${
                            !isVary
                              ? 'bg-[#1b2a4a] text-white shadow-sm'
                              : 'text-[#64748b] hover:text-[#1b2a4a]'
                          }`}
                        >
                          <Lock className="w-2.5 h-2.5" />
                          {isEl ? 'ΣΤΑΘΕΡΗ' : 'CONSTANT'}
                        </button>
                      </div>
                    </div>

                    {isVary ? (
                      /* Multi-stop discrete slider bar for VARY */
                      <div className="mt-2.5 pt-2 border-t border-[#fde68a] space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                          <span className="text-[#92400e]">
                            {isEl
                              ? 'Επίλεξε τιμές δοκιμών:'
                              : 'Pick trial values:'}
                          </span>
                          <span className="px-2 py-0.5 rounded-[5px] bg-[#fef3c7] text-[#92400e] font-semibold">
                            {selectedVaryLabels}
                            {v.unit ? ` ${v.unit}` : ''}
                          </span>
                        </div>
                        <div className="relative pt-1 pb-0.5">
                          <div className="absolute left-2 right-2 top-[13px] h-[3px] bg-[#fde68a] rounded" />
                          <div className="relative flex items-center justify-between gap-1">
                            {v.sliderValues.map((val, idx) => {
                              const active = ch.varyIndices.includes(idx);
                              return (
                                <button
                                  key={`${v.id}-vary-${idx}`}
                                  type="button"
                                  onClick={() => toggleVaryIdx(v.id, idx)}
                                  className="flex flex-col items-center gap-1 group focus:outline-none"
                                >
                                  <span
                                    className={`w-4 h-4 rounded-full border-2 transition ${
                                      active
                                        ? 'bg-[#d97706] border-[#fef3c7] shadow-sm scale-110'
                                        : 'bg-white border-[#d6cfc0] group-hover:border-[#f59e0b]'
                                    }`}
                                  />
                                  <span
                                    className={`text-[10px] font-semibold px-1 rounded-[4px] ${
                                      active
                                        ? 'text-[#92400e] bg-[#fef3c7]/80'
                                        : 'text-[#64748b]'
                                    }`}
                                  >
                                    {val}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    ) : (
                      /* Locked single-value slider for CONSTANT */
                      <div className="mt-2.5 pt-2 border-t border-[#efeae0] space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="text-[#64748b]">
                            {isEl ? 'Κλειδωμένη τιμή:' : 'Locked value:'}
                          </span>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] bg-[#edf2f7] text-[#1b2a4a] font-bold">
                            <Lock className="w-2.5 h-2.5" />
                            {v.sliderValues[ch.constantIdx] ?? v.sliderValues[0]}
                            {v.unit ? ` ${v.unit}` : ''}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={Math.max(0, len - 1)}
                          step={1}
                          value={Math.min(ch.constantIdx, len - 1)}
                          onChange={(e) =>
                            setConstantIdx(v.id, Number(e.target.value))
                          }
                          className="w-full h-1.5 accent-[#1b2a4a] cursor-pointer"
                        />
                        <div className="flex items-center justify-between gap-1">
                          {v.sliderValues.map((val, idx) => {
                            const active = ch.constantIdx === idx;
                            return (
                              <button
                                key={`${v.id}-const-${idx}`}
                                type="button"
                                onClick={() => setConstantIdx(v.id, idx)}
                                className={`text-[10px] px-1 py-0.5 rounded-[4px] transition ${
                                  active
                                    ? 'bg-[#1b2a4a] text-white font-semibold'
                                    : 'text-[#64748b] hover:text-[#1b2a4a]'
                                }`}
                              >
                                {val}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* RIGHT: Dependent Variable (Measured) + Auto Trial Plan Table */}
            <div className="md:col-span-5 space-y-3">
              {/* Measured / Dependent Variable */}
              <div className="rounded-xl border border-[#5eead4] bg-[#f0fdfa] p-3">
                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[5px] bg-[#0f766e] text-white text-[10px] font-bold tracking-wide">
                  <Timer className="w-3 h-3" />
                  {isEl ? 'ΜΕΤΡΩ (ΑΠΟΤΕΛΕΣΜΑ)' : 'MEASURE (RESULT)'}
                </div>
                <div className="text-[14px] font-bold text-[#134e4a] mt-2">
                  {block.measuredName}
                  {block.measuredUnit ? ` (${block.measuredUnit})` : ''}
                </div>
                <p className="text-[11px] text-[#115e59]/80 mt-0.5">
                  {isEl
                    ? 'Καταγράφω την τιμή της σε κάθε δοκιμή.'
                    : 'Record this measurement in every trial.'}
                </p>
              </div>

              {/* Trial Plan Table */}
              <div className="rounded-xl border border-[#dfd8cb] bg-white overflow-hidden">
                <div className="px-3 py-2 bg-[#f7f4ec] border-b border-[#e8e2d6] flex items-center justify-between">
                  <span className="text-[10px] font-bold tracking-wider text-[#1b2a4a]">
                    {isEl ? 'ΠΛΑΝΟ ΔΟΚΙΜΩΝ' : 'TRIAL PLAN'}
                  </span>
                  <span className="px-1.5 py-0.5 rounded-[5px] bg-[#e0eaf6] text-[#1b2a4a] text-[10px] font-semibold">
                    {trialRows.length}{' '}
                    {isEl
                      ? trialRows.length === 1
                        ? 'δοκιμή'
                        : 'δοκιμές'
                      : trialRows.length === 1
                      ? 'trial'
                      : 'trials'}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-[11px] text-left border-collapse">
                    <thead className="bg-[#faf8f4] text-[#64748b] border-b border-[#ece7dc]">
                      <tr>
                        <th className="px-2 py-1.5 font-semibold">#</th>
                        {block.variables.map((v) => (
                          <th
                            key={`th-${v.id}`}
                            className={`px-2 py-1.5 font-semibold truncate max-w-[70px] ${
                              choices[v.id]?.role === 'vary' ? 'text-[#b45309]' : ''
                            }`}
                            title={v.name}
                          >
                            {v.name.split(' ')[0]}
                          </th>
                        ))}
                        <th className="px-2 py-1.5 font-semibold text-[#0f766e]">
                          {block.measuredUnit || (isEl ? 'Τιμή' : 'Val')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f1ede4]">
                      {trialRows.map((row) => (
                        <tr key={`trial-${row.trialIdx}`}>
                          <td className="px-2 py-1.5 font-bold text-[#1b2a4a]">
                            {row.trialIdx + 1}
                          </td>
                          {row.cells.map((cell, ci) => (
                            <td
                              key={`cell-${row.trialIdx}-${ci}`}
                              className={`px-2 py-1.5 whitespace-nowrap ${
                                cell.isVary
                                  ? 'font-bold text-[#b45309] bg-[#fffbeb]/70'
                                  : 'text-[#475569]'
                              }`}
                            >
                              {cell.text}
                            </td>
                          ))}
                          <td className="px-1.5 py-1">
                            <input
                              type="text"
                              value={trialMeasurements[row.trialIdx] ?? ''}
                              onChange={(e) =>
                                setTrialMeasurements((prev) => ({
                                  ...prev,
                                  [row.trialIdx]: e.target.value,
                                }))
                              }
                              placeholder="___"
                              className="w-12 px-1 py-0.5 rounded-[4px] border border-[#cbd5e1] bg-[#f8fafc] text-[11px] text-center font-mono text-[#0f766e] focus:outline-none focus:border-[#0f766e]"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>

          {/* Footer: Feedback + Check Strategy Button */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#e8e2d6]">
            <div className="flex items-center gap-2 text-[11px] min-w-0 flex-1">
              {checkedStatus === 'ok' && (
                <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#ecfdf5] border border-[#a7f3d0] text-[#065f46] font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#059669] shrink-0" />
                  <span>{feedbackText}</span>
                </div>
              )}
              {checkedStatus === 'error' && (
                <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#fef2f2] border border-[#fecaca] text-[#991b1b] font-medium">
                  <AlertTriangle className="w-3.5 h-3.5 text-[#dc2626] shrink-0" />
                  <span>{feedbackText}</span>
                </div>
              )}
              {checkedStatus === 'warn' && (
                <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#fffbeb] border border-[#fde68a] text-[#92400e] font-medium">
                  <AlertTriangle className="w-3.5 h-3.5 text-[#d97706] shrink-0" />
                  <span>{feedbackText}</span>
                </div>
              )}
              {checkedStatus === 'idle' && (
                <span className="text-[#64748b]">
                  {isEl
                    ? 'Όρισε ρόλους (ΜΕΤΑΒΑΛΛΩ / ΣΤΑΘΕΡΗ) και τιμές slider, έπειτα πάτησε Έλεγχος.'
                    : 'Set roles (VARY / CONSTANT) and slider values, then click Check Strategy.'}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleResetStudent}
                title={isEl ? 'Επαναφορά' : 'Reset'}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#dfd8cb] bg-white hover:bg-[#faf7f0] text-[11px] font-medium text-[#475569] transition"
              >
                <RotateCcw className="w-3 h-3" />
                {isEl ? 'Επαναφορά' : 'Reset'}
              </button>
              <button
                type="button"
                onClick={handleCheckStrategy}
                className="px-3.5 py-1.5 rounded-lg bg-[#1b2a4a] hover:bg-[#234978] text-white text-[11px] font-semibold shadow-sm transition"
              >
                {isEl ? 'Έλεγχος Στρατηγικής' : 'Check Strategy'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
