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
import { renderSpringSimOverlay } from './simulations/modules/springs/renderSpringOverlay';
import { renderForceSimOverlay } from './simulations/modules/forces/renderForceOverlay';
import { renderAtomSimOverlay } from './simulations/modules/atoms/renderAtomOverlay';
import { renderStaticSceneImpl } from './canvas-tools/renderer/renderStaticScene';
import { executeForceSimAction } from './simulations/modules/forces/forceSimActions';
import { executeAtomSimAction } from './simulations/modules/atoms/atomSimActions';
import { createCircuitCompletionController } from './simulations/modules/circuits/circuitCompletionController';
import { handleEditorKeyboardShortcuts } from './hooks/handleEditorKeyboardShortcuts';
import { EditorNavHeader } from './components/header/EditorNavHeader';
import { LibraryWorkspaceView } from './features/library/LibraryWorkspaceView';
import { EditorTopToolbar } from './components/toolbar/EditorTopToolbar';
import { EditorPagesWorkspace } from './components/workspace/EditorPagesWorkspace';
const LazySimulationHostPanel = React.lazy(() => import('./components/panels/SimulationHostPanel'));
import { createForceSimActivator } from './simulations/modules/forces/createOrActivateForceSim';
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
import { runSimCanvasLoopEffect } from './simulations/engine/simCanvasLoopEffect';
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
import {
  createHandleConvertLassoToCalligraphic,
  createHandleConvertLassoToCodeOCR,
  createHandleConvertLassoToMathOCR,
  createHandleConvertLassoToChemOCR,
  createHandleCheckChemistryInTextBox,
  createHandleConvertLassoTo3DMoleculeOCR,
  createAnimateAndCommitMathGraph,
  createHandleConfirmWaveDiagramMode,
  createHandleConvertLassoToMathGraph,
  createHandleCreateMathGraphFromTextBox,
  createHandleAddSelectedToShapeLibrary,
  createHandleOpenAiAnimateForSelection,
} from './stem-engines/ocr/lassoOcrAndMathHandlers';
import { normalizeGreekText } from './utils/greekSearchHelpers';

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
    (additionalFiles = 1, additionalBytes = 0): boolean => {
      const personalNotebooks = notebooks.filter((n) => !isShowcaseNotebook(n));
      const nonEmptyNotebooksCount = personalNotebooks.filter(
        (n) => !(n.id === 'nb-blank-1' && getNotebookContentScore(n) === 0)
      ).length;
      const personalOpenCount = openNotebookIds.filter(
        (id) => !id.startsWith(SHOWCASE_ID_PREFIX)
      ).length;
      const effectiveFilesCount = currentUser
        ? nonEmptyNotebooksCount
        : Math.max(personalOpenCount, nonEmptyNotebooksCount);
      const fileCheck = checkFileCreationAllowed({
        isAuthenticated: Boolean(currentUser),
        plan: activePlan,
        currentFilesCount: effectiveFilesCount,
        additionalFiles,
      });
      if (!fileCheck.allowed) {
        setUpgradeModalContext({
          reason: fileCheck.reason || 'files',
          currentValue: fileCheck.currentValue,
          limitValue: fileCheck.limitValue,
        });
        return false;
      }
      const totalBytes = computeTotalNotebooksSizeBytes(personalNotebooks);
      const storageCheck = checkStorageAllowed({
        isAuthenticated: Boolean(currentUser),
        plan: activePlan,
        currentTotalBytes: totalBytes,
        additionalBytes,
      });
      if (!storageCheck.allowed) {
        setUpgradeModalContext({
          reason: storageCheck.reason || 'storage',
          currentValue: storageCheck.currentValue,
          limitValue: storageCheck.limitValue,
        });
        return false;
      }
      return true;
    },
    [currentUser, activePlan, notebooks, openNotebookIds]
  );

  const checkPageLimitOrOpenModal = useCallback(
    (targetNb: Notebook, additionalPages = 1, additionalBytes = 0): boolean => {
      // Public showcase demo notebooks are never blocked by Guest / FREE / PLUS page or storage limits
      if (isShowcaseNotebook(targetNb)) {
        return true;
      }
      const isNativeNotebook = targetNb.sourceFormat !== '.pdf';
      const pageCheck = checkPageAdditionAllowed({
        isAuthenticated: Boolean(currentUser),
        plan: activePlan,
        currentPagesCount: targetNb.pages.length,
        isNativeNotebook,
        additionalPages,
      });
      if (!pageCheck.allowed) {
        setUpgradeModalContext({
          reason: pageCheck.reason || 'pages',
          currentValue: pageCheck.currentValue,
          limitValue: pageCheck.limitValue,
        });
        return false;
      }
      if (additionalBytes > 0) {
        const totalBytes = computeTotalNotebooksSizeBytes(
          notebooks.filter((n) => !isShowcaseNotebook(n))
        );
        const storageCheck = checkStorageAllowed({
          isAuthenticated: Boolean(currentUser),
          plan: activePlan,
          currentTotalBytes: totalBytes,
          additionalBytes,
        });
        if (!storageCheck.allowed) {
          setUpgradeModalContext({
            reason: storageCheck.reason || 'storage',
            currentValue: storageCheck.currentValue,
            limitValue: storageCheck.limitValue,
          });
          return false;
        }
      }
      return true;
    },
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
  const syncSimCategoryToPage = useCallback((page: NotePage) => {
    const hasHeat = Boolean(page.heatSims && page.heatSims.length > 0);
    const activeF = getActiveForceSim(page);
    const hasForces = Boolean(activeF || (page.forceSims && page.forceSims.length > 0));
    const hasCircuits = getValidCircuitSims(page).length > 0;
    const hasSprings = getValidSpringSims(page).length > 0;
    const hasAtoms = getValidAtomSims(page).length > 0;

    if (activeF) {
      setForceSimSubTab(activeF.mode);
    } else if (page.forceSims && page.forceSims.length > 0) {
      setForceSimSubTab(page.forceSims[0].mode);
    }

    setSimActiveCategory((cur) => {
      // If current tab already matches a simulation on this page, keep it
      if (
        (cur === 'heat' && hasHeat) ||
        (cur === 'forces' && hasForces) ||
        (cur === 'circuits' && hasCircuits) ||
        (cur === 'springs' && hasSprings) ||
        (cur === 'atoms' && hasAtoms)
      ) {
        return cur;
      }
      // Otherwise automatically switch to the simulation present on this page!
      if (hasHeat) return 'heat';
      if (hasForces) return 'forces';
      if (hasCircuits) return 'circuits';
      if (hasSprings) return 'springs';
      if (hasAtoms) return 'atoms';
      // Plain page with no simulations yet -> preserve last selected category
      if (cur) return cur;
      try {
        const saved = localStorage.getItem('bestnotes_last_sim_category') as any;
        if (saved && ['circuits', 'springs', 'forces', 'atoms', 'heat'].includes(saved)) {
          return saved;
        }
      } catch {
        // ignore
      }
      return 'circuits';
    });
  }, []);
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
    (
      pt: { x: number; y: number },
      strokes: StrokeObject[],
      maxDist = 8,
      onlyJoinableLines = false
    ) => {
      const CLOSED_SHAPES = new Set([
        'ellipse',
        'circle',
        'rectangle',
        'square',
        'parallelogram',
        'trapezoid',
        'triangle',
        'rhombus',
        'pentagon',
        'hexagon',
        'star',
        'diamond',
        'cube-3d',
        'cylinder-3d',
        'cone-3d',
        'sphere-3d',
        'prism-3d',
        'pyramid-3d',
        'stickman',
        'stickman-3d',
      ]);
      let best: { x: number; y: number; strokeId: string; endIdx: 0 | 1; dist: number } | null = null;
      for (let i = strokes.length - 1; i >= 0; i--) {
        const s = strokes[i];
        if (
          !s ||
          !s.points ||
          s.points.length < 2 ||
          s.tool === 'highlighter'
        ) {
          continue;
        }
        if (s.isShape && s.shapeType && CLOSED_SHAPES.has(s.shapeType)) continue;
        const p0 = s.points[0];
        const p1 = s.points[s.points.length - 1];
        const chord = Math.hypot(p1.x - p0.x, p1.y - p0.y);
        // Skip closed loops
        if (chord <= 6) continue;
        // When checking for magnetic line-joining hover/snap, ignore short handwriting strokes (e.g. "p =", digits, letters)!
        // Match snapped geometric lines/curves/arrows/polylines (chord >= 18px) OR long freehand curves (chord >= 85px).
        if (onlyJoinableLines) {
          if (s.isShape) {
            if (chord < 18) continue;
          } else {
            if (chord < 85) continue;
          }
        }
        const d0 = Math.hypot(pt.x - p0.x, pt.y - p0.y);
        if (d0 <= maxDist && (!best || d0 < best.dist)) {
          best = { x: p0.x, y: p0.y, strokeId: s.id, endIdx: 0, dist: d0 };
        }
        const d1 = Math.hypot(pt.x - p1.x, pt.y - p1.y);
        if (d1 <= maxDist && (!best || d1 < best.dist)) {
          best = { x: p1.x, y: p1.y, strokeId: s.id, endIdx: 1, dist: d1 };
        }
      }
      return best;
    },
    []
  );
  const triggerEndpointSnapPulse = useCallback(
    (x: number, y: number, key: string, ringColor: string) => {
      const prev = endpointSnapHoverRef.current;
      if (prev && prev.rafId !== null) {
        window.cancelAnimationFrame(prev.rafId);
      }
      const startTime = performance.now();
      const DURATION_MS = 300;
      const state = { key, x, y, rafId: null as number | null };
      endpointSnapHoverRef.current = state;

      const drawFrame = (now: number) => {
        if (isDrawingRef.current || endpointSnapHoverRef.current !== state) {
          state.rafId = null;
          return;
        }
        const c = activeCanvasRef.current;
        const ctx = activeCtxRef.current;
        if (!c || !ctx) {
          state.rafId = null;
          return;
        }
        const t = Math.min(1, (now - startTime) / DURATION_MS);
        ctx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);
        ctx.clearRect(0, 0, c.width / CANVAS_DPR, c.height / CANVAS_DPR);

        if (t >= 1) {
          state.rafId = null;
          return;
        }

        const ease = 1 - Math.pow(1 - t, 3); // fast smooth convergence right into the exact join point
        const ringR = 11.5 * (1 - ease) + 1.8;
        const alpha = (1 - t) * 0.9;
        const dotR = 2.4 * (1 - t * 0.65);

        ctx.save();
        // Subtle white outer contrast halo
        ctx.globalAlpha = alpha * 0.7;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.arc(x, y, ringR, 0, Math.PI * 2);
        ctx.stroke();

        // Crisp converging magnetic snap ring
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.arc(x, y, ringR, 0, Math.PI * 2);
        ctx.stroke();

        // Tiny center anchor dot fading into the exact endpoint
        ctx.fillStyle = ringColor;
        ctx.beginPath();
        ctx.arc(x, y, dotR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        state.rafId = window.requestAnimationFrame(drawFrame);
      };

      state.rafId = window.requestAnimationFrame(drawFrame);
    },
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
    (
      updater: PageRulerState | ((prev: PageRulerState) => PageRulerState),
      targetPageId?: string
    ) => {
      const pid = targetPageId || currentActivePageIdForRuler;
      if (!pid) return;
      let computedNext: PageRulerState | null = null;
      setRulersByPageId((prevMap) => {
        const pageFallback = activeNotebookForRuler.pages.find((pg) => pg.id === pid)?.ruler;
        const cur = prevMap[pid] || pageFallback || DEFAULT_PAGE_RULER_STATE;
        const next = typeof updater === 'function' ? updater(cur) : updater;
        computedNext = next;
        const nextMap = { ...prevMap, [pid]: next };
        try {
          localStorage.setItem('bestnotes_rulers_by_page_v1', JSON.stringify(nextMap));
        } catch {
          // ignore
        }
        return nextMap;
      });
      setNotebooks((prevNotebooks) =>
        prevNotebooks.map((nb) => {
          if (!nb.pages.some((pg) => pg.id === pid)) return nb;
          return {
            ...nb,
            updatedAt: new Date().toISOString(),
            pages: nb.pages.map((pg) => {
              if (pg.id !== pid) return pg;
              const cur = pg.ruler || DEFAULT_PAGE_RULER_STATE;
              const nextRuler =
                computedNext || (typeof updater === 'function' ? updater(cur) : updater);
              return { ...pg, ruler: { ...nextRuler } };
            }),
          };
        })
      );
      setIsDirty(true);
      setSyncStatus('dirty');
    },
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
    (immediate = false) => {
      const uid = currentUser?.uid;
      if (!uid) return;
      const execPush = () => {
        const recs = driveSyncedRecordsRef.current;
        const folds = driveSyncedFoldersRef.current;
        const fTimes = driveSyncedFolderTimesRef.current;
        let maxSyncMs = 0;
        for (const rec of Object.values(recs)) {
          if (rec && typeof rec.syncedAtMs === 'number' && rec.syncedAtMs > maxSyncMs) {
            maxSyncMs = rec.syncedAtMs;
          }
        }
        const devId = (() => {
          try {
            return localStorage.getItem('bestnotes_device_id_v1') || 'web';
          } catch {
            return 'web';
          }
        })();
        const payloadObj = {
          records: recs,
          folders: folds,
          folderTimes: fTimes,
          lastSyncedAtMs: maxSyncMs,
          updatedByDeviceId: devId,
        };
        const latestJson = JSON.stringify(payloadObj);
        if (latestJson.length >= 900000 || latestJson === lastPushedDriveSyncJsonRef.current) {
          return;
        }
        const prevRemoteMs = Date.parse(
          remoteDriveSyncMetaUpdatedAtRef.current || '1970-01-01T00:00:00.000Z'
        );
        const nextMs = Math.max(Date.now(), (Number.isFinite(prevRemoteMs) ? prevRemoteMs : 0) + 1);
        const nextIso = new Date(nextMs).toISOString();
        remoteDriveSyncMetaUpdatedAtRef.current = nextIso;
        lastPushedDriveSyncJsonRef.current = latestJson;
        void setDoc(
          doc(db, 'users', uid, 'notebooks', 'drive_sync_meta_v1'),
          {
            id: 'drive_sync_meta_v1',
            title: '__DRIVE_SYNC_META__',
            updatedAt: nextIso,
            dataJson: latestJson,
            deleted: false,
            deviceId: devId,
          },
          { merge: true }
        ).catch(() => {});
      };

      if (driveSyncMetaPushTimerRef.current !== null) {
        window.clearTimeout(driveSyncMetaPushTimerRef.current);
        driveSyncMetaPushTimerRef.current = null;
      }
      if (immediate) {
        execPush();
      } else {
        driveSyncMetaPushTimerRef.current = window.setTimeout(() => {
          driveSyncMetaPushTimerRef.current = null;
          execPush();
        }, 400);
      }
    },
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
    (rawFolderPath: string, basePathOverride?: string) => {
      const normF = (rawFolderPath || '')
        .split('/')
        .map((s) => s.trim())
        .filter(Boolean)
        .join('/');
      if (!normF) return;
      const effBase = (basePathOverride ?? driveBasePath).trim();
      const parts = normF.split('/');
      const nextFolders = { ...driveSyncedFoldersRef.current };
      const nextFolderTimes = { ...driveSyncedFolderTimesRef.current };
      const nowMs = Date.now();
      let acc = '';
      let changed = false;
      for (const seg of parts) {
        acc = acc ? `${acc}/${seg}` : seg;
        if (nextFolders[acc] !== effBase) {
          nextFolders[acc] = effBase;
          nextFolderTimes[acc] = nowMs;
          changed = true;
        }
      }
      if (!changed) return;
      driveSyncedFoldersRef.current = nextFolders;
      driveSyncedFolderTimesRef.current = nextFolderTimes;
      setDriveSyncedFolders(nextFolders);
      try {
        localStorage.setItem('bestnotes_drive_synced_folders_v1', JSON.stringify(nextFolders));
        localStorage.setItem(
          'bestnotes_drive_synced_folders_ts_v1',
          JSON.stringify(nextFolderTimes)
        );
      } catch {
        // ignore
      }
      pushDriveSyncMetaToCloud(false);
    },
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
  useEffect(() => {
    if (!currentUser || (!driveEmail && !driveAccessToken)) return;
    let cancelled = false;

    const maybeRefreshDriveSilently = async () => {
      if (cancelled || document.visibilityState === 'hidden') return;
      const nowDate = new Date();
      const nowMins = nowDate.getHours() * 60 + nowDate.getMinutes();
      // During smart schedule, avoid waking Cloud Functions overnight (20:30..07:45) unless user actively triggers sync
      if (driveAutoSyncIntervalMin === -1 && (nowMins < 7 * 60 + 45 || nowMins > 20 * 60 + 30)) {
        return;
      }
      let issuedAtMs = 0;
      try {
        issuedAtMs = Number(localStorage.getItem('bestnotes_drive_token_time_v3') || '0');
      } catch {
        // ignore
      }
      const ageMs = Date.now() - issuedAtMs;
      // Proactively refresh every 30 minutes in background so the 60-min token never expires mid-session!
      const needsRefresh = !driveAccessToken || !issuedAtMs || ageMs >= 30 * 60 * 1000;
      if (!needsRefresh) return;

      const silent = await refreshGoogleDriveTokenSilently(ageMs >= 45 * 60 * 1000);
      if (!cancelled && silent?.accessToken) {
        driveNeedsFullScopeConsentRef.current = false;
        setDriveOfflineLinked(true);
        try {
          localStorage.setItem('bestnotes_drive_offline_linked_v1', '1');
        } catch {
          // ignore
        }
        saveDriveCredentials(silent.accessToken, silent.email || driveEmail || currentUser.email || null);
      }
    };

    void maybeRefreshDriveSilently();
    const intervalId = window.setInterval(() => {
      void maybeRefreshDriveSilently();
    }, 10 * 60 * 1000);
    const onVisWake = () => {
      if (document.visibilityState === 'visible') {
        void maybeRefreshDriveSilently();
      }
    };
    document.addEventListener('visibilitychange', onVisWake);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisWake);
    };
  }, [currentUser, driveEmail, driveAccessToken, saveDriveCredentials]);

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
  useLayoutEffect(() => {
    const asideEl = libraryTreeAsideRef.current;
    const paneEl = libraryRightPaneRef.current;
    if (!asideEl || !paneEl) {
      libraryTreeMountedElRef.current = null;
      return;
    }

    if (libraryTreeAnimTimerRef.current !== null) {
      window.clearTimeout(libraryTreeAnimTimerRef.current);
      libraryTreeAnimTimerRef.current = null;
    }

    const SIDEBAR_W = 288;
    const DURATION_MS = 340;
    const EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';
    const isDesktop = window.innerWidth >= 768;
    const isFirstMount = libraryTreeMountedElRef.current !== asideEl;
    const prevOpen = libraryTreePrevOpenRef.current;

    libraryTreeMountedElRef.current = asideEl;
    libraryTreePrevOpenRef.current = showLibraryTreeSidebar;

    if (isFirstMount || prevOpen === showLibraryTreeSidebar) {
      // Snap immediately without animating on initial mount / re-entering Library
      asideEl.style.transition = 'none';
      asideEl.style.willChange = 'auto';
      paneEl.style.transition = 'none';
      paneEl.style.willChange = 'auto';
      paneEl.style.transform = '';
      if (showLibraryTreeSidebar) {
        asideEl.style.visibility = 'visible';
        asideEl.style.transform = 'translate3d(0px, 0, 0)';
        paneEl.style.marginLeft = isDesktop ? `${SIDEBAR_W}px` : '0px';
      } else {
        asideEl.style.visibility = 'hidden';
        asideEl.style.transform = 'translate3d(-100%, 0, 0)';
        paneEl.style.marginLeft = '0px';
      }
      return;
    }

    if (!isDesktop) {
      // Mobile (< 768px): pure GPU overlay drawer slide
      paneEl.style.transition = 'none';
      paneEl.style.willChange = 'auto';
      paneEl.style.marginLeft = '0px';
      paneEl.style.transform = '';
      if (showLibraryTreeSidebar) {
        asideEl.style.visibility = 'visible';
        asideEl.style.transition = 'none';
        asideEl.style.willChange = 'transform';
        asideEl.style.transform = 'translate3d(-100%, 0, 0)';
        void asideEl.offsetWidth;
        asideEl.style.transition = `transform ${DURATION_MS}ms ${EASING}`;
        asideEl.style.transform = 'translate3d(0px, 0, 0)';
        libraryTreeAnimTimerRef.current = window.setTimeout(() => {
          asideEl.style.willChange = 'auto';
          libraryTreeAnimTimerRef.current = null;
        }, DURATION_MS + 20);
      } else {
        asideEl.style.willChange = 'transform';
        asideEl.style.transition = `transform ${DURATION_MS}ms ${EASING}`;
        asideEl.style.transform = 'translate3d(-100%, 0, 0)';
        libraryTreeAnimTimerRef.current = window.setTimeout(() => {
          asideEl.style.visibility = 'hidden';
          asideEl.style.willChange = 'auto';
          libraryTreeAnimTimerRef.current = null;
        }, DURATION_MS + 20);
      }
      return;
    }

    // Desktop & iPad (>= 768px): Synchronized GPU FLIP scaleX + translate3d push/pull
    // Right edge stays pinned to viewport right (zero clipping, zero end-snap jump, 0 reflows during slide!)
    const containerW = paneEl.parentElement?.clientWidth || window.innerWidth;
    const narrowedW = Math.max(320, containerW - SIDEBAR_W);
    const fullScaleX = containerW / narrowedW;

    if (showLibraryTreeSidebar) {
      // OPENING: settle marginLeft once at frame 0 while GPU scaleX from right-edge keeps visual left at 0px,
      // then smoothly compress scaleX -> 1 in exact 1:1 lockstep with sidebar translate3d(-288px -> 0px).
      asideEl.style.visibility = 'visible';
      asideEl.style.transition = 'none';
      asideEl.style.willChange = 'transform';
      asideEl.style.transform = `translate3d(-${SIDEBAR_W}px, 0, 0)`;

      paneEl.style.transition = 'none';
      paneEl.style.willChange = 'transform';
      paneEl.style.marginLeft = `${SIDEBAR_W}px`;
      paneEl.style.transformOrigin = '100% 0%';
      paneEl.style.transform = `scaleX(${fullScaleX}) translateZ(0)`;

      void asideEl.offsetWidth;

      const gpuTransition = `transform ${DURATION_MS}ms ${EASING}`;
      asideEl.style.transition = gpuTransition;
      paneEl.style.transition = gpuTransition;
      asideEl.style.transform = 'translate3d(0px, 0, 0)';
      paneEl.style.transform = 'scaleX(1) translateZ(0)';

      libraryTreeAnimTimerRef.current = window.setTimeout(() => {
        paneEl.style.transition = 'none';
        paneEl.style.transform = '';
        paneEl.style.transformOrigin = '';
        paneEl.style.willChange = 'auto';
        asideEl.style.transition = 'none';
        asideEl.style.transform = 'translate3d(0px, 0, 0)';
        asideEl.style.willChange = 'auto';
        libraryTreeAnimTimerRef.current = null;
      }, DURATION_MS + 16);
    } else {
      // CLOSING: mirror of opening — settle marginLeft = 0 once at frame 0 while GPU scaleX(narrowedW/containerW)
      // from right edge holds visual left at +288px, then smoothly expand scaleX -> 1 in 1:1 lockstep with sidebar.
      // At 340ms the layout is ALREADY final -> ZERO end-snap jump!
      const invScaleX = narrowedW / containerW;

      paneEl.style.transition = 'none';
      paneEl.style.willChange = 'transform';
      paneEl.style.marginLeft = '0px';
      paneEl.style.transformOrigin = '100% 0%';
      paneEl.style.transform = `scaleX(${invScaleX}) translateZ(0)`;

      asideEl.style.transition = 'none';
      asideEl.style.willChange = 'transform';
      asideEl.style.transform = 'translate3d(0px, 0, 0)';

      void asideEl.offsetWidth;

      const gpuTransition = `transform ${DURATION_MS}ms ${EASING}`;
      asideEl.style.transition = gpuTransition;
      paneEl.style.transition = gpuTransition;
      asideEl.style.transform = `translate3d(-${SIDEBAR_W}px, 0, 0)`;
      paneEl.style.transform = 'scaleX(1) translateZ(0)';

      libraryTreeAnimTimerRef.current = window.setTimeout(() => {
        paneEl.style.transition = 'none';
        paneEl.style.transform = '';
        paneEl.style.transformOrigin = '';
        paneEl.style.willChange = 'auto';
        asideEl.style.transition = 'none';
        asideEl.style.visibility = 'hidden';
        asideEl.style.willChange = 'auto';
        libraryTreeAnimTimerRef.current = null;
      }, DURATION_MS + 16);
    }

    return () => {
      if (libraryTreeAnimTimerRef.current !== null) {
        window.clearTimeout(libraryTreeAnimTimerRef.current);
        libraryTreeAnimTimerRef.current = null;
      }
    };
  }, [showLibraryTreeSidebar, viewMode, isCleanProjectorMode, isAdminOpen, isTvReceiverMode]);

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
    () => ({
      viewMode,
      activeLibraryFolder,
      openNotebookIds,
      activeNotebookId,
      activePageIndex,
      zoom: zoomRef.current,
      panY: panRef.current.y,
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
      springSimElapsed: springSimElapsedRef.current,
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
    }),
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

  useEffect(() => {
    const flushSessionBeforeReload = () => {
      const uid = currentUser?.uid || initialAuthUid;
      if (!uid) return;
      try {
        const serialized = JSON.stringify(buildCurrentSessionSnapshot());
        localStorage.setItem(`${UI_SESSION_STORAGE_KEY}_latest`, serialized);
        localStorage.setItem(`${UI_SESSION_STORAGE_KEY}_${uid}`, serialized);
        const allNbs = notebooksRef.current && notebooksRef.current.length > 0 ? notebooksRef.current : notebooks;
        if (allNbs && allNbs.length > 0) {
          if (uid) {
            saveLibraryShelfCache(uid, allNbs);
          }
          const curActive =
            allNbs.find((n) => n.id === activeNotebookId) ||
            allNbs.find((n) => n.id === activeNotebookLiveRef.current?.id) ||
            allNbs[0];
          if (curActive) {
            // Embed latest live heat simulation into the active page so nothing is lost on reload
            const rawLiveHeat = localStorage.getItem('bestnotes_heat_sim_live_backup');
            if (rawLiveHeat && Array.isArray(curActive.pages) && curActive.pages.length > 0) {
              try {
                const liveHeat = JSON.parse(rawLiveHeat);
                const pIdx = Math.min(activePageIndexLiveRef.current, curActive.pages.length - 1);
                const curPage = curActive.pages[pIdx];
                if (curPage && liveHeat && Array.isArray(curPage.heatSims) && curPage.heatSims.length > 0) {
                  const safeLive = { ...liveHeat, isRunning: false };
                  const curSims = curPage.heatSims;
                  if (curSims.some((s) => s.id === safeLive.id)) {
                    curPage.heatSims = curSims.map((s) => (s.id === safeLive.id ? safeLive : s));
                    curPage.activeHeatSimId = safeLive.id;
                  }
                }
              } catch {
                // ignore
              }
            }
            const activeStr = JSON.stringify(cleanNotebookForStorage(curActive));
            if (activeStr.length <= 1_800_000) {
              if (uid) localStorage.setItem(`${ACTIVE_NOTEBOOK_STORAGE_KEY}_${uid}`, activeStr);
              localStorage.setItem(`${ACTIVE_NOTEBOOK_STORAGE_KEY}_latest`, activeStr);
            }
          }
        }
      } catch {
        // ignore
      }
    };
    window.addEventListener('beforeunload', flushSessionBeforeReload);
    window.addEventListener('pagehide', flushSessionBeforeReload);
    return () => {
      window.removeEventListener('beforeunload', flushSessionBeforeReload);
      window.removeEventListener('pagehide', flushSessionBeforeReload);
    };
  }, [currentUser, buildCurrentSessionSnapshot, notebooks, activeNotebookId]);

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
    (direction: 'back' | 'forward', fromPopState = false): boolean => {
      const now = performance.now();
      if (!fromPopState && now - lastNavSwipeTriggeredAtRef.current < 480) {
        return false;
      }
      const stack = navHistoryStackRef.current;
      const curIdx = navHistoryIndexRef.current;

      if (direction === 'back') {
        if (curIdx > 0) {
          lastNavSwipeTriggeredAtRef.current = now;
          const nextIdx = curIdx - 1;
          navHistoryIndexRef.current = nextIdx;
          const target = stack[nextIdx];
          applyNavHistoryEntry(target, 'back');
          if (!fromPopState) {
            try {
              window.history.replaceState({ bestNotesNavIdx: nextIdx }, '');
            } catch {
              // ignore
            }
          }
          return true;
        }
        // Smart hierarchical fallback at index 0 (e.g. right after opening the app inside a note or subfolder):
        // Step back to the note's folder in Library, or from a subfolder up to its parent folder / Library root,
        // while keeping the current location at index 1 so a Forward swipe brings you right back!
        const current = stack[0] || {
          viewMode,
          activeLibraryFolder,
          activeNotebookId,
        };
        if (current.viewMode === 'editor') {
          lastNavSwipeTriggeredAtRef.current = now;
          const nb = notebooksRef.current.find((n) => n.id === current.activeNotebookId);
          const fallbackFolder =
            current.activeLibraryFolder ?? (nb?.folder?.trim() ? nb.folder.trim() : null);
          const parentEntry = {
            viewMode: 'library' as const,
            activeLibraryFolder: fallbackFolder,
            activeNotebookId: current.activeNotebookId,
          };
          navHistoryStackRef.current = [parentEntry, ...stack];
          navHistoryIndexRef.current = 0;
          applyNavHistoryEntry(parentEntry, 'back');
          return true;
        }
        if (current.viewMode === 'library' && current.activeLibraryFolder) {
          lastNavSwipeTriggeredAtRef.current = now;
          const parts = current.activeLibraryFolder
            .split('/')
            .map((s) => s.trim())
            .filter(Boolean);
          const parentFolder = parts.length > 1 ? parts.slice(0, -1).join('/') : null;
          const parentEntry = {
            viewMode: 'library' as const,
            activeLibraryFolder: parentFolder,
            activeNotebookId: current.activeNotebookId,
          };
          navHistoryStackRef.current = [parentEntry, ...stack];
          navHistoryIndexRef.current = 0;
          applyNavHistoryEntry(parentEntry, 'back');
          return true;
        }
        return false;
      } else {
        if (curIdx < stack.length - 1) {
          lastNavSwipeTriggeredAtRef.current = now;
          const nextIdx = curIdx + 1;
          navHistoryIndexRef.current = nextIdx;
          const target = stack[nextIdx];
          applyNavHistoryEntry(target, 'forward');
          if (!fromPopState) {
            try {
              window.history.replaceState({ bestNotesNavIdx: nextIdx }, '');
            } catch {
              // ignore
            }
          }
          return true;
        }
        return false;
      }
    },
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
  useEffect(() => {
    try {
      if (!window.history.state || typeof window.history.state.bestNotesNavIdx !== 'number') {
        window.history.replaceState({ bestNotesNavIdx: navHistoryIndexRef.current }, '');
      }
    } catch {
      // ignore
    }

    const onPopState = (ev: PopStateEvent) => {
      const targetIdx = ev.state?.bestNotesNavIdx;
      const stack = navHistoryStackRef.current;
      const curIdx = navHistoryIndexRef.current;
      if (typeof targetIdx === 'number' && targetIdx >= 0 && targetIdx < stack.length && targetIdx !== curIdx) {
        const dir = targetIdx < curIdx ? 'back' : 'forward';
        navHistoryIndexRef.current = targetIdx;
        applyNavHistoryEntry(stack[targetIdx], dir);
      } else {
        // Browser triggered back without state index -> step back inside BestNotes and keep history alive
        const moved = navigateAppHistory('back', true);
        if (moved) {
          try {
            window.history.pushState({ bestNotesNavIdx: navHistoryIndexRef.current }, '');
          } catch {
            // ignore
          }
        }
      }
    };

    let libTouchSwipe: {
      startMidX: number;
      startMidY: number;
      lastMidX: number;
      lastMidY: number;
      initialDist: number;
      lastDist: number;
      startTime: number;
      active: boolean;
    } | null = null;

    const onGlobalTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 2) {
        libTouchSwipe = null;
        return;
      }
      // If inside the Editor canvas workspace, let the Editor's own pinchStateRef handle 2-finger gestures
      const targetEl = e.target as HTMLElement | null;
      if (viewMode === 'editor' && workspaceRef.current && targetEl && workspaceRef.current.contains(targetEl)) {
        libTouchSwipe = null;
        return;
      }
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      const midX = (t1.clientX + t2.clientX) / 2;
      const midY = (t1.clientY + t2.clientY) / 2;
      libTouchSwipe = {
        startMidX: midX,
        startMidY: midY,
        lastMidX: midX,
        lastMidY: midY,
        initialDist: dist,
        lastDist: dist,
        startTime: performance.now(),
        active: true,
      };
    };

    const onGlobalTouchMove = (e: TouchEvent) => {
      if (!libTouchSwipe?.active || e.touches.length !== 2) return;
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      libTouchSwipe.lastDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      libTouchSwipe.lastMidX = (t1.clientX + t2.clientX) / 2;
      libTouchSwipe.lastMidY = (t1.clientY + t2.clientY) / 2;
      const dx = libTouchSwipe.lastMidX - libTouchSwipe.startMidX;
      const dy = libTouchSwipe.lastMidY - libTouchSwipe.startMidY;
      if (Math.abs(dx) > 28 && Math.abs(dx) > Math.abs(dy) * 1.6 && e.cancelable) {
        e.preventDefault();
      }
    };

    const onGlobalTouchEnd = (e: TouchEvent) => {
      if (!libTouchSwipe?.active) return;
      if (e.touches.length > 0) return;
      const st = libTouchSwipe;
      libTouchSwipe = null;
      const elapsed = performance.now() - st.startTime;
      const dx = st.lastMidX - st.startMidX;
      const dy = st.lastMidY - st.startMidY;
      const distChange = Math.abs(st.lastDist - st.initialDist);
      if (
        elapsed >= 40 &&
        elapsed <= 600 &&
        distChange < 50 &&
        Math.abs(dx) >= 75 &&
        Math.abs(dx) > Math.abs(dy) * 1.8
      ) {
        if (dx > 0) {
          navigateAppHistory('back');
        } else {
          navigateAppHistory('forward');
        }
      }
    };

    const onGlobalWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const targetEl = e.target as HTMLElement | null;
      // If inside the Editor workspace, the Editor's own onWheel handles it
      if (viewMode === 'editor' && workspaceRef.current && targetEl && workspaceRef.current.contains(targetEl)) {
        return;
      }
      // Allow horizontal scrolling inside explicitly scrollable horizontal strips/code/tables
      if (targetEl?.closest('[data-allow-horizontal-scroll="true"]')) {
        return;
      }
      if (Math.abs(e.deltaX) >= 38 && Math.abs(e.deltaX) > Math.abs(e.deltaY) * 2.0) {
        if (e.cancelable) e.preventDefault();
        if (e.deltaX < 0) {
          navigateAppHistory('back');
        } else {
          navigateAppHistory('forward');
        }
      }
    };

    window.addEventListener('popstate', onPopState);
    window.addEventListener('touchstart', onGlobalTouchStart, { passive: true });
    window.addEventListener('touchmove', onGlobalTouchMove, { passive: false });
    window.addEventListener('touchend', onGlobalTouchEnd, { passive: true });
    window.addEventListener('wheel', onGlobalWheel, { passive: false });
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('touchstart', onGlobalTouchStart);
      window.removeEventListener('touchmove', onGlobalTouchMove);
      window.removeEventListener('touchend', onGlobalTouchEnd);
      window.removeEventListener('wheel', onGlobalWheel);
    };
  }, [viewMode, navigateAppHistory, applyNavHistoryEntry]);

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

  const pushNotebookToCloudTracked = useCallback((uid: string, nb: Notebook, explicitJson?: string, retryAttempt = 0) => {
    try {
      const isShowcase = isShowcaseNotebook(nb);
      if (isShowcase && !isAdminUserRef.current) {
        // Non-admin edits to public showcase notebooks are strictly ephemeral in-memory only
        return;
      }
      if (sessionDeletedNotebookIds.has(nb.id)) {
        return;
      }
      if (!isShowcase && remoteDeletedIdsRef.current.has(nb.id) && !sessionRestoredNotebookIds.has(nb.id)) {
        return;
      }
      const remoteTime = remoteUpdatedAtMapRef.current.get(nb.id) || '';
      let nbToSave = nb;
      let effectiveExplicitJson = explicitJson;
      if (remoteTime && (nb.updatedAt || '') < remoteTime) {
        if (sessionRestoredNotebookIds.has(nb.id) || userEditedInSessionRef.current.has(nb.id)) {
          // Cross-device clock skew guard: bump updatedAt strictly above remoteTime so Firestore rules never reject a newer local edit!
          const bumpedIso = getMonotonicIsoTimestamp(nb.updatedAt, remoteTime);
          nbToSave = { ...nb, updatedAt: bumpedIso };
          effectiveExplicitJson = undefined;
        } else {
          return;
        }
      }
      const existingRetryTimer = failedSyncRetryTimersRef.current.get(nbToSave.id);
      if (existingRetryTimer !== undefined) {
        window.clearTimeout(existingRetryTimer);
        failedSyncRetryTimersRef.current.delete(nbToSave.id);
      }
      const dataJson = effectiveExplicitJson ?? serializeNotebookForFirestore(nbToSave);
      lastSyncedJsonMapRef.current.set(nbToSave.id, dataJson);
      inFlightSavesMapRef.current.set(nbToSave.id, (inFlightSavesMapRef.current.get(nbToSave.id) || 0) + 1);
      setSyncStatus('syncing');
      const saveOpts = { skipServerPreRead: hasCompletedInitialCloudLoadRef.current };
      const savePromise = isShowcase
        ? saveShowcaseNotebookToFirestoreChunked(nbToSave, dataJson, deviceIdRef.current, saveOpts)
        : saveNotebookToFirestoreChunked(uid, nbToSave, dataJson, deviceIdRef.current, saveOpts);
      savePromise
        .then((didWrite) => {
          if (didWrite) {
            if (isShowcase) {
              showcaseMasterNotebooksRef.current.set(nbToSave.id, structuredClone(nbToSave));
              // Bump public_showcase_meta/config.updatedAt monotonically so non-admin IndexedDB caches always refresh
              const curMeta = publicShowcaseMetaRef.current;
              void saveShowcaseMetaToFirestore({
                folderName: curMeta?.folderName || showcaseFolderNameRef.current || DEFAULT_SHOWCASE_FOLDER_NAME,
                folderColor: curMeta?.folderColor || DEFAULT_SHOWCASE_FOLDER_COLOR,
                folderIcon: curMeta?.folderIcon || DEFAULT_SHOWCASE_FOLDER_ICON,
                seeded: curMeta?.seeded ?? true,
                seededAt: curMeta?.seededAt,
                updatedAt: getMonotonicIsoTimestamp(nbToSave.updatedAt, curMeta?.updatedAt),
                deviceId: deviceIdRef.current,
              }).catch(() => {});
            }
            lastSeenRemoteJsonMapRef.current.set(nbToSave.id, dataJson);
            if (nbToSave.updatedAt) {
              const curRem = remoteUpdatedAtMapRef.current.get(nbToSave.id) || '';
              if (!curRem || nbToSave.updatedAt >= curRem) {
                remoteUpdatedAtMapRef.current.set(nbToSave.id, nbToSave.updatedAt);
              }
            }
          } else {
            // Only clear if no newer write replaced this dataJson in the meantime
            if (lastSyncedJsonMapRef.current.get(nbToSave.id) === dataJson) {
              lastSyncedJsonMapRef.current.delete(nbToSave.id);
            }
          }
        })
        .catch((err) => {
          console.error('Firestore notebook sync error:', err);
          // CRITICAL: Roll back optimistic synced state & chunk diff cache so failed writes are NEVER silently dropped
          if (lastSyncedJsonMapRef.current.get(nb.id) === dataJson) {
            lastSyncedJsonMapRef.current.delete(nb.id);
          }
          clearNotebookWrittenChunksCache(uid, nb.id);
          setIsDirty(true);
          setSyncStatus('dirty');
          if (retryAttempt < 3 && typeof navigator !== 'undefined' && navigator.onLine !== false) {
            const delayMs = 4000 * (retryAttempt + 1);
            const t = window.setTimeout(() => {
              failedSyncRetryTimersRef.current.delete(nb.id);
              const latestNb = notebooksRef.current.find((n) => n.id === nb.id);
              if (latestNb && !sessionDeletedNotebookIds.has(nb.id)) {
                pushNotebookToCloudTracked(uid, latestNb, undefined, retryAttempt + 1);
              }
            }, delayMs);
            failedSyncRetryTimersRef.current.set(nb.id, t);
          }
        })
        .finally(() => {
          const count = inFlightSavesMapRef.current.get(nb.id) || 1;
          if (count <= 1) {
            inFlightSavesMapRef.current.delete(nb.id);
          } else {
            inFlightSavesMapRef.current.set(nb.id, count - 1);
          }
          if (inFlightSavesMapRef.current.size === 0) {
            // Confirm 'synced' ONLY when all edited notebooks match lastSyncedJsonMapRef
            let stillUnsynced = false;
            for (const curNb of notebooksRef.current) {
              if (isShowcaseNotebook(curNb) && !isAdminUserRef.current) continue;
              if (!userEditedInSessionRef.current.has(curNb.id)) continue;
              try {
                const curJson = serializeNotebookForFirestore(curNb);
                if (lastSyncedJsonMapRef.current.get(curNb.id) !== curJson) {
                  stillUnsynced = true;
                  break;
                }
              } catch {
                // ignore
              }
            }
            if (!stillUnsynced) {
              setIsDirty(false);
              setSyncStatus('synced');
            } else {
              setIsDirty(true);
              setSyncStatus('dirty');
            }
          }
        });
    } catch {
      // ignore
    }
  }, []);

  const commitUserFoldersChange = useCallback(
    (nextFolders: CustomFolderMeta[]) => {
      const nowIso = new Date().toISOString();
      userEditedFoldersInSessionRef.current = true;
      customFoldersRef.current = nextFolders;
      setCustomFolders(nextFolders);
      const foldersStr = JSON.stringify(nextFolders);
      const uid = currentUser?.uid || initialAuthUid;
      if (uid) {
        saveCustomFoldersToLocalAndIdb(uid, nextFolders, nowIso);
      }
      if (currentUser && foldersStr.length < 900000) {
        lastSyncedMetaRef.current.folders = foldersStr;
        // 1. Write to dedicated subcollection doc (100% reliable, zero legacy schema conflicts)
        void setDoc(
          doc(db, 'users', currentUser.uid, 'notebooks', 'folders_meta_v1'),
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
        // 2. Also write to user profile document
        void setDoc(
          doc(db, 'users', currentUser.uid),
          {
            customFoldersJson: foldersStr,
            foldersUpdatedAt: nowIso,
            updatedAt: nowIso,
            deviceId: deviceIdRef.current,
          },
          { merge: true }
        ).catch(() => {});
      }
    },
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
    (nbId: string, rawTagsInput: string) => {
      const cleanedInput = rawTagsInput.trim();
      if (!cleanedInput) return;
      const newTags = (cleanedInput.includes(',') || cleanedInput.includes('#')
        ? cleanedInput.split(/[,;#]+/)
        : cleanedInput.split(/[\s,;#]+/)
      )
        .map((t) => t.replace(/^#+/, '').trim())
        .filter((t) => t.length >= 2);
      if (newTags.length === 0) return;

      const existingNb = notebooksRef.current.find((nb) => nb.id === nbId);
      if (!existingNb) return;
      if (isShowcaseNotebook(existingNb) && !isAdminUserRef.current) {
        showToast('🔒 Οι ετικέτες των demo σημειώσεων δεν αποθηκεύονται — κάνε «Αντίγραφο» πρώτα.');
        return;
      }
      const existing = existingNb.tags || [];
      const existingNorm = new Set(existing.map((e) => normalizeGreekSearchText(e)));
      const merged = [...existing];
      let addedCount = 0;
      for (const nt of newTags) {
        const norm = normalizeGreekSearchText(nt);
        if (norm && !existingNorm.has(norm)) {
          existingNorm.add(norm);
          merged.push(nt);
          addedCount++;
        }
      }
      if (addedCount === 0) return;
      const nowIso = getMonotonicIsoTimestamp(
        existingNb.updatedAt,
        remoteUpdatedAtMapRef.current.get(nbId)
      );
      const updatedNb: Notebook = { ...existingNb, tags: merged, updatedAt: nowIso };
      userEditedInSessionRef.current.add(nbId);
      saveUserEditedSessionIds(userEditedInSessionRef.current);
      setNotebooks((prev) => prev.map((nb) => (nb.id === nbId ? updatedNb : nb)));
      if (currentUser) {
        pushNotebookToCloudTracked(currentUser.uid, updatedNb);
      }
      setIsDirty(true);
      setSyncStatus('dirty');
      showToast(`🏷️ Προστέθηκαν ${addedCount} tag(s) στη σημείωση!`);
    },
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
    async (targetNb: Notebook, extraImageDataUrls: string[] = [], silent = false) => {
      if (isShowcaseNotebook(targetNb) && !isAdminUserRef.current) {
        if (!silent) {
          showToast('🔒 Οι ετικέτες των demo σημειώσεων δεν αποθηκεύονται — κάνε «Αντίγραφο» πρώτα.');
        }
        return;
      }
      // Auto-Tags (#tags) is ULTRA-only: silent background triggers skip quietly; manual click opens Liquid Upgrade Modal
      if (!canUseAutoTags) {
        if (!silent) {
          setUpgradeModalContext({
            reason: 'auto_tags',
            featureLabel: '✨ Auto-Tags',
            currentValue: activePlan?.name || 'Επισκέπτης',
            limitValue: 'Μόνο ULTRA',
          });
        }
        return;
      }
      // Do not spend AI resources automatically extracting tags for PDFs, standalone images, or documents with > 3 pages
      if (
        silent &&
        ((targetNb.pages?.length || 0) > 3 ||
          targetNb.sourceFormat === '.pdf' ||
          targetNb.sourceFormat === '.image' ||
          (targetNb.nativeFileSizeBytes || 0) > 3 * 1024 * 1024)
      ) {
        return;
      }
      const genericShapeTagNorms = new Set([
        'σχημα',
        'γωνια',
        'γραμμη',
        'σχεδιο',
        'σημειωση',
        'πολυγωνο',
      ]);
      const collectedUrls: string[] = [...extraImageDataUrls];
      for (const p of targetNb.pages || []) {
        if (p.strokes && p.strokes.length > 0) {
          // 1) Prioritize a tight close-up snapshot of FREEHAND handwritten strokes (!s.isShape)
          // so handwritten words like "Αγωγός - Φορτίο" are crystal-clear even without OCR!
          const freehandStrokes = p.strokes.filter(
            (s) => !s.isShape && s.points && s.points.length >= 2
          );
          if (freehandStrokes.length > 0) {
            const freehandSnap = renderPageStrokesToSnapshotDataUrl(freehandStrokes);
            if (freehandSnap) {
              collectedUrls.push(freehandSnap);
            }
          }
          // 2) Full page strokes snapshot if shapes are also present
          if (freehandStrokes.length < p.strokes.length) {
            const strokeSnap = renderPageStrokesToSnapshotDataUrl(p.strokes);
            if (strokeSnap) {
              collectedUrls.push(strokeSnap);
            }
          }
        }
        if (p.backgroundDataUrl && p.backgroundDataUrl.startsWith('data:image/')) {
          collectedUrls.push(p.backgroundDataUrl);
        }
        for (const im of p.images || []) {
          if (im.dataUrl && im.dataUrl.startsWith('data:image/')) {
            collectedUrls.push(im.dataUrl);
          }
        }
      }
      const uniqueUrls = Array.from(new Set(collectedUrls)).slice(0, 4);
      const pageTexts = (targetNb.pages || []).flatMap((p) =>
        (p.texts || []).map((t) => t.text).filter(Boolean)
      );

      if (uniqueUrls.length === 0 && pageTexts.length === 0) {
        if (!silent) {
          showToast('ℹ️ Η σημείωση δεν περιέχει χειρόγραφα, εικόνες ή κείμενο για εξαγωγή tags!');
        }
        return;
      }

      setIsAutoTaggingNbId(targetNb.id);
      if (!silent) {
        showToast('✨ Ανάλυση χειρόγραφων, εικόνων & κειμένου για αυτόματη εξαγωγή 4 βασικών #tags...');
      }
      try {
        trackAiAction('text', currentUser);
        const aiTags = await generateSmartGreekTagsFromImages(
          targetNb.title,
          uniqueUrls,
          pageTexts
        );
        if (aiTags.length === 0) {
          if (!silent) {
            showToast('ℹ️ Δεν εντοπίστηκαν επιπλέον λέξεις-κλειδιά στη σημείωση.');
          }
          return;
        }

        const hasNonGenericAiTag = aiTags.some(
          (nt) => !genericShapeTagNorms.has(normalizeGreekSearchText(nt))
        );

        const addedList: string[] = [];
        setNotebooks((prev) =>
          prev.map((nb) => {
            if (nb.id !== targetNb.id) return nb;
            const rawExisting = nb.tags || [];
            // If Gemini found real handwritten/subject tags (e.g. "αγωγός", "φορτίο"),
            // drop any earlier generic geometric placeholder tags ("γωνία", "σχήμα")!
            const existing = hasNonGenericAiTag
              ? rawExisting.filter(
                  (e) => !genericShapeTagNorms.has(normalizeGreekSearchText(e))
                )
              : rawExisting;
            const existingNorm = new Set(existing.map((e) => normalizeGreekSearchText(e)));
            const merged = [...existing];
            for (const nt of aiTags) {
              const norm = normalizeGreekSearchText(nt);
              if (hasNonGenericAiTag && genericShapeTagNorms.has(norm)) continue;
              if (norm && !existingNorm.has(norm) && merged.length < 6) {
                existingNorm.add(norm);
                merged.push(nt);
                addedList.push(nt);
              }
            }
            if (
              merged.length === rawExisting.length &&
              merged.every((m, idx) => m === rawExisting[idx])
            ) {
              return nb;
            }
            if (!silent) {
              userEditedInSessionRef.current.add(targetNb.id);
            }
            return {
              ...nb,
              tags: merged,
              updatedAt: silent ? nb.updatedAt : new Date().toISOString(),
            };
          })
        );

        if (addedList.length > 0) {
          if (!silent) {
            setIsDirty(true);
            setSyncStatus('dirty');
          }
          showToast(`🏷️ Auto-Tags: ${addedList.join(', ')}`);
        } else if (!silent) {
          showToast(`✅ Τα βασικά tags υπάρχουν ήδη (${aiTags.join(', ')})!`);
        }
      } finally {
        setIsAutoTaggingNbId((prev) => (prev === targetNb.id ? null : prev));
      }
    },
    [showToast, canUseAutoTags, activePlan, currentUser]
  );

  // Automatically extract #tags for notebooks (<= 3 pages) when untagged OR when handwritten strokes are added
  useEffect(() => {
    if (!canUseAutoTags) return;
    if (currentUser && !hasCompletedInitialCloudLoadRef.current) return;
    const genericShapeTagNorms = new Set([
      'σχημα',
      'γωνια',
      'γραμμη',
      'σχεδιο',
      'σημειωση',
      'πολυγωνο',
    ]);
    const untaggedCandidate = notebooks.find((nb) => {
      if ((nb.pages?.length || 0) > 3) return false;
      const strokeCount = (nb.pages || []).reduce((acc, p) => acc + (p.strokes?.length || 0), 0);
      const freehandCount = (nb.pages || []).reduce(
        (acc, p) => acc + (p.strokes || []).filter((s) => !s.isShape).length,
        0
      );
      const imageCount = (nb.pages || []).reduce(
        (acc, p) => acc + (p.images?.length || 0) + (p.backgroundDataUrl ? 1 : 0),
        0
      );
      const textCount = (nb.pages || []).reduce((acc, p) => acc + (p.texts?.length || 0), 0);
      if (strokeCount < 3 && imageCount === 0 && textCount === 0) return false;

      const existingTags = nb.tags || [];
      const onlyGenericTags =
        existingTags.length > 0 &&
        existingTags.every((t) => genericShapeTagNorms.has(normalizeGreekSearchText(t)));

      // Skip if notebook already has >= 4 non-generic tags, or has non-generic tags with no freehand writing
      if (existingTags.length > 0 && !onlyGenericTags) {
        if (existingTags.length >= 4 || freehandCount < 3) return false;
      }

      const sig = `${nb.id}:${freehandCount}:${strokeCount}:${imageCount}:${textCount}`;
      return !autoTaggedSigSetRef.current.has(sig);
    });
    if (!untaggedCandidate) return;

    const strokeCount = (untaggedCandidate.pages || []).reduce(
      (acc, p) => acc + (p.strokes?.length || 0),
      0
    );
    const freehandCount = (untaggedCandidate.pages || []).reduce(
      (acc, p) => acc + (p.strokes || []).filter((s) => !s.isShape).length,
      0
    );
    const imageCount = (untaggedCandidate.pages || []).reduce(
      (acc, p) => acc + (p.images?.length || 0) + (p.backgroundDataUrl ? 1 : 0),
      0
    );
    const textCount = (untaggedCandidate.pages || []).reduce(
      (acc, p) => acc + (p.texts?.length || 0),
      0
    );
    const sig = `${untaggedCandidate.id}:${freehandCount}:${strokeCount}:${imageCount}:${textCount}`;

    const delayMs = viewMode === 'library' ? 600 : 3500;
    const timer = window.setTimeout(() => {
      autoTaggedSigSetRef.current.add(sig);
      void triggerSmartAutoTagsForNotebook(untaggedCandidate, [], true);
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [notebooks, viewMode, triggerSmartAutoTagsForNotebook]);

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
    (nbId: string, nextFolder: string) => {
      const cleanFolder = nextFolder.trim();
      const existingNb = notebooksRef.current.find((nb) => nb.id === nbId);
      if (!existingNb) {
        setFolderPickerNbId(null);
        return;
      }
      const liveShowcaseRoot = showcaseFolderNameRef.current;
      const isTargetShowcase = isShowcaseFolderPath(cleanFolder, liveShowcaseRoot);
      const isSourceShowcase = isShowcaseNotebook(existingNb);

      if (!isAdminUserRef.current && (isSourceShowcase || isTargetShowcase)) {
        setFolderPickerNbId(null);
        showToast(
          '🔒 Δεν επιτρέπεται μετακίνηση μέσα ή έξω από τον φάκελο Demo — κάνε «Αντίγραφο» για δική σου έκδοση.'
        );
        return;
      }

      const nowIso = getMonotonicIsoTimestamp(
        existingNb.updatedAt,
        remoteUpdatedAtMapRef.current.get(nbId)
      );

      // Admin moving a personal notebook INTO the public showcase folder -> publish to `public_showcase_notebooks`
      if (isAdminUserRef.current && !isSourceShowcase && isTargetShowcase) {
        const newShowcaseId = `${SHOWCASE_ID_PREFIX}${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const publishedNb = buildShowcaseCloneFromNotebook(
          existingNb,
          newShowcaseId,
          cleanFolder,
          nowIso
        );
        sessionDeletedNotebookIds.add(existingNb.id);
        userEditedInSessionRef.current.delete(existingNb.id);
        userEditedInSessionRef.current.add(publishedNb.id);
        saveUserEditedSessionIds(userEditedInSessionRef.current);
        showcaseMasterNotebooksRef.current.set(publishedNb.id, structuredClone(publishedNb));
        setNotebooks((prev) =>
          prev.map((nb) => (nb.id === existingNb.id ? publishedNb : nb))
        );
        setOpenNotebookIds((prev) =>
          prev.map((id) => (id === existingNb.id ? publishedNb.id : id))
        );
        if (activeNotebookId === existingNb.id) {
          setActiveNotebookId(publishedNb.id);
        }
        if (currentUser) {
          pushNotebookToCloudTracked(currentUser.uid, publishedNb);
          // Soft-delete the old personal notebook doc so it doesn't duplicate
          void setDoc(
            doc(db, 'users', currentUser.uid, 'notebooks', existingNb.id),
            {
              id: existingNb.id,
              title: (existingNb.title || 'Σημείωση').slice(0, 900),
              updatedAt: nowIso,
              deleted: true,
              deviceId: deviceIdRef.current,
            },
            { merge: true }
          ).catch(() => {});
        }
        setFolderPickerNbId(null);
        setIsDirty(true);
        setSyncStatus('dirty');
        showToast(`🌐 Δημοσιεύθηκε στον φάκελο Demo «${cleanFolder}»!`);
        return;
      }

      // Admin moving a showcase notebook OUT of the public showcase folder -> convert to personal notebook
      if (isAdminUserRef.current && isSourceShowcase && !isTargetShowcase) {
        const newPersonalId = `nb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const { isShowcase: _stripShowcase, ...restNb } = structuredClone(existingNb);
        const personalNb: Notebook = {
          ...restNb,
          id: newPersonalId,
          folder: cleanFolder,
          updatedAt: nowIso,
        };
        sessionDeletedNotebookIds.add(existingNb.id);
        showcaseMasterNotebooksRef.current.delete(existingNb.id);
        userEditedInSessionRef.current.delete(existingNb.id);
        userEditedInSessionRef.current.add(personalNb.id);
        saveUserEditedSessionIds(userEditedInSessionRef.current);
        setNotebooks((prev) =>
          prev.map((nb) => (nb.id === existingNb.id ? personalNb : nb))
        );
        setOpenNotebookIds((prev) =>
          prev.map((id) => (id === existingNb.id ? personalNb.id : id))
        );
        if (activeNotebookId === existingNb.id) {
          setActiveNotebookId(personalNb.id);
        }
        if (currentUser) {
          pushNotebookToCloudTracked(currentUser.uid, personalNb);
          void softDeleteShowcaseNotebookInFirestore(existingNb, nowIso, deviceIdRef.current)
            .then(() => {
              const curMeta = publicShowcaseMetaRef.current;
              return saveShowcaseMetaToFirestore({
                folderName: curMeta?.folderName || showcaseFolderNameRef.current || DEFAULT_SHOWCASE_FOLDER_NAME,
                folderColor: curMeta?.folderColor || DEFAULT_SHOWCASE_FOLDER_COLOR,
                folderIcon: curMeta?.folderIcon || DEFAULT_SHOWCASE_FOLDER_ICON,
                seeded: curMeta?.seeded ?? true,
                seededAt: curMeta?.seededAt,
                updatedAt: getMonotonicIsoTimestamp(nowIso, curMeta?.updatedAt),
                deviceId: deviceIdRef.current,
              });
            })
            .catch(() => {});
        }
        setFolderPickerNbId(null);
        setIsDirty(true);
        setSyncStatus('dirty');
        showToast(
          cleanFolder
            ? `📁 Αφαιρέθηκε από τα Demo και μετακινήθηκε στον φάκελο «${cleanFolder}»!`
            : '📁 Αφαιρέθηκε από τα Demo και μετακινήθηκε στη Βιβλιοθήκη σου!'
        );
        return;
      }

      const updatedNb: Notebook = { ...existingNb, folder: cleanFolder, updatedAt: nowIso };
      userEditedInSessionRef.current.add(nbId);
      saveUserEditedSessionIds(userEditedInSessionRef.current);
      setNotebooks((prev) => prev.map((nb) => (nb.id === nbId ? updatedNb : nb)));
      if (currentUser) {
        pushNotebookToCloudTracked(currentUser.uid, updatedNb);
      }
      setFolderPickerNbId(null);
      setIsDirty(true);
      setSyncStatus('dirty');
      showToast(
        cleanFolder
          ? `📁 Μετακινήθηκε στον φάκελο «${cleanFolder}»!`
          : '📁 Αφαιρέθηκε ο φάκελος από τη σημείωση!'
      );
    },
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

  useEffect(() => {
    if (viewMode !== 'library') {
      libraryPointerDragRef.current = null;
      draggingLibraryNbIdRef.current = null;
      dragOverFolderNameRef.current = null;
      setDraggingLibraryNbId(null);
      setDragOverFolderName(null);
      setLibraryTouchDrag(null);
      return;
    }

    const handleGlobalPointerMove = (ev: PointerEvent) => {
      const drag = libraryPointerDragRef.current;
      if (!drag || ev.pointerId !== drag.pointerId) return;

      const dx = ev.clientX - drag.startX;
      const dy = ev.clientY - drag.startY;
      const dist = Math.hypot(dx, dy);

      if (!drag.active) {
        if (dist < 8) return;
        drag.active = true;
        draggingLibraryNbIdRef.current = drag.nbId;
        setDraggingLibraryNbId(drag.nbId);
        setFolderPickerNbId(null);
        setLibraryTagEditorNbId(null);
      }

      ev.preventDefault();
      drag.currX = ev.clientX;
      drag.currY = ev.clientY;
      drag.isCopyMode = Boolean(ev.shiftKey);
      setLibraryTouchDrag({
        nbId: drag.nbId,
        title: drag.title,
        coverColor: drag.coverColor,
        sourceFolder: drag.sourceFolder,
        isCopyMode: drag.isCopyMode,
        currX: ev.clientX,
        currY: ev.clientY,
      });

      // Auto-scroll Library container when dragging near top or bottom edges
      const libScrollEl = document.querySelector('[data-library-scroll-container]') as HTMLElement | null;
      if (libScrollEl) {
        const rect = libScrollEl.getBoundingClientRect();
        if (ev.clientY < rect.top + 70) {
          libScrollEl.scrollTop -= 10;
        } else if (ev.clientY > rect.bottom - 70) {
          libScrollEl.scrollTop += 10;
        }
      }

      const hitEl = document.elementFromPoint(ev.clientX, ev.clientY);
      const folderDropEl = hitEl?.closest('[data-library-folder-drop]') as HTMLElement | null;
      const targetFolder = folderDropEl?.getAttribute('data-library-folder-drop') || null;
      if (dragOverFolderNameRef.current !== targetFolder) {
        dragOverFolderNameRef.current = targetFolder;
        setDragOverFolderName(targetFolder);
      }
    };

    const handleGlobalShiftToggle = (ev: KeyboardEvent) => {
      if (ev.key !== 'Shift') return;
      const drag = libraryPointerDragRef.current;
      if (!drag || !drag.active) return;
      const nextCopy = ev.type === 'keydown' ? true : Boolean(ev.shiftKey);
      if (drag.isCopyMode !== nextCopy) {
        drag.isCopyMode = nextCopy;
        setLibraryTouchDrag((prev) => (prev ? { ...prev, isCopyMode: nextCopy } : null));
      }
    };

    const finishGlobalPointerDrag = (ev: PointerEvent, cancelled: boolean) => {
      const drag = libraryPointerDragRef.current;
      if (!drag || ev.pointerId !== drag.pointerId) return;
      libraryPointerDragRef.current = null;

      if (drag.active) {
        lastLibraryDragEndAtRef.current = Date.now();
        const isCopy = Boolean(ev.shiftKey || drag.isCopyMode);
        let targetFolder = dragOverFolderNameRef.current;
        if (!cancelled) {
          const hitEl = document.elementFromPoint(ev.clientX, ev.clientY);
          const folderDropEl = hitEl?.closest('[data-library-folder-drop]') as HTMLElement | null;
          targetFolder = folderDropEl?.getAttribute('data-library-folder-drop') || targetFolder;
        }

        draggingLibraryNbIdRef.current = null;
        dragOverFolderNameRef.current = null;
        setDraggingLibraryNbId(null);
        setDragOverFolderName(null);
        setLibraryTouchDrag(null);

        if (!cancelled && targetFolder !== null) {
          if (targetFolder === '__TRASH__') {
            const draggedNb = notebooksRef.current.find((n) => n.id === drag.nbId);
            if (draggedNb) {
              confirmDeleteNotebookInLibraryRef.current?.(draggedNb);
            }
          } else {
            const destFolder = targetFolder === '__ROOT__' ? '' : targetFolder;
            if (isCopy) {
              const draggedNb = notebooksRef.current.find((n) => n.id === drag.nbId);
              if (draggedNb) {
                duplicateNotebookInLibraryRef.current?.(draggedNb, destFolder);
              }
            } else if (destFolder !== drag.sourceFolder) {
              changeNotebookFolder(drag.nbId, destFolder);
            }
          }
        }
      }
    };

    const handleGlobalPointerUp = (ev: PointerEvent) => finishGlobalPointerDrag(ev, false);
    const handleGlobalPointerCancel = (ev: PointerEvent) => finishGlobalPointerDrag(ev, true);

    window.addEventListener('pointermove', handleGlobalPointerMove, { passive: false });
    window.addEventListener('pointerup', handleGlobalPointerUp);
    window.addEventListener('pointercancel', handleGlobalPointerCancel);
    window.addEventListener('keydown', handleGlobalShiftToggle);
    window.addEventListener('keyup', handleGlobalShiftToggle);
    return () => {
      window.removeEventListener('pointermove', handleGlobalPointerMove);
      window.removeEventListener('pointerup', handleGlobalPointerUp);
      window.removeEventListener('pointercancel', handleGlobalPointerCancel);
      window.removeEventListener('keydown', handleGlobalShiftToggle);
      window.removeEventListener('keyup', handleGlobalShiftToggle);
    };
  }, [viewMode, changeNotebookFolder]);

  // 1. Real-Time Cloud Firestore Listener for Logged-In Users (syncs notebooks, folders & shapeLibrary across Mac Mini & iPad!)
  useEffect(() => runCloudFirestoreSyncEffect({ activeNotebookLiveRef, allRemotePrimaryIdsRef, currentUser, customFoldersRef, deviceIdRef, driveSyncedFolderTimesRef, driveSyncedFoldersRef, driveSyncedRecordsRef, eraserDidModifyRef, failedSyncRetryTimersRef, hasCompletedInitialCloudLoadRef, hasLoadedUserDocRef, hasReceivedCloudFoldersRef, inFlightSavesMapRef, isActivelyErasingRef, lastPushedDriveSyncJsonRef, lastSeenRemoteJsonMapRef, lastSyncedJsonMapRef, lastSyncedMetaRef, localDeletedNotebooksRef, notebooksRef, pushDriveSyncMetaToCloud, pushNotebookToCloudTracked, rejectedDriveTokensRef, remoteDeletedIdsRef, remoteDriveSyncMetaUpdatedAtRef, remoteUpdatedAtMapRef, setCloudInitialLoaded, setCustomFolders, setDeletedCloudNotebooks, setDriveAccessToken, setDriveBasePath, setDriveEmail, setDriveOfflineLinked, setDriveSyncedFolders, setDriveSyncedRecords, setLastDriveAutoSyncAt, setNotebooks, setShapeLibrary, userEditedFoldersInSessionRef, userEditedInSessionRef, RESTORED_USER_FOLDERS_PRESET, createDefaultBlankNotebooks, ensureGymnasioArnaiasSubfolders, mergeCustomFoldersNewest, repairNotebookPagesAndMetrisiMazas }), [currentUser, pushNotebookToCloudTracked, pushDriveSyncMetaToCloud]);

  // =========================================================================
  // PUBLIC SHOWCASE / DEMO FOLDER (`Σημειώσεις`) LIVE SUBSCRIPTION & ADMIN SEED
  // =========================================================================
  useEffect(() => runPublicShowcaseSyncEffect({ activeNotebookLiveRef, deviceIdRef, eraserDidModifyRef, inFlightSavesMapRef, isActivelyErasingRef, isAdminUser, isAdminUserRef, openNotebookIdsRef, publicShowcaseMetaRef, rawShowcaseDocsRef, setHasLoadedShowcaseMeta, setNotebooks, setPublicShowcaseMeta, showcaseFolderNameRef, showcaseMasterNotebooksRef }), [isAdminUser]);

  // One-time automatic Admin seed of the 8 demo notebooks into `public_showcase_notebooks`
  useEffect(() => {
    if (!isAdminUser || !currentUser || !cloudInitialLoaded || !hasLoadedShowcaseMeta) return;
    if (hasTriggeredInitialShowcaseSeedRef.current) return;
    if (publicShowcaseMeta?.seeded === true) {
      hasTriggeredInitialShowcaseSeedRef.current = true;
      return;
    }

    const matches = findInitialShowcaseSeedMatches(notebooks);
    if (matches.length === 0) return;

    hasTriggeredInitialShowcaseSeedRef.current = true;
    const todayIso = new Date().toISOString();
    const targetFolderName = publicShowcaseMeta?.folderName || DEFAULT_SHOWCASE_FOLDER_NAME;
    const targetFolderColor = publicShowcaseMeta?.folderColor || DEFAULT_SHOWCASE_FOLDER_COLOR;
    const targetFolderIcon = publicShowcaseMeta?.folderIcon || DEFAULT_SHOWCASE_FOLDER_ICON;

    void (async () => {
      try {
        let savedCount = 0;
        for (const match of matches) {
          const cloned = buildShowcaseCloneFromNotebook(
            match.source,
            match.showcaseId,
            targetFolderName,
            todayIso
          );
          const dataJson = serializeNotebookForFirestore(cloned);
          await saveShowcaseNotebookToFirestoreChunked(cloned, dataJson, deviceIdRef.current);
          showcaseMasterNotebooksRef.current.set(cloned.id, structuredClone(cloned));
          savedCount++;
        }
        await saveShowcaseMetaToFirestore({
          folderName: targetFolderName,
          folderColor: targetFolderColor,
          folderIcon: targetFolderIcon,
          seeded: true,
          seededAt: todayIso,
          updatedAt: todayIso,
          deviceId: deviceIdRef.current,
        });
        showToast(
          `✨ Δημιουργήθηκε ο δημόσιος φάκελος Demo «${targetFolderName}» με ${savedCount} σημειώσεις!`
        );
      } catch (err) {
        console.error('[Showcase] Initial Admin seed error:', err);
        hasTriggeredInitialShowcaseSeedRef.current = false;
      }
    })();
  }, [isAdminUser, currentUser, cloudInitialLoaded, hasLoadedShowcaseMeta, publicShowcaseMeta, notebooks, showToast]);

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

  useEffect(() => {
    if (!currentUser) return;
    // CRITICAL: Never overwrite IndexedDB with stale localStorage state before initial IndexedDB load has completed!
    if (!hasLoadedIndexedDbRef.current) return;
    const uid = currentUser.uid;
    const timer = window.setTimeout(() => {
      saveNotebooksToLocalAndIdb(uid, notebooks);
      if (!hasCompletedInitialCloudLoadRef.current) return;
      let anyUnsynced = false;
      for (const nb of notebooks) {
        try {
          if (isShowcaseNotebook(nb) && !isAdminUserRef.current) {
            continue;
          }
          if (!userEditedInSessionRef.current.has(nb.id)) {
            continue;
          }
          const dataJson = serializeNotebookForFirestore(nb);
          if (lastSyncedJsonMapRef.current.get(nb.id) !== dataJson) {
            anyUnsynced = true;
            break;
          }
        } catch {
          // ignore
        }
      }
      if (anyUnsynced) {
        hasPendingDrivePdfSyncRef.current = true;
        setIsDirty(true);
        setSyncStatus('dirty');
        // 10s idle debounce after last stroke batch
        if (cloudIdleSyncTimerRef.current !== null) {
          window.clearTimeout(cloudIdleSyncTimerRef.current);
        }
        cloudIdleSyncTimerRef.current = window.setTimeout(() => {
          cloudIdleSyncTimerRef.current = null;
          // Do NOT prematurely mark synced here; pushNotebookToCloudTracked marks 'synced' ONLY after Firestore confirms the write!
          performCloudFirestoreSyncNow();
        }, 10000);
        // 45s max-wait during continuous writing so long non-stop writing still checkpoints to Cloud
        if (cloudMaxWaitSyncTimerRef.current === null) {
          cloudMaxWaitSyncTimerRef.current = window.setTimeout(() => {
            cloudMaxWaitSyncTimerRef.current = null;
            performCloudFirestoreSyncNow();
          }, 45000);
        }
      }
    }, 250);
    return () => {
      window.clearTimeout(timer);
    };
  }, [currentUser, notebooks, performCloudFirestoreSyncNow]);

  useEffect(() => {
    if (!currentUser) return;
    const flushOnVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        saveNotebooksToLocalAndIdb(currentUser.uid, notebooksRef.current);
        performCloudFirestoreSyncNow();
        if (driveSyncMetaPushTimerRef.current !== null) {
          pushDriveSyncMetaToCloud(true);
        }
        if (
          userEditedFoldersInSessionRef.current &&
          JSON.stringify(customFoldersRef.current) !== lastSyncedMetaRef.current.folders
        ) {
          commitUserFoldersChange(customFoldersRef.current);
        }
      } else if (document.visibilityState === 'visible') {
        // iPadOS / Safari wake-from-sleep guard: flush any edits that failed while locked/offline!
        if (userEditedInSessionRef.current.size > 0) {
          performCloudFirestoreSyncNow();
        }
      }
    };
    const flushOnWakeFocus = () => {
      if (userEditedInSessionRef.current.size > 0 && inFlightSavesMapRef.current.size === 0) {
        performCloudFirestoreSyncNow();
      }
    };
    const flushOnPageHide = () => {
      saveNotebooksToLocalAndIdb(currentUser.uid, notebooksRef.current);
      performCloudFirestoreSyncNow();
      if (driveSyncMetaPushTimerRef.current !== null) {
        pushDriveSyncMetaToCloud(true);
      }
      if (
        userEditedFoldersInSessionRef.current &&
        JSON.stringify(customFoldersRef.current) !== lastSyncedMetaRef.current.folders
      ) {
        commitUserFoldersChange(customFoldersRef.current);
      }
    };
    const flushOnOnline = () => {
      performCloudFirestoreSyncNow();
    };
    document.addEventListener('visibilitychange', flushOnVisibilityChange);
    window.addEventListener('focus', flushOnWakeFocus);
    window.addEventListener('pageshow', flushOnWakeFocus);
    window.addEventListener('pagehide', flushOnPageHide);
    window.addEventListener('beforeunload', flushOnPageHide);
    window.addEventListener('online', flushOnOnline);
    return () => {
      document.removeEventListener('visibilitychange', flushOnVisibilityChange);
      window.removeEventListener('focus', flushOnWakeFocus);
      window.removeEventListener('pageshow', flushOnWakeFocus);
      window.removeEventListener('pagehide', flushOnPageHide);
      window.removeEventListener('beforeunload', flushOnPageHide);
      window.removeEventListener('online', flushOnOnline);
    };
  }, [currentUser, performCloudFirestoreSyncNow, commitUserFoldersChange, pushDriveSyncMetaToCloud]);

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
  useEffect(() => {
    if (currentUser && !hasCompletedInitialCloudLoadRef.current) return;
    for (const nb of notebooks) {
      for (const p of nb.pages || []) {
        for (const im of p.images || []) {
          if (
            im.dataUrl &&
            im.dataUrl.startsWith('data:image/png') &&
            im.dataUrl.length > 150000 &&
            !checkedLegacyImgIdsRef.current.has(im.id)
          ) {
            checkedLegacyImgIdsRef.current.add(im.id);
            const targetNbId = nb.id;
            const targetPageId = p.id;
            const targetImgId = im.id;
            const srcUrl = im.dataUrl;
            const imgEl = new Image();
            imgEl.onload = () => {
              try {
                const maxDim = 1350;
                const scale = Math.min(1, maxDim / Math.max(1, imgEl.naturalWidth || 1, imgEl.naturalHeight || 1));
                const c = document.createElement('canvas');
                c.width = Math.max(1, Math.round((imgEl.naturalWidth || 400) * scale));
                c.height = Math.max(1, Math.round((imgEl.naturalHeight || 400) * scale));
                const ctx = c.getContext('2d');
                if (!ctx) return;
                ctx.drawImage(imgEl, 0, 0, c.width, c.height);
                const optUrl = encodeCanvasOptimizedDataUrl(c);
                if (optUrl.length < srcUrl.length * 0.75) {
                  setNotebooks((prev) =>
                    prev.map((n) =>
                      n.id !== targetNbId
                        ? n
                        : {
                            ...n,
                            pages: n.pages.map((pg) =>
                              pg.id !== targetPageId
                                ? pg
                                : {
                                    ...pg,
                                    images: (pg.images || []).map((imgItem) =>
                                      imgItem.id !== targetImgId
                                        ? imgItem
                                        : {
                                            ...imgItem,
                                            dataUrl: optUrl,
                                            originalDataUrl:
                                              imgItem.originalDataUrl &&
                                              !imgItem.originalDataUrl.startsWith('data:')
                                                ? imgItem.originalDataUrl
                                                : undefined,
                                          }
                                    ),
                                  }
                            ),
                          }
                    )
                  );
                }
              } catch {
                // ignore
              }
            };
            imgEl.src = srcUrl;
          }
        }
      }
    }
  }, [notebooks, currentUser]);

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
  useEffect(() => {
    if (hasResumedPendingFolderSyncRef.current) return;
    if (!driveAccessToken) return;
    let parsed: {
      folderPath?: string;
      completedFolderPaths?: string[];
      completedNotebookIds?: string[];
      updatedAt?: number;
    } | null = null;
    try {
      const raw = localStorage.getItem('bestnotes_pending_drive_folder_sync_v1');
      if (!raw) return;
      parsed = JSON.parse(raw);
    } catch {
      return;
    }
    if (
      !parsed ||
      typeof parsed.folderPath !== 'string' ||
      !parsed.folderPath.trim() ||
      typeof parsed.updatedAt !== 'number' ||
      Date.now() - parsed.updatedAt >= 15 * 60 * 1000
    ) {
      try {
        localStorage.removeItem('bestnotes_pending_drive_folder_sync_v1');
      } catch {
        // ignore
      }
      setSyncingDriveFolderPath(null);
      return;
    }

    // Wait for Auth + IndexedDB / Cloud notebooks & folders to hydrate before resuming
    let expectsLoggedInUser = false;
    try {
      expectsLoggedInUser = localStorage.getItem(AUTH_FLAG_STORAGE_KEY) === 'true';
    } catch {
      // ignore
    }
    if (expectsLoggedInUser && (!currentUser || (!cloudInitialLoaded && !hasLoadedIndexedDbRef.current))) {
      return;
    }
    const delayMs = notebooks.length > 0 ? 500 : 1800;
    const targetPath = parsed.folderPath.trim();
    const resumeFolders = Array.isArray(parsed.completedFolderPaths)
      ? parsed.completedFolderPaths
      : [];
    const resumeNotebooks = Array.isArray(parsed.completedNotebookIds)
      ? parsed.completedNotebookIds
      : [];

    const timer = window.setTimeout(() => {
      if (hasResumedPendingFolderSyncRef.current) return;
      hasResumedPendingFolderSyncRef.current = true;
      void handleSyncFolderTreeToGoogleDrive(targetPath, {
        completedFolderPaths: resumeFolders,
        completedNotebookIds: resumeNotebooks,
        isAutoResume: true,
      });
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [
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
    async (targetNotebook?: Notebook) => {
      const nb = targetNotebook ?? activeNotebook;
      try {
        showToast(`📄 Δημιουργία PDF «${nb.title}.pdf» (με όλες τις προσομοιώσεις)...`);
        const blob = await exportNotebookToPdfBlob(nb, {
          activePageId: activePage.id,
          liveSimCanvas: simCanvasRef.current,
          rulersByPageId,
          isCircuitSimulating: isSimulating,
          circuitSwitchClosed: simCircuitSwitchClosed,
          circuitShowElectrons: simShowElectrons,
          circuitFlowDirection: simFlowDirection,
          circuitShowDarkWireTrack: simShowDarkWireTrack,
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const safeTitle = (nb.title || 'Σημείωση').replace(/[\\/:*?"<>|]/g, '_').trim();
        a.href = url;
        a.download = `${safeTitle}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(url), 5000);
        showToast(`📥 Κατέβηκε το PDF «${safeTitle}.pdf»!`);
      } catch (err: any) {
        showToast(`❌ Σφάλμα εξαγωγής PDF: ${err?.message || 'Άγνωστο σφάλμα'}`);
      }
    },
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
  useEffect(() => {
    if (!currentUser || !hasLoadedIndexedDbRef.current || !hasCompletedInitialCloudLoadRef.current) {
      return;
    }
    const seedKey = 'bestnotes_volcano_seeded_v1';
    try {
      const status = localStorage.getItem(seedKey);
      if (status === 'deleted' || status === 'present') return;
    } catch {
      // ignore
    }
    if (allRemotePrimaryIdsRef.current.has(VOLCANO_NOTEBOOK_ID)) {
      return;
    }
    if (deletedCloudNotebooks.some((n) => n.id === VOLCANO_NOTEBOOK_ID)) {
      return;
    }

    const existingVolcano = notebooks.find(
      (n) =>
        n.id === VOLCANO_NOTEBOOK_ID ||
        normalizeGreekSearchText(n.title || '').includes('ηφαιστει')
    );
    const waterCycleNb = notebooks.find((n) => {
      const norm = normalizeGreekSearchText(n.title || '');
      return norm.includes('κυκλ') && norm.includes('νερ');
    });
    if (!waterCycleNb && !existingVolcano) {
      return;
    }

    if (existingVolcano) {
      try {
        localStorage.setItem(seedKey, 'present');
      } catch {
        // ignore
      }
      if (
        existingVolcano.id === VOLCANO_NOTEBOOK_ID &&
        !existingVolcano.folder &&
        waterCycleNb?.folder
      ) {
        const updatedVolcano = {
          ...existingVolcano,
          folder: waterCycleNb.folder,
          updatedAt: existingVolcano.updatedAt || '2026-11-04T18:00:00.000Z',
        };
        setNotebooks((prev) =>
          prev.map((n) => (n.id === VOLCANO_NOTEBOOK_ID ? updatedVolcano : n))
        );
        if (currentUser) {
          pushNotebookToCloudTracked(currentUser.uid, updatedVolcano);
        }
      }
      return;
    }

    const timer = window.setTimeout(async () => {
      if (currentUser && (!hasLoadedIndexedDbRef.current || !hasCompletedInitialCloudLoadRef.current)) {
        return;
      }
      if (allRemotePrimaryIdsRef.current.has(VOLCANO_NOTEBOOK_ID)) return;
      try {
        const status = localStorage.getItem(seedKey);
        if (status === 'deleted' || status === 'present') return;
      } catch {
        // ignore
      }
      const curList = notebooksRef.current;
      if (
        curList.some(
          (n) =>
            n.id === VOLCANO_NOTEBOOK_ID ||
            normalizeGreekSearchText(n.title || '').includes('ηφαιστει')
        )
      ) {
        return;
      }
      const wc = curList.find((n) => {
        const norm = normalizeGreekSearchText(n.title || '');
        return norm.includes('κυκλ') && norm.includes('νερ');
      });
      const { buildVolcanoCreationNotebook } = await import('./data/seeds');
      const volcanoNb = buildVolcanoCreationNotebook(wc?.folder || '');
      try {
        localStorage.setItem(seedKey, 'present');
      } catch {
        // ignore
      }
      setNotebooks((prev) => {
        if (prev.some((n) => n.id === VOLCANO_NOTEBOOK_ID)) return prev;
        return [volcanoNb, ...prev];
      });
      if (currentUser) {
        pushNotebookToCloudTracked(currentUser.uid, volcanoNb);
      }
    }, 900);

    return () => window.clearTimeout(timer);
  }, [notebooks, deletedCloudNotebooks, currentUser, cloudInitialLoaded, pushNotebookToCloudTracked]);

  // Auto-provision the 3 Science Infographic Notebooks ("Η Φωτοσύνθεση", "Τα Οξέα", "Οι Βάσεις")
  // ONLY for logged-in accounts that already have "Ο κύκλος του νερού" (NEVER for Guests or empty new accounts!)
  useEffect(() => {
    if (!currentUser || !hasLoadedIndexedDbRef.current || !hasCompletedInitialCloudLoadRef.current) {
      return;
    }
    const hasWaterCycle = notebooks.some((n) => {
      const norm = normalizeGreekSearchText(n.title || '');
      return norm.includes('κυκλ') && norm.includes('νερ');
    });
    if (!hasWaterCycle) {
      return;
    }
    const seedSpecs = [
      { id: PHOTOSYNTHESIS_NOTEBOOK_ID, seedKey: 'bestnotes_photosynthesis_seeded_v1' },
      { id: ACIDS_NOTEBOOK_ID, seedKey: 'bestnotes_acids_seeded_v1' },
      { id: BASES_NOTEBOOK_ID, seedKey: 'bestnotes_bases_seeded_v1' },
      { id: WEIGHT_NOTEBOOK_ID, seedKey: 'bestnotes_weight_seeded_v1' },
      { id: WATER_PHASES_NOTEBOOK_ID, seedKey: 'bestnotes_water_phases_seeded_v1' },
      { id: DAVINCI_NOTEBOOK_ID, seedKey: 'bestnotes_davinci_seeded_v1' },
      { id: EINSTEIN_NOTEBOOK_ID, seedKey: 'bestnotes_einstein_seeded_v1' },
      { id: WATER_CHEMISTRY_NOTEBOOK_ID, seedKey: 'bestnotes_water_chemistry_seeded_v1' },
      { id: WATER_PHASE_CHANGES_NOTEBOOK_ID, seedKey: 'bestnotes_water_phase_changes_seeded_v1' },
      { id: CELL_BIOLOGY_NOTEBOOK_ID, seedKey: 'bestnotes_cell_biology_seeded_v1' },
      { id: ELECTRICAL_RESISTANCE_NOTEBOOK_ID, seedKey: 'bestnotes_electrical_resistance_seeded_v1' },
      { id: ELECTRIC_CIRCUIT_NOTEBOOK_ID, seedKey: 'bestnotes_electric_circuit_seeded_v1' },
      { id: CONDUCTORS_CURRENT_NOTEBOOK_ID, seedKey: 'bestnotes_conductors_current_seeded_v1' },
    ];

    const missingSpecs = seedSpecs.filter((spec) => {
      if (allRemotePrimaryIdsRef.current.has(spec.id)) return false;
      try {
        const status = localStorage.getItem(spec.seedKey);
        if (status === 'deleted' || status === 'present') return false;
      } catch {
        // ignore
      }
      if (deletedCloudNotebooks.some((n) => n.id === spec.id)) return false;
      if (notebooks.some((n) => n.id === spec.id)) {
        try {
          localStorage.setItem(spec.seedKey, 'present');
        } catch {
          // ignore
        }
        return false;
      }
      return true;
    });

    if (missingSpecs.length === 0) return;

    const timer = window.setTimeout(async () => {
      if (currentUser && (!hasLoadedIndexedDbRef.current || !hasCompletedInitialCloudLoadRef.current)) {
        return;
      }
      const curList = notebooksRef.current;
      const wc = curList.find((n) => {
        const norm = normalizeGreekSearchText(n.title || '');
        return norm.includes('κυκλ') && norm.includes('νερ');
      });
      const defaultFolder = wc?.folder || '';
      const seedsMod = await import('./data/seeds');
      const buildersById: Record<string, (folder: string) => Notebook> = {
        [PHOTOSYNTHESIS_NOTEBOOK_ID]: seedsMod.buildPhotosynthesisNotebook,
        [ACIDS_NOTEBOOK_ID]: seedsMod.buildAcidsNotebook,
        [BASES_NOTEBOOK_ID]: seedsMod.buildBasesNotebook,
        [WEIGHT_NOTEBOOK_ID]: seedsMod.buildWeightMeasurementNotebook,
        [WATER_PHASES_NOTEBOOK_ID]: seedsMod.buildWaterPhasesNotebook,
        [DAVINCI_NOTEBOOK_ID]: () => seedsMod.buildDaVinciNotebook('Γενικά'),
        [EINSTEIN_NOTEBOOK_ID]: () => seedsMod.buildEinsteinNotebook('Γενικά'),
        [WATER_CHEMISTRY_NOTEBOOK_ID]: seedsMod.buildWaterChemistryNotebook,
        [WATER_PHASE_CHANGES_NOTEBOOK_ID]: seedsMod.buildWaterPhaseChangesNotebook,
        [CELL_BIOLOGY_NOTEBOOK_ID]: seedsMod.buildCellBiologyNotebook,
        [ELECTRICAL_RESISTANCE_NOTEBOOK_ID]: seedsMod.buildElectricalResistanceNotebook,
        [ELECTRIC_CIRCUIT_NOTEBOOK_ID]: seedsMod.buildElectricCircuitNotebook,
        [CONDUCTORS_CURRENT_NOTEBOOK_ID]: seedsMod.buildConductorsAndCurrentNotebook,
      };
      const created: Notebook[] = [];

      for (const spec of missingSpecs) {
        if (allRemotePrimaryIdsRef.current.has(spec.id)) continue;
        try {
          const status = localStorage.getItem(spec.seedKey);
          if (status === 'deleted' || status === 'present') continue;
        } catch {
          // ignore
        }
        if (curList.some((n) => n.id === spec.id)) continue;
        const builder = buildersById[spec.id];
        if (!builder) continue;
        const nb = builder(defaultFolder);
        try {
          localStorage.setItem(spec.seedKey, 'present');
        } catch {
          // ignore
        }
        created.push(nb);
      }

      if (created.length === 0) return;

      setNotebooks((prev) => {
        const fresh = created.filter((nb) => !prev.some((p) => p.id === nb.id));
        if (fresh.length === 0) return prev;
        return [...fresh, ...prev];
      });

      if (currentUser) {
        for (const nb of created) {
          pushNotebookToCloudTracked(currentUser.uid, nb);
        }
      }
    }, 950);

    return () => window.clearTimeout(timer);
  }, [notebooks, deletedCloudNotebooks, currentUser, cloudInitialLoaded, pushNotebookToCloudTracked]);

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
    async (targetNotebook?: Notebook) => {
      const nb = targetNotebook ?? activeNotebook;
      const safeTitle = (nb.title || 'Σημείωση').replace(/[\\/:*?"<>|]/g, '_').trim();
      const fileName = `${safeTitle}.pdf`;
      try {
        showToast(`📤 Προετοιμασία PDF «${fileName}» για Κοινοποίηση (AirDrop, Viber, Messenger, Goodnotes)...`);
        const blob = await exportNotebookToPdfBlob(nb, {
          activePageId: activePage.id,
          liveSimCanvas: simCanvasRef.current,
          rulersByPageId,
          isCircuitSimulating: isSimulating,
          circuitSwitchClosed: simCircuitSwitchClosed,
          circuitShowElectrons: simShowElectrons,
          circuitFlowDirection: simFlowDirection,
          circuitShowDarkWireTrack: simShowDarkWireTrack,
        });
        const pdfFile = new File([blob], fileName, {
          type: 'application/pdf',
          lastModified: Date.now(),
        });

        const nav = navigator as Navigator & {
          canShare?: (data?: ShareData) => boolean;
          share?: (data?: ShareData) => Promise<void>;
        };

        if (typeof nav.share === 'function') {
          const canShareFiles =
            typeof nav.canShare === 'function' ? nav.canShare({ files: [pdfFile] }) : true;

          if (canShareFiles) {
            try {
              // IMPORTANT: Pass ONLY `files: [pdfFile]` (without `text` or `title`)!
              // On iOS/iPadOS, mixing `files` + `text` in navigator.share creates a multi-item
              // payload (PDF + plain-text) which causes Viber's Share Extension filter to hide Viber!
              await nav.share({
                files: [pdfFile],
              });
              showToast(`✅ Κοινοποιήθηκε το «${fileName}»!`);
              return;
            } catch (shareErr: any) {
              if (shareErr?.name === 'AbortError') {
                setStatusBanner(null);
                return;
              }
              if (shareErr?.name === 'NotAllowedError') {
                // Safari/iPadOS transient user activation expired during PDF generation of a multi-page note:
                // Show 1-tap instant share modal with the already-built PDF File in memory!
                setPendingShareFile({ file: pdfFile, title: safeTitle });
                setStatusBanner(null);
                return;
              }
            }
          }
        }

        // Fallback for desktop browsers without Web Share API file support: download the PDF directly
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(url), 5000);
        showToast(`📥 Κατέβηκε το PDF «${fileName}»!`);
      } catch (err: any) {
        showToast(`❌ Σφάλμα κοινοποίησης PDF: ${err?.message || 'Άγνωστο σφάλμα'}`);
      }
    },
    [activeNotebook, showToast]
  );

  // 2-minute (120s) Google Drive PDF Auto-Sync loop (Cloud Firestore sync is handled by the 10s idle / 45s max-wait debounce + immediate lifecycle flushes)
  useEffect(() => {
    const interval = window.setInterval(() => {
      // Google Drive PDF Sync (/BestNotes):
      //    a) Incremental sync 2 minutes after editing the active note
      //    b) Scheduled automatic full sync:
      //       - Smart Schedule (-1): 08:00, 09:00, 10:00, 11:00, 12:00, 13:00, 14:00 (1h), then 16:00, 18:00, 20:00 (2h)
      //       - Fixed Interval (30/60/120/240 min)
      if (canUseGoogleDriveSyncRef.current && secondsToNextDrivePdfSyncRef.current <= 1) {
        secondsToNextDrivePdfSyncRef.current = 60;
        let isScheduledDue = false;
        let pendingSlotKey: string | null = null;

        if (driveAutoSyncIntervalMin === -1 && notebooks.length > 0) {
          const curSlot = getCurrentSmartDriveSyncSlotKey(new Date());
          if (curSlot && curSlot !== lastDriveScheduledSlotRef.current) {
            isScheduledDue = true;
            pendingSlotKey = curSlot;
          }
        } else if (driveAutoSyncIntervalMin > 0 && notebooks.length > 0) {
          const intervalMs = Math.max(15, driveAutoSyncIntervalMin) * 60 * 1000;
          isScheduledDue = Date.now() - lastDriveAutoSyncAt >= intervalMs;
        }

        if (
          (driveAccessToken || driveOfflineLinked) &&
          (hasPendingDrivePdfSyncRef.current || isScheduledDue)
        ) {
          hasPendingDrivePdfSyncRef.current = false;
          if (isScheduledDue) {
            if (pendingSlotKey) {
              lastDriveScheduledSlotRef.current = pendingSlotKey;
              try {
                localStorage.setItem('bestnotes_drive_last_slot_v1', pendingSlotKey);
              } catch {
                // ignore
              }
            }
            void performAllNotebooksDrivePdfSync(undefined, true);
          } else {
            void performDrivePdfSync(false);
          }
        }
      } else {
        secondsToNextDrivePdfSyncRef.current -= 1;
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [
    driveAccessToken,
    driveAutoSyncIntervalMin,
    lastDriveAutoSyncAt,
    notebooks.length,
    performDrivePdfSync,
    performAllNotebooksDrivePdfSync,
  ]);

  // Close any open floating popover/panel or modal (Color, Width, Layers, Shape Library, Thumbnails, Math, Settings, User Profile) when clicking/tapping anywhere outside it
  useEffect(() => {
    if (
      !showWidthPopover &&
      !showColorPopover &&
      !showFillTransPopover &&
      !showShapeLibraryPanel &&
      !showThumbnailsModal &&
      !showMathModal &&
      !showSettingsModal &&
      !showUserDropdown &&
      !showTagsPopover &&
      !openLassoOcrMenu &&
      !showPixelSizeDropdown &&
      !libraryTagEditorNbId &&
      !folderPickerNbId &&
      !shareMenuTarget
    ) {
      return;
    }

    const handleOutsidePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      // If click/tap is inside any open popover or modal panel, keep it open
      if (target.closest('[data-popover-panel]')) {
        return;
      }

      // If click/tap is on one of the popover trigger buttons, close the OTHER popovers and let the button's onClick toggle its own popover
      const triggerEl = target.closest('[data-popover-trigger]') as HTMLElement | null;
      if (triggerEl) {
        const triggerType = triggerEl.getAttribute('data-popover-trigger');
        if (triggerType !== 'width') setShowWidthPopover(false);
        if (triggerType !== 'color') setShowColorPopover(false);
        if (triggerType !== 'fill-trans') setShowFillTransPopover(false);
        if (triggerType !== 'library') setShowShapeLibraryPanel(false);
        if (triggerType !== 'thumbnails') setShowThumbnailsModal(false);
        if (triggerType !== 'math') setShowMathModal(false);
        if (triggerType !== 'settings') setShowSettingsModal(false);
        if (triggerType !== 'user') setShowUserDropdown(false);
        if (triggerType !== 'tags') setShowTagsPopover(false);
        if (triggerType !== 'lasso-ocr') setOpenLassoOcrMenu(null);
        if (triggerType !== 'pixel-size') setShowPixelSizeDropdown(false);
        if (triggerType !== 'lib-tags') setLibraryTagEditorNbId(null);
        if (triggerType !== 'lib-folder') setFolderPickerNbId(null);
        if (triggerType !== 'share-menu') setShareMenuTarget(null);
        return;
      }

      // Clicked anywhere outside -> close all open popovers/modals while preserving the last selected option
      setShowWidthPopover(false);
      setShowColorPopover(false);
      setShowFillTransPopover(false);
      setShowShapeLibraryPanel(false);
      setShowThumbnailsModal(false);
      setShowMathModal(false);
      setShowSettingsModal(false);
      setShowUserDropdown(false);
      setShowTagsPopover(false);
      setOpenLassoOcrMenu(null);
      setShowPixelSizeDropdown(false);
      setLibraryTagEditorNbId(null);
      setFolderPickerNbId(null);
      setShareMenuTarget(null);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowWidthPopover(false);
        setShowColorPopover(false);
        setShowFillTransPopover(false);
        setShowShapeLibraryPanel(false);
        setShowThumbnailsModal(false);
        setShowMathModal(false);
        setShowSettingsModal(false);
        setShowUserDropdown(false);
        setShowTagsPopover(false);
        setOpenLassoOcrMenu(null);
        setShowPixelSizeDropdown(false);
        setLibraryTagEditorNbId(null);
        setFolderPickerNbId(null);
        setShareMenuTarget(null);
        setActiveAngleEditor(null);
      }
    };

    window.addEventListener('pointerdown', handleOutsidePointerDown, true);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handleOutsidePointerDown, true);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [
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
  useEffect(() => {
    const preventNativeBrowserZoom = (e: Event) => {
      e.preventDefault();
    };

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) {
        const target = e.target as HTMLElement | null;
        if (workspaceRef.current && target && workspaceRef.current.contains(target)) {
          // Handled by workspaceRef's onWheel listener with exact focal-point math
          return;
        }
        e.preventDefault();
        const nextZoom = Math.min(10, Math.max(0.15, zoomRef.current - e.deltaY * 0.008));
        zoomRef.current = nextZoom;
        if (paperTransformElRef.current) {
          paperTransformElRef.current.style.transform = `translate3d(${panRef.current.x}px, ${panRef.current.y}px, 0) scale(${nextZoom})`;
        }
        setZoom(nextZoom);
      }
    };

    const handleNavTouchMove = (e: TouchEvent) => {
      const target = e.target as HTMLElement | null;
      if (e.touches.length > 1 && target?.closest('[data-sticky-app-nav="true"]')) {
        if (e.cancelable) e.preventDefault();
      }
    };

    const lockWindowScroll = () => {
      if (window.scrollX !== 0 || window.scrollY !== 0) {
        window.scrollTo(0, 0);
      }
      if (document.documentElement.scrollTop !== 0) {
        document.documentElement.scrollTop = 0;
      }
      if (document.body.scrollTop !== 0) {
        document.body.scrollTop = 0;
      }
    };

    window.addEventListener('gesturestart', preventNativeBrowserZoom, { passive: false });
    window.addEventListener('gesturechange', preventNativeBrowserZoom, { passive: false });
    window.addEventListener('gestureend', preventNativeBrowserZoom, { passive: false });
    window.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('touchmove', handleNavTouchMove, { passive: false });
    window.addEventListener('scroll', lockWindowScroll, { passive: true });
    window.visualViewport?.addEventListener('scroll', lockWindowScroll);
    window.visualViewport?.addEventListener('resize', lockWindowScroll);

    return () => {
      window.removeEventListener('gesturestart', preventNativeBrowserZoom);
      window.removeEventListener('gesturechange', preventNativeBrowserZoom);
      window.removeEventListener('gestureend', preventNativeBrowserZoom);
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('touchmove', handleNavTouchMove);
      window.removeEventListener('scroll', lockWindowScroll);
      window.visualViewport?.removeEventListener('scroll', lockWindowScroll);
      window.visualViewport?.removeEventListener('resize', lockWindowScroll);
    };
  }, []);

  const clonePageFast = useCallback((p: NotePage): NotePage => ({
    ...p,
    layers: (p.layers || []).map((l) => ({ ...l })),
    strokes: (p.strokes || []).map((s) => ({
      ...s,
      points: (s.points || []).map((pt) => ({ ...pt })),
      keyNodeIndices: s.keyNodeIndices ? [...s.keyNodeIndices] : undefined,
      springSupport: s.springSupport ? { ...s.springSupport } : undefined,
      rodSupport: s.rodSupport ? { ...s.rodSupport } : undefined,
      circuitBox: s.circuitBox ? { ...s.circuitBox } : undefined,
    })),
    texts: (p.texts || []).map((t) => ({
      ...t,
      spans: t.spans ? t.spans.map((sp) => ({ ...sp })) : undefined,
    })),
    images: (p.images || []).map((im) => ({
      ...im,
      clipPolygon: im.clipPolygon ? im.clipPolygon.map((cp) => ({ ...cp })) : undefined,
    })),
    tapes: (p.tapes || []).map((tp) => ({ ...tp })),
    angleMarks: p.angleMarks
      ? p.angleMarks.map((m) => ({ ...m, armA: { ...m.armA }, armB: { ...m.armB } }))
      : undefined,
    ruler: p.ruler ? { ...p.ruler } : undefined,
    springSims: p.springSims
      ? p.springSims.map((sm) => ({
          ...sm,
          graphs: sm.graphs
            ? {
                xt: sm.graphs.xt ? { ...sm.graphs.xt } : { visible: false },
                vt: sm.graphs.vt ? { ...sm.graphs.vt } : { visible: false },
                at: sm.graphs.at ? { ...sm.graphs.at } : { visible: false },
                hooke: sm.graphs.hooke ? { ...sm.graphs.hooke } : undefined,
              }
            : {
                xt: { visible: false },
                vt: { visible: false },
                at: { visible: false },
              },
          hookeMeasurements: sm.hookeMeasurements
            ? sm.hookeMeasurements.map((m) => ({ ...m }))
            : undefined,
          hookePlottedWeights: sm.hookePlottedWeights ? [...sm.hookePlottedWeights] : undefined,
        }))
      : undefined,
    forceSims: p.forceSims
      ? p.forceSims.map((fs) => ({
          ...fs,
          calcBoxPos: fs.calcBoxPos ? { ...fs.calcBoxPos } : undefined,
        }))
      : undefined,
    circuitSims: p.circuitSims
      ? p.circuitSims.map((cs) => ({
          ...cs,
          strokeIds: cs.strokeIds ? [...cs.strokeIds] : [],
          rawStrokesBackup: cs.rawStrokesBackup
            ? cs.rawStrokesBackup.map((rs) => ({
                ...rs,
                points: (rs.points || []).map((pt) => ({ ...pt })),
              }))
            : undefined,
        }))
      : undefined,
    atomSims: p.atomSims
      ? p.atomSims.map((as) => ({
          ...as,
          atoms: (as.atoms || []).map((at) => ({ ...at })),
          bonds: as.bonds ? as.bonds.map((b) => ({ ...b })) : [],
        }))
      : undefined,
    heatSims: p.heatSims
      ? p.heatSims.map((hs) => ({
          ...hs,
          objects: (hs.objects || []).map((obj) => ({
            ...obj,
            burnerState: obj.burnerState ? { ...obj.burnerState } : undefined,
            containerState: obj.containerState ? { ...obj.containerState } : undefined,
            thermometerState: obj.thermometerState ? { ...obj.thermometerState } : undefined,
            tripodState: obj.tripodState ? { ...obj.tripodState } : undefined,
          })),
          graph: hs.graph
            ? { ...hs.graph, boundContainerIds: hs.graph.boundContainerIds ? [...hs.graph.boundContainerIds] : undefined }
            : { visible: false, x: 0, y: 0, width: 260, height: 180 },
          graphs: hs.graphs
            ? hs.graphs.map((g) => ({
                ...g,
                boundContainerIds: g.boundContainerIds ? [...g.boundContainerIds] : undefined,
              }))
            : undefined,
          history: hs.history ? hs.history.slice() : [],
          elapsedSec: hs.elapsedSec ?? 0,
          ambientTemperature: hs.ambientTemperature ?? 20,
        }))
      : undefined,
    activeHeatSimId: p.activeHeatSimId,
    activeCircuitSimId: p.activeCircuitSimId,
    activeSpringSimId: p.activeSpringSimId,
    activeForceSimId: p.activeForceSimId,
    activeAtomSimId: p.activeAtomSimId,
  }), []);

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

  const isSamePageStateForUndo = useCallback((a: NotePage, b: NotePage): boolean => {
    if (a === b) return true;

    const eqVal = (x: unknown, y: unknown, depth = 0): boolean => {
      if (x === y) return true;
      if (x == null || y == null) return x == null && y == null;
      if (typeof x === 'number' && typeof y === 'number') {
        if (Number.isNaN(x) && Number.isNaN(y)) return true;
        return Math.abs(x - y) <= 0.05;
      }
      if (typeof x !== typeof y || typeof x !== 'object') return false;
      if (depth > 8) return false;
      if (Array.isArray(x)) {
        if (!Array.isArray(y) || x.length !== y.length) return false;
        for (let i = 0; i < x.length; i++) {
          if (!eqVal(x[i], y[i], depth + 1)) return false;
        }
        return true;
      }
      if (Array.isArray(y)) return false;
      const ox = x as Record<string, unknown>;
      const oy = y as Record<string, unknown>;
      const kx = Object.keys(ox);
      const ky = Object.keys(oy);
      let nonUndefX = 0;
      for (let i = 0; i < kx.length; i++) {
        const k = kx[i];
        const vx = ox[k];
        if (vx === undefined) continue;
        nonUndefX++;
        if (!eqVal(vx, oy[k], depth + 1)) return false;
      }
      let nonUndefY = 0;
      for (let i = 0; i < ky.length; i++) {
        if (oy[ky[i]] !== undefined) nonUndefY++;
      }
      return nonUndefX === nonUndefY;
    };

    if (
      a.id !== b.id ||
      a.template !== b.template ||
      (a.paperColor || '') !== (b.paperColor || '') ||
      a.orientation !== b.orientation ||
      (a.backgroundDataUrl || '') !== (b.backgroundDataUrl || '') ||
      a.strokes.length !== b.strokes.length ||
      (a.texts?.length || 0) !== (b.texts?.length || 0) ||
      (a.images?.length || 0) !== (b.images?.length || 0) ||
      (a.tapes?.length || 0) !== (b.tapes?.length || 0) ||
      (a.layers?.length || 0) !== (b.layers?.length || 0) ||
      (a.angleMarks?.length || 0) !== (b.angleMarks?.length || 0) ||
      (a.springSims?.length || 0) !== (b.springSims?.length || 0) ||
      (a.forceSims?.length || 0) !== (b.forceSims?.length || 0) ||
      (a.circuitSims?.length || 0) !== (b.circuitSims?.length || 0) ||
      (a.atomSims?.length || 0) !== (b.atomSims?.length || 0) ||
      (a.heatSims?.length || 0) !== (b.heatSims?.length || 0) ||
      a.activeHeatSimId !== b.activeHeatSimId ||
      a.activeCircuitSimId !== b.activeCircuitSimId ||
      a.activeSpringSimId !== b.activeSpringSimId ||
      a.activeForceSimId !== b.activeForceSimId ||
      a.activeAtomSimId !== b.activeAtomSimId
    ) {
      return false;
    }

    if (!eqVal(a.ruler, b.ruler)) return false;
    if (!eqVal(a.strokes, b.strokes)) return false;
    if (!eqVal(a.texts || [], b.texts || [])) return false;
    if (!eqVal(a.images || [], b.images || [])) return false;
    if (!eqVal(a.tapes || [], b.tapes || [])) return false;
    if (!eqVal(a.layers || [], b.layers || [])) return false;
    if (!eqVal(a.angleMarks || [], b.angleMarks || [])) return false;
    if (!eqVal(a.springSims || [], b.springSims || [])) return false;
    if (!eqVal(a.forceSims || [], b.forceSims || [])) return false;
    if (!eqVal(a.circuitSims || [], b.circuitSims || [])) return false;
    if (!eqVal(a.atomSims || [], b.atomSims || [])) return false;
    if (!eqVal(a.heatSims || [], b.heatSims || [])) return false;

    return true;
  }, []);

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
    (updater: (prev: NotePage) => NotePage, recordUndo = true) => {
      const liveNbId = activeNotebookLiveRef.current.id;
      const targetIdx = isDrawingRef.current
        ? (activeDrawingPageIndexRef.current ?? activePageIndexLiveRef.current)
        : activePageIndexLiveRef.current;
      if (!userEditedInSessionRef.current.has(liveNbId)) {
        userEditedInSessionRef.current.add(liveNbId);
        saveUserEditedSessionIds(userEditedInSessionRef.current);
      }
      const shouldRecordUndo = recordUndo && !suppressNextUndoRecordRef.current;
      suppressNextUndoRecordRef.current = false;

      // Compute synchronously against notebooksRef.current so pushUndoSnapshot & notebooksRef never race with React async batching!
      const baseNotebooks = notebooksRef.current;
      let didChangeAny = false;
      const nextNotebooks = baseNotebooks.map((nb) => {
        if (nb.id !== liveNbId) return nb;
        const safeIdx = Math.min(targetIdx, nb.pages.length - 1);
        const currentPage = nb.pages[safeIdx] || nb.pages[0];
        if (!currentPage) return nb;
        const preSnap = shouldRecordUndo ? clonePageFast(currentPage) : null;
        const updatedPage = updater(currentPage);
        if (updatedPage === currentPage && !preSnap) return nb;
        if (preSnap && !isSamePageStateForUndo(preSnap, updatedPage)) {
          pushUndoSnapshot(preSnap, true);
        } else if (updatedPage === currentPage) {
          return nb;
        }
        didChangeAny = true;
        const newPages = [...nb.pages];
        newPages[safeIdx] = updatedPage;
        return {
          ...nb,
          updatedAt: getMonotonicIsoTimestamp(nb.updatedAt, remoteUpdatedAtMapRef.current.get(nb.id)),
          pages: newPages,
        };
      });

      if (!didChangeAny) return;
      notebooksRef.current = nextNotebooks;
      const liveNb = nextNotebooks.find((n) => n.id === liveNbId);
      if (liveNb) activeNotebookLiveRef.current = liveNb;

      const isHighFreqSimDrag =
        !shouldRecordUndo &&
        isDrawingRef.current &&
        (draggingAtomHandleRef.current !== null ||
          draggingForceHandleRef.current !== null ||
          draggingSpringAmpHandleRef.current !== null ||
          draggingSpringGraphResizeRef.current !== null ||
          draggingSpringGraphRef.current !== null ||
          draggingSpringMassRef.current !== null);

      if (isHighFreqSimDrag) {
        if (simDragCommitRafRef.current === null) {
          simDragCommitRafRef.current = window.requestAnimationFrame(() => {
            simDragCommitRafRef.current = null;
            setNotebooks(notebooksRef.current);
            setIsDirty(true);
            setSyncStatus('dirty');
          });
        }
      } else {
        if (simDragCommitRafRef.current !== null) {
          window.cancelAnimationFrame(simDragCommitRafRef.current);
          simDragCommitRafRef.current = null;
        }
        setNotebooks(nextNotebooks);
        setIsDirty(true);
        setSyncStatus('dirty');
      }
    },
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
    (opts?: { targetNotebookId?: string; closingTab?: boolean; leavingEditor?: boolean }) => {
      const targetNbId = opts?.targetNotebookId || activeNotebookId || activeNotebook.id;
      const isTargetActive = !opts?.targetNotebookId || opts.targetNotebookId === activeNotebook.id;
      const flushedLiveHeat = isTargetActive ? heatSimLiveRef.current.flushAndPauseLiveSim() : null;

      if (isTargetActive || opts?.leavingEditor) {
        heatSimLastFrameRef.current = null;
        setIsSimulating(false);
        setIsSpringSimulating(false);
        setIsSpringPaused(true);
        springSettleAnimRef.current = null;
        setSpringSettleAnim(null);
        setSpringPhaseShiftAnim(null);
        setHookeLineAnim(null);
        forceSimAnimRef.current = null;
        setForceSimAnim(null);
        atomReactionAnimRef.current = null;
        setAtomReactionAnim(null);
        setCircuitAlignFlashStart(null);
        setCircuitProposal(null);
        setHeatStopwatchRunning(false);
        setPendulumStopwatchRunning(false);
        setShowHeatStopwatch(false);
        setShowPendulumStopwatch(false);
        if (opts?.closingTab) {
          setShowPeriodicTableModal(false);
        }
      }

      // Update notebook pages so no simulation remains `isRunning: true` or swinging in background/closed tabs
      setNotebooks((prev) => {
        let anyNbChanged = false;
        const nextNbs = prev.map((nb) => {
          if (nb.id !== targetNbId) return nb;
          let nbChanged = false;
          const nextPages = nb.pages.map((p) => {
            let pChanged = false;
            let nextHeatSims = p.heatSims;
            if (p.heatSims && p.heatSims.length > 0) {
              nextHeatSims = p.heatSims.map((hs) => {
                if (flushedLiveHeat && hs.id === flushedLiveHeat.id) {
                  pChanged = true;
                  return { ...flushedLiveHeat, isRunning: false };
                }
                if (hs.isRunning) {
                  pChanged = true;
                  return { ...hs, isRunning: false };
                }
                return hs;
              });
            }
            let nextForceSims = p.forceSims;
            if (p.forceSims && p.forceSims.some((fs) => fs.mode === 'pendulum' && !fs.isPaused)) {
              pChanged = true;
              nextForceSims = p.forceSims.map((fs) => {
                if (fs.mode === 'pendulum' && !fs.isPaused) {
                  const phys = pendulumPhysRef.current[fs.id];
                  return {
                    ...fs,
                    isPaused: true,
                    pendulumAngleRad: phys ? phys.ang : fs.pendulumAngleRad,
                  };
                }
                return fs;
              });
            }
            let nextAtomSims = p.atomSims;
            if (p.atomSims && p.atomSims.some((as) => as.isRotating !== false)) {
              pChanged = true;
              nextAtomSims = p.atomSims.map((as) =>
                as.isRotating !== false ? { ...as, isRotating: false } : as
              );
            }
            if (!pChanged) return p;
            nbChanged = true;
            return {
              ...p,
              heatSims: nextHeatSims,
              forceSims: nextForceSims,
              atomSims: nextAtomSims,
            };
          });
          if (!nbChanged) return nb;
          anyNbChanged = true;
          return { ...nb, pages: nextPages };
        });
        if (!anyNbChanged) return prev;
        notebooksRef.current = nextNbs;
        const liveCur = nextNbs.find((n) => n.id === activeNotebook.id);
        if (liveCur) activeNotebookLiveRef.current = liveCur;
        return nextNbs;
      });

      // Evict Canvas, Blur, Physics, Image, and PDF memory for the outgoing/closed notebook!
      const targetNbObj = notebooksRef.current.find((n) => n.id === targetNbId);
      if (targetNbObj) {
        const remainingOpenIds = new Set(
          openNotebookIds.filter((id) => !opts?.closingTab || id !== targetNbId)
        );
        const usedImageUrls = new Set<string>();
        if (opts?.closingTab) {
          for (const nb of notebooksRef.current) {
            if (!remainingOpenIds.has(nb.id) || nb.id === targetNbId) continue;
            for (const p of nb.pages) {
              for (const im of p.images || []) {
                if (im.dataUrl) usedImageUrls.add(im.dataUrl);
              }
            }
          }
        }

        for (const p of targetNbObj.pages) {
          const cachedRender = staticPageRenderCacheRef.current.get(p.id);
          if (cachedRender) {
            staticPageRenderCacheRef.current.delete(p.id);
          }
          overCanvasDirtyMapRef.current.delete(p.id);
          if (opts?.closingTab || targetNbId !== activeNotebook.id) {
            const stC = staticCanvasMapRef.current.get(p.id);
            if (stC && !stC.isConnected) {
              staticCanvasMapRef.current.delete(p.id);
            }
            const acC = activeCanvasMapRef.current.get(p.id);
            if (acC && !acC.isConnected) {
              activeCanvasMapRef.current.delete(p.id);
            }
            const ovC = overTextCanvasMapRef.current.get(p.id);
            if (ovC && !ovC.isConnected) {
              overTextCanvasMapRef.current.delete(p.id);
            }
          }
          if (opts?.closingTab) {
            for (const fs of p.forceSims || []) {
              delete pendulumPhysRef.current[fs.id];
            }
            for (const as of p.atomSims || []) {
              delete mol3DAutoYawRef.current[as.id];
            }
            for (const im of p.images || []) {
              if (im.dataUrl && !usedImageUrls.has(im.dataUrl)) {
                imageElementsCacheRef.current.delete(im.dataUrl);
              }
            }
          }
        }

        if (opts?.closingTab) {
          evictPdfCachesForNotebook(targetNbId, true);
        }
      }
      evictHeatSimCaches();
    },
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

  const handleUndo = useCallback(() => {
    if (circuitProposal && circuitProposal.pageId === activePage.id && circuitProposal.preProposalPageSnapshot) {
      const prop = circuitProposal;
      setCircuitProposal(null);
      proposalOverlayHitRef.current = null;
      draggingProposalCornerRef.current = null;
      const snap = clonePageFast(prop.preProposalPageSnapshot!);
      updateActivePage(
        (page) => ({
          ...page,
          strokes: snap.strokes,
          texts: snap.texts,
          circuitSims: snap.circuitSims,
          activeCircuitSimId: snap.activeCircuitSimId,
        }),
        false
      );
      setSelectedStrokeIds(prop.preProposalSelectedStrokeIds || []);
      setIsSimulating(prop.preProposalIsSimulating ?? false);
      if (typeof prop.preProposalSimCircuitSwitchClosed === 'boolean') {
        setSimCircuitSwitchClosed(prop.preProposalSimCircuitSwitchClosed);
      }
      staticPageRenderCacheRef.current.delete(activePage.id);
      queueMicrotask(() => renderStaticSceneRef.current?.());
      showToast('✕ Η πρόταση ολοκλήρωσης ακυρώθηκε.');
      return;
    }

    const stack = [...undoStackRef.current];
    if (stack.length === 0) {
      showToast('ℹ️ Δεν υπάρχει προηγούμενη ενέργεια για Αναίρεση (Undo)!');
      return;
    }

    // 1-Click Undo for a deleted page (restores the entire page at its exact original index!)
    const topEntry = stack[stack.length - 1];
    if (topEntry && topEntry.id.startsWith('__deleted_page_restore__')) {
      const restoreEntry = deletedPageRestoreMapRef.current.get(topEntry.id);
      stack.pop();
      undoStackRef.current = stack;
      setUndoStack(stack);
      if (restoreEntry) {
        flushPendingSimDragCommit();
        const liveNbId = activeNotebookLiveRef.current.id || activeNotebook.id;
        const restoredPage = clonePageFast(restoreEntry.page);
        let insertedIdx = restoreEntry.pageIndex;
        const nextNotebooks = notebooksRef.current.map((nb) => {
          if (nb.id !== liveNbId) return nb;
          const clampedIdx = Math.max(0, Math.min(restoreEntry.pageIndex, nb.pages.length));
          insertedIdx = clampedIdx;
          const newPages = [...nb.pages];
          newPages.splice(clampedIdx, 0, restoredPage);
          return {
            ...nb,
            updatedAt: getMonotonicIsoTimestamp(nb.updatedAt, remoteUpdatedAtMapRef.current.get(nb.id)),
            pages: newPages,
          };
        });
        notebooksRef.current = nextNotebooks;
        const liveNb = nextNotebooks.find((n) => n.id === liveNbId);
        if (liveNb) activeNotebookLiveRef.current = liveNb;

        // Record Redo marker so Redo can re-delete the page cleanly
        const redoKey = `__redo_delete_page__${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        deletedPageRestoreMapRef.current.set(redoKey, {
          pageIndex: insertedIdx,
          page: clonePageFast(restoredPage),
        });
        const nextR = [
          ...redoStackRef.current.slice(-(MAX_UNDO_STACK_SIZE - 1)),
          { ...clonePageFast(restoredPage), id: redoKey },
        ];
        redoStackRef.current = nextR;
        setRedoStack(nextR);

        userEditedInSessionRef.current.add(liveNbId);
        saveUserEditedSessionIds(userEditedInSessionRef.current);
        setNotebooks(nextNotebooks);
        setActivePageIndex(insertedIdx);
        activeDrawingPageIndexRef.current = insertedIdx;
        activePageIndexLiveRef.current = insertedIdx;
        setIsDirty(true);
        setSyncStatus('dirty');
        if (liveNb) {
          let newTopY = 0;
          for (let i = 0; i < insertedIdx && i < liveNb.pages.length; i++) {
            newTopY += getPageLogicalHeight(liveNb.pages[i]) + PAGE_GAP;
          }
          totalDocumentHeightRef.current = liveNb.pages.reduce(
            (acc, p, idx) => acc + getPageLogicalHeight(p) + (idx > 0 ? PAGE_GAP : 0),
            0
          );
          const targetPanY =
            insertedIdx === 0 && !isCleanProjectorMode
              ? Math.round(32 * zoomRef.current)
              : -newTopY * zoomRef.current;
          applyPaperTransformDirect(zoomRef.current, 0, targetPanY, true);
        }
        showToast(`↩️ Επαναφέρθηκε η διαγραμμένη Σελίδα #${insertedIdx + 1}!`);
        return;
      }
    }

    flushPendingSimDragCommit();
    textEditUndoRecordedForIdRef.current = null;
    suppressNextUndoRecordRef.current = false;
    const liveNbId = activeNotebookLiveRef.current.id || activeNotebook.id;
    const curNb =
      notebooksRef.current.find((n) => n.id === liveNbId) || activeNotebook;
    let prevPage: NotePage | null = null;
    let targetIdx = Math.min(
      (isDrawingRef.current ? activeDrawingPageIndexRef.current : null) ??
        activePageIndexLiveRef.current ??
        activePageIndex,
      curNb.pages.length - 1
    );
    let currentTargetPage = curNb.pages[targetIdx] || activePage;

    // Pop from stack, skipping any accidental no-op/identical snapshots so 1 click ALWAYS undoes 1 real change immediately!
    while (stack.length > 0) {
      const candidate = stack.pop()!;
      const matchedIdx = curNb.pages.findIndex((p) => p.id === candidate.id);
      const cIdx =
        matchedIdx >= 0
          ? matchedIdx
          : Math.min(
              activeDrawingPageIndexRef.current ?? activePageIndexLiveRef.current ?? activePageIndex,
              curNb.pages.length - 1
            );
      const cTarget = curNb.pages[cIdx] || activePage;
      if (!isSamePageStateForUndo(candidate, cTarget) || stack.length === 0) {
        prevPage = candidate;
        targetIdx = cIdx;
        currentTargetPage = cTarget;
        break;
      }
    }

    if (!prevPage || isSamePageStateForUndo(prevPage, currentTargetPage)) {
      undoStackRef.current = stack;
      setUndoStack(stack);
      showToast('ℹ️ Δεν υπάρχει προηγούμενη ενέργεια για Αναίρεση (Undo)!');
      return;
    }

    undoStackRef.current = stack;
    setUndoStack(stack);
    userEditedInSessionRef.current.add(liveNbId);
    saveUserEditedSessionIds(userEditedInSessionRef.current);

    const redoSnap = clonePageFast(currentTargetPage);
    const nextR = [...redoStackRef.current.slice(-(MAX_UNDO_STACK_SIZE - 1)), redoSnap];
    redoStackRef.current = nextR;
    setRedoStack(nextR);

    if (circuitProposal && circuitProposal.pageId === prevPage.id) {
      setCircuitProposal(null);
      proposalOverlayHitRef.current = null;
      draggingProposalCornerRef.current = null;
    }

    if (targetIdx !== activePageIndex) {
      activeDrawingPageIndexRef.current = targetIdx;
      activePageIndexLiveRef.current = targetIdx;
      setActivePageIndex(targetIdx);
    }
    const restoredPage = clonePageFast(prevPage);
    const nextNotebooks = notebooksRef.current.map((nb) => {
      if (nb.id !== liveNbId) return nb;
      const idxById = nb.pages.findIndex((p) => p.id === restoredPage.id);
      const safeIdx = idxById >= 0 ? idxById : Math.min(targetIdx, nb.pages.length - 1);
      const newPages = [...nb.pages];
      newPages[safeIdx] = restoredPage;
      return {
        ...nb,
        updatedAt: getMonotonicIsoTimestamp(nb.updatedAt, remoteUpdatedAtMapRef.current.get(nb.id)),
        pages: newPages,
      };
    });
    notebooksRef.current = nextNotebooks;
    const liveNb = nextNotebooks.find((n) => n.id === liveNbId);
    if (liveNb) activeNotebookLiveRef.current = liveNb;
    setNotebooks(nextNotebooks);
    setIsDirty(true);
    setSyncStatus('dirty');

    syncRuntimeSimStateToRestoredPage(restoredPage);

    const validStrokeIds = new Set(restoredPage.strokes.map((s) => s.id));
    const validImgIds = new Set((restoredPage.images || []).map((im) => im.id));
    const validTxtIds = new Set((restoredPage.texts || []).map((t) => t.id));
    setSelectedStrokeIds((prev) => prev.filter((id) => validStrokeIds.has(id)));
    setActiveNodeStrokeId((prev) => (prev && validStrokeIds.has(prev) ? prev : null));
    setSelectedImageIds((prev) => prev.filter((id) => validImgIds.has(id)));
    setSelectedImageId((prev) => (prev && validImgIds.has(prev) ? prev : null));
    setSelectedTextId((prev) => (prev && validTxtIds.has(prev) ? prev : null));
    setEditingTextId(null);
    if (
      document.activeElement instanceof HTMLTextAreaElement &&
      document.activeElement.closest('[data-text-id]')
    ) {
      document.activeElement.blur();
    }
    setSelectedLassoTextIds((prev) => prev.filter((id) => validTxtIds.has(id)));
    setImageCropMode('none');
    showToast('↩️ Αναίρεση (Undo)!');
  }, [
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
  ]);

  const handleRedo = useCallback(() => {
    const stack = [...redoStackRef.current];
    if (stack.length === 0) {
      showToast('ℹ️ Δεν υπάρχει ενέργεια για Επανάληψη (Redo)!');
      return;
    }

    // 1-Click Redo for re-deleting a previously undone page deletion
    const topRedoEntry = stack[stack.length - 1];
    if (topRedoEntry && topRedoEntry.id.startsWith('__redo_delete_page__')) {
      const redoDel = deletedPageRestoreMapRef.current.get(topRedoEntry.id);
      stack.pop();
      redoStackRef.current = stack;
      setRedoStack(stack);
      if (redoDel) {
        flushPendingSimDragCommit();
        const liveNbId = activeNotebookLiveRef.current.id || activeNotebook.id;
        const curNb = notebooksRef.current.find((n) => n.id === liveNbId) || activeNotebook;
        if (curNb.pages.length > 1) {
          const matchIdx = curNb.pages.findIndex((p) => p.id === redoDel.page.id);
          const delIdx = matchIdx >= 0 ? matchIdx : Math.min(redoDel.pageIndex, curNb.pages.length - 1);
          const pageBeingDeleted = curNb.pages[delIdx];
          const restoreKey = `__deleted_page_restore__${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
          deletedPageRestoreMapRef.current.set(restoreKey, {
            pageIndex: delIdx,
            page: clonePageFast(pageBeingDeleted),
          });
          const nextU = [
            ...undoStackRef.current.slice(-(MAX_UNDO_STACK_SIZE - 1)),
            { ...clonePageFast(pageBeingDeleted), id: restoreKey },
          ];
          undoStackRef.current = nextU;
          setUndoStack(nextU);

          const nextIdx = Math.max(0, Math.min(delIdx, curNb.pages.length - 2));
          const nextNotebooks = notebooksRef.current.map((nb) => {
            if (nb.id !== liveNbId) return nb;
            return {
              ...nb,
              updatedAt: getMonotonicIsoTimestamp(nb.updatedAt, remoteUpdatedAtMapRef.current.get(nb.id)),
              pages: nb.pages.filter((_, idx) => idx !== delIdx),
            };
          });
          notebooksRef.current = nextNotebooks;
          const liveNb = nextNotebooks.find((n) => n.id === liveNbId);
          if (liveNb) activeNotebookLiveRef.current = liveNb;
          userEditedInSessionRef.current.add(liveNbId);
          saveUserEditedSessionIds(userEditedInSessionRef.current);
          setNotebooks(nextNotebooks);
          setActivePageIndex(nextIdx);
          activeDrawingPageIndexRef.current = nextIdx;
          activePageIndexLiveRef.current = nextIdx;
          setIsDirty(true);
          setSyncStatus('dirty');
          showToast(`↪️ Επανάληψη: διαγράφηκε ξανά η Σελίδα #${delIdx + 1}`);
          return;
        }
      }
    }
    flushPendingSimDragCommit();
    textEditUndoRecordedForIdRef.current = null;
    suppressNextUndoRecordRef.current = false;
    const liveNbId = activeNotebookLiveRef.current.id || activeNotebook.id;
    const curNb =
      notebooksRef.current.find((n) => n.id === liveNbId) || activeNotebook;

    let nextPage: NotePage | null = null;
    let targetIdx = Math.min(
      (isDrawingRef.current ? activeDrawingPageIndexRef.current : null) ??
        activePageIndexLiveRef.current ??
        activePageIndex,
      curNb.pages.length - 1
    );
    let currentTargetPage = curNb.pages[targetIdx] || activePage;

    while (stack.length > 0) {
      const candidate = stack.pop()!;
      const matchedIdx = curNb.pages.findIndex((p) => p.id === candidate.id);
      const cIdx =
        matchedIdx >= 0
          ? matchedIdx
          : Math.min(
              activeDrawingPageIndexRef.current ?? activePageIndexLiveRef.current ?? activePageIndex,
              curNb.pages.length - 1
            );
      const cTarget = curNb.pages[cIdx] || activePage;
      if (!isSamePageStateForUndo(candidate, cTarget) || stack.length === 0) {
        nextPage = candidate;
        targetIdx = cIdx;
        currentTargetPage = cTarget;
        break;
      }
    }

    if (!nextPage || isSamePageStateForUndo(nextPage, currentTargetPage)) {
      redoStackRef.current = stack;
      setRedoStack(stack);
      showToast('ℹ️ Δεν υπάρχει ενέργεια για Επανάληψη (Redo)!');
      return;
    }

    redoStackRef.current = stack;
    setRedoStack(stack);
    userEditedInSessionRef.current.add(liveNbId);
    saveUserEditedSessionIds(userEditedInSessionRef.current);

    const undoSnap = clonePageFast(currentTargetPage);
    const nextU = [...undoStackRef.current.slice(-(MAX_UNDO_STACK_SIZE - 1)), undoSnap];
    undoStackRef.current = nextU;
    setUndoStack(nextU);

    if (targetIdx !== activePageIndex) {
      activeDrawingPageIndexRef.current = targetIdx;
      activePageIndexLiveRef.current = targetIdx;
      setActivePageIndex(targetIdx);
    }
    const restoredPage = clonePageFast(nextPage);
    const nextNotebooks = notebooksRef.current.map((nb) => {
      if (nb.id !== liveNbId) return nb;
      const idxById = nb.pages.findIndex((p) => p.id === restoredPage.id);
      const safeIdx = idxById >= 0 ? idxById : Math.min(targetIdx, nb.pages.length - 1);
      const newPages = [...nb.pages];
      newPages[safeIdx] = restoredPage;
      return {
        ...nb,
        updatedAt: getMonotonicIsoTimestamp(nb.updatedAt, remoteUpdatedAtMapRef.current.get(nb.id)),
        pages: newPages,
      };
    });
    notebooksRef.current = nextNotebooks;
    const liveNb = nextNotebooks.find((n) => n.id === liveNbId);
    if (liveNb) activeNotebookLiveRef.current = liveNb;
    setNotebooks(nextNotebooks);
    setIsDirty(true);
    setSyncStatus('dirty');

    syncRuntimeSimStateToRestoredPage(restoredPage);

    const validStrokeIds = new Set(restoredPage.strokes.map((s) => s.id));
    const validImgIds = new Set((restoredPage.images || []).map((im) => im.id));
    const validTxtIds = new Set((restoredPage.texts || []).map((t) => t.id));
    setSelectedStrokeIds((prev) => prev.filter((id) => validStrokeIds.has(id)));
    setActiveNodeStrokeId((prev) => (prev && validStrokeIds.has(prev) ? prev : null));
    setSelectedImageIds((prev) => prev.filter((id) => validImgIds.has(id)));
    setSelectedImageId((prev) => (prev && validImgIds.has(prev) ? prev : null));
    setSelectedTextId((prev) => (prev && validTxtIds.has(prev) ? prev : null));
    setEditingTextId(null);
    if (
      document.activeElement instanceof HTMLTextAreaElement &&
      document.activeElement.closest('[data-text-id]')
    ) {
      document.activeElement.blur();
    }
    setSelectedLassoTextIds((prev) => prev.filter((id) => validTxtIds.has(id)));
    setImageCropMode('none');
    showToast('↪️ Επανάληψη (Redo)!');
  }, [
    activeNotebook,
    activePageIndex,
    activePage,
    clonePageFast,
    flushPendingSimDragCommit,
    isSamePageStateForUndo,
    showToast,
    syncRuntimeSimStateToRestoredPage,
  ]);

  // Always-fresh refs for Undo/Redo so the global capture-phase Cmd/Ctrl+Z listener never detaches or stales
  const handleUndoRef = useRef(handleUndo);
  handleUndoRef.current = handleUndo;
  const handleRedoRef = useRef(handleRedo);
  handleRedoRef.current = handleRedo;

  useEffect(() => {
    if (viewMode !== 'editor') return;

    const isDedicatedTextEntryInput = (el: HTMLElement | null): boolean => {
      if (!el) return false;
      if (el.isContentEditable || el.closest('[contenteditable="true"]')) return true;
      if (el.tagName === 'TEXTAREA') {
        // Canvas text boxes are controlled React textareas where native browser undo breaks;
        // let our own Undo/Redo stack handle Cmd+Z inside canvas text boxes!
        if (el.closest('[data-text-id]')) return false;
        return true;
      }
      if (el.tagName === 'INPUT') {
        const type = ((el as HTMLInputElement).type || 'text').toLowerCase();
        // Only actual text-typing inputs have native undo; range/color/checkbox/radio/button must NEVER block Cmd+Z!
        return (
          type === 'text' ||
          type === 'search' ||
          type === 'email' ||
          type === 'password' ||
          type === 'number' ||
          type === 'url' ||
          type === 'tel'
        );
      }
      return false;
    };

    const onCaptureUndoRedoKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      if (showMathModal) return;

      const code = e.code || '';
      const key = (e.key || '').toLowerCase();
      const keyCode = e.keyCode || e.which || 0;

      const isUndoKey = code === 'KeyZ' || key === 'z' || key === 'ζ' || keyCode === 90;
      const isRedoYKey = code === 'KeyY' || key === 'y' || key === 'υ' || keyCode === 89;
      if (!isUndoKey && !isRedoYKey) return;

      const activeEl = (document.activeElement as HTMLElement | null) || (e.target as HTMLElement | null);
      if (isDedicatedTextEntryInput(activeEl)) return;

      e.preventDefault();
      e.stopPropagation();
      if (isRedoYKey || e.shiftKey) {
        handleRedoRef.current();
      } else {
        handleUndoRef.current();
      }
    };

    window.addEventListener('keydown', onCaptureUndoRedoKeyDown, { capture: true });
    return () => {
      window.removeEventListener('keydown', onCaptureUndoRedoKeyDown, { capture: true });
    };
  }, [viewMode, showMathModal]);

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
  const isShapeWithoutNodes = (s: StrokeObject | undefined | null): boolean => {
    if (!s) return false;
    if (s.groupId?.startsWith('math-graph-grp-')) return true;
    if (!s.isShape) return false;
    return (
      s.shapeType === 'spring' ||
      s.shapeType === 'hooked-weight' ||
      s.shapeType === 'spring-pointer' ||
      s.shapeType === 'resistor' ||
      s.shapeType === 'cuboid' ||
      s.shapeType === 'cylinder' ||
      s.shapeType === 'sphere' ||
      s.shapeType === 'pyramid' ||
      s.shapeType === 'wave-axis-y' ||
      s.shapeType === 'wave-axis-x' ||
      s.shapeType === 'wave-guide-top' ||
      s.shapeType === 'wave-guide-bottom' ||
      s.shapeType === 'bulb' ||
      s.shapeType === 'battery' ||
      s.shapeType === 'voltage-source' ||
      s.shapeType === 'incline-wedge' ||
      s.shapeType === 'incline-block' ||
      s.shapeType === 'switch' ||
      s.shapeType === 'switch-blade' ||
      s.shapeType === 'switch-knob' ||
      s.shapeType === 'fan' ||
      s.shapeType === 'fan-blade' ||
      s.shapeType === 'fan-hub' ||
      s.shapeType === 'ammeter' ||
      s.shapeType === 'ammeter-needle' ||
      s.shapeType === 'ammeter-label' ||
      s.shapeType === 'voltmeter' ||
      s.shapeType === 'voltmeter-needle' ||
      s.shapeType === 'voltmeter-label' ||
      s.shapeType === 'title-box' ||
      s.shapeType === 'shaded-cuboid' ||
      s.shapeType === 'shaded-cylinder' ||
      s.shapeType === 'shaded-sphere' ||
      s.shapeType === 'shaded-pyramid' ||
      s.shapeType === 'shaded-floor' ||
      s.shapeType === 'shaded-wedge' ||
      s.shapeType === 'shaded-arrow'
    );
  };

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
  const canDeleteStrokeNode = (s: StrokeObject | undefined | null, nodeIdx: number | undefined): boolean => {
    if (!s || nodeIdx === undefined || nodeIdx < 0) return false;
    if (s.shapeType === 'stickman' || s.shapeType === 'stickman-3d') return false;
    if (!s.isShape) {
      const kList = getValidFreehandKeyNodeIndices(s);
      const isWeldedClosed =
        s.points[0]?.twist === 999 &&
        kList.length >= 3 &&
        distance(s.points[0], s.points[s.points.length - 1]) <= 8;
      if (isWeldedClosed) {
        return kList.length > 4;
      }
      // On an open freehand line, endpoints (0 and kList.length - 1) cannot be deleted
      return kList.length > 2 && nodeIdx > 0 && nodeIdx < kList.length - 1;
    }
    if (
      s.shapeType === 'line' ||
      s.shapeType === 'arrow' ||
      s.shapeType === 'double-arrow' ||
      s.shapeType === 'sine' ||
      s.shapeType === 'cosine'
    ) {
      if (
        (s.shapeType === 'line' || s.shapeType === 'sine' || s.shapeType === 'cosine') &&
        s.points[0]?.twist === 999 &&
        s.points.length >= 3
      ) {
        const uniqueVerts = s.points.length - 1;
        return uniqueVerts > 3;
      }
      // On an open line/arrow/wave, endpoints (0 and s.points.length - 1) cannot be deleted
      return s.points.length > 2 && nodeIdx > 0 && nodeIdx < s.points.length - 1;
    }
    if (s.shapeType === 'parabola' || s.shapeType === 'hyperbola' || s.shapeType === 'arc') {
      // Only the middle curvature node (nodeIdx === 1) can be reset/deleted, never the 2 endpoints!
      return s.points.length >= 3 && nodeIdx === 1;
    }
    if (
      s.shapeType === 'rectangle' ||
      s.shapeType === 'parallelogram' ||
      s.shapeType === 'trapezoid' ||
      s.shapeType === 'triangle'
    ) {
      const uniqueVerts = s.points.length - 1;
      return uniqueVerts > 3;
    }
    if (s.shapeType === 'circle' || s.shapeType === 'ellipse') {
      return s.points.length > 3;
    }
    return false;
  };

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

  const getStrokeBounds = (s: StrokeObject) => {
    const cached = strokeBoundsCacheRef.current.get(s);
    if (
      cached &&
      cached.ptsRef === s.points &&
      cached.ptsLen === s.points.length &&
      cached.width === s.width &&
      cached.arrowStart === s.arrowStart &&
      cached.arrowEnd === s.arrowEnd &&
      cached.shapeType === s.shapeType
    ) {
      return cached.bounds;
    }
    const pts = getStrokeSamplePoints(s);
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    if (
      s.points.length >= 2 &&
      s.shapeType !== 'wave-guide-top' &&
      s.shapeType !== 'wave-guide-bottom' &&
      s.shapeType !== 'wave-axis-x' &&
      s.shapeType !== 'wave-axis-y'
    ) {
      for (let i = 1; i < s.points.length; i++) {
        const pA = s.points[i - 1];
        const pB = s.points[i];
        const cubicCtrl = getCubicSegmentControlPoints(pA, pB);
        if (cubicCtrl) {
          for (const t of [0.2, 0.35, 0.5, 0.65, 0.8]) {
            const u = 1 - t;
            const bx =
              u * u * u * pA.x +
              3 * u * u * t * cubicCtrl.cp1x +
              3 * u * t * t * cubicCtrl.cp2x +
              t * t * t * pB.x;
            const by =
              u * u * u * pA.y +
              3 * u * u * t * cubicCtrl.cp1y +
              3 * u * t * t * cubicCtrl.cp2y +
              t * t * t * pB.y;
            if (bx < minX) minX = bx;
            if (by < minY) minY = by;
            if (bx > maxX) maxX = bx;
            if (by > maxY) maxY = by;
          }
        } else if (pB.cx !== undefined && pB.cy !== undefined) {
          for (const t of [0.25, 0.5, 0.75]) {
            const u = 1 - t;
            const qx = u * u * pA.x + 2 * u * t * pB.cx + t * t * pB.x;
            const qy = u * u * pA.y + 2 * u * t * pB.cy + t * t * pB.y;
            if (qx < minX) minX = qx;
            if (qy < minY) minY = qy;
            if (qx > maxX) maxX = qx;
            if (qy > maxY) maxY = qy;
          }
        }
      }
    }
    if (
      (s.arrowStart || s.arrowEnd || s.shapeType === 'arrow' || s.shapeType === 'double-arrow') &&
      s.points.length >= 2
    ) {
      const headLen = Math.max(8.5, s.width * 3.1);
      const spread = Math.PI / 6;
      if (s.arrowStart || s.shapeType === 'double-arrow') {
        const first = s.points[0];
        const second = s.points[Math.min(s.points.length - 1, 1)];
        const ang = Math.atan2(first.y - second.y, first.x - second.x);
        for (const sgn of [-1, 1]) {
          const wx = first.x - headLen * Math.cos(ang + sgn * spread);
          const wy = first.y - headLen * Math.sin(ang + sgn * spread);
          if (wx < minX) minX = wx;
          if (wy < minY) minY = wy;
          if (wx > maxX) maxX = wx;
          if (wy > maxY) maxY = wy;
        }
      }
      if (s.arrowEnd || s.shapeType === 'arrow' || s.shapeType === 'double-arrow') {
        const last = s.points[s.points.length - 1];
        const prev = s.points[Math.max(0, s.points.length - 2)];
        const ang = Math.atan2(last.y - prev.y, last.x - prev.x);
        for (const sgn of [-1, 1]) {
          const wx = last.x - headLen * Math.cos(ang + sgn * spread);
          const wy = last.y - headLen * Math.sin(ang + sgn * spread);
          if (wx < minX) minX = wx;
          if (wy < minY) minY = wy;
          if (wx > maxX) maxX = wx;
          if (wy > maxY) maxY = wy;
        }
      }
    }
    const bounds = { minX, minY, maxX, maxY };
    strokeBoundsCacheRef.current.set(s, {
      ptsRef: s.points,
      ptsLen: s.points.length,
      width: s.width,
      arrowStart: s.arrowStart,
      arrowEnd: s.arrowEnd,
      shapeType: s.shapeType,
      bounds,
    });
    return bounds;
  };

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
    (
      t: TextObject
    ): {
      minX: number;
      minY: number;
      maxX: number;
      maxY: number;
      cx: number;
      cy: number;
      width: number;
      height: number;
    } => {
      const domEl = document.querySelector(`[data-text-id="${t.id}"]`) as HTMLElement | null;
      if (domEl) {
        const domRect = domEl.getBoundingClientRect();
        const scaleX =
          domRect.width > 0.5 && domEl.offsetWidth > 0 ? domEl.offsetWidth / domRect.width : 1;
        const scaleY =
          domRect.height > 0.5 && domEl.offsetHeight > 0 ? domEl.offsetHeight / domRect.height : 1;
        const contentEl =
          (domEl.querySelector('[data-text-content="true"]') as HTMLElement | null) || domEl;
        try {
          const range = document.createRange();
          range.selectNodeContents(contentEl);
          const rRect = range.getBoundingClientRect();
          if (rRect.width > 0.5 && rRect.height > 0.5 && domRect.width > 0.5) {
            let minX = t.x + (rRect.left - domRect.left) * scaleX;
            let maxX = t.x + (rRect.right - domRect.left) * scaleX;
            let minY = t.y + (rRect.top - domRect.top) * scaleY;
            let maxY = t.y + (rRect.bottom - domRect.top) * scaleY;
            // Refine single-line plain text vertical & horizontal ink bounds via 2D Canvas TextMetrics
            if (!t.isMath && !t.chemRawInput && t.text && !t.text.includes('\n')) {
              const trimmed = t.text.trim();
              if (trimmed.length > 0) {
                const mCanvas =
                  textMeasureCanvasRef.current ||
                  (textMeasureCanvasRef.current = document.createElement('canvas'));
                const mCtx = mCanvas.getContext('2d');
                if (mCtx) {
                  const cs = window.getComputedStyle(contentEl);
                  mCtx.font = cs.font || `${t.bold ? 700 : 500} ${t.fontSize}px sans-serif`;
                  const m = mCtx.measureText(trimmed);
                  if (
                    typeof m.fontBoundingBoxAscent === 'number' &&
                    typeof m.fontBoundingBoxDescent === 'number' &&
                    typeof m.actualBoundingBoxAscent === 'number' &&
                    typeof m.actualBoundingBoxDescent === 'number' &&
                    m.actualBoundingBoxAscent > 0
                  ) {
                    const lineH = maxY - minY;
                    const fontBoxH = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent;
                    const baselineY = minY + (lineH - fontBoxH) / 2 + m.fontBoundingBoxAscent;
                    const inkMinY = baselineY - m.actualBoundingBoxAscent;
                    const inkMaxY = baselineY + m.actualBoundingBoxDescent;
                    if (inkMaxY > inkMinY + 2) {
                      minY = inkMinY;
                      maxY = inkMaxY;
                    }
                  }
                }
              }
            }
            const width = Math.max(4, maxX - minX);
            const height = Math.max(4, maxY - minY);
            return {
              minX,
              minY,
              maxX,
              maxY,
              cx: (minX + maxX) / 2,
              cy: (minY + maxY) / 2,
              width,
              height,
            };
          }
        } catch {
          // fallback below
        }
        const boxW = domEl.offsetWidth || t.boxWidth || 80;
        const boxH = domEl.offsetHeight || t.boxHeight || 36;
        return {
          minX: t.x,
          minY: t.y,
          maxX: t.x + boxW,
          maxY: t.y + boxH,
          cx: t.x + boxW / 2,
          cy: t.y + boxH / 2,
          width: boxW,
          height: boxH,
        };
      }
      const fallbackW =
        t.boxWidth ||
        (t.groupId?.startsWith('math-graph-grp-')
          ? 36
          : Math.max(28, (t.text || ' ').length * t.fontSize * 0.6 + 24));
      const fallbackH =
        t.boxHeight ||
        (t.groupId?.startsWith('math-graph-grp-') ? 24 : Math.max(24, t.fontSize * 1.35 + 12));
      return {
        minX: t.x,
        minY: t.y,
        maxX: t.x + fallbackW,
        maxY: t.y + fallbackH,
        cx: t.x + fallbackW / 2,
        cy: t.y + fallbackH / 2,
        width: fallbackW,
        height: fallbackH,
      };
    },
    []
  );

  // Checks if a screen point (clientX, clientY) lands directly on rendered letters/glyphs of a text box DOM element
  // (using Range.getClientRects() per text node so empty space inside a multi-line text box is ignored!)
  const isClientPointOnTextElementGlyphs = useCallback(
    (clientX: number, clientY: number, domEl: HTMLElement | null, tolPx = 6): boolean => {
      if (!domEl) return false;
      const domRect = domEl.getBoundingClientRect();
      if (domRect.width < 0.5 || domRect.height < 0.5) return false;
      if (
        clientX < domRect.left - tolPx ||
        clientX > domRect.right + tolPx ||
        clientY < domRect.top - tolPx ||
        clientY > domRect.bottom + tolPx
      ) {
        return false;
      }
      try {
        const walker = document.createTreeWalker(domEl, NodeFilter.SHOW_TEXT);
        const range = document.createRange();
        let foundAnyRect = false;
        let node = walker.nextNode();
        while (node) {
          const parentEl = node.parentElement;
          if (
            parentEl &&
            !parentEl.closest('[data-text-drag]') &&
            parentEl.tagName !== 'TEXTAREA' &&
            (node.textContent || '').replace(/[\s\u200B]+/g, '').length > 0
          ) {
            range.selectNodeContents(node);
            const rects = range.getClientRects();
            for (let i = 0; i < rects.length; i++) {
              const r = rects[i];
              if (r.width < 0.5 || r.height < 0.5) continue;
              foundAnyRect = true;
              if (
                clientX >= r.left - tolPx &&
                clientX <= r.right + tolPx &&
                clientY >= r.top - tolPx &&
                clientY <= r.bottom + tolPx
              ) {
                return true;
              }
            }
          }
          node = walker.nextNode();
        }
        if (foundAnyRect) {
          return false;
        }
      } catch {
        // fallback below
      }
      return true;
    },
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
  const resolveWaveAxesDiagram = useCallback((page: NotePage, candidateIds: string[]) => {
    if (!candidateIds || candidateIds.length === 0) return null;
    const candSet = new Set(candidateIds);
    const matchedStroke = page.strokes.find(
      (s) =>
        candSet.has(s.id) &&
        !s.groupId?.startsWith('math-graph-grp-') &&
        (s.groupId?.startsWith('wave-axes-') ||
          s.shapeType === 'wave-axis-y' ||
          s.shapeType === 'wave-axis-x' ||
          s.shapeType === 'wave-guide-top' ||
          s.shapeType === 'wave-guide-bottom')
    );
    if (!matchedStroke || !matchedStroke.groupId || matchedStroke.groupId.startsWith('math-graph-grp-')) {
      return null;
    }
    const grpId = matchedStroke.groupId;
    const members = page.strokes.filter((s) => s.groupId === grpId);
    const axisY = members.find((s) => s.shapeType === 'wave-axis-y');
    const axisX = members.find((s) => s.shapeType === 'wave-axis-x');
    const guideTop = members.find((s) => s.shapeType === 'wave-guide-top');
    const guideBottom = members.find((s) => s.shapeType === 'wave-guide-bottom');
    if (!axisY || (!guideTop && !guideBottom)) return null;

    const pBot = axisY.points[0];
    const pTop = axisY.points[axisY.points.length - 1];
    const vx = pBot.x - pTop.x;
    const vy = pBot.y - pTop.y;
    const axisLen = Math.hypot(vx, vy) || 1;
    const ux = vx / axisLen;
    const uy = vy / axisLen;
    const nx = -uy;
    const ny = ux;
    const pOrig = axisX
      ? axisX.points[0]
      : { x: (pTop.x + pBot.x) / 2, y: (pTop.y + pBot.y) / 2 };
    const tMid = (pOrig.x - pTop.x) * ux + (pOrig.y - pTop.y) * uy;

    const gtStart = guideTop ? guideTop.points[0] : pTop;
    const gtEnd = guideTop ? guideTop.points[guideTop.points.length - 1] : pTop;
    const gtMid = { x: (gtStart.x + gtEnd.x) / 2, y: (gtStart.y + gtEnd.y) / 2 };
    const tTop = (gtStart.x - pTop.x) * ux + (gtStart.y - pTop.y) * uy;

    const gbStart = guideBottom ? guideBottom.points[0] : pBot;
    const gbEnd = guideBottom ? guideBottom.points[guideBottom.points.length - 1] : pBot;
    const gbMid = { x: (gbStart.x + gbEnd.x) / 2, y: (gbStart.y + gbEnd.y) / 2 };
    const tBot = (gbStart.x - pTop.x) * ux + (gbStart.y - pTop.y) * uy;

    const topIndepHandle = { x: gtMid.x, y: gtMid.y };
    const botIndepHandle = { x: gbMid.x, y: gbMid.y };
    const topSymHandle = { x: gtEnd.x + nx * 22, y: gtEnd.y + ny * 22 };
    const botSymHandle = { x: gbEnd.x + nx * 22, y: gbEnd.y + ny * 22 };
    const parallelHandle = {
      x: (gtStart.x + gbStart.x) / 2 - nx * 24,
      y: (gtStart.y + gbStart.y) / 2 - ny * 24,
    };

    return {
      groupId: grpId,
      memberIds: members.map((m) => m.id),
      axisY,
      axisX,
      guideTop,
      guideBottom,
      pTop,
      pBot,
      pOrig,
      axisLen,
      ux,
      uy,
      nx,
      ny,
      tMid,
      tTop,
      tBot,
      topIndepHandle,
      botIndepHandle,
      topSymHandle,
      botSymHandle,
      parallelHandle,
    };
  }, []);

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
  const resolveMathGraphDiagram = useCallback((page: NotePage, candidateIds: string[]) => {
    if (!candidateIds || candidateIds.length === 0) return null;
    const candSet = new Set(candidateIds);
    const matchedStroke = page.strokes.find(
      (s) => candSet.has(s.id) && s.groupId?.startsWith('math-graph-grp-')
    );
    if (!matchedStroke || !matchedStroke.groupId) return null;
    const grpId = matchedStroke.groupId;
    const members = page.strokes.filter((s) => s.groupId === grpId);
    const axisX = members.find((s) => s.id.endsWith('-axx'));
    const axisY = members.find((s) => s.id.endsWith('-axy'));
    if (!axisX || !axisY || axisX.points.length < 2 || axisY.points.length < 2) return null;

    const originX = axisY.points[0].x;
    const originY = axisX.points[0].y;
    const curveAndGuides = members.filter(
      (s) => s.id.includes('-crv-') || s.id.includes('-gd-')
    );
    if (curveAndGuides.length === 0) return null;

    let cMinX = Infinity,
      cMaxX = -Infinity,
      cMinY = Infinity,
      cMaxY = -Infinity;
    for (const st of curveAndGuides) {
      for (const p of st.points) {
        if (p.x < cMinX) cMinX = p.x;
        if (p.x > cMaxX) cMaxX = p.x;
        if (p.y < cMinY) cMinY = p.y;
        if (p.y > cMaxY) cMaxY = p.y;
      }
    }
    if (!Number.isFinite(cMinX) || !Number.isFinite(cMinY)) return null;

    const hasLeftSpan = originX - cMinX >= 18;
    const hasRightSpan = cMaxX - originX >= 18;
    const hasTopPeak = originY - cMinY >= 16;
    const hasBotPeak = cMaxY - originY >= 18;

    const grpTexts = (page.texts || []).filter((t) => t.groupId === grpId);
    const lyTxt = grpTexts.find((t) => t.id.endsWith('-ly'));
    const lxTxt = grpTexts.find((t) => t.id.endsWith('-lx'));
    const hasBlueGuides = members.some((s) => s.id.includes('-gd-'));
    const isOrthonormalXY =
      !hasBlueGuides &&
      (!lyTxt || lyTxt.text.trim().toLowerCase() === 'y') &&
      (!lxTxt || lxTxt.text.trim().toLowerCase() === 'x');

    const topHandle =
      !isOrthonormalXY && hasTopPeak
        ? {
            x: hasLeftSpan ? (cMinX + originX) / 2 : (originX + cMaxX) / 2,
            y: cMinY,
          }
        : null;
    const botHandle =
      !isOrthonormalXY && hasBotPeak
        ? {
            x: hasLeftSpan ? (cMinX + originX) / 2 : (originX + cMaxX) / 2,
            y: cMaxY,
          }
        : null;
    const leftHandle =
      !isOrthonormalXY && hasLeftSpan
        ? {
            x: cMinX,
            y: (cMinY + cMaxY) / 2,
          }
        : null;
    const rightHandle =
      !isOrthonormalXY && hasRightSpan
        ? {
            x: cMaxX,
            y: (cMinY + cMaxY) / 2,
          }
        : null;
    const symCornerHandle = {
      x: hasLeftSpan ? cMinX - 22 : cMaxX + 22,
      y: cMinY,
    };

    const guideStroke = members.find((s) => s.id.includes('-gd-'));
    const curveStroke = members.find((s) => s.id.includes('-crv-'));
    const handleColor = guideStroke?.color || curveStroke?.color || '#2563eb';

    return {
      groupId: grpId,
      memberIds: members.map((m) => m.id),
      members,
      originX,
      originY,
      cMinX,
      cMaxX,
      cMinY,
      cMaxY,
      isOrthonormalXY,
      topHandle,
      botHandle,
      leftHandle,
      rightHandle,
      symCornerHandle,
      handleColor,
    };
  }, []);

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
  const isReadyMadeSimComponent = (strokes: StrokeObject[], page?: NotePage | null): boolean => {
    if (!strokes || strokes.length === 0) return false;
    return strokes.some((s) => {
      // 1. Circuit Component shapes & stencils (bulb, battery, switch, fan, meters, resistor)
      if (
        s.shapeType === 'bulb' ||
        s.shapeType === 'lightbulb' ||
        s.shapeType === 'battery' ||
        s.shapeType === 'voltage-source' ||
        s.shapeType === 'resistor' ||
        s.shapeType === 'switch' ||
        s.shapeType === 'switch-knob' ||
        s.shapeType === 'switch-blade' ||
        s.shapeType === 'fan' ||
        s.shapeType === 'fan-blade' ||
        s.shapeType === 'ammeter' ||
        s.shapeType === 'voltmeter'
      ) {
        return true;
      }
      // 2. Physics & Stencil shapes (Axes, Waves, Inclined Plane)
      if (
        s.shapeType === 'wave-axis-x' ||
        s.shapeType === 'wave-axis-y' ||
        s.shapeType === 'wave-guide-top' ||
        s.shapeType === 'wave-guide-bottom' ||
        s.shapeType === 'inclined-plane' ||
        s.shapeType === 'axes' ||
        s.shapeType === 'axis-x' ||
        s.shapeType === 'axis-y'
      ) {
        return true;
      }
      // 3. Springs & Weights
      if (
        s.shapeType === 'spring' ||
        s.shapeType === 'hooked-weight' ||
        s.shapeType === 'spring-pointer' ||
        Boolean(s.attachedToWeightId) ||
        Boolean(s.attachedToSpringId)
      ) {
        return true;
      }
      // 4. Group ID patterns for simulation stencils
      if (
        s.groupId &&
        (s.groupId.startsWith('switch-grp-') ||
          s.groupId.startsWith('fan-grp-') ||
          s.groupId.startsWith('ammeter-grp-') ||
          s.groupId.startsWith('voltmeter-grp-') ||
          s.groupId.startsWith('wave-axes-grp-') ||
          s.groupId.startsWith('incline-grp-') ||
          s.groupId.startsWith('math-graph-grp-') ||
          s.groupId.startsWith('atom-') ||
          s.groupId.startsWith('reaction-'))
      ) {
        return true;
      }
      // 5. Force / Pendulum Sims
      if (
        page?.forceSims?.some(
          (fs) =>
            fs.primaryStrokeId === s.id ||
            fs.secondaryStrokeId === s.id ||
            fs.supportStrokeId === s.id
        )
      ) {
        return true;
      }
      return false;
    });
  };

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

  const setGravityInitialSpeed = useCallback((speedMs: number) => {
    const curPage =
      activeNotebookLiveRef.current.pages[activePageIndexLiveRef.current] ||
      activeNotebookLiveRef.current.pages[0];
    const pH = curPage ? getPageLogicalHeight(curPage) : 1123;
    const vPx = Math.max(0, speedMs) * 60; // GRAVITY_PX_PER_M = 60
    const arrowIds = new Set<string>();

    for (const b of gravityBodiesRef.current) {
      if (b.pinned) continue;
      let ux = 1;
      let uy = 0;
      const curMag = Math.hypot(b.initVx, b.initVy);
      if (curMag > 1e-3) {
        ux = b.initVx / curMag;
        uy = b.initVy / curMag;
      } else if (b.v0ArrowStrokeId && curPage) {
        const arr = curPage.strokes.find((st) => st.id === b.v0ArrowStrokeId);
        if (arr && arr.points.length >= 2) {
          const tail = arr.arrowStart && !arr.arrowEnd ? arr.points[arr.points.length - 1] : arr.points[0];
          const tip = arr.arrowStart && !arr.arrowEnd ? arr.points[0] : arr.points[arr.points.length - 1];
          const adx = tip.x - tail.x;
          const ady = tip.y - tail.y;
          const alen = Math.hypot(adx, ady);
          if (alen > 1) {
            ux = adx / alen;
            uy = ady / alen;
          }
        }
      }
      b.initVx = ux * vPx;
      b.initVy = uy * vPx;
      b.vx = b.initVx;
      b.vy = b.initVy;
      if (b.v0ArrowStrokeId) {
        arrowIds.add(b.v0ArrowStrokeId);
      }
    }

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

    // Brief 560ms double-pulse flash on both the u₀ label and the user's drawn arrow (0 RAF once done!)
    if (gravityV0FlashRafRef.current) {
      window.cancelAnimationFrame(gravityV0FlashRafRef.current);
      gravityV0FlashRafRef.current = 0;
    }
    gravityV0FlashArrowIdsRef.current = arrowIds;
    const startTs = performance.now();
    const DURATION_MS = 560;
    const stepFlash = (now: number) => {
      const t = (now - startTs) / DURATION_MS;
      if (t >= 1) {
        gravityV0FlashIntensityRef.current = 0;
        gravityV0FlashArrowIdsRef.current.clear();
        gravityV0FlashRafRef.current = 0;
        if (curPage) staticPageRenderCacheRef.current.delete(curPage.id);
        renderStaticSceneRef.current();
        return;
      }
      gravityV0FlashIntensityRef.current = Math.abs(Math.sin(t * Math.PI * 2));
      if (curPage) staticPageRenderCacheRef.current.delete(curPage.id);
      renderStaticSceneRef.current();
      gravityV0FlashRafRef.current = window.requestAnimationFrame(stepFlash);
    };
    gravityV0FlashRafRef.current = window.requestAnimationFrame(stepFlash);
  }, []);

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
  useEffect(() => {
    if (!isGravityRunning || !showSimulationPanel || simActiveCategory !== 'gravity') return;
    let rafId = 0;
    let cancelled = false;
    let lastTs = performance.now();
    let lastUiTs = 0;

    void loadGravityEngine().then((gravityEng) => {
      if (cancelled) return;
      lastTs = performance.now();
      const tick = (now: number) => {
        const dtSec = Math.min(0.033, Math.max(0.001, (now - lastTs) / 1000));
        lastTs = now;
        const curPage =
          activeNotebookLiveRef.current.pages[activePageIndexLiveRef.current] ||
          activeNotebookLiveRef.current.pages[0];
        const pW = curPage ? getPageLogicalWidth(curPage) : 794;
        const pH = curPage ? getPageLogicalHeight(curPage) : 1123;

        gravityEng.stepGravityScene(
          gravityBodiesRef.current,
          gravitySegmentsRef.current,
          gravityConfigRef.current,
          dtSec,
          pW,
          pH
        );

        const offsets = gravityOffsetsRef.current;
        offsets.clear();
        for (const b of gravityBodiesRef.current) {
          if (!b.pinned) {
            const dx = b.cx - b.initCx;
            const dy = b.cy - b.initCy;
            const dAngle =
              b.shapeKind === 'box' ? (b.angle ?? b.initAngle ?? 0) - (b.initAngle ?? 0) : 0;
            offsets.set(b.strokeId, {
              dx,
              dy,
              dAngle,
              pivotX: b.initCx,
              pivotY: b.initCy,
            });
            if (b.pushers && b.pushers.length > 0) {
              for (const p of b.pushers) {
                offsets.set(p.strokeId, { dx, dy });
              }
            }
          }
        }

        renderStaticSceneRef.current();

        if (now - lastUiTs >= 70) {
          lastUiTs = now;
          setGravityEnergyStats(
            gravityEng.computeGravityEnergyStats(
              gravityBodiesRef.current,
              gravitySegmentsRef.current,
              gravityConfigRef.current,
              pH
            )
          );
        }

        rafId = window.requestAnimationFrame(tick);
      };

      rafId = window.requestAnimationFrame(tick);
    });
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    };
  }, [isGravityRunning, showSimulationPanel, simActiveCategory]);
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
    (
      nextZoom: number,
      nextPanX: number,
      nextPanY: number,
      commitReactState = false,
      keepActivePage = false
    ) => {
      const minZoomAllowed = isMultiPageSpreadEnabledRef.current ? 0.12 : 0.2;
      const clampedZoom = Math.min(10, Math.max(minZoomAllowed, nextZoom));
      const wsWidth = workspaceRef.current?.clientWidth || window.innerWidth || 980;
      const wsHeight = workspaceRef.current?.clientHeight || window.innerHeight || 820;
      const cols = getMultiPageSpreadCols(
        clampedZoom,
        isMultiPageSpreadEnabledRef.current,
        activeNotebook.pages.length
      );
      const prevCols = prevSpreadColsRef.current;
      const crossedGridZoomThreshold = cols !== prevCols;
      if (crossedGridZoomThreshold) {
        prevSpreadColsRef.current = cols;
        const targetPageIdx = Math.max(
          0,
          Math.min(activeNotebook.pages.length - 1, activeDrawingPageIndexRef.current)
        );
        nextPanX = 0;
        nextPanY = -getPageTopOffset(targetPageIdx, clampedZoom) * clampedZoom + 12;
        keepActivePage = true;
        if (pinchStateRef.current?.active) {
          const st = pinchStateRef.current;
          st.initialZoom = clampedZoom;
          st.initialPanX = 0;
          st.initialPanY = nextPanY;
          st.initialDist = Math.max(10, st.lastDist);
          st.startMidX = st.lastMidX;
          st.startMidY = st.lastMidY;
          st.paperOffsetX = 0;
          st.paperOffsetY = (st.lastMidY - nextPanY) / clampedZoom;
        }
      }
      const logicalDocW = cols * pageWidth + (cols - 1) * PAGE_GAP;
      const scaledW = clampedZoom * logicalDocW;
      // Allow smooth horizontal focal-point pan when zoomed in wider than the viewport; keep centered (0) when fit-to-width
      const maxPanX = scaledW > wsWidth ? (scaledW - wsWidth) / 2 + 64 : 0;
      const clampedPanX = maxPanX > 0 ? Math.max(-maxPanX, Math.min(maxPanX, nextPanX)) : 0;

      // Clamp vertical pan leaving a small strip at the top (~32px) for the page header buttons (+ Πριν, Αντίγραφο, Διαγραφή)
      // and at the bottom (~42px) for "+ Σελίδα Μετά", without allowing empty scrolling beyond them
      const topHeaderAllowance = isCleanProjectorMode ? 0 : Math.round(32 * clampedZoom);
      const bottomFooterAllowance = isCleanProjectorMode ? 0 : Math.round(42 * clampedZoom);
      const effectiveDocH = computeTotalDocumentHeight(clampedZoom);
      totalDocumentHeightRef.current = effectiveDocH;
      const scaledDocH = clampedZoom * effectiveDocH;
      const maxPanY = topHeaderAllowance;
      const minPanY = Math.min(maxPanY, wsHeight - scaledDocH - bottomFooterAllowance);
      const clampedPanY = Math.max(minPanY, Math.min(maxPanY, nextPanY));

      const prevPanY = panRef.current.y;
      const didScrollVertically = Math.abs(clampedPanY - prevPanY) > 0.5;
      const attemptedVerticalScroll = Math.abs(nextPanY - prevPanY) > 0.5 || didScrollVertically;
      zoomRef.current = clampedZoom;
      panRef.current = { x: clampedPanX, y: clampedPanY };
      if (paperTransformElRef.current) {
        paperTransformElRef.current.style.transform = `translate3d(${clampedPanX}px, ${clampedPanY}px, 0) scale(${clampedZoom})`;
      }
      if (!isTvReceiverModeRef.current && liveTvSenderRef.current) {
        const senderBaseZ = isFullBleedWidth ? wsWidth / Math.max(200, pageWidth) : 1;
        liveTvSenderRef.current.sendViewport({
          z: clampedZoom,
          baseZ: senderBaseZ,
          px: clampedPanX,
          py: clampedPanY,
          w: wsWidth,
          h: wsHeight,
          pIdx: activePageIndex,
          pW: pageWidth,
        });
      }
      // Update the active text floating toolbar's inverse-zoom scale & edge shift directly on its leaf DOM node
      // (avoids mutating an inherited CSS variable on paperTransformElRef, preventing WebKit full-subtree style recalculations at 120Hz!)
      const barEl = activeTextFloatingBarRef.current;
      if (barEl) {
        const invZ = 1 / Math.max(0.25, clampedZoom);
        const txtX = Number(barEl.getAttribute('data-txt-x') || 0);
        const pW = Number(barEl.getAttribute('data-page-w') || pageWidth || 920);
        const placeBelow = barEl.getAttribute('data-place-below') === '1';
        const estBarW = 475 * invZ;
        let shiftX = 0;
        if (txtX + estBarW > pW - 8) {
          shiftX = (pW - 8) - (txtX + estBarW);
        }
        if (txtX + shiftX < 8) {
          shiftX = 8 - txtX;
        }
        const gapPx = Math.max(2, Math.round(8 * invZ));
        if (placeBelow) {
          barEl.style.top = `calc(100% + ${gapPx}px)`;
        } else {
          barEl.style.bottom = `calc(100% + ${gapPx}px)`;
        }
        barEl.style.left = '0px';
        barEl.style.transformOrigin = placeBelow ? '0% 0%' : '0% 100%';
        barEl.style.transform = `${
          shiftX ? `translateX(${Math.round(shiftX)}px)` : 'translateX(0px)'
        } scale(${invZ})`;
      }

      // Detect when the bottom edge of the LAST page enters or leaves the visible viewport in O(1) time
      // so "+ Σελίδα Μετά" fades in without triggering React re-renders on intermediate page boundaries!
      const lastBottomScreenY = 8 + clampedPanY + totalDocumentHeightRef.current * clampedZoom;
      const isAnyBottomVisible = lastBottomScreenY <= wsHeight + 36 && lastBottomScreenY >= 60;
      const bottomVisibilityChanged = isAnyBottomVisible !== anyPageBottomVisibleRef.current;
      if (bottomVisibilityChanged) {
        anyPageBottomVisibleRef.current = isAnyBottomVisible;
        if (isAnyBottomVisible) {
          triggerPageControlsVisibility();
        }
      }

      const isTouchGestureActive = Boolean(
        pinchStateRef.current?.active || outsidePanDragRef.current?.active
      );
      const isActiveScrollOrMomentum =
        isTouchGestureActive || scrollMomentumRafRef.current !== null;

      // Update activePageIndex live as the user scrolls across pages so the virtualized 5-page canvas window
      // shifts on long PDFs while avoiding synchronous React re-renders across adjacent pages mid-swipe!
      if (!keepActivePage && didScrollVertically && activeNotebook.pages.length > 1) {
        const docFocusY = (-clampedPanY + wsHeight * 0.5) / clampedZoom;
        let accumY = 0;
        let bestIdx = 0;
        if (cols <= 1) {
          for (let i = 0; i < activeNotebook.pages.length; i++) {
            const pH = getPageLogicalHeight(activeNotebook.pages[i]);
            if (docFocusY >= accumY && docFocusY <= accumY + pH + PAGE_GAP) {
              bestIdx = i;
              break;
            }
            if (docFocusY > accumY + pH + PAGE_GAP) {
              bestIdx = i;
            }
            accumY += pH + PAGE_GAP;
          }
        } else {
          const numRows = Math.ceil(activeNotebook.pages.length / cols);
          let bestRow = 0;
          for (let r = 0; r < numRows; r++) {
            let rowMaxH = 0;
            for (let c = 0; c < cols; c++) {
              const idx = r * cols + c;
              if (idx < activeNotebook.pages.length) {
                rowMaxH = Math.max(rowMaxH, getPageLogicalHeight(activeNotebook.pages[idx]));
              }
            }
            if (docFocusY >= accumY && docFocusY <= accumY + rowMaxH + PAGE_GAP) {
              bestRow = r;
              break;
            }
            if (docFocusY > accumY + rowMaxH + PAGE_GAP) {
              bestRow = r;
            }
            accumY += rowMaxH + PAGE_GAP;
          }
          const colOffset = activeDrawingPageIndexRef.current % cols;
          bestIdx = Math.min(activeNotebook.pages.length - 1, bestRow * cols + colOffset);
        }
        activeDrawingPageIndexRef.current = bestIdx;
        if (
          bestIdx !== activePageIndex &&
          (!isActiveScrollOrMomentum || Math.abs(bestIdx - activePageIndex) >= 2)
        ) {
          setActivePageIndex(bestIdx);
        }
      }

      // Scroll-Spy: Automatically highlight the closest visible circuit in the dashboard
      // and load its exact switch state, flow direction & settings as the user scrolls!
      if (!keepActivePage && didScrollVertically && simScrollAnimRef.current === null) {
        checkScrollSpyActiveCircuitRef.current?.(clampedPanY, clampedZoom, wsHeight);
      }

      if (attemptedVerticalScroll) {
        triggerPageControlsVisibility();
      }
      if (debouncedTransformCommitRef.current !== null) {
        window.clearTimeout(debouncedTransformCommitRef.current);
        debouncedTransformCommitRef.current = null;
      }
      if (commitReactState || bottomVisibilityChanged || crossedGridZoomThreshold) {
        setZoom(clampedZoom);
        setPan({ x: clampedPanX, y: clampedPanY });
      } else if (!isTouchGestureActive) {
        debouncedTransformCommitRef.current = window.setTimeout(() => {
          debouncedTransformCommitRef.current = null;
          setZoom(zoomRef.current);
          setPan({ ...panRef.current });
          if (!keepActivePage) {
            syncActivePageFromPanYRef.current?.(panRef.current.y);
          }
        }, 120);
      }
    },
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
  useEffect(() => {
    if (viewMode !== 'editor') {
      lastObservedNotebookIdRef.current = null;
      return;
    }
    const ws = workspaceRef.current;
    if (!ws) return;

    const syncResponsivePageWidth = (forceFit = false) => {
      const wsWidth = ws.clientWidth || window.innerWidth;
      if (wsWidth <= 0) return;
      const pW = Math.max(200, pageWidth);
      const horizMargin = Math.min(28, Math.max(8, Math.round(wsWidth * 0.02)));
      // Cap initial auto-fit at 140% (1.4) so wide screens don't over-magnify pages to ~179% on open
      const fitWidthZoom = Math.min(1.4, Math.max(0.2, (wsWidth - horizMargin) / pW));

      const prevWsW = lastObservedWsWidthRef.current;
      const prevNbId = lastObservedNotebookIdRef.current;
      const didWsWidthChange = prevWsW !== null && Math.abs(wsWidth - prevWsW) >= 4;
      const didNotebookChange = prevNbId !== activeNotebook.id;
      lastObservedWsWidthRef.current = wsWidth;
      lastObservedNotebookIdRef.current = activeNotebook.id;

      const curZoom = zoomRef.current;
      if (forceFit || didNotebookChange || prevWsW === null) {
        if (Math.abs(fitWidthZoom - curZoom) > 0.002 || panRef.current.y === 0) {
          const topAllow = isCleanProjectorMode ? 0 : Math.round(32 * fitWidthZoom);
          const nextPanY =
            panRef.current.y >= 0
              ? topAllow
              : curZoom > 0.05
              ? panRef.current.y * (fitWidthZoom / curZoom)
              : panRef.current.y;
          applyPaperTransformDirect(fitWidthZoom, 0, nextPanY, true);
        }
      } else if (didWsWidthChange && prevWsW > 0) {
        // Scale zoom proportionally when the browser window itself is widened/narrowed
        const scaledZoom = Math.min(3.5, Math.max(0.2, curZoom * (wsWidth / prevWsW)));
        const nextPanY = curZoom > 0.05 ? panRef.current.y * (scaledZoom / curZoom) : panRef.current.y;
        applyPaperTransformDirect(scaledZoom, 0, nextPanY, true);
      }
    };

    syncResponsivePageWidth(false);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => {
        syncResponsivePageWidth(false);
      });
      ro.observe(ws);
    }

    const onWinResize = () => syncResponsivePageWidth(false);
    window.addEventListener('resize', onWinResize);

    return () => {
      if (ro) ro.disconnect();
      window.removeEventListener('resize', onWinResize);
    };
  }, [viewMode, activeNotebook.id, pageWidth, isCleanProjectorMode, applyPaperTransformDirect]);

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
    (panY: number) => {
      const wsHeight = workspaceRef.current?.clientHeight || 820;
      const curZoom = zoomRef.current;
      const cols = getMultiPageSpreadCols(
        curZoom,
        isMultiPageSpreadEnabledRef.current,
        activeNotebook.pages.length
      );
      const docFocusY = (-panY + wsHeight * 0.5) / Math.max(0.05, curZoom);
      let accumY = 0;
      let bestIdx = 0;
      if (cols <= 1) {
        for (let i = 0; i < activeNotebook.pages.length; i++) {
          const p = activeNotebook.pages[i];
          const pH = getPageLogicalHeight(p);
          if (docFocusY >= accumY && docFocusY <= accumY + pH + PAGE_GAP) {
            bestIdx = i;
            break;
          }
          if (docFocusY > accumY + pH + PAGE_GAP) {
            bestIdx = i;
          }
          accumY += pH + PAGE_GAP;
        }
      } else {
        const numRows = Math.ceil(activeNotebook.pages.length / cols);
        let bestRow = 0;
        for (let r = 0; r < numRows; r++) {
          let rowMaxH = 0;
          for (let c = 0; c < cols; c++) {
            const idx = r * cols + c;
            if (idx < activeNotebook.pages.length) {
              rowMaxH = Math.max(rowMaxH, getPageLogicalHeight(activeNotebook.pages[idx]));
            }
          }
          if (docFocusY >= accumY && docFocusY <= accumY + rowMaxH + PAGE_GAP) {
            bestRow = r;
            break;
          }
          if (docFocusY > accumY + rowMaxH + PAGE_GAP) {
            bestRow = r;
          }
          accumY += rowMaxH + PAGE_GAP;
        }
        const colOffset = activeDrawingPageIndexRef.current % cols;
        bestIdx = Math.min(activeNotebook.pages.length - 1, bestRow * cols + colOffset);
      }
      activeDrawingPageIndexRef.current = bestIdx;
      if (bestIdx !== activePageIndex) {
        setActivePageIndex(bestIdx);
      }
    },
    [activeNotebook.pages, activePageIndex, getMultiPageSpreadCols]
  );
  syncActivePageFromPanYRef.current = syncActivePageFromPanY;

  const insertPageAtIndex = useCallback(
    (insertIdx: number) => {
      if (!checkPageLimitOrOpenModal(activeNotebook, 1)) return;
      const clampedIdx = Math.max(0, Math.min(activeNotebook.pages.length, insertIdx));
      const refPage = activeNotebook.pages[Math.min(clampedIdx, activeNotebook.pages.length - 1)] || activePage;
      const newPage: NotePage = {
        id: `page-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: `Σελίδα ${clampedIdx + 1}`,
        template: refPage.backgroundDataUrl ? 'blank' : refPage.template,
        paperColor: refPage.backgroundDataUrl ? undefined : refPage.paperColor,
        orientation: refPage.orientation || 'portrait',
        layers: [
          { id: 'layer-1', name: 'Σημειώσεις & Σχήματα', visible: true, locked: false, opacity: 1 },
          { id: 'layer-2', name: 'Λύσεις / Προσθήκες', visible: true, locked: false, opacity: 1 },
        ],
        strokes: [],
        texts: [],
        images: [],
        tapes: [],
      };

      let newTopY = 0;
      for (let i = 0; i < clampedIdx && i < activeNotebook.pages.length; i++) {
        const p = activeNotebook.pages[i];
        newTopY += getPageLogicalHeight(p) + PAGE_GAP;
      }

      let nextTotalH = 0;
      const previewPages = [...activeNotebook.pages];
      previewPages.splice(clampedIdx, 0, newPage);
      previewPages.forEach((p, idx) => {
        nextTotalH += getPageLogicalHeight(p) + (idx > 0 ? PAGE_GAP : 0);
      });
      totalDocumentHeightRef.current = nextTotalH;

      userEditedInSessionRef.current.add(activeNotebook.id);
      setNotebooks((prev) =>
        prev.map((nb) => {
          if (nb.id !== activeNotebook.id) return nb;
          const nextPages = [...nb.pages];
          nextPages.splice(clampedIdx, 0, newPage);
          return { ...nb, updatedAt: new Date().toISOString(), pages: nextPages };
        })
      );
      setActivePageIndex(clampedIdx);
      activeDrawingPageIndexRef.current = clampedIdx;
      const targetPanY =
        clampedIdx === 0 && !isCleanProjectorMode
          ? Math.round(32 * zoomRef.current)
          : -newTopY * zoomRef.current;
      applyPaperTransformDirect(zoomRef.current, 0, targetPanY, true);
      showToast(
        clampedIdx === 0
          ? '📄 Προστέθηκε Νέα Σελίδα στην αρχή του εγγράφου!'
          : clampedIdx === activeNotebook.pages.length
          ? '📄 Προστέθηκε Νέα Σελίδα στο τέλος του εγγράφου!'
          : `📄 Προστέθηκε Νέα Σελίδα στη μέση (Θέση #${clampedIdx + 1})!`
      );
    },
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
    (sourceIdx: number) => {
      const srcPage = activeNotebook.pages[sourceIdx];
      if (!srcPage) return;
      const approxPageBytes =
        (srcPage.backgroundDataUrl?.length || 0) +
        (srcPage.images || []).reduce((acc, im) => acc + (im.dataUrl?.length || 0), 0);
      if (!checkPageLimitOrOpenModal(activeNotebook, 1, approxPageBytes)) return;
      const cloned: NotePage = {
        ...clonePageFast(srcPage),
        id: `page-dup-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: `${srcPage.title} (Αντίγραφο)`,
      };
      const insertIdx = sourceIdx + 1;
      let newTopY = 0;
      for (let i = 0; i < insertIdx && i < activeNotebook.pages.length; i++) {
        const p = activeNotebook.pages[i];
        newTopY += getPageLogicalHeight(p) + PAGE_GAP;
      }
      let nextTotalH = 0;
      const previewPages = [...activeNotebook.pages];
      previewPages.splice(insertIdx, 0, cloned);
      previewPages.forEach((p, idx) => {
        nextTotalH += getPageLogicalHeight(p) + (idx > 0 ? PAGE_GAP : 0);
      });
      totalDocumentHeightRef.current = nextTotalH;

      userEditedInSessionRef.current.add(activeNotebook.id);
      setNotebooks((prev) =>
        prev.map((nb) => {
          if (nb.id !== activeNotebook.id) return nb;
          const nextPages = [...nb.pages];
          nextPages.splice(insertIdx, 0, cloned);
          return { ...nb, updatedAt: new Date().toISOString(), pages: nextPages };
        })
      );
      setActivePageIndex(insertIdx);
      activeDrawingPageIndexRef.current = insertIdx;
      applyPaperTransformDirect(zoomRef.current, 0, -newTopY * zoomRef.current, true);
      showToast(`📑 Διπλασιάστηκε η Σελίδα #${sourceIdx + 1} στη θέση #${insertIdx + 1}!`);
    },
    [activeNotebook, clonePageFast, applyPaperTransformDirect, showToast, checkPageLimitOrOpenModal]
  );

  const confirmDeletePageAtIndex = useCallback(
    (targetIdx: number) => {
      setPendingDeletePage(null);
      const liveNbId = activeNotebookLiveRef.current.id || activeNotebook.id;
      const curNb = notebooksRef.current.find((n) => n.id === liveNbId) || activeNotebook;
      const deletedPage = curNb.pages[targetIdx];
      if (!deletedPage) return;
      const deletedPageId = deletedPage.id;

      // Always pause any running simulations before clearing/deleting a page
      setIsSimulating(false);
      setIsSpringPaused(true);
      heatSimLiveRef.current?.pauseHeatingAndSim?.();

      if (curNb.pages.length <= 1) {
        // Ensure 1-click Undo restores the cleared single page completely
        suppressNextUndoRecordRef.current = false;
        updateActivePage(
          (page) => ({
            ...page,
            backgroundDataUrl: undefined,
            customWidth: undefined,
            customHeight: undefined,
            strokes: [],
            texts: [],
            images: [],
            tapes: [],
            angleMarks: [],
            heatSims: [],
            springSims: [],
            circuitSims: [],
            forceSims: [],
            atomSims: [],
            activeHeatSimId: undefined,
            activeSpringSimId: undefined,
            activeCircuitSimId: undefined,
            activeForceSimId: undefined,
            activeAtomSimId: undefined,
          }),
          true
        );
        showToast('🧹 Καθαρίστηκε η Σελίδα #1 — πάτησε Undo (↩) για άμεση επαναφορά!');
        return;
      }

      // Prune stale in-page snapshots belonging to the deleted page, then push a full page-restore Undo entry!
      if (deletedPageId) {
        undoStackRef.current = undoStackRef.current.filter((p) => p.id !== deletedPageId);
      }
      const restoreKey = `__deleted_page_restore__${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const clonedDeletedPage = clonePageFast(deletedPage);
      deletedPageRestoreMapRef.current.set(restoreKey, {
        pageIndex: targetIdx,
        page: clonedDeletedPage,
      });
      const nextUndoStack = [
        ...undoStackRef.current.slice(-(MAX_UNDO_STACK_SIZE - 1)),
        { ...clonedDeletedPage, id: restoreKey },
      ];
      undoStackRef.current = nextUndoStack;
      setUndoStack(nextUndoStack);
      redoStackRef.current = [];
      setRedoStack([]);

      const nextIdx = Math.max(0, Math.min(targetIdx, curNb.pages.length - 2));
      let newTopY = 0;
      const remainingPages = curNb.pages.filter((_, i) => i !== targetIdx);
      for (let i = 0; i < nextIdx && i < remainingPages.length; i++) {
        const p = remainingPages[i];
        newTopY += getPageLogicalHeight(p) + PAGE_GAP;
      }
      totalDocumentHeightRef.current = remainingPages.reduce(
        (acc, p, idx) => acc + getPageLogicalHeight(p) + (idx > 0 ? PAGE_GAP : 0),
        0
      );

      userEditedInSessionRef.current.add(liveNbId);
      saveUserEditedSessionIds(userEditedInSessionRef.current);
      const nextNotebooks = notebooksRef.current.map((nb) => {
        if (nb.id !== liveNbId) return nb;
        return {
          ...nb,
          updatedAt: getMonotonicIsoTimestamp(nb.updatedAt, remoteUpdatedAtMapRef.current.get(nb.id)),
          pages: nb.pages.filter((_, idx) => idx !== targetIdx),
        };
      });
      notebooksRef.current = nextNotebooks;
      const updatedNb = nextNotebooks.find((n) => n.id === liveNbId);
      if (updatedNb) activeNotebookLiveRef.current = updatedNb;
      setNotebooks(nextNotebooks);
      setIsDirty(true);
      setSyncStatus('dirty');

      setActivePageIndex(nextIdx);
      activeDrawingPageIndexRef.current = nextIdx;
      activePageIndexLiveRef.current = nextIdx;
      const targetPanY =
        nextIdx === 0 && !isCleanProjectorMode
          ? Math.round(32 * zoomRef.current)
          : -newTopY * zoomRef.current;
      applyPaperTransformDirect(zoomRef.current, 0, targetPanY, true);
      showToast(`🗑️ Διαγράφηκε η Σελίδα #${targetIdx + 1} — πάτησε Undo (↩) για επαναφορά!`);
    },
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
    (initialVelocityPxPerMs: number) => {
      cancelScrollMomentum();
      let vy = Math.max(-12.5, Math.min(12.5, initialVelocityPxPerMs));
      if (Math.abs(vy) < 0.13) {
        setPan({ ...panRef.current });
        syncActivePageFromPanY(panRef.current.y);
        return;
      }

      let lastFrameTime = performance.now();
      const step = (now: number) => {
        const dt = Math.max(4, Math.min(34, now - lastFrameTime));
        lastFrameTime = now;

        const wsHeight = workspaceRef.current?.clientHeight || 820;
        const scaledDocHeight = totalDocumentHeightRef.current * zoomRef.current;
        const maxPanY = isCleanProjectorMode ? 0 : Math.round(32 * zoomRef.current);
        const bottomFooterAllowance = isCleanProjectorMode ? 0 : Math.round(42 * zoomRef.current);
        const minPanY = Math.min(maxPanY, wsHeight - scaledDocHeight - bottomFooterAllowance);

        let nextPanY = panRef.current.y + vy * dt;

        // Natural iPadOS-grade exponential friction (0.966 per 60Hz frame, smoothly scaled for 120Hz ProMotion)
        vy *= Math.pow(0.966, dt / 16.67);

        // Hard stop at document top/bottom boundaries so fast flicks never leave empty screen space
        if (nextPanY >= maxPanY) {
          nextPanY = maxPanY;
          vy = 0;
        } else if (nextPanY <= minPanY) {
          nextPanY = minPanY;
          vy = 0;
        }

        applyPaperTransformDirect(zoomRef.current, panRef.current.x, nextPanY, false);

        if (Math.abs(vy) > 0.03) {
          scrollMomentumRafRef.current = window.requestAnimationFrame(step);
        } else {
          scrollMomentumRafRef.current = null;
          setPan({ ...panRef.current });
          syncActivePageFromPanY(panRef.current.y);
        }
      };

      scrollMomentumRafRef.current = window.requestAnimationFrame(step);
    },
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
    (direction: 'left' | 'right', targetPageIndex?: number) => {
      if (typeof targetPageIndex === 'number') {
        activeDrawingPageIndexRef.current = targetPageIndex;
        setActivePageIndex(targetPageIndex);
      }
      const pageToRotate =
        typeof targetPageIndex === 'number'
          ? activeNotebook.pages[targetPageIndex] || activePage
          : activePage;
      const oldW = getPageLogicalWidth(pageToRotate);
      const oldH = getPageLogicalHeight(pageToRotate);
      const nextOrientation: 'portrait' | 'landscape' =
        pageToRotate.orientation === 'landscape' ? 'portrait' : 'landscape';

      const mapPt = (x: number, y: number) =>
        direction === 'right' ? { x: oldH - y, y: x } : { x: y, y: oldW - x };

      updateActivePage((page) => ({
        ...page,
        orientation: nextOrientation,
        customWidth: page.customHeight,
        customHeight: page.customWidth,
        rotation: (((page.rotation || 0) + (direction === 'right' ? 90 : 270)) % 360),
        strokes: page.strokes.map((s) => ({
          ...s,
          points: s.points.map((p) => {
            const np = mapPt(p.x, p.y);
            const nc = p.cx !== undefined && p.cy !== undefined ? mapPt(p.cx, p.cy) : null;
            return {
              ...p,
              x: np.x,
              y: np.y,
              cx: nc ? nc.x : undefined,
              cy: nc ? nc.y : undefined,
            };
          }),
        })),
        images: (page.images || []).map((im) => {
          const center = mapPt(im.x + im.width / 2, im.y + im.height / 2);
          return {
            ...im,
            x: center.x - im.height / 2,
            y: center.y - im.width / 2,
            width: im.height,
            height: im.width,
            clipPolygon: im.clipPolygon?.map((cp) =>
              direction === 'right' ? { x: im.height - cp.y, y: cp.x } : { x: cp.y, y: im.width - cp.x }
            ),
          };
        }),
        texts: (page.texts || []).map((t) => {
          const nt = mapPt(t.x, t.y);
          return { ...t, x: nt.x, y: nt.y };
        }),
        tapes: (page.tapes || []).map((tp) => {
          const p1 = mapPt(tp.x1, tp.y1);
          const p2 = mapPt(tp.x2, tp.y2);
          return { ...tp, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y };
        }),
      }));

      applyPaperTransformDirect(zoomRef.current, 0, panRef.current.y, true);
      showToast(
        direction === 'right'
          ? `↻ Περιστροφή σελίδας +90° (${nextOrientation === 'landscape' ? 'Landscape' : 'Portrait'})`
          : `↺ Περιστροφή σελίδας -90° (${nextOrientation === 'landscape' ? 'Landscape' : 'Portrait'})`
      );
    },
    [activeNotebook.pages, activePage, updateActivePage, applyPaperTransformDirect, showToast]
  );

  // CUT / COPY / PASTE (Supports internal strokes/groups/images/text AND external photos/screenshots from Clipboard!)
  const handleCopySelected = useCallback(() => {
    // 0. Heat & Thermodynamics simulation apparatus selection
    const selHeatObjects = heatSim.getSelectedObjects ? heatSim.getSelectedObjects() : [];
    if (selHeatObjects.length > 0) {
      internalClipboardRef.current = {
        strokes: [],
        heatObjects: heatSim.handleCopy(),
        wasCut: false,
      };
      hasExternalFocusSinceInternalCopyRef.current = false;
      try {
        void navigator.clipboard?.writeText?.('__EXPLAINBOARDS_INTERNAL__')?.catch(() => {});
      } catch {}
      const label =
        selHeatObjects.length === 1
          ? selHeatObjects[0].type === 'thermometer'
            ? 'θερμομέτρου'
            : selHeatObjects[0].type === 'beaker'
            ? 'ποτηριού ζέσεως'
            : selHeatObjects[0].type === 'flask'
            ? 'κωνικής φιάλης'
            : selHeatObjects[0].type === 'burner'
            ? 'λυχνίας Bunsen'
            : selHeatObjects[0].type === 'tripod'
            ? 'τρίποδα'
            : selHeatObjects[0].type === 'wide-basin'
            ? 'υδατόλουτρου'
            : 'αντικειμένου εργαστηρίου'
          : `${selHeatObjects.length} αντικειμένων εργαστηρίου`;
      showToast(`📋 Αντιγράφηκε (${label}) στο πρόχειρο! (Cmd+C)`);
      return;
    }

    const baseIds =
      selectedStrokeIds.length > 0
        ? selectedStrokeIds
        : activeNodeStrokeId
        ? [activeNodeStrokeId]
        : [];
    const effectiveImgIds =
      selectedImageIds.length > 0 ? selectedImageIds : selectedImageId ? [selectedImageId] : [];
    const baseSet = new Set(baseIds);
    const imgSet = new Set(effectiveImgIds);
    const lassoTxtSet = new Set(selectedLassoTextIds);
    const groupIds = new Set<string>();
    for (const s of activePage.strokes) {
      if (baseSet.has(s.id) && s.groupId) groupIds.add(s.groupId);
    }
    for (const im of activePage.images || []) {
      if (imgSet.has(im.id) && im.groupId) groupIds.add(im.groupId);
    }
    for (const t of activePage.texts || []) {
      if (lassoTxtSet.has(t.id) && t.groupId) groupIds.add(t.groupId);
    }
    const selStrokes = activePage.strokes.filter(
      (s) => baseSet.has(s.id) || (s.groupId && groupIds.has(s.groupId))
    );
    const selImgs = (activePage.images || []).filter(
      (im) => imgSet.has(im.id) || (im.groupId && groupIds.has(im.groupId))
    );
    const selTexts = (activePage.texts || []).filter(
      (t) =>
        lassoTxtSet.has(t.id) ||
        (t.groupId && !t.groupId.startsWith('math-graph-grp-') && groupIds.has(t.groupId))
    );
    const selImg = selImgs[0];
    const selTxt = selectedTextId ? (activePage.texts || []).find((t) => t.id === selectedTextId) : undefined;
    if (selStrokes.length === 0 && selImgs.length === 0 && !selTxt && selTexts.length === 0) {
      showToast('ℹ️ Επίλεξε πρώτα σχήμα, εικόνα ή κείμενο με το Lasso για Copy (Ctrl+C)!');
      return;
    }
    internalClipboardRef.current = {
      strokes: structuredClone(selStrokes),
      image: selImg ? structuredClone(selImg) : undefined,
      images: selImgs.length > 0 ? structuredClone(selImgs) : undefined,
      text: selTxt ? structuredClone(selTxt) : undefined,
      texts: selTexts.length > 0 ? structuredClone(selTexts) : undefined,
      wasCut: false,
    };
    hasExternalFocusSinceInternalCopyRef.current = false;
    try {
      void navigator.clipboard?.writeText?.('__EXPLAINBOARDS_INTERNAL__')?.catch(() => {});
    } catch {
      // ignore
    }
    showToast('📋 Αντιγράφηκε (Copy — Ctrl+C) στο πρόχειρο!');
  }, [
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
  ]);

  const handleCutSelected = useCallback(() => {
    // 0. Heat & Thermodynamics simulation apparatus selection
    const selHeatObjects = heatSim.getSelectedObjects ? heatSim.getSelectedObjects() : [];
    if (selHeatObjects.length > 0) {
      internalClipboardRef.current = {
        strokes: [],
        heatObjects: heatSim.handleCut(),
        wasCut: true,
      };
      hasExternalFocusSinceInternalCopyRef.current = false;
      try {
        void navigator.clipboard?.writeText?.('__EXPLAINBOARDS_INTERNAL__')?.catch(() => {});
      } catch {}
      const label =
        selHeatObjects.length === 1
          ? selHeatObjects[0].type === 'thermometer'
            ? 'θερμομέτρου'
            : selHeatObjects[0].type === 'beaker'
            ? 'ποτηριού ζέσεως'
            : selHeatObjects[0].type === 'flask'
            ? 'κωνικής φιάλης'
            : selHeatObjects[0].type === 'burner'
            ? 'λυχνίας Bunsen'
            : selHeatObjects[0].type === 'tripod'
            ? 'τρίποδα'
            : selHeatObjects[0].type === 'wide-basin'
            ? 'υδατόλουτρου'
            : 'αντικειμένου εργαστηρίου'
          : `${selHeatObjects.length} αντικειμένων εργαστηρίου`;
      showToast(`✂️ Αποκόπηκε (${label})! (Cmd+X)`);
      return;
    }

    const baseIds =
      selectedStrokeIds.length > 0
        ? selectedStrokeIds
        : activeNodeStrokeId
        ? [activeNodeStrokeId]
        : [];
    const effectiveImgIds =
      selectedImageIds.length > 0 ? selectedImageIds : selectedImageId ? [selectedImageId] : [];
    const baseSet = new Set(baseIds);
    const imgSet = new Set(effectiveImgIds);
    const lassoTxtSet = new Set(selectedLassoTextIds);
    const groupIds = new Set<string>();
    for (const s of activePage.strokes) {
      if (baseSet.has(s.id) && s.groupId) groupIds.add(s.groupId);
    }
    for (const im of activePage.images || []) {
      if (imgSet.has(im.id) && im.groupId) groupIds.add(im.groupId);
    }
    for (const t of activePage.texts || []) {
      if (lassoTxtSet.has(t.id) && t.groupId) groupIds.add(t.groupId);
    }
    const selStrokes = activePage.strokes.filter(
      (s) => baseSet.has(s.id) || (s.groupId && groupIds.has(s.groupId))
    );
    const selImgs = (activePage.images || []).filter(
      (im) => imgSet.has(im.id) || (im.groupId && groupIds.has(im.groupId))
    );
    const selTexts = (activePage.texts || []).filter(
      (t) =>
        lassoTxtSet.has(t.id) ||
        (t.groupId && !t.groupId.startsWith('math-graph-grp-') && groupIds.has(t.groupId))
    );
    const selImg = selImgs[0];
    const selTxt = selectedTextId ? (activePage.texts || []).find((t) => t.id === selectedTextId) : undefined;
    if (selStrokes.length === 0 && selImgs.length === 0 && !selTxt && selTexts.length === 0) {
      showToast('ℹ️ Επίλεξε πρώτα σχήμα, εικόνα ή κείμενο με το Lasso για Cut (Ctrl+X)!');
      return;
    }
    internalClipboardRef.current = {
      strokes: structuredClone(selStrokes),
      image: selImg ? structuredClone(selImg) : undefined,
      images: selImgs.length > 0 ? structuredClone(selImgs) : undefined,
      text: selTxt ? structuredClone(selTxt) : undefined,
      texts: selTexts.length > 0 ? structuredClone(selTexts) : undefined,
      wasCut: true,
    };
    hasExternalFocusSinceInternalCopyRef.current = false;
    try {
      void navigator.clipboard?.writeText?.('__EXPLAINBOARDS_INTERNAL__')?.catch(() => {});
    } catch {
      // ignore
    }
    const targetStrokeIdSet = new Set(selStrokes.map((s) => s.id));
    const targetImgIdSet = new Set(selImgs.map((im) => im.id));
    const targetTextIdSet = new Set(selTexts.map((t) => t.id));
    if (selectedTextId) targetTextIdSet.add(selectedTextId);
    updateActivePage((page) => ({
      ...page,
      strokes: page.strokes.filter((s) => !targetStrokeIdSet.has(s.id)),
      images: (page.images || []).filter((im) => !targetImgIdSet.has(im.id)),
      texts: (page.texts || []).filter((t) => !targetTextIdSet.has(t.id)),
    }));
    setSelectedStrokeIds([]);
    setSelectedLassoTextIds([]);
    setActiveNodeStrokeId(null);
    setSelectedImageId(null);
    setSelectedImageIds([]);
    setSelectedTextId(null);
    setImageCropMode('none');
    showToast('✂️ Αποκόπηκε (Cut) — Επίλεξε Layer και πάτησε Paste για επικόλληση!');
  }, [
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
  ]);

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
    (op: BooleanShapeOp) => {
      if (selectedStrokeIds.length < 2) {
        showToast('ℹ️ Επίλεξε τουλάχιστον 2 κλειστά σχήματα με το Lasso!');
        return;
      }
      const selectedSet = new Set(selectedStrokeIds);
      const targetStrokes = activePage.strokes.filter(
        (s) => selectedSet.has(s.id) && isClosedBooleanShape(s)
      );
      if (targetStrokes.length < 2) {
        showToast('ℹ️ Χρειάζονται τουλάχιστον 2 κλειστά σχήματα (π.χ. ορθογώνιο & κύκλος)!');
        return;
      }
      const baseZ = Math.max(...targetStrokes.map((s) => s.zOrder ?? 0), getNextPageZOrder(activePage));
      const resultStrokes = applyBooleanShapeOp(targetStrokes, op, baseZ);
      if (resultStrokes.length === 0) {
        showToast(
          op === 'intersect'
            ? 'ℹ️ Τα επιλεγμένα σχήματα δεν έχουν κοινό τμήμα!'
            : 'ℹ️ Δεν προέκυψε νέο σχήμα από αυτή την πράξη.'
        );
        return;
      }
      const removedIds = new Set(targetStrokes.map((s) => s.id));
      // Guarantee Undo ALWAYS records the pre-boolean state even if a prior selection gesture set suppressNextUndoRecordRef
      suppressNextUndoRecordRef.current = false;
      updateActivePage(
        (page) => ({
          ...page,
          strokes: [...page.strokes.filter((s) => !removedIds.has(s.id)), ...resultStrokes],
        }),
        true
      );
      setSelectedStrokeIds(resultStrokes.map((s) => s.id));
      const labels: Record<BooleanShapeOp, string> = {
        union: 'Ένωση (εξωτερικό περίγραμμα)',
        intersect: 'Τομή (κοινό μέρος)',
        subtract: 'Αφαίρεση σχήματος',
        exclude: 'Εκτός Τομής',
        divide: `Τεμαχισμός σε ${resultStrokes.length} ανεξάρτητα κομμάτια`,
      };
      showToast(`✨ ${labels[op]}!`);
    },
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
    (dataUrl: string, customToast?: string) => {
      const img = new Image();
      if (dataUrl.startsWith('http') || dataUrl.startsWith('/')) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => {
        const rawNatW = Math.max(1, img.naturalWidth || img.width || 360);
        const rawNatH = Math.max(1, img.naturalHeight || img.height || 260);

        // Automatically auto-trim transparent padding and compress large clipboard/uploaded images
        // Preserve pure SVG vector assets as-is so they stay infinitely sharp at any zoom/resize!
        let finalDataUrl = dataUrl;
        let natW = rawNatW;
        let natH = rawNatH;
        const isSvgVector =
          /\.svg(\?|$)/i.test(dataUrl) || dataUrl.startsWith('data:image/svg+xml');
        // Keep built-in library assets (/sketches/, /mind_maps/, /vectors_stem/) as lightweight relative URLs (~30 bytes)
        // instead of re-encoding them into 120–300 KB base64 PNGs inside the notebook JSON!
        const isBuiltInStaticAsset = dataUrl.startsWith('/');

        if (!isSvgVector && !isBuiltInStaticAsset) {
        try {
          const maxDim = 1350;
          const optScale = Math.min(1, maxDim / Math.max(1, rawNatW, rawNatH));
          const scanW = Math.max(1, Math.round(rawNatW * optScale));
          const scanH = Math.max(1, Math.round(rawNatH * optScale));
          const testCanvas = document.createElement('canvas');
          testCanvas.width = scanW;
          testCanvas.height = scanH;
          const tCtx = testCanvas.getContext('2d');
          if (tCtx) {
            tCtx.drawImage(img, 0, 0, scanW, scanH);
            const trimmedCanvas = autoTrimCanvasToVisibleBounds(testCanvas, 6);
            if (trimmedCanvas.width < scanW || trimmedCanvas.height < scanH) {
              natW = trimmedCanvas.width;
              natH = trimmedCanvas.height;
              finalDataUrl = encodeCanvasOptimizedDataUrl(trimmedCanvas);
            } else if (
              dataUrl.startsWith('data:') &&
              (dataUrl.length > 160000 || rawNatW > 1350 || rawNatH > 1350)
            ) {
              const candidateUrl = encodeCanvasOptimizedDataUrl(testCanvas);
              if (candidateUrl.length < dataUrl.length) {
                natW = scanW;
                natH = scanH;
                finalDataUrl = candidateUrl;
              }
            }
          }
        } catch {
          // If cross-origin or canvas read error, fallback to original dataUrl & dimensions
        }
        }

        if (finalDataUrl === dataUrl && img.complete && img.naturalWidth > 0) {
          // Reuse the already-loaded & decoded HTMLImageElement so the image renders on frame 0 (no empty box flash!)
          imageElementsCacheRef.current.set(finalDataUrl, img);
        } else {
          const preloaded = new Image();
          if (finalDataUrl.startsWith('http') || finalDataUrl.startsWith('/')) {
            preloaded.crossOrigin = 'anonymous';
          }
          preloaded.onload = () => {
            staticPageRenderCacheRef.current.clear();
            renderStaticSceneRef.current(true);
          };
          preloaded.src = finalDataUrl;
          imageElementsCacheRef.current.set(finalDataUrl, preloaded);
        }

        const maxW = 440;
        const maxH = 540;
        let scale = Math.min(1, maxW / natW, maxH / natH);
        const longestScaled = Math.max(natW * scale, natH * scale);
        if (longestScaled < 180) {
          scale = 180 / Math.max(natW, natH);
        }
        const w = Math.max(24, Math.round(natW * scale));
        const h = Math.max(24, Math.round(natH * scale));
        const tapPt = lastLassoEmptyTapPtRef.current;
        const targetX = tapPt ? Math.max(12, Math.round(tapPt.x - w / 2)) : 160;
        const targetY = tapPt ? Math.max(12, Math.round(tapPt.y - h / 2)) : 180;
        if (tapPt) {
          lastLassoEmptyTapPtRef.current = { x: tapPt.x + 26, y: tapPt.y + 26 };
        }
        const newImg: ImageObject = {
          id: `img-${Date.now()}`,
          x: targetX,
          y: targetY,
          width: w,
          height: h,
          naturalWidth: natW,
          naturalHeight: natH,
          dataUrl: finalDataUrl,
          originalDataUrl: isBuiltInStaticAsset ? finalDataUrl : undefined,
          layerId: activeLayerId,
        };
        updateActivePage((page) => ({
          ...page,
          images: [...(page.images || []), { ...newImg, zOrder: getNextPageZOrder(page) }],
        }));
        setSelectedImageId(newImg.id);
        setSelectedStrokeIds([]);
        setActiveTool('lasso');
        showToast(customToast || `📥 Επικολλήθηκε εικόνα (${natW}×${natH}px) με ακριβείς αναλογίες!`);

        // Automatically extract 3–4 core Greek #tags in the background when pasting/inserting an image if notebook has < 4 tags
        if ((activeNotebook.tags?.length || 0) < 4) {
          void triggerSmartAutoTagsForNotebook(activeNotebook, [finalDataUrl], true);
        }
      };
      img.src = dataUrl;
    },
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

  const handlePaste = useCallback(async () => {
    lastPasteHandledAtRef.current = performance.now();

    // 0. If the user cut/copied an object inside BestNotes (or has an active Cut pending, or has NOT switched to another window/tab since then),
    //    paste directly from the internal clipboard in 0ms without calling navigator.clipboard.read() (zero browser popup!).
    if (
      internalClipboardRef.current &&
      (internalClipboardRef.current.wasCut || !hasExternalFocusSinceInternalCopyRef.current)
    ) {
      if (pasteFromInternalClipboard()) {
        return;
      }
    }

    // 1. Single-pass read from System Clipboard (handles images, HTML <img> tags, image URLs, and plain text in ONE call
    //    so the browser never shows a second Paste prompt or loses user activation between read() and readText()!)
    try {
      const cb = navigator.clipboard as Clipboard | undefined;
      if (cb && typeof cb.read === 'function') {
        const items = await cb.read();
        for (const item of items) {
          // 1a. Raw image blob (image/png, image/jpeg, image/webp, image/gif, image/svg+xml, etc.)
          const imgType = item.types.find((t) => t.startsWith('image/'));
          if (imgType) {
            const blob = await item.getType(imgType);
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result === 'string') {
                insertImageDataUrlOnPage(reader.result);
              }
            };
            reader.readAsDataURL(blob);
            return;
          }

          // 1b. HTML containing <img src="..."> (e.g. copied image from a webpage or document)
          if (item.types.includes('text/html')) {
            try {
              const htmlBlob = await item.getType('text/html');
              const htmlStr = await htmlBlob.text();
              const imgSrcMatch = htmlStr.match(/<img[^>]+src=["']([^"']+)["']/i);
              if (imgSrcMatch && imgSrcMatch[1] && /^(?:data:image\/|https?:\/\/|blob:)/i.test(imgSrcMatch[1])) {
                insertImageDataUrlOnPage(imgSrcMatch[1]);
                return;
              }
            } catch {
              // continue to text/plain
            }
          }

          // 1c. Plain text inside the same ClipboardItem
          if (item.types.includes('text/plain')) {
            try {
              const txtBlob = await item.getType('text/plain');
              const txt = (await txtBlob.text()).trim();
              if (txt === '__EXPLAINBOARDS_INTERNAL__') {
                if (pasteFromInternalClipboard()) return;
                continue;
              }
              if (/^data:image\//i.test(txt) || /^https?:\/\/\S+\.(?:png|jpe?g|webp|gif|svg)(?:\?\S*)?$/i.test(txt)) {
                insertImageDataUrlOnPage(txt);
                return;
              }
              if (txt) {
                const tapPt = lastLassoEmptyTapPtRef.current;
                const newTxt: TextObject = {
                  id: `txt-${Date.now()}`,
                  x: tapPt ? Math.max(12, Math.round(tapPt.x - 40)) : 160,
                  y: tapPt ? Math.max(12, Math.round(tapPt.y - 16)) : 200,
                  text: txt,
                  color: strokeColor,
                  fontSize: 18,
                  layerId: activeLayerId,
                };
                updateActivePage((page) => ({ ...page, texts: [...(page.texts || []), newTxt] }));
                setSelectedTextId(newTxt.id);
                showToast('📥 Επικόλληση κειμένου από το πρόχειρο!');
                return;
              }
            } catch {
              // ignore
            }
          }
        }
      } else if (cb && typeof cb.readText === 'function') {
        const txt = (await cb.readText()).trim();
        if (txt && txt !== '__EXPLAINBOARDS_INTERNAL__') {
          if (/^data:image\//i.test(txt) || /^https?:\/\/\S+\.(?:png|jpe?g|webp|gif|svg)(?:\?\S*)?$/i.test(txt)) {
            insertImageDataUrlOnPage(txt);
            return;
          }
          const tapPt = lastLassoEmptyTapPtRef.current;
          const newTxt: TextObject = {
            id: `txt-${Date.now()}`,
            x: tapPt ? Math.max(12, Math.round(tapPt.x - 40)) : 160,
            y: tapPt ? Math.max(12, Math.round(tapPt.y - 16)) : 200,
            text: txt,
            color: strokeColor,
            fontSize: 18,
            layerId: activeLayerId,
          };
          updateActivePage((page) => ({ ...page, texts: [...(page.texts || []), newTxt] }));
          setSelectedTextId(newTxt.id);
          showToast('📥 Επικόλληση κειμένου από το πρόχειρο!');
          return;
        }
      }
    } catch {
      // Fall back to internal clipboard if system clipboard permission is declined or empty
    }

    // 2. Fallback: Paste from Internal ExplainBoards Clipboard (strokes, image, or text box)
    if (pasteFromInternalClipboard()) {
      return;
    }

    showToast('ℹ️ Το πρόχειρο είναι κενό (Κάνε Copy εικόνας/κειμένου ή επίλεξε σχήμα με Lasso)!');
  }, [insertImageDataUrlOnPage, pasteFromInternalClipboard, updateActivePage, strokeColor, activeLayerId, showToast]);

  // Global Paste event listener (handles Ctrl+V / Cmd+V / iPad 3-finger Paste / Safari native Paste callout)
  useEffect(() => {
    const onWindowBlur = () => {
      hasExternalFocusSinceInternalCopyRef.current = true;
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        hasExternalFocusSinceInternalCopyRef.current = true;
      }
    };
    window.addEventListener('blur', onWindowBlur);
    document.addEventListener('visibilitychange', onVisibilityChange);

    const onWindowPaste = (e: ClipboardEvent) => {
      if (viewMode !== 'editor' || editingTextId !== null || showMathModal) return;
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

      // 1. Check clipboardData.items for image/*
      const items = e.clipboardData?.items;
      if (items) {
        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          if (item.type.startsWith('image/')) {
            e.preventDefault();
            lastPasteHandledAtRef.current = performance.now();
            const file = item.getAsFile();
            if (file) {
              const reader = new FileReader();
              reader.onload = () => {
                if (typeof reader.result === 'string') {
                  insertImageDataUrlOnPage(reader.result);
                }
              };
              reader.readAsDataURL(file);
            }
            return;
          }
        }
      }

      // 2. Check clipboardData.files for image files (e.g. Finder / Desktop file copy)
      const files = e.clipboardData?.files;
      if (files && files.length > 0) {
        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          if (file.type.startsWith('image/')) {
            e.preventDefault();
            lastPasteHandledAtRef.current = performance.now();
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result === 'string') {
                insertImageDataUrlOnPage(reader.result);
              }
            };
            reader.readAsDataURL(file);
            return;
          }
        }
      }

      // 3. Check HTML clipboard for <img src="...">
      const htmlData = e.clipboardData?.getData('text/html');
      if (htmlData) {
        const imgSrcMatch = htmlData.match(/<img[^>]+src=["']([^"']+)["']/i);
        if (imgSrcMatch && imgSrcMatch[1] && /^(?:data:image\/|https?:\/\/|blob:)/i.test(imgSrcMatch[1])) {
          e.preventDefault();
          lastPasteHandledAtRef.current = performance.now();
          insertImageDataUrlOnPage(imgSrcMatch[1]);
          return;
        }
      }

      // 4. Check plain text from external copy BEFORE internalClipboardRef so external copies from other apps always win!
      const plainTxt = (e.clipboardData?.getData('text/plain') || '').trim();
      if (plainTxt && plainTxt !== '__EXPLAINBOARDS_INTERNAL__') {
        e.preventDefault();
        lastPasteHandledAtRef.current = performance.now();
        if (/^data:image\//i.test(plainTxt) || /^https?:\/\/\S+\.(?:png|jpe?g|webp|gif|svg)(?:\?\S*)?$/i.test(plainTxt)) {
          insertImageDataUrlOnPage(plainTxt);
          return;
        }
        const tapPt = lastLassoEmptyTapPtRef.current;
        const newTxt: TextObject = {
          id: `txt-${Date.now()}`,
          x: tapPt ? Math.max(12, Math.round(tapPt.x - 40)) : 160,
          y: tapPt ? Math.max(12, Math.round(tapPt.y - 16)) : 200,
          text: plainTxt,
          color: strokeColor,
          fontSize: 18,
          layerId: activeLayerId,
        };
        updateActivePage((page) => ({ ...page, texts: [...(page.texts || []), newTxt] }));
        setSelectedTextId(newTxt.id);
        showToast('📥 Επικόλληση κειμένου από το πρόχειρο!');
        return;
      }

      // 5. Internal ExplainBoards Clipboard
      if (internalClipboardRef.current) {
        e.preventDefault();
        lastPasteHandledAtRef.current = performance.now();
        pasteFromInternalClipboard();
        return;
      }
    };
    window.addEventListener('paste', onWindowPaste);
    return () => {
      window.removeEventListener('paste', onWindowPaste);
      window.removeEventListener('blur', onWindowBlur);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [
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

  const renderPopStyledWords = (
    rawText: string,
    colorHex: string,
    fontSizePx: number,
    hasShadow?: boolean,
    txFillStyle?: FillStyleType,
    txFillTransparency?: number
  ) => {
    const popFilled = txFillStyle !== 'none';
    const popFillAlpha = Math.max(
      0.05,
      Math.min(1, (100 - (typeof txFillTransparency === 'number' ? txFillTransparency : 0)) / 100)
    );
    const [r, g, b] = parseHexColor(colorHex || '#2563eb');
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    const popGrad =
      lum < 0.16
        ? 'linear-gradient(180deg, #0f172a 24%, #475569 52%, #cbd5e1 80%)'
        : `linear-gradient(180deg, rgb(${Math.max(0, Math.round(r * 0.52))},${Math.max(0, Math.round(g * 0.52))},${Math.max(0, Math.round(b * 0.52))}) 24%, rgb(${r},${g},${b}) 52%, rgb(${Math.min(255, Math.round(r + (255 - r) * 0.68))},${Math.min(255, Math.round(g + (255 - g) * 0.68))},${Math.min(255, Math.round(b + (255 - b) * 0.68))}) 78%)`;
    const popStrokeW = Math.max(1.2, Math.min(3.2, fontSizePx * 0.042));
    const dropShadowFilter = hasShadow
      ? `drop-shadow(${Math.max(0.8, fontSizePx * 0.03).toFixed(1)}px ${Math.max(1.2, fontSizePx * 0.045).toFixed(1)}px ${Math.max(1.8, fontSizePx * 0.055).toFixed(1)}px rgba(15, 23, 42, 0.28))`
      : undefined;

    return rawText.split(/(\s+)/).map((tok, tIdx) => {
      if (!tok) return null;
      if (/^\s+$/.test(tok)) {
        return <React.Fragment key={tIdx}>{tok}</React.Fragment>;
      }
      return (
        <span
          key={tIdx}
          style={{
            position: 'relative',
            display: 'inline-block',
            padding: '0.2em 0.08em',
            margin: '-0.2em -0.08em',
            color: 'transparent',
            WebkitTextFillColor: 'transparent',
            WebkitTextStroke: `${popStrokeW.toFixed(1)}px #111827`,
            paintOrder: 'stroke fill',
            filter: dropShadowFilter,
          }}
        >
          {tok}
          {popFilled && (
            <span
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                padding: '0.2em 0.08em',
                backgroundImage: popGrad,
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                color: 'transparent',
                WebkitTextStroke: '0px transparent',
                opacity: popFillAlpha,
                pointerEvents: 'none',
              }}
            >
              {tok}
            </span>
          )}
        </span>
      );
    });
  };

  const getTextShadowCss = (hasShadow?: boolean, fontSize: number = 20): string | undefined => {
    if (!hasShadow) return undefined;
    const x = Math.max(1.1, Number((fontSize * 0.045).toFixed(1)));
    const y = Math.max(1.5, Number((fontSize * 0.065).toFixed(1)));
    const blur = Math.max(1.8, Number((fontSize * 0.075).toFixed(1)));
    return `${x}px ${y}px ${blur}px rgba(15, 23, 42, 0.48)`;
  };

  const getTextFontCss = (fontFamily?: TextFontStyle, isBold?: boolean): React.CSSProperties => {
    const boldActive = Boolean(isBold) || fontFamily === 'calligraphic-bold';
    switch (fontFamily) {
      case 'calligraphic':
      case 'calligraphic-bold':
        return {
          fontFamily: boldActive
            ? "'ExplainBoardsHandBold', 'ExplainBoardsHand', 'Alegreya Sans', cursive"
            : "'ExplainBoardsHand', 'Alegreya Sans', cursive",
          fontStyle: 'normal',
          fontWeight: boldActive ? 700 : 500,
          letterSpacing: '0em',
          WebkitTextStroke: boldActive ? '0.5px currentColor' : '0.15px currentColor',
        };
      case 'marker':
        return {
          fontFamily: boldActive
            ? "'ExplainBoardsPenBold', 'ExplainBoardsPen', 'Alegreya Sans', cursive"
            : "'ExplainBoardsPen', 'Alegreya Sans', cursive",
          fontStyle: 'normal',
          fontWeight: boldActive ? 700 : 400,
          fontSynthesis: 'none',
          lineHeight: 1.44,
          letterSpacing: '0em',
          WebkitTextStroke: '0px',
        };
      case 'fun':
        return {
          fontFamily: boldActive
            ? "'ExplainBoardsFunBold', 'ExplainBoardsFun', 'ExplainBoardsHand', cursive"
            : "'ExplainBoardsFun', 'ExplainBoardsHand', cursive",
          fontStyle: 'normal',
          fontWeight: boldActive ? 700 : 400,
          fontSynthesis: 'none',
          lineHeight: 1.38,
          letterSpacing: '0em',
          WebkitTextStroke: boldActive ? '0.35px currentColor' : '0px',
        };
      case 'pop':
        return {
          fontFamily: boldActive
            ? "'ExplainBoardsFunBold', 'ExplainBoardsFun', 'ExplainBoardsHand', cursive"
            : "'ExplainBoardsFun', 'ExplainBoardsHand', cursive",
          fontStyle: 'normal',
          fontWeight: boldActive ? 700 : 400,
          fontSynthesis: 'none',
          lineHeight: 1.42,
          letterSpacing: '0.02em',
          WebkitTextStroke: '0px',
        };
      case 'diary':
        return {
          fontFamily: boldActive
            ? "'ExplainBoardsDiaryBold', 'ExplainBoardsDiary', 'ExplainBoardsHand', cursive"
            : "'ExplainBoardsDiary', 'ExplainBoardsHand', cursive",
          fontStyle: 'normal',
          fontWeight: boldActive ? 700 : 400,
          fontSynthesis: 'none',
          lineHeight: 1.38,
          letterSpacing: '0.01em',
          WebkitTextStroke: boldActive ? '0.35px currentColor' : '0px',
        };
      case 'mansalva':
        return {
          fontFamily: "'Mansalva', 'ExplainBoardsPenLegacy', cursive",
          fontStyle: 'oblique 6deg',
          fontWeight: boldActive ? 700 : 400,
          letterSpacing: boldActive ? '0em' : '-0.015em',
          WebkitTextStroke: boldActive ? '1.2px currentColor' : '0px',
        };
      case 'handwritten':
        return {
          fontFamily: "'Playpen Sans', 'ExplainBoardsHand', cursive",
          fontStyle: 'oblique 7deg',
          fontWeight: boldActive ? 800 : 400,
          letterSpacing: boldActive ? '0em' : '-0.01em',
          WebkitTextStroke: boldActive ? '0.85px currentColor' : '0px',
        };
      case 'neohellenic':
        return {
          fontFamily: "'GFS Neohellenic', 'Ysabeau Infant', cursive",
          fontStyle: 'italic',
          fontWeight: boldActive ? 700 : 400,
          letterSpacing: boldActive ? '0.015em' : '0.005em',
          WebkitTextStroke: boldActive ? '0.9px currentColor' : '0px',
        };
      case 'sans':
      default:
        return {
          fontFamily: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif",
          fontStyle: 'normal',
          fontWeight: boldActive ? 800 : 500,
          letterSpacing: boldActive ? '0.01em' : '0em',
          WebkitTextStroke: boldActive ? '0.6px currentColor' : '0px',
        };
    }
  };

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
    (
      txt: TextObject,
      start: number,
      end: number
    ): {
      bold: boolean;
      shadow: boolean;
      fontSize: number;
      color: string;
      fontFamily: TextFontStyle;
    } => {
      const baseBold = Boolean(txt.bold) || txt.fontFamily === 'calligraphic-bold';
      const baseShadow = Boolean(txt.shadow);
      const baseFont: TextFontStyle =
        txt.fontFamily === 'calligraphic-bold' ? 'calligraphic' : txt.fontFamily || 'sans';
      const spans = txt.spans || [];
      if (spans.length === 0 || end <= start) {
        return {
          bold: baseBold,
          shadow: baseShadow,
          fontSize: txt.fontSize,
          color: txt.color,
          fontFamily: baseFont,
        };
      }
      let allBold = true;
      let allShadow = true;
      let firstFontSize = txt.fontSize;
      let firstColor = txt.color;
      let firstFontFamily: TextFontStyle = baseFont;
      for (let i = start; i < end; i++) {
        let chBold = baseBold;
        let chShadow = baseShadow;
        let chSize = txt.fontSize;
        let chColor = txt.color;
        let chFont: TextFontStyle = baseFont;
        for (const sp of spans) {
          if (i >= sp.start && i < sp.end) {
            if (sp.bold !== undefined) chBold = sp.bold;
            if (sp.shadow !== undefined) chShadow = sp.shadow;
            if (sp.fontSize !== undefined) chSize = sp.fontSize;
            if (sp.color !== undefined) chColor = sp.color;
            if (sp.fontFamily !== undefined) chFont = sp.fontFamily;
          }
        }
        if (!chBold) allBold = false;
        if (!chShadow) allShadow = false;
        if (i === start) {
          firstFontSize = chSize;
          firstColor = chColor;
          firstFontFamily = chFont;
        }
      }
      return {
        bold: allBold,
        shadow: allShadow,
        fontSize: firstFontSize,
        color: firstColor,
        fontFamily: firstFontFamily,
      };
    },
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
    (
      txt: TextObject,
      start: number,
      end: number,
      patch: Partial<Omit<TextStyleSpan, 'start' | 'end'>>
    ): TextStyleSpan[] => {
      const len = (txt.text || '').length;
      if (len === 0) return [];
      const s0 = Math.max(0, Math.min(len, start));
      const e0 = Math.max(0, Math.min(len, end));
      if (e0 <= s0) return txt.spans || [];

      const chars: Partial<Omit<TextStyleSpan, 'start' | 'end'>>[] = Array.from(
        { length: len },
        () => ({})
      );
      for (const sp of txt.spans || []) {
        const spS = Math.max(0, Math.min(len, sp.start));
        const spE = Math.max(0, Math.min(len, sp.end));
        for (let i = spS; i < spE; i++) {
          if (sp.bold !== undefined) chars[i].bold = sp.bold;
          if (sp.shadow !== undefined) chars[i].shadow = sp.shadow;
          if (sp.fontSize !== undefined) chars[i].fontSize = sp.fontSize;
          if (sp.color !== undefined) chars[i].color = sp.color;
          if (sp.fontFamily !== undefined) chars[i].fontFamily = sp.fontFamily;
        }
      }
      for (let i = s0; i < e0; i++) {
        if (patch.bold !== undefined) chars[i].bold = patch.bold;
        if (patch.shadow !== undefined) chars[i].shadow = patch.shadow;
        if (patch.fontSize !== undefined) chars[i].fontSize = patch.fontSize;
        if (patch.color !== undefined) chars[i].color = patch.color;
        if (patch.fontFamily !== undefined) chars[i].fontFamily = patch.fontFamily;
      }

      const result: TextStyleSpan[] = [];
      let idx = 0;
      while (idx < len) {
        const c = chars[idx];
        const hasAny =
          c.bold !== undefined ||
          c.shadow !== undefined ||
          c.fontSize !== undefined ||
          c.color !== undefined ||
          c.fontFamily !== undefined;
        if (!hasAny) {
          idx++;
          continue;
        }
        let j = idx + 1;
        while (
          j < len &&
          chars[j].bold === c.bold &&
          chars[j].shadow === c.shadow &&
          chars[j].fontSize === c.fontSize &&
          chars[j].color === c.color &&
          chars[j].fontFamily === c.fontFamily
        ) {
          j++;
        }
        result.push({
          start: idx,
          end: j,
          ...(c.bold !== undefined ? { bold: c.bold } : {}),
          ...(c.shadow !== undefined ? { shadow: c.shadow } : {}),
          ...(c.fontSize !== undefined ? { fontSize: c.fontSize } : {}),
          ...(c.color !== undefined ? { color: c.color } : {}),
          ...(c.fontFamily !== undefined ? { fontFamily: c.fontFamily } : {}),
        });
        idx = j;
      }
      return result;
    },
    []
  );

  const adjustTextSpansOnEdit = useCallback(
    (
      oldText: string,
      newText: string,
      spans?: TextStyleSpan[]
    ): TextStyleSpan[] | undefined => {
      if (!spans || spans.length === 0) return undefined;
      if (oldText === newText) return spans;
      const oldLen = oldText.length;
      const newLen = newText.length;
      let prefixLen = 0;
      const minLen = Math.min(oldLen, newLen);
      while (prefixLen < minLen && oldText[prefixLen] === newText[prefixLen]) {
        prefixLen++;
      }
      let suffixLen = 0;
      while (
        suffixLen < minLen - prefixLen &&
        oldText[oldLen - 1 - suffixLen] === newText[newLen - 1 - suffixLen]
      ) {
        suffixLen++;
      }
      const oldEditEnd = oldLen - suffixLen;
      const delta = newLen - oldLen;
      const adjusted: TextStyleSpan[] = [];
      for (const sp of spans) {
        const mapPos = (pos: number, isEnd: boolean): number => {
          if (pos < prefixLen) return pos;
          if (pos === prefixLen) return isEnd && delta > 0 && sp.start < prefixLen ? pos + delta : pos;
          if (pos >= oldEditEnd) return Math.max(0, Math.min(newLen, pos + delta));
          return Math.max(0, Math.min(newLen, prefixLen + (isEnd ? Math.max(0, delta) : 0)));
        };
        const ns = mapPos(sp.start, false);
        const ne = mapPos(sp.end, true);
        if (ne > ns) {
          adjusted.push({ ...sp, start: ns, end: ne });
        }
      }
      return adjusted.length > 0 ? adjusted : undefined;
    },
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
    (
      rawText: string,
      fontFamily: TextFontStyle | undefined,
      bold: boolean | undefined,
      boxW: number,
      boxH: number,
      lineHeightOverride?: number
    ): number => {
      if (!textMeasureCtxRef.current) {
        const c = document.createElement('canvas');
        textMeasureCtxRef.current = c.getContext('2d');
      }
      const ctx = textMeasureCtxRef.current;
      const availW = Math.max(20, boxW - 14);
      const availH = Math.max(12, boxH - 4);
      const lh = lineHeightOverride || getDefaultTextLineHeight(fontFamily);
      const sampleText = rawText && rawText.trim().length > 0 ? rawText : 'Αβγ';
      if (!ctx) {
        return Math.max(8, Math.min(96, Math.round(availH / lh)));
      }

      const css = getTextFontCss(fontFamily, bold);
      const stylePrefix =
        css.fontStyle && css.fontStyle !== 'normal' ? `${css.fontStyle} ` : '';
      const weightPrefix = bold ? '700 ' : '500 ';
      const familyStr = String(css.fontFamily || 'sans-serif');
      const paragraphs = sampleText.split(/\r?\n/);

      const fitsAtSize = (sz: number): boolean => {
        ctx.font = `${stylePrefix}${weightPrefix}${sz}px ${familyStr}`;
        const spaceW = ctx.measureText(' ').width * 1.01;
        let totalLines = 0;

        for (const para of paragraphs) {
          const cleanPara = para.replace(/\u200B/g, '');
          const leadingMatch = cleanPara.match(/^[ \t]+/);
          const leadingSpaces = leadingMatch
            ? leadingMatch[0].replace(/\t/g, '    ').length
            : 0;
          const indentW = leadingSpaces * spaceW;
          const words = cleanPara.trim().split(/\s+/).filter(Boolean);
          if (words.length === 0) {
            totalLines += 1;
            continue;
          }
          let lineW = 0;
          let linesInPara = 1;
          for (let wIdx = 0; wIdx < words.length; wIdx++) {
            const word = words[wIdx];
            const wordW = ctx.measureText(word).width * 1.01;
            const reqW = wIdx === 0 ? indentW + wordW : wordW;
            if (reqW > availW) {
              return false;
            }
            if (lineW === 0) {
              lineW = reqW;
            } else if (lineW + spaceW + wordW <= availW) {
              lineW += spaceW + wordW;
            } else {
              linesInPara += 1;
              lineW = wordW;
            }
          }
          totalLines += linesInPara;
        }

        const totalH = totalLines * (sz * lh);
        return totalH <= availH;
      };

      let low = 8;
      let high = 96;
      let best = 8;
      while (low <= high) {
        const mid = (low + high) >> 1;
        if (fitsAtSize(mid)) {
          best = mid;
          low = mid + 1;
        } else {
          high = mid - 1;
        }
      }
      return best;
    },
    []
  );

  const measureWrappedTextLayout = useCallback(
    (
      rawText: string,
      fontFamily: TextFontStyle | undefined,
      bold: boolean | undefined,
      fontSize: number,
      maxBoxW: number,
      lineHeightOverride?: number
    ): { maxLineW: number; totalLines: number; tightW: number; tightH: number } => {
      if (!textMeasureCtxRef.current) {
        const c = document.createElement('canvas');
        textMeasureCtxRef.current = c.getContext('2d');
      }
      const ctx = textMeasureCtxRef.current;
      const availW = Math.max(10, maxBoxW - 12);
      const lh = lineHeightOverride || getDefaultTextLineHeight(fontFamily);
      const sampleText = rawText && rawText.trim().length > 0 ? rawText : 'Αβγ';
      if (!ctx) {
        return {
          maxLineW: availW,
          totalLines: 1,
          tightW: maxBoxW,
          tightH: Math.max(20, Math.ceil(fontSize * lh + 4)),
        };
      }
      const css = getTextFontCss(fontFamily, bold);
      const stylePrefix =
        css.fontStyle && css.fontStyle !== 'normal' ? `${css.fontStyle} ` : '';
      const weightPrefix = bold ? '700 ' : '500 ';
      const familyStr = String(css.fontFamily || 'sans-serif');
      ctx.font = `${stylePrefix}${weightPrefix}${fontSize}px ${familyStr}`;
      const spaceW = ctx.measureText(' ').width * 1.02;
      const paragraphs = sampleText.split(/\r?\n/);
      let totalLines = 0;
      let maxLineW = 0;

      for (const para of paragraphs) {
        const cleanPara = para.replace(/\u200B/g, '');
        const leadingMatch = cleanPara.match(/^[ \t]+/);
        const leadingSpaces = leadingMatch
          ? leadingMatch[0].replace(/\t/g, '    ').length
          : 0;
        const indentW = leadingSpaces * spaceW;
        const words = cleanPara.trim().split(/\s+/).filter(Boolean);
        if (words.length === 0) {
          totalLines += 1;
          continue;
        }
        let lineW = 0;
        let linesInPara = 1;
        for (let wIdx = 0; wIdx < words.length; wIdx++) {
          const word = words[wIdx];
          const wordW = ctx.measureText(word).width * 1.02;
          const firstReqW = wIdx === 0 ? indentW + wordW : wordW;
          if (lineW === 0) {
            lineW = firstReqW;
          } else if (lineW + spaceW + wordW <= availW) {
            lineW += spaceW + wordW;
          } else {
            if (lineW > maxLineW) maxLineW = lineW;
            linesInPara += 1;
            lineW = wordW;
          }
        }
        if (lineW > maxLineW) maxLineW = lineW;
        totalLines += linesInPara;
      }

      return {
        maxLineW,
        totalLines: Math.max(1, totalLines),
        tightW: Math.max(22, Math.ceil(maxLineW + 14)),
        tightH: Math.max(16, Math.ceil(Math.max(1, totalLines) * (fontSize * lh) + 4)),
      };
    },
    []
  );

  // Converts any visual soft-wrapped lines inside maxBoxW into explicit '\n' line breaks
  // (preserving '\u200B\n' Shift+Enter breaks) so diagonal corner resizing locks visual lines
  // while side handles can still unwrap soft-wrapped lines later via reflowTextForResponsiveBox.
  const bakeSoftWrappedLinesForBox = useCallback(
    (
      rawText: string,
      fontFamily: TextFontStyle | undefined,
      bold: boolean | undefined,
      fontSize: number,
      maxBoxW: number
    ): string => {
      if (!rawText || !rawText.trim()) return rawText;
      if (!textMeasureCtxRef.current) {
        const c = document.createElement('canvas');
        textMeasureCtxRef.current = c.getContext('2d');
      }
      const ctx = textMeasureCtxRef.current;
      if (!ctx) return rawText;
      const availW = Math.max(10, maxBoxW - 12);
      const css = getTextFontCss(fontFamily, bold);
      const stylePrefix =
        css.fontStyle && css.fontStyle !== 'normal' ? `${css.fontStyle} ` : '';
      const weightPrefix = bold ? '700 ' : '500 ';
      const familyStr = String(css.fontFamily || 'sans-serif');
      ctx.font = `${stylePrefix}${weightPrefix}${fontSize}px ${familyStr}`;
      const spaceW = ctx.measureText(' ').width * 1.01;
      const paragraphs = rawText.split(/\r?\n/);
      const outLines: string[] = [];

      for (const para of paragraphs) {
        const leadingMatch = para.match(/^[ \t]+/);
        const leadingWS = leadingMatch ? leadingMatch[0].replace(/\t/g, '    ') : '';
        const words = para.trim().split(/[ \t]+/).filter(Boolean);
        if (words.length === 0) {
          outLines.push('');
          continue;
        }
        let curLine = leadingWS + words[0];
        let lineW =
          leadingWS.length * spaceW +
          ctx.measureText(words[0].replace(/\u200B/g, '')).width * 1.01;
        for (let i = 1; i < words.length; i++) {
          const word = words[i];
          const wordW = ctx.measureText(word.replace(/\u200B/g, '')).width * 1.01;
          if (lineW + spaceW + wordW <= availW) {
            curLine += ' ' + word;
            lineW += spaceW + wordW;
          } else {
            outLines.push(curLine);
            curLine = word;
            lineW = wordW;
          }
        }
        outLines.push(curLine);
      }
      return outLines.join('\n');
    },
    []
  );

  const releaseActiveTextBox = useCallback(() => {
    const activeId = editingTextId || selectedTextId;
    if (!activeId) return false;
    draggingTextRef.current = null;
    pendingCaretSelectionRef.current = null;
    textEditUndoRecordedForIdRef.current = null;
    lastTextCreatedTimeRef.current = 0;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setEditingCaretRange(null);
    setEditingTextId(null);
    setSelectedTextId(null);
    updateActivePage(
      (page) => {
        const origTexts = page.texts || [];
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
          const nextPage = {
            ...page,
            texts: nextTexts,
          };
          const curStack = undoStackRef.current;
          if (
            curStack.length > 0 &&
            isSamePageStateForUndo(curStack[curStack.length - 1], nextPage)
          ) {
            const popped = curStack.slice(0, -1);
            undoStackRef.current = popped;
            setUndoStack(popped);
          }
          return nextPage;
        }
        return page;
      },
      false
    );
    return true;
  }, [editingTextId, selectedTextId, isSamePageStateForUndo, updateActivePage]);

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
    (txtId: string, start: number, end: number = start) => {
      const s = Math.max(0, start);
      const e = Math.max(s, end);
      const nextRng = { textId: txtId, start: s, end: e };
      pendingCaretSelectionRef.current = nextRng;
      lastProgrammaticSelectionTimeRef.current = performance.now();
      setEditingCaretRange(nextRng);
      if (e > s) {
        activeTextRangeRef.current = nextRng;
        setActiveTextRange(nextRng);
      } else {
        activeTextRangeRef.current = null;
        setActiveTextRange(null);
      }
      setSelectedLassoTextIds([]);
      setSelectedTextId(txtId);
      setEditingTextId(txtId);

      const applyToDom = () => {
        const ta = document.querySelector(
          `[data-text-id="${txtId}"] textarea`
        ) as HTMLTextAreaElement | null;
        if (!ta) return;
        const maxLen = ta.value.length;
        const clampedS = Math.max(0, Math.min(maxLen, s));
        const clampedE = Math.max(clampedS, Math.min(maxLen, e));
        if (document.activeElement !== ta) {
          try {
            ta.focus({ preventScroll: true });
          } catch {
            ta.focus();
          }
        }
        try {
          ta.setSelectionRange(clampedS, clampedE);
        } catch {
          // ignore
        }
      };

      applyToDom();
      window.requestAnimationFrame(() => {
        applyToDom();
      });
      window.setTimeout(() => {
        if (
          pendingCaretSelectionRef.current &&
          pendingCaretSelectionRef.current.textId === txtId
        ) {
          applyToDom();
        }
      }, 60);
    },
    []
  );

  const finishTextDrag = useCallback(() => {
    const d = draggingTextRef.current;
    if (!d) return;
    const didMove = d.moved;
    const targetId = d.id;
    const targetPageIdx = d.pageIdx;
    const tapX = d.lastClientX ?? d.startClientX;
    const tapY = d.lastClientY ?? d.startClientY;
    const resizeHandle = d.resizeHandle;
    const hadResizeOrDragBar = Boolean(resizeHandle || d.startedOnDragBar);
    draggingTextRef.current = null;
    if (didMove) {
      textSmartAlignBridgeRef.current?.clearActiveOverlay();
    }
    if (didMove && (resizeHandle === 'e' || resizeHandle === 'w')) {
      updateActivePage(
        (page) => ({
          ...page,
          texts: (page.texts || []).map((t) => {
            if (t.id !== targetId || t.isMath || !t.boxWidth) return t;
            const explicitLines = Math.max(1, (t.text || '').split(/\r?\n/).length);
            const unwrapped = measureWrappedTextLayout(
              t.text,
              t.fontFamily,
              t.bold,
              t.fontSize,
              99999,
              t.lineHeight
            );
            const wrapped = measureWrappedTextLayout(
              t.text,
              t.fontFamily,
              t.bold,
              t.fontSize,
              t.boxWidth,
              t.lineHeight
            );
            if (t.boxWidth >= unwrapped.tightW - 2 && wrapped.totalLines <= explicitLines) {
              return { ...t, boxWidth: undefined, boxHeight: undefined };
            }
            const snugW = Math.max(22, Math.min(t.boxWidth, wrapped.tightW));
            return { ...t, boxWidth: snugW, boxHeight: undefined };
          }),
        }),
        false
      );
      return;
    }
    if (!didMove && !hadResizeOrDragBar) {
      const targetPageObj = activeNotebook.pages[targetPageIdx] || activePage;
      const txtObj = (targetPageObj.texts || []).find((t) => t.id === targetId);
      const rawText = txtObj?.text || '';
      const now = performance.now();
      const prevTap = lastTextTapRef.current;
      const isDoubleTap = Boolean(
        prevTap &&
          prevTap.textId === targetId &&
          now - prevTap.time < 480 &&
          Math.hypot(tapX - prevTap.clientX, tapY - prevTap.clientY) <= 34
      );
      const { caretIndex, wordStart, wordEnd } = getTextCaretAndWordAtPoint(
        targetId,
        rawText,
        tapX,
        tapY
      );
      if (isDoubleTap && wordEnd > wordStart) {
        lastTextTapRef.current = null;
        focusAndPlaceCaretInTextBox(targetId, wordStart, wordEnd);
      } else {
        lastTextTapRef.current = {
          textId: targetId,
          time: now,
          clientX: tapX,
          clientY: tapY,
        };
        focusAndPlaceCaretInTextBox(targetId, caretIndex, caretIndex);
      }
    }
  }, [
    activeNotebook.pages,
    activePage,
    focusAndPlaceCaretInTextBox,
    getTextCaretAndWordAtPoint,
    measureWrappedTextLayout,
    updateActivePage,
  ]);

  useEffect(() => {
    const onWinPointerMove = (ev: PointerEvent) => {
      if (pinchStateRef.current?.active) {
        if (draggingTextRef.current?.moved) {
          textSmartAlignBridgeRef.current?.clearActiveOverlay();
        }
        draggingTextRef.current = null;
        return;
      }
      const d = draggingTextRef.current;
      if (!d) return;
      if (d.pointerId !== undefined && ev.pointerId !== d.pointerId) return;
      applyTextDragMove(ev.clientX, ev.clientY);
    };
    const onWinPointerUp = (ev: PointerEvent) => {
      const d = draggingTextRef.current;
      if (!d) return;
      if (d.pointerId !== undefined && ev.pointerId !== d.pointerId) return;
      finishTextDrag();
    };
    const onWinPointerCancel = (ev: PointerEvent) => {
      const d = draggingTextRef.current;
      if (!d) return;
      if (d.pointerId !== undefined && ev.pointerId !== d.pointerId) return;
      if (d.moved) {
        textSmartAlignBridgeRef.current?.clearActiveOverlay();
      }
      draggingTextRef.current = null;
    };
    const onWinTouchMove = (ev: TouchEvent) => {
      if (ev.touches.length >= 2 || pinchStateRef.current?.active) {
        if (draggingTextRef.current?.moved) {
          textSmartAlignBridgeRef.current?.clearActiveOverlay();
        }
        draggingTextRef.current = null;
        return;
      }
      const d = draggingTextRef.current;
      if (!d || ev.touches.length === 0) return;
      const t = ev.touches[0];
      applyTextDragMove(t.clientX, t.clientY);
      if (
        (d.moved || d.resizeHandle || d.startedOnDragBar) &&
        ev.cancelable
      ) {
        ev.preventDefault();
      }
    };
    const onWinTouchEnd = (ev: TouchEvent) => {
      if (draggingTextRef.current) {
        if (ev.touches.length === 0) {
          finishTextDrag();
        }
        return;
      }
      const pending = pendingCaretSelectionRef.current;
      if (
        pending &&
        ev.touches.length === 0 &&
        performance.now() - lastProgrammaticSelectionTimeRef.current < 450
      ) {
        const ta = document.querySelector(
          `[data-text-id="${pending.textId}"] textarea`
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
    };
    const onWinTouchCancel = () => {
      if (draggingTextRef.current?.moved) {
        textSmartAlignBridgeRef.current?.clearActiveOverlay();
      }
      draggingTextRef.current = null;
    };
    window.addEventListener('pointermove', onWinPointerMove, { passive: true });
    window.addEventListener('pointerup', onWinPointerUp);
    window.addEventListener('pointercancel', onWinPointerCancel);
    window.addEventListener('touchmove', onWinTouchMove, { passive: false });
    window.addEventListener('touchend', onWinTouchEnd);
    window.addEventListener('touchcancel', onWinTouchCancel);
    return () => {
      window.removeEventListener('pointermove', onWinPointerMove);
      window.removeEventListener('pointerup', onWinPointerUp);
      window.removeEventListener('pointercancel', onWinPointerCancel);
      window.removeEventListener('touchmove', onWinTouchMove);
      window.removeEventListener('touchend', onWinTouchEnd);
      window.removeEventListener('touchcancel', onWinTouchCancel);
    };
  }, [applyTextDragMove, finishTextDrag]);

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
  const renderLaserOverlay = (alpha = 1) => {
    const c = activeCanvasRef.current;
    const ctx = activeCtxRef.current || c?.getContext('2d');
    if (!c || !ctx) return;
    ctx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);
    ctx.clearRect(0, 0, c.width / CANVAS_DPR, c.height / CANVAS_DPR);

    const allLaserPaths = [
      ...laserStrokesRef.current,
      ...(currentStrokePtsRef.current.length > 0 ? [currentStrokePtsRef.current] : []),
    ];
    if (allLaserPaths.length === 0) return;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const traceSmoothLaserPaths = () => {
      ctx.beginPath();
      for (const path of allLaserPaths) {
        if (path.length === 0) continue;
        ctx.moveTo(path[0].x, path[0].y);
        if (path.length === 1) {
          ctx.lineTo(path[0].x + 0.1, path[0].y + 0.1);
        } else if (path.length === 2) {
          ctx.lineTo(path[1].x, path[1].y);
        } else {
          for (let i = 1; i < path.length - 1; i++) {
            const mx = (path[i].x + path[i + 1].x) * 0.5;
            const my = (path[i].y + path[i + 1].y) * 0.5;
            ctx.quadraticCurveTo(path[i].x, path[i].y, mx, my);
          }
          const last = path[path.length - 1];
          ctx.lineTo(last.x, last.y);
        }
      }
      ctx.stroke();
    };

    // 1. Soft outer red halo (0-shadowBlur layered strokes for locked 120Hz responsiveness)
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.24)';
    ctx.lineWidth = 13.0;
    traceSmoothLaserPaths();

    // 2. Mid red laser beam
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 5.0;
    traceSmoothLaserPaths();

    // 3. Inner bright laser core
    ctx.strokeStyle = '#fecaca';
    ctx.lineWidth = 1.8;
    traceSmoothLaserPaths();

    ctx.restore();
    if (!isTvReceiverModeRef.current && liveTvSenderRef.current) {
      const now = performance.now();
      if (now - lastWetInkBroadcastMsRef.current >= 16 || alpha <= 0.05 || alpha >= 0.99) {
        lastWetInkBroadcastMsRef.current = now;
        liveTvSenderRef.current.sendLiveInk({
          active: allLaserPaths.length > 0 && alpha > 0.02,
          pageId: activePage.id,
          isLaser: true,
          tool: 'laser',
          color: '#ef4444',
          width: 5,
          opacity: alpha,
          pts: currentStrokePtsRef.current.slice(-180),
          laserPaths: laserStrokesRef.current.slice(-10).map((p) => p.slice(-180)),
          laserAlpha: alpha,
        } as any);
      }
    }
  };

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
    (panY: number, zoom: number, wsH: number) => {
      if (!showSimulationPanel || simActiveCategory !== 'circuits') return;
      if (simScrollAnimRef.current !== null) return;
      const now = performance.now();
      if (now - lastScrollSpyCheckMsRef.current < 120) return;
      lastScrollSpyCheckMsRef.current = now;

      const nb = activeNotebookLiveRef.current;
      const allSims = getAllNotebookCircuitSims(nb);
      if (allSims.length === 0) return;

      const screenCenterY = wsH * 0.46;
      let closestEntry: { pageId: string; pageIdx: number; sim: CircuitSimConfig } | null = null;
      let closestDist = Infinity;

      for (const entry of allSims) {
        const { sim, pageIdx } = entry;
        const page = nb.pages[pageIdx];
        if (!page) continue;
        const pageTopY = getPageTopOffset(pageIdx, zoom);
        const strokeIdSet = new Set(sim.strokeIds);
        let minY = Infinity;
        let maxY = -Infinity;
        for (const s of page.strokes) {
          if (!strokeIdSet.has(s.id)) continue;
          const sb = getStrokeBounds(s);
          if (sb.minY < minY) minY = sb.minY;
          if (sb.maxY > maxY) maxY = sb.maxY;
        }
        const simCenterY = Number.isFinite(minY)
          ? (minY + maxY) / 2
          : getPageLogicalHeight(page) * 0.45;
        const docSimCenterY = pageTopY + simCenterY;
        const screenSimCenterY = docSimCenterY * zoom + panY;

        const dist = Math.abs(screenSimCenterY - screenCenterY);
        const isNearViewport = screenSimCenterY >= -120 && screenSimCenterY <= wsH + 120;
        if (isNearViewport && dist < closestDist) {
          closestDist = dist;
          closestEntry = entry;
        }
      }

      if (!closestEntry) return;

      if (closestEntry.sim.id !== lastDetectedSimIdRef.current) {
        lastDetectedSimIdRef.current = closestEntry.sim.id;
        const targetSim = closestEntry.sim;
        const targetPageId = closestEntry.pageId;

        setNotebooks((prev) => {
          const nextNbs = prev.map((n) =>
            n.id !== nb.id
              ? n
              : {
                  ...n,
                  pages: n.pages.map((p) =>
                    p.id !== targetPageId
                      ? p
                      : {
                          ...p,
                          activeCircuitSimId: targetSim.id,
                        }
                  ),
                }
          );
          notebooksRef.current = nextNbs;
          const updatedNb = nextNbs.find((n) => n.id === nb.id);
          if (updatedNb) activeNotebookLiveRef.current = updatedNb;
          return nextNbs;
        });

        // Synchronize the panel controls to reflect the newly scrolled circuit's own saved parameters!
        setSimCircuitSwitchClosed(Boolean(targetSim.switchClosed));
        setSimFlowDirection(targetSim.flowDirection || 'electrons');
        setSimShowElectrons(typeof targetSim.showElectrons === 'boolean' ? targetSim.showElectrons : true);
        setSimSpeedMultiplier(typeof targetSim.speedMultiplier === 'number' ? targetSim.speedMultiplier : 1.0);
        setSimShowDarkWireTrack(typeof targetSim.showDarkWireTrack === 'boolean' ? targetSim.showDarkWireTrack : false);
        setSimParticleStyle(targetSim.flowDirection === 'conventional' ? 'blue-electrons' : 'green-energy');
      }
    },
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
    (targetPageIdx: number, sim: CircuitSimConfig) => {
      const clampedIdx = Math.max(0, Math.min(activeNotebook.pages.length - 1, targetPageIdx));
      const targetPage = activeNotebook.pages[clampedIdx];
      if (!targetPage) return;

      lastDetectedSimIdRef.current = sim.id;
      setActivePageIndex(clampedIdx);
      activeDrawingPageIndexRef.current = clampedIdx;

      const pageTopY = getPageTopOffset(clampedIdx);
      const idSet = new Set(sim.strokeIds);
      let minY = Infinity;
      let maxY = -Infinity;
      for (const s of targetPage.strokes) {
        if (!idSet.has(s.id)) continue;
        for (const p of s.points) {
          if (p.y < minY) minY = p.y;
          if (p.y > maxY) maxY = p.y;
        }
      }
      const simCenterY = Number.isFinite(minY)
        ? (minY + maxY) / 2
        : getPageLogicalHeight(targetPage) * 0.45;
      const docTargetY = pageTopY + simCenterY;
      const wsHeight = workspaceRef.current?.clientHeight || window.innerHeight || 820;
      const targetPanY = Math.min(40, Math.round(wsHeight * 0.46 - docTargetY * zoomRef.current));
      const startPanY = panRef.current.y;
      const curPanX = panRef.current.x;

      if (simScrollAnimRef.current !== null) {
        cancelAnimationFrame(simScrollAnimRef.current);
        simScrollAnimRef.current = null;
      }

      if (Math.abs(targetPanY - startPanY) < 3) {
        applyPaperTransformDirect(zoomRef.current, curPanX, targetPanY, true, true);
        return;
      }

      const startTime = performance.now();
      const duration = 400;
      const step = (now: number) => {
        const t = Math.min(1, (now - startTime) / duration);
        const ease = 1 - Math.pow(1 - t, 3);
        const curPanY = startPanY + (targetPanY - startPanY) * ease;
        applyPaperTransformDirect(zoomRef.current, curPanX, curPanY, t >= 1, true);
        if (t < 1) {
          simScrollAnimRef.current = requestAnimationFrame(step);
        } else {
          simScrollAnimRef.current = null;
        }
      };
      simScrollAnimRef.current = requestAnimationFrame(step);
    },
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

  const isForceSimAtIntegerValues = (fSim: ForceSimConfig | null, page: NotePage): boolean => {
    if (!fSim) return false;
    const U = A4_GRID_STEP_PX;
    if (fSim.mode === 'analysis') {
      const pStroke = page.strokes.find((st) => st.id === fSim.primaryStrokeId);
      const ox = pStroke && pStroke.points.length >= 2 ? pStroke.points[0].x : fSim.originX;
      const oy = pStroke && pStroke.points.length >= 2 ? pStroke.points[0].y : fSim.originY;
      const tx =
        pStroke && pStroke.points.length >= 2
          ? pStroke.points[pStroke.points.length - 1].x
          : ox + (fSim.fxUnits ?? 8) * U;
      const ty =
        pStroke && pStroke.points.length >= 2
          ? pStroke.points[pStroke.points.length - 1].y
          : oy - (fSim.fyUnits ?? 6) * U;
      const cx = (tx - ox) / U;
      const cy = (oy - ty) / U;
      const fMag = Math.hypot(cx, cy);
      return (
        Math.abs(cx) >= 0.95 &&
        Math.abs(cy) >= 0.95 &&
        isNearExactInt(cx) &&
        isNearExactInt(cy) &&
        isNearExactInt(fMag)
      );
    }
    if (fSim.mode === 'synthesis') {
      const s1 = page.strokes.find((st) => st.id === fSim.primaryStrokeId);
      const s2 = page.strokes.find((st) => st.id === fSim.secondaryStrokeId);
      const ox = s1 && s1.points.length >= 2 ? s1.points[0].x : fSim.originX;
      const oy = s1 && s1.points.length >= 2 ? s1.points[0].y : fSim.originY;
      const p1x =
        s1 && s1.points.length >= 2
          ? s1.points[s1.points.length - 1].x
          : ox + (fSim.f1xUnits ?? 8) * U;
      const p1y =
        s1 && s1.points.length >= 2
          ? s1.points[s1.points.length - 1].y
          : oy - (fSim.f1yUnits ?? 0) * U;
      const p2x =
        s2 && s2.points.length >= 2
          ? s2.points[s2.points.length - 1].x
          : ox + (fSim.f2xUnits ?? 0) * U;
      const p2y =
        s2 && s2.points.length >= 2
          ? s2.points[s2.points.length - 1].y
          : oy - (fSim.f2yUnits ?? 6) * U;
      const f1x = (p1x - ox) / U;
      const f1y = (oy - p1y) / U;
      const f2x = (p2x - ox) / U;
      const f2y = (oy - p2y) / U;
      const m1 = Math.hypot(f1x, f1y);
      const m2 = Math.hypot(f2x, f2y);
      const mS = Math.hypot(f1x + f2x, f1y + f2y);
      return (
        m1 >= 0.95 &&
        m2 >= 0.95 &&
        isNearExactInt(f1x) &&
        isNearExactInt(f1y) &&
        isNearExactInt(f2x) &&
        isNearExactInt(f2y) &&
        isNearExactInt(m1) &&
        isNearExactInt(m2) &&
        isNearExactInt(mS)
      );
    }
    return false;
  };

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

  const attachVectorsForSynthesis = (primaryId: string, secondaryId: string) => {
    if (primaryId === secondaryId) return;
    const U = A4_GRID_STEP_PX;
    setSelectedStrokeIds([]);
    setActiveNodeStrokeId(null);
    setForceSimSubTab('synthesis');
    forceSimAnimRef.current = null;
    setForceSimAnim(null);

    updateActivePage((page) => {
      const s1 = page.strokes.find((s) => s.id === primaryId);
      const s2 = page.strokes.find((s) => s.id === secondaryId);
      if (!s1 || !s2 || s1.points.length < 2 || s2.points.length < 2) return page;

      const ox = Math.round(s1.points[0].x);
      const oy = Math.round(s1.points[0].y);
      const p1End = s1.points[s1.points.length - 1];
      const p2End = s2.points[s2.points.length - 1];

      const raw1x = (p1End.x - s1.points[0].x) / U;
      const raw1y = (s1.points[0].y - p1End.y) / U;
      const raw2x = (p2End.x - s2.points[0].x) / U;
      const raw2y = (s2.points[0].y - p2End.y) / U;

      let f1x = Math.round(raw1x * 10) / 10;
      let f1y = Math.round(raw1y * 10) / 10;
      if (Math.hypot(f1x, f1y) < 0.4) {
        f1x = 4;
        f1y = 0;
      }
      let f2x = Math.round(raw2x * 10) / 10;
      let f2y = Math.round(raw2y * 10) / 10;
      if (Math.hypot(f2x, f2y) < 0.4) {
        f2x = 0;
        f2y = 4;
      }

      const col1 = s1.color || '#dc2626';
      const col2 = s2.color || '#2563eb';

      const nextStrokes = page.strokes.map((st) => {
        if (st.id === s1.id) {
          return buildForceArrowStroke(
            st.id,
            ox,
            oy,
            ox + f1x * U,
            oy - f1y * U,
            col1,
            st.layerId,
            st.groupId,
            st.shapeType === 'arrow' ? 'arrow' : 'spring-pointer'
          );
        }
        if (st.id === s2.id) {
          return buildForceArrowStroke(
            st.id,
            ox,
            oy,
            ox + f2x * U,
            oy - f2y * U,
            col2,
            st.layerId,
            st.groupId,
            st.shapeType === 'arrow' ? 'arrow' : 'spring-pointer'
          );
        }
        return st;
      });

      const curValid = getValidForceSims(page);
      const existingSyn = curValid.find(
        (sm) =>
          sm.mode === 'synthesis' &&
          ((sm.primaryStrokeId === s1.id && sm.secondaryStrokeId === s2.id) ||
            (sm.primaryStrokeId === s2.id && sm.secondaryStrokeId === s1.id))
      );
      const filteredSims = curValid.filter(
        (sm) =>
          sm.id === existingSyn?.id ||
          (sm.primaryStrokeId !== s1.id &&
            sm.primaryStrokeId !== s2.id &&
            sm.secondaryStrokeId !== s1.id &&
            sm.secondaryStrokeId !== s2.id)
      );

      const targetSimId =
        existingSyn?.id || `fsim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const targetSimName = existingSyn?.name || getNextDefaultForceSimName(page, 'synthesis');
      const newSim: ForceSimConfig = {
        id: targetSimId,
        name: targetSimName,
        mode: 'synthesis',
        originX: ox,
        originY: oy,
        primaryStrokeId: s1.id,
        secondaryStrokeId: s2.id,
        f1xUnits: f1x,
        f1yUnits: f1y,
        f2xUnits: f2x,
        f2yUnits: f2y,
        synthesisStepMode: existingSyn?.synthesisStepMode ?? false,
        step: 0,
        showCalc: false,
      };

      const nextSims = existingSyn
        ? filteredSims.map((sm) => (sm.id === existingSyn.id ? newSim : sm))
        : [...filteredSims, newSim];

      return {
        ...page,
        strokes: nextStrokes,
        forceSims: nextSims,
        activeForceSimId: targetSimId,
      };
    }, true);
    showToast('🧲 Τα 2 διανύσματα ενώθηκαν στην ίδια αρχή — Πατήστε «Σύνθεση» για τη συνισταμένη ΣF!');
  };

  // ========================================================================
  // MAGNETIC PENDULUM & INCLINE ASSEMBLY (Hand-Drawn Pencil + Shapes First!)
  // 1) snapAndAttachRodToSupport: Snaps a drawn string/line (νήμα) to a ceiling line (ταβάνι)
  // 2) attachBobToRodForPendulum: Snaps a circle/sphere (σφαιρίδιο) to the bottom of the string & activates Pendulum Sim!
  // 3) attachBlockToInclineForSim: Snaps a rectangle/body onto an inclined plane & activates Incline Sim!
  // 4) registerOrActivateForceSimFromLasso: Classifies Lasso-selected strokes into Analysis, Synthesis, Pendulum, or Incline!
  // ========================================================================
  const snapAndAttachRodToSupport = (
    rodStrokeId: string,
    supportStrokeId: string,
    fixedEnd: 'start' | 'end',
    snapPt: { x: number; y: number }
  ) => {
    setSelectedStrokeIds([]);
    setActiveNodeStrokeId(null);
    updateActivePage((page) => {
      const rodSt = page.strokes.find((s) => s.id === rodStrokeId);
      const supSt = page.strokes.find((s) => s.id === supportStrokeId);
      if (!rodSt || !supSt || rodSt.points.length < 2) return page;
      const p0 = rodSt.points[0];
      const p1 = rodSt.points[rodSt.points.length - 1];
      const fixedPt = fixedEnd === 'start' ? p0 : p1;
      const dx = snapPt.x - fixedPt.x;
      const dy = snapPt.y - fixedPt.y;
      const nextPts =
        fixedEnd === 'start'
          ? [
              { x: snapPt.x, y: snapPt.y, pressure: 0.7 },
              {
                x: p1.x + dx,
                y: p1.y + dy,
                cx: (snapPt.x + p1.x + dx) / 2,
                cy: (snapPt.y + p1.y + dy) / 2,
                pressure: 0.7,
              },
            ]
          : [
              { x: p0.x + dx, y: p0.y + dy, pressure: 0.7 },
              {
                x: snapPt.x,
                y: snapPt.y,
                cx: (p0.x + dx + snapPt.x) / 2,
                cy: (p0.y + dy + snapPt.y) / 2,
                pressure: 0.7,
              },
            ];
      return {
        ...page,
        strokes: page.strokes.map((st) =>
          st.id === rodStrokeId
            ? {
                ...st,
                isShape: true,
                shapeType: 'line',
                points: nextPts,
                rodSupport: { supportStrokeId, fixedEnd },
              }
            : st
        ),
      };
    }, true);
    showToast('🧲 Το νήμα αγκιστρώθηκε στο ταβάνι! Κολλήστε σφαιρίδιο στην κάτω άκρη για Εκκρεμές.');
  };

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

  const createOrActivateForceSim = (mode: ForceSimMode, forceCreateNew = false) => createForceSimActivator({ activeLayerId, activePage, buildForceArrowStroke, getNextDefaultForceSimName, getValidForceSims, pendulumPhysRef, setForceSimSubTab, updateActivePage })(mode, forceCreateNew);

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

  const toggleHeatStopwatch = () => {
    setShowHeatStopwatch((prev) => {
      const next = !prev;
      if (next) {
        setHeatStopwatchRunning(heatSim.activeHeatSim?.isRunning ?? false);
        if (heatSim.activeHeatSim?.elapsedSec) {
          setHeatStopwatchElapsedMs(Math.round(heatSim.activeHeatSim.elapsedSec * 1000));
        }
        if (!hasUserCustomizedHeatStopwatchRef.current) {
          let simEl: HTMLElement | null = null;
          if (typeof document !== 'undefined') {
            simEl = document.querySelector('[data-popover-panel="simulation"]');
          }
          const simRect = simEl?.getBoundingClientRect();
          const simW = simRect ? Math.round(simRect.width) : 304;
          const simLeft = simRect ? Math.round(simRect.left) : simPanelPos.x;
          const simBottom = simRect ? Math.round(simRect.bottom) : simPanelPos.y + 430;
          // Offset slightly if pendulum stopwatch is already open so both can be seen simultaneously
          const offsetY = showPendulumStopwatch ? 160 : 12;
          const targetY = Math.max(16, Math.min(window.innerHeight - 200, simBottom + offsetY));
          setHeatStopwatchWidth(simW);
          setHeatStopwatchPos({ x: simLeft, y: targetY });
        } else {
          setHeatStopwatchPos((cur) => {
            if (
              cur.x > window.innerWidth - 60 ||
              cur.y > window.innerHeight - 60 ||
              cur.x < 10
            ) {
              return {
                x: Math.max(10, Math.min(window.innerWidth - heatStopwatchWidth - 10, cur.x)),
                y: Math.max(10, Math.min(window.innerHeight - 120, cur.y)),
              };
            }
            return cur;
          });
        }
      } else {
        setHeatStopwatchRunning(false);
        heatSim.pauseHeatingAndSim();
      }
      return next;
    });
  };

  const handleForceSimAction = (sim: ForceSimConfig | null, action: string) => {
    executeForceSimAction(sim, action, {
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
    (
      atoms: AtomNode[]
    ): {
      nextAtoms: AtomNode[];
      nextBonds: AtomBond[];
      equationText: string;
    } => {
      if (atoms.length < 2) {
        const el = getPeriodicElementByZ(atoms[0]?.z || 2);
        return {
          nextAtoms: atoms.map((a) => ({ ...a, extraElectrons: 0 })),
          nextBonds: [],
          equationText: el.symbol,
        };
      }
      const sorted = [...atoms].sort((a, b) => a.x - b.x);
      const inferred = inferReactionFromCanvasAtoms(sorted.map((a) => a.z));
      // Αντιστοίχιση των θέσεων του inferred.atomZList με τα πραγματικά AtomNode (ώστε π.χ. C, O, O να συνδεθεί σωστά ως O=C=O)
      const usedIds = new Set<string>();
      const mappedAtoms: AtomNode[] = [];
      for (const targetZ of inferred.atomZList) {
        const match =
          sorted.find((a) => a.z === targetZ && !usedIds.has(a.id)) ||
          sorted.find((a) => !usedIds.has(a.id)) ||
          sorted[0];
        if (match) {
          usedIds.add(match.id);
          mappedAtoms.push(match);
        }
      }
      while (mappedAtoms.length < sorted.length) {
        const rem = sorted.find((a) => !usedIds.has(a.id));
        if (!rem) break;
        usedIds.add(rem.id);
        mappedAtoms.push(rem);
      }

      const extraMap = new Map<string, number>();
      const nextBonds: AtomBond[] = [];
      const ts = Date.now();

      inferred.transfers.forEach((tr, idx) => {
        const fromAt = mappedAtoms[tr.fromAtomIdx];
        const toAt = mappedAtoms[tr.toAtomIdx];
        if (fromAt && toAt && fromAt.id !== toAt.id) {
          nextBonds.push({
            id: `abond-${ts}-ion-${idx}`,
            kind: 'ionic',
            fromAtomId: fromAt.id,
            toAtomId: toAt.id,
            count: tr.count,
          });
          extraMap.set(fromAt.id, (extraMap.get(fromAt.id) || 0) - tr.count);
          extraMap.set(toAt.id, (extraMap.get(toAt.id) || 0) + tr.count);
        }
      });

      inferred.sharedPairs.forEach((sp, idx) => {
        const atA = mappedAtoms[sp.atomAIdx];
        const atB = mappedAtoms[sp.atomBIdx];
        if (atA && atB && atA.id !== atB.id) {
          nextBonds.push({
            id: `abond-${ts}-cov-${idx}`,
            kind: 'covalent',
            fromAtomId: atA.id,
            toAtomId: atB.id,
            count: sp.pairsCount,
          });
        }
      });

      // Αν έχουμε 3 άτομα (π.χ. CO2 ή H2O ή MgCl2) και το κεντρικό άτομο δεν είναι στη μέση οριζόντια, τακτοποίησέ τα ομαλά
      let arrangedAtoms = atoms.map((a) => ({
        ...a,
        extraElectrons: extraMap.get(a.id) || 0,
      }));
      if (mappedAtoms.length === 3 && mappedAtoms[0].z === mappedAtoms[2].z && mappedAtoms[1].z !== mappedAtoms[0].z) {
        const xs = [...atoms.map((a) => a.x)].sort((x1, x2) => x1 - x2);
        const avgY = atoms.reduce((acc, a) => acc + a.y, 0) / atoms.length;
        const posById = new Map<string, { x: number; y: number }>();
        posById.set(mappedAtoms[0].id, { x: xs[0], y: avgY });
        posById.set(mappedAtoms[1].id, { x: xs[1], y: avgY });
        posById.set(mappedAtoms[2].id, { x: xs[2], y: avgY });
        arrangedAtoms = arrangedAtoms.map((a) => {
          const p = posById.get(a.id);
          return p ? { ...a, x: p.x, y: p.y } : a;
        });
      }

      return {
        nextAtoms: normalizeCovalentAtomPositions(arrangedAtoms, nextBonds),
        nextBonds,
        equationText: inferred.equationDisplay,
      };
    },
    []
  );

  const triggerAtomReactionAnimation = useCallback(
    (simId: string, durationMs = 2000) => {
      // Αν δεν υπάρχουν ακόμα δεσμοί και έχουμε >=2 άτομα, υπολόγισε αυτόματα τους δεσμούς ώστε το 2s animation να μετακινήσει τα ηλεκτρόνια!
      updateActivePage((page) => {
        const targetSim = (page.atomSims || []).find((s) => s.id === simId);
        if (!targetSim || targetSim.atoms.length < 2) return page;
        if ((targetSim.bonds || []).length > 0) {
          return {
            ...page,
            atomSims: (page.atomSims || []).map((s) =>
              s.id === simId ? { ...s, showReactionEquation: true } : s
            ),
          };
        }
        const { nextAtoms, nextBonds, equationText } = computeReactionBondsForAtomSim(
          targetSim.atoms
        );
        return {
          ...page,
          atomSims: (page.atomSims || []).map((s) =>
            s.id === simId
              ? {
                  ...s,
                  atoms: nextAtoms,
                  bonds: nextBonds,
                  showReactionEquation: true,
                  reactionEquationText: s.reactionEquationText || equationText,
                }
              : s
          ),
        };
      }, false);

      const nextAnim = {
        simId,
        startTime: performance.now(),
        durationMs,
      };
      atomReactionAnimRef.current = nextAnim;
      setAtomReactionAnim(nextAnim);
    },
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
    (simId: string, fromAtomId: string, toAtomId: string) => {
      if (fromAtomId === toAtomId) return;
      updateActivePage((page) => {
        const targetSim = (page.atomSims || []).find((s) => s.id === simId);
        if (!targetSim) return page;
        const fromAtom = targetSim.atoms.find((a) => a.id === fromAtomId);
        const toAtom = targetSim.atoms.find((a) => a.id === toAtomId);
        if (!fromAtom || !toAtom) return page;

        const elFrom = getPeriodicElementByZ(fromAtom.z);
        const elTo = getPeriodicElementByZ(toAtom.z);
        const isIonic =
          (elFrom.category === 'metal' && elTo.category !== 'metal') ||
          (elTo.category === 'metal' && elFrom.category !== 'metal');

        const curBonds = [...(targetSim.bonds || [])];
        let nextAtoms = [...targetSim.atoms];
        const ts = Date.now();

        if (isIonic) {
          // Μεταφορά ηλεκτρονίου (Ετεροπολικός δεσμός)
          const donor = elFrom.category === 'metal' ? fromAtom : toAtom;
          const acceptor = donor.id === fromAtom.id ? toAtom : fromAtom;
          const donorEl = getPeriodicElementByZ(donor.z);
          const donorValence =
            (donorEl.shells[donorEl.shells.length - 1] || 1) +
            (donor.extraElectrons || 0);
          if (donorValence <= 0) return page;

          const existingIdx = curBonds.findIndex(
            (b) =>
              b.kind === 'ionic' &&
              b.fromAtomId === donor.id &&
              b.toAtomId === acceptor.id
          );
          if (existingIdx >= 0) {
            curBonds[existingIdx] = {
              ...curBonds[existingIdx],
              count: Math.min(3, curBonds[existingIdx].count + 1),
            };
          } else {
            curBonds.push({
              id: `abond-${ts}`,
              kind: 'ionic',
              fromAtomId: donor.id,
              toAtomId: acceptor.id,
              count: 1,
            });
          }
          nextAtoms = nextAtoms.map((a) => {
            if (a.id === donor.id)
              return { ...a, extraElectrons: (a.extraElectrons || 0) - 1 };
            if (a.id === acceptor.id)
              return { ...a, extraElectrons: (a.extraElectrons || 0) + 1 };
            return a;
          });
        } else {
          // Αμοιβαία συνεισφορά ζεύγους ηλεκτρονίων (Ομοιοπολικός δεσμός)
          const existingIdx = curBonds.findIndex(
            (b) =>
              b.kind === 'covalent' &&
              ((b.fromAtomId === fromAtomId && b.toAtomId === toAtomId) ||
                (b.fromAtomId === toAtomId && b.toAtomId === fromAtomId))
          );
          if (existingIdx >= 0) {
            curBonds[existingIdx] = {
              ...curBonds[existingIdx],
              count: curBonds[existingIdx].count >= 3 ? 1 : curBonds[existingIdx].count + 1,
            };
          } else {
            curBonds.push({
              id: `abond-${ts}`,
              kind: 'covalent',
              fromAtomId,
              toAtomId,
              count: 1,
            });
          }
        }

        const normalizedNextAtoms = normalizeCovalentAtomPositions(nextAtoms, curBonds);
        const inferred = inferReactionFromCanvasAtoms(normalizedNextAtoms.map((a) => a.z));
        return {
          ...page,
          atomSims: (page.atomSims || []).map((s) =>
            s.id === simId
              ? {
                  ...s,
                  atoms: normalizedNextAtoms,
                  bonds: curBonds,
                  showReactionEquation: true,
                  reactionEquationText: s.reactionEquationText || inferred.equationDisplay,
                }
              : s
          ),
        };
      });
    },
    [updateActivePage]
  );

  const handleAtomSimAction = useCallback(
    (sim: AtomSimConfig | null, action: string) => {
      executeAtomSimAction(sim, action, {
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
    (targetPageIdx: number, sim: SpringSimConfig) => {
      const clampedIdx = Math.max(0, Math.min(activeNotebook.pages.length - 1, targetPageIdx));
      const targetPage = activeNotebook.pages[clampedIdx];
      if (!targetPage) return;

      setActivePageIndex(clampedIdx);
      activeDrawingPageIndexRef.current = clampedIdx;

      const pageTopY = getPageTopOffset(clampedIdx);
      const idSet = new Set(
        [sim.eqSpringStrokeId, sim.massStrokeId, sim.naturalSpringStrokeId, sim.supportStrokeId].filter(
          Boolean
        ) as string[]
      );
      let minY = Infinity;
      let maxY = -Infinity;
      for (const s of targetPage.strokes) {
        if (!idSet.has(s.id)) continue;
        for (const p of s.points) {
          if (p.y < minY) minY = p.y;
          if (p.y > maxY) maxY = p.y;
        }
      }
      const simCenterY = Number.isFinite(minY)
        ? (minY + maxY) / 2
        : getPageLogicalHeight(targetPage) * 0.45;
      const docTargetY = pageTopY + simCenterY;
      const wsHeight = workspaceRef.current?.clientHeight || window.innerHeight || 820;
      const targetPanY = Math.min(40, Math.round(wsHeight * 0.44 - docTargetY * zoomRef.current));
      const startPanY = panRef.current.y;

      if (simScrollAnimRef.current !== null) {
        cancelAnimationFrame(simScrollAnimRef.current);
        simScrollAnimRef.current = null;
      }

      if (Math.abs(targetPanY - startPanY) < 2) {
        applyPaperTransformDirect(zoomRef.current, 0, targetPanY, true);
        return;
      }

      const startTime = performance.now();
      const duration = 420;
      const step = (now: number) => {
        const t = Math.min(1, (now - startTime) / duration);
        const ease = 1 - Math.pow(1 - t, 3);
        const curPanY = startPanY + (targetPanY - startPanY) * ease;
        applyPaperTransformDirect(zoomRef.current, 0, curPanY, t >= 1);
        if (t < 1) {
          simScrollAnimRef.current = requestAnimationFrame(step);
        } else {
          simScrollAnimRef.current = null;
        }
      };
      simScrollAnimRef.current = requestAnimationFrame(step);
    },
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
    (entry: ExternalSimJumpTarget) => {
      const nb = activeNotebookLiveRef.current;
      if (!nb || nb.id !== entry.notebookId) return;
      const clampedIdx = Math.max(0, Math.min(nb.pages.length - 1, entry.pageIdx));
      const targetPage = nb.pages[clampedIdx];
      if (!targetPage) return;

      setActivePageIndex(clampedIdx);
      activeDrawingPageIndexRef.current = clampedIdx;
      activePageIndexLiveRef.current = clampedIdx;

      const pageTopY = getPageTopOffset(clampedIdx);
      let minY = Infinity;
      let maxY = -Infinity;
      if (entry.strokeIds && entry.strokeIds.length > 0) {
        const idSet = new Set(entry.strokeIds);
        for (const s of targetPage.strokes) {
          if (!idSet.has(s.id)) continue;
          for (const p of s.points) {
            if (p.y < minY) minY = p.y;
            if (p.y > maxY) maxY = p.y;
          }
        }
      }
      const simCenterY = Number.isFinite(minY)
        ? (minY + maxY) / 2
        : typeof entry.centerY === 'number' && Number.isFinite(entry.centerY)
        ? entry.centerY
        : getPageLogicalHeight(targetPage) * 0.45;
      const docTargetY = pageTopY + simCenterY;
      const wsHeight = workspaceRef.current?.clientHeight || window.innerHeight || 820;
      const targetPanY = Math.min(40, Math.round(wsHeight * 0.45 - docTargetY * zoomRef.current));
      const startPanY = panRef.current.y;
      const curPanX = panRef.current.x;

      if (simScrollAnimRef.current !== null) {
        cancelAnimationFrame(simScrollAnimRef.current);
        simScrollAnimRef.current = null;
      }
      if (Math.abs(targetPanY - startPanY) < 3) {
        applyPaperTransformDirect(zoomRef.current, curPanX, targetPanY, true, true);
        return;
      }
      const startTime = performance.now();
      const duration = 420;
      const step = (now: number) => {
        const t = Math.min(1, (now - startTime) / duration);
        const ease = 1 - Math.pow(1 - t, 3);
        const curPanY = startPanY + (targetPanY - startPanY) * ease;
        applyPaperTransformDirect(zoomRef.current, curPanX, curPanY, t >= 1, t >= 1);
        if (t < 1) {
          simScrollAnimRef.current = requestAnimationFrame(step);
        } else {
          simScrollAnimRef.current = null;
        }
      };
      simScrollAnimRef.current = requestAnimationFrame(step);
    },
    [getPageTopOffset, applyPaperTransformDirect]
  );

  const jumpToExternalSim = useCallback(
    (entry: ExternalSimJumpTarget) => {
      const targetNb = notebooksRef.current.find((n) => n.id === entry.notebookId);
      if (!targetNb) return;

      // Activate the specific simulation on its page inside the target notebook
      const nextNbs = notebooksRef.current.map((nb) => {
        if (nb.id !== entry.notebookId) return nb;
        return {
          ...nb,
          pages: nb.pages.map((p) => {
            if (p.id !== entry.pageId) return p;
            if (entry.category === 'circuits') return { ...p, activeCircuitSimId: entry.simId };
            if (entry.category === 'springs') return { ...p, activeSpringSimId: entry.simId };
            if (entry.category === 'forces') return { ...p, activeForceSimId: entry.simId };
            if (entry.category === 'heat') return { ...p, activeHeatSimId: entry.simId };
            if (entry.category === 'atoms') return { ...p, activeAtomSimId: entry.simId };
            return p;
          }),
        };
      });
      notebooksRef.current = nextNbs;
      const updatedTargetNb = nextNbs.find((n) => n.id === entry.notebookId);
      if (updatedTargetNb) {
        activeNotebookLiveRef.current = updatedTargetNb;
      }
      setNotebooks(nextNbs);
      setSelectedStrokeIds([]);

      if (entry.category === 'circuits') {
        lastDetectedSimIdRef.current = entry.simId;
        setSimCircuitSwitchClosed(Boolean(entry.switchClosed));
      } else if (entry.category === 'forces' && entry.forceMode) {
        setForceSimSubTab(entry.forceMode);
      }

      const isSameNotebook = activeNotebook.id === entry.notebookId;
      setOpenNotebookIds((prev) =>
        prev.includes(entry.notebookId) ? prev : [...prev, entry.notebookId]
      );
      setViewMode('editor');
      setActiveNotebookId(entry.notebookId);
      setActivePageIndex(entry.pageIdx);
      activeDrawingPageIndexRef.current = entry.pageIdx;
      activePageIndexLiveRef.current = entry.pageIdx;

      if (isSameNotebook) {
        window.requestAnimationFrame(() => {
          performScrollToSimOnActiveNotebook(entry);
        });
      } else {
        pendingExternalSimScrollRef.current = entry;
      }
      showToast(
        `📂 Άνοιγμα: ${entry.notebookFolder || 'Γενικά'} / ${entry.notebookTitle} (Σελ. ${entry.pageIdx + 1}) → ${entry.simName}`
      );
    },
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

  const getCombinedHookeRowsForPage = (
    page: NotePage,
    activeSim: SpringSimConfig
  ): HookeMeasurementRow[] => {
    const oneMmPx = 4.6;
    const pW = getPageLogicalWidth(page);
    const allSims = getValidSpringSims(page);
    const plottedSet = new Set<number>(activeSim.hookePlottedWeights || []);
    for (const sm of allSims) {
      for (const w of sm.hookePlottedWeights || []) {
        plottedSet.add(w);
      }
    }

    const byWeight = new Map<number, HookeMeasurementRow>();
    const allSprings = page.strokes.filter((s) => s.shapeType === 'spring');

    for (const sp of allSprings) {
      const ptr = page.strokes.find(
        (s) => s.attachedToSpringId === sp.id && s.points.length >= 2
      );
      if (!ptr) continue;
      const readout = computeRulerPointerReadout(ptr, 0, 0, pW, page);
      if (!readout) continue;

      const spInfo = getSpringTerminalsAndWidthVec(sp);
      const sm = allSims.find((m) => m.eqSpringStrokeId === sp.id);
      const ptrColor = ptr.color || '#dc2626';

      if (sm) {
        const chainCount = getWeightChainIds(page, sm.massStrokeId).length;
        const forceN = chainCount * 1.0;
        const smL0Mm = Math.round(sm.naturalLengthPx / oneMmPx);
        const smDeltaLMm = Math.round(Math.abs(spInfo.length - sm.naturalLengthPx) / oneMmPx);
        const smCurLMm = smL0Mm + smDeltaLMm;
        byWeight.set(chainCount, {
          id: `hm-live-${sp.id}-${chainCount}`,
          weightsCount: chainCount,
          forceN,
          lengthMm: smCurLMm,
          deltaLMm: smDeltaLMm,
          plotted: plottedSet.has(chainCount),
          springStrokeId: sp.id,
          pointerColor: ptrColor,
        });
      } else {
        const spLMm = Math.round(spInfo.length / oneMmPx);
        byWeight.set(0, {
          id: `hm-live-${sp.id}-0`,
          weightsCount: 0,
          forceN: 0,
          lengthMm: spLMm,
          deltaLMm: 0,
          plotted: plottedSet.has(0),
          springStrokeId: sp.id,
          pointerColor: ptrColor,
        });
      }
    }

    return Array.from(byWeight.values()).sort(
      (a, b) => a.weightsCount - b.weightsCount || a.deltaLMm - b.deltaLMm
    );
  };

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

  const getReferenceNaturalLengthPxForSpring = (
    page: NotePage,
    springId: string,
    fixedPt: { x: number; y: number },
    freePt: { x: number; y: number },
    fallbackNatLen: number
  ): number => {
    const dLen = Math.max(12, Math.hypot(freePt.x - fixedPt.x, freePt.y - fixedPt.y));
    const uy = (freePt.y - fixedPt.y) / dLen;
    if (uy <= 0.78) return fallbackNatLen;

    const validSims = getValidSpringSims(page);
    const simSpringIds = new Set<string>();
    for (const sm of validSims) {
      if (sm.eqSpringStrokeId) simSpringIds.add(sm.eqSpringStrokeId);
      if (sm.naturalSpringStrokeId) simSpringIds.add(sm.naturalSpringStrokeId);
    }

    // 1. Prefer an unloaded vertical reference spring hanging from the same ceiling row (Φυσικό Μήκος = 0 cm)
    let bestUnloadedFreeY: number | null = null;
    let bestHasPtr = false;
    let bestDistX = Infinity;

    for (const s of page.strokes) {
      if (s.shapeType !== 'spring' || s.id === springId || simSpringIds.has(s.id)) continue;
      const uInfo = getSpringTerminalsAndWidthVec(s);
      const uFixedEnd =
        s.springSupport?.fixedEnd || (uInfo.startTerm.y <= uInfo.endTerm.y ? 'start' : 'end');
      const uFixed = uFixedEnd === 'start' ? uInfo.startTerm : uInfo.endTerm;
      const uFree = uFixedEnd === 'start' ? uInfo.endTerm : uInfo.startTerm;
      const uLen = Math.max(12, uInfo.length);
      const uUy = (uFree.y - uFixed.y) / uLen;
      if (uUy <= 0.78) continue;
      if (Math.abs(uFixed.y - fixedPt.y) > 32) continue;
      const impliedNatLen = (uFree.y - fixedPt.y) / uy;
      if (impliedNatLen < 30 || Math.abs(impliedNatLen - fallbackNatLen) > 42) continue;

      const hasPtr = page.strokes.some((p) => p.attachedToSpringId === s.id);
      const distX = Math.abs(uFixed.x - fixedPt.x);
      if (
        bestUnloadedFreeY === null ||
        (hasPtr && !bestHasPtr) ||
        (hasPtr === bestHasPtr && distX < bestDistX)
      ) {
        bestUnloadedFreeY = uFree.y;
        bestHasPtr = hasPtr;
        bestDistX = distX;
      }
    }

    if (bestUnloadedFreeY !== null) {
      return (bestUnloadedFreeY - fixedPt.y) / uy;
    }

    // 2. Otherwise, if multiple loaded Hooke springs hang from the same ceiling row, share a common y0 baseline
    for (const sm of validSims) {
      if (sm.showAmplitudeLines) continue;
      const otherSp = page.strokes.find((s) => s.id === sm.eqSpringStrokeId);
      if (!otherSp) continue;
      const oInfo = getSpringTerminalsAndWidthVec(otherSp);
      const oFixed = sm.fixedEnd === 'start' ? oInfo.startTerm : oInfo.endTerm;
      const oFree = sm.fixedEnd === 'start' ? oInfo.endTerm : oInfo.startTerm;
      const oLen = Math.max(12, oInfo.length);
      const oUy = (oFree.y - oFixed.y) / oLen;
      if (oUy <= 0.78) continue;
      if (Math.abs(oFixed.y - fixedPt.y) > 32) continue;
      const targetY0 = oFixed.y + oUy * sm.naturalLengthPx;
      const impliedNatLen = (targetY0 - fixedPt.y) / uy;
      if (impliedNatLen >= 30 && Math.abs(impliedNatLen - fallbackNatLen) <= 42) {
        return impliedNatLen;
      }
    }

    return fallbackNatLen;
  };

  // Automatically normalize any Hooke-mode springs and hooked-weights (25x48px) on the active page so 1, 2, 3, 4 weights (m = 0,1 kg, g = 10 m/s²)
  // stretch by exact 10 mm (1 cm = 46 px), 20 mm (2 cm = 92 px), 30 mm (3 cm = 138 px), 40 mm (4 cm = 184 px)!
  useEffect(() => {
    if (isSpringSimulating || springSettleAnim || isDrawingRef.current) return;
    const sims = getValidSpringSims(activePage);
    if (
      sims.length === 0 &&
      !activePage.strokes.some((s) => s.shapeType === 'hooked-weight')
    ) {
      return;
    }
    const hasOversizedHookedWeight = activePage.strokes.some((s) => {
      if (s.shapeType !== 'hooked-weight') return false;
      const b = getStrokeBounds(s);
      return Math.abs(b.maxX - b.minX - 25) > 1.5 || Math.abs(b.maxY - b.minY - 48) > 1.5;
    });
    const needsSimSync = sims.some((sm) => {
      if (sm.showAmplitudeLines) return false;
      const eqSp = activePage.strokes.find((s) => s.id === sm.eqSpringStrokeId);
      const massSt = activePage.strokes.find((s) => s.id === sm.massStrokeId);
      if (!eqSp || !massSt) return false;
      const chainCount = getWeightChainIds(activePage, sm.massStrokeId).length;
      if (chainCount <= 0) return false;
      const expectedMass = chainCount * 1.0;
      const spInfo = getSpringTerminalsAndWidthVec(eqSp);
      const fixedPt = sm.fixedEnd === 'start' ? spInfo.startTerm : spInfo.endTerm;
      const freePt = sm.fixedEnd === 'start' ? spInfo.endTerm : spInfo.startTerm;
      const dLen = Math.max(12, spInfo.length);
      const ux = (freePt.x - fixedPt.x) / dLen;
      const uy = (freePt.y - fixedPt.y) / dLen;
      const refNatLen = getReferenceNaturalLengthPxForSpring(
        activePage,
        eqSp.id,
        fixedPt,
        freePt,
        sm.naturalLengthPx
      );
      const expectedEqLen = computeEquilibriumLengthPx(
        refNatLen,
        ux,
        uy,
        expectedMass,
        1.0
      );
      return (
        Math.abs(spInfo.length - expectedEqLen) > 0.5 ||
        Math.abs(sm.naturalLengthPx - refNatLen) > 0.5 ||
        Math.abs(sm.mass - expectedMass) > 0.01 ||
        Math.abs(sm.stiffness - 1.0) > 0.01
      );
    });

    if (!needsSimSync && !hasOversizedHookedWeight) return;

    updateActivePage((page) => {
      let curPage: NotePage = {
        ...page,
        strokes: page.strokes.map((s) => {
          if (s.shapeType !== 'hooked-weight') return s;
          const b = getStrokeBounds(s);
          if (Math.abs(b.maxX - b.minX - 25) <= 1.5 && Math.abs(b.maxY - b.minY - 48) <= 1.5) {
            return s;
          }
          return scaleAndMoveMassStrokeToBox(
            s,
            (b.minX + b.maxX) / 2,
            (b.minY + b.maxY) / 2,
            25,
            48
          );
        }),
      };
      const curActiveId = page.activeSpringSimId;
      for (const sm of getValidSpringSims(curPage)) {
        if (sm.showAmplitudeLines) continue;
        const eqSp = curPage.strokes.find((s) => s.id === sm.eqSpringStrokeId);
        if (!eqSp) continue;
        const chainCount = getWeightChainIds(curPage, sm.massStrokeId).length;
        if (chainCount <= 0) continue;
        const expectedMass = chainCount * 1.0;
        const spInfo = getSpringTerminalsAndWidthVec(eqSp);
        const fixedPt = sm.fixedEnd === 'start' ? spInfo.startTerm : spInfo.endTerm;
        const freePt = sm.fixedEnd === 'start' ? spInfo.endTerm : spInfo.startTerm;
        const refNatLen = getReferenceNaturalLengthPxForSpring(
          curPage,
          eqSp.id,
          fixedPt,
          freePt,
          sm.naturalLengthPx
        );
        curPage = applySpringSimParametersToStrokes(curPage, {
          ...sm,
          naturalLengthPx: refNatLen,
          baseMassWidthPx: 25,
          baseMassHeightPx: 48,
          mass: expectedMass,
          stiffness: 1.0,
        });
      }
      return {
        ...curPage,
        activeSpringSimId: curActiveId || curPage.activeSpringSimId,
      };
    }, false);
  }, [activePage, isSpringSimulating, springSettleAnim, updateActivePage]);

  const snapAndAttachSpringToSupport = (
    springId: string,
    supportId: string,
    fixedEnd: 'start' | 'end',
    attachPt: { x: number; y: number }
  ) => {
    setSelectedHookeSpringId(springId);
    updateActivePage((page) => {
      const sp = page.strokes.find((s) => s.id === springId);
      const sup = page.strokes.find((s) => s.id === supportId);
      if (!sp || !sup) return page;

      const info = getSpringTerminalsAndWidthVec(sp);
      const curFixed = fixedEnd === 'start' ? info.startTerm : info.endTerm;
      const curFree = fixedEnd === 'start' ? info.endTerm : info.startTerm;
      let ux = (curFree.x - curFixed.x) / info.length;
      let uy = (curFree.y - curFixed.y) / info.length;

      // If support is a straight line segment, check if spring is nearly perpendicular to it and align cleanly at 90°!
      if (sup.points.length >= 2) {
        const p0 = sup.points[0];
        const p1 = sup.points[sup.points.length - 1];
        const sdx = p1.x - p0.x;
        const sdy = p1.y - p0.y;
        const sLen = Math.hypot(sdx, sdy);
        if (sLen >= 20) {
          const tx = sdx / sLen;
          const ty = sdy / sLen;
          // Two unit normals to the support line
          const n1x = -ty;
          const n1y = tx;
          const dot1 = ux * n1x + uy * n1y;
          if (Math.abs(dot1) >= Math.cos((32 * Math.PI) / 180)) {
            const sign = dot1 >= 0 ? 1 : -1;
            ux = n1x * sign;
            uy = n1y * sign;
          }
        }
      }

      const newFixed = { x: attachPt.x, y: attachPt.y };
      const newFree = {
        x: newFixed.x + ux * info.length,
        y: newFixed.y + uy * info.length,
      };
      const newStart = fixedEnd === 'start' ? newFixed : newFree;
      const newEnd = fixedEnd === 'start' ? newFree : newFixed;
      const wVec = orientSpringWidthVec(ux, uy, info.springWidth, info.widthVec);
      const nextCorners = buildSpringQuadCorners(newStart, newEnd, wVec);

      const nextPageBase: NotePage = {
        ...page,
        strokes: syncAttachedPointersOnSpring(
          page.strokes.map((s) =>
            s.id === sp.id
              ? {
                  ...s,
                  points: nextCorners,
                  springSupport: { supportStrokeId: sup.id, fixedEnd },
                }
              : s
          ),
          sp.id,
          newFree
        ),
      };
      const existingSim = getValidSpringSims(nextPageBase).find(
        (sm) => sm.eqSpringStrokeId === sp.id
      );
      if (existingSim) {
        return applySpringSimParametersToStrokes(nextPageBase, {
          ...existingSim,
          supportStrokeId: sup.id,
          fixedEnd,
        });
      }
      return nextPageBase;
    }, true);
    showToast('🧲 Το ελατήριο συνδέθηκε μαγνητικά στη βάση στήριξης!');
  };

  const attachMassToSpringAndCreateEquilibriumClone = (...args: Parameters<ReturnType<typeof createAttachMassToSpringAndCreateEquilibriumClone>>) =>
    createAttachMassToSpringAndCreateEquilibriumClone({ applySpringSimParametersToStrokes, buildSpringQuadCorners, computeEquilibriumLengthPx, getNextDefaultSpringSimName, getReferenceNaturalLengthPxForSpring, getSpringTerminalsAndWidthVec, getStrokeBounds, getValidSpringSims, getWeightChainIds, orientSpringWidthVec, scaleAndMoveMassStrokeToBox, setActiveNodeStrokeId, setSelectedHookeSpringId, setSelectedStrokeIds, setSpringSettleAnim, showToast, springSettleAnimRef, syncAttachedPointersOnSpring, updateActivePage, upsertHookeMeasurementRow })(...args);

  const attachPointerToSpring = (springId: string, pointerId: string) => {
    setSelectedStrokeIds([]);
    setActiveNodeStrokeId(null);
    setSelectedHookeSpringId(springId);
    updateActivePage((page) => {
      const sp = page.strokes.find((s) => s.id === springId);
      const ptr = page.strokes.find((s) => s.id === pointerId);
      if (!sp || !ptr || ptr.points.length < 2) return page;

      const info = getSpringTerminalsAndWidthVec(sp);
      const existingSim = getValidSpringSims(page).find(
        (sm) => sm.eqSpringStrokeId === sp.id || sm.naturalSpringStrokeId === sp.id
      );
      const fixedEnd = existingSim?.fixedEnd || sp.springSupport?.fixedEnd || 'start';
      const freePt = fixedEnd === 'start' ? info.endTerm : info.startTerm;

      let pts = ptr.points.map((p) => ({ ...p }));
      const pFirst = pts[0];
      const pLast = pts[pts.length - 1];
      if (
        ptr.shapeType !== 'spring-pointer' &&
        Math.hypot(pLast.x - freePt.x, pLast.y - freePt.y) <
          Math.hypot(pFirst.x - freePt.x, pFirst.y - freePt.y) - 8
      ) {
        pts = [...pts].reverse();
      }
      const dirX = pts[pts.length - 1].x >= pts[0].x ? 1 : -1;
      const rawHorizSpan = Math.abs(pts[pts.length - 1].x - pts[0].x);
      const ptrLen = rawHorizSpan >= 42 && rawHorizSpan <= 78 ? rawHorizSpan : 55;
      const endX = freePt.x + dirX * ptrLen;
      const shiftedPts: BezierPoint[] = [
        { x: freePt.x, y: freePt.y, pressure: 0.7 },
        {
          x: endX,
          y: freePt.y,
          cx: (freePt.x + endX) / 2,
          cy: freePt.y,
          pressure: 0.7,
        },
      ];

      const springPtrPalette = ['#dc2626', '#9333ea', '#16a34a', '#2563eb', '#ea580c'];
      const usedPtrColors = new Set(
        page.strokes
          .filter((s) => s.id !== ptr.id && Boolean(s.attachedToSpringId) && s.color)
          .map((s) => s.color.toLowerCase())
      );
      const curColLower = (ptr.color || '').toLowerCase();
      const isDefaultDarkColor =
        !curColLower ||
        curColLower === '#111827' ||
        curColLower === '#000000' ||
        curColLower === '#0f172a' ||
        curColLower === '#1e293b' ||
        curColLower === '#334155';
      const nextPtrColor =
        !isDefaultDarkColor && !usedPtrColors.has(curColLower)
          ? ptr.color
          : springPtrPalette.find((c) => !usedPtrColors.has(c.toLowerCase())) ||
            springPtrPalette[usedPtrColors.size % springPtrPalette.length];

      return {
        ...page,
        activeSpringSimId: existingSim ? existingSim.id : page.activeSpringSimId,
        strokes: page.strokes.map((s) =>
          s.id === ptr.id
            ? {
                ...s,
                shapeType: 'spring-pointer',
                color: nextPtrColor,
                arrowEnd: true,
                attachedToSpringId: sp.id,
                points: shiftedPts,
              }
            : s
        ),
      };
    }, true);
    showToast('📍 Ο δείκτης συνδέθηκε στο ελατήριο!');
  };

  const getEffectiveRulerGeometry = (
    rState: PageRulerState,
    pW: number,
    pH: number
  ): {
    userLength: number;
    effectiveRulerW: number;
    maxLenToPageEdge: number;
    rulerH: number;
    originX: number;
    originY: number;
    centerX: number;
    centerY: number;
    cosA: number;
    sinA: number;
  } => {
    const defaultLen = Math.round(pW * 0.8);
    const userLength = Math.max(69, Math.min(Math.max(pW, pH), rState.lengthPx ?? defaultLen));
    const rulerH = 54;
    const rad = (rState.angle * Math.PI) / 180;
    const cosA = Math.cos(rad);
    const sinA = Math.sin(rad);
    const EDGE_PAD = 0; // Allow the ruler's 0-end & far-end to sit flush right at the page edge without spilling outside
    const marginX = Math.abs(sinA) * (rulerH / 2) + EDGE_PAD;
    const marginY = Math.abs(cosA) * (rulerH / 2) + EDGE_PAD;

    const rawOriginX = rState.x - (userLength / 2) * cosA;
    const rawOriginY = rState.y - (userLength / 2) * sinA;
    const originX = Math.max(marginX, Math.min(pW - marginX, rawOriginX));
    const originY = Math.max(marginY, Math.min(pH - marginY, rawOriginY));

    let maxLenToPageEdge = Math.max(pW, pH) * 1.5;
    if (cosA > 1e-4) {
      maxLenToPageEdge = Math.min(maxLenToPageEdge, (pW - marginX - originX) / cosA);
    } else if (cosA < -1e-4) {
      maxLenToPageEdge = Math.min(maxLenToPageEdge, (marginX - originX) / cosA);
    }
    if (sinA > 1e-4) {
      maxLenToPageEdge = Math.min(maxLenToPageEdge, (pH - marginY - originY) / sinA);
    } else if (sinA < -1e-4) {
      maxLenToPageEdge = Math.min(maxLenToPageEdge, (marginY - originY) / sinA);
    }
    maxLenToPageEdge = Math.max(69, Math.floor(maxLenToPageEdge));

    const effectiveRulerW = Math.max(69, Math.min(userLength, maxLenToPageEdge));
    const centerX = originX + (effectiveRulerW / 2) * cosA;
    const centerY = originY + (effectiveRulerW / 2) * sinA;

    return {
      userLength,
      effectiveRulerW,
      maxLenToPageEdge,
      rulerH,
      originX,
      originY,
      centerX,
      centerY,
      cosA,
      sinA,
    };
  };

  const computeRulerPointerReadout = (...args: Parameters<ReturnType<typeof createComputeRulerPointerReadout>>) =>
    createComputeRulerPointerReadout({ DEFAULT_PAGE_RULER_STATE, activePage, getEffectiveRulerGeometry, rulersByPageId })(...args);

  const syncRulerPointerDomReadout = (ptrStroke: StrokeObject, dispDx: number, dispDy: number) => {
    const lineEl = document.querySelector(
      `[data-ruler-ptr-line="${ptrStroke.id}"]`
    ) as HTMLElement | null;
    const badgeEl = document.querySelector(
      `[data-ruler-ptr-badge="${ptrStroke.id}"]`
    ) as HTMLElement | null;
    const dashEl = document.querySelector(
      `[data-ruler-ptr-dash="${ptrStroke.id}"]`
    ) as HTMLElement | null;
    if (!lineEl && !badgeEl && !dashEl) return;
    const info = computeRulerPointerReadout(ptrStroke, dispDx, dispDy);
    if (!info) {
      if (lineEl) lineEl.style.display = 'none';
      if (badgeEl) badgeEl.style.display = 'none';
      if (dashEl) dashEl.style.display = 'none';
      return;
    }
    if (lineEl) {
      lineEl.style.display = 'block';
      lineEl.style.left = `${info.clampedXPos}px`;
      lineEl.style.backgroundColor = info.ptrColor;
    }
    if (badgeEl) {
      badgeEl.style.display = 'flex';
      badgeEl.style.left = `${info.badgeX}px`;
      badgeEl.style.top = `${info.badgeY}px`;
      badgeEl.style.color = info.ptrColor;
      badgeEl.style.borderColor = info.ptrColor;
      const arrSpan = badgeEl.querySelector('[data-ruler-ptr-arr="true"]') as HTMLElement | null;
      if (arrSpan) {
        arrSpan.style.color = info.ptrColor;
      }
      const valSpan = badgeEl.querySelector('[data-ruler-ptr-val="true"]');
      if (valSpan) {
        valSpan.textContent = info.cmStr;
      }
    }
    if (dashEl) {
      if (info.isLockedAtZero && info.dashLen > 1) {
        dashEl.style.display = 'block';
        dashEl.style.left = `${info.tipX}px`;
        dashEl.style.top = `${info.tipY}px`;
        dashEl.style.width = `${info.dashLen}px`;
        dashEl.style.transform = `translateY(-50%) rotate(${info.dashAngleDeg}deg)`;
        const svgEl = dashEl.querySelector('svg');
        if (svgEl) {
          svgEl.setAttribute('width', `${Math.max(1, info.dashLen)}`);
        }
        const svgLine = dashEl.querySelector('[data-ruler-ptr-dash-svgline="true"]');
        if (svgLine) {
          svgLine.setAttribute('x2', `${Math.max(1, info.dashLen)}`);
          svgLine.setAttribute('stroke', info.ptrColor);
        }
      } else {
        dashEl.style.display = 'none';
      }
    }
  };

  const attachWeightToWeightChain = (parentWeightId: string, childWeightId: string) => {
    let didScheduleSettle = false;
    setSelectedStrokeIds([]);
    setActiveNodeStrokeId(null);
    updateActivePage((page) => {
      const parentSt = page.strokes.find((s) => s.id === parentWeightId);
      const childSt = page.strokes.find((s) => s.id === childWeightId);
      if (!parentSt || !childSt || parentSt.id === childSt.id) return page;

      // Prevent circular attachment
      const childSubChain = getWeightChainIds(page, childSt.id);
      if (childSubChain.includes(parentSt.id)) return page;

      const rootIdBefore = getWeightChainRootId(page, parentSt.id);
      const attachedSimBefore = getValidSpringSims(page).find(
        (sm) => sm.massStrokeId === rootIdBefore
      );
      let ux = 0;
      let uy = 1;
      if (attachedSimBefore) {
        const eqSp = page.strokes.find((s) => s.id === attachedSimBefore.eqSpringStrokeId);
        if (eqSp) {
          const spInfo = getSpringTerminalsAndWidthVec(eqSp);
          const fixedPt =
            attachedSimBefore.fixedEnd === 'start' ? spInfo.startTerm : spInfo.endTerm;
          const freePt =
            attachedSimBefore.fixedEnd === 'start' ? spInfo.endTerm : spInfo.startTerm;
          ux = (freePt.x - fixedPt.x) / spInfo.length;
          uy = (freePt.y - fixedPt.y) / spInfo.length;
        }
      }
      const halfSpanAlongAxis = (w: number, h: number) =>
        Math.abs(ux) * (w / 2) + Math.abs(uy) * (h / 2);

      const pb = getStrokeBounds(parentSt);
      const pw = Math.max(14, pb.maxX - pb.minX);
      const ph = Math.max(14, pb.maxY - pb.minY);
      const parentCx = (pb.minX + pb.maxX) / 2;
      const parentCy = (pb.minY + pb.maxY) / 2;
      const parentHalfSpan = halfSpanAlongAxis(pw, ph);
      let prevEndX = parentCx + ux * parentHalfSpan;
      let prevEndY = parentCy + uy * parentHalfSpan;

      const updatedMap = new Map<string, StrokeObject>();
      for (let k = 0; k < childSubChain.length; k++) {
        const subId = childSubChain[k];
        const subSt = page.strokes.find((s) => s.id === subId);
        if (!subSt) continue;
        const sb = getStrokeBounds(subSt);
        const sw = Math.max(14, sb.maxX - sb.minX);
        const sh = Math.max(14, sb.maxY - sb.minY);
        const subHalfSpan = halfSpanAlongAxis(sw, sh);
        const hookOverlap = subSt.shapeType === 'hooked-weight' ? -4 : 0;
        const targetCx = prevEndX + ux * (subHalfSpan + hookOverlap);
        const targetCy = prevEndY + uy * (subHalfSpan + hookOverlap);
        const movedSub = scaleAndMoveMassStrokeToBox(subSt, targetCx, targetCy, sw, sh);
        updatedMap.set(subId, {
          ...movedSub,
          attachedToWeightId: k === 0 ? parentSt.id : subSt.attachedToWeightId,
        });
        prevEndX = targetCx + ux * subHalfSpan;
        prevEndY = targetCy + uy * subHalfSpan;
      }

      const nextPage: NotePage = {
        ...page,
        strokes: page.strokes.map((s) => updatedMap.get(s.id) || s),
      };

      const rootId = getWeightChainRootId(nextPage, parentSt.id);
      const fullChain = getWeightChainIds(nextPage, rootId);
      const totalChainedCount = fullChain.length;

      // Check if the root weight of this chain is attached to a SpringSimConfig!
      const attachedSim = getValidSpringSims(nextPage).find((sm) => sm.massStrokeId === rootId);
      if (attachedSim) {
        const settledSimId = attachedSim.id;
        let prevSpringLengthPx = 0;
        const eqSp = nextPage.strokes.find((s) => s.id === attachedSim.eqSpringStrokeId);
        if (eqSp) {
          prevSpringLengthPx = getSpringTerminalsAndWidthVec(eqSp).length;
        }
        if (!didScheduleSettle) {
          didScheduleSettle = true;
          const nextAnim = {
            simId: settledSimId,
            startTime: performance.now(),
            fromLengthPx: prevSpringLengthPx > 0 ? prevSpringLengthPx : undefined,
          };
          springSettleAnimRef.current = nextAnim;
          queueMicrotask(() => {
            setSpringSettleAnim(nextAnim);
            showToast(
              `🪝 Συνδέθηκαν ${totalChainedCount} βαρίδια σε σειρά (m = ${(totalChainedCount * 0.1).toFixed(1).replace('.', ',')} kg, W = Fελ = ${totalChainedCount} N)`
            );
          });
        }
        const updatedSim: SpringSimConfig = {
          ...attachedSim,
          mass: Math.max(1.0, fullChain.length * 1.0),
        };
        return applySpringSimParametersToStrokes(nextPage, updatedSim);
      }

      if (!didScheduleSettle) {
        didScheduleSettle = true;
        queueMicrotask(() => {
          showToast(`🪝 Συνδέθηκαν ${totalChainedCount} βαρίδια σε σειρά!`);
        });
      }
      return nextPage;
    }, true);
  };

  const registerOrActivateSpringSimFromLasso = (): boolean => {
    const rawSelSet = new Set(selectedStrokeIds);
    const selStrokes = activePage.strokes.filter((s) => rawSelSet.has(s.id));
    const springsInSel = selStrokes.filter((s) => s.shapeType === 'spring');
    if (springsInSel.length === 0) {
      showToast('🎯 Επιλέξτε με το Λάσο στο χαρτί το ελατήριο και το βαρίδιο και πατήστε «+ Νέο Ελατήριο»!');
      return false;
    }

    // Check if any selected spring already belongs to a SpringSimConfig
    const existing = getValidSpringSims(activePage).find((sm) =>
      springsInSel.some(
        (sp) => sp.id === sm.eqSpringStrokeId || sp.id === sm.naturalSpringStrokeId
      )
    );
    if (existing) {
      updateActivePage((page) => ({ ...page, activeSpringSimId: existing.id }), false);
      setSelectedStrokeIds([]);
      setSimActiveCategory('springs');
      setShowSimulationPanel(true);
      showToast(`🌀 Ενεργοποιήθηκε το ελατήριο "${existing.name}"!`);
      return true;
    }

    // Look for a mass block strictly inside the user's Lasso selection
    const sp = springsInSel[springsInSel.length - 1];
    const info = getSpringTerminalsAndWidthVec(sp);
    const massShapes = ['hooked-weight', 'rectangle', 'ellipse', 'circle', 'parallelogram', 'trapezoid', 'cuboid', 'sphere', 'shaded-cuboid', 'shaded-cylinder', 'shaded-sphere', 'shaded-pyramid'];
    const mass = selStrokes.find((s) => s.id !== sp.id && massShapes.includes(s.shapeType || ''));
    const pointerInSel = selStrokes.find(
      (s) =>
        s.id !== sp.id &&
        (s.shapeType === 'spring-pointer' || s.shapeType === 'arrow' || Boolean(s.arrowEnd))
    );

    if (mass) {
      pushUndoSnapshot(activePage);
      withSuppressedUndo(() => attachMassToSpringAndCreateEquilibriumClone(sp.id, mass.id));
      if (pointerInSel) {
        withSuppressedUndo(() => attachPointerToSpring(sp.id, pointerInSel.id));
      }
      return true;
    }

    // If only a spring was selected without a mass block, create a clean grey mass block and attach it in ONE Undo step!
    pushUndoSnapshot(activePage);
    const fixedEnd: 'start' | 'end' = sp.springSupport?.fixedEnd || 'start';
    const freePt = fixedEnd === 'start' ? info.endTerm : info.startTerm;
    const fixedPt = fixedEnd === 'start' ? info.startTerm : info.endTerm;
    const ux = (freePt.x - fixedPt.x) / info.length;
    const uy = (freePt.y - fixedPt.y) / info.length;
    const bw = 69;
    const bh = 46;
    const mCx = freePt.x + ux * (bw / 2);
    const mCy = freePt.y + uy * (bh / 2);
    const newMassId = `mass-auto-${Date.now()}`;
    const newMassStroke: StrokeObject = {
      id: newMassId,
      tool: 'pen',
      penType: 'ballpoint',
      color: '#0f172a',
      fillColor: '#cbd5e1',
      fillStyle: 'solid',
      fillTransparency: 45,
      width: 2.0,
      opacity: 1,
      lineStyle: 'solid',
      isShape: true,
      shapeType: 'rectangle',
      layerId: sp.layerId,
      points: [
        { x: mCx - bw / 2, y: mCy - bh / 2, pressure: 0.7 },
        { x: mCx + bw / 2, y: mCy - bh / 2, pressure: 0.7 },
        { x: mCx + bw / 2, y: mCy + bh / 2, pressure: 0.7 },
        { x: mCx - bw / 2, y: mCy + bh / 2, pressure: 0.7 },
        { x: mCx - bw / 2, y: mCy - bh / 2, pressure: 0.7 },
      ],
    };
    updateActivePage((page) => ({ ...page, strokes: [...page.strokes, newMassStroke] }), false);
    withSuppressedUndo(() => attachMassToSpringAndCreateEquilibriumClone(sp.id, newMassId));
    if (pointerInSel) {
      withSuppressedUndo(() => attachPointerToSpring(sp.id, pointerInSel.id));
    }
    return true;
  };

  const registerOrActivateSimFromLasso = (...args: Parameters<ReturnType<typeof createRegisterOrActivateSimFromLasso>>) =>
    createRegisterOrActivateSimFromLasso({ activePage, getNextDefaultSimName, handleStartCircuitCompletion, selectedStrokeIds, setActiveNodeStrokeId, setIsSimulating, setSelectedImageId, setSelectedImageIds, setSelectedStrokeIds, setShowSimulationPanel, setSimActiveCategory, setSimCircuitSwitchClosed, showSimulationPanel, showToast, simActiveCategory, simFlowDirection, simShowDarkWireTrack, simShowElectrons, simSpeedMultiplier, updateActivePage })(...args);

  const [editingSimId, setEditingSimId] = useState<string | null>(null);
  const [editingSimName, setEditingSimName] = useState<string>('');

  const evalCircuitProposalSpan = (
    prop: NonNullable<typeof circuitProposal>,
    span: NonNullable<typeof circuitProposal>['spans'][number]
  ): { x1: number; y1: number; x2: number; y2: number } => {
    if (span.kind === 'h-top') {
      const x1 = span.fixedX1 !== undefined ? span.fixedX1 : prop.xLeft;
      const x2 = span.fixedX2 !== undefined ? span.fixedX2 : prop.xRight;
      const y1 = prop.yTop + (span.yOffset || 0);
      const y2 = prop.yTop + (span.yOffset2 !== undefined ? span.yOffset2 : span.yOffset || 0);
      return { x1, y1, x2, y2 };
    }
    if (span.kind === 'h-bot') {
      const x1 = span.fixedX1 !== undefined ? span.fixedX1 : prop.xLeft;
      const x2 = span.fixedX2 !== undefined ? span.fixedX2 : prop.xRight;
      const y1 = prop.yBot + (span.yOffset || 0);
      const y2 = prop.yBot + (span.yOffset2 !== undefined ? span.yOffset2 : span.yOffset || 0);
      return { x1, y1, x2, y2 };
    }
    if (span.kind === 'v-left') {
      const swYCenter = (prop.yTop + prop.yBot) / 2;
      const swHalfGap = Math.min(21, Math.max(14, Math.abs(prop.yBot - prop.yTop) * 0.18));
      const swYTop = Math.round(swYCenter - swHalfGap);
      const swYBot = Math.round(swYCenter + swHalfGap);
      if (span.id === 'v-left-top') {
        const y1 = span.fixedY1 !== undefined ? span.fixedY1 : prop.yTop;
        const y2 = span.fixedY2 !== undefined ? span.fixedY2 : swYTop;
        return { x1: prop.xLeft, y1, x2: prop.xLeft, y2: Math.min(y2, swYTop) };
      }
      if (span.id === 'v-left-bot') {
        const y1 = span.fixedY1 !== undefined ? span.fixedY1 : swYBot;
        const y2 = span.fixedY2 !== undefined ? span.fixedY2 : prop.yBot;
        return { x1: prop.xLeft, y1: Math.max(y1, swYBot), x2: prop.xLeft, y2 };
      }
      const y1 = span.fixedY1 !== undefined ? span.fixedY1 : prop.yTop;
      const y2 = span.fixedY2 !== undefined ? span.fixedY2 : prop.yBot;
      return { x1: prop.xLeft, y1, x2: prop.xLeft, y2 };
    }
    const y1 =
      span.fixedY1 !== undefined
        ? span.fixedY1
        : prop.yTop + (prop.topRightYOffset || 0);
    const y2 =
      span.fixedY2 !== undefined
        ? span.fixedY2
        : prop.yBot + (prop.botRightYOffset || 0);
    return {
      x1: prop.xRight,
      y1,
      x2: prop.xRight,
      y2,
    };
  };

  const {
    handleStartCircuitCompletion,
    acceptCircuitCompletionProposal,
    cancelCircuitCompletionProposal,
    handleConvertActiveCircuitMode,
  } = createCircuitCompletionController({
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

  const getCircuitGlowSprites = () => {
    if (circuitGlowSpritesRef.current) return circuitGlowSpritesRef.current;
    if (typeof document === 'undefined') return null;

    const makeDotSprite = (fill: string, glow: string, r: number, blur: number, stroke?: string) => {
      const logicalSize = 36;
      const dpr = 2;
      const c = document.createElement('canvas');
      c.width = logicalSize * dpr;
      c.height = logicalSize * dpr;
      const sCtx = c.getContext('2d');
      if (sCtx) {
        sCtx.scale(dpr, dpr);
        const mid = logicalSize / 2;
        sCtx.save();
        sCtx.fillStyle = fill;
        sCtx.shadowColor = glow;
        sCtx.shadowBlur = blur;
        sCtx.beginPath();
        sCtx.arc(mid, mid, r, 0, Math.PI * 2);
        sCtx.fill();
        sCtx.restore();
        if (stroke) {
          sCtx.strokeStyle = stroke;
          sCtx.lineWidth = 1.6;
          sCtx.beginPath();
          sCtx.arc(mid, mid, r, 0, Math.PI * 2);
          sCtx.stroke();
        }
      }
      return c;
    };

    const haloCanvas = document.createElement('canvas');
    haloCanvas.width = 128;
    haloCanvas.height = 128;
    const hCtx = haloCanvas.getContext('2d');
    if (hCtx) {
      const grad = hCtx.createRadialGradient(64, 64, 5, 64, 64, 64);
      grad.addColorStop(0, 'rgba(254, 240, 138, 1)');
      grad.addColorStop(0.45, 'rgba(250, 204, 21, 0.62)');
      grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
      hCtx.fillStyle = grad;
      hCtx.beginPath();
      hCtx.arc(64, 64, 64, 0, Math.PI * 2);
      hCtx.fill();
    }

    circuitGlowSpritesRef.current = {
      electronGreen: makeDotSprite('#84cc16', '#4ade80', 4.8, 9),
      electronCyan: makeDotSprite('#38bdf8', '#0ea5e9', 4.8, 9),
      bulbHalo: haloCanvas,
      switchRed: makeDotSprite('#ef4444', 'rgba(239, 68, 68, 0.55)', 6.4, 6, '#fecaca'),
      switchGreen: makeDotSprite('#22c55e', 'rgba(34, 197, 94, 0.5)', 6.4, 6, '#bbf7d0'),
    };
    return circuitGlowSpritesRef.current;
  };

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

  useEffect(() => runSimCanvasLoopEffect({ activeChemCorrectionRef, activeNotebook, activePageIndexLiveRef, activePageLiveForSimRef, atomOverlayHitRef, atomReactionAnim, atomReactionAnimRef, autoSwitchHitRef, autoSwitchHitsRef, buildSpringQuadCorners, circuitAlignFlashStart, circuitProposal, computeEquilibriumLengthPx, draggingAtomHandleRef, draggingForceHandleRef, draggingProposalCornerRef, draggingSpringAmpHandleRef, draggingSpringGraphRef, draggingSpringGraphResizeRef, draggingSpringMassRef, drawStrokeOnContext, evalCircuitProposalSpan, forceOverlayHitRef, forceSimAnim, forceSimAnimRef, getActiveForceSim, getActiveSpringSim, getCircuitGlowSprites, getCombinedHookeRowsForPage, getPageTopOffset, getSpringTerminalsAndWidthVec, getStrokeBounds, getValidAtomSims, getWeightChainIds, heatSimLastFrameRef, heatSimLiveRef, heatSimSpeed, heatStopwatchLiveMsRef, heatStopwatchRunning, hookeLineAnim, isForceSimAtIntegerValues, isHeatSelectTool, isLassoTool, isLivePdfMode, isNearExactInt, isSimulating, isSpringPaused, isSpringSimulating, lastHeatIdlePageIdRef, lastHeatIdleSigRef, lastSpringRenderedDispRef, livePdfSimButtonsRef, mathGraphHandImgObjRef, mol3DAutoYawRef, pageHeight, pageWidth, panRef, pendulumPhysRef, prevSimDirtyRectRef, proposalOverlayHitRef, recent3DMoleculesRef, selectedHookeSpringId, selectedReactionSimIdRef, selectedSpringGraphKey, setAtomReactionAnim, setCircuitAlignFlashStart, setForceSimAnim, setHookeLineAnim, setSpringPhaseShiftAnim, setSpringSettleAnim, showHeatStopwatch, showSimulationPanel, simActiveCategory, simAnimOriginMsRef, simCanvasDirtyRef, simCanvasLastElRef, simCanvasRef, simCircuitSwitchClosed, simFlowDirection, simShowDarkWireTrack, simShowElectrons, simSpeedMultiplier, springOverlayHitRef, springPhaseShiftAnim, springSettleAnim, springSettleAnimRef, springSimElapsedRef, springSimLastFrameTimeRef, syncRulerPointerDomReadout, triggerForceSimStep, viewMode, wakeSimCanvasImplRef, workspaceRef, zoomRef, CANVAS_DPR }), [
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

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel('bestnotes_hdmi_live_v1');
    hdmiChannelRef.current = ch;
    if (!isCleanProjectorMode) {
      ch.onmessage = (ev) => {
        const d = ev.data;
        if (d?.type === 'hdmi-ready') {
          hasHdmiReceiverRef.current = true;
          if (latestHdmiPayloadRef.current) {
            ch.postMessage(latestHdmiPayloadRef.current);
          }
        } else if (d?.type === 'hdmi-bye') {
          hasHdmiReceiverRef.current = false;
        }
      };
      // Discover any already-open ?hdmi=1 projector window
      ch.postMessage({ type: 'hdmi-ping' });
    } else {
      ch.onmessage = (ev) => {
        const d = ev.data;
        if (d?.type === 'hdmi-ping') {
          ch.postMessage({ type: 'hdmi-ready' });
          return;
        }
        if (d?.type === 'sync-state') {
          if (d.activeNotebook && d.activeNotebook.id) {
            setNotebooks((prev) => {
              const exists = prev.some((n) => n.id === d.activeNotebook.id);
              return exists
                ? prev.map((n) => (n.id === d.activeNotebook.id ? d.activeNotebook : n))
                : [d.activeNotebook, ...prev];
            });
          }
          if (d.activeNotebookId) setActiveNotebookId(d.activeNotebookId);
          if (typeof d.activePageIndex === 'number') setActivePageIndex(d.activePageIndex);
          if (typeof d.isSimulating === 'boolean') setIsSimulating(d.isSimulating);
          if (typeof d.simCircuitSwitchClosed === 'boolean') {
            setSimCircuitSwitchClosed(d.simCircuitSwitchClosed);
          }
          if (typeof d.simShowElectrons === 'boolean') setSimShowElectrons(d.simShowElectrons);
          if (d.simParticleStyle) setSimParticleStyle(d.simParticleStyle);
          if (d.simFlowDirection) setSimFlowDirection(d.simFlowDirection);
          if (typeof d.simShowDarkWireTrack === 'boolean') {
            setSimShowDarkWireTrack(d.simShowDarkWireTrack);
          }
          if (typeof d.simSpeedMultiplier === 'number') {
            setSimSpeedMultiplier(d.simSpeedMultiplier);
          }
          setViewMode('editor');
        }
      };
      ch.postMessage({ type: 'hdmi-ready' });
    }
    return () => {
      if (isCleanProjectorMode) {
        try {
          ch.postMessage({ type: 'hdmi-bye' });
        } catch {
          // ignore
        }
      }
      hdmiChannelRef.current = null;
      ch.close();
    };
  }, [isCleanProjectorMode]);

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
  const findHoveredNodeOnStroke = (
    pt: { x: number; y: number },
    target: StrokeObject,
    hitRadius = 22
  ): {
    strokeId: string;
    nodeIdx: number;
    x: number;
    y: number;
    btnX: number;
    btnY: number;
    bezierBtnX: number;
    bezierBtnY: number;
  } | null => {
    if (!target || isShapeWithoutNodes(target) || target.shapeType === 'stickman' || target.shapeType === 'stickman-3d') return null;

    if (!target.isShape) {
      const keyIndices = getValidFreehandKeyNodeIndices(target);
      const isWeldedClosed =
        target.points[0]?.twist === 999 &&
        keyIndices.length >= 3 &&
        distance(target.points[0], target.points[target.points.length - 1]) <= 8;
      let bestK = -1;
      let bestDist = hitRadius;
      for (let k = 0; k < keyIndices.length; k++) {
        if (isWeldedClosed && k === keyIndices.length - 1) continue;
        const p = target.points[keyIndices[k]];
        if (p) {
          const d = distance(pt, p);
          if (d < bestDist) {
            bestDist = d;
            bestK = k;
          }
        }
      }
      if (bestK >= 0) {
        const p = target.points[keyIndices[bestK]];
        const s = 1 / Math.max(0.85, zoomRef.current);
        return {
          strokeId: target.id,
          nodeIdx: bestK,
          x: p.x,
          y: p.y,
          btnX: p.x + 32 * s,
          btnY: p.y - 30 * s,
          bezierBtnX: p.x - 32 * s,
          bezierBtnY: p.y - 30 * s,
        };
      }
      return null;
    }

    const isThreePtCurve =
      target.shapeType === 'parabola' ||
      target.shapeType === 'hyperbola' ||
      target.shapeType === 'arc';
    const isClosedPoly =
      ((target.shapeType === 'line' ||
        target.shapeType === 'sine' ||
        target.shapeType === 'cosine') &&
        target.points.length >= 3 &&
        target.points[0]?.twist === 999) ||
      target.shapeType === 'rectangle' ||
      target.shapeType === 'parallelogram' ||
      target.shapeType === 'trapezoid' ||
      target.shapeType === 'triangle' ||
      target.shapeType === 'cuboid' ||
      target.shapeType === 'cylinder' ||
      target.shapeType === 'sphere' ||
      target.shapeType === 'pyramid' ||
      target.shapeType === 'resistor' ||
      target.shapeType === 'spring';
    const nodeCount = isThreePtCurve
      ? Math.min(3, target.points.length)
      : isClosedPoly
      ? Math.max(1, target.points.length - 1)
      : target.points.length;

    let bestIdx = -1;
    let bestDist = hitRadius;
    for (let i = 0; i < nodeCount; i++) {
      const p = target.points[i];
      if (p) {
        const d = distance(pt, p);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
    }
    if (bestIdx >= 0) {
      const p = target.points[bestIdx];
      const s = 1 / Math.max(0.85, zoomRef.current);
      return {
        strokeId: target.id,
        nodeIdx: bestIdx,
        x: p.x,
        y: p.y,
        btnX: p.x + 32 * s,
        btnY: p.y - 30 * s,
        bezierBtnX: p.x - 32 * s,
        bezierBtnY: p.y - 30 * s,
      };
    }
    return null;
  };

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

  const getReferenceSnapBoxes = (
    excludeStrokeIds: string[],
    excludeImgIds: string[],
    excludeTxtIds: string[] = [],
    pageOverride?: NotePage
  ) => {
    const pageObj = pageOverride || activePage;
    const visibleLayerIds = new Set(pageObj.layers.filter((l) => l.visible).map((l) => l.id));
    const boxes: {
      minX: number;
      maxX: number;
      minY: number;
      maxY: number;
      cx: number;
      cy: number;
      isText?: boolean;
    }[] = [];

    for (const s of pageObj.strokes) {
      if (excludeStrokeIds.includes(s.id) || !visibleLayerIds.has(s.layerId)) continue;
      if (s.points.length < 2) continue;
      const b = getStrokeBounds(s);
      if (b.maxX - b.minX < 4 && b.maxY - b.minY < 4) continue;
      boxes.push({
        minX: b.minX,
        maxX: b.maxX,
        minY: b.minY,
        maxY: b.maxY,
        cx: (b.minX + b.maxX) / 2,
        cy: (b.minY + b.maxY) / 2,
      });
    }

    const pW = getPageLogicalWidth(pageObj);
    const pH = getPageLogicalHeight(pageObj);
    for (const im of pageObj.images || []) {
      if (excludeImgIds.includes(im.id) || !visibleLayerIds.has(im.layerId)) continue;
      // Skip full-page imported PDF sheets so we only snap to actual shapes/images on the canvas
      if (im.width * im.height > pW * pH * 0.72) continue;
      boxes.push({
        minX: im.x,
        maxX: im.x + im.width,
        minY: im.y,
        maxY: im.y + im.height,
        cx: im.x + im.width / 2,
        cy: im.y + im.height / 2,
      });
    }

    for (const t of pageObj.texts || []) {
      if (excludeTxtIds.includes(t.id) || !visibleLayerIds.has(t.layerId)) continue;
      if (!(t.text || '').trim()) continue;
      if (t.groupId?.startsWith('math-graph-grp-') || t.id.startsWith('math-graph-txt-')) continue;
      const tb = getTextAlignmentBox(t);
      if (tb.maxX - tb.minX < 2 || tb.maxY - tb.minY < 2) continue;
      boxes.push({
        ...tb,
        isText: true,
      });
    }

    return boxes;
  };

  const getSelectionCombinedBox = (
    strokeIds: string[],
    imgIds: string[],
    offsetX = 0,
    offsetY = 0,
    txtIds: string[] = []
  ): { minX: number; maxX: number; minY: number; maxY: number; cx: number; cy: number } | null => {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (const s of activePage.strokes) {
      if (!strokeIds.includes(s.id)) continue;
      const b = getStrokeBounds(s);
      if (b.minX < minX) minX = b.minX;
      if (b.maxX > maxX) maxX = b.maxX;
      if (b.minY < minY) minY = b.minY;
      if (b.maxY > maxY) maxY = b.maxY;
    }

    for (const im of activePage.images || []) {
      if (!imgIds.includes(im.id)) continue;
      if (im.x < minX) minX = im.x;
      if (im.x + im.width > maxX) maxX = im.x + im.width;
      if (im.y < minY) minY = im.y;
      if (im.y + im.height > maxY) maxY = im.y + im.height;
    }

    for (const t of activePage.texts || []) {
      if (!txtIds.includes(t.id)) continue;
      const tb = getTextAlignmentBox(t);
      if (tb.minX < minX) minX = tb.minX;
      if (tb.maxX > maxX) maxX = tb.maxX;
      if (tb.minY < minY) minY = tb.minY;
      if (tb.maxY > maxY) maxY = tb.maxY;
    }

    if (!Number.isFinite(minX) || !Number.isFinite(minY)) return null;
    const finalMinX = minX + offsetX;
    const finalMaxX = maxX + offsetX;
    const finalMinY = minY + offsetY;
    const finalMaxY = maxY + offsetY;
    return {
      minX: finalMinX,
      maxX: finalMaxX,
      minY: finalMinY,
      maxY: finalMaxY,
      cx: (finalMinX + finalMaxX) / 2,
      cy: (finalMinY + finalMaxY) / 2,
    };
  };

  const drawSmartAlignmentGuidesForBox = (...args: Parameters<ReturnType<typeof createDrawSmartAlignmentGuidesForBox>>) =>
    createDrawSmartAlignmentGuidesForBox({ activeCtxRef, activePage, clearActiveOverlay })(...args);

  textSmartAlignBridgeRef.current = {
    getReferenceSnapBoxes,
    drawSmartAlignmentGuidesForBox,
    clearActiveOverlay,
  };

  // Draws a crisp 1:1 Equal-Dimensions Visual Guide (Circle ◯ or Square □) when stretching a shape/ellipse/rectangle to 1:1 aspect ratio!
  // For small shapes (< 116px), hides long words ("Κύκλος"/"Τετράγωνο") and shows a crisp luminous 1:1 flash + compact "1:1" badge.
  const drawOneToOneSnapOverlay = (
    cx: number,
    cy: number,
    halfDim: number,
    angleRad: number,
    kind: 'circle' | 'square'
  ) => {
    clearActiveOverlay();
    const aCtx = activeCtxRef.current;
    if (!aCtx || halfDim < 4) return;

    const isCompactShape = halfDim < 58;

    aCtx.save();
    aCtx.translate(cx, cy);
    aCtx.rotate(angleRad);

    // 1. Luminous 1:1 flash outline (stronger brief-flash feel on compact shapes so lock is unmistakable without covering the shape!)
    aCtx.save();
    if (isCompactShape) {
      aCtx.shadowColor = 'rgba(124, 58, 237, 0.78)';
      aCtx.shadowBlur = 11;
      aCtx.fillStyle = 'rgba(139, 92, 246, 0.14)';
      aCtx.beginPath();
      if (kind === 'circle') {
        aCtx.arc(0, 0, halfDim, 0, Math.PI * 2);
      } else {
        aCtx.rect(-halfDim, -halfDim, halfDim * 2, halfDim * 2);
      }
      aCtx.fill();
    }
    aCtx.strokeStyle = isCompactShape ? 'rgba(124, 58, 237, 0.96)' : 'rgba(124, 58, 237, 0.85)';
    aCtx.lineWidth = isCompactShape ? 2.2 : 1.8;
    aCtx.setLineDash(isCompactShape ? [] : [6, 4]);
    aCtx.beginPath();
    if (kind === 'circle') {
      aCtx.arc(0, 0, halfDim, 0, Math.PI * 2);
    } else {
      aCtx.rect(-halfDim, -halfDim, halfDim * 2, halfDim * 2);
    }
    aCtx.stroke();
    aCtx.restore();

    // 2. Dashed equal-diameter / equal-side orthogonal axes (only on medium/large shapes to avoid clutter on tiny shapes)
    if (!isCompactShape) {
      aCtx.strokeStyle = 'rgba(139, 92, 246, 0.75)';
      aCtx.lineWidth = 1.5;
      aCtx.setLineDash([4, 4]);
      aCtx.beginPath();
      aCtx.moveTo(-halfDim, 0);
      aCtx.lineTo(halfDim, 0);
      aCtx.moveTo(0, -halfDim);
      aCtx.lineTo(0, halfDim);
      aCtx.stroke();
    }

    // 3. Double equality ticks ("||") on the horizontal and vertical half-axes
    aCtx.setLineDash([]);
    if (!isCompactShape && halfDim >= 24) {
      const rMid = halfDim * 0.56;
      const tickHalf = 5;
      const drawDoubleTick = (tx: number, ty: number, isHorizAxis: boolean) => {
        for (const off of [-2.4, 2.4]) {
          aCtx.strokeStyle = '#ffffff';
          aCtx.lineWidth = 3.4;
          aCtx.beginPath();
          if (isHorizAxis) {
            aCtx.moveTo(tx + off, ty - tickHalf);
            aCtx.lineTo(tx + off, ty + tickHalf);
          } else {
            aCtx.moveTo(tx - tickHalf, ty + off);
            aCtx.lineTo(tx + tickHalf, ty + off);
          }
          aCtx.stroke();

          aCtx.strokeStyle = '#7c3aed';
          aCtx.lineWidth = 1.8;
          aCtx.beginPath();
          if (isHorizAxis) {
            aCtx.moveTo(tx + off, ty - tickHalf);
            aCtx.lineTo(tx + off, ty + tickHalf);
          } else {
            aCtx.moveTo(tx - tickHalf, ty + off);
            aCtx.lineTo(tx + tickHalf, ty + off);
          }
          aCtx.stroke();
        }
      };
      drawDoubleTick(rMid, 0, true);
      drawDoubleTick(-rMid, 0, true);
      drawDoubleTick(0, rMid, false);
      drawDoubleTick(0, -rMid, false);
    }

    // 4. Upright badge: full "◯ Κύκλος (1:1)" / "□ Τετράγωνο (1:1)" for normal shapes; compact "1:1" flash pill for small shapes
    aCtx.rotate(-angleRad);
    aCtx.font = isCompactShape ? 'bold 10px sans-serif' : 'bold 11px sans-serif';
    const label = isCompactShape
      ? '1:1'
      : kind === 'circle'
      ? '◯ Κύκλος (1:1)'
      : '□ Τετράγωνο (1:1)';
    const tw = aCtx.measureText(label).width;
    const padX = isCompactShape ? 6 : 8;
    const pillH = isCompactShape ? 17 : 20;
    const badgeY = isCompactShape && halfDim < 28 ? -halfDim - pillH / 2 - 6 : 0;
    aCtx.fillStyle = isCompactShape ? 'rgba(124, 58, 237, 0.94)' : 'rgba(255, 255, 255, 0.95)';
    aCtx.strokeStyle = isCompactShape ? '#ffffff' : '#7c3aed';
    aCtx.lineWidth = 1.6;
    aCtx.beginPath();
    aCtx.roundRect(-tw / 2 - padX, badgeY - pillH / 2, tw + padX * 2, pillH, pillH / 2);
    aCtx.fill();
    aCtx.stroke();
    aCtx.fillStyle = isCompactShape ? '#ffffff' : '#5b21b6';
    aCtx.fillText(label, -tw / 2, badgeY + 3.5);

    aCtx.restore();
  };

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

  const handleUngroupSelected = () => {
    const effectiveImgIds =
      selectedImageIds.length > 0 ? selectedImageIds : selectedImageId ? [selectedImageId] : [];
    const effectiveTextIds =
      selectedLassoTextIds.length > 0
        ? selectedLassoTextIds
        : selectedTextId
        ? [selectedTextId]
        : [];
    if (
      selectedStrokeIds.length === 0 &&
      effectiveImgIds.length === 0 &&
      effectiveTextIds.length === 0
    ) {
      return;
    }
    const grpSet = new Set<string>();
    for (const s of activePage.strokes) {
      if (selectedStrokeIds.includes(s.id) && s.groupId) grpSet.add(s.groupId);
    }
    for (const im of activePage.images || []) {
      if (effectiveImgIds.includes(im.id) && im.groupId) grpSet.add(im.groupId);
    }
    for (const t of activePage.texts || []) {
      if (effectiveTextIds.includes(t.id) && t.groupId && !t.groupId.startsWith('math-graph-grp-')) {
        grpSet.add(t.groupId);
      }
    }
    const targetStrokes = activePage.strokes.filter(
      (s) => selectedStrokeIds.includes(s.id) || (s.groupId && grpSet.has(s.groupId))
    );
    const comps = getCircuitComponentsWithTerminals(targetStrokes);
    const isMacroCircuitGroup =
      comps.length > 1 ||
      (comps.length === 1 &&
        targetStrokes.some((s) => !comps[0].strokeIds.includes(s.id)));

    // Prevent ungrouping a single ready-made simulation component / stencil
    if (
      effectiveImgIds.length === 0 &&
      effectiveTextIds.length === 0 &&
      !isMacroCircuitGroup &&
      isReadyMadeSimComponent(targetStrokes, activePage)
    ) {
      showToast('ℹ️ Τα έτοιμα στοιχεία προσομοίωσης παραμένουν ενιαία σχήματα.');
      return;
    }

    const compGroupMap = new Map<string, string>();
    if (isMacroCircuitGroup) {
      for (const c of comps) {
        if (c.strokeIds.length > 1) {
          const subGrpId = `grp-comp-${c.kind}-${c.strokeIds[0]}`;
          for (const sid of c.strokeIds) {
            compGroupMap.set(sid, subGrpId);
          }
        }
      }
    }
    updateActivePage((page) => ({
      ...page,
      strokes: page.strokes.map((s) =>
        selectedStrokeIds.includes(s.id) || (s.groupId && grpSet.has(s.groupId))
          ? { ...s, groupId: compGroupMap.get(s.id) }
          : s
      ),
      images: (page.images || []).map((im) =>
        effectiveImgIds.includes(im.id) || (im.groupId && grpSet.has(im.groupId))
          ? { ...im, groupId: undefined }
          : im
      ),
      texts: (page.texts || []).map((t) =>
        effectiveTextIds.includes(t.id) ||
        (t.groupId && !t.groupId.startsWith('math-graph-grp-') && grpSet.has(t.groupId))
          ? { ...t, groupId: undefined }
          : t
      ),
    }));
    showToast('🔓 Ungroup ολοκληρώθηκε!');
  };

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
    (action: 'narrow' | 'widen' | 'symmetrize') => {
      const candidateIds =
        selectedStrokeIds.length > 0
          ? selectedStrokeIds
          : activeNodeStrokeId
          ? [activeNodeStrokeId]
          : lastCreatedShapeIdsRef.current;
      updateActivePage((page) => {
        const diag = resolveWaveAxesDiagram(page, candidateIds);
        if (!diag || !diag.guideTop || !diag.guideBottom) return page;
        const maxAllowedAmp = Math.max(12, Math.min(diag.tMid - 8, diag.axisLen - 8 - diag.tMid));
        const curTopAmp = Math.max(8, diag.tMid - diag.tTop);
        const curBotAmp = Math.max(8, diag.tBot - diag.tMid);
        let nextTopT = diag.tTop;
        let nextBotT = diag.tBot;
        if (action === 'symmetrize') {
          const avgAmp = Math.max(10, Math.min(maxAllowedAmp, (curTopAmp + curBotAmp) / 2));
          nextTopT = diag.tMid - avgAmp;
          nextBotT = diag.tMid + avgAmp;
        } else {
          const step = Math.max(6, Math.round(diag.axisLen * 0.055));
          const delta = action === 'narrow' ? -step : step;
          const newTopAmp = Math.max(10, Math.min(maxAllowedAmp, curTopAmp + delta));
          const newBotAmp = Math.max(10, Math.min(maxAllowedAmp, curBotAmp + delta));
          nextTopT = diag.tMid - newTopAmp;
          nextBotT = diag.tMid + newBotAmp;
        }
        const dTop = nextTopT - diag.tTop;
        const dBot = nextBotT - diag.tBot;
        return {
          ...page,
          strokes: page.strokes.map((s) => {
            if (s.groupId !== diag.groupId) return s;
            if (s.shapeType === 'wave-guide-top') {
              return {
                ...s,
                points: s.points.map((p) => ({
                  ...p,
                  x: p.x + dTop * diag.ux,
                  y: p.y + dTop * diag.uy,
                  cx: undefined,
                  cy: undefined,
                  inDx: undefined,
                  inDy: undefined,
                  outDx: undefined,
                  outDy: undefined,
                })),
              };
            }
            if (s.shapeType === 'wave-guide-bottom') {
              return {
                ...s,
                points: s.points.map((p) => ({
                  ...p,
                  x: p.x + dBot * diag.ux,
                  y: p.y + dBot * diag.uy,
                  cx: undefined,
                  cy: undefined,
                  inDx: undefined,
                  inDy: undefined,
                  outDx: undefined,
                  outDy: undefined,
                })),
              };
            }
            return s;
          }),
        };
      });
    },
    [selectedStrokeIds, activeNodeStrokeId, updateActivePage, resolveWaveAxesDiagram]
  );

  const applyWidthToSelection = useCallback(
    (w: number) => {
      setStrokeWidth(w);
      const baseIds =
        selectedStrokeIds.length > 0
          ? selectedStrokeIds
          : activeNodeStrokeId
          ? [activeNodeStrokeId]
          : activeTool === 'shape' && lastCreatedShapeIdsRef.current.length > 0
          ? lastCreatedShapeIdsRef.current
          : [];
      if (baseIds.length === 0) return;

      updateActivePage((page) => {
        const baseSet = new Set(baseIds);
        const fullMathGroups = new Set(
          page.strokes
            .filter(
              (s) =>
                baseSet.has(s.id) &&
                s.groupId?.startsWith('math-graph-grp-') &&
                (s.id.endsWith('-axx') || s.id.endsWith('-axy'))
            )
            .map((s) => s.groupId as string)
        );
        const groupIds = new Set(
          page.strokes
            .filter(
              (s) =>
                baseSet.has(s.id) &&
                s.groupId &&
                (!s.groupId.startsWith('math-graph-grp-') || fullMathGroups.has(s.groupId))
            )
            .map((s) => s.groupId as string)
        );
        return {
          ...page,
          strokes: page.strokes.map((s) => {
            if (baseSet.has(s.id) || (s.groupId && groupIds.has(s.groupId))) {
              if (
                s.groupId &&
                s.groupId.startsWith('math-graph-grp-') &&
                (s.shapeType === 'wave-axis-x' ||
                  s.shapeType === 'wave-axis-y' ||
                  s.shapeType === 'wave-guide-top' ||
                  s.shapeType === 'wave-guide-bottom' ||
                  s.id.startsWith('math-graph-lbl-'))
              ) {
                return s;
              }
              return { ...s, width: w };
            }
            return s;
          }),
        };
      });
    },
    [activeTool, selectedStrokeIds, activeNodeStrokeId, updateActivePage]
  );

  const applyLineStyleToSelection = useCallback(
    (ls: LineStyleType, nextArrowEnd?: boolean) => {
      setLineStyle(ls);
      if (nextArrowEnd !== undefined) {
        setArrowEnd(nextArrowEnd);
      }
      const baseIds =
        selectedStrokeIds.length > 0
          ? selectedStrokeIds
          : activeNodeStrokeId
          ? [activeNodeStrokeId]
          : activeTool === 'shape' && lastCreatedShapeIdsRef.current.length > 0
          ? lastCreatedShapeIdsRef.current
          : [];
      if (baseIds.length === 0) return;

      updateActivePage((page) => {
        const baseSet = new Set(baseIds);
        const fullMathGroups = new Set(
          page.strokes
            .filter(
              (s) =>
                baseSet.has(s.id) &&
                s.groupId?.startsWith('math-graph-grp-') &&
                (s.id.endsWith('-axx') || s.id.endsWith('-axy'))
            )
            .map((s) => s.groupId as string)
        );
        const groupIds = new Set(
          page.strokes
            .filter(
              (s) =>
                baseSet.has(s.id) &&
                s.groupId &&
                (!s.groupId.startsWith('math-graph-grp-') || fullMathGroups.has(s.groupId))
            )
            .map((s) => s.groupId as string)
        );
        return {
          ...page,
          strokes: page.strokes.map((s) => {
            if (baseSet.has(s.id) || (s.groupId && groupIds.has(s.groupId))) {
              if (
                s.groupId &&
                s.groupId.startsWith('math-graph-grp-') &&
                (s.shapeType === 'wave-axis-x' ||
                  s.shapeType === 'wave-axis-y' ||
                  s.shapeType === 'wave-guide-top' ||
                  s.shapeType === 'wave-guide-bottom' ||
                  s.id.startsWith('math-graph-lbl-'))
              ) {
                return s;
              }
              return {
                ...s,
                lineStyle: ls,
                arrowEnd: nextArrowEnd !== undefined ? nextArrowEnd : s.arrowEnd,
              };
            }
            return s;
          }),
        };
      });
    },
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
    (rawNextTrans: number) => {
      const nextTrans = Math.max(0, Math.min(95, Math.round(rawNextTrans / 5) * 5));
      setFillTransparency(nextTrans);

      const baseIds =
        selectedStrokeIds.length > 0
          ? selectedStrokeIds
          : activeNodeStrokeId
          ? [activeNodeStrokeId]
          : (activeTool === 'shape' || activeTool === 'pen' || activeTool === 'pencil') &&
            lastCreatedShapeIdsRef.current.length > 0
          ? lastCreatedShapeIdsRef.current
          : [];
      const baseSet = new Set(baseIds);
      const groupIds = new Set(
        activePage.strokes
          .filter((s) => baseSet.has(s.id) && s.groupId)
          .map((s) => s.groupId as string)
      );
      const targetStrokes = activePage.strokes.filter(
        (s) => baseSet.has(s.id) || (s.groupId && groupIds.has(s.groupId))
      );

      const targetTextId = selectedTextId || editingTextId;
      const targetTextObj = targetTextId
        ? (activePage.texts || []).find((t) => t.id === targetTextId)
        : undefined;
      if (targetStrokes.length === 0 && targetTextObj && targetTextObj.fontFamily === 'pop') {
        suppressNextUndoRecordRef.current = false;
        updateActivePage(
          (page) => ({
            ...page,
            texts: (page.texts || []).map((t) =>
              t.id === targetTextObj.id
                ? { ...t, fillStyle: 'solid', fillTransparency: nextTrans }
                : t
            ),
          }),
          true
        );
        return;
      }

      if (targetStrokes.length > 0) {
        updateActivePage((page) => ({
          ...page,
          strokes: page.strokes.map((s) => {
            if (!(baseSet.has(s.id) || (s.groupId && groupIds.has(s.groupId)))) return s;
            if (s.shapeType === 'fan') {
              if (s.points.length === 2) return s;
              return { ...s, fillStyle: 'solid', fillColor: '#cbd5e1', fillTransparency: 20 };
            }
            if (s.shapeType === 'fan-blade' || s.shapeType === 'fan-hub') {
              return {
                ...s,
                fillStyle: 'solid',
                fillColor: s.color,
                fillTransparency: 0,
              };
            }
            if (s.shapeType === 'ammeter-needle' || s.shapeType === 'voltmeter-needle') {
              if (s.points.length >= 3) {
                return {
                  ...s,
                  fillStyle: 'solid',
                  fillColor: s.color,
                  fillTransparency: 0,
                };
              }
              return s;
            }
            if (s.shapeType === 'banner-accent-solid') {
              return { ...s, fillStyle: 'solid', fillColor: s.color, fillTransparency: 0, fillGradient: 0 };
            }
            if (s.shapeType === 'banner-detail' || s.shapeType === 'banner-shade-soft' || s.shapeType === 'banner-accent-shade') {
              return s;
            }
            if (s.shapeType === 'banner-body') {
              return {
                ...s,
                color: '#111827',
                fillStyle: s.fillStyle && s.fillStyle !== 'none' ? s.fillStyle : 'solid',
                fillColor: s.fillColor || fillColor || strokeColor || '#2563eb',
                fillTransparency: nextTrans,
              };
            }
            if (s.isShape || isFreehandLoopClosed(s.points, true)) {
              return {
                ...s,
                fillStyle: s.fillStyle && s.fillStyle !== 'none' ? s.fillStyle : 'solid',
                fillColor: s.color,
                fillTransparency: nextTrans,
              };
            }
            return s;
          }),
        }));
      }
    },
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
    (rawGrad: number) => {
      const nextGrad = Math.max(0, Math.min(100, Math.round(rawGrad / 5) * 5));
      setFillGradient(nextGrad);

      const baseIds =
        selectedStrokeIds.length > 0
          ? selectedStrokeIds
          : activeTool === 'direct-node' && activeNodeStrokeId
          ? [activeNodeStrokeId]
          : activeTool === 'shape' && lastCreatedShapeIdsRef.current.length > 0
          ? lastCreatedShapeIdsRef.current
          : [];
      const baseSet = new Set(baseIds);
      const groupIds = new Set(
        activePage.strokes
          .filter((s) => baseSet.has(s.id) && s.groupId)
          .map((s) => s.groupId as string)
      );
      const targetStrokes = activePage.strokes.filter(
        (s) => baseSet.has(s.id) || (s.groupId && groupIds.has(s.groupId))
      );

      if (targetStrokes.length > 0) {
        suppressNextUndoRecordRef.current = false;
        updateActivePage(
          (page) => ({
            ...page,
            strokes: page.strokes.map((s) => {
              if (!(baseSet.has(s.id) || (s.groupId && groupIds.has(s.groupId)))) return s;
              if (
                s.shapeType === 'fan' ||
                s.shapeType === 'fan-blade' ||
                s.shapeType === 'fan-hub' ||
                s.shapeType === 'ammeter-needle' ||
                s.shapeType === 'voltmeter-needle' ||
                s.shapeType === 'banner-accent-solid' ||
                s.shapeType === 'banner-accent-shade' ||
                s.shapeType === 'banner-shade-soft' ||
                s.shapeType === 'banner-detail'
              ) {
                return s;
              }
              if (s.isShape || isFreehandLoopClosed(s.points, true)) {
                return {
                  ...s,
                  fillStyle: s.fillStyle && s.fillStyle !== 'none' ? s.fillStyle : 'solid',
                  fillColor: s.fillColor || s.color,
                  fillTransparency: s.fillTransparency ?? fillTransparency,
                  fillGradient: nextGrad,
                };
              }
              return s;
            }),
          }),
          true
        );
      }
    },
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

  const handleCreateNewNoteTab = useCallback(() => {
    const rawTargetFolder = activeLibraryFolder || activeNotebook?.folder || '';
    const isTargetShowcase = isShowcaseFolderPath(rawTargetFolder, showcaseFolderNameRef.current);
    const effectiveFolder = !isAdminUserRef.current && isTargetShowcase ? '' : rawTargetFolder;
    const creatingAsShowcase = isAdminUserRef.current && isTargetShowcase;
    if (!creatingAsShowcase && !checkFileAndStorageOrOpenModal(1, 1024)) return;
    pauseAndReleaseSimulationsRef.current({ closingTab: false });
    const newNb: Notebook = {
      id: creatingAsShowcase
        ? `${SHOWCASE_ID_PREFIX}${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
        : `nb-${Date.now()}`,
      title: getNextAvailableNoteTitle(notebooksRef.current),
      folder: effectiveFolder,
      coverColor: '#0284c7',
      updatedAt: new Date().toISOString(),
      sourceFormat: '.bestnotes',
      ...(creatingAsShowcase ? { isShowcase: true } : {}),
      pages: [
        {
          id: `p-${Date.now()}`,
          title: 'Σελίδα 1',
          template: 'grid',
          orientation: 'portrait',
          layers: [
            { id: 'layer-1', name: 'Σχήμα Άσκησης', visible: true, locked: false, opacity: 1 },
            { id: 'layer-2', name: 'Πράξεις & Λύση', visible: true, locked: false, opacity: 1 },
          ],
          strokes: [],
          texts: [],
          images: [],
          tapes: [],
        },
      ],
    };
    userEditedInSessionRef.current.add(newNb.id);
    if (creatingAsShowcase) {
      showcaseMasterNotebooksRef.current.set(newNb.id, structuredClone(newNb));
    }
    trackFileCreation(currentUser);
    setNotebooks((prev) => [newNb, ...prev]);
    setOpenNotebookIds((prev) => [...prev, newNb.id]);
    setActiveNotebookId(newNb.id);
    setActivePageIndex(0);
    activeDrawingPageIndexRef.current = 0;
    panRef.current = { x: 0, y: 0 };
    setPan({ x: 0, y: 0 });
    setViewMode('editor');
    showToast(`📄 Νέα Σημείωση: «${newNb.title}»`);
  }, [notebooks.length, activeLibraryFolder, activeNotebook?.folder, showToast, currentUser, checkFileAndStorageOrOpenModal]);

  const handleCloseCurrentTab = useCallback(() => {
    if (viewMode !== 'editor') return;
    const targetCloseId = activeNotebookId || activeNotebook?.id;
    if (!targetCloseId) return;
    const closingNb = notebooks.find((n) => n.id === targetCloseId) || activeNotebook;
    const closingIsShowcase = isShowcaseNotebook(closingNb);
    pauseAndReleaseSimulationsRef.current({ targetNotebookId: targetCloseId, closingTab: true });
    if (!currentUser) {
      setIsClosingDocument(true);
      window.setTimeout(() => {
        setIsClosingDocument(false);
        if (closingIsShowcase) {
          restoreShowcaseNotebookToMaster(targetCloseId);
          const remGuest = openNotebookIds.filter(
            (id) => id !== targetCloseId && notebooks.some((n) => n.id === id)
          );
          setOpenNotebookIds(remGuest);
          if (remGuest.length === 0) {
            setActiveNotebookId('');
            setActiveLibraryFolder(closingNb?.folder || showcaseFolderNameRef.current);
            setViewMode('library');
          } else {
            setActiveNotebookId(remGuest[remGuest.length - 1]);
            setActivePageIndex(0);
            activeDrawingPageIndexRef.current = 0;
          }
          showToast('🔄 Οι αλλαγές στη demo σημείωση δεν αποθηκεύτηκαν — επανήλθε στην αρχική κατάσταση.');
        } else {
          clearGuestEphemeralWorkspace();
          setViewMode('landing');
          showToast('ℹ️ Η προσωρινή σημείωση επισκέπτη διαγράφηκε (χωρίς αποθήκευση).');
        }
      }, 110);
      return;
    }
    const rem = openNotebookIds.filter(
      (id) => id !== targetCloseId && notebooks.some((n) => n.id === id)
    );
    setIsClosingDocument(true);
    window.setTimeout(() => {
      setIsClosingDocument(false);
      if (closingIsShowcase && !isAdminUserRef.current) {
        restoreShowcaseNotebookToMaster(targetCloseId);
        showToast('🔄 Οι αλλαγές στη demo σημείωση δεν αποθηκεύτηκαν — επανήλθε στην αρχική κατάσταση.');
      }
      setOpenNotebookIds(rem);
      if (rem.length === 0) {
        if (!activeLibraryFolder && activeNotebook?.folder) {
          setActiveLibraryFolder(activeNotebook.folder);
        }
        setActiveNotebookId('');
        setViewMode('library');
      } else {
        setActiveNotebookId(rem[rem.length - 1]);
        setActivePageIndex(0);
        activeDrawingPageIndexRef.current = 0;
      }
    }, 110);
  }, [viewMode, activeNotebookId, activeNotebook, openNotebookIds, notebooks, activeLibraryFolder, currentUser, clearGuestEphemeralWorkspace, restoreShowcaseNotebookToMaster, showToast]);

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

  useEffect(() => {
    const prev = prevTrackedFlagsRef.current;
    const isLiveTvActive = Boolean(showLiveTvMenu || isLiveTvBroadcasting);
    const hasAiAnimate = Boolean(aiAnimateModal);
    const rulerVisible = Boolean(rulerState.visible);
    const simCatStr = simActiveCategory || '';

    if (viewMode === 'library' && prev.viewMode !== 'library') {
      trackFeatureUse('library_view');
    }
    if (showSimulationPanel && !prev.showSimulationPanel) {
      trackFeatureUse('sim_panel_open');
    }
    if (
      showSimulationPanel &&
      simCatStr &&
      (!prev.showSimulationPanel || simCatStr !== prev.simCategory)
    ) {
      if (simCatStr === 'circuits') trackFeatureUse('sim_circuits');
      else if (simCatStr === 'heat') trackFeatureUse('sim_heat');
      else if (simCatStr === 'gravity') trackFeatureUse('sim_gravity');
      else if (simCatStr === 'atoms') trackFeatureUse('sim_atoms');
      else trackFeatureUse('sim_mechanics');
    }
    if (isLiveTvActive && !prev.showLiveTv) trackFeatureUse('live_tv_open');
    if (showShapeLibraryPanel && !prev.showShapeLibraryPanel) trackFeatureUse('shape_library_open');
    if (showLayersPanel && !prev.showLayersPanel) trackFeatureUse('layers_panel');
    if (showThumbnailsModal && !prev.showThumbnailsModal) trackFeatureUse('thumbnails_modal');
    if (showMathModal && !prev.showMathModal) trackFeatureUse('math_latex_modal');
    if (showSettingsModal && !prev.showSettingsModal) trackFeatureUse('page_settings_modal');
    if (showPeriodicTableModal && !prev.showPeriodicTableModal) trackFeatureUse('periodic_table_open');
    if (hasAiAnimate && !prev.hasAiAnimate) trackFeatureUse('ai_animate_open');
    if (rulerVisible && !prev.rulerVisible) trackFeatureUse('ruler_toggle');

    prevTrackedFlagsRef.current = {
      viewMode,
      showSimulationPanel,
      simCategory: simCatStr,
      showLiveTv: isLiveTvActive,
      showShapeLibraryPanel,
      showLayersPanel,
      showThumbnailsModal,
      showMathModal,
      showSettingsModal,
      showPeriodicTableModal,
      hasAiAnimate,
      rulerVisible,
    };
  }, [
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
    (...args: Parameters<ReturnType<typeof createHandleConvertLassoToCalligraphic>>) =>
      createHandleConvertLassoToCalligraphic({ activeLayerId, activeNodeStrokeId, activeNotebook, activePage, computeMaxFitFontSizeForBox, consumeAiQuotaOrOpenModal, currentUser, drawStrokeOnContext, getStrokeBounds, isAiUnavailable, isConvertingHandwriting, loadImageElementForOcr, reflowTextForResponsiveBox, selectedImageId, selectedImageIds, selectedStrokeIds, setActiveNodeStrokeId, setIsConvertingHandwriting, setSelectedImageId, setSelectedImageIds, setSelectedStrokeIds, setSelectedTextId, setShowToolSubBar, setTextBold, setTextFontFamily, setTextFontSize, showToast, strokeColor, updateActivePage })(...args),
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
    (...args: Parameters<ReturnType<typeof createHandleConvertLassoToCodeOCR>>) =>
      createHandleConvertLassoToCodeOCR({ activeLayerId, activeNodeStrokeId, activeNotebook, activePage, computeMaxFitFontSizeForBox, consumeAiQuotaOrOpenModal, currentUser, drawStrokeOnContext, getStrokeBounds, isAiUnavailable, isConvertingHandwriting, loadImageElementForOcr, measureWrappedTextLayout, selectedImageId, selectedImageIds, selectedStrokeIds, setActiveNodeStrokeId, setIsConvertingHandwriting, setSelectedImageId, setSelectedImageIds, setSelectedStrokeIds, setSelectedTextId, setShowToolSubBar, setTextBold, setTextFontFamily, setTextFontSize, showToast, strokeColor, updateActivePage })(...args),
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
    (...args: Parameters<ReturnType<typeof createHandleConvertLassoToMathOCR>>) =>
      createHandleConvertLassoToMathOCR({ activeLayerId, activeNodeStrokeId, activeNotebook, activePage, consumeAiQuotaOrOpenModal, currentUser, drawStrokeOnContext, getStrokeBounds, isAiUnavailable, isConvertingHandwriting, loadImageElementForOcr, selectedImageId, selectedImageIds, selectedStrokeIds, setActiveNodeStrokeId, setIsConvertingHandwriting, setSelectedImageId, setSelectedImageIds, setSelectedStrokeIds, setSelectedTextId, setShowToolSubBar, setTextFontSize, setWaveDiagramPrompt, showToast, updateActivePage })(...args),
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
    (...args: Parameters<ReturnType<typeof createHandleConvertLassoToChemOCR>>) =>
      createHandleConvertLassoToChemOCR({ activeNodeStrokeId, activeNotebook, activePage, consumeAiQuotaOrOpenModal, currentUser, drawStrokeOnContext, getNextDefaultAtomSimName, getStrokeBounds, getValidAtomSims, isAiUnavailable, isConvertingHandwriting, selectedStrokeIds, setActiveNodeStrokeId, setIsConvertingHandwriting, setSelectedStrokeIds, setShowSimulationPanel, setSimActiveCategory, showToast, updateActivePage })(...args),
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
    (...args: Parameters<ReturnType<typeof createHandleCheckChemistryInTextBox>>) =>
      createHandleCheckChemistryInTextBox({ activePage, activePlan, currentUser, editingTextId, getNextDefaultAtomSimName, getValidAtomSims, selectedTextId, setEditingTextId, setSelectedTextId, setShowSimulationPanel, setSimActiveCategory, setUserAiUsage, showToast, updateActivePage, userAiUsageRef })(...args),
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
    (...args: Parameters<ReturnType<typeof createHandleConvertLassoTo3DMoleculeOCR>>) =>
      createHandleConvertLassoTo3DMoleculeOCR({ activeNodeStrokeId, activeNotebook, activePage, consumeAiQuotaOrOpenModal, currentUser, drawStrokeOnContext, getNextDefaultAtomSimName, getStrokeBounds, getValidAtomSims, isAiUnavailable, isConvertingHandwriting, selectedStrokeIds, setActiveNodeStrokeId, setIsConvertingHandwriting, setSelectedStrokeIds, showToast, updateActivePage })(...args),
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
    (targetTxtId?: string) => {
      const txtId = targetTxtId || selectedTextId || editingTextId;
      if (!txtId) return;
      const targetTxt = (activePage.texts || []).find((t) => t.id === txtId);
      if (!targetTxt || !targetTxt.text.trim()) return;

      const rawUserStr = targetTxt.chemRawInput || targetTxt.text.trim();
      const cleanFormula = normalizeHandwrittenCompoundFormula(rawUserStr) || 'H2O';
      const mol3D = get3DMoleculeModel(cleanFormula, undefined, cleanFormula);

      const ts = Date.now();
      const newSimId = `asim-${ts}-${Math.random().toString(36).slice(2, 6)}`;
      const pW = getPageLogicalWidth(activePage);
      const pH = getPageLogicalHeight(activePage);
      const boxX = Math.max(16, Math.min(pW - 456, Math.round(targetTxt.x)));
      const boxY = Math.max(24, Math.min(pH - 240, Math.round(targetTxt.y + 44)));
      const builtCompound = buildAtomNodesAndBondsForTerm(cleanFormula, boxX + 220, boxY + 110);

      const newAtomSim: AtomSimConfig = {
        id: newSimId,
        name: getNextDefaultAtomSimName(activePage),
        atoms: builtCompound.atoms,
        selectedAtomId: undefined,
        bonds: builtCompound.bonds,
        shellDisplayMode: 'auto',
        isRotating: false,
        showReactionEquation: false,
        reactionEquationText: mol3D.formula,
        userRawReactionText: rawUserStr,
        activeReactionTerm: cleanFormula,
        reactionArrowStep: 2,
        showAtomsBelowReaction: false,
        show3DMolecule: true,
        showChargeCloud: true,
        selected3DMolId: cleanFormula,
        mol3DBoxX: boxX,
        mol3DBoxY: boxY,
      };

      updateActivePage((page) => {
        const curValid = getValidAtomSims(page);
        return {
          ...page,
          atomSims: [...curValid, newAtomSim],
          activeAtomSimId: newSimId,
        };
      });

      setEditingTextId(null);
      setSelectedTextId(null);
      showToast(`🧊 3D.OCR: Δημιουργήθηκε το 3D Μόριο «${mol3D.nameEl}» (${mol3D.polarityLabel})! Σύρε το πλαίσιο ελεύθερα.`);
    },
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
    (...args: Parameters<ReturnType<typeof createAnimateAndCommitMathGraph>>) =>
      createAnimateAndCommitMathGraph({ drawStrokeOnContext, mathGraphAnimCanvasRef, mathGraphAnimRafRef, mathGraphHandImgObjRef, setActiveNodeStrokeId, setActiveTool, setEditingTextId, setIsMathGraphAnimating, setSelectedStrokeIds, setSelectedTextId, setShowToolSubBar, updateActivePage, CANVAS_DPR })(...args),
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
    (...args: Parameters<ReturnType<typeof createHandleConfirmWaveDiagramMode>>) =>
      createHandleConfirmWaveDiagramMode({ activePage, animateAndCommitMathGraph, getStrokeBounds, setWaveDiagramPrompt, showToast, waveDiagramPrompt })(...args),
    [waveDiagramPrompt, activePage, animateAndCommitMathGraph, showToast]
  );

  // 3. Manual (on-demand) Lasso Handwriting -> 2D Mathematical Coordinate Diagram (`📈 Διάγραμμα`) right next to the equation!
  const handleConvertLassoToMathGraph = useCallback(
    (...args: Parameters<ReturnType<typeof createHandleConvertLassoToMathGraph>>) =>
      createHandleConvertLassoToMathGraph({ activeLayerId, activeNodeStrokeId, activeNotebook, activePage, animateAndCommitMathGraph, consumeAiQuotaOrOpenModal, currentUser, drawStrokeOnContext, getStrokeBounds, isAiUnavailable, isConvertingHandwriting, selectedStrokeIds, setIsConvertingHandwriting, setWaveDiagramPrompt, showToast })(...args),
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
    (...args: Parameters<ReturnType<typeof createHandleCreateMathGraphFromTextBox>>) =>
      createHandleCreateMathGraphFromTextBox({ activeLayerId, activePage, animateAndCommitMathGraph, editingTextId, getStrokeBounds, selectedTextId, setWaveDiagramPrompt, showToast })(...args),
    [selectedTextId, editingTextId, activePage, activeLayerId, animateAndCommitMathGraph, showToast]
  );

  // 5. Insert `^` (Power / Δύναμη) into the currently active or selected Text Box so the user can easily type exponents like (x^2)/9 + (y^2)/16 = 25!
  const handleInsertPowerCaretInText = useCallback(
    (targetTxtId?: string) => {
      const txtId = targetTxtId || editingTextId || selectedTextId;
      const txtObj = (activePage.texts || []).find((t) => t.id === txtId);
      if (!txtObj) {
        // Create a new text box in edit mode with '^' ready or empty
        const pW = getPageLogicalWidth(activePage);
        const pH = getPageLogicalHeight(activePage);
        const newTxt: TextObject = {
          id: `txt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          x: Math.round(pW * 0.25),
          y: Math.round(Math.min(pH * 0.25, 220)),
          text: '^',
          color: strokeColor,
          fontSize: textFontSize,
          bold: textBold,
        shadow: textShadow,
          fontFamily: textFontFamily,
          layerId: activeLayerId,
        };
        updateActivePage((page) => ({ ...page, texts: [...(page.texts || []), newTxt] }));
        setSelectedTextId(newTxt.id);
        setEditingTextId(newTxt.id);
        return;
      }

      const domBox = document.querySelector(`[data-text-id="${txtObj.id}"]`);
      const textarea = domBox?.querySelector('textarea') as HTMLTextAreaElement | null;
      const curText = txtObj.text || '';
      let nextText = `${curText}^`;
      let nextCursorPos = nextText.length;

      if (textarea) {
        const start = textarea.selectionStart ?? curText.length;
        const end = textarea.selectionEnd ?? curText.length;
        nextText = `${curText.slice(0, start)}^${curText.slice(end)}`;
        nextCursorPos = start + 1;
      }

      updateActivePage((page) => ({
        ...page,
        texts: (page.texts || []).map((t) => (t.id === txtObj.id ? { ...t, text: nextText } : t)),
      }));
      setSelectedTextId(txtObj.id);
      setEditingTextId(txtObj.id);

      window.requestAnimationFrame(() => {
        const updatedBox = document.querySelector(`[data-text-id="${txtObj.id}"]`);
        const ta = updatedBox?.querySelector('textarea') as HTMLTextAreaElement | null;
        if (ta) {
          ta.focus();
          try {
            ta.setSelectionRange(nextCursorPos, nextCursorPos);
          } catch {
            // ignore
          }
        }
      });
    },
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
    (targetTxtId?: string) => {
      const txtId = targetTxtId || editingTextId || selectedTextId;
      const txtObj = (activePage.texts || []).find((t) => t.id === txtId);
      if (!txtObj) {
        const pW = getPageLogicalWidth(activePage);
        const pH = getPageLogicalHeight(activePage);
        const newTxt: TextObject = {
          id: `txt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          x: Math.round(pW * 0.25),
          y: Math.round(Math.min(pH * 0.25, 220)),
          text: 'y_1',
          color: strokeColor,
          fontSize: textFontSize,
          bold: textBold,
        shadow: textShadow,
          fontFamily: textFontFamily,
          layerId: activeLayerId,
        };
        updateActivePage((page) => ({ ...page, texts: [...(page.texts || []), newTxt] }));
        setSelectedTextId(newTxt.id);
        setEditingTextId(newTxt.id);
        return;
      }

      const domBox = document.querySelector(`[data-text-id="${txtObj.id}"]`);
      const textarea = domBox?.querySelector('textarea') as HTMLTextAreaElement | null;
      const curText = txtObj.text || '';
      let nextText = `${curText}_`;
      let nextCursorPos = nextText.length;

      if (textarea) {
        const start = textarea.selectionStart ?? curText.length;
        const end = textarea.selectionEnd ?? curText.length;
        nextText = `${curText.slice(0, start)}_${curText.slice(end)}`;
        nextCursorPos = start + 1;
      }

      updateActivePage((page) => ({
        ...page,
        texts: (page.texts || []).map((t) => (t.id === txtObj.id ? { ...t, text: nextText } : t)),
      }));
      setSelectedTextId(txtObj.id);
      setEditingTextId(txtObj.id);

      window.requestAnimationFrame(() => {
        const updatedBox = document.querySelector(`[data-text-id="${txtObj.id}"]`);
        const ta = updatedBox?.querySelector('textarea') as HTMLTextAreaElement | null;
        if (ta) {
          ta.focus();
          try {
            ta.setSelectionRange(nextCursorPos, nextCursorPos);
          } catch {
            // ignore
          }
        }
      });
    },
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
    (targetTxtId?: string) => {
      const txtId = targetTxtId || editingTextId || selectedTextId;
      const txtObj = (activePage.texts || []).find((t) => t.id === txtId);
      if (!txtObj) {
        showToast('ℹ️ Γράψε πρώτα μια εξίσωση στο πλαίσιο κειμένου (π.χ. (x^2)/9 + y^3 = 1/8) και πάτησε Text2Math!');
        return;
      }
      const rawPlain = (txtObj.text || '').trim();
      if (!rawPlain) {
        showToast('ℹ️ Το πλαίσιο κειμένου είναι κενό — γράψε π.χ. (x^2)/9 + y^3 = 1/8!');
        return;
      }

      const wasEditing = editingTextId === txtObj.id;
      if (txtObj.isMath && !wasEditing) {
        // Toggle back to plain text view if already in rendered Math mode and not editing
        updateActivePage((page) => ({
          ...page,
          texts: (page.texts || []).map((t) =>
            t.id === txtObj.id ? { ...t, isMath: false, latex: undefined } : t
          ),
        }));
        showToast('🔤 Επιστροφή σε απλή μορφή κειμένου.');
        return;
      }

      const convertedLatex = convertPlainTextToMathLatex(rawPlain);
      updateActivePage((page) => ({
        ...page,
        texts: (page.texts || []).map((t) =>
          t.id === txtObj.id
            ? {
                ...t,
                text: rawPlain,
                latex: convertedLatex,
                isMath: true,
                boxWidth: undefined,
                boxHeight: undefined,
              }
            : t
        ),
      }));
      setSelectedTextId(txtObj.id);
      setEditingTextId(null);
      showToast('∑ Text2Math: Μετατράπηκε σε μαθηματική εξίσωση! (Κάνε διπλό κλικ ή πάτησε ✏️ για Edit στην αρχική μορφή)');
    },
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
  const handleAddSelectedToShapeLibrary = (...args: Parameters<ReturnType<typeof createHandleAddSelectedToShapeLibrary>>) =>
    createHandleAddSelectedToShapeLibrary({ activeNodeStrokeId, activePage, drawStrokeOnContext, editingTextId, getStrokeSamplePoints, selectedImageId, selectedImageIds, selectedLassoTextIds, selectedStrokeIds, selectedTextId, setEditingLibItemId, setEditingLibTagsInput, setEditingLibTitle, setLibraryTab, setShapeLibrary, setShowShapeLibraryPanel, shapeLibrary, showToast })(...args);

  // Open AI Animate Studio (Smart Sketch Animator + Gemini Omni 1.1 Flash Video) for selected Image or Lasso composite
  const handleOpenAiAnimateForSelection = (...args: Parameters<ReturnType<typeof createHandleOpenAiAnimateForSelection>>) =>
    createHandleOpenAiAnimateForSelection({ activePage, consumeAiQuotaOrOpenModal, currentUser, customGeminiKey, drawStrokeOnContext, getStrokeBounds, imageElementsCacheRef, isAiUnavailable, selectedImageId, selectedImageIds, selectedStrokeIds, setAiAnimateModal, showToast, updateActivePage })(...args);

  // Insert a saved Shape / Group / Image from the Library onto the current active page
  const handleInsertFromShapeLibrary = (item: SavedLibraryItem) => {
    if (item.image) {
      const clonedImg: ImageObject = {
        ...structuredClone(item.image),
        id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        x: 240,
        y: 260,
        layerId: activeLayerId,
      };
      updateActivePage((page) => ({
        ...page,
        images: [...(page.images || []), { ...clonedImg, zOrder: getNextPageZOrder(page) }],
      }));
      setSelectedImageId(clonedImg.id);
      setSelectedStrokeIds([]);
      setActiveNodeStrokeId(null);
      setActiveTool('lasso');
      setShowShapeLibraryPanel(false);
      showToast(`📥 Εισήχθη "${item.title}" από τη Συλλογή Εικόνων!`);
      return;
    }

    if ((item.strokes && item.strokes.length > 0) || (item.texts && item.texts.length > 0)) {
      let minX = Infinity,
        minY = Infinity,
        maxX = -Infinity,
        maxY = -Infinity;
      for (const s of item.strokes || []) {
        for (const p of s.points) {
          if (p.x < minX) minX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.x > maxX) maxX = p.x;
          if (p.y > maxY) maxY = p.y;
        }
      }
      for (const t of item.texts || []) {
        const tw = t.boxWidth || 120;
        const th = t.boxHeight || 36;
        if (t.x < minX) minX = t.x;
        if (t.y < minY) minY = t.y;
        if (t.x + tw > maxX) maxX = t.x + tw;
        if (t.y + th > maxY) maxY = t.y + th;
      }
      const targetCenterX = 420;
      const targetCenterY = 380;
      const dx = targetCenterX - (minX + maxX) / 2;
      const dy = targetCenterY - (minY + maxY) / 2;
      const totalCount = (item.strokes?.length || 0) + (item.texts?.length || 0);
      const newGroupId = totalCount > 1 ? `grp-${Date.now()}` : undefined;

      const baseZ = getNextPageZOrder(activePage);
      const insertedStrokes: StrokeObject[] = (item.strokes || []).map((s, idx) => ({
        ...structuredClone(s),
        id: `st-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        layerId: activeLayerId,
        groupId: newGroupId,
        zOrder: baseZ + idx,
        points: s.points.map((p) => ({
          ...p,
          x: p.x + dx,
          y: p.y + dy,
          cx: p.cx !== undefined ? p.cx + dx : undefined,
          cy: p.cy !== undefined ? p.cy + dy : undefined,
        })),
      }));
      const insertedTexts: TextObject[] = (item.texts || []).map((t, idx) => ({
        ...structuredClone(t),
        id: `txt-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        layerId: activeLayerId,
        groupId: newGroupId,
        zOrder: baseZ + insertedStrokes.length + idx,
        x: Math.round(t.x + dx),
        y: Math.round(t.y + dy),
      }));

      updateActivePage((page) => ({
        ...page,
        strokes: [...page.strokes, ...insertedStrokes],
        texts: [...(page.texts || []), ...insertedTexts],
      }));
      setSelectedStrokeIds(insertedStrokes.map((s) => s.id));
      setSelectedLassoTextIds(insertedTexts.map((t) => t.id));
      setSelectedImageId(null);
      setActiveNodeStrokeId(null);
      setActiveTool('lasso');
      setShowShapeLibraryPanel(false);
      showToast(`📥 Εισήχθη "${item.title}" από τη Βιβλιοθήκη Σχημάτων!`);
    }
  };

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
