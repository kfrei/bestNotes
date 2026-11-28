/**
 * BestNotes Canvas Geometry & Drawing Algorithms Facade
 * Domain 4: Bezier Splines, Control Points, Smoothing, and Snapshots.
 * (Heavy Math Graphs & SmartSketch Animator live in their own lazy-loaded stem-engines modules.)
 */

export {
  getCubicSegmentControlPoints,
  recomputeAutoSmoothHandles,
  reverseBezierPointsExact,
  convertOpenStrokeToBezierSplinePoints,
  ensureWaveBezierPoints,
  splitAndCleanMathLatexLines,
  renderPageStrokesToSnapshotDataUrl,
} from '../../utils/geometryAndAlgorithms';

export type { WaveTwoVarDetection } from '../../stem-engines/mathGraphs/lazyMathGraphs';
