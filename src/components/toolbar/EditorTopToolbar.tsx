import React, { useCallback, useState } from "react";
import { createPortal } from "react-dom";
import { Calculator, Check, ChevronDown, ClipboardPaste, Copy, Download, Eraser, FileText, Group, Highlighter, Image as ImageIcon, Lasso, Layers, Magnet, Pause, Pen, Play, Presentation, Radio, RefreshCw, RotateCcw, Ruler, Scissors, Shapes, Sparkles, Target, Trash2, Type, Ungroup, Upload, Wand2, X } from "lucide-react";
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

import { StrokeAndFillStylePill } from "./StrokeAndFillStylePill";
import { ToolbarStylePopovers } from "./ToolbarStylePopovers";
import { TextFormatSubBar } from "./TextFormatSubBar";
import { ShapesObjectsSubBar } from "./ShapesObjectsSubBar";
import { LassoSelectionSubBar } from "./LassoSelectionSubBar";
import { InfographicToolbarButton } from "./InfographicToolbarButton";
import { WorksheetToolbarButton } from "../../features/worksheets/components/WorksheetToolbarButton";

const LazyPresentationControlBar = React.lazy(
  () => import("../panels/PresentationControlBar")
);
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
    activeDrawingPageIndexRef,
    activeLayerId,
    activeNodeStrokeId,
    activeNotebook,
    activePage,
    activePageIndex = 0,
    activeTextRange,
    activeTextRangeRef,
    activeTool,
    activeWidthSlotIdx,
    applyColorToSelection,
    applyFillGradientToSelection,
    applyFillTransparencyToSelection,
    applyLineStyleToSelection,
    applyPaperTransformDirect,
    applyStyleToTextRange,
    applyWidthToSelection,
    clearActiveOverlay,
    colorSlots,
    colorStripPage,
    colorStripRef,
    computeFitWidthZoom,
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
    handleUndo,
    PAGE_GAP = 40,
    setActivePageIndex,
    zoomRef,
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
    setStrokeColor,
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

  // Fullscreen Presentation (Slideshow) Mode — works for .pptx, .pdf & native notebooks with full PDF tool parity
  const [isPresenting, setIsPresenting] = useState(false);
  const [showFullToolbarInPres, setShowFullToolbarInPres] = useState(false);
  const totalSlides = activeNotebook?.pages?.length || 1;

  const navigateToSlide = useCallback(
    (targetIdx: number) => {
      const pages: NotePage[] = activeNotebook?.pages || [];
      if (pages.length === 0) return;
      const clamped = Math.max(0, Math.min(pages.length - 1, targetIdx));
      setActivePageIndex?.(clamped);
      if (activeDrawingPageIndexRef) activeDrawingPageIndexRef.current = clamped;
      let topY = 0;
      for (let i = 0; i < clamped; i++) {
        topY += getPageLogicalHeight(pages[i]) + (PAGE_GAP || 40);
      }
      const targetPage = pages[clamped];
      const pW = getPageLogicalWidth(targetPage);
      const pH = getPageLogicalHeight(targetPage);
      const vw = Math.max(320, window.innerWidth - 32);
      const vh = Math.max(240, window.innerHeight - 96);
      const fitZoom = Math.min(2.2, Math.max(0.4, Math.min(vw / pW, vh / pH)));
      const nextZoom = Number.isFinite(fitZoom)
        ? fitZoom
        : computeFitWidthZoom?.() || zoomRef?.current || 1;
      applyPaperTransformDirect?.(nextZoom, 0, -topY * nextZoom, true);
    },
    [
      PAGE_GAP,
      activeDrawingPageIndexRef,
      activeNotebook,
      applyPaperTransformDirect,
      computeFitWidthZoom,
      setActivePageIndex,
      zoomRef,
    ]
  );

  const handleStartPresentation = useCallback(() => {
    setIsPresenting(true);
    setShowFullToolbarInPres(false);
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        void document.documentElement.requestFullscreen().catch(() => {});
      }
    } catch {
      // ignore if browser blocks fullscreen
    }
    window.setTimeout(() => navigateToSlide(activePageIndex || 0), 60);
    showToast?.('📽️ Λειτουργία Παρουσίασης — Βελάκια ←/→ για αλλαγή διαφάνειας, Esc για έξοδο.');
  }, [activePageIndex, navigateToSlide, showToast]);

  const handleExitPresentation = useCallback(() => {
    setIsPresenting(false);
    setShowFullToolbarInPres(false);
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        void document.exitFullscreen().catch(() => {});
      }
    } catch {
      // ignore
    }
  }, []);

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
                    ? ['pen', 'highlighter', 'eraser', 'text', 'rect-lasso', 'lasso', 'laser'].includes(tool.id)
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
                            const defaultTextColor = '#111827';
                            const defaultTextSize = 30;
                            const defaultTextFont: TextFontStyle = 'akrivi';
                            setStrokeColor(defaultTextColor);
                            setTextFontSize(defaultTextSize);
                            setTextFontFamily(defaultTextFont);
                            const newTxt: TextObject = {
                              id: `txt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                              x: Math.round(pW * 0.25),
                              y: Math.round(Math.min(pH * 0.25, 220)),
                              text: '',
                              color: defaultTextColor,
                              fontSize: defaultTextSize,
                              bold: textBold,
                              shadow: textShadow,
                              fontFamily: defaultTextFont,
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
                <>
                  <button
                    onClick={() => fileInputImageRef.current?.click()}
                    className="p-1.5 xl:p-2 rounded-lg text-[#475569] hover:bg-[#ece7dc] hover:text-[#234978] transition cursor-pointer"
                    data-rich-tip="tool-import"
                    aria-label="Εισαγωγή Φωτογραφίας / PNG"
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
                    aria-label="Συλλογή Εικόνων & Αγαπημένα"
                  >
                    <ImageIcon className="w-4 h-4" />
                    {shapeLibrary.length > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[15px] h-[15px] px-1 rounded-lg bg-[#234978] text-white text-[9px] font-bold flex items-center justify-center border border-[#fdfbf7]">
                        {shapeLibrary.length}
                      </span>
                    )}
                  </button>

                  {activeNotebook?.sourceFormat === '.pptx' && (
                    <button
                      type="button"
                      onClick={isPresenting ? handleExitPresentation : handleStartPresentation}
                      title="Λειτουργία Παρουσίασης Πλήρους Οθόνης (Slideshow με βελάκια ←/→ & εργαλεία PDF)"
                      className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-extrabold transition cursor-pointer ${
                        isPresenting
                          ? 'bg-[#d97706] text-white shadow-xs'
                          : 'bg-[#1b2a4a] hover:bg-[#234978] text-white shadow-xs'
                      }`}
                    >
                      <Presentation className="w-3.5 h-3.5" />
                      <span className="hidden lg:inline">Παρουσίαση</span>
                    </button>
                  )}
                </>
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

                  {/* AI Editable Infographic Generator (enabled when a text/title is selected) */}
                  <InfographicToolbarButton ctx={ctx} />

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
                  <WorksheetToolbarButton ctx={ctx} />
                </>
              )}
              </div>
            </div>

            <StrokeAndFillStylePill ctx={ctx} />
          </div>

          <ToolbarStylePopovers ctx={ctx} />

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
                <TextFormatSubBar ctx={ctx} />
                <ShapesObjectsSubBar ctx={ctx} />
                <LassoSelectionSubBar ctx={ctx} />
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

      {isPresenting &&
        typeof document !== 'undefined' &&
        createPortal(
          <React.Suspense fallback={null}>
            <LazyPresentationControlBar
              activePageIndex={activePageIndex || 0}
              totalPages={totalSlides}
              activeTool={activeTool}
              showFullToolbar={showFullToolbarInPres}
              onPrevSlide={() => navigateToSlide((activePageIndex || 0) - 1)}
              onNextSlide={() => navigateToSlide((activePageIndex || 0) + 1)}
              onSelectTool={(t) => setActiveTool(t)}
              onUndo={() => handleUndo?.()}
              onToggleFullToolbar={() => setShowFullToolbarInPres((v) => !v)}
              onExit={handleExitPresentation}
            />
          </React.Suspense>,
          document.body
        )}
    </>
  );
};

export default EditorTopToolbar;
