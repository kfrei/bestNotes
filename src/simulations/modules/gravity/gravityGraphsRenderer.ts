import type {
  GravityBodyGraphTelemetry,
  GravityBodyState,
  GravityGraphHitBox,
  GravityGraphKey,
  GravityGraphResizeHandle,
  GravityGraphSample,
  GravityLabConfig,
  GravityOverlayHitData,
  GravitySegment,
} from './types';
import { GRAVITY_PX_PER_M } from './gravityGeometry';
import { getGravitySpringsForBodies } from './gravitySpringBumpers';

const GRAPH_KEYS_ORDER: GravityGraphKey[] = ['xt', 'yt', 'ut', 'uxt', 'uyt', 'ku'];

export function sampleGravityGraphPoint(
  bodies: GravityBodyState[],
  kineticJ: number,
  potentialJ: number,
  elapsedSec: number,
  segments: GravitySegment[] = [],
  refFloorY?: number,
  gravityAccel = 9.8
): GravityGraphSample {
  const dynBodies = bodies.filter((b) => !b.pinned);
  const springs = getGravitySpringsForBodies(bodies);
  let uElastic = 0;
  for (const sp of springs) uElastic += sp.elasticEnergyJ;

  const dyn = dynBodies[0];
  if (!dyn) {
    return {
      t: elapsedSec,
      x: 0,
      y: 0,
      xGround: 0,
      yGround: 0,
      u: 0,
      ux: 0,
      uy: 0,
      k: kineticJ,
      uPot: potentialJ,
      uElastic,
    };
  }

  // Compute leftmost & lowest scene bounds for (0,0) = bottom-left origin mode
  let minSceneX = dyn.initCx - dyn.radius;
  let maxSceneY = refFloorY ?? dyn.initCy + dyn.radius;
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (seg.ax < minSceneX) minSceneX = seg.ax;
    if (seg.bx < minSceneX) minSceneX = seg.bx;
    if (seg.ay > maxSceneY) maxSceneY = seg.ay;
    if (seg.by > maxSceneY) maxSceneY = seg.by;
  }

  const computeForBody = (b: GravityBodyState): GravityBodyGraphTelemetry => {
    const dxM = (b.cx - b.initCx) / GRAVITY_PX_PER_M;
    const dyM = (b.initCy - b.cy) / GRAVITY_PX_PER_M;
    const vxMs = b.vx / GRAVITY_PX_PER_M;
    const vyMs = -b.vy / GRAVITY_PX_PER_M;
    const xGround = Math.max(0, (b.cx - minSceneX) / GRAVITY_PX_PER_M);
    const yGround = Math.max(0, (maxSceneY - (b.cy + b.radius)) / GRAVITY_PX_PER_M);
    const speedMs = Math.hypot(vxMs, vyMs);
    let uVal = 0;
    if (Math.abs(vxMs) >= 0.05) uVal = (vxMs >= 0 ? 1 : -1) * speedMs;
    else if (Math.abs(vyMs) >= 0.05) uVal = (vyMs >= 0 ? 1 : -1) * speedMs;
    const kBody = 0.5 * b.mass * speedMs * speedMs;
    const uBody = b.mass * gravityAccel * yGround;
    return {
      x: dxM,
      y: dyM,
      xGround,
      yGround,
      u: uVal,
      ux: vxMs,
      uy: vyMs,
      k: Math.max(0, kBody),
      uPot: Math.max(0, uBody),
    };
  };

  const byBody: Record<string, GravityBodyGraphTelemetry> = {};
  let totalSysK = 0;
  let totalSysU = 0;
  for (const b of dynBodies) {
    const tel = computeForBody(b);
    byBody[b.strokeId] = tel;
    totalSysK += tel.k;
    totalSysU += tel.uPot;
  }

  const primary = byBody[dyn.strokeId];

  return {
    t: elapsedSec,
    x: primary.x,
    y: primary.y,
    xGround: primary.xGround,
    yGround: primary.yGround,
    u: primary.u,
    ux: primary.ux,
    uy: primary.uy,
    k: Math.max(0, dynBodies.length > 1 ? totalSysK : kineticJ),
    uPot: Math.max(0, dynBodies.length > 1 ? totalSysU : potentialJ),
    uElastic: Math.max(0, uElastic),
    byBody,
  };
}

export interface RenderGravityGraphsParams {
  ctx: CanvasRenderingContext2D;
  pageWidth: number;
  pageHeight: number;
  isDarkPaper: boolean;
  bodies: GravityBodyState[];
  segments?: GravitySegment[];
  config: GravityLabConfig;
  samples: GravityGraphSample[];
  selectedKeys: GravityGraphKey[];
  isLassoTool?: boolean;
  draggingKeys: GravityGraphKey[];
  resizingState: { mode: 'width' | 'height'; stackedKeys: GravityGraphKey[] } | null;
  hitRef: { current: GravityOverlayHitData | null };
}

/**
 * Renders transparent on-paper Mechanics diagrams (x-t, u-t, and combined K, U - t)
 * matching the exact aesthetic, resize handles (↔ / ↕), and drag/multi-select behavior
 * of the Harmonic Oscillation diagrams.
 */
export function renderGravityGraphsOverlay(params: RenderGravityGraphsParams): void {
  const {
    ctx,
    pageWidth,
    pageHeight,
    isDarkPaper,
    bodies,
    segments = [],
    config,
    samples,
    selectedKeys,
    isLassoTool = false,
    draggingKeys,
    resizingState,
    hitRef,
  } = params;

  const graphs = config.graphs;
  const visibleKeys = GRAPH_KEYS_ORDER.filter((k) => Boolean(graphs?.[k]?.visible));
  if (visibleKeys.length === 0) {
    hitRef.current = null;
    return;
  }

  const axisInk = isDarkPaper ? '#f8fafc' : '#0f172a';
  const graphBoxes: GravityGraphHitBox[] = [];
  const graphResizeHandles: GravityGraphResizeHandle[] = [];

  // Smart default layout: place cleanly below dynamic bodies (or top-right if bodies are near bottom)
  const dynBodies = bodies.filter((b) => !b.pinned);
  let anchorY = 120;
  if (dynBodies.length > 0) {
    const maxBodyBot = Math.max(
      ...dynBodies.map((b) => b.initCy + (b.shapeKind === 'ball' ? b.radius : b.halfH))
    );
    const minBodyTop = Math.min(
      ...dynBodies.map((b) => b.initCy - (b.shapeKind === 'ball' ? b.radius : b.halfH))
    );
    anchorY = maxBodyBot + 80 < pageHeight - 240 ? maxBodyBot + 72 : Math.max(36, minBodyTop - 210);
  }

  const defaultGraphW = Math.min(340, Math.max(240, Math.round(pageWidth * 0.42)));
  const defaultBaseX = Math.max(28, Math.round(pageWidth - defaultGraphW - 44));

  // Time window (scrolls smoothly once elapsed > windowSec, showing latest window)
  const latestT = samples.length > 0 ? samples[samples.length - 1].t : 0;
  const minWindowSec = 6.0;
  const windowSec = Math.max(minWindowSec, Math.min(12.0, latestT > minWindowSec ? latestT : minWindowSec));
  const tStart = Math.max(0, latestT - windowSec);
  const tSpan = Math.max(0.001, windowSec);

  const useBottomLeftOrigin = (config.graphOriginMode ?? 'bottom-left') === 'bottom-left';
  const trackedId = config.trackedBodyId;
  const isSystemMode = trackedId === 'system';
  const activeBodyId =
    !isSystemMode && trackedId && dynBodies.some((b) => b.strokeId === trackedId)
      ? trackedId
      : dynBodies[0]?.strokeId;

  const readSample = (s: GravityGraphSample) => {
    const bTel = activeBodyId && s.byBody ? s.byBody[activeBodyId] : undefined;
    return {
      x: bTel ? bTel.x : s.x,
      y: bTel ? bTel.y : (s.y ?? 0),
      xGround: bTel ? bTel.xGround : (s.xGround ?? s.x),
      yGround: bTel ? bTel.yGround : (s.yGround ?? s.y ?? 0),
      u: bTel ? bTel.u : s.u,
      ux: bTel ? bTel.ux : (s.ux ?? 0),
      uy: bTel ? bTel.uy : (s.uy ?? 0),
      k: isSystemMode ? s.k : (bTel ? bTel.k : s.k),
      uPot: isSystemMode ? s.uPot : (bTel ? bTel.uPot : s.uPot),
      uElastic: isSystemMode || dynBodies.length === 1 ? (s.uElastic ?? 0) : 0,
    };
  };

  // Auto-scales computed from recorded samples so curves fill the envelope cleanly
  let maxAbsX = 1.0;
  let maxAbsY = 1.0;
  let maxAbsU = 2.0;
  let maxAbsUx = 2.0;
  let maxAbsUy = 2.0;
  let maxEnergy = 5.0;
  let hasAnyElastic = false;
  for (let i = 0; i < samples.length; i++) {
    const raw = samples[i];
    if (raw.t < tStart - 0.1) continue;
    const s = readSample(raw);
    const ax = Math.abs(useBottomLeftOrigin ? s.xGround : s.x);
    const ay = Math.abs(useBottomLeftOrigin ? s.yGround : s.y);
    const au = Math.abs(s.u);
    const aux = Math.abs(s.ux);
    const auy = Math.abs(s.uy);
    if (ax > maxAbsX) maxAbsX = ax;
    if (ay > maxAbsY) maxAbsY = ay;
    if (au > maxAbsU) maxAbsU = au;
    if (aux > maxAbsUx) maxAbsUx = aux;
    if (auy > maxAbsUy) maxAbsUy = auy;
    if (s.k > maxEnergy) maxEnergy = s.k;
    if (s.uPot > maxEnergy) maxEnergy = s.uPot;
    if (s.uElastic > 0.05) hasAnyElastic = true;
    if (s.uElastic > maxEnergy) maxEnergy = s.uElastic;
    if (s.k + s.uPot + s.uElastic > maxEnergy) maxEnergy = s.k + s.uPot + s.uElastic;
  }
  // Gentle headroom so peak doesn't clip
  maxAbsX *= 1.08;
  maxAbsY *= 1.08;
  maxAbsU *= 1.08;
  maxAbsUx *= 1.08;
  maxAbsUy *= 1.08;
  maxEnergy *= 1.08;

  let runningPrevBotY = anchorY;

  for (let idx = 0; idx < visibleKeys.length; idx++) {
    const gKey = visibleKeys[idx];
    const gCfg = graphs[gKey] || { visible: true };
    const gW = gCfg.width || defaultGraphW;
    const isPositiveOnly =
      gKey === 'ku' || (useBottomLeftOrigin && (gKey === 'xt' || gKey === 'yt'));

    const envHalfH = gCfg.height || 52;
    const topPad = 26;
    const botPad = isPositiveOnly ? 20 : 22;
    const totalBoxH = isPositiveOnly
      ? envHalfH * 2 + topPad + botPad
      : envHalfH * 2 + topPad + botPad;

    const defaultX = defaultBaseX;
    const defaultY = idx === 0 ? anchorY : runningPrevBotY + 28;
    if (!gCfg.customMoved) {
      runningPrevBotY = defaultY + totalBoxH;
    } else if (idx === 0) {
      runningPrevBotY = defaultY + totalBoxH;
    }

    const gx = gCfg.customMoved && gCfg.x !== undefined ? gCfg.x : defaultX;
    const gy = gCfg.customMoved && gCfg.y !== undefined ? gCfg.y : defaultY;

    const axisLeftX = gx + 18;
    const axisRightX = gx + gW - 14;
    const axisTopY = gy;
    const axisBotY = gy + totalBoxH;

    // For x-t and u-t: t-axis is in the middle; for K, U - t: t-axis is at the bottom
    const axisMidY = isPositiveOnly ? axisBotY - botPad : axisTopY + topPad + envHalfH;
    const yEnvTop = isPositiveOnly ? axisTopY + topPad : axisMidY - envHalfH;
    const yEnvBot = isPositiveOnly ? axisMidY : axisMidY + envHalfH;

    ctx.save();

    // Clean rounded selection outline ONLY when selected with the Lasso tool
    if (isLassoTool && selectedKeys.includes(gKey)) {
      ctx.save();
      const bx = gx - 6;
      const by = axisTopY - 8;
      const bw = gW + 12;
      const bh = totalBoxH + 16;
      ctx.fillStyle = 'rgba(37, 99, 235, 0.04)';
      ctx.strokeStyle = 'rgba(37, 99, 235, 0.65)';
      ctx.lineWidth = 1.35;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(bx, by, bw, bh, 8);
      } else {
        ctx.rect(bx, by, bw, bh);
      }
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Register full bounding hit box for drag & Lasso multi-select
    graphBoxes.push({
      key: gKey,
      x: gx - 4,
      y: axisTopY - 6,
      origX: gx,
      origY: gy,
      width: gW + 8,
      height: totalBoxH + 12,
    });

    // 1. Blue dashed envelope line (#2563eb) ONLY on K, U - t (total energy ceiling);
    //    position and velocity graphs stay completely clean without horizontal dashed lines!
    ctx.save();
    if (gKey === 'ku') {
      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = 2.1;
      ctx.lineCap = 'round';
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(axisLeftX, yEnvTop);
      ctx.lineTo(axisRightX - 16, yEnvTop);
      ctx.stroke();
    }

    const isResizingHeight =
      resizingState?.mode === 'height' && resizingState.stackedKeys.includes(gKey);
    ctx.setLineDash([]);
    ctx.strokeStyle = isResizingHeight ? '#1d4ed8' : '#2563eb';
    ctx.lineWidth = 1.85;
    ctx.lineJoin = 'round';

    const envYs = isPositiveOnly ? [yEnvTop] : [yEnvTop, yEnvBot];
    for (const envY of envYs) {
      const rhX = axisRightX - 8;
      const rhY = envY;
      const hLen = 7;
      const wLen = 3.4;
      const wSpr = 3.0;
      if (isResizingHeight) {
        ctx.fillStyle = 'rgba(37, 99, 235, 0.14)';
        ctx.beginPath();
        ctx.arc(rhX, rhY, 9.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.moveTo(rhX, rhY - hLen);
      ctx.lineTo(rhX, rhY + hLen);
      ctx.moveTo(rhX - wSpr, rhY - hLen + wLen);
      ctx.lineTo(rhX, rhY - hLen);
      ctx.lineTo(rhX + wSpr, rhY - hLen + wLen);
      ctx.moveTo(rhX - wSpr, rhY + hLen - wLen);
      ctx.lineTo(rhX, rhY + hLen);
      ctx.lineTo(rhX + wSpr, rhY + hLen - wLen);
      ctx.stroke();
      graphResizeHandles.push({
        key: gKey,
        mode: 'height',
        x: rhX,
        y: rhY,
        axisLeftX,
        axisRefY: axisMidY,
        gx,
        customMoved: Boolean(gCfg.customMoved),
      });
    }

    // ↔ width resize handle right of the t-axis arrow
    const isResizingWidth =
      resizingState?.mode === 'width' && resizingState.stackedKeys.includes(gKey);
    const rwX = axisRightX + 12;
    const rwY = axisMidY;
    const wHalf = 7;
    const wWing = 3.4;
    const wSpread = 3.0;
    if (isResizingWidth) {
      ctx.fillStyle = 'rgba(37, 99, 235, 0.14)';
      ctx.beginPath();
      ctx.arc(rwX, rwY, 9.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = isResizingWidth ? '#1d4ed8' : '#2563eb';
    ctx.beginPath();
    ctx.moveTo(rwX - wHalf, rwY);
    ctx.lineTo(rwX + wHalf, rwY);
    ctx.moveTo(rwX - wHalf + wWing, rwY - wSpread);
    ctx.lineTo(rwX - wHalf, rwY);
    ctx.lineTo(rwX - wHalf + wWing, rwY + wSpread);
    ctx.moveTo(rwX + wHalf - wWing, rwY - wSpread);
    ctx.lineTo(rwX + wHalf, rwY);
    ctx.lineTo(rwX + wHalf - wWing, rwY + wSpread);
    ctx.stroke();
    graphResizeHandles.push({
      key: gKey,
      mode: 'width',
      x: rwX,
      y: rwY,
      axisLeftX,
      axisRefY: axisMidY,
      gx,
      customMoved: Boolean(gCfg.customMoved),
    });
    ctx.restore();

    // 2. Crisp dark axes with arrows (same style as oscillation graphs)
    ctx.save();
    ctx.strokeStyle = axisInk;
    ctx.fillStyle = axisInk;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Vertical axis + arrowhead
    ctx.beginPath();
    ctx.moveTo(axisLeftX, axisBotY - (isPositiveOnly ? 10 : 0));
    ctx.lineTo(axisLeftX, axisTopY + 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(axisLeftX - 5.2, axisTopY + 10);
    ctx.lineTo(axisLeftX, axisTopY + 1);
    ctx.lineTo(axisLeftX + 5.2, axisTopY + 10);
    ctx.stroke();

    // Horizontal t-axis + arrowhead
    ctx.beginPath();
    ctx.moveTo(axisLeftX, axisMidY);
    ctx.lineTo(axisRightX - 1, axisMidY);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(axisRightX - 9.5, axisMidY - 5.2);
    ctx.lineTo(axisRightX, axisMidY);
    ctx.lineTo(axisRightX - 9.5, axisMidY + 5.2);
    ctx.stroke();

    // Axis labels (italic Georgia serif, identical to oscillation graphs)
    ctx.font = 'bold italic 17px Georgia, "Times New Roman", serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'right';
    if (gKey === 'xt') {
      ctx.fillText('x', axisLeftX - 7, axisTopY + 11);
    } else if (gKey === 'yt') {
      ctx.fillText('y', axisLeftX - 7, axisTopY + 11);
    } else if (gKey === 'ut') {
      ctx.fillText('u', axisLeftX - 7, axisTopY + 11);
    } else if (gKey === 'uxt') {
      ctx.fillText('uₓ', axisLeftX - 5, axisTopY + 11);
    } else if (gKey === 'uyt') {
      ctx.fillText('uᵧ', axisLeftX - 5, axisTopY + 11);
    } else {
      ctx.fillText('E', axisLeftX - 7, axisTopY + 11);
    }

    ctx.textAlign = 'center';
    ctx.fillText('t', axisRightX - 2, axisMidY - 14);
    ctx.restore();

    // For K, U - t: clean transparent legend (● K  ● U) at top-right of diagram
    if (gKey === 'ku') {
      ctx.save();
      ctx.font = 'bold 12px system-ui, -apple-system, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      const legY = axisTopY + 10;
      const legX = axisRightX - 88;

      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.arc(legX, legY, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillText('K', legX + 7, legY + 0.5);

      ctx.fillStyle = '#059669';
      ctx.beginPath();
      ctx.arc(legX + 36, legY, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillText('U', legX + 43, legY + 0.5);
      ctx.restore();
    }

    // 3. Plot live curves
    const plotW = Math.max(20, axisRightX - 18 - axisLeftX);
    const drawCurve = (
      getVal: (s: GravityGraphSample) => number,
      color: string,
      mapY: (v: number) => number
    ) => {
      if (samples.length === 0) return;

      let lastPx = axisLeftX;
      let lastPy = mapY(0);
      let started = false;

      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();

      for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        if (s.t < tStart) continue;
        const px = axisLeftX + ((s.t - tStart) / tSpan) * plotW;
        const py = mapY(getVal(s));
        if (!started) {
          ctx.moveTo(px, py);
          started = true;
        } else {
          ctx.lineTo(px, py);
        }
        lastPx = px;
        lastPy = py;
      }

      if (started) {
        ctx.stroke();

        // Live glowing endpoint dot (matching oscillation diagrams)
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.22;
        ctx.beginPath();
        ctx.arc(lastPx, lastPy, 7.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(lastPx, lastPy, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    const posSpanH = Math.max(16, axisMidY - yEnvTop);
    if (gKey === 'xt') {
      drawCurve(
        (raw) => {
          const s = readSample(raw);
          return useBottomLeftOrigin ? s.xGround : s.x;
        },
        '#92400e',
        (v) =>
          isPositiveOnly
            ? axisMidY - Math.max(0, Math.min(1, v / maxAbsX)) * posSpanH
            : axisMidY - Math.max(-1, Math.min(1, v / maxAbsX)) * envHalfH
      );
    } else if (gKey === 'yt') {
      drawCurve(
        (raw) => {
          const s = readSample(raw);
          return useBottomLeftOrigin ? s.yGround : s.y;
        },
        '#0d9488',
        (v) =>
          isPositiveOnly
            ? axisMidY - Math.max(0, Math.min(1, v / maxAbsY)) * posSpanH
            : axisMidY - Math.max(-1, Math.min(1, v / maxAbsY)) * envHalfH
      );
    } else if (gKey === 'ut') {
      drawCurve(
        (raw) => readSample(raw).u,
        '#9333ea',
        (v) => axisMidY - Math.max(-1, Math.min(1, v / maxAbsU)) * envHalfH
      );
    } else if (gKey === 'uxt') {
      drawCurve(
        (raw) => readSample(raw).ux,
        '#4f46e5',
        (v) => axisMidY - Math.max(-1, Math.min(1, v / maxAbsUx)) * envHalfH
      );
    } else if (gKey === 'uyt') {
      drawCurve(
        (raw) => readSample(raw).uy,
        '#db2777',
        (v) => axisMidY - Math.max(-1, Math.min(1, v / maxAbsUy)) * envHalfH
      );
    } else {
      // Draw U_el (orange, if present), then U_grav (green), then K (blue) on top
      if (hasAnyElastic) {
        drawCurve(
          (raw) => readSample(raw).uElastic,
          '#ea580c',
          (v) => axisMidY - Math.max(0, Math.min(1, v / maxEnergy)) * posSpanH
        );
      }
      drawCurve(
        (raw) => readSample(raw).uPot,
        '#059669',
        (v) => axisMidY - Math.max(0, Math.min(1, v / maxEnergy)) * posSpanH
      );
      drawCurve(
        (raw) => readSample(raw).k,
        '#2563eb',
        (v) => axisMidY - Math.max(0, Math.min(1, v / maxEnergy)) * posSpanH
      );
    }

    ctx.restore();
  }

  // Subtle (0,0) coordinate origin crosshair on canvas whenever x-t or y-t is visible
  if ((graphs?.xt?.visible || graphs?.yt?.visible) && dynBodies.length > 0) {
    const dyn = dynBodies[0];
    let ox = dyn.initCx;
    let oy = dyn.initCy;
    if (useBottomLeftOrigin) {
      ox = dyn.initCx - dyn.radius;
      oy = dyn.initCy + dyn.radius;
      for (let i = 0; i < segments.length; i++) {
        const seg = segments[i];
        if (seg.ax < ox) ox = seg.ax;
        if (seg.bx < ox) ox = seg.bx;
        if (seg.ay > oy) oy = seg.ay;
        if (seg.by > oy) oy = seg.by;
      }
    }
    ox = Math.max(18, Math.min(pageWidth - 18, ox));
    oy = Math.max(18, Math.min(pageHeight - 18, oy));

    const markerColor = isDarkPaper ? 'rgba(226, 232, 240, 0.72)' : 'rgba(51, 65, 85, 0.65)';
    const markerAxisColor = isDarkPaper ? 'rgba(226, 232, 240, 0.50)' : 'rgba(71, 85, 105, 0.48)';
    const armNeg = 7;
    const armPos = 17;

    ctx.save();
    ctx.strokeStyle = markerAxisColor;
    ctx.fillStyle = markerColor;
    ctx.lineWidth = 1.15;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Horizontal x crosshair arm (+x to the right)
    ctx.beginPath();
    ctx.moveTo(ox - armNeg, oy);
    ctx.lineTo(ox + armPos, oy);
    ctx.moveTo(ox + armPos - 3.5, oy - 2.3);
    ctx.lineTo(ox + armPos, oy);
    ctx.lineTo(ox + armPos - 3.5, oy + 2.3);
    ctx.stroke();

    // Vertical y crosshair arm (+y upwards)
    ctx.beginPath();
    ctx.moveTo(ox, oy + armNeg);
    ctx.lineTo(ox, oy - armPos);
    ctx.moveTo(ox - 2.3, oy - armPos + 3.5);
    ctx.lineTo(ox, oy - armPos);
    ctx.lineTo(ox + 2.3, oy - armPos + 3.5);
    ctx.stroke();

    // Small crisp origin dot
    ctx.beginPath();
    ctx.arc(ox, oy, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Discreet (0,0) label tucked below-left (or below-right near left margin)
    ctx.font = 'italic 600 9.5px "Times New Roman", Georgia, serif';
    const placeRight = ox < 44;
    ctx.textAlign = placeRight ? 'left' : 'right';
    ctx.textBaseline = oy > pageHeight - 28 ? 'bottom' : 'top';
    const labelX = placeRight ? ox + 5 : ox - 5;
    const labelY = oy > pageHeight - 28 ? oy - 6 : oy + 5;
    ctx.fillText('(0,0)', labelX, labelY);
    ctx.restore();
  }

  hitRef.current = {
    graphBoxes,
    graphResizeHandles,
  };
}
