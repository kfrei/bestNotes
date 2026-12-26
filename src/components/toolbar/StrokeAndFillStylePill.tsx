import React from "react";
import { Calculator, Check, ChevronDown, ClipboardPaste, Copy, Download, Eraser, FileText, Group, Highlighter, Image as ImageIcon, Lasso, Layers, Magnet, Pause, Pen, Play, Radio, RefreshCw, RotateCcw, Ruler, Scissors, Shapes, Sparkles, Target, Trash2, Type, Ungroup, Upload, Wand2, X } from "lucide-react";
import { HIGHLIGHTER_COLOR_SLOTS, HIGHLIGHTER_PRESET_COLORS, PRESET_COLORS, THICKNESS_PRESETS, areColorsSimilar, parseHexColor } from "../../canvas-tools";
import { LassoOcrButtons } from "../../stem-engines";
import { LineStyleType, ShapePresetType, TextFontStyle, TextObject, ToolType, getPageLogicalHeight, getPageLogicalWidth } from "../../types/note";
import { ShapeBooleanDropdown } from "../ShapeBooleanDropdown";
import { ShapeSliceDropdown } from "../ShapeSliceDropdown";
import { SelectionAlignDropdown } from "./SelectionAlignDropdown";
import { ImageCropDropdown } from "./ImageCropDropdown";
import { convertCircuitComponents, getValidCircuitSims, toggleSwitchStrokeGroup } from "../../simulations";
import { hasExtrude3D, is3DStudioShape, isExtrudable2DShape } from "../../utils/extrude3DRenderer";
import { isClosedBooleanShape } from "../../utils/shapeBooleanOps";
import { removeImageBackgroundWithTrim } from "../../utils/geometryAndAlgorithms";
import type { Notebook, NotePage } from "../../types/note";


import type { EditorTopToolbarCtx } from "./EditorTopToolbar";

export const StrokeAndFillStylePill: React.FC<{ ctx: EditorTopToolbarCtx }> = ({ ctx }) => {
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
            {/* Right: Authentic Goodnotes 6 Contextual 3 Stroke Slots (with 12-Step Popover!) + 3 Color Slots */}
            <div className="flex items-center gap-1.5 sm:gap-2 bg-[#fdfbf7]/68 backdrop-blur-md px-1.5 sm:px-3 py-1 rounded-lg shadow-[0_2px_10px_-3px_rgba(27,42,74,0.08),inset_0_1px_0_rgba(255,255,255,0.92)] border border-white/85 relative shrink-0">
              {(() => {
                const selIds =
                  selectedStrokeIds.length > 0
                    ? selectedStrokeIds
                    : activeNodeStrokeId
                    ? [activeNodeStrokeId]
                    : activeTool === 'shape' && lastCreatedShapeIdsRef.current.length > 0
                    ? lastCreatedShapeIdsRef.current
                    : [];
                const selSet = new Set(selIds);
                const fullMathGroups = new Set(
                  activePage.strokes
                    .filter(
                      (s) =>
                        selSet.has(s.id) &&
                        s.groupId?.startsWith('math-graph-grp-') &&
                        (s.id.endsWith('-axx') || s.id.endsWith('-axy'))
                    )
                    .map((s) => s.groupId as string)
                );
                const groupIds = new Set(
                  activePage.strokes
                    .filter(
                      (s) =>
                        selSet.has(s.id) &&
                        s.groupId &&
                        (!s.groupId.startsWith('math-graph-grp-') || fullMathGroups.has(s.groupId))
                    )
                    .map((s) => s.groupId as string)
                );
                const targetStrokes = activePage.strokes.filter(
                  (s) => selSet.has(s.id) || (s.groupId && groupIds.has(s.groupId))
                );
                const styleTargetStrokes = targetStrokes.filter(
                  (s) =>
                    !(
                      s.groupId?.startsWith('math-graph-grp-') &&
                      (s.shapeType === 'wave-axis-x' ||
                        s.shapeType === 'wave-axis-y' ||
                        s.shapeType === 'wave-guide-top' ||
                        s.shapeType === 'wave-guide-bottom' ||
                        s.id.startsWith('math-graph-lbl-'))
                    )
                );
                const activePopText =
                  targetStrokes.length === 0 && (selectedTextId || editingTextId)
                    ? (activePage.texts || []).find(
                        (t) => t.id === (selectedTextId || editingTextId) && t.fontFamily === 'pop'
                      )
                    : undefined;
                const bannerBodies = targetStrokes.filter((s) => s.shapeType === 'banner-body');
                const effectiveFilled =
                  activePopText
                    ? activePopText.fillStyle !== 'none'
                    : bannerBodies.length > 0
                    ? bannerBodies.some((s) => s.fillStyle && s.fillStyle !== 'none')
                    : targetStrokes.length > 0
                    ? targetStrokes.some((s) => s.fillStyle && s.fillStyle !== 'none')
                    : fillStyle !== 'none';
                const rawTrans = activePopText
                  ? (typeof activePopText.fillTransparency === 'number' ? activePopText.fillTransparency : 0)
                  : (bannerBodies.length > 0 ? bannerBodies : targetStrokes).find(
                        (s) => typeof s.fillTransparency === 'number' && s.fillTransparency >= 0
                      )?.fillTransparency ?? fillTransparency;
                const effectiveTrans = Math.max(0, Math.min(95, Math.round(rawTrans / 5) * 5));
                const effectiveDashed =
                  styleTargetStrokes.length > 0
                    ? styleTargetStrokes.some((s) => s.lineStyle === 'dashed')
                    : lineStyle === 'dashed';
                const activeFillColor =
                  (bannerBodies.length > 0 ? bannerBodies[0]?.fillColor : targetStrokes[0]?.color) ||
                  strokeColor ||
                  '#234978';
                const [inkR, inkG, inkB] = parseHexColor(activeFillColor);
                const inkLuminance = (0.299 * inkR + 0.587 * inkG + 0.114 * inkB) / 255;
                // Only darken pill backgrounds for near-white / ultra-pale colors (e.g. white, very pale yellow)
                const isLightInkPreview = inkLuminance > 0.87;
                // Keep text readable on filled light-colored buttons without altering transparent pill backgrounds
                const isLightFillForText = inkLuminance > 0.72;
                const effectiveInkPreviewColor = activeFillColor;
                const fillAlpha = Math.max(0.08, Math.min(1, (100 - effectiveTrans) / 100));

                return (
                  <>
                    {/* 3 Stroke Thickness Slots + 12-Preset Popover Trigger + Solid/Dashed Line Toggle */}
                    <div className="flex items-center gap-1">
                      {widthSlots.map((w: any, idx: any) => {
                        const isSlotActive = Math.abs(strokeWidth - w) < 0.25 && activeWidthSlotIdx === idx;
                        const isMatched = isSlotActive || Math.abs(strokeWidth - w) < 0.25;
                        return (
                          <button
                            key={idx}
                            data-popover-trigger="width"
                            onClick={() => {
                              setActiveWidthSlotIdx(idx);
                              if (window.innerWidth < 910 || Math.abs(strokeWidth - w) < 0.25) {
                                setShowWidthPopover((prev: any) => !prev);
                                setShowColorPopover(false);
                                setShowShapeLibraryPanel(false);
                              } else {
                                applyWidthToSelection(w);
                              }
                            }}
                            className={`${
                              idx === 0
                                ? 'flex'
                                : idx === 1
                                ? 'hidden min-[910px]:flex'
                                : 'hidden xl:flex'
                            } w-7 h-7 rounded-full items-center justify-center transition cursor-pointer ${
                              isLightInkPreview
                                ? isMatched
                                  ? 'bg-[#64748b]'
                                  : 'bg-[#94a3b8]/75 hover:bg-[#64748b]'
                                : isMatched
                                ? 'bg-[#efebe3]'
                                : 'hover:bg-[#ece7dc]'
                            }`}
                            style={
                              isMatched
                                ? {
                                    boxShadow: isLightInkPreview
                                      ? `0 0 0 2px #475569, inset 0 0 0 1.5px ${effectiveInkPreviewColor}`
                                      : `0 0 0 2px ${effectiveInkPreviewColor}`,
                                  }
                                : undefined
                            }
                            title={`Πάχος ${w}px (Πάτα ξανά για 12 επιλογές πάχους)`}
                          >
                            <span
                              className="rounded-full"
                              style={{
                                width: Math.min(18, Math.max(4, w * 1.9)),
                                height: Math.min(18, Math.max(4, w * 1.9)),
                                backgroundColor: effectiveInkPreviewColor,
                              }}
                            />
                          </button>
                        );
                      })}
                      <button
                        data-popover-trigger="width"
                        onClick={() => {
                          setShowWidthPopover((prev: any) => !prev);
                          setShowColorPopover(false);
                          setShowShapeLibraryPanel(false);
                        }}
                        className={`inline-flex px-1 sm:px-1.5 py-0.5 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                          isLightInkPreview
                            ? 'bg-[#64748b] hover:bg-[#475569] shadow-2xs'
                            : 'bg-transparent hover:bg-[#ece7dc]/60'
                        }`}
                        style={{
                          color: effectiveInkPreviewColor,
                          textShadow: isLightInkPreview ? '0 0.5px 1.5px rgba(0,0,0,0.28)' : undefined,
                        }}
                        title="Άνοιγμα όλων των 12 επιλογών πάχους γραμμής"
                      >
                        {strokeWidth.toFixed(1)}px
                      </button>
                      <button
                        onClick={() => {
                          const nextLineStyle: LineStyleType = effectiveDashed ? 'solid' : 'dashed';
                          applyLineStyleToSelection(nextLineStyle);
                        }}
                        className={`inline-flex w-[32px] sm:w-[42px] xl:w-[58px] h-[24px] ml-0.5 items-center justify-center rounded-lg border transition cursor-pointer ${
                          isLightInkPreview
                            ? effectiveDashed
                              ? 'bg-[#475569] border-[#334155] shadow-xs'
                              : 'bg-[#64748b] border-[#475569] hover:bg-[#475569]'
                            : 'bg-transparent border-transparent hover:bg-[#ece7dc]/60'
                        }`}
                        style={{ color: effectiveInkPreviewColor }}
                        title={
                          effectiveDashed
                            ? 'Διακεκομμένη Γραμμή (Κλικ για Συνεχή Γραμμή)'
                            : 'Συνεχής Γραμμή (Κλικ για Διακεκομμένη Γραμμή)'
                        }
                      >
                        <svg width="40" height="8" viewBox="0 0 40 8" fill="none" className="w-[22px] sm:w-[28px] xl:w-[40px] overflow-visible">
                          <line
                            x1="2"
                            y1="4"
                            x2="38"
                            y2="4"
                            stroke="currentColor"
                            strokeWidth="3.2"
                            strokeLinecap="round"
                            strokeDasharray={effectiveDashed ? '6 5.5' : undefined}
                          />
                        </svg>
                      </button>
                    </div>

                    <div className="h-5 w-px bg-[#dfd8cb]" />

                    {/* 5 Color Memories + 5 Most Recent Colors (Swipe/Wheel to switch) + Rainbow Picker + Fill Controls */}
                    <div className="flex items-center gap-1.5">
                      <div
                        ref={colorStripRef}
                        onScroll={(e) => {
                          const sl = e.currentTarget.scrollLeft;
                          setColorStripPage(sl > 76 ? 1 : 0);
                        }}
                        onWheel={(e) => {
                          const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
                          if (Math.abs(delta) > 2) {
                            e.preventDefault();
                            e.currentTarget.scrollBy({ left: delta > 0 ? 156 : -156, behavior: 'smooth' });
                          }
                        }}
                        style={{
                          scrollbarWidth: 'none',
                          msOverflowStyle: 'none',
                          touchAction: 'pan-x',
                          WebkitOverflowScrolling: 'touch',
                        }}
                        className="hidden min-[950px]:flex w-[32px] min-[990px]:w-[62px] min-[1030px]:w-[92px] min-[1080px]:w-[122px] min-[1140px]:w-[152px] overflow-x-auto snap-x snap-mandatory items-center scroll-smooth [&::-webkit-scrollbar]:hidden"
                        title={
                          colorStripPage === 0
                            ? '5 Βασικά Χρώματα — Σύρετε για τα 5 Πρόσφατα'
                            : '5 Πρόσφατα Χρώματα — Σύρετε για τα 5 Βασικά'
                        }
                      >
                        {/* Page 1: 5 Primary Color Memories (progressively 5 -> 4 -> 3 -> 2 -> 1 -> 0 as viewport narrows) */}
                        <div className="snap-start shrink-0 w-[32px] min-[990px]:w-[62px] min-[1030px]:w-[92px] min-[1080px]:w-[122px] min-[1140px]:w-[152px] flex items-center justify-between px-1 py-1">
                          {(activeTool === 'highlighter' ? HIGHLIGHTER_COLOR_SLOTS : colorSlots).slice(0, 5).map((c: any, idx: any) => (
                            <button
                              key={`mem-${activeTool === 'highlighter' ? 'hl' : 'pen'}-${idx}`}
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => applyColorToSelection(c)}
                              className={`${
                                idx === 0
                                  ? 'block'
                                  : idx === 1
                                  ? 'hidden min-[990px]:block'
                                  : idx === 2
                                  ? 'hidden min-[1030px]:block'
                                  : idx === 3
                                  ? 'hidden min-[1080px]:block'
                                  : 'hidden min-[1140px]:block'
                              } w-6 h-6 shrink-0 rounded-full transition cursor-pointer ${
                                strokeColor === c
                                  ? 'ring-2 ring-offset-1 ring-[#234978] scale-110'
                                  : activeTool === 'highlighter'
                                  ? 'ring-1 ring-black/15 opacity-90 hover:opacity-100'
                                  : 'opacity-85 hover:opacity-100'
                              }`}
                              style={{ backgroundColor: c }}
                              title={
                                activeTool === 'highlighter'
                                  ? `Χρώμα Υπογραμμιστή #${idx + 1} (${c}) — Σύρετε για περισσότερα`
                                  : `Βασικό Χρώμα #${idx + 1} (${c}) — Σύρετε για τα Πρόσφατα`
                              }
                            />
                          ))}
                        </div>
                        {/* Page 2: 5 Most Recent Colors (or 5 Extra Pastel Highlighter Colors) */}
                        <div className="snap-start shrink-0 w-[32px] min-[990px]:w-[62px] min-[1030px]:w-[92px] min-[1080px]:w-[122px] min-[1140px]:w-[152px] flex items-center justify-between px-1 py-1">
                          {(activeTool === 'highlighter' ? HIGHLIGHTER_COLOR_SLOTS : colorSlots).slice(5, 10).map((c: any, idx: any) => (
                            <button
                              key={`rec-${activeTool === 'highlighter' ? 'hl' : 'pen'}-${idx}`}
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => applyColorToSelection(c)}
                              className={`${
                                idx === 0
                                  ? 'block'
                                  : idx === 1
                                  ? 'hidden min-[990px]:block'
                                  : idx === 2
                                  ? 'hidden min-[1030px]:block'
                                  : idx === 3
                                  ? 'hidden min-[1080px]:block'
                                  : 'hidden min-[1140px]:block'
                              } w-6 h-6 shrink-0 rounded-full transition cursor-pointer ${
                                strokeColor === c
                                  ? 'ring-2 ring-offset-1 ring-[#234978] scale-110'
                                  : activeTool === 'highlighter'
                                  ? 'ring-1 ring-black/15 opacity-90 hover:opacity-100'
                                  : 'opacity-85 hover:opacity-100'
                              }`}
                              style={{ backgroundColor: c }}
                              title={
                                activeTool === 'highlighter'
                                  ? `Χρώμα Υπογραμμιστή #${idx + 6} (${c}) — Σύρετε για τα Βασικά`
                                  : `Πρόσφατο Χρώμα #${idx + 1} (${c}) — Σύρετε για τα Βασικά`
                              }
                            />
                          ))}
                        </div>
                      </div>
                      <button
                        data-popover-trigger="color"
                        onClick={() => {
                          setShowColorPopover((v: any) => !v);
                          setShowWidthPopover(false);
                          setShowShapeLibraryPanel(false);
                        }}
                        className="w-6 h-6 shrink-0 rounded-full bg-gradient-to-tr from-rose-500 via-amber-400 to-sky-500 ring-1 ring-slate-300 cursor-pointer"
                        title="Όλα τα Χρώματα & Στυλ Γραμμής"
                      />
                      <div className="hidden sm:block h-4 w-px bg-[#dfd8cb] mx-0.5" />
                      <div className="hidden sm:inline-flex items-center gap-1.5">
                        <button
                          onClick={() => toggleFillStyleToSelection(false)}
                          style={{
                            borderColor: activeFillColor,
                            color:
                              effectiveFilled && fillAlpha >= 0.55
                                ? isLightFillForText
                                  ? '#1b2a4a'
                                  : '#ffffff'
                                : activeFillColor,
                            textShadow:
                              effectiveFilled && fillAlpha >= 0.55 && !isLightFillForText
                                ? '0 1px 2px rgba(0,0,0,0.45)'
                                : isLightInkPreview && !(effectiveFilled && fillAlpha >= 0.55)
                                ? '0 0.5px 1.5px rgba(0,0,0,0.28)'
                                : undefined,
                          }}
                          className={`relative overflow-hidden px-2 xl:px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap border-[1.5px] transition cursor-pointer ${
                            isLightInkPreview && !(effectiveFilled && fillAlpha >= 0.55)
                              ? 'bg-[#64748b] hover:bg-[#475569]'
                              : 'bg-[#fdfbf7]'
                          }`}
                          title="Εναλλαγή Γεμάτο / Διάφανο (Συντόμευση: F / Φ)"
                        >
                          {effectiveFilled && (
                            <span
                              className="absolute inset-0 pointer-events-none transition-opacity"
                              style={{
                                backgroundColor: activeFillColor,
                                opacity: fillAlpha,
                              }}
                            />
                          )}
                          <span className="relative z-10">
                            {effectiveFilled ? 'Γεμάτο' : 'Διάφανο'}
                          </span>
                        </button>
                        <button
                          data-popover-trigger="fill-trans"
                          onClick={(e) => {
                            const rect = e.currentTarget.getBoundingClientRect();
                            const popW = 264;
                            const idealLeft = rect.left + rect.width / 2 - popW / 2;
                            const clampedLeft = Math.max(16, Math.min(window.innerWidth - popW - 16, idealLeft));
                            setFillTransPopoverPos({
                              top: Math.round(rect.bottom + 6),
                              left: Math.round(clampedLeft),
                            });
                            setShowFillTransPopover((prev: any) => !prev);
                            setShowWidthPopover(false);
                            setShowColorPopover(false);
                            setShowShapeLibraryPanel(false);
                          }}
                          className={`inline-flex items-center gap-0.5 xl:gap-1 px-1.5 xl:px-2.5 py-1 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
                            showFillTransPopover
                              ? 'bg-[#efebe3] border-[#234978] text-[#234978] ring-2 ring-[#234978]/25'
                              : 'bg-[#efebe3] hover:bg-[#e4ded2] border-[#dfd8cb] text-[#2c3e50]'
                          }`}
                          title={`Διαφάνεια Γεμίσματος: ${effectiveTrans}% (Κλικ για μπάρα επιλογής 0% – 95% ανά 5%)`}
                        >
                          <span>{effectiveTrans}%</span>
                          <span className="text-[9px] opacity-75">▾</span>
                        </button>
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>

    </>
  );
};
