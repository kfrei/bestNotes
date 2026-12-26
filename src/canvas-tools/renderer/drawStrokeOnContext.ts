import type { StrokeObject } from "../../types/note";
import {
  computeResistorOrSpringPoints,
  drawShaded3DShapeStroke,
  ensureWaveBezierPoints,
  getCubicSegmentControlPoints,
  distance,
  isFreehandLoopClosed,
} from "../../utils/geometryAndAlgorithms";
import { drawStickmanStroke } from "../../data/stickFiguresSvg";
import { drawStickman3DStroke } from "../../data/stickFigures3D";
import { hasExtrude3D, drawExtruded3DStroke } from "../../utils/extrude3DRenderer";

export interface GravityStrokeOverlayState {
  hiddenStrokeIds: Set<string>;
  offsets: Map<string, { dx: number; dy: number; dAngle?: number; pivotX?: number; pivotY?: number }>;
  v0FlashIntensity: number;
  v0FlashArrowIds: Set<string>;
}

const EMPTY_GRAVITY_OVERLAY: GravityStrokeOverlayState = {
  hiddenStrokeIds: new Set(),
  offsets: new Map(),
  v0FlashIntensity: 0,
  v0FlashArrowIds: new Set(),
};

/**
 * Pure 2D Canvas stroke & shape renderer (extracted from App.tsx for zero-duplication maintainability).
 */
export function renderStrokeOnContext(
  ctx: CanvasRenderingContext2D,
  s: StrokeObject,
  isSelected = false,
  gravityOverlay: GravityStrokeOverlayState = EMPTY_GRAVITY_OVERLAY,
  pageStrokes: StrokeObject[] = []
): void {
  if (s.points.length === 0) return;
  if (gravityOverlay.hiddenStrokeIds.has(s.id)) return;
  ctx.save();
  const gOff = gravityOverlay.offsets.get(s.id);
  if (
    gOff &&
    (gOff.dx !== 0 || gOff.dy !== 0 || (gOff.dAngle && Math.abs(gOff.dAngle) > 1e-4))
  ) {
    if (
      gOff.dAngle &&
      Math.abs(gOff.dAngle) > 1e-4 &&
      gOff.pivotX !== undefined &&
      gOff.pivotY !== undefined
    ) {
      ctx.translate(gOff.pivotX + gOff.dx, gOff.pivotY + gOff.dy);
      ctx.rotate(gOff.dAngle);
      ctx.translate(-gOff.pivotX, -gOff.pivotY);
    } else {
      ctx.translate(gOff.dx, gOff.dy);
    }
  }

  const isBulbInternalFilamentOrLead =
    s.shapeType === 'bulb' &&
    (s.id.includes('-bulb-coil') ||
      s.id.includes('-bulb-lead-') ||
      s.id.includes('-bulb-fil'));

  if (s.tool === 'highlighter') {
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = s.opacity ?? 0.42;
  } else {
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = isBulbInternalFilamentOrLead ? 0.9 : s.opacity ?? 1;
  }

  ctx.strokeStyle =
    s.shapeType === 'fan' && s.points.length === 2
      ? '#111827'
      : isBulbInternalFilamentOrLead
      ? s.color || '#334155'
      : s.color;
  const isLegacyStencilWidth =
    (s.shapeType === 'bulb' ||
      s.shapeType === 'battery' ||
      s.shapeType === 'voltage-source' ||
      s.shapeType === 'resistor' ||
      s.shapeType === 'switch' ||
      s.shapeType === 'switch-knob' ||
      s.shapeType === 'fan' ||
      s.shapeType === 'fan-blade' ||
      s.shapeType === 'fan-hub' ||
      s.shapeType === 'ammeter' ||
      s.shapeType === 'ammeter-needle' ||
      s.shapeType === 'ammeter-label' ||
      s.shapeType === 'voltmeter' ||
      s.shapeType === 'voltmeter-needle' ||
      s.shapeType === 'voltmeter-label' ||
      s.shapeType === 'incline-wedge' ||
      s.shapeType === 'incline-block' ||
      s.shapeType === 'wave-axis-x' ||
      s.shapeType === 'wave-axis-y' ||
      s.shapeType === 'wave-guide-top' ||
      s.shapeType === 'wave-guide-bottom') &&
    s.width > 2.05 &&
    s.width <= 2.85;
  const effectiveLineWidth = isLegacyStencilWidth
    ? 2.0
    : s.shapeType === 'switch-blade' && s.width > 3.0 && s.width <= 3.5
    ? 2.2
    : s.shapeType === 'voltage-source' && s.width > 3.5 && s.width <= 3.9
    ? 2.6
    : s.width;
  ctx.lineWidth = effectiveLineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (isSelected) {
    ctx.shadowColor = 'rgba(0, 102, 255, 0.32)';
    ctx.shadowBlur = 4;
  }
  const v0ArrowFlash =
    gravityOverlay.v0FlashIntensity > 0.02 && gravityOverlay.v0FlashArrowIds.has(s.id)
      ? gravityOverlay.v0FlashIntensity
      : 0;
  if (v0ArrowFlash > 0) {
    ctx.shadowColor = `rgba(37, 99, 235, ${(0.92 * v0ArrowFlash).toFixed(2)})`;
    ctx.shadowBlur = 14 * v0ArrowFlash;
    if (v0ArrowFlash > 0.35) {
      ctx.strokeStyle = '#2563eb';
    }
  }

  if (s.lineStyle === 'dashed') {
    ctx.setLineDash([effectiveLineWidth * 3.2, effectiveLineWidth * 2.2]);
  } else if (s.lineStyle === 'dotted') {
    ctx.setLineDash([effectiveLineWidth * 0.8, effectiveLineWidth * 2.2]);
  } else {
    ctx.setLineDash([]);
  }

  // 0a. Red Spring Pointer Needle ('spring-pointer')
  if (s.shapeType === 'spring-pointer' && s.points.length >= 2) {
    const p0 = s.points[0];
    const p1 = s.points[s.points.length - 1];
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const ang = Math.atan2(dy, dx);
    const ptrColor = s.color || '#dc2626';
    ctx.strokeStyle = ptrColor;
    ctx.fillStyle = ptrColor;
    ctx.lineWidth = s.width || 2.0;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([]);

    // Small mounting ring at p0 (where it clips onto the spring)
    ctx.beginPath();
    ctx.arc(p0.x, p0.y, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Pointer shaft + V-arrowhead at p1
    const headLen = 9.5;
    const spread = 0.52;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.moveTo(p1.x - headLen * Math.cos(ang - spread), p1.y - headLen * Math.sin(ang - spread));
    ctx.lineTo(p1.x, p1.y);
    ctx.lineTo(p1.x - headLen * Math.cos(ang + spread), p1.y - headLen * Math.sin(ang + spread));
    ctx.stroke();
    ctx.restore();
    return;
  }

  // 0. 3D Geometric Shapes ('cuboid' = Cuboid/Cube, 'cylinder' = 3D Cylinder, 'sphere' = 3D Sphere, 'pyramid' = 3D Pyramid)
  //    Uses bilinear interpolation on the 4 bounding quad corners s.points[0..3] so 360° rotation,
  //    proportional corner scaling, and independent width/height stretching (turning cuboid <-> cube) all work natively!
  if (
    (s.shapeType === 'cuboid' ||
      s.shapeType === 'cylinder' ||
      s.shapeType === 'sphere' ||
      s.shapeType === 'pyramid' ||
      s.shapeType === 'pulley' ||
      s.shapeType === 'hooked-weight') &&
    s.points.length >= 4
  ) {
    const [q0, q1, q2, q3] = s.points;
    const bilerp = (u: number, v: number) => ({
      x: (1 - u) * (1 - v) * q0.x + u * (1 - v) * q1.x + u * v * q2.x + (1 - u) * v * q3.x,
      y: (1 - u) * (1 - v) * q0.y + u * (1 - v) * q1.y + u * v * q2.y + (1 - u) * v * q3.y,
    });
    const isFilled3D = Boolean(s.fillStyle && s.fillStyle !== 'none');
    const shadeColor = s.color || s.fillColor || '#2563eb';
    const fillTrans3D = s.fillTransparency ?? 90;
    const alphaScale3D =
      Math.max(0.05, Math.min(0.95, (100 - fillTrans3D) / 100)) / 0.24;

    const traceEllipseBilerp = (
      uc: number,
      vc: number,
      ru: number,
      rv: number,
      startAng = 0,
      endAng = Math.PI * 2,
      moveToFirst = true
    ) => {
      const steps = 48;
      for (let i = 0; i <= steps; i++) {
        const ang = startAng + ((endAng - startAng) * i) / steps;
        const pt = bilerp(uc + ru * Math.cos(ang), vc + rv * Math.sin(ang));
        if (i === 0 && moveToFirst) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
    };

    if (s.shapeType === 'pulley') {
      const center = bilerp(0.5, 0.5);
      const edgePt = bilerp(0.98, 0.5);
      const rPx = Math.max(8, Math.hypot(edgePt.x - center.x, edgePt.y - center.y));
      if (isFilled3D) {
        ctx.save();
        ctx.fillStyle = s.fillColor || shadeColor;
        ctx.globalAlpha = Math.min(0.85, 0.22 * alphaScale3D);
        ctx.beginPath();
        traceEllipseBilerp(0.5, 0.5, 0.48, 0.48);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      // Outer pulley wheel circle
      ctx.beginPath();
      traceEllipseBilerp(0.5, 0.5, 0.48, 0.48);
      ctx.closePath();
      ctx.stroke();
      // Center axle dot
      ctx.save();
      ctx.fillStyle = s.color || '#111827';
      ctx.beginPath();
      ctx.arc(center.x, center.y, Math.max(2.6, Math.min(5.5, rPx * 0.14)), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.restore();
      return;
    }

    if (s.shapeType === 'hooked-weight') {
      const bTL = bilerp(0.10, 0.20);
      const bTR = bilerp(0.90, 0.20);
      const bBR = bilerp(0.90, 0.80);
      const bBL = bilerp(0.10, 0.80);

      ctx.save();
      ctx.fillStyle = isFilled3D ? s.fillColor || '#94a3b8' : '#cbd5e1';
      ctx.globalAlpha = isFilled3D ? Math.min(0.92, 0.30 * alphaScale3D) : 0.65;
      ctx.beginPath();
      ctx.moveTo(bTL.x, bTL.y);
      ctx.lineTo(bTR.x, bTR.y);
      ctx.lineTo(bBR.x, bBR.y);
      ctx.lineTo(bBL.x, bBL.y);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      const topStemBot = bilerp(0.5, 0.20);
      const topStemTop = bilerp(0.5, 0.13);
      const botStemTop = bilerp(0.5, 0.80);
      const botStemBot = bilerp(0.5, 0.87);

      ctx.beginPath();
      // Weight rectangular body
      ctx.moveTo(bTL.x, bTL.y);
      ctx.lineTo(bTR.x, bTR.y);
      ctx.lineTo(bBR.x, bBR.y);
      ctx.lineTo(bBL.x, bBL.y);
      ctx.closePath();
      // Top hook (τσιγκελάκι πάνω)
      ctx.moveTo(topStemBot.x, topStemBot.y);
      ctx.lineTo(topStemTop.x, topStemTop.y);
      traceEllipseBilerp(0.5, 0.068, 0.19, 0.064, Math.PI * 0.5, Math.PI * 2.15, true);
      // Bottom hook (τσιγκελάκι κάτω)
      ctx.moveTo(botStemTop.x, botStemTop.y);
      ctx.lineTo(botStemBot.x, botStemBot.y);
      traceEllipseBilerp(0.5, 0.932, 0.19, 0.064, -Math.PI * 0.5, Math.PI * 1.15, true);
      ctx.stroke();

      // Crisp mass label ("0,1 kg" -> W = m·10 = 1 N) inside the weight body
      const bodyCenter = bilerp(0.5, 0.5);
      const bodyW = Math.hypot(bTR.x - bTL.x, bTR.y - bTL.y);
      const bodyH = Math.hypot(bBL.x - bTL.x, bBL.y - bTL.y);
      if (bodyW >= 11 && bodyH >= 12) {
        const rotAng = Math.atan2(bTR.y - bTL.y, bTR.x - bTL.x);
        ctx.save();
        ctx.translate(bodyCenter.x, bodyCenter.y);
        ctx.rotate(rotAng);
        ctx.fillStyle = s.color || '#0f172a';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (bodyW >= 28 || bodyH < 18) {
          const fSz = Math.max(7, Math.min(10.5, Math.min(bodyW * 0.28, bodyH * 0.45)));
          ctx.font = `800 ${fSz.toFixed(1)}px system-ui, -apple-system, sans-serif`;
          ctx.fillText('0,1 kg', 0, 0.5);
        } else {
          const fSz = Math.max(6.8, Math.min(9.5, Math.min(bodyW * 0.48, bodyH * 0.34)));
          ctx.font = `800 ${fSz.toFixed(1)}px system-ui, -apple-system, sans-serif`;
          ctx.fillText('0,1', 0, -fSz * 0.48);
          ctx.font = `700 ${(fSz * 0.88).toFixed(1)}px system-ui, -apple-system, sans-serif`;
          ctx.fillText('kg', 0, fSz * 0.52);
        }
        ctx.restore();
      }

      ctx.restore();
      return;
    }

    if (s.shapeType === 'cuboid') {
      // 3D Cuboid / Cube matching textbook -90° orientation (Front face + Top slanted face + Right slanted face):
      // Front face: u in [0..0.78], v in [0.26..1.0]
      // Top slanted face: (0, 0.26) -> (0.22, 0) -> (1.0, 0) -> (0.78, 0.26)
      // Right slanted face: (0.78, 0.26) -> (1.0, 0) -> (1.0, 0.74) -> (0.78, 1.0)
      const fTL = bilerp(0, 0.26);
      const fTR = bilerp(0.78, 0.26);
      const fBR = bilerp(0.78, 1.0);
      const fBL = bilerp(0, 1.0);
      const bTL = bilerp(0.22, 0);
      const bTR = bilerp(1.0, 0);
      const bBR = bilerp(1.0, 0.74);

      if (isFilled3D) {
        // Front face fill
        ctx.save();
        ctx.fillStyle = shadeColor;
        ctx.globalAlpha = Math.min(0.92, 0.22 * alphaScale3D);
        ctx.beginPath();
        ctx.moveTo(fTL.x, fTL.y);
        ctx.lineTo(fTR.x, fTR.y);
        ctx.lineTo(fBR.x, fBR.y);
        ctx.lineTo(fBL.x, fBL.y);
        ctx.closePath();
        ctx.fill();

        // Top 3D face fill (lighter shade)
        ctx.globalAlpha = Math.min(0.92, 0.16 * alphaScale3D);
        ctx.beginPath();
        ctx.moveTo(fTL.x, fTL.y);
        ctx.lineTo(bTL.x, bTL.y);
        ctx.lineTo(bTR.x, bTR.y);
        ctx.lineTo(fTR.x, fTR.y);
        ctx.closePath();
        ctx.fill();

        // Right 3D face fill (deeper shade)
        ctx.globalAlpha = Math.min(0.92, 0.36 * alphaScale3D);
        ctx.beginPath();
        ctx.moveTo(fTR.x, fTR.y);
        ctx.lineTo(bTR.x, bTR.y);
        ctx.lineTo(bBR.x, bBR.y);
        ctx.lineTo(fBR.x, fBR.y);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      ctx.beginPath();
      // Front rectangle
      ctx.moveTo(fTL.x, fTL.y);
      ctx.lineTo(fTR.x, fTR.y);
      ctx.lineTo(fBR.x, fBR.y);
      ctx.lineTo(fBL.x, fBL.y);
      ctx.closePath();
      // Top slanted face edges
      ctx.moveTo(fTL.x, fTL.y);
      ctx.lineTo(bTL.x, bTL.y);
      ctx.lineTo(bTR.x, bTR.y);
      ctx.lineTo(fTR.x, fTR.y);
      // Right slanted face edges
      ctx.moveTo(bTR.x, bTR.y);
      ctx.lineTo(bBR.x, bBR.y);
      ctx.lineTo(fBR.x, fBR.y);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (s.shapeType === 'cylinder') {
      // 3D Vertical Cylinder matching screenshot:
      // Top ellipse at v=0.14 (rv=0.14), bottom ellipse at v=0.86 (rv=0.14), vertical walls at u=0 and u=1
      const topLeft = bilerp(0, 0.14);
      const topRight = bilerp(1, 0.14);
      const botLeft = bilerp(0, 0.86);
      const botRight = bilerp(1, 0.86);

      if (isFilled3D) {
        ctx.save();
        ctx.fillStyle = shadeColor;
        // Cylinder body fill
        ctx.globalAlpha = Math.min(0.92, 0.22 * alphaScale3D);
        ctx.beginPath();
        traceEllipseBilerp(0.5, 0.14, 0.5, 0.14, Math.PI, Math.PI * 2, true);
        ctx.lineTo(botRight.x, botRight.y);
        traceEllipseBilerp(0.5, 0.86, 0.5, 0.14, 0, Math.PI, false);
        ctx.lineTo(topLeft.x, topLeft.y);
        ctx.closePath();
        ctx.fill();

        // Top cap ellipse fill (slightly deeper shade for 3D depth)
        ctx.globalAlpha = Math.min(0.92, 0.36 * alphaScale3D);
        ctx.beginPath();
        traceEllipseBilerp(0.5, 0.14, 0.5, 0.14, 0, Math.PI * 2, true);
        ctx.closePath();
        ctx.fill();

        // Bottom cap ellipse subtle fill
        ctx.globalAlpha = Math.min(0.92, 0.28 * alphaScale3D);
        ctx.beginPath();
        traceEllipseBilerp(0.5, 0.86, 0.5, 0.14, 0, Math.PI * 2, true);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      ctx.beginPath();
      // Top full ellipse
      traceEllipseBilerp(0.5, 0.14, 0.5, 0.14, 0, Math.PI * 2, true);
      // Bottom full ellipse
      traceEllipseBilerp(0.5, 0.86, 0.5, 0.14, 0, Math.PI * 2, true);
      // Left vertical wall
      ctx.moveTo(topLeft.x, topLeft.y);
      ctx.lineTo(botLeft.x, botLeft.y);
      // Right vertical wall
      ctx.moveTo(topRight.x, topRight.y);
      ctx.lineTo(botRight.x, botRight.y);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (s.shapeType === 'sphere') {
      // 3D Sphere matching screenshot:
      // Outer circle/ellipse (uc=0.5, vc=0.5, ru=0.5, rv=0.5) + curved front equatorial belt arc
      if (isFilled3D) {
        ctx.save();
        ctx.fillStyle = shadeColor;
        ctx.globalAlpha = Math.min(0.92, 0.24 * alphaScale3D);
        ctx.beginPath();
        traceEllipseBilerp(0.5, 0.5, 0.5, 0.5, 0, Math.PI * 2, true);
        ctx.closePath();
        ctx.fill();

        // Lower hemisphere extra 3D shading below the equatorial belt
        ctx.globalAlpha = Math.min(0.92, 0.14 * alphaScale3D);
        ctx.beginPath();
        traceEllipseBilerp(0.5, 0.5, 0.5, 0.18, 0, Math.PI, true);
        traceEllipseBilerp(0.5, 0.5, 0.5, 0.5, Math.PI, 0, false);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      ctx.beginPath();
      // Outer sphere perimeter
      traceEllipseBilerp(0.5, 0.5, 0.5, 0.5, 0, Math.PI * 2, true);
      // Curved 3D front equatorial belt (from left equator (0, 0.5) curving down through (0.5, 0.68) to right equator (1, 0.5))
      traceEllipseBilerp(0.5, 0.5, 0.5, 0.18, 0, Math.PI, true);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (s.shapeType === 'pyramid') {
      // 3D Pyramid matching screenshot:
      // Apex at (0.5, 0), Left base corner at (0, 0.76), Front-bottom vertex at (0.5, 1.0), Right base corner at (1.0, 0.76)
      const pApex = bilerp(0.5, 0);
      const pLeft = bilerp(0, 0.76);
      const pFront = bilerp(0.5, 1.0);
      const pRight = bilerp(1.0, 0.76);

      if (isFilled3D) {
        ctx.save();
        ctx.fillStyle = shadeColor;
        // Left triangular face
        ctx.globalAlpha = Math.min(0.92, 0.22 * alphaScale3D);
        ctx.beginPath();
        ctx.moveTo(pApex.x, pApex.y);
        ctx.lineTo(pLeft.x, pLeft.y);
        ctx.lineTo(pFront.x, pFront.y);
        ctx.closePath();
        ctx.fill();

        // Right triangular face (slightly darker for 3D depth)
        ctx.globalAlpha = Math.min(0.92, 0.38 * alphaScale3D);
        ctx.beginPath();
        ctx.moveTo(pApex.x, pApex.y);
        ctx.lineTo(pFront.x, pFront.y);
        ctx.lineTo(pRight.x, pRight.y);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      ctx.beginPath();
      // Outer pyramid boundary
      ctx.moveTo(pApex.x, pApex.y);
      ctx.lineTo(pLeft.x, pLeft.y);
      ctx.lineTo(pFront.x, pFront.y);
      ctx.lineTo(pRight.x, pRight.y);
      ctx.closePath();
      // Central front ridge
      ctx.moveTo(pApex.x, pApex.y);
      ctx.lineTo(pFront.x, pFront.y);
      ctx.stroke();
      ctx.restore();
      return;
    }
  }

  // 0b. Physics Resistor ('resistor' with 10 zig-zag vertices) & Helical Spring ('spring' with 9 coils / σπείρες)
  if ((s.shapeType === 'resistor' || s.shapeType === 'spring') && s.points.length >= 4) {
    const polyPts = computeResistorOrSpringPoints(s.shapeType, s.points);
    if (polyPts.length > 0) {
      ctx.beginPath();
      ctx.moveTo(polyPts[0].x, polyPts[0].y);
      for (let i = 1; i < polyPts.length; i++) {
        ctx.lineTo(polyPts[i].x, polyPts[i].y);
      }
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // 0c. Battery '+' and '-' signs: if an existing battery has its 2-point '+' or '-' stroke centered at the wire line (cy),
  // automatically render it higher up (above the side horizontal wire leads) so it never collides with wires or electrons!
  if (s.shapeType === 'battery' && s.points.length === 2) {
    const sMidX = (s.points[0].x + s.points[1].x) / 2;
    const sMidY = (s.points[0].y + s.points[1].y) / 2;
    const siblingBody = pageStrokes.find((b) => {
      if (b.shapeType !== 'battery' || b.points.length < 6) return false;
      let bMinX = Infinity,
        bMaxX = -Infinity,
        bMinY = Infinity,
        bMaxY = -Infinity;
      for (const bp of b.points) {
        if (bp.x < bMinX) bMinX = bp.x;
        if (bp.x > bMaxX) bMaxX = bp.x;
        if (bp.y < bMinY) bMinY = bp.y;
        if (bp.y > bMaxY) bMaxY = bp.y;
      }
      return (
        sMidX >= bMinX - 40 &&
        sMidX <= bMaxX + 40 &&
        sMidY >= bMinY - 30 &&
        sMidY <= bMaxY + 30
      );
    });
    if (siblingBody) {
      let minBy = Infinity;
      let maxBy = -Infinity;
      for (const bp of siblingBody.points) {
        if (bp.y < minBy) minBy = bp.y;
        if (bp.y > maxBy) maxBy = bp.y;
      }
      const bodyH = Math.max(12, maxBy - minBy);
      const bodyCy = (minBy + maxBy) / 2;
      const midY = (s.points[0].y + s.points[1].y) / 2;
      const dy =
        Math.abs(midY - bodyCy) <= bodyH * 0.16
          ? minBy + bodyH * 0.22 - midY
          : 0;
      ctx.beginPath();
      ctx.moveTo(s.points[0].x, s.points[0].y + dy);
      ctx.lineTo(s.points[1].x, s.points[1].y + dy);
      ctx.stroke();
      ctx.restore();
      return;
    }
  }

  // 0b2. Studio-Shaded 3D Shapes ('shaded-sphere', 'shaded-cuboid', 'shaded-cylinder', 'shaded-pyramid')
  if (
    (s.shapeType === 'shaded-sphere' ||
      s.shapeType === 'shaded-cuboid' ||
      s.shapeType === 'shaded-cylinder' ||
      s.shapeType === 'shaded-pyramid' ||
      s.shapeType === 'shaded-floor' ||
      s.shapeType === 'shaded-wedge' ||
      s.shapeType === 'shaded-arrow') &&
    s.points.length >= 4
  ) {
    if (drawShaded3DShapeStroke(ctx, s)) {
      ctx.restore();
      return;
    }
  }

  // 0b3. Articulated Poseable Stickman ('stickman' & 'stickman-3d' — 11 draggable skeleton joint nodes!)
  if (s.shapeType === 'stickman' && s.points.length >= 11) {
    if (drawStickmanStroke(ctx, s)) {
      ctx.restore();
      return;
    }
  }
  if (s.shapeType === 'stickman-3d' && s.points.length >= 11) {
    if (drawStickman3DStroke(ctx, s)) {
      ctx.restore();
      return;
    }
  }

  // 0b4. Mini-Blender 2.5D/3D Extruded Shapes (any 2D polygon/circle/triangle extruded to 3D)
  if (hasExtrude3D(s)) {
    if (drawExtruded3DStroke(ctx, s)) {
      ctx.restore();
      return;
    }
  }

  // 0c. Title Box ('title-box'): slightly rounded corners + realistic darker multi-layer gradient drop shadow strictly outside the frame!
  if (s.shapeType === 'title-box' && s.points.length >= 4) {
    const [q0, q1, q2, q3] = s.points;
    const wDx = q1.x - q0.x;
    const wDy = q1.y - q0.y;
    const hDx = q3.x - q0.x;
    const hDy = q3.y - q0.y;
    const wLen = Math.hypot(wDx, wDy);
    const hLen = Math.hypot(hDx, hDy);
    if (wLen > 2 && hLen > 2) {
      const ux = wDx / wLen;
      const uy = wDy / wLen;
      const vx = hDx / hLen;
      const vy = hDy / hLen;
      const rCorner = Math.max(3.5, Math.min(7.5, Math.min(wLen, hLen) * 0.1));

      const traceRoundedQuad = (
        c0: { x: number; y: number },
        c1: { x: number; y: number },
        c2: { x: number; y: number },
        c3: { x: number; y: number },
        rad: number
      ) => {
        const corners = [c0, c1, c2, c3];
        ctx.moveTo((c3.x + c0.x) * 0.5, (c3.y + c0.y) * 0.5);
        for (let ci = 0; ci < 4; ci++) {
          const prevC = corners[(ci + 3) % 4];
          const curC = corners[ci];
          const nextC = corners[(ci + 1) % 4];
          const lenA = Math.hypot(curC.x - prevC.x, curC.y - prevC.y);
          const lenB = Math.hypot(nextC.x - curC.x, nextC.y - curC.y);
          const effR = Math.max(0, Math.min(rad, lenA * 0.46, lenB * 0.46));
          ctx.arcTo(curC.x, curC.y, (curC.x + nextC.x) * 0.5, (curC.y + nextC.y) * 0.5, effR);
        }
        ctx.closePath();
      };

      // 1. Exterior-only clip ('evenodd') so the rich gradient shadow NEVER bleeds into the transparent interior!
      const bMinX = Math.min(q0.x, q1.x, q2.x, q3.x);
      const bMaxX = Math.max(q0.x, q1.x, q2.x, q3.x);
      const bMinY = Math.min(q0.y, q1.y, q2.y, q3.y);
      const bMaxY = Math.max(q0.y, q1.y, q2.y, q3.y);
      const shadowScale = Math.max(0.62, Math.min(1.18, Math.min(wLen, hLen) / 74));
      const baseAlpha = s.opacity ?? 1;

      ctx.save();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.rect(bMinX - 52, bMinY - 52, bMaxX - bMinX + 104, bMaxY - bMinY + 104);
      traceRoundedQuad(q0, q1, q2, q3, rCorner);
      ctx.clip('evenodd');

      const grad = ctx.createLinearGradient(bMinX, bMinY, bMaxX + 14, bMaxY + 14);
      grad.addColorStop(0, '#1e293b');
      grad.addColorStop(0.55, '#0f172a');
      grad.addColorStop(1, '#020617');
      ctx.fillStyle = grad;

      const SHADOW_STEPS = 6;
      for (let step = 0; step < SHADOW_STEPS; step++) {
        const u = step / (SHADOW_STEPS - 1);
        const shiftX = (1.1 + u * 9.6) * shadowScale;
        const shiftY = (1.3 + u * 10.2) * shadowScale;
        const leadInset = (1.6 + u * 2.2) * shadowScale;
        const feather = u * 2.4 * shadowScale;

        const s0 = {
          x: q0.x + shiftX + ux * leadInset + vx * leadInset,
          y: q0.y + shiftY + uy * leadInset + vy * leadInset,
        };
        const s1 = {
          x: q1.x + shiftX + ux * feather + vx * leadInset,
          y: q1.y + shiftY + uy * feather + vy * leadInset,
        };
        const s2 = {
          x: q2.x + shiftX + ux * feather + vx * feather,
          y: q2.y + shiftY + uy * feather + vy * feather,
        };
        const s3 = {
          x: q3.x + shiftX + ux * leadInset + vx * feather,
          y: q3.y + shiftY + uy * leadInset + vy * feather,
        };

        const layerAlpha = (0.138 * Math.pow(1 - u, 0.55) + 0.03) * baseAlpha;
        ctx.globalAlpha = layerAlpha;
        ctx.beginPath();
        traceRoundedQuad(s0, s1, s2, s3, rCorner + feather * 0.85 + 1.2);
        ctx.fill();
      }
      ctx.restore();

  // Helper: vertical dark-to-light fill gradient with alpha modulation
  // (0% = flat baseColor, 100% = rich deep-dark opaque top -> crystal-clear pale/transparent bottom)
  const resolveStrokeFillStyle = (
    pts: Array<{ x: number; y: number }>,
    baseHex: string,
    gradPct: number | undefined,
    baseAlpha: number
  ): { fill: string | CanvasGradient; useStopAlpha: boolean } => {
    const gPct = typeof gradPct === 'number' ? Math.max(0, Math.min(100, gradPct)) : 0;
    if (gPct <= 0 || pts.length === 0) return { fill: baseHex, useStopAlpha: false };
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < pts.length; i++) {
      const py = pts[i].y;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
    if (!Number.isFinite(minY) || !Number.isFinite(maxY) || maxY - minY < 1) {
      return { fill: baseHex, useStopAlpha: false };
    }
    const hex = (baseHex || '#2563eb').trim().replace('#', '');
    let r = 37, g = 99, b = 235;
    if (hex.length === 3) {
      r = parseInt(hex[0] + hex[0], 16) || 0;
      g = parseInt(hex[1] + hex[1], 16) || 0;
      b = parseInt(hex[2] + hex[2], 16) || 0;
    } else if (hex.length >= 6) {
      r = parseInt(hex.slice(0, 2), 16) || 0;
      g = parseInt(hex.slice(2, 4), 16) || 0;
      b = parseInt(hex.slice(4, 6), 16) || 0;
    }
    const k = gPct / 100;
    const darkMul = 1 - 0.65 * k;
    const lightMix = 0.92 * k;
    const topR = Math.round(r * darkMul);
    const topG = Math.round(g * darkMul);
    const topB = Math.round(b * darkMul);
    const botR = Math.round(r + (255 - r) * lightMix);
    const botG = Math.round(g + (255 - g) * lightMix);
    const botB = Math.round(b + (255 - b) * lightMix);
    const topAlpha = Math.min(0.98, baseAlpha + (1 - baseAlpha) * 0.62 * k);
    const midAlpha = Math.min(0.98, baseAlpha * (1 + 0.12 * k));
    const botAlpha = Math.max(0.01, baseAlpha * (1 - 0.94 * k));
    const grad = ctx.createLinearGradient(0, minY, 0, maxY);
    grad.addColorStop(0, `rgba(${topR}, ${topG}, ${topB}, ${topAlpha.toFixed(3)})`);
    grad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, ${midAlpha.toFixed(3)})`);
    grad.addColorStop(1, `rgba(${botR}, ${botG}, ${botB}, ${botAlpha.toFixed(3)})`);
    return { fill: grad, useStopAlpha: true };
  };

      // 2. Optional interior fill (transparent by default; fills cleanly if user toggles 'Γεμάτο' F/Φ)
      ctx.beginPath();
      traceRoundedQuad(q0, q1, q2, q3, rCorner);
      if (s.fillStyle && s.fillStyle !== 'none') {
        const fillTrans = s.fillTransparency ?? 90;
        const baseFillA =
          fillTrans === 0 ? 0.94 : Math.max(0.05, Math.min(0.95, (100 - fillTrans) / 100));
        const resolved = resolveStrokeFillStyle(
          [q0, q1, q2, q3],
          s.fillColor || s.color || '#2563eb',
          s.fillGradient,
          baseFillA
        );
        ctx.save();
        ctx.fillStyle = resolved.fill;
        ctx.globalAlpha = resolved.useStopAlpha ? baseAlpha : baseFillA * baseAlpha;
        ctx.fill();
        ctx.restore();
      }

      // 3. Crisp slightly-rounded frame outline
      ctx.stroke();
      ctx.restore();
      return;
    }
  }

  // Mathematical Implies (`⇒`) & If-And-Only-If (`⇔`): crisp double parallel bars + exact-intersection open chevron(s)
  if ((s.shapeType === 'implies' || s.shapeType === 'iff') && s.points.length >= 2) {
    const p0 = s.points[0];
    const p1 = s.points[s.points.length - 1];
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const len = Math.hypot(dx, dy);
    if (len >= 1) {
      const ux = dx / len;
      const uy = dy / len;
      const nx = -uy;
      const ny = ux;
      const halfGap = Math.max(3.0, s.width * 1.35);
      const wingSpread = halfGap * 2.25;
      const chevronBack = Math.min(len * 0.42, Math.max(8.5, halfGap * 2.55));
      const barInset = chevronBack * (halfGap / wingSpread);
      const hasStartHead = Boolean(s.shapeType === 'iff' || s.arrowStart);
      const hasEndHead = Boolean(s.shapeType === 'implies' || s.shapeType === 'iff' || s.arrowEnd);
      const startOff = hasStartHead ? barInset : 0;
      const endOff = hasEndHead ? barInset : 0;

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (startOff + endOff < len) {
        ctx.beginPath();
        ctx.moveTo(p0.x + ux * startOff + nx * halfGap, p0.y + uy * startOff + ny * halfGap);
        ctx.lineTo(p1.x - ux * endOff + nx * halfGap, p1.y - uy * endOff + ny * halfGap);
        ctx.moveTo(p0.x + ux * startOff - nx * halfGap, p0.y + uy * startOff - ny * halfGap);
        ctx.lineTo(p1.x - ux * endOff - nx * halfGap, p1.y - uy * endOff - ny * halfGap);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.beginPath();
      if (hasEndHead) {
        ctx.moveTo(p1.x - ux * chevronBack - nx * wingSpread, p1.y - uy * chevronBack - ny * wingSpread);
        ctx.lineTo(p1.x, p1.y);
        ctx.lineTo(p1.x - ux * chevronBack + nx * wingSpread, p1.y - uy * chevronBack + ny * wingSpread);
      }
      if (hasStartHead) {
        ctx.moveTo(p0.x + ux * chevronBack - nx * wingSpread, p0.y + uy * chevronBack - ny * wingSpread);
        ctx.lineTo(p0.x, p0.y);
        ctx.lineTo(p0.x + ux * chevronBack + nx * wingSpread, p0.y + uy * chevronBack + ny * wingSpread);
      }
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  ctx.beginPath();
  // 1. Circle / Ellipse (4 cardinal points every 90° by default, or >= 3 smooth cubic spline points when user adds/deletes nodes!)
  if (
    (s.shapeType === 'ellipse' ||
      s.shapeType === 'circle' ||
      ((s.shapeType === 'fan' || s.shapeType === 'fan-hub') && s.points.length === 4)) &&
    s.points.length >= 3
  ) {
    const pts = s.points;
    const n = pts.length;
    const kappa = 0.55228475 * (4 / n);
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 0; i < n; i++) {
      const pA = pts[i];
      const pB = pts[(i + 1) % n];
      const pPrev = pts[(i - 1 + n) % n];
      const pNext = pts[(i + 2) % n];
      const hasCustomOut = pA.outDx !== undefined && pA.outDy !== undefined;
      const hasCustomIn = pB.inDx !== undefined && pB.inDy !== undefined;
      const cp1x = hasCustomOut
        ? pA.x + (pA.outDx as number)
        : pA.x + ((pB.x - pPrev.x) / 2) * kappa;
      const cp1y = hasCustomOut
        ? pA.y + (pA.outDy as number)
        : pA.y + ((pB.y - pPrev.y) / 2) * kappa;
      const cp2x = hasCustomIn
        ? pB.x + (pB.inDx as number)
        : pB.x - ((pNext.x - pA.x) / 2) * kappa;
      const cp2y = hasCustomIn
        ? pB.y + (pB.inDy as number)
        : pB.y - ((pNext.y - pA.y) / 2) * kappa;
      ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, pB.x, pB.y);
    }
    ctx.closePath();
  } else if (
    (s.shapeType === 'sine' || s.shapeType === 'cosine') &&
    s.points.length >= 2 &&
    s.points.length <= 3 &&
    s.points[0]?.outDx === undefined
  ) {
    const wavePts = ensureWaveBezierPoints(s);
    ctx.moveTo(wavePts[0].x, wavePts[0].y);
    for (let i = 1; i < wavePts.length; i++) {
      const prevPt = wavePts[i - 1];
      const pt = wavePts[i];
      const cubicCtrl = getCubicSegmentControlPoints(prevPt, pt);
      if (cubicCtrl) {
        ctx.bezierCurveTo(cubicCtrl.cp1x, cubicCtrl.cp1y, cubicCtrl.cp2x, cubicCtrl.cp2y, pt.x, pt.y);
      } else {
        ctx.lineTo(pt.x, pt.y);
      }
    }
  } else if ((s.shapeType === 'parabola' || s.shapeType === 'arc') && s.points.length === 3) {
    // 3. Symmetrical 3-Node Parabola ('parabola') & Circular Arc ('arc')
    //    points[0] = Left End, points[1] = Middle Vertex (curvature control), points[2] = Right End
    const [p0, pMid, p2] = s.points;
    const ctrlX = 2 * pMid.x - (p0.x + p2.x) / 2;
    const ctrlY = 2 * pMid.y - (p0.y + p2.y) / 2;
    ctx.moveTo(p0.x, p0.y);
    ctx.quadraticCurveTo(ctrlX, ctrlY, p2.x, p2.y);
  } else if (s.shapeType === 'hyperbola' && s.points.length === 3) {
    // 4. Rectangular / Asymptotic 3-Node Hyperbola ('hyperbola' — y = c/x branch)
    //    Exact Rational Quadratic Bézier conic (w = 1.85) passing 100% through p0 (t=0), pMid (t=0.5), and p2 (t=1)
    //    with orthogonal hyperbolic asymptotes (supports concave up, concave down, left, or right)!
    const [p0, pMid, p2] = s.points;
    const wHyp = 1.85;
    const midX = (p0.x + p2.x) / 2;
    const midY = (p0.y + p2.y) / 2;
    const ctrlX = midX + ((1 + wHyp) / wHyp) * (pMid.x - midX);
    const ctrlY = midY + ((1 + wHyp) / wHyp) * (pMid.y - midY);
    const steps = 64;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const u = 1 - t;
      const b0 = u * u;
      const b1 = 2 * wHyp * u * t;
      const b2 = t * t;
      const denom = b0 + b1 + b2;
      const x = (b0 * p0.x + b1 * ctrlX + b2 * p2.x) / denom;
      const y = (b0 * p0.y + b1 * ctrlY + b2 * p2.y) / denom;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
  } else {
    const hasStartArrow = Boolean(
      (s.arrowStart || s.shapeType === 'double-arrow') && s.points.length >= 2
    );
    const hasEndArrow = Boolean(
      (s.arrowEnd || s.shapeType === 'arrow' || s.shapeType === 'double-arrow') &&
        s.points.length >= 2
    );
    const headLenForShaft = Math.max(12, s.width * 4.2);
    const baseInsetForShaft = headLenForShaft * Math.cos(Math.PI / 6);
    const isStraightTwoPtArrow =
      (hasStartArrow || hasEndArrow) &&
      s.points.length === 2 &&
      !getCubicSegmentControlPoints(s.points[0], s.points[1]) &&
      (s.points[1].cx === undefined ||
        Math.hypot(
          s.points[1].cx - (s.points[0].x + s.points[1].x) / 2,
          (s.points[1].cy ?? 0) - (s.points[0].y + s.points[1].y) / 2
        ) < 1.8) &&
      distance(s.points[0], s.points[1]) > headLenForShaft * 1.35;

    if (isStraightTwoPtArrow) {
      const p0 = s.points[0];
      const p1 = s.points[1];
      const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);
      const startX = hasStartArrow ? p0.x + baseInsetForShaft * Math.cos(ang) : p0.x;
      const startY = hasStartArrow ? p0.y + baseInsetForShaft * Math.sin(ang) : p0.y;
      const endX = hasEndArrow ? p1.x - baseInsetForShaft * Math.cos(ang) : p1.x;
      const endY = hasEndArrow ? p1.y - baseInsetForShaft * Math.sin(ang) : p1.y;
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
    } else {
      ctx.moveTo(s.points[0].x, s.points[0].y);
      if (s.points.length === 1) {
        // 1-point tap/dot/accent: HTML5 Canvas requires a tiny non-zero segment to render a round cap dot!
        ctx.lineTo(s.points[0].x + 0.08, s.points[0].y + 0.08);
      } else if (
        !s.groupId?.startsWith('math-graph-grp-') &&
        (s.shapeType === 'wave-guide-top' ||
          s.shapeType === 'wave-guide-bottom' ||
          s.shapeType === 'wave-axis-x' ||
          s.shapeType === 'wave-axis-y')
      ) {
        const endPt = s.points[s.points.length - 1];
        if (hasEndArrow && distance(s.points[0], endPt) > headLenForShaft * 1.35) {
          const ang = Math.atan2(endPt.y - s.points[0].y, endPt.x - s.points[0].x);
          ctx.lineTo(
            endPt.x - baseInsetForShaft * Math.cos(ang),
            endPt.y - baseInsetForShaft * Math.sin(ang)
          );
        } else {
          ctx.lineTo(endPt.x, endPt.y);
        }
      } else {
        for (let i = 1; i < s.points.length; i++) {
          const prevPt = s.points[i - 1];
          const pt = s.points[i];
          if (pt.twist === 888) {
            ctx.closePath();
            ctx.moveTo(pt.x, pt.y);
            continue;
          }
          const cubicCtrl = getCubicSegmentControlPoints(prevPt, pt);
          if (cubicCtrl) {
            ctx.bezierCurveTo(cubicCtrl.cp1x, cubicCtrl.cp1y, cubicCtrl.cp2x, cubicCtrl.cp2y, pt.x, pt.y);
          } else if (pt.cx !== undefined && pt.cy !== undefined) {
            ctx.quadraticCurveTo(pt.cx, pt.cy, pt.x, pt.y);
          } else {
            ctx.lineTo(pt.x, pt.y);
          }
        }
        if (s.points.length === 2 && distance(s.points[0], s.points[1]) < 0.4) {
          ctx.lineTo(s.points[0].x + 0.08, s.points[0].y + 0.08);
        }
      }
    }
  }

  // Allow filling both geometric shapes AND closed freehand/spline strokes!
  const isFanRingBackplate = s.shapeType === 'fan' && s.points.length > 2;
  const isClosedSplineOrFreehand = s.points[0]?.twist === 999 || isFreehandLoopClosed(s.points, true);
  const canFillShape =
    isFanRingBackplate ||
    ((s.shapeType !== 'line' || isClosedSplineOrFreehand) &&
      s.shapeType !== 'arrow' &&
      s.shapeType !== 'double-arrow' &&
      s.shapeType !== 'resistor' &&
      s.shapeType !== 'spring' &&
      s.shapeType !== 'sine' &&
      s.shapeType !== 'cosine' &&
      s.fillStyle &&
      s.fillStyle !== 'none' &&
      s.points.length > 2 &&
      (s.isShape || isClosedSplineOrFreehand));
  if (canFillShape) {
    if (isFanRingBackplate) {
      // Fan circular backplate ALWAYS keeps its soft grey background (#cbd5e1), never overwritten by blade fill color!
      ctx.save();
      ctx.fillStyle = '#cbd5e1';
      ctx.globalAlpha = 0.78;
      ctx.fill();
      ctx.restore();
    } else if (s.shapeType === 'bulb' && s.id.includes('-bulb-term-side')) {
      // Side screw terminal pad stays unfilled so only the bottom cap is solid black
    } else if (
      s.shapeType === 'bulb' &&
      (s.id.includes('-bulb-term-bot') || (s.fillStyle === 'solid' && s.points.length >= 6))
    ) {
      ctx.save();
      ctx.fillStyle = s.fillColor || s.color || '#111827';
      ctx.globalAlpha = 1;
      ctx.fill();
      ctx.restore();
    } else {
      const isStencilCustomFill =
        s.shapeType === 'fan-blade' ||
        s.shapeType === 'fan-hub' ||
        s.shapeType === 'ammeter-needle' ||
        s.shapeType === 'voltmeter-needle' ||
        s.shapeType === 'incline-wedge' ||
        s.shapeType === 'incline-block' ||
        s.shapeType === 'switch' ||
        s.shapeType === 'switch-knob' ||
        s.shapeType === 'banner-body' ||
        s.shapeType === 'banner-accent-shade' ||
        s.shapeType === 'banner-shade-soft' ||
        s.shapeType === 'table-cell-bg';
      const shadeColor = isStencilCustomFill
        ? s.fillColor || s.color || '#2563eb'
        : s.color || s.fillColor || '#2563eb';
      const fillTrans =
        s.shapeType === 'fan-blade' ||
        s.shapeType === 'fan-hub' ||
        s.shapeType === 'ammeter-needle' ||
        s.shapeType === 'voltmeter-needle' ||
        s.shapeType === 'banner-accent-solid'
          ? 0
          : s.fillTransparency ?? 90;
      const baseFillAlpha =
        fillTrans === 0
          ? 1
          : isStencilCustomFill && s.fillTransparency === undefined
          ? 0.85
          : Math.max(0.05, Math.min(1, (100 - fillTrans) / 100));
      ctx.save();
      const gradPct = s.shapeType === 'banner-accent-solid' ? 0 : s.fillGradient ?? 0;
      let usedGradientStopAlpha = false;
      if (gradPct > 0 && s.points.length > 0) {
        let minY = Infinity;
        let maxY = -Infinity;
        for (let pi = 0; pi < s.points.length; pi++) {
          const py = s.points[pi].y;
          if (py < minY) minY = py;
          if (py > maxY) maxY = py;
        }
        if (Number.isFinite(minY) && Number.isFinite(maxY) && maxY - minY >= 1) {
          const hex = (shadeColor || '#2563eb').trim().replace('#', '');
          let r = 37, g = 99, b = 235;
          if (hex.length === 3) {
            r = parseInt(hex[0] + hex[0], 16) || 0;
            g = parseInt(hex[1] + hex[1], 16) || 0;
            b = parseInt(hex[2] + hex[2], 16) || 0;
          } else if (hex.length >= 6) {
            r = parseInt(hex.slice(0, 2), 16) || 0;
            g = parseInt(hex.slice(2, 4), 16) || 0;
            b = parseInt(hex.slice(4, 6), 16) || 0;
          }
          const k = Math.max(0, Math.min(1, gradPct / 100));
          const darkMul = 1 - 0.65 * k;
          const lightMix = 0.92 * k;
          const topAlpha = Math.min(0.98, baseFillAlpha + (1 - baseFillAlpha) * 0.62 * k);
          const midAlpha = Math.min(0.98, baseFillAlpha * (1 + 0.12 * k));
          const botAlpha = Math.max(0.01, baseFillAlpha * (1 - 0.94 * k));
          const grad = ctx.createLinearGradient(0, minY, 0, maxY);
          grad.addColorStop(0, `rgba(${Math.round(r * darkMul)}, ${Math.round(g * darkMul)}, ${Math.round(b * darkMul)}, ${topAlpha.toFixed(3)})`);
          grad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, ${midAlpha.toFixed(3)})`);
          grad.addColorStop(1, `rgba(${Math.round(r + (255 - r) * lightMix)}, ${Math.round(g + (255 - g) * lightMix)}, ${Math.round(b + (255 - b) * lightMix)}, ${botAlpha.toFixed(3)})`);
          ctx.fillStyle = grad;
          usedGradientStopAlpha = true;
        } else {
          ctx.fillStyle = shadeColor;
        }
      } else {
        ctx.fillStyle = shadeColor;
      }
      ctx.globalAlpha = usedGradientStopAlpha ? (s.opacity ?? 1) : baseFillAlpha * (s.opacity ?? 1);
      const hasSubpathHoles = s.points.some((p) => p.twist === 888);
      if (hasSubpathHoles) {
        ctx.closePath();
        ctx.fill('evenodd');
      } else {
        ctx.fill();
      }
      ctx.restore();
    }
  }

  if (s.tool === 'highlighter') {
    const baseAlpha = s.opacity ?? 0.42;
    const W = effectiveLineWidth;
    const blur = Math.max(2, Math.min(6, W * 0.08));

    ctx.save();
    if (typeof (ctx as any).filter === 'string') {
      ctx.filter = `blur(${blur}px)`;
    } else {
      ctx.shadowColor = s.color;
      ctx.shadowBlur = blur;
    }
    ctx.globalAlpha = baseAlpha * 0.88;
    ctx.lineWidth = W;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
  } else if (s.shapeType !== 'banner-shade-soft') {
    ctx.stroke();
  }

  if ((s.arrowStart || s.shapeType === 'double-arrow') && s.points.length >= 2) {
    const first = s.points[0];
    const second = s.points[Math.min(s.points.length - 1, 1)];
    const cubicStart = getCubicSegmentControlPoints(first, second);
    const refStart =
      cubicStart && Math.hypot(first.x - cubicStart.cp1x, first.y - cubicStart.cp1y) > 2
        ? { x: cubicStart.cp1x, y: cubicStart.cp1y }
        : second;
    const angle = Math.atan2(first.y - refStart.y, first.x - refStart.x);
    const headLen = Math.max(8.5, s.width * 3.1);
    const spread = Math.PI / 6;
    const w1x = first.x - headLen * Math.cos(angle - spread);
    const w1y = first.y - headLen * Math.sin(angle - spread);
    const w2x = first.x - headLen * Math.cos(angle + spread);
    const w2y = first.y - headLen * Math.sin(angle + spread);
    ctx.save();
    ctx.setLineDash([]);
    ctx.fillStyle = s.color;
    ctx.globalAlpha = (s.opacity ?? 1) * 0.85;
    ctx.beginPath();
    ctx.moveTo(first.x, first.y);
    ctx.lineTo(w1x, w1y);
    ctx.lineTo(w2x, w2y);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = s.opacity ?? 1;
    ctx.stroke();
    ctx.restore();
  }

  if ((s.arrowEnd || s.shapeType === 'arrow' || s.shapeType === 'double-arrow') && s.points.length >= 2) {
    const last = s.points[s.points.length - 1];
    const prev = s.points[Math.max(0, s.points.length - 2)];
    const cubicEnd = getCubicSegmentControlPoints(prev, last);
    const refEnd =
      cubicEnd && Math.hypot(last.x - cubicEnd.cp2x, last.y - cubicEnd.cp2y) > 2
        ? { x: cubicEnd.cp2x, y: cubicEnd.cp2y }
        : prev;
    const angle = Math.atan2(last.y - refEnd.y, last.x - refEnd.x);
    const headLen = Math.max(8.5, s.width * 3.1);
    const spread = Math.PI / 6;
    const w1x = last.x - headLen * Math.cos(angle - spread);
    const w1y = last.y - headLen * Math.sin(angle - spread);
    const w2x = last.x - headLen * Math.cos(angle + spread);
    const w2y = last.y - headLen * Math.sin(angle + spread);
    ctx.save();
    ctx.setLineDash([]);
    ctx.fillStyle = s.color;
    ctx.globalAlpha = (s.opacity ?? 1) * 0.85;
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(w1x, w1y);
    ctx.lineTo(w2x, w2y);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = s.opacity ?? 1;
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}
