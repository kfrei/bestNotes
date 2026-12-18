import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronUp, Globe, Link2, Lock, Maximize2, Minimize2, Pencil, Play, Plus, Trash2, Unlock, Video, X } from 'lucide-react';
import {
  extractYouTubeVideoId,
  resolveSmartEmbedUrl,
  type DataTableWorksheetBlock,
  type GraphWorksheetBlock,
  type WorksheetBlockObject,
  type YouTubeVideoWorksheetBlock,
} from '../types';
import { resolveWorksheetFontStyle } from './WorksheetTypographyPopover';

export interface StudentTableLiveValues {
  /** Key: `${rowId}:${colIdx}` -> user typed string */
  cellValues: Record<string, string>;
  /** Extra rows added by student via "+ Νέα τιμή" */
  extraRows: Array<{ id: string; cells: string[] }>;
}

/** Shared live map (per table block id) so linked Graph blocks plot student table entries in real time */
export type StudentTablesLiveMap = Record<string, StudentTableLiveValues>;

export interface DataTableBlockViewProps {
  block: DataTableWorksheetBlock;
  locale: 'el' | 'en';
  isStudentMode: boolean;
  checked: boolean;
  liveValues: StudentTableLiveValues;
  onChangeLiveValues: (next: StudentTableLiveValues) => void;
  onUpdateBlock: (next: DataTableWorksheetBlock, recordUndo: boolean) => void;
  onClearChecked: () => void;
}

export const DataTableBlockView: React.FC<DataTableBlockViewProps> = ({
  block,
  locale,
  isStudentMode,
  checked,
  liveValues,
  onChangeLiveValues,
  onUpdateBlock,
  onClearChecked,
}) => {
  const isEl = locale === 'el';
  const tol = Math.max(0.01, (block.tolerancePct || 5) / 100);

  const checkCellOk = (expectedStr: string, userStr: string): boolean => {
    const exp = expectedStr.trim();
    const usr = (userStr || '').trim();
    if (!usr) return false;
    const expNum = Number(exp.replace(',', '.'));
    const usrNum = Number(usr.replace(',', '.'));
    if (!Number.isNaN(expNum) && !Number.isNaN(usrNum)) {
      const allowed = Math.max(0.25, Math.abs(expNum) * tol);
      return Math.abs(usrNum - expNum) <= allowed;
    }
    return exp.toLowerCase() === usr.toLowerCase();
  };

  const titleStyle: React.CSSProperties = {
    ...resolveWorksheetFontStyle(block.fontFamily, block.isBold !== false),
    color: block.titleColor || '#1b2a4a',
  };

  return (
    <div className="space-y-2" style={resolveWorksheetFontStyle(block.fontFamily, false)}>
      {/* Teacher Edit Controls OR Student Header */}
      {!isStudentMode ? (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <div className="group/ed relative flex-1 min-w-[110px]">
            <input
              type="text"
              value={block.title}
              onChange={(e) => onUpdateBlock({ ...block, title: e.target.value }, false)}
              placeholder={isEl ? 'Τίτλος' : 'Title'}
              style={titleStyle}
              className="w-full pl-2 pr-5 py-0.5 rounded-md bg-[#fdfbf7]/85 border border-[#cfc8ba] text-xs placeholder:text-[#5c768d]/75 focus:outline-none focus:border-[#234978] hover:border-[#4a6278]/70 transition-colors"
            />
            <Pencil className="w-2.5 h-2.5 text-[#5c768d] absolute right-1.5 top-1/2 -translate-y-1/2 opacity-0 group-hover/ed:opacity-80 group-focus-within/ed:opacity-80 transition-opacity pointer-events-none" />
          </div>
          <button
            type="button"
            onClick={() => {
              const colIdx = block.columns.length + 1;
              onUpdateBlock(
                {
                  ...block,
                  columns: [...block.columns, isEl ? `Στήλη ${colIdx}` : `Col ${colIdx}`],
                  rows: block.rows.map((r) => ({
                    ...r,
                    cells: [...r.cells, { value: '', locked: false }],
                  })),
                },
                true
              );
            }}
            className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-[#fdfbf7]/85 border border-[#b9c4ce] text-[#4a6278] font-bold hover:bg-white cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>{isEl ? 'Στήλη' : 'Col'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onUpdateBlock(
                {
                  ...block,
                  rows: [
                    ...block.rows,
                    {
                      id: `r-${Date.now().toString(36)}`,
                      cells: block.columns.map((_, ci) => ({ value: '', locked: ci === 0 })),
                    },
                  ],
                },
                true
              );
            }}
            className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-[#fdfbf7]/85 border border-[#b9c4ce] text-[#1b2a4a] font-bold hover:bg-white cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>{isEl ? 'Γραμμή' : 'Row'}</span>
          </button>
        </div>
      ) : block.allowStudentAddRow ? (
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              onChangeLiveValues({
                ...liveValues,
                extraRows: [
                  ...liveValues.extraRows,
                  { id: `ex-${Date.now().toString(36)}`, cells: block.columns.map(() => '') },
                ],
              });
            }}
            className="flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-[#fdfbf7]/85 border border-[#b9c4ce] text-[11px] font-bold text-[#4a6278] hover:bg-white cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>{isEl ? 'Νέα τιμή' : 'New value'}</span>
          </button>
        </div>
      ) : null}

      {/* Transparent Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr>
              {block.columns.map((colName, cIdx) => (
                <th
                  key={`col-${cIdx}`}
                  className="py-1 px-1.5 border border-[#a9bac9] bg-[#dfe7ef]/90 font-bold text-[#1b2a4a]"
                >
                  {isStudentMode ? (
                    <span>{colName}</span>
                  ) : (
                    <div className="group/ed relative flex items-center justify-center gap-1 [&:has([data-del-col]:hover)_input]:text-[#7f1d2d]">
                      <input
                        type="text"
                        value={colName}
                        onChange={(e) =>
                          onUpdateBlock(
                            {
                              ...block,
                              columns: block.columns.map((c, idx) => (idx === cIdx ? e.target.value : c)),
                            },
                            false
                          )
                        }
                        className="w-full min-w-[54px] text-center bg-transparent font-bold text-xs focus:outline-none hover:bg-white/40 rounded px-3 transition-colors"
                      />
                      <Pencil className="w-2.5 h-2.5 text-[#5c768d] absolute right-0.5 top-1/2 -translate-y-1/2 opacity-0 group-hover/ed:opacity-80 group-focus-within/ed:opacity-80 transition-opacity pointer-events-none" />
                      {block.columns.length > 2 && (
                        <button
                          type="button"
                          data-del-col="true"
                          onClick={() =>
                            onUpdateBlock(
                              {
                                ...block,
                                columns: block.columns.filter((_, idx) => idx !== cIdx),
                                rows: block.rows.map((r) => ({
                                  ...r,
                                  cells: r.cells.filter((_, idx) => idx !== cIdx),
                                })),
                              },
                              true
                            )
                          }
                          className="text-[#5c768d] hover:text-[#7f1d2d] cursor-pointer shrink-0"
                          title={isEl ? 'Διαγραφή στήλης' : 'Delete column'}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  )}
                </th>
              ))}
              {!isStudentMode && (
                <th className="w-6 py-1 px-1 border border-[#a9bac9] bg-[#dfe7ef]/90 text-[#5c768d]" />
              )}
            </tr>
          </thead>
          <tbody>
            {block.rows.map((r) => (
              <tr
                key={r.id}
                className="transition-colors [&:has([data-del-row]:hover)_input]:text-[#7f1d2d] [&:has([data-del-row]:hover)_input]:border-[#7f1d2d]/45 [&:has([data-del-row]:hover)_td]:bg-[#7f1d2d]/[0.06]"
              >
                {block.columns.map((_, cIdx) => {
                  const cell = r.cells[cIdx] || { value: '', locked: false };
                  const cellKey = `${r.id}:${cIdx}`;
                  const usrVal = liveValues.cellValues[cellKey] ?? '';
                  const isOk = isStudentMode && checked && !cell.locked && checkCellOk(cell.value, usrVal);
                  const isBad =
                    isStudentMode && checked && !cell.locked && !checkCellOk(cell.value, usrVal);

                  return (
                    <td
                      key={cellKey}
                      className="py-1 px-1 text-center border border-[#cfc8ba] bg-[#fdfbf7]/60"
                    >
                      {!isStudentMode ? (
                        <div className="flex items-center justify-center gap-0.5">
                          <div className="group/ed relative flex-1 min-w-[44px]">
                            <input
                              type="text"
                              value={cell.value}
                              placeholder="—"
                              onChange={(e) =>
                                onUpdateBlock(
                                  {
                                    ...block,
                                    rows: block.rows.map((row) =>
                                      row.id === r.id
                                        ? {
                                            ...row,
                                            cells: block.columns.map((__, i) =>
                                              i === cIdx
                                                ? { ...(row.cells[i] || { value: '', locked: false }), value: e.target.value }
                                                : row.cells[i] || { value: '', locked: false }
                                            ),
                                          }
                                        : row
                                    ),
                                  },
                                  false
                                )
                              }
                              className="w-full text-center bg-white/80 rounded border border-[#cfc8ba] pl-1 pr-3.5 py-0.5 text-xs font-semibold text-[#1b2a4a] hover:border-[#4a6278]/70 focus:outline-none focus:border-[#234978] transition-colors"
                            />
                            <Pencil className="w-2.5 h-2.5 text-[#5c768d] absolute right-1 top-1/2 -translate-y-1/2 opacity-0 group-hover/ed:opacity-75 group-focus-within/ed:opacity-75 transition-opacity pointer-events-none" />
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateBlock(
                                {
                                  ...block,
                                  rows: block.rows.map((row) =>
                                    row.id === r.id
                                      ? {
                                          ...row,
                                          cells: block.columns.map((__, i) =>
                                            i === cIdx
                                              ? { ...(row.cells[i] || { value: '', locked: false }), locked: !cell.locked }
                                              : row.cells[i] || { value: '', locked: false }
                                          ),
                                        }
                                      : row
                                  ),
                                },
                                true
                              )
                            }
                            className={`p-0.5 rounded cursor-pointer shrink-0 ${
                              cell.locked ? 'text-[#4a6278]' : 'text-[#5c768d]/45 hover:text-[#4a6278]'
                            }`}
                            title={
                              cell.locked
                                ? isEl ? 'Κλειδωμένη (δεδομένη) τιμή' : 'Locked given value'
                                : isEl ? 'Κενό προς συμπλήρωση από μαθητή' : 'Blank for student'
                            }
                          >
                            {cell.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                          </button>
                        </div>
                      ) : cell.locked ? (
                        <span className="font-semibold text-[#1b2a4a]">{cell.value}</span>
                      ) : (
                        <input
                          type="text"
                          inputMode="decimal"
                          placeholder="?"
                          value={usrVal}
                          onChange={(e) => {
                            onChangeLiveValues({
                              ...liveValues,
                              cellValues: { ...liveValues.cellValues, [cellKey]: e.target.value },
                            });
                            onClearChecked();
                          }}
                          className={`w-full min-w-[48px] text-center py-0.5 px-1 rounded-md border text-xs font-bold focus:outline-none ${
                            isOk
                              ? 'bg-[#e8f5ee] border-[#236b47] text-[#236b47]'
                              : isBad
                              ? 'bg-[#f8ecee] border-[#7f1d2d] text-[#7f1d2d]'
                              : 'bg-white/85 border-[#4a6278]/45 text-[#1b2a4a]'
                          }`}
                        />
                      )}
                    </td>
                  );
                })}
                {!isStudentMode && (
                  <td className="py-1 px-0.5 text-center border border-[#cfc8ba] bg-[#fdfbf7]/55">
                    {block.rows.length > 1 && (
                      <button
                        type="button"
                        data-del-row="true"
                        onClick={() =>
                          onUpdateBlock(
                            { ...block, rows: block.rows.filter((row) => row.id !== r.id) },
                            true
                          )
                        }
                        className="text-[#5c768d] hover:text-[#7f1d2d] cursor-pointer"
                        title={isEl ? 'Διαγραφή γραμμής' : 'Delete row'}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}

            {isStudentMode &&
              liveValues.extraRows.map((er) => (
                <tr key={er.id}>
                  {block.columns.map((_, cIdx) => (
                    <td key={`${er.id}:${cIdx}`} className="py-1 px-1 text-center border border-[#cfc8ba] bg-[#fdfbf7]/60">
                      <input
                        type="text"
                        inputMode="decimal"
                        placeholder="—"
                        value={er.cells[cIdx] ?? ''}
                        onChange={(e) => {
                          onChangeLiveValues({
                            ...liveValues,
                            extraRows: liveValues.extraRows.map((row) =>
                              row.id === er.id
                                ? {
                                    ...row,
                                    cells: block.columns.map((__, i) =>
                                      i === cIdx ? e.target.value : row.cells[i] ?? ''
                                    ),
                                  }
                                : row
                            ),
                          });
                        }}
                        className="w-full min-w-[44px] text-center bg-white/85 rounded border border-[#b9c4ce] px-1 py-0.5 text-xs font-semibold text-[#1b2a4a]"
                      />
                    </td>
                  ))}
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/** Flush-right rounded number input with custom ▲/▼ stepper hugging top/bottom/right borders */
const CompactNumberPill: React.FC<{
  label: string;
  value: number | '';
  placeholder?: string;
  title: string;
  stepDelta: number;
  min?: number;
  allowEmpty?: boolean;
  onChange: (next: number | undefined) => void;
}> = ({ label, value, placeholder, title, stepDelta, min = 0, allowEmpty = false, onChange }) => {
  const bump = (dir: 1 | -1) => {
    const cur = typeof value === 'number' && Number.isFinite(value) ? value : 0;
    const next = Math.round((cur + dir * stepDelta) * 1000) / 1000;
    if (allowEmpty && next <= 0) {
      onChange(undefined);
    } else {
      onChange(Math.max(min, next));
    }
  };
  return (
    <label
      className="flex items-stretch overflow-hidden rounded bg-[#fdfbf7]/85 border border-[#cfc8ba] hover:border-[#4a6278]/70 focus-within:border-[#234978] transition-colors h-[22px]"
      title={title}
    >
      <span className="flex items-center pl-1.5 pr-1 font-bold text-[#5c768d] select-none shrink-0">
        {label}
      </span>
      <input
        type="number"
        step="any"
        min={min}
        placeholder={placeholder}
        value={value}
        onChange={(e) => {
          const raw = e.target.value.trim();
          if (raw === '' && allowEmpty) {
            onChange(undefined);
            return;
          }
          const n = Number(raw);
          if (Number.isFinite(n) && n > 0) onChange(n);
          else if (!allowEmpty) onChange(min || 1);
        }}
        className="w-full min-w-0 bg-transparent font-bold text-[#1b2a4a] placeholder:font-medium placeholder:text-[#5c768d]/60 focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
      />
      <span className="flex flex-col self-stretch border-l border-[#cfc8ba]/80 bg-[#4a6278]/[0.06] shrink-0 w-[15px]">
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.preventDefault();
            bump(1);
          }}
          className="flex-1 flex items-center justify-center text-[#4a6278] hover:bg-[#4a6278]/18 hover:text-[#1b2a4a] transition-colors cursor-pointer border-b border-[#cfc8ba]/60"
        >
          <ChevronUp className="w-2.5 h-2.5 stroke-[2.5]" />
        </button>
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.preventDefault();
            bump(-1);
          }}
          className="flex-1 flex items-center justify-center text-[#4a6278] hover:bg-[#4a6278]/18 hover:text-[#1b2a4a] transition-colors cursor-pointer"
        >
          <ChevronDown className="w-2.5 h-2.5 stroke-[2.5]" />
        </button>
      </span>
    </label>
  );
};

/** Compute clean human-friendly axis ticks (1, 2, 2.5, 5 × 10ⁿ) or honor optional custom step */
function computeNiceAxisTicks(
  maxVal: number,
  customStep?: number
): { step: number; ticks: number[] } {
  const safeMax = Number.isFinite(maxVal) && maxVal > 0 ? maxVal : 4;
  let step: number;

  if (customStep !== undefined && Number.isFinite(customStep) && customStep > 0) {
    // Cap to at most 12 ticks so the axis never gets overcrowded
    step = Math.max(customStep, safeMax / 12);
  } else {
    const raw = safeMax / 5;
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const norm = raw / mag;
    let nice = 1;
    if (norm <= 1) nice = 1;
    else if (norm <= 2) nice = 2;
    else if (norm <= 2.5) nice = 2.5;
    else if (norm <= 5) nice = 5;
    else nice = 10;
    step = nice * mag;
  }

  const ticks: number[] = [];
  const eps = step * 1e-6;
  for (let v = step; v <= safeMax + eps && ticks.length < 14; v += step) {
    const clean = Math.round(v * 10000) / 10000;
    ticks.push(clean);
  }
  return { step, ticks };
}

export interface GraphBlockViewProps {
  block: GraphWorksheetBlock;
  allPageBlocks: WorksheetBlockObject[];
  studentTablesMap: StudentTablesLiveMap;
  locale: 'el' | 'en';
  isStudentMode: boolean;
  checked: boolean;
  draggedPts: Record<string, { px: number; py: number }>;
  onChangeDraggedPts: (next: Record<string, { px: number; py: number }>) => void;
  onUpdateBlock: (next: GraphWorksheetBlock, recordUndo: boolean) => void;
  onClearChecked: () => void;
}

function computeTableColumnNiceMax(
  tbl: DataTableWorksheetBlock | undefined,
  colIdx: number,
  fallback: number
): number {
  if (!tbl || !tbl.rows || tbl.rows.length === 0) return fallback;
  let maxVal = 0;
  for (const r of tbl.rows) {
    const raw = (r.cells?.[colIdx]?.value || '').trim().replace(',', '.');
    const n = Number(raw);
    if (Number.isFinite(n) && n > maxVal) maxVal = n;
  }
  if (maxVal <= 0) return fallback;
  if (maxVal <= 5) return Math.ceil(maxVal * 2) / 2 + 0.5;
  if (maxVal <= 20) return Math.ceil(maxVal / 5) * 5;
  return Math.ceil(maxVal / 10) * 10;
}

export const GraphBlockView: React.FC<GraphBlockViewProps> = ({
  block,
  allPageBlocks,
  studentTablesMap,
  locale,
  isStudentMode,
  checked,
  draggedPts,
  onChangeDraggedPts,
  onUpdateBlock,
  onClearChecked,
}) => {
  const isEl = locale === 'el';
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const pageTables = allPageBlocks.filter(
    (b): b is DataTableWorksheetBlock => b.kind === 'data-table'
  );
  const linkedTable = block.linkedTableId
    ? pageTables.find((t) => t.id === block.linkedTableId)
    : undefined;

  const xCol = Math.min(Math.max(0, block.xColIdx ?? 0), Math.max(0, (linkedTable?.columns.length || 2) - 1));
  const yCol = Math.min(Math.max(0, block.yColIdx ?? 1), Math.max(0, (linkedTable?.columns.length || 2) - 1));

  // Axes automatically follow linked table column titles unless standalone
  const effectiveXLabel = linkedTable ? linkedTable.columns[xCol] || block.xLabel : block.xLabel;
  const effectiveYLabel = linkedTable ? linkedTable.columns[yCol] || block.yLabel : block.yLabel;

  const ox = 36, oy = 144, gw = 210, gh = 118;
  const xMax = Math.max(0.1, block.xMax || 4);
  const yMax = Math.max(0.1, block.yMax || 40);
  const { step: xTickStep, ticks: xTicks } = computeNiceAxisTicks(xMax, block.xStep);
  const { step: yTickStep, ticks: yTicks } = computeNiceAxisTicks(yMax, block.yStep);
  const sx = (x: number) => ox + (Math.max(0, Math.min(xMax * 1.05, x)) / (xMax * 1.05)) * gw;
  const sy = (y: number) => oy - (Math.max(0, Math.min(yMax * 1.05, y)) / (yMax * 1.05)) * gh;
  const snapX = Math.max(1e-4, xTickStep / 2);
  const snapY = Math.max(1e-4, yTickStep / 2);
  const invX = (px: number) =>
    Math.round(
      Math.max(0, Math.min(xMax, Math.round((((px - ox) / gw) * (xMax * 1.05)) / snapX) * snapX)) *
        10000
    ) / 10000;
  const invY = (py: number) =>
    Math.round(
      Math.max(0, Math.min(yMax, Math.round((((oy - py) / gh) * (yMax * 1.05)) / snapY) * snapY)) *
        10000
    ) / 10000;

  const tol = Math.max(0.01, (block.tolerancePct || 5) / 100);

  // Build points from linkedTable OR standalonePoints
  const plotPoints: Array<{
    id: string;
    px: number;
    py: number;
    fixed: boolean;
    isOk?: boolean;
    isBad?: boolean;
  }> = [];

  if (linkedTable) {
    const liveTbl = studentTablesMap[linkedTable.id] || { cellValues: {}, extraRows: [] };
    const allRowsLocked =
      linkedTable.rows.length > 0 &&
      linkedTable.rows.every(
        (row) => (row.cells[xCol]?.locked ?? true) && (row.cells[yCol]?.locked ?? false)
      );
    linkedTable.rows.forEach((r) => {
      const cX = r.cells[xCol] || { value: '', locked: true };
      const cY = r.cells[yCol] || { value: '', locked: false };
      const rawExpX = (cX.value || '').trim();
      const rawExpY = (cY.value || '').trim();
      const expX = rawExpX !== '' ? Number(rawExpX.replace(',', '.')) : NaN;
      const expY = rawExpY !== '' ? Number(rawExpY.replace(',', '.')) : NaN;
      const hasExpected = Number.isFinite(expX) && Number.isFinite(expY);

      if (!isStudentMode) {
        if (!hasExpected) return;
        plotPoints.push({ id: r.id, px: expX, py: expY, fixed: true });
      } else if (block.graphMode === 'student-drag') {
        if (!hasExpected) return;
        // If all rows in the table are locked (a fully given table for the student to plot),
        // let the student drag every point on the graph!
        const isLockedPt = allRowsLocked ? false : cX.locked && cY.locked;
        const cur = isLockedPt
          ? { px: expX, py: expY }
          : draggedPts[r.id] || { px: expX, py: Math.round(yMax * 0.25) };
        const xOk = Math.abs(cur.px - expX) <= Math.max(0.25, xMax * tol);
        const yOk = Math.abs(cur.py - expY) <= Math.max(1, yMax * tol);
        plotPoints.push({
          id: r.id,
          px: cur.px,
          py: cur.py,
          fixed: isLockedPt,
          isOk: checked && !isLockedPt && xOk && yOk,
          isBad: checked && !isLockedPt && !(xOk && yOk),
        });
      } else {
        // auto-plot from student's live table values (never plot empty/blank cells as 0)
        const rawX = (cX.locked ? cX.value : liveTbl.cellValues[`${r.id}:${xCol}`] ?? '').trim();
        const rawY = (cY.locked ? cY.value : liveTbl.cellValues[`${r.id}:${yCol}`] ?? '').trim();
        if (rawX === '' || rawY === '') return;
        const ux = Number(rawX.replace(',', '.'));
        const uy = Number(rawY.replace(',', '.'));
        if (Number.isFinite(ux) && Number.isFinite(uy)) {
          const ok = hasExpected
            ? Math.abs(ux - expX) <= Math.max(0.25, xMax * tol) &&
              Math.abs(uy - expY) <= Math.max(0.5, Math.abs(expY) * tol)
            : true;
          plotPoints.push({
            id: r.id,
            px: ux,
            py: uy,
            fixed: cX.locked && cY.locked,
            isOk: checked && hasExpected && !(cX.locked && cY.locked) && ok,
            isBad: checked && hasExpected && !(cX.locked && cY.locked) && !ok,
          });
        }
      }
    });

    if (isStudentMode && block.graphMode === 'auto-plot') {
      liveTbl.extraRows.forEach((er) => {
        const rx = (er.cells[xCol] || '').trim();
        const ry = (er.cells[yCol] || '').trim();
        const ux = Number(rx.replace(',', '.'));
        const uy = Number(ry.replace(',', '.'));
        if (rx !== '' && ry !== '' && !Number.isNaN(ux) && !Number.isNaN(uy)) {
          plotPoints.push({ id: er.id, px: ux, py: uy, fixed: false });
        }
      });
    }
  } else {
    (block.standalonePoints || []).forEach((sp) => {
      if (!isStudentMode) {
        plotPoints.push({ id: sp.id, px: sp.x, py: sp.y, fixed: true });
      } else {
        const cur = sp.locked
          ? { px: sp.x, py: sp.y }
          : draggedPts[sp.id] || { px: sp.x, py: Math.round(yMax * 0.25) };
        const ok =
          Math.abs(cur.px - sp.x) <= Math.max(0.25, xMax * tol) &&
          Math.abs(cur.py - sp.y) <= Math.max(1, yMax * tol);
        plotPoints.push({
          id: sp.id,
          px: cur.px,
          py: cur.py,
          fixed: Boolean(sp.locked),
          isOk: checked && !sp.locked && ok,
          isBad: checked && !sp.locked && !ok,
        });
      }
    });
  }

  const sortedPts = [...plotPoints].sort((a, b) => a.px - b.px);
  const pathD =
    sortedPts.length >= 2
      ? sortedPts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${sx(p.px).toFixed(1)} ${sy(p.py).toFixed(1)}`).join(' ')
      : '';

  return (
    <div className="space-y-2" style={resolveWorksheetFontStyle(block.fontFamily, false)}>
      {!isStudentMode ? (
        <div className="space-y-1.5 text-[11px]">
          {/* Row 1: Link to Table + Mode */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center gap-1 flex-1 min-w-[130px] px-1.5 py-0.5 rounded-md bg-[#fdfbf7]/85 border border-[#b9c4ce]">
              <Link2 className="w-3 h-3 text-[#4a6278] shrink-0" />
              <select
                value={block.linkedTableId || ''}
                onChange={(e) => {
                  const tid = e.target.value || undefined;
                  const tbl = pageTables.find((t) => t.id === tid);
                  const colCount = tbl?.columns?.length || 0;
                  const nextXCol = colCount >= 2 ? Math.max(0, colCount - 2) : 0;
                  const nextYCol = colCount >= 2 ? colCount - 1 : 1;
                  onUpdateBlock(
                    {
                      ...block,
                      linkedTableId: tid,
                      xColIdx: tbl ? nextXCol : block.xColIdx,
                      yColIdx: tbl ? nextYCol : block.yColIdx,
                      xLabel: tbl?.columns?.[nextXCol] || block.xLabel,
                      yLabel: tbl?.columns?.[nextYCol] || block.yLabel,
                      xMax: tbl ? computeTableColumnNiceMax(tbl, nextXCol, block.xMax) : block.xMax,
                      yMax: tbl ? computeTableColumnNiceMax(tbl, nextYCol, block.yMax) : block.yMax,
                    },
                    true
                  );
                }}
                className="w-full bg-transparent text-[11px] font-bold text-[#1b2a4a] focus:outline-none cursor-pointer"
              >
                <option value="">{isEl ? 'Ανεξάρτητο διάγραμμα' : 'Standalone graph'}</option>
                {pageTables.map((t, idx) => (
                  <option key={t.id} value={t.id}>
                    {isEl
                      ? `Πίνακας #${idx + 1}${t.title.trim() ? `: ${t.title.trim()}` : ''}`
                      : `Table #${idx + 1}${t.title.trim() ? `: ${t.title.trim()}` : ''}`}
                  </option>
                ))}
              </select>
            </div>

            {linkedTable && (
              <button
                type="button"
                onClick={() =>
                  onUpdateBlock(
                    { ...block, graphMode: block.graphMode === 'auto-plot' ? 'student-drag' : 'auto-plot' },
                    true
                  )
                }
                className="px-2 py-0.5 rounded-md bg-[#fdfbf7]/85 border border-[#b9c4ce] text-[#4a6278] font-bold hover:bg-white cursor-pointer"
              >
                {block.graphMode === 'auto-plot'
                  ? isEl ? 'Αυτόματο' : 'Auto-Plot'
                  : isEl ? 'Drag Μαθητή' : 'Student Drag'}
              </button>
            )}
          </div>

          {/* Row 2: Editable Axis Labels (Title & Units), Max & Optional Step */}
          <div className="space-y-1 text-[10.5px]">
            {/* Horizontal Axis */}
            <div className="grid grid-cols-[100px_76px_88px] gap-1.5">
              <label
                className={`group/ed flex items-center gap-1 px-1.5 h-[22px] rounded bg-[#fdfbf7]/80 border border-[#cfc8ba] ${
                  !linkedTable ? 'hover:border-[#4a6278]/70 transition-colors' : ''
                }`}
                title={isEl ? 'Οριζόντιος άξονας (τίτλος & μονάδα)' : 'Horizontal axis (title & unit)'}
              >
                <span className="text-[#5c768d] font-bold select-none">→</span>
                {linkedTable && linkedTable.columns.length > 2 ? (
                  <select
                    value={xCol}
                    onChange={(e) => {
                      const nextCol = Number(e.target.value);
                      onUpdateBlock(
                        {
                          ...block,
                          xColIdx: nextCol,
                          xLabel: linkedTable.columns[nextCol] || block.xLabel,
                          xMax: computeTableColumnNiceMax(linkedTable, nextCol, block.xMax),
                        },
                        true
                      );
                    }}
                    className="w-full min-w-0 bg-transparent font-bold text-[#1b2a4a] focus:outline-none cursor-pointer"
                  >
                    {linkedTable.columns.map((c, idx) => (
                      <option key={idx} value={idx}>
                        {c || `Στήλη ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    disabled={Boolean(linkedTable)}
                    placeholder={isEl ? 'Τίτλος (μονάδα)' : 'Title (unit)'}
                    value={effectiveXLabel}
                    onChange={(e) => onUpdateBlock({ ...block, xLabel: e.target.value }, false)}
                    className="w-full min-w-0 bg-transparent font-bold text-[#1b2a4a] focus:outline-none disabled:opacity-70"
                  />
                )}
                {!linkedTable && (
                  <Pencil className="w-2.5 h-2.5 text-[#5c768d] shrink-0 opacity-0 group-hover/ed:opacity-80 group-focus-within/ed:opacity-80 transition-opacity pointer-events-none" />
                )}
              </label>
              <CompactNumberPill
                label="max"
                value={block.xMax}
                title={isEl ? 'Μέγιστη τιμή οριζόντιου άξονα' : 'Horizontal axis max value'}
                stepDelta={block.xMax >= 20 ? 5 : 1}
                min={1}
                onChange={(n) => onUpdateBlock({ ...block, xMax: n ?? 4 }, false)}
              />
              <CompactNumberPill
                label={isEl ? 'βήμα' : 'step'}
                value={block.xStep ?? ''}
                placeholder="auto"
                title={isEl ? 'Προαιρετικό βήμα οριζόντιου άξονα (κενό = αυτόματο)' : 'Optional horizontal step (empty = auto)'}
                stepDelta={block.xMax <= 10 ? 0.5 : 1}
                min={0}
                allowEmpty
                onChange={(n) => onUpdateBlock({ ...block, xStep: n }, false)}
              />
            </div>

            {/* Vertical Axis */}
            <div className="grid grid-cols-[100px_76px_88px] gap-1.5">
              <label
                className={`group/ed flex items-center gap-1 px-1.5 h-[22px] rounded bg-[#fdfbf7]/80 border border-[#cfc8ba] ${
                  !linkedTable ? 'hover:border-[#4a6278]/70 transition-colors' : ''
                }`}
                title={isEl ? 'Κατακόρυφος άξονας (τίτλος & μονάδα)' : 'Vertical axis (title & unit)'}
              >
                <span className="text-[#5c768d] font-bold select-none">↑</span>
                {linkedTable && linkedTable.columns.length > 2 ? (
                  <select
                    value={yCol}
                    onChange={(e) => {
                      const nextCol = Number(e.target.value);
                      onUpdateBlock(
                        {
                          ...block,
                          yColIdx: nextCol,
                          yLabel: linkedTable.columns[nextCol] || block.yLabel,
                          yMax: computeTableColumnNiceMax(linkedTable, nextCol, block.yMax),
                        },
                        true
                      );
                    }}
                    className="w-full min-w-0 bg-transparent font-bold text-[#1b2a4a] focus:outline-none cursor-pointer"
                  >
                    {linkedTable.columns.map((c, idx) => (
                      <option key={idx} value={idx}>
                        {c || `Στήλη ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    disabled={Boolean(linkedTable)}
                    placeholder={isEl ? 'Τίτλος (μονάδα)' : 'Title (unit)'}
                    value={effectiveYLabel}
                    onChange={(e) => onUpdateBlock({ ...block, yLabel: e.target.value }, false)}
                    className="w-full min-w-0 bg-transparent font-bold text-[#1b2a4a] focus:outline-none disabled:opacity-70"
                  />
                )}
                {!linkedTable && (
                  <Pencil className="w-2.5 h-2.5 text-[#5c768d] shrink-0 opacity-0 group-hover/ed:opacity-80 group-focus-within/ed:opacity-80 transition-opacity pointer-events-none" />
                )}
              </label>
              <CompactNumberPill
                label="max"
                value={block.yMax}
                title={isEl ? 'Μέγιστη τιμή κατακόρυφου άξονα' : 'Vertical axis max value'}
                stepDelta={block.yMax >= 20 ? 5 : 1}
                min={1}
                onChange={(n) => onUpdateBlock({ ...block, yMax: n ?? 40 }, false)}
              />
              <CompactNumberPill
                label={isEl ? 'βήμα' : 'step'}
                value={block.yStep ?? ''}
                placeholder="auto"
                title={isEl ? 'Προαιρετικό βήμα κατακόρυφου άξονα (κενό = αυτόματο)' : 'Optional vertical step (empty = auto)'}
                stepDelta={block.yMax <= 10 ? 0.5 : 5}
                min={0}
                allowEmpty
                onChange={(n) => onUpdateBlock({ ...block, yStep: n }, false)}
              />
            </div>
          </div>
        </div>
      ) : linkedTable ? (
        <div className="flex items-center justify-end">
          <span className="text-[10px] font-semibold text-[#5c768d]">
            {block.graphMode === 'auto-plot'
              ? isEl ? 'Συνδεδεμένο με πίνακα' : 'Linked to table'
              : isEl ? 'Σύρε τα σημεία (•)' : 'Drag points (•)'}
          </span>
        </div>
      ) : null}

      {/* Transparent SVG Axes directly on grid paper */}
      <svg
        ref={svgRef}
        viewBox="0 0 272 168"
        className={`w-full h-[168px] block select-none touch-none bg-transparent ${
          !isStudentMode && !linkedTable ? 'cursor-crosshair' : ''
        }`}
        onPointerDown={(e) => {
          // Teacher clicking on empty grid of a standalone graph adds a new point
          if (isStudentMode || linkedTable || !svgRef.current) return;
          if ((e.target as Element)?.closest?.('[data-graph-pt="true"]')) return;
          const rect = svgRef.current.getBoundingClientRect();
          const vx = ((e.clientX - rect.left) / rect.width) * 272;
          const vy = ((e.clientY - rect.top) / rect.height) * 168;
          if (vx < ox - 4 || vx > ox + gw + 8 || vy > oy + 4 || vy < oy - gh - 8) return;
          e.stopPropagation();
          const nx = invX(vx);
          const ny = invY(vy);
          const nextPts = [
            ...(block.standalonePoints || []),
            { id: `sp-${Date.now().toString(36)}`, x: nx, y: ny, locked: false },
          ];
          onUpdateBlock({ ...block, standalonePoints: nextPts }, true);
        }}
        onPointerMove={(e) => {
          if (!draggingId || !svgRef.current) return;
          const rect = svgRef.current.getBoundingClientRect();
          const vx = ((e.clientX - rect.left) / rect.width) * 272;
          const vy = ((e.clientY - rect.top) / rect.height) * 168;
          const nx = invX(vx);
          const ny = invY(vy);
          if (!isStudentMode && !linkedTable) {
            const nextPts = (block.standalonePoints || []).map((sp) =>
              sp.id === draggingId ? { ...sp, x: nx, y: ny } : sp
            );
            onUpdateBlock({ ...block, standalonePoints: nextPts }, false);
          } else {
            onChangeDraggedPts({ ...draggedPts, [draggingId]: { px: nx, py: ny } });
            onClearChecked();
          }
        }}
        onPointerUp={() => setDraggingId(null)}
        onPointerCancel={() => setDraggingId(null)}
      >
        <line x1={ox} y1={oy} x2={ox + gw + 12} y2={oy} stroke="#4a6278" strokeWidth="1.6" />
        <line x1={ox} y1={oy} x2={ox} y2={oy - gh - 12} stroke="#4a6278" strokeWidth="1.6" />
        <text x={ox + gw + 2} y={oy + 16} fontSize="10.5" fontWeight="700" fill="#4a6278">
          {effectiveXLabel}
        </text>
        <text x={ox - 28} y={oy - gh - 5} fontSize="10.5" fontWeight="700" fill="#4a6278">
          {effectiveYLabel}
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
            <text x={ox - 26} y={sy(gy) + 3.5} fontSize="9.5" fill="#5c768d">
              {gy}
            </text>
          </g>
        ))}
        {pathD && <path d={pathD} fill="none" stroke="#234978" strokeWidth="2.2" strokeOpacity="0.82" />}
        {plotPoints.map((p) => {
          const isTeacherStandalone = !isStudentMode && !linkedTable;
          const canDrag =
            isTeacherStandalone ||
            (isStudentMode && (block.graphMode === 'student-drag' || !linkedTable) && !p.fixed);
          const isStandaloneLocked =
            isTeacherStandalone &&
            Boolean((block.standalonePoints || []).find((sp) => sp.id === p.id)?.locked);
          const fill = p.isOk
            ? '#236b47'
            : p.isBad
            ? '#7f1d2d'
            : isTeacherStandalone
            ? isStandaloneLocked
              ? '#4a6278'
              : '#234978'
            : p.fixed
            ? '#4a6278'
            : '#234978';
          const isActiveDrag = draggingId === p.id;
          return (
            <g
              key={p.id}
              data-graph-pt="true"
              style={{ cursor: canDrag ? (isActiveDrag ? 'grabbing' : 'grab') : 'default' }}
              onPointerDown={(e) => {
                if (!canDrag) return;
                e.stopPropagation();
                e.preventDefault();
                setDraggingId(p.id);
                svgRef.current?.setPointerCapture?.(e.pointerId);
              }}
              onDoubleClick={(e) => {
                if (!isTeacherStandalone) return;
                e.stopPropagation();
                onUpdateBlock(
                  {
                    ...block,
                    standalonePoints: (block.standalonePoints || []).filter((sp) => sp.id !== p.id),
                  },
                  true
                );
              }}
            >
              <circle cx={sx(p.px)} cy={sy(p.py)} r={12} fill="transparent" />
              <circle
                cx={sx(p.px)}
                cy={sy(p.py)}
                r={canDrag ? (isActiveDrag ? 7 : 6.2) : 4.8}
                fill={fill}
                stroke="#fcfaf4"
                strokeWidth="1.8"
              />
              {isActiveDrag && (
                <text
                  x={Math.min(ox + gw - 16, Math.max(ox + 16, sx(p.px)))}
                  y={Math.max(14, sy(p.py) - 11)}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="700"
                  fill="#1b2a4a"
                >
                  ({p.px}, {p.py})
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {/* Teacher helper bar for managing points */}
      {!isStudentMode && (
        linkedTable ? (
          <div className="text-[10px] font-semibold text-[#5c768d]">
            {block.graphMode === 'student-drag'
              ? isEl
                ? 'Στη λειτουργία «Μαθητής» τα σημεία σύρονται πάνω στο διάγραμμα.'
                : 'In "Student" mode, points become draggable on the graph.'
              : isEl
              ? 'Στη λειτουργία «Μαθητής» σχεδιάζεται αυτόματα από τον πίνακα.'
              : 'In "Student" mode, points plot automatically from the table.'}
          </div>
        ) : (
          <div className="space-y-1">
            <div className="text-[10px] font-semibold text-[#5c768d]">
              {isEl
                ? 'Κλικ στο πλέγμα: + Σημείο · Σύρε: Μετακίνηση · Διπλό κλικ ή ×: Διαγραφή'
                : 'Click grid: + Point · Drag: Move · Double-click or ×: Delete'}
            </div>
            {(block.standalonePoints || []).length > 0 && (
              <div className="flex flex-wrap items-center gap-1">
                {(block.standalonePoints || []).map((sp) => (
                  <span
                    key={sp.id}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#fdfbf7]/85 border border-[#cfc8ba] text-[10px] font-bold text-[#1b2a4a]"
                  >
                    <span>
                      ({sp.x}, {sp.y})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateBlock(
                          {
                            ...block,
                            standalonePoints: (block.standalonePoints || []).map((item) =>
                              item.id === sp.id ? { ...item, locked: !item.locked } : item
                            ),
                          },
                          true
                        )
                      }
                      className={`cursor-pointer ${
                        sp.locked ? 'text-[#234978]' : 'text-[#5c768d]/60 hover:text-[#1b2a4a]'
                      }`}
                      title={
                        sp.locked
                          ? isEl
                            ? 'Σταθερό βοηθητικό σημείο (κλικ για ξεκλείδωμα)'
                            : 'Fixed hint point (click to unlock)'
                          : isEl
                          ? 'Σημείο που σύρει ο μαθητής (κλικ για κλείδωμα)'
                          : 'Student-draggable point (click to lock)'
                      }
                    >
                      {sp.locked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateBlock(
                          {
                            ...block,
                            standalonePoints: (block.standalonePoints || []).filter((item) => item.id !== sp.id),
                          },
                          true
                        )
                      }
                      className="text-[#5c768d] hover:text-[#7f1d2d] cursor-pointer"
                      title={isEl ? 'Διαγραφή σημείου' : 'Delete point'}
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        )
      )}
    </div>
  );
};

export interface YouTubeVideoBlockViewProps {
  block: YouTubeVideoWorksheetBlock;
  locale: 'el' | 'en';
  isStudentMode: boolean;
  isDraggingOrResizing: boolean;
  onUpdateBlock: (next: YouTubeVideoWorksheetBlock, recordUndo: boolean) => void;
}

export const YouTubeVideoBlockView: React.FC<YouTubeVideoBlockViewProps> = ({
  block,
  locale,
  isStudentMode,
  isDraggingOrResizing,
  onUpdateBlock,
}) => {
  const isEl = locale === 'el';
  const [isPlaying, setIsPlaying] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const ytIframeRef = useRef<HTMLIFrameElement | null>(null);

  const resolved = resolveSmartEmbedUrl(block.youtubeUrl || block.videoId || '', locale);
  const blockW = block.width || 420;
  // YouTube switches from its huge compact/mobile HUD to the sleek auto-hiding Desktop player at >= 600px
  const ytScale = blockW < 520 ? 0.5 : blockW < 680 ? 0.72 : 1;
  const ytInvPct = `${(100 / ytScale).toFixed(2)}%`;

  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreen]);

  const renderGenericEmbedFrame = (fullscreen: boolean) => (
    <div
      className={
        fullscreen
          ? 'fixed inset-4 z-[100050] rounded-2xl overflow-hidden border border-white/80 bg-[#fdfbf7] shadow-2xl flex flex-col'
          : 'relative w-full aspect-[16/10] rounded-xl overflow-hidden border border-[#cfc8ba] bg-white shadow-xs'
      }
      onPointerDown={(e) => e.stopPropagation()}
    >
      {fullscreen && (
        <div className="flex items-center justify-between px-3 py-2 bg-[#fdfbf7] border-b border-[#dfd8cb] text-xs font-bold text-[#1b2a4a]">
          <span className="flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-[#4a6278]" />
            <span>{resolved.label || 'Embed'}</span>
          </span>
          <button
            type="button"
            onClick={() => setIsFullscreen(false)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#1b2a4a] hover:bg-[#234978] text-white text-[11px] font-bold cursor-pointer"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            <span>{isEl ? 'Επιστροφή στο Φύλλο' : 'Back to Worksheet'}</span>
          </button>
        </div>
      )}
      <div className="relative flex-1 w-full h-full">
        <iframe
          title={resolved.label || block.title || 'Embedded Content'}
          src={resolved.embedUrl}
          sandbox="allow-scripts allow-same-origin allow-forms allow-pointer-lock allow-presentation"
          allow="fullscreen; accelerometer; autoplay; encrypted-media"
          allowFullScreen
          style={{ pointerEvents: isDraggingOrResizing && !fullscreen ? 'none' : 'auto' }}
          className="w-full h-full border-0 block"
        />
        {!fullscreen && (
          <button
            type="button"
            onClick={() => setIsFullscreen(true)}
            className="absolute top-2 right-2 z-10 p-1.5 rounded-lg bg-[#fdfbf7]/90 hover:bg-white border border-[#cfc8ba] text-[#1b2a4a] shadow-sm transition cursor-pointer"
            title={isEl ? 'Πλήρης οθόνη' : 'Fullscreen'}
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-2 flex flex-col flex-1 min-h-0">
      {!isStudentMode && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <div className="group/ed relative flex-1 min-w-[160px]">
            <input
              type="text"
              value={block.youtubeUrl}
              onChange={(e) => {
                const raw = e.target.value;
                const vid = extractYouTubeVideoId(raw);
                setIsPlaying(false);
                onUpdateBlock({ ...block, youtubeUrl: raw, videoId: vid }, false);
              }}
              placeholder={
                isEl
                  ? 'Link YouTube, PhET, GeoGebra, Desmos ή <iframe>...'
                  : 'Paste YouTube, PhET, GeoGebra, Desmos URL or <iframe>...'
              }
              className="w-full pl-2 pr-6 py-1 rounded-md bg-[#fdfbf7]/90 border border-[#b9c4ce] text-xs font-medium text-[#1b2a4a] hover:border-[#4a6278]/70 focus:outline-none focus:border-[#234978] transition-colors"
            />
            <Pencil className="w-3 h-3 text-[#5c768d] absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover/ed:opacity-80 group-focus-within/ed:opacity-80 transition-opacity pointer-events-none" />
          </div>
        </div>
      )}

      {resolved.provider === 'youtube' && resolved.videoId ? (
        <div
          onMouseLeave={() => {
            if (ytIframeRef.current && document.activeElement === ytIframeRef.current) {
              ytIframeRef.current.blur();
            }
          }}
          className="relative w-full aspect-video rounded-xl overflow-hidden border border-[#cfc8ba] bg-[#1b2a4a]/10 shadow-xs"
        >
          {!isPlaying ? (
            <button
              type="button"
              onClick={() => setIsPlaying(true)}
              className="group relative w-full h-full block cursor-pointer focus:outline-none"
              title={isEl ? 'Αναπαραγωγή μέσα στο φύλλο εργασίας' : 'Play inside worksheet'}
            >
              <img
                src={`https://i.ytimg.com/vi/${encodeURIComponent(resolved.videoId)}/hqdefault.jpg`}
                alt={block.title || 'YouTube Video'}
                className="w-full h-full object-cover"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-[#1b2a4a]/20 group-hover:bg-[#1b2a4a]/10 transition-colors flex items-center justify-center">
                <span className="w-12 h-12 rounded-full bg-[#1b2a4a]/90 group-hover:bg-[#234978] group-hover:scale-105 text-white flex items-center justify-center shadow-lg border-2 border-white/85 transition">
                  <Play className="w-5 h-5 fill-current ml-0.5" />
                </span>
              </div>
            </button>
          ) : (
            <iframe
              ref={ytIframeRef}
              title={block.title || 'YouTube Video'}
              src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(
                resolved.videoId
              )}?autoplay=1&rel=0&modestbranding=1&playsinline=1&iv_load_policy=3&hl=${locale}&cc_lang_pref=${locale}`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              sandbox="allow-scripts allow-same-origin allow-presentation"
              allowFullScreen
              style={
                ytScale < 1
                  ? {
                      pointerEvents: isDraggingOrResizing ? 'none' : 'auto',
                      width: ytInvPct,
                      height: ytInvPct,
                      transform: `scale(${ytScale})`,
                      transformOrigin: 'top left',
                    }
                  : { pointerEvents: isDraggingOrResizing ? 'none' : 'auto' }
              }
              className={ytScale < 1 ? 'border-0 block' : 'w-full h-full border-0 block'}
            />
          )}
        </div>
      ) : resolved.embedUrl ? (
        <>
          {renderGenericEmbedFrame(false)}
          {isFullscreen &&
            typeof document !== 'undefined' &&
            createPortal(
              <div className="fixed inset-0 z-[100049] bg-[#1b2a4a]/45 backdrop-blur-sm">
                {renderGenericEmbedFrame(true)}
              </div>,
              document.body
            )}
        </>
      ) : (
        <div className="w-full aspect-video rounded-xl border border-dashed border-[#b9c4ce] bg-[#fdfbf7]/55 flex flex-col items-center justify-center gap-1.5 text-[#5c768d] p-4 text-center">
          <Video className="w-7 h-7 opacity-70" />
          <span className="text-xs font-semibold">
            {isEl
              ? 'Επικόλλησε YouTube, PhET, GeoGebra, Desmos ή <iframe> link για άμεση ενσωμάτωση'
              : 'Paste a YouTube, PhET, GeoGebra, Desmos or <iframe> URL to embed inline'}
          </span>
        </div>
      )}
    </div>
  );
};
