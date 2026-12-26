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

export interface PageTextBoxesOverlayProps {
  ctx: EditorPagesWorkspaceCtx;
  pageObj: NotePage;
  pageIdx: number;
  isCurrentActive: boolean;
  pW: number;
  pH: number;
}

export const PageTextBoxesOverlay: React.FC<PageTextBoxesOverlayProps> = ({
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
                                : (isActivelyResizingSide ||
                                      (txt.textAlign === 'center' && txt.id.startsWith('txt-tbl-'))) &&
                                    txt.boxWidth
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
                                          'niki',
                                          'akrivi',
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
                                      title="Εναλλαγή γραμματοσειράς (Καλλιγραφική / Πένα / Νίκη / Ακριβή / Fun / Pop / Diary / Μαρκαδόρος / Χειρόγραφο / Ρέουσα / Τυπωμένο)"
                                    >
                                      {displayedFontFamily === 'calligraphic' ||
                                      displayedFontFamily === 'calligraphic-bold'
                                        ? 'Καλλιγρ.'
                                        : displayedFontFamily === 'marker'
                                        ? 'Πένα'
                                        : displayedFontFamily === 'niki'
                                        ? 'Νίκη'
                                        : displayedFontFamily === 'akrivi'
                                        ? 'Ακριβή'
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
                                        inlineSize:
                                          txt.textAlign === 'center' &&
                                          txt.boxWidth &&
                                          txt.id.startsWith('txt-tbl-')
                                            ? '100%'
                                            : undefined,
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
                                                      lineHeight: 'inherit',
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
                                  ? txt.bold
                                    ? '[&_.katex]:![font-family:inherit] [&_.katex_*]:![font-family:inherit] [&_.katex_*]:!font-bold'
                                    : '[&_.katex]:![font-family:inherit] [&_.katex_*]:![font-family:inherit] [&_.katex_*]:!font-normal'
                                  : txt.bold
                                  ? '[&_.katex_*]:!font-bold'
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
                                width:
                                  txt.textAlign === 'center' &&
                                  txt.boxWidth &&
                                  txt.id.startsWith('txt-tbl-')
                                    ? '100%'
                                    : 'fit-content',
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
                                    /(\^(?:\([^)]+\)|\{[^}]+\}|[+-]?[A-Za-zΑ-Ωα-ω0-9.,]+)|_(?:\([^)]+\)|\{[^}]+\}|(?!(?:αν|Αν|ΑΝ|επανάληψης|επαναληψης|ότου|οτου|βήμα|βημα|επιλογών|επιλογων|προγράμματος|προγραμματος|συνάρτησης|συναρτησης|διαδικασίας|διαδικασιας)(?=$|[^A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ]))[+-]?(?:[0-9.,]+|[A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ]+(?![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_]))))/g;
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
                                                lineHeight: 'inherit',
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

    </>
  );
};
