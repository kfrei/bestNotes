import type { StrokeObject } from '../types/note';
import type { ShadingStyle3D } from './extrude3DRenderer';

interface ProfileSample {
  y: number;
  r: number;
  nr: number;
  ny: number;
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = (hex || '#64748b').replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
      : clean.padEnd(6, '0').slice(0, 6);
  const n = parseInt(full, 16);
  if (!Number.isFinite(n)) return [100, 116, 139];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixRgb(a: [number, number, number], b: [number, number, number], t: number): string {
  const k = Math.max(0, Math.min(1, t));
  const r = Math.round(a[0] + (b[0] - a[0]) * k);
  const g = Math.round(a[1] + (b[1] - a[1]) * k);
  const bl = Math.round(a[2] + (b[2] - a[2]) * k);
  return `rgb(${r},${g},${bl})`;
}

/**
 * Extract a clean symmetric 1D radius profile r(y) from any closed 2D polygon silhouette
 * by intersecting horizontal scanlines across the shape's vertical span.
 */
function extractRevolveProfile(pts: { x: number; y: number }[]): {
  cx: number;
  minY: number;
  maxY: number;
  maxR: number;
  samples: ProfileSample[];
} | null {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const h = maxY - minY;
  const maxR = (maxX - minX) * 0.5;
  if (h < 6 || maxR < 3) return null;
  const cx = (minX + maxX) * 0.5;

  // Build sorted Y scanline levels: uniform grid + sharp vertex Ys (with slight ±eps to preserve corners like flask neck!)
  const yCandidates: number[] = [];
  const baseSteps = 64;
  const eps = Math.max(0.25, h * 0.002);
  for (let i = 0; i <= baseSteps; i++) {
    const t = i / baseSteps;
    const y = minY + eps + t * (h - 2 * eps);
    yCandidates.push(y);
  }
  for (const p of pts) {
    const clamped = Math.max(minY + eps, Math.min(maxY - eps, p.y));
    yCandidates.push(clamped);
    if (clamped - eps * 1.4 > minY + eps) yCandidates.push(clamped - eps * 1.4);
    if (clamped + eps * 1.4 < maxY - eps) yCandidates.push(clamped + eps * 1.4);
  }
  yCandidates.sort((a, b) => a - b);

  // Deduplicate very close Y levels while keeping sharp-corner pairs
  const ys: number[] = [];
  for (const y of yCandidates) {
    if (ys.length === 0 || y - ys[ys.length - 1] > Math.max(0.35, h * 0.0025)) {
      ys.push(y);
    }
  }

  const nPts = pts.length;
  const rawSamples: { y: number; r: number }[] = [];
  for (const y of ys) {
    let xMin = Infinity;
    let xMax = -Infinity;
    for (let i = 0; i < nPts; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % nPts];
      const dy = b.y - a.y;
      if (Math.abs(dy) < 1e-6) continue;
      if ((a.y <= y && b.y > y) || (b.y <= y && a.y > y)) {
        const t = (y - a.y) / dy;
        const ix = a.x + t * (b.x - a.x);
        if (ix < xMin) xMin = ix;
        if (ix > xMax) xMax = ix;
      }
    }
    if (Number.isFinite(xMin) && Number.isFinite(xMax)) {
      const r = Math.max(0, (xMax - xMin) * 0.5);
      rawSamples.push({ y, r });
    }
  }

  if (rawSamples.length < 3) return null;

  // Trim tiny tilted-edge slivers at the very top/bottom (e.g. a hand-drawn triangle or cylinder
  // whose flat base/rim is tilted 1–3°), while NEVER trimming a smooth rounded pole (like a spherical flask!).
  const trimMargin = Math.max(4, h * 0.038);
  let startTrim = 0;
  let peakTopR = rawSamples[0].r;
  let peakTopIdx = 0;
  for (let i = 1; i < rawSamples.length; i++) {
    if (rawSamples[i].y - minY > trimMargin) break;
    if (rawSamples[i].r > peakTopR) {
      peakTopR = rawSamples[i].r;
      peakTopIdx = i;
    }
  }
  const belowTopIdx = Math.min(rawSamples.length - 1, peakTopIdx + 3);
  const isFlatOrExpandingTopRim = rawSamples[peakTopIdx].r >= rawSamples[belowTopIdx].r - 1.5;
  if (
    peakTopIdx > 0 &&
    isFlatOrExpandingTopRim &&
    rawSamples[0].r < peakTopR * 0.65 &&
    peakTopR > maxR * 0.25
  ) {
    startTrim = peakTopIdx;
  }

  let endTrim = rawSamples.length - 1;
  let peakBotR = rawSamples[endTrim].r;
  let peakBotIdx = endTrim;
  for (let i = endTrim - 1; i >= startTrim; i--) {
    if (maxY - rawSamples[i].y > trimMargin) break;
    if (rawSamples[i].r > peakBotR) {
      peakBotR = rawSamples[i].r;
      peakBotIdx = i;
    }
  }
  const aboveBotIdx = Math.max(startTrim, peakBotIdx - 3);
  const isFlatOrWideningBase = rawSamples[peakBotIdx].r >= rawSamples[aboveBotIdx].r - 1.5;
  if (
    peakBotIdx < endTrim &&
    isFlatOrWideningBase &&
    rawSamples[endTrim].r < peakBotR * 0.65 &&
    peakBotR > maxR * 0.25
  ) {
    endTrim = peakBotIdx;
  }

  const trimmedSamples = rawSamples.slice(startTrim, endTrim + 1);
  if (trimmedSamples.length < 3) return null;

  // Compute smooth profile normals (nr, ny), preserving sharp corners (e.g. flask neck → sphere)
  const samples: ProfileSample[] = trimmedSamples.map((cur, i) => {
    const prev = trimmedSamples[Math.max(0, i - 1)];
    const next = trimmedSamples[Math.min(trimmedSamples.length - 1, i + 1)];
    const drPrev = cur.r - prev.r;
    const dyPrev = Math.max(0.001, cur.y - prev.y);
    const drNext = next.r - cur.r;
    const dyNext = Math.max(0.001, next.y - cur.y);

    const slopePrev = drPrev / dyPrev;
    const slopeNext = drNext / dyNext;
    const isCorner = i > 0 && i < trimmedSamples.length - 1 && Math.abs(slopeNext - slopePrev) > 1.8;

    let dr: number;
    let dy: number;
    if (i === 0 || isCorner) {
      dr = drNext;
      dy = dyNext;
    } else if (i === trimmedSamples.length - 1) {
      dr = drPrev;
      dy = dyPrev;
    } else {
      dr = next.r - prev.r;
      dy = Math.max(0.001, next.y - prev.y);
    }

    // Outward 2D normal to profile (r(y), y) is (dy, -dr) normalized
    const len = Math.hypot(dy, -dr) || 1;
    const nr = dy / len;
    const ny = -dr / len;
    return { y: cur.y, r: cur.r, nr, ny };
  });

  return {
    cx,
    minY: trimmedSamples[0].y,
    maxY: trimmedSamples[trimmedSamples.length - 1].y,
    maxR,
    samples,
  };
}

/**
 * Analytic cosine-spaced ellipsoid profile for exact `circle` and `ellipse` shapes in 360° Revolve mode,
 * guaranteeing razor-smooth, seamless top/bottom poles with 0 flat rim cutouts!
 */
function buildAnalyticEllipsoidProfile(pts: { x: number; y: number }[]): {
  cx: number;
  minY: number;
  maxY: number;
  maxR: number;
  samples: ProfileSample[];
} | null {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const rx = (maxX - minX) * 0.5;
  const ry = (maxY - minY) * 0.5;
  if (rx < 3 || ry < 3) return null;
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;

  const steps = 72;
  const samples: ProfileSample[] = [];
  for (let i = 0; i <= steps; i++) {
    // theta: 0 (north pole) -> PI (south pole) — naturally concentrates samples near both poles!
    const theta = (i / steps) * Math.PI;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    const y = cy - ry * cosT;
    const r = rx * sinT;
    // Exact outward normal of ellipse (r = rx*sinT, y = cy - ry*cosT): (ry*sinT, -rx*cosT) normalized
    const nxRaw = ry * sinT;
    const nyRaw = -rx * cosT;
    const nLen = Math.hypot(nxRaw, nyRaw) || 1;
    samples.push({
      y,
      r,
      nr: nxRaw / nLen,
      ny: nyRaw / nLen,
    });
  }
  return { cx, minY, maxY, maxR: rx, samples };
}

/**
 * Renders any closed 2D silhouette as a true 360° Solid of Revolution (Lathe)
 * around its vertical symmetry axis — ideal for flasks, beakers, vases, bottles,
 * cones, hourglasses, lenses, and solids of revolution in Math & Physics.
 */
export function drawRevolve3DStroke(
  ctx: CanvasRenderingContext2D,
  s: StrokeObject,
  frontPts: { x: number; y: number }[]
): boolean {
  const isAnalyticOval = s.shapeType === 'circle' || s.shapeType === 'ellipse';
  const profile = isAnalyticOval
    ? buildAnalyticEllipsoidProfile(frontPts)
    : extractRevolveProfile(frontPts);
  if (!profile) return false;

  const { cx, minY, maxY, maxR, samples } = profile;
  const style: ShadingStyle3D = s.shadingStyle3D || 'studio';
  const lightDeg = s.lightAngle3D ?? 45;
  const lightRad = (lightDeg * Math.PI) / 180;
  const lx = Math.cos(lightRad);
  const ly = -Math.sin(lightRad);

  // Viewing tilt controlled by extrudeDy (default -22 -> ~21° pitch showing elliptical top rim)
  const sinTilt = Math.max(0.08, Math.min(0.55, Math.abs(s.extrudeDy ?? -22) / 62));
  const cosTilt = Math.sqrt(Math.max(0.01, 1 - sinTilt * sinTilt));

  // Normalize 3D studio light vector and half-vector for Phong specular
  const rawLx = lx * 0.82;
  const rawLy = ly * 0.42 - 0.16;
  const rawLz = 0.72;
  const lLen = Math.hypot(rawLx, rawLy, rawLz) || 1;
  const Lx = rawLx / lLen;
  const Ly = rawLy / lLen;
  const Lz = rawLz / lLen;

  const Vx = 0;
  const Vy = -sinTilt;
  const Vz = cosTilt;
  const hLen = Math.hypot(Lx + Vx, Ly + Vy, Lz + Vz) || 1;
  const Hx = (Lx + Vx) / hLen;
  const Hy = (Ly + Vy) / hLen;
  const Hz = (Lz + Vz) / hLen;

  const rawHex =
    s.fillColor && s.fillStyle && s.fillStyle !== 'none' ? s.fillColor : s.color || '#64748b';
  let baseRgb = parseHexRgb(rawHex);
  const lum = 0.299 * baseRgb[0] + 0.587 * baseRgb[1] + 0.114 * baseRgb[2];
  if (style === 'studio' && lum < 45) {
    // Soft cool studio slate-glass base when the 2D shape had black ink & no fill
    baseRgb = [132, 152, 174];
  }
  const inkColor = lum < 80 ? rawHex : mixRgb(baseRgb, [15, 23, 42], 0.58);
  const baseAlpha = s.opacity ?? 1;
  const fillRatio =
    s.fillTransparency !== undefined
      ? Math.max(0.06, Math.min(1, (100 - s.fillTransparency) / 100))
      : 1;
  const faceAlpha = baseAlpha * fillRatio;
  const contourW = Math.max(1.1, Math.min(2.5, (s.width || 2.5) * 0.72));

  const first = samples[0];
  const last = samples[samples.length - 1];
  const nearTop = samples[Math.min(3, samples.length - 1)];
  const nearBot = samples[Math.max(0, samples.length - 4)];
  const isSmoothTopPole =
    isAnalyticOval || (first.r < maxR * 0.42 && nearTop.r > first.r * 1.45);
  const isSmoothBotPole =
    isAnalyticOval || (last.r < maxR * 0.42 && nearBot.r > last.r * 1.45);
  const hasOpenTopRim = !isSmoothTopPole && first.r > maxR * 0.08;
  const hasFlatBottom = !isSmoothBotPole && last.r > maxR * 0.12;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // 1. Subtle elliptical contact shadow underneath the revolved solid
  if (style === 'studio' || style === 'flat') {
    const shRx = Math.max(maxR * 0.68, last.r * 0.96);
    const shRy = Math.max(4, Math.min(12, shRx * sinTilt * 0.65));
    const shAlpha = (style === 'studio' ? 0.16 : 0.09) * Math.max(0.18, fillRatio);
    const shY = maxY + (hasFlatBottom ? last.r * sinTilt * 0.72 : 2.5);
    ctx.save();
    ctx.translate(cx - lx * 5, shY);
    ctx.scale(1, shRy / Math.max(1, shRx));
    const shG = ctx.createRadialGradient(0, 0, 0, 0, 0, shRx);
    shG.addColorStop(0, `rgba(15, 23, 42, ${shAlpha.toFixed(3)})`);
    shG.addColorStop(0.55, `rgba(15, 23, 42, ${(shAlpha * 0.42).toFixed(3)})`);
    shG.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = shG;
    ctx.beginPath();
    ctx.arc(0, 0, shRx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const shadeColorAt = (cosTheta: number, nr: number, ny: number): string => {
    const sinTheta = Math.sqrt(Math.max(0, 1 - cosTheta * cosTheta));
    const nx = cosTheta * nr;
    const nz = sinTheta * nr;
    const diff = Math.max(0, nx * Lx + ny * Ly + nz * Lz);
    const spec = Math.pow(Math.max(0, nx * Hx + ny * Hy + nz * Hz), 26);
    const rim = Math.pow(1 - Math.max(0, nz), 2.4) * 0.16;

    if (style === 'flat') {
      // Crisp 2-tone cel shading
      return diff > 0.44
        ? mixRgb(baseRgb, [255, 255, 255], 0.34)
        : mixRgb(baseRgb, [15, 23, 42], 0.24);
    }

    // Studio shading: ambient + Lambert diffuse + specular highlight + rim
    const lightLevel = 0.28 + diff * 0.68 + rim;
    let rgb: [number, number, number];
    if (lightLevel >= 0.65) {
      const t = Math.min(0.78, (lightLevel - 0.65) * 1.45);
      rgb = [
        Math.round(baseRgb[0] + (255 - baseRgb[0]) * t),
        Math.round(baseRgb[1] + (255 - baseRgb[1]) * t),
        Math.round(baseRgb[2] + (255 - baseRgb[2]) * t),
      ];
    } else {
      const t = Math.min(0.68, (0.65 - lightLevel) * 1.45);
      rgb = [
        Math.round(baseRgb[0] + (15 - baseRgb[0]) * t),
        Math.round(baseRgb[1] + (23 - baseRgb[1]) * t),
        Math.round(baseRgb[2] + (42 - baseRgb[2]) * t),
      ];
    }
    if (spec > 0.02) {
      const sp = Math.min(0.88, spec * 0.92);
      rgb = [
        Math.round(rgb[0] + (255 - rgb[0]) * sp),
        Math.round(rgb[1] + (255 - rgb[1]) * sp),
        Math.round(rgb[2] + (255 - rgb[2]) * sp),
      ];
    }
    return `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
  };

  if (style === 'wireframe') {
    // 1. Subtle translucent body tint
    ctx.save();
    ctx.globalAlpha = baseAlpha * Math.min(0.22, fillRatio * 0.14);
    ctx.fillStyle = mixRgb(baseRgb, [255, 255, 255], 0.72);
    ctx.beginPath();
    ctx.moveTo(cx - first.r, first.y);
    for (let i = 1; i < samples.length; i++) {
      ctx.lineTo(cx - samples[i].r, samples[i].y);
    }
    for (let i = samples.length - 1; i >= 0; i--) {
      ctx.lineTo(cx + samples[i].r, samples[i].y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 2. Latitude ellipses (pick ~8 evenly spaced rings + any sharp neck transition)
    const ringIndices = new Set<number>([0, samples.length - 1]);
    const ringCount = 7;
    for (let k = 1; k < ringCount; k++) {
      ringIndices.add(Math.round((k / ringCount) * (samples.length - 1)));
    }
    for (let i = 1; i < samples.length - 1; i++) {
      const d1 = samples[i].r - samples[i - 1].r;
      const d2 = samples[i + 1].r - samples[i].r;
      if (Math.abs(d2 - d1) > maxR * 0.08) ringIndices.add(i);
    }

    for (const idx of ringIndices) {
      const smp = samples[idx];
      if (smp.r < 2) continue;
      const ry = Math.max(1.2, smp.r * sinTilt);
      // Back half (dashed)
      ctx.save();
      ctx.strokeStyle = inkColor;
      ctx.globalAlpha = baseAlpha * 0.28;
      ctx.lineWidth = Math.max(0.85, contourW * 0.65);
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.ellipse(cx, smp.y, smp.r, ry, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Front half (solid)
      ctx.save();
      ctx.strokeStyle = inkColor;
      ctx.globalAlpha = baseAlpha * (idx === 0 && hasOpenTopRim ? 0.92 : 0.56);
      ctx.lineWidth = idx === 0 && hasOpenTopRim ? Math.max(1.3, contourW) : Math.max(0.95, contourW * 0.72);
      ctx.beginPath();
      ctx.ellipse(cx, smp.y, smp.r, ry, 0, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Longitude meridians (front solid, back dashed)
    const meridians = 8;
    for (let m = 0; m < meridians; m++) {
      const theta = (m / meridians) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      const isFront = sinT >= 0;
      ctx.save();
      ctx.strokeStyle = inkColor;
      ctx.globalAlpha = baseAlpha * (isFront ? 0.45 : 0.2);
      ctx.lineWidth = Math.max(0.85, contourW * 0.65);
      if (!isFront) ctx.setLineDash([4, 4]);
      ctx.beginPath();
      for (let i = 0; i < samples.length; i++) {
        const smp = samples[i];
        const px = cx + smp.r * cosT;
        const py = smp.y + smp.r * sinTilt * sinT;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    }
  } else {
    // Studio or Flat mode: draw smooth horizontal shaded lathe ribbons from top to bottom.
    // Composite opaque ribbons onto a tight offscreen buffer first whenever faceAlpha < 0.99
    // so overlapping subpixel ribbon seams NEVER create faint horizontal stripes!
    const stops = [-1, -0.78, -0.45, 0, 0.45, 0.78, 1];
    const arcSegs = 16;

    const traceOuterBodyPath = (targetCtx: CanvasRenderingContext2D, offsetX: number, offsetY: number) => {
      targetCtx.beginPath();
      targetCtx.moveTo(cx - offsetX - first.r, first.y - offsetY);
      for (let i = 1; i < samples.length; i++) {
        targetCtx.lineTo(cx - offsetX - samples[i].r, samples[i].y - offsetY);
      }
      if (hasFlatBottom) {
        const botSegs = 20;
        for (let k = 1; k <= botSegs; k++) {
          const th = Math.PI - (k / botSegs) * Math.PI;
          targetCtx.lineTo(
            cx - offsetX + last.r * Math.cos(th),
            last.y - offsetY + last.r * sinTilt * Math.sin(th)
          );
        }
      } else {
        targetCtx.lineTo(cx - offsetX, maxY - offsetY);
      }
      for (let i = samples.length - 1; i >= 0; i--) {
        targetCtx.lineTo(cx - offsetX + samples[i].r, samples[i].y - offsetY);
      }
      if (hasOpenTopRim) {
        const topSegs = 20;
        for (let k = 1; k <= topSegs; k++) {
          const th = (k / topSegs) * Math.PI; // 0 -> π (front arc of top rim)
          targetCtx.lineTo(
            cx - offsetX + first.r * Math.cos(th),
            first.y - offsetY + first.r * sinTilt * Math.sin(th)
          );
        }
      }
      targetCtx.closePath();
    };

    const drawRibbonsOnto = (targetCtx: CanvasRenderingContext2D, offsetX: number, offsetY: number) => {
      targetCtx.save();
      traceOuterBodyPath(targetCtx, offsetX, offsetY);
      targetCtx.clip();
      for (let i = 0; i < samples.length - 1; i++) {
        const a = samples[i];
        const b = samples[i + 1];
        const rMid = Math.max(a.r, b.r);
        if (rMid < 0.8) continue;

        const nrMid = (a.nr + b.nr) * 0.5;
        const nyMid = (a.ny + b.ny) * 0.5;
        const nLen = Math.hypot(nrMid, nyMid) || 1;
        const nr = nrMid / nLen;
        const ny = nyMid / nLen;

        const grad = targetCtx.createLinearGradient(cx - offsetX - rMid, 0, cx - offsetX + rMid, 0);
        for (const c of stops) {
          const u = (c + 1) * 0.5;
          grad.addColorStop(u, shadeColorAt(c, nr, ny));
        }
        targetCtx.fillStyle = grad;

        // Overlap by 0.85px vertically at full opacity so seams are 100% invisible
        const yBottomPad = i < samples.length - 2 ? 0.85 : 0;
        targetCtx.beginPath();
        for (let k = 0; k <= arcSegs; k++) {
          const th = Math.PI - (k / arcSegs) * Math.PI;
          const px = cx - offsetX + a.r * Math.cos(th);
          const py = a.y - offsetY + a.r * sinTilt * Math.sin(th);
          if (k === 0) targetCtx.moveTo(px, py);
          else targetCtx.lineTo(px, py);
        }
        for (let k = 0; k <= arcSegs; k++) {
          const th = (k / arcSegs) * Math.PI;
          const px = cx - offsetX + b.r * Math.cos(th);
          const py = b.y - offsetY + yBottomPad + b.r * sinTilt * Math.sin(th);
          targetCtx.lineTo(px, py);
        }
        targetCtx.closePath();
        targetCtx.fill();
      }
      targetCtx.restore();
    };

    if (faceAlpha < 0.99 && typeof document !== 'undefined') {
      const pad = 6;
      const bufX = Math.floor(cx - maxR - pad);
      const bufY = Math.floor(minY - maxR * sinTilt - pad);
      const bufW = Math.max(4, Math.ceil(maxR * 2 + pad * 2));
      const bufH = Math.max(4, Math.ceil((maxY - minY) + maxR * sinTilt * 2 + pad * 2));
      const dpr = 2;
      const off = document.createElement('canvas');
      off.width = Math.min(2048, Math.ceil(bufW * dpr));
      off.height = Math.min(2048, Math.ceil(bufH * dpr));
      const oCtx = off.getContext('2d');
      if (oCtx) {
        const sx = off.width / bufW;
        const sy = off.height / bufH;
        oCtx.setTransform(sx, 0, 0, sy, 0, 0);
        drawRibbonsOnto(oCtx, bufX, bufY);
        ctx.save();
        ctx.globalAlpha = faceAlpha;
        ctx.drawImage(off, bufX, bufY, bufW, bufH);
        ctx.restore();
      } else {
        ctx.save();
        ctx.globalAlpha = faceAlpha;
        drawRibbonsOnto(ctx, 0, 0);
        ctx.restore();
      }
    } else {
      ctx.save();
      ctx.globalAlpha = faceAlpha;
      drawRibbonsOnto(ctx, 0, 0);
      ctx.restore();
    }

    // Open Top Rim (hollow vessel interior ellipse — makes flasks, beakers, vases look truly 3D!)
    if (hasOpenTopRim) {
      const rxTop = first.r;
      const ryTop = Math.max(2, rxTop * sinTilt);
      ctx.save();
      ctx.globalAlpha = Math.min(baseAlpha, Math.max(faceAlpha, baseAlpha * 0.38));
      const innerGrad = ctx.createLinearGradient(cx - rxTop, first.y, cx + rxTop, first.y);
      // Recessed interior: shadow on the light-facing inside wall, lighter on the far inside wall
      if (lx >= 0) {
        innerGrad.addColorStop(0, mixRgb(baseRgb, [255, 255, 255], 0.14));
        innerGrad.addColorStop(0.55, mixRgb(baseRgb, [15, 23, 42], 0.34));
        innerGrad.addColorStop(1, mixRgb(baseRgb, [15, 23, 42], 0.56));
      } else {
        innerGrad.addColorStop(0, mixRgb(baseRgb, [15, 23, 42], 0.56));
        innerGrad.addColorStop(0.45, mixRgb(baseRgb, [15, 23, 42], 0.34));
        innerGrad.addColorStop(1, mixRgb(baseRgb, [255, 255, 255], 0.14));
      }
      ctx.fillStyle = innerGrad;
      ctx.beginPath();
      ctx.ellipse(cx, first.y, rxTop, ryTop, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Crisp rim stroke
      ctx.save();
      ctx.globalAlpha = baseAlpha * 0.92;
      ctx.strokeStyle = inkColor;
      ctx.lineWidth = Math.max(1.2, contourW * 1.02);
      ctx.beginPath();
      ctx.ellipse(cx, first.y, rxTop, ryTop, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Subtle parallel 3D latitude / equator contour arcs in Studio mode (classy scientific-illustration depth cue!)
    if (style === 'studio') {
      const studioRingIndices = new Set<number>();
      // 1. Widest belly / equator
      let maxRIdx = 0;
      for (let i = 1; i < samples.length; i++) {
        if (samples[i].r > samples[maxRIdx].r) maxRIdx = i;
      }
      if (maxRIdx > 1 && maxRIdx < samples.length - 2) {
        studioRingIndices.add(maxRIdx);
      }
      // 2. Sharp neck/shoulder transitions
      for (let i = 2; i < samples.length - 2; i++) {
        const d1 = samples[i].r - samples[i - 1].r;
        const d2 = samples[i + 1].r - samples[i].r;
        if (Math.abs(d2 - d1) > maxR * 0.09) {
          studioRingIndices.add(i);
        }
      }
      // 3. Evenly spaced subtle parallels (skipping top/bottom poles and any ring too close to an existing one)
      const desiredYs = [0.22, 0.42, 0.62, 0.8];
      const minGapY = Math.max(12, (maxY - minY) * 0.1);
      for (const frac of desiredYs) {
        const targetY = minY + frac * (maxY - minY);
        let bestIdx = 0;
        let bestDist = Infinity;
        for (let i = 1; i < samples.length - 1; i++) {
          const d = Math.abs(samples[i].y - targetY);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = i;
          }
        }
        let tooClose = false;
        for (const existing of studioRingIndices) {
          if (Math.abs(samples[existing].y - samples[bestIdx].y) < minGapY) {
            tooClose = true;
            break;
          }
        }
        if (!tooClose && samples[bestIdx].r > maxR * 0.22) {
          studioRingIndices.add(bestIdx);
        }
      }

      for (const idx of studioRingIndices) {
        const smp = samples[idx];
        if (smp.r < 4) continue;
        const ry = Math.max(1.5, smp.r * sinTilt);
        const isEquator = idx === maxRIdx;
        // Faint dashed back arc (when semi-transparent)
        if (fillRatio < 0.88) {
          ctx.save();
          ctx.strokeStyle = inkColor;
          ctx.globalAlpha = baseAlpha * (isEquator ? 0.11 : 0.075);
          ctx.lineWidth = Math.max(0.75, contourW * 0.55);
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.ellipse(cx, smp.y, smp.r, ry, 0, Math.PI, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        // Subtle solid front arc (equator slightly clearer than intermediate parallels)
        ctx.save();
        ctx.strokeStyle = inkColor;
        ctx.globalAlpha = baseAlpha * (isEquator ? 0.2 : 0.13);
        ctx.lineWidth = Math.max(0.8, contourW * (isEquator ? 0.62 : 0.52));
        ctx.beginPath();
        ctx.ellipse(cx, smp.y, smp.r, ry, 0, 0, Math.PI);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Subtle glass specular highlight ribbon when transparent (great for lab flasks!)
    if (style === 'studio' && fillRatio < 0.88) {
      const specSide = lx >= 0 ? 0.52 : -0.52;
      ctx.save();
      ctx.globalAlpha = baseAlpha * 0.38;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2.2, maxR * 0.065);
      ctx.beginPath();
      const startIdx = Math.max(1, Math.round(samples.length * 0.08));
      const endIdx = Math.min(samples.length - 2, Math.round(samples.length * 0.88));
      for (let i = startIdx; i <= endIdx; i++) {
        const smp = samples[i];
        const px = cx + smp.r * specSide;
        const py = smp.y + smp.r * sinTilt * Math.sqrt(1 - specSide * specSide);
        if (i === startIdx) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    }
    // Subtle dashed back-rim of the circular base when semi-transparent (cone / cylinder / beaker)
    if (fillRatio < 0.88 && hasFlatBottom) {
      ctx.save();
      ctx.strokeStyle = inkColor;
      ctx.globalAlpha = baseAlpha * 0.28;
      ctx.lineWidth = Math.max(0.95, contourW * 0.72);
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.ellipse(cx, last.y, last.r, Math.max(2, last.r * sinTilt), 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 4. Crisp outer silhouette contour (left profile + bottom front arc + right profile)
  ctx.save();
  ctx.globalAlpha = baseAlpha * 0.94;
  ctx.strokeStyle = inkColor;
  ctx.lineWidth = Math.max(1.25, contourW * 1.05);
  ctx.beginPath();
  ctx.moveTo(cx - first.r, first.y);
  for (let i = 1; i < samples.length; i++) {
    ctx.lineTo(cx - samples[i].r, samples[i].y);
  }
  if (hasFlatBottom) {
    const botSegs = 20;
    for (let k = 1; k <= botSegs; k++) {
      const th = Math.PI - (k / botSegs) * Math.PI;
      ctx.lineTo(cx + last.r * Math.cos(th), last.y + last.r * sinTilt * Math.sin(th));
    }
  } else {
    ctx.lineTo(cx, maxY);
  }
  for (let i = samples.length - 1; i >= 0; i--) {
    ctx.lineTo(cx + samples[i].r, samples[i].y);
  }
  if (!hasOpenTopRim && first.r > 1.5) {
    ctx.closePath();
  }
  ctx.stroke();
  ctx.restore();

  ctx.restore();
  return true;
}
