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
  getContainersCurveMeta,
  getLiquidShortGreekName,
  getTempAxisConfig,
  getTimeAxisConfig,
  type ContainerCurveMeta,
} from './heatRendererHelpers';
import { tc } from '../../../i18n/canvasLocale';

export function renderThermalGraph(
  ctx: CanvasRenderingContext2D,
  sim: HeatSimConfig,
  isDark: boolean,
  g: HeatGraphConfig = sim.graph,
  hoverPoint?: { x: number; y: number } | null,
  metaMap?: Map<string, ContainerCurveMeta>
): void {
  const gx = g.x;
  const gy = g.y;
  const gw = g.width;
  const gh = g.height;

  ctx.save();

  // Glass Card Background (iPadOS frosted glass)
  ctx.beginPath();
  ctx.roundRect(gx, gy, gw, gh, 16);
  ctx.fillStyle = isDark ? 'rgba(15, 23, 42, 0.82)' : 'rgba(253, 251, 247, 0.88)';
  ctx.fill();
  ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.18)' : 'rgba(255, 255, 255, 0.90)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Close Button '✕' at top right (gx + gw - 18, gy + 17)
  ctx.save();
  ctx.beginPath();
  ctx.arc(gx + gw - 18, gy + 17, 9, 0, Math.PI * 2);
  ctx.fillStyle = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.04)';
  ctx.fill();
  ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.20)' : 'rgba(0, 0, 0, 0.12)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(gx + gw - 21.5, gy + 13.5);
  ctx.lineTo(gx + gw - 14.5, gy + 20.5);
  ctx.moveTo(gx + gw - 14.5, gy + 13.5);
  ctx.lineTo(gx + gw - 21.5, gy + 20.5);
  ctx.strokeStyle = isDark ? '#94a3b8' : '#64748b';
  ctx.lineWidth = 1.35;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();

  // Header Title
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillStyle = isDark ? '#f8fafc' : '#234978';
  ctx.textAlign = 'left';
  ctx.fillText(
    tc('Διάγραμμα Θερμοκρασίας - Χρόνου (θ - t)', 'Temperature – Time Graph (θ – t)'),
    gx + 16,
    gy + 19
  );

  // Plot Area with ample margin so title and axes never collide!
  const plotX = gx + 46;
  const plotY = gy + 48;
  const plotW = gw - 68;
  const plotH = gh - 76;

  const effectiveMeta = metaMap || getContainersCurveMeta(sim, isDark);
  const allContainers = sim.objects.filter(
    (o) => o.type === 'beaker' || o.type === 'wide-basin' || o.type === 'flask'
  );
  let boundIds = g.boundContainerIds && g.boundContainerIds.length > 0 ? [...g.boundContainerIds] : [];
  if (boundIds.length === 0) {
    boundIds = allContainers.map((c) => c.id);
  } else if (boundIds.length === 1) {
    // If 1 container is bound and it is part of a nested multi-container system (e.g., A, B, Γ nested together),
    // automatically include all filled containers in that nested chain so all 2 or 3 interacting curves plot together!
    const getRootVesselId = (c: HeatObject): string => {
      let cur: HeatObject | undefined = c;
      let safety = 0;
      while (cur && safety < 6) {
        const p = findParentVessel(cur, allContainers);
        if (!p) return cur.id;
        cur = p;
        safety++;
      }
      return c.id;
    };
    const seedObj = allContainers.find((c) => c.id === boundIds[0]);
    if (seedObj) {
      const rootId = getRootVesselId(seedObj);
      const chainContainers = allContainers.filter(
        (c) => (c.containerState?.volumeMl ?? 0) > 0 && getRootVesselId(c) === rootId
      );
      if (chainContainers.length > 1) {
        boundIds = chainContainers.map((c) => c.id);
      }
    }
  }

  // Calculate highest recorded temperature among plotted containers to configure dynamic vertical axis
  let maxRecordedTemp = sim.ambientTemperature ?? 20.0;
  for (const cId of boundIds) {
    const cObj = sim.objects.find((o) => o.id === cId);
    if (cObj?.containerState?.temperature !== undefined) {
      maxRecordedTemp = Math.max(maxRecordedTemp, cObj.containerState.temperature);
    }
  }
  const maxStride = sim.history.length > 200 ? Math.ceil(sim.history.length / 200) : 1;
  for (let hIdx = 0; hIdx < sim.history.length; hIdx++) {
    if (hIdx !== 0 && hIdx !== sim.history.length - 1 && hIdx % maxStride !== 0) continue;
    const pt = sim.history[hIdx];
    if (pt.tempEquilibrium !== undefined) {
      maxRecordedTemp = Math.max(maxRecordedTemp, pt.tempEquilibrium);
    }
    if (boundIds.length > 0) {
      for (let i = 0; i < boundIds.length; i++) {
        const cId = boundIds[i];
        const tempVal =
          pt.tempsByContainerId?.[cId] ??
          (i === 0 ? pt.temp1 : i === 1 ? pt.temp2 : undefined);
        if (tempVal !== undefined) {
          maxRecordedTemp = Math.max(maxRecordedTemp, tempVal);
        }
      }
    } else {
      if (typeof pt.temp1 === 'number') maxRecordedTemp = Math.max(maxRecordedTemp, pt.temp1);
      if (typeof pt.temp2 === 'number') maxRecordedTemp = Math.max(maxRecordedTemp, pt.temp2);
      if (pt.tempsByContainerId) {
        for (const t of Object.values(pt.tempsByContainerId)) {
          if (typeof t === 'number') maxRecordedTemp = Math.max(maxRecordedTemp, t);
        }
      }
    }
  }

  // Dynamic Temperature Axis configuration (50 -> 100 -> 150 -> 200+ without upper limit)
  const { tempMax, ticks: tempTicks } = getTempAxisConfig(maxRecordedTemp);

  // Time Axis configuration (dynamic, starting strictly from t = 0)
  const lastT = sim.history.length > 0 ? sim.history[sim.history.length - 1].timeSec : 0;
  const { tMax, ticks } = getTimeAxisConfig(lastT);

  const mapX = (t: number) => plotX + (Math.max(0, t) / tMax) * plotW;
  const mapY = (temp: number) => plotY + plotH - (Math.max(0, Math.min(tempMax, temp)) / tempMax) * plotH;

  // Temperature Grid lines (dynamic based on tempTicks)
  ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)';
  ctx.lineWidth = 1;
  for (const tick of tempTicks) {
    const py = mapY(tick.temp);
    ctx.beginPath();
    ctx.moveTo(plotX, py);
    ctx.lineTo(plotX + plotW, py);
    ctx.stroke();

    ctx.fillStyle = isDark ? '#94a3b8' : '#64748b';
    ctx.font = '9px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(tick.label, plotX - 6, py + 3);
  }

  // Vertical grid lines and dynamic time ticks along the horizontal axis
  for (const tick of ticks) {
    const tx = mapX(tick.t);
    if (tx > plotX + plotW) continue;

    // Faint vertical grid line
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(tx, plotY);
    ctx.lineTo(tx, plotY + plotH);
    ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.04)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    // Axis tick mark
    ctx.beginPath();
    ctx.moveTo(tx, plotY + plotH);
    ctx.lineTo(tx, plotY + plotH + 4);
    ctx.strokeStyle = isDark ? '#94a3b8' : '#475569';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Dynamic Time Label
    ctx.fillStyle = isDark ? '#94a3b8' : '#64748b';
    ctx.font = '9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(tick.label, tx, plotY + plotH + 13);
  }

  // Time & Temp Axes
  ctx.strokeStyle = isDark ? '#94a3b8' : '#334155';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  // Vertical Axis θ
  ctx.moveTo(plotX, plotY - 4);
  ctx.lineTo(plotX, plotY + plotH);
  // Horizontal Axis t
  ctx.lineTo(plotX + plotW + 4, plotY + plotH);
  ctx.stroke();

  // Axis Labels - θ (°C) placed cleanly above vertical axis without colliding!
  ctx.fillStyle = isDark ? '#cbd5e1' : '#1e293b';
  ctx.font = 'bold 9.5px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('θ (°C)', plotX - 8, plotY - 10);
  ctx.textAlign = 'left';
  ctx.fillText(tMax >= 120 ? 't (min)' : 't (s)', plotX + plotW + 6, plotY + plotH + 3.5);

  // Plot Curves from history
  if (sim.history.length > 1) {
    // Only draw the ambient room temperature line (θπεριβάλλοντος);
    // do NOT draw a dashed spoiler line at θισορ so students discover the equilibrium temperature themselves!
    const ambient = sim.ambientTemperature ?? 20.0;
    const eqY = mapY(ambient);
    ctx.save();
    ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.34)' : 'rgba(100, 116, 139, 0.34)';
    ctx.lineWidth = 1.0;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(plotX, eqY);
    ctx.lineTo(plotX + plotW, eqY);
    ctx.stroke();
    ctx.fillStyle = isDark ? 'rgba(148, 163, 184, 0.48)' : 'rgba(100, 116, 139, 0.48)';
    ctx.font = '500 8px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(
      tc(`θπεριβάλλοντος = ${ambient.toFixed(1)}°C`, `θambient = ${ambient.toFixed(1)}°C`),
      plotX + plotW - 4,
      eqY + 10
    );
    ctx.restore();

    let legendX = plotX + 32;
    const legendY = gy + 34;

    const curvesToPlot: {
      cId: string;
      letter: string;
      color: string;
      label: string;
      liquidLabel: string;
      currentTemp: number;
      lastX?: number;
      lastY?: number;
      lastTempVal?: number;
    }[] = [];

    const orderedBoundIds = [...boundIds].sort((a, b) => {
      const la = effectiveMeta.get(a)?.letter || 'Ω';
      const lb = effectiveMeta.get(b)?.letter || 'Ω';
      return la.localeCompare(lb, 'el');
    });

    orderedBoundIds.forEach((cId: string) => {
      const idx = boundIds.indexOf(cId);
      const meta = effectiveMeta.get(cId);
      const container = sim.objects.find((o) => o.id === cId);
      const letter = meta?.letter ?? '';
      const color = meta?.color ?? (idx === 0 ? '#1e293b' : '#7c3aed');
      const liquidType = container?.containerState?.liquidType ?? meta?.liquidType ?? 'water';
      const liquidLabel =
        liquidType === 'oil'
          ? tc('Λάδι', 'Oil')
          : liquidType === 'milk'
          ? tc('Γάλα', 'Milk')
          : tc('Νερό', 'Water');
      const currentTemp = container?.containerState?.temperature ?? 20;

      // Draw Curve Line (decimated to <= 150 points for O(1) rendering speed on long 15+ min runs)
      ctx.save();
      ctx.beginPath();
      let started = false;
      let lastX: number | undefined;
      let lastY: number | undefined;
      let lastTempVal: number | undefined;
      const histLen = sim.history.length;
      const stepStride = histLen > 150 ? Math.ceil(histLen / 150) : 1;
      for (let hIdx = 0; hIdx < histLen; hIdx++) {
        if (hIdx !== 0 && hIdx !== histLen - 1 && hIdx % stepStride !== 0) continue;
        const pt = sim.history[hIdx];
        const tempVal =
          pt.tempsByContainerId?.[cId] ??
          (idx === 0 ? pt.temp1 : idx === 1 ? pt.temp2 : undefined);
        if (tempVal === undefined) continue;
        const x = mapX(pt.timeSec);
        const y = mapY(tempVal);
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
        lastX = x;
        lastY = y;
        lastTempVal = tempVal;
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.restore();

      curvesToPlot.push({
        cId,
        letter,
        color,
        label: letter ? `θ${letter}` : 'θ',
        liquidLabel,
        currentTemp,
        lastX,
        lastY,
        lastTempVal,
      });

      // Legend Item: "— θΑ (Νερό): 24°C" or "— θ (Νερό): 24°C" when single filled container
      const isCompactLegend = boundIds.length >= 3;
      ctx.font = isCompactLegend
        ? 'bold 8.5px system-ui, sans-serif'
        : 'bold 9.5px system-ui, sans-serif';
      ctx.fillStyle = color;
      ctx.textAlign = 'left';
      const labelPrefix = letter ? `θ${letter}` : 'θ';
      const itemText = isCompactLegend
        ? `— ${labelPrefix}: ${Math.round(currentTemp)}°C`
        : `— ${labelPrefix} (${liquidLabel}): ${Math.round(currentTemp)}°C`;
      ctx.fillText(itemText, legendX, legendY);
      legendX += ctx.measureText(itemText).width + (isCompactLegend ? 10 : 14);
    });

    // Determine if mouse is currently hovering inside the plot area
    const isHoveringPlot = Boolean(
      hoverPoint &&
        hoverPoint.x >= plotX &&
        hoverPoint.x <= plotX + plotW &&
        hoverPoint.y >= plotY - 12 &&
        hoverPoint.y <= plotY + plotH + 12
    );

    let hoverClosestPt: (typeof sim.history)[0] | null = null;
    if (isHoveringPlot && hoverPoint && sim.history.length > 0) {
      const hoverT = Math.max(0, Math.min(tMax, ((hoverPoint.x - plotX) / plotW) * tMax));
      let lo = 0;
      let hi = sim.history.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (sim.history[mid].timeSec < hoverT) {
          lo = mid + 1;
        } else {
          hi = mid;
        }
      }
      hoverClosestPt = sim.history[lo];
      if (lo > 0 && Math.abs(sim.history[lo - 1].timeSec - hoverT) < Math.abs(hoverClosestPt.timeSec - hoverT)) {
        hoverClosestPt = sim.history[lo - 1];
      }
    }

    // -------------------------------------------------------------------------
    // Live Tip Readout at the End of Each Curve (same look as mouse hover on curve)
    // -------------------------------------------------------------------------
    const hoverCx = hoverClosestPt ? mapX(hoverClosestPt.timeSec) : null;
    const sortedByLastY = [...curvesToPlot]
      .filter((c) => c.lastY !== undefined)
      .sort((a, b) => (a.lastY ?? 0) - (b.lastY ?? 0));
    curvesToPlot.forEach((curve, idx) => {
      if (curve.lastX === undefined || curve.lastY === undefined) return;
      // Avoid overlapping with the active hover readout when the cursor is right on the curve tip
      if (hoverCx !== null && Math.abs(hoverCx - curve.lastX) < 28) return;

      const tipTemp = curve.lastTempVal ?? curve.currentTemp;
      const cx = curve.lastX;
      const cy = curve.lastY;

      ctx.save();
      // Small circular dot at the tip of the curve
      ctx.beginPath();
      ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = curve.color;
      ctx.fill();
      ctx.strokeStyle = isDark ? '#0f172a' : '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Frameless small temperature text at the tip of the curve
      ctx.fillStyle = curve.color;
      ctx.font = 'bold 9.5px system-ui, sans-serif';
      ctx.textAlign = 'left';
      const tipText = `${tipTemp.toFixed(1)}°`;
      const tipTextW = ctx.measureText(tipText).width;
      const rankIdx = sortedByLastY.findIndex((c) => c.cId === curve.cId);
      const effectiveRank = rankIdx >= 0 ? rankIdx : idx;
      const textOffsetY =
        sortedByLastY.length >= 3
          ? effectiveRank === 0
            ? -8
            : effectiveRank === 1
            ? 3
            : 14
          : effectiveRank % 2 === 0
          ? -6
          : 12;
      const rawTextX = cx + 6;
      const clampedTextX = Math.min(rawTextX, gx + gw - 6 - tipTextW);
      ctx.fillText(tipText, clampedTextX, cy + textOffsetY);
      ctx.restore();
    });

    // -------------------------------------------------------------------------
    // Clean Hover Inspection (Frameless Temperature Readout & Faint Dashed Projections)
    // -------------------------------------------------------------------------
    if (isHoveringPlot && hoverClosestPt) {
      const closestPt = hoverClosestPt;
      if (closestPt) {
        curvesToPlot.forEach((curve, idx) => {
          const tempVal =
            closestPt.tempsByContainerId?.[curve.cId] ??
            (idx === 0 ? closestPt.temp1 : idx === 1 ? closestPt.temp2 : undefined);
          if (tempVal === undefined) return;

          const cx = mapX(closestPt.timeSec);
          const cy = mapY(tempVal);

          ctx.save();
          // Faint dashed projection lines parallel to axes
          ctx.setLineDash([3, 3]);
          ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.40)' : 'rgba(0, 0, 0, 0.32)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          // Projection to vertical temperature axis (parallel to horizontal time axis)
          ctx.moveTo(plotX, cy);
          ctx.lineTo(cx, cy);
          // Projection to horizontal time axis (parallel to vertical temperature axis)
          ctx.lineTo(cx, plotY + plotH);
          ctx.stroke();
          ctx.restore();

          // Small circular dot on the curve
          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
          ctx.fillStyle = curve.color;
          ctx.fill();
          ctx.strokeStyle = isDark ? '#0f172a' : '#ffffff';
          ctx.lineWidth = 1.2;
          ctx.stroke();

          // Frameless small temperature text (no box, simple small number)
          ctx.fillStyle = curve.color;
          ctx.font = 'bold 9.5px system-ui, sans-serif';
          ctx.textAlign = 'left';
          // Offset text slightly so it doesn't collide with the curve or other curves
          const textOffsetY = idx % 2 === 0 ? -6 : 12;
          ctx.fillText(`${tempVal.toFixed(1)}°`, cx + 6, cy + textOffsetY);

          // Axis projection readout on the vertical axis
          ctx.fillStyle = curve.color;
          ctx.font = 'bold 8.5px system-ui, sans-serif';
          ctx.textAlign = 'right';
          ctx.fillText(`${tempVal.toFixed(1)}°`, plotX - 5, cy + 3);
          ctx.restore();
        });

        // Time readout at bottom axis
        ctx.save();
        const timeLabel =
          closestPt.timeSec < 60
            ? `${closestPt.timeSec.toFixed(1)}s`
            : `${(closestPt.timeSec / 60).toFixed(2)}m`;
        const cx = mapX(closestPt.timeSec);
        ctx.fillStyle = isDark ? '#cbd5e1' : '#1e293b';
        ctx.font = 'bold 8.5px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(timeLabel, cx, plotY + plotH + 24);
        ctx.restore();
      }
    }
  }

  // Resize handle on bottom right
  ctx.fillStyle = isDark ? '#64748b' : '#94a3b8';
  ctx.beginPath();
  ctx.moveTo(gx + gw - 12, gy + gh - 4);
  ctx.lineTo(gx + gw - 4, gy + gh - 12);
  ctx.moveTo(gx + gw - 8, gy + gh - 4);
  ctx.lineTo(gx + gw - 4, gy + gh - 8);
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.restore();
}

/**
 * Returns true ONLY when the Heat Simulation requires continuous 60fps animation frames:
 * - Simulation is actively running (`isRunning === true`), OR
 * - Any burner is ON (`isOn === true`), OR
 * - Any container liquid is > 35°C or boiling (convection/waves/bubbles/steam), OR
 * - Any container is actively sloshing from a drag/shake, OR
 * - An ephemeral fill feedback badge (1.5s) is fading out.
 * When false (e.g. paused at <= 35°C or resting), the simulation needs 0 continuous RAF frames!
 */
