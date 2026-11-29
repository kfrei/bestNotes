import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Play } from 'lucide-react';
import {
  TUTORIAL_VIDEOS_CATALOG,
  type TutorialVideoId,
} from '../../tutorials/tutorialVideosCatalog';

const TUTORIAL_STRIP_COLLAPSED_KEY = 'bestnotes_tutorial_videos_collapsed_v1';

function readSavedCollapsed(): boolean {
  try {
    return window.localStorage.getItem(TUTORIAL_STRIP_COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

function computeVisibleVideoCount(containerWidth: number): number {
  if (containerWidth >= 1340) return 5;
  if (containerWidth >= 1040) return 4;
  if (containerWidth >= 760) return 3;
  if (containerWidth >= 500) return 2;
  return 1;
}

export interface TutorialVideosStripProps {
  onOpenTutorialVideo: (videoId: TutorialVideoId) => void;
}

/**
 * Collapsible "ΒΙΝΤΕΟ ΟΔΗΓΙΩΝ" strip placed directly above "ΠΡΟΣΦΑΤΑ ΑΝΟΙΓΜΕΝΑ"
 * on the Library home screen, matching the exact white horizontal card frame of
 * RecentlyOpenedStrip and displaying up to the 5 most recent tutorial videos.
 */
export const TutorialVideosStrip: React.FC<TutorialVideosStripProps> = ({
  onOpenTutorialVideo,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isCollapsed, setIsCollapsed] = useState<boolean>(() =>
    typeof window !== 'undefined' ? readSavedCollapsed() : false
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

  const recentVideos = TUTORIAL_VIDEOS_CATALOG.slice(0, 5);
  if (recentVideos.length === 0) return null;

  const gridStyle: React.CSSProperties = {
    gridTemplateColumns: `repeat(${visibleCols}, minmax(0, 1fr))`,
  };

  return (
    <div ref={containerRef} className="select-none">
      {/* Header with leading small grey chevron to smoothly collapse/expand */}
      <button
        type="button"
        onClick={toggleCollapsed}
        className="group/hdr inline-flex items-center gap-1.5 h-[18px] text-[11px] font-bold uppercase tracking-wider text-slate-500 hover:text-[#1b2a4a] transition cursor-pointer focus:outline-none"
        title={isCollapsed ? 'Άνοιγμα «Βίντεο Οδηγιών»' : 'Σύμπτυξη «Βίντεο Οδηγιών»'}
        aria-expanded={!isCollapsed}
      >
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 group-hover/hdr:text-slate-600 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isCollapsed ? '-rotate-90' : 'rotate-0'
          }`}
        />
        <span>Βίντεο Οδηγιών</span>
      </button>

      {/* Smooth Accordion Wrapper (collapses cleanly to 0px leaving only the title) */}
      <div
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isCollapsed ? 'grid-rows-[0fr] opacity-0 pointer-events-none' : 'grid-rows-[1fr] opacity-100'
        }`}
      >
        <div className="overflow-hidden">
          <div
            className={`pt-3 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] origin-top ${
              isCollapsed ? '-translate-y-2 scale-[0.985]' : 'translate-y-0 scale-100'
            }`}
          >
            <div className="grid gap-3.5" style={gridStyle}>
              {recentVideos.slice(0, visibleCols).map((video) => (
                <button
                  key={`tut-strip-${video.id}`}
                  type="button"
                  onClick={() => onOpenTutorialVideo(video.id)}
                  title={`Αναπαραγωγή βίντεο: «${video.title}» (${video.durationLabel})`}
                  className="group text-left bg-white/95 hover:bg-white rounded-2xl border border-slate-200/90 hover:border-slate-300 p-3.5 shadow-2xs hover:shadow-md hover:-translate-y-0.5 transition flex items-center gap-4 cursor-pointer select-none"
                >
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

                  {/* Right metadata: 1) Blue category tag, 2) Clean title, 3) Short explanation, 4) Duration */}
                  <div className="min-w-0 flex-1 flex flex-col justify-between self-stretch py-0.5">
                    <div>
                      <span className="inline-block max-w-full truncate px-2.5 py-0.5 rounded-lg bg-indigo-50/90 text-[#234978] text-[10.5px] font-semibold leading-snug mb-1">
                        {video.badge}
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
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TutorialVideosStrip;
