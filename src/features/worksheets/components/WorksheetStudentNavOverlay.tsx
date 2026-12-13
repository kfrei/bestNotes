import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { GripVertical, ListOrdered, PanelLeft, PanelTop, Play } from 'lucide-react';
import type { NotePage } from '../../../types/note';
import { getActiveCanvasLocale } from '../../../i18n/canvasLocale';
import {
  computeNotebookWorksheetIndex,
  getWorksheetBlockStatusMap,
  scrollToWorksheetBlock,
  subscribeWorksheetStatus,
  type NotebookWorksheetIndex,
  type WorksheetBlockCheckStatus,
} from '../worksheetIndexUtils';
import {
  WORKSHEET_PREVIEW_EVENT,
  getWorksheetStudentPreviewMode,
} from './PageWorksheetBlocksOverlay';
import {
  cancelWorksheetSmoothGlide,
  smoothGlideToWorksheetBlock,
  type SmoothWorksheetScrollDeps,
} from '../worksheetSmoothScroll';

const NAV_POS_KEY = 'explainboards_ws_student_nav_pos_v1';
const NAV_COLLAPSED_KEY = 'explainboards_ws_student_nav_collapsed_v1';
const NAV_WIDTH = 212;

/** Strip Greek tonos accents for clean ALL-CAPS Greek headings */
function stripGreekTonos(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
}

export interface WorksheetStudentNavOverlayProps {
  index: NotebookWorksheetIndex;
  locale: 'el' | 'en';
  isLivePdfMode: boolean;
  onJumpToPage?: (pageIdx: number) => void;
  smoothScrollDeps?: SmoothWorksheetScrollDeps;
}

export const WorksheetStudentNavOverlay: React.FC<WorksheetStudentNavOverlayProps> = ({
  index,
  locale,
  isLivePdfMode,
  onJumpToPage,
  smoothScrollDeps,
}) => {
  const isEl = locale === 'el';
  const [statusMap, setStatusMap] = useState<Record<string, WorksheetBlockCheckStatus>>(() =>
    getWorksheetBlockStatusMap()
  );
  const [activeBlockId, setActiveBlockId] = useState<string | null>(
    () => index.allItems[0]?.blockId ?? null
  );
  const [isNarrow, setIsNarrow] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false
  );
  const [pageStripBounds, setPageStripBounds] = useState<{ left: number; width: number } | null>(null);
  const [collapsedToTop, setCollapsedToTop] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return localStorage.getItem(NAV_COLLAPSED_KEY) === '1';
    } catch {
      return false;
    }
  });

  const [pos, setPos] = useState<{ x: number; y: number }>(() => {
    if (typeof window === 'undefined') return { x: 12, y: 104 };
    try {
      const saved = localStorage.getItem(NAV_POS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed?.x === 'number' && typeof parsed?.y === 'number') {
          return {
            x: Math.max(8, Math.min(window.innerWidth - NAV_WIDTH - 8, parsed.x)),
            y: Math.max(60, Math.min(window.innerHeight - 160, parsed.y)),
          };
        }
      }
    } catch {
      // ignore
    }
    // In Teacher Student-Preview mode, default to top-right so it never collides with Teacher's Left Dock
    return isLivePdfMode
      ? { x: 12, y: 72 }
      : { x: Math.max(12, window.innerWidth - NAV_WIDTH - 14), y: 104 };
  });

  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    lastPos?: { x: number; y: number };
  } | null>(null);
  const manualSelectUntilRef = useRef<number>(0);

  useEffect(() => {
    return subscribeWorksheetStatus(() => setStatusMap(getWorksheetBlockStatusMap()));
  }, []);

  const validIdSetRef = useRef<Set<string>>(new Set());
  validIdSetRef.current = new Set(index.allItems.map((it) => it.blockId));

  const syncVisibleBlockFromViewport = (forceDuringGlide = false) => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (!forceDuringGlide && Date.now() < manualSelectUntilRef.current) return;
    const nodes = document.querySelectorAll<HTMLElement>('[data-worksheet-block-id]');
    if (nodes.length === 0) return;

    const winH = window.innerHeight || 800;
    const targetY = Math.round(winH * 0.28);
    let bestId: string | null = null;
    let bestScore = Infinity;

    nodes.forEach((el) => {
      const bid = el.getAttribute('data-worksheet-block-id');
      if (!bid || !validIdSetRef.current.has(bid)) return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return;
      const inView = rect.bottom > 84 && rect.top < winH - 40;
      const dist = Math.abs(rect.top - targetY);
      const score = inView ? dist : dist + 10000;
      if (score < bestScore) {
        bestScore = score;
        bestId = bid;
      }
    });

    if (bestId) {
      setActiveBlockId((prev) => (prev === bestId ? prev : bestId));
    }
  };

  // Zero-idle-cost Scroll-Spy: highlights whichever worksheet block is currently in view
  useEffect(() => {
    if (typeof window === 'undefined' || index.allItems.length === 0) return;
    let rafId = 0;
    let settleTimer: ReturnType<typeof setTimeout> | null = null;

    const computeBestVisibleBlock = () => {
      rafId = 0;
      syncVisibleBlockFromViewport(false);
    };

    const scheduleSpy = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(computeBestVisibleBlock);
      }
      if (settleTimer) clearTimeout(settleTimer);
      settleTimer = setTimeout(computeBestVisibleBlock, 220);
    };

    window.addEventListener('wheel', scheduleSpy, { passive: true });
    window.addEventListener('scroll', scheduleSpy, { passive: true, capture: true });
    window.addEventListener('touchmove', scheduleSpy, { passive: true });
    window.addEventListener('touchend', scheduleSpy, { passive: true });
    window.addEventListener('pointerup', scheduleSpy, { passive: true });

    return () => {
      cancelWorksheetSmoothGlide();
      if (rafId) window.cancelAnimationFrame(rafId);
      if (settleTimer) clearTimeout(settleTimer);
      window.removeEventListener('wheel', scheduleSpy);
      window.removeEventListener('scroll', scheduleSpy, { capture: true } as EventListenerOptions);
      window.removeEventListener('touchmove', scheduleSpy);
      window.removeEventListener('touchend', scheduleSpy);
      window.removeEventListener('pointerup', scheduleSpy);
    };
  }, [index.allItems]);

  useEffect(() => {
    const onResize = () => {
      setIsNarrow(window.innerWidth < 1024);
      setPos((cur) => ({
        x: Math.max(8, Math.min(window.innerWidth - NAV_WIDTH - 8, cur.x)),
        y: Math.max(60, Math.min(window.innerHeight - 160, cur.y)),
      }));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  if (index.allItems.length === 0 || typeof document === 'undefined') return null;

  const gradableItems = index.allItems.filter((it) => it.kind !== 'youtube-video');
  const correctCount = gradableItems.filter((it) => statusMap[it.blockId] === 'correct').length;
  const totalGradable = gradableItems.length;

  const handleSelect = (blockId: string, pageIdx: number, blockY = 0) => {
    if (smoothScrollDeps) {
      manualSelectUntilRef.current = Date.now() + 900;
      smoothGlideToWorksheetBlock(smoothScrollDeps, {
        blockId,
        pageIdx,
        blockY,
        isLivePdfMode,
        onFrame: () => syncVisibleBlockFromViewport(true),
        onDone: () => {
          manualSelectUntilRef.current = Date.now() + 260;
          setActiveBlockId(blockId);
        },
      });
      return;
    }
    manualSelectUntilRef.current = Date.now() + 500;
    setActiveBlockId(blockId);
    onJumpToPage?.(pageIdx);
    window.requestAnimationFrame(() => scrollToWorksheetBlock(blockId));
  };

  const toggleMode = (toTop: boolean) => {
    setCollapsedToTop(toTop);
    try {
      localStorage.setItem(NAV_COLLAPSED_KEY, toTop ? '1' : '0');
    } catch {
      // ignore
    }
  };

  const showTopStrip = collapsedToTop || isNarrow;

  // Dynamically match the top sticky strip width & horizontal position to the rendered page card
  useEffect(() => {
    if (!showTopStrip || typeof window === 'undefined') return;
    const syncBounds = () => {
      const pageEl = document.querySelector<HTMLElement>('[data-worksheet-block-id]')?.parentElement;
      if (!pageEl) {
        setPageStripBounds(null);
        return;
      }
      const rect = pageEl.getBoundingClientRect();
      if (rect.width < 180) return;
      const vw = window.innerWidth;
      const clampedLeft = Math.max(12, Math.round(rect.left));
      const clampedRight = Math.min(vw - 12, Math.round(rect.right));
      const width = Math.max(260, clampedRight - clampedLeft);
      setPageStripBounds((prev) =>
        prev && prev.left === clampedLeft && prev.width === width
          ? prev
          : { left: clampedLeft, width }
      );
    };
    const rafId = window.requestAnimationFrame(syncBounds);
    const tId = window.setTimeout(syncBounds, 180);
    window.addEventListener('resize', syncBounds);
    window.addEventListener('wheel', syncBounds, { passive: true });
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(tId);
      window.removeEventListener('resize', syncBounds);
      window.removeEventListener('wheel', syncBounds);
    };
  }, [showTopStrip, index.allItems.length]);

  // --- OPTION B: Sticky Top Horizontal Swipeable Liquid Glass Strip ---
  if (showTopStrip) {
    return createPortal(
      <nav
        aria-label={isEl ? 'Πλοήγηση Φύλλου Εργασίας' : 'Worksheet Navigation'}
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          top: isLivePdfMode ? '56px' : '102px',
          ...(pageStripBounds
            ? {
                left: `${pageStripBounds.left}px`,
                width: `${pageStripBounds.width}px`,
              }
            : {
                left: '50%',
                transform: 'translateX(-50%)',
                maxWidth: 'calc(100vw - 24px)',
              }),
          backgroundColor: 'rgba(253, 251, 247, 0.91)',
          backdropFilter: 'blur(26px) saturate(190%)',
          WebkitBackdropFilter: 'blur(26px) saturate(190%)',
        }}
        className="fixed z-[100001] rounded-xl border border-[#dfd8cb]/95 shadow-[0_10px_28px_-10px_rgba(27,42,74,0.22),inset_0_1px_0_rgba(255,255,255,0.96)] px-2.5 py-1.5 flex items-center justify-between gap-2 text-[#1b2a4a] select-none"
      >
        <div
          style={{ touchAction: 'pan-x', WebkitOverflowScrolling: 'touch' }}
          className="flex-1 min-w-0 flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden overscroll-contain touch-pan-x"
        >
          {index.sections.map((sec, sIdx) => (
            <React.Fragment key={sec.sectionId}>
              {sIdx > 0 && <span className="text-[#cfc8ba] shrink-0">|</span>}
              <div className="flex items-center gap-1 shrink-0">
                {index.sections.length > 1 || sec.sectionId !== 'sec-default' ? (
                  <span className="text-[9.5px] font-extrabold tracking-wide text-[#465668] mr-0.5 shrink-0">
                    {stripGreekTonos(sec.title)}
                  </span>
                ) : null}
                {sec.items.map((it) => {
                  const st = statusMap[it.blockId] || 'pending';
                  const isAct = activeBlockId === it.blockId;
                  let pillCls =
                    'bg-white/85 border-[#cfc8ba] text-[#4a6278] hover:bg-white hover:text-[#1b2a4a]';
                  if (st === 'correct') {
                    pillCls = 'bg-[#e8f5ee] border-[#9bcbb1] text-[#236b47]';
                  } else if (st === 'wrong') {
                    pillCls = 'bg-[#f8ecee] border-[#d49ea7] text-[#7f1d2d]';
                  } else if (isAct) {
                    pillCls = 'bg-[#1b2a4a] border-[#1b2a4a] text-white';
                  }
                  return (
                    <button
                      key={it.blockId}
                      type="button"
                      onClick={() => handleSelect(it.blockId, it.pageIdx, it.y)}
                      title={`${it.number ? `#${it.number} · ` : ''}${it.label}`}
                      className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-[5px] border text-[11px] font-bold transition cursor-pointer shrink-0 ${pillCls}`}
                    >
                      {it.number !== null ? (
                        <>
                          <span>{it.number}</span>
                          {st === 'correct' && <span className="text-[10px]">✓</span>}
                          {st === 'wrong' && <span className="text-[10px]">✕</span>}
                        </>
                      ) : (
                        <Play className="w-2.5 h-2.5 fill-current" />
                      )}
                    </button>
                  );
                })}
              </div>
            </React.Fragment>
          ))}
        </div>

        {totalGradable > 0 && (
          <span className="px-1.5 py-0.5 rounded-[5px] bg-[#dfe7ef] text-[#1b2a4a] text-[10px] font-bold shrink-0">
            {correctCount}/{totalGradable} ✓
          </span>
        )}

        {!isNarrow && (
          <button
            type="button"
            onClick={() => toggleMode(false)}
            className="p-1 rounded-md bg-[#fdfbf7] hover:bg-white border border-[#cfc8ba] text-[#4a6278] hover:text-[#1b2a4a] transition cursor-pointer shrink-0"
            title={isEl ? 'Άνοιγμα πλαϊνού ευρετηρίου' : 'Open side index panel'}
          >
            <PanelLeft className="w-3.5 h-3.5" />
          </button>
        )}
      </nav>,
      document.body
    );
  }

  // --- OPTION A: Draggable Left Liquid Glass Index Panel ---
  return createPortal(
    <aside
      aria-label={isEl ? 'Ενότητες Φύλλου Εργασίας' : 'Worksheet Sections'}
      onPointerDown={(e) => e.stopPropagation()}
      style={{
        position: 'fixed',
        left: `${pos.x}px`,
        top: `${pos.y}px`,
        width: `${NAV_WIDTH}px`,
        zIndex: 100001,
        backgroundColor: 'rgba(253, 251, 247, 0.91)',
        backdropFilter: 'blur(26px) saturate(190%)',
        WebkitBackdropFilter: 'blur(26px) saturate(190%)',
      }}
      className="rounded-2xl border border-[#dfd8cb]/95 shadow-[0_12px_34px_-10px_rgba(27,42,74,0.22),inset_0_1px_0_rgba(255,255,255,0.96)] p-2.5 flex flex-col gap-2 text-[#1b2a4a] max-h-[calc(100vh-130px)] select-none"
    >
      {/* Draggable Header */}
      <div
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          e.stopPropagation();
          dragRef.current = {
            startX: e.clientX,
            startY: e.clientY,
            origX: pos.x,
            origY: pos.y,
          };
          const onMove = (ev: PointerEvent) => {
            const st = dragRef.current;
            if (!st) return;
            const nx = Math.round(
              Math.max(8, Math.min(window.innerWidth - NAV_WIDTH - 8, st.origX + (ev.clientX - st.startX)))
            );
            const ny = Math.round(
              Math.max(58, Math.min(window.innerHeight - 160, st.origY + (ev.clientY - st.startY)))
            );
            st.lastPos = { x: nx, y: ny };
            setPos({ x: nx, y: ny });
          };
          const onUp = () => {
            const st = dragRef.current;
            dragRef.current = null;
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            window.removeEventListener('pointercancel', onUp);
            if (st?.lastPos) {
              try {
                localStorage.setItem(NAV_POS_KEY, JSON.stringify(st.lastPos));
              } catch {
                // ignore
              }
            }
          };
          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
          window.addEventListener('pointercancel', onUp);
        }}
        className="flex items-center justify-between gap-1.5 pb-1.5 border-b border-[#dfd8cb]/85 cursor-grab active:cursor-grabbing"
        title={isEl ? 'Σύρε για μετακίνηση' : 'Drag to move'}
      >
        <div className="flex items-center gap-1 min-w-0">
          <GripVertical className="w-3.5 h-3.5 text-[#5c768d]/70 shrink-0" />
          <ListOrdered className="w-3.5 h-3.5 text-[#1b2a4a] shrink-0" />
          <span className="text-[11.5px] font-bold truncate">
            {isEl ? 'Ενότητες' : 'Sections'}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {totalGradable > 0 && (
            <span className="px-1.5 py-0.5 rounded-[5px] bg-[#dfe7ef] text-[#1b2a4a] text-[10px] font-bold">
              {correctCount}/{totalGradable} ✓
            </span>
          )}
          <button
            type="button"
            onClick={() => toggleMode(true)}
            className="p-1 rounded-md hover:bg-white text-[#5c768d] hover:text-[#1b2a4a] transition cursor-pointer"
            title={isEl ? 'Σύμπτυξη σε πάνω μπάρα' : 'Dock as top sticky strip'}
          >
            <PanelTop className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable Sections & Numbered Items */}
      <div className="overflow-y-auto space-y-2 pr-0.5">
        {index.sections.map((sec) => (
          <div key={sec.sectionId} className="space-y-1">
            {(index.sections.length > 1 || sec.sectionId !== 'sec-default') && (
              <div className="text-[9.5px] font-bold tracking-wider text-[#5c768d] px-1">
                {stripGreekTonos(sec.title)}
              </div>
            )}
            {sec.items.map((it) => {
              const st = statusMap[it.blockId] || 'pending';
              const isAct = activeBlockId === it.blockId;
              return (
                <button
                  key={it.blockId}
                  type="button"
                  onClick={() => handleSelect(it.blockId, it.pageIdx, it.y)}
                  className={`w-full flex items-center gap-1.5 px-1.5 py-1 rounded-lg text-left text-[11px] transition cursor-pointer ${
                    isAct
                      ? 'bg-[#1b2a4a] text-white font-bold shadow-xs'
                      : 'hover:bg-white/90 text-[#1b2a4a] font-semibold'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-[4px] text-[10px] font-bold flex items-center justify-center shrink-0 border ${
                      isAct
                        ? 'bg-white/20 border-white/30 text-white'
                        : st === 'correct'
                        ? 'bg-[#e8f5ee] border-[#9bcbb1] text-[#236b47]'
                        : st === 'wrong'
                        ? 'bg-[#f8ecee] border-[#d49ea7] text-[#7f1d2d]'
                        : 'bg-[#ece9e1] border-[#c9c3b6] text-[#4a6278]'
                    }`}
                  >
                    {it.number !== null ? it.number : <Play className="w-2.5 h-2.5 fill-current" />}
                  </span>
                  <span className="truncate flex-1">{it.label}</span>
                  {st === 'correct' && (
                    <span className={`text-[10px] font-bold shrink-0 ${isAct ? 'text-emerald-200' : 'text-[#236b47]'}`}>
                      ✓
                    </span>
                  )}
                  {st === 'wrong' && (
                    <span className={`text-[10px] font-bold shrink-0 ${isAct ? 'text-rose-200' : 'text-[#7f1d2d]'}`}>
                      ✕
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </aside>,
    document.body
  );
};

/**
 * Viewport-pinned wrapper mounted once in EditorPagesWorkspace (outside virtualized pages)
 * so the Student Navigation menu stays permanently sticky/fixed while scrolling across all pages.
 */
export interface WorkspaceWorksheetStudentNavProps {
  pages: NotePage[];
  isLivePdfMode: boolean;
  onJumpToPage?: (pageIdx: number) => void;
  smoothScrollDeps?: SmoothWorksheetScrollDeps;
}

export const WorkspaceWorksheetStudentNav: React.FC<WorkspaceWorksheetStudentNavProps> = ({
  pages,
  isLivePdfMode,
  onJumpToPage,
  smoothScrollDeps,
}) => {
  const [studentPreview, setStudentPreview] = useState<boolean>(() => getWorksheetStudentPreviewMode());

  useEffect(() => {
    const onToggle = (ev: Event) => {
      const detail = (ev as CustomEvent<{ enabled?: boolean }>).detail;
      setStudentPreview(Boolean(detail?.enabled));
    };
    window.addEventListener(WORKSHEET_PREVIEW_EVENT, onToggle);
    return () => window.removeEventListener(WORKSHEET_PREVIEW_EVENT, onToggle);
  }, []);

  const locale = getActiveCanvasLocale() === 'el' ? 'el' : 'en';
  const isStudentMode = Boolean(isLivePdfMode) || studentPreview;
  const notebookIndex = useMemo(
    () => computeNotebookWorksheetIndex(pages, locale),
    [pages, locale]
  );

  if (!isStudentMode || notebookIndex.allItems.length === 0) return null;

  return (
    <WorksheetStudentNavOverlay
      index={notebookIndex}
      locale={locale}
      isLivePdfMode={isLivePdfMode}
      onJumpToPage={onJumpToPage}
      smoothScrollDeps={smoothScrollDeps}
    />
  );
};

export default WorkspaceWorksheetStudentNav;
