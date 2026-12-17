import {
  beginLogicalGeminiOperation,
  callGeminiViaCloudProxy,
  finishLogicalGeminiOperation,
  GEMINI_CLOUD_PROXY_SENTINEL,
  readStoredUserByokGeminiKey,
} from '../../services/ai/geminiClientProxy';
import { normalizeGreekSearchText } from '../../utils/search/greekSmartNotebookSearch';

export type NativeSimCategory = 'circuits' | 'springs' | 'forces' | 'heat' | 'atoms' | 'gravity';

export interface NativeSimVariantOption {
  id: string;
  labelEl: string;
  labelEn: string;
  category: NativeSimCategory;
}

export interface NativeSimMatch {
  category: NativeSimCategory;
  nameEl: string;
  nameEn: string;
  variants: NativeSimVariantOption[];
}

export interface AiAnimationControlSpec {
  id: string;
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  unit?: string;
}

export interface GeneratedAiAnimation {
  title: string;
  subtitle: string;
  htmlDoc: string;
  modelUsed: string;
}

interface RawAiAnimationPlan {
  title?: string;
  subtitle?: string;
  controls?: AiAnimationControlSpec[];
  initCode?: string;
  drawCode?: string;
}

/**
 * Matches a topic title against ExplainBoards' built-in 120Hz native physics/chemistry simulations
 * and proposes smart clarifying variants (e.g. Vertical Spring vs Horizontal Spring vs Pendulum).
 */
export function matchNativeSimulationForTopic(
  rawTitle: string,
  _locale: 'el' | 'en'
): NativeSimMatch | null {
  const norm = normalizeGreekSearchText(rawTitle || '');
  if (!norm || norm.length < 2) return null;

  const has = (words: string[]) => words.some((w) => norm.includes(normalizeGreekSearchText(w)));

  // 1. Oscillations, Springs & Pendulum
  if (has(['ταλαντωσ', 'ελατηρ', 'αρμονικ', 'hooke', 'oscillat', 'spring', 'εκκρεμ', 'pendulum'])) {
    const isPendulumPrimary = has(['εκκρεμ', 'pendulum']);
    return {
      category: isPendulumPrimary ? 'forces' : 'springs',
      nameEl: isPendulumPrimary ? 'Εκκρεμές & Ταλαντώσεις' : 'Ταλαντώσεις & Ελατήρια',
      nameEn: isPendulumPrimary ? 'Pendulum & Oscillations' : 'Springs & Oscillations',
      variants: [
        { id: 'vertical-spring', labelEl: 'Κατακόρυφο Ελατήριο', labelEn: 'Vertical Spring', category: 'springs' },
        { id: 'horizontal-spring', labelEl: 'Οριζόντιο Ελατήριο', labelEn: 'Horizontal Spring', category: 'springs' },
        { id: 'simple-pendulum', labelEl: 'Απλό Εκκρεμές', labelEn: 'Simple Pendulum', category: 'forces' },
      ],
    };
  }

  // 2. Heat, Boiling, Melting, Phase Changes
  if (has(['βρασμ', 'τηξ', 'πηξ', 'θερμοτητ', 'θερμοκρασ', 'θερμικ', 'εξατμισ', 'boil', 'melt', 'freez', 'heat', 'thermal', 'calorim'])) {
    return {
      category: 'heat',
      nameEl: 'Θερμότητα & Αλλαγές Φάσης',
      nameEn: 'Heat & Phase Changes',
      variants: [
        { id: 'boiling', labelEl: 'Βρασμός Νερού', labelEn: 'Water Boiling', category: 'heat' },
        { id: 'melting', labelEl: 'Τήξη & Πήξη', labelEn: 'Melting & Freezing', category: 'heat' },
        { id: 'thermal-eq', labelEl: 'Θερμική Ισορροπία', labelEn: 'Thermal Equilibrium', category: 'heat' },
      ],
    };
  }

  // 3. Electric Circuits & Ohm's Law
  if (has(['κυκλωμ', 'ηλεκτρικ', 'ρευμα', 'αντιστασ', 'ωμ', 'ohm', 'ταση', 'μπαταρ', 'circuit', 'resistor', 'voltage', 'current'])) {
    return {
      category: 'circuits',
      nameEl: 'Ηλεκτρικά Κυκλώματα',
      nameEn: 'Electric Circuits',
      variants: [
        { id: 'ohm-simple', labelEl: 'Απλό Κύκλωμα (Ohm)', labelEn: 'Simple Circuit (Ohm)', category: 'circuits' },
        { id: 'series', labelEl: 'Αντιστάσεις σε Σειρά', labelEn: 'Series Resistors', category: 'circuits' },
        { id: 'parallel', labelEl: 'Παράλληλη Σύνδεση', labelEn: 'Parallel Circuit', category: 'circuits' },
      ],
    };
  }

  // 4. Gravity & Orbits
  if (has(['βαρυτητ', 'τροχια', 'πλανητ', 'δορυφορ', 'κεπλερ', 'kepler', 'gravity', 'orbit', 'planet', 'satellite'])) {
    return {
      category: 'gravity',
      nameEl: 'Βαρύτητα & Τροχιές',
      nameEn: 'Gravity & Orbits',
      variants: [
        { id: 'circular-orbit', labelEl: 'Κυκλική Τροχιά', labelEn: 'Circular Orbit', category: 'gravity' },
        { id: 'elliptical-orbit', labelEl: 'Ελλειπτική Τροχιά', labelEn: 'Elliptical Orbit', category: 'gravity' },
      ],
    };
  }

  // 5. Forces, Newton's Laws, Inclined Plane, Friction
  if (has(['δυναμ', 'νευτων', 'κεκλιμεν', 'τριβ', 'τροχαλ', 'αδρανει', 'newton', 'force', 'inclined', 'friction', 'pulley'])) {
    return {
      category: 'forces',
      nameEl: 'Δυνάμεις & Μηχανική',
      nameEn: 'Forces & Mechanics',
      variants: [
        { id: 'inclined-plane', labelEl: 'Κεκλιμένο Επίπεδο', labelEn: 'Inclined Plane', category: 'forces' },
        { id: 'horizontal-friction', labelEl: 'Κίνηση με Τριβή', labelEn: 'Friction Motion', category: 'forces' },
        { id: 'newton-first', labelEl: '1ος / 2ος Νόμος Νεύτωνα', labelEn: "Newton's Laws", category: 'forces' },
      ],
    };
  }

  // 6. Atoms & Molecules
  if (has(['ατομ', 'ηλεκτρον', 'πρωτον', 'μορι', 'δεσμ', 'bohr', 'atom', 'electron', 'molecule', 'bond'])) {
    return {
      category: 'atoms',
      nameEl: 'Άτομα & Μόρια',
      nameEn: 'Atoms & Molecules',
      variants: [
        { id: 'bohr-atom', labelEl: 'Πρότυπο Bohr', labelEn: 'Bohr Atom Model', category: 'atoms' },
        { id: 'molecule-bond', labelEl: 'Μοριακός Δεσμός', labelEn: 'Molecular Bond', category: 'atoms' },
      ],
    };
  }

  return null;
}

function buildAnimationPrompt(title: string, variantLabel: string | undefined, locale: 'el' | 'en'): string {
  const fullTopic = variantLabel ? `${title} (${variantLabel})` : title;
  const langRule =
    locale === 'el'
      ? 'CRITICAL LANGUAGE RULE: Write title, subtitle, control labels, and ALL canvas text labels in natural GREEK using ONLY native Greek Unicode letters (Α-Ω, α-ω, ά, έ, ή, ί, ό, ύ, ώ). NEVER write Greeklish!'
      : 'Write title, subtitle, control labels, and ALL canvas text labels in clear, concise ENGLISH.';

  return `You are an expert interactive STEM educator and HTML5 Canvas animation programmer creating an interactive classroom animation for the topic: "${fullTopic}".

${langRule}

Return ONLY valid JSON (no markdown fences, no commentary) matching this exact schema:
{
  "title": "Short clean title (max 42 chars)",
  "subtitle": "1 concise educational explanation line (max 95 chars)",
  "controls": [
    { "id": "p1", "label": "Short Greek/English parameter name (max 18 chars)", "min": 1, "max": 5, "step": 1, "value": 3, "unit": "" },
    { "id": "p2", "label": "Optional 2nd parameter (max 18 chars)", "min": 10, "max": 100, "step": 5, "value": 50, "unit": "%" }
  ],
  "initCode": "Optional JS body executed ONCE with (state, W, H) to initialize particle arrays or constants on the 'state' object.",
  "drawCode": "JS body executed every animation frame with (ctx, W, H, t, dt, params, state) where W (~620) and H (~340) are CSS pixels, t is elapsed seconds, dt is frame delta seconds (<=0.05), params is { p1: number, p2: number, ... }, and state is a persistent object."
}

CRITICAL DESIGN & CODE RULES:
1. Background is ALREADY transparent over Warm Studio grid paper — DO NOT fill an opaque white/black background rect! Draw directly on the transparent canvas.
2. CLEAN VISUAL-FIRST CANVAS (NO CLUTTERED TEXT INSIDE THE ANIMATION!):
   - NEVER draw big titles, headers, multi-line readouts, equations, or paragraphs inside the canvas (the UI ALREADY shows the title at the top and the explanation in the bottom subtitle bar!).
   - Keep the canvas 95% pure visual animation. At most 2–4 tiny, crisp 1-word labels (e.g. "Δεσμός", "Κοιλία", "O₂", "H₂O", "F") using small 11px font (ctx.font = '600 11px sans-serif') placed ONLY in empty whitespace — NEVER overlapping the curves, particles, or shapes!
3. Use crisp textbook colors: deep navy ink (#1b2a4a) for outlines, cobalt blue (#2563eb), coral red (#dc2626), emerald (#059669), warm amber (#d97706), and soft pastel fills (#dbeafe, #fed7aa, #dcfce7, #fef08a).
4. Make the animation GENUINELY EDUCATIONAL, SMOOTH, and INTERACTIVE:
   - Changing params.p1 (and params.p2 if present) MUST visibly change the physics/speed/frequency/harmonics/intensity in real time!
   - Keep all drawing comfortably inside x = 28..W-28, y = 24..H-42 (leave bottom 42px clear for the floating subtitle bar!) so nothing is ever clipped.
5. Keep initCode and drawCode 100% pure synchronous Canvas 2D JavaScript (no DOM access, no fetch, no alert, no eval, no external images).
6. Provide 1 or 2 meaningful controls (max 2).`;
}

function escapeHtmlAttr(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildSandboxedAnimationHtml(
  plan: RawAiAnimationPlan,
  fallbackTitle: string,
  locale: 'el' | 'en'
): string {
  const safeTitle = (plan.title || fallbackTitle).trim();
  const safeSubtitle = (plan.subtitle || '').trim();
  const controls = Array.isArray(plan.controls)
    ? plan.controls
        .slice(0, 2)
        .filter((c) => c && typeof c.id === 'string' && c.id.trim().length > 0)
        .map((c) => ({
          id: c.id.replace(/[^a-zA-Z0-9_]/g, '') || 'p1',
          label: String(c.label || 'Παράμετρος').slice(0, 24),
          min: Number.isFinite(Number(c.min)) ? Number(c.min) : 1,
          max: Number.isFinite(Number(c.max)) ? Number(c.max) : 10,
          step: Number.isFinite(Number(c.step)) && Number(c.step) > 0 ? Number(c.step) : 1,
          value: Number.isFinite(Number(c.value)) ? Number(c.value) : 5,
          unit: String(c.unit || '').slice(0, 8),
        }))
    : [];

  const initCode = typeof plan.initCode === 'string' ? plan.initCode : '';
  const drawCode = typeof plan.drawCode === 'string' ? plan.drawCode : '';
  const isEl = locale === 'el';

  const serializedConfig = JSON.stringify({
    controls,
    initCode,
    drawCode,
    playLabel: isEl ? '▶ Συνέχεια' : '▶ Play',
    pauseLabel: isEl ? '⏸ Παύση' : '⏸ Pause',
  }).replace(/<\/script/gi, '<\\/script');

  return `<!DOCTYPE html>
<html lang="${isEl ? 'el' : 'en'}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 100%;
      height: 100%;
      overflow: hidden;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: transparent !important;
      color: #1b2a4a;
      display: flex;
      flex-direction: column;
    }
    .stage-wrap {
      flex: 1 1 auto;
      position: relative;
      min-height: 0;
      background: transparent;
    }
    canvas {
      width: 100%;
      height: 100%;
      display: block;
      background: transparent;
    }
    .subtitle {
      position: absolute;
      left: 12px;
      right: 12px;
      bottom: 8px;
      font-size: 11.5px;
      color: #1e293b;
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.58) 0%, rgba(244, 247, 252, 0.34) 100%);
      backdrop-filter: blur(18px) saturate(200%);
      -webkit-backdrop-filter: blur(18px) saturate(200%);
      border: 1px solid rgba(255, 255, 255, 0.88);
      box-shadow: 0 6px 18px -8px rgba(27, 42, 74, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.96);
      border-radius: 9px;
      padding: 4px 10px;
      pointer-events: none;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .bar {
      flex: 0 0 auto;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 8px 12px;
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.52) 0%, rgba(241, 245, 252, 0.28) 100%);
      backdrop-filter: blur(24px) saturate(210%);
      -webkit-backdrop-filter: blur(24px) saturate(210%);
      border-top: 1px solid rgba(255, 255, 255, 0.82);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.96), 0 -4px 18px -10px rgba(27, 42, 74, 0.12);
      font-size: 12px;
    }
    .btn-group { display: flex; align-items: center; gap: 6px; }
    button {
      border: 1px solid rgba(255, 255, 255, 0.92);
      border-radius: 8px;
      padding: 4px 10px;
      font-size: 11.5px;
      font-weight: 700;
      cursor: pointer;
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.72) 0%, rgba(248, 250, 252, 0.48) 100%);
      backdrop-filter: blur(14px) saturate(180%);
      -webkit-backdrop-filter: blur(14px) saturate(180%);
      box-shadow: 0 3px 10px -4px rgba(27, 42, 74, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.96);
      color: #1b2a4a;
      transition: background 0.15s, transform 0.1s;
    }
    button.primary {
      background: linear-gradient(180deg, rgba(35, 73, 120, 0.92) 0%, rgba(27, 42, 74, 0.95) 100%);
      border-color: rgba(255, 255, 255, 0.35);
      box-shadow: 0 4px 12px -4px rgba(27, 42, 74, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.32);
      color: #ffffff;
    }
    button.primary:hover { background: #234978; }
    button:hover:not(.primary) { background: rgba(255, 255, 255, 0.88); }
    .sliders {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      padding: 4px 10px;
      border-radius: 8px;
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.66) 0%, rgba(248, 250, 252, 0.42) 100%);
      backdrop-filter: blur(14px) saturate(180%);
      -webkit-backdrop-filter: blur(14px) saturate(180%);
      border: 1px solid rgba(255, 255, 255, 0.90);
      box-shadow: 0 3px 10px -5px rgba(27, 42, 74, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.96);
    }
    label { display: flex; align-items: center; gap: 6px; font-weight: 600; font-size: 11.5px; }
    input[type="range"] { width: 88px; accent-color: #234978; cursor: pointer; }
    .val { font-family: ui-monospace, monospace; font-weight: 700; color: #234978; min-width: 34px; }
    .err {
      position: absolute;
      inset: 14px;
      display: none;
      align-items: center;
      justify-content: center;
      text-align: center;
      font-size: 12px;
      color: #b91c1c;
      background: rgba(254, 242, 242, 0.92);
      border: 1px solid #fecaca;
      border-radius: 10px;
      padding: 12px;
    }
  </style>
</head>
<body>
  <div class="stage-wrap">
    <canvas id="c"></canvas>
    ${safeSubtitle ? `<div class="subtitle" title="${escapeHtmlAttr(safeSubtitle)}">${escapeHtmlAttr(safeSubtitle)}</div>` : ''}
    <div id="err" class="err"></div>
  </div>
  <div class="bar">
    <div class="btn-group">
      <button id="playBtn" class="primary">${isEl ? '⏸ Παύση' : '⏸ Pause'}</button>
      <button id="resetBtn">${isEl ? '↺ Επαναφορά' : '↺ Reset'}</button>
    </div>
    <div id="sliders" class="sliders"></div>
  </div>
  <script>
    (function() {
      const cfg = ${serializedConfig};
      const canvas = document.getElementById('c');
      const ctx = canvas.getContext('2d');
      const playBtn = document.getElementById('playBtn');
      const resetBtn = document.getElementById('resetBtn');
      const slidersEl = document.getElementById('sliders');
      const errEl = document.getElementById('err');

      const params = {};
      cfg.controls.forEach(ctrl => {
        params[ctrl.id] = ctrl.value;
        const lbl = document.createElement('label');
        const txt = document.createElement('span');
        txt.textContent = ctrl.label;
        const inp = document.createElement('input');
        inp.type = 'range';
        inp.min = String(ctrl.min);
        inp.max = String(ctrl.max);
        inp.step = String(ctrl.step);
        inp.value = String(ctrl.value);
        const readout = document.createElement('span');
        readout.className = 'val';
        readout.textContent = ctrl.value + (ctrl.unit || '');
        inp.addEventListener('input', () => {
          const v = Number(inp.value);
          params[ctrl.id] = v;
          readout.textContent = v + (ctrl.unit || '');
        });
        lbl.appendChild(txt);
        lbl.appendChild(inp);
        lbl.appendChild(readout);
        slidersEl.appendChild(lbl);
      });

      let W = 600, H = 320;
      let playing = true;
      let t = 0;
      let lastTs = performance.now();
      let state = {};
      let rafId = 0;

      function resize() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const rect = canvas.getBoundingClientRect();
        if (rect.width < 10 || rect.height < 10) return;
        W = rect.width;
        H = rect.height;
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      window.addEventListener('resize', resize);
      if (typeof ResizeObserver !== 'undefined') {
        new ResizeObserver(resize).observe(canvas.parentElement || canvas);
      }
      resize();

      // Enforce clean, crisp, non-oversized typography inside the canvas (max 11.5px, never stretched)
      const origFillText = ctx.fillText.bind(ctx);
      ctx.fillText = function(text, x, y, maxWidth) {
        const str = String(text ?? '');
        // Clamp any oversized font to crisp 11.5px sans-serif
        const m = String(ctx.font || '').match(/(\d+(?:\.\d+)?)px/);
        if (m && parseFloat(m[1]) > 12) {
          ctx.font = '600 11.5px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
        }
        if (maxWidth !== undefined) origFillText(str, x, y, maxWidth);
        else origFillText(str, x, y);
      };

      let initFn = null;
      let drawFn = null;
      try {
        if (cfg.initCode && cfg.initCode.trim()) {
          initFn = new Function('state', 'W', 'H', cfg.initCode);
        }
        drawFn = new Function('ctx', 'W', 'H', 't', 'dt', 'params', 'state', cfg.drawCode || '');
      } catch (e) {
        errEl.style.display = 'flex';
        errEl.textContent = 'Animation compile error: ' + (e && e.message ? e.message : String(e));
      }

      function runInit() {
        state = {};
        t = 0;
        if (initFn) {
          try { initFn(state, W, H); } catch (e) {}
        }
      }
      runInit();

      playBtn.addEventListener('click', () => {
        playing = !playing;
        playBtn.textContent = playing ? cfg.pauseLabel : cfg.playLabel;
      });
      resetBtn.addEventListener('click', runInit);

      window.addEventListener('message', (ev) => {
        const data = ev.data;
        if (!data || typeof data !== 'object') return;
        if (data.type === 'EB_CAPTURE_FRAME') {
          try {
            // Export pure transparent PNG so the snapshot blends seamlessly onto any notebook paper!
            const dataUrl = canvas.toDataURL('image/png');
            window.parent.postMessage({ type: 'EB_CAPTURED_FRAME', dataUrl, width: W, height: H }, '*');
          } catch (e) {}
        } else if (data.type === 'EB_PAUSE_ANIM') {
          playing = false;
          playBtn.textContent = cfg.playLabel;
        } else if (data.type === 'EB_RESUME_ANIM') {
          playing = true;
          playBtn.textContent = cfg.pauseLabel;
        }
      });

      function loop(now) {
        if (Math.abs(canvas.clientWidth - W) > 1 || Math.abs(canvas.clientHeight - H) > 1) {
          resize();
        }
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
        lastTs = now;
        if (playing) t += dt;
        if (drawFn) {
          try {
            ctx.clearRect(0, 0, W, H);
            drawFn(ctx, W, H, t, playing ? dt : 0, params, state);
          } catch (e) {
            errEl.style.display = 'flex';
            errEl.textContent = 'Animation runtime error: ' + (e && e.message ? e.message : String(e));
            return;
          }
        }
        rafId = requestAnimationFrame(loop);
      }
      rafId = requestAnimationFrame(loop);
      window.addEventListener('unload', () => cancelAnimationFrame(rafId));
    })();
  </script>
</body>
</html>`;
}

/**
 * Generates an interactive, classroom-ready HTML5 Canvas Animation for any STEM or Humanities topic
 * in the active UI language (`el` or `en`), packaged inside a secure Warm Studio sandboxed iframe doc.
 */
export async function generateInteractiveAiAnimation(args: {
  title: string;
  variantLabel?: string;
  locale: 'el' | 'en';
}): Promise<GeneratedAiAnimation | null> {
  const prompt = buildAnimationPrompt(args.title, args.variantLabel, args.locale);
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
                temperature: 0.2,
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
            const timer = window.setTimeout(() => ctrl.abort(), 24_000);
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
                    temperature: 0.2,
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
          const parsed = JSON.parse(cleaned) as RawAiAnimationPlan;
          if (!parsed || typeof parsed.drawCode !== 'string' || parsed.drawCode.trim().length < 40) {
            continue;
          }

          // Reject Greeklish when Greek locale is active
          if (args.locale === 'el') {
            const sample = `${parsed.title || ''} ${parsed.subtitle || ''} ${(parsed.controls || [])
              .map((c) => c.label || '')
              .join(' ')}`;
            const greekChars = (sample.match(/[Α-Ωα-ωάέήίόύώΆΈΉΊΌΎΏ]/g) || []).length;
            if (greekChars < 6) {
              continue;
            }
          }

          // Quick syntax verification of drawCode before accepting
          try {
            new Function('ctx', 'W', 'H', 't', 'dt', 'params', 'state', parsed.drawCode);
            if (parsed.initCode && parsed.initCode.trim()) {
              new Function('state', 'W', 'H', parsed.initCode);
            }
          } catch {
            continue;
          }

          const htmlDoc = buildSandboxedAnimationHtml(parsed, args.title, args.locale);
          void import('../../features/admin/services/trafficService').then((m) =>
            m.trackAiAction('sim')
          );
          return {
            title: (parsed.title || args.title).trim(),
            subtitle: (parsed.subtitle || '').trim(),
            htmlDoc,
            modelUsed: modelName,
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
