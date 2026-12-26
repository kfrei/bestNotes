import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { LayoutGrid, Trash2 } from 'lucide-react';
import {
  getEffectivePaperColor,
  getPageLogicalHeight,
  getPageLogicalWidth,
  type Notebook,
  type NotePage,
  type TextObject,
} from '../../types/note';
import { computeResistorOrSpringPoints } from '../../utils/geometryAndAlgorithms';
import { PageHeatSimsThumbCanvas } from '../PageHeatSimsThumbCanvas';

export interface PageThumbnailsModalProps {
  open: boolean;
  onClose: () => void;
  activeNotebook: Notebook;
  activePageIndex: number;
  thumbnailCols: 3 | 4;
  isLightweightDocMode: boolean;
  scrollToPageIndex: (idx: number) => void;
  deletePageAtIndex: (idx: number) => void;
  reorderPageAtIndex?: (fromIdx: number, toIdx: number) => void;
  resolvePageBackgroundUrl: (
    notebookId: string,
    page: NotePage,
    variant: 'full' | 'thumb'
  ) => string | undefined;
  renderSvgPageTextsPreview: (
    texts: TextObject[] | undefined,
    pW: number,
    pH: number,
    atomSims?: NotePage['atomSims']
  ) => React.ReactNode;
}

const PageThumbnailsModalInner: React.FC<PageThumbnailsModalProps> = ({
  open,
  onClose,
  activeNotebook,
  activePageIndex,
  thumbnailCols,
  isLightweightDocMode,
  scrollToPageIndex,
  deletePageAtIndex,
  reorderPageAtIndex,
  resolvePageBackgroundUrl,
  renderSvgPageTextsPreview,
}) => {
  const [thumbModalScrollTop, setThumbModalScrollTop] = useState<number>(0);
  const thumbModalGridScrollRef = useRef<HTMLDivElement | null>(null);
  const [dragState, setDragState] = useState<{
    fromIdx: number;
    overIdx: number;
    dx: number;
    dy: number;
  } | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const pressOriginRef = useRef<{
    idx: number;
    startX: number;
    startY: number;
    pointerId: number;
  } | null>(null);
  const dragStateRef = useRef<{
    fromIdx: number;
    overIdx: number;
    dx: number;
    dy: number;
  } | null>(null);
  const suppressNextClickRef = useRef<boolean>(false);

  const clearLongPressTimer = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  React.useEffect(() => {
    if (!open) {
      clearLongPressTimer();
      dragStateRef.current = null;
      setDragState(null);
      return;
    }

    const findCardIndexAtPoint = (clientX: number, clientY: number): number | null => {
      const container = thumbModalGridScrollRef.current;
      if (!container) return null;
      const cards = container.querySelectorAll<HTMLElement>('[data-thumb-page-idx]');
      for (let i = 0; i < cards.length; i++) {
        const rect = cards[i].getBoundingClientRect();
        if (
          clientX >= rect.left &&
          clientX <= rect.right &&
          clientY >= rect.top &&
          clientY <= rect.bottom
        ) {
          const idx = Number(cards[i].dataset.thumbPageIdx);
          if (Number.isFinite(idx)) return idx;
        }
      }
      return null;
    };

    const onWinPointerMove = (ev: PointerEvent) => {
      const press = pressOriginRef.current;
      if (press && ev.pointerId === press.pointerId && !dragStateRef.current) {
        if (Math.hypot(ev.clientX - press.startX, ev.clientY - press.startY) > 10) {
          clearLongPressTimer();
          pressOriginRef.current = null;
        }
        return;
      }

      const activeDrag = dragStateRef.current;
      if (!activeDrag || !press || ev.pointerId !== press.pointerId) return;
      ev.preventDefault();

      const dx = ev.clientX - press.startX;
      const dy = ev.clientY - press.startY;
      const hitIdx = findCardIndexAtPoint(ev.clientX, ev.clientY);
      const nextOver = hitIdx !== null ? hitIdx : activeDrag.overIdx;
      const nextState = {
        fromIdx: activeDrag.fromIdx,
        overIdx: nextOver,
        dx,
        dy,
      };
      dragStateRef.current = nextState;
      setDragState(nextState);

      // Auto-scroll near top/bottom edge of thumbnail grid
      const container = thumbModalGridScrollRef.current;
      if (container) {
        const cRect = container.getBoundingClientRect();
        if (ev.clientY < cRect.top + 54) {
          container.scrollTop = Math.max(0, container.scrollTop - 14);
        } else if (ev.clientY > cRect.bottom - 54) {
          container.scrollTop += 14;
        }
      }
    };

    const finishDrag = (ev: PointerEvent) => {
      const press = pressOriginRef.current;
      if (press && ev.pointerId !== press.pointerId) return;
      clearLongPressTimer();
      const activeDrag = dragStateRef.current;
      pressOriginRef.current = null;
      if (activeDrag) {
        suppressNextClickRef.current = true;
        window.setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 120);
        if (
          reorderPageAtIndex &&
          activeDrag.overIdx !== activeDrag.fromIdx
        ) {
          reorderPageAtIndex(activeDrag.fromIdx, activeDrag.overIdx);
        }
        dragStateRef.current = null;
        setDragState(null);
      }
    };

    window.addEventListener('pointermove', onWinPointerMove, { passive: false });
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
    return () => {
      clearLongPressTimer();
      window.removeEventListener('pointermove', onWinPointerMove);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
    };
  }, [open, reorderPageAtIndex]);

  if (!open) return null;

  const totalRows = Math.max(1, Math.ceil(activeNotebook.pages.length / thumbnailCols));
  const scrollEl = thumbModalGridScrollRef.current;
  const estRowHeight =
    scrollEl && scrollEl.scrollHeight > 200
      ? Math.max(180, scrollEl.scrollHeight / totalRows)
      : 445;
  const viewportH = scrollEl && scrollEl.clientHeight > 100 ? scrollEl.clientHeight : 880;
  const firstVisibleRow = Math.max(0, Math.floor(thumbModalScrollTop / estRowHeight) - 3);
  const lastVisibleRow = Math.min(
    totalRows - 1,
    Math.ceil((thumbModalScrollTop + viewportH) / estRowHeight) + 3
  );
  const firstVisibleIdx = firstVisibleRow * thumbnailCols;
  const lastVisibleIdx = (lastVisibleRow + 1) * thumbnailCols - 1;

  const [pos, setPos] = useState<{ top: number; left: number; width: number; height: number; originX: number }>({
    top: 56,
    left: 100,
    width: 960,
    height: 620,
    originX: 600,
  });
  const [entered, setEntered] = useState(false);
  const [settled, setSettled] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    if (!open || typeof window === 'undefined') return;
    const updatePos = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const width = Math.min(1024, vw - 24);
      const trigger = document.querySelector('[data-popover-trigger="thumbnails"]') as HTMLElement | null;
      const rect = trigger?.getBoundingClientRect();
      const top = rect && rect.bottom > 0 ? Math.round(rect.bottom + 10) : 56;
      const left = Math.max(12, Math.round((vw - width) / 2));
      const originX = rect
        ? Math.max(24, Math.min(width - 24, Math.round(rect.left + rect.width / 2 - left)))
        : Math.round(width / 2);
      const height = Math.max(320, Math.min(Math.round(vh * 0.82), vh - top - 16));
      setPos({ top, left, width, height, originX });
    };
    updatePos();
    window.addEventListener('resize', updatePos);
    return () => window.removeEventListener('resize', updatePos);
  }, [open]);

  useEffect(() => {
    if (!open) {
      setEntered(false);
      setSettled(false);
      return;
    }
    setEntered(false);
    setSettled(false);
    let settleTimer: number | null = null;
    const rafId = window.requestAnimationFrame(() => {
      setEntered(true);
      settleTimer = window.setTimeout(() => setSettled(true), 290);
    });
    const onOutside = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (panelRef.current?.contains(target)) return;
      if (target.closest?.('[data-popover-trigger="thumbnails"]')) return;
      onClose();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('pointerdown', onOutside, true);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      window.removeEventListener('pointerdown', onOutside, true);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={panelRef}
      data-ui-panel="true"
      data-popover-panel="thumbnails"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      style={{
        zIndex: 100050,
        top: pos.top,
        left: pos.left,
        width: pos.width,
        height: pos.height,
        transformOrigin: `${pos.originX}px 0px`,
        backdropFilter: 'blur(24px) saturate(190%)',
        WebkitBackdropFilter: 'blur(24px) saturate(190%)',
        opacity: entered ? 1 : 0,
        transform: settled
          ? undefined
          : entered
            ? 'translate3d(0, 0, 0) scale(1)'
            : 'translate3d(0, -10px, 0) scale(0.95)',
        transition: settled
          ? undefined
          : 'opacity 190ms cubic-bezier(0.22, 1, 0.36, 1), transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
      className="fixed rounded-2xl ipados-liquid-glass bg-[#fdfbf7]/36 text-[#2c3e50] border border-white/85 shadow-[0_24px_60px_-12px_rgba(27,42,74,0.26),0_6px_18px_-4px_rgba(27,42,74,0.08),inset_0_1px_1px_rgba(255,255,255,0.95)] ring-1 ring-black/5 overflow-hidden flex flex-col"
    >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#234978] text-white shrink-0 flex-wrap gap-2">
          <div className="flex items-center gap-2.5">
            <LayoutGrid className="w-5 h-5 text-[#dfd8cb]" />
            <div>
              <h2 id="thumbnailsDialogTitle" className="text-sm sm:text-base font-bold">
                Μικρογραφίες Σελίδων — {activeNotebook.title}
              </h2>
              <p className="text-[11px] text-[#dfd8cb]/80">
                Σύνολο: {activeNotebook.pages.length} σελίδες • Πάτησε για μετάβαση
                {!isLightweightDocMode && reorderPageAtIndex && activeNotebook.pages.length > 1
                  ? ' • Παρατεταμένο πάτημα για αλλαγή σειράς'
                  : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {activeNotebook.pages.length > 6 && (
              <div className="flex items-center gap-2 bg-white/10 px-3 py-1 rounded-xl text-xs">
                <span className="text-[#efebe3] font-semibold whitespace-nowrap">
                  Σελ. {activePageIndex + 1}/{activeNotebook.pages.length}
                </span>
                <input
                  type="range"
                  min={1}
                  max={activeNotebook.pages.length}
                  value={activePageIndex + 1}
                  onChange={(e) => {
                    const targetIdx = Math.max(
                      0,
                      Math.min(activeNotebook.pages.length - 1, Number(e.target.value) - 1)
                    );
                    scrollToPageIndex(targetIdx);
                    const sc = thumbModalGridScrollRef.current;
                    if (sc) {
                      const cardEl = sc.querySelector(
                        `[data-thumb-page-idx="${targetIdx}"]`
                      ) as HTMLElement | null;
                      const rows = Math.max(
                        1,
                        Math.ceil(activeNotebook.pages.length / thumbnailCols)
                      );
                      const rowH = sc.scrollHeight > 200 ? sc.scrollHeight / rows : 445;
                      const targetScroll = cardEl
                        ? Math.max(0, cardEl.offsetTop - 72)
                        : Math.max(0, Math.floor(targetIdx / thumbnailCols) * rowH - 72);
                      sc.scrollTop = targetScroll;
                      setThumbModalScrollTop(targetScroll);
                    }
                  }}
                  className="w-28 sm:w-40 accent-[#234978] cursor-pointer"
                  title="Γρήγορη κύλιση σε οποιαδήποτε σελίδα"
                />
              </div>
            )}
            <button
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold text-white cursor-pointer transition"
            >
              Κλείσιμο ✕
            </button>
          </div>
        </div>

        {/* Virtualized Scrollable Thumbnail Grid */}
        <div
          ref={(el) => {
            thumbModalGridScrollRef.current = el;
            if (el && el.dataset.scrolledToActive !== '1') {
              el.dataset.scrolledToActive = '1';
              window.requestAnimationFrame(() => {
                const cardEl = el.querySelector(
                  `[data-thumb-page-idx="${activePageIndex}"]`
                ) as HTMLElement | null;
                const rows = Math.max(
                  1,
                  Math.ceil(activeNotebook.pages.length / thumbnailCols)
                );
                const rowH = el.scrollHeight > 200 ? el.scrollHeight / rows : 445;
                const targetScroll = cardEl
                  ? Math.max(0, cardEl.offsetTop - 72)
                  : Math.max(0, Math.floor(activePageIndex / thumbnailCols) * rowH - 72);
                el.scrollTop = targetScroll;
                setThumbModalScrollTop(targetScroll);
              });
            }
          }}
          onScroll={(e) => setThumbModalScrollTop(e.currentTarget.scrollTop)}
          style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
          className="flex-1 overflow-y-auto p-5"
        >
          <div
            className={`grid gap-5 ${
              thumbnailCols === 3
                ? 'grid-cols-2 sm:grid-cols-3'
                : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4'
            }`}
          >
            {activeNotebook.pages.map((pObj, pIdx) => {
              const isSelectedPage = pIdx === activePageIndex;
              const pW = getPageLogicalWidth(pObj);
              const pH = getPageLogicalHeight(pObj);
              const isThumbInWindow =
                activeNotebook.pages.length <= 24 ||
                (pIdx >= firstVisibleIdx && pIdx <= lastVisibleIdx) ||
                Math.abs(pIdx - activePageIndex) <= 6;
              const hasOverlayContent =
                (pObj.strokes?.length || 0) > 0 ||
                (pObj.images?.length || 0) > 0 ||
                (pObj.texts?.length || 0) > 0 ||
                (pObj.heatSims?.length || 0) > 0 ||
                Boolean(pObj.atomSims?.some((s) => s.showReactionEquation));

              const isDraggingThis = dragState?.fromIdx === pIdx;
              const isDropTarget =
                dragState !== null && dragState.overIdx === pIdx && dragState.fromIdx !== pIdx;

              return (
                <div
                  key={pObj.id}
                  data-thumb-page-idx={pIdx}
                  onPointerDown={(e) => {
                    if (isLightweightDocMode || !reorderPageAtIndex || activeNotebook.pages.length <= 1) return;
                    if ((e.target as HTMLElement | null)?.closest('button')) return;
                    if (e.button !== 0 && e.pointerType === 'mouse') return;
                    clearLongPressTimer();
                    const startX = e.clientX;
                    const startY = e.clientY;
                    const pointerId = e.pointerId;
                    pressOriginRef.current = { idx: pIdx, startX, startY, pointerId };
                    longPressTimerRef.current = window.setTimeout(() => {
                      const nextDrag = { fromIdx: pIdx, overIdx: pIdx, dx: 0, dy: 0 };
                      dragStateRef.current = nextDrag;
                      setDragState(nextDrag);
                      try {
                        (window as any)?.webkit?.messageHandlers?.explainboardsNative?.postMessage?.({
                          type: 'haptic',
                          style: 'medium',
                        });
                      } catch {
                        // ignore
                      }
                    }, 300);
                  }}
                  style={
                    isDraggingThis && dragState
                      ? {
                          transform: `translate3d(${dragState.dx}px, ${dragState.dy}px, 0) scale(1.04)`,
                          zIndex: 40,
                          pointerEvents: 'none',
                          touchAction: 'none',
                        }
                      : undefined
                  }
                  className={`group flex flex-col rounded-xl bg-white border-2 transition overflow-hidden select-none ${
                    isDraggingThis
                      ? 'border-[#234978] shadow-2xl ring-4 ring-[#234978]/30 opacity-95'
                      : isDropTarget
                      ? 'border-[#234978] border-dashed ring-4 ring-[#234978]/25 bg-[#234978]/5 scale-[0.97]'
                      : isSelectedPage
                      ? 'border-[#234978] ring-2 ring-[#234978]/25 bg-[#efebe3]/30 shadow-xs hover:shadow-md'
                      : 'border-[#dfd8cb] hover:border-[#234978] shadow-xs hover:shadow-md'
                  }`}
                >
                  <div
                    onClick={() => {
                      if (suppressNextClickRef.current || dragStateRef.current) return;
                      scrollToPageIndex(pIdx);
                      onClose();
                    }}
                    style={{
                      aspectRatio: `${pW} / ${pH}`,
                      minHeight: '200px',
                      backgroundColor:
                        pObj.backgroundDataUrl || pObj.pdfPageNumber
                          ? '#ffffff'
                          : getEffectivePaperColor(pObj),
                    }}
                    className="relative w-full overflow-hidden cursor-pointer flex items-center justify-center"
                  >
                    <div
                      className={`absolute top-2 left-2 z-10 px-2.5 py-0.5 rounded-full text-xs font-bold shadow-xs ${
                        isSelectedPage ? 'bg-[#234978] text-white' : 'bg-[#2c3e50]/85 text-white'
                      }`}
                    >
                      {pIdx + 1}
                    </div>

                    {isSelectedPage && (
                      <div className="absolute top-2 right-2 z-10 px-2 py-0.5 rounded-full bg-[#234978] text-white text-[10px] font-bold shadow-xs">
                        Ενεργή
                      </div>
                    )}

                    {(!isLightweightDocMode || activeNotebook.pages.length > 1) && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deletePageAtIndex(pIdx);
                        }}
                        className="absolute bottom-2.5 right-2.5 z-10 p-2.5 rounded-xl bg-[#fdf6f6] hover:bg-[#b91c1c] text-[#b91c1c] hover:text-white border border-[#f3d4d4] shadow-md transition cursor-pointer"
                        title="Διαγραφή αυτής της σελίδας"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    )}

                    {isThumbInWindow &&
                      (() => {
                        const thumbBgUrl = resolvePageBackgroundUrl(
                          activeNotebook.id,
                          pObj,
                          'thumb'
                        );
                        return thumbBgUrl ? (
                          <img
                            src={thumbBgUrl}
                            alt={pObj.title}
                            decoding="async"
                            className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                          />
                        ) : null;
                      })()}

                    {isThumbInWindow && hasOverlayContent && (
                      <svg
                        viewBox={`0 0 ${pW} ${pH}`}
                        className="absolute inset-0 w-full h-full pointer-events-none"
                      >
                        {(pObj.images || []).map((im) => (
                          <image
                            key={im.id}
                            href={
                              im.dataUrl?.startsWith('/mind_maps/')
                                ? im.dataUrl.replace(/\.png(\?.*)?$/i, '.webp$1')
                                : im.dataUrl
                            }
                            x={im.x}
                            y={im.y}
                            width={im.width}
                            height={im.height}
                            preserveAspectRatio="none"
                          />
                        ))}
                        {pObj.strokes.map((st) => {
                          if (st.points.length === 0) return null;
                          if (st.points.length === 1) {
                            return (
                              <circle
                                key={st.id}
                                cx={st.points[0].x}
                                cy={st.points[0].y}
                                r={Math.max(3, st.width)}
                                fill={st.color}
                              />
                            );
                          }
                          const renderPts =
                            (st.shapeType === 'resistor' || st.shapeType === 'spring') &&
                            st.points.length >= 4
                              ? computeResistorOrSpringPoints(st.shapeType, st.points)
                              : st.points;
                          const ptsStr = renderPts
                            .map((pt) => `${Math.round(pt.x)},${Math.round(pt.y)}`)
                            .join(' ');
                          return (
                            <polyline
                              key={st.id}
                              fill={st.fillStyle && st.fillStyle !== 'none' ? st.color : 'none'}
                              fillOpacity={Math.max(
                                0.05,
                                Math.min(0.95, (100 - (st.fillTransparency ?? 90)) / 100)
                              )}
                              stroke={st.color}
                              strokeWidth={Math.max(3, st.width * 1.6)}
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              opacity={st.opacity ?? 1}
                              points={ptsStr}
                            />
                          );
                        })}
                        {renderSvgPageTextsPreview(pObj.texts, pW, pH, pObj.atomSims)}
                      </svg>
                    )}

                    {isThumbInWindow && pObj.heatSims && pObj.heatSims.length > 0 && (
                      <PageHeatSimsThumbCanvas
                        page={pObj}
                        width={pW}
                        height={pH}
                        scale={0.45}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>,
    document.body
  );
};

export const PageThumbnailsModal = React.memo(PageThumbnailsModalInner);
