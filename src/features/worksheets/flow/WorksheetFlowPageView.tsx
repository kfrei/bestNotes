import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  CheckSquare,
  FileText,
  LineChart,
  ListChecks,
  PenTool,
  Plus,
  Puzzle,
  SlidersHorizontal,
  Table2,
  Type,
  Upload,
  Video,
  X,
} from 'lucide-react';
import type { Notebook } from '../../../types/note';
import {
  createDefaultClozeBlock,
  createDefaultDataTableBlock,
  createDefaultGraphBlock,
  createDefaultHypothesisPuzzleBlock,
  createDefaultMultipleChoiceBlock,
  createDefaultRichMediaBlock,
  createDefaultSectionHeaderBlock,
  createDefaultSketchPadBlock,
  createDefaultStudentUploadBlock,
  createDefaultTrueFalseBlock,
  createDefaultVariableControlBlock,
  createDefaultYouTubeBlock,
  type WorksheetBlockKind,
  type WorksheetBlockObject,
  type WorksheetFlowRow,
  type WorksheetFlowRowLayout,
} from '../types';
import { WorksheetBlockCard } from '../components/WorksheetBlockCard';
import type {
  StudentTableLiveValues,
  StudentTablesLiveMap,
} from '../components/TableGraphAndVideoBlocks';
import {
  collectAllNotebookWorksheetBlocks,
  getFlowRowColSpans,
  reconcileFlowRows,
} from './worksheetFlowHelpers';

export interface WorksheetFlowPageViewProps {
  notebook: Notebook;
  locale: 'el' | 'en';
  isStudentMode: boolean;
  /** Editor zoom level (0.5..2.0) synced with top toolbar & trackpad pinch-to-zoom */
  zoom?: number;
  onUpdateNotebook: (updater: (nb: Notebook) => Notebook, recordUndo: boolean) => void;
  onShowToast?: (msg: string) => void;
}

interface FlowPickerState {
  mode: 'insert-row' | 'fill-slot';
  afterIndex?: number;
  chosenLayout: WorksheetFlowRowLayout;
  rowId?: string;
  slotIdx?: number;
}

const FLOW_LAYOUT_OPTIONS: Array<{
  id: WorksheetFlowRowLayout;
  labelEl: string;
  labelEn: string;
  short: string;
  cols: number[];
}> = [
  { id: '1', labelEl: '1 Στήλη (100%)', labelEn: '1 Column (100%)', short: '1/1', cols: [12] },
  { id: '1-1', labelEl: '2 Στήλες (1/2 | 1/2)', labelEn: '2 Columns (1/2 | 1/2)', short: '1/2 | 1/2', cols: [6, 6] },
  { id: '1-2', labelEl: '2 Στήλες (1/3 | 2/3)', labelEn: '2 Columns (1/3 | 2/3)', short: '1/3 | 2/3', cols: [4, 8] },
  { id: '2-1', labelEl: '2 Στήλες (2/3 | 1/3)', labelEn: '2 Columns (2/3 | 1/3)', short: '2/3 | 1/3', cols: [8, 4] },
];

const PICKER_ITEMS: Array<{
  kind: WorksheetBlockKind;
  labelEl: string;
  labelEn: string;
  descEl: string;
  descEn: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { kind: 'section-header', labelEl: 'Τίτλος Ενότητας', labelEn: 'Section Header', descEl: 'Κεφαλίδα φάσης', descEn: 'Phase heading', icon: Bookmark },
  { kind: 'rich-media', labelEl: 'Κείμενο / Εικόνα', labelEn: 'Text / Image', descEl: 'Θεωρία & εικόνα', descEn: 'Theory & image', icon: FileText },
  { kind: 'youtube-video', labelEl: 'Προσομοίωση / Βίντεο', labelEn: 'Simulation / Video', descEl: 'PhET, GeoGebra, YouTube', descEn: 'PhET, GeoGebra, YouTube', icon: Video },
  { kind: 'sketch-pad', labelEl: 'Πενάκι / Καμβάς', labelEn: 'Sketch Pad', descEl: 'Ελεύθερη γραφή & σχέδιο', descEn: 'Freehand drawing', icon: PenTool },
  { kind: 'hypothesis-puzzle', labelEl: 'Υπόθεση (Puzzle)', labelEn: 'Hypothesis Puzzle', descEl: 'Κουμπώματα πρότασης', descEn: 'Interlocking blocks', icon: Puzzle },
  { kind: 'variable-control', labelEl: 'Έλεγχος Μεταβλητών', labelEn: 'Variable Control', descEl: 'Σταθερές & sliders', descEn: 'Constants & sliders', icon: SlidersHorizontal },
  { kind: 'data-table', labelEl: 'Πίνακας Τιμών', labelEn: 'Data Table', descEl: 'Καταγραφή μετρήσεων', descEn: 'Record data', icon: Table2 },
  { kind: 'graph', labelEl: 'Διάγραμμα', labelEn: 'Graph', descEl: 'Αυτόματο / σύρσιμο', descEn: 'Auto / drag points', icon: LineChart },
  { kind: 'multiple-choice', labelEl: 'Πολλαπλής Επιλογής', labelEn: 'Multiple Choice', descEl: 'Αυτόματη βαθμολόγηση', descEn: 'Auto-graded MCQ', icon: ListChecks },
  { kind: 'true-false', labelEl: 'Σωστό / Λάθος', labelEn: 'True / False', descEl: 'Γρήγορος έλεγχος', descEn: 'Quick check', icon: CheckSquare },
  { kind: 'cloze-drag', labelEl: 'Συμπλήρωση Κενού', labelEn: 'Fill in the Blanks', descEl: 'Drag & Drop λέξεων', descEn: 'Drag & Drop words', icon: Type },
  { kind: 'student-upload', labelEl: 'Απάντηση / Υποβολή', labelEn: 'Student Response', descEl: 'Κείμενο, φωνή ή φωτό', descEn: 'Text, voice or photo', icon: Upload },
];

function createBlockByKind(
  kind: WorksheetBlockKind,
  locale: 'el' | 'en',
  layerId: string,
  zOrder: number
): WorksheetBlockObject {
  switch (kind) {
    case 'section-header':
      return createDefaultSectionHeaderBlock(locale, 40, 40, layerId, zOrder);
    case 'rich-media':
      return createDefaultRichMediaBlock(locale, 40, 40, layerId, zOrder);
    case 'sketch-pad':
      return createDefaultSketchPadBlock(locale, 40, 40, layerId, zOrder);
    case 'youtube-video':
      return createDefaultYouTubeBlock(locale, 40, 40, layerId, zOrder);
    case 'hypothesis-puzzle':
      return createDefaultHypothesisPuzzleBlock(locale, 40, 40, layerId, zOrder);
    case 'variable-control':
      return createDefaultVariableControlBlock(locale, 40, 40, layerId, zOrder);
    case 'data-table':
      return createDefaultDataTableBlock(locale, 40, 40, layerId, zOrder);
    case 'graph':
      return createDefaultGraphBlock(locale, 40, 40, undefined, layerId, zOrder);
    case 'multiple-choice':
      return createDefaultMultipleChoiceBlock(locale, 40, 40, layerId, zOrder);
    case 'true-false':
      return createDefaultTrueFalseBlock(locale, 40, 40, layerId, zOrder);
    case 'student-upload':
      return createDefaultStudentUploadBlock(locale, 40, 40, layerId, zOrder);
    case 'cloze-drag':
    default:
      return createDefaultClozeBlock(locale, 40, 40, layerId, zOrder);
  }
}

export const WorksheetFlowPageView: React.FC<WorksheetFlowPageViewProps> = ({
  notebook,
  locale,
  isStudentMode,
  zoom = 1,
  onUpdateNotebook,
  onShowToast,
}) => {
  const flowZoom = Math.min(2.0, Math.max(0.5, Number.isFinite(zoom) ? zoom : 1));
  const isScaled = Math.abs(flowZoom - 1) > 0.005;
  const isEl = locale === 'el';
  const zoomRef = useRef<number>(flowZoom);
  zoomRef.current = flowZoom;
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(960);
  const [cardHeight, setCardHeight] = useState<number>(0);

  useEffect(() => {
    const scEl = scrollContainerRef.current;
    const cdEl = cardRef.current;
    if (!scEl && !cdEl) return;
    const measure = () => {
      if (scEl) {
        const padX = window.innerWidth >= 640 ? 48 : 24;
        setContainerWidth(Math.max(300, Math.min(960, scEl.clientWidth - padX)));
      }
      if (cdEl) {
        setCardHeight(cdEl.offsetHeight);
      }
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    if (scEl) ro.observe(scEl);
    if (cdEl) ro.observe(cdEl);
    return () => ro.disconnect();
  }, []);

  const [picker, setPicker] = useState<FlowPickerState | null>(null);
  const [studentTablesMap, setStudentTablesMap] = useState<StudentTablesLiveMap>({});

  const FLOW_BG_SWATCHES = [
    { hex: '#ffffff', labelEl: 'Λευκό', labelEn: 'White' },
    { hex: '#fdfbf7', labelEl: 'Μπεζ', labelEn: 'Warm Beige' },
    { hex: '#f1f4f8', labelEl: 'Γκρι', labelEn: 'Soft Grey' },
  ];
  const currentFlowBg = notebook.pages[0]?.paperColor || '#fdfbf7';

  const handleSelectFlowBg = (hex: string) => {
    onUpdateNotebook(
      (nb) => ({
        ...nb,
        pages: nb.pages.map((p, idx) => (idx === 0 ? { ...p, paperColor: hex } : p)),
      }),
      true
    );
  };

  const allBlocks = useMemo(
    () => collectAllNotebookWorksheetBlocks(notebook),
    [notebook]
  );

  const blockById = useMemo(() => {
    const m = new Map<string, WorksheetBlockObject>();
    for (const b of allBlocks) m.set(b.id, b);
    return m;
  }, [allBlocks]);

  const rows = useMemo(
    () => reconcileFlowRows(notebook.worksheetFlowRows, notebook),
    [notebook]
  );

  // Automatic sequential numbering for interactive blocks across the continuous flow
  const numberByBlockId = useMemo(() => {
    const map: Record<string, number> = {};
    let n = 0;
    for (const row of rows) {
      for (const bid of row.blockIds) {
        if (!bid) continue;
        const blk = blockById.get(bid);
        if (!blk) continue;
        if (
          blk.kind === 'section-header' ||
          blk.kind === 'rich-media' ||
          blk.kind === 'youtube-video'
        ) {
          continue;
        }
        map[bid] = ++n;
      }
    }
    return map;
  }, [blockById, rows]);

  const handleChangeStudentTableValues = (
    tableId: string,
    next: StudentTableLiveValues
  ) => {
    setStudentTablesMap((prev) => ({ ...prev, [tableId]: next }));
  };

  const handleUpdateBlock = (next: WorksheetBlockObject, recordUndo: boolean) => {
    onUpdateNotebook(
      (nb) => ({
        ...nb,
        pages: nb.pages.map((p) => {
          const exists = (p.worksheetBlocks || []).some((b) => b.id === next.id);
          if (!exists) return p;
          return {
            ...p,
            worksheetBlocks: (p.worksheetBlocks || []).map((b) =>
              b.id === next.id ? next : b
            ),
          };
        }),
      }),
      recordUndo
    );
  };

  const handleDeleteBlock = (blockId: string) => {
    onUpdateNotebook((nb) => {
      const nextPages = nb.pages.map((p) => ({
        ...p,
        worksheetBlocks: (p.worksheetBlocks || []).filter((b) => b.id !== blockId),
      }));
      const curRows = reconcileFlowRows(nb.worksheetFlowRows, nb);
      const nextRows = curRows
        .map((r) => ({
          ...r,
          blockIds: r.blockIds.map((id) => (id === blockId ? null : id)),
        }))
        .filter((r) => r.blockIds.some((id) => id !== null));
      return {
        ...nb,
        pages: nextPages,
        worksheetFlowRows: nextRows,
      };
    }, true);
    onShowToast?.(
      isEl
        ? '🗑️ Το αντικείμενο αφαιρέθηκε (1-κλικ Undo).'
        : '🗑️ Block removed (1-click Undo).'
    );
  };

  const handleInsertBlock = (kind: WorksheetBlockKind) => {
    if (!picker) return;
    const firstPage = notebook.pages[0];
    const layerId = firstPage?.layers?.[0]?.id || 'layer-1';
    const zOrder = 130 + allBlocks.length;
    const newBlock = createBlockByKind(kind, locale, layerId, zOrder);

    onUpdateNotebook((nb) => {
      const curRows = reconcileFlowRows(nb.worksheetFlowRows, nb);
      const nextRows = [...curRows];

      if (picker.mode === 'insert-row') {
        const slotCount = picker.chosenLayout === '1' ? 1 : 2;
        const newRow: WorksheetFlowRow = {
          id: `frow-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
          layout: picker.chosenLayout,
          blockIds: slotCount === 1 ? [newBlock.id] : [newBlock.id, null],
        };
        const insertAt = Math.max(0, Math.min(nextRows.length, (picker.afterIndex ?? -1) + 1));
        nextRows.splice(insertAt, 0, newRow);
      } else if (picker.mode === 'fill-slot' && picker.rowId !== undefined && picker.slotIdx !== undefined) {
        const rIdx = nextRows.findIndex((r) => r.id === picker.rowId);
        if (rIdx >= 0) {
          const copyIds = [...nextRows[rIdx].blockIds];
          copyIds[picker.slotIdx] = newBlock.id;
          nextRows[rIdx] = { ...nextRows[rIdx], blockIds: copyIds };
        }
      }

      const nextPages = nb.pages.map((p, idx) =>
        idx === 0
          ? { ...p, worksheetBlocks: [...(p.worksheetBlocks || []), newBlock] }
          : p
      );

      return {
        ...nb,
        pages: nextPages,
        worksheetFlowRows: nextRows,
      };
    }, true);

    setPicker(null);
    onShowToast?.(
      isEl ? '✓ Προστέθηκε νέο block (1-κλικ Undo).' : '✓ Block added (1-click Undo).'
    );
  };

  const handleChangeRowLayout = (rowId: string, layout: WorksheetFlowRowLayout) => {
    onUpdateNotebook((nb) => {
      const curRows = reconcileFlowRows(nb.worksheetFlowRows, nb);
      const nextRows = curRows.map((r) => {
        if (r.id !== rowId) return r;
        const filled = r.blockIds.filter(Boolean) as string[];
        if (layout === '1') {
          return { ...r, layout, blockIds: [filled[0] ?? null] };
        }
        return { ...r, layout, blockIds: [filled[0] ?? null, filled[1] ?? null] };
      });
      // If switching 2-col -> 1-col dropped a 2nd block, put it in its own row right underneath!
      const oldRow = curRows.find((r) => r.id === rowId);
      if (oldRow && layout === '1') {
        const filled = oldRow.blockIds.filter(Boolean) as string[];
        if (filled.length > 1) {
          const idx = nextRows.findIndex((r) => r.id === rowId);
          nextRows.splice(idx + 1, 0, {
            id: `frow-${Date.now().toString(36)}-split`,
            layout: '1',
            blockIds: [filled[1]],
          });
        }
      }
      return { ...nb, worksheetFlowRows: nextRows };
    }, true);
  };

  const handleMoveRow = (rowIndex: number, dir: -1 | 1) => {
    const target = rowIndex + dir;
    if (target < 0 || target >= rows.length) return;
    onUpdateNotebook((nb) => {
      const curRows = [...reconcileFlowRows(nb.worksheetFlowRows, nb)];
      const [moved] = curRows.splice(rowIndex, 1);
      curRows.splice(target, 0, moved);
      return { ...nb, worksheetFlowRows: curRows };
    }, true);
  };

  const renderPickerPanel = (isRowMode: boolean) => {
    if (!picker) return null;
    return (
      <div className="my-2.5 rounded-xl p-4 bg-[#fdfbf7]/96 backdrop-blur-xl border border-[#d4ccbd] shadow-[0_18px_40px_-14px_rgba(27,42,74,0.22),inset_0_1px_0_rgba(255,255,255,0.95)]">
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-[12px] font-extrabold text-[#1b2a4a]">
            {isRowMode
              ? isEl
                ? '+ Προσθήκη Νέας Σειράς / Block εδώ'
                : '+ Insert New Row / Block here'
              : isEl
              ? '+ Προσθήκη Block στη διπλανή στήλη'
              : '+ Insert Block in this column'}
          </span>
          <button
            type="button"
            onClick={() => setPicker(null)}
            className="p-1 rounded-md text-[#64748b] hover:bg-[#ece7dc] hover:text-[#1b2a4a] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {isRowMode && (
          <div className="pb-3 mb-3 border-b border-[#e8e2d6]">
            <div className="text-[10px] font-bold tracking-wider text-[#64748b] mb-2">
              {isEl
                ? '1. ΕΠΙΛΕΞΕ ΔΙΑΤΑΞΗ ΣΤΗΛΩΝ (ΠΛΑΤΟΣ ΣΕΙΡΑΣ)'
                : '1. CHOOSE COLUMN LAYOUT'}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {FLOW_LAYOUT_OPTIONS.map((opt) => {
                const active = picker.chosenLayout === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPicker({ ...picker, chosenLayout: opt.id })}
                    className={`p-2 rounded-lg border text-left transition cursor-pointer ${
                      active
                        ? 'bg-[#1b2a4a] text-white border-[#1b2a4a] shadow-xs'
                        : 'bg-white text-[#1b2a4a] border-[#d6cfc0] hover:border-[#234978]'
                    }`}
                  >
                    <div className="flex gap-1 mb-1.5">
                      {opt.cols.map((c, ci) => (
                        <div
                          key={ci}
                          style={{ flex: c }}
                          className={`h-2.5 rounded-[3px] ${
                            active ? 'bg-white/90' : 'bg-[#cbd5e1]'
                          }`}
                        />
                      ))}
                    </div>
                    <div className="text-[10.5px] font-bold leading-tight">
                      {isEl ? opt.labelEl : opt.labelEn}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="text-[10px] font-bold tracking-wider text-[#64748b] mb-2">
          {isRowMode
            ? isEl
              ? '2. ΕΠΙΛΕΞΕ ΑΝΤΙΚΕΙΜΕΝΟ ΦΥΛΛΟΥ ΕΡΓΑΣΙΑΣ'
              : '2. CHOOSE WORKSHEET BLOCK'
            : isEl
            ? 'ΕΠΙΛΕΞΕ ΑΝΤΙΚΕΙΜΕΝΟ'
            : 'CHOOSE BLOCK'}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {PICKER_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.kind}
                type="button"
                onClick={() => handleInsertBlock(item.kind)}
                className="flex items-start gap-2.5 p-2.5 rounded-lg bg-white hover:bg-[#f7f5f0] border border-[#dfd8cb] hover:border-[#234978] text-left transition cursor-pointer"
              >
                <span className="w-7 h-7 rounded-md bg-[#eef3f8] text-[#1b2a4a] flex items-center justify-center shrink-0 mt-0.5">
                  <Icon className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-[11.5px] font-bold text-[#1b2a4a] leading-tight">
                    {isEl ? item.labelEl : item.labelEn}
                  </div>
                  <div className="text-[10px] text-[#64748b] leading-tight mt-0.5">
                    {isEl ? item.descEl : item.descEn}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderInsertDivider = (afterIndex: number) => {
    if (isStudentMode) return null;
    const isOpen =
      picker?.mode === 'insert-row' && picker.afterIndex === afterIndex;
    return (
      <div className="py-1.5">
        <div className="group relative flex items-center justify-center h-6">
          <div
            className={`w-full h-px transition ${
              isOpen ? 'bg-[#234978]' : 'bg-[#e5dfd3] group-hover:bg-[#94a3b8]'
            }`}
          />
          <button
            type="button"
            onClick={() =>
              setPicker(
                isOpen
                  ? null
                  : { mode: 'insert-row', afterIndex, chosenLayout: '1' }
              )
            }
            className={`absolute inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[10.5px] font-bold border transition cursor-pointer ${
              isOpen
                ? 'bg-[#1b2a4a] text-white border-[#1b2a4a] shadow-xs'
                : 'bg-[#fdfbf7] text-[#4a6278] border-[#d6cfc0] hover:bg-[#1b2a4a] hover:text-white hover:border-[#1b2a4a]'
            }`}
          >
            <Plus className="w-3 h-3" />
            <span>{isEl ? 'Προσθήκη Block εδώ' : 'Add Block here'}</span>
          </button>
        </div>
        {isOpen && renderPickerPanel(true)}
      </div>
    );
  };

  const scaledWrapperStyle: React.CSSProperties | undefined = isScaled
    ? {
        width: Math.round(containerWidth * flowZoom),
        height: cardHeight > 0 ? Math.ceil(cardHeight * flowZoom) : undefined,
        marginLeft: 'auto',
        marginRight: 'auto',
        position: 'relative',
      }
    : undefined;

  return (
    <div
      ref={scrollContainerRef}
      data-flow-page-scroll="true"
      onScroll={() => {
        // Keep the side WorksheetStudentNavOverlay active-step highlight synced while scrolling
        if (typeof window !== 'undefined') window.dispatchEvent(new Event('scroll'));
      }}
      style={{
        WebkitOverflowScrolling: 'touch',
        touchAction: flowZoom > 1.01 ? 'pan-x pan-y' : 'pan-y',
      }}
      className={`self-stretch w-full h-full flex-1 min-h-0 pb-28 pt-3 px-3 sm:px-6 overscroll-contain ${
        flowZoom > 1.01 ? 'overflow-auto' : 'overflow-y-auto overflow-x-hidden'
      }`}
    >
      <div style={scaledWrapperStyle} className={isScaled ? '' : 'w-full'}>
      <div
        ref={cardRef}
        style={{
          backgroundColor: currentFlowBg,
          ...(isScaled
            ? {
                width: containerWidth,
                transform: `scale(${flowZoom})`,
                transformOrigin: 'top left',
                willChange: 'transform',
              }
            : {}),
        }}
        className={`${
          isScaled ? '' : 'max-w-[960px] mx-auto'
        } rounded-2xl border border-[#dfd8cb] shadow-[0_12px_36px_-14px_rgba(27,42,74,0.12)] p-4 sm:p-7 space-y-2 transition-colors`}
      >
        {/* Continuous Page Title Header */}
        <div className="pb-3 mb-2 border-b border-[#e8e2d6] flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="inline-block px-2 py-0.5 rounded-[5px] bg-[#e0eaf6] text-[#1b2a4a] text-[10px] font-bold tracking-wider">
              {isEl ? 'ΕΝΙΑΙΑ ΣΕΛΙΔΑ ΣΕΝΑΡΙΟΥ' : 'CONTINUOUS FLOW SCENARIO'}
            </span>
            <h1 className="text-lg sm:text-xl font-extrabold text-[#1b2a4a] mt-1">
              {notebook.title || (isEl ? 'Διδακτικό Σενάριο' : 'Scenario')}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!isStudentMode && (
              <div className="inline-flex items-center gap-1 px-1.5 py-1 rounded-lg bg-[#f7f5f0]/90 border border-[#dfd8cb]">
                <span className="text-[10px] font-bold text-[#5c768d] px-1">
                  {isEl ? 'ΦΟΝΤΟ:' : 'BG:'}
                </span>
                {FLOW_BG_SWATCHES.map((sw) => {
                  const active = currentFlowBg.toLowerCase() === sw.hex;
                  return (
                    <button
                      key={sw.hex}
                      type="button"
                      onClick={() => handleSelectFlowBg(sw.hex)}
                      title={isEl ? sw.labelEl : sw.labelEn}
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[5px] text-[10.5px] font-bold border transition cursor-pointer ${
                        active
                          ? 'bg-[#1b2a4a] text-white border-[#1b2a4a] shadow-xs'
                          : 'bg-white text-[#475569] border-[#d6cfc0] hover:border-[#234978]'
                      }`}
                    >
                      <span
                        style={{ backgroundColor: sw.hex }}
                        className="w-3 h-3 rounded-[3px] border border-[#cbd5e1] shrink-0"
                      />
                      <span>{isEl ? sw.labelEl : sw.labelEn}</span>
                    </button>
                  );
                })}
              </div>
            )}
            <span className="px-2.5 py-1 rounded-md bg-[#f1ede4] border border-[#dfd8cb] text-[11px] font-bold text-[#1b2a4a]">
              {Object.keys(numberByBlockId).length}{' '}
              {isEl ? 'δραστηριότητες' : 'activities'}
            </span>
          </div>
        </div>

        {/* Empty State */}
        {rows.length === 0 && (
          <div className="py-10 text-center space-y-3">
            <p className="text-sm font-semibold text-[#5c768d]">
              {isEl
                ? 'Η ενιαία σελίδα είναι κενή. Πάτησε «Προσθήκη Block» για να ξεκινήσεις!'
                : 'This flow page is empty. Click "Add Block" to start!'}
            </p>
          </div>
        )}

        {/* Top insert divider */}
        {renderInsertDivider(-1)}

        {/* Flow Rows */}
        {rows.map((row, rIdx) => {
          const spans = getFlowRowColSpans(row.layout);
          return (
            <React.Fragment key={row.id}>
              <div
                className={
                  isStudentMode
                    ? 'py-1'
                    : 'rounded-xl p-2 bg-[#f7f4ec]/55 border border-[#ebe5d8] space-y-2'
                }
              >
                {/* Teacher Row Controls: 1/1, 1/2|1/2, 1/3|2/3, 2/3|1/3 + Move Up/Down */}
                {!isStudentMode && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="text-[10px] font-bold text-[#64748b] mr-1">
                        {isEl ? `ΣΕΙΡΑ ${rIdx + 1}:` : `ROW ${rIdx + 1}:`}
                      </span>
                      {FLOW_LAYOUT_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleChangeRowLayout(row.id, opt.id)}
                          className={`px-1.5 py-0.5 rounded-[5px] text-[10px] font-bold border transition cursor-pointer ${
                            row.layout === opt.id
                              ? 'bg-[#234978] text-white border-[#234978]'
                              : 'bg-white text-[#64748b] border-[#dfd8cb] hover:text-[#1b2a4a]'
                          }`}
                        >
                          {opt.short}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={rIdx === 0}
                        onClick={() => handleMoveRow(rIdx, -1)}
                        title={isEl ? 'Μετακίνηση πάνω' : 'Move row up'}
                        className="p-1 rounded-[5px] bg-white border border-[#dfd8cb] text-[#1b2a4a] disabled:opacity-35 hover:bg-[#f7f5f0] cursor-pointer"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={rIdx === rows.length - 1}
                        onClick={() => handleMoveRow(rIdx, 1)}
                        title={isEl ? 'Μετακίνηση κάτω' : 'Move row down'}
                        className="p-1 rounded-[5px] bg-white border border-[#dfd8cb] text-[#1b2a4a] disabled:opacity-35 hover:bg-[#f7f5f0] cursor-pointer"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Responsive 12-col CSS Grid */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                  {spans.map((span, sIdx) => {
                    const colCls =
                      span === 12
                        ? 'md:col-span-12'
                        : span === 8
                        ? 'md:col-span-8'
                        : span === 6
                        ? 'md:col-span-6'
                        : 'md:col-span-4';

                    const bid = row.blockIds[sIdx] ?? null;
                    const blk = bid ? blockById.get(bid) : undefined;

                    if (!blk) {
                      if (isStudentMode) {
                        return <div key={`empty-${row.id}-${sIdx}`} className={colCls} />;
                      }
                      const slotOpen =
                        picker?.mode === 'fill-slot' &&
                        picker.rowId === row.id &&
                        picker.slotIdx === sIdx;
                      return (
                        <div key={`slot-${row.id}-${sIdx}`} className={colCls}>
                          <button
                            type="button"
                            onClick={() =>
                              setPicker(
                                slotOpen
                                  ? null
                                  : {
                                      mode: 'fill-slot',
                                      rowId: row.id,
                                      slotIdx: sIdx,
                                      chosenLayout: row.layout,
                                    }
                              )
                            }
                            className={`w-full min-h-[110px] rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-1 p-4 text-center transition cursor-pointer ${
                              slotOpen
                                ? 'border-[#234978] bg-[#eef3f8]/65'
                                : 'border-[#d6cfc0] bg-[#faf7f0]/75 hover:border-[#234978] hover:bg-white'
                            }`}
                          >
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-[#dfd8cb] text-[11.5px] font-bold text-[#1b2a4a]">
                              <Plus className="w-3.5 h-3.5" />
                              {isEl ? 'Βάλε αντικείμενο δίπλα' : 'Add block here'}
                            </span>
                            <span className="text-[10px] text-[#64748b]">
                              {span === 6 ? '1/2' : span === 4 ? '1/3' : '2/3'}{' '}
                              {isEl ? 'πλάτους' : 'width'}
                            </span>
                          </button>
                          {slotOpen && renderPickerPanel(false)}
                        </div>
                      );
                    }

                    return (
                      <div key={blk.id} className={colCls}>
                        <WorksheetBlockCard
                          block={blk}
                          autoNumber={numberByBlockId[blk.id]}
                          allPageBlocks={allBlocks}
                          studentTablesMap={studentTablesMap}
                          onChangeStudentTableValues={handleChangeStudentTableValues}
                          pW={920}
                          pH={1200}
                          pageIdx={0}
                          totalPages={1}
                          locale={locale}
                          isStudentMode={isStudentMode}
                          zoomRef={zoomRef}
                          onUpdateBlock={handleUpdateBlock}
                          onDeleteBlock={handleDeleteBlock}
                          isFlowMode={true}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              {renderInsertDivider(rIdx)}
            </React.Fragment>
          );
        })}
      </div>
      </div>
    </div>
  );
};

export default WorksheetFlowPageView;
