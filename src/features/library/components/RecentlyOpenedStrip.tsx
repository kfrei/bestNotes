import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Globe, LayoutGrid, LayoutList, Play } from 'lucide-react';
import type { Notebook, NotePage } from '../../../types/note';
import { getPageLogicalHeight, getPageLogicalWidth } from '../../../types/note';
import { LibraryNoteMiniThumb } from '../../../components/LibraryNoteMiniThumb';
import { isNotebookPublishedAsLivePdf } from '../../livePdf/livePdfCloudService';
import {
  resolveNotebookTutorialVideo,
  type TutorialVideoId,
} from '../../tutorials/tutorialVideosCatalog';

const RECENT_VIEW_MODE_KEY = 'bestnotes_recent_view_mode_v1';
const RECENT_COLLAPSED_KEY = 'bestnotes_recent_collapsed_v1';
type RecentViewMode = 'cards' | 'horizontal';

function readSavedRecentCollapsed(): boolean {
  try {
    return window.localStorage.getItem(RECENT_COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

function readSavedRecentViewMode(): RecentViewMode {
  try {
    const raw = window.localStorage.getItem(RECENT_VIEW_MODE_KEY);
    if (raw === 'horizontal' || raw === 'cards') return raw;
  } catch {
    // ignore storage errors
  }
  return 'cards';
}

function computeVisibleRecentCount(containerWidth: number): number {
  if (containerWidth >= 1260) return 6;
  if (containerWidth >= 1000) return 5;
  if (containerWidth >= 700) return 4;
  if (containerWidth >= 480) return 3;
  return 2;
}

function computeVisibleHorizontalRecentCount(containerWidth: number): number {
  if (containerWidth >= 1340) return 5;
  if (containerWidth >= 1040) return 4;
  if (containerWidth >= 760) return 3;
  if (containerWidth >= 500) return 2;
  return 1;
}

export interface RecentlyOpenedStripProps {
  recentlyOpenedNotebooks: Notebook[];
  recentOpenedAtMap: Record<string, number>;
  resolvePageBackgroundUrl: (
    notebookId: string,
    page: NotePage | undefined,
    mode?: 'full' | 'thumb'
  ) => string | undefined;
  resolveNotebookSpineColor: (nb: Notebook) => string;
  getNotebookSizeBytes: (nb: Notebook) => number;
  formatNotebookSizeLabel: (bytes: number) => string;
  formatRecentRelativeLabel: (isoOrTs: string | number) => string;
  onOpenNotebook: (nb: Notebook) => void;
  onOpenTutorialVideo?: (opts: { videoId: TutorialVideoId; notebookId?: string }) => void;
  onNotebookPointerDrag: (e: React.PointerEvent<HTMLDivElement>, nb: Notebook) => void;
  onThumbPointerEnter: (e: React.PointerEvent<HTMLDivElement>, nbId: string) => void;
  onClearThumbHover: (nbId?: string) => void;
  isLoading?: boolean;
}

export const RecentlyOpenedStrip: React.FC<RecentlyOpenedStripProps> = ({
  recentlyOpenedNotebooks,
  recentOpenedAtMap,
  resolvePageBackgroundUrl,
  resolveNotebookSpineColor,
  getNotebookSizeBytes,
  formatNotebookSizeLabel,
  formatRecentRelativeLabel,
  onOpenNotebook,
  onOpenTutorialVideo,
  onNotebookPointerDrag,
  onThumbPointerEnter,
  onClearThumbHover,
  isLoading = false,
}) => {
  void recentOpenedAtMap;
  void formatRecentRelativeLabel;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [recentViewMode, setRecentViewMode] = useState<RecentViewMode>(() =>
    typeof window !== 'undefined' ? readSavedRecentViewMode() : 'cards'
  );
  const [isCollapsed, setIsCollapsed] = useState<boolean>(() =>
    typeof window !== 'undefined' ? readSavedRecentCollapsed() : false
  );
  const [containerWidth, setContainerWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? Math.max(320, window.innerWidth - 64) : 1200
  );
  const [visibleCount, setVisibleCount] = useState<number>(() =>
    typeof window !== 'undefined'
      ? computeVisibleRecentCount(Math.max(320, window.innerWidth - 64))
      : 6
  );
  const [visibleHorizontalCount, setVisibleHorizontalCount] = useState<number>(() =>
    typeof window !== 'undefined'
      ? computeVisibleHorizontalRecentCount(Math.max(320, window.innerWidth - 64))
      : 5
  );

  const toggleRecentViewMode = () => {
    setRecentViewMode((prev) => {
      const next: RecentViewMode = prev === 'cards' ? 'horizontal' : 'cards';
      try {
        window.localStorage.setItem(RECENT_VIEW_MODE_KEY, next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const toggleCollapsed = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(RECENT_COLLAPSED_KEY, next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) {
        const nextCards = computeVisibleRecentCount(w);
        const nextHoriz = computeVisibleHorizontalRecentCount(w);
        setContainerWidth((prev) => (Math.abs(prev - w) < 2 ? prev : w));
        setVisibleCount((prev) => (prev === nextCards ? prev : nextCards));
        setVisibleHorizontalCount((prev) => (prev === nextHoriz ? prev : nextHoriz));
      }
    };
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [recentlyOpenedNotebooks.length, isLoading]);

  const gridStyle: React.CSSProperties = {
    gridTemplateColumns: `repeat(${visibleCount}, minmax(0, 1fr))`,
  };
  const horizGridStyle: React.CSSProperties = {
    gridTemplateColumns: `repeat(${visibleHorizontalCount}, minmax(0, 1fr))`,
  };

  // Skeleton shimmer placeholder while library data is loading (0px CLS, instant frame-0 reservation, YouTube/Facebook gray wave)
  // Always hold the full shimmer row while isLoading is true so all recent cards reveal together in sync (never 1 card first, then 4 later!)
  if (isLoading) {
    return (
      <div
        ref={containerRef}
        aria-busy="true"
        aria-label="Φόρτωση πρόσφατων σημειώσεων"
        className="select-none pointer-events-none"
      >
        <div className="inline-flex items-center gap-3 mb-3 h-[22px]">
          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-400 ${isCollapsed ? '-rotate-90' : 'rotate-0'}`}
          />
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 leading-none">
            Πρόσφατα Ανοιγμένα
          </span>
          <span className="h-2.5 w-2.5 rounded-sm bn-shimmer opacity-80" />
        </div>
        {isCollapsed ? null : recentViewMode === 'horizontal' ? (
          <div className="grid gap-3.5" style={horizGridStyle}>
            {Array.from({ length: visibleHorizontalCount }).map((_, idx) => (
              <div
                key={`recent-skel-${idx}`}
                className="bg-white/90 rounded-2xl border border-slate-200/80 p-3.5 shadow-2xs flex items-center gap-4"
              >
                <div className="w-[82px] h-[110px] rounded-r-xl rounded-l-md shrink-0 relative overflow-hidden bn-shimmer border border-slate-200/70">
                  <div className="absolute left-0 top-0 bottom-0 w-2 bg-slate-300/65" />
                </div>
                <div className="min-w-0 flex-1 flex flex-col justify-between self-stretch py-1">
                  <div>
                    <div className="h-[20px] w-24 max-w-[75%] rounded-lg bn-shimmer mb-2" />
                    <div className="h-[14px] w-[92%] rounded-md bn-shimmer mb-1.5" />
                    <div className="h-[14px] w-[62%] rounded-md bn-shimmer" />
                  </div>
                  <div className="h-[11px] w-14 rounded-md bn-shimmer mt-2" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid gap-5 sm:gap-6 lg:gap-7 xl:gap-8" style={gridStyle}>
            {Array.from({ length: visibleCount }).map((_, idx) => (
              <div
                key={`recent-skel-${idx}`}
                className="aspect-[3/4] rounded-r-2xl rounded-l-md relative overflow-hidden bg-white/90 border border-slate-200/80 shadow-2xs"
              >
                <div className="absolute inset-0 bn-shimmer opacity-80" />
                <div className="absolute left-0 top-0 bottom-0 w-2.5 bg-slate-300/70" />
                <div className="absolute bottom-3 left-0 right-0 h-8 bg-slate-200/70 border-y border-slate-300/40 px-3.5 flex items-center justify-between gap-2">
                  <div className="h-3.5 w-16 rounded-md bg-slate-300/80" />
                  <div className="h-2.5 w-8 rounded-md bg-slate-300/75" />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (recentlyOpenedNotebooks.length === 0) return null;

  return (
    <div ref={containerRef} className="bn-recent-fade-in">
      <div className="inline-flex items-center gap-3 h-[22px]">
        <button
          type="button"
          onClick={toggleCollapsed}
          className="group/hdr inline-flex items-center gap-1.5 py-1 -my-1 pr-1 text-[11px] font-bold uppercase tracking-wider text-slate-500 hover:text-[#1b2a4a] transition cursor-pointer select-none focus:outline-none touch-manipulation"
          title={isCollapsed ? 'Άνοιγμα «Πρόσφατα Ανοιγμένα»' : 'Σύμπτυξη «Πρόσφατα Ανοιγμένα»'}
          aria-expanded={!isCollapsed}
        >
          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-400 group-hover/hdr:text-slate-600 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isCollapsed ? '-rotate-90' : 'rotate-0'
            }`}
          />
          <span>Πρόσφατα Ανοιγμένα</span>
        </button>
        {!isCollapsed && (
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              toggleRecentViewMode();
            }}
            className="inline-flex items-center justify-center min-w-[32px] min-h-[28px] px-1.5 py-1 -my-1.5 rounded-lg text-slate-500 hover:text-[#234978] hover:bg-slate-200/70 active:bg-slate-300/60 transition cursor-pointer focus:outline-none touch-manipulation"
            title={
              recentViewMode === 'cards'
                ? 'Πάτα για εναλλαγή σε οριζόντιες κάρτες'
                : 'Πάτα για εναλλαγή σε κάθετες μικρογραφίες'
            }
            aria-label={
              recentViewMode === 'cards'
                ? 'Εναλλαγή σε οριζόντιες κάρτες'
                : 'Εναλλαγή σε μεγάλες κάρτες'
            }
          >
            {recentViewMode === 'cards' ? (
              <LayoutList className="w-4 h-4" />
            ) : (
              <LayoutGrid className="w-4 h-4" />
            )}
          </button>
        )}
      </div>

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
      {recentViewMode === 'horizontal' ? (
        <div className="grid gap-3.5" style={horizGridStyle}>
          {recentlyOpenedNotebooks.slice(0, visibleHorizontalCount).map((rNb) => {
            const p0 = rNb.pages[0];
            const isLandscape = p0 ? getPageLogicalWidth(p0) > getPageLogicalHeight(p0) : false;
            const p0Url = resolvePageBackgroundUrl(rNb.id, p0, 'thumb');
            const spineColor = resolveNotebookSpineColor(rNb);
            const rNbBytes = getNotebookSizeBytes(rNb);
            const rNbSizeLabel = formatNotebookSizeLabel(rNbBytes);
            const fullFolderPath = rNb.folder
              ? rNb.folder
                  .split('/')
                  .map((s) => s.trim())
                  .filter(Boolean)
                  .join(' / ')
              : 'Βιβλιοθήκη';
            const rNbTutorialVideo = resolveNotebookTutorialVideo(rNb);
            const rNbIsLivePdf = isNotebookPublishedAsLivePdf(rNb);

            return (
              <div
                key={`recent-horiz-${rNb.id}`}
                onPointerDown={(e) => {
                  onClearThumbHover();
                  onNotebookPointerDrag(e, rNb);
                }}
                onClick={() => onOpenNotebook(rNb)}
                className="group min-h-[138px] bg-white/95 hover:bg-white rounded-2xl border border-slate-200/90 hover:border-slate-300 p-3.5 shadow-2xs hover:shadow-md hover:-translate-y-0.5 transition flex items-center gap-4 cursor-pointer select-none [-webkit-touch-callout:none]"
              >
                <div
                  onPointerEnter={(e) => onThumbPointerEnter(e, rNb.id)}
                  onPointerLeave={() => onClearThumbHover(rNb.id)}
                  className="shrink-0"
                >
                  <LibraryNoteMiniThumb
                    notebookId={rNb.id}
                    title={rNb.title}
                    updatedAt={rNb.updatedAt}
                    coverColor={spineColor}
                    firstPage={p0}
                    p0BgUrl={p0Url}
                    variant="recent"
                    className={
                      isLandscape
                        ? '!w-[106px] !h-[78px] rounded-r-xl rounded-l-md group-hover:shadow-sm transition'
                        : '!w-[82px] !h-[110px] rounded-r-xl rounded-l-md group-hover:shadow-sm transition'
                    }
                  />
                </div>
                <div
                  className="min-w-0 flex-1 flex flex-col justify-between self-stretch py-1"
                  title={`Άνοιγμα «${rNb.title}» (${fullFolderPath})`}
                >
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap mb-1.5">
                      <span className="-ml-1.5 inline-block max-w-[calc(100%+0.375rem)] break-words px-1.5 py-[1.5px] rounded-[5px] bg-indigo-50/90 text-[#234978] text-[10.5px] font-semibold leading-snug">
                        {fullFolderPath}
                      </span>
                      {rNbTutorialVideo && (
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenTutorialVideo?.({
                              videoId: rNbTutorialVideo.id,
                              notebookId: rNb.id,
                            });
                          }}
                          className="inline-flex items-center justify-center w-5 h-5 rounded-[5px] bg-slate-200/80 hover:bg-[#0284c7] border border-slate-300/80 hover:border-[#0284c7] text-[#0284c7] hover:text-white shadow-2xs transition cursor-pointer"
                          title={`Δες σε βίντεο πώς δημιουργήθηκε: «${rNbTutorialVideo.title}» (${rNbTutorialVideo.durationLabel})`}
                        >
                          <Play className="w-2.5 h-2.5 fill-current translate-x-[0.5px]" />
                        </button>
                      )}
                      {rNbIsLivePdf && (
                        <span
                          className="inline-flex items-center justify-center w-5 h-5 rounded-[5px] bg-slate-200/80 border border-slate-300/80 text-emerald-600 shadow-2xs"
                          title="Διαδραστικό Live PDF Μαθητή"
                        >
                          <Globe className="w-3 h-3" />
                        </span>
                      )}
                    </div>
                    <p className="text-[13.5px] font-bold text-[#0f172a] group-hover:text-[#234978] line-clamp-2 leading-snug">
                      {rNb.title}
                    </p>
                  </div>
                  <p className="text-[11px] font-semibold text-slate-400 mt-1.5 tabular-nums">
                    {rNbSizeLabel}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      ) : (() => {
        const A4_PORTRAIT_RATIO = 210 / 297;
        const MAX_ROW_HEIGHT = 260;
        const MAX_A4_CARD_W = MAX_ROW_HEIGHT * A4_PORTRAIT_RATIO; // ~183.8px
        const gapPx = containerWidth >= 1024 ? 24 : containerWidth >= 640 ? 20 : 16;

        // Check how many A4 portrait cards fit across the full width (2..8) without stretching
        // beyond true A4 proportions or leaving empty space on the right.
        const maxPortraitCapacity = Math.max(
          2,
          Math.min(
            8,
            Math.ceil((containerWidth + gapPx) / (MAX_A4_CARD_W + gapPx))
          )
        );
        const portraitCandidate = recentlyOpenedNotebooks.slice(0, maxPortraitCapacity);
        const allCandidatesPortrait =
          portraitCandidate.length > 0 &&
          portraitCandidate.every((nb) => {
            const p0 = nb.pages[0];
            return !(p0 && getPageLogicalWidth(p0) > getPageLogicalHeight(p0));
          });

        const displayedCards = allCandidatesPortrait
          ? portraitCandidate
          : recentlyOpenedNotebooks.slice(0, visibleCount);
        const cardOrientations = displayedCards.map((nb) => {
          const p0 = nb.pages[0];
          return p0 ? getPageLogicalWidth(p0) > getPageLogicalHeight(p0) : false;
        });
        const allPortrait =
          cardOrientations.length > 0 && cardOrientations.every((isL) => !isL);

        // Exact equal-height shelf math (explicit pixel height avoids WebKit/iPadOS
        // CSS Grid + aspect-ratio collapse inside grid-rows-[1fr] / overflow-hidden):
        const availW = Math.max(
          240,
          containerWidth - gapPx * Math.max(0, displayedCards.length - 1)
        );
        let rowHeightPx: number;
        let proportionalGridStyle: React.CSSProperties;
        if (allPortrait) {
          // True A4 portrait ratio (210/297 ≈ 0.7071): dynamically fills full width with 2..8
          // cards and only caps card width to exact A4 if fewer cards exist than fit the row.
          const naturalCardW = availW / Math.max(1, displayedCards.length);
          rowHeightPx = Math.max(
            120,
            Math.min(MAX_ROW_HEIGHT, Math.round(naturalCardW / A4_PORTRAIT_RATIO))
          );
          const a4CardW = Math.round(rowHeightPx * A4_PORTRAIT_RATIO);
          const needsWidthCap = a4CardW < naturalCardW - 2;
          proportionalGridStyle = {
            gridTemplateColumns: needsWidthCap
              ? `repeat(${displayedCards.length}, ${a4CardW}px)`
              : `repeat(${displayedCards.length}, minmax(0, 1fr))`,
          };
        } else {
          // Mixed portrait + landscape: Portrait (9fr, 3:4) & Landscape (16fr, 4:3) share identical rowHeightPx!
          const totalAspectRatio = cardOrientations.reduce(
            (sum, isL) => sum + (isL ? 4 / 3 : 3 / 4),
            0
          );
          rowHeightPx = Math.max(
            120,
            Math.min(MAX_ROW_HEIGHT, Math.round(availW / Math.max(0.75, totalAspectRatio)))
          );
          proportionalGridStyle = {
            gridTemplateColumns: cardOrientations
              .map((isL) => (isL ? 'minmax(0, 16fr)' : 'minmax(0, 9fr)'))
              .join(' '),
          };
        }
        return (
        <div className="grid items-start gap-4 sm:gap-5 lg:gap-6" style={proportionalGridStyle}>
        {displayedCards.map((rNb) => {
          const p0 = rNb.pages[0];
          const p0Url = resolvePageBackgroundUrl(rNb.id, p0, 'thumb');
          const spineColor = resolveNotebookSpineColor(rNb);
          const rNbBytes = getNotebookSizeBytes(rNb);
          const rNbSizeLabel = formatNotebookSizeLabel(rNbBytes);
          const fullFolderPath = rNb.folder
            ? rNb.folder
                .split('/')
                .map((s) => s.trim())
                .filter(Boolean)
                .join(' / ')
            : 'Βιβλιοθήκη';

          return (
            <div
              key={`recent-${rNb.id}`}
              onPointerDown={(e) => {
                onClearThumbHover();
                onNotebookPointerDrag(e, rNb);
              }}
              onClick={() => onOpenNotebook(rNb)}
              title={`Άνοιγμα «${rNb.title}» (${fullFolderPath})`}
              style={{ height: `${rowHeightPx}px` }}
              className="group relative w-full rounded-r-2xl rounded-l-md overflow-hidden shadow-xs hover:shadow-lg hover:-translate-y-1 transition-all duration-200 cursor-pointer select-none [-webkit-touch-callout:none] ring-1 ring-slate-200/90 hover:ring-[#234978]/35 bg-white"
            >
              {/* Pure crisp white squared paper with live page content & colored left spine */}
              <LibraryNoteMiniThumb
                notebookId={rNb.id}
                title={rNb.title}
                updatedAt={rNb.updatedAt}
                coverColor={spineColor}
                firstPage={rNb.pages[0]}
                p0BgUrl={p0Url}
                variant="recent"
                forceWhitePaper
                className="w-full h-full border-0 shadow-none"
              />

              {(() => {
                const rNbTutorialVideo = resolveNotebookTutorialVideo(rNb);
                const rNbIsLivePdf = isNotebookPublishedAsLivePdf(rNb);
                if (!rNbTutorialVideo && !rNbIsLivePdf) return null;
                return (
                  <div className="absolute top-2 right-2 z-20 flex items-center gap-1">
                    {rNbTutorialVideo && (
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenTutorialVideo?.({
                            videoId: rNbTutorialVideo.id,
                            notebookId: rNb.id,
                          });
                        }}
                        className="inline-flex items-center justify-center w-6 h-6 rounded-[6px] bg-slate-200/85 hover:bg-[#0284c7] backdrop-blur-[3px] border border-slate-300/85 hover:border-[#0284c7] text-[#0284c7] hover:text-white shadow-xs transition cursor-pointer"
                        title={`Δες σε βίντεο πώς δημιουργήθηκε: «${rNbTutorialVideo.title}» (${rNbTutorialVideo.durationLabel})`}
                      >
                        <Play className="w-3 h-3 fill-current translate-x-[0.5px]" />
                      </button>
                    )}
                    {rNbIsLivePdf && (
                      <span
                        className="inline-flex items-center justify-center w-6 h-6 rounded-[6px] bg-slate-200/85 backdrop-blur-[3px] border border-slate-300/85 text-emerald-600 shadow-xs"
                        title="Διαδραστικό Live PDF Μαθητή"
                      >
                        <Globe className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>
                );
              })()}

              {/* Bottom Frosted Liquid Glass Ribbon (slightly deeper slate-grey, inset from bottom, full-width over spine) */}
              <div className="absolute bottom-3 left-0 right-0 z-20 pl-3.5 pr-2.5 py-2 bg-slate-300/72 backdrop-blur-[3px] border-y border-slate-400/55 shadow-[0_2px_10px_rgba(15,23,42,0.08),inset_0_1px_0_rgba(255,255,255,0.6)] flex items-center justify-between gap-1.5">
                <span
                  className="inline-block max-w-[74%] truncate px-2 py-0.5 rounded-md text-white text-[9.5px] font-bold leading-tight shadow-2xs"
                  style={{ backgroundColor: spineColor }}
                >
                  {fullFolderPath}
                </span>
                <span className="text-[9.5px] font-semibold text-slate-700 tabular-nums shrink-0">
                  {rNbSizeLabel}
                </span>
              </div>
            </div>
          );
        })}
      </div>
        );
      })()}
          </div>
        </div>
      </div>
    </div>
  );
};
