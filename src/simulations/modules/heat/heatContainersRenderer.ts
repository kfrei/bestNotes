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
  computeEffectiveOuterRimLocalY,
  containerFillFeedbackMap,
  containerSloshMap,
  drawContainerLiquidPillBadge,
  getContainerActionButtonsLocalPos,
  getLiquidShortGreekName,
  getLiquidSurfaceProfile,
  isContainerSubmerged,
  lerpColor,
  renderWithOffscreenBlurCache,
  updateAndGetSloshAngle,
} from './heatRendererHelpers';
import { renderLiquidBody } from './heatBurnerAndTripodRenderer';
import {
  renderBoilingBubbles,
  renderSteam,
  renderThermalConvection,
} from './heatThermometerAndEffectsRenderer';

export function renderContainerLetterBadge(
  ctx: CanvasRenderingContext2D,
  letter: string,
  color: string,
  badgeX: number,
  badgeY: number,
  isDark: boolean,
  isNestedInOuterVessel: boolean = false,
  isSubmergedInOuterLiquid: boolean = false,
  outerLiquidType?: LiquidType,
  isDoubleNested: boolean = false
): void {
  const drawBadge = (targetCtx: CanvasRenderingContext2D, cx: number, cy: number) => {
    targetCtx.save();
    if (isNestedInOuterVessel) {
      if (isDoubleNested) {
        if (isSubmergedInOuterLiquid) {
          if (outerLiquidType === 'milk') {
            targetCtx.globalAlpha = 0.22;
            targetCtx.filter = 'blur(2.6px)';
          } else if (outerLiquidType === 'oil') {
            targetCtx.globalAlpha = 0.30;
            targetCtx.filter = 'blur(2.2px)';
          } else {
            targetCtx.globalAlpha = 0.40;
            targetCtx.filter = 'blur(1.9px)';
          }
        } else {
          targetCtx.globalAlpha = 0.50;
          targetCtx.filter = 'blur(1.4px)';
        }
      } else if (isSubmergedInOuterLiquid) {
        if (outerLiquidType === 'milk') {
          targetCtx.globalAlpha = 0.36;
          targetCtx.filter = 'blur(1.7px)';
        } else if (outerLiquidType === 'oil') {
          targetCtx.globalAlpha = 0.50;
          targetCtx.filter = 'blur(1.35px)';
        } else {
          targetCtx.globalAlpha = 0.62;
          targetCtx.filter = 'blur(1.1px)';
        }
      } else {
        targetCtx.globalAlpha = 0.72;
        targetCtx.filter = 'blur(0.85px)';
      }
    }
    const r = 7.5;
    targetCtx.beginPath();
    targetCtx.arc(cx, cy, r, 0, Math.PI * 2);
    targetCtx.fillStyle = isDark ? 'rgba(15, 23, 42, 0.76)' : 'rgba(255, 255, 255, 0.88)';
    targetCtx.fill();
    targetCtx.strokeStyle = color;
    targetCtx.lineWidth = 1.35;
    targetCtx.stroke();

    targetCtx.fillStyle = color;
    targetCtx.font = 'bold 9.5px system-ui, sans-serif';
    targetCtx.textAlign = 'center';
    targetCtx.textBaseline = 'middle';
    targetCtx.fillText(letter, cx, cy + 0.5);
    targetCtx.restore();
  };

  if (!isNestedInOuterVessel) {
    drawBadge(ctx, badgeX, badgeY);
    return;
  }

  ctx.save();
  ctx.translate(badgeX - 10, badgeY - 10);
  const badgeCacheId = `badge-${letter}-${color}-${isDark ? 1 : 0}`;
  const badgeCacheKey = `${letter}|${color}|${isDark ? 1 : 0}|${isDoubleNested ? 1 : 0}|${isSubmergedInOuterLiquid ? 1 : 0}|${outerLiquidType || ''}`;
  renderWithOffscreenBlurCache(ctx, badgeCacheId, badgeCacheKey, 20, 20, 8, 8, (offCtx) => {
    drawBadge(offCtx, 10, 10);
  });
  ctx.restore();
}

/**
 * Renders the container front rim / collar in front of any dipped thermometers,
 * so the vessel's rim line (χείλος) is always in front of the thermometer stem.
 */
export function renderContainerFrontRim(
  ctx: CanvasRenderingContext2D,
  obj: HeatObject,
  isDark: boolean,
  crossingThermometers: HeatObject[],
  hasCrossingNestedVessel: boolean = false,
  customOutlineColor?: string
): void {
  if (crossingThermometers.length === 0 && !hasCrossingNestedVessel) return;
  const strokeColor = customOutlineColor || obj.strokeColor || (isDark ? '#f8fafc' : '#111827');
  const pad = 8;
  const bw = obj.width - pad * 2;
  const x = pad;
  const y = pad + 4;
  const beadH = 3.5;

  ctx.save();
  ctx.translate(obj.x, obj.y);

  // 1. Over any thermometer stems crossing this container's rim, fill the 3.5px glass bead
  //    so the thermometer stem & colored column are masked behind the rim
  if (crossingThermometers.length > 0) {
    ctx.save();
    ctx.beginPath();
    for (const t of crossingThermometers) {
      const localTx = t.x - obj.x;
      ctx.rect(localTx - 4, y - 4, t.width + 8, beadH + 10);
    }
    ctx.clip();

    if (obj.type === 'beaker' || obj.type === 'wide-basin') {
      const spoutW = obj.type === 'beaker' ? 12 : 10;
      ctx.beginPath();
      ctx.moveTo(x - spoutW, y + 1.5);
      ctx.lineTo(x, y);
      ctx.lineTo(x + bw, y);
      ctx.arc(x + bw, y + beadH / 2, beadH / 2, -Math.PI / 2, Math.PI / 2);
      ctx.lineTo(x, y + beadH);
      ctx.lineTo(x - spoutW, y + 1.5);
      ctx.closePath();
      ctx.fillStyle = isDark ? 'rgba(15, 23, 42, 0.92)' : 'rgba(255, 255, 255, 0.92)';
      ctx.fill();
    } else if (obj.type === 'flask') {
      const cx = x + bw / 2;
      const neckW = bw * 0.30;
      const collarH = 4.5;
      const collarExt = 3.5;
      const collarLeft = cx - neckW / 2 - collarExt;
      const collarRight = cx + neckW / 2 + collarExt;
      ctx.beginPath();
      ctx.roundRect(collarLeft, y, collarRight - collarLeft, collarH, collarH / 2);
      ctx.fillStyle = isDark ? 'rgba(15, 23, 42, 0.92)' : 'rgba(255, 255, 255, 0.92)';
      ctx.fill();
    }
    ctx.restore();
  }

  // 2. Draw the crisp front rim contour & lip bead line across the container mouth
  //    so the outer container's rim is ALWAYS in front of both dipped thermometers and nested inner containers!
  if (!hasCrossingNestedVessel && crossingThermometers.length > 0) {
    ctx.beginPath();
    for (const t of crossingThermometers) {
      const localTx = t.x - obj.x;
      ctx.rect(localTx - 4, y - 4, t.width + 8, beadH + 10);
    }
    ctx.clip();
  }

  if (obj.type === 'beaker' || obj.type === 'wide-basin') {
    const spoutW = obj.type === 'beaker' ? 12 : 10;

    // Top horizontal rim stroke (in front of inner containers and thermometers)
    ctx.beginPath();
    ctx.moveTo(x - spoutW, y + 1.5);
    ctx.lineTo(x, y);
    ctx.lineTo(x + bw, y);
    ctx.arc(x + bw, y + beadH / 2, beadH / 2, -Math.PI / 2, Math.PI / 2);
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Rolled glass lip bead line right beneath top rim
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, y + beadH);
    ctx.lineTo(x + bw, y + beadH);
    ctx.strokeStyle = strokeColor;
    ctx.globalAlpha *= 0.42;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();
  } else if (obj.type === 'flask') {
    const cx = x + bw / 2;
    const neckW = bw * 0.30;
    const collarH = 4.5;
    const collarExt = 3.5;
    const collarLeft = cx - neckW / 2 - collarExt;
    const collarRight = cx + neckW / 2 + collarExt;

    ctx.beginPath();
    ctx.roundRect(collarLeft, y, collarRight - collarLeft, collarH, collarH / 2);
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  ctx.restore();
}


export function drawDropletIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  isDark: boolean,
  isIntense: boolean,
  liquidType: LiquidType = 'water',
  customOutlineColor?: string
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  // Pointed top tip
  ctx.moveTo(0, -6.5);
  // Curve down right
  ctx.bezierCurveTo(3.2, -2.4, 4.8, 1.0, 4.8, 3.0);
  // Bottom rounded base
  ctx.bezierCurveTo(4.8, 5.8, 2.7, 6.8, 0, 6.8);
  ctx.bezierCurveTo(-2.7, 6.8, -4.8, 5.8, -4.8, 3.0);
  // Curve up left to tip
  ctx.bezierCurveTo(-4.8, 1.0, -3.2, -2.4, 0, -6.5);
  ctx.closePath();

  // Color matches the liquid contents of the container, slightly softer/fainter ("ισως λιγο πιο αχνο")
  let fillCol: string;
  let strokeCol: string;
  let shadowCol = 'transparent';

  if (liquidType === 'oil') {
    // Olive Oil: Golden-lime green hue
    if (isIntense) {
      fillCol = isDark ? 'rgba(163, 230, 53, 0.35)' : 'rgba(190, 242, 100, 0.45)';
      strokeCol = isDark ? '#a3e635' : 'rgba(101, 163, 13, 0.88)';
      shadowCol = 'rgba(132, 204, 22, 0.25)';
    } else {
      fillCol = isDark ? 'rgba(163, 230, 53, 0.12)' : 'rgba(217, 249, 157, 0.22)';
      strokeCol = isDark ? 'rgba(241, 245, 249, 0.85)' : '#475569';
    }
  } else if (liquidType === 'milk') {
    // Milk: Soft slate-grey stroke with milky off-white fill
    if (isIntense) {
      fillCol = isDark ? 'rgba(226, 232, 240, 0.40)' : 'rgba(241, 245, 249, 0.80)';
      strokeCol = isDark ? 'rgba(203, 213, 225, 0.90)' : 'rgba(100, 116, 139, 0.82)';
      shadowCol = 'rgba(148, 163, 184, 0.20)';
    } else {
      fillCol = isDark ? 'rgba(226, 232, 240, 0.12)' : 'rgba(241, 245, 249, 0.30)';
      strokeCol = isDark ? 'rgba(241, 245, 249, 0.85)' : '#475569';
    }
  } else {
    // Water: Soft sky blue / cyan, paler and more delicate than previous dark blue
    if (isIntense) {
      fillCol = isDark ? 'rgba(56, 189, 248, 0.40)' : 'rgba(125, 211, 252, 0.42)';
      strokeCol = isDark ? '#38bdf8' : 'rgba(2, 132, 199, 0.82)';
      shadowCol = 'rgba(56, 189, 248, 0.25)';
    } else {
      fillCol = isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(186, 230, 253, 0.22)';
      strokeCol = isDark ? 'rgba(241, 245, 249, 0.85)' : '#475569';
    }
  }

  if (customOutlineColor) {
    strokeCol = customOutlineColor;
  }

  ctx.fillStyle = fillCol;
  ctx.fill();

  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = isIntense ? 1.5 : 1.25;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();

  ctx.restore();
}

/**
 * Standalone flame icon: slightly larger, darker grey outline,
 * very pale soft pink inside when OFF, more intense vibrant pink/coral when ON/pressed.
 * (No box, no frame, no white background).
 */
export function drawFlameIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  isDark: boolean,
  isOn: boolean,
  intensity?: FlameIntensity
): void {
  ctx.save();
  ctx.translate(cx, cy);

  ctx.beginPath();
  ctx.moveTo(0.5, -7.0);
  // Right convex curve going down
  ctx.bezierCurveTo(3.1, -3.2, 4.6, 0.5, 3.9, 3.5);
  ctx.bezierCurveTo(3.2, 5.9, 0.3, 7.0, -2.4, 5.9);
  // Bottom left curve
  ctx.bezierCurveTo(-4.6, 4.9, -5.0, 2.7, -3.9, 0.8);
  // Inward flick / notch on left
  ctx.bezierCurveTo(-2.8, -0.4, -1.5, 0.0, -1.9, 1.8);
  // Curving up to top tip
  ctx.bezierCurveTo(-2.2, -1.3, -1.1, -4.0, 0.5, -7.0);
  ctx.closePath();

  const isLow = intensity === 'low' || intensity === 'safety';
  const isHigh = intensity === 'high' || intensity === 'roaring';

  let fillCol: string;
  let strokeCol: string;
  let shadowCol = 'transparent';

  if (!isOn) {
    fillCol = isDark ? 'rgba(251, 113, 133, 0.22)' : 'rgba(254, 205, 211, 0.45)';
    strokeCol = isDark ? 'rgba(241, 245, 249, 0.85)' : '#475569';
  } else if (isLow) {
    fillCol = isDark ? 'rgba(251, 191, 36, 0.70)' : 'rgba(245, 158, 11, 0.65)';
    strokeCol = isDark ? '#fbbf24' : '#d97706';
    shadowCol = 'rgba(245, 158, 11, 0.45)';
  } else if (isHigh) {
    fillCol = isDark ? 'rgba(244, 63, 94, 0.85)' : 'rgba(225, 29, 72, 0.80)';
    strokeCol = isDark ? '#fb7185' : '#e11d48';
    shadowCol = 'rgba(225, 29, 72, 0.55)';
  } else {
    // Medium
    fillCol = isDark ? 'rgba(251, 113, 133, 0.70)' : 'rgba(244, 63, 94, 0.65)';
    strokeCol = isDark ? '#fb7185' : '#e11d48';
    shadowCol = 'rgba(244, 63, 94, 0.45)';
  }

  ctx.fillStyle = fillCol;
  ctx.fill();

  if (isOn && shadowCol !== 'transparent') {
    ctx.strokeStyle = shadowCol;
    ctx.lineWidth = 3.2;
    ctx.stroke();
  }
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = isOn ? 1.5 : 1.3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();

  ctx.restore();
}

/**
 * Standalone pencil icon: slightly larger, darker grey outline.
 * (No box, no frame, no white background).
 */
export function drawPencilIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  isDark: boolean,
  customOutlineColor?: string
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-Math.PI / 4); // tilted 45 degrees
  ctx.beginPath();
  // Pencil body
  ctx.rect(-2.2, -4.2, 4.4, 6.8);
  // Pointed lead tip
  ctx.moveTo(-2.2, 2.6);
  ctx.lineTo(0, 6.2);
  ctx.lineTo(2.2, 2.6);
  // Eraser / ferrule division line
  ctx.moveTo(-2.2, -2.1);
  ctx.lineTo(2.2, -2.1);

  ctx.strokeStyle = customOutlineColor || (isDark ? 'rgba(241, 245, 249, 0.85)' : '#475569');
  ctx.lineWidth = 1.3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

/**
 * Standalone Graph Action Icon (diagonal line with zig-zag trend curve 📈)
 * Placed above the pencil icon ("πανω απο μολυβο").
 */
export function drawGraphIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  isDark: boolean,
  isActive: boolean,
  customOutlineColor?: string
): void {
  ctx.save();
  ctx.translate(cx, cy);

  if (isActive) {
    ctx.beginPath();
    ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
    ctx.fillStyle = isDark ? 'rgba(99, 102, 241, 0.28)' : 'rgba(99, 102, 241, 0.16)';
    ctx.fill();
  }

  // Diagonal line with zig-zag (📈 trendline graph)
  ctx.beginPath();
  ctx.moveTo(-5.5, 4.0);
  ctx.lineTo(-2.0, -0.5);
  ctx.lineTo(0.5, 2.2);
  ctx.lineTo(5.5, -4.5);

  const iconStroke =
    customOutlineColor ||
    (isActive
      ? isDark
        ? '#818cf8'
        : '#4f46e5'
      : isDark
      ? 'rgba(241, 245, 249, 0.85)'
      : '#475569');

  ctx.strokeStyle = iconStroke;
  ctx.lineWidth = isActive ? 1.5 : 1.35;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Small dot on apex
  ctx.beginPath();
  ctx.arc(5.5, -4.5, 1.1, 0, Math.PI * 2);
  ctx.fillStyle = iconStroke;
  ctx.fill();

  ctx.restore();
}

/**
 * Renders the 3 permanent discreet standalone icons (Droplet, Pencil, and Graph)
 * and the ephemeral 1.5s fade-out volume badge for containers.
 * NO outer frame boxes, NO white background!
 */
export function renderContainerActionButtons(
  ctx: CanvasRenderingContext2D,
  objId: string | undefined,
  w: number,
  h: number,
  isDark: boolean,
  state?: HeatContainerState,
  isGraphActive?: boolean,
  isSubmerged?: boolean,
  containerType?: string,
  outerRimLocalY?: number | null,
  customOutlineColor?: string
): void {
  const { dropletX, dropletY, pencilX, pencilY, graphX, graphY } =
    getContainerActionButtonsLocalPos(w, h, isSubmerged, containerType, outerRimLocalY);

  const feedback = objId ? containerFillFeedbackMap.get(objId) : undefined;
  const isFilled = Boolean(state && state.volumeMl > 0);
  const isDropletIntense = isFilled || Boolean(feedback);
  const liquidType: LiquidType = state?.liquidType || 'water';

  // 1. Standalone Droplet Icon (interior fill matches liquid contents; outline matches container outline)
  drawDropletIcon(ctx, dropletX, dropletY, isDark, isDropletIntense, liquidType, customOutlineColor);

  // 2. Standalone Pencil Icon (outline matches container outline)
  drawPencilIcon(ctx, pencilX, pencilY, isDark, customOutlineColor);

  // 3. Standalone Graph Icon (diagonal line with zig-zag curve above pencil; outline matches container outline)
  drawGraphIcon(ctx, graphX, graphY, isDark, Boolean(isGraphActive), customOutlineColor);

  // 4. Ephemeral 1.5s Fade-out Volume Feedback Badge (for touch / tap when not hovering)
  if (objId && feedback) {
    const now = performance.now();
    const elapsed = now - feedback.startTime;
    const totalDuration = 1500;
    const fadeDuration = 450;

    if (elapsed >= totalDuration) {
      containerFillFeedbackMap.delete(objId);
    } else {
      let alpha = 1.0;
      if (elapsed > totalDuration - fadeDuration) {
        alpha = Math.max(0, (totalDuration - elapsed) / fadeDuration);
      }
      ctx.save();
      ctx.globalAlpha = alpha;
      drawContainerLiquidPillBadge(
        ctx,
        feedback.volumeMl,
        liquidType,
        'right',
        dropletX + 9,
        dropletY,
        isDark,
        customOutlineColor
      );
      ctx.restore();
    }
  }
}

/**
 * Core physical drawing of beaker: liquid fill & outer glass lines.
 */
export function drawBeakerPhysical(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  x: number,
  y: number,
  bw: number,
  bh: number,
  cornerR: number,
  botCurve: number,
  spoutW: number,
  beadH: number,
  state: HeatContainerState | undefined,
  liquidType: LiquidType,
  vol: number,
  liquidH: number,
  liquidTopY: number,
  strokeColor: string,
  isDark: boolean,
  objId?: string,
  objX?: number,
  objY?: number,
  layer: 'all' | 'apparatus' | 'ui' = 'all',
  isSubmergedPass: boolean = false
): void {
  const span = bw - 2 * cornerR;

  // 0. Subtle Borosilicate Glass Body Sheen (so even when empty or above the liquid, the vessel looks like real glass!)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x - spoutW, y + 1.5);
  ctx.lineTo(x, y);
  ctx.lineTo(x + bw, y);
  ctx.arc(x + bw, y + beadH / 2, beadH / 2, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(x + bw, y + bh - cornerR);
  ctx.quadraticCurveTo(x + bw, y + bh, x + bw - cornerR, y + bh + botCurve * 0.25);
  ctx.bezierCurveTo(
    x + bw - cornerR - span * 0.28,
    y + bh + botCurve * 1.25,
    x + cornerR + span * 0.28,
    y + bh + botCurve * 1.25,
    x + cornerR,
    y + bh + botCurve * 0.25
  );
  ctx.quadraticCurveTo(x, y + bh, x, y + bh - cornerR);
  ctx.lineTo(x, y + 13);
  ctx.lineTo(x - spoutW, y + 1.5);
  ctx.closePath();

  const glassBodyGrad = ctx.createLinearGradient(x, y, x + bw, y);
  if (isDark) {
    glassBodyGrad.addColorStop(0, 'rgba(148, 163, 184, 0.16)');
    glassBodyGrad.addColorStop(0.18, 'rgba(203, 213, 225, 0.10)');
    glassBodyGrad.addColorStop(0.55, 'rgba(148, 163, 184, 0.06)');
    glassBodyGrad.addColorStop(0.88, 'rgba(226, 232, 240, 0.14)');
    glassBodyGrad.addColorStop(1, 'rgba(148, 163, 184, 0.18)');
  } else {
    glassBodyGrad.addColorStop(0, 'rgba(226, 232, 240, 0.36)');
    glassBodyGrad.addColorStop(0.16, 'rgba(255, 255, 255, 0.46)');
    glassBodyGrad.addColorStop(0.52, 'rgba(241, 245, 249, 0.26)');
    glassBodyGrad.addColorStop(0.86, 'rgba(255, 255, 255, 0.48)');
    glassBodyGrad.addColorStop(1, 'rgba(226, 232, 240, 0.34)');
  }
  ctx.fillStyle = glassBodyGrad;
  ctx.fill();
  ctx.restore();

  // Draw Liquid Fill if volume > 0 - Dynamic wave/slosh surface + perfectly filling curved base
  if (vol > 0 && liquidH > 2) {
    const surface = getLiquidSurfaceProfile(
      objId,
      objX ?? x,
      objY ?? y,
      x,
      bw,
      liquidTopY,
      liquidH,
      state?.temperature ?? 20,
      state?.isBoiling ?? false,
      state?.boilingIntensity ?? 0,
      performance.now()
    );

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(surface[0].x, surface[0].y);
    for (let i = 1; i < surface.length; i++) {
      ctx.lineTo(surface[i].x, surface[i].y);
    }
    ctx.lineTo(x + bw, y + bh - cornerR);
    ctx.quadraticCurveTo(x + bw, y + bh, x + bw - cornerR, y + bh + botCurve * 0.25);
    ctx.bezierCurveTo(
      x + bw - cornerR - span * 0.28,
      y + bh + botCurve * 1.25,
      x + cornerR + span * 0.28,
      y + bh + botCurve * 1.25,
      x + cornerR,
      y + bh + botCurve * 0.25
    );
    ctx.quadraticCurveTo(x, y + bh, x, y + bh - cornerR);
    ctx.lineTo(surface[0].x, surface[0].y);
    ctx.closePath();
    ctx.clip();

    renderLiquidBody(ctx, liquidType, x, liquidTopY, bw, liquidH, y + bh + botCurve, 0, x - 4, x + bw + 4, surface);

    // Staged animated thermal convection, rising bubbles & billowing steam
    if (layer !== 'apparatus' && !isSubmergedPass) {
      const temp = state?.temperature ?? 20;
      const isBoil = Boolean(state?.isBoiling || temp >= 98);
      const intensity = state?.boilingIntensity ?? (temp >= 98 ? 0.85 : 0);
      const nowMs = performance.now();

      // 1. Thermal Convection Currents (bottom to top, staged from 50°C with graded motion)
      if (temp >= 50) {
        renderThermalConvection(ctx, x, liquidTopY, bw, liquidH, y + bh + botCurve, temp, liquidType, nowMs);
      }

      // 2. Rising Bubbles (starts very small at 80°C, growing towards 90°C+)
      if (temp >= 80 || isBoil) {
        renderBoilingBubbles(ctx, x, liquidTopY, bw, liquidH, temp, isBoil, intensity, nowMs);
      }

      // 3. Billowing Steam (rising above the liquid into the air - only on emergent pass)
      if (temp >= 58 || isBoil) {
        renderSteam(ctx, x + bw / 2, liquidTopY - 4, bw, temp, isBoil, intensity, nowMs);
      }
    } else if (isSubmergedPass && layer !== 'apparatus') {
      const temp = state?.temperature ?? 20;
      const isBoil = Boolean(state?.isBoiling || temp >= 98);
      const intensity = state?.boilingIntensity ?? (temp >= 98 ? 0.85 : 0);
      const nowMs = performance.now();
      if (temp >= 50) {
        renderThermalConvection(ctx, x, liquidTopY, bw, liquidH, y + bh + botCurve, temp, liquidType, nowMs);
      }
      if (temp >= 80 || isBoil) {
        renderBoilingBubbles(ctx, x, liquidTopY, bw, liquidH, temp, isBoil, intensity, nowMs);
      }
    }

    ctx.restore();
  }

  // Outer Glass Beaker Path
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = isSubmergedPass ? 1.6 : 2.0;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  // Spout top tip
  ctx.moveTo(x - spoutW, y + 1.5);
  // Spout top edge blending into horizontal rim
  ctx.lineTo(x, y);
  // Top horizontal rim
  ctx.lineTo(x + bw, y);
  // Rolled right rim bead corner
  ctx.arc(x + bw, y + beadH / 2, beadH / 2, -Math.PI / 2, Math.PI / 2);
  // Right vertical wall
  ctx.lineTo(x + bw, y + bh - cornerR);
  // Bottom right rounded corner
  ctx.quadraticCurveTo(x + bw, y + bh, x + bw - cornerR, y + bh + botCurve * 0.25);
  // Subtle 2.5D downward curved base (matching tripod wire gauze ring curvature)
  ctx.bezierCurveTo(
    x + bw - cornerR - span * 0.28,
    y + bh + botCurve * 1.25,
    x + cornerR + span * 0.28,
    y + bh + botCurve * 1.25,
    x + cornerR,
    y + bh + botCurve * 0.25
  );
  // Bottom left rounded corner
  ctx.quadraticCurveTo(x, y + bh, x, y + bh - cornerR);
  // Left vertical wall up to spout start
  ctx.lineTo(x, y + 13);
  // Spout lower diagonal edge
  ctx.lineTo(x - spoutW, y + 1.5);
  ctx.stroke();

  // Rolled glass lip bead line (horizontal line right beneath top rim - only on emergent pass)
  if (!isSubmergedPass) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, y + beadH);
    ctx.lineTo(x + bw, y + beadH);
    ctx.strokeStyle = strokeColor;
    ctx.globalAlpha *= 0.42;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();

    // Vertical glass reflection sheen strip on right side
    const reflectGrad = ctx.createLinearGradient(x + bw - 12, y, x + bw - 3, y);
    reflectGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    reflectGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.35)');
    reflectGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = reflectGrad;
    ctx.fillRect(x + bw - 12, y + beadH + 2, 9, bh - beadH - cornerR - 2);
  }
}

/**
 * 3. Borosilicate Glass Beaker - Plain clean glass (NO measurement lines) matching the hand-drawn sketch
 */
export function renderBeaker(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: HeatContainerState | undefined,
  isDark: boolean,
  isSelected: boolean,
  layer: 'all' | 'apparatus' | 'ui' = 'all',
  customColor?: string,
  objId?: string,
  objX?: number,
  objY?: number,
  parentBasin?: HeatObject,
  isGraphActive?: boolean,
  letter?: string,
  color?: string,
  _allObjects?: HeatObject[]
): void {
  const strokeColor = customColor || (isDark ? '#f8fafc' : '#111827');
  const pad = 8;
  const bw = w - pad * 2;
  const bh = h - pad * 2 - 6;
  const x = pad;
  const y = pad + 4;
  const beadH = 3.5;
  const cornerR = 9;
  const spoutW = 12;
  // Subtle 2.5D downward curve for container bottom to match tripod base perspective
  const botCurve = Math.round(bw * 0.055);

  const vol = state?.volumeMl ?? 0;
  const cap = state?.capacityMl ?? 500;
  const liquidType = state?.liquidType ?? 'water';

  // Headspace gap at 100% capacity: reduced to ~40% of previous gap so liquid is much closer to the rim
  const fullHeadspace = (0.14 * bh + 8.6) * 0.40;
  const fillRatio = Math.max(0, Math.min(1.0, vol / cap));
  const liquidH = Math.max(0, (bh - fullHeadspace) * fillRatio);
  const liquidTopY = y + bh - liquidH;

  // Submerged calculation if placed inside another vessel / water bath
  const grandParentBasin =
    parentBasin && _allObjects ? findParentVessel(parentBasin, _allObjects) : undefined;
  const isDoubleNested = Boolean(grandParentBasin);
  let basinWaterLocalY: number | null = null;
  let isSubmerged = false;
  if (parentBasin && parentBasin.containerState && parentBasin.containerState.volumeMl > 0) {
    const bcs = parentBasin.containerState;
    const bFillRatio = Math.max(0, Math.min(1.0, bcs.volumeMl / bcs.capacityMl));
    const bPad = 8;
    const bBh = parentBasin.height - bPad * 2 - 6;
    const isBasin = parentBasin.type === 'wide-basin';
    const bHeadspace = isBasin ? (0.15 * bBh + 8.5) * 0.40 : (0.14 * bBh + 8.6) * 0.40;
    const bLiquidH = Math.max(0, (bBh - bHeadspace) * bFillRatio);
    const bLiquidTopY = bPad + 4 + bBh - bLiquidH;
    const basinWaterGlobalY = parentBasin.y + bLiquidTopY;
    basinWaterLocalY = basinWaterGlobalY - (objY ?? 0);
    isSubmerged = basinWaterLocalY < y + bh + botCurve;
  } else if (parentBasin) {
    const bPad = 8;
    const basinRimGlobalY = parentBasin.y + bPad + 4;
    const basinRimLocalY = basinRimGlobalY - (objY ?? 0);
    if (basinRimLocalY < y + bh + botCurve) {
      isSubmerged = true;
    }
  }

  // 1. Physical Beaker & Liquid Body (apparatus / all)
  if (layer === 'all' || layer === 'apparatus') {
    ctx.save();

    if (!isSubmerged) {
      // Normal Sharp Render
      drawBeakerPhysical(
        ctx, w, h, x, y, bw, bh, cornerR, botCurve, spoutW, beadH,
        state, liquidType, vol, liquidH, liquidTopY, strokeColor, isDark,
        objId, objX, objY, layer, false
      );
    } else {
      const bcs = parentBasin?.containerState;
      const mySlosh = objId ? containerSloshMap.get(objId) : undefined;
      const pSlosh = parentBasin?.id ? containerSloshMap.get(parentBasin.id) : undefined;
      const isActivelySloshing =
        Boolean(mySlosh && (Math.abs(mySlosh.sloshAngle) > 0.002 || Math.abs(mySlosh.sloshAngularVel) > 0.005)) ||
        Boolean(pSlosh && (Math.abs(pSlosh.sloshAngle) > 0.002 || Math.abs(pSlosh.sloshAngularVel) > 0.005));
      const sloshTick = isActivelySloshing ? Math.floor(performance.now() / 90) : 0;
      const tempBucket = Math.round((state?.temperature ?? 20) / 3);
      const cacheId = `beaker-${objId || 'anon'}-${layer}`;
      const cacheKey = `${w}|${h}|${Math.round(objX ?? 0)}|${Math.round(objY ?? 0)}|${Math.round(vol)}|${liquidType}|${tempBucket}|${strokeColor}|${isDark ? 1 : 0}|${isDoubleNested ? 1 : 0}|${parentBasin?.id || ''}|${Math.round(parentBasin?.x ?? 0)}|${Math.round(parentBasin?.y ?? 0)}|${parentBasin?.width ?? 0}|${parentBasin?.height ?? 0}|${Math.round(bcs?.volumeMl ?? 0)}|${bcs?.liquidType || ''}|${sloshTick}`;

      renderWithOffscreenBlurCache(ctx, cacheId, cacheKey, w, h, 30, 35, (offCtx) => {
        if (basinWaterLocalY === null) {
          // Nested inside an EMPTY outer container:
          // Above outer container rim -> 100% sharp; Below outer container rim -> softened behind outer glass wall!
          const bPad = 8;
          const basinRimLocalY = parentBasin!.y + bPad + 4 - (objY ?? 0);
          const splitY = Math.max(y, basinRimLocalY);

          if (splitY > y) {
            offCtx.save();
            offCtx.beginPath();
            offCtx.rect(-30, -30, w + 60, splitY + 30);
            offCtx.clip();
            drawBeakerPhysical(
              offCtx, w, h, x, y, bw, bh, cornerR, botCurve, spoutW, beadH,
              state, liquidType, vol, liquidH, liquidTopY, strokeColor, isDark,
              objId, objX, objY, layer, false
            );
            offCtx.restore();
          }

          offCtx.save();
          offCtx.beginPath();
          offCtx.rect(-30, splitY, w + 60, h - splitY + 40);
          offCtx.clip();
          offCtx.globalAlpha = isDoubleNested ? 0.38 : 0.58;
          offCtx.filter = isDoubleNested ? 'blur(3.2px)' : 'blur(2.0px)';
          drawBeakerPhysical(
            offCtx, w, h, x, y, bw, bh, cornerR, botCurve, spoutW, beadH,
            state, liquidType, vol, liquidH, liquidTopY, strokeColor, isDark,
            objId, objX, objY, layer, true
          );
          offCtx.restore();
        } else {
          const bPad = 8;
          const basinRimLocalY = parentBasin!.y + bPad + 4 - (objY ?? 0);
          const rimSplitY = Math.max(y, basinRimLocalY);
          const surfaceY = Math.max(rimSplitY, basinWaterLocalY);
          const bcsNonNull = parentBasin!.containerState!;
          const bBw = parentBasin!.width - bPad * 2;
          const bBh = parentBasin!.height - bPad * 2 - 6;
          const isBasin = parentBasin!.type === 'wide-basin';
          const bHeadspace = isBasin ? (0.15 * bBh + 8.5) * 0.40 : (0.14 * bBh + 8.6) * 0.40;
          const bFillRatio = Math.max(0, Math.min(1.0, bcsNonNull.volumeMl / bcsNonNull.capacityMl));
          const bLiquidH = Math.max(0, (bBh - bHeadspace) * bFillRatio);
          const bLiquidTopY = bPad + 4 + bBh - bLiquidH;
          const basinSurface = getLiquidSurfaceProfile(
            parentBasin!.id,
            parentBasin!.x,
            parentBasin!.y,
            bPad,
            bBw,
            bLiquidTopY,
            bLiquidH,
            bcsNonNull.temperature ?? 20,
            bcsNonNull.isBoiling ?? false,
            bcsNonNull.boilingIntensity ?? 0,
            performance.now()
          );
          const dxBasin = parentBasin!.x - (objX ?? 0);
          const dyBasin = parentBasin!.y - (objY ?? 0);

          // PASS 1: Emergent Part above the outer container's rim (in open air: from top down to rimSplitY) - 100% sharp and crisp
          if (rimSplitY > y) {
            offCtx.save();
            offCtx.beginPath();
            offCtx.rect(-30, -30, w + 60, rimSplitY + 30);
            offCtx.clip();
            drawBeakerPhysical(
              offCtx, w, h, x, y, bw, bh, cornerR, botCurve, spoutW, beadH,
              state, liquidType, vol, liquidH, liquidTopY, strokeColor, isDark,
              objId, objX, objY, layer, false
            );
            offCtx.restore();
          }

          // PASS 1.5: Inside the outer container's empty glass region (from rimSplitY down to outer wavy liquid surface) - glass blur
          if (surfaceY > rimSplitY - 4) {
            offCtx.save();
            offCtx.beginPath();
            if (basinSurface.length > 1) {
              offCtx.moveTo(-30, rimSplitY);
              offCtx.lineTo(w + 30, rimSplitY);
              offCtx.lineTo(w + 30, basinSurface[basinSurface.length - 1].y + dyBasin);
              for (let i = basinSurface.length - 1; i >= 0; i--) {
                offCtx.lineTo(basinSurface[i].x + dxBasin, basinSurface[i].y + dyBasin);
              }
              offCtx.lineTo(-30, basinSurface[0].y + dyBasin);
              offCtx.closePath();
            } else {
              offCtx.rect(-15, rimSplitY, w + 30, Math.max(0, surfaceY - rimSplitY));
            }
            offCtx.clip();
            offCtx.globalAlpha = isDoubleNested ? 0.42 : 0.62;
            offCtx.filter = isDoubleNested ? 'blur(2.8px)' : 'blur(1.8px)';
            drawBeakerPhysical(
              offCtx, w, h, x, y, bw, bh, cornerR, botCurve, spoutW, beadH,
              state, liquidType, vol, liquidH, liquidTopY, strokeColor, isDark,
              objId, objX, objY, layer, true
            );
            offCtx.restore();
          }

          // PASS 2: Submerged Part (inside liquid: from outer wavy surface downwards) - diffused blur & softened contrast
          offCtx.save();
          offCtx.beginPath();
          if (basinSurface.length > 1) {
            offCtx.moveTo(-30, basinSurface[0].y + dyBasin);
            for (let i = 0; i < basinSurface.length; i++) {
              offCtx.lineTo(basinSurface[i].x + dxBasin, basinSurface[i].y + dyBasin);
            }
            offCtx.lineTo(w + 30, basinSurface[basinSurface.length - 1].y + dyBasin);
            offCtx.lineTo(w + 30, h + 40);
            offCtx.lineTo(-30, h + 40);
            offCtx.closePath();
          } else {
            offCtx.rect(-15, surfaceY, w + 30, h - surfaceY + 30);
          }
          offCtx.clip();

          if (bcsNonNull.liquidType === 'milk') {
            offCtx.globalAlpha = isDoubleNested ? 0.12 : 0.20;
            offCtx.filter = isDoubleNested ? 'blur(6.5px)' : 'blur(4.5px)';
          } else if (bcsNonNull.liquidType === 'oil') {
            offCtx.globalAlpha = isDoubleNested ? 0.18 : 0.28;
            offCtx.filter = isDoubleNested ? 'blur(5.6px)' : 'blur(3.8px)';
          } else {
            offCtx.globalAlpha = isDoubleNested ? 0.28 : 0.48;
            offCtx.filter = isDoubleNested ? 'blur(4.8px)' : 'blur(3.0px)';
          }

          drawBeakerPhysical(
            offCtx, w, h, x, y, bw, bh, cornerR, botCurve, spoutW, beadH,
            state, liquidType, vol, liquidH, liquidTopY, strokeColor, isDark,
            objId, objX, objY, layer, true
          );
          offCtx.restore();
        }
      });
    }

    ctx.restore();
  }

  // 2. Permanent Discreet Action Buttons (Droplet, Pencil & Graph)
  // Hidden when the container's selection frame is active so the right-side orange resize handle is unobstructed!
  if (layer === 'all' || layer === 'ui') {
    if (!isSelected) {
      const outerRimLocalY = computeEffectiveOuterRimLocalY(
        objX ?? 0,
        objY ?? 0,
        w,
        'beaker',
        parentBasin,
        _allObjects
      );
      renderContainerActionButtons(
        ctx,
        objId,
        w,
        h,
        isDark,
        state,
        isGraphActive,
        isSubmerged,
        'beaker',
        outerRimLocalY,
        customColor
      );
    }
    if (letter && color) {
      renderContainerLetterBadge(
        ctx,
        letter,
        color,
        x + 16,
        y + bh - 10,
        isDark,
        Boolean(parentBasin),
        isSubmerged,
        parentBasin?.containerState?.liquidType,
        isDoubleNested
      );
    }
  }
}

/**
 * 4. Wide Basin / Water Bath (Υδατόλουτρο / Πλατιά Λεκάνη)
 * Clean straight rectangular glass elevation with rolled bead rim and spout,
 * identical to the beaker in style, in a wide low-profile basin aspect ratio.
 */
export function renderWideBasin(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: HeatContainerState | undefined,
  isDark: boolean,
  isSelected: boolean,
  layer: 'all' | 'apparatus' | 'ui' = 'all',
  customColor?: string,
  objId?: string,
  objX?: number,
  objY?: number,
  isGraphActive?: boolean,
  letter?: string,
  color?: string
): void {
  const strokeColor = customColor || (isDark ? '#f8fafc' : '#111827');
  const pad = 8;
  const bw = w - pad * 2;
  const bh = h - pad * 2 - 6;
  const x = pad;
  const y = pad + 4;
  const beadH = 3.5;
  const spoutW = 10;
  const cornerR = 12;
  // Subtle 2.5D downward curve for container bottom to match tripod base perspective
  const botCurve = Math.round(bw * 0.035);

  const vol = state?.volumeMl ?? 0;
  const cap = state?.capacityMl ?? 800;
  const liquidType = state?.liquidType ?? 'water';

  // Headspace gap at 100% capacity: reduced to ~40% of previous gap so liquid is much closer to the rim
  const fullHeadspace = (0.15 * bh + 8.5) * 0.40;
  const fillRatio = Math.max(0, Math.min(1.0, vol / cap));
  const liquidH = Math.max(0, (bh - fullHeadspace) * fillRatio);
  const liquidTopY = y + bh - liquidH;

  // 1. Physical Basin Sketch & Liquid Body (apparatus / all)
  if (layer === 'all' || layer === 'apparatus') {
    ctx.save();

    const span = bw - 2 * cornerR;

    // 0. Subtle Borosilicate Glass Body Sheen (so even when empty or above the liquid, the basin looks like real glass!)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x - spoutW, y + 1.5);
    ctx.lineTo(x, y);
    ctx.lineTo(x + bw, y);
    ctx.arc(x + bw, y + beadH / 2, beadH / 2, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(x + bw, y + bh - cornerR);
    ctx.quadraticCurveTo(x + bw, y + bh, x + bw - cornerR, y + bh + botCurve * 0.25);
    ctx.bezierCurveTo(
      x + bw - cornerR - span * 0.28,
      y + bh + botCurve * 1.25,
      x + cornerR + span * 0.28,
      y + bh + botCurve * 1.25,
      x + cornerR,
      y + bh + botCurve * 0.25
    );
    ctx.quadraticCurveTo(x, y + bh, x, y + bh - cornerR);
    ctx.lineTo(x, y + 13);
    ctx.lineTo(x - spoutW, y + 1.5);
    ctx.closePath();

    const glassBodyGrad = ctx.createLinearGradient(x, y, x + bw, y);
    if (isDark) {
      glassBodyGrad.addColorStop(0, 'rgba(148, 163, 184, 0.16)');
      glassBodyGrad.addColorStop(0.18, 'rgba(203, 213, 225, 0.10)');
      glassBodyGrad.addColorStop(0.55, 'rgba(148, 163, 184, 0.06)');
      glassBodyGrad.addColorStop(0.88, 'rgba(226, 232, 240, 0.14)');
      glassBodyGrad.addColorStop(1, 'rgba(148, 163, 184, 0.18)');
    } else {
      glassBodyGrad.addColorStop(0, 'rgba(226, 232, 240, 0.36)');
      glassBodyGrad.addColorStop(0.16, 'rgba(255, 255, 255, 0.46)');
      glassBodyGrad.addColorStop(0.52, 'rgba(241, 245, 249, 0.26)');
      glassBodyGrad.addColorStop(0.86, 'rgba(255, 255, 255, 0.48)');
      glassBodyGrad.addColorStop(1, 'rgba(226, 232, 240, 0.34)');
    }
    ctx.fillStyle = glassBodyGrad;
    ctx.fill();
    ctx.restore();

    // Liquid Fill - Dynamic wave/slosh surface + rounded base (fills 100% with no gaps)
    if (vol > 0 && liquidH > 2) {
      const surface = getLiquidSurfaceProfile(
        objId,
        objX ?? x,
        objY ?? y,
        x,
        bw,
        liquidTopY,
        liquidH,
        state?.temperature ?? 20,
        state?.isBoiling ?? false,
        state?.boilingIntensity ?? 0,
        performance.now()
      );

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(surface[0].x, surface[0].y);
      for (let i = 1; i < surface.length; i++) {
        ctx.lineTo(surface[i].x, surface[i].y);
      }
      ctx.lineTo(x + bw, y + bh - cornerR);
      ctx.quadraticCurveTo(x + bw, y + bh, x + bw - cornerR, y + bh + botCurve * 0.25);
      ctx.bezierCurveTo(
        x + bw - cornerR - span * 0.28,
        y + bh + botCurve * 1.25,
        x + cornerR + span * 0.28,
        y + bh + botCurve * 1.25,
        x + cornerR,
        y + bh + botCurve * 0.25
      );
      ctx.quadraticCurveTo(x, y + bh, x, y + bh - cornerR);
      ctx.lineTo(surface[0].x, surface[0].y);
      ctx.closePath();
      ctx.clip();

      renderLiquidBody(ctx, liquidType, x, liquidTopY, bw, liquidH, y + bh + botCurve, 0, x - 4, x + bw + 4, surface);

      // Staged animated thermal convection, rising bubbles & billowing steam (from bottom to top)
      if (layer !== 'apparatus') {
        const temp = state?.temperature ?? 20;
        const isBoil = Boolean(state?.isBoiling || temp >= 98);
        const intensity = state?.boilingIntensity ?? (temp >= 98 ? 0.85 : 0);
        const nowMs = performance.now();

        // 1. Thermal Convection Currents (bottom to top, staged from 50°C with graded motion)
        if (temp >= 50) {
          renderThermalConvection(ctx, x, liquidTopY, bw, liquidH, y + bh + botCurve, temp, liquidType, nowMs);
        }

        // 2. Rising Bubbles (starts very small at 80°C, growing towards 90°C+)
        if (temp >= 80 || isBoil) {
          renderBoilingBubbles(ctx, x, liquidTopY, bw, liquidH, temp, isBoil, intensity, nowMs);
        }

        // 3. Billowing Steam (rising above the liquid into the air)
        if (temp >= 58 || isBoil) {
          renderSteam(ctx, x + bw / 2, liquidTopY - 4, bw, temp, isBoil, intensity, nowMs);
        }
      }
      ctx.restore();
    }

    // Outer Glass Basin Path (clean rectangular elevation with rolled bead rim and left spout matching beaker)
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    // Spout top tip
    ctx.moveTo(x - spoutW, y + 1.5);
    // Spout top edge blending into horizontal rim
    ctx.lineTo(x, y);
    // Top horizontal rim
    ctx.lineTo(x + bw, y);
    // Rolled right rim bead corner
    ctx.arc(x + bw, y + beadH / 2, beadH / 2, -Math.PI / 2, Math.PI / 2);
    // Right vertical wall
    ctx.lineTo(x + bw, y + bh - cornerR);
    // Bottom right rounded corner
    ctx.quadraticCurveTo(x + bw, y + bh, x + bw - cornerR, y + bh + botCurve * 0.25);
    // Subtle 2.5D downward curved base (matching tripod wire gauze ring curvature)
    ctx.bezierCurveTo(
      x + bw - cornerR - span * 0.28,
      y + bh + botCurve * 1.25,
      x + cornerR + span * 0.28,
      y + bh + botCurve * 1.25,
      x + cornerR,
      y + bh + botCurve * 0.25
    );
    // Bottom left rounded corner
    ctx.quadraticCurveTo(x, y + bh, x, y + bh - cornerR);
    // Left vertical wall up to spout start
    ctx.lineTo(x, y + 13);
    // Spout lower diagonal edge
    ctx.lineTo(x - spoutW, y + 1.5);
    ctx.stroke();

    // Rolled glass lip bead line (horizontal line right beneath top rim)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, y + beadH);
    ctx.lineTo(x + bw, y + beadH);
    ctx.strokeStyle = strokeColor;
    ctx.globalAlpha *= 0.42;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();

    // Vertical glass reflection sheen strip on right side
    const reflectGrad = ctx.createLinearGradient(x + bw - 14, y, x + bw - 4, y);
    reflectGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    reflectGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.35)');
    reflectGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = reflectGrad;
    ctx.fillRect(x + bw - 14, y + beadH + 2, 10, bh - beadH - cornerR - 2);

    ctx.restore();
  }

  // 2. Permanent Discreet Action Buttons (Droplet, Pencil & Graph) at bottom-right
  // Hidden when the container's selection frame is active so the right-side orange resize handle is unobstructed!
  if (layer === 'all' || layer === 'ui') {
    if (!isSelected) {
      renderContainerActionButtons(
        ctx,
        objId,
        w,
        h,
        isDark,
        state,
        isGraphActive,
        false,
        'wide-basin',
        null,
        customColor
      );
    }
    if (letter && color) {
      renderContainerLetterBadge(ctx, letter, color, x + 16, y + bh - 10, isDark);
    }
  }
}

/**
 * Core physical drawing of Erlenmeyer flask: liquid fill & outer conical glass lines.
 */
export function drawFlaskPhysical(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  x: number,
  y: number,
  cx: number,
  neckW: number,
  neckH: number,
  collarH: number,
  collarExt: number,
  cornerR: number,
  baseHalfW: number,
  botCurve: number,
  bh: number,
  state: HeatContainerState | undefined,
  liquidType: LiquidType,
  vol: number,
  liquidH: number,
  liquidTopY: number,
  strokeColor: string,
  objId?: string,
  objX?: number,
  objY?: number,
  layer: 'all' | 'apparatus' | 'ui' = 'all',
  isSubmergedPass: boolean = false
): void {
  const coneTopY = y + neckH;
  const coneBotY = y + bh - cornerR;
  const isAboveNeck = liquidTopY < coneTopY;
  const t = isAboveNeck ? 0 : Math.max(0, Math.min(1, (liquidTopY - coneTopY) / Math.max(1, coneBotY - coneTopY)));
  const surfaceHalfW = isAboveNeck ? neckW / 2 : (neckW / 2) + t * (baseHalfW - neckW / 2);
  const span = baseHalfW * 2 - 2 * cornerR;

  // 0. Subtle Borosilicate Glass Body Sheen (so even when empty or above the liquid, the flask looks like real glass!)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx + neckW / 2, y + collarH);
  ctx.lineTo(cx + neckW / 2, y + neckH);
  ctx.lineTo(cx + baseHalfW, y + bh - cornerR);
  ctx.quadraticCurveTo(cx + baseHalfW, y + bh, cx + baseHalfW - cornerR, y + bh + botCurve * 0.25);
  ctx.bezierCurveTo(
    cx + baseHalfW - cornerR - span * 0.28,
    y + bh + botCurve * 1.25,
    cx - baseHalfW + cornerR + span * 0.28,
    y + bh + botCurve * 1.25,
    cx - baseHalfW + cornerR,
    y + bh + botCurve * 0.25
  );
  ctx.quadraticCurveTo(cx - baseHalfW, y + bh, cx - baseHalfW, y + bh - cornerR);
  ctx.lineTo(cx - neckW / 2, y + neckH);
  ctx.lineTo(cx - neckW / 2, y + collarH);
  ctx.closePath();

  const glassBodyGrad = ctx.createLinearGradient(cx - baseHalfW, y, cx + baseHalfW, y);
  glassBodyGrad.addColorStop(0, 'rgba(226, 232, 240, 0.34)');
  glassBodyGrad.addColorStop(0.18, 'rgba(255, 255, 255, 0.44)');
  glassBodyGrad.addColorStop(0.52, 'rgba(241, 245, 249, 0.24)');
  glassBodyGrad.addColorStop(0.86, 'rgba(255, 255, 255, 0.46)');
  glassBodyGrad.addColorStop(1, 'rgba(226, 232, 240, 0.32)');
  ctx.fillStyle = glassBodyGrad;
  ctx.fill();
  ctx.restore();

  // Liquid Fill - Dynamic wave/slosh surface + smooth conical base
  if (vol > 0 && liquidH > 2) {
    const surface = getLiquidSurfaceProfile(
      objId,
      objX ?? cx,
      objY ?? y,
      cx - surfaceHalfW,
      surfaceHalfW * 2,
      liquidTopY,
      liquidH,
      state?.temperature ?? 20,
      state?.isBoiling ?? false,
      state?.boilingIntensity ?? 0,
      performance.now()
    );

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(surface[0].x, surface[0].y);
    for (let i = 1; i < surface.length; i++) {
      ctx.lineTo(surface[i].x, surface[i].y);
    }
    if (isAboveNeck) {
      ctx.lineTo(cx + neckW / 2, coneTopY);
    }
    ctx.lineTo(cx + baseHalfW, coneBotY);
    ctx.quadraticCurveTo(cx + baseHalfW, y + bh, cx + baseHalfW - cornerR, y + bh + botCurve * 0.25);
    ctx.bezierCurveTo(
      cx + baseHalfW - cornerR - span * 0.28,
      y + bh + botCurve * 1.25,
      cx - baseHalfW + cornerR + span * 0.28,
      y + bh + botCurve * 1.25,
      cx - baseHalfW + cornerR,
      y + bh + botCurve * 0.25
    );
    ctx.quadraticCurveTo(cx - baseHalfW, y + bh, cx - baseHalfW, coneBotY);
    if (isAboveNeck) {
      ctx.lineTo(cx - neckW / 2, coneTopY);
    }
    ctx.lineTo(surface[0].x, surface[0].y);
    ctx.closePath();
    ctx.clip();

    renderLiquidBody(
      ctx,
      liquidType,
      cx - surfaceHalfW,
      liquidTopY,
      surfaceHalfW * 2,
      liquidH,
      y + bh + botCurve,
      0,
      cx - baseHalfW - 4,
      cx + baseHalfW + 4,
      surface
    );

    // Staged animated thermal convection, rising bubbles & billowing steam
    if (layer !== 'apparatus' && !isSubmergedPass) {
      const temp = state?.temperature ?? 20;
      const isBoil = Boolean(state?.isBoiling || temp >= 98);
      const intensity = state?.boilingIntensity ?? (temp >= 98 ? 0.85 : 0);
      const nowMs = performance.now();

      // 1. Thermal Convection Currents (bottom to top, staged from 50°C with graded motion)
      if (temp >= 50) {
        renderThermalConvection(
          ctx,
          cx - surfaceHalfW,
          liquidTopY,
          surfaceHalfW * 2,
          liquidH,
          y + bh + botCurve,
          temp,
          liquidType,
          nowMs
        );
      }

      // 2. Rising Bubbles (starts very small at 80°C, growing towards 90°C+)
      if (temp >= 80 || isBoil) {
        renderBoilingBubbles(
          ctx,
          cx - surfaceHalfW * 0.85,
          liquidTopY,
          surfaceHalfW * 1.7,
          liquidH,
          temp,
          isBoil,
          intensity,
          nowMs
        );
      }

      // 3. Billowing Steam (rising above the liquid into the air - only emergent pass)
      if (temp >= 58 || isBoil) {
        renderSteam(ctx, cx, y - 4, neckW, temp, isBoil, intensity, nowMs);
      }
    } else if (isSubmergedPass && layer !== 'apparatus') {
      const temp = state?.temperature ?? 20;
      const isBoil = Boolean(state?.isBoiling || temp >= 98);
      const intensity = state?.boilingIntensity ?? (temp >= 98 ? 0.85 : 0);
      const nowMs = performance.now();
      if (temp >= 50) {
        renderThermalConvection(
          ctx,
          cx - surfaceHalfW,
          liquidTopY,
          surfaceHalfW * 2,
          liquidH,
          y + bh + botCurve,
          temp,
          liquidType,
          nowMs
        );
      }
      if (temp >= 80 || isBoil) {
        renderBoilingBubbles(
          ctx,
          cx - surfaceHalfW * 0.85,
          liquidTopY,
          surfaceHalfW * 1.7,
          liquidH,
          temp,
          isBoil,
          intensity,
          nowMs
        );
      }
    }
    ctx.restore();
  }

  // Outer Flask Line-Art
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = isSubmergedPass ? 1.6 : 2.0;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const collarLeft = cx - neckW / 2 - collarExt;
  const collarRight = cx + neckW / 2 + collarExt;

  // Body & Neck Outline
  ctx.beginPath();
  // Neck right wall
  ctx.moveTo(cx + neckW / 2, y + collarH);
  ctx.lineTo(cx + neckW / 2, y + neckH);
  // Conical right wall
  ctx.lineTo(cx + baseHalfW, y + bh - cornerR);
  // Bottom right corner
  ctx.quadraticCurveTo(cx + baseHalfW, y + bh, cx + baseHalfW - cornerR, y + bh + botCurve * 0.25);
  // Subtle 2.5D downward curved base
  ctx.bezierCurveTo(
    cx + baseHalfW - cornerR - span * 0.28,
    y + bh + botCurve * 1.25,
    cx - baseHalfW + cornerR + span * 0.28,
    y + bh + botCurve * 1.25,
    cx - baseHalfW + cornerR,
    y + bh + botCurve * 0.25
  );
  // Bottom left corner
  ctx.quadraticCurveTo(cx - baseHalfW, y + bh, cx - baseHalfW, y + bh - cornerR);
  // Conical left wall
  ctx.lineTo(cx - neckW / 2, y + neckH);
  // Neck left wall
  ctx.lineTo(cx - neckW / 2, y + collarH);
  ctx.stroke();

  // Rolled Glass Mouth Collar / Bead (only emergent pass)
  if (!isSubmergedPass) {
    ctx.beginPath();
    ctx.roundRect(collarLeft, y, collarRight - collarLeft, collarH, collarH / 2);
    ctx.stroke();
  }
}

/**
 * 5. Erlenmeyer Flask (Κωνική Φιάλη) - Plain clean glass (NO measurement lines)
 */
export function renderFlask(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: HeatContainerState | undefined,
  isDark: boolean,
  isSelected: boolean,
  layer: 'all' | 'apparatus' | 'ui' = 'all',
  customColor?: string,
  objId?: string,
  objX?: number,
  objY?: number,
  parentBasin?: HeatObject,
  isGraphActive?: boolean,
  letter?: string,
  color?: string,
  _allObjects?: HeatObject[]
): void {
  const strokeColor = customColor || (isDark ? '#f8fafc' : '#111827');
  const pad = 8;
  const bw = w - pad * 2;
  const bh = h - pad * 2 - 6;
  const x = pad;
  const y = pad + 4;
  const cx = x + bw / 2;
  const neckW = bw * 0.30;
  const neckH = bh * 0.36;
  const collarH = 4.5;
  const collarExt = 3.5;
  const cornerR = 9;
  const baseHalfW = bw / 2;
  // Subtle 2.5D downward curve for container bottom to match tripod base perspective
  const botCurve = Math.round(bw * 0.055);

  const vol = state?.volumeMl ?? 0;
  const cap = state?.capacityMl ?? 500;
  const liquidType = state?.liquidType ?? 'water';

  // Headspace gap at 100% capacity: reduced to ~40% of previous gap so liquid is much closer to the rim
  const fullHeadspace = (0.14 * bh + 8.6) * 0.40;
  const fillRatio = Math.max(0, Math.min(1.0, vol / cap));
  const liquidH = Math.max(0, (bh - fullHeadspace) * fillRatio);
  const liquidTopY = y + bh - liquidH;

  // Submerged calculation if placed inside another vessel / water bath
  const grandParentBasin =
    parentBasin && _allObjects ? findParentVessel(parentBasin, _allObjects) : undefined;
  const isDoubleNested = Boolean(grandParentBasin);
  let basinWaterLocalY: number | null = null;
  let isSubmerged = false;
  if (parentBasin && parentBasin.containerState && parentBasin.containerState.volumeMl > 0) {
    const bcs = parentBasin.containerState;
    const bFillRatio = Math.max(0, Math.min(1.0, bcs.volumeMl / bcs.capacityMl));
    const bPad = 8;
    const bBh = parentBasin.height - bPad * 2 - 6;
    const isBasin = parentBasin.type === 'wide-basin';
    const bHeadspace = isBasin ? (0.15 * bBh + 8.5) * 0.40 : (0.14 * bBh + 8.6) * 0.40;
    const bLiquidH = Math.max(0, (bBh - bHeadspace) * bFillRatio);
    const bLiquidTopY = bPad + 4 + bBh - bLiquidH;
    const basinWaterGlobalY = parentBasin.y + bLiquidTopY;
    basinWaterLocalY = basinWaterGlobalY - (objY ?? 0);
    isSubmerged = basinWaterLocalY < y + bh + botCurve;
  } else if (parentBasin) {
    const bPad = 8;
    const basinRimGlobalY = parentBasin.y + bPad + 4;
    const basinRimLocalY = basinRimGlobalY - (objY ?? 0);
    if (basinRimLocalY < y + bh + botCurve) {
      isSubmerged = true;
    }
  }

  // 1. Physical Flask & Liquid Body (apparatus / all)
  if (layer === 'all' || layer === 'apparatus') {
    ctx.save();

    if (!isSubmerged) {
      drawFlaskPhysical(
        ctx, w, h, x, y, cx, neckW, neckH, collarH, collarExt, cornerR, baseHalfW, botCurve, bh,
        state, liquidType, vol, liquidH, liquidTopY, strokeColor, objId, objX, objY, layer, false
      );
    } else {
      const bcs = parentBasin?.containerState;
      const mySlosh = objId ? containerSloshMap.get(objId) : undefined;
      const pSlosh = parentBasin?.id ? containerSloshMap.get(parentBasin.id) : undefined;
      const isActivelySloshing =
        Boolean(mySlosh && (Math.abs(mySlosh.sloshAngle) > 0.002 || Math.abs(mySlosh.sloshAngularVel) > 0.005)) ||
        Boolean(pSlosh && (Math.abs(pSlosh.sloshAngle) > 0.002 || Math.abs(pSlosh.sloshAngularVel) > 0.005));
      const sloshTick = isActivelySloshing ? Math.floor(performance.now() / 90) : 0;
      const tempBucket = Math.round((state?.temperature ?? 20) / 3);
      const cacheId = `flask-${objId || 'anon'}-${layer}`;
      const cacheKey = `${w}|${h}|${Math.round(objX ?? 0)}|${Math.round(objY ?? 0)}|${Math.round(vol)}|${liquidType}|${tempBucket}|${strokeColor}|${isDark ? 1 : 0}|${isDoubleNested ? 1 : 0}|${parentBasin?.id || ''}|${Math.round(parentBasin?.x ?? 0)}|${Math.round(parentBasin?.y ?? 0)}|${parentBasin?.width ?? 0}|${parentBasin?.height ?? 0}|${Math.round(bcs?.volumeMl ?? 0)}|${bcs?.liquidType || ''}|${sloshTick}`;

      renderWithOffscreenBlurCache(ctx, cacheId, cacheKey, w, h, 30, 35, (offCtx) => {
        if (basinWaterLocalY === null) {
          const bPad = 8;
          const basinRimLocalY = parentBasin!.y + bPad + 4 - (objY ?? 0);
          const splitY = Math.max(y, basinRimLocalY);

          if (splitY > y) {
            offCtx.save();
            offCtx.beginPath();
            offCtx.rect(-30, -30, w + 60, splitY + 30);
            offCtx.clip();
            drawFlaskPhysical(
              offCtx, w, h, x, y, cx, neckW, neckH, collarH, collarExt, cornerR, baseHalfW, botCurve, bh,
              state, liquidType, vol, liquidH, liquidTopY, strokeColor, objId, objX, objY, layer, false
            );
            offCtx.restore();
          }

          offCtx.save();
          offCtx.beginPath();
          offCtx.rect(-30, splitY, w + 60, h - splitY + 40);
          offCtx.clip();
          offCtx.globalAlpha = isDoubleNested ? 0.38 : 0.58;
          offCtx.filter = isDoubleNested ? 'blur(3.2px)' : 'blur(2.0px)';
          drawFlaskPhysical(
            offCtx, w, h, x, y, cx, neckW, neckH, collarH, collarExt, cornerR, baseHalfW, botCurve, bh,
            state, liquidType, vol, liquidH, liquidTopY, strokeColor, objId,
            objX, objY, layer, true
          );
          offCtx.restore();
        } else {
          const bPad = 8;
          const basinRimLocalY = parentBasin!.y + bPad + 4 - (objY ?? 0);
          const rimSplitY = Math.max(y, basinRimLocalY);
          const surfaceY = Math.max(rimSplitY, basinWaterLocalY);
          const bcsNonNull = parentBasin!.containerState!;
          const bBw = parentBasin!.width - bPad * 2;
          const bBh = parentBasin!.height - bPad * 2 - 6;
          const isBasin = parentBasin!.type === 'wide-basin';
          const bHeadspace = isBasin ? (0.15 * bBh + 8.5) * 0.40 : (0.14 * bBh + 8.6) * 0.40;
          const bFillRatio = Math.max(0, Math.min(1.0, bcsNonNull.volumeMl / bcsNonNull.capacityMl));
          const bLiquidH = Math.max(0, (bBh - bHeadspace) * bFillRatio);
          const bLiquidTopY = bPad + 4 + bBh - bLiquidH;
          const basinSurface = getLiquidSurfaceProfile(
            parentBasin!.id,
            parentBasin!.x,
            parentBasin!.y,
            bPad,
            bBw,
            bLiquidTopY,
            bLiquidH,
            bcsNonNull.temperature ?? 20,
            bcsNonNull.isBoiling ?? false,
            bcsNonNull.boilingIntensity ?? 0,
            performance.now()
          );
          const dxBasin = parentBasin!.x - (objX ?? 0);
          const dyBasin = parentBasin!.y - (objY ?? 0);

          // PASS 1: Emergent Part above outer container's rim (in open air: from top down to rimSplitY) - 100% sharp and crisp
          if (rimSplitY > y) {
            offCtx.save();
            offCtx.beginPath();
            offCtx.rect(-30, -30, w + 60, rimSplitY + 30);
            offCtx.clip();
            drawFlaskPhysical(
              offCtx, w, h, x, y, cx, neckW, neckH, collarH, collarExt, cornerR, baseHalfW, botCurve, bh,
              state, liquidType, vol, liquidH, liquidTopY, strokeColor, objId, objX, objY, layer, false
            );
            offCtx.restore();
          }

          // PASS 1.5: Inside the outer container's empty glass region (from rimSplitY down to outer wavy liquid surface) - glass blur
          if (surfaceY > rimSplitY - 4) {
            offCtx.save();
            offCtx.beginPath();
            if (basinSurface.length > 1) {
              offCtx.moveTo(-30, rimSplitY);
              offCtx.lineTo(w + 30, rimSplitY);
              offCtx.lineTo(w + 30, basinSurface[basinSurface.length - 1].y + dyBasin);
              for (let i = basinSurface.length - 1; i >= 0; i--) {
                offCtx.lineTo(basinSurface[i].x + dxBasin, basinSurface[i].y + dyBasin);
              }
              offCtx.lineTo(-30, basinSurface[0].y + dyBasin);
              offCtx.closePath();
            } else {
              offCtx.rect(-15, rimSplitY, w + 30, Math.max(0, surfaceY - rimSplitY));
            }
            offCtx.clip();
            offCtx.globalAlpha = isDoubleNested ? 0.42 : 0.62;
            offCtx.filter = isDoubleNested ? 'blur(2.8px)' : 'blur(1.8px)';
            drawFlaskPhysical(
              offCtx, w, h, x, y, cx, neckW, neckH, collarH, collarExt, cornerR, baseHalfW, botCurve, bh,
              state, liquidType, vol, liquidH, liquidTopY, strokeColor, objId, objX, objY, layer, true
            );
            offCtx.restore();
          }

          // PASS 2: Submerged Part (inside liquid: from outer wavy surface downwards) - diffused blur & softened contrast
          offCtx.save();
          offCtx.beginPath();
          if (basinSurface.length > 1) {
            offCtx.moveTo(-30, basinSurface[0].y + dyBasin);
            for (let i = 0; i < basinSurface.length; i++) {
              offCtx.lineTo(basinSurface[i].x + dxBasin, basinSurface[i].y + dyBasin);
            }
            offCtx.lineTo(w + 30, basinSurface[basinSurface.length - 1].y + dyBasin);
            offCtx.lineTo(w + 30, h + 40);
            offCtx.lineTo(-30, h + 40);
            offCtx.closePath();
          } else {
            offCtx.rect(-15, surfaceY, w + 30, h - surfaceY + 30);
          }
          offCtx.clip();

          if (bcsNonNull.liquidType === 'milk') {
            offCtx.globalAlpha = isDoubleNested ? 0.12 : 0.20;
            offCtx.filter = isDoubleNested ? 'blur(6.5px)' : 'blur(4.5px)';
          } else if (bcsNonNull.liquidType === 'oil') {
            offCtx.globalAlpha = isDoubleNested ? 0.18 : 0.28;
            offCtx.filter = isDoubleNested ? 'blur(5.6px)' : 'blur(3.8px)';
          } else {
            offCtx.globalAlpha = isDoubleNested ? 0.28 : 0.48;
            offCtx.filter = isDoubleNested ? 'blur(4.8px)' : 'blur(3.0px)';
          }

          drawFlaskPhysical(
            offCtx, w, h, x, y, cx, neckW, neckH, collarH, collarExt, cornerR, baseHalfW, botCurve, bh,
            state, liquidType, vol, liquidH, liquidTopY, strokeColor, objId, objX, objY, layer, true
          );
          offCtx.restore();
        }
      });
    }

    ctx.restore();
  }

  // 2. Permanent Discreet Action Buttons (Droplet, Pencil & Graph)
  // Hidden when the container's selection frame is active so the right-side orange resize handle is unobstructed!
  if (layer === 'all' || layer === 'ui') {
    if (!isSelected) {
      const outerRimLocalY = computeEffectiveOuterRimLocalY(
        objX ?? 0,
        objY ?? 0,
        w,
        'flask',
        parentBasin,
        _allObjects
      );
      renderContainerActionButtons(
        ctx,
        objId,
        w,
        h,
        isDark,
        state,
        isGraphActive,
        isSubmerged,
        'flask',
        outerRimLocalY,
        customColor
      );
    }
    if (letter && color) {
      renderContainerLetterBadge(
        ctx,
        letter,
        color,
        x + 16,
        y + bh - 10,
        isDark,
        Boolean(parentBasin),
        isSubmerged,
        parentBasin?.containerState?.liquidType,
        isDoubleNested
      );
    }
  }
}

/**
 * 6. Precision Laboratory Thermometer
 */
/**
 * Helper to render physical thermometer apparatus elements (stem, bulb, mercury column, calibration ticks).
 * Supports both crisp emergent air pass and softened/blurred submerged liquid pass.
 */
