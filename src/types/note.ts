import type { HeatSimConfig, HeatObject } from '../simulations/modules/heat/types';
import type { GravityGraphsConfig, GravityGraphOriginMode } from '../simulations/modules/gravity/types';
export type { HeatSimConfig, HeatObject, GravityGraphsConfig, GravityGraphOriginMode };

import type { WorksheetBlockObject, WorksheetFlowRow } from '../features/worksheets/types';

export type ToolType =
  | 'pen'
  | 'pencil'
  | 'highlighter'
  | 'eraser'
  | 'shape'
  | 'lasso'
  | 'magnetic-lasso'
  | 'direct-node'
  | 'text'
  | 'image'
  | 'tape'
  | 'laser'
  | 'ruler'
  | 'pan';

export type PenSubType = 'fountain' | 'ballpoint' | 'brush';
export type EraserSubType = 'stroke' | 'precision' | 'highlighter-only';
export type ShapePresetType =
  | 'auto'
  | 'line'
  | 'arrow'
  | 'double-arrow'
  | 'implies'
  | 'iff'
  | 'rectangle'
  | 'parallelogram'
  | 'trapezoid'
  | 'ellipse'
  | 'triangle'
  | 'arc'
  | 'parabola'
  | 'hyperbola'
  | 'quarter-circle'
  | 'sine'
  | 'cosine'
  | 'cuboid'
  | 'cylinder'
  | 'sphere'
  | 'pyramid'
  | 'axes'
  | 'wave-axes'
  | 'resistor'
  | 'spring'
  | 'pulley'
  | 'hooked-weight'
  | 'spring-pointer'
  | 'bulb'
  | 'battery'
  | 'voltage-source'
  | 'inclined-plane'
  | 'switch'
  | 'fan'
  | 'ammeter'
  | 'voltmeter'
  | 'burner'
  | 'tripod'
  | 'beaker'
  | 'wide-basin'
  | 'flask'
  | 'thermometer'
  | 'title-box'
  | 'sphere'
  | 'shaded-cuboid'
  | 'shaded-cylinder'
  | 'shaded-sphere'
  | 'shaded-pyramid'
  | 'shaded-floor'
  | 'shaded-wedge'
  | 'shaded-arrow';

export type LineStyleType = 'solid' | 'dashed' | 'dotted';
export type FillStyleType = 'none' | 'solid' | 'hatching' | 'gradient';
export type PaperTemplateType = 'grid' | 'ruled' | 'dotted' | 'cornell' | 'blank' | 'dark-grid';

export interface BezierPoint {
  x: number;
  y: number;
  cx?: number;
  cy?: number;
  inDx?: number; // Incoming Illustrator Bézier handle offset from x
  inDy?: number; // Incoming Illustrator Bézier handle offset from y
  outDx?: number; // Outgoing Illustrator Bézier handle offset from x
  outDy?: number; // Outgoing Illustrator Bézier handle offset from y
  smooth?: boolean; // Symmetrical smooth arc node when true
  pressure?: number;
  tiltX?: number;
  tiltY?: number;
  twist?: number; // Apple Pencil Pro barrel roll (0-359) or 777 when Bézier handle is manually locked
}

export interface StrokeObject {
  id: string;
  tool: 'pen' | 'pencil' | 'highlighter';
  penType?: PenSubType;
  color: string;
  fillColor?: string;
  fillStyle?: FillStyleType;
  fillTransparency?: number; // Fill transparency percentage: 5% to 95% in 5% steps (default 90%), or 0% (opaque)
  fillGradient?: number; // Top-to-bottom dark-to-light fill gradient intensity: 0% (flat) to 100% (strong)
  width: number;
  opacity: number;
  lineStyle?: LineStyleType;
  arrowStart?: boolean;
  arrowEnd?: boolean;
  points: BezierPoint[];
  layerId: string;
  groupId?: string;
  isShape?: boolean;
  shapeType?: string;
  keyNodeIndices?: number[]; // Sparse key-node indices (2 endpoints + distinct peaks/vertices) for freehand Direct-Node editing
  rotation?: number; // Rotation angle in radians for oriented selection bounding box
  zOrder?: number; // Unified Z-Order shared across both Images and Strokes/Shapes
  switchClosed?: boolean; // For circuit switches ('switch'): true = closed (green ON), false = open (red OFF)
  originalCircuitType?: 'bulb' | 'fan'; // Remembers if a converted 'resistor' originated from a 'bulb' or a 'fan'
  circuitBox?: {
    cx: number;
    termY: number;
    pictorialW: number;
    pictorialH: number;
    schematicW: number;
    schematicH: number;
  };
  springSupport?: {
    supportStrokeId: string;
    fixedEnd: 'start' | 'end';
  };
  rodSupport?: {
    supportStrokeId: string;
    fixedEnd: 'start' | 'end';
  };
  attachedToWeightId?: string; // ID of the parent weight directly above this weight in a vertical hook-to-hook chain
  attachedToSpringId?: string; // ID of the spring stroke ('spring') whose free end this pointer needle ('spring-pointer' or 'arrow') is attached to
  // Mini-Blender 2.5D Extrude & Studio 3D properties
  extrudeDx?: number;
  extrudeDy?: number;
  extrudeShape3D?: 'extrude' | 'sphere' | 'revolve';
  shadingStyle3D?: 'studio' | 'sketch' | 'flat' | 'wireframe';
  lightAngle3D?: number; // Light direction in degrees (45 = top-right, 135 = top-left, 225 = bottom-left, 315 = bottom-right)
}

export type TextFontStyle =
  | 'sans'
  | 'calligraphic'
  | 'calligraphic-bold'
  | 'niki'
  | 'akrivi'
  | 'fun'
  | 'pop'
  | 'diary'
  | 'neohellenic'
  | 'handwritten'
  | 'marker'
  | 'mansalva';

export interface TextStyleSpan {
  start: number; // Inclusive character index in text
  end: number;   // Exclusive character index in text
  bold?: boolean;
  shadow?: boolean;
  fontSize?: number;
  color?: string;
  fontFamily?: TextFontStyle;
}

export interface TextObject {
  id: string;
  x: number;
  y: number;
  boxWidth?: number;
  boxHeight?: number;
  text: string;
  latex?: string;
  isMath?: boolean;
  color: string;
  fontSize: number;
  lineHeight?: number;
  bold?: boolean;
  shadow?: boolean; // Discreet, light, soft gray graded text shadow
  fontFamily?: TextFontStyle;
  fillStyle?: FillStyleType;
  fillTransparency?: number;
  textAlign?: 'left' | 'center' | 'right';
  spans?: TextStyleSpan[];
  chemRawInput?: string; // Original user input for ChemOCR / Chemistry check so missing/wrong subscripts & coefficients are highlighted in red
  layerId: string;
  groupId?: string;
  zOrder?: number;
}

export interface SmartSketchEffectRegion {
  id: string;
  type:
    | 'rain'
    | 'evaporation'
    | 'water_flow'
    | 'waves'
    | 'sun_rays'
    | 'cloud_drift'
    | 'flow_arrow'
    | 'sliding_body'
    | 'projectile_ball'
    | 'bite_chew'
    | 'limb_motion'
    | 'pulse_breathe'
    | 'spin_wheel'
    | 'bubbles'
    | 'fish_swim'
    | 'sparkles';
  label?: string;
  box: [number, number, number, number]; // [ymin, xmin, ymax, xmax] in 0..1000 normalized coords
  bodyBox?: [number, number, number, number]; // [ymin, xmin, ymax, xmax] in 0..1000 of the moving body/ball at start
  pathPoints?: [number, number][]; // Array of [x, y] points in 0..1000 normalized coords along the trajectory
  bodyShape?: 'box' | 'ball' | 'cart';
  angleDeg?: number; // Direction of motion in degrees (0=right, 90=down, -90=up, 180=left)
  color?: string; // Ink color matching the drawing (e.g. '#1e293b', '#991b1b')
  intensity?: number; // 0.3 .. 1.5
}

export interface SmartSketchSoundscape {
  rain?: number; // 0..1
  river?: number; // 0..1
  waves?: number; // 0..1
  wind?: number; // 0..1
  crunch?: number; // 0..1 (biting / chewing crisp apple or food)
  whoosh?: number; // 0..1 (physical body motion / swing / throw)
}

export interface SmartSketchAnimationSpec {
  sceneTitle: string;
  omniPrompt: string;
  effects: SmartSketchEffectRegion[];
  soundscape: SmartSketchSoundscape;
}

export interface ImageObject {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  naturalWidth?: number;
  naturalHeight?: number;
  rotation?: number; // Rotation in degrees
  dataUrl: string;
  originalDataUrl?: string;
  clipPolygon?: { x: number; y: number }[]; // Freehand or Magnetic Lasso crop mask (relative 0..width, 0..height)
  transparentBg?: boolean;
  layerId: string;
  groupId?: string;
  zOrder?: number; // Unified Z-Order shared across both Images and Strokes/Shapes
  aiAnimation?: SmartSketchAnimationSpec;
  aiAnimBox?: { x: number; y: number; width: number; height: number }; // Exact page rect that was analyzed
  aiVideoUrl?: string; // Data URL / Blob URL of MP4 generated via Gemini Omni 1.1 Flash
  aiAnimMode?: 'off' | 'sketch' | 'video';
  aiAnimMuted?: boolean;
}

export interface TapeObject {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  color: string;
  revealed: boolean;
  layerId: string;
}

export interface LayerItem {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  opacity: number;
}

export interface CircuitSimConfig {
  id: string;
  name: string; // e.g. 'sim01', 'sim02'
  strokeIds: string[]; // Strokes belonging to this circuit simulation
  switchClosed?: boolean; // Individual knife switch state (open/closed)
  flowDirection?: 'electrons' | 'conventional'; // Individual flow direction ('electrons' = real, 'conventional' = conventional)
  showElectrons?: boolean; // Individual charge carrier visibility
  speedMultiplier?: number; // Individual simulation speed multiplier
  showDarkWireTrack?: boolean; // Individual dark tube style track
  componentMode?: 'pictorial' | 'schematic'; // Individual shapes vs symbols mode
  rawStrokesBackup?: StrokeObject[]; // Original hand-drawn strokes preserved before auto-alignment
}

export interface SpringGraphBox {
  visible: boolean;
  x?: number; // Custom canvas logical X if dragged by user
  y?: number; // Custom canvas logical Y if dragged by user
  width?: number;
  height?: number;
  customMoved?: boolean;
}

export interface HookeMeasurementRow {
  id: string;
  weightsCount: number; // e.g. 0, 1, 2, 3, 4
  forceN: number; // F_ελ in N (e.g. 0, 1, 2, 3, 4)
  lengthMm: number; // Total spring length l in mm (matching ruler 1:1)
  deltaLMm: number; // Elongation/compression Δl = |l - l0| in mm (matching ruler 1:1)
  plotted?: boolean; // Whether the user toggled the dot in the last column of the table to plot this point on the diagram
  springStrokeId?: string; // Associated spring stroke ID on the page
  pointerColor?: string; // Color of the attached pointer arrow
}

export interface SpringSimConfig {
  id: string;
  name: string; // e.g. 'ελ01', 'ελ02'
  naturalSpringStrokeId?: string; // Reference natural length (l0) spring stroke ID
  eqSpringStrokeId: string; // Equilibrium / oscillating spring stroke ID
  massStrokeId: string; // Attached mass block/sphere stroke ID
  supportStrokeId?: string; // Ceiling / floor / wall / incline line stroke ID
  fixedEnd: 'start' | 'end'; // Which end of eqSpringStroke is fixed to support
  naturalLengthPx: number; // l0 in canvas px
  baseSpringWidthPx: number; // Transverse width of spring coils
  baseMassWidthPx: number; // Reference width of mass block at m = 1.0
  baseMassHeightPx: number; // Reference height of mass block at m = 1.0
  massPerpOffsetPx?: number; // Custom perpendicular offset from spring axis (e.g. seating a resized block cleanly on a horizontal floor)
  mass: number; // Mass multiplier m (0.4 to 2.5, default 1.0)
  stiffness: number; // Spring constant k multiplier (0.5 to 2.5, default 1.0)
  amplitudePx: number; // Oscillation amplitude A in canvas px (default 55)
  initialPhaseMode: 'eq' | 'eqDown' | 'plusA' | 'minusA' | 'custom'; // t=0 starting position & initial velocity direction
  customInitialPhaseRad?: number;
  showNaturalSpring: boolean; // Show/hide natural length l0 spring
  showPositionScale?: boolean; // Show/hide left vertical +A / 0 / -A position scale & pointer arrow
  showAmplitudeLines: boolean; // Show black dashed Θ.Ι. + 2 blue dashed +A/-A lines with blue square handles
  showForceVectors: boolean; // Show dynamic force vectors (W, F_el, ΣF)
  hookeMeasurements?: HookeMeasurementRow[]; // Recorded rows for Hooke's Law study (F_ελ - Δl)
  hookePlottedWeights?: number[]; // Weights counts (0, 1, 2, 3, 4...) whose dot is toggled ON (blue) in the canvas table
  hookeLineDrawn?: boolean; // Whether the green checkbox on the diagram is checked to draw the F_ελ = k·Δl line
  showHookeCanvasTable?: boolean; // Show the F_ελ - Δl table of values on the canvas
  graphs: {
    xt: SpringGraphBox; // Position - Time x(t) [Red #ef4444]
    vt: SpringGraphBox; // Velocity - Time v(t) [Green #10b981]
    at: SpringGraphBox; // Acceleration - Time a(t) [Purple #8b5cf6]
    ku?: SpringGraphBox; // Energy - Time K, U(t) [Blue #2563eb & Emerald #059669]
    hooke?: SpringGraphBox; // Hooke's Law F_ελ - Δl [Blue #0284c7]
  };
}

export type SpringGraphKey = 'xt' | 'vt' | 'at' | 'ku' | 'hooke';

export type ForceSimMode = 'analysis' | 'synthesis' | 'incline' | 'pendulum';

export interface ForceSimConfig {
  id: string;
  name: string; // e.g. 'δυν01', 'δυν02'
  mode: ForceSimMode;
  originX: number; // Canvas logical X (origin of F/F1+F2, incline base start X, or pendulum pivot X)
  originY: number; // Canvas logical Y
  // Linked strokes on the page (so user can draw/move/delete them with their own tools!)
  primaryStrokeId?: string; // 'analysis' -> F arrow; 'synthesis' -> F1 arrow; 'incline' -> incline-wedge; 'pendulum' -> rod line
  secondaryStrokeId?: string; // 'synthesis' -> F2 arrow; 'incline' -> incline-block; 'pendulum' -> bob circle/sphere
  supportStrokeId?: string; // optional ceiling/floor support stroke
  // Mode 1: 'analysis' (Ανάλυση Δύναμης σε Συνιστώσες F -> Fx, Fy)
  fxUnits?: number; // default 8 (in grid units, 1 unit = A4_GRID_STEP_PX = 23px)
  fyUnits?: number; // default 6
  snapToGrid?: boolean; // default true (integer Newtons on grid like forceanalysisinteger, or false for 0.1N floats)
  // Mode 2: 'synthesis' (Σύνθεση Δυνάμεων F1 + F2 = ΣF)
  f1xUnits?: number; // default 8
  f1yUnits?: number; // default 0
  f2xUnits?: number; // default 0
  f2yUnits?: number; // default 6
  synthesisStepMode?: boolean; // false = Άμεση, true = Βηματική
  // Mode 3: 'incline' (Κεκλιμένο Επίπεδο)
  inclineAngleDeg?: number; // default 30 (range 15..60)
  inclineLenPx?: number; // default 360
  // Mode 4: 'pendulum' (Εκκρεμές)
  rodLengthPx?: number; // default 230
  pendulumAngleRad?: number; // default Math.PI / 4
  pendulumMaxAngleRad?: number; // Maximum release angle / amplitude (rad)
  pendulumInitialAngleRad?: number; // Initial release angle where oscillation started (rad)
  pendulumAngVel?: number; // default 0
  isPaused?: boolean; // default false (swinging)
  showTrajectory?: boolean; // default false
  // Shared display / step-by-step analysis state
  showNumericValues?: boolean; // default false: hide numeric N / deg values on canvas unless enabled in Simulation Dashboard
  showForces?: boolean; // for incline (B, N) & pendulum (B, T)
  showResultant?: boolean; // for synthesis (ΣF) & pendulum (ΣF)
  anMode?: 'none' | 'F' | 'B' | 'T'; // active analysis breakdown mode
  step?: number; // 0..6 (or 0..3 for synthesis)
  showCalc?: boolean; // Show Υπολογισμοί card on canvas
  calcBoxPos?: { x: number; y: number }; // Optional custom position for Υπολογισμοί card
}

export interface AtomNode {
  id: string;
  z: number; // Atomic number Z (1..86)
  x: number; // Canvas logical center X
  y: number; // Canvas logical center Y
  outerRadiusPx?: number; // Custom outer radius if created from user drawing
  extraElectrons?: number; // Positive = gained electrons (anion, e.g. +1 for Cl-), negative = lost electrons (cation, e.g. -1 for Na+)
  color?: string; // Accent color from drawn strokes or pencil color picker (default '#7c3aed' / '#2563eb')
  customColor?: boolean; // True when user explicitly changed the atom's color from the top-right pencil color palette
}

export interface AtomBond {
  id: string;
  kind: 'ionic' | 'covalent';
  fromAtomId: string;
  toAtomId: string;
  count: number; // Number of transferred electrons (ionic) or shared electron pairs (covalent: 1, 2, 3)
}

export interface AtomSimConfig {
  id: string;
  name: string; // e.g. 'ατ01', 'ατ02'
  atoms: AtomNode[];
  selectedAtomId?: string; // Which atom node in `atoms` receives clicks from the Periodic Table
  bonds?: AtomBond[];
  shellDisplayMode: 'auto' | 'all' | 'valence-only'; // 'auto': <=3 shells show all, >3 show outer (with faint dashed inner shells)
  isRotating?: boolean; // default true (slow orbital rotation of electron pairs)
  showReactionEquation?: boolean; // Show chemical reaction equation header above atoms
  reactionEquationText?: string; // e.g. 'C + O₂ → CO₂' or 'Na + Cl → Na⁺Cl⁻'
  reactionTextColor?: string; // Custom text color for the reaction equation (defaults to #0f172a)
  reactionCharColors?: string[]; // Optional per-character color overrides preserved from multi-color handwritten ChemOCR
  userRawReactionText?: string; // Raw user input (e.g. 'H2 + O2 -> H2O' or 'H + O -> HO') so missing/wrong subscripts & coefficients are highlighted in red
  activeReactionTerm?: string; // Currently clicked reactant/product term in the reaction bar (e.g. 'C', '2H₂', 'CH₄')
  reactionViewMode?: '2d' | '3d'; // '2d' (Bohr atoms & orbits) or '3d' (3D VSEPR model) when clicking a term in the reaction bar
  showOxidationNumbers?: boolean; // Whether the Oxidation Numbers (Α.Ο.) bar/modal above the reaction card is visible (toggled from Simulation Dashboard)
  showBondLabel?: boolean; // Whether the bond description text below the molecule is visible (toggled by clicking the bond region)
  reactionArrowStep?: number; // Cycles modes on successive clicks of the reaction arrow ➔
  showAtomsBelowReaction?: boolean; // Whether the Bohr atom/molecule structure is visible below the reaction bar
  show3DMolecule?: boolean; // Show 3D molecular geometry (H2O, CH4, CO2, NH3, NaCl) below/beside the reaction
  showChargeCloud?: boolean; // Show electrostatic charge distribution cloud (δ⁻ red/orange, δ⁺ blue/cyan) on the 3D spheres
  selected3DMolId?: string; // Optional override or chemical formula for 3D molecule (e.g. 'H2O', 'CH4', 'CO2', 'NH3', 'NaCl', 'SO2', 'BF3', etc.)
  mol3DBoxX?: number; // Custom draggable X position for the 3D Molecule card on canvas
  mol3DBoxY?: number; // Custom draggable Y position for the 3D Molecule card on canvas
  rot3DYaw?: number; // Custom 3D yaw rotation angle (radians)
  rot3DPitch?: number; // Custom 3D pitch rotation angle (radians)
  reactionBarX?: number; // Custom draggable center X for the Reaction Equation card on canvas
  reactionBarY?: number; // Custom draggable top Y for the Reaction Equation card on canvas
  reactionScale?: number; // Custom scale factor for the Reaction Equation card (default 1.0)
}

export interface SavedAngleArmRef {
  strokeId: string;
  vertexPointIdx: number;
  armPointIdx: number;
  closedDuplicateArmIdx?: number;
}

export interface SavedAngleMark {
  id: string;
  armA: SavedAngleArmRef;
  armB: SavedAngleArmRef;
}

export interface AiAnimationObject {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  title: string;
  subtitle?: string;
  htmlDoc: string;
  modelUsed?: string;
  layerId?: string;
  zOrder?: number;
  createdAt?: string;
}

export interface SavedGravityPreset {
  id?: string;
  name?: string;
  strokeIds: string[];
  imageIds?: string[];
  pinnedOverrides?: Record<string, boolean>;
  gravity?: number;
  restitution?: number;
  frictionEnabled?: boolean;
  frictionMu?: number;
  airDragEnabled?: boolean;
  airDragCoeff?: number;
  pageBoundsEnabled?: boolean;
  guideRailEnabled?: boolean;
  showForces?: boolean;
  showNetForce?: boolean;
  showVelocity?: boolean;
  showTrail?: boolean;
  showApexLevel?: boolean;
  trackedBodyId?: string;
  bodyMassOverrides?: Record<string, number>;
  springK?: number;
  springKOverrides?: Record<string, number>;
  springInitCompressionM?: number;
  initialSpeedMs?: number;
  pusherForcesN?: Record<string, number>;
  visibleGraphKeys?: Array<'xt' | 'yt' | 'ut' | 'uxt' | 'uyt' | 'ku'>;
  savedAt?: string;
}

export interface EmbeddedSimBlock {
  id: string;
  simId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Optional relative offset (from block x,y) for an external draggable Mini-Player */
  controlsOffset?: { dx: number; dy: number };
}

export interface NotePage {
  id: string;
  title: string;
  tags?: string[];
  template: PaperTemplateType;
  paperColor?: string; // Custom paper background hex color (white->grey or light beige->vintage beige)
  orientation?: 'portrait' | 'landscape';
  customWidth?: number; // Exact page width for standalone imported PDFs/images (no letterbox border)
  customHeight?: number; // Exact page height for standalone imported PDFs/images (no letterbox border)
  rotation?: number; // 0, 90, 180, 270
  backgroundDataUrl?: string; // Full-page PDF page or imported JPG/PNG background to write on top of
  pdfPageNumber?: number; // 1-based PDF page number rendered on-demand from native PDF binary in IndexedDB
  pdfSourceId?: string; // Unique IndexedDB binary key (`pdf_raw_${pdfSourceId}`) for multi-PDF & Showcase imports
  layers: LayerItem[];
  strokes: StrokeObject[];
  shapes?: StrokeObject[];
  texts: TextObject[];
  images: ImageObject[];
  tapes: TapeObject[];
  aiAnimations?: AiAnimationObject[];
  worksheetBlocks?: WorksheetBlockObject[];
  simEmbeds?: EmbeddedSimBlock[];
  circuitSims?: CircuitSimConfig[];
  activeCircuitSimId?: string;
  springSims?: SpringSimConfig[];
  activeSpringSimId?: string;
  forceSims?: ForceSimConfig[];
  activeForceSimId?: string;
  atomSims?: AtomSimConfig[];
  activeAtomSimId?: string;
  heatSims?: HeatSimConfig[];
  gravityGraphs?: GravityGraphsConfig;
  gravityGraphOriginMode?: GravityGraphOriginMode;
  savedGravityPreset?: SavedGravityPreset;
  savedGravityPresets?: SavedGravityPreset[];
  activeHeatSimId?: string;
  angleMarks?: SavedAngleMark[];
  ruler?: {
    visible: boolean;
    x: number;
    y: number;
    angle: number;
    showMm?: boolean;
    lengthPx?: number;
  };
}

export interface CustomFolderMeta {
  name: string;
  updatedAt: string;
  color?: string;
  icon?: string;
  favorite?: boolean;
  deleted?: boolean;
}

export interface Notebook {
  id: string;
  title: string;
  folder: string;
  folderStyles?: Record<
    string,
    { color?: string; icon?: string; favorite?: boolean; updatedAt?: string }
  >;
  tags?: string[];
  favorite?: boolean;
  coverColor: string;
  updatedAt: string;
  sourceFormat?: '.goodnotes' | '.bestnotes' | '.bestNotes' | '.pdf' | '.docx' | '.image' | '.pptx';
  nativeFileSizeBytes?: number; // Exact original file size in bytes (e.g. 13.1 MB PDF stays 13.1 MB)
  isShowcase?: boolean; // Public read-only demo notebook managed by Admin (`public_showcase_notebooks`)
  tutorialVideoId?: string; // Optional linked walkthrough tutorial slug ('kyklos-nerou' | 'nomos-hooke' | 'diafora-dynamikou' | 'none')
  livePdfId?: string; // Published public Live PDF document ID in `public_live_pdfs/{livePdfId}`
  livePdfSlug?: string; // Clean URL slug for `https://explainboards.web.app/?live=<livePdfSlug>`
  livePdfPublishedAt?: string; // ISO timestamp when Live PDF link was published/updated (undefined when unpublished)
  /** Presentation mode for Digital Worksheets: classic A4 pages vs continuous WordPress/Notion-style Flow Page */
  worksheetLayoutMode?: 'canvas-pages' | 'flow-page';
  /** Ordered 1-column / 2-column rows used when worksheetLayoutMode === 'flow-page' */
  worksheetFlowRows?: WorksheetFlowRow[];
  pages: NotePage[];
}

// Exact ISO A4 aspect ratio (58 / 41 = 1.414634 vs 297 / 210 = 1.414285, i.e. 99.98% A4)
// with an exact integer grid of 41 x 58 squares of 23x23px (0px remainder on right & bottom in Portrait & Landscape!)
export const A4_GRID_STEP_PX = 23;
export const A4_SHORT_PX = 41 * A4_GRID_STEP_PX; // 943px
export const A4_LONG_PX = 58 * A4_GRID_STEP_PX; // 1334px

export function getPageLogicalWidth(page?: NotePage): number {
  if (page?.customWidth && page.customWidth >= 200) return page.customWidth;
  return page?.orientation === 'landscape' ? A4_LONG_PX : A4_SHORT_PX;
}

export function getPageLogicalHeight(page?: NotePage): number {
  if (page?.customHeight && page.customHeight >= 200) return page.customHeight;
  return page?.orientation === 'landscape' ? A4_SHORT_PX : A4_LONG_PX;
}

export interface PaperColorSwatch {
  id: string;
  hex: string;
  label: string;
}

export const PAPER_WHITE_GREY_SWATCHES: PaperColorSwatch[] = [
  { id: 'pure-white', hex: '#ffffff', label: 'Λευκό' },
  { id: 'cool-white', hex: '#f8fafc', label: 'Λευκό Απαλό' },
  { id: 'soft-grey', hex: '#f1f4f8', label: 'Γκρι Ανοιχτό' },
  { id: 'mist-grey', hex: '#e7ebf1', label: 'Γκρι Απαλό' },
];

export const PAPER_BEIGE_VINTAGE_SWATCHES: PaperColorSwatch[] = [
  { id: 'cream-classic', hex: '#fffdf7', label: 'Κρεμ Ανοιχτό' },
  { id: 'beige-light', hex: '#fbf6ea', label: 'Μπεζ Ανοιχτό' },
  { id: 'beige-vintage', hex: '#f6eedc', label: 'Μπεζ Vintage' },
  { id: 'vintage-warm', hex: '#efe4cd', label: 'Vintage Θερμό' },
];

export function getEffectivePaperColor(
  page?: Pick<NotePage, 'template' | 'paperColor'> | null
): string {
  if (page?.paperColor && page.paperColor.trim().length > 0) {
    return page.paperColor.trim();
  }
  if (page?.template === 'dark-grid') {
    return '#0f172a';
  }
  return '#fffdf7';
}

export function isDarkPaperColor(hex?: string | null): boolean {
  if (!hex) return false;
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return false;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum < 0.38;
}

export function getPaperRuleColors(paperHex: string): {
  grid: string;
  pdfGrid: string;
  dot: string;
  cornell: string;
} {
  if (isDarkPaperColor(paperHex)) {
    return {
      grid: 'rgba(148, 163, 184, 0.18)',
      pdfGrid: 'rgba(148, 163, 184, 0.18)',
      dot: 'rgba(148, 163, 184, 0.42)',
      cornell: 'rgba(248, 113, 113, 0.45)',
    };
  }
  const low = paperHex.toLowerCase();
  // Warm vintage beige tones -> subtle warm sepia-grey rulings so they never clash coldly
  if (low === '#fbf6ea' || low === '#f6eedc' || low === '#efe4cd') {
    return {
      grid: 'rgba(142, 132, 114, 0.28)',
      pdfGrid: 'rgba(115, 105, 88, 0.20)',
      dot: 'rgba(125, 114, 96, 0.44)',
      cornell: 'rgba(220, 38, 38, 0.36)',
    };
  }
  // Cool light-grey tones -> slightly crisper slate rulings so lines stay clear on #f1f4f8 / #e7ebf1
  if (low === '#f1f4f8' || low === '#e7ebf1') {
    return {
      grid: 'rgba(130, 144, 164, 0.36)',
      pdfGrid: 'rgba(71, 85, 105, 0.18)',
      dot: 'rgba(100, 116, 139, 0.48)',
      cornell: 'rgba(239, 68, 68, 0.38)',
    };
  }
  // Classic #fffdf7 / #ffffff / #f8fafc
  return {
    grid: 'rgba(180, 190, 205, 0.35)',
    pdfGrid: 'rgba(71, 85, 105, 0.14)',
    dot: 'rgba(120, 130, 145, 0.45)',
    cornell: 'rgba(239, 68, 68, 0.40)',
  };
}


