import {
  A4_LONG_PX,
  A4_SHORT_PX,
  type ImageObject,
  type TextObject,
} from '../../types/note';
import {
  beginLogicalGeminiOperation,
  callGeminiViaCloudProxy,
  finishLogicalGeminiOperation,
} from '../../services/ai/geminiClientProxy';

export interface DecomposedInfographicTextBlock {
  text: string;
  /** Tight normalized bounding box [ymin, xmin, ymax, xmax] in 0..1000 */
  bbox: [number, number, number, number];
  role: 'title' | 'subtitle' | 'heading' | 'body' | 'label' | 'equation';
  align: 'left' | 'center' | 'right';
  bold: boolean;
  color: string;
  lineCount: number;
}

export interface DecomposedInfographicIllustration {
  label: string;
  /** Tight normalized bounding box [ymin, xmin, ymax, xmax] in 0..1000 */
  bbox: [number, number, number, number];
}

export interface DecomposeInfographicResult {
  images: ImageObject[];
  texts: TextObject[];
  modelUsed: string;
  blockCount: number;
  illustrationCount: number;
}

export interface DecomposeInfographicFileResult {
  images: ImageObject[];
  texts: TextObject[];
  desiredOrientation: 'landscape' | 'portrait';
  usedAi: boolean;
  blockCount: number;
  illustrationCount: number;
}

const DECOMPOSE_MODELS = [
  'gemini-4-hydrogen',
  'gemini-3.8-flash',
  'gemini-3.6-flash',
  'gemini-3-flash-preview',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite-preview',
  'gemini-2.5-flash',
];

function isFlashLiteModel(model: string): boolean {
  return model.includes('flash-lite');
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (src.startsWith('http') || src.startsWith('/')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Αδυναμία φόρτωσης εικόνας infographic.'));
    img.src = src;
  });
}

async function prepareInfographicJpegForGemini(
  img: HTMLImageElement
): Promise<{ base64: string; width: number; height: number }> {
  const natW = Math.max(1, img.naturalWidth || img.width);
  const natH = Math.max(1, img.naturalHeight || img.height);
  const maxDim = 1600;
  const scale = Math.min(1, maxDim / Math.max(natW, natH));
  const w = Math.max(1, Math.round(natW * scale));
  const h = Math.max(1, Math.round(natH * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
  const base64 = dataUrl.split(',')[1] || '';
  return { base64, width: w, height: h };
}

function buildDecomposerPrompt(): string {
  return `You are an expert STEM graphic decomposer. Analyze this educational infographic image and separate it into:
(A) ALL editable text blocks ("blocks")
(B) ALL distinct visual illustrations / icons / diagrams ("illustrations") so the user can move and rearrange each picture independently!

RULES FOR "blocks" (TEXT):
1. EXTRACT every text block sitting on a clean / flat / solid / lightly shaded background:
   - Main title & subtitle at top
   - Section headings, card titles & callout titles
   - Multi-line explanatory paragraphs & bullet descriptions (keep a paragraph together as ONE block if it shares the same font size/alignment; separate a bold heading from its body paragraph below)
   - Chemical equations & formulas on flat backgrounds (use clean Unicode subscripts/superscripts: H₂O, Ba²⁺, SO₄²⁻, Na⁺, Cl⁻, OH⁻, H⁺, CaSO₄, NaCl, →, ↓, ↑)
   - Table headers & cell labels on flat cells
2. DO NOT EXTRACT into "blocks" (leave untouched inside the illustrations!):
   - Tiny 1–4 character symbols embedded INSIDE 3D spheres, bubbles, droplets, atoms, ions, or colored bars (like little "H⁺", "OH⁻", "Na⁺", "Cl⁻", "pH 2", "7.4", "Mg", "Fe", "Zn" inside artwork)
   - Perspective-warped 3D labels painted onto angled 3D cube faces
   - Watermarks in corners (e.g. "NotebookLM") — DO NOT extract watermarks as text blocks
3. AUTO-FIX AI TYPOS: If the infographic has garbled Greek/Latin AI-generated text (e.g. "Αρμωνία" -> "Αμμωνία", "Κυτάλληλη θεροπεία" -> "Κατάλληλη θεραπεία", "Οξώ" -> "Οξύ", "Αντίδραση με κάαα" -> "Αντίδραση με οξέα", "φυσαλιδαερίου υδρογόνυ" -> "φυσαλίδες αερίου υδρογόνου"), output the CORRECTED natural Greek spelling!
4. TIGHT BOUNDING BOXES: bbox is [ymin, xmin, ymax, xmax] normalized 0..1000 (integers). Make each box TIGHT around the text glyphs without overlapping nearby callout lines or borders.

RULES FOR "illustrations" (SEPARATE MOVABLE PICTURES):
1. Look closely at whether the infographic has MULTIPLE distinct illustrations/icons/diagrams (e.g. 6 body-system panels with stomach, blood vessel, pH scale, skin, runner/muscle, mouth; OR separate icons like metal ingot, bridge, metal sheets, reactivity bar, beaker, tools, alloys).
2. If there are 2 to 16 distinct visual illustrations/diagrams, list EACH ONE with a tight [ymin, xmin, ymax, xmax] bbox covering the artwork itself (excluding the main text blocks outside it, and excluding outer rectangular card borders when possible).
3. If the entire infographic has ONE single unified central illustration (e.g. one big 3D cutaway cube with attached callout lines), return just 1 illustration covering that unified diagram.
4. Never overlap two illustrations unnecessarily, and skip tiny decorative corner watermarks.

Return ONLY valid JSON matching this exact structure (no markdown fences):
{
  "blocks": [
    {
      "text": "string",
      "bbox": [ymin, xmin, ymax, xmax],
      "role": "title",
      "align": "center",
      "bold": true,
      "color": "#111827",
      "lineCount": 1
    }
  ],
  "illustrations": [
    {
      "label": "Στομάχι",
      "bbox": [ymin, xmin, ymax, xmax]
    }
  ]
}`;
}

function parseDecomposerJson(raw: string): {
  blocks: DecomposedInfographicTextBlock[];
  illustrations: DecomposedInfographicIllustration[];
} {
  let cleaned = raw.trim();
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) cleaned = fenceMatch[1].trim();
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }
  const parsed = JSON.parse(cleaned);
  const rawBlocks: any[] = Array.isArray(parsed?.blocks) ? parsed.blocks : [];
  const rawIllusts: any[] = Array.isArray(parsed?.illustrations) ? parsed.illustrations : [];

  const blocks: DecomposedInfographicTextBlock[] = [];
  for (const b of rawBlocks) {
    const text = typeof b?.text === 'string' ? b.text.trim() : '';
    if (!text) continue;
    if (/^notebooklm$/i.test(text)) continue;
    const bb = b?.bbox;
    if (!Array.isArray(bb) || bb.length !== 4) continue;
    const ymin = Math.max(0, Math.min(995, Number(bb[0])));
    const xmin = Math.max(0, Math.min(995, Number(bb[1])));
    const ymax = Math.max(ymin + 4, Math.min(1000, Number(bb[2])));
    const xmax = Math.max(xmin + 6, Math.min(1000, Number(bb[3])));
    if (![ymin, xmin, ymax, xmax].every(Number.isFinite)) continue;
    if ((ymax - ymin) * (xmax - xmin) > 650_000) continue;

    const roleRaw = String(b?.role || 'body').toLowerCase();
    const role: DecomposedInfographicTextBlock['role'] =
      roleRaw === 'title' ||
      roleRaw === 'subtitle' ||
      roleRaw === 'heading' ||
      roleRaw === 'label' ||
      roleRaw === 'equation'
        ? (roleRaw as DecomposedInfographicTextBlock['role'])
        : 'body';
    const alignRaw = String(b?.align || 'left').toLowerCase();
    const align: 'left' | 'center' | 'right' =
      alignRaw === 'center' || alignRaw === 'right' ? alignRaw : 'left';
    const color =
      typeof b?.color === 'string' && /^#[0-9a-fA-F]{3,6}$/.test(b.color.trim())
        ? b.color.trim()
        : '#111827';
    const lineCount = Math.max(
      1,
      Math.min(12, Math.round(Number(b?.lineCount) || text.split('\n').length || 1))
    );

    blocks.push({
      text,
      bbox: [ymin, xmin, ymax, xmax],
      role,
      align,
      bold: Boolean(b?.bold || role === 'title' || role === 'heading'),
      color,
      lineCount,
    });
  }

  const illustrations: DecomposedInfographicIllustration[] = [];
  for (const ill of rawIllusts) {
    const bb = ill?.bbox;
    if (!Array.isArray(bb) || bb.length !== 4) continue;
    const ymin = Math.max(0, Math.min(990, Number(bb[0])));
    const xmin = Math.max(0, Math.min(990, Number(bb[1])));
    const ymax = Math.max(ymin + 16, Math.min(1000, Number(bb[2])));
    const xmax = Math.max(xmin + 16, Math.min(1000, Number(bb[3])));
    if (![ymin, xmin, ymax, xmax].every(Number.isFinite)) continue;
    const area = (ymax - ymin) * (xmax - xmin);
    if (area < 900) continue; // ignore tiny dust
    illustrations.push({
      label: typeof ill?.label === 'string' ? ill.label.trim() : 'Εικόνα',
      bbox: [ymin, xmin, ymax, xmax],
    });
  }

  return { blocks, illustrations };
}

function samplePerimeterBackgroundRgb(
  imgData: ImageData,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): { top: [number, number, number]; bottom: [number, number, number] } {
  const { width: W, height: H, data } = imgData;

  const collectEdgePixels = (coords: Array<[number, number]>): Array<[number, number, number, number]> => {
    const out: Array<[number, number, number, number]> = [];
    for (const [px, py] of coords) {
      if (px < 0 || py < 0 || px >= W || py >= H) continue;
      const idx = (py * W + px) * 4;
      const a = data[idx + 3];
      if (a < 40) continue;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      out.push([r, g, b, lum]);
    }
    return out;
  };

  const medianBgColor = (
    pixels: Array<[number, number, number, number]>,
    fallback: [number, number, number]
  ): [number, number, number] => {
    if (pixels.length === 0) return fallback;
    const sorted = [...pixels].sort((a, b) => a[3] - b[3]);
    const startIdx = Math.floor(sorted.length * 0.35);
    const bright = sorted.slice(startIdx);
    const rs = bright.map((p) => p[0]).sort((a, b) => a - b);
    const gs = bright.map((p) => p[1]).sort((a, b) => a - b);
    const bs = bright.map((p) => p[2]).sort((a, b) => a - b);
    const mid = Math.floor(bright.length / 2);
    return [rs[mid], gs[mid], bs[mid]];
  };

  const topCoords: Array<[number, number]> = [];
  const botCoords: Array<[number, number]> = [];
  const stepX = Math.max(1, Math.floor(rw / 32));
  for (let x = rx; x <= rx + rw; x += stepX) {
    topCoords.push([x, ry - 2], [x, ry - 4]);
    botCoords.push([x, ry + rh + 2], [x, ry + rh + 4]);
  }
  const sideCoords: Array<[number, number]> = [];
  const stepY = Math.max(1, Math.floor(rh / 16));
  for (let y = ry; y <= ry + rh; y += stepY) {
    sideCoords.push([rx - 2, y], [rx + rw + 2, y]);
  }

  const allPixels = collectEdgePixels([...topCoords, ...botCoords, ...sideCoords]);
  const overall = medianBgColor(allPixels, [255, 255, 255]);
  const topPx = collectEdgePixels(topCoords);
  const botPx = collectEdgePixels(botCoords);

  const top = topPx.length >= 4 ? medianBgColor(topPx, overall) : overall;
  const bottom = botPx.length >= 4 ? medianBgColor(botPx, overall) : overall;
  return { top, bottom };
}

/**
 * Erase all detected text blocks from the infographic onto a clean canvas
 * (using edge-sampled background gradients so colors stay seamless).
 */
function buildTextErasedCanvas(
  img: HTMLImageElement,
  blocks: DecomposedInfographicTextBlock[]
): HTMLCanvasElement {
  const natW = Math.max(1, img.naturalWidth || img.width);
  const natH = Math.max(1, img.naturalHeight || img.height);
  const maxDim = 1800;
  const scale = Math.min(1, maxDim / Math.max(natW, natH));
  const w = Math.max(1, Math.round(natW * scale));
  const h = Math.max(1, Math.round(natH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.drawImage(img, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);

  for (const blk of blocks) {
    const [ymin, xmin, ymax, xmax] = blk.bbox;
    const padX = Math.max(2, Math.round(w * 0.0025));
    const padY = Math.max(2, Math.round(h * 0.0025));
    const rx = Math.max(0, Math.floor((xmin / 1000) * w) - padX);
    const ry = Math.max(0, Math.floor((ymin / 1000) * h) - padY);
    const rx2 = Math.min(w, Math.ceil((xmax / 1000) * w) + padX);
    const ry2 = Math.min(h, Math.ceil((ymax / 1000) * h) + padY);
    const rw = rx2 - rx;
    const rh = ry2 - ry;
    if (rw < 4 || rh < 4) continue;

    const { top, bottom } = samplePerimeterBackgroundRgb(imgData, rx, ry, rw, rh);
    const grad = ctx.createLinearGradient(0, ry, 0, ry + rh);
    grad.addColorStop(0, `rgb(${top[0]},${top[1]},${top[2]})`);
    grad.addColorStop(1, `rgb(${bottom[0]},${bottom[1]},${bottom[2]})`);

    ctx.save();
    ctx.fillStyle = grad;
    const radius = Math.min(4, rw * 0.15, rh * 0.15);
    ctx.beginPath();
    ctx.roundRect(rx, ry, rw, rh, radius);
    ctx.fill();
    ctx.restore();
  }

  return canvas;
}

/**
 * Flood-fill transparent background removal starting from all 4 edges of a canvas
 * (with smooth anti-aliased edge feathering + auto-trim of empty transparent margins).
 * Preserves white highlights/teeth/crystals inside closed outlines!
 */
function makeCropTransparentAndTrim(
  sourceCanvas: HTMLCanvasElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number
): {
  dataUrl: string;
  trimX: number;
  trimY: number;
  trimW: number;
  trimH: number;
} | null {
  const cw = Math.max(2, Math.round(sw));
  const ch = Math.max(2, Math.round(sh));
  const crop = document.createElement('canvas');
  crop.width = cw;
  crop.height = ch;
  const ctx = crop.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, cw, ch);

  const imgData = ctx.getImageData(0, 0, cw, ch);
  const d = imgData.data;

  // Estimate border background color from the brighter pixels along all 4 edges
  const borderSamples: Array<[number, number, number, number]> = [];
  const stepX = Math.max(1, Math.floor(cw / 40));
  const stepY = Math.max(1, Math.floor(ch / 40));
  const pushPx = (x: number, y: number) => {
    const idx = (y * cw + x) * 4;
    if (d[idx + 3] < 40) return;
    const r = d[idx];
    const g = d[idx + 1];
    const b = d[idx + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    borderSamples.push([r, g, b, lum]);
  };
  for (let x = 0; x < cw; x += stepX) {
    pushPx(x, 0);
    pushPx(x, ch - 1);
  }
  for (let y = 0; y < ch; y += stepY) {
    pushPx(0, y);
    pushPx(cw - 1, y);
  }

  if (borderSamples.length > 0) {
    borderSamples.sort((a, b) => a[3] - b[3]);
    const bright = borderSamples.slice(Math.floor(borderSamples.length * 0.4));
    const mid = Math.floor(bright.length / 2);
    const bgR = bright[mid][0];
    const bgG = bright[mid][1];
    const bgB = bright[mid][2];
    const bgLum = bright[mid][3];

    // Only flood-remove if the border is a light infographic background (lum >= 180)
    if (bgLum >= 180) {
      const total = cw * ch;
      const visited = new Uint8Array(total);
      const queue = new Int32Array(total);
      let qHead = 0;
      let qTail = 0;
      const hardTol = 34;
      const softTol = 54;

      const isNearBg = (pIdx: number): number => {
        const i4 = pIdx * 4;
        if (d[i4 + 3] < 20) return 0;
        const dr = d[i4] - bgR;
        const dg = d[i4 + 1] - bgG;
        const db = d[i4 + 2] - bgB;
        return Math.sqrt(dr * dr + dg * dg + db * db);
      };

      const seedPixel = (x: number, y: number) => {
        const pIdx = y * cw + x;
        if (visited[pIdx]) return;
        const dist = isNearBg(pIdx);
        if (dist <= hardTol) {
          visited[pIdx] = 1;
          queue[qTail++] = pIdx;
        }
      };

      for (let x = 0; x < cw; x++) {
        seedPixel(x, 0);
        seedPixel(x, ch - 1);
      }
      for (let y = 0; y < ch; y++) {
        seedPixel(0, y);
        seedPixel(cw - 1, y);
      }

      while (qHead < qTail) {
        const cur = queue[qHead++];
        const i4 = cur * 4;
        d[i4 + 3] = 0;
        const x = cur % cw;
        const y = (cur - x) / cw;

        const neighbors = [
          x > 0 ? cur - 1 : -1,
          x < cw - 1 ? cur + 1 : -1,
          y > 0 ? cur - cw : -1,
          y < ch - 1 ? cur + cw : -1,
        ];
        for (const nb of neighbors) {
          if (nb < 0 || visited[nb]) continue;
          const dist = isNearBg(nb);
          if (dist <= hardTol) {
            visited[nb] = 1;
            queue[qTail++] = nb;
          } else if (dist <= softTol) {
            // Smooth 1px anti-aliased edge feathering
            visited[nb] = 1;
            const t = (dist - hardTol) / (softTol - hardTol);
            d[nb * 4 + 3] = Math.round(d[nb * 4 + 3] * t);
          }
        }
      }
      ctx.putImageData(imgData, 0, 0);
    }
  }

  // Auto-trim transparent outer margins so each sub-image has a crisp tight selection box!
  let minX = cw;
  let minY = ch;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      if (d[(y * cw + x) * 4 + 3] > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return null;

  const pad = 2;
  const tx = Math.max(0, minX - pad);
  const ty = Math.max(0, minY - pad);
  const tw = Math.min(cw - tx, maxX - minX + 1 + pad * 2);
  const th = Math.min(ch - ty, maxY - minY + 1 + pad * 2);
  if (tw < 8 || th < 8) return null;

  const trimmed = document.createElement('canvas');
  trimmed.width = tw;
  trimmed.height = th;
  const tCtx = trimmed.getContext('2d');
  if (!tCtx) return null;
  tCtx.drawImage(crop, tx, ty, tw, th, 0, 0, tw, th);

  return {
    dataUrl: trimmed.toDataURL('image/png'),
    trimX: tx,
    trimY: ty,
    trimW: tw,
    trimH: th,
  };
}

function buildImagesFromDecomposedCanvas(
  erasedCanvas: HTMLCanvasElement,
  baseImgObj: ImageObject,
  illustrations: DecomposedInfographicIllustration[]
): ImageObject[] {
  const cw = erasedCanvas.width;
  const ch = erasedCanvas.height;
  const now = Date.now();
  const baseZ = baseImgObj.zOrder ?? 1;

  // Use multi-illustration crops whenever Gemini found >= 2 distinct illustrations, or 1 clean central crop
  const targetRegions: DecomposedInfographicIllustration[] =
    illustrations.length >= 1
      ? illustrations
      : [{ label: 'Infographic', bbox: [0, 0, 1000, 1000] }];

  const outImages: ImageObject[] = [];
  for (let i = 0; i < targetRegions.length; i++) {
    const [ymin, xmin, ymax, xmax] = targetRegions[i].bbox;
    const padX = Math.round(cw * 0.004);
    const padY = Math.round(ch * 0.004);
    const sx = Math.max(0, Math.floor((xmin / 1000) * cw) - padX);
    const sy = Math.max(0, Math.floor((ymin / 1000) * ch) - padY);
    const sx2 = Math.min(cw, Math.ceil((xmax / 1000) * cw) + padX);
    const sy2 = Math.min(ch, Math.ceil((ymax / 1000) * ch) + padY);
    const sw = sx2 - sx;
    const sh = sy2 - sy;
    if (sw < 16 || sh < 16) continue;

    const cropped = makeCropTransparentAndTrim(erasedCanvas, sx, sy, sw, sh);
    if (!cropped) continue;

    const finalCanvasX = sx + cropped.trimX;
    const finalCanvasY = sy + cropped.trimY;
    const dispX = baseImgObj.x + (finalCanvasX / cw) * baseImgObj.width;
    const dispY = baseImgObj.y + (finalCanvasY / ch) * baseImgObj.height;
    const dispW = (cropped.trimW / cw) * baseImgObj.width;
    const dispH = (cropped.trimH / ch) * baseImgObj.height;

    outImages.push({
      id:
        i === 0 && targetRegions.length === 1
          ? baseImgObj.id
          : `img-info-${now}-${i}-${Math.random().toString(36).slice(2, 5)}`,
      x: Math.round(dispX),
      y: Math.round(dispY),
      width: Math.max(16, Math.round(dispW)),
      height: Math.max(16, Math.round(dispH)),
      naturalWidth: cropped.trimW,
      naturalHeight: cropped.trimH,
      dataUrl: cropped.dataUrl,
      originalDataUrl:
        targetRegions.length === 1
          ? baseImgObj.originalDataUrl || baseImgObj.dataUrl
          : cropped.dataUrl,
      transparentBg: true,
      layerId: baseImgObj.layerId,
      zOrder: baseZ + i,
    });
  }

  // Fallback if all crops were empty: return full transparent trimmed infographic
  if (outImages.length === 0) {
    const full = makeCropTransparentAndTrim(erasedCanvas, 0, 0, cw, ch);
    if (full) {
      outImages.push({
        ...baseImgObj,
        x: Math.round(baseImgObj.x + (full.trimX / cw) * baseImgObj.width),
        y: Math.round(baseImgObj.y + (full.trimY / ch) * baseImgObj.height),
        width: Math.max(24, Math.round((full.trimW / cw) * baseImgObj.width)),
        height: Math.max(24, Math.round((full.trimH / ch) * baseImgObj.height)),
        naturalWidth: full.trimW,
        naturalHeight: full.trimH,
        dataUrl: full.dataUrl,
        originalDataUrl: baseImgObj.originalDataUrl || baseImgObj.dataUrl,
        transparentBg: true,
      });
    } else {
      outImages.push({
        ...baseImgObj,
        dataUrl: erasedCanvas.toDataURL('image/png'),
      });
    }
  }

  return outImages;
}

function buildTextObjectsFromBlocks(
  blocks: DecomposedInfographicTextBlock[],
  baseImgObj: ImageObject,
  startZ: number
): TextObject[] {
  const now = Date.now();
  return blocks.map((blk, idx) => {
    const [ymin, xmin, ymax, xmax] = blk.bbox;
    const boxX = baseImgObj.x + (xmin / 1000) * baseImgObj.width;
    const boxY = baseImgObj.y + (ymin / 1000) * baseImgObj.height;
    const boxW = Math.max(36, ((xmax - xmin) / 1000) * baseImgObj.width);
    const boxH = Math.max(12, ((ymax - ymin) / 1000) * baseImgObj.height);

    const rawLineH = boxH / Math.max(1, blk.lineCount);
    const scaleFactor = blk.role === 'title' ? 0.78 : blk.role === 'heading' ? 0.74 : 0.72;
    const fontSize = Math.max(10, Math.min(44, Math.round(rawLineH * scaleFactor)));

    return {
      id: `txt-info-${now}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      x: Math.round(boxX),
      y: Math.round(boxY),
      text: blk.text,
      color: blk.color,
      fontSize,
      bold: blk.bold,
      fontFamily: 'akrivi',
      textAlign: blk.align,
      maxWidth: Math.round(boxW * 1.08),
      layerId: baseImgObj.layerId,
      zOrder: startZ + idx,
    };
  });
}

/**
 * Converts any ready-made infographic ImageObject on the canvas into:
 * 1. Transparent, cleanly cropped movable ImageObjects (split into sub-illustrations when multi-panel!)
 * 2. Real, editable ExplainBoards TextObjects placed at the exact original coordinates (with Greek typo auto-fix).
 */
export async function decomposeInfographicImage(
  imgObj: ImageObject,
  onProgress?: (msg: string) => void
): Promise<DecomposeInfographicResult> {
  onProgress?.('🖼️ Προετοιμασία εικόνας infographic...');
  const srcUrl = imgObj.originalDataUrl || imgObj.dataUrl;
  const htmlImg = await loadHtmlImage(srcUrl);
  const { base64 } = await prepareInfographicJpegForGemini(htmlImg);

  const prompt = buildDecomposerPrompt();
  const opId = beginLogicalGeminiOperation('infographic_decompose');

  let rawText: string | null = null;
  let modelUsed = '';
  let lastError = '';

  try {
    for (const model of DECOMPOSE_MODELS) {
      onProgress?.(`✨ Ανάλυση εικόνων & κειμένων (${model.replace('gemini-', 'Gemini ')})...`);
      const isLite = isFlashLiteModel(model);
      const isStrong =
        model.includes('hydrogen') ||
        model.includes('3.8-flash') ||
        model.includes('3.6-flash') ||
        model.includes('3-flash');

      const generationConfig: Record<string, any> = {
        temperature: 0.1,
        responseMimeType: 'application/json',
        maxOutputTokens: 8192,
      };
      if (isStrong) {
        generationConfig.mediaResolution = 'MEDIA_RESOLUTION_HIGH';
      }
      if (!isLite && model.includes('2.5')) {
        generationConfig.thinkingConfig = { thinkingBudget: 2048 };
      }

      const res = await callGeminiViaCloudProxy({
        model,
        feature: 'infographic_decompose',
        operationId: opId,
        timeoutMs: 65_000,
        contents: [
          {
            role: 'user',
            parts: [
              { text: prompt },
              {
                inline_data: {
                  mime_type: 'image/jpeg',
                  data: base64,
                },
              },
            ],
          },
        ],
        generationConfig,
      });

      if (res.ok && res.rawText) {
        rawText = res.rawText;
        modelUsed = model;
        break;
      }
      lastError = `HTTP ${res.status}`;
      if (res.status === 401 || res.status === 403) break;
    }
  } finally {
    finishLogicalGeminiOperation();
  }

  if (!rawText) {
    throw new Error(`Αδυναμία ανάλυσης infographic (${lastError || 'δοκίμασε ξανά'}).`);
  }

  const { blocks, illustrations } = parseDecomposerJson(rawText);
  if (blocks.length === 0 && illustrations.length === 0) {
    throw new Error('Δεν εντοπίστηκαν εξωτερικά κείμενα για αποσυναρμολόγηση σε αυτή την εικόνα.');
  }

  onProgress?.(
    `✂️ Διαχωρισμός ${Math.max(1, illustrations.length)} διάφανων εικόνων & ${blocks.length} κειμένων...`
  );
  const erasedCanvas = buildTextErasedCanvas(htmlImg, blocks);
  const images = buildImagesFromDecomposedCanvas(erasedCanvas, imgObj, illustrations);
  const texts = buildTextObjectsFromBlocks(
    blocks,
    imgObj,
    (imgObj.zOrder ?? 1) + images.length + 1
  );

  return {
    images,
    texts,
    modelUsed,
    blockCount: texts.length,
    illustrationCount: images.length,
  };
}

/**
 * Extract digital text blocks directly from a PDF page via pdfjs textContent (0 AI calls!).
 */
async function extractDigitalPdfInfographicBlocks(
  pdfPage: any,
  viewport: { width: number; height: number; transform: number[] }
): Promise<DecomposedInfographicTextBlock[]> {
  const textContent = await pdfPage.getTextContent();
  const rawItems: Array<{
    str: string;
    x: number;
    y: number;
    w: number;
    h: number;
  }> = [];

  const W = Math.max(1, viewport.width);
  const H = Math.max(1, viewport.height);

  for (const item of textContent?.items || []) {
    const str = typeof item?.str === 'string' ? item.str.trim() : '';
    if (!str) continue;
    const tx = item.transform;
    if (!Array.isArray(tx) || tx.length < 6) continue;
    const vt = viewport.transform;
    const vx = vt[0] * tx[4] + vt[2] * tx[5] + vt[4];
    const vy = vt[1] * tx[4] + vt[3] * tx[5] + vt[5];
    const fontH = Math.max(8, Math.hypot(tx[2], tx[3]) * Math.abs(vt[3]));
    const itemW = Math.max(4, (item.width || str.length * fontH * 0.5) * Math.abs(vt[0]));
    if (str.length <= 3 && fontH < H * 0.016) continue;
    rawItems.push({
      str,
      x: vx,
      y: vy - fontH * 0.88,
      w: itemW,
      h: fontH * 1.12,
    });
  }

  if (rawItems.length < 4) return [];

  rawItems.sort((a, b) => (Math.abs(a.y - b.y) > Math.min(a.h, b.h) * 0.45 ? a.y - b.y : a.x - b.x));

  const lines: Array<{ text: string; x1: number; y1: number; x2: number; y2: number; h: number }> = [];
  for (const it of rawItems) {
    const prev = lines[lines.length - 1];
    if (
      prev &&
      Math.abs(it.y - prev.y1) <= Math.min(prev.h, it.h) * 0.48 &&
      it.x >= prev.x2 - 4 &&
      it.x - prev.x2 <= Math.max(prev.h * 2.2, 24)
    ) {
      prev.text = `${prev.text} ${it.str}`.replace(/\s+/g, ' ').trim();
      prev.x2 = Math.max(prev.x2, it.x + it.w);
      prev.y1 = Math.min(prev.y1, it.y);
      prev.y2 = Math.max(prev.y2, it.y + it.h);
      prev.h = Math.max(prev.h, it.h);
    } else {
      lines.push({
        text: it.str,
        x1: it.x,
        y1: it.y,
        x2: it.x + it.w,
        y2: it.y + it.h,
        h: it.h,
      });
    }
  }

  const blocks: DecomposedInfographicTextBlock[] = [];
  const used = new Set<number>();
  for (let i = 0; i < lines.length; i++) {
    if (used.has(i)) continue;
    used.add(i);
    const cur = { ...lines[i], lineCount: 1 };
    for (let j = i + 1; j < lines.length; j++) {
      if (used.has(j)) continue;
      const nxt = lines[j];
      const vGap = nxt.y1 - cur.y2;
      if (vGap < -cur.h * 0.25 || vGap > cur.h * 0.85) continue;
      const sameFontH = Math.abs(nxt.h - cur.h) <= cur.h * 0.22;
      const alignedLeft = Math.abs(nxt.x1 - cur.x1) <= cur.h * 1.4;
      const alignedCenter = Math.abs((nxt.x1 + nxt.x2) * 0.5 - (cur.x1 + cur.x2) * 0.5) <= cur.h * 1.6;
      if (sameFontH && (alignedLeft || alignedCenter)) {
        used.add(j);
        cur.text = `${cur.text}\n${nxt.text}`;
        cur.x1 = Math.min(cur.x1, nxt.x1);
        cur.x2 = Math.max(cur.x2, nxt.x2);
        cur.y2 = Math.max(cur.y2, nxt.y2);
        cur.lineCount += 1;
      }
    }

    const ymin = Math.max(0, Math.min(995, Math.round((cur.y1 / H) * 1000)));
    const xmin = Math.max(0, Math.min(995, Math.round((cur.x1 / W) * 1000)));
    const ymax = Math.max(ymin + 5, Math.min(1000, Math.round((cur.y2 / H) * 1000)));
    const xmax = Math.max(xmin + 8, Math.min(1000, Math.round((cur.x2 / W) * 1000)));
    const isTitle = cur.h >= H * 0.032 && ymin < 180;
    const isHeading = !isTitle && cur.h >= H * 0.021;
    const isCentered = Math.abs((xmin + xmax) * 0.5 - 500) < 90 && xmax - xmin > 220;

    blocks.push({
      text: cur.text,
      bbox: [ymin, xmin, ymax, xmax],
      role: isTitle ? 'title' : isHeading ? 'heading' : 'body',
      align: isCentered ? 'center' : 'left',
      bold: isTitle || isHeading,
      color: '#111827',
      lineCount: cur.lineCount,
    });
  }

  return blocks;
}

/**
 * Imports a ready-made Infographic file (`.pdf` or image `.png`/`.jpg`/`.webp`),
 * auto-detects Landscape vs Portrait orientation for the page, extracts editable text
 * (0 AI calls on digital PDFs, or 1 Gemini Vision call on image/scanned infographics),
 * splits distinct sub-illustrations into separate movable transparent PNGs, and returns
 * the ready-to-insert ImageObjects + TextObjects.
 */
export async function decomposeInfographicFile(
  file: File,
  currentOrientation: 'portrait' | 'landscape',
  layerId: string,
  baseZ: number,
  onProgress?: (msg: string) => void
): Promise<DecomposeInfographicFileResult> {
  const lower = file.name.toLowerCase();
  const isPdf = lower.endsWith('.pdf') || file.type === 'application/pdf';

  let rawDataUrl = '';
  let natW = 1200;
  let natH = 800;
  let digitalPdfBlocks: DecomposedInfographicTextBlock[] = [];

  if (isPdf) {
    onProgress?.('📄 Ανάγνωση PDF Infographic...');
    const pdfjsLib = await import('pdfjs-dist');
    if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
        'pdfjs-dist/build/pdf.worker.min.mjs',
        import.meta.url
      ).toString();
    }
    const buf = await file.arrayBuffer();
    const pdfDoc = await pdfjsLib.getDocument({ data: buf }).promise;
    const page1 = await pdfDoc.getPage(1);
    const baseVp = page1.getViewport({ scale: 1 });
    const renderScale = Math.min(2.4, Math.max(1.2, 1600 / Math.max(1, baseVp.width, baseVp.height)));
    const vp = page1.getViewport({ scale: renderScale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(vp.width));
    canvas.height = Math.max(1, Math.round(vp.height));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page1.render({ canvasContext: ctx, viewport: vp }).promise;

    natW = canvas.width;
    natH = canvas.height;
    rawDataUrl = canvas.toDataURL('image/jpeg', 0.92);

    try {
      digitalPdfBlocks = await extractDigitalPdfInfographicBlocks(page1, vp);
    } catch {
      digitalPdfBlocks = [];
    }
    await pdfDoc.destroy();
  } else {
    onProgress?.('🖼️ Φόρτωση εικόνας Infographic...');
    rawDataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () =>
        typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Αδυναμία ανάγνωσης αρχείου.'));
      reader.onerror = () => reject(new Error('Αδυναμία ανάγνωσης αρχείου.'));
      reader.readAsDataURL(file);
    });
    const probeImg = await loadHtmlImage(rawDataUrl);
    natW = Math.max(1, probeImg.naturalWidth || probeImg.width);
    natH = Math.max(1, probeImg.naturalHeight || probeImg.height);
  }

  // Auto-detect Landscape vs Portrait orientation so the infographic fills the page naturally!
  const desiredOrientation: 'landscape' | 'portrait' =
    natW > natH * 1.12 ? 'landscape' : natH > natW * 1.12 ? 'portrait' : currentOrientation;
  const targetPageW = desiredOrientation === 'landscape' ? A4_LONG_PX : A4_SHORT_PX;
  const targetPageH = desiredOrientation === 'landscape' ? A4_SHORT_PX : A4_LONG_PX;

  const padX = 28;
  const padY = 28;
  const maxW = Math.max(240, targetPageW - padX * 2);
  const maxH = Math.max(240, targetPageH - padY * 2);
  const fitScale = Math.min(maxW / natW, maxH / natH, 1.5);
  const dispW = Math.round(natW * fitScale);
  const dispH = Math.round(natH * fitScale);
  const posX = Math.round((targetPageW - dispW) * 0.5);
  const posY = Math.round((targetPageH - dispH) * 0.5);

  const now = Date.now();
  const baseImgObj: ImageObject = {
    id: `img-info-${now}-${Math.random().toString(36).slice(2, 6)}`,
    x: posX,
    y: posY,
    width: dispW,
    height: dispH,
    naturalWidth: natW,
    naturalHeight: natH,
    dataUrl: rawDataUrl,
    originalDataUrl: rawDataUrl,
    layerId,
    zOrder: baseZ,
  };

  // Fast 0-AI path for digital PDFs with real selectable text layer!
  if (digitalPdfBlocks.length >= 4) {
    onProgress?.(`⚡ Ψηφιακό PDF (${digitalPdfBlocks.length} κείμενα — χωρίς AI!)...`);
    const htmlImg = await loadHtmlImage(rawDataUrl);
    const erasedCanvas = buildTextErasedCanvas(htmlImg, digitalPdfBlocks);
    const images = buildImagesFromDecomposedCanvas(erasedCanvas, baseImgObj, []);
    const texts = buildTextObjectsFromBlocks(
      digitalPdfBlocks,
      baseImgObj,
      baseZ + images.length + 1
    );
    return {
      images,
      texts,
      desiredOrientation,
      usedAi: false,
      blockCount: texts.length,
      illustrationCount: images.length,
    };
  }

  // Image or scanned/raster PDF -> Gemini Vision decomposer (splits sub-illustrations + transparent PNGs + editable texts!)
  const aiRes = await decomposeInfographicImage(baseImgObj, onProgress);
  return {
    images: aiRes.images,
    texts: aiRes.texts,
    desiredOrientation,
    usedAi: true,
    blockCount: aiRes.blockCount,
    illustrationCount: aiRes.illustrationCount,
  };
}
