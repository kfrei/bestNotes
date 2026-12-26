import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Table } from 'lucide-react';
import {
  A4_GRID_STEP_PX,
  getPageLogicalHeight,
  getPageLogicalWidth,
  type StrokeObject,
  type TextObject,
} from '../../types/note';
import { useI18n } from '../../i18n/I18nContext';
import type { EditorTopToolbarCtx } from './EditorTopToolbar';

const GRID_PICK_ROWS = 11;
const GRID_PICK_COLS = 8;

export const TableToolbarButton: React.FC<{
  ctx: EditorTopToolbarCtx;
  onOpenChange?: (open: boolean) => void;
}> = ({ ctx, onOpenChange }) => {
  const { locale } = useI18n();
  const isEn = locale === 'en';
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    onOpenChange?.(isOpen);
  }, [isOpen, onOpenChange]);
  const [rows, setRows] = useState(4);
  const [cols, setCols] = useState(3);
  const [hoverCell, setHoverCell] = useState<{ r: number; c: number } | null>(null);
  const [withHeader, setWithHeader] = useState(true);
  const [zebraRows, setZebraRows] = useState(false);
  const [withCellTexts, setWithCellTexts] = useState(false);
  const [popoverPos, setPopoverPos] = useState<{ top: number; left: number; originX: number }>({
    top: 76,
    left: 200,
    originX: 120,
  });
  const [entered, setEntered] = useState(false);
  const [settled, setSettled] = useState(false);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setEntered(false);
      setSettled(false);
      setHoverCell(null);
      return;
    }
    setEntered(false);
    setSettled(false);
    let settleTimer: number | null = null;
    const rafId = window.requestAnimationFrame(() => {
      setEntered(true);
      settleTimer = window.setTimeout(() => setSettled(true), 290);
    });
    const onOutside = (e: Event) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (btnRef.current?.contains(target) || popoverRef.current?.contains(target)) return;
      setIsOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('pointerdown', onOutside, true);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      window.removeEventListener('pointerdown', onOutside, true);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  const handleToggle = () => {
    if (!isOpen) {
      const rect = btnRef.current?.getBoundingClientRect();
      if (rect) {
        const popW = 296;
        const left = Math.max(
          12,
          Math.min(window.innerWidth - popW - 12, Math.round(rect.left + rect.width / 2 - popW / 2))
        );
        const originX = Math.max(
          20,
          Math.min(popW - 20, Math.round(rect.left + rect.width / 2 - left))
        );
        setPopoverPos({ top: Math.round(rect.bottom + 14), left, originX });
      }
      ctx.setShowToolSubBar?.(false);
      ctx.setShowAlignSubBar?.(false);
      ctx.setShowMathModal?.(false);
      ctx.setShowLayersPanel?.(false);
      ctx.setShowShapeLibraryPanel?.(false);
      ctx.setShowWidthPopover?.(false);
      ctx.setShowColorPopover?.(false);
      ctx.setShowFillTransPopover?.(false);
      ctx.setEditingCaretRange?.(null);
      ctx.setSelectedTextId?.(null);
      ctx.setEditingTextId?.(null);
      ctx.setImageCropMode?.('none');
    }
    setIsOpen((v) => !v);
  };

  const insertTableOnPage = (targetRows: number, targetCols: number) => {
    const safeRows = Math.max(1, Math.min(20, Math.round(targetRows)));
    const safeCols = Math.max(1, Math.min(12, Math.round(targetCols)));
    const page = ctx.activePage;
    const pW = getPageLogicalWidth(page);
    const pH = getPageLogicalHeight(page);
    const U = A4_GRID_STEP_PX; // 23px exact grid alignment

    // Compute clean grid-snapped cell sizes that comfortably fit on the page
    const maxTableW = Math.floor((pW - 4 * U) / U) * U;
    const maxTableH = Math.floor((pH - 6 * U) / U) * U;

    const idealColU = safeCols <= 3 ? 8 : safeCols <= 5 ? 6 : safeCols <= 8 ? 5 : 4;
    const colU = Math.max(3, Math.min(idealColU, Math.floor(maxTableW / (safeCols * U))));
    const colW = colU * U;
    const tableW = colW * safeCols;

    const idealRowU = safeRows <= 6 ? 3 : safeRows <= 12 ? 2 : 2;
    const rowH = Math.max(32, Math.min(idealRowU * U, Math.floor(maxTableH / safeRows)));
    const headerRowH = withHeader ? Math.max(rowH, 2 * U) : rowH;
    const bodyRows = withHeader ? Math.max(0, safeRows - 1) : safeRows;
    const tableH = (withHeader ? headerRowH : 0) + bodyRows * rowH;

    // Snap origin to nearest grid line centered on the page
    const startX = Math.max(U, Math.round(((pW - tableW) / 2) / U) * U);
    const startY = Math.max(2 * U, Math.round(((pH - tableH) / 2) / U) * U);

    const ts = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const groupId = `tbl-grp-${ts}`;
    const layerId = ctx.activeLayerId || page.layers?.[0]?.id || 'layer-1';
    const borderColor = '#1e293b';
    const innerLineColor = '#475569';

    let maxZ = 0;
    for (const s of page.strokes || []) {
      if (typeof s.zOrder === 'number' && s.zOrder > maxZ) maxZ = s.zOrder;
    }
    for (const t of page.texts || []) {
      if (typeof t.zOrder === 'number' && t.zOrder > maxZ) maxZ = t.zOrder;
    }
    let z = maxZ + 1;

    const newStrokes: StrokeObject[] = [];
    const newTexts: TextObject[] = [];

    // 0a. Optional slightly darker soft gray fill on the header row (#1e293b @ 26% opacity = fillTransparency 74)
    if (withHeader) {
      newStrokes.push({
        id: `st-tbl-${ts}-hdr-bg`,
        tool: 'pen',
        color: 'rgba(0,0,0,0)',
        fillColor: '#1e293b',
        fillStyle: 'solid',
        fillTransparency: 74,
        width: 0.1,
        opacity: 1,
        isShape: true,
        shapeType: 'table-cell-bg',
        layerId,
        groupId,
        zOrder: z++,
        points: [
          { x: startX + 1, y: startY + 1, pressure: 0.7 },
          { x: startX + tableW - 1, y: startY + 1, cx: startX + tableW / 2, cy: startY + 1, pressure: 0.7 },
          { x: startX + tableW - 1, y: startY + headerRowH, cx: startX + tableW - 1, cy: startY + headerRowH / 2, pressure: 0.7 },
          { x: startX + 1, y: startY + headerRowH, cx: startX + tableW / 2, cy: startY + headerRowH, pressure: 0.7 },
          { x: startX + 1, y: startY + 1, cx: startX + 1, cy: startY + headerRowH / 2, pressure: 0.7 },
        ],
      });
    }

    // 0b. Optional alternating extra-light soft gray zebra rows (#1e293b @ 6% opacity = fillTransparency 94)
    if (zebraRows) {
      const startRowIdx = withHeader ? 1 : 0;
      for (let r = startRowIdx; r < safeRows; r++) {
        const bodyIdx = r - startRowIdx;
        if (bodyIdx % 2 === 1) {
          const ry = withHeader
            ? startY + headerRowH + (r - 1) * rowH
            : startY + r * rowH;
          newStrokes.push({
            id: `st-tbl-${ts}-zebra-${r}`,
            tool: 'pen',
            color: 'rgba(0,0,0,0)',
            fillColor: '#1e293b',
            fillStyle: 'solid',
            fillTransparency: 94,
            width: 0.1,
            opacity: 1,
            isShape: true,
            shapeType: 'table-cell-bg',
            layerId,
            groupId,
            zOrder: z++,
            points: [
              { x: startX + 1, y: ry, pressure: 0.7 },
              { x: startX + tableW - 1, y: ry, cx: startX + tableW / 2, cy: ry, pressure: 0.7 },
              { x: startX + tableW - 1, y: ry + rowH - 1, cx: startX + tableW - 1, cy: ry + rowH / 2, pressure: 0.7 },
              { x: startX + 1, y: ry + rowH - 1, cx: startX + tableW / 2, cy: ry + rowH - 1, pressure: 0.7 },
              { x: startX + 1, y: ry, cx: startX + 1, cy: ry + rowH / 2, pressure: 0.7 },
            ],
          });
        }
      }
    }

    // 1. Rounded transparent outer frame ('title-box') — accepts Fill & Transparency cleanly!
    newStrokes.push({
      id: `st-tbl-${ts}-outer`,
      tool: 'pen',
      color: borderColor,
      fillStyle: 'none',
      width: 1.9,
      opacity: 1,
      isShape: true,
      shapeType: 'title-box',
      layerId,
      groupId,
      zOrder: z++,
      points: [
        { x: startX, y: startY, pressure: 0.7 },
        { x: startX + tableW, y: startY, cx: startX + tableW / 2, cy: startY, pressure: 0.7 },
        { x: startX + tableW, y: startY + tableH, cx: startX + tableW, cy: startY + tableH / 2, pressure: 0.7 },
        { x: startX, y: startY + tableH, cx: startX + tableW / 2, cy: startY + tableH, pressure: 0.7 },
        { x: startX, y: startY, cx: startX, cy: startY + tableH / 2, pressure: 0.7 },
      ],
    });

    // 2. Horizontal inner dividers
    for (let r = 1; r < safeRows; r++) {
      const y = withHeader
        ? startY + headerRowH + (r - 1) * rowH
        : startY + r * rowH;
      const isHeaderLine = withHeader && r === 1;
      newStrokes.push({
        id: `st-tbl-${ts}-h-${r}`,
        tool: 'pen',
        color: isHeaderLine ? borderColor : innerLineColor,
        width: isHeaderLine ? 1.65 : 1.1,
        opacity: 1,
        isShape: true,
        shapeType: 'line',
        layerId,
        groupId,
        zOrder: z++,
        points: [
          { x: startX, y, pressure: 0.7 },
          { x: startX + tableW, y, cx: startX + tableW / 2, cy: y, pressure: 0.7 },
        ],
      });
    }

    // 3. Vertical inner dividers
    for (let c = 1; c < safeCols; c++) {
      const x = startX + c * colW;
      newStrokes.push({
        id: `st-tbl-${ts}-v-${c}`,
        tool: 'pen',
        color: innerLineColor,
        width: 1.1,
        opacity: 1,
        isShape: true,
        shapeType: 'line',
        layerId,
        groupId,
        zOrder: z++,
        points: [
          { x, y: startY, pressure: 0.7 },
          { x, y: startY + tableH, cx: x, cy: startY + tableH / 2, pressure: 0.7 },
        ],
      });
    }

    // 4. Optional Bold centered editable header texts grouped with the table (full cell width so typing stays centered!)
    if (withHeader) {
      const headerFontSize = colW <= 92 ? 14 : colW <= 115 ? 16 : 18;
      const headerTextY = Math.round(startY + Math.max(4, (headerRowH - headerFontSize * 1.45) / 2));
      for (let c = 0; c < safeCols; c++) {
        const label = isEn ? `Column ${c + 1}` : `Στήλη ${c + 1}`;
        newTexts.push({
          id: `txt-tbl-${ts}-hdr-${c}`,
          x: startX + c * colW + 4,
          y: headerTextY,
          boxWidth: Math.max(24, colW - 8),
          text: label,
          color: '#1b2a4a',
          fontSize: headerFontSize,
          bold: true,
          fontFamily: 'sans',
          textAlign: 'center',
          layerId,
          groupId,
          zOrder: z++,
        });
      }
    }

    // 5. Optional pre-populated grouped editable text box inside every body cell (full cell width -> stays centered as you type!)
    if (withCellTexts) {
      const cellFontSize = colW <= 92 ? 14 : 16;
      const startRowIdx = withHeader ? 1 : 0;
      const cellYOffset = Math.max(4, Math.round((rowH - cellFontSize * 1.45) / 2));
      for (let r = startRowIdx; r < safeRows; r++) {
        const ry = withHeader
          ? startY + headerRowH + (r - 1) * rowH
          : startY + r * rowH;
        for (let c = 0; c < safeCols; c++) {
          newTexts.push({
            id: `txt-tbl-${ts}-cell-${r}-${c}`,
            x: startX + c * colW + 4,
            y: ry + cellYOffset,
            boxWidth: Math.max(24, colW - 8),
            text: '—',
            color: '#334155',
            fontSize: cellFontSize,
            bold: false,
            fontFamily: 'sans',
            textAlign: 'center',
            layerId,
            groupId,
            zOrder: z++,
          });
        }
      }
    }

    // Ensure 100% 1-click Undo
    if (ctx.suppressNextUndoRecordRef) {
      ctx.suppressNextUndoRecordRef.current = false;
    }
    ctx.updateActivePage(
      (p) => ({
        ...p,
        strokes: [...(p.strokes || []), ...newStrokes],
        texts: [...(p.texts || []), ...newTexts],
      }),
      true
    );

    // Select the newly inserted table so user can immediately resize, recolor, fill, or move it
    ctx.setActiveTool?.('lasso');
    ctx.setSelectedStrokeIds?.(newStrokes.map((s) => s.id));
    if (newTexts.length > 0) {
      ctx.setSelectedLassoTextIds?.(newTexts.map((t) => t.id));
    } else {
      ctx.setSelectedLassoTextIds?.([]);
    }
    ctx.setShowToolSubBar?.(true);
    setIsOpen(false);
    ctx.showToast?.(
      isEn
        ? `Inserted ${safeRows}×${safeCols} table`
        : `Εισήχθη πίνακας ${safeRows}×${safeCols}`
    );
  };

  const displayRows = hoverCell ? hoverCell.r : rows;
  const displayCols = hoverCell ? hoverCell.c : cols;

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        data-popover-trigger="table"
        data-rich-tip="tool-table"
        onClick={handleToggle}
        className={`hidden sm:inline-flex p-1.5 xl:p-2 rounded-lg transition cursor-pointer ${
          isOpen
            ? 'bg-[#234978] text-white shadow-xs scale-105'
            : 'text-[#475569] hover:bg-[#ece7dc] hover:text-[#234978]'
        }`}
        aria-label={isEn ? 'Insert Table' : 'Εισαγωγή Πίνακα'}
      >
        <Table className="w-4 h-4" />
      </button>

      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            data-ui-panel="true"
            data-popover-panel="table"
            onPointerDown={(e) => e.stopPropagation()}
            onWheel={(e) => e.stopPropagation()}
            style={{
              top: popoverPos.top,
              left: popoverPos.left,
              width: 296,
              transformOrigin: `${popoverPos.originX}px 0px`,
              backdropFilter: 'blur(24px) saturate(190%)',
              WebkitBackdropFilter: 'blur(24px) saturate(190%)',
              opacity: entered ? 1 : 0,
              transform: settled
                ? undefined
                : entered
                  ? 'translate3d(0, 0, 0) scale(1)'
                  : 'translate3d(0, -8px, 0) scale(0.94)',
              transition: settled
                ? undefined
                : 'opacity 200ms cubic-bezier(0.22, 1, 0.36, 1), transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
            className="fixed z-[100020] rounded-2xl ipados-liquid-glass bg-[#fdfbf7]/36 border border-white/85 shadow-[0_18px_46px_-10px_rgba(27,42,74,0.22),0_4px_16px_-4px_rgba(27,42,74,0.08),inset_0_1px_1px_rgba(255,255,255,0.95)] ring-1 ring-black/5 p-3 text-[#1b2a4a] space-y-2.5 select-none"
          >
            {/* Header */}
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#234978] flex items-center gap-1.5">
                <Table className="w-3.5 h-3.5" />
                <span>{isEn ? 'Insert Table' : 'Εισαγωγή Πίνακα'}</span>
              </span>
              <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-[5px] bg-[#234978]/12 text-[#234978] tabular-nums">
                {displayRows} × {displayCols}
              </span>
            </div>

            {/* 3-Tile ON/OFF Style Selector (Option A): Header/Blank | Striped/Uniform | Texts/Empty */}
            <div className="grid grid-cols-3 gap-1.5">
              {/* 1. Header / Blank */}
              <button
                type="button"
                aria-pressed={withHeader}
                onClick={() => setWithHeader((v) => !v)}
                className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl border transition cursor-pointer ${
                  withHeader
                    ? 'bg-white/85 border-[#1b2a4a] text-[#1b2a4a] shadow-2xs'
                    : 'bg-white/45 border-white/80 text-[#64748b] hover:bg-white/75 hover:text-[#1b2a4a]'
                }`}
                title={
                  withHeader
                    ? isEn
                      ? 'Header row enabled (click for plain table)'
                      : 'Με κεφαλίδα (κλικ για κενό πίνακα)'
                    : isEn
                      ? 'Plain table without header (click to add header)'
                      : 'Κενός πίνακας χωρίς κεφαλίδα (κλικ για κεφαλίδα)'
                }
              >
                <svg className="w-[22px] h-[17px]" viewBox="0 0 22 17" fill="none">
                  <rect
                    x="1"
                    y="1"
                    width="20"
                    height="15"
                    rx="3"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    fill={withHeader ? '#ffffff' : 'transparent'}
                  />
                  {withHeader && (
                    <path
                      d="M1.7 4C1.7 2.7 2.7 1.7 4 1.7H18C19.3 1.7 20.3 2.7 20.3 4V6.2H1.7V4Z"
                      fill="#476184"
                    />
                  )}
                  <line x1="1" y1="6.2" x2="21" y2="6.2" stroke="currentColor" strokeWidth="1.1" strokeOpacity={withHeader ? 0.9 : 0.45} />
                  <line x1="1" y1="11.1" x2="21" y2="11.1" stroke="currentColor" strokeWidth="0.9" strokeOpacity="0.4" />
                  <line x1="7.7" y1={withHeader ? 6.2 : 1.5} x2="7.7" y2="15.5" stroke="currentColor" strokeWidth="0.9" strokeOpacity="0.4" />
                  <line x1="14.3" y1={withHeader ? 6.2 : 1.5} x2="14.3" y2="15.5" stroke="currentColor" strokeWidth="0.9" strokeOpacity="0.4" />
                </svg>
                <span className="text-[11px] font-semibold leading-none tracking-tight">
                  {withHeader ? (isEn ? 'Header' : 'Κεφαλίδα') : isEn ? 'Plain' : 'Κενός'}
                </span>
              </button>

              {/* 2. Striped / Uniform */}
              <button
                type="button"
                aria-pressed={zebraRows}
                onClick={() => setZebraRows((v) => !v)}
                className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl border transition cursor-pointer ${
                  zebraRows
                    ? 'bg-white/85 border-[#1b2a4a] text-[#1b2a4a] shadow-2xs'
                    : 'bg-white/45 border-white/80 text-[#64748b] hover:bg-white/75 hover:text-[#1b2a4a]'
                }`}
                title={
                  zebraRows
                    ? isEn
                      ? 'Alternating gray rows (click for uniform white)'
                      : 'Εναλλάξ γκρι γραμμές (κλικ για ομοιόμορφες)'
                    : isEn
                      ? 'Uniform white rows (click for alternating gray)'
                      : 'Ομοιόμορφες λευκές γραμμές (κλικ για εναλλάξ γκρι)'
                }
              >
                <svg className="w-[22px] h-[17px]" viewBox="0 0 22 17" fill="none">
                  <rect
                    x="1"
                    y="1"
                    width="20"
                    height="15"
                    rx="3"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    fill={zebraRows ? '#ffffff' : 'transparent'}
                  />
                  {zebraRows && (
                    <>
                      <rect x="1.7" y="5.6" width="18.6" height="3.6" fill="#94a3b8" fillOpacity="0.55" />
                      <path
                        d="M1.7 12.2H20.3V13C20.3 14.3 19.3 15.3 18 15.3H4C2.7 15.3 1.7 14.3 1.7 13V12.2Z"
                        fill="#94a3b8"
                        fillOpacity="0.55"
                      />
                    </>
                  )}
                  <line x1="1" y1="5.6" x2="21" y2="5.6" stroke="currentColor" strokeWidth="0.9" strokeOpacity="0.45" />
                  <line x1="1" y1="9.2" x2="21" y2="9.2" stroke="currentColor" strokeWidth="0.9" strokeOpacity="0.45" />
                  <line x1="1" y1="12.4" x2="21" y2="12.4" stroke="currentColor" strokeWidth="0.9" strokeOpacity="0.45" />
                </svg>
                <span className="text-[11px] font-semibold leading-none tracking-tight">
                  {zebraRows ? (isEn ? 'Striped' : 'Εναλλάξ') : isEn ? 'Uniform' : 'Ομοιόμορφα'}
                </span>
              </button>

              {/* 3. Cell Texts / Empty Cells */}
              <button
                type="button"
                aria-pressed={withCellTexts}
                onClick={() => setWithCellTexts((v) => !v)}
                className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl border transition cursor-pointer ${
                  withCellTexts
                    ? 'bg-white/85 border-[#1b2a4a] text-[#1b2a4a] shadow-2xs'
                    : 'bg-white/45 border-white/80 text-[#64748b] hover:bg-white/75 hover:text-[#1b2a4a]'
                }`}
                title={
                  withCellTexts
                    ? isEn
                      ? 'Editable text in every cell (click for empty cells)'
                      : 'Έτοιμα κείμενα σε κάθε κελί (κλικ για κενά κελιά)'
                    : isEn
                      ? 'Empty cells (click to pre-fill editable cell texts)'
                      : 'Κενά κελιά (κλικ για έτοιμα κείμενα κελιών)'
                }
              >
                <svg className="w-[22px] h-[17px]" viewBox="0 0 22 17" fill="none">
                  <rect
                    x="1"
                    y="1"
                    width="20"
                    height="15"
                    rx="3"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeDasharray={withCellTexts ? undefined : '2.5 2'}
                    fill={withCellTexts ? '#ffffff' : 'transparent'}
                  />
                  {withCellTexts ? (
                    <path
                      d="M7.6 5.2H14.4M11 5.2V12.2M9.5 12.2H12.5"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  ) : (
                    <path
                      d="M8.5 8.5H13.5"
                      stroke="currentColor"
                      strokeWidth="1.3"
                      strokeLinecap="round"
                      strokeOpacity="0.55"
                    />
                  )}
                </svg>
                <span className="text-[11px] font-semibold leading-none tracking-tight">
                  {withCellTexts ? (isEn ? 'Texts' : 'Κείμενα') : isEn ? 'Empty' : 'Κενά κελιά'}
                </span>
              </button>
            </div>

            {/* Interactive Hover Grid (quick 1-click up to 11x8) */}
            <div
              onMouseLeave={() => setHoverCell(null)}
              className="grid grid-cols-8 gap-1 p-2 rounded-xl bg-white/58 border border-white/85 shadow-2xs"
            >
              {Array.from({ length: GRID_PICK_ROWS * GRID_PICK_COLS }, (_, idx) => {
                const r = Math.floor(idx / GRID_PICK_COLS) + 1;
                const c = (idx % GRID_PICK_COLS) + 1;
                const active = r <= displayRows && c <= displayCols;
                const isHdrRow = withHeader && r === 1;
                const isZebraHighlight =
                  zebraRows && active && !isHdrRow && ((withHeader ? r - 2 : r - 1) % 2 === 1);
                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    onMouseEnter={() => setHoverCell({ r, c })}
                    onClick={() => {
                      setRows(r);
                      setCols(c);
                      insertTableOnPage(r, c);
                    }}
                    className="h-4 rounded-[3px] border transition-colors cursor-pointer flex items-center justify-center"
                    style={{
                      backgroundColor: active
                        ? isHdrRow
                          ? 'rgba(27, 42, 74, 0.72)'
                          : zebraRows
                            ? isZebraHighlight
                              ? 'rgba(100, 116, 139, 0.30)'
                              : 'rgba(255, 255, 255, 0.96)'
                            : 'rgba(35, 73, 120, 0.14)'
                        : 'rgba(255, 255, 255, 0.78)',
                      borderColor: active ? '#234978' : '#d6cfc2',
                    }}
                    title={`${r} × ${c}`}
                  >
                    {active && withCellTexts && !isHdrRow && (
                      <span className="w-2 h-[1.5px] rounded-full bg-[#1b2a4a]/45" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Numeric Steppers for larger custom tables (e.g. 10x3, 15x5, up to 20x12) */}
            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              <div className="flex items-center justify-between px-2 py-1 rounded-lg bg-white/65 border border-white/85 shadow-2xs">
                <span className="text-[#475569] font-semibold">
                  {isEn ? 'Rows' : 'Γραμμές'}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setRows((v) => Math.max(1, v - 1))}
                    className="w-5 h-5 rounded-[5px] bg-[#efebe3] hover:bg-[#e2dbd0] text-[#1b2a4a] font-bold flex items-center justify-center cursor-pointer"
                  >
                    −
                  </button>
                  <span className="w-5 text-center font-bold tabular-nums">{rows}</span>
                  <button
                    type="button"
                    onClick={() => setRows((v) => Math.min(20, v + 1))}
                    className="w-5 h-5 rounded-[5px] bg-[#efebe3] hover:bg-[#e2dbd0] text-[#1b2a4a] font-bold flex items-center justify-center cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between px-2 py-1 rounded-lg bg-white/65 border border-white/85 shadow-2xs">
                <span className="text-[#475569] font-semibold">
                  {isEn ? 'Cols' : 'Στήλες'}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCols((v) => Math.max(1, v - 1))}
                    className="w-5 h-5 rounded-[5px] bg-[#efebe3] hover:bg-[#e2dbd0] text-[#1b2a4a] font-bold flex items-center justify-center cursor-pointer"
                  >
                    −
                  </button>
                  <span className="w-5 text-center font-bold tabular-nums">{cols}</span>
                  <button
                    type="button"
                    onClick={() => setCols((v) => Math.min(12, v + 1))}
                    className="w-5 h-5 rounded-[5px] bg-[#efebe3] hover:bg-[#e2dbd0] text-[#1b2a4a] font-bold flex items-center justify-center cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            {/* Insert CTA Button */}
            <button
              type="button"
              onClick={() => insertTableOnPage(rows, cols)}
              className="w-full py-1.5 rounded-lg bg-[#234978] hover:bg-[#1c3c63] text-white text-xs font-bold shadow-xs transition active:scale-[0.985] cursor-pointer"
            >
              {isEn ? `+ Insert ${rows} × ${cols}` : `+ Εισαγωγή ${rows} × ${cols}`}
            </button>
          </div>,
          document.body
        )}
    </>
  );
};
