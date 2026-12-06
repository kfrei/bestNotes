import React, { useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { AtomSimConfig, NotePage } from '../../types/note';
import { PERIODIC_ELEMENTS_H_TO_RN } from '../../utils/periodicTableData';

interface PeriodicTableWindowProps {
  open: boolean;
  onClose: () => void;
  activePage: NotePage;
  getActiveAtomSim: (page: NotePage) => AtomSimConfig | null;
  assignPeriodicElementToAtomSim: (z: number, shiftKey: boolean) => void;
  getStickyNavBottom: () => number;
}

const PeriodicTableWindowInner: React.FC<PeriodicTableWindowProps> = ({
  open,
  onClose,
  activePage,
  getActiveAtomSim,
  assignPeriodicElementToAtomSim,
  getStickyNavBottom,
}) => {
  const [pos, setPos] = useState<{ x: number; y: number }>(() => ({
    x: Math.max(12, Math.round((typeof window !== 'undefined' ? window.innerWidth : 1200) / 2 - 470)),
    y: 112,
  }));
  const [width, setWidth] = useState<number>(940);

  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const resizeRef = useRef<{
    corner: 'nw' | 'ne' | 'sw' | 'se';
    startX: number;
    startY: number;
    origW: number;
    origX: number;
    origY: number;
  } | null>(null);

  if (!open) return null;

  const ptScale = width / 940;
  const cellH = Math.round(56 * ptScale);
  const gridGap = Math.max(2, Math.round(4 * ptScale));
  const cellPad = Math.max(2, Math.round(2.5 * ptScale));

  const startCornerResize = (
    e: React.PointerEvent<HTMLDivElement>,
    corner: 'nw' | 'ne' | 'sw' | 'se'
  ) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    resizeRef.current = {
      corner,
      startX: e.clientX,
      startY: e.clientY,
      origW: width,
      origX: pos.x,
      origY: pos.y,
    };
  };

  const moveCornerResize = (e: React.PointerEvent<HTMLDivElement>) => {
    const rz = resizeRef.current;
    if (!rz) return;
    e.stopPropagation();
    const dx = e.clientX - rz.startX;
    const dy = e.clientY - rz.startY;
    const signX = rz.corner === 'ne' || rz.corner === 'se' ? 1 : -1;
    const signY = rz.corner === 'sw' || rz.corner === 'se' ? 1 : -1;
    const deltaW = Math.round(dx * signX * 0.75 + dy * signY * 0.65);
    const minW = 640;
    const maxW = Math.max(940, Math.min(1850, window.innerWidth - 16));
    const nextW = Math.max(minW, Math.min(maxW, rz.origW + deltaW));
    const actualDW = nextW - rz.origW;
    let nextX = rz.origX;
    let nextY = rz.origY;
    if (rz.corner === 'nw' || rz.corner === 'sw') {
      nextX = Math.max(8, rz.origX - actualDW);
    }
    if (rz.corner === 'nw' || rz.corner === 'ne') {
      const approxDH = Math.round(actualDW * 0.38);
      nextY = Math.max(8, rz.origY - approxDH);
    }
    setWidth(nextW);
    setPos({ x: nextX, y: nextY });
  };

  const endCornerResize = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    resizeRef.current = null;
  };

  const activeAtomSim = getActiveAtomSim(activePage);
  const selectedAtomNode =
    activeAtomSim?.atoms.find((a) => a.id === activeAtomSim.selectedAtomId) ||
    activeAtomSim?.atoms[activeAtomSim.atoms.length - 1];

  const cells: React.ReactNode[] = [];
  for (let period = 1; period <= 6; period++) {
    for (let group = 1; group <= 18; group++) {
      const el = PERIODIC_ELEMENTS_H_TO_RN.find(
        (item) => item.period === period && item.group === group
      );
      if (!el) {
        cells.push(
          <div
            key={`empty-${period}-${group}`}
            style={{ height: `${cellH}px` }}
            className="rounded-lg bg-transparent"
          />
        );
        continue;
      }
      const isSelectedZ = selectedAtomNode?.z === el.z;
      const catStyle =
        el.category === 'noble'
          ? 'bg-purple-50 hover:bg-purple-100 border-purple-200 text-purple-950'
          : el.category === 'nonmetal'
            ? 'bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-950'
            : el.category === 'metalloid'
              ? 'bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-950'
              : 'bg-sky-50/80 hover:bg-sky-100 border-sky-200 text-slate-900';

      cells.push(
        <button
          key={`el-${el.z}`}
          type="button"
          onClick={(ev) => {
            assignPeriodicElementToAtomSim(el.z, ev.shiftKey);
          }}
          title={`${el.nameEl} (${el.symbol}) — Ατομικός Z=${el.z}, Μαζικός A=${el.a}, Στιβάδες: ${el.shells.join('-')}`}
          style={{
            height: `${cellH}px`,
            padding: `${cellPad}px`,
          }}
          className={`rounded-lg border flex flex-col justify-between transition cursor-pointer ${catStyle} ${
            isSelectedZ ? 'ring-2 ring-indigo-600 bg-indigo-100/90 font-extrabold shadow-xs' : ''
          }`}
        >
          <div className="w-full flex items-center justify-center gap-1 my-auto">
            <div
              className="flex flex-col items-end justify-center leading-none tracking-tight shrink-0 select-none"
              style={{
                fontSize: `${Math.max(6.0, 6.8 * ptScale).toFixed(1)}px`,
                gap: `${Math.max(2.5, 3.8 * ptScale).toFixed(1)}px`,
              }}
            >
              <span className="text-slate-500 font-medium" title={`Μαζικός Αριθμός A: ${el.a}`}>
                {el.a}
              </span>
              <span className="text-indigo-700 font-bold" title={`Ατομικός Αριθμός Z: ${el.z}`}>
                {el.z}
              </span>
            </div>
            <div
              className="font-bold leading-none tracking-tight text-center transform scale-y-[1.08] inline-block origin-center"
              style={{
                fontSize: `${Math.max(
                  14.5,
                  (el.symbol.length === 1 ? 22.5 : 20.0) * ptScale
                ).toFixed(1)}px`,
              }}
            >
              {el.symbol}
            </div>
          </div>
          <div
            className="font-semibold leading-tight truncate w-full text-center opacity-95 tracking-tight"
            style={{
              fontSize: `${Math.max(
                7.0,
                (el.nameEl.length > 7 ? 7.6 : 8.8) * ptScale
              ).toFixed(1)}px`,
            }}
          >
            {el.nameEl}
          </div>
        </button>
      );
    }
  }

  return (
    <div
      data-ui-panel="true"
      data-popover-panel="periodic-table"
      style={{
        left: pos.x,
        top: pos.y,
        width: `${width}px`,
        maxWidth: '98vw',
        maxHeight: '92vh',
        padding: `${Math.round(12 * ptScale)}px`,
        touchAction: 'none',
      }}
      onPointerDown={(e) => {
        e.stopPropagation();
        const targetEl = e.target as HTMLElement;
        if (targetEl.closest('button') || targetEl.closest('[data-pt-resize="true"]')) {
          return;
        }
        e.currentTarget.setPointerCapture(e.pointerId);
        dragRef.current = {
          startX: e.clientX,
          startY: e.clientY,
          origX: pos.x,
          origY: pos.y,
        };
      }}
      onPointerMove={(e) => {
        const drag = dragRef.current;
        if (!drag) return;
        const nextX = Math.max(
          8,
          Math.min(window.innerWidth - 260, drag.origX + (e.clientX - drag.startX))
        );
        const minTop = getStickyNavBottom();
        const nextY = Math.max(
          minTop,
          Math.min(window.innerHeight - 100, drag.origY + (e.clientY - drag.startY))
        );
        setPos({ x: nextX, y: nextY });
      }}
      onPointerUp={() => {
        dragRef.current = null;
      }}
      onPointerCancel={() => {
        dragRef.current = null;
      }}
      onWheel={(e) => e.stopPropagation()}
      className="fixed z-[100012] overflow-auto rounded-2xl ipados-liquid-glass bg-[#fdfbf7]/38 backdrop-blur-2xl backdrop-saturate-200 border border-white/85 shadow-[0_16px_40px_-8px_rgba(0,0,0,0.14),0_4px_16px_-2px_rgba(0,0,0,0.05),inset_0_1px_1px_rgba(255,255,255,0.95)] ring-1 ring-black/5 text-[#2c3e50] select-none cursor-grab active:cursor-grabbing"
      title="Σύρε από οποιοδήποτε σημείο για μετακίνηση ή από τις γωνίες για αυξομείωση μεγέθους"
    >
      {/* 4 Γωνίες Αυξομείωσης Μεγέθους */}
      <div
        data-pt-resize="true"
        onPointerDown={(e) => startCornerResize(e, 'nw')}
        onPointerMove={moveCornerResize}
        onPointerUp={endCornerResize}
        onPointerCancel={endCornerResize}
        className="absolute top-0 left-0 w-4 h-4 cursor-nwse-resize z-20"
        title="Σύρε τη γωνία για αυξομείωση μεγέθους"
      />
      <div
        data-pt-resize="true"
        onPointerDown={(e) => startCornerResize(e, 'ne')}
        onPointerMove={moveCornerResize}
        onPointerUp={endCornerResize}
        onPointerCancel={endCornerResize}
        className="absolute top-0 right-0 w-4 h-4 cursor-nesw-resize z-20"
        title="Σύρε τη γωνία για αυξομείωση μεγέθους"
      />
      <div
        data-pt-resize="true"
        onPointerDown={(e) => startCornerResize(e, 'sw')}
        onPointerMove={moveCornerResize}
        onPointerUp={endCornerResize}
        onPointerCancel={endCornerResize}
        className="absolute bottom-0 left-0 w-4 h-4 cursor-nesw-resize z-20"
        title="Σύρε τη γωνία για αυξομείωση μεγέθους"
      />
      <div
        data-pt-resize="true"
        onPointerDown={(e) => startCornerResize(e, 'se')}
        onPointerMove={moveCornerResize}
        onPointerUp={endCornerResize}
        onPointerCancel={endCornerResize}
        className="absolute bottom-0 right-0 w-5 h-5 cursor-nwse-resize z-20 flex items-end justify-end pr-1 pb-1 text-[#64748b] hover:text-[#234978]"
        title="Σύρε τη γωνία για αυξομείωση μεγέθους"
      >
        <svg width="10" height="10" viewBox="0 0 10 10" className="pointer-events-none">
          <line x1="9" y1="2" x2="2" y2="9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="9" y1="6" x2="6" y2="9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </div>

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2.5 border-b border-[#dfd8cb]">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-lg bg-[#234978] text-white flex items-center justify-center text-xs font-bold">
            ⚛️
          </span>
          <span
            className="font-extrabold text-[#234978]"
            style={{ fontSize: `${(12 * Math.max(1, ptScale * 0.92)).toFixed(1)}px` }}
          >
            Περιοδικός Πίνακας Στοιχείων
          </span>
          <span
            className="text-[#64748b] font-semibold"
            style={{ fontSize: `${(10 * Math.max(1, ptScale * 0.9)).toFixed(1)}px` }}
          >
            (Κλικ = ενημέρωση επιλεγμένου ατόμου • Shift+Κλικ = προσθήκη δίπλα)
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg hover:bg-[#efebe3] text-[#64748b] hover:text-[#2c3e50] cursor-pointer transition"
          title="Κλείσιμο Περιοδικού Πίνακα"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* 18-Column Responsive Grid for Periods 1 to 6 */}
      <div
        className="grid"
        style={{
          gap: `${gridGap}px`,
          gridTemplateColumns: 'repeat(18, minmax(0, 1fr))',
        }}
      >
        {cells}
      </div>
    </div>
  );
};

export const PeriodicTableWindow = React.memo(PeriodicTableWindowInner);
