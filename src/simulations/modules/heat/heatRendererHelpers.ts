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
import { isCanvasGreek, tc } from '../../../i18n/canvasLocale';

// Helper: interpolate between two hex colors

export function lerpColor(c1: string, c2: string, t: number): string {
  const clampT = Math.max(0, Math.min(1, t));
  const parse = (hex: string) => {
    const clean = hex.replace('#', '');
    const num = parseInt(clean, 16);
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  };
  const [r1, g1, b1] = parse(c1);
  const [r2, g2, b2] = parse(c2);
  const r = Math.round(r1 + (r2 - r1) * clampT);
  const g = Math.round(g1 + (g2 - g1) * clampT);
  const b = Math.round(b1 + (b2 - b1) * clampT);
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Returns thermometer color for a given temperature (0 - 100 °C)
 * Blue (0°C) -> Green (30°C) -> Orange (60°C) -> Red (90-100°C)
 */
export function getThermometerColor(tempC: number): string {
  const clamped = Math.max(0, Math.min(100, tempC));
  if (clamped <= 30) {
    return lerpColor('#2563eb', '#10b981', clamped / 30); // Blue (0°C) -> Green (30°C)
  } else if (clamped <= 65) {
    return lerpColor('#10b981', '#f97316', (clamped - 30) / 35); // Green (30°C) -> Orange (65°C)
  } else {
    return lerpColor('#f97316', '#ef4444', (clamped - 65) / 35); // Orange (65°C) -> Red (100°C)
  }
}

/**
 * Dynamic Horizontal Time Axis Configuration (starting strictly from t = 0 to tMax)
 * Adapts dynamically:
 * - 0 to 30s: ticks at 10s, 20s, 30s
 * - 30 to 60s: ticks at 15s, 30s, 45s, 60s (1m)
 * - 60 to 120s: ticks at 30s, 1m, 1.5m, 2m
 * - 2 to 4+ min: ticks at 1m, 2m, 3m, 4m...
 */
export interface TimeAxisConfig {
  tMax: number;
  ticks: { t: number; label: string }[];
}

export function getTimeAxisConfig(elapsedT: number): TimeAxisConfig {
  let tMax = 30;
  let tickStep = 10;

  if (elapsedT <= 30) {
    tMax = 30;
    tickStep = 10;
  } else if (elapsedT <= 60) {
    tMax = 60;
    tickStep = 15;
  } else if (elapsedT <= 90) {
    tMax = 90;
    tickStep = 30;
  } else if (elapsedT <= 120) {
    tMax = 120;
    tickStep = 30;
  } else if (elapsedT <= 240) {
    tMax = Math.ceil(elapsedT / 60) * 60;
    tickStep = 60;
  } else {
    const mins = Math.ceil(elapsedT / 60);
    tMax = mins * 60;
    tickStep = mins > 8 ? 120 : 60;
  }

  const ticks: { t: number; label: string }[] = [];
  for (let t = tickStep; t <= tMax; t += tickStep) {
    let label = '';
    if (t < 60) {
      label = `${t}s`;
    } else if (t % 60 === 0) {
      label = `${t / 60}m`;
    } else {
      label = `${(t / 60).toFixed(1)}m`;
    }
    ticks.push({ t, label });
  }

  return { tMax, ticks };
}

/**
 * Dynamic Vertical Temperature Axis Configuration (starting strictly from 0 to tempMax)
 * Adapts dynamically with no upper limit:
 * - 0 to 50°C: max 50°C, ticks at 0°, 10°, 20°, 30°, 40°, 50°
 * - 50 to 100°C: max 100°C, ticks at 0°, 25°, 50°, 75°, 100°
 * - 100 to 150°C: max 150°C, ticks at 0°, 25°, 50°, 75°, 100°, 125°, 150°
 * - 150 to 250°C: max in steps of 50°C, ticks every 50°C
 * - 250+°C: expands continuously without upper limit in steps of 50°C or 100°C
 */
export interface TempAxisConfig {
  tempMax: number;
  ticks: { temp: number; label: string }[];
}

export function getTempAxisConfig(maxRecordedTemp: number): TempAxisConfig {
  let tempMax = 50;
  let tickStep = 10;

  if (maxRecordedTemp <= 50) {
    tempMax = 50;
    tickStep = 10;
  } else if (maxRecordedTemp <= 100) {
    tempMax = 100;
    tickStep = 25;
  } else if (maxRecordedTemp <= 150) {
    tempMax = 150;
    tickStep = 25;
  } else if (maxRecordedTemp <= 250) {
    tempMax = Math.ceil(maxRecordedTemp / 50) * 50;
    tickStep = 50;
  } else {
    tempMax = Math.ceil(maxRecordedTemp / 50) * 50;
    tickStep = tempMax > 400 ? 100 : 50;
  }

  const ticks: { temp: number; label: string }[] = [];
  for (let temp = 0; temp <= tempMax; temp += tickStep) {
    ticks.push({ temp, label: `${temp}°` });
  }

  return { tempMax, ticks };
}

/**
 * Metadata for container curve styling:
 * - Oil: Olive Green (`#65a30d`, `#4d7c0f`)
 * - Milk: Slate Grey (`#64748b`, `#475569`)
 * - Water: Sky Blue (`#0284c7`, `#1d4ed8`)
 * - Letter designation: 'A', 'B', 'C'...
 */
export interface ContainerCurveMeta {
  id: string;
  letter: string;
  color: string;
  outlineColor: string;
  liquidType: string;
  type: string;
  temperature: number;
}

export function getContainersCurveMeta(
  sim: HeatSimConfig,
  isDark: boolean
): Map<string, ContainerCurveMeta> {
  const containers = sim.objects.filter(
    (o) => o.type === 'beaker' || o.type === 'wide-basin' || o.type === 'flask'
  );

  // Compute nesting depth for each container (0 = outer/root, 1 = inside outer, 2 = inside inner...)
  const getNestingDepth = (c: HeatObject): number => {
    let depth = 0;
    let curr: HeatObject | undefined = c;
    const visited = new Set<string>();
    while (curr && !visited.has(curr.id)) {
      visited.add(curr.id);
      const parent = findParentVessel(curr, sim.objects);
      if (parent) {
        depth++;
        curr = parent;
      } else {
        break;
      }
    }
    return depth;
  };

  // Nested containers sorted by nesting depth ascending (1st nested = Β, 2nd nested = Γ, 3rd = Δ)
  const nestedContainers = containers
    .filter((c) => getNestingDepth(c) > 0)
    .sort((a, b) => {
      const da = getNestingDepth(a);
      const db = getNestingDepth(b);
      if (da !== db) return da - db;
      return b.width - a.width;
    });

  // Containers that currently contain liquid (volumeMl > 0), sorted so outer (Α) is first, then nested (Β, Γ...)
  const filledContainers = containers
    .filter((c) => (c.containerState?.volumeMl || 0) > 0)
    .sort((a, b) => {
      const da = getNestingDepth(a);
      const db = getNestingDepth(b);
      if (da !== db) return da - db;
      return b.width - a.width;
    });

  // Distinct high-contrast outline & curve colors for nested containers:
  // 1st nested (Β): Purple (#7c3aed), 2nd nested (Γ): Green (#16a34a), 3rd nested (Δ): Red (#dc2626)
  const nestedPalette = isDark
    ? ['#a78bfa', '#4ade80', '#f87171', '#fbbf24']
    : ['#7c3aed', '#16a34a', '#dc2626', '#d97706'];

  const defaultOuterOutline = isDark ? '#f8fafc' : '#111827';
  const defaultOuterCurve = isDark ? '#e2e8f0' : '#1e293b';

  // Greek / Latin capital letters: Α, Β, Γ, Δ, Ε or A, B, C, D, E
  const letters = isCanvasGreek() ? ['Α', 'Β', 'Γ', 'Δ', 'Ε'] : ['A', 'B', 'C', 'D', 'E'];
  const metaMap = new Map<string, ContainerCurveMeta>();

  // Only assign letters and badges if there are 2 or more containers with liquid!
  const hasMultipleFilled = filledContainers.length >= 2;
  const hasAnyNested = nestedContainers.length > 0;

  let nonNestedFilledIdx = 0;

  containers.forEach((c) => {
    const isFilled = (c.containerState?.volumeMl || 0) > 0;
    const liquidType = c.containerState?.liquidType || 'water';
    const nestedIdx = nestedContainers.findIndex((nc) => nc.id === c.id);

    let outlineColor = c.strokeColor || defaultOuterOutline;
    let color = c.strokeColor || defaultOuterCurve;

    if (nestedIdx >= 0) {
      // Immediately assign distinct outline & curve color when a container is placed inside another!
      const nestedCol = c.strokeColor || nestedPalette[nestedIdx % nestedPalette.length];
      outlineColor = nestedCol;
      color = nestedCol;
    } else if (hasAnyNested || hasMultipleFilled) {
      // Outer / root container (Α): keeps its black/dark outline and uses matching dark charcoal on the graph
      if (!hasAnyNested && isFilled && nonNestedFilledIdx > 0) {
        const distinctCol =
          c.strokeColor || nestedPalette[(nonNestedFilledIdx - 1) % nestedPalette.length];
        outlineColor = distinctCol;
        color = distinctCol;
      } else {
        outlineColor = c.strokeColor || defaultOuterOutline;
        color = c.strokeColor || defaultOuterCurve;
      }
      if (isFilled) nonNestedFilledIdx++;
    } else {
      // Single standalone container with no nesting
      outlineColor = c.strokeColor || defaultOuterOutline;
      if (c.strokeColor) {
        color = c.strokeColor;
      } else if (liquidType === 'oil') {
        color = '#65a30d';
      } else if (liquidType === 'milk') {
        color = isDark ? '#cbd5e1' : '#64748b';
      } else {
        color = '#0284c7';
      }
    }

    let letter = '';
    if (hasMultipleFilled && isFilled) {
      const idx = filledContainers.findIndex((fc) => fc.id === c.id);
      if (idx >= 0) {
        letter = letters[idx % letters.length];
      }
    }

    metaMap.set(c.id, {
      id: c.id,
      letter,
      color,
      outlineColor,
      liquidType,
      type: c.type,
      temperature: c.containerState?.temperature ?? 20,
    });
  });

  return metaMap;
}

/**
 * Offscreen Bitmap Cache for Blurred Submerged Containers, Thermometers & Badges.
 * Why: Executing `ctx.filter = 'blur(...px)'` directly on the full-page Retina canvas (1600x2200px)
 * 14 times per frame at 60fps causes severe GPU/CPU frame drops when scrolling.
 * By rendering each blurred apparatus element onto a tiny tightly-sized offscreen canvas (e.g. 160x220px)
 * and reusing the cached bitmap whenever its state hasn't changed, Gaussian blur passes drop from 840/sec to ~0/sec!
 */
interface OffscreenBlurCacheEntry {
  canvas: HTMLCanvasElement;
  key: string;
}

const offscreenBlurCache = new Map<string, OffscreenBlurCacheEntry>();

export function evictHeatSimCaches(): void {
  for (const entry of offscreenBlurCache.values()) {
    entry.canvas.width = 0;
    entry.canvas.height = 0;
  }
  offscreenBlurCache.clear();
  containerSloshMap.clear();
  containerFillFeedbackMap.clear();
}

export function renderWithOffscreenBlurCache(
  ctx: CanvasRenderingContext2D,
  cacheId: string,
  cacheKey: string,
  w: number,
  h: number,
  padX: number,
  padY: number,
  drawFn: (offCtx: CanvasRenderingContext2D) => void
): void {
  if (typeof document === 'undefined') {
    drawFn(ctx);
    return;
  }
  const dpr = 2;
  const logicalW = Math.max(1, Math.ceil(w + padX * 2));
  const logicalH = Math.max(1, Math.ceil(h + padY * 2));
  const physW = logicalW * dpr;
  const physH = logicalH * dpr;

  const localeCacheKey = `${isCanvasGreek() ? 'el' : 'en'}:${cacheKey}`;
  let entry = offscreenBlurCache.get(cacheId);
  if (
    !entry ||
    entry.key !== localeCacheKey ||
    entry.canvas.width !== physW ||
    entry.canvas.height !== physH
  ) {
    const canvas = entry?.canvas || document.createElement('canvas');
    if (canvas.width !== physW) canvas.width = physW;
    if (canvas.height !== physH) canvas.height = physH;
    const offCtx = canvas.getContext('2d');
    if (!offCtx) {
      drawFn(ctx);
      return;
    }
    offCtx.save();
    offCtx.clearRect(0, 0, physW, physH);
    offCtx.scale(dpr, dpr);
    offCtx.translate(padX, padY);
    drawFn(offCtx);
    offCtx.restore();

    entry = { canvas, key: localeCacheKey };
    if (offscreenBlurCache.size > 48 && !offscreenBlurCache.has(cacheId)) {
      const oldestKey = offscreenBlurCache.keys().next().value;
      if (oldestKey) {
        const old = offscreenBlurCache.get(oldestKey);
        if (old) {
          old.canvas.width = 0;
          old.canvas.height = 0;
        }
        offscreenBlurCache.delete(oldestKey);
      }
    }
    offscreenBlurCache.set(cacheId, entry);
  }

  ctx.drawImage(entry.canvas, -padX, -padY, logicalW, logicalH);
}

/**
 * Renders a letter badge (A, B...) inside the container at the bottom-left of its base.
 * When the container is nested inside an outer container, the badge is softly blurred and
 * slightly translucent so it visually reads as being inside the outer vessel.
 */

export function getContainerSpoutWorldPos(obj: HeatObject): {
  hitX: number;
  hitY: number;
  tipX: number;
  tipY: number;
} {
  const pad = 8;
  const x = obj.x + pad;
  const y = obj.y + pad + 4;
  if (obj.type === 'flask') {
    const bw = obj.width - pad * 2;
    const cx = x + bw / 2;
    const neckW = bw * 0.30;
    const collarH = 4.5;
    const collarExt = 3.5;
    return {
      hitX: cx - neckW / 2,
      hitY: y + collarH / 2 + 2,
      tipX: cx - neckW / 2 - collarExt,
      tipY: y + collarH / 2 + 1,
    };
  }
  const spoutW = obj.type === 'wide-basin' ? 10 : 12;
  return {
    hitX: x - spoutW * 0.35,
    hitY: y + 5.5,
    tipX: x - spoutW,
    tipY: y + 3.5,
  };
}

export function getLiquidShortGreekName(liquidType: LiquidType): string {
  if (liquidType === 'oil') return tc('Ελαιόλαδο', 'Olive Oil');
  if (liquidType === 'milk') return tc('Γάλα', 'Milk');
  return tc('Νερό', 'Water');
}

export function drawContainerLiquidPillBadge(
  ctx: CanvasRenderingContext2D,
  vol: number,
  liquidType: LiquidType,
  side: 'left' | 'right',
  anchorX: number,
  anchorY: number,
  isDark: boolean,
  outlineColor?: string
): void {
  const liquidLabel = getLiquidShortGreekName(liquidType);
  const badgeText =
    vol > 0 ? `${Math.round(vol)}ml ${liquidLabel}` : tc('0ml (Άδειο)', '0ml (Empty)');

  ctx.save();
  ctx.font = 'bold 10.5px system-ui, -apple-system, sans-serif';
  const textMetrics = ctx.measureText(badgeText);
  const dotSpace = vol > 0 ? 11 : 0;
  const padX = 9.5;
  const badgeW = Math.round(textMetrics.width + padX * 2 + dotSpace);
  const badgeH = 21;

  const boxX = side === 'right' ? anchorX : Math.max(4, anchorX - badgeW);
  const boxY = anchorY - badgeH / 2;

  ctx.shadowColor = 'rgba(15, 23, 42, 0.14)';
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 1.5;

  ctx.beginPath();
  ctx.roundRect(boxX, boxY, badgeW, badgeH, badgeH / 2);
  ctx.fillStyle = isDark ? 'rgba(15, 23, 42, 0.96)' : 'rgba(255, 255, 255, 0.97)';
  ctx.fill();

  const borderCol =
    outlineColor ||
    (vol > 0
      ? liquidType === 'oil'
        ? '#65a30d'
        : liquidType === 'milk'
        ? '#64748b'
        : '#0284c7'
      : isDark
      ? 'rgba(255,255,255,0.28)'
      : '#64748b');
  ctx.strokeStyle = borderCol;
  ctx.lineWidth = 1.35;
  ctx.stroke();

  ctx.shadowColor = 'transparent';

  if (vol > 0) {
    const dotX = boxX + padX + 2.5;
    const dotY = anchorY;
    ctx.beginPath();
    ctx.arc(dotX, dotY, 3.3, 0, Math.PI * 2);
    if (liquidType === 'oil') {
      ctx.fillStyle = '#84cc16';
      ctx.fill();
    } else if (liquidType === 'milk') {
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    } else {
      ctx.fillStyle = '#0ea5e9';
      ctx.fill();
    }
  }

  ctx.fillStyle = isDark ? '#f8fafc' : '#1e293b';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, boxX + padX + dotSpace, anchorY + 0.5);
  ctx.restore();
}

/**
 * Renders the container liquid badge (e.g., "500ml Νερό") when hovering over:
 * 1. The container's right-side droplet icon (💧) -> badge appears to the RIGHT of the droplet.
 * 2. The container's top-left pouring spout ("μύτη του δοχείου") -> badge appears to the LEFT of the spout.
 */
export function renderHoveredContainerLiquidBadge(
  ctx: CanvasRenderingContext2D,
  sim: HeatSimConfig,
  isDark: boolean,
  hoverPoint: { x: number; y: number },
  selectedIds: string[],
  metaMap: Map<string, ContainerCurveMeta>
): void {
  let bestMatch: {
    obj: HeatObject;
    side: 'left' | 'right';
    anchorX: number;
    anchorY: number;
    dist: number;
  } | null = null;

  for (const obj of sim.objects) {
    if (obj.type !== 'beaker' && obj.type !== 'wide-basin' && obj.type !== 'flask') {
      continue;
    }

    // 1. Right-side droplet icon (💧) hover (when container is not selected)
    if (!selectedIds.includes(obj.id)) {
      const { dropletX, dropletY } = getContainerActionButtonsWorldPos(obj, sim.objects);
      const dDrop = Math.hypot(hoverPoint.x - dropletX, hoverPoint.y - dropletY);
      if (dDrop <= 14 && (!bestMatch || dDrop < bestMatch.dist)) {
        bestMatch = {
          obj,
          side: 'right',
          anchorX: dropletX + 9,
          anchorY: dropletY,
          dist: dDrop,
        };
      }
    }

    // 2. Top-left pouring spout ("μύτη του δοχείου") hover
    const spout = getContainerSpoutWorldPos(obj);
    const dSpout = Math.hypot(hoverPoint.x - spout.hitX, hoverPoint.y - spout.hitY);
    if (dSpout <= 16 && (!bestMatch || dSpout < bestMatch.dist)) {
      bestMatch = {
        obj,
        side: 'left',
        anchorX: spout.tipX - 7,
        anchorY: spout.tipY,
        dist: dSpout,
      };
    }
  }

  if (!bestMatch) return;

  const { obj, side, anchorX, anchorY } = bestMatch;
  // Clear any ephemeral click feedback on this container so we don't double-render the badge while hovering
  containerFillFeedbackMap.delete(obj.id);

  const vol = obj.containerState?.volumeMl ?? 0;
  const liquidType = obj.containerState?.liquidType ?? 'water';
  const outlineCol = metaMap.get(obj.id)?.outlineColor || obj.strokeColor;

  drawContainerLiquidPillBadge(ctx, vol, liquidType, side, anchorX, anchorY, isDark, outlineCol);
}

/**
 * Unified BestNotes Selection Bounding Box & Action Pill Bar
 * Provides:
 * - 4 Corner Handles (●) for proportional scaling
 * - 4 Side Midpoint Handles (●) for aspect-ratio stretch (αναλογία)
 * - Floating Action Bar with Red Trash Can Button (🗑️) + Quick Action Pills
 */
export function renderObjectSelectionFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  type: HeatObjectType,
  volumeMl?: number,
  burnerOn?: boolean,
  isDark?: boolean
): void {
  const pad = 8;
  const minX = -pad;
  const minY = -pad;
  const maxX = w + pad;
  const maxY = h + pad;
  const cx = w / 2;
  const boxW = maxX - minX;
  const boxH = maxY - minY;

  ctx.save();

  // 1. Dashed Selection Border (BestNotes style)
  ctx.strokeStyle = isDark ? '#38bdf8' : '#2563eb';
  ctx.lineWidth = 1.45;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(minX, minY, boxW, boxH);
  ctx.setLineDash([]);

  // 2. 4 Corner Proportional Resize Handles (smooth slate dots with white ring)
  const cornerR = 5.0;
  const corners = [
    { x: minX, y: minY },
    { x: maxX, y: minY },
    { x: maxX, y: maxY },
    { x: minX, y: maxY },
  ];
  for (const c of corners) {
    ctx.fillStyle = '#64748b';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(c.x, c.y, cornerR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 3. 4 Side Midpoint Stretch Handles (Orange #f97316 dots for aspect-ratio stretch)
  const sideR = 5.2;
  const sideMidpoints = [
    { x: cx, y: minY }, // Top (height stretch)
    { x: maxX, y: h / 2 }, // Right (width stretch)
    { x: cx, y: maxY }, // Bottom (height stretch)
    { x: minX, y: h / 2 }, // Left (width stretch)
  ];
  for (const m of sideMidpoints) {
    ctx.fillStyle = '#f97316';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(m.x, m.y, sideR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Unified BestNotes Group Selection Frame for multiple selected objects.
 * Enables selecting, moving, and proportional scaling of entire apparatus assemblies
 * (e.g., Beaker + Tripod + Burner together).
 */
export function renderGroupSelectionFrame(
  ctx: CanvasRenderingContext2D,
  selectedObjects: HeatObject[],
  isDark?: boolean
): void {
  if (selectedObjects.length <= 1) return;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const obj of selectedObjects) {
    minX = Math.min(minX, obj.x);
    minY = Math.min(minY, obj.y);
    maxX = Math.max(maxX, obj.x + obj.width);
    maxY = Math.max(maxY, obj.y + obj.height);
  }

  const pad = 10;
  const boxX = minX - pad;
  const boxY = minY - pad;
  const boxW = maxX - minX + pad * 2;
  const boxH = maxY - minY + pad * 2;
  const cx = boxX + boxW / 2;

  ctx.save();

  // 1. Group Selection Outer Dashed Frame
  ctx.strokeStyle = isDark ? '#38bdf8' : '#2563eb';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([7, 4]);
  ctx.strokeRect(boxX, boxY, boxW, boxH);
  ctx.setLineDash([]);

  // 2. 4 Corner Proportional Scaling Handles (Slate dots with crisp white border)
  const cornerR = 5.8;
  const corners = [
    { x: boxX, y: boxY },
    { x: boxX + boxW, y: boxY },
    { x: boxX + boxW, y: boxY + boxH },
    { x: boxX, y: boxY + boxH },
  ];
  for (const c of corners) {
    ctx.fillStyle = '#64748b';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(c.x, c.y, cornerR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 3. 4 Side Midpoint Stretch Handles (Orange dots with crisp white border)
  const sideR = 5.5;
  const sides = [
    { x: cx, y: boxY },
    { x: boxX + boxW, y: boxY + boxH / 2 },
    { x: cx, y: boxY + boxH },
    { x: boxX, y: boxY + boxH / 2 },
  ];
  for (const s of sides) {
    ctx.fillStyle = '#f97316';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(s.x, s.y, sideR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 4. Floating Group Action Pill Bar
  const pillY = boxY < 48 ? boxY + boxH + 24 : boxY - 24;

  // Counter Badge Pill [ ✨ N Αντικείμενα ]
  const badgeW = 96;
  const badgeH = 22;
  const badgeX = cx;
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.20)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 1.5;
  ctx.fillStyle = isDark ? '#1e293b' : '#ffffff';
  ctx.strokeStyle = isDark ? '#475569' : '#cbd5e1';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(badgeX - badgeW / 2, pillY - badgeH / 2, badgeW, badgeH, badgeH / 2);
  ctx.fill();
  ctx.stroke();

  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isDark ? '#f8fafc' : '#1e293b';
  ctx.fillText(
    tc(`✨ ${selectedObjects.length} Αντικείμενα`, `✨ ${selectedObjects.length} Items`),
    badgeX,
    pillY
  );
  ctx.restore();

  ctx.restore();
}

/**
 * Dynamic Fluid Physics & Thermal Convection Simulation
 * - Real-time Inertial Sloshing: Damped harmonic oscillator tracking container velocity/acceleration on drag
 * - Thermal Convection Waves: Multi-harmonic sine/bezier wave profiles emerging with rising temperature
 */
interface ContainerSloshPhysics {
  lastX: number;
  lastY: number;
  lastFrameTime: number; // rendering loop frame time
  filteredVx: number; // smoothed velocity (px/s)
  externalVx: number; // injected velocity from mouse/drag
  targetAngle: number; // target tilt angle
  sloshAngle: number; // current surface tilt angle (radians)
  sloshAngularVel: number; // angular velocity (rad/s)
}

export const containerSloshMap = new Map<string, ContainerSloshPhysics>();

export function resetHeatSloshPhysics(containerId?: string): void {
  if (containerId) {
    containerSloshMap.delete(containerId);
  } else {
    containerSloshMap.clear();
  }
}

/**
 * Notifies the slosh physics engine of direct pointer motion velocity during dragging.
 */
export function notifyContainerSloshMotion(
  containerId: string,
  vx: number,
  _ax: number = 0
): void {
  const nowMs = performance.now();
  let state = containerSloshMap.get(containerId);
  if (!state) {
    state = {
      lastX: 0,
      lastY: 0,
      lastFrameTime: nowMs,
      filteredVx: vx,
      externalVx: vx,
      targetAngle: 0,
      sloshAngle: 0,
      sloshAngularVel: 0,
    };
    containerSloshMap.set(containerId, state);
  }

  // Update external velocity with raw pointer drag speed
  state.externalVx = vx;

  // Impart an instantaneous angular torque impulse proportional to shaking speed
  // A fast shake of 1500 px/s injects an immediate noticeable angular surge!
  const impulse = vx * 0.0035;
  state.sloshAngularVel += impulse * 0.35;
  state.sloshAngularVel = Math.max(-12, Math.min(12, state.sloshAngularVel));
}

export function updateAndGetSloshAngle(
  containerId: string | undefined,
  curX: number,
  curY: number,
  nowMs: number
): number {
  if (!containerId) return 0;

  let state = containerSloshMap.get(containerId);
  if (!state) {
    state = {
      lastX: curX,
      lastY: curY,
      lastFrameTime: nowMs,
      filteredVx: 0,
      externalVx: 0,
      targetAngle: 0,
      sloshAngle: 0,
      sloshAngularVel: 0,
    };
    containerSloshMap.set(containerId, state);
    return 0;
  }

  const dtMs = nowMs - state.lastFrameTime;
  if (dtMs < 4) {
    return state.sloshAngle;
  }

  if (dtMs > 300) {
    state.lastX = curX;
    state.lastY = curY;
    state.lastFrameTime = nowMs;
    state.filteredVx = 0;
    state.externalVx = 0;
    return state.sloshAngle;
  }

  const dt = Math.max(0.005, Math.min(0.05, dtMs / 1000));
  state.lastFrameTime = nowMs;

  const dx = curX - state.lastX;
  state.lastX = curX;
  state.lastY = curY;

  // Instantaneous velocity from object movement
  const posVx = dt > 0 ? dx / dt : 0;
  // Blend with external drag velocity
  const rawVx = Math.abs(state.externalVx) > Math.abs(posVx) ? state.externalVx : posVx;

  // Responsive smoothing (~40ms)
  const alphaV = Math.min(1.0, 24.0 * dt);
  state.filteredVx += (rawVx - state.filteredVx) * alphaV;

  // Fluid reorients along apparent gravity vector (lagging behind container motion)
  // Target tilt is directly proportional to how fast the user moves the container left/right!
  const targetAngle = Math.max(
    -0.55,
    Math.min(0.55, state.filteredVx * 0.00095)
  );

  // Damped harmonic oscillator for natural, bouncy liquid sloshing
  // Natural frequency fn ≈ 1.15 Hz => omega_n ≈ 7.2 rad/s
  // Light damping ratio zeta ≈ 0.13 (underdamped: energetic, lively sloshing that oscillates naturally)
  const omegaN = 7.2;
  const zeta = 0.13;

  const springTorque = -omegaN * omegaN * (state.sloshAngle - targetAngle);
  const dampingTorque = -2 * zeta * omegaN * state.sloshAngularVel;
  const angularAcc = springTorque + dampingTorque;

  state.sloshAngularVel += angularAcc * dt;
  state.sloshAngularVel = Math.max(-12, Math.min(12, state.sloshAngularVel));
  state.sloshAngle += state.sloshAngularVel * dt;
  state.sloshAngle = Math.max(-0.55, Math.min(0.55, state.sloshAngle));

  // Decay external drag velocity
  state.externalVx *= Math.max(0, 1 - 7.5 * dt);

  // Settle to true zero if movement has stopped and oscillations are imperceptible
  if (
    Math.abs(state.sloshAngle) < 0.001 &&
    Math.abs(state.sloshAngularVel) < 0.003 &&
    Math.abs(state.filteredVx) < 0.8
  ) {
    state.sloshAngle = 0;
    state.sloshAngularVel = 0;
  }

  return state.sloshAngle;
}

/**
 * Calculates dynamic fluid surface profile combining:
 * 1. Inertial sloshing tilt & fluid crest curvature when moved horizontally
 * 2. Multi-staged thermal convection & boiling rolling waves
 */
export function getLiquidSurfaceProfile(
  containerId: string | undefined,
  curX: number,
  curY: number,
  leftX: number,
  surfaceW: number,
  liquidTopY: number,
  liquidH: number,
  temperature: number,
  isBoiling: boolean,
  boilingIntensity: number,
  nowMs: number
): { x: number; y: number }[] {
  const sloshAngle = updateAndGetSloshAngle(containerId, curX, curY, nowMs);
  const sinAngle = Math.sin(sloshAngle);

  // Maximum vertical tilt displacement: up to 36px (very noticeable and exciting wave crests!)
  const maxTilt = Math.min(36, Math.max(12, liquidH * 0.55));

  // Multi-staged Thermal Convection & Boiling Waves (kept natural and gentle across temperatures):
  // Stage 1 (T <= 35°C & not sloshing): Calm resting fluid (0px wave so resting containers don't burn CPU/GPU)
  // Stage 2 (35°C - 60°C): Warm convection rolling (~0.45px - 1.35px)
  // Stage 3 (60°C - 85°C): Active simmering (~1.35px - 3.1px)
  // Stage 4 (85°C - 98°C): Pre-boil ripples (~3.1px - 4.8px)
  // Stage 5 (98°C - 100°C+): Full rolling boil (~5.0px - 7.0px)
  const isActuallyBoiling = isBoiling || temperature >= 98;
  if (temperature <= 35 && !isActuallyBoiling && Math.abs(sinAngle) < 0.001) {
    return [
      { x: leftX, y: liquidTopY },
      { x: leftX + surfaceW, y: liquidTopY },
    ];
  }

  let baseAmp = 0.25;
  if (temperature > 35 && temperature <= 60) {
    baseAmp = 0.45 + ((temperature - 35) / 25) * 0.9;
  } else if (temperature > 60 && temperature <= 85) {
    baseAmp = 1.35 + ((temperature - 60) / 25) * 1.75;
  } else if (temperature > 85 && temperature <= 98) {
    baseAmp = 3.1 + ((temperature - 85) / 13) * 1.7;
  } else if (temperature > 98) {
    baseAmp = 4.8 + Math.min(2.2, ((temperature - 98) / 4) * 2.2);
  }

  if (isActuallyBoiling) {
    baseAmp = Math.max(baseAmp, 5.0 + Math.max(0.3, boilingIntensity) * 2.0);
  }

  // Wave speed accelerates gently as heat builds up
  const speedMultiplier =
    temperature < 35
      ? 0.85
      : temperature < 65
      ? 1.25
      : temperature < 85
      ? 1.75
      : isActuallyBoiling
      ? 2.65
      : 2.15;

  const tSec = nowMs / 1000;
  const phase1 = tSec * speedMultiplier;
  const phase2 = -tSec * (speedMultiplier * 1.45) + 1.2;
  const phase3 = tSec * (speedMultiplier * 0.72) + 2.5;
  const phaseChurn = tSec * (speedMultiplier * 2.1) + 4.1;

  const spatialK = (Math.PI * 2) / Math.max(35, surfaceW * 0.75);

  const numSamples = 28;
  const points: { x: number; y: number }[] = [];

  for (let i = 0; i <= numSamples; i++) {
    const u = i / numSamples; // 0.0 at left wall, 1.0 at right wall
    const px = leftX + u * surfaceW;

    // 1. Inertial sloshing tilt with dynamic fluid wall climb
    const rawTiltDelta = (u - 0.5) * surfaceW * sinAngle;
    const clampedTiltDelta = Math.max(-maxTilt, Math.min(maxTilt, rawTiltDelta));
    // Dynamic fluid wall surge (liquid piles up against container wall on acceleration)
    const wallSurge = Math.sin(Math.PI * (u - 0.5)) * sinAngle * 5.5;
    // Traveling inertial slosh ripple across the surface when shaken actively
    const sloshRipple =
      Math.abs(sinAngle) > 0.03
        ? Math.sin(u * Math.PI * 3 + nowMs * 0.009) * Math.abs(sinAngle) * 5.5 * Math.sin(Math.PI * u)
        : 0;
    const sloshDeltaY = clampedTiltDelta + wallSurge + sloshRipple;

    // 2. Multi-harmonic thermal convection & boiling waves
    const xRel = u * surfaceW;
    const w1 = Math.sin(xRel * spatialK + phase1);
    const w2 = Math.sin(xRel * spatialK * 2.2 + phase2) * 0.42;
    const w3 = Math.cos(xRel * spatialK * 0.75 + phase3) * 0.28;
    // High-frequency boiling churning ripple when hot (T >= 70°C)
    const churn =
      temperature >= 70
        ? Math.sin(xRel * spatialK * 3.8 + phaseChurn) * 0.32 * Math.min(1.0, (temperature - 65) / 30)
        : 0;

    const rawWave = w1 + w2 + w3 + churn;

    // Smooth envelope anchoring cleanly to 0 at container walls (meniscus boundary)
    const envelope = Math.pow(Math.sin(Math.PI * Math.max(0, Math.min(1, u))), 0.55);
    const waveDeltaY = rawWave * baseAmp * envelope;

    points.push({
      x: px,
      y: liquidTopY + sloshDeltaY + waveDeltaY,
    });
  }

  return points;
}

/**
 * Helper: renders gorgeous multi-stop liquid depth gradient with dynamic fluid surface
 */

export interface ContainerFillFeedback {
  volumeMl: number;
  capacityMl: number;
  startTime: number;
}

export const containerFillFeedbackMap = new Map<string, ContainerFillFeedback>();

export function triggerContainerFillFeedback(containerId: string, volumeMl: number, capacityMl: number): void {
  containerFillFeedbackMap.set(containerId, {
    volumeMl,
    capacityMl,
    startTime: performance.now(),
  });
}

/**
 * Tests if a container is nested / submerged inside another container (water bath / outer vessel).
 */
export function isContainerSubmerged(obj: HeatObject, allObjects?: HeatObject[]): boolean {
  return Boolean(findParentVessel(obj, allObjects));
}

/**
 * Coordinate calculators for the permanent discreet action buttons (Droplet, Pencil & Graph).
 * When normal: positioned at bottom-right of container glassware.
 * When submerged in another container: slides up to the top-right above the outer rim!
 */
export function getContainerActionButtonsLocalPos(
  w: number,
  h: number,
  isSubmerged?: boolean,
  containerType?: string,
  outerRimLocalY?: number | null
) {
  const pad = 8;
  const bw = w - pad * 2;
  const bh = h - pad * 2 - 6;
  const glassRightX = pad + bw;
  const glassBottomY = pad + 4 + bh;

  const btnSize = 18;
  const btnHalf = btnSize / 2;
  const gap = 4.5;

  if (isSubmerged) {
    // When submerged in another vessel:
    // 1. Horizontal position:
    // For a conical flask (flask), the buttons hug the narrow neck closely ("και πιο κοντα ομως στο λαιμο του κωνικου"),
    // rather than floating out at the wide base edge!
    let btnX: number;
    if (containerType === 'flask') {
      const cx = pad + bw / 2;
      const neckW = bw * 0.30;
      const neckRightX = cx + neckW / 2 + 3.5; // right edge of neck glass + collar
      btnX = Math.round(neckRightX + gap + btnHalf);
    } else {
      btnX = glassRightX + gap + btnHalf;
    }

    // 2. Vertical position:
    // The droplet must ALWAYS be slightly above the rim of the wide outer vessel ("η σταγονα του κωνικου δοχειου να ειναι παντα λιγο πιο πανω απο το χειλος του φαρδιου δοχειου")!
    // And stacked above it: pencil, and stacked above pencil: graph ("και ας ειναι το πιο πανω το διαγραμμα πιο πανω απο το χειλος του κωνικου δεν πειραζει αυτο")!
    let dropletY: number;
    if (outerRimLocalY !== undefined && outerRimLocalY !== null) {
      // Bottom of droplet is ~7px clearly above the outer vessel's rim
      dropletY = Math.round(outerRimLocalY - btnHalf - 7);
    } else {
      // Fallback if outer rim is unknown
      const beadH = 3.5;
      const topMargin = pad + 4 + beadH + 2;
      dropletY = topMargin + btnHalf + (btnSize + 4) * 2;
    }

    const pencilX = btnX;
    const pencilY = dropletY - btnSize - 4;
    const graphX = btnX;
    const graphY = pencilY - btnSize - 4;
    const dropletX = btnX;

    return { dropletX, dropletY, pencilX, pencilY, graphX, graphY, btnSize, btnHalf, glassRightX, glassBottomY };
  }

  // Normal position at bottom-right
  const dropletX = glassRightX + gap + btnHalf;
  const dropletY = glassBottomY - btnHalf - 1;
  const pencilX = dropletX;
  const pencilY = dropletY - btnSize - 4;
  const graphX = dropletX;
  const graphY = pencilY - btnSize - 4;
  return { dropletX, dropletY, pencilX, pencilY, graphX, graphY, btnSize, btnHalf, glassRightX, glassBottomY };
}

export function computeEffectiveOuterRimLocalY(
  objX: number,
  objY: number,
  w: number,
  type: string | undefined,
  parentBasin: HeatObject | undefined,
  allObjects?: HeatObject[]
): number | null {
  if (!parentBasin) return null;
  const bPad = 8;
  let effectiveRimWorldY = parentBasin.y + bPad + 4;

  // If the parent container (e.g. B) is itself submerged in a grandparent container (e.g. A),
  // check if B's upward-stacked action buttons (💧, ✏️, 📈 above A's rim) reach above B's rim
  // and are horizontally close to this inner container's (Γ's) action buttons!
  if (allObjects) {
    const grandParent = findParentVessel(parentBasin, allObjects);
    if (grandParent && isContainerSubmerged(parentBasin, allObjects)) {
      const parentBtnX =
        parentBasin.x +
        (parentBasin.type === 'flask'
          ? 8 + (parentBasin.width - 16) * 0.65 + 17
          : parentBasin.width - 8 + 13.5);
      const innerBtnX =
        objX + (type === 'flask' ? 8 + (w - 16) * 0.65 + 17 : w - 8 + 13.5);
      if (Math.abs(innerBtnX - parentBtnX) < 26) {
        const grandParentRimWorldY = grandParent.y + bPad + 4;
        // Top of parent B's 3-button stack above A's rim:
        const parentButtonsTopWorldY = grandParentRimWorldY - 7 - 18 * 3 - 4 * 2;
        effectiveRimWorldY = Math.min(effectiveRimWorldY, parentButtonsTopWorldY);
      }
    }
  }
  return effectiveRimWorldY - objY;
}

export function getContainerActionButtonsWorldPos(obj: HeatObject, allObjects?: HeatObject[]) {
  const isSubmerged = allObjects ? isContainerSubmerged(obj, allObjects) : false;
  let outerRimLocalY: number | null = null;
  if (isSubmerged && allObjects) {
    const parentBasin = findParentVessel(obj, allObjects);
    if (parentBasin) {
      outerRimLocalY = computeEffectiveOuterRimLocalY(
        obj.x,
        obj.y,
        obj.width,
        obj.type,
        parentBasin,
        allObjects
      );
    }
  }
  const local = getContainerActionButtonsLocalPos(obj.width, obj.height, isSubmerged, obj.type, outerRimLocalY);
  return {
    dropletX: obj.x + local.dropletX,
    dropletY: obj.y + local.dropletY,
    pencilX: obj.x + local.pencilX,
    pencilY: obj.y + local.pencilY,
    graphX: obj.x + local.graphX,
    graphY: obj.y + local.graphY,
    btnSize: local.btnSize,
    btnHalf: local.btnHalf,
    glassRightX: obj.x + local.glassRightX,
    glassBottomY: obj.y + local.glassBottomY,
  };
}

/**
 * Calculates the exact magnetic docking position for a container (flask, beaker, wide-basin)
 * resting level on the wire gauze ring of the tripod apparatus.
 */
export function getTripodContainerDockPos(
  tripod: HeatObject,
  container: HeatObject
): { dockX: number; dockY: number } {
  const tripodCenterX = tripod.x + tripod.width / 2;
  const collarW = tripod.width * 0.72;
  const collarH = Math.round(collarW * 0.15);
  const topY = 4;
  const collarCy = topY + collarH * 0.5;
  const collarRy = collarH / 2;

  const pad = 8;
  const bw = container.width - pad * 2;
  const botCurve = Math.round(bw * 0.055);

  const dockX = Math.round(tripodCenterX - container.width / 2);
  const dockY = Math.round(tripod.y + collarCy + collarRy - (container.height - 10) - botCurve);

  return { dockX, dockY };
}

/**
 * Calculates the magnetic docking position for a Bunsen burner centered underneath a tripod.
 */
export function getTripodBurnerDockPos(
  tripod: HeatObject,
  burner: HeatObject
): { dockX: number; dockY: number } {
  const tripodCenterX = tripod.x + tripod.width / 2;
  const dockX = Math.round(tripodCenterX - burner.width / 2);
  // Lock the burner at a lower position under the tripod so the entire animated flame
  // sits clearly beneath the wire gauze without piercing into the vessel above!
  const dockY = Math.round(tripod.y + tripod.height - burner.height + 24);
  return { dockX, dockY };
}

/**
 * Calculates the magnetic docking position for a nested vessel resting inside a water bath (wide-basin).
 */
export function getWaterBathNestedDockPos(
  basin: HeatObject,
  vessel: HeatObject
): { dockX: number; dockY: number } {
  const basinCenterX = basin.x + basin.width / 2;
  const dockX = Math.round(basinCenterX - vessel.width / 2);
  const bPad = 8;
  const basinBottomY = basin.y + basin.height - bPad - 2;
  const dockY = Math.round(basinBottomY - (vessel.height - 10));
  return { dockX, dockY };
}

/**
 * Coordinate calculators for the permanent flame toggle button
 * positioned at the bottom-right of the Bunsen burner cast-iron base.
 * Shifted slightly more to the left ("και ισως λιγο πιο αριστερα").
 */
export function getBurnerActionButtonLocalPos(w: number, h: number) {
  const cx = w / 2;
  const baseW = w * 0.67;
  const groundY = h - 12;
  const cyBot = groundY - 5.2;
  const btnSize = 19;
  const btnHalf = btnSize / 2;
  // Clean 4.5px gap to the right of the cast-iron base edge ("και ισως λιγο πιο αριστερα")
  const btnCenterX = cx + baseW / 2 + btnHalf + 4.5;
  const btnCenterY = cyBot + 1;
  return { btnCenterX, btnCenterY, btnSize, btnHalf };
}

export function getBurnerActionButtonWorldPos(obj: HeatObject) {
  const local = getBurnerActionButtonLocalPos(obj.width, obj.height);
  return {
    btnCenterX: obj.x + local.btnCenterX,
    btnCenterY: obj.y + local.btnCenterY,
    btnSize: local.btnSize,
    btnHalf: local.btnHalf,
  };
}

/**
 * Distance from point (px, py) to line segment (x1, y1) -> (x2, y2).
 */
export function distToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

/**
 * Tests if logical canvas point (lx, ly) hits the visible contours, lines, or solid body of a HeatObject.
 * Specifically for the Tripod, it checks near the wire gauze collar ring and the 3 legs,
 * returning FALSE for the empty central open space beneath the tripod.
 */
export function isPointOnHeatObject(
  obj: HeatObject,
  lx: number,
  ly: number,
  margin = 12
): boolean {
  // Quick AABB rejection
  if (
    lx < obj.x - margin ||
    lx > obj.x + obj.width + margin ||
    ly < obj.y - margin ||
    ly > obj.y + obj.height + margin
  ) {
    return false;
  }

  const cx = obj.x + obj.width / 2;
  const w = obj.width;
  const h = obj.height;

  switch (obj.type) {
    case 'tripod': {
      // 1. Top Collar & Wire Gauze Ring:
      const collarW = w * 0.72;
      const collarH = Math.round(collarW * 0.15);
      const topY = obj.y + 4;
      const collarCy = topY + collarH * 0.5;
      const collarRx = collarW / 2;
      const collarRy = collarH / 2;

      // Top ring / wire gauze area hit test (ellipse with margin)
      const dxCollar = (lx - cx) / (collarRx + margin);
      const dyCollar = (ly - collarCy) / (collarRy + margin);
      if (dxCollar * dxCollar + dyCollar * dyCollar <= 1.0) {
        return true;
      }

      // 2. Front Left Leg
      const legBotY = obj.y + h - 6;
      const frontRatio = 0.82;
      const frontYOffset = collarRy * Math.sqrt(1 - frontRatio * frontRatio);
      const leftStartX = cx - collarRx * frontRatio;
      const leftStartY = collarCy + frontYOffset;
      const leftEndX = cx - collarW * 0.62;
      const leftEndY = legBotY;

      if (distToSegment(lx, ly, leftStartX, leftStartY, leftEndX, leftEndY) <= margin) {
        return true;
      }

      // 3. Front Right Leg
      const rightStartX = cx + collarRx * frontRatio;
      const rightStartY = collarCy + frontYOffset;
      const rightEndX = cx + collarW * 0.62;
      const rightEndY = legBotY;

      if (distToSegment(lx, ly, rightStartX, rightStartY, rightEndX, rightEndY) <= margin) {
        return true;
      }

      // 4. Back Leg
      const backRatio = 0.26;
      const backStartX = cx - collarRx * backRatio;
      const backStartY = collarCy + collarRy * Math.sqrt(1 - backRatio * backRatio);
      const backEndX = cx - collarW * 0.24;
      const backEndY = legBotY - 6;

      if (distToSegment(lx, ly, backStartX, backStartY, backEndX, backEndY) <= margin) {
        return true;
      }

      // Open space inside the tripod is EMPTY!
      return false;
    }

    case 'burner': {
      // 1. Cast-iron Foot Base at bottom
      const baseW = w * 0.67;
      const groundY = obj.y + h - 12;
      const baseTopY = groundY - 26;
      if (
        ly >= baseTopY - margin &&
        ly <= obj.y + h + margin &&
        Math.abs(lx - cx) <= baseW / 2 + margin
      ) {
        return true;
      }

      // 2. Vertical Chimney / Tube
      const tubeHalfW = Math.max(12, w * 0.09);
      const tubeTopY = obj.y + 24;
      if (
        ly >= tubeTopY - margin &&
        ly <= groundY &&
        Math.abs(lx - cx) <= tubeHalfW + margin
      ) {
        return true;
      }

      // 3. Flame (if on)
      if (obj.burnerState?.isOn) {
        const flameHalfW = Math.max(20, w * 0.16);
        if (
          ly >= obj.y - margin &&
          ly <= tubeTopY + 12 &&
          Math.abs(lx - cx) <= flameHalfW + margin
        ) {
          return true;
        }
      }

      // 4. Flame toggle button (at bottom-right of base)
      const { btnCenterX, btnCenterY } = getBurnerActionButtonWorldPos(obj);
      if (Math.hypot(lx - btnCenterX, ly - btnCenterY) <= 18) {
        return true;
      }

      return false;
    }

    case 'flask': {
      const pad = 8;
      const bw = w - pad * 2;
      const bh = h - pad * 2;
      const neckW = Math.max(22, bw * 0.26);
      const neckH = bh * 0.28;
      const topLipY = obj.y + pad;
      const neckBottomY = topLipY + neckH;
      const baseBottomY = obj.y + h - pad;

      // Neck
      if (
        ly >= topLipY - margin &&
        ly <= neckBottomY + 2 &&
        Math.abs(lx - cx) <= neckW / 2 + margin
      ) {
        return true;
      }

      // Conical Body: width expands linearly with depth
      if (ly >= neckBottomY && ly <= baseBottomY + margin) {
        const t = Math.min(1, Math.max(0, (ly - neckBottomY) / (baseBottomY - neckBottomY)));
        const halfW = neckW / 2 + t * (bw / 2 - neckW / 2);
        if (Math.abs(lx - cx) <= halfW + margin) {
          return true;
        }
      }

      return false;
    }

    case 'beaker': {
      const pad = 8;
      const bw = w - pad * 2;
      const topY = obj.y + pad;
      const botY = obj.y + h - pad;
      if (
        ly >= topY - margin &&
        ly <= botY + margin &&
        Math.abs(lx - cx) <= bw / 2 + margin
      ) {
        return true;
      }
      return false;
    }

    case 'wide-basin': {
      const pad = 8;
      const bw = w - pad * 2;
      const topY = obj.y + pad;
      const botY = obj.y + h - pad;
      if (
        ly >= topY - margin &&
        ly <= botY + margin &&
        Math.abs(lx - cx) <= bw / 2 + margin
      ) {
        return true;
      }
      return false;
    }

    case 'thermometer': {
      const tubeHalfW = Math.max(12, w * 0.18);
      if (
        ly >= obj.y - margin &&
        ly <= obj.y + obj.height + margin &&
        Math.abs(lx - cx) <= tubeHalfW + margin
      ) {
        return true;
      }
      return false;
    }

    default:
      return (
        lx >= obj.x - margin &&
        lx <= obj.x + obj.width + margin &&
        ly >= obj.y - margin &&
        ly <= obj.y + obj.height + margin
      );
  }
}

/**
 * Standalone droplet icon: slightly larger, darker grey outline,
 * very pale soft cyan inside when idle, more intense vibrant cyan when pressed/active.
 * (No box, no frame, no white background).
 */

export function isHeatSimulationVisuallyActive(sim: HeatSimConfig | null | undefined): boolean {
  if (!sim) return false;
  if (sim.isRunning) return true;
  const now = performance.now();
  const wallNow = Date.now();
  const ambientTemp = sim.ambientTemperature ?? 20;
  const containers = sim.objects.filter((o) => Boolean(o.containerState));
  for (const obj of sim.objects) {
    if (obj.burnerState?.noticeUntil && obj.burnerState.noticeUntil > wallNow) {
      return true;
    }
    if (obj.thermometerState) {
      const dipped = findDippedVesselForThermometer(obj, containers, true);
      const targetTemp = dipped?.containerState ? dipped.containerState.temperature : ambientTemp;
      if (Math.abs(targetTemp - obj.thermometerState.temperature) > 0.005) {
        return true;
      }
    }
    if (obj.containerState && (obj.containerState.volumeMl ?? 0) > 0) {
      const slosh = containerSloshMap.get(obj.id);
      if (
        slosh &&
        (Math.abs(slosh.sloshAngle) > 0.001 ||
          Math.abs(slosh.sloshAngularVel) > 0.003 ||
          Math.abs(slosh.externalVx) > 0.8)
      ) {
        return true;
      }
      const fb = containerFillFeedbackMap.get(obj.id);
      if (fb && now - fb.startTime < 1550) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Computes the logical bounding box of a Heat Simulation (all apparatus objects + visible graphs)
 * on the page so offscreen simulations can skip canvas rendering when scrolled out of view.
 */
export function getHeatSimulationWorldBounds(
  sim: HeatSimConfig
): { minX: number; minY: number; maxX: number; maxY: number } | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const obj of sim.objects) {
    minX = Math.min(minX, obj.x - 40);
    minY = Math.min(minY, obj.y - 60);
    maxX = Math.max(maxX, obj.x + obj.width + 45);
    maxY = Math.max(maxY, obj.y + obj.height + 40);
  }

  const graphs =
    sim.graphs && sim.graphs.length > 0
      ? sim.graphs.filter((g) => g.visible)
      : sim.graph?.visible
      ? [sim.graph]
      : [];
  for (const g of graphs) {
    minX = Math.min(minX, g.x - 20);
    minY = Math.min(minY, g.y - 20);
    maxX = Math.max(maxX, g.x + g.width + 20);
    maxY = Math.max(maxY, g.y + g.height + 20);
  }

  if (!Number.isFinite(minX)) return null;
  return { minX, minY, maxX, maxY };
}
