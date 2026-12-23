import type { StrokeObject } from '../../../types/note';
import { getStrokeBounds } from './gravityGeometry';
import { computePulleyTangentPoint, getPulleyRadiusFromStroke } from './gravityPulleys';

export interface GravityMagneticSnapHit {
  strokeId: string;
  key: string;
  x: number;
  y: number;
  dist: number;
  kind: 'pulley-center' | 'pulley-rim' | 'body-edge' | 'body-center';
}

const BODY_SNAP_SHAPE_TYPES = new Set([
  'rectangle',
  'circle',
  'ellipse',
  'sphere',
  'shaded-sphere',
  'cuboid',
  'shaded-cuboid',
  'trapezoid',
  'parallelogram',
]);

/**
 * Finds the nearest Gravity Lab magnetic snap anchor when the Mechanics ("Μηχανική") panel is open:
 * - Pulley center (axle support rod) & Pulley rim (exact tangent point when `originPt` is provided, or cardinal/nearest rim point)
 * - Body perimeter edge centers (all 4 midpoints of rotated boxes/rectangles, or 4 cardinal points + center of balls/circles)
 *
 * Strictly proximity-gated (`tol`, default 15px) so it never pulls from far away.
 */
export function findGravityMagneticAnchor(
  pt: { x: number; y: number },
  strokes: StrokeObject[],
  originPt?: { x: number; y: number } | null,
  tol = 15,
  excludeStrokeId?: string | null
): GravityMagneticSnapHit | null {
  let best: GravityMagneticSnapHit | null = null;

  for (const s of strokes) {
    if (!s.points || s.points.length < 2) continue;
    if (excludeStrokeId && s.id === excludeStrokeId) continue;
    if (s.tool === 'highlighter' || s.shapeType === 'title-box') continue;

    // 1. Pulley: center axle dot + rim (exact tangent when originPt exists!)
    if (s.shapeType === 'pulley' && s.points.length >= 4) {
      const b = getStrokeBounds(s);
      const cx = b.cx;
      const cy = b.cy;
      const r = Math.max(8, Math.min(b.w, b.h) * 0.48);
      const dCenter = Math.hypot(pt.x - cx, pt.y - cy);

      // 1a. Pulley center axle (support rod)
      const centerTol = Math.min(13, r * 0.5);
      if (dCenter <= centerTol && (!best || dCenter < best.dist)) {
        best = {
          strokeId: s.id,
          key: `grav-pulley-c:${s.id}`,
          x: cx,
          y: cy,
          dist: dCenter,
          kind: 'pulley-center',
        };
      }

      // 1b. Pulley rim (tangent snap when drawing from an origin point outside the pulley!)
      const dRim = Math.abs(dCenter - r);
      if (dRim <= tol) {
        let targetX = cx;
        let targetY = cy - r;
        let snapDist = dRim;

        if (originPt && Math.hypot(originPt.x - cx, originPt.y - cy) > r + 4) {
          const tanPlus = computePulleyTangentPoint(cx, cy, r, originPt.x, originPt.y, 1);
          const tanMinus = computePulleyTangentPoint(cx, cy, r, originPt.x, originPt.y, -1);
          const errPlus = Math.hypot(tanPlus.x - pt.x, tanPlus.y - pt.y);
          const errMinus = Math.hypot(tanMinus.x - pt.x, tanMinus.y - pt.y);
          const chosen = errPlus <= errMinus ? tanPlus : tanMinus;
          const chosenErr = Math.min(errPlus, errMinus);
          if (chosenErr <= tol + 10) {
            targetX = chosen.x;
            targetY = chosen.y;
            snapDist = Math.min(dRim, chosenErr * 0.85);
          } else {
            const ang = Math.atan2(pt.y - cy, pt.x - cx);
            targetX = cx + Math.cos(ang) * r;
            targetY = cy + Math.sin(ang) * r;
          }
        } else {
          // Starting a line on the pulley rim: snap cleanly to cardinal rim points if close, else exact rim point
          const cardinals = [
            { x: cx, y: cy - r },
            { x: cx + r, y: cy },
            { x: cx, y: cy + r },
            { x: cx - r, y: cy },
          ];
          let bestCard: { x: number; y: number } | null = null;
          let bestCardD = tol;
          for (const cp of cardinals) {
            const d = Math.hypot(pt.x - cp.x, pt.y - cp.y);
            if (d < bestCardD) {
              bestCardD = d;
              bestCard = cp;
            }
          }
          if (bestCard) {
            targetX = bestCard.x;
            targetY = bestCard.y;
            snapDist = bestCardD;
          } else if (dCenter > 1e-4) {
            const ang = Math.atan2(pt.y - cy, pt.x - cx);
            targetX = cx + Math.cos(ang) * r;
            targetY = cy + Math.sin(ang) * r;
          }
        }

        if (!best || snapDist < best.dist) {
          best = {
            strokeId: s.id,
            key: `grav-pulley-r:${s.id}:${Math.round(targetX)}:${Math.round(targetY)}`,
            x: targetX,
            y: targetY,
            dist: snapDist,
            kind: 'pulley-rim',
          };
        }
      }
      continue;
    }

    // 2. Bodies (boxes, circles, spheres, rotated rectangles on inclines) -> edge midpoints & ball center
    if (!s.shapeType || !BODY_SNAP_SHAPE_TYPES.has(s.shapeType)) continue;
    const b = getStrokeBounds(s);
    const aspect = b.w / Math.max(1, b.h);
    // Exclude wide flat platforms/floors (those are static surfaces, not dynamic bodies)
    if (aspect > 3.0 && b.w > 75) continue;
    if (b.w < 10 || b.h < 10) continue;

    // Quick bounding-box reject
    if (
      pt.x < b.minX - tol - 4 ||
      pt.x > b.maxX + tol + 4 ||
      pt.y < b.minY - tol - 4 ||
      pt.y > b.maxY + tol + 4
    ) {
      continue;
    }

    const candidates: Array<{ x: number; y: number; kind: 'body-edge' | 'body-center'; tag: string }> = [];

    const isCircular =
      s.shapeType === 'circle' ||
      s.shapeType === 'ellipse' ||
      s.shapeType === 'sphere' ||
      s.shapeType === 'shaded-sphere';

    if (isCircular) {
      const rx = b.w * 0.5;
      const ry = b.h * 0.5;
      candidates.push(
        { x: b.cx, y: b.cy - ry, kind: 'body-edge', tag: 't' },
        { x: b.cx + rx, y: b.cy, kind: 'body-edge', tag: 'r' },
        { x: b.cx, y: b.cy + ry, kind: 'body-edge', tag: 'b' },
        { x: b.cx - rx, y: b.cy, kind: 'body-edge', tag: 'l' },
        { x: b.cx, y: b.cy, kind: 'body-center', tag: 'c' }
      );
    } else if (s.points.length >= 4 && s.points.length <= 5) {
      // Exact 4 edge midpoints (works even when box is rotated on an inclined plane!)
      const [p0, p1, p2, p3] = s.points;
      candidates.push(
        { x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5, kind: 'body-edge', tag: 'e0' },
        { x: (p1.x + p2.x) * 0.5, y: (p1.y + p2.y) * 0.5, kind: 'body-edge', tag: 'e1' },
        { x: (p2.x + p3.x) * 0.5, y: (p2.y + p3.y) * 0.5, kind: 'body-edge', tag: 'e2' },
        { x: (p3.x + p0.x) * 0.5, y: (p3.y + p0.y) * 0.5, kind: 'body-edge', tag: 'e3' }
      );
    } else {
      candidates.push(
        { x: b.cx, y: b.minY, kind: 'body-edge', tag: 't' },
        { x: b.maxX, y: b.cy, kind: 'body-edge', tag: 'r' },
        { x: b.cx, y: b.maxY, kind: 'body-edge', tag: 'b' },
        { x: b.minX, y: b.cy, kind: 'body-edge', tag: 'l' }
      );
    }

    for (const cand of candidates) {
      const d = Math.hypot(pt.x - cand.x, pt.y - cand.y);
      if (d <= tol && (!best || d < best.dist)) {
        best = {
          strokeId: s.id,
          key: `grav-body-${cand.tag}:${s.id}`,
          x: cand.x,
          y: cand.y,
          dist: d,
          kind: cand.kind,
        };
      }
    }
  }

  return best;
}

/**
 * Rope straightener for pulley systems while drawing a line between a box body and a pulley rim:
 * - Box beside the pulley  -> perfectly HORIZONTAL rope at the pulley top/bottom tangent height,
 *   ending exactly on the box face that looks at the pulley.
 * - Box below/above pulley -> perfectly VERTICAL rope at the pulley left/right tangent x,
 *   ending exactly on the box face that looks at the pulley.
 * Returns null when the two ends are not (box edge ↔ pulley rim).
 */
export function straightenGravityRopeEndpoints(
  a: { x: number; y: number },
  b: { x: number; y: number },
  strokes: StrokeObject[],
  tol = 20
): { a: { x: number; y: number }; b: { x: number; y: number } } | null {
  type Pul = { cx: number; cy: number; r: number };
  type Box = { minX: number; maxX: number; minY: number; maxY: number };
  const pulleys: Pul[] = [];
  const boxes: Box[] = [];
  for (const s of strokes) {
    if (!s.points || s.points.length < 2) continue;
    const bb = getStrokeBounds(s);
    if (s.shapeType === 'pulley' && s.points.length >= 4) {
      pulleys.push({ cx: bb.cx, cy: bb.cy, r: Math.max(8, Math.min(bb.w, bb.h) * 0.48) });
    } else if (s.shapeType === 'rectangle' || s.shapeType === 'cuboid' || s.shapeType === 'shaded-cuboid') {
      const aspect = bb.w / Math.max(1, bb.h);
      if (aspect > 3.0 && bb.w > 75) continue;
      if (bb.w < 10 || bb.h < 10) continue;
      boxes.push({ minX: bb.minX, maxX: bb.maxX, minY: bb.minY, maxY: bb.maxY });
    }
  }
  const nearRim = (p: { x: number; y: number }) =>
    pulleys.find((pl) => Math.abs(Math.hypot(p.x - pl.cx, p.y - pl.cy) - pl.r) <= tol);
  const nearBox = (p: { x: number; y: number }) =>
    boxes.find(
      (bx) =>
        p.x >= bx.minX - tol && p.x <= bx.maxX + tol && p.y >= bx.minY - tol && p.y <= bx.maxY + tol
    );

  const solve = (boxPt: { x: number; y: number }, pulPt: { x: number; y: number }) => {
    const pl = nearRim(pulPt);
    const bx = pl ? nearBox(boxPt) : undefined;
    if (!pl || !bx) return null;
    const bcx = (bx.minX + bx.maxX) / 2;
    const bcy = (bx.minY + bx.maxY) / 2;
    const besideX = bx.maxX < pl.cx - pl.r * 0.5 || bx.minX > pl.cx + pl.r * 0.5;
    if (besideX) {
      const y = boxPt.y <= pl.cy || bcy <= pl.cy ? pl.cy - pl.r : pl.cy + pl.r;
      if (y < bx.minY + 2 || y > bx.maxY - 2) return null;
      const faceX = bcx < pl.cx ? bx.maxX : bx.minX;
      return { box: { x: faceX, y }, pul: { x: pl.cx, y } };
    }
    const x = bcx >= pl.cx ? pl.cx + pl.r : pl.cx - pl.r;
    if (x < bx.minX + 2 || x > bx.maxX - 2) return null;
    const faceY = bcy > pl.cy ? bx.minY : bx.maxY;
    return { box: { x, y: faceY }, pul: { x, y: pl.cy } };
  };

  const ab = solve(a, b);
  if (ab) return { a: ab.box, b: ab.pul };
  const ba = solve(b, a);
  if (ba) return { a: ba.pul, b: ba.box };
  return null;
}
