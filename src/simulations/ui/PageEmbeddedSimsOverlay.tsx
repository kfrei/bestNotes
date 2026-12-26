import React, { useEffect, useRef, useState } from 'react';
import { GripVertical, Scissors, Copy, Trash2, ExternalLink, RotateCcw } from 'lucide-react';
import type { EmbeddedSimBlock, NotePage } from '../../types/note';
import {
  buildSimUrl,
  getSimDisplayTitle,
  getSimLibraryItemById,
  type SimLibraryItem,
} from './simLibraryCatalog';
import { setEmbeddedSimClipboard } from './embeddedSimClipboard';
import { useI18n } from '../../i18n/I18nContext';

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

const MIN_EMBED_H = 330;
const HEADER_H = 30;

interface BuoyancyUiState {
  showForces: boolean;
  showLiquidForces: boolean;
  isImmersed: boolean;
}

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
  const { locale } = useI18n();
  const isEn = locale === 'en';
  const initialLocaleRef = useRef(locale);
  const embeds = pageObj.simEmbeds || [];
  const iframeMapRef = useRef<Map<string, HTMLIFrameElement>>(new Map());

  // Push live language updates to all already-mounted embedded simulation iframes
  useEffect(() => {
    const targetLang = locale === 'en' ? 'en' : 'el';
    iframeMapRef.current.forEach((iframe) => {
      try {
        iframe.contentWindow?.postMessage(
          { type: 'explainboards-set-lang', lang: targetLang },
          window.location.origin
        );
      } catch {
        // ignore
      }
    });
  }, [locale]);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [buoyancyStates, setBuoyancyStates] = useState<Record<string, BuoyancyUiState>>({});
  const [videoAnalysisViews, setVideoAnalysisViews] = useState<
    Record<string, { view: 'menu' | 'tracker'; contentHeight: number }>
  >({});
  const latestOverlayRef = useRef({
    embeds,
    videoAnalysisViews,
    pageId: pageObj.id,
    pW,
    pH,
    isReadOnly,
    onUpdatePage,
  });
  latestOverlayRef.current = {
    embeds,
    videoAnalysisViews,
    pageId: pageObj.id,
    pW,
    pH,
    isReadOnly,
    onUpdatePage,
  };
  const [dragPreview, setDragPreview] = useState<{
    id: string;
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  const [miniDragPreview, setMiniDragPreview] = useState<{
    id: string;
    dx: number;
    dy: number;
  } | null>(null);

  // Listen to state sync messages from embedded buoyancy & video-analysis iframes
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (!e.data) return;
      if (e.data.type === 'explainboards-buoyancy-state') {
        for (const [blockId, iframe] of iframeMapRef.current.entries()) {
          if (iframe.contentWindow === e.source) {
            setBuoyancyStates((prev) => ({
              ...prev,
              [blockId]: {
                showForces: Boolean(e.data.showForces),
                showLiquidForces: Boolean(e.data.showLiquidForces),
                isImmersed: Boolean(e.data.isImmersed),
              },
            }));
            break;
          }
        }
      } else if (e.data.type === 'explainboards-video-view') {
        for (const [blockId, iframe] of iframeMapRef.current.entries()) {
          if (iframe.contentWindow === e.source) {
            setVideoAnalysisViews((prev) => ({
              ...prev,
              [blockId]: {
                view: e.data.view === 'tracker' ? 'tracker' : 'menu',
                contentHeight:
                  typeof e.data.contentHeight === 'number'
                    ? e.data.contentHeight
                    : typeof e.data.menuHeight === 'number'
                    ? e.data.menuHeight
                    : 420,
              },
            }));
            break;
          }
        }
      } else if (
        e.data.type === 'explainboards-insert-sim-image' &&
        typeof e.data.dataUrl === 'string'
      ) {
        const ctx = latestOverlayRef.current;
        if (ctx.isReadOnly) return;
        let matchedBlockId: string | null = null;
        for (const [blockId, iframe] of iframeMapRef.current.entries()) {
          if (iframe.contentWindow === e.source) {
            matchedBlockId = blockId;
            break;
          }
        }
        if (!matchedBlockId) return;
        const block = ctx.embeds.find((b) => b.id === matchedBlockId);
        if (!block) return;
        const dataUrl: string = e.data.dataUrl;
        const chartKind: string = typeof e.data.chartKind === 'string' ? e.data.chartKind : '';
        const vView = ctx.videoAnalysisViews[block.id];
        const blockH = vView
          ? Math.min(ctx.pH - 16, Math.max(300, vView.contentHeight + HEADER_H + 6))
          : block.height;
        const blockY = vView ? Math.max(8, Math.min(block.y, ctx.pH - blockH - 8)) : block.y;

        const imgEl = new Image();
        imgEl.onload = () => {
          const isSingleChart = chartKind === 'pos' || chartKind === 'vel';
          const targetW = isSingleChart
            ? Math.min(390, Math.round(ctx.pW * 0.46))
            : Math.min(620, Math.round(ctx.pW * 0.78));
          const aspect = imgEl.naturalHeight / Math.max(1, imgEl.naturalWidth);
          const targetH = Math.max(120, Math.round(targetW * aspect));
          const x =
            chartKind === 'pos'
              ? Math.max(16, Math.round(ctx.pW * 0.03))
              : chartKind === 'vel'
              ? Math.max(16, Math.round(ctx.pW - targetW - ctx.pW * 0.03))
              : Math.round((ctx.pW - targetW) / 2);
          const belowY = Math.round(blockY + blockH + 14);
          const y =
            belowY + targetH <= ctx.pH - 12
              ? belowY
              : Math.max(24, ctx.pH - targetH - 18);

          ctx.onUpdatePage(
            ctx.pageId,
            (page) => ({
              ...page,
              images: [
                ...(page.images || []),
                {
                  id: `sim-chart-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  dataUrl,
                  x,
                  y,
                  width: targetW,
                  height: targetH,
                  rotation: 0,
                  layerId: page.layers?.[0]?.id,
                },
              ],
            }),
            true
          );
        };
        imgEl.src = dataUrl;
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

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
    mode: 'move' | 'resize' | 'resize-proportional';
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  const miniDragRef = useRef<{
    id: string;
    startClientX: number;
    startClientY: number;
    origDx: number;
    origDy: number;
    blockX: number;
    blockY: number;
  } | null>(null);

  if (embeds.length === 0) return null;

  // Minimum proportional width: ~half the page width so simulations always stay sharp & readable
  const minProportionalW = Math.max(340, Math.round(pW * 0.48));

  // By default embedded simulations are ALWAYS interactive ("Χρήση Sim");
  // ONLY the red Laser pointer passes over the simulation.
  const isLaserPassThrough = activeTool === 'laser';

  const sendBuoyancyCmd = (blockId: string, action: 'reset' | 'toggle-forces' | 'toggle-liquid') => {
    const iframe = iframeMapRef.current.get(blockId);
    try {
      iframe?.contentWindow?.postMessage(
        { type: 'explainboards-buoyancy-cmd', action },
        window.location.origin
      );
    } catch {
      // ignore
    }
  };

  const startDrag = (
    e: React.PointerEvent,
    block: EmbeddedSimBlock,
    mode: 'move' | 'resize' | 'resize-proportional'
  ) => {
    if (isReadOnly) return;
    e.stopPropagation();
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const curW = Math.min(block.width || pW - 32, pW - 16);
    const curX = Math.max(8, Math.min(pW - curW - 8, block.x));
    dragStateRef.current = {
      id: block.id,
      mode,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: curX,
      origY: block.y,
      origW: curW,
      origH: block.height,
    };
    setDragPreview({ id: block.id, x: curX, y: block.y, width: curW, height: block.height });
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const st = dragStateRef.current;
    if (!st) return;
    e.stopPropagation();
    const safeZ = Math.max(0.2, zoom || 1);
    const dx = (e.clientX - st.startClientX) / safeZ;
    const dy = (e.clientY - st.startClientY) / safeZ;

    if (st.mode === 'move') {
      const nextX = Math.max(8, Math.min(Math.max(8, pW - st.origW - 8), Math.round(st.origX + dx)));
      const nextY = Math.max(8, Math.min(Math.max(8, pH - st.origH - 8), Math.round(st.origY + dy)));
      setDragPreview({ id: st.id, x: nextX, y: nextY, width: st.origW, height: st.origH });
    } else if (st.mode === 'resize-proportional') {
      const aspect = st.origW / Math.max(1, st.origH);
      const maxW = Math.max(minProportionalW, pW - st.origX - 8);
      const maxH = Math.max(MIN_EMBED_H, pH - st.origY - 8);
      const maxWFromH = Math.round(maxH * aspect);
      const effectiveMaxW = Math.max(minProportionalW, Math.min(maxW, maxWFromH));
      const minWFromH = Math.round(MIN_EMBED_H * aspect);
      const effectiveMinW = Math.min(effectiveMaxW, Math.max(minProportionalW, minWFromH));
      const deltaW = Math.abs(dx) >= Math.abs(dy * aspect) ? dx : dy * aspect;
      const nextW = Math.max(effectiveMinW, Math.min(effectiveMaxW, Math.round(st.origW + deltaW)));
      const nextH = Math.max(MIN_EMBED_H, Math.min(maxH, Math.round(nextW / aspect)));
      setDragPreview({ id: st.id, x: st.origX, y: st.origY, width: nextW, height: nextH });
    } else {
      const maxH = Math.max(MIN_EMBED_H, pH - st.origY - 12);
      const nextH = Math.max(MIN_EMBED_H, Math.min(maxH, Math.round(st.origH + dy)));
      setDragPreview({ id: st.id, x: st.origX, y: st.origY, width: st.origW, height: nextH });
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
    if (
      preview.x === st.origX &&
      preview.y === st.origY &&
      preview.width === st.origW &&
      preview.height === st.origH
    ) {
      return;
    }
    onUpdatePage(
      pageObj.id,
      (page) => ({
        ...page,
        simEmbeds: (page.simEmbeds || []).map((b) =>
          b.id === st.id
            ? { ...b, x: preview.x, y: preview.y, width: preview.width, height: preview.height }
            : b
        ),
      }),
      true
    );
  };

  // External Mini-Player Drag (can move freely OUTSIDE the frame, and follows frame x/y automatically!)
  const startMiniDrag = (
    e: React.PointerEvent,
    block: EmbeddedSimBlock,
    blockX: number,
    blockY: number,
    curDx: number,
    curDy: number
  ) => {
    if (isReadOnly) return;
    if ((e.target as HTMLElement).closest('button')) return;
    e.stopPropagation();
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    miniDragRef.current = {
      id: block.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origDx: curDx,
      origDy: curDy,
      blockX,
      blockY,
    };
    setMiniDragPreview({ id: block.id, dx: curDx, dy: curDy });
  };

  const handleMiniPointerMove = (e: React.PointerEvent) => {
    const st = miniDragRef.current;
    if (!st) return;
    e.stopPropagation();
    const safeZ = Math.max(0.2, zoom || 1);
    const deltaX = (e.clientX - st.startClientX) / safeZ;
    const deltaY = (e.clientY - st.startClientY) / safeZ;
    const absX = Math.max(8, Math.min(pW - 310, Math.round(st.blockX + st.origDx + deltaX)));
    const absY = Math.max(8, Math.min(pH - 42, Math.round(st.blockY + st.origDy + deltaY)));
    setMiniDragPreview({
      id: st.id,
      dx: absX - st.blockX,
      dy: absY - st.blockY,
    });
  };

  const handleMiniPointerUp = (e: React.PointerEvent) => {
    const st = miniDragRef.current;
    if (!st) return;
    e.stopPropagation();
    const preview = miniDragPreview;
    miniDragRef.current = null;
    setMiniDragPreview(null);
    if (!preview || (preview.dx === st.origDx && preview.dy === st.origDy)) return;
    onUpdatePage(
      pageObj.id,
      (page) => ({
        ...page,
        simEmbeds: (page.simEmbeds || []).map((b) =>
          b.id === st.id ? { ...b, controlsOffset: { dx: preview.dx, dy: preview.dy } } : b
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
        const isVideoAnalysis = meta.id === 'video-analysis';
        const isDraggingThis = dragPreview?.id === block.id;
        const maxFrameW = isVideoAnalysis ? pW - 12 : pW - 16;
        const minEdgePad = isVideoAnalysis ? 6 : 8;
        const width = isDraggingThis
          ? dragPreview.width
          : isVideoAnalysis
          ? maxFrameW
          : Math.min(block.width || pW - 32, maxFrameW);
        const height = isDraggingThis ? dragPreview.height : block.height;
        const x = isDraggingThis
          ? dragPreview.x
          : isVideoAnalysis
          ? minEdgePad
          : Math.max(minEdgePad, Math.min(pW - width - minEdgePad, block.x));
        const y = isDraggingThis ? dragPreview.y : block.y;
        const isBlockInteractive = !isLaserPassThrough;
        const videoViewState = isVideoAnalysis ? videoAnalysisViews[block.id] : undefined;
        // Video Analysis auto-sizes to its exact live content height with 0 internal scrollbar
        // and shifts up slightly if needed so the full tracker/charts stay inside the page!
        const desiredVideoH = isVideoAnalysis
          ? Math.min(pH - 16, Math.max(340, (videoViewState?.contentHeight ?? 410) + HEADER_H + 6))
          : height;
        const effectiveHeight = isVideoAnalysis ? desiredVideoH : height;
        const effectiveY = isVideoAnalysis && !isDraggingThis
          ? Math.max(8, Math.min(y, Math.max(8, pH - effectiveHeight - 8)))
          : y;
        const isBuoyancy = meta.id === 'buoyancy';
        const isTransparentFrameless = !isVideoAnalysis;
        const showHoverChrome = hoveredId === block.id || isDraggingThis;

        // External Buoyancy Mini-Player position (moves with block x/y, can be dragged freely outside!)
        const defaultMiniDx = Math.round((width - 306) / 2);
        const defaultMiniDy = height + 6;
        const miniDx =
          miniDragPreview?.id === block.id
            ? miniDragPreview.dx
            : block.controlsOffset?.dx ?? defaultMiniDx;
        const miniDy =
          miniDragPreview?.id === block.id
            ? miniDragPreview.dy
            : block.controlsOffset?.dy ?? defaultMiniDy;
        const miniAbsX = Math.max(8, Math.min(pW - 310, x + miniDx));
        const miniAbsY = Math.max(8, Math.min(pH - 42, y + miniDy));
        const bState = buoyancyStates[block.id] || {
          showForces: false,
          showLiquidForces: true,
          isImmersed: false,
        };

        return (
          <React.Fragment key={block.id}>
            {/* Embedded Simulation Body — interactive by default (z-[15]); red Laser (z-[22]) passes cleanly over it */}
            <div
              data-eb-sim-embed={block.id}
              onPointerEnter={() => setHoveredId(block.id)}
              onPointerLeave={() => setHoveredId((cur) => (cur === block.id ? null : cur))}
              style={{
                left: `${x}px`,
                top: `${effectiveY}px`,
                width: `${width}px`,
                height: `${effectiveHeight}px`,
                pointerEvents: isBlockInteractive && !isDraggingThis ? 'auto' : 'none',
              }}
              className={`absolute z-[15] rounded-xl overflow-hidden transition-[height,border-color] duration-200 ${
                isTransparentFrameless
                  ? showHoverChrome
                    ? 'border border-dashed border-[#234978]/35 bg-transparent'
                    : 'border border-transparent bg-transparent'
                  : isVideoAnalysis
                  ? 'border border-[#d5cec0] shadow-[0_6px_18px_-8px_rgba(27,42,74,0.16)] bg-[#f5f3ee]'
                  : showHoverChrome
                  ? 'border border-[#234978]/30 shadow-[0_10px_28px_-10px_rgba(27,42,74,0.18)] bg-[#f5f3ee]'
                  : 'border border-[#d5cec0]/80 shadow-[0_6px_18px_-8px_rgba(27,42,74,0.14)] bg-[#f5f3ee]'
              }`}
            >
              {isVideoAnalysis && (
                <div
                  style={{ height: `${HEADER_H}px` }}
                  className="w-full bg-[#f1ede5]/80 border-b border-[#dfd8cb]"
                />
              )}
              <iframe
                ref={(el) => {
                  if (el) iframeMapRef.current.set(block.id, el);
                  else iframeMapRef.current.delete(block.id);
                }}
                src={buildSimUrl(meta.url, initialLocaleRef.current, { embedded: isVideoAnalysis })}
                title={getSimDisplayTitle(meta, locale)}
                scrolling={isVideoAnalysis ? 'no' : undefined}
                style={{
                  width: '100%',
                  height: isVideoAnalysis ? `${Math.max(180, effectiveHeight - HEADER_H)}px` : '100%',
                  pointerEvents: isBlockInteractive && !isDraggingThis ? 'auto' : 'none',
                  backgroundColor: isTransparentFrameless ? 'transparent' : undefined,
                }}
                className={`block border-0 ${isTransparentFrameless ? 'bg-transparent' : 'bg-[#f5f3ee]'}`}
                allow="fullscreen"
              />
            </div>

            {/* External Draggable Warm Liquid Glass Mini-Player for Buoyancy (can live OUTSIDE frame & moves with frame!) */}
            {isBuoyancy && (
              <div
                data-ui-panel="true"
                onPointerDown={(e) => startMiniDrag(e, block, x, y, miniDx, miniDy)}
                onPointerMove={handleMiniPointerMove}
                onPointerUp={handleMiniPointerUp}
                onPointerCancel={handleMiniPointerUp}
                style={{
                  left: `${miniAbsX}px`,
                  top: `${miniAbsY}px`,
                  pointerEvents: isLaserPassThrough ? 'none' : 'auto',
                }}
                title={
                  isEn
                    ? 'Drag Mini-Player anywhere on the page (moves along with the frame)'
                    : 'Σύρε το Mini-Player οπουδήποτε στη σελίδα (μετακινείται μαζί με το πλαίσιο)'
                }
                className="ipados-liquid-glass absolute z-[24] rounded-lg px-1.5 py-1 flex items-center gap-1.5 bg-[#fdfbf7]/82 backdrop-blur-xl backdrop-saturate-180 border border-white/90 ring-1 ring-[#1b2a4a]/12 shadow-[0_10px_26px_-8px_rgba(27,42,74,0.22),inset_0_1px_0_rgba(255,255,255,0.96)] select-none cursor-grab active:cursor-grabbing whitespace-nowrap"
              >
                <GripVertical className="w-3.5 h-3.5 text-[#94a3b8] shrink-0" />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    sendBuoyancyCmd(block.id, 'reset');
                  }}
                  title={isEn ? 'Reset' : 'Επαναφορά'}
                  className="w-6 h-6 rounded-md bg-white/85 hover:bg-white border border-[#dfd8cb] text-[#1b2a4a] flex items-center justify-center transition cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    sendBuoyancyCmd(block.id, 'toggle-forces');
                  }}
                  className={`h-6 px-2 rounded-md text-[11px] font-bold transition cursor-pointer ${
                    bState.showForces
                      ? 'bg-[#1b2a4a] text-white border border-[#1b2a4a]'
                      : 'bg-white/85 hover:bg-white border border-[#dfd8cb] text-[#475569] hover:text-[#1b2a4a]'
                  }`}
                >
                  {bState.showForces
                    ? isEn
                      ? '✓ Weight, Buoyancy'
                      : '✓ Βάρος, Άνωση'
                    : isEn
                    ? 'Weight, Buoyancy'
                    : 'Βάρος, Άνωση'}
                </button>
                <button
                  type="button"
                  disabled={!bState.isImmersed}
                  onClick={(e) => {
                    e.stopPropagation();
                    sendBuoyancyCmd(block.id, 'toggle-liquid');
                  }}
                  className={`h-6 px-2 rounded-md text-[11px] font-bold transition ${
                    !bState.isImmersed
                      ? 'bg-white/60 border border-[#dfd8cb] text-[#94a3b8] opacity-55 cursor-not-allowed'
                      : bState.showLiquidForces
                      ? 'bg-[#1b2a4a] text-white border border-[#1b2a4a] cursor-pointer'
                      : 'bg-white/85 hover:bg-white border border-[#dfd8cb] text-[#475569] hover:text-[#1b2a4a] cursor-pointer'
                  }`}
                >
                  {bState.showLiquidForces
                    ? isEn
                      ? '✓ Liquid Forces'
                      : '✓ Δυνάμεις από Υγρό'
                    : isEn
                    ? 'Liquid Forces'
                    : 'Δυνάμεις από Υγρό'}
                </button>
              </div>
            )}

            {/* Interactive Controls at z-[24] (above ink & Laser) */}
            {!isReadOnly && (
              <>
                {isVideoAnalysis ? (
                  <>
                    {/* Classic Full-Width Top Header for Video Analysis (pending dedicated redesign) */}
                    <div
                      data-ui-panel="true"
                      style={{
                        left: `${x}px`,
                        top: `${effectiveY}px`,
                        width: `${width}px`,
                        height: `${HEADER_H}px`,
                      }}
                      onPointerDown={(e) => {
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
                          {getSimDisplayTitle(meta, locale)}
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
                          title={isEn ? 'Cut to move to another page' : 'Αποκοπή (Cut) για μεταφορά σε άλλη σελίδα'}
                        >
                          <Scissors className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleCopy(e, block)}
                          className="p-1 rounded-[5px] text-[#475569] hover:text-[#1b2a4a] hover:bg-[#e5dfd2] transition cursor-pointer"
                          title={isEn ? 'Copy to paste on another page' : 'Αντιγραφή (Copy) για επικόλληση σε άλλη σελίδα'}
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
                            title={isEn ? 'Open in a separate tab' : 'Άνοιγμα και σε ξεχωριστή καρτέλα'}
                          >
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => handleDelete(e, block.id)}
                          className="p-1 rounded-[5px] text-[#64748b] hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                          title={isEn ? 'Remove from page (Undo available)' : 'Αφαίρεση από τη σελίδα (Undo διαθέσιμο)'}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    {/* Floating Hover-Only Top-Right Warm Liquid Glass Action Pill (Free X/Y Drag + Actions) */}
                    <div
                      data-ui-panel="true"
                      onPointerEnter={() => setHoveredId(block.id)}
                      onPointerLeave={() => setHoveredId((cur) => (cur === block.id ? null : cur))}
                      style={{
                        left: `${Math.max(8, x + width - 212)}px`,
                        top: `${Math.max(4, y - 14)}px`,
                        width: '208px',
                        height: '26px',
                      }}
                      onPointerDown={(e) => {
                        if ((e.target as HTMLElement).closest('button')) return;
                        startDrag(e, block, 'move');
                      }}
                      onPointerMove={handlePointerMove}
                      onPointerUp={handlePointerUp}
                      onPointerCancel={handlePointerUp}
                      title={isEn ? 'Drag to move freely on the page' : 'Σύρε για ελεύθερη μετακίνηση στη σελίδα'}
                      className={`ipados-liquid-glass absolute z-[24] rounded-lg px-2 flex items-center justify-between gap-1.5 bg-[#fdfbf7]/84 backdrop-blur-xl border border-white/90 ring-1 ring-[#1b2a4a]/12 shadow-[0_8px_20px_-6px_rgba(27,42,74,0.22),inset_0_1px_0_rgba(255,255,255,0.96)] select-none cursor-grab active:cursor-grabbing transition-opacity duration-150 ${
                        showHoverChrome ? 'opacity-100' : 'opacity-25 hover:opacity-100'
                      }`}
                    >
                      <div className="flex items-center gap-1 shrink-0">
                        <GripVertical className="w-3 h-3 text-[#64748b] shrink-0" />
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: meta.accentColor }}
                        />
                        <span className="text-[10.5px] font-bold text-[#1b2a4a] whitespace-nowrap">
                          {isLaserPassThrough ? 'Laser' : isEn ? 'Move' : 'Μετακίνηση'}
                        </span>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => handleCut(e, block)}
                          className="p-0.5 rounded-[5px] text-[#475569] hover:text-[#1b2a4a] hover:bg-[#e5dfd2] transition cursor-pointer"
                          title={isEn ? 'Cut' : 'Αποκοπή (Cut)'}
                        >
                          <Scissors className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleCopy(e, block)}
                          className="p-0.5 rounded-[5px] text-[#475569] hover:text-[#1b2a4a] hover:bg-[#e5dfd2] transition cursor-pointer"
                          title={isEn ? 'Copy' : 'Αντιγραφή (Copy)'}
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
                            className="p-0.5 rounded-[5px] text-[#475569] hover:text-[#1b2a4a] hover:bg-[#e5dfd2] transition cursor-pointer"
                            title={isEn ? 'Open in New Tab' : 'Άνοιγμα σε Νέο Tab'}
                          >
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => handleDelete(e, block.id)}
                          className="p-0.5 rounded-[5px] text-[#64748b] hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                          title={isEn ? 'Remove (Undo)' : 'Αφαίρεση (Undo)'}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {/* Bottom-Right Proportional Resize Corner Handle (↘) — minimum half page width */}
                    <div
                      data-ui-panel="true"
                      onPointerEnter={() => setHoveredId(block.id)}
                      onPointerLeave={() => setHoveredId((cur) => (cur === block.id ? null : cur))}
                      style={{
                        left: `${x + width - 16}px`,
                        top: `${y + height - 16}px`,
                        width: '26px',
                        height: '26px',
                      }}
                      onPointerDown={(e) => startDrag(e, block, 'resize-proportional')}
                      onPointerMove={handlePointerMove}
                      onPointerUp={handlePointerUp}
                      onPointerCancel={handlePointerUp}
                      title={
                        isEn
                          ? 'Drag to resize proportionally (down to half page width)'
                          : 'Σύρε για αναλογική αλλαγή μεγέθους (έως μισή σελίδα)'
                      }
                      className={`ipados-liquid-glass absolute z-[24] rounded-lg flex items-center justify-center cursor-nwse-resize bg-[#fdfbf7]/86 hover:bg-[#1b2a4a] text-[#1b2a4a] hover:text-white border border-white/90 ring-1 ring-[#1b2a4a]/15 shadow-[0_6px_16px_-4px_rgba(27,42,74,0.22)] transition ${
                        showHoverChrome ? 'opacity-100' : 'opacity-45 hover:opacity-100'
                      }`}
                    >
                      <svg
                        className="w-3.5 h-3.5"
                        viewBox="0 0 16 16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        aria-hidden="true"
                      >
                        <path d="M5 11L11 5M11 5H6.5M11 5V9.5" transform="rotate(90 8 8)" />
                      </svg>
                    </div>
                  </>
                )}
              </>
            )}
          </React.Fragment>
        );
      })}
    </>
  );
};

export default PageEmbeddedSimsOverlay;
