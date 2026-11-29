/**
 * Cohesive Editor Runtime Bundle (`canvas-tools` + `simulations` + shortcuts + Drive PDF + LiveTV).
 * Loaded strictly via `lazyEditorEngines.ts` (`import('./editorEnginesRuntime')`) so ZERO bytes of
 * 120Hz canvas pointer/bezier/simulation/Kirchhoff/Heat/PeriodicTable engines block Library cold start!
 */

export { buildEditorWetInkAndNodeOverlays } from './nodes/useEditorWetInkAndNodeOverlays';
export { renderStrokeOnContext } from './renderer/drawStrokeOnContext';
export { renderStaticSceneImpl } from './renderer/renderStaticScene';
export { createCanvasPointerDownHandler } from './pointer/handleCanvasPointerDown';
export { createFinalizeLassoSelection } from './pointer/finalizeLassoSelection';
export { createCanvasPointerMoveHandler } from './pointer/handleCanvasPointerMove';
export { createCanvasPointerUpHandler } from './pointer/handleCanvasPointerUp';
export { createZOrderSelectedHandler } from './selection/handleZOrderSelected';
export { createApplyColorToSelection } from './selection/applyColorToSelection';
export { createConvertSelectedStrokesToPolygon } from './selection/convertSelectedStrokesToPolygon';
export { runCanvasTouchAndWheelEffect } from './gestures/canvasTouchAndWheelEffect';
export { createPullToAddPageController } from './gestures/pullToAddPageController';

export {
  createIsPointNearStroke,
  createGetSelectionBounds,
  createIsClientPointInLassoSelection,
  createFindSelectableObjectAtPagePoint,
  createIsClientPointOnSelectableOrLasso,
} from './hitTest/canvasHitTestHelpers';

export {
  createHandleDuplicateSelected,
  createHandleMirrorSelected,
  createHandleAlignSelected,
  createApplyTightLassoCropToImage,
  createApplySideEdgeCropToImage,
  createPasteFromInternalClipboard,
  createToggleFillStyleToSelection,
} from './selection/selectionTransformAndCrop';

export {
  createRenderSvgPageTextsPreview,
  createApplyTextDragMove,
  createGetTextCaretAndWordAtPoint,
} from './text/textInteractionHelpers';

export {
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
} from './clipboard/clipboardAndSelectionOps';

export {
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
} from './geometry/boundsAndDiagramHelpers';

export {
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
  createHandleCreate3DMoleculeFromTextBox,
  createHandleInsertPowerCaretInText,
  createHandleInsertSubscriptInText,
  createHandleConvertTextToMath,
} from './text/textFormattingAndLayout';

export {
  createAttachBobToRodForPendulum,
  createAttachBlockToInclineForSim,
  createRegisterOrActivateForceSimFromLasso,
  createRegisterOrActivateAtomSimFromLasso,
  createAssignPeriodicElementToAtomSim,
  createApplySpringSimParametersToStrokes,
  createAttachMassToSpringAndCreateEquilibriumClone,
  createComputeRulerPointerReadout,
  createRegisterOrActivateSimFromLasso,
} from '../simulations/engine/simAttachAndRegistration';

export {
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
} from '../simulations/engine/simHelpersAndLifecycle';

export {
  stepHeatSimulation,
  findDippedVesselForThermometer,
} from '../simulations/modules/heat/heatPhysicsEngine';
export { createDefaultHeatSim } from '../simulations/modules/heat/HeatSimulationModule';
export {
  recognizeHeatSketch,
  createHeatObjectFromRecognition,
} from '../simulations/modules/heat/HeatSketchRecognizer';
export {
  getContainerActionButtonsWorldPos,
  getBurnerActionButtonWorldPos,
  triggerContainerFillFeedback,
  notifyContainerSloshMotion,
  getTripodContainerDockPos,
  getTripodBurnerDockPos,
  getWaterBathNestedDockPos,
  isPointOnHeatObject,
} from '../simulations/modules/heat/HeatRenderer';

export { normalizeCovalentAtomPositions } from '../utils/periodicTableData';
export { repairCircuitMeterStrokes } from '../simulations/modules/circuits/circuitSymbolClassifierAndTerminals';
export {
  computeFreehandKeyNodeIndices,
  ensureWaveBezierPoints,
} from '../utils/geometryAndAlgorithms';
export { isClosedBooleanShape } from '../utils/shapeBooleanOps';
export { sliceShapeEqualParts } from '../utils/shapeSliceOps';
export { handleEditorKeyboardShortcuts } from '../hooks/handleEditorKeyboardShortcuts';
export { createPerformDrivePdfSync } from '../services/drive/performDrivePdfSync';
export { createPerformAllNotebooksDrivePdfSync } from '../services/drive/performAllNotebooksDrivePdfSync';
export { createSyncFolderTreeToGoogleDrive } from '../services/drive/handleSyncFolderTreeToGoogleDrive';
export { runLiveTvReceiverEffect } from '../services/liveTv/liveTvReceiverEffect';
