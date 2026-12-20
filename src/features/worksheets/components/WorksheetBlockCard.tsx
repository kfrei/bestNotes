import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, CheckSquare, Columns2, Copy, GripHorizontal, Heart, Lock, Pencil, Plus, RotateCcw, Rows3, Scissors, Sparkles, Square, Trash2, Unlock } from 'lucide-react';
import {
  isClosedEndedWorksheetBlock,
  parseClozeTemplate,
  type ClozeDragWorksheetBlock,
  type DataTableWorksheetBlock,
  type MultipleChoiceWorksheetBlock,
  type TableGraphWorksheetBlock,
  type TrueFalseWorksheetBlock,
  type WorksheetBlockObject,
} from '../types';
import {
  DataTableBlockView,
  GraphBlockView,
  YouTubeVideoBlockView,
  type StudentTableLiveValues,
  type StudentTablesLiveMap,
} from './TableGraphAndVideoBlocks';
import {
  playWorksheetCorrectChime,
  playWorksheetPerfectFanfare,
  playWorksheetWrongTone,
} from '../worksheetAudioFeedback';
import {
  WorksheetTypographyPopover,
  resolveWorksheetFontStyle,
} from './WorksheetTypographyPopover';
import { StudentUploadBlockView } from './StudentUploadBlockView';
import { HypothesisPuzzleBlockView } from './HypothesisPuzzleBlockView';
import { VariableControlStrategyBlockView } from './VariableControlStrategyBlockView';
import { RichMediaBlockView } from './RichMediaBlockView';
import { SketchPadBlockView } from './SketchPadBlockView';
import { AutoGrowTextarea } from './AutoGrowTextarea';
import { AlbertTeacherHelpPopover } from '../albert/AlbertTeacherHelpPopover';
import { AlbertStudentAssistant } from '../albert/AlbertStudentAssistant';
import { ALBERT_AVATAR_URL } from '../albert/albertTutorService';
import { recordStudentStepAnswer } from '../../teacherPortal/studentSessionStore';
import {
  getWorksheetBlockStatusMap,
  setWorksheetBlockStatus,
  subscribeWorksheetStatus,
  type WorksheetBlockCheckStatus,
} from '../worksheetIndexUtils';

export interface WorksheetBlockCardProps {
  block: WorksheetBlockObject;
  autoNumber?: number;
  allPageBlocks: WorksheetBlockObject[];
  studentTablesMap: StudentTablesLiveMap;
  onChangeStudentTableValues: (tableId: string, next: StudentTableLiveValues) => void;
  pW: number;
  pH: number;
  pageIdx: number;
  totalPages: number;
  locale: 'el' | 'en';
  isStudentMode: boolean;
  zoomRef: React.MutableRefObject<number>;
  onUpdateBlock: (next: WorksheetBlockObject, recordUndo: boolean) => void;
  onDeleteBlock: (blockId: string) => void;
  onDuplicateBlock?: (block: WorksheetBlockObject) => void;
  onCutBlock?: (block: WorksheetBlockObject) => void;
  onFavoriteBlock?: (block: WorksheetBlockObject) => void;
  onMoveBlockToPage?: (
    block: WorksheetBlockObject,
    targetPageIdx: number,
    landingX: number,
    direction: 'prev' | 'next'
  ) => void;
  onAlignmentGuidesChange?: (guides: { v: number[]; h: number[] }) => void;
  studentYOffset?: number;
  isSelected?: boolean;
  onShiftToggleSelect?: (block: WorksheetBlockObject) => void;
  onGroupDragCommit?: (leadBlock: WorksheetBlockObject, dx: number, dy: number) => void;
  /** Other selected worksheet blocks + canvas text boxes that move live together with this card while dragging */
  groupPeerBlockIds?: string[];
  groupPeerTextIds?: string[];
  /** Select / unselect this card (touch-friendly alternative to Shift+Click) */
  onToggleSelect?: (block: WorksheetBlockObject) => void;
  /** When true, card renders in responsive relative Flow Page grid (no absolute positioning) */
  isFlowMode?: boolean;
}

export const WorksheetBlockCard: React.FC<WorksheetBlockCardProps> = ({
  block,
  autoNumber,
  allPageBlocks,
  studentTablesMap,
  onChangeStudentTableValues,
  pW,
  pH,
  pageIdx,
  totalPages,
  locale,
  isStudentMode,
  zoomRef,
  onUpdateBlock,
  onDeleteBlock,
  onDuplicateBlock,
  onCutBlock,
  onFavoriteBlock,
  onMoveBlockToPage,
  onAlignmentGuidesChange,
  studentYOffset = 0,
  isSelected = false,
  onShiftToggleSelect,
  onGroupDragCommit,
  groupPeerBlockIds,
  groupPeerTextIds,
  onToggleSelect,
  isFlowMode = false,
}) => {
  const isEl = locale === 'el';
  const [copiedFlash, setCopiedFlash] = useState(false);
  const [favFlash, setFavFlash] = useState(false);
  const [showStylePopover, setShowStylePopover] = useState(false);
  const [showAlbertPopover, setShowAlbertPopover] = useState(false);
  const [crossPageDir, setCrossPageDir] = useState<'prev' | 'next' | null>(null);
  const [liveBox, setLiveBox] = useState<{
    x: number;
    y: number;
    w: number;
    h: number;
    scale: number;
  } | null>(null);
  const [checked, setChecked] = useState(false);
  const [animFeedback, setAnimFeedback] = useState<'none' | 'perfect' | 'wrong'>('none');
  const [scoreSummary, setScoreSummary] = useState<{ ok: number; total: number } | null>(null);
  const [liveStatus, setLiveStatus] = useState<WorksheetBlockCheckStatus>(
    () => getWorksheetBlockStatusMap()[block.id] || 'pending'
  );

  useEffect(() => {
    setLiveStatus(getWorksheetBlockStatusMap()[block.id] || 'pending');
    return subscribeWorksheetStatus(() => {
      setLiveStatus(getWorksheetBlockStatusMap()[block.id] || 'pending');
    });
  }, [block.id]);

  // Student answers state per block kind
  const [tableUserY, setTableUserY] = useState<Record<string, string>>({});
  const [studentExtraRows, setStudentExtraRows] = useState<Array<{ id: string; x: string; y: string }>>([]);
  const [draggedPts, setDraggedPts] = useState<Record<string, { px: number; py: number }>>({});
  const [draggingRowId, setDraggingRowId] = useState<string | null>(null);

  const [selectedMcId, setSelectedMcId] = useState<string | null>(null);
  const [selectedTf, setSelectedTf] = useState<boolean | null>(null);

  const [clozeAnswers, setClozeAnswers] = useState<Record<number, string>>({});
  const [selectedClozeWord, setSelectedClozeWord] = useState<string | null>(null);
  const [vcSelectionSummary, setVcSelectionSummary] = useState<string>('');

  const cardRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<{
    mode: 'drag' | 'scale' | 'resize-w';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    origRenderedH: number;
    origScale: number;
  } | null>(null);

  // Reset student check state when toggling Teacher <-> Student mode
  useEffect(() => {
    setChecked(false);
    setScoreSummary(null);
    setAnimFeedback('none');
    if (isStudentMode) {
      setShowStylePopover(false);
      setShowAlbertPopover(false);
    }
  }, [isStudentMode]);

  // Pointer drag / resize in logical page coordinates
  const groupPeerKey = `${(groupPeerBlockIds || []).join(',')}|${(groupPeerTextIds || []).join(',')}`;
  useEffect(() => {
    const peerBlockIds = isSelected ? groupPeerBlockIds || [] : [];
    const peerTextIds = isSelected ? groupPeerTextIds || [] : [];
    const hasPeers = peerBlockIds.length > 0 || peerTextIds.length > 0;
    const getPeerEls = (): HTMLElement[] => {
      if (!hasPeers || typeof document === 'undefined') return [];
      const els: HTMLElement[] = [];
      for (const id of peerBlockIds) {
        const el = document.querySelector<HTMLElement>(`[data-worksheet-block-id="${CSS.escape(id)}"]`);
        if (el) els.push(el);
      }
      for (const id of peerTextIds) {
        const el = document.querySelector<HTMLElement>(`[data-text-id="${CSS.escape(id)}"]`);
        if (el) els.push(el);
      }
      return els;
    };
    const clearPeerPreview = () => {
      for (const el of getPeerEls()) el.style.translate = '';
    };
    const onMove = (ev: PointerEvent) => {
      const st = dragRef.current;
      if (!st) return;
      const z = Math.max(0.25, zoomRef?.current || 1);
      const dx = (ev.clientX - st.startX) / z;
      const dy = (ev.clientY - st.startY) / z;
      if (st.mode === 'drag') {
        const visW = st.origW * st.origScale;
        const visH = st.origRenderedH * st.origScale;
        let nx = Math.round(Math.max(8, Math.min(pW - visW - 8, st.origX + dx)));
        const rawY = st.origY + dy;
        // Multi-selection moves stay on this page (no cross-page jump for a whole group)
        const canGoPrev = !hasPeers && pageIdx > 0 && Boolean(onMoveBlockToPage);
        const canGoNext = !hasPeers && pageIdx < totalPages - 1 && Boolean(onMoveBlockToPage);
        const minY = canGoPrev ? -96 : 8;
        const maxY = canGoNext ? pH - visH + 96 : pH - visH - 8;
        let ny = Math.round(Math.max(minY, Math.min(maxY, rawY)));

        // Magnetic red smart alignment guides against sibling worksheet blocks & page center
        const SNAP = 6;
        const vGuides: number[] = [];
        const hGuides: number[] = [];
        const vTargets: number[] = [Math.round(pW / 2)];
        const hTargets: number[] = [];
        allPageBlocks.forEach((ob) => {
          if (ob.id === block.id) return;
          const os = ob.scale ?? 1;
          const ow = ob.width * os;
          const oh = ob.height * os;
          vTargets.push(Math.round(ob.x), Math.round(ob.x + ow / 2), Math.round(ob.x + ow));
          hTargets.push(Math.round(ob.y), Math.round(ob.y + oh / 2), Math.round(ob.y + oh));
        });

        let bestVDiff = SNAP + 1;
        let bestVSnapX: number | null = null;
        let bestVLine: number | null = null;
        for (const t of vTargets) {
          const dLeft = Math.abs(nx - t);
          if (dLeft < bestVDiff) { bestVDiff = dLeft; bestVSnapX = t; bestVLine = t; }
          const dCenter = Math.abs(nx + visW / 2 - t);
          if (dCenter < bestVDiff) { bestVDiff = dCenter; bestVSnapX = Math.round(t - visW / 2); bestVLine = t; }
          const dRight = Math.abs(nx + visW - t);
          if (dRight < bestVDiff) { bestVDiff = dRight; bestVSnapX = Math.round(t - visW); bestVLine = t; }
        }
        if (bestVSnapX !== null && bestVLine !== null) {
          nx = Math.max(8, Math.min(pW - visW - 8, bestVSnapX));
          vGuides.push(bestVLine);
        }

        let bestHDiff = SNAP + 1;
        let bestHSnapY: number | null = null;
        let bestHLine: number | null = null;
        if (ny >= 8 && ny <= pH - visH - 8) {
          for (const t of hTargets) {
            const dTop = Math.abs(ny - t);
            if (dTop < bestHDiff) { bestHDiff = dTop; bestHSnapY = t; bestHLine = t; }
            const dMid = Math.abs(ny + visH / 2 - t);
            if (dMid < bestHDiff) { bestHDiff = dMid; bestHSnapY = Math.round(t - visH / 2); bestHLine = t; }
            const dBot = Math.abs(ny + visH - t);
            if (dBot < bestHDiff) { bestHDiff = dBot; bestHSnapY = Math.round(t - visH); bestHLine = t; }
          }
          if (bestHSnapY !== null && bestHLine !== null) {
            ny = Math.max(8, Math.min(pH - visH - 8, bestHSnapY));
            hGuides.push(bestHLine);
          }
        }
        onAlignmentGuidesChange?.({ v: vGuides, h: hGuides });

        const nextDir: 'prev' | 'next' | null =
          canGoPrev && rawY < -28
            ? 'prev'
            : canGoNext && rawY + visH > pH + 28
            ? 'next'
            : null;
        setCrossPageDir(nextDir);
        setLiveBox({ x: nx, y: ny, w: st.origW, h: st.origH, scale: st.origScale });
        if (hasPeers) {
          // Live 120Hz preview of the whole selection (pure DOM `translate`, 0 React re-renders for peers)
          const pdx = nx - st.origX;
          const pdy = ny - st.origY;
          for (const el of getPeerEls()) el.style.translate = `${pdx}px ${pdy}px`;
        }
      } else if (st.mode === 'scale') {
        onAlignmentGuidesChange?.({ v: [], h: [] });
        const origVisW = Math.max(120, st.origW * st.origScale);
        const origVisH = Math.max(80, st.origRenderedH * st.origScale);
        const ratioX = (origVisW + dx) / origVisW;
        const ratioY = (origVisH + dy) / origVisH;
        const ratio = (ratioX + ratioY) / 2;
        const maxScaleW = (pW - st.origX - 8) / Math.max(120, st.origW);
        const maxScaleH = (pH - st.origY - 8) / Math.max(80, st.origRenderedH);
        const maxScale = Math.min(1.85, maxScaleW, maxScaleH);
        const nextScale = Math.round(Math.max(0.65, Math.min(maxScale, st.origScale * ratio)) * 100) / 100;
        setLiveBox({ x: st.origX, y: st.origY, w: st.origW, h: st.origH, scale: nextScale });
      } else {
        const maxW = (pW - st.origX - 8) / Math.max(0.65, st.origScale);
        let nw = Math.round(Math.max(280, Math.min(maxW, st.origW + dx / st.origScale)));
        const curRight = st.origX + nw * st.origScale;
        const vGuides: number[] = [];
        const SNAP = 6;
        let bestDiff = SNAP + 1;
        let snapRight: number | null = null;
        allPageBlocks.forEach((ob) => {
          if (ob.id === block.id) return;
          const or = Math.round(ob.x + ob.width * (ob.scale ?? 1));
          const diff = Math.abs(curRight - or);
          if (diff < bestDiff) {
            bestDiff = diff;
            snapRight = or;
          }
        });
        if (snapRight !== null) {
          nw = Math.round(Math.max(280, Math.min(maxW, (snapRight - st.origX) / st.origScale)));
          vGuides.push(snapRight);
        }
        onAlignmentGuidesChange?.({ v: vGuides, h: [] });
        setLiveBox({ x: st.origX, y: st.origY, w: nw, h: st.origH, scale: st.origScale });
      }
    };
    const onUp = () => {
      const st = dragRef.current;
      if (!st) return;
      dragRef.current = null;
      clearPeerPreview();
      const visH = st.origRenderedH * st.origScale;
      setCrossPageDir(null);
      onAlignmentGuidesChange?.({ v: [], h: [] });
      setLiveBox((cur) => {
        if (cur) {
          if (st.mode === 'drag' && onMoveBlockToPage) {
            if (pageIdx > 0 && cur.y < -28) {
              onMoveBlockToPage(block, pageIdx - 1, cur.x, 'prev');
              return null;
            }
            if (pageIdx < totalPages - 1 && cur.y + visH > pH + 28) {
              onMoveBlockToPage(block, pageIdx + 1, cur.x, 'next');
              return null;
            }
          }
          const clampedX = cur.x;
          const clampedY = Math.max(8, Math.min(pH - visH - 8, cur.y));
          if (st.mode === 'drag' && (isSelected || block.groupId) && onGroupDragCommit) {
            const dx = Math.round(clampedX - block.x);
            const dy = Math.round(clampedY - block.y);
            if (Math.abs(dx) > 0 || Math.abs(dy) > 0) {
              onGroupDragCommit(block, dx, dy);
              return null;
            }
          }
          onUpdateBlock(
            {
              ...block,
              x: clampedX,
              y: clampedY,
              width: cur.w,
              height: cur.h,
              scale: cur.scale === 1 ? undefined : cur.scale,
            },
            false
          );
        }
        return null;
      });
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [allPageBlocks, block, onAlignmentGuidesChange, onMoveBlockToPage, onUpdateBlock, pH, pW, pageIdx, totalPages, zoomRef, isSelected, onGroupDragCommit, groupPeerKey]);

  // Silent live answer recording when Teacher disabled per-block self-check (`allowSelfCheck === false`)
  useEffect(() => {
    if (!isStudentMode || block.allowSelfCheck !== false) return;
    if (block.kind === 'multiple-choice' && selectedMcId) {
      const chosen = block.options.find((o) => o.id === selectedMcId);
      recordStudentStepAnswer({
        blockId: block.id,
        stepNumber: autoNumber ?? 0,
        blockTitle: block.title || '',
        blockKind: block.kind,
        status: selectedMcId === block.correctOptionId ? 'correct' : 'wrong',
        answerSummary: chosen?.text || selectedMcId,
      });
    } else if (block.kind === 'true-false' && selectedTf !== null) {
      recordStudentStepAnswer({
        blockId: block.id,
        stepNumber: autoNumber ?? 0,
        blockTitle: block.title || '',
        blockKind: block.kind,
        status: selectedTf === block.correctAnswer ? 'correct' : 'wrong',
        answerSummary: selectedTf ? 'Σωστό' : 'Λάθος',
      });
    } else if (block.kind === 'cloze-drag') {
      const vals = Object.values(clozeAnswers).filter(Boolean);
      if (vals.length > 0) {
        const tokens = parseClozeTemplate(block.template);
        const blanks = tokens.filter(
          (t): t is { type: 'blank'; index: number; expected: string } => t.type === 'blank'
        );
        let ok = 0;
        blanks.forEach((b) => {
          if ((clozeAnswers[b.index] || '').trim() === b.expected) ok++;
        });
        recordStudentStepAnswer({
          blockId: block.id,
          stepNumber: autoNumber ?? 0,
          blockTitle: block.title || '',
          blockKind: block.kind,
          status: blanks.length > 0 && ok === blanks.length ? 'correct' : 'wrong',
          answerSummary: vals.join(', '),
        });
      }
    }
  }, [isStudentMode, block, selectedMcId, selectedTf, clozeAnswers, autoNumber]);

  const triggerFeedbackAudioAndAnim = (ok: number, total: number) => {
    setScoreSummary({ ok, total });
    setChecked(true);
    const isCorrect = total > 0 && ok === total;
    recordStudentStepAnswer({
      blockId: block.id,
      stepNumber: autoNumber ?? 0,
      blockTitle: block.title || '',
      blockKind: block.kind,
      status: isCorrect ? 'correct' : 'wrong',
      answerSummary: `${ok}/${total}`,
    });
    if (isCorrect) {
      setWorksheetBlockStatus(block.id, 'correct');
      playWorksheetPerfectFanfare();
      setAnimFeedback('perfect');
    } else if (ok > 0) {
      setWorksheetBlockStatus(block.id, 'wrong');
      playWorksheetCorrectChime();
      setAnimFeedback('none');
    } else {
      setWorksheetBlockStatus(block.id, 'wrong');
      playWorksheetWrongTone();
      setAnimFeedback('wrong');
    }
    window.setTimeout(() => setAnimFeedback('none'), 900);
  };

  const handleResetStudent = () => {
    setChecked(false);
    setScoreSummary(null);
    setAnimFeedback('none');
    setWorksheetBlockStatus(block.id, 'pending');
    setTableUserY({});
    setStudentExtraRows([]);
    setDraggedPts({});
    setSelectedMcId(null);
    setSelectedTf(null);
    setClozeAnswers({});
    setSelectedClozeWord(null);
    if (block.kind === 'data-table') {
      onChangeStudentTableValues(block.id, { cellValues: {}, extraRows: [] });
    }
  };

  const handleCheck = () => {
    if (block.kind === 'data-table') {
      const liveTbl = studentTablesMap[block.id] || { cellValues: {}, extraRows: [] };
      const tol = Math.max(0.01, (block.tolerancePct || 5) / 100);
      let ok = 0;
      let total = 0;
      block.rows.forEach((r) => {
        block.columns.forEach((_, ci) => {
          const cell = r.cells[ci];
          if (!cell || cell.locked) return;
          total++;
          const usr = (liveTbl.cellValues[`${r.id}:${ci}`] || '').trim();
          const exp = cell.value.trim();
          if (!usr) return;
          const expNum = Number(exp.replace(',', '.'));
          const usrNum = Number(usr.replace(',', '.'));
          if (!Number.isNaN(expNum) && !Number.isNaN(usrNum)) {
            if (Math.abs(usrNum - expNum) <= Math.max(0.25, Math.abs(expNum) * tol)) ok++;
          } else if (exp.toLowerCase() === usr.toLowerCase()) {
            ok++;
          }
        });
      });
      triggerFeedbackAudioAndAnim(ok, total);
      return;
    }
    if (block.kind === 'graph') {
      const tol = Math.max(0.01, (block.tolerancePct || 5) / 100);
      const xMax = Math.max(1, block.xMax || 4);
      const yMax = Math.max(1, block.yMax || 40);
      const linkedTable = block.linkedTableId
        ? allPageBlocks.find(
            (b): b is DataTableWorksheetBlock => b.kind === 'data-table' && b.id === block.linkedTableId
          )
        : undefined;
      let ok = 0;
      let total = 0;
      if (linkedTable) {
        const xCol = block.xColIdx ?? 0;
        const yCol = block.yColIdx ?? 1;
        const liveTbl = studentTablesMap[linkedTable.id] || { cellValues: {}, extraRows: [] };
        linkedTable.rows.forEach((r) => {
          const cX = r.cells[xCol] || { value: '', locked: true };
          const cY = r.cells[yCol] || { value: '', locked: false };
          if (cX.locked && cY.locked) return;
          const expX = Number((cX.value || '').replace(',', '.'));
          const expY = Number((cY.value || '').replace(',', '.'));
          if (Number.isNaN(expX) || Number.isNaN(expY)) return;
          total++;
          if (block.graphMode === 'student-drag') {
            const pt = draggedPts[r.id] || { px: expX, py: Math.round(yMax * 0.25) };
            if (
              Math.abs(pt.px - expX) <= Math.max(0.25, xMax * tol) &&
              Math.abs(pt.py - expY) <= Math.max(1, yMax * tol)
            ) {
              ok++;
            }
          } else {
            const rawX = cX.locked ? cX.value : liveTbl.cellValues[`${r.id}:${xCol}`] ?? '';
            const rawY = cY.locked ? cY.value : liveTbl.cellValues[`${r.id}:${yCol}`] ?? '';
            const ux = Number(rawX.replace(',', '.'));
            const uy = Number(rawY.replace(',', '.'));
            if (
              rawX.trim() !== '' &&
              rawY.trim() !== '' &&
              Math.abs(ux - expX) <= Math.max(0.25, xMax * tol) &&
              Math.abs(uy - expY) <= Math.max(0.5, Math.abs(expY) * tol)
            ) {
              ok++;
            }
          }
        });
      } else {
        (block.standalonePoints || []).forEach((sp) => {
          if (sp.locked) return;
          total++;
          const pt = draggedPts[sp.id] || { px: sp.x, py: Math.round(yMax * 0.25) };
          if (
            Math.abs(pt.px - sp.x) <= Math.max(0.25, xMax * tol) &&
            Math.abs(pt.py - sp.y) <= Math.max(1, yMax * tol)
          ) {
            ok++;
          }
        });
      }
      triggerFeedbackAudioAndAnim(ok, total);
      return;
    }
    if (block.kind === 'multiple-choice') {
      const ok = selectedMcId === block.correctOptionId ? 1 : 0;
      triggerFeedbackAudioAndAnim(ok, 1);
      return;
    }
    if (block.kind === 'true-false') {
      const ok = selectedTf === block.correctAnswer ? 1 : 0;
      triggerFeedbackAudioAndAnim(ok, 1);
      return;
    }
    if (block.kind === 'cloze-drag') {
      const tokens = parseClozeTemplate(block.template);
      const blanks = tokens.filter((t): t is { type: 'blank'; index: number; expected: string } => t.type === 'blank');
      let ok = 0;
      blanks.forEach((b) => {
        if ((clozeAnswers[b.index] || '').trim() === b.expected) ok++;
      });
      triggerFeedbackAudioAndAnim(ok, blanks.length);
      return;
    }
    if (block.kind === 'table-graph') {
      const editableRows = block.rows.filter((r) => !r.locked);
      const tol = Math.max(0.01, (block.tolerancePct || 5) / 100);
      let ok = 0;
      if (block.graphMode === 'student-drag') {
        editableRows.forEach((r) => {
          const pt = draggedPts[r.id] || { px: r.x, py: Math.round(block.yMax * 0.25) };
          const xOk = Math.abs(pt.px - r.x) <= Math.max(0.25, block.xMax * tol);
          const yOk = Math.abs(pt.py - r.yExpected) <= Math.max(1, block.yMax * tol);
          if (xOk && yOk) ok++;
        });
      } else {
        editableRows.forEach((r) => {
          const raw = tableUserY[r.id];
          if (raw === undefined || raw === '') return;
          const val = Number(raw);
          const allowed = Math.max(0.5, Math.abs(r.yExpected) * tol);
          if (!Number.isNaN(val) && Math.abs(val - r.yExpected) <= allowed) ok++;
        });
      }
      triggerFeedbackAudioAndAnim(ok, editableRows.length);
    }
  };

  // --- Cloze word bank memo ---
  const clozeData = useMemo(() => {
    if (block.kind !== 'cloze-drag') return null;
    const tokens = parseClozeTemplate(block.template);
    const expectedWords = tokens
      .filter((t): t is { type: 'blank'; index: number; expected: string } => t.type === 'blank')
      .map((b) => b.expected);
    const allWords = Array.from(new Set([...expectedWords, ...(block.distractors || []).filter(Boolean)]));
    // Deterministic shuffle based on block id so it doesn't jump on re-render
    const seed = block.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const shuffled = [...allWords].sort((a, b) => {
      const ha = (a.charCodeAt(0) * 31 + seed) % 97;
      const hb = (b.charCodeAt(0) * 31 + seed) % 97;
      return ha - hb;
    });
    return { tokens, shuffled };
  }, [block]);

  const boxX = liveBox ? liveBox.x : block.x;
  const boxY = liveBox ? liveBox.y : block.y;
  const boxW = liveBox ? liveBox.w : block.width;
  const boxScale = liveBox ? liveBox.scale : block.scale ?? 1;

  const kindTag =
    block.kind === 'section-header'
      ? isEl ? 'ΕΝΟΤΗΤΑ' : 'SECTION'
      : block.kind === 'data-table'
      ? isEl ? 'ΠΙΝΑΚΑΣ ΤΙΜΩΝ' : 'DATA TABLE'
      : block.kind === 'graph'
      ? isEl ? 'ΔΙΑΓΡΑΜΜΑ' : 'GRAPH'
      : block.kind === 'youtube-video'
      ? isEl ? 'ΒΙΝΤΕΟ / EMBED' : 'VIDEO / EMBED'
      : block.kind === 'table-graph'
      ? isEl ? 'ΠΙΝΑΚΑΣ & ΔΙΑΓΡΑΜΜΑ' : 'TABLE & GRAPH'
      : block.kind === 'multiple-choice'
      ? isEl ? 'ΠΟΛΛΑΠΛΗΣ ΕΠΙΛΟΓΗΣ' : 'MULTIPLE CHOICE'
      : block.kind === 'true-false'
      ? isEl ? 'ΣΩΣΤΟ / ΛΑΘΟΣ' : 'TRUE / FALSE'
      : block.kind === 'student-upload'
      ? isEl ? 'ΑΝΕΒΑΣΜΑ / ΑΠΑΝΤΗΣΗ' : 'UPLOAD / RESPONSE'
      : block.kind === 'hypothesis-puzzle'
      ? isEl ? 'ΥΠΟΘΕΣΗ (PUZZLE)' : 'HYPOTHESIS PUZZLE'
      : block.kind === 'variable-control'
      ? isEl ? 'ΕΛΕΓΧΟΣ ΜΕΤΑΒΛΗΤΩΝ' : 'VARIABLE CONTROL'
      : block.kind === 'rich-media'
      ? isEl ? 'ΚΕΙΜΕΝΟ / ΕΙΚΟΝΑ' : 'TEXT / IMAGE'
      : block.kind === 'sketch-pad'
      ? isEl ? 'ΠΕΝΑΚΙ / ΚΑΜΒΑΣ' : 'SKETCH PAD'
      : isEl ? 'ΣΥΜΠΛΗΡΩΣΗ ΚΕΝΟΥ' : 'FILL IN THE BLANKS';

  // --- TABLE & GRAPH RENDERER ---
  const renderTableGraph = (b: TableGraphWorksheetBlock) => {
    const ox = 34, oy = 132, gw = 204, gh = 110;
    const xMax = Math.max(1, b.xMax || 4);
    const yMax = Math.max(1, b.yMax || 40);
    const sx = (x: number) => ox + (Math.max(0, Math.min(xMax * 1.05, x)) / (xMax * 1.05)) * gw;
    const sy = (y: number) => oy - (Math.max(0, Math.min(yMax * 1.05, y)) / (yMax * 1.05)) * gh;
    const snapStepX = xMax <= 6 ? 0.5 : 1;
    const snapStepY = yMax <= 10 ? 1 : yMax <= 50 ? 5 : 10;
    const invX = (px: number) =>
      Math.max(0, Math.min(xMax, Math.round((((px - ox) / gw) * (xMax * 1.05)) / snapStepX) * snapStepX));
    const invY = (py: number) =>
      Math.max(0, Math.min(yMax, Math.round((((oy - py) / gh) * (yMax * 1.05)) / snapStepY) * snapStepY));

    const tol = Math.max(0.01, (b.tolerancePct || 5) / 100);

    const plotPoints: Array<{
      id: string;
      px: number;
      py: number;
      fixed: boolean;
      isOk?: boolean;
      isBad?: boolean;
    }> = [];

    b.rows.forEach((r) => {
      if (!isStudentMode) {
        plotPoints.push({ id: r.id, px: r.x, py: r.yExpected, fixed: true });
      } else if (b.graphMode === 'student-drag') {
        const cur = r.locked
          ? { px: r.x, py: r.yExpected }
          : draggedPts[r.id] || { px: r.x, py: Math.round(yMax * 0.25) };
        const xOk = Math.abs(cur.px - r.x) <= Math.max(0.25, xMax * tol);
        const yOk = Math.abs(cur.py - r.yExpected) <= Math.max(1, yMax * tol);
        plotPoints.push({
          id: r.id,
          px: cur.px,
          py: cur.py,
          fixed: Boolean(r.locked),
          isOk: checked && !r.locked && xOk && yOk,
          isBad: checked && !r.locked && !(xOk && yOk),
        });
      } else {
        const val = r.locked ? r.yExpected : tableUserY[r.id] !== undefined && tableUserY[r.id] !== '' ? Number(tableUserY[r.id]) : null;
        if (val !== null && !Number.isNaN(val)) {
          const allowed = Math.max(0.5, Math.abs(r.yExpected) * tol);
          const ok = Math.abs(val - r.yExpected) <= allowed;
          plotPoints.push({
            id: r.id,
            px: r.x,
            py: val,
            fixed: Boolean(r.locked),
            isOk: checked && !r.locked && ok,
            isBad: checked && !r.locked && !ok,
          });
        }
      }
    });

    if (isStudentMode) {
      studentExtraRows.forEach((er) => {
        const ex = Number(er.x), ey = Number(er.y);
        if (er.x !== '' && er.y !== '' && !Number.isNaN(ex) && !Number.isNaN(ey)) {
          plotPoints.push({ id: er.id, px: ex, py: ey, fixed: false });
        }
      });
    }

    const sortedPts = [...plotPoints].sort((a, c) => a.px - c.px);
    const pathD =
      sortedPts.length >= 2
        ? sortedPts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${sx(p.px).toFixed(1)} ${sy(p.py).toFixed(1)}`).join(' ')
        : '';

    const xTicks = [1, 2, 3, 4].map((i) => Math.round((xMax / 4) * i * 10) / 10);
    const yTicks = [1, 2, 3, 4].map((i) => Math.round((yMax / 4) * i * 10) / 10);

    return (
      <div className="space-y-2">
        {!isStudentMode ? (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <input
              type="text"
              value={b.title}
              onChange={(e) => onUpdateBlock({ ...b, title: e.target.value }, false)}
              className="flex-1 min-w-[140px] px-2 py-0.5 rounded-md bg-[#fdfbf7]/80 border border-[#cfc8ba] text-xs font-bold text-[#1b2a4a] focus:outline-none focus:border-[#234978]"
            />
            <button
              type="button"
              onClick={() =>
                onUpdateBlock(
                  { ...b, graphMode: b.graphMode === 'student-drag' ? 'auto-plot' : 'student-drag' },
                  true
                )
              }
              className="px-2 py-0.5 rounded-md bg-[#fdfbf7]/85 border border-[#b9c4ce] text-[#4a6278] font-bold hover:bg-white cursor-pointer"
            >
              {b.graphMode === 'student-drag'
                ? isEl ? 'Λειτουργία: Drag Σημείων' : 'Mode: Drag Points'
                : isEl ? 'Λειτουργία: Αυτόματο Διάγραμμα' : 'Mode: Auto-Plot'}
            </button>
            <button
              type="button"
              onClick={() => {
                const last = b.rows[b.rows.length - 1];
                const nx = last ? last.x + 1 : 1;
                const ny = last ? last.yExpected + 10 : 10;
                onUpdateBlock(
                  {
                    ...b,
                    xMax: Math.max(b.xMax, nx),
                    yMax: Math.max(b.yMax, ny),
                    rows: [...b.rows, { id: `r-${Date.now().toString(36)}`, x: nx, yExpected: ny, locked: false }],
                  },
                  true
                );
              }}
              className="flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-[#fdfbf7]/85 border border-[#b9c4ce] text-[#1b2a4a] font-bold hover:bg-white cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>{isEl ? 'Γραμμή' : 'Row'}</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#1b2a4a]">{b.title}</span>
            {b.allowStudentAddRow && (
              <button
                type="button"
                onClick={() =>
                  setStudentExtraRows((prev) => [
                    ...prev,
                    { id: `ex-${Date.now().toString(36)}`, x: '', y: '' },
                  ])
                }
                className="flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-[#fdfbf7]/85 border border-[#b9c4ce] text-[11px] font-bold text-[#4a6278] hover:bg-white cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>{isEl ? 'Νέα τιμή' : 'New value'}</span>
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
          {/* Transparent-friendly Table (only cells have subtle warm glass) */}
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr>
                <th className="py-1 px-1.5 border border-[#b9c4ce] bg-[#4a6278]/12 font-bold text-[#1b2a4a]">
                  {isStudentMode ? (
                    b.xLabel
                  ) : (
                    <input
                      value={b.xLabel}
                      onChange={(e) => onUpdateBlock({ ...b, xLabel: e.target.value }, false)}
                      className="w-16 text-center bg-transparent font-bold focus:outline-none"
                    />
                  )}
                </th>
                <th className="py-1 px-1.5 border border-[#b9c4ce] bg-[#4a6278]/12 font-bold text-[#1b2a4a]">
                  {isStudentMode ? (
                    b.yLabel
                  ) : (
                    <input
                      value={b.yLabel}
                      onChange={(e) => onUpdateBlock({ ...b, yLabel: e.target.value }, false)}
                      className="w-16 text-center bg-transparent font-bold focus:outline-none"
                    />
                  )}
                </th>
                {(!isStudentMode || b.graphMode === 'student-drag') && (
                  <th className="py-1 px-1 border border-[#b9c4ce] bg-[#4a6278]/12 font-bold text-[#4a6278] text-[10.5px]">
                    {!isStudentMode ? (isEl ? 'Κλειδ.' : 'Lock') : isEl ? 'Σημείο' : 'Point'}
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {b.rows.map((r) => {
                const pt = plotPoints.find((p) => p.id === r.id);
                const isOk = Boolean(pt?.isOk);
                const isBad = Boolean(pt?.isBad);
                return (
                  <tr key={r.id}>
                    <td className="py-1 px-1.5 text-center border border-[#cfc8ba] bg-[#fdfbf7]/60 font-semibold">
                      {!isStudentMode ? (
                        <input
                          type="number"
                          value={r.x}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            onUpdateBlock(
                              {
                                ...b,
                                xMax: Math.max(b.xMax, val || 1),
                                rows: b.rows.map((row) => (row.id === r.id ? { ...row, x: val } : row)),
                              },
                              false
                            );
                          }}
                          className="w-12 text-center bg-white/75 rounded border border-[#cfc8ba] text-xs font-semibold"
                        />
                      ) : (
                        r.x
                      )}
                    </td>
                    <td className="py-1 px-1.5 text-center border border-[#cfc8ba] bg-[#fdfbf7]/55">
                      {!isStudentMode ? (
                        <input
                          type="number"
                          value={r.yExpected}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            onUpdateBlock(
                              {
                                ...b,
                                yMax: Math.max(b.yMax, val || 10),
                                rows: b.rows.map((row) => (row.id === r.id ? { ...row, yExpected: val } : row)),
                              },
                              false
                            );
                          }}
                          className="w-14 text-center bg-white/75 rounded border border-[#cfc8ba] text-xs font-semibold"
                        />
                      ) : r.locked || b.graphMode === 'student-drag' ? (
                        <span className="font-semibold text-[#1b2a4a]">{r.yExpected}</span>
                      ) : (
                        <input
                          type="number"
                          placeholder="?"
                          value={tableUserY[r.id] ?? ''}
                          onChange={(e) => {
                            setTableUserY((prev) => ({ ...prev, [r.id]: e.target.value }));
                            setChecked(false);
                          }}
                          className={`w-14 text-center py-0.5 px-1 rounded-md border text-xs font-bold focus:outline-none ${
                            isOk
                              ? 'bg-[#e8f5ee] border-[#236b47] text-[#236b47]'
                              : isBad
                              ? 'bg-[#f8ecee] border-[#7f1d2d] text-[#7f1d2d]'
                              : 'bg-white/85 border-[#4a6278]/45 text-[#1b2a4a]'
                          }`}
                        />
                      )}
                    </td>
                    {!isStudentMode ? (
                      <td className="py-1 px-1 text-center border border-[#cfc8ba] bg-[#fdfbf7]/55">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateBlock(
                              {
                                ...b,
                                rows: b.rows.map((row) =>
                                  row.id === r.id ? { ...row, locked: !row.locked } : row
                                ),
                              },
                              true
                            )
                          }
                          className="p-0.5 rounded hover:bg-[#e6e1d7] text-[#4a6278] cursor-pointer"
                          title={r.locked ? (isEl ? 'Κλειδωμένη (βοηθητική) τιμή' : 'Locked hint') : isEl ? 'Προς συμπλήρωση' : 'Student fills'}
                        >
                          {r.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5 opacity-60" />}
                        </button>
                      </td>
                    ) : b.graphMode === 'student-drag' ? (
                      <td
                        className={`py-1 px-1 text-center text-[11px] font-bold border border-[#cfc8ba] ${
                          isOk
                            ? 'bg-[#e8f5ee] text-[#236b47]'
                            : isBad
                            ? 'bg-[#f8ecee] text-[#7f1d2d]'
                            : 'bg-[#fdfbf7]/55 text-[#4a6278]'
                        }`}
                      >
                        ({pt?.px ?? r.x}, {pt?.py ?? '?'})
                      </td>
                    ) : null}
                  </tr>
                );
              })}

              {isStudentMode &&
                studentExtraRows.map((er) => (
                  <tr key={er.id}>
                    <td className="py-1 px-1 text-center border border-[#cfc8ba] bg-[#fdfbf7]/60">
                      <input
                        type="number"
                        placeholder="x"
                        value={er.x}
                        onChange={(e) =>
                          setStudentExtraRows((prev) =>
                            prev.map((row) => (row.id === er.id ? { ...row, x: e.target.value } : row))
                          )
                        }
                        className="w-12 text-center bg-white/85 rounded border border-[#b9c4ce] text-xs font-semibold"
                      />
                    </td>
                    <td className="py-1 px-1 text-center border border-[#cfc8ba] bg-[#fdfbf7]/60">
                      <input
                        type="number"
                        placeholder="y"
                        value={er.y}
                        onChange={(e) =>
                          setStudentExtraRows((prev) =>
                            prev.map((row) => (row.id === er.id ? { ...row, y: e.target.value } : row))
                          )
                        }
                        className="w-14 text-center bg-white/85 rounded border border-[#b9c4ce] text-xs font-semibold"
                      />
                    </td>
                    {b.graphMode === 'student-drag' && (
                      <td className="py-1 px-1 text-center text-[10px] text-[#5c768d] border border-[#cfc8ba] bg-[#fdfbf7]/55">
                        +
                      </td>
                    )}
                  </tr>
                ))}
            </tbody>
          </table>

          {/* Transparent Interactive SVG Graph directly over grid paper */}
          <svg
            ref={svgRef}
            viewBox="0 0 260 154"
            className="w-full h-[148px] block select-none touch-none bg-transparent"
            onPointerMove={(e) => {
              if (!draggingRowId || !svgRef.current) return;
              const rect = svgRef.current.getBoundingClientRect();
              const vx = ((e.clientX - rect.left) / rect.width) * 260;
              const vy = ((e.clientY - rect.top) / rect.height) * 154;
              setDraggedPts((prev) => ({ ...prev, [draggingRowId]: { px: invX(vx), py: invY(vy) } }));
              setChecked(false);
            }}
            onPointerUp={() => setDraggingRowId(null)}
            onPointerCancel={() => setDraggingRowId(null)}
          >
            <line x1={ox} y1={oy} x2={ox + gw + 10} y2={oy} stroke="#4a6278" strokeWidth="1.6" />
            <line x1={ox} y1={oy} x2={ox} y2={oy - gh - 10} stroke="#4a6278" strokeWidth="1.6" />
            <text x={ox + gw + 2} y={oy + 14} fontSize="10" fontWeight="700" fill="#4a6278">
              {b.xLabel}
            </text>
            <text x={ox - 26} y={oy - gh - 4} fontSize="10" fontWeight="700" fill="#4a6278">
              {b.yLabel}
            </text>
            {xTicks.map((gx) => (
              <g key={`gx-${gx}`}>
                <line x1={sx(gx)} y1={oy} x2={sx(gx)} y2={oy - gh} stroke="#b9c4ce" strokeOpacity="0.55" strokeDasharray="3 3" />
                <text x={sx(gx) - 4} y={oy + 13} fontSize="9.5" fill="#5c768d">
                  {gx}
                </text>
              </g>
            ))}
            {yTicks.map((gy) => (
              <g key={`gy-${gy}`}>
                <line x1={ox} y1={sy(gy)} x2={ox + gw} y2={sy(gy)} stroke="#b9c4ce" strokeOpacity="0.55" strokeDasharray="3 3" />
                <text x={ox - 24} y={sy(gy) + 3.5} fontSize="9.5" fill="#5c768d">
                  {gy}
                </text>
              </g>
            ))}
            {pathD && <path d={pathD} fill="none" stroke="#234978" strokeWidth="2.1" strokeOpacity="0.78" />}
            {plotPoints.map((p) => {
              const canDrag = isStudentMode && b.graphMode === 'student-drag' && !p.fixed;
              const fill = p.isOk ? '#236b47' : p.isBad ? '#7f1d2d' : p.fixed ? '#4a6278' : '#234978';
              return (
                <g
                  key={p.id}
                  style={{ cursor: canDrag ? 'grab' : 'default' }}
                  onPointerDown={(e) => {
                    if (!canDrag) return;
                    e.stopPropagation();
                    e.preventDefault();
                    setDraggingRowId(p.id);
                    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
                  }}
                >
                  <circle cx={sx(p.px)} cy={sy(p.py)} r={12} fill="transparent" />
                  <circle cx={sx(p.px)} cy={sy(p.py)} r={canDrag ? 6.2 : 4.8} fill={fill} stroke="#fcfaf4" strokeWidth="1.8" />
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    );
  };

  // --- MULTIPLE CHOICE RENDERER ---
  const renderMultipleChoice = (b: MultipleChoiceWorksheetBlock) => {
    const isStack = b.layout === 'stack';
    const titleBold = b.isBold !== false;
    const promptStyle: React.CSSProperties = {
      ...resolveWorksheetFontStyle(b.fontFamily, titleBold),
      color: b.titleColor || '#1b2a4a',
    };
    const answerFontStyle = resolveWorksheetFontStyle(b.fontFamily, false);
    const isHandFont = b.fontFamily && b.fontFamily !== 'sans' && b.fontFamily !== 'neohellenic';
    return (
      <div className="space-y-2">
        {!isStudentMode ? (
          <div className="group/ed relative">
            <AutoGrowTextarea
              value={b.prompt}
              onChange={(e) => onUpdateBlock({ ...b, prompt: e.target.value }, false)}
              style={promptStyle}
              className={`block w-full pl-2 pr-6 py-1 rounded-md bg-[#fdfbf7]/80 border border-[#cfc8ba] ${
                isHandFont ? 'text-[15px]' : 'text-xs'
              } hover:border-[#4a6278]/70 focus:outline-none focus:border-[#234978] transition-colors`}
            />
            <Pencil className="w-3 h-3 text-[#5c768d] absolute right-2 top-2 opacity-0 group-hover/ed:opacity-80 group-focus-within/ed:opacity-80 transition-opacity pointer-events-none" />
          </div>
        ) : (
          <div
            style={promptStyle}
            className={`${isHandFont ? 'text-[16px]' : 'text-[13px]'} whitespace-normal break-words`}
          >
            {b.prompt}
          </div>
        )}

        <div className={`grid ${isStack ? 'grid-cols-1' : 'grid-cols-2'} gap-1.5 text-xs`}>
          {b.options.map((opt) => {
            const isCorrect = opt.id === b.correctOptionId;
            const isSel = selectedMcId === opt.id;
            let cls = 'bg-[#fdfbf7]/68 border-[#cfc8ba] text-[#1b2a4a] hover:bg-white/90';
            if (!isStudentMode && isCorrect) {
              cls = 'bg-[#e8f5ee]/90 border-[#236b47] text-[#236b47]';
            } else if (isStudentMode && checked && isSel && isCorrect) {
              cls = 'bg-[#e8f5ee]/95 border-[#236b47] text-[#236b47]';
            } else if (isStudentMode && checked && isSel && !isCorrect) {
              cls = 'bg-[#f8ecee]/95 border-[#7f1d2d] text-[#7f1d2d]';
            } else if (isStudentMode && isSel) {
              cls = 'bg-[#1b2a4a] border-[#1b2a4a] text-white';
            }

            if (!isStudentMode) {
              return (
                <div key={opt.id} className={`group/ed flex items-center gap-1.5 px-2 py-1 rounded-lg border transition-colors ${cls}`}>
                  <button
                    type="button"
                    onClick={() => onUpdateBlock({ ...b, correctOptionId: opt.id }, true)}
                    className={`w-4 h-4 rounded-[4px] flex items-center justify-center border shrink-0 cursor-pointer ${
                      isCorrect ? 'bg-[#236b47] border-[#236b47] text-white' : 'border-[#b9c4ce] bg-white'
                    }`}
                    title={isEl ? 'Ορισμός ως σωστή απάντηση' : 'Mark as correct answer'}
                  >
                    {isCorrect && <Check className="w-3 h-3" />}
                  </button>
                  <AutoGrowTextarea
                    value={opt.text}
                    onChange={(e) =>
                      onUpdateBlock(
                        {
                          ...b,
                          options: b.options.map((o) => (o.id === opt.id ? { ...o, text: e.target.value } : o)),
                        },
                        false
                      )
                    }
                    style={answerFontStyle}
                    className={`block flex-1 min-w-0 bg-transparent ${
                      isHandFont ? 'text-[14.5px]' : 'text-xs'
                    } text-[#1b2a4a] focus:outline-none`}
                  />
                  <Pencil className="w-2.5 h-2.5 text-[#5c768d] shrink-0 opacity-0 group-hover/ed:opacity-80 group-focus-within/ed:opacity-80 transition-opacity pointer-events-none" />
                </div>
              );
            }

            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setSelectedMcId(opt.id);
                  setChecked(false);
                }}
                style={answerFontStyle}
                className={`px-2.5 py-1.5 rounded-lg border ${
                  isHandFont ? 'text-[14.5px]' : 'text-xs'
                } text-left whitespace-normal break-words transition cursor-pointer ${cls}`}
              >
                {opt.text}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  // --- TRUE / FALSE RENDERER ---
  const renderTrueFalse = (b: TrueFalseWorksheetBlock) => {
    const titleBold = b.isBold !== false;
    const stmtStyle: React.CSSProperties = {
      ...resolveWorksheetFontStyle(b.fontFamily, titleBold),
      color: b.titleColor || '#1b2a4a',
    };
    const isHandFont = b.fontFamily && b.fontFamily !== 'sans' && b.fontFamily !== 'neohellenic';
    return (
      <div className="space-y-2">
        {!isStudentMode ? (
          <div className="group/ed relative">
            <AutoGrowTextarea
              value={b.statement}
              onChange={(e) => onUpdateBlock({ ...b, statement: e.target.value }, false)}
              style={stmtStyle}
              className={`block w-full pl-2 pr-6 py-1 rounded-md bg-[#fdfbf7]/80 border border-[#cfc8ba] ${
                isHandFont ? 'text-[15px]' : 'text-xs'
              } hover:border-[#4a6278]/70 focus:outline-none focus:border-[#234978] transition-colors`}
            />
            <Pencil className="w-3 h-3 text-[#5c768d] absolute right-2 top-2 opacity-0 group-hover/ed:opacity-80 group-focus-within/ed:opacity-80 transition-opacity pointer-events-none" />
          </div>
        ) : (
          <div
            style={stmtStyle}
            className={`${isHandFont ? 'text-[16px]' : 'text-[13px]'} whitespace-normal break-words`}
          >
            {b.statement}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 text-xs">
          {[true, false].map((val) => {
            const isCorrect = val === b.correctAnswer;
            const isSel = selectedTf === val;
            let cls = 'bg-[#fdfbf7]/68 border-[#cfc8ba] text-[#1b2a4a] hover:bg-white/90';
            if (!isStudentMode && isCorrect) {
              cls = 'bg-[#e8f5ee]/90 border-[#236b47] text-[#236b47]';
            } else if (isStudentMode && checked && isSel && isCorrect) {
              cls = 'bg-[#e8f5ee]/95 border-[#236b47] text-[#236b47]';
            } else if (isStudentMode && checked && isSel && !isCorrect) {
              cls = 'bg-[#f8ecee]/95 border-[#7f1d2d] text-[#7f1d2d]';
            } else if (isStudentMode && isSel) {
              cls = 'bg-[#1b2a4a] border-[#1b2a4a] text-white';
            }
            return (
              <button
                key={String(val)}
                type="button"
                onClick={() => {
                  if (!isStudentMode) {
                    onUpdateBlock({ ...b, correctAnswer: val }, true);
                  } else {
                    setSelectedTf(val);
                    setChecked(false);
                  }
                }}
                style={resolveWorksheetFontStyle(b.fontFamily, false)}
                className={`py-1.5 px-3 rounded-lg border font-bold transition cursor-pointer ${cls}`}
              >
                {val ? (isEl ? '✓ Σωστό' : '✓ True') : isEl ? '✕ Λάθος' : '✕ False'}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  // --- CLOZE DRAG & DROP RENDERER ---
  const renderClozeDrag = (b: ClozeDragWorksheetBlock) => {
    if (!isStudentMode) {
      return (
        <div className="space-y-1.5 text-xs">
          <div className="text-[10.5px] font-semibold text-[#5c768d]">
            {isEl
              ? 'Βάλε σε [αγκύλες] κάθε λέξη που θέλεις να γίνει κενό:'
              : 'Wrap any word in [brackets] to turn it into a drag-and-drop blank:'}
          </div>
          <div className="group/ed relative">
            <AutoGrowTextarea
              minRows={2}
              value={b.template}
              onChange={(e) => onUpdateBlock({ ...b, template: e.target.value }, false)}
              className="block w-full pl-2 pr-6 py-1 rounded-md bg-[#fdfbf7]/85 border border-[#cfc8ba] text-xs font-medium text-[#1b2a4a] hover:border-[#4a6278]/70 focus:outline-none focus:border-[#234978] transition-colors"
            />
            <Pencil className="w-3 h-3 text-[#5c768d] absolute right-2 top-2 opacity-0 group-hover/ed:opacity-80 group-focus-within/ed:opacity-80 transition-opacity pointer-events-none" />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-[10.5px] font-semibold text-[#5c768d] shrink-0">
              {isEl ? 'Παγίδες (με κόμμα):' : 'Distractors (comma):'}
            </span>
            <div className="group/ed relative flex-1">
              <input
                type="text"
                value={(b.distractors || []).join(', ')}
                onChange={(e) =>
                  onUpdateBlock(
                    {
                      ...b,
                      distractors: e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    },
                    false
                  )
                }
                className="w-full pl-2 pr-6 py-0.5 rounded-md bg-[#fdfbf7]/85 border border-[#cfc8ba] text-xs text-[#1b2a4a] hover:border-[#4a6278]/70 focus:outline-none focus:border-[#234978] transition-colors"
              />
              <Pencil className="w-2.5 h-2.5 text-[#5c768d] absolute right-1.5 top-1/2 -translate-y-1/2 opacity-0 group-hover/ed:opacity-80 group-focus-within/ed:opacity-80 transition-opacity pointer-events-none" />
            </div>
          </div>
        </div>
      );
    }

    const usedWords = new Set(Object.values(clozeAnswers).filter(Boolean));
    const clozeTextStyle: React.CSSProperties = {
      ...resolveWorksheetFontStyle(b.fontFamily, b.isBold === true),
      color: b.titleColor || '#1b2a4a',
    };
    const isHandFont = b.fontFamily && b.fontFamily !== 'sans' && b.fontFamily !== 'neohellenic';
    const totalBlanks = clozeData?.tokens.filter((t) => t.type === 'blank').length || 0;
    const filledBlanksCount = Object.values(clozeAnswers).filter((v) => Boolean(v && v.trim())).length;
    const allBlanksFilled = totalBlanks > 0 && filledBlanksCount >= totalBlanks;

    return (
      <div className="space-y-2.5">
        <div
          style={clozeTextStyle}
          className={`${isHandFont ? 'text-[16px]' : 'text-[13px]'} leading-8`}
        >
          {clozeData?.tokens.map((tok, i) => {
            if (tok.type === 'text') return <React.Fragment key={i}>{tok.text}</React.Fragment>;
            const val = clozeAnswers[tok.index] || '';
            const isOk = checked && val === tok.expected;
            const isBad = checked && val !== '' && val !== tok.expected;
            const removeThisBlank = () => {
              setClozeAnswers((prev) => {
                const next = { ...prev };
                delete next[tok.index];
                return next;
              });
              setChecked(false);
              setAnimFeedback('none');
              setWorksheetBlockStatus(block.id, 'pending');
            };
            return (
              <span
                key={`bl-${tok.index}`}
                onPointerDown={(e) => e.stopPropagation()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const word = e.dataTransfer.getData('text/plain');
                  if (!word) return;
                  setClozeAnswers((prev) => {
                    const next = { ...prev };
                    Object.keys(next).forEach((k) => {
                      if (next[Number(k)] === word) delete next[Number(k)];
                    });
                    next[tok.index] = word;
                    return next;
                  });
                  setChecked(false);
                  setAnimFeedback('none');
                  setWorksheetBlockStatus(block.id, 'pending');
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (selectedClozeWord) {
                    setClozeAnswers((prev) => {
                      const next = { ...prev };
                      Object.keys(next).forEach((k) => {
                        if (next[Number(k)] === selectedClozeWord) delete next[Number(k)];
                      });
                      next[tok.index] = selectedClozeWord;
                      return next;
                    });
                    setSelectedClozeWord(null);
                    setChecked(false);
                    setAnimFeedback('none');
                    setWorksheetBlockStatus(block.id, 'pending');
                  } else if (val) {
                    removeThisBlank();
                  }
                }}
                title={val ? (isEl ? 'Κλικ για αφαίρεση λέξης' : 'Click to remove word') : undefined}
                className={`group/clz inline-flex items-center justify-center min-w-[84px] h-[27px] mx-1 px-2 rounded-lg border text-xs font-bold align-middle transition cursor-pointer ${
                  isOk
                    ? 'bg-[#e8f5ee] border-[#236b47] text-[#236b47]'
                    : isBad
                    ? 'bg-[#f8ecee] border-[#7f1d2d] text-[#7f1d2d]'
                    : val
                    ? 'bg-[#eef2f5] border-[#4a6278] text-[#1b2a4a] hover:border-[#7f1d2d]/70'
                    : 'bg-[#fdfbf7]/65 border-dashed border-[#4a6278]/55 text-[#5c768d]'
                }`}
              >
                <span>{val || '.........'}</span>
                {val && (
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      removeThisBlank();
                    }}
                    className="ml-1.5 inline-flex items-center justify-center w-4 h-4 rounded bg-white/75 border border-[#cfc8ba]/90 text-[#5c768d] group-hover/clz:bg-[#f8ecee] group-hover/clz:border-[#d9a5ae] group-hover/clz:text-[#7f1d2d] text-[10px] leading-none transition-colors cursor-pointer shrink-0"
                    title={isEl ? 'Αφαίρεση λέξης' : 'Remove word'}
                  >
                    ×
                  </button>
                )}
              </span>
            );
          })}
        </div>

        <div
          className={`flex flex-wrap items-center gap-1.5 transition-all duration-300 ${
            allBlanksFilled ? 'opacity-25 grayscale-[35%] hover:opacity-85 hover:grayscale-0' : 'opacity-100'
          }`}
        >
          {clozeData?.shuffled.map((w) => {
            if (usedWords.has(w)) return null;
            const isSel = selectedClozeWord === w;
            return (
              <button
                key={w}
                type="button"
                draggable
                onPointerDown={(e) => e.stopPropagation()}
                onDragStart={(e) => e.dataTransfer.setData('text/plain', w)}
                onClick={() => setSelectedClozeWord(isSel ? null : w)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-grab active:cursor-grabbing ${
                  isSel
                    ? 'bg-[#1b2a4a] text-white border-[#1b2a4a]'
                    : 'bg-[#fdfbf7]/85 border-[#b9c4ce] text-[#1b2a4a] hover:bg-white hover:border-[#4a6278]'
                }`}
              >
                {w}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const isTimelineStudentCard = isStudentMode && block.kind !== 'section-header';
  const effectiveStatus: WorksheetBlockCheckStatus =
    animFeedback === 'perfect'
      ? 'correct'
      : animFeedback === 'wrong'
      ? 'wrong'
      : liveStatus;

  const studentStepTitle =
    block.title?.trim() ||
    (block.kind === 'data-table'
      ? isEl ? 'Πίνακας Τιμών' : 'Data Table'
      : block.kind === 'graph'
      ? isEl ? 'Διάγραμμα' : 'Graph'
      : block.kind === 'youtube-video'
      ? isEl ? 'Βίντεο / Δραστηριότητα' : 'Video / Embed'
      : block.kind === 'hypothesis-puzzle'
      ? isEl ? 'Διατύπωση Υπόθεσης' : 'Hypothesis'
      : block.kind === 'variable-control'
      ? isEl ? 'Στρατηγική Ελέγχου Μεταβλητών' : 'Variable Control Strategy'
      : block.kind === 'rich-media'
      ? isEl ? 'Κείμενο / Εικόνα' : 'Text / Image'
      : block.kind === 'sketch-pad'
      ? isEl ? 'Πενάκι / Καμβάς' : 'Sketch Pad'
      : block.kind === 'multiple-choice'
      ? isEl ? 'Ερώτηση Πολλαπλής Επιλογής' : 'Multiple Choice'
      : block.kind === 'true-false'
      ? isEl ? 'Σωστό ή Λάθος' : 'True or False'
      : block.kind === 'cloze-drag'
      ? isEl ? 'Συμπλήρωση Κενών' : 'Fill in the Blanks'
      : block.kind === 'student-upload'
      ? isEl ? 'Απάντηση / Υποβολή' : 'Student Response'
      : isEl ? 'Δραστηριότητα' : 'Activity');

  return (
    <div
      ref={cardRef}
      data-worksheet-block-id={block.id}
      onPointerDown={(ev) => {
        if (!isStudentMode && ev.shiftKey && onShiftToggleSelect) {
          ev.preventDefault();
          ev.stopPropagation();
          onShiftToggleSelect(block);
          return;
        }
        ev.stopPropagation();
      }}
      style={
        isFlowMode
          ? {
              position: 'relative',
              width: '100%',
              zIndex: showStylePopover || showAlbertPopover ? 90 : isSelected ? 35 : 10,
              background: '#ffffff',
            }
          : {
              position: 'absolute',
              left: `${boxX}px`,
              top: `${boxY + (isStudentMode ? studentYOffset : 0)}px`,
              width: `${boxW}px`,
              transform: boxScale !== 1 ? `scale(${boxScale})` : undefined,
              transformOrigin: 'top left',
              zIndex: showStylePopover || showAlbertPopover ? 90 : isSelected ? 35 : 27,
              background: 'transparent',
            }
      }
      className={`rounded-xl pointer-events-auto ${
        isTimelineStudentCard
          ? 'pl-4 pr-1 py-1'
          : `p-2.5 ${
              isSelected && !isStudentMode
                ? 'ring-2 ring-[#234978] bg-[#eef3f8]/25 border border-[#234978]'
                : animFeedback === 'perfect'
                ? 'ring-2 ring-[#236b47]/65'
                : animFeedback === 'wrong'
                ? 'ring-2 ring-[#7f1d2d]/55'
                : !isStudentMode
                ? 'border border-dashed border-[#4a6278]/40 hover:border-[#234978]/70'
                : ''
            }`
      }`}
    >
      {/* Cross-page drag drop indicator */}
      {crossPageDir && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 z-40 px-2.5 py-1 rounded-lg bg-[#1b2a4a] text-white text-[11px] font-bold shadow-md whitespace-nowrap pointer-events-none ${
            crossPageDir === 'prev' ? '-top-8' : '-bottom-8'
          }`}
        >
          {crossPageDir === 'prev'
            ? isEl
              ? `↑ Άφησε για μεταφορά στη Σελίδα ${pageIdx}`
              : `↑ Drop to move to Page ${pageIdx}`
            : isEl
            ? `↓ Άφησε για μεταφορά στη Σελίδα ${pageIdx + 2}`
            : `↓ Drop to move to Page ${pageIdx + 2}`}
        </div>
      )}

      {/* Lab Timeline Left Vertical Guide Rail (Student Mode — Option C) */}
      <div
        className={
          isTimelineStudentCard
            ? `relative border-l-2 pl-4 transition-colors duration-300 ${
                effectiveStatus === 'correct'
                  ? 'border-[#236b47]/70'
                  : effectiveStatus === 'wrong'
                  ? 'border-[#7f1d2d]/60'
                  : 'border-[#cfc8ba]'
              }`
            : ''
        }
      >
        {isTimelineStudentCard && (
          <>
            {/* Timeline Step Circle Node */}
            <span
              className={`absolute -left-[12px] top-0 w-[22px] h-[22px] rounded-full text-[10.5px] font-extrabold flex items-center justify-center ring-4 ring-[#fdfbf7] shadow-xs transition-colors duration-300 ${
                effectiveStatus === 'correct'
                  ? 'bg-[#236b47] text-white'
                  : effectiveStatus === 'wrong'
                  ? 'bg-[#7f1d2d] text-white'
                  : 'bg-[#1b2a4a] text-white'
              }`}
            >
              {effectiveStatus === 'correct'
                ? '✓'
                : effectiveStatus === 'wrong'
                ? '✕'
                : autoNumber ?? '•'}
            </span>

            {/* Clean Lab Step Heading (No technical tags, no floating white bar) */}
            <div className="flex items-center justify-between gap-2 mb-1.5 min-h-[22px] select-none">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className={`text-[12px] font-extrabold truncate transition-colors ${
                    effectiveStatus === 'correct'
                      ? 'text-[#236b47]'
                      : effectiveStatus === 'wrong'
                      ? 'text-[#7f1d2d]'
                      : 'text-[#1b2a4a]'
                  }`}
                >
                  {autoNumber !== undefined
                    ? `${isEl ? 'Βήμα' : 'Step'} ${autoNumber} · ${studentStepTitle}`
                    : studentStepTitle}
                </span>
              </div>
              {effectiveStatus === 'correct' && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] text-[10px] font-bold bg-[#e8f5ee] text-[#236b47] border border-[#9bcbb1] shrink-0">
                  <Sparkles className="w-2.5 h-2.5" />
                  <span>{isEl ? 'Ολοκληρώθηκε' : 'Done'}</span>
                </span>
              )}
            </div>
          </>
        )}

        {/* Unified Soft Warm Studio Card Body (in Student Mode) */}
        <div
          className={
            isTimelineStudentCard
              ? `rounded-xl bg-[#fdfbf7]/92 backdrop-blur-xs border shadow-[0_4px_18px_-8px_rgba(27,42,74,0.12)] px-3 py-2.5 transition-colors duration-300 ${
                  effectiveStatus === 'correct'
                    ? 'border-[#9bcbb1]'
                    : effectiveStatus === 'wrong'
                    ? 'border-[#d9a5ae]'
                    : 'border-[#dfd8cb]'
                }`
              : ''
          }
        >

      {/* Top Contextual Bar: Teacher Drag/Edit (hidden on Lab Timeline Student Cards) */}
      {!isTimelineStudentCard && (
      <div
        onPointerDown={(ev) => {
          if (isStudentMode) return;
          if ((ev.target as HTMLElement).closest('button, input')) return;
          ev.stopPropagation();
          dragRef.current = {
            mode: 'drag',
            startX: ev.clientX,
            startY: ev.clientY,
            origX: block.x,
            origY: block.y,
            origW: block.width,
            origH: block.height,
            origRenderedH: cardRef.current?.offsetHeight || block.height,
            origScale: block.scale ?? 1,
          };
        }}
        className={`relative z-30 flex items-center justify-between gap-2 mb-2 select-none ${
          isStudentMode && block.kind === 'section-header'
            ? ''
            : 'px-2 py-1 rounded-lg ipados-liquid-glass bg-[#fdfbf7]/84 backdrop-blur-md border border-white/85 shadow-[0_3px_12px_-5px_rgba(27,42,74,0.14),inset_0_1px_0_rgba(255,255,255,0.94)]'
        } ${isStudentMode ? '' : 'cursor-grab active:cursor-grabbing'}`}
      >
        <div className="flex items-center gap-1.5 flex-1 min-w-0 overflow-hidden">
          {!isStudentMode && <GripHorizontal className="w-3.5 h-3.5 text-[#5c768d] shrink-0" />}
          {autoNumber !== undefined && (
            <span
              className="min-w-[20px] h-5 px-1 rounded-[5px] bg-[#1b2a4a] text-white text-[10.5px] font-extrabold flex items-center justify-center shrink-0 shadow-xs"
              title={isEl ? `Αυτόματη αρίθμηση #${autoNumber}` : `Auto-number #${autoNumber}`}
            >
              {autoNumber}
            </span>
          )}
          {!(isStudentMode && block.kind === 'section-header') && (
            <span className="px-1.5 py-[1px] rounded-[5px] text-[9px] font-bold bg-[#ece9e1]/88 text-[#465668] border border-[#c9c3b6] shrink-0">
              {kindTag}
            </span>
          )}
          {block.kind !== 'section-header' && (
            !isStudentMode ? (
              <div
                className="group/ed relative flex-1 min-w-0"
                onPointerDown={(e) => e.stopPropagation()}
              >
                <input
                  type="text"
                  value={block.title || ''}
                  onChange={(e) => onUpdateBlock({ ...block, title: e.target.value }, false)}
                  placeholder={isEl ? 'Τίτλος...' : 'Title...'}
                  className="w-full pl-1 pr-3.5 py-0.5 rounded bg-transparent hover:bg-[#fdfbf7]/80 focus:bg-[#fdfbf7] border border-transparent hover:border-[#cfc8ba] focus:border-[#234978] text-[10.5px] font-bold text-[#1b2a4a] placeholder:font-medium placeholder:text-[#5c768d]/55 focus:outline-none transition-colors truncate"
                  title={isEl ? 'Προσαρμοσμένος τίτλος για την πλοήγηση του μαθητή' : 'Custom title shown in Student Navigation'}
                />
                <Pencil className="w-2.5 h-2.5 text-[#5c768d] absolute right-1 top-1/2 -translate-y-1/2 opacity-0 group-hover/ed:opacity-75 group-focus-within/ed:opacity-75 transition-opacity pointer-events-none" />
              </div>
            ) : block.title?.trim() ? (
              <span className="text-[10.5px] font-bold text-[#1b2a4a] truncate">
                {block.title.trim()}
              </span>
            ) : null
          )}
          {animFeedback === 'perfect' && (
            <span className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-[5px] text-[10px] font-bold bg-[#e8f5ee] text-[#236b47] border border-[#9bcbb1] animate-bounce">
              <Sparkles className="w-3 h-3" />
              <span>100%</span>
            </span>
          )}
        </div>

        {!isStudentMode && (
          <div className="absolute -top-[24px] right-1 z-40 flex items-center gap-0.5 px-1 py-[2px] rounded-md ipados-liquid-glass bg-[#fdfbf7]/94 backdrop-blur-md border border-[#cfc8ba]/90 shadow-[0_3px_10px_-4px_rgba(27,42,74,0.16)] shrink-0">
            {block.kind === 'multiple-choice' && (
              <button
                type="button"
                onClick={() =>
                  onUpdateBlock(
                    { ...block, layout: block.layout === 'stack' ? 'grid' : 'stack' },
                    true
                  )
                }
                className="p-0.5 w-[17px] h-[17px] flex items-center justify-center rounded-[4px] bg-white/85 hover:bg-white border border-[#cfc8ba]/80 text-[#5c768d] hover:text-[#1b2a4a] transition cursor-pointer"
                title={
                  block.layout === 'stack'
                    ? isEl ? 'Διάταξη 2×2 (δίπλα-δίπλα)' : 'Switch to 2×2 grid layout'
                    : isEl ? 'Διάταξη 1 στήλης (η μία κάτω από την άλλη)' : 'Switch to 1-column stacked layout'
                }
              >
                {block.layout === 'stack' ? (
                  <Columns2 className="w-2.5 h-2.5" />
                ) : (
                  <Rows3 className="w-2.5 h-2.5" />
                )}
              </button>
            )}
            {block.kind !== 'youtube-video' && (
              <button
                type="button"
                onClick={() => {
                  setShowAlbertPopover(false);
                  setShowStylePopover((v) => !v);
                }}
                className={`px-1 h-[17px] rounded-[4px] border text-[8.5px] font-bold leading-none transition cursor-pointer ${
                  showStylePopover
                    ? 'bg-[#1b2a4a] border-[#1b2a4a] text-white'
                    : 'bg-white/85 hover:bg-white border-[#cfc8ba]/80 text-[#4a6278] hover:text-[#1b2a4a]'
                }`}
                title={isEl ? 'Γραμματοσειρά, Bold & Χρώμα Τίτλου' : 'Font, Bold & Title Color'}
              >
                Aa
              </button>
            )}
            {isClosedEndedWorksheetBlock(block) && (
              <button
                type="button"
                onClick={() => {
                  setShowStylePopover(false);
                  setShowAlbertPopover((v) => !v);
                }}
                className={`inline-flex items-center gap-1 pl-0.5 pr-1 h-[17px] rounded-[4px] border text-[8.5px] font-bold leading-none transition cursor-pointer whitespace-nowrap ${
                  showAlbertPopover || block.helpMode === 'agent'
                    ? 'bg-[#1b2a4a] border-[#1b2a4a] text-white'
                    : block.helpMode === 'hint'
                    ? 'bg-[#e8eef6] border-[#9bb4d0] text-[#1b2a4a] hover:bg-white'
                    : 'bg-white/85 hover:bg-white border-[#cfc8ba]/80 text-[#4a6278] hover:text-[#1b2a4a]'
                }`}
                title={
                  isEl
                    ? 'Βοήθεια Αλβέρτου (Χωρίς / Μικρό Hint / Ανοιχτός AI Βοηθός)'
                    : 'Albert Help (None / Short Hint / Open AI Tutor)'
                }
              >
                <img
                  src={ALBERT_AVATAR_URL}
                  alt="Αλβέρτος"
                  className="w-3.5 h-3.5 rounded-full object-cover shrink-0"
                />
                <span>
                  {block.helpMode === 'agent'
                    ? isEl
                      ? 'Αλβέρτος AI'
                      : 'Albert AI'
                    : block.helpMode === 'hint'
                    ? isEl
                      ? 'Αλβέρτος Hint'
                      : 'Albert Hint'
                    : isEl
                    ? 'Αλβέρτος'
                    : 'Albert'}
                </span>
              </button>
            )}
            {block.kind !== 'section-header' &&
              block.kind !== 'youtube-video' &&
              block.kind !== 'student-upload' && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateBlock(
                      { ...block, allowSelfCheck: block.allowSelfCheck === false ? true : false },
                      true
                    )
                  }
                  className={`px-1 h-[17px] flex items-center justify-center rounded-[4px] border text-[8.5px] font-bold leading-none transition cursor-pointer whitespace-nowrap ${
                    block.allowSelfCheck === false
                      ? 'bg-[#f3efe6] border-[#cfc8ba] text-[#5a7691] hover:bg-white'
                      : 'bg-[#eef3f8] border-[#bfd0e2] text-[#1b2a4a] hover:bg-white'
                  }`}
                  title={
                    isEl
                      ? block.allowSelfCheck === false
                        ? 'Ο μαθητής ΔΕΝ βλέπει κουμπί Έλεγχος (βαθμολογείται στην υποβολή). Πάτα για ενεργοποίηση.'
                        : 'Ο μαθητής μπορεί να κάνει Έλεγχο μόνος του. Πάτα για απενεργοποίηση.'
                      : block.allowSelfCheck === false
                        ? 'Self-check disabled (graded on submit). Click to enable.'
                        : 'Student self-check enabled. Click to disable.'
                  }
                >
                  {block.allowSelfCheck === false
                    ? isEl
                      ? 'Χωρίς έλεγχο'
                      : 'No check'
                    : isEl
                      ? '✓ Έλεγχος'
                      : '✓ Check'}
                </button>
              )}
            {onToggleSelect && (
              <button
                type="button"
                onClick={() => onToggleSelect(block)}
                className={`p-0.5 w-[17px] h-[17px] flex items-center justify-center rounded-[4px] border transition cursor-pointer ${
                  isSelected
                    ? 'bg-[#1b2a4a] border-[#1b2a4a] text-white'
                    : 'bg-white/85 hover:bg-white border-[#cfc8ba]/80 text-[#5c768d] hover:text-[#1b2a4a]'
                }`}
                title={
                  isEl
                    ? 'Επιλογή για μαζική μετακίνηση (ή Shift+Κλικ / Λάσο)'
                    : 'Select for group move (or Shift+Click / Lasso)'
                }
              >
                {isSelected ? <CheckSquare className="w-2.5 h-2.5" /> : <Square className="w-2.5 h-2.5" />}
              </button>
            )}
            {onFavoriteBlock && (
              <button
                type="button"
                onClick={() => {
                  onFavoriteBlock(block);
                  setFavFlash(true);
                  window.setTimeout(() => setFavFlash(false), 1200);
                }}
                className={`p-0.5 w-[17px] h-[17px] flex items-center justify-center rounded-[4px] border transition cursor-pointer ${
                  favFlash
                    ? 'bg-[#f8ecee] border-[#d49ea7] text-[#7f1d2d]'
                    : 'bg-white/85 hover:bg-white border-[#cfc8ba]/80 text-[#5c768d] hover:text-[#7f1d2d]'
                }`}
                title={isEl ? 'Προσθήκη στα Αγαπημένα Φύλλου' : 'Save to Worksheet Favorites'}
              >
                <Heart className={`w-2.5 h-2.5 ${favFlash ? 'fill-current' : ''}`} />
              </button>
            )}
            {onDuplicateBlock && (
              <button
                type="button"
                onClick={() => {
                  onDuplicateBlock(block);
                  setCopiedFlash(true);
                  window.setTimeout(() => setCopiedFlash(false), 1200);
                }}
                className={`p-0.5 w-[17px] h-[17px] flex items-center justify-center rounded-[4px] border transition cursor-pointer ${
                  copiedFlash
                    ? 'bg-[#e8f5ee] border-[#9bcbb1] text-[#236b47]'
                    : 'bg-white/85 hover:bg-white border-[#cfc8ba]/80 text-[#5c768d] hover:text-[#1b2a4a]'
                }`}
                title={
                  isEl
                    ? 'Αντιγραφή (Copy) — πάτα Επικόλληση σε όποια σελίδα θέλεις'
                    : 'Copy block — paste on any page or notebook'
                }
              >
                {copiedFlash ? <Check className="w-2.5 h-2.5" /> : <Copy className="w-2.5 h-2.5" />}
              </button>
            )}
            {onCutBlock && (
              <button
                type="button"
                onClick={() => onCutBlock(block)}
                className="p-0.5 w-[17px] h-[17px] flex items-center justify-center rounded-[4px] bg-white/85 hover:bg-white border border-[#cfc8ba]/80 text-[#5c768d] hover:text-[#1b2a4a] transition cursor-pointer"
                title={
                  isEl
                    ? 'Αποκοπή (Cut) για μεταφορά με Επικόλληση σε άλλη σελίδα/τετράδιο'
                    : 'Cut block to paste on another page or notebook'
                }
              >
                <Scissors className="w-2.5 h-2.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onDeleteBlock(block.id)}
              className="p-0.5 w-[17px] h-[17px] flex items-center justify-center rounded-[4px] bg-white/85 hover:bg-[#f8ecee] border border-[#cfc8ba]/80 text-[#5c768d] hover:text-[#7f1d2d] transition cursor-pointer"
              title={isEl ? 'Διαγραφή block (1-κλικ Undo)' : 'Delete block (1-click Undo)'}
            >
              <Trash2 className="w-2.5 h-2.5" />
            </button>
            {showStylePopover && (
              <WorksheetTypographyPopover
                locale={locale}
                fontFamily={block.fontFamily}
                isBold={block.isBold}
                titleColor={block.titleColor}
                onChange={(patch) => onUpdateBlock({ ...block, ...patch }, true)}
                onClose={() => setShowStylePopover(false)}
              />
            )}
          </div>
        )}
      </div>
      )}
      {!isStudentMode && showAlbertPopover && isClosedEndedWorksheetBlock(block) && (
        <AlbertTeacherHelpPopover
          block={block}
          locale={locale}
          onUpdateBlock={onUpdateBlock}
          onClose={() => setShowAlbertPopover(false)}
        />
      )}

      {/* Block Body */}
      {block.kind === 'section-header' && (
        <div className="flex items-center gap-2.5">
          {!isStudentMode ? (
            <div className="group/ed relative flex-1 min-w-[200px] max-w-[540px]">
              <input
                type="text"
                value={block.title}
                onChange={(e) => onUpdateBlock({ ...block, title: e.target.value }, false)}
                placeholder={isEl ? 'Όνομα ενότητας (π.χ. Πείραμα)' : 'Section name (e.g. Experiment)'}
                style={{
                  ...resolveWorksheetFontStyle(block.fontFamily, block.isBold !== false),
                  color: block.titleColor || '#1b2a4a',
                }}
                className="w-full pl-2.5 pr-6 py-1 rounded-md bg-[#dfe7ef]/75 border border-[#a9bac9] text-xs font-bold focus:outline-none focus:border-[#234978]"
              />
              <Pencil className="w-3 h-3 text-[#5c768d] absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover/ed:opacity-80 group-focus-within/ed:opacity-80 transition-opacity pointer-events-none" />
            </div>
          ) : (
            <span
              style={{
                ...resolveWorksheetFontStyle(block.fontFamily, block.isBold !== false),
                backgroundColor: block.titleColor || '#1b2a4a',
              }}
              className="px-2.5 py-1 rounded-md text-white text-xs tracking-wide shrink-0 shadow-xs"
            >
              {block.title}
            </span>
          )}
          <div className="flex-1 h-[1.5px] bg-[#4a6278]/30 rounded" />
        </div>
      )}
      {block.kind === 'data-table' && (
        <DataTableBlockView
          block={block}
          locale={locale}
          isStudentMode={isStudentMode}
          checked={checked}
          liveValues={studentTablesMap[block.id] || { cellValues: {}, extraRows: [] }}
          onChangeLiveValues={(next) => onChangeStudentTableValues(block.id, next)}
          onUpdateBlock={(next, rec) => onUpdateBlock(next, rec)}
          onClearChecked={() => setChecked(false)}
        />
      )}
      {block.kind === 'graph' && (
        <GraphBlockView
          block={block}
          allPageBlocks={allPageBlocks}
          studentTablesMap={studentTablesMap}
          locale={locale}
          isStudentMode={isStudentMode}
          checked={checked}
          draggedPts={draggedPts}
          onChangeDraggedPts={setDraggedPts}
          onUpdateBlock={(next, rec) => onUpdateBlock(next, rec)}
          onClearChecked={() => setChecked(false)}
        />
      )}
      {block.kind === 'youtube-video' && (
        <YouTubeVideoBlockView
          block={block}
          locale={locale}
          isStudentMode={isStudentMode}
          isDraggingOrResizing={Boolean(liveBox)}
          onUpdateBlock={(next, rec) => onUpdateBlock(next, rec)}
        />
      )}
      {block.kind === 'table-graph' && renderTableGraph(block)}
      {block.kind === 'multiple-choice' && renderMultipleChoice(block)}
      {block.kind === 'true-false' && renderTrueFalse(block)}
      {block.kind === 'cloze-drag' && renderClozeDrag(block)}
      {block.kind === 'student-upload' && (
        <StudentUploadBlockView
          block={block}
          locale={locale}
          isStudentMode={isStudentMode}
          onUpdateBlock={(next, rec) => onUpdateBlock(next, rec)}
        />
      )}
      {block.kind === 'hypothesis-puzzle' && (
        <HypothesisPuzzleBlockView
          block={block}
          locale={locale}
          isStudentMode={isStudentMode}
          onUpdateBlock={(next, rec) => onUpdateBlock(next, rec)}
        />
      )}
      {block.kind === 'variable-control' && (
        <VariableControlStrategyBlockView
          block={block}
          locale={locale}
          isStudentMode={isStudentMode}
          onUpdateBlock={(next, rec) => onUpdateBlock(next, rec)}
          onStudentSelectionChange={setVcSelectionSummary}
        />
      )}
      {block.kind === 'rich-media' && (
        <RichMediaBlockView
          block={block}
          locale={locale}
          isStudentMode={isStudentMode}
          onUpdateBlock={(next, rec) => onUpdateBlock(next, rec)}
        />
      )}
      {block.kind === 'sketch-pad' && (
        <SketchPadBlockView
          block={block}
          locale={locale}
          isStudentMode={isStudentMode}
          onUpdateBlock={(next, rec) => onUpdateBlock(next, rec)}
        />
      )}

      {/* Albert ("Αλβέρτος") Student Guided-Inquiry Assistant (Hint or Open AI Tutor) */}
      {isStudentMode && isClosedEndedWorksheetBlock(block) && (block.helpMode || 'none') !== 'none' && (() => {
        let studentSelectionSummary: string | undefined;
        if (block.kind === 'multiple-choice' && selectedMcId) {
          const picked = block.options.find((o) => o.id === selectedMcId);
          if (picked) studentSelectionSummary = picked.text;
        } else if (block.kind === 'true-false' && selectedTf !== null) {
          studentSelectionSummary = selectedTf
            ? isEl
              ? 'Σωστό'
              : 'True'
            : isEl
            ? 'Λάθος'
            : 'False';
        } else if (block.kind === 'cloze-drag') {
          const vals = Object.values(clozeAnswers).filter(Boolean);
          if (vals.length > 0) studentSelectionSummary = vals.join(', ');
        } else if (block.kind === 'variable-control' && vcSelectionSummary) {
          studentSelectionSummary = vcSelectionSummary;
        }
        return (
          <AlbertStudentAssistant
            block={block}
            stepNumber={autoNumber}
            locale={locale}
            studentSelection={studentSelectionSummary}
          />
        );
      })()}

      {/* Student Check & Feedback Footer (not shown on self-contained blocks) */}
      {isStudentMode &&
        block.kind !== 'youtube-video' &&
        block.kind !== 'student-upload' &&
        block.kind !== 'hypothesis-puzzle' &&
        block.kind !== 'variable-control' &&
        block.kind !== 'rich-media' &&
        block.kind !== 'sketch-pad' &&
        block.kind !== 'section-header' && (
        <div className="flex items-center justify-between gap-2 mt-2.5 pt-1.5 border-t border-[#dfd8cb]/70">
          <div className="flex items-center gap-1.5">
            {scoreSummary ? (
              <span
                className={`px-2 py-0.5 rounded-[5px] text-[11px] font-bold border ${
                  scoreSummary.ok === scoreSummary.total
                    ? 'bg-[#e8f5ee] text-[#236b47] border-[#9bcbb1]'
                    : 'bg-[#f8ecee] text-[#7f1d2d] border-[#d49ea7]'
                }`}
              >
                {scoreSummary.ok === scoreSummary.total
                  ? isEl ? `✓ Άριστα! (${scoreSummary.ok}/${scoreSummary.total})` : `✓ Perfect! (${scoreSummary.ok}/${scoreSummary.total})`
                  : isEl ? `${scoreSummary.ok}/${scoreSummary.total} σωστά` : `${scoreSummary.ok}/${scoreSummary.total} correct`}
              </span>
            ) : (
              <span className="text-[11px] text-[#5c768d]">
                {block.kind === 'table-graph' && block.graphMode === 'student-drag'
                  ? isEl ? 'Σύρε τα σημεία (•) πάνω στους άξονες' : 'Drag points (•) onto the axes'
                  : block.kind === 'cloze-drag'
                  ? isEl ? 'Σύρε ή πάτα τις λέξεις στα κενά' : 'Drag or tap words into blanks'
                  : ''}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {block.allowSelfCheck === false ? (
              <span className="px-2 py-0.5 rounded-[5px] bg-[#eef3f8] border border-[#c8d6e5] text-[10.5px] font-bold text-[#4a6278]">
                {isEl ? 'Καταγράφεται στην υποβολή' : 'Recorded on submit'}
              </span>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleResetStudent}
                  className="p-1.5 rounded-lg bg-[#fdfbf7]/80 hover:bg-white border border-[#cfc8ba] text-[#4a6278] transition cursor-pointer"
                  title={isEl ? 'Επαναφορά' : 'Reset'}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleCheck}
                  className="px-2.5 py-1 rounded-lg bg-[#1b2a4a] hover:bg-[#234978] text-white text-[11.5px] font-bold transition cursor-pointer shadow-xs"
                >
                  {isEl ? '✓ Έλεγχος' : '✓ Check'}
                </button>
              </>
            )}
          </div>
        </div>
      )}
        </div>
      </div>

      {/* Teacher Right-Edge Width Resize Handle */}
      {!isStudentMode && (
        <div
          onPointerDown={(ev) => {
            ev.stopPropagation();
            dragRef.current = {
              mode: 'resize-w',
              startX: ev.clientX,
              startY: ev.clientY,
              origX: block.x,
              origY: block.y,
              origW: block.width,
              origH: block.height,
              origRenderedH: cardRef.current?.offsetHeight || block.height,
              origScale: block.scale ?? 1,
            };
          }}
          className="absolute right-0 top-6 bottom-5 w-2 cursor-ew-resize z-10"
          title={isEl ? 'Αλλαγή πλάτους' : 'Resize width'}
        />
      )}

      {/* Teacher Bottom-Right Diagonal Proportional Scale Handle */}
      {!isStudentMode && (
        <div
          onPointerDown={(ev) => {
            ev.stopPropagation();
            dragRef.current = {
              mode: 'scale',
              startX: ev.clientX,
              startY: ev.clientY,
              origX: block.x,
              origY: block.y,
              origW: block.width,
              origH: block.height,
              origRenderedH: cardRef.current?.offsetHeight || block.height,
              origScale: block.scale ?? 1,
            };
          }}
          className="absolute right-0 bottom-0 w-4 h-4 cursor-nwse-resize z-10"
          title={isEl ? 'Αναλογική μεγέθυνση / σμίκρυνση' : 'Proportional resize'}
        >
          <svg viewBox="0 0 16 16" className="w-full h-full text-[#5c768d]/70">
            <path d="M11 15 L15 11 M7 15 L15 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </div>
      )}
    </div>
  );
};
