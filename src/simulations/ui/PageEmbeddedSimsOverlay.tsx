import React, { useEffect, useRef, useState } from 'react';
import {
  GripVertical,
  Scissors,
  Copy,
  Trash2,
  ExternalLink,
} from 'lucide-react';
import type { EmbeddedSimBlock, NotePage } from '../../types/note';
import { getSimLibraryItemById, type SimLibraryItem } from './simLibraryCatalog';
import { setEmbeddedSimClipboard } from './embeddedSimClipboard';

export interface PageEmbeddedSimsOverlayProps {
  pageObj: NotePage;
  pageIdx: number;
  pW: number;
  pH: number;
  zoom: number;
  activeTool: string;
  isReadOnly?: boolean;
  onUpdatePage: (pageId: string, updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  onOpenSimTab?: (item: SimLibraryItem) => void;
}

const HEADER_H = 30;
const MIN_EMBED_H = 260;

export const PageEmbeddedSimsOverlay: React.FC<PageEmbeddedSimsOverlayProps> = ({
  pageObj,
  pW,
  pH,
  zoom,
  activeTool,
  isReadOnly = false,
  onUpdatePage,
  onOpenSimTab,
}) => {
  const embeds = pageObj.simEmbeds || [];
  const iframeMapRef = useRef<Map<string, HTMLIFrameElement>>(new Map());
  const [dragPreview, setDragPreview] = useState<{
    id: string;
    y: number;
    height: number;
  } | null>(null);

  // Auto-pause embedded simulations whenever they scroll out of the viewport (0% CPU/GPU off-screen)
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined' || embeds.length === 0) return;
    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const iframe = entry.target as HTMLIFrameElement;
          try {
            iframe.contentWindow?.postMessage(
              { type: 'explainboards-sim-visibility', visible: entry.isIntersecting },
              window.location.origin
            );
          } catch {
            // ignore cross-origin or unmounted iframe
          }
        }
      },
      { threshold: 0.01 }
    );
    iframeMapRef.current.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, [embeds]);

  const dragStateRef = useRef<{
    id: string;
    mode: 'move' | 'resize';
    startClientY: number;
    origY: number;
    origH: number;
  } | null>(null);

  if (embeds.length === 0) return null;

  // By default embedded simulations are ALWAYS interactive ("Χρήση Sim");
  // ONLY the red Laser pointer passes over the simulation.
  const isLaserPassThrough = activeTool === 'laser';

  const startDrag = (
    e: React.PointerEvent,
    block: EmbeddedSimBlock,
    mode: 'move' | 'resize'
  ) => {
    if (isReadOnly) return;
    e.stopPropagation();
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragStateRef.current = {
      id: block.id,
      mode,
      startClientY: e.clientY,
      origY: block.y,
      origH: block.height,
    };
    setDragPreview({ id: block.id, y: block.y, height: block.height });
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const st = dragStateRef.current;
    if (!st) return;
    e.stopPropagation();
    const safeZ = Math.max(0.2, zoom || 1);
    const dy = (e.clientY - st.startClientY) / safeZ;
    if (st.mode === 'move') {
      const nextY = Math.max(8, Math.min(Math.max(8, pH - st.origH - 8), Math.round(st.origY + dy)));
      setDragPreview({ id: st.id, y: nextY, height: st.origH });
    } else {
      const maxH = Math.max(MIN_EMBED_H, pH - st.origY - 12);
      const nextH = Math.max(MIN_EMBED_H, Math.min(maxH, Math.round(st.origH + dy)));
      setDragPreview({ id: st.id, y: st.origY, height: nextH });
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    const st = dragStateRef.current;
    if (!st) return;
    e.stopPropagation();
    const preview = dragPreview;
    dragStateRef.current = null;
    setDragPreview(null);
    if (!preview) return;
    if (preview.y === st.origY && preview.height === st.origH) return;
    onUpdatePage(
      pageObj.id,
      (page) => ({
        ...page,
        simEmbeds: (page.simEmbeds || []).map((b) =>
          b.id === st.id ? { ...b, y: preview.y, height: preview.height } : b
        ),
      }),
      true
    );
  };

  const handleCut = (e: React.MouseEvent, block: EmbeddedSimBlock) => {
    e.stopPropagation();
    setEmbeddedSimClipboard(block, 'cut');
    onUpdatePage(
      pageObj.id,
      (page) => ({
        ...page,
        simEmbeds: (page.simEmbeds || []).filter((b) => b.id !== block.id),
      }),
      true
    );
  };

  const handleCopy = (e: React.MouseEvent, block: EmbeddedSimBlock) => {
    e.stopPropagation();
    setEmbeddedSimClipboard(block, 'copy');
  };

  const handleDelete = (e: React.MouseEvent, blockId: string) => {
    e.stopPropagation();
    onUpdatePage(
      pageObj.id,
      (page) => ({
        ...page,
        simEmbeds: (page.simEmbeds || []).filter((b) => b.id !== blockId),
      }),
      true
    );
  };

  return (
    <>
      {embeds.map((block) => {
        const meta = getSimLibraryItemById(block.simId);
        if (!meta) return null;
        const y = dragPreview?.id === block.id ? dragPreview.y : block.y;
        const height = dragPreview?.id === block.id ? dragPreview.height : block.height;
        const width = Math.min(block.width || pW - 32, pW - 16);
        const x = Math.max(8, Math.min(pW - width - 8, block.x));
        const isBlockInteractive = !isLaserPassThrough;
        const isDraggingThis = dragPreview?.id === block.id;

        return (
          <React.Fragment key={block.id}>
            {/* Embedded Simulation Body — interactive by default (z-[15]); red Laser (z-[22]) passes cleanly over it */}
            <div
              data-eb-sim-embed={block.id}
              style={{
                left: `${x}px`,
                top: `${y}px`,
                width: `${width}px`,
                height: `${height}px`,
                pointerEvents: isBlockInteractive && !isDraggingThis ? 'auto' : 'none',
              }}
              className="absolute z-[15] rounded-xl overflow-hidden border border-[#d5cec0] shadow-[0_6px_18px_-8px_rgba(27,42,74,0.16)] bg-[#f5f3ee]"
            >
              {/* Spacer for top control bar */}
              <div style={{ height: `${HEADER_H}px` }} className="w-full bg-[#f1ede5]/80 border-b border-[#dfd8cb]" />
              <iframe
                ref={(el) => {
                  if (el) iframeMapRef.current.set(block.id, el);
                  else iframeMapRef.current.delete(block.id);
                }}
                src={meta.url}
                title={meta.title}
                style={{
                  width: '100%',
                  height: `${Math.max(180, height - HEADER_H)}px`,
                  pointerEvents: isBlockInteractive && !isDraggingThis ? 'auto' : 'none',
                }}
                className="block border-0 bg-[#f5f3ee]"
                allow="fullscreen"
              />
            </div>

            {/* Interactive Top Drag/Action Header + Bottom Resize Handle — always reachable above ink at z-[24] */}
            {!isReadOnly && (
              <>
                <div
                  data-ui-panel="true"
                  style={{
                    left: `${x}px`,
                    top: `${y}px`,
                    width: `${width}px`,
                    height: `${HEADER_H}px`,
                  }}
                  onPointerDown={(e) => {
                    // Only start drag if clicking on the header strip itself (not buttons)
                    if ((e.target as HTMLElement).closest('button')) return;
                    startDrag(e, block, 'move');
                  }}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  className="absolute z-[24] rounded-t-xl px-2 flex items-center justify-between gap-2 bg-[#f5f1e8]/96 border-b border-[#dfd8cb] select-none cursor-grab active:cursor-grabbing"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <GripVertical className="w-3.5 h-3.5 text-[#64748b] shrink-0" />
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: meta.accentColor }}
                    />
                    <span className="text-[11.5px] font-bold text-[#1b2a4a] truncate">
                      {meta.title}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {isLaserPassThrough && (
                      <span className="px-1.5 py-0.5 rounded-[5px] text-[10px] font-bold bg-red-500/12 text-red-700 border border-red-300/60">
                        Laser
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={(e) => handleCut(e, block)}
                      className="p-1 rounded-[5px] text-[#475569] hover:text-[#1b2a4a] hover:bg-[#e5dfd2] transition cursor-pointer"
                      title="Αποκοπή (Cut) για μεταφορά σε άλλη σελίδα"
                    >
                      <Scissors className="w-3 h-3" />
                    </button>

                    <button
                      type="button"
                      onClick={(e) => handleCopy(e, block)}
                      className="p-1 rounded-[5px] text-[#475569] hover:text-[#1b2a4a] hover:bg-[#e5dfd2] transition cursor-pointer"
                      title="Αντιγραφή (Copy) για επικόλληση σε άλλη σελίδα"
                    >
                      <Copy className="w-3 h-3" />
                    </button>

                    {onOpenSimTab && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenSimTab(meta);
                        }}
                        className="p-1 rounded-[5px] text-[#475569] hover:text-[#1b2a4a] hover:bg-[#e5dfd2] transition cursor-pointer"
                        title="Άνοιγμα και σε ξεχωριστή καρτέλα"
                      >
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={(e) => handleDelete(e, block.id)}
                      className="p-1 rounded-[5px] text-[#64748b] hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                      title="Αφαίρεση από τη σελίδα (Undo διαθέσιμο)"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                {/* Subtle Bottom Resize Handle */}
                <div
                  data-ui-panel="true"
                  style={{
                    left: `${x + Math.round(width / 2) - 36}px`,
                    top: `${y + height - 6}px`,
                    width: '72px',
                    height: '12px',
                  }}
                  onPointerDown={(e) => startDrag(e, block, 'resize')}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  title="Σύρε για αλλαγή ύψους"
                  className="absolute z-[24] flex items-center justify-center cursor-ns-resize group"
                >
                  <div className="w-11 h-1.5 rounded-[5px] bg-[#94a3b8]/70 group-hover:bg-[#1b2a4a] transition" />
                </div>
              </>
            )}
          </React.Fragment>
        );
      })}
    </>
  );
};

export default PageEmbeddedSimsOverlay;
