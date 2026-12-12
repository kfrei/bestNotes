import type { ImageObject, NotePage, StrokeObject, TextFontStyle, TextObject } from '../../types/note';
import {
  beginLogicalGeminiOperation,
  callGeminiViaCloudProxy,
  finishLogicalGeminiOperation,
  GEMINI_CLOUD_PROXY_SENTINEL,
  readStoredUserByokGeminiKey,
} from '../../services/ai/geminiClientProxy';
import { loadLibraryCatalogs } from '../../data/lazyLibraryCatalogs';
import {
  getLocalizedStemVectorUrl,
  hasBakedGreekRasterText,
} from '../../i18n/manifests/greekBakedRasterAssets';
import { normalizeGreekSearchText } from '../../utils/search/greekSmartNotebookSearch';

export type InfographicStyle = 'studio' | 'ink' | 'vintage';

export interface InfographicPageAnalysis {
  isEmptyPage: boolean;
  titleText: string;
  titleBottomY: number;
  titleFontFamily?: TextFontStyle;
  selectedTitleTextIds: string[];
}

export interface GeneratedInfographicResult {
  strokes: StrokeObject[];
  texts: TextObject[];
  images: ImageObject[];
  modelUsed: string;
}

interface RawInfographicExample {
  heading?: string;
  caption?: string;
  libraryAssetId?: string;
  svgMarkup?: string;
  labels?: Array<{ text?: string; rx?: number; ry?: number; color?: string }>;
}

interface MatchedLibraryAsset {
  id: string;
  title: string;
  url: string;
  isVector: boolean;
}

const STOP_WORDS = new Set([
  'ο', 'η', 'το', 'οι', 'τα', 'του', 'της', 'των', 'τον', 'την', 'τους', 'τις',
  'και', 'κι', 'με', 'σε', 'απο', 'για', 'που', 'στη', 'στο', 'στην', 'στον', 'στα', 'στις', 'στους',
  'ενα', 'μια', 'ενας', '1ος', '2ος', '3ος', 'α', 'β', 'γ',
  'the', 'a', 'an', 'of', 'and', 'in', 'on', 'to', 'for', 'with', 'from', 'by', 'is', 'are', '1st', '2nd', '3rd',
]);

async function findMatchingLibraryAssetsForTopic(
  title: string,
  locale: 'el' | 'en'
): Promise<MatchedLibraryAsset[]> {
  try {
    const { scienceCatalog } = await loadLibraryCatalogs();
    const normTitle = normalizeGreekSearchText(title);
    const rawTokens = normTitle
      .split(/[\s,.;:!?()\-–—/]+/)
      .map((t) => t.trim())
      .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

    if (rawTokens.length === 0) return [];

    // Generate short stems (first 4-5 chars) so Greek inflections match reliably (e.g. βάσεις <-> βάση <-> βασικό)
    const tokenStems = rawTokens.map((tok) => ({
      full: tok,
      stem: tok.length >= 5 ? tok.slice(0, tok.length - 2) : tok.length === 4 ? tok.slice(0, 3) : tok,
    }));

    const scored: Array<{ asset: MatchedLibraryAsset; score: number }> = [];

    for (const item of scienceCatalog) {
      if (!item.url) continue;
      if (locale !== 'el' && hasBakedGreekRasterText(item.url)) continue;

      const normItemTitle = normalizeGreekSearchText(item.title || '');
      const normChapter = normalizeGreekSearchText(item.chapterTitle || '');
      const normEng = normalizeGreekSearchText(item.englishKey || '');
      const normTags = (item.tags || []).map((t) => normalizeGreekSearchText(t));

      let score = 0;
      for (const { full, stem } of tokenStems) {
        if (normItemTitle.includes(full) || normEng.includes(full)) {
          score += 12;
        } else if (stem.length >= 3 && (normItemTitle.includes(stem) || normEng.includes(stem))) {
          score += 7;
        }

        if (normTags.some((tg) => tg === full || tg.includes(full))) {
          score += 9;
        } else if (stem.length >= 3 && normTags.some((tg) => tg.includes(stem))) {
          score += 5;
        }

        if (normChapter.includes(full)) {
          score += 4;
        } else if (stem.length >= 3 && normChapter.includes(stem)) {
          score += 2;
        }
      }

      if (score >= 7) {
        const isVector = item.url.endsWith('.svg');
        if (isVector) score += 4; // Prefer crisp native vector SVGs
        scored.push({
          score,
          asset: {
            id: item.id,
            title: item.title,
            url: getLocalizedStemVectorUrl(item.url, locale),
            isVector,
          },
        });
      }
    }

    scored.sort((a, b) => b.score - a.score);
    const seenUrls = new Set<string>();
    const out: MatchedLibraryAsset[] = [];
    for (const entry of scored) {
      if (seenUrls.has(entry.asset.url)) continue;
      seenUrls.add(entry.asset.url);
      out.push(entry.asset);
      if (out.length >= 8) break;
    }
    return out;
  } catch {
    return [];
  }
}

function probeImageNaturalDimensions(
  url: string
): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve({ width: 260, height: 150 });
      return;
    }
    const img = new Image();
    const timer = window.setTimeout(() => resolve({ width: 260, height: 150 }), 2500);
    img.onload = () => {
      window.clearTimeout(timer);
      const w = img.naturalWidth || img.width || 260;
      const h = img.naturalHeight || img.height || 150;
      resolve({ width: w, height: h });
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve({ width: 260, height: 150 });
    };
    img.src = url;
  });
}

interface RawInfographicSpotlight {
  heading?: string;
  libraryAssetId?: string;
  svgMarkup?: string;
  bullets?: string[];
}

interface RawInfographicPlan {
  title?: string;
  definitionLabel?: string;
  definitionText?: string;
  formula?: string;
  examples?: RawInfographicExample[];
  spotlight?: RawInfographicSpotlight;
  keyPoints?: Array<{ heading?: string; body?: string }>;
  takeaway?: string;
}

/**
 * Inspects the active page to extract the selected title text and determine whether
 * the page is effectively empty (only the title + optional title box) or already has content.
 */
export function analyzePageOccupancyForInfographic(
  page: NotePage,
  selectedTextId: string | null,
  selectedLassoTextIds: string[],
  editingTextId: string | null,
  selectedStrokeIds: string[]
): InfographicPageAnalysis {
  const txtIdSet = new Set<string>();
  if (selectedTextId) txtIdSet.add(selectedTextId);
  if (editingTextId) txtIdSet.add(editingTextId);
  for (const id of selectedLassoTextIds || []) {
    if (id) txtIdSet.add(id);
  }

  const allTexts = page.texts || [];
  const selectedTexts = allTexts.filter((t) => txtIdSet.has(t.id) && (t.text || '').trim().length > 0);
  selectedTexts.sort((a, b) => a.y - b.y || a.x - b.x);

  const titleText = selectedTexts
    .map((t) => (t.text || '').trim())
    .filter(Boolean)
    .join(' ')
    .trim();

  let titleBottomY = 120;
  if (selectedTexts.length > 0) {
    titleBottomY = Math.max(
      ...selectedTexts.map((t) => {
        const lineCount = Math.max(1, (t.text || '').split(/\r?\n/).length);
        const fs = t.fontSize || 24;
        return t.y + lineCount * fs * 1.35 + 14;
      })
    );
  }

  const selectedStrokeSet = new Set(selectedStrokeIds || []);
  // Also consider any title-box stroke wrapping the selected text as part of the title
  const otherTexts = allTexts.filter((t) => !txtIdSet.has(t.id) && (t.text || '').trim().length > 0);
  const otherImages = page.images || [];
  const otherStrokes = (page.strokes || []).filter((s) => {
    if (selectedStrokeSet.has(s.id)) return false;
    if (s.shapeType === 'title-box' && selectedTexts.length > 0) {
      let minY = Infinity;
      let maxY = -Infinity;
      for (const p of s.points || []) {
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }
      const t0 = selectedTexts[0];
      if (t0 && t0.y >= minY - 24 && t0.y <= maxY + 24) {
        if (maxY + 12 > titleBottomY) titleBottomY = maxY + 12;
        return false;
      }
    }
    return true;
  });

  const isEmptyPage =
    otherTexts.length === 0 && otherImages.length === 0 && otherStrokes.length <= 2;

  return {
    isEmptyPage,
    titleText,
    titleBottomY: Math.min(340, Math.max(96, Math.round(titleBottomY))),
    titleFontFamily: selectedTexts[0]?.fontFamily,
    selectedTitleTextIds: selectedTexts.map((t) => t.id),
  };
}

interface StylePalette {
  titleStroke: string;
  titleFill: string;
  titleText: string;
  cardStroke: string;
  cardFill: string;
  cardTransparency: number;
  accentText: string;
  bodyText: string;
  formulaStroke: string;
  formulaFill: string;
  formulaText: string;
  takeawayStroke: string;
  takeawayFill: string;
  takeawayText: string;
  fontFamily: TextFontStyle;
}

const STYLE_PALETTES: Record<InfographicStyle, StylePalette> = {
  studio: {
    titleStroke: '#2563eb',
    titleFill: '#2563eb',
    titleText: '#1d4ed8',
    cardStroke: '#64748b',
    cardFill: '#93c5fd',
    cardTransparency: 93, // 93% transparent -> 7% airy soft-blue tint over warm paper
    accentText: '#1d4ed8',
    bodyText: '#1b2a4a',
    formulaStroke: '#2563eb',
    formulaFill: '#2563eb',
    formulaText: '#1e3a8a',
    takeawayStroke: '#d97706',
    takeawayFill: '#f59e0b',
    takeawayText: '#78350f',
    fontFamily: 'marker',
  },
  ink: {
    titleStroke: '#1b2a4a',
    titleFill: '#1b2a4a',
    titleText: '#1b2a4a',
    cardStroke: '#334155',
    cardFill: '#cbd5e1',
    cardTransparency: 96, // 96% transparent -> ultra-clean notebook outline
    accentText: '#1b2a4a',
    bodyText: '#0f172a',
    formulaStroke: '#334155',
    formulaFill: '#64748b',
    formulaText: '#0f172a',
    takeawayStroke: '#334155',
    takeawayFill: '#64748b',
    takeawayText: '#0f172a',
    fontFamily: 'niki',
  },
  vintage: {
    titleStroke: '#7c4d2b',
    titleFill: '#9c6644',
    titleText: '#4a2c16',
    cardStroke: '#8c5a32',
    cardFill: '#c89f72',
    cardTransparency: 89, // 89% transparent -> 11% warm antique parchment wash
    accentText: '#6f4518',
    bodyText: '#3e2311',
    formulaStroke: '#8c5a32',
    formulaFill: '#b08968',
    formulaText: '#4a2c16',
    takeawayStroke: '#8c5a32',
    takeawayFill: '#c89f72',
    takeawayText: '#4a2c16',
    fontFamily: 'calligraphic',
  },
};

function buildInfographicPrompt(
  title: string,
  style: InfographicStyle,
  locale: 'el' | 'en',
  libraryAssets: MatchedLibraryAsset[]
): string {
  const langRule =
    locale === 'el'
      ? 'CRITICAL LANGUAGE RULE: Write ALL text fields in natural, school-friendly GREEK using ONLY native Greek Unicode letters (Α-Ω, α-ω, ά, έ, ή, ί, ό, ύ, ώ). NEVER write Greeklish / Latin transliteration (NEVER write "ORISMOS", "Oi vaseis", "profulaxeis" — ALWAYS write "ΟΡΙΣΜΟΣ", "Οι βάσεις", "Προφυλάξεις")! Strip Greek accents/tonos ONLY on ALL-CAPS section labels (e.g. ΟΡΙΣΜΟΣ).'
      : 'Write ALL text fields in natural, concise, school-friendly ENGLISH.';

  const svgStyleInstructions =
    style === 'vintage'
      ? `VINTAGE HAND-DRAWN SKETCHBOOK STYLE (Da Vinci / antique textbook engraving):
- Draw expressive, organic hand-drawn sketches using smooth cubic/quadratic Bezier curves (<path d="M... Q... C...">) instead of rigid boxes.
- Use warm sepia ink strokes: stroke="#5c3a21" or "#4a2c16", stroke-width="1.8" to "2.4", stroke-linecap="round", stroke-linejoin="round".
- Add delicate hand-drawn parallel cross-hatching lines (<line ... stroke="#7c4d2b" stroke-width="0.9" opacity="0.45"/>) for 3D shading and texture.
- Use warm antique parchment fills: "#e6ccb2", "#ddb892", "#f3e7cf", and muted burgundy "#9b2226" for force/motion emphasis arrows.
- Make each sketch genuinely illustrative, charming, and unmistakably hand-sketched.`
      : style === 'ink'
      ? `MONOCHROME INK NOTEBOOK STYLE:
- Draw crisp, clean schematic outlines using stroke="#1b2a4a", stroke-width="2.1", stroke-linecap="round", stroke-linejoin="round".
- Use only monochrome fills: "#e2e8f0", "#cbd5e1", "#f8fafc", and "#334155" for arrows/highlights.
- No bright colors; clean textbook line-art look.`
      : `WARM STUDIO NOTES OUTLINE STYLE:
- Draw clean, friendly educational outline diagrams using stroke="#1b2a4a", stroke-width="2.2", stroke-linecap="round", stroke-linejoin="round".
- Use soft pastel fills ("#dbeafe", "#fed7aa", "#dcfce7", "#fef3c7") and clear accent arrows ("#2563eb" blue, "#dc2626" red, "#059669" green).
- Keep shapes crisp, uncluttered, and easy to read on warm cream grid paper.`;

  const librarySection =
    libraryAssets.length > 0
      ? `\nAVAILABLE CURATED LIBRARY ILLUSTRATIONS (STRONGLY PREFERRED — MUCH HIGHER QUALITY THAN RAW SVG!):
${libraryAssets.map((a) => `- id: "${a.id}" | title: "${a.title}"`).join('\n')}
RULE: Whenever any of the above library illustrations fit the topic, PICK UP TO 3 DISTINCT "libraryAssetId" values (2 for "examples" and 1 for "spotlight"), set "svgMarkup": "" and "labels": [], and write "heading", "caption", and "bullets" to clearly explain those exact illustrations! Only write custom "svgMarkup" if NONE of the library items fit.\n`
      : '';

  return `You are an expert STEM & Humanities visual educator creating a rich, well-balanced, 1-page editable A4 educational infographic for the topic: "${title}".

${langRule}
${librarySection}
Return ONLY valid JSON (no markdown fences, no commentary) matching this exact schema:
{
  "title": "Clean concise topic title",
  "definitionLabel": "Short uppercase section label (e.g. ΟΡΙΣΜΟΣ or DEFINITION)",
  "definitionText": "2-3 clear, informative sentences explaining the core concept (max 250 chars)",
  "formula": "Optional key formula or core rule in plain Unicode (e.g. ΣF = 0 ⇔ u = σταθερή, or empty string if non-STEM)",
  "examples": [
    {
      "heading": "Short example 1 title (3-6 words)",
      "caption": "1-2 short crisp sentences explaining what the illustration shows (max 110 chars)",
      "libraryAssetId": "Optional exact id from AVAILABLE CURATED LIBRARY ILLUSTRATIONS above (or empty string)",
      "svgMarkup": "Leave empty if libraryAssetId is set; otherwise <svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 260 150'>...</svg>",
      "labels": [
        { "text": "Short label (only if svgMarkup is used)", "rx": 0.72, "ry": 0.25, "color": "#2563eb" }
      ]
    },
    {
      "heading": "Short example 2 title (3-6 words)",
      "caption": "1-2 short crisp sentences explaining what the illustration shows (max 110 chars)",
      "libraryAssetId": "Optional exact id from AVAILABLE CURATED LIBRARY ILLUSTRATIONS above (or empty string)",
      "svgMarkup": "Leave empty if libraryAssetId is set; otherwise <svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 260 150'>...</svg>",
      "labels": []
    }
  ],
  "spotlight": {
    "heading": "3rd section title (e.g. Κλίμακα pH & Δείκτες or In Practice / Experiment — 3-6 words)",
    "libraryAssetId": "Optional 3rd distinct exact id from AVAILABLE CURATED LIBRARY ILLUSTRATIONS above (or empty string)",
    "svgMarkup": "Leave empty if libraryAssetId is set; otherwise <svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 260 150'>...</svg>",
    "bullets": [
      "Short crisp fact 1 (max 78 chars)",
      "Short crisp fact 2 (max 78 chars)",
      "Short crisp fact 3 (max 78 chars)"
    ]
  },
  "keyPoints": [
    { "heading": "Short point 1 (2-4 words)", "body": "1-2 crisp lines (max 92 chars)" },
    { "heading": "Short point 2 (2-4 words)", "body": "1-2 crisp lines (max 92 chars)" },
    { "heading": "Short point 3 (2-4 words)", "body": "1-2 crisp lines (max 92 chars)" }
  ],
  "takeaway": "1 memorable summary sentence starting with 💡 (max 125 chars)"
}

CRITICAL SVG ILLUSTRATION RULES:
1. Provide EXACTLY 2 distinct, rich, textbook-quality visual examples in "examples", each with a recognizable, detailed <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 150">...</svg> illustration (22–50 clean SVG primitives: curved <path> silhouettes, glass reflections, liquid meniscuses, rising bubbles, molecular/particle dots, directional arrows with triangular arrowheads, surface textures — NEVER draw lazy abstract circles or 4-line boxes!).
2. DO NOT put <text> elements inside "svgMarkup"! Keep all text labels outside the SVG in the "labels" array (1–2 very short labels per sketch, placed in clear open space near the edges rx in 0.72..0.88 or 0.04..0.18, ry in 0.12..0.78 so they never cover the drawing) so the user can edit every label directly on the canvas!
3. Keep the illustration well-centered inside x=24..236, y=14..136 with a transparent background (NO full background rect).
4. ${svgStyleInstructions}`;
}

function sanitizeSvgToDataUrl(rawSvg: string): string | null {
  const trimmed = (rawSvg || '').trim();
  const match = trimmed.match(/<svg[\s\S]*?<\/svg>/i);
  if (!match) return null;
  let svg = match[0];
  // Strip any unsafe tags or event handlers
  svg = svg
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  if (!/xmlns\s*=/i.test(svg)) {
    svg = svg.replace(/<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  if (!/viewBox\s*=/i.test(svg)) {
    svg = svg.replace(/<svg/i, '<svg viewBox="0 0 260 150"');
  }
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function makeRectStroke(
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  strokeColor: string,
  fillColor: string,
  fillTransparency: number,
  layerId: string,
  zOrder: number,
  shapeType: 'rectangle' | 'title-box' = 'rectangle',
  width = 2,
  cornerRadius = 10
): StrokeObject {
  const x2 = x + w;
  const y2 = y + h;
  if (shapeType === 'title-box' || cornerRadius <= 0) {
    return {
      id,
      tool: 'pen',
      color: strokeColor,
      width,
      opacity: 1,
      layerId,
      isShape: true,
      shapeType,
      fillStyle: shapeType === 'title-box' ? 'gradient' : 'solid',
      fillColor,
      fillTransparency,
      zOrder,
      points: [
        { x, y, pressure: 0.5, smooth: false, twist: 999 },
        { x: x2, y, pressure: 0.5, smooth: false },
        { x: x2, y: y2, pressure: 0.5, smooth: false },
        { x, y: y2, pressure: 0.5, smooth: false },
        { x, y, pressure: 0.5, smooth: false, twist: 999 },
      ],
    };
  }

  // Smooth lightly-rounded rectangle using exact cubic Bézier quarter-circle corners
  const r = Math.min(cornerRadius, w * 0.25, h * 0.45);
  const k = Math.round(r * 0.55228475 * 100) / 100;
  return {
    id,
    tool: 'pen',
    color: strokeColor,
    width,
    opacity: 1,
    layerId,
    isShape: true,
    shapeType: 'polygon',
    fillStyle: 'solid',
    fillColor,
    fillTransparency,
    zOrder,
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
}

function wrapTextLines(text: string, maxCharsPerLine: number): string {
  const words = (text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if (!current) {
      current = w;
    } else if (current.length + 1 + w.length <= maxCharsPerLine) {
      current += ' ' + w;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines.join('\n');
}

async function buildCanvasObjectsFromPlan(
  plan: RawInfographicPlan,
  args: {
    fallbackTitle: string;
    style: InfographicStyle;
    locale: 'el' | 'en';
    pageWidth: number;
    pageHeight: number;
    startY: number;
    includeTitleBanner: boolean;
    overrideFontFamily?: TextFontStyle;
    libraryAssetMap: Map<string, MatchedLibraryAsset>;
    layerId: string;
    baseZOrder: number;
  }
): Promise<{ strokes: StrokeObject[]; texts: TextObject[]; images: ImageObject[] }> {
  const {
    fallbackTitle,
    style,
    locale,
    pageWidth,
    pageHeight,
    includeTitleBanner,
    overrideFontFamily,
    libraryAssetMap,
    layerId,
    baseZOrder,
  } = args;

  const pal = STYLE_PALETTES[style];
  const rawTitleFont: TextFontStyle = overrideFontFamily || pal.fontFamily;
  // Normalize 'calligraphic-bold' -> 'calligraphic' for body copy so ONLY headings/titles are bold
  const resolvedBodyFontFamily: TextFontStyle =
    rawTitleFont === 'calligraphic-bold' ? 'calligraphic' : rawTitleFont;
  const resolvedHeadingFontFamily: TextFontStyle = rawTitleFont;
  const uid = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
  const strokes: StrokeObject[] = [];
  const texts: TextObject[] = [];
  const images: ImageObject[] = [];
  let strokeZ = baseZOrder;
  let imageZ = baseZOrder + 30;
  let textZ = baseZOrder + 60;

  const marginX = 42;
  const contentW = Math.max(520, pageWidth - marginX * 2);
  let cursorY = includeTitleBanner ? 44 : args.startY;

  // 1. Optional Title Box Banner (used when creating on a fresh new page)
  if (includeTitleBanner) {
    const titleStr = (plan.title || fallbackTitle).trim();
    const bannerH = 58;
    strokes.push(
      makeRectStroke(
        `info-title-box-${uid}`,
        marginX,
        cursorY,
        contentW,
        bannerH,
        pal.titleStroke,
        pal.titleFill,
        style === 'ink' ? 92 : 84,
        layerId,
        strokeZ++,
        'title-box',
        2.2
      )
    );
    texts.push({
      id: `info-title-txt-${uid}`,
      x: marginX + 20,
      y: cursorY + 13,
      boxWidth: contentW - 40,
      text: titleStr,
      color: pal.titleText,
      fontSize: 26,
      bold: true,
      textAlign: 'center',
      fontFamily: resolvedHeadingFontFamily,
      layerId,
      zOrder: textZ++,
    });
    cursorY += bannerH + 22;
  }

  const isTallPortraitPage = pageHeight >= 960;
  const sectionGap = isTallPortraitPage ? 32 : 22;

  // 2. Definition + Formula Card (Full-width airy top card)
  const defLabel = (plan.definitionLabel || (locale === 'el' ? 'ΟΡΙΣΜΟΣ' : 'DEFINITION'))
    .trim()
    .toUpperCase();
  const defWrapped = wrapTextLines(plan.definitionText || '', Math.floor((contentW - 48) / 9.2));
  const defLineCount = Math.max(1, defWrapped.split('\n').length);
  const hasFormula = Boolean((plan.formula || '').trim());
  const defCardH = Math.max(108, 46 + defLineCount * 25 + (hasFormula ? 56 : 18));

  strokes.push(
    makeRectStroke(
      `info-def-card-${uid}`,
      marginX,
      cursorY,
      contentW,
      defCardH,
      pal.cardStroke,
      pal.cardFill,
      pal.cardTransparency,
      layerId,
      strokeZ++,
      'rectangle',
      1.6
    )
  );
  texts.push({
    id: `info-def-lbl-${uid}`,
    x: marginX + 20,
    y: cursorY + 12,
    text: defLabel,
    color: pal.accentText,
    fontSize: 15,
    bold: true,
    fontFamily: resolvedHeadingFontFamily,
    layerId,
    zOrder: textZ++,
  });
  texts.push({
    id: `info-def-body-${uid}`,
    x: marginX + 20,
    y: cursorY + 38,
    boxWidth: contentW - 40,
    text: defWrapped,
    color: pal.bodyText,
    fontSize: 18,
    bold: false,
    fontFamily: resolvedBodyFontFamily,
    layerId,
    zOrder: textZ++,
  });

  if (hasFormula) {
    const fW = Math.min(contentW - 64, Math.max(240, (plan.formula!.trim().length + 6) * 11));
    const fX = Math.round(marginX + (contentW - fW) / 2);
    const fY = cursorY + defCardH - 48;
    strokes.push(
      makeRectStroke(
        `info-formula-box-${uid}`,
        fX,
        fY,
        fW,
        34,
        pal.formulaStroke,
        pal.formulaFill,
        86,
        layerId,
        strokeZ++,
        'rectangle',
        1.6
      )
    );
    texts.push({
      id: `info-formula-txt-${uid}`,
      x: fX + 10,
      y: fY + 6,
      boxWidth: fW - 20,
      text: plan.formula!.trim(),
      color: pal.formulaText,
      fontSize: 17,
      bold: true,
      textAlign: 'center',
      fontFamily: 'sans',
      layerId,
      zOrder: textZ++,
    });
  }

  cursorY += defCardH + sectionGap;

  // 3. Two Visual Example Cards Side-by-Side (Library Illustrations FIRST, with crisp SVG fallback!)
  const examples = Array.isArray(plan.examples) ? plan.examples.slice(0, 2) : [];
  if (examples.length > 0) {
    const colGap = 24;
    const colW = Math.floor((contentW - colGap) / 2);
    const maxSketchW = Math.min(colW - 32, 300);
    const maxSketchH = isTallPortraitPage ? 186 : 154;
    const exCardH = maxSketchH + 120;

    // Pre-probe natural aspect ratios for any chosen library illustrations in parallel
    const probedDims = await Promise.all(
      examples.map(async (ex) => {
        const libAsset = ex.libraryAssetId ? libraryAssetMap.get(ex.libraryAssetId.trim()) : undefined;
        if (libAsset) {
          return probeImageNaturalDimensions(libAsset.url);
        }
        return { width: 260, height: 150 };
      })
    );

    examples.forEach((ex, idx) => {
      const cardX = marginX + idx * (colW + colGap);
      strokes.push(
        makeRectStroke(
          `info-ex-card-${idx}-${uid}`,
          cardX,
          cursorY,
          colW,
          exCardH,
          pal.cardStroke,
          pal.cardFill,
          pal.cardTransparency,
          layerId,
          strokeZ++,
          'rectangle',
          1.6
        )
      );
      texts.push({
        id: `info-ex-head-${idx}-${uid}`,
        x: cardX + 18,
        y: cursorY + 14,
        boxWidth: colW - 36,
        text: `${idx + 1}. ${(ex.heading || '').trim()}`,
        color: pal.accentText,
        fontSize: 16,
        bold: true,
        fontFamily: resolvedHeadingFontFamily,
        layerId,
        zOrder: textZ++,
      });

      const libAsset = ex.libraryAssetId ? libraryAssetMap.get(ex.libraryAssetId.trim()) : undefined;
      const nat = probedDims[idx] || { width: 260, height: 150 };
      const scale = Math.min(maxSketchW / Math.max(1, nat.width), maxSketchH / Math.max(1, nat.height));
      const drawW = Math.max(80, Math.round(nat.width * scale));
      const drawH = Math.max(60, Math.round(nat.height * scale));
      const imgX = Math.round(cardX + (colW - drawW) / 2);
      const imgY = Math.round(cursorY + 44 + (maxSketchH - drawH) / 2);

      if (libAsset) {
        images.push({
          id: `info-ex-img-${idx}-${uid}`,
          x: imgX,
          y: imgY,
          width: drawW,
          height: drawH,
          naturalWidth: nat.width,
          naturalHeight: nat.height,
          dataUrl: libAsset.url,
          originalDataUrl: libAsset.url,
          layerId,
          zOrder: imageZ++,
        });
      } else {
        const svgDataUrl = sanitizeSvgToDataUrl(ex.svgMarkup || '');
        if (svgDataUrl) {
          images.push({
            id: `info-ex-img-${idx}-${uid}`,
            x: imgX,
            y: imgY,
            width: drawW,
            height: drawH,
            naturalWidth: 260,
            naturalHeight: 150,
            dataUrl: svgDataUrl,
            originalDataUrl: svgDataUrl,
            layerId,
            zOrder: imageZ++,
          });
        }

        // Independent editable text labels positioned over/beside custom SVG sketches
        if (Array.isArray(ex.labels)) {
          ex.labels.slice(0, 2).forEach((lbl, lIdx) => {
            const tStr = (lbl.text || '').trim();
            if (!tStr) return;
            const rx = typeof lbl.rx === 'number' ? Math.max(0.04, Math.min(0.84, lbl.rx)) : 0.72;
            const ry = typeof lbl.ry === 'number' ? Math.max(0.1, Math.min(0.82, lbl.ry)) : 0.22;
            texts.push({
              id: `info-ex-lbl-${idx}-${lIdx}-${uid}`,
              x: Math.round(imgX + rx * drawW),
              y: Math.round(imgY + ry * drawH),
              text: tStr,
              color:
                style === 'ink'
                  ? '#1b2a4a'
                  : style === 'vintage'
                  ? '#7c4d2b'
                  : lbl.color || pal.accentText,
              fontSize: 15,
              bold: true,
              fontFamily: resolvedHeadingFontFamily,
              layerId,
              zOrder: textZ++,
            });
          });
        }
      }

      const capWrapped = wrapTextLines(ex.caption || '', Math.floor((colW - 36) / 8.8));
      texts.push({
        id: `info-ex-cap-${idx}-${uid}`,
        x: cardX + 18,
        y: cursorY + 44 + maxSketchH + 10,
        boxWidth: colW - 36,
        text: capWrapped,
        color: pal.bodyText,
        fontSize: 15,
        bold: false,
        textAlign: 'center',
        fontFamily: resolvedBodyFontFamily,
        layerId,
        zOrder: textZ++,
      });
    });

    cursorY += exCardH + sectionGap;
  }

  // 3B. Spotlight Section (3rd Visual Illustration + 3 Crisp Bullets) on portrait A4 pages so the full page fills gracefully!
  const spotlight = plan.spotlight;
  const hasSpotlightContent =
    spotlight &&
    ((spotlight.bullets && spotlight.bullets.length > 0) ||
      spotlight.libraryAssetId ||
      spotlight.svgMarkup);
  if (hasSpotlightContent && cursorY + 215 <= pageHeight - 190) {
    const spotLibAsset = spotlight.libraryAssetId
      ? libraryAssetMap.get(spotlight.libraryAssetId.trim())
      : undefined;
    const spotSvgUrl = !spotLibAsset ? sanitizeSvgToDataUrl(spotlight.svgMarkup || '') : null;
    const hasSpotImg = Boolean(spotLibAsset || spotSvgUrl);
    const spotImgMaxW = 246;
    const textColX = hasSpotImg ? marginX + spotImgMaxW + 36 : marginX + 20;
    const textColW = marginX + contentW - textColX - 20;
    const spotHeading = (spotlight.heading || '').trim();
    const bullets = Array.isArray(spotlight.bullets) ? spotlight.bullets.slice(0, 3) : [];
    const wrappedBullets = bullets
      .map((bTxt) => (bTxt || '').trim())
      .filter(Boolean)
      .map((cleanB) => wrapTextLines(`• ${cleanB}`, Math.floor(textColW / 8.8)));
    const totalBulletsH = wrappedBullets.reduce(
      (sum, wb) => sum + Math.max(1, wb.split('\n').length) * 23 + 11,
      0
    );
    const spotH = Math.max(214, (spotHeading ? 52 : 24) + totalBulletsH + 14);

    strokes.push(
      makeRectStroke(
        `info-spot-card-${uid}`,
        marginX,
        cursorY,
        contentW,
        spotH,
        pal.cardStroke,
        pal.cardFill,
        pal.cardTransparency,
        layerId,
        strokeZ++,
        'rectangle',
        1.6
      )
    );

    const spotImgMaxH = spotH - 36;
    if (hasSpotImg) {
      const nat = spotLibAsset
        ? await probeImageNaturalDimensions(spotLibAsset.url)
        : { width: 260, height: 150 };
      const sc = Math.min(spotImgMaxW / Math.max(1, nat.width), spotImgMaxH / Math.max(1, nat.height));
      const dw = Math.max(84, Math.round(nat.width * sc));
      const dh = Math.max(64, Math.round(nat.height * sc));
      const sx = Math.round(marginX + 18 + (spotImgMaxW - dw) / 2);
      const sy = Math.round(cursorY + (spotH - dh) / 2);
      const imgUrl = spotLibAsset ? spotLibAsset.url : spotSvgUrl!;
      images.push({
        id: `info-spot-img-${uid}`,
        x: sx,
        y: sy,
        width: dw,
        height: dh,
        naturalWidth: nat.width,
        naturalHeight: nat.height,
        dataUrl: imgUrl,
        originalDataUrl: imgUrl,
        layerId,
        zOrder: imageZ++,
      });
    }

    if (spotHeading) {
      texts.push({
        id: `info-spot-head-${uid}`,
        x: textColX,
        y: cursorY + 18,
        boxWidth: textColW,
        text: spotHeading,
        color: pal.accentText,
        fontSize: 16,
        bold: true,
        fontFamily: resolvedHeadingFontFamily,
        layerId,
        zOrder: textZ++,
      });
    }

    let bY = cursorY + (spotHeading ? 50 : 22);
    wrappedBullets.forEach((wrappedB, bIdx) => {
      const bLines = Math.max(1, wrappedB.split('\n').length);
      texts.push({
        id: `info-spot-b-${bIdx}-${uid}`,
        x: textColX,
        y: bY,
        boxWidth: textColW,
        text: wrappedB,
        color: pal.bodyText,
        fontSize: 15,
        bold: false,
        fontFamily: resolvedBodyFontFamily,
        layerId,
        zOrder: textZ++,
      });
      bY += bLines * 23 + 11;
    });

    cursorY += spotH + sectionGap;
  }

  // 4. Key Points Row (up to 3 compact cards with generous airy spacing)
  const keyPoints = Array.isArray(plan.keyPoints) ? plan.keyPoints.slice(0, 3) : [];
  if (keyPoints.length > 0 && cursorY + 124 <= pageHeight - 72) {
    const gap = 20;
    const kpW = Math.floor((contentW - gap * (keyPoints.length - 1)) / keyPoints.length);
    const wrappedKpBodies = keyPoints.map((kp) =>
      wrapTextLines(kp.body || '', Math.floor((kpW - 32) / 8.5))
    );
    const maxKpLines = wrappedKpBodies.reduce(
      (mx, wb) => Math.max(mx, Math.max(1, wb.split('\n').length)),
      2
    );
    const kpH = Math.max(128, 44 + maxKpLines * 23 + 16);
    keyPoints.forEach((kp, idx) => {
      const kx = marginX + idx * (kpW + gap);
      strokes.push(
        makeRectStroke(
          `info-kp-card-${idx}-${uid}`,
          kx,
          cursorY,
          kpW,
          kpH,
          pal.cardStroke,
          pal.cardFill,
          pal.cardTransparency,
          layerId,
          strokeZ++,
          'rectangle',
          1.5
        )
      );
      texts.push({
        id: `info-kp-head-${idx}-${uid}`,
        x: kx + 16,
        y: cursorY + 14,
        boxWidth: kpW - 32,
        text: `• ${(kp.heading || '').trim()}`,
        color: pal.accentText,
        fontSize: 15,
        bold: true,
        fontFamily: resolvedHeadingFontFamily,
        layerId,
        zOrder: textZ++,
      });
      texts.push({
        id: `info-kp-body-${idx}-${uid}`,
        x: kx + 16,
        y: cursorY + 40,
        boxWidth: kpW - 32,
        text: wrappedKpBodies[idx],
        color: pal.bodyText,
        fontSize: 15,
        bold: false,
        fontFamily: resolvedBodyFontFamily,
        layerId,
        zOrder: textZ++,
      });
    });
    cursorY += kpH + sectionGap;
  }

  // 5. Key Takeaway Callout Banner at bottom
  const takeawayStr = (plan.takeaway || '').trim();
  if (takeawayStr && cursorY + 48 <= pageHeight - 16) {
    const tWrapped = wrapTextLines(takeawayStr, Math.floor((contentW - 40) / 9.2));
    const tLines = Math.max(1, tWrapped.split('\n').length);
    const tH = Math.max(58, 28 + tLines * 24);
    strokes.push(
      makeRectStroke(
        `info-takeaway-box-${uid}`,
        marginX,
        cursorY,
        contentW,
        tH,
        pal.takeawayStroke,
        pal.takeawayFill,
        85,
        layerId,
        strokeZ++,
        'rectangle',
        1.8
      )
    );
    texts.push({
      id: `info-takeaway-txt-${uid}`,
      x: marginX + 20,
      y: cursorY + 14,
      boxWidth: contentW - 40,
      text: tWrapped,
      color: pal.takeawayText,
      fontSize: 16,
      bold: false,
      fontFamily: resolvedBodyFontFamily,
      layerId,
      zOrder: textZ++,
    });
  }

  return { strokes, texts, images };
}

/**
 * Generates a complete, 100% editable 1-page Infographic (native StrokeObjects, TextObjects,
 * and clean SVG ImageObjects) for any given topic title in the active UI language (`el` or `en`).
 */
export async function generateEditableInfographicObjects(args: {
  title: string;
  style: InfographicStyle;
  locale: 'el' | 'en';
  pageWidth: number;
  pageHeight: number;
  startY: number;
  includeTitleBanner: boolean;
  overrideFontFamily?: TextFontStyle;
  layerId: string;
  baseZOrder: number;
}): Promise<GeneratedInfographicResult | null> {
  // 1. Check our built-in curated Library (STEM Vectors + Curriculum Mind Maps) FIRST (0ms, 0 tokens!)
  const matchedLibraryAssets = await findMatchingLibraryAssetsForTopic(args.title, args.locale);
  const libraryAssetMap = new Map(matchedLibraryAssets.map((a) => [a.id, a]));
  const prompt = buildInfographicPrompt(args.title, args.style, args.locale, matchedLibraryAssets);

  const byokKey = readStoredUserByokGeminiKey();
  const apiKeys = byokKey ? [byokKey, GEMINI_CLOUD_PROXY_SENTINEL] : [GEMINI_CLOUD_PROXY_SENTINEL];

  const candidateModels = [
    'gemini-4-hydrogen',
    'gemini-3.8-flash',
    'gemini-3.6-flash',
    'gemini-3-flash-preview',
    'gemini-2.5-flash',
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
  ];

  const opId = beginLogicalGeminiOperation('infographic');

  try {
    for (const key of apiKeys) {
      for (const modelName of candidateModels) {
        try {
          let rawText = '';
          if (key === GEMINI_CLOUD_PROXY_SENTINEL) {
            const proxyRes = await callGeminiViaCloudProxy({
              model: modelName,
              feature: 'infographic',
              operationId: opId,
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: {
                temperature: 0.35,
                responseMimeType: 'application/json',
              },
            });
            if (proxyRes.quotaError === 'ai_daily' || proxyRes.quotaError === 'ai_weekly') {
              throw new Error(`QUOTA_${proxyRes.quotaError.toUpperCase()}`);
            }
            if (!proxyRes.ok || !proxyRes.rawText) continue;
            rawText = proxyRes.rawText;
          } else {
            const ctrl = new AbortController();
            const timer = window.setTimeout(() => ctrl.abort(), 22_000);
            const resp = await fetch(
              `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
                modelName
              )}:generateContent?key=${encodeURIComponent(key)}`,
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                signal: ctrl.signal,
                body: JSON.stringify({
                  contents: [{ parts: [{ text: prompt }] }],
                  generationConfig: {
                    temperature: 0.35,
                    responseMimeType: 'application/json',
                  },
                }),
              }
            );
            window.clearTimeout(timer);
            if (!resp.ok) continue;
            const json = await resp.json();
            rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
          }

          if (!rawText) continue;
          const cleaned = rawText
            .replace(/^```(?:json)?\s*/i, '')
            .replace(/\s*```$/i, '')
            .trim();
          const parsed = JSON.parse(cleaned) as RawInfographicPlan;
          if (!parsed || (!parsed.definitionText && (!parsed.examples || parsed.examples.length === 0))) {
            continue;
          }
          // Reject Greeklish / Latin-transliterated responses when Greek locale is requested!
          if (args.locale === 'el') {
            const sampleGreek = `${parsed.definitionText || ''} ${parsed.takeaway || ''}`;
            const greekChars = (sampleGreek.match(/[Α-Ωα-ωάέήίόύώΆΈΉΊΌΎΏ]/g) || []).length;
            if (greekChars < 12) {
              continue;
            }
          }

          const built = await buildCanvasObjectsFromPlan(parsed, {
            fallbackTitle: args.title,
            style: args.style,
            locale: args.locale,
            pageWidth: args.pageWidth,
            pageHeight: args.pageHeight,
            startY: args.startY,
            includeTitleBanner: args.includeTitleBanner,
            overrideFontFamily: args.overrideFontFamily,
            libraryAssetMap,
            layerId: args.layerId,
            baseZOrder: args.baseZOrder,
          });

          return { ...built, modelUsed: modelName };
        } catch (err: any) {
          if (String(err?.message || '').startsWith('QUOTA_')) {
            throw err;
          }
          continue;
        }
      }
    }
  } finally {
    finishLogicalGeminiOperation();
  }

  return null;
}
