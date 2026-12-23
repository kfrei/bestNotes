import type { StrokeObject } from '../../../types/note';
import { computeResistorOrSpringPoints } from '../../../utils/geometry/resistorAndSpringThumbPoints';
import type {
  GravityBodyState,
  GravityLabConfig,
  GravitySegment,
  GravitySpringBumper,
} from './types';
import { GRAVITY_PX_PER_M } from './gravityGeometry';
import { resetGravityPulleysForBodies } from './gravityPulleys';

const springsByBodiesRef = new WeakMap<GravityBodyState[], GravitySpringBumper[]>();
const springsBySignatureRef = new Map<string, GravitySpringBumper[]>();

function getBodiesSignature(bodies: GravityBodyState[]): string {
  if (bodies.length === 0) return '';
  return bodies.map((b) => b.strokeId).join('|');
}

export function setGravitySpringsForBodies(
  bodies: GravityBodyState[],
  springs: GravitySpringBumper[]
): void {
  const subs = ['₁', '₂', '₃', '₄', '₅', '₆'];
  if (springs.length === 1) {
    springs[0].label = 'k';
  } else if (springs.length >= 2) {
    const ordered = [...springs].sort((a, b) =>
      Math.abs(a.anchorY - b.anchorY) > 24 ? a.anchorY - b.anchorY : a.anchorX - b.anchorX
    );
    ordered.forEach((sp, idx) => {
      sp.label = `k${subs[idx] || idx + 1}`;
    });
  }
  springsByBodiesRef.set(bodies, springs);
  const sig = getBodiesSignature(bodies);
  if (sig) {
    springsBySignatureRef.set(sig, springs);
  }
}

export function getGravitySpringsForBodies(
  bodies: GravityBodyState[]
): GravitySpringBumper[] {
  const direct = springsByBodiesRef.get(bodies);
  if (direct) return direct;
  const sig = getBodiesSignature(bodies);
  return (sig ? springsBySignatureRef.get(sig) : undefined) || [];
}

/**
 * Applies initial spring deformation Δx₀ (in meters; >0 compression, <0 extension) to attached springs
 * & their free-tip bodies while paused at t = 0 (or after Reset), updating visual coils and stored U_el.
 */
export function applyGravitySpringInitialCompression(
  bodies: GravityBodyState[],
  config?: Pick<GravityLabConfig, 'springK' | 'springKOverrides' | 'springInitCompressionM'>
): void {
  const springs = getGravitySpringsForBodies(bodies);
  if (!springs || springs.length === 0) return;

  const compM = config?.springInitCompressionM ?? 0;
  const deltaPx = compM * GRAVITY_PX_PER_M;

  for (const sp of springs) {
    const effK = Math.max(5, config?.springKOverrides?.[sp.strokeId] ?? config?.springK ?? sp.k);
    sp.k = effK;
    const baseLen = sp.drawnRestLength ?? sp.restLength;
    sp.drawnRestLength = baseLen;

    if (sp.attachedBodyAId) {
      const bA = bodies.find((bd) => bd.strokeId === sp.attachedBodyAId);
      if (bA) {
        const relAngA = Math.atan2(sp.dirY, sp.dirX) - (bA.angle || 0);
        const halfAlongA =
          bA.shapeKind === 'ball'
            ? bA.radius
            : Math.abs(Math.cos(relAngA)) * bA.halfW + Math.abs(Math.sin(relAngA)) * bA.halfH;
        sp.anchorX = bA.initCx + sp.dirX * halfAlongA;
        sp.anchorY = bA.initCy + sp.dirY * halfAlongA;
      }
    }

    if (sp.attachedBodyId && Math.abs(compM) > 1e-4) {
      const tipBody = bodies.find((bd) => bd.strokeId === sp.attachedBodyId);
      if (tipBody && !tipBody.pinned) {
        // Positive compM = compression (move inward along -dir); negative compM = extension (move outward along +dir)
        const visShiftPx =
          deltaPx >= 0
            ? Math.min(deltaPx, Math.max(0, baseLen - sp.minLength))
            : -Math.min(-deltaPx, baseLen * 0.9);
        tipBody.cx = tipBody.initCx - sp.dirX * visShiftPx;
        tipBody.cy = tipBody.initCy - sp.dirY * visShiftPx;
        tipBody.trail = [{ x: tipBody.cx, y: tipBody.cy }];
        sp.currentLength = Math.max(sp.minLength, baseLen - visShiftPx);
        sp.restLength = Math.max(sp.minLength, sp.currentLength + deltaPx);
        sp.elasticEnergyJ = 0.5 * effK * compM * compM;
        continue;
      }
    } else if (sp.attachedBodyId) {
      const tipBody = bodies.find((bd) => bd.strokeId === sp.attachedBodyId);
      if (tipBody && !tipBody.pinned) {
        tipBody.cx = tipBody.initCx;
        tipBody.cy = tipBody.initCy;
        tipBody.trail = [{ x: tipBody.cx, y: tipBody.cy }];
      }
    }

    sp.restLength = baseLen;
    sp.currentLength = baseLen;
    sp.elasticEnergyJ = 0;
  }

  // Bodies may have moved (Δx₀ shift / reset to t = 0): realign pulley rope attach points so
  // horizontal ropes stay perfectly horizontal and vertical ropes perfectly vertical.
  resetGravityPulleysForBodies(bodies);
}

export function resetGravitySpringsForBodies(
  bodies: GravityBodyState[],
  config?: Pick<GravityLabConfig, 'springK' | 'springKOverrides' | 'springInitCompressionM'>
): void {
  applyGravitySpringInitialCompression(bodies, config);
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

  // For `shapeType === 'spring'` strokes, `s.points` stores the 4 bounding-quad corners while
  // the actual helical coils are generated by `computeResistorOrSpringPoints('spring', s.points)`
  // (matching `drawStrokeOnContext.ts`). Always expand to the real coil polyline first!
  const isParametricSpring = s.shapeType === 'spring' && s.points.length >= 4;
  const springPts = isParametricSpring
    ? computeResistorOrSpringPoints('spring', s.points)
    : s.points;

  let endA: { x: number; y: number };
  let endB: { x: number; y: number };
  let restLength: number;
  let halfThickness: number;

  const firstPt = springPts[0];
  const lastPt = springPts[springPts.length - 1];
  const directDx = lastPt.x - firstPt.x;
  const directDy = lastPt.y - firstPt.y;
  const directLen = Math.hypot(directDx, directDy);

  if (isParametricSpring && directLen > 4) {
    // Exact axis from parametric lead-in bilerp(0, 0.5) to lead-out bilerp(1, 0.5)
    let ux = directDx / directLen;
    let uy = directDy / directLen;
    // Snap tiny <2.5° jitter to pure horizontal/vertical while leaving genuine inclines untouched
    if (Math.abs(uy) < 0.044) {
      ux = ux >= 0 ? 1 : -1;
      uy = 0;
    } else if (Math.abs(ux) < 0.044) {
      ux = 0;
      uy = uy >= 0 ? 1 : -1;
    }
    const pxAxis = -uy;
    const pyAxis = ux;
    let minPerp = Infinity;
    let maxPerp = -Infinity;
    for (const pt of springPts) {
      const perp = (pt.x - firstPt.x) * pxAxis + (pt.y - firstPt.y) * pyAxis;
      if (perp < minPerp) minPerp = perp;
      if (perp > maxPerp) maxPerp = perp;
    }
    endA = { x: firstPt.x, y: firstPt.y };
    endB = { x: lastPt.x, y: lastPt.y };
    restLength = Math.max(28, directLen);
    halfThickness = Math.max(8, Math.min(28, (maxPerp - minPerp) * 0.5));
  } else {
    // Fallback: compute true principal (long) axis via closed-form 2D PCA on all stroke points
    let meanX = 0;
    let meanY = 0;
    for (const pt of springPts) {
      meanX += pt.x;
      meanY += pt.y;
    }
    meanX /= springPts.length;
    meanY /= springPts.length;

    let cxx = 0;
    let cxy = 0;
    let cyy = 0;
    for (const pt of springPts) {
      const dx = pt.x - meanX;
      const dy = pt.y - meanY;
      cxx += dx * dx;
      cxy += dx * dy;
      cyy += dy * dy;
    }

    const theta = 0.5 * Math.atan2(2 * cxy, cxx - cyy);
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
      for (const pt of springPts) {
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
    restLength = Math.max(28, ext.spanP);
    halfThickness = Math.max(8, Math.min(28, ext.spanPerp * 0.5));

    endA = {
      x: ux * ext.minP + pxAxis * midPerp,
      y: uy * ext.minP + pyAxis * midPerp,
    };
    endB = {
      x: ux * ext.maxP + pxAxis * midPerp,
      y: uy * ext.maxP + pyAxis * midPerp,
    };
  }

  // Check if BOTH ends of the spring touch two different dynamic bodies (classic body-to-body spring,
  // e.g., m₁ on top + vertical spring + m₂ resting on floor!).
  const findBodyTouchingEnd = (
    endPt: { x: number; y: number },
    outwardX: number,
    outwardY: number,
    excludeId?: string
  ): GravityBodyState | null => {
    const perpX = -outwardY;
    const perpY = outwardX;
    let best: GravityBodyState | null = null;
    let bestErr = 24;
    for (const bd of dynamicBodies) {
      if (bd.strokeId === excludeId) continue;
      const relX = bd.cx - endPt.x;
      const relY = bd.cy - endPt.y;
      const along = relX * outwardX + relY * outwardY;
      const perpDist = Math.abs(relX * perpX + relY * perpY);
      const relAng = Math.atan2(outwardY, outwardX) - (bd.angle || 0);
      const bodyHalfAlong =
        bd.shapeKind === 'ball'
          ? bd.radius
          : Math.abs(Math.cos(relAng)) * bd.halfW + Math.abs(Math.sin(relAng)) * bd.halfH;
      const bodyHalfPerp =
        bd.shapeKind === 'ball'
          ? bd.radius
          : Math.abs(Math.sin(relAng)) * bd.halfW + Math.abs(Math.cos(relAng)) * bd.halfH;
      if (perpDist > halfThickness + bodyHalfPerp + 12) continue;
      const faceDist = Math.abs(along - bodyHalfAlong);
      if (faceDist <= bestErr) {
        bestErr = faceDist;
        best = bd;
      }
    }
    return best;
  };

  const abDx = endB.x - endA.x;
  const abDy = endB.y - endA.y;
  const abLen = Math.max(1, Math.hypot(abDx, abDy));
  const abUx = abDx / abLen;
  const abUy = abDy / abLen;
  const bodyAtEndA = findBodyTouchingEnd(endA, -abUx, -abUy);
  const bodyAtEndB = findBodyTouchingEnd(endB, abUx, abUy, bodyAtEndA?.strokeId);

  let anchor = endB;
  let freeTip = endA;
  let attachedBodyAId: string | undefined;
  let attachedBodyId: string | undefined;

  if (bodyAtEndA && bodyAtEndB && bodyAtEndA.strokeId !== bodyAtEndB.strokeId) {
    // Two-body spring! Pick the lower body (larger cy, or left body if horizontal) as anchor end (A)
    // and the upper (or right) body as free-tip end (B) so initial compression pushes top body down cleanly!
    const isVert = Math.abs(abUy) >= Math.abs(abUx);
    const aIsLowerOrLeft = isVert ? bodyAtEndA.cy >= bodyAtEndB.cy : bodyAtEndA.cx <= bodyAtEndB.cx;
    if (aIsLowerOrLeft) {
      anchor = endA;
      freeTip = endB;
      attachedBodyAId = bodyAtEndA.strokeId;
      attachedBodyId = bodyAtEndB.strokeId;
    } else {
      anchor = endB;
      freeTip = endA;
      attachedBodyAId = bodyAtEndB.strokeId;
      attachedBodyId = bodyAtEndA.strokeId;
    }
  } else {
    // Decide which endpoint is wall-anchored vs free bumper tip:
    // 1. Check proximity to a perpendicular wall segment, OR
    // 2. Whichever endpoint is FURTHER from the dynamic bodies is the anchored wall end!
    const wallDistA = minDistToSegments(endA.x, endA.y, segments);
    const wallDistB = minDistToSegments(endB.x, endB.y, segments);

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
  }

  const dx = freeTip.x - anchor.x;
  const dy = freeTip.y - anchor.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const dirX = dx / len;
  const dirY = dy / len;
  const perpDirX = -dirY;
  const perpDirY = dirX;

  // Store exact original coil polyline in spring-local frame (u: 0..restLength, v: perpendicular offset)
  // so the spring keeps 100% of its authentic helical shape at any angle and compresses smoothly along its axis!
  const localPoints = springPts.map((pt) => {
    const rx = pt.x - anchor.x;
    const ry = pt.y - anchor.y;
    return {
      u: rx * dirX + ry * dirY,
      v: rx * perpDirX + ry * perpDirY,
    };
  });

  // For single-body springs, check if the free tip touches a dynamic body at t = 0 -> bi-directional attached spring
  if (!attachedBodyId) {
    let bestAttachDist = 22;
    for (const bd of dynamicBodies) {
      const relX = bd.cx - anchor.x;
      const relY = bd.cy - anchor.y;
      const along = relX * dirX + relY * dirY;
      const perpDist = Math.abs(relX * perpDirX + relY * perpDirY);
      const relAng = Math.atan2(dirY, dirX) - (bd.angle || 0);
      const bodyHalfAlong =
        bd.shapeKind === 'ball'
          ? bd.radius
          : Math.abs(Math.cos(relAng)) * bd.halfW + Math.abs(Math.sin(relAng)) * bd.halfH;
      const bodyHalfPerp =
        bd.shapeKind === 'ball'
          ? bd.radius
          : Math.abs(Math.sin(relAng)) * bd.halfW + Math.abs(Math.cos(relAng)) * bd.halfH;
      if (perpDist > halfThickness + bodyHalfPerp + 10) continue;
      const faceDist = Math.abs(along - bodyHalfAlong - restLength);
      if (faceDist <= bestAttachDist) {
        bestAttachDist = faceDist;
        attachedBodyId = bd.strokeId;
      }
    }
  }

  return {
    strokeId: s.id,
    anchorX: anchor.x,
    anchorY: anchor.y,
    dirX,
    dirY,
    restLength,
    drawnRestLength: restLength,
    currentLength: restLength,
    minLength: Math.max(14, restLength * 0.24),
    halfThickness,
    k: 45,
    color: s.color || '#1b2a4a',
    lineWidth: Math.max(2, Math.min(4, s.width || 2.5)),
    coils: Math.max(5, Math.min(12, Math.round(restLength / 13))),
    elasticEnergyJ: 0,
    attachedBodyAId,
    attachedBodyId,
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
    const k = Math.max(5, config.springKOverrides?.[sp.strokeId] ?? config.springK ?? sp.k);
    sp.k = k;

    // Two-body spring (bodyA <-> spring <-> bodyB, e.g. m₁ on top + vertical spring + m₂ on floor!)
    if (sp.attachedBodyAId && sp.attachedBodyId) {
      const bA = bodies.find((bd) => bd.strokeId === sp.attachedBodyAId);
      const bB = bodies.find((bd) => bd.strokeId === sp.attachedBodyId);
      if (bA && bB) {
        // Keep vertical two-body spring cleanly 1D vertical (no sideways tipping/wobble!)
        if (Math.abs(sp.dirX) < 0.15) {
          bB.cx = bA.cx;
          bB.vx = bA.vx;
          if (bA.shapeKind === 'box') bA.angle = bA.initAngle ?? 0;
          if (bB.shapeKind === 'box') bB.angle = bB.initAngle ?? 0;
        }
        const relAngA = Math.atan2(sp.dirY, sp.dirX) - (bA.angle || 0);
        const relAngB = Math.atan2(sp.dirY, sp.dirX) - (bB.angle || 0);
        const halfAlongA =
          bA.shapeKind === 'ball'
            ? bA.radius
            : Math.abs(Math.cos(relAngA)) * bA.halfW + Math.abs(Math.sin(relAngA)) * bA.halfH;
        const halfAlongB =
          bB.shapeKind === 'ball'
            ? bB.radius
            : Math.abs(Math.cos(relAngB)) * bB.halfW + Math.abs(Math.sin(relAngB)) * bB.halfH;

        // Live anchor follows bodyA's contact face (so spring lifts off cleanly when m₂ lifts off!)
        sp.anchorX = bA.cx + sp.dirX * halfAlongA;
        sp.anchorY = bA.cy + sp.dirY * halfAlongA;

        const centerAlong = (bB.cx - bA.cx) * sp.dirX + (bB.cy - bA.cy) * sp.dirY;
        const liveGap = centerAlong - halfAlongA - halfAlongB;
        const clampedGap = Math.max(sp.minLength, liveGap);
        const deltaPx = clampedGap - sp.restLength; // <0 compressed, >0 stretched
        const deltaM = deltaPx / GRAVITY_PX_PER_M;
        const forceN = k * deltaM; // positive when stretched -> pulls B along -dir, pulls A along +dir!

        if (!bB.pinned) {
          const accB = ((-forceN) / Math.max(0.2, bB.mass)) * GRAVITY_PX_PER_M;
          bB.vx += sp.dirX * accB * subDt;
          bB.vy += sp.dirY * accB * subDt;
        }
        if (!bA.pinned) {
          const accA = ((+forceN) / Math.max(0.2, bA.mass)) * GRAVITY_PX_PER_M;
          bA.vx += sp.dirX * accA * subDt;
          bA.vy += sp.dirY * accA * subDt;
        }

        // Coil-bind protection if compressed past minLength
        if (liveGap < sp.minLength) {
          const pushOut = sp.minLength - liveGap;
          const invA = bA.pinned ? 0 : 1 / Math.max(0.2, bA.mass);
          const invB = bB.pinned ? 0 : 1 / Math.max(0.2, bB.mass);
          const invSum = invA + invB;
          if (invSum > 1e-6) {
            if (!bA.pinned) {
              bA.cx -= sp.dirX * pushOut * (invA / invSum);
              bA.cy -= sp.dirY * pushOut * (invA / invSum);
            }
            if (!bB.pinned) {
              bB.cx += sp.dirX * pushOut * (invB / invSum);
              bB.cy += sp.dirY * pushOut * (invB / invSum);
            }
            const relVAlong = (bB.vx - bA.vx) * sp.dirX + (bB.vy - bA.vy) * sp.dirY;
            if (relVAlong < 0) {
              const jImp = (-(1 + config.restitution) * relVAlong) / invSum;
              if (!bA.pinned) {
                bA.vx -= jImp * invA * sp.dirX;
                bA.vy -= jImp * invA * sp.dirY;
              }
              if (!bB.pinned) {
                bB.vx += jImp * invB * sp.dirX;
                bB.vy += jImp * invB * sp.dirY;
              }
            }
          }
        }

        sp.currentLength = clampedGap;
        sp.elasticEnergyJ = 0.5 * k * deltaM * deltaM;
        continue;
      }
    }

    // Bi-directional attached spring (supports BOTH compression and extension, e.g. spring + block + pulley!)
    if (sp.attachedBodyId) {
      const b = bodies.find((bd) => bd.strokeId === sp.attachedBodyId);
      if (b && !b.pinned) {
        const relX = b.cx - sp.anchorX;
        const relY = b.cy - sp.anchorY;
        const along = relX * sp.dirX + relY * sp.dirY;
        const relBoxAngle = Math.atan2(sp.dirY, sp.dirX) - (b.angle || 0);
        const bodyHalfAlong =
          b.shapeKind === 'ball'
            ? b.radius
            : Math.abs(Math.cos(relBoxAngle)) * b.halfW +
              Math.abs(Math.sin(relBoxAngle)) * b.halfH;
        const liveLen = Math.max(sp.minLength, along - bodyHalfAlong);
        const deltaPx = liveLen - sp.restLength; // >0 = stretched, <0 = compressed
        const deltaM = deltaPx / GRAVITY_PX_PER_M;
        // Hooke's law: F = -k * Δx along spring axis
        const accelPx = ((-k * deltaM) / Math.max(0.2, b.mass)) * GRAVITY_PX_PER_M;
        b.vx += sp.dirX * accelPx * subDt;
        b.vy += sp.dirY * accelPx * subDt;

        // Coil-bind hard stop on extreme compression
        if (along - bodyHalfAlong < sp.minLength) {
          const pushOut = sp.minLength - (along - bodyHalfAlong);
          b.cx += sp.dirX * pushOut;
          b.cy += sp.dirY * pushOut;
          const vAlong = b.vx * sp.dirX + b.vy * sp.dirY;
          if (vAlong < 0) {
            b.vx -= (1 + config.restitution) * vAlong * sp.dirX;
            b.vy -= (1 + config.restitution) * vAlong * sp.dirY;
          }
        }

        sp.currentLength = liveLen;
        sp.elasticEnergyJ = 0.5 * k * deltaM * deltaM;
        continue;
      }
    }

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
    const baseDrawLen = sp.drawnRestLength ?? sp.restLength;
    const compRatio = Math.max(
      0,
      Math.min(1, (sp.restLength - sp.currentLength) / Math.max(1, sp.restLength - sp.minLength))
    );
    const stretchRatio = Math.max(
      0,
      Math.min(1, (sp.currentLength - sp.restLength) / Math.max(1, baseDrawLen * 0.6))
    );
    const angle = Math.atan2(sp.dirY, sp.dirX);
    const L = Math.max(sp.minLength, sp.currentLength);
    const scaleL = L / Math.max(1, baseDrawLen);
    const amp = sp.halfThickness * 0.92;

    ctx.save();
    ctx.translate(sp.anchorX, sp.anchorY);
    ctx.rotate(angle);

    // Subtle orange tint while actively compressed, indigo tint when strongly stretched (lifting m₂)
    ctx.strokeStyle = compRatio > 0.04 ? '#c2410c' : stretchRatio > 0.08 ? '#4f46e5' : sp.color;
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

    // Small perpendicular bumper cap on the free contact end (and anchor end if body-to-body)
    ctx.beginPath();
    ctx.moveTo(L, -amp * 0.6);
    ctx.lineTo(L, amp * 0.6);
    if (sp.attachedBodyAId) {
      ctx.moveTo(0, -amp * 0.6);
      ctx.lineTo(0, amp * 0.6);
    }
    ctx.stroke();

    ctx.restore();

    // Subtle dashed Natural Length (Φ.Μ.) guide marker whenever ANY spring is deformed away from its natural length
    if (Math.abs(sp.currentLength - baseDrawLen) > 4) {
      const natX = sp.anchorX + sp.dirX * baseDrawLen;
      const natY = sp.anchorY + sp.dirY * baseDrawLen;
      const px = -sp.dirY;
      const py = sp.dirX;
      const halfMark = sp.halfThickness + 10;
      ctx.save();
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(natX - px * halfMark, natY - py * halfMark);
      ctx.lineTo(natX + px * halfMark, natY + py * halfMark);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = 'bold 9.5px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = '#64748b';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('Φ.Μ.', natX + px * (halfMark + 4), natY + py * (halfMark + 4));
      ctx.restore();
    }

    // Crisp k₁ / k₂ badge when 2+ springs coexist so each slider is unmistakably identified
    if (springs.length >= 2 && sp.label) {
      const midX = sp.anchorX + sp.dirX * (L * 0.5) - sp.dirY * (sp.halfThickness + 13);
      const midY = sp.anchorY + sp.dirY * (L * 0.5) + sp.dirX * (sp.halfThickness + 13);
      ctx.save();
      ctx.font = 'bold 10px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const tw = ctx.measureText(sp.label).width + 9;
      ctx.fillStyle = 'rgba(255, 247, 237, 0.94)';
      ctx.strokeStyle = '#ea580c';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(midX - tw / 2, midY - 7.5, tw, 15, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#c2410c';
      ctx.fillText(sp.label, midX, midY + 0.5);
      ctx.restore();
    }
  }
}
