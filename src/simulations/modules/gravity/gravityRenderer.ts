import type { GravityBodyState, GravityLabConfig } from './types';
import { GRAVITY_PX_PER_M } from './gravityGeometry';
import {
  getGravitySpringsForBodies,
  renderGravitySpringBumpers,
} from './gravitySpringBumpers';
import {
  getGravityPulleysForBodies,
  renderGravityPulleys,
} from './gravityPulleys';

function drawVectorArrow(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  dx: number,
  dy: number,
  color: string,
  label: string,
  labelOffsetX = 0,
  labelOffsetY = 0
) {
  const len = Math.hypot(dx, dy);
  if (len < 10) return;
  const maxLen = 82;
  const scale = len > maxLen ? maxLen / len : 1;
  const ex = x0 + dx * scale;
  const ey = y0 + dy * scale;
  const ang = Math.atan2(ey - y0, ex - x0);

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(ex, ey);
  ctx.stroke();

  const head = 8.5;
  ctx.beginPath();
  ctx.moveTo(ex, ey);
  ctx.lineTo(ex - head * Math.cos(ang - 0.42), ey - head * Math.sin(ang - 0.42));
  ctx.lineTo(ex - head * Math.cos(ang + 0.42), ey - head * Math.sin(ang + 0.42));
  ctx.closePath();
  ctx.fill();

  ctx.font = 'bold 11px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    label,
    ex + 5 * Math.cos(ang) - 4 + labelOffsetX,
    ey + 5 * Math.sin(ang) - 4 + labelOffsetY
  );
  ctx.restore();
}

/**
 * Draws the Gravity Lab overlay: dotted trails, live tether strings, force/velocity vectors,
 * and subtle Pinned/Dynamic badges when paused!
 */
export function renderGravityOverlay(
  ctx: CanvasRenderingContext2D,
  bodies: GravityBodyState[],
  config: GravityLabConfig,
  isRunning: boolean,
  v0FlashIntensity = 0
): void {
  ctx.save();

  // Render dynamically compressing Spring Bumpers (horizontal/vertical springs)
  const springs = getGravitySpringsForBodies(bodies);
  if (springs.length > 0) {
    renderGravitySpringBumpers(ctx, springs);
  }

  // Render ideal Pulley tangent ropes, rim arcs & rotating wheel indicators
  const pulleys = getGravityPulleysForBodies(bodies);
  if (pulleys.length > 0) {
    renderGravityPulleys(ctx, bodies, pulleys);
  }

  const dynBodies = bodies.filter((b) => !b.pinned);
  const showBodyBadges = dynBodies.length >= 2;
  const subs = ['₁', '₂', '₃', '₄', '₅', '₆'];

  for (const b of bodies) {
    if (b.pinned) {
      // Classic tilted faint-red pushpin positioned neatly OUTSIDE the bottom-right rim/corner of the pinned floor
      const pinX =
        b.shapeKind === 'ball'
          ? b.cx + (b.halfW + 15) * 0.72
          : b.cx + b.halfW + 10;
      const pinY =
        b.shapeKind === 'ball'
          ? b.cy + (b.halfH + 15) * 0.72
          : b.cy + b.halfH + 6;
      ctx.save();
      ctx.translate(pinX, pinY);
      ctx.rotate(0.45); // ~26° tilt so the needle points cleanly toward the floor rim
      ctx.globalAlpha = isRunning ? 0.42 : 0.68;
      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 0.7;

      // 1. Sharp tapered needle pointing down-left toward the line
      ctx.beginPath();
      ctx.moveTo(-1.1, 3.0);
      ctx.lineTo(1.1, 3.0);
      ctx.lineTo(0, 9.5);
      ctx.closePath();
      ctx.fill();

      // 2. Flared circular collar/base
      ctx.beginPath();
      ctx.ellipse(0, 2.5, 5.2, 1.9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 3. Tapered pushpin stem/neck
      ctx.beginPath();
      ctx.moveTo(-2.5, 2.0);
      ctx.lineTo(-1.8, -5.0);
      ctx.lineTo(1.8, -5.0);
      ctx.lineTo(2.5, 2.0);
      ctx.closePath();
      ctx.fill();

      // 4. Flat oval top cap with crisp light rim separator
      ctx.beginPath();
      ctx.ellipse(0, -5.5, 3.9, 1.45, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();
      continue;
    }

    // 0. Pre-launch u₀ preview when paused at t = 0:
    //    - When Velocity vector is enabled in the panel -> draw the blue vector arrow + `u₀ = ... m/s`
    //    - When Velocity vector is OFF -> hide the blue arrow and show ONLY the live `u₀ = ... m/s` value next to the user's drawn arrow
    if (!isRunning && b.trail.length <= 1) {
      const v0Mag = Math.hypot(b.initVx, b.initVy);
      if (v0Mag > 12) {
        const v0Ms = (v0Mag / GRAVITY_PX_PER_M).toFixed(1);
        const label = `u₀ = ${v0Ms} m/s`;
        if (config.showVelocity) {
          drawVectorArrow(
            ctx,
            b.cx,
            b.cy,
            b.initVx * 0.22,
            b.initVy * 0.22,
            '#2563eb',
            label
          );
        } else {
          const dx = b.initVx * 0.22;
          const dy = b.initVy * 0.22;
          const len = Math.hypot(dx, dy);
          const scale = len > 82 ? 82 / len : 1;
          const ex = b.cx + dx * scale;
          const ey = b.cy + dy * scale;
          const ang = Math.atan2(dy, dx);
          const lx = ex + 6 * Math.cos(ang) - 4;
          const ly = ey + 6 * Math.sin(ang) - 4;
          ctx.save();
          const fScale = 1 + v0FlashIntensity * 0.16;
          ctx.translate(lx, ly);
          ctx.scale(fScale, fScale);
          ctx.font = 'bold 11.5px system-ui, -apple-system, sans-serif';
          if (v0FlashIntensity > 0.02) {
            ctx.shadowColor = `rgba(37, 99, 235, ${(0.85 * v0FlashIntensity).toFixed(2)})`;
            ctx.shadowBlur = 12 * v0FlashIntensity;
          }
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
          ctx.lineWidth = 3.2;
          ctx.lineJoin = 'round';
          ctx.strokeText(label, 0, 0);
          ctx.fillStyle = v0FlashIntensity > 0.35 ? '#1d4ed8' : '#2563eb';
          ctx.fillText(label, 0, 0);
          ctx.restore();
        }
      }
    }

    // 1. Live Trajectory Trail (smooth oldest-tail fade while moving; progressive start->end wipe fade when stopped)
    if (config.showTrail && b.trail.length >= 2) {
      ctx.save();
      ctx.strokeStyle = b.color || '#16a34a';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.setLineDash([4, 4]);

      const n = b.trail.length;
      const restSec = b.restSeconds ?? 0;
      // Start vanishing faster (after 0.08s at rest) and sweep progressively from the start (0) toward the end (n - 1) over 0.55s
      const restProgress = restSec > 0.08 ? Math.min(1, (restSec - 0.08) / 0.55) : 0;

      if (restProgress < 0.995) {
        if (restProgress > 0) {
          const wipeFrac = Math.pow(restProgress, 1.12);
          const featherFrac = 0.28;
          const startIdx = Math.min(n - 1, Math.floor(wipeFrac * (n - 1)));
          const softEndIdx = Math.min(n - 1, Math.ceil((wipeFrac + featherFrac) * (n - 1)));
          const peakAlpha = 0.46 * (1 - restProgress * 0.35);

          if (softEndIdx > startIdx) {
            const BANDS = Math.min(8, softEndIdx - startIdx);
            for (let band = 0; band < BANDS; band++) {
              const sIdx = startIdx + Math.floor((band * (softEndIdx - startIdx)) / BANDS);
              const eIdx =
                band === BANDS - 1
                  ? softEndIdx
                  : startIdx + Math.floor(((band + 1) * (softEndIdx - startIdx)) / BANDS);
              if (eIdx <= sIdx) continue;
              const frac = (band + 0.5) / BANDS; // 0 (vanishing start edge) -> 1 (remaining tail)
              ctx.globalAlpha = Math.max(0.02, peakAlpha * (frac * frac));
              ctx.beginPath();
              ctx.moveTo(b.trail[sIdx].x, b.trail[sIdx].y);
              for (let i = sIdx + 1; i <= eIdx; i++) {
                ctx.lineTo(b.trail[i].x, b.trail[i].y);
              }
              ctx.stroke();
            }
          }

          if (n - 1 > softEndIdx) {
            ctx.globalAlpha = peakAlpha;
            ctx.beginPath();
            ctx.moveTo(b.trail[softEndIdx].x, b.trail[softEndIdx].y);
            for (let i = softEndIdx + 1; i < n; i++) {
              ctx.lineTo(b.trail[i].x, b.trail[i].y);
            }
            ctx.stroke();
          }
        } else {
          const fadeEndIdx = n >= 16 ? Math.floor(n * 0.38) : 0;
          if (fadeEndIdx >= 6) {
            const BANDS = 6;
            const step = Math.max(1, Math.floor(fadeEndIdx / BANDS));
            for (let band = 0; band < BANDS; band++) {
              const sIdx = band * step;
              const eIdx = band === BANDS - 1 ? fadeEndIdx : Math.min(fadeEndIdx, (band + 1) * step);
              if (eIdx <= sIdx) continue;
              const frac = (band + 0.5) / BANDS; // 0 (oldest tail) -> 1 (joins full-opacity body)
              ctx.globalAlpha = 0.04 + 0.42 * (frac * frac);
              ctx.beginPath();
              ctx.moveTo(b.trail[sIdx].x, b.trail[sIdx].y);
              for (let i = sIdx + 1; i <= eIdx; i++) {
                ctx.lineTo(b.trail[i].x, b.trail[i].y);
              }
              ctx.stroke();
            }
          }

          // Main recent portion of trail at crisp 0.46 opacity
          ctx.globalAlpha = 0.46;
          ctx.beginPath();
          ctx.moveTo(b.trail[fadeEndIdx].x, b.trail[fadeEndIdx].y);
          for (let i = fadeEndIdx + 1; i < n; i++) {
            ctx.lineTo(b.trail[i].x, b.trail[i].y);
          }
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 1b. Instantaneous Turning-Point Apex Ghost Outlines & Conservation-of-Energy Equal-Height Green Flash Line (#059669)
    //     Uses pure zero-shadowBlur strokes for 120Hz butter-smooth performance on Safari/iPadOS!
    if (config.showApexLevel && b.apexMarks && b.apexMarks.length > 0) {
      const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const marks = b.apexMarks;
      const FLASH_MS = 700;

      // Equal-height thin horizontal dashed green flash line between pairs of apex marks at the same elevation (fades out completely)
      for (let i = 0; i < marks.length; i++) {
        for (let j = i + 1; j < marks.length; j++) {
          const m1 = marks[i];
          const m2 = marks[j];
          if (Math.abs(m1.x - m2.x) < 32) continue;
          if (Math.abs(m1.y - m2.y) > 10) continue;

          const latestMs = Math.max(m1.createdAtMs, m2.createdAtMs);
          const ageMs = Math.max(0, nowMs - latestMs);
          if (ageMs >= FLASH_MS) continue;
          const flashRatio = 1 - ageMs / FLASH_MS;
          const pulse = Math.sin(flashRatio * Math.PI);
          if (pulse <= 0.01) continue;
          const yLine = (m1.y + m2.y) * 0.5;
          const xLeft = Math.min(m1.x, m2.x);
          const xRight = Math.max(m1.x, m2.x);

          ctx.save();
          ctx.lineCap = 'round';
          ctx.setLineDash([5, 4]);
          // Soft zero-cost outer halo stroke
          ctx.strokeStyle = '#10b981';
          ctx.globalAlpha = 0.22 * pulse;
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(xLeft, yLine);
          ctx.lineTo(xRight, yLine);
          ctx.stroke();

          // Crisp thin green dashed core line
          ctx.strokeStyle = '#059669';
          ctx.globalAlpha = 0.86 * pulse;
          ctx.lineWidth = 0.95 + 0.45 * pulse;
          ctx.beginPath();
          ctx.moveTo(xLeft, yLine);
          ctx.lineTo(xRight, yLine);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Faint dashed ghost outline of the shape at each turning-point apex
      for (const m of marks) {
        const ageMs = Math.max(0, nowMs - m.createdAtMs);
        const flashRatio = ageMs < FLASH_MS ? 1 - ageMs / FLASH_MS : 0;
        const pulse = flashRatio > 0 ? Math.sin(flashRatio * Math.PI) : 0;

        ctx.save();
        ctx.translate(m.x, m.y);
        if (b.shapeKind === 'box' && m.angle) {
          ctx.rotate(m.angle);
        }
        ctx.strokeStyle = '#059669';
        ctx.setLineDash([4, 3.5]);
        ctx.lineCap = 'round';
        ctx.globalAlpha = 0.24 + 0.42 * pulse;
        ctx.lineWidth = 1.2 + 0.45 * pulse;
        ctx.beginPath();
        if (b.shapeKind === 'ball') {
          ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
        } else {
          ctx.rect(-b.halfW, -b.halfH, b.halfW * 2, b.halfH * 2);
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    // 2. Live Pendulum / String Tether (+ subtle equilibrium ghost guide before launch!)
    if (b.tether) {
      if (!isRunning && b.trail.length <= 1 && Math.abs(b.cx - b.tether.pivotX) > 8) {
        const eqX = b.tether.pivotX;
        const eqY = b.tether.pivotY + b.tether.length;
        const r1 = b.shapeKind === 'box' ? b.halfW : b.radius;
        const approachDir = b.cx < eqX ? 1 : -1;
        const contactX = eqX + approachDir * r1;
        const hasAlignedTarget = bodies.some((other) => {
          if (other === b || other.pinned || other.tether) return false;
          const rx2 = other.shapeKind === 'box' ? other.halfW : other.radius;
          const ry2 = other.shapeKind === 'box' ? other.halfH : other.radius;
          const idealOtherX = contactX + approachDir * rx2;
          return (
            Math.abs(other.cx - idealOtherX) <= 4 &&
            Math.abs(other.cy - eqY) <= Math.max(b.radius, ry2) + 34
          );
        });

        ctx.save();
        // Faint vertical equilibrium string
        ctx.strokeStyle = 'rgba(35, 73, 120, 0.24)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(eqX, b.tether.pivotY);
        ctx.lineTo(eqX, eqY);
        ctx.stroke();

        // Faint equilibrium bob outline (ghost m₁ at θ = 0°)
        ctx.fillStyle = hasAlignedTarget
          ? 'rgba(5, 150, 105, 0.06)'
          : 'rgba(35, 73, 120, 0.05)';
        ctx.strokeStyle = hasAlignedTarget
          ? 'rgba(5, 150, 105, 0.34)'
          : 'rgba(35, 73, 120, 0.24)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(eqX, eqY, b.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Subtle green tangent contact dot when m₂ is magnetically locked for exact elastic transfer
        if (hasAlignedTarget) {
          ctx.setLineDash([]);
          ctx.fillStyle = 'rgba(5, 150, 105, 0.85)';
          ctx.beginPath();
          ctx.arc(contactX, eqY, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      ctx.save();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(b.tether.pivotX, b.tether.pivotY);
      ctx.lineTo(b.cx, b.cy);
      ctx.stroke();
      ctx.fillStyle = '#234978';
      ctx.beginPath();
      ctx.arc(b.tether.pivotX, b.tether.pivotY, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Independent Vector Overlays: Velocity (outside, slightly above & ahead), Forces (W, N, F, T), OR Net Force (Fολ)
    const drewV0Preview = !isRunning && b.trail.length <= 1 && Math.hypot(b.initVx, b.initVy) > 12;

    // 3a. Velocity vector v (blue) — positioned OUTSIDE the body, slightly above & ahead along direction of motion!
    if (config.showVelocity && !drewV0Preview) {
      const speedPx = Math.hypot(b.vx, b.vy);
      if (speedPx > 8) {
        const ux = b.vx / speedPx;
        const uy = b.vy / speedPx;
        const outerR = b.shapeKind === 'ball' ? b.radius : Math.max(b.halfW, b.halfH);
        const topClearY = b.cy - (b.shapeKind === 'ball' ? b.radius : b.halfH) - 10;
        const vOriginX = b.cx + ux * (outerR * 0.55);
        const vOriginY = Math.min(topClearY, b.cy + uy * (outerR * 0.35) - outerR * 0.72);
        drawVectorArrow(ctx, vOriginX, vOriginY, b.vx * 0.22, b.vy * 0.22, '#2563eb', 'u');
      }
    }

    // Compute sum of Stickmen applied horizontal forces (needed for both Forces & Net Force modes)
    let netAppliedForceN = 0;
    if (b.pushers && b.pushers.length > 0) {
      for (const p of b.pushers) {
        netAppliedForceN +=
          config.pusherForcesN[p.strokeId] !== undefined
            ? config.pusherForcesN[p.strokeId]
            : p.dir * (Math.abs(config.pushForceN) || 14);
      }
    }

    // 3b. Individual Forces (W, N, F / F₁,F₂, T) — mutually exclusive with Net Force Fολ
    if (config.showForces) {
      const bodyR = b.shapeKind === 'ball' ? b.radius : Math.min(b.halfW, b.halfH);
      const wLen =
        config.gravity > 0.1 ? Math.min(54, Math.max(bodyR + 18, config.gravity * 3.6)) : 0;
      // Weight W = mg (crimson)
      if (config.gravity > 0.1) {
        drawVectorArrow(ctx, b.cx, b.cy, 0, wLen, '#dc2626', 'W', 9, 0);
      }
      // Normal reaction N (emerald) when in contact — scaled physically relative to W = mg
      // so N === W on flat ground, stays clearly outside the body even on steep slopes,
      // and grows smoothly above W on curved valleys (centripetal N > mg).
      if (b.onGround && b.normalForceN > 0.2) {
        let nLen: number;
        if (config.gravity > 0.1) {
          const weightN = Math.max(0.1, b.mass * config.gravity);
          const nRatio = b.normalForceN / weightN;
          if (nRatio >= 1) {
            nLen = Math.min(74, wLen * (1 + (nRatio - 1) * 0.55));
          } else {
            nLen = Math.max(bodyR + 9, wLen * nRatio);
          }
        } else {
          nLen = Math.min(68, Math.max(bodyR + 9, (b.normalForceN / Math.max(0.1, b.mass)) * 3.4));
        }
        drawVectorArrow(ctx, b.cx, b.cy, b.normalX * nLen, b.normalY * nLen, '#059669', 'N');
      }
      // Individual Stickman signed horizontal forces (F, or F₁ & F₂ color-coded)
      if (b.pushers && b.pushers.length > 0) {
        const multi = b.pushers.length >= 2;
        b.pushers.forEach((p, idx) => {
          const fVal =
            config.pusherForcesN[p.strokeId] !== undefined
              ? config.pusherForcesN[p.strokeId]
              : p.dir * (Math.abs(config.pushForceN) || 14);
          if (Math.abs(fVal) > 0.2) {
            const fDir = fVal >= 0 ? 1 : -1;
            const fLen = Math.min(76, 22 + Math.abs(fVal) * 1.35);
            const yOffset = multi ? (idx - (b.pushers!.length - 1) * 0.5) * 14 : 0;
            const arrowColor =
              p.color && p.color !== '#000000' && p.color !== '#111827' ? p.color : '#1d4ed8';
            drawVectorArrow(
              ctx,
              b.cx,
              b.cy + yOffset,
              fDir * fLen,
              0,
              arrowColor,
              `${p.label} = ${Math.abs(fVal).toFixed(0)} N`
            );
          }
        });
      }
      // Friction force Tτρ (amber) opposing horizontal motion OR net horizontal pull (Stickman + Pulley rope tension!)
      if (config.frictionEnabled && b.onGround) {
        let pulleyPullX = 0;
        if (b.pulleyTensions && b.pulleyTensions.length > 0) {
          for (const pt of b.pulleyTensions) {
            pulleyPullX += pt.fx;
          }
        }
        const totalHorizPullN = netAppliedForceN + pulleyPullX;
        const maxStaticFricN = config.frictionMu * Math.max(0, b.normalForceN);
        const effFrictionN =
          b.frictionForceN > 0.2
            ? b.frictionForceN
            : Math.abs(b.vx) <= 2 && Math.abs(totalHorizPullN) > 0.2
            ? Math.min(maxStaticFricN, Math.abs(totalHorizPullN))
            : 0;
        if (effFrictionN > 0.2) {
          const motionDir =
            Math.abs(b.vx) > 2
              ? b.vx > 0
                ? 1
                : -1
              : Math.abs(totalHorizPullN) > 0.2
              ? totalHorizPullN > 0
                ? 1
                : -1
              : 0;
          if (motionDir !== 0) {
            const tLen = Math.min(64, Math.max(bodyR + 12, 18 + effFrictionN * 2.2));
            const fricLabel =
              b.pulleyTensions && b.pulleyTensions.length > 0
                ? `Tτρ = ${effFrictionN.toFixed(1)} N`
                : 'T';
            drawVectorArrow(ctx, b.cx, b.cy + 8, -motionDir * tLen, 0, '#d97706', fricLabel);
          }
        }
      }
      // Pulley rope tension vectors acting ON the body (never drawn on the rope itself)
      if (b.pulleyTensions && b.pulleyTensions.length > 0) {
        for (const pt of b.pulleyTensions) {
          const mag = Math.hypot(pt.fx, pt.fy);
          if (mag > 0.15) {
            const ux = pt.fx / mag;
            const uy = pt.fy / mag;
            const tLen = Math.min(72, Math.max(bodyR + 14, pt.tensionN * 2.4));
            drawVectorArrow(
              ctx,
              b.cx,
              b.cy,
              ux * tLen,
              uy * tLen,
              '#7c3aed',
              `${pt.label} = ${pt.tensionN.toFixed(1)} N`
            );
          }
        }
      }
      // Pulley contact stop reaction Nτρ when a body is held stationary against the pulley rim
      if (b.pulleyStopReaction && b.pulleyStopReaction.forceN > 0.15) {
        const sr = b.pulleyStopReaction;
        const mag = Math.hypot(sr.fx, sr.fy);
        if (mag > 0.15) {
          const ux = sr.fx / mag;
          const uy = sr.fy / mag;
          const nLen = Math.min(72, Math.max(bodyR + 14, sr.forceN * 2.4));
          drawVectorArrow(
            ctx,
            b.cx,
            b.cy,
            ux * nLen,
            uy * nLen,
            '#059669',
            `Nτρ = ${sr.forceN.toFixed(1)} N`
          );
        }
      }
    }

    // 3c. Net Resultant Force Fολ = W + N + ΣF + T + T_pulley + N_stop (exact 2D vector sum!) — mutually exclusive with Forces
    if (config.showNetForce) {
      let fx = netAppliedForceN;
      let fy = b.mass * config.gravity;
      if (b.pulleyTensions && b.pulleyTensions.length > 0) {
        for (const pt of b.pulleyTensions) {
          fx += pt.fx;
          fy += pt.fy;
        }
      }
      if (b.pulleyStopReaction && b.pulleyStopReaction.forceN > 0.15) {
        fx += b.pulleyStopReaction.fx;
        fy += b.pulleyStopReaction.fy;
      }

      if (b.onGround && Math.hypot(b.normalX, b.normalY) > 0.1) {
        const nx = b.normalX;
        const ny = b.normalY;
        const fn = fx * nx + fy * ny;
        if (fn < 0) {
          // Add exact Normal reaction N cancelling inward force component
          fx -= fn * nx;
          fy -= fn * ny;
        }
        if (config.frictionEnabled && config.frictionMu > 0 && b.frictionForceN > 0.05) {
          const tx = -ny;
          const ty = nx;
          const vt = b.vx * tx + b.vy * ty;
          const ft = fx * tx + fy * ty;
          const maxFric = b.frictionForceN;
          if (Math.abs(vt) > 2) {
            const sign = vt > 0 ? 1 : -1;
            fx -= sign * maxFric * tx;
            fy -= sign * maxFric * ty;
          } else if (Math.abs(ft) <= maxFric + 0.2) {
            // Static friction balances tangential force -> equilibrium!
            fx -= ft * tx;
            fy -= ft * ty;
          } else {
            const sign = ft > 0 ? 1 : -1;
            fx -= sign * maxFric * tx;
            fy -= sign * maxFric * ty;
          }
        }
      }

      const fNetMag = Math.hypot(fx, fy);
      if (fNetMag > 0.35) {
        const scale = Math.min(72, 20 + fNetMag * 2.4) / fNetMag;
        drawVectorArrow(
          ctx,
          b.cx,
          b.cy,
          fx * scale,
          fy * scale,
          '#7c3aed',
          'ΣF'
        );
      } else {
        // Equilibrium badge when ΣF = 0 (offset above m₁/m₂ pill so they never overlap)
        const baseTopY = b.cy - (b.shapeKind === 'ball' ? b.radius : b.halfH);
        const badgeY = showBodyBadges ? baseTopY - 34 : baseTopY - 16;
        ctx.save();
        ctx.font = 'bold 11px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const badgeText = 'ΣF = 0';
        const tw = ctx.measureText(badgeText).width + 12;
        ctx.fillStyle = 'rgba(245, 243, 255, 0.94)';
        ctx.strokeStyle = '#7c3aed';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(b.cx - tw / 2, badgeY - 9, tw, 18, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#5b21b6';
        ctx.fillText(badgeText, b.cx, badgeY + 0.5);
        ctx.restore();
      }
    }

    // Multi-body m₁ / m₂ identifier pill so students & teachers immediately see which body is tracked
    if (showBodyBadges && !b.pinned) {
      const dynIdx = dynBodies.indexOf(b);
      const isTracked =
        config.trackedBodyId === b.strokeId ||
        (!config.trackedBodyId && dynIdx === 0);
      const tagText = `m${subs[dynIdx] || dynIdx + 1}`;
      const bx = b.cx;
      const by = b.cy - (b.shapeKind === 'ball' ? b.radius : b.halfH) - 14;
      ctx.save();
      ctx.font = 'bold 10px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const tw = ctx.measureText(tagText).width + 10;
      ctx.fillStyle = isTracked ? '#1b2a4a' : 'rgba(253, 251, 247, 0.90)';
      ctx.strokeStyle = isTracked ? '#1b2a4a' : '#94a3b8';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(bx - tw / 2, by - 7.5, tw, 15, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isTracked ? '#ffffff' : '#334155';
      ctx.fillText(tagText, bx, by + 0.5);
      ctx.restore();
    }
  }

  ctx.restore();
}

