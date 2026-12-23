import type { StrokeObject } from '../../../types/note';
import type {
  GravityBodyState,
  GravityPulleySystem,
  GravitySegment,
} from './types';
import { getStrokeBounds, GRAVITY_PX_PER_M } from './gravityGeometry';

const pulleysByBodiesMap = new WeakMap<GravityBodyState[], GravityPulleySystem[]>();

export function setGravityPulleysForBodies(
  bodies: GravityBodyState[],
  pulleys: GravityPulleySystem[]
): void {
  pulleysByBodiesMap.set(bodies, pulleys);
}

export function getGravityPulleysForBodies(
  bodies: GravityBodyState[]
): GravityPulleySystem[] {
  return pulleysByBodiesMap.get(bodies) || [];
}

/**
 * Computes the exact tangent point on a circle (cx, cy, r) as seen from external point (px, py),
 * selecting the side specified by `sideSign` (+1 or -1).
 */
export function computePulleyTangentPoint(
  cx: number,
  cy: number,
  r: number,
  px: number,
  py: number,
  sideSign: 1 | -1
): { x: number; y: number; dist: number; ux: number; uy: number } {
  const dx = px - cx;
  const dy = py - cy;
  const dCenter = Math.hypot(dx, dy);
  if (dCenter <= r + 0.5) {
    // Point is on or inside pulley rim: fallback radially outward
    const inv = dCenter > 1e-4 ? 1 / dCenter : 1;
    const rx = dCenter > 1e-4 ? dx * inv : 0;
    const ry = dCenter > 1e-4 ? dy * inv : 1;
    const tx = cx + rx * r;
    const ty = cy + ry * r;
    return { x: tx, y: ty, dist: 0, ux: -rx, uy: -ry };
  }
  const baseAng = Math.atan2(dy, dx);
  const alpha = Math.acos(Math.min(1, r / dCenter));
  const tangAng = baseAng + sideSign * alpha;
  const tx = cx + Math.cos(tangAng) * r;
  const ty = cy + Math.sin(tangAng) * r;
  const toTanX = tx - px;
  const toTanY = ty - py;
  const dist = Math.hypot(toTanX, toTanY);
  const invD = dist > 1e-4 ? 1 / dist : 0;
  return {
    x: tx,
    y: ty,
    dist,
    ux: toTanX * invD,
    uy: toTanY * invD,
  };
}

/** Exact drawn pulley radius (mean distance of the circle's points from its center). */
export function getPulleyRadiusFromStroke(
  pts: { x: number; y: number }[],
  cx: number,
  cy: number,
  fallback: number
): number {
  if (!pts || pts.length < 4) return fallback;
  let sum = 0;
  for (const p of pts) sum += Math.hypot(p.x - cx, p.y - cy);
  const r = sum / pts.length;
  return Number.isFinite(r) && r > 4 ? r : fallback;
}

function getBodyAttachWorldPoint(
  b: GravityBodyState,
  localX: number,
  localY: number
): { x: number; y: number } {
  // Axis-aligned boxes (flat table / vertical hang): ALWAYS pin the rope end onto the REAL drawn box boundary
  // (absolute angle geometry), so a stale/oversized local offset can never leave the rope floating off the box!
  if (b.shapeKind === 'box') {
    const absAng = b.angle ?? b.initAngle ?? 0;
    const quarter = Math.PI * 0.5;
    const off = Math.abs(absAng - Math.round(absAng / quarter) * quarter);
    if (off < 0.05) {
      const sinA = Math.abs(Math.sin(absAng));
      const cosA = Math.abs(Math.cos(absAng));
      const wHW = cosA * b.halfW + sinA * b.halfH;
      const wHH = sinA * b.halfW + cosA * b.halfH;
      let lx = Math.max(-wHW, Math.min(wHW, localX));
      let ly = Math.max(-wHH, Math.min(wHH, localY));
      // Keep the attach point ON the perimeter: snap to the nearest face if it drifted inside/outside
      const dX = wHW - Math.abs(lx);
      const dY = wHH - Math.abs(ly);
      if (Math.abs(localX) > wHW * 0.5 && (dX <= dY + 1e-6 || Math.abs(localY) <= wHH - 2)) {
        lx = lx >= 0 ? wHW : -wHW;
      } else if (dY < dX) {
        ly = ly >= 0 ? wHH : -wHH;
      }
      return { x: b.cx + lx, y: b.cy + ly };
    }
  }
  const ang = (b.angle ?? b.initAngle ?? 0) - (b.initAngle ?? 0);
  if (Math.abs(ang) < 1e-4) {
    return { x: b.cx + localX, y: b.cy + localY };
  }
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  return {
    x: b.cx + localX * c - localY * s,
    y: b.cy + localX * s + localY * c,
  };
}

function computeBodyPerimeterAttachOffset(
  b: GravityBodyState,
  endPt: { x: number; y: number },
  pulleyCx: number,
  pulleyCy: number,
  pulleyR: number,
  rimPt: { x: number; y: number }
): { lx: number; ly: number } {
  const dx = endPt.x - b.cx;
  const dy = endPt.y - b.cy;
  const ropeDx = rimPt.x - endPt.x;
  const ropeDy = rimPt.y - endPt.y;
  const isNearHoriz = Math.abs(ropeDy) < Math.abs(ropeDx) * 0.42;
  const isNearVert = Math.abs(ropeDx) < Math.abs(ropeDy) * 0.42;

  if (b.shapeKind === 'ball') {
    if (isNearHoriz) {
      const targetY = rimPt.y <= pulleyCy ? pulleyCy - pulleyR : pulleyCy + pulleyR;
      const ly = Math.max(-b.radius * 0.85, Math.min(b.radius * 0.85, targetY - b.cy));
      const lxMag = Math.sqrt(Math.max(0, b.radius * b.radius - ly * ly));
      return { lx: ropeDx >= 0 ? lxMag : -lxMag, ly };
    }
    if (isNearVert) {
      const targetX = rimPt.x >= pulleyCx ? pulleyCx + pulleyR : pulleyCx - pulleyR;
      const lx = Math.max(-b.radius * 0.85, Math.min(b.radius * 0.85, targetX - b.cx));
      const lyMag = Math.sqrt(Math.max(0, b.radius * b.radius - lx * lx));
      return { lx, ly: ropeDy <= 0 ? -lyMag : lyMag };
    }
    const d = Math.hypot(dx, dy);
    if (d < 1e-3) return { lx: 0, ly: -b.radius };
    const scale = Math.min(d, b.radius) / d;
    return { lx: dx * scale, ly: dy * scale };
  }

  // Box / rotated box: align horizontal ropes strictly parallel to the table (at pulley tangent Y)
  // and vertical ropes strictly vertical (at pulley tangent X), clamped within the box's world extents!
  const ang = b.initAngle ?? 0;
  const sinA = Math.abs(Math.sin(ang));
  const cosA = Math.abs(Math.cos(ang));
  const worldHalfW = cosA * b.halfW + sinA * b.halfH;
  const worldHalfH = sinA * b.halfW + cosA * b.halfH;
  if (isNearHoriz) {
    const lx = ropeDx >= 0 ? worldHalfW : -worldHalfW;
    const targetY = rimPt.y <= pulleyCy ? pulleyCy - pulleyR : pulleyCy + pulleyR;
    const ly = Math.max(-worldHalfH + 2, Math.min(worldHalfH - 2, targetY - b.cy));
    return { lx, ly };
  }
  if (isNearVert) {
    const ly = ropeDy <= 0 ? -worldHalfH : worldHalfH;
    const targetX = rimPt.x >= pulleyCx ? pulleyCx + pulleyR : pulleyCx - pulleyR;
    const lx = Math.max(-worldHalfW + 2, Math.min(worldHalfW - 2, targetX - b.cx));
    return { lx, ly };
  }

  const c = Math.cos(-ang);
  const s = Math.sin(-ang);
  const ux = dx * c - dy * s;
  const uy = dx * s + dy * c;
  const ax = Math.abs(ux) / Math.max(1, b.halfW);
  const ay = Math.abs(uy) / Math.max(1, b.halfH);
  let clampedUx = Math.max(-b.halfW, Math.min(b.halfW, ux));
  let clampedUy = Math.max(-b.halfH, Math.min(b.halfH, uy));
  if (ax >= ay) {
    clampedUx = ux >= 0 ? b.halfW : -b.halfW;
    if (Math.abs(clampedUy) <= b.halfH * 0.55) clampedUy = 0;
  } else {
    clampedUy = uy >= 0 ? b.halfH : -b.halfH;
    if (Math.abs(clampedUx) <= b.halfW * 0.55) clampedUx = 0;
  }
  const c2 = Math.cos(ang);
  const s2 = Math.sin(ang);
  return {
    lx: clampedUx * c2 - clampedUy * s2,
    ly: clampedUx * s2 + clampedUy * c2,
  };
}

function getBodyApproxRadius(b: GravityBodyState): number {
  return b.shapeKind === 'ball' ? b.radius : Math.hypot(b.halfW, b.halfH);
}

function isPointNearBody(px: number, py: number, b: GravityBodyState, pad = 26): boolean {
  if (b.shapeKind === 'ball') {
    return Math.hypot(px - b.cx, py - b.cy) <= b.radius + pad;
  }
  const ang = b.angle ?? b.initAngle ?? 0;
  const dx = px - b.cx;
  const dy = py - b.cy;
  const c = Math.cos(-ang);
  const s = Math.sin(-ang);
  const ux = dx * c - dy * s;
  const uy = dx * s + dy * c;
  return Math.abs(ux) <= b.halfW + pad && Math.abs(uy) <= b.halfH + pad;
}

/**
 * Detects pulley systems from `pulleyStrokes` and `potentialTethers`.
 * - A line touching near the pulley rim (strict tolerance: <= 18px from rim, NOT from far away!)
 *   and ending on a dynamic body becomes one rope arm of that pulley.
 * - A line touching the pulley center (axle support rod) and NOT ending on a dynamic body
 *   is treated as a static visual support rod (excluded from collision segments & tethers).
 */
export function buildGravityPulleysFromStrokes(
  pulleyStrokes: StrokeObject[],
  potentialTethers: StrokeObject[],
  bodies: GravityBodyState[],
  consumedStrokeIds: Set<string>
): {
  pulleys: GravityPulleySystem[];
  usedTetherIds: Set<string>;
  supportRodIds: Set<string>;
} {
  const pulleys: GravityPulleySystem[] = [];
  const usedTetherIds = new Set<string>();
  const supportRodIds = new Set<string>();

  if (pulleyStrokes.length === 0) {
    return { pulleys, usedTetherIds, supportRodIds };
  }

  const dynamicBodies = bodies.filter((b) => !b.pinned);
  const RIM_STRICT_TOL = 18; // Strict proximity to pulley rim — never snaps from far away!

  const subs = ['₁', '₂', '₃', '₄'];

  for (const ps of pulleyStrokes) {
    const b = getStrokeBounds(ps);
    const cx = b.cx;
    const cy = b.cy;
    const radius = Math.max(8, Math.min(b.w, b.h) * 0.48);

    interface RopeCandidate {
      lineStroke: StrokeObject;
      body: GravityBodyState;
      rimPt: { x: number; y: number };
      bodyEndPt: { x: number; y: number };
      sideSign: 1 | -1;
      rimDistErr: number;
    }

    const ropeCandidates: RopeCandidate[] = [];

    for (const line of potentialTethers) {
      if (usedTetherIds.has(line.id) || supportRodIds.has(line.id)) continue;
      if (line.points.length < 2) continue;
      const p0 = line.points[0];
      const p1 = line.points[line.points.length - 1];

      const d0Center = Math.hypot(p0.x - cx, p0.y - cy);
      const d1Center = Math.hypot(p1.x - cx, p1.y - cy);
      const d0Rim = Math.abs(d0Center - radius);
      const d1Rim = Math.abs(d1Center - radius);

      // Check if one end is strictly close to the pulley rim (or slightly inside rim, > 0.35*r)
      const p0NearRim = d0Rim <= RIM_STRICT_TOL || (d0Center <= radius && d0Center >= radius * 0.35);
      const p1NearRim = d1Rim <= RIM_STRICT_TOL || (d1Center <= radius && d1Center >= radius * 0.35);

      const findBodyAt = (pt: { x: number; y: number }) => {
        let best: GravityBodyState | null = null;
        let bestD = Infinity;
        for (const body of dynamicBodies) {
          if (isPointNearBody(pt.x, pt.y, body, 26)) {
            const d = Math.hypot(pt.x - body.cx, pt.y - body.cy);
            if (d < bestD) {
              bestD = d;
              best = body;
            }
          }
        }
        return best;
      };

      const bodyAt0 = findBodyAt(p0);
      const bodyAt1 = findBodyAt(p1);

      // Case 1: Axle support rod (touches center <= 0.65*r and does NOT attach to a dynamic body)
      if ((d0Center <= radius * 0.68 && !bodyAt1) || (d1Center <= radius * 0.68 && !bodyAt0)) {
        supportRodIds.add(line.id);
        continue;
      }

      // Case 2: Rope arm from pulley rim to a dynamic body
      let rimPt: { x: number; y: number } | null = null;
      let bodyEndPt: { x: number; y: number } | null = null;
      let body: GravityBodyState | null = null;
      let rimDistErr = Infinity;

      if (p0NearRim && bodyAt1) {
        rimPt = p0;
        bodyEndPt = p1;
        body = bodyAt1;
        rimDistErr = d0Rim;
      } else if (p1NearRim && bodyAt0) {
        rimPt = p1;
        bodyEndPt = p0;
        body = bodyAt0;
        rimDistErr = d1Rim;
      }

      if (rimPt && bodyEndPt && body) {
        const attachOff = computeBodyPerimeterAttachOffset(body, bodyEndPt, cx, cy, radius, rimPt);
        const attPt = { x: body.cx + attachOff.lx, y: body.cy + attachOff.ly };
        // Pick the tangent side (+1 or -1) closest to the user's drawn rim endpoint
        const tanPlus = computePulleyTangentPoint(cx, cy, radius, attPt.x, attPt.y, 1);
        const tanMinus = computePulleyTangentPoint(cx, cy, radius, attPt.x, attPt.y, -1);
        const errPlus = Math.hypot(tanPlus.x - rimPt.x, tanPlus.y - rimPt.y);
        const errMinus = Math.hypot(tanMinus.x - rimPt.x, tanMinus.y - rimPt.y);
        const sideSign: 1 | -1 = errPlus <= errMinus ? 1 : -1;

        ropeCandidates.push({
          lineStroke: line,
          body,
          rimPt,
          bodyEndPt,
          sideSign,
          rimDistErr,
        });
      }
    }

    // Deduplicate by body (keep closest rim match per body)
    const byBody = new Map<string, RopeCandidate>();
    for (const cand of ropeCandidates) {
      const prev = byBody.get(cand.body.strokeId);
      if (!prev || cand.rimDistErr < prev.rimDistErr) {
        byBody.set(cand.body.strokeId, cand);
      }
    }
    const uniqueArms = Array.from(byBody.values()).sort((a, b) => a.rimDistErr - b.rimDistErr);

    if (uniqueArms.length >= 2) {
      const armA = uniqueArms[0];
      const armB = uniqueArms[1];
      const offA = computeBodyPerimeterAttachOffset(
        armA.body,
        armA.bodyEndPt,
        cx,
        cy,
        radius,
        armA.rimPt
      );
      const offB = computeBodyPerimeterAttachOffset(
        armB.body,
        armB.bodyEndPt,
        cx,
        cy,
        radius,
        armB.rimPt
      );
      const attA = { x: armA.body.cx + offA.lx, y: armA.body.cy + offA.ly };
      const attB = { x: armB.body.cx + offB.lx, y: armB.body.cy + offB.ly };
      const tanA = computePulleyTangentPoint(
        cx,
        cy,
        radius,
        attA.x,
        attA.y,
        armA.sideSign
      );
      const tanB = computePulleyTangentPoint(
        cx,
        cy,
        radius,
        attB.x,
        attB.y,
        armB.sideSign
      );

      usedTetherIds.add(armA.lineStroke.id);
      usedTetherIds.add(armB.lineStroke.id);
      consumedStrokeIds.add(armA.lineStroke.id);
      consumedStrokeIds.add(armB.lineStroke.id);

      const isVerticalHangA =
        Math.abs(tanA.ux) < 0.22 && armA.body.cy > cy + radius * 0.4;
      const isVerticalHangB =
        Math.abs(tanB.ux) < 0.22 && armB.body.cy > cy + radius * 0.4;

      pulleys.push({
        pulleyStrokeId: ps.id,
        cx,
        cy,
        radius,
        wheelAngle: 0,
        bodyAId: armA.body.strokeId,
        bodyBId: armB.body.strokeId,
        attachLocalAx: offA.lx,
        attachLocalAy: offA.ly,
        attachLocalBx: offB.lx,
        attachLocalBy: offB.ly,
        stringStrokeIds: [armA.lineStroke.id, armB.lineStroke.id],
        totalLength: tanA.dist + tanB.dist,
        sideSignA: armA.sideSign,
        sideSignB: armB.sideSign,
        isVerticalHangA,
        isVerticalHangB,
        tanAx: tanA.x,
        tanAy: tanA.y,
        tanBx: tanB.x,
        tanBy: tanB.y,
        tensionN: 0,
        label: 'T',
        color: armA.lineStroke.color || '#334155',
        lineWidth: Math.max(1.8, Math.min(3.5, armA.lineStroke.width || 2.1)),
      });
    }
  }

  // Assign T₁, T₂, ... labels when there are multiple pulleys
  if (pulleys.length >= 2) {
    pulleys.sort((a, b) => a.cx - b.cx);
    pulleys.forEach((p, idx) => {
      p.label = `T${subs[idx] || idx + 1}`;
    });
  }

  return { pulleys, usedTetherIds, supportRodIds };
}

/**
 * Iterative constraint solver for ideal massless, frictionless pulleys.
 * Handles 1 or more coupled pulleys (Atwood, table+hanging, incline+hanging, double incline,
 * 2-pulley 3-body table, and combinations with springs, friction, and collisions).
 */
export function applyGravityPulleysSubStep(
  bodies: GravityBodyState[],
  pulleys: GravityPulleySystem[],
  subDt: number,
  segments?: GravitySegment[]
): void {
  if (pulleys.length === 0) return;

  const bodyById = new Map<string, GravityBodyState>();
  for (const b of bodies) {
    bodyById.set(b.strokeId, b);
  }

  // Record pre-step distances to compute visual wheel rotation
  const prevDistAByPulley = pulleys.map((p) => {
    const a = bodyById.get(p.bodyAId);
    if (!a) return 0;
    const attA = getBodyAttachWorldPoint(a, p.attachLocalAx, p.attachLocalAy);
    return computePulleyTangentPoint(p.cx, p.cy, p.radius, attA.x, attA.y, p.sideSignA).dist;
  });

  // Accumulate impulse per pulley across solver iterations to compute exact tension T (N)
  const impulseSum = new Array<number>(pulleys.length).fill(0);

  const stoppedAByPulley = new Array<boolean>(pulleys.length).fill(false);
  const stoppedBByPulley = new Array<boolean>(pulleys.length).fill(false);

  const ITERATIONS = 4;
  for (let iter = 0; iter < ITERATIONS; iter++) {
    for (let pIdx = 0; pIdx < pulleys.length; pIdx++) {
      const p = pulleys[pIdx];
      const a = bodyById.get(p.bodyAId);
      const b = bodyById.get(p.bodyBId);
      if (!a || !b) continue;

      // 1. Pulley-rim hard stop: prevent bodies from penetrating or bouncing off the pulley wheel.
      // When a body reaches the pulley wheel, it acts as a dead-stop bumper (zero bounce, no lifting off table!)
      // so both coupled bodies come to a clean, steady rest instead of jittering/bouncing!
      let aAtPulleyStop = false;
      let bAtPulleyStop = false;
      for (const [isSideA, body] of [
        [true, a] as const,
        [false, b] as const,
      ]) {
        if (body.pinned) continue;
        const dx = body.cx - p.cx;
        const dy = body.cy - p.cy;
        const dist = Math.hypot(dx, dy);
        if (dist > 1e-4) {
          const nx = dx / dist;
          const ny = dy / dist;
          const ang = body.angle ?? body.initAngle ?? 0;
          const cosA = Math.cos(ang);
          const sinA = Math.sin(ang);
          const bodySupportR =
            body.shapeKind === 'ball'
              ? body.radius
              : Math.abs(nx * cosA + ny * sinA) * body.halfW +
                Math.abs(-nx * sinA + ny * cosA) * body.halfH;
          // Stop cleanly right at the outer rim of the pulley (and before falling off the table corner!)
          const minClear = p.radius + bodySupportR + 6;
          const attPt = isSideA
            ? getBodyAttachWorldPoint(body, p.attachLocalAx, p.attachLocalAy)
            : getBodyAttachWorldPoint(body, p.attachLocalBx, p.attachLocalBy);
          const tanCheck = computePulleyTangentPoint(
            p.cx,
            p.cy,
            p.radius,
            attPt.x,
            attPt.y,
            isSideA ? p.sideSignA : p.sideSignB
          );
          // For a body sliding horizontally on a table toward the pulley, stop when its front face reaches the pulley rim x-edge
          const isHorizTableApproach = body.onGround && Math.abs(tanCheck.ux) > 0.75;
          const reachedTableRimStop =
            isHorizTableApproach &&
            (tanCheck.ux > 0
              ? attPt.x >= p.cx - p.radius - 4
              : attPt.x <= p.cx + p.radius + 4);

          if (dist <= minClear + 2.5 || reachedTableRimStop) {
            const vTowardPulley = -(body.vx * nx + body.vy * ny);
            if (dist < minClear || reachedTableRimStop || vTowardPulley >= -4) {
              if (isSideA) aAtPulleyStop = true;
              else bAtPulleyStop = true;
            }
            if (reachedTableRimStop) {
              const targetAttX = tanCheck.ux > 0 ? p.cx - p.radius - 4 : p.cx + p.radius + 4;
              const shiftX = targetAttX - attPt.x;
              if ((tanCheck.ux > 0 && shiftX < 0) || (tanCheck.ux < 0 && shiftX > 0)) {
                body.cx += shiftX;
              }
            } else if (dist < minClear) {
              if (body.onGround && Math.abs(body.normalY) > 0.35) {
                const tx = -body.normalY;
                const ty = body.normalX;
                const pushDir = nx * tx + ny * ty >= 0 ? 1 : -1;
                const pen = minClear - dist;
                body.cx += tx * pushDir * pen;
                body.cy += ty * pushDir * pen;
              } else {
                body.cx = p.cx + nx * minClear;
                body.cy = p.cy + ny * minClear;
              }
            }
            // Plastic dead-stop against pulley wheel (0 bounce)
            const vn = body.vx * nx + body.vy * ny;
            if (vn < 0) {
              body.vx -= vn * nx;
              body.vy -= vn * ny;
            }
            if (body.onGround && (isSideA ? aAtPulleyStop : bAtPulleyStop)) {
              body.vx = 0;
              body.vy = 0;
            }
          }
        }
        // Keep hanging pulley bodies strictly vertical (1D vertical rail below pulley rim, zero pendulum swing
        // and zero corner-tilting even when touching a bottom floor!)
        const isVertHang = isSideA ? p.isVerticalHangA : p.isVerticalHangB;
        if (isVertHang) {
          const sideSign = isSideA ? p.sideSignA : p.sideSignB;
          const attachLx = isSideA ? p.attachLocalAx : p.attachLocalBx;
          // Tangent X on the vertical side of the pulley rim:
          const targetTanX =
            (isSideA ? p.tanAx : p.tanBx) >= p.cx ? p.cx + p.radius : p.cx - p.radius;
          body.cx = targetTanX - attachLx;
          body.vx = 0;
          if (body.shapeKind === 'box') {
            body.angle = body.initAngle ?? 0;
          }
          void sideSign;
        } else if (!body.onGround && body.shapeKind === 'box') {
          body.angle = body.initAngle ?? 0;
        }
      }

      if (aAtPulleyStop) stoppedAByPulley[pIdx] = true;
      if (bAtPulleyStop) stoppedBByPulley[pIdx] = true;

      // 2. Compute live exact tangent points from each body's perimeter attachment point
      const attA = getBodyAttachWorldPoint(a, p.attachLocalAx, p.attachLocalAy);
      const attB = getBodyAttachWorldPoint(b, p.attachLocalBx, p.attachLocalBy);
      const tanA = computePulleyTangentPoint(p.cx, p.cy, p.radius, attA.x, attA.y, p.sideSignA);
      const tanB = computePulleyTangentPoint(p.cx, p.cy, p.radius, attB.x, attB.y, p.sideSignB);
      p.tanAx = tanA.x;
      p.tanAy = tanA.y;
      p.tanBx = tanB.x;
      p.tanBy = tanB.y;

      // 3. Unilateral inextensible rope constraint: dA + dB <= totalLength
      // Keep velocity impulse active whenever rope is taut (within 0.25px epsilon), so floating-point
      // roundoff after position projection never causes alternating 0-impulse substeps (which halved T!).
      const stretch = tanA.dist + tanB.dist - p.totalLength;
      if (stretch < -0.25) continue;

      // If a body is blocked against the pulley stop, treat its inverse mass as 0 for pulling further
      // into the pulley so the rope holds the OTHER body cleanly stationary (T = m_hanging * g, v = 0)!
      const invMassA = a.pinned || aAtPulleyStop ? 0 : 1 / Math.max(0.2, a.mass);
      const invMassB = b.pinned || bAtPulleyStop ? 0 : 1 / Math.max(0.2, b.mass);
      const wSum = invMassA + invMassB;
      if (wSum <= 1e-8) {
        // Both sides blocked -> full dead stop
        if (!a.pinned) {
          a.vx = 0;
          a.vy = 0;
        }
        if (!b.pinned) {
          b.vx = 0;
          b.vy = 0;
        }
        continue;
      }

      // Position projection (only when strictly stretched > 0)
      if (stretch > 0) {
        const corrA = (stretch * invMassA) / wSum;
        const corrB = (stretch * invMassB) / wSum;
        if (!a.pinned && invMassA > 0) {
          a.cx += tanA.ux * corrA;
          a.cy += tanA.uy * corrA;
        }
        if (!b.pinned && invMassB > 0) {
          b.cx += tanB.ux * corrB;
          b.cy += tanB.uy * corrB;
        }
      }

      // Velocity impulse: prevent outward rate of rope lengthening (unilateral T >= 0)
      const vStretch = -(a.vx * tanA.ux + a.vy * tanA.uy + b.vx * tanB.ux + b.vy * tanB.uy);
      if (vStretch > 0) {
        const j = vStretch / wSum;
        if (!a.pinned && invMassA > 0) {
          a.vx += j * invMassA * tanA.ux;
          a.vy += j * invMassA * tanA.uy;
        }
        if (!b.pinned && invMassB > 0) {
          b.vx += j * invMassB * tanB.ux;
          b.vy += j * invMassB * tanB.uy;
        }
        impulseSum[pIdx] += j;
      }

      // If one body is held at the pulley stop and the rope is taut, lock BOTH bodies cleanly at rest (0 bounce!)
      if (aAtPulleyStop) {
        if (!a.pinned) {
          a.vx = 0;
          a.vy = 0;
        }
        if (!b.pinned && stretch >= 0) {
          b.vx = 0;
          b.vy = 0;
        }
      }
      if (bAtPulleyStop) {
        if (!b.pinned) {
          b.vx = 0;
          b.vy = 0;
        }
        if (!a.pinned && stretch >= 0) {
          a.vx = 0;
          a.vy = 0;
        }
      }
    }
  }

  // Silence unused optional param warning (reserved for future surface-aware clamping)
  void segments;

  // Update visual wheel angle, live tension T (N), and per-body tension vectors
  for (let pIdx = 0; pIdx < pulleys.length; pIdx++) {
    const p = pulleys[pIdx];
    const a = bodyById.get(p.bodyAId);
    const b = bodyById.get(p.bodyBId);
    if (!a || !b) continue;

    // Update visual wheel angle, live tension T (N), and per-body tension vectors
    const attA = getBodyAttachWorldPoint(a, p.attachLocalAx, p.attachLocalAy);
    const attB = getBodyAttachWorldPoint(b, p.attachLocalBx, p.attachLocalBy);
    const tanA = computePulleyTangentPoint(p.cx, p.cy, p.radius, attA.x, attA.y, p.sideSignA);
    const tanB = computePulleyTangentPoint(p.cx, p.cy, p.radius, attB.x, attB.y, p.sideSignB);
    p.tanAx = tanA.x;
    p.tanAy = tanA.y;
    p.tanBx = tanB.x;
    p.tanBy = tanB.y;

    // Rotate wheel visually based on rope travel along side A (only when actually moving!)
    const deltaS = tanA.dist - prevDistAByPulley[pIdx];
    if (Math.abs(deltaS) > 0.02 && p.radius > 2) {
      // In canvas coords (x right, y down), clockwise tangent at (rx, ry) is (-ry, +rx).
      // Rope moves outward toward body A when deltaS > 0, direction (-tanA.ux, -tanA.uy).
      const rx = tanA.x - p.cx;
      const ry = tanA.y - p.cy;
      const cwDot = (-ry) * (-tanA.ux) + rx * (-tanA.uy);
      const rotSign = cwDot >= 0 ? 1 : -1;
      p.wheelAngle += (rotSign * deltaS) / p.radius;
    }

    const instTensionN =
      subDt > 1e-6 ? impulseSum[pIdx] / (subDt * GRAVITY_PX_PER_M) : 0;
    // Smooth tension slightly for crisp non-jittering force vectors
    p.tensionN = p.tensionN > 0.05 ? p.tensionN * 0.72 + instTensionN * 0.28 : instTensionN;

    if (p.tensionN > 0.15) {
      if (!a.pulleyTensions) a.pulleyTensions = [];
      a.pulleyTensions.push({
        fx: tanA.ux * p.tensionN,
        fy: tanA.uy * p.tensionN,
        tensionN: p.tensionN,
        label: p.label,
      });
      if (!b.pulleyTensions) b.pulleyTensions = [];
      b.pulleyTensions.push({
        fx: tanB.ux * p.tensionN,
        fy: tanB.uy * p.tensionN,
        tensionN: p.tensionN,
        label: p.label,
      });
      // When a body is blocked against the pulley stop while the rope is taut, the pulley exerts
      // an equal & opposite contact reaction Nτρ = -T so ΣF = 0 holds cleanly on the stopped body!
      if (stoppedAByPulley[pIdx]) {
        a.pulleyStopReaction = {
          fx: -tanA.ux * p.tensionN,
          fy: -tanA.uy * p.tensionN,
          forceN: p.tensionN,
        };
      }
      if (stoppedBByPulley[pIdx]) {
        b.pulleyStopReaction = {
          fx: -tanB.ux * p.tensionN,
          fy: -tanB.uy * p.tensionN,
          forceN: p.tensionN,
        };
      }
    }
  }
}

/**
 * Renders live tangent rope arms, the rope arc hugging the pulley rim, and a subtle
 * rotating spoke indicator on each active pulley wheel.
 */
export function renderGravityPulleys(
  ctx: CanvasRenderingContext2D,
  bodies: GravityBodyState[],
  pulleys: GravityPulleySystem[]
): void {
  if (pulleys.length === 0) return;

  const bodyById = new Map<string, GravityBodyState>();
  for (const b of bodies) {
    bodyById.set(b.strokeId, b);
  }

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const p of pulleys) {
    const a = bodyById.get(p.bodyAId);
    const b = bodyById.get(p.bodyBId);
    if (!a || !b) continue;

    // Recompute exact tangent points for current body perimeter attachment points (even when paused at t = 0)
    const attA = getBodyAttachWorldPoint(a, p.attachLocalAx, p.attachLocalAy);
    const attB = getBodyAttachWorldPoint(b, p.attachLocalBx, p.attachLocalBy);
    const tanA = computePulleyTangentPoint(p.cx, p.cy, p.radius, attA.x, attA.y, p.sideSignA);
    const tanB = computePulleyTangentPoint(p.cx, p.cy, p.radius, attB.x, attB.y, p.sideSignB);

    // 1. Crisp single-radius rotation indicator + tiny rim dot so clockwise/counter-clockwise spin is unmistakably clear!
    ctx.save();
    const spokeR = Math.max(3, p.radius - 3.5);
    const tipX = p.cx + Math.cos(p.wheelAngle) * spokeR;
    const tipY = p.cy + Math.sin(p.wheelAngle) * spokeR;
    ctx.strokeStyle = 'rgba(35, 73, 120, 0.42)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(p.cx, p.cy);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.fillStyle = '#234978';
    ctx.beginPath();
    ctx.arc(tipX, tipY, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Two tangent rope arms: bodyA perimeter -> tanA and bodyB perimeter -> tanB
    ctx.strokeStyle = p.color || '#334155';
    ctx.lineWidth = p.lineWidth || 2.1;

    ctx.beginPath();
    ctx.moveTo(attA.x, attA.y);
    ctx.lineTo(tanA.x, tanA.y);
    ctx.moveTo(attB.x, attB.y);
    ctx.lineTo(tanB.x, tanB.y);
    ctx.stroke();

    // 3. Rope arc wrapping around the pulley groove between tanA and tanB (shortest arc on the exterior side)
    const angA = Math.atan2(tanA.y - p.cy, tanA.x - p.cx);
    const angB = Math.atan2(tanB.y - p.cy, tanB.x - p.cx);
    let diff = angB - angA;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const anticlockwise = diff < 0;

    ctx.beginPath();
    ctx.arc(p.cx, p.cy, p.radius, angA, angB, anticlockwise);
    ctx.stroke();

    // 4. Tiny crisp contact dots at tangent points (subtle visual anchor)
    ctx.fillStyle = p.color || '#334155';
    for (const pt of [tanA, tanB]) {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

export function resetGravityPulleysState(
  bodies: GravityBodyState[],
  pulleys: GravityPulleySystem[]
): void {
  const bodyById = new Map<string, GravityBodyState>();
  for (const b of bodies) {
    bodyById.set(b.strokeId, b);
    b.pulleyTensions = undefined;
    b.pulleyStopReaction = undefined;
  }
  const realignAttachAfterSeating = (
    body: GravityBodyState,
    lx: number,
    ly: number,
    p: GravityPulleySystem,
    sideSign: 1 | -1
  ): { lx: number; ly: number } => {
    const att = getBodyAttachWorldPoint(body, lx, ly);
    const tan = computePulleyTangentPoint(p.cx, p.cy, p.radius, att.x, att.y, sideSign);
    if (Math.abs(tan.uy) < 0.28) {
      const targetY = tan.y <= p.cy ? p.cy - p.radius : p.cy + p.radius;
      if (body.shapeKind === 'ball') {
        const newLy = Math.max(-body.radius * 0.85, Math.min(body.radius * 0.85, targetY - body.cy));
        const lxMag = Math.sqrt(Math.max(0, body.radius * body.radius - newLy * newLy));
        return { lx: tan.x >= body.cx ? lxMag : -lxMag, ly: newLy };
      }
      const ang = body.angle ?? body.initAngle ?? 0;
      const sinA = Math.abs(Math.sin(ang));
      const cosA = Math.abs(Math.cos(ang));
      const worldHalfW = cosA * body.halfW + sinA * body.halfH;
      const worldHalfH = sinA * body.halfW + cosA * body.halfH;
      const newLy = Math.max(-worldHalfH + 2, Math.min(worldHalfH - 2, targetY - body.cy));
      return { lx: tan.x >= body.cx ? worldHalfW : -worldHalfW, ly: newLy };
    }
    // Symmetric alignment for vertical hanging arms: attach cleanly at top-center (lx = 0) and
    // center the hanging body directly below the pulley rim (0.000px slant at t = 0 & during motion!)
    if (Math.abs(tan.ux) < 0.28) {
      const targetX = tan.x >= p.cx ? p.cx + p.radius : p.cx - p.radius;
      if (body.shapeKind === 'ball') {
        if (!body.pinned && Math.abs(targetX - body.cx) <= body.radius + 32) {
          body.cx = targetX;
          body.trail = [{ x: body.cx, y: body.cy }];
          return { lx: 0, ly: tan.y <= body.cy ? -body.radius : body.radius };
        }
        const newLx = Math.max(-body.radius * 0.85, Math.min(body.radius * 0.85, targetX - body.cx));
        const lyMag = Math.sqrt(Math.max(0, body.radius * body.radius - newLx * newLx));
        return { lx: newLx, ly: tan.y <= body.cy ? -lyMag : lyMag };
      }
      const ang = body.angle ?? body.initAngle ?? 0;
      const sinA = Math.abs(Math.sin(ang));
      const cosA = Math.abs(Math.cos(ang));
      const worldHalfW = cosA >= sinA ? body.halfW : body.halfH;
      const worldHalfH = cosA >= sinA ? body.halfH : body.halfW;
      if (!body.pinned && Math.abs(targetX - body.cx) <= worldHalfW + 32) {
        body.cx = targetX;
        body.trail = [{ x: body.cx, y: body.cy }];
        return { lx: 0, ly: tan.y <= body.cy ? -worldHalfH : worldHalfH };
      }
      const newLx = Math.max(-worldHalfW + 2, Math.min(worldHalfW - 2, targetX - body.cx));
      return { lx: newLx, ly: tan.y <= body.cy ? -worldHalfH : worldHalfH };
    }
    return { lx, ly };
  };

  for (const p of pulleys) {
    p.wheelAngle = 0;
    p.tensionN = 0;
    const a = bodyById.get(p.bodyAId);
    const b = bodyById.get(p.bodyBId);
    if (a && b) {
      const offA = realignAttachAfterSeating(a, p.attachLocalAx, p.attachLocalAy, p, p.sideSignA);
      const offB = realignAttachAfterSeating(b, p.attachLocalBx, p.attachLocalBy, p, p.sideSignB);
      p.attachLocalAx = offA.lx;
      p.attachLocalAy = offA.ly;
      p.attachLocalBx = offB.lx;
      p.attachLocalBy = offB.ly;
      const attA = getBodyAttachWorldPoint(a, p.attachLocalAx, p.attachLocalAy);
      const attB = getBodyAttachWorldPoint(b, p.attachLocalBx, p.attachLocalBy);
      const tanA = computePulleyTangentPoint(p.cx, p.cy, p.radius, attA.x, attA.y, p.sideSignA);
      const tanB = computePulleyTangentPoint(p.cx, p.cy, p.radius, attB.x, attB.y, p.sideSignB);
      p.tanAx = tanA.x;
      p.tanAy = tanA.y;
      p.tanBx = tanB.x;
      p.tanBy = tanB.y;
      p.totalLength = tanA.dist + tanB.dist;
    }
  }
}

export function resetGravityPulleysForBodies(bodies: GravityBodyState[]): void {
  const pulleys = getGravityPulleysForBodies(bodies);
  if (pulleys.length > 0) {
    resetGravityPulleysState(bodies, pulleys);
  }
}

// Keep unused helper reference clean if needed by future extensions
void getBodyApproxRadius;
