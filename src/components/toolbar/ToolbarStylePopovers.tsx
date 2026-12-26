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

export const ToolbarStylePopovers: React.FC<{ ctx: EditorTopToolbarCtx }> = ({ ctx }) => {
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
          {/* Fill Transparency Small Dropdown Bar (5% to 95% in 5% steps) */}
          {showFillTransPopover &&
            (() => {
              const selIds =
                selectedStrokeIds.length > 0
                  ? selectedStrokeIds
                  : activeNodeStrokeId
                  ? [activeNodeStrokeId]
                  : activeTool === 'shape' && lastCreatedShapeIdsRef.current.length > 0
                  ? lastCreatedShapeIdsRef.current
                  : [];
              const selSet = new Set(selIds);
              const groupIds = new Set(
                activePage.strokes
                  .filter((s) => selSet.has(s.id) && s.groupId)
                  .map((s) => s.groupId as string)
              );
              const targetStrokes = activePage.strokes.filter(
                (s) => selSet.has(s.id) || (s.groupId && groupIds.has(s.groupId))
              );
              const rawTrans =
                targetStrokes.find((s) => typeof s.fillTransparency === 'number' && s.fillTransparency >= 0 && s.shapeType !== 'banner-accent-solid')
                  ?.fillTransparency ?? fillTransparency;
              const currentTrans = Math.max(0, Math.min(95, Math.round(rawTrans / 5) * 5));
              const rawGrad =
                targetStrokes.find((s) => typeof s.fillGradient === 'number' && s.fillGradient >= 0 && s.shapeType !== 'banner-accent-solid')
                  ?.fillGradient ?? fillGradient;
              const currentGrad = Math.max(0, Math.min(100, Math.round(rawGrad / 5) * 5));
              const previewColor = targetStrokes[0]?.color || strokeColor || '#234978';
              return (
                <div
                  data-ui-panel="true"
                  data-popover-panel="fill-trans"
                  onPointerDown={(e) => e.stopPropagation()}
                  style={{
                    top: fillTransPopoverPos.top,
                    left: fillTransPopoverPos.left,
                  }}
                  className="fixed z-[100015] ipados-liquid-glass bg-[#fdfbf7]/38 backdrop-blur-2xl backdrop-saturate-200 rounded-2xl shadow-[0_16px_40px_-8px_rgba(0,0,0,0.14),0_4px_16px_-2px_rgba(0,0,0,0.05),inset_0_1px_1px_rgba(255,255,255,0.95)] border border-white/85 ring-1 ring-black/5 px-3.5 py-3 flex flex-col gap-2.5 w-[258px] max-w-[calc(100vw-24px)]"
                >
                  {/* 1. Διαφάνεια Γεμίσματος (0% - 95%) */}
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-[11px] font-bold text-[#2c3e50]">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-[#dfd8cb] shadow-2xs shrink-0"
                          style={{
                            backgroundColor: previewColor,
                            opacity: Math.max(0.05, Math.min(1, (100 - currentTrans) / 100)),
                          }}
                        />
                        <span>Διαφάνεια Γεμίσματος</span>
                      </div>
                      <span className="px-2 py-0.5 rounded-lg bg-[#efebe3] border border-[#dfd8cb] text-[#234978] font-extrabold text-[11px]">
                        {currentTrans}%
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => applyFillTransparencyToSelection(Math.max(0, currentTrans - 5))}
                        disabled={currentTrans <= 0}
                        className="w-6 h-6 shrink-0 rounded-full bg-[#efebe3] hover:bg-[#e4ded2] disabled:opacity-40 border border-[#dfd8cb] text-[#2c3e50] hover:text-[#234978] font-bold text-xs flex items-center justify-center cursor-pointer transition"
                        title="Μείωση διαφάνειας (-5%)"
                      >
                        −
                      </button>
                      <input
                        type="range"
                        min={0}
                        max={95}
                        step={5}
                        value={currentTrans}
                        onChange={(e) => applyFillTransparencyToSelection(parseInt(e.target.value, 10))}
                        className="flex-1 h-2 rounded-lg appearance-none cursor-pointer accent-[#234978]"
                        style={{
                          background: `linear-gradient(to right, ${previewColor} 0%, rgba(226,232,240,0.45) 100%)`,
                        }}
                      />
                      <button
                        onClick={() => applyFillTransparencyToSelection(Math.min(95, currentTrans + 5))}
                        disabled={currentTrans >= 95}
                        className="w-6 h-6 shrink-0 rounded-full bg-[#efebe3] hover:bg-[#e4ded2] disabled:opacity-40 border border-[#dfd8cb] text-[#2c3e50] hover:text-[#234978] font-bold text-xs flex items-center justify-center cursor-pointer transition"
                        title="Αύξηση διαφάνειας (+5%)"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  {/* 2. Διαβάθμιση Γεμίσματος (0% επίπεδο → 100% έντονη σκούρο-πάνω προς αχνό-κάτω) */}
                  <div className="flex flex-col gap-1.5 pt-2 border-t border-[#dfd8cb]/75">
                    <div className="flex items-center justify-between text-[11px] font-bold text-[#2c3e50]">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-[#dfd8cb] shadow-2xs shrink-0"
                          style={{
                            background:
                              currentGrad > 0
                                ? `linear-gradient(180deg, #0f172a 0%, ${previewColor} 48%, rgba(255,255,255,0.92) 100%)`
                                : previewColor,
                          }}
                        />
                        <span>Διαβάθμιση</span>
                      </div>
                      <span className="px-2 py-0.5 rounded-lg bg-[#efebe3] border border-[#dfd8cb] text-[#234978] font-extrabold text-[11px]">
                        {currentGrad}%
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => applyFillGradientToSelection(Math.max(0, currentGrad - 5))}
                        disabled={currentGrad <= 0}
                        className="w-6 h-6 shrink-0 rounded-full bg-[#efebe3] hover:bg-[#e4ded2] disabled:opacity-40 border border-[#dfd8cb] text-[#2c3e50] hover:text-[#234978] font-bold text-xs flex items-center justify-center cursor-pointer transition"
                        title="Μείωση διαβάθμισης (-5%)"
                      >
                        −
                      </button>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={currentGrad}
                        onChange={(e) => applyFillGradientToSelection(parseInt(e.target.value, 10))}
                        className="flex-1 h-2 rounded-lg appearance-none cursor-pointer accent-[#234978]"
                        style={{
                          background: `linear-gradient(to right, ${previewColor} 0%, #1e293b 55%, rgba(255,255,255,0.85) 100%)`,
                        }}
                      />
                      <button
                        onClick={() => applyFillGradientToSelection(Math.min(100, currentGrad + 5))}
                        disabled={currentGrad >= 100}
                        className="w-6 h-6 shrink-0 rounded-full bg-[#efebe3] hover:bg-[#e4ded2] disabled:opacity-40 border border-[#dfd8cb] text-[#2c3e50] hover:text-[#234978] font-bold text-xs flex items-center justify-center cursor-pointer transition"
                        title="Αύξηση διαβάθμισης (+5%)"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}

          {/* 12-Step Stroke Thickness Popover (for Pen, Pencil, Highlighter & Eraser) */}
          {showWidthPopover && (
            <div
              data-ui-panel="true"
              data-popover-panel="width"
              onPointerDown={(e) => e.stopPropagation()}
              style={{ top: 'calc(env(safe-area-inset-top, 0px) + 114px)' }}
              className="fixed right-3 sm:right-20 z-[100015] ipados-liquid-glass bg-[#fdfbf7]/38 backdrop-blur-2xl backdrop-saturate-200 rounded-2xl shadow-[0_16px_40px_-8px_rgba(0,0,0,0.14),0_4px_16px_-2px_rgba(0,0,0,0.05),inset_0_1px_1px_rgba(255,255,255,0.95)] border border-white/85 ring-1 ring-black/5 p-4 flex flex-col gap-3 w-72 max-w-[calc(100vw-24px)]"
            >
              <div className="flex items-center justify-between text-xs font-bold text-[#234978]">
                <span>Πάχος Γραμμής (12 Επιλογές)</span>
                <button onClick={() => setShowWidthPopover(false)} className="text-[#64748b] hover:text-[#234978] cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {THICKNESS_PRESETS.map((presetW) => {
                  const isSelected = Math.abs(strokeWidth - presetW) < 0.2;
                  return (
                    <button
                      key={presetW}
                      onClick={() => {
                        applyWidthToSelection(presetW);
                        setWidthSlots((prev: any) => {
                          const next = [...prev];
                          next[activeWidthSlotIdx] = presetW;
                          return next;
                        });
                      }}
                      className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-xl border text-[10px] font-semibold transition cursor-pointer ${
                        isSelected
                          ? 'bg-[#efebe3] border-[#234978] text-[#234978]'
                          : 'bg-[#f7f5f0] border-[#dfd8cb] text-[#2c3e50] hover:bg-[#ece7dc]'
                      }`}
                    >
                      <div className="h-5 flex items-center justify-center">
                        <span
                          className="rounded-lg bg-slate-800"
                          style={{
                            width: Math.min(20, Math.max(3, presetW * 1.3)),
                            height: Math.min(20, Math.max(3, presetW * 1.3)),
                          }}
                        />
                      </div>
                      <span>{presetW}px</span>
                    </button>
                  );
                })}
              </div>

              <div className="pt-1 border-t border-[#e8e2d6]">
                <div className="flex justify-between text-[11px] text-[#64748b] mb-1">
                  <span>Ακριβής Ρύθμιση:</span>
                  <span className="font-bold text-[#234978]">{strokeWidth.toFixed(1)} px</span>
                </div>
                <input
                  type="range"
                  min={0.8}
                  max={24}
                  step={0.2}
                  value={strokeWidth}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    applyWidthToSelection(val);
                    setWidthSlots((prev: any) => {
                      const next = [...prev];
                      next[activeWidthSlotIdx] = val;
                      return next;
                    });
                  }}
                  className="w-full accent-[#234978]"
                />
              </div>
            </div>
          )}

          {/* Color Popover */}
          {showColorPopover && (
            <div
              data-ui-panel="true"
              data-popover-panel="color"
              onPointerDown={(e) => e.stopPropagation()}
              style={{ top: 'calc(env(safe-area-inset-top, 0px) + 114px)' }}
              className="fixed right-3 sm:right-6 z-[100015] ipados-liquid-glass bg-[#fdfbf7]/38 backdrop-blur-2xl backdrop-saturate-200 rounded-2xl shadow-[0_16px_40px_-8px_rgba(0,0,0,0.14),0_4px_16px_-2px_rgba(0,0,0,0.05),inset_0_1px_1px_rgba(255,255,255,0.95)] border border-white/85 ring-1 ring-black/5 p-3.5 flex flex-col gap-2.5 w-64 max-w-[calc(100vw-24px)]"
            >
              <div className="flex items-center justify-between text-xs font-bold text-[#234978]">
                <span>{activeTool === 'highlighter' ? 'Παλέτα Υπογραμμιστή' : 'Παλέτα Χρωμάτων'}</span>
                <button onClick={() => setShowColorPopover(false)} className="text-[#64748b] hover:text-[#234978] cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {(activeTool === 'highlighter' ? HIGHLIGHTER_PRESET_COLORS : PRESET_COLORS).map((c) => (
                  <button
                    key={c}
                    onClick={() => {
                      applyColorToSelection(c);
                      if (!colorSlots.slice(0, 5).some((pc: any) => areColorsSimilar(pc, c, 22))) {
                        setColorStripPage(1);
                        colorStripRef.current?.scrollTo({ left: 152, behavior: 'smooth' });
                      }
                    }}
                    className={`w-7 h-7 rounded-full border border-[#dfd8cb] mx-auto cursor-pointer transition ${
                      strokeColor.toLowerCase() === c.toLowerCase()
                        ? 'ring-2 ring-offset-1 ring-[#234978] scale-110'
                        : 'hover:scale-105'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#e8e2d6] text-xs">
                <span className="text-[11px] font-semibold text-[#64748b] leading-tight">Επιλογή Νέου Χρώματος:</span>
                <label
                  className="relative w-20 h-8 rounded-md cursor-pointer border border-[#d6cfc2] shadow-inner overflow-hidden shrink-0 hover:scale-[1.03] active:scale-[0.98] transition-transform"
                  title="Κλικ για επιλογή απόχρωσης από το φάσμα"
                  style={{
                    background: `linear-gradient(to top, rgba(15,23,42,0.72) 0%, rgba(15,23,42,0) 62%), linear-gradient(to right, rgba(255,255,255,0.9) 0%, ${strokeColor} 78%)`,
                  }}
                >
                  <input
                    type="color"
                    value={strokeColor}
                    onChange={(e) => {
                      const c = e.target.value;
                      applyColorToSelection(c, { skipRecentRecord: true });
                      if (recentColorDebounceTimerRef.current) {
                        clearTimeout(recentColorDebounceTimerRef.current);
                      }
                      recentColorDebounceTimerRef.current = setTimeout(() => {
                        recordRecentColor(c);
                        if (!colorSlots.slice(0, 5).some((pc: any) => areColorsSimilar(pc, c, 22))) {
                          setColorStripPage(1);
                          colorStripRef.current?.scrollTo({ left: 152, behavior: 'smooth' });
                        }
                      }, 250);
                    }}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                </label>
              </div>
            </div>
          )}

    </>
  );
};
