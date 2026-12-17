import {
  A4_LONG_PX,
  A4_SHORT_PX,
  type ImageObject,
  type StrokeObject,
  type TextObject,
} from '../../types/note';
import {
  beginLogicalGeminiOperation,
  callGeminiViaCloudProxy,
  finishLogicalGeminiOperation,
  readStoredUserByokGeminiKey,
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

export interface DecomposedInfographicCard {
  /** Normalized bounding box [ymin, xmin, ymax, xmax] in 0..1000 */
  bbox: [number, number, number, number];
  fillColor: string;
  strokeColor: string;
  /** Optional colored top header strip inside the card (0.12..0.35 of card height) */
  headerRatio?: number;
  headerFillColor?: string;
}

export interface DecomposedInfographicDivider {
  /** Normalized line endpoints [y1, x1, y2, x2] in 0..1000 */
  line: [number, number, number, number];
  color: string;
}

export interface DecomposeInfographicResult {
  strokes: StrokeObject[];
  images: ImageObject[];
  texts: TextObject[];
  modelUsed: string;
  blockCount: number;
  illustrationCount: number;
  cardCount: number;
}

export interface DecomposeInfographicFileResult {
  strokes: StrokeObject[];
  images: ImageObject[];
  texts: TextObject[];
  desiredOrientation: 'landscape' | 'portrait';
  inferredTitle: string;
  usedAi: boolean;
  blockCount: number;
  illustrationCount: number;
  cardCount: number;
}

const DECOMPOSE_TIMEOUT_MS = 120_000;

const DECOMPOSE_MODELS = [
  'gemini-4-hydrogen',
  'gemini-3.8-flash',
  'gemini-3.6-flash',
  'gemini-3-flash-preview',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite-preview',
  'gemini-2.5-flash',
];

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
  // 2048px keeps small chemical subscripts/superscripts & fine card borders crisp for Gemini Vision
  const maxDim = 2048;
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
  const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
  const base64 = dataUrl.split(',')[1] || '';
  return { base64, width: w, height: h };
}

function buildDecomposerGenerationConfig(model: string): Record<string, unknown> {
  const isLite = model.includes('lite');
  const base: Record<string, unknown> = {
    temperature: 0.1,
    responseMimeType: 'application/json',
    maxOutputTokens: 24576,
  };
  if (!isLite) {
    base.mediaResolution = 'MEDIA_RESOLUTION_HIGH';
  }
  if (model.startsWith('gemini-4')) {
    return { ...base, thinkingConfig: { thinkingLevel: 'medium' } };
  }
  if (isLite) {
    return base;
  }
  return { ...base, thinkingConfig: { thinkingBudget: 4096 } };
}

function buildDecomposerPrompt(): string {
  return `You are a master STEM visual document decomposer. Deconstruct this educational infographic into 4 clean, independent editable layers so a teacher can freely edit every text, move every illustration, and rearrange cards on a digital whiteboard:

1. "cards": Structured rectangular / rounded-rectangle panel containers or colored feature boxes that visually group sections (e.g. 6 body-system cards, 3 alloy comparison cards at the bottom, or 3 colored pH cards on the right).
   - Return tight [ymin, xmin, ymax, xmax] (0..1000), "fillColor" (hex of the card's interior background, e.g. "#eaf3f7", "#fef08a"), "strokeColor" (hex of the card border, e.g. "#334155").
   - If the card has a distinct colored top title banner strip (e.g. dark teal/brown/olive header bar at the top of an alloy card), set "headerRatio" (0.12..0.32) and "headerFillColor" (hex).
   - Do NOT create a card for the entire page background itself.

2. "dividers": Straight vertical or horizontal section separator lines between columns/sections (NOT leader/callout pointers attached to a 3D diagram).
   - Return "line": [y1, x1, y2, x2] (0..1000) and "color" (hex).

3. "blocks" (ALL EDITABLE TEXTS):
   - EXTRACT every text block sitting on the page background, inside cards, inside card headers, or in flat tables:
     * Main title & subtitle
     * Section headings, stage banners & card titles
     * Multi-line explanatory paragraphs & bullet points (keep lines of the SAME paragraph together as ONE block separated by "\\n" matching the visual line breaks in the image! Separate a bold heading from its body paragraph below into TWO distinct blocks!)
     * Chemical equations & formulas on flat backgrounds using clean Unicode subscripts/superscripts: H₂O, Ba²⁺, SO₄²⁻, Na⁺, Cl⁻, OH⁻, H⁺, CaSO₄, NaNO₃, KCl, NaCl, →, ↓, ↑
     * Labels under/beside icons (e.g. "Εποχή του Χαλκού", "Ψευδάργυρος", "Χαλκός", "Σίδηρος")
   - DO NOT EXTRACT into "blocks" (keep untouched as part of the artwork!):
     * Tiny 1–4 character symbols drawn INSIDE 3D spheres, bubbles, atoms, circles, gauges, or colored scale bars (e.g. "H⁺", "OH⁻", "Na⁺", "Cl⁻", "Fe", "Cu", "Sn", "Zn", "Mg", "pH 2", "7,4" inside circles/bars/stomach)
     * Perspective-tilted 3D text painted onto isometric 3D cube walls
     * Corner watermarks like "NotebookLM" (skip watermarks completely!)
   - MANDATORY GREEK & STEM TYPO CORRECTION: AI-generated infographics frequently contain garbled pseudo-Greek letters. Carefully fix ALL typos into accurate, natural Greek & Chemistry (e.g. "Αρμωνία"->"Αμμωνία", "Κυτάλληλη θεροπεία: Ξίδι (Οξώ)"->"Κατάλληλη θεραπεία: Ξίδι (Οξύ)", "Οξυνη Ασπίδα"->"Όξινη Ασπίδα", "Αντίδραση με κάαα"->"Αντίδραση με Οξέα", "φυσαλιδαερίου υδρογόνυ"->"φυσαλίδες αερίου υδρογόνου", "οργυρόλευκο"->"αργυρόλευκο", "οπάσουν"->"σπάσουν", "Ζίδηρος"->"Σίδηρος", "Κακσίτερος"->"Κασσίτερος", "Χρήσκιε"->"Χρήσεις", "άμγανα"->"όργανα").
   - TIGHT ACCURATE BBOX: [ymin, xmin, ymax, xmax] in 0..1000 strictly around the actual text glyphs (including Greek accents & descenders). When a text label sits next to a callout leader line with a small endpoint circle/dot (e.g. "───○ Ανάμειξη"), start the text bbox AFTER the "○" circle so the "───○" pointer stays crisp and intact on the diagram!
   - Accurate "color" (hex — e.g. "#ffffff" if white text on a dark card header, "#111827" or "#1e3a5f" on light backgrounds!), "bold", "align" ("left" | "center" | "right"), "role" ("title" | "subtitle" | "heading" | "body" | "label" | "equation"), and exact visual "lineCount".

4. "illustrations" (SEPARATE MOVABLE TRANSPARENT PICTURES):
   - Identify EVERY distinct visual illustration, diagram, or icon group separated by background space so each one becomes its own independently movable transparent PNG!
   - Examples: in a 6-card infographic, extract each visual inside each card separately (e.g. stomach, water drop, blood vessel, pH balance scale, cells & ions, skin block, bacteria cluster, runner with muscle zoom, open mouth, sugar/bacteria). In a multi-column infographic, extract each icon/diagram separately (e.g. neoclassical emblem, cube icon, hammer, metal ingot, bridge, rolled sheets, flask icon, reactivity arrow bar, ion-beakers diagram, Zn->Cu reaction diagram, H₂ beaker, gears, pickaxe, alloy lattices, bronze tools, iron tools, alloy mini-icons).
   - If the infographic has ONE large interconnected central 3D illustration with callout leader lines & endpoint circles ("───○"), return 1 illustration bbox covering that central artwork TOGETHER WITH its attached "───○" callout lines (stopping right before the external text glyphs).
   - CRITICAL: Each illustration bbox MUST hug ONLY the illustration artwork itself — keep it INSIDE any surrounding card border (do NOT include the card's outer rectangular frame or the external text paragraphs, and skip "NotebookLM" watermarks).

Return ONLY raw valid JSON matching this schema:
{
  "cards": [
    { "bbox": [ymin, xmin, ymax, xmax], "fillColor": "#edf5f8", "strokeColor": "#334155", "headerRatio": 0, "headerFillColor": "" }
  ],
  "dividers": [
    { "line": [y1, x1, y2, x2], "color": "#cbd5e1" }
  ],
  "blocks": [
    { "text": "string", "bbox": [ymin, xmin, ymax, xmax], "role": "title", "align": "center", "bold": true, "color": "#111827", "lineCount": 1 }
  ],
  "illustrations": [
    { "label": "Στομάχι", "bbox": [ymin, xmin, ymax, xmax] }
  ]
}`;
}

function cleanHexColor(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const s = raw.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(s)) {
    return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`.toLowerCase();
  }
  return fallback;
}

function parseHexToRgb(hex: string): [number, number, number] {
  const c = cleanHexColor(hex, '#111827');
  return [
    parseInt(c.slice(1, 3), 16),
    parseInt(c.slice(3, 5), 16),
    parseInt(c.slice(5, 7), 16),
  ];
}

function boxIoU(a: [number, number, number, number], b: [number, number, number, number]): number {
  const iy0 = Math.max(a[0], b[0]);
  const ix0 = Math.max(a[1], b[1]);
  const iy1 = Math.min(a[2], b[2]);
  const ix1 = Math.min(a[3], b[3]);
  if (iy1 <= iy0 || ix1 <= ix0) return 0;
  const inter = (iy1 - iy0) * (ix1 - ix0);
  const areaA = Math.max(1, (a[2] - a[0]) * (a[3] - a[1]));
  const areaB = Math.max(1, (b[2] - b[0]) * (b[3] - b[1]));
  return inter / Math.min(areaA, areaB);
}

function polishChemicalAndGreekText(raw: string): string {
  return raw
    .replace(/\s*->\s*/g, ' → ')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function parseDecomposerJson(raw: string): {
  cards: DecomposedInfographicCard[];
  dividers: DecomposedInfographicDivider[];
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
  const rawCards: any[] = Array.isArray(parsed?.cards) ? parsed.cards : [];
  const rawDividers: any[] = Array.isArray(parsed?.dividers) ? parsed.dividers : [];
  const rawBlocks: any[] = Array.isArray(parsed?.blocks) ? parsed.blocks : [];
  const rawIllusts: any[] = Array.isArray(parsed?.illustrations) ? parsed.illustrations : [];

  const cards: DecomposedInfographicCard[] = [];
  for (const c of rawCards) {
    const bb = c?.bbox;
    if (!Array.isArray(bb) || bb.length !== 4) continue;
    const ymin = Math.max(0, Math.min(980, Number(bb[0])));
    const xmin = Math.max(0, Math.min(980, Number(bb[1])));
    const ymax = Math.max(ymin + 30, Math.min(1000, Number(bb[2])));
    const xmax = Math.max(xmin + 40, Math.min(1000, Number(bb[3])));
    if (![ymin, xmin, ymax, xmax].every(Number.isFinite)) continue;
    const area = (ymax - ymin) * (xmax - xmin);
    // Reject full-page background frames (> 82% of total page) or tiny flecks
    if (area > 820_000 || area < 4_000) continue;
    const bbox: [number, number, number, number] = [ymin, xmin, ymax, xmax];
    if (cards.some((prev) => boxIoU(prev.bbox, bbox) > 0.78)) continue;

    const headerRatioRaw = Number(c?.headerRatio) || 0;
    const headerRatio =
      headerRatioRaw >= 0.08 && headerRatioRaw <= 0.42 ? headerRatioRaw : undefined;
    const headerFillColor =
      headerRatio && typeof c?.headerFillColor === 'string' && c.headerFillColor.trim()
        ? cleanHexColor(c.headerFillColor, '#2c6e8a')
        : undefined;

    cards.push({
      bbox,
      fillColor: cleanHexColor(c?.fillColor, '#eef5f9'),
      strokeColor: cleanHexColor(c?.strokeColor, '#475569'),
      headerRatio,
      headerFillColor,
    });
  }

  const dividers: DecomposedInfographicDivider[] = [];
  for (const d of rawDividers) {
    const ln = d?.line;
    if (!Array.isArray(ln) || ln.length !== 4) continue;
    const y1 = Math.max(0, Math.min(1000, Number(ln[0])));
    const x1 = Math.max(0, Math.min(1000, Number(ln[1])));
    const y2 = Math.max(0, Math.min(1000, Number(ln[2])));
    const x2 = Math.max(0, Math.min(1000, Number(ln[3])));
    if (![y1, x1, y2, x2].every(Number.isFinite)) continue;
    if (Math.hypot(x2 - x1, y2 - y1) < 80) continue;
    dividers.push({
      line: [y1, x1, y2, x2],
      color: cleanHexColor(d?.color, '#cbd5e1'),
    });
  }

  const blocks: DecomposedInfographicTextBlock[] = [];
  for (const b of rawBlocks) {
    const rawStr = typeof b?.text === 'string' ? b.text.trim() : '';
    if (!rawStr) continue;
    if (/notebooklm/i.test(rawStr) && rawStr.length <= 18) continue;
    const text = polishChemicalAndGreekText(rawStr);
    const bb = b?.bbox;
    if (!Array.isArray(bb) || bb.length !== 4) continue;
    const ymin = Math.max(0, Math.min(995, Number(bb[0])));
    const xmin = Math.max(0, Math.min(995, Number(bb[1])));
    const ymax = Math.max(ymin + 4, Math.min(1000, Number(bb[2])));
    const xmax = Math.max(xmin + 6, Math.min(1000, Number(bb[3])));
    if (![ymin, xmin, ymax, xmax].every(Number.isFinite)) continue;
    if ((ymax - ymin) * (xmax - xmin) > 620_000) continue;

    const bbox: [number, number, number, number] = [ymin, xmin, ymax, xmax];
    // Deduplicate overlapping duplicate OCR detections
    if (
      blocks.some(
        (prev) =>
          boxIoU(prev.bbox, bbox) > 0.65 &&
          (prev.text === text || prev.text.includes(text) || text.includes(prev.text))
      )
    ) {
      continue;
    }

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
    const color = cleanHexColor(b?.color, '#111827');
    const explicitLines = text.split('\n').length;
    const lineCount = Math.max(
      explicitLines,
      Math.min(14, Math.round(Number(b?.lineCount) || explicitLines || 1))
    );

    blocks.push({
      text,
      bbox,
      role,
      align,
      bold: Boolean(b?.bold || role === 'title' || role === 'heading'),
      color,
      lineCount,
    });
  }

  const illustrations: DecomposedInfographicIllustration[] = [];
  for (const ill of rawIllusts) {
    const lbl = typeof ill?.label === 'string' ? ill.label.trim() : 'Εικόνα';
    if (/notebooklm/i.test(lbl)) continue;
    const bb = ill?.bbox;
    if (!Array.isArray(bb) || bb.length !== 4) continue;
    let ymin = Math.max(0, Math.min(990, Number(bb[0])));
    let xmin = Math.max(0, Math.min(990, Number(bb[1])));
    let ymax = Math.max(ymin + 14, Math.min(1000, Number(bb[2])));
    let xmax = Math.max(xmin + 14, Math.min(1000, Number(bb[3])));
    if (![ymin, xmin, ymax, xmax].every(Number.isFinite)) continue;
    // Skip bottom-right watermark corner boxes
    if (ymin > 935 && xmin > 860 && (ymax - ymin) * (xmax - xmin) < 15_000) continue;

    // If an illustration sits inside a reconstructed vector card, inset its bbox slightly inside
    // the card's border (+6 units ~ 8px) so the card's rectangular frame is never cropped into the PNG!
    for (const card of cards) {
      const [cy0, cx0, cy1, cx1] = card.bbox;
      const insideCard =
        ymin >= cy0 - 12 && xmin >= cx0 - 12 && ymax <= cy1 + 12 && xmax <= cx1 + 12;
      if (insideCard) {
        const minTop = card.headerRatio
          ? cy0 + (cy1 - cy0) * card.headerRatio + 5
          : cy0 + 6;
        ymin = Math.max(ymin, Math.round(minTop));
        xmin = Math.max(xmin, cx0 + 6);
        ymax = Math.min(ymax, cy1 - 6);
        xmax = Math.min(xmax, cx1 - 6);
      }
    }
    if (ymax - ymin < 14 || xmax - xmin < 14) continue;
    const area = (ymax - ymin) * (xmax - xmin);
    if (area < 750) continue;

    const bbox: [number, number, number, number] = [ymin, xmin, ymax, xmax];
    if (illustrations.some((prev) => boxIoU(prev.bbox, bbox) > 0.75)) continue;

    illustrations.push({
      label: lbl || 'Εικόνα',
      bbox,
    });
  }

  return { cards, dividers, blocks, illustrations };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return `#${[clamp(r), clamp(g), clamp(b)]
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')}`;
}

function samplePerimeterMedianRgb(
  data: Uint8ClampedArray,
  W: number,
  H: number,
  coords: Array<[number, number]>,
  fallback: [number, number, number] = [255, 255, 255]
): [number, number, number] {
  const px: Array<[number, number, number, number]> = [];
  for (const [x, y] of coords) {
    if (x < 0 || y < 0 || x >= W || y >= H) continue;
    const i = (y * W + x) * 4;
    if (data[i + 3] < 40) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    px.push([r, g, b, 0.299 * r + 0.587 * g + 0.114 * b]);
  }
  if (px.length === 0) return fallback;
  px.sort((a, b) => a[3] - b[3]);
  const mid = Math.floor(px.length * 0.5);
  return [px[mid][0], px[mid][1], px[mid][2]];
}

/**
 * Samples the true ink RGB directly from the highest-contrast core glyph pixels inside `[gx0..gx1, gy0..gy1]`
 * before erasing, then enforces WCAG legibility against reconstructed card headers or Warm Studio paper.
 */
function sampleActualGlyphHexFromPixels(
  data: Uint8ClampedArray,
  W: number,
  H: number,
  gx0: number,
  gy0: number,
  gx1: number,
  gy1: number,
  bgRgb: [number, number, number],
  blk: DecomposedInfographicTextBlock,
  cards: DecomposedInfographicCard[]
): string {
  const insetX = Math.max(0, Math.floor((gx1 - gx0) * 0.06));
  const insetY = Math.max(0, Math.floor((gy1 - gy0) * 0.08));
  const x0 = Math.max(0, gx0 + insetX);
  const y0 = Math.max(0, gy0 + insetY);
  const x1 = Math.min(W - 1, gx1 - insetX);
  const y1 = Math.min(H - 1, gy1 - insetY);

  const candidates: Array<[number, number, number, number]> = [];
  const stepX = Math.max(1, Math.floor((x1 - x0 + 1) / 72));
  const stepY = Math.max(1, Math.floor((y1 - y0 + 1) / 36));
  for (let y = y0; y <= y1; y += stepY) {
    for (let x = x0; x <= x1; x += stepX) {
      const i = (y * W + x) * 4;
      if (data[i + 3] < 80) continue;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const dist = Math.hypot(r - bgRgb[0], g - bgRgb[1], b - bgRgb[2]);
      if (dist >= 30) {
        candidates.push([r, g, b, dist]);
      }
    }
  }

  let fgR: number;
  let fgG: number;
  let fgB: number;
  if (candidates.length >= 6) {
    // Take the top 22% highest-contrast pixels (pure glyph cores, rejecting anti-aliased halo pixels)
    candidates.sort((a, b) => b[3] - a[3]);
    const topSlice = candidates.slice(0, Math.max(3, Math.ceil(candidates.length * 0.22)));
    const rs = topSlice.map((p) => p[0]).sort((a, b) => a - b);
    const gs = topSlice.map((p) => p[1]).sort((a, b) => a - b);
    const bs = topSlice.map((p) => p[2]).sort((a, b) => a - b);
    const mid = Math.floor(topSlice.length / 2);
    fgR = rs[mid];
    fgG = gs[mid];
    fgB = bs[mid];
  } else {
    [fgR, fgG, fgB] = parseHexToRgb(blk.color);
  }

  const fgLum = 0.299 * fgR + 0.587 * fgG + 0.114 * fgB;

  // Check if this text block's center sits inside a reconstructed card or dark card header strip
  const cxNorm = (blk.bbox[1] + blk.bbox[3]) * 0.5;
  const cyNorm = (blk.bbox[0] + blk.bbox[2]) * 0.5;
  let onDarkSurface = false;
  for (const card of cards) {
    const [cy0, cx0, cy1, cx1] = card.bbox;
    if (cxNorm >= cx0 - 6 && cxNorm <= cx1 + 6 && cyNorm >= cy0 - 6 && cyNorm <= cy1 + 6) {
      if (card.headerRatio && card.headerFillColor) {
        const hdrBottom = cy0 + (cy1 - cy0) * (card.headerRatio + 0.04);
        if (cyNorm <= hdrBottom) {
          const [hr, hg, hb] = parseHexToRgb(card.headerFillColor);
          const hdrLum = 0.299 * hr + 0.587 * hg + 0.114 * hb;
          if (hdrLum < 145) onDarkSurface = true;
          break;
        }
      }
      const [cr, cg, cb] = parseHexToRgb(card.fillColor);
      const cardLum = 0.299 * cr + 0.587 * cg + 0.114 * cb;
      if (cardLum < 125) onDarkSurface = true;
      break;
    }
  }

  const bgLum = 0.299 * bgRgb[0] + 0.587 * bgRgb[1] + 0.114 * bgRgb[2];
  // Also preserve white/light text when it sits directly over an opaque dark artwork region (bgLum < 105)
  if (onDarkSurface || bgLum < 105) {
    if (fgLum < 180) return '#ffffff';
    return rgbToHex(fgR, fgG, fgB);
  }

  // On light paper / airy pastel cards: guarantee crisp WCAG contrast (never washed-out grey!)
  if (fgLum > 145) {
    return '#1e293b';
  }
  return rgbToHex(fgR, fgG, fgB);
}

function sampleEdgeColor(
  data: Uint8ClampedArray,
  W: number,
  H: number,
  coords: Array<[number, number]>,
  preferDark = false,
  fallback: [number, number, number] = [255, 255, 255]
): [number, number, number] {
  const px: Array<[number, number, number, number]> = [];
  for (const [x, y] of coords) {
    if (x < 0 || y < 0 || x >= W || y >= H) continue;
    const i = (y * W + x) * 4;
    if (data[i + 3] < 40) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    px.push([r, g, b, lum]);
  }
  if (px.length === 0) return fallback;
  px.sort((a, b) => a[3] - b[3]);
  // If erasing white text on a dark header bar, keep the darker 65% background pixels;
  // if erasing dark text on a light background, keep the brighter 65% background pixels!
  const slice = preferDark
    ? px.slice(0, Math.max(1, Math.ceil(px.length * 0.65)))
    : px.slice(Math.floor(px.length * 0.35));
  const rs = slice.map((p) => p[0]).sort((a, b) => a - b);
  const gs = slice.map((p) => p[1]).sort((a, b) => a - b);
  const bs = slice.map((p) => p[2]).sort((a, b) => a - b);
  const mid = Math.floor(slice.length / 2);
  return [rs[mid], gs[mid], bs[mid]];
}

/**
 * High-precision 4-side bilinear Coons-patch text inpainting + card-frame neutralization.
 * Samples true pixel glyph colors BEFORE erasing, preserves adjacent callout leader lines (`───○`),
 * and records an `erasedMask` (`Uint8Array`) so `makeCropTransparentAndTrim` purges any overlapping
 * inpainted patch with 0 faint ghost rectangles.
 */
function buildTextAndCardErasedCanvas(
  img: HTMLImageElement,
  blocks: DecomposedInfographicTextBlock[],
  cards: DecomposedInfographicCard[],
  dividers: DecomposedInfographicDivider[]
): { canvas: HTMLCanvasElement; erasedMask: Uint8Array } {
  const natW = Math.max(1, img.naturalWidth || img.width);
  const natH = Math.max(1, img.naturalHeight || img.height);
  // 2400px preserves crisp Retina vector-like illustration edges on iPad zoom
  const maxDim = 2400;
  const scale = Math.min(1, maxDim / Math.max(natW, natH));
  const w = Math.max(1, Math.round(natW * scale));
  const h = Math.max(1, Math.round(natH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const erasedMask = new Uint8Array(w * h);
  if (!ctx) return { canvas, erasedMask };
  ctx.drawImage(img, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  // 1. Sample true pixel glyph ink color & bilinearly inpaint every extracted text block
  for (const blk of blocks) {
    const [ymin, xmin, ymax, xmax] = blk.bbox;
    // Tight leader-line-safe padding (protects adjacent "───○" callout dots while covering Greek accents)
    const padX = Math.max(2, Math.round(w * 0.0028));
    const padY = Math.max(3, Math.round(h * 0.0042));
    const gx0 = Math.max(0, Math.floor((xmin / 1000) * w));
    const gy0 = Math.max(0, Math.floor((ymin / 1000) * h));
    const gx1 = Math.min(w - 1, Math.ceil((xmax / 1000) * w));
    const gy1 = Math.min(h - 1, Math.ceil((ymax / 1000) * h));

    const rx = Math.max(0, gx0 - padX);
    const ry = Math.max(0, gy0 - padY);
    const rx2 = Math.min(w - 1, gx1 + padX);
    const ry2 = Math.min(h - 1, gy1 + padY);
    const rw = rx2 - rx;
    const rh = ry2 - ry;
    if (rw < 4 || rh < 4) continue;

    const topCoords: Array<[number, number]> = [];
    const botCoords: Array<[number, number]> = [];
    const leftCoords: Array<[number, number]> = [];
    const rightCoords: Array<[number, number]> = [];

    const stepX = Math.max(1, Math.floor(rw / 36));
    for (let x = rx; x <= rx2; x += stepX) {
      topCoords.push([x, ry - 2], [x, ry - 4]);
      botCoords.push([x, ry2 + 2], [x, ry2 + 4]);
    }
    const stepY = Math.max(1, Math.floor(rh / 20));
    for (let y = ry; y <= ry2; y += stepY) {
      leftCoords.push([rx - 2, y], [rx - 4, y]);
      rightCoords.push([rx2 + 2, y], [rx2 + 4, y]);
    }

    const perimBg = samplePerimeterMedianRgb(
      d,
      w,
      h,
      [...topCoords, ...botCoords, ...leftCoords, ...rightCoords],
      [255, 255, 255]
    );
    const perimLum = 0.299 * perimBg[0] + 0.587 * perimBg[1] + 0.114 * perimBg[2];

    // Upgrade blk.color with true pixel-sampled glyph ink + WCAG contrast check!
    blk.color = sampleActualGlyphHexFromPixels(
      d,
      w,
      h,
      gx0,
      gy0,
      gx1,
      gy1,
      perimBg,
      blk,
      cards
    );

    const isLightTextOnDarkBg = perimLum < 135;

    const overall = sampleEdgeColor(
      d,
      w,
      h,
      [...topCoords, ...botCoords, ...leftCoords, ...rightCoords],
      isLightTextOnDarkBg,
      perimBg
    );
    const cTop = sampleEdgeColor(d, w, h, topCoords, isLightTextOnDarkBg, overall);
    const cBot = sampleEdgeColor(d, w, h, botCoords, isLightTextOnDarkBg, overall);
    const cLeft = sampleEdgeColor(d, w, h, leftCoords, isLightTextOnDarkBg, overall);
    const cRight = sampleEdgeColor(d, w, h, rightCoords, isLightTextOnDarkBg, overall);

    const feather = Math.min(2, Math.max(1, Math.floor(Math.min(rw, rh) * 0.06)));

    for (let y = ry; y <= ry2; y++) {
      const v = rh > 0 ? (y - ry) / rh : 0.5;
      const vTopR = cTop[0] * (1 - v) + cBot[0] * v;
      const vTopG = cTop[1] * (1 - v) + cBot[1] * v;
      const vTopB = cTop[2] * (1 - v) + cBot[2] * v;
      const distY = Math.min(y - ry, ry2 - y);

      for (let x = rx; x <= rx2; x++) {
        const u = rw > 0 ? (x - rx) / rw : 0.5;
        const hR = cLeft[0] * (1 - u) + cRight[0] * u;
        const hG = cLeft[1] * (1 - u) + cRight[1] * u;
        const hB = cLeft[2] * (1 - u) + cRight[2] * u;

        const fillR = Math.round(vTopR * 0.55 + hR * 0.45);
        const fillG = Math.round(vTopG * 0.55 + hG * 0.45);
        const fillB = Math.round(vTopB * 0.55 + hB * 0.45);

        const distX = Math.min(x - rx, rx2 - x);
        const edgeDist = Math.min(distX, distY);
        const blend = edgeDist >= feather ? 1 : (edgeDist + 1) / (feather + 1);

        const pIdx = y * w + x;
        erasedMask[pIdx] = 1;
        const idx = pIdx * 4;
        d[idx] = Math.round(d[idx] * (1 - blend) + fillR * blend);
        d[idx + 1] = Math.round(d[idx + 1] * (1 - blend) + fillG * blend);
        d[idx + 2] = Math.round(d[idx + 2] * (1 - blend) + fillB * blend);
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);

  // 2. Cleanly erase thin reconstructed card borders & divider lines on the raster canvas
  // so they never appear doubled or block transparent flood-fill around sub-illustrations!
  if (cards.length > 0 || dividers.length > 0) {
    const borderEraseW = Math.max(5, Math.round(Math.min(w, h) * 0.008));
    for (const card of cards) {
      const [cy0, cx0, cy1, cx1] = card.bbox;
      const x = (cx0 / 1000) * w;
      const y = (cy0 / 1000) * h;
      const cw = ((cx1 - cx0) / 1000) * w;
      const ch = ((cy1 - cy0) / 1000) * h;
      ctx.save();
      ctx.strokeStyle = card.fillColor || '#ffffff';
      ctx.lineWidth = borderEraseW;
      ctx.beginPath();
      ctx.roundRect(x, y, cw, ch, Math.min(18, cw * 0.06, ch * 0.06));
      ctx.stroke();
      if (card.headerRatio) {
        const hy = y + ch * card.headerRatio;
        ctx.beginPath();
        ctx.moveTo(x, hy);
        ctx.lineTo(x + cw, hy);
        ctx.stroke();
      }
      ctx.restore();
    }
    for (const div of dividers) {
      const [y1, x1, y2, x2] = div.line;
      ctx.save();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = borderEraseW;
      ctx.beginPath();
      ctx.moveTo((x1 / 1000) * w, (y1 / 1000) * h);
      ctx.lineTo((x2 / 1000) * w, (y2 / 1000) * h);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 3. Erase bottom-right corner "NotebookLM" watermark if present
  const wmW = Math.round(w * 0.115);
  const wmH = Math.round(h * 0.036);
  const wmX = w - wmW;
  const wmY = h - wmH;
  const wmData = ctx.getImageData(Math.max(0, wmX - 6), Math.max(0, wmY - 6), 6, 6).data;
  const wmLum = 0.299 * wmData[0] + 0.587 * wmData[1] + 0.114 * wmData[2];
  if (wmLum > 205) {
    ctx.save();
    ctx.fillStyle = `rgb(${wmData[0]},${wmData[1]},${wmData[2]})`;
    ctx.fillRect(wmX, wmY, wmW, wmH);
    ctx.restore();
    for (let y = Math.max(0, wmY); y < h; y++) {
      for (let x = Math.max(0, wmX); x < w; x++) {
        erasedMask[y * w + x] = 1;
      }
    }
  }

  return { canvas, erasedMask };
}

/**
 * Two-stage transparent background matting + erased-text ghost-patch purge + enclosed background-pocket purge
 * + RGB color decontamination (eliminates white/blue frosty halos around dark illustration outlines on Warm Studio cream grid paper!).
 */
function makeCropTransparentAndTrim(
  sourceCanvas: HTMLCanvasElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  sourceErasedMask?: Uint8Array
): {
  dataUrl: string;
  trimX: number;
  trimY: number;
  trimW: number;
  trimH: number;
} | null {
  const srcW = Math.max(1, sourceCanvas.width);
  const srcH = Math.max(1, sourceCanvas.height);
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

  const isErasedCropPx = (cx: number, cy: number): boolean => {
    if (!sourceErasedMask) return false;
    const gx = Math.min(srcW - 1, Math.max(0, Math.round(sx + (cx / cw) * sw)));
    const gy = Math.min(srcH - 1, Math.max(0, Math.round(sy + (cy / ch) * sh)));
    return sourceErasedMask[gy * srcW + gx] !== 0;
  };

  // Sample border & 4%-inset ring to find the dominant light background RGB (works for white OR pastel card tint!)
  const borderSamples: Array<[number, number, number, number]> = [];
  const stepX = Math.max(1, Math.floor(cw / 44));
  const stepY = Math.max(1, Math.floor(ch / 44));
  const inX = Math.min(cw - 1, Math.max(1, Math.round(cw * 0.04)));
  const inY = Math.min(ch - 1, Math.max(1, Math.round(ch * 0.04)));

  const pushPx = (x: number, y: number) => {
    const idx = (y * cw + x) * 4;
    if (d[idx + 3] < 40) return;
    const r = d[idx];
    const g = d[idx + 1];
    const b = d[idx + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    // Prefer low-saturation light background samples (white, cream, ice-blue, soft grey, pale yellow)
    if (lum >= 175 && maxC - minC <= 65) {
      borderSamples.push([r, g, b, lum]);
    }
  };
  for (let x = 0; x < cw; x += stepX) {
    pushPx(x, 0);
    pushPx(x, ch - 1);
    pushPx(x, inY);
    pushPx(x, ch - 1 - inY);
  }
  for (let y = 0; y < ch; y += stepY) {
    pushPx(0, y);
    pushPx(cw - 1, y);
    pushPx(inX, y);
    pushPx(cw - 1 - inX, y);
  }

  if (borderSamples.length >= 4) {
    borderSamples.sort((a, b) => a[3] - b[3]);
    const mid = Math.floor(borderSamples.length * 0.55);
    const bgR = borderSamples[mid][0];
    const bgG = borderSamples[mid][1];
    const bgB = borderSamples[mid][2];
    // Also keep pure white as secondary background reference in case crop spans card-fill + outer white margin
    const hasWhiteOuter =
      borderSamples[borderSamples.length - 1][3] >= 248 &&
      Math.hypot(255 - bgR, 255 - bgG, 255 - bgB) > 12;

    const total = cw * ch;
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    let qHead = 0;
    let qTail = 0;
    const hardTol = 32;
    const softTol = 58;

    const distToBg = (pIdx: number): { dist: number; refR: number; refG: number; refB: number } => {
      const i4 = pIdx * 4;
      const r = d[i4];
      const g = d[i4 + 1];
      const b = d[i4 + 2];
      const d1 = Math.hypot(r - bgR, g - bgG, b - bgB);
      if (!hasWhiteOuter) return { dist: d1, refR: bgR, refG: bgG, refB: bgB };
      const d2 = Math.hypot(r - 255, g - 255, b - 255);
      return d2 < d1
        ? { dist: d2, refR: 255, refG: 255, refB: 255 }
        : { dist: d1, refR: bgR, refG: bgG, refB: bgB };
    };

    const seedPixel = (x: number, y: number) => {
      const pIdx = y * cw + x;
      if (visited[pIdx]) return;
      const tol = isErasedCropPx(x, y) ? 68 : hardTol;
      if (distToBg(pIdx).dist <= tol) {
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

    // Stage 1: Edge BFS Flood-Fill + Smooth Feathering + RGB Edge Color Decontamination
    while (qHead < qTail) {
      const cur = queue[qHead++];
      d[cur * 4 + 3] = 0;
      const x = cur % cw;
      const y = (cur - x) / cw;

      const nbs = [
        x > 0 ? cur - 1 : -1,
        x < cw - 1 ? cur + 1 : -1,
        y > 0 ? cur - cw : -1,
        y < ch - 1 ? cur + cw : -1,
      ];
      for (const nb of nbs) {
        if (nb < 0 || visited[nb]) continue;
        const nbx = nb % cw;
        const nby = (nb - nbx) / cw;
        const nbErased = isErasedCropPx(nbx, nby);
        const effHardTol = nbErased ? 68 : hardTol;
        const effSoftTol = nbErased ? 88 : softTol;
        const { dist, refR, refG, refB } = distToBg(nb);
        if (dist <= effHardTol) {
          visited[nb] = 1;
          queue[qTail++] = nb;
        } else if (dist <= effSoftTol) {
          visited[nb] = 1;
          const alphaFrac = Math.max(
            0.04,
            Math.min(1, (dist - effHardTol) / Math.max(1, effSoftTol - effHardTol))
          );
          const i4 = nb * 4;
          // RGB color decontamination: strip background halo from semi-transparent outline pixels!
          const invBg = 1 - alphaFrac;
          d[i4] = Math.max(0, Math.min(255, Math.round((d[i4] - invBg * refR) / alphaFrac)));
          d[i4 + 1] = Math.max(0, Math.min(255, Math.round((d[i4 + 1] - invBg * refG) / alphaFrac)));
          d[i4 + 2] = Math.max(0, Math.min(255, Math.round((d[i4 + 2] - invBg * refB) / alphaFrac)));
          d[i4 + 3] = Math.round(d[i4 + 3] * alphaFrac);
        }
      }
    }

    // Stage 1b: Guarantee 0 ghost rectangles from enclosed inpainted text patches inside the crop
    if (sourceErasedMask) {
      for (let y = 0; y < ch; y++) {
        for (let x = 0; x < cw; x++) {
          const pIdx = y * cw + x;
          if (!visited[pIdx] && d[pIdx * 4 + 3] > 0 && isErasedCropPx(x, y)) {
            if (distToBg(pIdx).dist <= 56) {
              d[pIdx * 4 + 3] = 0;
              visited[pIdx] = 1;
            }
          }
        }
      }
    }

    // Stage 2: Enclosed Flat-Background Pocket Removal (e.g. under bridge arches, between runner's arms/legs,
    // or between separate circles inside one icon group) — ONLY removes large uniform flat pockets matching bgR/bgG/bgB
    // closely (dist <= 15) and >= 0.45% of crop area, so white teeth, eyes, salt crystals & highlights stay 100% opaque!
    const pocketVisited = new Uint8Array(total);
    const minPocketPixels = Math.max(55, Math.round(total * 0.0045));
    const maxPocketPixels = Math.round(total * 0.35);
    const compBuf = new Int32Array(total);

    for (let p = 0; p < total; p++) {
      if (visited[p] || pocketVisited[p] || d[p * 4 + 3] === 0) continue;
      if (distToBg(p).dist > 15) continue;

      let cHead = 0;
      let cTail = 0;
      pocketVisited[p] = 1;
      compBuf[cTail++] = p;
      let colorVarSum = 0;
      const seedR = d[p * 4];
      const seedG = d[p * 4 + 1];
      const seedB = d[p * 4 + 2];

      while (cHead < cTail) {
        const cur = compBuf[cHead++];
        const cx = cur % cw;
        const cy = (cur - cx) / cw;
        const i4 = cur * 4;
        colorVarSum += Math.abs(d[i4] - seedR) + Math.abs(d[i4 + 1] - seedG) + Math.abs(d[i4 + 2] - seedB);

        const nbs = [
          cx > 0 ? cur - 1 : -1,
          cx < cw - 1 ? cur + 1 : -1,
          cy > 0 ? cur - cw : -1,
          cy < ch - 1 ? cur + cw : -1,
        ];
        for (const nb of nbs) {
          if (nb < 0 || visited[nb] || pocketVisited[nb] || d[nb * 4 + 3] === 0) continue;
          if (distToBg(nb).dist <= 15) {
            pocketVisited[nb] = 1;
            compBuf[cTail++] = nb;
          }
        }
      }

      // Only clear truly flat, uniform background-colored pockets (low variance < 8 per pixel)
      const avgVar = colorVarSum / Math.max(1, cTail);
      if (cTail >= minPocketPixels && cTail <= maxPocketPixels && avgVar < 8.5) {
        for (let k = 0; k < cTail; k++) {
          d[compBuf[k] * 4 + 3] = 0;
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }

  // Auto-trim transparent outer margins so each sub-image has a crisp tight selection box!
  let minX = cw;
  let minY = ch;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      if (d[(y * cw + x) * 4 + 3] > 28) {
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
  if (tw < 10 || th < 10) return null;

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

/**
 * Deterministic connected-artwork island detector on a text-erased canvas (used when digital PDF
 * has 0 AI calls, so multi-icon digital PDFs ALSO split into separate movable transparent PNGs!).
 */
function detectArtworkIslandsFromCanvas(
  erasedCanvas: HTMLCanvasElement,
  erasedMask?: Uint8Array
): DecomposedInfographicIllustration[] {
  const full = makeCropTransparentAndTrim(
    erasedCanvas,
    0,
    0,
    erasedCanvas.width,
    erasedCanvas.height,
    erasedMask
  );
  if (!full) return [];

  const W = erasedCanvas.width;
  const H = erasedCanvas.height;
  const cell = Math.max(8, Math.round(Math.max(W, H) / 140));
  const gw = Math.max(4, Math.ceil(W / cell));
  const gh = Math.max(4, Math.ceil(H / cell));

  // Probe alpha from a temporary transparent copy of erasedCanvas
  const tmp = document.createElement('canvas');
  tmp.width = gw;
  tmp.height = gh;
  const tCtx = tmp.getContext('2d');
  if (!tCtx) return [];
  const probeImg = new Image();
  probeImg.src = full.dataUrl;
  // Synchronous fallback using luminance variance on erasedCanvas directly
  tCtx.drawImage(erasedCanvas, 0, 0, gw, gh);
  const gd = tCtx.getImageData(0, 0, gw, gh).data;

  // Estimate dominant background color of downsampled grid
  const samples: Array<[number, number, number, number]> = [];
  for (let i = 0; i < gw * gh; i += 3) {
    const r = gd[i * 4];
    const g = gd[i * 4 + 1];
    const b = gd[i * 4 + 2];
    samples.push([r, g, b, 0.299 * r + 0.587 * g + 0.114 * b]);
  }
  samples.sort((a, b) => a[3] - b[3]);
  const bg = samples[Math.floor(samples.length * 0.7)] || [255, 255, 255, 255];

  const fg = new Uint8Array(gw * gh);
  for (let i = 0; i < gw * gh; i++) {
    const dist = Math.hypot(gd[i * 4] - bg[0], gd[i * 4 + 1] - bg[1], gd[i * 4 + 2] - bg[2]);
    if (dist > 28) fg[i] = 1;
  }

  // Dilate by 2 grid cells (~28px) so parts of the same icon stay grouped together
  const dilated = new Uint8Array(gw * gh);
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      if (!fg[y * gw + x]) continue;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && nx < gw && ny >= 0 && ny < gh) {
            dilated[ny * gw + nx] = 1;
          }
        }
      }
    }
  }

  const seen = new Uint8Array(gw * gh);
  const q = new Int32Array(gw * gh);
  const islands: DecomposedInfographicIllustration[] = [];
  const minCells = Math.max(6, Math.round(gw * gh * 0.004));

  for (let i = 0; i < gw * gh; i++) {
    if (!dilated[i] || seen[i]) continue;
    let head = 0;
    let tail = 0;
    seen[i] = 1;
    q[tail++] = i;
    let x0 = gw;
    let y0 = gh;
    let x1 = 0;
    let y1 = 0;
    while (head < tail) {
      const cur = q[head++];
      const cx = cur % gw;
      const cy = (cur - cx) / gw;
      if (cx < x0) x0 = cx;
      if (cx > x1) x1 = cx;
      if (cy < y0) y0 = cy;
      if (cy > y1) y1 = cy;
      const nbs = [
        cx > 0 ? cur - 1 : -1,
        cx < gw - 1 ? cur + 1 : -1,
        cy > 0 ? cur - gw : -1,
        cy < gh - 1 ? cur + gw : -1,
      ];
      for (const nb of nbs) {
        if (nb >= 0 && dilated[nb] && !seen[nb]) {
          seen[nb] = 1;
          q[tail++] = nb;
        }
      }
    }
    if (tail >= minCells) {
      islands.push({
        label: `Εικόνα ${islands.length + 1}`,
        bbox: [
          Math.max(0, Math.round((y0 / gh) * 1000)),
          Math.max(0, Math.round((x0 / gw) * 1000)),
          Math.min(1000, Math.round(((y1 + 1) / gh) * 1000)),
          Math.min(1000, Math.round(((x1 + 1) / gw) * 1000)),
        ],
      });
    }
  }

  return islands.length >= 2 && islands.length <= 18 ? islands : [];
}

/**
 * Reconstruct clean, editable ExplainBoards vector cards, header strips & dividers (`StrokeObject[]`).
 */
function buildVectorCardAndDividerStrokes(
  cards: DecomposedInfographicCard[],
  dividers: DecomposedInfographicDivider[],
  baseImgObj: ImageObject,
  layerId: string,
  startZ: number
): StrokeObject[] {
  const strokes: StrokeObject[] = [];
  const now = Date.now();
  let z = startZ;

  const makeRoundedRect = (
    id: string,
    x: number,
    y: number,
    w: number,
    h: number,
    strokeColor: string,
    fillColor: string,
    fillTransparency: number,
    lineWidth: number,
    cornerR: number
  ): StrokeObject => {
    const x2 = x + w;
    const y2 = y + h;
    const r = Math.max(4, Math.min(cornerR, w * 0.22, h * 0.42));
    const k = Math.round(r * 0.55228475 * 100) / 100;
    return {
      id,
      tool: 'pen',
      color: strokeColor,
      width: lineWidth,
      opacity: 1,
      layerId,
      isShape: true,
      shapeType: 'polygon',
      fillStyle: 'solid',
      fillColor,
      fillTransparency,
      zOrder: z++,
      points: [
        { x: x + r, y, pressure: 0.5, smooth: false, inDx: -k, inDy: 0, twist: 999 },
        { x: x2 - r, y, pressure: 0.5, smooth: false, outDx: k, outDy: 0 },
        { x: x2, y: y + r, pressure: 0.5, smooth: false, inDx: 0, inDy: -k },
        { x: x2, y: y2 - r, pressure: 0.5, smooth: false, outDx: 0, outDy: k },
        { x: x2 - r, y: y2, pressure: 0.5, smooth: false, inDx: k, inDy: 0 },
        { x: x + r, y: y2, pressure: 0.5, smooth: false, outDx: -k, outDy: 0 },
        { x, y: y2 - r, pressure: 0.5, smooth: false, inDx: 0, inDy: k },
        { x, y: y + r, pressure: 0.5, smooth: false, outDx: 0, outDy: -k },
        { x: x + r, y, pressure: 0.5, smooth: false, inDx: -k, inDy: 0, twist: 999 },
      ],
    };
  };

  cards.forEach((card, idx) => {
    const [ymin, xmin, ymax, xmax] = card.bbox;
    const x = Math.round(baseImgObj.x + (xmin / 1000) * baseImgObj.width);
    const y = Math.round(baseImgObj.y + (ymin / 1000) * baseImgObj.height);
    const w = Math.max(40, Math.round(((xmax - xmin) / 1000) * baseImgObj.width));
    const h = Math.max(32, Math.round(((ymax - ymin) / 1000) * baseImgObj.height));

    const [fr, fg, fb] = parseHexToRgb(card.fillColor);
    const fillLum = 0.299 * fr + 0.587 * fg + 0.114 * fb;
    // Airy Two-Tier Liquid Glass transparency: light pastel cards stay ~80% transparent so grid breathes through;
    // richer saturated/dark cards stay ~32% transparent so light text stays legible!
    const cardTransparency = fillLum > 225 ? 84 : fillLum > 180 ? 72 : 32;

    strokes.push(
      makeRoundedRect(
        `st-info-card-${now}-${idx}`,
        x,
        y,
        w,
        h,
        card.strokeColor,
        card.fillColor,
        cardTransparency,
        1.6,
        12
      )
    );

    if (card.headerRatio && card.headerFillColor) {
      const hh = Math.max(22, Math.round(h * card.headerRatio));
      strokes.push(
        makeRoundedRect(
          `st-info-cardhdr-${now}-${idx}`,
          x,
          y,
          w,
          hh,
          card.strokeColor,
          card.headerFillColor,
          18,
          1.4,
          10
        )
      );
    }
  });

  dividers.forEach((div, idx) => {
    const [y1, x1, y2, x2] = div.line;
    const px1 = Math.round(baseImgObj.x + (x1 / 1000) * baseImgObj.width);
    const py1 = Math.round(baseImgObj.y + (y1 / 1000) * baseImgObj.height);
    const px2 = Math.round(baseImgObj.x + (x2 / 1000) * baseImgObj.width);
    const py2 = Math.round(baseImgObj.y + (y2 / 1000) * baseImgObj.height);
    strokes.push({
      id: `st-info-div-${now}-${idx}`,
      tool: 'pen',
      color: div.color,
      width: 1.4,
      opacity: 0.72,
      layerId,
      isShape: true,
      shapeType: 'line',
      zOrder: z++,
      points: [
        { x: px1, y: py1, pressure: 0.5 },
        { x: px2, y: py2, pressure: 0.5 },
      ],
    });
  });

  return strokes;
}

function buildImagesFromDecomposedCanvas(
  erasedCanvas: HTMLCanvasElement,
  baseImgObj: ImageObject,
  illustrations: DecomposedInfographicIllustration[],
  startZ: number,
  erasedMask?: Uint8Array
): ImageObject[] {
  const cw = erasedCanvas.width;
  const ch = erasedCanvas.height;
  const now = Date.now();

  const targetRegions: DecomposedInfographicIllustration[] =
    illustrations.length >= 1
      ? illustrations
      : [{ label: 'Infographic', bbox: [0, 0, 1000, 1000] }];

  const outImages: ImageObject[] = [];
  for (let i = 0; i < targetRegions.length; i++) {
    const [ymin, xmin, ymax, xmax] = targetRegions[i].bbox;
    const padX = Math.round(cw * 0.003);
    const padY = Math.round(ch * 0.003);
    const sx = Math.max(0, Math.floor((xmin / 1000) * cw) - padX);
    const sy = Math.max(0, Math.floor((ymin / 1000) * ch) - padY);
    const sx2 = Math.min(cw, Math.ceil((xmax / 1000) * cw) + padX);
    const sy2 = Math.min(ch, Math.ceil((ymax / 1000) * ch) + padY);
    const sw = sx2 - sx;
    const sh = sy2 - sy;
    if (sw < 16 || sh < 16) continue;

    const cropped = makeCropTransparentAndTrim(erasedCanvas, sx, sy, sw, sh, erasedMask);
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
      zOrder: startZ + i,
    });
  }

  if (outImages.length === 0) {
    const full = makeCropTransparentAndTrim(erasedCanvas, 0, 0, cw, ch, erasedMask);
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
        zOrder: startZ,
      });
    }
  }

  return outImages;
}

/**
 * Measure exact wrapped line count & widest rendered line width of `text` in ExplainBoards `Akrivi`
 * at `fontSize` inside `maxBoxW`, so we auto-fit fontSize with 0 unintended line wraps & 0 overflow!
 */
function measureWrappedTextMetrics(
  measureCtx: CanvasRenderingContext2D | null,
  text: string,
  fontSize: number,
  bold: boolean,
  maxBoxW: number
): { wrappedLines: number; maxLineW: number } {
  const paragraphs = text.split('\n');
  if (!measureCtx) {
    const approxCharW = fontSize * (bold ? 0.56 : 0.52);
    let lines = 0;
    let widest = 0;
    for (const p of paragraphs) {
      const pw = p.length * approxCharW;
      widest = Math.max(widest, Math.min(maxBoxW, pw));
      lines += Math.max(1, Math.ceil(pw / Math.max(24, maxBoxW)));
    }
    return { wrappedLines: lines, maxLineW: widest };
  }

  measureCtx.font = `${bold ? 700 : 500} ${fontSize}px "ExplainBoardsAkrivi", "ExplainBoardsPen", system-ui, sans-serif`;
  let totalLines = 0;
  let widest = 0;

  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      totalLines += 1;
      continue;
    }
    let curLine = words[0];
    for (let i = 1; i < words.length; i++) {
      const test = `${curLine} ${words[i]}`;
      if (measureCtx.measureText(test).width <= maxBoxW) {
        curLine = test;
      } else {
        widest = Math.max(widest, measureCtx.measureText(curLine).width);
        totalLines += 1;
        curLine = words[i];
      }
    }
    widest = Math.max(widest, measureCtx.measureText(curLine).width);
    totalLines += 1;
  }

  return { wrappedLines: Math.max(1, totalLines), maxLineW: Math.ceil(widest) };
}

function buildTextObjectsFromBlocks(
  blocks: DecomposedInfographicTextBlock[],
  baseImgObj: ImageObject,
  startZ: number
): TextObject[] {
  const now = Date.now();
  const mCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  const mCtx = mCanvas ? mCanvas.getContext('2d') : null;

  const built: Array<{
    obj: TextObject;
    colLeft: number;
    colRight: number;
    estHeight: number;
  }> = [];

  blocks.forEach((blk, idx) => {
    const [ymin, xmin, ymax, xmax] = blk.bbox;
    const rawBoxX = baseImgObj.x + (xmin / 1000) * baseImgObj.width;
    const rawBoxY = baseImgObj.y + (ymin / 1000) * baseImgObj.height;
    const rawBoxW = Math.max(40, ((xmax - xmin) / 1000) * baseImgObj.width);
    const rawBoxH = Math.max(13, ((ymax - ymin) / 1000) * baseImgObj.height);

    // Give boxWidth comfortable breathing room (+12%) so Akrivi glyphs don't wrap prematurely
    const allowedBoxW = Math.round(
      rawBoxW * (blk.role === 'title' || blk.role === 'heading' || blk.lineCount === 1 ? 1.18 : 1.12)
    );

    const rawLineH = rawBoxH / Math.max(1, blk.lineCount);
    const scaleFactor =
      blk.role === 'title'
        ? 0.82
        : blk.role === 'subtitle' || blk.role === 'heading'
          ? 0.76
          : 0.72;
    const minFs = blk.role === 'title' ? 18 : blk.role === 'heading' ? 12 : 10;
    const maxFs = blk.role === 'title' ? 42 : blk.role === 'heading' ? 26 : 20;
    let fontSize = Math.max(minFs, Math.min(maxFs, Math.round(rawLineH * scaleFactor)));

    const lineHeight = blk.role === 'title' ? 1.15 : blk.role === 'body' ? 1.22 : 1.18;

    // Auto-fit calibration loop: shrink fontSize by 1px steps if single-line heading wraps onto 2 lines
    // or if multi-line paragraph exceeds 115% of its original bounding box height!
    let metrics = measureWrappedTextMetrics(mCtx, blk.text, fontSize, blk.bold, allowedBoxW);
    let guard = 0;
    while (
      fontSize > minFs &&
      guard < 12 &&
      ((blk.lineCount === 1 && metrics.wrappedLines > 1) ||
        (blk.lineCount > 1 && metrics.wrappedLines * fontSize * lineHeight > rawBoxH * 1.16))
    ) {
      fontSize -= 1;
      guard++;
      metrics = measureWrappedTextMetrics(mCtx, blk.text, fontSize, blk.bold, allowedBoxW);
    }

    // PageTextBoxesOverlay uses `width: fit-content; maxWidth: boxWidth`, so compute exact left `x`
    // for centered and right-aligned text blocks using their actual measured rendered width!
    const renderedW = Math.min(allowedBoxW, Math.max(24, metrics.maxLineW + 6));
    let finalX = Math.round(rawBoxX);
    if (blk.align === 'center') {
      const centerX = rawBoxX + rawBoxW * 0.5;
      finalX = Math.max(8, Math.round(centerX - renderedW * 0.5));
    } else if (blk.align === 'right') {
      const rightX = rawBoxX + rawBoxW;
      finalX = Math.max(8, Math.round(rightX - renderedW));
    }

    const estHeight = Math.round(metrics.wrappedLines * fontSize * lineHeight);

    built.push({
      colLeft: finalX,
      colRight: finalX + renderedW,
      estHeight,
      obj: {
        id: `txt-info-${now}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        x: finalX,
        y: Math.round(rawBoxY),
        boxWidth: allowedBoxW,
        text: blk.text,
        color: blk.color,
        fontSize,
        lineHeight,
        bold: blk.bold,
        fontFamily: 'akrivi',
        textAlign: blk.align,
        layerId: baseImgObj.layerId,
        zOrder: startZ + idx,
      },
    });
  });

  // Resolve any micro vertical collisions between stacked text blocks in the same column
  built.sort((a, b) => a.obj.y - b.obj.y || a.obj.x - b.obj.x);
  for (let i = 0; i < built.length; i++) {
    const upper = built[i];
    const upperBottom = upper.obj.y + upper.estHeight;
    for (let j = i + 1; j < built.length; j++) {
      const lower = built[j];
      if (lower.obj.y > upperBottom + 6) break;
      const overlapX =
        Math.min(upper.colRight, lower.colRight) - Math.max(upper.colLeft, lower.colLeft);
      const minW = Math.max(1, Math.min(upper.colRight - upper.colLeft, lower.colRight - lower.colLeft));
      if (overlapX / minW > 0.42 && lower.obj.y < upperBottom + 2) {
        const pushDown = Math.min(14, upperBottom + 3 - lower.obj.y);
        if (pushDown > 0) {
          lower.obj.y += pushDown;
        }
      }
    }
  }

  return built.map((b) => b.obj);
}

async function callDecomposerGeminiCascade(
  prompt: string,
  base64: string,
  opId: string,
  onProgress?: (msg: string) => void
): Promise<{ rawText: string; modelUsed: string }> {
  const byokKey = readStoredUserByokGeminiKey();
  const contents = [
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
  ];

  let lastError = '';
  for (const model of DECOMPOSE_MODELS) {
    onProgress?.(`✨ Ανάλυση δομής, καρτών & κειμένων (${model.replace('gemini-', 'Gemini ')})...`);
    const generationConfig = buildDecomposerGenerationConfig(model);

    if (byokKey) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(byokKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contents, generationConfig }),
            signal: AbortSignal.timeout(DECOMPOSE_TIMEOUT_MS),
          }
        );
        if (res.ok) {
          const data = await res.json();
          const txt = (data?.candidates?.[0]?.content?.parts || [])
            .filter((p: any) => typeof p?.text === 'string' && !p.thought)
            .map((p: any) => p.text)
            .join('')
            .trim();
          if (txt) return { rawText: txt, modelUsed: model };
        } else {
          lastError = `HTTP ${res.status}`;
        }
      } catch {
        lastError = 'Network timeout';
      }
      continue;
    }

    const res = await callGeminiViaCloudProxy({
      model,
      feature: 'infographic_decompose',
      operationId: opId,
      timeoutMs: DECOMPOSE_TIMEOUT_MS,
      contents,
      generationConfig,
    });

    if (res.ok && res.rawText) {
      return { rawText: res.rawText, modelUsed: model };
    }
    lastError = `HTTP ${res.status}`;
    if (res.status === 401) {
      throw new Error('Συνδέσου στον λογαριασμό σου για μετατροπή Infographic με Gemini AI.');
    }
    if (res.quotaError === 'ai_daily' || res.quotaError === 'ai_weekly') {
      throw new Error('Έφτασες το ημερήσιο όριο AI του πλάνου σου.');
    }
    if (res.status === 403) break;
  }

  throw new Error(`Αδυναμία ανάλυσης infographic (${lastError || 'δοκίμασε ξανά'}).`);
}

/**
 * Converts any ready-made infographic ImageObject on the canvas into:
 * 1. Native editable vector cards & dividers (`StrokeObject[]`)
 * 2. Defringed transparent, cleanly cropped movable `ImageObject[]` sub-illustrations
 * 3. Pixel-aligned, auto-fitted editable `TextObject[]` in Akrivi font (with Greek AI-typo auto-fix).
 */
export async function decomposeInfographicImage(
  imgObj: ImageObject,
  onProgress?: (msg: string) => void,
  sharedOperationId?: string
): Promise<DecomposeInfographicResult> {
  onProgress?.('🖼️ Προετοιμασία εικόνας infographic σε υψηλή ανάλυση...');
  const srcUrl = imgObj.originalDataUrl || imgObj.dataUrl;
  const htmlImg = await loadHtmlImage(srcUrl);
  const { base64 } = await prepareInfographicJpegForGemini(htmlImg);

  const prompt = buildDecomposerPrompt();
  const ownsOp = !sharedOperationId;
  const opId = sharedOperationId || beginLogicalGeminiOperation('infographic_decompose');

  let rawText = '';
  let modelUsed = '';
  try {
    const out = await callDecomposerGeminiCascade(prompt, base64, opId, onProgress);
    rawText = out.rawText;
    modelUsed = out.modelUsed;
  } finally {
    if (ownsOp) {
      finishLogicalGeminiOperation();
    }
  }

  const { cards, dividers, blocks, illustrations } = parseDecomposerJson(rawText);
  if (blocks.length === 0 && illustrations.length === 0) {
    throw new Error('Δεν εντοπίστηκαν εξωτερικά κείμενα για αποσυναρμολόγηση σε αυτή την εικόνα.');
  }

  const baseZ = imgObj.zOrder ?? 1;
  onProgress?.(
    `✂️ Σύνθεση ${cards.length > 0 ? `${cards.length} καρτών, ` : ''}${Math.max(1, illustrations.length)} διάφανων εικόνων & ${blocks.length} κειμένων...`
  );

  const { canvas: erasedCanvas, erasedMask } = buildTextAndCardErasedCanvas(
    htmlImg,
    blocks,
    cards,
    dividers
  );
  const strokes = buildVectorCardAndDividerStrokes(cards, dividers, imgObj, imgObj.layerId, baseZ);
  const effectiveIllustrations =
    illustrations.length >= 2
      ? illustrations
      : illustrations.length === 0
        ? detectArtworkIslandsFromCanvas(erasedCanvas, erasedMask)
        : illustrations;

  const imageStartZ = baseZ + strokes.length + 1;
  const images = buildImagesFromDecomposedCanvas(
    erasedCanvas,
    imgObj,
    effectiveIllustrations,
    imageStartZ,
    erasedMask
  );
  const textStartZ = imageStartZ + images.length + 1;
  const texts = buildTextObjectsFromBlocks(blocks, imgObj, textStartZ);

  void import('../../features/admin/services/trafficService').then((m) =>
    m.trackAiAction('infographic')
  );
  return {
    strokes,
    images,
    texts,
    modelUsed,
    blockCount: texts.length,
    illustrationCount: images.length,
    cardCount: cards.length,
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
      text: polishChemicalAndGreekText(cur.text),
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
 * auto-detects Landscape vs Portrait orientation for the page, reconstructs editable
 * vector cards & dividers, splits distinct sub-illustrations into defringed transparent PNGs,
 * and returns pixel-aligned, auto-fitted editable TextObjects.
 */
async function decomposeSinglePreparedPage(args: {
  rawDataUrl: string;
  natW: number;
  natH: number;
  digitalPdfBlocks: DecomposedInfographicTextBlock[];
  fallbackTitle: string;
  currentOrientation: 'portrait' | 'landscape';
  layerId: string;
  baseZ: number;
  sharedOperationId: string;
  onProgress?: (msg: string) => void;
}): Promise<DecomposeInfographicFileResult> {
  const {
    rawDataUrl,
    natW,
    natH,
    digitalPdfBlocks,
    fallbackTitle,
    currentOrientation,
    layerId,
    baseZ,
    sharedOperationId,
    onProgress,
  } = args;

  // Auto-detect Landscape vs Portrait orientation so the infographic fills the page naturally!
  const desiredOrientation: 'landscape' | 'portrait' =
    natW > natH * 1.12 ? 'landscape' : natH > natW * 1.12 ? 'portrait' : currentOrientation;
  const targetPageW = desiredOrientation === 'landscape' ? A4_LONG_PX : A4_SHORT_PX;
  const targetPageH = desiredOrientation === 'landscape' ? A4_SHORT_PX : A4_LONG_PX;

  const padX = 24;
  const padY = 24;
  const maxW = Math.max(240, targetPageW - padX * 2);
  const maxH = Math.max(240, targetPageH - padY * 2);
  const fitScale = Math.min(maxW / natW, maxH / natH, 1.6);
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

  // Fast 0-AI path for digital PDFs with real selectable text layer + automatic artwork island splitting!
  if (digitalPdfBlocks.length >= 4) {
    onProgress?.(`⚡ Ψηφιακό PDF (${digitalPdfBlocks.length} κείμενα — 0 AI!)...`);
    const htmlImg = await loadHtmlImage(rawDataUrl);
    const { canvas: erasedCanvas, erasedMask } = buildTextAndCardErasedCanvas(
      htmlImg,
      digitalPdfBlocks,
      [],
      []
    );
    const detectedIslands = detectArtworkIslandsFromCanvas(erasedCanvas, erasedMask);
    const images = buildImagesFromDecomposedCanvas(
      erasedCanvas,
      baseImgObj,
      detectedIslands,
      baseZ + 1,
      erasedMask
    );
    const texts = buildTextObjectsFromBlocks(
      digitalPdfBlocks,
      baseImgObj,
      baseZ + images.length + 2
    );
    const titleBlk = digitalPdfBlocks.find((b) => b.role === 'title');
    return {
      strokes: [],
      images,
      texts,
      desiredOrientation,
      inferredTitle: (titleBlk?.text || fallbackTitle).split('\n')[0].slice(0, 48),
      usedAi: false,
      blockCount: texts.length,
      illustrationCount: images.length,
      cardCount: 0,
    };
  }

  // Image or scanned/raster PDF -> Gemini Vision decomposer (vector cards + defringed sub-illustrations + calibrated texts!)
  const aiRes = await decomposeInfographicImage(baseImgObj, onProgress, sharedOperationId);
  const firstHeading = aiRes.texts[0]?.text?.split('\n')[0]?.slice(0, 48) || fallbackTitle;
  return {
    strokes: aiRes.strokes,
    images: aiRes.images,
    texts: aiRes.texts,
    desiredOrientation,
    inferredTitle: firstHeading,
    usedAi: true,
    blockCount: aiRes.blockCount,
    illustrationCount: aiRes.illustrationCount,
    cardCount: aiRes.cardCount,
  };
}

/**
 * Imports a ready-made Infographic file (`.pdf` up to `maxPages` pages, or image `.png`/`.jpg`/`.webp`),
 * auto-detects Landscape vs Portrait orientation per page, reconstructs editable vector cards & dividers,
 * splits distinct sub-illustrations into defringed transparent PNGs, and returns pixel-aligned editable TextObjects.
 */
export async function decomposeInfographicFilePages(
  file: File,
  currentOrientation: 'portrait' | 'landscape',
  layerId: string,
  baseZ: number,
  onProgress?: (msg: string) => void,
  maxPages = 4
): Promise<DecomposeInfographicFileResult[]> {
  const lower = file.name.toLowerCase();
  const isPdf = lower.endsWith('.pdf') || file.type === 'application/pdf';
  const fallbackTitle = file.name.replace(/\.[^.]+$/, '').slice(0, 48) || 'Infographic';
  const sharedOperationId = beginLogicalGeminiOperation('infographic_decompose');

  try {
    if (isPdf) {
      onProgress?.('📄 Ανάγνωση PDF Infographic σε υψηλή ανάλυση...');
      const pdfjsLib = await import('pdfjs-dist');
      if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
        pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
          'pdfjs-dist/build/pdf.worker.min.mjs',
          import.meta.url
        ).toString();
      }
      const buf = await file.arrayBuffer();
      const pdfDoc = await pdfjsLib.getDocument({ data: buf }).promise;
      const pageCount = Math.max(1, Math.min(pdfDoc.numPages || 1, maxPages));

      const preparedPages: Array<{
        rawDataUrl: string;
        natW: number;
        natH: number;
        digitalPdfBlocks: DecomposedInfographicTextBlock[];
      }> = [];

      try {
        for (let pNum = 1; pNum <= pageCount; pNum++) {
          if (pageCount > 1) {
            onProgress?.(`📄 Ανάγνωση σελίδας ${pNum}/${pageCount} του PDF Infographic...`);
          }
          const pdfPage = await pdfDoc.getPage(pNum);
          const baseVp = pdfPage.getViewport({ scale: 1 });
          const renderScale = Math.min(
            3.0,
            Math.max(1.5, 2200 / Math.max(1, baseVp.width, baseVp.height))
          );
          const vp = pdfPage.getViewport({ scale: renderScale });

          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(vp.width));
          canvas.height = Math.max(1, Math.round(vp.height));
          const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error('Canvas 2D context unavailable');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await pdfPage.render({ canvasContext: ctx, viewport: vp }).promise;

          let digitalPdfBlocks: DecomposedInfographicTextBlock[] = [];
          try {
            digitalPdfBlocks = await extractDigitalPdfInfographicBlocks(pdfPage, vp);
          } catch {
            digitalPdfBlocks = [];
          }

          preparedPages.push({
            rawDataUrl: canvas.toDataURL('image/jpeg', 0.94),
            natW: canvas.width,
            natH: canvas.height,
            digitalPdfBlocks,
          });
        }
      } finally {
        await pdfDoc.destroy();
      }

      const outResults: DecomposeInfographicFileResult[] = [];
      for (let idx = 0; idx < preparedPages.length; idx++) {
        const pg = preparedPages[idx];
        const pagePrefix =
          preparedPages.length > 1 ? `[Σελίδα ${idx + 1}/${preparedPages.length}] ` : '';
        const res = await decomposeSinglePreparedPage({
          rawDataUrl: pg.rawDataUrl,
          natW: pg.natW,
          natH: pg.natH,
          digitalPdfBlocks: pg.digitalPdfBlocks,
          fallbackTitle:
            preparedPages.length > 1 ? `${fallbackTitle} (${idx + 1})` : fallbackTitle,
          currentOrientation,
          layerId: idx === 0 ? layerId : 'layer-1',
          baseZ: idx === 0 ? baseZ : 1,
          sharedOperationId,
          onProgress: onProgress ? (m) => onProgress(`${pagePrefix}${m}`) : undefined,
        });
        outResults.push(res);
      }
      return outResults;
    }

    onProgress?.('🖼️ Φόρτωση εικόνας Infographic...');
    const rawDataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () =>
        typeof reader.result === 'string'
          ? resolve(reader.result)
          : reject(new Error('Αδυναμία ανάγνωσης αρχείου.'));
      reader.onerror = () => reject(new Error('Αδυναμία ανάγνωσης αρχείου.'));
      reader.readAsDataURL(file);
    });
    const probeImg = await loadHtmlImage(rawDataUrl);
    const natW = Math.max(1, probeImg.naturalWidth || probeImg.width);
    const natH = Math.max(1, probeImg.naturalHeight || probeImg.height);

    const single = await decomposeSinglePreparedPage({
      rawDataUrl,
      natW,
      natH,
      digitalPdfBlocks: [],
      fallbackTitle,
      currentOrientation,
      layerId,
      baseZ,
      sharedOperationId,
      onProgress,
    });
    return [single];
  } finally {
    finishLogicalGeminiOperation();
  }
}

export async function decomposeInfographicFile(
  file: File,
  currentOrientation: 'portrait' | 'landscape',
  layerId: string,
  baseZ: number,
  onProgress?: (msg: string) => void
): Promise<DecomposeInfographicFileResult> {
  const pages = await decomposeInfographicFilePages(
    file,
    currentOrientation,
    layerId,
    baseZ,
    onProgress,
    1
  );
  return pages[0];
}
