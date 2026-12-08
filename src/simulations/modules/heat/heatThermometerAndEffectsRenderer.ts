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
  getLiquidSurfaceProfile,
  getThermometerColor,
  lerpColor,
  renderWithOffscreenBlurCache,
} from './heatRendererHelpers';

export function drawThermometerApparatus(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  botY: number,
  stemW: number,
  stemH: number,
  bulbR: number,
  temp: number,
  tempFrac: number,
  liquidTopY: number,
  liquidColor: string,
  strokeColor: string,
  isDark: boolean,
  isSubmergedPass: boolean = false
) {
  // 1. Glass Outer Stem
  ctx.beginPath();
  ctx.roundRect(cx - stemW / 2, topY, stemW, stemH, stemW / 2);
  ctx.fillStyle = isDark ? 'rgba(30, 41, 59, 0.4)' : 'rgba(255, 255, 255, 0.65)';
  ctx.fill();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = isSubmergedPass ? 1.1 : 1.6;
  ctx.stroke();

  // 2. Glass Bulb at bottom
  ctx.beginPath();
  ctx.arc(cx, botY + 2, bulbR, 0, Math.PI * 2);
  const bulbGrad = ctx.createRadialGradient(cx - 2, botY, 1, cx, botY + 2, bulbR);
  bulbGrad.addColorStop(0, '#60a5fa');
  bulbGrad.addColorStop(0.7, '#2563eb');
  bulbGrad.addColorStop(1, '#1d4ed8');
  ctx.fillStyle = bulbGrad;
  ctx.fill();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = isSubmergedPass ? 1.1 : 1.6;
  ctx.stroke();

  // 3. Liquid Column inside stem with gradient
  const colW = stemW - 3;
  if (tempFrac > 0.005) {
    const colGrad = ctx.createLinearGradient(cx, botY + 2, cx, liquidTopY);
    colGrad.addColorStop(0, '#2563eb');
    if (temp > 30) {
      colGrad.addColorStop(Math.min(0.85, 30 / temp), '#10b981');
    }
    if (temp > 65) {
      colGrad.addColorStop(Math.min(0.92, 65 / temp), '#f97316');
    }
    colGrad.addColorStop(1, liquidColor);

    ctx.beginPath();
    ctx.roundRect(cx - colW / 2, liquidTopY, colW, botY - liquidTopY + 2, [colW / 2, colW / 2, 0, 0]);
    ctx.fillStyle = colGrad;
    ctx.fill();
  }

  // 4. Calibration Tick Marks (0 to 100 °C)
  for (let t = 0; t <= 100; t += 10) {
    const ty = botY - stemH * (t / 100);
    const isMajor = t === 0 || t === 50 || t === 100;
    const tickLen = isMajor ? 6 : 3.5;

    ctx.beginPath();
    ctx.moveTo(cx + stemW / 2, ty);
    ctx.lineTo(cx + stemW / 2 + tickLen, ty);
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = isMajor ? 1.0 : 0.8;
    ctx.stroke();

    if (isMajor) {
      ctx.fillStyle = isSubmergedPass
        ? (isDark ? 'rgba(248, 250, 252, 0.30)' : 'rgba(148, 163, 184, 0.40)')
        : (isDark ? 'rgba(248, 250, 252, 0.50)' : '#94a3b8');
      ctx.font = 'bold 7.5px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${t}`, cx + stemW / 2 + 7.5, ty + 2.5);
    }
  }
}

/**
 * 6. Laboratory Thermometer (0 to 100 °C)
 * Features dynamic liquid diffusion / blur & optical immersion:
 * - Emergent part in air: 100% crisp, sharp and clean.
 * - Submerged part in water: strong diffusion blur (θόλωμα υγρού).
 * - Submerged part in oil: heavily obscured & diffused.
 * - Submerged part in milk: almost completely invisible (σχεδόν αόρατο).
 * - Dynamic emergence: clears up smoothly as it is pulled out of the liquid.
 */
export function renderThermometer(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: HeatThermometerState | undefined,
  isDark: boolean,
  _isSelected: boolean,
  layer: 'all' | 'apparatus' | 'ui' = 'all',
  customColor?: string,
  dippedContainer?: HeatObject,
  _thermX?: number,
  thermY?: number,
  outerDippedContainer?: HeatObject,
  outerMostDippedContainer?: HeatObject
): void {
  const strokeColor = customColor || (isDark ? '#f8fafc' : '#111827');
  const cx = w / 2;
  const stemW = 8;
  const bulbR = 7.5;
  const topY = 26; // shifted down so badge has generous breathing room above 100°C mark
  const botY = h - bulbR - 4;
  const stemH = botY - topY;

  const temp = state?.temperature ?? 20.0;
  const tempFrac = Math.max(0, Math.min(1, temp / 100));
  const liquidTopY = botY - stemH * tempFrac;
  const liquidColor = getThermometerColor(temp);

  // Compute glass rim level & liquid submerged level if thermometer is placed inside a container
  let glassRimLocalY: number | null = null;
  let submergedLocalY: number | null = null;
  let dippedLiquidType: LiquidType = 'water';
  if (dippedContainer) {
    const cPad = 8;
    const containerRimGlobalY = dippedContainer.y + cPad + 4;
    glassRimLocalY = containerRimGlobalY - (thermY ?? 0);

    if (dippedContainer.containerState && dippedContainer.containerState.volumeMl > 0) {
      const cs = dippedContainer.containerState;
      dippedLiquidType = cs.liquidType || 'water';
      const fillRatio = Math.max(0, Math.min(1.0, cs.volumeMl / cs.capacityMl));
      const cBh = dippedContainer.height - cPad * 2 - 6;
      const isBasin = dippedContainer.type === 'wide-basin';
      const cHeadspace = isBasin ? (0.15 * cBh + 8.5) * 0.40 : (0.14 * cBh + 8.6) * 0.40;
      const cLiquidH = Math.max(0, (cBh - cHeadspace) * fillRatio);
      const cLiquidTopY = cPad + 4 + cBh - cLiquidH;
      const containerLiquidTopGlobalY = dippedContainer.y + cLiquidTopY;
      submergedLocalY = containerLiquidTopGlobalY - (thermY ?? 0);
    }
  }

  // If the dipped container is itself nested inside an outer container (e.g. B inside A),
  // compute the outer container's rim and liquid level so the nested thermometer gets double-layer optical blur!
  let outerRimLocalY: number | null = null;
  let outerSubmergedLocalY: number | null = null;
  let outerLiquidType: LiquidType = 'water';
  if (outerDippedContainer) {
    const oPad = 8;
    outerRimLocalY = outerDippedContainer.y + oPad + 4 - (thermY ?? 0);
    if (outerDippedContainer.containerState && outerDippedContainer.containerState.volumeMl > 0) {
      const ocs = outerDippedContainer.containerState;
      outerLiquidType = ocs.liquidType || 'water';
      const oFillRatio = Math.max(0, Math.min(1.0, ocs.volumeMl / ocs.capacityMl));
      const oBh = outerDippedContainer.height - oPad * 2 - 6;
      const oIsBasin = outerDippedContainer.type === 'wide-basin';
      const oHeadspace = oIsBasin ? (0.15 * oBh + 8.5) * 0.40 : (0.14 * oBh + 8.6) * 0.40;
      const oLiquidH = Math.max(0, (oBh - oHeadspace) * oFillRatio);
      const oLiquidTopY = oPad + 4 + oBh - oLiquidH;
      outerSubmergedLocalY = outerDippedContainer.y + oLiquidTopY - (thermY ?? 0);
    }
  }
  const isNestedThermometer = Boolean(outerDippedContainer);
  const isDoubleNestedThermometer = Boolean(outerMostDippedContainer);

  // 1. Physical Thermometer Sketch (apparatus / all)
  if (layer === 'all' || layer === 'apparatus') {
    ctx.save();

    const isInsideGlass = glassRimLocalY !== null && glassRimLocalY < botY + bulbR + 3;
    const isDippedInLiquid = submergedLocalY !== null && submergedLocalY < botY + bulbR + 3;

    if (!isInsideGlass && !isDippedInLiquid) {
      // Completely outside in open air: 100% sharp and crisp
      drawThermometerApparatus(
        ctx,
        cx,
        topY,
        botY,
        stemW,
        stemH,
        bulbR,
        temp,
        tempFrac,
        liquidTopY,
        liquidColor,
        strokeColor,
        isDark,
        false
      );
    } else {
      const rimY = glassRimLocalY !== null ? Math.max(topY, glassRimLocalY) : topY;
      const surfaceY = isDippedInLiquid ? Math.max(rimY, submergedLocalY!) : h + 10;
      const thermCacheId = `therm-${dippedContainer?.id || 'anon'}-${Math.round(_thermX ?? 0)}-${layer}`;
      const quantizedTemp = Math.round(temp / 2) * 2;
      const thermCacheKey = `${w}|${h}|${quantizedTemp}|${strokeColor}|${isDark ? 1 : 0}|${Math.round(rimY)}|${Math.round(surfaceY)}|${dippedLiquidType}|${isNestedThermometer ? 1 : 0}|${isDoubleNestedThermometer ? 1 : 0}|${Math.round(outerRimLocalY ?? -1)}|${Math.round(outerSubmergedLocalY ?? -1)}|${outerLiquidType}`;

      renderWithOffscreenBlurCache(ctx, thermCacheId, thermCacheKey, w, h, 16, 16, (offCtx) => {
        // PASS 1: Emergent Part above the container rim (in open air: from 0 down to rimY)
        // Crystal clear, unblurred, full contrast
        if (rimY > topY) {
          offCtx.save();
          offCtx.beginPath();
          offCtx.rect(0, 0, w, rimY);
          offCtx.clip();
          drawThermometerApparatus(
            offCtx,
            cx,
            topY,
            botY,
            stemW,
            stemH,
            bulbR,
            temp,
            tempFrac,
            liquidTopY,
            liquidColor,
            strokeColor,
            isDark,
            false
          );
          offCtx.restore();
        }

        // PASS 2: Inside the Empty Glass Part of the Container (from rimY down to surfaceY)
        // Softened and blurred as if viewed through the front borosilicate glass wall ("σαν να βάλαμε μπροστά γυαλί")!
        if (surfaceY > rimY) {
          offCtx.save();
          offCtx.beginPath();
          offCtx.rect(0, rimY, w, surfaceY - rimY);
          offCtx.clip();
          offCtx.globalAlpha = isDoubleNestedThermometer ? 0.28 : isNestedThermometer ? 0.36 : 0.50;
          offCtx.filter = isDoubleNestedThermometer
            ? 'blur(3.8px)'
            : isNestedThermometer
            ? 'blur(3.2px)'
            : 'blur(2.2px)';
          drawThermometerApparatus(
            offCtx,
            cx,
            topY,
            botY,
            stemW,
            stemH,
            bulbR,
            temp,
            tempFrac,
            liquidTopY,
            liquidColor,
            strokeColor,
            isDark,
            true
          );
          offCtx.restore();
        }

        // PASS 3: Submerged Part inside Liquid (from surfaceY downwards)
        if (isDippedInLiquid) {
          if (!isNestedThermometer) {
            offCtx.save();
            offCtx.beginPath();
            offCtx.rect(0, surfaceY, w, h - surfaceY + 10);
            offCtx.clip();

            if (dippedLiquidType === 'milk') {
              offCtx.globalAlpha = 0.22;
              offCtx.filter = 'blur(4.5px)';
            } else if (dippedLiquidType === 'oil') {
              offCtx.globalAlpha = 0.32;
              offCtx.filter = 'blur(3.8px)';
            } else {
              offCtx.globalAlpha = 0.48;
              offCtx.filter = 'blur(3.2px)';
            }

            drawThermometerApparatus(
              offCtx,
              cx,
              topY,
              botY,
              stemW,
              stemH,
              bulbR,
              temp,
              tempFrac,
              liquidTopY,
              liquidColor,
              strokeColor,
              isDark,
              true
            );
            offCtx.restore();
          } else {
            const outerBoundaryY =
              outerRimLocalY !== null
                ? Math.max(surfaceY, outerRimLocalY)
                : outerSubmergedLocalY !== null
                ? Math.max(surfaceY, outerSubmergedLocalY)
                : surfaceY;

            if (outerBoundaryY > surfaceY) {
              offCtx.save();
              offCtx.beginPath();
              offCtx.rect(0, surfaceY, w, outerBoundaryY - surfaceY);
              offCtx.clip();

              if (dippedLiquidType === 'milk') {
                offCtx.globalAlpha = isDoubleNestedThermometer ? 0.12 : 0.18;
                offCtx.filter = isDoubleNestedThermometer ? 'blur(5.8px)' : 'blur(4.8px)';
              } else if (dippedLiquidType === 'oil') {
                offCtx.globalAlpha = isDoubleNestedThermometer ? 0.18 : 0.26;
                offCtx.filter = isDoubleNestedThermometer ? 'blur(5.0px)' : 'blur(4.1px)';
              } else {
                offCtx.globalAlpha = isDoubleNestedThermometer ? 0.26 : 0.38;
                offCtx.filter = isDoubleNestedThermometer ? 'blur(4.6px)' : 'blur(3.7px)';
              }

              drawThermometerApparatus(
                offCtx,
                cx,
                topY,
                botY,
                stemW,
                stemH,
                bulbR,
                temp,
                tempFrac,
                liquidTopY,
                liquidColor,
                strokeColor,
                isDark,
                true
              );
              offCtx.restore();
            }

            offCtx.save();
            offCtx.beginPath();
            offCtx.rect(0, outerBoundaryY, w, h - outerBoundaryY + 10);
            offCtx.clip();

            if (dippedLiquidType === 'milk' || outerLiquidType === 'milk') {
              offCtx.globalAlpha = isDoubleNestedThermometer ? 0.08 : 0.12;
              offCtx.filter = isDoubleNestedThermometer ? 'blur(7.8px)' : 'blur(6.2px)';
            } else if (dippedLiquidType === 'oil' || outerLiquidType === 'oil') {
              offCtx.globalAlpha = isDoubleNestedThermometer ? 0.12 : 0.19;
              offCtx.filter = isDoubleNestedThermometer ? 'blur(7.0px)' : 'blur(5.4px)';
            } else {
              offCtx.globalAlpha = isDoubleNestedThermometer ? 0.16 : 0.27;
              offCtx.filter = isDoubleNestedThermometer ? 'blur(6.4px)' : 'blur(4.8px)';
            }

            drawThermometerApparatus(
              offCtx,
              cx,
              topY,
              botY,
              stemW,
              stemH,
              bulbR,
              temp,
              tempFrac,
              liquidTopY,
              liquidColor,
              strokeColor,
              isDark,
              true
            );
            offCtx.restore();
          }
        }
      });
    }

    ctx.restore();
  }

  // 2. Interactive Digital Badge (ui / all)
  if (layer === 'all' || layer === 'ui') {
    ctx.save();
    const badgeText = `${temp.toFixed(1)} °C`;
    ctx.font = 'bold 10px system-ui, sans-serif';
    const textW = ctx.measureText(badgeText).width;
    const badgeW = textW + 20;
    const badgeH = 19;
    const badgeX = cx - badgeW / 2;
    const badgeY = topY - badgeH - 10; // clearly separated above the 100°C mark

    // Small connecting hairline from badge to thermometer top
    ctx.save();
    ctx.strokeStyle = isDark ? 'rgba(248, 250, 252, 0.20)' : 'rgba(17, 24, 39, 0.15)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(cx, badgeY + badgeH);
    ctx.lineTo(cx, topY);
    ctx.stroke();
    ctx.restore();

    // Badge card with zero-shadowBlur fast offset shadow
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(badgeX, badgeY + 1.5, badgeW, badgeH, 6.5);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.10)';
    ctx.fill();

    ctx.beginPath();
    ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 6.5);
    ctx.fillStyle = isDark ? 'rgba(15, 23, 42, 0.94)' : 'rgba(255, 255, 255, 0.96)';
    ctx.fill();
    ctx.strokeStyle = customColor || liquidColor;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    // Color indicator dot in current temperature color
    ctx.beginPath();
    ctx.arc(badgeX + 8.5, badgeY + badgeH / 2, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = liquidColor;
    ctx.fill();

    // Numeric text
    ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, badgeX + 16, badgeY + badgeH / 2 + 0.5);
    ctx.restore();
  }
}

/**
 * Animated Thermal Convection Current Streamlines (from bottom heated base upwards to top surface)
 * Active from 50°C to 90°C+ with graded motion (διαβάθμιση κίνησης).
 */
export function renderThermalConvection(
  ctx: CanvasRenderingContext2D,
  lx: number,
  ly: number,
  lw: number,
  lh: number,
  bottomY: number,
  temperature: number,
  liquidType: LiquidType,
  nowMs: number
): void {
  if (temperature < 50 || lh < 8) return;

  ctx.save();
  const tSec = nowMs / 1000;

  // Graded motion from 50°C to 90°C+
  const tFrac = Math.max(0, Math.min(1.25, (temperature - 50) / 40));
  const flowSpeed = 1.1 + tFrac * 2.2;
  const numPlumes = lw > 120 ? 6 : 4;
  const maxAlpha = Math.min(0.38, 0.10 + tFrac * 0.25);

  const plumeColor =
    liquidType === 'oil'
      ? `rgba(247, 254, 231, ${maxAlpha})`
      : liquidType === 'milk'
      ? `rgba(255, 255, 255, ${maxAlpha * 0.65})`
      : `rgba(224, 242, 254, ${maxAlpha})`;

  ctx.strokeStyle = plumeColor;
  ctx.lineWidth = 1.25;
  ctx.lineCap = 'round';

  const segStep = 6;
  const plumeSpacing = lw / (numPlumes + 1);

  // Graded sway amplitude based on temperature
  const swayBase = 1.2 + tFrac * 1.5;
  const swayHeightScale = 2.0 + tFrac * 3.0;

  for (let p = 0; p < numPlumes; p++) {
    const basePx = lx + (p + 1) * plumeSpacing;
    const pPhase = p * 1.35;
    const pFreq = 0.045 + (p % 2) * 0.015;

    ctx.beginPath();
    let started = false;

    // Plumes rise from bottom base (bottomY) up towards liquid surface (ly)
    for (let curY = bottomY - 3; curY >= ly + 2; curY -= segStep) {
      const heightFrac = (bottomY - curY) / lh;
      const sway = Math.sin(curY * pFreq - tSec * flowSpeed + pPhase) * (swayBase + heightFrac * swayHeightScale);
      const px = basePx + sway;

      if (!started) {
        ctx.moveTo(px, curY);
        started = true;
      } else {
        ctx.lineTo(px, curY);
      }
    }
    ctx.stroke();

    // Subtle upward-moving convection thermal eddies (δίνες)
    const eddyPhase = (tSec * flowSpeed * 0.45 + p * 0.28) % 1;
    const eddyY = bottomY - 4 - eddyPhase * (lh - 8);
    const eddyHeightFrac = (bottomY - eddyY) / lh;
    const eddySway = Math.sin(eddyY * pFreq - tSec * flowSpeed + pPhase) * (swayBase + eddyHeightFrac * swayHeightScale);
    const eddyX = basePx + eddySway;
    const eddyR = 0.85 + ((p % 3) * 0.4) * (0.8 + tFrac * 0.35);

    ctx.beginPath();
    ctx.arc(eddyX, eddyY, eddyR, 0, Math.PI * 2);
    ctx.fillStyle = plumeColor;
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Animated Boiling Bubbles:
 * - < 80°C: No bubbles (only thermal convection eddies).
 * - 80°C - 90°C: Starts very small ("πολυ πολυ μικρες"), gradually growing ("σιγα σιγα μεγαλωνε τες").
 * - > 90°C: Obvious bubbles ("φανερες φυσαλιδες"), but kept reasonably small ("και μικρες") expanding with boil.
 */
export function renderBoilingBubbles(
  ctx: CanvasRenderingContext2D,
  lx: number,
  ly: number,
  lw: number,
  lh: number,
  temperature: number,
  isBoiling: boolean,
  boilingIntensity: number,
  nowMs: number
): void {
  if (lh < 8) return;
  if (temperature < 80 && !isBoiling) return;

  ctx.save();
  const time = nowMs / 1000;

  let numBubbles: number;
  let riseSpeed: number;
  let bubbleSizeScale: number;
  let isSimmer = false;

  if (temperature >= 90 || isBoiling) {
    // Obvious boiling bubbles after 90°C, kept neat and small ("και μικρες")
    const tBoil = Math.max(0, Math.min(1, (temperature - 90) / 10));
    const effectiveIntensity = isBoiling ? Math.max(tBoil, Math.max(0.4, boilingIntensity)) : tBoil;

    numBubbles = Math.round(14 + effectiveIntensity * 18);
    riseSpeed = 2.0 + effectiveIntensity * 1.8;
    bubbleSizeScale = 0.85 + effectiveIntensity * 0.35; // 0.85 at 90°C, 1.20 at full boil
  } else {
    // 80°C to 90°C: Micro-bubbles starting very small and gradually growing
    isSimmer = true;
    const tSimmer = Math.max(0, Math.min(1, (temperature - 80) / 10)); // 0.0 at 80°C, 1.0 at 90°C

    numBubbles = Math.round(4 + tSimmer * 9); // 4 at 80°C up to 13 at 90°C
    riseSpeed = 1.1 + tSimmer * 0.8;
    bubbleSizeScale = 0.45 + tSimmer * 0.35; // 0.45 at 80°C ("πολυ πολυ μικρες") to 0.80 at 90°C
  }

  // Batched bubble geometry (3 draw calls per container instead of ~110!)
  const bodyPts: Array<{ bx: number; by: number; r: number; phase: number }> = [];
  ctx.beginPath();
  for (let i = 0; i < numBubbles; i++) {
    const seed = (i * 37.7) % 1;
    const colSeed = (i * 61.3) % Math.max(10, lw - 16);
    const speedVariation = 0.8 + ((i * 17) % 5) * 0.1;
    const phase = (time * riseSpeed * speedVariation + seed) % 1;
    const wobble = Math.sin(time * 5.2 + i * 1.7) * (1.2 + phase * 2.2);
    const bx = lx + 8 + colSeed + wobble;
    const by = ly + lh - 4 - phase * (lh - 6);
    const baseR = (1.0 + (i % 4) * 0.45) * bubbleSizeScale;
    const r = Math.max(0.65, baseR * (0.8 + phase * 0.45));
    bodyPts.push({ bx, by, r, phase });
    ctx.moveTo(bx + r, by);
    ctx.arc(bx, by, r, 0, Math.PI * 2);
  }
  ctx.fillStyle = isSimmer ? 'rgba(255, 255, 255, 0.42)' : 'rgba(255, 255, 255, 0.58)';
  ctx.fill();
  ctx.strokeStyle = isSimmer ? 'rgba(255, 255, 255, 0.65)' : 'rgba(255, 255, 255, 0.88)';
  ctx.lineWidth = isSimmer ? 0.6 : 0.8;
  ctx.stroke();

  ctx.beginPath();
  for (let i = 0; i < bodyPts.length; i++) {
    const { bx, by, r } = bodyPts[i];
    if (r >= 1.2) {
      const hr = Math.max(0.4, r * 0.25);
      const hx = bx - r * 0.32;
      const hy = by - r * 0.32;
      ctx.moveTo(hx + hr, hy);
      ctx.arc(hx, hy, hr, 0, Math.PI * 2);
    }
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.90)';
  ctx.fill();

  if (!isSimmer) {
    ctx.beginPath();
    let anyPop = false;
    for (let i = 0; i < bodyPts.length; i++) {
      const { bx, r, phase } = bodyPts[i];
      if (phase > 0.94) {
        anyPop = true;
        const popFrac = (phase - 0.94) / 0.06;
        const pr = r * (1.1 + popFrac * 1.2);
        ctx.moveTo(bx + pr, ly);
        ctx.arc(bx, ly, pr, 0, Math.PI * 2);
      }
    }
    if (anyPop) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }
  }

  ctx.restore();
}

let cachedSteamPuffSprite: HTMLCanvasElement | null = null;
function getSteamPuffSprite(): HTMLCanvasElement | null {
  if (cachedSteamPuffSprite) return cachedSteamPuffSprite;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const sCtx = c.getContext('2d');
  if (!sCtx) return null;
  const grad = sCtx.createRadialGradient(32, 32, 3, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.58)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  sCtx.fillStyle = grad;
  sCtx.beginPath();
  sCtx.arc(32, 32, 32, 0, Math.PI * 2);
  sCtx.fill();
  cachedSteamPuffSprite = c;
  return c;
}

/**
 * Animated Billowing Steam Puffs rising into the air from the hot liquid surface
 */
export function renderSteam(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  sw: number,
  temperature: number,
  isBoiling: boolean,
  _boilingIntensity: number,
  nowMs: number
): void {
  if (temperature < 58 && !isBoiling) return;

  ctx.save();
  const time = nowMs / 1000;
  const puffSprite = getSteamPuffSprite();

  let numPuffs = 5;
  let riseH = 45;
  let maxAlpha = 0.22;

  if (temperature >= 95 || isBoiling) {
    numPuffs = 14;
    riseH = 85;
    maxAlpha = 0.40;
  } else if (temperature >= 80) {
    numPuffs = 9;
    riseH = 65;
    maxAlpha = 0.30;
  } else {
    numPuffs = 5;
    riseH = 45;
    maxAlpha = 0.18;
  }

  for (let i = 0; i < numPuffs; i++) {
    const seed = (i * 29.3) % 1;
    const speed = 0.7 + ((i * 13) % 5) * 0.12;
    const phase = (time * speed + seed) % 1;

    const spreadX = ((i - (numPuffs - 1) / 2) / (numPuffs / 2)) * (sw * 0.38);
    const sway = Math.sin(time * 2.2 + i * 1.6) * 14;
    const px = sx + spreadX + sway;
    const py = sy - phase * riseH;

    const radius = 6 + phase * (16 + (i % 3) * 6);
    const fadeIn = Math.min(1.0, phase * 3.5);
    const fadeOut = Math.max(0, 1.0 - phase);
    const opacity = Math.min(1, fadeIn * fadeOut * maxAlpha * 1.2);

    if (puffSprite) {
      ctx.globalAlpha = opacity;
      ctx.drawImage(puffSprite, px - radius, py - radius, radius * 2, radius * 2);
    } else {
      const grad = ctx.createRadialGradient(px, py, 2, px, py, radius);
      grad.addColorStop(0, `rgba(255, 255, 255, ${opacity})`);
      grad.addColorStop(0.55, `rgba(255, 255, 255, ${opacity * 0.58})`);
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.beginPath();
      ctx.arc(px, py, radius, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
    }
  }

  ctx.restore();
}

/**
 * 7. Dynamic Transparent T - t Real-Time Graph
 * Title: "Διάγραμμα Θερμοκρασίας - Χρόνου (θ - t)"
 * Vertical Axis: θ (°C), Horizontal Axis: t (s)
 */
