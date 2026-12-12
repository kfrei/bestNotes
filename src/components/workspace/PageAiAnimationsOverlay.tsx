import React, { useEffect, useRef, useState } from 'react';
import { Camera, GripHorizontal, Heart, Sparkles, Trash2 } from 'lucide-react';
import type { AiAnimationObject, NotePage } from '../../types/note';
import {
  findFavoriteAnimationMatch,
  loadFavoriteAiAnimations,
  toggleFavoriteAiAnimation,
  type SavedFavoriteAiAnimation,
} from '../../stem-engines/ai/favoriteAiAnimationsStore';
import { getActiveCanvasLocale } from '../../i18n/canvasLocale';
import type { EditorPagesWorkspaceCtx } from './EditorPagesWorkspace';

interface SinglePageAiAnimationCardProps {
  anim: AiAnimationObject;
  pageId: string;
  pW: number;
  pH: number;
  isCurrentActive: boolean;
  isReadOnlyLivePdf: boolean;
  isFavorite: boolean;
  zoomRef: React.MutableRefObject<number>;
  onToggleFavorite: (anim: AiAnimationObject) => void;
  onUpdateBounds: (animId: string, x: number, y: number, width: number, height: number) => void;
  onCaptureSnapshot: (anim: AiAnimationObject, dataUrl: string, natW: number, natH: number) => void;
  onDelete: (animId: string) => void;
}

const SinglePageAiAnimationCard: React.FC<SinglePageAiAnimationCardProps> = ({
  anim,
  pW,
  pH,
  isCurrentActive,
  isReadOnlyLivePdf,
  isFavorite,
  zoomRef,
  onToggleFavorite,
  onUpdateBounds,
  onCaptureSnapshot,
  onDelete,
}) => {
  const isEl = getActiveCanvasLocale() === 'el';
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [liveBox, setLiveBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);

  const dragRef = useRef<{
    mode: 'drag' | 'resize';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  // Auto-pause animation when scrolled away to another page to keep 0 idle CPU
  useEffect(() => {
    if (!isCurrentActive) {
      iframeRef.current?.contentWindow?.postMessage({ type: 'EB_PAUSE_ANIM' }, '*');
    }
  }, [isCurrentActive]);

  // Listen for transparent PNG snapshot response from this iframe
  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      if (!iframeRef.current || ev.source !== iframeRef.current.contentWindow) return;
      const data = ev.data;
      if (data && data.type === 'EB_CAPTURED_FRAME' && typeof data.dataUrl === 'string') {
        onCaptureSnapshot(anim, data.dataUrl, Number(data.width) || anim.width, Number(data.height) || anim.height);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [anim, onCaptureSnapshot]);

  // Pointer drag / resize in page logical coordinates (zoom-aware!)
  useEffect(() => {
    const onMove = (ev: PointerEvent) => {
      const st = dragRef.current;
      if (!st) return;
      const z = Math.max(0.25, zoomRef?.current || 1);
      const dx = (ev.clientX - st.startX) / z;
      const dy = (ev.clientY - st.startY) / z;
      if (st.mode === 'drag') {
        const nx = Math.round(Math.max(8, Math.min(pW - st.origW - 8, st.origX + dx)));
        const ny = Math.round(Math.max(8, Math.min(pH - st.origH - 8, st.origY + dy)));
        setLiveBox({ x: nx, y: ny, w: st.origW, h: st.origH });
      } else {
        const nw = Math.round(Math.max(300, Math.min(pW - st.origX - 8, st.origW + dx)));
        const nh = Math.round(Math.max(240, Math.min(pH - st.origY - 8, st.origH + dy)));
        setLiveBox({ x: st.origX, y: st.origY, w: nw, h: nh });
      }
    };
    const onUp = () => {
      const st = dragRef.current;
      if (!st) return;
      dragRef.current = null;
      setLiveBox((cur) => {
        if (cur) {
          onUpdateBounds(anim.id, cur.x, cur.y, cur.w, cur.h);
        }
        return null;
      });
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [anim.id, onUpdateBounds, pH, pW, zoomRef]);

  const boxX = liveBox ? liveBox.x : anim.x;
  const boxY = liveBox ? liveBox.y : anim.y;
  const boxW = liveBox ? liveBox.w : anim.width;
  const boxH = liveBox ? liveBox.h : anim.height;

  return (
    <div
      data-ai-animation-id={anim.id}
      onPointerDown={(ev) => ev.stopPropagation()}
      style={{
        position: 'absolute',
        left: `${boxX}px`,
        top: `${boxY}px`,
        width: `${boxW}px`,
        height: `${boxH}px`,
        zIndex: 28,
        background: 'transparent',
      }}
      className="flex flex-col rounded-2xl overflow-hidden border border-white/85 ring-1 ring-[#1b2a4a]/12 shadow-[0_16px_42px_-14px_rgba(27,42,74,0.22),inset_0_1px_0_rgba(255,255,255,0.92)] pointer-events-auto"
    >
      {/* Crystal Two-Tier Liquid Glass Header */}
      <div
        onPointerDown={(ev) => {
          if (isReadOnlyLivePdf) return;
          if ((ev.target as HTMLElement).closest('button')) return;
          ev.stopPropagation();
          dragRef.current = {
            mode: 'drag',
            startX: ev.clientX,
            startY: ev.clientY,
            origX: anim.x,
            origY: anim.y,
            origW: anim.width,
            origH: anim.height,
          };
        }}
        style={{
          background:
            'linear-gradient(180deg, rgba(255,255,255,0.58) 0%, rgba(241,245,252,0.30) 100%)',
        }}
        className={`flex items-center justify-between gap-2 px-2.5 py-1.5 backdrop-blur-2xl backdrop-saturate-[210%] border-b border-white/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.96),0_4px_16px_-8px_rgba(27,42,74,0.14)] select-none ${
          isReadOnlyLivePdf ? '' : 'cursor-grab active:cursor-grabbing'
        }`}
      >
        <div
          style={{
            background:
              'linear-gradient(180deg, rgba(255,255,255,0.72) 0%, rgba(248,250,252,0.46) 100%)',
          }}
          className="flex items-center gap-1.5 min-w-0 px-2 py-0.5 rounded-lg backdrop-blur-md border border-white/90 shadow-[0_2px_8px_-4px_rgba(27,42,74,0.14),inset_0_1px_0_rgba(255,255,255,0.96)]"
        >
          {!isReadOnlyLivePdf && <GripHorizontal className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
          <Sparkles className="w-3.5 h-3.5 text-[#234978] shrink-0" />
          <span className="text-[11.5px] font-bold text-[#1b2a4a] truncate">{anim.title}</span>
          <span className="px-1.5 py-0.5 rounded-[5px] text-[9.5px] font-bold bg-sky-50/85 text-sky-800 border border-sky-200/80 shrink-0">
            {isReadOnlyLivePdf ? (isEl ? 'Διαδραστικό' : 'Interactive') : 'AI Animation'}
          </span>
        </div>

        {!isReadOnlyLivePdf && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onToggleFavorite(anim)}
              style={{
                background: isFavorite
                  ? 'rgba(255, 241, 242, 0.86)'
                  : 'linear-gradient(180deg, rgba(255,255,255,0.74) 0%, rgba(248,250,252,0.48) 100%)',
              }}
              className={`p-1.5 rounded-lg backdrop-blur-md border shadow-[0_2px_8px_-4px_rgba(27,42,74,0.14),inset_0_1px_0_rgba(255,255,255,0.96)] transition cursor-pointer ${
                isFavorite
                  ? 'border-rose-200 text-rose-600'
                  : 'border-white/90 text-slate-500 hover:text-rose-500'
              }`}
              title={
                isFavorite
                  ? isEl
                    ? 'Αφαίρεση από τα Αγαπημένα Animations'
                    : 'Remove from Favorite Animations'
                  : isEl
                  ? 'Αποθήκευση στα Αγαπημένα Animations'
                  : 'Save to Favorite Animations'
              }
            >
              <Heart className={`w-3.5 h-3.5 ${isFavorite ? 'fill-rose-500 text-rose-500' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => iframeRef.current?.contentWindow?.postMessage({ type: 'EB_CAPTURE_FRAME' }, '*')}
              style={{
                background:
                  'linear-gradient(180deg, rgba(255,255,255,0.74) 0%, rgba(248,250,252,0.48) 100%)',
              }}
              className="flex items-center gap-1 px-2 py-1 rounded-lg backdrop-blur-md border border-white/90 shadow-[0_2px_8px_-4px_rgba(27,42,74,0.14),inset_0_1px_0_rgba(255,255,255,0.96)] text-[11px] font-semibold text-[#1b2a4a] hover:bg-white/90 transition cursor-pointer"
              title={isEl ? 'Εισαγωγή διάφανου στιγμιότυπου ως εικόνα' : 'Insert transparent snapshot as image'}
            >
              <Camera className="w-3.5 h-3.5 text-[#234978]" />
              <span>{isEl ? 'Στιγμιότυπο' : 'Snapshot'}</span>
            </button>

            <button
              type="button"
              onClick={() => onDelete(anim.id)}
              style={{
                background:
                  'linear-gradient(180deg, rgba(255,255,255,0.74) 0%, rgba(248,250,252,0.48) 100%)',
              }}
              className="p-1.5 rounded-lg backdrop-blur-md border border-white/90 shadow-[0_2px_8px_-4px_rgba(27,42,74,0.14),inset_0_1px_0_rgba(255,255,255,0.96)] text-slate-500 hover:text-red-600 hover:bg-red-50/90 transition cursor-pointer"
              title={isEl ? 'Αφαίρεση από τη σελίδα (1-κλικ Undo)' : 'Remove from page (1-click Undo)'}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Fully Transparent Interactive Canvas Iframe */}
      <div className="relative flex-1 min-h-0 bg-transparent">
        <iframe
          ref={iframeRef}
          title={anim.title}
          sandbox="allow-scripts"
          srcDoc={
            anim.htmlDoc.includes('Math.abs(canvas.clientWidth - W)')
              ? anim.htmlDoc
              : anim.htmlDoc.replace(
                  'function loop(now) {',
                  'function loop(now) { if (canvas.clientWidth > 10 && canvas.clientHeight > 10 && (Math.abs(canvas.clientWidth - W) > 1 || Math.abs(canvas.clientHeight - H) > 1)) { resize(); }'
                )
          }
          style={{ background: 'transparent', pointerEvents: liveBox ? 'none' : 'auto' }}
          className="w-full h-full border-0 block bg-transparent"
        />

        {/* Bottom-Right Resize Handle (Teacher / Editor mode only) */}
        {!isReadOnlyLivePdf && (
          <div
            onPointerDown={(ev) => {
              ev.stopPropagation();
              dragRef.current = {
                mode: 'resize',
                startX: ev.clientX,
                startY: ev.clientY,
                origX: anim.x,
                origY: anim.y,
                origW: anim.width,
                origH: anim.height,
              };
            }}
            className="absolute right-0 bottom-0 w-5 h-5 cursor-nwse-resize z-10"
            title={isEl ? 'Αλλαγή μεγέθους' : 'Resize'}
          >
            <svg viewBox="0 0 16 16" className="w-full h-full text-slate-500/75">
              <path d="M11 15 L15 11 M7 15 L15 7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </div>
        )}
      </div>
    </div>
  );
};

export interface PageAiAnimationsOverlayProps {
  ctx: EditorPagesWorkspaceCtx;
  pageObj: NotePage;
  pageIdx: number;
  isCurrentActive: boolean;
  pW: number;
  pH: number;
}

export const PageAiAnimationsOverlay: React.FC<PageAiAnimationsOverlayProps> = ({
  ctx,
  pageObj,
  isCurrentActive,
  pW,
  pH,
}) => {
  const animations = pageObj.aiAnimations || [];
  const [favorites, setFavorites] = useState<SavedFavoriteAiAnimation[]>(() => loadFavoriteAiAnimations());

  useEffect(() => {
    const syncFavs = () => setFavorites(loadFavoriteAiAnimations());
    window.addEventListener('eb-fav-animations-changed', syncFavs);
    return () => window.removeEventListener('eb-fav-animations-changed', syncFavs);
  }, []);

  if (animations.length === 0) return null;

  const isEl = getActiveCanvasLocale() === 'el';
  const {
    activeLayerId,
    activeNotebook,
    getNextPageZOrder,
    isLivePdfMode,
    markNotebookMetaDirty,
    renderStaticSceneRef,
    setNotebooks,
    showToast,
    staticPageRenderCacheRef,
    suppressNextUndoRecordRef,
    updateActivePage,
    userEditedInSessionRef,
    zoomRef,
  } = ctx;

  const updateThisPage = (updater: (page: NotePage) => NotePage, recordUndo: boolean) => {
    if (isCurrentActive && updateActivePage) {
      if (recordUndo && suppressNextUndoRecordRef) suppressNextUndoRecordRef.current = false;
      updateActivePage(updater, recordUndo);
      return;
    }
    if (!activeNotebook || !setNotebooks) return;
    userEditedInSessionRef?.current?.add(activeNotebook.id);
    markNotebookMetaDirty?.(activeNotebook.id);
    setNotebooks((prev: any[]) =>
      prev.map((nb) =>
        nb.id === activeNotebook.id
          ? {
              ...nb,
              updatedAt: new Date().toISOString(),
              pages: nb.pages.map((p: NotePage) => (p.id === pageObj.id ? updater(p) : p)),
            }
          : nb
      )
    );
  };

  const handleToggleFavorite = (anim: AiAnimationObject) => {
    const { favorites: nextFavs, isNowFavorite } = toggleFavoriteAiAnimation({
      title: anim.title,
      subtitle: anim.subtitle || '',
      htmlDoc: anim.htmlDoc,
      modelUsed: anim.modelUsed || 'gemini',
    });
    setFavorites(nextFavs);
    window.dispatchEvent(new CustomEvent('eb-fav-animations-changed'));
    showToast?.(
      isNowFavorite
        ? isEl
          ? '❤️ Αποθηκεύτηκε στα Αγαπημένα Animations!'
          : '❤️ Saved to Favorite Animations!'
        : isEl
        ? 'Αφαιρέθηκε από τα Αγαπημένα Animations.'
        : 'Removed from Favorite Animations.'
    );
  };

  const handleUpdateBounds = (animId: string, x: number, y: number, width: number, height: number) => {
    updateThisPage(
      (p) => ({
        ...p,
        aiAnimations: (p.aiAnimations || []).map((a) =>
          a.id === animId ? { ...a, x, y, width, height } : a
        ),
      }),
      false
    );
  };

  const handleDelete = (animId: string) => {
    updateThisPage(
      (p) => ({
        ...p,
        aiAnimations: (p.aiAnimations || []).filter((a) => a.id !== animId),
      }),
      true
    );
    showToast?.(
      isEl ? '🗑️ Το Animation αφαιρέθηκε (1-κλικ Undo διαθέσιμο).' : '🗑️ Animation removed (1-click Undo ready).'
    );
  };

  const handleCaptureSnapshot = (anim: AiAnimationObject, dataUrl: string, natW: number, natH: number) => {
    const targetW = Math.min(anim.width, Math.round(pW * 0.72));
    const targetH = Math.max(120, Math.round((natH / Math.max(1, natW)) * targetW));
    const layerId = activeLayerId || pageObj.layers?.[0]?.id || 'layer-1';
    const zOrder = getNextPageZOrder ? getNextPageZOrder(pageObj) : 120;
    updateThisPage(
      (p) => ({
        ...p,
        images: [
          ...(p.images || []),
          {
            id: `ai-anim-snap-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            x: anim.x,
            y: Math.min(pH - targetH - 20, anim.y + 38),
            width: targetW,
            height: targetH,
            naturalWidth: natW,
            naturalHeight: natH,
            dataUrl,
            originalDataUrl: dataUrl,
            layerId,
            zOrder,
          },
        ],
      }),
      true
    );
    staticPageRenderCacheRef?.current?.clear();
    queueMicrotask(() => renderStaticSceneRef?.current?.(true));
    showToast?.(
      isEl
        ? '📷 Διάφανο στιγμιότυπο προστέθηκε στη σελίδα! (1-κλικ Undo)'
        : '📷 Transparent snapshot added to page! (1-click Undo)'
    );
  };

  return (
    <>
      {animations.map((anim) => (
        <SinglePageAiAnimationCard
          key={anim.id}
          anim={anim}
          pageId={pageObj.id}
          pW={pW}
          pH={pH}
          isCurrentActive={isCurrentActive}
          isReadOnlyLivePdf={Boolean(isLivePdfMode)}
          isFavorite={Boolean(
            findFavoriteAnimationMatch(favorites, {
              title: anim.title,
              subtitle: anim.subtitle || '',
              htmlDoc: anim.htmlDoc,
              modelUsed: anim.modelUsed || '',
            })
          )}
          zoomRef={zoomRef}
          onToggleFavorite={handleToggleFavorite}
          onUpdateBounds={handleUpdateBounds}
          onCaptureSnapshot={handleCaptureSnapshot}
          onDelete={handleDelete}
        />
      ))}
    </>
  );
};
