import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronLeft, ChevronRight, LayoutGrid, LayoutList, Link2, Play } from 'lucide-react';
import {
  getLocalizedTutorialVideos,
  type TutorialVideoId,
} from '../../tutorials/tutorialVideosCatalog';
import { useI18n } from '../../../i18n/I18nContext';
import { TutorialTopicIcon } from '../../tutorials/TutorialTopicIcons';
import { buildVideoShareUrl, copyShareUrlToClipboard } from '../../share/deepLinkSharing';

const TUTORIAL_STRIP_COLLAPSED_KEY = 'bestnotes_tutorial_videos_collapsed_v1';
const TUTORIAL_VIEW_MODE_KEY = 'bestnotes_tutorial_view_mode_v1';
type TutorialViewMode = 'horizontal' | 'cards';

function readSavedCollapsed(): boolean {
  try {
    return window.localStorage.getItem(TUTORIAL_STRIP_COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

function readSavedViewMode(): TutorialViewMode {
  try {
    const raw = window.localStorage.getItem(TUTORIAL_VIEW_MODE_KEY);
    if (raw === 'cards' || raw === 'horizontal') return raw;
  } catch {
    // ignore storage errors
  }
  return 'horizontal';
}

function computeVisibleVideoCount(containerWidth: number): number {
  if (containerWidth >= 1900) return 6;
  if (containerWidth >= 1340) return 5;
  if (containerWidth >= 1040) return 4;
  if (containerWidth >= 760) return 3;
  if (containerWidth >= 500) return 2;
  return 1;
}

export interface TutorialVideosStripProps {
  onOpenTutorialVideo: (videoId: TutorialVideoId) => void;
  onShowToast?: (msg: string) => void;
}

/**
 * Collapsible "ΒΙΝΤΕΟ ΟΔΗΓΙΩΝ" strip placed directly above "ΠΡΟΣΦΑΤΑ ΑΝΟΙΓΜΕΝΑ"
 * on the Library home screen, with per-device localStorage persistence for both
 * collapsed state and view mode (horizontal white cards vs 1280:926 video thumbnails
 * with top & bottom frosted grey ribbons + monochrome topic icons).
 */
export const TutorialVideosStrip: React.FC<TutorialVideosStripProps> = ({
  onOpenTutorialVideo,
  onShowToast,
}) => {
  const { locale } = useI18n();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [copiedVideoId, setCopiedVideoId] = useState<TutorialVideoId | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const updateScrollArrows = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  const scrollCarouselBy = useCallback((direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const step = Math.max(240, Math.round(el.clientWidth * 0.65));
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  }, []);

  const handleCopyVideoShareLink = async (
    e: React.MouseEvent,
    videoId: TutorialVideoId,
    shortTitle: string
  ) => {
    e.stopPropagation();
    const url = buildVideoShareUrl(videoId);
    const ok = await copyShareUrlToClipboard(url);
    if (!ok) return;
    setCopiedVideoId(videoId);
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopiedVideoId(null), 1800);
    onShowToast?.(
      locale !== 'el'
        ? `🔗 Copied video link "${shortTitle}" for students!`
        : `🔗 Αντιγράφηκε ο σύνδεσμος βίντεο «${shortTitle}» για αποστολή σε μαθητές!`
    );
  };
  const [isCollapsed, setIsCollapsed] = useState<boolean>(() =>
    typeof window !== 'undefined' ? readSavedCollapsed() : false
  );
  const [viewMode, setViewMode] = useState<TutorialViewMode>(() =>
    typeof window !== 'undefined' ? readSavedViewMode() : 'horizontal'
  );
  const [visibleCols, setVisibleCols] = useState<number>(() =>
    typeof window !== 'undefined'
      ? computeVisibleVideoCount(Math.max(320, window.innerWidth - 64))
      : 5
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) {
        const next = computeVisibleVideoCount(w);
        setVisibleCols((prev) => (prev === next ? prev : next));
      }
    };
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const toggleCollapsed = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(TUTORIAL_STRIP_COLLAPSED_KEY, next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const toggleViewMode = () => {
    setViewMode((prev) => {
      const next: TutorialViewMode = prev === 'horizontal' ? 'cards' : 'horizontal';
      try {
        window.localStorage.setItem(TUTORIAL_VIEW_MODE_KEY, next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const recentVideos = getLocalizedTutorialVideos(locale);

  useEffect(() => {
    updateScrollArrows();
    const t = window.setTimeout(updateScrollArrows, 120);
    return () => window.clearTimeout(t);
  }, [visibleCols, viewMode, isCollapsed, recentVideos.length, updateScrollArrows]);

  if (recentVideos.length === 0) return null;

  const isEn = locale !== 'el';
  const gapPx = viewMode === 'cards' ? 16 : 14;
  const cardWidthExpr =
    visibleCols === 1
      ? '86%'
      : `calc((100% - ${(visibleCols - 1) * gapPx}px) / ${visibleCols})`;

  return (
    <div ref={containerRef} className="select-none">
      {/* Header with leading small grey chevron + right-side view mode toggle (exactly like RecentlyOpenedStrip) */}
      <div className="inline-flex items-center gap-2 h-[18px]">
        <button
          type="button"
          onClick={toggleCollapsed}
          className="group/hdr inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 hover:text-[#1b2a4a] transition cursor-pointer focus:outline-none"
          title={
            isEn
              ? isCollapsed
                ? 'Expand Tutorial Videos'
                : 'Collapse Tutorial Videos'
              : isCollapsed
              ? 'Άνοιγμα «Βίντεο Οδηγιών»'
              : 'Σύμπτυξη «Βίντεο Οδηγιών»'
          }
          aria-expanded={!isCollapsed}
        >
          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-400 group-hover/hdr:text-slate-600 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isCollapsed ? '-rotate-90' : 'rotate-0'
            }`}
          />
          <span>{isEn ? 'Tutorial Videos' : 'Βίντεο Οδηγιών'}</span>
        </button>

        {!isCollapsed && (
          <button
            type="button"
            onClick={toggleViewMode}
            className="p-0.5 rounded text-slate-400 hover:text-[#234978] transition cursor-pointer focus:outline-none"
            title={
              isEn
                ? viewMode === 'horizontal'
                  ? 'Switch to video thumbnails'
                  : 'Switch to horizontal cards'
                : viewMode === 'horizontal'
                ? 'Πάτα για προβολή μικρογραφιών βίντεο'
                : 'Πάτα για εναλλαγή σε οριζόντιες κάρτες'
            }
          >
            {viewMode === 'cards' ? (
              <LayoutList className="w-3.5 h-3.5" />
            ) : (
              <LayoutGrid className="w-3.5 h-3.5" />
            )}
          </button>
        )}
      </div>

      {/* Smooth Accordion Wrapper */}
      <div
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isCollapsed ? 'grid-rows-[0fr] opacity-0 pointer-events-none' : 'grid-rows-[1fr] opacity-100'
        }`}
      >
        <div className="overflow-hidden">
          <div
            className={`relative group/carousel pt-3 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] origin-top ${
              isCollapsed ? '-translate-y-2 scale-[0.985]' : 'translate-y-0 scale-100'
            }`}
          >
            {/* Netflix-style Left Swipe Arrow (only when scrolled right) */}
            {canScrollLeft && (
              <button
                type="button"
                onClick={() => scrollCarouselBy(-1)}
                aria-label={isEn ? 'Previous videos' : 'Προηγούμενα βίντεο'}
                title={isEn ? 'Previous videos' : 'Προηγούμενα βίντεο'}
                className="hidden sm:flex absolute left-1.5 top-1/2 -translate-y-1/2 z-30 w-9 h-9 rounded-lg items-center justify-center bg-[#fdfbf7]/95 hover:bg-[#1b2a4a] text-[#1b2a4a] hover:text-white border border-[#cbd5e1]/90 shadow-[0_8px_20px_-2px_rgba(15,23,42,0.42),0_3px_8px_-1px_rgba(15,23,42,0.24)] backdrop-blur-md transition-all duration-150 cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}

            {/* Netflix-style Right Swipe Arrow (only when more videos exist to the right) */}
            {canScrollRight && (
              <button
                type="button"
                onClick={() => scrollCarouselBy(1)}
                aria-label={isEn ? 'More videos' : 'Περισσότερα βίντεο'}
                title={isEn ? 'More videos' : 'Περισσότερα βίντεο'}
                className="hidden sm:flex absolute right-1.5 top-1/2 -translate-y-1/2 z-30 w-9 h-9 rounded-lg items-center justify-center bg-[#fdfbf7]/95 hover:bg-[#1b2a4a] text-[#1b2a4a] hover:text-white border border-[#cbd5e1]/90 shadow-[0_8px_20px_-2px_rgba(15,23,42,0.42),0_3px_8px_-1px_rgba(15,23,42,0.24)] backdrop-blur-md transition-all duration-150 cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}

            {viewMode === 'cards' ? (
              /* MODE B: Pure Video Frame Thumbnails (1280:926 aspect) in Netflix-style Horizontal Swipe Track */
              <div
                ref={scrollerRef}
                onScroll={updateScrollArrows}
                style={{ gap: `${gapPx}px`, scrollbarWidth: 'none' }}
                className="flex items-stretch overflow-x-auto snap-x snap-mandatory scroll-smooth pb-1.5 -mx-0.5 px-0.5 [&::-webkit-scrollbar]:hidden"
              >
                {recentVideos.map((video) => (
                  <div
                    key={`tut-card-${video.id}`}
                    role="button"
                    tabIndex={0}
                    style={{ width: cardWidthExpr }}
                    onClick={() => onOpenTutorialVideo(video.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onOpenTutorialVideo(video.id);
                      }
                    }}
                    title={
                      isEn
                        ? `Play video: "${video.shortTitle}" — ${video.cardSubtitle} (${video.durationLabel})`
                        : `Αναπαραγωγή βίντεο: «${video.shortTitle}» — ${video.cardSubtitle} (${video.durationLabel})`
                    }
                    className="group relative shrink-0 snap-start aspect-[1280/926] rounded-2xl overflow-hidden shadow-xs hover:shadow-lg hover:-translate-y-1 transition-all duration-200 cursor-pointer select-none ring-1 ring-slate-200/90 hover:ring-[#234978]/40 bg-[#fffdf7] text-left"
                  >
                    <img
                      src={video.thumbWideUrl}
                      alt={video.shortTitle}
                      loading="lazy"
                      className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-300"
                    />

                    {/* Direct 1-Click Share Link Button (Top-Right) */}
                    <button
                      type="button"
                      onClick={(e) => void handleCopyVideoShareLink(e, video.id, video.shortTitle)}
                      title={
                        isEn
                          ? `Copy video link "${video.shortTitle}"`
                          : `Αντιγραφή συνδέσμου βίντεο «${video.shortTitle}»`
                      }
                      className="absolute top-2 right-2 z-20 p-1.5 rounded-lg bg-white/90 hover:bg-[#234978] text-slate-600 hover:text-white border border-slate-200/90 shadow-xs backdrop-blur-xs opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition cursor-pointer"
                    >
                      {copiedVideoId === video.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600 group-hover:text-emerald-300" />
                      ) : (
                        <Link2 className="w-3.5 h-3.5" />
                      )}
                    </button>

                    {/* Subtle Center Blue Play Button */}
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <span className="w-10 h-10 rounded-full bg-white/90 group-hover:bg-[#234978] text-[#0284c7] group-hover:text-white shadow-md ring-1 ring-slate-900/10 flex items-center justify-center transition-all duration-200 group-hover:scale-110">
                        <Play className="w-4 h-4 fill-current translate-x-[0.5px]" />
                      </span>
                    </div>

                    {/* Bottom Frosted Grey Ribbon: Monochrome Topic Icon + Category Tag & Duration */}
                    <div className="absolute bottom-2.5 left-0 right-0 z-20 px-3 py-1.5 bg-slate-300/72 backdrop-blur-[3px] border-y border-slate-400/55 shadow-[0_2px_10px_rgba(15,23,42,0.08),inset_0_1px_0_rgba(255,255,255,0.6)] flex items-center justify-between gap-1.5">
                      <span className="inline-flex items-center gap-1.5 max-w-[78%] truncate px-2 py-0.5 rounded-md bg-[#234978] text-white text-[9.5px] font-bold leading-tight shadow-2xs">
                        <TutorialTopicIcon icon={video.topicIcon} className="w-3 h-3 shrink-0" />
                        <span className="truncate">{video.badge}</span>
                      </span>
                      <span className="text-[10px] font-semibold text-slate-700 tabular-nums shrink-0">
                        {video.durationLabel}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              /* MODE A: Uniform Horizontal White Cards in Netflix-style Horizontal Swipe Track */
              <div
                ref={scrollerRef}
                onScroll={updateScrollArrows}
                style={{ gap: `${gapPx}px`, scrollbarWidth: 'none' }}
                className="flex items-stretch overflow-x-auto snap-x snap-mandatory scroll-smooth pb-1.5 -mx-0.5 px-0.5 [&::-webkit-scrollbar]:hidden"
              >
                {recentVideos.map((video) => (
                  <div
                    key={`tut-strip-${video.id}`}
                    role="button"
                    tabIndex={0}
                    style={{ width: cardWidthExpr }}
                    onClick={() => onOpenTutorialVideo(video.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onOpenTutorialVideo(video.id);
                      }
                    }}
                    title={
                      isEn
                        ? `Play video: "${video.title}" (${video.durationLabel})`
                        : `Αναπαραγωγή βίντεο: «${video.title}» (${video.durationLabel})`
                    }
                    className="group relative shrink-0 snap-start text-left bg-white/95 hover:bg-white rounded-2xl border border-slate-200/90 hover:border-slate-300 p-3.5 shadow-2xs hover:shadow-md hover:-translate-y-0.5 transition flex items-center gap-4 cursor-pointer select-none"
                  >
                    {/* Direct 1-Click Share Link Button (Top-Right) */}
                    <button
                      type="button"
                      onClick={(e) => void handleCopyVideoShareLink(e, video.id, video.shortTitle)}
                      title={
                        isEn
                          ? `Copy video link "${video.shortTitle}"`
                          : `Αντιγραφή συνδέσμου βίντεο «${video.shortTitle}»`
                      }
                      className="absolute top-2.5 right-2.5 z-20 p-1.5 rounded-lg bg-slate-100/90 hover:bg-[#234978] text-slate-500 hover:text-white border border-slate-200/80 opacity-85 sm:opacity-0 sm:group-hover:opacity-100 transition cursor-pointer"
                    >
                      {copiedVideoId === video.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Link2 className="w-3.5 h-3.5" />
                      )}
                    </button>

                    {/* Final-result thumbnail matching the exact 82x110 frame of RecentlyOpenedStrip */}
                    <div className="relative w-[82px] h-[110px] rounded-r-xl rounded-l-md overflow-hidden border border-slate-200/90 bg-[#fffdf7] shrink-0 shadow-2xs group-hover:shadow-sm transition">
                      <div className="absolute left-0 top-0 bottom-0 w-2 bg-[#234978] z-10" />
                      <img
                        src={video.thumbUrl}
                        alt={video.shortTitle}
                        loading="lazy"
                        className="w-full h-full object-cover object-top pl-1.5 group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-slate-900/10 group-hover:bg-slate-900/20 transition-colors flex items-center justify-center pl-1.5">
                        <span className="w-8 h-8 rounded-full bg-white/92 group-hover:bg-[#234978] text-[#0284c7] group-hover:text-white shadow-md flex items-center justify-center transition-all duration-200 group-hover:scale-110">
                          <Play className="w-3.5 h-3.5 fill-current translate-x-[0.5px]" />
                        </span>
                      </div>
                    </div>

                    {/* Right metadata: 1) Blue category tag aligned with text, 2) Clean title, 3) Short explanation, 4) Duration */}
                    <div className="min-w-0 flex-1 flex flex-col justify-between self-stretch py-0.5">
                      <div>
                        <span className="-ml-1.5 inline-flex items-center gap-1.5 max-w-[calc(100%+0.375rem)] truncate px-1.5 py-[1.5px] rounded-[5px] bg-indigo-50/90 text-[#234978] text-[10.5px] font-semibold leading-snug mb-1">
                          <TutorialTopicIcon icon={video.topicIcon} className="w-3 h-3 shrink-0" />
                          <span className="truncate">{video.badge}</span>
                        </span>
                        <p className="text-[13.5px] font-bold text-[#0f172a] group-hover:text-[#234978] truncate leading-snug">
                          {video.shortTitle}
                        </p>
                        <p className="text-[11px] font-medium text-slate-500 line-clamp-2 leading-snug mt-0.5">
                          {video.cardSubtitle}
                        </p>
                      </div>
                      <p className="text-[10.5px] font-semibold text-slate-400 mt-1 tabular-nums">
                        {video.durationLabel}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default TutorialVideosStrip;
