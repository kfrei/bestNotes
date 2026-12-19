import React, { useEffect, useRef, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import {
  getPageLogicalHeight,
  getPageLogicalWidth,
  type NotePage,
  type Notebook,
} from '../../types/note';
import { drawPaperBackground } from '../../canvas-tools/renderer/drawPaperBackground';
import { renderStrokeOnContext } from '../../canvas-tools/renderer/drawStrokeOnContext';

interface SplitSecondaryPageCanvasProps {
  page: NotePage;
  pageIndex: number;
  zoom: number;
  onActivateAtPage: (pageIndex: number) => void;
}

const SplitSecondaryPageCanvas: React.FC<SplitSecondaryPageCanvasProps> = React.memo(
  ({ page, pageIndex, zoom, onActivateAtPage }) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const logicalW = getPageLogicalWidth(page);
    const logicalH = getPageLogicalHeight(page);

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const scale = Math.min(1.25, Math.max(0.55, zoom));
      const targetW = Math.max(1, Math.round(logicalW * scale * dpr));
      const targetH = Math.max(1, Math.round(logicalH * scale * dpr));

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      let cancelled = false;

      const drawAll = (bgImg?: HTMLImageElement | null, loadedImages?: Map<string, HTMLImageElement>) => {
        if (cancelled) return;
        ctx.save();
        ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
        drawPaperBackground(ctx, logicalW, logicalH, page.template || 'grid', page.paperColor);

        if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
          ctx.drawImage(bgImg, 0, 0, logicalW, logicalH);
        }

        const hiddenLayers = new Set(
          (page.layers || []).filter((l) => l.visible === false).map((l) => l.id)
        );

        // Draw page images
        for (const im of page.images || []) {
          if (im.layerId && hiddenLayers.has(im.layerId)) continue;
          const el = loadedImages?.get(im.id);
          if (el && el.complete && el.naturalWidth > 0) {
            ctx.save();
            ctx.drawImage(el, im.x, im.y, im.width, im.height);
            ctx.restore();
          }
        }

        // Draw strokes & shapes
        const visibleStrokes = (page.strokes || []).filter(
          (s) => !s.layerId || !hiddenLayers.has(s.layerId)
        );
        for (const s of visibleStrokes) {
          try {
            renderStrokeOnContext(ctx, s, false, undefined, visibleStrokes);
          } catch {
            // ignore individual stroke error
          }
        }

        // Draw texts (lightweight native canvas preview)
        for (const tb of page.texts || []) {
          if (tb.layerId && hiddenLayers.has(tb.layerId)) continue;
          const rawText = (tb.text || tb.latex || '').trim();
          if (!rawText) continue;
          ctx.save();
          const fontSize = Math.max(10, Number(tb.fontSize) || 18);
          const fontWeight = tb.bold ? '700' : '400';
          const fontFamily = tb.fontFamily || 'sans-serif';
          ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
          ctx.fillStyle = tb.color || '#1e293b';
          ctx.textBaseline = 'top';
          const lines = rawText.split('\n');
          const lineH = fontSize * 1.32;
          lines.forEach((ln, idx) => {
            ctx.fillText(ln, tb.x, tb.y + idx * lineH, tb.boxWidth || logicalW - tb.x - 16);
          });
          ctx.restore();
        }

        ctx.restore();
      };

      // Draw synchronously right away for instant frame-0 feedback
      drawAll();

      // Async load background image & embedded images if present
      const bgUrl = page.backgroundDataUrl;
      const pageImgs = (page.images || []).filter((im) => Boolean(im.dataUrl));
      if (bgUrl || pageImgs.length > 0) {
        const loadedMap = new Map<string, HTMLImageElement>();
        let loadedBg: HTMLImageElement | null = null;
        let pending = (bgUrl ? 1 : 0) + pageImgs.length;
        const onOneDone = () => {
          pending -= 1;
          if (pending <= 0 && !cancelled) {
            drawAll(loadedBg, loadedMap);
          }
        };
        if (bgUrl) {
          const img = new Image();
          img.onload = () => { loadedBg = img; onOneDone(); };
          img.onerror = onOneDone;
          img.src = bgUrl;
        }
        for (const im of pageImgs) {
          const img = new Image();
          img.onload = () => { loadedMap.set(im.id, img); onOneDone(); };
          img.onerror = onOneDone;
          img.src = im.dataUrl;
        }
      }

      return () => {
        cancelled = true;
      };
    }, [page, logicalW, logicalH, zoom]);

    const displayW = Math.round(logicalW * zoom);
    const displayH = Math.round(logicalH * zoom);

    return (
      <div
        onPointerDown={() => onActivateAtPage(pageIndex)}
        style={{ width: `${displayW}px`, height: `${displayH}px` }}
        className="relative mx-auto rounded-sm shadow-[0_6px_22px_-8px_rgba(15,23,42,0.22)] border border-[#dfd8cb] bg-white overflow-hidden shrink-0 cursor-pointer hover:ring-2 hover:ring-[#1b2a4a]/45 transition"
      >
        <canvas
          ref={canvasRef}
          style={{ width: `${displayW}px`, height: `${displayH}px` }}
          className="block"
        />
        {(page.worksheetBlocks?.length || 0) > 0 && (
          <div className="absolute top-2 right-2 px-2 py-0.5 rounded-[5px] bg-[#1b2a4a]/80 text-white text-[10px] font-bold pointer-events-none">
            Φύλλο Εργασίας ({page.worksheetBlocks!.length})
          </div>
        )}
        <div className="absolute bottom-1.5 right-2 px-1.5 py-0.5 rounded-[5px] bg-slate-900/55 text-white text-[10px] font-bold pointer-events-none">
          {pageIndex + 1}
        </div>
      </div>
    );
  }
);

export interface SplitSecondaryDocumentPaneProps {
  notebook: Notebook;
  initialScrollTop?: number;
  onScrollChange?: (scrollTop: number) => void;
  onActivate: (pageIndex?: number) => void;
  onCloseSplit: () => void;
}

/**
 * Independently scrollable & zoomable companion document pane in Split View.
 * Clicking or touching anywhere on any page immediately switches active focus to this document
 * so the full 120Hz Editor canvas & shared toolbar seamlessly operate on it.
 */
export const SplitSecondaryDocumentPane: React.FC<SplitSecondaryDocumentPaneProps> = ({
  notebook,
  initialScrollTop = 0,
  onScrollChange,
  onActivate,
  onCloseSplit,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [paneZoom, setPaneZoom] = useState<number>(0.72);
  const [visiblePageNum, setVisiblePageNum] = useState<number>(1);

  // Fit width automatically on mount / container resize
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const firstPage = notebook.pages[0];
    const baseW = firstPage ? getPageLogicalWidth(firstPage) : 794;
    const computeFit = () => {
      const avail = Math.max(240, el.clientWidth - 36);
      const fit = Math.max(0.35, Math.min(1.15, avail / baseW));
      setPaneZoom(Number(fit.toFixed(2)));
    };
    computeFit();
    const ro = new ResizeObserver(computeFit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [notebook.id]);

  // Restore saved scroll position when this notebook transitions to secondary pane
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (el && initialScrollTop > 0) {
      el.scrollTop = initialScrollTop;
    }
  }, [notebook.id, initialScrollTop]);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    onScrollChange?.(el.scrollTop);
    const total = Math.max(1, notebook.pages.length);
    const avgPageH = Math.max(200, el.scrollHeight / total);
    const idx = Math.min(total, Math.max(1, Math.floor((el.scrollTop + avgPageH * 0.35) / avgPageH) + 1));
    setVisiblePageNum(idx);
  };

  return (
    <div className="flex flex-col h-full min-w-0 bg-[#eef1f6] border border-transparent">
      {/* Compact Warm Glass Header */}
      <div
        onClick={() => onActivate(visiblePageNum - 1)}
        className="h-9 px-2.5 bg-[#f7f5f0]/90 border-b border-[#dfd8cb] flex items-center justify-between gap-2 shrink-0 cursor-pointer hover:bg-[#f1ede4] transition"
      >
        <div className="min-w-0 flex items-center gap-1.5">
          <span className="text-xs font-extrabold text-[#1b2a4a] truncate">
            {notebook.title || 'Χωρίς τίτλο'}
          </span>
          <span className="text-[10.5px] font-semibold text-slate-500 shrink-0">
            ({visiblePageNum}/{notebook.pages.length})
          </span>
        </div>

        <div
          className="flex items-center gap-1 shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => setPaneZoom((z) => Math.max(0.35, Number((z - 0.1).toFixed(2))))}
            title="Σμίκρυνση"
            className="p-1 rounded-lg hover:bg-black/5 text-slate-600 cursor-pointer"
          >
            <Minus className="w-3 h-3" />
          </button>
          <span className="text-[10.5px] font-bold text-slate-600 tabular-nums w-9 text-center">
            {Math.round(paneZoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setPaneZoom((z) => Math.min(1.6, Number((z + 0.1).toFixed(2))))}
            title="Μεγέθυνση"
            className="p-1 rounded-lg hover:bg-black/5 text-slate-600 cursor-pointer"
          >
            <Plus className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={onCloseSplit}
            title="Κλείσιμο Διπλής Προβολής"
            className="ml-1 p-1 rounded-lg hover:bg-rose-100 text-slate-500 hover:text-rose-700 transition cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Independent Scrollable Page Stack */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto overflow-x-auto px-3 pt-4 pb-16 space-y-5"
      >
        {notebook.pages.map((page, idx) => (
          <SplitSecondaryPageCanvas
            key={page.id || idx}
            page={page}
            pageIndex={idx}
            zoom={paneZoom}
            onActivateAtPage={(pIdx) => onActivate(pIdx)}
          />
        ))}
      </div>
    </div>
  );
};
