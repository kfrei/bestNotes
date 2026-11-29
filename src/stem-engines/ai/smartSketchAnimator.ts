import type {
  SmartSketchAnimationSpec,
  SmartSketchEffectRegion,
  SmartSketchSoundscape,
} from "../../types/note";
import {
  safeParseVisionJson,
  getEffectiveGeminiApiKey,
  getAllCandidateGeminiApiKeys,
} from "../../utils/geometryAndAlgorithms";
import {
  beginLogicalGeminiOperation,
  callGeminiViaCloudProxy,
  GEMINI_CLOUD_PROXY_SENTINEL,
} from "../../services/ai/geminiClientProxy";

/**
 * Ensures an image data URL has an opaque paper-white background before sending to
 * Gemini Vision or Gemini Omni 1.1 Flash so transparent PNGs don't appear on black.
 */
async function flattenImageOnPaperForAi(
  imageDataUrl: string,
  maxDim = 1280
): Promise<{ base64: string; mimeType: string; width: number; height: number } | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const nw = img.naturalWidth || img.width || 800;
      const nh = img.naturalHeight || img.height || 600;
      const scale = Math.min(1, maxDim / Math.max(nw, nh, 1));
      const w = Math.max(64, Math.round(nw * scale));
      const h = Math.max(64, Math.round(nh * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(null);
        return;
      }
      ctx.fillStyle = '#fdfcf7';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      const outUrl = canvas.toDataURL('image/jpeg', 0.92);
      const base64 = outUrl.split(',')[1] || '';
      resolve({ base64, mimeType: 'image/jpeg', width: w, height: h });
    };
    img.onerror = () => resolve(null);
    img.src = imageDataUrl;
  });
}

/**
 * Analyzes an illustration/diagram using Gemini Vision to produce:
 * 1) Localized hand-drawn pen-and-ink animated regions (`effects`) + Web Audio `soundscape`
 * 2) A tailored English director prompt (`omniPrompt`) for Gemini Omni 1.1 Flash (`gemini-omni-1.1-flash`)
 *    that preserves the exact artistic style of the user's image.
 */
export async function analyzeImageForSmartSketchAnimation(
  imageDataUrl: string,
  customApiKey?: string,
  userHint?: string
): Promise<SmartSketchAnimationSpec | null> {
  const apiKeys = getAllCandidateGeminiApiKeys(customApiKey);
  if (apiKeys.length === 0) return null;

  const flat = await flattenImageOnPaperForAi(imageDataUrl, 1024);
  if (!flat) return null;

  const hintClause = userHint?.trim()
    ? `\nUSER HINT / PRIMARY ACTION REQUESTED: "${userHint.trim()}". Prioritize animating this exact action!`
    : '';

  const prompt = `Analyze this educational illustration / sketch / character drawing / diagram carefully so we can bring it to life with expressive, realistic animation of its actual drawn parts in its EXACT pen-and-ink / sketch style, plus matching sound effects.${hintClause}

Return STRICTLY a valid JSON object matching this exact schema (no markdown fences, no commentary):
{
  "sceneTitle": "Short Greek title of what the image depicts (e.g. 'Η Αναπνοή των Ψαριών', 'Το Αγόρι και το Μήλο', 'Ο Κύκλος του Νερού', 'Κίνηση σε Κεκλιμένο')",
  "omniPrompt": "<FIRST_FRAME> In a single unbroken continuous shot with no scene cuts, animate this exact illustration while strictly keeping its exact hand-drawn pen-and-ink / sketch art style, line weight, and background. Describe the specific physical actions or natural elements in this image moving naturally. Keep everything else the same. Sound design: describe natural sound effects matching the action. No dialogue.",
  "soundscape": {
    "rain": 0.0 to 1.0,
    "river": 0.0 to 1.0,
    "waves": 0.0 to 1.0,
    "wind": 0.0 to 1.0,
    "crunch": 0.0 to 1.0,
    "whoosh": 0.0 to 1.0
  },
  "effects": [
    {
      "id": "unique-id-1",
      "type": "bite_chew" | "fish_swim" | "bubbles" | "limb_motion" | "pulse_breathe" | "spin_wheel" | "sliding_body" | "projectile_ball" | "rain" | "evaporation" | "water_flow" | "waves" | "sun_rays" | "cloud_drift" | "flow_arrow" | "sparkles",
      "label": "Short Greek label (e.g. 'Κίνηση Ψαριού & Πτερυγίων', 'Παλμός Βραγχιών', 'Φυσαλίδες Νερού', 'Δάγκωμα & Μάσημα', 'Κίνηση Χεριού & Μήλου', 'Βροχόπτωση')",
      "box": [ymin, xmin, ymax, xmax],
      "bodyBox": [ymin, xmin, ymax, xmax],
      "pathPoints": [[x0, y0], [x1, y1], ...],
      "bodyShape": "box" | "ball" | "cart",
      "angleDeg": number,
      "color": "#1e293b",
      "intensity": 0.5 to 1.3
    }
  ]
}

IMPORTANT RULES FOR "effects":
1. Coordinates [ymin, xmin, ymax, xmax] and [x, y] MUST be integers from 0 to 1000 (where [0,0] is top-left and [1000,1000] is bottom-right of THIS exact image; note that "box" and "bodyBox" are [ymin, xmin, ymax, xmax], whereas "pathPoints" items are [x, y] where x is horizontal 0..1000 and y is vertical 0..1000).
2. NEVER USE FAKE/UNRELATED WEATHER EFFECTS ON CHARACTER OR ACTION DRAWINGS:
   - Never put "sun_rays" on someone's hair! Never put "sparkles" when there is a real physical action like biting, chewing, fish swimming, bubbles rising, moving a hand, nodding a head, or throwing!
3. Detect the true physical actions or animated zones visible in the drawing:
   A) HUMAN / CHARACTER / ANIMAL / FISH ACTIONS & BIOLOGICAL MOTIONS:
      - "bite_chew": MUST be used whenever a person, child, or animal is biting, chewing, or eating food (e.g. a boy biting a green apple)!
        * Set "box": [ymin, xmin, ymax, xmax] tightly around the mouth, lower jaw/chin, teeth, and the bite contact point on the apple/food.
        * Set "label": "Δάγκωμα & Μάσημα", "color": "#65a30d" (or food color), and "soundscape": { "crunch": 0.95 }.
        * ALSO combine "bite_chew" with 2 or 3 companion "limb_motion" zones (hand holding food, head nodding, flying leaf/crumb).
      - "fish_swim": MUST be used whenever there is a fish or aquatic animal!
        * Set "box": [ymin, xmin, ymax, xmax] around the fish's body & fins ("label": "Κίνηση Ψαριού & Πτερυγίων").
        * Also add a "pulse_breathe" zone on its gills ("label": "Παλμός Βραγχιών"), a "limb_motion" zone on its mouth or seaweed ("label": "Κίνηση Στόματος" / "Κίνηση Φυκιών"), "flow_arrow" on any water arrows, and "bubbles" on any drawn water bubbles ("label": "Φυσαλίδες Νερού")!
      - "bubbles": Use for rising air/water bubbles in underwater, chemistry, or boiling scenes!
      - "limb_motion": Use for any articulated body part or object that rocks, waves, presses, nods, swings, or flutters in place (e.g. hand, arm, leg, head, fin, seaweed, flying leaf, pendulum, tree branch, bird wing).
      - "pulse_breathe": Use for gills (βράγχια), breathing chest/torso, beating heart, lungs, stomach, or pulsing object.
      - "spin_wheel": Use for wheels, gears, pulleys (τροχαλίες), fans, or rotating objects.
   B) PHYSICS & MECHANICS TRAJECTORIES (Κιβώτιο σε ευθεία/κεκλιμένο ή Μπαλάκι σε παραβολική/καμπύλη τροχιά):
      - "sliding_body": Use whenever there is a box/block/crate/cart/mass on a horizontal line or inclined plane.
        * Set "box": [0, 0, 1000, 1000], "bodyBox": [ymin, xmin, ymax, xmax] tightly around the body at start, "bodyShape": "box", and "pathPoints": [[xStart, yStart], [xEnd, yEnd]] parallel to the surface. Set "soundscape": { "whoosh": 0.7 }.
      - "projectile_ball": Use whenever there is a ball/sphere at the start of or along a parabolic/curved trajectory.
        * Set "box": [0, 0, 1000, 1000], "bodyBox": [ymin, xmin, ymax, xmax] around the ball at start, "bodyShape": "ball", and "pathPoints" with 5 to 7 [x, y] points along the parabolic curve. Set "soundscape": { "whoosh": 0.8 }.
   C) NATURE & SCIENCE DIAGRAMS:
      - "rain": tightly around drawn rain lines (angleDeg = 105 or 90).
      - "evaporation": tightly around drawn wavy upward evaporation arrows (angleDeg = -90).
      - "water_flow": tightly around drawn river, stream, and waterfall.
      - "waves": tightly inside drawn sea/lake water lines ONLY.
      - "sun_rays": ONLY when an actual astronomical Sun disk with rays is drawn in the sky!
      - "flow_arrow": tightly over drawn directional arrows.`;

  const parts: any[] = [
    { text: prompt },
    {
      inlineData: {
        mimeType: flat.mimeType,
        data: flat.base64,
      },
    },
  ];

  // Pure Gemini chain: fast high-RPD Flash Lite + Gemini 4 Hydrogen & 3.8/3.6 Flash fallbacks
  const candidateModels = [
    'gemini-4-hydrogen',
    'gemini-3.8-flash',
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
    'gemini-3.6-flash',
    'gemini-3-flash-preview',
  ];

  const opId = beginLogicalGeminiOperation('smart-animate');
  for (const key of apiKeys) {
    for (const modelName of candidateModels) {
      const ctrl = new AbortController();
      const timer = window.setTimeout(() => ctrl.abort(), 18000);
      try {
        let rawText = '';
        if (key === GEMINI_CLOUD_PROXY_SENTINEL) {
          const proxyRes = await callGeminiViaCloudProxy({
            model: modelName,
            feature: 'smart-animate',
            operationId: opId,
            contents: [{ parts }],
            generationConfig: {
              temperature: 0.2,
              responseMimeType: 'application/json',
            },
          });
          window.clearTimeout(timer);
          if (!proxyRes.ok || !proxyRes.rawText) continue;
          rawText = proxyRes.rawText;
        } else {
          const res = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(key)}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              signal: ctrl.signal,
              body: JSON.stringify({
                contents: [{ parts }],
                generationConfig: {
                  temperature: 0.2,
                  responseMimeType: 'application/json',
                },
              }),
            }
          );
          window.clearTimeout(timer);
          if (!res.ok) continue;
          const data = await res.json();
          const candidateParts: any[] = data?.candidates?.[0]?.content?.parts || [];
          for (const p of candidateParts) {
            if (typeof p?.text === 'string' && p.text.includes('{')) {
              rawText = p.text;
            }
          }
          if (!rawText) rawText = candidateParts[0]?.text || '';
        }
        if (!rawText) continue;
        const parsed = safeParseVisionJson(rawText);
        if (parsed && Array.isArray(parsed.effects) && parsed.effects.length > 0) {
          const effects: SmartSketchEffectRegion[] = parsed.effects
            .map((ef: any, idx: number) => {
              const rawBox = Array.isArray(ef?.box) && ef.box.length === 4 ? ef.box : [0, 0, 1000, 1000];
              const ymin = Math.max(0, Math.min(990, Number(rawBox[0]) || 0));
              const xmin = Math.max(0, Math.min(990, Number(rawBox[1]) || 0));
              const ymax = Math.max(ymin + 20, Math.min(1000, Number(rawBox[2]) || 1000));
              const xmax = Math.max(xmin + 20, Math.min(1000, Number(rawBox[3]) || 1000));

              let bodyBox: [number, number, number, number] | undefined;
              if (Array.isArray(ef?.bodyBox) && ef.bodyBox.length === 4) {
                const by0 = Math.max(0, Math.min(990, Number(ef.bodyBox[0]) || 0));
                const bx0 = Math.max(0, Math.min(990, Number(ef.bodyBox[1]) || 0));
                const by1 = Math.max(by0 + 10, Math.min(1000, Number(ef.bodyBox[2]) || by0 + 80));
                const bx1 = Math.max(bx0 + 10, Math.min(1000, Number(ef.bodyBox[3]) || bx0 + 80));
                bodyBox = [by0, bx0, by1, bx1];
              }

              let pathPoints: [number, number][] | undefined;
              if (Array.isArray(ef?.pathPoints) && ef.pathPoints.length >= 2) {
                pathPoints = ef.pathPoints
                  .filter((pt: any) => Array.isArray(pt) && pt.length >= 2)
                  .map(
                    (pt: any) =>
                      [
                        Math.max(0, Math.min(1000, Number(pt[0]) || 0)),
                        Math.max(0, Math.min(1000, Number(pt[1]) || 0)),
                      ] as [number, number]
                  );
              }

              const lbl = String(ef?.label || ef?.type || `Κίνηση ${idx + 1}`);
              let effType = ef?.type || 'sparkles';
              if (
                effType === 'sparkles' &&
                /φυσαλ|φσαλ|bubble/i.test(lbl)
              ) {
                effType = 'bubbles';
              }

              return {
                id: String(ef?.id || `ef-${idx}`),
                type: effType,
                label: lbl,
                box: [ymin, xmin, ymax, xmax] as [number, number, number, number],
                bodyBox,
                pathPoints,
                bodyShape:
                  ef?.bodyShape === 'ball' || ef?.bodyShape === 'cart' || ef?.bodyShape === 'box'
                    ? ef.bodyShape
                    : undefined,
                angleDeg: typeof ef?.angleDeg === 'number' ? ef.angleDeg : 90,
                color: typeof ef?.color === 'string' && ef.color.startsWith('#') ? ef.color : '#1e293b',
                intensity: typeof ef?.intensity === 'number' ? Math.max(0.3, Math.min(1.5, ef.intensity)) : 1,
              };
            });

          const hasBite = effects.some((e) => e.type === 'bite_chew');
          const hasPhysics = effects.some(
            (e) => e.type === 'sliding_body' || e.type === 'projectile_ball' || e.type === 'limb_motion'
          );
          const sc: SmartSketchSoundscape = {
            rain: Math.max(0, Math.min(1, Number(parsed?.soundscape?.rain) || 0)),
            river: Math.max(0, Math.min(1, Number(parsed?.soundscape?.river) || 0)),
            waves: Math.max(0, Math.min(1, Number(parsed?.soundscape?.waves) || 0)),
            wind: Math.max(
              0,
              Math.min(1, Number(parsed?.soundscape?.wind) ?? (hasBite || hasPhysics ? 0 : 0.15))
            ),
            crunch: Math.max(
              hasBite ? 0.9 : 0,
              Math.min(1, Number(parsed?.soundscape?.crunch) || 0)
            ),
            whoosh: Math.max(
              hasPhysics && !hasBite ? 0.45 : 0,
              Math.min(1, Number(parsed?.soundscape?.whoosh) || 0)
            ),
          };

          return {
            sceneTitle: String(parsed.sceneTitle || 'Ζωντανό Σκίτσο'),
            omniPrompt: String(
              parsed.omniPrompt ||
                '<FIRST_FRAME> In a single unbroken continuous shot with no scene cuts, animate this exact hand-drawn pen-and-ink illustration while keeping the exact same sketch art style and background. Bring the natural elements and actions to life with subtle motion and matching sound effects. No dialogue.'
            ),
            effects,
            soundscape: sc,
          };
        }
      } catch {
        window.clearTimeout(timer);
      }
    }
  }

  return null;
}

/**
 * Calls Google Gemini Omni 1.1 Flash (`gemini-omni-1.1-flash`) via the official Interactions API
 * (`POST https://generativelanguage.googleapis.com/v1beta/interactions`) to generate an MP4 video
 * with synchronized native audio starting from the user's illustration (`<FIRST_FRAME>`).
 */
export async function generateOmniVideoFromImage(
  imageDataUrl: string,
  prompt: string,
  options?: {
    durationSec?: number;
    resolution?: '360p' | '720p' | '1080p';
    aspectRatio?: '16:9' | '9:16';
    loopFirstLastFrame?: boolean;
    customApiKey?: string;
  }
): Promise<{
  ok: boolean;
  videoDataUrl?: string;
  interactionId?: string;
  error?: string;
  needsPaidKey?: boolean;
}> {
  const apiKey = getEffectiveGeminiApiKey(options?.customApiKey);
  if (!apiKey || apiKey === GEMINI_CLOUD_PROXY_SENTINEL) {
    return {
      ok: false,
      needsPaidKey: true,
      error: 'Για δημιουργία βίντεο MP4 (Omni), εισάγετε το προσωπικό σας Gemini API Key από το Google AI Studio.',
    };
  }

  const flat = await flattenImageOnPaperForAi(imageDataUrl, 1280);
  if (!flat) {
    return { ok: false, error: 'Αποτυχία προετοιμασίας εικόνας.' };
  }

  const aspectRatio =
    options?.aspectRatio || (flat.height > flat.width * 1.15 ? '9:16' : '16:9');
  const durationSec = Math.max(3, Math.min(10, Math.round(options?.durationSec || 5)));
  const resolution = options?.resolution || '720p';
  const useLoop = Boolean(options?.loopFirstLastFrame);

  let finalPrompt = prompt.trim();
  if (useLoop) {
    if (!finalPrompt.includes('<FIRST_FRAME>')) {
      finalPrompt = `<FIRST_FRAME> <LAST_FRAME> ${finalPrompt}`;
    } else if (!finalPrompt.includes('<LAST_FRAME>')) {
      finalPrompt = finalPrompt.replace('<FIRST_FRAME>', '<FIRST_FRAME> <LAST_FRAME>');
    }
    if (!finalPrompt.toLowerCase().includes('last frame')) {
      finalPrompt += ' Use this image as the first frame and the last frame for a smooth loop.';
    }
  } else {
    if (!finalPrompt.includes('<FIRST_FRAME>')) {
      finalPrompt = `<FIRST_FRAME> ${finalPrompt}`;
    }
  }

  const inputParts: any[] = [
    {
      type: 'image',
      data: flat.base64,
      mime_type: flat.mimeType,
    },
  ];
  if (useLoop) {
    inputParts.push({
      type: 'image',
      data: flat.base64,
      mime_type: flat.mimeType,
    });
  }
  inputParts.push({
    type: 'text',
    text: finalPrompt,
  });

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/interactions?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          model: 'gemini-omni-1.1-flash',
          input: inputParts,
          background: true,
          response_format: {
            type: 'video',
            aspect_ratio: aspectRatio,
            resolution,
          },
        }),
      }
    );

    let data = await res.json().catch(() => null);
    if (!res.ok) {
      const msg = String(data?.error?.message || `HTTP ${res.status}`);
      const isFreeTierLimit =
        res.status === 429 ||
        msg.toLowerCase().includes('free tier') ||
        msg.includes('limit: 0') ||
        msg.includes('RESOURCE_EXHAUSTED');
      if (isFreeTierLimit) {
        return {
          ok: false,
          needsPaidKey: true,
          error:
            'Το API Key σας φορτώθηκε κανονικά από τη βάση Firebase, αλλά στο Google AI Studio (aistudio.google.com/apikey) η στήλη «Billing Tier» δίπλα στο project «ExplainBoards» γράφει ακόμα «Free tier (Set up billing)». Η συνδρομή Google AI Ultra ισχύει για το web, ενώ για εξωτερικό API Key βίντεο (Omni 1.1 Flash) η Google δίνει όριο 0 μέχρι να πατήσετε «Set up billing» δίπλα στο ExplainBoards.',
        };
      }
      return { ok: false, error: msg };
    }

    // If interaction is running in background ("in_progress"), poll until completed/failed
    const interactionId = data?.id;
    let pollAttempt = 0;
    while (
      interactionId &&
      (data?.status === 'in_progress' || data?.status === 'queued' || data?.status === 'processing') &&
      pollAttempt < 45
    ) {
      await new Promise((r) => window.setTimeout(r, 3000));
      pollAttempt++;
      const pollRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/interactions/${encodeURIComponent(
          interactionId
        )}?key=${encodeURIComponent(apiKey)}`,
        {
          headers: { 'x-goog-api-key': apiKey },
        }
      );
      if (pollRes.ok) {
        data = await pollRes.json().catch(() => data);
      }
    }

    if (data?.status === 'failed') {
      const errObj = Array.isArray(data?.errors) ? data.errors[0] : data?.error;
      const errCode = String(errObj?.code || '');
      const errMsg = String(errObj?.message || 'Η δημιουργία βίντεο απέτυχε.');
      if (errCode === 'RESOURCE_EXHAUSTED' || errMsg.toLowerCase().includes('free tier')) {
        return {
          ok: false,
          needsPaidKey: true,
          error:
            'Το API Key σας φορτώθηκε κανονικά από τη βάση Firebase, αλλά στο Google AI Studio (aistudio.google.com/apikey) η στήλη «Billing Tier» δίπλα στο project «ExplainBoards» γράφει ακόμα «Free tier (Set up billing)». Πατήστε «Set up billing» δίπλα στο project ExplainBoards στο aistudio.google.com/apikey για να ξεκλειδώσει το video quota του API Key!',
        };
      }
      return { ok: false, error: errMsg };
    }

    // Extract base64 MP4 from steps[].content[] (or output_video)
    let videoBase64: string | null = data?.output_video?.data || null;
    let videoMime = data?.output_video?.mime_type || 'video/mp4';

    if (!videoBase64 && Array.isArray(data?.steps)) {
      for (const step of data.steps) {
        if (Array.isArray(step?.content)) {
          for (const part of step.content) {
            if (part?.type === 'video' && typeof part?.data === 'string' && part.data.length > 100) {
              videoBase64 = part.data;
              videoMime = part.mime_type || 'video/mp4';
              break;
            }
          }
        }
        if (videoBase64) break;
      }
    }

    if (!videoBase64) {
      return {
        ok: false,
        error: 'Το Gemini Omni ολοκλήρωσε την κλήση αλλά δεν επέστρεψε δεδομένα βίντεο.',
      };
    }

    return {
      ok: true,
      videoDataUrl: `data:${videoMime};base64,${videoBase64}`,
      interactionId: data?.id,
    };
  } catch (err: any) {
    return {
      ok: false,
      error: String(err?.message || 'Σφάλμα δικτύου κατά την επικοινωνία με το Gemini Omni 1.1 Flash.'),
    };
  }
}

const bodySpriteCacheByImage = new WeakMap<HTMLImageElement, Map<string, HTMLCanvasElement | null>>();
const articulatedPatchCacheByImage = new WeakMap<
  HTMLImageElement,
  Map<string, { patch: HTMLCanvasElement; mask: HTMLCanvasElement } | null>
>();

function getOrExtractArticulatedPatch(
  sourceImg: HTMLImageElement | null | undefined,
  box: [number, number, number, number] | undefined
): { patch: HTMLCanvasElement; mask: HTMLCanvasElement } | null {
  if (!sourceImg || !sourceImg.complete || sourceImg.naturalWidth <= 0 || !box) return null;
  const key = box.join(',');
  let map = articulatedPatchCacheByImage.get(sourceImg);
  if (!map) {
    map = new Map();
    articulatedPatchCacheByImage.set(sourceImg, map);
  }
  if (map.has(key)) return map.get(key) || null;

  try {
    const [ymin, xmin, ymax, xmax] = box;
    const sx = Math.max(0, Math.round((xmin / 1000) * sourceImg.naturalWidth));
    const sy = Math.max(0, Math.round((ymin / 1000) * sourceImg.naturalHeight));
    const sw = Math.max(10, Math.round(((xmax - xmin) / 1000) * sourceImg.naturalWidth));
    const sh = Math.max(10, Math.round(((ymax - ymin) / 1000) * sourceImg.naturalHeight));

    const patch = document.createElement('canvas');
    patch.width = sw;
    patch.height = sh;
    const pctx = patch.getContext('2d');

    const mask = document.createElement('canvas');
    mask.width = sw;
    mask.height = sh;
    const mctx = mask.getContext('2d');

    if (!pctx || !mctx) {
      map.set(key, null);
      return null;
    }

    pctx.drawImage(sourceImg, sx, sy, sw, sh, 0, 0, sw, sh);
    const pData = pctx.getImageData(0, 0, sw, sh);
    const mData = mctx.createImageData(sw, sh);
    const pd = pData.data;
    const md = mData.data;

    for (let y = 0; y < sh; y++) {
      const ny = (y + 0.5) / sh;
      const edgeY = Math.min(1, Math.min(ny, 1 - ny) / 0.16);
      for (let x = 0; x < sw; x++) {
        const nx = (x + 0.5) / sw;
        const edgeX = Math.min(1, Math.min(nx, 1 - nx) / 0.16);
        const feather = edgeX * edgeY;
        const idx = (y * sw + x) * 4;
        const r = pd[idx];
        const g = pd[idx + 1];
        const b = pd[idx + 2];
        const a = pd[idx + 3];

        // Treat transparent or near-paper pixels as background
        const isPaper = a < 25 || (r > 238 && g > 234 && b > 224);
        if (isPaper) {
          pd[idx + 3] = 0;
          md[idx + 3] = 0;
        } else {
          const effAlpha = Math.round(a * (0.2 + 0.8 * feather));
          pd[idx + 3] = effAlpha;
          // Paper-colored (#fdfcf7) mask to softly cover static copy underneath when patch moves
          md[idx] = 253;
          md[idx + 1] = 252;
          md[idx + 2] = 247;
          md[idx + 3] = Math.round(effAlpha * 0.82 * feather);
        }
      }
    }

    pctx.putImageData(pData, 0, 0);
    mctx.putImageData(mData, 0, 0);
    const res = { patch, mask };
    map.set(key, res);
    return res;
  } catch {
    map.set(key, null);
    return null;
  }
}

function getOrExtractBodySprite(
  sourceImg: HTMLImageElement | null | undefined,
  bodyBox: [number, number, number, number] | undefined
): HTMLCanvasElement | null {
  if (!sourceImg || !sourceImg.complete || sourceImg.naturalWidth <= 0 || !bodyBox) return null;
  const key = bodyBox.join(',');
  let map = bodySpriteCacheByImage.get(sourceImg);
  if (!map) {
    map = new Map();
    bodySpriteCacheByImage.set(sourceImg, map);
  }
  if (map.has(key)) return map.get(key) || null;

  try {
    const [ymin, xmin, ymax, xmax] = bodyBox;
    const sx = Math.max(0, Math.round((xmin / 1000) * sourceImg.naturalWidth));
    const sy = Math.max(0, Math.round((ymin / 1000) * sourceImg.naturalHeight));
    const sw = Math.max(8, Math.round(((xmax - xmin) / 1000) * sourceImg.naturalWidth));
    const sh = Math.max(8, Math.round(((ymax - ymin) / 1000) * sourceImg.naturalHeight));

    const c = document.createElement('canvas');
    c.width = sw;
    c.height = sh;
    const cctx = c.getContext('2d');
    if (!cctx) {
      map.set(key, null);
      return null;
    }
    cctx.drawImage(sourceImg, sx, sy, sw, sh, 0, 0, sw, sh);
    const imgData = cctx.getImageData(0, 0, sw, sh);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      // Make near-white / paper background pixels transparent so only drawn ink/color moves
      if (r > 235 && g > 231 && b > 222) {
        d[i + 3] = 0;
      } else if (r > 218 && g > 214 && b > 205) {
        d[i + 3] = Math.round(d[i + 3] * 0.45);
      }
    }
    cctx.putImageData(imgData, 0, 0);
    map.set(key, c);
    return c;
  } catch {
    map.set(key, null);
    return null;
  }
}

function sampleTrajectoryPoint(
  pts: [number, number][],
  u: number,
  width: number,
  height: number
): { x: number; y: number; angleRad: number } {
  const clampedU = Math.max(0, Math.min(1, u));
  if (pts.length === 2) {
    const x0 = (pts[0][0] / 1000) * width;
    const y0 = (pts[0][1] / 1000) * height;
    const x1 = (pts[1][0] / 1000) * width;
    const y1 = (pts[1][1] / 1000) * height;
    return {
      x: x0 + (x1 - x0) * clampedU,
      y: y0 + (y1 - y0) * clampedU,
      angleRad: Math.atan2(y1 - y0, x1 - x0),
    };
  }
  const n = pts.length - 1;
  const scaled = clampedU * n;
  const idx = Math.min(n - 1, Math.floor(scaled));
  const localT = scaled - idx;
  const p0 = pts[Math.max(0, idx - 1)];
  const p1 = pts[idx];
  const p2 = pts[Math.min(n, idx + 1)];
  const p3 = pts[Math.min(n, idx + 2)];

  // Catmull-Rom spline for smooth parabolic/curved trajectories
  const t2 = localT * localT;
  const t3 = t2 * localT;
  const catmull = (v0: number, v1: number, v2: number, v3: number) =>
    0.5 *
    (2 * v1 +
      (-v0 + v2) * localT +
      (2 * v0 - 5 * v1 + 4 * v2 - v3) * t2 +
      (-v0 + 3 * v1 - 3 * v2 + v3) * t3);
  const catmullDeriv = (v0: number, v1: number, v2: number, v3: number) =>
    0.5 *
    (-v0 +
      v2 +
      2 * (2 * v0 - 5 * v1 + 4 * v2 - v3) * localT +
      3 * (-v0 + 3 * v1 - 3 * v2 + v3) * t2);

  const nx = catmull(p0[0], p1[0], p2[0], p3[0]);
  const ny = catmull(p0[1], p1[1], p2[1], p3[1]);
  const dx = (catmullDeriv(p0[0], p1[0], p2[0], p3[0]) / 1000) * width;
  const dy = (catmullDeriv(p0[1], p1[1], p2[1], p3[1]) / 1000) * height;

  return {
    x: (nx / 1000) * width,
    y: (ny / 1000) * height,
    angleRad: Math.atan2(dy, dx),
  };
}

/**
 * Renders a frame of the Smart Sketch Animation overlay in the exact pen-and-ink aesthetic
 * of the user's illustration (raindrops, rising wavy evaporation, flowing river/waterfall,
 * sea waves, shimmering sun rays, drifting clouds, animated arrows, and physics bodies
 * moving along straight lines, inclined planes, or parabolic trajectories).
 */
export function renderSmartSketchOverlayFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  spec: SmartSketchAnimationSpec,
  elapsedSec: number,
  sourceImg?: HTMLImageElement | null
): void {
  ctx.clearRect(0, 0, width, height);
  if (!spec?.effects || spec.effects.length === 0) return;

  // Render larger articulated patches first and focal bite_chew / particles on top
  const orderedEffects = [...spec.effects].sort((a, b) => {
    const prio = (t: string) =>
      t === 'bite_chew' || t === 'bubbles'
        ? 2
        : t === 'fish_swim' || t === 'limb_motion' || t === 'pulse_breathe'
        ? 0
        : 1;
    const pa = prio(a.type);
    const pb = prio(b.type);
    if (pa !== pb) return pa - pb;
    const areaA = (a.box[2] - a.box[0]) * (a.box[3] - a.box[1]);
    const areaB = (b.box[2] - b.box[0]) * (b.box[3] - b.box[1]);
    return areaB - areaA;
  });

  for (let efIdx = 0; efIdx < orderedEffects.length; efIdx++) {
    const ef = orderedEffects[efIdx];
    const [ymin, xmin, ymax, xmax] = ef.box;
    const x0 = (xmin / 1000) * width;
    const y0 = (ymin / 1000) * height;
    const bw = Math.max(16, ((xmax - xmin) / 1000) * width);
    const bh = Math.max(16, ((ymax - ymin) / 1000) * height);
    const cx = x0 + bw / 2;
    const cy = y0 + bh / 2;
    const color = ef.color || '#1e293b';
    const intensity = ef.intensity ?? 1;

    ctx.save();
    // Clip nature zone fills tightly to [x0, y0, bw, bh]; allow articulated patches & trajectories room to move within canvas
    const isArticulatedOrTrajectory =
      ef.type === 'bite_chew' ||
      ef.type === 'fish_swim' ||
      ef.type === 'bubbles' ||
      ef.type === 'limb_motion' ||
      ef.type === 'pulse_breathe' ||
      ef.type === 'spin_wheel' ||
      ef.type === 'sliding_body' ||
      ef.type === 'projectile_ball';
    ctx.beginPath();
    if (isArticulatedOrTrajectory) {
      ctx.rect(0, 0, width, height);
    } else {
      ctx.rect(x0, y0, bw, bh);
    }
    ctx.clip();

    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (ef.type === 'bite_chew') {
      // REAL ARTICULATED JAW/MOUTH BITING & CHEWING + CRISP SKETCH CRUNCH & FLYING APPLE/FOOD CRUMBS!
      // 2.2s cycle:
      // - 0.00..0.14: Mouth opens wide before bite
      // - 0.14..0.24: Sharp BITE SNAP ("ΚΡΑΤΣ!") into the apple/food
      // - 0.24..1.00: 3 rhythmic rotary chewing cycles ("Μάσημα")
      const cycleDur = 2.2;
      const tCycle = (elapsedSec % cycleDur) / cycleDur;
      let jawDy = 0;
      let jawDx = 0;
      let jawRot = 0;
      let jawScaleY = 1;
      let crunchBurst = 0; // 0..1 intensity of impact lines / crumbs

      if (tCycle < 0.14) {
        // Opening mouth wide to take a bite
        const u = tCycle / 0.14;
        const ease = Math.sin((u * Math.PI) / 2);
        jawDy = ease * Math.max(4, bh * 0.075);
        jawDx = -ease * Math.max(1.5, bw * 0.02);
        jawRot = ease * 0.055;
        jawScaleY = 1 + ease * 0.085;
      } else if (tCycle < 0.25) {
        // SNAPPING shut into the apple ("ΚΡΑΤΣ!")
        const u = (tCycle - 0.14) / 0.11;
        const snap = 1 - Math.pow(1 - u, 3);
        jawDy = (1 - snap) * Math.max(4, bh * 0.075) - snap * Math.max(3, bh * 0.045);
        jawDx = (1 - snap) * -Math.max(1.5, bw * 0.02) + snap * Math.max(2.5, bw * 0.035);
        jawRot = (1 - snap) * 0.055 - snap * 0.05;
        jawScaleY = 1.085 - snap * 0.15;
        crunchBurst = Math.sin(u * Math.PI);
      } else {
        // 3 rhythmic rotary chews (0.25 .. 1.00)
        const chewU = (tCycle - 0.25) / 0.75;
        const theta = chewU * Math.PI * 2 * 3;
        const chewSin = Math.sin(theta);
        const chewCos = Math.cos(theta);
        jawDy = chewSin * Math.max(3.5, bh * 0.055);
        jawDx = chewCos * Math.max(2.0, bw * 0.028);
        jawRot = chewSin * 0.045;
        jawScaleY = 1 + chewSin * 0.065;
        // Secondary mini crunch burst on each upward chew closure (when chewSin < -0.35)
        if (chewSin < -0.35) {
          crunchBurst = Math.min(0.75, (-chewSin - 0.35) / 0.65);
        }
      }

      // 1. Extract & animate the actual drawn mouth/jaw/bite patch from the user's illustration!
      const art = getOrExtractArticulatedPatch(sourceImg, ef.box);
      if (art) {
        const dispMag = Math.min(1, (Math.hypot(jawDx, jawDy) + Math.abs(jawRot) * 40) / 5);
        if (dispMag > 0.05) {
          ctx.save();
          ctx.globalAlpha = Math.min(0.88, dispMag * 0.85);
          ctx.drawImage(art.mask, x0, y0, bw, bh);
          ctx.restore();
        }

        // Pivot around the jaw hinge (left-center of the mouth/jaw box)
        const pivotX = x0 + bw * 0.25;
        const pivotY = y0 + bh * 0.48;
        ctx.save();
        ctx.translate(pivotX + jawDx, pivotY + jawDy);
        ctx.rotate(jawRot);
        ctx.scale(1, jawScaleY);
        ctx.translate(-pivotX, -pivotY);
        ctx.drawImage(art.patch, x0, y0, bw, bh);
        ctx.restore();
      }

      // 2. Hand-drawn Cheek / Jaw Chewing Motion Arcs "((" on the jaw side
      const arcAlpha = 0.35 + 0.45 * Math.abs(Math.sin(elapsedSec * 8.5));
      ctx.save();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = Math.max(1.3, Math.min(2.1, width * 0.0028));
      ctx.globalAlpha = arcAlpha;
      for (let k = 0; k < 2; k++) {
        const rArc = Math.max(8, Math.min(18, bh * (0.16 + k * 0.06)));
        const ax = x0 + bw * 0.18 - k * 4 + jawDx * 0.4;
        const ay = y0 + bh * 0.62 + jawDy * 0.5;
        ctx.beginPath();
        ctx.arc(ax, ay, rArc, Math.PI * 0.68, Math.PI * 1.18);
        ctx.stroke();
      }
      ctx.restore();

      // 3. Bite Contact Point: Crisp Comic Impact Ticks + Flying Apple/Food Crumbs & Droplets!
      const biteX = x0 + bw * 0.68;
      const biteY = y0 + bh * 0.46;
      const crumbColor = color !== '#1e293b' ? color : '#65a30d'; // Green apple / food accent

      if (crunchBurst > 0.05) {
        ctx.save();
        const numTicks = 7;
        for (let i = 0; i < numTicks; i++) {
          const ang = -Math.PI * 0.55 + (i / (numTicks - 1)) * Math.PI * 1.1;
          const rIn = Math.max(6, Math.min(bw, bh) * 0.14) + (1 - crunchBurst) * 4;
          const rOut = rIn + Math.max(7, Math.min(bw, bh) * 0.16) * crunchBurst;
          ctx.strokeStyle = i % 2 === 0 ? '#1e293b' : crumbColor;
          ctx.lineWidth = Math.max(1.5, Math.min(2.4, width * 0.0032));
          ctx.globalAlpha = 0.85 * crunchBurst;
          ctx.beginPath();
          ctx.moveTo(biteX + Math.cos(ang) * rIn, biteY + Math.sin(ang) * rIn);
          ctx.lineTo(biteX + Math.cos(ang) * rOut, biteY + Math.sin(ang) * rOut);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Continuous flying crumbs & tiny juice droplets ejected on each bite/chew
      const numCrumbs = 6;
      for (let c = 0; c < numCrumbs; c++) {
        const crumbPeriod = 0.72;
        const u = ((elapsedSec + c * 0.19) % crumbPeriod) / crumbPeriod;
        const fade = Math.sin(u * Math.PI);
        if (fade < 0.1) continue;
        const launchAng = -0.85 + (c / (numCrumbs - 1)) * 1.45;
        const speed = Math.max(18, Math.min(44, Math.max(bw, bh) * 0.42));
        const px = biteX + Math.cos(launchAng) * speed * u;
        const py = biteY + Math.sin(launchAng) * speed * u + 22 * u * u; // gravity arc
        const sz = Math.max(2.2, Math.min(4.2, width * 0.005)) * (1 - u * 0.35);

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(u * 4 + c);
        ctx.globalAlpha = 0.88 * fade;
        ctx.fillStyle = c % 2 === 0 ? crumbColor : '#fef08a';
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        if (c % 3 === 0) {
          // Tiny triangular apple/food chunk
          ctx.moveTo(-sz, sz * 0.7);
          ctx.lineTo(sz, 0);
          ctx.lineTo(-sz * 0.4, -sz);
          ctx.closePath();
        } else {
          // Tiny juice droplet / crumb
          ctx.arc(0, 0, sz * 0.75, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    } else if (ef.type === 'limb_motion') {
      // ARTICULATED BODY PART / HAND & APPLE / HEAD / FLYING LEAF MOTION!
      // Syncs smoothly with the 2.2s action cycle so hand, head, and jaw move together naturally
      const cycleDur = 2.2;
      const tCycle = (elapsedSec % cycleDur) / cycleDur;
      const angleRad = ((ef.angleDeg ?? 180) * Math.PI) / 180;
      const cosA = Math.cos(angleRad);
      const sinA = Math.sin(angleRad);

      // Rhythmic push-and-chew wave synced with bite_chew
      let wave = 0;
      if (tCycle < 0.25) {
        wave = Math.sin((tCycle / 0.25) * Math.PI);
      } else {
        const chewU = (tCycle - 0.25) / 0.75;
        wave = 0.65 * Math.sin(chewU * Math.PI * 2 * 3 + efIdx * 0.7);
      }

      const maxAmp = Math.max(3.5, Math.min(9, Math.min(bw, bh) * 0.055)) * intensity;
      const dx = cosA * maxAmp * wave;
      const dy = sinA * maxAmp * wave;
      const rot = wave * 0.038 * (cosA >= 0 ? 1 : -1);

      const art = getOrExtractArticulatedPatch(sourceImg, ef.box);
      if (art) {
        const dispMag = Math.min(1, Math.hypot(dx, dy) / 3.5);
        if (dispMag > 0.05) {
          ctx.save();
          ctx.globalAlpha = Math.min(0.84, dispMag * 0.8);
          ctx.drawImage(art.mask, x0, y0, bw, bh);
          ctx.restore();
        }

        ctx.save();
        ctx.translate(cx + dx, cy + dy);
        ctx.rotate(rot);
        ctx.translate(-cx, -cy);
        ctx.drawImage(art.patch, x0, y0, bw, bh);
        ctx.restore();
      }

      // Subtle pen-and-ink motion accent lines around the moving limb/leaf
      ctx.save();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = Math.max(1.2, Math.min(1.9, width * 0.0026));
      ctx.globalAlpha = 0.32 + 0.35 * Math.abs(wave);
      const rArc = Math.max(10, Math.min(bw, bh) * 0.38);
      ctx.beginPath();
      ctx.arc(cx + dx * 0.5, cy + dy * 0.5, rArc, angleRad + Math.PI - 0.35, angleRad + Math.PI + 0.35);
      ctx.stroke();
      ctx.restore();
    } else if (ef.type === 'pulse_breathe') {
      // Breathing chest / beating heart / pulsing organ patch animation
      const pulse = Math.sin(elapsedSec * 3.6);
      const scale = 1 + 0.045 * pulse * intensity;
      const art = getOrExtractArticulatedPatch(sourceImg, ef.box);
      if (art) {
        ctx.save();
        ctx.globalAlpha = 0.65 * Math.abs(pulse);
        ctx.drawImage(art.mask, x0, y0, bw, bh);
        ctx.restore();

        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(scale, scale);
        ctx.translate(-cx, -cy);
        ctx.drawImage(art.patch, x0, y0, bw, bh);
        ctx.restore();
      }
    } else if (ef.type === 'spin_wheel') {
      // Rotating wheel / pulley / gear / fan patch animation
      const art = getOrExtractArticulatedPatch(sourceImg, ef.box);
      const rot = elapsedSec * 2.4 * intensity;
      if (art) {
        ctx.save();
        ctx.globalAlpha = 0.82;
        ctx.drawImage(art.mask, x0, y0, bw, bh);
        ctx.restore();

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        ctx.translate(-cx, -cy);
        ctx.drawImage(art.patch, x0, y0, bw, bh);
        ctx.restore();
      }
    } else if (ef.type === 'fish_swim') {
      // Smooth swimming undulation & gentle hovering of fish body and fins!
      const art = getOrExtractArticulatedPatch(sourceImg, ef.box);
      const swimPhase = elapsedSec * 3.1;
      const bobY = Math.sin(swimPhase) * Math.max(3, bh * 0.032) * intensity;
      const swayX = Math.cos(swimPhase * 0.7) * Math.max(2.5, bw * 0.024) * intensity;
      const tilt = Math.sin(swimPhase) * 0.036;
      const scaleX = 1 + Math.sin(swimPhase * 2) * 0.025;

      if (art) {
        ctx.save();
        ctx.globalAlpha = 0.82;
        ctx.drawImage(art.mask, x0, y0, bw, bh);
        ctx.restore();

        ctx.save();
        ctx.translate(cx + swayX, cy + bobY);
        ctx.rotate(tilt);
        ctx.scale(scaleX, 1);
        ctx.translate(-cx, -cy);
        ctx.drawImage(art.patch, x0, y0, bw, bh);
        ctx.restore();
      }
    } else if (ef.type === 'bubbles') {
      // Crisp hand-drawn rising water/air bubbles with specular highlight arc!
      const numBubbles = 5;
      for (let b = 0; b < numBubbles; b++) {
        const u = ((elapsedSec * 0.45 + b * 0.21) % 1);
        const fade = Math.sin(u * Math.PI);
        if (fade < 0.08) continue;
        const wobbleX = Math.sin(elapsedSec * 3.8 + b * 1.7) * Math.max(3, bw * 0.14);
        const bx = cx + ((b % 3) - 1) * (bw * 0.18) + wobbleX;
        const by = y0 + bh - u * bh * 1.15;
        const r = Math.max(3.5, Math.min(8.5, Math.min(bw, bh) * 0.11)) * (0.75 + 0.35 * ((b % 2) + u * 0.3));

        ctx.save();
        ctx.globalAlpha = 0.85 * fade;
        ctx.fillStyle = 'rgba(224, 242, 254, 0.65)';
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = Math.max(1.3, Math.min(2.0, width * 0.0028));
        ctx.beginPath();
        ctx.arc(bx, by, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Tiny curved specular highlight inside the bubble
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(bx, by, r * 0.62, -Math.PI * 0.78, -Math.PI * 0.28);
        ctx.stroke();
        ctx.restore();
      }
    } else if (ef.type === 'rain') {
      // Pen-and-ink slanted rain streaks falling smoothly inside the rain zone
      const angleRad = ((ef.angleDeg ?? 105) * Math.PI) / 180;
      const cosA = Math.cos(angleRad);
      const sinA = Math.sin(angleRad);
      const cols = Math.max(4, Math.min(10, Math.round((bw / 24) * intensity)));
      const rows = Math.max(4, Math.min(8, Math.round((bh / 30) * intensity)));
      ctx.lineWidth = Math.max(1.2, Math.min(2.1, width * 0.0028));

      for (let c = 0; c < cols; c++) {
        const colFrac = (c + 0.5) / cols;
        const phaseOffset = (c * 0.37) % 1;
        for (let r = 0; r < rows; r++) {
          const u = (r / rows + elapsedSec * 0.78 + phaseOffset) % 1;
          const fade = Math.sin(u * Math.PI);
          if (fade < 0.08) continue;
          const dropLen = Math.max(7, Math.min(16, bh * 0.08));
          const px = x0 + colFrac * bw + (u - 0.5) * bh * (cosA / Math.max(0.35, Math.abs(sinA))) * 0.35;
          const py = y0 + u * bh;
          ctx.globalAlpha = 0.65 * fade;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px + cosA * dropLen, py + sinA * dropLen);
          ctx.stroke();
        }
      }
    } else if (ef.type === 'evaporation') {
      // Subtle rising wavy ink vapor wisps strictly inside the evaporation arrows zone (no duplicate arrowheads)
      const cols = Math.max(3, Math.min(5, Math.round((bw / 26) * intensity)));
      ctx.lineWidth = Math.max(1.2, Math.min(2.0, width * 0.0028));
      for (let c = 0; c < cols; c++) {
        const baseX = x0 + ((c + 0.5) / cols) * bw;
        for (let p = 0; p < 3; p++) {
          const u = (elapsedSec * 0.48 + c * 0.21 + p * 0.33) % 1;
          const fade = Math.sin(u * Math.PI);
          const segH = bh * 0.18;
          const bottomY = y0 + bh - u * (bh - segH * 0.2);
          ctx.globalAlpha = 0.6 * fade;
          ctx.beginPath();
          const steps = 10;
          for (let s = 0; s <= steps; s++) {
            const t = s / steps;
            const sy = bottomY - t * segH;
            const waveX = baseX + Math.sin(t * Math.PI * 2.5 - elapsedSec * 5 + c) * Math.max(2, bw * 0.03);
            if (s === 0) ctx.moveTo(waveX, sy);
            else ctx.lineTo(waveX, sy);
          }
          ctx.stroke();
        }
      }
    } else if (ef.type === 'water_flow') {
      // Flowing ink current lines & waterfall droplets along the river/waterfall path
      const streams = Math.max(4, Math.min(9, Math.round(6 * intensity)));
      ctx.lineWidth = Math.max(1.3, Math.min(2.2, width * 0.003));
      for (let i = 0; i < streams; i++) {
        const u = (elapsedSec * 0.58 + i / streams) % 1;
        const fade = Math.sin(u * Math.PI);
        const t0 = Math.max(0, u - 0.12);
        const t1 = Math.min(1, u + 0.07);
        const lateralOffset = ((i % 3) - 1) * Math.max(3, bw * 0.08);
        ctx.globalAlpha = 0.68 * fade;
        ctx.beginPath();
        const steps = 8;
        for (let s = 0; s <= steps; s++) {
          const t = t0 + (t1 - t0) * (s / steps);
          const py = y0 + t * bh;
          const meander = Math.sin(t * Math.PI * 2.2) * (bw * 0.14) + lateralOffset * (0.6 + 0.4 * t);
          const px = cx + meander;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
    } else if (ef.type === 'waves') {
      // Subtle ink wave ripples strictly inside the drawn water area
      const rows = Math.max(2, Math.min(5, Math.round(bh / 28)));
      const cols = Math.max(2, Math.min(5, Math.round(bw / 52)));
      ctx.lineWidth = Math.max(1.2, Math.min(1.9, width * 0.0026));
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const phase = elapsedSec * 2.5 + r * 1.3 + c * 0.9;
          const bobX = Math.sin(phase) * 4;
          const bobY = Math.cos(phase * 1.2) * 1.8;
          const wx = x0 + ((c + 0.5) / cols) * bw + bobX;
          const wy = y0 + ((r + 0.5) / rows) * bh + bobY;
          const wLen = Math.max(10, Math.min(22, bw * 0.09));
          const alpha = 0.28 + 0.32 * (0.5 + 0.5 * Math.sin(phase));
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.moveTo(wx - wLen / 2, wy + 1.5);
          ctx.quadraticCurveTo(wx - wLen * 0.15, wy - 2.5, wx, wy - 0.5);
          ctx.quadraticCurveTo(wx + wLen * 0.2, wy + 2, wx + wLen / 2, wy + 1);
          ctx.stroke();
        }
      }
    } else if (ef.type === 'sun_rays') {
      // Active, shimmering & breathing crown of 24 rays around the sun disk (both sketch ink & warm golden rays!)
      const rx = Math.max(16, Math.min(bw, bh) * 0.48);
      const diskR = rx * 0.43;

      // 1. Subtle breathing warm golden corona ring right around the sun disk
      const coronaR = diskR * (1.03 + 0.05 * Math.sin(elapsedSec * 3.4));
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = Math.max(1.8, Math.min(2.8, width * 0.0035));
      ctx.globalAlpha = 0.45 + 0.2 * Math.sin(elapsedSec * 3.4);
      ctx.beginPath();
      ctx.arc(cx, cy, coronaR, 0, Math.PI * 2);
      ctx.stroke();

      // 2. 24 alternating long & medium radial rays that visibly extend/retract and radiate light pulses
      const numRays = 24;
      const sway = Math.sin(elapsedSec * 1.6) * 0.035;
      for (let i = 0; i < numRays; i++) {
        const isLong = i % 2 === 0;
        const baseAngle = (i / numRays) * Math.PI * 2 + sway * (isLong ? 1 : -1);
        const cosA = Math.cos(baseAngle);
        const sinA = Math.sin(baseAngle);

        // Breathing ray extension in the exact engraving style of the sun
        const breath = 0.5 + 0.5 * Math.sin(elapsedSec * 4.2 + i * 0.85);
        const rInner = diskR * 1.1;
        const rOuter = rx * (isLong ? 0.78 + 0.2 * breath : 0.64 + 0.16 * breath);

        ctx.strokeStyle = i % 3 === 0 ? '#d97706' : color;
        ctx.lineWidth = Math.max(1.15, Math.min(2.0, width * (isLong ? 0.0027 : 0.002)));
        ctx.globalAlpha = 0.45 + 0.4 * breath;
        ctx.beginPath();
        ctx.moveTo(cx + cosA * rInner, cy + sinA * rInner);
        ctx.lineTo(cx + cosA * rOuter, cy + sinA * rOuter);
        ctx.stroke();

        // Traveling golden photon pulse shooting outward along each long ray
        if (isLong) {
          const u = (elapsedSec * 0.75 + (i % 4) * 0.25) % 1;
          const fade = Math.sin(u * Math.PI);
          const p0 = rInner + u * (rx * 0.96 - rInner) * 0.65;
          const p1 = p0 + (rx * 0.96 - rInner) * 0.32;
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = Math.max(1.6, Math.min(2.6, width * 0.0032));
          ctx.globalAlpha = 0.78 * fade;
          ctx.beginPath();
          ctx.moveTo(cx + cosA * p0, cy + sinA * p0);
          ctx.lineTo(cx + cosA * p1, cy + sinA * p1);
          ctx.stroke();
        }
      }
    } else if (ef.type === 'sliding_body' || ef.type === 'projectile_ball') {
      // Physics Body Motion along Straight Line, Inclined Plane, or Parabolic Trajectory!
      const isProjectile = ef.type === 'projectile_ball' || ef.bodyShape === 'ball';
      const bBox = ef.bodyBox || [
        Math.max(0, ymin),
        Math.max(0, xmin),
        Math.min(1000, ymin + 140),
        Math.min(1000, xmin + 140),
      ];
      const bodyW = Math.max(18, Math.min(width * 0.26, ((bBox[3] - bBox[1]) / 1000) * width));
      const bodyH = Math.max(18, Math.min(height * 0.26, ((bBox[2] - bBox[0]) / 1000) * height));
      const initCx = ((bBox[1] + bBox[3]) * 0.5 / 1000) * width;
      const initCy = ((bBox[0] + bBox[2]) * 0.5 / 1000) * height;

      // Build trajectory points in 0..1000 normalized space
      let pts: [number, number][] =
        ef.pathPoints && ef.pathPoints.length >= 2 ? ef.pathPoints : [];
      if (pts.length < 2) {
        const startNx = (bBox[1] + bBox[3]) * 0.5;
        const startNy = (bBox[0] + bBox[2]) * 0.5;
        if (isProjectile) {
          // Default smooth parabolic throw to the right
          pts = [
            [startNx, startNy],
            [Math.min(940, startNx + 180), Math.max(60, startNy - 110)],
            [Math.min(950, startNx + 360), Math.max(60, startNy - 90)],
            [Math.min(960, startNx + 540), Math.min(940, startNy + 40)],
            [Math.min(970, startNx + 680), Math.min(950, startNy + 240)],
          ];
        } else {
          const ang = ((ef.angleDeg ?? 0) * Math.PI) / 180;
          const dist = 460;
          pts = [
            [startNx, startNy],
            [
              Math.max(40, Math.min(960, startNx + Math.cos(ang) * dist)),
              Math.max(40, Math.min(960, startNy + Math.sin(ang) * dist)),
            ],
          ];
        }
      }

      // Compute normalized time u in [0..1] with realistic kinematics (2.6s travel + 0.4s hold)
      const cycleDur = 3.0;
      const rawPhase = (elapsedSec % cycleDur) / 2.5;
      const clampedT = Math.min(1, rawPhase);
      // Acceleration kinematics on inclined plane (0.45*t + 0.55*t^2), uniform horizontal time on projectile
      const u = isProjectile ? clampedT : 0.4 * clampedT + 0.6 * clampedT * clampedT;

      // 1. Softly ghost the static initial body when the moving body has left the start (u > 0.08)
      if (u > 0.08) {
        ctx.save();
        ctx.fillStyle = 'rgba(253, 251, 247, 0.58)';
        ctx.fillRect(initCx - bodyW * 0.52, initCy - bodyH * 0.52, bodyW * 1.04, bodyH * 1.04);
        ctx.restore();
      }

      // 2. Draw dashed trajectory curve from u=0 up to current u
      ctx.save();
      ctx.strokeStyle = isProjectile ? '#dc2626' : '#0284c7';
      ctx.lineWidth = Math.max(1.5, Math.min(2.4, width * 0.003));
      ctx.setLineDash([6, 5]);
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      const trailSteps = 28;
      for (let s = 0; s <= trailSteps; s++) {
        const su = (s / trailSteps) * u;
        const p = sampleTrajectoryPoint(pts, su, width, height);
        if (s === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
      ctx.restore();

      // 3. Stroboscopic ghost positions along the trajectory (at u = 0.28, 0.56)
      const sprite = getOrExtractBodySprite(sourceImg, ef.bodyBox);
      for (const ghostU of [0.28, 0.56]) {
        if (u > ghostU + 0.08) {
          const gp = sampleTrajectoryPoint(pts, ghostU, width, height);
          ctx.save();
          ctx.translate(gp.x, gp.y);
          if (!isProjectile) ctx.rotate(gp.angleRad);
          ctx.globalAlpha = 0.24;
          if (sprite) {
            ctx.drawImage(sprite, -bodyW / 2, -bodyH / 2, bodyW, bodyH);
          } else if (isProjectile) {
            const r = Math.max(8, Math.min(bodyW, bodyH) * 0.45);
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.stroke();
          } else {
            ctx.strokeRect(-bodyW / 2, -bodyH / 2, bodyW, bodyH);
          }
          ctx.restore();
        }
      }

      // 4. Draw the moving body at current position (px, py)
      const curr = sampleTrajectoryPoint(pts, u, width, height);
      ctx.save();
      ctx.translate(curr.x, curr.y);
      if (!isProjectile) {
        ctx.rotate(curr.angleRad);
      }
      ctx.globalAlpha = 0.96;

      if (sprite) {
        ctx.drawImage(sprite, -bodyW / 2, -bodyH / 2, bodyW, bodyH);
      }

      // Crisp sketch contour overlay so the moving box/ball is always sharp and textbook-clear
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1.8, Math.min(2.8, width * 0.0035));
      if (isProjectile) {
        const r = Math.max(8, Math.min(bodyW, bodyH) * 0.44);
        if (!sprite) {
          ctx.fillStyle = 'rgba(220, 38, 38, 0.18)';
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        if (!sprite) {
          ctx.fillStyle = 'rgba(253, 251, 247, 0.92)';
          ctx.fillRect(-bodyW / 2, -bodyH / 2, bodyW, bodyH);
        }
        ctx.strokeRect(-bodyW / 2, -bodyH / 2, bodyW, bodyH);
        // Subtle speed lines behind the sliding box
        ctx.lineWidth = 1.3;
        ctx.globalAlpha = 0.55;
        for (let sl = -1; sl <= 1; sl++) {
          const ly = sl * (bodyH * 0.25);
          ctx.beginPath();
          ctx.moveTo(-bodyW * 0.58, ly);
          ctx.lineTo(-bodyW * 0.92, ly);
          ctx.stroke();
        }
      }
      ctx.restore();

      // 5. Instantaneous Tangent Velocity Vector Arrow v⃗ at the moving body!
      const vLen = Math.max(24, Math.min(52, Math.max(bodyW, bodyH) * 0.85));
      const vx = Math.cos(curr.angleRad) * vLen;
      const vy = Math.sin(curr.angleRad) * vLen;
      const startVx = curr.x + Math.cos(curr.angleRad) * (isProjectile ? Math.min(bodyW, bodyH) * 0.42 : bodyW * 0.5);
      const startVy = curr.y + Math.sin(curr.angleRad) * (isProjectile ? Math.min(bodyW, bodyH) * 0.42 : bodyW * 0.5);
      const endVx = startVx + vx;
      const endVy = startVy + vy;

      ctx.save();
      ctx.strokeStyle = '#dc2626';
      ctx.fillStyle = '#dc2626';
      ctx.lineWidth = Math.max(1.8, Math.min(2.6, width * 0.0032));
      ctx.globalAlpha = 0.88;
      ctx.beginPath();
      ctx.moveTo(startVx, startVy);
      ctx.lineTo(endVx, endVy);
      ctx.stroke();

      // Arrowhead for v⃗
      const headLen = 8;
      ctx.beginPath();
      ctx.moveTo(endVx, endVy);
      ctx.lineTo(
        endVx - headLen * Math.cos(curr.angleRad - 0.42),
        endVy - headLen * Math.sin(curr.angleRad - 0.42)
      );
      ctx.lineTo(
        endVx - headLen * Math.cos(curr.angleRad + 0.42),
        endVy - headLen * Math.sin(curr.angleRad + 0.42)
      );
      ctx.closePath();
      ctx.fill();

      // Small "v⃗" label next to arrowhead
      ctx.font = `italic bold ${Math.max(11, Math.round(width * 0.022))}px Georgia, serif`;
      ctx.fillText('v⃗', endVx + 5, endVy - 4);
      ctx.restore();
    } else if (ef.type === 'cloud_drift') {
      // Subtle drifting ink breeze lines & cloud contour motion
      const lines = 4;
      ctx.lineWidth = Math.max(1.2, Math.min(2.0, width * 0.0028));
      for (let i = 0; i < lines; i++) {
        const u = (elapsedSec * 0.32 + i / lines) % 1;
        const fade = Math.sin(u * Math.PI);
        const lx = x0 + bw * (1 - u * 0.85);
        const ly = y0 + ((i + 1) / (lines + 1)) * bh;
        const segW = Math.max(14, bw * 0.18);
        ctx.globalAlpha = 0.45 * fade;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.quadraticCurveTo(lx - segW * 0.5, ly - 3, lx - segW, ly);
        ctx.stroke();
      }
    } else if (ef.type === 'flow_arrow') {
      // Animated ink chevrons/pulses traveling along the arrow direction
      const angleRad = ((ef.angleDeg ?? 180) * Math.PI) / 180;
      const cosA = Math.cos(angleRad);
      const sinA = Math.sin(angleRad);
      const span = Math.max(bw, bh) * 0.75;
      ctx.lineWidth = Math.max(1.8, Math.min(3.0, width * 0.004));
      for (let i = 0; i < 3; i++) {
        const u = (elapsedSec * 0.65 + i / 3) % 1;
        const fade = Math.sin(u * Math.PI);
        const d = (u - 0.5) * span;
        const px = cx + cosA * d;
        const py = cy + sinA * d;
        const perpX = -sinA;
        const perpY = cosA;
        const wing = Math.max(5, Math.min(9, span * 0.12));
        ctx.globalAlpha = 0.8 * fade;
        ctx.beginPath();
        ctx.moveTo(px - cosA * wing + perpX * wing * 0.75, py - sinA * wing + perpY * wing * 0.75);
        ctx.lineTo(px + cosA * 2, py + sinA * 2);
        ctx.lineTo(px - cosA * wing - perpX * wing * 0.75, py - sinA * wing - perpY * wing * 0.75);
        ctx.stroke();
      }
    } else {
      // Default subtle ink sparkles / motion accents
      for (let i = 0; i < 5; i++) {
        const phase = elapsedSec * 2.4 + i * 1.3;
        const pulse = Math.max(0, Math.sin(phase));
        const sx = x0 + ((i * 37 + 19) % 80 + 10) * 0.01 * bw;
        const sy = y0 + ((i * 53 + 23) % 80 + 10) * 0.01 * bh;
        const r = 3 + pulse * 4;
        ctx.globalAlpha = 0.65 * pulse;
        ctx.beginPath();
        ctx.moveTo(sx - r, sy);
        ctx.lineTo(sx + r, sy);
        ctx.moveTo(sx, sy - r);
        ctx.lineTo(sx, sy + r);
        ctx.stroke();
      }
    }

    ctx.restore();
  }
}

/**
 * Synthesizes realistic, calming nature ambient sound (rain, flowing river/waterfall,
 * sea waves, soft wind) using pure Web Audio API so Smart Sketch animations have instant sound!
 */
export class SmartSketchAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private lfoTimer: number | null = null;
  private isPlaying = false;

  public start(soundscape: SmartSketchSoundscape): void {
    this.stop();
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx: AudioContext = new AudioCtx();
      this.ctx = ctx;
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.01, ctx.currentTime);
      master.gain.exponentialRampToValueAtTime(0.32, ctx.currentTime + 0.6);
      master.connect(ctx.destination);
      this.masterGain = master;
      this.isPlaying = true;

      // Create 3 seconds of stereo pink/brown noise buffer
      const bufLen = ctx.sampleRate * 3;
      const noiseBuf = ctx.createBuffer(2, bufLen, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const out = noiseBuf.getChannelData(ch);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < bufLen; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
          b6 = white * 0.115926;
        }
      }

      const addFilteredLayer = (
        type: BiquadFilterType,
        freq: number,
        q: number,
        level: number
      ): { filter: BiquadFilterNode; gain: GainNode } | null => {
        if (level <= 0.02) return null;
        const src = ctx.createBufferSource();
        src.buffer = noiseBuf;
        src.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = type;
        filter.frequency.value = freq;
        filter.Q.value = q;
        const g = ctx.createGain();
        g.gain.value = level;
        src.connect(filter);
        filter.connect(g);
        g.connect(master);
        src.start();
        return { filter, gain: g };
      };

      const crunchLv = soundscape.crunch ?? 0;
      const whooshLv = soundscape.whoosh ?? 0;
      const hasActionSound = crunchLv > 0.05 || whooshLv > 0.05;

      const rainLv = soundscape.rain ?? (hasActionSound ? 0 : 0.6);
      const riverLv = soundscape.river ?? (hasActionSound ? 0 : 0.5);
      const wavesLv = soundscape.waves ?? (hasActionSound ? 0 : 0.4);
      const windLv = soundscape.wind ?? (hasActionSound ? 0 : 0.25);

      // Rain: crisp high-mid bandpass patter
      addFilteredLayer('bandpass', 2400, 0.7, rainLv * 0.45);
      // River / Waterfall: warm babbling low-mid flow
      const riverNode = addFilteredLayer('bandpass', 580, 1.1, riverLv * 0.55);
      // Sea Waves: slow surging lowpass swell
      const wavesNode = addFilteredLayer('lowpass', 340, 0.8, wavesLv * 0.5);
      // Gentle Breeze
      const windNode = addFilteredLayer('bandpass', 420, 2.2, windLv * 0.3);

      // Helper to schedule a realistic crisp apple/food crunch burst (or soft chew) at audioTime t0
      const scheduleCrunchBurst = (t0: number, isBigBite: boolean, level: number) => {
        if (!this.ctx || !this.masterGain) return;
        const grains = isBigBite ? 14 : 7;
        const spanSec = isBigBite ? 0.19 : 0.12;
        for (let g = 0; g < grains; g++) {
          const gt = t0 + (g / grains) * spanSec + Math.random() * 0.012;
          const dur = isBigBite ? 0.024 + Math.random() * 0.018 : 0.02 + Math.random() * 0.014;
          const src = this.ctx.createBufferSource();
          src.buffer = noiseBuf;
          const offset = Math.random() * 2.2;

          const bp = this.ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(
            isBigBite ? 1150 + Math.random() * 1950 : 680 + Math.random() * 1150,
            gt
          );
          bp.Q.setValueAtTime(isBigBite ? 1.8 : 1.4, gt);

          const env = this.ctx.createGain();
          const peak = (isBigBite ? 1.35 : 0.78) * level * (0.65 + 0.35 * Math.random());
          env.gain.setValueAtTime(0.001, gt);
          env.gain.linearRampToValueAtTime(peak, gt + 0.004);
          env.gain.exponentialRampToValueAtTime(0.001, gt + dur);

          src.connect(bp);
          bp.connect(env);
          env.connect(this.masterGain);
          src.start(gt, offset, dur + 0.01);
        }
      };

      // Helper to schedule a soft motion whoosh at audioTime t0
      const scheduleWhoosh = (t0: number, level: number) => {
        if (!this.ctx || !this.masterGain) return;
        const src = this.ctx.createBufferSource();
        src.buffer = noiseBuf;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.setValueAtTime(2.0, t0);
        bp.frequency.setValueAtTime(240, t0);
        bp.frequency.exponentialRampToValueAtTime(780, t0 + 0.35);
        bp.frequency.exponentialRampToValueAtTime(280, t0 + 0.85);

        const env = this.ctx.createGain();
        env.gain.setValueAtTime(0.001, t0);
        env.gain.linearRampToValueAtTime(0.45 * level, t0 + 0.25);
        env.gain.exponentialRampToValueAtTime(0.001, t0 + 0.85);

        src.connect(bp);
        bp.connect(env);
        env.connect(this.masterGain);
        src.start(t0, Math.random() * 1.5, 0.9);
      };

      // Schedule initial cycle immediately if crunch or whoosh is active
      if (crunchLv > 0.05) {
        const now0 = ctx.currentTime + 0.05;
        scheduleCrunchBurst(now0 + 0.28, true, crunchLv); // Big Bite ("ΚΡΑΤΣ!")
        scheduleCrunchBurst(now0 + 0.78, false, crunchLv); // Chew 1
        scheduleCrunchBurst(now0 + 1.28, false, crunchLv); // Chew 2
        scheduleCrunchBurst(now0 + 1.78, false, crunchLv); // Chew 3
      } else if (whooshLv > 0.05) {
        scheduleWhoosh(ctx.currentTime + 0.1, whooshLv);
      }

      let tick = 0;
      let lastCrunchCycle = 0;
      let lastWhooshCycle = 0;
      const startAudioTime = ctx.currentTime;

      this.lfoTimer = window.setInterval(() => {
        if (!this.ctx || !this.isPlaying) return;
        tick += 0.15;
        const now = this.ctx.currentTime;
        const elapsed = now - startAudioTime;

        if (crunchLv > 0.05) {
          const cycleIdx = Math.floor(elapsed / 2.2);
          if (cycleIdx > lastCrunchCycle) {
            lastCrunchCycle = cycleIdx;
            const cycleBase = startAudioTime + cycleIdx * 2.2;
            scheduleCrunchBurst( Math.max(now + 0.02, cycleBase + 0.28), true, crunchLv);
            scheduleCrunchBurst( Math.max(now + 0.45, cycleBase + 0.78), false, crunchLv);
            scheduleCrunchBurst( Math.max(now + 0.95, cycleBase + 1.28), false, crunchLv);
            scheduleCrunchBurst( Math.max(now + 1.45, cycleBase + 1.78), false, crunchLv);
          }
        } else if (whooshLv > 0.05) {
          const wCycle = Math.floor(elapsed / 3.0);
          if (wCycle > lastWhooshCycle) {
            lastWhooshCycle = wCycle;
            scheduleWhoosh(now + 0.05, whooshLv);
          }
        }

        if (riverNode) {
          riverNode.filter.frequency.setTargetAtTime(520 + Math.sin(tick * 2.3) * 110, now, 0.12);
        }
        if (wavesNode) {
          wavesNode.gain.gain.setTargetAtTime(
            wavesLv * (0.28 + 0.25 * (0.5 + 0.5 * Math.sin(tick * 0.7))),
            now,
            0.2
          );
        }
        if (windNode) {
          windNode.filter.frequency.setTargetAtTime(360 + Math.sin(tick * 0.5) * 140, now, 0.2);
        }
      }, 150);
    } catch {
      // Ignore Web Audio autoplay restrictions
    }
  }

  public stop(): void {
    this.isPlaying = false;
    if (this.lfoTimer !== null) {
      window.clearInterval(this.lfoTimer);
      this.lfoTimer = null;
    }
    if (this.ctx) {
      try {
        this.ctx.close();
      } catch {
        // ignore
      }
      this.ctx = null;
      this.masterGain = null;
    }
  }
}

