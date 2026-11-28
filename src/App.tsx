import React, { useState, useRef, useEffect, useLayoutEffect, useCallback, useMemo } from 'react';
import katex from 'katex';
import { LibraryAmbientArcDial, type LibraryBgEffectMode } from './components/LibraryAmbientArcDial';
import { LibraryFolderTreeSidebar } from './features/library/components/LibraryFolderTreeSidebar';
import {
  PanelLeft,
  PanelLeftClose,
  Pen,
  Highlighter,
  Eraser,
  Shapes,
  Lasso,
  Image as ImageIcon,
  Layers,
  Undo2,
  Redo2,
  Plus,
  Cloud,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  Group,
  Ungroup,
  Sparkles,
  Calculator,
  Trash2,
  Wand2,
  Ruler,
  Radio,
  Play,
  Pause,
  Square,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  SlidersHorizontal,
  Upload,
  LayoutGrid,
  RotateCcw,
  RotateCw,
  Magnet,
  Type,
  Bandage,
  Sticker,
  X,
  Check,
  ZoomIn,
  ZoomOut,
  Scissors,
  Copy,
  ClipboardPaste,
  FileText,
  GripVertical,
  ArrowUp,
  ArrowDown,
  LogIn,
  LogOut,
  Home,
  User as UserIcon,
  RefreshCw,
  ExternalLink,
  Folder,
  FolderPlus,
  List,
  Search,
  ArrowUpDown,
  Share2,
  Download,
  Tag,
  Star,
  BookOpen,
  GraduationCap,
  Atom,
  FlaskConical,
  Dna,
  Leaf,
  Compass,
  Zap,
  Globe,
  Rocket,
  Lightbulb,
  Microscope,
  ClipboardList,
  Trophy,
  Heart,
  Target,
  Music,
  School,
  NotebookPen,
  Library,
  Backpack,
  Orbit,
  Thermometer,
  TestTubes,
  FlaskRound,
  Brain,
  HeartPulse,
  ShieldCheck,
  Settings,
  FolderInput,
} from 'lucide-react';
import {
  auth,
  db,
  doc,
  collection,
  getDoc,
  setDoc,
  deleteDoc,
  writeBatch,
  onSnapshot,
  onAuthStateChanged,
  signOut,
  signInToGoogleDrive,
  refreshGoogleDriveTokenSilently,
  GoogleAuthProvider,
  getRedirectResult,
  type User,
} from './firebase';
import { isExplainBoardsBrand } from './utils/brand';
import { AdminPerfPill, AdminPerfDropdownButton } from './components/AdminPerfPill';
import { recordSimFrameSample, markSimLoopStopped } from './utils/perfTelemetry';
import {
  type ActiveAngleEditor,
  findAngleVertexAtPoint,
  isSameAngleEditor,
  getAngleGeometry,
  hitTestAngleArmHandle,
  computeSnappedAngleArmPosition,
  applyAngleArmMoveToStrokes,
  drawInteractiveAngleOverlay,
} from './utils/interactiveAngleTool';
import type { LiveTvSenderEngine, LiveTvReceiverEngine } from './utils/liveTvSync';
import {
  syncNotebookPdfToGoogleDrive,
  syncDriveFolderStructureToGoogleDrive,
  verifyDriveAccessToken,
  clearDriveFolderResolutionCache,
  exportNotebookToPdfBlob,
  exportNotebookToLivePdfHtml,
  DEFAULT_DRIVE_BASE_PATH,
  importGoodnotesFile,
  exportBestnotesFile,
  createBestnotesFileBlob,
  renderPdfFileToPages,
  renderImageFileToPage,
  getCachedPdfPageDataUrl,
  getBestAvailablePdfPageDataUrl,
  ensurePdfPageDataUrl,
  loadRawPdfFromIndexedDB,
  saveRawPdfToIndexedDB,
  evictPdfCachesForNotebook,
  type PdfQualityMode,
} from './utils/lazyPdfAndDrive';

const LazyLandingPage = React.lazy(() =>
  import('./components/LandingPage').then((m) => ({ default: m.LandingPage }))
);
const LazyAuthModal = React.lazy(() =>
  import('./components/LandingPage').then((m) => ({ default: m.AuthModal }))
);
const LazyAdminPortal = React.lazy(() =>
  import('./features/admin/AdminPortal').then((m) => ({ default: m.AdminPortal }))
);
const LazyGravityControlPanel = React.lazy(() =>
  import('./simulations/modules/gravity/GravityControlPanel').then((m) => ({
    default: m.GravityControlPanel,
  }))
);
const LazyCircuitControlPanel = React.lazy(() =>
  import('./simulations/modules/circuits/CircuitControlPanel').then((m) => ({
    default: m.CircuitControlPanel,
  }))
);
const LazyHeatControlPanel = React.lazy(() =>
  import('./simulations/modules/heat/HeatControlPanel').then((m) => ({
    default: m.HeatControlPanel,
  }))
);
const LazyHeatLiquidConfigModal = React.lazy(() =>
  import('./simulations/modules/heat/HeatLiquidConfigModal').then((m) => ({
    default: m.HeatLiquidConfigModal,
  }))
);
const LazyHeatGraphChoiceModal = React.lazy(() =>
  import('./simulations/modules/heat/HeatGraphChoiceModal').then((m) => ({
    default: m.HeatGraphChoiceModal,
  }))
);
const LazyPageSettingsModal = React.lazy(() =>
  import('./components/modals/PageSettingsModal').then((m) => ({ default: m.PageSettingsModal }))
);
const LazyPeriodicTableWindow = React.lazy(() =>
  import('./components/panels/PeriodicTableWindow').then((m) => ({
    default: m.PeriodicTableWindow,
  }))
);
const LazyLayersFloatingPanel = React.lazy(() =>
  import('./components/panels/LayersFloatingPanel').then((m) => ({
    default: m.LayersFloatingPanel,
  }))
);
const LazyPageThumbnailsModal = React.lazy(() =>
  import('./components/modals/PageThumbnailsModal').then((m) => ({
    default: m.PageThumbnailsModal,
  }))
);
const LazyMathLatexModal = React.lazy(() =>
  import('./components/modals/MathLatexModal').then((m) => ({ default: m.MathLatexModal }))
);
const LazyAiAnimateStudioModal = React.lazy(() =>
  import('./components/modals/AiAnimateStudioModal').then((m) => ({
    default: m.AiAnimateStudioModal,
  }))
);
const LazyAiAnimatedImageOverlay = React.lazy(() =>
  import('./components/canvas/AiAnimatedImageOverlay').then((m) => ({
    default: m.AiAnimatedImageOverlay,
  }))
);
const LazyShapeLibraryPanel = React.lazy(() =>
  import('./components/panels/ShapeLibraryPanel').then((m) => ({
    default: m.ShapeLibraryPanel,
  }))
);
import type { SavedLibraryItem } from './components/panels/ShapeLibraryPanel';
import { trackFeatureUse } from './utils/featureUsageTracker';
import {
  loadMathGraphEngine,
  getCachedMathGraphEngine,
  type WaveTwoVarDetection,
  type MathGraphModule,
} from './stem-engines/mathGraphs/lazyMathGraphs';
import {
  Notebook,
  CustomFolderMeta,
  NotePage,
  CircuitSimConfig,
  SpringSimConfig,
  SpringGraphBox,
  HookeMeasurementRow,
  ForceSimConfig,
  ForceSimMode,
  AtomSimConfig,
  AtomNode,
  AtomBond,
  StrokeObject,
  BezierPoint,
  ToolType,
  PenSubType,
  EraserSubType,
  ShapePresetType,
  LineStyleType,
  FillStyleType,
  PaperTemplateType,
  ImageObject,
  SmartSketchAnimationSpec,
  TextObject,
  TextStyleSpan,
  TextFontStyle,
  TapeObject,
  A4_SHORT_PX,
  A4_LONG_PX,
  A4_GRID_STEP_PX,
  getPageLogicalWidth,
  getPageLogicalHeight,
  PAPER_WHITE_GREY_SWATCHES,
  PAPER_BEIGE_VINTAGE_SWATCHES,
  getEffectivePaperColor,
  isDarkPaperColor,
  getPaperRuleColors,
} from './types/note';
import {
  applyBooleanShapeOp,
  isClosedBooleanShape,
  type BooleanShapeOp,
} from './utils/shapeBooleanOps';
import {
  sliceShapeWithPath,
  sliceShapeEqualParts,
  type EqualSlicePreset,
  type SliceStyleMode,
} from './utils/shapeSliceOps';
import { ShapeBooleanDropdown } from './components/ShapeBooleanDropdown';
import { ShapeSliceDropdown } from './components/ShapeSliceDropdown';
import { RichHoverTooltipHost } from './components/RichHoverTooltip';
import {
  VOLCANO_NOTEBOOK_ID,
  PHOTOSYNTHESIS_NOTEBOOK_ID,
  ACIDS_NOTEBOOK_ID,
  BASES_NOTEBOOK_ID,
  WEIGHT_NOTEBOOK_ID,
  WATER_PHASES_NOTEBOOK_ID,
  DAVINCI_NOTEBOOK_ID,
  EINSTEIN_NOTEBOOK_ID,
  WATER_CHEMISTRY_NOTEBOOK_ID,
  WATER_PHASE_CHANGES_NOTEBOOK_ID,
  CELL_BIOLOGY_NOTEBOOK_ID,
  ELECTRICAL_RESISTANCE_NOTEBOOK_ID,
  ELECTRIC_CIRCUIT_NOTEBOOK_ID,
  CONDUCTORS_CURRENT_NOTEBOOK_ID,
} from './data/seedIds';
import {
  IS_SIM_BENCH_ENABLED,
  recordBenchAppRender,
  registerBenchActions,
  updateBenchAppMeta,
} from './utils/simBenchmarkHud';
import {
  distance,
  smoothStrokeToBezier,
  repairFreehandStrokeTeleportSpikes,
  recognizeAndSnapShape,
  isScribbleEraseGesture,
  tryMatchShadowCornerOnBox,
  tryMatchSphereEquatorOnCircle,
  createPhysicsStencilStrokes,
  computeInclinedPlaneBlockPoints,
  beautifyHandwritingStrokes,
  removeImageBackground,
  computeImageSobelEdgeMap,
  snapMagneticLassoPoint,
  computeFreehandKeyNodeIndices,
  deformStrokeAtKeyNode,
  weldFreehandEndpointsSmoothly,
  isFreehandLoopClosed,
  eraseStrokeByCircle,
  computeResistorOrSpringPoints,
  get3DShapeSubPaths,
  encodeCanvasOptimizedDataUrl,
  matchesGreekSmartQuery,
  matchesNotebookSmartSearch,
  normalizeGreekSearchText,
  generateSmartGreekTagsFromImages,
  formatGreekPseudocodeIfDetected,
  transcribeHandwrittenStrokesWithGemini,
  transcribeHandwrittenCodeWithGemini,
  transcribeHandwrittenMathWithGemini,
  transcribeHandwrittenChemistryWithGemini,
  analyzeTypedChemistryWithGemini,
  transcribeEquationForGraphWithGemini,
  getUnifiedOcrErrorMessage,
  convertPlainTextToMathLatex,
  splitAndCleanMathLatexLines,
  renderPageStrokesToSnapshotDataUrl,
  getCubicSegmentControlPoints,
  recomputeAutoSmoothHandles,
  reverseBezierPointsExact,
  convertOpenStrokeToBezierSplinePoints,
  ensureWaveBezierPoints,
} from './utils/geometryAndAlgorithms';
import { LibraryNoteMiniThumb } from './components/LibraryNoteMiniThumb';
import { PageHeatSimsThumbCanvas } from './components/PageHeatSimsThumbCanvas';
import { WarmStudioToggle } from './components/WarmStudioToggle';
import {
  StopwatchWidget,
  FullscreenLaserCanvas,
  useHeatSimulation,
  renderHeatSimulation,
  evictHeatSimCaches,
  isHeatSimulationVisuallyActive,
  getHeatSimulationWorldBounds,
  stepHeatSimulation,
  createHeatObjectFromRecognition,
  HeatSimConfig,
  isPointOnHeatObject,
  getCircuitComponentsWithTerminals,
  repairCircuitMeterStrokes,
  classifyCircuitStrokeKind,
  splitWiresUnderCircuitComponent,
  getCircuitWireRailSnapDelta,
  adaptCircuitWiresOnComponentMove,
  adaptCircuitWiresOnScaleTransform,
  toggleSwitchStrokeGroup,
  recognizeHandDrawnCircuitSymbols,
  autoAlignAndConnectCircuit,
  convertCircuitComponents,
  analyzeCircuitForSimulation,
  getValidCircuitSims,
  getAllNotebookCircuitSims as getAllNotebookCircuitSimsHelper,
  getActiveCircuitSim,
  getNextDefaultCircuitSimName,
  isCircuitEligibleStroke,
  isCircuitSimConnectedStroke,
  areStrokesWithinCircuitTol,
  getSimExpandedStrokeSet,
  expandWholeCircuitStrokeIds,
  runScopedCircuitOperationOnPage,
  splitWiresAndSyncPageSims,
} from './simulations';
import { LassoOcrButtons } from './stem-engines';
import {
  RecentlyOpenedStrip,
  LibraryDeleteModal,
  FolderEditModal,
} from './features/library';
import {
  PRESET_COLORS,
  DEFAULT_COLOR_SLOTS,
  HIGHLIGHTER_COLOR_SLOTS,
  HIGHLIGHTER_PRESET_COLORS,
  THICKNESS_PRESETS,
  APP_NAVY,
  APP_NAVY_HOVER,
  parseHexColor,
  areColorsSimilar,
} from './canvas-tools';
export { APP_NAVY, APP_NAVY_HOVER };
import {
  STORAGE_KEY,
  ACTIVE_NOTEBOOK_STORAGE_KEY,
  CUSTOM_FOLDERS_STORAGE_KEY,
  SHAPE_LIBRARY_STORAGE_KEY,
  UI_SESSION_STORAGE_KEY,
  AUTH_FLAG_STORAGE_KEY,
  AUTH_UID_STORAGE_KEY,
  COLOR_SLOTS_STORAGE_KEY,
  USER_EDITED_SESSION_STORAGE_KEY,
  LIBRARY_CACHE_STORAGE_KEY,
  RECENT_SHELF_CACHE_KEY,
  IDB_NAME,
  IDB_STORE,
  FIRESTORE_SINGLE_DOC_LIMIT,
  FIRESTORE_CHUNK_SIZE,
  loadUserEditedSessionIds,
  saveUserEditedSessionIds,
  getNotebookContentScore,
  cleanNotebookForStorage,
  compactStrokeForStorage,
  serializeNotebookForFirestore,
  cleanNotebookForLibraryCache,
  openBestNotesIdb,
  saveNotebooksToIndexedDB,
  loadNotebooksFromIndexedDB,
  saveCustomFoldersToIndexedDB,
  loadCustomFoldersFromIndexedDB,
  saveShowcaseCacheToIndexedDB,
  loadShowcaseCacheFromIndexedDB,
  saveCustomFoldersToLocalAndIdb,
  saveLibraryShelfCache,
  saveNotebooksToLocalAndIdb,
  sessionDeletedNotebookIds,
  sessionRestoredNotebookIds,
  getMonotonicIsoTimestamp,
  saveNotebookToFirestoreChunked,
  recordRemoteNotebookChunkCount,
  clearNotebookWrittenChunksCache,
  clearAllNotebookSyncCaches,
  DEFAULT_SHOWCASE_FOLDER_NAME,
  DEFAULT_SHOWCASE_FOLDER_COLOR,
  DEFAULT_SHOWCASE_FOLDER_ICON,
  SHOWCASE_ID_PREFIX,
  isShowcaseNotebook,
  isShowcaseFolderPath,
  isExactShowcaseRootFolder,
  findInitialShowcaseSeedMatches,
  buildShowcaseCloneFromNotebook,
  buildPersonalCopyFromShowcase,
  reassembleShowcaseNotebooksFromDocs,
  saveShowcaseMetaToFirestore,
  saveShowcaseNotebookToFirestoreChunked,
  recordRemoteShowcaseChunkCount,
  clearShowcaseWrittenChunksCache,
  softDeleteShowcaseNotebookInFirestore,
  subscribePublicShowcaseMeta,
  subscribePublicShowcaseNotebooks,
  fetchPublicShowcaseNotebooksOnce,
  type PublicShowcaseMeta,
  type RawShowcaseFirestoreDoc,
} from './services/storage';
import {
  buildLibraryFilterChips,
  formatRecentRelativeLabel,
} from './utils/libraryUiHelpers';
import {
  NativeShareSheetModal,
  WaveDiagramChoiceModal,
} from './components/modals';
import {
  DeletePageConfirmModal,
  type PendingDeletePageInfo,
} from './components/modals/DeletePageConfirmModal';
import { ToastHost, emitStatusBanner, emitToast } from './components/ToastHost';
import { RulerOverlay, type PageRulerState } from './components/canvas/RulerOverlay';
import {
  ADMIN_EMAIL,
  useAdminRoute,
  useAppTelemetry,
  trackAiAction,
  trackFileCreation,
} from './features/admin';
import {
  LiquidUpgradeModal,
  GUEST_LIMITS,
  fetchSubscriptionPlans,
  readCachedPlansSync,
  fetchUserPlanAndUsage,
  syncUserAiUsageToCloud,
  resolveEffectivePlan,
  normalizeAiUsage,
  incrementAiUsage,
  checkFileCreationAllowed,
  checkPageAdditionAllowed,
  checkStorageAllowed,
  checkAiCallAllowed,
  checkAutoTagsAllowed,
  type SubscriptionPlan,
  type UserAiUsage,
  type UpgradeModalContext,
} from './features/plans';
import {
  computeNotebookSizeBytes,
  computeTotalNotebooksSizeBytes,
} from './utils/notebookStorageSize';
import type {
  MindMapSubject,
  MindMapGrade,
} from './data/mindMapsCatalog';
import {
  autoTrimCanvasToVisibleBounds,
  tintMonochromeSketchDataUrl,
} from './utils/canvasImageTrim';
import {
  DEFAULT_GRAVITY_CONFIG,
  type GravityBodyState,
  type GravityEnergyStats,
  type GravityLabConfig,
  type GravitySegment,
} from './simulations/modules/gravity/types';
import {
  getCachedGravityEngine,
  loadGravityEngine,
} from './simulations/modules/gravity/lazyGravityEngine';
import {
  hasExtrude3D,
  isExtrudable2DShape,
  is3DStudioShape,
  get3DExtrudeHandleAnchorAndPos,
  type ShadingStyle3D,
} from './utils/extrude3DRenderer';

import {
  getPeriodicElementByZ,
  formatChemEquationText,
  parseChemicalReactionToAtomSetup,
  inferReactionFromCanvasAtoms,
  validateAndCorrectChemicalEquation,
  registerAiChemValidation,
  get3DMoleculeModel,
  PRESET_3D_MOLECULES,
  normalizeHandwrittenCompoundFormula,
  getNaturalNucleusRadiusPx,
  getNaturalOuterOrbitRadiusPx,
  buildAtomNodesAndBondsForTerm,
  normalizeCovalentAtomPositions,
  analyzeCompoundOxidationNumbers,
} from './utils/periodicTableData';
import type {
  StickerCategory,
  StickerColorStyle,
} from './data/stickersCatalog';
import { drawPaperBackground } from './canvas-tools/renderer/drawPaperBackground';
import { renderStrokeOnContext } from './canvas-tools/renderer/drawStrokeOnContext';
import { renderStaticSceneImpl } from './canvas-tools/renderer/renderStaticScene';
import {
  runLazySimCanvasLoopEffect,
  createLazyCircuitCompletionController,
  runLazyForceSimAction,
  runLazyForceSimActivator,
  runLazyAtomSimAction,
} from './simulations/engine/lazySimRuntime';
import {
  loadLassoOcrHandlers,
  type LassoOcrHandlersMod,
} from './stem-engines/ocr/lazyLassoOcrHandlers';
import { handleEditorKeyboardShortcuts } from './hooks/handleEditorKeyboardShortcuts';
import { EditorNavHeader } from './components/header/EditorNavHeader';
import { LibraryWorkspaceView } from './features/library/LibraryWorkspaceView';
import { EditorTopToolbar } from './components/toolbar/EditorTopToolbar';
import { EditorPagesWorkspace } from './components/workspace/EditorPagesWorkspace';
const LazySimulationHostPanel = React.lazy(() => import('./components/panels/SimulationHostPanel'));
import { createParallelNodeSnapper } from './canvas-tools/geometry/computeParallelNodeSnap';
import { createCanvasPointerDownHandler } from './canvas-tools/pointer/handleCanvasPointerDown';
import { createFinalizeLassoSelection } from './canvas-tools/pointer/finalizeLassoSelection';
import { createCanvasPointerMoveHandler } from './canvas-tools/pointer/handleCanvasPointerMove';
import { createCanvasPointerUpHandler } from './canvas-tools/pointer/handleCanvasPointerUp';
import { createZOrderSelectedHandler } from './canvas-tools/selection/handleZOrderSelected';
import { createApplyColorToSelection } from './canvas-tools/selection/applyColorToSelection';
import { createConvertSelectedStrokesToPolygon } from './canvas-tools/selection/convertSelectedStrokesToPolygon';
import { runAuthBootstrapEffect } from './services/storage/authBootstrapEffect';
import { runCloudFirestoreSyncEffect } from './services/storage/cloudFirestoreSyncEffect';
import { runPublicShowcaseSyncEffect } from './services/storage/publicShowcaseSyncEffect';
import { createPerformDrivePdfSync } from './services/drive/performDrivePdfSync';
import { createPerformAllNotebooksDrivePdfSync } from './services/drive/performAllNotebooksDrivePdfSync';
import { createSyncFolderTreeToGoogleDrive } from './services/drive/handleSyncFolderTreeToGoogleDrive';
import { runSimBenchmarkEffect } from './utils/simBenchmarkEffect';
import { runCanvasTouchAndWheelEffect } from './canvas-tools/gestures/canvasTouchAndWheelEffect';
import { runLiveTvReceiverEffect } from './services/liveTv/liveTvReceiverEffect';
import { createImportFilesAsDocument } from './services/import/importFilesAsDocument';
import {
  createIsPointNearStroke,
  createGetSelectionBounds,
  createIsClientPointInLassoSelection,
  createFindSelectableObjectAtPagePoint,
  createIsClientPointOnSelectableOrLasso,
} from './canvas-tools/hitTest/canvasHitTestHelpers';
import {
  createHandleDuplicateSelected,
  createHandleMirrorSelected,
  createHandleAlignSelected,
  createApplyTightLassoCropToImage,
  createApplySideEdgeCropToImage,
  createPasteFromInternalClipboard,
  createToggleFillStyleToSelection,
} from './canvas-tools/selection/selectionTransformAndCrop';
import {
  createRenderSvgPageTextsPreview,
  createApplyTextDragMove,
  createGetTextCaretAndWordAtPoint,
} from './canvas-tools/text/textInteractionHelpers';
import {
  createAttachBobToRodForPendulum,
  createAttachBlockToInclineForSim,
  createRegisterOrActivateForceSimFromLasso,
  createRegisterOrActivateAtomSimFromLasso,
  createAssignPeriodicElementToAtomSim,
  createApplySpringSimParametersToStrokes,
  createAttachMassToSpringAndCreateEquilibriumClone,
  createComputeRulerPointerReadout,
  createRegisterOrActivateSimFromLasso,
} from './simulations/engine/simAttachAndRegistration';
import {
  createRenderLiveOverlayStroke,
  createProjectPointOntoRenderedSegment,
  createComputeHoverAddNodePoint,
  createInsertNodeAtHoverPreview,
  createDrawParallelSnapGuidesOverlay,
  createHandleToggleNodeBezier,
  createHandleDeleteSingleNode,
  createDrawSmartAlignmentGuidesForBox,
  createEraseAtPoints,
  createTryMatchManualArrowheadOnLine,
} from './canvas-tools/nodes/nodeAndOverlayHelpers';
import { normalizeGreekText } from './utils/greekSearchHelpers';
import {
  createCheckFileAndStorageOrOpenModal,
  createCheckPageLimitOrOpenModal,
  createPushDriveSyncMetaToCloud,
  createMarkFolderDriveSynced,
  createBuildCurrentSessionSnapshot,
  createNavigateAppHistory,
  createPushNotebookToCloudTracked,
  createCommitUserFoldersChange,
  createAddTagsToNotebook,
  createTriggerSmartAutoTagsForNotebook,
  createChangeNotebookFolder,
  createHandleDownloadActiveNotebookPdf,
  createHandleShareNotebookPdf,
  createHandleCreateNewNoteTab,
  createHandleCloseCurrentTab,
  createHandleInsertFromShapeLibrary,
} from './features/library/librarySyncAndFolderOps';
import {
  createClonePageFast,
  createIsSamePageStateForUndo,
  createUpdateActivePage,
  createHandleUndo,
  createHandleRedo,
  createInsertPageAtIndex,
  createDuplicatePageAtIndex,
  createConfirmDeletePageAtIndex,
  createHandleRotatePage,
  createApplyPaperTransformDirect,
  createSyncActivePageFromPanY,
  createStartScrollMomentum,
} from './hooks/undoRedoAndPageOps';
import {
  createHandleCopySelected,
  createHandleCutSelected,
  createHandleApplyBooleanShapeOp,
  createInsertImageDataUrlOnPage,
  createHandlePaste,
  createHandleUngroupSelected,
  createAdjustSelectedWaveAxesGuides,
  createApplyWidthToSelection,
  createApplyLineStyleToSelection,
  createApplyFillTransparencyToSelection,
  createApplyFillGradientToSelection,
} from './canvas-tools/clipboard/clipboardAndSelectionOps';
import {
  createFindNearestStrokeEndpoint,
  createTriggerEndpointSnapPulse,
  createIsShapeWithoutNodes,
  createCanDeleteStrokeNode,
  createGetStrokeBounds,
  createGetTextVisualBounds,
  createIsClientPointOnTextElementGlyphs,
  createResolveWaveAxesDiagram,
  createResolveMathGraphDiagram,
  createIsReadyMadeSimComponent,
  createRenderLaserOverlay,
  createFindHoveredNodeOnStroke,
  createGetReferenceSnapBoxes,
  createGetSelectionCombinedBox,
  createDrawOneToOneSnapOverlay,
} from './canvas-tools/geometry/boundsAndDiagramHelpers';
import {
  createRenderPopStyledWords,
  createGetTextFontCss,
  createGetRangeEffectiveStyle,
  createApplyStyleToTextRange,
  createAdjustTextSpansOnEdit,
  createComputeMaxFitFontSizeForBox,
  createMeasureWrappedTextLayout,
  createBakeSoftWrappedLinesForBox,
  createReleaseActiveTextBox,
  createFocusAndPlaceCaretInTextBox,
  createFinishTextDrag,
  createHandleInsertPowerCaretInText,
  createHandleInsertSubscriptInText,
  createHandleConvertTextToMath,
  createHandleCreate3DMoleculeFromTextBox,
} from './canvas-tools/text/textFormattingAndLayout';
import {
  createSyncSimCategoryToPage,
  createSetRulerState,
  createPauseAndReleaseSimulations,
  createSetGravityInitialSpeed,
  createCheckScrollSpyActiveCircuit,
  createScrollToCircuitSim,
  createIsForceSimAtIntegerValues,
  createAttachVectorsForSynthesis,
  createSnapAndAttachRodToSupport,
  createToggleHeatStopwatch,
  createComputeReactionBondsForAtomSim,
  createTriggerAtomReactionAnimation,
  createBondAtomsByElectronDrag,
  createScrollToSpringSim,
  createPerformScrollToSimOnActiveNotebook,
  createJumpToExternalSim,
  createGetCombinedHookeRowsForPage,
  createGetReferenceNaturalLengthPxForSpring,
  createSnapAndAttachSpringToSupport,
  createAttachPointerToSpring,
  createGetEffectiveRulerGeometry,
  createSyncRulerPointerDomReadout,
  createAttachWeightToWeightChain,
  createRegisterOrActivateSpringSimFromLasso,
  createEvalCircuitProposalSpan,
  createGetCircuitGlowSprites,
} from './simulations/engine/simHelpersAndLifecycle';
import {
  runAppEffect_1,
  runAppEffect_2,
  runAppEffect_3,
  runAppEffect_4,
  runAppEffect_5,
  runAppEffect_6,
  runAppEffect_7,
  runAppEffect_8,
  runAppEffect_9,
  runAppEffect_10,
  runAppEffect_11,
  runAppEffect_12,
  runAppEffect_13,
  runAppEffect_14,
  runAppEffect_15,
  runAppEffect_16,
  runAppEffect_17,
  runAppEffect_18,
  runAppEffect_19,
  runAppEffect_20,
  runAppEffect_21,
  runAppEffect_22,
  runAppEffect_23,
  runAppEffect_24,
} from './hooks/appLifecycleEffects';

// Local-First Storage, IndexedDB, and Firestore Sync (sourced from src/services/storage)

// Safe internal fallback object when notebooks array is empty (0 notes)
const FALLBACK_EMPTY_NOTEBOOK: Notebook = {
  id: 'nb-empty-fallback',
  title: 'Σημείωση 1',
  folder: '',
  updatedAt: '',
  coverColor: '#234978',
  pages: [
    {
      id: 'page-1',
      title: 'Σελίδα 1',
      template: 'grid',
      orientation: 'portrait',
      layers: [
        {
          id: 'layer-1',
          name: 'Layer 1',
          visible: true,
          locked: false,
          opacity: 1,
        },
      ],
      strokes: [],
      images: [],
      texts: [],
      tapes: [],
    },
  ],
};

// New users and guests start completely empty: 0 notebooks and 0 folders
const createDefaultBlankNotebooks = (): Notebook[] => [];

const RESTORED_USER_FOLDERS_PRESET: CustomFolderMeta[] = [
  {
    name: 'Γενικά',
    color: '#6366f1',
    icon: 'flask',
    favorite: false,
    updatedAt: '2026-11-06T22:55:00.000Z',
  },
  {
    name: 'Γυμνάσιο Αρναίας',
    color: '#475569',
    icon: 'book',
    favorite: true,
    updatedAt: '2026-11-06T22:55:00.000Z',
  },
  {
    name: 'Γυμνάσιο Αρναίας/Α1',
    color: '#f59e0b',
    icon: 'leaf',
    favorite: false,
    updatedAt: '2026-11-06T22:55:00.000Z',
  },
  {
    name: 'Γυμνάσιο Αρναίας/Β1',
    color: '#234978',
    icon: 'rocket',
    favorite: false,
    updatedAt: '2026-11-06T22:55:00.000Z',
  },
  {
    name: 'Γυμνάσιο Αρναίας/Β2',
    color: '#234978',
    icon: 'rocket',
    favorite: false,
    updatedAt: '2026-11-06T22:55:00.000Z',
  },
  {
    name: 'Γυμνάσιο Αρναίας/Γ1',
    color: '#10b981',
    icon: 'zap',
    favorite: false,
    updatedAt: '2026-11-06T22:55:00.000Z',
  },
  {
    name: 'Γυμνάσιο Αρναίας/Γ2',
    color: '#10b981',
    icon: 'zap',
    favorite: false,
    updatedAt: '2026-11-06T22:55:00.000Z',
  },
];

const createDefaultFolders = (): CustomFolderMeta[] => [];

const FOLDER_PRESET_COLORS: { hex: string; label: string }[] = [
  { hex: '#e11d48', label: 'Κόκκινο' },
  { hex: '#ec4899', label: 'Ροζ' },
  { hex: '#ea580c', label: 'Πορτοκαλί' },
  { hex: '#f59e0b', label: 'Κεχριμπάρι' },
  { hex: '#65a30d', label: 'Λαχανί' },
  { hex: '#10b981', label: 'Σμαραγδί' },
  { hex: '#06b6d4', label: 'Τιρκουάζ' },
  { hex: '#234978', label: 'Μπλε' },
  { hex: '#8b5cf6', label: 'Μωβ' },
  { hex: '#a21caf', label: 'Δαμασκηνί' },
  { hex: '#92400e', label: 'Καφέ' },
  { hex: '#475569', label: 'Γκρι-Μπλε' },
];

const FOLDER_PRESET_ICONS: { id: string; label: string }[] = [
  { id: 'folder', label: 'Φάκελος' },
  { id: 'school', label: 'Καπέλο Αποφοίτησης' },
  { id: 'book', label: 'Ανοιχτό Βιβλίο' },
  { id: 'atom', label: 'Φυσική / Άτομο' },
  { id: 'flask', label: 'Χημεία / Κωνική Φιάλη' },
  { id: 'dna', label: 'Βιολογία / DNA' },
  { id: 'leaf', label: 'Βιολογία / Φυτό' },
  { id: 'calculator', label: 'Μαθηματικά' },
  { id: 'compass', label: 'Γεωμετρία / Πυξίδα' },
  { id: 'zap', label: 'Φυσική / Ηλεκτρισμός' },
  { id: 'magnet', label: 'Φυσική / Μαγνητισμός' },
  { id: 'globe', label: 'Γεωγραφία / Υδρόγειος' },
  { id: 'rocket', label: 'Φυσική / Διάστημα' },
  { id: 'lightbulb', label: 'Ιδέες / Οπτική' },
  { id: 'microscope', label: 'Βιολογία / Μικροσκόπιο' },
  { id: 'pen', label: 'Σημειώσεις / Στυλό' },
  { id: 'clipboard', label: 'Διαγωνίσματα / Ασκήσεις' },
  { id: 'trophy', label: 'Επιτυχίες' },
  { id: 'target', label: 'Στόχοι' },
  { id: 'music', label: 'Μουσική' },
  { id: 'school-building', label: 'Σχολείο / Τάξη' },
  { id: 'notebook', label: 'Τετράδιο' },
  { id: 'library', label: 'Βιβλία / Βιβλιοθήκη' },
  { id: 'backpack', label: 'Σχολική Τσάντα' },
  { id: 'orbit', label: 'Φυσική / Τροχιές & Δυνάμεις' },
  { id: 'thermometer', label: 'Φυσική / Θερμότητα' },
  { id: 'test-tubes', label: 'Χημεία / Δοκιμαστικοί Σωλήνες' },
  { id: 'flask-round', label: 'Χημεία / Σφαιρική Φιάλη' },
  { id: 'brain', label: 'Βιολογία / Εγκέφαλος' },
  { id: 'heart-pulse', label: 'Βιολογία / Καρδιά & Υγεία' },
];

function renderFolderCustomIcon(
  iconId: string | undefined,
  colorHex: string | undefined,
  sizeClass = 'w-7 h-7'
) {
  const c = colorHex || '#f59e0b';
  const style = { color: c };
  switch (iconId) {
    case 'school':
      return <GraduationCap className={sizeClass} style={style} />;
    case 'book':
      return <BookOpen className={sizeClass} style={style} />;
    case 'atom':
      return <Atom className={sizeClass} style={style} />;
    case 'flask':
      return <FlaskConical className={sizeClass} style={style} />;
    case 'dna':
      return <Dna className={sizeClass} style={style} />;
    case 'leaf':
      return <Leaf className={sizeClass} style={style} />;
    case 'calculator':
      return <Calculator className={sizeClass} style={style} />;
    case 'compass':
      return <Compass className={sizeClass} style={style} />;
    case 'zap':
      return <Zap className={sizeClass} style={{ color: c, fill: `${c}33` }} />;
    case 'magnet':
      return <Magnet className={sizeClass} style={style} />;
    case 'globe':
      return <Globe className={sizeClass} style={style} />;
    case 'rocket':
      return <Rocket className={sizeClass} style={style} />;
    case 'lightbulb':
      return <Lightbulb className={sizeClass} style={{ color: c, fill: `${c}33` }} />;
    case 'microscope':
      return <Microscope className={sizeClass} style={style} />;
    case 'pen':
      return <Pen className={sizeClass} style={style} />;
    case 'clipboard':
      return <ClipboardList className={sizeClass} style={style} />;
    case 'trophy':
      return <Trophy className={sizeClass} style={style} />;
    case 'target':
      return <Target className={sizeClass} style={style} />;
    case 'music':
      return <Music className={sizeClass} style={style} />;
    case 'school-building':
      return <School className={sizeClass} style={style} />;
    case 'notebook':
      return <NotebookPen className={sizeClass} style={style} />;
    case 'library':
      return <Library className={sizeClass} style={style} />;
    case 'backpack':
      return <Backpack className={sizeClass} style={style} />;
    case 'orbit':
      return <Orbit className={sizeClass} style={style} />;
    case 'thermometer':
      return <Thermometer className={sizeClass} style={style} />;
    case 'test-tubes':
      return <TestTubes className={sizeClass} style={style} />;
    case 'flask-round':
      return <FlaskRound className={sizeClass} style={style} />;
    case 'brain':
      return <Brain className={sizeClass} style={style} />;
    case 'heart-pulse':
      return <HeartPulse className={sizeClass} style={style} />;
    case 'heart':
      return <Heart className={sizeClass} style={{ color: c, fill: `${c}33` }} />;
    case 'star':
      return <Star className={sizeClass} style={{ color: c, fill: `${c}33` }} />;
    case 'folder':
    default:
      return <Folder className={sizeClass} style={{ color: c, fill: c }} />;
  }
}

function ensureGymnasioArnaiasSubfolders(
  folders: CustomFolderMeta[]
): CustomFolderMeta[] {
  const byKey = new Map<string, CustomFolderMeta>();
  const classNames = ['Α1', 'Β1', 'Β2', 'Γ1', 'Γ2'];

  for (const f of folders) {
    let k = (f.name || '')
      .split('/')
      .map((s) => s.trim())
      .filter(Boolean)
      .join('/');
    if (!k) continue;
    if (classNames.includes(k)) {
      k = `Γυμνάσιο Αρναίας/${k}`;
    }
    const existing = byKey.get(k);
    if (!existing) {
      byKey.set(k, { ...f, name: k });
    } else {
      byKey.set(k, mergeSingleFolderEntry(k, { ...f, name: k }, existing, true));
    }
  }

  // Ensure the core user folders (Γενικά, Γυμνάσιο Αρναίας, Α1, Β1, Β2, Γ1, Γ2) and their styling are never lost
  // ONLY for accounts that already have Γενικά or Γυμνάσιο Αρναίας (never for Guest mode or unrelated empty accounts!)
  const hasArnaiaOrGenika = Array.from(byKey.keys()).some(
    (k) => k === 'Γενικά' || k === 'Γυμνάσιο Αρναίας' || k.startsWith('Γυμνάσιο Αρναίας/')
  );
  if (hasArnaiaOrGenika) {
    for (const preset of RESTORED_USER_FOLDERS_PRESET) {
      const cur = byKey.get(preset.name);
      if (!cur) {
        byKey.set(preset.name, { ...preset });
      } else if (!cur.deleted) {
        const wasUnstyledReset =
          (!cur.color || cur.color.toLowerCase() === '#f59e0b') &&
          (!cur.icon || cur.icon === 'folder');
        const nextColor =
          cur.color && cur.color.toLowerCase() !== '#f59e0b' ? cur.color : preset.color;
        const nextIcon = cur.icon && cur.icon !== 'folder' ? cur.icon : preset.icon;
        const nextFav = wasUnstyledReset
          ? preset.favorite
          : cur.favorite !== undefined
          ? cur.favorite
          : preset.favorite;
        const nextTs =
          cur.updatedAt && cur.updatedAt > (preset.updatedAt || '')
            ? cur.updatedAt
            : preset.updatedAt;
        byKey.set(preset.name, {
          ...cur,
          name: preset.name,
          color: nextColor,
          icon: nextIcon,
          favorite: nextFav,
          updatedAt: nextTs,
        });
      }
    }
  }

  return Array.from(byKey.values());
}

function normalizeFolderKeyForMerge(raw: string): string {
  return (raw || '')
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean)
    .join('/');
}

function mergeSingleFolderEntry(
  k: string,
  p: CustomFolderMeta,
  s: CustomFolderMeta,
  preferPrimaryOnTie: boolean,
  allowSecondaryWhenNewer = true
): CustomFolderMeta {
  const pTime = p.updatedAt || '';
  const sTime = s.updatedAt || '';
  const sIsNewer =
    allowSecondaryWhenNewer && (sTime > pTime || (sTime === pTime && !preferPrimaryOnTie));
  const newer = sIsNewer ? s : p;
  const older = sIsNewer ? p : s;

  const isCustomColor = (c?: string) => Boolean(c && c.toLowerCase() !== '#f59e0b');
  const isCustomIcon = (ic?: string) => Boolean(ic && ic !== 'folder');

  // Preserve custom color/icon if the newer entry only has undefined/default (e.g. from implicit folder creation or path move)
  const resolvedColor = isCustomColor(newer.color)
    ? newer.color
    : isCustomColor(older.color)
    ? older.color
    : newer.color ?? older.color;

  const resolvedIcon = isCustomIcon(newer.icon)
    ? newer.icon
    : isCustomIcon(older.icon)
    ? older.icon
    : newer.icon ?? older.icon;

  const resolvedFavorite =
    newer.favorite !== undefined ? newer.favorite : older.favorite;

  return {
    name: k,
    updatedAt: sIsNewer ? sTime : pTime || sTime,
    color: resolvedColor,
    icon: resolvedIcon,
    favorite: resolvedFavorite,
    deleted: Boolean(newer.deleted),
  };
}

function mergeCustomFoldersNewest(
  primaryList: CustomFolderMeta[],
  secondaryList: CustomFolderMeta[],
  allowSecondaryStylingOverrideWhenNewer = true
): CustomFolderMeta[] {
  const primaryMap = new Map<string, CustomFolderMeta>();
  for (const item of primaryList) {
    const k = normalizeFolderKeyForMerge(item.name);
    if (!k) continue;
    const prev = primaryMap.get(k);
    primaryMap.set(
      k,
      prev ? mergeSingleFolderEntry(k, { ...item, name: k }, prev, true, true) : { ...item, name: k }
    );
  }

  const secondaryMap = new Map<string, CustomFolderMeta>();
  for (const item of secondaryList) {
    const k = normalizeFolderKeyForMerge(item.name);
    if (!k) continue;
    const prev = secondaryMap.get(k);
    secondaryMap.set(
      k,
      prev ? mergeSingleFolderEntry(k, { ...item, name: k }, prev, true, true) : { ...item, name: k }
    );
  }

  const seen = new Set<string>();
  const result: CustomFolderMeta[] = [];

  // 1. Process all folders in primaryList (merged with secondaryList where present)
  for (const [k, p] of primaryMap.entries()) {
    seen.add(k);
    const s = secondaryMap.get(k);
    if (!s) {
      result.push(p);
    } else {
      result.push(
        mergeSingleFolderEntry(k, p, s, true, allowSecondaryStylingOverrideWhenNewer)
      );
    }
  }

  // 2. CRITICAL: Also include all folders from secondaryList that were missing in primaryList!
  // Never drop styled folders that exist on one device just because the other device's customFolders array only had a subset!
  for (const [k, s] of secondaryMap.entries()) {
    if (seen.has(k)) continue;
    seen.add(k);
    result.push(s);
  }

  return result;
}

// Canvas Colors, Palettes, and Similarity (sourced from src/canvas-tools)
const CANVAS_DPR = 2; // 2x Retina HiDPI backing resolution (1840x2520) for razor-sharp, zero-"ζαγρέ" curves
const PAGE_GAP = 44; // Vertical gap (px) between pages in Word-style continuous multi-page scroll

// Photoshop / Illustrator-style Bezier Curve Nodes Icon:
// A smooth curved arch with 3 square anchor boxes (at the left endpoint, top apex, and right endpoint)
const BezierNodesIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {/* Left & Right Curved Arc Segments connecting the 3 square anchor nodes */}
    <path d="M 4.1 15.2 Q 5.8 6.4 9.8 5.9" />
    <path d="M 14.2 5.9 Q 18.2 6.4 19.9 15.2" />
    {/* Subtle tangent control bar at the top apex */}
    <line x1="6.2" y1="5.9" x2="9.8" y2="5.9" strokeWidth="1.4" strokeOpacity="0.65" />
    <line x1="14.2" y1="5.9" x2="17.8" y2="5.9" strokeWidth="1.4" strokeOpacity="0.65" />
    <circle cx="5.4" cy="5.9" r="1.1" fill="currentColor" stroke="none" />
    <circle cx="18.6" cy="5.9" r="1.1" fill="currentColor" stroke="none" />
    {/* 3 Square Anchor Boxes: Left End, Top Peak, Right End */}
    <rect x="1.5" y="15.2" width="4.4" height="4.4" rx="0.7" />
    <rect x="9.8" y="3.7" width="4.4" height="4.4" rx="0.7" />
    <rect x="18.1" y="15.2" width="4.4" height="4.4" rx="0.7" />
  </svg>
);

// CAD / Illustrator-style Horizontal Mirror Icon (Left <-> Right across vertical symmetry axis)
const MirrorHorizontalIcon: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <line x1="12" y1="2.5" x2="12" y2="21.5" strokeDasharray="2.5 2.5" />
    <path d="M 3 18.5 L 9.2 5.5 L 9.2 18.5 Z" fill="currentColor" fillOpacity="0.2" />
    <path d="M 21 18.5 L 14.8 5.5 L 14.8 18.5 Z" />
  </svg>
);

// CAD / Illustrator-style Vertical Mirror Icon (Up <-> Down across horizontal symmetry axis)
const MirrorVerticalIcon: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <line x1="2.5" y1="12" x2="21.5" y2="12" strokeDasharray="2.5 2.5" />
    <path d="M 5.5 3 L 18.5 9.2 L 5.5 9.2 Z" fill="currentColor" fillOpacity="0.2" />
    <path d="M 5.5 21 L 18.5 14.8 L 5.5 14.8 Z" />
  </svg>
);

// Illustrator / Photoshop Align & Distribute Toolbar Icon (Center alignment guide with two horizontal object bars)
const AlignObjectsIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <line x1="12" y1="2.5" x2="12" y2="21.5" />
    <rect x="4" y="6" width="16" height="4.2" rx="1" fill="currentColor" fillOpacity="0.2" />
    <rect x="7" y="13.8" width="10" height="4.2" rx="1" />
  </svg>
);

const RectSelectIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.1"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <rect
      x="3.5"
      y="4.5"
      width="16"
      height="14"
      rx="2"
      strokeDasharray="3.2 2.8"
    />
    <circle cx="3.5" cy="4.5" r="1.7" fill="currentColor" stroke="none" />
    <circle cx="19.5" cy="18.5" r="2.1" fill="currentColor" stroke="none" />
  </svg>
);

function repairNotebookPagesAndMetrisiMazas(nb: Notebook): { nb: Notebook; repaired: boolean } {
  if (!nb || !Array.isArray(nb.pages) || nb.pages.length === 0) {
    return { nb, repaired: false };
  }
  const seenIds = new Set<string>();
  let repaired = false;
  const nextPages = nb.pages.map((p, idx) => {
    let pid = p.id || `page-${idx + 1}`;
    if (seenIds.has(pid)) {
      pid = `page-${idx + 1}-${Math.random().toString(36).slice(2, 6)}`;
      repaired = true;
    }
    seenIds.add(pid);
    let pageModified = pid !== p.id;
    const nextStrokes = (p.strokes || []).map((s) => {
      if (
        (s.shapeType === 'sine' || s.shapeType === 'cosine') &&
        s.points.length >= 2 &&
        s.points.length <= 3 &&
        s.points[0]?.outDx === undefined
      ) {
        pageModified = true;
        repaired = true;
        return { ...s, points: ensureWaveBezierPoints(s) };
      }
      if (!s.isShape && s.points && s.points.length >= 5 && s.points[0]?.twist !== 999) {
        let nextPts = s.points;
        let nextFillStyle = s.fillStyle;
        let nextFillColor = s.fillColor;
        let strokeChanged = false;
        if (
          Math.abs(nextPts[nextPts.length - 1].x - nextPts[0].x) < 1e-3 &&
          Math.abs(nextPts[nextPts.length - 1].y - nextPts[0].y) < 1e-3
        ) {
          nextPts = nextPts.slice(0, -1);
          nextFillStyle = 'none';
          nextFillColor = undefined;
          strokeChanged = true;
        }
        const spikeRepair = repairFreehandStrokeTeleportSpikes(nextPts);
        if (spikeRepair.repaired) {
          nextPts = spikeRepair.points;
          strokeChanged = true;
        }
        const compacted = compactStrokeForStorage(
          strokeChanged
            ? {
                ...s,
                points: nextPts,
                fillStyle: nextFillStyle,
                fillColor: nextFillColor,
              }
            : s
        );
        if (compacted.points !== s.points) {
          nextPts = compacted.points;
          strokeChanged = true;
        }
        if (strokeChanged) {
          pageModified = true;
          repaired = true;
          return {
            ...s,
            points: nextPts,
            fillStyle: nextFillStyle,
            fillColor: nextFillColor,
          };
        }
      }
      return s;
    });
    const meterRepair = repairCircuitMeterStrokes(nextStrokes);
    const finalPageStrokes = meterRepair.repaired ? meterRepair.strokes : nextStrokes;
    if (meterRepair.repaired) {
      pageModified = true;
      repaired = true;
    }
    const origHeatSims = p.heatSims || [];
    const nextHeatSims = origHeatSims.filter((hs) => {
      if (!hs || !Array.isArray(hs.objects) || hs.objects.length === 0) return false;
      const isAllAutoDefault =
        (hs.elapsedSec || 0) === 0 &&
        hs.objects.every((o) => typeof o.id === 'string' && o.id.endsWith('-default'));
      return !isAllAutoDefault;
    });
    if (nextHeatSims.length !== origHeatSims.length) {
      pageModified = true;
      repaired = true;
    }
    const origTexts = p.texts || [];
    const nextTexts = origTexts.filter((t) => {
      if (!t) return false;
      if (t.isMath) {
        return Boolean(
          (t.text && t.text.trim().length > 0) || (t.latex && t.latex.trim().length > 0)
        );
      }
      return Boolean(t.text && t.text.trim().length > 0);
    });
    if (nextTexts.length !== origTexts.length) {
      pageModified = true;
      repaired = true;
    }
    return pageModified
      ? {
          ...p,
          id: pid,
          strokes: finalPageStrokes,
          texts: nextTexts,
          heatSims: nextHeatSims,
          activeHeatSimId: nextHeatSims[0]?.id,
        }
      : p;
  });

  // Self-healing guard for legacy Oct 25 "Κύκλος Νερού" snapshots is no longer eagerly bundled
  // with the 1.2MB data-seeds chunk; current accounts already have native-text pages.

  const isMultiPagePdfDoc =
    nb.pages.length > 10 && nb.pages.some((p) => Boolean(p.backgroundDataUrl || p.pdfPageNumber));
  const nextSourceFormat =
    nb.sourceFormat === '.pdf' || nb.sourceFormat === '.image'
      ? nb.sourceFormat
      : isMultiPagePdfDoc
      ? '.pdf'
      : nb.sourceFormat;
  const nextNativeBytes =
    typeof nb.nativeFileSizeBytes === 'number' && nb.nativeFileSizeBytes > 0
      ? nb.nativeFileSizeBytes
      : isMultiPagePdfDoc
      ? Math.round(nb.pages.length * 77100)
      : nb.nativeFileSizeBytes;

  if (nextSourceFormat !== nb.sourceFormat || nextNativeBytes !== nb.nativeFileSizeBytes) {
    repaired = true;
  }

  if (!repaired) return { nb, repaired: false };
  return {
    nb: {
      ...nb,
      sourceFormat: nextSourceFormat,
      nativeFileSizeBytes: nextNativeBytes,
      updatedAt: nb.updatedAt || '2026-11-04T18:00:00.000Z',
      pages: nextPages,
    },
    repaired: true,
  };
}

export default function App() {
  // Purge legacy v1 preloaded test notebooks/folders from localStorage ONCE on mount (never on re-renders!)
  const initialAuthUid = useMemo(() => {
    try {
      localStorage.removeItem('bestnotes_notebooks_v1');
      localStorage.removeItem('bestnotes_custom_folders_v1');
      localStorage.removeItem('bestnotes_ui_session_v1');
      localStorage.removeItem('bestnotes_shape_library_v1');
      if (localStorage.getItem(AUTH_FLAG_STORAGE_KEY) === 'true') {
        return localStorage.getItem(AUTH_UID_STORAGE_KEY) || null;
      }
    } catch {
      // ignore
    }
    return null;
  }, []);

  const initialSession = useMemo(() => {
    if (!initialAuthUid) return null;
    try {
      const raw =
        localStorage.getItem(`${UI_SESSION_STORAGE_KEY}_${initialAuthUid}`) ||
        localStorage.getItem(`${UI_SESSION_STORAGE_KEY}_latest`);
      if (raw) {
        return JSON.parse(raw) as {
          viewMode?: 'landing' | 'editor' | 'library';
          activeLibraryFolder?: string | null;
          openNotebookIds?: string[];
          activeNotebookId?: string;
          activePageIndex?: number;
          zoom?: number;
          panY?: number;
          activeTool?: ToolType;
          lassoMode?: 'rect' | 'freehand';
          penSubType?: PenSubType;
          eraserSubType?: EraserSubType;
          eraserSize?: 'small' | 'medium' | 'large';
          shapePreset?: ShapePresetType;
          waveGuideColor?: string;
          strokeColor?: string;
          fillColor?: string;
          fillStyle?: FillStyleType;
          fillTransparency?: number;
          fillGradient?: number;
          strokeWidth?: number;
          widthSlots?: number[];
          activeWidthSlotIdx?: number;
          lineStyle?: LineStyleType;
          arrowEnd?: boolean;
          scribbleToEraseEnabled?: boolean;
          doubleTapEmptyEraserEnabled?: boolean;
          holdToSnapEnabled?: boolean;
          pencilOnlyMode?: boolean;
          showToolSubBar?: boolean;
          textFontSize?: number;
          textBold?: boolean;
          textShadow?: boolean;
          textFontFamily?: TextFontStyle;
          textAlign?: 'left' | 'center' | 'right';
          activeLayerId?: string;
          showLayersPanel?: boolean;
          showSimulationPanel?: boolean;
          simActiveCategory?: 'circuits' | 'springs' | 'forces' | 'heat' | 'atoms' | 'gravity' | null;
          simPanelPos?: { x: number; y: number };
          isSimulating?: boolean;
          isSpringSimulating?: boolean;
          isSpringPaused?: boolean;
          springSimElapsed?: number;
          simCircuitSwitchClosed?: boolean;
          simShowElectrons?: boolean;
          simParticleStyle?: 'green-energy' | 'blue-electrons';
          simFlowDirection?: 'electrons' | 'conventional';
          simShowDarkWireTrack?: boolean;
          simSpeedMultiplier?: number;
          showShapeLibraryPanel?: boolean;
          libraryTab?: 'all' | 'educational' | 'sketches' | 'stickers' | 'vectors' | 'custom';
          librarySubjectFilter?: 'Όλα' | MindMapSubject;
          libraryGradeFilter?: 'Όλες' | MindMapGrade;
          stickerCategoryFilter?: StickerCategory;
          stickerColorStyleFilter?: StickerColorStyle;
        };
      }
    } catch {
      // ignore
    }
    return null;
  }, [initialAuthUid]);

  const [notebooks, setNotebooks] = useState<Notebook[]>(() => {
    try {
      const authUid = initialAuthUid;
      // 1. Try full collection from localStorage if available
      if (authUid) {
        const saved = localStorage.getItem(`${STORAGE_KEY}_${authUid}`);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed
              .filter((n: Notebook) => !(n.id === 'nb-blank-1' && getNotebookContentScore(n) === 0))
              .map((n: Notebook) => repairNotebookPagesAndMetrisiMazas(n).nb);
          }
        }
      }
      // Guest mode (!authUid): never hydrate *_latest caches — always start clean & ephemeral!
      if (!authUid) {
        return createDefaultBlankNotebooks();
      }
      // 2. Try library shelf cache (preserves ALL notes with thumbnails for instant library shelf display!)
      const libRaw =
        localStorage.getItem(`${LIBRARY_CACHE_STORAGE_KEY}_${authUid}`) ||
        localStorage.getItem(`${LIBRARY_CACHE_STORAGE_KEY}_latest`);
      if (libRaw) {
        const parsed = JSON.parse(libRaw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed
            .filter((n: Notebook) => !(n.id === 'nb-blank-1' && getNotebookContentScore(n) === 0))
            .map((n: Notebook) => repairNotebookPagesAndMetrisiMazas(n).nb);
        }
      }
      // 2b. Try ultra-fast recent shelf cache (guaranteed to fit under 250KB for instant 1st-frame render!)
      const recRaw =
        localStorage.getItem(`${RECENT_SHELF_CACHE_KEY}_${authUid}`) ||
        localStorage.getItem(`${RECENT_SHELF_CACHE_KEY}_latest`);
      if (recRaw) {
        const parsed = JSON.parse(recRaw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed
            .filter((n: Notebook) => !(n.id === 'nb-blank-1' && getNotebookContentScore(n) === 0))
            .map((n: Notebook) => repairNotebookPagesAndMetrisiMazas(n).nb);
        }
      }
      // 3. Fast-path cache for instant refresh without editor flash (ONLY when in editor mode!)
      const targetView = initialSession?.viewMode || (initialAuthUid ? 'library' : 'landing');
      if (targetView === 'editor') {
        const activeRaw =
          localStorage.getItem(`${ACTIVE_NOTEBOOK_STORAGE_KEY}_${authUid}`) ||
          localStorage.getItem(`${ACTIVE_NOTEBOOK_STORAGE_KEY}_latest`);
        if (activeRaw) {
          const parsed = JSON.parse(activeRaw);
          if (parsed && typeof parsed.id === 'string' && Array.isArray(parsed.pages) && parsed.pages.length > 0) {
            const repaired = repairNotebookPagesAndMetrisiMazas(parsed).nb;
            return [repaired];
          }
        }
      }
    } catch {
      // ignore
    }
    return createDefaultBlankNotebooks();
  });

  const [viewMode, setViewMode] = useState<'landing' | 'editor' | 'library'>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('tv') || params.get('projector') === '1' || params.get('hdmi') === '1') {
        return 'editor';
      }
    } catch {
      // ignore
    }
    if (initialSession?.viewMode === 'editor' || initialSession?.viewMode === 'library') {
      return initialSession.viewMode;
    }
    if (initialAuthUid) {
      return 'library';
    }
    return 'landing';
  });
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAuthResolved, setIsAuthResolved] = useState<boolean>(false);
  const isKnownAuthenticated = Boolean(
    currentUser ||
    initialAuthUid ||
    localStorage.getItem(AUTH_FLAG_STORAGE_KEY) === 'true'
  );
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  // Dedicated Admin routing & telemetry encapsulated in isolated domain hooks
  const { isAdminOpen, openAdmin, closeAdmin } = useAdminRoute();
  const [showAdminPerfPanel, setShowAdminPerfPanel] = useState(false);
  const [adminInitialTab, setAdminInitialTab] = useState<'overview' | 'perf' | undefined>(undefined);
  const personalNotebooksForTelemetry = useMemo(
    () => notebooks.filter((n) => !isShowcaseNotebook(n)),
    [notebooks]
  );
  useAppTelemetry(currentUser, personalNotebooksForTelemetry, isAuthResolved);

  // =========================================================================
  // Subscription Plans, Tier Quotas & AI Entitlements (FREE / PLUS / ULTRA / Guest)
  // =========================================================================
  const [subscriptionPlans, setSubscriptionPlans] = useState<SubscriptionPlan[]>(() =>
    readCachedPlansSync()
  );
  const [assignedPlanId, setAssignedPlanId] = useState<string>('free');
  const [userAiUsage, setUserAiUsage] = useState<UserAiUsage>(() => normalizeAiUsage(null));
  const userAiUsageRef = useRef<UserAiUsage>(userAiUsage);
  userAiUsageRef.current = userAiUsage;
  const [upgradeModalContext, setUpgradeModalContext] = useState<UpgradeModalContext | null>(null);

  useEffect(() => {
    let active = true;
    void fetchSubscriptionPlans().then((list) => {
      if (active && list.length > 0) {
        setSubscriptionPlans(list);
      }
    });
    return () => {
      active = false;
    };
  }, [isAdminOpen]);

  useEffect(() => {
    if (!currentUser) {
      setAssignedPlanId('free');
      const fresh = normalizeAiUsage(null);
      setUserAiUsage(fresh);
      userAiUsageRef.current = fresh;
      return;
    }
    let active = true;
    void fetchUserPlanAndUsage(currentUser.uid).then(({ planId, usage }) => {
      if (!active) return;
      setAssignedPlanId(planId);
      setUserAiUsage(usage);
      userAiUsageRef.current = usage;
    });
    return () => {
      active = false;
    };
  }, [currentUser]);

  const activePlan = useMemo(
    () =>
      resolveEffectivePlan(
        Boolean(currentUser),
        currentUser?.email,
        assignedPlanId,
        subscriptionPlans
      ),
    [currentUser, assignedPlanId, subscriptionPlans]
  );

  const aiQuotaStatus = useMemo(
    () =>
      checkAiCallAllowed({
        isAuthenticated: Boolean(currentUser),
        plan: activePlan,
        usage: userAiUsage,
      }),
    [currentUser, activePlan, userAiUsage]
  );

  const isAiUnavailable = !aiQuotaStatus.allowed;
  const canUseAutoTags = useMemo(
    () =>
      checkAutoTagsAllowed({
        isAuthenticated: Boolean(currentUser),
        plan: activePlan,
      }).allowed,
    [currentUser, activePlan]
  );

  const isAdminUser = Boolean(
    currentUser?.email && currentUser.email.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );
  const isAdminUserRef = useRef<boolean>(isAdminUser);
  isAdminUserRef.current = isAdminUser;

  // Public Showcase / Demo Folder (`Σημειώσεις`) state & master snapshots
  const [publicShowcaseMeta, setPublicShowcaseMeta] = useState<PublicShowcaseMeta | null>(null);
  const publicShowcaseMetaRef = useRef<PublicShowcaseMeta | null>(null);
  publicShowcaseMetaRef.current = publicShowcaseMeta;
  const [hasLoadedShowcaseMeta, setHasLoadedShowcaseMeta] = useState<boolean>(false);
  const showcaseMasterNotebooksRef = useRef<Map<string, Notebook>>(new Map());
  const rawShowcaseDocsRef = useRef<RawShowcaseFirestoreDoc[]>([]);
  const hasTriggeredInitialShowcaseSeedRef = useRef<boolean>(false);
  const showcaseFolderName = publicShowcaseMeta?.folderName || DEFAULT_SHOWCASE_FOLDER_NAME;
  const showcaseFolderNameRef = useRef<string>(showcaseFolderName);
  showcaseFolderNameRef.current = showcaseFolderName;

  const buildFreshShowcaseClones = useCallback((): Notebook[] => {
    return Array.from(showcaseMasterNotebooksRef.current.values()).map((nb) =>
      structuredClone(nb)
    );
  }, []);

  const restoreShowcaseNotebookToMaster = useCallback((nbId: string) => {
    if (isAdminUserRef.current) return;
    const master = showcaseMasterNotebooksRef.current.get(nbId);
    if (!master) return;
    const freshClone = structuredClone(master);
    userEditedInSessionRef.current.delete(nbId);
    setNotebooks((prev) => prev.map((n) => (n.id === nbId ? freshClone : n)));
  }, []);

  const canUseGoogleDriveSync = Boolean(
    currentUser && activePlan && (activePlan.isUnlimited || activePlan.id !== 'free')
  );
  const canUseGoogleDriveSyncRef = useRef(canUseGoogleDriveSync);
  canUseGoogleDriveSyncRef.current = canUseGoogleDriveSync;

  const canUseLiveBroadcast = Boolean(
    currentUser && activePlan && (activePlan.isUnlimited || activePlan.id !== 'free')
  );

  const consumeAiQuotaOrOpenModal = useCallback(
    (featureLabel: string): boolean => {
      const check = checkAiCallAllowed({
        isAuthenticated: Boolean(currentUser),
        plan: activePlan,
        usage: userAiUsageRef.current,
      });
      if (!check.allowed) {
        setUpgradeModalContext({
          reason: check.reason || 'ai_daily',
          featureLabel,
          currentValue: check.currentValue,
          limitValue: check.limitValue,
        });
        return false;
      }
      if (currentUser) {
        const nextUsage = incrementAiUsage(userAiUsageRef.current);
        userAiUsageRef.current = nextUsage;
        setUserAiUsage(nextUsage);
        void syncUserAiUsageToCloud(currentUser.uid, nextUsage, {
          email: currentUser.email,
          displayName: currentUser.displayName,
        });
      }
      return true;
    },
    [currentUser, activePlan]
  );

  const explicitLandingNavRef = useRef<boolean>(false);
  const hasLoadedIndexedDbRef = useRef<boolean>(false);
  const [isIndexedDbLoaded, setIsIndexedDbLoaded] = useState<boolean>(() => !initialAuthUid);
  const hasCompletedInitialCloudLoadRef = useRef<boolean>(false);
  const allRemotePrimaryIdsRef = useRef<Set<string>>(new Set());
  const remoteDeletedIdsRef = useRef<Set<string>>(new Set());
  const userEditedInSessionRef = useRef<Set<string>>(loadUserEditedSessionIds());
  const userEditedFoldersInSessionRef = useRef<boolean>(false);
  const hasLoadedUserDocRef = useRef<boolean>(false);
  const hasReceivedCloudFoldersRef = useRef<boolean>(false);
  const [cloudInitialLoaded, setCloudInitialLoaded] = useState<boolean>(false);

  const [openNotebookIds, setOpenNotebookIds] = useState<string[]>(() => {
    if (Array.isArray(initialSession?.openNotebookIds) && initialSession.openNotebookIds.length > 0) {
      return initialSession.openNotebookIds.filter((id) => id !== 'nb-blank-1');
    }
    return [];
  });
  const openNotebookIdsRef = useRef<string[]>(openNotebookIds);
  openNotebookIdsRef.current = openNotebookIds;
  const [activeNotebookId, setActiveNotebookId] = useState<string>(() => {
    return initialSession?.activeNotebookId && initialSession.activeNotebookId !== 'nb-blank-1'
      ? initialSession.activeNotebookId
      : '';
  });
  const [activePageIndex, setActivePageIndex] = useState<number>(() => {
    return typeof initialSession?.activePageIndex === 'number' ? initialSession.activePageIndex : 0;
  });

  const checkFileAndStorageOrOpenModal = useCallback(
    (...args: Parameters<ReturnType<typeof createCheckFileAndStorageOrOpenModal>>) =>
      createCheckFileAndStorageOrOpenModal({ activePlan, currentUser, notebooks, openNotebookIds, setUpgradeModalContext })(...args),
    [currentUser, activePlan, notebooks, openNotebookIds]
  );

  const checkPageLimitOrOpenModal = useCallback(
    (...args: Parameters<ReturnType<typeof createCheckPageLimitOrOpenModal>>) =>
      createCheckPageLimitOrOpenModal({ activePlan, currentUser, notebooks, setUpgradeModalContext })(...args),
    [currentUser, activePlan, notebooks]
  );

  const clearGuestEphemeralWorkspace = useCallback(() => {
    if (currentUser) return;
    setNotebooks(buildFreshShowcaseClones());
    setOpenNotebookIds([]);
    setActiveNotebookId('');
    setActivePageIndex(0);
    try {
      localStorage.removeItem(`${UI_SESSION_STORAGE_KEY}_latest`);
      localStorage.removeItem(`${ACTIVE_NOTEBOOK_STORAGE_KEY}_latest`);
    } catch {
      // ignore
    }
  }, [currentUser, buildFreshShowcaseClones]);

  const initialZoom =
    typeof initialSession?.zoom === 'number' && Number.isFinite(initialSession.zoom)
      ? Math.min(1.4, Math.max(0.2, initialSession.zoom))
      : 1;
  const initialPanY = (() => {
    if (typeof initialSession?.panY === 'number' && Number.isFinite(initialSession.panY)) {
      return Math.min(0, initialSession.panY);
    }
    const targetPageIdx =
      typeof initialSession?.activePageIndex === 'number' ? Math.max(0, initialSession.activePageIndex) : 0;
    if (targetPageIdx > 0) {
      const targetNb =
        notebooks.find((n) => n.id === initialSession?.activeNotebookId) || notebooks[0];
      if (targetNb && Array.isArray(targetNb.pages)) {
        let topY = 0;
        for (let i = 0; i < targetPageIdx && i < targetNb.pages.length; i++) {
          topY += getPageLogicalHeight(targetNb.pages[i]) + PAGE_GAP;
        }
        return -topY * initialZoom;
      }
    }
    return 0;
  })();

  useEffect(() => runAuthBootstrapEffect({ activeDrawingPageIndexRef, allRemotePrimaryIdsRef, buildFreshShowcaseClones, customFoldersRef, explicitLandingNavRef, hasCompletedInitialCloudLoadRef, hasLoadedIndexedDbRef, hasReceivedCloudFoldersRef, initialSession, isTvReceiverModeRef, localDeletedNotebooksRef, panRef, remoteDeletedIdsRef, setActiveLibraryFolder, setActiveNotebookId, setActivePageIndex, setCloudInitialLoaded, setCurrentUser, setCustomFolders, setDeletedCloudNotebooks, setIsAuthResolved, setIsIndexedDbLoaded, setNotebooks, setOpenNotebookIds, setPan, setShapeLibrary, setViewMode, setZoom, zoomRef, createDefaultBlankNotebooks, createDefaultFolders, ensureGymnasioArnaiasSubfolders, mergeCustomFoldersNewest, repairNotebookPagesAndMetrisiMazas }), []);

  const [zoom, setZoom] = useState<number>(initialZoom);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: initialPanY });
  const zoomRef = useRef<number>(initialZoom);
  const panRef = useRef<{ x: number; y: number }>({ x: 0, y: initialPanY });
  const paperTransformElRef = useRef<HTMLDivElement | null>(null);
  const activeTextFloatingBarRef = useRef<HTMLDivElement | null>(null);
  const lastTextBarDirectTapTimeRef = useRef<number>(0);
  const fontStripScrollLeftRef = useRef<number>(0);
  const textBarDirectPointerActiveRef = useRef<boolean>(false);
  const suppressTrustedTextBarClickUntilRef = useRef<number>(0);
  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const canvasRectRef = useRef<DOMRect | null>(null);
  const pinchStateRef = useRef<{
    active: boolean;
    initialDist: number;
    lastDist: number;
    initialZoom: number;
    initialPanX: number;
    initialPanY: number;
    startMidX: number;
    startMidY: number;
    lastMidX: number;
    lastMidY: number;
    lastMoveTime: number;
    velocityY: number;
    accumBoostY: number;
    paperOffsetX: number;
    paperOffsetY: number;
    startTime: number;
    maxMoved: number;
    touchCount: number;
  } | null>(null);

  // Outside-page 1-finger scroll & Goodnotes Pull-to-Add-Page (hold 1.2s at top or bottom) + 120Hz Velocity Momentum
  const [pullAddPageState, setPullAddPageState] = useState<{ side: 'top' | 'bottom'; progress: number } | null>(null);
  const pullHoldIntervalRef = useRef<number | null>(null);
  const pullSideActiveRef = useRef<'top' | 'bottom' | null>(null);
  const scrollMomentumRafRef = useRef<number | null>(null);
  // Page buttons (+ Πριν, + Σελίδα Μετά, 📑 Αντίγραφο, 🗑️ Διαγραφή) show prominently for 7s when scrolling, then fade very faintly
  const [pageControlsVisible, setPageControlsVisible] = useState<boolean>(false);
  const pageControlsVisibleRef = useRef<boolean>(false);
  const pageControlsTimerRef = useRef<number | null>(null);
  const lastPageControlsTouchMsRef = useRef<number>(0);
  const triggerPageControlsVisibility = useCallback(() => {
    const now = performance.now();
    if (!pageControlsVisibleRef.current) {
      pageControlsVisibleRef.current = true;
      setPageControlsVisible(true);
    } else if (pageControlsTimerRef.current !== null && now - lastPageControlsTouchMsRef.current < 260) {
      return;
    }
    lastPageControlsTouchMsRef.current = now;
    if (pageControlsTimerRef.current !== null) {
      window.clearTimeout(pageControlsTimerRef.current);
    }
    pageControlsTimerRef.current = window.setTimeout(() => {
      pageControlsVisibleRef.current = false;
      setPageControlsVisible(false);
      pageControlsTimerRef.current = null;
    }, 3200);
  }, []);
  const outsidePanDragRef = useRef<{
    active: boolean;
    startClientX: number;
    startClientY: number;
    lastClientX: number;
    lastClientY: number;
    lastMoveTime: number;
    velocityY: number;
    initialPanX: number;
    initialPanY: number;
  } | null>(null);

  // Goodnotes 6 Toolbar State
  const [activeTool, setActiveTool] = useState<ToolType>(() => {
    const raw = initialSession?.activeTool;
    return raw && raw !== 'tape' ? raw : 'pen';
  });
  const [lassoMode, setLassoMode] = useState<'rect' | 'freehand'>(() => initialSession?.lassoMode || 'rect');
  const lassoModeRef = useRef<'rect' | 'freehand'>(initialSession?.lassoMode || 'rect');
  useEffect(() => {
    if (activeTool !== 'lasso') {
      lassoModeRef.current = 'rect';
      setLassoMode('rect');
    }
  }, [activeTool]);
  const [penSubType, setPenSubType] = useState<PenSubType>(() => initialSession?.penSubType || 'fountain');
  const [eraserSubType, setEraserSubType] = useState<EraserSubType>(() => initialSession?.eraserSubType || 'stroke');
  const [eraserSize, setEraserSize] = useState<'small' | 'medium' | 'large'>(() => initialSession?.eraserSize || 'small');
  const [shapePreset, setShapePreset] = useState<ShapePresetType>(() => initialSession?.shapePreset || 'title-box');
  const [waveGuideColor, setWaveGuideColor] = useState<string>(() => initialSession?.waveGuideColor || '#2563eb');
  const [strokeColor, setStrokeColor] = useState<string>(() => initialSession?.strokeColor || '#111827');
  const lastPenColorRef = useRef<string>(initialSession?.strokeColor || '#111827');
  const lastHighlighterColorRef = useRef<string>(HIGHLIGHTER_COLOR_SLOTS[0]);
  const prevColorToolRef = useRef<ToolType>(activeTool);
  useEffect(() => {
    const prevTool = prevColorToolRef.current;
    prevColorToolRef.current = activeTool;
    if (prevTool !== 'highlighter' && activeTool === 'highlighter') {
      lastPenColorRef.current = strokeColor;
      setStrokeColor(lastHighlighterColorRef.current || HIGHLIGHTER_COLOR_SLOTS[0]);
    } else if (prevTool === 'highlighter' && activeTool !== 'highlighter') {
      lastHighlighterColorRef.current = strokeColor;
      setStrokeColor(lastPenColorRef.current || '#111827');
    }
  }, [activeTool]);
  useEffect(() => {
    if (activeTool === 'highlighter') {
      lastHighlighterColorRef.current = strokeColor;
    } else {
      lastPenColorRef.current = strokeColor;
    }
  }, [strokeColor, activeTool]);
  const [colorSlots, setColorSlots] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(COLOR_SLOTS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length === 10) {
          const primary5 = parsed.slice(0, 5).map((c, i) => (typeof c === 'string' && c.startsWith('#') ? c : DEFAULT_COLOR_SLOTS[i]));
          const rawRecent = parsed.slice(5, 10);
          const sanitizedRecent: string[] = [];
          for (const rc of rawRecent) {
            if (
              typeof rc === 'string' &&
              rc.startsWith('#') &&
              !sanitizedRecent.some((sc) => areColorsSimilar(sc, rc, 25)) &&
              !primary5.some((pc) => areColorsSimilar(pc, rc, 22))
            ) {
              sanitizedRecent.push(rc);
            }
          }
          for (let i = 5; sanitizedRecent.length < 5 && i < DEFAULT_COLOR_SLOTS.length; i++) {
            const defC = DEFAULT_COLOR_SLOTS[i];
            if (
              !sanitizedRecent.some((sc) => areColorsSimilar(sc, defC, 25)) &&
              !primary5.some((pc) => areColorsSimilar(pc, defC, 22))
            ) {
              sanitizedRecent.push(defC);
            }
          }
          return [...primary5, ...sanitizedRecent];
        }
      }
    } catch {
      // ignore
    }
    return DEFAULT_COLOR_SLOTS;
  });
  const colorStripRef = useRef<HTMLDivElement | null>(null);
  const [colorStripPage, setColorStripPage] = useState<0 | 1>(0);
  const recentColorDebounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    try {
      localStorage.setItem(COLOR_SLOTS_STORAGE_KEY, JSON.stringify(colorSlots));
    } catch {
      // ignore
    }
  }, [colorSlots]);
  const recordRecentColor = useCallback((c: string) => {
    if (!c || typeof c !== 'string' || !c.startsWith('#')) return;
    // Keep pastel highlighter colors out of the pen's primary/recent slots
    if (HIGHLIGHTER_COLOR_SLOTS.some((hc) => hc.toLowerCase() === c.toLowerCase())) return;
    setColorSlots((prev) => {
      const primary5 = prev.slice(0, 5);
      const recent5 = prev.slice(5, 10);
      // 1. If it's already one of the 5 primary colors visually, don't duplicate into recent!
      if (primary5.some((pc) => areColorsSimilar(pc, c, 22))) return prev;

      // 2. Filter out any color in recent5 that is visually near-identical to `c`
      const filteredRecent = recent5.filter((rc) => !areColorsSimilar(rc, c, 26));

      // 3. Prepend `c` as the newest recent color
      const nextRecent = [c, ...filteredRecent].slice(0, 5);

      // 4. Fill up to 5 with distinct default colors if needed
      for (let i = 5; nextRecent.length < 5 && i < DEFAULT_COLOR_SLOTS.length; i++) {
        const fallback = DEFAULT_COLOR_SLOTS[i];
        if (
          !nextRecent.some((nc) => areColorsSimilar(nc, fallback, 26)) &&
          !primary5.some((pc) => areColorsSimilar(pc, fallback, 22))
        ) {
          nextRecent.push(fallback);
        }
      }
      return [...primary5, ...nextRecent];
    });
  }, []);
  const [showColorPopover, setShowColorPopover] = useState<boolean>(false);
  const [showFillTransPopover, setShowFillTransPopover] = useState<boolean>(false);
  const [fillTransPopoverPos, setFillTransPopoverPos] = useState<{ top: number; left: number }>({
    top: 88,
    left: 240,
  });
  const [fillColor, setFillColor] = useState<string>(() => initialSession?.fillColor || '#fef08a');
  const [fillStyle, setFillStyle] = useState<FillStyleType>(() => initialSession?.fillStyle || 'none');
  const [fillTransparency, setFillTransparency] = useState<number>(() =>
    typeof initialSession?.fillTransparency === 'number'
      ? Math.max(0, Math.min(95, Math.round(initialSession.fillTransparency / 5) * 5))
      : 90
  );
  const [fillGradient, setFillGradient] = useState<number>(() =>
    typeof initialSession?.fillGradient === 'number'
      ? Math.max(0, Math.min(100, Math.round(initialSession.fillGradient / 5) * 5))
      : 50
  );
  const [strokeWidth, setStrokeWidth] = useState<number>(() =>
    typeof initialSession?.strokeWidth === 'number' ? initialSession.strokeWidth : 2.0
  );
  const [widthSlots, setWidthSlots] = useState<number[]>(() =>
    Array.isArray(initialSession?.widthSlots) && initialSession.widthSlots.length === 3
      ? initialSession.widthSlots
      : [2.0, 3.5, 6.5]
  );
  const [activeWidthSlotIdx, setActiveWidthSlotIdx] = useState<number>(() =>
    typeof initialSession?.activeWidthSlotIdx === 'number' ? initialSession.activeWidthSlotIdx : 0
  );
  const [showWidthPopover, setShowWidthPopover] = useState<boolean>(false);
  const [openLassoOcrMenu, setOpenLassoOcrMenu] = useState<'math' | 'chem' | null>(null);
  const [showPixelSizeDropdown, setShowPixelSizeDropdown] = useState<boolean>(false);
  useEffect(() => {
    if (activeTool !== 'eraser') {
      setShowPixelSizeDropdown(false);
    }
  }, [activeTool]);
  const [lineStyle, setLineStyle] = useState<LineStyleType>(() => initialSession?.lineStyle || 'solid');
  const [arrowEnd, setArrowEnd] = useState<boolean>(() => Boolean(initialSession?.arrowEnd));
  const [scribbleToEraseEnabled, setScribbleToEraseEnabled] = useState<boolean>(() =>
    typeof initialSession?.scribbleToEraseEnabled === 'boolean' ? initialSession.scribbleToEraseEnabled : true
  );
  const [doubleTapEmptyEraserEnabled, setDoubleTapEmptyEraserEnabled] = useState<boolean>(() =>
    typeof initialSession?.doubleTapEmptyEraserEnabled === 'boolean' ? initialSession.doubleTapEmptyEraserEnabled : true
  );
  const [holdToSnapEnabled, setHoldToSnapEnabled] = useState<boolean>(() =>
    typeof initialSession?.holdToSnapEnabled === 'boolean' ? initialSession.holdToSnapEnabled : true
  );
  const [pencilOnlyMode, setPencilOnlyMode] = useState<boolean>(() =>
    typeof initialSession?.pencilOnlyMode === 'boolean' ? initialSession.pencilOnlyMode : true
  );
  const [showToolSubBar, setShowToolSubBar] = useState<boolean>(() =>
    typeof initialSession?.showToolSubBar === 'boolean' ? initialSession.showToolSubBar : true
  );

  // Layers, Shape Library, Simulation & Selection
  const [activeLayerId, setActiveLayerId] = useState<string>(() => initialSession?.activeLayerId || 'layer-1');
  const [showLayersPanel, setShowLayersPanel] = useState<boolean>(() => Boolean(initialSession?.showLayersPanel));
  const [showSimulationPanel, setShowSimulationPanel] = useState<boolean>(false);
  const [simActiveCategory, setSimActiveCategory] = useState<
    'circuits' | 'springs' | 'forces' | 'atoms' | 'heat' | 'gravity' | null
  >(() => {
    try {
      const saved = localStorage.getItem('bestnotes_last_sim_category') as any;
      if (saved && ['circuits', 'springs', 'forces', 'atoms', 'heat', 'gravity'].includes(saved)) {
        return saved;
      }
    } catch {
      // ignore
    }
    return initialSession?.simActiveCategory ?? 'heat';
  });

  // ── Unified Gravity Lab ('gravity') state & refs (0 RAF when paused/closed) ──
  const [gravityConfig, setGravityConfig] = useState<GravityLabConfig>(DEFAULT_GRAVITY_CONFIG);
  const gravityConfigRef = useRef<GravityLabConfig>(DEFAULT_GRAVITY_CONFIG);
  gravityConfigRef.current = gravityConfig;
  const [isGravityRunning, setIsGravityRunning] = useState<boolean>(false);
  const isGravityRunningRef = useRef<boolean>(false);
  isGravityRunningRef.current = isGravityRunning;
  const [gravityPinnedOverrides, setGravityPinnedOverrides] = useState<Record<string, boolean>>({});
  const gravityBodiesRef = useRef<GravityBodyState[]>([]);
  const gravitySegmentsRef = useRef<GravitySegment[]>([]);
  const gravityBoundStrokeIdsRef = useRef<string[]>([]);
  const [gravityBoundCount, setGravityBoundCount] = useState<number>(0);
  const gravityOffsetsRef = useRef<
    Map<string, { dx: number; dy: number; dAngle?: number; pivotX?: number; pivotY?: number }>
  >(new Map());
  const gravityV0FlashIntensityRef = useRef<number>(0);
  const gravityV0FlashArrowIdsRef = useRef<Set<string>>(new Set());
  const gravityV0FlashRafRef = useRef<number>(0);
  const gravityHiddenStrokeIdsRef = useRef<Set<string>>(new Set());
  const [gravityBodiesUi, setGravityBodiesUi] = useState<GravityBodyState[]>([]);
  const [gravitySegmentCount, setGravitySegmentCount] = useState<number>(0);
  const [gravityEnergyStats, setGravityEnergyStats] = useState<GravityEnergyStats>({
    kineticJ: 0,
    potentialJ: 0,
    totalJ: 0,
    speedMs: 0,
    heightM: 0,
    refFloorY: 800,
  });
  const [isSimulating, setIsSimulating] = useState<boolean>(() => Boolean(initialSession?.isSimulating));
  const [isSpringSimulating, setIsSpringSimulating] = useState<boolean>(() =>
    Boolean(initialSession?.isSpringSimulating)
  );
  const [isSpringPaused, setIsSpringPaused] = useState<boolean>(() => Boolean(initialSession?.isSpringPaused));
  const [springGraphClearTick, setSpringGraphClearTick] = useState<number>(0);
  const springSimElapsedRef = useRef<number>(
    typeof initialSession?.springSimElapsed === 'number' ? initialSession.springSimElapsed : 0
  );
  const springSimLastFrameTimeRef = useRef<number | null>(null);
  const [springSettleAnim, setSpringSettleAnim] = useState<{
    simId: string;
    startTime: number;
    fromLengthPx?: number;
    springStrokeId?: string;
    fixedEnd?: 'start' | 'end';
  } | null>(null);
  const springSettleAnimRef = useRef<{
    simId: string;
    startTime: number;
    fromLengthPx?: number;
    springStrokeId?: string;
    fixedEnd?: 'start' | 'end';
  } | null>(null);
  const unhookingDragStrokeIdsRef = useRef<Set<string>>(new Set());
  const [springPhaseShiftAnim, setSpringPhaseShiftAnim] = useState<{
    simId: string;
    fromDispPx: number;
    toDispPx: number;
    nudgeDir?: 1 | -1;
    startTime: number;
  } | null>(null);
  const lastSpringRenderedDispRef = useRef<number>(0);
  const [editingSpringSimId, setEditingSpringSimId] = useState<string | null>(null);
  const [editingSpringSimName, setEditingSpringSimName] = useState<string>('');
  const [selectedHookeSpringId, setSelectedHookeSpringId] = useState<string | null>(null);
  const [hookeLineAnim, setHookeLineAnim] = useState<{
    simId: string;
    startTime: number;
  } | null>(null);

  // Digital Stopwatch State (⏱️) for Pendulum (Εκκρεμές)
  const hasUserCustomizedPendulumStopwatchRef = useRef<boolean>(
    typeof window !== 'undefined' &&
      (localStorage.getItem('bestnotes_stopwatch_pendulum_customized_v1') === 'true' ||
       localStorage.getItem('bestnotes_stopwatch_customized_v1') === 'true')
  );
  const [showPendulumStopwatch, setShowPendulumStopwatch] = useState<boolean>(false);
  const [pendulumStopwatchWidth, setPendulumStopwatchWidth] = useState<number>(() => {
    try {
      const savedW = localStorage.getItem('bestnotes_stopwatch_pendulum_width_v1') || localStorage.getItem('bestnotes_stopwatch_width_v1');
      if (savedW) {
        const parsed = Number(savedW);
        if (!isNaN(parsed) && parsed >= 160 && parsed <= 500) return parsed;
      }
    } catch {}
    return 304;
  });
  const [pendulumStopwatchPos, setPendulumStopwatchPos] = useState<{ x: number; y: number }>(() => {
    try {
      const savedPos = localStorage.getItem('bestnotes_stopwatch_pendulum_pos_v1') || localStorage.getItem('bestnotes_stopwatch_pos_v1');
      if (savedPos) {
        const parsed = JSON.parse(savedPos);
        if (typeof parsed?.x === 'number' && typeof parsed?.y === 'number') {
          return {
            x: Math.max(10, Math.min(typeof window !== 'undefined' ? window.innerWidth - 60 : 800, parsed.x)),
            y: Math.max(10, Math.min(typeof window !== 'undefined' ? window.innerHeight - 60 : 600, parsed.y)),
          };
        }
      }
    } catch {}
    return {
      x: 16,
      y: 540,
    };
  });
  const [pendulumStopwatchRunning, setPendulumStopwatchRunning] = useState<boolean>(false);
  const [pendulumStopwatchElapsedMs, setPendulumStopwatchElapsedMs] = useState<number>(0);
  const pendulumStopwatchAccumMsRef = useRef<number>(0);

  useEffect(() => {
    if (!pendulumStopwatchRunning || viewMode !== 'editor') return;
    let animId: number;
    let lastTime = performance.now();
    const loop = (now: number) => {
      const delta = Math.min(100, Math.max(0, now - lastTime));
      lastTime = now;
      pendulumStopwatchAccumMsRef.current += delta;
      animId = requestAnimationFrame(loop);
    };
    animId = requestAnimationFrame(loop);
    return () => {
      setPendulumStopwatchElapsedMs(pendulumStopwatchAccumMsRef.current);
      cancelAnimationFrame(animId);
    };
  }, [pendulumStopwatchRunning, viewMode]);

  // Digital Stopwatch State (⏱️) for Heat & Thermodynamics (Θερμότητα)
  const hasUserCustomizedHeatStopwatchRef = useRef<boolean>(
    typeof window !== 'undefined' &&
      localStorage.getItem('bestnotes_stopwatch_heat_customized_v1') === 'true'
  );
  const [showHeatStopwatch, setShowHeatStopwatch] = useState<boolean>(false);
  const [heatStopwatchWidth, setHeatStopwatchWidth] = useState<number>(() => {
    try {
      const savedW = localStorage.getItem('bestnotes_stopwatch_heat_width_v1');
      if (savedW) {
        const parsed = Number(savedW);
        if (!isNaN(parsed) && parsed >= 160 && parsed <= 500) return parsed;
      }
    } catch {}
    return 304;
  });
  const [heatStopwatchPos, setHeatStopwatchPos] = useState<{ x: number; y: number }>(() => {
    try {
      const savedPos = localStorage.getItem('bestnotes_stopwatch_heat_pos_v1');
      if (savedPos) {
        const parsed = JSON.parse(savedPos);
        if (typeof parsed?.x === 'number' && typeof parsed?.y === 'number') {
          return {
            x: Math.max(10, Math.min(typeof window !== 'undefined' ? window.innerWidth - 60 : 800, parsed.x)),
            y: Math.max(10, Math.min(typeof window !== 'undefined' ? window.innerHeight - 60 : 600, parsed.y)),
          };
        }
      }
    } catch {}
    return {
      x: 16,
      y: 540,
    };
  });
  const [heatStopwatchRunning, setHeatStopwatchRunning] = useState<boolean>(false);
  const [heatStopwatchElapsedMs, setHeatStopwatchElapsedMs] = useState<number>(0);
  const heatStopwatchLiveMsRef = useRef<number>(0);
  const [heatSimSpeed, setHeatSimSpeed] = useState<1 | 2 | 5>(1);

  const formatStopwatch = (ms: number): string => {
    const totalSec = Math.floor(ms / 1000);
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    const tenths = Math.floor((ms % 1000) / 100);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
  };

  const mathGraphHandImgObjRef = useRef<HTMLImageElement | null>(null);
  useEffect(() => {
    const preloadImg = new Image();
    preloadImg.decoding = 'async';
    preloadImg.src = '/drawing-hand.png';
    mathGraphHandImgObjRef.current = preloadImg;
  }, []);
  const draggingSpringAmpHandleRef = useRef<{
    simId: string;
    eqCenterX: number;
    eqCenterY: number;
    oscUx: number;
    oscUy: number;
  } | null>(null);
  const draggingSpringMassRef = useRef<{
    simId: string;
    eqCenterX: number;
    eqCenterY: number;
    oscUx: number;
    oscUy: number;
    currentDisplacementPx: number;
  } | null>(null);
  const [selectedSpringGraphKey, setSelectedSpringGraphKey] = useState<
    'xt' | 'vt' | 'at' | 'hooke' | null
  >(null);
  const draggingSpringGraphRef = useRef<{
    simId: string;
    graphKey: 'xt' | 'vt' | 'at' | 'hooke';
    startX: number;
    startY: number;
    origBoxX: number;
    origBoxY: number;
  } | null>(null);
  const draggingSpringGraphResizeRef = useRef<{
    simId: string;
    graphKey: 'xt' | 'vt' | 'at' | 'hooke';
    mode: 'width' | 'height' | 'scale';
    axisLeftX: number;
    axisMidY: number;
    gx: number;
    stackedKeys: ('xt' | 'vt' | 'at' | 'hooke')[];
    syncSpringAmp: boolean;
  } | null>(null);
  const springOverlayHitRef = useRef<{
    simId: string;
    eqCenterX: number;
    eqCenterY: number;
    oscUx: number;
    oscUy: number;
    massBox: { minX: number; minY: number; maxX: number; maxY: number };
    posPointerPt?: { x: number; y: number };
    posScaleBox?: { minX: number; minY: number; maxX: number; maxY: number };
    pauseBtnBox?: { x1: number; y1: number; x2: number; y2: number };
    clearBtnBox?: { x1: number; y1: number; x2: number; y2: number };
    stopBtnBox?: { x1: number; y1: number; x2: number; y2: number };
    ampHandles: { x: number; y: number }[];
    graphResizeHandles: {
      key: 'xt' | 'vt' | 'at' | 'hooke';
      mode: 'width' | 'height' | 'scale';
      x: number;
      y: number;
      axisLeftX: number;
      axisMidY: number;
      gx: number;
      customMoved: boolean;
    }[];
    graphBoxes: {
      key: 'xt' | 'vt' | 'at' | 'hooke';
      x: number;
      y: number;
      width: number;
      height: number;
      closePt: { x: number; y: number; r: number };
    }[];
    hookeTableDotBtns?: {
      weightsCount: number;
      x: number;
      y: number;
      r: number;
    }[];
    hookeDiagramLineCheckbox?: {
      x: number;
      y: number;
      width: number;
      height: number;
    } | null;
  } | null>(null);
  // Forces Simulation State & Refs ('analysis' | 'synthesis' | 'incline' | 'pendulum')
  const [forceSimSubTab, setForceSimSubTab] = useState<ForceSimMode>('analysis');
  const [forceSimAnim, setForceSimAnim] = useState<{
    simId: string;
    targetStep: number;
    startTime: number;
    durationMs: number;
    autoChainToStep?: number;
  } | null>(null);
  const forceSimAnimRef = useRef<{
    simId: string;
    targetStep: number;
    startTime: number;
    durationMs: number;
    autoChainToStep?: number;
  } | null>(null);
  const pendulumPhysRef = useRef<
    Record<
      string,
      {
        ang: number;
        av: number;
        lastTime: number;
        trajectory: { x: number; y: number }[];
        visitedSteps?: Set<number>;
        maxAngleRad?: number;
      }
    >
  >({});
  const draggingForceHandleRef = useRef<{
    simId: string;
    kind:
      | 'analysis-tip'
      | 'origin'
      | 'f1-tip'
      | 'f2-tip'
      | 'incline-peak'
      | 'pendulum-bob'
      | 'calc-box'
      | 'free-vec-tip'
      | 'free-vec-origin';
    strokeId?: string;
    startX: number;
    startY: number;
    origOriginX: number;
    origOriginY: number;
    origCalcX?: number;
    origCalcY?: number;
    magnetTargetStrokeId?: string;
    magnetCandidateId?: string;
    magnetStartTime?: number;
    hasMoved?: boolean;
  } | null>(null);
  const forceOverlayHitRef = useRef<{
    simId: string;
    mode: ForceSimMode;
    handles: {
      kind:
        | 'analysis-tip'
        | 'origin'
        | 'f1-tip'
        | 'f2-tip'
        | 'incline-peak'
        | 'pendulum-bob'
        | 'calc-box'
        | 'free-vec-tip'
        | 'free-vec-origin';
      strokeId?: string;
      x: number;
      y: number;
      r: number;
      w?: number;
      h?: number;
    }[];
    buttons: {
      action: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
    }[];
  } | null>(null);

  // Atom Structure & Chemistry Simulation State & Refs ('atoms')
  const [showPeriodicTableModal, setShowPeriodicTableModal] = useState<boolean>(false);
  const [atomReactionAnim, setAtomReactionAnim] = useState<{
    simId: string;
    startTime: number;
    durationMs: number;
  } | null>(null);
  const atomReactionAnimRef = useRef<{
    simId: string;
    startTime: number;
    durationMs: number;
  } | null>(null);
  const [activeChemCorrection, setActiveChemCorrection] = useState<{
    targetId: string;
    reason: string;
  } | null>(null);
  const activeChemCorrectionRef = useRef<{
    targetId: string;
    reason: string;
  } | null>(null);
  const lastChemCorrectionClickTimeRef = useRef<number>(0);
  useEffect(() => {
    const handleGlobalDismissChemCorrection = (ev: PointerEvent) => {
      if (!activeChemCorrectionRef.current) return;
      if (performance.now() - lastChemCorrectionClickTimeRef.current < 90) return;
      const targetEl = ev.target as HTMLElement | null;
      if (targetEl?.closest?.('[data-chem-correction-btn="true"]')) return;
      activeChemCorrectionRef.current = null;
      setActiveChemCorrection(null);
    };
    window.addEventListener('pointerdown', handleGlobalDismissChemCorrection);
    return () => window.removeEventListener('pointerdown', handleGlobalDismissChemCorrection);
  }, []);
  const [selectedReactionSimId, setSelectedReactionSimId] = useState<string | null>(null);
  const selectedReactionSimIdRef = useRef<string | null>(null);
  const recent3DMoleculesRef = useRef<{
    notebookId: string;
    items: { id: string; formula: string }[];
  }>({ notebookId: '', items: [] });
  const mol3DAutoYawRef = useRef<Record<string, { offset: number; lastNow: number }>>({});
  const draggingAtomHandleRef = useRef<{
    simId: string;
    kind:
      | 'atom-nucleus'
      | 'valence-electron'
      | 'atom-resize'
      | 'mol-3d-box'
      | 'mol-3d-rotate'
      | 'reaction-card-move'
      | 'reaction-card-resize';
    atomId: string;
    electronIdx?: number;
    startX: number;
    startY: number;
    origAtomX: number;
    origAtomY: number;
    curX: number;
    curY: number;
    origCentralR?: number;
    origScale?: number;
    origMol3DBoxX?: number;
    origMol3DBoxY?: number;
    origAtomsSnapshot?: { id: string; x: number; y: number; r: number }[];
    pendingButtonAction?: string;
  } | null>(null);
  const atomOverlayHitRef = useRef<{
    simId: string;
    nuclei: {
      simId: string;
      atomId: string;
      x: number;
      y: number;
      r: number;
      outerR: number;
    }[];
    electrons: {
      simId: string;
      atomId: string;
      electronIdx: number;
      x: number;
      y: number;
      r: number;
    }[];
    resizeHandles: {
      simId: string;
      atomId: string;
      cx: number;
      cy: number;
      hx: number;
      hy: number;
      r: number;
    }[];
    mol3DBoxes?: {
      simId: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      origX: number;
      origY: number;
      cx3d: number;
      cy3d: number;
      molR: number;
      origYaw: number;
      origPitch: number;
    }[];
    reactionCards?: {
      simId: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      cx: number;
      topY: number;
      scale: number;
    }[];
    buttons: {
      simId: string;
      action: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
    }[];
  } | null>(null);
  const pendingPhysicsMagnetRef = useRef<{
    kind:
      | 'spring-to-support'
      | 'mass-to-spring'
      | 'weight-to-weight'
      | 'pointer-to-spring'
      | 'vector-to-vector'
      | 'rod-to-support'
      | 'bob-to-rod'
      | 'block-to-incline';
    springStrokeId: string;
    supportStrokeId?: string;
    fixedEnd?: 'start' | 'end';
    massStrokeId?: string;
    parentWeightId?: string;
    childWeightId?: string;
    pointerStrokeId?: string;
    targetX: number;
    targetY: number;
    startTime: number;
  } | null>(null);
  const [simCircuitSwitchClosed, setSimCircuitSwitchClosed] = useState<boolean>(() =>
    Boolean(initialSession?.simCircuitSwitchClosed)
  );
  const autoSwitchHitRef = useRef<{
    simId?: string;
    x: number;
    yCenter: number;
    yTop: number;
    yBottom: number;
    closed: boolean;
  } | null>(null);
  const autoSwitchHitsRef = useRef<
    Array<{
      simId: string;
      x: number;
      yCenter: number;
      yTop: number;
      yBottom: number;
      closed: boolean;
    }>
  >([]);
  const [simShowElectrons, setSimShowElectrons] = useState<boolean>(() =>
    typeof initialSession?.simShowElectrons === 'boolean' ? initialSession.simShowElectrons : true
  );
  const [simParticleStyle, setSimParticleStyle] = useState<'green-energy' | 'blue-electrons'>(
    () => initialSession?.simParticleStyle || 'green-energy'
  );
  const [simFlowDirection, setSimFlowDirection] = useState<'electrons' | 'conventional'>(
    () => initialSession?.simFlowDirection || 'electrons'
  );
  const [simShowDarkWireTrack, setSimShowDarkWireTrack] = useState<boolean>(() =>
    Boolean(initialSession?.simShowDarkWireTrack)
  );
  const [simSpeedMultiplier, setSimSpeedMultiplier] = useState<number>(() =>
    typeof initialSession?.simSpeedMultiplier === 'number' ? initialSession.simSpeedMultiplier : 1.0
  );
  const [circuitAlignFlashStart, setCircuitAlignFlashStart] = useState<number | null>(null);
  const [circuitProposal, setCircuitProposal] = useState<{
    pageId: string;
    simId: string;
    simName: string;
    wireColor: string;
    wireWidth: number;
    wireLineStyle?: LineStyleType;
    wirePenSubType?: PenSubType;
    wireOpacity: number;
    xLeft: number;
    xRight: number;
    yTop: number;
    yBot: number;
    topRightYOffset?: number;
    botRightYOffset?: number;
    initialYTop: number;
    initialYBot: number;
    minCompLeftX: number;
    maxCompRightX: number;
    componentStrokeIds: string[];
    topCompStrokeIds: string[];
    botCompStrokeIds: string[];
    rightCompStrokeIds?: string[];
    leftCompStrokeIds?: string[];
    spans: {
      id: string;
      kind: 'h-top' | 'h-bot' | 'v-left' | 'v-right';
      fixedX1?: number;
      fixedX2?: number;
      fixedY1?: number;
      fixedY2?: number;
      yOffset?: number;
      yOffset2?: number;
      existingStrokeId?: string;
    }[];
    layerId: string;
    rawStrokesBackup?: StrokeObject[];
    preProposalPageSnapshot?: NotePage;
    preProposalSelectedStrokeIds?: string[];
    preProposalIsSimulating?: boolean;
    preProposalSimCircuitSwitchClosed?: boolean;
  } | null>(null);
  const draggingProposalCornerRef = useRef<'tl' | 'tr' | 'br' | 'bl' | null>(null);
  const proposalOverlayHitRef = useRef<{
    acceptBox: { x1: number; y1: number; x2: number; y2: number };
    cancelBox: { x1: number; y1: number; x2: number; y2: number };
    corners: {
      tl: { x: number; y: number };
      tr: { x: number; y: number };
      br: { x: number; y: number };
      bl: { x: number; y: number };
    };
  } | null>(null);
  const simCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [simPanelPos, setSimPanelPos] = useState<{ x: number; y: number }>(() => {
    try {
      const savedPos = localStorage.getItem('bestnotes_sim_panel_pos');
      if (savedPos) {
        const parsed = JSON.parse(savedPos);
        if (typeof parsed?.x === 'number' && typeof parsed?.y === 'number') {
          return { x: parsed.x, y: parsed.y };
        }
      }
    } catch {
      // ignore
    }
    return initialSession?.simPanelPos &&
      typeof initialSession.simPanelPos.x === 'number' &&
      typeof initialSession.simPanelPos.y === 'number'
      ? initialSession.simPanelPos
      : { x: 16, y: 108 };
  });
  const simPanelDragRef = useRef<{
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    lastPos?: { x: number; y: number };
  } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem('bestnotes_sim_panel_pos', JSON.stringify(simPanelPos));
    } catch {
      // ignore
    }
  }, [simPanelPos]);

  useEffect(() => {
    if (simActiveCategory) {
      try {
        localStorage.setItem('bestnotes_last_sim_category', simActiveCategory);
      } catch {
        // ignore
      }
    }
  }, [simActiveCategory]);

  // Auto-sync the Simulation Panel's active tab (and Forces sub-tab) to match whatever simulation exists on the current page
  const syncSimCategoryToPage = useCallback(
    (...args: Parameters<ReturnType<typeof createSyncSimCategoryToPage>>) =>
      createSyncSimCategoryToPage({ getActiveForceSim, getValidAtomSims, getValidSpringSims, setForceSimSubTab, setSimActiveCategory })(...args),
    []
  );
  const [isTvReceiverMode, setIsTvReceiverMode] = useState<boolean>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return Boolean(params.get('tv'));
    } catch {
      return false;
    }
  });
  const isTvReceiverModeRef = useRef<boolean>(isTvReceiverMode);
  isTvReceiverModeRef.current = isTvReceiverMode;

  const [isCleanProjectorMode, setIsCleanProjectorMode] = useState<boolean>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('projector') === '1' || params.get('hdmi') === '1' || params.get('tv')) return true;
      if ((navigator as any).presentation?.receiver) return true;
    } catch {
      // ignore
    }
    return false;
  });
  const [isBrowserFullscreen, setIsBrowserFullscreen] = useState<boolean>(false);
  const liveTvSenderRef = useRef<LiveTvSenderEngine | null>(null);
  const liveTvReceiverRef = useRef<LiveTvReceiverEngine | null>(null);
  const [isLiveTvBroadcasting, setIsLiveTvBroadcasting] = useState<boolean>(false);
  const [showLiveTvMenu, setShowLiveTvMenu] = useState<boolean>(false);
  const [liveTvStatus, setLiveTvStatus] = useState<{
    connected: boolean;
    mode: 'webrtc' | 'cloud' | 'waiting';
    latencyMs: number | null;
  }>({ connected: false, mode: 'waiting', latencyMs: null });
  const [liveTvRxMode, setLiveTvRxMode] = useState<'webrtc' | 'cloud' | 'connecting'>('connecting');
  const tvHasReceivedViewportRef = useRef<boolean>(false);
  const tvLastVpPacketRef = useRef<{
    z: number;
    baseZ: number;
    px: number;
    py: number;
    pW: number;
  } | null>(null);
  const tvTargetTransformRef = useRef<{ z: number; px: number; py: number } | null>(null);
  const tvTransformRafRef = useRef<number | null>(null);
  const lastWetInkBroadcastMsRef = useRef<number>(0);
  const [isLivePdfMode, setIsLivePdfMode] = useState<boolean>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('livepdf') === '1';
    } catch {
      return false;
    }
  });
  const livePdfSimButtonsRef = useRef<
    {
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      kind: 'circuit-play' | 'circuit-switch' | 'spring-play' | 'force-play' | 'atom-play';
      simId?: string;
    }[]
  >([]);
  const [isExternalProjectorOpen, setIsExternalProjectorOpen] = useState<boolean>(false);
  const projectorWinRef = useRef<Window | null>(null);
  const [showShapeLibraryPanel, setShowShapeLibraryPanel] = useState<boolean>(() =>
    Boolean(initialSession?.showShapeLibraryPanel)
  );
  const [libraryTab, setLibraryTab] = useState<'all' | 'educational' | 'sketches' | 'stickers' | 'custom'>(
    () => {
      const saved = initialSession?.libraryTab;
      if (!saved || saved === 'vectors') return saved === 'vectors' ? 'educational' : 'all';
      return saved;
    }
  );
  const [librarySubjectFilter, setLibrarySubjectFilter] = useState<'Όλα' | MindMapSubject>(
    () => initialSession?.librarySubjectFilter || 'Όλα'
  );
  const [libraryGradeFilter, setLibraryGradeFilter] = useState<'Όλες' | MindMapGrade>(
    () => initialSession?.libraryGradeFilter || 'Όλες'
  );
  const [stickerCategoryFilter, setStickerCategoryFilter] = useState<StickerCategory>(
    () => initialSession?.stickerCategoryFilter || 'Όλα'
  );
  const [stickerColorStyleFilter, setStickerColorStyleFilter] = useState<StickerColorStyle>(
    () => initialSession?.stickerColorStyleFilter || 'all'
  );
  const [shapeLibrary, setShapeLibrary] = useState<SavedLibraryItem[]>(() => {
    if (!initialAuthUid) return [];
    try {
      const saved = localStorage.getItem(`${SHAPE_LIBRARY_STORAGE_KEY}_${initialAuthUid}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [editingLibItemId, setEditingLibItemId] = useState<string | null>(null);
  const [editingLibTitle, setEditingLibTitle] = useState<string>('');
  const [editingLibTagsInput, setEditingLibTagsInput] = useState<string>('');

  const getStickyNavBottom = useCallback((): number => {
    if (typeof document === 'undefined') return 120;
    let maxBottom = 0;
    const stickyNavs = document.querySelectorAll('[data-sticky-app-nav="true"]');
    stickyNavs.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.bottom > maxBottom && rect.bottom < window.innerHeight * 0.5) {
        maxBottom = rect.bottom;
      }
    });
    return Math.max(Math.round(maxBottom) + 8, 120);
  }, []);
  const [aiAnimateModal, setAiAnimateModal] = useState<{
    targetImageId: string | null;
    snapshotDataUrl: string;
    box: { x: number; y: number; width: number; height: number };
    spec: SmartSketchAnimationSpec | null;
    sketchHint?: string;
    isAnalyzing: boolean;
  } | null>(null);
  const [customGeminiKey, setCustomGeminiKey] = useState<string>(
    () => localStorage.getItem('bestnotes_custom_gemini_key') || ''
  );

  // Automatically fetch the Gemini API Key from Firebase Firestore (`app_config/gemini`) with 12h localStorage TTL
  useEffect(() => {
    const GEMINI_KEY_TS_STORAGE = 'bestnotes_custom_gemini_key_fetched_at';
    const GEMINI_KEY_TTL_MS = 12 * 60 * 60 * 1000;
    try {
      const cachedKey = (localStorage.getItem('bestnotes_custom_gemini_key') || '').trim();
      const fetchedAt = Number(localStorage.getItem(GEMINI_KEY_TS_STORAGE) || '0');
      if (cachedKey && Number.isFinite(fetchedAt) && fetchedAt > 0 && Date.now() - fetchedAt < GEMINI_KEY_TTL_MS) {
        return;
      }
    } catch {
      // ignore localStorage read error
    }
    let cancelled = false;
    void getDoc(doc(db, 'app_config', 'gemini'))
      .then((snap) => {
        if (cancelled) return;
        if (snap.exists()) {
          const remoteKey = String(snap.data()?.geminiApiKey || '').trim();
          if (remoteKey) {
            setCustomGeminiKey(remoteKey);
            try {
              localStorage.setItem('bestnotes_custom_gemini_key', remoteKey);
              localStorage.setItem(GEMINI_KEY_TS_STORAGE, String(Date.now()));
            } catch {
              // ignore
            }
          }
        }
      })
      .catch(() => {
        // ignore read error if offline
      });
    return () => {
      cancelled = true;
    };
  }, []);
  const [selectedStrokeIds, setSelectedStrokeIds] = useState<string[]>([]);
  const [selectedImageId, setSelectedImageId] = useState<string | null>(null);
  const [selectedImageIds, setSelectedImageIds] = useState<string[]>([]);
  const [selectedLassoTextIds, setSelectedLassoTextIds] = useState<string[]>([]);
  const [showAlignSubBar, setShowAlignSubBar] = useState<boolean>(false);
  const hasLassoTexts = selectedLassoTextIds.length > 0;
  const isMoveOnlyLassoSelection = false;
  useEffect(() => {
    if (activeTool !== 'lasso') {
      setSelectedLassoTextIds((prev) => (prev.length > 0 ? [] : prev));
    }
    if (activeTool !== 'lasso' && activeTool !== 'text') {
      setSelectedTextId((prev) => (prev !== null ? null : prev));
      setEditingTextId((prev) => (prev !== null ? null : prev));
    }
  }, [activeTool]);
  useEffect(() => {
    if (selectedImageId === null) {
      setSelectedImageIds((prev) => (prev.length > 0 ? [] : prev));
    } else {
      setSelectedImageIds((prev) => (prev.includes(selectedImageId) ? prev : [selectedImageId]));
    }
  }, [selectedImageId]);
  const [activeNodeStrokeId, setActiveNodeStrokeId] = useState<string | null>(null);
  const [activeAngleEditor, setActiveAngleEditor] = useState<ActiveAngleEditor | null>(null);
  const activeAngleEditorRef = useRef<ActiveAngleEditor | null>(null);
  activeAngleEditorRef.current = activeAngleEditor;
  const draggingAngleArmRef = useRef<{
    arm: 'A' | 'B';
    pageId: string;
    recordedUndo: boolean;
  } | null>(null);
  const lastAngleTapRef = useRef<{ time: number; x: number; y: number; pageId: string } | null>(
    null
  );
  const shiftKeyPressedRef = useRef<boolean>(false);
  const lastColorKeyTapRef = useRef<{
    keyId: 'B' | 'R' | 'G' | 'C';
    time: number;
    prevTool: ToolType;
    prevShapePreset: ShapePresetType;
    prevStrokeIds: string[];
    prevTextId: string | null;
    prevLassoTextIds: string[];
    prevActiveNodeId: string | null;
  } | null>(null);
  const pendingRulerTimerRef = useRef<number | null>(null);
  const pendingCropTimerRef = useRef<number | null>(null);
  const lastArrowNudgeAtRef = useRef<number>(0);
  const lassoAdditiveRef = useRef<boolean>(false);
  const lastCreatedShapeIdsRef = useRef<string[]>([]);
  const [draggingNodeIdx, setDraggingNodeIdx] = useState<{
    index: number;
    isControl: boolean;
    handleSide?: 'in' | 'out';
  } | null>(null);
  const [nodeMagnetState, setNodeMagnetState] = useState<{
    strokeId: string;
    draggedKeyPosIdx: number;
    targetX: number;
    targetY: number;
    progress: number;
  } | null>(null);
  const nodeMagnetTimerRef = useRef<{
    strokeId: string;
    draggedKeyPosIdx: number;
    draggedEndSide: 'start' | 'end';
    targetStrokeId: string;
    targetEndSide: 'start' | 'end';
    targetX: number;
    targetY: number;
    startTime: number;
    rafId: number | null;
  } | null>(null);
  const cancelNodeMagnetTimer = useCallback(() => {
    if (nodeMagnetTimerRef.current?.rafId) {
      window.cancelAnimationFrame(nodeMagnetTimerRef.current.rafId);
    }
    nodeMagnetTimerRef.current = null;
    setNodeMagnetState(null);
  }, []);
  const [isLibraryDropZoneActive, setIsLibraryDropZoneActive] = useState(false);
  const addNodeLongPressRef = useRef<{
    timerId: number;
    startX: number;
    startY: number;
  } | null>(null);
  const cancelAddNodeLongPress = useCallback(() => {
    if (addNodeLongPressRef.current) {
      window.clearTimeout(addNodeLongPressRef.current.timerId);
      addNodeLongPressRef.current = null;
    }
  }, []);
  const hoverAddNodePreviewRef = useRef<{
    strokeId: string;
    x: number;
    y: number;
    segIdx?: number;
    segT?: number;
    isMidpointSnap?: boolean;
    freehandIdx?: number;
    c1x?: number;
    c1y?: number;
    c2x?: number;
    c2y?: number;
    convertCurveSampleIdx?: number;
    sampledCurvePoints?: BezierPoint[];
    sampledBaseKeyIndices?: number[];
  } | null>(null);
  const midpointAddNodePulseRafRef = useRef<number | null>(null);
  const stopMidpointAddNodePulse = useCallback(() => {
    if (midpointAddNodePulseRafRef.current !== null) {
      window.cancelAnimationFrame(midpointAddNodePulseRafRef.current);
      midpointAddNodePulseRafRef.current = null;
    }
  }, []);
  const endpointSnapHoverRef = useRef<{
    key: string;
    x: number;
    y: number;
    rafId: number | null;
  } | null>(null);
  const endpointTapDownRef = useRef<{
    startTime: number;
    startX: number;
    startY: number;
    maxDist: number;
    hit: { strokeId: string; endIdx: 0 | 1; x: number; y: number } | null;
  } | null>(null);
  const lastEndpointTapRef = useRef<{
    time: number;
    strokeId: string;
    endIdx: 0 | 1;
    dotStrokeId: string;
  } | null>(null);
  const lastPenLiftTimeRef = useRef<number>(0);
  const cancelEndpointSnapPulse = useCallback(() => {
    const cur = endpointSnapHoverRef.current;
    if (cur && cur.rafId !== null) {
      window.cancelAnimationFrame(cur.rafId);
      const c = activeCanvasRef.current;
      const ctx = activeCtxRef.current;
      if (c && ctx && !isDrawingRef.current) {
        ctx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);
        ctx.clearRect(0, 0, c.width / CANVAS_DPR, c.height / CANVAS_DPR);
      }
    }
    endpointSnapHoverRef.current = null;
  }, []);
  const findNearestStrokeEndpoint = useCallback(
    (...args: Parameters<ReturnType<typeof createFindNearestStrokeEndpoint>>) =>
      createFindNearestStrokeEndpoint({  })(...args),
    []
  );
  const triggerEndpointSnapPulse = useCallback(
    (...args: Parameters<ReturnType<typeof createTriggerEndpointSnapPulse>>) =>
      createTriggerEndpointSnapPulse({ activeCanvasRef, activeCtxRef, endpointSnapHoverRef, isDrawingRef, CANVAS_DPR })(...args),
    []
  );
  const activeDeleteNodeRef = useRef<{
    strokeId: string;
    nodeIdx: number;
    x: number;
    y: number;
    btnX: number;
    btnY: number;
    bezierBtnX: number;
    bezierBtnY: number;
  } | null>(null);
  const [focusedNodeUi, setFocusedNodeUi] = useState<{
    strokeId: string;
    nodeIdx: number;
  } | null>(null);
  const setFocusedNodeUiSynced = useCallback(
    (next: { strokeId: string; nodeIdx: number } | null) => {
      setFocusedNodeUi((prev) => {
        if (!prev && !next) return prev;
        if (prev && next && prev.strokeId === next.strokeId && prev.nodeIdx === next.nodeIdx) {
          return prev;
        }
        return next;
      });
    },
    []
  );
  const activeBezierNodeRef = useRef<{
    strokeId: string;
    nodeIdx: number;
  } | null>(null);
  const [symmetricBezierHandles, setSymmetricBezierHandles] = useState<boolean>(false);
  const symmetricBezierHandlesRef = useRef<boolean>(false);
  symmetricBezierHandlesRef.current = symmetricBezierHandles;
  const [textFontSize, setTextFontSize] = useState<number>(() =>
    typeof initialSession?.textFontSize === 'number' ? initialSession.textFontSize : 22
  );
  const [textBold, setTextBold] = useState<boolean>(() => Boolean(initialSession?.textBold));
  const [textShadow, setTextShadow] = useState<boolean>(() => Boolean((initialSession as any)?.textShadow));
  const [textFontFamily, setTextFontFamily] = useState<TextFontStyle>(
    () => initialSession?.textFontFamily || 'calligraphic'
  );
  const [textAlign, setTextAlign] = useState<'left' | 'center' | 'right'>(
    () => initialSession?.textAlign || 'left'
  );
  const [isConvertingHandwriting, setIsConvertingHandwriting] = useState<boolean>(false);
  const [selectedTextId, setSelectedTextId] = useState<string | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [activeTextRange, setActiveTextRange] = useState<{
    textId: string;
    start: number;
    end: number;
  } | null>(null);
  const [editingCaretRange, setEditingCaretRange] = useState<{
    textId: string;
    start: number;
    end: number;
    direction?: 'forward' | 'backward' | 'none';
  } | null>(null);
  const activeTextRangeRef = useRef<{
    textId: string;
    start: number;
    end: number;
  } | null>(null);
  const lastTextCreatedTimeRef = useRef<number>(0);
  const pendingCaretSelectionRef = useRef<{
    textId: string;
    start: number;
    end: number;
  } | null>(null);
  const lastProgrammaticSelectionTimeRef = useRef<number>(0);
  const lastTextTapRef = useRef<{
    textId: string;
    time: number;
    clientX: number;
    clientY: number;
  } | null>(null);
  const textMeasureCtxRef = useRef<CanvasRenderingContext2D | null>(null);
  const draggingTextRef = useRef<{
    id: string;
    pageIdx: number;
    pointerId?: number;
    startClientX: number;
    startClientY: number;
    lastClientX?: number;
    lastClientY?: number;
    origX: number;
    origY: number;
    origW?: number;
    origH?: number;
    origFontSize?: number;
    origLineHeight?: number;
    origVisualLines?: number;
    lockedCornerText?: string;
    origSpans?: TextStyleSpan[];
    pW?: number;
    pH?: number;
    resizeHandle?: 'n' | 's' | 'e' | 'w' | 'nw' | 'ne' | 'sw' | 'se';
    moved: boolean;
    wasAlreadySelected: boolean;
    wasAlreadyEditing?: boolean;
    startedOnTextarea?: boolean;
    startedOnDragBar?: boolean;
  } | null>(null);
  const textSmartAlignBridgeRef = useRef<{
    getReferenceSnapBoxes: (
      excludeStrokeIds: string[],
      excludeImgIds: string[],
      excludeTxtIds?: string[],
      pageOverride?: NotePage
    ) => {
      minX: number;
      maxX: number;
      minY: number;
      maxY: number;
      cx: number;
      cy: number;
      isText?: boolean;
    }[];
    drawSmartAlignmentGuidesForBox: (
      selBox: { minX: number; maxX: number; minY: number; maxY: number; cx: number; cy: number },
      refBoxes: { minX: number; maxX: number; minY: number; maxY: number; cx: number; cy: number }[]
    ) => void;
    clearActiveOverlay: () => void;
  } | null>(null);

  // Image Cropping (Freehand & Magnetic Lasso)
  const [imageCropMode, setImageCropMode] = useState<'none' | 'freehand' | 'magnetic'>('none');
  const [cropPolygonPts, setCropPolygonPts] = useState<{ x: number; y: number }[]>([]);
  const edgeMapRef = useRef<{ id: string; map: Float32Array; w: number; h: number } | null>(null);

  // Per-Page Ruler State (each page remembers its own ruler visibility, position, angle, mm toggle, and custom length)
  const DEFAULT_PAGE_RULER_STATE: PageRulerState = {
    visible: false,
    x: 460,
    y: 540,
    angle: 90,
    showMm: true,
  };
  const [rulersByPageId, setRulersByPageId] = useState<Record<string, PageRulerState>>(() => {
    try {
      const saved = localStorage.getItem('bestnotes_rulers_by_page_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    return {};
  });
  const activeNotebookForRuler =
    notebooks.find((n) => n.id === activeNotebookId) ||
    notebooks.find((n) => openNotebookIds.includes(n.id)) ||
    FALLBACK_EMPTY_NOTEBOOK;
  const activePageObjForRuler =
    activeNotebookForRuler.pages[activePageIndex] || activeNotebookForRuler.pages[0];
  const currentActivePageIdForRuler = activePageObjForRuler?.id || '';
  const rulerState: PageRulerState =
    rulersByPageId[currentActivePageIdForRuler] ||
    activePageObjForRuler?.ruler ||
    DEFAULT_PAGE_RULER_STATE;
  const setRulerState = useCallback(
    (...args: Parameters<ReturnType<typeof createSetRulerState>>) =>
      createSetRulerState({ DEFAULT_PAGE_RULER_STATE, activeNotebookForRuler, currentActivePageIdForRuler, setIsDirty, setNotebooks, setRulersByPageId, setSyncStatus })(...args),
    [currentActivePageIdForRuler, activeNotebookForRuler.pages]
  );
  // Undo / Redo Stacks
  const [undoStack, setUndoStack] = useState<NotePage[]>([]);
  const [redoStack, setRedoStack] = useState<NotePage[]>([]);

  // 20s Cloud Auto-Sync & Profile Dropdown
  const [isDirty, setIsDirty] = useState<boolean>(false);
  const [syncStatus, setSyncStatus] = useState<'synced' | 'syncing' | 'dirty'>('synced');
  const [secondsToNextSync, setSecondsToNextSync] = useState<number>(20);
  const [showUserDropdown, setShowUserDropdown] = useState<boolean>(false);
  const rejectedDriveTokensRef = useRef<Set<string>>(new Set());
  const hasAutoSyncedSchoolFoldersRef = useRef<boolean>(false);
  const [driveAccessToken, setDriveAccessToken] = useState<string | null>(() => {
    try {
      const savedToken =
        localStorage.getItem('bestnotes_drive_token_v3') ||
        localStorage.getItem('bestnotes_drive_token_v1');
      return savedToken || null;
    } catch {
      return null;
    }
  });
  const [driveEmail, setDriveEmail] = useState<string | null>(() => {
    try {
      return localStorage.getItem('bestnotes_drive_email_v1');
    } catch {
      return null;
    }
  });
  const [driveOfflineLinked, setDriveOfflineLinked] = useState<boolean>(() => {
    try {
      return localStorage.getItem('bestnotes_drive_offline_linked_v1') === '1';
    } catch {
      return false;
    }
  });
  const [driveBasePath, setDriveBasePath] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('bestnotes_drive_base_path_v1');
      if (saved && saved.trim() && saved.trim() !== 'BestNotes') {
        return saved.trim();
      }
    } catch {
      // ignore
    }
    return DEFAULT_DRIVE_BASE_PATH;
  });
  const [lastDrivePdfLink, setLastDrivePdfLink] = useState<string | null>(null);
  const [liveTvJustSynced, setLiveTvJustSynced] = useState<boolean>(false);
  const [userAvatarFailed, setUserAvatarFailed] = useState<boolean>(false);
  const currentUserPhotoUrl =
    currentUser?.photoURL ||
    currentUser?.providerData?.find((p) => Boolean(p?.photoURL))?.photoURL ||
    null;
  useEffect(() => {
    setUserAvatarFailed(false);
  }, [currentUserPhotoUrl]);
  const [libraryBgEffect, setLibraryBgEffect] = useState<LibraryBgEffectMode>(() => {
    try {
      const saved = localStorage.getItem('bestnotes_library_bg_effect_v1');
      if (saved === 'arcs' || saved === 'plexus' || saved === 'off') return saved;
    } catch {
      // ignore
    }
    return 'arcs';
  });
  const selectLibraryBgEffect = useCallback((mode: LibraryBgEffectMode) => {
    setLibraryBgEffect(mode);
    try {
      localStorage.setItem('bestnotes_library_bg_effect_v1', mode);
    } catch {
      // ignore
    }
  }, []);
  const [driveSyncingAll, setDriveSyncingAll] = useState<boolean>(false);
  const hasResumedPendingFolderSyncRef = useRef<boolean>(false);
  const [syncingDriveFolderPath, setSyncingDriveFolderPath] = useState<string | null>(() => {
    try {
      const savedToken =
        localStorage.getItem('bestnotes_drive_token_v3') ||
        localStorage.getItem('bestnotes_drive_token_v1');
      if (!savedToken) {
        localStorage.removeItem('bestnotes_pending_drive_folder_sync_v1');
        return null;
      }
      const rawPending = localStorage.getItem('bestnotes_pending_drive_folder_sync_v1');
      if (!rawPending) return null;
      const parsed = JSON.parse(rawPending);
      if (
        parsed &&
        typeof parsed.folderPath === 'string' &&
        parsed.folderPath.trim() &&
        typeof parsed.updatedAt === 'number' &&
        Date.now() - parsed.updatedAt < 15 * 60 * 1000
      ) {
        return parsed.folderPath.trim();
      }
      localStorage.removeItem('bestnotes_pending_drive_folder_sync_v1');
    } catch {
      // ignore
    }
    return null;
  });
  const [driveSyncProgressText, setDriveSyncProgressText] = useState<string>('');
  const [activeDriveUploadingNbId, setActiveDriveUploadingNbId] = useState<string | null>(null);
  type DriveSyncedRecordEntry = {
    updatedAt: string;
    title: string;
    folder: string;
    basePath: string;
    syncedAtMs: number;
    mathPdfVer?: number;
  };
  const [driveSyncedRecords, setDriveSyncedRecords] = useState<
    Record<string, DriveSyncedRecordEntry>
  >(() => {
    try {
      const raw = localStorage.getItem('bestnotes_drive_synced_records_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {
      // ignore
    }
    return {};
  });
  const driveSyncedRecordsRef = useRef(driveSyncedRecords);
  driveSyncedRecordsRef.current = driveSyncedRecords;

  const [driveSyncedFolders, setDriveSyncedFolders] = useState<Record<string, string>>(() => {
    try {
      const raw = localStorage.getItem('bestnotes_drive_synced_folders_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {
      // ignore
    }
    return {};
  });
  const driveSyncedFoldersRef = useRef(driveSyncedFolders);
  driveSyncedFoldersRef.current = driveSyncedFolders;

  const driveSyncedFolderTimesRef = useRef<Record<string, number>>(
    (() => {
      try {
        const raw = localStorage.getItem('bestnotes_drive_synced_folders_ts_v1');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') return parsed;
        }
      } catch {
        // ignore
      }
      return {};
    })()
  );
  const remoteDriveSyncMetaUpdatedAtRef = useRef<string>('');
  const lastPushedDriveSyncJsonRef = useRef<string>('');
  const driveSyncMetaPushTimerRef = useRef<number | null>(null);

  const pushDriveSyncMetaToCloud = useCallback(
    (...args: Parameters<ReturnType<typeof createPushDriveSyncMetaToCloud>>) =>
      createPushDriveSyncMetaToCloud({ currentUser, driveSyncMetaPushTimerRef, driveSyncedFolderTimesRef, driveSyncedFoldersRef, driveSyncedRecordsRef, lastPushedDriveSyncJsonRef, remoteDriveSyncMetaUpdatedAtRef })(...args),
    [currentUser]
  );

  const isNotebookDriveSynced = useCallback(
    (nb: Notebook, basePathOverride?: string): boolean => {
      const rec = driveSyncedRecordsRef.current[nb.id];
      if (!rec) return false;
      const hasMathTexts = (nb.pages || []).some((p) =>
        (p.texts || []).some((t) => Boolean(t.isMath))
      );
      if (hasMathTexts && (rec.mathPdfVer || 0) < 3) {
        return false;
      }
      const normF = (nb.folder || '')
        .split('/')
        .map((s) => s.trim())
        .filter(Boolean)
        .join('/');
      const effBase = (basePathOverride ?? driveBasePath).trim();
      return (
        rec.updatedAt === (nb.updatedAt || '') &&
        rec.title === (nb.title || '') &&
        rec.folder === normF &&
        rec.basePath === effBase
      );
    },
    [driveBasePath]
  );

  const markFolderDriveSynced = useCallback(
    (...args: Parameters<ReturnType<typeof createMarkFolderDriveSynced>>) =>
      createMarkFolderDriveSynced({ driveBasePath, driveSyncedFolderTimesRef, driveSyncedFoldersRef, pushDriveSyncMetaToCloud, setDriveSyncedFolders })(...args),
    [driveBasePath, pushDriveSyncMetaToCloud]
  );

  const markNotebookDriveSynced = useCallback(
    (nb: Notebook, basePathOverride?: string) => {
      const normF = (nb.folder || '')
        .split('/')
        .map((s) => s.trim())
        .filter(Boolean)
        .join('/');
      const effBase = (basePathOverride ?? driveBasePath).trim();
      const nextRecords = {
        ...driveSyncedRecordsRef.current,
        [nb.id]: {
          updatedAt: nb.updatedAt || '',
          title: nb.title || '',
          folder: normF,
          basePath: effBase,
          syncedAtMs: Date.now(),
          mathPdfVer: 3,
        },
      };
      driveSyncedRecordsRef.current = nextRecords;
      setDriveSyncedRecords(nextRecords);
      try {
        localStorage.setItem('bestnotes_drive_synced_records_v1', JSON.stringify(nextRecords));
      } catch {
        // ignore
      }
      if (normF) {
        markFolderDriveSynced(normF, effBase);
      }
      pushDriveSyncMetaToCloud(false);
    },
    [driveBasePath, markFolderDriveSynced, pushDriveSyncMetaToCloud]
  );
  const driveNeedsFullScopeConsentRef = useRef<boolean>(false);
  // Smart Daily Sync Schedule: 08:00, 09:00, 10:00, 11:00, 12:00, 13:00, 14:00 (hourly), then 16:00, 18:00, 20:00 (every 2h)
  const SMART_DRIVE_SYNC_HOURS = [8, 9, 10, 11, 12, 13, 14, 16, 18, 20];
  const getCurrentSmartDriveSyncSlotKey = (now: Date): string | null => {
    const h = now.getHours();
    let activeHour: number | null = null;
    for (const slotH of SMART_DRIVE_SYNC_HOURS) {
      if (h >= slotH) activeHour = slotH;
    }
    if (activeHour === null || h >= 21) return null;
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}@${String(activeHour).padStart(2, '0')}:00`;
  };

  const [driveAutoSyncIntervalMin] = useState<number>(() => {
    try {
      const savedV2 = localStorage.getItem('bestnotes_drive_autosync_min_v2');
      if (savedV2 !== null) {
        const parsed = Number(savedV2);
        if ([-1, 30, 60, 120, 240].includes(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return -1; // Default: Smart Schedule (08:00–14:00 every 1h, 14:00–20:00 every 2h)
  });
  const lastDriveScheduledSlotRef = useRef<string>(
    (() => {
      try {
        return localStorage.getItem('bestnotes_drive_last_slot_v1') || '';
      } catch {
        return '';
      }
    })()
  );
  const [lastDriveAutoSyncAt, setLastDriveAutoSyncAt] = useState<number>(() => {
    try {
      return Number(localStorage.getItem('bestnotes_drive_last_autosync_at_v1') || '0');
    } catch {
      return 0;
    }
  });
  const [showHdmiProjectorPopover, setShowHdmiProjectorPopover] = useState<boolean>(false);
  const [isFullBleedWidth, setIsFullBleedWidth] = useState<boolean>(true);

  const saveDriveBasePath = useCallback(
    (nextPath: string) => {
      const cleaned = nextPath.trim() || DEFAULT_DRIVE_BASE_PATH;
      setDriveBasePath(cleaned);
      clearDriveFolderResolutionCache();
      try {
        localStorage.setItem('bestnotes_drive_base_path_v1', cleaned);
      } catch {
        // ignore
      }
      if (currentUser) {
        void setDoc(
          doc(db, 'users', currentUser.uid),
          {
            driveBasePath: cleaned,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
      }
    },
    [currentUser]
  );

  const invalidateDriveToken = useCallback(
    (badToken?: string | null) => {
      if (badToken) {
        rejectedDriveTokensRef.current.add(badToken);
      }
      clearDriveFolderResolutionCache();
      setDriveAccessToken(null);
      try {
        localStorage.removeItem('bestnotes_drive_token_v3');
        localStorage.removeItem('bestnotes_drive_token_time_v3');
        localStorage.removeItem('bestnotes_drive_token_v2');
        localStorage.removeItem('bestnotes_drive_token_v1');
      } catch {
        // ignore
      }
      if (currentUser) {
        void setDoc(
          doc(db, 'users', currentUser.uid),
          {
            driveAccessTokenV3: '',
            driveTokenIssuedAtV3: 0,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        ).catch(() => {});
      }
    },
    [currentUser]
  );

  const saveDriveCredentials = useCallback(
    (token: string | null, email: string | null, issuedAt = Date.now()) => {
      clearDriveFolderResolutionCache();
      setDriveAccessToken(token);
      if (email) setDriveEmail(email);
      try {
        if (token) {
          rejectedDriveTokensRef.current.delete(token);
          localStorage.setItem('bestnotes_drive_token_v3', token);
          localStorage.setItem('bestnotes_drive_token_time_v3', String(issuedAt));
        } else {
          localStorage.removeItem('bestnotes_drive_token_v3');
          localStorage.removeItem('bestnotes_drive_token_time_v3');
        }
        if (email) {
          localStorage.setItem('bestnotes_drive_email_v1', email);
        }
      } catch {
        // ignore
      }
      if (currentUser && (token || email)) {
        void setDoc(
          doc(db, 'users', currentUser.uid),
          {
            ...(email ? { driveEmail: email } : {}),
            ...(token ? { driveAccessTokenV3: token, driveTokenIssuedAtV3: issuedAt } : {}),
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
      }
    },
    [currentUser]
  );

  // Listen for Google Sign-In popup/redirect Drive credentials & auto-link Google account email
  useEffect(() => {
    const onDriveAuthEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ accessToken?: string; email?: string }>).detail;
      if (detail?.accessToken) {
        saveDriveCredentials(detail.accessToken, detail.email || null);
      }
    };
    window.addEventListener('bestnotes-drive-auth', onDriveAuthEvent);

    void getRedirectResult(auth)
      .then((res) => {
        if (!res) return;
        const cred = GoogleAuthProvider.credentialFromResult(res);
        const token = cred?.accessToken || null;
        const gEmail = res.user.email || res.user.displayName || null;
        if (token || gEmail) {
          saveDriveCredentials(token, gEmail);
        }
      })
      .catch(() => {
        // ignore
      });

    return () => window.removeEventListener('bestnotes-drive-auth', onDriveAuthEvent);
  }, [saveDriveCredentials]);

  useEffect(() => {
    if (!currentUser) return;
    const isGoogleUser = currentUser.providerData?.some((p) => p.providerId === 'google.com');
    if (isGoogleUser && currentUser.email && !driveEmail) {
      setDriveEmail(currentUser.email);
      try {
        localStorage.setItem('bestnotes_drive_email_v1', currentUser.email);
      } catch {
        // ignore
      }
    }
  }, [currentUser, driveEmail]);

  // Verify Google Drive OAuth token scope in background without aggressively deleting the token
  useEffect(() => {
    if (!driveAccessToken) return;
    let cancelled = false;
    void verifyDriveAccessToken(driveAccessToken).then((check) => {
      if (cancelled) return;
      if (check.valid && !check.hasFullDriveScope) {
        driveNeedsFullScopeConsentRef.current = true;
      } else if (check.valid && check.hasFullDriveScope) {
        driveNeedsFullScopeConsentRef.current = false;
      }
    });
    return () => {
      cancelled = true;
    };
  }, [driveAccessToken]);

  // GoodNotes-style silent server-side Google Drive token auto-refresh (0 popups, 0 window.open!):
  // Proactively refreshes the 60-minute access_token at the 45-minute mark and on app wake via Cloud Functions.
  useEffect(() => runAppEffect_1({ currentUser, driveAccessToken, driveAutoSyncIntervalMin, driveEmail, driveNeedsFullScopeConsentRef, saveDriveCredentials, setDriveOfflineLinked }), [currentUser, driveEmail, driveAccessToken, saveDriveCredentials]);

  // Library ("Σημειώσεις") View Controls: Icons vs List, Sort (Alpha vs Date), Search, Folders
  const [libraryLayoutMode, setLibraryLayoutMode] = useState<'grid' | 'list'>(() => {
    try {
      const saved = localStorage.getItem('bestnotes_lib_layout_v1');
      if (saved === 'grid' || saved === 'list') return saved;
    } catch {
      // ignore
    }
    return 'grid';
  });
  const [defaultLibrarySort] = useState<{ by: 'date' | 'alpha' | 'size'; asc: boolean }>(() => {
    try {
      const saved = localStorage.getItem('bestnotes_lib_sort_v1');
      const by: 'date' | 'alpha' | 'size' =
        saved === 'date' || saved === 'alpha' || saved === 'size' ? saved : 'date';
      const savedAsc = localStorage.getItem('bestnotes_lib_sort_asc_v1');
      const asc = savedAsc === 'true' ? true : savedAsc === 'false' ? false : by === 'alpha';
      return { by, asc };
    } catch {
      return { by: 'date', asc: false };
    }
  });
  const [folderSortMap, setFolderSortMap] = useState<
    Record<string, { by: 'date' | 'alpha' | 'size'; asc: boolean }>
  >(() => {
    try {
      const raw = localStorage.getItem('bestnotes_folder_sort_map_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {
      // ignore
    }
    return {};
  });
  const [librarySearchQuery, setLibrarySearchQuery] = useState<string>('');
  const [activeLibrarySubjectFilter, setActiveLibrarySubjectFilter] = useState<string>('all');
  const [recentOpenedAtMap, setRecentOpenedAtMap] = useState<Record<string, number>>(() => {
    try {
      const uid = initialAuthUid;
      if (!uid) return {};
      const perUserRaw = localStorage.getItem(`bestnotes_recent_opened_v1_${uid}`);
      if (perUserRaw) {
        const parsed = JSON.parse(perUserRaw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
      const legacyRaw = localStorage.getItem('bestnotes_recent_opened_v1');
      if (legacyRaw) {
        const parsed = JSON.parse(legacyRaw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {
      // ignore
    }
    return {};
  });
  useEffect(() => {
    const uid = currentUser?.uid || null;
    if (!uid) {
      // Do NOT wipe cached recentOpenedAtMap while Firebase Auth is still resolving for a known signed-in user
      // (prevents Recently Opened strip from collapsing to 0px and pushing Folders down on refresh!)
      if (!isAuthResolved && initialAuthUid) return;
      // Guest mode always starts with an empty Recently Opened strip (zero cross-account leak / zero persistence)
      setRecentOpenedAtMap({});
      return;
    }
    try {
      const perUserKey = `bestnotes_recent_opened_v1_${uid}`;
      const perUserRaw = localStorage.getItem(perUserKey);
      if (perUserRaw) {
        const parsed = JSON.parse(perUserRaw);
        if (parsed && typeof parsed === 'object') {
          setRecentOpenedAtMap(parsed);
          return;
        }
      }
      // Only migrate legacy global map for the Admin account so brand-new users start completely clean
      if (isAdminUser) {
        const legacyRaw = localStorage.getItem('bestnotes_recent_opened_v1');
        if (legacyRaw) {
          const parsed = JSON.parse(legacyRaw);
          if (parsed && typeof parsed === 'object') {
            setRecentOpenedAtMap(parsed);
            localStorage.setItem(perUserKey, legacyRaw);
            return;
          }
        }
      }
    } catch {
      // ignore
    }
    setRecentOpenedAtMap({});
  }, [currentUser?.uid, isAdminUser, isAuthResolved, initialAuthUid]);
  const recordNotebookOpened = useCallback(
    (nbId: string) => {
      const now = Date.now();
      const uid = currentUser?.uid || null;
      setRecentOpenedAtMap((prev) => {
        const next = { ...prev, [nbId]: now };
        if (uid) {
          try {
            localStorage.setItem(`bestnotes_recent_opened_v1_${uid}`, JSON.stringify(next));
          } catch {
            // ignore
          }
        }
        return next;
      });
    },
    [currentUser?.uid]
  );
  const [showLibraryFavoritesOnly, setShowLibraryFavoritesOnly] = useState<boolean>(false);
  const [activeLibraryFolder, setActiveLibraryFolder] = useState<string | null>(() =>
    typeof initialSession?.activeLibraryFolder === 'string' && initialSession.activeLibraryFolder.trim().length > 0
      ? initialSession.activeLibraryFolder.trim()
      : null
  );
  const currentFolderSortKey = activeLibraryFolder ? activeLibraryFolder.trim() : '__root__';
  const activeFolderSort = folderSortMap[currentFolderSortKey] || defaultLibrarySort;
  const librarySortBy = activeFolderSort.by;
  const librarySortAsc = activeFolderSort.asc;
  const handleSelectLibrarySort = useCallback(
    (mode: 'alpha' | 'date' | 'size') => {
      const nextPref =
        librarySortBy === mode
          ? { by: mode, asc: !librarySortAsc }
          : { by: mode, asc: mode === 'alpha' };
      setFolderSortMap((prev) => {
        const nextMap = { ...prev, [currentFolderSortKey]: nextPref };
        try {
          localStorage.setItem('bestnotes_folder_sort_map_v1', JSON.stringify(nextMap));
        } catch {
          // ignore
        }
        return nextMap;
      });
    },
    [currentFolderSortKey, librarySortBy, librarySortAsc]
  );
  const [isClosingDocument, setIsClosingDocument] = useState<boolean>(false);
  const navigateToLibraryFolder = useCallback((targetPath: string | null, _immediate = false) => {
    setActiveLibraryFolder(targetPath);
    setActiveLibrarySubjectFilter('all');
  }, []);
  const [customFolders, setCustomFolders] = useState<CustomFolderMeta[]>(() => {
    if (initialAuthUid) {
      try {
        const raw = localStorage.getItem(`${CUSTOM_FOLDERS_STORAGE_KEY}_${initialAuthUid}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return ensureGymnasioArnaiasSubfolders(parsed);
        }
      } catch {
        // ignore
      }
    }
    return createDefaultFolders();
  });
  const [editingFolderModal, setEditingFolderModal] = useState<{
    mode?: 'create' | 'edit';
    originalPath: string;
    name: string;
    parentPath: string;
    color: string;
    icon: string;
    favorite: boolean;
    showMoveTree?: boolean;
    showCopyTree?: boolean;
  } | null>(null);
  const [isCreatingFolder, setIsCreatingFolder] = useState<boolean>(false);
  const [newFolderNameInput, setNewFolderNameInput] = useState<string>('');
  const [pendingDeleteNotebook, setPendingDeleteNotebook] = useState<Notebook | null>(null);
  const [renamingNotebookId, setRenamingNotebookId] = useState<string | null>(null);
  const [renamingNotebookContext, setRenamingNotebookContext] = useState<
    'tab' | 'grid-strip' | 'grid-below' | 'list' | null
  >(null);
  const [renamingTitleDraft, setRenamingTitleDraft] = useState<string>('');
  const [showTagsPopover, setShowTagsPopover] = useState<boolean>(false);
  const [tagInputDraft, setTagInputDraft] = useState<string>('');
  const [libraryTagEditorNbId, setLibraryTagEditorNbId] = useState<string | null>(null);
  const [libraryTagInputDraft, setLibraryTagInputDraft] = useState<string>('');
  const [folderPickerNbId, setFolderPickerNbId] = useState<string | null>(null);
  const [draggingLibraryNbId, setDraggingLibraryNbId] = useState<string | null>(null);
  const [dragOverFolderName, setDragOverFolderName] = useState<string | null>(null);
  const [libraryThumbHoverPreview, setLibraryThumbHoverPreview] = useState<{
    nbId: string;
    anchorRight: number;
    anchorTop: number;
  } | null>(null);
  const handleLibraryThumbPointerEnter = useCallback(
    (e: React.PointerEvent<HTMLElement>, nbId: string) => {
      if (e.pointerType !== 'mouse' || draggingLibraryNbId) return;
      const rect = e.currentTarget.getBoundingClientRect();
      setLibraryThumbHoverPreview({
        nbId,
        anchorRight: rect.right,
        anchorTop: rect.top,
      });
    },
    [draggingLibraryNbId]
  );
  const clearLibraryThumbHoverPreview = useCallback((nbId?: string) => {
    setLibraryThumbHoverPreview((prev) =>
      !prev ? null : !nbId || prev.nbId === nbId ? null : prev
    );
  }, []);
  const [deletedCloudNotebooks, setDeletedCloudNotebooks] = useState<Notebook[]>([]);
  const localDeletedNotebooksRef = useRef<Notebook[]>([]);
  const [showRecycleBinBar, setShowRecycleBinBar] = useState<boolean>(false);
  const [showLibraryTreeSidebar, setShowLibraryTreeSidebar] = useState<boolean>(false);
  const libraryTreeAsideRef = useRef<HTMLElement | null>(null);
  const libraryRightPaneRef = useRef<HTMLDivElement | null>(null);
  const libraryTreeMountedElRef = useRef<HTMLElement | null>(null);
  const libraryTreePrevOpenRef = useRef<boolean>(false);
  const libraryTreeAnimTimerRef = useRef<number | null>(null);

  // 100% GPU-composited translate3d push/pull animation for the Library Folder Tree Sidebar.
  // Avoids per-frame layout reflow & SVG thumbnail re-rasterization on Mac Mini & iPad (120fps).
  useLayoutEffect(() => runAppEffect_2({ libraryRightPaneRef, libraryTreeAnimTimerRef, libraryTreeAsideRef, libraryTreeMountedElRef, libraryTreePrevOpenRef, showLibraryTreeSidebar }), [showLibraryTreeSidebar, viewMode, isCleanProjectorMode, isAdminOpen, isTvReceiverMode]);

  useEffect(() => {
    if (!showLibraryTreeSidebar) return;
    const handleResize = () => {
      const paneEl = libraryRightPaneRef.current;
      if (!paneEl || libraryTreeAnimTimerRef.current !== null) return;
      paneEl.style.marginLeft = window.innerWidth >= 768 ? '288px' : '0px';
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [showLibraryTreeSidebar]);
  const duplicateNotebookInLibraryRef = useRef<
    ((nb: Notebook, targetFolderOverride?: string) => void) | null
  >(null);
  const confirmDeleteNotebookInLibraryRef = useRef<((nb: Notebook) => void) | null>(null);
  const [libraryTouchDrag, setLibraryTouchDrag] = useState<{
    nbId: string;
    title: string;
    coverColor: string;
    sourceFolder: string;
    isCopyMode: boolean;
    currX: number;
    currY: number;
  } | null>(null);
  const draggingLibraryNbIdRef = useRef<string | null>(null);
  const dragOverFolderNameRef = useRef<string | null>(null);
  const lastLibraryDragEndAtRef = useRef<number>(0);
  const libraryPointerDragRef = useRef<{
    nbId: string;
    title: string;
    coverColor: string;
    sourceFolder: string;
    isCopyMode: boolean;
    pointerId: number;
    pointerType: string;
    startX: number;
    startY: number;
    currX: number;
    currY: number;
    active: boolean;
  } | null>(null);

  // Modals
  const [showThumbnailsModal, setShowThumbnailsModal] = useState<boolean>(false);
  const [showMathModal, setShowMathModal] = useState<boolean>(false);
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);
  const [thumbnailCols, setThumbnailCols] = useState<3 | 4>(3);
  const [mathInput, setMathInput] = useState<string>(
    'I = \\frac{q}{t} \\implies q = I \\cdot t \\implies q = 2 \\cdot 15 \\implies q = 30\\text{ C}'
  );
  // Status banner / toast routed to isolated <ToastHost /> so showing/hiding toasts triggers ZERO App.tsx re-renders!
  const setStatusBanner = emitStatusBanner;

  // DUAL-CANVAS REFS FOR ZERO-LATENCY (0ms / 120Hz) APPLE PENCIL INKING Across Multi-Page Word-Style Stack!
  // 1. staticCanvasMapRef: Per-page 2x Retina canvas for background paper + committed strokes
  // 2. activeCanvasMapRef: Per-page 2x Retina desynchronized hardware overlay for 0ms wet ink
  // 3. overTextCanvasMapRef: Per-page 2x Retina canvas for strokes/shapes positioned in front of text boxes
  const staticCanvasMapRef = useRef<Map<string, HTMLCanvasElement>>(new Map());
  const activeCanvasMapRef = useRef<Map<string, HTMLCanvasElement>>(new Map());
  const overTextCanvasMapRef = useRef<Map<string, HTMLCanvasElement>>(new Map());
  const mountedCanvasNodesRef = useRef<WeakSet<HTMLCanvasElement>>(new WeakSet());
  const staticCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overTextCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeCtxRef = useRef<CanvasRenderingContext2D | null>(null);
  const activeDrawingPageIndexRef = useRef<number>(activePageIndex);

  const currentStrokePtsRef = useRef<BezierPoint[]>([]);
  const lastRawCanvasPtRef = useRef<BezierPoint | null>(null);
  const isDrawingRef = useRef<boolean>(false);
  const activePointerIdRef = useRef<number | null>(null);
  const activePointerTypeRef = useRef<string | null>(null);
  const lastPenActivityTimeRef = useRef<number>(0);
  const [squeezePalettePos, setSqueezePalettePos] = useState<{ x: number; y: number } | null>(null);
  const lastNonEraserToolRef = useRef<ToolType>(activeTool !== 'eraser' ? activeTool : 'pen');
  const prevActiveToolForWidthRef = useRef<ToolType>(activeTool);
  const lastPenWidthRef = useRef<{ width: number; slotIdx: number }>({
    width: strokeWidth,
    slotIdx: activeWidthSlotIdx,
  });

  useEffect(() => {
    if (activeTool === 'pen' || activeTool === 'pencil') {
      lastPenWidthRef.current = { width: strokeWidth, slotIdx: activeWidthSlotIdx };
    }
  }, [activeTool, strokeWidth, activeWidthSlotIdx]);

  useEffect(() => {
    if (activeTool !== 'eraser') {
      lastNonEraserToolRef.current = activeTool;
    }
    if (prevActiveToolForWidthRef.current !== activeTool) {
      prevActiveToolForWidthRef.current = activeTool;
      if (activeTool === 'pen' || activeTool === 'pencil') {
        setActiveWidthSlotIdx(lastPenWidthRef.current.slotIdx);
        setStrokeWidth(lastPenWidthRef.current.width);
      } else if (activeTool === 'shape') {
        let minIdx = 0;
        for (let i = 1; i < widthSlots.length; i++) {
          if (widthSlots[i] < widthSlots[minIdx]) minIdx = i;
        }
        setActiveWidthSlotIdx(minIdx);
        setStrokeWidth(widthSlots[minIdx] ?? 2.0);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTool]);

  // Persist complete UI Session (Page, Scroll/Zoom, Tools, Tool Options, Simulation Windows) so Refresh restores everything identically
  const buildCurrentSessionSnapshot = useCallback(
    (...args: Parameters<ReturnType<typeof createBuildCurrentSessionSnapshot>>) =>
      createBuildCurrentSessionSnapshot({ activeLayerId, activeLibraryFolder, activeNotebookId, activePageIndex, activeTool, activeWidthSlotIdx, arrowEnd, doubleTapEmptyEraserEnabled, eraserSize, eraserSubType, fillColor, fillGradient, fillStyle, fillTransparency, heatStopwatchPos, heatStopwatchWidth, holdToSnapEnabled, isSimulating, isSpringPaused, isSpringSimulating, lassoMode, libraryGradeFilter, librarySubjectFilter, libraryTab, lineStyle, openNotebookIds, panRef, penSubType, pencilOnlyMode, pendulumStopwatchPos, pendulumStopwatchWidth, scribbleToEraseEnabled, shapePreset, showHeatStopwatch, showLayersPanel, showPendulumStopwatch, showShapeLibraryPanel, showSimulationPanel, showToolSubBar, simActiveCategory, simCircuitSwitchClosed, simFlowDirection, simPanelPos, simParticleStyle, simShowDarkWireTrack, simShowElectrons, simSpeedMultiplier, springSimElapsedRef, stickerCategoryFilter, stickerColorStyleFilter, strokeColor, strokeWidth, textAlign, textBold, textFontFamily, textFontSize, textShadow, viewMode, waveGuideColor, widthSlots, zoomRef })(...args),
    [
      viewMode,
      activeLibraryFolder,
      openNotebookIds,
      activeNotebookId,
      activePageIndex,
      activeTool,
      lassoMode,
      penSubType,
      eraserSubType,
      eraserSize,
      shapePreset,
      waveGuideColor,
      strokeColor,
      fillColor,
      fillStyle,
      fillTransparency,
      fillGradient,
      strokeWidth,
      widthSlots,
      activeWidthSlotIdx,
      lineStyle,
      arrowEnd,
      scribbleToEraseEnabled,
      doubleTapEmptyEraserEnabled,
      holdToSnapEnabled,
      pencilOnlyMode,
      showToolSubBar,
      textFontSize,
      textBold,
      textShadow,
      textFontFamily,
      textAlign,
      activeLayerId,
      showLayersPanel,
      showSimulationPanel,
      simActiveCategory,
      simPanelPos,
      showPendulumStopwatch,
      pendulumStopwatchPos,
      pendulumStopwatchWidth,
      showHeatStopwatch,
      heatStopwatchPos,
      heatStopwatchWidth,
      isSimulating,
      isSpringSimulating,
      isSpringPaused,
      simCircuitSwitchClosed,
      simShowElectrons,
      simParticleStyle,
      simFlowDirection,
      simShowDarkWireTrack,
      simSpeedMultiplier,
      showShapeLibraryPanel,
      libraryTab,
      librarySubjectFilter,
      libraryGradeFilter,
      stickerCategoryFilter,
      stickerColorStyleFilter,
    ]
  );

  useEffect(() => {
    const uid = currentUser?.uid || initialAuthUid;
    if (!uid) return;
    try {
      const serialized = JSON.stringify(buildCurrentSessionSnapshot());
      localStorage.setItem(`${UI_SESSION_STORAGE_KEY}_latest`, serialized);
      localStorage.setItem(`${UI_SESSION_STORAGE_KEY}_${uid}`, serialized);
    } catch {
      // ignore
    }
  }, [currentUser, zoom, pan.y, buildCurrentSessionSnapshot]);

  useEffect(() => runAppEffect_3({ activeNotebookId, activeNotebookLiveRef, activePageIndexLiveRef, buildCurrentSessionSnapshot, currentUser, initialAuthUid, notebooks, notebooksRef }), [currentUser, buildCurrentSessionSnapshot, notebooks, activeNotebookId]);

  // Automatic New-Version Detector for iPad Home-Screen Web App ("ψευδο app") & Desktop tabs:
  // Whenever the app starts or wakes up from background, checks if a newer JS bundle hash exists on the server.
  useEffect(() => {
    let checking = false;
    const checkServerBundleVersion = async () => {
      if (checking || document.visibilityState === 'hidden') return;
      checking = true;
      try {
        const currentScript = Array.from(document.querySelectorAll('script[src]'))
          .map((s) => s.getAttribute('src') || '')
          .find((src) => src.includes('/assets/index-'));
        if (!currentScript) return;
        // Use '/' instead of '/index.html' because Firebase Hosting cleanUrls redirects /index.html -> /
        const res = await fetch(`/?_vcheck=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const html = await res.text();
        const match = html.match(/\/assets\/index-[A-Za-z0-9_-]+\.js/);
        if (match && match[0] && !currentScript.includes(match[0])) {
          await fetch(window.location.href, { cache: 'reload' }).catch(() => {});
          window.location.reload();
        }
      } catch {
        // ignore offline
      } finally {
        checking = false;
      }
    };
    const initTimer = window.setTimeout(checkServerBundleVersion, 100);
    const onWake = () => {
      if (document.visibilityState === 'visible') {
        void checkServerBundleVersion();
      }
    };
    document.addEventListener('visibilitychange', onWake);
    window.addEventListener('focus', onWake);
    window.addEventListener('pageshow', onWake);
    return () => {
      window.clearTimeout(initTimer);
      document.removeEventListener('visibilitychange', onWake);
      window.removeEventListener('focus', onWake);
      window.removeEventListener('pageshow', onWake);
    };
  }, []);
  const pencilHoverTwistRef = useRef<{
    baseTwist: number;
    baseTime: number;
    baseX: number;
    baseY: number;
    lastTriggerTime: number;
  } | null>(null);
  const penTapTrackRef = useRef<{
    startTime: number;
    startX: number;
    startY: number;
    maxDist: number;
  } | null>(null);
  const lastStationaryPenTapRef = useRef<{
    time: number;
    x: number;
    y: number;
    strokeId: string;
  } | null>(null);
  const lastRealPenStrokeEndTimeRef = useRef<number>(0);
  const fingerEmptyTapTrackRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startTime: number;
    maxMoved: number;
  } | null>(null);
  const lastFingerEmptyTapRef = useRef<{
    time: number;
    clientX: number;
    clientY: number;
  } | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const holdAnchorPtRef = useRef<{ x: number; y: number } | null>(null);
  const lastHoldMoveTimeRef = useRef<number>(0);
  const laserStrokesRef = useRef<BezierPoint[][]>([]);
  const laserPageIdRef = useRef<string>('');
  const laserClearTimerRef = useRef<number | null>(null);
  const laserFadeRafRef = useRef<number | null>(null);
  const globalLaserCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const globalLaserCtxRef = useRef<CanvasRenderingContext2D | null>(null);
  const isLaserDrawingRef = useRef<boolean>(false);
  const lastEraserPtRef = useRef<{ x: number; y: number } | null>(null);
  const snappedCurrentStrokeRef = useRef<{ points: BezierPoint[]; shapeType: string } | null>(null);
  const lassoPolygonRef = useRef<{ x: number; y: number }[]>([]);
  const isDraggingSelectionRef = useRef<{ startX: number; startY: number } | null>(null);
  const selectionTransformRef = useRef<{
    mode: 'move' | 'scale' | 'scale-x' | 'scale-y' | 'rotate' | 'crop-side';
    cropEdge?: 'top' | 'right' | 'bottom' | 'left';
    cropInsetPx?: number;
    startX: number;
    startY: number;
    centerX: number;
    centerY: number;
    anchorX: number;
    anchorY: number;
    initialDist: number;
    initialAngle: number;
    frameAngle?: number;
    appliedAngle?: number;
    sideSignX?: number;
    sideSignY?: number;
    curWidth?: number;
    curHeight?: number;
    targetStrokeIds?: string[];
    targetImageId?: string | null;
    targetImageIds?: string[];
  } | null>(null);
  const waveGuideDragRef = useRef<{
    groupId: string;
    mode: 'top-independent' | 'bottom-independent' | 'symmetric-top' | 'symmetric-bottom' | 'parallel';
    startPt: { x: number; y: number };
    startTopT: number;
    startBotT: number;
    tMid: number;
    axisLen: number;
    ux: number;
    uy: number;
    topBasePts: BezierPoint[];
    botBasePts: BezierPoint[];
  } | null>(null);
  const mathGraphDragRef = useRef<{
    groupId: string;
    mode: 'scale-x' | 'scale-y' | 'both';
    originX: number;
    originY: number;
    cMinY: number;
    cMaxY: number;
    startDistX: number;
    startDistY: number;
    baseStrokes: Map<string, BezierPoint[]>;
    labelCenters: Map<string, { cx: number; cy: number }>;
    baseTexts: Map<string, { x: number; y: number }>;
  } | null>(null);
  const internalClipboardRef = useRef<{
    strokes: StrokeObject[];
    image?: ImageObject;
    images?: ImageObject[];
    text?: TextObject;
    texts?: TextObject[];
    heatObjects?: any[];
    wasCut?: boolean;
  } | null>(null);
  const [copiedLayerClip, setCopiedLayerClip] = useState<{
    name: string;
    opacity: number;
    strokes: StrokeObject[];
    images: ImageObject[];
    texts: TextObject[];
  } | null>(null);
  const hasExternalFocusSinceInternalCopyRef = useRef<boolean>(true);
  const lastPasteHandledAtRef = useRef<number>(0);
  const imageElementsCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const fileInputGoodnotesRef = useRef<HTMLInputElement | null>(null);
  const fileInputImageRef = useRef<HTMLInputElement | null>(null);
  const fileInputPdfOrDocRef = useRef<HTMLInputElement | null>(null);
  const pdfImportModeRef = useRef<'new-notebook' | 'insert-pages'>('insert-pages');

  const activeNotebook =
    notebooks.find((n) => n.id === activeNotebookId) ||
    notebooks.find((n) => openNotebookIds.includes(n.id)) ||
    FALLBACK_EMPTY_NOTEBOOK;
  const activePage =
    activeNotebook.pages[Math.min(activePageIndex, activeNotebook.pages.length - 1)] || activeNotebook.pages[0];
  const isActivelyErasingRef = useRef<boolean>(false);
  const eraserDidModifyRef = useRef<boolean>(false);
  const activeNotebookLiveRef = useRef<Notebook>(activeNotebook);
  if (!(isActivelyErasingRef.current && eraserDidModifyRef.current)) {
    activeNotebookLiveRef.current = activeNotebook;
  }
  const activePageIndexLiveRef = useRef<number>(activePageIndex);
  activePageIndexLiveRef.current = activePageIndex;
  const activePageLiveRef = useRef<NotePage>(activePage);
  if (!(isActivelyErasingRef.current && eraserDidModifyRef.current)) {
    activePageLiveRef.current = activePage;
  }
  const pageWidth = getPageLogicalWidth(activePage);
  const pageHeight = getPageLogicalHeight(activePage);

  useEffect(() => {
    if (!showSimulationPanel) return;
    syncSimCategoryToPage(activePage);
  }, [showSimulationPanel, activePage.id, syncSimCategoryToPage]);

  // Master Simulation Auto-Freeze:
  // Simulations ALWAYS start paused and ONLY run live while on the active editor page with Sim panel (or Live PDF) open.
  // Closing Sim, leaving editor, or switching notebook/page immediately freezes every simulation (0% CPU / 0 RAF).
  useEffect(() => {
    if (viewMode !== 'editor' || (!showSimulationPanel && !isLivePdfMode)) {
      setIsSimulating(false);
      setIsSpringPaused(true);
      setIsSpringSimulating(false);
      setIsGravityRunning(false);
      setHeatStopwatchRunning(false);
      heatSimLiveRef.current?.pauseHeatingAndSim?.();
      markSimLoopStopped();
    }
  }, [viewMode, showSimulationPanel, isLivePdfMode]);

  useEffect(() => {
    setIsSimulating(false);
    setIsSpringPaused(true);
    setIsSpringSimulating(false);
    setIsGravityRunning(false);
    setHeatStopwatchRunning(false);
    heatSimLiveRef.current?.pauseHeatingAndSim?.();
    markSimLoopStopped();
  }, [activeNotebook.id, activePage.id]);

  // On-demand PDF page renderer tick & resolver (so 170-page PDFs stay at their exact 13.1 MB native size!)
  const [, setPdfPageRenderTick] = useState<number>(0);
  const resolvePageBackgroundUrl = useCallback(
    (nbId: string, pageObj: NotePage | undefined, qualityMode: PdfQualityMode = 'full'): string | undefined => {
      if (!pageObj) return undefined;
      if (pageObj.backgroundDataUrl) return pageObj.backgroundDataUrl;
      if (typeof pageObj.pdfPageNumber === 'number' && pageObj.pdfPageNumber >= 1) {
        const cached = getCachedPdfPageDataUrl(nbId, pageObj.pdfPageNumber, qualityMode);
        if (cached) return cached;
        void ensurePdfPageDataUrl(nbId, pageObj.pdfPageNumber, qualityMode).then((url) => {
          if (url) {
            setPdfPageRenderTick((t) => t + 1);
          }
        });
        // Progressive fallback: immediately display the best lower-res tier already in memory while higher tier renders!
        const bestFallback = getBestAvailablePdfPageDataUrl(nbId, pageObj.pdfPageNumber);
        if (bestFallback) return bestFallback;
      }
      return undefined;
    },
    []
  );

  // "Κόφτης" (Lightweight Reader & Highlighter Mode) ONLY for imported PDFs (.pdf) & standalone Images (.image):
  // Never affects native .bestNotes notebooks created by the user (+ Νέα Σημείωση), even if they have >10 pages!
  const isLightweightDocMode = Boolean(
    activeNotebook &&
      activeNotebook.sourceFormat !== '.bestNotes' &&
      activeNotebook.sourceFormat !== '.bestnotes' &&
      (activeNotebook.sourceFormat === '.pdf' ||
        activeNotebook.sourceFormat === '.image' ||
        activeNotebook.pages.some((p) => Boolean(p.pdfPageNumber || p.backgroundDataUrl)))
  );

  useEffect(() => {
    if (!isLightweightDocMode) return;
    const allowedTools: ToolType[] = ['pen', 'highlighter', 'eraser', 'lasso', 'laser'];
    if (!allowedTools.includes(activeTool)) {
      setActiveTool('pen');
    }
    setShowSimulationPanel(false);
    setShowLayersPanel(false);
    setShowShapeLibraryPanel(false);
  }, [isLightweightDocMode, activeTool]);

  // Whenever switching to plain Pen/Pencil (via toolbar, shortcut P, or Squeeze palette),
  // reset any selected preset shape so the Shapes bar is cleanly deselected!
  useEffect(() => {
    if (activeTool === 'pen' || activeTool === 'pencil') {
      setShapePreset((prev) => (prev === 'auto' ? prev : 'auto'));
      snappedCurrentStrokeRef.current = null;
      lastCreatedShapeIdsRef.current = [];
    }
  }, [activeTool]);

  // Keep activeLayerId synchronized with activePage.layers whenever switching pages or notebooks
  useEffect(() => {
    const layers = activePage?.layers || [];
    if (layers.length > 0 && !layers.some((l) => l.id === activeLayerId)) {
      setActiveLayerId(layers[0].id);
    }
  }, [activePage?.id, activePage?.layers, activeLayerId]);

  const showToast = useCallback((msg: string) => {
    emitToast(msg, 2600);
  }, []);

  // Unified Back / Forward Navigation History (2-Finger Swipe Left/Right on Chrome, Safari & iPad Home-Screen Web App)
  const navHistoryStackRef = useRef<
    {
      viewMode: 'landing' | 'library' | 'editor';
      activeLibraryFolder: string | null;
      activeNotebookId: string;
    }[]
  >([
    {
      viewMode,
      activeLibraryFolder,
      activeNotebookId,
    },
  ]);
  const navHistoryIndexRef = useRef<number>(0);
  const isApplyingNavHistoryRef = useRef<boolean>(false);
  const lastNavSwipeTriggeredAtRef = useRef<number>(0);

  const formatNavDestinationLabel = useCallback(
    (entry: {
      viewMode: 'landing' | 'library' | 'editor';
      activeLibraryFolder: string | null;
      activeNotebookId: string;
    }) => {
      if (entry.viewMode === 'editor') {
        const nb = notebooksRef.current.find((n) => n.id === entry.activeNotebookId);
        return nb?.title ? `Σημείωση «${nb.title}»` : 'Σημείωση';
      }
      if (entry.viewMode === 'library') {
        return entry.activeLibraryFolder
          ? `Φάκελος «${entry.activeLibraryFolder}»`
          : 'Βιβλιοθήκη (Αρχική)';
      }
      return 'Αρχική';
    },
    []
  );

  const pauseAndReleaseSimulationsRef = useRef<
    (opts?: { targetNotebookId?: string; closingTab?: boolean; leavingEditor?: boolean }) => void
  >(() => {});

  const applyNavHistoryEntry = useCallback(
    (
      entry: {
        viewMode: 'landing' | 'library' | 'editor';
        activeLibraryFolder: string | null;
        activeNotebookId: string;
      },
      direction: 'back' | 'forward'
    ) => {
      isApplyingNavHistoryRef.current = true;
      pauseAndReleaseSimulationsRef.current({
        leavingEditor: entry.viewMode !== 'editor',
      });
      setViewMode(entry.viewMode);
      setActiveLibraryFolder(entry.activeLibraryFolder);
      if (entry.activeNotebookId) {
        setActiveNotebookId(entry.activeNotebookId);
        setOpenNotebookIds((prev) =>
          prev.includes(entry.activeNotebookId) ? prev : [...prev, entry.activeNotebookId]
        );
      }
      const arrow = direction === 'back' ? '⬅️ Πίσω:' : '➡️ Μπροστά:';
      showToast(`${arrow} ${formatNavDestinationLabel(entry)}`);
    },
    [formatNavDestinationLabel, showToast]
  );

  const navigateAppHistory = useCallback(
    (...args: Parameters<ReturnType<typeof createNavigateAppHistory>>) =>
      createNavigateAppHistory({ activeLibraryFolder, activeNotebookId, applyNavHistoryEntry, lastNavSwipeTriggeredAtRef, navHistoryIndexRef, navHistoryStackRef, notebooksRef, viewMode })(...args),
    [viewMode, activeLibraryFolder, activeNotebookId, applyNavHistoryEntry]
  );

  // Record navigation changes into navHistoryStackRef + Browser History API
  useEffect(() => {
    if (isApplyingNavHistoryRef.current) {
      isApplyingNavHistoryRef.current = false;
      return;
    }
    const stack = navHistoryStackRef.current;
    const curIdx = navHistoryIndexRef.current;
    const cur = stack[curIdx];
    if (
      cur &&
      cur.viewMode === viewMode &&
      cur.activeLibraryFolder === activeLibraryFolder &&
      (viewMode !== 'editor' || cur.activeNotebookId === activeNotebookId)
    ) {
      return;
    }
    const nextEntry = {
      viewMode,
      activeLibraryFolder,
      activeNotebookId,
    };
    const nextStack = [...stack.slice(0, curIdx + 1), nextEntry].slice(-40);
    navHistoryStackRef.current = nextStack;
    navHistoryIndexRef.current = nextStack.length - 1;
    try {
      window.history.pushState({ bestNotesNavIdx: navHistoryIndexRef.current }, '');
    } catch {
      // ignore
    }
  }, [viewMode, activeLibraryFolder, activeNotebookId]);

  // Listen to Browser Back/Forward (popstate) + Global 2-Finger Swipe (Library / Top Bar Touch & Mac Trackpad Wheel)
  useEffect(() => runAppEffect_4({ applyNavHistoryEntry, navHistoryIndexRef, navHistoryStackRef, navigateAppHistory, viewMode, workspaceRef }), [viewMode, navigateAppHistory, applyNavHistoryEntry]);

  const startRenamingNotebook = useCallback(
    (nb: Notebook, context: 'tab' | 'grid-strip' | 'grid-below' | 'list') => {
      if (isShowcaseNotebook(nb) && !isAdminUserRef.current) {
        showToast('🔒 Οι demo σημειώσεις δεν μετονομάζονται — κάνε «Αντίγραφο» για δική σου έκδοση.');
        return;
      }
      setRenamingNotebookId(nb.id);
      setRenamingNotebookContext(context);
      setRenamingTitleDraft(nb.title);
    },
    [showToast]
  );

  // DEBOUNCED LocalStorage + Real-Time Cloud Firestore Multi-Device Sync (Mac Mini <-> iPad)
  const deviceIdRef = useRef<string>(
    (() => {
      try {
        const existing = localStorage.getItem('bestnotes_device_id_v1');
        if (existing) return existing;
        const created = `dev-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        localStorage.setItem('bestnotes_device_id_v1', created);
        return created;
      } catch {
        return `dev-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      }
    })()
  );
  const lastSyncedJsonMapRef = useRef<Map<string, string>>(new Map());
  const lastSeenRemoteJsonMapRef = useRef<Map<string, string>>(new Map());
  const remoteUpdatedAtMapRef = useRef<Map<string, string>>(new Map());
  const inFlightSavesMapRef = useRef<Map<string, number>>(new Map());
  const failedSyncRetryTimersRef = useRef<Map<string, number>>(new Map());
  const lastSyncedMetaRef = useRef<{ folders: string; shapeLib: string }>({ folders: '', shapeLib: '' });
  const notebooksRef = useRef<Notebook[]>(notebooks);
  if (!(isActivelyErasingRef.current && eraserDidModifyRef.current)) {
    notebooksRef.current = notebooks;
  }
  const customFoldersRef = useRef<CustomFolderMeta[]>(customFolders);
  customFoldersRef.current = customFolders;

  const pushNotebookToCloudTracked = useCallback(
    (...args: Parameters<ReturnType<typeof createPushNotebookToCloudTracked>>) =>
      createPushNotebookToCloudTracked({ deviceIdRef, failedSyncRetryTimersRef, hasCompletedInitialCloudLoadRef, inFlightSavesMapRef, isAdminUserRef, lastSeenRemoteJsonMapRef, lastSyncedJsonMapRef, notebooksRef, publicShowcaseMetaRef, remoteDeletedIdsRef, remoteUpdatedAtMapRef, setIsDirty, setSyncStatus, showcaseFolderNameRef, showcaseMasterNotebooksRef, userEditedInSessionRef })(...args),
    []
  );

  const commitUserFoldersChange = useCallback(
    (...args: Parameters<ReturnType<typeof createCommitUserFoldersChange>>) =>
      createCommitUserFoldersChange({ currentUser, customFoldersRef, deviceIdRef, initialAuthUid, lastSyncedMetaRef, setCustomFolders, userEditedFoldersInSessionRef })(...args),
    [currentUser, initialAuthUid]
  );

  const commitRenamingNotebook = useCallback(
    (nbId: string, draftTitle: string) => {
      const trimmed = draftTitle.trim();
      setRenamingNotebookId(null);
      setRenamingNotebookContext(null);
      if (!trimmed) return;
      const existingNb = notebooksRef.current.find((nb) => nb.id === nbId);
      if (!existingNb || existingNb.title === trimmed) return;
      if (isShowcaseNotebook(existingNb) && !isAdminUserRef.current) {
        showToast('🔒 Οι demo σημειώσεις δεν μετονομάζονται — κάνε «Αντίγραφο» για δική σου έκδοση.');
        return;
      }
      const nowIso = getMonotonicIsoTimestamp(
        existingNb.updatedAt,
        remoteUpdatedAtMapRef.current.get(nbId)
      );
      const updatedNb: Notebook = { ...existingNb, title: trimmed, updatedAt: nowIso };
      userEditedInSessionRef.current.add(nbId);
      saveUserEditedSessionIds(userEditedInSessionRef.current);
      setNotebooks((prev) => prev.map((nb) => (nb.id === nbId ? updatedNb : nb)));
      if (currentUser) {
        pushNotebookToCloudTracked(currentUser.uid, updatedNb);
      }
      setIsDirty(true);
      setSyncStatus('dirty');
      showToast(`✏️ Μετονομάστηκε σε «${trimmed}»!`);
    },
    [showToast, currentUser, pushNotebookToCloudTracked]
  );

  const addTagsToNotebook = useCallback(
    (...args: Parameters<ReturnType<typeof createAddTagsToNotebook>>) =>
      createAddTagsToNotebook({ currentUser, isAdminUserRef, notebooksRef, pushNotebookToCloudTracked, remoteUpdatedAtMapRef, setIsDirty, setNotebooks, setSyncStatus, showToast, userEditedInSessionRef })(...args),
    [showToast, currentUser, pushNotebookToCloudTracked]
  );

  const removeTagFromNotebook = useCallback(
    (nbId: string, tagToRemove: string) => {
      const existingNb = notebooksRef.current.find((nb) => nb.id === nbId);
      if (!existingNb) return;
      if (isShowcaseNotebook(existingNb) && !isAdminUserRef.current) {
        showToast('🔒 Οι ετικέτες των demo σημειώσεων δεν αποθηκεύονται — κάνε «Αντίγραφο» πρώτα.');
        return;
      }
      const nextTags = (existingNb.tags || []).filter((t) => t !== tagToRemove);
      const nowIso = getMonotonicIsoTimestamp(
        existingNb.updatedAt,
        remoteUpdatedAtMapRef.current.get(nbId)
      );
      const updatedNb: Notebook = { ...existingNb, tags: nextTags, updatedAt: nowIso };
      userEditedInSessionRef.current.add(nbId);
      saveUserEditedSessionIds(userEditedInSessionRef.current);
      setNotebooks((prev) => prev.map((nb) => (nb.id === nbId ? updatedNb : nb)));
      if (currentUser) {
        pushNotebookToCloudTracked(currentUser.uid, updatedNb);
      }
      setIsDirty(true);
      setSyncStatus('dirty');
    },
    [currentUser, pushNotebookToCloudTracked]
  );

  const [isAutoTaggingNbId, setIsAutoTaggingNbId] = useState<string | null>(null);

  const autoTaggedSigSetRef = useRef<Set<string>>(new Set());

  const triggerSmartAutoTagsForNotebook = useCallback(
    (...args: Parameters<ReturnType<typeof createTriggerSmartAutoTagsForNotebook>>) =>
      createTriggerSmartAutoTagsForNotebook({ activePlan, canUseAutoTags, currentUser, isAdminUserRef, setIsAutoTaggingNbId, setIsDirty, setNotebooks, setSyncStatus, setUpgradeModalContext, showToast, userEditedInSessionRef })(...args),
    [showToast, canUseAutoTags, activePlan, currentUser]
  );

  // Automatically extract #tags for notebooks (<= 3 pages) when untagged OR when handwritten strokes are added
  useEffect(() => runAppEffect_5({ autoTaggedSigSetRef, canUseAutoTags, currentUser, hasCompletedInitialCloudLoadRef, notebooks, triggerSmartAutoTagsForNotebook, viewMode }), [notebooks, viewMode, triggerSmartAutoTagsForNotebook]);

  const getNotebookSizeBytes = useCallback((nb: Notebook): number => {
    return computeNotebookSizeBytes(nb);
  }, []);

  const formatNotebookSizeLabel = useCallback((bytes: number): string => {
    if (bytes <= 0) return '0 KB';
    if (bytes >= 1024 * 1024) {
      const mb = bytes / (1024 * 1024);
      return `${mb >= 10 ? mb.toFixed(1) : mb.toFixed(2).replace(/\.00$/, '')} MB`;
    }
    const kb = bytes / 1024;
    if (kb < 10) {
      return `${Math.max(0.5, Number(kb.toFixed(1)))} KB`;
    }
    return `${Math.round(kb)} KB`;
  }, []);

  const changeNotebookFolder = useCallback(
    (...args: Parameters<ReturnType<typeof createChangeNotebookFolder>>) =>
      createChangeNotebookFolder({ activeNotebookId, currentUser, deviceIdRef, isAdminUserRef, notebooksRef, publicShowcaseMetaRef, pushNotebookToCloudTracked, remoteUpdatedAtMapRef, setActiveNotebookId, setFolderPickerNbId, setIsDirty, setNotebooks, setOpenNotebookIds, setSyncStatus, showToast, showcaseFolderNameRef, showcaseMasterNotebooksRef, userEditedInSessionRef })(...args),
    [showToast, currentUser, pushNotebookToCloudTracked, activeNotebookId]
  );

  const startLibraryNotebookPointerDrag = useCallback(
    (e: React.PointerEvent<HTMLElement>, nb: Notebook) => {
      if (isShowcaseNotebook(nb) && !isAdminUserRef.current) return;
      if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
      if (renamingNotebookId === nb.id) return;
      const targetEl = e.target as HTMLElement | null;
      if (
        targetEl?.closest(
          'button, input, a, [data-popover-trigger], [data-popover-panel], [data-no-card-drag]'
        )
      ) {
        return;
      }
      const normSourceFolder = (nb.folder || '')
        .split('/')
        .map((s) => s.trim())
        .filter(Boolean)
        .join('/');
      libraryPointerDragRef.current = {
        nbId: nb.id,
        title: nb.title,
        coverColor: nb.coverColor,
        sourceFolder: normSourceFolder,
        isCopyMode: Boolean(e.shiftKey),
        pointerId: e.pointerId,
        pointerType: e.pointerType,
        startX: e.clientX,
        startY: e.clientY,
        currX: e.clientX,
        currY: e.clientY,
        active: false,
      };
    },
    [renamingNotebookId]
  );

  useEffect(() => runAppEffect_6({ changeNotebookFolder, confirmDeleteNotebookInLibraryRef, dragOverFolderNameRef, draggingLibraryNbIdRef, duplicateNotebookInLibraryRef, lastLibraryDragEndAtRef, libraryPointerDragRef, notebooksRef, setDragOverFolderName, setDraggingLibraryNbId, setFolderPickerNbId, setLibraryTagEditorNbId, setLibraryTouchDrag, viewMode }), [viewMode, changeNotebookFolder]);

  // 1. Real-Time Cloud Firestore Listener for Logged-In Users (syncs notebooks, folders & shapeLibrary across Mac Mini & iPad!)
  useEffect(() => runCloudFirestoreSyncEffect({ activeNotebookLiveRef, allRemotePrimaryIdsRef, currentUser, customFoldersRef, deviceIdRef, driveSyncedFolderTimesRef, driveSyncedFoldersRef, driveSyncedRecordsRef, eraserDidModifyRef, failedSyncRetryTimersRef, hasCompletedInitialCloudLoadRef, hasLoadedUserDocRef, hasReceivedCloudFoldersRef, inFlightSavesMapRef, isActivelyErasingRef, lastPushedDriveSyncJsonRef, lastSeenRemoteJsonMapRef, lastSyncedJsonMapRef, lastSyncedMetaRef, localDeletedNotebooksRef, notebooksRef, pushDriveSyncMetaToCloud, pushNotebookToCloudTracked, rejectedDriveTokensRef, remoteDeletedIdsRef, remoteDriveSyncMetaUpdatedAtRef, remoteUpdatedAtMapRef, setCloudInitialLoaded, setCustomFolders, setDeletedCloudNotebooks, setDriveAccessToken, setDriveBasePath, setDriveEmail, setDriveOfflineLinked, setDriveSyncedFolders, setDriveSyncedRecords, setLastDriveAutoSyncAt, setNotebooks, setShapeLibrary, userEditedFoldersInSessionRef, userEditedInSessionRef, RESTORED_USER_FOLDERS_PRESET, createDefaultBlankNotebooks, ensureGymnasioArnaiasSubfolders, mergeCustomFoldersNewest, repairNotebookPagesAndMetrisiMazas }), [currentUser, pushNotebookToCloudTracked, pushDriveSyncMetaToCloud]);

  // =========================================================================
  // PUBLIC SHOWCASE / DEMO FOLDER (`Σημειώσεις`) LIVE SUBSCRIPTION & ADMIN SEED
  // =========================================================================
  useEffect(() => runPublicShowcaseSyncEffect({ activeNotebookLiveRef, deviceIdRef, eraserDidModifyRef, inFlightSavesMapRef, isActivelyErasingRef, isAdminUser, isAdminUserRef, openNotebookIdsRef, publicShowcaseMetaRef, rawShowcaseDocsRef, setHasLoadedShowcaseMeta, setNotebooks, setPublicShowcaseMeta, showcaseFolderNameRef, showcaseMasterNotebooksRef }), [isAdminUser]);

  // One-time automatic Admin seed of the 8 demo notebooks into `public_showcase_notebooks`
  useEffect(() => runAppEffect_7({ cloudInitialLoaded, currentUser, deviceIdRef, hasLoadedShowcaseMeta, hasTriggeredInitialShowcaseSeedRef, isAdminUser, notebooks, publicShowcaseMeta, showToast, showcaseMasterNotebooksRef }), [isAdminUser, currentUser, cloudInitialLoaded, hasLoadedShowcaseMeta, publicShowcaseMeta, notebooks, showToast]);

  const cloudIdleSyncTimerRef = useRef<number | null>(null);
  const cloudMaxWaitSyncTimerRef = useRef<number | null>(null);

  const clearPendingCloudSyncTimers = useCallback(() => {
    if (cloudIdleSyncTimerRef.current !== null) {
      window.clearTimeout(cloudIdleSyncTimerRef.current);
      cloudIdleSyncTimerRef.current = null;
    }
    if (cloudMaxWaitSyncTimerRef.current !== null) {
      window.clearTimeout(cloudMaxWaitSyncTimerRef.current);
      cloudMaxWaitSyncTimerRef.current = null;
    }
  }, []);

  const performCloudFirestoreSyncNow = useCallback(() => {
    clearPendingCloudSyncTimers();
    if (!currentUser || !hasLoadedIndexedDbRef.current || !hasCompletedInitialCloudLoadRef.current) {
      return false;
    }
    const uid = currentUser.uid;
    let pushedAny = false;
    for (const nb of notebooksRef.current) {
      try {
        if (isShowcaseNotebook(nb) && !isAdminUserRef.current) {
          continue;
        }
        // CRITICAL MULTI-DEVICE GUARD:
        // 1) Never allow ANY notebook to be uploaded by this device unless the user
        //    has explicitly created, imported, or edited it during this active session (userEditedInSessionRef)!
        if (!userEditedInSessionRef.current.has(nb.id)) {
          continue;
        }
        // 2) Do NOT drop edited notebooks due to cross-device clock skew (updatedAt <= remoteTime):
        //    pushNotebookToCloudTracked automatically bumps updatedAt monotonically above remoteTime!
        const dataJson = serializeNotebookForFirestore(nb);
        if (lastSyncedJsonMapRef.current.get(nb.id) === dataJson) continue;
        pushNotebookToCloudTracked(uid, nb, dataJson);
        pushedAny = true;
      } catch {
        // ignore
      }
    }
    if (!pushedAny && inFlightSavesMapRef.current.size === 0) {
      setIsDirty(false);
      setSyncStatus('synced');
    }
    return pushedAny;
  }, [currentUser, pushNotebookToCloudTracked, clearPendingCloudSyncTimers]);

  // 2. Fast Local Save (IndexedDB + LocalStorage) on change + Safe Idle Debounce (10s idle / 45s max-wait) Cloud Firestore Sync
  const secondsToNextDrivePdfSyncRef = useRef<number>(120);
  const hasPendingDrivePdfSyncRef = useRef<boolean>(false);

  useEffect(() => {
    return () => {
      clearPendingCloudSyncTimers();
    };
  }, [currentUser, clearPendingCloudSyncTimers]);

  // 100% immediate flush on notebook switch or exiting editor (library view)
  const prevFlushActiveNbIdRef = useRef<string>(activeNotebookId);
  const prevFlushViewModeRef = useRef<typeof viewMode>(viewMode);
  useEffect(() => {
    const nbSwitched = prevFlushActiveNbIdRef.current !== activeNotebookId;
    const exitedEditor = prevFlushViewModeRef.current === 'editor' && viewMode !== 'editor';
    prevFlushActiveNbIdRef.current = activeNotebookId;
    prevFlushViewModeRef.current = viewMode;
    if ((nbSwitched || exitedEditor) && currentUser && hasLoadedIndexedDbRef.current) {
      saveNotebooksToLocalAndIdb(currentUser.uid, notebooksRef.current);
      performCloudFirestoreSyncNow();
    }
  }, [activeNotebookId, viewMode, currentUser, performCloudFirestoreSyncNow]);

  useEffect(() => runAppEffect_8({ cloudIdleSyncTimerRef, cloudMaxWaitSyncTimerRef, currentUser, hasCompletedInitialCloudLoadRef, hasLoadedIndexedDbRef, hasPendingDrivePdfSyncRef, isAdminUserRef, lastSyncedJsonMapRef, notebooks, performCloudFirestoreSyncNow, setIsDirty, setSyncStatus, userEditedInSessionRef }), [currentUser, notebooks, performCloudFirestoreSyncNow]);

  useEffect(() => runAppEffect_9({ commitUserFoldersChange, currentUser, customFoldersRef, driveSyncMetaPushTimerRef, inFlightSavesMapRef, lastSyncedMetaRef, notebooksRef, performCloudFirestoreSyncNow, pushDriveSyncMetaToCloud, userEditedFoldersInSessionRef, userEditedInSessionRef }), [currentUser, performCloudFirestoreSyncNow, commitUserFoldersChange, pushDriveSyncMetaToCloud]);

  // Zero-cost Dirty Sync Watchdog: runs ONLY while isDirty === true (0% CPU & 0 Firestore ops when synced)
  // Guarantees that edits surviving an iPad sleep or transient Wi-Fi drop NEVER stay stuck unsynced!
  useEffect(() => {
    if (!currentUser || !isDirty) return;
    const watchdog = window.setInterval(() => {
      if (
        typeof navigator !== 'undefined' &&
        navigator.onLine === false
      ) {
        return;
      }
      if (inFlightSavesMapRef.current.size === 0) {
        performCloudFirestoreSyncNow();
      }
    }, 30000);
    return () => {
      window.clearInterval(watchdog);
    };
  }, [currentUser, isDirty, performCloudFirestoreSyncNow]);

  // 3. Persist customFolders & shapeLibrary to LocalStorage + IndexedDB + Cloud Firestore
  useEffect(() => {
    if (!currentUser) return;
    const uid = currentUser.uid;
    const foldersStr = JSON.stringify(customFolders);
    const shapeLibStr = JSON.stringify(shapeLibrary);
    saveCustomFoldersToLocalAndIdb(uid, customFolders);
    if (!hasCompletedInitialCloudLoadRef.current || !hasLoadedUserDocRef.current) return;
    const foldersNeedPush =
      userEditedFoldersInSessionRef.current && foldersStr !== lastSyncedMetaRef.current.folders;
    const shapeLibNeedsPush = shapeLibStr !== lastSyncedMetaRef.current.shapeLib;
    if (!foldersNeedPush && !shapeLibNeedsPush) {
      return;
    }
    const nowIso = new Date().toISOString();
    if (foldersNeedPush) {
      saveCustomFoldersToLocalAndIdb(uid, customFolders, nowIso);
    }
    const timer = window.setTimeout(() => {
      const payload: Record<string, any> = {
        updatedAt: nowIso,
        deviceId: deviceIdRef.current,
      };
      if (foldersNeedPush && foldersStr.length < 900000) {
        lastSyncedMetaRef.current.folders = foldersStr;
        payload.customFoldersJson = foldersStr;
        payload.foldersUpdatedAt = nowIso;
        void setDoc(
          doc(db, 'users', uid, 'notebooks', 'folders_meta_v1'),
          {
            id: 'folders_meta_v1',
            title: '__FOLDERS_META__',
            updatedAt: nowIso,
            dataJson: foldersStr,
            deleted: false,
            deviceId: deviceIdRef.current,
          },
          { merge: true }
        ).catch(() => {});
      }
      if (shapeLibNeedsPush && shapeLibStr.length < 900000) {
        lastSyncedMetaRef.current.shapeLib = shapeLibStr;
        payload.shapeLibraryJson = shapeLibStr;
      }
      void setDoc(doc(db, 'users', uid), payload, { merge: true }).catch(() => {});
    }, 150);
    return () => window.clearTimeout(timer);
  }, [currentUser, customFolders, shapeLibrary]);

  // 4. Automatic Background Optimizer for any legacy unoptimized >300KB PNGs already inside notebooks
  // CRITICAL: Never bump updatedAt on automatic background optimization so a 2nd device opened hours later never looks newly edited!
  const checkedLegacyImgIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => runAppEffect_10({ checkedLegacyImgIdsRef, currentUser, hasCompletedInitialCloudLoadRef, notebooks, setNotebooks }), [notebooks, currentUser]);

  const performDrivePdfSync = useCallback(
    (...args: Parameters<ReturnType<typeof createPerformDrivePdfSync>>) =>
      createPerformDrivePdfSync({ activeLibraryFolder, activeNotebook, activePage, activePlan, canUseGoogleDriveSyncRef, currentUser, driveAccessToken, driveBasePath, driveEmail, driveNeedsFullScopeConsentRef, hasPendingDrivePdfSyncRef, invalidateDriveToken, isNotebookDriveSynced, isSimulating, markNotebookDriveSynced, notebooks, performCloudFirestoreSyncNow, pushDriveSyncMetaToCloud, rejectedDriveTokensRef, rulersByPageId, saveDriveCredentials, secondsToNextDrivePdfSyncRef, setActiveDriveUploadingNbId, setDriveSyncProgressText, setIsDirty, setLastDriveAutoSyncAt, setLastDrivePdfLink, setSecondsToNextSync, setSyncStatus, setUpgradeModalContext, showToast, simCanvasRef, simCircuitSwitchClosed, simFlowDirection, simShowDarkWireTrack, simShowElectrons, viewMode })(...args),
    [
      currentUser,
      driveAccessToken,
      driveEmail,
      driveBasePath,
      activeNotebook,
      viewMode,
      activeLibraryFolder,
      notebooks,
      isNotebookDriveSynced,
      markNotebookDriveSynced,
      pushDriveSyncMetaToCloud,
      pushNotebookToCloudTracked,
      saveDriveCredentials,
      invalidateDriveToken,
      showToast,
    ]
  );

  const performAllNotebooksDrivePdfSync = useCallback(
    (...args: Parameters<ReturnType<typeof createPerformAllNotebooksDrivePdfSync>>) =>
      createPerformAllNotebooksDrivePdfSync({ activeLibraryFolder, activeNotebook, activePage, activePlan, canUseGoogleDriveSyncRef, currentUser, driveAccessToken, driveBasePath, driveEmail, driveNeedsFullScopeConsentRef, hasPendingDrivePdfSyncRef, invalidateDriveToken, isAdminUserRef, isNotebookDriveSynced, isSimulating, markNotebookDriveSynced, notebooks, performCloudFirestoreSyncNow, pushDriveSyncMetaToCloud, rejectedDriveTokensRef, rulersByPageId, saveDriveCredentials, secondsToNextDrivePdfSyncRef, setActiveDriveUploadingNbId, setDriveSyncProgressText, setDriveSyncingAll, setIsDirty, setLastDriveAutoSyncAt, setLastDrivePdfLink, setSecondsToNextSync, setSyncStatus, setUpgradeModalContext, showToast, simCircuitSwitchClosed, simFlowDirection, simShowDarkWireTrack, simShowElectrons, viewMode })(...args),
    [
      driveAccessToken,
      driveEmail,
      driveBasePath,
      currentUser?.email,
      notebooks,
      isNotebookDriveSynced,
      markNotebookDriveSynced,
      pushDriveSyncMetaToCloud,
      activeNotebook.id,
      viewMode,
      activeLibraryFolder,
      saveDriveCredentials,
      invalidateDriveToken,
      showToast,
    ]
  );

  // Sync a specific Library Folder, ALL its subfolders (even empty ones), and ALL notebooks inside them to Google Drive
  // Persists checkpoint in localStorage so if the user refreshes mid-sync, it resumes automatically without re-clicking!
  const handleSyncFolderTreeToGoogleDrive = useCallback(
    (...args: Parameters<ReturnType<typeof createSyncFolderTreeToGoogleDrive>>) =>
      createSyncFolderTreeToGoogleDrive({ activeNotebook, activePage, activePlan, canUseGoogleDriveSyncRef, currentUser, customFolders, driveAccessToken, driveBasePath, driveEmail, driveNeedsFullScopeConsentRef, driveSyncedFoldersRef, driveSyncingAll, invalidateDriveToken, isNotebookDriveSynced, isSimulating, lastSyncedJsonMapRef, markFolderDriveSynced, markNotebookDriveSynced, notebooks, pushDriveSyncMetaToCloud, pushNotebookToCloudTracked, rejectedDriveTokensRef, rulersByPageId, saveDriveCredentials, setActiveDriveUploadingNbId, setDriveOfflineLinked, setDriveSyncProgressText, setLastDriveAutoSyncAt, setLastDrivePdfLink, setSyncStatus, setSyncingDriveFolderPath, setUpgradeModalContext, showToast, simCanvasRef, simCircuitSwitchClosed, simFlowDirection, simShowDarkWireTrack, simShowElectrons, syncingDriveFolderPath })(...args),
    [
      syncingDriveFolderPath,
      driveSyncingAll,
      driveAccessToken,
      driveEmail,
      driveBasePath,
      currentUser,
      customFolders,
      notebooks,
      isNotebookDriveSynced,
      markFolderDriveSynced,
      markNotebookDriveSynced,
      pushDriveSyncMetaToCloud,
      activeNotebook.id,
      activePage?.id,
      rulersByPageId,
      isSimulating,
      simCircuitSwitchClosed,
      simShowElectrons,
      simFlowDirection,
      simShowDarkWireTrack,
      pushNotebookToCloudTracked,
      saveDriveCredentials,
      invalidateDriveToken,
      showToast,
    ]
  );

  // Automatically resume an in-progress folder Google Drive sync if the page was refreshed mid-sync!
  useEffect(() => runAppEffect_11({ cloudInitialLoaded, currentUser, driveAccessToken, handleSyncFolderTreeToGoogleDrive, hasLoadedIndexedDbRef, hasResumedPendingFolderSyncRef, notebooks, setSyncingDriveFolderPath }), [
    driveAccessToken,
    currentUser,
    cloudInitialLoaded,
    notebooks.length,
    customFolders.length,
    handleSyncFolderTreeToGoogleDrive,
  ]);

  // Automatically sync user school class folders (e.g. Γ2) once per session as soon as a valid v3 Drive token is available!
  useEffect(() => {
    if (!driveAccessToken || !currentUser || hasAutoSyncedSchoolFoldersRef.current) return;
    if (syncingDriveFolderPath) return;
    const timer = window.setTimeout(() => {
      if (hasAutoSyncedSchoolFoldersRef.current || !driveAccessToken) return;
      hasAutoSyncedSchoolFoldersRef.current = true;
      void performDrivePdfSync(false, driveAccessToken, undefined, true);
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [driveAccessToken, currentUser, syncingDriveFolderPath, performDrivePdfSync]);

  const [pendingShareFile, setPendingShareFile] = useState<{ file: File; title: string } | null>(null);
  const [pendingDeletePage, setPendingDeletePage] = useState<PendingDeletePageInfo | null>(null);
  const deletedPageRestoreMapRef = useRef<Map<string, { pageIndex: number; page: NotePage }>>(new Map());
  const [shareMenuTarget, setShareMenuTarget] = useState<{
    notebookId: string;
    x: number;
    y: number;
    openUpward: boolean;
    mode?: 'download' | 'library-gear';
    showMoveTree?: boolean;
    showCopyTree?: boolean;
  } | null>(null);

  const toggleDownloadMenuForButton = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>, notebookId: string) => {
      e.stopPropagation();
      const rect = e.currentTarget.getBoundingClientRect();
      setShareMenuTarget((prev) => {
        if (prev?.notebookId === notebookId && prev?.mode !== 'library-gear') return null;
        const menuW = 224;
        const clampedX = Math.max(12, Math.min(window.innerWidth - menuW - 12, rect.right - menuW));
        const openUpward = rect.bottom + 140 > window.innerHeight && rect.top > 140;
        const anchorY = openUpward ? rect.top - 8 : rect.bottom + 8;
        return {
          notebookId,
          x: Math.round(clampedX),
          y: Math.round(anchorY),
          openUpward,
          mode: 'download',
        };
      });
    },
    []
  );

  const toggleLibraryGearMenuForButton = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>, notebookId: string) => {
      e.stopPropagation();
      const rect = e.currentTarget.getBoundingClientRect();
      setShareMenuTarget((prev) => {
        if (prev?.notebookId === notebookId && prev?.mode === 'library-gear') return null;
        const menuW = 248;
        const clampedX = Math.max(12, Math.min(window.innerWidth - menuW - 12, rect.right - menuW));
        const openUpward = rect.bottom + 290 > window.innerHeight && rect.top > 260;
        const anchorY = openUpward ? rect.top - 8 : rect.bottom + 8;
        return {
          notebookId,
          x: Math.round(clampedX),
          y: Math.round(anchorY),
          openUpward,
          mode: 'library-gear',
          showMoveTree: false,
          showCopyTree: false,
        };
      });
    },
    []
  );

  const handleDownloadActiveNotebookPdf = useCallback(
    (...args: Parameters<ReturnType<typeof createHandleDownloadActiveNotebookPdf>>) =>
      createHandleDownloadActiveNotebookPdf({ activeNotebook, activePage, isSimulating, rulersByPageId, showToast, simCanvasRef, simCircuitSwitchClosed, simFlowDirection, simShowDarkWireTrack, simShowElectrons })(...args),
    [
      activeNotebook,
      activePage.id,
      rulersByPageId,
      isSimulating,
      simCircuitSwitchClosed,
      simShowElectrons,
      simFlowDirection,
      simShowDarkWireTrack,
      showToast,
    ]
  );

  const handleExportBestnotesFile = useCallback(
    async (targetNotebook?: Notebook) => {
      const nb = targetNotebook ?? activeNotebook;
      try {
        await exportBestnotesFile(nb);
        showToast(`💾 Αποθηκεύτηκε τοπικά το αρχείο «${nb.title}.bestnotes»!`);
      } catch (err: any) {
        showToast(`❌ Σφάλμα αποθήκευσης .bestnotes: ${err?.message || 'Άγνωστο σφάλμα'}`);
      }
    },
    [activeNotebook, showToast]
  );

  const handleShareBestnotesFile = useCallback(
    async (targetNotebook?: Notebook) => {
      const nb = targetNotebook ?? activeNotebook;
      try {
        const { blob, fileName } = await createBestnotesFileBlob(nb);
        const bnFile = new File([blob], fileName, {
          type: 'application/json',
          lastModified: Date.now(),
        });
        const nav = navigator as Navigator & {
          canShare?: (data?: ShareData) => boolean;
          share?: (data?: ShareData) => Promise<void>;
        };
        if (typeof nav.share === 'function') {
          const canShareFiles =
            typeof nav.canShare === 'function' ? nav.canShare({ files: [bnFile] }) : true;
          if (canShareFiles) {
            try {
              await nav.share({ files: [bnFile] });
              showToast(`✅ Κοινοποιήθηκε το πρωτότυπο «${fileName}»!`);
              return;
            } catch (shareErr: any) {
              if (shareErr?.name === 'AbortError') {
                setStatusBanner(null);
                return;
              }
            }
          }
        }
        await exportBestnotesFile(nb);
        showToast(`💾 Αποθηκεύτηκε τοπικά το αρχείο «${fileName}»!`);
      } catch (err: any) {
        showToast(`❌ Σφάλμα κοινοποίησης .bestnotes: ${err?.message || 'Άγνωστο σφάλμα'}`);
      }
    },
    [activeNotebook, showToast]
  );

  // Auto-provision the "Η Δημιουργία Ηφαιστείου" (Page 3 of the PDF) notebook in the user's library
  // ONLY for logged-in accounts that already have "Ο κύκλος του νερού" (NEVER for Guests or empty new accounts!)
  useEffect(() => runAppEffect_12({ allRemotePrimaryIdsRef, currentUser, deletedCloudNotebooks, hasCompletedInitialCloudLoadRef, hasLoadedIndexedDbRef, notebooks, notebooksRef, pushNotebookToCloudTracked, setNotebooks }), [notebooks, deletedCloudNotebooks, currentUser, cloudInitialLoaded, pushNotebookToCloudTracked]);

  // Auto-provision the 3 Science Infographic Notebooks ("Η Φωτοσύνθεση", "Τα Οξέα", "Οι Βάσεις")
  // ONLY for logged-in accounts that already have "Ο κύκλος του νερού" (NEVER for Guests or empty new accounts!)
  useEffect(() => runAppEffect_13({ allRemotePrimaryIdsRef, currentUser, deletedCloudNotebooks, hasCompletedInitialCloudLoadRef, hasLoadedIndexedDbRef, notebooks, notebooksRef, pushNotebookToCloudTracked, setNotebooks }), [notebooks, deletedCloudNotebooks, currentUser, cloudInitialLoaded, pushNotebookToCloudTracked]);

  const handleDownloadLivePdfHtml = useCallback(async () => {
    if (!canUseLiveBroadcast) {
      setUpgradeModalContext({
        reason: 'live_broadcast',
        featureLabel: 'Live PDF',
        currentValue: activePlan?.name || 'Επισκέπτης',
        limitValue: 'PLUS / ULTRA',
      });
      return;
    }
    try {
      showToast(`🎬 Δημιουργία Διαδραστικού Live PDF «${activeNotebook.title}.live.html»...`);
      const blob = await exportNotebookToLivePdfHtml(activeNotebook);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const safeTitle = (activeNotebook.title || 'Σημείωση').replace(/[\\/:*?"<>|]/g, '_').trim();
      a.href = url;
      a.download = `${safeTitle}.live.html`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      showToast(`📥 Κατέβηκε το Διαδραστικό Live PDF «${safeTitle}.live.html»!`);
    } catch (err: any) {
      showToast(`❌ Σφάλμα εξαγωγής Live PDF: ${err?.message || 'Άγνωστο σφάλμα'}`);
    }
  }, [activeNotebook, showToast]);

  const handleShareNotebookPdf = useCallback(
    (...args: Parameters<ReturnType<typeof createHandleShareNotebookPdf>>) =>
      createHandleShareNotebookPdf({ activeNotebook, activePage, isSimulating, rulersByPageId, setPendingShareFile, setStatusBanner, showToast, simCanvasRef, simCircuitSwitchClosed, simFlowDirection, simShowDarkWireTrack, simShowElectrons })(...args),
    [activeNotebook, showToast]
  );

  // 2-minute (120s) Google Drive PDF Auto-Sync loop (Cloud Firestore sync is handled by the 10s idle / 45s max-wait debounce + immediate lifecycle flushes)
  useEffect(() => runAppEffect_14({ canUseGoogleDriveSyncRef, driveAccessToken, driveAutoSyncIntervalMin, driveOfflineLinked, getCurrentSmartDriveSyncSlotKey, hasPendingDrivePdfSyncRef, lastDriveAutoSyncAt, lastDriveScheduledSlotRef, notebooks, performAllNotebooksDrivePdfSync, performDrivePdfSync, secondsToNextDrivePdfSyncRef }), [
    driveAccessToken,
    driveAutoSyncIntervalMin,
    lastDriveAutoSyncAt,
    notebooks.length,
    performDrivePdfSync,
    performAllNotebooksDrivePdfSync,
  ]);

  // Close any open floating popover/panel or modal (Color, Width, Layers, Shape Library, Thumbnails, Math, Settings, User Profile) when clicking/tapping anywhere outside it
  useEffect(() => runAppEffect_15({ folderPickerNbId, libraryTagEditorNbId, openLassoOcrMenu, setActiveAngleEditor, setFolderPickerNbId, setLibraryTagEditorNbId, setOpenLassoOcrMenu, setShareMenuTarget, setShowColorPopover, setShowFillTransPopover, setShowMathModal, setShowPixelSizeDropdown, setShowSettingsModal, setShowShapeLibraryPanel, setShowTagsPopover, setShowThumbnailsModal, setShowUserDropdown, setShowWidthPopover, shareMenuTarget, showColorPopover, showFillTransPopover, showMathModal, showPixelSizeDropdown, showSettingsModal, showShapeLibraryPanel, showTagsPopover, showThumbnailsModal, showUserDropdown, showWidthPopover }), [
    showWidthPopover,
    showColorPopover,
    showFillTransPopover,
    showShapeLibraryPanel,
    showThumbnailsModal,
    showMathModal,
    showSettingsModal,
    showUserDropdown,
    showTagsPopover,
    openLassoOcrMenu,
    showPixelSizeDropdown,
    libraryTagEditorNbId,
    folderPickerNbId,
    shareMenuTarget,
  ]);

  // NATIVE iPAD APP VIEWPORT LOCK:
  // Ensures the top navigation bar & toolbars NEVER scroll away, bounce, or zoom like a webpage
  // (even when 2-finger pinching outside the canvas or when the iPad virtual keyboard opens).
  useEffect(() => runAppEffect_16({ panRef, paperTransformElRef, setZoom, workspaceRef, zoomRef }), []);

  const clonePageFast = useCallback(
    (...args: Parameters<ReturnType<typeof createClonePageFast>>) =>
      createClonePageFast({  })(...args),
    []
  );

  const MAX_UNDO_STACK_SIZE = 80;
  const suppressNextUndoRecordRef = useRef<boolean>(false);
  const withSuppressedUndo = useCallback(<T,>(fn: () => T): T => {
    const prev = suppressNextUndoRecordRef.current;
    suppressNextUndoRecordRef.current = true;
    try {
      return fn();
    } finally {
      suppressNextUndoRecordRef.current = prev;
    }
  }, []);
  const textEditUndoRecordedForIdRef = useRef<string | null>(null);
  const undoStackRef = useRef<NotePage[]>(undoStack);
  const redoStackRef = useRef<NotePage[]>(redoStack);

  const isSamePageStateForUndo = useCallback(
    (...args: Parameters<ReturnType<typeof createIsSamePageStateForUndo>>) =>
      createIsSamePageStateForUndo({  })(...args),
    []
  );

  const pushUndoSnapshot = useCallback(
    (pageSnap: NotePage, alreadyCloned = false) => {
      const snap = alreadyCloned ? pageSnap : clonePageFast(pageSnap);
      const curStack = undoStackRef.current;
      if (
        curStack.length > 0 &&
        isSamePageStateForUndo(curStack[curStack.length - 1], snap)
      ) {
        return;
      }
      const nextU = [...curStack.slice(-(MAX_UNDO_STACK_SIZE - 1)), snap];
      undoStackRef.current = nextU;
      setUndoStack(nextU);
      redoStackRef.current = [];
      setRedoStack([]);
    },
    [clonePageFast, isSamePageStateForUndo]
  );

  const syncRuntimeSimStateToRestoredPage = useCallback((restoredPage: NotePage) => {
    const validCircuits = (restoredPage.circuitSims || []).filter(
      (cs) => cs && Array.isArray(cs.strokeIds) && cs.strokeIds.length > 0
    );
    if (validCircuits.length === 0) {
      setIsSimulating(false);
    } else {
      const activeCs =
        validCircuits.find((cs) => cs.id === restoredPage.activeCircuitSimId) || validCircuits[0];
      if (activeCs) {
        setSimCircuitSwitchClosed(Boolean(activeCs.switchClosed));
      }
    }
    const validSprings = restoredPage.springSims || [];
    if (validSprings.length === 0) {
      setIsSpringSimulating(false);
    }
    forceSimAnimRef.current = null;
    setForceSimAnim(null);
    const validForces = restoredPage.forceSims || [];
    const nextPendMap: typeof pendulumPhysRef.current = {};
    for (const fs of validForces) {
      if (fs.mode === 'pendulum') {
        nextPendMap[fs.id] = {
          ang: fs.pendulumAngleRad ?? 0,
          av: 0,
          lastTime: performance.now(),
          maxAngleRad: fs.pendulumMaxAngleRad,
          trajectory: [],
        };
      }
    }
    pendulumPhysRef.current = nextPendMap;
    staticPageRenderCacheRef.current.delete(restoredPage.id);
    queueMicrotask(() => renderStaticSceneRef.current?.());
  }, []);

  const simDragCommitRafRef = useRef<number | null>(null);
  const flushPendingSimDragCommit = useCallback(() => {
    if (simDragCommitRafRef.current !== null) {
      window.cancelAnimationFrame(simDragCommitRafRef.current);
      simDragCommitRafRef.current = null;
      setNotebooks(notebooksRef.current);
    }
  }, []);

  const updateActivePage = useCallback(
    (...args: Parameters<ReturnType<typeof createUpdateActivePage>>) =>
      createUpdateActivePage({ activeDrawingPageIndexRef, activeNotebookLiveRef, activePageIndexLiveRef, clonePageFast, draggingAtomHandleRef, draggingForceHandleRef, draggingSpringAmpHandleRef, draggingSpringGraphRef, draggingSpringGraphResizeRef, draggingSpringMassRef, isDrawingRef, isSamePageStateForUndo, notebooksRef, pushUndoSnapshot, remoteUpdatedAtMapRef, setIsDirty, setNotebooks, setSyncStatus, simDragCommitRafRef, suppressNextUndoRecordRef, userEditedInSessionRef })(...args),
    [activeNotebook.id, activePageIndex, clonePageFast, isSamePageStateForUndo, pushUndoSnapshot]
  );

  // Heat & Thermodynamics Interactive Simulation Hook
  const heatSim = useHeatSimulation(activePage, updateActivePage);
  const heatSimLiveRef = useRef(heatSim);
  heatSimLiveRef.current = heatSim;
  const heatSimLastFrameRef = useRef<number | null>(null);
  const lastHeatIdleSigRef = useRef<string>('');
  const wakeSimCanvasImplRef = useRef<(() => void) | null>(null);
  const wakeSimCanvas = useCallback(() => {
    lastHeatIdleSigRef.current = '';
    wakeSimCanvasImplRef.current?.();
  }, []);

  /**
   * Centralized Tab & Simulation Resource Manager:
   * - Immediately pauses ALL simulations (Circuits, Heat, Springs, Pendulums, Atoms, Stopwatches)
   *   when switching tabs, closing a tab, or leaving the editor.
   * - Evicts 2x Retina canvas backing stores, offscreen blur caches, decoded image bitmaps, and PDF proxies
   *   for closed or inactive notebooks so 100% of CPU/GPU/VRAM is dedicated ONLY to the current active tab!
   */
  const pauseAndReleaseSimulations = useCallback(
    (...args: Parameters<ReturnType<typeof createPauseAndReleaseSimulations>>) =>
      createPauseAndReleaseSimulations({ activeCanvasMapRef, activeNotebook, activeNotebookId, activeNotebookLiveRef, atomReactionAnimRef, forceSimAnimRef, heatSimLastFrameRef, heatSimLiveRef, imageElementsCacheRef, mol3DAutoYawRef, notebooksRef, openNotebookIds, overCanvasDirtyMapRef, overTextCanvasMapRef, pendulumPhysRef, setAtomReactionAnim, setCircuitAlignFlashStart, setCircuitProposal, setForceSimAnim, setHeatStopwatchRunning, setHookeLineAnim, setIsSimulating, setIsSpringPaused, setIsSpringSimulating, setNotebooks, setPendulumStopwatchRunning, setShowHeatStopwatch, setShowPendulumStopwatch, setShowPeriodicTableModal, setSpringPhaseShiftAnim, setSpringSettleAnim, springSettleAnimRef, staticCanvasMapRef, staticPageRenderCacheRef })(...args),
    [activeNotebookId, activeNotebook.id, openNotebookIds]
  );
  pauseAndReleaseSimulationsRef.current = pauseAndReleaseSimulations;

  if (IS_SIM_BENCH_ENABLED) {
    const liveH = heatSim.getLiveSim ? heatSim.getLiveSim() : heatSim.activeHeatSim;
    recordBenchAppRender({
      cachedPages: staticCanvasMapRef.current.size,
      openTabs: openNotebookIds.length,
      activeNotebookId: activeNotebook.id,
      viewMode,
      isSimulating,
      heatRunning: Boolean(liveH?.isRunning),
    });
  }

  useEffect(() => {
    if (!IS_SIM_BENCH_ENABLED) return;
    const iv = window.setInterval(() => {
      const liveH = heatSimLiveRef.current.getLiveSim
        ? heatSimLiveRef.current.getLiveSim()
        : heatSimLiveRef.current.activeHeatSim;
      updateBenchAppMeta({
        cachedPages: staticPageRenderCacheRef.current.size,
        openTabs: openNotebookIds.length,
        activeNotebookId: activeNotebook.id,
        viewMode,
        isSimulating,
        heatRunning: Boolean(liveH?.isRunning),
      });
    }, 300);
    return () => window.clearInterval(iv);
  }, [openNotebookIds.length, activeNotebook.id, viewMode, isSimulating]);

  useEffect(() => runSimBenchmarkEffect({ activeDrawingPageIndexRef, activeNotebook, activeNotebookId, handleCreateNewNoteTab, heatSimLiveRef, openNotebookIds, pauseAndReleaseSimulationsRef, setActiveNotebookId, setActivePageIndex, setHeatStopwatchRunning, setIsSimulating, setNotebooks, setOpenNotebookIds, setShowHeatStopwatch, setSimCircuitSwitchClosed, setViewMode, wakeSimCanvas }));

  // When switching tool to drawing tools (pen, pencil, highlighter, eraser), deselect any simulation object bounding box
  // and ensure fillStyle is reset to 'none' so normal handwriting is never filled!
  const prevActiveToolForSimRef = useRef<ToolType>(activeTool);
  useEffect(() => {
    if (prevActiveToolForSimRef.current !== activeTool) {
      prevActiveToolForSimRef.current = activeTool;
      if (activeTool === 'pen' || activeTool === 'pencil' || activeTool === 'highlighter') {
        if (fillStyle !== 'none') {
          setFillStyle('none');
        }
      }
      if (activeTool === 'pen' || activeTool === 'pencil' || activeTool === 'highlighter' || activeTool === 'eraser') {
        if (heatSim.activeHeatSim?.selectedObjectId || (heatSim.activeHeatSim?.selectedObjectIds && heatSim.activeHeatSim.selectedObjectIds.length > 0)) {
          heatSim.updateActiveHeatSim((prev) => ({
            ...prev,
            selectedObjectId: null,
            selectedObjectIds: [],
          }));
        }
      }
    }
  }, [activeTool, fillStyle, heatSim.activeHeatSim?.selectedObjectId, heatSim.activeHeatSim?.selectedObjectIds, heatSim.updateActiveHeatSim]);

  // Clear undo/redo stacks when switching between notebooks so a snapshot from Notebook A never applies to Notebook B
  useEffect(() => {
    setUndoStack([]);
    undoStackRef.current = [];
    setRedoStack([]);
    redoStackRef.current = [];
    deletedPageRestoreMapRef.current.clear();
    setPendingDeletePage(null);
    textEditUndoRecordedForIdRef.current = null;
  }, [activeNotebook.id]);

  const handleUndo = useCallback(
    (...args: Parameters<ReturnType<typeof createHandleUndo>>) =>
      createHandleUndo({ MAX_UNDO_STACK_SIZE, activeDrawingPageIndexRef, activeNotebook, activeNotebookLiveRef, activePage, activePageIndex, activePageIndexLiveRef, applyPaperTransformDirect, circuitProposal, clonePageFast, deletedPageRestoreMapRef, draggingProposalCornerRef, flushPendingSimDragCommit, isCleanProjectorMode, isDrawingRef, isSamePageStateForUndo, notebooksRef, proposalOverlayHitRef, redoStackRef, remoteUpdatedAtMapRef, renderStaticSceneRef, setActiveNodeStrokeId, setActivePageIndex, setCircuitProposal, setEditingTextId, setImageCropMode, setIsDirty, setIsSimulating, setNotebooks, setRedoStack, setSelectedImageId, setSelectedImageIds, setSelectedLassoTextIds, setSelectedStrokeIds, setSelectedTextId, setSimCircuitSwitchClosed, setSyncStatus, setUndoStack, showToast, staticPageRenderCacheRef, suppressNextUndoRecordRef, syncRuntimeSimStateToRestoredPage, textEditUndoRecordedForIdRef, totalDocumentHeightRef, undoStackRef, updateActivePage, userEditedInSessionRef, zoomRef, PAGE_GAP })(...args),
    [
    activeNotebook,
    activePageIndex,
    activePage,
    circuitProposal,
    clonePageFast,
    flushPendingSimDragCommit,
    isSamePageStateForUndo,
    showToast,
    syncRuntimeSimStateToRestoredPage,
    updateActivePage,
  ]
  );

  const handleRedo = useCallback(
    (...args: Parameters<ReturnType<typeof createHandleRedo>>) =>
      createHandleRedo({ MAX_UNDO_STACK_SIZE, activeDrawingPageIndexRef, activeNotebook, activeNotebookLiveRef, activePage, activePageIndex, activePageIndexLiveRef, clonePageFast, deletedPageRestoreMapRef, flushPendingSimDragCommit, isDrawingRef, isSamePageStateForUndo, notebooksRef, redoStackRef, remoteUpdatedAtMapRef, setActiveNodeStrokeId, setActivePageIndex, setEditingTextId, setImageCropMode, setIsDirty, setNotebooks, setRedoStack, setSelectedImageId, setSelectedImageIds, setSelectedLassoTextIds, setSelectedStrokeIds, setSelectedTextId, setSyncStatus, setUndoStack, showToast, suppressNextUndoRecordRef, syncRuntimeSimStateToRestoredPage, textEditUndoRecordedForIdRef, undoStackRef, userEditedInSessionRef })(...args),
    [
    activeNotebook,
    activePageIndex,
    activePage,
    clonePageFast,
    flushPendingSimDragCommit,
    isSamePageStateForUndo,
    showToast,
    syncRuntimeSimStateToRestoredPage,
  ]
  );

  // Always-fresh refs for Undo/Redo so the global capture-phase Cmd/Ctrl+Z listener never detaches or stales
  const handleUndoRef = useRef(handleUndo);
  handleUndoRef.current = handleUndo;
  const handleRedoRef = useRef(handleRedo);
  handleRedoRef.current = handleRedo;

  useEffect(() => runAppEffect_17({ handleRedoRef, handleUndoRef, showMathModal, viewMode }), [viewMode, showMathModal]);

  const getNextPageZOrder = (page: NotePage): number => {
    const imgCount = (page.images || []).length;
    const strokeCount = (page.strokes || []).length;
    let maxZ = imgCount + strokeCount;
    for (const im of page.images || []) {
      if (im.zOrder !== undefined && im.zOrder > maxZ) maxZ = im.zOrder;
    }
    for (const st of page.strokes || []) {
      if (st.zOrder !== undefined && st.zOrder > maxZ) maxZ = st.zOrder;
    }
    return maxZ + 1;
  };

  const getStrokeSamplePoints = (s: StrokeObject): { x: number; y: number }[] => {
    if (
      (s.shapeType === 'sine' || s.shapeType === 'cosine') &&
      s.points.length >= 2 &&
      s.points.length <= 3 &&
      s.points[0]?.outDx === undefined
    ) {
      return ensureWaveBezierPoints(s);
    }
    if ((s.shapeType === 'ellipse' || s.shapeType === 'circle') && s.points.length === 4) {
      const [p0, p1, p2, p3] = s.points;
      const cx = (p0.x + p1.x + p2.x + p3.x) / 4;
      const cy = (p0.y + p1.y + p2.y + p3.y) / 4;
      const v0x = p0.x - cx,
        v0y = p0.y - cy;
      const v1x = p1.x - cx,
        v1y = p1.y - cy;
      const v2x = p2.x - cx,
        v2y = p2.y - cy;
      const v3x = p3.x - cx,
        v3y = p3.y - cy;
      return [
        { x: cx + v0x + v1x, y: cy + v0y + v1y },
        { x: cx + v0x + v3x, y: cy + v0y + v3y },
        { x: cx + v2x + v1x, y: cy + v2y + v1y },
        { x: cx + v2x + v3x, y: cy + v2y + v3y },
      ];
    }
    return s.points;
  };

  // Spring, Resistor, 3D Shapes, Oscillation Wave-Axes, and Math Graph Diagrams use Lasso / Custom Guide Handles (no raw endpoint Nodes!)
  const isShapeWithoutNodes = (...args: Parameters<ReturnType<typeof createIsShapeWithoutNodes>>) =>
    createIsShapeWithoutNodes({  })(...args);

  // Always return a valid, sorted keyNodeIndices list for a freehand stroke that is GUARANTEED
  // to stay within [0, n - 1] and ALWAYS include BOTH endpoints (0 and n - 1) even if saved keyNodeIndices became stale!
  const getValidFreehandKeyNodeIndices = (s: StrokeObject): number[] => {
    const n = s.points.length;
    if (n === 0) return [];
    if (n === 1) return [0];
    if (n === 2) return [0, 1];
    const raw = s.keyNodeIndices;
    if (raw && raw.length >= 2) {
      const valid = raw.filter((idx) => idx >= 0 && idx < n);
      if (valid.length >= 2) {
        const out = Array.from(new Set(valid)).sort((a, b) => a - b);
        if (out[0] !== 0) out.unshift(0);
        if (out[out.length - 1] !== n - 1) out.push(n - 1);
        return out;
      }
    }
    return computeFreehandKeyNodeIndices(s.points);
  };

  // Returns true ONLY if the given node can actually be deleted (never on endpoints of an open line/curve or minimum-vertex polygons!)
  const canDeleteStrokeNode = (...args: Parameters<ReturnType<typeof createCanDeleteStrokeNode>>) =>
    createCanDeleteStrokeNode({ getValidFreehandKeyNodeIndices })(...args);

  const strokeBoundsCacheRef = useRef(
    new WeakMap<
      StrokeObject,
      {
        ptsRef: StrokeObject['points'];
        ptsLen: number;
        width: number;
        arrowStart?: boolean;
        arrowEnd?: boolean;
        shapeType?: string;
        bounds: { minX: number; minY: number; maxX: number; maxY: number };
      }
    >()
  );

  const getStrokeBounds = (...args: Parameters<ReturnType<typeof createGetStrokeBounds>>) =>
    createGetStrokeBounds({ getStrokeSamplePoints, strokeBoundsCacheRef })(...args);

  const isPointNearSegment = (
    pt: { x: number; y: number },
    a: { x: number; y: number },
    c: { x: number; y: number },
    tol: number
  ): boolean => {
    const vx = c.x - a.x;
    const vy = c.y - a.y;
    const lenSq = vx * vx + vy * vy;
    const t = lenSq > 0.001 ? Math.max(0, Math.min(1, ((pt.x - a.x) * vx + (pt.y - a.y) * vy) / lenSq)) : 0;
    const projX = a.x + t * vx;
    const projY = a.y + t * vy;
    return Math.hypot(pt.x - projX, pt.y - projY) < tol;
  };

  const isPointNearStroke = (...args: Parameters<ReturnType<typeof createIsPointNearStroke>>) =>
    createIsPointNearStroke({ getStrokeBounds, isPointNearSegment })(...args);

  const textMeasureCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const getTextVisualBounds = useCallback(
    (...args: Parameters<ReturnType<typeof createGetTextVisualBounds>>) =>
      createGetTextVisualBounds({ textMeasureCanvasRef })(...args),
    []
  );

  // Checks if a screen point (clientX, clientY) lands directly on rendered letters/glyphs of a text box DOM element
  // (using Range.getClientRects() per text node so empty space inside a multi-line text box is ignored!)
  const isClientPointOnTextElementGlyphs = useCallback(
    (...args: Parameters<ReturnType<typeof createIsClientPointOnTextElementGlyphs>>) =>
      createIsClientPointOnTextElementGlyphs({  })(...args),
    []
  );

  const isPagePointOnTextGlyphs = useCallback(
    (pt: { x: number; y: number }, t: TextObject, tol = 6): boolean => {
      const domEl = document.querySelector(`[data-text-id="${t.id}"]`) as HTMLElement | null;
      if (domEl) {
        const domRect = domEl.getBoundingClientRect();
        if (domRect.width > 0.5 && domRect.height > 0.5) {
          const scaleX = domEl.offsetWidth > 0 ? domEl.offsetWidth / domRect.width : 1;
          const scaleY = domEl.offsetHeight > 0 ? domEl.offsetHeight / domRect.height : 1;
          const clientX = domRect.left + (pt.x - t.x) / scaleX;
          const clientY = domRect.top + (pt.y - t.y) / scaleY;
          return isClientPointOnTextElementGlyphs(clientX, clientY, domEl, tol / scaleX);
        }
      }
      const tb = getTextVisualBounds(t);
      return (
        pt.x >= tb.minX - tol &&
        pt.x <= tb.maxX + tol &&
        pt.y >= tb.minY - tol &&
        pt.y <= tb.maxY + tol
      );
    },
    [getTextVisualBounds, isClientPointOnTextElementGlyphs]
  );

  const getSelectionBounds = useCallback(
    (...args: Parameters<ReturnType<typeof createGetSelectionBounds>>) =>
      createGetSelectionBounds({ activePage, getStrokeSamplePoints, getTextVisualBounds, selectedImageId, selectedImageIds, selectedLassoTextIds, selectedStrokeIds })(...args),
    [
    selectedImageId,
    selectedImageIds,
    selectedStrokeIds,
    selectedLassoTextIds,
    activePage.images,
    activePage.strokes,
    activePage.texts,
  ]
  );

  // Checks if a screen touch point (clientX, clientY) lands inside or on a handle of the active Lasso selection box
  // OR on an active Direct Node handle, allowing 1-finger drag-and-drop even when Pencil-Only Mode is ON!
  const isClientPointInLassoSelection = useCallback(
    (...args: Parameters<ReturnType<typeof createIsClientPointInLassoSelection>>) =>
      createIsClientPointInLassoSelection({ activeCanvasRef, activeNodeStrokeId, activePage, activeTool, getSelectionBounds, getStrokeBounds, isPagePointOnTextGlyphs, isPointNearStroke, selectedImageId, selectedImageIds, selectedLassoTextIds, selectedStrokeIds, CANVAS_DPR })(...args),
    [
      activeTool,
      activeNodeStrokeId,
      activePage.strokes,
      activePage.images,
      activePage.texts,
      selectedStrokeIds,
      selectedImageId,
      selectedImageIds,
      selectedLassoTextIds,
      getSelectionBounds,
      isPagePointOnTextGlyphs,
    ]
  );

  // Finds the top-most unlocked shape, stroke, group, or image at a page point `pt`
  const findSelectableObjectAtPagePoint = useCallback(
    (...args: Parameters<ReturnType<typeof createFindSelectableObjectAtPagePoint>>) =>
      createFindSelectableObjectAtPagePoint({ getStrokeBounds, isPointNearStroke })(...args),
    []
  );

  // Resolves the 4 member strokes and handle coordinates of an Oscillation / Wave-Axes diagram (`wave-axes`)
  const resolveWaveAxesDiagram = useCallback(
    (...args: Parameters<ReturnType<typeof createResolveWaveAxesDiagram>>) =>
      createResolveWaveAxesDiagram({  })(...args),
    []
  );

  const hitTestWaveAxesGuideHandle = useCallback(
    (
      pt: { x: number; y: number },
      diag: NonNullable<ReturnType<typeof resolveWaveAxesDiagram>>,
      includeLineBody = true
    ): 'top-independent' | 'bottom-independent' | 'symmetric-top' | 'symmetric-bottom' | 'parallel' | null => {
      if (distance(pt, diag.topSymHandle) <= 22) return 'symmetric-top';
      if (distance(pt, diag.botSymHandle) <= 22) return 'symmetric-bottom';
      if (distance(pt, diag.parallelHandle) <= 22) return 'parallel';
      if (distance(pt, diag.topIndepHandle) <= 24) return 'top-independent';
      if (distance(pt, diag.botIndepHandle) <= 24) return 'bottom-independent';
      if (includeLineBody) {
        // Touching/dragging anywhere along the Top or Bottom dashed line (away from the vertical axis) moves that dashed line independently!
        const distFromYAxis = Math.abs(
          (pt.x - diag.pTop.x) * diag.nx + (pt.y - diag.pTop.y) * diag.ny
        );
        if (distFromYAxis > 18) {
          if (diag.guideTop && isPointNearStroke(pt, diag.guideTop, 16, false)) {
            return 'top-independent';
          }
          if (diag.guideBottom && isPointNearStroke(pt, diag.guideBottom, 16, false)) {
            return 'bottom-independent';
          }
        }
      }
      return null;
    },
    []
  );

  // Resolves the interactive Extrema / Span Handles (`[ ↕ ]` vertical amplitude/K_max, `[ ↔ ]` horizontal ±u_max/±A span, `[ ±A ]` corner)
  // for generated Mathematical & Physics Oscillation Diagrams (`math-graph-grp-...`)
  const resolveMathGraphDiagram = useCallback(
    (...args: Parameters<ReturnType<typeof createResolveMathGraphDiagram>>) =>
      createResolveMathGraphDiagram({  })(...args),
    []
  );

  const hitTestMathGraphHandle = useCallback(
    (
      pt: { x: number; y: number },
      diag: NonNullable<ReturnType<typeof resolveMathGraphDiagram>>,
      includeGuides = true
    ): 'scale-x' | 'scale-y' | 'both' | null => {
      if (distance(pt, diag.symCornerHandle) <= 24) return 'both';
      if (diag.topHandle && distance(pt, diag.topHandle) <= 24) return 'scale-y';
      if (diag.botHandle && distance(pt, diag.botHandle) <= 24) return 'scale-y';
      if (diag.leftHandle && distance(pt, diag.leftHandle) <= 24) return 'scale-x';
      if (diag.rightHandle && distance(pt, diag.rightHandle) <= 24) return 'scale-x';
      if (includeGuides) {
        for (const st of diag.members) {
          if (!st.id.includes('-gd-') || st.points.length < 2) continue;
          if (isPointNearStroke(pt, st, 14, false)) {
            const dx = Math.abs(st.points[0].x - st.points[st.points.length - 1].x);
            const dy = Math.abs(st.points[0].y - st.points[st.points.length - 1].y);
            if (dx < 6 && dy >= 10) return 'scale-x';
            if (dy < 6 && dx >= 10) return 'scale-y';
          }
        }
      }
      return null;
    },
    []
  );

  // Checks if a 1-finger touch point (clientX, clientY) lands either on an active Lasso selection box/handle
  // OR directly on any shape, group, stroke, image, simulation control, or text box on the page!
  const isClientPointOnSelectableOrLasso = useCallback(
    (...args: Parameters<ReturnType<typeof createIsClientPointOnSelectableOrLasso>>) =>
      createIsClientPointOnSelectableOrLasso({ activeCanvasMapRef, activeCanvasRef, activeNodeStrokeId, activeNotebook, activePage, activeTool, atomOverlayHitRef, autoSwitchHitRef, autoSwitchHitsRef, circuitProposal, editingTextId, findSelectableObjectAtPagePoint, forceOverlayHitRef, heatSim, hitTestWaveAxesGuideHandle, isClientPointInLassoSelection, isClientPointOnTextElementGlyphs, isLivePdfMode, isPagePointOnTextGlyphs, isPointNearStroke, isSimulating, isSpringSimulating, lastCreatedShapeIdsRef, proposalOverlayHitRef, resolveWaveAxesDiagram, selectedStrokeIds, selectedTextId, showSimulationPanel, simActiveCategory, springOverlayHitRef, CANVAS_DPR })(...args),
    [
      isClientPointInLassoSelection,
      activeTool,
      activeNodeStrokeId,
      activePage,
      activeNotebook.pages,
      findSelectableObjectAtPagePoint,
      selectedTextId,
      editingTextId,
      circuitProposal,
      isSimulating,
    ]
  );

  const drawStrokeOnContext = (ctx: CanvasRenderingContext2D, s: StrokeObject, isSelected = false) => {
    renderStrokeOnContext(
      ctx,
      s,
      isSelected,
      {
        hiddenStrokeIds: gravityHiddenStrokeIdsRef.current,
        offsets: gravityOffsetsRef.current,
        v0FlashIntensity: gravityV0FlashIntensityRef.current,
        v0FlashArrowIds: gravityV0FlashArrowIdsRef.current,
      },
      activePage.strokes
    );
  };

  // RENDER STATIC SCENE ACROSS MOUNTED PAGES AT 2x RETINA HiDPI (1840x2520)
  // (Only runs on mounted viewport canvases when page state changes, NEVER while Apple Pencil is moving!)
  const renderStaticSceneRef = useRef<(forceActive?: boolean) => void>(() => {});
  const pendingStaticRenderRafRef = useRef<number | null>(null);
  const overCanvasDirtyMapRef = useRef<Map<string, boolean>>(new Map());
  const eraserRenderRafRef = useRef<number | null>(null);
  const staticPageRenderCacheRef = useRef<
    Map<
      string,
      {
        pageRef: NotePage;
        wasActive: boolean;
        canvas: HTMLCanvasElement;
        overCanvas: HTMLCanvasElement | null;
        canvasW: number;
        canvasH: number;
        strokes: NotePage['strokes'];
        images: NotePage['images'];
        texts: NotePage['texts'];
        tapes: NotePage['tapes'];
        layers: NotePage['layers'];
        template: NotePage['template'];
        paperColor: NotePage['paperColor'];
        backgroundDataUrl: NotePage['backgroundDataUrl'];
        pdfPageNumber: NotePage['pdfPageNumber'];
        circuitSims: NotePage['circuitSims'];
        springSims: NotePage['springSims'];
        forceSims: NotePage['forceSims'];
        heatSims: NotePage['heatSims'];
        overRoutingSig: string;
        activeOverlaySig: string;
        autoSwitches: Array<{
          simId: string;
          x: number;
          yCenter: number;
          yTop: number;
          yBottom: number;
          closed: boolean;
        }>;
      }
    >
  >(new Map());
  const isReadyMadeSimComponent = (...args: Parameters<ReturnType<typeof createIsReadyMadeSimComponent>>) =>
    createIsReadyMadeSimComponent({  })(...args);

  const scheduleCoalescedStaticRender = useCallback(() => {
    if (pendingStaticRenderRafRef.current !== null) return;
    pendingStaticRenderRafRef.current = window.requestAnimationFrame(() => {
      pendingStaticRenderRafRef.current = null;
      renderStaticSceneRef.current(false);
    });
  }, []);

  const isDirectNodeTool = activeTool === 'direct-node';
  const isShapeTool = activeTool === 'shape';
  const isLassoTool = activeTool === 'lasso';
  const isHeatSelectTool =
    activeTool === 'lasso' || activeTool === 'shape' || activeTool === 'magnetic-lasso';

  const renderStaticScene = useCallback((forceActive = true) => {
    renderStaticSceneImpl(forceActive, {
      activeAngleEditor,
      activeBezierNodeRef,
      activeDeleteNodeRef,
      activeDrawingPageIndexRef,
      activeNodeStrokeId,
      activeNotebook,
      activeNotebookLiveRef,
      activePageIndex,
      autoSwitchHitRef,
      autoSwitchHitsRef,
      draggingSpringMassRef,
      drawStrokeOnContext,
      getSelectionBounds,
      getStrokeBounds,
      getValidForceSims,
      getValidFreehandKeyNodeIndices,
      gravityBodiesRef,
      gravityConfigRef,
      gravityV0FlashIntensityRef,
      heatSim,
      imageElementsCacheRef,
      isActivelyErasingRef,
      isDirectNodeTool,
      isGravityRunningRef,
      isHeatSelectTool,
      isLassoTool,
      isMoveOnlyLassoSelection,
      isShapeTool,
      isShapeWithoutNodes,
      isSimulating,
      isSpringSimulating,
      lastCreatedShapeIdsRef,
      overCanvasDirtyMapRef,
      overTextCanvasMapRef,
      overTextCanvasRef,
      renderStaticSceneRef,
      resolveMathGraphDiagram,
      resolveWaveAxesDiagram,
      rulerState,
      selectedImageId,
      selectedImageIds,
      selectedLassoTextIds,
      selectedStrokeIds,
      selectionTransformRef,
      setNotebooks,
      showSimulationPanel,
      simActiveCategory,
      springPhaseShiftAnim,
      springSettleAnim,
      springSettleAnimRef,
      staticCanvasMapRef,
      staticCanvasRef,
      staticPageRenderCacheRef,
      zoomRef,
      CANVAS_DPR,
    });
  }, [activeNotebook.pages, activePageIndex, isDirectNodeTool, isShapeTool, isLassoTool, isHeatSelectTool, activeNodeStrokeId, activeAngleEditor, selectedStrokeIds, selectedImageId, selectedImageIds, selectedLassoTextIds, isMoveOnlyLassoSelection, getSelectionBounds, isSimulating, isSpringSimulating, springSettleAnim, springPhaseShiftAnim, rulerState.visible, rulerState.showMm, showSimulationPanel, simActiveCategory]);
  renderStaticSceneRef.current = renderStaticScene;

  // Keep screen-space Node Editor handles crisp and clear focusedNodeUi when leaving node mode
  useEffect(() => {
    if (!isDirectNodeTool || !activeNodeStrokeId) {
      setFocusedNodeUiSynced(null);
      return;
    }
    renderStaticSceneRef.current?.();
  }, [zoom, isDirectNodeTool, activeNodeStrokeId, setFocusedNodeUiSynced]);

  // ── Unified Gravity Lab Controller & Strictly-Gated RAF Loop (Lasso-Scoped, 0 RAF when paused/closed) ──
  useEffect(() => {
    if (showSimulationPanel && simActiveCategory === 'gravity') {
      void loadGravityEngine().then(() => {
        if (gravityBodiesRef.current.length > 0) renderStaticSceneRef.current?.();
      });
    }
  }, [showSimulationPanel, simActiveCategory]);

  const buildGravityFromIds = useCallback(
    (strokeIds: string[], overridesArg?: Record<string, boolean>) => {
      const gravityEng = getCachedGravityEngine();
      if (!gravityEng) {
        void loadGravityEngine().then(() => buildGravityFromIds(strokeIds, overridesArg));
        return false;
      }
      const ov = overridesArg ?? gravityPinnedOverrides;
      const curPage =
        activeNotebookLiveRef.current.pages[activePageIndexLiveRef.current] ||
        activeNotebookLiveRef.current.pages[0];
      if (!curPage) return false;
      const idSet = new Set(strokeIds);
      const targetStrokes = curPage.strokes.filter((s) => idSet.has(s.id));
      const { bodies, segments } = gravityEng.buildGravitySceneFromStrokes(targetStrokes, ov);
      gravityBoundStrokeIdsRef.current = targetStrokes.map((s) => s.id);
      setGravityBoundCount(targetStrokes.length);
      gravityBodiesRef.current = bodies;
      gravitySegmentsRef.current = segments;
      gravityOffsetsRef.current.clear();
      gravityHiddenStrokeIdsRef.current.clear();
      for (const b of bodies) {
        if (!b.pinned && b.tether) {
          gravityHiddenStrokeIdsRef.current.add(b.tether.strokeId);
        }
      }
      setGravityBodiesUi(bodies.map((b) => ({ ...b })));
      setGravitySegmentCount(segments.length);
      const pH = getPageLogicalHeight(curPage);
      setGravityEnergyStats(
        gravityEng.computeGravityEnergyStats(bodies, segments, gravityConfigRef.current, pH)
      );
      renderStaticSceneRef.current();
      return bodies.length > 0;
    },
    [gravityPinnedOverrides]
  );

  const loadGravityFromLasso = useCallback(() => {
    setIsGravityRunning(false);
    if (selectedStrokeIds.length === 0) {
      showToast('ℹ️ Επίλεξε πρώτα με το Λάσο το σώμα και το δάπεδο/καμπύλη που θέλεις!');
      return false;
    }
    const ok = buildGravityFromIds(selectedStrokeIds);
    // Align initial signed force F direction for every detected Stickman from torso lean (user can freely slide -40..+40 N each!)
    const detectedPushers = gravityBodiesRef.current.flatMap((b) =>
      !b.pinned && b.pushers ? b.pushers : []
    );
    if (detectedPushers.length > 0) {
      setGravityConfig((c) => {
        const nextMap = { ...c.pusherForcesN };
        for (const p of detectedPushers) {
          const prevMag =
            nextMap[p.strokeId] !== undefined
              ? Math.abs(nextMap[p.strokeId]) || 14
              : 14;
          nextMap[p.strokeId] = p.dir * prevMag;
        }
        return {
          ...c,
          pushForceN: detectedPushers[0].dir * (Math.abs(c.pushForceN) || 14),
          pusherForcesN: nextMap,
        };
      });
    }
    // Deselect lasso box so the scene looks clean & ready to play!
    setSelectedStrokeIds([]);
    if (ok) {
      showToast(`✅ Φορτώθηκαν ${selectedStrokeIds.length} σχήματα στη Μηχανική!`);
    } else {
      showToast('ℹ️ Δεν βρέθηκε κινούμενο σώμα (σφαίρα ή κύβος) στην επιλογή Λάσου.');
    }
    return ok;
  }, [selectedStrokeIds, buildGravityFromIds, showToast]);

  const clearGravityScene = useCallback(() => {
    setIsGravityRunning(false);
    gravityBoundStrokeIdsRef.current = [];
    setGravityBoundCount(0);
    gravityBodiesRef.current = [];
    gravitySegmentsRef.current = [];
    gravityOffsetsRef.current.clear();
    gravityHiddenStrokeIdsRef.current.clear();
    setGravityBodiesUi([]);
    setGravitySegmentCount(0);
    setGravityEnergyStats({
      kineticJ: 0,
      potentialJ: 0,
      totalJ: 0,
      speedMs: 0,
      heightM: 0,
      refFloorY: 800,
    });
    renderStaticSceneRef.current();
  }, []);

  const setGravityInitialSpeed = useCallback(
    (...args: Parameters<ReturnType<typeof createSetGravityInitialSpeed>>) =>
      createSetGravityInitialSpeed({ activeNotebookLiveRef, activePageIndexLiveRef, gravityBodiesRef, gravityConfigRef, gravitySegmentsRef, gravityV0FlashArrowIdsRef, gravityV0FlashIntensityRef, gravityV0FlashRafRef, renderStaticSceneRef, setGravityEnergyStats, staticPageRenderCacheRef })(...args),
    []
  );

  const resetGravityScene = useCallback(() => {
    setIsGravityRunning(false);
    gravityOffsetsRef.current.clear();
    for (const b of gravityBodiesRef.current) {
      b.cx = b.initCx;
      b.cy = b.initCy;
      b.vx = b.initVx;
      b.vy = b.initVy;
      b.angle = b.initAngle ?? 0;
      b.normalX = 0;
      b.normalY = 0;
      b.normalForceN = 0;
      b.onGround = false;
      b.trail = [{ x: b.initCx, y: b.initCy }];
    }
    const curPage =
      activeNotebookLiveRef.current.pages[activePageIndexLiveRef.current] ||
      activeNotebookLiveRef.current.pages[0];
    const pH = curPage ? getPageLogicalHeight(curPage) : 1123;
    const gravityEngV0 = getCachedGravityEngine();
    if (gravityEngV0) {
      setGravityEnergyStats(
        gravityEngV0.computeGravityEnergyStats(
          gravityBodiesRef.current,
          gravitySegmentsRef.current,
          gravityConfigRef.current,
          pH
        )
      );
    }
    renderStaticSceneRef.current();
  }, []);

  const toggleGravityBodyPin = useCallback(
    (strokeId: string) => {
      const target = gravityBodiesRef.current.find((b) => b.strokeId === strokeId);
      const nextPinned = target ? !target.pinned : true;
      setIsGravityRunning(false);
      setGravityPinnedOverrides((prev) => {
        const next = { ...prev, [strokeId]: nextPinned };
        buildGravityFromIds(gravityBoundStrokeIdsRef.current, next);
        return next;
      });
    },
    [buildGravityFromIds]
  );

  const pinSelectedAsGravityFloor = useCallback(() => {
    if (selectedStrokeIds.length === 0) return;
    setIsGravityRunning(false);
    const mergedIds = Array.from(
      new Set([...gravityBoundStrokeIdsRef.current, ...selectedStrokeIds])
    );
    setGravityPinnedOverrides((prev) => {
      const next = { ...prev };
      for (const sid of selectedStrokeIds) {
        next[sid] = true;
      }
      buildGravityFromIds(mergedIds, next);
      return next;
    });
    setSelectedStrokeIds([]);
    showToast('📌 Ορίστηκε ως ακίνητο δάπεδο / τροχιά!');
  }, [selectedStrokeIds, buildGravityFromIds, showToast]);

  // Live-sync bound Gravity Lab strokes ONLY when the user actually edits/rotates/stretches strokes while paused
  // (NEVER reset body positions on Pause — only explicit Reset button returns bodies to start!)
  const lastGravitySyncedStrokesRef = useRef(activePage.strokes);
  useEffect(() => {
    if (
      !showSimulationPanel ||
      simActiveCategory !== 'gravity' ||
      isGravityRunning ||
      gravityBoundStrokeIdsRef.current.length === 0
    ) {
      lastGravitySyncedStrokesRef.current = activePage.strokes;
      return;
    }
    if (lastGravitySyncedStrokesRef.current === activePage.strokes) {
      return;
    }
    lastGravitySyncedStrokesRef.current = activePage.strokes;
    buildGravityFromIds(gravityBoundStrokeIdsRef.current);
  }, [activePage.strokes, showSimulationPanel, simActiveCategory, isGravityRunning, buildGravityFromIds]);

  // Repaint paused Gravity overlay immediately when toggling vector checkboxes (Ταχύτητα / Δυνάμεις / ΣF / Ίχνος)
  useEffect(() => {
    if (
      showSimulationPanel &&
      simActiveCategory === 'gravity' &&
      !isGravityRunning &&
      gravityBoundStrokeIdsRef.current.length > 0
    ) {
      renderStaticSceneRef.current();
    }
  }, [gravityConfig, showSimulationPanel, simActiveCategory, isGravityRunning]);

  // Clean up Gravity offsets when switching away from Gravity tab, closing panel, or changing page
  useEffect(() => {
    if (!showSimulationPanel || simActiveCategory !== 'gravity') {
      if (isGravityRunningRef.current) setIsGravityRunning(false);
      if (gravityOffsetsRef.current.size > 0 || gravityHiddenStrokeIdsRef.current.size > 0) {
        gravityOffsetsRef.current.clear();
        gravityHiddenStrokeIdsRef.current.clear();
        renderStaticSceneRef.current();
      }
    }
  }, [showSimulationPanel, simActiveCategory, activePage.id]);

  // Strictly-gated 60/120fps Gravity Physics RAF Loop (0 RAF when paused or panel closed!)
  useEffect(() => runAppEffect_18({ activeNotebookLiveRef, activePageIndexLiveRef, gravityBodiesRef, gravityConfigRef, gravityOffsetsRef, gravitySegmentsRef, isGravityRunning, renderStaticSceneRef, setGravityEnergyStats, showSimulationPanel, simActiveCategory }), [isGravityRunning, showSimulationPanel, simActiveCategory]);
  const eraserUndoRecordedRef = useRef<boolean>(false);
  const commitLiveEraserStateIfNeeded = useCallback(() => {
    if (eraserRenderRafRef.current !== null) {
      window.cancelAnimationFrame(eraserRenderRafRef.current);
      eraserRenderRafRef.current = null;
    }
    const wasErasing = isActivelyErasingRef.current;
    const didMod = eraserDidModifyRef.current;
    isActivelyErasingRef.current = false;
    eraserDidModifyRef.current = false;
    eraserUndoRecordedRef.current = false;
    if (wasErasing && didMod) {
      renderStaticSceneRef.current(false);
      userEditedInSessionRef.current.add(activeNotebookLiveRef.current.id);
      setIsDirty(true);
      setSyncStatus('dirty');
      setNotebooks([...notebooksRef.current]);
    }
  }, []);

  // Run synchronously before paint whenever entering editor or switching notebooks so there is NEVER a blank white page flash!
  // Pass `false` so unchanged pages and pure DOM text-box keystrokes skip staticCanvas clearing & redrawing completely!
  useLayoutEffect(() => {
    if (viewMode === 'editor') {
      renderStaticScene(false);
    }
  }, [renderStaticScene, viewMode, activeNotebook.id]);

  // Sync activeCanvasRef, staticCanvasRef & overTextCanvasRef with the current active page in the multi-page stack
  useEffect(() => {
    activeDrawingPageIndexRef.current = activePageIndex;
    const st = staticCanvasMapRef.current.get(activePage.id);
    const ac = activeCanvasMapRef.current.get(activePage.id);
    const ov = overTextCanvasMapRef.current.get(activePage.id);
    if (st) staticCanvasRef.current = st;
    if (ov) overTextCanvasRef.current = ov;
    if (ac) {
      activeCanvasRef.current = ac;
      const ctx =
        (ac.getContext('2d', { desynchronized: true }) as CanvasRenderingContext2D) || ac.getContext('2d');
      if (ctx) {
        ctx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        activeCtxRef.current = ctx;
      }
    }
  }, [activePage.id, activePageIndex, viewMode]);

  // Multi-Page Spread Mode: dynamically transitions 1 <-> 2 <-> 3 <-> 4 <-> 5+ pages per row depending on zoom percentage!
  const [isMultiPageSpreadEnabled, setIsMultiPageSpreadEnabled] = useState<boolean>(true);
  const isMultiPageSpreadEnabledRef = useRef<boolean>(true);
  isMultiPageSpreadEnabledRef.current = isMultiPageSpreadEnabled;

  const getMultiPageSpreadCols = useCallback(
    (
      z: number,
      enabled = isMultiPageSpreadEnabledRef.current,
      pageCount = activeNotebook.pages.length
    ): number => {
      if (!enabled || z > 0.76 || pageCount < 2) return 1;
      const wsW =
        workspaceRef.current?.clientWidth ||
        (typeof window !== 'undefined' ? window.innerWidth : 1440);
      const pW = Math.max(200, pageWidth);
      const availW = Math.max(320, wsW - 20);
      const scaledPageW = pW * z;
      const scaledGap = PAGE_GAP * z;
      const fitCols = Math.floor((availW + scaledGap) / Math.max(40, scaledPageW + scaledGap));
      const rawCols = Math.max(1, Math.min(10, fitCols));
      return Math.min(pageCount, rawCols);
    },
    [activeNotebook.pages.length, pageWidth]
  );
  const multiPageSpreadCols = getMultiPageSpreadCols(
    zoom,
    isMultiPageSpreadEnabled,
    activeNotebook.pages.length
  );
  const prevSpreadColsRef = useRef<number>(multiPageSpreadCols);

  const getPageTopOffset = useCallback(
    (targetIdx: number, customZoom?: number) => {
      const cols = getMultiPageSpreadCols(
        customZoom ?? zoomRef.current,
        isMultiPageSpreadEnabledRef.current,
        activeNotebook.pages.length
      );
      if (cols <= 1) {
        let y = 0;
        for (let i = 0; i < targetIdx && i < activeNotebook.pages.length; i++) {
          const p = activeNotebook.pages[i];
          y += getPageLogicalHeight(p) + PAGE_GAP;
        }
        return y;
      }
      const targetRow = Math.floor(targetIdx / cols);
      let y = 0;
      for (let r = 0; r < targetRow; r++) {
        let rowMaxH = 0;
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c;
          if (idx < activeNotebook.pages.length) {
            rowMaxH = Math.max(rowMaxH, getPageLogicalHeight(activeNotebook.pages[idx]));
          }
        }
        y += rowMaxH + PAGE_GAP;
      }
      return y;
    },
    [activeNotebook.pages, getMultiPageSpreadCols]
  );

  const computeTotalDocumentHeight = useCallback(
    (customZoom?: number) => {
      const cols = getMultiPageSpreadCols(
        customZoom ?? zoomRef.current,
        isMultiPageSpreadEnabledRef.current,
        activeNotebook.pages.length
      );
      if (cols <= 1) {
        return activeNotebook.pages.reduce(
          (acc, p, idx) => acc + getPageLogicalHeight(p) + (idx > 0 ? PAGE_GAP : 0),
          0
        );
      }
      const numRows = Math.ceil(activeNotebook.pages.length / cols);
      let totalH = 0;
      for (let r = 0; r < numRows; r++) {
        let rowMaxH = 0;
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c;
          if (idx < activeNotebook.pages.length) {
            rowMaxH = Math.max(rowMaxH, getPageLogicalHeight(activeNotebook.pages[idx]));
          }
        }
        totalH += rowMaxH + (r > 0 ? PAGE_GAP : 0);
      }
      return totalH;
    },
    [activeNotebook.pages, getMultiPageSpreadCols]
  );

  const totalDocumentHeight = computeTotalDocumentHeight(zoom);
  const totalDocumentHeightRef = useRef<number>(totalDocumentHeight);
  totalDocumentHeightRef.current = totalDocumentHeight;
  const anyPageBottomVisibleRef = useRef<boolean>(false);

  const debouncedTransformCommitRef = useRef<number | null>(null);
  const simScrollAnimRef = useRef<number | null>(null);
  const checkScrollSpyActiveCircuitRef = useRef<
    ((panY: number, zoom: number, wsH: number) => void) | null
  >(null);
  const syncActivePageFromPanYRef = useRef<((panY: number) => void) | null>(null);
  const applyPaperTransformDirect = useCallback(
    (...args: Parameters<ReturnType<typeof createApplyPaperTransformDirect>>) =>
      createApplyPaperTransformDirect({ activeDrawingPageIndexRef, activeNotebook, activePageIndex, activeTextFloatingBarRef, anyPageBottomVisibleRef, checkScrollSpyActiveCircuitRef, computeTotalDocumentHeight, debouncedTransformCommitRef, getMultiPageSpreadCols, getPageTopOffset, isCleanProjectorMode, isFullBleedWidth, isMultiPageSpreadEnabledRef, isTvReceiverModeRef, liveTvSenderRef, outsidePanDragRef, pageWidth, panRef, paperTransformElRef, pinchStateRef, prevSpreadColsRef, scrollMomentumRafRef, setActivePageIndex, setPan, setZoom, simScrollAnimRef, syncActivePageFromPanYRef, totalDocumentHeightRef, triggerPageControlsVisibility, workspaceRef, zoomRef, PAGE_GAP })(...args),
    [
      pageWidth,
      activeNotebook.pages,
      triggerPageControlsVisibility,
      isFullBleedWidth,
      isCleanProjectorMode,
      activePageIndex,
      getMultiPageSpreadCols,
      getPageTopOffset,
      computeTotalDocumentHeight,
    ]
  );

  // Compute exact Fit-to-Width zoom so 100% of the page width fills the active viewport width
  const computeFitWidthZoom = useCallback(
    (customPageWidth?: number, forceZeroMargin?: boolean) => {
      const ws = workspaceRef.current;
      const wsWidth = ws?.clientWidth || window.innerWidth || 980;
      const pW = Math.max(200, customPageWidth ?? pageWidth);
      const useFullBleed = forceZeroMargin ?? (isFullBleedWidth || isCleanProjectorMode);
      const horizMargin = useFullBleed ? 0 : Math.min(20, Math.max(4, Math.round(wsWidth * 0.012)));
      return Math.min(3.5, Math.max(0.2, (wsWidth - horizMargin) / pW));
    },
    [pageWidth, isFullBleedWidth, isCleanProjectorMode]
  );

  // Automatically fit 100% of the screen width on wide screens (iPad 13" Landscape & 16:9 HDMI Interactive Boards)
  useEffect(() => {
    if (viewMode !== 'editor') return;
    const applyAutoFullWidth = () => {
      if (!isFullBleedWidth && !isCleanProjectorMode) return;
      const ws = workspaceRef.current;
      const wsWidth = ws?.clientWidth || window.innerWidth || 980;
      if (isTvReceiverModeRef.current && tvLastVpPacketRef.current) {
        const vp = tvLastVpPacketRef.current;
        const logicalPW = Math.max(200, vp.pW || pageWidth || 794);
        const boardFitZ = wsWidth / logicalPW;
        const relZoom = Math.max(0.2, vp.z) / Math.max(0.2, vp.baseZ || 1);
        const targetZ = Math.min(4.5, Math.max(0.2, boardFitZ * relZoom));
        const ratio = targetZ / Math.max(0.2, vp.z);
        const targetX = vp.px * ratio;
        const targetY = vp.py * ratio;
        zoomRef.current = targetZ;
        panRef.current = { x: targetX, y: targetY };
        if (paperTransformElRef.current) {
          paperTransformElRef.current.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) scale(${targetZ})`;
        }
        return;
      }
      if (wsWidth > pageWidth + 8 && (Math.abs(zoomRef.current - 1) <= 0.005 || isCleanProjectorMode)) {
        const rawFitZ = computeFitWidthZoom(pageWidth, true);
        const fitZ = isCleanProjectorMode ? rawFitZ : Math.min(1.4, rawFitZ);
        applyPaperTransformDirect(fitZ, 0, panRef.current.y, true);
      }
    };
    const timer = window.setTimeout(applyAutoFullWidth, 60);
    window.addEventListener('resize', applyAutoFullWidth);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', applyAutoFullWidth);
    };
  }, [viewMode, activeNotebookId, pageWidth, isFullBleedWidth, isCleanProjectorMode, computeFitWidthZoom]);

  // Smoothly zoom in/out around the vertical center of the visible workspace viewport
  const zoomAroundViewportCenter = useCallback(
    (targetZoom: number) => {
      const minZ = isMultiPageSpreadEnabledRef.current ? 0.12 : 0.2;
      const clampedNext = Math.min(10, Math.max(minZ, targetZoom));
      const oldZoom = zoomRef.current;
      const oldCols = getMultiPageSpreadCols(
        oldZoom,
        isMultiPageSpreadEnabledRef.current,
        activeNotebook.pages.length
      );
      const nextCols = getMultiPageSpreadCols(
        clampedNext,
        isMultiPageSpreadEnabledRef.current,
        activeNotebook.pages.length
      );
      if (oldCols !== nextCols) {
        const targetY = -getPageTopOffset(activeDrawingPageIndexRef.current, clampedNext) * clampedNext + 12;
        applyPaperTransformDirect(clampedNext, 0, targetY, true, true);
        return;
      }
      const wsHeight = workspaceRef.current?.clientHeight || window.innerHeight || 820;
      const focusY = wsHeight * 0.5;
      const docFocusY = (focusY - panRef.current.y) / Math.max(0.05, oldZoom);
      const nextPanY = focusY - docFocusY * clampedNext;
      const nextPanX = oldZoom > 0.05 ? panRef.current.x * (clampedNext / oldZoom) : 0;
      applyPaperTransformDirect(clampedNext, nextPanX, nextPanY, true);
    },
    [activeNotebook.pages.length, getMultiPageSpreadCols, getPageTopOffset, applyPaperTransformDirect]
  );

  // Responsive Fit-to-Width on initial notebook open or browser window width resize,
  // without ever overriding manual zoom-out or resetting zoom when scrolling between Portrait & Landscape pages!
  const lastObservedWsWidthRef = useRef<number | null>(null);
  const lastObservedNotebookIdRef = useRef<string | null>(null);
  useEffect(() => runAppEffect_19({ activeNotebook, applyPaperTransformDirect, isCleanProjectorMode, lastObservedNotebookIdRef, lastObservedWsWidthRef, pageWidth, panRef, viewMode, workspaceRef, zoomRef }), [viewMode, activeNotebook.id, pageWidth, isCleanProjectorMode, applyPaperTransformDirect]);

  // Smoothly jump to a specific page in the Word-style vertical document stack
  const scrollToPageIndex = useCallback(
    (targetIdx: number) => {
      const clampedIdx = Math.max(0, Math.min(activeNotebook.pages.length - 1, targetIdx));
      setActivePageIndex(clampedIdx);
      activeDrawingPageIndexRef.current = clampedIdx;
      const topY = getPageTopOffset(clampedIdx);
      const targetPanY =
        clampedIdx === 0 && !isCleanProjectorMode
          ? Math.round(32 * zoomRef.current)
          : -topY * zoomRef.current;
      applyPaperTransformDirect(zoomRef.current, panRef.current.x, targetPanY, true, true);
    },
    [activeNotebook.pages.length, isCleanProjectorMode, getPageTopOffset, applyPaperTransformDirect]
  );

  // Automatically update activePageIndex (1/3 -> 2/3 -> 3/3) as user scrolls through Word-style pages!
  const syncActivePageFromPanY = useCallback(
    (...args: Parameters<ReturnType<typeof createSyncActivePageFromPanY>>) =>
      createSyncActivePageFromPanY({ activeDrawingPageIndexRef, activeNotebook, activePageIndex, getMultiPageSpreadCols, isMultiPageSpreadEnabledRef, setActivePageIndex, workspaceRef, zoomRef, PAGE_GAP })(...args),
    [activeNotebook.pages, activePageIndex, getMultiPageSpreadCols]
  );
  syncActivePageFromPanYRef.current = syncActivePageFromPanY;

  const insertPageAtIndex = useCallback(
    (...args: Parameters<ReturnType<typeof createInsertPageAtIndex>>) =>
      createInsertPageAtIndex({ activeDrawingPageIndexRef, activeNotebook, activePage, applyPaperTransformDirect, checkPageLimitOrOpenModal, isCleanProjectorMode, setActivePageIndex, setNotebooks, showToast, totalDocumentHeightRef, userEditedInSessionRef, zoomRef, PAGE_GAP })(...args),
    [activeNotebook, activePage, isCleanProjectorMode, applyPaperTransformDirect, showToast, checkPageLimitOrOpenModal]
  );

  const insertNewPageRelative = useCallback(
    (where: 'before' | 'after' | 'after-current') => {
      if (where === 'before') {
        insertPageAtIndex(0);
      } else if (where === 'after-current') {
        insertPageAtIndex(activePageIndex + 1);
      } else {
        insertPageAtIndex(activeNotebook.pages.length);
      }
    },
    [activePageIndex, activeNotebook.pages.length, insertPageAtIndex]
  );

  const duplicatePageAtIndex = useCallback(
    (...args: Parameters<ReturnType<typeof createDuplicatePageAtIndex>>) =>
      createDuplicatePageAtIndex({ activeDrawingPageIndexRef, activeNotebook, applyPaperTransformDirect, checkPageLimitOrOpenModal, clonePageFast, setActivePageIndex, setNotebooks, showToast, totalDocumentHeightRef, userEditedInSessionRef, zoomRef, PAGE_GAP })(...args),
    [activeNotebook, clonePageFast, applyPaperTransformDirect, showToast, checkPageLimitOrOpenModal]
  );

  const confirmDeletePageAtIndex = useCallback(
    (...args: Parameters<ReturnType<typeof createConfirmDeletePageAtIndex>>) =>
      createConfirmDeletePageAtIndex({ MAX_UNDO_STACK_SIZE, activeDrawingPageIndexRef, activeNotebook, activeNotebookLiveRef, activePageIndexLiveRef, applyPaperTransformDirect, clonePageFast, deletedPageRestoreMapRef, heatSimLiveRef, isCleanProjectorMode, notebooksRef, redoStackRef, remoteUpdatedAtMapRef, setActivePageIndex, setIsDirty, setIsSimulating, setIsSpringPaused, setNotebooks, setPendingDeletePage, setRedoStack, setSyncStatus, setUndoStack, showToast, suppressNextUndoRecordRef, totalDocumentHeightRef, undoStackRef, updateActivePage, userEditedInSessionRef, zoomRef, PAGE_GAP })(...args),
    [activeNotebook, clonePageFast, isCleanProjectorMode, updateActivePage, applyPaperTransformDirect, showToast]
  );

  const deletePageAtIndex = useCallback(
    (targetIdx: number) => {
      const liveNbId = activeNotebookLiveRef.current.id || activeNotebook.id;
      const curNb = notebooksRef.current.find((n) => n.id === liveNbId) || activeNotebook;
      const targetPage = curNb.pages[targetIdx];
      if (!targetPage) return;
      setPendingDeletePage({
        pageIndex: targetIdx,
        page: targetPage,
        totalPages: curNb.pages.length,
      });
    },
    [activeNotebook]
  );

  const stopPullToAddPageHold = useCallback(() => {
    if (pullHoldIntervalRef.current) {
      window.clearInterval(pullHoldIntervalRef.current);
      pullHoldIntervalRef.current = null;
    }
    pullSideActiveRef.current = null;
    setPullAddPageState(null);
  }, []);

  const cancelScrollMomentum = useCallback(() => {
    if (scrollMomentumRafRef.current !== null) {
      window.cancelAnimationFrame(scrollMomentumRafRef.current);
      scrollMomentumRafRef.current = null;
    }
  }, []);

  // 120Hz Physics-Based Kinetic Momentum Scroll (Slow finger = slow 1:1 stop; Fast finger = fast iPadOS-grade glide)
  const startScrollMomentum = useCallback(
    (...args: Parameters<ReturnType<typeof createStartScrollMomentum>>) =>
      createStartScrollMomentum({ applyPaperTransformDirect, cancelScrollMomentum, isCleanProjectorMode, panRef, scrollMomentumRafRef, setPan, syncActivePageFromPanY, totalDocumentHeightRef, workspaceRef, zoomRef })(...args),
    [cancelScrollMomentum, isCleanProjectorMode, applyPaperTransformDirect, syncActivePageFromPanY]
  );

  const checkPullToAddPageHold = useCallback(
    (_nextPanY: number) => {
      if (pullSideActiveRef.current) {
        stopPullToAddPageHold();
      }
    },
    [stopPullToAddPageHold]
  );

  // Rotate Page 90° Left or Right (rotates page orientation + all strokes, images, texts, tapes)
  const handleRotatePage = useCallback(
    (...args: Parameters<ReturnType<typeof createHandleRotatePage>>) =>
      createHandleRotatePage({ activeDrawingPageIndexRef, activeNotebook, activePage, applyPaperTransformDirect, panRef, setActivePageIndex, showToast, updateActivePage, zoomRef })(...args),
    [activeNotebook.pages, activePage, updateActivePage, applyPaperTransformDirect, showToast]
  );

  // CUT / COPY / PASTE (Supports internal strokes/groups/images/text AND external photos/screenshots from Clipboard!)
  const handleCopySelected = useCallback(
    (...args: Parameters<ReturnType<typeof createHandleCopySelected>>) =>
      createHandleCopySelected({ activeNodeStrokeId, activePage, hasExternalFocusSinceInternalCopyRef, heatSim, internalClipboardRef, selectedImageId, selectedImageIds, selectedLassoTextIds, selectedStrokeIds, selectedTextId, showToast })(...args),
    [
    activePage.strokes,
    activePage.images,
    activePage.texts,
    selectedStrokeIds,
    selectedLassoTextIds,
    activeNodeStrokeId,
    selectedImageId,
    selectedImageIds,
    selectedTextId,
    showToast,
  ]
  );

  const handleCutSelected = useCallback(
    (...args: Parameters<ReturnType<typeof createHandleCutSelected>>) =>
      createHandleCutSelected({ activeNodeStrokeId, activePage, hasExternalFocusSinceInternalCopyRef, heatSim, internalClipboardRef, selectedImageId, selectedImageIds, selectedLassoTextIds, selectedStrokeIds, selectedTextId, setActiveNodeStrokeId, setImageCropMode, setSelectedImageId, setSelectedImageIds, setSelectedLassoTextIds, setSelectedStrokeIds, setSelectedTextId, showToast, updateActivePage })(...args),
    [
    activePage.strokes,
    activePage.images,
    activePage.texts,
    selectedStrokeIds,
    selectedLassoTextIds,
    activeNodeStrokeId,
    selectedImageId,
    selectedImageIds,
    selectedTextId,
    updateActivePage,
    showToast,
  ]
  );

  // Instant 1-Tap Duplicate ("Αντίγραφο"): clones the selected shapes/groups and/or images/texts slightly lower and slightly to the right (+28px, +28px)!
  const handleDuplicateSelected = useCallback(
    (...args: Parameters<ReturnType<typeof createHandleDuplicateSelected>>) =>
      createHandleDuplicateSelected({ activeNodeStrokeId, activePage, getNextPageZOrder, heatSim, selectedImageId, selectedImageIds, selectedLassoTextIds, selectedStrokeIds, selectedTextId, setActiveNodeStrokeId, setActiveTool, setSelectedImageId, setSelectedImageIds, setSelectedLassoTextIds, setSelectedStrokeIds, setSelectedTextId, showToast, updateActivePage })(...args),
    [
    activePage.strokes,
    activePage.images,
    activePage.texts,
    selectedStrokeIds,
    selectedLassoTextIds,
    selectedTextId,
    activeNodeStrokeId,
    selectedImageId,
    selectedImageIds,
    updateActivePage,
    showToast,
  ]
  );

  // Mirror / Flip Selected Shape, Stroke, Group of Strokes, or Image:
  // - axis === 'horizontal': Mirror Left <-> Right across the vertical center axis (x' = 2*cx - x)
  // - axis === 'vertical': Mirror Up <-> Down across the horizontal center axis (y' = 2*cy - y)
  const handleMirrorSelected = useCallback(
    (...args: Parameters<ReturnType<typeof createHandleMirrorSelected>>) =>
      createHandleMirrorSelected({ activeNodeStrokeId, activePage, activeTool, getStrokeSamplePoints, lastCreatedShapeIdsRef, selectedImageId, selectedStrokeIds, showToast, updateActivePage })(...args),
    [
      activePage.strokes,
      activePage.images,
      selectedStrokeIds,
      activeNodeStrokeId,
      selectedImageId,
      updateActivePage,
      showToast,
    ]
  );

  const [knifeCutTargetId, setKnifeCutTargetId] = useState<string | null>(null);
  const [shapeSliceStyle, setShapeSliceStyle] = useState<SliceStyleMode>('closed');
  const knifeCutPtsRef = useRef<{ x: number; y: number }[]>([]);

  // Cancel knife cut mode if selection changes or user presses Escape
  useEffect(() => {
    if (!knifeCutTargetId) return;
    if (selectedStrokeIds.length !== 1 || selectedStrokeIds[0] !== knifeCutTargetId) {
      setKnifeCutTargetId(null);
      knifeCutPtsRef.current = [];
    }
  }, [knifeCutTargetId, selectedStrokeIds]);

  const handleEqualSliceSelected = useCallback(
    (preset: EqualSlicePreset) => {
      if (selectedStrokeIds.length !== 1) return;
      const target = activePage.strokes.find((s) => s.id === selectedStrokeIds[0]);
      if (!target || !isClosedBooleanShape(target)) {
        showToast('ℹ️ Επίλεξε ένα κλειστό σχήμα για κόψιμο!');
        return;
      }
      const baseZ = Math.max(target.zOrder ?? 0, getNextPageZOrder(activePage));
      const pieces = sliceShapeEqualParts(target, preset, baseZ, shapeSliceStyle);
      if (pieces.length < 2) {
        showToast('ℹ️ Δεν ήταν δυνατό το κόψιμο αυτού του σχήματος.');
        return;
      }
      // Undo-First Guarantee: ALWAYS record pre-slice state for Undo!
      suppressNextUndoRecordRef.current = false;
      updateActivePage(
        (page) => ({
          ...page,
          strokes: [...page.strokes.filter((s) => s.id !== target.id), ...pieces],
        }),
        true
      );
      setSelectedStrokeIds(pieces.map((p) => p.id));
      showToast(
        preset === 'quarter-split'
          ? '🍕 Αποκόπηκε το ¼ έξω από το σχήμα (¼ + ¾) — σύρε τα ξεχωριστά!'
          : `🍕 Το σχήμα κόπηκε σε ${pieces.length} ίσα ανεξάρτητα κομμάτια!`
      );
    },
    [activePage, selectedStrokeIds, shapeSliceStyle, updateActivePage, showToast]
  );

  // Photoshop / Illustrator Pathfinder Boolean Shape Operations (Ένωση, Τομή, Αφαίρεση, Εκτός Τομής, Τεμαχισμός)
  const handleApplyBooleanShapeOp = useCallback(
    (...args: Parameters<ReturnType<typeof createHandleApplyBooleanShapeOp>>) =>
      createHandleApplyBooleanShapeOp({ activePage, getNextPageZOrder, selectedStrokeIds, setSelectedStrokeIds, showToast, suppressNextUndoRecordRef, updateActivePage })(...args),
    [activePage, selectedStrokeIds, updateActivePage, showToast]
  );

  // Illustrator / Photoshop Multi-Object Align & Distribute
  const handleAlignSelected = useCallback(
    (...args: Parameters<ReturnType<typeof createHandleAlignSelected>>) =>
      createHandleAlignSelected({ activePage, getStrokeSamplePoints, getTextVisualBounds, selectedImageId, selectedImageIds, selectedLassoTextIds, selectedStrokeIds, selectedTextId, showToast, updateActivePage })(...args),
    [
      activePage.strokes,
      activePage.images,
      activePage.texts,
      selectedStrokeIds,
      selectedImageId,
      selectedImageIds,
      selectedLassoTextIds,
      selectedTextId,
      getTextVisualBounds,
      updateActivePage,
      showToast,
    ]
  );

  const insertImageDataUrlOnPage = useCallback(
    (...args: Parameters<ReturnType<typeof createInsertImageDataUrlOnPage>>) =>
      createInsertImageDataUrlOnPage({ activeLayerId, activeNotebook, getNextPageZOrder, imageElementsCacheRef, lastLassoEmptyTapPtRef, renderStaticSceneRef, setActiveTool, setSelectedImageId, setSelectedStrokeIds, showToast, staticPageRenderCacheRef, triggerSmartAutoTagsForNotebook, updateActivePage })(...args),
    [activeLayerId, activeNotebook, updateActivePage, showToast, triggerSmartAutoTagsForNotebook]
  );

  const applyTightLassoCropToImage = useCallback(
    (...args: Parameters<ReturnType<typeof createApplyTightLassoCropToImage>>) =>
      createApplyTightLassoCropToImage({ activeNotebook, imageElementsCacheRef, triggerSmartAutoTagsForNotebook, updateActivePage })(...args),
    [activeNotebook, triggerSmartAutoTagsForNotebook, updateActivePage]
  );

  // Crop any of the 4 sides (top, right, bottom, left) of a selected image inward by dragging its Side Crop Bar!
  const applySideEdgeCropToImage = useCallback(
    (...args: Parameters<ReturnType<typeof createApplySideEdgeCropToImage>>) =>
      createApplySideEdgeCropToImage({ imageElementsCacheRef, showToast, updateActivePage })(...args),
    [updateActivePage, showToast]
  );

  const lastLassoEmptyTapPtRef = useRef<{ x: number; y: number } | null>(null);

  const pasteFromInternalClipboard = useCallback(
    (...args: Parameters<ReturnType<typeof createPasteFromInternalClipboard>>) =>
      createPasteFromInternalClipboard({ activeLayerId, activePage, getNextPageZOrder, heatSim, internalClipboardRef, lastLassoEmptyTapPtRef, setActiveNodeStrokeId, setActiveTool, setSelectedImageId, setSelectedImageIds, setSelectedLassoTextIds, setSelectedStrokeIds, setSelectedTextId, showToast, updateActivePage })(...args),
    [activeLayerId, activePage.layers, updateActivePage, showToast]
  );

  const handlePaste = useCallback(
    (...args: Parameters<ReturnType<typeof createHandlePaste>>) =>
      createHandlePaste({ activeLayerId, hasExternalFocusSinceInternalCopyRef, insertImageDataUrlOnPage, internalClipboardRef, lastLassoEmptyTapPtRef, lastPasteHandledAtRef, pasteFromInternalClipboard, setSelectedTextId, showToast, strokeColor, updateActivePage })(...args),
    [insertImageDataUrlOnPage, pasteFromInternalClipboard, updateActivePage, strokeColor, activeLayerId, showToast]
  );

  // Global Paste event listener (handles Ctrl+V / Cmd+V / iPad 3-finger Paste / Safari native Paste callout)
  useEffect(() => runAppEffect_20({ activeLayerId, editingTextId, hasExternalFocusSinceInternalCopyRef, insertImageDataUrlOnPage, internalClipboardRef, lastLassoEmptyTapPtRef, lastPasteHandledAtRef, pasteFromInternalClipboard, setSelectedTextId, showMathModal, showToast, strokeColor, updateActivePage, viewMode }), [
    viewMode,
    editingTextId,
    showMathModal,
    insertImageDataUrlOnPage,
    pasteFromInternalClipboard,
    strokeColor,
    activeLayerId,
    updateActivePage,
    showToast,
  ]);

  const getDefaultTextLineHeight = (fontFamily?: TextFontStyle): number =>
    fontFamily === 'marker' ? 1.44 : 1.18;

  const renderPopStyledWords = (...args: Parameters<ReturnType<typeof createRenderPopStyledWords>>) =>
    createRenderPopStyledWords({  })(...args);

  const getTextShadowCss = (hasShadow?: boolean, fontSize: number = 20): string | undefined => {
    if (!hasShadow) return undefined;
    const x = Math.max(1.1, Number((fontSize * 0.045).toFixed(1)));
    const y = Math.max(1.5, Number((fontSize * 0.065).toFixed(1)));
    const blur = Math.max(1.8, Number((fontSize * 0.075).toFixed(1)));
    return `${x}px ${y}px ${blur}px rgba(15, 23, 42, 0.48)`;
  };

  const getTextFontCss = (...args: Parameters<ReturnType<typeof createGetTextFontCss>>) =>
    createGetTextFontCss({  })(...args);

  // Native SVG <text>/<tspan> renderer for Library & Page Thumbnails.
  // Scales 100% accurately inside <svg viewBox="0 0 943 1334"> on both iPadOS WebKit/PWA and macOS
  // (unlike <foreignObject>, which iPadOS Safari renders in unscaled screen pixels),
  // while using real 2D Canvas ctx.measureText() word-wrapping so lines match tx.boxWidth without overlapping.
  const renderSvgPageTextsPreview = (...args: Parameters<ReturnType<typeof createRenderSvgPageTextsPreview>>) =>
    createRenderSvgPageTextsPreview({ getDefaultTextLineHeight, getTextFontCss, textMeasureCtxRef })(...args);

  useEffect(() => {
    const activeId = selectedTextId || editingTextId;
    if (!activeId || (activeTextRangeRef.current && activeTextRangeRef.current.textId !== activeId)) {
      activeTextRangeRef.current = null;
      setActiveTextRange(null);
    }
  }, [selectedTextId, editingTextId]);

  const getActiveRangeForText = useCallback(
    (txtId: string, textLen: number): { start: number; end: number } | null => {
      if (!txtId || textLen <= 0) return null;
      const domBox = document.querySelector(`[data-text-id="${txtId}"]`);
      const textarea = domBox?.querySelector('textarea') as HTMLTextAreaElement | null;
      if (
        textarea &&
        typeof textarea.selectionStart === 'number' &&
        typeof textarea.selectionEnd === 'number' &&
        textarea.selectionEnd > textarea.selectionStart
      ) {
        const s = Math.max(0, Math.min(textLen, textarea.selectionStart));
        const e = Math.max(0, Math.min(textLen, textarea.selectionEnd));
        if (e > s) return { start: s, end: e };
      }
      const saved = activeTextRangeRef.current;
      if (saved && saved.textId === txtId && saved.end > saved.start) {
        const s = Math.max(0, Math.min(textLen, saved.start));
        const e = Math.max(0, Math.min(textLen, saved.end));
        if (e > s) return { start: s, end: e };
      }
      return null;
    },
    []
  );

  const getRangeEffectiveStyle = useCallback(
    (...args: Parameters<ReturnType<typeof createGetRangeEffectiveStyle>>) =>
      createGetRangeEffectiveStyle({  })(...args),
    []
  );

  const getEffectiveTextShadow = useCallback(
    (txt: TextObject): boolean => {
      const len = (txt.text || '').length;
      if (!txt.isMath && len > 0 && txt.spans && txt.spans.length > 0) {
        return getRangeEffectiveStyle(txt, 0, len).shadow;
      }
      return Boolean(txt.shadow);
    },
    [getRangeEffectiveStyle]
  );

  const getEffectiveTextBold = useCallback(
    (txt: TextObject): boolean => {
      const len = (txt.text || '').length;
      if (!txt.isMath && len > 0 && txt.spans && txt.spans.length > 0) {
        return getRangeEffectiveStyle(txt, 0, len).bold;
      }
      return Boolean(txt.bold) || txt.fontFamily === 'calligraphic-bold';
    },
    [getRangeEffectiveStyle]
  );

  const getEffectiveTextFontFamily = useCallback(
    (txt: TextObject): TextFontStyle => {
      const len = (txt.text || '').length;
      if (!txt.isMath && len > 0 && txt.spans && txt.spans.length > 0) {
        const eff = getRangeEffectiveStyle(txt, 0, len).fontFamily;
        return eff === 'calligraphic-bold' ? 'calligraphic' : eff;
      }
      const raw = txt.fontFamily || 'sans';
      return raw === 'calligraphic-bold' ? 'calligraphic' : raw;
    },
    [getRangeEffectiveStyle]
  );

  const applyStyleToTextRange = useCallback(
    (...args: Parameters<ReturnType<typeof createApplyStyleToTextRange>>) =>
      createApplyStyleToTextRange({  })(...args),
    []
  );

  const adjustTextSpansOnEdit = useCallback(
    (...args: Parameters<ReturnType<typeof createAdjustTextSpansOnEdit>>) =>
      createAdjustTextSpansOnEdit({  })(...args),
    []
  );

  // Reflows single line-wrap newlines (\n) inside a sentence/paragraph into normal spaces (' ')
  // while preserving Shift+Enter permanent line breaks (\u200B\n), double-newline paragraph breaks (\n\n),
  // and bullet/numbered list items, so that dragging a text box wider/narrower pulls words from lower lines up
  // (or pushes them down) smoothly unless locked with Shift+Enter!
  const reflowTextForResponsiveBox = useCallback((rawText: string): string => {
    if (!rawText || !rawText.includes('\n')) return rawText;
    const lines = rawText.split(/\r?\n/);
    if (lines.length <= 1) return rawText;
    const firstHasPerm = lines[0].endsWith('\u200B');
    let out = lines[0].replace(/\u200B+$/, '').trimEnd() + (firstHasPerm ? '\u200B' : '');
    for (let i = 1; i < lines.length; i++) {
      const prevRaw = lines[i - 1];
      const hasPermanentBreak = prevRaw.endsWith('\u200B');
      const curHasPerm = lines[i].endsWith('\u200B');
      const prev = prevRaw.replace(/\u200B/g, '').trim();
      const rawLineNoPerm = lines[i].replace(/\u200B+$/, '');
      const hasLeadingIndent = /^[ \t]{2,}\S/.test(rawLineNoPerm);
      const curPreserved = rawLineNoPerm.trimEnd() + (curHasPerm ? '\u200B' : '');
      const curTrimmed = rawLineNoPerm.trimStart() + (curHasPerm ? '\u200B' : '');
      const curClean = curTrimmed.replace(/\u200B/g, '');
      const isBulletOrNumbered = /^(?:[-•*▪‣]|\d+[.)]|[α-ωΑ-Ωa-zA-Z][.)])\s/.test(curClean);
      if (
        hasPermanentBreak ||
        hasLeadingIndent ||
        prev.length === 0 ||
        curClean.length === 0 ||
        isBulletOrNumbered
      ) {
        if ((hasPermanentBreak || hasLeadingIndent) && !out.endsWith('\u200B')) {
          out += '\u200B';
        }
        out += '\n' + (hasPermanentBreak || hasLeadingIndent ? curPreserved : curTrimmed);
      } else {
        out = out.replace(/\u200B+$/, '');
        out += (out.endsWith(' ') ? '' : ' ') + curTrimmed;
      }
    }
    return out;
  }, []);

  // Computes the maximum font size (8px..96px) so that the entire text fits inside (boxW, boxH)
  // both horizontally (wrapping words into lines of width <= availW without clipping a word) and vertically (all wrapped lines <= availH).
  const computeMaxFitFontSizeForBox = useCallback(
    (...args: Parameters<ReturnType<typeof createComputeMaxFitFontSizeForBox>>) =>
      createComputeMaxFitFontSizeForBox({ getDefaultTextLineHeight, getTextFontCss, textMeasureCtxRef })(...args),
    []
  );

  const measureWrappedTextLayout = useCallback(
    (...args: Parameters<ReturnType<typeof createMeasureWrappedTextLayout>>) =>
      createMeasureWrappedTextLayout({ getDefaultTextLineHeight, getTextFontCss, textMeasureCtxRef })(...args),
    []
  );

  // Converts any visual soft-wrapped lines inside maxBoxW into explicit '\n' line breaks
  // (preserving '\u200B\n' Shift+Enter breaks) so diagonal corner resizing locks visual lines
  // while side handles can still unwrap soft-wrapped lines later via reflowTextForResponsiveBox.
  const bakeSoftWrappedLinesForBox = useCallback(
    (...args: Parameters<ReturnType<typeof createBakeSoftWrappedLinesForBox>>) =>
      createBakeSoftWrappedLinesForBox({ getTextFontCss, textMeasureCtxRef })(...args),
    []
  );

  const releaseActiveTextBox = useCallback(
    (...args: Parameters<ReturnType<typeof createReleaseActiveTextBox>>) =>
      createReleaseActiveTextBox({ draggingTextRef, editingTextId, isSamePageStateForUndo, lastTextCreatedTimeRef, pendingCaretSelectionRef, selectedTextId, setEditingCaretRange, setEditingTextId, setSelectedTextId, setUndoStack, textEditUndoRecordedForIdRef, undoStackRef, updateActivePage })(...args),
    [editingTextId, selectedTextId, isSamePageStateForUndo, updateActivePage]
  );

  const resolveTextResizeHandleFromRect = useCallback(
    (
      clientX: number,
      clientY: number,
      rect: DOMRect,
      hitRadius = 14
    ): 'n' | 's' | 'e' | 'w' | 'nw' | 'ne' | 'sw' | 'se' | null => {
      const cx = (rect.left + rect.right) / 2;
      const cy = (rect.top + rect.bottom) / 2;
      const handles: {
        id: 'nw' | 'ne' | 'sw' | 'se' | 'n' | 's' | 'w' | 'e';
        x: number;
        y: number;
      }[] = [
        { id: 'nw', x: rect.left, y: rect.top },
        { id: 'ne', x: rect.right, y: rect.top },
        { id: 'sw', x: rect.left, y: rect.bottom },
        { id: 'se', x: rect.right, y: rect.bottom },
        { id: 'n', x: cx, y: rect.top },
        { id: 's', x: cx, y: rect.bottom },
        { id: 'w', x: rect.left, y: cy },
        { id: 'e', x: rect.right, y: cy },
      ];
      let bestId: 'n' | 's' | 'e' | 'w' | 'nw' | 'ne' | 'sw' | 'se' | null = null;
      let bestDist = hitRadius;
      for (const h of handles) {
        const d = Math.hypot(clientX - h.x, clientY - h.y);
        if (d <= bestDist) {
          bestDist = d;
          bestId = h.id;
        }
      }
      return bestId;
    },
    []
  );

  const applyTextDragMove = useCallback(
    (...args: Parameters<ReturnType<typeof createApplyTextDragMove>>) =>
      createApplyTextDragMove({ activeNotebook, activePage, activePageIndex, adjustTextSpansOnEdit, bakeSoftWrappedLinesForBox, draggingTextRef, getDefaultTextLineHeight, measureWrappedTextLayout, pinchStateRef, pushUndoSnapshot, reflowTextForResponsiveBox, setTextFontSize, textSmartAlignBridgeRef, updateActivePage, zoomRef })(...args),
    [
      activeNotebook.pages,
      activePage,
      activePageIndex,
      adjustTextSpansOnEdit,
      bakeSoftWrappedLinesForBox,
      computeMaxFitFontSizeForBox,
      measureWrappedTextLayout,
      pushUndoSnapshot,
      updateActivePage,
    ]
  );

  const getTextCaretAndWordAtPoint = useCallback(
    (...args: Parameters<ReturnType<typeof createGetTextCaretAndWordAtPoint>>) =>
      createGetTextCaretAndWordAtPoint({  })(...args),
    []
  );

  const focusAndPlaceCaretInTextBox = useCallback(
    (...args: Parameters<ReturnType<typeof createFocusAndPlaceCaretInTextBox>>) =>
      createFocusAndPlaceCaretInTextBox({ activeTextRangeRef, lastProgrammaticSelectionTimeRef, pendingCaretSelectionRef, setActiveTextRange, setEditingCaretRange, setEditingTextId, setSelectedLassoTextIds, setSelectedTextId })(...args),
    []
  );

  const finishTextDrag = useCallback(
    (...args: Parameters<ReturnType<typeof createFinishTextDrag>>) =>
      createFinishTextDrag({ activeNotebook, activePage, draggingTextRef, focusAndPlaceCaretInTextBox, getTextCaretAndWordAtPoint, lastTextTapRef, measureWrappedTextLayout, textSmartAlignBridgeRef, updateActivePage })(...args),
    [
    activeNotebook.pages,
    activePage,
    focusAndPlaceCaretInTextBox,
    getTextCaretAndWordAtPoint,
    measureWrappedTextLayout,
    updateActivePage,
  ]
  );

  useEffect(() => runAppEffect_21({ applyTextDragMove, draggingTextRef, finishTextDrag, lastProgrammaticSelectionTimeRef, pendingCaretSelectionRef, pinchStateRef, textSmartAlignBridgeRef }), [applyTextDragMove, finishTextDrag]);

  // 120Hz 2-FINGER PINCH-TO-ZOOM & PAN + 1-FINGER OUTSIDE-PAGE SCROLL + WORD-STYLE CONTINUOUS MULTI-PAGE SCROLL
  useEffect(() => runCanvasTouchAndWheelEffect({ activeCanvasRef, activeCtxRef, activeNodeStrokeId, activePage, activePointerIdRef, activePointerTypeRef, activeTool, applyPaperTransformDirect, applyTextDragMove, cancelScrollMomentum, canvasRectRef, checkPullToAddPageHold, commitLiveEraserStateIfNeeded, currentStrokePtsRef, draggingAtomHandleRef, draggingForceHandleRef, draggingNodeIdx, draggingProposalCornerRef, draggingSpringAmpHandleRef, draggingSpringGraphRef, draggingSpringGraphResizeRef, draggingSpringMassRef, draggingTextRef, editingTextId, fingerEmptyTapTrackRef, handleRedo, handleUndo, holdTimerRef, isClientPointOnSelectableOrLasso, isDraggingSelectionRef, isDrawingRef, isMultiPageSpreadEnabledRef, lassoPolygonRef, lastFingerEmptyTapRef, lastNonEraserToolRef, lastPenActivityTimeRef, navigateAppHistory, outsidePanDragRef, panRef, paperTransformElRef, pencilOnlyMode, pinchStateRef, releaseActiveTextBox, selectedImageId, selectedImageIds, selectedLassoTextIds, selectedReactionSimIdRef, selectedSpringGraphKey, selectedStrokeIds, selectedTextId, selectionTransformRef, setActiveNodeStrokeId, setActiveTool, setImageCropMode, setPan, setSelectedImageId, setSelectedImageIds, setSelectedLassoTextIds, setSelectedReactionSimId, setSelectedSpringGraphKey, setSelectedStrokeIds, setSqueezePalettePos, setZoom, showToast, snappedCurrentStrokeRef, startScrollMomentum, stopPullToAddPageHold, syncActivePageFromPanY, triggerPageControlsVisibility, updateActivePage, viewMode, workspaceRef, zoomRef, CANVAS_DPR }), [
    viewMode,
    pencilOnlyMode,
    activeTool,
    selectedStrokeIds,
    selectedImageId,
    activeNodeStrokeId,
    selectedTextId,
    editingTextId,
    releaseActiveTextBox,
    isClientPointInLassoSelection,
    isClientPointOnSelectableOrLasso,
    applyPaperTransformDirect,
    applyTextDragMove,
    syncActivePageFromPanY,
    checkPullToAddPageHold,
    stopPullToAddPageHold,
    cancelScrollMomentum,
    startScrollMomentum,
    handleUndo,
    handleRedo,
    showToast,
    navigateAppHistory,
  ]);

  const clearActiveOverlay = () => {
    const c = activeCanvasRef.current;
    const ctx = activeCtxRef.current;
    if (!c || !ctx) return;
    ctx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);
    ctx.clearRect(0, 0, c.width / CANVAS_DPR, c.height / CANVAS_DPR);
    if (!isTvReceiverModeRef.current && liveTvSenderRef.current) {
      liveTvSenderRef.current.sendLiveInk({
        active: false,
        pageId: activePage.id,
        isLaser: false,
        tool: 'pen',
        color: strokeColor,
        width: strokeWidth,
        opacity: 1,
        pts: [],
      });
    }
  };

  const cancelLaserTimers = () => {
    if (laserClearTimerRef.current) {
      window.clearTimeout(laserClearTimerRef.current);
      laserClearTimerRef.current = null;
    }
    if (laserFadeRafRef.current) {
      window.cancelAnimationFrame(laserFadeRafRef.current);
      laserFadeRafRef.current = null;
    }
  };

  const clearGlobalLaserCanvas = () => {
    const c = globalLaserCanvasRef.current;
    if (!c) return;
    const ctx = globalLaserCtxRef.current || c.getContext('2d');
    if (!ctx) return;
    const dpr = window.devicePixelRatio || CANVAS_DPR || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  };

  // Render Persistent Red Laser Pointer Strokes on the Active Page Overlay Canvas
  // (Draws strictly on the page so finger scrolling outside/on-page works freely and laser strokes track page coordinates)
  const renderLaserOverlay = (...args: Parameters<ReturnType<typeof createRenderLaserOverlay>>) =>
    createRenderLaserOverlay({ activeCanvasRef, activeCtxRef, activePage, currentStrokePtsRef, isTvReceiverModeRef, laserStrokesRef, lastWetInkBroadcastMsRef, liveTvSenderRef, CANVAS_DPR })(...args);

  const handleGlobalLaserPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activeTool !== 'laser') return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    cancelLaserTimers();
    isLaserDrawingRef.current = true;
    currentStrokePtsRef.current = [{ x: e.clientX, y: e.clientY }];
    renderLaserOverlay(1);
  };

  const handleGlobalLaserPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activeTool !== 'laser' || !isLaserDrawingRef.current) return;
    e.preventDefault();
    cancelLaserTimers();
    const nativeEv = e.nativeEvent;
    const coalesced =
      typeof nativeEv.getCoalescedEvents === 'function'
        ? nativeEv.getCoalescedEvents()
        : [nativeEv];
    const pts = currentStrokePtsRef.current;
    for (const ce of coalesced) {
      const pt = { x: ce.clientX, y: ce.clientY };
      if (pts.length === 0 || distance(pts[pts.length - 1], pt) >= 1.0) {
        pts.push(pt);
      }
    }
    renderLaserOverlay(1);
  };

  const handleGlobalLaserPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activeTool !== 'laser') return;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {}
    isLaserDrawingRef.current = false;
    if (currentStrokePtsRef.current.length > 0) {
      laserStrokesRef.current.push([...currentStrokePtsRef.current]);
      currentStrokePtsRef.current = [];
    }
    cancelLaserTimers();
    renderLaserOverlay(1);
    laserClearTimerRef.current = window.setTimeout(() => {
      laserClearTimerRef.current = null;
      if (isLaserDrawingRef.current) return;
      const fadeStart = performance.now();
      const fadeDurationMs = 280;
      const stepFade = (now: number) => {
        if (isLaserDrawingRef.current) {
          laserFadeRafRef.current = null;
          return;
        }
        const t = Math.min(1, (now - fadeStart) / fadeDurationMs);
        if (t < 1) {
          const alpha = Math.pow(1 - t, 1.4);
          renderLaserOverlay(alpha);
          laserFadeRafRef.current = window.requestAnimationFrame(stepFade);
        } else {
          laserFadeRafRef.current = null;
          laserStrokesRef.current = [];
          clearGlobalLaserCanvas();
        }
      };
      laserFadeRafRef.current = window.requestAnimationFrame(stepFade);
    }, 800);
  };

  // Reset & clean laser overlay whenever user leaves laser tool
  useEffect(() => {
    if (activeTool !== 'laser') {
      cancelLaserTimers();
      isLaserDrawingRef.current = false;
      laserStrokesRef.current = [];
      currentStrokePtsRef.current = [];
      clearGlobalLaserCanvas();
      clearActiveOverlay();
    }
  }, [activeTool]);

  // ============================================================================
  // NAMED LASSO CIRCUIT SIMULATION HELPERS (sim01, sim02, ... — 1 Active at a Time)
  // ============================================================================
  const getAllNotebookCircuitSims = (
    nb: Notebook = activeNotebook
  ): { pageId: string; pageIdx: number; sim: CircuitSimConfig }[] =>
    getAllNotebookCircuitSimsHelper(nb);

  // Sync circuit simulation controls (switch state, flow direction, electrons, speed, track) when active sim, page or file changes
  const lastActiveCircuitSimKeyRef = useRef<string | null>(null);
  const lastDetectedSimIdRef = useRef<string | null>(null);
  useEffect(() => {
    const curSim = getActiveCircuitSim(activePage);
    const key = curSim
      ? `${activeNotebook.id}:${activePage.id}:${curSim.id}`
      : `${activeNotebook.id}:${activePage.id}:none`;
    if (key !== lastActiveCircuitSimKeyRef.current) {
      lastActiveCircuitSimKeyRef.current = key;
      lastDetectedSimIdRef.current = curSim?.id || null;
      if (curSim) {
        setSimCircuitSwitchClosed(Boolean(curSim.switchClosed));
        if (curSim.flowDirection) {
          setSimFlowDirection(curSim.flowDirection);
          setSimParticleStyle(
            curSim.flowDirection === 'conventional' ? 'blue-electrons' : 'green-energy'
          );
        }
        if (typeof curSim.showElectrons === 'boolean') {
          setSimShowElectrons(curSim.showElectrons);
        }
        if (typeof curSim.speedMultiplier === 'number') {
          setSimSpeedMultiplier(curSim.speedMultiplier);
        }
        if (typeof curSim.showDarkWireTrack === 'boolean') {
          setSimShowDarkWireTrack(curSim.showDarkWireTrack);
        }
      } else {
        setSimCircuitSwitchClosed(false);
      }
    }
  }, [activeNotebook.id, activePage.id, activePage.activeCircuitSimId, activePage.circuitSims]);

  const getNextDefaultSimName = (page?: NotePage): string =>
    getNextDefaultCircuitSimName(activeNotebook, page);

  // Auto-deduplicate any identical default sim names (e.g. two pages both having 'sim01') across the active notebook
  useEffect(() => {
    if (!activeNotebook.pages.some((p) => p.circuitSims && p.circuitSims.length > 0)) return;
    const seen = new Set<string>();
    let hasDuplicate = false;
    for (const p of activeNotebook.pages) {
      for (const sim of getValidCircuitSims(p)) {
        const key = sim.name.trim().toLowerCase();
        if (seen.has(key)) {
          hasDuplicate = true;
          break;
        }
        seen.add(key);
      }
      if (hasDuplicate) break;
    }
    if (!hasDuplicate) return;

    setNotebooks((prev) =>
      prev.map((nb) => {
        if (nb.id !== activeNotebook.id) return nb;
        const used = new Set<string>();
        const nextPages = nb.pages.map((p) => {
          const valid = getValidCircuitSims(p);
          if (valid.length === 0) return p;
          let pageChanged = false;
          const nextSims = (p.circuitSims || []).map((sim) => {
            const low = sim.name.trim().toLowerCase();
            if (!used.has(low)) {
              used.add(low);
              return sim;
            }
            pageChanged = true;
            for (let i = 1; i <= 99; i++) {
              const cand = `κύκλωμα${i}`;
              if (!used.has(cand)) {
                used.add(cand);
                return { ...sim, name: cand };
              }
            }
            const fallback = `κύκλωμα${used.size + 1}`;
            used.add(fallback);
            return { ...sim, name: fallback };
          });
          return pageChanged ? { ...p, circuitSims: nextSims } : p;
        });
        return { ...nb, pages: nextPages };
      })
    );
  }, [activeNotebook]);

  const lastScrollSpyCheckMsRef = useRef<number>(0);
  const checkScrollSpyActiveCircuit = useCallback(
    (...args: Parameters<ReturnType<typeof createCheckScrollSpyActiveCircuit>>) =>
      createCheckScrollSpyActiveCircuit({ activeNotebookLiveRef, getAllNotebookCircuitSims, getPageTopOffset, getStrokeBounds, lastDetectedSimIdRef, lastScrollSpyCheckMsRef, notebooksRef, setNotebooks, setSimCircuitSwitchClosed, setSimFlowDirection, setSimParticleStyle, setSimShowDarkWireTrack, setSimShowElectrons, setSimSpeedMultiplier, showSimulationPanel, simActiveCategory, simScrollAnimRef })(...args),
    [
      showSimulationPanel,
      simActiveCategory,
      getAllNotebookCircuitSims,
      getPageTopOffset,
    ]
  );
  checkScrollSpyActiveCircuitRef.current = checkScrollSpyActiveCircuit;

  const isCircuitSimVisibleInViewport = useCallback(
    (targetPageIdx: number, sim: CircuitSimConfig): boolean => {
      const page = activeNotebook.pages[targetPageIdx];
      if (!page) return false;
      const pageTopY = getPageTopOffset(targetPageIdx);
      const idSet = new Set(sim.strokeIds);
      let minY = Infinity;
      let maxY = -Infinity;
      for (const s of page.strokes) {
        if (!idSet.has(s.id)) continue;
        for (const p of s.points) {
          if (p.y < minY) minY = p.y;
          if (p.y > maxY) maxY = p.y;
        }
      }
      if (!Number.isFinite(minY)) return false;
      const screenMinY = panRef.current.y + (pageTopY + minY) * zoomRef.current;
      const screenMaxY = panRef.current.y + (pageTopY + maxY) * zoomRef.current;
      const wsHeight = workspaceRef.current?.clientHeight || window.innerHeight || 820;
      return screenMinY >= 20 && screenMaxY <= wsHeight - 20;
    },
    [activeNotebook.pages, getPageTopOffset]
  );

  const scrollToCircuitSim = useCallback(
    (...args: Parameters<ReturnType<typeof createScrollToCircuitSim>>) =>
      createScrollToCircuitSim({ activeDrawingPageIndexRef, activeNotebook, applyPaperTransformDirect, getPageTopOffset, lastDetectedSimIdRef, panRef, setActivePageIndex, simScrollAnimRef, workspaceRef, zoomRef })(...args),
    [activeNotebook.pages, getPageTopOffset, applyPaperTransformDirect]
  );

  // ============================================================================
  // SPRING & HARMONIC OSCILLATION SIMULATION ENGINE (ελ01, ελ02, ...)
  // ============================================================================
  const EMPTY_SPRING_SIMS: SpringSimConfig[] = [];
  const getValidSpringSims = (page: NotePage): SpringSimConfig[] => {
    if (!page.springSims || page.springSims.length === 0) return EMPTY_SPRING_SIMS;
    const strokeIdSet = new Set(page.strokes.map((s) => s.id));
    return page.springSims.filter(
      (sim) => strokeIdSet.has(sim.eqSpringStrokeId) && strokeIdSet.has(sim.massStrokeId)
    );
  };

  const getAllNotebookSpringSims = (
    nb: Notebook = activeNotebook
  ): { pageId: string; pageIdx: number; sim: SpringSimConfig }[] => {
    const list: { pageId: string; pageIdx: number; sim: SpringSimConfig }[] = [];
    nb.pages.forEach((p, pageIdx) => {
      const valid = getValidSpringSims(p);
      for (const sim of valid) {
        list.push({ pageId: p.id, pageIdx, sim });
      }
    });
    return list;
  };

  const getActiveSpringSim = (page: NotePage): SpringSimConfig | null => {
    const valid = getValidSpringSims(page);
    if (valid.length === 0) return null;
    return valid.find((sim) => sim.id === page.activeSpringSimId) || valid[0];
  };

  const getNextDefaultSpringSimName = (page?: NotePage): string => {
    const allEntries = getAllNotebookSpringSims(activeNotebook);
    const usedNames = new Set(allEntries.map((e) => e.sim.name.trim().toLowerCase()));
    if (page) {
      for (const s of getValidSpringSims(page)) {
        usedNames.add(s.name.trim().toLowerCase());
      }
    }
    for (let i = 1; i <= 99; i++) {
      const candidate = `ελατήριο${i}`;
      if (!usedNames.has(candidate)) return candidate;
    }
    return `ελατήριο${usedNames.size + 1}`;
  };

  // ============================================================================
  // FORCES SIMULATION ENGINE (δυν01, δυν02, ...):
  //   1. 'analysis'  : Ανάλυση Δύναμης σε Συνιστώσες (F -> Fx, Fy)
  //   2. 'synthesis' : Σύνθεση Δυνάμεων (F1 + F2 -> ΣF)
  //   3. 'incline'   : Ανάλυση Δυνάμεων σε Κεκλιμένο Επίπεδο (B, N -> Bx, By)
  //   4. 'pendulum'  : Δυνάμεις & Ανάλυση σε Απλό Εκκρεμές (B, T, ΣF -> Tx,Ty / Bx,By)
  // ============================================================================
  const getValidForceSims = (page: NotePage): ForceSimConfig[] => {
    const strokeMap = new Map(page.strokes.map((s) => [s.id, s]));
    return (page.forceSims || []).filter((sim) => {
      if (sim.primaryStrokeId) {
        const pSt = strokeMap.get(sim.primaryStrokeId);
        if (!pSt || pSt.attachedToSpringId) return false;
        // Filter out accidental un-started 'analysis' sims that were auto-bound to a branching mind-map arrow
        if (
          sim.mode === 'analysis' &&
          (!sim.step || sim.step === 0) &&
          (!sim.anMode || sim.anMode === 'none') &&
          pSt.shapeType === 'arrow' &&
          pSt.points.length >= 2
        ) {
          const p0 = pSt.points[0];
          const hasBranchingSiblingArrow = page.strokes.some(
            (other) =>
              other.id !== pSt.id &&
              (other.shapeType === 'arrow' || Boolean(other.arrowEnd)) &&
              other.points.length >= 2 &&
              Math.hypot(other.points[0].x - p0.x, other.points[0].y - p0.y) <= 45
          );
          if (hasBranchingSiblingArrow) return false;
        }
      }
      if (
        (sim.mode === 'synthesis' || sim.mode === 'incline' || sim.mode === 'pendulum') &&
        sim.secondaryStrokeId
      ) {
        const sSt = strokeMap.get(sim.secondaryStrokeId);
        if (!sSt || sSt.attachedToSpringId) return false;
      }
      return true;
    });
  };

  const getActiveForceSim = (page: NotePage): ForceSimConfig | null => {
    const valid = getValidForceSims(page);
    if (valid.length === 0) return null;
    return (
      valid.find((sim) => sim.id === page.activeForceSimId) ||
      valid.find((sim) => sim.mode === forceSimSubTab) ||
      valid[0]
    );
  };

  const getNextDefaultForceSimName = (page?: NotePage, mode?: ForceSimMode): string => {
    const effectiveMode: ForceSimMode = mode || forceSimSubTab || 'analysis';
    const prefix =
      effectiveMode === 'pendulum'
        ? 'εκκρεμές'
        : effectiveMode === 'incline'
        ? 'κεκλιμένο'
        : effectiveMode === 'synthesis'
        ? 'δυνάμεις'
        : 'δύναμη';
    const usedNames = new Set<string>();
    for (const p of activeNotebook.pages) {
      for (const s of getValidForceSims(p)) {
        usedNames.add(s.name.trim().toLowerCase());
      }
    }
    if (page) {
      for (const s of getValidForceSims(page)) {
        usedNames.add(s.name.trim().toLowerCase());
      }
    }
    for (let i = 1; i <= 99; i++) {
      const candidate = `${prefix}${i}`;
      if (!usedNames.has(candidate)) return candidate;
    }
    return `${prefix}${usedNames.size + 1}`;
  };

  const simplifyRootText = (n: number): string => {
    const rounded = Math.round(n);
    if (rounded <= 0) return '0';
    const root = Math.sqrt(rounded);
    if (Number.isInteger(root)) return root.toString();
    let outside = 1;
    let inside = rounded;
    let d = 2;
    while (d * d <= inside) {
      if (inside % (d * d) === 0) {
        inside = Math.floor(inside / (d * d));
        outside *= d;
      } else {
        d++;
      }
    }
    if (outside === 1) return `√${inside}`;
    return `${outside}√${inside}`;
  };

  const isNearExactInt = (v: number, tol = 0.035): boolean =>
    Math.abs(v - Math.round(v)) <= tol;

  const hasOpenForceCalc = (activePage.forceSims || []).some((s) => Boolean(s.showCalc));
  useEffect(() => {
    if (!hasOpenForceCalc) return;
    const onDocPointerDown = (ev: PointerEvent) => {
      const target = ev.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('[data-force-calc-toggle="true"]')) return;
      if (target.tagName === 'CANVAS') return;
      updateActivePage(
        (page) => ({
          ...page,
          forceSims: (page.forceSims || []).map((s) =>
            s.showCalc ? { ...s, showCalc: false } : s
          ),
        }),
        false
      );
    };
    window.addEventListener('pointerdown', onDocPointerDown, true);
    return () => window.removeEventListener('pointerdown', onDocPointerDown, true);
  }, [hasOpenForceCalc]);

  const isForceSimAtIntegerValues = (...args: Parameters<ReturnType<typeof createIsForceSimAtIntegerValues>>) =>
    createIsForceSimAtIntegerValues({ isNearExactInt })(...args);

  const buildForceArrowStroke = (
    id: string,
    ox: number,
    oy: number,
    tx: number,
    ty: number,
    color: string,
    layerId: string,
    groupId?: string,
    shapeType: 'spring-pointer' | 'arrow' = 'arrow'
  ): StrokeObject => ({
    id,
    tool: 'pen',
    color,
    width: 3.4,
    opacity: 1,
    lineStyle: 'solid',
    arrowEnd: true,
    isShape: true,
    shapeType,
    layerId,
    groupId,
    points: [
      { x: ox, y: oy, pressure: 0.7 },
      { x: tx, y: ty, cx: (ox + tx) / 2, cy: (oy + ty) / 2, pressure: 0.7 },
    ],
  });

  const attachVectorsForSynthesis = (...args: Parameters<ReturnType<typeof createAttachVectorsForSynthesis>>) =>
    createAttachVectorsForSynthesis({ buildForceArrowStroke, forceSimAnimRef, getNextDefaultForceSimName, getValidForceSims, setActiveNodeStrokeId, setForceSimAnim, setForceSimSubTab, setSelectedStrokeIds, showToast, updateActivePage })(...args);

  // ========================================================================
  // MAGNETIC PENDULUM & INCLINE ASSEMBLY (Hand-Drawn Pencil + Shapes First!)
  // 1) snapAndAttachRodToSupport: Snaps a drawn string/line (νήμα) to a ceiling line (ταβάνι)
  // 2) attachBobToRodForPendulum: Snaps a circle/sphere (σφαιρίδιο) to the bottom of the string & activates Pendulum Sim!
  // 3) attachBlockToInclineForSim: Snaps a rectangle/body onto an inclined plane & activates Incline Sim!
  // 4) registerOrActivateForceSimFromLasso: Classifies Lasso-selected strokes into Analysis, Synthesis, Pendulum, or Incline!
  // ========================================================================
  const snapAndAttachRodToSupport = (...args: Parameters<ReturnType<typeof createSnapAndAttachRodToSupport>>) =>
    createSnapAndAttachRodToSupport({ setActiveNodeStrokeId, setSelectedStrokeIds, showToast, updateActivePage })(...args);

  const attachBobToRodForPendulum = (...args: Parameters<ReturnType<typeof createAttachBobToRodForPendulum>>) =>
    createAttachBobToRodForPendulum({ getNextDefaultForceSimName, getStrokeBounds, getValidForceSims, pendulumPhysRef, setActiveNodeStrokeId, setForceSimSubTab, setSelectedStrokeIds, showToast, updateActivePage })(...args);

  const attachBlockToInclineForSim = (...args: Parameters<ReturnType<typeof createAttachBlockToInclineForSim>>) =>
    createAttachBlockToInclineForSim({ activeLayerId, getNextDefaultForceSimName, getStrokeBounds, getValidForceSims, setActiveNodeStrokeId, setForceSimSubTab, setSelectedStrokeIds, showToast, suppressNextUndoRecordRef, updateActivePage })(...args);

  const registerOrActivateForceSimFromLasso = (...args: Parameters<ReturnType<typeof createRegisterOrActivateForceSimFromLasso>>) =>
    createRegisterOrActivateForceSimFromLasso({ activePage, attachBlockToInclineForSim, attachBobToRodForPendulum, attachVectorsForSynthesis, getStrokeBounds, handleForceSimAction, selectedStrokeIds, setShowSimulationPanel, setSimActiveCategory, showToast })(...args);

  const triggerForceSimStep = (
    simId: string,
    nextStep: number,
    autoChainToStep?: number,
    durationMs = 600
  ) => {
    const animObj = {
      simId,
      targetStep: nextStep,
      startTime: performance.now(),
      durationMs,
      autoChainToStep,
    };
    forceSimAnimRef.current = animObj;
    setForceSimAnim(animObj);
    updateActivePage(
      (page) => ({
        ...page,
        forceSims: (page.forceSims || []).map((s) =>
          s.id === simId ? { ...s, step: nextStep } : s
        ),
      }),
      false
    );
  };

  const createOrActivateForceSim = (mode: ForceSimMode, forceCreateNew = false) =>
    runLazyForceSimActivator(
      { activeLayerId, activePage, buildForceArrowStroke, getNextDefaultForceSimName, getValidForceSims, pendulumPhysRef, setForceSimSubTab, updateActivePage },
      mode,
      forceCreateNew
    );

  const togglePendulumStopwatch = () => {
    setShowPendulumStopwatch((prev) => {
      const next = !prev;
      if (next) {
        if (!hasUserCustomizedPendulumStopwatchRef.current) {
          let simEl: HTMLElement | null = null;
          if (typeof document !== 'undefined') {
            simEl = document.querySelector('[data-popover-panel="simulation"]');
          }
          const simRect = simEl?.getBoundingClientRect();
          const simW = simRect ? Math.round(simRect.width) : 304;
          const simLeft = simRect ? Math.round(simRect.left) : simPanelPos.x;
          const simBottom = simRect ? Math.round(simRect.bottom) : simPanelPos.y + 430;
          const targetY = Math.max(16, Math.min(window.innerHeight - 200, simBottom + 12));
          setPendulumStopwatchWidth(simW);
          setPendulumStopwatchPos({ x: simLeft, y: targetY });
        } else {
          setPendulumStopwatchPos((cur) => {
            if (
              cur.x > window.innerWidth - 60 ||
              cur.y > window.innerHeight - 60 ||
              cur.x < 10
            ) {
              return {
                x: Math.max(10, Math.min(window.innerWidth - pendulumStopwatchWidth - 10, cur.x)),
                y: Math.max(10, Math.min(window.innerHeight - 120, cur.y)),
              };
            }
            return cur;
          });
        }
      }
      return next;
    });
  };

  const toggleHeatStopwatch = (...args: Parameters<ReturnType<typeof createToggleHeatStopwatch>>) =>
    createToggleHeatStopwatch({ hasUserCustomizedHeatStopwatchRef, heatSim, heatStopwatchWidth, setHeatStopwatchElapsedMs, setHeatStopwatchPos, setHeatStopwatchRunning, setHeatStopwatchWidth, setShowHeatStopwatch, showPendulumStopwatch, simPanelPos })(...args);

  const handleForceSimAction = (sim: ForceSimConfig | null, action: string) => {
    runLazyForceSimAction(sim, action, {
      activePage,
      attachVectorsForSynthesis,
      buildForceArrowStroke,
      forceSimAnimRef,
      getNextDefaultForceSimName,
      getNextPageZOrder,
      getValidForceSims,
      pendulumPhysRef,
      setActiveNodeStrokeId,
      setForceSimAnim,
      setForceSimSubTab,
      setPendulumStopwatchRunning,
      setSelectedStrokeIds,
      showPendulumStopwatch,
      togglePendulumStopwatch,
      triggerForceSimStep,
      updateActivePage,
    });
  };

  // ============================================================================
  // ΠΡΟΣΟΜΟΙΩΣΗ ΔΟΜΗΣ ΑΤΟΜΟΥ & ΧΗΜΙΚΩΝ ΔΕΣΜΩΝ (Bohr Orbits, 2-2 Electrons, Bonds)
  // ============================================================================
  const getValidAtomSims = useCallback((page: NotePage): AtomSimConfig[] => {
    return (page.atomSims || [])
      .filter((s) => s && Array.isArray(s.atoms) && s.atoms.length > 0)
      .map((s) => ({
        ...s,
        atoms: normalizeCovalentAtomPositions(s.atoms, s.bonds),
      }));
  }, []);

  const getNextDefaultAtomSimName = useCallback(
    (page: NotePage): string => {
      const used = new Set<string>();
      for (const p of activeNotebook.pages) {
        for (const s of getValidAtomSims(p)) {
          used.add(s.name.trim().toLowerCase());
        }
      }
      for (const s of getValidAtomSims(page)) {
        used.add(s.name.trim().toLowerCase());
      }
      for (let i = 1; i <= 99; i++) {
        const candidate = `άτομο${i}`;
        if (!used.has(candidate)) return candidate;
      }
      return `άτομο${used.size + 1}`;
    },
    [activeNotebook.pages, getValidAtomSims]
  );

  const getActiveAtomSim = useCallback(
    (page: NotePage): AtomSimConfig | null => {
      const valid = getValidAtomSims(page);
      if (valid.length === 0) return null;
      if (page.activeAtomSimId) {
        const found = valid.find((s) => s.id === page.activeAtomSimId);
        if (found) return found;
      }
      return valid[valid.length - 1];
    },
    [getValidAtomSims]
  );

  const computeReactionBondsForAtomSim = useCallback(
    (...args: Parameters<ReturnType<typeof createComputeReactionBondsForAtomSim>>) =>
      createComputeReactionBondsForAtomSim({  })(...args),
    []
  );

  const triggerAtomReactionAnimation = useCallback(
    (...args: Parameters<ReturnType<typeof createTriggerAtomReactionAnimation>>) =>
      createTriggerAtomReactionAnimation({ atomReactionAnimRef, computeReactionBondsForAtomSim, setAtomReactionAnim, updateActivePage })(...args),
    [computeReactionBondsForAtomSim, updateActivePage]
  );

  const registerOrActivateAtomSimFromLasso = useCallback(
    (...args: Parameters<ReturnType<typeof createRegisterOrActivateAtomSimFromLasso>>) =>
      createRegisterOrActivateAtomSimFromLasso({ activePage, getActiveAtomSim, getNextDefaultAtomSimName, getValidAtomSims, selectedStrokeIds, setActiveNodeStrokeId, setSelectedStrokeIds, setShowPeriodicTableModal, setShowSimulationPanel, setSimActiveCategory, showToast, updateActivePage })(...args),
    [
    activePage,
    selectedStrokeIds,
    getValidAtomSims,
    getActiveAtomSim,
    getNextDefaultAtomSimName,
    updateActivePage,
  ]
  );

  const assignPeriodicElementToAtomSim = useCallback(
    (...args: Parameters<ReturnType<typeof createAssignPeriodicElementToAtomSim>>) =>
      createAssignPeriodicElementToAtomSim({ activePage, getActiveAtomSim, getNextDefaultAtomSimName, getValidAtomSims, selectedStrokeIds, setActiveNodeStrokeId, setSelectedStrokeIds, updateActivePage })(...args),
    [
      selectedStrokeIds,
      activePage,
      getValidAtomSims,
      getActiveAtomSim,
      getNextDefaultAtomSimName,
      updateActivePage,
    ]
  );

  const bondAtomsByElectronDrag = useCallback(
    (...args: Parameters<ReturnType<typeof createBondAtomsByElectronDrag>>) =>
      createBondAtomsByElectronDrag({ updateActivePage })(...args),
    [updateActivePage]
  );

  const handleAtomSimAction = useCallback(
    (sim: AtomSimConfig | null, action: string) => {
      runLazyAtomSimAction(sim, action, {
        activeChemCorrectionRef,
        activePage,
        atomOverlayHitRef,
        atomReactionAnimRef,
        computeReactionBondsForAtomSim,
        getStrokeBounds,
        lastChemCorrectionClickTimeRef,
        selectedReactionSimIdRef,
        setActiveChemCorrection,
        setAtomReactionAnim,
        setSelectedReactionSimId,
        triggerAtomReactionAnimation,
        updateActivePage,
      });
    },
    [activePage, computeReactionBondsForAtomSim, triggerAtomReactionAnimation, updateActivePage]
  );

  const scrollToSpringSim = useCallback(
    (...args: Parameters<ReturnType<typeof createScrollToSpringSim>>) =>
      createScrollToSpringSim({ activeDrawingPageIndexRef, activeNotebook, applyPaperTransformDirect, getPageTopOffset, panRef, setActivePageIndex, simScrollAnimRef, workspaceRef, zoomRef })(...args),
    [activeNotebook.pages, getPageTopOffset, applyPaperTransformDirect]
  );

  // Cross-notebook (and cross-page) Simulation Jump & Smooth Scroll Engine
  type ExternalSimJumpTarget = {
    notebookId: string;
    notebookTitle: string;
    notebookFolder: string;
    pageId: string;
    pageIdx: number;
    simId: string;
    simName: string;
    category: 'circuits' | 'springs' | 'forces' | 'heat' | 'atoms';
    switchClosed?: boolean;
    flowDirection?: 'electrons' | 'conventional';
    forceMode?: ForceSimConfig['mode'];
    strokeIds?: string[];
    centerY?: number;
  };
  const pendingExternalSimScrollRef = useRef<ExternalSimJumpTarget | null>(null);

  const performScrollToSimOnActiveNotebook = useCallback(
    (...args: Parameters<ReturnType<typeof createPerformScrollToSimOnActiveNotebook>>) =>
      createPerformScrollToSimOnActiveNotebook({ activeDrawingPageIndexRef, activeNotebookLiveRef, activePageIndexLiveRef, applyPaperTransformDirect, getPageTopOffset, panRef, setActivePageIndex, simScrollAnimRef, workspaceRef, zoomRef })(...args),
    [getPageTopOffset, applyPaperTransformDirect]
  );

  const jumpToExternalSim = useCallback(
    (...args: Parameters<ReturnType<typeof createJumpToExternalSim>>) =>
      createJumpToExternalSim({ activeDrawingPageIndexRef, activeNotebook, activeNotebookLiveRef, activePageIndexLiveRef, lastDetectedSimIdRef, notebooksRef, pendingExternalSimScrollRef, performScrollToSimOnActiveNotebook, setActiveNotebookId, setActivePageIndex, setForceSimSubTab, setNotebooks, setOpenNotebookIds, setSelectedStrokeIds, setSimCircuitSwitchClosed, setViewMode, showToast })(...args),
    [activeNotebook.id, performScrollToSimOnActiveNotebook, showToast]
  );

  useEffect(() => {
    const pending = pendingExternalSimScrollRef.current;
    if (!pending || pending.notebookId !== activeNotebook.id) return;
    pendingExternalSimScrollRef.current = null;
    const rafId = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        performScrollToSimOnActiveNotebook(pending);
      });
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [activeNotebook.id, performScrollToSimOnActiveNotebook]);

  // Zero-Slowdown Charter: only scan other notebooks for cross-file gray sim pills when Sim Panel is OPEN
  const otherNotebookSims = useMemo(() => {
    const empty = {
      circuits: [] as ExternalSimJumpTarget[],
      springs: [] as ExternalSimJumpTarget[],
      forces: [] as ExternalSimJumpTarget[],
      heat: [] as ExternalSimJumpTarget[],
      atoms: [] as ExternalSimJumpTarget[],
    };
    if (!showSimulationPanel) return empty;
    const curNbId = activeNotebook.id;
    const curPageId = activePage.id;

    for (const nb of notebooks) {
      const isOtherNb = nb.id !== curNbId;
      const nbFolder = nb.folder || 'Γενικά';
      const nbTitle = nb.title || 'Σημείωση';
      if (simActiveCategory === 'circuits' && isOtherNb) {
        for (const entry of getAllNotebookCircuitSims(nb)) {
          empty.circuits.push({
            notebookId: nb.id,
            notebookTitle: nbTitle,
            notebookFolder: nbFolder,
            pageId: entry.pageId,
            pageIdx: entry.pageIdx,
            simId: entry.sim.id,
            simName: entry.sim.name,
            category: 'circuits',
            switchClosed: entry.sim.switchClosed,
            flowDirection: entry.sim.flowDirection,
            strokeIds: entry.sim.strokeIds,
          });
        }
      } else if (simActiveCategory === 'springs' && isOtherNb) {
        nb.pages.forEach((pg, pIdx) => {
          const validIds = new Set(pg.strokes.map((s) => s.id));
          for (const sp of pg.springSims || []) {
            if (!validIds.has(sp.eqSpringStrokeId)) continue;
            empty.springs.push({
              notebookId: nb.id,
              notebookTitle: nbTitle,
              notebookFolder: nbFolder,
              pageId: pg.id,
              pageIdx: pIdx,
              simId: sp.id,
              simName: sp.name,
              category: 'springs',
              strokeIds: [
                sp.eqSpringStrokeId,
                sp.massStrokeId,
                sp.naturalSpringStrokeId,
                sp.supportStrokeId,
              ].filter(Boolean) as string[],
            });
          }
        });
      } else if (simActiveCategory === 'forces') {
        nb.pages.forEach((pg, pIdx) => {
          if (!isOtherNb && pg.id === curPageId) return;
          for (const fs of getValidForceSims(pg)) {
            empty.forces.push({
              notebookId: nb.id,
              notebookTitle: nbTitle,
              notebookFolder: nbFolder,
              pageId: pg.id,
              pageIdx: pIdx,
              simId: fs.id,
              simName: fs.name,
              category: 'forces',
              forceMode: fs.mode,
              strokeIds: [fs.primaryStrokeId, fs.secondaryStrokeId].filter(Boolean) as string[],
              centerY: fs.originY,
            });
          }
        });
      } else if (simActiveCategory === 'heat') {
        nb.pages.forEach((pg, pIdx) => {
          if (!isOtherNb && pg.id === curPageId) return;
          for (const hs of pg.heatSims || []) {
            if (!hs || ((hs.objects?.length || 0) === 0 && (hs.history?.length || 0) === 0)) continue;
            const ys = (hs.objects || []).map((o) => o.y).filter((y) => Number.isFinite(y));
            const avgY = ys.length > 0 ? ys.reduce((a, b) => a + b, 0) / ys.length : undefined;
            empty.heat.push({
              notebookId: nb.id,
              notebookTitle: nbTitle,
              notebookFolder: nbFolder,
              pageId: pg.id,
              pageIdx: pIdx,
              simId: hs.id,
              simName: hs.name || 'θερμότητα1',
              category: 'heat',
              centerY: avgY,
            });
          }
        });
      } else if (simActiveCategory === 'atoms') {
        nb.pages.forEach((pg, pIdx) => {
          if (!isOtherNb && pg.id === curPageId) return;
          for (const asim of pg.atomSims || []) {
            const label =
              asim.showReactionEquation === false &&
              asim.showAtomsBelowReaction === false &&
              asim.reactionEquationText
                ? asim.reactionEquationText
                : asim.name;
            const firstNodeY = asim.atoms?.[0]?.y;
            empty.atoms.push({
              notebookId: nb.id,
              notebookTitle: nbTitle,
              notebookFolder: nbFolder,
              pageId: pg.id,
              pageIdx: pIdx,
              simId: asim.id,
              simName: label || 'άτομο1',
              category: 'atoms',
              centerY: firstNodeY,
            });
          }
        });
      }
    }
    return empty;
  }, [notebooks, activeNotebook.id, activePage.id, showSimulationPanel, simActiveCategory]);

  const getSpringTerminalsAndWidthVec = (springStroke: StrokeObject) => {
    const pts = springStroke.points;
    if (pts.length < 4) {
      const b = getStrokeBounds(springStroke);
      const startTerm = { x: (b.minX + b.maxX) / 2, y: b.minY };
      const endTerm = { x: (b.minX + b.maxX) / 2, y: b.maxY };
      const w = Math.max(24, b.maxX - b.minX);
      const h = Math.max(32, b.maxY - b.minY);
      return {
        startTerm,
        endTerm,
        widthVec: { x: w, y: 0 },
        springWidth: w,
        length: h,
        ux: 0,
        uy: 1,
      };
    }
    const [q0, q1, q2, q3] = pts;
    const startTerm = { x: (q0.x + q3.x) / 2, y: (q0.y + q3.y) / 2 };
    const endTerm = { x: (q1.x + q2.x) / 2, y: (q1.y + q2.y) / 2 };
    const widthVec = {
      x: (q3.x - q0.x + (q2.x - q1.x)) / 2,
      y: (q3.y - q0.y + (q2.y - q1.y)) / 2,
    };
    const springWidth = Math.max(16, Math.hypot(widthVec.x, widthVec.y));
    const dx = endTerm.x - startTerm.x;
    const dy = endTerm.y - startTerm.y;
    const length = Math.max(24, Math.hypot(dx, dy));
    return {
      startTerm,
      endTerm,
      widthVec,
      springWidth,
      length,
      ux: dx / length,
      uy: dy / length,
    };
  };

  const orientSpringWidthVec = (
    ux: number,
    uy: number,
    springWidth: number,
    origWidthVec: { x: number; y: number }
  ) => {
    const nx = -uy;
    const ny = ux;
    const dot = origWidthVec.x * nx + origWidthVec.y * ny;
    const sign = dot >= 0 ? 1 : -1;
    return {
      x: nx * springWidth * sign,
      y: ny * springWidth * sign,
    };
  };

  const buildSpringQuadCorners = (
    startTerm: { x: number; y: number },
    endTerm: { x: number; y: number },
    widthVec: { x: number; y: number }
  ): BezierPoint[] => {
    const hwx = widthVec.x / 2;
    const hwy = widthVec.y / 2;
    return [
      { x: startTerm.x - hwx, y: startTerm.y - hwy, pressure: 0.7 },
      { x: endTerm.x - hwx, y: endTerm.y - hwy, pressure: 0.7 },
      { x: endTerm.x + hwx, y: endTerm.y + hwy, pressure: 0.7 },
      { x: startTerm.x + hwx, y: startTerm.y + hwy, pressure: 0.7 },
    ];
  };

  const scaleAndMoveMassStrokeToBox = (
    massStroke: StrokeObject,
    targetCenterX: number,
    targetCenterY: number,
    targetW: number,
    targetH: number
  ): StrokeObject => {
    const b = getStrokeBounds(massStroke);
    const curW = Math.max(4, b.maxX - b.minX);
    const curH = Math.max(4, b.maxY - b.minY);
    const curCx = (b.minX + b.maxX) / 2;
    const curCy = (b.minY + b.maxY) / 2;
    const sx = targetW / curW;
    const sy = targetH / curH;
    return {
      ...massStroke,
      points: massStroke.points.map((p) => ({
        ...p,
        x: targetCenterX + (p.x - curCx) * sx,
        y: targetCenterY + (p.y - curCy) * sy,
        cx: p.cx !== undefined ? targetCenterX + (p.cx - curCx) * sx : undefined,
        cy: p.cy !== undefined ? targetCenterY + (p.cy - curCy) * sy : undefined,
        inDx: p.inDx !== undefined ? p.inDx * sx : undefined,
        inDy: p.inDy !== undefined ? p.inDy * sy : undefined,
        outDx: p.outDx !== undefined ? p.outDx * sx : undefined,
        outDy: p.outDy !== undefined ? p.outDy * sy : undefined,
      })),
    };
  };

  const computeEquilibriumLengthPx = (
    naturalLengthPx: number,
    ux: number,
    uy: number,
    mass: number,
    stiffness: number
  ): number => {
    const ratio = mass / Math.max(0.25, stiffness);
    // Exact 1 cm (10 mm = 46 px on A4 canvas) unit elongation per 0,1 kg (1 N) weight so Hooke's Law Δl = n · 1 cm matches the cm Ruler 1:1!
    if (uy > 0.78) {
      // Hanging vertically from ceiling: gravity elongates the spring downwards by 1 cm (46 px) per 1 N weight
      const unitDeltaLPx = 46 / uy;
      return naturalLengthPx + unitDeltaLPx * ratio;
    }
    if (uy < -0.78) {
      // Standing vertically on floor: gravity compresses the spring downwards towards the floor
      const unitFloorDeltaLPx = 23;
      return Math.max(naturalLengthPx * 0.26, naturalLengthPx - unitFloorDeltaLPx * ratio);
    }
    // Inclined plane or horizontal spring: gravity component along the spring axis is proportional to uy = ±sin(θ)
    const inclineFactor = Math.max(0.2, Math.abs(uy));
    const unitInclineDeltaLPx = Math.max(3, Math.round((46 * inclineFactor) / 4.6)) * 4.6;
    const signUy = uy >= 0 ? 1 : -1;
    return Math.max(
      naturalLengthPx * 0.28,
      naturalLengthPx + signUy * unitInclineDeltaLPx * ratio
    );
  };

  const getWeightChainIds = (page: NotePage, rootWeightId: string): string[] => {
    const chain: string[] = [];
    const visited = new Set<string>();
    const queue = [rootWeightId];
    while (queue.length > 0) {
      const currId = queue.shift()!;
      if (visited.has(currId)) continue;
      const st = page.strokes.find((s) => s.id === currId);
      if (!st) continue;
      visited.add(currId);
      chain.push(currId);
      for (const s of page.strokes) {
        if (s.attachedToWeightId === currId && !visited.has(s.id)) {
          queue.push(s.id);
        }
      }
    }
    return chain;
  };

  const getWeightChainRootId = (page: NotePage, weightId: string): string => {
    const visited = new Set<string>();
    let currId = weightId;
    while (!visited.has(currId)) {
      visited.add(currId);
      const st = page.strokes.find((s) => s.id === currId);
      if (!st || !st.attachedToWeightId) break;
      const parent = page.strokes.find((s) => s.id === st.attachedToWeightId);
      if (!parent) break;
      currId = parent.id;
    }
    return currId;
  };

  const syncAttachedPointersOnSpring = (
    strokes: StrokeObject[],
    springId: string,
    newFreePt: { x: number; y: number }
  ): StrokeObject[] =>
    strokes.map((s) => {
      if (s.attachedToSpringId !== springId || s.points.length < 2) return s;
      const tailPt = s.points[0];
      const dx = newFreePt.x - tailPt.x;
      const dy = newFreePt.y - tailPt.y;
      if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return s;
      return {
        ...s,
        points: s.points.map((p) => ({
          ...p,
          x: p.x + dx,
          y: p.y + dy,
          cx: p.cx !== undefined ? p.cx + dx : undefined,
          cy: p.cy !== undefined ? p.cy + dy : undefined,
        })),
      };
    });

  const upsertHookeMeasurementRow = (
    existing: HookeMeasurementRow[] | undefined,
    naturalLengthPx: number,
    eqLengthPx: number,
    weightsCount: number,
    forceN: number
  ): HookeMeasurementRow[] => {
    const oneMmPx = 4.6;
    const l0Mm = Math.round(naturalLengthPx / oneMmPx);
    const curLMm = Math.round(eqLengthPx / oneMmPx);
    const curDeltaLMm = Math.abs(curLMm - l0Mm);
    const rows = [...(existing || [])];
    const zeroIdx = rows.findIndex((r) => r.weightsCount === 0);
    const zeroRow: HookeMeasurementRow = {
      id: zeroIdx >= 0 ? rows[zeroIdx].id : `hm-0-${Math.round(l0Mm)}`,
      weightsCount: 0,
      forceN: 0,
      lengthMm: l0Mm,
      deltaLMm: 0,
    };
    if (zeroIdx >= 0) rows[zeroIdx] = zeroRow;
    else rows.push(zeroRow);

    if (weightsCount > 0) {
      const matchIdx = rows.findIndex((r) => r.weightsCount === weightsCount);
      const nextRow: HookeMeasurementRow = {
        id: matchIdx >= 0 ? rows[matchIdx].id : `hm-${weightsCount}-${Date.now()}`,
        weightsCount,
        forceN: Number(forceN.toFixed(2)),
        lengthMm: curLMm,
        deltaLMm: curDeltaLMm,
      };
      if (matchIdx >= 0) rows[matchIdx] = nextRow;
      else rows.push(nextRow);
    }

    rows.sort((a, b) => a.weightsCount - b.weightsCount || a.deltaLMm - b.deltaLMm);
    return rows;
  };

  const getCombinedHookeRowsForPage = (...args: Parameters<ReturnType<typeof createGetCombinedHookeRowsForPage>>) =>
    createGetCombinedHookeRowsForPage({ computeRulerPointerReadout, getSpringTerminalsAndWidthVec, getValidSpringSims, getWeightChainIds })(...args);

  const applySpringSimParametersToStrokes = (...args: Parameters<ReturnType<typeof createApplySpringSimParametersToStrokes>>) =>
    createApplySpringSimParametersToStrokes({ buildSpringQuadCorners, computeEquilibriumLengthPx, getSpringTerminalsAndWidthVec, getStrokeBounds, getWeightChainIds, orientSpringWidthVec, scaleAndMoveMassStrokeToBox, syncAttachedPointersOnSpring, upsertHookeMeasurementRow })(...args);

  const updateActiveSpringSimConfig = (
    updater: (sim: SpringSimConfig) => SpringSimConfig,
    recordUndo = true
  ) => {
    updateActivePage((page) => {
      const activeSim = getActiveSpringSim(page);
      if (!activeSim) return page;
      const nextSim = updater(activeSim);
      return applySpringSimParametersToStrokes(page, nextSim);
    }, recordUndo);
  };

  const getReferenceNaturalLengthPxForSpring = (...args: Parameters<ReturnType<typeof createGetReferenceNaturalLengthPxForSpring>>) =>
    createGetReferenceNaturalLengthPxForSpring({ getSpringTerminalsAndWidthVec, getValidSpringSims })(...args);

  // Automatically normalize any Hooke-mode springs and hooked-weights (25x48px) on the active page so 1, 2, 3, 4 weights (m = 0,1 kg, g = 10 m/s²)
  // stretch by exact 10 mm (1 cm = 46 px), 20 mm (2 cm = 92 px), 30 mm (3 cm = 138 px), 40 mm (4 cm = 184 px)!
  useEffect(() => runAppEffect_22({ activePage, applySpringSimParametersToStrokes, computeEquilibriumLengthPx, getReferenceNaturalLengthPxForSpring, getSpringTerminalsAndWidthVec, getStrokeBounds, getValidSpringSims, getWeightChainIds, isDrawingRef, isSpringSimulating, scaleAndMoveMassStrokeToBox, springSettleAnim, updateActivePage }), [activePage, isSpringSimulating, springSettleAnim, updateActivePage]);

  const snapAndAttachSpringToSupport = (...args: Parameters<ReturnType<typeof createSnapAndAttachSpringToSupport>>) =>
    createSnapAndAttachSpringToSupport({ applySpringSimParametersToStrokes, buildSpringQuadCorners, getSpringTerminalsAndWidthVec, getValidSpringSims, orientSpringWidthVec, setSelectedHookeSpringId, showToast, syncAttachedPointersOnSpring, updateActivePage })(...args);

  const attachMassToSpringAndCreateEquilibriumClone = (...args: Parameters<ReturnType<typeof createAttachMassToSpringAndCreateEquilibriumClone>>) =>
    createAttachMassToSpringAndCreateEquilibriumClone({ applySpringSimParametersToStrokes, buildSpringQuadCorners, computeEquilibriumLengthPx, getNextDefaultSpringSimName, getReferenceNaturalLengthPxForSpring, getSpringTerminalsAndWidthVec, getStrokeBounds, getValidSpringSims, getWeightChainIds, orientSpringWidthVec, scaleAndMoveMassStrokeToBox, setActiveNodeStrokeId, setSelectedHookeSpringId, setSelectedStrokeIds, setSpringSettleAnim, showToast, springSettleAnimRef, syncAttachedPointersOnSpring, updateActivePage, upsertHookeMeasurementRow })(...args);

  const attachPointerToSpring = (...args: Parameters<ReturnType<typeof createAttachPointerToSpring>>) =>
    createAttachPointerToSpring({ getSpringTerminalsAndWidthVec, getValidSpringSims, setActiveNodeStrokeId, setSelectedHookeSpringId, setSelectedStrokeIds, showToast, updateActivePage })(...args);

  const getEffectiveRulerGeometry = (...args: Parameters<ReturnType<typeof createGetEffectiveRulerGeometry>>) =>
    createGetEffectiveRulerGeometry({  })(...args);

  const computeRulerPointerReadout = (...args: Parameters<ReturnType<typeof createComputeRulerPointerReadout>>) =>
    createComputeRulerPointerReadout({ DEFAULT_PAGE_RULER_STATE, activePage, getEffectiveRulerGeometry, rulersByPageId })(...args);

  const syncRulerPointerDomReadout = (...args: Parameters<ReturnType<typeof createSyncRulerPointerDomReadout>>) =>
    createSyncRulerPointerDomReadout({ computeRulerPointerReadout })(...args);

  const attachWeightToWeightChain = (...args: Parameters<ReturnType<typeof createAttachWeightToWeightChain>>) =>
    createAttachWeightToWeightChain({ applySpringSimParametersToStrokes, getSpringTerminalsAndWidthVec, getStrokeBounds, getValidSpringSims, getWeightChainIds, getWeightChainRootId, scaleAndMoveMassStrokeToBox, setActiveNodeStrokeId, setSelectedStrokeIds, setSpringSettleAnim, showToast, springSettleAnimRef, updateActivePage })(...args);

  const registerOrActivateSpringSimFromLasso = (...args: Parameters<ReturnType<typeof createRegisterOrActivateSpringSimFromLasso>>) =>
    createRegisterOrActivateSpringSimFromLasso({ activePage, attachMassToSpringAndCreateEquilibriumClone, attachPointerToSpring, getSpringTerminalsAndWidthVec, getValidSpringSims, pushUndoSnapshot, selectedStrokeIds, setSelectedStrokeIds, setShowSimulationPanel, setSimActiveCategory, showToast, updateActivePage, withSuppressedUndo })(...args);

  const registerOrActivateSimFromLasso = (...args: Parameters<ReturnType<typeof createRegisterOrActivateSimFromLasso>>) =>
    createRegisterOrActivateSimFromLasso({ activePage, getNextDefaultSimName, handleStartCircuitCompletion, selectedStrokeIds, setActiveNodeStrokeId, setIsSimulating, setSelectedImageId, setSelectedImageIds, setSelectedStrokeIds, setShowSimulationPanel, setSimActiveCategory, setSimCircuitSwitchClosed, showSimulationPanel, showToast, simActiveCategory, simFlowDirection, simShowDarkWireTrack, simShowElectrons, simSpeedMultiplier, updateActivePage })(...args);

  const [editingSimId, setEditingSimId] = useState<string | null>(null);
  const [editingSimName, setEditingSimName] = useState<string>('');

  const evalCircuitProposalSpan = (...args: Parameters<ReturnType<typeof createEvalCircuitProposalSpan>>) =>
    createEvalCircuitProposalSpan({ circuitProposal })(...args);

  const {
    handleStartCircuitCompletion,
    acceptCircuitCompletionProposal,
    cancelCircuitCompletionProposal,
    handleConvertActiveCircuitMode,
  } = createLazyCircuitCompletionController({
    activeLayerId,
    activePage,
    circuitProposal,
    clonePageFast,
    draggingProposalCornerRef,
    evalCircuitProposalSpan,
    getNextDefaultSimName,
    isSimulating,
    proposalOverlayHitRef,
    pushUndoSnapshot,
    selectedStrokeIds,
    setActiveNodeStrokeId,
    setCircuitAlignFlashStart,
    setCircuitProposal,
    setIsSimulating,
    setSelectedImageId,
    setSelectedImageIds,
    setSelectedStrokeIds,
    setSimCircuitSwitchClosed,
    showToast,
    simCircuitSwitchClosed,
    updateActivePage,
  });
  // ============================================================================
  const simAnimOriginMsRef = useRef<number>(performance.now());
  const simCanvasDirtyRef = useRef<boolean>(false);
  const simCanvasLastElRef = useRef<HTMLCanvasElement | null>(null);
  const prevSimDirtyRectRef = useRef<{ x: number; y: number; w: number; h: number } | null>(null);
  const circuitGlowSpritesRef = useRef<{
    electronGreen: HTMLCanvasElement;
    electronCyan: HTMLCanvasElement;
    bulbHalo: HTMLCanvasElement;
    switchRed: HTMLCanvasElement;
    switchGreen: HTMLCanvasElement;
  } | null>(null);

  const getCircuitGlowSprites = (...args: Parameters<ReturnType<typeof createGetCircuitGlowSprites>>) =>
    createGetCircuitGlowSprites({ circuitGlowSpritesRef })(...args);

  const activePageLiveForSimRef = useRef<NotePage>(activePage);
  activePageLiveForSimRef.current = activePage;
  const lastHeatIdlePageIdRef = useRef<string>('');

  const hasAnySimOverlayOnActivePage = Boolean(
    (activePage.circuitSims && activePage.circuitSims.length > 0) ||
      (activePage.heatSims && activePage.heatSims.length > 0) ||
      (activePage.springSims && activePage.springSims.length > 0) ||
      (activePage.forceSims && activePage.forceSims.length > 0) ||
      (activePage.atomSims && activePage.atomSims.length > 0) ||
      showSimulationPanel ||
      isSimulating ||
      isSpringSimulating ||
      circuitProposal !== null ||
      circuitAlignFlashStart !== null ||
      springSettleAnim !== null ||
      springPhaseShiftAnim !== null ||
      hookeLineAnim !== null ||
      forceSimAnim !== null ||
      atomReactionAnim !== null ||
      isLivePdfMode
  );

  // Hash ONLY strokes that belong to Circuits, Springs, or Forces!
  // Freehand note-taking (even 2,000+ handwritten words) produces ZERO signature changes and 0.00 ms simCanvas overhead!
  const simRelevantStrokesSig = useMemo(() => {
    const hasCircuits = Boolean(activePage.circuitSims && activePage.circuitSims.length > 0);
    const hasSprings = Boolean(activePage.springSims && activePage.springSims.length > 0);
    const hasForces = Boolean(activePage.forceSims && activePage.forceSims.length > 0);
    if (!hasCircuits && !hasSprings && !hasForces && !springSettleAnim?.springStrokeId) {
      return '';
    }
    const trackedIds = new Set<string>();
    if (hasCircuits) {
      for (const cs of activePage.circuitSims!) {
        for (const id of cs.strokeIds || []) trackedIds.add(id);
      }
    }
    if (hasSprings) {
      for (const sm of activePage.springSims!) {
        if (sm.eqSpringStrokeId) trackedIds.add(sm.eqSpringStrokeId);
        if (sm.massStrokeId) trackedIds.add(sm.massStrokeId);
        if (sm.naturalSpringStrokeId) trackedIds.add(sm.naturalSpringStrokeId);
      }
    }
    if (springSettleAnim?.springStrokeId) {
      trackedIds.add(springSettleAnim.springStrokeId);
    }
    if (hasForces) {
      for (const fs of activePage.forceSims!) {
        if (fs.primaryStrokeId) trackedIds.add(fs.primaryStrokeId);
        if (fs.secondaryStrokeId) trackedIds.add(fs.secondaryStrokeId);
        if (fs.supportStrokeId) trackedIds.add(fs.supportStrokeId);
      }
    }
    let h1 = 0x811c9dc5;
    let h2 = 5381;
    let count = 0;
    const mix = (v: number) => {
      const iv = v | 0;
      h1 ^= iv;
      h1 = Math.imul(h1, 0x01000193);
      h2 = (Math.imul(h2, 33) ^ iv) | 0;
    };
    const mixStr = (str: string | undefined) => {
      if (!str) {
        mix(0);
        return;
      }
      mix(str.length);
      for (let i = 0; i < str.length; i++) mix(str.charCodeAt(i));
    };
    for (let i = 0; i < activePage.strokes.length; i++) {
      const s = activePage.strokes[i];
      const isRelevant =
        trackedIds.has(s.id) ||
        (hasCircuits && isCircuitSimConnectedStroke(s)) ||
        (hasSprings &&
          (s.shapeType === 'spring' ||
            s.shapeType === 'hooked-weight' ||
            s.shapeType === 'spring-pointer' ||
            Boolean(s.attachedToSpringId) ||
            Boolean(s.attachedToWeightId) ||
            Boolean(s.springSupport)));
      if (!isRelevant) continue;
      count++;
      mixStr(s.id);
      mixStr(s.shapeType);
      mixStr(s.color);
      mixStr(s.fillColor);
      mixStr(s.fillStyle);
      mixStr(s.layerId);
      mixStr(s.attachedToSpringId);
      mixStr(s.attachedToWeightId);
      mix(Math.round((s.width || 0) * 10));
      mix(Math.round((s.opacity ?? 1) * 100));
      const pts = s.points;
      mix(pts.length);
      if (pts.length > 0) {
        const p0 = pts[0];
        const pm = pts[pts.length >> 1];
        const pN = pts[pts.length - 1];
        mix(Math.round(p0.x * 4));
        mix(Math.round(p0.y * 4));
        mix(Math.round(pm.x * 4));
        mix(Math.round(pm.y * 4));
        mix(Math.round(pN.x * 4));
        mix(Math.round(pN.y * 4));
      }
    }
    return `${count}:${h1 >>> 0}:${h2 >>> 0}`;
  }, [
    activePage.strokes,
    activePage.circuitSims,
    activePage.springSims,
    activePage.forceSims,
    springSettleAnim?.springStrokeId,
  ]);

  useEffect(() => runLazySimCanvasLoopEffect(hasAnySimOverlayOnActivePage, { activeChemCorrectionRef, activeNotebook, activePageIndexLiveRef, activePageLiveForSimRef, atomOverlayHitRef, atomReactionAnim, atomReactionAnimRef, autoSwitchHitRef, autoSwitchHitsRef, buildSpringQuadCorners, circuitAlignFlashStart, circuitProposal, computeEquilibriumLengthPx, draggingAtomHandleRef, draggingForceHandleRef, draggingProposalCornerRef, draggingSpringAmpHandleRef, draggingSpringGraphRef, draggingSpringGraphResizeRef, draggingSpringMassRef, drawStrokeOnContext, evalCircuitProposalSpan, forceOverlayHitRef, forceSimAnim, forceSimAnimRef, getActiveForceSim, getActiveSpringSim, getCircuitGlowSprites, getCombinedHookeRowsForPage, getPageTopOffset, getSpringTerminalsAndWidthVec, getStrokeBounds, getValidAtomSims, getWeightChainIds, heatSimLastFrameRef, heatSimLiveRef, heatSimSpeed, heatStopwatchLiveMsRef, heatStopwatchRunning, hookeLineAnim, isForceSimAtIntegerValues, isHeatSelectTool, isLassoTool, isLivePdfMode, isNearExactInt, isSimulating, isSpringPaused, isSpringSimulating, lastHeatIdlePageIdRef, lastHeatIdleSigRef, lastSpringRenderedDispRef, livePdfSimButtonsRef, mathGraphHandImgObjRef, mol3DAutoYawRef, pageHeight, pageWidth, panRef, pendulumPhysRef, prevSimDirtyRectRef, proposalOverlayHitRef, recent3DMoleculesRef, selectedHookeSpringId, selectedReactionSimIdRef, selectedSpringGraphKey, setAtomReactionAnim, setCircuitAlignFlashStart, setForceSimAnim, setHookeLineAnim, setSpringPhaseShiftAnim, setSpringSettleAnim, showHeatStopwatch, showSimulationPanel, simActiveCategory, simAnimOriginMsRef, simCanvasDirtyRef, simCanvasLastElRef, simCanvasRef, simCircuitSwitchClosed, simFlowDirection, simShowDarkWireTrack, simShowElectrons, simSpeedMultiplier, springOverlayHitRef, springPhaseShiftAnim, springSettleAnim, springSettleAnimRef, springSimElapsedRef, springSimLastFrameTimeRef, syncRulerPointerDomReadout, triggerForceSimStep, viewMode, wakeSimCanvasImplRef, workspaceRef, zoomRef, CANVAS_DPR }), [
    viewMode,
    hasAnySimOverlayOnActivePage,
    simRelevantStrokesSig,
    isLivePdfMode,
    isSimulating,
    isSpringSimulating,
    isSpringPaused,
    springGraphClearTick,
    springSettleAnim,
    springPhaseShiftAnim,
    hookeLineAnim,
    forceSimAnim,
    atomReactionAnim,
    forceSimSubTab,
    selectedHookeSpringId,
    showSimulationPanel,
    simActiveCategory,
    circuitAlignFlashStart,
    circuitProposal,
    simCircuitSwitchClosed,
    activePage.circuitSims,
    activePage.activeCircuitSimId,
    activePage.id,
    activePage.springSims,
    activePage.activeSpringSimId,
    activePage.forceSims,
    activePage.activeForceSimId,
    activePage.atomSims,
    activePage.activeAtomSimId,
    activePage.heatSims,
    activePage.activeHeatSimId,
    showHeatStopwatch,
    heatStopwatchRunning,
    heatSimSpeed,
    activePage.layers,
    activePage.template,
    simShowElectrons,
    simParticleStyle,
    simFlowDirection,
    simShowDarkWireTrack,
    simSpeedMultiplier,
    isLassoTool,
    isHeatSelectTool,
    activeChemCorrection,
    selectedReactionSimId,
    selectedSpringGraphKey,
  ]);

  useEffect(() => {
    if (activeTool !== 'lasso') {
      setSelectedSpringGraphKey(null);
    }
  }, [activeTool]);

  // Automatic External HDMI / 2nd Screen Projector Sync (Presentation API + BroadcastChannel)
  useEffect(() => {
    try {
      const PresReq = (window as any).PresentationRequest;
      if (PresReq && (navigator as any).presentation && !isCleanProjectorMode) {
        const projUrl = `${window.location.origin}${window.location.pathname}?hdmi=1`;
        (navigator as any).presentation.defaultRequest = new PresReq([projUrl]);
      }
    } catch {
      // ignore
    }
  }, [isCleanProjectorMode]);

  const hdmiChannelRef = useRef<BroadcastChannel | null>(null);
  const hasHdmiReceiverRef = useRef<boolean>(false);
  const latestHdmiPayloadRef = useRef<any>(null);
  latestHdmiPayloadRef.current = {
    type: 'sync-state',
    activeNotebook,
    activeNotebookId,
    activePageIndex,
    isSimulating,
    simCircuitSwitchClosed,
    simShowElectrons,
    simParticleStyle,
    simFlowDirection,
    simShowDarkWireTrack,
    simSpeedMultiplier,
  };

  useEffect(() => runAppEffect_23({ hasHdmiReceiverRef, hdmiChannelRef, isCleanProjectorMode, latestHdmiPayloadRef, setActiveNotebookId, setActivePageIndex, setIsSimulating, setNotebooks, setSimCircuitSwitchClosed, setSimFlowDirection, setSimParticleStyle, setSimShowDarkWireTrack, setSimShowElectrons, setSimSpeedMultiplier, setViewMode }), [isCleanProjectorMode]);

  useEffect(() => {
    if (isCleanProjectorMode || !hasHdmiReceiverRef.current || !hdmiChannelRef.current) return;
    hdmiChannelRef.current.postMessage(latestHdmiPayloadRef.current);
  }, [
    isCleanProjectorMode,
    activeNotebook,
    activeNotebookId,
    activePageIndex,
    isSimulating,
    simCircuitSwitchClosed,
    simShowElectrons,
    simParticleStyle,
    simFlowDirection,
    simShowDarkWireTrack,
    simSpeedMultiplier,
  ]);

  // Track Browser Fullscreen state for 16:9 Interactive Board Mode
  useEffect(() => {
    const syncFs = () => {
      const fs = Boolean(document.fullscreenElement || (document as any).webkitFullscreenElement);
      setIsBrowserFullscreen(fs);
    };
    syncFs();
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs);
    return () => {
      document.removeEventListener('fullscreenchange', syncFs);
      document.removeEventListener('webkitfullscreenchange', syncFs);
    };
  }, []);

  // ============================================================================
  // LIVE 16:9 INTERACTIVE BOARD SYNC ENGINE (WebRTC P2P <15ms + Firestore Cloud)
  // ============================================================================
  useEffect(() => {
    if (!isLiveTvBroadcasting || isTvReceiverMode || isCleanProjectorMode) {
      liveTvSenderRef.current?.destroy();
      liveTvSenderRef.current = null;
      setLiveTvStatus({ connected: false, mode: 'waiting', latencyMs: null });
      return;
    }
    let cancelled = false;
    let sender: LiveTvSenderEngine | null = null;
    void import('./utils/liveTvSync').then(({ LiveTvSenderEngine: SenderCtor }) => {
      if (cancelled) return;
      sender = new SenderCtor('default', (st) => {
        setLiveTvStatus(st);
      });
      liveTvSenderRef.current = sender;
    });
    return () => {
      cancelled = true;
      sender?.destroy();
      if (sender && liveTvSenderRef.current === sender) {
        liveTvSenderRef.current = null;
      }
    };
  }, [isLiveTvBroadcasting, isTvReceiverMode, isCleanProjectorMode]);

  // Continuously push committed pages & viewport from Sender (iPad)
  useEffect(() => {
    const sender = liveTvSenderRef.current;
    if (!isLiveTvBroadcasting || !sender || isTvReceiverMode || isCleanProjectorMode || viewMode !== 'editor') return;
    if (!activeNotebook || activeNotebook.pages.length === 0) return;

    const wsWidth = workspaceRef.current?.clientWidth || window.innerWidth || 980;
    const wsHeight = workspaceRef.current?.clientHeight || window.innerHeight || 820;
    const senderBaseZ = isFullBleedWidth ? wsWidth / Math.max(200, pageWidth) : 1;

    // Skip heavy full-notebook serialization while actively dragging the Eraser (since sendLiveErase already streams <150-byte stroke diffs in <10ms!)
    if (!(isDrawingRef.current && lastEraserPtRef.current !== null)) {
      sender.sendPages({
        notebookId: activeNotebook.id || 'nb-tv-live',
        notebookTitle: activeNotebook.title || 'Live Σημείωση',
        activePageIndex,
        pages: activeNotebook.pages,
      });
    }
    sender.sendViewport({
      z: zoomRef.current,
      baseZ: senderBaseZ,
      px: panRef.current.x,
      py: panRef.current.y,
      w: wsWidth,
      h: wsHeight,
      pIdx: activePageIndex,
      pW: pageWidth,
    });
  }, [
    isLiveTvBroadcasting,
    isTvReceiverMode,
    isCleanProjectorMode,
    viewMode,
    activeNotebook,
    activePageIndex,
    pageWidth,
    isFullBleedWidth,
  ]);

  // Decoupled simulation state push so regular strokes on activeNotebook never trigger redundant sendSimState calls
  useEffect(() => {
    const sender = liveTvSenderRef.current;
    if (!isLiveTvBroadcasting || !sender || isTvReceiverMode || isCleanProjectorMode || viewMode !== 'editor') return;
    sender.sendSimState({
      isSimulating,
      simCircuitSwitchClosed,
      simShowElectrons,
      simParticleStyle,
      simFlowDirection,
      simShowDarkWireTrack,
      simSpeedMultiplier,
      isSpringSimulating,
      isSpringPaused,
      springElapsedSec: springSimElapsedRef.current,
      draggingSpringDispPx: draggingSpringMassRef.current?.currentDisplacementPx ?? null,
    });
  }, [
    isLiveTvBroadcasting,
    isTvReceiverMode,
    isCleanProjectorMode,
    viewMode,
    isSimulating,
    simCircuitSwitchClosed,
    simShowElectrons,
    simParticleStyle,
    simFlowDirection,
    simShowDarkWireTrack,
    simSpeedMultiplier,
    isSpringSimulating,
    isSpringPaused,
  ]);

  // Receiver Engine on the 16:9 Interactive Board (No Login Required!)
  useEffect(() => runLiveTvReceiverEffect({ activeCanvasRef, activeCtxRef, activeDrawingPageIndexRef, clearGlobalLaserCanvas, currentStrokePtsRef, drawStrokeOnContext, isTvReceiverMode, laserStrokesRef, liveTvReceiverRef, pageWidth, panRef, paperTransformElRef, renderLaserOverlay, renderStaticSceneRef, setActiveNotebookId, setActivePageIndex, setIsSimulating, setIsSpringPaused, setIsSpringSimulating, setLiveTvRxMode, setNotebooks, setOpenNotebookIds, setSimCircuitSwitchClosed, setSimFlowDirection, setSimParticleStyle, setSimShowDarkWireTrack, setSimShowElectrons, setSimSpeedMultiplier, setViewMode, springSimElapsedRef, tvHasReceivedViewportRef, tvLastVpPacketRef, tvTargetTransformRef, tvTransformRafRef, workspaceRef, zoomRef, CANVAS_DPR }), [isTvReceiverMode, pageWidth]);

  useEffect(() => {
    if (!isExternalProjectorOpen) return;
    let raf = 0;
    const syncProjector = () => {
      const win = projectorWinRef.current;
      if (!win || win.closed) {
        setIsExternalProjectorOpen(false);
        return;
      }
      const projCanvas = win.document.getElementById('proj-canvas') as HTMLCanvasElement | null;
      const stCanvas = staticCanvasRef.current;
      if (projCanvas && stCanvas) {
        if (projCanvas.width !== stCanvas.width || projCanvas.height !== stCanvas.height) {
          projCanvas.width = stCanvas.width;
          projCanvas.height = stCanvas.height;
        }
        const pCtx = projCanvas.getContext('2d');
        if (pCtx) {
          pCtx.clearRect(0, 0, projCanvas.width, projCanvas.height);
          pCtx.drawImage(stCanvas, 0, 0);
          if (simCanvasRef.current && isSimulating) {
            pCtx.drawImage(simCanvasRef.current, 0, 0);
          }
          if (activeCanvasRef.current) {
            pCtx.drawImage(activeCanvasRef.current, 0, 0);
          }
        }
      }
      raf = window.requestAnimationFrame(syncProjector);
    };
    raf = window.requestAnimationFrame(syncProjector);
    return () => window.cancelAnimationFrame(raf);
  }, [isExternalProjectorOpen, isSimulating]);

  // Draw live wet ink on the top 2x Retina overlay canvas ONLY (Zero React State, Zero Lag!)
  const renderLiveOverlayStroke = (...args: Parameters<ReturnType<typeof createRenderLiveOverlayStroke>>) =>
    createRenderLiveOverlayStroke({ activeCanvasRef, activeCtxRef, activeLayerId, activePage, activeTool, arrowEnd, currentStrokePtsRef, drawStrokeOnContext, fillStyle, fillTransparency, isTvReceiverModeRef, lastWetInkBroadcastMsRef, lineStyle, liveTvSenderRef, penSubType, shapePreset, snappedCurrentStrokeRef, strokeColor, strokeWidth, waveGuideColor, CANVAS_DPR })(...args);

  const broadcastCurrentWetInk60fps = () => {
    if (isTvReceiverModeRef.current || !liveTvSenderRef.current) return;
    const now = performance.now();
    if (now - lastWetInkBroadcastMsRef.current < 16) return;
    lastWetInkBroadcastMsRef.current = now;
    const pts = currentStrokePtsRef.current;
    if (pts.length === 0) return;
    liveTvSenderRef.current.sendLiveInk({
      active: true,
      pageId: activePage.id,
      isLaser: false,
      tool: activeTool === 'highlighter' ? 'highlighter' : activeTool === 'pencil' ? 'pencil' : 'pen',
      penType: penSubType,
      lineStyle,
      color: strokeColor,
      width: activeTool === 'highlighter' ? Math.max(16, strokeWidth * 4.5) : strokeWidth,
      opacity: activeTool === 'highlighter' ? 0.42 : 1,
      pts: pts.slice(-240),
    });
  };

  // 0ms First-Contact Dot at 2x Retina HiDPI
  const drawInitialDot = (pt: BezierPoint) => {
    const ctx = activeCtxRef.current;
    if (!ctx) return;
    ctx.save();
    ctx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);
    ctx.strokeStyle = strokeColor;
    const isHl = activeTool === 'highlighter';
    const W = isHl ? Math.max(16, strokeWidth * 4.5) : strokeWidth;
    ctx.lineWidth = W;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (isHl) {
      const blur = Math.max(2, Math.min(6, W * 0.08));
      if (typeof (ctx as any).filter === 'string') {
        ctx.filter = `blur(${blur}px)`;
      } else {
        ctx.shadowColor = strokeColor;
        ctx.shadowBlur = blur;
      }
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = 0.38;
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }

    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineTo(pt.x + 0.08, pt.y + 0.08);
    ctx.stroke();
    ctx.restore();
    broadcastCurrentWetInk60fps();
  };

  // 0ms 2-Point Segment at 2x Retina HiDPI
  const drawTwoPointSegment = (p0: BezierPoint, p1: BezierPoint) => {
    const ctx = activeCtxRef.current;
    if (!ctx) return;
    ctx.save();
    ctx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);
    ctx.strokeStyle = strokeColor;
    const isHl = activeTool === 'highlighter';
    const W = isHl ? Math.max(16, strokeWidth * 4.5) : strokeWidth;
    ctx.lineWidth = W;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (isHl) {
      const blur = Math.max(2, Math.min(6, W * 0.08));
      if (typeof (ctx as any).filter === 'string') {
        ctx.filter = `blur(${blur}px)`;
      } else {
        ctx.shadowColor = strokeColor;
        ctx.shadowBlur = blur;
      }
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = 0.38;
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }

    const midX = (p0.x + p1.x) / 2;
    const midY = (p0.y + p1.y) / 2;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(midX, midY);
    ctx.stroke();
    ctx.restore();
    broadcastCurrentWetInk60fps();
  };

  // Incremental 0ms Quadratic Bezier segment draw at 2x Retina HiDPI (zero "ζαγρέ"!)
  const drawIncrementalSegment = (pPrev2: BezierPoint, pPrev1: BezierPoint, pCurr: BezierPoint) => {
    const ctx = activeCtxRef.current;
    if (!ctx) return;
    ctx.save();
    ctx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);
    ctx.strokeStyle = strokeColor;
    const isHl = activeTool === 'highlighter';
    const W = isHl ? Math.max(16, strokeWidth * 4.5) : strokeWidth;
    ctx.lineWidth = W;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (isHl) {
      const blur = Math.max(2, Math.min(6, W * 0.08));
      if (typeof (ctx as any).filter === 'string') {
        ctx.filter = `blur(${blur}px)`;
      } else {
        ctx.shadowColor = strokeColor;
        ctx.shadowBlur = blur;
      }
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = 0.38;
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }

    const mid1X = (pPrev2.x + pPrev1.x) / 2;
    const mid1Y = (pPrev2.y + pPrev1.y) / 2;
    const mid2X = (pPrev1.x + pCurr.x) / 2;
    const mid2Y = (pPrev1.y + pCurr.y) / 2;

    ctx.beginPath();
    ctx.moveTo(mid1X, mid1Y);
    ctx.quadraticCurveTo(pPrev1.x, pPrev1.y, mid2X, mid2Y);
    ctx.stroke();
    ctx.restore();
    broadcastCurrentWetInk60fps();
  };

  const getCanvasPointFromNative = (clientX: number, clientY: number, pressure = 0.55): BezierPoint => {
    const canvas = activeCanvasRef.current!;
    const rect = canvasRectRef.current || canvas.getBoundingClientRect();
    const logicalW = canvas.width / CANVAS_DPR;
    const logicalH = canvas.height / CANVAS_DPR;
    const scaleX = logicalW / rect.width;
    const scaleY = logicalH / rect.height;
    let x = (clientX - rect.left) * scaleX;
    let y = (clientY - rect.top) * scaleY;

    const drawPageObj = activeNotebook.pages[activeDrawingPageIndexRef.current] || activePage;
    const drawPageId =
      drawPageObj?.id ||
      activePage.id ||
      currentActivePageIdForRuler;
    const drawPageRuler = rulersByPageId[drawPageId] || drawPageObj?.ruler || rulerState;
    if (drawPageRuler.visible && ['pen', 'pencil', 'highlighter'].includes(activeTool)) {
      const rGeom = getEffectiveRulerGeometry(drawPageRuler, logicalW, logicalH);
      const dx = x - rGeom.centerX;
      const dy = y - rGeom.centerY;
      const localY = -dx * rGeom.sinA + dy * rGeom.cosA;
      const localX = dx * rGeom.cosA + dy * rGeom.sinA;
      const halfRulerW = rGeom.effectiveRulerW / 2;
      const halfRulerH = rGeom.rulerH / 2;
      if (Math.abs(localY) < halfRulerH + 18 && Math.abs(localX) <= halfRulerW + 12) {
        const snapLocalY = localY >= 0 ? halfRulerH : -halfRulerH;
        x = rGeom.centerX + localX * rGeom.cosA - snapLocalY * rGeom.sinA;
        y = rGeom.centerY + localX * rGeom.sinA + snapLocalY * rGeom.cosA;
      }
    }

    return {
      x,
      y,
      pressure: pressure > 0 ? pressure : 0.55,
    };
  };

  const isPointInPolygon = (pt: { x: number; y: number }, poly: { x: number; y: number }[]) => {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i].x,
        yi = poly[i].y;
      const xj = poly[j].x,
        yj = poly[j].y;
      const intersect = yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-9) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  };

  // Project a pointer `pt` onto a rendered segment `pA -> pB` (evaluating Quadratic Bézier when `pB.cx/cy` is present, or linear chord otherwise)
  const projectPointOntoRenderedSegment = (...args: Parameters<ReturnType<typeof createProjectPointOntoRenderedSegment>>) =>
    createProjectPointOntoRenderedSegment({  })(...args);

  // Compute the sliding "+ Add Node" preview point on the perimeter/line/curve of an active stroke in Nodes ('direct-node') mode
  const computeHoverAddNodePoint = (...args: Parameters<ReturnType<typeof createComputeHoverAddNodePoint>>) =>
    createComputeHoverAddNodePoint({ getValidFreehandKeyNodeIndices, isShapeWithoutNodes, projectPointOntoRenderedSegment, zoomRef })(...args);

  // Insert a new node into stroke `s` using the curve-aware `hoverPreview` computed by `computeHoverAddNodePoint`
  const insertNodeAtHoverPreview = (...args: Parameters<ReturnType<typeof createInsertNodeAtHoverPreview>>) =>
    createInsertNodeAtHoverPreview({ computeHoverAddNodePoint })(...args);

  // Find if the pointer is hovering over an existing node in Nodes ('direct-node') mode
  const findHoveredNodeOnStroke = (...args: Parameters<ReturnType<typeof createFindHoveredNodeOnStroke>>) =>
    createFindHoveredNodeOnStroke({ getValidFreehandKeyNodeIndices, isShapeWithoutNodes, zoomRef })(...args);

  const drawRedNodeTrashOverlay = (delNode: {
    strokeId?: string;
    nodeIdx?: number;
    x: number;
    y: number;
    btnX: number;
    btnY: number;
    bezierBtnX?: number;
    bezierBtnY?: number;
  }) => {
    clearActiveOverlay();
    const aCtx = activeCtxRef.current;
    if (!aCtx) return;
    const s = 1 / Math.min(2.4, Math.max(0.85, zoomRef.current));
    aCtx.save();
    aCtx.strokeStyle = 'rgba(37, 99, 235, 0.45)';
    aCtx.lineWidth = 2.2 * s;
    aCtx.beginPath();
    aCtx.arc(delNode.x, delNode.y, 9.5 * s, 0, Math.PI * 2);
    aCtx.stroke();
    aCtx.restore();
    if (delNode.strokeId !== undefined && delNode.nodeIdx !== undefined) {
      setFocusedNodeUiSynced({ strokeId: delNode.strokeId, nodeIdx: delNode.nodeIdx });
    }
  };

  interface ParallelSnapGuide {
    anchor: { x: number; y: number };
    snapped: { x: number; y: number };
    refEdge?: [{ x: number; y: number }, { x: number; y: number }];
    kind?: 'parallel' | 'symmetry';
    symmetryAxis?: [{ x: number; y: number }, { x: number; y: number }];
    badgeLabel?: string;
    angleArcs?: {
      vertex: { x: number; y: number };
      arm1: { x: number; y: number };
      arm2: { x: number; y: number };
    }[];
  }

  // Computes magnetic snap when dragging a polygon/polyline vertex node so incident edges easily snap parallel to opposite/other edges
  // AND snaps trapezoids / triangles into symmetrical (isosceles / equal-angle) shapes!
  const computeParallelNodeSnap = createParallelNodeSnapper({  });

  // Draws dashed parallel/symmetry guide lines, "//" parallel ticks, equal-angle arcs, & central symmetry axis on the active overlay canvas!
  const drawParallelSnapGuidesOverlay = (...args: Parameters<ReturnType<typeof createDrawParallelSnapGuidesOverlay>>) =>
    createDrawParallelSnapGuidesOverlay({ activeCanvasRef, activeCtxRef, CANVAS_DPR })(...args);

  // Toggle the Illustrator-style Dashed Bézier Tangent Line (o - - - [□] - - - o) on a specific node!
  const handleToggleNodeBezier = (...args: Parameters<ReturnType<typeof createHandleToggleNodeBezier>>) =>
    createHandleToggleNodeBezier({ activeBezierNodeRef, activePage, pushUndoSnapshot, showToast, updateActivePage })(...args);

  const handleDeleteSingleNode = (...args: Parameters<ReturnType<typeof createHandleDeleteSingleNode>>) =>
    createHandleDeleteSingleNode({ activePage, canDeleteStrokeNode, pushUndoSnapshot, showToast, updateActivePage })(...args);

  // Illustrator-style Smart Alignment & Magnetic Snap Helpers (Edges -> Red Line, Centers -> Red '+' Crosshair)
  const getTextAlignmentBox = (
    t: TextObject
  ): { minX: number; maxX: number; minY: number; maxY: number; cx: number; cy: number } => {
    const domEl = document.querySelector(`[data-text-id="${t.id}"]`) as HTMLElement | null;
    let w = domEl && domEl.offsetWidth > 0 ? domEl.offsetWidth : t.boxWidth || 0;
    let h = domEl && domEl.offsetHeight > 0 ? domEl.offsetHeight : t.boxHeight || 0;
    if (w <= 0 || h <= 0) {
      const vb = getTextVisualBounds(t);
      return {
        minX: vb.minX,
        maxX: vb.maxX,
        minY: vb.minY,
        maxY: vb.maxY,
        cx: vb.cx,
        cy: vb.cy,
      };
    }
    return {
      minX: t.x,
      maxX: t.x + w,
      minY: t.y,
      maxY: t.y + h,
      cx: t.x + w / 2,
      cy: t.y + h / 2,
    };
  };

  const getReferenceSnapBoxes = (...args: Parameters<ReturnType<typeof createGetReferenceSnapBoxes>>) =>
    createGetReferenceSnapBoxes({ activePage, getStrokeBounds, getTextAlignmentBox })(...args);

  const getSelectionCombinedBox = (...args: Parameters<ReturnType<typeof createGetSelectionCombinedBox>>) =>
    createGetSelectionCombinedBox({ activePage, getStrokeBounds, getTextAlignmentBox })(...args);

  const drawSmartAlignmentGuidesForBox = (...args: Parameters<ReturnType<typeof createDrawSmartAlignmentGuidesForBox>>) =>
    createDrawSmartAlignmentGuidesForBox({ activeCtxRef, activePage, clearActiveOverlay })(...args);

  textSmartAlignBridgeRef.current = {
    getReferenceSnapBoxes,
    drawSmartAlignmentGuidesForBox,
    clearActiveOverlay,
  };

  // Draws a crisp 1:1 Equal-Dimensions Visual Guide (Circle ◯ or Square □) when stretching a shape/ellipse/rectangle to 1:1 aspect ratio!
  // For small shapes (< 116px), hides long words ("Κύκλος"/"Τετράγωνο") and shows a crisp luminous 1:1 flash + compact "1:1" badge.
  const drawOneToOneSnapOverlay = (...args: Parameters<ReturnType<typeof createDrawOneToOneSnapOverlay>>) =>
    createDrawOneToOneSnapOverlay({ activeCtxRef, clearActiveOverlay })(...args);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>, pageIdx = activePageIndex) => createCanvasPointerDownHandler({ acceptCircuitCompletionProposal, activeAngleEditorRef, activeBezierNodeRef, activeCanvasRef, activeChemCorrectionRef, activeCtxRef, activeDeleteNodeRef, activeDrawingPageIndexRef, activeLayerId, activeNodeStrokeId, activeNotebook, activePage, activePageIndex, activePageIndexLiveRef, activePointerIdRef, activePointerTypeRef, activeTool, addNodeLongPressRef, atomOverlayHitRef, autoSwitchHitRef, autoSwitchHitsRef, cancelAddNodeLongPress, cancelCircuitCompletionProposal, cancelEndpointSnapPulse, cancelLaserTimers, cancelNodeMagnetTimer, cancelScrollMomentum, canvasRectRef, circuitProposal, clearActiveOverlay, computeHoverAddNodePoint, currentStrokePtsRef, draggingAngleArmRef, draggingAtomHandleRef, draggingForceHandleRef, draggingProposalCornerRef, draggingSpringAmpHandleRef, draggingSpringGraphRef, draggingSpringGraphResizeRef, draggingSpringMassRef, draggingTextRef, drawEraserCursorOverlay, drawInitialDot, edgeMapRef, editingTextId, endpointTapDownRef, eraseAtPoints, eraserDidModifyRef, eraserUndoRecordedRef, findNearestStrokeEndpoint, findSelectableObjectAtPagePoint, fingerEmptyTapTrackRef, focusAndPlaceCaretInTextBox, forceOverlayHitRef, forceSimAnimRef, getActiveAtomSim, getActiveForceSim, getActiveSpringSim, getCanvasPointFromNative, getEffectiveTextBold, getEffectiveTextFontFamily, getEffectiveTextShadow, getSelectionBounds, getStrokeBounds, getTextCaretAndWordAtPoint, getValidFreehandKeyNodeIndices, handleAlignSelected, handleAtomSimAction, handleForceSimAction, handleGroupSelected, handleUngroupSelected, heatSim, hitTestMathGraphHandle, hitTestWaveAxesGuideHandle, holdAnchorPtRef, hoverAddNodePreviewRef, imageCropMode, imageElementsCacheRef, insertNodeAtHoverPreview, isActivelyErasingRef, isClientPointInLassoSelection, isClientPointOnSelectableOrLasso, isClientPointOnTextElementGlyphs, isDraggingSelectionRef, isDrawingRef, isLivePdfMode, isMoveOnlyLassoSelection, isPagePointOnTextGlyphs, isPointNearStroke, isReadyMadeSimComponent, isShapeWithoutNodes, isSimulating, isSpringPaused, isSpringSimulating, knifeCutPtsRef, knifeCutTargetId, laserPageIdRef, laserStrokesRef, lassoAdditiveRef, lassoPolygonRef, lastAngleTapRef, lastChemCorrectionClickTimeRef, lastCreatedShapeIdsRef, lastEraserPtRef, lastHoldMoveTimeRef, lastPenActivityTimeRef, lastRawCanvasPtRef, lastTextCreatedTimeRef, lastTextTapRef, livePdfSimButtonsRef, mathGraphDragRef, outsidePanDragRef, penTapTrackRef, pencilOnlyMode, pinchStateRef, proposalOverlayHitRef, pushUndoSnapshot, releaseActiveTextBox, renderLaserOverlay, renderStaticSceneRef, resolveMathGraphDiagram, resolveTextResizeHandleFromRect, resolveWaveAxesDiagram, selectedImageId, selectedImageIds, selectedLassoTextIds, selectedReactionSimIdRef, selectedStrokeIds, selectedTextId, selectionTransformRef, setActiveAngleEditor, setActiveChemCorrection, setActiveNodeStrokeId, setActivePageIndex, setActiveTool, setDraggingNodeIdx, setEditingCaretRange, setEditingTextId, setFocusedNodeUiSynced, setForceSimAnim, setHookeLineAnim, setImageCropMode, setIsSimulating, setIsSpringPaused, setIsSpringSimulating, setSelectedHookeSpringId, setSelectedImageId, setSelectedImageIds, setSelectedLassoTextIds, setSelectedReactionSimId, setSelectedSpringGraphKey, setSelectedStrokeIds, setSelectedTextId, setShowToolSubBar, setSimCircuitSwitchClosed, setSpringGraphClearTick, setSqueezePalettePos, setTextAlign, setTextBold, setTextFontFamily, setTextFontSize, setTextShadow, setWaveGuideColor, shapePreset, shiftKeyPressedRef, showSimulationPanel, showToast, simActiveCategory, simCircuitSwitchClosed, snappedCurrentStrokeRef, springOverlayHitRef, springSimElapsedRef, springSimLastFrameTimeRef, squeezePalettePos, staticCanvasMapRef, staticCanvasRef, stopPullToAddPageHold, strokeColor, suppressNextUndoRecordRef, textAlign, textBold, textEditUndoRecordedForIdRef, textFontFamily, textFontSize, textShadow, unhookingDragStrokeIdsRef, updateActivePage, updateActiveSpringSimConfig, wakeSimCanvas, waveGuideDragRef, zoomRef, CANVAS_DPR })(e, pageIdx);

  // Finalize Lasso Selection (called either automatically when the pencil comes close to the start point, or on pointerUp!)
  const finalizeLassoSelection = (rawPoly: { x: number; y: number }[], eventShiftKey = false) => createFinalizeLassoSelection({ activePage, activePointerIdRef, activePointerTypeRef, atomOverlayHitRef, clearActiveOverlay, getEffectiveTextBold, getEffectiveTextFontFamily, getEffectiveTextShadow, getStrokeBounds, getStrokeSamplePoints, getTextVisualBounds, heatSim, isDrawingRef, isPagePointOnTextGlyphs, isPointInPolygon, isPointNearSegment, isPointNearStroke, lassoAdditiveRef, lassoModeRef, lassoPolygonRef, lastLassoEmptyTapPtRef, pageHeight, pageWidth, pendulumPhysRef, selectedImageId, selectedImageIds, selectedLassoTextIds, selectedReactionSimIdRef, selectedStrokeIds, setActiveNodeStrokeId, setEditingTextId, setSelectedImageId, setSelectedImageIds, setSelectedLassoTextIds, setSelectedReactionSimId, setSelectedSpringGraphKey, setSelectedStrokeIds, setSelectedTextId, setShowToolSubBar, setStrokeColor, setTextAlign, setTextBold, setTextFontFamily, setTextFontSize, setTextShadow, shiftKeyPressedRef, showToast, springOverlayHitRef, updateActivePage })(rawPoly, eventShiftKey);

  const getEraserRadius = () => {
    if (eraserSize === 'small') {
      return eraserSubType === 'precision' ? 6 : 10;
    }
    if (eraserSize === 'medium') {
      return eraserSubType === 'precision' ? 13 : 18;
    }
    // 'large' — significantly larger eraser radius
    return eraserSubType === 'precision' ? 46 : 60;
  };

  const drawEraserCursorOverlay = (pt: { x: number; y: number }) => {
    const canvas = activeCanvasRef.current;
    const ctx = activeCtxRef.current;
    if (!canvas || !ctx) return;
    const r = getEraserRadius();
    ctx.save();
    ctx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);
    ctx.clearRect(0, 0, canvas.width / CANVAS_DPR, canvas.height / CANVAS_DPR);
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
    if (eraserSubType === 'precision') {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.12)';
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = 'rgba(220, 38, 38, 0.85)';
      ctx.setLineDash([3, 2]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 1.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(220, 38, 38, 0.9)';
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(148, 163, 184, 0.18)';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(71, 85, 105, 0.75)';
      ctx.stroke();
    }
    ctx.restore();
  };

  const eraseAtPoints = (...args: Parameters<ReturnType<typeof createEraseAtPoints>>) =>
    createEraseAtPoints({ activeDrawingPageIndexRef, activeNotebookLiveRef, activePage, activePageIndex, eraserDidModifyRef, eraserRenderRafRef, eraserSubType, eraserUndoRecordedRef, getEraserRadius, getStrokeBounds, isActivelyErasingRef, isPointNearStroke, isTvReceiverModeRef, liveTvSenderRef, notebooksRef, pushUndoSnapshot, remoteUpdatedAtMapRef, renderStaticSceneRef, updateActivePage })(...args);

  const wasHoveringHeatGraphRef = useRef<boolean>(false);

  // ULTRA-FAST POINTER MOVE: Zero React re-renders while drawing!
  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => createCanvasPointerMoveHandler({ activeAngleEditorRef, activeBezierNodeRef, activeCanvasRef, activeCtxRef, activeDeleteNodeRef, activeDrawingPageIndexRef, activeLayerId, activeNodeStrokeId, activeNotebookLiveRef, activePage, activePageIndexLiveRef, activePointerIdRef, activePointerTypeRef, activeTool, addNodeLongPressRef, applySpringSimParametersToStrokes, applyTightLassoCropToImage, arrowEnd, attachMassToSpringAndCreateEquilibriumClone, attachPointerToSpring, attachVectorsForSynthesis, attachWeightToWeightChain, buildForceArrowStroke, buildSpringQuadCorners, canDeleteStrokeNode, cancelAddNodeLongPress, cancelEndpointSnapPulse, cancelLaserTimers, cancelNodeMagnetTimer, circuitProposal, clearActiveOverlay, computeHoverAddNodePoint, computeParallelNodeSnap, currentStrokePtsRef, draggingAngleArmRef, draggingAtomHandleRef, draggingForceHandleRef, draggingNodeIdx, draggingProposalCornerRef, draggingSpringAmpHandleRef, draggingSpringGraphRef, draggingSpringGraphResizeRef, draggingSpringMassRef, draggingTextRef, drawEraserCursorOverlay, drawIncrementalSegment, drawOneToOneSnapOverlay, drawParallelSnapGuidesOverlay, drawRedNodeTrashOverlay, drawSmartAlignmentGuidesForBox, drawTwoPointSegment, edgeMapRef, endpointSnapHoverRef, endpointTapDownRef, eraseAtPoints, evalCircuitProposalSpan, fillStyle, fillTransparency, finalizeLassoSelection, findHoveredNodeOnStroke, findNearestStrokeEndpoint, getActiveForceSim, getActiveSpringSim, getCanvasPointFromNative, getEraserRadius, getReferenceSnapBoxes, getSelectionBounds, getSelectionCombinedBox, getSpringTerminalsAndWidthVec, getStrokeBounds, getValidFreehandKeyNodeIndices, getValidSpringSims, getWeightChainIds, getWeightChainRootId, heatSim, heatStopwatchRunning, holdAnchorPtRef, holdTimerRef, holdToSnapEnabled, hoverAddNodePreviewRef, imageCropMode, isDraggingSelectionRef, isDrawingRef, isNearExactInt, isPointNearSegment, isSpringSimulating, knifeCutPtsRef, knifeCutTargetId, lassoModeRef, lassoPolygonRef, lastCreatedShapeIdsRef, lastEraserPtRef, lastHoldMoveTimeRef, lastPenActivityTimeRef, lastPenLiftTimeRef, lastRawCanvasPtRef, lineStyle, mathGraphDragRef, midpointAddNodePulseRafRef, nodeMagnetTimerRef, orientSpringWidthVec, penTapTrackRef, pencilHoverTwistRef, pendingPhysicsMagnetRef, pendulumPhysRef, pinchStateRef, renderLaserOverlay, renderLiveOverlayStroke, renderStaticSceneRef, scribbleToEraseEnabled, selectedImageId, selectedImageIds, selectedLassoTextIds, selectedStrokeIds, selectionTransformRef, setActiveAngleEditor, setActiveNodeStrokeId, setCircuitProposal, setCropPolygonPts, setDraggingNodeIdx, setImageCropMode, setNodeMagnetState, setSelectedStrokeIds, setSpringSettleAnim, setSqueezePalettePos, shapePreset, showSimulationPanel, showToast, simActiveCategory, snapAndAttachSpringToSupport, snappedCurrentStrokeRef, springSettleAnimRef, springSimElapsedRef, stopMidpointAddNodePulse, strokeColor, suppressNextUndoRecordRef, symmetricBezierHandlesRef, syncAttachedPointersOnSpring, triggerEndpointSnapPulse, tryMatchManualArrowheadOnLine, unhookingDragStrokeIdsRef, updateActivePage, updateActiveSpringSimConfig, wakeSimCanvas, wasHoveringHeatGraphRef, waveGuideDragRef, withSuppressedUndo, zoomRef, CANVAS_DPR })(e);

  const tryMatchManualArrowheadOnLine = (...args: Parameters<ReturnType<typeof createTryMatchManualArrowheadOnLine>>) =>
    createTryMatchManualArrowheadOnLine({  })(...args);

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => createCanvasPointerUpHandler({ activeDrawingPageIndexRef, activeLayerId, activeNotebookLiveRef, activePage, activePageIndex, activePointerIdRef, activePointerTypeRef, activeTool, applySideEdgeCropToImage, applyTightLassoCropToImage, arrowEnd, attachMassToSpringAndCreateEquilibriumClone, attachPointerToSpring, attachWeightToWeightChain, bondAtomsByElectronDrag, cancelAddNodeLongPress, cancelLaserTimers, cancelNodeMagnetTimer, clearActiveOverlay, clearGlobalLaserCanvas, commitLiveEraserStateIfNeeded, currentStrokePtsRef, doubleTapEmptyEraserEnabled, draggingAngleArmRef, draggingAtomHandleRef, draggingForceHandleRef, draggingProposalCornerRef, draggingSpringAmpHandleRef, draggingSpringGraphRef, draggingSpringGraphResizeRef, draggingSpringMassRef, drawStrokeOnContext, endpointSnapHoverRef, endpointTapDownRef, fillGradient, fillStyle, fillTransparency, finalizeLassoSelection, findSelectableObjectAtPagePoint, flushPendingSimDragCommit, focusAndPlaceCaretInTextBox, getActiveAtomSim, getNextPageZOrder, getSpringTerminalsAndWidthVec, getStrokeBounds, getTextCaretAndWordAtPoint, getValidSpringSims, getWeightChainIds, getWeightChainRootId, handleAtomSimAction, heatSim, holdAnchorPtRef, holdTimerRef, holdToSnapEnabled, imageCropMode, isDraggingSelectionRef, isDrawingRef, isPagePointOnTextGlyphs, isPointNearStroke, isShapeWithoutNodes, isTvReceiverModeRef, knifeCutPtsRef, knifeCutTargetId, laserClearTimerRef, laserFadeRafRef, laserStrokesRef, lassoPolygonRef, lastCreatedShapeIdsRef, lastEndpointTapRef, lastEraserPtRef, lastHoldMoveTimeRef, lastNonEraserToolRef, lastPenActivityTimeRef, lastPenLiftTimeRef, lastRawCanvasPtRef, lastRealPenStrokeEndTimeRef, lastStationaryPenTapRef, lastTextTapRef, lineStyle, liveTvSenderRef, mathGraphDragRef, penSubType, penTapTrackRef, pendingPhysicsMagnetRef, pendulumPhysRef, renderLaserOverlay, renderStaticSceneRef, rulerState, scheduleCoalescedStaticRender, scribbleToEraseEnabled, selectedImageId, selectedImageIds, selectedLassoTextIds, selectedStrokeIds, selectionTransformRef, setActiveAngleEditor, setActiveNodeStrokeId, setActiveTool, setCropPolygonPts, setDraggingNodeIdx, setImageCropMode, setKnifeCutTargetId, setNodeMagnetState, setPendulumStopwatchElapsedMs, setPendulumStopwatchRunning, setSelectedImageId, setSelectedImageIds, setSelectedLassoTextIds, setSelectedReactionSimId, setSelectedStrokeIds, setSelectedTextId, setShowToolSubBar, setSpringGraphClearTick, shapePreset, shapeSliceStyle, showPendulumStopwatch, showSimulationPanel, showToast, simActiveCategory, snappedCurrentStrokeRef, staticCanvasRef, staticPageRenderCacheRef, strokeColor, strokeWidth, suppressNextUndoRecordRef, tryMatchManualArrowheadOnLine, unhookingDragStrokeIdsRef, updateActivePage, waveGuideColor, waveGuideDragRef, withSuppressedUndo, CANVAS_DPR })(e);

  const handleGroupSelected = () => {
    const effectiveImgIds =
      selectedImageIds.length > 0 ? selectedImageIds : selectedImageId ? [selectedImageId] : [];
    const effectiveTextIds =
      selectedLassoTextIds.length > 0
        ? selectedLassoTextIds
        : selectedTextId
        ? [selectedTextId]
        : [];
    const totalCount =
      selectedStrokeIds.length + effectiveImgIds.length + effectiveTextIds.length;
    if (totalCount < 2) return;
    const newGroupId = `grp-${Date.now()}`;
    updateActivePage((page) => ({
      ...page,
      strokes: page.strokes.map((s) =>
        selectedStrokeIds.includes(s.id) ? { ...s, groupId: newGroupId } : s
      ),
      images: (page.images || []).map((im) =>
        effectiveImgIds.includes(im.id) ? { ...im, groupId: newGroupId } : im
      ),
      texts: (page.texts || []).map((t) =>
        effectiveTextIds.includes(t.id) ? { ...t, groupId: newGroupId } : t
      ),
    }));
    if (selectedTextId && !selectedLassoTextIds.includes(selectedTextId)) {
      setSelectedLassoTextIds(effectiveTextIds);
      setSelectedTextId(null);
    }
    showToast(`🔗 Group (${totalCount} αντικείμενα)`);
  };

  const handleUngroupSelected = (...args: Parameters<ReturnType<typeof createHandleUngroupSelected>>) =>
    createHandleUngroupSelected({ activePage, isReadyMadeSimComponent, selectedImageId, selectedImageIds, selectedLassoTextIds, selectedStrokeIds, selectedTextId, showToast, updateActivePage })(...args);

  // Unified Z-Order / Layering across Images, Shapes / Strokes / Groups, AND Text Boxes:
  // - 'to-back': Send to Back (Εντελώς πίσω)
  // - 'step-back': Send Backward (-1 επίπεδο πίσω — περνάει πίσω από το επικαλυπτόμενο αντικείμενο!)
  // - 'step-front': Bring Forward (+1 επίπεδο μπροστά — περνάει μπροστά από το επικαλυπτόμενο αντικείμενο!)
  // - 'to-front': Bring to Front (Εντελώς μπροστά)
  const handleZOrderSelected = (action: 'to-back' | 'step-back' | 'step-front' | 'to-front') => createZOrderSelectedHandler({ activeNodeStrokeId, getStrokeBounds, heatSim, renderStaticSceneRef, scheduleCoalescedStaticRender, selectedImageId, selectedLassoTextIds, selectedStrokeIds, selectedTextId, showToast, updateActivePage })(action);

  // Apply Color, Thickness, or Line Style to any selected line, shape, group of lines, recently drawn shape, or selected Text Box!
  const applyColorToSelection = useCallback(
    (...args: Parameters<ReturnType<typeof createApplyColorToSelection>>) =>
      createApplyColorToSelection({ activeNodeStrokeId, activePage, activeTextRangeRef, activeTool, applyStyleToTextRange, colorSlots, colorStripRef, editingTextId, getActiveRangeForText, heatSim, imageElementsCacheRef, lastCreatedShapeIdsRef, recordRecentColor, renderStaticSceneRef, selectedImageId, selectedImageIds, selectedLassoTextIds, selectedStrokeIds, selectedTextId, setActiveTextRange, setColorStripPage, setEditingTextId, setFillColor, setSelectedTextId, setStrokeColor, setWaveGuideColor, updateActivePage })(...args),
    [
      activeTool,
      selectedStrokeIds,
      activeNodeStrokeId,
      selectedLassoTextIds,
      selectedTextId,
      editingTextId,
      selectedImageId,
      selectedImageIds,
      activePage.images,
      updateActivePage,
      recordRecentColor,
    ]
  );

  const applyWaveGuideColor = useCallback(
    (c: string) => {
      setWaveGuideColor(c);
      recordRecentColor(c);
      const candidateIds =
        selectedStrokeIds.length > 0
          ? selectedStrokeIds
          : activeNodeStrokeId
          ? [activeNodeStrokeId]
          : lastCreatedShapeIdsRef.current;
      updateActivePage((page) => {
        const diag = resolveWaveAxesDiagram(page, candidateIds);
        if (!diag) return page;
        return {
          ...page,
          strokes: page.strokes.map((s) => {
            if (
              s.groupId === diag.groupId &&
              (s.shapeType === 'wave-guide-top' || s.shapeType === 'wave-guide-bottom')
            ) {
              return { ...s, color: c };
            }
            return s;
          }),
        };
      });
    },
    [selectedStrokeIds, activeNodeStrokeId, updateActivePage, resolveWaveAxesDiagram, recordRecentColor]
  );

  const adjustSelectedWaveAxesGuides = useCallback(
    (...args: Parameters<ReturnType<typeof createAdjustSelectedWaveAxesGuides>>) =>
      createAdjustSelectedWaveAxesGuides({ activeNodeStrokeId, lastCreatedShapeIdsRef, resolveWaveAxesDiagram, selectedStrokeIds, updateActivePage })(...args),
    [selectedStrokeIds, activeNodeStrokeId, updateActivePage, resolveWaveAxesDiagram]
  );

  const applyWidthToSelection = useCallback(
    (...args: Parameters<ReturnType<typeof createApplyWidthToSelection>>) =>
      createApplyWidthToSelection({ activeNodeStrokeId, activeTool, lastCreatedShapeIdsRef, selectedStrokeIds, setStrokeWidth, updateActivePage })(...args),
    [activeTool, selectedStrokeIds, activeNodeStrokeId, updateActivePage]
  );

  const applyLineStyleToSelection = useCallback(
    (...args: Parameters<ReturnType<typeof createApplyLineStyleToSelection>>) =>
      createApplyLineStyleToSelection({ activeNodeStrokeId, activeTool, lastCreatedShapeIdsRef, selectedStrokeIds, setArrowEnd, setLineStyle, updateActivePage })(...args),
    [activeTool, selectedStrokeIds, activeNodeStrokeId, updateActivePage]
  );

  // Toggle Fill ("Γέμισμα" <-> "Χωρίς Γέμισμα") for both future shapes/closed loops AND any selected/recently drawn shape
  const toggleFillStyleToSelection = useCallback(
    (...args: Parameters<ReturnType<typeof createToggleFillStyleToSelection>>) =>
      createToggleFillStyleToSelection({ activeNodeStrokeId, activePage, activeTool, editingTextId, fillColor, fillGradient, fillStyle, fillTransparency, lastCreatedShapeIdsRef, selectedStrokeIds, selectedTextId, setFillStyle, showToast, strokeColor, suppressNextUndoRecordRef, updateActivePage })(...args),
    [
      activeTool,
      selectedStrokeIds,
      activeNodeStrokeId,
      activePage.strokes,
      activePage.texts,
      selectedTextId,
      editingTextId,
      fillStyle,
      fillTransparency,
      fillGradient,
      updateActivePage,
      showToast,
    ]
  );

  // Apply Fill Transparency (0% to 95% in 5% steps, default: 90% very transparent)
  const applyFillTransparencyToSelection = useCallback(
    (...args: Parameters<ReturnType<typeof createApplyFillTransparencyToSelection>>) =>
      createApplyFillTransparencyToSelection({ activeNodeStrokeId, activePage, activeTool, editingTextId, fillColor, lastCreatedShapeIdsRef, selectedStrokeIds, selectedTextId, setFillTransparency, strokeColor, suppressNextUndoRecordRef, updateActivePage })(...args),
    [
      activeTool,
      selectedStrokeIds,
      activeNodeStrokeId,
      activePage.strokes,
      updateActivePage,
    ]
  );

  // Apply fill gradient intensity (0% = flat, 100% = strong top-dark -> bottom-light) to selected shapes/groups
  const applyFillGradientToSelection = useCallback(
    (...args: Parameters<ReturnType<typeof createApplyFillGradientToSelection>>) =>
      createApplyFillGradientToSelection({ activeNodeStrokeId, activePage, activeTool, fillTransparency, lastCreatedShapeIdsRef, selectedStrokeIds, setFillGradient, suppressNextUndoRecordRef, updateActivePage })(...args),
    [
      activeTool,
      selectedStrokeIds,
      activeNodeStrokeId,
      activePage.strokes,
      fillTransparency,
      updateActivePage,
    ]
  );

  const getNextAvailableNoteTitle = useCallback((existingNotebooks: Notebook[]): string => {
    const usedNums = new Set<number>();
    for (const nb of existingNotebooks) {
      const m = (nb.title || '').trim().match(/^Σημείωση\s+0*(\d+)$/i);
      if (m) {
        const n = parseInt(m[1], 10);
        if (Number.isFinite(n) && n > 0) usedNums.add(n);
      }
    }
    let candidate = 1;
    while (usedNums.has(candidate)) {
      candidate++;
    }
    return `Σημείωση ${String(candidate).padStart(2, '0')}`;
  }, []);

  const handleCreateNewNoteTab = useCallback(
    (...args: Parameters<ReturnType<typeof createHandleCreateNewNoteTab>>) =>
      createHandleCreateNewNoteTab({ activeDrawingPageIndexRef, activeLibraryFolder, activeNotebook, checkFileAndStorageOrOpenModal, currentUser, getNextAvailableNoteTitle, isAdminUserRef, notebooksRef, panRef, pauseAndReleaseSimulationsRef, setActiveNotebookId, setActivePageIndex, setNotebooks, setOpenNotebookIds, setPan, setViewMode, showToast, showcaseFolderNameRef, showcaseMasterNotebooksRef, userEditedInSessionRef })(...args),
    [notebooks.length, activeLibraryFolder, activeNotebook?.folder, showToast, currentUser, checkFileAndStorageOrOpenModal]
  );

  const handleCloseCurrentTab = useCallback(
    (...args: Parameters<ReturnType<typeof createHandleCloseCurrentTab>>) =>
      createHandleCloseCurrentTab({ activeDrawingPageIndexRef, activeLibraryFolder, activeNotebook, activeNotebookId, clearGuestEphemeralWorkspace, currentUser, isAdminUserRef, notebooks, openNotebookIds, pauseAndReleaseSimulationsRef, restoreShowcaseNotebookToMaster, setActiveLibraryFolder, setActiveNotebookId, setActivePageIndex, setIsClosingDocument, setOpenNotebookIds, setViewMode, showToast, showcaseFolderNameRef, viewMode })(...args),
    [viewMode, activeNotebookId, activeNotebook, openNotebookIds, notebooks, activeLibraryFolder, currentUser, clearGuestEphemeralWorkspace, restoreShowcaseNotebookToMaster, showToast]
  );

  // Global Tab Shortcuts: Cmd+T / Ctrl+T / Alt+T (New File Tab) & Cmd+W / Ctrl+W / Alt+W (Close Current Tab)
  useEffect(() => {
    const onTabShortcutKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable ||
          target.closest('[contenteditable="true"]'))
      ) {
        return;
      }
      if ((e.metaKey || e.ctrlKey || e.altKey) && !e.shiftKey) {
        const code = e.code;
        const key = e.key.toLowerCase();
        if (code === 'KeyT' || key === 't' || key === 'τ') {
          e.preventDefault();
          e.stopPropagation();
          handleCreateNewNoteTab();
          return;
        }
        if (code === 'KeyW' || key === 'w' || key === 'ς') {
          if (viewMode === 'editor') {
            e.preventDefault();
            e.stopPropagation();
            handleCloseCurrentTab();
          }
          return;
        }
      }
    };
    window.addEventListener('keydown', onTabShortcutKeyDown, { capture: true });
    return () => {
      window.removeEventListener('keydown', onTabShortcutKeyDown, { capture: true });
    };
  }, [handleCreateNewNoteTab, handleCloseCurrentTab, viewMode]);

  const toggleImagesLibrary = useCallback(() => {
    setShowShapeLibraryPanel((prev) => {
      const next = !prev;
      if (next) {
        setShowWidthPopover(false);
        setShowColorPopover(false);
        showToast('🖼️ Images (Συλλογή Εικόνων & Σχημάτων) — I / Ι');
      } else {
        showToast('🖼️ Κλείσιμο Συλλογής Εικόνων');
      }
      return next;
    });
  }, [showToast]);

  const toggleRuler = useCallback(() => {
    const targetPageObj = activeNotebook.pages[activePageIndex] || activePage;
    const targetPid = targetPageObj.id;
    const existingForPage = rulersByPageId[targetPid] || targetPageObj.ruler;
    const pH = getPageLogicalHeight(targetPageObj);
    const pageTopY = getPageTopOffset(activePageIndex);
    const wsH = workspaceRef.current?.clientHeight || 820;
    const viewCenterDocY = (-panRef.current.y + wsH * 0.5) / zoomRef.current;
    const localCenterY = Math.max(
      120,
      Math.min(pH - 120, Math.round(viewCenterDocY - pageTopY))
    );
    const isNowVisible = !((rulersByPageId[targetPid] || targetPageObj.ruler)?.visible);
    setRulerState(
      (r) => ({
        ...r,
        visible: !r.visible,
        y: !r.visible && !existingForPage ? localCenterY : r.y,
        angle: !r.visible ? 90 : r.angle,
        showMm: !r.visible ? true : r.showMm,
      }),
      targetPid
    );
    showToast(
      isNowVisible
        ? '📏 Ruler (Χάρακας) — R / Ρ: Εμφάνιση'
        : '📏 Ruler (Χάρακας) — R / Ρ: Απόκρυψη'
    );
  }, [
    activeNotebook.pages,
    activePageIndex,
    activePage,
    rulersByPageId,
    getPageTopOffset,
    setRulerState,
    showToast,
  ]);

  // GLOBAL KEYBOARD SHORTCUTS (Works identically in both Greek [Ελληνικά] & English [Αγγλικά] keyboard layouts!)
  // Bound ONCE per editor session via latest-handler ref (zero add/removeEventListener churn on 120Hz drawing!)
  const globalShortcutsKeyDownRef = useRef<((e: KeyboardEvent) => void) | null>(null);
  globalShortcutsKeyDownRef.current = (e: KeyboardEvent) => {
    handleEditorKeyboardShortcuts(e, {
      activeLayerId,
      activeNodeStrokeId,
      activePage,
      activeTextRangeRef,
      activeTool,
      adjustTextSpansOnEdit,
      applyColorToSelection,
      atomOverlayHitRef,
      computeFitWidthZoom,
      currentUser,
      editingTextId,
      focusAndPlaceCaretInTextBox,
      getWeightChainIds,
      handleAlignSelected,
      handleCloseCurrentTab,
      handleCopySelected,
      handleCutSelected,
      handleDuplicateSelected,
      handleGroupSelected,
      handlePaste,
      handleUngroupSelected,
      heatSim,
      isShapeWithoutNodes,
      lassoMode,
      lassoModeRef,
      lassoPolygonRef,
      lastArrowNudgeAtRef,
      lastColorKeyTapRef,
      lastCreatedShapeIdsRef,
      lastPasteHandledAtRef,
      notebooksRef,
      pendingCropTimerRef,
      pendingRulerTimerRef,
      renderStaticSceneRef,
      selectedImageId,
      selectedImageIds,
      selectedLassoTextIds,
      selectedReactionSimId,
      selectedReactionSimIdRef,
      selectedSpringGraphKey,
      selectedStrokeIds,
      selectedTextId,
      setActiveNodeStrokeId,
      setActiveTextRange,
      setActiveTool,
      setDraggingNodeIdx,
      setEditingTextId,
      setEraserSubType,
      setFillStyle,
      setImageCropMode,
      setLassoMode,
      setSelectedImageId,
      setSelectedImageIds,
      setSelectedLassoTextIds,
      setSelectedStrokeIds,
      setSelectedTextId,
      setShapePreset,
      setShowAlignSubBar,
      setShowToolSubBar,
      shapePreset,
      shiftKeyPressedRef,
      showAlignSubBar,
      showMathModal,
      showSettingsModal,
      showShapeLibraryPanel,
      showThumbnailsModal,
      showToast,
      springOverlayHitRef,
      toggleFillStyleToSelection,
      toggleImagesLibrary,
      toggleRuler,
      updateActivePage,
      viewMode,
      zoomAroundViewportCenter,
      zoomRef,
    });
  };

  // Daily Feature Usage Log — Rising-Edge Tracker (LocalStorage only, 0 Firestore writes, 0ms drawing impact)
  const prevTrackedFlagsRef = useRef<{
    viewMode: string;
    showSimulationPanel: boolean;
    simCategory: string;
    showLiveTv: boolean;
    showShapeLibraryPanel: boolean;
    showLayersPanel: boolean;
    showThumbnailsModal: boolean;
    showMathModal: boolean;
    showSettingsModal: boolean;
    showPeriodicTableModal: boolean;
    hasAiAnimate: boolean;
    rulerVisible: boolean;
  }>({
    viewMode: '',
    showSimulationPanel: false,
    simCategory: '',
    showLiveTv: false,
    showShapeLibraryPanel: false,
    showLayersPanel: false,
    showThumbnailsModal: false,
    showMathModal: false,
    showSettingsModal: false,
    showPeriodicTableModal: false,
    hasAiAnimate: false,
    rulerVisible: false,
  });

  useEffect(() => runAppEffect_24({ aiAnimateModal, isLiveTvBroadcasting, prevTrackedFlagsRef, rulerState, showLayersPanel, showLiveTvMenu, showMathModal, showPeriodicTableModal, showSettingsModal, showShapeLibraryPanel, showSimulationPanel, showThumbnailsModal, simActiveCategory, viewMode }), [
    viewMode,
    showSimulationPanel,
    simActiveCategory,
    showLiveTvMenu,
    isLiveTvBroadcasting,
    showShapeLibraryPanel,
    showLayersPanel,
    showThumbnailsModal,
    showMathModal,
    showSettingsModal,
    showPeriodicTableModal,
    aiAnimateModal,
    rulerState.visible,
  ]);

  useEffect(() => {
    if (viewMode !== 'editor') return;
    const onKeyDown = (e: KeyboardEvent) => {
      globalShortcutsKeyDownRef.current?.(e);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift' || !e.shiftKey) {
        shiftKeyPressedRef.current = false;
      }
    };
    const onWindowBlur = () => {
      shiftKeyPressedRef.current = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [viewMode]);

  const loadImageElementForOcr = useCallback(
    async (dataUrl: string): Promise<HTMLImageElement | null> => {
      const cached = imageElementsCacheRef.current.get(dataUrl);
      if (cached && cached.complete && cached.naturalWidth > 0) {
        return cached;
      }
      return new Promise((resolve) => {
        const img = new Image();
        if (dataUrl.startsWith('http')) {
          img.crossOrigin = 'anonymous';
        }
        img.onload = () => {
          imageElementsCacheRef.current.set(dataUrl, img);
          resolve(img);
        };
        img.onerror = () => resolve(null);
        img.src = dataUrl.startsWith('/mind_maps/')
          ? dataUrl.replace(/\.png(\?.*)?$/i, '.webp$1')
          : dataUrl;
      });
    },
    []
  );

  // 1. Manual (on-demand) Lasso Handwriting or Imported/Pasted Image -> Calligraphic / Greek Text OCR conversion via Gemini Vision
  const handleConvertLassoToCalligraphic = useCallback(
    (...args: Parameters<ReturnType<LassoOcrHandlersMod['createHandleConvertLassoToCalligraphic']>>) => {
      void loadLassoOcrHandlers().then((m) => m.createHandleConvertLassoToCalligraphic({ activeLayerId, activeNodeStrokeId, activeNotebook, activePage, computeMaxFitFontSizeForBox, consumeAiQuotaOrOpenModal, currentUser, drawStrokeOnContext, getStrokeBounds, isAiUnavailable, isConvertingHandwriting, loadImageElementForOcr, reflowTextForResponsiveBox, selectedImageId, selectedImageIds, selectedStrokeIds, setActiveNodeStrokeId, setIsConvertingHandwriting, setSelectedImageId, setSelectedImageIds, setSelectedStrokeIds, setSelectedTextId, setShowToolSubBar, setTextBold, setTextFontFamily, setTextFontSize, showToast, strokeColor, updateActivePage })(...args));
    },
    [
    isConvertingHandwriting,
    selectedStrokeIds,
    selectedImageIds,
    selectedImageId,
    activeNodeStrokeId,
    activePage,
    activeNotebook?.title,
    strokeColor,
    activeLayerId,
    loadImageElementForOcr,
    computeMaxFitFontSizeForBox,
    updateActivePage,
    showToast,
    isAiUnavailable,
    consumeAiQuotaOrOpenModal,
    currentUser,
  ]
  );

  // 1b. Manual (on-demand) Lasso Handwriting or Image -> Code / Greek ΑΕΠΠ Pseudocode (ΓΛΩΣΣΑ) OCR with automatic indentation (inside Math menu)
  const handleConvertLassoToCodeOCR = useCallback(
    (...args: Parameters<ReturnType<LassoOcrHandlersMod['createHandleConvertLassoToCodeOCR']>>) => {
      void loadLassoOcrHandlers().then((m) => m.createHandleConvertLassoToCodeOCR({ activeLayerId, activeNodeStrokeId, activeNotebook, activePage, computeMaxFitFontSizeForBox, consumeAiQuotaOrOpenModal, currentUser, drawStrokeOnContext, getStrokeBounds, isAiUnavailable, isConvertingHandwriting, loadImageElementForOcr, measureWrappedTextLayout, selectedImageId, selectedImageIds, selectedStrokeIds, setActiveNodeStrokeId, setIsConvertingHandwriting, setSelectedImageId, setSelectedImageIds, setSelectedStrokeIds, setSelectedTextId, setShowToolSubBar, setTextBold, setTextFontFamily, setTextFontSize, showToast, strokeColor, updateActivePage })(...args));
    },
    [
    isConvertingHandwriting,
    selectedStrokeIds,
    selectedImageIds,
    selectedImageId,
    activeNodeStrokeId,
    activePage,
    activeNotebook?.title,
    strokeColor,
    activeLayerId,
    loadImageElementForOcr,
    computeMaxFitFontSizeForBox,
    measureWrappedTextLayout,
    updateActivePage,
    showToast,
    isAiUnavailable,
    consumeAiQuotaOrOpenModal,
    currentUser,
  ]
  );

  // 2. Manual (on-demand) Lasso Handwriting or Image -> MathOCR / MathType (KaTeX fractions, ⇒, =, units) via Gemini Vision
  const handleConvertLassoToMathOCR = useCallback(
    (...args: Parameters<ReturnType<LassoOcrHandlersMod['createHandleConvertLassoToMathOCR']>>) => {
      void loadLassoOcrHandlers().then((m) => m.createHandleConvertLassoToMathOCR({ activeLayerId, activeNodeStrokeId, activeNotebook, activePage, consumeAiQuotaOrOpenModal, currentUser, drawStrokeOnContext, getStrokeBounds, isAiUnavailable, isConvertingHandwriting, loadImageElementForOcr, selectedImageId, selectedImageIds, selectedStrokeIds, setActiveNodeStrokeId, setIsConvertingHandwriting, setSelectedImageId, setSelectedImageIds, setSelectedStrokeIds, setSelectedTextId, setShowToolSubBar, setTextFontSize, setWaveDiagramPrompt, showToast, updateActivePage })(...args));
    },
    [
    isConvertingHandwriting,
    selectedStrokeIds,
    selectedImageIds,
    selectedImageId,
    activeNodeStrokeId,
    activePage,
    activeNotebook?.title,
    strokeColor,
    activeLayerId,
    loadImageElementForOcr,
    updateActivePage,
    showToast,
    isAiUnavailable,
    consumeAiQuotaOrOpenModal,
    currentUser,
  ]
  );

  const handleConvertLassoToChemOCR = useCallback(
    (...args: Parameters<ReturnType<LassoOcrHandlersMod['createHandleConvertLassoToChemOCR']>>) => {
      void loadLassoOcrHandlers().then((m) => m.createHandleConvertLassoToChemOCR({ activeNodeStrokeId, activeNotebook, activePage, consumeAiQuotaOrOpenModal, currentUser, drawStrokeOnContext, getNextDefaultAtomSimName, getStrokeBounds, getValidAtomSims, isAiUnavailable, isConvertingHandwriting, selectedStrokeIds, setActiveNodeStrokeId, setIsConvertingHandwriting, setSelectedStrokeIds, setShowSimulationPanel, setSimActiveCategory, showToast, updateActivePage })(...args));
    },
    [
    isConvertingHandwriting,
    selectedStrokeIds,
    activeNodeStrokeId,
    activePage,
    activeNotebook?.title,
    computeReactionBondsForAtomSim,
    getNextDefaultAtomSimName,
    getValidAtomSims,
    triggerAtomReactionAnimation,
    updateActivePage,
    showToast,
    isAiUnavailable,
    consumeAiQuotaOrOpenModal,
    activePlan,
    currentUser,
  ]
  );

  const handleCheckChemistryInTextBox = useCallback(
    (...args: Parameters<ReturnType<LassoOcrHandlersMod['createHandleCheckChemistryInTextBox']>>) => {
      void loadLassoOcrHandlers().then((m) => m.createHandleCheckChemistryInTextBox({ activePage, activePlan, currentUser, editingTextId, getNextDefaultAtomSimName, getValidAtomSims, selectedTextId, setEditingTextId, setSelectedTextId, setShowSimulationPanel, setSimActiveCategory, setUserAiUsage, showToast, updateActivePage, userAiUsageRef })(...args));
    },
    [
      selectedTextId,
      editingTextId,
      activePage,
      computeReactionBondsForAtomSim,
      getNextDefaultAtomSimName,
      getValidAtomSims,
      triggerAtomReactionAnimation,
      updateActivePage,
      showToast,
    ]
  );

  // 🧊 3D.OCR (από χειρόγραφη ένωση με Λάσο, π.χ. H2O, CH4, CO2, NH3, SO2, BF3, NaCl...):
  // Αναγνωρίζει την ένωση και εμφανίζει απευθείας το Draggable 3D Μόριο με νέφος φορτίου δ⁺/δ⁻!
  const handleConvertLassoTo3DMoleculeOCR = useCallback(
    (...args: Parameters<ReturnType<LassoOcrHandlersMod['createHandleConvertLassoTo3DMoleculeOCR']>>) => {
      void loadLassoOcrHandlers().then((m) => m.createHandleConvertLassoTo3DMoleculeOCR({ activeNodeStrokeId, activeNotebook, activePage, consumeAiQuotaOrOpenModal, currentUser, drawStrokeOnContext, getNextDefaultAtomSimName, getStrokeBounds, getValidAtomSims, isAiUnavailable, isConvertingHandwriting, selectedStrokeIds, setActiveNodeStrokeId, setIsConvertingHandwriting, setSelectedStrokeIds, showToast, updateActivePage })(...args));
    },
    [
    isConvertingHandwriting,
    selectedStrokeIds,
    activeNodeStrokeId,
    activePage,
    activeNotebook?.title,
    getNextDefaultAtomSimName,
    getValidAtomSims,
    updateActivePage,
    showToast,
  ]
  );

  // 🧊 3D.OCR από πλαίσιο κειμένου (Text Box):
  const handleCreate3DMoleculeFromTextBox = useCallback(
    (...args: Parameters<ReturnType<typeof createHandleCreate3DMoleculeFromTextBox>>) =>
      createHandleCreate3DMoleculeFromTextBox({ activePage, editingTextId, getNextDefaultAtomSimName, getValidAtomSims, selectedTextId, setEditingTextId, setSelectedTextId, showToast, updateActivePage })(...args),
    [
      selectedTextId,
      editingTextId,
      activePage,
      getNextDefaultAtomSimName,
      getValidAtomSims,
      updateActivePage,
      showToast,
    ]
  );

  // Progressive 1.75s Diagram Animation helper:
  // 1) Fast fade-in of coordinate axes (0..260ms)
  // 2) Progressive drawing of the plotted curve from left-to-right or from the top peak around the circumference (200..1620ms)
  // 3) Smooth fade-in of projection guides & quantitative ticks (1180..1750ms), then final editable selection
  const mathGraphAnimRafRef = useRef<number | null>(null);
  const mathGraphAnimCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isMathGraphAnimating, setIsMathGraphAnimating] = useState<boolean>(false);
  const animateAndCommitMathGraph = useCallback(
    (...args: Parameters<ReturnType<LassoOcrHandlersMod['createAnimateAndCommitMathGraph']>>) => {
      void loadLassoOcrHandlers().then((m) => m.createAnimateAndCommitMathGraph({ drawStrokeOnContext, mathGraphAnimCanvasRef, mathGraphAnimRafRef, mathGraphHandImgObjRef, setActiveNodeStrokeId, setActiveTool, setEditingTextId, setIsMathGraphAnimating, setSelectedStrokeIds, setSelectedTextId, setShowToolSubBar, updateActivePage, CANVAS_DPR })(...args));
    },
    [updateActivePage]
  );

  // Ερώτηση επιλογής διαγράμματος όταν η εξίσωση κύματος εξαρτάται από δύο μεταβλητές (x, t):
  // - Στιγμιότυπο Κύματος f(x) με t = σταθ.
  // - Διάγραμμα Ταλάντωσης Σημείου f(t) με x = σταθ. (από t = t_αφ = x/u και μετά)
  const [waveDiagramPrompt, setWaveDiagramPrompt] = useState<{
    candEq: string;
    displayEq: string;
    info: WaveTwoVarDetection;
    centerX: number;
    centerY: number;
    diagW: number;
    diagH: number;
    axisInk: string;
    targetLayerId: string;
    sourceStrokeIds?: string[];
    sourceTextId?: string;
  } | null>(null);

  const handleConfirmWaveDiagramMode = useCallback(
    (...args: Parameters<ReturnType<LassoOcrHandlersMod['createHandleConfirmWaveDiagramMode']>>) => {
      void loadLassoOcrHandlers().then((m) => m.createHandleConfirmWaveDiagramMode({ activePage, animateAndCommitMathGraph, getStrokeBounds, setWaveDiagramPrompt, showToast, waveDiagramPrompt })(...args));
    },
    [waveDiagramPrompt, activePage, animateAndCommitMathGraph, showToast]
  );

  // 3. Manual (on-demand) Lasso Handwriting -> 2D Mathematical Coordinate Diagram (`📈 Διάγραμμα`) right next to the equation!
  const handleConvertLassoToMathGraph = useCallback(
    (...args: Parameters<ReturnType<LassoOcrHandlersMod['createHandleConvertLassoToMathGraph']>>) => {
      void loadLassoOcrHandlers().then((m) => m.createHandleConvertLassoToMathGraph({ activeLayerId, activeNodeStrokeId, activeNotebook, activePage, animateAndCommitMathGraph, consumeAiQuotaOrOpenModal, currentUser, drawStrokeOnContext, getStrokeBounds, isAiUnavailable, isConvertingHandwriting, selectedStrokeIds, setIsConvertingHandwriting, setWaveDiagramPrompt, showToast })(...args));
    },
    [
    isConvertingHandwriting,
    selectedStrokeIds,
    activeNodeStrokeId,
    activePage,
    activeNotebook?.title,
    activeLayerId,
    animateAndCommitMathGraph,
    showToast,
  ]
  );

  // 4. Create 2D Mathematical Coordinate Diagram (`📈 Διάγραμμα`) directly from a typed Text Box or MathOCR Equation Box!
  const handleCreateMathGraphFromTextBox = useCallback(
    (...args: Parameters<ReturnType<LassoOcrHandlersMod['createHandleCreateMathGraphFromTextBox']>>) => {
      void loadLassoOcrHandlers().then((m) => m.createHandleCreateMathGraphFromTextBox({ activeLayerId, activePage, animateAndCommitMathGraph, editingTextId, getStrokeBounds, selectedTextId, setWaveDiagramPrompt, showToast })(...args));
    },
    [selectedTextId, editingTextId, activePage, activeLayerId, animateAndCommitMathGraph, showToast]
  );

  // 5. Insert `^` (Power / Δύναμη) into the currently active or selected Text Box so the user can easily type exponents like (x^2)/9 + (y^2)/16 = 25!
  const handleInsertPowerCaretInText = useCallback(
    (...args: Parameters<ReturnType<typeof createHandleInsertPowerCaretInText>>) =>
      createHandleInsertPowerCaretInText({ activeLayerId, activePage, editingTextId, selectedTextId, setEditingTextId, setSelectedTextId, strokeColor, textBold, textFontFamily, textFontSize, textShadow, updateActivePage })(...args),
    [
      editingTextId,
      selectedTextId,
      activePage,
      strokeColor,
      textFontSize,
      textBold,
      textShadow,
      textFontFamily,
      textAlign,
      activeLayerId,
      updateActivePage,
    ]
  );

  // 5b. Insert `_` (Subscript / Δείκτης κάτω χαμηλά) into the currently active or selected Text Box (e.g. y_1, y_2, x_0, u_max)!
  const handleInsertSubscriptInText = useCallback(
    (...args: Parameters<ReturnType<typeof createHandleInsertSubscriptInText>>) =>
      createHandleInsertSubscriptInText({ activeLayerId, activePage, editingTextId, selectedTextId, setEditingTextId, setSelectedTextId, strokeColor, textBold, textFontFamily, textFontSize, textShadow, updateActivePage })(...args),
    [
      editingTextId,
      selectedTextId,
      activePage,
      strokeColor,
      textFontSize,
      textBold,
      textShadow,
      textFontFamily,
      textAlign,
      activeLayerId,
      updateActivePage,
    ]
  );

  // 6. Convert Plain Text equation (e.g. `(x^2)/9 + y^3 = 1/8`) into rendered 2D Math (`\frac{x^2}{9} + y^3 = \frac{1}{8}`)
  //    without writing LaTeX, while keeping `text` in its original plain-text form for inline editing!
  const handleConvertTextToMath = useCallback(
    (...args: Parameters<ReturnType<typeof createHandleConvertTextToMath>>) =>
      createHandleConvertTextToMath({ activePage, editingTextId, selectedTextId, setEditingTextId, setSelectedTextId, showToast, updateActivePage })(...args),
    [editingTextId, selectedTextId, activePage.texts, updateActivePage, showToast]
  );

  // Convert Lasso-selected discrete straight lines / open polylines into the closest closed geometric Polygon!
  // Handles corner gaps, T-overshoots (by intersecting consecutive infinite edge lines), and snaps nearly horizontal/vertical edges to 0°/90°.
  const handleConvertSelectedStrokesToPolygon = useCallback(
    (...args: Parameters<ReturnType<typeof createConvertSelectedStrokesToPolygon>>) =>
      createConvertSelectedStrokesToPolygon({ activeLayerId, activeNodeStrokeId, activePage, fillStyle, fillTransparency, selectedStrokeIds, setActiveNodeStrokeId, setSelectedStrokeIds, showToast, strokeColor, strokeWidth, updateActivePage })(...args),
    [
    selectedStrokeIds,
    activeNodeStrokeId,
    activePage,
    strokeColor,
    strokeWidth,
    fillStyle,
    fillTransparency,
    activeLayerId,
    updateActivePage,
    showToast,
  ]
  );

  // NOTE: Temporarily disabled from toolbar until final phase ("Στρώσιμο" handwriting beautifier)
  const _handleBeautifySelected = () => {
    void Sparkles;
    const targets =
      selectedStrokeIds.length > 0
        ? activePage.strokes.filter((s) => selectedStrokeIds.includes(s.id))
        : activePage.strokes;
    const beautified = beautifyHandwritingStrokes(targets);
    const mapById = new Map(beautified.map((s) => [s.id, s]));
    updateActivePage((page) => ({
      ...page,
      strokes: page.strokes.map((s) => mapById.get(s.id) || s),
    }));
    showToast('✨ Τα ελληνικά χειρόγραφα & σύμβολα (=, κλάσματα) στρώθηκαν!');
  };
  void _handleBeautifySelected;

  // Persist custom Shape Library to localStorage (ONLY for logged-in users — Guests are strictly temporary!)
  useEffect(() => {
    if (!currentUser) return;
    try {
      localStorage.setItem(`${SHAPE_LIBRARY_STORAGE_KEY}_${currentUser.uid}`, JSON.stringify(shapeLibrary));
    } catch {
      // ignore quota errors
    }
  }, [currentUser, shapeLibrary]);

  // Add currently selected Shape / Group of Strokes / Image / Text to the Custom Shape Library ("+Βιβλιοθήκη")
  const handleAddSelectedToShapeLibrary = (...args: Parameters<ReturnType<LassoOcrHandlersMod['createHandleAddSelectedToShapeLibrary']>>) => {
    void loadLassoOcrHandlers().then((m) => m.createHandleAddSelectedToShapeLibrary({ activeNodeStrokeId, activePage, drawStrokeOnContext, editingTextId, getStrokeSamplePoints, selectedImageId, selectedImageIds, selectedLassoTextIds, selectedStrokeIds, selectedTextId, setEditingLibItemId, setEditingLibTagsInput, setEditingLibTitle, setLibraryTab, setShapeLibrary, setShowShapeLibraryPanel, shapeLibrary, showToast })(...args));
  };

  // Open AI Animate Studio (Smart Sketch Animator + Gemini Omni 1.1 Flash Video) for selected Image or Lasso composite
  const handleOpenAiAnimateForSelection = (...args: Parameters<ReturnType<LassoOcrHandlersMod['createHandleOpenAiAnimateForSelection']>>) => {
    void loadLassoOcrHandlers().then((m) => m.createHandleOpenAiAnimateForSelection({ activePage, consumeAiQuotaOrOpenModal, currentUser, customGeminiKey, drawStrokeOnContext, getStrokeBounds, imageElementsCacheRef, isAiUnavailable, selectedImageId, selectedImageIds, selectedStrokeIds, setAiAnimateModal, showToast, updateActivePage })(...args));
  };

  // Insert a saved Shape / Group / Image from the Library onto the current active page
  const handleInsertFromShapeLibrary = (...args: Parameters<ReturnType<typeof createHandleInsertFromShapeLibrary>>) =>
    createHandleInsertFromShapeLibrary({ activeLayerId, activePage, getNextPageZOrder, setActiveNodeStrokeId, setActiveTool, setSelectedImageId, setSelectedLassoTextIds, setSelectedStrokeIds, setShowShapeLibraryPanel, showToast, updateActivePage })(...args);

  const handleGoodnotesFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const lowerName = file.name.toLowerCase();
    if (
      file.type === 'application/pdf' ||
      lowerName.endsWith('.pdf') ||
      lowerName.endsWith('.jpg') ||
      lowerName.endsWith('.jpeg') ||
      lowerName.endsWith('.png') ||
      lowerName.endsWith('.webp')
    ) {
      pdfImportModeRef.current = 'new-notebook';
      await handlePdfOrDocFileChange(e);
      return;
    }
    if (!checkFileAndStorageOrOpenModal(1, file.size || 0)) {
      e.target.value = '';
      return;
    }
    try {
      const importedNb = await importGoodnotesFile(file);
      userEditedInSessionRef.current.add(importedNb.id);
      trackFileCreation(currentUser);
      setNotebooks((prev) => [importedNb, ...prev]);
      setOpenNotebookIds((prev) => (prev.includes(importedNb.id) ? prev : [...prev, importedNb.id]));
      setActiveNotebookId(importedNb.id);
      setActivePageIndex(0);
      setViewMode('editor');
      showToast(`📂 Φορτώθηκε το "${file.name}" (${importedNb.pages.length} σελ.)!`);
    } catch {
      showToast('⚠️ Σφάλμα ανάγνωσης αρχείου .bestNotes');
    }
    e.target.value = '';
  };

  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const lowerName = file.name.toLowerCase();
    if (lowerName.endsWith('.bestnotes') || lowerName.endsWith('.goodnotes') || lowerName.endsWith('.zip')) {
      void handleGoodnotesFileChange(e);
      return;
    }
    if (file.type === 'application/pdf' || lowerName.endsWith('.pdf')) {
      pdfImportModeRef.current = 'insert-pages';
      void handlePdfOrDocFileChange(e);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        insertImageDataUrlOnPage(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Open / Import PDF (multi-page up to 30+ pages!) or JPG/PNG/WebP or .bestNotes via File Picker or Drag & Drop!
  const importFilesAsDocument = (...args: Parameters<ReturnType<typeof createImportFilesAsDocument>>) =>
    createImportFilesAsDocument({ activeDrawingPageIndexRef, activeLibraryFolder, activeNotebook, activePage, activePageIndex, activePlan, applyPaperTransformDirect, checkFileAndStorageOrOpenModal, checkPageLimitOrOpenModal, currentUser, isAdminUserRef, notebooks, pdfImportModeRef, pushNotebookToCloudTracked, setActiveNotebookId, setActivePageIndex, setNotebooks, setOpenNotebookIds, setShowThumbnailsModal, setStatusBanner, setUpgradeModalContext, setViewMode, showToast, showcaseFolderNameRef, showcaseMasterNotebooksRef, triggerSmartAutoTagsForNotebook, userEditedInSessionRef, viewMode, zoomRef, PAGE_GAP })(...args);

  const handlePdfOrDocFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    e.target.value = '';
    await importFilesAsDocument(files, false);
  };

  const selectedImgObj = activePage.images?.find((im) => im.id === selectedImageId);

  // Dedicated Admin Portal View (ExplainBoards Admin Dashboard — Lazy-loaded chunk)
  if (isAdminOpen) {
    return (
      <React.Suspense
        fallback={
          <div className="w-screen h-[100dvh] flex items-center justify-center bg-[#f4f1ea] text-[#234978] text-sm font-semibold">
            Φόρτωση Admin Dashboard...
          </div>
        }
      >
        <LazyAdminPortal
          currentUser={currentUser}
          notebooks={notebooks}
          initialTab={adminInitialTab}
          onClose={() => {
            setAdminInitialTab(undefined);
            setShowLibraryTreeSidebar(false);
            setViewMode('library');
            closeAdmin();
          }}
        />
      </React.Suspense>
    );
  }

  if (viewMode === 'landing' && !isCleanProjectorMode && !isTvReceiverMode) {
    return (
      <React.Suspense
        fallback={
          <div className="w-screen h-[100dvh] flex items-center justify-center bg-[#fdfbf7] text-[#234978] text-sm font-semibold">
            Φόρτωση ExplainBoards...
          </div>
        }
      >
        <LazyLandingPage
        currentUser={currentUser}
        onEnterApp={() => {
          explicitLandingNavRef.current = false;
          if (!currentUser) {
            // Guest mode: show clean Library containing only the read-only Public Showcase demo notebooks
            setNotebooks(buildFreshShowcaseClones());
            setOpenNotebookIds([]);
            setActiveNotebookId('');
            setActivePageIndex(0);
            setActiveLibraryFolder(null);
            customFoldersRef.current = [];
            setCustomFolders([]);
            localDeletedNotebooksRef.current = [];
            setDeletedCloudNotebooks([]);
            setViewMode('library');
            return;
          }
          if (notebooks.length > 0 && openNotebookIds.length > 0) {
            setViewMode('editor');
          } else {
            setViewMode('library');
          }
        }}
        onOpenAuthModal={(initialMode) => {
          setAuthMode(initialMode);
          setShowAuthModal(true);
        }}
        showAuthModal={showAuthModal}
        setShowAuthModal={setShowAuthModal}
        authMode={authMode}
        setAuthMode={setAuthMode}
      />
      </React.Suspense>
    );
  }

  return (
    <div className="fixed inset-0 flex flex-col w-full h-[100dvh] max-h-[100dvh] bg-[#f1f3f6] text-slate-800 overflow-clip overscroll-none select-none">
      <input
        ref={fileInputGoodnotesRef}
        type="file"
        accept=".bestNotes,.bestnotes,.goodnotes,.zip"
        className="hidden"
        onChange={handleGoodnotesFileChange}
      />
      <input
        ref={fileInputImageRef}
        type="file"
        accept="image/*,.pdf,application/pdf,.bestNotes,.bestnotes,.goodnotes,.zip"
        className="hidden"
        onChange={handleImageFileChange}
      />
      <input
        ref={fileInputPdfOrDocRef}
        type="file"
        accept=".bestNotes,.bestnotes,.goodnotes,.zip,.pdf,application/pdf,image/*,.jpg,.jpeg,.png,.gif,.webp,.bmp,.svg"
        multiple
        className="hidden"
        onChange={handlePdfOrDocFileChange}
      />

      {/* =========================================================================
          1. AUTHENTIC GOODNOTES 6 TOP NAVY BAR & DOCUMENT TABS (#1B2A4A)
             Always Sticky / Pinned at the very top like a Native iPad App!
         ========================================================================= */}
      <EditorNavHeader ctx={{ activeDrawingPageIndexRef, activeLibraryFolder, activeNotebook, activeNotebookId, activePage, activePageIndex, activePlan, applyPaperTransformDirect, buildCurrentSessionSnapshot, canUseGoogleDriveSync, canUseLiveBroadcast, clearGuestEphemeralWorkspace, commitRenamingNotebook, computeFitWidthZoom, currentUser, currentUserPhotoUrl, customFoldersRef, driveAccessToken, driveBasePath, driveEmail, driveOfflineLinked, driveSyncProgressText, driveSyncingAll, explicitLandingNavRef, getMultiPageSpreadCols, getPageTopOffset, handleCreateNewNoteTab, handleRedo, handleShareNotebookPdf, handleSyncFolderTreeToGoogleDrive, handleUndo, heatSimLiveRef, initialAuthUid, isAdminUser, isAdminUserRef, isAuthResolved, isCleanProjectorMode, isDirty, isFullBleedWidth, isKnownAuthenticated, isLivePdfMode, isLiveTvBroadcasting, isMultiPageSpreadEnabledRef, isTvReceiverMode, isTvReceiverModeRef, lastDrivePdfLink, libraryBgEffect, liveTvJustSynced, liveTvSenderRef, liveTvStatus, localDeletedNotebooksRef, multiPageSpreadCols, notebooks, notebooksRef, openAdmin, openNotebookIds, openNotebookIdsRef, pageHeight, pageWidth, panRef, pauseAndReleaseSimulations, performAllNotebooksDrivePdfSync, performCloudFirestoreSyncNow, performDrivePdfSync, redoStack, renamingNotebookContext, renamingNotebookId, renamingTitleDraft, restoreShowcaseNotebookToMaster, saveDriveBasePath, saveDriveCredentials, scrollToPageIndex, selectLibraryBgEffect, setActiveLibraryFolder, setActiveNodeStrokeId, setActiveNotebookId, setActivePageIndex, setAdminInitialTab, setAuthMode, setCustomFolders, setDeletedCloudNotebooks, setDriveOfflineLinked, setEditingTextId, setIsCleanProjectorMode, setIsClosingDocument, setIsFullBleedWidth, setIsLivePdfMode, setIsLiveTvBroadcasting, setIsMultiPageSpreadEnabled, setIsSimulating, setIsSpringPaused, setIsSpringSimulating, setIsTvReceiverMode, setLiveTvJustSynced, setOpenNotebookIds, setPan, setRenamingNotebookContext, setRenamingNotebookId, setRenamingTitleDraft, setSelectedStrokeIds, setSelectedTextId, setShowAdminPerfPanel, setShowAuthModal, setShowLayersPanel, setShowLibraryFavoritesOnly, setShowLiveTvMenu, setShowSettingsModal, setShowShapeLibraryPanel, setShowSimulationPanel, setShowThumbnailsModal, setShowUserDropdown, setUpgradeModalContext, setUserAvatarFailed, setViewMode, showAdminPerfPanel, showLiveTvMenu, showToast, showUserDropdown, showcaseFolderNameRef, startRenamingNotebook, syncStatus, syncingDriveFolderPath, toggleDownloadMenuForButton, undoStack, updateActivePage, userAvatarFailed, userEditedInSessionRef, viewMode, workspaceRef, zoom, zoomAroundViewportCenter, zoomRef, PAGE_GAP }} />

      {/* IF IN LIBRARY VIEW (OR IF USER HAS 0 NOTEBOOKS YET IN GUEST / NON-EDITOR MODE) */}
      {(viewMode === 'library' || (viewMode !== 'editor' && notebooks.length === 0)) && !isCleanProjectorMode ? (
      <LibraryWorkspaceView ctx={{ activeDrawingPageIndexRef, activeDriveUploadingNbId, activeLibraryFolder, activeLibrarySubjectFilter, activeNotebookId, activePlan, addTagsToNotebook, canUseAutoTags, changeNotebookFolder, checkFileAndStorageOrOpenModal, clearLibraryThumbHoverPreview, commitRenamingNotebook, commitUserFoldersChange, confirmDeleteNotebookInLibraryRef, currentUser, customFolders, deletedCloudNotebooks, deviceIdRef, dragOverFolderName, dragOverFolderNameRef, draggingLibraryNbId, draggingLibraryNbIdRef, driveAccessToken, driveBasePath, driveEmail, driveSyncedFolders, driveSyncedRecords, driveSyncingAll, duplicateNotebookInLibraryRef, editingFolderModal, fileInputPdfOrDocRef, folderPickerNbId, formatNotebookSizeLabel, getNextAvailableNoteTitle, getNotebookSizeBytes, handleDownloadActiveNotebookPdf, handleLibraryThumbPointerEnter, handleSelectLibrarySort, handleShareNotebookPdf, handleSyncFolderTreeToGoogleDrive, importFilesAsDocument, initialAuthUid, isAdminUser, isAuthResolved, isAutoTaggingNbId, isCreatingFolder, isIndexedDbLoaded, isLibraryDropZoneActive, isNotebookDriveSynced, lastLibraryDragEndAtRef, lastSyncedJsonMapRef, libraryBgEffect, libraryLayoutMode, libraryRightPaneRef, librarySearchQuery, librarySortAsc, librarySortBy, libraryTagEditorNbId, libraryTagInputDraft, libraryThumbHoverPreview, libraryTouchDrag, libraryTreeAsideRef, localDeletedNotebooksRef, navigateToLibraryFolder, newFolderNameInput, notebooks, notebooksRef, openNotebookIds, panRef, pauseAndReleaseSimulations, pdfImportModeRef, pendingDeleteNotebook, performDrivePdfSync, publicShowcaseMeta, publicShowcaseMetaRef, pushNotebookToCloudTracked, recentOpenedAtMap, recordNotebookOpened, remoteDeletedIdsRef, remoteUpdatedAtMapRef, removeTagFromNotebook, renamingNotebookContext, renamingNotebookId, renamingTitleDraft, renderSvgPageTextsPreview, resolvePageBackgroundUrl, restoreShowcaseNotebookToMaster, setActiveLibraryFolder, setActiveLibrarySubjectFilter, setActiveNotebookId, setActivePageIndex, setDeletedCloudNotebooks, setDragOverFolderName, setDraggingLibraryNbId, setEditingFolderModal, setFolderPickerNbId, setIsCreatingFolder, setIsDirty, setIsLibraryDropZoneActive, setLibraryLayoutMode, setLibrarySearchQuery, setLibraryTagEditorNbId, setLibraryTagInputDraft, setLibraryTouchDrag, setNewFolderNameInput, setNotebooks, setOpenNotebookIds, setPan, setPendingDeleteNotebook, setPublicShowcaseMeta, setRenamingNotebookContext, setRenamingNotebookId, setRenamingTitleDraft, setShareMenuTarget, setShowLibraryFavoritesOnly, setShowLibraryTreeSidebar, setShowRecycleBinBar, setSyncStatus, setUpgradeModalContext, setViewMode, shareMenuTarget, showLibraryFavoritesOnly, showLibraryTreeSidebar, showRecycleBinBar, showToast, showcaseFolderName, showcaseFolderNameRef, showcaseMasterNotebooksRef, startLibraryNotebookPointerDrag, startRenamingNotebook, syncingDriveFolderPath, toggleLibraryGearMenuForButton, triggerSmartAutoTagsForNotebook, userEditedInSessionRef, mergeSingleFolderEntry, renderFolderCustomIcon }} />
      ) : (
        <>
      <EditorTopToolbar ctx={{ activeLayerId, activeNodeStrokeId, activePage, activeTextRange, activeTextRangeRef, activeTool, activeWidthSlotIdx, applyColorToSelection, applyFillGradientToSelection, applyFillTransparencyToSelection, applyLineStyleToSelection, applyStyleToTextRange, applyWidthToSelection, clearActiveOverlay, colorSlots, colorStripPage, colorStripRef, currentUser, editingTextId, eraserSize, eraserSubType, fileInputImageRef, fillGradient, fillStyle, fillTransPopoverPos, fillTransparency, focusAndPlaceCaretInTextBox, fontStripScrollLeftRef, getActiveForceSim, getActiveRangeForText, getEffectiveTextBold, getEffectiveTextFontFamily, getEffectiveTextShadow, getRangeEffectiveStyle, getSelectionCombinedBox, getTextFontCss, getValidSpringSims, handleAddSelectedToShapeLibrary, handleAlignSelected, handleApplyBooleanShapeOp, handleConvertLassoTo3DMoleculeOCR, handleConvertLassoToCalligraphic, handleConvertLassoToChemOCR, handleConvertLassoToCodeOCR, handleConvertLassoToMathGraph, handleConvertLassoToMathOCR, handleConvertSelectedStrokesToPolygon, handleCopySelected, handleCutSelected, handleDownloadActiveNotebookPdf, handleDownloadLivePdfHtml, handleDuplicateSelected, handleEqualSliceSelected, handleGroupSelected, handleMirrorSelected, handleOpenAiAnimateForSelection, handlePaste, handleUngroupSelected, handleZOrderSelected, heatSim, imageCropMode, imageElementsCacheRef, isAiUnavailable, isCleanProjectorMode, isConvertingHandwriting, isLightweightDocMode, isLivePdfMode, isMoveOnlyLassoSelection, isReadyMadeSimComponent, isShapeWithoutNodes, isSimulating, isSpringPaused, isSpringSimulating, knifeCutPtsRef, knifeCutTargetId, lassoMode, lassoModeRef, lassoPolygonRef, lastCreatedShapeIdsRef, lastPenWidthRef, lastTextBarDirectTapTimeRef, lastTextCreatedTimeRef, lineStyle, openLassoOcrMenu, pencilOnlyMode, pendulumPhysRef, recentColorDebounceTimerRef, recordRecentColor, registerOrActivateAtomSimFromLasso, renderStaticSceneRef, rulerState, selectedImageId, selectedImageIds, selectedImgObj, selectedLassoTextIds, selectedStrokeIds, selectedTextId, setActiveNodeStrokeId, setActiveTextRange, setActiveTool, setActiveWidthSlotIdx, setColorStripPage, setEditingCaretRange, setEditingTextId, setEraserSize, setEraserSubType, setFillStyle, setFillTransPopoverPos, setImageCropMode, setIsLivePdfMode, setIsSimulating, setIsSpringPaused, setIsSpringSimulating, setKnifeCutTargetId, setLassoMode, setMathInput, setOpenLassoOcrMenu, setPencilOnlyMode, setSelectedImageId, setSelectedImageIds, setSelectedLassoTextIds, setSelectedStrokeIds, setSelectedTextId, setShapePreset, setShapeSliceStyle, setShowAlignSubBar, setShowColorPopover, setShowFillTransPopover, setShowLayersPanel, setShowMathModal, setShowPixelSizeDropdown, setShowShapeLibraryPanel, setShowSimulationPanel, setShowToolSubBar, setShowWidthPopover, setSimActiveCategory, setStrokeWidth, setTextBold, setTextFontFamily, setTextFontSize, setTextShadow, setWidthSlots, shapeLibrary, shapePreset, shapeSliceStyle, showAlignSubBar, showColorPopover, showFillTransPopover, showHeatStopwatch, showLayersPanel, showMathModal, showPendulumStopwatch, showPixelSizeDropdown, showShapeLibraryPanel, showSimulationPanel, showToast, showToolSubBar, showWidthPopover, simActiveCategory, snappedCurrentStrokeRef, strokeColor, strokeWidth, suppressTrustedTextBarClickUntilRef, syncSimCategoryToPage, textBarDirectPointerActiveRef, textBold, textFontFamily, textFontSize, textShadow, toggleFillStyleToSelection, toggleImagesLibrary, toggleRuler, updateActivePage, widthSlots, AlignObjectsIcon, BezierNodesIcon, MirrorHorizontalIcon, MirrorVerticalIcon, RectSelectIcon }} />

          {/* =========================================================================
              3. DUAL-CANVAS 120Hz WORKSPACE (Static Scene + 0ms Desynchronized Ink Layer)
             ========================================================================= */}
          <div
            ref={workspaceRef}
            onClick={() => {
              if (isTvReceiverMode && !isBrowserFullscreen) {
                const docEl = document.documentElement as any;
                if (docEl.requestFullscreen) void docEl.requestFullscreen().catch(() => {});
                else if (docEl.webkitRequestFullscreen) docEl.webkitRequestFullscreen();
              }
            }}
            className={`relative flex-1 overflow-hidden bg-[#f1f3f6] flex justify-center items-start ${
              isClosingDocument ? 'bn-fast-fade-out' : 'bn-fast-fade-in'
            } ${
              isCleanProjectorMode ? 'py-0' : 'py-2'
            } px-0 touch-none`}
          >
            {isTvReceiverMode && !isBrowserFullscreen && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const docEl = document.documentElement as any;
                  if (docEl.requestFullscreen) void docEl.requestFullscreen().catch(() => {});
                  else if (docEl.webkitRequestFullscreen) docEl.webkitRequestFullscreen();
                }}
                className="fixed top-3 right-3 z-50 flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-900 text-white text-xs font-bold shadow-lg cursor-pointer"
              >
                <span>⛶ Πλήρης Οθόνη 16:9 (Απόκρυψη μπαρών Chrome)</span>
              </button>
            )}
            {isTvReceiverMode && (
              <div className="fixed bottom-2 left-2 z-50 flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-900/60 text-white text-[10px] font-medium opacity-20 hover:opacity-95 transition">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    liveTvRxMode === 'webrtc'
                      ? 'bg-emerald-400'
                      : liveTvRxMode === 'cloud'
                      ? 'bg-sky-400'
                      : 'bg-amber-400 animate-pulse'
                  }`}
                />
                <span>
                  {liveTvRxMode === 'webrtc'
                    ? '16:9 P2P Live'
                    : liveTvRxMode === 'cloud'
                    ? '16:9 Cloud Live'
                    : 'Σύνδεση...'}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (document.fullscreenElement && document.exitFullscreen) {
                      void document.exitFullscreen().catch(() => {});
                    }
                    isTvReceiverModeRef.current = false;
                    setIsTvReceiverMode(false);
                    setIsCleanProjectorMode(false);
                    setViewMode(currentUser ? 'editor' : 'landing');
                  }}
                  className="ml-1 px-1.5 py-0.5 rounded bg-white/15 hover:bg-white/30 text-[9.5px] cursor-pointer"
                >
                  ✕
                </button>
              </div>
            )}
            <ToastHost />

            {/* Floating Rich Educational & Custom Shapes Library Popover */}
            {showShapeLibraryPanel && (
              <React.Suspense fallback={null}>
                <LazyShapeLibraryPanel
                  onClose={() => setShowShapeLibraryPanel(false)}
                  libraryTab={libraryTab}
                  setLibraryTab={setLibraryTab}
                  librarySubjectFilter={librarySubjectFilter}
                  setLibrarySubjectFilter={setLibrarySubjectFilter}
                  setLibraryGradeFilter={setLibraryGradeFilter}
                  stickerCategoryFilter={stickerCategoryFilter}
                  setStickerCategoryFilter={setStickerCategoryFilter}
                  stickerColorStyleFilter={stickerColorStyleFilter}
                  setStickerColorStyleFilter={setStickerColorStyleFilter}
                  shapeLibrary={shapeLibrary}
                  setShapeLibrary={setShapeLibrary}
                  editingLibItemId={editingLibItemId}
                  setEditingLibItemId={setEditingLibItemId}
                  editingLibTitle={editingLibTitle}
                  setEditingLibTitle={setEditingLibTitle}
                  editingLibTagsInput={editingLibTagsInput}
                  setEditingLibTagsInput={setEditingLibTagsInput}
                  activePage={activePage}
                  activeLayerId={activeLayerId}
                  pan={pan}
                  strokeColor={strokeColor}
                  setStrokeColor={setStrokeColor}
                  strokeWidth={strokeWidth}
                  fillStyle={fillStyle}
                  fillTransparency={fillTransparency}
                  fillGradient={fillGradient}
                  setActiveTool={setActiveTool}
                  setSelectedStrokeIds={setSelectedStrokeIds}
                  setSelectedImageId={setSelectedImageId}
                  setSelectedTextId={setSelectedTextId}
                  lastLassoEmptyTapPtRef={lastLassoEmptyTapPtRef}
                  suppressNextUndoRecordRef={suppressNextUndoRecordRef}
                  getNextPageZOrder={getNextPageZOrder}
                  updateActivePage={updateActivePage}
                  insertImageDataUrlOnPage={insertImageDataUrlOnPage}
                  handleInsertFromShapeLibrary={handleInsertFromShapeLibrary}
                  showToast={showToast}
                />
              </React.Suspense>
            )}

            {/* Draggable Interactive Physics Simulation Floating Window (⚙️▶️) */}
            {showSimulationPanel && (
              <React.Suspense fallback={null}>
                <LazySimulationHostPanel ctx={{ acceptCircuitCompletionProposal, activeCanvasRef, activeNotebook, activeNotebookLiveRef, activePage, assignPeriodicElementToAtomSim, cancelCircuitCompletionProposal, circuitProposal, clearGravityScene, createOrActivateForceSim, editingSimId, editingSimName, editingSpringSimId, editingSpringSimName, forceSimSubTab, getActiveAtomSim, getActiveForceSim, getActiveSpringSim, getAllNotebookSpringSims, getCanvasPointFromNative, getNextDefaultAtomSimName, getNextDefaultForceSimName, getNextDefaultSimName, getNextDefaultSpringSimName, getValidAtomSims, getValidForceSims, getValidSpringSims, gravityBodiesRef, gravityBodiesUi, gravityBoundCount, gravityConfig, gravityEnergyStats, gravityHiddenStrokeIdsRef, gravityOffsetsRef, gravitySegmentCount, handleAtomSimAction, handleConvertActiveCircuitMode, handleForceSimAction, handleStartCircuitCompletion, heatSim, isCircuitSimVisibleInViewport, isForceSimAtIntegerValues, isGravityRunning, isSimulating, isSpringPaused, isSpringSimulating, jumpToExternalSim, lastDetectedSimIdRef, lastSpringRenderedDispRef, loadGravityFromLasso, notebooksRef, otherNotebookSims, pendulumPhysRef, pinSelectedAsGravityFloor, pushUndoSnapshot, registerOrActivateAtomSimFromLasso, registerOrActivateForceSimFromLasso, registerOrActivateSimFromLasso, registerOrActivateSpringSimFromLasso, renderStaticSceneRef, resetGravityScene, scrollToCircuitSim, scrollToSpringSim, selectedStrokeIds, setActiveTool, setCircuitAlignFlashStart, setEditingSimId, setEditingSimName, setEditingSpringSimId, setEditingSpringSimName, setForceSimSubTab, setGravityConfig, setGravityInitialSpeed, setHeatStopwatchElapsedMs, setHeatStopwatchRunning, setIsDirty, setIsGravityRunning, setIsSimulating, setIsSpringPaused, setIsSpringSimulating, setNotebooks, setSelectedStrokeIds, setShapePreset, setShowPeriodicTableModal, setShowSimulationPanel, setSimActiveCategory, setSimCircuitSwitchClosed, setSimFlowDirection, setSimPanelPos, setSimParticleStyle, setSimShowDarkWireTrack, setSimShowElectrons, setSimSpeedMultiplier, setSpringGraphClearTick, setSpringPhaseShiftAnim, setSyncStatus, showHeatStopwatch, showPendulumStopwatch, showPeriodicTableModal, showToast, simActiveCategory, simCircuitSwitchClosed, simFlowDirection, simPanelDragRef, simPanelPos, simShowDarkWireTrack, simShowElectrons, simSpeedMultiplier, springSimElapsedRef, springSimLastFrameTimeRef, staticPageRenderCacheRef, toggleGravityBodyPin, toggleHeatStopwatch, togglePendulumStopwatch, updateActivePage, updateActiveSpringSimConfig, userEditedInSessionRef, LazyCircuitControlPanel, LazyGravityControlPanel, LazyHeatControlPanel }} />
              </React.Suspense>
            )}

            {/* Draggable & Uniformly Resizable Digital Stopwatch Widget for Pendulum (Εκκρεμές) */}
            {showPendulumStopwatch && (
              <StopwatchWidget
                key="stopwatch-pendulum"
                pos={pendulumStopwatchPos}
                width={pendulumStopwatchWidth}
                running={pendulumStopwatchRunning}
                elapsedMs={pendulumStopwatchElapsedMs}
                getLiveElapsedMs={() => pendulumStopwatchAccumMsRef.current}
                onPosChange={setPendulumStopwatchPos}
                onWidthChange={setPendulumStopwatchWidth}
                onClose={() => setShowPendulumStopwatch(false)}
                sourceTitle="Εκκρεμές"
                sourceBadgeColor="blue"
                storagePrefix="pendulum"
                onTogglePlayPause={() => {
                  const nextRunning = !pendulumStopwatchRunning;
                  if (!nextRunning) {
                    setPendulumStopwatchElapsedMs(pendulumStopwatchAccumMsRef.current);
                  }
                  setPendulumStopwatchRunning(nextRunning);
                  const activeSim = getActiveForceSim(activePage);
                  if (activeSim && activeSim.mode === 'pendulum') {
                    handleForceSimAction(activeSim, nextRunning ? 'resume' : 'pause');
                  }
                }}
                onReset={() => {
                  setPendulumStopwatchRunning(false);
                  pendulumStopwatchAccumMsRef.current = 0;
                  setPendulumStopwatchElapsedMs(0);
                  const activeSim = getActiveForceSim(activePage);
                  if (activeSim && activeSim.mode === 'pendulum') {
                    handleForceSimAction(activeSim, 'reset-pendulum-initial');
                  }
                }}
              />
            )}

            {/* Draggable & Uniformly Resizable Digital Stopwatch Widget for Heat & Thermodynamics (Θερμότητα) */}
            {showHeatStopwatch && (
              <StopwatchWidget
                key="stopwatch-heat"
                pos={heatStopwatchPos}
                width={heatStopwatchWidth}
                running={heatStopwatchRunning}
                elapsedMs={heatStopwatchElapsedMs}
                getLiveElapsedMs={() => heatStopwatchLiveMsRef.current}
                onPosChange={setHeatStopwatchPos}
                onWidthChange={setHeatStopwatchWidth}
                onClose={() => {
                  setShowHeatStopwatch(false);
                  setHeatStopwatchRunning(false);
                  setHeatStopwatchElapsedMs(heatStopwatchLiveMsRef.current);
                  heatSim.pauseHeatingAndSim();
                }}
                storagePrefix="heat"
                speedMultiplier={heatSimSpeed}
                onCycleSpeed={() =>
                  setHeatSimSpeed((prev) => (prev === 1 ? 2 : prev === 2 ? 5 : 1))
                }
                onTogglePlayPause={() => {
                  const nextRunning = !heatStopwatchRunning;
                  if (!nextRunning) {
                    setHeatStopwatchElapsedMs(heatStopwatchLiveMsRef.current);
                  }
                  setHeatStopwatchRunning(nextRunning);
                  if (nextRunning) {
                    heatSim.startHeatingAndSim();
                  } else {
                    heatSim.pauseHeatingAndSim();
                  }
                }}
                onReset={() => {
                  setHeatStopwatchRunning(false);
                  heatStopwatchLiveMsRef.current = 0;
                  setHeatStopwatchElapsedMs(0);
                  heatSim.resetSim();
                }}
              />
            )}

            {/* Draggable & Corner-Resizable Periodic Table Floating Window (Lazy-loaded on open) */}
            {showPeriodicTableModal && (
              <React.Suspense fallback={null}>
                <LazyPeriodicTableWindow
                  open={showPeriodicTableModal}
                  onClose={() => setShowPeriodicTableModal(false)}
                  activePage={activePage}
                  getActiveAtomSim={getActiveAtomSim}
                  assignPeriodicElementToAtomSim={assignPeriodicElementToAtomSim}
                  getStickyNavBottom={getStickyNavBottom}
                />
              </React.Suspense>
            )}

            {/* Floating Layers Popover (Lazy-loaded on open) */}
            {showLayersPanel && (
              <React.Suspense fallback={null}>
                <LazyLayersFloatingPanel
                  open={showLayersPanel}
                  onClose={() => setShowLayersPanel(false)}
                  activePage={activePage}
                  activeLayerId={activeLayerId}
                  setActiveLayerId={setActiveLayerId}
                  copiedLayerClip={copiedLayerClip}
                  setCopiedLayerClip={setCopiedLayerClip}
                  internalClipboardRef={internalClipboardRef}
                  lastLassoEmptyTapPtRef={lastLassoEmptyTapPtRef}
                  selectedStrokeIds={selectedStrokeIds}
                  selectedImageId={selectedImageId}
                  selectedImageIds={selectedImageIds}
                  selectedLassoTextIds={selectedLassoTextIds}
                  selectedTextId={selectedTextId}
                  setSelectedStrokeIds={setSelectedStrokeIds}
                  setSelectedImageId={setSelectedImageId}
                  setActiveNodeStrokeId={setActiveNodeStrokeId}
                  getStickyNavBottom={getStickyNavBottom}
                  getNextPageZOrder={getNextPageZOrder}
                  updateActivePage={updateActivePage}
                  pasteFromInternalClipboard={pasteFromInternalClipboard}
                  showToast={showToast}
                />
              </React.Suspense>
            )}

            {/* WORD-STYLE CONTINUOUS MULTI-PAGE VERTICAL OR SIDE-BY-SIDE DOCUMENT STACK (WITH 2x RETINA 120HZ CANVASES) */}
      <EditorPagesWorkspace ctx={{ DEFAULT_PAGE_RULER_STATE, activeBezierNodeRef, activeCanvasMapRef, activeCanvasRef, activeChemCorrection, activeChemCorrectionRef, activeCtxRef, activeDeleteNodeRef, activeDrawingPageIndexRef, activeNodeStrokeId, activeNotebook, activePage, activePageIndex, activeTextFloatingBarRef, activeTextRange, activeTextRangeRef, activeTool, adjustTextSpansOnEdit, applyColorToSelection, applyStyleToTextRange, applyTextDragMove, canDeleteStrokeNode, cancelScrollMomentum, clearActiveOverlay, colorSlots, computeRulerPointerReadout, currentUser, deletePageAtIndex, draggingNodeIdx, draggingTextRef, duplicatePageAtIndex, editingCaretRange, editingTextId, findSelectableObjectAtPagePoint, finishTextDrag, focusAndPlaceCaretInTextBox, focusedNodeUi, getActiveRangeForText, getDefaultTextLineHeight, getEffectiveRulerGeometry, getEffectiveTextBold, getEffectiveTextFontFamily, getEffectiveTextShadow, getRangeEffectiveStyle, getSelectionBounds, getSelectionCombinedBox, getTextCaretAndWordAtPoint, getTextFontCss, getTextShadowCss, handleAlignSelected, handleCheckChemistryInTextBox, handleConvertSelectedStrokesToPolygon, handleConvertTextToMath, handleCreate3DMoleculeFromTextBox, handleCreateMathGraphFromTextBox, handleDeleteSingleNode, handleGroupSelected, handleInsertPowerCaretInText, handleInsertSubscriptInText, handleOpenAiAnimateForSelection, handlePointerDown, handlePointerMove, handlePointerUp, handleRotatePage, handleToggleNodeBezier, handleUndo, handleUngroupSelected, hasAnySimOverlayOnActivePage, heatSim, heatStopwatchRunning, hoverAddNodePreviewRef, insertPageAtIndex, isCleanProjectorMode, isClientPointOnTextElementGlyphs, isDirectNodeTool, isLightweightDocMode, isLivePdfMode, isMathGraphAnimating, isPagePointOnTextGlyphs, isReadyMadeSimComponent, isShapeWithoutNodes, lastChemCorrectionClickTimeRef, lastProgrammaticSelectionTimeRef, lastTextBarDirectTapTimeRef, lastTextCreatedTimeRef, lastTextTapRef, mathGraphAnimCanvasRef, measureWrappedTextLayout, mountedCanvasNodesRef, multiPageSpreadCols, nodeMagnetState, notebooksRef, outsidePanDragRef, overCanvasDirtyMapRef, overTextCanvasMapRef, overTextCanvasRef, pageControlsVisible, pageWidth, pan, paperTransformElRef, pendingCaretSelectionRef, pinchStateRef, pullAddPageState, pushUndoSnapshot, releaseActiveTextBox, renderPopStyledWords, renderStaticSceneRef, renderSvgPageTextsPreview, resolvePageBackgroundUrl, resolveTextResizeHandleFromRect, rulersByPageId, scheduleCoalescedStaticRender, scrollToPageIndex, selectedImageId, selectedImageIds, selectedLassoTextIds, selectedStrokeIds, selectedTextId, setActiveAngleEditor, setActiveChemCorrection, setActiveNodeStrokeId, setActivePageIndex, setActiveTextRange, setActiveTool, setEditingCaretRange, setEditingTextId, setFocusedNodeUiSynced, setRulerState, setSelectedImageId, setSelectedImageIds, setSelectedLassoTextIds, setSelectedStrokeIds, setSelectedTextId, setShowToolSubBar, setSqueezePalettePos, setSymmetricBezierHandles, setTextAlign, setTextBold, setTextFontFamily, setTextFontSize, setTextShadow, showToast, simCanvasRef, squeezePalettePos, staticCanvasMapRef, staticCanvasRef, staticPageRenderCacheRef, strokeColor, suppressNextUndoRecordRef, suppressTrustedTextBarClickUntilRef, symmetricBezierHandles, textBarDirectPointerActiveRef, textEditUndoRecordedForIdRef, textFontSize, totalDocumentHeightRef, triggerPageControlsVisibility, updateActivePage, wakeSimCanvas, workspaceRef, zoom, zoomRef, CANVAS_DPR, LazyAiAnimatedImageOverlay, PAGE_GAP }} />
          </div>
        </>
      )}

      {/* MULTI-PAGE THUMBNAIL GRID VIEW (Lazy-loaded on open) */}
      {showThumbnailsModal && (
        <React.Suspense fallback={null}>
          <LazyPageThumbnailsModal
            open={showThumbnailsModal}
            onClose={() => setShowThumbnailsModal(false)}
            activeNotebook={activeNotebook}
            activePageIndex={activePageIndex}
            thumbnailCols={thumbnailCols}
            isLightweightDocMode={isLightweightDocMode}
            scrollToPageIndex={scrollToPageIndex}
            deletePageAtIndex={deletePageAtIndex}
            resolvePageBackgroundUrl={resolvePageBackgroundUrl}
            renderSvgPageTextsPreview={renderSvgPageTextsPreview}
          />
        </React.Suspense>
      )}

      {/* MATH / LATEX CONVERTER & OFFLINE CAS SOLVER MODAL (Lazy-loaded on open) */}
      {showMathModal && (
        <React.Suspense fallback={null}>
          <LazyMathLatexModal
            open={showMathModal}
            onClose={() => setShowMathModal(false)}
            mathInput={mathInput}
            setMathInput={setMathInput}
            activePage={activePage}
            activeLayerId={activeLayerId}
            selectedTextId={selectedTextId}
            strokeColor={strokeColor}
            updateActivePage={updateActivePage}
            setWaveDiagramPrompt={setWaveDiagramPrompt}
            animateAndCommitMathGraph={animateAndCommitMathGraph}
            showToast={showToast}
          />
        </React.Suspense>
      )}

      {/* SETTINGS MODAL (Lazy-loaded on open) */}
      {showSettingsModal && (
        <React.Suspense fallback={null}>
          <LazyPageSettingsModal
            open={showSettingsModal}
            onClose={() => setShowSettingsModal(false)}
            activePage={activePage}
            updateActivePage={updateActivePage}
            onRotatePage={handleRotatePage}
            holdToSnapEnabled={holdToSnapEnabled}
            onChangeHoldToSnap={setHoldToSnapEnabled}
            scribbleToEraseEnabled={scribbleToEraseEnabled}
            onChangeScribbleToErase={setScribbleToEraseEnabled}
            doubleTapEmptyEraserEnabled={doubleTapEmptyEraserEnabled}
            onChangeDoubleTapEmptyEraser={setDoubleTapEmptyEraserEnabled}
            bezierNodesIcon={<BezierNodesIcon className="w-3.5 h-3.5 text-[#64748b] shrink-0" />}
          />
        </React.Suspense>
      )}

      {/* Liquid Glass Confirmation Modal before deleting/clearing a page */}
      <DeletePageConfirmModal
        pendingDeletePage={pendingDeletePage}
        onCancel={() => setPendingDeletePage(null)}
        onConfirm={confirmDeletePageAtIndex}
      />

      {/* 1-Tap Instant Native Share Sheet Modal (if Safari transient activation expired during multi-page PDF creation) */}
      <NativeShareSheetModal
        pendingShareFile={pendingShareFile}
        onClose={() => setPendingShareFile(null)}
        onToast={showToast}
      />

      {/* Modal επιλογής διαγράμματος για Εξίσωση Κύματος δύο μεταβλητών (x, t): Στιγμιότυπο f(x) ή Ταλάντωση Σημείου f(t) */}
      <WaveDiagramChoiceModal
        waveDiagramPrompt={waveDiagramPrompt}
        onConfirm={handleConfirmWaveDiagramMode}
        onClose={() => setWaveDiagramPrompt(null)}
      />

      {/* AI ANIMATE STUDIO MODAL (Lazy-loaded on open) */}
      {aiAnimateModal && (
        <React.Suspense fallback={null}>
          <LazyAiAnimateStudioModal
            modal={aiAnimateModal}
            setModal={setAiAnimateModal}
            activePage={activePage}
            activeLayerId={activeLayerId}
            customGeminiKey={customGeminiKey}
            currentUser={currentUser}
            isAiUnavailable={isAiUnavailable}
            consumeAiQuotaOrOpenModal={consumeAiQuotaOrOpenModal}
            getNextPageZOrder={getNextPageZOrder}
            updateActivePage={updateActivePage}
            showToast={showToast}
          />
        </React.Suspense>
      )}

      {/* Global Fixed Download Menu (PDF & .bestnotes) for Editor Toolbar */}
      {shareMenuTarget &&
        shareMenuTarget.mode !== 'library-gear' &&
        (() => {
          const targetNb =
            notebooks.find((n) => n.id === shareMenuTarget.notebookId) || activeNotebook;
          return (
            <div
              data-popover-panel="share-menu"
              onClick={(e) => e.stopPropagation()}
              style={{
                position: 'fixed',
                left: shareMenuTarget.x,
                top: shareMenuTarget.openUpward ? undefined : shareMenuTarget.y,
                bottom: shareMenuTarget.openUpward
                  ? window.innerHeight - shareMenuTarget.y
                  : undefined,
                width: 224,
              }}
              className="ipados-liquid-glass bg-[#fdfbf7]/95 backdrop-blur-2xl backdrop-saturate-200 border border-white/85 rounded-2xl shadow-[0_16px_40px_-8px_rgba(0,0,0,0.18),0_4px_16px_-2px_rgba(0,0,0,0.06),inset_0_1px_1px_rgba(255,255,255,0.95)] ring-1 ring-black/5 p-2 z-[100010] space-y-1 text-left"
            >
              <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#64748b] truncate">
                Λήψη «{targetNb.title}»
              </div>
              <button
                type="button"
                onClick={() => {
                  setShareMenuTarget(null);
                  void handleDownloadActiveNotebookPdf(targetNb);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-[#efebe3] text-[#2c3e50] hover:text-[#234978] text-xs font-semibold transition cursor-pointer text-left"
              >
                <FileText className="w-4 h-4 text-[#234978] shrink-0" />
                <span>Λήψη PDF (.pdf)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShareMenuTarget(null);
                  handleExportBestnotesFile(targetNb);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-[#efebe3] text-[#2c3e50] hover:text-[#234978] text-xs font-semibold transition cursor-pointer text-left"
              >
                <Download className="w-4 h-4 text-[#234978] shrink-0" />
                <span>Λήψη .bestnotes</span>
              </button>
            </div>
          );
        })()}

      {/* Global Firebase Auth Modal (Lazy-loaded only when opened) */}
      {showAuthModal && (
        <React.Suspense fallback={null}>
          <LazyAuthModal
            isOpen={showAuthModal}
            onClose={() => setShowAuthModal(false)}
            mode={authMode}
            setMode={setAuthMode}
            onSuccess={() => {
              setShowAuthModal(false);
              showToast('🎉 Συνδέθηκες επιτυχώς στο BestNotes Cloud!');
            }}
          />
        </React.Suspense>
      )}

      {/* Heat Simulation Liquid Configuration Glass Modal (Lazy-loaded on open) */}
      {Boolean(heatSim.editingContainer) && (
        <React.Suspense fallback={null}>
          <LazyHeatLiquidConfigModal
            isOpen={Boolean(heatSim.editingContainer)}
            container={heatSim.editingContainer}
            onClose={() => heatSim.setEditingContainer(null)}
            onSave={(updated) => {
              heatSim.setEditingContainer(updated);
              heatSim.updateActiveHeatSim((prev) => ({
                ...prev,
                objects: prev.objects.map((o) => (o.id === updated.id ? updated : o)),
              }));
              renderStaticSceneRef.current?.();
            }}
          />
        </React.Suspense>
      )}

      {/* Heat Simulation Multi-Curve / New Graph Choice Glass Modal (Lazy-loaded on open) */}
      {Boolean(heatSim.graphChoicePrompt?.isOpen) && (
        <React.Suspense fallback={null}>
          <LazyHeatGraphChoiceModal
            isOpen={Boolean(heatSim.graphChoicePrompt?.isOpen)}
            targetContainer={heatSim.graphChoicePrompt?.targetContainer || null}
            onChoose={heatSim.handleGraphChoice}
            onClose={heatSim.cancelGraphChoice}
          />
        </React.Suspense>
      )}

      {/* Viewport-Level Global Red Laser Pointer Canvas (Active everywhere across entire browser, over all dashboards & modals) */}
      <FullscreenLaserCanvas
        canvasRef={(el) => {
          globalLaserCanvasRef.current = el;
          if (el) {
            const ctx =
              (el.getContext('2d', { desynchronized: true }) as CanvasRenderingContext2D) ||
              el.getContext('2d');
            if (ctx) {
              ctx.imageSmoothingEnabled = true;
              ctx.imageSmoothingQuality = 'high';
              globalLaserCtxRef.current = ctx;
            }
          } else {
            globalLaserCtxRef.current = null;
          }
        }}
        activeTool={activeTool}
        onPointerDown={handleGlobalLaserPointerDown}
        onPointerMove={handleGlobalLaserPointerMove}
        onPointerUp={handleGlobalLaserPointerUp}
        dpr={CANVAS_DPR}
      />
      <RichHoverTooltipHost />
      <LiquidUpgradeModal
        isOpen={Boolean(upgradeModalContext)}
        onClose={() => setUpgradeModalContext(null)}
        context={upgradeModalContext}
        plans={subscriptionPlans}
        currentPlan={activePlan}
        isAuthenticated={Boolean(currentUser)}
        aiUsage={userAiUsage}
        onSignInGoogle={() => {
          setAuthMode('signin');
          setShowAuthModal(true);
        }}
      />
    </div>
  );
}
