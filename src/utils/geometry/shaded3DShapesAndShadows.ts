import type { BezierPoint, StrokeObject } from '../../types/note';
import { drawPolyExtruded3D } from '../extrude3DRenderer';
import { pointToSegmentDist } from '../../simulations/modules/circuits/circuitSymbolClassifierAndTerminals';
import { distance } from './coreStrokePrimitives';
import { makePolygonBezier } from './physicsStencilsAndShapeRecognition';
import { get3DShapeSubPaths, getCubicSegmentControlPoints } from './bezierNodesAndCircleErase';

export interface MatchedBoxShadowResult {
  updatedBox: StrokeObject;
  removedCompanionStrokeId?: string;
}

interface CanonicalRectBox {
  stroke: StrokeObject;
  tl: { x: number; y: number };
  tr: { x: number; y: number };
  br: { x: number; y: number };
  bl: { x: number; y: number };
  ux: number;
  uy: number;
  vx: number;
  vy: number;
  boxW: number;
  boxH: number;
}

const EXCLUDED_SHADOW_BOX_GROUPS = [
  'math-graph-grp-',
  'wave-axes-',
  'incline-grp-',
  'switch-grp-',
  'fan-grp-',
  'ammeter-grp-',
  'voltmeter-grp-',
];

function extractCanonicalRectBox(s: StrokeObject): CanonicalRectBox | null {
  if (s.tool === 'highlighter' || s.shapeType === 'title-box') return null;
  if (s.groupId && EXCLUDED_SHADOW_BOX_GROUPS.some((prefix) => s.groupId!.startsWith(prefix))) {
    return null;
  }

  let rawCorners: { x: number; y: number }[] | null = null;
  if (
    s.isShape &&
    s.shapeType === 'rectangle' &&
    s.points.length >= 4 &&
    s.points.length <= 5 &&
    !s.points.some(
      (p) =>
        p.smooth ||
        p.inDx !== undefined ||
        p.inDy !== undefined ||
        p.outDx !== undefined ||
        p.outDy !== undefined ||
        p.cx !== undefined ||
        p.cy !== undefined
    )
  ) {
    rawCorners = s.points.slice(0, 4);
  } else if (
    s.isShape &&
    (s.shapeType === 'trapezoid' || s.shapeType === 'line') &&
    s.points.length >= 4 &&
    s.points.length <= 5 &&
    distance(s.points[0], s.points[s.points.length - 1]) <= 6
  ) {
    rawCorners = s.points.slice(0, 4);
  }
  if (!rawCorners || rawCorners.length < 4) return null;

  const cx = rawCorners.reduce((acc, p) => acc + p.x, 0) / 4;
  const cy = rawCorners.reduce((acc, p) => acc + p.y, 0) / 4;
  const sorted = [...rawCorners].sort(
    (a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx)
  );

  let idxBR = 0;
  let maxSum = -Infinity;
  for (let i = 0; i < 4; i++) {
    const sum = sorted[i].x + sorted[i].y;
    if (sum > maxSum) {
      maxSum = sum;
      idxBR = i;
    }
  }

  const tl = sorted[(idxBR + 2) % 4];
  const tr = sorted[(idxBR + 3) % 4];
  const br = sorted[idxBR];
  const bl = sorted[(idxBR + 1) % 4];

  const uDx = br.x - bl.x;
  const uDy = br.y - bl.y;
  const boxW = Math.hypot(uDx, uDy);
  const topW = distance(tl, tr);
  const vDx = br.x - tr.x;
  const vDy = br.y - tr.y;
  const boxH = Math.hypot(vDx, vDy);
  const leftH = distance(tl, bl);

  if (boxW < 24 || boxH < 18) return null;
  if (Math.abs(topW - boxW) > Math.max(topW, boxW) * 0.22) return null;
  if (Math.abs(leftH - boxH) > Math.max(leftH, boxH) * 0.22) return null;

  const ux = uDx / boxW;
  const uy = uDy / boxW;
  const vx = vDx / boxH;
  const vy = vDy / boxH;
  if (Math.abs(ux * vx + uy * vy) > 0.2) return null;

  return { stroke: s, tl, tr, br, bl, ux, uy, vx, vy, boxW, boxH };
}

function measureStrokePathLen(pts: { x: number; y: number }[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    len += distance(pts[i - 1], pts[i]);
  }
  return len;
}

function evaluateShadowCornerFit(
  vertPts: { x: number; y: number }[],
  horizPts: { x: number; y: number }[],
  box: CanonicalRectBox
): number | null {
  if (vertPts.length < 2 || horizPts.length < 2) return null;

  const toLocal = (p: { x: number; y: number }) => {
    const dx = p.x - box.br.x;
    const dy = p.y - box.br.y;
    return {
      x: dx * box.ux + dy * box.uy,
      y: dx * box.vx + dy * box.vy,
    };
  };

  const vLoc = vertPts.map(toLocal);
  const hLoc = horizPts.map(toLocal);

  const vFirst = vLoc[0];
  const vLast = vLoc[vLoc.length - 1];
  const vTop = vFirst.y <= vLast.y ? vFirst : vLast;
  const vBot = vFirst.y <= vLast.y ? vLast : vFirst;

  const hFirst = hLoc[0];
  const hLast = hLoc[hLoc.length - 1];
  const hLeft = hFirst.x <= hLast.x ? hFirst : hLast;
  const hRight = hFirst.x <= hLast.x ? hLast : hFirst;

  const vdx = vBot.x - vTop.x;
  const vdy = vBot.y - vTop.y;
  const vertLen = Math.hypot(vdx, vdy);

  const hdx = hRight.x - hLeft.x;
  const hdy = hRight.y - hLeft.y;
  const horizLen = Math.hypot(hdx, hdy);

  if (vertLen < 14 || horizLen < 14 || Math.max(vertLen, horizLen) < 18) return null;
  if (vertLen > box.boxH * 1.3 + 28 || horizLen > box.boxW * 1.3 + 28) return null;

  if (vdy / vertLen < 0.85 || hdx / horizLen < 0.85) return null;
  const cosAngle = Math.abs((vdx * hdx + vdy * hdy) / (vertLen * horizLen));
  if (cosAngle > 0.42) return null;

  const maxVDev = Math.max(10, vertLen * 0.22);
  let sumVX = 0;
  for (const vp of vLoc) {
    sumVX += vp.x;
    if (vp.x < -4) return null;
    if (pointToSegmentDist(vp.x, vp.y, vTop.x, vTop.y, vBot.x, vBot.y) > maxVDev) return null;
  }

  const maxHDev = Math.max(10, horizLen * 0.22);
  let sumHY = 0;
  for (const hp of hLoc) {
    sumHY += hp.y;
    if (hp.y < -4) return null;
    if (pointToSegmentDist(hp.x, hp.y, hLeft.x, hLeft.y, hRight.x, hRight.y) > maxHDev) return null;
  }

  const maxOffsetX = Math.max(26, Math.min(48, box.boxW * 0.32));
  const maxOffsetY = Math.max(26, Math.min(48, box.boxH * 0.38));

  const meanVX = sumVX / vLoc.length;
  const meanHY = sumHY / hLoc.length;
  if (meanVX < 1.5 || meanVX > maxOffsetX) return null;
  if (meanHY < 1.5 || meanHY > maxOffsetY) return null;

  const kx = (vBot.x + hRight.x) * 0.5;
  const ky = (vBot.y + hRight.y) * 0.5;
  if (Math.hypot(vBot.x - hRight.x, vBot.y - hRight.y) > 18) return null;
  if (kx < 0.5 || kx > maxOffsetX || ky < 0.5 || ky > maxOffsetY) return null;

  // Vertical leg must extend up alongside the right edge, and horizontal leg left under bottom edge.
  if (vTop.y > -8 || vTop.y < -box.boxH - 22) return null;
  if (hLeft.x > -8 || hLeft.x < -box.boxW - 22) return null;

  return Math.hypot(kx, ky);
}

/**
 * Detects an external bottom-right shadow L-corner drawn around a rectangle/box
 * (either as one continuous L stroke or as two joining perpendicular straight strokes)
 * and upgrades that rectangle into a shadowed rounded 'title-box'.
 */
export function tryMatchShadowCornerOnBox(
  rawPts: BezierPoint[],
  candidateStrokes: StrokeObject[],
  targetLayerId: string
): MatchedBoxShadowResult | null {
  if (rawPts.length < 2) return null;
  const totalLen = measureStrokePathLen(rawPts);
  if (totalLen < 14) return null;
  const directDist = distance(rawPts[0], rawPts[rawPts.length - 1]);

  const boxes: CanonicalRectBox[] = [];
  for (let i = candidateStrokes.length - 1; i >= 0; i--) {
    const s = candidateStrokes[i];
    if ((s.layerId || 'layer-1') !== targetLayerId) continue;
    const box = extractCanonicalRectBox(s);
    if (box) boxes.push(box);
  }
  if (boxes.length === 0) return null;

  let bestScore = Infinity;
  let bestBox: CanonicalRectBox | null = null;
  let bestCompanionId: string | undefined;

  // 1. Single continuous open L-stroke (`┐`/vertical-then-left OR horizontal-then-up)
  if (rawPts.length >= 3 && totalLen >= 30 && directDist >= Math.max(18, totalLen * 0.45)) {
    const first = rawPts[0];
    const last = rawPts[rawPts.length - 1];
    let kIdx = -1;
    let maxChordDist = 0;
    for (let i = 1; i < rawPts.length - 1; i++) {
      const d = pointToSegmentDist(rawPts[i].x, rawPts[i].y, first.x, first.y, last.x, last.y);
      if (d > maxChordDist) {
        maxChordDist = d;
        kIdx = i;
      }
    }
    if (kIdx >= 1 && maxChordDist >= 8) {
      const corner = rawPts[kIdx];
      const legA = rawPts.slice(0, kIdx + 1);
      const legB = rawPts.slice(kIdx);
      if (distance(first, corner) + distance(corner, last) >= totalLen * 0.78) {
        for (const box of boxes) {
          const scoreAB = evaluateShadowCornerFit(legA, legB, box);
          const scoreBA = evaluateShadowCornerFit(legB, legA, box);
          const score =
            scoreAB !== null && scoreBA !== null
              ? Math.min(scoreAB, scoreBA)
              : scoreAB ?? scoreBA;
          if (score !== null && score < bestScore) {
            bestScore = score;
            bestBox = box;
            bestCompanionId = undefined;
          }
        }
      }
    }
  }

  // 2. Two-stroke L-corner (vertical leg + horizontal leg meeting at the outer bottom-right corner)
  const isStraightSingleStroke = directDist / Math.max(1, totalLen) >= 0.86;
  if (bestBox === null && isStraightSingleStroke) {
    for (let i = candidateStrokes.length - 1; i >= 0; i--) {
      const prev = candidateStrokes[i];
      if ((prev.layerId || 'layer-1') !== targetLayerId) continue;
      if (prev.groupId || prev.arrowStart || prev.arrowEnd || prev.points.length < 2) continue;
      if (prev.points[0]?.twist === 999) continue;
      if (prev.isShape && prev.shapeType !== 'line') continue;
      const prevChord = distance(prev.points[0], prev.points[prev.points.length - 1]);
      if (prevChord < 14) continue;
      const prevLen = measureStrokePathLen(prev.points);
      if (prevChord / Math.max(1, prevLen) < 0.86) continue;

      const r0 = rawPts[0];
      const r1 = rawPts[rawPts.length - 1];
      const p0 = prev.points[0];
      const p1 = prev.points[prev.points.length - 1];
      const minEndpointGap = Math.min(
        distance(r0, p0),
        distance(r0, p1),
        distance(r1, p0),
        distance(r1, p1)
      );
      if (minEndpointGap > 18) continue;

      for (const box of boxes) {
        if (prev.id === box.stroke.id) continue;
        const scoreRP = evaluateShadowCornerFit(rawPts, prev.points, box);
        const scorePR = evaluateShadowCornerFit(prev.points, rawPts, box);
        const score =
          scoreRP !== null && scorePR !== null ? Math.min(scoreRP, scorePR) : scoreRP ?? scorePR;
        if (score !== null && score + minEndpointGap * 0.25 < bestScore) {
          bestScore = score + minEndpointGap * 0.25;
          bestBox = box;
          bestCompanionId = prev.id;
        }
      }
    }
  }

  if (!bestBox) return null;

  const hasExistingFill = Boolean(bestBox.stroke.fillStyle && bestBox.stroke.fillStyle !== 'none');
  const boxColor = bestBox.stroke.color || '#111827';
  const updatedBox: StrokeObject = {
    ...bestBox.stroke,
    isShape: true,
    shapeType: 'title-box',
    points: makePolygonBezier([bestBox.tl, bestBox.tr, bestBox.br, bestBox.bl]),
    fillStyle: hasExistingFill ? bestBox.stroke.fillStyle : 'solid',
    fillColor: hasExistingFill ? bestBox.stroke.fillColor || boxColor : boxColor,
    fillTransparency: hasExistingFill ? bestBox.stroke.fillTransparency ?? 90 : 90,
    keyNodeIndices: undefined,
  };

  return {
    updatedBox,
    removedCompanionStrokeId: bestCompanionId,
  };
}

/**
 * Detects a horizontal equator arc/line drawn across an existing circle/ellipse
 * (left rim to right rim, gently curving down/up or straight) and upgrades that
 * circle into a 3D shaded sketch 'sphere'.
 */
export function tryMatchSphereEquatorOnCircle(
  rawPts: BezierPoint[],
  candidateStrokes: StrokeObject[],
  targetLayerId: string
): StrokeObject | null {
  if (rawPts.length < 3) return null;
  const totalLen = measureStrokePathLen(rawPts);
  if (totalLen < 18) return null;

  const first = rawPts[0];
  const last = rawPts[rawPts.length - 1];
  const directDist = distance(first, last);
  if (directDist < 16) return null;
  // Must be a clean open horizontal arc/line (not a closed loop, scribble, or wave)
  if (totalLen > directDist * 1.48) return null;

  const leftEnd = first.x <= last.x ? first : last;
  const rightEnd = first.x <= last.x ? last : first;
  const horizSpan = rightEnd.x - leftEnd.x;
  if (horizSpan < directDist * 0.72) return null;

  let bestScore = Infinity;
  let bestCircle: StrokeObject | null = null;

  for (let i = candidateStrokes.length - 1; i >= 0; i--) {
    const s = candidateStrokes[i];
    if ((s.layerId || 'layer-1') !== targetLayerId) continue;
    if (!s.isShape) continue;
    if (s.shapeType !== 'circle' && s.shapeType !== 'ellipse') continue;
    if (s.points.length < 4) continue;
    if (s.attachedToWeightId) continue;

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of s.points) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const rx = (maxX - minX) * 0.5;
    const ry = (maxY - minY) * 0.5;
    if (rx < 14 || ry < 14) continue;
    const aspect = Math.min(rx, ry) / Math.max(rx, ry);
    if (aspect < 0.72) continue;

    const cx = (minX + maxX) * 0.5;
    const cy = (minY + maxY) * 0.5;

    // Endpoints must lie near the left & right equator rims of the circle
    const lnx = (leftEnd.x - cx) / rx;
    const lny = (leftEnd.y - cy) / ry;
    const rnx = (rightEnd.x - cx) / rx;
    const rny = (rightEnd.y - cy) / ry;

    if (lnx < -1.24 || lnx > -0.52) continue;
    if (rnx < 0.52 || rnx > 1.24) continue;
    if (Math.abs(lny) > 0.48 || Math.abs(rny) > 0.48) continue;
    if (Math.abs(leftEnd.y - rightEnd.y) > ry * 0.52) continue;
    if (horizSpan < rx * 1.12 || horizSpan > rx * 2.38) continue;

    // All points must stay inside (or right on) the circle and in the middle equator band
    let insideCount = 0;
    let maxRadial = 0;
    let maxAbsNy = 0;
    for (const p of rawPts) {
      const nx = (p.x - cx) / rx;
      const ny = (p.y - cy) / ry;
      const rad = Math.hypot(nx, ny);
      if (rad <= 1.18) insideCount++;
      if (rad > maxRadial) maxRadial = rad;
      if (Math.abs(ny) > maxAbsNy) maxAbsNy = Math.abs(ny);
    }
    if (insideCount / rawPts.length < 0.85) continue;
    if (maxRadial > 1.32) continue;
    if (maxAbsNy > 0.68) continue;

    const rimErr = Math.abs(Math.abs(lnx) - 1) + Math.abs(Math.abs(rnx) - 1);
    const centerYErr = (Math.abs(lny) + Math.abs(rny)) * 0.5;
    const score = rimErr + centerYErr;
    if (score < bestScore) {
      bestScore = score;
      bestCircle = s;
    }
  }

  if (!bestCircle) return null;

  return {
    ...bestCircle,
    isShape: true,
    shapeType: 'shaded-sphere',
    fillStyle: 'gradient',
    fillColor: bestCircle.color || '#64748b',
    fillTransparency: 0,
    keyNodeIndices: undefined,
  };
}

/**
 * Shared studio-shading color palette for all 4 shaded 3D shapes
 * ('shaded-sphere', 'shaded-cuboid', 'shaded-cylinder', 'shaded-pyramid').
 */
function buildShaded3DPalette(colorHex?: string) {
  const hex = (colorHex || '#64748b').trim();
  let r = 100;
  let g = 116;
  let b = 139;
  const m6 = /^#([0-9a-f]{6})$/i.exec(hex);
  const m3 = /^#([0-9a-f]{3})$/i.exec(hex);
  if (m6) {
    r = parseInt(m6[1].slice(0, 2), 16);
    g = parseInt(m6[1].slice(2, 4), 16);
    b = parseInt(m6[1].slice(4, 6), 16);
  } else if (m3) {
    r = parseInt(m3[1][0] + m3[1][0], 16);
    g = parseInt(m3[1][1] + m3[1][1], 16);
    b = parseInt(m3[1][2] + m3[1][2], 16);
  }
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  const isNeutral = maxC - minC < 34;

  const mixRgb = (
    r1: number,
    g1: number,
    b1: number,
    r2: number,
    g2: number,
    b2: number,
    t: number
  ) =>
    `rgb(${Math.round(r1 + (r2 - r1) * t)}, ${Math.round(g1 + (g2 - g1) * t)}, ${Math.round(
      b1 + (b2 - b1) * t
    )})`;

  return {
    cSpec: isNeutral ? '#ffffff' : mixRgb(r, g, b, 255, 255, 255, 0.96),
    cLight: isNeutral ? '#f3f5f8' : mixRgb(r, g, b, 255, 255, 255, 0.68),
    cMid: isNeutral ? '#c9d1dc' : mixRgb(r, g, b, 255, 255, 255, 0.22),
    cShade: isNeutral ? '#818c9e' : mixRgb(r, g, b, 10, 18, 36, 0.34),
    cDeep: isNeutral ? '#525c6d' : mixRgb(r, g, b, 6, 12, 26, 0.58),
  };
}

/**
 * Shared Canvas 2D renderer for all 4 studio-shaded 3D shapes
 * ('shaded-sphere', 'shaded-cuboid', 'shaded-cylinder', 'shaded-pyramid'),
 * used identically in both the interactive Editor and PDF / Live PDF Export.
 */
export function drawShaded3DShapeStroke(
  ctx: CanvasRenderingContext2D,
  s: StrokeObject
): boolean {
  if (
    (s.shapeType !== 'shaded-sphere' &&
      s.shapeType !== 'shaded-cuboid' &&
      s.shapeType !== 'shaded-cylinder' &&
      s.shapeType !== 'shaded-pyramid' &&
      s.shapeType !== 'shaded-floor' &&
      s.shapeType !== 'shaded-wedge' &&
      s.shapeType !== 'shaded-arrow') ||
    s.points.length < 4
  ) {
    return false;
  }

  const baseAlpha = s.opacity ?? 1;
  const fillTrans = Math.max(0, Math.min(95, s.fillTransparency ?? 0));
  // Respect Γεμάτο / Άδειο (fillStyle) & Διαφάνεια Γεμίσματος (0%..95%) for translucent glass-like 3D shading!
  const fillFactor =
    s.fillStyle === 'none'
      ? 0.14
      : Math.max(0.08, 1 - fillTrans / 100);
  const bodyAlpha = baseAlpha * fillFactor;
  const shadowFactor = 0.28 + 0.72 * fillFactor;
  const highlightAlpha = baseAlpha * (0.35 + 0.65 * fillFactor);
  const contourAlpha = baseAlpha * (0.36 + (1 - fillFactor) * 0.42);
  const { cSpec, cLight, cMid, cShade, cDeep } = buildShaded3DPalette(s.color);
  const contourColor = s.color || '#64748b';
  const contourWidth = Math.max(0.9, Math.min(1.8, (s.width || 2) * 0.5));

  // Helper: draw soft elliptical ground contact shadow at (sx, sy) with radii (srx, sry)
  const drawGroundShadow = (sx: number, sy: number, srx: number, sry: number, rot = 0) => {
    ctx.save();
    ctx.translate(sx, sy);
    if (rot) ctx.rotate(rot);
    ctx.scale(Math.max(4, srx), Math.max(2.5, sry));
    const shadowGrad = ctx.createRadialGradient(0, 0, 0.06, 0, 0, 1);
    shadowGrad.addColorStop(0, `rgba(15, 23, 42, ${(0.3 * baseAlpha * shadowFactor).toFixed(3)})`);
    shadowGrad.addColorStop(0.45, `rgba(15, 23, 42, ${(0.14 * baseAlpha * shadowFactor).toFixed(3)})`);
    shadowGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // ── 1. SHADED 3D SPHERE ───────────────────────────────────────────────────
  if (s.shapeType === 'shaded-sphere') {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of s.points) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const rx = (maxX - minX) * 0.5;
    const ry = (maxY - minY) * 0.5;
    if (rx < 2 || ry < 2) return false;
    const cx = (minX + maxX) * 0.5;
    const cy = (minY + maxY) * 0.5;

    ctx.save();
    ctx.setLineDash([]);
    drawGroundShadow(cx - rx * 0.22, cy + ry * 0.94, rx * 0.98, ry * 0.24);

    ctx.save();
    ctx.globalAlpha = bodyAlpha;
    ctx.translate(cx, cy);
    ctx.scale(rx, ry);
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.clip();

    const bodyGrad = ctx.createRadialGradient(0.32, -0.32, 0.03, 0.1, -0.08, 1.26);
    bodyGrad.addColorStop(0, cSpec);
    bodyGrad.addColorStop(0.2, cLight);
    bodyGrad.addColorStop(0.52, cMid);
    bodyGrad.addColorStop(0.8, cShade);
    bodyGrad.addColorStop(1, cDeep);
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(-1.1, -1.1, 2.2, 2.2);

    const bounceGrad = ctx.createRadialGradient(-0.68, 0.68, 0.04, -0.58, 0.58, 0.58);
    bounceGrad.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
    bounceGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = bounceGrad;
    ctx.fillRect(-1.1, -1.1, 2.2, 2.2);

    ctx.globalAlpha = highlightAlpha;
    const specGrad = ctx.createRadialGradient(0.34, -0.34, 0.01, 0.34, -0.34, 0.34);
    specGrad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
    specGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.28)');
    specGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = specGrad;
    ctx.fillRect(-1.1, -1.1, 2.2, 2.2);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = contourAlpha;
    ctx.strokeStyle = contourColor;
    ctx.lineWidth = contourWidth;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
    return true;
  }

  // Bilinear quad mapping on [q0, q1, q2, q3] so rotation & non-uniform stretch work seamlessly!
  const [q0, q1, q2, q3] = s.points;
  const bilerp = (u: number, v: number) => ({
    x:
      (1 - u) * (1 - v) * q0.x +
      u * (1 - v) * q1.x +
      u * v * q2.x +
      (1 - u) * v * q3.x,
    y:
      (1 - u) * (1 - v) * q0.y +
      u * (1 - v) * q1.y +
      u * v * q2.y +
      (1 - u) * v * q3.y,
  });
  const wLen = Math.hypot(q1.x - q0.x, q1.y - q0.y);
  const hLen = Math.hypot(q3.x - q0.x, q3.y - q0.y);
  if (wLen < 2 || hLen < 2) return false;
  const quadAngle = Math.atan2(q1.y - q0.y, q1.x - q0.x);

  const traceEllipseBilerp = (
    uc: number,
    vc: number,
    ru: number,
    rv: number,
    startAng: number,
    endAng: number,
    moveToFirst: boolean,
    steps = 40
  ) => {
    for (let i = 0; i <= steps; i++) {
      const ang = startAng + (endAng - startAng) * (i / steps);
      const pt = bilerp(uc + Math.cos(ang) * ru, vc + Math.sin(ang) * rv);
      if (i === 0 && moveToFirst) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
  };

  ctx.save();
  ctx.setLineDash([]);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const hasCustom3D =
    s.extrudeDx !== undefined ||
    s.extrudeDy !== undefined ||
    (s.shadingStyle3D !== undefined && s.shadingStyle3D !== 'studio') ||
    s.lightAngle3D !== undefined;

  // ── 2. SHADED 3D CUBOID / CUBE ────────────────────────────────────────────
  if (s.shapeType === 'shaded-cuboid') {
    const fTL = bilerp(0, 0.28);
    const fTR = bilerp(0.72, 0.28);
    const fBR = bilerp(0.72, 1.0);
    const fBL = bilerp(0, 1.0);
    const bTL = bilerp(0.28, 0);
    const bTR = bilerp(1.0, 0);
    const bBR = bilerp(1.0, 0.72);
    if (hasCustom3D) {
      const dx = s.extrudeDx ?? bTR.x - fTR.x;
      const dy = s.extrudeDy ?? bTR.y - fTR.y;
      ctx.restore();
      return drawPolyExtruded3D(ctx, [fTL, fTR, fBR, fBL], dx, dy, s);
    }

    const shCenter = bilerp(0.42, 0.99);
    drawGroundShadow(shCenter.x, shCenter.y, wLen * 0.56, hLen * 0.14, quadAngle);

    ctx.save();
    ctx.globalAlpha = bodyAlpha;

    // Top face (brightest — catches top-right light)
    const topGrad = ctx.createLinearGradient(bTR.x, bTR.y, fTL.x, fTL.y);
    topGrad.addColorStop(0, cSpec);
    topGrad.addColorStop(0.55, cLight);
    topGrad.addColorStop(1, cMid);
    ctx.fillStyle = topGrad;
    ctx.beginPath();
    ctx.moveTo(fTL.x, fTL.y);
    ctx.lineTo(bTL.x, bTL.y);
    ctx.lineTo(bTR.x, bTR.y);
    ctx.lineTo(fTR.x, fTR.y);
    ctx.closePath();
    ctx.fill();

    // Right face (medium-bright — side-lit from top-right)
    const rightGrad = ctx.createLinearGradient(bTR.x, bTR.y, fBR.x, fBR.y);
    rightGrad.addColorStop(0, cLight);
    rightGrad.addColorStop(0.55, cMid);
    rightGrad.addColorStop(1, cShade);
    ctx.fillStyle = rightGrad;
    ctx.beginPath();
    ctx.moveTo(fTR.x, fTR.y);
    ctx.lineTo(bTR.x, bTR.y);
    ctx.lineTo(bBR.x, bBR.y);
    ctx.lineTo(fBR.x, fBR.y);
    ctx.closePath();
    ctx.fill();

    // Front face (shaded side with smooth 3D falloff to bottom-left)
    const frontGrad = ctx.createLinearGradient(fTR.x, fTR.y, fBL.x, fBL.y);
    frontGrad.addColorStop(0, cMid);
    frontGrad.addColorStop(0.45, cShade);
    frontGrad.addColorStop(1, cDeep);
    ctx.fillStyle = frontGrad;
    ctx.beginPath();
    ctx.moveTo(fTL.x, fTL.y);
    ctx.lineTo(fTR.x, fTR.y);
    ctx.lineTo(fBR.x, fBR.y);
    ctx.lineTo(fBL.x, fBL.y);
    ctx.closePath();
    ctx.fill();

    // Crisp specular edge highlight along lit bevels (fTL->fTR->bTR and fTR->fBR)
    ctx.globalAlpha = highlightAlpha;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = Math.max(0.9, contourWidth * 0.85);
    ctx.beginPath();
    ctx.moveTo(fTL.x, fTL.y);
    ctx.lineTo(fTR.x, fTR.y);
    ctx.lineTo(bTR.x, bTR.y);
    ctx.moveTo(fTR.x, fTR.y);
    ctx.lineTo(fBR.x, fBR.y);
    ctx.stroke();

    // Subtle crisp contour
    ctx.globalAlpha = contourAlpha;
    ctx.strokeStyle = contourColor;
    ctx.lineWidth = contourWidth;
    ctx.beginPath();
    ctx.moveTo(fTL.x, fTL.y);
    ctx.lineTo(fTR.x, fTR.y);
    ctx.lineTo(fBR.x, fBR.y);
    ctx.lineTo(fBL.x, fBL.y);
    ctx.closePath();
    ctx.moveTo(fTL.x, fTL.y);
    ctx.lineTo(bTL.x, bTL.y);
    ctx.lineTo(bTR.x, bTR.y);
    ctx.lineTo(bBR.x, bBR.y);
    ctx.lineTo(fBR.x, fBR.y);
    ctx.moveTo(fTR.x, fTR.y);
    ctx.lineTo(bTR.x, bTR.y);
    ctx.stroke();

    ctx.restore();
    ctx.restore();
    return true;
  }

  // ── 3. SHADED 3D CYLINDER ─────────────────────────────────────────────────
  if (s.shapeType === 'shaded-cylinder') {
    const shCenter = bilerp(0.42, 0.96);
    drawGroundShadow(shCenter.x, shCenter.y, wLen * 0.56, hLen * 0.14, quadAngle);

    const pLeftMid = bilerp(0, 0.5);
    const pRightMid = bilerp(1, 0.5);

    ctx.save();
    ctx.globalAlpha = bodyAlpha;

    // Cylindrical body with smooth left-to-right 3D highlight wrap
    const bodyGrad = ctx.createLinearGradient(pLeftMid.x, pLeftMid.y, pRightMid.x, pRightMid.y);
    bodyGrad.addColorStop(0.0, cShade);
    bodyGrad.addColorStop(0.16, cDeep);
    bodyGrad.addColorStop(0.44, cMid);
    bodyGrad.addColorStop(0.7, cLight);
    bodyGrad.addColorStop(0.83, cSpec);
    bodyGrad.addColorStop(1.0, cMid);
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    traceEllipseBilerp(0.5, 0.16, 0.5, 0.16, Math.PI, 0, true);
    traceEllipseBilerp(0.5, 0.84, 0.5, 0.16, 0, Math.PI, false);
    ctx.closePath();
    ctx.fill();

    // Top flat cap ellipse (bright, gently shaded from top-right to front-left)
    const capTR = bilerp(0.82, 0.04);
    const capBL = bilerp(0.18, 0.28);
    const capGrad = ctx.createLinearGradient(capTR.x, capTR.y, capBL.x, capBL.y);
    capGrad.addColorStop(0, cSpec);
    capGrad.addColorStop(0.55, cLight);
    capGrad.addColorStop(1, cMid);
    ctx.fillStyle = capGrad;
    ctx.beginPath();
    traceEllipseBilerp(0.5, 0.16, 0.5, 0.16, 0, Math.PI * 2, true);
    ctx.closePath();
    ctx.fill();

    // Specular rim highlight along front lip of top ellipse
    ctx.globalAlpha = highlightAlpha;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = Math.max(0.9, contourWidth * 0.85);
    ctx.beginPath();
    traceEllipseBilerp(0.5, 0.16, 0.5, 0.16, 0.12, Math.PI - 0.12, true);
    ctx.stroke();

    // Subtle crisp contour
    ctx.globalAlpha = contourAlpha;
    ctx.strokeStyle = contourColor;
    ctx.lineWidth = contourWidth;
    ctx.beginPath();
    traceEllipseBilerp(0.5, 0.16, 0.5, 0.16, 0, Math.PI * 2, true);
    const pTopL = bilerp(0, 0.16);
    const pBotL = bilerp(0, 0.84);
    const pTopR = bilerp(1, 0.16);
    const pBotR = bilerp(1, 0.84);
    ctx.moveTo(pTopL.x, pTopL.y);
    ctx.lineTo(pBotL.x, pBotL.y);
    traceEllipseBilerp(0.5, 0.84, 0.5, 0.16, Math.PI, 0, false);
    ctx.lineTo(pTopR.x, pTopR.y);
    ctx.stroke();

    ctx.restore();
    ctx.restore();
    return true;
  }

  // ── 5. SHADED 3D STUDIO FLOOR / PLATFORM ('shaded-floor') ───────────────────
  if (s.shapeType === 'shaded-floor') {
    const pBL = bilerp(0.02, 0.78);
    const pBR = bilerp(0.86, 0.78);
    const pTR = bilerp(0.98, 0.22);
    const pTL = bilerp(0.14, 0.22);
    const slabH = Math.max(4, Math.min(14, hLen * 0.22));
    const pBLb = { x: pBL.x, y: pBL.y + slabH };
    const pBRb = { x: pBR.x, y: pBR.y + slabH };
    const pTRb = { x: pTR.x, y: pTR.y + slabH };
    if (hasCustom3D) {
      const dx = s.extrudeDx ?? pTR.x - pBR.x;
      const dy = s.extrudeDy ?? pTR.y - pBR.y;
      ctx.restore();
      return drawPolyExtruded3D(ctx, [pBL, pBR, pBRb, pBLb], dx, dy, s);
    }

    const shC = bilerp(0.5, 0.92);
    drawGroundShadow(shC.x, shC.y + slabH * 0.4, wLen * 0.5, Math.max(6, slabH * 0.9), quadAngle);

    ctx.save();
    ctx.globalAlpha = bodyAlpha;
    const topG = ctx.createLinearGradient(pTL.x, pTL.y, pBR.x, pBR.y);
    topG.addColorStop(0, cSpec);
    topG.addColorStop(0.55, cLight);
    topG.addColorStop(1, cMid);
    ctx.fillStyle = topG;
    ctx.beginPath();
    ctx.moveTo(pTL.x, pTL.y);
    ctx.lineTo(pTR.x, pTR.y);
    ctx.lineTo(pBR.x, pBR.y);
    ctx.lineTo(pBL.x, pBL.y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = cShade;
    ctx.beginPath();
    ctx.moveTo(pBL.x, pBL.y);
    ctx.lineTo(pBR.x, pBR.y);
    ctx.lineTo(pBRb.x, pBRb.y);
    ctx.lineTo(pBLb.x, pBLb.y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = cDeep;
    ctx.beginPath();
    ctx.moveTo(pBR.x, pBR.y);
    ctx.lineTo(pTR.x, pTR.y);
    ctx.lineTo(pTRb.x, pTRb.y);
    ctx.lineTo(pBRb.x, pBRb.y);
    ctx.closePath();
    ctx.fill();

    ctx.globalAlpha = highlightAlpha;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = Math.max(0.9, contourWidth * 0.85);
    ctx.beginPath();
    ctx.moveTo(pBL.x, pBL.y);
    ctx.lineTo(pBR.x, pBR.y);
    ctx.lineTo(pTR.x, pTR.y);
    ctx.stroke();

    ctx.globalAlpha = contourAlpha;
    ctx.strokeStyle = contourColor;
    ctx.lineWidth = Math.max(0.8, contourWidth * 0.8);
    ctx.beginPath();
    ctx.moveTo(pTL.x, pTL.y);
    ctx.lineTo(pTR.x, pTR.y);
    ctx.lineTo(pTRb.x, pTRb.y);
    ctx.lineTo(pBRb.x, pBRb.y);
    ctx.lineTo(pBLb.x, pBLb.y);
    ctx.lineTo(pBL.x, pBL.y);
    ctx.closePath();
    ctx.moveTo(pBL.x, pBL.y);
    ctx.lineTo(pBR.x, pBR.y);
    ctx.lineTo(pTR.x, pTR.y);
    ctx.stroke();

    ctx.restore();
    ctx.restore();
    return true;
  }

  // ── 6. SHADED 3D INCLINED PLANE / WEDGE ('shaded-wedge') ──────────────────
  if (s.shapeType === 'shaded-wedge') {
    const fBL = bilerp(0.04, 0.94);
    const fBR = bilerp(0.76, 0.94);
    const fTL = bilerp(0.04, 0.28);
    const bTL = bilerp(0.28, 0.08);
    const bBR = bilerp(0.96, 0.74);
    if (hasCustom3D) {
      const dx = s.extrudeDx ?? bTL.x - fTL.x;
      const dy = s.extrudeDy ?? bTL.y - fTL.y;
      ctx.restore();
      return drawPolyExtruded3D(ctx, [fBL, fBR, fTL], dx, dy, s);
    }

    const shC = bilerp(0.5, 0.95);
    drawGroundShadow(shC.x, shC.y, wLen * 0.5, Math.max(7, hLen * 0.1), quadAngle);

    ctx.save();
    ctx.globalAlpha = bodyAlpha;
    const slopeG = ctx.createLinearGradient(bTL.x, bTL.y, fBR.x, fBR.y);
    slopeG.addColorStop(0, cSpec);
    slopeG.addColorStop(0.55, cLight);
    slopeG.addColorStop(1, cMid);
    ctx.fillStyle = slopeG;
    ctx.beginPath();
    ctx.moveTo(fTL.x, fTL.y);
    ctx.lineTo(bTL.x, bTL.y);
    ctx.lineTo(bBR.x, bBR.y);
    ctx.lineTo(fBR.x, fBR.y);
    ctx.closePath();
    ctx.fill();

    const sideG = ctx.createLinearGradient(fTL.x, fTL.y, fBR.x, fBR.y);
    sideG.addColorStop(0, cMid);
    sideG.addColorStop(0.5, cShade);
    sideG.addColorStop(1, cDeep);
    ctx.fillStyle = sideG;
    ctx.beginPath();
    ctx.moveTo(fBL.x, fBL.y);
    ctx.lineTo(fBR.x, fBR.y);
    ctx.lineTo(fTL.x, fTL.y);
    ctx.closePath();
    ctx.fill();

    ctx.globalAlpha = highlightAlpha;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = Math.max(0.9, contourWidth * 0.85);
    ctx.beginPath();
    ctx.moveTo(fTL.x, fTL.y);
    ctx.lineTo(fBR.x, fBR.y);
    ctx.stroke();

    ctx.globalAlpha = contourAlpha;
    ctx.strokeStyle = contourColor;
    ctx.lineWidth = contourWidth;
    ctx.beginPath();
    ctx.moveTo(fBL.x, fBL.y);
    ctx.lineTo(fBR.x, fBR.y);
    ctx.lineTo(bBR.x, bBR.y);
    ctx.lineTo(bTL.x, bTL.y);
    ctx.lineTo(fTL.x, fTL.y);
    ctx.closePath();
    ctx.moveTo(fTL.x, fTL.y);
    ctx.lineTo(fBR.x, fBR.y);
    ctx.stroke();

    ctx.restore();
    ctx.restore();
    return true;
  }

  // ── 7. SHADED 3D FORCE VECTOR ARROW ('shaded-arrow') ──────────────────────
  if (s.shapeType === 'shaded-arrow') {
    const p1 = bilerp(0.04, 0.34);
    const p2 = bilerp(0.66, 0.34);
    const p3 = bilerp(0.66, 0.1);
    const pTip = bilerp(0.96, 0.5);
    const p5 = bilerp(0.66, 0.9);
    const p6 = bilerp(0.66, 0.66);
    const p7 = bilerp(0.04, 0.66);

    ctx.save();
    ctx.globalAlpha = bodyAlpha * 0.25;
    ctx.translate(2, 4);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.lineTo(pTip.x, pTip.y);
    ctx.lineTo(p5.x, p5.y);
    ctx.lineTo(p6.x, p6.y);
    ctx.lineTo(p7.x, p7.y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = bodyAlpha;
    const arrG = ctx.createLinearGradient(p3.x, p3.y, p5.x, p5.y);
    arrG.addColorStop(0, cSpec);
    arrG.addColorStop(0.45, cMid);
    arrG.addColorStop(1, cDeep);
    ctx.fillStyle = arrG;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.lineTo(pTip.x, pTip.y);
    ctx.lineTo(p5.x, p5.y);
    ctx.lineTo(p6.x, p6.y);
    ctx.lineTo(p7.x, p7.y);
    ctx.closePath();
    ctx.fill();

    ctx.globalAlpha = contourAlpha;
    ctx.strokeStyle = contourColor;
    ctx.lineWidth = Math.max(0.9, contourWidth * 0.9);
    ctx.stroke();

    ctx.restore();
    ctx.restore();
    return true;
  }

  // ── 4. SHADED 3D PYRAMID ──────────────────────────────────────────────────
  const pApex = bilerp(0.5, 0);
  const pLeft = bilerp(0, 0.76);
  const pFront = bilerp(0.5, 1.0);
  const pRight = bilerp(1.0, 0.76);

  const shCenter = bilerp(0.38, 0.94);
  drawGroundShadow(shCenter.x, shCenter.y, wLen * 0.54, hLen * 0.14, quadAngle);

  ctx.save();
  ctx.globalAlpha = bodyAlpha;

  // Left face (in shadow — rich 3D depth)
  const leftGrad = ctx.createLinearGradient(pApex.x, pApex.y, pLeft.x, pFront.y);
  leftGrad.addColorStop(0, cMid);
  leftGrad.addColorStop(0.42, cShade);
  leftGrad.addColorStop(1, cDeep);
  ctx.fillStyle = leftGrad;
  ctx.beginPath();
  ctx.moveTo(pApex.x, pApex.y);
  ctx.lineTo(pLeft.x, pLeft.y);
  ctx.lineTo(pFront.x, pFront.y);
  ctx.closePath();
  ctx.fill();

  // Right face (bright — catches direct top-right light)
  const rightGrad = ctx.createLinearGradient(pApex.x, pApex.y, pRight.x, pFront.y);
  rightGrad.addColorStop(0, cSpec);
  rightGrad.addColorStop(0.45, cLight);
  rightGrad.addColorStop(1, cMid);
  ctx.fillStyle = rightGrad;
  ctx.beginPath();
  ctx.moveTo(pApex.x, pApex.y);
  ctx.lineTo(pFront.x, pFront.y);
  ctx.lineTo(pRight.x, pRight.y);
  ctx.closePath();
  ctx.fill();

  // Crisp highlight along front central ridge (pApex -> pFront)
  ctx.globalAlpha = highlightAlpha;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.68)';
  ctx.lineWidth = Math.max(0.9, contourWidth * 0.85);
  ctx.beginPath();
  ctx.moveTo(pApex.x, pApex.y);
  ctx.lineTo(pFront.x, pFront.y);
  ctx.stroke();

  // Subtle crisp contour
  ctx.globalAlpha = contourAlpha;
  ctx.strokeStyle = contourColor;
  ctx.lineWidth = contourWidth;
  ctx.beginPath();
  ctx.moveTo(pApex.x, pApex.y);
  ctx.lineTo(pLeft.x, pLeft.y);
  ctx.lineTo(pFront.x, pFront.y);
  ctx.lineTo(pRight.x, pRight.y);
  ctx.closePath();
  ctx.moveTo(pApex.x, pApex.y);
  ctx.lineTo(pFront.x, pFront.y);
  ctx.stroke();

  ctx.restore();
  ctx.restore();
  return true;
}

/** Backwards-compatible alias for shaded sphere rendering. */
export function drawShadedSphereStroke(
  ctx: CanvasRenderingContext2D,
  s: StrokeObject
): boolean {
  return drawShaded3DShapeStroke(ctx, s);
}










