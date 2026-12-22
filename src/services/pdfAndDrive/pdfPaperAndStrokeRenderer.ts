import { drawExtruded3DStroke, hasExtrude3D } from '../../utils/extrude3DRenderer';
import {
  NotePage,
  StrokeObject,
  A4_GRID_STEP_PX,
  getEffectivePaperColor,
  isDarkPaperColor,
  getPaperRuleColors,
} from '../../types/note';
import {
  computeResistorOrSpringPoints,
  distance,
  isFreehandLoopClosed,
  ensureWaveBezierPoints,
  getCubicSegmentControlPoints,
  drawShaded3DShapeStroke,
} from '../../utils/geometryAndAlgorithms';
import { drawStickmanStroke } from '../../data/stickFiguresSvg';
import { drawStickman3DStroke } from '../../data/stickFigures3D';

export function drawPaperTemplateForPdf(
  ctx: CanvasRenderingContext2D,
  template: NotePage['template'],
  w: number,
  h: number,
  paperColor?: string
) {
  ctx.save();
  const bgHex = getEffectivePaperColor({ template, paperColor });
  const ruleColors = getPaperRuleColors(bgHex);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, w, h);

  if (template === 'blank') {
    ctx.restore();
    return;
  }

  ctx.strokeStyle = ruleColors.pdfGrid;
  ctx.lineWidth = 1;
  const step = A4_GRID_STEP_PX;

  if (template === 'grid' || template === 'dark-grid') {
    ctx.beginPath();
    for (let x = step; x < w; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = step; y < h; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();
  } else if (template === 'ruled' || template === 'cornell') {
    const lineStep = 29; // Divides 1334 (46*29) cleanly
    ctx.beginPath();
    for (let y = lineStep * 3; y < h - lineStep; y += lineStep) {
      ctx.moveTo(step * 2, y);
      ctx.lineTo(w - step * 2, y);
    }
    ctx.stroke();
    if (template === 'cornell') {
      ctx.strokeStyle = ruleColors.cornell;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(step * 10, lineStep * 2);
      ctx.lineTo(step * 10, h - lineStep * 5);
      ctx.moveTo(step * 2, h - lineStep * 5);
      ctx.lineTo(w - step * 2, h - lineStep * 5);
      ctx.stroke();
    }
  } else if (template === 'dotted') {
    ctx.fillStyle = ruleColors.dot;
    for (let x = step; x < w; x += step) {
      for (let y = step; y < h; y += step) {
        ctx.beginPath();
        ctx.arc(x, y, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

export function drawStrokeForPdf(ctx: CanvasRenderingContext2D, s: StrokeObject) {
  if (!s.points || s.points.length === 0) return;
  ctx.save();

  const isBulbInternalFilamentOrLead =
    s.shapeType === 'bulb' &&
    (s.id.includes('-bulb-coil') ||
      s.id.includes('-bulb-lead-') ||
      s.id.includes('-bulb-fil'));

  if (s.tool === 'highlighter') {
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.38;
  } else {
    ctx.globalAlpha = isBulbInternalFilamentOrLead ? 0.9 : s.opacity ?? 1;
  }

  ctx.strokeStyle = isBulbInternalFilamentOrLead ? s.color || '#334155' : s.color;
  ctx.lineWidth = s.width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (s.lineStyle === 'dashed') {
    ctx.setLineDash([s.width * 3, s.width * 2.2]);
  } else if (s.lineStyle === 'dotted') {
    ctx.setLineDash([s.width * 0.8, s.width * 2.2]);
  } else {
    ctx.setLineDash([]);
  }

  // 3D Shapes & Hooked Lab Weight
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
      (fillTrans3D === 25 || fillTrans3D === 20
        ? 0.75
        : fillTrans3D === 45 || fillTrans3D === 50
        ? 0.55
        : 0.11) / 0.24;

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
      ctx.beginPath();
      traceEllipseBilerp(0.5, 0.5, 0.48, 0.48);
      ctx.closePath();
      ctx.stroke();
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
      ctx.fillStyle = isFilled3D ? s.fillColor || '#cbd5e1' : '#cbd5e1';
      ctx.globalAlpha = isFilled3D ? Math.min(0.92, 0.28 * alphaScale3D) : 0.68;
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
      ctx.moveTo(bTL.x, bTL.y);
      ctx.lineTo(bTR.x, bTR.y);
      ctx.lineTo(bBR.x, bBR.y);
      ctx.lineTo(bBL.x, bBL.y);
      ctx.closePath();
      ctx.moveTo(topStemBot.x, topStemBot.y);
      ctx.lineTo(topStemTop.x, topStemTop.y);
      traceEllipseBilerp(0.5, 0.068, 0.19, 0.064, Math.PI * 0.5, Math.PI * 2.15, true);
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
      const fTL = bilerp(0, 0.26);
      const fTR = bilerp(0.78, 0.26);
      const fBR = bilerp(0.78, 1.0);
      const fBL = bilerp(0, 1.0);
      const bTL = bilerp(0.22, 0);
      const bTR = bilerp(1.0, 0);
      const bBR = bilerp(1.0, 0.74);
      if (isFilled3D) {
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
        ctx.globalAlpha = Math.min(0.92, 0.16 * alphaScale3D);
        ctx.beginPath();
        ctx.moveTo(fTL.x, fTL.y);
        ctx.lineTo(bTL.x, bTL.y);
        ctx.lineTo(bTR.x, bTR.y);
        ctx.lineTo(fTR.x, fTR.y);
        ctx.closePath();
        ctx.fill();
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
      ctx.moveTo(fTL.x, fTL.y);
      ctx.lineTo(fTR.x, fTR.y);
      ctx.lineTo(fBR.x, fBR.y);
      ctx.lineTo(fBL.x, fBL.y);
      ctx.closePath();
      ctx.moveTo(fTL.x, fTL.y);
      ctx.lineTo(bTL.x, bTL.y);
      ctx.lineTo(bTR.x, bTR.y);
      ctx.lineTo(fTR.x, fTR.y);
      ctx.moveTo(bTR.x, bTR.y);
      ctx.lineTo(bBR.x, bBR.y);
      ctx.lineTo(fBR.x, fBR.y);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (s.shapeType === 'cylinder') {
      const topLeft = bilerp(0, 0.14);
      const topRight = bilerp(1, 0.14);
      const botLeft = bilerp(0, 0.86);
      const botRight = bilerp(1, 0.86);
      if (isFilled3D) {
        ctx.save();
        ctx.fillStyle = shadeColor;
        ctx.globalAlpha = Math.min(0.92, 0.22 * alphaScale3D);
        ctx.beginPath();
        traceEllipseBilerp(0.5, 0.14, 0.5, 0.14, Math.PI, Math.PI * 2, true);
        ctx.lineTo(botRight.x, botRight.y);
        traceEllipseBilerp(0.5, 0.86, 0.5, 0.14, 0, Math.PI, false);
        ctx.lineTo(topLeft.x, topLeft.y);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = Math.min(0.92, 0.36 * alphaScale3D);
        ctx.beginPath();
        traceEllipseBilerp(0.5, 0.14, 0.5, 0.14, 0, Math.PI * 2, true);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.beginPath();
      traceEllipseBilerp(0.5, 0.14, 0.5, 0.14, 0, Math.PI * 2, true);
      traceEllipseBilerp(0.5, 0.86, 0.5, 0.14, 0, Math.PI * 2, true);
      ctx.moveTo(topLeft.x, topLeft.y);
      ctx.lineTo(botLeft.x, botLeft.y);
      ctx.moveTo(topRight.x, topRight.y);
      ctx.lineTo(botRight.x, botRight.y);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (s.shapeType === 'sphere') {
      if (isFilled3D) {
        ctx.save();
        ctx.fillStyle = shadeColor;
        ctx.globalAlpha = Math.min(0.92, 0.24 * alphaScale3D);
        ctx.beginPath();
        traceEllipseBilerp(0.5, 0.5, 0.5, 0.5, 0, Math.PI * 2, true);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.beginPath();
      traceEllipseBilerp(0.5, 0.5, 0.5, 0.5, 0, Math.PI * 2, true);
      traceEllipseBilerp(0.5, 0.5, 0.5, 0.18, 0, Math.PI, true);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (s.shapeType === 'pyramid') {
      const pApex = bilerp(0.5, 0);
      const pLeft = bilerp(0, 0.76);
      const pFront = bilerp(0.5, 1.0);
      const pRight = bilerp(1.0, 0.76);
      if (isFilled3D) {
        ctx.save();
        ctx.fillStyle = shadeColor;
        ctx.globalAlpha = Math.min(0.92, 0.22 * alphaScale3D);
        ctx.beginPath();
        ctx.moveTo(pApex.x, pApex.y);
        ctx.lineTo(pLeft.x, pLeft.y);
        ctx.lineTo(pFront.x, pFront.y);
        ctx.closePath();
        ctx.fill();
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
      ctx.moveTo(pApex.x, pApex.y);
      ctx.lineTo(pLeft.x, pLeft.y);
      ctx.lineTo(pFront.x, pFront.y);
      ctx.lineTo(pRight.x, pRight.y);
      ctx.closePath();
      ctx.moveTo(pApex.x, pApex.y);
      ctx.lineTo(pFront.x, pFront.y);
      ctx.stroke();
      ctx.restore();
      return;
    }
  }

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
    if (drawShaded3DShapeStroke(ctx, s)) return;
  }

  if (s.isShape && s.shapeType === 'stickman') {
    if (drawStickmanStroke(ctx, s)) return;
  }

  if (s.isShape && s.shapeType === 'stickman-3d') {
    if (drawStickman3DStroke(ctx, s)) return;
  }

  if (hasExtrude3D(s)) {
    if (drawExtruded3DStroke(ctx, s)) return;
  }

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

      const SHADOW_STEPS = 16;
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

        const layerAlpha = (0.056 * Math.pow(1 - u, 0.55) + 0.012) * baseAlpha;
        ctx.globalAlpha = layerAlpha;
        ctx.beginPath();
        traceRoundedQuad(s0, s1, s2, s3, rCorner + feather * 0.85 + 1.2);
        ctx.fill();
      }
      ctx.restore();

      ctx.beginPath();
      traceRoundedQuad(q0, q1, q2, q3, rCorner);
      if (s.fillStyle && s.fillStyle !== 'none') {
        const fillTrans = s.fillTransparency ?? 90;
        const baseFillA =
          fillTrans === 0 ? 0.94 : Math.max(0.05, Math.min(0.95, (100 - fillTrans) / 100));
        const baseCol = s.fillColor || s.color || '#2563eb';
        const gPct = typeof s.fillGradient === 'number' ? Math.max(0, Math.min(100, s.fillGradient)) : 0;
        let usedGradAlpha = false;
        ctx.save();
        if (gPct > 0) {
          const minY = Math.min(q0.y, q1.y, q2.y, q3.y);
          const maxY = Math.max(q0.y, q1.y, q2.y, q3.y);
          if (maxY - minY >= 1) {
            const hex = baseCol.trim().replace('#', '');
            const r = hex.length === 3 ? parseInt(hex[0] + hex[0], 16) || 0 : parseInt(hex.slice(0, 2), 16) || 0;
            const g = hex.length === 3 ? parseInt(hex[1] + hex[1], 16) || 0 : parseInt(hex.slice(2, 4), 16) || 0;
            const b = hex.length === 3 ? parseInt(hex[2] + hex[2], 16) || 0 : parseInt(hex.slice(4, 6), 16) || 0;
            const k = gPct / 100;
            const darkMul = 1 - 0.65 * k;
            const lightMix = 0.92 * k;
            const topAlpha = Math.min(0.98, baseFillA + (1 - baseFillA) * 0.62 * k);
            const midAlpha = Math.min(0.98, baseFillA * (1 + 0.12 * k));
            const botAlpha = Math.max(0.01, baseFillA * (1 - 0.94 * k));
            const grad = ctx.createLinearGradient(0, minY, 0, maxY);
            grad.addColorStop(0, `rgba(${Math.round(r * darkMul)}, ${Math.round(g * darkMul)}, ${Math.round(b * darkMul)}, ${topAlpha.toFixed(3)})`);
            grad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, ${midAlpha.toFixed(3)})`);
            grad.addColorStop(1, `rgba(${Math.round(r + (255 - r) * lightMix)}, ${Math.round(g + (255 - g) * lightMix)}, ${Math.round(b + (255 - b) * lightMix)}, ${botAlpha.toFixed(3)})`);
            ctx.fillStyle = grad;
            usedGradAlpha = true;
          } else {
            ctx.fillStyle = baseCol;
          }
        } else {
          ctx.fillStyle = baseCol;
        }
        ctx.globalAlpha = usedGradAlpha ? baseAlpha : baseFillA * baseAlpha;
        ctx.fill();
        ctx.restore();
      }

      ctx.stroke();
      ctx.restore();
      return;
    }
  }

  // Mathematical Implies (`⇒`) & If-And-Only-If (`⇔`): crisp double parallel bars + open chevron(s)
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
  if ((s.shapeType === 'ellipse' || s.shapeType === 'circle') && s.points.length === 4) {
    const pts = s.points;
    const kappa = 0.55228475;
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 0; i < 4; i++) {
      const pA = pts[i];
      const pB = pts[(i + 1) % 4];
      const pPrev = pts[(i + 3) % 4];
      const pNext = pts[(i + 2) % 4];
      ctx.bezierCurveTo(
        pA.x + ((pB.x - pPrev.x) / 2) * kappa,
        pA.y + ((pB.y - pPrev.y) / 2) * kappa,
        pB.x - ((pNext.x - pA.x) / 2) * kappa,
        pB.y - ((pNext.y - pA.y) / 2) * kappa,
        pB.x,
        pB.y
      );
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
    const [p0, pMid, p2] = s.points;
    const ctrlX = 2 * pMid.x - (p0.x + p2.x) / 2;
    const ctrlY = 2 * pMid.y - (p0.y + p2.y) / 2;
    ctx.moveTo(p0.x, p0.y);
    ctx.quadraticCurveTo(ctrlX, ctrlY, p2.x, p2.y);
  } else if (s.shapeType === 'hyperbola' && s.points.length === 3) {
    const [p0, pMid, p2] = s.points;
    const wHyp = 1.85;
    const midX = (p0.x + p2.x) / 2;
    const midY = (p0.y + p2.y) / 2;
    const ctrlX = midX + ((1 + wHyp) / wHyp) * (pMid.x - midX);
    const ctrlY = midY + ((1 + wHyp) / wHyp) * (pMid.y - midY);
    for (let i = 0; i <= 64; i++) {
      const t = i / 64;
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
    ctx.moveTo(s.points[0].x, s.points[0].y);
    if (s.points.length === 1) {
      ctx.lineTo(s.points[0].x + 0.08, s.points[0].y + 0.08);
    } else if (
      !s.groupId?.startsWith('math-graph-grp-') &&
      (s.shapeType === 'wave-guide-top' ||
        s.shapeType === 'wave-guide-bottom' ||
        s.shapeType === 'wave-axis-x' ||
        s.shapeType === 'wave-axis-y')
    ) {
      const endPt = s.points[s.points.length - 1];
      ctx.lineTo(endPt.x, endPt.y);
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
        s.shapeType === 'banner-shade-soft';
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
      const basePdfFillAlpha =
        fillTrans === 0
          ? 0.94
          : isStencilCustomFill && s.fillTransparency === undefined
          ? 0.85
          : Math.max(0.05, Math.min(0.95, (100 - fillTrans) / 100));
      ctx.save();
      const gradPct = s.shapeType === 'banner-accent-solid' ? 0 : s.fillGradient ?? 0;
      let usedGradAlpha = false;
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
          const r = hex.length === 3 ? parseInt(hex[0] + hex[0], 16) || 0 : parseInt(hex.slice(0, 2), 16) || 0;
          const g = hex.length === 3 ? parseInt(hex[1] + hex[1], 16) || 0 : parseInt(hex.slice(2, 4), 16) || 0;
          const b = hex.length === 3 ? parseInt(hex[2] + hex[2], 16) || 0 : parseInt(hex.slice(4, 6), 16) || 0;
          const k = Math.max(0, Math.min(1, gradPct / 100));
          const darkMul = 1 - 0.65 * k;
          const lightMix = 0.92 * k;
          const topAlpha = Math.min(0.98, basePdfFillAlpha + (1 - basePdfFillAlpha) * 0.62 * k);
          const midAlpha = Math.min(0.98, basePdfFillAlpha * (1 + 0.12 * k));
          const botAlpha = Math.max(0.01, basePdfFillAlpha * (1 - 0.94 * k));
          const grad = ctx.createLinearGradient(0, minY, 0, maxY);
          grad.addColorStop(0, `rgba(${Math.round(r * darkMul)}, ${Math.round(g * darkMul)}, ${Math.round(b * darkMul)}, ${topAlpha.toFixed(3)})`);
          grad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, ${midAlpha.toFixed(3)})`);
          grad.addColorStop(1, `rgba(${Math.round(r + (255 - r) * lightMix)}, ${Math.round(g + (255 - g) * lightMix)}, ${Math.round(b + (255 - b) * lightMix)}, ${botAlpha.toFixed(3)})`);
          ctx.fillStyle = grad;
          usedGradAlpha = true;
        } else {
          ctx.fillStyle = shadeColor;
        }
      } else {
        ctx.fillStyle = shadeColor;
      }
      ctx.globalAlpha = usedGradAlpha ? 1 : basePdfFillAlpha;
      ctx.fill();
      ctx.restore();
    }
  }

  if (s.tool === 'highlighter') {
    const baseAlpha = s.opacity ?? 0.38;
    const W = s.width;

    ctx.save();
    ctx.shadowColor = s.color;
    ctx.shadowBlur = Math.min(5, W * 0.22);
    ctx.globalAlpha = baseAlpha * 0.28;
    ctx.lineWidth = W * 1.04;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = baseAlpha * 0.42;
    ctx.lineWidth = W * 0.76;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = baseAlpha * 0.46;
    ctx.lineWidth = W * 0.46;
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
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(first.x, first.y);
    ctx.lineTo(
      first.x - headLen * Math.cos(angle - Math.PI / 6),
      first.y - headLen * Math.sin(angle - Math.PI / 6)
    );
    ctx.moveTo(first.x, first.y);
    ctx.lineTo(
      first.x - headLen * Math.cos(angle + Math.PI / 6),
      first.y - headLen * Math.sin(angle + Math.PI / 6)
    );
    ctx.stroke();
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
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(last.x - headLen * Math.cos(angle - Math.PI / 6), last.y - headLen * Math.sin(angle - Math.PI / 6));
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(last.x - headLen * Math.cos(angle + Math.PI / 6), last.y - headLen * Math.sin(angle + Math.PI / 6));
    ctx.stroke();
  }

  ctx.restore();
}

