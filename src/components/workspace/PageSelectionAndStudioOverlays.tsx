import React from "react";
import { BezierPoint, StrokeObject, TextFontStyle, getEffectivePaperColor, getPageLogicalHeight, getPageLogicalWidth } from "../../types/note";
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
import { saveNotebooksToLocalAndIdb } from "../../services/storage";
import { validateAndCorrectChemicalEquation } from "../../utils/periodicTableData";
import { LivePdfPageBadgeOverlay } from "../../features/livePdf/LivePdfPageBadgeOverlay";
import { buildLivePdfShareUrl, isNotebookPublishedAsLivePdf } from "../../features/livePdf/livePdfCloudService";
import { useSpreadPageDragReorder } from "../../canvas-tools/gestures/useSpreadPageDragReorder";
import type { Notebook, NotePage } from "../../types/note";


import type { EditorPagesWorkspaceCtx } from "./EditorPagesWorkspace";

export interface PageSelectionAndStudioOverlaysProps {
  ctx: EditorPagesWorkspaceCtx;
  pageObj: NotePage;
  pageIdx: number;
  isCurrentActive: boolean;
  pW: number;
  pH: number;
}

export const PageSelectionAndStudioOverlays: React.FC<PageSelectionAndStudioOverlaysProps> = ({
  ctx,
  pageObj,
  pageIdx,
  isCurrentActive,
  pW,
  pH,
}) => {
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

  return (
    <>
                    {/* Inline Direct Text & Color Editor for Chemical Reactions (opened via double-click when Sim is closed) */}
                    {isCurrentActive &&
                      !isLivePdfMode &&
                      !isCleanProjectorMode &&
                      editingReactionSimId &&
                      (() => {
                        const targetRxSim = (activePage.atomSims || []).find(
                          (a) => a.id === editingReactionSimId && a.showReactionEquation
                        );
                        if (!targetRxSim) return null;
                        return (
                          <InlineReactionTextEditor
                            key={targetRxSim.id}
                            atomSim={targetRxSim}
                            applyColorToEditingReactionRef={applyColorToEditingReactionRef}
                            onWakeSimCanvas={wakeSimCanvas}
                            onCommit={(updater) => {
                              if (suppressNextUndoRecordRef) {
                                suppressNextUndoRecordRef.current = false;
                              }
                              updateActivePage(
                                (page) => ({
                                  ...page,
                                  atomSims: (page.atomSims || []).map((a) =>
                                    a.id === targetRxSim.id ? updater(a) : a
                                  ),
                                }),
                                true
                              );
                            }}
                            onClose={() => {
                              if (editingReactionSimIdRef) editingReactionSimIdRef.current = null;
                              setEditingReactionSimId?.(null);
                            }}
                          />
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
                      selectedStrokeIds.length >= 1 &&
                      (() => {
                        const selIdSet = new Set(selectedStrokeIds);
                        const sel3DStrokes = activePage.strokes.filter(
                          (s) => selIdSet.has(s.id) && is3DStudioShape(s)
                        );
                        if (sel3DStrokes.length === 0) return null;
                        const selStroke = sel3DStrokes[0];
                        const target3DIdSet = new Set(sel3DStrokes.map((s) => s.id));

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
                                target3DIdSet.has(st.id) ? { ...st, ...patch } : st
                              ),
                            }),
                            recordUndo
                          );
                        };

                        const pillX = Math.max(150, Math.min(pW - 150, selBox.cx));
                        // Leave clean clearance below `Group (N)` & `Κέντραρε` pills when multi-selecting
                        const pillY = Math.min(
                          pH - 28,
                          selBox.maxY + (selectedStrokeIds.length > 1 ? 62 : 34)
                        );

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
                              {sel3DStrokes.every(
                                (s) => s.shapeType === 'circle' || s.shapeType === 'ellipse'
                              ) && (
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
                              {hasExtrude3D(selStroke) && (
                                <>
                                  <span className="w-px h-3.5 bg-[#d6cbb8]/80 mx-0.5" />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const nextRevolve = selStroke.extrudeShape3D !== 'revolve';
                                      patch3D({
                                        extrudeShape3D: nextRevolve ? 'revolve' : 'extrude',
                                        ...(nextRevolve
                                          ? {
                                              extrudeDx: 0,
                                              extrudeDy: -22,
                                            }
                                          : {
                                              extrudeDx: selStroke.extrudeDx || 28,
                                              extrudeDy: selStroke.extrudeDy ?? -22,
                                            }),
                                      });
                                    }}
                                    className={`px-2 py-0.5 rounded-[5px] cursor-pointer transition ${
                                      selStroke.extrudeShape3D === 'revolve'
                                        ? 'bg-[#d6cbb8] text-[#2c251d] font-bold border border-[#bfb097]/70 shadow-inner'
                                        : 'text-[#5c5346] hover:text-[#2c251d] hover:bg-[#ebe4d7]/75'
                                    }`}
                                    title="Εναλλαγή Εξώθηση ↔ Περιστροφή 360° (Σφαιρικό Δοχείο / Στερεό εκ Περιστροφής)"
                                  >
                                    Περιστροφή 360°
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

                    {/* Warm Beige Liquid Glass Curved Arc Apple Pencil Pro Squeeze Palette */}
                    {isCurrentActive && squeezePalettePos && (
                      <PencilProArcPalette
                        x={squeezePalettePos.x}
                        y={squeezePalettePos.y}
                        pageWidth={pW}
                        pageHeight={pH}
                        activeTool={activeTool}
                        setActiveTool={setActiveTool}
                        strokeColor={strokeColor}
                        applyColorToSelection={applyColorToSelection}
                        colorSlots={colorSlots}
                        highlighterColorSlots={HIGHLIGHTER_COLOR_SLOTS}
                        strokeWidth={strokeWidth}
                        setStrokeWidth={setStrokeWidth}
                        widthSlots={widthSlots}
                        onUndo={handleUndo}
                        onClose={() => setSqueezePalettePos(null)}
                      />
                    )}

    </>
  );
};
