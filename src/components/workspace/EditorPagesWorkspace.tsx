import React from "react";
import { BezierPoint, StrokeObject, TextFontStyle, getEffectivePaperColor, getPageLogicalHeight, getPageLogicalWidth } from "../../types/note";
import { getPaperTemplateCssStyle } from "../../canvas-tools/renderer/drawPaperBackground";
import { Eraser, GripVertical, Highlighter, Lasso, Magnet, Pen, Plus, Radio, RotateCcw, RotateCw, Trash2, Undo2, X } from "lucide-react";
import { HIGHLIGHTER_COLOR_SLOTS } from "../../canvas-tools";
import { PageHeatSimsThumbCanvas } from "../PageHeatSimsThumbCanvas";
import { syncVisiblePdfWindow, type PdfQualityMode } from "../../utils/lazyPdfAndDrive";
import { computeVisiblePdfIndexWindow } from "../../utils/pdfVisibleRangeController";
import { RulerOverlay } from "../canvas/RulerOverlay";
import { PencilProArcPalette } from "../canvas/PencilProArcPalette";
import { InlineReactionTextEditor } from "../canvas/InlineReactionTextEditor";
import { get3DExtrudeHandleAnchorAndPos, hasExtrude3D, is3DStudioShape } from "../../utils/extrude3DRenderer";
import type { ShadingStyle3D } from "../../utils/extrude3DRenderer";
import { computeFreehandKeyNodeIndices, convertPlainTextToMathLatex, splitAndCleanMathLatexLines } from "../../utils/geometryAndAlgorithms";
import { findAngleVertexAtPoint, isSameAngleEditor } from "../../utils/interactiveAngleTool";
import { getCachedKatex, loadKatex } from "../../utils/lazyKatex";
import { getMonotonicIsoTimestamp, saveNotebooksToLocalAndIdb } from "../../services/storage";
import { getActiveCanvasLocale } from "../../i18n/canvasLocale";
import {
  getWorksheetStudentPreviewMode,
  WORKSHEET_PREVIEW_EVENT,
} from "../../features/worksheets/components/PageWorksheetBlocksOverlay";
import { validateAndCorrectChemicalEquation } from "../../utils/periodicTableData";
import { LivePdfPageBadgeOverlay } from "../../features/livePdf/LivePdfPageBadgeOverlay";
import { buildLivePdfShareUrl, isNotebookPublishedAsLivePdf } from "../../features/livePdf/livePdfCloudService";
import { useSpreadPageDragReorder } from "../../canvas-tools/gestures/useSpreadPageDragReorder";
import {
  computeNodeMirrorPreview,
  cycleNodeMirrorAxis,
  getNodeMirrorAxis,
  subscribeNodeMirrorAxis,
  type NodeMirrorAxis,
} from "../../canvas-tools/nodes/nodeMirrorSymmetry";
import type { Notebook, NotePage } from "../../types/note";

import { PageTextBoxesOverlay } from "./PageTextBoxesOverlay";
import { PageAiAnimationsOverlay } from "./PageAiAnimationsOverlay";
import { PageSelectionAndStudioOverlays } from "./PageSelectionAndStudioOverlays";

const LazyPageWorksheetBlocksOverlay = React.lazy(
  () => import("../../features/worksheets/components/PageWorksheetBlocksOverlay")
);
const LazyPageEmbeddedSimsOverlay = React.lazy(
  () => import("../../simulations/ui/PageEmbeddedSimsOverlay").then((m) => ({ default: m.PageEmbeddedSimsOverlay }))
);
const LazyWorksheetFlowPageView = React.lazy(
  () => import("../../features/worksheets/flow/WorksheetFlowPageView")
);
const LazyWorkspaceWorksheetStudentNav = React.lazy(
  () => import("../../features/worksheets/components/WorksheetStudentNavOverlay")
);
const LazyCommunityAdminEditPill = React.lazy(
  () => import("../../features/community/CommunityAdminEditPill")
);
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
    applyPaperTransformDirect,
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
    getPageTopOffset,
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
    isAdminViewerMode,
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
    panRef,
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
    setStrokeWidth,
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
    strokeWidth,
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
    applyColorToEditingReactionRef,
    editingReactionSimId,
    editingReactionSimIdRef,
    setEditingReactionSimId,
    widthSlots,
    workspaceRef,
    zoom,
    zoomRef,
    CANVAS_DPR,
    LazyAiAnimatedImageOverlay,
    PAGE_GAP,
    pencilOnlyMode = false,
    reorderPageAtIndex,
  } = ctx;

  const [nodeMirrorAxis, setNodeMirrorAxisState] = React.useState<NodeMirrorAxis>(() =>
    getNodeMirrorAxis()
  );
  React.useEffect(() => {
    const sync = () => setNodeMirrorAxisState(getNodeMirrorAxis());
    sync();
    return subscribeNodeMirrorAxis(sync);
  }, []);

  const {
    spreadDrag,
    handlePageCardPointerDown,
    getSpreadDragCardStyle,
  } = useSpreadPageDragReorder({
    enabled: multiPageSpreadCols > 1,
    isLightweightDocMode: Boolean(isLightweightDocMode),
    pageCount: activeNotebook.pages.length,
    tool: activeTool,
    pencilOnlyMode: Boolean(pencilOnlyMode),
    zoomRef,
    workspaceRef,
    reorderPageAtIndex,
  });

  const renderSpreadInsertionBar = (pageIdx: number) => {
    if (!spreadDrag || spreadDrag.anchorIdx !== pageIdx || spreadDrag.toIdx === spreadDrag.fromIdx) {
      return null;
    }
    const invZoom = Math.min(2.8, Math.max(1, 1 / Math.max(0.3, zoom)));
    const barW = Math.round(6 * invZoom);
    const offsetPx = Math.round(-PAGE_GAP / 2 - barW / 2);
    const posStyle: React.CSSProperties =
      spreadDrag.side === 'before' ? { left: offsetPx } : { right: offsetPx };
    return (
      <div
        style={{
          ...posStyle,
          width: barW,
          boxShadow: '0 0 24px 4px rgba(37, 99, 235, 0.8)',
        }}
        className="absolute -top-3 -bottom-3 z-50 rounded-full bg-blue-600 pointer-events-none flex items-center justify-center animate-pulse"
      >
        <div
          style={{ transform: `scale(${invZoom})` }}
          className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-[11px] font-bold shadow-lg whitespace-nowrap border border-white/80"
        >
          → Θέση #{spreadDrag.toIdx + 1}
        </div>
      </div>
    );
  };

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

  const [flowStudentPreview, setFlowStudentPreview] = React.useState<boolean>(() =>
    getWorksheetStudentPreviewMode()
  );
  React.useEffect(() => {
    const onToggle = () => setFlowStudentPreview(getWorksheetStudentPreviewMode());
    window.addEventListener(WORKSHEET_PREVIEW_EVENT, onToggle);
    return () => window.removeEventListener(WORKSHEET_PREVIEW_EVENT, onToggle);
  }, []);

  if (activeNotebook.worksheetLayoutMode === 'flow-page') {
    const hasAnyWsBlocks = activeNotebook.pages.some(
      (p) => (p.worksheetBlocks?.length || 0) > 0
    );
    return (
      <>
        <React.Suspense fallback={null}>
          <LazyWorksheetFlowPageView
            notebook={activeNotebook}
            locale={getActiveCanvasLocale() === 'el' ? 'el' : 'en'}
            isStudentMode={Boolean(isLivePdfMode || flowStudentPreview)}
            zoom={zoom}
            onUpdateNotebook={(updater, recordUndo) => {
              if (ctx.suppressNextUndoRecordRef && recordUndo) {
                ctx.suppressNextUndoRecordRef.current = false;
              }
              ctx.setNotebooks?.((prev: Notebook[]) =>
                prev.map((nb) =>
                  nb.id === activeNotebook.id
                    ? { ...updater(nb), updatedAt: getMonotonicIsoTimestamp() }
                    : nb
                )
              );
            }}
            onShowToast={ctx.showToast}
          />
        </React.Suspense>
        {hasAnyWsBlocks && (
          <React.Suspense fallback={null}>
            <LazyWorkspaceWorksheetStudentNav
              pages={activeNotebook.pages}
              isLivePdfMode={Boolean(isLivePdfMode)}
            />
          </React.Suspense>
        )}
      </>
    );
  }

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
                  const isDropTarget =
                    spreadDrag !== null &&
                    spreadDrag.anchorIdx === pageIdx &&
                    spreadDrag.toIdx !== spreadDrag.fromIdx;
                  return (
                    <div
                      key={pageObj.id}
                      data-spread-page-idx={pageIdx}
                      style={{
                        width: pW,
                        height: pH,
                        contain: 'strict',
                        ...getPaperTemplateCssStyle(pageObj, Boolean(pageObj.backgroundDataUrl || pageObj.pdfPageNumber)),
                        ...getSpreadDragCardStyle(pageIdx),
                      }}
                      onPointerDown={(e) => {
                        handlePageCardPointerDown(pageIdx, e);
                        activeDrawingPageIndexRef.current = pageIdx;
                        setActivePageIndex(pageIdx);
                      }}
                      className={`relative border shrink-0 select-none ${
                        isDropTarget
                          ? 'border-blue-500 ring-2 ring-blue-500/35'
                          : 'border-slate-200/70'
                      }`}
                    />
                  );
                }

                if (!isCanvasMounted) {
                  const hasPreviewOverlay =
                    isPreviewImgMounted &&
                    ((pageObj.strokes?.length || 0) > 0 ||
                      (pageObj.images?.length || 0) > 0 ||
                      (pageObj.texts?.length || 0) > 0 ||
                      (pageObj.heatSims?.length || 0) > 0 ||
                      Boolean(pageObj.atomSims?.some((s) => s.showReactionEquation)));
                  const isDropTarget =
                    spreadDrag !== null &&
                    spreadDrag.anchorIdx === pageIdx &&
                    spreadDrag.toIdx !== spreadDrag.fromIdx;
                  return (
                    <div
                      key={pageObj.id}
                      data-spread-page-idx={pageIdx}
                      style={{
                        width: pW,
                        height: pH,
                        ...getPaperTemplateCssStyle(pageObj, Boolean(resolvedBgUrl || pageObj.backgroundDataUrl || pageObj.pdfPageNumber)),
                        ...getSpreadDragCardStyle(pageIdx),
                      }}
                      onPointerDown={(e) => {
                        handlePageCardPointerDown(pageIdx, e);
                        activeDrawingPageIndexRef.current = pageIdx;
                        setActivePageIndex(pageIdx);
                      }}
                      className={`relative shadow-md border shrink-0 select-none ${
                        isDropTarget
                          ? 'border-blue-500 ring-2 ring-blue-500/35'
                          : 'border-slate-200/80'
                      }`}
                    >
                      {renderSpreadInsertionBar(pageIdx)}
                      {!isCleanProjectorMode && isPreviewImgMounted && (
                        <div className="absolute -top-7 left-0 right-0 flex items-center justify-between px-1 select-none z-20 pointer-events-none">
                          {multiPageSpreadCols > 1 && !isLightweightDocMode && !isLivePdfMode && !isAdminViewerMode && reorderPageAtIndex && activeNotebook.pages.length > 1 ? (
                            <div
                              onPointerDown={(e) => handlePageCardPointerDown(pageIdx, e, true)}
                              style={{
                                transform: `scale(${Math.min(2.4, Math.max(1, 1 / Math.max(0.35, zoom)))})`,
                                transformOrigin: 'bottom left',
                              }}
                              className="pointer-events-auto inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#fdfbf7]/90 border border-[#dfd8cb] text-[11px] font-bold text-[#234978] shadow-xs cursor-grab active:cursor-grabbing hover:bg-[#efebe3]"
                              title="Σύρε (ή 3-finger drag) για αλλαγή σειράς σελίδας"
                            >
                              <GripVertical className="w-3 h-3 text-[#64748b]" />
                              <span>Σελ. {pageIdx + 1}</span>
                            </div>
                          ) : (
                            <span
                              className={`text-xs font-bold transition-opacity duration-500 text-slate-600 ${
                                pageControlsVisible ? 'opacity-100' : 'opacity-0'
                              }`}
                            >
                              Σελίδα {pageIdx + 1} από {activeNotebook.pages.length} — {pageObj.title}
                            </span>
                          )}
                          {!isLivePdfMode && !isAdminViewerMode && activeNotebook.pages.length > 1 && (
                            <div
                              onPointerEnter={triggerPageControlsVisibility}
                              onPointerDown={(e) => {
                                e.stopPropagation();
                                triggerPageControlsVisibility();
                              }}
                              style={
                                multiPageSpreadCols > 1
                                  ? {
                                      transform: `scale(${Math.min(2.2, Math.max(1, 1 / Math.max(0.35, zoom)))})`,
                                      transformOrigin: 'bottom right',
                                    }
                                  : undefined
                              }
                              className={`pointer-events-auto flex items-center gap-1.5 transition-opacity duration-500 ${
                                pageControlsVisible ? 'opacity-100' : 'opacity-0 hover:opacity-100'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  deletePageAtIndex(pageIdx);
                                }}
                                className="px-2 py-0.5 rounded-lg bg-white/90 hover:bg-rose-100 border border-slate-300 hover:border-rose-300 text-[10px] font-semibold text-slate-700 hover:text-rose-600 shadow-2xs transition-colors cursor-pointer"
                                title="Διαγραφή αυτής της σελίδας"
                              >
                                Διαγραφή
                              </button>
                            </div>
                          )}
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
                          {renderSvgPageTextsPreview(pageObj.texts, pW, pH, pageObj.atomSims)}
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

                const isDropTarget =
                  spreadDrag !== null &&
                  spreadDrag.anchorIdx === pageIdx &&
                  spreadDrag.toIdx !== spreadDrag.fromIdx;

                return (
                  <div
                    key={pageObj.id}
                    data-spread-page-idx={pageIdx}
                    onPointerDown={(e) => handlePageCardPointerDown(pageIdx, e)}
                    style={{
                      width: pW,
                      height: pH,
                      backgroundColor: resolvedBgUrl ? '#ffffff' : getEffectivePaperColor(pageObj),
                      ...getSpreadDragCardStyle(pageIdx),
                    }}
                    className={`relative shadow-md border transition-shadow shrink-0 ${
                      isDropTarget
                        ? 'border-blue-500 ring-2 ring-blue-500/35'
                        : multiPageSpreadCols > 1 && isCurrentActive
                        ? 'border-[#234978] ring-4 ring-[#234978]/60'
                        : 'border-slate-200/80'
                    }`}
                  >
                    {renderSpreadInsertionBar(pageIdx)}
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
                    {!isCleanProjectorMode && !isLivePdfMode && !isAdminViewerMode && (
                      <div className="absolute -top-7 left-0 right-0 flex items-center justify-between px-1 select-none z-20">
                        {multiPageSpreadCols > 1 && !isLightweightDocMode && reorderPageAtIndex && activeNotebook.pages.length > 1 ? (
                          <div
                            onPointerDown={(e) => handlePageCardPointerDown(pageIdx, e, true)}
                            style={{
                              transform: `scale(${Math.min(2.4, Math.max(1, 1 / Math.max(0.35, zoom)))})`,
                              transformOrigin: 'bottom left',
                            }}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#fdfbf7]/90 border border-[#dfd8cb] text-[11px] font-bold text-[#234978] shadow-xs cursor-grab active:cursor-grabbing hover:bg-[#efebe3]"
                            title="Σύρε (ή 3-finger drag) για αλλαγή σειράς σελίδας"
                          >
                            <GripVertical className="w-3 h-3 text-[#64748b]" />
                            <span>Σελ. {pageIdx + 1}</span>
                          </div>
                        ) : (
                          <span
                            className={`text-xs font-bold transition-opacity duration-500 ${
                              isCurrentActive ? 'text-[#234978]' : 'text-slate-600'
                            } ${pageControlsVisible ? 'opacity-100' : 'opacity-0'}`}
                          >
                            Σελίδα {pageIdx + 1} από {activeNotebook.pages.length} — {pageObj.title}
                          </span>
                        )}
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
                        {isLightweightDocMode && !isLivePdfMode && activeNotebook.pages.length > 1 && (
                          <div
                            onPointerEnter={triggerPageControlsVisibility}
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              triggerPageControlsVisibility();
                            }}
                            style={
                              multiPageSpreadCols > 1
                                ? {
                                    transform: `scale(${Math.min(2.2, Math.max(1, 1 / Math.max(0.35, zoom)))})`,
                                    transformOrigin: 'bottom right',
                                  }
                                : undefined
                            }
                            className={`flex items-center gap-1.5 transition-opacity duration-500 ${
                              pageControlsVisible ? 'opacity-100' : 'opacity-0 hover:opacity-100'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                deletePageAtIndex(pageIdx);
                              }}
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
                    {!isCleanProjectorMode && !isLightweightDocMode && !isLivePdfMode && !isAdminViewerMode && pageIdx === activeNotebook.pages.length - 1 && (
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
                          isWorksheet={activeNotebook.pages.some((p) => (p.worksheetBlocks?.length || 0) > 0)}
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
                        activeTool === 'laser' ? 'z-[22]' : ''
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

                    <PageTextBoxesOverlay ctx={ctx} pageObj={pageObj} pageIdx={pageIdx} isCurrentActive={isCurrentActive} pW={pW} pH={pH} />
                    <PageAiAnimationsOverlay ctx={ctx} pageObj={pageObj} pageIdx={pageIdx} isCurrentActive={isCurrentActive} pW={pW} pH={pH} />
                    {pageObj.worksheetBlocks && pageObj.worksheetBlocks.length > 0 && (
                      <React.Suspense fallback={null}>
                        <LazyPageWorksheetBlocksOverlay ctx={ctx} pageObj={pageObj} pageIdx={pageIdx} isCurrentActive={isCurrentActive} pW={pW} pH={pH} />
                      </React.Suspense>
                    )}

                    {/* Standalone Library Simulations Embedded Directly Inside Page (interactive by default; red Laser passes over at z-[22]) */}
                    {pageObj.simEmbeds && pageObj.simEmbeds.length > 0 && (
                      <React.Suspense fallback={null}>
                        <LazyPageEmbeddedSimsOverlay
                          pageObj={pageObj}
                          pageIdx={pageIdx}
                          pW={pW}
                          pH={pH}
                          zoom={zoom}
                          activeTool={activeTool}
                          isReadOnly={isLivePdfMode}
                          onUpdatePage={ctx.updatePageByIdWithUndo}
                          onOpenSimTab={ctx.openSimLibraryTab}
                        />
                      </React.Suspense>
                    )}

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

                    {/* Live Mirror Symmetry Guide (dashed axis + opposite paired node highlight) */}
                    {isCurrentActive &&
                      !isLivePdfMode &&
                      !isCleanProjectorMode &&
                      isDirectNodeTool &&
                      activeNodeStrokeId &&
                      nodeMirrorAxis !== 'off' &&
                      (() => {
                        const targetStroke = activePage.strokes.find(
                          (s) => s.id === activeNodeStrokeId
                        );
                        if (!targetStroke || !targetStroke.isShape) return null;
                        const activeIdx =
                          draggingNodeIdx?.index ??
                          (focusedNodeUi?.strokeId === activeNodeStrokeId
                            ? focusedNodeUi.nodeIdx
                            : 0);
                        const preview = computeNodeMirrorPreview(
                          targetStroke,
                          activeIdx,
                          nodeMirrorAxis
                        );
                        if (!preview) return null;
                        const accent =
                          preview.axis === 'horizontal' ? '#0d9488' : '#234978';
                        const invZ = 1 / Math.max(0.85, zoom);
                        return (
                          <svg
                            width={pW}
                            height={pH}
                            viewBox={`0 0 ${pW} ${pH}`}
                            className="absolute inset-0 pointer-events-none z-25 overflow-visible"
                          >
                            <line
                              x1={preview.x1}
                              y1={preview.y1}
                              x2={preview.x2}
                              y2={preview.y2}
                              stroke={accent}
                              strokeWidth={1.6 * invZ}
                              strokeDasharray={`${5 * invZ} ${4 * invZ}`}
                              strokeOpacity="0.65"
                            />
                            {preview.partnerPt && (
                              <circle
                                cx={preview.partnerPt.x}
                                cy={preview.partnerPt.y}
                                r={9.5 * invZ}
                                fill={accent}
                                fillOpacity="0.14"
                                stroke={accent}
                                strokeWidth={2 * invZ}
                                strokeDasharray={`${3 * invZ} ${2.5 * invZ}`}
                              />
                            )}
                          </svg>
                        );
                      })()}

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
                        const allowMirror = Boolean(
                          targetStroke.isShape && targetStroke.points.length >= 3
                        );
                        const canDel = canDeleteStrokeNode(targetStroke, focusedNodeUi.nodeIdx);
                        if (!allowBezier && !canDel && !allowMirror) return null;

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
                        const pillHalfW = isBezActive ? (allowMirror ? 72 : 56) : (allowMirror ? 56 : 40);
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
                            {allowMirror && (
                              <button
                                type="button"
                                onClick={(ev) => {
                                  ev.stopPropagation();
                                  const next = cycleNodeMirrorAxis();
                                  showToast(
                                    next === 'horizontal'
                                      ? '🪞 Καθρέφτης Κόμβων: Πάνω ↔ Κάτω (οριζόντιος άξονας)'
                                      : next === 'vertical'
                                      ? '🪞 Καθρέφτης Κόμβων: Αριστερά ↔ Δεξιά (κάθετος άξονας)'
                                      : '🪞 Καθρέφτης Κόμβων: ΑΝΕΝΕΡΓΟ'
                                  );
                                }}
                                className={`w-7 h-7 rounded-full flex items-center justify-center border-2 border-white shadow-xs transition hover:scale-110 active:scale-95 cursor-pointer ${
                                  nodeMirrorAxis === 'horizontal'
                                    ? 'bg-[#0d9488] ring-2 ring-[#0d9488]/35 text-white'
                                    : nodeMirrorAxis === 'vertical'
                                    ? 'bg-[#234978] ring-2 ring-[#234978]/35 text-white'
                                    : 'bg-slate-200 hover:bg-slate-300 text-slate-700'
                                }`}
                                title={
                                  nodeMirrorAxis === 'horizontal'
                                    ? 'Καθρέφτης Κόμβων: Πάνω ↔ Κάτω (πάτα για Αριστερά ↔ Δεξιά)'
                                    : nodeMirrorAxis === 'vertical'
                                    ? 'Καθρέφτης Κόμβων: Αριστερά ↔ Δεξιά (πάτα για απενεργοποίηση)'
                                    : 'Καθρέφτης Κόμβων (Mirror): ΑΝΕΝΕΡΓΟ — πάτα για συμμετρική αλλαγή απέναντι κόμβου'
                                }
                              >
                                {nodeMirrorAxis === 'vertical' ? (
                                  <svg
                                    width="14"
                                    height="14"
                                    viewBox="0 0 16 16"
                                    fill="none"
                                    className="pointer-events-none"
                                  >
                                    <line
                                      x1="8"
                                      y1="1.8"
                                      x2="8"
                                      y2="14.2"
                                      stroke="currentColor"
                                      strokeWidth="1.6"
                                      strokeDasharray="2.2 1.8"
                                      strokeLinecap="round"
                                    />
                                    <path
                                      d="M5.8 4.2L2.2 8l3.6 3.8V4.2Z"
                                      fill="currentColor"
                                    />
                                    <path
                                      d="M10.2 4.2L13.8 8l-3.6 3.8V4.2Z"
                                      stroke="currentColor"
                                      strokeWidth="1.4"
                                      strokeLinejoin="round"
                                    />
                                  </svg>
                                ) : (
                                  <svg
                                    width="14"
                                    height="14"
                                    viewBox="0 0 16 16"
                                    fill="none"
                                    className="pointer-events-none"
                                  >
                                    <line
                                      x1="1.8"
                                      y1="8"
                                      x2="14.2"
                                      y2="8"
                                      stroke="currentColor"
                                      strokeWidth="1.6"
                                      strokeDasharray="2.2 1.8"
                                      strokeLinecap="round"
                                    />
                                    <path
                                      d="M4.2 5.8L8 2.2l3.8 3.6H4.2Z"
                                      fill="currentColor"
                                    />
                                    <path
                                      d="M4.2 10.2L8 13.8l3.8-3.6H4.2Z"
                                      stroke="currentColor"
                                      strokeWidth="1.4"
                                      strokeLinejoin="round"
                                    />
                                  </svg>
                                )}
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

                    <PageSelectionAndStudioOverlays ctx={ctx} pageObj={pageObj} pageIdx={pageIdx} isCurrentActive={isCurrentActive} pW={pW} pH={pH} />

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

            </div>

            {/* GOODNOTES-STYLE MAGNETIC PULL-TO-ADD-PAGE PILL (Viewport-anchored, always visible at any zoom!) */}
            {!isLivePdfMode && pullAddPageState?.side === 'bottom' && (() => {
              const pct = Math.max(0, Math.min(100, pullAddPageState.progress || 0));
              const isArmed = Boolean(pullAddPageState.armed);
              const ringR = 15;
              const ringC = 2 * Math.PI * ringR;
              const ringOffset = ringC * (1 - pct / 100);
              return (
                <div className="absolute bottom-5 left-1/2 -translate-x-1/2 flex flex-col items-center pointer-events-none z-40">
                  <div
                    className={`ipados-liquid-glass flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-[#fdfbf7]/85 backdrop-blur-2xl backdrop-saturate-180 border shadow-[0_12px_32px_-6px_rgba(27,42,74,0.22),inset_0_1px_0_rgba(255,255,255,0.92)] transition-colors duration-150 ${
                      isArmed
                        ? 'border-[#234978]/50 ring-2 ring-[#234978]/15'
                        : 'border-white/85'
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

            {/* Sticky viewport-level Student Navigation for Digital Worksheets (persists across all pages while scrolling) */}
            {activeNotebook.pages.some((p) => (p.worksheetBlocks?.length || 0) > 0) && (
              <React.Suspense fallback={null}>
                <LazyWorkspaceWorksheetStudentNav
                  pages={activeNotebook.pages}
                  isLivePdfMode={Boolean(isLivePdfMode)}
                  onJumpToPage={scrollToPageIndex}
                  smoothScrollDeps={{
                    applyPaperTransformDirect,
                    cancelScrollMomentum,
                    panRef,
                    zoomRef,
                    getPageTopOffset,
                    setActivePageIndex,
                    activeDrawingPageIndexRef,
                  }}
                />
              </React.Suspense>
            )}

            {/* Admin Live Edit Sync Pill for Public Community Items */}
            {activeNotebook.id.startsWith('community-admin-edit::') && (
              <React.Suspense fallback={null}>
                <LazyCommunityAdminEditPill activeNotebook={activeNotebook} />
              </React.Suspense>
            )}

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
