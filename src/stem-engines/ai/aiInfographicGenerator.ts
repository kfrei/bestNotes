import type { ImageObject, NotePage, StrokeObject, TextFontStyle, TextObject } from '../../types/note';
import {
  beginLogicalGeminiOperation,
  callGeminiViaCloudProxy,
  finishLogicalGeminiOperation,
  GEMINI_CLOUD_PROXY_SENTINEL,
  readStoredUserByokGeminiKey,
} from '../../services/ai/geminiClientProxy';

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
  svgMarkup?: string;
  labels?: Array<{ text?: string; rx?: number; ry?: number; color?: string }>;
}

interface RawInfographicPlan {
  title?: string;
  definitionLabel?: string;
  definitionText?: string;
  formula?: string;
  examples?: RawInfographicExample[];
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
    titleFill: '#dbeafe',
    titleText: '#1d4ed8',
    cardStroke: '#94a3b8',
    cardFill: '#ffffff',
    cardTransparency: 18,
    accentText: '#1d4ed8',
    bodyText: '#1b2a4a',
    formulaStroke: '#60a5fa',
    formulaFill: '#eff6ff',
    formulaText: '#1e3a8a',
    takeawayStroke: '#eab308',
    takeawayFill: '#fef9c3',
    takeawayText: '#713f12',
    fontFamily: 'marker',
  },
  ink: {
    titleStroke: '#1b2a4a',
    titleFill: '#f1f5f9',
    titleText: '#1b2a4a',
    cardStroke: '#475569',
    cardFill: '#ffffff',
    cardTransparency: 12,
    accentText: '#1b2a4a',
    bodyText: '#1e293b',
    formulaStroke: '#334155',
    formulaFill: '#f1f5f9',
    formulaText: '#0f172a',
    takeawayStroke: '#334155',
    takeawayFill: '#f8fafc',
    takeawayText: '#1e293b',
    fontFamily: 'niki',
  },
  vintage: {
    titleStroke: '#7c4d2b',
    titleFill: '#efe3c8',
    titleText: '#4a2c16',
    cardStroke: '#9c6644',
    cardFill: '#faf3e4',
    cardTransparency: 14,
    accentText: '#6f4518',
    bodyText: '#4a2c16',
    formulaStroke: '#8c5a32',
    formulaFill: '#f3e7cf',
    formulaText: '#4a2c16',
    takeawayStroke: '#8c5a32',
    takeawayFill: '#efe0c2',
    takeawayText: '#4a2c16',
    fontFamily: 'calligraphic',
  },
};

function buildInfographicPrompt(
  title: string,
  style: InfographicStyle,
  locale: 'el' | 'en'
): string {
  const langRule =
    locale === 'el'
      ? 'Write ALL text fields in natural, concise, school-friendly GREEK (Ελληνικά). Never include Greek accents/tonos on ALL-CAPS labels (e.g. ΟΡΙΣΜΟΣ, ΠΑΡΑΔΕΙΓΜΑΤΑ).'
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

  return `You are an expert STEM & Humanities visual educator creating a clean, 1-page editable educational infographic for the topic: "${title}".

${langRule}

Return ONLY valid JSON (no markdown fences, no commentary) matching this exact schema:
{
  "title": "Clean concise topic title",
  "definitionLabel": "Short uppercase section label (e.g. ΟΡΙΣΜΟΣ or DEFINITION)",
  "definitionText": "2 short crisp sentences explaining the core concept clearly (max 210 chars)",
  "formula": "Optional key formula or core rule in plain Unicode (e.g. ΣF = 0 ⇔ u = σταθερή, or empty string if non-STEM)",
  "examples": [
    {
      "heading": "Short example 1 title (3-6 words)",
      "caption": "1 short crisp sentence explaining what the sketch shows (max 95 chars)",
      "svgMarkup": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 260 150'>...</svg>",
      "labels": [
        { "text": "Short label (1-2 words, e.g. u = σταθ. or F)", "rx": 0.72, "ry": 0.25, "color": "#2563eb" }
      ]
    },
    {
      "heading": "Short example 2 title (3-6 words)",
      "caption": "1 short crisp sentence explaining what the sketch shows (max 95 chars)",
      "svgMarkup": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 260 150'>...</svg>",
      "labels": [
        { "text": "Short label (1-2 words)", "rx": 0.65, "ry": 0.22, "color": "#dc2626" }
      ]
    }
  ],
  "keyPoints": [
    { "heading": "Short point 1 (2-4 words)", "body": "1 crisp line (max 85 chars)" },
    { "heading": "Short point 2 (2-4 words)", "body": "1 crisp line (max 85 chars)" },
    { "heading": "Short point 3 (2-4 words)", "body": "1 crisp line (max 85 chars)" }
  ],
  "takeaway": "1 memorable summary sentence starting with 💡 (max 115 chars)"
}

CRITICAL SVG RULES:
1. Provide EXACTLY 2 distinct visual examples in "examples", each with a rich, recognizable, well-proportioned <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 150">...</svg> illustration (10-25 clean SVG primitives: paths, circles, lines, polygons).
2. DO NOT put <text> elements inside "svgMarkup"! Keep all text labels outside the SVG in the "labels" array (1-2 short labels per sketch, with normalized rx, ry in 0.08..0.88) so the user can edit every label directly on the canvas!
3. Transparent background (do NOT draw a full white background rect).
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
  width = 2
): StrokeObject {
  const x2 = x + w;
  const y2 = y + h;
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

function buildCanvasObjectsFromPlan(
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
    layerId: string;
    baseZOrder: number;
  }
): { strokes: StrokeObject[]; texts: TextObject[]; images: ImageObject[] } {
  const {
    fallbackTitle,
    style,
    locale,
    pageWidth,
    pageHeight,
    includeTitleBanner,
    overrideFontFamily,
    layerId,
    baseZOrder,
  } = args;

  const pal = STYLE_PALETTES[style];
  const resolvedFontFamily: TextFontStyle = overrideFontFamily || pal.fontFamily;
  const uid = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
  const strokes: StrokeObject[] = [];
  const texts: TextObject[] = [];
  const images: ImageObject[] = [];
  let z = baseZOrder;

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
        style === 'ink' ? 14 : 26,
        layerId,
        z++,
        'title-box',
        2.4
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
      fontFamily: resolvedFontFamily,
      layerId,
    });
    cursorY += bannerH + 22;
  }

  // 2. Definition + Formula Card (Full-width compact top card)
  const defLabel = (plan.definitionLabel || (locale === 'el' ? 'ΟΡΙΣΜΟΣ' : 'DEFINITION'))
    .trim()
    .toUpperCase();
  const defWrapped = wrapTextLines(plan.definitionText || '', Math.floor((contentW - 44) / 9.2));
  const defLineCount = Math.max(1, defWrapped.split('\n').length);
  const hasFormula = Boolean((plan.formula || '').trim());
  const defCardH = Math.max(96, 36 + defLineCount * 24 + (hasFormula ? 48 : 14));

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
      z++,
      'rectangle',
      1.8
    )
  );
  texts.push({
    id: `info-def-lbl-${uid}`,
    x: marginX + 18,
    y: cursorY + 11,
    text: defLabel,
    color: pal.accentText,
    fontSize: 13,
    bold: true,
    fontFamily: 'sans',
    layerId,
  });
  texts.push({
    id: `info-def-body-${uid}`,
    x: marginX + 18,
    y: cursorY + 32,
    boxWidth: contentW - 36,
    text: defWrapped,
    color: pal.bodyText,
    fontSize: 17,
    fontFamily: pal.fontFamily,
    layerId,
  });

  if (hasFormula) {
    const fW = Math.min(contentW - 64, Math.max(240, (plan.formula!.trim().length + 6) * 11));
    const fX = Math.round(marginX + (contentW - fW) / 2);
    const fY = cursorY + defCardH - 44;
    strokes.push(
      makeRectStroke(
        `info-formula-box-${uid}`,
        fX,
        fY,
        fW,
        34,
        pal.formulaStroke,
        pal.formulaFill,
        10,
        layerId,
        z++,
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
    });
  }

  cursorY += defCardH + 20;

  // 3. Two Visual Example Cards Side-by-Side (with Editable SVG Sketches + Editable Overlay Labels!)
  const examples = Array.isArray(plan.examples) ? plan.examples.slice(0, 2) : [];
  if (examples.length > 0) {
    const colGap = 18;
    const colW = Math.floor((contentW - colGap) / 2);
    const sketchW = Math.min(colW - 28, 286);
    const sketchH = Math.round((sketchW * 150) / 260);
    const exCardH = sketchH + 92;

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
          z++,
          'rectangle',
          1.8
        )
      );
      texts.push({
        id: `info-ex-head-${idx}-${uid}`,
        x: cardX + 14,
        y: cursorY + 10,
        boxWidth: colW - 28,
        text: `${idx + 1}. ${(ex.heading || '').trim()}`,
        color: pal.accentText,
        fontSize: 15,
        bold: true,
        fontFamily: resolvedFontFamily,
        layerId,
      });

      const imgX = Math.round(cardX + (colW - sketchW) / 2);
      const imgY = cursorY + 36;
      const svgDataUrl = sanitizeSvgToDataUrl(ex.svgMarkup || '');
      if (svgDataUrl) {
        images.push({
          id: `info-ex-img-${idx}-${uid}`,
          x: imgX,
          y: imgY,
          width: sketchW,
          height: sketchH,
          naturalWidth: 260,
          naturalHeight: 150,
          dataUrl: svgDataUrl,
          originalDataUrl: svgDataUrl,
          layerId,
          zOrder: z++,
        });
      }

      // Independent editable text labels positioned over/beside the sketch
      if (Array.isArray(ex.labels)) {
        ex.labels.slice(0, 3).forEach((lbl, lIdx) => {
          const tStr = (lbl.text || '').trim();
          if (!tStr) return;
          const rx = typeof lbl.rx === 'number' ? Math.max(0.04, Math.min(0.84, lbl.rx)) : 0.6;
          const ry = typeof lbl.ry === 'number' ? Math.max(0.04, Math.min(0.84, lbl.ry)) : 0.2;
          texts.push({
            id: `info-ex-lbl-${idx}-${lIdx}-${uid}`,
            x: Math.round(imgX + rx * sketchW),
            y: Math.round(imgY + ry * sketchH),
            text: tStr,
            color:
              style === 'ink'
                ? '#1b2a4a'
                : style === 'vintage'
                ? '#7c4d2b'
                : lbl.color || pal.accentText,
            fontSize: 14,
            bold: true,
            fontFamily: resolvedFontFamily,
            layerId,
          });
        });
      }

      const capWrapped = wrapTextLines(ex.caption || '', Math.floor((colW - 28) / 8.5));
      texts.push({
        id: `info-ex-cap-${idx}-${uid}`,
        x: cardX + 14,
        y: imgY + sketchH + 6,
        boxWidth: colW - 28,
        text: capWrapped,
        color: pal.bodyText,
        fontSize: 14,
        textAlign: 'center',
        fontFamily: resolvedFontFamily,
        layerId,
      });
    });

    cursorY += exCardH + 20;
  }

  // 4. Key Points Row (up to 3 compact cards if vertical space allows)
  const keyPoints = Array.isArray(plan.keyPoints) ? plan.keyPoints.slice(0, 3) : [];
  if (keyPoints.length > 0 && cursorY + 135 < pageHeight - 72) {
    const gap = 14;
    const kpW = Math.floor((contentW - gap * (keyPoints.length - 1)) / keyPoints.length);
    const kpH = 104;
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
          z++,
          'rectangle',
          1.5
        )
      );
      texts.push({
        id: `info-kp-head-${idx}-${uid}`,
        x: kx + 12,
        y: cursorY + 10,
        boxWidth: kpW - 24,
        text: `• ${(kp.heading || '').trim()}`,
        color: pal.accentText,
        fontSize: 14,
        bold: true,
        fontFamily: resolvedFontFamily,
        layerId,
      });
      texts.push({
        id: `info-kp-body-${idx}-${uid}`,
        x: kx + 12,
        y: cursorY + 34,
        boxWidth: kpW - 24,
        text: wrapTextLines(kp.body || '', Math.floor((kpW - 24) / 8.2)),
        color: pal.bodyText,
        fontSize: 14,
        fontFamily: resolvedFontFamily,
        layerId,
      });
    });
    cursorY += kpH + 18;
  }

  // 5. Key Takeaway Callout Banner at bottom
  const takeawayStr = (plan.takeaway || '').trim();
  if (takeawayStr && cursorY + 48 <= pageHeight - 18) {
    const tWrapped = wrapTextLines(takeawayStr, Math.floor((contentW - 36) / 9.2));
    const tLines = Math.max(1, tWrapped.split('\n').length);
    const tH = Math.max(46, 20 + tLines * 22);
    strokes.push(
      makeRectStroke(
        `info-takeaway-box-${uid}`,
        marginX,
        cursorY,
        contentW,
        tH,
        pal.takeawayStroke,
        pal.takeawayFill,
        14,
        layerId,
        z++,
        'rectangle',
        1.9
      )
    );
    texts.push({
      id: `info-takeaway-txt-${uid}`,
      x: marginX + 16,
      y: cursorY + 11,
      boxWidth: contentW - 32,
      text: tWrapped,
      color: pal.takeawayText,
      fontSize: 16,
      bold: true,
      fontFamily: resolvedFontFamily,
      layerId,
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
  const prompt = buildInfographicPrompt(args.title, args.style, args.locale);

  const byokKey = readStoredUserByokGeminiKey();
  const apiKeys = byokKey ? [byokKey, GEMINI_CLOUD_PROXY_SENTINEL] : [GEMINI_CLOUD_PROXY_SENTINEL];

  const candidateModels = [
    'gemini-4-hydrogen',
    'gemini-3.8-flash',
    'gemini-3.6-flash',
    'gemini-3-flash-preview',
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
    'gemini-2.5-flash',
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

          const built = buildCanvasObjectsFromPlan(parsed, {
            fallbackTitle: args.title,
            style: args.style,
            locale: args.locale,
            pageWidth: args.pageWidth,
            pageHeight: args.pageHeight,
            startY: args.startY,
            includeTitleBanner: args.includeTitleBanner,
            overrideFontFamily: args.overrideFontFamily,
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
