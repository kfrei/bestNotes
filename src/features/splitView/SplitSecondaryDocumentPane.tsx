import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import {
  getPageLogicalHeight,
  getPageLogicalWidth,
  type NotePage,
  type Notebook,
} from '../../types/note';
import { drawPaperBackground } from '../../canvas-tools/renderer/drawPaperBackground';
import { renderStrokeOnContext } from '../../canvas-tools/renderer/drawStrokeOnContext';
import { getActiveCanvasLocale } from '../../i18n/canvasLocale';
import { WorksheetBlockCard } from '../worksheets/components/WorksheetBlockCard';
import { computeNotebookWorksheetIndex } from '../worksheets/worksheetIndexUtils';

const EMPTY_TABLES_MAP = {};
const NOOP = () => {};

interface SplitSecondaryPageCanvasProps {
  notebook: Notebook;
  page: NotePage;
  pageIndex: number;
  zoom: number;
  blockAutoNumbers: Map<string, number>;
  onActivateAtPage: (pageIndex: number) => void;
}

const SplitSecondaryPageCanvas: React.FC<SplitSecondaryPageCanvasProps> = React.memo(
  ({ notebook, page, pageIndex, zoom, blockAutoNumbers, onActivateAtPage }) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const zoomRef = useRef<number>(zoom);
    zoomRef.current = zoom;

    const logicalW = getPageLogicalWidth(page);
    const logicalH = getPageLogicalHeight(page);
    const locale = getActiveCanvasLocale() === 'el' ? 'el' : 'en';

    const hiddenLayers = useMemo(
      () => new Set((page.layers || []).filter((l) => l.visible === false).map((l) => l.id)),
      [page.layers]
    );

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

      const drawAll = (
        bgImg?: HTMLImageElement | null,
        loadedImages?: Map<string, HTMLImageElement>
      ) => {
        if (cancelled) return;
        ctx.save();
        ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
        drawPaperBackground(ctx, logicalW, logicalH, page.template || 'grid', page.paperColor);

        if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
          ctx.drawImage(bgImg, 0, 0, logicalW, logicalH);
        }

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
          img.onload = () => {
            loadedBg = img;
            onOneDone();
          };
          img.onerror = onOneDone;
          img.src = bgUrl;
        }
        for (const im of pageImgs) {
          const img = new Image();
          img.onload = () => {
            loadedMap.set(im.id, img);
            onOneDone();
          };
          img.onerror = onOneDone;
          img.src = im.dataUrl;
        }
      }

      return () => {
        cancelled = true;
      };
    }, [page, logicalW, logicalH, zoom, hiddenLayers]);

    const displayW = Math.round(logicalW * zoom);
    const displayH = Math.round(logicalH * zoom);
    const visibleTexts = (page.texts || []).filter(
      (tb) => (!tb.layerId || !hiddenLayers.has(tb.layerId)) && (tb.text || tb.latex || '').trim().length > 0
    );
    const worksheetBlocks = page.worksheetBlocks || [];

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

        {/* Scaled Logical-Coordinate DOM Overlay: Real Wrapped Text Boxes + Full Worksheet Blocks */}
        {(visibleTexts.length > 0 || worksheetBlocks.length > 0) && (
          <div
            style={{
              width: `${logicalW}px`,
              height: `${logicalH}px`,
              transform: `scale(${zoom})`,
              transformOrigin: 'top left',
            }}
            className="absolute top-0 left-0 pointer-events-none select-none"
          >
            {visibleTexts.map((tb) => {
              const rawText = (tb.text || tb.latex || '').trim();
              const fontSize = Math.max(10, Number(tb.fontSize) || 18);
              const maxAvailW = Math.max(80, logicalW - tb.x - 16);
              const boxW = tb.boxWidth ? Math.min(tb.boxWidth, maxAvailW) : maxAvailW;
              return (
                <div
                  key={tb.id}
                  style={{
                    position: 'absolute',
                    left: `${tb.x}px`,
                    top: `${tb.y}px`,
                    width: `${boxW}px`,
                    fontSize: `${fontSize}px`,
                    fontFamily: tb.fontFamily || 'sans-serif',
                    fontWeight: tb.bold ? 700 : 400,
                    color: tb.color || '#1e293b',
                    textAlign: tb.textAlign || 'left',
                    lineHeight: tb.lineHeight || 1.32,
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                    textShadow: tb.shadow ? '0 1.5px 3px rgba(15,23,42,0.28)' : undefined,
                  }}
                >
                  {rawText}
                </div>
              );
            })}

            {worksheetBlocks.map((block) => (
              <WorksheetBlockCard
                key={block.id}
                block={block}
                autoNumber={blockAutoNumbers.get(block.id)}
                allPageBlocks={worksheetBlocks}
                studentTablesMap={EMPTY_TABLES_MAP}
                onChangeStudentTableValues={NOOP}
                pW={logicalW}
                pH={logicalH}
                pageIdx={pageIndex}
                totalPages={notebook.pages.length}
                locale={locale}
                isStudentMode={false}
                zoomRef={zoomRef}
                onUpdateBlock={NOOP}
                onDeleteBlock={NOOP}
              />
            ))}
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

  const blockAutoNumbers = useMemo(() => {
    const map = new Map<string, number>();
    try {
      const loc = getActiveCanvasLocale() === 'el' ? 'el' : 'en';
      const idx = computeNotebookWorksheetIndex(notebook.pages, loc);
      for (const [bId, num] of Object.entries(idx.numberByBlockId)) {
        map.set(bId, num);
      }
    } catch {
      // ignore
    }
    return map;
  }, [notebook]);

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
    const idx = Math.min(
      total,
      Math.max(1, Math.floor((el.scrollTop + avgPageH * 0.35) / avgPageH) + 1)
    );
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
            notebook={notebook}
            page={page}
            pageIndex={idx}
            zoom={paneZoom}
            blockAutoNumbers={blockAutoNumbers}
            onActivateAtPage={(pIdx) => onActivate(pIdx)}
          />
        ))}
      </div>
    </div>
  );
};
