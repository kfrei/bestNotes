import type { StrokeObject } from '../../../types/note';
import type {
  GravityBodyState,
  GravityLabConfig,
  GravitySegment,
  GravitySpringBumper,
} from './types';
import { GRAVITY_PX_PER_M } from './gravityGeometry';

const springsByBodiesRef = new WeakMap<GravityBodyState[], GravitySpringBumper[]>();

export function setGravitySpringsForBodies(
  bodies: GravityBodyState[],
  springs: GravitySpringBumper[]
): void {
  springsByBodiesRef.set(bodies, springs);
}

export function getGravitySpringsForBodies(
  bodies: GravityBodyState[]
): GravitySpringBumper[] {
  return springsByBodiesRef.get(bodies) || [];
}

export function resetGravitySpringsForBodies(bodies: GravityBodyState[]): void {
  const springs = springsByBodiesRef.get(bodies);
  if (!springs) return;
  for (const sp of springs) {
    sp.currentLength = sp.restLength;
    sp.elasticEnergyJ = 0;
  }
}

function minDistToSegments(x: number, y: number, segments: GravitySegment[]): number {
  let best = Infinity;
  for (const seg of segments) {
    const abx = seg.bx - seg.ax;
    const aby = seg.by - seg.ay;
    const lenSq = abx * abx + aby * aby;
    const t =
      lenSq > 1e-4 ? Math.max(0, Math.min(1, ((x - seg.ax) * abx + (y - seg.ay) * aby) / lenSq)) : 0;
    const d = Math.hypot(x - (seg.ax + t * abx), y - (seg.ay + t * aby));
    if (d < best) best = d;
  }
  return best;
}

/**
 * Converts a `shapeType === 'spring'` stroke into a compressible `GravitySpringBumper`.
 * Automatically determines which endpoint is anchored to a wall (or furthest from dynamic bodies)
 * and which endpoint is the free bumper tip facing incoming bodies.
 */
export function buildSpringBumperFromStroke(
  s: StrokeObject,
  dynamicBodies: GravityBodyState[],
  segments: GravitySegment[]
): GravitySpringBumper | null {
  if (!s.points || s.points.length < 2) return null;

  // Compute true principal (long) axis of the spring via closed-form 2D PCA on all stroke points:
  // works identically for horizontal, vertical, and arbitrarily rotated inclined springs!
  let meanX = 0;
  let meanY = 0;
  for (const pt of s.points) {
    meanX += pt.x;
    meanY += pt.y;
  }
  meanX /= s.points.length;
  meanY /= s.points.length;

  let cxx = 0;
  let cxy = 0;
  let cyy = 0;
  for (const pt of s.points) {
    const dx = pt.x - meanX;
    const dy = pt.y - meanY;
    cxx += dx * dx;
    cxy += dx * dy;
    cyy += dy * dy;
  }

  let theta = 0.5 * Math.atan2(2 * cxy, cxx - cyy);
  let ux = Math.cos(theta);
  let uy = Math.sin(theta);

  // Snap tiny <2.5° hand-jitter to pure horizontal/vertical while leaving genuine inclines untouched
  if (Math.abs(uy) < 0.044) {
    ux = 1;
    uy = 0;
  } else if (Math.abs(ux) < 0.044) {
    ux = 0;
    uy = 1;
  }

  const measureExtents = (axX: number, axY: number) => {
    const pX = -axY;
    const pY = axX;
    let minP = Infinity;
    let maxP = -Infinity;
    let minPerp = Infinity;
    let maxPerp = -Infinity;
    for (const pt of s.points) {
      const proj = pt.x * axX + pt.y * axY;
      const perp = pt.x * pX + pt.y * pY;
      if (proj < minP) minP = proj;
      if (proj > maxP) maxP = proj;
      if (perp < minPerp) minPerp = perp;
      if (perp > maxPerp) maxPerp = perp;
    }
    return { minP, maxP, minPerp, maxPerp, spanP: maxP - minP, spanPerp: maxPerp - minPerp };
  };

  let ext = measureExtents(ux, uy);
  // Guarantee the chosen axis is strictly the LONG axis (never perpendicular!)
  if (ext.spanPerp > ext.spanP) {
    const prevUx = ux;
    ux = -uy;
    uy = prevUx;
    ext = measureExtents(ux, uy);
  }

  const pxAxis = -uy;
  const pyAxis = ux;
  const midPerp = (ext.minPerp + ext.maxPerp) * 0.5;
  const restLength = Math.max(28, ext.spanP);
  const halfThickness = Math.max(8, Math.min(28, ext.spanPerp * 0.5));

  const endA = {
    x: ux * ext.minP + pxAxis * midPerp,
    y: uy * ext.minP + pyAxis * midPerp,
  };
  const endB = {
    x: ux * ext.maxP + pxAxis * midPerp,
    y: uy * ext.maxP + pyAxis * midPerp,
  };

  // Decide which endpoint is wall-anchored vs free bumper tip:
  // 1. Check proximity to a perpendicular wall segment, OR
  // 2. Whichever endpoint is FURTHER from the dynamic bodies is the anchored wall end!
  const wallDistA = minDistToSegments(endA.x, endA.y, segments);
  const wallDistB = minDistToSegments(endB.x, endB.y, segments);

  let anchor = endB;
  let freeTip = endA;

  if (dynamicBodies.length > 0) {
    let bodyDistA = Infinity;
    let bodyDistB = Infinity;
    for (const bd of dynamicBodies) {
      const da = Math.hypot(bd.initCx - endA.x, bd.initCy - endA.y);
      const db = Math.hypot(bd.initCx - endB.x, bd.initCy - endB.y);
      if (da < bodyDistA) bodyDistA = da;
      if (db < bodyDistB) bodyDistB = db;
    }
    if (bodyDistA <= bodyDistB) {
      // Dynamic body is closer to endA -> endA is free tip, endB is anchored wall end
      anchor = endB;
      freeTip = endA;
    } else {
      anchor = endA;
      freeTip = endB;
    }
  } else if (wallDistA < wallDistB) {
    anchor = endA;
    freeTip = endB;
  }

  const dx = freeTip.x - anchor.x;
  const dy = freeTip.y - anchor.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const dirX = dx / len;
  const dirY = dy / len;
  const perpDirX = -dirY;
  const perpDirY = dirX;

  // Store exact original stroke points in spring-local frame (u: 0..restLength, v: perpendicular offset)
  // so the spring keeps 100% of its authentic drawn shape at any angle and compresses smoothly along its axis!
  const localPoints = s.points.map((pt) => {
    const rx = pt.x - anchor.x;
    const ry = pt.y - anchor.y;
    return {
      u: rx * dirX + ry * dirY,
      v: rx * perpDirX + ry * perpDirY,
    };
  });

  return {
    strokeId: s.id,
    anchorX: anchor.x,
    anchorY: anchor.y,
    dirX,
    dirY,
    restLength,
    currentLength: restLength,
    minLength: Math.max(14, restLength * 0.24),
    halfThickness,
    k: 45,
    color: s.color || '#1b2a4a',
    lineWidth: Math.max(2, Math.min(4, s.width || 2.5)),
    coils: Math.max(5, Math.min(12, Math.round(restLength / 13))),
    elasticEnergyJ: 0,
    localPoints,
  };
}

/**
 * Symplectic sub-step (480Hz) for all spring bumpers in the Mechanics scene.
 * Computes exact Hooke restoring force F = k * Δx, coil-bind protection, and live U_el = 0.5*k*Δx².
 */
export function applyGravitySpringBumpersSubStep(
  bodies: GravityBodyState[],
  springs: GravitySpringBumper[],
  config: GravityLabConfig,
  subDt: number
): void {
  if (springs.length === 0) return;

  for (const sp of springs) {
    const k = Math.max(5, config.springK ?? sp.k);
    sp.k = k;
    let maxCompressionPx = 0;

    for (const b of bodies) {
      if (b.pinned) continue;
      const relX = b.cx - sp.anchorX;
      const relY = b.cy - sp.anchorY;
      // Projection along spring axis (0 = anchor wall, restLength = uncompressed free tip)
      const along = relX * sp.dirX + relY * sp.dirY;
      // Perpendicular distance from spring centerline
      const perpX = -sp.dirY;
      const perpY = sp.dirX;
      const perpDist = Math.abs(relX * perpX + relY * perpY);

      const relBoxAngle = Math.atan2(sp.dirY, sp.dirX) - (b.angle || 0);
      const cosRel = Math.abs(Math.cos(relBoxAngle));
      const sinRel = Math.abs(Math.sin(relBoxAngle));
      const bodyHalfAlong =
        b.shapeKind === 'ball'
          ? b.radius
          : cosRel * b.halfW + sinRel * b.halfH;
      const bodyHalfPerp =
        b.shapeKind === 'ball'
          ? b.radius
          : sinRel * b.halfW + cosRel * b.halfH;

      // Body aligns vertically/laterally with the spring corridor?
      if (perpDist > sp.halfThickness + bodyHalfPerp + 6) continue;

      const bodyContactAlong = along - bodyHalfAlong;
      // Contact occurs when the body's front face enters [0, restLength] from the free-tip side
      if (bodyContactAlong < sp.restLength && along > -bodyHalfAlong * 0.5) {
        const compressionPx = Math.max(0, sp.restLength - bodyContactAlong);
        if (compressionPx > maxCompressionPx) {
          maxCompressionPx = compressionPx;
        }
        const maxComp = sp.restLength - sp.minLength;
        const clampedCompPx = Math.min(compressionPx, maxComp);
        const compM = clampedCompPx / GRAVITY_PX_PER_M;

        // Hooke restoring force pushing body along +dir (away from anchor)
        const forceN = k * compM;
        const accelPx = (forceN / Math.max(0.2, b.mass)) * GRAVITY_PX_PER_M;
        b.vx += sp.dirX * accelPx * subDt;
        b.vy += sp.dirY * accelPx * subDt;

        // Hard coil-bind wall if compressed past minLength so body never tunnels through wall
        if (bodyContactAlong < sp.minLength) {
          const pushOut = sp.minLength - bodyContactAlong;
          b.cx += sp.dirX * pushOut;
          b.cy += sp.dirY * pushOut;
          const vAlong = b.vx * sp.dirX + b.vy * sp.dirY;
          if (vAlong < 0) {
            const e = Math.max(0.2, config.restitution);
            b.vx -= (1 + e) * vAlong * sp.dirX;
            b.vy -= (1 + e) * vAlong * sp.dirY;
          }
        }
        // Reset rest timer whenever spring is actively pushing the body
        b.restSeconds = 0;
      }
    }

    if (maxCompressionPx > 0) {
      const clampedComp = Math.min(maxCompressionPx, sp.restLength - sp.minLength);
      sp.currentLength = sp.restLength - clampedComp;
      const compM = clampedComp / GRAVITY_PX_PER_M;
      sp.elasticEnergyJ = 0.5 * k * compM * compM;
    } else {
      // Smooth elastic recovery when unloaded
      sp.currentLength += (sp.restLength - sp.currentLength) * Math.min(1, subDt * 35);
      if (Math.abs(sp.restLength - sp.currentLength) < 0.3) {
        sp.currentLength = sp.restLength;
      }
      sp.elasticEnergyJ = 0;
    }
  }
}

/**
 * Renders live dynamically compressing coil springs in the Mechanics canvas overlay.
 */
export function renderGravitySpringBumpers(
  ctx: CanvasRenderingContext2D,
  springs: GravitySpringBumper[]
): void {
  if (springs.length === 0) return;

  for (const sp of springs) {
    const compRatio = Math.max(
      0,
      Math.min(1, (sp.restLength - sp.currentLength) / Math.max(1, sp.restLength - sp.minLength))
    );
    const angle = Math.atan2(sp.dirY, sp.dirX);
    const L = Math.max(sp.minLength, sp.currentLength);
    const scaleL = L / Math.max(1, sp.restLength);
    const amp = sp.halfThickness * 0.92;

    ctx.save();
    ctx.translate(sp.anchorX, sp.anchorY);
    ctx.rotate(angle);

    // Subtle orange tint while actively compressed
    ctx.strokeStyle = compRatio > 0.04 ? '#c2410c' : sp.color;
    ctx.lineWidth = sp.lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (sp.localPoints && sp.localPoints.length >= 2) {
      // Preserve 100% of the original drawn spring geometry, compressing cleanly along its axis
      ctx.beginPath();
      for (let i = 0; i < sp.localPoints.length; i++) {
        const pt = sp.localPoints[i];
        const px = pt.u * scaleL;
        const py = pt.v;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    } else {
      const lead = Math.min(10, L * 0.14);
      const coilSpan = Math.max(6, L - lead * 2);
      const coils = sp.coils;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(lead, 0);
      const steps = coils * 16;
      for (let i = 1; i <= steps; i++) {
        const u = i / steps;
        const theta = u * coils * Math.PI * 2;
        const loopR = Math.min(amp * 0.36, (coilSpan / coils) * 0.38);
        const px = lead + u * coilSpan - Math.cos(theta) * loopR + loopR;
        const py = -Math.sin(theta) * amp;
        ctx.lineTo(px, py);
      }
      ctx.lineTo(L, 0);
      ctx.stroke();
    }

    // Small perpendicular bumper cap on the free contact end only
    ctx.beginPath();
    ctx.moveTo(L, -amp * 0.6);
    ctx.lineTo(L, amp * 0.6);
    ctx.stroke();

    ctx.restore();
  }
}
