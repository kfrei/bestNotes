import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Link2, X } from 'lucide-react';
import type { Notebook } from '../../types/note';
import {
  getLocalizedTutorialVideos,
  getTutorialVideoById,
  resolveNotebookTutorialVideo,
  type TutorialVideoId,
} from '../../features/tutorials/tutorialVideosCatalog';
import { useI18n } from '../../i18n/I18nContext';
import { buildVideoShareUrl, copyShareUrlToClipboard } from '../../features/share/deepLinkSharing';

export interface TutorialVideoModalProps {
  isOpen: boolean;
  initialVideoId?: TutorialVideoId | null;
  targetNotebook?: Notebook | null;
  isAdminUser?: boolean;
  onAssignNotebookVideo?: (notebook: Notebook, nextVideoId: string | undefined) => void;
  onClose: () => void;
}

const VIDEO_ASPECT = 1280 / 926; // Exact stage aspect ratio (~1.382)

function computeInitialModalWidth(): number {
  if (typeof window === 'undefined') return 880;
  const maxByW = Math.floor(window.innerWidth * 0.88);
  const maxByH = Math.floor(window.innerHeight * 0.86 * VIDEO_ASPECT);
  return Math.max(320, Math.min(960, maxByW, maxByH));
}

export const TutorialVideoModal: React.FC<TutorialVideoModalProps> = ({
  isOpen,
  initialVideoId,
  targetNotebook,
  onClose,
}) => {
  const notebookMatchedVideo = resolveNotebookTutorialVideo(targetNotebook);
  const [selectedId, setSelectedId] = useState<TutorialVideoId>(
    initialVideoId || notebookMatchedVideo?.id || 'kyklos-nerou'
  );
  const [frameWidth, setFrameWidth] = useState<number>(() => computeInitialModalWidth());
  const [isResizing, setIsResizing] = useState<boolean>(false);
  const [linkCopied, setLinkCopied] = useState<boolean>(false);
  const resizeRef = useRef<{
    corner: 'nw' | 'ne' | 'sw' | 'se';
    startX: number;
    startY: number;
    startWidth: number;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const preferred =
      (initialVideoId && getTutorialVideoById(initialVideoId)?.id) ||
      notebookMatchedVideo?.id ||
      'kyklos-nerou';
    setSelectedId(preferred);
    setFrameWidth(computeInitialModalWidth());
  }, [isOpen, initialVideoId, notebookMatchedVideo?.id]);

  // Keep responsive on window resize / iPad orientation change
  useEffect(() => {
    if (!isOpen) return;
    const handleViewportResize = () => {
      const maxW = Math.floor(window.innerWidth * 0.94);
      const maxH = Math.floor(window.innerHeight * 0.92 * VIDEO_ASPECT);
      const cap = Math.max(300, Math.min(maxW, maxH));
      setFrameWidth((prev) => Math.min(prev, cap));
    };
    window.addEventListener('resize', handleViewportResize);
    return () => window.removeEventListener('resize', handleViewportResize);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const startCornerResize = useCallback(
    (corner: 'nw' | 'ne' | 'sw' | 'se', e: React.PointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setIsResizing(true);
      resizeRef.current = {
        corner,
        startX: e.clientX,
        startY: e.clientY,
        startWidth: frameWidth,
      };

      const onMove = (ev: PointerEvent) => {
        const st = resizeRef.current;
        if (!st) return;
        const dxRaw = ev.clientX - st.startX;
        const dyRaw = ev.clientY - st.startY;
        const signX = st.corner === 'ne' || st.corner === 'se' ? 1 : -1;
        const signY = st.corner === 'sw' || st.corner === 'se' ? 1 : -1;
        // Centered window: dragging any corner outward by d expands total width by 2*d
        const deltaByX = dxRaw * signX * 2;
        const deltaByY = dyRaw * signY * VIDEO_ASPECT * 2;
        const delta = Math.abs(deltaByX) >= Math.abs(deltaByY) ? deltaByX : deltaByY;

        const maxW = Math.floor(window.innerWidth * 0.95);
        const maxH = Math.floor(window.innerHeight * 0.92 * VIDEO_ASPECT);
        const maxAllowed = Math.max(380, Math.min(maxW, maxH));
        const nextW = Math.max(380, Math.min(maxAllowed, Math.round(st.startWidth + delta)));
        setFrameWidth(nextW);
      };

      const onUp = () => {
        resizeRef.current = null;
        setIsResizing(false);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    },
    [frameWidth]
  );

  const { locale } = useI18n();
  const localizedCatalog = getLocalizedTutorialVideos(locale);
  if (!isOpen) return null;

  const activeEntry =
    localizedCatalog.find((v) => v.id === selectedId) || localizedCatalog[0];

  const frameHeight = Math.round(frameWidth / VIDEO_ASPECT);

  return (
    <div
      data-ui-panel="true"
      onClick={onClose}
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-[100040] flex flex-col items-center justify-center p-3 sm:p-5 bg-slate-900/55 backdrop-blur-md select-none"
    >
      {/* Pure Edge-to-Edge Responsive & 4-Corner Resizable Video Frame */}
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: `${frameWidth}px`,
          height: `${frameHeight}px`,
          maxWidth: '95vw',
          maxHeight: '90dvh',
        }}
        className="group/vframe relative rounded-2xl overflow-hidden bg-[#0f172a] shadow-[0_32px_80px_-14px_rgba(0,0,0,0.62)] ring-1 ring-white/20"
      >
        <iframe
          key={activeEntry.id}
          src={activeEntry.playerUrl}
          title={activeEntry.title}
          allow="autoplay"
          className="w-full h-full border-0 block bg-[#0f172a]"
        />

        {/* Shield overlay during desktop corner-drag so iframe never steals pointermove */}
        {isResizing && <div className="absolute inset-0 z-40 cursor-nwse-resize" />}

        {/* Minimal Floating Close Control (Top-Right, rounded-lg) */}
        <div className="absolute top-3 right-3 z-50 flex items-center gap-1.5 sm:opacity-75 sm:group-hover/vframe:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={onClose}
            title={locale !== 'el' ? 'Close (Esc)' : 'Κλείσιμο (Esc)'}
            aria-label={locale !== 'el' ? 'Close video' : 'Κλείσιμο βίντεο'}
            className="w-9 h-9 rounded-lg bg-slate-900/55 hover:bg-slate-900/85 text-white/90 hover:text-white border border-white/25 backdrop-blur-md flex items-center justify-center shadow-md transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Icon-Only Copy Video Link Button (Bottom-Right, aligned right next to CC, hover tooltip + WebAudio chime) */}
        <div
          className={`group/copylink absolute bottom-[15px] right-[14px] z-50 transition-opacity duration-200 ${
            linkCopied
              ? 'opacity-100'
              : 'opacity-85 sm:opacity-0 sm:group-hover/vframe:opacity-100'
          }`}
        >
          {/* Pure CSS hover/copied tooltip */}
          <span
            className={`pointer-events-none absolute bottom-full right-0 mb-2 px-2 py-1 rounded-md text-[10.5px] font-semibold whitespace-nowrap bg-slate-900/90 text-white border border-white/15 shadow-lg transition-all duration-150 ${
              linkCopied
                ? 'opacity-100 translate-y-0'
                : 'opacity-0 translate-y-1 group-hover/copylink:opacity-100 group-hover/copylink:translate-y-0'
            }`}
          >
            {linkCopied
              ? locale !== 'el'
                ? 'Copied!'
                : 'Αντιγράφηκε!'
              : locale !== 'el'
              ? 'Copy link'
              : 'Αντιγραφή συνδέσμου'}
          </span>
          <button
            type="button"
            onClick={async (e) => {
              e.stopPropagation();
              // Soft pleasant 2-note WebAudio chime feedback
              try {
                const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
                if (AudioCtx) {
                  const ctx = new AudioCtx();
                  const now = ctx.currentTime;
                  const playNote = (freq: number, start: number, dur: number) => {
                    const osc = ctx.createOscillator();
                    const gain = ctx.createGain();
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(freq, start);
                    gain.gain.setValueAtTime(0.001, start);
                    gain.gain.exponentialRampToValueAtTime(0.085, start + 0.015);
                    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
                    osc.connect(gain);
                    gain.connect(ctx.destination);
                    osc.start(start);
                    osc.stop(start + dur + 0.01);
                  };
                  playNote(880, now, 0.09);
                  playNote(1318.5, now + 0.065, 0.14);
                  window.setTimeout(() => void ctx.close().catch(() => {}), 350);
                }
              } catch {
                // ignore audio errors
              }
              const ok = await copyShareUrlToClipboard(buildVideoShareUrl(activeEntry.id));
              if (ok) {
                setLinkCopied(true);
                window.setTimeout(() => setLinkCopied(false), 1800);
              }
            }}
            aria-label={locale !== 'el' ? 'Copy video link' : 'Αντιγραφή συνδέσμου βίντεο'}
            className={`w-[30px] h-[26px] rounded-[6px] border-[1.5px] flex items-center justify-center transition-all duration-150 cursor-pointer ${
              linkCopied
                ? 'bg-emerald-600/85 border-emerald-300 text-white scale-105'
                : 'bg-slate-900/35 hover:bg-white/20 border-white/80 text-white hover:scale-110 active:scale-95'
            }`}
          >
            {linkCopied ? (
              <Check className="w-3.5 h-3.5" />
            ) : (
              <Link2 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {/* 4 Proportional Corner Resize Handles (Desktop) */}
        <div
          onPointerDown={(e) => startCornerResize('nw', e)}
          title={locale !== 'el' ? 'Drag corner to resize' : 'Σύρε τη γωνία για αλλαγή μεγέθους'}
          className="hidden sm:block absolute top-0 left-0 w-5 h-5 z-50 cursor-nwse-resize"
        />
        <div
          onPointerDown={(e) => startCornerResize('ne', e)}
          title={locale !== 'el' ? 'Drag corner to resize' : 'Σύρε τη γωνία για αλλαγή μεγέθους'}
          className="hidden sm:block absolute top-0 right-0 w-4 h-4 z-40 cursor-nesw-resize"
        />
        <div
          onPointerDown={(e) => startCornerResize('sw', e)}
          title={locale !== 'el' ? 'Drag corner to resize' : 'Σύρε τη γωνία για αλλαγή μεγέθους'}
          className="hidden sm:block absolute bottom-0 left-0 w-5 h-5 z-50 cursor-nesw-resize"
        />
        <div
          onPointerDown={(e) => startCornerResize('se', e)}
          title={locale !== 'el' ? 'Drag corner to resize' : 'Σύρε τη γωνία για αλλαγή μεγέθους'}
          className="hidden sm:flex items-end justify-end absolute bottom-0 right-0 w-6 h-6 z-50 cursor-nwse-resize p-1 opacity-40 group-hover/vframe:opacity-90 transition-opacity"
        >
          <svg width="10" height="10" viewBox="0 0 10 10" className="text-white/85 pointer-events-none">
            <path d="M9 1L1 9M9 5L5 9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
        </div>
      </div>

      {/* Subtle Minimal Video Switcher Pills ONLY when opened from Landing Page (never on a specific notebook!) */}
      {!targetNotebook && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="mt-3 flex items-center gap-1.5 px-2 py-1.5 rounded-xl bg-slate-900/55 backdrop-blur-md border border-white/15 shadow-lg"
        >
          {localizedCatalog.map((video) => {
            const isSelected = video.id === activeEntry.id;
            return (
              <button
                key={video.id}
                type="button"
                onClick={() => setSelectedId(video.id)}
                className={`px-3 py-1 rounded-lg text-[11.5px] font-bold transition cursor-pointer ${
                  isSelected
                    ? 'bg-white text-[#1b2a4a] shadow-xs'
                    : 'text-white/80 hover:text-white hover:bg-white/10'
                }`}
              >
                {video.shortTitle}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default TutorialVideoModal;
