import {
  HeatBurnerState,
  HeatContainerState,
  HeatGraphConfig,
  HeatObject,
  HeatObjectType,
  HeatSimConfig,
  HeatThermometerState,
  LiquidType,
  FlameIntensity,
} from './types';
import {
  findDippedVesselForThermometer,
  findParentVessel,
} from './heatPhysicsEngine';

// Helper: interpolate between two hex colors
import {
  getBurnerActionButtonLocalPos,
  getLiquidSurfaceProfile,
  lerpColor,
  renderWithOffscreenBlurCache,
} from './heatRendererHelpers';
import { drawFlameIcon } from './heatContainersRenderer';
import { tc } from '../../../i18n/canvasLocale';

export function renderLiquidBody(
  ctx: CanvasRenderingContext2D,
  liquidType: LiquidType,
  x: number,
  liquidTopY: number,
  bw: number,
  liquidH: number,
  bottomY: number,
  _meniscusRy: number = 4.5,
  fillMinX?: number,
  fillMaxX?: number,
  surfacePoints?: { x: number; y: number }[]
): void {
  const fx = fillMinX ?? (x - 4);
  const fw = fillMaxX !== undefined ? fillMaxX - fx : bw + 8;
  const fy = liquidTopY - 14;
  const fh = Math.max(1, bottomY - fy + 4);

  // 1. Beautiful, tall, smooth linear depth gradient (degrade) - enhanced transition towards the fill level
  const grad = ctx.createLinearGradient(x + bw / 2, liquidTopY, x + bw / 2, bottomY);
  if (liquidType === 'oil') {
    grad.addColorStop(0, 'rgba(101, 163, 13, 0.92)'); // Rich golden-olive at surface
    grad.addColorStop(0.20, 'rgba(132, 204, 22, 0.90)'); // Fresh lime olive oil
    grad.addColorStop(0.55, 'rgba(163, 230, 53, 0.89)'); // Golden-lime green body
    grad.addColorStop(0.85, 'rgba(190, 242, 100, 0.91)'); // Less transparent base so tripod underneath is softer
    grad.addColorStop(1, 'rgba(217, 249, 157, 0.93)'); // Pale luminous base
  } else if (liquidType === 'milk') {
    grad.addColorStop(0, 'rgba(203, 213, 225, 0.95)'); // Soft slate-grey top matching surface line!
    grad.addColorStop(0.25, 'rgba(226, 232, 240, 0.96)'); // Transition to cool light grey
    grad.addColorStop(0.60, 'rgba(241, 245, 249, 0.98)'); // Milky off-white
    grad.addColorStop(1, 'rgba(248, 250, 252, 0.99)'); // Crisp milky white base
  } else {
    // Water
    grad.addColorStop(0, 'rgba(2, 132, 199, 0.92)'); // Rich medium-dark blue right under surface! Matches surface stroke!
    grad.addColorStop(0.22, 'rgba(14, 165, 233, 0.90)'); // Vibrant sky blue
    grad.addColorStop(0.55, 'rgba(56, 189, 248, 0.88)'); // Clear light cyan/blue (γαλάζιο)
    grad.addColorStop(0.85, 'rgba(125, 211, 252, 0.90)'); // Less transparent base so tripod underneath is softer
    grad.addColorStop(1, 'rgba(186, 230, 253, 0.92)'); // Soft clear crystal base
  }

  ctx.fillStyle = grad;
  ctx.fillRect(fx, fy, fw, fh);

  // 2. High-definition Meniscus and Surface Wave Line (crisp and clearly defined)
  ctx.save();
  const strokeColor =
    liquidType === 'oil'
      ? 'rgba(77, 124, 15, 0.90)'
      : liquidType === 'milk'
      ? 'rgba(148, 163, 184, 0.92)'
      : 'rgba(2, 132, 199, 0.92)';

  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  if (surfacePoints && surfacePoints.length > 1) {
    ctx.moveTo(surfacePoints[0].x, surfacePoints[0].y);
    for (let i = 1; i < surfacePoints.length; i++) {
      ctx.lineTo(surfacePoints[i].x, surfacePoints[i].y);
    }
  } else {
    ctx.moveTo(x, liquidTopY);
    ctx.lineTo(x + bw, liquidTopY);
  }
  ctx.stroke();

  // Crisp luminous crest highlight right along the surface
  ctx.strokeStyle =
    liquidType === 'oil'
      ? 'rgba(247, 254, 231, 0.45)'
      : liquidType === 'milk'
      ? 'rgba(255, 255, 255, 0.45)'
      : 'rgba(224, 242, 254, 0.45)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  if (surfacePoints && surfacePoints.length > 2) {
    ctx.moveTo(surfacePoints[1].x, surfacePoints[1].y + 0.8);
    for (let i = 2; i < surfacePoints.length - 1; i++) {
      ctx.lineTo(surfacePoints[i].x, surfacePoints[i].y + 0.8);
    }
  } else {
    ctx.moveTo(x + 3, liquidTopY + 0.8);
    ctx.lineTo(x + bw - 3, liquidTopY + 0.8);
  }
  ctx.stroke();

  // Translucent 3D surface meniscus depth ribbon below the surface line
  ctx.strokeStyle =
    liquidType === 'oil'
      ? 'rgba(163, 230, 53, 0.35)'
      : liquidType === 'milk'
      ? 'rgba(226, 232, 240, 0.40)'
      : 'rgba(56, 189, 248, 0.38)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  if (surfacePoints && surfacePoints.length > 2) {
    ctx.moveTo(surfacePoints[1].x, surfacePoints[1].y + 2.0);
    for (let i = 2; i < surfacePoints.length - 1; i++) {
      ctx.lineTo(surfacePoints[i].x, surfacePoints[i].y + 2.0);
    }
  }
  ctx.stroke();
  ctx.restore();
}

/**
 * 1. Bunsen Burner - Authentic 2.5D hand-drawn sketch perspective matching reference
 */
export function renderBurner(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: HeatBurnerState | undefined,
  isDark: boolean,
  _isSelected: boolean,
  layer: 'all' | 'apparatus' | 'ui' = 'all',
  customColor?: string,
  worldX?: number,
  worldY?: number,
  hoverPoint?: { x: number; y: number } | null,
  ceilingLocalY?: number
): void {
  const strokeColor = customColor || (isDark ? '#f8fafc' : '#111827');
  const cx = w / 2;

  // 2.5D Proportions matching reference sketch in media_1794725655308_28bf8f8b.png
  const groundY = h - 12;
  const baseW = w * 0.67; // slightly narrower base
  const baseRy = 5.2;
  const footH = 4.8;
  const cyBot = groundY - baseRy;
  const cyTop = cyBot - footH;

  const coneTopY = cyTop - 11;
  const coneTopW = w * 0.17;

  const collarH = 12.5;
  const collarTopY = coneTopY - collarH;
  const collarW = coneTopW * 1.18;

  const stemW = coneTopW * 0.82;
  const nozzleH = 12;
  const nozzleTopY = Math.max(16, h * 0.24); // compact stem height so flame sits cleanly beneath tripod gauze
  const nozzleBotY = nozzleTopY + nozzleH;
  const nozzleW = stemW * 1.34;

  // 1. Physical Apparatus Sketch (apparatus / all)
  if (layer === 'all' || layer === 'apparatus') {
    ctx.save();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1.9;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Flame when ON (realistic organic candle flame inspired by CodePen YLGjvx)
    // Dynamic animated fire: ONLY rendered in 'all' or 'ui' layers, NEVER baked into static paper background ('apparatus')!
    if (state?.isOn && layer !== 'apparatus') {
      const time = performance.now() / 1000;
      // 1. Organic gentle sway (sway like candle in air)
      const sway = Math.sin(time * 3.6) * 3.1 + Math.sin(time * 7.2) * 1.4;
      // 2. Flame height breathing
      const breathe = 1.0 + Math.sin(time * 4.4) * 0.09 + Math.cos(time * 7.8) * 0.04;

      const isLow = state.intensity === 'low' || state.intensity === 'safety';
      const isHigh = state.intensity === 'high' || state.intensity === 'roaring';

      const baseFlameH = isHigh ? h * 0.54 : isLow ? h * 0.28 : h * 0.41;
      let flameH = baseFlameH * breathe;
      let spreadBoost = 1.0;

      // Never allow flame to penetrate inside a container sitting above the burner;
      // instead convert blocked height into lively horizontal flame licking & flickering along the underside!
      if (ceilingLocalY !== undefined) {
        const maxAllowedH = Math.max(14, nozzleTopY - 2 - ceilingLocalY);
        if (flameH > maxAllowedH) {
          const compression = (flameH - maxAllowedH) / Math.max(10, baseFlameH);
          spreadBoost = 1.0 + Math.min(0.60, compression * 0.90) * (1.0 + Math.sin(time * 8.5) * 0.14);
          flameH = maxAllowedH + Math.sin(time * 6.2) * 1.3;
        }
      }

      const flameTipY = nozzleTopY - 3 - flameH;

      // 3. Soft circular ambient breathing glow (NO rectangular box!)
      ctx.save();
      const glowR = isHigh ? flameH * 1.20 : isLow ? flameH * 0.75 : flameH * 0.95;
      const glowCenterY = nozzleTopY - 3 - flameH * 0.45;
      const glow = ctx.createRadialGradient(cx, glowCenterY, 3, cx, glowCenterY, glowR);
      const glowAlpha = 0.22 + Math.sin(time * 5.0) * 0.05;

      if (isHigh) {
        glow.addColorStop(0, `rgba(249, 115, 22, ${glowAlpha + 0.24})`);
        glow.addColorStop(0.5, `rgba(251, 146, 60, ${glowAlpha * 0.65})`);
        glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
      } else if (isLow) {
        glow.addColorStop(0, `rgba(245, 158, 11, ${glowAlpha + 0.12})`);
        glow.addColorStop(0.5, `rgba(251, 191, 36, ${glowAlpha * 0.35})`);
        glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
      } else {
        glow.addColorStop(0, `rgba(249, 115, 22, ${glowAlpha + 0.18})`);
        glow.addColorStop(0.5, `rgba(251, 146, 60, ${glowAlpha * 0.5})`);
        glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
      }
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, glowCenterY, glowR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 4. Fluid teardrop flame silhouette emerging from nozzle mouth
      ctx.save();
      const widthScale = (isHigh ? 1.30 : isLow ? 0.70 : 1.0) * spreadBoost;
      const flameBaseW = nozzleW * 0.72 * (isLow ? 0.80 : isHigh ? 1.15 : 1.0);
      const flameMidW = nozzleW * 1.35 * widthScale * (1.0 - (breathe - 1.0) * 0.5);

      ctx.beginPath();
      ctx.moveTo(cx - flameBaseW / 2, nozzleTopY);
      // Left convex shoulder
      ctx.bezierCurveTo(
        cx - flameMidW,
        nozzleTopY - flameH * 0.35,
        cx - flameMidW * 0.6 + sway * 0.5,
        nozzleTopY - flameH * 0.75,
        cx + sway,
        flameTipY
      );
      // Right convex shoulder
      ctx.bezierCurveTo(
        cx + flameMidW * 0.6 + sway * 0.5,
        nozzleTopY - flameH * 0.75,
        cx + flameMidW,
        nozzleTopY - flameH * 0.35,
        cx + flameBaseW / 2,
        nozzleTopY
      );
      ctx.closePath();

      // Flame Gradient Fill
      const flameGrad = ctx.createLinearGradient(cx, nozzleTopY, cx + sway, flameTipY);
      if (isHigh) {
        flameGrad.addColorStop(0, 'rgba(185, 28, 28, 0.95)'); // Hot crimson base
        flameGrad.addColorStop(0.2, 'rgba(234, 88, 12, 0.90)'); // Rich orange
        flameGrad.addColorStop(0.6, 'rgba(245, 158, 11, 0.85)'); // Golden amber
        flameGrad.addColorStop(0.85, 'rgba(253, 224, 71, 0.80)'); // Bright yellow
        flameGrad.addColorStop(1, 'rgba(255, 255, 255, 0.75)'); // White tip
      } else if (isLow) {
        flameGrad.addColorStop(0, 'rgba(194, 65, 12, 0.85)');
        flameGrad.addColorStop(0.3, 'rgba(234, 88, 12, 0.80)');
        flameGrad.addColorStop(0.7, 'rgba(245, 158, 11, 0.75)');
        flameGrad.addColorStop(1, 'rgba(254, 240, 138, 0.60)');
      } else {
        flameGrad.addColorStop(0, 'rgba(194, 65, 12, 0.90)'); // Deep fire base
        flameGrad.addColorStop(0.25, 'rgba(234, 88, 12, 0.85)'); // Rich orange
        flameGrad.addColorStop(0.65, 'rgba(245, 158, 11, 0.80)'); // Golden amber
        flameGrad.addColorStop(0.9, 'rgba(253, 224, 71, 0.75)'); // Bright yellow
        flameGrad.addColorStop(1, 'rgba(255, 255, 255, 0.65)'); // White tip
      }
      ctx.fillStyle = flameGrad;
      ctx.fill();

      ctx.strokeStyle = isHigh ? '#dc2626' : isLow ? '#d97706' : '#ea580c';
      ctx.lineWidth = isHigh ? 1.4 : 1.25;
      ctx.stroke();

      // 5. Inner Bright Flame Core (teardrop)
      const coreH = flameH * (isHigh ? 0.58 : isLow ? 0.46 : 0.52);
      const coreTipY = nozzleTopY - coreH;
      const coreMidW = flameMidW * 0.48;

      ctx.beginPath();
      ctx.moveTo(cx - flameBaseW * 0.3, nozzleTopY);
      ctx.bezierCurveTo(
        cx - coreMidW,
        nozzleTopY - coreH * 0.35,
        cx - coreMidW * 0.5 + sway * 0.3,
        nozzleTopY - coreH * 0.75,
        cx + sway * 0.5,
        coreTipY
      );
      ctx.bezierCurveTo(
        cx + coreMidW * 0.5 + sway * 0.3,
        nozzleTopY - coreH * 0.75,
        cx + coreMidW,
        nozzleTopY - coreH * 0.35,
        cx + flameBaseW * 0.3,
        nozzleTopY
      );
      ctx.closePath();

      const coreGrad = ctx.createLinearGradient(cx, nozzleTopY, cx, coreTipY);
      coreGrad.addColorStop(0, 'rgba(253, 224, 71, 0.95)');
      coreGrad.addColorStop(1, '#ffffff');
      ctx.fillStyle = coreGrad;
      ctx.fill();
      ctx.restore();
    }

    // 1. Heavy Cast-Iron 2.5D Base (matching reference sketch)
    // A. Conical Bell Flare (sweeping concave curves)
    ctx.beginPath();
    ctx.moveTo(cx - baseW / 2, cyTop);
    ctx.bezierCurveTo(
      cx - baseW * 0.32, cyTop - 1,
      cx - coneTopW * 0.85, coneTopY + 7,
      cx - coneTopW / 2, coneTopY
    );
    ctx.lineTo(cx + coneTopW / 2, coneTopY);
    ctx.bezierCurveTo(
      cx + coneTopW * 0.85, coneTopY + 7,
      cx + baseW * 0.32, cyTop - 1,
      cx + baseW / 2, cyTop
    );
    ctx.stroke();

    // B. Beveled Rim Edge of Foot
    ctx.beginPath();
    ctx.moveTo(cx - baseW / 2, cyTop);
    ctx.lineTo(cx - baseW / 2, cyBot);
    ctx.moveTo(cx + baseW / 2, cyTop);
    ctx.lineTo(cx + baseW / 2, cyBot);
    ctx.stroke();

    // C. Upper rim front ellipse
    ctx.beginPath();
    ctx.ellipse(cx, cyTop, baseW / 2, baseRy, 0, 0, Math.PI);
    ctx.stroke();

    // D. Bottom base front ellipse resting on table
    ctx.beginPath();
    ctx.ellipse(cx, cyBot, baseW / 2, baseRy, 0, 0, Math.PI);
    ctx.stroke();

    // F. Left flare reflection line (hand-drawn sketch accent from reference)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - baseW * 0.34, cyTop - 1);
    ctx.quadraticCurveTo(cx - coneTopW * 0.9, coneTopY + 7, cx - coneTopW * 0.65, coneTopY + 2);
    ctx.strokeStyle = isDark ? 'rgba(248, 250, 252, 0.45)' : 'rgba(17, 24, 39, 0.40)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();

    // 2. Air Collar Sleeve with Vertical Vent Slot
    // A. Lower collar ring (front curve only)
    ctx.beginPath();
    ctx.ellipse(cx, coneTopY, collarW / 2, 2.5, 0, 0, Math.PI);
    ctx.stroke();

    // B. Collar cylinder sides
    ctx.beginPath();
    ctx.moveTo(cx - collarW / 2, collarTopY);
    ctx.lineTo(cx - collarW / 2, coneTopY);
    ctx.moveTo(cx + collarW / 2, collarTopY);
    ctx.lineTo(cx + collarW / 2, coneTopY);
    ctx.stroke();

    // C. Upper collar ring (front curve only)
    ctx.beginPath();
    ctx.ellipse(cx, collarTopY, collarW / 2, 2.5, 0, 0, Math.PI);
    ctx.stroke();

    // D. Vertical Oval Air Aperture Slot (exact from reference)
    ctx.beginPath();
    ctx.ellipse(cx, collarTopY + collarH * 0.5, 2.2, collarH * 0.28, 0, 0, Math.PI * 2);
    ctx.stroke();

    // E. Gas inlet knob / nub on right side
    ctx.beginPath();
    ctx.rect(cx + collarW / 2, collarTopY + collarH * 0.38, 3.2, collarH * 0.28);
    ctx.stroke();

    // 3. Vertical Barrel / Chimney Tube
    ctx.beginPath();
    ctx.moveTo(cx - stemW / 2, collarTopY);
    ctx.lineTo(cx - stemW / 2, nozzleBotY);
    ctx.moveTo(cx + stemW / 2, collarTopY);
    ctx.lineTo(cx + stemW / 2, nozzleBotY);
    ctx.stroke();

    // Left vertical tube highlight streak
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - stemW * 0.25, collarTopY - 2);
    ctx.lineTo(cx - stemW * 0.25, nozzleBotY + 2);
    ctx.strokeStyle = isDark ? 'rgba(248, 250, 252, 0.42)' : 'rgba(17, 24, 39, 0.38)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();

    // 4. Top Nozzle Head (Cup & Orifice)
    // A. Bottom of nozzle cup (front curve only)
    ctx.beginPath();
    ctx.ellipse(cx, nozzleBotY, nozzleW / 2, 2.4, 0, 0, Math.PI);
    ctx.stroke();

    // B. Nozzle cylinder sides
    ctx.beginPath();
    ctx.moveTo(cx - nozzleW / 2, nozzleBotY);
    ctx.lineTo(cx - nozzleW / 2, nozzleTopY);
    ctx.moveTo(cx + nozzleW / 2, nozzleBotY);
    ctx.lineTo(cx + nozzleW / 2, nozzleTopY);
    ctx.stroke();

    // C. Top opening: clean top rim with front bevel curve
    ctx.beginPath();
    ctx.moveTo(cx - nozzleW / 2, nozzleTopY);
    ctx.lineTo(cx + nozzleW / 2, nozzleTopY);
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(cx, nozzleTopY + 2.2, nozzleW / 2, 1.9, 0, 0, Math.PI);
    ctx.stroke();

    // Left nozzle highlight streak
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - nozzleW * 0.3, nozzleBotY - 1);
    ctx.lineTo(cx - nozzleW * 0.3, nozzleTopY + 2);
    ctx.strokeStyle = isDark ? 'rgba(248, 250, 252, 0.42)' : 'rgba(17, 24, 39, 0.38)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    // 5. Permanent Flame Toggle Icon at bottom-right of cast-iron base (no outer box/frame)
    const { btnCenterX, btnCenterY, btnHalf } = getBurnerActionButtonLocalPos(w, h);
    const isOn = Boolean(state?.isOn);
    drawFlameIcon(ctx, btnCenterX, btnCenterY, isDark, isOn, state?.intensity);

    // 6. Intensity label pill ("Χαμηλή", "Μεσαία", "Υψηλή") next to flame button
    const btnWorldX = (worldX ?? 0) + btnCenterX;
    const btnWorldY = (worldY ?? 0) + btnCenterY;
    const isHovered = Boolean(
      hoverPoint && Math.hypot(hoverPoint.x - btnWorldX, hoverPoint.y - btnWorldY) <= 18
    );
    const nowMs = Date.now();
    const noticeTimeLeft = (state?.noticeUntil ?? 0) - nowMs;
    const isNoticeActive = noticeTimeLeft > 0;

    if (isNoticeActive || isHovered) {
      let labelText = tc('Σβηστό', 'Off');
      let themeColor = isDark ? '#94a3b8' : '#64748b';
      let borderColor = 'rgba(148, 163, 184, 0.4)';

      if (isOn) {
        const int = state?.intensity;
        if (int === 'low' || int === 'safety') {
          labelText = tc('Χαμηλή', 'Low');
          themeColor = isDark ? '#fbbf24' : '#d97706';
          borderColor = 'rgba(245, 158, 11, 0.45)';
        } else if (int === 'high' || int === 'roaring') {
          labelText = tc('Υψηλή', 'High');
          themeColor = isDark ? '#fb7185' : '#e11d48';
          borderColor = 'rgba(225, 29, 72, 0.45)';
        } else {
          // medium / normal
          labelText = tc('Μεσαία', 'Medium');
          themeColor = isDark ? '#fb923c' : '#ea580c';
          borderColor = 'rgba(234, 88, 12, 0.45)';
        }
      }

      ctx.save();
      // Smooth fade out in the last 400ms when not hovering
      if (!isHovered && isNoticeActive && noticeTimeLeft < 400) {
        ctx.globalAlpha = Math.max(0, noticeTimeLeft / 400);
      }

      ctx.font = 'bold 9.5px system-ui, sans-serif';
      const textW = ctx.measureText(labelText).width;
      const pillW = textW + 12;
      const pillH = 17;
      const pillX = btnCenterX + btnHalf + 5;
      const pillY = btnCenterY - pillH / 2;
      const r = pillH / 2;

      ctx.beginPath();
      ctx.roundRect(pillX, pillY, pillW, pillH, r);
      ctx.fillStyle = isDark ? 'rgba(15, 23, 42, 0.88)' : 'rgba(255, 255, 255, 0.94)';
      ctx.fill();
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 1.1;
      ctx.stroke();

      ctx.fillStyle = themeColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labelText, pillX + pillW / 2, pillY + pillH / 2 + 0.5);

      ctx.restore();
    }

    ctx.restore();
  }
}

/**
 * 2. Laboratory Tripod - Monochrome line-art with wire gauze crosshatch
 * Supports 2-pass 2.5D optical sandwich:
 * - 'back': Recessed back leg, back half of wire gauze mesh & ceramic disc, back collar arc (behind flame)
 * - 'front': Front half of wire gauze mesh & ceramic disc, front collar arc, front legs (in front of flame)
 * - 'all': Complete tripod in a single pass
 */
export function renderTripod(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  gauzeTempC: number,
  isDark: boolean,
  _isSelected: boolean,
  layer: 'all' | 'apparatus' | 'ui' = 'all',
  customColor?: string,
  part: 'all' | 'back' | 'front' = 'all',
  hasContainerOnTop: boolean = false
): void {
  const strokeColor = customColor || (isDark ? '#f8fafc' : '#111827');
  const cx = w / 2;
  const collarW = w * 0.72;
  // Reduce vertical perspective for a gentler, more authentic 2.5D elevation
  const collarH = Math.round(collarW * 0.15); // ~13px (flatter 2.5D ellipse with Ry ≈ 6.5px)
  const topY = 4;
  const collarCy = topY + collarH * 0.5;
  const collarRx = collarW / 2;
  const collarRy = collarH / 2;
  const legBotY = h - 6;

  const gauzeW = collarW * 0.88;
  const gauzeH = collarH * 0.88;
  const ceramicScale = 0.38;
  const ceramicRx = collarRx * ceramicScale;
  const ceramicRy = collarRy * ceramicScale;

  if (layer === 'all' || layer === 'apparatus') {
    ctx.save();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // -------------------------------------------------------------------------
    // PASS 1: BACK HALF (Rendered BEHIND burner flame)
    // -------------------------------------------------------------------------
    if (part === 'all' || part === 'back') {
      const drawTripodBackBody = (tCtx: CanvasRenderingContext2D) => {
        // 1. Recessed Back Leg (Starts on bottom edge of outer collar, underneath wire gauze)
        const backRatio = 0.26;
        const backStartX = cx - collarRx * backRatio;
        const backStartY = collarCy + collarRy * Math.sqrt(1 - backRatio * backRatio);
        const backEndX = cx - collarW * 0.24;
        const backEndY = legBotY - 6;

        tCtx.save();
        if (hasContainerOnTop) {
          tCtx.filter = 'blur(1.2px)';
        }
        tCtx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.28)' : 'rgba(100, 116, 139, 0.24)';
        tCtx.lineWidth = 1.5;
        tCtx.beginPath();
        tCtx.moveTo(backStartX, backStartY);
        tCtx.lineTo(backEndX, backEndY);
        tCtx.stroke();
        tCtx.restore();

        tCtx.save();
        if (hasContainerOnTop) {
          tCtx.globalAlpha = 0.22;
          tCtx.filter = 'blur(2.6px)';
        }
        const coveredRingStroke = hasContainerOnTop
          ? isDark
            ? 'rgba(203, 213, 225, 0.65)'
            : 'rgba(71, 85, 105, 0.60)'
          : strokeColor;

        // 2. Wire Gauze mesh crosshatch (batched into 1 single stroke!)
        tCtx.save();
        if (part === 'back') {
          tCtx.beginPath();
          tCtx.rect(-w, -h, w * 3, collarCy + h + 0.5);
          tCtx.clip();
        }

        tCtx.beginPath();
        tCtx.ellipse(cx, collarCy, gauzeW / 2, gauzeH / 2, 0, 0, Math.PI * 2);
        tCtx.ellipse(cx, collarCy, ceramicRx, ceramicRy, 0, 0, Math.PI * 2);
        tCtx.clip('evenodd');

        tCtx.strokeStyle = isDark ? 'rgba(203, 213, 225, 0.50)' : 'rgba(71, 85, 105, 0.48)';
        tCtx.lineWidth = 0.8;
        const step = 4;
        tCtx.beginPath();
        for (let x = cx - gauzeW / 2; x <= cx + gauzeW / 2; x += step) {
          tCtx.moveTo(x, topY);
          tCtx.lineTo(x, topY + collarH);
        }
        for (let y = topY; y <= topY + collarH; y += step) {
          tCtx.moveTo(cx - gauzeW / 2, y);
          tCtx.lineTo(cx + gauzeW / 2, y);
        }
        tCtx.stroke();
        tCtx.restore();

        // 3. Central Opening Inner Ring
        tCtx.save();
        tCtx.beginPath();
        if (part === 'back') {
          tCtx.ellipse(cx, collarCy, ceramicRx, ceramicRy, 0, Math.PI, Math.PI * 2);
        } else {
          tCtx.ellipse(cx, collarCy, ceramicRx, ceramicRy, 0, 0, Math.PI * 2);
        }
        tCtx.strokeStyle = coveredRingStroke;
        tCtx.lineWidth = 1.2;
        tCtx.stroke();
        tCtx.restore();

        // 4. Back Arc of Circular Top Collar Ring
        tCtx.save();
        tCtx.strokeStyle = coveredRingStroke;
        tCtx.lineWidth = 2.2;
        tCtx.lineCap = 'round';
        tCtx.lineJoin = 'round';
        tCtx.beginPath();
        if (part === 'back') {
          tCtx.ellipse(cx, collarCy, collarRx, collarRy, 0, Math.PI, Math.PI * 2);
        } else {
          tCtx.ellipse(cx, collarCy, collarRx, collarRy, 0, 0, Math.PI * 2);
        }
        tCtx.stroke();
        tCtx.restore();

        tCtx.restore();
      };

      if (hasContainerOnTop) {
        const tripodBackKey = `${w}|${h}|${isDark ? 1 : 0}|${strokeColor}|${part}|1`;
        renderWithOffscreenBlurCache(
          ctx,
          `tripod-back-${w}-${h}-${part}-${layer}`,
          tripodBackKey,
          w,
          h,
          12,
          12,
          drawTripodBackBody
        );
      } else {
        drawTripodBackBody(ctx);
      }
    }

    // -------------------------------------------------------------------------
    // PASS 2: FRONT HALF (Rendered IN FRONT OF burner flame)
    // -------------------------------------------------------------------------
    if (part === 'all' || part === 'front') {
      if (part === 'front') {
        const drawTripodFrontGauze = (tCtx: CanvasRenderingContext2D) => {
          tCtx.save();
          if (hasContainerOnTop) {
            tCtx.globalAlpha = 0.22;
            tCtx.filter = 'blur(2.6px)';
          }
          const coveredFrontRingStroke = hasContainerOnTop
            ? isDark
              ? 'rgba(203, 213, 225, 0.65)'
              : 'rgba(71, 85, 105, 0.60)'
            : strokeColor;

          tCtx.save();
          tCtx.beginPath();
          tCtx.rect(-w, collarCy - 0.5, w * 3, h * 2);
          tCtx.clip();

          tCtx.beginPath();
          tCtx.ellipse(cx, collarCy, gauzeW / 2, gauzeH / 2, 0, 0, Math.PI * 2);
          tCtx.ellipse(cx, collarCy, ceramicRx, ceramicRy, 0, 0, Math.PI * 2);
          tCtx.clip('evenodd');

          tCtx.strokeStyle = isDark ? 'rgba(203, 213, 225, 0.50)' : 'rgba(71, 85, 105, 0.48)';
          tCtx.lineWidth = 0.8;
          const step = 4;
          tCtx.beginPath();
          for (let x = cx - gauzeW / 2; x <= cx + gauzeW / 2; x += step) {
            tCtx.moveTo(x, topY);
            tCtx.lineTo(x, topY + collarH);
          }
          for (let y = topY; y <= topY + collarH; y += step) {
            tCtx.moveTo(cx - gauzeW / 2, y);
            tCtx.lineTo(cx + gauzeW / 2, y);
          }
          tCtx.stroke();
          tCtx.restore();

          tCtx.save();
          tCtx.beginPath();
          tCtx.ellipse(cx, collarCy, ceramicRx, ceramicRy, 0, 0, Math.PI);
          tCtx.strokeStyle = coveredFrontRingStroke;
          tCtx.lineWidth = 1.2;
          tCtx.stroke();
          tCtx.restore();

          tCtx.restore();
        };

        if (hasContainerOnTop) {
          const tripodFrontKey = `${w}|${h}|${isDark ? 1 : 0}|${strokeColor}|front|1`;
          renderWithOffscreenBlurCache(
            ctx,
            `tripod-front-${w}-${h}-${layer}`,
            tripodFrontKey,
            w,
            h,
            12,
            12,
            drawTripodFrontGauze
          );
        } else {
          drawTripodFrontGauze(ctx);
        }

        // Front Arc of Circular Top Collar Ring (from 0 to PI) - remains 100% sharp as the foreground lip!
        ctx.save();
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.ellipse(cx, collarCy, collarRx, collarRy, 0, 0, Math.PI);
        ctx.stroke();
        ctx.restore();
      }

      // 5. Front Left and Front Right Legs (crisp foreground line-art)
      const frontRatio = 0.82;
      const frontYOffset = collarRy * Math.sqrt(1 - frontRatio * frontRatio);
      const leftStartX = cx - collarRx * frontRatio;
      const leftStartY = collarCy + frontYOffset;
      const leftEndX = cx - collarW * 0.62;

      const rightStartX = cx + collarRx * frontRatio;
      const rightStartY = collarCy + frontYOffset;
      const rightEndX = cx + collarW * 0.62;

      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(leftStartX, leftStartY);
      ctx.lineTo(leftEndX, legBotY);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(rightStartX, rightStartY);
      ctx.lineTo(rightEndX, legBotY);
      ctx.stroke();
    }

    ctx.restore();
  }
}

/**
 * Ephemeral Volume Fill Feedback for container droplet clicks (1.5s fade out).
 */
