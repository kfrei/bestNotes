import React, { useRef, useState } from 'react';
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
  resolvePageBackgroundUrl: (
    notebookId: string,
    page: NotePage,
    variant: 'full' | 'thumb'
  ) => string | undefined;
  renderSvgPageTextsPreview: (
    texts: TextObject[] | undefined,
    pW: number,
    pH: number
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
  resolvePageBackgroundUrl,
  renderSvgPageTextsPreview,
}) => {
  const [thumbModalScrollTop, setThumbModalScrollTop] = useState<number>(0);
  const thumbModalGridScrollRef = useRef<HTMLDivElement | null>(null);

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

  return (
    <div
      onClick={onClose}
      style={{ zIndex: 100050 }}
      className="fixed inset-0 bg-slate-900/40 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div
        data-ui-panel="true"
        data-popover-panel="thumbnails"
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        style={{ width: '94vw', maxWidth: '1024px', height: '85vh' }}
        className="rounded-2xl ipados-liquid-glass bg-[#fdfbf7]/38 backdrop-blur-2xl backdrop-saturate-200 text-[#2c3e50] border border-white/85 shadow-[0_24px_60px_-12px_rgba(0,0,0,0.22),inset_0_1px_1px_rgba(255,255,255,0.95)] ring-1 ring-black/5 overflow-hidden flex flex-col"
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
                Σύνολο: {activeNotebook.pages.length} σελίδες • Πάτησε σε οποιαδήποτε σελίδα για
                άμεση μετάβαση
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
                (pObj.heatSims?.length || 0) > 0;

              return (
                <div
                  key={pObj.id}
                  data-thumb-page-idx={pIdx}
                  className={`group flex flex-col rounded-xl bg-white border-2 shadow-xs hover:shadow-md transition overflow-hidden ${
                    isSelectedPage
                      ? 'border-[#234978] ring-2 ring-[#234978]/25 bg-[#efebe3]/30'
                      : 'border-[#dfd8cb] hover:border-[#234978]'
                  }`}
                >
                  <div
                    onClick={() => {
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

                    {!isLightweightDocMode && (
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
                        {renderSvgPageTextsPreview(pObj.texts, pW, pH)}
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
      </div>
    </div>
  );
};

export const PageThumbnailsModal = React.memo(PageThumbnailsModalInner);
