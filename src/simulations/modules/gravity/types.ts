export interface GravitySegment {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  strokeId: string;
  halfWidth?: number;
}

export interface GravityTether {
  strokeId: string;
  pivotX: number;
  pivotY: number;
  length: number;
}

export interface GravitySpringBumper {
  strokeId: string;
  /** Wall/fixed anchored endpoint */
  anchorX: number;
  anchorY: number;
  /** Unit vector pointing from anchor -> free tip */
  dirX: number;
  dirY: number;
  /** Natural uncompressed length in px */
  restLength: number;
  /** Original drawn length in px (preserved across Δx₀ initial compression adjustments) */
  drawnRestLength?: number;
  /** Live length in px (shrinks when compressed by a body) */
  currentLength: number;
  /** Minimum coil-bind length in px */
  minLength: number;
  /** Half-width of the spring coils perpendicular to axis */
  halfThickness: number;
  /** Spring constant k in N/m */
  k: number;
  /** Display label ('k' if single spring, 'k₁' / 'k₂' if 2+ springs) */
  label?: string;
  color: string;
  lineWidth: number;
  coils: number;
  /** Live elastic potential energy U_el = 0.5 * k * dx^2 in Joules */
  elasticEnergyJ: number;
  /** If the anchor end also touches a dynamic body at t = 0 (body-to-body spring, e.g. m₁–spring–m₂!) */
  attachedBodyAId?: string;
  /** If the free tip touches a dynamic body at t = 0, binds bi-directionally (both compression & extension!) */
  attachedBodyId?: string;
  /** Original stroke points in spring-local coordinates (u along anchor->tip, v perpendicular) to preserve exact user shape! */
  localPoints?: Array<{ u: number; v: number }>;
}

export interface GravityPulleySystem {
  pulleyStrokeId: string;
  cx: number;
  cy: number;
  radius: number;
  wheelAngle: number;
  bodyAId: string;
  bodyBId: string;
  /** Local attachment point on body A's perimeter (relative to body center, unrotated) */
  attachLocalAx: number;
  attachLocalAy: number;
  /** Local attachment point on body B's perimeter (relative to body center, unrotated) */
  attachLocalBx: number;
  attachLocalBy: number;
  stringStrokeIds: string[];
  totalLength: number;
  sideSignA: 1 | -1;
  sideSignB: 1 | -1;
  isVerticalHangA?: boolean;
  isVerticalHangB?: boolean;
  tanAx: number;
  tanAy: number;
  tanBx: number;
  tanBy: number;
  tensionN: number;
  label: string;
  color: string;
  lineWidth: number;
}

export interface GravityPusher {
  strokeId: string;
  dir: 1 | -1; // auto-detected from torso lean (+1 = right →, -1 = left ←)
  role: 'push' | 'pull';
  color: string;
  label: string; // 'F' when single, 'F₁' / 'F₂' when multiple
  initCx: number;
}

export interface GravityBodyState {
  strokeId: string;
  label: string;
  color: string;
  shapeKind: 'ball' | 'box';
  pinned: boolean;
  initCx: number;
  initCy: number;
  cx: number;
  cy: number;
  initVx: number;
  initVy: number;
  vx: number;
  vy: number;
  radius: number;
  halfW: number;
  halfH: number;
  initAngle?: number;
  angle?: number;
  mass: number;
  // Live physics telemetry (updated each physics step)
  normalX: number;
  normalY: number;
  normalForceN: number;
  frictionForceN: number;
  onGround: boolean;
  trail: { x: number; y: number }[];
  apexMarks?: {
    x: number;
    y: number;
    angle: number;
    createdAtMs: number;
  }[];
  prevStepVy?: number;
  restSeconds?: number;
  uFlashUntilMs?: number;
  tether?: GravityTether;
  pushers?: GravityPusher[];
  v0ArrowStrokeId?: string;
  /** Live rope tension vectors acting ON this body from attached pulley ropes */
  pulleyTensions?: Array<{ fx: number; fy: number; tensionN: number; label: string }>;
  /** Contact normal reaction exerted by a pulley stop when this body rests against the pulley rim */
  pulleyStopReaction?: { fx: number; fy: number; forceN: number };
}

export type GravityGraphKey = 'xt' | 'yt' | 'ut' | 'uxt' | 'uyt' | 'ku';

export type GravityGraphOriginMode = 'bottom-left' | 'start';

export interface GravityGraphItemConfig {
  visible: boolean;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  customMoved?: boolean;
}

export interface GravityGraphsConfig {
  xt: GravityGraphItemConfig;
  yt: GravityGraphItemConfig;
  ut: GravityGraphItemConfig;
  uxt: GravityGraphItemConfig;
  uyt: GravityGraphItemConfig;
  ku: GravityGraphItemConfig;
}

export interface GravityBodyGraphTelemetry {
  x: number;
  y: number;
  xGround: number;
  yGround: number;
  u: number;
  ux: number;
  uy: number;
  k: number;
  uPot: number;
}

export interface GravityGraphSample {
  t: number;
  x: number;       // horizontal displacement from start in meters (m)
  y: number;       // vertical displacement from start in meters (m, positive upwards)
  xGround: number; // horizontal position from leftmost scene point in meters (m, >= 0)
  yGround: number; // height from lowest scene point in meters (m, >= 0)
  u: number;       // signed speed in m/s
  ux: number;      // horizontal velocity in m/s
  uy: number;      // vertical velocity in m/s (positive upwards)
  k: number;       // kinetic energy K in Joules (J)
  uPot: number;    // gravitational potential energy U in Joules (J)
  /** Elastic potential energy stored in spring bumpers (J) */
  uElastic?: number;
  /** Per-body telemetry snapshots keyed by body.strokeId so switching tracked body updates all graphs retroactively */
  byBody?: Record<string, GravityBodyGraphTelemetry>;
}

export interface GravityGraphHitBox {
  key: GravityGraphKey;
  x: number;
  y: number;
  origX: number;
  origY: number;
  width: number;
  height: number;
}

export interface GravityGraphResizeHandle {
  key: GravityGraphKey;
  mode: 'width' | 'height';
  x: number;
  y: number;
  axisLeftX: number;
  axisRefY: number; // axisMidY for x-t / u-t, axisBaseY for K,U-t
  gx: number;
  customMoved: boolean;
}

export interface GravityOverlayHitData {
  graphBoxes: GravityGraphHitBox[];
  graphResizeHandles: GravityGraphResizeHandle[];
}

export interface GravityLabConfig {
  gravity: number; // m/s^2 (0 = space, 1.6 = Moon, 9.8 = Earth, 24.8 = Jupiter)
  restitution: number; // 0 = plastic stop, 0.78 = damped bounce, 1.0 = elastic
  frictionEnabled: boolean;
  frictionMu: number; // 0.02 .. 20.0 (non-linear slider: 0.02..1.00 fine + up to 20.0 instant stop)
  airDragEnabled: boolean;
  airDragCoeff: number; // 0.02 .. 0.30
  pageBoundsEnabled: boolean; // true = bounce off page edges; false = fly/fall freely off-page
  guideRailEnabled: boolean; // true = hug convex ramp/shelf corners smoothly without ski-jump liftoff
  pushForceN: number; // Legacy/default magnitude in Newtons (-40 .. +40 N)
  pusherForcesN: Record<string, number>; // Per-Stickman signed force F (-40 .. +40 N) keyed by strokeId
  showVelocity: boolean; // Velocity vector v (drawn outside, slightly above & ahead of body)
  showForces: boolean; // Individual forces (W, N, F, T) — mutually exclusive with showNetForce
  showNetForce: boolean; // Net resultant force F_ol — mutually exclusive with showForces
  showVectors: boolean; // Legacy alias kept for compatibility
  showTrail: boolean;
  showEnergy: boolean;
  showApexLevel: boolean;
  graphOriginMode: GravityGraphOriginMode;
  /** Selected body for graphs & energy panel: specific body.strokeId, or 'system' for whole-system energy */
  trackedBodyId?: string;
  /** Per-body mass overrides in kg keyed by body.strokeId (e.g. for exact m₁ = m₂ elastic collisions) */
  bodyMassOverrides?: Record<string, number>;
  /** Spring bumper stiffness k in N/m (used when scene contains spring bumpers) */
  springK?: number;
  /** Per-spring stiffness overrides in N/m keyed by spring.strokeId (k₁, k₂, ...) */
  springKOverrides?: Record<string, number>;
  /** Initial spring compression Δx₀ in meters (0..1.50 m) applied to attached springs before launch */
  springInitCompressionM?: number;
  /** Optional explicit initial launch speed u₀ override in m/s (persisted in SavedGravityPreset) */
  initialSpeedMs?: number;
  graphs: GravityGraphsConfig;
}

export const DEFAULT_GRAVITY_CONFIG: GravityLabConfig = {
  gravity: 9.8,
  restitution: 1.0,
  frictionEnabled: false,
  frictionMu: 0.18,
  airDragEnabled: false,
  airDragCoeff: 0.08,
  pageBoundsEnabled: true,
  guideRailEnabled: true,
  pushForceN: 14,
  pusherForcesN: {},
  showVelocity: false,
  showForces: false,
  showNetForce: false,
  showVectors: false,
  showTrail: true,
  showEnergy: true,
  showApexLevel: false,
  graphOriginMode: 'bottom-left',
  trackedBodyId: undefined,
  springK: 45,
  springInitCompressionM: 0,
  graphs: {
    xt: { visible: false },
    yt: { visible: false },
    ut: { visible: false },
    uxt: { visible: false },
    uyt: { visible: false },
    ku: { visible: false },
  },
};

export interface GravityEnergyStats {
  kineticJ: number;
  potentialJ: number;
  elasticJ?: number;
  totalJ: number;
  speedMs: number;
  heightM: number;
  refFloorY: number;
  uFlashIntensity?: number;
}
