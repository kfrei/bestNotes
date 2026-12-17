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
export type InfographicArchetype = 'auto' | 'process' | 'comparison' | 'concept_grid';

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
  archetypeUsed?: Exclude<InfographicArchetype, 'auto'>;
}

interface MatchedLibraryAsset {
  id: string;
  title: string;
  url: string;
  isVector: boolean;
}

interface RawInfographicCard {
  badge?: string;
  heading?: string;
  body?: string;
  bullets?: string[];
  highlightChip?: string;
  searchKeywords?: string[];
  libraryAssetId?: string;
  svgMarkup?: string;
  labels?: Array<{ text?: string; rx?: number; ry?: number; color?: string }>;
  // Legacy compatibility
  caption?: string;
}

interface RawSynthesisBox {
  label?: string;
  heading?: string;
  body?: string;
}

interface RawInfographicPlan {
  archetype?: 'process' | 'comparison' | 'concept_grid';
  title?: string;
  subtitle?: string;
  coreLabel?: string;
  corePrinciple?: string;
  formula?: string;
  cards?: RawInfographicCard[];
  applicationCard?: RawSynthesisBox;
  pitfallCard?: RawSynthesisBox;
  // Legacy compatibility fields
  definitionLabel?: string;
  definitionText?: string;
  examples?: RawInfographicCard[];
  spotlight?: {
    heading?: string;
    libraryAssetId?: string;
    svgMarkup?: string;
    bullets?: string[];
  };
  keyPoints?: Array<{ heading?: string; body?: string }>;
  takeaway?: string;
}

const STOP_WORDS = new Set([
  'ο', 'η', 'το', 'οι', 'τα', 'του', 'της', 'των', 'τον', 'την', 'τους', 'τις',
  'και', 'κι', 'με', 'σε', 'απο', 'για', 'που', 'στη', 'στο', 'στην', 'στον', 'στα', 'στις', 'στους',
  'ενα', 'μια', 'ενας', '1ος', '2ος', '3ος', 'α', 'β', 'γ', 'vs',
  'the', 'a', 'an', 'of', 'and', 'in', 'on', 'to', 'for', 'with', 'from', 'by', 'is', 'are', '1st', '2nd', '3rd',
]);

const GENERATOR_TIMEOUT_MS = 95_000;

// Pure Gemini cascade strictly following Project Rule §6
const INFOGRAPHIC_CANDIDATE_MODELS = [
  'gemini-4-hydrogen',
  'gemini-3.8-flash',
  'gemini-3.6-flash',
  'gemini-3-flash-preview',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite-preview',
  'gemini-2.5-flash',
];

/**
 * Strips Greek accents/tonos & diaeresis combinations when rendering ALL-CAPS Greek badges/headers (Rule §5).
 */
function toCleanGreekUppercase(input: string): string {
  return (input || '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
}

function tokenizeSearchQuery(query: string): Array<{ full: string; stem: string }> {
  const norm = normalizeGreekSearchText(query);
  const rawTokens = norm
    .split(/[\s,.;:!?()\-–—/•]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

  return rawTokens.map((tok) => ({
    full: tok,
    stem: tok.length >= 5 ? tok.slice(0, tok.length - 2) : tok.length === 4 ? tok.slice(0, 3) : tok,
  }));
}

function scoreCatalogItemAgainstTokens(
  item: any,
  tokenStems: Array<{ full: string; stem: string }>
): number {
  const normItemTitle = normalizeGreekSearchText(item.title || '');
  const normChapter = normalizeGreekSearchText(item.chapterTitle || '');
  const normEng = normalizeGreekSearchText(item.englishKey || '');
  const normTags = (item.tags || []).map((t: string) => normalizeGreekSearchText(t));

  let score = 0;
  for (const { full, stem } of tokenStems) {
    if (normItemTitle.includes(full) || normEng.includes(full)) {
      score += 12;
    } else if (stem.length >= 3 && (normItemTitle.includes(stem) || normEng.includes(stem))) {
      score += 7;
    }

    if (normTags.some((tg: string) => tg === full || tg.includes(full))) {
      score += 9;
    } else if (stem.length >= 3 && normTags.some((tg: string) => tg.includes(stem))) {
      score += 5;
    }

    if (normChapter.includes(full)) {
      score += 4;
    } else if (stem.length >= 3 && normChapter.includes(stem)) {
      score += 2;
    }
  }
  if (score >= 7 && String(item.url || '').endsWith('.svg')) {
    score += 4; // Prefer crisp native vector SVGs
  }
  return score;
}

async function findMatchingLibraryAssetsForTopic(
  title: string,
  locale: 'el' | 'en'
): Promise<MatchedLibraryAsset[]> {
  try {
    const { scienceCatalog } = await loadLibraryCatalogs();
    const tokenStems = tokenizeSearchQuery(title);
    if (tokenStems.length === 0) return [];

    const scored: Array<{ asset: MatchedLibraryAsset; score: number }> = [];
    for (const item of scienceCatalog) {
      if (!item.url) continue;
      if (locale !== 'el' && hasBakedGreekRasterText(item.url)) continue;
      const score = scoreCatalogItemAgainstTokens(item, tokenStems);
      if (score >= 7) {
        scored.push({
          score,
          asset: {
            id: item.id,
            title: item.title,
            url: getLocalizedStemVectorUrl(item.url, locale),
            isVector: item.url.endsWith('.svg'),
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
      if (out.length >= 10) break;
    }
    return out;
  } catch {
    return [];
  }
}

/**
 * Pass-2 Per-Card Curated Library Matcher: matches card-specific `searchKeywords` + `heading`
 * against `scienceCatalog` so broad topic titles still pull exact sub-topic STEM vectors!
 */
async function findBestLibraryAssetForKeywords(
  keywords: string[],
  locale: 'el' | 'en',
  usedUrls: Set<string>
): Promise<MatchedLibraryAsset | undefined> {
  try {
    const joined = keywords.filter(Boolean).join(' ');
    const tokenStems = tokenizeSearchQuery(joined);
    if (tokenStems.length === 0) return undefined;

    const { scienceCatalog } = await loadLibraryCatalogs();
    let best: { asset: MatchedLibraryAsset; score: number } | undefined;

    for (const item of scienceCatalog) {
      if (!item.url) continue;
      if (locale !== 'el' && hasBakedGreekRasterText(item.url)) continue;
      const resolvedUrl = getLocalizedStemVectorUrl(item.url, locale);
      if (usedUrls.has(resolvedUrl)) continue;

      const score = scoreCatalogItemAgainstTokens(item, tokenStems);
      // Require high specificity (>= 18) on Pass 2 so we only substitute genuinely matching curated diagrams
      if (score >= 18 && (!best || score > best.score)) {
        best = {
          score,
          asset: {
            id: item.id,
            title: item.title,
            url: resolvedUrl,
            isVector: item.url.endsWith('.svg'),
          },
        };
      }
    }
    return best?.asset;
  } catch {
    return undefined;
  }
}

function probeImageNaturalDimensions(
  url: string
): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve({ width: 280, height: 165 });
      return;
    }
    const img = new Image();
    const timer = window.setTimeout(() => resolve({ width: 280, height: 165 }), 2500);
    img.onload = () => {
      window.clearTimeout(timer);
      const w = img.naturalWidth || img.width || 280;
      const h = img.naturalHeight || img.height || 165;
      resolve({ width: w, height: h });
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve({ width: 280, height: 165 });
    };
    img.src = url;
  });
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
    otherTexts.length === 0 &&
    otherImages.length === 0 &&
    otherStrokes.length <= 2 &&
    !page.backgroundDataUrl &&
    !(page.worksheetBlocks && page.worksheetBlocks.length > 0);

  return {
    isEmptyPage,
    titleText,
    titleBottomY: Math.min(340, Math.max(96, Math.round(titleBottomY))),
    titleFontFamily: selectedTexts[0]?.fontFamily,
    selectedTitleTextIds: selectedTexts.map((t) => t.id),
  };
}

interface CardAccentTheme {
  headerStroke: string;
  headerFill: string;
  headerText: string;
  cardStroke: string;
  cardFill: string;
  chipStroke: string;
  chipFill: string;
  chipText: string;
}

interface StylePalette {
  titleStroke: string;
  titleFill: string;
  titleText: string;
  subtitleText: string;
  heroStroke: string;
  heroFill: string;
  heroTransparency: number;
  cardTransparency: number;
  headerTransparency: number;
  accentText: string;
  bodyText: string;
  arrowColor: string;
  formulaStroke: string;
  formulaFill: string;
  formulaText: string;
  appStroke: string;
  appFill: string;
  appAccent: string;
  pitfallStroke: string;
  pitfallFill: string;
  pitfallAccent: string;
  fontFamily: TextFontStyle;
  cardAccents: CardAccentTheme[];
}

const STYLE_PALETTES: Record<InfographicStyle, StylePalette> = {
  studio: {
    titleStroke: '#1e3a8a',
    titleFill: '#2563eb',
    titleText: '#172554',
    subtitleText: '#334155',
    heroStroke: '#3b82f6',
    heroFill: '#93c5fd',
    heroTransparency: 91,
    cardTransparency: 93,
    headerTransparency: 80,
    accentText: '#1e40af',
    bodyText: '#1b2a4a',
    arrowColor: '#234978',
    formulaStroke: '#2563eb',
    formulaFill: '#3b82f6',
    formulaText: '#1e3a8a',
    appStroke: '#059669',
    appFill: '#6ee7b7',
    appAccent: '#065f46',
    pitfallStroke: '#d97706',
    pitfallFill: '#fcd34d',
    pitfallAccent: '#92400e',
    fontFamily: 'akrivi',
    cardAccents: [
      {
        headerStroke: '#234978',
        headerFill: '#3b82f6',
        headerText: '#172554',
        cardStroke: '#64748b',
        cardFill: '#bfdbfe',
        chipStroke: '#3b82f6',
        chipFill: '#93c5fd',
        chipText: '#1e3a8a',
      },
      {
        headerStroke: '#0f766e',
        headerFill: '#14b8a6',
        headerText: '#134e4a',
        cardStroke: '#64748b',
        cardFill: '#99f6e4',
        chipStroke: '#0d9488',
        chipFill: '#5eead4',
        chipText: '#115e59',
      },
      {
        headerStroke: '#b45309',
        headerFill: '#f59e0b',
        headerText: '#78350f',
        cardStroke: '#78716c',
        cardFill: '#fde68a',
        chipStroke: '#d97706',
        chipFill: '#fcd34d',
        chipText: '#78350f',
      },
      {
        headerStroke: '#6d28d9',
        headerFill: '#8b5cf6',
        headerText: '#3b0764',
        cardStroke: '#64748b',
        cardFill: '#ddd6fe',
        chipStroke: '#7c3aed',
        chipFill: '#c4b5fd',
        chipText: '#4c1d95',
      },
    ],
  },
  ink: {
    titleStroke: '#1b2a4a',
    titleFill: '#1b2a4a',
    titleText: '#0f172a',
    subtitleText: '#334155',
    heroStroke: '#334155',
    heroFill: '#cbd5e1',
    heroTransparency: 94,
    cardTransparency: 96,
    headerTransparency: 88,
    accentText: '#1b2a4a',
    bodyText: '#0f172a',
    arrowColor: '#1b2a4a',
    formulaStroke: '#1e293b',
    formulaFill: '#64748b',
    formulaText: '#0f172a',
    appStroke: '#334155',
    appFill: '#94a3b8',
    appAccent: '#0f172a',
    pitfallStroke: '#1e293b',
    pitfallFill: '#94a3b8',
    pitfallAccent: '#0f172a',
    fontFamily: 'niki',
    cardAccents: [
      {
        headerStroke: '#1b2a4a',
        headerFill: '#475569',
        headerText: '#0f172a',
        cardStroke: '#334155',
        cardFill: '#cbd5e1',
        chipStroke: '#334155',
        chipFill: '#94a3b8',
        chipText: '#0f172a',
      },
    ],
  },
  vintage: {
    titleStroke: '#7c4d2b',
    titleFill: '#9c6644',
    titleText: '#4a2c16',
    subtitleText: '#6f4518',
    heroStroke: '#8c5a32',
    heroFill: '#c89f72',
    heroTransparency: 88,
    cardTransparency: 90,
    headerTransparency: 78,
    accentText: '#6f4518',
    bodyText: '#3e2311',
    arrowColor: '#7c4d2b',
    formulaStroke: '#7c4d2b',
    formulaFill: '#b08968',
    formulaText: '#4a2c16',
    appStroke: '#5c4728',
    appFill: '#bfa57a',
    appAccent: '#3e2c14',
    pitfallStroke: '#8c3b2b',
    pitfallFill: '#d49a89',
    pitfallAccent: '#5c1f14',
    fontFamily: 'calligraphic',
    cardAccents: [
      {
        headerStroke: '#7c4d2b',
        headerFill: '#b08968',
        headerText: '#4a2c16',
        cardStroke: '#8c5a32',
        cardFill: '#ddb892',
        chipStroke: '#7c4d2b',
        chipFill: '#c89f72',
        chipText: '#4a2c16',
      },
      {
        headerStroke: '#5c4728',
        headerFill: '#a38b5d',
        headerText: '#3a2b14',
        cardStroke: '#7c623c',
        cardFill: '#d6c39e',
        chipStroke: '#5c4728',
        chipFill: '#bfa57a',
        chipText: '#3a2b14',
      },
      {
        headerStroke: '#8c3b2b',
        headerFill: '#b86b58',
        headerText: '#4f1b11',
        cardStroke: '#8c5a32',
        cardFill: '#e2b6a7',
        chipStroke: '#8c3b2b',
        chipFill: '#cfa090',
        chipText: '#4f1b11',
      },
      {
        headerStroke: '#6f4518',
        headerFill: '#a97c50',
        headerText: '#3e2311',
        cardStroke: '#8c5a32',
        cardFill: '#dfc29d',
        chipStroke: '#6f4518',
        chipFill: '#c89f72',
        chipText: '#3e2311',
      },
    ],
  },
};

function buildGeneratorGenerationConfig(modelName: string): Record<string, unknown> {
  const isLite = modelName.includes('lite');
  const base: Record<string, unknown> = {
    temperature: 0.25,
    responseMimeType: 'application/json',
    maxOutputTokens: 20480,
  };
  if (modelName.startsWith('gemini-4')) {
    return { ...base, thinkingConfig: { thinkingLevel: 'medium' } };
  }
  if (isLite) {
    return base;
  }
  return { ...base, thinkingConfig: { thinkingBudget: 4096 } };
}

function buildInfographicPrompt(
  title: string,
  style: InfographicStyle,
  locale: 'el' | 'en',
  libraryAssets: MatchedLibraryAsset[],
  preferredArchetype: InfographicArchetype = 'auto'
): string {
  const langRule =
    locale === 'el'
      ? `CRITICAL LANGUAGE & SCIENTIFIC GREEK RULE:
- Write ALL text fields in crystal-clear, rigorous, natural Greek using ONLY native Greek Unicode characters (Α-Ω, α-ω, ά, έ, ή, ί, ό, ύ, ώ). NEVER write Greeklish / Latin transliteration!
- Strip Greek accents/tonos ONLY on ALL-CAPS badges/labels (e.g. "ΒΑΣΙΚΗ ΑΡΧΗ", "ΣΤΑΔΙΟ 1", "ΕΦΑΡΜΟΓΗ & ΠΕΙΡΑΜΑ", "ΠΡΟΣΟΧΗ — ΣΥΧΝΗ ΠΑΓΙΔΑ").
- Use clean Unicode subscripts/superscripts & arrows in chemical/physical formulas: H₂O, H₃O⁺, OH⁻, Na⁺, Cl⁻, Ba²⁺, SO₄²⁻, CO₂, ΔH, ΣF = m·a, v = v₀ + a·t, ⇔, ⇒, →, ↓, ↑.`
      : `Write ALL text fields in crystal-clear, rigorous, natural school/university ENGLISH, using clean Unicode subscripts/superscripts (H₂O, OH⁻, ΣF = m·a, →).`;

  const svgStyleInstructions =
    style === 'vintage'
      ? `VINTAGE DA VINCI / ANTIQUE ENGRAVING SKETCH STYLE:
- Draw expressive hand-drawn scientific apparatus, anatomy, or physical systems using smooth cubic/quadratic Bezier curves (<path d="M... C... Q...">).
- Use sepia ink strokes: stroke="#5c3a21" or "#4a2c16", stroke-width="2", stroke-linecap="round", stroke-linejoin="round".
- Add delicate parallel cross-hatching shading lines (<line stroke="#7c4d2b" stroke-width="0.9" opacity="0.42"/>) and antique parchment fills ("#e6ccb2", "#ddb892", "#f3e7cf") with muted burgundy "#9b2226" force/reaction vectors.`
      : style === 'ink'
      ? `MONOCHROME TEXTBOOK INK SCHEMATIC STYLE:
- Draw crisp schematic diagrams using stroke="#1b2a4a", stroke-width="2.1", stroke-linecap="round", stroke-linejoin="round".
- Use clean monochrome fills ("#e2e8f0", "#cbd5e1", "#f8fafc") and "#1e293b" directional arrows.`
      : `MODERN TEXTBOOK & NOTEBOOKLM SCIENTIFIC DIAGRAM STYLE:
- Draw rich, layered scientific diagrams (<defs><linearGradient>...</linearGradient></defs> encouraged for liquids, energy gradients, biological layers, or metallic surfaces!) with crisp outlines stroke="#1b2a4a", stroke-width="2.1", stroke-linecap="round", stroke-linejoin="round".
- Use harmonious pastel & semantic fills ("#dbeafe", "#93c5fd", "#ccfbf1", "#fde68a", "#fecaca", "#ddd6fe", "#bbf7d0") and bold vector arrows ("#2563eb" blue, "#dc2626" red, "#059669" emerald, "#d97706" amber).
- Include real domain details: beakers with curved liquid meniscus & floating ion spheres, force vectors attached to centers of mass, cell/organ cross-sections, electron/particle flow arrows, wave crests, or crystal lattices — NEVER draw lazy empty rectangles or 3 abstract circles!`;

  const archetypeInstruction =
    preferredArchetype !== 'auto'
      ? `MANDATORY ARCHETYPE: You MUST set "archetype": "${preferredArchetype}".`
      : `ADAPTIVE PEDAGOGICAL ARCHETYPE SELECTION (Choose the ONE archetype that teaches "${title}" with maximum depth):
1. "process" (EXACTLY 3 cards): Choose for reactions, mechanisms, multi-step cycles, lab procedures, or cause-and-effect chains (e.g. Εξουδετέρωση, Κύκλος Νερού, Φωτοσύνθεση, Καταβύθιση, Μίτωση, 2ος Νόμος Νεύτωνα). The 3 cards represent sequential connected stages (01 -> 02 -> 03).
2. "comparison" (2 or 3 cards): Choose when contrasting 2 or 3 distinct categories/laws/structures (e.g. Οξέα vs Βάσεις, Μάζα vs Βάρος, Σειρά vs Παράλληλη Σύνδεση, Αρτηρίες vs Φλέβες vs Τριχοειδή, Κράματα). Each card MUST compare the EXACT SAME 3 dimensions in "bullets" (e.g. "• Δομή / Αίτιο: ...", "• Ιδιότητες: ...", "• Παράδειγμα & Τιμές: ...").
3. "concept_grid" (EXACTLY 4 cards): Choose for rich multi-faceted topics, systems, materials, or overviews (e.g. Τα Μέταλλα, Το Σώμα μας σε Ισορροπία, Ηλεκτρικό Ρεύμα, Δυνάμεις, Το Κύτταρο). The 4 cards form a 2x2 poster covering 4 distinct high-value sub-themes.`;

  const librarySection =
    libraryAssets.length > 0
      ? `\nAVAILABLE CURATED EXPLAINBOARDS LIBRARY ILLUSTRATIONS (PREFER THESE WHEN THEY DIRECTLY FIT A CARD!):
${libraryAssets.map((a) => `- id: "${a.id}" | title: "${a.title}"`).join('\n')}
RULE: If any library illustration above accurately depicts a card's visual subject, set that card's "libraryAssetId" to its exact id (never reuse the same id twice!), and leave "svgMarkup": "" and "labels": []. For every other card, draw a bespoke, detailed custom "svgMarkup"!\n`
      : '';

  return `You are a Master STEM & Humanities Visual Educator designing a publication-grade, 100% editable 1-page educational infographic poster for the topic: "${title}".

PEDAGOGICAL SUBSTANCE RULES (ΟΥΣΙΑ — NO SHALLOW FLUFF!):
- Explain the real CAUSAL MECHANISM (WHY and HOW things happen at the microscopic/physical/structural level), not vague dictionary truisms.
- Include CONCRETE QUANTITATIVE VALUES, UNITS, CHEMICAL FORMULAS, or REAL EXAMPLES in every card (e.g. pH values, equations, temperatures, alloys percentages, units in SI, everyday applications like bee vs wasp sting or stomach HCl).
- Always include a dedicated real-world/experimental verification ("applicationCard") AND the #1 student exam misconception ("pitfallCard") at the bottom!

${langRule}
${archetypeInstruction}
${librarySection}
Return ONLY raw valid JSON matching this exact schema:
{
  "archetype": "process" | "comparison" | "concept_grid",
  "title": "Authoritative, engaging poster title (max 58 chars)",
  "subtitle": "1 crisp framing subtitle linking theory to reality (max 95 chars)",
  "coreLabel": "${locale === 'el' ? 'ΒΑΣΙΚΗ ΑΡΧΗ' : 'CORE PRINCIPLE'}",
  "corePrinciple": "2 dense, crystal-clear sentences explaining the fundamental law or mechanism (max 210 chars)",
  "formula": "Key governing equation, chemical reaction, or core causal rule in clean Unicode (max 48 chars, or empty string if purely non-STEM)",
  "cards": [
    {
      "badge": "${locale === 'el' ? 'ΣΤΑΔΙΟ 1' : 'STAGE 1'}",
      "heading": "Specific sub-topic title (3-6 words)",
      "body": "Clear 1-2 sentence causal explanation of what happens and why (max 135 chars)",
      "bullets": [
        "Optional structured attribute 1 (required for 'comparison', max 74 chars)",
        "Optional structured attribute 2 (max 74 chars)"
      ],
      "highlightChip": "Concrete micro-formula, quantitative value, or key example (max 50 chars, e.g. 'H⁺ + OH⁻ → H₂O • pH = 7')",
      "searchKeywords": ["greek keyword", "english scientific term"],
      "libraryAssetId": "Exact id from curated list above if matching, otherwise empty string",
      "svgMarkup": "Empty if libraryAssetId is set; otherwise rich <svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 280 165'>...</svg>",
      "labels": [
        { "text": "Short diagram label (1-3 words)", "rx": 0.74, "ry": 0.18, "color": "#1e40af" }
      ]
    }
  ],
  "applicationCard": {
    "label": "${locale === 'el' ? 'ΕΦΑΡΜΟΓΗ & ΠΕΙΡΑΜΑ' : 'IN PRACTICE & LAB'}",
    "heading": "Concrete real-world or lab example title (3-6 words)",
    "body": "Specific quantitative/practical explanation showing the concept in action (max 145 chars)"
  },
  "pitfallCard": {
    "label": "${locale === 'el' ? 'ΠΡΟΣΟΧΗ — ΣΥΧΝΗ ΠΑΓΙΔΑ' : 'COMMON MISCONCEPTION'}",
    "heading": "The #1 student trap (3-6 words)",
    "body": "Clear correction contrasting the common mistake vs scientific truth (max 145 chars)"
  }
}

CRITICAL SVG DIAGRAM RULES (ΠΑΡΟΥΣΙΑΣΗ):
1. Number of cards MUST match "archetype": 3 cards for "process", 2 or 3 cards for "comparison", 4 cards for "concept_grid".
2. Every card without a "libraryAssetId" MUST include a rich, unmistakable <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 165">...</svg> diagram containing 24–55 clean SVG primitives (apparatus, cross-sections, molecules/ions, vector arrows with <polygon> arrowheads, <linearGradient> fills).
3. ZERO <text> tags inside "svgMarkup"! Put 1–2 short callout labels in "labels" positioned in open margin zones (rx in 0.04..0.22 or 0.72..0.86, ry in 0.10..0.82) so every label is a live editable ExplainBoards TextObject!
4. Keep SVG artwork centered inside x=22..258, y=12..153 with a transparent background (NO full-canvas background <rect>).
5. ${svgStyleInstructions}`;
}

function sanitizeSvgToDataUrl(rawSvg: string): string | null {
  const trimmed = (rawSvg || '').trim();
  const match = trimmed.match(/<svg[\s\S]*?<\/svg>/i);
  if (!match) return null;
  let svg = match[0];
  svg = svg
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    // Strip any accidental <text> tags if a model emitted one despite instructions
    .replace(/<text[\s\S]*?<\/text>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  if (!/xmlns\s*=/i.test(svg)) {
    svg = svg.replace(/<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  if (!/viewBox\s*=/i.test(svg)) {
    svg = svg.replace(/<svg/i, '<svg viewBox="0 0 280 165"');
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
  width = 1.8,
  cornerRadius = 11
): StrokeObject {
  const x2 = Math.round(x + w);
  const y2 = Math.round(y + h);
  const rx = Math.round(x);
  const ry = Math.round(y);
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
        { x: rx, y: ry, pressure: 0.5, smooth: false, twist: 999 },
        { x: x2, y: ry, pressure: 0.5, smooth: false },
        { x: x2, y: y2, pressure: 0.5, smooth: false },
        { x: rx, y: y2, pressure: 0.5, smooth: false },
        { x: rx, y: ry, pressure: 0.5, smooth: false, twist: 999 },
      ],
    };
  }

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
      { x: rx + r, y: ry, pressure: 0.5, smooth: false, inDx: -k, inDy: 0, twist: 999 },
      { x: x2 - r, y: ry, pressure: 0.5, smooth: false, outDx: k, outDy: 0 },
      { x: x2, y: ry + r, pressure: 0.5, smooth: false, inDx: 0, inDy: -k },
      { x: x2, y: y2 - r, pressure: 0.5, smooth: false, outDx: 0, outDy: k },
      { x: x2 - r, y: y2, pressure: 0.5, smooth: false, inDx: k, inDy: 0 },
      { x: rx + r, y: y2, pressure: 0.5, smooth: false, outDx: -k, outDy: 0 },
      { x: rx, y: y2 - r, pressure: 0.5, smooth: false, inDx: 0, inDy: k },
      { x: rx, y: ry + r, pressure: 0.5, smooth: false, outDx: 0, outDy: -k },
      { x: rx + r, y: ry, pressure: 0.5, smooth: false, inDx: -k, inDy: 0, twist: 999 },
    ],
  };
}

function makeArrowStroke(
  id: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  layerId: string,
  zOrder: number,
  width = 2.6
): StrokeObject {
  return {
    id,
    tool: 'pen',
    color,
    width,
    opacity: 0.92,
    arrowEnd: true,
    layerId,
    isShape: true,
    shapeType: 'arrow',
    zOrder,
    points: [
      { x: Math.round(x1), y: Math.round(y1), pressure: 0.65 },
      { x: Math.round(x2), y: Math.round(y2), pressure: 0.65 },
    ],
  };
}

function cssFontSpecForFamily(fontFamily: TextFontStyle, fontSize: number, bold: boolean): string {
  const weight = bold ? 700 : 500;
  const stack =
    fontFamily === 'niki'
      ? '"ExplainBoardsNiki", "ExplainBoardsAkrivi", system-ui, sans-serif'
      : fontFamily === 'calligraphic' || fontFamily === 'calligraphic-bold'
      ? '"ExplainBoardsPen", "ExplainBoardsAkrivi", serif'
      : fontFamily === 'sans'
      ? 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
      : '"ExplainBoardsAkrivi", "ExplainBoardsPen", system-ui, sans-serif';
  return `${weight} ${fontSize}px ${stack}`;
}

/**
 * Pixel-accurate Canvas 2D word-wrapper & width measurer.
 * Because `PageTextBoxesOverlay` uses `width: fit-content; maxWidth: boxWidth`,
 * measuring `maxLineW` lets us place `textAlign: 'center'` objects at `regionX + (regionW - maxLineW) / 2`!
 */
function measureAndWrapText(
  mCtx: CanvasRenderingContext2D | null,
  rawText: string,
  fontSize: number,
  bold: boolean,
  maxBoxW: number,
  fontFamily: TextFontStyle,
  maxLines?: number
): { text: string; lineCount: number; maxLineW: number } {
  const cleaned = (rawText || '').replace(/\r\n/g, '\n').trim();
  if (!cleaned) return { text: '', lineCount: 1, maxLineW: 24 };

  const paragraphs = cleaned.split('\n');
  const outLines: string[] = [];
  let widest = 0;

  if (mCtx) {
    mCtx.font = cssFontSpecForFamily(fontFamily, fontSize, bold);
  }
  const measure = (s: string): number => {
    if (mCtx) return mCtx.measureText(s).width;
    return s.length * fontSize * (bold ? 0.57 : 0.52);
  };

  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    let cur = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${cur} ${words[i]}`;
      if (measure(candidate) <= maxBoxW) {
        cur = candidate;
      } else {
        widest = Math.max(widest, measure(cur));
        outLines.push(cur);
        cur = words[i];
      }
    }
    widest = Math.max(widest, measure(cur));
    outLines.push(cur);
  }

  let finalLines = outLines.length > 0 ? outLines : [cleaned];
  if (maxLines && finalLines.length > maxLines) {
    finalLines = finalLines.slice(0, maxLines);
    const last = finalLines[maxLines - 1];
    if (!last.endsWith('…')) {
      finalLines[maxLines - 1] = `${last.replace(/[.,;:\s]+$/, '')}…`;
    }
    widest = Math.max(...finalLines.map((l) => measure(l)));
  }

  return {
    text: finalLines.join('\n'),
    lineCount: Math.max(1, finalLines.length),
    maxLineW: Math.min(maxBoxW, Math.ceil(widest)),
  };
}

function makeAlignedTextObject(args: {
  mCtx: CanvasRenderingContext2D | null;
  id: string;
  regionX: number;
  regionY: number;
  regionW: number;
  text: string;
  color: string;
  fontSize: number;
  lineHeight?: number;
  bold: boolean;
  align?: 'left' | 'center' | 'right';
  fontFamily: TextFontStyle;
  layerId: string;
  zOrder: number;
  maxLines?: number;
}): { obj: TextObject; height: number; renderedW: number } {
  const align = args.align || 'left';
  const lineHeight = args.lineHeight ?? (args.bold ? 1.18 : 1.24);
  const measured = measureAndWrapText(
    args.mCtx,
    args.text,
    args.fontSize,
    args.bold,
    Math.max(40, args.regionW),
    args.fontFamily,
    args.maxLines
  );
  const renderedW = Math.min(args.regionW, Math.max(20, measured.maxLineW + 6));
  let x = Math.round(args.regionX);
  if (align === 'center') {
    x = Math.round(args.regionX + (args.regionW - renderedW) * 0.5);
  } else if (align === 'right') {
    x = Math.round(args.regionX + args.regionW - renderedW);
  }

  return {
    renderedW,
    height: Math.round(measured.lineCount * args.fontSize * lineHeight),
    obj: {
      id: args.id,
      x,
      y: Math.round(args.regionY),
      boxWidth: Math.round(args.regionW),
      text: measured.text,
      color: args.color,
      fontSize: args.fontSize,
      lineHeight,
      bold: args.bold,
      textAlign: align,
      fontFamily: args.fontFamily,
      layerId: args.layerId,
      zOrder: args.zOrder,
    },
  };
}

/**
 * Normalizes both the new adaptive schema and any legacy plan fields into a guaranteed rich structure.
 */
function normalizePlan(
  raw: RawInfographicPlan,
  fallbackTitle: string,
  locale: 'el' | 'en',
  preferredArchetype: InfographicArchetype
): {
  archetype: Exclude<InfographicArchetype, 'auto'>;
  title: string;
  subtitle: string;
  coreLabel: string;
  corePrinciple: string;
  formula: string;
  cards: RawInfographicCard[];
  applicationCard: RawSynthesisBox | null;
  pitfallCard: RawSynthesisBox | null;
} {
  let cards: RawInfographicCard[] = Array.isArray(raw.cards) ? raw.cards.filter(Boolean) : [];
  if (cards.length === 0 && Array.isArray(raw.examples)) {
    cards = raw.examples.map((ex, idx) => ({
      badge: locale === 'el' ? `ΕΝΟΤΗΤΑ ${idx + 1}` : `SECTION ${idx + 1}`,
      heading: ex.heading,
      body: ex.body || ex.caption,
      libraryAssetId: ex.libraryAssetId,
      svgMarkup: ex.svgMarkup,
      labels: ex.labels,
    }));
    if (raw.spotlight && (raw.spotlight.svgMarkup || raw.spotlight.libraryAssetId || raw.spotlight.bullets?.length)) {
      cards.push({
        badge: locale === 'el' ? `ΕΝΟΤΗΤΑ ${cards.length + 1}` : `SECTION ${cards.length + 1}`,
        heading: raw.spotlight.heading,
        bullets: raw.spotlight.bullets,
        libraryAssetId: raw.spotlight.libraryAssetId,
        svgMarkup: raw.spotlight.svgMarkup,
      });
    }
  }

  const rawArch = preferredArchetype !== 'auto' ? preferredArchetype : raw.archetype;
  let archetype: Exclude<InfographicArchetype, 'auto'> =
    rawArch === 'process' || rawArch === 'comparison' || rawArch === 'concept_grid'
      ? rawArch
      : cards.length >= 4
      ? 'concept_grid'
      : 'process';

  if (archetype === 'concept_grid' && cards.length < 4) {
    archetype = cards.length === 2 ? 'comparison' : 'process';
  }
  const maxCards = archetype === 'concept_grid' ? 4 : 3;
  cards = cards.slice(0, maxCards);

  const coreLabel = toCleanGreekUppercase(
    raw.coreLabel || raw.definitionLabel || (locale === 'el' ? 'ΒΑΣΙΚΗ ΑΡΧΗ' : 'CORE PRINCIPLE')
  );
  const corePrinciple = (raw.corePrinciple || raw.definitionText || '').trim();
  const formula = (raw.formula || '').trim();

  let applicationCard: RawSynthesisBox | null =
    raw.applicationCard && (raw.applicationCard.body || raw.applicationCard.heading)
      ? raw.applicationCard
      : null;
  let pitfallCard: RawSynthesisBox | null =
    raw.pitfallCard && (raw.pitfallCard.body || raw.pitfallCard.heading)
      ? raw.pitfallCard
      : null;

  if (!applicationCard && Array.isArray(raw.keyPoints) && raw.keyPoints[0]) {
    applicationCard = {
      label: locale === 'el' ? 'ΕΦΑΡΜΟΓΗ & ΠΕΙΡΑΜΑ' : 'IN PRACTICE',
      heading: raw.keyPoints[0].heading,
      body: raw.keyPoints[0].body,
    };
  }
  if (!pitfallCard && raw.takeaway) {
    pitfallCard = {
      label: locale === 'el' ? 'ΚΛΕΙΔΙ ΚΑΤΑΝΟΗΣΗΣ' : 'KEY TAKEAWAY',
      heading: '',
      body: raw.takeaway.replace(/^💡\s*/, ''),
    };
  }

  return {
    archetype,
    title: (raw.title || fallbackTitle).trim(),
    subtitle: (raw.subtitle || '').trim(),
    coreLabel,
    corePrinciple,
    formula,
    cards,
    applicationCard,
    pitfallCard,
  };
}

async function buildCanvasObjectsFromPlan(
  rawPlan: RawInfographicPlan,
  args: {
    fallbackTitle: string;
    style: InfographicStyle;
    locale: 'el' | 'en';
    pageWidth: number;
    pageHeight: number;
    startY: number;
    includeTitleBanner: boolean;
    overrideFontFamily?: TextFontStyle;
    preferredArchetype?: InfographicArchetype;
    libraryAssetMap: Map<string, MatchedLibraryAsset>;
    layerId: string;
    baseZOrder: number;
  }
): Promise<{
  strokes: StrokeObject[];
  texts: TextObject[];
  images: ImageObject[];
  archetypeUsed: Exclude<InfographicArchetype, 'auto'>;
}> {
  const {
    fallbackTitle,
    style,
    locale,
    pageWidth,
    pageHeight,
    includeTitleBanner,
    overrideFontFamily,
    preferredArchetype = 'auto',
    libraryAssetMap,
    layerId,
    baseZOrder,
  } = args;

  const plan = normalizePlan(rawPlan, fallbackTitle, locale, preferredArchetype);
  const pal = STYLE_PALETTES[style];
  const rawTitleFont: TextFontStyle = overrideFontFamily || pal.fontFamily;
  const bodyFont: TextFontStyle =
    rawTitleFont === 'calligraphic-bold' ? 'calligraphic' : rawTitleFont;
  const headingFont: TextFontStyle = rawTitleFont;

  const mCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  const mCtx = mCanvas ? mCanvas.getContext('2d') : null;

  const uid = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
  const strokes: StrokeObject[] = [];
  const texts: TextObject[] = [];
  const images: ImageObject[] = [];
  let strokeZ = baseZOrder;
  let imageZ = baseZOrder + 40;
  let textZ = baseZOrder + 80;

  const isLandscape = pageWidth > pageHeight;
  const marginX = isLandscape ? 34 : 36;
  const bottomMargin = 24;
  const contentW = Math.max(520, pageWidth - marginX * 2);
  const sectionGap = isLandscape ? 14 : 18;
  let cursorY = includeTitleBanner ? (isLandscape ? 26 : 34) : args.startY;

  // --------------------------------------------------------------------------
  // 1. POSTER TITLE & SUBTITLE BANNER (Dead-center pixel-measured typography!)
  // --------------------------------------------------------------------------
  if (includeTitleBanner) {
    const hasSubtitle = Boolean(plan.subtitle);
    const titleFs = isLandscape ? 25 : 26;
    const titleMeasured = measureAndWrapText(
      mCtx,
      plan.title,
      titleFs,
      true,
      contentW - 44,
      headingFont,
      2
    );
    const titleH = Math.round(titleMeasured.lineCount * titleFs * 1.16);
    const subFs = 14;
    const subMeasured = hasSubtitle
      ? measureAndWrapText(mCtx, plan.subtitle, subFs, false, contentW - 56, bodyFont, 1)
      : null;
    const bannerH = Math.max(
      hasSubtitle ? 68 : 54,
      18 + titleH + (subMeasured ? subMeasured.lineCount * 18 + 6 : 0)
    );

    strokes.push(
      makeRectStroke(
        `info-title-box-${uid}`,
        marginX,
        cursorY,
        contentW,
        bannerH,
        pal.titleStroke,
        pal.titleFill,
        style === 'ink' ? 93 : 86,
        layerId,
        strokeZ++,
        'title-box',
        2.1
      )
    );

    const tPlaced = makeAlignedTextObject({
      mCtx,
      id: `info-title-txt-${uid}`,
      regionX: marginX + 22,
      regionY: cursorY + (hasSubtitle ? 9 : Math.max(10, Math.round((bannerH - titleH) * 0.5))),
      regionW: contentW - 44,
      text: plan.title,
      color: pal.titleText,
      fontSize: titleFs,
      lineHeight: 1.15,
      bold: true,
      align: 'center',
      fontFamily: headingFont,
      layerId,
      zOrder: textZ++,
      maxLines: 2,
    });
    texts.push(tPlaced.obj);

    if (hasSubtitle) {
      const sPlaced = makeAlignedTextObject({
        mCtx,
        id: `info-sub-txt-${uid}`,
        regionX: marginX + 28,
        regionY: cursorY + 11 + tPlaced.height + 3,
        regionW: contentW - 56,
        text: plan.subtitle,
        color: pal.subtitleText,
        fontSize: subFs,
        lineHeight: 1.2,
        bold: false,
        align: 'center',
        fontFamily: bodyFont,
        layerId,
        zOrder: textZ++,
        maxLines: 1,
      });
      texts.push(sPlaced.obj);
    }

    cursorY += bannerH + sectionGap;
  }

  // --------------------------------------------------------------------------
  // 2. HERO CORE PRINCIPLE + EQUATION / LAW PILL
  //    Landscape: Side-by-side 2-zone Hero Strip (saves ~52px vertical space!)
  //    Portrait:  Full-width Principle + Dead-center Formula Pill underneath
  // --------------------------------------------------------------------------
  const hasFormula = Boolean(plan.formula);
  if (plan.corePrinciple || hasFormula) {
    const formulaFs = isLandscape ? 16 : 17;
    const formulaMeasured = hasFormula
      ? measureAndWrapText(mCtx, plan.formula, formulaFs, true, Math.round(contentW * 0.42), headingFont, 2)
      : null;
    const pillW = formulaMeasured
      ? Math.min(
          isLandscape ? Math.round(contentW * 0.36) : contentW - 48,
          Math.max(210, formulaMeasured.maxLineW + 38)
        )
      : 0;
    const pillH = formulaMeasured ? Math.max(36, formulaMeasured.lineCount * 22 + 14) : 0;

    const sideBySideHero = isLandscape && hasFormula && Boolean(plan.corePrinciple);
    const defRegionW = sideBySideHero ? contentW - pillW - 56 : contentW - 40;
    const defFs = isLandscape ? 15.5 : 16.5;

    const lblPlaced = makeAlignedTextObject({
      mCtx,
      id: `info-core-lbl-${uid}`,
      regionX: marginX + 18,
      regionY: cursorY + 10,
      regionW: defRegionW,
      text: plan.coreLabel,
      color: pal.accentText,
      fontSize: 12.5,
      bold: true,
      align: 'left',
      fontFamily: headingFont,
      layerId,
      zOrder: textZ++,
      maxLines: 1,
    });

    const bodyPlaced = makeAlignedTextObject({
      mCtx,
      id: `info-core-body-${uid}`,
      regionX: marginX + 18,
      regionY: cursorY + 29,
      regionW: defRegionW,
      text: plan.corePrinciple,
      color: pal.bodyText,
      fontSize: Math.round(defFs),
      lineHeight: 1.24,
      bold: false,
      align: 'left',
      fontFamily: bodyFont,
      layerId,
      zOrder: textZ++,
      maxLines: isLandscape ? 3 : 4,
    });

    const heroH = sideBySideHero
      ? Math.max(76, 36 + bodyPlaced.height + 10, pillH + 24)
      : Math.max(82, 36 + bodyPlaced.height + (hasFormula ? pillH + 18 : 12));

    strokes.push(
      makeRectStroke(
        `info-hero-card-${uid}`,
        marginX,
        cursorY,
        contentW,
        heroH,
        pal.heroStroke,
        pal.heroFill,
        pal.heroTransparency,
        layerId,
        strokeZ++,
        'rectangle',
        1.6,
        12
      )
    );
    texts.push(lblPlaced.obj, bodyPlaced.obj);

    if (hasFormula && formulaMeasured) {
      const pillX = sideBySideHero
        ? Math.round(marginX + contentW - pillW - 18)
        : Math.round(marginX + (contentW - pillW) * 0.5);
      const pillY = sideBySideHero
        ? Math.round(cursorY + (heroH - pillH) * 0.5)
        : Math.round(cursorY + heroH - pillH - 10);

      strokes.push(
        makeRectStroke(
          `info-formula-pill-${uid}`,
          pillX,
          pillY,
          pillW,
          pillH,
          pal.formulaStroke,
          pal.formulaFill,
          84,
          layerId,
          strokeZ++,
          'rectangle',
          1.6,
          9
        )
      );
      const fPlaced = makeAlignedTextObject({
        mCtx,
        id: `info-formula-txt-${uid}`,
        regionX: pillX + 12,
        regionY: Math.round(pillY + (pillH - formulaMeasured.lineCount * formulaFs * 1.18) * 0.5),
        regionW: pillW - 24,
        text: plan.formula,
        color: pal.formulaText,
        fontSize: formulaFs,
        lineHeight: 1.18,
        bold: true,
        align: 'center',
        fontFamily: headingFont,
        layerId,
        zOrder: textZ++,
        maxLines: 2,
      });
      texts.push(fPlaced.obj);
    }

    cursorY += heroH + sectionGap;
  }

  // --------------------------------------------------------------------------
  // 3. PRE-MEASURE BOTTOM SYNTHESIS STRIP SO 0 SECTIONS ARE EVER DROPPED!
  // --------------------------------------------------------------------------
  const synthBoxes: Array<{ box: RawSynthesisBox; isPitfall: boolean }> = [];
  if (plan.applicationCard) synthBoxes.push({ box: plan.applicationCard, isPitfall: false });
  if (plan.pitfallCard) synthBoxes.push({ box: plan.pitfallCard, isPitfall: true });

  const synthColGap = 18;
  const synthColW =
    synthBoxes.length === 2
      ? Math.floor((contentW - synthColGap) / 2)
      : contentW;
  const synthBodyFs = isLandscape ? 13.5 : 14;
  let reservedBottomH = 0;

  const preparedSynth = synthBoxes.map(({ box, isPitfall }) => {
    const labelStr = toCleanGreekUppercase(
      box.label ||
        (isPitfall
          ? locale === 'el'
            ? 'ΠΡΟΣΟΧΗ — ΣΥΧΝΗ ΠΑΓΙΔΑ'
            : 'COMMON MISCONCEPTION'
          : locale === 'el'
          ? 'ΕΦΑΡΜΟΓΗ & ΠΕΙΡΑΜΑ'
          : 'IN PRACTICE & LAB')
    );
    const combinedBody = box.heading
      ? `${box.heading.trim()}: ${(box.body || '').trim()}`
      : (box.body || '').trim();
    const m = measureAndWrapText(
      mCtx,
      combinedBody,
      Math.round(synthBodyFs),
      false,
      synthColW - 32,
      bodyFont,
      isLandscape ? 3 : 4
    );
    const boxH = Math.max(isLandscape ? 88 : 104, 34 + Math.round(m.lineCount * Math.round(synthBodyFs) * 1.24) + 12);
    if (boxH > reservedBottomH) reservedBottomH = boxH;
    return { labelStr, combinedBody, isPitfall };
  });

  const bottomBudgetWithGap = reservedBottomH > 0 ? reservedBottomH + sectionGap : 0;
  const availMiddleH = Math.max(
    240,
    pageHeight - bottomMargin - cursorY - bottomBudgetWithGap
  );

  // --------------------------------------------------------------------------
  // 4. RESOLVE CURATED LIBRARY ASSETS (PASS 1 ID + PASS 2 PER-CARD KEYWORDS)
  // --------------------------------------------------------------------------
  const usedAssetUrls = new Set<string>();
  const resolvedCardAssets: Array<MatchedLibraryAsset | undefined> = [];
  for (const card of plan.cards) {
    let chosen = card.libraryAssetId ? libraryAssetMap.get(card.libraryAssetId.trim()) : undefined;
    if (chosen && usedAssetUrls.has(chosen.url)) {
      chosen = undefined;
    }
    if (!chosen) {
      const kw = [
        ...(Array.isArray(card.searchKeywords) ? card.searchKeywords : []),
        card.heading || '',
      ];
      chosen = await findBestLibraryAssetForKeywords(kw, locale, usedAssetUrls);
    }
    if (chosen) {
      usedAssetUrls.add(chosen.url);
    }
    resolvedCardAssets.push(chosen);
  }

  const probedCardDims = await Promise.all(
    resolvedCardAssets.map((asset) =>
      asset ? probeImageNaturalDimensions(asset.url) : Promise.resolve({ width: 280, height: 165 })
    )
  );

  // --------------------------------------------------------------------------
  // 5. RENDER ADAPTIVE MIDDLE VISUAL CARDS + VECTOR FLOW ARROWS
  // --------------------------------------------------------------------------
  const cards = plan.cards;
  if (cards.length > 0) {
    const placeCardVisual = (
      card: RawInfographicCard,
      cIdx: number,
      zoneX: number,
      zoneY: number,
      zoneW: number,
      zoneH: number,
      accent: CardAccentTheme
    ) => {
      const libAsset = resolvedCardAssets[cIdx];
      const nat = probedCardDims[cIdx] || { width: 280, height: 165 };
      const sc = Math.min(zoneW / Math.max(1, nat.width), zoneH / Math.max(1, nat.height));
      const drawW = Math.max(64, Math.round(nat.width * sc));
      const drawH = Math.max(48, Math.round(nat.height * sc));
      const imgX = Math.round(zoneX + (zoneW - drawW) * 0.5);
      const imgY = Math.round(zoneY + (zoneH - drawH) * 0.5);

      if (libAsset) {
        images.push({
          id: `info-card-img-${cIdx}-${uid}`,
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
        const svgUrl = sanitizeSvgToDataUrl(card.svgMarkup || '');
        if (svgUrl) {
          images.push({
            id: `info-card-img-${cIdx}-${uid}`,
            x: imgX,
            y: imgY,
            width: drawW,
            height: drawH,
            naturalWidth: 280,
            naturalHeight: 165,
            dataUrl: svgUrl,
            originalDataUrl: svgUrl,
            layerId,
            zOrder: imageZ++,
          });
        }
        if (Array.isArray(card.labels)) {
          card.labels.slice(0, 2).forEach((lbl, lIdx) => {
            const tStr = (lbl.text || '').trim();
            if (!tStr) return;
            const rx = typeof lbl.rx === 'number' ? Math.max(0.03, Math.min(0.80, lbl.rx)) : 0.72;
            const ry = typeof lbl.ry === 'number' ? Math.max(0.08, Math.min(0.82, lbl.ry)) : 0.18;
            texts.push({
              id: `info-card-lbl-${cIdx}-${lIdx}-${uid}`,
              x: Math.round(imgX + rx * drawW),
              y: Math.round(imgY + ry * drawH),
              text: tStr,
              color:
                style === 'ink'
                  ? '#1b2a4a'
                  : style === 'vintage'
                  ? '#7c4d2b'
                  : lbl.color || accent.headerText,
              fontSize: 13,
              bold: true,
              fontFamily: headingFont,
              layerId,
              zOrder: textZ++,
            });
          });
        }
      }
    };

    // Helper to render semantic card frame + top header strip + optional bottom highlight chip
    const renderCardShell = (
      cIdx: number,
      cx: number,
      cy: number,
      cw: number,
      ch: number,
      headerH: number,
      badgeStr: string,
      headingStr: string,
      accent: CardAccentTheme
    ) => {
      strokes.push(
        makeRectStroke(
          `info-card-${cIdx}-${uid}`,
          cx,
          cy,
          cw,
          ch,
          accent.cardStroke,
          accent.cardFill,
          pal.cardTransparency,
          layerId,
          strokeZ++,
          'rectangle',
          1.6,
          12
        )
      );
      strokes.push(
        makeRectStroke(
          `info-card-hdr-${cIdx}-${uid}`,
          cx,
          cy,
          cw,
          headerH,
          accent.headerStroke,
          accent.headerFill,
          pal.headerTransparency,
          layerId,
          strokeZ++,
          'rectangle',
          1.4,
          10
        )
      );
      const fullHeaderTitle = badgeStr
        ? `${toCleanGreekUppercase(badgeStr)} • ${headingStr}`
        : headingStr;
      const hdrPlaced = makeAlignedTextObject({
        mCtx,
        id: `info-card-head-${cIdx}-${uid}`,
        regionX: cx + 12,
        regionY: Math.round(cy + (headerH - 19) * 0.5),
        regionW: cw - 24,
        text: fullHeaderTitle,
        color: accent.headerText,
        fontSize: 14.5,
        lineHeight: 1.15,
        bold: true,
        align: 'center',
        fontFamily: headingFont,
        layerId,
        zOrder: textZ++,
        maxLines: 1,
      });
      texts.push(hdrPlaced.obj);
    };

    const renderBottomChipIfPresent = (
      chipRaw: string | undefined,
      cIdx: number,
      regionX: number,
      chipY: number,
      regionW: number,
      accent: CardAccentTheme
    ) => {
      const chipText = (chipRaw || '').trim();
      if (!chipText) return;
      const chipH = 26;
      strokes.push(
        makeRectStroke(
          `info-card-chip-${cIdx}-${uid}`,
          regionX,
          chipY,
          regionW,
          chipH,
          accent.chipStroke,
          accent.chipFill,
          84,
          layerId,
          strokeZ++,
          'rectangle',
          1.2,
          7
        )
      );
      const chipPlaced = makeAlignedTextObject({
        mCtx,
        id: `info-card-chiptxt-${cIdx}-${uid}`,
        regionX: regionX + 8,
        regionY: chipY + 5,
        regionW: regionW - 16,
        text: chipText,
        color: accent.chipText,
        fontSize: 12.5,
        lineHeight: 1.15,
        bold: true,
        align: 'center',
        fontFamily: headingFont,
        layerId,
        zOrder: textZ++,
        maxLines: 1,
      });
      texts.push(chipPlaced.obj);
    };

    if (plan.archetype === 'concept_grid' && cards.length >= 4) {
      // 2x2 Poster Grid (4 Thematic Cards)
      const colGap = 18;
      const rowGap = 16;
      const cardW = Math.floor((contentW - colGap) / 2);
      const cardH = Math.max(196, Math.floor((availMiddleH - rowGap) / 2));
      const headerH = 34;

      cards.slice(0, 4).forEach((card, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const cx = marginX + col * (cardW + colGap);
        const cy = cursorY + row * (cardH + rowGap);
        const accent = pal.cardAccents[idx % pal.cardAccents.length];

        renderCardShell(
          idx,
          cx,
          cy,
          cardW,
          cardH,
          headerH,
          card.badge || `0${idx + 1}`,
          (card.heading || '').trim(),
          accent
        );

        const hasChip = Boolean((card.highlightChip || '').trim());
        if (isLandscape) {
          // Horizontal split inside each 620x245 landscape card: Left Diagram | Right Explanation + Bottom Chip
          const visW = Math.min(238, Math.round(cardW * 0.40));
          const visH = cardH - headerH - 18;
          placeCardVisual(card, idx, cx + 12, cy + headerH + 9, visW, visH, accent);

          const txtX = cx + visW + 24;
          const txtW = cardW - visW - 36;
          const bodyStr = [
            (card.body || card.caption || '').trim(),
            ...(Array.isArray(card.bullets)
              ? card.bullets.slice(0, 2).map((b) => `• ${b.replace(/^[•\-*]\s*/, '').trim()}`)
              : []),
          ]
            .filter(Boolean)
            .join('\n');

          const maxTextH = cardH - headerH - (hasChip ? 48 : 18);
          const maxBodyLines = Math.max(2, Math.floor(maxTextH / 18));
          const bPlaced = makeAlignedTextObject({
            mCtx,
            id: `info-card-body-${idx}-${uid}`,
            regionX: txtX,
            regionY: cy + headerH + 12,
            regionW: txtW,
            text: bodyStr,
            color: pal.bodyText,
            fontSize: 14,
            lineHeight: 1.24,
            bold: false,
            align: 'left',
            fontFamily: bodyFont,
            layerId,
            zOrder: textZ++,
            maxLines: maxBodyLines,
          });
          texts.push(bPlaced.obj);

          if (hasChip) {
            renderBottomChipIfPresent(
              card.highlightChip,
              idx,
              txtX,
              cy + cardH - 34,
              txtW,
              accent
            );
          }
        } else {
          // Portrait 2x2 card: Top Header -> Diagram -> Explanation -> Bottom Chip
          const visH = Math.max(96, Math.min(156, Math.round((cardH - headerH) * 0.48)));
          placeCardVisual(card, idx, cx + 16, cy + headerH + 8, cardW - 32, visH, accent);

          const txtY = cy + headerH + visH + 14;
          const maxTextH = cy + cardH - (hasChip ? 38 : 10) - txtY;
          const maxLines = Math.max(2, Math.floor(maxTextH / 18));
          const bodyStr = (card.body || card.caption || (card.bullets || []).join(' • ')).trim();
          const bPlaced = makeAlignedTextObject({
            mCtx,
            id: `info-card-body-${idx}-${uid}`,
            regionX: cx + 14,
            regionY: txtY,
            regionW: cardW - 28,
            text: bodyStr,
            color: pal.bodyText,
            fontSize: 14,
            lineHeight: 1.22,
            bold: false,
            align: 'left',
            fontFamily: bodyFont,
            layerId,
            zOrder: textZ++,
            maxLines,
          });
          texts.push(bPlaced.obj);

          if (hasChip) {
            renderBottomChipIfPresent(
              card.highlightChip,
              idx,
              cx + 14,
              cy + cardH - 33,
              cardW - 28,
              accent
            );
          }
        }
      });

      cursorY += cardH * 2 + rowGap + sectionGap;
    } else if (plan.archetype === 'process' && !isLandscape) {
      // Portrait Process Flow: 3 Full-Width Stacked Horizontal-Split Stage Cards connected by Downward Vector Arrows (↓)
      const stageCount = Math.min(3, cards.length);
      const arrowGap = 24;
      const cardH = Math.max(
        168,
        Math.floor((availMiddleH - arrowGap * (stageCount - 1)) / stageCount)
      );
      const headerH = 34;

      cards.slice(0, stageCount).forEach((card, idx) => {
        const cy = cursorY + idx * (cardH + arrowGap);
        const accent = pal.cardAccents[idx % pal.cardAccents.length];

        renderCardShell(
          idx,
          marginX,
          cy,
          contentW,
          cardH,
          headerH,
          card.badge || (locale === 'el' ? `ΣΤΑΔΙΟ ${idx + 1}` : `STAGE ${idx + 1}`),
          (card.heading || '').trim(),
          accent
        );

        const visW = Math.min(250, Math.round(contentW * 0.32));
        const visH = cardH - headerH - 16;
        placeCardVisual(card, idx, marginX + 14, cy + headerH + 8, visW, visH, accent);

        const txtX = marginX + visW + 28;
        const txtW = contentW - visW - 44;
        const hasChip = Boolean((card.highlightChip || '').trim());
        const bodyStr = [
          (card.body || card.caption || '').trim(),
          ...(Array.isArray(card.bullets)
            ? card.bullets.slice(0, 2).map((b) => `• ${b.replace(/^[•\-*]\s*/, '').trim()}`)
            : []),
        ]
          .filter(Boolean)
          .join('\n');

        const maxTextH = cardH - headerH - (hasChip ? 46 : 16);
        const bPlaced = makeAlignedTextObject({
          mCtx,
          id: `info-card-body-${idx}-${uid}`,
          regionX: txtX,
          regionY: cy + headerH + 12,
          regionW: txtW,
          text: bodyStr,
          color: pal.bodyText,
          fontSize: 15,
          lineHeight: 1.24,
          bold: false,
          align: 'left',
          fontFamily: bodyFont,
          layerId,
          zOrder: textZ++,
          maxLines: Math.max(2, Math.floor(maxTextH / 19)),
        });
        texts.push(bPlaced.obj);

        if (hasChip) {
          renderBottomChipIfPresent(
            card.highlightChip,
            idx,
            txtX,
            cy + cardH - 34,
            txtW,
            accent
          );
        }

        if (idx < stageCount - 1) {
          const midX = Math.round(marginX + contentW * 0.5);
          strokes.push(
            makeArrowStroke(
              `info-flow-arrow-${idx}-${uid}`,
              midX,
              cy + cardH + 3,
              midX,
              cy + cardH + arrowGap - 3,
              pal.arrowColor,
              layerId,
              strokeZ++,
              2.6
            )
          );
        }
      });

      cursorY += stageCount * cardH + (stageCount - 1) * arrowGap + sectionGap;
    } else {
      // Multi-Column Pillar Cards:
      // - Landscape 'process' (3 columns connected by horizontal vector arrows ->)
      // - Landscape or Portrait 'comparison' (2 or 3 parallel comparison pillars)
      const colCount = Math.min(3, cards.length);
      const isHorizontalFlow = plan.archetype === 'process';
      const colGap = isHorizontalFlow ? 32 : 18;
      const colW = Math.floor((contentW - colGap * (colCount - 1)) / colCount);
      const cardH = Math.max(280, availMiddleH);
      const headerH = 36;

      cards.slice(0, colCount).forEach((card, idx) => {
        const cx = marginX + idx * (colW + colGap);
        const cy = cursorY;
        const accent = pal.cardAccents[idx % pal.cardAccents.length];

        renderCardShell(
          idx,
          cx,
          cy,
          colW,
          cardH,
          headerH,
          card.badge ||
            (isHorizontalFlow
              ? locale === 'el'
                ? `ΣΤΑΔΙΟ ${idx + 1}`
                : `STAGE ${idx + 1}`
              : ''),
          (card.heading || '').trim(),
          accent
        );

        const visH = Math.max(115, Math.min(205, Math.round((cardH - headerH) * 0.45)));
        placeCardVisual(card, idx, cx + 14, cy + headerH + 10, colW - 28, visH, accent);

        const hasChip = Boolean((card.highlightChip || '').trim());
        const txtY = cy + headerH + visH + 18;
        const availTxtH = cy + cardH - (hasChip ? 40 : 12) - txtY;
        const bodyLinesArr: string[] = [];
        if ((card.body || card.caption || '').trim()) {
          bodyLinesArr.push((card.body || card.caption || '').trim());
        }
        if (Array.isArray(card.bullets)) {
          for (const b of card.bullets.slice(0, 3)) {
            const cleanB = (b || '').replace(/^[•\-*]\s*/, '').trim();
            if (cleanB) bodyLinesArr.push(`• ${cleanB}`);
          }
        }
        const bodyFs = colW < 310 ? 13.5 : 14.5;
        const maxLines = Math.max(3, Math.floor(availTxtH / (bodyFs * 1.25)));
        const bPlaced = makeAlignedTextObject({
          mCtx,
          id: `info-card-body-${idx}-${uid}`,
          regionX: cx + 14,
          regionY: txtY,
          regionW: colW - 28,
          text: bodyLinesArr.join('\n'),
          color: pal.bodyText,
          fontSize: Math.round(bodyFs),
          lineHeight: 1.24,
          bold: false,
          align: 'left',
          fontFamily: bodyFont,
          layerId,
          zOrder: textZ++,
          maxLines,
        });
        texts.push(bPlaced.obj);

        if (hasChip) {
          renderBottomChipIfPresent(
            card.highlightChip,
            idx,
            cx + 14,
            cy + cardH - 34,
            colW - 28,
            accent
          );
        }

        if (isHorizontalFlow && idx < colCount - 1) {
          const arrowY = Math.round(cy + cardH * 0.5);
          strokes.push(
            makeArrowStroke(
              `info-flow-arrow-${idx}-${uid}`,
              cx + colW + 4,
              arrowY,
              cx + colW + colGap - 4,
              arrowY,
              pal.arrowColor,
              layerId,
              strokeZ++,
              2.8
            )
          );
        }
      });

      cursorY += cardH + sectionGap;
    }
  }

  // --------------------------------------------------------------------------
  // 6. BOTTOM DUAL PEDAGOGICAL SYNTHESIS STRIP
  //    Left:  ΕΦΑΡΜΟΓΗ & ΠΕΙΡΑΜΑ (Real-World / Lab Verification)
  //    Right: ΠΡΟΣΟΧΗ — ΣΥΧΝΗ ΠΑΓΙΔΑ (#1 Student Exam Misconception)
  // --------------------------------------------------------------------------
  if (preparedSynth.length > 0) {
    const finalStripH = Math.max(
      76,
      Math.min(reservedBottomH, pageHeight - bottomMargin - cursorY)
    );
    preparedSynth.forEach((item, idx) => {
      const sx = marginX + idx * (synthColW + synthColGap);
      const strokeCol = item.isPitfall ? pal.pitfallStroke : pal.appStroke;
      const fillCol = item.isPitfall ? pal.pitfallFill : pal.appFill;
      const accentCol = item.isPitfall ? pal.pitfallAccent : pal.appAccent;

      strokes.push(
        makeRectStroke(
          `info-synth-card-${idx}-${uid}`,
          sx,
          cursorY,
          synthColW,
          finalStripH,
          strokeCol,
          fillCol,
          style === 'ink' ? 94 : 88,
          layerId,
          strokeZ++,
          'rectangle',
          1.6,
          11
        )
      );

      const lbl = makeAlignedTextObject({
        mCtx,
        id: `info-synth-lbl-${idx}-${uid}`,
        regionX: sx + 16,
        regionY: cursorY + 9,
        regionW: synthColW - 32,
        text: item.labelStr,
        color: accentCol,
        fontSize: 12,
        bold: true,
        align: 'left',
        fontFamily: headingFont,
        layerId,
        zOrder: textZ++,
        maxLines: 1,
      });
      texts.push(lbl.obj);

      const maxLines = Math.max(2, Math.floor((finalStripH - 34) / (Math.round(synthBodyFs) * 1.24)));
      const bdy = makeAlignedTextObject({
        mCtx,
        id: `info-synth-body-${idx}-${uid}`,
        regionX: sx + 16,
        regionY: cursorY + 28,
        regionW: synthColW - 32,
        text: item.combinedBody,
        color: pal.bodyText,
        fontSize: Math.round(synthBodyFs),
        lineHeight: 1.24,
        bold: false,
        align: 'left',
        fontFamily: bodyFont,
        layerId,
        zOrder: textZ++,
        maxLines,
      });
      texts.push(bdy.obj);
    });
  }

  return { strokes, texts, images, archetypeUsed: plan.archetype };
}

function extractCleanJsonFromModelText(rawText: string): RawInfographicPlan | null {
  let cleaned = rawText.trim();
  const fence = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) cleaned = fence[1].trim();
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }
  const parsed = JSON.parse(cleaned) as RawInfographicPlan;
  if (!parsed) return null;
  const hasCards = Array.isArray(parsed.cards) && parsed.cards.length > 0;
  const hasLegacy = Boolean(parsed.definitionText || (parsed.examples && parsed.examples.length > 0));
  if (!hasCards && !hasLegacy) return null;
  return parsed;
}

/**
 * Generates a publication-grade, 100% editable 1-page Infographic (native StrokeObjects,
 * pixel-aligned Akrivi/Niki/Calligraphic TextObjects, and curated/layered SVG ImageObjects)
 * for any given topic title in Greek (`el`) or English (`en`).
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
  preferredArchetype?: InfographicArchetype;
  layerId: string;
  baseZOrder: number;
  onProgress?: (msg: string) => void;
}): Promise<GeneratedInfographicResult | null> {
  // 1. Pass-1 Curated Library Lookup (0ms, 0 tokens!)
  const matchedLibraryAssets = await findMatchingLibraryAssetsForTopic(args.title, args.locale);
  const libraryAssetMap = new Map(matchedLibraryAssets.map((a) => [a.id, a]));
  const prompt = buildInfographicPrompt(
    args.title,
    args.style,
    args.locale,
    matchedLibraryAssets,
    args.preferredArchetype || 'auto'
  );

  const byokKey = readStoredUserByokGeminiKey();
  const apiKeys = byokKey ? [byokKey, GEMINI_CLOUD_PROXY_SENTINEL] : [GEMINI_CLOUD_PROXY_SENTINEL];
  const opId = beginLogicalGeminiOperation('infographic');

  try {
    for (const key of apiKeys) {
      for (const modelName of INFOGRAPHIC_CANDIDATE_MODELS) {
        try {
          args.onProgress?.(
            args.locale === 'el'
              ? `✨ Σχεδιασμός Infographic με ${modelName.replace('gemini-', 'Gemini ')}...`
              : `✨ Designing Infographic with ${modelName.replace('gemini-', 'Gemini ')}...`
          );

          const generationConfig = buildGeneratorGenerationConfig(modelName);
          let rawText = '';

          if (key === GEMINI_CLOUD_PROXY_SENTINEL) {
            const proxyRes = await callGeminiViaCloudProxy({
              model: modelName,
              feature: 'infographic',
              operationId: opId,
              timeoutMs: GENERATOR_TIMEOUT_MS,
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig,
            });
            if (proxyRes.quotaError === 'ai_daily' || proxyRes.quotaError === 'ai_weekly') {
              throw new Error(`QUOTA_${proxyRes.quotaError.toUpperCase()}`);
            }
            if (!proxyRes.ok || !proxyRes.rawText) continue;
            rawText = proxyRes.rawText;
          } else {
            const resp = await fetch(
              `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
                modelName
              )}:generateContent?key=${encodeURIComponent(key)}`,
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                signal: AbortSignal.timeout(GENERATOR_TIMEOUT_MS),
                body: JSON.stringify({
                  contents: [{ parts: [{ text: prompt }] }],
                  generationConfig,
                }),
              }
            );
            if (!resp.ok) continue;
            const json = await resp.json();
            // Filter out thinking (`thought: true`) parts and join all JSON output parts!
            rawText = (json?.candidates?.[0]?.content?.parts || [])
              .filter((p: any) => typeof p?.text === 'string' && !p.thought)
              .map((p: any) => p.text)
              .join('')
              .trim();
          }

          if (!rawText) continue;
          const parsed = extractCleanJsonFromModelText(rawText);
          if (!parsed) continue;

          // Reject Greeklish / Latin-transliterated responses when Greek locale is requested!
          if (args.locale === 'el') {
            const sampleGreek = `${parsed.corePrinciple || parsed.definitionText || ''} ${
              parsed.cards?.[0]?.body || ''
            }`;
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
            preferredArchetype: args.preferredArchetype,
            libraryAssetMap,
            layerId: args.layerId,
            baseZOrder: args.baseZOrder,
          });

          void import('../../features/admin/services/trafficService').then((m) =>
            m.trackAiAction('infographic')
          );
          return {
            strokes: built.strokes,
            texts: built.texts,
            images: built.images,
            modelUsed: modelName,
            archetypeUsed: built.archetypeUsed,
          };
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
