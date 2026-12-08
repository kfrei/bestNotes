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

export interface EditorTopToolbarCtx {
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

export const EditorTopToolbar: React.FC<{ ctx: EditorTopToolbarCtx }> = ({ ctx }) => {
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
          {/* =========================================================================
              2A. LIVE PDF INTERACTIVE PLAYER BAR (Appears ONLY when isLivePdfMode is ON)
             ========================================================================= */}
          {/* Superseded by StudentLivePdfHeader at the top of the app when isLivePdfMode is ON */}
          {false && isLivePdfMode && (() => {
            const anyLivePdfSimPlaying =
              isSimulating ||
              (isSpringSimulating && !isSpringPaused) ||
              (activePage.forceSims || []).some((s) => !s.isPaused) ||
              (activePage.atomSims || []).some((s) => s.isRotating !== false);
            return (
              <div
                data-sticky-app-nav="true"
                style={{ touchAction: 'manipulation', zIndex: 100002 }}
                className="sticky top-0 z-30 flex items-center justify-between px-4 py-1.5 bg-[#f7f5f0] text-[#1b2a4a] border-b border-[#dfd8cb] shadow-xs shrink-0 gap-3 overflow-x-auto"
              >
                <div className="flex items-center gap-2.5 text-xs">
                  <span className="px-2.5 py-1 rounded-md bg-[#1b2a4a] text-white text-[11px] font-bold tracking-wide shrink-0 shadow-2xs">
                    LIVE PDF
                  </span>
                  <span className="text-[#5c687a] font-medium hidden md:inline">
                    Χωρίς εργαλεία σχεδίασης/επεξεργασίας — Κάντε κλικ στις προσομοιώσεις (Διακόπτης ON/OFF, Εκκρεμές, Ελατήριο, Διανύσματα, 3D Μόρια)
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const nextPlay = !anyLivePdfSimPlaying;
                      if ((activePage.circuitSims || []).length > 0) setIsSimulating(nextPlay);
                      if ((activePage.springSims || []).length > 0) {
                        setIsSpringSimulating(true);
                        setIsSpringPaused(!nextPlay);
                      }
                      updateActivePage(
                        (page) => ({
                          ...page,
                          forceSims: (page.forceSims || []).map((s) => ({ ...s, isPaused: !nextPlay })),
                          atomSims: (page.atomSims || []).map((s) => ({ ...s, isRotating: nextPlay })),
                        }),
                        false
                      );
                    }}
                    className={`flex items-center gap-1.5 px-3 py-1 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                      anyLivePdfSimPlaying
                        ? 'bg-emerald-600 hover:bg-emerald-700 border-emerald-600 text-white shadow-2xs'
                        : 'bg-[#fdfbf7] hover:bg-[#efebe3] border-[#dfd8cb] text-[#1b2a4a]'
                    }`}
                    title="Εκκίνηση / Παύση όλων των προσομοιώσεων της σελίδας"
                  >
                    {anyLivePdfSimPlaying ? (
                      <Pause className="w-3.5 h-3.5" />
                    ) : (
                      <Play className="w-3.5 h-3.5" />
                    )}
                    <span>Play / Stop Όλων</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleDownloadActiveNotebookPdf()}
                    className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#fdfbf7] hover:bg-[#efebe3] border border-[#dfd8cb] text-[#1b2a4a] text-xs font-semibold transition cursor-pointer"
                    title="Λήψη κλασικού στατικού αρχείου PDF (.pdf) με στιγμιότυπο όλων των προσομοιώσεων"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#234978]" />
                    <span>Κλασικό PDF (.pdf)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsLivePdfMode(false)}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#efebe3] hover:bg-[#fae8e8] border border-[#dfd8cb] hover:border-[#f3d4d4] text-[#475569] hover:text-[#b91c1c] text-xs font-semibold transition cursor-pointer"
                    title="Επιστροφή στα εργαλεία σχεδίασης και επεξεργασίας"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Έξοδος</span>
                  </button>
                </div>
              </div>
            );
          })()}

          {/* =========================================================================
              2. AUTHENTIC GOODNOTES 6 LIGHT TOOLBAR (#F4F5F7)
                 Always Sticky / Pinned below Header like a Native iPad App!
             ========================================================================= */}
          <div
            data-sticky-app-nav="true"
            style={{ touchAction: 'manipulation', zIndex: 100002 }}
            className={`${
              isCleanProjectorMode || isLivePdfMode ? 'hidden' : 'relative z-30 flex pointer-events-auto'
            } items-center justify-center sm:justify-start min-[900px]:justify-center lg:justify-between px-1 sm:px-1.5 lg:px-2.5 xl:px-4 py-1.5 bg-[#f7f5f0]/38 backdrop-blur-xl backdrop-saturate-180 border-b border-white/60 shadow-[0_6px_22px_-8px_rgba(27,42,74,0.10)] shrink-0 gap-1 sm:gap-1.5 xl:gap-2 overflow-x-auto overscroll-contain`}
          >
            {/* Left Quick Status: Pencil Only Mode + Tidy Handwriting + Paste */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => setPencilOnlyMode(!pencilOnlyMode)}
                className={`flex items-center gap-1 xl:gap-1.5 px-1.5 sm:px-2 xl:px-2.5 py-1 rounded-lg text-[10px] sm:text-[11px] font-semibold whitespace-nowrap transition cursor-pointer ${
                  pencilOnlyMode
                    ? 'bg-[#234978] text-white shadow-xs'
                    : 'bg-[#fdfbf7] text-[#2c3e50] border border-[#dfd8cb] hover:bg-[#ece7dc]'
                }`}
                title="Palm Rejection: Όταν είναι ON, μόνο το Apple Pencil γράφει"
              >
                <Pen className="w-3 h-3 shrink-0" />
                <span className="xl:hidden">{pencilOnlyMode ? 'Pencil' : 'All'}</span>
                <span className="hidden xl:inline">{pencilOnlyMode ? 'Pencil Only' : 'All Touch'}</span>
              </button>

              {/*
                NOTE: "Στρώσιμο" button temporarily hidden until final phase per user request:
                <button
                  onClick={_handleBeautifySelected}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-indigo-50 text-indigo-600 border border-indigo-200 text-[11px] font-semibold transition cursor-pointer"
                  title="Εγγενές Στρώσιμο Ελληνικού Χειρογράφου & Συμβόλων (=, κλάσματα)"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">Στρώσιμο</span>
                </button>
              */}
            </div>

      {/* Center: Goodnotes 6 Iconic Pill Toolbar (Lightweight Reader & Highlighter Mode when isLightweightDocMode is true) */}
            <div className="flex items-center gap-0.5 xl:gap-1 bg-[#fdfbf7]/68 backdrop-blur-md px-1 sm:px-1.5 xl:px-2 py-1 rounded-lg shadow-[0_2px_10px_-3px_rgba(27,42,74,0.08),inset_0_1px_0_rgba(255,255,255,0.92)] border border-white/85 shrink-0">
              {[
                { id: 'pen', title: 'Pen (Μολύβι / Στυλό + Αυτόματο Πλαίσιο/Κύκλος με κράτημα) — P / Π', tip: 'tool-pen', icon: Pen },
                { id: 'eraser', title: 'Erase (Σβήστρα) — E / Ε', tip: 'tool-eraser', icon: Eraser },
                { id: 'highlighter', title: 'Highlight (Υπογραμμιστής) — H / Η', tip: 'tool-highlighter', icon: Highlighter },
                { id: 'shape', title: 'Objects (Σχήματα) — O / Ο', tip: 'tool-shape', icon: Shapes },
                { id: 'text', title: 'Text (Κείμενο) — T / Τ', tip: 'tool-text', icon: Type },
                { id: 'rect-lasso', title: 'Rectangular Select (Επιλογή με Ορθογώνιο πλαίσιο)', tip: 'tool-rect-lasso', icon: RectSelectIcon },
                { id: 'lasso', title: 'Select (Ελεύθερη Επιλογή Λάσο) — S / Σ', tip: 'tool-lasso', icon: Lasso },
                { id: 'direct-node', title: 'Nodes (Κόμβοι) — N / Ν', tip: 'tool-direct-node', icon: BezierNodesIcon },
                { id: 'align-objects', title: 'Justification / Κεντράρισμα & Στοίχιση Αντικειμένων — J / Ξ', tip: 'align-center-xy', icon: AlignObjectsIcon },
                { id: 'laser', title: 'Laser (Κόκκινο Laser) — L / Λ', tip: 'tool-laser', icon: Radio },
              ]
                .filter((tool) =>
                  isLightweightDocMode
                    ? ['pen', 'highlighter', 'eraser', 'rect-lasso', 'lasso', 'laser'].includes(tool.id)
                    : true
                )
                .map((tool) => {
                const Icon = tool.icon;
                const isActive =
                  tool.id === 'align-objects'
                    ? activeTool === 'lasso' && showAlignSubBar
                    : tool.id === 'rect-lasso'
                    ? activeTool === 'lasso' && !showAlignSubBar && lassoMode === 'rect'
                    : tool.id === 'lasso'
                    ? activeTool === 'lasso' && !showAlignSubBar && lassoMode === 'freehand'
                    : activeTool === tool.id;
                return (
                  <button
                    key={tool.id}
                    onClick={() => {
                      if (tool.id === 'align-objects') {
                        if (activeTool === 'lasso' && showAlignSubBar) {
                          setShowToolSubBar((s: any) => !s);
                        } else {
                          setActiveTool('lasso');
                          setShowAlignSubBar(true);
                          setShowToolSubBar(true);
                        }
                        setImageCropMode('none');
                        return;
                      }
                      if (tool.id === 'rect-lasso' || tool.id === 'lasso') {
                        const targetMode =
                          tool.id === 'rect-lasso' || activeTool !== 'lasso'
                            ? 'rect'
                            : 'freehand';
                        setShowAlignSubBar(false);
                        lassoModeRef.current = targetMode;
                        setLassoMode(targetMode);
                        setActiveTool('lasso');
                        setShowToolSubBar(true);
                        if (!selectedTextId && !editingTextId) {
                          setSelectedTextId(null);
                          setEditingTextId(null);
                        }
                        setImageCropMode('none');
                        return;
                      }
                      setShowAlignSubBar(false);
                      if (tool.id === 'pen' || tool.id === 'pencil' || tool.id === 'highlighter') {
                        setFillStyle('none');
                        if (tool.id === 'pen' || tool.id === 'pencil') {
                          setShapePreset('auto');
                          snappedCurrentStrokeRef.current = null;
                          lastCreatedShapeIdsRef.current = [];
                        }
                        if (tool.id === 'pen' && activeTool !== 'pen') {
                          setActiveWidthSlotIdx(lastPenWidthRef.current.slotIdx);
                          setStrokeWidth(lastPenWidthRef.current.width);
                        }
                      } else if (tool.id === 'shape') {
                        let minIdx = 0;
                        for (let i = 1; i < widthSlots.length; i++) {
                          if (widthSlots[i] < widthSlots[minIdx]) minIdx = i;
                        }
                        setActiveWidthSlotIdx(minIdx);
                        setStrokeWidth(widthSlots[minIdx] ?? 2.0);
                      }
                      if (activeTool === tool.id && !showAlignSubBar && tool.id !== 'eraser' && tool.id !== 'text' && tool.id !== 'shape') {
                        setShowToolSubBar((s: any) => !s);
                      } else {
                        if (tool.id === 'direct-node' && selectedStrokeIds.length > 0) {
                          const selCandidate = activePage.strokes.find((s) => s.id === selectedStrokeIds[0]);
                          if (selCandidate && isShapeWithoutNodes(selCandidate)) {
                            setActiveNodeStrokeId(null);
                            setActiveTool('lasso');
                            showToast('ℹ️ Το ελατήριο, η αντίσταση και τα 3D σχήματα δεν έχουν Nodes (μετασχηματίζονται με το Λάσο).');
                            return;
                          }
                        }
                        if (tool.id === 'eraser' && activeTool !== 'eraser') {
                          setEraserSubType('stroke');
                        }
                        setActiveTool(tool.id as ToolType);
                        setShowToolSubBar(true);
                        if (tool.id === 'direct-node' && selectedStrokeIds.length > 0 && !activeNodeStrokeId) {
                          setActiveNodeStrokeId(selectedStrokeIds[0]);
                        } else if (tool.id !== 'lasso' && tool.id !== 'direct-node') {
                          setSelectedStrokeIds((prev) => (prev.length === 0 ? prev : []));
                          setActiveNodeStrokeId(null);
                          setSelectedImageId(null);
                          if (
                            heatSim.activeHeatSim?.selectedObjectId ||
                            (heatSim.activeHeatSim?.selectedObjectIds &&
                              heatSim.activeHeatSim.selectedObjectIds.length > 0)
                          ) {
                            heatSim.setSelectedObjectIds([]);
                          }
                        }
                        if (tool.id !== 'text') {
                          setEditingCaretRange(null);
                          setSelectedTextId(null);
                          setEditingTextId(null);
                        } else {
                          const existingTxtId =
                            editingTextId ||
                            selectedTextId ||
                            (selectedLassoTextIds.length > 0 ? selectedLassoTextIds[0] : null);
                          const existingTxtObj = existingTxtId
                            ? (activePage.texts || []).find((t) => t.id === existingTxtId)
                            : undefined;
                          if (existingTxtObj) {
                            const txtLen = (existingTxtObj.text || '').length;
                            const savedRng = activeTextRangeRef.current;
                            const caretStart =
                              savedRng && savedRng.textId === existingTxtObj.id
                                ? Math.max(0, Math.min(txtLen, savedRng.start))
                                : txtLen;
                            const caretEnd =
                              savedRng &&
                              savedRng.textId === existingTxtObj.id &&
                              savedRng.end > savedRng.start
                                ? Math.max(caretStart, Math.min(txtLen, savedRng.end))
                                : caretStart;
                            focusAndPlaceCaretInTextBox(existingTxtObj.id, caretStart, caretEnd);
                          } else {
                            const pW = getPageLogicalWidth(activePage);
                            const pH = getPageLogicalHeight(activePage);
                            const newTxt: TextObject = {
                              id: `txt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                              x: Math.round(pW * 0.25),
                              y: Math.round(Math.min(pH * 0.25, 220)),
                              text: '',
                              color: strokeColor,
                              fontSize: textFontSize,
                              bold: textBold,
        shadow: textShadow,
                              fontFamily: textFontFamily,
                              layerId: activeLayerId,
                            };
                            lastTextCreatedTimeRef.current = performance.now();
                            updateActivePage((page) => ({
                              ...page,
                              texts: [...(page.texts || []), newTxt],
                            }));
                            setEditingCaretRange({ textId: newTxt.id, start: 0, end: 0 });
                            setSelectedTextId(newTxt.id);
                            setEditingTextId(newTxt.id);
                          }
                        }
                      }
                      setImageCropMode('none');
                    }}
                    className={`${
                      tool.id === 'pen' ||
                      tool.id === 'eraser' ||
                      tool.id === 'highlighter' ||
                      tool.id === 'text' ||
                      tool.id === 'lasso' ||
                      tool.id === 'laser'
                        ? 'inline-flex'
                        : 'hidden sm:inline-flex'
                    } p-1.5 xl:p-2 rounded-lg transition cursor-pointer ${
                      isActive
                        ? 'bg-[#234978] text-white shadow-xs scale-105'
                        : 'text-[#475569] hover:bg-[#ece7dc] hover:text-[#234978]'
                    }`}
                    data-rich-tip={tool.tip}
                    aria-label={tool.title}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                );
              })}

              <div className="hidden sm:block h-5 w-px bg-[#dfd8cb] mx-0.5" />

              <div className="hidden sm:flex items-center gap-0.5 xl:gap-1">
              {isLightweightDocMode ? (
                <span
                  className="px-2.5 py-1 rounded-lg bg-[#efebe3] border border-[#dfd8cb] text-[#234978] text-[11px] font-bold whitespace-nowrap select-none"
                  title="Ενεργός Κόφτης για PDF / Εικόνες: Γρήγορη ανάγνωση, υπογράμμιση και αυτόματο πλαίσιο/κύκλος"
                >
                  Απλή Ανάγνωση & Υπογράμμιση
                </span>
              ) : (
                <>
                  {/* Upload Photo / PDF / .goodnotes from Device + Direct 1-Click Paste + Sample Physics Image + Ruler + Math/LaTeX + Layers */}
                  <button
                    onClick={() => fileInputImageRef.current?.click()}
                    className="p-1.5 xl:p-2 rounded-lg text-[#475569] hover:bg-[#ece7dc] hover:text-[#234978] transition cursor-pointer"
                    data-rich-tip="tool-import"
                    aria-label="Εισαγωγή Εικόνας, PDF ή .goodnotes"
                  >
                    <Upload className="w-4 h-4" />
                  </button>

                  <button
                    onClick={handlePaste}
                    style={{ WebkitTouchCallout: 'default', WebkitUserSelect: 'auto', userSelect: 'auto' }}
                    className="p-1.5 xl:p-2 rounded-lg text-[#475569] hover:bg-[#ece7dc] hover:text-[#234978] transition cursor-pointer"
                    data-rich-tip="tool-paste"
                    aria-label="Άμεση Επικόλληση"
                  >
                    <ClipboardPaste className="w-4 h-4" />
                  </button>

                  <button
                    data-popover-trigger="library"
                    onClick={toggleImagesLibrary}
                    className={`relative p-1.5 xl:p-2 rounded-lg transition cursor-pointer ${
                      showShapeLibraryPanel
                        ? 'bg-[#234978] text-white shadow-xs'
                        : 'text-[#475569] hover:bg-[#ece7dc] hover:text-[#234978]'
                    }`}
                    data-rich-tip="tool-stickers"
                    aria-label="Συλλογή Εικόνων & Σχημάτων"
                  >
                    <ImageIcon className="w-4 h-4" />
                    {shapeLibrary.length > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[15px] h-[15px] px-1 rounded-lg bg-[#234978] text-white text-[9px] font-bold flex items-center justify-center border border-[#fdfbf7]">
                        {shapeLibrary.length}
                      </span>
                    )}
                  </button>

                  <button
                    onClick={toggleRuler}
                    className={`p-1.5 xl:p-2 rounded-lg transition cursor-pointer ${
                      rulerState.visible ? 'bg-[#234978] text-white shadow-xs' : 'text-[#475569] hover:bg-[#ece7dc] hover:text-[#234978]'
                    }`}
                    data-rich-tip="tool-ruler"
                    aria-label="Χάρακας"
                  >
                    <Ruler className="w-4 h-4" />
                  </button>

                  <button
                    data-popover-trigger="math"
                    onClick={() => {
                      setShowMathModal((v: any) => {
                        const next = !v;
                        if (next) {
                          const selMathTxt = (activePage.texts || []).find(
                            (t) => t.id === selectedTextId && t.isMath
                          );
                          if (selMathTxt?.latex) {
                            setMathInput(selMathTxt.latex);
                          }
                        }
                        return next;
                      });
                    }}
                    className={`p-1.5 xl:p-2 rounded-lg transition cursor-pointer ${
                      showMathModal
                        ? 'bg-[#234978] text-white shadow-xs'
                        : 'text-[#475569] hover:bg-[#ece7dc] hover:text-[#234978]'
                    }`}
                    data-rich-tip="tool-calc"
                    aria-label="LaTeX & Επίλυση Εξίσωσης (CAS)"
                  >
                    <Calculator className="w-4 h-4" />
                  </button>

                  <button
                    data-popover-trigger="layers"
                    onClick={() => {
                      setShowLayersPanel((v: any) => !v);
                      setShowShapeLibraryPanel(false);
                      setShowWidthPopover(false);
                      setShowColorPopover(false);
                    }}
                    className={`p-1.5 xl:p-2 rounded-lg transition cursor-pointer ${
                      showLayersPanel ? 'bg-[#234978] text-white shadow-xs' : 'text-[#475569] hover:bg-[#ece7dc] hover:text-[#234978]'
                    }`}
                    data-rich-tip="tool-layers"
                    aria-label="Layers (Επίπεδα)"
                  >
                    <Layers className="w-4 h-4" />
                  </button>

                  {/* Simulation Mode Button (Gear with Play Icon inside) right next to Layers! */}
                  <button
                    data-popover-trigger="simulation"
                    onClick={() => {
                      setShowShapeLibraryPanel(false);
                      setShowWidthPopover(false);
                      setShowColorPopover(false);
                      setActiveNodeStrokeId(null);

                      setShowSimulationPanel((v: any) => {
                        const next = !v;
                        if (next) {
                          // Automatically detect and open the exact simulation tab (and sub-tab) present on the active page!
                          syncSimCategoryToPage(activePage);
                        } else {
                          // When closing the panel, pause active motion while keeping all simulations visible on paper
                          if (isSimulating) setIsSimulating(false);
                          if (isSpringSimulating && !isSpringPaused) setIsSpringPaused(true);
                          if (!showHeatStopwatch && heatSim.activeHeatSim?.isRunning) {
                            heatSim.pauseHeatingAndSim();
                          }
                          const curF = getActiveForceSim(activePage);
                          if (curF && curF.mode === 'pendulum' && !curF.isPaused && !showPendulumStopwatch) {
                            const pSt = pendulumPhysRef.current[curF.id];
                            updateActivePage(
                              (p) => ({
                                ...p,
                                forceSims: (p.forceSims || []).map((f) =>
                                  f.id === curF.id
                                    ? { ...f, isPaused: true, pendulumAngleRad: pSt?.ang ?? f.pendulumAngleRad }
                                    : f
                                ),
                              }),
                              false
                            );
                          }
                          queueMicrotask(() => renderStaticSceneRef.current?.());
                        }
                        // Do NOT reset simActiveCategory when closing, so user's active tab is preserved!
                        return next;
                      });
                    }}
                    className={`relative flex items-center justify-center p-1.5 xl:gap-1.5 xl:px-2.5 xl:py-1.5 rounded-lg xl:rounded-xl font-bold text-[11px] transition cursor-pointer ${
                      (showSimulationPanel && simActiveCategory !== null) ||
                      (isSimulating && getValidCircuitSims(activePage).length > 0) ||
                      (isSpringSimulating && getValidSpringSims(activePage).length > 0) ||
                      showSimulationPanel
                        ? 'bg-[#234978] text-white shadow-xs'
                        : 'text-[#475569] hover:bg-[#ece7dc] hover:text-[#234978] xl:bg-[#efebe3] xl:text-[#2c3e50] xl:hover:bg-[#e4ded2] xl:border xl:border-[#dfd8cb]'
                    }`}
                    data-rich-tip="tool-sim"
                    aria-label="Προσομοίωση Φυσικής"
                  >
                    <svg
                      className="w-4 h-4 shrink-0"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <circle cx="12" cy="12" r="8.2" strokeDasharray="3.2 2.0" />
                      <polygon
                        points="10,8.5 16,12 10,15.5"
                        fill="currentColor"
                        stroke="none"
                      />
                    </svg>
                    <span className="hidden xl:inline">Sim</span>
                    {((isSimulating && getValidCircuitSims(activePage).length > 0) ||
                      (isSpringSimulating && getValidSpringSims(activePage).length > 0)) && (
                      <span className="w-2 h-2 rounded-full bg-[#34d399]" />
                    )}
                  </button>
                </>
              )}
              </div>
            </div>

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
                const isLightInkPreview = inkLuminance > 0.72;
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
                                  ? 'bg-[#b0a48f]'
                                  : 'bg-[#c4baaa]/85 hover:bg-[#b0a48f]'
                                : isMatched
                                ? 'bg-[#efebe3]'
                                : 'hover:bg-[#ece7dc]'
                            }`}
                            style={
                              isMatched
                                ? {
                                    boxShadow: isLightInkPreview
                                      ? `0 0 0 2px #9c907b, inset 0 0 0 1.5px ${effectiveInkPreviewColor}`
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
                            ? 'bg-[#b0a48f] hover:bg-[#a39782] shadow-2xs'
                            : 'bg-[#efebe3] hover:bg-[#e4ded2]'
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
                              ? 'bg-[#9e927d] border-[#8c806c] shadow-xs'
                              : 'bg-[#b0a48f] border-[#9e927d] hover:bg-[#a39782]'
                            : effectiveDashed
                            ? 'bg-[#d6cbb8] border-[#c2b59f] shadow-xs'
                            : 'bg-[#efebe3] border-[#dfd8cb] hover:bg-[#e4ded2]'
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
                                ? isLightInkPreview
                                  ? '#2c2419'
                                  : '#ffffff'
                                : activeFillColor,
                            textShadow:
                              effectiveFilled && fillAlpha >= 0.55 && !isLightInkPreview
                                ? '0 1px 2px rgba(0,0,0,0.45)'
                                : isLightInkPreview && !(effectiveFilled && fillAlpha >= 0.55)
                                ? '0 0.5px 1.5px rgba(0,0,0,0.28)'
                                : undefined,
                          }}
                          className={`relative overflow-hidden px-2 xl:px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap border-[1.5px] transition cursor-pointer ${
                            isLightInkPreview && !(effectiveFilled && fillAlpha >= 0.55)
                              ? 'bg-[#b0a48f] hover:bg-[#a39782]'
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
                            const popW = 248;
                            const idealLeft = rect.left + rect.width / 2 - popW / 2;
                            const clampedLeft = Math.max(12, Math.min(window.innerWidth - popW - 12, idealLeft));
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
          </div>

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
                  className="fixed z-[100015] ipados-liquid-glass bg-[#fdfbf7]/38 backdrop-blur-2xl backdrop-saturate-200 rounded-2xl shadow-[0_16px_40px_-8px_rgba(0,0,0,0.14),0_4px_16px_-2px_rgba(0,0,0,0.05),inset_0_1px_1px_rgba(255,255,255,0.95)] border border-white/85 ring-1 ring-black/5 px-3.5 py-3 flex flex-col gap-2.5 w-[258px]"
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

          {/* Permanent Fixed-Height Contextual Sub-Bar Dock (h-[44px] — 0px vertical notebook jump on Web & iPadOS!) */}
          {!isCleanProjectorMode && !isLivePdfMode && (() => {
            const hasContextualSubBarContent = Boolean(
              !isMoveOnlyLassoSelection &&
              showToolSubBar &&
              (activeTool === 'shape' ||
                activeTool === 'text' ||
                (activeTool === 'lasso' && showAlignSubBar) ||
                selectedTextId !== null ||
                editingTextId !== null ||
                (activeTool !== 'direct-node' &&
                  (selectedStrokeIds.length > 0 ||
                    selectedLassoTextIds.length > 0 ||
                    Boolean(selectedReactionSimId) ||
                    selectedReactionSimIds.length > 0 ||
                    Boolean(selectedImgObj) ||
                    Boolean(heatSim.activeHeatSim?.selectedObjectId || (heatSim.activeHeatSim?.selectedObjectIds && heatSim.activeHeatSim.selectedObjectIds.length > 0)))) ||
                activeTool === 'eraser')
            );
            return (
              <div className="relative z-30 h-0 w-full overflow-visible shrink-0 pointer-events-none">
                <div className="absolute top-0 left-0 right-0 flex items-center justify-center h-[46px] px-3 pointer-events-none">
                  {hasContextualSubBarContent && (
                    <div
                      data-contextual-subbar="true"
                      style={{ touchAction: 'manipulation' }}
                      className="pointer-events-auto inline-flex items-center justify-center flex-nowrap gap-2 max-w-full px-2 h-[42px] rounded-xl bg-[#f1f3f6]/45 backdrop-blur-xl backdrop-saturate-150 border border-white/70 shadow-[0_8px_24px_-8px_rgba(15,23,42,0.14)] text-xs"
                    >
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

                      {/* Greek Font Style Selector: Shows 4 fonts at a time (Καλλιγραφική, Πένα, Fun, Diary) with horizontal swipe/scroll for the rest */}
                      <div
                        onWheel={(e) => {
                          if (e.deltaY !== 0 && !e.deltaX) {
                            e.preventDefault();
                            e.currentTarget.scrollLeft += e.deltaY;
                          }
                        }}
                        onTouchStart={(e) => {
                          e.stopPropagation();
                          lastTextBarDirectTapTimeRef.current = performance.now();
                        }}
                        onTouchMove={(e) => {
                          e.stopPropagation();
                          lastTextBarDirectTapTimeRef.current = performance.now();
                        }}
                        ref={(el) => {
                          if (!el || el.dataset.initScrollDone === '1') return;
                          el.dataset.initScrollDone = '1';
                          const savedScroll = fontStripScrollLeftRef.current;
                          if (savedScroll > 0) {
                            el.scrollLeft = savedScroll;
                          }
                          const activeBtn = el.querySelector('[aria-pressed="true"]') as HTMLElement | null;
                          if (activeBtn && el.scrollWidth > el.clientWidth + 2) {
                            const btnLeft = activeBtn.offsetLeft;
                            const btnRight = btnLeft + activeBtn.offsetWidth;
                            const viewLeft = el.scrollLeft;
                            const viewRight = viewLeft + el.clientWidth;
                            if (btnLeft < viewLeft + 2 || btnRight > viewRight - 2) {
                              const targetScroll = Math.max(
                                0,
                                btnLeft - (el.clientWidth - activeBtn.offsetWidth) / 2
                              );
                              el.scrollLeft = targetScroll;
                              fontStripScrollLeftRef.current = el.scrollLeft;
                            }
                          }
                        }}
                        onScroll={(e) => {
                          fontStripScrollLeftRef.current = e.currentTarget.scrollLeft;
                        }}
                        onMouseDown={(e) => {
                          // Prevent losing <textarea> focus while clicking/dragging font strip
                          e.preventDefault();
                        }}
                        onPointerDown={(e) => {
                          lastTextBarDirectTapTimeRef.current = performance.now();
                          if (e.pointerType === 'mouse' || e.pointerType === 'pen') {
                            const el = e.currentTarget;
                            el.dataset.dragPointerId = String(e.pointerId);
                            el.dataset.dragStartX = String(e.clientX);
                            el.dataset.dragScrollLeft = String(el.scrollLeft);
                            el.dataset.wasDragged = '0';
                            el.dataset.isDragging = '1';
                          }
                        }}
                        onPointerMove={(e) => {
                          const el = e.currentTarget;
                          if (
                            (e.pointerType === 'mouse' || e.pointerType === 'pen') &&
                            el.dataset.isDragging === '1' &&
                            (e.buttons === 1 || e.pressure > 0)
                          ) {
                            const startX = Number(el.dataset.dragStartX || 0);
                            const origScroll = Number(el.dataset.dragScrollLeft || 0);
                            const dx = e.clientX - startX;
                            if (Math.abs(dx) > 12) {
                              if (el.dataset.wasDragged !== '1') {
                                el.dataset.wasDragged = '1';
                                try {
                                  el.setPointerCapture(e.pointerId);
                                } catch {
                                  // ignore
                                }
                              }
                              el.scrollLeft = origScroll - dx;
                            }
                          }
                        }}
                        onPointerUp={(e) => {
                          lastTextBarDirectTapTimeRef.current = performance.now();
                          const el = e.currentTarget;
                          el.dataset.isDragging = '0';
                          if (el.dataset.wasDragged === '1') {
                            try {
                              if (el.hasPointerCapture(e.pointerId)) {
                                el.releasePointerCapture(e.pointerId);
                              }
                            } catch {
                              // ignore
                            }
                            window.setTimeout(() => {
                              el.dataset.wasDragged = '0';
                            }, 80);
                          }
                        }}
                        onPointerLeave={(e) => {
                          const el = e.currentTarget;
                          if (el.dataset.isDragging === '1' && el.dataset.wasDragged !== '1') {
                            el.dataset.isDragging = '0';
                          }
                        }}
                        onPointerCancel={(e) => {
                          const el = e.currentTarget;
                          el.dataset.isDragging = '0';
                          el.dataset.wasDragged = '0';
                          try {
                            if (el.hasPointerCapture(e.pointerId)) {
                              el.releasePointerCapture(e.pointerId);
                            }
                          } catch {
                            // ignore
                          }
                        }}
                        style={{
                          touchAction: 'pan-x',
                          WebkitOverflowScrolling: 'touch',
                        }}
                        className="relative flex items-center gap-0.5 bg-[#ece7dc] p-0.5 rounded-lg border border-[#dfd8cb] max-w-[266px] overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden overscroll-contain touch-pan-x select-none shrink-0"
                        title="Σύρε για περισσότερες γραμματοσειρές"
                      >
                        {(
                          [
                            { id: 'calligraphic', label: 'Καλλιγραφική' },
                            { id: 'marker', label: 'Πένα' },
                            { id: 'niki', label: 'Νίκη' },
                            { id: 'fun', label: 'Fun' },
                            { id: 'pop', label: 'Pop' },
                            { id: 'diary', label: 'Diary' },
                            { id: 'mansalva', label: 'Μαρκαδόρος' },
                            { id: 'handwritten', label: 'Χειρόγραφο' },
                            { id: 'neohellenic', label: 'Ρέουσα' },
                            { id: 'sans', label: 'Τυπωμένο' },
                          ] as { id: TextFontStyle; label: string }[]
                        ).map((fOpt) => {
                          const isSelectedFont = currentFontFamily === fOpt.id;
                          return (
                            <button
                              key={fOpt.id}
                              type="button"
                              aria-pressed={isSelectedFont}
                              onMouseDown={(e) => {
                                // Keep <textarea> focus when clicking a font
                                e.preventDefault();
                              }}
                              onClick={(e) => {
                                const btnEl = e.currentTarget;
                                const parent = btnEl.parentElement;
                                if (parent && parent.dataset.wasDragged === '1') {
                                  parent.dataset.wasDragged = '0';
                                  return;
                                }
                                applyFontFamily(fOpt.id);
                                // On very narrow screens where the pill overflows horizontally, keep the clicked button visible without jumping away
                                if (parent && parent.scrollWidth > parent.clientWidth + 2) {
                                  const parentRect = parent.getBoundingClientRect();
                                  const btnRect = btnEl.getBoundingClientRect();
                                  if (btnRect.left < parentRect.left + 2) {
                                    parent.scrollBy({
                                      left: btnRect.left - parentRect.left - 6,
                                      behavior: 'smooth',
                                    });
                                  } else if (btnRect.right > parentRect.right - 2) {
                                    parent.scrollBy({
                                      left: btnRect.right - parentRect.right + 6,
                                      behavior: 'smooth',
                                    });
                                  }
                                }
                              }}
                              style={{ ...getTextFontCss(fOpt.id, currentBold), lineHeight: 1.15 }}
                              className={`px-2.5 py-0.5 rounded-lg text-[11px] transition cursor-pointer shrink-0 whitespace-nowrap ${
                                isSelectedFont
                                  ? 'bg-[#234978] text-white font-semibold shadow-xs ring-1 ring-[#1b3a60]/25'
                                  : 'font-medium text-[#475569] hover:bg-[#fdfbf7] hover:text-[#234978]'
                              }`}
                              title={`Γραμματοσειρά: ${fOpt.label}`}
                            >
                              {fOpt.label}
                            </button>
                          );
                        })}
                      </div>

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
                {activeTool === 'shape' && (
                  <div
                    onWheel={(e) => {
                      if (e.deltaY !== 0 && !e.deltaX) {
                        e.currentTarget.scrollLeft += e.deltaY;
                      }
                    }}
                    className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden scroll-smooth overscroll-contain select-none touch-pan-x max-w-full px-1 py-0.5"
                  >
                    {/*
                      NOTE (Backup / Restore Point - git commit 94339ed):
                      Simple shapes handled automatically by Pen/Pencil Hold-to-Snap ('auto' mode) were removed from this sub-bar:
                      - { id: 'auto', label: '✨ Auto Snap' },
                      - { id: 'line', label: '╱ Ευθεία' },
                      - { id: 'rectangle', label: '▭ Ορθογώνιο' },
                      - { id: 'ellipse', label: '◯ Έλλειψη (4 Κόμβοι)' },
                      - { id: 'triangle', label: '△ Τρίγωνο' },
                      To restore the simple shapes to the Shapes button, uncomment/re-insert the entries above and set default shapePreset back to 'auto'.
                    */}
                    {(
                      [
                        {
                          id: 'title-box',
                          title: 'Πλαίσιο Τίτλου με Σκιά (Ελαφρώς Στρογγυλεμένες Γωνίες)',
                          isSimItem: false,
                          icon: (
                            <svg className="w-8 h-5" viewBox="0 0 34 22" fill="none" strokeLinecap="round" strokeLinejoin="round">
                              <defs>
                                <linearGradient id="tbShadowGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                                  <stop offset="0%" stopColor="#0f172a" stopOpacity="0.58" />
                                  <stop offset="65%" stopColor="#0f172a" stopOpacity="0.34" />
                                  <stop offset="100%" stopColor="#0f172a" stopOpacity="0.08" />
                                </linearGradient>
                              </defs>
                              <path
                                d="M 28.2 5.4 L 30.2 5.4 C 31.1 5.4 31.8 6.1 31.8 7.0 L 31.8 17.6 C 31.8 18.8 30.8 19.8 29.6 19.8 L 7.2 19.8 C 6.3 19.8 5.6 19.1 5.6 18.2 L 5.6 16.6 L 26.5 16.6 C 27.4 16.6 28.2 15.8 28.2 14.9 Z"
                                fill="url(#tbShadowGrad)"
                              />
                              <rect x="3" y="3" width="25.2" height="13.6" rx="2.2" fill="rgba(59, 130, 246, 0.14)" stroke="#111827" strokeWidth="1.9" />
                            </svg>
                          ),
                        },
                        {
                          id: 'cuboid',
                          title: 'Παραλληλεπίπεδο / Κύβος 3D',
                          icon: (
                            <svg className="w-7 h-5" viewBox="0 0 32 22" fill="none" stroke="#111827" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                              <rect x="4" y="7" width="16" height="12" />
                              <path d="M 4 7 L 11 2.5 L 27 2.5 L 20 7" />
                              <path d="M 27 2.5 L 27 14.5 L 20 19" />
                            </svg>
                          ),
                        },
                        {
                          id: 'cylinder',
                          title: 'Κύλινδρος 3D',
                          icon: (
                            <svg className="w-7 h-5" viewBox="0 0 32 22" fill="none" stroke="#111827" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                              <ellipse cx="16" cy="5" rx="9" ry="2.8" />
                              <ellipse cx="16" cy="17" rx="9" ry="2.8" />
                              <line x1="7" y1="5" x2="7" y2="17" />
                              <line x1="25" y1="5" x2="25" y2="17" />
                            </svg>
                          ),
                        },
                        {
                          id: 'sphere',
                          title: 'Σφαίρα 3D',
                          icon: (
                            <svg className="w-7 h-5" viewBox="0 0 32 22" fill="none" stroke="#111827" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                              <circle cx="16" cy="11" r="8.5" />
                              <path d="M 7.5 11 A 8.5 3.3 0 0 0 24.5 11" />
                              <path d="M 7.5 11 A 8.5 3.3 0 0 1 24.5 11" strokeDasharray="2 2" strokeOpacity="0.45" />
                            </svg>
                          ),
                        },
                        {
                          id: 'pyramid',
                          title: 'Πυραμίδα 3D',
                          icon: (
                            <svg className="w-7 h-5" viewBox="0 0 32 22" fill="none" stroke="#111827" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M 16 2.5 L 4.5 16 L 16 19.5 L 27.5 16 Z" />
                              <line x1="16" y1="2.5" x2="16" y2="19.5" />
                            </svg>
                          ),
                        },
                        {
                          id: 'shaded-cuboid',
                          title: 'Φωτοσκιασμένος Κύβος 3D',
                          icon: (
                            <svg className="w-7 h-5" viewBox="0 0 32 22" fill="none">
                              <defs>
                                <linearGradient id="bn-sh-cube-top" x1="100%" y1="0%" x2="0%" y2="100%">
                                  <stop offset="0%" stopColor="#ffffff" />
                                  <stop offset="100%" stopColor="#cbd5e1" />
                                </linearGradient>
                                <linearGradient id="bn-sh-cube-front" x1="100%" y1="0%" x2="0%" y2="100%">
                                  <stop offset="0%" stopColor="#94a3b8" />
                                  <stop offset="100%" stopColor="#475569" />
                                </linearGradient>
                                <linearGradient id="bn-sh-cube-right" x1="100%" y1="0%" x2="0%" y2="100%">
                                  <stop offset="0%" stopColor="#e2e8f0" />
                                  <stop offset="100%" stopColor="#64748b" />
                                </linearGradient>
                              </defs>
                              <polygon points="4,7 11,2.5 27,2.5 20,7" fill="url(#bn-sh-cube-top)" stroke="#475569" strokeWidth="1.1" strokeLinejoin="round" />
                              <polygon points="4,7 20,7 20,19 4,19" fill="url(#bn-sh-cube-front)" stroke="#475569" strokeWidth="1.1" strokeLinejoin="round" />
                              <polygon points="20,7 27,2.5 27,14.5 20,19" fill="url(#bn-sh-cube-right)" stroke="#475569" strokeWidth="1.1" strokeLinejoin="round" />
                            </svg>
                          ),
                        },
                        {
                          id: 'shaded-cylinder',
                          title: 'Φωτοσκιασμένος Κύλινδρος 3D',
                          icon: (
                            <svg className="w-7 h-5" viewBox="0 0 32 22" fill="none">
                              <defs>
                                <linearGradient id="bn-sh-cyl-body" x1="0%" y1="50%" x2="100%" y2="50%">
                                  <stop offset="0%" stopColor="#64748b" />
                                  <stop offset="18%" stopColor="#475569" />
                                  <stop offset="55%" stopColor="#cbd5e1" />
                                  <stop offset="82%" stopColor="#ffffff" />
                                  <stop offset="100%" stopColor="#94a3b8" />
                                </linearGradient>
                                <linearGradient id="bn-sh-cyl-top" x1="100%" y1="0%" x2="0%" y2="100%">
                                  <stop offset="0%" stopColor="#ffffff" />
                                  <stop offset="100%" stopColor="#cbd5e1" />
                                </linearGradient>
                              </defs>
                              <path d="M 7 5 L 7 17 A 9 2.8 0 0 0 25 17 L 25 5 Z" fill="url(#bn-sh-cyl-body)" stroke="#475569" strokeWidth="1.1" strokeLinejoin="round" />
                              <ellipse cx="16" cy="5" rx="9" ry="2.8" fill="url(#bn-sh-cyl-top)" stroke="#475569" strokeWidth="1.1" />
                            </svg>
                          ),
                        },
                        {
                          id: 'shaded-sphere',
                          title: 'Φωτοσκιασμένη Σφαίρα 3D',
                          icon: (
                            <svg className="w-7 h-5" viewBox="0 0 32 22" fill="none">
                              <defs>
                                <radialGradient id="bn-sh-sph" cx="64%" cy="34%" r="65%">
                                  <stop offset="0%" stopColor="#ffffff" />
                                  <stop offset="45%" stopColor="#cbd5e1" />
                                  <stop offset="85%" stopColor="#64748b" />
                                  <stop offset="100%" stopColor="#475569" />
                                </radialGradient>
                              </defs>
                              <circle cx="16" cy="11" r="8.5" fill="url(#bn-sh-sph)" stroke="#475569" strokeWidth="1.1" />
                            </svg>
                          ),
                        },
                        {
                          id: 'shaded-pyramid',
                          title: 'Φωτοσκιασμένη Πυραμίδα 3D',
                          icon: (
                            <svg className="w-7 h-5" viewBox="0 0 32 22" fill="none">
                              <defs>
                                <linearGradient id="bn-sh-pyr-l" x1="80%" y1="0%" x2="0%" y2="100%">
                                  <stop offset="0%" stopColor="#94a3b8" />
                                  <stop offset="100%" stopColor="#475569" />
                                </linearGradient>
                                <linearGradient id="bn-sh-pyr-r" x1="20%" y1="0%" x2="100%" y2="100%">
                                  <stop offset="0%" stopColor="#ffffff" />
                                  <stop offset="100%" stopColor="#cbd5e1" />
                                </linearGradient>
                              </defs>
                              <polygon points="16,2.5 4.5,16 16,19.5" fill="url(#bn-sh-pyr-l)" stroke="#475569" strokeWidth="1.1" strokeLinejoin="round" />
                              <polygon points="16,2.5 16,19.5 27.5,16" fill="url(#bn-sh-pyr-r)" stroke="#475569" strokeWidth="1.1" strokeLinejoin="round" />
                            </svg>
                          ),
                        },
                        {
                          id: 'shaded-floor',
                          title: 'Φωτοσκιασμένο Δάπεδο 3D',
                          icon: (
                            <svg className="w-7 h-5" viewBox="0 0 32 22" fill="none">
                              <polygon points="5,8 30,8 26,15 2,15" fill="#e2e8f0" stroke="#475569" strokeWidth="1.1" strokeLinejoin="round" />
                              <polygon points="2,15 26,15 26,18 2,18" fill="#94a3b8" stroke="#475569" strokeWidth="1" />
                              <polygon points="26,15 30,8 30,11 26,18" fill="#64748b" stroke="#475569" strokeWidth="1" />
                            </svg>
                          ),
                        },
                        {
                          id: 'shaded-wedge',
                          title: 'Φωτοσκιασμένο Κεκλιμένο 3D (Σφήνα)',
                          icon: (
                            <svg className="w-7 h-5" viewBox="0 0 32 22" fill="none">
                              <polygon points="3,7 10,3 30,15 23,19" fill="#f1f5f9" stroke="#475569" strokeWidth="1.1" strokeLinejoin="round" />
                              <polygon points="3,19 23,19 3,7" fill="#94a3b8" stroke="#475569" strokeWidth="1.1" strokeLinejoin="round" />
                            </svg>
                          ),
                        },
                        {
                          id: 'shaded-arrow',
                          title: 'Φωτοσκιασμένο Βέλος Δύναμης 3D',
                          icon: (
                            <svg className="w-7 h-5" viewBox="0 0 32 22" fill="none">
                              <defs>
                                <linearGradient id="bn-sh-arr" x1="0%" y1="0%" x2="0%" y2="100%">
                                  <stop offset="0%" stopColor="#f1f5f9" />
                                  <stop offset="52%" stopColor="#cbd5e1" />
                                  <stop offset="100%" stopColor="#64748b" />
                                </linearGradient>
                              </defs>
                              <polygon points="2,8 20,8 20,3.5 30,11 20,18.5 20,14 2,14" fill="url(#bn-sh-arr)" stroke="#475569" strokeWidth="1.1" strokeLinejoin="round" />
                            </svg>
                          ),
                        },
                        {
                          id: 'quarter-circle',
                          title: 'Τεταρτοκύκλιο (90° Τόξο)',
                          icon: (
                            <svg className="w-7 h-5" viewBox="0 0 32 22" fill="none" stroke="#111827" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M 9 3 L 9 18 L 24 18" strokeWidth="1.1" strokeDasharray="2 2" strokeOpacity="0.4" />
                              <path d="M 9 3 A 15 15 0 0 0 24 18" strokeWidth="2.2" />
                            </svg>
                          ),
                        },
                        {
                          id: 'sine',
                          title: 'Ημίτονο (Sine)',
                          icon: (
                            <svg className="w-8 h-5" viewBox="0 0 34 22" fill="none" stroke="#111827" strokeLinecap="round" strokeLinejoin="round">
                              <line x1="2" y1="11" x2="32" y2="11" strokeWidth="1.1" strokeDasharray="2 2" strokeOpacity="0.4" />
                              <path
                                d="M 2.5 11 C 5.5 1.5, 11.5 1.5, 17 11 C 22.5 20.5, 28.5 20.5, 31.5 11"
                                strokeWidth="2.2"
                              />
                            </svg>
                          ),
                        },
                        {
                          id: 'cosine',
                          title: 'Συνημίτονο (Cosine)',
                          icon: (
                            <svg className="w-8 h-5" viewBox="0 0 34 22" fill="none" stroke="#111827" strokeLinecap="round" strokeLinejoin="round">
                              <line x1="2" y1="11" x2="32" y2="11" strokeWidth="1.1" strokeDasharray="2 2" strokeOpacity="0.4" />
                              <path
                                d="M 2.5 18.5 C 7 18.5, 11.5 3.5, 17 3.5 C 22.5 3.5, 27 18.5, 31.5 18.5"
                                strokeWidth="2.2"
                              />
                            </svg>
                          ),
                        },
                        {
                          id: 'parabola',
                          title: 'Παραβολή',
                          icon: (
                            <svg className="w-7 h-5" viewBox="0 0 32 22" fill="none" stroke="#111827" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M 5 3.5 Q 16 25 27 3.5" />
                            </svg>
                          ),
                        },
                        {
                          id: 'hyperbola',
                          title: 'Υπερβολή',
                          icon: (
                            <svg className="w-7 h-5" viewBox="0 0 32 22" fill="none" stroke="#111827" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M 5 2.5 L 5 19 L 28 19" strokeWidth="1.1" strokeDasharray="2 2" strokeOpacity="0.4" />
                              <path d="M 7.5 3 C 8 13.5, 14.5 16.5, 27.5 17" strokeWidth="2.2" />
                            </svg>
                          ),
                        },
                        {
                          id: 'double-arrow',
                          title: 'Διπλό Βέλος',
                          isSimItem: false,
                          icon: (
                            <svg className="w-7 h-5" viewBox="0 0 32 22" fill="none" stroke="#111827" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                              <line x1="5" y1="11" x2="27" y2="11" />
                              <polyline points="10.5,6 4.5,11 10.5,16" />
                              <polyline points="21.5,6 27.5,11 21.5,16" />
                            </svg>
                          ),
                        },
                        {
                          id: 'parallelogram',
                          title: 'Παραλληλόγραμμο',
                          isSimItem: false,
                          icon: (
                            <svg className="w-7 h-5" viewBox="0 0 32 22" fill="none" stroke="#111827" strokeWidth="2.0" strokeLinecap="round" strokeLinejoin="round">
                              <polygon points="9,4.5 27.5,4.5 23,17.5 4.5,17.5" />
                            </svg>
                          ),
                        },
                        {
                          id: 'trapezoid',
                          title: 'Τραπέζιο',
                          isSimItem: false,
                          icon: (
                            <svg className="w-7 h-5" viewBox="0 0 32 22" fill="none" stroke="#111827" strokeWidth="2.0" strokeLinecap="round" strokeLinejoin="round">
                              <polygon points="9,4.5 23,4.5 27.5,17.5 4.5,17.5" />
                            </svg>
                          ),
                        },
                        {
                          id: 'axes',
                          title: 'Άξονες Συντεταγμένων',
                          isSimItem: false,
                          icon: (
                            <svg className="w-7 h-5" viewBox="0 0 32 22" fill="none" stroke="#111827" strokeWidth="2.0" strokeLinecap="round" strokeLinejoin="round">
                              <line x1="6" y1="18.5" x2="6" y2="3" />
                              <polyline points="3,6.5 6,2.8 9,6.5" />
                              <line x1="4" y1="16.5" x2="28" y2="16.5" />
                              <polyline points="24.5,13.5 28.2,16.5 24.5,19.5" />
                            </svg>
                          ),
                        },
                        {
                          id: 'wave-axes',
                          title: 'Διάγραμμα Ταλάντωσης / Κύματος (Άξονες + 2 Διακεκομμένες ±A)',
                          isSimItem: false,
                          icon: (
                            <svg className="w-8 h-5" viewBox="0 0 34 22" fill="none" strokeLinecap="round" strokeLinejoin="round">
                              <line x1="6" y1="19.5" x2="6" y2="2.5" stroke="#111827" strokeWidth="2.0" />
                              <polyline points="3.3,5.8 6,2.3 8.7,5.8" stroke="#111827" strokeWidth="2.0" />
                              <line x1="6" y1="11.5" x2="30" y2="11.5" stroke="#111827" strokeWidth="2.0" />
                              <polyline points="26.5,8.8 30.2,11.5 26.5,14.2" stroke="#111827" strokeWidth="2.0" />
                              <line x1="6" y1="6.5" x2="29" y2="6.5" stroke="#2563eb" strokeWidth="1.8" strokeDasharray="2.8 2.4" />
                              <line x1="6" y1="16.5" x2="29" y2="16.5" stroke="#2563eb" strokeWidth="1.8" strokeDasharray="2.8 2.4" />
                            </svg>
                          ),
                        },
                        {
                          id: 'arrow',
                          title: 'Διάνυσμα Δύναμης / Βέλος / Δείκτης Επιμήκυνσης Ελατηρίου (με Μαγνήτη)',
                          isSimItem: true,
                          isFirstSimItem: true,
                          icon: (
                            <svg className="w-7 h-5" viewBox="0 0 32 22" fill="none" stroke="#111827" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                              <line x1="4" y1="11" x2="27" y2="11" />
                              <polyline points="20,5.5 27,11 20,16.5" />
                            </svg>
                          ),
                        },
                        {
                          id: 'inclined-plane',
                          title: 'Κεκλιμένο Επίπεδο με Σώμα (Προσομοίωση Δυνάμεων)',
                          isSimItem: true,
                          icon: (
                            <svg className="w-8 h-5" viewBox="0 0 34 22" fill="none" strokeLinecap="round" strokeLinejoin="round">
                              <polygon points="3,19.5 30,19.5 30,6.5" fill="rgba(148,163,184,0.28)" stroke="#111827" strokeWidth="1.8" />
                              <polygon points="12.5,14.9 20.6,11.0 18.4,6.4 10.3,10.3" fill="rgba(59,130,246,0.25)" stroke="#2563eb" strokeWidth="1.75" />
                            </svg>
                          ),
                        },
                        {
                          id: 'spring',
                          title: 'Ελατήριο (Νόμος του Hooke & Απλή Αρμονική Ταλάντωση)',
                          isSimItem: true,
                          icon: (
                            <svg className="w-8 h-5" viewBox="0 0 34 22" fill="none" stroke="#111827" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M 2 11 L 6 11 C 6.5 3.5, 11.5 3.5, 11 11 C 10.5 18.5, 8.5 18.5, 9 11 C 9.5 3.5, 16.5 3.5, 16 11 C 15.5 18.5, 13.5 18.5, 14 11 C 14.5 3.5, 21.5 3.5, 21 11 C 20.5 18.5, 18.5 18.5, 19 11 C 19.5 3.5, 26.5 3.5, 26 11 L 32 11" />
                            </svg>
                          ),
                        },
                        {
                          id: 'hooked-weight',
                          title: 'Βαρίδιο 0,1 kg με τσιγκελάκι πάνω & κάτω (κρεμιούνται σε σειρά στο ελατήριο)',
                          isSimItem: true,
                          icon: (
                            <svg className="w-7 h-5" viewBox="0 0 32 22" fill="none" stroke="#111827" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M 16 5.5 L 16 4 C 16 1.5, 19.5 1.5, 19.5 3.5" />
                              <rect x="11" y="5.5" width="10" height="11" rx="1" fill="rgba(148,163,184,0.45)" />
                              <path d="M 16 16.5 L 16 18 C 16 20.5, 12.5 20.5, 12.5 18.5" />
                            </svg>
                          ),
                        },
                        {
                          id: 'resistor',
                          title: 'Αντιστάτης (Ηλεκτρικά Κυκλώματα)',
                          isSimItem: true,
                          isFirstCircuitItem: true,
                          icon: (
                            <svg className="w-8 h-5" viewBox="0 0 34 22" fill="none" stroke="#111827" strokeWidth="1.95" strokeLinecap="round" strokeLinejoin="round">
                              <polyline points="2,11 6.5,11 8.5,4.5 12.2,17.5 15.9,4.5 19.6,17.5 23.3,4.5 26.5,17.5 28.5,11 32,11" />
                            </svg>
                          ),
                        },
                        {
                          id: 'bulb',
                          title: 'Λαμπτήρας (Ηλεκτρικά Κυκλώματα)',
                          isSimItem: true,
                          icon: (
                            <svg className="w-8 h-5" viewBox="0 0 34 22" fill="none" stroke="#111827" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M 13.5 13.5 C 12.2 11.5, 10.5 9.8, 10.5 7.4 A 6.5 6.0 0 1 1 23.5 7.4 C 23.5 9.8, 21.8 11.5, 20.5 13.5" />
                              <path d="M 13.5 13.5 L 14 19.2 C 15.2 20.8, 18.8 20.8, 20 19.2 L 20.5 13.5" />
                              <polyline points="14.6,7.6 15.6,5.8 17.0,8.2 18.4,5.8 19.4,7.6" strokeWidth="1.35" />
                              <line x1="14.6" y1="8.2" x2="13.8" y2="16.2" strokeWidth="1.2" strokeDasharray="1.6 1.5" />
                              <line x1="19.4" y1="8.2" x2="18.6" y2="19.2" strokeWidth="1.2" strokeDasharray="1.6 1.5" />
                              <line x1="13.7" y1="15.0" x2="20.3" y2="14.3" strokeWidth="1.35" />
                              <line x1="13.9" y1="17.2" x2="20.1" y2="16.5" strokeWidth="1.35" />
                              <circle cx="13.5" cy="16.2" r="1.4" fill="#111827" />
                              <path d="M 14.0 18.6 L 20.0 18.2 L 19.8 19.5 C 18.6 20.8, 15.4 20.8, 14.2 19.5 Z" fill="#111827" />
                              <line x1="4" y1="16.2" x2="12.5" y2="16.2" strokeWidth="1.75" />
                              <line x1="19.5" y1="19.6" x2="30" y2="19.6" strokeWidth="1.75" />
                            </svg>
                          ),
                        },
                        {
                          id: 'battery',
                          title: 'Μπαταρία (+ / -) (Ηλεκτρικά Κυκλώματα)',
                          isSimItem: true,
                          icon: (
                            <svg className="w-8 h-5" viewBox="0 0 34 22" fill="none" stroke="#111827" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M 11 5.5 L 25 5.5 L 25 16.5 L 11 16.5 L 11 13.5 L 8 13.5 L 8 8.5 L 11 8.5 Z" />
                              <line x1="2.2" y1="6.8" x2="5.4" y2="6.8" strokeWidth="1.7" />
                              <line x1="3.8" y1="5.2" x2="3.8" y2="8.4" strokeWidth="1.7" />
                              <line x1="28.2" y1="6.8" x2="31.4" y2="6.8" strokeWidth="1.7" />
                            </svg>
                          ),
                        },
                        {
                          id: 'voltage-source',
                          title: 'Πηγή Τάσης (+ / -) (Ηλεκτρικά Κυκλώματα)',
                          isSimItem: true,
                          icon: (
                            <svg className="w-8 h-5" viewBox="0 0 34 22" fill="none" stroke="#111827" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                              <line x1="2" y1="11.5" x2="14.5" y2="11.5" />
                              <line x1="14.5" y1="2.5" x2="14.5" y2="19.5" strokeWidth="2.0" />
                              <line x1="19.5" y1="6.5" x2="19.5" y2="15.5" strokeWidth="2.6" />
                              <line x1="19.5" y1="11.5" x2="32" y2="11.5" />
                              <line x1="8.2" y1="5.5" x2="11.4" y2="5.5" strokeWidth="1.6" />
                              <line x1="9.8" y1="3.9" x2="9.8" y2="7.1" strokeWidth="1.6" />
                              <line x1="22.6" y1="5.5" x2="25.8" y2="5.5" strokeWidth="1.6" />
                            </svg>
                          ),
                        },
                        {
                          id: 'fan',
                          title: 'Φτερωτή / Προπέλα (Ηλεκτρικός Κινητήρας)',
                          isSimItem: true,
                          icon: (
                            <svg className="w-8 h-5" viewBox="0 0 34 22" fill="none" strokeLinecap="round" strokeLinejoin="round">
                              <line x1="2" y1="11" x2="9" y2="11" stroke="#111827" strokeWidth="1.9" />
                              <line x1="25" y1="11" x2="32" y2="11" stroke="#111827" strokeWidth="1.9" />
                              <circle cx="17" cy="11" r="8" fill="#cbd5e1" stroke="#111827" strokeWidth="1.7" />
                              <polygon points="17,11 14.5,4.2 19.5,4.2" fill="#0284c7" stroke="#0f172a" strokeWidth="1.1" />
                              <polygon points="17,11 23.2,13.5 20.6,17.2" fill="#0284c7" stroke="#0f172a" strokeWidth="1.1" />
                              <polygon points="17,11 13.4,17.2 10.8,13.5" fill="#0284c7" stroke="#0f172a" strokeWidth="1.1" />
                              <circle cx="17" cy="11" r="2.2" fill="#0369a1" stroke="#0f172a" strokeWidth="1.2" />
                            </svg>
                          ),
                        },
                        {
                          id: 'ammeter',
                          title: 'Αμπερόμετρο (A — Σύνδεση σε Σειρά)',
                          isSimItem: true,
                          icon: (
                            <svg className="w-8 h-5" viewBox="0 0 34 22" fill="none" strokeLinecap="round" strokeLinejoin="round">
                              <circle cx="12.2" cy="13.5" r="6.5" stroke="#111827" strokeWidth="1.65" />
                              <line x1="7.6" y1="18.1" x2="20.4" y2="5.3" stroke="#111827" strokeWidth="1.55" />
                              <polygon points="22.2,3.5 18.5,4.6 21.1,7.2" fill="#111827" stroke="#111827" strokeWidth="0.7" />
                              <path d="M 24.4 6.6 L 26.1 1.5 L 27.8 6.6 M 24.9 5.0 L 27.3 5.0" stroke="#111827" strokeWidth="1.5" />
                            </svg>
                          ),
                        },
                        {
                          id: 'voltmeter',
                          title: 'Βολτόμετρο (V — Σύνδεση Παράλληλα)',
                          isSimItem: true,
                          icon: (
                            <svg className="w-8 h-5" viewBox="0 0 34 22" fill="none" strokeLinecap="round" strokeLinejoin="round">
                              <circle cx="12.2" cy="13.5" r="6.5" stroke="#111827" strokeWidth="1.65" />
                              <line x1="7.6" y1="18.1" x2="20.4" y2="5.3" stroke="#111827" strokeWidth="1.55" />
                              <polygon points="22.2,3.5 18.5,4.6 21.1,7.2" fill="#111827" stroke="#111827" strokeWidth="0.7" />
                              <path d="M 24.4 1.6 L 26.1 6.6 L 27.8 1.6" stroke="#111827" strokeWidth="1.5" />
                            </svg>
                          ),
                        },
                        {
                          id: 'burner',
                          title: 'Καμινέτο Bunsen (Προσομοίωση Θερμότητας)',
                          isSimItem: true,
                          isFirstHeatItem: true,
                          icon: (
                            <svg className="w-8 h-5" viewBox="0 0 34 22" fill="none" stroke="#111827" strokeLinecap="round" strokeLinejoin="round">
                              <ellipse cx="17" cy="4" rx="2.4" ry="0.8" strokeWidth="1.3" />
                              <line x1="14.6" y1="4" x2="14.6" y2="6.2" strokeWidth="1.3" />
                              <line x1="19.4" y1="4" x2="19.4" y2="6.2" strokeWidth="1.3" />
                              <ellipse cx="17" cy="6.2" rx="1.8" ry="0.6" strokeWidth="1.1" />
                              <line x1="15.6" y1="6.2" x2="15.6" y2="10.8" strokeWidth="1.4" />
                              <line x1="18.4" y1="6.2" x2="18.4" y2="10.8" strokeWidth="1.4" />
                              <ellipse cx="17" cy="10.8" rx="2.2" ry="0.7" strokeWidth="1.2" />
                              <rect x="14.8" y="10.8" width="4.4" height="3" strokeWidth="1.2" />
                              <ellipse cx="17" cy="13.8" rx="2.2" ry="0.7" strokeWidth="1.2" />
                              <ellipse cx="17" cy="12.3" rx="0.6" ry="0.8" strokeWidth="1.0" />
                              <path d="M 14.8 14.2 C 13.8 16 11.2 17.2 8.5 17.6 L 8.5 19.2 C 8.5 20.8 12.3 21.6 17 21.6 C 21.7 21.6 25.5 20.8 25.5 19.2 L 25.5 17.6 C 22.8 17.2 20.2 16 19.2 14.2" strokeWidth="1.6" />
                              <path d="M 8.5 17.6 C 8.5 19.2 12.3 20.2 17 20.2 C 21.7 20.2 25.5 19.2 25.5 17.6" strokeWidth="1.3" />
                            </svg>
                          ),
                        },
                        {
                          id: 'tripod',
                          title: 'Τρίποδας Εργαστηρίου με Πυράντοχο Πλέγμα (Προσομοίωση Θερμότητας)',
                          isSimItem: true,
                          icon: (
                            <svg className="w-8 h-5" viewBox="0 0 34 22" fill="none" stroke="#111827" strokeLinecap="round" strokeLinejoin="round">
                              <line x1="14" y1="3.2" x2="11.5" y2="17.5" stroke="#94a3b8" strokeWidth="1.3" strokeOpacity="0.75" />
                              <ellipse cx="17" cy="5.5" rx="9" ry="2.6" strokeWidth="1.8" />
                              <ellipse cx="17" cy="5.5" rx="7.5" ry="2.0" strokeWidth="0.8" strokeDasharray="1.2 1.2" />
                              <ellipse cx="17" cy="5.5" rx="3.6" ry="1.0" strokeWidth="1.0" fill="#f8fafc" />
                              <line x1="9.6" y1="7.0" x2="4.5" y2="20.5" strokeWidth="1.9" />
                              <line x1="24.4" y1="7.0" x2="29.5" y2="20.5" strokeWidth="1.9" />
                            </svg>
                          ),
                        },
                        {
                          id: 'beaker',
                          title: 'Ποτήρι Ζέσεως (Προσομοίωση Θερμότητας)',
                          isSimItem: true,
                          icon: (
                            <svg className="w-8 h-5" viewBox="0 0 34 22" fill="none" stroke="#111827" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M 6.5 4.5 L 9 3.5 L 24.5 3.5" strokeWidth="1.6" />
                              <line x1="9" y1="5.5" x2="24.5" y2="5.5" strokeWidth="1.0" strokeOpacity="0.4" />
                              <path d="M 24.5 3.5 L 24.5 17.5 C 24.5 19.5 22.5 20.5 20 20.5 L 13.5 20.5 C 11 20.5 9 19.5 9 17.5 L 9 7.5 L 6.5 4.5" strokeWidth="1.7" />
                            </svg>
                          ),
                        },
                        {
                          id: 'wide-basin',
                          title: 'Πλατιά Λεκάνη / Υδατόλουτρο (Προσομοίωση Θερμότητας)',
                          isSimItem: true,
                          icon: (
                            <svg className="w-8 h-5" viewBox="0 0 34 22" fill="none" stroke="#111827" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M 4 6.5 C 3 5.5 4.5 4.5 6.5 4.5 L 27.5 4.5 C 29.5 4.5 31 5.5 30 6.5" strokeWidth="1.6" />
                              <line x1="6.5" y1="6.5" x2="27.5" y2="6.5" strokeWidth="1.0" strokeOpacity="0.4" />
                              <path d="M 6.5 7 L 6.5 16 C 6.5 19 9 20.5 13.5 20.5 L 20.5 20.5 C 25 20.5 27.5 19 27.5 16 L 27.5 7" strokeWidth="1.7" />
                            </svg>
                          ),
                        },
                        {
                          id: 'flask',
                          title: 'Κωνική Φιάλη Erlenmeyer (Προσομοίωση Θερμότητας)',
                          isSimItem: true,
                          icon: (
                            <svg className="w-8 h-5" viewBox="0 0 34 22" fill="none" stroke="#111827" strokeLinecap="round" strokeLinejoin="round">
                              <rect x="13.5" y="2.5" width="7" height="3" rx="1.5" strokeWidth="1.5" />
                              <path d="M 15 5.5 L 15 9.5 L 9.5 18 C 9 19.5 10.5 20.5 12.5 20.5 L 21.5 20.5 C 23.5 20.5 25 19.5 24.5 18 L 19 9.5 L 19 5.5" strokeWidth="1.7" />
                            </svg>
                          ),
                        },
                        {
                          id: 'thermometer',
                          title: 'Εργαστηριακό Θερμόμετρο 0–100°C (Προσομοίωση Θερμότητας)',
                          isSimItem: true,
                          icon: (
                            <svg className="w-8 h-5" viewBox="0 0 34 22" fill="none" stroke="#111827" strokeLinecap="round" strokeLinejoin="round">
                              <rect x="15" y="2" width="4" height="13" rx="2" strokeWidth="1.6" />
                              <circle cx="17" cy="17.5" r="3.5" strokeWidth="1.6" />
                              <line x1="17" y1="5" x2="17" y2="15" strokeWidth="1.1" strokeOpacity="0.45" />
                              <line x1="20.5" y1="4.5" x2="23" y2="4.5" strokeWidth="1.2" />
                              <line x1="20.5" y1="7.5" x2="24" y2="7.5" strokeWidth="1.4" />
                              <line x1="20.5" y1="10.5" x2="23" y2="10.5" strokeWidth="1.2" />
                              <line x1="20.5" y1="13.5" x2="24" y2="13.5" strokeWidth="1.4" />
                            </svg>
                          ),
                        },
                      ] as const
                    ).map((sp) => {
                      const isSim = 'isSimItem' in sp && sp.isSimItem;
                      const isFirstSim = 'isFirstSimItem' in sp && sp.isFirstSimItem;
                      const isFirstCircuit = 'isFirstCircuitItem' in sp && sp.isFirstCircuitItem;
                      const isFirstHeat = 'isFirstHeatItem' in sp && sp.isFirstHeatItem;
                      const isSelected =
                        shapePreset === sp.id ||
                        (sp.id === 'arrow' && shapePreset === 'spring-pointer');
                      return (
                        <React.Fragment key={sp.id}>
                          {isFirstSim && (
                            <div
                              className="h-5 w-px bg-[#dfd8cb] ml-2.5 mr-1 shrink-0"
                              title="Αντικείμενα Μηχανικής & Ελατηρίων"
                            />
                          )}
                          {isFirstCircuit && (
                            <div
                              className="h-5 w-px bg-[#dfd8cb] ml-2.5 mr-1 shrink-0"
                              title="Αντικείμενα Ηλεκτρικών Κυκλωμάτων"
                            />
                          )}
                          {isFirstHeat && (
                            <div
                              className="h-5 w-px bg-[#dfd8cb] ml-2.5 mr-1 shrink-0"
                              title="Αντικείμενα Θερμότητας & Εργαστηρίου"
                            />
                          )}
                          <button
                            onClick={() => {
                              if (
                                sp.id === 'burner' ||
                                sp.id === 'tripod' ||
                                sp.id === 'beaker' ||
                                sp.id === 'wide-basin' ||
                                sp.id === 'flask' ||
                                sp.id === 'thermometer'
                              ) {
                                setShapePreset(sp.id as ShapePresetType);
                                setActiveTool('shape');
                                lastCreatedShapeIdsRef.current = [];
                                showToast(`🧪 Έτοιμο για σχεδίαση: ${sp.title.split(' (')[0]}`);
                              } else {
                                setShapePreset(sp.id as ShapePresetType);
                                lastCreatedShapeIdsRef.current = [];
                              }
                            }}
                            title={sp.title}
                            className={`shrink-0 flex items-center justify-center h-[34px] min-w-[40px] px-2 rounded-lg border transition cursor-pointer ${
                              isSelected
                                ? 'bg-[#efebe3] border-[#234978] ring-2 ring-[#234978]/25 shadow-xs'
                                : isSim
                                  ? 'bg-[#ffffff] border-[#d8d1c3] shadow-2xs hover:bg-[#f5f2eb] hover:border-[#234978]/40'
                                  : 'bg-[#fdfbf7] border-[#dfd8cb] hover:bg-[#ece7dc]'
                            }`}
                          >
                            {sp.icon}
                          </button>
                        </React.Fragment>
                      );
                    })}
                  </div>
                )}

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

                    {/* Standalone Monochrome "3D" Extrude Toggle right between Ζωντάνεμα and textOCR */}
                    {selectedStrokeIds.length === 1 &&
                      (() => {
                        const sel3D = activePage.strokes.find(
                          (s) => s.id === selectedStrokeIds[0]
                        );
                        if (!sel3D) return null;
                        const canExt = isExtrudable2DShape(sel3D) && !hasExtrude3D(sel3D);
                        const active3D = is3DStudioShape(sel3D);
                        if (!canExt && !active3D) return null;
                        return (
                          <div className="flex items-center bg-[#ece7dc] p-0.5 rounded-lg border border-[#dfd8cb]">
                            <button
                              type="button"
                              onClick={() => {
                                if (canExt) {
                                  const selBox = getSelectionCombinedBox(selectedStrokeIds, []);
                                  const boxW = selBox ? selBox.maxX - selBox.minX : 100;
                                  const boxH = selBox ? selBox.maxY - selBox.minY : 100;
                                  const isFlatEllipse =
                                    (sel3D.shapeType === 'ellipse' ||
                                      sel3D.shapeType === 'circle') &&
                                    boxW > boxH * 1.35;
                                  updateActivePage(
                                    (pg) => ({
                                      ...pg,
                                      strokes: pg.strokes.map((st) =>
                                        st.id === sel3D.id
                                          ? {
                                              ...st,
                                              extrudeDx: isFlatEllipse ? 0 : 28,
                                              extrudeDy: isFlatEllipse ? -68 : -22,
                                              shadingStyle3D: 'studio',
                                              lightAngle3D: 45,
                                            }
                                          : st
                                      ),
                                    }),
                                    true
                                  );
                                } else if (hasExtrude3D(sel3D)) {
                                  updateActivePage(
                                    (pg) => ({
                                      ...pg,
                                      strokes: pg.strokes.map((st) =>
                                        st.id === sel3D.id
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
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
    </>
  );
};

export default EditorTopToolbar;
