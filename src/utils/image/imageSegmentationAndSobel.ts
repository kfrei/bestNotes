/**
 * High-efficiency canvas-to-dataUrl encoder:
 * - For opaque images (no alpha < 250): uses WebP (0.85) or JPEG (0.85), picking whichever is smaller (typically 10x-20x smaller than PNG).
 * - For transparent images (alpha < 250): uses WebP (0.86) with alpha if supported by the browser, or gently 15-bit quantized PNG (3x-4x smaller than raw 24-bit PNG).
 */
export function encodeCanvasOptimizedDataUrl(canvas: HTMLCanvasElement): string {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  if (!ctx || w === 0 || h === 0) {
    return canvas.toDataURL('image/png');
  }

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  let hasTransparency = false;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 250) {
      hasTransparency = true;
      break;
    }
  }

  if (!hasTransparency) {
    const jpegUrl = canvas.toDataURL('image/jpeg', 0.85);
    const webpUrl = canvas.toDataURL('image/webp', 0.85);
    if (webpUrl.startsWith('data:image/webp') && webpUrl.length < jpegUrl.length) {
      return webpUrl;
    }
    return jpegUrl;
  }

  // Transparent image: skip WebP encoding on Apple WebKit (iPadOS/iOS/Safari) because
  // WebKit's canvas alpha-WebP encoder produces severe neon green/red/black chroma corruption!
  const isAppleWebKit =
    typeof navigator !== 'undefined' &&
    (/iPad|iPhone|iPod/i.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ||
      /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent));
  const webpUrl = isAppleWebKit ? '' : canvas.toDataURL('image/webp', 0.86);

  // Also quantize RGB noise slightly (32 levels/channel = 32,768 colors) so PNG DEFLATE compresses 3x smaller on Safari
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 10) {
      data[i] = 0;
      data[i + 1] = 0;
      data[i + 2] = 0;
      data[i + 3] = 0;
    } else {
      // Guard >= 252 -> 255 so (253..255 + 3) never overflows bit 8 (256 & 0xf8 === 0 black/neon wrap-around!)
      data[i] = data[i] >= 252 ? 255 : (data[i] + 3) & 0xf8;
      data[i + 1] = data[i + 1] >= 252 ? 255 : (data[i + 1] + 3) & 0xf8;
      data[i + 2] = data[i + 2] >= 252 ? 255 : (data[i + 2] + 3) & 0xf8;
      data[i + 3] = a >= 248 ? 255 : (a + 7) & 0xf0;
    }
  }
  ctx.putImageData(imgData, 0, 0);
  const pngUrl = canvas.toDataURL('image/png');

  if (webpUrl.startsWith('data:image/webp') && webpUrl.length < pngUrl.length) {
    return webpUrl;
  }
  return pngUrl;
}

/**
 * Photoshop 1-Click Transparent Background (Zero-AI Color-to-Alpha + Flood Fill Magic Wand)
 */
export interface RemoveBgTrimResult {
  dataUrl: string;
  trimmedOriginalDataUrl: string;
  trimFracX: number;
  trimFracY: number;
  trimFracW: number;
  trimFracH: number;
  naturalWidth: number;
  naturalHeight: number;
  wasTrimmed: boolean;
}

export async function removeImageBackgroundWithTrim(
  dataUrl: string,
  mode: 'all-white' | 'outer-flood' = 'all-white',
  tolerance = 42
): Promise<RemoveBgTrimResult> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const maxDim = 1350;
      const scale = Math.min(1, maxDim / Math.max(1, img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return resolve({
          dataUrl,
          trimmedOriginalDataUrl: dataUrl,
          trimFracX: 0,
          trimFracY: 0,
          trimFracW: 1,
          trimFracH: 1,
          naturalWidth: img.naturalWidth || img.width || 1,
          naturalHeight: img.naturalHeight || img.height || 1,
          wasTrimmed: false,
        });
      }

      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imgData.data;
      const w = canvas.width;
      const h = canvas.height;

      // Sample 8 border points (4 corners + 4 edge midpoints) and take the median RGB
      // so a stray corner object (e.g. a pencil tip or cropped border edge) never corrupts the background color!
      const insetX = Math.min(4, Math.floor(w / 10));
      const insetY = Math.min(4, Math.floor(h / 10));
      const sampleCoords: [number, number][] = [
        [insetX, insetY],
        [w - 1 - insetX, insetY],
        [insetX, h - 1 - insetY],
        [w - 1 - insetX, h - 1 - insetY],
        [Math.floor(w / 2), insetY],
        [Math.floor(w / 2), h - 1 - insetY],
        [insetX, Math.floor(h / 2)],
        [w - 1 - insetX, Math.floor(h / 2)],
      ];
      const rs: number[] = [];
      const gs: number[] = [];
      const bs: number[] = [];
      for (const [sx, sy] of sampleCoords) {
        const cIdx = (sy * w + sx) * 4;
        if (data[cIdx + 3] > 128) {
          rs.push(data[cIdx]);
          gs.push(data[cIdx + 1]);
          bs.push(data[cIdx + 2]);
        }
      }
      const medianOf = (arr: number[], fallback: number) => {
        if (arr.length === 0) return fallback;
        const sorted = [...arr].sort((a, b) => a - b);
        return sorted[Math.floor(sorted.length / 2)];
      };
      const bgR = medianOf(rs, 255);
      const bgG = medianOf(gs, 255);
      const bgB = medianOf(bs, 255);
      const bgLum = 0.299 * bgR + 0.587 * bgG + 0.114 * bgB;
      const bgSat = Math.max(bgR, bgG, bgB) - Math.min(bgR, bgG, bgB);
      const isLightPaperBg = bgLum >= 175 && bgSat <= 35;

      // Measure paper lighting unevenness across border samples so slightly shaded paper areas turn 100% transparent
      let borderSpread = 0;
      for (let k = 0; k < rs.length; k++) {
        const d = Math.hypot(rs[k] - bgR, gs[k] - bgG, bs[k] - bgB);
        if (d > borderSpread && d < 95) borderSpread = d;
      }
      const effTolerance = Math.max(tolerance, Math.min(78, tolerance + borderSpread * 0.7));

      const colorDist = (idx: number) => {
        const dr = data[idx] - bgR;
        const dg = data[idx + 1] - bgG;
        const db = data[idx + 2] - bgB;
        return Math.sqrt(dr * dr + dg * dg + db * db);
      };

      if (mode === 'all-white') {
        const lowT = effTolerance * 0.85;
        const highT = effTolerance * 1.75;
        // For photographed/scanned white or off-white paper, any bright low-saturation neutral pixel is paper background
        const paperFullClearLum = Math.max(152, Math.min(206, bgLum - Math.max(36, borderSpread * 0.85)));
        const paperFadeStartLum = Math.max(95, paperFullClearLum - 52);

        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] === 0) continue;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const d = colorDist(i);

          let alphaFactor = 1;
          if (d <= lowT) {
            alphaFactor = 0;
          } else if (d < highT) {
            alphaFactor = (d - lowT) / (highT - lowT);
          }

          if (isLightPaperBg && alphaFactor > 0) {
            const sat = Math.max(r, g, b) - Math.min(r, g, b);
            if (sat <= 26) {
              const lum = 0.299 * r + 0.587 * g + 0.114 * b;
              if (lum >= paperFullClearLum) {
                alphaFactor = 0;
              } else if (lum > paperFadeStartLum) {
                const lumFactor = (paperFullClearLum - lum) / (paperFullClearLum - paperFadeStartLum);
                if (lumFactor < alphaFactor) alphaFactor = lumFactor;
              }
            }
          }

          if (alphaFactor <= 0.04) {
            data[i + 3] = 0;
          } else if (alphaFactor < 1) {
            data[i + 3] = Math.round(data[i + 3] * alphaFactor);
          }
        }
      } else {
        // Outer Flood-Fill (Magic Wand from image borders - keeps insides of shapes opaque!)
        const visited = new Uint8Array(w * h);
        const queue: number[] = [];
        for (let x = 0; x < w; x++) {
          queue.push(x, (h - 1) * w + x);
        }
        for (let y = 0; y < h; y++) {
          queue.push(y * w, y * w + (w - 1));
        }

        const floodMaxDist = effTolerance * 1.55;
        const floodFullClearDist = effTolerance * 0.95;
        const paperFloodLum = Math.max(158, Math.min(208, bgLum - Math.max(32, borderSpread * 0.8)));

        while (queue.length > 0) {
          const pIdx = queue.pop()!;
          if (visited[pIdx]) continue;
          visited[pIdx] = 1;
          const byteIdx = pIdx * 4;
          const r = data[byteIdx];
          const g = data[byteIdx + 1];
          const b = data[byteIdx + 2];
          const d = colorDist(byteIdx);
          const sat = Math.max(r, g, b) - Math.min(r, g, b);
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          const isPaperPixel = isLightPaperBg && sat <= 26 && lum >= paperFloodLum;

          if (d <= floodMaxDist || isPaperPixel) {
            if (d <= floodFullClearDist || isPaperPixel) {
              data[byteIdx + 3] = 0;
            } else {
              data[byteIdx + 3] = Math.round(
                data[byteIdx + 3] * ((d - floodFullClearDist) / (floodMaxDist - floodFullClearDist))
              );
            }
            const px = pIdx % w;
            const py = Math.floor(pIdx / w);
            if (px > 0 && !visited[pIdx - 1]) queue.push(pIdx - 1);
            if (px < w - 1 && !visited[pIdx + 1]) queue.push(pIdx + 1);
            if (py > 0 && !visited[pIdx - w]) queue.push(pIdx - w);
            if (py < h - 1 && !visited[pIdx + w]) queue.push(pIdx + w);
          }
        }
      }

      ctx.putImageData(imgData, 0, 0);

      // Auto-crop transparent margins tightly around visible content (+ 2px safety padding)
      let minX = w;
      let minY = h;
      let maxX = -1;
      let maxY = -1;
      for (let py = 0; py < h; py++) {
        const rowOff = py * w * 4;
        for (let px = 0; px < w; px++) {
          if (data[rowOff + px * 4 + 3] > 14) {
            if (px < minX) minX = px;
            if (px > maxX) maxX = px;
            if (py < minY) minY = py;
            if (py > maxY) maxY = py;
          }
        }
      }

      if (maxX >= minX && maxY >= minY) {
        const pad = 2;
        const cMinX = Math.max(0, minX - pad);
        const cMinY = Math.max(0, minY - pad);
        const cMaxX = Math.min(w - 1, maxX + pad);
        const cMaxY = Math.min(h - 1, maxY + pad);
        const cropW = cMaxX - cMinX + 1;
        const cropH = cMaxY - cMinY + 1;
        const shouldTrim = cropW >= 8 && cropH >= 8 && (cropW < w - 3 || cropH < h - 3);

        if (shouldTrim) {
          const trimCanvas = document.createElement('canvas');
          trimCanvas.width = cropW;
          trimCanvas.height = cropH;
          const trimCtx = trimCanvas.getContext('2d');

          const origTrimCanvas = document.createElement('canvas');
          origTrimCanvas.width = cropW;
          origTrimCanvas.height = cropH;
          const origTrimCtx = origTrimCanvas.getContext('2d');

          if (trimCtx && origTrimCtx) {
            trimCtx.drawImage(canvas, cMinX, cMinY, cropW, cropH, 0, 0, cropW, cropH);
            origTrimCtx.drawImage(
              img,
              cMinX / scale,
              cMinY / scale,
              cropW / scale,
              cropH / scale,
              0,
              0,
              cropW,
              cropH
            );
            return resolve({
              dataUrl: encodeCanvasOptimizedDataUrl(trimCanvas),
              trimmedOriginalDataUrl: encodeCanvasOptimizedDataUrl(origTrimCanvas),
              trimFracX: cMinX / w,
              trimFracY: cMinY / h,
              trimFracW: cropW / w,
              trimFracH: cropH / h,
              naturalWidth: cropW,
              naturalHeight: cropH,
              wasTrimmed: true,
            });
          }
        }
      }

      resolve({
        dataUrl: encodeCanvasOptimizedDataUrl(canvas),
        trimmedOriginalDataUrl: dataUrl,
        trimFracX: 0,
        trimFracY: 0,
        trimFracW: 1,
        trimFracH: 1,
        naturalWidth: w,
        naturalHeight: h,
        wasTrimmed: false,
      });
    };
    img.onerror = () =>
      resolve({
        dataUrl,
        trimmedOriginalDataUrl: dataUrl,
        trimFracX: 0,
        trimFracY: 0,
        trimFracW: 1,
        trimFracH: 1,
        naturalWidth: 1,
        naturalHeight: 1,
        wasTrimmed: false,
      });
    img.src = dataUrl;
  });
}

export async function removeImageBackground(
  dataUrl: string,
  mode: 'all-white' | 'outer-flood' = 'all-white',
  tolerance = 42
): Promise<string> {
  const res = await removeImageBackgroundWithTrim(dataUrl, mode, tolerance);
  return res.dataUrl;
}

/**
 * Photoshop Magnetic Lasso: Computes Multi-Channel (Alpha Silhouette + RGB Color + Luminance)
 * Sobel Edge Map with Non-Maximum Suppression (NMS) and snaps cursor smoothly along contour ridges.
 */
export function computeImageSobelEdgeMap(imgElement: HTMLImageElement, width: number, height: number): Float32Array {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const edgeMap = new Float32Array(w * h);
  if (!ctx) return edgeMap;

  ctx.drawImage(imgElement, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;
  const n = w * h;
  const rCh = new Float32Array(n);
  const gCh = new Float32Array(n);
  const bCh = new Float32Array(n);
  const aCh = new Float32Array(n);
  const lum = new Float32Array(n);

  // Composite RGBA over white paper (255,255,255) AND keep raw alpha channel
  // so transparent PNG silhouettes and dark/colored strokes both produce strong gradients!
  for (let i = 0; i < n; i++) {
    const a = data[i * 4 + 3] / 255;
    const r = data[i * 4] * a + 255 * (1 - a);
    const g = data[i * 4 + 1] * a + 255 * (1 - a);
    const b = data[i * 4 + 2] * a + 255 * (1 - a);
    rCh[i] = r;
    gCh[i] = g;
    bCh[i] = b;
    aCh[i] = data[i * 4 + 3];
    lum[i] = 0.299 * r + 0.587 * g + 0.114 * b;
  }

  const rawMag = new Float32Array(n);
  const gradDirX = new Float32Array(n);
  const gradDirY = new Float32Array(n);

  const sobelAt = (arr: Float32Array, x: number, y: number) => {
    const idxTL = (y - 1) * w + (x - 1);
    const idxTC = (y - 1) * w + x;
    const idxTR = (y - 1) * w + (x + 1);
    const idxML = y * w + (x - 1);
    const idxMR = y * w + (x + 1);
    const idxBL = (y + 1) * w + (x - 1);
    const idxBC = (y + 1) * w + x;
    const idxBR = (y + 1) * w + (x + 1);
    const gx = -arr[idxTL] + arr[idxTR] - 2 * arr[idxML] + 2 * arr[idxMR] - arr[idxBL] + arr[idxBR];
    const gy = -arr[idxTL] - 2 * arr[idxTC] - arr[idxTR] + arr[idxBL] + 2 * arr[idxBC] + arr[idxBR];
    return { gx, gy, mag: Math.hypot(gx, gy) };
  };

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      const sLum = sobelAt(lum, x, y);
      const sAlpha = sobelAt(aCh, x, y);
      const sR = sobelAt(rCh, x, y);
      const sG = sobelAt(gCh, x, y);
      const sB = sobelAt(bCh, x, y);

      const maxColorMag = Math.max(sR.mag, sG.mag, sB.mag);
      // Prioritize alpha silhouette transitions (2.2x) + color/luminance edges
      const combinedMag = Math.max(sAlpha.mag * 2.2, sLum.mag, maxColorMag * 0.9);
      rawMag[idx] = combinedMag;

      const dom = sAlpha.mag * 2.2 >= sLum.mag ? sAlpha : sLum;
      const len = dom.mag || 1;
      gradDirX[idx] = dom.gx / len;
      gradDirY[idx] = dom.gy / len;
    }
  }

  // Non-Maximum Suppression (NMS) with soft 35% shoulder so contour ridges are sharp and 1-2px thin
  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      const idx = y * w + x;
      const mag = rawMag[idx];
      if (mag < 25) continue;
      const dx = Math.round(gradDirX[idx]);
      const dy = Math.round(gradDirY[idx]);
      const m1 = rawMag[(y + dy) * w + (x + dx)];
      const m2 = rawMag[(y - dy) * w + (x - dx)];
      if (mag >= m1 && mag >= m2) {
        edgeMap[idx] = mag * 1.25;
      } else {
        edgeMap[idx] = mag * 0.35;
      }
    }
  }

  return edgeMap;
}

export function snapMagneticLassoPoint(
  localX: number,
  localY: number,
  edgeMap: Float32Array,
  w: number,
  h: number,
  searchRadius = 14,
  prevLocalX?: number,
  prevLocalY?: number
): { x: number; y: number } {
  const cx = Math.round(localX);
  const cy = Math.round(localY);
  let bestScore = -1;
  let bestX = localX;
  let bestY = localY;

  const hasPrev = prevLocalX !== undefined && prevLocalY !== undefined;
  const moveDx = hasPrev ? localX - (prevLocalX as number) : 0;
  const moveDy = hasPrev ? localY - (prevLocalY as number) : 0;
  const moveDist = Math.hypot(moveDx, moveDy);

  const r = Math.round(searchRadius);
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const distToCursor = Math.hypot(dx, dy);
      if (distToCursor > searchRadius) continue;
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 1 || nx >= w - 1 || ny < 1 || ny >= h - 1) continue;
      const grad = edgeMap[ny * w + nx];
      if (grad < 45) continue;

      // Strong Gaussian preference for edges close to the cursor tip
      const cursorWeight = Math.exp(-(distToCursor * distToCursor) / (2 * (searchRadius * 0.52) ** 2));

      // Continuity weight: prevent erratic sideways jumps away from the previous contour point
      let continuityWeight = 1.0;
      if (hasPrev && moveDist > 0.5) {
        const stepFromPrev = Math.hypot(nx - (prevLocalX as number), ny - (prevLocalY as number));
        // Penalize points that jump backwards or way farther than the cursor moved
        const jumpDiff = Math.abs(stepFromPrev - moveDist);
        continuityWeight = 1 / (1 + (jumpDiff / Math.max(6, searchRadius * 0.6)) ** 2);
      }

      const score = grad * (0.35 + 0.65 * cursorWeight) * continuityWeight;
      if (score > bestScore) {
        bestScore = score;
        bestX = nx;
        bestY = ny;
      }
    }
  }

  // Smoothly blend 80% snapped edge + 20% raw cursor if edge is moderate so hand motion always feels fluid
  if (bestScore > 0 && bestScore < 140) {
    return {
      x: bestX * 0.78 + localX * 0.22,
      y: bestY * 0.78 + localY * 0.22,
    };
  }

  return { x: bestX, y: bestY };
}

/**
 * Offline Symbolic/Numeric CAS Equation Solver (Zero-AI, 100% Free & Instant)
 */
export function solveMathExpressionOffline(input: string): { latex: string; solution: string } {
  const clean = input.trim();
  // Check if linear equation in 1 variable e.g. "15 * t = 90" or "20 * 3600 / 1000"
  if (clean.includes('=')) {
    const [lhs, rhs] = clean.split('=').map((s) => s.trim());
    // Find variable name (t, x, I, q, u, v)
    const varMatch = clean.match(/[a-zA-Zα-ωΑ-Ω]+/);
    if (varMatch && lhs && rhs) {
      const v = varMatch[0];
      // Evaluate f(v) = lhs - (rhs) at v=0 and v=1 to solve linear equation a*v + b = 0
      const evalAt = (val: number) => {
        const expr = `(${lhs.replace(new RegExp(v, 'g'), `(${val})`)}) - (${rhs.replace(new RegExp(v, 'g'), `(${val})`)})`
          .replace(/⋅|·/g, '*')
          .replace(/:/g, '/');
        return Function(`"use strict"; return (${expr});`)() as number;
      };
      try {
        const f0 = evalAt(0);
        const f1 = evalAt(1);
        const a = f1 - f0;
        if (Math.abs(a) > 1e-9) {
          const sol = -f0 / a;
          const rounded = Math.round(sol * 1000) / 1000;
          return {
            latex: `${clean.replace(/\*/g, ' \\cdot ')} \\implies ${v} = ${rounded}`,
            solution: `${v} = ${rounded}`,
          };
        }
      } catch {
        // Fallback below
      }
    }
  }

  try {
    const safeExpr = clean.replace(/⋅|·/g, '*').replace(/=/g, '');
    const val = Function(`"use strict"; return (${safeExpr});`)();
    if (typeof val === 'number' && !Number.isNaN(val)) {
      const rounded = Math.round(val * 1000) / 1000;
      return {
        latex: `${clean.replace(/\*/g, ' \\cdot ')} = ${rounded}`,
        solution: `${rounded}`,
      };
    }
  } catch {
    // Non-numeric expression
  }

  return {
    latex: clean,
    solution: clean,
  };
}
