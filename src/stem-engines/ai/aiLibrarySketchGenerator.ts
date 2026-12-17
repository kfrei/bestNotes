import {
  beginLogicalGeminiOperation,
  callGeminiViaCloudProxy,
  finishLogicalGeminiOperation,
  readStoredUserByokGeminiKey,
} from '../../services/ai/geminiClientProxy';

/**
 * AI Library Sketch Generator
 * ---------------------------
 * When a Library search does not return a good match, this engine creates 2 sketch variants
 * that visually match the curated ExplainBoards library style.
 *
 * Engines (€0 server cost by design):
 * 1. BYOK key present  -> Nano Banana image model (`gemini-3.1-flash-image-preview`) with 1-2 of our own
 *    library sketches attached as STYLE REFERENCES, then automatic white-background -> transparent matting.
 * 2. Otherwise          -> Pure Gemini text cascade (Rule §6) drawing layered textbook-style SVG sketches
 *    via the secure Cloud Proxy (1 logical AI quota unit per click, regardless of fallbacks).
 */

export type AiLibrarySketchMode = 'svg' | 'flux';

export interface AiLibrarySketchVariant {
  id: string;
  dataUrl: string;
  engine: 'flux' | 'nano-banana' | 'svg';
  title: string;
}

const SKETCH_TIMEOUT_MS = 95_000;
const IMAGE_MODEL = 'gemini-3.1-flash-image-preview';

const SVG_SKETCH_MODELS = [
  'gemini-4-hydrogen',
  'gemini-3.8-flash',
  'gemini-3.6-flash',
  'gemini-3-flash-preview',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite-preview',
  'gemini-2.5-flash',
];

/** In-memory session cache so re-typing the same keyword never spends a 2nd AI call. */
const sessionSketchCache = new Map<string, AiLibrarySketchVariant[]>();

export function getCachedAiLibrarySketches(
  query: string,
  mode: AiLibrarySketchMode = 'svg'
): AiLibrarySketchVariant[] | null {
  return sessionSketchCache.get(`${mode}::${normalizeCacheKey(query)}`) || null;
}

function normalizeCacheKey(q: string): string {
  return q
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function loadImageEl(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (/^https?:|^\//.test(src)) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image load failed'));
    img.src = src;
  });
}

/** Rasterize a library reference (SVG or PNG URL) to a compact white-backed JPEG base64 for style conditioning. */
async function rasterizeReferenceToJpegBase64(url: string): Promise<string | null> {
  try {
    const img = await loadImageEl(url);
    const natW = Math.max(1, img.naturalWidth || img.width || 512);
    const natH = Math.max(1, img.naturalHeight || img.height || 512);
    const scale = Math.min(1, 512 / Math.max(natW, natH));
    const w = Math.max(1, Math.round(natW * scale));
    const h = Math.max(1, Math.round(natH * scale));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return c.toDataURL('image/jpeg', 0.86).split(',')[1] || null;
  } catch {
    return null;
  }
}

/**
 * Edge flood-fill white/near-white background -> transparent, with soft anti-aliased fringe
 * decontamination, then auto-trim so the inserted sketch has a tight selection box.
 */
async function makeWhiteBackgroundTransparent(dataUrl: string): Promise<string> {
  const img = await loadImageEl(dataUrl);
  const natW = Math.max(1, img.naturalWidth || img.width);
  const natH = Math.max(1, img.naturalHeight || img.height);
  const scale = Math.min(1, 1024 / Math.max(natW, natH));
  const w = Math.max(1, Math.round(natW * scale));
  const h = Math.max(1, Math.round(natH * scale));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return dataUrl;
  ctx.drawImage(img, 0, 0, w, h);
  const id = ctx.getImageData(0, 0, w, h);
  const d = id.data;

  // Background reference = median of border pixels
  const border: number[][] = [];
  const step = Math.max(1, Math.floor(Math.max(w, h) / 120));
  for (let x = 0; x < w; x += step) {
    border.push([x, 0], [x, h - 1]);
  }
  for (let y = 0; y < h; y += step) {
    border.push([0, y], [w - 1, y]);
  }
  const lums = border
    .map(([x, y]) => {
      const i = (y * w + x) * 4;
      return [d[i], d[i + 1], d[i + 2], 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]];
    })
    .sort((a, b) => a[3] - b[3]);
  const ref = lums[Math.floor(lums.length * 0.6)] || [255, 255, 255, 255];
  if (ref[3] < 200) return dataUrl; // Not a light background — leave untouched

  const hardTol = 30;
  const softTol = 62;
  const total = w * h;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let qh = 0;
  let qt = 0;
  const dist = (p: number) => {
    const i = p * 4;
    return Math.hypot(d[i] - ref[0], d[i + 1] - ref[1], d[i + 2] - ref[2]);
  };
  const seed = (x: number, y: number) => {
    const p = y * w + x;
    if (!visited[p] && dist(p) <= hardTol) {
      visited[p] = 1;
      queue[qt++] = p;
    }
  };
  for (let x = 0; x < w; x++) {
    seed(x, 0);
    seed(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    seed(0, y);
    seed(w - 1, y);
  }
  while (qh < qt) {
    const cur = queue[qh++];
    d[cur * 4 + 3] = 0;
    const x = cur % w;
    const y = (cur - x) / w;
    const nbs = [x > 0 ? cur - 1 : -1, x < w - 1 ? cur + 1 : -1, y > 0 ? cur - w : -1, y < h - 1 ? cur + w : -1];
    for (const nb of nbs) {
      if (nb < 0 || visited[nb]) continue;
      const dd = dist(nb);
      if (dd <= hardTol) {
        visited[nb] = 1;
        queue[qt++] = nb;
      } else if (dd <= softTol) {
        visited[nb] = 1;
        const a = Math.max(0.05, (dd - hardTol) / (softTol - hardTol));
        const i = nb * 4;
        const inv = 1 - a;
        d[i] = Math.max(0, Math.min(255, Math.round((d[i] - inv * ref[0]) / a)));
        d[i + 1] = Math.max(0, Math.min(255, Math.round((d[i + 1] - inv * ref[1]) / a)));
        d[i + 2] = Math.max(0, Math.min(255, Math.round((d[i + 2] - inv * ref[2]) / a)));
        d[i + 3] = Math.round(d[i + 3] * a);
      }
    }
  }
  ctx.putImageData(id, 0, 0);

  // Auto-trim
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return dataUrl;
  const pad = 4;
  const tx = Math.max(0, minX - pad);
  const ty = Math.max(0, minY - pad);
  const tw = Math.min(w - tx, maxX - minX + 1 + pad * 2);
  const th = Math.min(h - ty, maxY - minY + 1 + pad * 2);
  const out = document.createElement('canvas');
  out.width = tw;
  out.height = th;
  const octx = out.getContext('2d');
  if (!octx) return c.toDataURL('image/png');
  octx.drawImage(c, tx, ty, tw, th, 0, 0, tw, th);
  return out.toDataURL('image/png');
}

function buildNanoBananaPrompt(query: string, locale: 'el' | 'en', variantIdx: number, hasRefs: boolean): string {
  const variantHint =
    variantIdx === 0
      ? 'a clear, iconic single-object view'
      : 'a slightly different composition (e.g. a small scene, cross-section, or labeled-free 3/4 view)';
  return `Create one educational illustration of: "${query}" (${locale === 'el' ? 'Greek school topic' : 'school topic'}).
${hasRefs ? 'MATCH THE EXACT ART STYLE of the attached reference sketches from our library: same hand-drawn ink outline weight, same soft colored-pencil / light watercolor shading, same warm natural palette and same level of detail.' : 'Art style: friendly hand-drawn textbook sketch, clean dark ink outlines, soft colored-pencil / light watercolor shading, warm natural palette.'}
Composition: ${variantHint}, centered, isolated on a PURE WHITE background, generous white margin, no shadows on the background, no frame, no border.
ABSOLUTELY NO text, letters, numbers, labels, watermarks or captions inside the image.
Scientifically accurate and suitable for students.`;
}

async function generateWithNanoBanana(
  apiKey: string,
  query: string,
  locale: 'el' | 'en',
  refBase64s: string[],
  variantIdx: number
): Promise<string | null> {
  const parts: any[] = [{ text: buildNanoBananaPrompt(query, locale, variantIdx, refBase64s.length > 0) }];
  for (const b64 of refBase64s) {
    parts.push({ inline_data: { mime_type: 'image/jpeg', data: b64 } });
  }
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${IMAGE_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(SKETCH_TIMEOUT_MS),
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: { responseModalities: ['IMAGE'] },
      }),
    }
  );
  if (!res.ok) return null;
  const json = await res.json();
  const outParts: any[] = json?.candidates?.[0]?.content?.parts || [];
  const imgPart = outParts.find((p) => p?.inlineData?.data || p?.inline_data?.data);
  const inline = imgPart?.inlineData || imgPart?.inline_data;
  if (!inline?.data) return null;
  const mime = inline.mimeType || inline.mime_type || 'image/png';
  return `data:${mime};base64,${inline.data}`;
}

function buildSvgSketchPrompt(query: string, locale: 'el' | 'en', hasStyleRefs: boolean): string {
  return `You are a master scientific & textbook illustrator for the ExplainBoards digital whiteboard library.
Draw 2 DISTINCT, publication-grade, rich hand-drawn SVG sketches of: "${query}" (${locale === 'el' ? 'Greek school topic — interpret the Greek keyword accurately' : 'school topic'}).

${hasStyleRefs ? 'ATTACHED STYLE REFERENCE IMAGES: Study the attached curated ExplainBoards library sketches carefully! Match their exact visual feel: warm hand-drawn ink outlines, organic curved silhouettes, soft natural colored-pencil / watercolor shading, and clean textbook clarity.' : 'EXPLAINBOARDS LIBRARY STYLE: Friendly hand-drawn textbook illustration, organic curved Bezier silhouettes (C/Q paths, NEVER rigid geometric boxes), dark warm ink outlines (stroke="#3b2a1a" or "#1b2a4a", stroke-width 1.6-2.4, stroke-linecap="round", stroke-linejoin="round").'}

ART QUALITY RULES (CRITICAL — NO SIMPLE CLIPART!):
- Build genuine multi-layered illustrations (50-120 clean SVG primitives per sketch):
  1. Base silhouette with rich <defs><linearGradient> / <radialGradient> fills for 3D volume, light & shadow (e.g. mineral facets & crystal sheen, rock strata, botanical veins, glass reflections, metallic specular highlights).
  2. Secondary structural details (cracks, crystal facets, highlights, small companion elements, soft ground shadow ellipse at opacity="0.14").
  3. Subtle hand-drawn ink hatching/texture strokes (opacity="0.28"-"0.48") and crisp outer ink contour.
- Variant 1: Iconic, unmistakable close-up hero object (3/4 perspective).
- Variant 2: Complementary composition (e.g. cross-section, natural habitat/mini-scene, or cluster/detail view).
- viewBox="0 0 320 240", well-centered inside x=14..306, y=12..228, 100% TRANSPARENT background (NO full-canvas background rect!).
- ZERO <text> elements, no letters, no numbers, no labels.

Return ONLY raw JSON: {"variants":[{"svg":"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 320 240'>...</svg>"},{"svg":"<svg ...>...</svg>"}]}`;
}

function sanitizeSvg(raw: string): string | null {
  const m = (raw || '').match(/<svg[\s\S]*?<\/svg>/i);
  if (!m) return null;
  let svg = m[0]
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<text[\s\S]*?<\/text>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|xlink:href)\s*=\s*["']\s*(?:https?:|javascript:)[^"']*["']/gi, '');
  if (!/xmlns\s*=/i.test(svg)) svg = svg.replace(/<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  if (!/viewBox\s*=/i.test(svg)) svg = svg.replace(/<svg/i, '<svg viewBox="0 0 320 240"');
  if ((svg.match(/<(path|circle|ellipse|rect|polygon|line|polyline)\b/gi) || []).length < 6) return null;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function parseSvgVariants(rawText: string): string[] {
  let cleaned = rawText.trim();
  const fence = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) cleaned = fence[1].trim();
  const a = cleaned.indexOf('{');
  const b = cleaned.lastIndexOf('}');
  const out: string[] = [];
  try {
    const parsed = JSON.parse(a >= 0 && b > a ? cleaned.slice(a, b + 1) : cleaned);
    for (const v of Array.isArray(parsed?.variants) ? parsed.variants : []) {
      const url = sanitizeSvg(typeof v === 'string' ? v : v?.svg || '');
      if (url) out.push(url);
    }
  } catch {
    // Fallback: extract raw <svg> blocks directly
    const blocks = rawText.match(/<svg[\s\S]*?<\/svg>/gi) || [];
    for (const blk of blocks) {
      const url = sanitizeSvg(blk.replace(/\\"/g, '"').replace(/\\n/g, ' '));
      if (url) out.push(url);
    }
  }
  return out.slice(0, 2);
}

function svgGenerationConfig(model: string): Record<string, unknown> {
  const base: Record<string, unknown> = {
    temperature: 0.65,
    responseMimeType: 'application/json',
    maxOutputTokens: 20480,
  };
  if (model.startsWith('gemini-4')) return { ...base, thinkingConfig: { thinkingLevel: 'medium' } };
  if (model.includes('lite')) return base;
  return { ...base, thinkingConfig: { thinkingBudget: 2048 } };
}

async function generateSvgVariants(
  query: string,
  locale: 'el' | 'en',
  byokKey: string,
  refBase64s: string[],
  onProgress?: (m: string) => void
): Promise<string[]> {
  const prompt = buildSvgSketchPrompt(query, locale, refBase64s.length > 0);
  const parts: any[] = [{ text: prompt }];
  for (const b64 of refBase64s) {
    parts.push({ inline_data: { mime_type: 'image/jpeg', data: b64 } });
  }
  const contents = [{ role: 'user', parts }];

  const opId = beginLogicalGeminiOperation('ai_sketch');
  try {
    for (const model of SVG_SKETCH_MODELS) {
      onProgress?.(`✨ Σχεδιάζεται σκίτσο «${query}» (${model.replace('gemini-', 'Gemini ')})...`);
      const generationConfig = svgGenerationConfig(model);
      let rawText = '';
      try {
        if (byokKey) {
          const res = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(byokKey)}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              signal: AbortSignal.timeout(SKETCH_TIMEOUT_MS),
              body: JSON.stringify({ contents, generationConfig }),
            }
          );
          if (!res.ok) continue;
          const json = await res.json();
          rawText = (json?.candidates?.[0]?.content?.parts || [])
            .filter((p: any) => typeof p?.text === 'string' && !p.thought)
            .map((p: any) => p.text)
            .join('');
        } else {
          const res = await callGeminiViaCloudProxy({
            model,
            feature: 'ai_sketch',
            operationId: opId,
            timeoutMs: SKETCH_TIMEOUT_MS,
            contents,
            generationConfig,
          });
          if (res.quotaError === 'ai_daily' || res.quotaError === 'ai_weekly') {
            throw new Error(`QUOTA_${res.quotaError.toUpperCase()}`);
          }
          if (res.status === 401) throw new Error('AUTH_REQUIRED');
          if (!res.ok || !res.rawText) continue;
          rawText = res.rawText;
        }
      } catch (err: any) {
        const msg = String(err?.message || '');
        if (msg.startsWith('QUOTA_') || msg === 'AUTH_REQUIRED') throw err;
        continue;
      }
      const variants = parseSvgVariants(rawText);
      if (variants.length > 0) return variants;
    }
  } finally {
    finishLogicalGeminiOperation();
  }
  return [];
}

async function generateWithCloudflareFluxProxy(
  query: string,
  locale: 'el' | 'en',
  onProgress?: (msg: string) => void
): Promise<string[]> {
  try {
    const { auth, cloudFunctions, httpsCallable } = await import('../../firebase');
    if (!auth.currentUser) {
      throw new Error('AUTH_REQUIRED');
    }
    onProgress?.(
      locale === 'el'
        ? `🎨 Δημιουργία 2 δωρεάν AI σκίτσων «${query}»...`
        : `🎨 Creating 2 free AI sketches "${query}"...`
    );
    const callable = httpsCallable<
      { query: string; locale: 'el' | 'en'; steps?: number },
      {
        ok: boolean;
        status: number;
        images?: string[];
        quotaError?: 'ai_daily' | 'ai_weekly' | 'auto_tags' | 'app_check';
        error?: string;
      }
    >(cloudFunctions, 'aiSketchImageProxy', { timeout: 60_000 });

    const res = await callable({ query, locale, steps: 6 });
    const data = res.data;
    if (data?.quotaError === 'ai_daily' || data?.quotaError === 'ai_weekly') {
      throw new Error(`QUOTA_${data.quotaError.toUpperCase()}`);
    }
    if (data?.ok && Array.isArray(data.images) && data.images.length > 0) {
      return data.images;
    }
    return [];
  } catch (err: any) {
    const msg = String(err?.message || '');
    const code = String(err?.code || '');
    if (msg.startsWith('QUOTA_') || msg === 'AUTH_REQUIRED') throw err;
    if (code.includes('unauthenticated')) throw new Error('AUTH_REQUIRED');
    return [];
  }
}

/**
 * Generates up to 2 AI sketch variants for a library search keyword that match our library style:
 * 1. Free Cloudflare Workers AI (`FLUX.1 schnell`) via secure `aiSketchImageProxy` (€0/month, 10k free Neurons/day)
 *    with automatic Greek->English textbook art-direction + white->transparent matting!
 * 2. Optional BYOK Nano Banana if user has a Paid BYOK key and Cloudflare is unavailable.
 * 3. Automatic 100% free Gemini multimodal SVG fallback (with Vision Style References) if daily Cloudflare neurons run out.
 */
export async function generateAiLibrarySketches(args: {
  query: string;
  locale: 'el' | 'en';
  styleReferenceUrls: string[];
  mode?: AiLibrarySketchMode;
  forceRegenerate?: boolean;
  onProgress?: (msg: string) => void;
}): Promise<AiLibrarySketchVariant[]> {
  const query = args.query.trim().slice(0, 120);
  if (!query) return [];
  const mode: AiLibrarySketchMode = args.mode === 'flux' ? 'flux' : 'svg';
  const cacheKey = `${mode}::${normalizeCacheKey(query)}`;
  if (!args.forceRegenerate) {
    const cached = sessionSketchCache.get(cacheKey);
    if (cached && cached.length > 0) return cached;
  }

  const byokKey = readStoredUserByokGeminiKey();
  const stamp = Date.now().toString(36);
  let results: AiLibrarySketchVariant[] = [];

  if (mode === 'flux') {
    // Fast Watercolor/Textbook Sketch via Free Cloudflare Workers AI FLUX.1 schnell (2 sequential variants)
    const fluxImages = await generateWithCloudflareFluxProxy(query, args.locale, args.onProgress);
    if (fluxImages.length > 0) {
      args.onProgress?.(
        args.locale === 'el'
          ? '✂️ Αυτόματη αφαίρεση λευκού φόντου...'
          : '✂️ Making background transparent...'
      );
      for (let i = 0; i < fluxImages.length; i++) {
        const transparent = await makeWhiteBackgroundTransparent(fluxImages[i]).catch(
          () => fluxImages[i]
        );
        results.push({
          id: `ai-sk-${stamp}-fx${i}`,
          dataUrl: transparent,
          engine: 'flux',
          title: query,
        });
      }
    }
  }

  // Primary for 'svg' mode (crisp scientific vector diagrams), or automatic fallback if FLUX is unavailable
  if (results.length === 0) {
    const refs = (
      await Promise.all(args.styleReferenceUrls.slice(0, 2).map((u) => rasterizeReferenceToJpegBase64(u)))
    ).filter((x): x is string => Boolean(x));

    if (mode === 'flux' && byokKey) {
      try {
        args.onProgress?.('🎨 Σκίτσο στο στυλ της βιβλιοθήκης...');
        const raw = await Promise.all(
          [0, 1].map((vi) =>
            generateWithNanoBanana(byokKey, query, args.locale, refs, vi).catch(() => null)
          )
        );
        for (let i = 0; i < raw.length; i++) {
          const r = raw[i];
          if (!r) continue;
          const transparent = await makeWhiteBackgroundTransparent(r).catch(() => r);
          results.push({ id: `ai-sk-${stamp}-nb${i}`, dataUrl: transparent, engine: 'nano-banana', title: query });
        }
      } catch {
        results = [];
      }
    }

    if (results.length === 0) {
      const svgs = await generateSvgVariants(query, args.locale, byokKey, refs, args.onProgress);
      results = svgs.map((url, i) => ({ id: `ai-sk-${stamp}-sv${i}`, dataUrl: url, engine: 'svg', title: query }));
    }
  }

  if (results.length > 0) {
    void import('../../features/admin/services/trafficService').then((m) =>
      m.trackAiAction('sketch')
    );
    sessionSketchCache.set(cacheKey, results);
    if (sessionSketchCache.size > 40) {
      const first = sessionSketchCache.keys().next().value;
      if (first) sessionSketchCache.delete(first);
    }
  }
  return results;
}
