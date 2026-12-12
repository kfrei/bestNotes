import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Camera, GripHorizontal, Heart, Loader2, RefreshCw, Sparkles, X } from 'lucide-react';
import type { GeneratedAiAnimation } from '../../stem-engines/ai/aiAnimationGenerator';

export interface AiAnimationFloatingWindowProps {
  animation: GeneratedAiAnimation;
  locale: 'el' | 'en';
  isFavorite: boolean;
  isRegenerating: boolean;
  onToggleFavorite: () => void;
  onRegenerate: () => void;
  onCaptureSnapshot: (dataUrl: string, width: number, height: number) => void;
  onClose: () => void;
}

export const AiAnimationFloatingWindow: React.FC<AiAnimationFloatingWindowProps> = ({
  animation,
  locale,
  isFavorite,
  isRegenerating,
  onToggleFavorite,
  onRegenerate,
  onCaptureSnapshot,
  onClose,
}) => {
  const isEl = locale === 'el';
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const [pos, setPos] = useState<{ x: number; y: number }>(() => {
    if (typeof window === 'undefined') return { x: 120, y: 112 };
    const w = Math.min(640, window.innerWidth - 32);
    return {
      x: Math.max(16, Math.round((window.innerWidth - w) / 2)),
      y: Math.max(98, Math.round((window.innerHeight - 430) / 2)),
    };
  });

  const [size, setSize] = useState<{ w: number; h: number }>(() => {
    if (typeof window === 'undefined') return { w: 620, h: 420 };
    return {
      w: Math.min(640, Math.max(340, window.innerWidth - 32)),
      h: Math.min(430, Math.max(320, window.innerHeight - 160)),
    };
  });

  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const resizeRef = useRef<{ startX: number; startY: number; origW: number; origH: number } | null>(null);

  // Listen for captured PNG frame from sandboxed iframe
  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      if (!iframeRef.current || ev.source !== iframeRef.current.contentWindow) return;
      const data = ev.data;
      if (data && data.type === 'EB_CAPTURED_FRAME' && typeof data.dataUrl === 'string') {
        onCaptureSnapshot(data.dataUrl, Number(data.width) || 600, Number(data.height) || 340);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [onCaptureSnapshot]);

  // Global pointer drag/resize handlers
  useEffect(() => {
    const onMove = (ev: PointerEvent) => {
      if (dragRef.current) {
        const dx = ev.clientX - dragRef.current.startX;
        const dy = ev.clientY - dragRef.current.startY;
        const maxX = Math.max(16, window.innerWidth - 160);
        const maxY = Math.max(88, window.innerHeight - 80);
        setPos({
          x: Math.max(8, Math.min(maxX, dragRef.current.origX + dx)),
          y: Math.max(78, Math.min(maxY, dragRef.current.origY + dy)),
        });
      } else if (resizeRef.current) {
        const dx = ev.clientX - resizeRef.current.startX;
        const dy = ev.clientY - resizeRef.current.startY;
        setSize({
          w: Math.max(360, Math.min(window.innerWidth - 24, resizeRef.current.origW + dx)),
          h: Math.max(300, Math.min(window.innerHeight - 110, resizeRef.current.origH + dy)),
        });
      }
    };
    const onUp = () => {
      dragRef.current = null;
      resizeRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, []);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      style={{ left: pos.x, top: pos.y, width: size.w, height: size.h }}
      className="fixed z-[115] flex flex-col rounded-2xl overflow-hidden bg-transparent border border-white/75 ring-1 ring-[#1b2a4a]/10 shadow-[0_18px_48px_-14px_rgba(27,42,74,0.22)] text-[#1b2a4a]"
    >
      {/* Draggable Two-Tier Warm Liquid Glass Header */}
      <div
        onPointerDown={(ev) => {
          if ((ev.target as HTMLElement).closest('button')) return;
          dragRef.current = { startX: ev.clientX, startY: ev.clientY, origX: pos.x, origY: pos.y };
        }}
        className="flex items-center justify-between gap-2 px-3 py-2 bg-[#f7f5f0]/46 backdrop-blur-xl backdrop-saturate-180 border-b border-white/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.88)] cursor-grab active:cursor-grabbing select-none"
      >
        <div className="flex items-center gap-2 min-w-0 px-2 py-0.5 rounded-lg bg-[#fdfbf7]/68 backdrop-blur-md border border-white/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.92)]">
          <GripHorizontal className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <Sparkles className="w-3.5 h-3.5 text-[#234978] shrink-0" />
          <span className="text-xs font-bold text-[#1b2a4a] truncate">{animation.title}</span>
          <span className="hidden sm:inline-block px-1.5 py-0.5 rounded-[5px] text-[10px] font-bold bg-sky-50/90 text-sky-800 border border-sky-200/80 shrink-0">
            AI Animation
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleFavorite}
            className={`p-1.5 rounded-lg backdrop-blur-md border shadow-[inset_0_1px_0_rgba(255,255,255,0.92)] transition cursor-pointer ${
              isFavorite
                ? 'bg-rose-50/88 border-rose-200 text-rose-600'
                : 'bg-[#fdfbf7]/72 hover:bg-[#fdfbf7]/92 border-white/85 text-slate-500 hover:text-rose-500'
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
            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[#fdfbf7]/72 hover:bg-[#fdfbf7]/92 backdrop-blur-md border border-white/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.92)] text-[11px] font-semibold text-[#1b2a4a] transition cursor-pointer"
            title={isEl ? 'Εισαγωγή διάφανου στιγμιότυπου στη σελίδα' : 'Insert transparent snapshot on page'}
          >
            <Camera className="w-3.5 h-3.5 text-[#234978]" />
            <span className="hidden sm:inline">{isEl ? 'Στη σελίδα' : 'Snapshot'}</span>
          </button>

          <button
            type="button"
            disabled={isRegenerating}
            onClick={onRegenerate}
            className="p-1.5 rounded-lg bg-[#fdfbf7]/72 hover:bg-[#fdfbf7]/92 backdrop-blur-md border border-white/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.92)] text-[#1b2a4a] disabled:opacity-50 transition cursor-pointer"
            title={isEl ? 'Επαναδημιουργία animation' : 'Regenerate animation'}
          >
            {isRegenerating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#234978]" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5 text-[#475569]" />
            )}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-[#fdfbf7]/72 hover:bg-red-50/90 backdrop-blur-md border border-white/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.92)] text-slate-500 hover:text-red-600 transition cursor-pointer"
            title={isEl ? 'Κλείσιμο' : 'Close'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Fully Transparent Sandboxed Interactive Canvas Iframe */}
      <div className="relative flex-1 min-h-0 bg-transparent">
        <iframe
          ref={iframeRef}
          title={animation.title}
          sandbox="allow-scripts"
          srcDoc={animation.htmlDoc}
          style={{ background: 'transparent' }}
          className="w-full h-full border-0 block bg-transparent"
        />

        {/* Bottom-Right Resize Handle */}
        <div
          onPointerDown={(ev) => {
            ev.stopPropagation();
            resizeRef.current = { startX: ev.clientX, startY: ev.clientY, origW: size.w, origH: size.h };
          }}
          className="absolute right-0 bottom-0 w-4 h-4 cursor-nwse-resize"
          title={isEl ? 'Αλλαγή μεγέθους' : 'Resize'}
        >
          <svg viewBox="0 0 16 16" className="w-full h-full text-slate-400/80">
            <path d="M11 15 L15 11 M7 15 L15 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </div>
      </div>
    </div>,
    document.body
  );
};
