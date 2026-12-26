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

export const ShapesObjectsSubBar: React.FC<{ ctx: EditorTopToolbarCtx }> = ({ ctx }) => {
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
                          id: 'rectangle',
                          title: 'Ορθογώνιο Παραλληλόγραμμο',
                          isSimItem: false,
                          icon: (
                            <svg className="w-7 h-5" viewBox="0 0 32 22" fill="none" stroke="#111827" strokeWidth="1.95" strokeLinecap="round" strokeLinejoin="round">
                              <rect x="5" y="4.5" width="22" height="13" rx="0.8" />
                            </svg>
                          ),
                        },
                        {
                          id: 'ellipse',
                          title: 'Κύκλος / Έλλειψη',
                          isSimItem: false,
                          icon: (
                            <svg className="w-7 h-5" viewBox="0 0 32 22" fill="none" stroke="#111827" strokeWidth="1.95" strokeLinecap="round" strokeLinejoin="round">
                              <circle cx="16" cy="11" r="7.5" />
                            </svg>
                          ),
                        },
                        {
                          id: 'triangle',
                          title: 'Ισοσκελές Τρίγωνο',
                          isSimItem: false,
                          icon: (
                            <svg className="w-7 h-5" viewBox="0 0 32 22" fill="none" stroke="#111827" strokeWidth="1.95" strokeLinecap="round" strokeLinejoin="round">
                              <polygon points="16,3.5 26.5,18.5 5.5,18.5" />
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
                          id: 'pulley',
                          title: 'Τροχαλία (Ιδανική τροχαλία Μηχανικής — στήριξη στο κέντρο & 2 νήματα στην περιφέρεια)',
                          isSimItem: true,
                          icon: (
                            <svg className="w-7 h-5" viewBox="0 0 28 22" fill="none" stroke="#111827" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                              <circle cx="14" cy="11" r="8" />
                              <circle cx="14" cy="11" r="2.1" fill="#111827" stroke="none" />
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

    </>
  );
};
