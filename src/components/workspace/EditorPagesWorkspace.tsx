import React from "react";
import { BezierPoint, StrokeObject, TextFontStyle, getEffectivePaperColor, getPageLogicalHeight, getPageLogicalWidth } from "../../types/note";
import { Eraser, Highlighter, Lasso, Magnet, Pen, Plus, Radio, RotateCcw, RotateCw, Trash2, Undo2, X } from "lucide-react";
import { HIGHLIGHTER_COLOR_SLOTS } from "../../canvas-tools";
import { PageHeatSimsThumbCanvas } from "../PageHeatSimsThumbCanvas";
import { syncVisiblePdfWindow, type PdfQualityMode } from "../../utils/lazyPdfAndDrive";
import { computeVisiblePdfIndexWindow } from "../../utils/pdfVisibleRangeController";
import { RulerOverlay } from "../canvas/RulerOverlay";
import { get3DExtrudeHandleAnchorAndPos, hasExtrude3D, is3DStudioShape } from "../../utils/extrude3DRenderer";
import type { ShadingStyle3D } from "../../utils/extrude3DRenderer";
import { computeFreehandKeyNodeIndices, convertPlainTextToMathLatex, splitAndCleanMathLatexLines } from "../../utils/geometryAndAlgorithms";
import { findAngleVertexAtPoint, isSameAngleEditor } from "../../utils/interactiveAngleTool";
import { getCachedKatex, loadKatex } from "../../utils/lazyKatex";
import { saveNotebooksToLocalAndIdb } from "../../services/storage";
import { validateAndCorrectChemicalEquation } from "../../utils/periodicTableData";
import { LivePdfPageBadgeOverlay } from "../../features/livePdf/LivePdfPageBadgeOverlay";
import { buildLivePdfShareUrl, isNotebookPublishedAsLivePdf } from "../../features/livePdf/livePdfCloudService";
import type { Notebook, NotePage } from "../../types/note";

export interface EditorPagesWorkspaceCtx {
  activeNotebook: Notebook;
  activePage: NotePage;
  selectedStrokeIds: string[];
  selectedImageId: string | null;
  selectedImageIds: string[];
  selectedLassoTextIds: string[];
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  setSelectedStrokeIds: React.Dispatch<React.SetStateAction<string[]>>;
  setSelectedImageIds: React.Dispatch<React.SetStateAction<string[]>>;
  setSelectedLassoTextIds: React.Dispatch<React.SetStateAction<string[]>>;
  [key: string]: any;
}

export const EditorPagesWorkspace: React.FC<{ ctx: EditorPagesWorkspaceCtx }> = ({ ctx }) => {
  const {
    DEFAULT_PAGE_RULER_STATE,
    activeBezierNodeRef,
    activeCanvasMapRef,
    activeCanvasRef,
    activeChemCorrection,
    activeChemCorrectionRef,
    activeCtxRef,
    activeDeleteNodeRef,
    activeDrawingPageIndexRef,
    activeNodeStrokeId,
    activeNotebook,
    activePage,
    activePageIndex,
    activeTextFloatingBarRef,
    activeTextRange,
    activeTextRangeRef,
    activeTool,
    adjustTextSpansOnEdit,
    applyColorToSelection,
    applyStyleToTextRange,
    applyTextDragMove,
    canDeleteStrokeNode,
    cancelScrollMomentum,
    clearActiveOverlay,
    colorSlots,
    computeRulerPointerReadout,
    currentUser,
    deletePageAtIndex,
    draggingNodeIdx,
    draggingTextRef,
    duplicatePageAtIndex,
    editingCaretRange,
    editingTextId,
    enterStudentLivePdfView,
    findSelectableObjectAtPagePoint,
    finishTextDrag,
    focusAndPlaceCaretInTextBox,
    focusedNodeUi,
    getActiveRangeForText,
    getDefaultTextLineHeight,
    getEffectiveRulerGeometry,
    getEffectiveTextBold,
    getEffectiveTextFontFamily,
    getEffectiveTextShadow,
    getRangeEffectiveStyle,
    getSelectionBounds,
    getSelectionCombinedBox,
    getTextCaretAndWordAtPoint,
    getTextFontCss,
    handleAddSelectedToShapeLibrary,
    getTextShadowCss,
    handleAlignSelected,
    handleCheckChemistryInTextBox,
    handleConvertSelectedStrokesToPolygon,
    handleConvertTextToMath,
    handleCreate3DMoleculeFromTextBox,
    handleCreateMathGraphFromTextBox,
    handleDeleteSingleNode,
    handleGroupSelected,
    handleInsertPowerCaretInText,
    handleInsertSubscriptInText,
    handleOpenAiAnimateForSelection,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handleRotatePage,
    handleToggleNodeBezier,
    handleUndo,
    handleUngroupSelected,
    hasAnySimOverlayOnActivePage,
    heatSim,
    heatStopwatchRunning,
    hoverAddNodePreviewRef,
    insertPageAtIndex,
    isCleanProjectorMode,
    isClientPointOnTextElementGlyphs,
    isDirectNodeTool,
    isLightweightDocMode,
    isLivePdfMode,
    isMathGraphAnimating,
    isPagePointOnTextGlyphs,
    isReadyMadeSimComponent,
    isShapeWithoutNodes,
    lastChemCorrectionClickTimeRef,
    lastProgrammaticSelectionTimeRef,
    lastTextBarDirectTapTimeRef,
    lastTextCreatedTimeRef,
    lastTextTapRef,
    mathGraphAnimCanvasRef,
    measureWrappedTextLayout,
    mountedCanvasNodesRef,
    multiPageSpreadCols,
    nodeMagnetState,
    notebooksRef,
    outsidePanDragRef,
    overCanvasDirtyMapRef,
    overTextCanvasMapRef,
    overTextCanvasRef,
    pageControlsVisible,
    pageWidth,
    pan,
    paperTransformElRef,
    pendingCaretSelectionRef,
    pinchStateRef,
    pullAddPageState,
    pushUndoSnapshot,
    releaseActiveTextBox,
    renderPopStyledWords,
    renderStaticSceneRef,
    renderSvgPageTextsPreview,
    resolvePageBackgroundUrl,
    resolveTextResizeHandleFromRect,
    rulersByPageId,
    scheduleCoalescedStaticRender,
    scrollToPageIndex,
    selectedImageId,
    selectedImageIds,
    selectedLassoTextIds,
    selectedStrokeIds,
    selectedTextId,
    setActiveAngleEditor,
    setActiveChemCorrection,
    setActiveNodeStrokeId,
    setActivePageIndex,
    setActiveTextRange,
    setActiveTool,
    setEditingCaretRange,
    setEditingTextId,
    setFocusedNodeUiSynced,
    setRulerState,
    setSelectedImageId,
    setSelectedImageIds,
    setSelectedLassoTextIds,
    setSelectedStrokeIds,
    setSelectedTextId,
    setShowToolSubBar,
    setSqueezePalettePos,
    setSymmetricBezierHandles,
    setTextAlign,
    setTextBold,
    setTextFontFamily,
    setTextFontSize,
    setTextShadow,
    showToast,
    handleSimCanvasRef,
    squeezePalettePos,
    staticCanvasMapRef,
    staticCanvasRef,
    staticPageRenderCacheRef,
    strokeColor,
    suppressNextUndoRecordRef,
    suppressTrustedTextBarClickUntilRef,
    symmetricBezierHandles,
    textBarDirectPointerActiveRef,
    textEditUndoRecordedForIdRef,
    textFontSize,
    totalDocumentHeightRef,
    triggerPageControlsVisibility,
    updateActivePage,
    wakeSimCanvas,
    workspaceRef,
    zoom,
    zoomRef,
    CANVAS_DPR,
    LazyAiAnimatedImageOverlay,
    PAGE_GAP
  } = ctx;

  const [, setKatexReadyTick] = React.useState(0);
  const hasAnyMathTextInNotebook = React.useMemo(
    () => (activeNotebook.pages || []).some((p) => (p.texts || []).some((t) => Boolean(t.isMath && t.latex))),
    [activeNotebook.pages]
  );

  React.useEffect(() => {
    if (!hasAnyMathTextInNotebook || getCachedKatex()) return;
    let cancelled = false;
    void loadKatex().then(() => {
      if (!cancelled) setKatexReadyTick((v) => v + 1);
    });
    return () => {
      cancelled = true;
    };
  }, [hasAnyMathTextInNotebook]);

  // Visible-range PDF window coordinator: prefetches visible neighborhood on-demand & evicts off-window full-res bitmaps
  React.useEffect(() => {
    const pages = activeNotebook.pages || [];
    const curPage = pages[activePageIndex];
    if (!curPage || typeof curPage.pdfPageNumber !== 'number') return;
    const pdfKey = curPage.pdfSourceId || activeNotebook.id;
    const { startIdx, endIdx, prefetchQuality } = computeVisiblePdfIndexWindow(
      activePageIndex,
      pages.length,
      multiPageSpreadCols
    );
    const visibleNums: number[] = [];
    for (let idx = startIdx; idx <= endIdx; idx++) {
      const p = pages[idx];
      if (p && typeof p.pdfPageNumber === 'number' && (p.pdfSourceId || activeNotebook.id) === pdfKey) {
        visibleNums.push(p.pdfPageNumber);
      }
    }
    syncVisiblePdfWindow(pdfKey, visibleNums, curPage.pdfPageNumber, prefetchQuality);
  }, [activeNotebook.id, activeNotebook.pages.length, activePageIndex, multiPageSpreadCols]);

  return (
    <>
            <div
              ref={paperTransformElRef}
              style={{
                transformOrigin: '50% 0',
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
                willChange: 'transform',
                gap: `${PAGE_GAP}px`,
                ...(multiPageSpreadCols > 1
                  ? {
                      display: 'grid',
                      gridTemplateColumns: `repeat(${multiPageSpreadCols}, max-content)`,
                      justifyItems: 'center',
                      alignItems: 'start',
                    }
                  : {}),
              }}
              className={
                multiPageSpreadCols > 1
                  ? 'relative shrink-0'
                  : 'relative flex flex-col items-center shrink-0'
              }
            >
              {/* GOODNOTES PULL-TO-ADD-PAGE PEEK ABOVE FIRST PAGE */}
              {!isLightweightDocMode && multiPageSpreadCols <= 1 && pullAddPageState?.side === 'top' && (
                <div
                  style={{ width: pageWidth, height: 150, top: -168 }}
                  className="absolute left-0 rounded-b-xl bg-[#fffdf7] border-2 border-dashed border-[#234978] shadow-lg flex flex-col items-center justify-end pb-4 pointer-events-none z-30"
                >
                  <div className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#234978] text-white text-xs font-bold shadow">
                    <Plus className="w-4 h-4" />
                    <span>
                      Κράτα για προσθήκη Νέας Σελίδας στην αρχή ({pullAddPageState.progress}%)
                    </span>
                  </div>
                  <div className="w-48 h-1.5 bg-slate-200 rounded-full mt-2 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 transition-all duration-75"
                      style={{ width: `${pullAddPageState.progress}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Render All Pages (Vertical Single Column OR Multi-Column Side-by-Side Spread when <= 40% Zoom) */}
              {activeNotebook.pages.map((pageObj, pageIdx) => {
                const pW = getPageLogicalWidth(pageObj);
                const pH = getPageLogicalHeight(pageObj);
                const isCurrentActive = pageIdx === activePageIndex;
                const pageDist = Math.abs(pageIdx - activePageIndex);
                const activeRow =
                  multiPageSpreadCols > 1
                    ? Math.floor(activePageIndex / multiPageSpreadCols)
                    : activePageIndex;
                const pageRow =
                  multiPageSpreadCols > 1
                    ? Math.floor(pageIdx / multiPageSpreadCols)
                    : pageIdx;
                const rowDist = Math.abs(pageRow - activeRow);
                // Keep 2x Retina GPU canvases strictly to activePageIndex ± 1 (max 3 pages in single-column, or ± 1 row in spread) to cut iPad VRAM by ~75%!
                const isCanvasMounted =
                  multiPageSpreadCols > 1 ? rowDist <= 1 : pageDist <= 1;
                // Tight visible-range window on large textbooks (>24 pages): max ±3 pages (7 decoded <img> bitmaps max on iOS WebKit!)
                const isPreviewImgMounted =
                  activeNotebook.pages.length <= 16 ||
                  (multiPageSpreadCols > 1 ? rowDist <= 3 : pageDist <= 3);
                // Proportional Level-of-Detail (LOD) based on pages per row & distance from active page
                const desiredPdfQuality: PdfQualityMode =
                  multiPageSpreadCols >= 5
                    ? 'thumb'
                    : multiPageSpreadCols >= 3
                    ? rowDist <= 1
                      ? 'med'
                      : 'thumb'
                    : multiPageSpreadCols === 2
                    ? rowDist <= 1
                      ? 'high'
                      : 'thumb'
                    : pageDist <= 1 || activeNotebook.pages.length <= 6
                    ? 'full'
                    : pageDist <= 2
                    ? 'med'
                    : 'thumb';
                const resolvedBgUrl =
                  isCanvasMounted || isPreviewImgMounted
                    ? resolvePageBackgroundUrl(activeNotebook.id, pageObj, desiredPdfQuality)
                    : undefined;

                // Goodnotes-style Viewport Virtualization:
                // Never allocate 2x Retina GPU canvases or decoded <img> textures for pages outside the visible range!
                if (!isCanvasMounted && !isPreviewImgMounted) {
                  return (
                    <div
                      key={pageObj.id}
                      style={{
                        width: pW,
                        height: pH,
                        contain: 'strict',
                        backgroundColor: getEffectivePaperColor(pageObj),
                      }}
                      onPointerDown={() => {
                        activeDrawingPageIndexRef.current = pageIdx;
                        setActivePageIndex(pageIdx);
                      }}
                      className="relative border border-slate-200/70 shrink-0 select-none"
                    />
                  );
                }

                if (!isCanvasMounted) {
                  const hasPreviewOverlay =
                    isPreviewImgMounted &&
                    ((pageObj.strokes?.length || 0) > 0 ||
                      (pageObj.images?.length || 0) > 0 ||
                      (pageObj.texts?.length || 0) > 0 ||
                      (pageObj.heatSims?.length || 0) > 0);
                  return (
                    <div
                      key={pageObj.id}
                      style={{
                        width: pW,
                        height: pH,
                        backgroundColor: resolvedBgUrl ? '#ffffff' : getEffectivePaperColor(pageObj),
                      }}
                      onPointerDown={() => {
                        activeDrawingPageIndexRef.current = pageIdx;
                        setActivePageIndex(pageIdx);
                      }}
                      className="relative shadow-md border border-slate-200/80 shrink-0 select-none"
                    >
                      {!isCleanProjectorMode && isPreviewImgMounted && (
                        <div className="absolute -top-7 left-0 right-0 flex items-center justify-between px-1 select-none z-20 pointer-events-none">
                          <span
                            className={`text-xs font-bold transition-opacity duration-500 text-slate-600 ${
                              pageControlsVisible ? 'opacity-100' : 'opacity-0'
                            }`}
                          >
                            Σελίδα {pageIdx + 1} από {activeNotebook.pages.length} — {pageObj.title}
                          </span>
                        </div>
                      )}
                      {isPreviewImgMounted && resolvedBgUrl && (
                        <img
                          src={resolvedBgUrl}
                          alt=""
                          decoding="async"
                          className="absolute inset-0 w-full h-full object-fill pointer-events-none select-none"
                        />
                      )}
                      {hasPreviewOverlay && (
                        <svg
                          viewBox={`0 0 ${pW} ${pH}`}
                          className="absolute inset-0 w-full h-full pointer-events-none"
                        >
                          {(pageObj.images || []).map((im) => (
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
                          {pageObj.strokes.map((st) => {
                            if (st.points.length === 0) return null;
                            const ptsStr = st.points
                              .map((pt) => `${Math.round(pt.x)},${Math.round(pt.y)}`)
                              .join(' ');
                            return (
                              <polyline
                                key={st.id}
                                fill={st.fillStyle && st.fillStyle !== 'none' ? st.color : 'none'}
                                stroke={st.color}
                                strokeWidth={Math.max(2, st.width)}
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                opacity={st.opacity ?? 1}
                                points={ptsStr}
                              />
                            );
                          })}
                          {renderSvgPageTextsPreview(pageObj.texts, pW, pH)}
                        </svg>
                      )}
                      {hasPreviewOverlay && pageObj.heatSims && pageObj.heatSims.length > 0 && (
                        <PageHeatSimsThumbCanvas
                          page={pageObj}
                          width={pW}
                          height={pH}
                          scale={0.5}
                        />
                      )}
                    </div>
                  );
                }

                const isLastPage = pageIdx === activeNotebook.pages.length - 1;
                const wsHeight =
                  workspaceRef.current?.clientHeight ||
                  (typeof window !== 'undefined' ? window.innerHeight - 90 : 800);
                const lastBottomScreenY = 8 + pan.y + totalDocumentHeightRef.current * zoom;
                const isBottomOfPageVisible =
                  isLastPage && lastBottomScreenY <= wsHeight + 36 && lastBottomScreenY >= 60;

                return (
                  <div
                    key={pageObj.id}
                    style={{
                      width: pW,
                      height: pH,
                      backgroundColor: resolvedBgUrl ? '#ffffff' : getEffectivePaperColor(pageObj),
                    }}
                    className={`relative shadow-md border transition-shadow shrink-0 ${
                      multiPageSpreadCols > 1 && isCurrentActive
                        ? 'border-[#234978] ring-4 ring-[#234978]/60'
                        : 'border-slate-200/80'
                    }`}
                  >
                    {/* Instant base image layer for PDF / Image pages so scrolling into a new page has 0ms blank flash */}
                    {resolvedBgUrl && (
                      <img
                        src={resolvedBgUrl}
                        alt=""
                        decoding="async"
                        className="absolute inset-0 w-full h-full object-fill pointer-events-none select-none"
                      />
                    )}
                    {/* Word/Goodnotes Page Separator Header Badge + Quick Insert/Delete Page Actions (hidden in Lightweight PDF/Image Mode & Live PDF) */}
                    {!isCleanProjectorMode && !isLivePdfMode && (
                      <div className="absolute -top-7 left-0 right-0 flex items-center justify-between px-1 select-none z-20">
                        <span
                          className={`text-xs font-bold transition-opacity duration-500 ${
                            isCurrentActive ? 'text-[#234978]' : 'text-slate-600'
                          } ${pageControlsVisible ? 'opacity-100' : 'opacity-0'}`}
                        >
                          Σελίδα {pageIdx + 1} από {activeNotebook.pages.length} — {pageObj.title}
                        </span>
                        {!isLightweightDocMode && !isLivePdfMode && (
                          <div
                            onPointerEnter={triggerPageControlsVisibility}
                            onPointerDown={triggerPageControlsVisibility}
                            className={`flex items-center gap-1.5 transition-opacity duration-500 ${
                              pageControlsVisible ? 'opacity-100' : 'opacity-0 hover:opacity-100'
                            }`}
                          >
                            <button
                              onClick={() => insertPageAtIndex(pageIdx)}
                              className="px-2 py-0.5 rounded-lg bg-white/90 hover:bg-sky-50 border border-slate-300 text-[10px] font-semibold text-slate-700 shadow-2xs cursor-pointer"
                              title="Προσθήκη νέας σελίδας ΠΡΙΝ από αυτή τη σελίδα"
                            >
                              + Πριν
                            </button>
                            <div className="flex items-center rounded-lg bg-white/90 border border-slate-300 shadow-2xs overflow-hidden">
                              <button
                                type="button"
                                onClick={() => handleRotatePage('left', pageIdx)}
                                className="px-1.5 py-0.5 hover:bg-sky-50 text-slate-700 hover:text-[#234978] transition cursor-pointer"
                                title="Περιστροφή Σελίδας 90° Αριστερά (-90°)"
                              >
                                <RotateCcw className="w-3 h-3" />
                              </button>
                              <div className="w-px h-3 bg-slate-200" />
                              <button
                                type="button"
                                onClick={() => handleRotatePage('right', pageIdx)}
                                className="px-1.5 py-0.5 hover:bg-sky-50 text-slate-700 hover:text-[#234978] transition cursor-pointer"
                                title="Περιστροφή Σελίδας 90° Δεξιά (+90°)"
                              >
                                <RotateCw className="w-3 h-3" />
                              </button>
                            </div>
                            <button
                              onClick={() => duplicatePageAtIndex(pageIdx)}
                              className="px-2 py-0.5 rounded-lg bg-white/90 hover:bg-slate-100 border border-slate-300 text-[10px] font-semibold text-slate-700 shadow-2xs cursor-pointer"
                              title="Διπλασιασμός αυτής της σελίδας"
                            >
                              Αντίγραφο
                            </button>
                            <button
                              onClick={() => deletePageAtIndex(pageIdx)}
                              className="px-2 py-0.5 rounded-lg bg-white/90 hover:bg-rose-100 border border-slate-300 hover:border-rose-300 text-[10px] font-semibold text-slate-700 hover:text-rose-600 shadow-2xs transition-colors cursor-pointer"
                              title="Διαγραφή αυτής της σελίδας"
                            >
                              Διαγραφή
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* "+ Σελίδα Μετά" Button in the Bottom Space Below the Last Page — Hidden in Lightweight PDF/Image Mode & Live PDF */}
                    {!isCleanProjectorMode && !isLightweightDocMode && !isLivePdfMode && pageIdx === activeNotebook.pages.length - 1 && (
                      <div
                        onPointerEnter={triggerPageControlsVisibility}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          triggerPageControlsVisibility();
                        }}
                        className={`absolute -bottom-8 right-1 z-30 flex items-center select-none transition-opacity duration-500 ${
                          isBottomOfPageVisible && pageControlsVisible
                            ? 'opacity-100 pointer-events-auto'
                            : 'opacity-0 hover:opacity-100 pointer-events-auto'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => insertPageAtIndex(pageIdx + 1)}
                          className="px-3 py-1 rounded-lg bg-white/90 hover:bg-sky-600 border border-slate-300 hover:border-sky-600 text-[11px] font-semibold text-slate-700 hover:text-white shadow-2xs transition-colors cursor-pointer"
                          title="Προσθήκη νέας σελίδας μετά από αυτή τη σελίδα"
                        >
                          + Σελίδα Μετά
                        </button>
                      </div>
                    )}

                    {/* Layer 1: 2x Retina Static Committed Scene Canvas */}
                    <canvas
                      ref={(el) => {
                        if (el) {
                          const targetW = Math.round(pW * CANVAS_DPR);
                          const targetH = Math.round(pH * CANVAS_DPR);
                          if (el.width !== targetW) el.width = targetW;
                          if (el.height !== targetH) el.height = targetH;
                          staticCanvasMapRef.current.set(pageObj.id, el);
                          if (isCurrentActive) staticCanvasRef.current = el;
                          if (!mountedCanvasNodesRef.current.has(el)) {
                            mountedCanvasNodesRef.current.add(el);
                            staticPageRenderCacheRef.current.delete(pageObj.id);
                            scheduleCoalescedStaticRender();
                          }
                        } else {
                          staticCanvasMapRef.current.delete(pageObj.id);
                        }
                      }}
                      width={pW * CANVAS_DPR}
                      height={pH * CANVAS_DPR}
                      style={{ width: pW, height: pH }}
                      className="absolute inset-0 pointer-events-none"
                    />

                    {/* Layer 1.5: 60fps/120fps Interactive Physics & Circuit Simulation Overlay Canvas — mounted ONLY when page has simulations or Sim panel is open (saves 20.13 MB VRAM on plain pages!) */}
                    {isCurrentActive && hasAnySimOverlayOnActivePage && (
                      <canvas
                        ref={handleSimCanvasRef}
                        width={pW * CANVAS_DPR}
                        height={pH * CANVAS_DPR}
                        style={{ width: pW, height: pH }}
                        className="absolute inset-0 pointer-events-none z-30"
                      />
                    )}

                    {/* Layer 1.5b: Live PDF Clickable Page-1 Badge (shown top-right on original file when published as Live PDF) */}
                    {pageIdx === 0 &&
                      !isLivePdfMode &&
                      !isCleanProjectorMode &&
                      isNotebookPublishedAsLivePdf(activeNotebook) && (
                        <LivePdfPageBadgeOverlay
                          liveUrl={buildLivePdfShareUrl(activeNotebook)}
                          onClick={() => enterStudentLivePdfView(activeNotebook)}
                        />
                      )}

                    {/* Layer 1.6: AI Animated Images Overlay (Smart Sketch Animator + Gemini Omni 1.1 Flash Video) */}
                    {isCurrentActive &&
                      (pageObj.images || [])
                        .filter((im) => {
                          if (!im.aiAnimation && !im.aiVideoUrl) return false;
                          const matchedLayer = pageObj.layers.find((l) => l.id === im.layerId) || pageObj.layers[0];
                          return !matchedLayer || matchedLayer.visible;
                        })
                        .map((im) => (
                          <React.Suspense key={`ai-anim-${im.id}`} fallback={null}>
                            <LazyAiAnimatedImageOverlay
                              image={im}
                              page={pageObj}
                              onUpdateImage={(updater: any) => {
                                updateActivePage((page) => ({
                                  ...page,
                                  images: (page.images || []).map((item) =>
                                    item.id === im.id ? updater(item) : item
                                  ),
                                }));
                              }}
                              onOpenStudio={() => void handleOpenAiAnimateForSelection(im)}
                            />
                          </React.Suspense>
                        ))}

                    {/* Layer 2: 2x Retina Desynchronized 0ms Hardware Wet-Ink Canvas */}
                    <canvas
                      data-eb-page-canvas="true"
                      data-eb-page-idx={pageIdx}
                      data-eb-page-w={pW}
                      data-eb-page-h={pH}
                      ref={(el) => {
                        if (el) {
                          const targetW = Math.round(pW * CANVAS_DPR);
                          const targetH = Math.round(pH * CANVAS_DPR);
                          if (el.width !== targetW) el.width = targetW;
                          if (el.height !== targetH) el.height = targetH;
                          activeCanvasMapRef.current.set(pageObj.id, el);
                          if (isCurrentActive) {
                            activeCanvasRef.current = el;
                            const ctx =
                              (el.getContext('2d', { desynchronized: true }) as CanvasRenderingContext2D) ||
                              el.getContext('2d');
                            if (ctx) {
                              ctx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);
                              ctx.imageSmoothingEnabled = true;
                              ctx.imageSmoothingQuality = 'high';
                              activeCtxRef.current = ctx;
                            }
                          }
                        } else {
                          activeCanvasMapRef.current.delete(pageObj.id);
                        }
                      }}
                      width={pW * CANVAS_DPR}
                      height={pH * CANVAS_DPR}
                      onPointerDown={(e) => handlePointerDown(e, pageIdx)}
                      onPointerMove={handlePointerMove}
                      onPointerUp={handlePointerUp}
                      onPointerCancel={handlePointerUp}
                      onDoubleClick={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        if (rect.width <= 0 || rect.height <= 0) return;
                        const ptX = (e.clientX - rect.left) * (pW / rect.width);
                        const ptY = (e.clientY - rect.top) * (pH / rect.height);
                        const lockedIds = new Set(
                          pageObj.layers.filter((l) => !l.visible || l.locked).map((l) => l.id)
                        );
                        if (activeTool === 'lasso' || activeTool === 'text') {
                          const txtList = pageObj.texts || [];
                          for (let idx = txtList.length - 1; idx >= 0; idx--) {
                            const txt = txtList[idx];
                            if (lockedIds.has(txt.layerId)) continue;
                            if (
                              txt.groupId?.startsWith('math-graph-grp-') ||
                              txt.id.startsWith('math-graph-txt-')
                            ) {
                              continue;
                            }
                            if (isPagePointOnTextGlyphs({ x: ptX, y: ptY }, txt, 6)) {
                              setSelectedLassoTextIds([]);
                              setSelectedStrokeIds([]);
                              setSelectedImageIds([]);
                              setSelectedImageId(null);
                              setActiveNodeStrokeId(null);
                              setActiveAngleEditor(null);
                              setShowToolSubBar(true);
                              const { caretIndex, wordStart, wordEnd } =
                                getTextCaretAndWordAtPoint(
                                  txt.id,
                                  txt.text || '',
                                  e.clientX,
                                  e.clientY
                                );
                              if (wordEnd > wordStart) {
                                focusAndPlaceCaretInTextBox(txt.id, wordStart, wordEnd);
                              } else {
                                focusAndPlaceCaretInTextBox(txt.id, caretIndex, caretIndex);
                              }
                              return;
                            }
                          }
                        }

                        // Double-click on any angle vertex -> toggle persistent soft green angle mark + arm-drag mode
                        const foundAngle = findAngleVertexAtPoint(
                          { x: ptX, y: ptY },
                          pageObj.strokes,
                          lockedIds,
                          pageObj.id,
                          24
                        );
                        if (foundAngle) {
                          const existingIdx = (pageObj.angleMarks || []).findIndex((m) =>
                            isSameAngleEditor(
                              { pageId: pageObj.id, armA: m.armA, armB: m.armB },
                              foundAngle
                            )
                          );
                          suppressNextUndoRecordRef.current = false;
                          if (existingIdx >= 0) {
                            updateActivePage(
                              (page) => ({
                                ...page,
                                angleMarks: (page.angleMarks || []).filter(
                                  (_, i) => i !== existingIdx
                                ),
                              }),
                              true
                            );
                            setActiveAngleEditor(null);
                          } else {
                            const newMark = {
                              id: `ang-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                              armA: { ...foundAngle.armA },
                              armB: { ...foundAngle.armB },
                            };
                            updateActivePage(
                              (page) => ({
                                ...page,
                                angleMarks: [...(page.angleMarks || []), newMark],
                              }),
                              true
                            );
                            setSelectedStrokeIds([]);
                            setSelectedImageIds([]);
                            setSelectedImageId(null);
                            setSelectedLassoTextIds([]);
                            setActiveNodeStrokeId(null);
                            setActiveAngleEditor(foundAngle);
                          }
                          return;
                        }
                      }}
                      onPointerLeave={(e) => {
                        heatSim.clearHover();
                        if (activePage.heatSims && activePage.heatSims.length > 0 && !heatStopwatchRunning) {
                          wakeSimCanvas();
                        }
                        if (hoverAddNodePreviewRef.current) {
                          hoverAddNodePreviewRef.current = null;
                          e.currentTarget.style.cursor = '';
                          clearActiveOverlay();
                        }
                      }}
                      onContextMenu={(e) => e.preventDefault()}
                      style={{
                        width: pW,
                        height: pH,
                        mixBlendMode: activeTool === 'highlighter' ? 'multiply' : 'normal',
                        WebkitTouchCallout: 'none',
                        WebkitUserSelect: 'none',
                        userSelect: 'none',
                        touchAction: 'none',
                      }}
                      className={`absolute inset-0 cursor-crosshair touch-none select-none ${
                        activeTool === 'laser' ? 'z-20' : ''
                      }`}
                    />

                    {/* Page-Center Red Guide Line + Blinking Red Top-Middle Handle for Centered Lasso Selection */}
                    {isCurrentActive &&
                      (() => {
                        const selB = getSelectionBounds();
                        if (!selB || Math.abs(selB.cx - pW / 2) > 2.0) return null;
                        const pad = 8;
                        const hw = selB.hw + pad;
                        const hh = selB.hh + pad;
                        const ang = selB.angle || 0;
                        const isSingleImgOnly =
                          Boolean(selectedImageId) &&
                          selectedImageIds.length <= 1 &&
                          selectedStrokeIds.length === 0 &&
                          selectedLassoTextIds.length === 0;
                        const localTopDotX = isSingleImgOnly
                          ? -Math.min(22, Math.max(12, hw * 0.34))
                          : 0;
                        const localTopDotY = -hh;
                        const cosA = Math.cos(ang);
                        const sinA = Math.sin(ang);
                        const dotPageX = selB.cx + localTopDotX * cosA - localTopDotY * sinA;
                        const dotPageY = selB.cy + localTopDotX * sinA + localTopDotY * cosA;
                        return (
                          <div className="absolute inset-0 pointer-events-none z-20">
                            <div
                              style={{ left: pW / 2, top: 0, height: pH }}
                              className="absolute -translate-x-1/2 w-0 border-l-2 border-dashed border-red-500/85"
                            />
                            <div
                              style={{ left: dotPageX, top: dotPageY }}
                              className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center"
                            >
                              <span className="absolute w-6 h-6 rounded-full bg-red-500/75 animate-ping" />
                              <span className="relative w-3.5 h-3.5 rounded-full bg-red-600 border-2 border-white shadow-[0_0_10px_rgba(239,68,68,0.95)] animate-pulse" />
                            </div>
                          </div>
                        );
                      })()}

                    {/* Rendered Interactive Text & LaTeX Blocks for this page */}
                    {(pageObj.texts || []).map((txt) => {
                      const txtLayer = pageObj.layers.find((l) => l.id === txt.layerId);
                      if (txtLayer && !txtLayer.visible) return null;
                      const isLocked = Boolean(txtLayer?.locked);
                      const canInteractWithText =
                        activeTool === 'lasso' || activeTool === 'text';
                      const isSelectedTxt =
                        isCurrentActive && canInteractWithText && selectedTextId === txt.id;
                      const isEditingTxt =
                        isCurrentActive && canInteractWithText && editingTextId === txt.id;
                      const fontCss = getTextFontCss(txt.fontFamily, txt.bold);
                      const effLineHeight =
                        txt.lineHeight ?? getDefaultTextLineHeight(txt.fontFamily);
                      const isActivelyResizingSide =
                        draggingTextRef.current?.id === txt.id &&
                        (draggingTextRef.current?.resizeHandle === 'e' ||
                          draggingTextRef.current?.resizeHandle === 'w');
                      const liveTxtDom =
                        isSelectedTxt || isEditingTxt
                          ? (document.querySelector(
                              `[data-text-id="${txt.id}"]`
                            ) as HTMLElement | null)
                          : null;
                      const effTxtW =
                        liveTxtDom?.offsetWidth ||
                        txt.boxWidth ||
                        (draggingTextRef.current?.id === txt.id
                          ? draggingTextRef.current.origW
                          : 0) ||
                        0;
                      const isTextCenteredOnPage =
                        (isSelectedTxt || isEditingTxt) &&
                        effTxtW > 0 &&
                        Math.abs(txt.x + effTxtW / 2 - pW / 2) <= 2.0;

                      return (
                        <div
                          key={txt.id}
                          data-text-id={txt.id}
                          data-text-box="true"
                          data-ui-panel="true"
                          style={{
                            left: txt.x,
                            top: txt.y,
                            width:
                              txt.isMath && !isEditingTxt
                                ? 'max-content'
                                : isActivelyResizingSide && txt.boxWidth
                                ? `${txt.boxWidth}px`
                                : 'fit-content',
                            maxWidth:
                              !txt.isMath && txt.boxWidth
                                ? `${txt.boxWidth}px`
                                : undefined,
                            height: 'auto',
                            clipPath:
                              !isSelectedTxt && !isEditingTxt
                                ? `polygon(${-txt.x}px ${-txt.y}px, ${pW - txt.x}px ${-txt.y}px, ${pW - txt.x}px ${pH - txt.y}px, ${-txt.x}px ${pH - txt.y}px)`
                                : undefined,
                            color: txt.color,
                            fontSize: txt.fontSize,
                            fontWeight: txt.bold ? 700 : 500,
                            ...fontCss,
                            lineHeight: effLineHeight,
                            touchAction: 'none',
                            pointerEvents:
                              isSelectedTxt || isEditingTxt
                                ? 'auto'
                                : 'none',
                            WebkitTouchCallout: 'none',
                            WebkitUserSelect: isEditingTxt ? 'text' : 'none',
                            userSelect: isEditingTxt ? 'text' : 'none',
                          }}
                          onPointerDown={(ev) => {
                            if (
                              isLocked ||
                              (!isSelectedTxt &&
                                !isEditingTxt &&
                                activeTool !== 'lasso' &&
                                activeTool !== 'text')
                            ) {
                              return;
                            }
                            if (ev.pointerType === 'mouse' && ev.button !== 0) return;
                            const targetEl =
                              ev.target instanceof Element
                                ? ev.target
                                : (ev.target as Node | null)?.parentElement || null;
                            if (targetEl?.closest('button')) {
                              return;
                            }
                            ev.stopPropagation();
                            outsidePanDragRef.current = null;
                            cancelScrollMomentum();

                            const resizeEl = targetEl?.closest('[data-text-resize]') as HTMLElement | null;
                            let resizeHandle = resizeEl?.getAttribute('data-text-resize') as
                              | 'n'
                              | 's'
                              | 'e'
                              | 'w'
                              | 'nw'
                              | 'ne'
                              | 'sw'
                              | 'se'
                              | null;
                            if (
                              !resizeHandle &&
                              (isSelectedTxt || isEditingTxt) &&
                              !targetEl?.closest('[data-text-drag]')
                            ) {
                              resizeHandle = resolveTextResizeHandleFromRect(
                                ev.clientX,
                                ev.clientY,
                                ev.currentTarget.getBoundingClientRect(),
                                12
                              );
                            }
                            if (
                              txt.isMath &&
                              (resizeHandle === 'n' ||
                                resizeHandle === 's' ||
                                resizeHandle === 'e' ||
                                resizeHandle === 'w')
                            ) {
                              resizeHandle = null;
                            }

                            const startedOnDragBar = Boolean(targetEl?.closest('[data-text-drag]'));
                            if (!resizeHandle && !startedOnDragBar) {
                              const pageEl = ev.currentTarget.closest('[data-page-idx]') as HTMLElement | null;
                              if (pageEl) {
                                const pRect = pageEl.getBoundingClientRect();
                                if (pRect.width > 0 && pRect.height > 0) {
                                  const pt = {
                                    x: (ev.clientX - pRect.left) * (pW / pRect.width),
                                    y: (ev.clientY - pRect.top) * (pH / pRect.height),
                                  };
                                  const hit = findSelectableObjectAtPagePoint(pt, pageObj);
                                  const clickedOnGlyphs =
                                    (txt.text || '').trim().length > 0 &&
                                    isClientPointOnTextElementGlyphs(ev.clientX, ev.clientY, ev.currentTarget, 6);

                                  const txtLayerIdx = pageObj.layers.findIndex((l) => l.id === txt.layerId);
                                  const txtRank = txtLayerIdx !== -1 ? pageObj.layers.length - txtLayerIdx : 1;
                                  const txtZ =
                                    txt.zOrder ??
                                    (pageObj.images?.length || 0) + (pageObj.strokes?.length || 0) + 1;
                                  const txtScore = txtRank * 1000000 + txtZ;

                                  // If the user tapped on a stroke/image in front of this text box, OR if tapped outside glyphs:
                                  if (hit && (hit.score > txtScore || !clickedOnGlyphs)) {
                                    setSelectedTextId(null);
                                    setEditingTextId(null);
                                    draggingTextRef.current = null;
                                    if (pageIdx !== activePageIndex) setActivePageIndex(pageIdx);
                                    activeDrawingPageIndexRef.current = pageIdx;
                                    setActiveTool('lasso');
                                    setShowToolSubBar(true);
                                    if (hit.type === 'image') {
                                      setSelectedImageId(hit.image.id);
                                      setSelectedImageIds([hit.image.id]);
                                      setSelectedStrokeIds([]);
                                      setSelectedLassoTextIds([]);
                                    } else if (hit.type === 'stroke') {
                                      setSelectedStrokeIds(hit.memberIds);
                                      setSelectedImageIds([]);
                                      setSelectedImageId(null);
                                      setSelectedLassoTextIds([]);
                                      setActiveNodeStrokeId(hit.memberIds.length === 1 ? hit.memberIds[0] : null);
                                    }
                                    return;
                                  }

                                  if (!clickedOnGlyphs) {
                                    const otherTxt = [...(pageObj.texts || [])]
                                      .reverse()
                                      .find((ot) => ot.id !== txt.id && isPagePointOnTextGlyphs(pt, ot, 6));
                                    if (otherTxt) {
                                      setSelectedTextId(null);
                                      setEditingTextId(null);
                                      draggingTextRef.current = null;
                                      if (pageIdx !== activePageIndex) setActivePageIndex(pageIdx);
                                      activeDrawingPageIndexRef.current = pageIdx;
                                      setSelectedTextId(otherTxt.id);
                                      setSelectedLassoTextIds([]);
                                      setSelectedStrokeIds([]);
                                      setSelectedImageIds([]);
                                      setSelectedImageId(null);
                                      setActiveNodeStrokeId(null);
                                      setShowToolSubBar(true);
                                      return;
                                    }
                                    setSelectedTextId(null);
                                    setEditingTextId(null);
                                    draggingTextRef.current = null;
                                    return;
                                  }
                                }
                              }
                            }
                            const wasAlreadySelected =
                              selectedTextId === txt.id || editingTextId === txt.id;
                            const isSecondTapOfDoubleTap = Boolean(
                              lastTextTapRef.current &&
                                lastTextTapRef.current.textId === txt.id &&
                                performance.now() - lastTextTapRef.current.time < 480 &&
                                Math.hypot(
                                  ev.clientX - lastTextTapRef.current.clientX,
                                  ev.clientY - lastTextTapRef.current.clientY
                                ) <= 34
                            );
                            const boxTa = ev.currentTarget.querySelector('textarea');
                            const isTouchOrPen =
                              ev.pointerType === 'touch' || ev.pointerType === 'pen';
                            const startedOnTextarea =
                              !resizeHandle &&
                              !startedOnDragBar &&
                              !isTouchOrPen &&
                              targetEl?.tagName === 'TEXTAREA';
                            if (
                              resizeHandle ||
                              startedOnDragBar ||
                              isSecondTapOfDoubleTap ||
                              !wasAlreadySelected ||
                              (boxTa && document.activeElement === boxTa && !startedOnTextarea)
                            ) {
                              ev.preventDefault();
                            }

                            if (
                              !isEditingTxt &&
                              !isSelectedTxt &&
                              !resizeHandle &&
                              txt.groupId &&
                              !txt.groupId.startsWith('math-graph-grp-')
                            ) {
                              const grpId = txt.groupId;
                              const grpStrokes = pageObj.strokes
                                .filter((s) => s.groupId === grpId)
                                .map((s) => s.id);
                              const grpImgs = (pageObj.images || [])
                                .filter((im) => im.groupId === grpId)
                                .map((im) => im.id);
                              const grpTxts = (pageObj.texts || [])
                                .filter((t) => t.groupId === grpId)
                                .map((t) => t.id);
                              if (grpStrokes.length + grpImgs.length + grpTxts.length >= 2) {
                                if (pageIdx !== activePageIndex) {
                                  setActivePageIndex(pageIdx);
                                }
                                activeDrawingPageIndexRef.current = pageIdx;
                                setActiveTool('lasso');
                                setSelectedLassoTextIds(grpTxts);
                                setSelectedStrokeIds(grpStrokes);
                                setSelectedImageIds(grpImgs);
                                setSelectedImageId(grpImgs[0] || null);
                                setSelectedTextId(null);
                                setEditingTextId(null);
                                setActiveNodeStrokeId(null);
                                setShowToolSubBar(true);
                                return;
                              }
                            }

                            const curBoxW = ev.currentTarget.offsetWidth || (txt.isMath ? 0 : txt.boxWidth) || 180;
                            const curBoxH = ev.currentTarget.offsetHeight || (txt.isMath ? 0 : txt.boxHeight) || 36;

                            draggingTextRef.current = {
                              id: txt.id,
                              pageIdx,
                              pointerId: ev.pointerId,
                              startClientX: ev.clientX,
                              startClientY: ev.clientY,
                              origX: txt.x,
                              origY: txt.y,
                              origW: curBoxW,
                              origH: curBoxH,
                              origFontSize: txt.fontSize,
                              pW,
                              pH,
                              resizeHandle: resizeHandle || undefined,
                              moved: false,
                              wasAlreadySelected,
                              wasAlreadyEditing: isEditingTxt,
                              startedOnTextarea,
                              startedOnDragBar,
                            };

                            if (pageIdx !== activePageIndex) {
                              setActivePageIndex(pageIdx);
                            }
                            activeDrawingPageIndexRef.current = pageIdx;
                            setSelectedLassoTextIds([]);
                            setSelectedTextId(txt.id);
                            setTextFontSize(txt.fontSize);
                            setTextBold(getEffectiveTextBold(txt));
                            setTextShadow(getEffectiveTextShadow(txt));
                            setTextFontFamily(getEffectiveTextFontFamily(txt));
                            setTextAlign(txt.textAlign || 'left');
                            setSelectedStrokeIds([]);
                            setSelectedImageId(null);
                            setActiveNodeStrokeId(null);
                            setShowToolSubBar(true);

                            if (resizeHandle || startedOnDragBar || !wasAlreadySelected) {
                              try {
                                ev.currentTarget.setPointerCapture(ev.pointerId);
                              } catch {
                                // ignore
                              }
                            }
                          }}
                          onTouchStart={(ev) => {
                            if (
                              isLocked ||
                              (!isSelectedTxt &&
                                !isEditingTxt &&
                                activeTool !== 'lasso' &&
                                activeTool !== 'text') ||
                              ev.touches.length !== 1
                            ) {
                              return;
                            }
                            const targetEl =
                              ev.target instanceof Element
                                ? ev.target
                                : (ev.target as Node | null)?.parentElement || null;
                            if (targetEl?.closest('button')) return;
                            outsidePanDragRef.current = null;
                            cancelScrollMomentum();
                            if (draggingTextRef.current?.id === txt.id) return;

                            const t = ev.touches[0];
                            const startedOnDragBar = Boolean(targetEl?.closest('[data-text-drag]'));
                            const resizeEl = targetEl?.closest('[data-text-resize]') as HTMLElement | null;
                            let resizeHandle = resizeEl?.getAttribute('data-text-resize') as
                              | 'n'
                              | 's'
                              | 'e'
                              | 'w'
                              | 'nw'
                              | 'ne'
                              | 'sw'
                              | 'se'
                              | null;
                            if (
                              !resizeHandle &&
                              (isSelectedTxt || isEditingTxt) &&
                              !startedOnDragBar
                            ) {
                              resizeHandle = resolveTextResizeHandleFromRect(
                                t.clientX,
                                t.clientY,
                                ev.currentTarget.getBoundingClientRect(),
                                12
                              );
                            }
                            if (
                              txt.isMath &&
                              (resizeHandle === 'n' ||
                                resizeHandle === 's' ||
                                resizeHandle === 'e' ||
                                resizeHandle === 'w')
                            ) {
                              resizeHandle = null;
                            }

                            if (!resizeHandle && !startedOnDragBar) {
                              const pageEl = ev.currentTarget.closest('[data-page-idx]') as HTMLElement | null;
                              if (pageEl) {
                                const pRect = pageEl.getBoundingClientRect();
                                if (pRect.width > 0 && pRect.height > 0) {
                                  const pt = {
                                    x: (t.clientX - pRect.left) * (pW / pRect.width),
                                    y: (t.clientY - pRect.top) * (pH / pRect.height),
                                  };
                                  const hit = findSelectableObjectAtPagePoint(pt, pageObj);
                                  const clickedOnGlyphs =
                                    (txt.text || '').trim().length > 0 &&
                                    isClientPointOnTextElementGlyphs(t.clientX, t.clientY, ev.currentTarget, 6);

                                  const txtLayerIdx = pageObj.layers.findIndex((l) => l.id === txt.layerId);
                                  const txtRank = txtLayerIdx !== -1 ? pageObj.layers.length - txtLayerIdx : 1;
                                  const txtZ =
                                    txt.zOrder ??
                                    (pageObj.images?.length || 0) + (pageObj.strokes?.length || 0) + 1;
                                  const txtScore = txtRank * 1000000 + txtZ;

                                  // If the user tapped on a stroke/image in front of this text box, OR if tapped outside glyphs:
                                  if (hit && (hit.score > txtScore || !clickedOnGlyphs)) {
                                    setSelectedTextId(null);
                                    setEditingTextId(null);
                                    draggingTextRef.current = null;
                                    if (pageIdx !== activePageIndex) setActivePageIndex(pageIdx);
                                    activeDrawingPageIndexRef.current = pageIdx;
                                    setActiveTool('lasso');
                                    setShowToolSubBar(true);
                                    if (hit.type === 'image') {
                                      setSelectedImageId(hit.image.id);
                                      setSelectedImageIds([hit.image.id]);
                                      setSelectedStrokeIds([]);
                                      setSelectedLassoTextIds([]);
                                    } else if (hit.type === 'stroke') {
                                      setSelectedStrokeIds(hit.memberIds);
                                      setSelectedImageIds([]);
                                      setSelectedImageId(null);
                                      setSelectedLassoTextIds([]);
                                      setActiveNodeStrokeId(hit.memberIds.length === 1 ? hit.memberIds[0] : null);
                                    }
                                    return;
                                  }

                                  if (!clickedOnGlyphs) {
                                    const otherTxt = [...(pageObj.texts || [])]
                                      .reverse()
                                      .find((ot) => ot.id !== txt.id && isPagePointOnTextGlyphs(pt, ot, 6));
                                    if (otherTxt) {
                                      setSelectedTextId(null);
                                      setEditingTextId(null);
                                      draggingTextRef.current = null;
                                      if (pageIdx !== activePageIndex) setActivePageIndex(pageIdx);
                                      activeDrawingPageIndexRef.current = pageIdx;
                                      setSelectedTextId(otherTxt.id);
                                      setSelectedLassoTextIds([]);
                                      setSelectedStrokeIds([]);
                                      setSelectedImageIds([]);
                                      setSelectedImageId(null);
                                      setActiveNodeStrokeId(null);
                                      setShowToolSubBar(true);
                                      return;
                                    }
                                    setSelectedTextId(null);
                                    setEditingTextId(null);
                                    draggingTextRef.current = null;
                                    return;
                                  }
                                }
                              }
                            }

                            if (
                              !isEditingTxt &&
                              !resizeHandle &&
                              txt.groupId &&
                              !txt.groupId.startsWith('math-graph-grp-')
                            ) {
                              const grpId = txt.groupId;
                              const grpStrokes = pageObj.strokes
                                .filter((s) => s.groupId === grpId)
                                .map((s) => s.id);
                              const grpImgs = (pageObj.images || [])
                                .filter((im) => im.groupId === grpId)
                                .map((im) => im.id);
                              const grpTxts = (pageObj.texts || [])
                                .filter((t) => t.groupId === grpId)
                                .map((t) => t.id);
                              if (grpStrokes.length + grpImgs.length + grpTxts.length >= 2) {
                                setActiveTool('lasso');
                                setSelectedLassoTextIds(grpTxts);
                                setSelectedStrokeIds(grpStrokes);
                                setSelectedImageIds(grpImgs);
                                setSelectedImageId(grpImgs[0] || null);
                                setSelectedTextId(null);
                                setEditingTextId(null);
                                setActiveNodeStrokeId(null);
                                setShowToolSubBar(true);
                                return;
                              }
                            }

                            const curBoxW = ev.currentTarget.offsetWidth || (txt.isMath ? 0 : txt.boxWidth) || 180;
                            const curBoxH = ev.currentTarget.offsetHeight || (txt.isMath ? 0 : txt.boxHeight) || 36;
                            const wasAlreadySelected =
                              selectedTextId === txt.id || editingTextId === txt.id;

                            draggingTextRef.current = {
                              id: txt.id,
                              pageIdx,
                              startClientX: t.clientX,
                              startClientY: t.clientY,
                              origX: txt.x,
                              origY: txt.y,
                              origW: curBoxW,
                              origH: curBoxH,
                              origFontSize: txt.fontSize,
                              pW,
                              pH,
                              resizeHandle: resizeHandle || undefined,
                              moved: false,
                              wasAlreadySelected,
                              wasAlreadyEditing: isEditingTxt,
                              startedOnTextarea: false,
                              startedOnDragBar,
                            };

                            setSelectedTextId(txt.id);
                            setTextFontSize(txt.fontSize);
                            setTextBold(getEffectiveTextBold(txt));
                            setTextShadow(getEffectiveTextShadow(txt));
                            setTextFontFamily(getEffectiveTextFontFamily(txt));
                            setSelectedLassoTextIds([]);
                            setSelectedStrokeIds([]);
                            setSelectedImageId(null);
                            setActiveNodeStrokeId(null);
                            setShowToolSubBar(true);
                          }}
                          onPointerMove={(ev) => {
                            if (pinchStateRef.current?.active) {
                              draggingTextRef.current = null;
                              return;
                            }
                            const d = draggingTextRef.current;
                            if (!d || d.id !== txt.id) return;
                            if (d.pointerId !== undefined && d.pointerId !== ev.pointerId) return;
                            ev.stopPropagation();
                            applyTextDragMove(ev.clientX, ev.clientY);
                          }}
                          onPointerUp={(ev) => {
                            const d = draggingTextRef.current;
                            if (!d || d.id !== txt.id) return;
                            ev.stopPropagation();
                            try {
                              if (ev.currentTarget.hasPointerCapture(ev.pointerId)) {
                                ev.currentTarget.releasePointerCapture(ev.pointerId);
                              }
                            } catch {
                              // ignore
                            }
                            finishTextDrag();
                          }}
                          onClick={(ev) => {
                            const targetEl =
                              ev.target instanceof Element
                                ? ev.target
                                : (ev.target as Node | null)?.parentElement || null;
                            if (targetEl?.closest('button, [data-text-drag], [data-text-resize]')) {
                              return;
                            }
                            const pending = pendingCaretSelectionRef.current;
                            if (
                              pending &&
                              pending.textId === txt.id &&
                              performance.now() - lastProgrammaticSelectionTimeRef.current < 450
                            ) {
                              const ta = ev.currentTarget.querySelector(
                                'textarea'
                              ) as HTMLTextAreaElement | null;
                              if (ta) {
                                const maxLen = ta.value.length;
                                const clampedS = Math.max(0, Math.min(maxLen, pending.start));
                                const clampedE = Math.max(clampedS, Math.min(maxLen, pending.end));
                                try {
                                  ta.focus({ preventScroll: true });
                                } catch {
                                  ta.focus();
                                }
                                try {
                                  ta.setSelectionRange(clampedS, clampedE);
                                } catch {
                                  // ignore
                                }
                              }
                            }
                          }}
                          onDoubleClick={(ev) => {
                            if (
                              isLocked ||
                              (!isSelectedTxt &&
                                !isEditingTxt &&
                                activeTool !== 'lasso' &&
                                activeTool !== 'text')
                            ) {
                              return;
                            }
                            const targetEl =
                              ev.target instanceof Element
                                ? ev.target
                                : (ev.target as Node | null)?.parentElement || null;
                            if (targetEl?.closest('button, [data-text-drag], [data-text-resize]')) {
                              return;
                            }
                            ev.stopPropagation();
                            ev.preventDefault();
                            const { caretIndex, wordStart, wordEnd } = getTextCaretAndWordAtPoint(
                              txt.id,
                              txt.text || '',
                              ev.clientX,
                              ev.clientY
                            );
                            if (wordEnd > wordStart) {
                              focusAndPlaceCaretInTextBox(txt.id, wordStart, wordEnd);
                            } else {
                              focusAndPlaceCaretInTextBox(txt.id, caretIndex, caretIndex);
                            }
                          }}
                          className={`absolute ${
                            (txt.id.startsWith('math-graph-txt-') ||
                              txt.groupId?.startsWith('math-graph-grp-')) &&
                            !isSelectedTxt &&
                            !isEditingTxt
                              ? 'px-1 py-0 leading-none rounded'
                              : 'px-1.5 py-0.5 rounded-md'
                          } select-none transition-shadow ${
                            (!isSelectedTxt && !isEditingTxt) ||
                            selectedLassoTextIds.includes(txt.id)
                              ? 'z-10 pointer-events-none border border-transparent'
                              : isEditingTxt
                              ? 'z-[45] border border-transparent bg-white/20'
                              : 'z-[45] border border-transparent bg-white/20 cursor-grab active:cursor-grabbing'
                          }`}
                        >
                          {/* Resize Handles: Math shows only 4 small corner circles; Text shows all 8 handles (compact side pills + small corner circles) */}
                          {(isSelectedTxt || isEditingTxt) && (
                            <>
                              {!selectedLassoTextIds.includes(txt.id) && (
                                <svg
                                  className="absolute inset-0 w-full h-full pointer-events-none overflow-visible z-20"
                                  aria-hidden="true"
                                >
                                  <rect
                                    x="0"
                                    y="0"
                                    width="100%"
                                    height="100%"
                                    rx="6"
                                    ry="6"
                                    fill="none"
                                    stroke="rgba(100, 116, 139, 0.92)"
                                    strokeWidth="1.45"
                                    strokeDasharray="7 4.5"
                                  />
                                </svg>
                              )}
                              {isTextCenteredOnPage && (
                                <div
                                  style={{ top: -txt.y, height: pH }}
                                  className="absolute left-1/2 -translate-x-1/2 w-0 border-l-2 border-dashed border-red-500/85 pointer-events-none z-20"
                                />
                              )}
                              {!txt.isMath ? (
                                <>
                                  {/* Top Edge Handle (N) — Blinks bright red when horizontally centered on the page! */}
                                  <div
                                    data-text-resize="n"
                                    style={{ touchAction: 'none' }}
                                    title="Σύρετε πάνω/κάτω για αλλαγή απόστασης γραμμών (ή ύψους σε 1 γραμμή)"
                                    className="absolute left-1/2 -translate-x-1/2 -top-[10px] w-[24px] h-[20px] flex items-center justify-center cursor-ns-resize z-30 group"
                                  >
                                    {isTextCenteredOnPage && (
                                      <span className="absolute w-6 h-3.5 rounded-full bg-red-500/75 animate-ping pointer-events-none" />
                                    )}
                                    <div
                                      className={`w-3.5 h-1.5 rounded-full border shadow-2xs group-hover:scale-110 transition-transform pointer-events-none ${
                                        isTextCenteredOnPage
                                          ? 'bg-red-600 border-white ring-2 ring-red-400 shadow-[0_0_10px_rgba(239,68,68,0.95)] animate-pulse'
                                          : 'bg-white border-slate-500 border-[1.35px]'
                                      }`}
                                    />
                                  </div>
                                  {/* Bottom Edge Handle (S) */}
                                  <div
                                    data-text-resize="s"
                                    style={{ touchAction: 'none' }}
                                    title="Σύρετε κάτω/πάνω για αλλαγή απόστασης γραμμών (ή ύψους σε 1 γραμμή)"
                                    className="absolute left-1/2 -translate-x-1/2 -bottom-[10px] w-[24px] h-[20px] flex items-center justify-center cursor-ns-resize z-30 group"
                                  >
                                    <div className="w-3.5 h-1.5 rounded-full bg-white border border-slate-500 border-[1.35px] shadow-2xs group-hover:scale-110 transition-transform pointer-events-none" />
                                  </div>
                                  {/* Left Edge Handle (W) */}
                                  <div
                                    data-text-resize="w"
                                    style={{ touchAction: 'none' }}
                                    title="Σύρετε αριστερά/δεξιά για αλλαγή πλάτους αναδίπλωσης (σταθερό μέγεθος γραμμάτων)"
                                    className="absolute -left-[10px] top-1/2 -translate-y-1/2 w-[20px] h-[24px] flex items-center justify-center cursor-ew-resize z-40 group"
                                  >
                                    <div className="w-1.5 h-3.5 rounded-full bg-white border border-slate-500 border-[1.35px] shadow-2xs group-hover:scale-110 transition-transform pointer-events-none" />
                                  </div>
                                  {/* Right Edge Handle (E) */}
                                  <div
                                    data-text-resize="e"
                                    style={{ touchAction: 'none' }}
                                    title="Σύρετε δεξιά/αριστερά για αλλαγή πλάτους αναδίπλωσης (σταθερό μέγεθος γραμμάτων)"
                                    className="absolute -right-[10px] top-1/2 -translate-y-1/2 w-[20px] h-[24px] flex items-center justify-center cursor-ew-resize z-40 group"
                                  >
                                    <div className="w-1.5 h-3.5 rounded-full bg-white border border-slate-500 border-[1.35px] shadow-2xs group-hover:scale-110 transition-transform pointer-events-none" />
                                  </div>
                                </>
                              ) : (
                                isTextCenteredOnPage && (
                                  <div className="absolute left-1/2 -translate-x-1/2 -top-[10px] w-[24px] h-[20px] flex items-center justify-center pointer-events-none z-30">
                                    <span className="absolute w-6 h-3.5 rounded-full bg-red-500/75 animate-ping" />
                                    <div className="w-3.5 h-1.5 rounded-full bg-red-600 border border-white ring-2 ring-red-400 shadow-[0_0_10px_rgba(239,68,68,0.95)] animate-pulse" />
                                  </div>
                                )
                              )}
                              {/* 4 Corner Handles (NW, NE, SW, SE) — compact 20x20px touch zones around the 8x8px corner circles */}
                              <div
                                data-text-resize="nw"
                                style={{ touchAction: 'none' }}
                                title="Σύρετε τη γωνία για αναλογική αλλαγή μεγέθους γραμμάτων (κλειδωμένες γραμμές)"
                                className="absolute -left-[10px] -top-[10px] w-[20px] h-[20px] flex items-center justify-center cursor-nwse-resize z-50 group"
                              >
                                <div className="w-2 h-2 rounded-full bg-white border border-slate-500 border-[1.35px] shadow-2xs group-hover:scale-110 transition-transform pointer-events-none" />
                              </div>
                              <div
                                data-text-resize="ne"
                                style={{ touchAction: 'none' }}
                                title="Σύρετε τη γωνία για αναλογική αλλαγή μεγέθους γραμμάτων (κλειδωμένες γραμμές)"
                                className="absolute -right-[10px] -top-[10px] w-[20px] h-[20px] flex items-center justify-center cursor-nesw-resize z-50 group"
                              >
                                <div className="w-2 h-2 rounded-full bg-white border border-slate-500 border-[1.35px] shadow-2xs group-hover:scale-110 transition-transform pointer-events-none" />
                              </div>
                              <div
                                data-text-resize="sw"
                                style={{ touchAction: 'none' }}
                                title="Σύρετε τη γωνία για αναλογική αλλαγή μεγέθους γραμμάτων (κλειδωμένες γραμμές)"
                                className="absolute -left-[10px] -bottom-[10px] w-[20px] h-[20px] flex items-center justify-center cursor-nesw-resize z-50 group"
                              >
                                <div className="w-2 h-2 rounded-full bg-white border border-slate-500 border-[1.35px] shadow-2xs group-hover:scale-110 transition-transform pointer-events-none" />
                              </div>
                              <div
                                data-text-resize="se"
                                style={{ touchAction: 'none' }}
                                title="Σύρετε τη γωνία για αναλογική αλλαγή μεγέθους γραμμάτων (κλειδωμένες γραμμές)"
                                className="absolute -right-[10px] -bottom-[10px] w-[20px] h-[20px] flex items-center justify-center cursor-nwse-resize z-50 group"
                              >
                                <div className="w-2 h-2 rounded-full bg-white border border-slate-500 border-[1.35px] shadow-2xs group-hover:scale-110 transition-transform pointer-events-none" />
                              </div>
                            </>
                          )}

                          {/* Floating Quick Format & Drag Pill above (or below when near top edge) Selected/Editing Text Box */}
                          {(isSelectedTxt || isEditingTxt) &&
                            (() => {
                              const activeSubRange =
                                isEditingTxt &&
                                !txt.isMath &&
                                activeTextRange?.textId === txt.id &&
                                activeTextRange.end > activeTextRange.start
                                  ? {
                                      start: Math.max(
                                        0,
                                        Math.min((txt.text || '').length, activeTextRange.start)
                                      ),
                                      end: Math.max(
                                        0,
                                        Math.min((txt.text || '').length, activeTextRange.end)
                                      ),
                                    }
                                  : null;
                              const hasValidSubRange = Boolean(
                                activeSubRange && activeSubRange.end > activeSubRange.start
                              );
                              const effectiveSubStyle =
                                hasValidSubRange && activeSubRange
                                  ? getRangeEffectiveStyle(txt, activeSubRange.start, activeSubRange.end)
                                  : null;
                              const displayedFontFamily = effectiveSubStyle
                                ? effectiveSubStyle.fontFamily
                                : getEffectiveTextFontFamily(txt);
                              const displayedBold = effectiveSubStyle
                                ? effectiveSubStyle.bold
                                : getEffectiveTextBold(txt);
                              const displayedShadow = effectiveSubStyle
                                ? effectiveSubStyle.shadow
                                : getEffectiveTextShadow(txt);
                              const displayedFontSize = effectiveSubStyle
                                ? effectiveSubStyle.fontSize
                                : (txt.fontSize || textFontSize);
                              const safeZoom = Math.max(0.25, zoom || 1);
                              const invZoom = 1 / safeZoom;
                              const estBarW = 505 * invZoom;
                              let barShiftX = 0;
                              if (txt.x + estBarW > pW - 8) {
                                barShiftX = (pW - 8) - (txt.x + estBarW);
                              }
                              if (txt.x + barShiftX < 8) {
                                barShiftX = 8 - txt.x;
                              }
                              const placeBarBelow = txt.y * safeZoom < 46;
                              const barGapPx = Math.max(2, Math.round(8 * invZoom));

                              return (
                                <div
                                  ref={activeTextFloatingBarRef}
                                  data-text-drag="true"
                                  data-txt-x={Math.round(txt.x)}
                                  data-page-w={Math.round(pW)}
                                  data-place-below={placeBarBelow ? '1' : '0'}
                                  onMouseDown={(ev) => ev.preventDefault()}
                                  onPointerDownCapture={(ev) => {
                                    const btn = (
                                      ev.target instanceof Element
                                        ? ev.target
                                        : (ev.target as Node | null)?.parentElement
                                    )?.closest('button') as HTMLButtonElement | null;
                                    if (btn && (ev.pointerType === 'pen' || ev.pointerType === 'touch')) {
                                      ev.stopPropagation();
                                      ev.preventDefault();
                                      const now = performance.now();
                                      lastTextBarDirectTapTimeRef.current = now;
                                      textBarDirectPointerActiveRef.current = true;
                                      suppressTrustedTextBarClickUntilRef.current = now + 2500;
                                      btn.click();
                                    }
                                  }}
                                  onPointerUpCapture={() => {
                                    if (textBarDirectPointerActiveRef.current) {
                                      const now = performance.now();
                                      textBarDirectPointerActiveRef.current = false;
                                      lastTextBarDirectTapTimeRef.current = now;
                                      suppressTrustedTextBarClickUntilRef.current = now + 750;
                                    }
                                  }}
                                  onPointerCancelCapture={() => {
                                    if (textBarDirectPointerActiveRef.current) {
                                      const now = performance.now();
                                      textBarDirectPointerActiveRef.current = false;
                                      lastTextBarDirectTapTimeRef.current = now;
                                      suppressTrustedTextBarClickUntilRef.current = now + 750;
                                    }
                                  }}
                                  onClickCapture={(ev) => {
                                    if (
                                      ev.nativeEvent.isTrusted &&
                                      performance.now() < suppressTrustedTextBarClickUntilRef.current
                                    ) {
                                      suppressTrustedTextBarClickUntilRef.current = 0;
                                      ev.stopPropagation();
                                      ev.preventDefault();
                                    }
                                  }}
                                  style={{
                                    left: 0,
                                    ...(placeBarBelow
                                      ? { top: `calc(100% + ${barGapPx}px)` }
                                      : { bottom: `calc(100% + ${barGapPx}px)` }),
                                    transformOrigin: placeBarBelow ? '0% 0%' : '0% 100%',
                                    transform: `${
                                      barShiftX
                                        ? `translateX(${Math.round(barShiftX)}px)`
                                        : 'translateX(0px)'
                                    } scale(${invZoom})`,
                                    touchAction: 'none',
                                    WebkitUserSelect: 'none',
                                    userSelect: 'none',
                                    fontFamily:
                                      'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
                                    fontStyle: 'normal',
                                    fontStretch: 'normal',
                                    letterSpacing: 'normal',
                                    WebkitTextStroke: '0px',
                                  }}
                                  className="absolute flex items-center gap-1 ipados-liquid-glass bg-[#fdfbf7]/38 backdrop-blur-2xl backdrop-saturate-200 border border-white/85 ring-1 ring-black/5 text-[#2c3e50] px-2.5 py-1.5 rounded-2xl shadow-[0_12px_32px_-6px_rgba(0,0,0,0.14),inset_0_1px_1px_rgba(255,255,255,0.95)] text-[11.5px] leading-none font-normal whitespace-nowrap z-[60] cursor-grab active:cursor-grabbing"
                                >
                                  <span
                                    className="px-1 py-0.5 text-[#333333]/75 text-[12.5px] font-normal select-none"
                                    title="Σύρετε με το δάχτυλο ή το πενάκι για μετακίνηση του παραθύρου κειμένου"
                                  >
                                    ✥
                                  </span>
                                  {hasValidSubRange && (
                                    <button
                                      type="button"
                                      onMouseDown={(ev) => ev.preventDefault()}
                                      onClick={() => {
                                        activeTextRangeRef.current = null;
                                        setActiveTextRange(null);
                                      }}
                                      className="px-1.5 py-1 rounded-md bg-[#fdfbf7] hover:bg-[#efeadd] text-[#333333] border border-stone-300/80 text-[10.5px] font-medium transition cursor-pointer"
                                      title="Εφαρμογή αλλαγών μόνο στο μαρκαρισμένο τμήμα (κλικ για επιστροφή σε όλο το πλαίσιο)"
                                    >
                                      ✂✕
                                    </button>
                                  )}
                                  <div className="h-3.5 w-px bg-stone-300/80 mx-0.5" />
                                  {!txt.isMath && (
                                    <button
                                      type="button"
                                      onMouseDown={(ev) => ev.preventDefault()}
                                      onClick={() => {
                                        const order: TextFontStyle[] = [
                                          'calligraphic',
                                          'marker',
                                          'fun',
                                          'pop',
                                          'diary',
                                          'mansalva',
                                          'handwritten',
                                          'neohellenic',
                                          'sans',
                                        ];
                                        const liveRange = getActiveRangeForText(
                                          txt.id,
                                          (txt.text || '').length
                                        );
                                        if (liveRange) {
                                          const curSub = getRangeEffectiveStyle(
                                            txt,
                                          liveRange.start,
                                            liveRange.end
                                          );
                                          const nextFont =
                                            order[(order.indexOf(curSub.fontFamily) + 1) % order.length];
                                          const nextRng = {
                                            textId: txt.id,
                                            start: liveRange.start,
                                            end: liveRange.end,
                                          };
                                          activeTextRangeRef.current = nextRng;
                                          setActiveTextRange(nextRng);
                                          setSelectedTextId(txt.id);
                                          setEditingTextId(null);
                                          updateActivePage((page) => ({
                                            ...page,
                                            texts: (page.texts || []).map((t) =>
                                              t.id === txt.id
                                                ? {
                                                    ...t,
                                                    spans: applyStyleToTextRange(
                                                      t,
                                                      liveRange.start,
                                                      liveRange.end,
                                                      { fontFamily: nextFont }
                                                    ),
                                                  }
                                                : t
                                            ),
                                          }));
                                          return;
                                        }
                                        const cur = getEffectiveTextFontFamily(txt);
                                        const nextFont = order[(order.indexOf(cur) + 1) % order.length];
                                        setTextFontFamily(nextFont);
                                        updateActivePage((page) => ({
                                          ...page,
                                          texts: (page.texts || []).map((t) => {
                                            if (t.id !== txt.id) return t;
                                            const effBold =
                                              Boolean(t.bold) || t.fontFamily === 'calligraphic-bold';
                                            return {
                                              ...t,
                                              fontFamily: nextFont,
                                              bold: effBold,
                                              ...(t.spans
                                                ? {
                                                    spans: t.spans.map((sp) => ({
                                                      ...sp,
                                                      fontFamily: nextFont,
                                                    })),
                                                  }
                                                : {}),
                                              boxHeight: undefined,
                                            };
                                          }),
                                        }));
                                      }}
                                      className="w-[62px] min-w-[62px] max-w-[62px] py-1 px-1 rounded-md bg-[#fdfbf7] hover:bg-[#efeadd] text-[#333333] border border-stone-300/80 font-medium transition cursor-pointer text-center flex items-center justify-center shrink-0 truncate select-none text-[11px]"
                                      title="Εναλλαγή γραμματοσειράς (Καλλιγραφική / Πένα / Fun / Pop / Diary / Μαρκαδόρος / Χειρόγραφο / Ρέουσα / Τυπωμένο)"
                                    >
                                      {displayedFontFamily === 'calligraphic' ||
                                      displayedFontFamily === 'calligraphic-bold'
                                        ? 'Καλλιγρ.'
                                        : displayedFontFamily === 'marker'
                                        ? 'Πένα'
                                        : displayedFontFamily === 'fun'
                                        ? 'Fun'
                                        : displayedFontFamily === 'pop'
                                        ? 'Pop'
                                        : displayedFontFamily === 'diary'
                                        ? 'Diary'
                                        : displayedFontFamily === 'mansalva'
                                        ? 'Μαρκ.'
                                        : displayedFontFamily === 'handwritten'
                                        ? 'Χειρ.'
                                        : displayedFontFamily === 'neohellenic'
                                        ? 'Ρέουσα'
                                        : 'Τυπωμ.'}
                                    </button>
                                  )}
                                  {!txt.isMath && (
                                    <button
                                      type="button"
                                      onMouseDown={(ev) => ev.preventDefault()}
                                      onClick={() => {
                                        const liveRange = isEditingTxt
                                          ? getActiveRangeForText(
                                              txt.id,
                                              (txt.text || '').length
                                            )
                                          : null;
                                        if (liveRange && liveRange.end > liveRange.start) {
                                          const curSub = getRangeEffectiveStyle(
                                            txt,
                                            liveRange.start,
                                            liveRange.end
                                          );
                                          const nextB = !curSub.bold;
                                          const nextRng = {
                                            textId: txt.id,
                                            start: liveRange.start,
                                            end: liveRange.end,
                                          };
                                          activeTextRangeRef.current = nextRng;
                                          setActiveTextRange(nextRng);
                                          setSelectedTextId(txt.id);
                                          updateActivePage((page) => ({
                                            ...page,
                                            texts: (page.texts || []).map((t) =>
                                              t.id === txt.id
                                                ? {
                                                    ...t,
                                                    spans: applyStyleToTextRange(
                                                      t,
                                                      liveRange.start,
                                                      liveRange.end,
                                                      { bold: nextB }
                                                    ),
                                                  }
                                                : t
                                            ),
                                          }));
                                          return;
                                        }
                                        const curBold = getEffectiveTextBold(txt);
                                        const nextB = !curBold;
                                        setTextBold(nextB);
                                        updateActivePage((page) => ({
                                          ...page,
                                          texts: (page.texts || []).map((t) => {
                                            if (t.id !== txt.id) return t;
                                            const normFont: TextFontStyle =
                                              t.fontFamily === 'calligraphic-bold'
                                                ? 'calligraphic'
                                                : t.fontFamily || 'sans';
                                            const nextBoxW =
                                              t.boxWidth && nextB && !t.bold
                                                ? Math.round(t.boxWidth * 1.07)
                                                : t.boxWidth;
                                            return {
                                              ...t,
                                              fontFamily: normFont,
                                              bold: nextB,
                                              spans: (t.spans || []).map((sp) => ({ ...sp, bold: nextB })),
                                              boxWidth: nextBoxW,
                                              boxHeight: undefined,
                                            };
                                          }),
                                        }));
                                      }}
                                      className={`w-[24px] min-w-[24px] max-w-[24px] py-1 rounded-md font-bold border transition cursor-pointer text-center flex items-center justify-center shrink-0 ${
                                        displayedBold
                                          ? 'bg-[#234978] text-white border-[#1c3c63]'
                                          : 'bg-[#fdfbf7] hover:bg-[#efeadd] text-[#333333] border-stone-300/80'
                                      }`}
                                      title="Bold (Έντονα — στο επιλεγμένο τμήμα ή σε όλο το πλαίσιο)"
                                    >
                                      B
                                    </button>
                                  )}
                                  {!txt.isMath && (
                                    <button
                                      type="button"
                                      onMouseDown={(ev) => ev.preventDefault()}
                                      onClick={() => {
                                        const liveRange = isEditingTxt
                                          ? getActiveRangeForText(
                                              txt.id,
                                              (txt.text || '').length
                                            )
                                          : null;
                                        if (liveRange && liveRange.end > liveRange.start) {
                                          const curSub = getRangeEffectiveStyle(
                                            txt,
                                            liveRange.start,
                                            liveRange.end
                                          );
                                          const nextS = !curSub.shadow;
                                          const nextRng = {
                                            textId: txt.id,
                                            start: liveRange.start,
                                            end: liveRange.end,
                                          };
                                          activeTextRangeRef.current = nextRng;
                                          setActiveTextRange(nextRng);
                                          setSelectedTextId(txt.id);
                                          updateActivePage((page) => ({
                                            ...page,
                                            texts: (page.texts || []).map((t) =>
                                              t.id === txt.id
                                                ? {
                                                    ...t,
                                                    spans: applyStyleToTextRange(
                                                      t,
                                                      liveRange.start,
                                                      liveRange.end,
                                                      { shadow: nextS }
                                                    ),
                                                  }
                                                : t
                                            ),
                                          }));
                                          return;
                                        }
                                        const nextS = !getEffectiveTextShadow(txt);
                                        setTextShadow(nextS);
                                        updateActivePage((page) => ({
                                          ...page,
                                          texts: (page.texts || []).map((t) => {
                                            if (t.id !== txt.id) return t;
                                            return {
                                              ...t,
                                              shadow: nextS,
                                              spans: (t.spans || []).map((sp) => ({ ...sp, shadow: nextS })),
                                            };
                                          }),
                                        }));
                                      }}
                                      className={`w-[26px] min-w-[26px] max-w-[26px] py-1 rounded-md font-bold border transition cursor-pointer text-center flex items-center justify-center shrink-0 ${
                                        displayedShadow
                                          ? 'bg-[#234978] text-white border-[#1c3c63]'
                                          : 'bg-[#fdfbf7] hover:bg-[#efeadd] text-[#333333] border-stone-300/80'
                                      }`}
                                      title="Σκιά (Διακριτική απαλή σκιά γραμμάτων)"
                                    >
                                      <span
                                        style={{ textShadow: '1px 1px 1.5px rgba(71,85,105,0.6)' }}
                                        className="pointer-events-none"
                                      >
                                        S
                                      </span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onMouseDown={(ev) => ev.preventDefault()}
                                    onClick={() => {
                                      const liveRange = getActiveRangeForText(
                                        txt.id,
                                        (txt.text || '').length
                                      );
                                      if (liveRange && !txt.isMath) {
                                        const curSub = getRangeEffectiveStyle(
                                          txt,
                                          liveRange.start,
                                          liveRange.end
                                        );
                                        const nextSz = Math.max(8, curSub.fontSize - 1);
                                        const nextRng = {
                                          textId: txt.id,
                                          start: liveRange.start,
                                          end: liveRange.end,
                                        };
                                        activeTextRangeRef.current = nextRng;
                                        setActiveTextRange(nextRng);
                                        setSelectedTextId(txt.id);
                                        setEditingTextId(null);
                                        updateActivePage((page) => ({
                                          ...page,
                                          texts: (page.texts || []).map((t) =>
                                            t.id === txt.id
                                              ? {
                                                  ...t,
                                                  boxWidth: undefined,
                                                  boxHeight: undefined,
                                                  spans: applyStyleToTextRange(
                                                    t,
                                                    liveRange.start,
                                                    liveRange.end,
                                                    { fontSize: nextSz }
                                                  ),
                                                }
                                              : t
                                          ),
                                        }));
                                        return;
                                      }
                                      const nextSz = Math.max(8, txt.fontSize - 1);
                                      const deltaSz = nextSz - txt.fontSize;
                                      setTextFontSize(nextSz);
                                      updateActivePage((page) => ({
                                        ...page,
                                        texts: (page.texts || []).map((t) =>
                                          t.id === txt.id
                                            ? {
                                                ...t,
                                                fontSize: nextSz,
                                                boxWidth: undefined,
                                                boxHeight: undefined,
                                                spans: t.spans
                                                  ? t.spans.map((sp) =>
                                                      sp.fontSize !== undefined
                                                        ? {
                                                            ...sp,
                                                            fontSize: Math.max(
                                                              8,
                                                              sp.fontSize + deltaSz
                                                            ),
                                                          }
                                                        : sp
                                                    )
                                                  : undefined,
                                              }
                                            : t
                                        ),
                                      }));
                                    }}
                                    className="w-[26px] min-w-[26px] max-w-[26px] py-1 rounded-md font-medium bg-[#fdfbf7] hover:bg-[#efeadd] text-[#333333] border border-stone-300/80 transition cursor-pointer text-center flex items-center justify-center shrink-0"
                                    title="Μικρότερη γραμματοσειρά (-1px)"
                                  >
                                    A-
                                  </button>
                                  <span
                                    className="w-[28px] min-w-[28px] max-w-[28px] py-1 rounded-md font-bold text-[11.5px] tabular-nums bg-[#fdfbf7] text-[#234978] border border-stone-300/80 select-none flex items-center justify-center shrink-0 text-center"
                                    title={`Μέγεθος γραμματοσειράς: ${displayedFontSize}px`}
                                  >
                                    {displayedFontSize}
                                  </span>
                                  <button
                                    type="button"
                                    onMouseDown={(ev) => ev.preventDefault()}
                                    onClick={() => {
                                      const liveRange = getActiveRangeForText(
                                        txt.id,
                                        (txt.text || '').length
                                      );
                                      if (liveRange && !txt.isMath) {
                                        const curSub = getRangeEffectiveStyle(
                                          txt,
                                          liveRange.start,
                                          liveRange.end
                                        );
                                        const nextSz = Math.min(160, curSub.fontSize + 1);
                                        const nextRng = {
                                          textId: txt.id,
                                          start: liveRange.start,
                                          end: liveRange.end,
                                        };
                                        activeTextRangeRef.current = nextRng;
                                        setActiveTextRange(nextRng);
                                        setSelectedTextId(txt.id);
                                        setEditingTextId(null);
                                        updateActivePage((page) => ({
                                          ...page,
                                          texts: (page.texts || []).map((t) =>
                                            t.id === txt.id
                                              ? {
                                                  ...t,
                                                  boxWidth: undefined,
                                                  boxHeight: undefined,
                                                  spans: applyStyleToTextRange(
                                                    t,
                                                    liveRange.start,
                                                    liveRange.end,
                                                    { fontSize: nextSz }
                                                  ),
                                                }
                                              : t
                                          ),
                                        }));
                                        return;
                                      }
                                      const nextSz = Math.min(160, txt.fontSize + 1);
                                      const deltaSz = nextSz - txt.fontSize;
                                      setTextFontSize(nextSz);
                                      updateActivePage((page) => ({
                                        ...page,
                                        texts: (page.texts || []).map((t) =>
                                          t.id === txt.id
                                            ? {
                                                ...t,
                                                fontSize: nextSz,
                                                boxWidth: undefined,
                                                boxHeight: undefined,
                                                spans: t.spans
                                                  ? t.spans.map((sp) =>
                                                      sp.fontSize !== undefined
                                                        ? {
                                                            ...sp,
                                                            fontSize: Math.min(
                                                              160,
                                                              sp.fontSize + deltaSz
                                                            ),
                                                          }
                                                        : sp
                                                    )
                                                  : undefined,
                                              }
                                            : t
                                        ),
                                      }));
                                    }}
                                    className="w-[26px] min-w-[26px] max-w-[26px] py-1 rounded-md font-medium bg-[#fdfbf7] hover:bg-[#efeadd] text-[#333333] border border-stone-300/80 transition cursor-pointer text-center flex items-center justify-center shrink-0"
                                    title="Μεγαλύτερη γραμματοσειρά (στο επιλεγμένο τμήμα ή σε όλο το πλαίσιο)"
                                  >
                                    A+
                                  </button>
                                  {/* Justify / Text Alignment Icon-Only Buttons (Left, Center, Right) */}
                                  <div className="flex items-center gap-0.5 bg-[#fdfbf7] border border-stone-300/80 p-0.5 rounded-md">
                                    <button
                                      type="button"
                                      onMouseDown={(ev) => ev.preventDefault()}
                                      onClick={() => {
                                        setTextAlign('left');
                                        updateActivePage((page) => ({
                                          ...page,
                                          texts: (page.texts || []).map((t) =>
                                            t.id === txt.id ? { ...t, textAlign: 'left' } : t
                                          ),
                                        }));
                                      }}
                                      className={`p-1 rounded transition cursor-pointer flex items-center justify-center ${
                                        (txt.textAlign || 'left') === 'left'
                                          ? 'bg-stone-200/95 text-[#1f1f1f]'
                                          : 'text-[#333333] hover:bg-[#efeadd]'
                                      }`}
                                      title="Στοίχιση Αριστερά"
                                    >
                                      <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                                        <line x1="2" y1="3.5" x2="14" y2="3.5" />
                                        <line x1="2" y1="7" x2="10" y2="7" />
                                        <line x1="2" y1="10.5" x2="14" y2="10.5" />
                                        <line x1="2" y1="14" x2="8.5" y2="14" />
                                      </svg>
                                    </button>
                                    <button
                                      type="button"
                                      onMouseDown={(ev) => ev.preventDefault()}
                                      onClick={() => {
                                        setTextAlign('center');
                                        updateActivePage((page) => ({
                                          ...page,
                                          texts: (page.texts || []).map((t) =>
                                            t.id === txt.id ? { ...t, textAlign: 'center' } : t
                                          ),
                                        }));
                                      }}
                                      className={`p-1 rounded transition cursor-pointer flex items-center justify-center ${
                                        txt.textAlign === 'center'
                                          ? 'bg-stone-200/95 text-[#1f1f1f]'
                                          : 'text-[#333333] hover:bg-[#efeadd]'
                                      }`}
                                      title="Στοίχιση στο Κέντρο"
                                    >
                                      <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                                        <line x1="2" y1="3.5" x2="14" y2="3.5" />
                                        <line x1="4" y1="7" x2="12" y2="7" />
                                        <line x1="2" y1="10.5" x2="14" y2="10.5" />
                                        <line x1="4.5" y1="14" x2="11.5" y2="14" />
                                      </svg>
                                    </button>
                                    <button
                                      type="button"
                                      onMouseDown={(ev) => ev.preventDefault()}
                                      onClick={() => {
                                        setTextAlign('right');
                                        updateActivePage((page) => ({
                                          ...page,
                                          texts: (page.texts || []).map((t) =>
                                            t.id === txt.id ? { ...t, textAlign: 'right' } : t
                                          ),
                                        }));
                                      }}
                                      className={`p-1 rounded transition cursor-pointer flex items-center justify-center ${
                                        txt.textAlign === 'right'
                                          ? 'bg-stone-200/95 text-[#1f1f1f]'
                                          : 'text-[#333333] hover:bg-[#efeadd]'
                                      }`}
                                      title="Στοίχιση Δεξιά"
                                    >
                                      <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                                        <line x1="2" y1="3.5" x2="14" y2="3.5" />
                                        <line x1="6" y1="7" x2="14" y2="7" />
                                        <line x1="2" y1="10.5" x2="14" y2="10.5" />
                                        <line x1="7.5" y1="14" x2="14" y2="14" />
                                      </svg>
                                    </button>
                                  </div>
                                  {(!txt.isMath || isEditingTxt) && (
                                    <>
                                      <button
                                        type="button"
                                        onMouseDown={(ev) => ev.preventDefault()}
                                        onClick={() => handleInsertPowerCaretInText(txt.id)}
                                        className="w-[26px] min-w-[26px] max-w-[26px] py-1 rounded-md bg-[#fdfbf7] hover:bg-[#efeadd] text-[#333333] border border-stone-300/80 font-medium transition cursor-pointer text-center flex items-center justify-center shrink-0"
                                        title="Εκθέτης πάνω ψηλά (^): Εισαγωγή συμβόλου δύναμης — π.χ. x^2, (x^2)/9 + (y^2)/16 = 25"
                                      >
                                        xⁿ
                                      </button>
                                      <button
                                        type="button"
                                        onMouseDown={(ev) => ev.preventDefault()}
                                        onClick={() => handleInsertSubscriptInText(txt.id)}
                                        className="w-[26px] min-w-[26px] max-w-[26px] py-1 rounded-md bg-[#fdfbf7] hover:bg-[#efeadd] text-[#333333] border border-stone-300/80 font-medium transition cursor-pointer text-center flex items-center justify-center shrink-0"
                                        title="Δείκτης κάτω χαμηλά (_): Εισαγωγή συμβόλου δείκτη — π.χ. y_1 = x^2 - 9, y_2 = x^2 - 16, u_max"
                                      >
                                        xᵢ
                                      </button>
                                      <button
                                        type="button"
                                        onMouseDown={(ev) => ev.preventDefault()}
                                        onClick={() => handleConvertTextToMath(txt.id)}
                                        className="px-2 py-1 rounded-md bg-[#fdfbf7] hover:bg-[#efeadd] text-[#333333] border border-stone-300/80 font-medium transition cursor-pointer shrink-0"
                                        title="Text2Math: Μετατρέπει εξίσωση απλού κειμένου (π.χ. (x^2)/9 + y^3 = 1/8) σε κανονικά κλάσματα & δυνάμεις χωρίς LaTeX! Στο Edit γυρνάει στην αρχική μορφή."
                                      >
                                        Math
                                      </button>
                                    </>
                                  )}
                                  <button
                                    type="button"
                                    onMouseDown={(ev) => ev.preventDefault()}
                                    onClick={() => handleCreateMathGraphFromTextBox(txt.id)}
                                    className="px-2 py-1 rounded-md bg-[#fdfbf7] hover:bg-[#efeadd] text-[#333333] border border-stone-300/80 font-medium transition cursor-pointer shrink-0"
                                    title="Σχεδίαση επεξεργάσιμου διαγράμματος δίπλα στην εξίσωση"
                                  >
                                    Γράφ.
                                  </button>
                                  <button
                                    type="button"
                                    onMouseDown={(ev) => ev.preventDefault()}
                                    onClick={() => handleCheckChemistryInTextBox(txt.id)}
                                    className="px-2 py-1 rounded-md bg-[#fdfbf7] hover:bg-[#efeadd] text-[#333333] border border-stone-300/80 font-medium transition cursor-pointer whitespace-nowrap shrink-0"
                                    title="Έλεγχος Χημικών Δεικτών & Συντελεστών (με κόκκινο ό,τι λείπει/είναι λάθος) + 3D Μόριο & Άτομα!"
                                  >
                                    Chem
                                  </button>
                                  <button
                                    type="button"
                                    onMouseDown={(ev) => ev.preventDefault()}
                                    onClick={() => handleCreate3DMoleculeFromTextBox(txt.id)}
                                    className="px-2 py-1 rounded-md bg-[#fdfbf7] hover:bg-[#efeadd] text-[#333333] border border-stone-300/80 font-medium transition cursor-pointer whitespace-nowrap shrink-0"
                                    title="3D.OCR: Άμεση δημιουργία του Draggable 3D Μορίου με χρωματικό νέφος φορτίου από την ένωση του πλαισίου κειμένου!"
                                  >
                                    3D
                                  </button>
                                  <button
                                    type="button"
                                    onMouseDown={(ev) => ev.preventDefault()}
                                    onClick={() => {
                                      if (isEditingTxt && txt.isMath) {
                                        const updatedLatex = convertPlainTextToMathLatex(txt.text || '');
                                        updateActivePage((page) => ({
                                          ...page,
                                          texts: (page.texts || []).map((t) =>
                                            t.id === txt.id ? { ...t, latex: updatedLatex } : t
                                          ),
                                        }));
                                      }
                                      setEditingTextId(isEditingTxt ? null : txt.id);
                                    }}
                                    className="w-[26px] min-w-[26px] max-w-[26px] p-1.5 rounded-md bg-[#fdfbf7] hover:bg-[#efeadd] text-[#333333] border border-stone-300/80 font-medium flex items-center justify-center shrink-0 transition cursor-pointer"
                                    title={
                                      isEditingTxt
                                        ? 'Ολοκλήρωση επεξεργασίας (επιστροφή στη μαθηματική μορφή)'
                                        : 'Επεξεργασία στην αρχική μορφή κειμένου'
                                    }
                                  >
                                    {isEditingTxt ? (
                                      <span className="font-bold text-[11px] leading-none text-[#333333]">✓</span>
                                    ) : (
                                      <svg
                                        viewBox="0 0 24 24"
                                        className="w-3.5 h-3.5 text-[#333333]"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.9"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                      >
                                        <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                                        <path d="m15 5 4 4" />
                                      </svg>
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onMouseDown={(ev) => ev.preventDefault()}
                                    onClick={() => {
                                      updateActivePage((page) => ({
                                        ...page,
                                        texts: (page.texts || []).filter(
                                          (t) => t.id !== txt.id && (t.isMath || (t.text && t.text.trim().length > 0))
                                        ),
                                      }));
                                      setSelectedTextId(null);
                                      setEditingTextId(null);
                                      if (currentUser) {
                                        saveNotebooksToLocalAndIdb(currentUser.uid, notebooksRef.current);
                                      }
                                    }}
                                    className="w-[26px] min-w-[26px] max-w-[26px] p-1.5 rounded-md bg-[#fdfbf7] hover:bg-[#efeadd] text-[#333333] border border-stone-300/80 flex items-center justify-center shrink-0 transition cursor-pointer"
                                    title="Διαγραφή κειμένου"
                                  >
                                    <Trash2 className="w-3.5 h-3.5 text-[#333333] stroke-[1.9]" />
                                  </button>
                                </div>
                              );
                            })()}

                          {(isEditingTxt || isSelectedTxt) && (
                            <div
                              style={
                                isEditingTxt
                                  ? {
                                      display: 'grid',
                                      position: 'relative',
                                      width: 'fit-content',
                                      maxWidth: txt.boxWidth
                                        ? `${Math.max(10, txt.boxWidth - 12)}px`
                                        : `${Math.max(120, pW - txt.x - 16)}px`,
                                    }
                                  : {
                                      position: 'absolute',
                                      left: 0,
                                      top: 0,
                                      width: '100%',
                                      height: '100%',
                                      pointerEvents: 'none',
                                      zIndex: -1,
                                    }
                              }
                            >
                              {isEditingTxt &&
                                (() => {
                                  const fullStr = txt.text || '';
                                  const activeCaret =
                                    editingCaretRange?.textId === txt.id
                                      ? editingCaretRange
                                      : pendingCaretSelectionRef.current?.textId === txt.id
                                      ? pendingCaretSelectionRef.current
                                      : activeTextRange?.textId === txt.id
                                      ? activeTextRange
                                      : {
                                          textId: txt.id,
                                          start: fullStr.length,
                                          end: fullStr.length,
                                        };
                                  const s = Math.max(
                                    0,
                                    Math.min(fullStr.length, activeCaret.start)
                                  );
                                  const e = Math.max(
                                    s,
                                    Math.min(fullStr.length, activeCaret.end)
                                  );
                                  const caretPos =
                                    e > s &&
                                    'direction' in activeCaret &&
                                    activeCaret.direction === 'backward'
                                      ? s
                                      : e;
                                  const caretNode = (
                                    <span
                                      key="live-caret"
                                      className="inline-block w-[2.5px] h-[1.12em] bg-[#234978] align-text-bottom animate-pulse pointer-events-none select-none"
                                      style={{
                                        marginLeft: '-1.25px',
                                        marginRight: '-1.25px',
                                        borderRadius: '1px',
                                        boxShadow: '0 0 3px rgba(0, 102, 255, 0.65)',
                                      }}
                                    />
                                  );

                                  const bSet = new Set<number>([0, s, e, fullStr.length]);
                                  for (let i = 0; i < fullStr.length; i++) {
                                    if (fullStr[i] === '\n') {
                                      bSet.add(i);
                                      bSet.add(i + 1);
                                    }
                                  }
                                  for (const sp of txt.spans || []) {
                                    bSet.add(Math.max(0, Math.min(fullStr.length, sp.start)));
                                    bSet.add(Math.max(0, Math.min(fullStr.length, sp.end)));
                                  }
                                  const sortedBounds = Array.from(bSet).sort((a, b) => a - b);

                                  return (
                                    <div
                                      data-text-content="true"
                                      aria-hidden="true"
                                      style={{
                                        gridArea: '1 / 1',
                                        minInlineSize: '0.5ch',
                                        maxInlineSize: txt.boxWidth
                                          ? `${Math.max(10, txt.boxWidth - 12)}px`
                                          : `${Math.max(120, pW - txt.x - 16)}px`,
                                        minBlockSize: '1lh',
                                        whiteSpace: 'pre-wrap',
                                        overflowWrap: 'break-word',
                                        color: txt.color,
                                        fontSize: txt.fontSize,
                                        fontWeight: txt.bold ? 700 : 500,
                                        textAlign: txt.textAlign || 'left',
                                        ...fontCss,
                                        lineHeight: effLineHeight,
                                        pointerEvents: 'none',
                                        userSelect: 'none',
                                        WebkitUserSelect: 'none',
                                      }}
                                    >
                                      {fullStr.length === 0 ? (
                                        <>
                                          {caretNode}
                                          <span style={{ opacity: 0.42 }}>Γράψε κείμενο...</span>
                                        </>
                                      ) : (
                                        <>
                                          {caretPos === 0 && caretNode}
                                          {sortedBounds.slice(0, -1).map((bStart, bIdx) => {
                                            const bEnd = sortedBounds[bIdx + 1];
                                            if (bEnd <= bStart) return null;
                                            const segText = fullStr.slice(bStart, bEnd);
                                            const segStyle = getRangeEffectiveStyle(
                                              txt,
                                              bStart,
                                              bEnd
                                            );
                                            const segCss = getTextFontCss(
                                              segStyle.fontFamily,
                                              segStyle.bold
                                            );
                                            const isSelectedSeg =
                                              e > s &&
                                              bStart >= s &&
                                              bEnd <= e &&
                                              segText !== '\n';
                                            const isPopFont = segStyle.fontFamily === 'pop';
                                            return (
                                              <React.Fragment key={bStart}>
                                                {isPopFont && segText !== '\n' ? (
                                                  <span
                                                    style={{
                                                      fontWeight: segStyle.bold ? 700 : 400,
                                                      ...segCss,
                                                      fontSize: `${segStyle.fontSize}px`,
                                                      backgroundColor: isSelectedSeg
                                                        ? 'rgba(0, 102, 255, 0.28)'
                                                        : undefined,
                                                      boxShadow: isSelectedSeg
                                                        ? '0 0 0 1.5px rgba(0, 102, 255, 0.55)'
                                                        : undefined,
                                                      borderRadius: isSelectedSeg ? '3px' : undefined,
                                                    }}
                                                  >
                                                    {renderPopStyledWords(
                                                      segText,
                                                      segStyle.color,
                                                      segStyle.fontSize,
                                                      segStyle.shadow,
                                                      txt.fillStyle,
                                                      txt.fillTransparency
                                                    )}
                                                  </span>
                                                ) : (
                                                  <span
                                                    style={{
                                                      fontWeight: segStyle.bold ? 700 : 500,
                                                      ...segCss,
                                                      textShadow:
                                                        getTextShadowCss(segStyle.shadow, segStyle.fontSize) ||
                                                        'none',
                                                      fontSize: `${segStyle.fontSize}px`,
                                                      color: segStyle.color,
                                                      backgroundColor: isSelectedSeg
                                                        ? 'rgba(0, 102, 255, 0.28)'
                                                        : undefined,
                                                      boxShadow: isSelectedSeg
                                                        ? '0 0 0 1.5px rgba(0, 102, 255, 0.55)'
                                                        : undefined,
                                                      borderRadius: isSelectedSeg ? '3px' : undefined,
                                                    }}
                                                  >
                                                    {segText}
                                                  </span>
                                                )}
                                                {caretPos > 0 && bEnd === caretPos && caretNode}
                                              </React.Fragment>
                                            );
                                          })}
                                          {'\u200B'}
                                        </>
                                      )}
                                    </div>
                                  );
                                })()}
                              <textarea
                                data-ghost-textarea="true"
                                rows={1}
                                cols={1}
                                autoFocus={isEditingTxt}
                                {...({ writingsuggestions: 'false' } as any)}
                                ref={(el) => {
                                  if (el && isEditingTxt && document.activeElement !== el) {
                                    window.requestAnimationFrame(() => {
                                      el.focus({ preventScroll: true });
                                      const pending = pendingCaretSelectionRef.current;
                                      const savedRng =
                                        pending && pending.textId === txt.id
                                          ? pending
                                          : activeTextRangeRef.current;
                                      if (savedRng && savedRng.textId === txt.id) {
                                        try {
                                          el.setSelectionRange(savedRng.start, savedRng.end);
                                        } catch {
                                          // ignore
                                        }
                                      }
                                    });
                                  }
                                }}
                                value={txt.text}
                                placeholder=""
                                onSelect={(ev) => {
                                  const el = ev.currentTarget;
                                  const pending = pendingCaretSelectionRef.current;
                                  if (
                                    pending &&
                                    pending.textId === txt.id &&
                                    performance.now() - lastProgrammaticSelectionTimeRef.current < 450
                                  ) {
                                    const curS = el.selectionStart ?? 0;
                                    const curE = el.selectionEnd ?? 0;
                                    if (curS !== pending.start || curE !== pending.end) {
                                      try {
                                        el.setSelectionRange(pending.start, pending.end);
                                      } catch {
                                        // ignore
                                      }
                                    }
                                    setEditingCaretRange({
                                      textId: txt.id,
                                      start: pending.start,
                                      end: pending.end,
                                    });
                                    if (pending.end > pending.start) {
                                      const nextRng = {
                                        textId: txt.id,
                                        start: pending.start,
                                        end: pending.end,
                                      };
                                      activeTextRangeRef.current = nextRng;
                                      setActiveTextRange(nextRng);
                                    }
                                    return;
                                  }
                                  const s = el.selectionStart ?? 0;
                                  const e = el.selectionEnd ?? 0;
                                  const dir = el.selectionDirection || 'forward';
                                  setEditingCaretRange({ textId: txt.id, start: s, end: e, direction: dir });
                                  if (e > s) {
                                    const nextRng = { textId: txt.id, start: s, end: e };
                                    activeTextRangeRef.current = nextRng;
                                    setActiveTextRange(nextRng);
                                  } else if (activeTextRangeRef.current?.textId === txt.id) {
                                    activeTextRangeRef.current = null;
                                    setActiveTextRange(null);
                                  }
                                }}
                                onKeyUp={(ev) => {
                                  const el = ev.currentTarget;
                                  const s = el.selectionStart ?? 0;
                                  const e = el.selectionEnd ?? 0;
                                  const dir = el.selectionDirection || 'forward';
                                  setEditingCaretRange({ textId: txt.id, start: s, end: e, direction: dir });
                                  if (e > s) {
                                    const nextRng = { textId: txt.id, start: s, end: e };
                                    activeTextRangeRef.current = nextRng;
                                    setActiveTextRange(nextRng);
                                  } else if (activeTextRangeRef.current?.textId === txt.id) {
                                    activeTextRangeRef.current = null;
                                    setActiveTextRange(null);
                                  }
                                }}
                                onMouseUp={(ev) => {
                                  const el = ev.currentTarget;
                                  const pending = pendingCaretSelectionRef.current;
                                  if (
                                    pending &&
                                    pending.textId === txt.id &&
                                    performance.now() - lastProgrammaticSelectionTimeRef.current < 450
                                  ) {
                                    try {
                                      el.setSelectionRange(pending.start, pending.end);
                                    } catch {
                                      // ignore
                                    }
                                    return;
                                  }
                                  const s = el.selectionStart ?? 0;
                                  const e = el.selectionEnd ?? 0;
                                  const dir = el.selectionDirection || 'forward';
                                  setEditingCaretRange({ textId: txt.id, start: s, end: e, direction: dir });
                                  if (e > s) {
                                    const nextRng = { textId: txt.id, start: s, end: e };
                                    activeTextRangeRef.current = nextRng;
                                    setActiveTextRange(nextRng);
                                  } else if (activeTextRangeRef.current?.textId === txt.id) {
                                    activeTextRangeRef.current = null;
                                    setActiveTextRange(null);
                                  }
                                }}
                                onChange={(ev) => {
                                  const val = ev.target.value;
                                  const nextS = ev.target.selectionStart ?? val.length;
                                  const nextE = ev.target.selectionEnd ?? nextS;
                                  pendingCaretSelectionRef.current = null;
                                  lastProgrammaticSelectionTimeRef.current = 0;
                                  activeTextRangeRef.current = null;
                                  setActiveTextRange(null);
                                  setEditingCaretRange({
                                    textId: txt.id,
                                    start: nextS,
                                    end: nextE,
                                  });
                                  if (textEditUndoRecordedForIdRef.current !== txt.id) {
                                    pushUndoSnapshot(activePage);
                                    textEditUndoRecordedForIdRef.current = txt.id;
                                  }
                                  updateActivePage(
                                    (page) => ({
                                      ...page,
                                      texts: (page.texts || []).map((t) => {
                                        if (t.id !== txt.id) return t;
                                        const tight = t.boxWidth
                                          ? measureWrappedTextLayout(
                                              val,
                                              t.fontFamily,
                                              t.bold,
                                              t.fontSize,
                                              t.boxWidth
                                            )
                                          : null;
                                        return {
                                          ...t,
                                          text: val,
                                          latex: t.isMath ? convertPlainTextToMathLatex(val) : t.latex,
                                          boxWidth: tight
                                            ? Math.max(t.boxWidth || 0, tight.tightW)
                                            : t.boxWidth,
                                          boxHeight: tight ? tight.tightH : t.boxHeight,
                                          spans: adjustTextSpansOnEdit(t.text || '', val, t.spans),
                                        };
                                      }),
                                    }),
                                    false
                                  );
                                }}
                                onKeyDown={(ev) => {
                                  pendingCaretSelectionRef.current = null;
                                  lastProgrammaticSelectionTimeRef.current = 0;
                                  if (ev.key === 'Escape' && !ev.nativeEvent.isComposing) {
                                    releaseActiveTextBox();
                                    return;
                                  }
                                  if (
                                    ev.key === 'Enter' &&
                                    ev.shiftKey &&
                                    !ev.nativeEvent.isComposing
                                  ) {
                                    ev.preventDefault();
                                    const el = ev.currentTarget;
                                    const curVal = el.value || '';
                                    const selStart = el.selectionStart ?? curVal.length;
                                    const selEnd = el.selectionEnd ?? selStart;
                                    const before = curVal
                                      .slice(0, selStart)
                                      .replace(/[ \t\u200B]+$/, '');
                                    const after = curVal.slice(selEnd).replace(/^[ \t]+/, '');
                                    let nextVal: string;
                                    let nextCursorPos: number;
                                    if (after.startsWith('\n') || after.startsWith('\r\n')) {
                                      const nlMatch = after.match(/^\r?\n/);
                                      const nlLen = nlMatch ? nlMatch[0].length : 1;
                                      nextVal =
                                        before +
                                        '\u200B\n' +
                                        after.slice(nlLen).replace(/^[ \t]+/, '');
                                      nextCursorPos = before.length + 2;
                                    } else if (
                                      before.endsWith('\n') &&
                                      !before.endsWith('\n\n') &&
                                      after.length > 0
                                    ) {
                                      const beforeWithoutNl = before
                                        .replace(/\r?\n$/, '')
                                        .replace(/[ \t\u200B]+$/, '');
                                      nextVal = beforeWithoutNl + '\u200B\n' + after;
                                      nextCursorPos = beforeWithoutNl.length + 2;
                                    } else {
                                      nextVal = before + '\u200B\n' + after;
                                      nextCursorPos = before.length + 2;
                                    }
                                    activeTextRangeRef.current = null;
                                    setActiveTextRange(null);
                                    setEditingCaretRange({
                                      textId: txt.id,
                                      start: nextCursorPos,
                                      end: nextCursorPos,
                                    });
                                    if (textEditUndoRecordedForIdRef.current !== txt.id) {
                                      pushUndoSnapshot(activePage);
                                      textEditUndoRecordedForIdRef.current = txt.id;
                                    }
                                    updateActivePage(
                                      (page) => ({
                                        ...page,
                                        texts: (page.texts || []).map((t) => {
                                          if (t.id !== txt.id) return t;
                                          const tight = t.boxWidth
                                            ? measureWrappedTextLayout(
                                                nextVal,
                                                t.fontFamily,
                                                t.bold,
                                                t.fontSize,
                                                t.boxWidth
                                              )
                                            : null;
                                          return {
                                            ...t,
                                            text: nextVal,
                                            latex: t.isMath
                                              ? convertPlainTextToMathLatex(nextVal)
                                              : t.latex,
                                            boxWidth: tight
                                              ? Math.max(t.boxWidth || 0, tight.tightW)
                                              : t.boxWidth,
                                            boxHeight: tight ? tight.tightH : t.boxHeight,
                                            spans: adjustTextSpansOnEdit(
                                              t.text || '',
                                              nextVal,
                                              t.spans
                                            ),
                                          };
                                        }),
                                      }),
                                      false
                                    );
                                    window.requestAnimationFrame(() => {
                                      try {
                                        el.focus();
                                        el.setSelectionRange(nextCursorPos, nextCursorPos);
                                      } catch {
                                        // ignore
                                      }
                                    });
                                  }
                                }}
                                onBlur={(ev) => {
                                  if (
                                    draggingTextRef.current?.id === txt.id ||
                                    selectedTextId === txt.id ||
                                    textBarDirectPointerActiveRef.current ||
                                    performance.now() - lastTextBarDirectTapTimeRef.current < 700
                                  ) {
                                    return;
                                  }
                                  if (performance.now() - lastTextCreatedTimeRef.current < 450) {
                                    const targetEl = ev.currentTarget;
                                    window.requestAnimationFrame(() => targetEl.focus());
                                    return;
                                  }
                                  setEditingTextId((curr: any) => (curr === txt.id ? null : curr));
                                  setEditingCaretRange((curr: any) =>
                                    curr?.textId === txt.id ? null : curr
                                  );
                                  if (!txt.text || txt.text.trim().length === 0) {
                                    updateActivePage(
                                      (page) => ({
                                        ...page,
                                        texts: (page.texts || []).filter((t) => t.id !== txt.id),
                                      }),
                                      false
                                    );
                                    setSelectedTextId((curr: any) => (curr === txt.id ? null : curr));
                                  }
                                }}
                                style={{
                                  width: '100%',
                                  height: '100%',
                                  position: 'absolute',
                                  left: 0,
                                  top: 0,
                                  opacity: 0,
                                  zIndex: isEditingTxt ? 1 : -1,
                                  minWidth: 0,
                                  minHeight: 0,
                                  minInlineSize: 0,
                                  maxInlineSize: '100%',
                                  minBlockSize: 0,
                                  overflowWrap: 'break-word',
                                  color: 'transparent',
                                  caretColor: 'transparent',
                                  fontSize: txt.fontSize,
                                  fontWeight: txt.bold ? 700 : 500,
                                  textAlign: txt.textAlign || 'left',
                                  ...fontCss,
                                  lineHeight: effLineHeight,
                                  WebkitUserSelect: 'text',
                                  userSelect: 'text',
                                  touchAction: 'none',
                                  pointerEvents: 'none',
                                } as React.CSSProperties}
                                className="bg-transparent outline-none resize-none border-0 p-0 m-0 block pointer-events-none select-text overflow-hidden"
                              />
                            </div>
                          )}
                          {!isEditingTxt && (txt.isMath && txt.latex ? (
                            <div
                              data-text-content="true"
                              style={{
                                fontSize: `${txt.fontSize}px`,
                                color: txt.color,
                                textAlign: txt.textAlign || 'left',
                                ...fontCss,
                                textShadow: getTextShadowCss(txt.shadow, txt.fontSize) || 'none',
                              }}
                              className={`flex flex-col ${
                                txt.textAlign === 'center'
                                  ? 'items-center [&_.katex-display]:!text-center'
                                  : txt.textAlign === 'right'
                                  ? 'items-end [&_.katex-display]:!text-right'
                                  : 'items-start [&_.katex-display]:!text-left'
                              } gap-2 [&_.katex-display]:!my-0 ${
                                txt.fontFamily && txt.fontFamily !== 'sans'
                                  ? '[&_.katex]:![font-family:inherit] [&_.katex_*]:![font-family:inherit] [&_.katex_*]:!font-normal'
                                  : ''
                              }`}
                            >
                              {(() => {
                                const effectiveLatex =
                                  txt.latex || convertPlainTextToMathLatex(txt.text || '');
                                const mathRows = splitAndCleanMathLatexLines(effectiveLatex);
                                const rowsToRender = mathRows.length > 0 ? mathRows : [effectiveLatex];
                                const multiM = txt.id.match(/-(math-graph-grp-[a-z0-9-]+)-multi$/);
                                const multiGrp = multiM ? multiM[1] : null;
                                return rowsToRender.map((rowLatex, rIdx) => {
                                  const rowFnColor = multiGrp
                                    ? pageObj.strokes.find(
                                        (s) =>
                                          s.groupId === multiGrp &&
                                          s.id.includes(`-crv-fn${rIdx + 1}-`)
                                      )?.color
                                    : undefined;
                                  const katexMod = getCachedKatex();
                                  return katexMod ? (
                                    <div
                                      key={rIdx}
                                      style={rowFnColor ? { color: rowFnColor } : undefined}
                                      dangerouslySetInnerHTML={{
                                        __html: katexMod.renderToString(rowLatex, {
                                          throwOnError: false,
                                          strict: false,
                                          displayMode: true,
                                        }),
                                      }}
                                    />
                                  ) : (
                                    <div
                                      key={rIdx}
                                      style={rowFnColor ? { color: rowFnColor } : undefined}
                                      className="whitespace-pre-wrap"
                                    >
                                      {txt.text || rowLatex}
                                    </div>
                                  );
                                });
                              })()}
                            </div>
                          ) : (
                            <div
                              data-text-content="true"
                              style={{
                                width: 'fit-content',
                                maxWidth: txt.boxWidth ? '100%' : undefined,
                                height: 'auto',
                                overflow: 'visible',
                                overflowWrap: 'break-word',
                                whiteSpace: 'pre-wrap',
                                fontWeight: txt.bold ? 700 : 500,
                                textAlign: txt.textAlign || 'left',
                                ...fontCss,
                                lineHeight: effLineHeight,
                              }}
                            >
                              {txt.chemRawInput ? (
                                (() => {
                                  const chemVal = validateAndCorrectChemicalEquation(
                                    txt.chemRawInput
                                  );
                                  const activeTxtCorr =
                                    activeChemCorrection?.targetId === txt.id
                                      ? activeChemCorrection
                                      : null;
                                  return (
                                    <div className="inline-flex flex-col gap-1">
                                      <span
                                        className="inline-flex items-baseline flex-wrap gap-0.5"
                                        style={{
                                          textShadow:
                                            getTextShadowCss(txt.shadow, txt.fontSize) || 'none',
                                        }}
                                      >
                                        {chemVal.segments.map((sg, sIdx) => (
                                          <React.Fragment key={sIdx}>
                                            {sg.wrongText && (
                                              <span
                                                className="line-through text-slate-400 text-[0.82em] mr-0.5"
                                                title="Λάθος δείκτης/συντελεστής"
                                              >
                                                {sg.wrongText}
                                              </span>
                                            )}
                                            {sg.text && (
                                              <span
                                                data-chem-correction-btn={
                                                  sg.isCorrection ? 'true' : undefined
                                                }
                                                onPointerDown={
                                                  sg.isCorrection
                                                    ? (ev) => {
                                                        ev.stopPropagation();
                                                        lastChemCorrectionClickTimeRef.current =
                                                          performance.now();
                                                        const reason =
                                                          sg.reason ||
                                                          chemVal.explanationNotes[0] ||
                                                          'Συμπληρώθηκαν οι σωστοί δείκτες & συντελεστές';
                                                        const cur = activeChemCorrectionRef.current;
                                                        if (
                                                          cur &&
                                                          cur.targetId === txt.id &&
                                                          cur.reason === reason
                                                        ) {
                                                          activeChemCorrectionRef.current = null;
                                                          setActiveChemCorrection(null);
                                                        } else {
                                                          const next = {
                                                            targetId: txt.id,
                                                            reason,
                                                          };
                                                          activeChemCorrectionRef.current = next;
                                                          setActiveChemCorrection(next);
                                                        }
                                                      }
                                                    : undefined
                                                }
                                                className={
                                                  sg.isCorrection
                                                    ? 'text-red-600 font-extrabold cursor-pointer'
                                                    : ''
                                                }
                                              >
                                                {sg.text}
                                              </span>
                                            )}
                                          </React.Fragment>
                                        ))}
                                      </span>
                                      {chemVal.hasCorrections && activeTxtCorr && (
                                        <span className="text-[11px] font-bold text-red-600 bg-red-50/95 border border-red-200 px-2 py-0.5 rounded-md leading-tight">
                                          Διόρθωση:{' '}
                                          {activeTxtCorr.reason ||
                                            chemVal.explanationNotes[0] ||
                                            'Συμπληρώθηκαν οι σωστοί δείκτες & συντελεστές'}
                                        </span>
                                      )}
                                    </div>
                                  );
                                })()
                              ) : txt.text &&
                              ((txt.spans && txt.spans.length > 0) ||
                                (activeTextRange?.textId === txt.id &&
                                  activeTextRange.end > activeTextRange.start) ||
                                txt.text.includes('_') ||
                                txt.text.includes('^') ||
                                txt.id.endsWith('-multi')) ? (
                                (() => {
                                  const multiM = txt.id.match(/-(math-graph-grp-[a-z0-9-]+)-multi$/);
                                  const multiGrp = multiM ? multiM[1] : null;
                                  const tokenRegex =
                                    /(\^(?:\([^)]+\)|\{[^}]+\}|[+-]?[A-Za-zΑ-Ωα-ω0-9.,]+)|_(?:\([^)]+\)|\{[^}]+\}|(?!(?:αν|Αν|ΑΝ|επανάληψης|επαναληψης|ότου|οτου|βήμα|βημα|επιλογών|επιλογων|προγράμματος|προγραμματος|συνάρτησης|συναρτησης|διαδικασίας|διαδικασιας)(?=$|[^A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ]))[+-]?(?:[0-9.,]+|[A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ]{1,2}(?![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ]))))/g;
                                  const renderLineTokens = (lineStr: string) =>
                                    lineStr.split(tokenRegex).map((part, pIdx) => {
                                      if (!part) return null;
                                      if (part.startsWith('^') && part.length > 1) {
                                        let inner = part.slice(1);
                                        if (
                                          (inner.startsWith('(') && inner.endsWith(')')) ||
                                          (inner.startsWith('{') && inner.endsWith('}'))
                                        ) {
                                          inner = inner.slice(1, -1);
                                        }
                                        return (
                                          <sup
                                            key={pIdx}
                                            className="text-[0.72em] leading-none align-super"
                                          >
                                            {inner}
                                          </sup>
                                        );
                                      }
                                      if (part.startsWith('_') && part.length > 1) {
                                        let inner = part.slice(1);
                                        if (
                                          (inner.startsWith('(') && inner.endsWith(')')) ||
                                          (inner.startsWith('{') && inner.endsWith('}'))
                                        ) {
                                          inner = inner.slice(1, -1);
                                        }
                                        return (
                                          <sub
                                            key={pIdx}
                                            className="text-[0.72em] leading-none align-sub"
                                          >
                                            {inner}
                                          </sub>
                                        );
                                      }
                                      return <React.Fragment key={pIdx}>{part}</React.Fragment>;
                                    });
                                  if (multiGrp && txt.text.includes('\n')) {
                                    const lines = txt.text.split('\n');
                                    return (
                                      <span
                                        style={{
                                          textShadow:
                                            getTextShadowCss(txt.shadow, txt.fontSize) || 'none',
                                        }}
                                      >
                                        {lines.map((ln, lIdx) => {
                                          const lnColor = pageObj.strokes.find(
                                            (s) =>
                                              s.groupId === multiGrp &&
                                              s.id.includes(`-crv-fn${lIdx + 1}-`)
                                          )?.color;
                                          return (
                                            <React.Fragment key={lIdx}>
                                              {lIdx > 0 && '\n'}
                                              <span style={lnColor ? { color: lnColor } : undefined}>
                                                {renderLineTokens(ln)}
                                              </span>
                                            </React.Fragment>
                                          );
                                        })}
                                      </span>
                                    );
                                  }
                                  if (
                                    (txt.spans && txt.spans.length > 0) ||
                                    (activeTextRange?.textId === txt.id &&
                                      activeTextRange.end > activeTextRange.start)
                                  ) {
                                    const fullStr = txt.text;
                                    const bSet = new Set<number>([0, fullStr.length]);
                                    for (let i = 0; i < fullStr.length; i++) {
                                      if (fullStr[i] === '\n') {
                                        bSet.add(i);
                                        bSet.add(i + 1);
                                      }
                                    }
                                    for (const sp of txt.spans || []) {
                                      bSet.add(Math.max(0, Math.min(fullStr.length, sp.start)));
                                      bSet.add(Math.max(0, Math.min(fullStr.length, sp.end)));
                                    }
                                    const activeSub =
                                      activeTextRange?.textId === txt.id &&
                                      activeTextRange.end > activeTextRange.start
                                        ? {
                                            start: Math.max(
                                              0,
                                              Math.min(fullStr.length, activeTextRange.start)
                                            ),
                                            end: Math.max(
                                              0,
                                              Math.min(fullStr.length, activeTextRange.end)
                                            ),
                                          }
                                        : null;
                                    if (activeSub && activeSub.end > activeSub.start) {
                                      bSet.add(activeSub.start);
                                      bSet.add(activeSub.end);
                                    }
                                    const sortedBounds = Array.from(bSet).sort((a, b) => a - b);
                                    return (
                                      <span>
                                        {sortedBounds.slice(0, -1).map((bStart, bIdx) => {
                                          const bEnd = sortedBounds[bIdx + 1];
                                          if (bEnd <= bStart) return null;
                                          const segText = fullStr.slice(bStart, bEnd);
                                          const segStyle = getRangeEffectiveStyle(
                                            txt,
                                            bStart,
                                            bEnd
                                          );
                                          const segCss = getTextFontCss(
                                            segStyle.fontFamily,
                                            segStyle.bold
                                          );
                                          const isSubHighlighted = Boolean(
                                            (isSelectedTxt || isEditingTxt) &&
                                              activeSub &&
                                              bStart >= activeSub.start &&
                                              bEnd <= activeSub.end &&
                                              segText !== '\n'
                                          );
                                          if (segStyle.fontFamily === 'pop' && segText !== '\n') {
                                            return (
                                              <span
                                                key={bStart}
                                                style={{
                                                  fontWeight: segStyle.bold ? 700 : 400,
                                                  ...segCss,
                                                  fontSize: `${segStyle.fontSize}px`,
                                                  backgroundColor: isSubHighlighted
                                                    ? 'rgba(0, 102, 255, 0.28)'
                                                    : undefined,
                                                  boxShadow: isSubHighlighted
                                                    ? '0 0 0 1.5px rgba(0, 102, 255, 0.55)'
                                                    : undefined,
                                                  borderRadius: isSubHighlighted ? '3px' : undefined,
                                                }}
                                              >
                                                {renderPopStyledWords(
                                                  segText,
                                                  segStyle.color,
                                                  segStyle.fontSize,
                                                  segStyle.shadow,
                                                  txt.fillStyle,
                                                  txt.fillTransparency
                                                )}
                                              </span>
                                            );
                                          }
                                          return (
                                            <span
                                              key={bStart}
                                              style={{
                                                fontWeight: segStyle.bold ? 700 : 500,
                                                ...segCss,
                                                textShadow:
                                                  getTextShadowCss(
                                                    segStyle.shadow,
                                                    segStyle.fontSize
                                                  ) || 'none',
                                                fontSize: `${segStyle.fontSize}px`,
                                                color: segStyle.color,
                                                backgroundColor: isSubHighlighted
                                                  ? 'rgba(0, 102, 255, 0.28)'
                                                  : undefined,
                                                boxShadow: isSubHighlighted
                                                  ? '0 0 0 1.5px rgba(0, 102, 255, 0.55)'
                                                  : undefined,
                                                borderRadius: isSubHighlighted ? '3px' : undefined,
                                              }}
                                            >
                                              {renderLineTokens(segText)}
                                            </span>
                                          );
                                        })}
                                      </span>
                                    );
                                  }
                                  if (txt.fontFamily === 'pop') {
                                    return (
                                      <span>
                                        {renderPopStyledWords(
                                          txt.text || '',
                                          txt.color,
                                          txt.fontSize,
                                          txt.shadow,
                                          txt.fillStyle,
                                          txt.fillTransparency
                                        )}
                                      </span>
                                    );
                                  }
                                  return (
                                    <span
                                      style={{
                                        textShadow:
                                          getTextShadowCss(txt.shadow, txt.fontSize) || 'none',
                                      }}
                                    >
                                      {renderLineTokens(txt.text)}
                                    </span>
                                  );
                                })()
                              ) : txt.fontFamily === 'pop' ? (
                                <span>
                                  {renderPopStyledWords(
                                    txt.text || '',
                                    txt.color,
                                    txt.fontSize,
                                    txt.shadow,
                                    txt.fillStyle,
                                    txt.fillTransparency
                                  )}
                                </span>
                              ) : (
                                <span
                                  style={{
                                    textShadow:
                                      getTextShadowCss(txt.shadow, txt.fontSize) || 'none',
                                  }}
                                >
                                  {txt.text || ''}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      );
                    })}

                    {/* Layer 2.2: 2x Retina Static Canvas for Strokes & Shapes positioned in front of Text Boxes — mounted ONLY on pages that actually have Text Boxes (saves 20.13 MB VRAM/page!) */}
                    {Boolean(pageObj.texts && pageObj.texts.length > 0) && (
                      <canvas
                        ref={(el) => {
                          if (el) {
                            const targetW = Math.round(pW * CANVAS_DPR);
                            const targetH = Math.round(pH * CANVAS_DPR);
                            if (el.width !== targetW) el.width = targetW;
                            if (el.height !== targetH) el.height = targetH;
                            overTextCanvasMapRef.current.set(pageObj.id, el);
                            if (isCurrentActive) overTextCanvasRef.current = el;
                            if (!mountedCanvasNodesRef.current.has(el)) {
                              mountedCanvasNodesRef.current.add(el);
                              overCanvasDirtyMapRef.current.delete(pageObj.id);
                              staticPageRenderCacheRef.current.delete(pageObj.id);
                              scheduleCoalescedStaticRender();
                            }
                          } else {
                            overTextCanvasMapRef.current.delete(pageObj.id);
                            if (isCurrentActive) overTextCanvasRef.current = null;
                          }
                        }}
                        width={pW * CANVAS_DPR}
                        height={pH * CANVAS_DPR}
                        style={{ width: pW, height: pH }}
                        className="absolute inset-0 pointer-events-none z-20"
                      />
                    )}

                    {/* Crisp Retina Vector DOM Action Buttons (Purple Bézier Toggle + Red Delete) above the focused node — zero blur even at 1000% zoom! */}
                    {isCurrentActive &&
                      !isLivePdfMode &&
                      !isCleanProjectorMode &&
                      isDirectNodeTool &&
                      activeNodeStrokeId &&
                      !draggingNodeIdx &&
                      focusedNodeUi &&
                      focusedNodeUi.strokeId === activeNodeStrokeId &&
                      (() => {
                        const targetStroke = activePage.strokes.find(
                          (s) => s.id === activeNodeStrokeId
                        );
                        if (
                          !targetStroke ||
                          isShapeWithoutNodes(targetStroke) ||
                          targetStroke.shapeType === 'stickman' ||
                          targetStroke.shapeType === 'stickman-3d'
                        ) {
                          return null;
                        }
                        let livePt: BezierPoint | undefined;
                        if (!targetStroke.isShape) {
                          const kIndices =
                            targetStroke.keyNodeIndices && targetStroke.keyNodeIndices.length >= 2
                              ? targetStroke.keyNodeIndices
                              : computeFreehandKeyNodeIndices(targetStroke.points);
                          const ptIdx = kIndices[focusedNodeUi.nodeIdx];
                          if (ptIdx !== undefined) livePt = targetStroke.points[ptIdx];
                        } else {
                          livePt = targetStroke.points[focusedNodeUi.nodeIdx];
                        }
                        if (!livePt) return null;

                        const allowBezier = !hasExtrude3D(targetStroke);
                        const canDel = canDeleteStrokeNode(targetStroke, focusedNodeUi.nodeIdx);
                        if (!allowBezier && !canDel) return null;

                        const isBezActive =
                          activeBezierNodeRef.current?.strokeId === targetStroke.id &&
                          activeBezierNodeRef.current?.nodeIdx === focusedNodeUi.nodeIdx;
                        const effZ = Math.max(0.85, zoom);
                        const invZ = 1 / effZ;

                        // Smart collision-free capsule placement so it NEVER covers either purple Bézier handle!
                        const handleScreenPts: { x: number; y: number }[] = [];
                        if (isBezActive && targetStroke.isShape) {
                          if (livePt.inDx !== undefined && livePt.inDy !== undefined) {
                            handleScreenPts.push({ x: livePt.inDx * effZ, y: livePt.inDy * effZ });
                          }
                          if (livePt.outDx !== undefined && livePt.outDy !== undefined) {
                            handleScreenPts.push({ x: livePt.outDx * effZ, y: livePt.outDy * effZ });
                          }
                        }
                        const pillHalfW = isBezActive ? 56 : 40;
                        const pillHalfH = 20;
                        const pad = 16;
                        // Candidate capsule centers (in screen px relative to node): Top, Right, Left, Bottom
                        const candidates: { cx: number; cy: number }[] = [
                          { cx: 0, cy: -(pillHalfH + 22) },
                          { cx: pillHalfW + 24, cy: 0 },
                          { cx: -(pillHalfW + 24), cy: 0 },
                          { cx: 0, cy: pillHalfH + 22 },
                        ];
                        let chosen = candidates[0];
                        if (handleScreenPts.length > 0) {
                          const minClearance = (cand: { cx: number; cy: number }) => {
                            let worst = Infinity;
                            for (const hp of handleScreenPts) {
                              const dx = Math.max(0, Math.abs(hp.x - cand.cx) - (pillHalfW + pad));
                              const dy = Math.max(0, Math.abs(hp.y - cand.cy) - (pillHalfH + pad));
                              const outsideDist = Math.hypot(dx, dy);
                              if (outsideDist === 0) {
                                // Inside expanded pill rect -> negative score proportional to penetration depth
                                const penX = pillHalfW + pad - Math.abs(hp.x - cand.cx);
                                const penY = pillHalfH + pad - Math.abs(hp.y - cand.cy);
                                worst = Math.min(worst, -Math.min(penX, penY));
                              } else {
                                worst = Math.min(worst, outsideDist);
                              }
                            }
                            return worst;
                          };
                          if (minClearance(candidates[0]) < 0) {
                            let bestScore = -Infinity;
                            for (const cand of candidates) {
                              const sc = minClearance(cand);
                              if (sc > bestScore) {
                                bestScore = sc;
                                chosen = cand;
                              }
                            }
                          }
                        }

                        return (
                          <div
                            data-ui-panel="true"
                            onPointerDown={(ev) => ev.stopPropagation()}
                            onMouseDown={(ev) => ev.stopPropagation()}
                            style={{
                              left: livePt.x,
                              top: livePt.y,
                              transform: `translate(-50%, -50%) scale(${invZ}) translate(${chosen.cx}px, ${chosen.cy}px)`,
                              transformOrigin: '50% 50%',
                              touchAction: 'manipulation',
                            }}
                            className="absolute z-[62] flex items-center gap-2 px-1.5 py-1 rounded-full bg-[#fdfbf7]/92 backdrop-blur-md border border-[#dfd8cb] shadow-[0_6px_18px_rgba(15,23,42,0.16)] select-none"
                          >
                            {allowBezier && (
                              <button
                                type="button"
                                onClick={(ev) => {
                                  ev.stopPropagation();
                                  hoverAddNodePreviewRef.current = null;
                                  clearActiveOverlay();
                                  handleToggleNodeBezier(
                                    focusedNodeUi.strokeId,
                                    focusedNodeUi.nodeIdx
                                  );
                                  renderStaticSceneRef.current();
                                }}
                                className={`w-7 h-7 rounded-full flex items-center justify-center border-2 border-white shadow-xs transition hover:scale-110 active:scale-95 cursor-pointer ${
                                  isBezActive
                                    ? 'bg-[#4f46e5] ring-2 ring-[#4f46e5]/30'
                                    : 'bg-[#7c3aed] hover:bg-[#6d28d9]'
                                }`}
                                title={
                                  isBezActive
                                    ? 'Απόκρυψη / μετατροπή Bézier σε γωνία'
                                    : 'Εμφάνιση λαβών καμπύλης Bézier'
                                }
                              >
                                <svg
                                  width="15"
                                  height="15"
                                  viewBox="0 0 16 16"
                                  fill="none"
                                  className="pointer-events-none"
                                >
                                  <path
                                    d="M2.5 11.5 Q8 2.5 13.5 11.5"
                                    stroke="#ffffff"
                                    strokeWidth="1.8"
                                    strokeLinecap="round"
                                  />
                                  <line
                                    x1="2.2"
                                    y1="5.8"
                                    x2="13.8"
                                    y2="5.8"
                                    stroke="#ffffff"
                                    strokeWidth="1.5"
                                    strokeLinecap="round"
                                  />
                                  <circle cx="2.2" cy="5.8" r="1.7" fill="#ffffff" />
                                  <circle cx="13.8" cy="5.8" r="1.7" fill="#ffffff" />
                                </svg>
                              </button>
                            )}
                            {allowBezier && isBezActive && (
                              <button
                                type="button"
                                onClick={(ev) => {
                                  ev.stopPropagation();
                                  setSymmetricBezierHandles((prev: any) => {
                                    const next = !prev;
                                    showToast(
                                      next
                                        ? '⇄ Συμμετρικές λαβές Bézier: ΕΝΕΡΓΟ (κινούνται μαζί)'
                                        : '⇄ Συμμετρικές λαβές Bézier: ΑΝΕΝΕΡΓΟ'
                                    );
                                    return next;
                                  });
                                }}
                                className={`w-7 h-7 rounded-full flex items-center justify-center border-2 border-white shadow-xs transition hover:scale-110 active:scale-95 cursor-pointer ${
                                  symmetricBezierHandles
                                    ? 'bg-[#0284c7] ring-2 ring-[#0284c7]/35 text-white'
                                    : 'bg-slate-200 hover:bg-slate-300 text-slate-700'
                                }`}
                                title={
                                  symmetricBezierHandles
                                    ? 'Συμμετρικές λαβές Bézier: ΕΝΕΡΓΟ (ή κράτα Shift)'
                                    : 'Ενεργοποίηση συμμετρικής κίνησης των 2 μωβ λαβών (ή κράτα Shift)'
                                }
                              >
                                <svg
                                  width="14"
                                  height="14"
                                  viewBox="0 0 16 16"
                                  fill="none"
                                  className="pointer-events-none"
                                >
                                  <path
                                    d="M4.5 5.2L1.8 8l2.7 2.8M11.5 5.2L14.2 8l-2.7 2.8M2.5 8h11"
                                    stroke="currentColor"
                                    strokeWidth="1.8"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                </svg>
                              </button>
                            )}
                            {canDel && (
                              <button
                                type="button"
                                onClick={(ev) => {
                                  ev.stopPropagation();
                                  const toDel = focusedNodeUi;
                                  activeDeleteNodeRef.current = null;
                                  activeBezierNodeRef.current = null;
                                  hoverAddNodePreviewRef.current = null;
                                  setFocusedNodeUiSynced(null);
                                  clearActiveOverlay();
                                  handleDeleteSingleNode(toDel.strokeId, toDel.nodeIdx);
                                  renderStaticSceneRef.current();
                                }}
                                className="w-7 h-7 rounded-full flex items-center justify-center bg-[#ef4444] hover:bg-[#dc2626] border-2 border-white shadow-xs transition hover:scale-110 active:scale-95 cursor-pointer"
                                title="Διαγραφή κόμβου"
                              >
                                <Trash2 className="w-3.5 h-3.5 text-white pointer-events-none" />
                              </button>
                            )}
                          </div>
                        );
                      })()}

                    {/* Floating Quick "Group / Ungroup", "Κείμενο μόνο" & "Κέντραρε" Action Pills above all text layers (z-[61]) */}
                    {isCurrentActive &&
                      !isLivePdfMode &&
                      !isCleanProjectorMode &&
                      (selectedStrokeIds.length > 0 ||
                        selectedImageIds.length > 0 ||
                        selectedLassoTextIds.length > 0) &&
                      (() => {
                        const selStrokesList = activePage.strokes.filter((s) =>
                          selectedStrokeIds.includes(s.id)
                        );
                        const selImagesList = (activePage.images || []).filter((im) =>
                          selectedImageIds.includes(im.id)
                        );
                        const activeUserGrpIds = new Set<string>();
                        selStrokesList.forEach((s) => {
                          if (s.groupId && !s.groupId.startsWith('math-graph-grp-')) {
                            activeUserGrpIds.add(s.groupId);
                          }
                        });
                        selImagesList.forEach((im) => {
                          if (im.groupId && !im.groupId.startsWith('math-graph-grp-')) {
                            activeUserGrpIds.add(im.groupId);
                          }
                        });
                        const selTextsList = (activePage.texts || []).filter(
                          (t) =>
                            selectedLassoTextIds.includes(t.id) ||
                            (t.groupId &&
                              !t.groupId.startsWith('math-graph-grp-') &&
                              activeUserGrpIds.has(t.groupId))
                        );
                        const totalSelObjects =
                          selStrokesList.length + selImagesList.length + selTextsList.length;
                        if (totalSelObjects < 2) return null;
                        if (isReadyMadeSimComponent(selStrokesList, activePage)) return null;

                        const selBox = getSelectionCombinedBox(
                          selectedStrokeIds,
                          selectedImageIds,
                          0,
                          0,
                          selTextsList.map((t) => t.id)
                        );
                        if (!selBox) return null;

                        const firstGrpId =
                          selStrokesList[0]?.groupId ||
                          selImagesList[0]?.groupId ||
                          selTextsList[0]?.groupId;
                        const allSameGroup =
                          Boolean(firstGrpId) &&
                          selStrokesList.every((st) => st.groupId === firstGrpId) &&
                          selImagesList.every((im) => im.groupId === firstGrpId) &&
                          selTextsList.every((t) => t.groupId === firstGrpId);
                        const hasMixedTextAndShapes =
                          selTextsList.length > 0 &&
                          (selStrokesList.length > 0 || selImagesList.length > 0);
                        const pillTop =
                          selBox.maxY + 38 > pH
                            ? Math.max(18, selBox.minY - 22)
                            : Math.min(pH - 18, selBox.maxY + 22);
                        const pillLeft = Math.max(95, Math.min(pW - 95, selBox.cx));

                        return (
                          <div
                            data-ui-panel="true"
                            onPointerDown={(ev) => ev.stopPropagation()}
                            onMouseDown={(ev) => ev.stopPropagation()}
                            style={{
                              left: pillLeft,
                              top: pillTop,
                              touchAction: 'manipulation',
                            }}
                            className="absolute z-[61] -translate-x-1/2 -translate-y-1/2 flex items-center gap-1.5 select-none"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                if (allSameGroup) {
                                  handleUngroupSelected();
                                } else {
                                  handleGroupSelected();
                                }
                              }}
                              className={`h-[22px] px-2.5 rounded-full text-[10px] font-bold text-white shadow-md transition cursor-pointer whitespace-nowrap ${
                                allSameGroup
                                  ? 'bg-[#475569] hover:bg-[#334155]'
                                  : 'bg-[#234978] hover:bg-[#1c3c63]'
                              }`}
                            >
                              {allSameGroup
                                ? `Ungroup (${totalSelObjects})`
                                : `Group (${totalSelObjects})`}
                            </button>
                            {hasMixedTextAndShapes && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedStrokeIds([]);
                                  setSelectedImageIds([]);
                                  setSelectedImageId(null);
                                  setActiveNodeStrokeId(null);
                                  setShowToolSubBar(true);
                                  if (selTextsList.length === 1) {
                                    setSelectedLassoTextIds([]);
                                    const singleTxt = selTextsList[0];
                                    const txtLen = (singleTxt.text || '').length;
                                    focusAndPlaceCaretInTextBox(singleTxt.id, txtLen, txtLen);
                                  } else {
                                    setSelectedLassoTextIds(selTextsList.map((t) => t.id));
                                    const firstTxt = selTextsList[0];
                                    const txtLen = (firstTxt.text || '').length;
                                    focusAndPlaceCaretInTextBox(firstTxt.id, txtLen, txtLen);
                                  }
                                }}
                                className="h-[22px] px-2.5 rounded-full bg-[#334155] hover:bg-[#1e293b] text-[10px] font-bold text-white shadow-md transition cursor-pointer whitespace-nowrap"
                              >
                                Κείμενο μόνο
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleAlignSelected('center-both')}
                              className="h-[22px] px-2.5 rounded-full bg-[#334155] hover:bg-[#1e293b] text-[10px] font-bold text-white shadow-md transition cursor-pointer whitespace-nowrap"
                            >
                              Κέντραρε
                            </button>
                          </div>
                        );
                      })()}

                    {/* Floating Quick "+ Στοιχεία μου" Action Button below any Lasso Selection */}
                    {isCurrentActive &&
                      (activeTool === 'lasso' || activeTool === 'rect-lasso') &&
                      (selectedStrokeIds.length > 0 ||
                        selectedLassoTextIds.length > 0 ||
                        selectedImageIds.length > 0 ||
                        Boolean(selectedImageId)) &&
                      typeof handleAddSelectedToShapeLibrary === 'function' &&
                      (() => {
                        let selBox = getSelectionCombinedBox(
                          selectedStrokeIds,
                          selectedLassoTextIds
                        );
                        const imgIds = new Set<string>(selectedImageIds || []);
                        if (selectedImageId) imgIds.add(selectedImageId);
                        if (imgIds.size > 0) {
                          let minX = selBox ? selBox.cx - selBox.w / 2 : Infinity;
                          let minY = selBox ? selBox.minY : Infinity;
                          let maxX = selBox ? selBox.cx + selBox.w / 2 : -Infinity;
                          let maxY = selBox ? selBox.maxY : -Infinity;
                          for (const im of activePage.images || []) {
                            if (!imgIds.has(im.id)) continue;
                            minX = Math.min(minX, im.x);
                            minY = Math.min(minY, im.y);
                            maxX = Math.max(maxX, im.x + (im.width || 160));
                            maxY = Math.max(maxY, im.y + (im.height || 120));
                          }
                          if (Number.isFinite(minX) && Number.isFinite(maxY)) {
                            selBox = {
                              minX,
                              minY,
                              maxX,
                              maxY,
                              w: maxX - minX,
                              h: maxY - minY,
                              cx: (minX + maxX) / 2,
                              cy: (minY + maxY) / 2,
                            };
                          }
                        }
                        if (!selBox) return null;
                        const btnX = Math.max(82, Math.min(pW - 82, selBox.cx - 56));
                        const btnY = Math.min(pH - 26, selBox.maxY + 28);
                        return (
                          <div
                            data-ui-panel="true"
                            data-popover-trigger="library"
                            onPointerDown={(ev) => ev.stopPropagation()}
                            onMouseDown={(ev) => ev.stopPropagation()}
                            style={{
                              left: btnX,
                              top: btnY,
                              touchAction: 'manipulation',
                            }}
                            className="absolute z-[60] -translate-x-1/2 -translate-y-1/2 flex items-center"
                          >
                            <button
                              type="button"
                              onClick={handleAddSelectedToShapeLibrary}
                              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg ipados-liquid-glass bg-[#fdfbf7]/90 hover:bg-[#234978] backdrop-blur-2xl backdrop-saturate-200 text-[#1b2a4a] hover:text-white text-[11px] font-bold shadow-[0_8px_24px_-6px_rgba(0,0,0,0.16),inset_0_1px_1px_rgba(255,255,255,0.95)] border border-white/85 ring-1 ring-black/5 transition cursor-pointer whitespace-nowrap"
                              title="Αποθήκευση στα «Στοιχεία μου» για Drag & Drop παντού"
                            >
                              <span>+ Στοιχεία μου</span>
                            </button>
                          </div>
                        );
                      })()}

                    {/* Floating Quick "⬠ Πολύγωνο" Action Pill below the Lasso Selection Box when 3-10 discrete straight lines/edges are selected */}
                    {isCurrentActive &&
                      activeTool === 'lasso' &&
                      selectedStrokeIds.length >= 3 &&
                      selectedStrokeIds.length <= 10 &&
                      (() => {
                        const selStrokesForPoly = activePage.strokes.filter((s) =>
                          selectedStrokeIds.includes(s.id)
                        );
                        const allAreDiscreteLines =
                          selStrokesForPoly.length >= 3 &&
                          selStrokesForPoly.every((s) => s.isShape && s.shapeType === 'line');
                        if (!allAreDiscreteLines) return null;
                        const selBox = getSelectionCombinedBox(selectedStrokeIds, []);
                        if (!selBox) return null;
                        const pillX = Math.max(70, Math.min(pW - 70, selBox.cx + 88));
                        const pillY = Math.min(pH - 28, selBox.maxY + 28);
                        return (
                          <div
                            data-ui-panel="true"
                            onPointerDown={(ev) => ev.stopPropagation()}
                            onMouseDown={(ev) => ev.stopPropagation()}
                            style={{
                              left: pillX,
                              top: pillY,
                              touchAction: 'manipulation',
                            }}
                            className="absolute z-[60] -translate-x-1/2 -translate-y-1/2 flex items-center gap-1.5"
                          >
                            <button
                              type="button"
                              onClick={handleConvertSelectedStrokesToPolygon}
                              className="flex items-center gap-1.5 px-3 py-1 rounded-lg ipados-liquid-glass bg-[#fdfbf7]/80 hover:bg-[#d6cbb8] backdrop-blur-2xl backdrop-saturate-200 text-[#2c251d] text-xs font-bold shadow-[0_8px_24px_-6px_rgba(0,0,0,0.14),inset_0_1px_1px_rgba(255,255,255,0.95)] border border-white/85 ring-1 ring-black/5 transition cursor-pointer whitespace-nowrap"
                              title="Ένωση των επιλεγμένων διακριτών ευθειών στο πιο κοντινό κλειστό Πολύγωνο"
                            >
                              <span>Πολύγωνο</span>
                            </button>
                          </div>
                        );
                      })()}

                    {/* Mini-Blender 2.5D/3D Controls: Draggable Depth/Perspective Handle + Bottom 3D Studio Bar (ONLY when an active 3D shape is selected!) */}
                    {isCurrentActive &&
                      activeTool === 'lasso' &&
                      selectedStrokeIds.length === 1 &&
                      (() => {
                        const selStroke = activePage.strokes.find(
                          (s) => s.id === selectedStrokeIds[0]
                        );
                        if (!selStroke) return null;
                        const is3D = is3DStudioShape(selStroke);
                        if (!is3D) return null;

                        const selBox = getSelectionCombinedBox(selectedStrokeIds, []);
                        if (!selBox) return null;

                        const handleInfo = get3DExtrudeHandleAnchorAndPos(selStroke);
                        const activeStyle: ShadingStyle3D = selStroke.shadingStyle3D || 'studio';
                        const activeLight = ((selStroke.lightAngle3D ?? 45) % 360 + 360) % 360;
                        const lightArrow =
                          activeLight === 135
                            ? '↖'
                            : activeLight === 225
                              ? '↙'
                              : activeLight === 315
                                ? '↘'
                                : '↗';

                        const patch3D = (
                          patch: Partial<StrokeObject>,
                          recordUndo = true
                        ) => {
                          updateActivePage(
                            (pg) => ({
                              ...pg,
                              strokes: pg.strokes.map((st) =>
                                st.id === selStroke.id ? { ...st, ...patch } : st
                              ),
                            }),
                            recordUndo
                          );
                        };

                        const pillX = Math.max(130, Math.min(pW - 130, selBox.cx));
                        const pillY = Math.min(pH - 28, selBox.maxY + 34);

                        return (
                          <>
                            {/* 1. Single Draggable 3D Depth & Perspective Handle (Blender Extrude feel!) */}
                            {handleInfo && (
                              <>
                                <svg
                                  width={pW}
                                  height={pH}
                                  className="absolute inset-0 pointer-events-none z-[58]"
                                >
                                  <line
                                    x1={handleInfo.anchor.x}
                                    y1={handleInfo.anchor.y}
                                    x2={handleInfo.handle.x}
                                    y2={handleInfo.handle.y}
                                    stroke="#234978"
                                    strokeWidth={1.6}
                                    strokeDasharray="4 3"
                                  />
                                  <circle
                                    cx={handleInfo.anchor.x}
                                    cy={handleInfo.anchor.y}
                                    r={3.5}
                                    fill="#234978"
                                  />
                                </svg>
                                <div
                                  data-ui-panel="true"
                                  title="Σύρε για αλλαγή 3D Βάθους & Γωνίας Προοπτικής"
                                  style={{
                                    left: handleInfo.handle.x,
                                    top: handleInfo.handle.y,
                                    touchAction: 'none',
                                  }}
                                  onPointerDown={(ev) => {
                                    ev.stopPropagation();
                                    ev.preventDefault();
                                    const startClientX = ev.clientX;
                                    const startClientY = ev.clientY;
                                    const origDx = handleInfo.dx;
                                    const origDy = handleInfo.dy;
                                    const scale = Math.max(0.2, zoom || 1);
                                    let recordedDragUndo = false;
                                    const onMove = (me: PointerEvent) => {
                                      let nextDx = Math.round(
                                        Math.max(
                                          -180,
                                          Math.min(180, origDx + (me.clientX - startClientX) / scale)
                                        )
                                      );
                                      let nextDy = Math.round(
                                        Math.max(
                                          -180,
                                          Math.min(180, origDy + (me.clientY - startClientY) / scale)
                                        )
                                      );
                                      // Magnetic vertical/horizontal snap (0°/90°) for effortless upright cylinders & prisms!
                                      if (Math.abs(nextDx) <= 10 && Math.abs(nextDy) >= 12) nextDx = 0;
                                      if (Math.abs(nextDy) <= 10 && Math.abs(nextDx) >= 12) nextDy = 0;
                                      if (!recordedDragUndo && nextDx === origDx && nextDy === origDy) {
                                        return;
                                      }
                                      patch3D(
                                        {
                                          extrudeDx: nextDx,
                                          extrudeDy: nextDy,
                                        },
                                        !recordedDragUndo
                                      );
                                      recordedDragUndo = true;
                                    };
                                    const onUp = () => {
                                      window.removeEventListener('pointermove', onMove);
                                      window.removeEventListener('pointerup', onUp);
                                      window.removeEventListener('pointercancel', onUp);
                                    };
                                    window.addEventListener('pointermove', onMove);
                                    window.addEventListener('pointerup', onUp);
                                    window.addEventListener('pointercancel', onUp);
                                  }}
                                  className="absolute z-[62] -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#234978] hover:bg-[#1b3a61] text-white shadow-lg border-2 border-white flex items-center justify-center cursor-grab active:cursor-grabbing hover:scale-110 transition-transform select-none text-[10px] font-black"
                                >
                                  3D
                                </div>
                              </>
                            )}

                            {/* 2. Minimal Floating 3D Studio Bar (Warm Beige Liquid-Glass with crisp tighter corners!) */}
                            <div
                              data-ui-panel="true"
                              onPointerDown={(ev) => ev.stopPropagation()}
                              onMouseDown={(ev) => ev.stopPropagation()}
                              style={{
                                left: pillX,
                                top: pillY,
                                touchAction: 'manipulation',
                              }}
                              className="absolute z-[60] -translate-x-1/2 -translate-y-1/2 flex items-center gap-1 px-1.5 py-1 rounded-lg ipados-liquid-glass bg-[#fdfbf7]/80 backdrop-blur-2xl backdrop-saturate-200 text-[#2c251d] text-[11px] font-semibold shadow-[0_12px_32px_-6px_rgba(0,0,0,0.14),inset_0_1px_1px_rgba(255,255,255,0.95)] border border-white/85 ring-1 ring-black/5 whitespace-nowrap"
                            >
                              {(
                                [
                                  { id: 'studio', label: 'Studio' },
                                  { id: 'flat', label: 'Flat' },
                                  { id: 'wireframe', label: 'Wire' },
                                ] as { id: ShadingStyle3D; label: string }[]
                              ).map((stOpt) => (
                                <button
                                  key={stOpt.id}
                                  type="button"
                                  onClick={() => patch3D({ shadingStyle3D: stOpt.id })}
                                  className={`px-2 py-0.5 rounded-[5px] cursor-pointer transition ${
                                    activeStyle === stOpt.id
                                      ? 'bg-[#d6cbb8] text-[#2c251d] font-bold border border-[#bfb097]/70 shadow-inner'
                                      : 'text-[#5c5346] hover:text-[#2c251d] hover:bg-[#ebe4d7]/75'
                                  }`}
                                  title={`Στυλ 3D: ${stOpt.label}`}
                                >
                                  {stOpt.label}
                                </button>
                              ))}
                              {(selStroke.shapeType === 'circle' ||
                                selStroke.shapeType === 'ellipse') && (
                                <>
                                  <span className="w-px h-3.5 bg-[#d6cbb8]/80 mx-0.5" />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const nextSphere = selStroke.extrudeShape3D !== 'sphere';
                                      patch3D({
                                        extrudeShape3D: nextSphere ? 'sphere' : 'extrude',
                                        ...(nextSphere
                                          ? {}
                                          : {
                                              extrudeDx: selStroke.extrudeDx ?? 0,
                                              extrudeDy: selStroke.extrudeDy ?? -68,
                                            }),
                                      });
                                    }}
                                    className={`px-2 py-0.5 rounded-[5px] cursor-pointer transition ${
                                      selStroke.extrudeShape3D === 'sphere'
                                        ? 'bg-[#d6cbb8] text-[#2c251d] font-bold border border-[#bfb097]/70 shadow-inner'
                                        : 'text-[#5c5346] hover:text-[#2c251d] hover:bg-[#ebe4d7]/75'
                                    }`}
                                    title="Εναλλαγή Κύλινδρος ↔ 3D Σφαίρα"
                                  >
                                    Σφαίρα
                                  </button>
                                </>
                              )}
                              <span className="w-px h-3.5 bg-[#d6cbb8]/80 mx-0.5" />
                              <button
                                type="button"
                                onClick={() => {
                                  const nextAng =
                                    activeLight === 45
                                      ? 135
                                      : activeLight === 135
                                        ? 225
                                        : activeLight === 225
                                          ? 315
                                          : 45;
                                  patch3D({ lightAngle3D: nextAng });
                                }}
                                className="px-2 py-0.5 rounded-[5px] bg-[#efe8db]/80 hover:bg-[#d6cbb8] text-[#5c4829] border border-[#d6cbb8]/70 cursor-pointer transition"
                                title="Αλλαγή Κατεύθυνσης Φωτός (45° / 135° / 225° / 315°)"
                              >
                                ☀️ {lightArrow}
                              </button>
                              {hasExtrude3D(selStroke) && (
                                <>
                                  <span className="w-px h-3.5 bg-[#d6cbb8]/80 mx-0.5" />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      patch3D({
                                        extrudeDx: undefined,
                                        extrudeDy: undefined,
                                        extrudeShape3D: undefined,
                                        shadingStyle3D: undefined,
                                        lightAngle3D: undefined,
                                      })
                                    }
                                    className="px-2 py-0.5 rounded-[5px] text-[#6b6052] hover:text-rose-700 hover:bg-[#ebe4d7]/75 cursor-pointer transition"
                                    title="Επιστροφή σε επίπεδο 2D σχήμα"
                                  >
                                    2D
                                  </button>
                                </>
                              )}
                            </div>
                          </>
                        );
                      })()}

                    {/* Double-Buffered 2x Retina 60/120fps Canvas for Math Diagram + Pencil Hand Animation — mounted ONLY during active animation (saves 20.13 MB VRAM!) */}
                    {isCurrentActive && isMathGraphAnimating && (
                      <canvas
                        ref={(el) => {
                          mathGraphAnimCanvasRef.current = el;
                        }}
                        width={pW * CANVAS_DPR}
                        height={pH * CANVAS_DPR}
                        style={{ width: pW, height: pH, zIndex: 45 }}
                        className="absolute inset-0 pointer-events-none"
                      />
                    )}

                    {/* 1-Second (1000ms) Filling Magnet Indicator when uniting 2 Freehand Endpoints into 1 Node! */}
                    {isCurrentActive && nodeMagnetState && (
                      <div
                        style={{
                          left: nodeMagnetState.targetX,
                          top: nodeMagnetState.targetY,
                        }}
                        className="absolute z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
                      >
                        {/* Floating Magnet Badge Filling from 0% to 100% in 1.0s */}
                        <div className="mb-9 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1b2a4a]/95 text-white text-[11px] font-bold shadow-lg border border-emerald-400/60 whitespace-nowrap">
                          <Magnet className="w-3.5 h-3.5 text-emerald-400 animate-bounce" />
                          <div className="w-16 h-2 rounded-full bg-slate-700 overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-sky-400 to-emerald-400"
                              style={{ width: `${Math.round(nodeMagnetState.progress)}%` }}
                            />
                          </div>
                          <span className="text-emerald-300 w-7 text-right">
                            {Math.round(nodeMagnetState.progress)}%
                          </span>
                        </div>

                        {/* Circular Progress Ring around the Target Endpoint Node */}
                        <svg className="absolute w-11 h-11 -rotate-90" viewBox="0 0 44 44">
                          <circle
                            cx="22"
                            cy="22"
                            r="18"
                            fill="rgba(16, 185, 129, 0.14)"
                            stroke="rgba(148, 163, 184, 0.35)"
                            strokeWidth="3.5"
                          />
                          <circle
                            cx="22"
                            cy="22"
                            r="18"
                            fill="none"
                            stroke="#10b981"
                            strokeWidth="3.8"
                            strokeLinecap="round"
                            strokeDasharray={2 * Math.PI * 18}
                            strokeDashoffset={
                              2 * Math.PI * 18 * (1 - Math.min(100, nodeMagnetState.progress) / 100)
                            }
                          />
                        </svg>
                      </div>
                    )}

                    {/* Floating Apple Pencil Squeeze Palette (opened via Apple Pencil Pro Hover Barrel Twist or 1-Finger Double-Tap on Empty Paper) */}
                    {isCurrentActive && squeezePalettePos && (
                      <div
                        data-ui-panel="true"
                        onPointerDown={(ev) => ev.stopPropagation()}
                        onMouseDown={(ev) => ev.stopPropagation()}
                        style={{
                          left: Math.max(150, Math.min(pW - 150, squeezePalettePos.x)),
                          top: Math.max(70, Math.min(pH - 70, squeezePalettePos.y)),
                          touchAction: 'manipulation',
                        }}
                        className="absolute z-50 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-2 px-3 py-2.5 rounded-2xl bg-[#1b2a4a]/95 backdrop-blur-md text-white shadow-2xl border border-sky-400/50 select-none"
                      >
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTool('pen');
                              setSqueezePalettePos(null);
                            }}
                            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                              activeTool === 'pen'
                                ? 'bg-sky-500 text-white shadow'
                                : 'bg-slate-800/80 text-slate-200 hover:bg-slate-700'
                            }`}
                            title="Πένα"
                          >
                            <Pen className="w-3.5 h-3.5" />
                            <span>Πένα</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTool('eraser');
                              setSqueezePalettePos(null);
                            }}
                            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                              activeTool === 'eraser'
                                ? 'bg-rose-500 text-white shadow'
                                : 'bg-slate-800/80 text-slate-200 hover:bg-slate-700'
                            }`}
                            title="Σβήστρα"
                          >
                            <Eraser className="w-3.5 h-3.5" />
                            <span>Σβήστρα</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTool('highlighter');
                              setSqueezePalettePos(null);
                            }}
                            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                              activeTool === 'highlighter'
                                ? 'bg-amber-500 text-slate-950 shadow'
                                : 'bg-slate-800/80 text-slate-200 hover:bg-slate-700'
                            }`}
                            title="Μαρκαδόρος"
                          >
                            <Highlighter className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTool('lasso');
                              setSqueezePalettePos(null);
                            }}
                            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                              activeTool === 'lasso'
                                ? 'bg-indigo-500 text-white shadow'
                                : 'bg-slate-800/80 text-slate-200 hover:bg-slate-700'
                            }`}
                            title="Λάσο Επιλογής"
                          >
                            <Lasso className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTool('laser');
                              setSqueezePalettePos(null);
                            }}
                            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                              activeTool === 'laser'
                                ? 'bg-red-600 text-white shadow'
                                : 'bg-slate-800/80 text-slate-200 hover:bg-slate-700'
                            }`}
                            title="Laser"
                          >
                            <Radio className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              handleUndo();
                              setSqueezePalettePos(null);
                            }}
                            className="flex items-center justify-center p-1.5 rounded-xl bg-slate-800/80 text-slate-200 hover:bg-slate-700 transition cursor-pointer"
                            title="Αναίρεση (Undo)"
                          >
                            <Undo2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setSqueezePalettePos(null)}
                            className="flex items-center justify-center p-1 rounded-lg text-slate-400 hover:text-white transition cursor-pointer"
                            title="Κλείσιμο"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="flex items-center gap-2 pt-1 border-t border-slate-700/80 w-full justify-center">
                          {(activeTool === 'highlighter' ? HIGHLIGHTER_COLOR_SLOTS : colorSlots).slice(0, 6).map((c: any) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => {
                                applyColorToSelection(c);
                                if (activeTool === 'eraser') setActiveTool('pen');
                                setSqueezePalettePos(null);
                              }}
                              style={{ backgroundColor: c }}
                              className={`w-5 h-5 rounded-full border-2 transition transform hover:scale-110 cursor-pointer ${
                                strokeColor === c ? 'border-white scale-110 shadow' : 'border-slate-500/60'
                              }`}
                              title={`Χρώμα ${c}`}
                            />
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Movable, Rotatable & Resizable Minimalist A4 Ruler (Memoized standalone component) */}
                    <RulerOverlay
                      pageObj={pageObj}
                      pageIdx={pageIdx}
                      activePageIndex={activePageIndex}
                      pageRuler={rulersByPageId[pageObj.id] || pageObj.ruler || DEFAULT_PAGE_RULER_STATE}
                      pW={pW}
                      pH={pH}
                      zoomRef={zoomRef}
                      setRulerState={setRulerState}
                      getEffectiveRulerGeometry={getEffectiveRulerGeometry}
                      computeRulerPointerReadout={computeRulerPointerReadout}
                      onActivatePage={(idx) => {
                        activeDrawingPageIndexRef.current = idx;
                        setActivePageIndex(idx);
                      }}
                    />
                  </div>
                );
              })}

              {/* GOODNOTES-STYLE MAGNETIC PULL-TO-ADD-PAGE PEEK BELOW LAST PAGE */}
              {!isLivePdfMode && pullAddPageState?.side === 'bottom' && (() => {
                const pct = Math.max(0, Math.min(100, pullAddPageState.progress || 0));
                const isArmed = Boolean(pullAddPageState.armed);
                const ringR = 15;
                const ringC = 2 * Math.PI * ringR;
                const ringOffset = ringC * (1 - pct / 100);
                return (
                  <div
                    style={{ width: pageWidth, height: 112, bottom: -124 }}
                    className="absolute left-0 flex flex-col items-center justify-start pt-3 pointer-events-none z-30"
                  >
                    <div
                      className={`ipados-liquid-glass flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-[#fdfbf7]/92 backdrop-blur-2xl border shadow-xl transition-colors duration-150 ${
                        isArmed
                          ? 'border-[#234978]/50 ring-2 ring-[#234978]/15'
                          : 'border-[#dfd8cb]'
                      }`}
                    >
                      <div className="relative w-9 h-9 flex items-center justify-center shrink-0">
                        <svg className="w-9 h-9 -rotate-90" viewBox="0 0 36 36">
                          <circle
                            cx="18"
                            cy="18"
                            r={ringR}
                            fill="none"
                            stroke="#e5dfd3"
                            strokeWidth="3"
                          />
                          <circle
                            cx="18"
                            cy="18"
                            r={ringR}
                            fill="none"
                            stroke={pct >= 92 ? '#059669' : '#234978'}
                            strokeWidth="3"
                            strokeLinecap="round"
                            strokeDasharray={ringC}
                            strokeDashoffset={ringOffset}
                          />
                        </svg>
                        <Magnet
                          className={`w-4 h-4 absolute transition-transform duration-150 ${
                            isArmed ? 'text-[#234978] scale-110' : 'text-[#5c5346]'
                          }`}
                        />
                      </div>
                      <div className="flex flex-col min-w-[185px]">
                        <span className="text-[12px] font-bold text-[#1b2a4a] leading-tight">
                          {isArmed
                            ? `Νέα Σελίδα · ${pct}%`
                            : 'Τράβηξε & κράτα για Νέα Σελίδα'}
                        </span>
                        <div className="w-full h-1.5 bg-[#e8e2d6] rounded-full mt-1.5 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              pct >= 92
                                ? 'bg-emerald-500'
                                : 'bg-gradient-to-r from-[#234978] to-[#3b6ea5]'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Goodnotes Fast Right-Edge Page Scrubber for Multi-Page PDFs (5+ pages) */}
            {!isCleanProjectorMode && activeNotebook.pages.length > 4 && (
              <div
                data-ui-panel="true"
                onPointerEnter={triggerPageControlsVisibility}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  triggerPageControlsVisibility();
                  const track = e.currentTarget;
                  const scrubToClientY = (clientY: number) => {
                    const rect = track.getBoundingClientRect();
                    const ratio = Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height)));
                    const targetIdx = Math.round(ratio * (activeNotebook.pages.length - 1));
                    scrollToPageIndex(targetIdx);
                  };
                  scrubToClientY(e.clientY);
                  const onMove = (ev: PointerEvent) => {
                    scrubToClientY(ev.clientY);
                  };
                  const onUp = () => {
                    window.removeEventListener('pointermove', onMove);
                    window.removeEventListener('pointerup', onUp);
                    window.removeEventListener('pointercancel', onUp);
                  };
                  window.addEventListener('pointermove', onMove);
                  window.addEventListener('pointerup', onUp);
                  window.addEventListener('pointercancel', onUp);
                }}
                style={{ touchAction: 'none' }}
                className={`fixed right-1.5 top-28 bottom-10 w-5 z-30 flex flex-col items-center select-none cursor-ns-resize transition-opacity duration-500 ${
                  pageControlsVisible ? 'opacity-95' : 'opacity-25 hover:opacity-95'
                }`}
                title="Σύρε πάνω-κάτω για αστραπιαία μετάβαση σε οποιαδήποτε σελίδα (1 έως 170+)"
              >
                <div className="relative w-1.5 flex-1 rounded-full bg-slate-400/35 backdrop-blur-xs">
                  <div
                    style={{
                      top: `${
                        activeNotebook.pages.length > 1
                          ? (activePageIndex / (activeNotebook.pages.length - 1)) * 100
                          : 0
                      }%`,
                    }}
                    className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded-full bg-[#1b2a4a]/90 text-white text-[10px] font-bold shadow-md whitespace-nowrap border border-white/25"
                  >
                    {activePageIndex + 1}/{activeNotebook.pages.length}
                  </div>
                </div>
              </div>
            )}
    </>
  );
};

export default EditorPagesWorkspace;
