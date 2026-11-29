/**
 * Thin Synchronous/Lazy Delegator Bridge for `src/App.tsx` -> `editorEnginesRuntime.ts`.
 *
 * - On Library Cold Start (`getCachedEditorEngines() === null`), provides zero-cost safe no-op
 *   fallbacks so `src/App.tsx` never imports `canvas-tools`, `simulations`, `geometryAndAlgorithms`,
 *   `periodicTableData`, `shapeBooleanOps`, `shapeSliceOps`, `drive`, or `liveTvReceiver` on Frame 0.
 * - Once `loadEditorEngines()` resolves (either via `requestIdleCallback` while browsing Library folders,
 *   or immediately when entering Editor mode), every call is a direct synchronous JS pass-through
 *   (`0.000 ms` overhead on 120Hz Apple Pencil / pointer / render loops).
 */

import type { BezierPoint, StrokeObject } from '../types/note';
import {
  getCachedEditorEngines,
  loadEditorEngines,
  type EditorEnginesRuntimeMod,
} from './lazyEditorEngines';

export type { EqualSlicePreset, SliceStyleMode } from '../utils/shapeSliceOps';

export function distance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function computeFreehandKeyNodeIndices(pts: BezierPoint[]): number[] {
  const eng = getCachedEditorEngines();
  if (eng) return eng.computeFreehandKeyNodeIndices(pts);
  return pts.length >= 2 ? [0, pts.length - 1] : [];
}

export function ensureWaveBezierPoints(s: StrokeObject): BezierPoint[] {
  const eng = getCachedEditorEngines();
  return eng ? eng.ensureWaveBezierPoints(s) : s.points;
}

export function isClosedBooleanShape(s: StrokeObject): boolean {
  const eng = getCachedEditorEngines();
  return eng ? eng.isClosedBooleanShape(s) : false;
}

export const sliceShapeEqualParts: EditorEnginesRuntimeMod['sliceShapeEqualParts'] = (...args) => {
  const eng = getCachedEditorEngines();
  return eng ? eng.sliceShapeEqualParts(...args) : [];
};

export const renderStrokeOnContext: EditorEnginesRuntimeMod['renderStrokeOnContext'] = (...args) => {
  getCachedEditorEngines()?.renderStrokeOnContext(...args);
};

export const renderStaticSceneImpl: EditorEnginesRuntimeMod['renderStaticSceneImpl'] = (...args) => {
  getCachedEditorEngines()?.renderStaticSceneImpl(...args);
};

export const handleEditorKeyboardShortcuts: EditorEnginesRuntimeMod['handleEditorKeyboardShortcuts'] =
  (...args) => {
    getCachedEditorEngines()?.handleEditorKeyboardShortcuts(...args);
  };

export const runCanvasTouchAndWheelEffect: EditorEnginesRuntimeMod['runCanvasTouchAndWheelEffect'] = (
  ctx
) => {
  const eng = getCachedEditorEngines();
  if (eng) return eng.runCanvasTouchAndWheelEffect(ctx);
  let cleanup: void | (() => void);
  let cancelled = false;
  void loadEditorEngines().then((m) => {
    if (!cancelled) cleanup = m.runCanvasTouchAndWheelEffect(ctx);
  });
  return () => {
    cancelled = true;
    if (typeof cleanup === 'function') cleanup();
  };
};

export const runLiveTvReceiverEffect: EditorEnginesRuntimeMod['runLiveTvReceiverEffect'] = (ctx) => {
  if (!ctx.isTvReceiverMode) return;
  const eng = getCachedEditorEngines();
  if (eng) return eng.runLiveTvReceiverEffect(ctx);
  let cleanup: void | (() => void);
  let cancelled = false;
  void loadEditorEngines().then((m) => {
    if (!cancelled) cleanup = m.runLiveTvReceiverEffect(ctx);
  });
  return () => {
    cancelled = true;
    if (typeof cleanup === 'function') cleanup();
  };
};

const NOOP = () => {};
const NOOP_NULL = () => null;
const NOOP_FALSE = () => false;
const NOOP_ZERO = () => 0;
const NOOP_ARRAY = () => [] as any[];
const NOOP_BOX = () => ({ minX: 0, minY: 0, maxX: 0, maxY: 0 });

const IDLE_WET_INK_STUB: ReturnType<EditorEnginesRuntimeMod['buildEditorWetInkAndNodeOverlays']> = {
  computeHoverAddNodePoint: NOOP_NULL as any,
  computeParallelNodeSnap: ((x: number, y: number) => ({ x, y, guides: [] })) as any,
  drawEraserCursorOverlay: NOOP as any,
  drawIncrementalSegment: NOOP as any,
  drawInitialDot: NOOP as any,
  drawOneToOneSnapOverlay: NOOP as any,
  drawParallelSnapGuidesOverlay: NOOP as any,
  drawRedNodeTrashOverlay: NOOP as any,
  drawSmartAlignmentGuidesForBox: ((dx: number, dy: number) => ({ dx, dy, snappedX: false, snappedY: false })) as any,
  drawTwoPointSegment: NOOP as any,
  eraseAtPoints: NOOP_FALSE as any,
  findHoveredNodeOnStroke: (() => -1) as any,
  getCanvasPointFromNative: (() => ({ x: 0, y: 0, pressure: 0.5 })) as any,
  getEraserRadius: (() => 14) as any,
  getReferenceSnapBoxes: NOOP_ARRAY as any,
  getSelectionCombinedBox: NOOP_NULL as any,
  handleDeleteSingleNode: NOOP as any,
  handleToggleNodeBezier: NOOP as any,
  insertNodeAtHoverPreview: NOOP_FALSE as any,
  isPointInPolygon: NOOP_FALSE as any,
  renderLiveOverlayStroke: NOOP as any,
  tryMatchManualArrowheadOnLine: NOOP_NULL as any,
};

export const buildEditorWetInkAndNodeOverlays: EditorEnginesRuntimeMod['buildEditorWetInkAndNodeOverlays'] =
  (ctx) => {
    const eng = getCachedEditorEngines();
    return eng ? eng.buildEditorWetInkAndNodeOverlays(ctx) : IDLE_WET_INK_STUB;
  };

function syncOrAsyncFactory<K extends keyof EditorEnginesRuntimeMod>(
  key: K,
  fallbackReturn?: unknown,
  loadIfMissing = false
): EditorEnginesRuntimeMod[K] {
  return ((ctx: any) => (...args: any[]) => {
    const eng = getCachedEditorEngines();
    if (eng) return (eng[key] as any)(ctx)(...args);
    if (loadIfMissing) {
      return loadEditorEngines().then((m) => (m[key] as any)(ctx)(...args));
    }
    return typeof fallbackReturn === 'function' ? fallbackReturn(...args) : fallbackReturn;
  }) as unknown as EditorEnginesRuntimeMod[K];
}

export const createCanvasPointerDownHandler = syncOrAsyncFactory('createCanvasPointerDownHandler');
export const createFinalizeLassoSelection = syncOrAsyncFactory('createFinalizeLassoSelection');
export const createCanvasPointerMoveHandler = syncOrAsyncFactory('createCanvasPointerMoveHandler');
export const createCanvasPointerUpHandler = syncOrAsyncFactory('createCanvasPointerUpHandler');
export const createZOrderSelectedHandler = syncOrAsyncFactory('createZOrderSelectedHandler');
export const createApplyColorToSelection = syncOrAsyncFactory('createApplyColorToSelection');

export const createPerformDrivePdfSync = syncOrAsyncFactory('createPerformDrivePdfSync', undefined, true);
export const createPerformAllNotebooksDrivePdfSync = syncOrAsyncFactory(
  'createPerformAllNotebooksDrivePdfSync',
  undefined,
  true
);
export const createSyncFolderTreeToGoogleDrive = syncOrAsyncFactory(
  'createSyncFolderTreeToGoogleDrive',
  undefined,
  true
);

export const createIsPointNearStroke = syncOrAsyncFactory('createIsPointNearStroke', false);
export const createGetSelectionBounds = syncOrAsyncFactory('createGetSelectionBounds', null);
export const createIsClientPointInLassoSelection = syncOrAsyncFactory(
  'createIsClientPointInLassoSelection',
  false
);
export const createFindSelectableObjectAtPagePoint = syncOrAsyncFactory(
  'createFindSelectableObjectAtPagePoint',
  null
);
export const createIsClientPointOnSelectableOrLasso = syncOrAsyncFactory(
  'createIsClientPointOnSelectableOrLasso',
  false
);

export const createHandleDuplicateSelected = syncOrAsyncFactory('createHandleDuplicateSelected');
export const createHandleMirrorSelected = syncOrAsyncFactory('createHandleMirrorSelected');
export const createHandleAlignSelected = syncOrAsyncFactory('createHandleAlignSelected');
export const createApplyTightLassoCropToImage = syncOrAsyncFactory('createApplyTightLassoCropToImage');
export const createApplySideEdgeCropToImage = syncOrAsyncFactory('createApplySideEdgeCropToImage');
export const createPasteFromInternalClipboard = syncOrAsyncFactory(
  'createPasteFromInternalClipboard',
  false
);
export const createToggleFillStyleToSelection = syncOrAsyncFactory('createToggleFillStyleToSelection');

export const createRenderSvgPageTextsPreview = syncOrAsyncFactory('createRenderSvgPageTextsPreview', null);
export const createApplyTextDragMove = syncOrAsyncFactory('createApplyTextDragMove');
export const createGetTextCaretAndWordAtPoint = syncOrAsyncFactory('createGetTextCaretAndWordAtPoint', null);

export const createAttachBobToRodForPendulum = syncOrAsyncFactory('createAttachBobToRodForPendulum', false);
export const createAttachBlockToInclineForSim = syncOrAsyncFactory('createAttachBlockToInclineForSim', false);
export const createRegisterOrActivateForceSimFromLasso = syncOrAsyncFactory(
  'createRegisterOrActivateForceSimFromLasso',
  false
);
export const createRegisterOrActivateAtomSimFromLasso = syncOrAsyncFactory(
  'createRegisterOrActivateAtomSimFromLasso',
  false
);
export const createAssignPeriodicElementToAtomSim = syncOrAsyncFactory('createAssignPeriodicElementToAtomSim');
export const createApplySpringSimParametersToStrokes = syncOrAsyncFactory(
  'createApplySpringSimParametersToStrokes',
  (page: any) => page
);
export const createAttachMassToSpringAndCreateEquilibriumClone = syncOrAsyncFactory(
  'createAttachMassToSpringAndCreateEquilibriumClone',
  false
);
export const createComputeRulerPointerReadout = syncOrAsyncFactory('createComputeRulerPointerReadout', null);
export const createRegisterOrActivateSimFromLasso = syncOrAsyncFactory('createRegisterOrActivateSimFromLasso');

export const createHandleCopySelected = syncOrAsyncFactory('createHandleCopySelected');
export const createHandleCutSelected = syncOrAsyncFactory('createHandleCutSelected');
export const createHandleApplyBooleanShapeOp = syncOrAsyncFactory('createHandleApplyBooleanShapeOp');
export const createInsertImageDataUrlOnPage = syncOrAsyncFactory('createInsertImageDataUrlOnPage');
export const createHandlePaste = syncOrAsyncFactory('createHandlePaste');
export const createHandleUngroupSelected = syncOrAsyncFactory('createHandleUngroupSelected');
export const createAdjustSelectedWaveAxesGuides = syncOrAsyncFactory('createAdjustSelectedWaveAxesGuides');
export const createApplyWidthToSelection = syncOrAsyncFactory('createApplyWidthToSelection');
export const createApplyLineStyleToSelection = syncOrAsyncFactory('createApplyLineStyleToSelection');
export const createApplyFillTransparencyToSelection = syncOrAsyncFactory(
  'createApplyFillTransparencyToSelection'
);
export const createApplyFillGradientToSelection = syncOrAsyncFactory('createApplyFillGradientToSelection');

export const createFindNearestStrokeEndpoint = syncOrAsyncFactory('createFindNearestStrokeEndpoint', null);
export const createTriggerEndpointSnapPulse = syncOrAsyncFactory('createTriggerEndpointSnapPulse');
export const createIsShapeWithoutNodes = syncOrAsyncFactory('createIsShapeWithoutNodes', false);
export const createCanDeleteStrokeNode = syncOrAsyncFactory('createCanDeleteStrokeNode', false);
export const createGetStrokeBounds = syncOrAsyncFactory('createGetStrokeBounds', NOOP_BOX);
export const createGetTextVisualBounds = syncOrAsyncFactory('createGetTextVisualBounds', NOOP_BOX);
export const createIsClientPointOnTextElementGlyphs = syncOrAsyncFactory(
  'createIsClientPointOnTextElementGlyphs',
  false
);
export const createResolveWaveAxesDiagram = syncOrAsyncFactory('createResolveWaveAxesDiagram', null);
export const createResolveMathGraphDiagram = syncOrAsyncFactory('createResolveMathGraphDiagram', null);
export const createIsReadyMadeSimComponent = syncOrAsyncFactory('createIsReadyMadeSimComponent', false);
export const createRenderLaserOverlay = syncOrAsyncFactory('createRenderLaserOverlay');

export const createRenderPopStyledWords = syncOrAsyncFactory('createRenderPopStyledWords', null);
export const createGetTextFontCss = syncOrAsyncFactory('createGetTextFontCss', () => ({}));
export const createGetRangeEffectiveStyle = syncOrAsyncFactory('createGetRangeEffectiveStyle', () => ({
  bold: false,
  fontFamily: 'sans',
  color: '#0f172a',
  fontSize: 22,
}));
export const createApplyStyleToTextRange = syncOrAsyncFactory(
  'createApplyStyleToTextRange',
  (t: any) => t
);
export const createAdjustTextSpansOnEdit = syncOrAsyncFactory('createAdjustTextSpansOnEdit', undefined);
export const createComputeMaxFitFontSizeForBox = syncOrAsyncFactory(
  'createComputeMaxFitFontSizeForBox',
  22
);
export const createMeasureWrappedTextLayout = syncOrAsyncFactory('createMeasureWrappedTextLayout', () => ({
  lines: [''],
  maxLineWidth: 40,
  totalHeight: 28,
}));
export const createBakeSoftWrappedLinesForBox = syncOrAsyncFactory(
  'createBakeSoftWrappedLinesForBox',
  (s: string) => s
);
export const createReleaseActiveTextBox = syncOrAsyncFactory('createReleaseActiveTextBox');
export const createFocusAndPlaceCaretInTextBox = syncOrAsyncFactory('createFocusAndPlaceCaretInTextBox');
export const createFinishTextDrag = syncOrAsyncFactory('createFinishTextDrag');

export const createSyncSimCategoryToPage = syncOrAsyncFactory('createSyncSimCategoryToPage');
export const createSetRulerState = syncOrAsyncFactory('createSetRulerState');
export const createPauseAndReleaseSimulations = syncOrAsyncFactory('createPauseAndReleaseSimulations');
export const createSetGravityInitialSpeed = syncOrAsyncFactory('createSetGravityInitialSpeed');
export const createCheckScrollSpyActiveCircuit = syncOrAsyncFactory('createCheckScrollSpyActiveCircuit');
export const createScrollToCircuitSim = syncOrAsyncFactory('createScrollToCircuitSim');
export const createIsForceSimAtIntegerValues = syncOrAsyncFactory('createIsForceSimAtIntegerValues', false);
export const createAttachVectorsForSynthesis = syncOrAsyncFactory('createAttachVectorsForSynthesis', false);
export const createSnapAndAttachRodToSupport = syncOrAsyncFactory('createSnapAndAttachRodToSupport', false);
export const createToggleHeatStopwatch = syncOrAsyncFactory('createToggleHeatStopwatch');
export const createComputeReactionBondsForAtomSim = syncOrAsyncFactory(
  'createComputeReactionBondsForAtomSim',
  NOOP_ARRAY
);
export const createTriggerAtomReactionAnimation = syncOrAsyncFactory('createTriggerAtomReactionAnimation');
export const createBondAtomsByElectronDrag = syncOrAsyncFactory('createBondAtomsByElectronDrag', false);
export const createScrollToSpringSim = syncOrAsyncFactory('createScrollToSpringSim');
export const createPerformScrollToSimOnActiveNotebook = syncOrAsyncFactory(
  'createPerformScrollToSimOnActiveNotebook'
);
export const createJumpToExternalSim = syncOrAsyncFactory('createJumpToExternalSim');
export const createGetCombinedHookeRowsForPage = syncOrAsyncFactory(
  'createGetCombinedHookeRowsForPage',
  NOOP_ARRAY
);
export const createGetReferenceNaturalLengthPxForSpring = syncOrAsyncFactory(
  'createGetReferenceNaturalLengthPxForSpring',
  NOOP_ZERO
);
export const createSnapAndAttachSpringToSupport = syncOrAsyncFactory(
  'createSnapAndAttachSpringToSupport',
  false
);
export const createAttachPointerToSpring = syncOrAsyncFactory('createAttachPointerToSpring', false);
export const createGetEffectiveRulerGeometry = syncOrAsyncFactory('createGetEffectiveRulerGeometry', () => ({
  visible: false,
  x: 160,
  y: 260,
  angle: 0,
  lengthPx: 460,
  heightPx: 54,
}));
export const createSyncRulerPointerDomReadout = syncOrAsyncFactory('createSyncRulerPointerDomReadout');
export const createAttachWeightToWeightChain = syncOrAsyncFactory('createAttachWeightToWeightChain', false);
export const createRegisterOrActivateSpringSimFromLasso = syncOrAsyncFactory(
  'createRegisterOrActivateSpringSimFromLasso',
  false
);
export const createEvalCircuitProposalSpan = syncOrAsyncFactory('createEvalCircuitProposalSpan', null);
export const createGetCircuitGlowSprites = syncOrAsyncFactory('createGetCircuitGlowSprites', null);
