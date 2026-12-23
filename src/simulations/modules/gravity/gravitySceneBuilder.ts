import type { ImageObject, StrokeObject } from '../../../types/note';
import type {
  GravityBodyState,
  GravityPulleySystem,
  GravitySegment,
  GravitySpringBumper,
} from './types';
import {
  getStrokeBounds,
  getOrientedHalfExtents,
  sampleStrokeToSegments,
} from './gravityGeometry';
import {
  buildSpringBumperFromStroke,
  setGravitySpringsForBodies,
} from './gravitySpringBumpers';
import {
  buildGravityPulleysFromStrokes,
  resetGravityPulleysState,
  setGravityPulleysForBodies,
} from './gravityPulleys';

export function buildGravitySceneFromStrokes(
  strokes: StrokeObject[],
  pinnedOverrides: Record<string, boolean>,
  images: ImageObject[] = []
): {
  bodies: GravityBodyState[];
  segments: GravitySegment[];
  springs: GravitySpringBumper[];
  pulleys: GravityPulleySystem[];
  consumedStrokeIds: Set<string>;
} {
  const bodies: GravityBodyState[] = [];
  const segments: GravitySegment[] = [];
  const consumedStrokeIds = new Set<string>();
  const arrows: StrokeObject[] = [];
  const stickmen: StrokeObject[] = [];
  const springStrokes: StrokeObject[] = [];
  const pulleyStrokes: StrokeObject[] = [];
  const potentialTethers: StrokeObject[] = [];
  const staticCandidates: StrokeObject[] = [];

  let bodyCounter = 1;

  for (const s of strokes) {
    if (!s.points || s.points.length < 2) continue;
    if (s.shapeType === 'stickman' || s.shapeType === 'stickman-3d') {
      stickmen.push(s);
      continue;
    }
    if (s.shapeType === 'spring') {
      springStrokes.push(s);
      continue;
    }
    if (s.shapeType === 'pulley') {
      pulleyStrokes.push(s);
      continue;
    }
    if (s.shapeType === 'title-box' || s.tool === 'highlighter') {
      continue;
    }

    // 1. Velocity vector arrows (initial v0)
    if (s.arrowEnd || s.arrowStart || s.shapeType === 'arrow' || s.shapeType === 'shaded-arrow') {
      arrows.push(s);
      continue;
    }

    const b = getStrokeBounds(s);
    const aspect = b.w / Math.max(1, b.h);

    // 2. Clearly static structural shapes
    if (
      s.shapeType === 'shaded-floor' ||
      s.shapeType === 'shaded-wedge' ||
      s.shapeType === 'incline-wedge' ||
      s.shapeType === 'triangle' ||
      s.shapeType === 'parabola' ||
      s.shapeType === 'arc' ||
      s.shapeType === 'sine' ||
      s.shapeType === 'cosine'
    ) {
      staticCandidates.push(s);
      continue;
    }

    // 3. 2-point straight lines: could be a pulley rope, support rod, pendulum tether, OR a flat floor/ramp.
    // Note: ExplainBoards straight 'line' shapes store a collinear midpoint (cx, cy) on points[1]!
    // Only treat as curved if Bézier handles or (cx, cy) genuinely deviate (> 3.5px) from the straight chord.
    const isGenuineCurve = (() => {
      if (s.points.length !== 2) return true;
      const p0 = s.points[0];
      const p1 = s.points[1];
      if (
        (p0.outDx !== undefined && Math.abs(p0.outDx) > 0.5) ||
        (p0.outDy !== undefined && Math.abs(p0.outDy) > 0.5) ||
        (p1.inDx !== undefined && Math.abs(p1.inDx) > 0.5) ||
        (p1.inDy !== undefined && Math.abs(p1.inDy) > 0.5)
      ) {
        return true;
      }
      if (p1.cx !== undefined && p1.cy !== undefined) {
        const abx = p1.x - p0.x;
        const aby = p1.y - p0.y;
        const len = Math.hypot(abx, aby);
        if (len > 1e-4) {
          const crossDist = Math.abs((p1.cx - p0.x) * aby - (p1.cy - p0.y) * abx) / len;
          if (crossDist > 3.5) return true;
        }
      }
      return false;
    })();
    if (s.shapeType === 'line' && s.points.length === 2 && !isGenuineCurve) {
      potentialTethers.push(s);
      continue;
    }

    // 4. Open freehand curves / U-bowls -> always static track!
    const first = s.points[0];
    const last = s.points[s.points.length - 1];
    const isClosed =
      s.shapeType === 'circle' ||
      s.shapeType === 'ellipse' ||
      s.shapeType === 'sphere' ||
      s.shapeType === 'shaded-sphere' ||
      s.shapeType === 'rectangle' ||
      s.shapeType === 'cuboid' ||
      s.shapeType === 'shaded-cuboid' ||
      s.shapeType === 'trapezoid' ||
      s.shapeType === 'parallelogram' ||
      first.twist === 999 ||
      Math.hypot(first.x - last.x, first.y - last.y) <= 18;

    if (!isClosed) {
      staticCandidates.push(s);
      continue;
    }

    // 5. Flat wide shapes (width > 3 * height, e.g., 3D slab floor or wide disc) -> static floor by default!
    const isFlatPlatform = aspect > 3.0 && b.w > 75;
    // 5-gon or multi-vertex step polygon (like incline + plateau!) -> static track!
    const isComplexPolygon =
      (s.shapeType === 'rectangle' || s.shapeType === 'trapezoid') && s.points.length > 5;

    if (isComplexPolygon) {
      staticCandidates.push(s);
      continue;
    }

    const isBall =
      s.shapeType === 'circle' ||
      s.shapeType === 'ellipse' ||
      s.shapeType === 'sphere' ||
      s.shapeType === 'shaded-sphere' ||
      s.extrudeShape3D === 'sphere';

    // Default pinning heuristic:
    // - Flat wide platforms (width > 3.0 * height) -> static floor
    // - Large ramps/wedges sitting BELOW a smaller ball/box are auto-pinned in Pass 2 below!
    const defaultPinned = isFlatPlatform;
    const isPinned =
      pinnedOverrides[s.id] !== undefined ? pinnedOverrides[s.id] : defaultPinned;

    const oriented = isBall ? null : getOrientedHalfExtents(s);
    const strokeHalfPad = Math.min(3, (s.width || 2) * 0.5);
    const boxHalfH = oriented ? oriented.halfThickness + strokeHalfPad : b.h * 0.5;
    const boxHalfW = oriented ? oriented.halfLength + strokeHalfPad : b.w * 0.5;

    const radius = isBall
      ? Math.max(8, (b.w + b.h) * 0.25)
      : Math.max(6, Math.min(boxHalfW, boxHalfH));

    const rawMass = Math.max(0.5, Math.round(((radius * radius) / 400) * 10) / 10);
    const mass = isBall ? rawMass : Math.max(1.5, Math.min(5.0, rawMass));

    const body: GravityBodyState = {
      strokeId: s.id,
      label: isBall ? `Σφαίρα ${bodyCounter++}` : `Σώμα ${bodyCounter++}`,
      color: s.fillColor && s.fillStyle !== 'none' ? s.fillColor : s.color || '#16a34a',
      shapeKind: isBall ? 'ball' : 'box',
      pinned: isPinned,
      initCx: b.cx,
      initCy: b.cy,
      cx: b.cx,
      cy: b.cy,
      initVx: 0,
      initVy: 0,
      vx: 0,
      vy: 0,
      radius,
      halfW: isBall ? b.w * 0.5 : boxHalfW,
      halfH: isBall ? b.h * 0.5 : boxHalfH,
      initAngle: oriented ? oriented.longAxisAngle : 0,
      angle: oriented ? oriented.longAxisAngle : 0,
      mass,
      normalX: 0,
      normalY: 0,
      normalForceN: 0,
      frictionForceN: 0,
      onGround: false,
      trail: [{ x: b.cx, y: b.cy }],
    };

    bodies.push(body);
    if (isPinned) {
      segments.push(...sampleStrokeToSegments(s));
    } else {
      consumedStrokeIds.add(s.id);
    }
  }

  // 1b. Pasted images & collection stickers (e.g. cars, balls, boxes, rockets) -> dynamic rigid bodies!
  for (const img of images) {
    if (!img || img.width < 10 || img.height < 10) continue;
    // Skip full-page background images
    if (img.width > 720 && img.height > 900) continue;

    const halfW = img.width * 0.5;
    const halfH = img.height * 0.5;
    const cx = img.x + halfW;
    const cy = img.y + halfH;
    const isPinned = pinnedOverrides[img.id] !== undefined ? pinnedOverrides[img.id] : false;
    const initAngleRad = ((img.rotation || 0) * Math.PI) / 180;
    const radius = Math.max(8, Math.min(halfW, halfH));
    const rawMass = Math.max(0.5, Math.round(((radius * radius) / 400) * 10) / 10);
    const mass = Math.max(1.5, Math.min(5.0, rawMass));

    const imgBody: GravityBodyState = {
      strokeId: img.id,
      label: `Εικόνα ${bodyCounter++}`,
      color: '#2563eb',
      shapeKind: 'box',
      pinned: isPinned,
      initCx: cx,
      initCy: cy,
      cx,
      cy,
      initVx: 0,
      initVy: 0,
      vx: 0,
      vy: 0,
      radius,
      halfW,
      halfH,
      initAngle: initAngleRad,
      angle: initAngleRad,
      mass,
      normalX: 0,
      normalY: 0,
      normalForceN: 0,
      frictionForceN: 0,
      onGround: false,
      trail: [{ x: cx, y: cy }],
    };

    bodies.push(imgBody);
    if (isPinned) {
      const cosA = Math.cos(initAngleRad);
      const sinA = Math.sin(initAngleRad);
      const corners = [
        { x: -halfW, y: -halfH },
        { x: halfW, y: -halfH },
        { x: halfW, y: halfH },
        { x: -halfW, y: halfH },
      ].map((c) => ({
        x: cx + c.x * cosA - c.y * sinA,
        y: cy + c.x * sinA + c.y * cosA,
      }));
      for (let i = 0; i < 4; i++) {
        const p1 = corners[i];
        const p2 = corners[(i + 1) % 4];
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const len = Math.hypot(dx, dy);
        if (len > 0.5) {
          segments.push({
            ax: p1.x,
            ay: p1.y,
            bx: p2.x,
            by: p2.y,
            strokeId: img.id,
          });
        }
      }
    }
  }

  // Second pass:
  //   a) If a big circle/ellipse ENCLOSES a smaller dynamic body (loop-the-loop / ανακύκλωση), auto-pin it as a hollow circular track!
  //   b) If a non-ball body (e.g. trapezoid/wedge/step) is BELOW and >= 2x larger in area than another dynamic body, auto-pin it as a static ramp/floor!
  if (bodies.length >= 2) {
    const strokeById = new Map(strokes.map((st) => [st.id, st]));
    for (const candidate of bodies) {
      if (candidate.pinned) continue;
      if (pinnedOverrides[candidate.strokeId] !== undefined) continue;
      if (candidate.shapeKind === 'ball') {
        const enclosesSmaller = bodies.some((other) => {
          if (other.strokeId === candidate.strokeId || other.pinned) return false;
          if (candidate.radius < other.radius * 2.0) return false;
          const nx = (other.initCx - candidate.initCx) / Math.max(1, candidate.halfW);
          const ny = (other.initCy - candidate.initCy) / Math.max(1, candidate.halfH);
          return nx * nx + ny * ny <= 1.05;
        });
        if (enclosesSmaller) {
          candidate.pinned = true;
          candidate.label = 'Δάπεδο (Κύκλος)';
          consumedStrokeIds.delete(candidate.strokeId);
          const st = strokeById.get(candidate.strokeId);
          if (st) segments.push(...sampleStrokeToSegments(st));
        }
        continue;
      }
      const candW = candidate.halfW * 2;
      const candArea = candidate.halfW * candidate.halfH * 4;
      const isLargeEnoughForRamp = candW >= 115 || candArea >= 7500;
      const supportsSmallerAbove =
        isLargeEnoughForRamp &&
        bodies.some((other) => {
          if (other.strokeId === candidate.strokeId || other.pinned) return false;
          const otherArea = other.halfW * other.halfH * 4;
          const horizontallyAbove =
            Math.abs(other.initCx - candidate.initCx) <= candidate.halfW + other.halfW + 18;
          return candArea >= otherArea * 3.0 && candidate.initCy > other.initCy && horizontallyAbove;
        });
      if (supportsSmallerAbove) {
        candidate.pinned = true;
        consumedStrokeIds.delete(candidate.strokeId);
        const st = strokeById.get(candidate.strokeId);
        if (st) segments.push(...sampleStrokeToSegments(st));
      }
    }
  }

  // Convert static tracks/floors/ramps into collision segments
  for (const sc of staticCandidates) {
    segments.push(...sampleStrokeToSegments(sc));
  }

  // Detect ideal massless Pulley systems (center support rod + 2 tangent ropes strictly touching pulley rim)
  // BEFORE pendulum tether classification so pulley ropes are never misclassified as pendulums or static walls!
  const {
    pulleys,
    usedTetherIds: pulleyRopeIds,
    supportRodIds: pulleySupportIds,
  } = buildGravityPulleysFromStrokes(pulleyStrokes, potentialTethers, bodies, consumedStrokeIds);
  setGravityPulleysForBodies(bodies, pulleys);

  // Classify 2-point lines: if one end touches a dynamic body and the line is NOT mostly horizontal floor below it -> tether!
  for (const line of potentialTethers) {
    if (pulleyRopeIds.has(line.id) || pulleySupportIds.has(line.id)) {
      continue;
    }
    const p0 = line.points[0];
    const p1 = line.points[line.points.length - 1];
    const len = Math.hypot(p1.x - p0.x, p1.y - p0.y);
    const isMostlyHoriz = Math.abs(p1.y - p0.y) < Math.abs(p1.x - p0.x) * 0.25;
    let boundAsTether = false;

    if (!isMostlyHoriz && len >= 20) {
      for (const bd of bodies) {
        if (bd.pinned || bd.tether) continue;
        const d0 = Math.hypot(p0.x - bd.initCx, p0.y - bd.initCy);
        const d1 = Math.hypot(p1.x - bd.initCx, p1.y - bd.initCy);
        // Pendulum tether binding:
        // Accept either center-snapped (<= 12px) OR rim-touching (<= radius + 18px) when the OTHER
        // endpoint (pivot) is clearly ABOVE the sphere (pivotY < initCy - 18), so an inclined ramp
        // below a ball NEVER turns into a pendulum while a hand-drawn pendulum string always binds!
        const centerTol = Math.max(8, Math.min(12, bd.radius * 0.55));
        const rimTol = bd.radius + 18;
        const p0Attaches = (d0 <= centerTol || (d0 <= rimTol && p1.y < bd.initCy - 18)) && d1 > d0 + 18;
        const p1Attaches = (d1 <= centerTol || (d1 <= rimTol && p0.y < bd.initCy - 18)) && d0 > d1 + 18;
        if (p0Attaches) {
          bd.tether = { strokeId: line.id, pivotX: p1.x, pivotY: p1.y, length: Math.hypot(bd.initCx - p1.x, bd.initCy - p1.y) };
          bd.label = 'Εκκρεμές';
          consumedStrokeIds.add(line.id);
          boundAsTether = true;
          break;
        } else if (p1Attaches) {
          bd.tether = { strokeId: line.id, pivotX: p0.x, pivotY: p0.y, length: Math.hypot(bd.initCx - p0.x, bd.initCy - p0.y) };
          bd.label = 'Εκκρεμές';
          consumedStrokeIds.add(line.id);
          boundAsTether = true;
          break;
        }
      }
    }

    if (!boundAsTether) {
      segments.push(...sampleStrokeToSegments(line));
    }
  }

  // Bind initial velocity arrows (v0) ONLY to a nearby dynamic body (tail or midpoint within radius + 115px)
  // so moving the ball far away from a left-behind arrow immediately detaches v0!
  const dynamicBodies = bodies.filter((bd) => !bd.pinned);
  for (const arr of arrows) {
    const tail = arr.arrowStart && !arr.arrowEnd ? arr.points[arr.points.length - 1] : arr.points[0];
    const tip = arr.arrowStart && !arr.arrowEnd ? arr.points[0] : arr.points[arr.points.length - 1];
    const midX = (tail.x + tip.x) * 0.5;
    const midY = (tail.y + tip.y) * 0.5;
    let bestBody: GravityBodyState | null = null;
    let bestDist = Infinity;
    for (const bd of dynamicBodies) {
      const dTail = Math.hypot(tail.x - bd.initCx, tail.y - bd.initCy);
      const dMid = Math.hypot(midX - bd.initCx, midY - bd.initCy);
      const d = Math.min(dTail, dMid);
      if (d <= bd.radius + 115 && d < bestDist) {
        bestDist = d;
        bestBody = bd;
      }
    }
    if (bestBody) {
      // Arrow length in px * 5.2 -> initial velocity in px/s (e.g. 100px arrow at 45° -> ~450px parabolic range!)
      bestBody.initVx = (tip.x - tail.x) * 5.2;
      bestBody.initVy = (tip.y - tail.y) * 5.2;
      bestBody.vx = bestBody.initVx;
      bestBody.vy = bestBody.initVy;
      bestBody.v0ArrowStrokeId = arr.id;
      consumedStrokeIds.add(arr.id);
    }
  }

  // Bind ALL Stickmen (2D 'stickman' & 3D 'stickman-3d') to their nearest dynamic body!
  // Supports 1, 2, or more Stickmen acting simultaneously on the same box (same-direction or tug-of-war!).
  const SUBSCRIPT_DIGITS = ['₁', '₂', '₃', '₄', '₅', '₆'];
  for (const st of stickmen) {
    const sb = getStrokeBounds(st);
    let bestBody: GravityBodyState | null = null;
    let bestDist = Infinity;
    for (const bd of dynamicBodies) {
      const dx = Math.abs(sb.cx - bd.initCx);
      const dy = Math.abs(sb.cy - bd.initCy);
      if (dx <= bd.halfW + sb.w + 140 && dy <= bd.halfH + sb.h * 1.1 + 80 && dx < bestDist) {
        bestDist = dx;
        bestBody = bd;
      }
    }
    if (!bestBody && dynamicBodies.length === 1) {
      bestBody = dynamicBodies[0];
    }
    if (bestBody) {
      // Detect push vs pull direction from Stickman's torso lean (head p[0] vs hip p[2]):
      // Leaning RIGHT (head.x > hip.x) -> force RIGHT (+1, either pushing from left or pulling from right!)
      // Leaning LEFT (head.x < hip.x) -> force LEFT (-1, either pushing from right or pulling from left!)
      const head = st.points[0];
      const hip = st.points[2];
      const leanX = head && hip ? head.x - hip.x : 0;
      const dir: 1 | -1 =
        Math.abs(leanX) > 4 ? (leanX > 0 ? 1 : -1) : sb.cx <= bestBody.initCx ? 1 : -1;
      const isLeftOfBox = sb.cx <= bestBody.initCx;
      const role: 'push' | 'pull' = (isLeftOfBox && dir === 1) || (!isLeftOfBox && dir === -1) ? 'push' : 'pull';
      if (!bestBody.pushers) bestBody.pushers = [];
      bestBody.pushers.push({
        strokeId: st.id,
        dir,
        role,
        color: st.color || '#2563eb',
        label: 'F',
        initCx: sb.cx,
      });
    }
  }

  // Sort pushers left-to-right per body and assign clean labels ('F' if 1, 'F₁' / 'F₂' if 2+)
  for (const bd of dynamicBodies) {
    if (bd.pushers && bd.pushers.length > 0) {
      bd.pushers.sort((a, b) => a.initCx - b.initCx);
      if (bd.pushers.length === 1) {
        bd.pushers[0].label = 'F';
      } else {
        bd.pushers.forEach((p, idx) => {
          p.label = `F${SUBSCRIPT_DIGITS[idx] || idx + 1}`;
        });
      }
    }
  }

  // Base-axis disambiguation for dynamic boxes: `getOrientedHalfExtents` picks the longest side
  // as `longAxisAngle`, which for a square or slightly taller-than-wide block sitting on an
  // inclined plane can be perpendicular (90° off) to the slope! Align `(initAngle, angle)` to
  // whichever of the box's two orthogonal axes matches the underlying slope (or horizontal),
  // swapping `halfW`/`halfH` accordingly so the box never does a sudden 90° flip on frame 1!
  const wrapHalfPi = (a: number): number => {
    let r = a;
    while (r > Math.PI * 0.5) r -= Math.PI;
    while (r <= -Math.PI * 0.5) r += Math.PI;
    return r;
  };
  const imageIdSet = new Set(images.map((im) => im.id));
  for (const bd of dynamicBodies) {
    if (bd.shapeKind !== 'box' || imageIdSet.has(bd.strokeId)) continue;
    let refAngle = 0;
    let bestSegDist = Math.max(bd.halfW, bd.halfH) + 36;
    for (const seg of segments) {
      const abx = seg.bx - seg.ax;
      const aby = seg.by - seg.ay;
      const lenSq = abx * abx + aby * aby;
      if (lenSq < 1e-4) continue;
      const t = Math.max(0, Math.min(1, ((bd.cx - seg.ax) * abx + (bd.cy - seg.ay) * aby) / lenSq));
      const dx = bd.cx - (seg.ax + t * abx);
      const dy = bd.cy - (seg.ay + t * aby);
      const dist = Math.hypot(dx, dy);
      if (dist > 1e-4 && dist < bestSegDist && dy / dist < -0.15) {
        bestSegDist = dist;
        refAngle = Math.atan2(dx / dist, -(dy / dist));
      }
    }
    const ang1 = bd.initAngle ?? 0;
    const ang2 = wrapHalfPi(ang1 + Math.PI * 0.5);
    const diff1 = Math.abs(wrapHalfPi(refAngle - ang1));
    const diff2 = Math.abs(wrapHalfPi(refAngle - ang2));
    if (diff2 + 1e-4 < diff1) {
      bd.initAngle = ang2;
      bd.angle = ang2;
      const prevW = bd.halfW;
      bd.halfW = bd.halfH;
      bd.halfH = prevW;
    }
  }

  // Visual-contact auto-seating at t = 0 across ALL Mechanics experiments (horizontal floors AND inclined planes!):
  // Uses exact oriented-box support radius (OBB projection onto surface normal) so tall/wide boxes never sink
  // or hover. Snaps cleanly when within [-14px .. +18px] of an underlying traversable floor/ramp!
  for (const bd of dynamicBodies) {
    if (bd.tether || Math.hypot(bd.initVx, bd.initVy) > 5) continue;
    let bestAbsGap = Infinity;
    let bestSeatX = bd.cx;
    let bestSeatY = bd.cy;
    let bestSeatAngle = bd.angle ?? bd.initAngle ?? 0;
    for (const seg of segments) {
      const abx = seg.bx - seg.ax;
      const aby = seg.by - seg.ay;
      const lenSq = abx * abx + aby * aby;
      if (lenSq < 1e-4) continue;
      const t = Math.max(0, Math.min(1, ((bd.cx - seg.ax) * abx + (bd.cy - seg.ay) * aby) / lenSq));
      const closestX = seg.ax + t * abx;
      const closestY = seg.ay + t * aby;
      const dx = bd.cx - closestX;
      const dy = bd.cy - closestY;
      const dist = Math.hypot(dx, dy);
      if (dist < 1e-4) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      // Only seat onto upward-facing floors/ramps (never pull sideways into vertical walls)
      if (ny > -0.35) continue;
      const ang = bd.angle ?? bd.initAngle ?? 0;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const supportR =
        bd.shapeKind === 'ball'
          ? bd.radius
          : Math.abs(nx * cosA + ny * sinA) * bd.halfW +
            Math.abs(-nx * sinA + ny * cosA) * bd.halfH;
      const rContact = supportR + (seg.halfWidth ?? 1.5);
      const gap = dist - rContact;
      if (gap >= -14 && gap <= 18 && Math.abs(gap) < bestAbsGap) {
        bestAbsGap = Math.abs(gap);
        bestSeatX = closestX + nx * rContact;
        bestSeatY = closestY + ny * rContact;
        if (bd.shapeKind === 'box') {
          const rawSlopeAngle = Math.atan2(nx, -ny);
          const refAngle = bd.initAngle ?? 0;
          let delta = rawSlopeAngle - refAngle;
          // Align the nearest flat face of the box (4-fold modulo π/2) so tall vertical boxes
          // (initAngle ≈ ±π/2) stay upright on flat tables instead of jumping by 90°!
          while (delta > Math.PI * 0.25) delta -= Math.PI * 0.5;
          while (delta <= -Math.PI * 0.25) delta += Math.PI * 0.5;
          bestSeatAngle = refAngle + delta;
        }
      }
    }
    if (bestAbsGap <= 18) {
      bd.cx = bestSeatX;
      bd.cy = bestSeatY;
      if (bd.shapeKind === 'box') {
        bd.angle = bestSeatAngle;
      }
      bd.trail = [{ x: bd.cx, y: bd.cy }];
    }
  }

  // Recompute exact initial pulley rope lengths & tangent points after visual-contact seating at t = 0
  if (pulleys.length > 0) {
    resetGravityPulleysState(bodies, pulleys);
  }

  // Build compressible Spring Bumpers (horizontal/vertical springs anchored to walls/floors)
  const springs: GravitySpringBumper[] = [];
  for (const spStroke of springStrokes) {
    const bumper = buildSpringBumperFromStroke(spStroke, dynamicBodies, segments);
    if (bumper) {
      springs.push(bumper);
      consumedStrokeIds.add(spStroke.id);
    }
  }
  setGravitySpringsForBodies(bodies, springs);

  // Magnetic alignment: if a floor body (m₂) sits near a pendulum's equilibrium contact point,
  // snap it cleanly onto the exact tangent point (pivotX ± (r₁ + halfW₂)) so equal-mass elastic
  // collisions leave m₁ at a complete dead stop (θ = 0°, u₁ = 0 m/s)!
  const pendulumBodies = dynamicBodies.filter(
    (bd) => bd.tether && Math.abs(bd.cx - bd.tether.pivotX) > 10
  );
  for (const pBody of pendulumBodies) {
    if (!pBody.tether) continue;
    const pivotX = pBody.tether.pivotX;
    const eqY = pBody.tether.pivotY + pBody.tether.length;
    const approachDir = pBody.cx < pivotX ? 1 : -1;
    const r1 = pBody.shapeKind === 'box' ? pBody.halfW : pBody.radius;
    for (const target of dynamicBodies) {
      if (target === pBody || target.tether) continue;
      const rx2 = target.shapeKind === 'box' ? target.halfW : target.radius;
      const ry2 = target.shapeKind === 'box' ? target.halfH : target.radius;
      if (Math.abs(target.cy - eqY) > Math.max(pBody.radius, ry2) + 34) continue;
      const idealX = pivotX + approachDir * (r1 + rx2);
      const distToIdeal = Math.abs(target.cx - idealX);
      const distToPivot = Math.abs(target.cx - pivotX);
      if (distToIdeal <= 46 || distToPivot <= rx2 + 28) {
        target.cx = idealX;
        target.trail = [{ x: target.cx, y: target.cy }];
      }
    }
  }

  // Give clean m₁ / m₂ labels when 2+ dynamic bodies coexist (e.g. Pendulum + Floor Block!)
  if (dynamicBodies.length >= 2) {
    const subs = ['₁', '₂', '₃', '₄', '₅', '₆'];
    dynamicBodies.forEach((bd, idx) => {
      const sub = subs[idx] || String(idx + 1);
      const role = bd.tether ? 'Εκκρεμές' : bd.shapeKind === 'ball' ? 'Σφαίρα' : 'Σώμα';
      bd.label = `m${sub} · ${role}`;
    });
  }

  return { bodies, segments, springs, pulleys, consumedStrokeIds };
}

/**
 * Advances the entire Gravity Lab scene by `dtSec` using 8 Symplectic sub-steps (480 Hz)
 * for rock-solid energy conservation on U-bowls, zero tunneling through thin lines/floors,
 * accurate Coulomb friction, aerodynamic drag, restitution, tethers, and ball-ball collisions!
 */
