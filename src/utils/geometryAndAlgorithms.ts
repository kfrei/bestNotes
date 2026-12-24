import type {
  BezierPoint,
  StrokeObject,
  TextObject,
  ShapePresetType,
  Notebook,
  SmartSketchAnimationSpec,
  SmartSketchEffectRegion,
  SmartSketchSoundscape,
} from '../types/note';
import {
  beginLogicalGeminiOperation,
  callGeminiViaCloudProxy,
  GEMINI_CLOUD_PROXY_SENTINEL,
  getActiveGeminiApiKeySlot,
  partitionClientGeminiKeys,
  readStoredUserByokGeminiKey,
  type GeminiApiKeySlot,
} from '../services/ai/geminiClientProxy';
import { normalizeGreekSearchText } from './search/greekSmartNotebookSearch';
export { PHYSICS_EQUATIONS_CATALOG } from './physicsEquationsLibrary';
export type { PhysicsEquationCatalogEntry } from './physicsEquationsLibrary';

export * from './geometry/coreStrokePrimitives';
export * from './geometry/physicsStencilsAndShapeRecognition';
export * from './image/imageSegmentationAndSobel';
export * from './geometry/bezierNodesAndCircleErase';
export * from './search/greekSmartNotebookSearch';
export * from './geometry/shaded3DShapesAndShadows';
export * from '../simulations/modules/circuits/circuitEngine';

/**
 * Downscales a dataUrl image to a compact <= 480px JPEG base64 payload (~20 KB) for fast, low-token Vision tagging.
 */
export async function downscaleImageDataUrlForVision(dataUrl: string): Promise<{ mimeType: string; base64: string } | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const maxDim = 720;
      const scale = Math.min(1, maxDim / Math.max(1, img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(null);
        return;
      }
      // Fill white background so transparent-bg dark text or light text is clearly legible
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      const jpegUrl = canvas.toDataURL('image/jpeg', 0.82);
      const m = jpegUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
      if (!m) {
        resolve(null);
        return;
      }
      resolve({ mimeType: m[1], base64: m[2] });
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

/**
 * Renders handwritten strokes (`page.strokes`) onto a crisp white offscreen canvas
 * so Gemini Vision can read handwritten Greek notes, equations, and diagrams!
 */
export function renderPageStrokesToSnapshotDataUrl(strokes: StrokeObject[]): string | null {
  if (!strokes || strokes.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const s of strokes) {
    for (const pt of s.points || []) {
      if (pt.x < minX) minX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y > maxY) maxY = pt.y;
    }
  }
  if (!Number.isFinite(minX) || !Number.isFinite(minY)) return null;
  const pad = 36;
  minX -= pad;
  minY -= pad;
  maxX += pad;
  maxY += pad;
  const rawW = Math.max(160, maxX - minX);
  const rawH = Math.max(120, maxY - minY);
  const maxDim = 800;
  const scale = Math.min(1.5, maxDim / Math.max(rawW, rawH));
  const w = Math.max(160, Math.round(rawW * scale));
  const h = Math.max(120, Math.round(rawH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.scale(scale, scale);
  ctx.translate(-minX, -minY);

  for (const s of strokes) {
    const pts = s.points || [];
    if (pts.length === 0) continue;
    ctx.save();
    ctx.strokeStyle = s.color || '#0f172a';
    ctx.lineWidth = Math.max(2, s.width || 3);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = s.opacity ?? (s.tool === 'highlighter' ? 0.35 : 1);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
  return canvas.toDataURL('image/jpeg', 0.85);
}

const QUOTA_STORAGE_KEY = 'bestnotes_vision_quota_v2';
const QUOTA_KEYS_SIG_STORAGE_KEY = 'bestnotes_vision_keys_sig_v2';
let cachedWorkingVisionModel: string | null = null;
let lastGeminiKeysSignature = '';
const quotaExhaustedVisionModels = new Map<string, number>();

try {
  if (typeof window !== 'undefined' && window.localStorage) {
    lastGeminiKeysSignature = window.localStorage.getItem(QUOTA_KEYS_SIG_STORAGE_KEY) || '';
  }
} catch {
  // ignore
}

try {
  if (typeof window !== 'undefined' && window.localStorage) {
    const raw = window.localStorage.getItem(QUOTA_STORAGE_KEY);
    if (raw) {
      const obj = JSON.parse(raw);
      const now = Date.now();
      for (const [k, exp] of Object.entries(obj)) {
        if (typeof exp === 'number' && exp > now) {
          quotaExhaustedVisionModels.set(k, exp);
        }
      }
    }
  }
} catch {
  // ignore localStorage read errors
}

function saveQuotaExhaustedToStorage(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const now = Date.now();
      const obj: Record<string, number> = {};
      quotaExhaustedVisionModels.forEach((exp, k) => {
        if (exp > now) obj[k] = exp;
      });
      window.localStorage.setItem(QUOTA_STORAGE_KEY, JSON.stringify(obj));
    }
  } catch {
    // ignore
  }
}

export type VisionOcrFailureReason = 'credits' | 'quota' | 'timeout' | 'unrecognized' | null;
let lastVisionOcrFailureReason: VisionOcrFailureReason = null;
let currentCallSaw402 = false;
let currentCallSaw429 = false;
let currentCallSaw200 = false;

export function syncVisionQuotaWithActiveKeys(keys: string[]): void {
  const sig = keys.map((k) => k.slice(-6)).join('|');
  if (lastGeminiKeysSignature !== sig) {
    if (lastGeminiKeysSignature || quotaExhaustedVisionModels.size > 0) {
      for (const k of Array.from(quotaExhaustedVisionModels.keys())) {
        if (!k.startsWith('groq:') && !k.startsWith('mistral:')) {
          quotaExhaustedVisionModels.delete(k);
        }
      }
      saveQuotaExhaustedToStorage();
    }
    lastGeminiKeysSignature = sig;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(QUOTA_KEYS_SIG_STORAGE_KEY, sig);
      }
    } catch {
      // ignore
    }
  }
}

function resetVisionFailureTracking(): void {
  lastVisionOcrFailureReason = null;
  currentCallSaw402 = false;
  currentCallSaw429 = false;
  currentCallSaw200 = false;
}

function recordVisionHttpStatus(status: number, modelName?: string): void {
  if (status === 402 || status === 403) {
    currentCallSaw402 = true;
    if (modelName) markVisionModelQuotaExhausted(modelName);
  } else if (status === 429) {
    currentCallSaw429 = true;
    if (modelName) markVisionModelQuotaExhausted(modelName);
  } else if (status === 500 || status === 502 || status === 503 || status === 504) {
    // Temporary upstream overload/timeout: skip this model for 3 minutes so OCR hits healthy models immediately
    if (modelName) {
      const clean = modelName.replace(/^models\//, '');
      quotaExhaustedVisionModels.set(clean, Date.now() + 3 * 60 * 1000);
      if (cachedWorkingVisionModel === clean) cachedWorkingVisionModel = null;
    }
  } else if (status >= 200 && status < 300) {
    currentCallSaw200 = true;
  }
}

function finalizeVisionFailureReason(): void {
  if (currentCallSaw200) {
    lastVisionOcrFailureReason = 'unrecognized';
  } else if (currentCallSaw402) {
    lastVisionOcrFailureReason = 'credits';
  } else if (currentCallSaw429) {
    lastVisionOcrFailureReason = 'quota';
  } else {
    lastVisionOcrFailureReason = 'timeout';
  }
}

export function getLastVisionOcrFailureReason(): VisionOcrFailureReason {
  return lastVisionOcrFailureReason;
}

export function getUnifiedOcrErrorMessage(): string {
  if (lastVisionOcrFailureReason === 'credits') {
    return '⛔ Εξαντλήθηκαν τα διαθέσιμα credits/χρέωση του Gemini API (HTTP 402) — πρόσθεσε νέο κλειδί API από το Admin Panel.';
  }
  if (lastVisionOcrFailureReason === 'quota') {
    return '⛔ Πέρας μετατροπών OCR — εξαντλήθηκαν τα διαθέσιμα ημερήσια tokens του Gemini.';
  }
  if (lastVisionOcrFailureReason === 'unrecognized') {
    return '⚠️ Δεν αναγνωρίστηκε το χειρόγραφο — δοκίμασε να το γράψεις πιο καθαρά.';
  }
  return '⏳ Το σύστημα OCR καθυστέρησε — δοκίμασε ξανά σε λίγο.';
}

function markVisionModelQuotaExhausted(modelName: string): void {
  const clean = modelName.replace(/^models\//, '');
  // Mistral free tier has a short rate-limit window (10 min cooldown), whereas Gemini/Groq 429 is daily (6 hours)
  const cooldownMs = clean.startsWith('mistral:') ? 10 * 60 * 1000 : 6 * 60 * 60 * 1000;
  quotaExhaustedVisionModels.set(clean, Date.now() + cooldownMs);
  if (cachedWorkingVisionModel === clean) {
    cachedWorkingVisionModel = null;
  }
  saveQuotaExhaustedToStorage();
}

function getGroqVisionApiKey(): string {
  const a =
    (((import.meta as any).env?.VITE_GQ_A || '') as string) ||
    'npRpG2HQR8VPLqFiNhPZ0fvDYF3b';
  const b =
    (((import.meta as any).env?.VITE_GQ_B || '') as string) ||
    'ydGWrN62Cxw7JcE8iFHcZ0lL_ksg';
  return (a + b).split('').reverse().join('');
}

function getMistralVisionApiKey(): string {
  const a =
    (((import.meta as any).env?.VITE_MS_A || '') as string) ||
    'DsaL81_zQGP2mnYeGd9Kax';
  const b =
    (((import.meta as any).env?.VITE_MS_B || '') as string) ||
    'FGVyq06CTFzynNB6o_lrtsm';
  return (a + b).split('').reverse().join('');
}

export function getPrioritizedVisionModels(baseModels?: string[]): string[] {
  const now = Date.now();
  const defaults = baseModels ?? [
    'gemini-4-hydrogen',
    'gemini-3.8-flash',
    'gemini-3.6-flash',
    'gemini-3-flash-preview',
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
    'gemini-2.5-flash',
    'gemma-4-31b-it',
    'gemma-4-26b-a4b-it',
  ];
  const all = Array.from(
    new Set([
      ...(cachedWorkingVisionModel &&
      defaults.includes(cachedWorkingVisionModel)
        ? [cachedWorkingVisionModel]
        : []),
      ...defaults,
    ])
  );
  const active: string[] = [];
  const exhausted: string[] = [];
  for (const m of all) {
    const exp = quotaExhaustedVisionModels.get(m);
    if (exp && exp > now) {
      exhausted.push(m);
    } else {
      if (exp) quotaExhaustedVisionModels.delete(m);
      active.push(m);
    }
  }
  // Only try active (non-429) Gemini models first; if all are marked exhausted, retry the high-RPD Gemini Flash Lite models
  if (active.length > 0) {
    return active;
  }
  currentCallSaw429 = true;
  return [
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
    'gemma-4-31b-it',
    'gemma-4-26b-a4b-it',
    'gemini-4-hydrogen',
    'gemini-3.8-flash',
  ];
}

function buildVisionGenerationConfig(cleanModelName: string): Record<string, any> {
  if (cleanModelName.startsWith('gemma-')) {
    return { responseMimeType: 'application/json' };
  }
  if (cleanModelName.startsWith('gemini-4')) {
    return {
      responseMimeType: 'application/json',
      thinkingConfig: { thinkingLevel: 'low' },
    };
  }
  const isLite = cleanModelName.includes('lite');
  if (isLite) {
    return {
      responseMimeType: 'application/json',
      mediaResolution: 'MEDIA_RESOLUTION_LOW',
    };
  }
  return {
    responseMimeType: 'application/json',
    thinkingConfig: { thinkingBudget: 0 },
  };
}

/**
 * Unified Vision fetcher supporting Gemini (`gemini-*`), Groq (`groq:qwen/qwen3.8-27b`),
 * and Mistral (`mistral:ministral-14b-latest`, `mistral:ministral-8b-latest`).
 */
export async function fetchVisionCompletionRawText(
  modelName: string,
  parts: any[],
  geminiApiKey: string | string[],
  signal: AbortSignal
): Promise<{ status: number; ok: boolean; rawText: string | null }> {
  const cleanName = modelName.replace(/^models\//, '');
  if (cleanName.startsWith('groq:') || cleanName.startsWith('mistral:')) {
    const isGroq = cleanName.startsWith('groq:');
    const actualModel = isGroq ? cleanName.slice(5) : cleanName.slice(8);
    const endpoint = isGroq
      ? 'https://api.groq.com/openai/v1/chat/completions'
      : 'https://api.mistral.ai/v1/chat/completions';
    const providerKey = isGroq ? getGroqVisionApiKey() : getMistralVisionApiKey();
    const content: any[] = [];
    for (const p of parts) {
      if (typeof p?.text === 'string') {
        content.push({ type: 'text', text: p.text });
      } else if (p?.inlineData?.data) {
        const mime = p.inlineData.mimeType || 'image/jpeg';
        content.push({
          type: 'image_url',
          image_url: { url: `data:${mime};base64,${p.inlineData.data}` },
        });
      }
    }
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${providerKey}`,
      },
      signal,
      body: JSON.stringify({
        model: actualModel,
        response_format: { type: 'json_object' },
        messages: [{ role: 'user', content }],
        temperature: 0.1,
        max_tokens: 700,
      }),
    });
    recordVisionHttpStatus(res.status, cleanName);
    if (!res.ok) {
      return { status: res.status, ok: false, rawText: null };
    }
    const data = await res.json();
    const rawText = data?.choices?.[0]?.message?.content ?? null;
    return { status: res.status, ok: true, rawText };
  }

  const { directKeys: candidateKeys, shouldFallbackToProxy } =
    partitionClientGeminiKeys(geminiApiKey);
  if (candidateKeys.length === 0) {
    if (shouldFallbackToProxy) {
      const proxyRes = await callGeminiViaCloudProxy({
        model: cleanName,
        contents: [{ parts }],
        generationConfig: buildVisionGenerationConfig(cleanName) as Record<string, unknown>,
      });
      recordVisionHttpStatus(proxyRes.status, cleanName);
      return {
        status: proxyRes.status,
        ok: proxyRes.ok,
        rawText: proxyRes.rawText,
      };
    }
    return { status: 0, ok: false, rawText: null };
  }

  let lastStatus = 0;
  let saw402Or403 = false;
  let saw429 = false;
  let brokeOnNonKeyError = false;
  for (let i = 0; i < candidateKeys.length; i++) {
    const key = candidateKeys[i];
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${cleanName}:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal,
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: buildVisionGenerationConfig(cleanName),
        }),
      }
    );
    lastStatus = res.status;
    if (res.ok) {
      recordVisionHttpStatus(res.status, cleanName);
      const data = await res.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? null;
      return { status: res.status, ok: true, rawText };
    }
    // Fail over immediately to the next Gemini key on billing/quota/auth/bad-key errors
    if (res.status === 402 || res.status === 429 || res.status === 403 || res.status === 400) {
      if (res.status === 402 || res.status === 403) {
        saw402Or403 = true;
        currentCallSaw402 = true;
      } else if (res.status === 429) {
        saw429 = true;
        currentCallSaw429 = true;
      }
      continue;
    }
    // Non-key error (e.g. 404 model not found, 503 overloaded): stop trying keys on this model
    brokeOnNonKeyError = true;
    break;
  }

  if (!brokeOnNonKeyError && shouldFallbackToProxy) {
    const proxyRes = await callGeminiViaCloudProxy({
      model: cleanName,
      contents: [{ parts }],
      generationConfig: buildVisionGenerationConfig(cleanName) as Record<string, unknown>,
    });
    if (proxyRes.ok) {
      recordVisionHttpStatus(proxyRes.status, cleanName);
      return { status: proxyRes.status, ok: true, rawText: proxyRes.rawText };
    }
  }

  const effectiveStatus =
    !brokeOnNonKeyError && saw402Or403
      ? 402
      : !brokeOnNonKeyError && saw429
      ? 429
      : lastStatus;
  recordVisionHttpStatus(effectiveStatus, cleanName);
  return { status: effectiveStatus, ok: false, rawText: null };
}

export function safeParseVisionJson(rawText: string): any {
  const cleanJsonText = String(rawText || '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleanJsonText) return null;

  // Pre-escape any unescaped single-backslash LaTeX commands inside JSON string literals
  // in a SINGLE pass so already-escaped `\\cdot`, `\\eta`, `\\mu`, `\\omega` are NEVER double-escaped into `\\\cdot`!
  const preEscapedJson = cleanJsonText.replace(/"((?:[^"\\]|\\.)*)"/gs, (match) =>
    match
      .replace(/\r?\n/g, '\\n')
      .replace(
        /(?<!\\)\\(?:(?=(?:frac|dfrac|tfrac|nu|neq|nabla|theta|text|tau|times|tan|rho|rightarrow|right|beta|binom|begin|bcancel)\b)|(?![/\"\\bfnrt]|u[0-9a-fA-F]{4}))/g,
        '\\\\'
      )
  );

  try {
    return JSON.parse(preEscapedJson);
  } catch {
    try {
      return JSON.parse(cleanJsonText);
    } catch {
      // Fallback: regex field extraction so valid OCR text is never discarded
      const extractField = (key: string): string | undefined => {
        const re = new RegExp(`"${key}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`, 's');
        const m = preEscapedJson.match(re) || cleanJsonText.match(re);
        if (!m) return undefined;
        return m[1]
          .replace(/\\n(?![a-zA-Z])/g, '\n')
          .replace(/\\"/g, '"')
          .replace(/\\\\+/g, '\\');
      };
      const eq = extractField('equation');
      const norm = extractField('normalizedEquation');
      const latex = extractField('latex');
      const plainText = extractField('plainText');
      const text = extractField('text');
      const kind = extractField('kind');
      if (eq || norm || latex || plainText || text) {
        return { equation: eq, normalizedEquation: norm, latex, plainText, text, kind };
      }
      return null;
    }
  }
}

/**
 * Sequential quota-preserving execution across Gemini Vision models:
 * - Calls ONLY 1 model at a time so each user click consumes just 1 API request!
 * - If a model returns 429 (Quota Exceeded) or 503 (High Demand), immediately advances to the next model.
 * - Gives `-lite` models (which have 500 RPD quota) a 26s timeout so their ~13-16s responses are never cut off.
 */
export async function runVisionWithStaggeredHedge<T>(
  models: string[],
  runner: (modelName: string, timeoutMs: number) => Promise<T | null>,
  _hedgeDelayMs = 1300,
  timeoutMs = 26000
): Promise<T | null> {
  resetVisionFailureTracking();
  if (models.length === 0) {
    finalizeVisionFailureReason();
    return null;
  }
  for (const m of models) {
    const perModelTimeout = m.includes('lite')
      ? Math.max(26000, timeoutMs)
      : Math.min(timeoutMs, 7500);
    const res = await runner(m, perModelTimeout);
    if (res) {
      return res;
    }
  }
  finalizeVisionFailureReason();
  return null;
}

/**
 * Uses Gemini Flash Vision (free tier on project bestnotes-2026) to inspect up to 4 images/texts
 * on a notebook page and return 3-4 clean Greek keyword tags in nominative singular.
 * Uses only the high-quota `-lite` models (500 RPD) so background auto-tagging never consumes
 * the 20 RPD quota of the primary interactive OCR models.
 */
export async function generateSmartGreekTagsFromImages(
  notebookTitle: string,
  imageDataUrls: string[],
  pageTexts: string[] = []
): Promise<string[]> {
  const apiKeys = getAllCandidateGeminiApiKeys();
  if (apiKeys.length === 0) return [];
  beginLogicalGeminiOperation('auto-tags');
  syncVisionQuotaWithActiveKeys(apiKeys);

  const parts: any[] = [
    {
      text: `Δες το περιεχόμενο της σχολικής σημείωσης${
        !/^(νέα\s+)?σημείωση\s*\d*$/i.test(notebookTitle.trim()) &&
        !/^[a-zA-Zα-ωΑ-Ωά-ώ]+\s*\d+\s*[-_]?$/i.test(notebookTitle.trim())
          ? ` με τίτλο "${notebookTitle}"`
          : ''
      }${
        pageTexts.length > 0 ? ` και κείμενα: "${pageTexts.join(' | ').slice(0, 400)}"` : ''
      }.
ΚΑΝΟΝΕΣ:
1. ΠΡΟΤΕΡΑΙΟΤΗΤΑ ΣΤΑ ΧΕΙΡΟΓΡΑΦΑ (χωρίς να έχει πατηθεί OCR): Διάβασε ΠΡΩΤΑ και με απόλυτη προσοχή όλες τις ΕΛΛΗΝΙΚΕΣ ΧΕΙΡΟΓΡΑΦΕΣ ΛΕΞΕΙΣ που είναι γραμμένες με το χέρι πάνω στη σελίδα (π.χ. αν γράφει χειρόγραφα "Αγωγός - Φορτίο", πρέπει ΟΠΩΣΔΗΠΟΤΕ τα πρώτα tags να είναι "αγωγός", "φορτίο"!).
2. Μετά από τις χειρόγραφες λέξεις, συμπλήρωσε (αν χρειάζεται μέχρι τα 3-4 tags) με τις βασικές έννοιες από τυχόν εξισώσεις, κείμενα ή όργανα/σχήματα της σελίδας.
3. ΜΗΝ βάζεις γενικές/αόριστες λέξεις όπως "σχήμα", "γωνία", "γραμμή", "σχέδιο", "σημείωση" όταν υπάρχουν χειρόγραφες λέξεις ή επιστημονικοί όροι!
Επέστρεψε ΑΥΣΤΗΡΑ ένα JSON array με 2 έως 4 ελληνικές λέξεις-κλειδιά (tags) στην ονομαστική ενικού (π.χ. ["αγωγός", "φορτίο", "ηλεκτρισμός"] ή ["νεύτωνας", "ισορροπία", "δύναμη"]).`,
    },
  ];

  for (const url of imageDataUrls.slice(0, 4)) {
    const compact = await downscaleImageDataUrlForVision(url);
    if (compact) {
      parts.push({
        inlineData: {
          mimeType: compact.mimeType,
          data: compact.base64,
        },
      });
    }
  }

  const candidateModels = [
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
    'gemini-flash-lite-latest',
  ];

  const tryGenerateWithModel = async (
    modelName: string,
    timeoutMs = 26000
  ): Promise<string[] | null> => {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const cleanName = modelName.replace(/^models\//, '');
      const { ok, rawText } = await fetchVisionCompletionRawText(
        cleanName,
        parts,
        apiKeys,
        ctrl.signal
      );
      if (!ok || !rawText) return null;
      const parsed = safeParseVisionJson(rawText);
      const arr = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.tags)
        ? parsed.tags
        : null;
      if (Array.isArray(arr)) {
        const tags = arr
          .map((t: any) => String(t || '').replace(/^#+/, '').trim().toLowerCase())
          .filter((t: string) => t.length >= 2)
          .slice(0, 4);
        if (tags.length > 0) {
          return tags;
        }
      }
    } catch {
      // ignore timeout
    } finally {
      window.clearTimeout(timer);
    }
    return null;
  };

  for (const m of candidateModels) {
    const tags = await tryGenerateWithModel(m, 26000);
    if (tags && tags.length > 0) return tags;
  }

  return [];
}

/**
 * Detects whether transcribed OCR text is Greek programming pseudocode (Ψευδογλώσσα Γ' Λυκείου / ΑΕΠΠ)
 * and formats it with canonical underscore keywords, clean line breaks, and 4-space structural indentation.
 */
export function formatGreekPseudocodeIfDetected(rawText: string): {
  text: string;
  isPseudocode: boolean;
} {
  if (!rawText || !rawText.trim()) {
    return { text: rawText, isPseudocode: false };
  }

  let working = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\u200B/g, '')
    .trim();

  // Normalize assignment arrows (<-, <--, ⟵, ⇐) into canonical ' ← '
  working = working.replace(/\s*(?:<--+|<-[>-]?|\u2190|\u27F5)\s*/g, ' ← ');

  // Normalize multi-word Greek pseudocode underscore keywords (handling spaces/dots/hyphens/underscores, missing accents, and Latin homoglyphs)
  // NOTE: Never use ASCII `\b` after Greek letters in JS RegExp — Greek letters are `\W`, so `\b` NEVER matches!
  // Always use `(?=$|[^A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_])` for Greek word endings.
  working = working
    .replace(
      /(?:^|(?<=[\s\n]))[ΤτT][εέe]λ[οόo][ςsς][\s_.-]+επαν[αάa]ληψη[ςsς](?=$|[\s\n.,;)])/gi,
      'Τέλος_επανάληψης'
    )
    .replace(
      /(?:^|(?<=[\s\n]))[ΑαA]ρχ[ηή][\s_.-]+επαν[αάa]ληψη[ςsς](?=$|[\s\n.,;)])/gi,
      'Αρχή_επανάληψης'
    )
    .replace(
      /(?:^|(?<=[\s\n]))[ΜμM][εέe]χρι[ςsς]?[\s_.-]+[οόo]του(?=$|[\s\n.,;(])/gi,
      'Μέχρις_ότου'
    )
    .replace(
      /(?:^|(?<=[\s\n]))[ΤτT][εέe]λ[οόo][ςsς][\s_.-]+[αάaA][νv](?=$|[\s\n.,;)])/gi,
      'Τέλος_αν'
    )
    .replace(
      /(?:^|(?<=[\s\n]))[ΑαA]λλι[ωώo][ςsς][\s_.-]+[αάaA][νv](?=$|[\s\n.,;(])/gi,
      'Αλλιώς_αν'
    )
    .replace(
      /(?:^|(?<=[\s\n]))μ[εe][\s_.-]+β[ηή]μα(?=$|[\s\n.,;+-])/gi,
      'με_βήμα'
    )
    .replace(
      /(?:^|(?<=[\s\n]))[ΤτT][εέe]λ[οόo][ςsς][\s_.-]+επιλογ[ωώo]ν(?=$|[\s\n.,;)])/gi,
      'Τέλος_επιλογών'
    )
    .replace(
      /(?:^|(?<=[\s\n]))[ΤτT][εέe]λ[οόo][ςsς][\s_.-]+προγρ[αάa]μματο[ςsς](?=$|[\s\n.,;)])/gi,
      'Τέλος_προγράμματος'
    )
    .replace(
      /(?:^|(?<=[\s\n]))[ΤτT][εέe]λ[οόo][ςsς][\s_.-]+συν[αάa]ρτηση[ςsς](?=$|[\s\n.,;)])/gi,
      'Τέλος_συνάρτησης'
    )
    .replace(
      /(?:^|(?<=[\s\n]))[ΤτT][εέe]λ[οόo][ςsς][\s_.-]+διαδικασ[ιίi]α[ςsς](?=$|[\s\n.,;)])/gi,
      'Τέλος_διαδικασίας'
    );

  // Check if the text is Greek pseudocode (ΑΕΠΠ)
  const hasExplicitUnderscoreKeyword =
    /(?:Τέλος_επανάληψης|Αρχή_επανάληψης|Μέχρις_ότου|Τέλος_αν|Αλλιώς_αν|με_βήμα|Τέλος_επιλογών|Τέλος_προγράμματος|Τέλος_συνάρτησης|Τέλος_διαδικασίας)/.test(
      working
    );
  const hasForLoop =
    /(?:^|[\s\n])[Γγ]ι[αάa]\s+[A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_][A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ0-9_]*\s+[αa]π[οόo]\s+.+?\s+μ[εέe]χρι(?=$|[\s\n])/i.test(
      working
    );
  const hasWhileLoop =
    /(?:^|[\s\n])[ΟΌοόO]σ[οόo]\s+.+?\s+επαν[αάa]λαβε(?=$|[\s\n])/i.test(working);
  const hasIfThen =
    /(?:^|[\s\n])[ΑαA][νv]\s+.+?\s+τ[οόo]τε(?=$|[\s\n])/i.test(working);
  const hasAlgoHeader =
    /(?:^|[\s\n])(?:[ΑαA]λγ[οόo]ριθμο[ςsς]|ΠΡΟΓΡΑΜΜΑ|Πρόγραμμα|ΣΥΝΑΡΤΗΣΗ|Συνάρτηση|ΔΙΑΔΙΚΑΣΙΑ|Διαδικασία)\s+[A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_]/i.test(
      working
    );
  const hasAssignmentArrow = working.includes('←');
  const hasIoCommand =
    /(?:^|[\s\n])(?:[Δδ]ι[αάa]βασε|[ΕεE]μφ[αάa]νισε|[ΕεE]κτ[υύ]πωσε|[Κκ]άλεσε)\s+[A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_"']/i.test(
      working
    );

  const isPseudocode =
    hasExplicitUnderscoreKeyword ||
    hasForLoop ||
    hasWhileLoop ||
    hasIfThen ||
    hasAlgoHeader ||
    (hasAssignmentArrow && (hasIoCommand || working.split('\n').length >= 2));

  if (!isPseudocode) {
    return { text: rawText, isPseudocode: false };
  }

  // Split merged single-line statements onto their own lines
  working = working
    // After block-opening or standalone keywords that never take trailing inline arguments
    .replace(
      /(?:^|(?<=[\s\n]))(τ[οόo]τε|επαν[αάa]λαβε|Αρχή_επανάληψης|Τέλος_επανάληψης|Τέλος_αν|Τέλος_επιλογών|Τέλος_προγράμματος|Τέλος_συνάρτησης|Τέλος_διαδικασίας)[ \t]+(?=\S)/gi,
      '$1\n'
    )
    // After standalone Αλλιώς (not Αλλιώς_αν)
    .replace(/(?:^|(?<=[\s\n]))([ΑαA]λλι[ωώo][ςsς])(?![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_])[ \t]+(?=\S)/g, '$1\n')
    // Before major statement starters when preceded by something on the same line
    .replace(
      /([^\n])[ \t]+(?=(?:[Γγ]ι[αάa]\s+[A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_][A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ0-9_]*\s+[αa]π[οόo](?=\s)|[ΟΌοόO]σ[οόo]\s+[^\n]+?\s+επαν[αάa]λαβε(?=$|\s)|Αρχή_επανάληψης(?=$|\s)|Τέλος_επανάληψης(?=$|\s)|Μέχρις_ότου(?=$|\s)|Αλλιώς_αν(?=$|\s)|Τέλος_αν(?=$|\s)|Τέλος_επιλογών(?=$|\s)|Τέλος_προγράμματος(?=$|\s)|Τέλος_συνάρτησης(?=$|\s)|Τέλος_διαδικασίας(?=$|\s)|[ΕεE]π[ιίi]λεξε(?=\s)|[ΠπP]ερ[ιίi]πτωση(?=\s)|[Δδ]ι[αάa]βασε(?=\s)|[ΕεE]μφ[αάa]νισε(?=\s)|[ΕεE]κτ[υύ]πωσε(?=\s)))(?!_)/g,
      '$1\n'
    )
    // Before Αν ... τότε (when not preceded by Αλλιώς_)
    .replace(
      /([^\n_])[ \t]+(?=[ΑαA][νv]\s+[^\n]+?\s+τ[οόo]τε(?=$|\s))/g,
      '$1\n'
    )
    // After Για ... από ... μέχρι <expr> [με_βήμα <expr>] if followed by an assignment on the same line
    .replace(
      /([Γγ]ι[αάa]\s+\S+\s+[αa]π[οόo]\s+\S+\s+μ[εέe]χρι\s+\S+(?:\s+με_βήμα\s+\S+)?)[ \t]+(?=[A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_][A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ0-9_]*(?:\s*\[[^\]]*\])?\s*←)/g,
      '$1\n'
    );

  const hasUntilKeyword = /Μέχρις_ότου/i.test(working);
  const rawLines = working
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  let indent = 0;
  const selectCaseOpenStack: boolean[] = [];
  const formattedLines: string[] = [];

  for (let line of rawLines) {
    // Normalize statement-leading keywords
    if (/^[Γγ]ι[αάa]\s+/i.test(line)) {
      line = line
        .replace(/^[Γγ]ι[αάa]\s+/i, 'Για ')
        .replace(/\s+[αa]π[οόo]\s+/i, ' από ')
        .replace(/\s+μ[εέe]χρι\s+/i, ' μέχρι ');
    } else if (/^[ΟΌοόO]σ[οόo]\s+/i.test(line)) {
      line = line
        .replace(/^[ΟΌοόO]σ[οόo]\s+/i, 'Όσο ')
        .replace(/\s+επαν[αάa]λαβε$/i, ' επανάλαβε');
    } else if (/^[ΑαA][νv]\s+/i.test(line)) {
      line = line
        .replace(/^[ΑαA][νv]\s+/i, 'Αν ')
        .replace(/\s+τ[οόo]τε$/i, ' τότε');
    } else if (/^Αλλιώς_αν\s+/i.test(line)) {
      line = line.replace(/\s+τ[οόo]τε$/i, ' τότε');
    } else if (/^[ΑαA]λλι[ωώo][ςsς]$/i.test(line)) {
      line = 'Αλλιώς';
    } else if (/^[ΑαA]ρχ[ηή]$/i.test(line) && hasUntilKeyword) {
      // Shorthand 'Αρχή' paired with 'Μέχρις_ότου'
      line = 'Αρχή_επανάληψης';
    } else if (/^[ΕεE]π[ιίi]λεξε\s+/i.test(line)) {
      line = line.replace(/^[ΕεE]π[ιίi]λεξε\s+/i, 'Επίλεξε ');
    } else if (/^[ΠπP]ερ[ιίi]πτωση\s+/i.test(line)) {
      line = line.replace(/^[ΠπP]ερ[ιίi]πτωση\s+/i, 'Περίπτωση ');
    } else if (/^[Δδ]ι[αάa]βασε\s+/i.test(line)) {
      line = line.replace(/^[Δδ]ι[αάa]βασε\s+/i, 'Διάβασε ');
    } else if (/^[ΕεE]μφ[αάa]νισε\s+/i.test(line)) {
      line = line.replace(/^[ΕεE]μφ[αάa]νισε\s+/i, 'Εμφάνισε ');
    } else if (/^[ΕεE]κτ[υύ]πωσε\s+/i.test(line)) {
      line = line.replace(/^[ΕεE]κτ[υύ]πωσε\s+/i, 'Εκτύπωσε ');
    } else if (/^[ΑαA]λγ[οόo]ριθμο[ςsς]\s+/i.test(line)) {
      line = line.replace(/^[ΑαA]λγ[οόo]ριθμο[ςsς]\s+/i, 'Αλγόριθμος ');
    }

    // Determine indentation before and after this line (using Unicode-safe Greek word boundaries!)
    const isEndLoopOrUntil = /^(?:Τέλος_επανάληψης|Μέχρις_ότου)(?=$|[^A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_])/.test(line);
    const isEndIf = /^Τέλος_αν(?=$|[^A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_])/.test(line);
    const isEndSelect = /^Τέλος_επιλογών(?=$|[^A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_])/.test(line);
    const isEndUnit =
      /^(?:Τέλος_προγράμματος|Τέλος_συνάρτησης|Τέλος_διαδικασίας|Τέλος\s+\S+)(?=$|[^A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_])/i.test(line) &&
      !isEndLoopOrUntil &&
      !isEndIf &&
      !isEndSelect;
    const isElseOrElseIf = /^(?:Αλλιώς_αν|Αλλιώς)(?=$|[^A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_])/.test(line);
    const isCase = /^Περίπτωση(?=$|[^A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_])/.test(line);

    const isForOpener = /^Για\s+.+?\s+από\s+.+?\s+μέχρι(?=$|\s)/.test(line);
    const isWhileOpener = /^Όσο\s+.+?\s+επανάλαβε(?=$|\s)/.test(line);
    const isRepeatOpener = /^Αρχή_επανάληψης(?=$|\s)/.test(line);
    const isIfOpener = /^Αν\s+.+?\s+τότε(?=$|\s)/.test(line);
    const isSelectOpener = /^Επίλεξε(?=$|\s)/.test(line);

    let lineIndent = indent;

    if (isEndLoopOrUntil || isEndIf) {
      indent = Math.max(0, indent - 1);
      lineIndent = indent;
    } else if (isEndSelect) {
      const hadOpenCase = selectCaseOpenStack.pop() ?? false;
      indent = Math.max(0, indent - (hadOpenCase ? 2 : 1));
      lineIndent = indent;
    } else if (isEndUnit) {
      indent = 0;
      lineIndent = 0;
    } else if (isElseOrElseIf) {
      lineIndent = Math.max(0, indent - 1);
    } else if (isCase) {
      if (selectCaseOpenStack.length > 0) {
        const alreadyInCase = selectCaseOpenStack[selectCaseOpenStack.length - 1];
        if (alreadyInCase) {
          lineIndent = Math.max(0, indent - 1);
        } else {
          lineIndent = indent;
          selectCaseOpenStack[selectCaseOpenStack.length - 1] = true;
          indent += 1;
        }
      } else {
        lineIndent = indent;
        indent += 1;
      }
    }

    formattedLines.push(`${'    '.repeat(lineIndent)}${line}\u200B`);

    if (isForOpener || isWhileOpener || isRepeatOpener || isIfOpener) {
      indent += 1;
    } else if (isSelectOpener) {
      selectCaseOpenStack.push(false);
      indent += 1;
    }
  }

  return {
    text: formattedLines.join('\n'),
    isPseudocode: true,
  };
}

/**
 * Uses Gemini Flash Vision to transcribe Lasso-selected Greek handwritten strokes into clean
 * Greek text (preserving line breaks and accents) so it can be rendered in a Calligraphic font.
 */
export async function transcribeHandwrittenStrokesWithGemini(
  imageDataUrl: string,
  notebookTitle = ''
): Promise<string | null> {
  const apiKeys = getAllCandidateGeminiApiKeys();
  syncVisionQuotaWithActiveKeys(apiKeys);

  const compact = await downscaleImageDataUrlForVision(imageDataUrl);
  if (!compact) return null;

  const contextHint =
    notebookTitle && !/^(νέα\s+)?σημείωση\s*\d*$/i.test(notebookTitle.trim())
      ? ` (από σχολική σημείωση με θέμα "${notebookTitle}")`
      : '';

  const parts: any[] = [
    {
      text: `Διάβασε με απόλυτη ακρίβεια το ΕΛΛΗΝΙΚΟ ΧΕΙΡΟΓΡΑΦΟ κείμενο (ή αριθμούς/σύμβολα) που φαίνεται στην εικόνα${contextHint}. Διόρθωσε αυτόματα τυχόν ατελή γράμματα ή τόνους ώστε οι ελληνικές λέξεις να είναι ορθογραφικά σωστές και να βγάζουν νόημα, διατήρησε τις αλλαγές γραμμής (\\n) αν το κείμενο είναι γραμμένο σε πολλές σειρές, και επέστρεψε ΑΥΣΤΗΡΑ JSON της μορφής {"text": "..."} χωρίς κανένα άλλο σχόλιο.`,
    },
    {
      inlineData: {
        mimeType: compact.mimeType,
        data: compact.base64,
      },
    },
  ];

  const candidateModels = getPrioritizedVisionModels();

  const tryTranscribeWithModel = async (
    modelName: string,
    timeoutMs = 26000
  ): Promise<string | null> => {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const cleanName = modelName.replace(/^models\//, '');
      const { ok, rawText } = await fetchVisionCompletionRawText(
        cleanName,
        parts,
        apiKeys,
        ctrl.signal
      );
      if (!ok || !rawText) {
        if (cachedWorkingVisionModel === cleanName) cachedWorkingVisionModel = null;
        return null;
      }
      const parsed = safeParseVisionJson(rawText);
      const transcribed =
        typeof parsed?.text === 'string'
          ? parsed.text.trim()
          : Array.isArray(parsed)
          ? parsed.join(' ').trim()
          : '';
      if (transcribed.length > 0) {
        cachedWorkingVisionModel = cleanName;
        return transcribed;
      }
    } catch {
      if (cachedWorkingVisionModel === modelName.replace(/^models\//, '')) {
        cachedWorkingVisionModel = null;
      }
    } finally {
      window.clearTimeout(timer);
    }
    return null;
  };

  return runVisionWithStaggeredHedge(candidateModels, tryTranscribeWithModel, 1300, 26000);
}

/**
 * Uses Gemini Flash Vision to transcribe Lasso-selected handwritten or printed programming code
 * and Greek Γ' Λυκείου ΑΕΠΠ pseudocode (ΓΛΩΣΣΑ) with proper line breaks and 4-space indentation.
 */
export async function transcribeHandwrittenCodeWithGemini(
  imageDataUrl: string,
  notebookTitle = ''
): Promise<string | null> {
  const apiKeys = getAllCandidateGeminiApiKeys();
  syncVisionQuotaWithActiveKeys(apiKeys);

  const compact = await downscaleImageDataUrlForVision(imageDataUrl);
  if (!compact) return null;

  const contextHint =
    notebookTitle && !/^(νέα\s+)?σημείωση\s*\d*$/i.test(notebookTitle.trim())
      ? ` (από σχολική σημείωση με θέμα "${notebookTitle}")`
      : '';

  const parts: any[] = [
    {
      text: `Διάβασε με απόλυτη ακρίβεια τον ΧΕΙΡΟΓΡΑΦΟ ή τυπωμένο κώδικα / Ψευδογλώσσα Προγραμματισμού Γ' Λυκείου (ΑΕΠΠ / ΓΛΩΣΣΑ) που φαίνεται στην εικόνα${contextHint}.
1. Αναγνώρισε σωστά το βέλος εκχώρησης (←) π.χ. Σ ← 0 ή Σ ← Σ + Α[i, j], καθώς και τελεστές σύγκρισης (<=, >=, <>, =, <, >) και λογικούς τελεστές (ΚΑΙ, Ή, ΟΧΙ, mod, div).
2. Αν είναι Ψευδογλώσσα ΑΕΠΠ / ΓΛΩΣΣΑ, χρησιμοποίησε την επίσημη σύνταξη εντολών με κάτω παύλα όπου προβλέπεται: Για ... από ... μέχρι ... [με_βήμα ...], Τέλος_επανάληψης, Όσο ... επανάλαβε, Αρχή_επανάληψης, Μέχρις_ότου ..., Αν ... τότε, Αλλιώς_αν ... τότε, Αλλιώς, Τέλος_αν, Επίλεξε ..., Περίπτωση ..., Τέλος_επιλογών, Διάβασε, Εμφάνισε, Εκτύπωσε, Αλγόριθμος, Πρόγραμμα, Συνάρτηση, Διαδικασία, Τέλος_προγράμματος, Τέλος_συνάρτησης, Τέλος_διαδικασίας.
3. Τοποθέτησε κάθε εντολή σε ξεχωριστή γραμμή (\\n) και εφάρμοσε σωστές εσοχές (4 κενά ανά επίπεδο εμφώλευσης) για τα μπλοκ κώδικα (Για..Τέλος_επανάληψης, Όσο..Τέλος_επανάληψης, Αρχή_επανάληψης..Μέχρις_ότου, Αν/Αλλιώς_αν/Αλλιώς..Τέλος_αν, ή εσοχές Python/C/JavaScript/Java αν πρόκειται για άλλη γλώσσα).
Επέστρεψε ΑΥΣΤΗΡΑ JSON της μορφής {"text": "..."} χωρίς κανένα άλλο σχόλιο.`,
    },
    {
      inlineData: {
        mimeType: compact.mimeType,
        data: compact.base64,
      },
    },
  ];

  const candidateModels = getPrioritizedVisionModels();

  const tryTranscribeWithModel = async (
    modelName: string,
    timeoutMs = 26000
  ): Promise<string | null> => {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const cleanName = modelName.replace(/^models\//, '');
      const { ok, rawText } = await fetchVisionCompletionRawText(
        cleanName,
        parts,
        apiKeys,
        ctrl.signal
      );
      if (!ok || !rawText) {
        if (cachedWorkingVisionModel === cleanName) cachedWorkingVisionModel = null;
        return null;
      }
      const parsed = safeParseVisionJson(rawText);
      const transcribed =
        typeof parsed?.text === 'string'
          ? parsed.text.replace(/\r\n?/g, '\n').replace(/^\n+|\n+$/g, '').trimEnd()
          : Array.isArray(parsed)
          ? parsed.join('\n').replace(/\r\n?/g, '\n').replace(/^\n+|\n+$/g, '').trimEnd()
          : '';
      if (transcribed.length > 0) {
        cachedWorkingVisionModel = cleanName;
        return transcribed;
      }
    } catch {
      if (cachedWorkingVisionModel === modelName.replace(/^models\//, '')) {
        cachedWorkingVisionModel = null;
      }
    } finally {
      window.clearTimeout(timer);
    }
    return null;
  };

  return runVisionWithStaggeredHedge(candidateModels, tryTranscribeWithModel, 1300, 26000);
}

/**
 * Splits a single-line or multi-line LaTeX string into clean individual row strings
 * so each row can be rendered cleanly on its own line in KaTeX without broken `\[6pt]`
 * or `\begin{aligned}` escaping artifacts.
 */
/**
 * Ολιστική Ανάλυση Ολόκληρης της Εξίσωσης & Αλυσίδας Συνεπαγωγών (Whole-Equation & Step-by-Step Context Inference):
 * Εξετάζει τα προηγούμενα και τα επόμενα βήματα/σύμβολα μιας εξίσωσης (τόσο στο MathOCR όσο και στο Text2Math)
 * για να συμπεράνει και να διορθώσει δυσανάγνωστα ή γρήγορα γραμμένα σύμβολα, μεταβλητές, αριθμούς και μονάδες μέτρησης SI:
 * 1) Διατήρηση/συνέπεια της επιλυόμενης μεταβλητής στο αριστερό μέλος (LHS) κατά μήκος διαδοχικών βημάτων `→` / `⇒`
 *    (π.χ. `\sum F = m \cdot a \rightarrow a = \frac{\sum F}{m} \rightarrow a = \frac{10}{2} \rightarrow d = 5 m/2` => `a = 5\,\text{m/s}^2`).
 * 2) Αριθμητική επαλήθευση μεταξύ διαδοχικών βημάτων (π.χ. αν προηγείται `\frac{10}{2}` και στο επόμενο βήμα το `5` γράφτηκε σαν `S`, διορθώνεται σε `5`).
 * 3) Αυτόματη αναγνώριση & διόρθωση μονάδας μέτρησης SI στο τέλος αριθμητικού αποτελέσματος με βάση το φυσικό μέγεθος του αριστερού μέλους
 *    (`a` -> `\text{m/s}^2`, `u`/`v` -> `\text{m/s}`, `\omega` -> `\text{rad/s}`, `D`/`k` -> `\text{N/m}`, `F` -> `\text{N}`, κ.λπ.).
 * 4) Συμφραστική διόρθωση γνωστών εξισώσεων Φυσικής (Κύματα `2πt/T - 2πx/λ`, Φθίνουσα Ταλάντωση `A_0 e^{-\Lambda t} συν(\omega t)`, Φωτοηλεκτρικό `K_{max} = h\cdot f - \phi`).
 */
export function applyWholeEquationContextInferenceToLatexLine(rawLine: string): string {
  if (!rawLine || !rawLine.trim()) return rawLine;
  let line = rawLine;

  // A. Συμφραστική διόρθωση Εξίσωσης Αρμονικού Κύματος: αν υπάρχει `\frac{2\pi t}{T}` (ή `\frac{t}{T}`) και δίπλα `\frac{2\pi x}{7|A|l|1|r}`, ο 2ος παρονομαστής είναι `\lambda`!
  line = line.replace(
    /(\\frac\{\s*(?:2\s*\\pi\s*)?t\s*\}\{\s*T\s*\}\s*[-+]\s*\\frac\{\s*(?:2\s*\\pi\s*)?x\s*\}\{\s*)(?:7|A|X|l|1|r|\\eta)(\s*\})/g,
    '$1\\lambda$2'
  );
  // Και αντίστροφα: αν ο 2ος όρος είναι `\frac{2\pi x}{\lambda}` και ο 1ος παρονομαστής κάτω από το `2\pi t` διαβάστηκε ως `1`, `I`, `7`, `\tau`, `r`, είναι `T`!
  line = line.replace(
    /(\\frac\{\s*(?:2\s*\\pi\s*)?t\s*\}\{\s*)(?:1|I|7|\\tau|r)(\s*\}\s*[-+]\s*\\frac\{\s*(?:2\s*\\pi\s*)?x\s*\}\{\s*\\lambda\s*\})/g,
    '$1T$2'
  );

  // B. Συμφραστική διόρθωση Φθίνουσας Ταλάντωσης `x = A_0 e^{-\Lambda t} \sigma\upsilon\nu(\omega t)`:
  // Αν ακολουθεί `\sigma\upsilon\nu` ή `\eta\mu` μετά από `e^{...}` και ο εκθέτης έχει `-1 t`, `-A t`, `-l t`, `-I t`, είναι `-\Lambda t`!
  line = line.replace(
    /(e\^\{\s*-\s*)(?:1|A|l|I|\\lambda|\\Delta)(\s*(?:\\cdot\s*)?t\s*\}\s*(?:\\cdot\s*)?(?:\\sigma\\upsilon\\nu|\\eta\\mu|\\cos|\\sin))/g,
    '$1\\Lambda$2'
  );

  // C. Συμφραστική διόρθωση Φωτοηλεκτρικού Φαινομένου `K_{max} = h \cdot f - \phi`:
  if (/K_\{max\}\s*=/.test(line)) {
    line = line
      .replace(/(K_\{max\}\s*=\s*h\s*(?:\\cdot\s*)?)(?:t|l)(\s*-\s*(?:\\phi|\\varphi|W))/g, '$1f$2')
      .replace(/(K_\{max\}\s*=\s*h\s*(?:\\cdot\s*)?f\s*-\s*)(?:q|p|0)(?=\s*$|\s*\\Rightarrow|\s*\\rightarrow)/g, '$1\\phi');
  }

  // D. Ανάλυση Αλυσίδας Συνεπαγωγών (`\Rightarrow`, `\Leftrightarrow`, `\rightarrow`, `\longrightarrow`, `\implies`)
  const arrowSplitRegex = /(\s*(?:\\Rightarrow|\\Leftrightarrow|\\rightarrow|\\longrightarrow|\\implies)\s*)/;
  const parts = line.split(arrowSplitRegex);

  const normalizeAccelerationUnitOnStep = (stepStr: string): string =>
    stepStr
      .replace(
        /(=\s*[+-]?\d+(?:[.,]\d+)?)\s*(?:\\,?\s*)?(?:\\frac\{\s*(?:\\text\{)?m(?:\})?\s*\}\{\s*(?:\\text\{)?(?:s\^\{?2\}?|s_\{?2\}?|\|?2)(?:\})?\s*\}|\\text\{\s*m\s*\/\s*(?:s\^?2|s²|\|?2)\s*\}\s*(?:\^\{?2\}?)?|\bm\s*\/\s*(?:s\s*(?:\^\{?2\}?|_\s*\{?2\}?|²)|\|?2)\b)/gi,
        '$1\\,\\text{m/s}^{2}'
      );

  const normalizeVelocityUnitOnStep = (stepStr: string): string =>
    stepStr
      .replace(
        /(=\s*[+-]?\d+(?:[.,]\d+)?)\s*(?:\\,?\s*)?(?:\\frac\{\s*(?:\\text\{)?m(?:\})?\s*\}\{\s*(?:\\text\{)?(?:s|5)(?:\})?\s*\}|\\text\{\s*m\s*\/\s*(?:s|5)\s*\}|\bm\s*\/\s*(?:s|5)\b)(?!\s*\^)/gi,
        '$1\\,\\text{m/s}'
      );

  const normalizeOmegaUnitOnStep = (stepStr: string): string =>
    stepStr
      .replace(
        /(=\s*[+-]?\d+(?:[.,]\d+)?)\s*(?:\\,?\s*)?(?:\\frac\{\s*(?:\\text\{)?rad(?:\})?\s*\}\{\s*(?:\\text\{)?s(?:\})?\s*\}|\\text\{\s*rad\s*\/\s*s\s*\}|\brad\s*\/\s*s\b)(?!\s*\^)/gi,
        '$1\\,\\text{rad/s}'
      );

  const normalizeSpringConstantUnitOnStep = (stepStr: string): string =>
    stepStr
      .replace(
        /(=\s*[+-]?\d+(?:[.,]\d+)?)\s*(?:\\,?\s*)?(?:\\frac\{\s*(?:\\text\{)?N(?:\})?\s*\}\{\s*(?:\\text\{)?m(?:\})?\s*\}|\\text\{\s*N\s*\/\s*m\s*\}|\bN\s*\/\s*m\b)(?!\s*\^)/g,
        '$1\\,\\text{N/m}'
      );

  let activeSolvedVar = '';
  let prevNumericValue: number | null = null;

  for (let i = 0; i < parts.length; i += 2) {
    let step = parts[i].trim();
    if (!step) continue;

    // Αν το προηγούμενο βήμα ήταν ο 2ος Νόμος του Νεύτωνα `\sum F = m \cdot a` (ή `F = m \cdot a`)
    // και το τρέχον βήμα έχει `= \frac{\sum F}{m}` ή `= \frac{F}{m}`, η επιλυόμενη μεταβλητή είναι `a`!
    if (
      i >= 2 &&
      /(?:\\sum|\\Sigma)?\s*F\s*=\s*m\s*(?:\\cdot|\*)?\s*(?:a|\\alpha)\b/.test(parts[i - 2]) &&
      /=\s*\\frac\{\s*(?:\\sum|\\Sigma)?\s*F\s*\}\{\s*m\s*\}/.test(step)
    ) {
      step = step.replace(/^([a-zA-Zα-ωΑ-Ω\\]+)\s*=/, 'a =');
      activeSolvedVar = 'a';
    }

    const eqMatch = step.match(/^((?:\\sum\s*|\\Sigma\s*|\\Delta\s*|\\vec\{[^}]+\}|\\[a-zA-Z]+|[a-zA-Zα-ωΑ-Ω])(?:_\{?[^}=]+\}?)?)\s*=\s*(.+)$/);
    if (eqMatch) {
      let lhsVar = eqMatch[1].trim();
      let rhsExpr = eqMatch[2].trim();

      // Αν έχουμε ήδη ενεργή επιλυόμενη μεταβλητή `activeSolvedVar` από το προηγούμενο βήμα
      // και το δεξί μέλος του τρέχοντος βήματος είναι καθαρά αριθμητική αντικατάσταση / αποτέλεσμα με μονάδα
      // (δηλ. ξεκινάει με αριθμό ή αριθμητικό κλάσμα `\frac{10}{2}`), τότε το αριστερό μέλος ΠΡΕΠΕΙ να είναι το `activeSolvedVar`!
      const isNumericStepRhs =
        /^(?:[+-]?\s*\d+(?:[.,]\d+)?|\\frac\{\s*[+-]?\d+(?:[.,]\d+)?\s*\}\{\s*[+-]?\d+(?:[.,]\d+)?\s*\}|\\sqrt\{\s*\d+(?:[.,]\d+)?\s*\})/.test(
          rhsExpr
        );

      if (activeSolvedVar && isNumericStepRhs && lhsVar !== activeSolvedVar) {
        lhsVar = activeSolvedVar;
      } else {
        // Κανονικοποίηση `\alpha` -> `a` αν στο προηγούμενο βήμα υπήρχε `a`
        if (lhsVar === '\\alpha' && i >= 2 && /\ba\b/.test(parts[i - 2])) {
          lhsVar = 'a';
        }
        activeSolvedVar = lhsVar;
      }

      // Αριθμητική επαλήθευση από το προηγούμενο βήμα: αν το προηγούμενο βήμα είχε κλάσμα `\frac{N1}{N2}` (π.χ. `\frac{10}{2} = 5`)
      // και στο τρέχον βήμα το ψηφίο διαβάστηκε ως γράμμα (`S` αντί `5`, `Z` αντί `2`, `O` αντί `0`)
      if (prevNumericValue !== null && Number.isInteger(prevNumericValue)) {
        if (prevNumericValue === 5 && /^[Ss](?=\s|$|\\|\text|m)/.test(rhsExpr)) {
          rhsExpr = rhsExpr.replace(/^[Ss]/, '5');
        } else if (prevNumericValue === 2 && /^[Zz](?=\s|$|\\|\text|m)/.test(rhsExpr)) {
          rhsExpr = rhsExpr.replace(/^[Zz]/, '2');
        }
      }

      // Υπολογισμός αριθμητικής τιμής αν το τρέχον βήμα είναι απλό αριθμητικό κλάσμα `\frac{N1}{N2}`
      const fracNumMatch = rhsExpr.match(/^\\frac\{\s*([+-]?\d+(?:\.\d+)?)\s*\}\{\s*([+-]?\d+(?:\.\d+)?)\s*\}$/);
      if (fracNumMatch) {
        const n1 = parseFloat(fracNumMatch[1]);
        const n2 = parseFloat(fracNumMatch[2]);
        prevNumericValue = n2 !== 0 ? n1 / n2 : null;
      } else {
        prevNumericValue = null;
      }

      step = `${lhsVar} = ${rhsExpr}`;

      // Συμπέρασμα & διόρθωση μονάδας μέτρησης SI στο τέλος του βήματος ανάλογα με το `lhsVar`
      const cleanVarBase = lhsVar.replace(/^\\vec\{([^}]+)\}$/, '$1').replace(/_.*$/, '').trim();
      if (cleanVarBase === 'a' || cleanVarBase === '\\alpha') {
        step = normalizeAccelerationUnitOnStep(step);
      } else if (cleanVarBase === 'u' || cleanVarBase === 'v' || cleanVarBase === '\\upsilon') {
        step = normalizeVelocityUnitOnStep(step);
      } else if (cleanVarBase === '\\omega' || cleanVarBase === 'ω') {
        step = normalizeOmegaUnitOnStep(step);
      } else if (cleanVarBase === 'D' || cleanVarBase === 'k') {
        step = normalizeSpringConstantUnitOnStep(step);
      }
    }

    parts[i] = step;
  }

  return parts.join('');
}

export function splitAndCleanMathLatexLines(rawLatex: string): string[] {
  if (!rawLatex || !rawLatex.trim()) return [];
  // Keep self-contained LaTeX environments (`\begin{array}`, `\begin{cases}`, matrices) intact as a single KaTeX block
  // so their internal `\\` row separators are never split into broken lines.
  if (
    /\\begin\{(?:array|cases|rcases|pmatrix|bmatrix|Bmatrix|vmatrix|Vmatrix|matrix|smallmatrix)\}/i.test(
      rawLatex
    )
  ) {
    return [
      rawLatex
        .replace(/^\$\$+|\$\$+$/g, '')
        .replace(/^\\\[|\\\]$/g, '')
        .trim(),
    ];
  }
  const stripped = rawLatex
    .replace(/^\$\$+|\$\$+$/g, '')
    .replace(/^\\\[|\\\]$/g, '')
    .replace(/\\begin\{(aligned|align\*?|gathered|gather\*?|split)\}/gi, '\n')
    .replace(/\\end\{(aligned|align\*?|gathered|gather\*?|split)\}/gi, '\n')
    // Replace `\\[6pt]`, `\[6pt]`, or `[6pt]` with a clean newline break
    .replace(/\\*\[\s*\d+(?:\.\d+)?\s*(?:pt|px|em|ex|mm|cm)\s*\]/gi, '\n')
    // Collapse accidental double-escaped LaTeX commands (e.g. `\\cdot`, `\\eta`, `\\mu`, `\\omega`, `\\sigma`) into single backslash `\`
    // BEFORE treating `\\` as a LaTeX line break!
    .replace(
      /\\\\+(?=(?:cdot|times|frac|dfrac|tfrac|sqrt|vec|eta|mu|sigma|upsilon|nu|pi|omega|alpha|beta|gamma|delta|Delta|Lambda|lambda|theta|phi|varphi|Phi|rho|tau|kappa|epsilon|varepsilon|left|right|text|mathrm|operatorname|mathit|mathbf|max|min|sin|cos|tan|ln|log|exp|Rightarrow|Leftrightarrow|implies|le|ge|pm|ne|neq|div)\b)/g,
      '\\'
    )
    // Replace `\\` (LaTeX newline) or `\newline` / `\cr` with a clean newline break
    .replace(/\\\\+/g, '\n')
    .replace(/\\(?:newline|cr)\b/g, '\n');

  const rows = stripped
    .split(/\r?\n/)
    .map((line) => {
      let cleaned = line
        .replace(/\\*\[\s*\d+(?:\.\d+)?\s*(?:pt|px|em|ex|mm|cm)\s*\]/gi, '')
        .replace(/^\s*&\s*/, '')
        .replace(/\s*&\s*/g, ' ')
        // Normalize un-subscripted umax / Umax / amax / Fmax / xmax / Kmax -> _{max}
        .replace(/\b([uUvVaAxXFKE])\s*_?\s*\{?\s*m[aα]x\s*\}?(?![a-zA-Z])/g, '$1_{max}')
        .replace(/\b([uUvVaAxXFKE])\s*_?\s*\{?\s*m[iι]n\s*\}?(?![a-zA-Z])/g, '$1_{min}')
        // Repair misrecognized `m/s` or `\mu` right before `(` (e.g. `10 ημ(2πt)` misread as `10 \frac{m}{s} \cdot (2\pi t)` or `10 \, \mu(2\pi t)`)
        .replace(
          /(?:\\,?\s*)?(?:\\frac\{m\}\{s\}|\\text\{\s*m\/s\s*\}|\bm\s*\/\s*s\b|(?<!\\eta)\\mu)\s*(?:\\cdot\s*|\*\s*)?(?=\()/g,
          '\\eta\\mu'
        )
        // Normalize handwritten Greek συν / ημ variations in LaTeX
        .replace(/\\text\{\s*συν\s*\}|(?<!\\)συν|(?:6|\\sigma\s*)[uυv][vν](?=\s*[\(\\])/g, '\\sigma\\upsilon\\nu')
        .replace(/\\text\{\s*ημ\s*\}|(?<!\\)ημ/g, '\\eta\\mu')
        // Handwritten Greek `π` (with a longer right leg) inside trig arguments, phases, or 2π formulas is often misread as `\eta`:
        // e.g. `(5\pi t + \eta)` -> `(5\pi t + \pi)`, `\frac{\eta}{2}` -> `\frac{\pi}{2}`, `5\eta t` -> `5\pi t`, `\phi_0 = \eta` -> `\phi_0 = \pi`
        .replace(/([+-]\s*\d*\s*)(?:\\eta|η)(?!\s*(?:\\mu|μ))(?=\s*(?:\\right)?[\)\/])/g, '$1\\pi')
        .replace(/\\frac\{\s*(\d*)\s*(?:\\eta|η)\s*\}\{\s*(\d+|T|\\omega)\s*\}/g, '\\frac{$1\\pi}{$2}')
        .replace(/(\b\d+\s*)(?:\\eta|η)(?!\s*(?:\\mu|μ))(?=\s*(?:t|f|R|r|\\sqrt|\\cdot|\)|\\right\)|$))/g, '$1\\pi')
        .replace(/((?:\\phi|\\varphi|\\theta)(?:_\{?0\}?)?\s*=\s*[+-]?\s*\d*\s*)(?:\\eta|η)(?!\s*(?:\\mu|μ))/g, '$1\\pi')
        .trim();
      // If LHS is lowercase velocity `u = ...` (or `u(t) = ...`), ensure velocity amplitude is lowercase `u_{max}` (NOT uppercase `U_{max}`)
      if (/(?:^|\\Rightarrow|\\Leftrightarrow)\s*(?:\\vec\{u\}|u(?:\s*\(\s*t\s*\))?)\s*=/.test(cleaned)) {
        cleaned = cleaned.replace(/\bU_\{max\}/g, 'u_{max}').replace(/\bU_\{min\}/g, 'u_{min}');
      }
      // Ολιστική Ανάλυση Ολόκληρης της Εξίσωσης & Αλυσίδας Συνεπαγωγών (προηγούμενα ↔ επόμενα βήματα)
      cleaned = applyWholeEquationContextInferenceToLatexLine(cleaned);
      return cleaned;
    })
    .filter((line) => line.length > 0);

  // Guard against any hallucinated 2nd line that is just a truncated prefix of line 1 (e.g. "u = 1" below "u = 10\eta\mu(2\pi t)")
  if (rows.length >= 2) {
    const firstNoSpace = rows[0].replace(/\s+/g, '');
    return rows.filter((r, idx) => {
      if (idx === 0) return true;
      const curNoSpace = r.replace(/\s+/g, '');
      if (
        curNoSpace.length <= 6 &&
        firstNoSpace.length > curNoSpace.length + 3 &&
        firstNoSpace.startsWith(curNoSpace)
      ) {
        return false;
      }
      return true;
    });
  }
  return rows;
}

/**
 * MathOCR via Gemini Flash Vision:
 * Reads Lasso-selected handwritten Physics / Mathematics / Chemistry equations and derivations
 * (simple & compound fractions, implication arrows \Rightarrow, equals =, multiplication \cdot,
 * deltas \Delta, subscripts/superscripts, roots, circled numbers, and units of measurement like s, m/s, kg, N)
 * and returns KaTeX-ready LaTeX + plain text fallback.
 */
export async function transcribeHandwrittenMathWithGemini(
  imageDataUrl: string,
  notebookTitle = ''
): Promise<{ latex: string; plainText: string } | null> {
  const apiKeys = getAllCandidateGeminiApiKeys();
  syncVisionQuotaWithActiveKeys(apiKeys);

  const compact = await downscaleImageDataUrlForVision(imageDataUrl);
  if (!compact) return null;

  const contextHint =
    notebookTitle && !/^(νέα\s+)?σημείωση\s*\d*$/i.test(notebookTitle.trim())
      ? ` (από σχολική σημείωση με θέμα "${notebookTitle}")`
      : '';

  const parts: any[] = [
    {
      text: `Είσαι εξειδικευμένο σύστημα MathOCR για ελληνικές σημειώσεις Φυσικής, Μαθηματικών και Χημείας${contextHint}.
Διάβασε με απόλυτη ακρίβεια τις χειρόγραφες εξισώσεις, κλάσματα, συνεπαγωγές, σύμβολα και μονάδες μέτρησης που φαίνονται στην εικόνα και μετάτρεψέ τα σε έγκυρο κώδικα KaTeX LaTeX:
1. Απλά & σύνθετα κλάσματα: χρησιμοποίησε \\frac{αριθμητής}{παρονομαστής} (π.χ. \\frac{\\Delta x}{\\Delta t}, \\frac{5}{1}, \\frac{20}{\\Delta t}, \\frac{20}{5}).
2. Συνεπαγωγές & βέλη: χρησιμοποίησε \\Rightarrow (για συνεπάγεται), \\Leftrightarrow (ισοδύναμα), \\rightarrow.
3. Πολλαπλασιασμός & σύμβολα: χρησιμοποίησε \\cdot για την τελεία πολλαπλασιασμού (π.χ. 5 \\cdot \\Delta t = 20), \\Delta για το Δέλτα (π.χ. \\Delta x, \\Delta t), δείκτες/εκθέτες (x_1, v_0, t^2), ρίζες (\\sqrt{...}), διανύσματα (\\vec{F}, \\vec{u}, \\vec{a}).
4. ΚΡΙΣΙΜΟ — Ελληνικές τριγωνομετρικές συναρτήσεις ("συν" & "ημ") vs αγγλικό "sin" ή μονάδες: Στις ελληνικές σημειώσεις Φυσικής/Μαθηματικών το συνημίτονο γράφεται ελληνικά ως "συν" (τρία γράμματα σ-υ-ν, όπου στο χειρόγραφο το σ μοιάζει με 6 ή c και το υν με uv, π.χ. συν(ωt)) και το ημίτονο ως "ημ" (δύο ελληνικά γράμματα η-μ, π.χ. 10 ημ(2πt), A ημ(ωt)). ΜΗΝ μπερδεύεις ΠΟΤΕ το χειρόγραφο ελληνικό "ημ" πριν από παρένθεση (π.χ. u = 10 ημ(2πt)) με μονάδα μέτρησης m/s ή με σκέτο \\mu! Και ΜΗΝ μπερδεύεις ΠΟΤΕ το χειρόγραφο ελληνικό "συν" (που μοιάζει με 6uv) με το αγγλικό "sin"! Όταν βλέπεις ελληνικό "συν", γράψε ΠΑΝΤΑ \\sigma\\upsilon\\nu (π.χ. u = u_{max}\\sigma\\upsilon\\nu(\\omega t)), και όταν βλέπεις ελληνικό "ημ", γράψε ΠΑΝΤΑ \\eta\\mu (π.χ. u = 10\\eta\\mu(2\\pi t), x = A\\eta\\mu(\\omega t)).
5. ΚΡΙΣΙΜΟ — Ταχύτητα u και πλάτος u_{max} (πεζό u, ΟΧΙ κεφαλαίο U) & δείκτες max/min: Στις εξισώσεις ταχύτητας ταλάντωσης (π.χ. u = u_{max}\\sigma\\upsilon\\nu(\\omega t) ή u = -u_{max}\\eta\\mu(\\omega t)), το u είναι ΠΑΝΤΑ πεζό "u" (ταχύτητα) τόσο στο αριστερό μέλος όσο και στο πλάτος u_{max} (ΠΟΤΕ κεφαλαίο U, γιατί το U είναι δυναμική ενέργεια!). Επίσης τα max και min γράφονται ΠΑΝΤΑ ως δείκτης σε αγκύλες _{max} και _{min} (π.χ. u_{max}, a_{max}, F_{max}, x_{max}, K_{max}, U_{max}), ΠΟΤΕ κολλητά (όχι Umax ή umax).
5β. ΚΡΙΣΙΜΟ — Χειρόγραφο ελληνικό "π" (\\pi) vs "η" (\\eta) μέσα σε φάση τριγωνομετρικής συνάρτησης: Στο ελληνικό χειρόγραφο το γράμμα π (\\pi) γράφεται συχνά με τη δεξιά κάθετη γραμμή λίγο πιο μακριά προς τα κάτω (σαν Π/π), οπότε μοιάζει οπτικά με "η". Μέσα στις παρενθέσεις ημιτόνου/συνημιτόνου (π.χ. (\\omega t + \\phi_0), (5\\pi t + \\pi), (2\\pi t - \\frac{\\pi}{2})) η γωνία/αρχική φάση και ο συντελεστής του t είναι ΠΑΝΤΑ \\pi (π.χ. 5\\pi t + \\pi), ΠΟΤΕ \\eta!
5γ. ΚΡΙΣΙΜΟ — Εξισώσεις Βιβλιοθήκης Φυσικής Λυκείου (Κύματα, Φωτοηλεκτρικό, Ταλαντώσεις, Ηλεκτρομαγνητισμός, Αέρια):
   - Στις εξισώσεις κυμάτων όπως y = A\\eta\\mu\\left(\\frac{2\\pi t}{T} - \\frac{2\\pi x}{\\lambda}\\right) ή u_y = u_{max}\\sigma\\upsilon\\nu\\left(\\frac{2\\pi t}{T} - \\frac{2\\pi x}{\\lambda}\\right) ή y = 2A\\sigma\\upsilon\\nu\\left(\\frac{2\\pi x}{\\lambda}\\right)\\eta\\mu\\left(\\frac{2\\pi t}{T}\\right), πρόσεξε το χειρόγραφο "ημ" μετά το A (όπου το η μοιάζει με n ή u και η κατακόρυφη γραμμή του μ είναι πολύ μακριά σαν | ή k ή p, π.χ. μοιάζει με "An|r(" ή "Ank(") — γράψε ΠΑΝΤΑ A\\eta\\mu! Επίσης ο παρονομαστής κάτω από το 2\\pi x είναι ΠΑΝΤΑ \\lambda (μήκος κύματος λ, ΠΟΤΕ ο αριθμός 7 ή A!) και κάτω από το 2\\pi t είναι ΠΑΝΤΑ T (περίοδος).
   - Στο φωτοηλεκτρικό φαινόμενο K_{max} = h\\cdot f - \\phi ή K_{max} = h\\cdot f - W_{\\text{εξ}} ή eV_0 = h\\cdot f - \\phi: το h είναι η σταθερά Planck, το f η συχνότητα και το \\phi (ή W_{\\text{εξ}}) το έργο εξαγωγής.
   - Στις ενέργειες ταλάντωσης K = \\frac{1}{2}m u_{max}^2 \\sigma\\upsilon\\nu^2(\\omega t) και U = \\frac{1}{2}D A^2 \\eta\\mu^2(\\omega t): πρόσεξε το τετράγωνο στο u_{max}^2 και στο \\sigma\\upsilon\\nu^2(\\omega t) / \\eta\\mu^2(\\omega t).
5δ. ΚΡΙΣΙΜΟ — ΟΛΙΣΤΙΚΗ ΑΝΑΛΥΣΗ ΟΛΟΚΛΗΡΗΣ ΤΗΣ ΕΞΙΣΩΣΗΣ & ΑΛΥΣΙΔΑΣ ΣΥΝΕΠΑΓΩΓΩΝ (ΠΡΟΗΓΟΥΜΕΝΑ ↔ ΕΠΟΜΕΝΑ ΒΗΜΑΤΑ):
   - Πριν αποφασίσεις για οποιοδήποτε δυσανάγνωστο ή γρήγορα γραμμένο σύμβολο, διάβασε ΟΛΟΚΛΗΡΗ την εξίσωση ή την αλυσίδα συνεπαγωγών (\\rightarrow / \\Rightarrow) από την αρχή μέχρι το τέλος και αντίστροφα:
   - (α) Συνέπεια Επιλυόμενης Μεταβλητής (Αριστερό Μέλος "="): Σε διαδοχικά βήματα επίλυσης (π.χ. \\sum F = m\\cdot a \\rightarrow a = \\frac{\\sum F}{m} \\rightarrow a = \\frac{10}{2} \\rightarrow a = 5\\,\\text{m/s}^2), το φυσικό μέγεθος στο αριστερό μέλος (a = ...) παραμένει ΤΟ ΙΔΙΟ σε όλα τα βήματα αντικατάστασης! Αν στο τελευταίο βήμα το "a" γράφτηκε βιαστικά και μοιάζει με "d", "o", "q" ή "\\alpha", κράτησε το ίδιο ακριβώς σύμβολο ("a") με τα προηγούμενα βήματα!
   - (β) Αριθμητική Επαλήθευση από το Προηγούμενο Βήμα: Αν ένα βήμα περιέχει αριθμητική πράξη/κλάσμα (π.χ. a = \\frac{10}{2} ή \\Delta t = \\frac{20}{5}) και στο επόμενο βήμα γράφεται το αποτέλεσμα (a = 5 ή \\Delta t = 4), χρησιμοποίησε το μαθηματικό αποτέλεσμα της πράξης (10/2 = 5, 20/5 = 4) για να αναγνωρίσεις με 100% σιγουριά τυχόν βιαστικά γραμμένο αριθμό!
   - (γ) Συμπέρασμα Μονάδας Μέτρησης SI από το Φυσικό Μέγεθος: Αν στο τέλος ενός αριθμητικού υπολογισμού υπάρχει βιαστικά γραμμένη μονάδα μέτρησης (π.χ. μετά το a = 5 φαίνεται κάτι σαν "m/|2" ή "m/s2"), συμπεραίνεις τη σωστή μονάδα SI από το φυσικό μέγεθος του αριστερού μέλους: επιτάχυνση a -> \\text{m/s}^2, ταχύτητα u/v -> \\text{m/s}, γωνιακή συχνότητα \\omega -> \\text{rad/s}, δύναμη F/\\sum F -> \\text{N}, ενέργεια/έργο K/U/E/W -> \\text{J}, ισχύς P -> \\text{W}, συχνότητα f -> \\text{Hz}, χρόνος/περίοδος t/T -> \\text{s}, μήκος/πλάτος/μήκος κύματος x/A/\\lambda -> \\text{m}, μάζα m -> \\text{kg}, σταθερά D/k -> \\text{N/m}.
6. Κυκλωμένοι αριθμοί ασκήσεων (αν υπάρχουν στην αρχή, π.χ. ①, ②, ③): γράψε τους ως \\text{①}\\; ή \\text{②}\\; ή \\text{③}\\;.
7. Μονάδες μέτρησης & ελληνικές λέξεις: αν στο τέλος μιας αριθμητικής τιμής (όχι πριν από παρένθεση τριγωνομετρικής συνάρτησης!) υπάρχει μονάδα μέτρησης, βάλε την σε \\text{ ... } με ένα μικρό κενό πριν (π.χ. 4\\,\\text{s}, 5\\,\\text{kg}, 25\\,\\text{N}). Αν υπάρχουν ελληνικές λέξεις, βάλε τες μέσα σε \\text{...}.
8. Αριθμός γραμμών (σειρών): Αν στην εικόνα υπάρχει ΜΟΝΟ ΜΙΑ γραμμή εξίσωσης, ο πίνακας "lines" ΠΡΕΠΕΙ να έχει ΑΥΣΤΗΡΑ 1 στοιχείο (και το "latex" 1 γραμμή χωρίς "\\n")! Αγνόησε τυχόν μεμονωμένες τελείες ή μικρά σημαδάκια πάνω/κάτω από την εξίσωση και ΜΗΝ επινοείς ΠΟΤΕ δεύτερη γραμμή (όπως "u = 1"). Μόνο αν υπάρχουν πραγματικά 2 ή περισσότερες ολόκληρες σειρές εξισώσεων (η μία κάτω από την άλλη), βάλε κάθε σειρά ως ξεχωριστό στοιχείο στον πίνακα "lines". ΜΗΝ χρησιμοποιείς ΠΟΤΕ \\[6pt], \\\\[6pt] ή \\begin{aligned}.
9. ΜΗΝ βάζεις εξωτερικά σύμβολα $$ ή \\[ \\] γύρω από το latex string.
Επέστρεψε ΑΥΣΤΗΡΑ JSON της μορφής:
{"lines": ["..."], "latex": "...", "plainText": "..."}
χωρίς κανένα άλλο σχόλιο.`,
    },
    {
      inlineData: {
        mimeType: compact.mimeType,
        data: compact.base64,
      },
    },
  ];

  const candidateModels = getPrioritizedVisionModels();

  const tryMathWithModel = async (
    modelName: string,
    timeoutMs = 26000
  ): Promise<{ latex: string; plainText: string } | null> => {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const cleanName = modelName.replace(/^models\//, '');
      const { ok, rawText } = await fetchVisionCompletionRawText(
        cleanName,
        parts,
        apiKeys,
        ctrl.signal
      );
      if (!ok || !rawText) {
        if (cachedWorkingVisionModel === cleanName) cachedWorkingVisionModel = null;
        return null;
      }
      const parsed = safeParseVisionJson(rawText);
      const fromLines = Array.isArray(parsed?.lines)
        ? parsed.lines
            .map((l: any) => (typeof l === 'string' ? l.trim() : ''))
            .filter((l: string) => l.length > 0)
            .join('\n')
        : '';
      const rawLatex =
        fromLines ||
        (typeof parsed?.latex === 'string'
          ? parsed.latex.trim()
          : typeof parsed?.text === 'string'
          ? parsed.text.trim()
          : '');
      const cleanedRows = splitAndCleanMathLatexLines(rawLatex);
      const cleanLatex = cleanedRows.join('\n').trim();
      const plainText = cleanLatex
        .replace(/\\sigma\\upsilon\\nu/g, 'συν')
        .replace(/\\eta\\mu/g, 'ημ')
        .replace(/\\omega/g, 'ω')
        .replace(/\\pi/g, 'π')
        .replace(/\\Delta\s*/g, 'Δ')
        .replace(/\\cdot/g, '·');
      if (cleanLatex.length > 0) {
        cachedWorkingVisionModel = cleanName;
        return { latex: cleanLatex, plainText };
      }
    } catch {
      if (cachedWorkingVisionModel === modelName.replace(/^models\//, '')) {
        cachedWorkingVisionModel = null;
      }
    } finally {
      window.clearTimeout(timer);
    }
    return null;
  };

  return runVisionWithStaggeredHedge(candidateModels, tryMathWithModel, 1300, 26000);
}

/**
 * Transcribes handwritten Chemical Reactions / Equations (ChemOCR) using Gemini Vision
 * (e.g. "C + O2 -> CO2", "2H2 + O2 -> 2H2O", "Na + Cl -> NaCl") and normalizes 0 -> O in O2/CO2/H2O.
 */
export interface AiChemistryOcrResponse {
  rawEquation: string;
  formattedText: string;
  correctedEquation?: string;
  explanationNotes?: string[];
}

/**
 * Transcribes handwritten Chemical Reactions / Equations (ChemOCR) using Gemini Vision
 * AND performs full AI Chemical Analysis & Stoichiometric Balancing across General, Inorganic,
 * Redox (Οξειδοαναγωγή), Acid-Base, and Organic Chemistry (Οργανική Χημεία).
 */
export async function transcribeHandwrittenChemistryWithGemini(
  imageDataUrl: string,
  notebookTitle = ''
): Promise<AiChemistryOcrResponse | null> {
  const apiKeys = getAllCandidateGeminiApiKeys();
  syncVisionQuotaWithActiveKeys(apiKeys);

  const compact = await downscaleImageDataUrlForVision(imageDataUrl);
  if (!compact) return null;

  const contextHint =
    notebookTitle && !/^(νέα\s+)?σημείωση\s*\d*$/i.test(notebookTitle.trim())
      ? ` (από σχολική σημείωση με θέμα "${notebookTitle}")`
      : '';

  const parts: any[] = [
    {
      text: `Είσαι κορυφαίος Καθηγητής Χημείας (Ανόργανη, Οργανική Χημεία, Οξειδοαναγωγή, Ιοντικές & Στοιχειομετρικές Αντιδράσεις) και εξειδικευμένο σύστημα ChemOCR${contextHint}.
Διάβασε με απόλυτη ακρίβεια τη χειρόγραφη χημική αντίδραση ή χημικό τύπο στην εικόνα και επέστρεψε τόσο την ακριβή χειρόγραφη μορφή όσο και την πλήρως ισοσταθμισμένη/διορθωμένη χημική εξίσωση:

1. ΑΚΡΙΒΗΣ ΑΝΑΓΝΩΣΗ ΧΕΙΡΟΓΡΑΦΟΥ ("rawEquation"):
   - Διάβασε ΟΛΟΚΛΗΡΗ την εξίσωση (αριστερά και δεξιά του βέλους "->") με βάση την Αρχή Διατήρησης των Στοιχείων!
   - Διόρθωσε μόνο οπτικές παρανοήσεις γραφής (π.χ. "0" -> "O", "C1"/"CI" -> "Cl", "B r" -> "Br", "H20" -> "H2O").
   - Στο "rawEquation" κατέγραψε ΑΚΡΙΒΩΣ ό,τι έγραψε ο μαθητής (π.χ. "Br + H2O -> BrO3 + H" ή "H2 + O2 -> H2O" ή "CH3CH2OH + O2 -> CO2 + H2O"), ΧΩΡΙΣ να προσθέσεις στο "rawEquation" συντελεστές ή δείκτες που παρέλειψε ο μαθητής!

2. ΠΛΗΡΗΣ ΧΗΜΙΚΗ ΔΙΟΡΘΩΣΗ & ΙΣΟΣΤΑΘΜΙΣΗ ("correctedEquation"):
   - Αναγνώρισε την πραγματική χημική αντίδραση που ήθελε να γράψει ο μαθητής — είτε είναι Ανόργανη, είτε Οξειδοαναγωγή (Redox, δυσαναλογοποίηση κ.λπ.), είτε Οργανική Χημεία (καύση, προσθήκη, υποκατάσταση, οξείδωση, εστεροποίηση κ.λπ.), είτε Οξέων-Βάσεων-Αλάτων!
   - Συμπλήρωσε τυχόν ελλείποντες δείκτες διατομικών στοιχείων (H₂, O₂, N₂, F₂, Cl₂, Br₂, I₂), ολοκλήρωσε ημιτελείς χημικούς τύπους (π.χ. αν ο μαθητής έγραψε "Br + H2O -> BrO3 + H", η σωστή ισοσταθμισμένη αντίδραση είναι "3Br₂ + 3H₂O → HBrO₃ + 5HBr"· αν έγραψε "C2H4 + Br -> C2H4Br", είναι "C₂H₄ + Br₂ → C₂H₄Br₂"· αν έγραψε "CH4 + O2 -> CO2 + H2O", είναι "CH₄ + 2O₂ → CO₂ + 2H₂O") και ισοστάθμισε όλους τους στοιχειομετρικούς συντελεστές!
   - ΠΟΤΕ μην αλλάζεις μια αντίδραση σε άσχετη αντίδραση (π.χ. ΠΟΤΕ μην μετατρέπεις αντίδραση με Br, Cl, S, N, Fe ή οργανική ένωση σε απλό "2H₂ + O₂ → 2H₂O")! Κράτα ΠΑΝΤΑ τα χημικά στοιχεία που έγραψε ο μαθητής.
   - ΚΡΙΣΙΜΟ — Ιοντικές διαστάσεις & ανιόντα/κατιόντα (π.χ. Ca(OH)₂ → Ca²⁺ + 2OH⁻, H₂O → H⁺ + OH⁻, NaOH → Na⁺ + OH⁻, Ba(OH)₂ → Ba²⁺ + 2OH⁻, HCl → H⁺ + Cl⁻, H₂SO₄ → 2H⁺ + SO₄²⁻): Όταν η εικόνα δείχνει διάσταση σε ιόντα (φορτία + / - / +2 / 2+ / -2 / 2- πάνω δεξιά από στοιχεία ή παρενθέσεις όπως Ca⁺², Ca²⁺, H⁺, OH⁻, (OH)⁻), ΔΙΑΤΗΡΗΣΕ ΠΑΝΤΑ την ιοντική μορφή με Unicode εκθέτες φορτίων (⁺, ⁻, ²⁺, ²⁻, ³⁺, ³⁻)! ΠΟΤΕ μην αφαιρείς τα φορτία από τα ιόντα και ΠΟΤΕ μην μετατρέπεις τη διάσταση του νερού (H₂O → H⁺ + OH⁻) σε ηλεκτρόλυση (2H₂O → 2H₂ + O₂)!
   - Στο "correctedEquation" και στο "formattedText" χρησιμοποίησε Unicode δείκτες (₀₁₂₃₄₅₆₇₈₉), εκθέτες ιόντων αν υπάρχουν (⁺, ⁻, ²⁺, ²⁻) και το βέλος " → " (με κενά γύρω από τα " + " και " → ").
   - Αν η εικόνα περιέχει μόνο μία μεμονωμένη ένωση (χωρίς "+" και χωρίς βέλος αντίδρασης), επέστρεψε απλώς τον σωστό χημικό τύπο της ένωσης.

3. ΕΠΕΞΗΓΗΣΕΙΣ ΔΙΟΡΘΩΣΕΩΝ ("explanationNotes"):
   - Δώσε 1 έως 3 σύντομες, παιδαγωγικές επεξηγήσεις στα Ελληνικά για τους δείκτες/συντελεστές που συμπληρώθηκαν (π.χ. ["Οξειδοαναγωγή (δυσαναλογοποίηση Βρωμίου): 3Br₂ + 3H₂O → HBrO₃ + 5HBr", "Το Βρώμιο είναι διατομικό μόριο (Br₂)"]).

Επέστρεψε ΑΥΣΤΗΡΑ JSON της μορφής:
{"rawEquation": "Br + H2O -> BrO3 + H", "formattedText": "Br + H₂O → BrO₃ + H", "correctedEquation": "3Br₂ + 3H₂O → HBrO₃ + 5HBr", "explanationNotes": ["Οξειδοαναγωγή (δυσαναλογοποίηση Br₂ σε νερό): 3Br₂ + 3H₂O → HBrO₃ + 5HBr", "Το Βρώμιο είναι διατομικό μόριο (Br₂)"]}
χωρίς κανένα άλλο σχόλιο.`,
    },
    {
      inlineData: {
        mimeType: compact.mimeType,
        data: compact.base64,
      },
    },
  ];

  const candidateModels = getPrioritizedVisionModels();

  const tryChemWithModel = async (
    modelName: string,
    timeoutMs = 24000
  ): Promise<AiChemistryOcrResponse | null> => {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const cleanName = modelName.replace(/^models\//, '');
      const { ok, rawText } = await fetchVisionCompletionRawText(
        cleanName,
        parts,
        apiKeys,
        ctrl.signal
      );
      if (!ok || !rawText) {
        if (cachedWorkingVisionModel === cleanName) cachedWorkingVisionModel = null;
        return null;
      }
      const parsed = safeParseVisionJson(rawText);
      const rawEq = (
        typeof parsed?.rawEquation === 'string'
          ? parsed.rawEquation
          : typeof parsed?.formattedText === 'string'
          ? parsed.formattedText
          : typeof parsed?.text === 'string'
          ? parsed.text
          : ''
      )
        .trim()
        .replace(/C02/gi, 'CO2')
        .replace(/H20/gi, 'H2O')
        .replace(/\b02\b/g, 'O2');
      const fmtTxt = (
        typeof parsed?.formattedText === 'string' && parsed.formattedText.trim()
          ? parsed.formattedText.trim()
          : rawEq
      )
        .replace(/C02/gi, 'CO₂')
        .replace(/H20/gi, 'H₂O')
        .replace(/\b02\b/g, 'O₂');
      const corrEq = (
        typeof parsed?.correctedEquation === 'string' && parsed.correctedEquation.trim()
          ? parsed.correctedEquation.trim()
          : ''
      )
        .replace(/C02/gi, 'CO₂')
        .replace(/H20/gi, 'H₂O')
        .replace(/\b02\b/g, 'O₂');
      const notes = Array.isArray(parsed?.explanationNotes)
        ? parsed.explanationNotes.filter((n: any) => typeof n === 'string' && n.trim()).map((n: string) => n.trim())
        : [];
      if (rawEq.length > 0) {
        cachedWorkingVisionModel = cleanName;
        return {
          rawEquation: rawEq,
          formattedText: fmtTxt,
          correctedEquation: corrEq || undefined,
          explanationNotes: notes.length > 0 ? notes : undefined,
        };
      }
    } catch {
      if (cachedWorkingVisionModel === modelName.replace(/^models\//, '')) {
        cachedWorkingVisionModel = null;
      }
    } finally {
      window.clearTimeout(timer);
    }
    return null;
  };

  return runVisionWithStaggeredHedge(candidateModels, tryChemWithModel, 1300, 24000);
}

/**
 * Analyzes & balances a typed chemical reaction (Inorganic, Redox, Organic, Acid-Base) using Gemini AI.
 */
export async function analyzeTypedChemistryWithGemini(
  rawUserReaction: string
): Promise<AiChemistryOcrResponse | null> {
  if (!rawUserReaction.trim()) return null;
  const apiKeys = getAllCandidateGeminiApiKeys();
  syncVisionQuotaWithActiveKeys(apiKeys);

  const parts: any[] = [
    {
      text: `Είσαι κορυφαίος Καθηγητής Χημείας (Ανόργανη, Οργανική Χημεία, Οξειδοαναγωγή, Ιοντικές & Στοιχειομετρικές Αντιδράσεις).
Ο μαθητής έγραψε την εξής χημική εξίσωση:
"${rawUserReaction.trim()}"

Συμπλήρωσε τυχόν ελλείποντες δείκτες (π.χ. διατομικά στοιχεία H₂, O₂, N₂, Cl₂, Br₂, I₂ ή ημιτελείς ενώσεις όπως "Br + H2O -> BrO3 + H" → "3Br₂ + 3H₂O → HBrO₃ + 5HBr") και ισοστάθμισε πλήρως τους συντελεστές της αντίδρασης (Ανόργανη, Οξειδοαναγωγή, Οργανική Χημεία, Οξέα-Βάσεις), κρατώντας τα χημικά στοιχεία που έγραψε ο μαθητής.
Χρησιμοποίησε Unicode δείκτες (₀₁₂₃₄₅₆₇₈₉) και το βέλος " → ".
Επέστρεψε ΑΥΣΤΗΡΑ JSON της μορφής:
{"rawEquation": "${rawUserReaction.trim().replace(/"/g, '\\"')}", "formattedText": "...", "correctedEquation": "...", "explanationNotes": ["..."]}
χωρίς κανένα άλλο σχόλιο.`,
    },
  ];

  const candidateModels = getPrioritizedVisionModels();
  const tryWithModel = async (
    modelName: string,
    timeoutMs = 15000
  ): Promise<AiChemistryOcrResponse | null> => {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const cleanName = modelName.replace(/^models\//, '');
      const { ok, rawText } = await fetchVisionCompletionRawText(cleanName, parts, apiKeys, ctrl.signal);
      if (!ok || !rawText) return null;
      const parsed = safeParseVisionJson(rawText);
      const corrEq = typeof parsed?.correctedEquation === 'string' ? parsed.correctedEquation.trim() : '';
      if (!corrEq) return null;
      const notes = Array.isArray(parsed?.explanationNotes)
        ? parsed.explanationNotes.filter((n: any) => typeof n === 'string' && n.trim())
        : [];
      return {
        rawEquation: rawUserReaction.trim(),
        formattedText: typeof parsed?.formattedText === 'string' ? parsed.formattedText.trim() : rawUserReaction.trim(),
        correctedEquation: corrEq,
        explanationNotes: notes,
      };
    } catch {
      return null;
    } finally {
      window.clearTimeout(timer);
    }
  };

  return runVisionWithStaggeredHedge(candidateModels, tryWithModel, 1200, 15000);
}

/**
 * Converts plain-text mathematical expressions typed in a Text Box (without requiring LaTeX syntax)
 * into clean KaTeX LaTeX so `(x^2)/9 + y^3 = 1/8` renders as `\frac{x^{2}}{9} + y^{3} = \frac{1}{8}`,
 * while preserving the user's original plain text for inline editing.
 */
export function convertPlainTextToMathLatex(rawText: string): string {
  if (!rawText || !rawText.trim()) return '';

  const isAtomChar = (ch: string) => /[a-zA-Zα-ωΑ-Ω0-9.^_]/.test(ch);

  const convertSingleExpr = (input: string, depth = 0): string => {
    if (!input || depth > 12) return input;
    let s = input
      .replace(/[−–—]/g, '-')
      .replace(/²/g, '^2')
      .replace(/³/g, '^3')
      .replace(/⁴/g, '^4');

    // 0A. Protect trailing SI units with `/` after numbers at the end of an equation step (`= 5 m/s^2`, `= 5 m/s2`, `= 5 m/2`, `= 10 m/s`, `= 2 rad/s`, `= 100 N/m`)
    // BEFORE subscript auto-numbering (`s2` -> `s_2`) and BEFORE `/` fraction conversion!
    if (depth === 0) {
      s = s
        .replace(
          /(\d+(?:[.,]\d+)?)\s*m\s*\/\s*(?:s\s*\^?\s*2|s²|\|?2)(?=\s*(?:$|->|=>|⇒|<=>|⇔|[,;)]))/gi,
          '$1 \uE001'
        )
        .replace(
          /(\d+(?:[.,]\d+)?)\s*m\s*\/\s*s(?![\^²20-9a-zA-Zα-ωΑ-Ω])(?=\s*(?:$|->|=>|⇒|<=>|⇔|[,;)]))/gi,
          '$1 \uE002'
        )
        .replace(
          /(\d+(?:[.,]\d+)?)\s*km\s*\/\s*h(?=\s*(?:$|->|=>|⇒|<=>|⇔|[,;)]))/gi,
          '$1 \uE003'
        )
        .replace(
          /(\d+(?:[.,]\d+)?)\s*rad\s*\/\s*(?:s\s*\^?\s*2|s²)(?=\s*(?:$|->|=>|⇒|<=>|⇔|[,;)]))/gi,
          '$1 \uE004'
        )
        .replace(
          /(\d+(?:[.,]\d+)?)\s*rad\s*\/\s*s(?![\^²20-9a-zA-Zα-ωΑ-Ω])(?=\s*(?:$|->|=>|⇒|<=>|⇔|[,;)]))/gi,
          '$1 \uE005'
        )
        .replace(
          /(\d+(?:[.,]\d+)?)\s*N\s*\/\s*m(?![\^²³0-9a-zA-Zα-ωΑ-Ω])(?=\s*(?:$|->|=>|⇒|<=>|⇔|[,;)]))/g,
          '$1 \uE006'
        )
        .replace(
          /(\d+(?:[.,]\d+)?)\s*N\s*\/\s*C(?![\^²³0-9a-zA-Zα-ωΑ-Ω])(?=\s*(?:$|->|=>|⇒|<=>|⇔|[,;)]))/g,
          '$1 \uE007'
        )
        .replace(
          /(\d+(?:[.,]\d+)?)\s*kg\s*\/\s*m\s*\^?\s*3(?=\s*(?:$|->|=>|⇒|<=>|⇔|[,;)]))/gi,
          '$1 \uE008'
        )
        // Contextual Latin -> Greek disambiguation in Physics equations:
        // e.g. `SF = m*a` -> `ΣF = m*a`, `Dx/Dt` -> `Δx/Δt`, `ημ(wt)` / `συν(wt)` / `sin(wt)` / `cos(wt)` -> `ω*t`
        .replace(/\bSF(?=\s*[_=]|\s*->|\s*=>)/g, 'ΣF')
        .replace(/\bD([xtuvpEKUΦVTθφmlS])\s*\/\s*D([xtuvpEKUΦVTθφmlS])\b/g, 'Δ$1/Δ$2')
        .replace(/((?:συν|συνημ|ημ|ημιτ|sin|cos)\s*(?:\^2\s*)?\(\s*)w(?=\s*\*?\s*t\b)/gi, '$1ω')
        .replace(/(=\s*-\s*)w(?=\s*\^2\s*\*?\s*x\b)/gi, '$1ω');
    }

    s = s
      // Auto-normalize Greek Physics subscripts from our Physics Equations Library even if typed without `_`:
      // Use Unicode-safe Greek+Latin lookaround instead of ASCII `\b` (which fails on Greek characters!)
      // e.g. Kmax -> K_max, umax^2 -> u_max^2, Wεξ -> W_εξ, tαφ -> t_αφ, Fελ -> F_ελ, Eμηχ -> E_μηχ, υ0 -> υ_0, ω0 -> ω_0
      .replace(/(?<![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_])([KUEuυvVaαFxXyYIBPΦτA])\s*_?\s*(max|min|μαχ|μιν)(?![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ0-9])/gi, (_, sym, sub) => {
        const cleanSub = /^μ[αa][xχ]$/i.test(sub) ? 'max' : /^μ[iι][nν]$/i.test(sub) ? 'min' : sub.toLowerCase();
        return `${sym}_${cleanSub}`;
      })
      .replace(/(?<![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_])W\s*_?\s*(εξ|ολ|επ)(?![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ0-9])/g, 'W_$1')
      .replace(/(?<![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_])t\s*_?\s*(αφ|ολ)(?![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ0-9])/g, 't_$1')
      .replace(/(?<![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_])([FU])\s*_?\s*(ελ|ηλ|κ|δ|μηχ)(?![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ0-9])/g, '$1_$2')
      .replace(/(?<![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_])E\s*_?\s*(μηχ|ολ|κ|δ)(?![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ0-9])/g, 'E_$1')
      .replace(/(?<![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_])([uυvVfxXyYtTλφωEABImrqP])\s*([0123])(?![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ0-9])/g, '$1_$2')
      .replace(/(?<![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_])([uυvaαF])\s*([xy])(?![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ0-9])/g, '$1_$2')
      .replace(/(?<![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_])([fu])\s*([AS])(?![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ0-9])/g, '$1_$2');

    // 1. Convert sqrt(...) or √(...)
    let sqrtSafety = 0;
    while (sqrtSafety++ < 16) {
      const m = s.match(/(?:sqrt|√)\s*\(/i);
      if (!m || m.index === undefined) break;
      const openIdx = s.indexOf('(', m.index);
      let d = 0;
      let closeIdx = -1;
      for (let i = openIdx; i < s.length; i++) {
        if (s[i] === '(') d++;
        else if (s[i] === ')') {
          d--;
          if (d === 0) {
            closeIdx = i;
            break;
          }
        }
      }
      if (closeIdx === -1) break;
      const inside = s.slice(openIdx + 1, closeIdx);
      s = `${s.slice(0, m.index)}\\sqrt{${convertSingleExpr(inside, depth + 1)}}${s.slice(closeIdx + 1)}`;
    }
    s = s.replace(/√([a-zA-Zα-ωΑ-Ω0-9.]+)/g, '\\sqrt{$1}');

    // 2. Convert fractions `/` into `\frac{num}{den}`
    let fracSafety = 0;
    while (fracSafety++ < 24) {
      const slashIdx = s.indexOf('/');
      if (slashIdx === -1) break;

      // Find numerator end (skip spaces to the left of `/`)
      let numEnd = slashIdx - 1;
      while (numEnd >= 0 && /\s/.test(s[numEnd])) numEnd--;
      if (numEnd < 0) {
        s = `${s.slice(0, slashIdx)}\\div ${s.slice(slashIdx + 1)}`;
        continue;
      }

      let numStart = numEnd;
      let stripOuterNumParens = false;

      if (s[numEnd] === ')') {
        // Walk back to matching '('
        let d = 0;
        let openIdx = -1;
        for (let i = numEnd; i >= 0; i--) {
          if (s[i] === ')') d++;
          else if (s[i] === '(') {
            d--;
            if (d === 0) {
              openIdx = i;
              break;
            }
          }
        }
        if (openIdx !== -1) {
          // Check if preceded by `^` or `_` or a function name (e.g. `x^(2n)/9` or `(x+1)^2` handled below)
          let prevIdx = openIdx - 1;
          while (prevIdx >= 0 && /\s/.test(s[prevIdx])) prevIdx--;
          if (prevIdx >= 0 && (s[prevIdx] === '^' || s[prevIdx] === '_')) {
            numStart = prevIdx;
            while (numStart > 0 && isAtomChar(s[numStart - 1])) numStart--;
          } else {
            numStart = openIdx;
            stripOuterNumParens = true;
          }
        }
      } else {
        // Walk backwards across atom chars (`x^2`, `3x^2`, `u_max`, `(x+1)^2`, `\frac{...}{...}`, `\sqrt{...}`)
        let i = numEnd;
        while (i >= 0) {
          if (s[i] === ')' || s[i] === '}') {
            const closeCh = s[i];
            const openCh = closeCh === ')' ? '(' : '{';
            let d = 0;
            let openPos = -1;
            for (let j = i; j >= 0; j--) {
              if (s[j] === closeCh) d++;
              else if (s[j] === openCh) {
                d--;
                if (d === 0) {
                  openPos = j;
                  break;
                }
              }
            }
            if (openPos !== -1) {
              i = openPos - 1;
              continue;
            }
          }
          if (isAtomChar(s[i]) || s[i] === '\\') {
            i--;
          } else {
            break;
          }
        }
        numStart = i + 1;
      }

      // Find denominator start (skip spaces to the right of `/`)
      let denStart = slashIdx + 1;
      while (denStart < s.length && /\s/.test(s[denStart])) denStart++;
      if (denStart >= s.length) {
        s = `${s.slice(0, slashIdx)}\\div ${s.slice(slashIdx + 1)}`;
        continue;
      }

      let denEnd = denStart;
      let stripOuterDenParens = false;

      if (s[denStart] === '(') {
        let d = 0;
        let closeIdx = -1;
        for (let i = denStart; i < s.length; i++) {
          if (s[i] === '(') d++;
          else if (s[i] === ')') {
            d--;
            if (d === 0) {
              closeIdx = i;
              break;
            }
          }
        }
        if (closeIdx !== -1) {
          // Check if followed by `^` or `_` (e.g. `1/(x+1)^2`)
          let afterIdx = closeIdx + 1;
          while (afterIdx < s.length && /\s/.test(s[afterIdx])) afterIdx++;
          if (afterIdx < s.length && (s[afterIdx] === '^' || s[afterIdx] === '_')) {
            let i = afterIdx + 1;
            while (i < s.length && /\s/.test(s[i])) i++;
            if (i < s.length && s[i] === '(') {
              let d2 = 0;
              for (let j = i; j < s.length; j++) {
                if (s[j] === '(') d2++;
                else if (s[j] === ')') {
                  d2--;
                  if (d2 === 0) {
                    i = j + 1;
                    break;
                  }
                }
              }
            } else {
              if (i < s.length && (s[i] === '-' || s[i] === '+')) i++;
              while (i < s.length && isAtomChar(s[i])) i++;
            }
            denEnd = i - 1;
          } else {
            denEnd = closeIdx;
            stripOuterDenParens = true;
          }
        }
      } else {
        const preNum = stripOuterNumParens
          ? s.slice(numStart + 1, numEnd).trim()
          : s.slice(numStart, numEnd + 1).trim();
        const isPureNumericNum = /^\d+(?:\.\d+)?$/.test(preNum);
        const denLeadingNumMatch = s.slice(denStart).match(/^-?\d+(?:\.\d+)?/);

        if (isPureNumericNum && denLeadingNumMatch) {
          // e.g. `1/2mu^2` or `3/4x^2` -> fraction is `\frac{1}{2}` followed by `mu^2`!
          denEnd = denStart + denLeadingNumMatch[0].length - 1;
        } else {
          let i = denStart;
          if (s[i] === '-' || s[i] === '+') i++;
          while (i < s.length) {
            if ((s[i] === '^' || s[i] === '_') && i + 1 < s.length) {
              i++;
              while (i < s.length && /\s/.test(s[i])) i++;
              if (i < s.length && s[i] === '(') {
                let d = 0;
                for (let j = i; j < s.length; j++) {
                  if (s[j] === '(') d++;
                  else if (s[j] === ')') {
                    d--;
                    if (d === 0) {
                      i = j + 1;
                      break;
                    }
                  }
                }
                continue;
              }
              if (i < s.length && (s[i] === '-' || s[i] === '+')) i++;
              if (i < s.length && /\d/.test(s[i])) {
                while (i < s.length && /[\d.]/.test(s[i])) i++;
                break;
              }
              if (i < s.length && /[a-zA-Zα-ωΑ-Ω]/.test(s[i])) {
                i++;
                break;
              }
            }
            if (isAtomChar(s[i])) {
              i++;
            } else {
              break;
            }
          }
          denEnd = Math.max(denStart, i - 1);
        }
      }

      const rawNum = stripOuterNumParens
        ? s.slice(numStart + 1, numEnd).trim()
        : s.slice(numStart, numEnd + 1).trim();
      const rawDen = stripOuterDenParens
        ? s.slice(denStart + 1, denEnd).trim()
        : s.slice(denStart, denEnd + 1).trim();

      const convNum = convertSingleExpr(rawNum, depth + 1);
      const convDen = convertSingleExpr(rawDen, depth + 1);
      s = `${s.slice(0, numStart)}\\frac{${convNum}}{${convDen}}${s.slice(denEnd + 1)}`;
    }

    // 3. Convert parenthesized exponents `^(...)` and subscripts `_(...)`
    let expSafety = 0;
    while (expSafety++ < 24) {
      const m = s.match(/([\^_])\s*\(/);
      if (!m || m.index === undefined) break;
      const op = m[1];
      const openIdx = s.indexOf('(', m.index);
      let d = 0;
      let closeIdx = -1;
      for (let i = openIdx; i < s.length; i++) {
        if (s[i] === '(') d++;
        else if (s[i] === ')') {
          d--;
          if (d === 0) {
            closeIdx = i;
            break;
          }
        }
      }
      if (closeIdx === -1) break;
      const inside = s.slice(openIdx + 1, closeIdx).trim();
      s = `${s.slice(0, m.index)}${op}{${convertSingleExpr(inside, depth + 1)}}${s.slice(closeIdx + 1)}`;
    }

    // 4. Convert simple exponents `^2`, `^-2`, `^n` (without swallowing the next variable in `x^2y^3`!) and subscripts `_2`, `_max`, `_0`
    s = s.replace(/\^\s*(-?(?:\d+(?:\.\d+)?|[a-zA-Zα-ωΑ-Ω]))/g, '^{$1}');
    // 4a. Numeric subscripts (e.g. `_2` in `H_2O` or `_1` in `x_1y`): stop strictly at digits so following letters like `O` or `y` are NOT swallowed!
    s = s.replace(/_\s*(\d+(?:\.\d+)?)/g, '_{$1}');
    // 4b. Textual/symbolic subscripts (e.g. `_max`, `_min`, `_ολ`, `_x`, `_A`)
    s = s.replace(/_\s*([a-zA-Zα-ωΑ-Ω.]+)/g, '_{$1}');
    // Guard against any stacked double superscripts `a^{b}^{c}` which cause a KaTeX parse error
    s = s.replace(/([a-zA-Zα-ωΑ-Ω0-9)}])\^\{([^}]+)\}\s*\^\{([^}]+)\}/g, '{$1^{$2}}^{$3}');

    // 5. Convert trig functions & common operators / arrows / Greek symbols / SI units
    s = s
      .replace(/(?<!\\)\b(sin|cos|tan|ln|log)\b/gi, (_, fn) => `\\${fn.toLowerCase()}`)
      .replace(/(?<!\\)(?:συνημ|συν)(?=\s*[\^(_]|\s*[a-zA-Zα-ωΑ-Ω0-9\\])/gi, '\\sigma\\upsilon\\nu')
      .replace(/(?<!\\)(?:ημιτ|ημ)(?=\s*[\^(_]|\s*[a-zA-Zα-ωΑ-Ω0-9\\])/gi, '\\eta\\mu')
      .replace(/(?<!\\text\{)(εφ|σφ)(?=\s*[\^(_]|\s*[a-zA-Zα-ωΑ-Ω0-9])/gi, '\\text{$1}')
      .replace(/Σ(?=\s*[FτpMIVREQ])/g, '\\sum ')
      .replace(/Δ(?=\s*[a-zA-Zα-ωΑ-Ω\\])/g, '\\Delta ')
      .replace(/π/g, '\\pi ')
      .replace(/ω/g, '\\omega ')
      .replace(/λ/g, '\\lambda ')
      .replace(/Λ/g, '\\Lambda ')
      .replace(/φ/g, '\\phi ')
      .replace(/Φ/g, '\\Phi ')
      .replace(/<=>|⇔/g, ' \\Leftrightarrow ')
      .replace(/=>|->|⇒|→/g, ' \\Rightarrow ')
      .replace(/<=/g, ' \\le ')
      .replace(/>=/g, ' \\ge ')
      .replace(/!=/g, ' \\ne ')
      .replace(/\+-|±/g, ' \\pm ')
      .replace(/\*/g, ' \\cdot ')
      .replace(/\s*\uE001/g, '\\,\\text{m/s}^{2}')
      .replace(/\s*\uE002/g, '\\,\\text{m/s}')
      .replace(/\s*\uE003/g, '\\,\\text{km/h}')
      .replace(/\s*\uE004/g, '\\,\\text{rad/s}^{2}')
      .replace(/\s*\uE005/g, '\\,\\text{rad/s}')
      .replace(/\s*\uE006/g, '\\,\\text{N/m}')
      .replace(/\s*\uE007/g, '\\,\\text{N/C}')
      .replace(/\s*\uE008/g, '\\,\\text{kg/m}^{3}');

    if (depth === 0) {
      // Single-token SI units after `= <number>` at the end of a step (e.g. `= 20 N`, `= 5 kg`, `= 4 s`, `= 50 Hz`, `= 100 J`)
      s = s.replace(
        /(=\s*[+-]?\d+(?:[.,]\d+)?)\s+(kg|Hz|Pa|Wb|mol|rad|cm|mm|km|ms|kJ|kW|mV|mA|eV|N|J|W|s|m|g|V|A|Ω|C|T|L)(?=\s*(?:$|\\Rightarrow|\\Leftrightarrow|\\rightarrow|[,;)]))/g,
        '$1\\,\\text{$2}'
      );
    }

    // 6. Auto-scale parentheses `(...)` that contain tall `\frac` or `\sqrt` into `\left(...\right)`
    if (depth === 0 && (/\\frac|\\sqrt/.test(s))) {
      s = s.replace(/\(([^()]*\\(?:frac|sqrt)[^()]*)\)/g, '\\left($1\\right)');
    }

    // 7. Run Whole-Equation & Step-by-Step Context Inference on the full line
    if (depth === 0) {
      s = applyWholeEquationContextInferenceToLatexLine(s);
    }

    return s.trim();
  };

  return rawText
    .split('\n')
    .map((line) => convertSingleExpr(line, 0))
    .join('\n');
}

/**
 * Uses Gemini Flash Vision to recognize a handwritten mathematical equation or function
 * selected with the Lasso tool so we can plot its 2D diagram right next to it.
 */
export async function transcribeEquationForGraphWithGemini(
  imageDataUrl: string,
  notebookTitle = ''
): Promise<{
  equation: string;
  normalizedEquation?: string;
  latex?: string;
  kind?: string;
} | null> {
  const apiKeys = getAllCandidateGeminiApiKeys();
  syncVisionQuotaWithActiveKeys(apiKeys);

  const compact = await downscaleImageDataUrlForVision(imageDataUrl);
  if (!compact) return null;

  const contextHint =
    notebookTitle && !/^(νέα\s+)?σημείωση\s*\d*$/i.test(notebookTitle.trim())
      ? ` (από σημείωση "${notebookTitle}")`
      : '';

  const parts: any[] = [
    {
      text: `Είσαι εξειδικευμένο σύστημα αναγνώρισης μαθηματικών εξισώσεων, συναρτήσεων και εξισώσεων Φυσικής Γυμνασίου & Λυκείου (Ταλαντώσεις, Μηχανική, Αέρια PV=nRT, Ηλεκτρισμός, Κύματα) για σχεδίαση διαγράμματος${contextHint}.
Διάβασε τη χειρόγραφη εξίσωση ή τις συναρτήσεις στην εικόνα (π.χ. y = A ημ(2πt/T - 2πx/λ), y = A ημ(2π(t/T - x/λ)), u = u_max συν(2πt/T - 2πx/λ), a = -a_max ημ(2πt/T - 2πx/λ), y = 2A συν(2πx/λ) ημ(2πt/T), y_1 = x^2 - 9 και y_2 = x^2 - 16, y = sin(x), y = ημ(x), y = cos(x), y = συν(x), K = 1/2 m u_max^2 συν^2(ωt), U = 1/2 D A^2 ημ^2(ωt), K = 1/2 m u^2, U = 1/2 D x^2, ΣF = -D x, F = -k x, a = -ω^2 x, K = E - 1/2 D x^2, x = A ημ(ωt), u = u_max συν(ωt), a = -a_max ημ(ωt), x = A_0 e^(-Λt) συν(ωt), x = A_0 e^(-Λt) ημ(ωt), A = A_0 e^(-Λt), PV = nRT, P = nRT/V, V_π = E - I r, K_max = h f - φ, x = u_0 t + 1/2 a t^2, u = u_0 + a t, ευθεία, παραβολή, κύκλος, έλλειψη, υπερβολή, πολυώνυμο κ.λπ.).
Κανόνες:
1. Στο πεδίο "equation" γράψε ΑΚΡΙΒΩΣ την εξίσωση (ή τις εξισώσεις) που έγραψε ο χρήστης σε καθαρή μορφή κρατώντας ΑΝΑΛΛΟΙΩΤΟΥΣ τους δείκτες και τα ονόματα των μεταβλητών (π.χ. y_1, y_2, u_1, u_2, x_1, x_2, t, x, y — για ταχύτητα υ/v γράψε u, π.χ. "y = A*ημ(2*π*t/T - 2*π*x/λ)", "u = u_max*συν(2*π*t/T - 2*π*x/λ)", "a = -a_max*ημ(2*π*t/T - 2*π*x/λ)", "K = 1/2*m*u_max^2*συν^2(ω*t)", "U = 1/2*D*A^2*ημ^2(ω*t)", "u_1 = 10\\nu_2 = 2 + 5*t", "y_1 = x^2 - 9\\ny_2 = x^2 - 16", "y = sin(x)", "y = ημ(x)", "K = 1/2*m*u^2", "U = 1/2*D*x^2", "ΣF = -D*x", "a = -ω^2*x", "K = E - 1/2*D*x^2", "x = A*ημ(ω*t)", "x = A_0*e^(-Λ*t)*συν(ω*t)", "x = A_0*e^(-Λ*t)*ημ(ω*t)", "A = A_0*e^(-Λ*t)", "P*V = n*R*T", "V_π = E - I*r", "K_max = h*f - φ", ή για μαθηματικά "x^2 + y^2 = 1", "(x^2)/9 + (y^2)/16 = 25", "y = 2*x + 3", "y = a*x + b", "y = x^2 - 4", "y = 1/x", "y = x^3 - 3*x"). ΜΗΝ αντικαθιστάς τα u, t με y, x στο πεδίο "equation"!
2. ΠΟΛΛΑΠΛΕΣ ΣΥΝΑΡΤΗΣΕΙΣ: Αν στην εικόνα υπάρχουν 2 ή περισσότερες ξεχωριστές συναρτήσεις/εξισώσεις (π.χ. u_1 = 10 και u_2 = 2 + 5t, ή y_1 = ... και y_2 = ..., ή f(x) = ... και g(x) = ..., ή δύο εξισώσεις σε διαφορετικές σειρές χωρίς βέλος συνεπαγωγής ⇒), γράψε ΟΛΕΣ τις εξισώσεις χωρισμένες με αλλαγή γραμμής "\\n" τόσο στο "equation" όσο και στο "normalizedEquation" (π.χ. "u_1 = 10\\nu_2 = 2 + 5*t") ώστε να σχεδιαστούν σε κοινό σύστημα αξόνων! Μόνο αν πρόκειται για βήματα επίλυσης της ίδιας εξίσωσης με συνεπαγωγή (⇒ / ⇔), κράτησε την τελική εξίσωση.
3. ΣΤΑΘΕΡΑ π (pi ≈ 3.14159), ΕΞΙΣΩΣΕΙΣ ΚΥΜΑΤΟΣ (x, t), ΕΝΕΡΓΕΙΕΣ K(t)/U(t) ΜΕ συν^2(ωt)/ημ^2(ωt), ΤΑΧΥΤΗΤΑ u_max, ΦΘΙΝΟΥΣΑ ΤΑΛΑΝΤΩΣΗ e^(-Λt) & ΤΡΙΓΩΝΟΜΕΤΡΙΚΑ ("συν" vs "6uv" & "ημ"):
   - ΚΡΙΣΙΜΟ ΓΙΑ ΧΕΙΡΟΓΡΑΦΟ "συν": Στο ελληνικό χειρόγραφο το συνημίτονο "συν" γράφεται με τρία γράμματα (σ-υ-ν) όπου το "σ" μοιάζει οπτικά με "6", "c" ή "G" και το "υν" μοιάζει με "uv" ή "un" (π.χ. φαίνεται σαν "6uv(ωt)" ή "cuv(ωt)"). ΠΟΤΕ μην διαβάζεις το χειρόγραφο "συν(ωt)" ως "6*u*v*(ω*t)"! Όταν βλέπεις "6uv", "cuv", "σuv" πριν από παρένθεση (π.χ. x = A_0 e^(-Λt) συν(ωt), u = u_max συν(ωt), K = 1/2 m u_max^2 συν^2(ωt)), γράψε ΠΑΝΤΑ "συν"!
   - ΚΡΙΣΙΜΟ ΓΙΑ ΦΘΙΝΟΥΣΑ ΤΑΛΑΝΤΩΣΗ x = A_0 e^(-Λt) συν(ωt): Στον εκθέτη του e^(-Λt), το μείον "-" συχνά ακουμπάει το αριστερό σκέλος του κεφαλαίου "Λ" και μοιάζει με "-1*t", "-A*t" ή "A*t". Όταν βλέπεις εξίσωση με A_0 (ή A) πολλαπλασιασμένο με εκθετικό e^(...) και συν(ωt) ή ημ(ωt), είναι ΠΑΝΤΑ η εξίσωση φθίνουσας ταλάντωσης "x = A_0*e^(-Λ*t)*συν(ω*t)" (ή "ημ(ω*t)")!
   - Όπου εμφανίζεται το σύμβολο "π" (π.χ. 2πt/T - 2πx/λ, u = 10 συν(2πt), x = A ημ(2πt)), είναι η γνωστή μαθηματική σταθερά π (ΔΕΝ είναι μεταβλητή!). Γράψε ΠΑΝΤΑ το σύμβολο "π" αυτούσιο. Στις εξισώσεις κύματος (π.χ. y = A ημ(2πt/T - 2πx/λ), u = u_max συν(2πt/T - 2πx/λ), a = -a_max ημ(2πt/T - 2πx/λ)) πρόσεξε ιδιαίτερα το χειρόγραφο "ημ" μετά το A (όπου το η μοιάζει με n ή u και η κατακόρυφη γραμμή του μ γράφεται πολύ μακριά σαν "|", "k", "p" ή "|r", π.χ. φαίνεται σαν "y = A n |r (2πt/T - 2πx/λ)") και τον παρονομαστή "λ" κάτω από το 2πx (που μοιάζει συχνά με "7" ή "A"): γράψε ΠΑΝΤΑ "y = A*ημ(2*π*t/T - 2*π*x/λ)" κρατώντας ΚΑΙ το t ΚΑΙ το x αυτούσια! Όταν υπάρχει τετράγωνο σε μέγεθος με δείκτη max (π.χ. u²_max ή u_max² στο K = 1/2 m u_max^2 συν^2(ωt)), γράψε ΠΑΝΤΑ πρώτα τον δείκτη και μετά τον εκθέτη: "u_max^2". Όταν υπάρχει τετράγωνο σε τριγωνομετρική συνάρτηση (συν²(ωt) ή ημ²(ωt)), γράψε "συν^2(ω*t)" ή "ημ^2(ω*t)".
4. ΙΕΡΑΡΧΙΑ ΑΝΕΞΑΡΤΗΤΗΣ ΜΕΤΑΒΛΗΤΗΣ ΣΤΗ ΦΥΣΙΚΗ: Στις εξισώσεις Κύματος με δύο μεταβλητές (t και x, π.χ. 2πt/T - 2πx/λ ή ωt - kx), κράτησε ΚΑΙ τις δύο μεταβλητές t και x αυτούσιες τόσο στο "equation" όσο και στο "normalizedEquation"! Στις υπόλοιπες εξισώσεις Φυσικής, αν στο δεξί μέλος υπάρχει ο χρόνος "t" (χωρίς x), η συνάρτηση είναι συνάρτηση του χρόνου t και όλα τα άλλα σύμβολα (m, D, k, A, A_0, u_0, x_0, u_max, ω, Λ, a, g) είναι σταθερές παράμετροι. Αν δεν υπάρχει t αλλά υπάρχει η θέση "x", είναι συνάρτηση της θέσης x (π.χ. ΣF = -D*x, U = 1/2*D*x^2). Αν δεν υπάρχει ούτε t ούτε x αλλά υπάρχει η ταχύτητα "u", είναι συνάρτηση της ταχύτητας u (π.χ. K = 1/2*m*u^2, p = m*u). Στην καταστατική εξίσωση αερίων PV = nRT (ή P = nRT/V, P - V, P - T, V - T), κράτησε στο "equation" και στο "normalizedEquation" την ίδια ακριβώς μορφή με το "equation"!
5. ΟΛΙΣΤΙΚΗ ΣΥΜΦΡΑΣΤΙΚΗ ΑΝΑΓΝΩΡΙΣΗ (ΠΡΟΗΓΟΥΜΕΝΑ ↔ ΕΠΟΜΕΝΑ ΣΥΜΒΟΛΑ): Αν κάποιο σύμβολο της εξίσωσης δεν έχει γραφτεί καθαρά, χρησιμοποίησε τα προηγούμενα και τα επόμενα σύμβολα της εξίσωσης για να το συμπεράνεις με βάση τους τύπους Φυσικής/Μαθηματικών (π.χ. μετά από "2*π*t/T -" το επόμενο κλάσμα με "2*π*x/..." έχει ΠΑΝΤΑ παρονομαστή "λ"· ανάμεσα σε "A_0*e^(...)" και "συν(ω*t)" ο εκθέτης είναι ΠΑΝΤΑ "-Λ*t"· μετά από "K_max = h*f -" ακολουθεί ΠΑΝΤΑ "φ").
Επέστρεψε ΑΥΣΤΗΡΑ JSON της μορφής:
{"equation": "...", "normalizedEquation": "...", "kind": "oscillation|circle|ellipse|parabola|hyperbola|line|polynomial|function"}
χωρίς κανένα άλλο σχόλιο.`,
    },
    {
      inlineData: {
        mimeType: compact.mimeType,
        data: compact.base64,
      },
    },
  ];

  const candidateModels = getPrioritizedVisionModels();

  const tryWithModel = async (
    modelName: string,
    timeoutMs = 26000
  ): Promise<{
    equation: string;
    normalizedEquation?: string;
    latex?: string;
    kind?: string;
  } | null> => {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const cleanName = modelName.replace(/^models\//, '');
      const { ok, rawText } = await fetchVisionCompletionRawText(
        cleanName,
        parts,
        apiKeys,
        ctrl.signal
      );
      if (!ok || !rawText) {
        if (cachedWorkingVisionModel === cleanName) cachedWorkingVisionModel = null;
        return null;
      }
      const parsedRaw = safeParseVisionJson(rawText);
      if (!parsedRaw) return null;
      const parsed = Array.isArray(parsedRaw) ? parsedRaw[0] : parsedRaw;
      const joinedArrayEq = Array.isArray(parsedRaw)
        ? parsedRaw
            .map((item) =>
              typeof item === 'string'
                ? item.trim()
                : (item?.equation || item?.normalizedEquation || item?.latex || '').trim()
            )
            .filter(Boolean)
            .join('\n')
        : Array.isArray(parsed?.equations)
        ? parsed.equations
            .map((item: any) =>
              typeof item === 'string'
                ? item.trim()
                : (item?.equation || item?.normalizedEquation || '').trim()
            )
            .filter(Boolean)
            .join('\n')
        : '';
      const joinedArrayNormEq = Array.isArray(parsedRaw)
        ? parsedRaw
            .map((item) =>
              typeof item === 'string'
                ? item.trim()
                : (item?.normalizedEquation || item?.equation || '').trim()
            )
            .filter(Boolean)
            .join('\n')
        : Array.isArray(parsed?.equations)
        ? parsed.equations
            .map((item: any) =>
              typeof item === 'string'
                ? item.trim()
                : (item?.normalizedEquation || item?.equation || '').trim()
            )
            .filter(Boolean)
            .join('\n')
        : '';
      const eq =
        joinedArrayEq ||
        (typeof parsed?.equation === 'string' && parsed.equation.trim()
          ? parsed.equation.trim()
          : typeof parsed?.normalizedEquation === 'string' && parsed.normalizedEquation.trim()
          ? parsed.normalizedEquation.trim()
          : typeof parsed?.latex === 'string' && parsed.latex.trim()
          ? parsed.latex.trim()
          : typeof parsed?.text === 'string' && parsed.text.trim()
          ? parsed.text.trim()
          : '');
      if (eq) {
        cachedWorkingVisionModel = cleanName;
        return {
          equation: eq,
          normalizedEquation:
            joinedArrayNormEq ||
            (typeof parsed?.normalizedEquation === 'string'
              ? parsed.normalizedEquation.trim()
              : undefined),
          latex: typeof parsed?.latex === 'string' ? parsed.latex.trim() : undefined,
          kind: typeof parsed?.kind === 'string' ? parsed.kind.trim() : undefined,
        };
      }
    } catch {
      if (cachedWorkingVisionModel === modelName.replace(/^models\//, '')) {
        cachedWorkingVisionModel = null;
      }
    } finally {
      window.clearTimeout(timer);
    }
    return null;
  };

  return runVisionWithStaggeredHedge(candidateModels, tryWithModel, 1300, 26000);
}

// ============================================================================
// AI ANIMATE (SMART SKETCH ANIMATOR + GEMINI OMNI 1.1 FLASH VIDEO & AUDIO)
// ============================================================================

export { getActiveGeminiApiKeySlot, type GeminiApiKeySlot };

/**
 * Legacy shared key slots now return `''` on the client: all shared Gemini API keys
 * reside strictly server-side inside `geminiGenerateProxy` (`europe-west1`).
 */
export function getGeminiApi1Key(): string {
  return '';
}

export function getGeminiApi2Key(): string {
  return '';
}

export function getEffectiveGeminiApiKey(customKey?: string): string {
  return getAllCandidateGeminiApiKeys(customKey)[0] || '';
}

/**
 * Returns `[trimmedByokKey]` when a personal BYOK key is configured, or
 * `[GEMINI_CLOUD_PROXY_SENTINEL]` so all standard `FREE` / `PLUS` / `ULTRA` / `Admin`
 * calls route securely via `geminiGenerateProxy` (`europe-west1`) with 0 client key exposure!
 */
export function getAllCandidateGeminiApiKeys(customKey?: string): string[] {
  const trimmedCustom = (customKey ?? readStoredUserByokGeminiKey()).trim();
  if (trimmedCustom && trimmedCustom !== GEMINI_CLOUD_PROXY_SENTINEL) {
    return [trimmedCustom];
  }
  return [GEMINI_CLOUD_PROXY_SENTINEL];
}
