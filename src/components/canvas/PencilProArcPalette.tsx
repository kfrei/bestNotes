import React, { useState } from 'react';
import { Eraser, Highlighter, Lasso, Pen, Radio, Undo2 } from 'lucide-react';
import type { ToolType } from '../../types/note';

export interface PencilProArcPaletteProps {
  x: number;
  y: number;
  pageWidth: number;
  pageHeight: number;
  activeTool: ToolType;
  setActiveTool: (tool: ToolType) => void;
  strokeColor: string;
  applyColorToSelection: (color: string) => void;
  colorSlots: string[];
  highlighterColorSlots: readonly string[];
  strokeWidth?: number;
  setStrokeWidth?: (w: number) => void;
  widthSlots?: number[];
  onUndo: () => void;
  onClose: () => void;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

/**
 * Generates an SVG path for a curved annular arc band (rounded ends)
 * matching the native Apple Pencil Pro radial squeeze palette geometry.
 */
function buildCurvedBandPath(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startDeg: number,
  endDeg: number,
  cornerR = 11
): string {
  const outerStart = polarToCartesian(cx, cy, rOuter, startDeg);
  const outerEnd = polarToCartesian(cx, cy, rOuter, endDeg);
  const innerEnd = polarToCartesian(cx, cy, rInner, endDeg);
  const innerStart = polarToCartesian(cx, cy, rInner, startDeg);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;

  // Approximate smooth rounded caps using quadratic curves at the 4 corners
  const midR = (rInner + rOuter) / 2;
  const angPadOuter = (cornerR / rOuter) * (180 / Math.PI);
  const angPadInner = (cornerR / rInner) * (180 / Math.PI);

  const oS = polarToCartesian(cx, cy, rOuter, startDeg + angPadOuter);
  const oE = polarToCartesian(cx, cy, rOuter, endDeg - angPadOuter);
  const iE = polarToCartesian(cx, cy, rInner, endDeg - angPadInner);
  const iS = polarToCartesian(cx, cy, rInner, startDeg + angPadInner);

  const endMidOuter = polarToCartesian(cx, cy, midR + (rOuter - rInner) * 0.16, endDeg);
  const endMidInner = polarToCartesian(cx, cy, midR - (rOuter - rInner) * 0.16, endDeg);
  const startMidInner = polarToCartesian(cx, cy, midR - (rOuter - rInner) * 0.16, startDeg);
  const startMidOuter = polarToCartesian(cx, cy, midR + (rOuter - rInner) * 0.16, startDeg);

  return [
    `M ${oS.x.toFixed(2)} ${oS.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${oE.x.toFixed(2)} ${oE.y.toFixed(2)}`,
    `Q ${outerEnd.x.toFixed(2)} ${outerEnd.y.toFixed(2)} ${endMidOuter.x.toFixed(2)} ${endMidOuter.y.toFixed(2)}`,
    `L ${endMidInner.x.toFixed(2)} ${endMidInner.y.toFixed(2)}`,
    `Q ${innerEnd.x.toFixed(2)} ${innerEnd.y.toFixed(2)} ${iE.x.toFixed(2)} ${iE.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${iS.x.toFixed(2)} ${iS.y.toFixed(2)}`,
    `Q ${innerStart.x.toFixed(2)} ${innerStart.y.toFixed(2)} ${startMidInner.x.toFixed(2)} ${startMidInner.y.toFixed(2)}`,
    `L ${startMidOuter.x.toFixed(2)} ${startMidOuter.y.toFixed(2)}`,
    `Q ${outerStart.x.toFixed(2)} ${outerStart.y.toFixed(2)} ${oS.x.toFixed(2)} ${oS.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export const PencilProArcPalette: React.FC<PencilProArcPaletteProps> = ({
  x,
  y,
  pageWidth,
  pageHeight,
  activeTool,
  setActiveTool,
  strokeColor,
  applyColorToSelection,
  colorSlots,
  highlighterColorSlots,
  strokeWidth = 2.0,
  setStrokeWidth,
  widthSlots = [2.0, 3.5, 6.5],
  onUndo,
  onClose,
}) => {
  const [outerTray, setOuterTray] = useState<'colors' | 'widths' | null>('colors');

  // Polar canvas box centered on the Apple Pencil hover/squeeze point
  const BOX_W = 390;
  const BOX_H = 390;
  const CX = 195;
  const CY = 215;

  const R_MAIN_IN = 90;
  const R_MAIN_OUT = 136;
  const R_MAIN_MID = (R_MAIN_IN + R_MAIN_OUT) / 2; // 113

  const R_SUB_IN = 144;
  const R_SUB_OUT = 186;
  const R_SUB_MID = (R_SUB_IN + R_SUB_OUT) / 2; // 165

  // Main arc spans from 166° (lower-left) clockwise through 270° (top) to 322° (upper-right)
  const MAIN_START = 164;
  const MAIN_END = 324;

  const toolAngles = [174, 194, 214, 234, 254, 274, 294, 314];
  const dividerAngles = [184, 284];

  const activeColors = (activeTool === 'highlighter' ? highlighterColorSlots : colorSlots).slice(0, 6);
  const colorAngles = [254, 268, 282, 296, 310, 324];
  const widthAngles = [276, 294, 312];

  const mainArcPath = buildCurvedBandPath(CX, CY, R_MAIN_IN, R_MAIN_OUT, MAIN_START, MAIN_END, 12);
  const subArcPath =
    outerTray === 'colors'
      ? buildCurvedBandPath(CX, CY, R_SUB_IN, R_SUB_OUT, 245, 333, 11)
      : outerTray === 'widths'
        ? buildCurvedBandPath(CX, CY, R_SUB_IN, R_SUB_OUT, 266, 322, 11)
        : null;

  // Clamp inside page bounds so the curved arc never clips outside the paper
  const clampedX = Math.max(150, Math.min(pageWidth - 190, x));
  const clampedY = Math.max(195, Math.min(pageHeight - 85, y));

  const mainItems: Array<{
    key: string;
    angle: number;
    title: string;
    active: boolean;
    onClick: () => void;
    content: React.ReactNode;
  }> = [
    {
      key: 'undo',
      angle: toolAngles[0],
      title: 'Αναίρεση (Undo)',
      active: false,
      onClick: () => {
        onUndo();
        onClose();
      },
      content: <Undo2 className="w-[17px] h-[17px]" strokeWidth={2.1} />,
    },
    {
      key: 'laser',
      angle: toolAngles[1],
      title: 'Laser',
      active: activeTool === 'laser',
      onClick: () => {
        setActiveTool('laser');
        onClose();
      },
      content: <Radio className="w-[17px] h-[17px]" strokeWidth={2.1} />,
    },
    {
      key: 'pen',
      angle: toolAngles[2],
      title: 'Πένα',
      active: activeTool === 'pen',
      onClick: () => {
        setActiveTool('pen');
        onClose();
      },
      content: <Pen className="w-[17px] h-[17px]" strokeWidth={2.1} />,
    },
    {
      key: 'eraser',
      angle: toolAngles[3],
      title: 'Σβήστρα',
      active: activeTool === 'eraser',
      onClick: () => {
        setActiveTool('eraser');
        onClose();
      },
      content: <Eraser className="w-[17px] h-[17px]" strokeWidth={2.1} />,
    },
    {
      key: 'highlighter',
      angle: toolAngles[4],
      title: 'Μαρκαδόρος',
      active: activeTool === 'highlighter',
      onClick: () => {
        setActiveTool('highlighter');
        onClose();
      },
      content: <Highlighter className="w-[17px] h-[17px]" strokeWidth={2.1} />,
    },
    {
      key: 'lasso',
      angle: toolAngles[5],
      title: 'Λάσο Επιλογής',
      active: activeTool === 'lasso',
      onClick: () => {
        setActiveTool('lasso');
        onClose();
      },
      content: <Lasso className="w-[17px] h-[17px]" strokeWidth={2.1} />,
    },
    {
      key: 'widths',
      angle: toolAngles[6],
      title: 'Πάχος Μύτης',
      active: outerTray === 'widths',
      onClick: () => setOuterTray((prev) => (prev === 'widths' ? null : 'widths')),
      content: (
        <span className="flex flex-col items-center justify-center gap-[3.5px] w-[16px]">
          <span className="w-full h-[1.4px] rounded-full bg-current opacity-85" />
          <span className="w-full h-[2.2px] rounded-full bg-current opacity-95" />
          <span className="w-full h-[3.2px] rounded-full bg-current" />
        </span>
      ),
    },
    {
      key: 'color',
      angle: toolAngles[7],
      title: 'Χρώματα',
      active: outerTray === 'colors',
      onClick: () => setOuterTray((prev) => (prev === 'colors' ? null : 'colors')),
      content: (
        <span
          className="w-[19px] h-[19px] rounded-full border-2 border-white shadow-sm ring-1 ring-[#1b2a4a]/25"
          style={{ backgroundColor: strokeColor }}
        />
      ),
    },
  ];

  return (
    <div
      data-ui-panel="true"
      onPointerDown={(ev) => ev.stopPropagation()}
      onMouseDown={(ev) => ev.stopPropagation()}
      style={{
        left: clampedX - CX,
        top: clampedY - CY,
        width: BOX_W,
        height: BOX_H,
        touchAction: 'manipulation',
      }}
      className="absolute z-50 pointer-events-none select-none bn-pencil-arc-pop"
    >
      {/* Warm Beige Liquid Glass Curved Arcs (SVG Layer) */}
      <svg
        width={BOX_W}
        height={BOX_H}
        viewBox={`0 0 ${BOX_W} ${BOX_H}`}
        className="absolute inset-0 overflow-visible"
      >
        <defs>
          <linearGradient id="bnArcBeigeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fdfaf3" stopOpacity="0.97" />
            <stop offset="100%" stopColor="#f3ecde" stopOpacity="0.96" />
          </linearGradient>
          <filter id="bnArcShadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="8" stdDeviation="9" floodColor="#1b2a4a" floodOpacity="0.16" />
            <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#1b2a4a" floodOpacity="0.08" />
          </filter>
        </defs>

        {/* Outer Color / Width Sub-Arc */}
        {subArcPath && (
          <path
            d={subArcPath}
            fill="url(#bnArcBeigeGrad)"
            stroke="#d7cdbc"
            strokeWidth="1.25"
            filter="url(#bnArcShadow)"
            className="pointer-events-auto"
          />
        )}

        {/* Main Tool Arc */}
        <path
          d={mainArcPath}
          fill="url(#bnArcBeigeGrad)"
          stroke="#d7cdbc"
          strokeWidth="1.25"
          filter="url(#bnArcShadow)"
          className="pointer-events-auto"
        />

        {/* Subtle radial dividers (matching Apple Pencil Pro menu) */}
        {dividerAngles.map((deg) => {
          const p1 = polarToCartesian(CX, CY, R_MAIN_IN + 7, deg);
          const p2 = polarToCartesian(CX, CY, R_MAIN_OUT - 7, deg);
          return (
            <line
              key={`div-${deg}`}
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              stroke="#d8cebe"
              strokeWidth="1"
              strokeLinecap="round"
            />
          );
        })}
      </svg>

      {/* Main Arc Interactive Tool Buttons */}
      {mainItems.map((item) => {
        const pt = polarToCartesian(CX, CY, R_MAIN_MID, item.angle);
        return (
          <button
            key={item.key}
            type="button"
            title={item.title}
            onClick={item.onClick}
            style={{
              left: pt.x,
              top: pt.y,
            }}
            className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 w-[34px] h-[34px] rounded-lg flex items-center justify-center transition-transform duration-100 active:scale-90 cursor-pointer ${
              item.active
                ? 'bg-[#234978] text-white shadow-sm'
                : 'text-[#1b2a4a] hover:bg-[#e9e1d2]/85'
            }`}
          >
            {item.content}
          </button>
        );
      })}

      {/* Outer Arc: Colors */}
      {outerTray === 'colors' &&
        activeColors.map((c, idx) => {
          const deg = colorAngles[idx];
          if (typeof deg !== 'number') return null;
          const pt = polarToCartesian(CX, CY, R_SUB_MID, deg);
          const isSelected = strokeColor.toLowerCase() === c.toLowerCase();
          return (
            <button
              key={`arc-color-${c}-${idx}`}
              type="button"
              title={`Χρώμα ${c}`}
              onClick={() => {
                applyColorToSelection(c);
                if (activeTool === 'eraser') setActiveTool('pen');
                onClose();
              }}
              style={{
                left: pt.x,
                top: pt.y,
              }}
              className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 w-[30px] h-[30px] rounded-full flex items-center justify-center transition-transform duration-100 active:scale-90 cursor-pointer ${
                isSelected ? 'bg-[#e6decb] ring-1 ring-[#234978]/35' : 'hover:bg-[#ece4d5]/80'
              }`}
            >
              <span
                className={`w-[19px] h-[19px] rounded-full border-2 shadow-2xs transition-transform ${
                  isSelected ? 'border-white scale-110 ring-2 ring-[#234978]' : 'border-white/90'
                }`}
                style={{ backgroundColor: c }}
              />
            </button>
          );
        })}

      {/* Outer Arc: Stroke Widths */}
      {outerTray === 'widths' &&
        widthSlots.slice(0, 3).map((wVal, idx) => {
          const deg = widthAngles[idx];
          if (typeof deg !== 'number') return null;
          const pt = polarToCartesian(CX, CY, R_SUB_MID, deg);
          const isSelected = Math.abs(strokeWidth - wVal) < 0.35;
          const dotPx = idx === 0 ? 7 : idx === 1 ? 11 : 16;
          return (
            <button
              key={`arc-width-${wVal}-${idx}`}
              type="button"
              title={`Πάχος ${wVal}px`}
              onClick={() => {
                setStrokeWidth?.(wVal);
                if (activeTool === 'eraser') setActiveTool('pen');
                onClose();
              }}
              style={{
                left: pt.x,
                top: pt.y,
              }}
              className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 w-[32px] h-[32px] rounded-lg flex items-center justify-center transition-transform duration-100 active:scale-90 cursor-pointer ${
                isSelected
                  ? 'bg-[#234978] text-white shadow-sm'
                  : 'text-[#1b2a4a] hover:bg-[#e9e1d2]/85'
              }`}
            >
              <span
                className="rounded-full bg-current"
                style={{ width: dotPx, height: dotPx }}
              />
            </button>
          );
        })}
    </div>
  );
};
