import React from "react";
import { Calculator, Check, ChevronDown, ClipboardPaste, Copy, Download, Eraser, FileText, Group, Highlighter, Image as ImageIcon, Lasso, Layers, Magnet, Pause, Pen, Play, Radio, RefreshCw, RotateCcw, Ruler, Scissors, Shapes, Sparkles, Target, Trash2, Type, Ungroup, Upload, Wand2, X } from "lucide-react";
import { HIGHLIGHTER_COLOR_SLOTS, HIGHLIGHTER_PRESET_COLORS, PRESET_COLORS, THICKNESS_PRESETS, areColorsSimilar, parseHexColor } from "../../canvas-tools";
import { LassoOcrButtons } from "../../stem-engines";
import { LineStyleType, ShapePresetType, TextFontStyle, TextObject, ToolType, getPageLogicalHeight, getPageLogicalWidth } from "../../types/note";
import { ShapeBooleanDropdown } from "../ShapeBooleanDropdown";
import { ShapeSliceDropdown } from "../ShapeSliceDropdown";
import { SelectionAlignDropdown } from "./SelectionAlignDropdown";
import { ImageCropDropdown } from "./ImageCropDropdown";
import { FontFamilyDropdown } from "./FontFamilyDropdown";
import { convertCircuitComponents, getValidCircuitSims, toggleSwitchStrokeGroup } from "../../simulations";
import { hasExtrude3D, is3DStudioShape, isExtrudable2DShape } from "../../utils/extrude3DRenderer";
import { isClosedBooleanShape } from "../../utils/shapeBooleanOps";
import { removeImageBackgroundWithTrim } from "../../utils/geometryAndAlgorithms";
import type { Notebook, NotePage } from "../../types/note";


import type { EditorTopToolbarCtx } from "./EditorTopToolbar";

export const TextFormatSubBar: React.FC<{ ctx: EditorTopToolbarCtx }> = ({ ctx }) => {
  const {
    activeLayerId,
    activeNodeStrokeId,
    activePage,
    activeTextRange,
    activeTextRangeRef,
    activeTool,
    activeWidthSlotIdx,
    applyColorToSelection,
    applyFillGradientToSelection,
    applyFillTransparencyToSelection,
    applyLineStyleToSelection,
    applyStyleToTextRange,
    applyWidthToSelection,
    clearActiveOverlay,
    colorSlots,
    colorStripPage,
    colorStripRef,
    currentUser,
    editingTextId,
    eraserSize,
    eraserSubType,
    fileInputImageRef,
    fillGradient,
    fillStyle,
    fillTransPopoverPos,
    fillTransparency,
    focusAndPlaceCaretInTextBox,
    fontStripScrollLeftRef,
    getActiveForceSim,
    getActiveRangeForText,
    getEffectiveTextBold,
    getEffectiveTextFontFamily,
    getEffectiveTextShadow,
    getRangeEffectiveStyle,
    getSelectionCombinedBox,
    getTextFontCss,
    getValidSpringSims,
    handleAddSelectedToShapeLibrary,
    handleAlignSelected,
    handleApplyBooleanShapeOp,
    handleConvertLassoTo3DMoleculeOCR,
    handleConvertLassoToCalligraphic,
    handleConvertLassoToChemOCR,
    handleConvertLassoToCodeOCR,
    handleConvertLassoToMathGraph,
    handleConvertLassoToMathOCR,
    handleEvaluateLassoMathOCR,
    handleConvertSelectedStrokesToPolygon,
    handleCopySelected,
    handleCutSelected,
    handleDownloadActiveNotebookPdf,
    handleDuplicateSelected,
    handleEqualSliceSelected,
    handleGroupSelected,
    handleMirrorSelected,
    handleOpenAiAnimateForSelection,
    handlePaste,
    handleUngroupSelected,
    handleZOrderSelected,
    heatSim,
    imageCropMode,
    imageElementsCacheRef,
    isAiUnavailable,
    isCleanProjectorMode,
    isConvertingHandwriting,
    isLightweightDocMode,
    isLivePdfMode,
    isMoveOnlyLassoSelection,
    isReadyMadeSimComponent,
    isShapeWithoutNodes,
    isSimulating,
    isSpringPaused,
    isSpringSimulating,
    knifeCutPtsRef,
    knifeCutTargetId,
    lassoMode,
    lassoModeRef,
    lassoPolygonRef,
    lastCreatedShapeIdsRef,
    lastPenWidthRef,
    lastTextBarDirectTapTimeRef,
    lastTextCreatedTimeRef,
    lineStyle,
    openLassoOcrMenu,
    pencilOnlyMode,
    pendulumPhysRef,
    recentColorDebounceTimerRef,
    recordRecentColor,
    registerOrActivateAtomSimFromLasso,
    renderStaticSceneRef,
    rulerState,
    selectedImageId,
    selectedImageIds,
    selectedImgObj,
    selectedLassoTextIds,
    selectedReactionSimId,
    selectedReactionSimIdRef,
    selectedReactionSimIds = [],
    selectedReactionSimIdsRef,
    selectedStrokeIds,
    selectedTextId,
    setActiveNodeStrokeId,
    setActiveTextRange,
    setActiveTool,
    setActiveWidthSlotIdx,
    setColorStripPage,
    setEditingCaretRange,
    setEditingTextId,
    setEraserSize,
    setEraserSubType,
    setFillStyle,
    setFillTransPopoverPos,
    setImageCropMode,
    setIsLivePdfMode,
    setIsSimulating,
    setIsSpringPaused,
    setIsSpringSimulating,
    setKnifeCutTargetId,
    setLassoMode,
    setMathInput,
    setOpenLassoOcrMenu,
    setPencilOnlyMode,
    setSelectedImageId,
    setSelectedImageIds,
    setSelectedLassoTextIds,
    setSelectedReactionSimId,
    setSelectedReactionSimIds,
    setSelectedStrokeIds,
    setSelectedTextId,
    setShapePreset,
    setShapeSliceStyle,
    setShowAlignSubBar,
    setShowColorPopover,
    setShowFillTransPopover,
    setShowLayersPanel,
    setShowMathModal,
    setShowPixelSizeDropdown,
    setShowShapeLibraryPanel,
    setShowSimulationPanel,
    setShowToolSubBar,
    setShowWidthPopover,
    setSimActiveCategory,
    setStrokeWidth,
    setTextBold,
    setTextFontFamily,
    setTextFontSize,
    setTextShadow,
    setWidthSlots,
    shapeLibrary,
    shapePreset,
    shapeSliceStyle,
    showAlignSubBar,
    showColorPopover,
    showFillTransPopover,
    showHeatStopwatch,
    showLayersPanel,
    showMathModal,
    showPendulumStopwatch,
    showPixelSizeDropdown,
    showShapeLibraryPanel,
    showSimulationPanel,
    showToast,
    showToolSubBar,
    showWidthPopover,
    simActiveCategory,
    snappedCurrentStrokeRef,
    strokeColor,
    strokeWidth,
    suppressNextUndoRecordRef,
    suppressTrustedTextBarClickUntilRef,
    syncSimCategoryToPage,
    textBarDirectPointerActiveRef,
    textBold,
    textFontFamily,
    textFontSize,
    textShadow,
    toggleFillStyleToSelection,
    toggleImagesLibrary,
    wakeSimCanvas,
    toggleRuler,
    updateActivePage,
    widthSlots,
    AlignObjectsIcon,
    BezierNodesIcon,
    MirrorHorizontalIcon,
    MirrorVerticalIcon,
    RectSelectIcon
  } = ctx;

  return (
    <>
                {(activeTool === 'text' ||
                  selectedTextId !== null ||
                  editingTextId !== null ||
                  (selectedLassoTextIds.length > 0 &&
                    selectedStrokeIds.length === 0 &&
                    selectedImageIds.length === 0 &&
                    !selectedImgObj &&
                    selectedReactionSimIds.length === 0)) && (() => {
                  const selTxt =
                    (activePage.texts || []).find((t) => t.id === (selectedTextId || editingTextId)) ||
                    (selectedLassoTextIds.length > 0
                      ? (activePage.texts || []).find((t) => selectedLassoTextIds.includes(t.id))
                      : undefined);
                  const targetTxtIdSet = new Set<string>(
                    selectedTextId || editingTextId
                      ? [selectedTextId || editingTextId!]
                      : selectedLassoTextIds
                  );
                  const subStyle =
                    selTxt &&
                    editingTextId === selTxt.id &&
                    !selTxt.isMath &&
                    activeTextRange?.textId === selTxt.id &&
                    activeTextRange.end > activeTextRange.start
                      ? getRangeEffectiveStyle(selTxt, activeTextRange.start, activeTextRange.end)
                      : null;
                  const currentBold = subStyle
                    ? subStyle.bold
                    : selTxt
                    ? getEffectiveTextBold(selTxt)
                    : textBold;
                  const currentShadow = subStyle
                    ? subStyle.shadow
                    : selTxt
                    ? getEffectiveTextShadow(selTxt)
                    : textShadow;
                  const currentSize = subStyle
                    ? subStyle.fontSize
                    : selTxt
                    ? selTxt.fontSize
                    : textFontSize;
                  const rawFontFamily: TextFontStyle = subStyle
                    ? subStyle.fontFamily
                    : selTxt
                    ? getEffectiveTextFontFamily(selTxt)
                    : textFontFamily;
                  const currentFontFamily: TextFontStyle =
                    rawFontFamily === 'calligraphic-bold' ? 'calligraphic' : rawFontFamily;

                  const applyBold = (nextB: boolean) => {
                    setTextBold(nextB);
                    if (selTxt && targetTxtIdSet.size > 0) {
                      const liveRange =
                        editingTextId === selTxt.id && !selTxt.isMath
                          ? getActiveRangeForText(selTxt.id, (selTxt.text || '').length)
                          : null;
                      if (liveRange && liveRange.end > liveRange.start) {
                        updateActivePage((page) => ({
                          ...page,
                          texts: (page.texts || []).map((t) =>
                            t.id === selTxt.id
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
                      updateActivePage((page) => ({
                        ...page,
                        texts: (page.texts || []).map((t) => {
                          if (!targetTxtIdSet.has(t.id)) return t;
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
                    }
                  };

                  const applyShadow = (nextS: boolean) => {
                    setTextShadow(nextS);
                    if (selTxt && targetTxtIdSet.size > 0) {
                      const liveRange =
                        editingTextId === selTxt.id && !selTxt.isMath
                          ? getActiveRangeForText(selTxt.id, (selTxt.text || '').length)
                          : null;
                      if (liveRange && liveRange.end > liveRange.start) {
                        updateActivePage((page) => ({
                          ...page,
                          texts: (page.texts || []).map((t) =>
                            t.id === selTxt.id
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
                      } else {
                        updateActivePage((page) => ({
                          ...page,
                          texts: (page.texts || []).map((t) =>
                            targetTxtIdSet.has(t.id)
                              ? {
                                  ...t,
                                  shadow: nextS,
                                  spans: (t.spans || []).map((sp) => ({ ...sp, shadow: nextS })),
                                }
                              : t
                          ),
                        }));
                      }
                    }
                  };

                  const applyFontFamily = (nextFont: TextFontStyle) => {
                    setTextFontFamily(nextFont);
                    if (selTxt && targetTxtIdSet.size > 0) {
                      const liveRange =
                        editingTextId === selTxt.id && !selTxt.isMath
                          ? getActiveRangeForText(selTxt.id, (selTxt.text || '').length)
                          : null;
                      if (liveRange && liveRange.end > liveRange.start) {
                        const nextRng = {
                          textId: selTxt.id,
                          start: liveRange.start,
                          end: liveRange.end,
                        };
                        activeTextRangeRef.current = nextRng;
                        setActiveTextRange(nextRng);
                        const coversWholeText =
                          liveRange.start === 0 &&
                          liveRange.end >= (selTxt.text || '').length;
                        updateActivePage((page) => ({
                          ...page,
                          texts: (page.texts || []).map((t) =>
                            t.id === selTxt.id
                              ? {
                                  ...t,
                                  ...(coversWholeText
                                    ? {
                                        fontFamily: nextFont,
                                        bold:
                                          Boolean(t.bold) ||
                                          t.fontFamily === 'calligraphic-bold',
                                      }
                                    : {}),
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
                      updateActivePage((page) => ({
                        ...page,
                        texts: (page.texts || []).map((t) => {
                          if (!targetTxtIdSet.has(t.id)) return t;
                          const rawLatex = t.latex || '';
                          const hasRealMath = /\\frac|\\dfrac|\\sqrt|\\Rightarrow|\\Leftrightarrow|\\rightarrow|\\sum|\\int|[=^_]/.test(
                            rawLatex
                          );
                          const cleanedPlainText = (t.text || rawLatex)
                            .replace(/\\text\{([^}]*)\}/g, '$1')
                            .trim();
                          const nextIsMath = t.isMath && hasRealMath;
                          const effBold =
                            Boolean(t.bold) || t.fontFamily === 'calligraphic-bold';
                          return {
                            ...t,
                            text: cleanedPlainText || t.text,
                            isMath: nextIsMath,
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
                    }
                  };

                  const applyFontSize = (nextSize: number) => {
                    const clamped = Math.max(8, Math.min(160, nextSize));
                    setTextFontSize(clamped);
                    if (selTxt && targetTxtIdSet.size > 0) {
                      updateActivePage((page) => ({
                        ...page,
                        texts: (page.texts || []).map((t) =>
                          targetTxtIdSet.has(t.id)
                            ? { ...t, fontSize: clamped, boxWidth: undefined, boxHeight: undefined }
                            : t
                        ),
                      }));
                    }
                  };

                  return (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {/* Bold (B) Toggle */}
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onPointerDown={(e) => {
                          if (e.pointerType === 'touch' || e.pointerType === 'pen') {
                            e.preventDefault();
                            e.stopPropagation();
                            const now = performance.now();
                            lastTextBarDirectTapTimeRef.current = now;
                            textBarDirectPointerActiveRef.current = true;
                            suppressTrustedTextBarClickUntilRef.current = now + 2500;
                            applyBold(!currentBold);
                          }
                        }}
                        onPointerUp={() => {
                          if (textBarDirectPointerActiveRef.current) {
                            const now = performance.now();
                            textBarDirectPointerActiveRef.current = false;
                            lastTextBarDirectTapTimeRef.current = now;
                            suppressTrustedTextBarClickUntilRef.current = now + 750;
                          }
                        }}
                        onPointerCancel={() => {
                          if (textBarDirectPointerActiveRef.current) {
                            const now = performance.now();
                            textBarDirectPointerActiveRef.current = false;
                            lastTextBarDirectTapTimeRef.current = now;
                            suppressTrustedTextBarClickUntilRef.current = now + 750;
                          }
                        }}
                        onClick={(e) => {
                          if (
                            e.nativeEvent.isTrusted &&
                            performance.now() < suppressTrustedTextBarClickUntilRef.current
                          ) {
                            suppressTrustedTextBarClickUntilRef.current = 0;
                            return;
                          }
                          applyBold(!currentBold);
                        }}
                        className={`h-8 px-2.5 rounded-lg font-semibold transition cursor-pointer inline-flex items-center justify-center shrink-0 ${
                          currentBold
                            ? 'bg-[#234978] text-white shadow-xs'
                            : 'bg-[#fdfbf7] text-[#2c3e50] border border-[#dfd8cb] hover:bg-[#ece7dc]'
                        }`}
                        title="Έντονα Γράμματα (Bold)"
                      >
                        B Έντονα
                      </button>

                      {/* Text Shadow Toggle */}
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onPointerDown={(e) => {
                          if (e.pointerType === 'touch' || e.pointerType === 'pen') {
                            e.preventDefault();
                            e.stopPropagation();
                            const now = performance.now();
                            lastTextBarDirectTapTimeRef.current = now;
                            textBarDirectPointerActiveRef.current = true;
                            suppressTrustedTextBarClickUntilRef.current = now + 2500;
                            applyShadow(!currentShadow);
                          }
                        }}
                        onPointerUp={() => {
                          if (textBarDirectPointerActiveRef.current) {
                            const now = performance.now();
                            textBarDirectPointerActiveRef.current = false;
                            lastTextBarDirectTapTimeRef.current = now;
                            suppressTrustedTextBarClickUntilRef.current = now + 750;
                          }
                        }}
                        onPointerCancel={() => {
                          if (textBarDirectPointerActiveRef.current) {
                            const now = performance.now();
                            textBarDirectPointerActiveRef.current = false;
                            lastTextBarDirectTapTimeRef.current = now;
                            suppressTrustedTextBarClickUntilRef.current = now + 750;
                          }
                        }}
                        onClick={(e) => {
                          if (
                            e.nativeEvent.isTrusted &&
                            performance.now() < suppressTrustedTextBarClickUntilRef.current
                          ) {
                            suppressTrustedTextBarClickUntilRef.current = 0;
                            return;
                          }
                          applyShadow(!currentShadow);
                        }}
                        className={`h-8 px-2.5 rounded-lg font-semibold transition cursor-pointer inline-flex items-center justify-center gap-1 shrink-0 ${
                          currentShadow
                            ? 'bg-[#234978] text-white shadow-xs'
                            : 'bg-[#fdfbf7] text-[#2c3e50] border border-[#dfd8cb] hover:bg-[#ece7dc]'
                        }`}
                        title="Διακριτική Απαλή Σκιά Γραμμάτων (Shadow)"
                      >
                        <span
                          style={{ textShadow: '1px 1px 2px rgba(71,85,105,0.6)' }}
                          className="font-bold text-[12px] pointer-events-none"
                        >
                          S
                        </span>{' '}
                        Σκιά
                      </button>

                      {/* Vertical Liquid Glass Font Style Dropdown (all 11 fonts visible at once) */}
                      <FontFamilyDropdown
                        currentFontFamily={currentFontFamily}
                        currentBold={currentBold}
                        getTextFontCss={getTextFontCss}
                        onSelectFont={applyFontFamily}
                        onDirectTap={() => {
                          lastTextBarDirectTapTimeRef.current = performance.now();
                        }}
                      />

                      <div className="h-4 w-px bg-[#dfd8cb] mx-0.5 shrink-0" />

                      {/* Font Size Controls */}
                      <div className="flex items-center gap-0.5 bg-[#ece7dc] p-0.5 rounded-lg border border-[#dfd8cb]">
                        <button
                          onClick={() => applyFontSize(currentSize - 1)}
                          className="px-2 py-0.5 rounded-lg hover:bg-[#fdfbf7] text-[#2c3e50] font-medium cursor-pointer transition"
                          title="Μικρότερη γραμματοσειρά (-1px)"
                        >
                          A-
                        </button>
                        <span
                          className="px-2 py-0.5 rounded-lg bg-[#fdfbf7] text-[#234978] border border-[#dfd8cb] text-[11px] font-bold tabular-nums select-none"
                          title={`Τρέχον μέγεθος γραμματοσειράς: ${currentSize}px`}
                        >
                          {currentSize}
                        </span>
                        <button
                          onClick={() => applyFontSize(currentSize + 1)}
                          className="px-2 py-0.5 rounded-lg hover:bg-[#fdfbf7] text-[#2c3e50] font-medium cursor-pointer transition"
                          title="Μεγαλύτερη γραμματοσειρά (+1px)"
                        >
                          A+
                        </button>
                      </div>
                    </div>
                  );
                })()}

    </>
  );
};
