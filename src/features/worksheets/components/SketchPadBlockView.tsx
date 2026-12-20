import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Eraser, PenTool, RotateCcw, Trash2 } from 'lucide-react';
import type { SketchPadStroke, SketchPadWorksheetBlock } from '../types';
import { resolveWorksheetFontStyle } from './WorksheetTypographyPopover';
import { setWorksheetBlockStatus } from '../worksheetIndexUtils';

export interface SketchPadBlockViewProps {
  block: SketchPadWorksheetBlock;
  locale: 'el' | 'en';
  isStudentMode: boolean;
  onUpdateBlock: (next: SketchPadWorksheetBlock, recordUndo: boolean) => void;
}

const INK_COLORS = [
  { hex: '#1b2a4a', label: 'Ναυτικό Μπλε' },
  { hex: '#dc2626', label: 'Κόκκινο' },
  { hex: '#0f766e', label: 'Πράσινο' },
  { hex: '#d97706', label: 'Πορτοκαλί' },
];

export const SketchPadBlockView: React.FC<SketchPadBlockViewProps> = ({
  block,
  locale,
  isStudentMode,
  onUpdateBlock,
}) => {
  const isEl = locale === 'el';
  const fontStyle = resolveWorksheetFontStyle(block.fontFamily, block.isBold ?? false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const currentStrokeRef = useRef<SketchPadStroke | null>(null);

  const [tool, setTool] = useState<'pen' | 'eraser'>('pen');
  const [color, setColor] = useState('#1b2a4a');
  const [width, setWidth] = useState(2.5);
  // Student strokes stay local in student session; teacher strokes persist in block.strokes
  const [studentStrokes, setStudentStrokes] = useState<SketchPadStroke[]>([]);

  const teacherStrokes = block.strokes || [];
  const allStrokes = isStudentMode
    ? [...teacherStrokes, ...studentStrokes]
    : teacherStrokes;

  const canvasHeight = Math.max(150, Math.min(480, block.canvasHeight || 220));
  const gridStyle = block.gridStyle || 'dots';

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(200, Math.round(rect.width));
    const h = canvasHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    // Subtle paper background + optional grid/dots
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    if (gridStyle === 'dots') {
      ctx.fillStyle = '#d6cfc0';
      for (let gx = 18; gx < w; gx += 20) {
        for (let gy = 18; gy < h; gy += 20) {
          ctx.fillRect(gx, gy, 1.5, 1.5);
        }
      }
    } else if (gridStyle === 'grid') {
      ctx.strokeStyle = '#ece7dc';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let gx = 20; gx < w; gx += 20) {
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
      }
      for (let gy = 20; gy < h; gy += 20) {
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
      }
      ctx.stroke();
    }

    const drawStroke = (s: SketchPadStroke) => {
      if (s.points.length === 0) return;
      ctx.save();
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(s.points[0].x * w, s.points[0].y * h);
      for (let i = 1; i < s.points.length; i++) {
        ctx.lineTo(s.points[i].x * w, s.points[i].y * h);
      }
      if (s.points.length === 1) {
        ctx.lineTo(s.points[0].x * w + 0.5, s.points[0].y * h + 0.5);
      }
      ctx.stroke();
      ctx.restore();
    };

    for (const s of allStrokes) drawStroke(s);
    if (currentStrokeRef.current) drawStroke(currentStrokeRef.current);
    ctx.restore();
  }, [allStrokes, canvasHeight, gridStyle]);

  useEffect(() => {
    redraw();
    const onResize = () => redraw();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [redraw]);

  const getNormPt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width))),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height))),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getNormPt(e);

    if (tool === 'eraser') {
      // Remove any stroke within small radius
      const hitRadius = 0.035;
      const hitTest = (s: SketchPadStroke) =>
        s.points.some((p) => Math.hypot(p.x - pt.x, p.y - pt.y) < hitRadius);
      if (isStudentMode) {
        setStudentStrokes((prev) => prev.filter((s) => !hitTest(s)));
      } else {
        const next = teacherStrokes.filter((s) => !hitTest(s));
        if (next.length !== teacherStrokes.length) {
          onUpdateBlock({ ...block, strokes: next }, true);
        }
      }
      return;
    }

    drawingRef.current = true;
    currentStrokeRef.current = {
      color,
      width,
      points: [pt],
    };
    redraw();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !currentStrokeRef.current) return;
    e.stopPropagation();
    const pt = getNormPt(e);
    const pts = currentStrokeRef.current.points;
    const last = pts[pts.length - 1];
    if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) > 0.004) {
      pts.push(pt);
      redraw();
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !currentStrokeRef.current) return;
    e.stopPropagation();
    drawingRef.current = false;
    const finished = currentStrokeRef.current;
    currentStrokeRef.current = null;
    if (finished.points.length > 0) {
      if (isStudentMode) {
        setStudentStrokes((prev) => [...prev, finished]);
        setWorksheetBlockStatus(block.id, 'correct');
      } else {
        onUpdateBlock({ ...block, strokes: [...teacherStrokes, finished] }, true);
      }
    }
  };

  const handleUndoStroke = () => {
    if (isStudentMode) {
      setStudentStrokes((prev) => prev.slice(0, -1));
    } else if (teacherStrokes.length > 0) {
      onUpdateBlock({ ...block, strokes: teacherStrokes.slice(0, -1) }, true);
    }
  };

  const handleClearStrokes = () => {
    if (isStudentMode) {
      setStudentStrokes([]);
      setWorksheetBlockStatus(block.id, 'pending');
    } else if (teacherStrokes.length > 0) {
      onUpdateBlock({ ...block, strokes: [] }, true);
    }
  };

  const stopDrag = (e: React.PointerEvent | React.MouseEvent) => e.stopPropagation();

  return (
    <div onPointerDown={stopDrag} className="space-y-2" style={fontStyle}>
      {/* Prompt */}
      {isStudentMode ? (
        block.prompt?.trim() ? (
          <div className="text-[13px] font-semibold text-[#1b2a4a]">{block.prompt}</div>
        ) : null
      ) : (
        <input
          type="text"
          value={block.prompt || ''}
          onChange={(e) => onUpdateBlock({ ...block, prompt: e.target.value }, false)}
          onBlur={() => onUpdateBlock({ ...block }, true)}
          placeholder={
            isEl
              ? 'Οδηγία σχεδίασης για τον μαθητή...'
              : 'Drawing instruction for the student...'
          }
          className="w-full px-2.5 py-1.5 rounded-lg border border-[#dfd8cb] bg-white text-[12.5px] font-semibold text-[#1b2a4a] focus:outline-none focus:border-[#234978]"
        />
      )}

      {/* Compact Liquid Glass Drawing Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 px-2 py-1 rounded-lg bg-[#f7f5f0] border border-[#dfd8cb]">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setTool('pen')}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
              tool === 'pen'
                ? 'bg-[#1b2a4a] text-white'
                : 'bg-white text-[#475569] border border-[#dfd8cb] hover:text-[#1b2a4a]'
            }`}
          >
            <PenTool className="w-3 h-3" />
            <span>{isEl ? 'Πένα' : 'Pen'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTool('eraser')}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
              tool === 'eraser'
                ? 'bg-[#1b2a4a] text-white'
                : 'bg-white text-[#475569] border border-[#dfd8cb] hover:text-[#1b2a4a]'
            }`}
          >
            <Eraser className="w-3 h-3" />
            <span>{isEl ? 'Γόμα' : 'Eraser'}</span>
          </button>

          <div className="h-4 w-px bg-[#dfd8cb] mx-0.5" />

          {/* Ink color dots */}
          {INK_COLORS.map((c) => (
            <button
              key={c.hex}
              type="button"
              title={c.label}
              onClick={() => {
                setColor(c.hex);
                setTool('pen');
              }}
              style={{ backgroundColor: c.hex }}
              className={`w-4 h-4 rounded-full border-2 transition cursor-pointer ${
                color === c.hex && tool === 'pen'
                  ? 'border-[#1b2a4a] scale-110 ring-2 ring-[#234978]/30'
                  : 'border-white'
              }`}
            />
          ))}

          <div className="h-4 w-px bg-[#dfd8cb] mx-0.5" />

          {/* Thickness presets */}
          {[2, 3.5, 5].map((wVal, idx) => (
            <button
              key={wVal}
              type="button"
              onClick={() => {
                setWidth(wVal);
                setTool('pen');
              }}
              className={`px-1.5 py-0.5 rounded-[5px] text-[10px] font-bold border transition cursor-pointer ${
                width === wVal && tool === 'pen'
                  ? 'bg-[#234978] text-white border-[#234978]'
                  : 'bg-white text-[#64748b] border-[#dfd8cb]'
              }`}
            >
              {idx === 0 ? 'S' : idx === 1 ? 'M' : 'L'}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          {!isStudentMode && (
            <select
              value={gridStyle}
              onChange={(e) =>
                onUpdateBlock(
                  { ...block, gridStyle: e.target.value as 'blank' | 'dots' | 'grid' },
                  true
                )
              }
              className="px-1.5 py-0.5 rounded-md border border-[#dfd8cb] bg-white text-[10.5px] font-semibold text-[#1b2a4a]"
            >
              <option value="dots">{isEl ? 'Κουκκίδες' : 'Dots'}</option>
              <option value="grid">{isEl ? 'Τετραγωνάκια' : 'Grid'}</option>
              <option value="blank">{isEl ? 'Λευκό' : 'Blank'}</option>
            </select>
          )}
          <button
            type="button"
            onClick={handleUndoStroke}
            title={isEl ? 'Αναίρεση γραμμής' : 'Undo stroke'}
            className="p-1 rounded-md bg-white border border-[#dfd8cb] text-[#475569] hover:text-[#1b2a4a] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleClearStrokes}
            title={isEl ? 'Καθαρισμός' : 'Clear'}
            className="p-1 rounded-md bg-white border border-[#fecaca] text-[#b91c1c] hover:bg-[#fef2f2] cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Interactive Drawing Canvas */}
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{ height: `${canvasHeight}px`, touchAction: 'none' }}
        className="w-full rounded-xl border border-[#d6cfc0] bg-white cursor-crosshair block"
      />
    </div>
  );
};
