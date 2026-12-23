import type {
  GravityBodyState,
  GravityEnergyStats,
  GravityLabConfig,
  GravitySegment,
} from './types';
import { GRAVITY_PX_PER_M, MAX_TRAIL_PTS } from './gravityGeometry';
import {
  applyGravitySpringBumpersSubStep,
  getGravitySpringsForBodies,
} from './gravitySpringBumpers';
import {
  applyGravityPulleysSubStep,
  getGravityPulleysForBodies,
} from './gravityPulleys';

/** Exact OBB support radius of a body along a unit surface normal (nx, ny). */
function getBodyContactRadiusAlongNormal(
  b: GravityBodyState,
  nx: number,
  ny: number
): number {
  if (b.shapeKind === 'ball') return b.radius;
  const ang = b.angle ?? b.initAngle ?? 0;
  const cosA = Math.cos(ang);
  const sinA = Math.sin(ang);
  return (
    Math.abs(nx * cosA + ny * sinA) * b.halfW +
    Math.abs(-nx * sinA + ny * cosA) * b.halfH
  );
}

function doSegmentsIntersect(
  p1x: number,
  p1y: number,
  p2x: number,
  p2y: number,
  q1x: number,
  q1y: number,
  q2x: number,
  q2y: number
): boolean {
  const rx = p2x - p1x;
  const ry = p2y - p1y;
  const sx = q2x - q1x;
  const sy = q2y - q1y;
  const denom = rx * sy - ry * sx;
  if (Math.abs(denom) < 1e-8) return false;
  const qpx = q1x - p1x;
  const qpy = q1y - p1y;
  const t = (qpx * sy - qpy * sx) / denom;
  const u = (qpx * ry - qpy * rx) / denom;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}

export function stepGravityScene(
  bodies: GravityBodyState[],
  segments: GravitySegment[],
  config: GravityLabConfig,
  dtSec: number,
  pageW: number,
  pageH: number
): void {
  const clampedDt = Math.min(0.033, Math.max(0.001, dtSec));
  const gPx = config.gravity * GRAVITY_PX_PER_M;

  // Adaptive sub-steps (8..32) so even high-speed / small-radius bodies move <= 0.35*r per substep
  let maxSpeedPx = 0;
  let minRadiusPx = Infinity;
  for (const b of bodies) {
    if (b.pinned) continue;
    const sp = Math.hypot(b.vx, b.vy) + gPx * clampedDt;
    if (sp > maxSpeedPx) maxSpeedPx = sp;
    const br = b.shapeKind === 'ball' ? b.radius : Math.min(b.halfW, b.halfH);
    if (br < minRadiusPx) minRadiusPx = br;
  }
  const maxStepPx = Math.max(2.5, (Number.isFinite(minRadiusPx) ? minRadiusPx : 12) * 0.35);
  const SUB_STEPS = Math.max(8, Math.min(32, Math.ceil((maxSpeedPx * clampedDt) / maxStepPx)));
  const subDt = clampedDt / SUB_STEPS;

  // Snapshot previous-frame contact state so balls already rolling down a steep ramp smoothly
  // transition onto a connected horizontal floor (instead of bouncing off the sharp corner!),
  // while genuine air drops (wasOnGround === false) still bounce naturally!
  const wasOnGroundMap = new Map<string, boolean>();
  for (const b of bodies) {
    const overrideMass = config.bodyMassOverrides?.[b.strokeId];
    if (overrideMass !== undefined && Number.isFinite(overrideMass) && overrideMass >= 0.2) {
      b.mass = overrideMass;
    }
    wasOnGroundMap.set(b.strokeId, b.onGround);
    b.normalX = 0;
    b.normalY = 0;
    b.normalForceN = 0;
    b.frictionForceN = 0;
    b.onGround = false;
    b.pulleyTensions = undefined;
    b.pulleyStopReaction = undefined;
  }

  const preStepXMap = new Map<string, number>();
  const preStepYMap = new Map<string, number>();
  const preStepSpeedSqMap = new Map<string, number>();
  const hasExternalPushMap = new Map<string, boolean>();
  const dynamicBodyCount = bodies.reduce((acc, b) => acc + (b.pinned ? 0 : 1), 0);
  const springs = getGravitySpringsForBodies(bodies);
  const pulleys = getGravityPulleysForBodies(bodies);
  const pulleyBodyIdSet = new Set<string>();
  const verticalHangBodyIdSet = new Set<string>();
  for (const p of pulleys) {
    pulleyBodyIdSet.add(p.bodyAId);
    pulleyBodyIdSet.add(p.bodyBId);
    if (p.isVerticalHangA) verticalHangBodyIdSet.add(p.bodyAId);
    if (p.isVerticalHangB) verticalHangBodyIdSet.add(p.bodyBId);
  }

  for (let step = 0; step < SUB_STEPS; step++) {
    // 0. Apply compressible Spring Bumpers (Hooke F = k * Δx)
    if (springs.length > 0) {
      applyGravitySpringBumpersSubStep(bodies, springs, config, subDt);
    }

    // 1. Apply Gravity, Stickman Pushing Force F & Air Drag + integrate velocity & position
    for (const b of bodies) {
      if (b.pinned) continue;
      preStepXMap.set(b.strokeId, b.cx);
      preStepYMap.set(b.strokeId, b.cy);
      preStepSpeedSqMap.set(b.strokeId, b.vx * b.vx + b.vy * b.vy);
      let hasExtPush = false;

      b.vy += gPx * subDt;

      // Sum all Stickmen signed horizontal forces F₁ + F₂ + ... (-40..+40 N each)
      if (b.pushers && b.pushers.length > 0) {
        let netForceN = 0;
        for (const p of b.pushers) {
          const fVal =
            config.pusherForcesN[p.strokeId] !== undefined
              ? config.pusherForcesN[p.strokeId]
              : p.dir * (Math.abs(config.pushForceN) || 14);
          netForceN += fVal;
        }
        if (Math.abs(netForceN) > 0.05) {
          hasExtPush = true;
          const axPx = (netForceN / Math.max(0.5, b.mass)) * GRAVITY_PX_PER_M;
          b.vx += axPx * subDt;
        }
      }
      hasExternalPushMap.set(b.strokeId, hasExtPush);

      if (config.airDragEnabled && config.airDragCoeff > 0) {
        const speed = Math.hypot(b.vx, b.vy);
        if (speed > 1e-3) {
          // Smooth quadratic + linear aerodynamic damping
          const dragFactor = Math.max(
            0,
            1 - (config.airDragCoeff * 0.45 + config.airDragCoeff * 0.0014 * speed) * subDt
          );
          b.vx *= dragFactor;
          b.vy *= dragFactor;
        }
      }

      b.cx += b.vx * subDt;
      b.cy += b.vy * subDt;
    }

    // 2. String / Pendulum Tether Constraints (|P - pivot| <= L)
    for (const b of bodies) {
      if (b.pinned || !b.tether) continue;
      const dx = b.cx - b.tether.pivotX;
      const dy = b.cy - b.tether.pivotY;
      const dist = Math.hypot(dx, dy);
      if (dist > b.tether.length && dist > 1e-4) {
        const nx = dx / dist;
        const ny = dy / dist;
        b.cx = b.tether.pivotX + nx * b.tether.length;
        b.cy = b.tether.pivotY + ny * b.tether.length;
        const vr = b.vx * nx + b.vy * ny;
        if (vr > 0) {
          b.vx -= vr * nx;
          b.vy -= vr * ny;
        }
      }
    }

    // 3. Body vs Static Segments Collision — Deepest-Contact-First (2 passes) to eliminate
    //    Box2D-style "ghost vertex" kicks when a ball hits near a joint between two flat segments!
    for (const b of bodies) {
      if (b.pinned) continue;
      const r = b.shapeKind === 'ball' ? b.radius : Math.min(b.halfW, b.halfH);

      const wasTrackedOnRail = wasOnGroundMap.get(b.strokeId) || b.onGround;
      const preCollisionVx = b.vx;
      const preCollisionSpeed = Math.hypot(b.vx, b.vy);
      const prevStepX = preStepXMap.get(b.strokeId) ?? b.cx;
      const prevStepY = preStepYMap.get(b.strokeId) ?? b.cy;
      let hitAnySegment = false;
      let firstHitNx = 0;
      let firstHitNy = 0;

      for (let iter = 0; iter < 2; iter++) {
        let bestOverlap = 0;
        let bestNx = 0;
        let bestNy = 0;
        let bestSegTx = 1;
        let bestSegTy = 0;
        let bestSegIdx = -1;
        let bestSegT = 0.5;
        let bestClosestX = 0;
        let bestClosestY = 0;

        for (let si = 0; si < segments.length; si++) {
          const seg = segments[si];
          const abx = seg.bx - seg.ax;
          const aby = seg.by - seg.ay;
          const lenSq = abx * abx + aby * aby;
          if (lenSq < 1e-4) continue;

          const t = Math.max(0, Math.min(1, ((b.cx - seg.ax) * abx + (b.cy - seg.ay) * aby) / lenSq));
          const closestX = seg.ax + t * abx;
          const closestY = seg.ay + t * aby;
          // Ignore the upper endpoint cap of a vertical wall/table-leg strictly BELOW a body sliding on the tabletop
          // (otherwise its corner normal kicks a box backward/left before it even reaches the pulley!)
          if (
            Math.abs(abx) < Math.abs(aby) * 0.25 &&
            closestY <= Math.min(seg.ay, seg.by) + 1.5 &&
            b.cy < closestY - 4
          ) {
            continue;
          }
          const dx = b.cx - closestX;
          const dy = b.cy - closestY;
          const dist = Math.hypot(dx, dy);

          // Anti-tunneling CCD guard: if the ball center crossed this thin segment during this substep,
          // orient the push-out normal back toward the approach side (prevStepX, prevStepY)!
          const crossed =
            iter === 0 &&
            doSegmentsIntersect(prevStepX, prevStepY, b.cx, b.cy, seg.ax, seg.ay, seg.bx, seg.by);

          if (crossed) {
            const segLen = Math.sqrt(lenSq);
            let sNx = -aby / segLen;
            let sNy = abx / segLen;
            if (sNx * (prevStepX - seg.ax) + sNy * (prevStepY - seg.ay) < 0) {
              sNx = -sNx;
              sNy = -sNy;
            }
            const rContact = getBodyContactRadiusAlongNormal(b, sNx, sNy) + (seg.halfWidth ?? 1.5);
            const signedPast = Math.max(0, -(sNx * dx + sNy * dy));
            const overlap = rContact + signedPast;
            if (overlap > bestOverlap) {
              bestOverlap = overlap;
              bestNx = sNx;
              bestNy = sNy;
              bestSegTx = abx / segLen;
              bestSegTy = aby / segLen;
              bestSegIdx = si;
              bestSegT = t;
              bestClosestX = closestX;
              bestClosestY = closestY;
            }
          } else if (dist > 1e-5) {
            const nxCand = dx / dist;
            const nyCand = dy / dist;
            const segLen = Math.sqrt(lenSq);
            const hw = seg.halfWidth ?? 1.5;
            const isSegEndpoint = t <= 1e-4 || t >= 1 - 1e-4;
            let overlap = 0;
            let hitNx = nxCand;
            let hitNy = nyCand;

            if (b.shapeKind === 'box' && isSegEndpoint) {
              if (config.guideRailEnabled && !pulleyBodyIdSet.has(b.strokeId)) {
                // Smooth inscribed-circle contact at segment joints when Guide Rail is ON:
                // zero phantom spikes on flat collinear joints, AND smooth pivoting over convex ramp corners!
                const rContact = r + hw;
                if (dist < rContact) {
                  overlap = rContact - dist;
                }
              } else {
                // Exact OBB-vs-point test for segment endpoints (crisp rectangular edges on pulleys & free-fall)
                const ang = b.angle ?? b.initAngle ?? 0;
                const cosA = Math.cos(-ang);
                const sinA = Math.sin(-ang);
                const lx = (closestX - b.cx) * cosA - (closestY - b.cy) * sinA;
                const ly = (closestX - b.cx) * sinA + (closestY - b.cy) * cosA;
                const penX = b.halfW + hw - Math.abs(lx);
                const penY = b.halfH + hw - Math.abs(ly);
                if (penX > 0 && penY > 0) {
                  const cosW = Math.cos(ang);
                  const sinW = Math.sin(ang);
                  if (penY <= penX) {
                    overlap = penY;
                    const signY = ly >= 0 ? -1 : 1; // push body away from point
                    hitNx = -sinW * signY;
                    hitNy = cosW * signY;
                  } else {
                    overlap = penX;
                    const signX = lx >= 0 ? -1 : 1;
                    hitNx = cosW * signX;
                    hitNy = sinW * signX;
                  }
                }
              }
            } else {
              const rContact =
                (b.shapeKind === 'box' && config.guideRailEnabled && !pulleyBodyIdSet.has(b.strokeId)
                  ? r
                  : getBodyContactRadiusAlongNormal(b, nxCand, nyCand)) + hw;
              if (dist < rContact) {
                overlap = rContact - dist;
              }
            }

            if (overlap > bestOverlap) {
              bestOverlap = overlap;
              bestNx = hitNx;
              bestNy = hitNy;
              bestSegTx = abx / segLen;
              bestSegTy = aby / segLen;
              bestSegIdx = si;
              bestSegT = t;
              bestClosestX = closestX;
              bestClosestY = closestY;
            }
          }
        }

        if (bestOverlap <= 0) break;
        hitAnySegment = true;

        let nx = bestNx;
        let ny = bestNy;

        // Snap imperceptible hand-drawing jitter (< ~1.8° from flat horizontal) to exact (0, -1)
        // so vertical drops onto a flat floor bounce dead-straight on the exact same vertical line!
        if (Math.abs(nx) < 0.032 && ny < -0.999) {
          nx = 0;
          ny = -1;
        } else if (Math.abs(ny) < 0.032 && Math.abs(nx) > 0.999) {
          // Symmetric snap (< ~1.8° from pure vertical, e.g. top chord of a 90° quarter-circle)
          // to exact (±1, 0) so vertical launches go dead-straight up and back down on the exact same line!
          nx = nx >= 0 ? 1 : -1;
          ny = 0;
        }

        // If hitting an open free track tip (no connected neighbor segment) while moving nearly
        // parallel to the track OR near the upper open tip of a steep wall/bowl (e.g. turning point
        // where speed -> 0), use the true flat surface normal of the segment instead of the rounded
        // endpoint cap normal so the ball NEVER gets trapped perched on top of a vertical track tip!
        const speedBeforeHit = Math.hypot(b.vx, b.vy);
        if (bestSegIdx >= 0 && (bestSegT <= 1e-4 || bestSegT >= 1 - 1e-4)) {
          const hitSeg = segments[bestSegIdx];
          const isUpperOpenTip =
            Math.abs(bestSegTy) >= 0.45 &&
            ((bestSegT <= 1e-4 && hitSeg.ay < hitSeg.by) ||
              (bestSegT >= 1 - 1e-4 && hitSeg.by < hitSeg.ay));
          const isParallelToTip =
            speedBeforeHit > 1e-3 &&
            Math.abs(b.vx * bestSegTx + b.vy * bestSegTy) >= 0.65 * speedBeforeHit;
          if (isParallelToTip || isUpperOpenTip) {
            let isConnectedJoint = false;
            for (let sj = 0; sj < segments.length; sj++) {
              if (sj === bestSegIdx) continue;
              const other = segments[sj];
              const jointTol = other.strokeId === hitSeg.strokeId ? 0.25 : 4.5;
              if (
                Math.hypot(other.ax - bestClosestX, other.ay - bestClosestY) <= jointTol ||
                Math.hypot(other.bx - bestClosestX, other.by - bestClosestY) <= jointTol
              ) {
                isConnectedJoint = true;
                break;
              }
            }
            if (!isConnectedJoint) {
              let sNx = -bestSegTy;
              let sNy = bestSegTx;
              if (sNx * bestNx + sNy * bestNy < 0) {
                sNx = -sNx;
                sNy = -sNy;
              }
              // Snap near-vertical open ramp tips (< ~3.5° from 90°, e.g. 90° quarter-circle exit)
              // to exact horizontal normal (±1, 0) and exact vertical launch velocity (vx = 0)
              // so vertical launches go dead-straight up and back down on the exact same line!
              if (isUpperOpenTip && Math.abs(sNy) < 0.062 && Math.abs(sNx) > 0.998) {
                sNx = sNx >= 0 ? 1 : -1;
                sNy = 0;
                if (b.vy < 0 && Math.abs(b.vx) < Math.abs(b.vy) * 0.08) {
                  const sp = Math.hypot(b.vx, b.vy);
                  b.vx = 0;
                  b.vy = -sp;
                }
              }
              nx = sNx;
              ny = sNy;
            }
          }
        }

        b.cx += nx * bestOverlap;
        b.cy += ny * bestOverlap;
        const wasOnGroundBeforeImpact = Boolean(wasOnGroundMap.get(b.strokeId));
        if (ny < -0.15 && b.normalForceN === 0) {
          b.normalX = nx;
          b.normalY = ny;
        }

        // Detect V-trough pinch (ball wider than a tight sine/U trough touching BOTH opposing walls in 1 substep):
        // Redirect smoothly up the forward wall in the direction of motion so it never gets wedged at the bottom!
        if (iter === 0) {
          firstHitNx = nx;
          firstHitNy = ny;
        } else if (config.guideRailEnabled && firstHitNx * nx < -0.15 && preCollisionSpeed > 6) {
          const dirX = preCollisionVx >= 0 ? 1 : -1;
          // Choose the forward wall's normal (right wall has nx < 0; left wall has nx > 0)
          const fwdNx = (dirX > 0 ? firstHitNx < 0 : firstHitNx > 0) ? firstHitNx : nx;
          const fwdNy = (dirX > 0 ? firstHitNx < 0 : firstHitNx > 0) ? firstHitNy : ny;
          // Up-and-forward unit tangent along the forward wall
          let climbTx = -fwdNy;
          let climbTy = fwdNx;
          if (climbTx * dirX < 0) {
            climbTx = -climbTx;
            climbTy = -climbTy;
          }
          const useExactInitE =
            !config.frictionEnabled &&
            !config.airDragEnabled &&
            !hasExternalPushMap.get(b.strokeId) &&
            dynamicBodyCount === 1 &&
            config.restitution >= 0.99;
          const refY = useExactInitE ? b.initCy : (preStepYMap.get(b.strokeId) ?? b.cy);
          const refSpeedSq = useExactInitE
            ? b.initVx * b.initVx + b.initVy * b.initVy
            : (preStepSpeedSqMap.get(b.strokeId) ?? preCollisionSpeed * preCollisionSpeed);
          const targetSpeed = Math.sqrt(Math.max(1e-2, refSpeedSq + 2 * gPx * (b.cy - refY)));
          b.vx = climbTx * targetSpeed;
          b.vy = climbTy * targetSpeed;
          b.onGround = true;
          break;
        }

        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) {
          const tx = -ny;
          const ty = nx;
          const vtBefore = b.vx * tx + b.vy * ty;
          const wasRollingOnTrack =
            wasOnGroundBeforeImpact &&
            (ny < -0.04 || Math.abs(vn) < Math.max(85, Math.abs(vtBefore) * 0.72));
          const speedNowBefore = Math.hypot(b.vx, b.vy);
          const isParallelTrackReentry =
            speedNowBefore > 1e-3 &&
            Math.abs(b.vx * bestSegTx + b.vy * bestSegTy) >= 0.78 * speedNowBefore;
          // Smooth grazing/rolling contact on curved U-bowls, steep ramp->floor transitions, & tangential track re-entry;
          // genuine airborne drops (wasOnGroundBeforeImpact === false) bounce cleanly according to config.restitution!
          const isGrazingSlide =
            wasRollingOnTrack ||
            isParallelTrackReentry ||
            Math.abs(vn) < 42 ||
            Math.abs(vn) < Math.abs(vtBefore) * 0.48;
          const eEff = isGrazingSlide ? 0 : config.restitution;
          const jn = -(1 + eEff) * vn;
          b.vx += jn * nx;
          b.vy += jn * ny;

          // Symplectic Euler overlap-energy compensation for upward elastic floor bounces:
          // pushing b.cy upward by bestOverlap added ΔU = m·g·bestOverlap; remove the exact same
          // energy from upward vy² so bouncing bodies NEVER gain height over repeated bounces!
          if (!isGrazingSlide && eEff > 0.05 && ny < -0.5 && b.vy < 0 && bestOverlap > 0) {
            const compensatedVySq = Math.max(0, b.vy * b.vy - 2 * gPx * bestOverlap * (-ny));
            b.vy = -Math.sqrt(compensatedVySq);
          }

          // For pure elastic airborne bounce (e = 1, no friction/air drag, single body), preserve exact mechanical energy E₀
          // so vertical & oblique bounces return to the exact initial height (αμείωτη αναπήδηση) with zero numerical drift!
          if (
            !isGrazingSlide &&
            eEff >= 0.99 &&
            !config.frictionEnabled &&
            !config.airDragEnabled &&
            !hasExternalPushMap.get(b.strokeId) &&
            dynamicBodyCount === 1
          ) {
            const initSpeedSq = b.initVx * b.initVx + b.initVy * b.initVy;
            const targetSpeedSq = initSpeedSq + 2 * gPx * (b.cy - b.initCy);
            const postSpeed = Math.hypot(b.vx, b.vy);
            if (targetSpeedSq > 1e-2 && postSpeed > 1e-3) {
              const scale = Math.sqrt(targetSpeedSq) / postSpeed;
              b.vx *= scale;
              b.vy *= scale;
            }
          }

          // Track live normal force for vector visualization
          const nForce = (jn / Math.max(1e-4, subDt)) * (b.mass / GRAVITY_PX_PER_M);
          if (nForce > b.normalForceN) {
            b.normalForceN = nForce;
            b.normalX = nx;
            b.normalY = ny;
          }
          const vnAfter = b.vx * nx + b.vy * ny;
          const bouncedAirborne = !isGrazingSlide && eEff > 0.05 && vnAfter > 22;
          b.onGround = !bouncedAirborne;

          if (config.frictionEnabled && config.frictionMu > 0) {
            // Exact Coulomb Friction along tangent (ONLY when frictionEnabled === true!)
            // No artificial +0.6 px/s deadband per substep (which acted like fake μ≈0.5 static friction on gentle slopes!)
            const vt = b.vx * tx + b.vy * ty;
            const maxFricDeltaV = config.frictionMu * Math.abs(jn);
            if (Math.abs(vt) <= maxFricDeltaV) {
              b.vx -= vt * tx;
              b.vy -= vt * ty;
              const appliedFricN = (Math.abs(vt) / Math.max(1e-4, subDt)) * (b.mass / GRAVITY_PX_PER_M);
              b.frictionForceN = Math.max(b.frictionForceN, appliedFricN);
            } else {
              const sign = vt > 0 ? 1 : -1;
              b.vx -= sign * maxFricDeltaV * tx;
              b.vy -= sign * maxFricDeltaV * ty;
              const appliedFricN = (maxFricDeltaV / Math.max(1e-4, subDt)) * (b.mass / GRAVITY_PX_PER_M);
              b.frictionForceN = Math.max(b.frictionForceN, appliedFricN);
            }
          } else if (
            !config.airDragEnabled &&
            isGrazingSlide &&
            !hasExternalPushMap.get(b.strokeId) &&
            !pulleyBodyIdSet.has(b.strokeId) &&
            (wasRollingOnTrack || Math.abs(vtBefore) > Math.abs(vn) * 0.5)
          ) {
            // Ideal conservative mode (Friction OFF, Air Drag OFF, no external pusher):
            // When single dynamic body + elastic (ideal), lock directly to exact initial mechanical energy
            // E₀ = ½ u₀² - g y₀ so ZERO numerical drift ever accumulates across steep 85° walls or troughs!
            const useExactInitE = dynamicBodyCount === 1 && config.restitution >= 0.99;
            const refY = useExactInitE ? b.initCy : (preStepYMap.get(b.strokeId) ?? b.cy);
            const refSpeedSq = useExactInitE
              ? b.initVx * b.initVx + b.initVy * b.initVy
              : (preStepSpeedSqMap.get(b.strokeId) ?? (b.vx * b.vx + b.vy * b.vy));
            const vt = b.vx * tx + b.vy * ty;
            const targetSpeedSq = refSpeedSq + 2 * gPx * (b.cy - refY);
            if (targetSpeedSq > 1e-2 && Math.abs(vt) > 1e-3) {
              const targetSpeed = Math.sqrt(targetSpeedSq);
              const sign = vt >= 0 ? 1 : -1;
              b.vx = sign * targetSpeed * tx;
              b.vy = sign * targetSpeed * ty;
            } else if (useExactInitE && targetSpeedSq <= 1e-2 && b.vy < 0) {
              // Exact turning point at initial height h₀: stop uphill velocity so gravity pulls it smoothly back down!
              b.vx = 0;
              b.vy = 0;
            }
          }
        }
      }

      // 3b. Guide Rail ("Τροχιά-Οδηγός"): when already rolling/sliding on a track, hug convex corners
      //     smoothly (e.g. steep ramp -> horizontal upper shelf or upper shelf -> downward ramp)
      //     without launching into the air, preserving exact mechanical energy!
      if (config.guideRailEnabled && wasTrackedOnRail && !hitAnySegment && segments.length > 0) {
        // First check if the absolute nearest point on the track is an open free track tip;
        // if so, never yank the ball backward onto a deeper segment below the tip!
        let nearestAnyDist = Infinity;
        let nearestIsOpenTip = false;
        let bestDist = Infinity;
        let bestNx = 0;
        let bestNy = 0;
        let bestRContact = r + 1.5;

        for (let si = 0; si < segments.length; si++) {
          const seg = segments[si];
          const abx = seg.bx - seg.ax;
          const aby = seg.by - seg.ay;
          const lenSq = abx * abx + aby * aby;
          if (lenSq < 1e-4) continue;
          const t = Math.max(0, Math.min(1, ((b.cx - seg.ax) * abx + (b.cy - seg.ay) * aby) / lenSq));
          const closestX = seg.ax + t * abx;
          const closestY = seg.ay + t * aby;
          // Ignore the upper endpoint cap of a vertical wall/table-leg strictly BELOW a body sliding on the tabletop
          // (otherwise its corner normal kicks a box backward/left before it even reaches the pulley!)
          if (
            Math.abs(abx) < Math.abs(aby) * 0.25 &&
            closestY <= Math.min(seg.ay, seg.by) + 1.5 &&
            b.cy < closestY - 4
          ) {
            continue;
          }
          const dx = b.cx - closestX;
          const dy = b.cy - closestY;
          const dist = Math.hypot(dx, dy);
          if (dist <= 1e-5) continue;
          const rContact =
            (b.shapeKind === 'box' && !pulleyBodyIdSet.has(b.strokeId)
              ? r
              : getBodyContactRadiusAlongNormal(b, dx / dist, dy / dist)) + (seg.halfWidth ?? 1.5);

          const isEndpoint = t <= 1e-4 || t >= 1 - 1e-4;
          let isConnectedJoint = !isEndpoint;
          if (isEndpoint && dist <= rContact + 14) {
            isConnectedJoint = false;
            for (let sj = 0; sj < segments.length; sj++) {
              if (sj === si) continue;
              const other = segments[sj];
              const jointTol = other.strokeId === seg.strokeId ? 0.25 : 4.5;
              if (
                Math.hypot(other.ax - closestX, other.ay - closestY) <= jointTol ||
                Math.hypot(other.bx - closestX, other.by - closestY) <= jointTol
              ) {
                isConnectedJoint = true;
                break;
              }
            }
          }

          if (dist < nearestAnyDist) {
            nearestAnyDist = dist;
            nearestIsOpenTip = isEndpoint && !isConnectedJoint;
          }

          if (dist <= rContact + 6 && dist < bestDist) {
            if (!isConnectedJoint) continue;
            const nyCand = dy / dist;
            // Verify the segment ITSELF is a traversable slope/shelf (NOT a near-vertical wall whose
            // lower joint merely lies below the ball, which would otherwise yank the ball down into the wall!)
            const segLen = Math.sqrt(lenSq);
            let sNx = -aby / segLen;
            let sNy = abx / segLen;
            if (sNx * dx + sNy * dy < 0) {
              sNx = -sNx;
              sNy = -sNy;
            }
            if (nyCand < -0.35 && sNy < -0.35) {
              bestDist = dist;
              bestNx = dx / dist;
              bestNy = nyCand;
              bestRContact = rContact;
            }
          }
        }

        if (nearestIsOpenTip) {
          bestDist = Infinity;
        }

        if (bestDist < Infinity) {
          const pull = bestRContact - bestDist; // <= 0, pulls body smoothly back onto track surface
          const pullDotV = pull * bestNx * b.vx + pull * bestNy * b.vy;
          const speedNow = Math.hypot(b.vx, b.vy);
          // Never yank a ball backward along its own velocity (e.g. when climbing past a loop equator)
          if (speedNow > 1e-3 && pullDotV < -0.45 * Math.abs(pull) * speedNow) {
            bestDist = Infinity;
          }
        }

        if (bestDist < Infinity) {
          const pull = bestRContact - bestDist; // <= 0, pulls body smoothly back onto track surface
          b.cx += bestNx * pull;
          b.cy += bestNy * pull;
          b.onGround = true;
          b.normalX = bestNx;
          b.normalY = bestNy;
          b.normalForceN = Math.max(b.normalForceN, Math.max(0, b.mass * config.gravity * (-bestNy)));

          const tx = -bestNy;
          const ty = bestNx;
          const vt = b.vx * tx + b.vy * ty;
          if (
            !config.frictionEnabled &&
            !config.airDragEnabled &&
            !hasExternalPushMap.get(b.strokeId) &&
            !pulleyBodyIdSet.has(b.strokeId)
          ) {
            const useExactInitE = dynamicBodyCount === 1 && config.restitution >= 0.99;
            const refY = useExactInitE ? b.initCy : (preStepYMap.get(b.strokeId) ?? b.cy);
            const refSpeedSq = useExactInitE
              ? b.initVx * b.initVx + b.initVy * b.initVy
              : (preStepSpeedSqMap.get(b.strokeId) ?? (b.vx * b.vx + b.vy * b.vy));
            const targetSpeedSq = refSpeedSq + 2 * gPx * (b.cy - refY);
            if (targetSpeedSq > 1e-2 && Math.abs(vt) > 1e-3) {
              const targetSpeed = Math.sqrt(targetSpeedSq);
              const sign = vt >= 0 ? 1 : -1;
              b.vx = sign * targetSpeed * tx;
              b.vy = sign * targetSpeed * ty;
            } else if (useExactInitE && targetSpeedSq <= 1e-2 && b.vy < 0) {
              b.vx = 0;
              b.vy = 0;
            } else {
              b.vx = vt * tx;
              b.vy = vt * ty;
            }
          } else {
            const speed = Math.hypot(b.vx, b.vy);
            if (speed > 1e-3 && Math.abs(vt) > 1e-3) {
              const sign = vt >= 0 ? 1 : -1;
              b.vx = sign * speed * tx;
              b.vy = sign * speed * ty;
            } else {
              b.vx = vt * tx;
              b.vy = vt * ty;
            }
          }
        }
      }

      // Keep inside A4 page bounds gently ONLY when pageBoundsEnabled is checked!
      if (config.pageBoundsEnabled) {
        const halfWBound = b.shapeKind === 'ball' ? r : b.halfW;
        const wallRestitution = b.pushers && b.pushers.length > 0 ? 0 : config.restitution;
        if (b.cx - halfWBound < 8) {
          b.cx = 8 + halfWBound;
          if (b.vx < 0) b.vx = -b.vx * wallRestitution;
        } else if (b.cx + halfWBound > pageW - 8) {
          b.cx = pageW - 8 - halfWBound;
          if (b.vx > 0) b.vx = -b.vx * wallRestitution;
        }
        if (b.cy - r < 8) {
          b.cy = 8 + r;
          if (b.vy < 0) b.vy = -b.vy * config.restitution;
        } else if (b.cy + r > pageH - 8) {
          b.cy = pageH - 8 - r;
          if (b.vy > 0) {
            const eEff = Math.abs(b.vy) < 26 ? 0 : config.restitution;
            const jn = (1 + eEff) * b.vy;
            b.vy = -b.vy * eEff;
            b.onGround = true;
            if (config.frictionEnabled && config.frictionMu > 0) {
              const maxFricDeltaV = config.frictionMu * Math.abs(jn);
              if (Math.abs(b.vx) <= maxFricDeltaV + 0.6) {
                b.vx = 0;
              } else {
                b.vx -= Math.sign(b.vx) * maxFricDeltaV;
              }
            }
          }
        }
      }
    }

    // 4. Pairwise Dynamic Body-vs-Body Collisions (elastic / inelastic!)
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i];
      if (a.pinned) continue;
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j];
        if (b.pinned) continue;
        const dx = b.cx - a.cx;
        const dy = b.cy - a.cy;
        const dist = Math.hypot(dx, dy);
        const minD = a.radius + b.radius;
        const effRxA = a.shapeKind === 'box' ? a.halfW : a.radius;
        const effRxB = b.shapeKind === 'box' ? b.halfW : b.radius;
        const effRyA = a.shapeKind === 'box' ? a.halfH : a.radius;
        const effRyB = b.shapeKind === 'box' ? b.halfH : b.radius;
        const minDX = effRxA + effRxB;
        const isPendulumFloorImpact =
          (Boolean(a.tether) || Boolean(b.tether)) &&
          Math.abs(dy) < effRyA + effRyB + 10 &&
          Math.abs(dx) > 1e-3;
        const hit = isPendulumFloorImpact
          ? Math.abs(dx) < minDX
          : dist < minD && dist > 1e-4;
        if (hit) {
          // Central 1D horizontal collision when a pendulum strikes a floor body (using exact box halfW):
          // guarantees clean 100% momentum transfer so m₁ comes to a complete dead stop when m₁ = m₂ and e = 1!
          const nx = isPendulumFloorImpact ? (dx >= 0 ? 1 : -1) : dx / dist;
          const ny = isPendulumFloorImpact ? 0 : dy / dist;
          const overlap = isPendulumFloorImpact ? minDX - Math.abs(dx) : minD - dist;
          const invA = 1 / a.mass;
          const invB = 1 / b.mass;
          const invSum = invA + invB;
          a.cx -= nx * overlap * (invA / invSum);
          a.cy -= ny * overlap * (invA / invSum);
          b.cx += nx * overlap * (invB / invSum);
          b.cy += ny * overlap * (invB / invSum);

          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const vn = rvx * nx + rvy * ny;
          if (vn < 0) {
            const jImp = (-(1 + config.restitution) * vn) / invSum;
            a.vx -= jImp * invA * nx;
            a.vy -= jImp * invA * ny;
            b.vx += jImp * invB * nx;
            b.vy += jImp * invB * ny;

            // For equal-mass ideal elastic pendulum-floor impact near equilibrium (θ ≈ 0°),
            // lock the stopped pendulum cleanly at (pivotX, pivotY + length) with zero residual oscillation!
            if (isPendulumFloorImpact && config.restitution >= 0.99 && Math.abs(a.mass - b.mass) < 0.02) {
              if (a.tether && Math.abs(a.vx) < 8) {
                a.vx = 0;
                a.vy = 0;
                if (Math.abs(a.cx - a.tether.pivotX) <= 10) {
                  a.cx = a.tether.pivotX;
                  a.cy = a.tether.pivotY + a.tether.length;
                }
              } else if (b.tether && Math.abs(b.vx) < 8) {
                b.vx = 0;
                b.vy = 0;
                if (Math.abs(b.cx - b.tether.pivotX) <= 10) {
                  b.cx = b.tether.pivotX;
                  b.cy = b.tether.pivotY + b.tether.length;
                }
              }
            }
          }
        }
      }
    }

    // 5. Ideal Massless Pulley Rope Constraints (coupled 1 or 2+ pulleys, unilateral tension T >= 0)
    if (pulleys.length > 0) {
      for (const b of bodies) {
        b.pulleyTensions = undefined;
        b.pulleyStopReaction = undefined;
      }
      applyGravityPulleysSubStep(bodies, pulleys, subDt, segments);
    }
  }

  // Record trajectory trail points & instantaneous turning-point apex marks (u ≈ 0) for conservation of mechanical energy
  const nowApexMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  for (const b of bodies) {
    if (b.pinned) continue;
    const speedNow = Math.hypot(b.vx, b.vy);
    const last = b.trail[b.trail.length - 1];
    if (!last || Math.hypot(b.cx - last.x, b.cy - last.y) >= 4) {
      b.trail.push({ x: b.cx, y: b.cy });
      if (b.trail.length > MAX_TRAIL_PTS) b.trail.shift();
    }

    // Track continuous rest on ground so the trail sweeps out progressively from start to end once the body stops
    if (b.onGround && speedNow < 3.0 && b.trail.length > 1) {
      b.restSeconds = (b.restSeconds ?? 0) + clampedDt;
      if (b.restSeconds >= 0.72) {
        b.trail = [{ x: b.cx, y: b.cy }];
      }
    } else if (speedNow >= 4.0 || !b.onGround) {
      b.restSeconds = 0;
    }

    if (!b.apexMarks) b.apexMarks = [];
    // Detect instantaneous turning-point apex ONLY during motion (never at t = 0):
    // body was moving upward (prevVy < -2), now vy >= -2, and total speed is near 0
    const prevVy = b.prevStepVy;
    if (
      prevVy !== undefined &&
      prevVy < -2 &&
      b.vy >= -2 &&
      speedNow < 30
    ) {
      const existing = b.apexMarks.find((m) => Math.hypot(m.x - b.cx, m.y - b.cy) < 22);
      if (existing) {
        existing.x = b.cx;
        existing.y = b.cy;
        existing.angle = b.angle ?? 0;
        existing.createdAtMs = nowApexMs;
      } else {
        b.apexMarks.push({
          x: b.cx,
          y: b.cy,
          angle: b.angle ?? 0,
          createdAtMs: nowApexMs,
        });
        if (b.apexMarks.length > 6) b.apexMarks.shift();
      }
      b.uFlashUntilMs = nowApexMs + 700;
    }
    b.prevStepVy = b.vy;
  }

  // Smoothly align sliding/resting boxes to the slope angle of the surface they are riding on
  const rotBlend = Math.min(1, 22 * clampedDt);
  for (const b of bodies) {
    if (b.pinned || b.shapeKind !== 'box' || verticalHangBodyIdSet.has(b.strokeId)) continue;
    let snx = b.normalX;
    let sny = b.normalY;
    // Pulley-roped boxes: NEVER tilt from transient corner / spring-plate contact normals.
    // Only follow a real ramp sampled directly underneath; on flat tables stay exactly upright.
    if (pulleyBodyIdSet.has(b.strokeId)) {
      const ia = b.initAngle ?? 0;
      const wHH = Math.abs(Math.sin(ia)) * b.halfW + Math.abs(Math.cos(ia)) * b.halfH;
      let bestD = wHH + 12;
      let fnx = 0;
      let fny = 0;
      for (let si = 0; si < segments.length; si++) {
        const seg = segments[si];
        const abx = seg.bx - seg.ax;
        const aby = seg.by - seg.ay;
        const lenSq = abx * abx + aby * aby;
        if (lenSq < 1e-4) continue;
        const t = ((b.cx - seg.ax) * abx + (b.cy - seg.ay) * aby) / lenSq;
        if (t <= 0 || t >= 1) continue;
        const dx = b.cx - (seg.ax + t * abx);
        const dy = b.cy - (seg.ay + t * aby);
        const d = Math.hypot(dx, dy);
        if (d > 1e-5 && d < bestD && dy / d < -0.5) {
          bestD = d;
          fnx = dx / d;
          fny = dy / d;
        }
      }
      if (fny === 0 || Math.abs(fnx) < 0.08) {
        b.angle = ia;
        continue;
      }
      snx = fnx;
      sny = fny;
    }
    // Fallback: if riding on ground without a recorded normal, sample the closest floor/ramp segment directly underneath
    if ((snx === 0 && sny === 0) && segments.length > 0) {
      const rBox = Math.min(b.halfW, b.halfH);
      let minD = rBox + 8;
      for (let si = 0; si < segments.length; si++) {
        const seg = segments[si];
        const abx = seg.bx - seg.ax;
        const aby = seg.by - seg.ay;
        const lenSq = abx * abx + aby * aby;
        if (lenSq < 1e-4) continue;
        const t = Math.max(0, Math.min(1, ((b.cx - seg.ax) * abx + (b.cy - seg.ay) * aby) / lenSq));
        const dx = b.cx - (seg.ax + t * abx);
        const dy = b.cy - (seg.ay + t * aby);
        const d = Math.hypot(dx, dy);
        if (d > 1e-5 && d < minD && dy / d < -0.15) {
          minD = d;
          snx = dx / d;
          sny = dy / d;
        }
      }
    }
    if (snx !== 0 || sny !== 0) {
      const nLen = Math.hypot(snx, sny);
      if (nLen > 1e-4) {
        const nx = snx / nLen;
        const ny = sny / nLen;
        // Only tilt along traversable slopes/floors (not pure vertical walls)
        if (ny < -0.15) {
          const targetAngle = Math.atan2(nx, -ny);
          const curAngle = b.angle ?? b.initAngle ?? 0;
          let delta = targetAngle - curAngle;
          // Snap to nearest flat face (modulo π/2) so BOTH horizontal boxes and tall vertical boxes
          // (initAngle ≈ ±π/2) stay flat on the floor/ramp and never flip 90° onto their side!
          while (delta > Math.PI * 0.25) delta -= Math.PI * 0.5;
          while (delta <= -Math.PI * 0.25) delta += Math.PI * 0.5;
          b.angle = curAngle + delta * rotBlend;
        }
      }
    }
  }
}

export function computeGravityEnergyStats(
  bodies: GravityBodyState[],
  segments: GravitySegment[],
  config: GravityLabConfig,
  pageH: number
): GravityEnergyStats {
  let refFloorY = pageH - 20;
  if (segments.length > 0) {
    let maxSegY = -Infinity;
    for (const seg of segments) {
      if (seg.ay > maxSegY) maxSegY = seg.ay;
      if (seg.by > maxSegY) maxSegY = seg.by;
    }
    if (maxSegY > 0) refFloorY = maxSegY;
  }

  const springs = getGravitySpringsForBodies(bodies);
  let elasticJ = 0;
  for (const sp of springs) elasticJ += sp.elasticEnergyJ;

  const dynBodies = bodies.filter((b) => !b.pinned);
  const trackedId = config.trackedBodyId;
  const trackedSingle =
    trackedId && trackedId !== 'system'
      ? dynBodies.find((b) => b.strokeId === trackedId) || null
      : null;

  let kineticJ = 0;
  let potentialJ = 0;
  let primarySpeed = 0;
  let primaryHeight = 0;
  let foundPrimary = false;
  let uFlashIntensity = 0;
  const nowStatsMs = typeof performance !== 'undefined' ? performance.now() : Date.now();

  const targetBodies = trackedSingle ? [trackedSingle] : dynBodies;

  for (const b of targetBodies) {
    const overrideMass = config.bodyMassOverrides?.[b.strokeId];
    const effMass =
      overrideMass !== undefined && Number.isFinite(overrideMass) && overrideMass >= 0.2
        ? overrideMass
        : b.mass;
    const speedMs = Math.hypot(b.vx, b.vy) / GRAVITY_PX_PER_M;
    const heightM = Math.max(0, (refFloorY - (b.cy + b.radius)) / GRAVITY_PX_PER_M);
    kineticJ += 0.5 * effMass * speedMs * speedMs;
    potentialJ += effMass * config.gravity * heightM;
    if (b.uFlashUntilMs && b.uFlashUntilMs > nowStatsMs) {
      const ratio = Math.min(1, (b.uFlashUntilMs - nowStatsMs) / 700);
      if (ratio > uFlashIntensity) uFlashIntensity = ratio;
    }
    if (!foundPrimary) {
      primarySpeed = speedMs;
      primaryHeight = heightM;
      foundPrimary = true;
    }
  }

  const includedElastic = trackedSingle ? 0 : elasticJ;

  return {
    kineticJ,
    potentialJ,
    elasticJ: includedElastic,
    totalJ: kineticJ + potentialJ + includedElastic,
    speedMs: primarySpeed,
    heightM: primaryHeight,
    refFloorY,
    uFlashIntensity,
  };
}

