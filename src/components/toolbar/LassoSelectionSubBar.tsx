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

export const LassoSelectionSubBar: React.FC<{ ctx: EditorTopToolbarCtx }> = ({ ctx }) => {
  const [isDecomposingInfographic, setIsDecomposingInfographic] = React.useState(false);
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
                {activeTool === 'eraser' && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {/*
                      NOTE (Backup / Restore Point):
                      { id: 'highlighter-only', label: '🖍️ Μόνο Μαρκαδόρος' } removed per user request;
                      both 'precision' (Pixel) and 'stroke' (Stroke) erasers now naturally erase highlighter strokes too.
                    */}
                    <button
                      onClick={() => {
                        setEraserSubType('stroke');
                        setShowPixelSizeDropdown(false);
                      }}
                      className={`h-8 flex items-center gap-1.5 px-3 rounded-lg font-semibold transition cursor-pointer shrink-0 ${
                        eraserSubType === 'stroke'
                          ? 'bg-[#234978] text-white shadow-xs'
                          : 'bg-[#fdfbf7] border border-[#dfd8cb] text-[#2c3e50] hover:bg-[#ece7dc]'
                      }`}
                      data-rich-tip="eraser-stroke"
                    >
                      <Eraser className="w-3.5 h-3.5 shrink-0" />
                      <span>Stroke</span>
                    </button>

                    <div className="relative inline-flex items-center">
                      <button
                        data-popover-trigger="pixel-size"
                        onClick={() => {
                          setEraserSubType('precision');
                          setShowPixelSizeDropdown((prev: any) => !prev);
                        }}
                        className={`h-8 flex items-center gap-1.5 px-3 rounded-lg font-semibold transition cursor-pointer shrink-0 ${
                          eraserSubType === 'precision'
                            ? 'bg-[#234978] text-white shadow-xs'
                            : 'bg-[#fdfbf7] border border-[#dfd8cb] text-[#2c3e50] hover:bg-[#ece7dc]'
                        }`}
                        data-rich-tip="eraser-pixel"
                      >
                        <svg className="w-4 h-4 shrink-0" viewBox="0 0 18 18" fill="none">
                          <circle
                            cx="9"
                            cy="9"
                            r="6.5"
                            stroke="currentColor"
                            strokeWidth="1.6"
                            strokeDasharray="2.2 2"
                            fill="currentColor"
                            fillOpacity="0.14"
                          />
                          <circle cx="9" cy="9" r="1.6" fill="currentColor" />
                        </svg>
                        <span>
                          Pixel ({eraserSize === 'small' ? 'Μικρή' : eraserSize === 'medium' ? 'Μεσαία' : 'Μεγάλη'})
                        </span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform duration-200 ${
                            showPixelSizeDropdown ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      {showPixelSizeDropdown && (
                        <div
                          data-ui-panel="true"
                          data-popover-panel="pixel-size"
                          onPointerDown={(e) => e.stopPropagation()}
                          className="absolute top-full left-0 mt-1.5 z-50 min-w-[170px] ipados-liquid-glass bg-[#fdfbf7]/95 backdrop-blur-2xl backdrop-saturate-200 border border-white/85 rounded-2xl shadow-[0_16px_40px_-8px_rgba(0,0,0,0.18),0_4px_16px_-2px_rgba(0,0,0,0.06),inset_0_1px_1px_rgba(255,255,255,0.95)] ring-1 ring-black/5 p-1.5 flex flex-col gap-1 animate-in fade-in zoom-in-95 duration-100"
                        >
                          <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                            Μέγεθος Pixel Σβήστρας
                          </div>
                          {(
                            [
                              { id: 'small', label: 'Μικρή', desc: 'Λεπτή (6px)', dotSize: 5 },
                              { id: 'medium', label: 'Μεσαία', desc: 'Κανονική (13px)', dotSize: 8 },
                              { id: 'large', label: 'Μεγάλη', desc: 'Ευρεία (46px)', dotSize: 12 },
                            ] as const
                          ).map((sz) => {
                            const isSelected = eraserSize === sz.id;
                            return (
                              <button
                                key={sz.id}
                                onClick={() => {
                                  setEraserSize(sz.id);
                                  setEraserSubType('precision');
                                  setShowPixelSizeDropdown(false);
                                }}
                                className={`flex items-center justify-between w-full px-2.5 py-1.5 rounded-xl text-left text-xs font-semibold transition cursor-pointer ${
                                  isSelected
                                    ? 'bg-[#234978] text-white shadow-2xs'
                                    : 'text-[#2c3e50] hover:bg-[#efebe3]'
                                }`}
                                title={`${sz.label} Pixel Σβήστρα — ${sz.desc}`}
                              >
                                <div className="flex items-center gap-2.5">
                                  <span
                                    className={`rounded-lg shrink-0 ${
                                      isSelected ? 'bg-white' : 'bg-[#234978]'
                                    }`}
                                    style={{
                                      width: sz.dotSize,
                                      height: sz.dotSize,
                                    }}
                                  />
                                  <span>{sz.label}</span>
                                  <span
                                    className={`text-[10px] font-normal ${
                                      isSelected ? 'text-white/80' : 'text-[#64748b]'
                                    }`}
                                  >
                                    ({sz.desc})
                                  </span>
                                </div>
                                {isSelected && <Check className="w-3.5 h-3.5 shrink-0 ml-2" />}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {activeTool === 'lasso' && showAlignSubBar && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {/* Horizontal Alignment: Left / Center X / Right */}
                    <div className="flex items-center gap-1 bg-[#ece7dc] p-0.5 rounded-lg border border-[#dfd8cb]">
                      <button
                        onClick={() => handleAlignSelected('left')}
                        className="flex items-center gap-1 px-2 py-0.5 rounded-lg hover:bg-[#fdfbf7] text-[#2c3e50] font-normal transition cursor-pointer"
                        data-rich-tip="align-left"
                      >
                        <svg className="w-3.5 h-3.5 text-[#234978]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                          <line x1="4" y1="3" x2="4" y2="21" />
                          <rect x="7" y="6" width="13" height="4" rx="1" fill="currentColor" fillOpacity="0.25" />
                          <rect x="7" y="14" width="8" height="4" rx="1" />
                        </svg>
                        <span>Αριστερά</span>
                      </button>
                      <button
                        onClick={() => handleAlignSelected('center-x')}
                        className="flex items-center gap-1 px-2 py-0.5 rounded-lg hover:bg-[#fdfbf7] text-[#2c3e50] font-normal transition cursor-pointer"
                        data-rich-tip="align-center-x"
                      >
                        <svg className="w-3.5 h-3.5 text-[#234978]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                          <line x1="12" y1="3" x2="12" y2="21" />
                          <rect x="4" y="6" width="16" height="4" rx="1" fill="currentColor" fillOpacity="0.25" />
                          <rect x="7" y="14" width="10" height="4" rx="1" />
                        </svg>
                        <span>Κέντρο X</span>
                      </button>
                      <button
                        onClick={() => handleAlignSelected('right')}
                        className="flex items-center gap-1 px-2 py-0.5 rounded-lg hover:bg-[#fdfbf7] text-[#2c3e50] font-normal transition cursor-pointer"
                        data-rich-tip="align-right"
                      >
                        <svg className="w-3.5 h-3.5 text-[#234978]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                          <line x1="20" y1="3" x2="20" y2="21" />
                          <rect x="4" y="6" width="13" height="4" rx="1" fill="currentColor" fillOpacity="0.25" />
                          <rect x="9" y="14" width="8" height="4" rx="1" />
                        </svg>
                        <span>Δεξιά</span>
                      </button>
                    </div>

                    {/* Vertical Alignment: Top / Center Y / Bottom */}
                    <div className="flex items-center gap-1 bg-[#ece7dc] p-0.5 rounded-lg border border-[#dfd8cb]">
                      <button
                        onClick={() => handleAlignSelected('top')}
                        className="flex items-center gap-1 px-2 py-0.5 rounded-lg hover:bg-[#fdfbf7] text-[#2c3e50] font-normal transition cursor-pointer"
                        data-rich-tip="align-top"
                      >
                        <svg className="w-3.5 h-3.5 text-[#234978]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                          <line x1="3" y1="4" x2="21" y2="4" />
                          <rect x="6" y="7" width="4" height="13" rx="1" fill="currentColor" fillOpacity="0.25" />
                          <rect x="14" y="7" width="4" height="8" rx="1" />
                        </svg>
                        <span>Πάνω</span>
                      </button>
                      <button
                        onClick={() => handleAlignSelected('center-y')}
                        className="flex items-center gap-1 px-2 py-0.5 rounded-lg hover:bg-[#fdfbf7] text-[#2c3e50] font-normal transition cursor-pointer"
                        data-rich-tip="align-center-y"
                      >
                        <svg className="w-3.5 h-3.5 text-[#234978]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                          <line x1="3" y1="12" x2="21" y2="12" />
                          <rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor" fillOpacity="0.25" />
                          <rect x="14" y="7" width="4" height="10" rx="1" />
                        </svg>
                        <span>Κέντρο Y</span>
                      </button>
                      <button
                        onClick={() => handleAlignSelected('bottom')}
                        className="flex items-center gap-1 px-2 py-0.5 rounded-lg hover:bg-[#fdfbf7] text-[#2c3e50] font-normal transition cursor-pointer"
                        data-rich-tip="align-bottom"
                      >
                        <svg className="w-3.5 h-3.5 text-[#234978]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                          <line x1="3" y1="20" x2="21" y2="20" />
                          <rect x="6" y="4" width="4" height="13" rx="1" fill="currentColor" fillOpacity="0.25" />
                          <rect x="14" y="9" width="4" height="8" rx="1" />
                        </svg>
                        <span>Κάτω</span>
                      </button>
                    </div>

                    {/* Dead Center (Both X and Y at once!) */}
                    <button
                      onClick={() => handleAlignSelected('center-both')}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#234978] hover:bg-[#1c3c63] text-white font-medium shadow-2xs transition cursor-pointer"
                      data-rich-tip="align-center-xy"
                    >
                      <Target className="w-3.5 h-3.5" />
                      <span>Κέντρο X+Y</span>
                    </button>

                    {/* Quick Group / Ungroup right inside the Align bar */}
                    {selectedReactionSimIds.length === 0 && (() => {
                      const effectiveImgIds =
                        selectedImageIds.length > 0
                          ? selectedImageIds
                          : selectedImageId
                          ? [selectedImageId]
                          : [];
                      const totalSelCount =
                        selectedStrokeIds.length +
                        effectiveImgIds.length +
                        selectedLassoTextIds.length;
                      if (totalSelCount === 0) return null;
                      const selStrokes = activePage.strokes.filter((s) => selectedStrokeIds.includes(s.id));
                      const selImgs = (activePage.images || []).filter((im) =>
                        effectiveImgIds.includes(im.id)
                      );
                      const selTxts = (activePage.texts || []).filter((t) =>
                        selectedLassoTextIds.includes(t.id)
                      );
                      const hasGroupedItem =
                        selStrokes.some((s) => Boolean(s.groupId)) ||
                        selImgs.some((im) => Boolean(im.groupId)) ||
                        selTxts.some((t) => Boolean(t.groupId));
                      const firstGrpId =
                        selStrokes[0]?.groupId || selImgs[0]?.groupId || selTxts[0]?.groupId;
                      const allAlreadyInSameGroup =
                        totalSelCount >= 2 &&
                        Boolean(firstGrpId) &&
                        selStrokes.every((s) => s.groupId === firstGrpId) &&
                        selImgs.every((im) => im.groupId === firstGrpId) &&
                        selTxts.every((t) => t.groupId === firstGrpId);

                      if (hasGroupedItem && allAlreadyInSameGroup) {
                        return (
                          <button
                            onClick={handleUngroupSelected}
                            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#ece7dc] hover:bg-[#e2dccf] border border-[#dfd8cb] text-[#2c3e50] font-medium cursor-pointer"
                            title="Ungroup (Διαχωρισμός ομάδας) — Συντόμευση: G / Γ"
                          >
                            <Ungroup className="w-3.5 h-3.5" />
                            <span>Ungroup</span>
                          </button>
                        );
                      }

                      if (totalSelCount >= 2) {
                        return (
                          <>
                            <button
                              onClick={handleGroupSelected}
                              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#234978] hover:bg-[#1c3c63] text-white font-medium cursor-pointer"
                              data-rich-tip="group-toggle"
                            >
                              <Group className="w-3.5 h-3.5" />
                              <span>Group ({totalSelCount})</span>
                            </button>
                            {selectedStrokeIds.length >= 2 && (
                              <button
                                onClick={handleConvertSelectedStrokesToPolygon}
                                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#fdfbf7] hover:bg-[#ece7dc] border border-[#dfd8cb] text-[#234978] font-medium shadow-2xs transition cursor-pointer"
                                title="Ένωση των επιλεγμένων διακριτών ευθειών στο πιο κοντινό κλειστό Πολύγωνο"
                              >
                                <span>⬠ Πολύγωνο</span>
                              </button>
                            )}
                          </>
                        );
                      }
                      return null;
                    })()}
                  </div>
                )}

                {activeTool !== 'direct-node' &&
                  !showAlignSubBar &&
                  (selectedStrokeIds.length > 0 ||
                    selectedLassoTextIds.length > 0 ||
                    Boolean(selectedReactionSimId) ||
                    selectedReactionSimIds.length > 0 ||
                    Boolean(selectedImgObj) ||
                    Boolean(selectedTextId) ||
                    Boolean(heatSim.activeHeatSim?.selectedObjectId || heatSim.activeHeatSim?.selectedObjectIds?.length)) && (
                  <div className="flex items-center gap-1.5">
                    {(() => {
                      const effImgCount =
                        selectedImageIds.length > 0
                          ? selectedImageIds.length
                          : selectedImageId
                          ? 1
                          : 0;
                      const alignableCount =
                        selectedStrokeIds.length +
                        effImgCount +
                        selectedLassoTextIds.length +
                        selectedReactionSimIds.length;
                      if (alignableCount < 2) return null;
                      return (
                        <SelectionAlignDropdown
                          onAlign={handleAlignSelected}
                          canDistribute={alignableCount >= 3}
                        />
                      );
                    })()}
                    {(() => {
                      if (selectedStrokeIds.length === 1) {
                        const singleSt = activePage.strokes.find((s) => s.id === selectedStrokeIds[0]);
                        if (singleSt && isClosedBooleanShape(singleSt)) {
                          return (
                            <ShapeSliceDropdown
                              isKnifeActive={knifeCutTargetId === singleSt.id}
                              sliceStyle={shapeSliceStyle}
                              onChangeSliceStyle={setShapeSliceStyle}
                              onStartKnifeCut={() => {
                                setKnifeCutTargetId(singleSt.id);
                                showToast('🔪 Σύρε 1 γραμμή ή γωνία πάνω στο σχήμα για να το κόψεις!');
                              }}
                              onCancelKnifeCut={() => {
                                setKnifeCutTargetId(null);
                                knifeCutPtsRef.current = [];
                                clearActiveOverlay();
                              }}
                              onSelectEqualSlice={handleEqualSliceSelected}
                            />
                          );
                        }
                        return null;
                      }
                      if (selectedStrokeIds.length < 2) return null;
                      const selSet = new Set(selectedStrokeIds);
                      const closedCount = activePage.strokes.filter(
                        (s) => selSet.has(s.id) && isClosedBooleanShape(s)
                      ).length;
                      if (closedCount < 2) return null;
                      return (
                        <ShapeBooleanDropdown
                          shapeCount={closedCount}
                          onSelectOp={handleApplyBooleanShapeOp}
                        />
                      );
                    })()}
                    <div className="flex items-center gap-1 bg-[#ece7dc] p-0.5 rounded-lg border border-[#dfd8cb]">
                      <button
                        onClick={handleCutSelected}
                        className="flex items-center gap-1 px-2.5 py-0.5 rounded-lg hover:bg-[#fdfbf7] text-[#2c3e50] font-medium cursor-pointer transition"
                        title="Αποκοπή (Cut)"
                      >
                        <Scissors className="w-3.5 h-3.5 text-[#475569]" />
                        <span>Cut</span>
                      </button>
                      <button
                        onClick={handleCopySelected}
                        className="flex items-center gap-1 px-2.5 py-0.5 rounded-lg hover:bg-[#fdfbf7] text-[#2c3e50] font-medium cursor-pointer transition"
                        title="Αντιγραφή (Copy)"
                      >
                        <Copy className="w-3.5 h-3.5 text-[#475569]" />
                        <span>Copy</span>
                      </button>
                      <button
                        onClick={handleDuplicateSelected}
                        className="flex items-center gap-1 px-2.5 py-0.5 rounded-lg hover:bg-[#fdfbf7] text-[#2c3e50] font-medium cursor-pointer transition"
                        title="Άμεση δημιουργία αντιγράφου λίγο πιο κάτω και λίγο πιο δεξιά"
                      >
                        <Copy className="w-3.5 h-3.5 text-[#475569]" />
                        <span>Αντίγραφο</span>
                      </button>
                    </div>

                    {/* Mirror Controls: Horizontal (Left <-> Right) & Vertical (Up <-> Down) — hidden when in text/math mode */}
                    {activeTool !== 'text' && selectedTextId === null && editingTextId === null && (
                      <div className="flex items-center gap-0.5 bg-[#ece7dc] p-0.5 rounded-lg border border-[#dfd8cb]">
                        <button
                          onClick={() => handleMirrorSelected('horizontal')}
                          className="flex items-center gap-1 px-2 py-0.5 rounded-lg hover:bg-[#fdfbf7] text-[#2c3e50] font-medium transition cursor-pointer"
                          data-rich-tip="mirror-h"
                        >
                          <MirrorHorizontalIcon className="w-4 h-4 text-[#475569]" />
                          <span>Mirror</span>
                        </button>
                        <button
                          onClick={() => handleMirrorSelected('vertical')}
                          className="flex items-center gap-1 px-2 py-0.5 rounded-lg hover:bg-[#fdfbf7] text-[#2c3e50] font-medium transition cursor-pointer"
                          data-rich-tip="mirror-v"
                        >
                          <MirrorVerticalIcon className="w-4 h-4 text-[#475569]" />
                          <span>Mirror</span>
                        </button>
                      </div>
                    )}

                    <div className="flex items-center gap-1 bg-[#ece7dc] p-0.5 rounded-lg border border-[#dfd8cb]">
                      <button
                        data-popover-trigger="library"
                        onClick={handleAddSelectedToShapeLibrary}
                        className="flex items-center gap-1 px-2.5 py-0.5 rounded-lg hover:bg-[#fdfbf7] text-[#234978] font-semibold cursor-pointer whitespace-nowrap transition"
                        title="Αποθήκευση της επιλογής στα «Αγαπημένα» (διαθέσιμο παντού με Drag & Drop)"
                        data-rich-tip="add-library"
                      >
                        <Shapes className="w-3.5 h-3.5 text-[#234978]" />
                        <span>+ Αγαπημένα</span>
                      </button>

                      {selectedReactionSimIds.length === 0 &&
                        (selectedStrokeIds.length > 0 ||
                          Boolean(selectedImgObj) ||
                          selectedImageIds.length > 0) && (
                        <button
                          onClick={() => void handleOpenAiAnimateForSelection()}
                          className={`flex items-center gap-1 px-2.5 py-0.5 rounded-lg hover:bg-[#fdfbf7] text-[#234978] font-semibold cursor-pointer whitespace-nowrap transition ${
                            isAiUnavailable ? 'opacity-55 hover:opacity-85' : ''
                          }`}
                          title={
                            isAiUnavailable
                              ? 'Όριο AI — Κλικ για λεπτομέρειες πλάνων'
                              : 'Ζωντάνεμα: Άμεσο Ζωντανό Σκίτσο με Ήχο στην τεχνοτροπία σας!'
                          }
                        >
                          <Sparkles className="w-3.5 h-3.5 text-[#475569]" />
                          <span>Ζωντάνεμα</span>
                        </button>
                      )}
                    </div>

                    {/* Standalone Monochrome "3D" Extrude Toggle right between Ζωντάνεμα and textOCR (supports 1 or multiple shapes, e.g. vessel + liquid!) */}
                    {selectedStrokeIds.length >= 1 &&
                      (() => {
                        const selIdSet = new Set(selectedStrokeIds);
                        const sel3DList = activePage.strokes.filter(
                          (s) =>
                            selIdSet.has(s.id) &&
                            (isExtrudable2DShape(s) || is3DStudioShape(s))
                        );
                        if (sel3DList.length === 0) return null;
                        const canExt = sel3DList.some(
                          (s) => isExtrudable2DShape(s) && !hasExtrude3D(s)
                        );
                        const active3D =
                          !canExt && sel3DList.some((s) => is3DStudioShape(s));
                        if (!canExt && !active3D) return null;
                        const target3DIds = new Set(sel3DList.map((s) => s.id));
                        return (
                          <div className="flex items-center bg-[#ece7dc] p-0.5 rounded-lg border border-[#dfd8cb]">
                            <button
                              type="button"
                              onClick={() => {
                                if (canExt) {
                                  const selBox = getSelectionCombinedBox(selectedStrokeIds, []);
                                  const boxW = selBox ? selBox.maxX - selBox.minX : 100;
                                  const boxH = selBox ? selBox.maxY - selBox.minY : 100;
                                  const isSingleFlatEllipse =
                                    sel3DList.length === 1 &&
                                    (sel3DList[0].shapeType === 'ellipse' ||
                                      sel3DList[0].shapeType === 'circle') &&
                                    boxW > boxH * 1.35;
                                  updateActivePage(
                                    (pg) => ({
                                      ...pg,
                                      strokes: pg.strokes.map((st) =>
                                        target3DIds.has(st.id) && isExtrudable2DShape(st)
                                          ? {
                                              ...st,
                                              extrudeDx: isSingleFlatEllipse ? 0 : 28,
                                              extrudeDy: isSingleFlatEllipse ? -68 : -22,
                                              shadingStyle3D: 'studio',
                                              lightAngle3D: 45,
                                            }
                                          : st
                                      ),
                                    }),
                                    true
                                  );
                                } else {
                                  updateActivePage(
                                    (pg) => ({
                                      ...pg,
                                      strokes: pg.strokes.map((st) =>
                                        target3DIds.has(st.id) && hasExtrude3D(st)
                                          ? {
                                              ...st,
                                              extrudeDx: undefined,
                                              extrudeDy: undefined,
                                              extrudeShape3D: undefined,
                                              shadingStyle3D: undefined,
                                              lightAngle3D: undefined,
                                            }
                                          : st
                                      ),
                                    }),
                                    true
                                  );
                                }
                              }}
                              className={`flex items-center gap-1 px-2.5 py-0.5 rounded-[5px] font-semibold cursor-pointer whitespace-nowrap transition ${
                                active3D
                                  ? 'bg-[#d6cbb8] text-[#234978] shadow-inner border border-[#bfb097]/70'
                                  : 'hover:bg-[#fdfbf7] text-[#234978]'
                              }`}
                              data-rich-tip="extrude-3d"
                              aria-label={
                                active3D
                                  ? 'Ενεργό 3D (κλικ για επιστροφή σε 2D)'
                                  : 'Μετατροπή 2D σχήματος σε 3D'
                              }
                            >
                              <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.9"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                className="w-3.5 h-3.5 text-[#475569]"
                              >
                                <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
                                <path d="M12 12l8-4.5" />
                                <path d="M12 12v9" />
                                <path d="M12 12L4 7.5" />
                              </svg>
                              <span>3D</span>
                            </button>
                          </div>
                        );
                      })()}

                    {selectedReactionSimIds.length === 0 &&
                      (selectedStrokeIds.length > 0 || Boolean(selectedImgObj) || selectedImageIds.length > 0) && (
                      <LassoOcrButtons
                        isConvertingHandwriting={isConvertingHandwriting}
                        isAiUnavailable={isAiUnavailable}
                        aiUnavailableHint={
                          !currentUser
                            ? 'Επισκέπτης: 0 κλήσεις AI — Κλικ για πληροφορίες πλάνων'
                            : 'Έφτασες το όριο AI — Κλικ για λεπτομέρειες πλάνων'
                        }
                        openMenu={openLassoOcrMenu}
                        setOpenMenu={setOpenLassoOcrMenu}
                        onConvertTextOcr={() => void handleConvertLassoToCalligraphic()}
                        onConvertMathOcr={() => void handleConvertLassoToMathOCR()}
                        onEvaluateMathOcr={() => void handleEvaluateLassoMathOCR()}
                        onConvertCodeOcr={() => void handleConvertLassoToCodeOCR()}
                        onConvertMathGraph={() => void handleConvertLassoToMathGraph()}
                        onConvertToPolygon={handleConvertSelectedStrokesToPolygon}
                        onConvertChemOcr={() => void handleConvertLassoToChemOCR()}
                        onConvert3DMoleculeOcr={() => void handleConvertLassoTo3DMoleculeOCR()}
                        onActivateAtomSim={() => {
                          if (!showSimulationPanel || simActiveCategory !== 'atoms') {
                            setShowSimulationPanel(true);
                            setSimActiveCategory('atoms');
                            showToast(
                              '⚛️ Ανοίχτηκε το Dashboard Ατόμου — πατήστε «+ Νέο Άτομο» για δημιουργία!'
                            );
                            return;
                          }
                          registerOrActivateAtomSimFromLasso();
                        }}
                      />
                    )}

                    {/* Multi-Curve / Single-Curve Selector Pills & Quick Continuous/Dashed Toggle when a Math Diagram is selected */}
                    {selectedStrokeIds.length > 0 &&
                      (() => {
                        const selMathStroke = activePage.strokes.find(
                          (s) =>
                            selectedStrokeIds.includes(s.id) &&
                            s.groupId?.startsWith('math-graph-grp-')
                        );
                        if (!selMathStroke?.groupId) return null;
                        const mathGrpId = selMathStroke.groupId;
                        const allGrpStrokes = activePage.strokes.filter(
                          (s) => s.groupId === mathGrpId
                        );
                        const curveMap = new Map<
                          number,
                          { ids: string[]; color: string; dashed: boolean; label: string }
                        >();
                        for (const s of allGrpStrokes) {
                          if (!s.id.includes('-crv-')) continue;
                          const fnMatch = s.id.match(/-crv-(fn(\d+))-/);
                          const fnIdx = fnMatch ? parseInt(fnMatch[2], 10) : 0;
                          const existing = curveMap.get(fnIdx);
                          if (existing) {
                            existing.ids.push(s.id);
                          } else {
                            const subDigits = '₀₁₂₃₄₅₆₇₈₉';
                            const defaultLbl =
                              fnIdx > 0
                                ? `y${String(fnIdx)
                                    .split('')
                                    .map((d) => subDigits[parseInt(d, 10)] || d)
                                    .join('')}`
                                : 'y';
                            const clblTxt = (activePage.texts || []).find(
                              (t) =>
                                t.groupId === mathGrpId &&
                                t.id.endsWith(`-clbl-fn${fnIdx}`)
                            );
                            const cleanLbl = clblTxt?.text
                              ? clblTxt.text.replace(/_(\d+)/g, (_, dStr: string) =>
                                  dStr
                                    .split('')
                                    .map((d) => subDigits[parseInt(d, 10)] || d)
                                    .join('')
                                )
                              : defaultLbl;
                            curveMap.set(fnIdx, {
                              ids: [s.id],
                              color: s.color || '#dc2626',
                              dashed: s.lineStyle === 'dashed',
                              label: cleanLbl,
                            });
                          }
                        }
                        if (curveMap.size === 0) return null;
                        const sortedCurves = [...curveMap.entries()].sort((a, b) => a[0] - b[0]);
                        const hasAxesSelected = allGrpStrokes.some(
                          (s) =>
                            selectedStrokeIds.includes(s.id) &&
                            (s.id.includes('-axx') || s.id.includes('-axy'))
                        );
                        const activeCurveStrokes = allGrpStrokes.filter(
                          (s) => selectedStrokeIds.includes(s.id) && s.id.includes('-crv-')
                        );
                        const isCurrentlyDashed =
                          activeCurveStrokes.length > 0 &&
                          activeCurveStrokes.every((s) => s.lineStyle === 'dashed');

                        return (
                          <div className="flex items-center gap-1 bg-[#ece7dc] px-1.5 py-0.5 rounded-lg border border-[#dfd8cb]">
                            {sortedCurves.map(([fnIdx, info]) => {
                              const isThisCurveOnly =
                                !hasAxesSelected &&
                                info.ids.every((id) => selectedStrokeIds.includes(id)) &&
                                selectedStrokeIds.length === info.ids.length;
                              return (
                                <button
                                  key={fnIdx}
                                  onClick={() => {
                                    setSelectedStrokeIds(
                                      isThisCurveOnly
                                        ? allGrpStrokes.map((s) => s.id)
                                        : info.ids
                                    );
                                  }}
                                  className={`flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-medium transition cursor-pointer ${
                                    isThisCurveOnly
                                      ? 'bg-[#fdfbf7] text-[#234978] ring-1 ring-[#234978] shadow-2xs'
                                      : 'hover:bg-[#fdfbf7] text-[#2c3e50]'
                                  }`}
                                  title={`Επιλογή μόνο της καμπύλης ${info.label} (για αλλαγή χρώματος, πάχους ή συνεχούς/διακεκομμένης γραμμής)`}
                                >
                                  <span
                                    className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/15"
                                    style={{ backgroundColor: info.color }}
                                  />
                                  <span>{info.label}</span>
                                </button>
                              );
                            })}
                            <button
                              onClick={() =>
                                applyLineStyleToSelection(isCurrentlyDashed ? 'solid' : 'dashed')
                              }
                              className={`px-2 py-0.5 rounded-lg text-[11px] font-medium transition cursor-pointer ${
                                isCurrentlyDashed
                                  ? 'bg-[#234978] text-white shadow-2xs'
                                  : 'bg-[#fdfbf7] hover:bg-[#e8e2d6] text-[#2c3e50] border border-[#dfd8cb]'
                              }`}
                              title="Εναλλαγή Συνεχούς (───) / Διακεκομμένης (- - -) γραμμής για την επιλεγμένη καμπύλη"
                            >
                              {isCurrentlyDashed ? '- - - Διακεκομμένη' : '─── Συνεχής'}
                            </button>
                          </div>
                        );
                      })()}

                    {/* Z-Order Controls: Send to Back / -1 Backward / +1 Forward / Bring to Front */}
                    <div className="flex items-center gap-0.5 bg-[#ece7dc] p-0.5 rounded-lg border border-[#dfd8cb]">
                      <button
                        onClick={() => handleZOrderSelected('to-back')}
                        className="px-2 py-0.5 rounded-lg hover:bg-[#fdfbf7] text-[#2c3e50] font-medium cursor-pointer whitespace-nowrap transition"
                        data-rich-tip="z-back"
                      >
                        Πίσω
                      </button>
                      <button
                        onClick={() => handleZOrderSelected('step-back')}
                        className="px-2 py-0.5 rounded-lg hover:bg-[#fdfbf7] text-[#2c3e50] font-medium cursor-pointer whitespace-nowrap transition"
                        data-rich-tip="z-down"
                      >
                        -1
                      </button>
                      <button
                        onClick={() => handleZOrderSelected('step-front')}
                        className="px-2 py-0.5 rounded-lg hover:bg-[#fdfbf7] text-[#2c3e50] font-medium cursor-pointer whitespace-nowrap transition"
                        data-rich-tip="z-up"
                      >
                        +1
                      </button>
                      <button
                        onClick={() => handleZOrderSelected('to-front')}
                        className="px-2 py-0.5 rounded-lg hover:bg-[#fdfbf7] text-[#2c3e50] font-medium cursor-pointer whitespace-nowrap transition"
                        data-rich-tip="z-front"
                      >
                        Μπροστά
                      </button>
                    </div>

                    {selectedReactionSimIds.length === 0 && (() => {
                      const effectiveImgIds =
                        selectedImageIds.length > 0
                          ? selectedImageIds
                          : selectedImageId
                          ? [selectedImageId]
                          : [];
                      const selStrokes = activePage.strokes.filter((s) => selectedStrokeIds.includes(s.id));
                      const selImgs = (activePage.images || []).filter((im) =>
                        effectiveImgIds.includes(im.id)
                      );
                      const activeGrpSet = new Set<string>();
                      for (const s of selStrokes) {
                        if (s.groupId && !s.groupId.startsWith('math-graph-grp-')) activeGrpSet.add(s.groupId);
                      }
                      for (const im of selImgs) {
                        if (im.groupId && !im.groupId.startsWith('math-graph-grp-')) activeGrpSet.add(im.groupId);
                      }
                      const selTxts = (activePage.texts || []).filter(
                        (t) =>
                          selectedLassoTextIds.includes(t.id) ||
                          (t.groupId && !t.groupId.startsWith('math-graph-grp-') && activeGrpSet.has(t.groupId))
                      );
                      const selHeatCount =
                        heatSim.activeHeatSim?.selectedObjectIds?.length ||
                        (heatSim.activeHeatSim?.selectedObjectId ? 1 : 0);
                      const totalSelCount = selStrokes.length + selImgs.length + selTxts.length + selHeatCount;
                      if (totalSelCount === 0) return null;
                      const hasGroupedItem =
                        selStrokes.some((s) => Boolean(s.groupId)) ||
                        selImgs.some((im) => Boolean(im.groupId)) ||
                        selTxts.some((t) => Boolean(t.groupId));
                      const firstGrpId =
                        selStrokes[0]?.groupId || selImgs[0]?.groupId || selTxts[0]?.groupId;
                      const allAlreadyInSameGroup =
                        totalSelCount >= 2 &&
                        Boolean(firstGrpId) &&
                        selStrokes.every((s) => s.groupId === firstGrpId) &&
                        selImgs.every((im) => im.groupId === firstGrpId) &&
                        selTxts.every((t) => t.groupId === firstGrpId);
                      const isSimComponent =
                        isReadyMadeSimComponent(selStrokes, activePage) &&
                        selTxts.length === 0 &&
                        selImgs.length === 0;

                      return (
                        <>
                          {hasGroupedItem && allAlreadyInSameGroup ? (
                            !isSimComponent ? (
                              <button
                                onClick={handleUngroupSelected}
                                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#ece7dc] hover:bg-[#e2dccf] border border-[#dfd8cb] text-[#2c3e50] font-medium cursor-pointer whitespace-nowrap transition"
                                title="Ungroup (Διαχωρισμός ομάδας) — Συντόμευση: G / Γ"
                              >
                                <Ungroup className="w-3.5 h-3.5" />
                                <span>Ungroup</span>
                              </button>
                            ) : null
                          ) : totalSelCount >= 2 ? (
                            <button
                              onClick={handleGroupSelected}
                              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#234978] hover:bg-[#1c3c63] text-white font-medium cursor-pointer whitespace-nowrap shadow-2xs transition"
                              title="Group (Ομαδοποίηση) — Συντόμευση: G / Γ"
                            >
                              <Group className="w-3.5 h-3.5" />
                              <span>Group ({totalSelCount})</span>
                            </button>
                          ) : hasGroupedItem && !isSimComponent ? (
                            <button
                              onClick={handleUngroupSelected}
                              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#ece7dc] hover:bg-[#e2dccf] border border-[#dfd8cb] text-[#2c3e50] font-medium cursor-pointer whitespace-nowrap transition"
                              title="Ungroup (Διαχωρισμός ομάδας) — Συντόμευση: G / Γ"
                            >
                              <Ungroup className="w-3.5 h-3.5" />
                              <span>Ungroup</span>
                            </button>
                          ) : null}
                          {selTxts.length > 0 && (selStrokes.length > 0 || selImgs.length > 0) && (
                            <button
                              onClick={() => {
                                setSelectedStrokeIds([]);
                                setSelectedImageIds([]);
                                setSelectedImageId(null);
                                setActiveNodeStrokeId(null);
                                setShowToolSubBar(true);
                                if (selTxts.length === 1) {
                                  setSelectedLassoTextIds([]);
                                  const singleTxt = selTxts[0];
                                  const txtLen = (singleTxt.text || '').length;
                                  focusAndPlaceCaretInTextBox(singleTxt.id, txtLen, txtLen);
                                } else {
                                  setSelectedLassoTextIds(selTxts.map((t) => t.id));
                                  const firstTxt = selTxts[0];
                                  const txtLen = (firstTxt.text || '').length;
                                  focusAndPlaceCaretInTextBox(firstTxt.id, txtLen, txtLen);
                                }
                              }}
                              className="flex items-center px-2.5 py-1 rounded-lg bg-[#fdfbf7] hover:bg-[#ece7dc] border border-[#dfd8cb] text-[#234978] font-medium cursor-pointer whitespace-nowrap transition"
                              title="Διατήρηση μόνο των επιλεγμένων κειμένων για επεξεργασία"
                            >
                              <span>Κείμενο μόνο</span>
                            </button>
                          )}
                        </>
                      );
                    })()}
                    {/* 1-Click Circuit Component Conversion (Battery <-> Voltage Source, Bulb <-> Resistor) & Switch Toggle in Lasso! */}
                    {selectedStrokeIds.length > 0 &&
                      (() => {
                        const selStrokes = activePage.strokes.filter((s) =>
                          selectedStrokeIds.includes(s.id)
                        );
                        const hasBat = selStrokes.some((s) => s.shapeType === 'battery');
                        const hasVs = selStrokes.some((s) => s.shapeType === 'voltage-source');
                        const hasBulb = selStrokes.some((s) => s.shapeType === 'bulb');
                        const hasRes = selStrokes.some((s) => s.shapeType === 'resistor');
                        const swStroke = selStrokes.find(
                          (s) =>
                            s.shapeType === 'switch' ||
                            s.shapeType === 'switch-blade' ||
                            s.shapeType === 'switch-knob'
                        );

                        return (
                          <>
                            {(hasBat || hasVs || hasBulb || hasRes) && (
                              <button
                                onClick={() => {
                                  updateActivePage((page) => {
                                    const oldSet = new Set(selectedStrokeIds);
                                    const res = convertCircuitComponents(
                                      page.strokes,
                                      selectedStrokeIds,
                                      'toggle'
                                    );
                                    setSelectedStrokeIds([]);
                                    setActiveNodeStrokeId(null);
                                    const nextSims = (page.circuitSims || []).map((sim) => {
                                      if (!sim.strokeIds.some((id) => oldSet.has(id))) return sim;
                                      const kept = sim.strokeIds.filter((id) => !oldSet.has(id));
                                      return {
                                        ...sim,
                                        strokeIds: Array.from(new Set([...kept, ...res.newIds])),
                                      };
                                    });
                                    return { ...page, strokes: res.strokes, circuitSims: nextSims };
                                  });
                                }}
                                className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#fdfbf7] hover:bg-[#ece7dc] border border-[#dfd8cb] text-[#234978] font-medium text-[11px] cursor-pointer transition"
                                title="Μετατροπή Μπαταρίας ↔ Πηγής Τάσης και Λαμπτήρα ↔ Αντιστάτη με 1 κλικ!"
                              >
                                <RefreshCw className="w-3 h-3" />
                                <span>
                                  {hasBat
                                    ? 'Σε Πηγή'
                                    : hasVs
                                      ? 'Σε Μπαταρία'
                                      : hasBulb
                                        ? 'Σε Αντιστάτη'
                                        : 'Σε Λαμπτήρα'}
                                </span>
                              </button>
                            )}
                            {swStroke && (
                              <button
                                onClick={() => {
                                  const swKey = swStroke.groupId || swStroke.id;
                                  updateActivePage((page) => {
                                    const toggled = toggleSwitchStrokeGroup(page.strokes, swKey);
                                    const nextIds = toggled.strokes
                                      .filter((s) => (s.groupId || s.id) === swKey)
                                      .map((s) => s.id);
                                    setSelectedStrokeIds(nextIds);
                                    return { ...page, strokes: toggled.strokes };
                                  });
                                }}
                                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-semibold text-[11px] cursor-pointer transition ${
                                  swStroke.switchClosed !== false
                                    ? 'bg-[#f1f6f3] border-[#c8dfd0] text-[#15803d]'
                                    : 'bg-[#fdf6f6] border-[#f3d4d4] text-[#b91c1c]'
                                }`}
                                title="Άνοιγμα / Κλείσιμο Διακόπτη Κυκλώματος"
                              >
                                <span
                                  className={`w-2 h-2 rounded-full ${
                                    swStroke.switchClosed !== false ? 'bg-[#16a34a]' : 'bg-[#dc2626]'
                                  }`}
                                />
                                <span>
                                  {swStroke.switchClosed !== false
                                    ? 'Κλειστός (ON)'
                                    : 'Ανοιχτός (OFF)'}
                                </span>
                              </button>
                            )}
                          </>
                        );
                      })()}
                    {(selectedStrokeIds.length > 0 ||
                      selectedImageIds.length > 1 ||
                      Boolean(selectedReactionSimId) ||
                      selectedReactionSimIds.length > 0 ||
                      Boolean(
                        heatSim.activeHeatSim?.selectedObjectId ||
                          (heatSim.activeHeatSim?.selectedObjectIds &&
                            heatSim.activeHeatSim.selectedObjectIds.length > 0)
                      )) && (
                      <button
                        onClick={() => {
                          if (
                            heatSim.activeHeatSim?.selectedObjectId ||
                            (heatSim.activeHeatSim?.selectedObjectIds &&
                              heatSim.activeHeatSim.selectedObjectIds.length > 0)
                          ) {
                            heatSim.handleDeleteSelectedObject();
                            renderStaticSceneRef.current?.();
                          }
                          const effectiveImgIds =
                            selectedImageIds.length > 0
                              ? selectedImageIds
                              : selectedImageId
                              ? [selectedImageId]
                              : [];
                          const delFullMathGroups = new Set(
                            activePage.strokes
                              .filter(
                                (s) =>
                                  selectedStrokeIds.includes(s.id) &&
                                  s.groupId?.startsWith('math-graph-grp-') &&
                                  (s.id.includes('-axx') || s.id.includes('-axy'))
                              )
                              .map((s) => s.groupId as string)
                          );
                          const delSingleCurveTags = new Set<string>();
                          for (const s of activePage.strokes) {
                            if (
                              selectedStrokeIds.includes(s.id) &&
                              s.groupId?.startsWith('math-graph-grp-') &&
                              !delFullMathGroups.has(s.groupId)
                            ) {
                              const fnMatch = s.id.match(/-crv-(fn\d+)-/);
                              if (fnMatch) {
                                delSingleCurveTags.add(`${s.groupId}::${fnMatch[1]}`);
                              }
                            }
                          }
                          const delRxSet = new Set(
                            selectedReactionSimId
                              ? [selectedReactionSimId, ...selectedReactionSimIds]
                              : selectedReactionSimIds
                          );
                          const delTxtSet = new Set(selectedLassoTextIds);
                          if (suppressNextUndoRecordRef) {
                            suppressNextUndoRecordRef.current = false;
                          }
                          updateActivePage((page) => ({
                            ...page,
                            texts: (page.texts || []).filter((t) => {
                              if (delTxtSet.has(t.id)) return false;
                              if (t.groupId && delFullMathGroups.has(t.groupId)) return false;
                              if (t.groupId && delSingleCurveTags.size > 0) {
                                for (const tag of delSingleCurveTags) {
                                  const [grp, fnTag] = tag.split('::');
                                  if (t.groupId === grp && t.id.endsWith(`-clbl-${fnTag}`)) {
                                    return false;
                                  }
                                }
                              }
                              return true;
                            }),
                            strokes: page.strokes.filter((s) => !selectedStrokeIds.includes(s.id)),
                            images: (page.images || []).filter((im) => !effectiveImgIds.includes(im.id)),
                            ...(delRxSet.size > 0
                              ? {
                                  atomSims: (page.atomSims || []).filter((a) => !delRxSet.has(a.id)),
                                }
                              : {}),
                          }));
                          setSelectedStrokeIds([]);
                          setSelectedImageIds([]);
                          setSelectedImageId(null);
                          setSelectedLassoTextIds([]);
                          if (delRxSet.size > 0) {
                            if (selectedReactionSimIdRef) selectedReactionSimIdRef.current = null;
                            if (selectedReactionSimIdsRef) selectedReactionSimIdsRef.current = [];
                            setSelectedReactionSimId?.(null);
                            setSelectedReactionSimIds?.([]);
                          }
                        }}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#fdf6f6] hover:bg-[#fae8e8] border border-[#f3d4d4] text-[#b91c1c] font-medium cursor-pointer whitespace-nowrap transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Διαγραφή</span>
                      </button>
                    )}
                  </div>
                )}

                {!showAlignSubBar && selectedImgObj && selectedImageIds.length <= 1 && selectedStrokeIds.length === 0 && (
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => {
                        const cached = imageElementsCacheRef.current.get(selectedImgObj.dataUrl);
                        const natW = selectedImgObj.naturalWidth || cached?.naturalWidth || selectedImgObj.width;
                        const natH = selectedImgObj.naturalHeight || cached?.naturalHeight || selectedImgObj.height;
                        const longest = Math.max(selectedImgObj.width, selectedImgObj.height, 260);
                        const scale = longest / Math.max(1, natW, natH);
                        const fixedW = Math.max(24, Math.round(natW * scale));
                        const fixedH = Math.max(24, Math.round(natH * scale));
                        updateActivePage((page) => ({
                          ...page,
                          images: page.images.map((im) =>
                            im.id === selectedImgObj.id
                              ? { ...im, width: fixedW, height: fixedH, naturalWidth: natW, naturalHeight: natH }
                              : im
                          ),
                        }));
                        showToast(`📐 Επαναφέρθηκαν οι πραγματικές αναλογίες (${natW}×${natH}px)!`);
                      }}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#fdfbf7] hover:bg-[#ece7dc] border border-[#dfd8cb] text-[#234978] font-medium cursor-pointer transition"
                      title="Επαναφορά στις πραγματικές αρχικές αναλογίες (Aspect Ratio) της εικόνας"
                    >
                      <span>1:1</span>
                    </button>
                    <button
                      onClick={async () => {
                        if (selectedImgObj.transparentBg && selectedImgObj.originalDataUrl) {
                          updateActivePage((page) => ({
                            ...page,
                            images: page.images.map((im) =>
                              im.id === selectedImgObj.id
                                ? { ...im, dataUrl: im.originalDataUrl || im.dataUrl, transparentBg: false }
                                : im
                            ),
                          }));
                          showToast('↩️ Επαναφέρθηκε το αρχικό φόντο της εικόνας!');
                          return;
                        }
                        const origUrl = selectedImgObj.dataUrl;
                        const res = await removeImageBackgroundWithTrim(origUrl, 'all-white');
                        updateActivePage((page) => ({
                          ...page,
                          images: page.images.map((im) => {
                            if (im.id !== selectedImgObj.id) return im;
                            const nextX = res.wasTrimmed ? Math.round(im.x + im.width * res.trimFracX) : im.x;
                            const nextY = res.wasTrimmed ? Math.round(im.y + im.height * res.trimFracY) : im.y;
                            const nextW = res.wasTrimmed ? Math.max(16, Math.round(im.width * res.trimFracW)) : im.width;
                            const nextH = res.wasTrimmed ? Math.max(16, Math.round(im.height * res.trimFracH)) : im.height;
                            return {
                              ...im,
                              x: nextX,
                              y: nextY,
                              width: nextW,
                              height: nextH,
                              naturalWidth: res.naturalWidth,
                              naturalHeight: res.naturalHeight,
                              dataUrl: res.dataUrl,
                              originalDataUrl: res.trimmedOriginalDataUrl,
                              transparentBg: true,
                            };
                          }),
                        }));
                        showToast(
                          res.wasTrimmed
                            ? '🪄 Transparent BG & Auto-Crop ολοκληρώθηκαν!'
                            : '🪄 Transparent BG ολοκληρώθηκε!'
                        );
                      }}
                      className={`flex items-center gap-1 px-2.5 py-1 rounded-full border font-medium cursor-pointer transition ${
                        selectedImgObj.transparentBg
                          ? 'bg-[#234978] border-[#234978] text-white shadow-2xs'
                          : 'bg-[#fdfbf7] hover:bg-[#ece7dc] border-[#dfd8cb] text-[#2c3e50]'
                      }`}
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      <span>Transparent BG</span>
                    </button>
                    <button
                      onClick={async () => {
                        const origUrl = selectedImgObj.transparentBg
                          ? selectedImgObj.originalDataUrl || selectedImgObj.dataUrl
                          : selectedImgObj.dataUrl;
                        const res = await removeImageBackgroundWithTrim(origUrl, 'outer-flood');
                        updateActivePage((page) => ({
                          ...page,
                          images: page.images.map((im) => {
                            if (im.id !== selectedImgObj.id) return im;
                            const nextX = res.wasTrimmed ? Math.round(im.x + im.width * res.trimFracX) : im.x;
                            const nextY = res.wasTrimmed ? Math.round(im.y + im.height * res.trimFracY) : im.y;
                            const nextW = res.wasTrimmed ? Math.max(16, Math.round(im.width * res.trimFracW)) : im.width;
                            const nextH = res.wasTrimmed ? Math.max(16, Math.round(im.height * res.trimFracH)) : im.height;
                            return {
                              ...im,
                              x: nextX,
                              y: nextY,
                              width: nextW,
                              height: nextH,
                              naturalWidth: res.naturalWidth,
                              naturalHeight: res.naturalHeight,
                              dataUrl: res.dataUrl,
                              originalDataUrl: res.trimmedOriginalDataUrl,
                              transparentBg: true,
                            };
                          }),
                        }));
                        showToast(
                          res.wasTrimmed
                            ? '🪄 Magic Wand & Auto-Crop ολοκληρώθηκαν!'
                            : '🪄 Magic Wand ολοκληρώθηκε!'
                        );
                      }}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#fdfbf7] hover:bg-[#ece7dc] border border-[#dfd8cb] text-[#2c3e50] font-medium cursor-pointer transition"
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      <span>Magic Wand</span>
                    </button>
                    <button
                      type="button"
                      disabled={isDecomposingInfographic}
                      onClick={async () => {
                        if (isDecomposingInfographic) return;
                        setIsDecomposingInfographic(true);
                        showToast('✨ Ανάλυση Infographic & εξαγωγή επεξεργάσιμων κειμένων...');
                        try {
                          const { decomposeInfographicImage } = await import(
                            '../../stem-engines/ai/aiInfographicDecomposer'
                          );
                          const res = await decomposeInfographicImage(selectedImgObj, (msg) =>
                            showToast(msg)
                          );
                          if (ctx.suppressNextUndoRecordRef) {
                            ctx.suppressNextUndoRecordRef.current = false;
                          }
                          updateActivePage(
                            (page) => ({
                              ...page,
                              images: (page.images || []).map((im) =>
                                im.id === selectedImgObj.id
                                  ? {
                                      ...im,
                                      originalDataUrl: im.originalDataUrl || im.dataUrl,
                                      dataUrl: res.cleanedDataUrl,
                                    }
                                  : im
                              ),
                              texts: [...(page.texts || []), ...res.texts],
                            }),
                            true
                          );
                          setSelectedImageId(null);
                          setSelectedImageIds([]);
                          showToast(
                            `✅ Το Infographic έγινε επεξεργάσιμο (${res.blockCount} κείμενα — Ctrl+Z για αναίρεση)!`
                          );
                        } catch (err: any) {
                          showToast(
                            `⚠️ ${err?.message || 'Αδυναμία μετατροπής Infographic — δοκίμασε ξανά.'}`
                          );
                        } finally {
                          setIsDecomposingInfographic(false);
                        }
                      }}
                      className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border font-semibold cursor-pointer transition whitespace-nowrap ${
                        isDecomposingInfographic
                          ? 'bg-[#234978] border-[#234978] text-white opacity-85 cursor-wait'
                          : 'bg-[#fdfbf7] hover:bg-[#ece7dc] border-[#dfd8cb] text-[#234978]'
                      }`}
                      title="Αποσυναρμολόγηση έτοιμου Infographic: καθαρίζει τα παλιά κείμενα και τα μετατρέπει σε επεξεργάσιμα Text boxes (διορθώνοντας και τυπογραφικά λάθη AI!)"
                    >
                      {isDecomposingInfographic ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      <span>{isDecomposingInfographic ? 'Ανάλυση...' : 'Editable Infographic'}</span>
                    </button>
                    <ImageCropDropdown
                      imageCropMode={imageCropMode}
                      onSelectMode={(mode) => {
                        setImageCropMode(mode);
                        lassoPolygonRef.current = [];
                        if (mode === 'freehand') {
                          showToast('✂️ Απλό Λάσο: Σχεδίασε οποιοδήποτε περίγραμμα πάνω στην εικόνα!');
                        } else if (mode === 'rect') {
                          showToast('▭ Ορθογώνιο Crop: Σύρε από γωνία σε γωνία πάνω στην εικόνα!');
                        } else if (mode === 'circle') {
                          showToast('⭕ Κύκλος Crop: Πάτα σε μια άκρη του κύκλου και σύρε προς την απέναντι!');
                        } else if (mode === 'magnetic') {
                          showToast('🧲 Μαγνητικό Λάσο: Πέρασε γύρω από τις ακμές του σχήματος!');
                        }
                      }}
                    />
                    <button
                      onClick={() => {
                        updateActivePage((page) => ({
                          ...page,
                          images: page.images.map((im) =>
                            im.id === selectedImgObj.id
                              ? {
                                  ...im,
                                  dataUrl: im.originalDataUrl || im.dataUrl,
                                  transparentBg: false,
                                  naturalWidth: undefined,
                                  naturalHeight: undefined,
                                  clipPolygon: undefined,
                                  rotation: 0,
                                }
                              : im
                          ),
                        }));
                      }}
                      className="h-8 w-8 rounded-lg bg-[#fdfbf7] hover:bg-[#ece7dc] border border-[#dfd8cb] text-[#2c3e50] flex items-center justify-center cursor-pointer transition shrink-0"
                      title="Επαναφορά εικόνας"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        updateActivePage((page) => ({
                          ...page,
                          images: page.images.filter((im) => im.id !== selectedImgObj.id),
                        }));
                        setSelectedImageId(null);
                      }}
                      className="h-8 w-8 rounded-lg bg-rose-100 hover:bg-rose-200 border border-rose-200 text-rose-700 flex items-center justify-center cursor-pointer transition shrink-0"
                      title="Διαγραφή εικόνας"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

    </>
  );
};
