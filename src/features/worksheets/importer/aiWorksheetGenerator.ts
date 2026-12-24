import {
  beginLogicalGeminiOperation,
  callGeminiViaCloudProxy,
  finishLogicalGeminiOperation,
  readStoredUserByokGeminiKey,
} from '../../../services/ai/geminiClientProxy';
import { resolveSmartEmbedUrl } from '../types';
import {
  getPedagogicalStrategySpec,
  SKILL_TAG_SPECS,
  WORK_MODE_SPECS,
  type WorksheetPedagogicalStrategy,
  type WorksheetSkillTag,
  type WorksheetWorkMode,
} from '../pedagogicalStrategies';
import { buildPhetSimUrl, findCandidatePhetSims, PHET_SIM_CATALOG, type PhetSimEntry } from './phetSimCatalog';
import type { RawWorksheetDocument, WorksheetDraftItem } from './types';

/**
 * AI Worksheet Generator — creates a NEW interactive worksheet from a topic and/or a textbook
 * link, using ONLY our existing worksheet blocks (Πολλαπλής, Σ/Λ, Κενά, Υπόθεση, Πίνακας +
 * Διάγραμμα, PhET embed, Ανοιχτή). Outputs the same `WorksheetDraftItem[]` consumed by the
 * existing preview modal & notebook builder, so the teacher always reviews before inserting.
 *
 * Quality guards (from a real test on «Φυσική Β' Γυμνασίου – 4.1 Πίεση»):
 * - MCQ correct answers are re-positioned so they never cluster on the same letter.
 * - PhET sims come only from a curated whitelist with explicit «fits / NOT for» notes.
 * - Strict «this section only» instruction + warnings for detected weak spots.
 * - Student table columns are always empty (never leak the answer key into the cells).
 */

export interface AiWorksheetGenerateRequest {
  topic: string;
  gradeLabel: string;
  sourceUrl?: string;
  mcqCount: number;
  trueFalseCount: number;
  clozeCount: number;
  includeHypothesis: boolean;
  includeTableGraph: boolean;
  includeSimulation: boolean;
  includeOpenQuestion: boolean;
  pedagogicalStrategy?: WorksheetPedagogicalStrategy;
  targetSkills?: WorksheetSkillTag[];
  workMode?: WorksheetWorkMode;
  autoConfigureAlbert?: boolean;
  locale: 'el' | 'en';
}

const GENERATE_MODEL_CHAIN = [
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


function makeDraftId(kind: string, idx: number): string {
  return `gen-${kind}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
}

function normalizeForCompare(s: string): string {
  return (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N} ]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function shuffleInPlace<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

async function fetchLessonPageTextViaServer(
  url: string
): Promise<{ ok: boolean; title?: string; text?: string; error?: string }> {
  try {
    const { auth, cloudFunctions, httpsCallable } = await import('../../../firebase');
    if (!auth.currentUser) {
      return { ok: false, error: 'Συνδέσου για να διαβαστεί το link του μαθήματος.' };
    }
    const callable = httpsCallable<
      { url: string },
      { ok: boolean; title?: string; text?: string; error?: string }
    >(cloudFunctions, 'fetchLessonPageText', { timeout: 30_000 });
    const res = await callable({ url });
    return res.data || { ok: false, error: 'Κενή απάντηση.' };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Αδυναμία ανάγνωσης της σελίδας.' };
  }
}

export function buildGeneratePrompt(
  req: AiWorksheetGenerateRequest,
  sectionTitle: string,
  sourceText: string,
  candidateSims: PhetSimEntry[]
): string {
  const lang = req.locale === 'el' ? 'Greek' : 'English';
  const structure: string[] = [];
  structure.push('- 1 "section-header" (worksheet intro title) + 1 short "text" with 1–2 sentences of goals/instructions');
  if (req.mcqCount > 0) structure.push(`- ${req.mcqCount} "multiple-choice" (exactly 4 options each)`);
  if (req.trueFalseCount > 0) structure.push(`- ${req.trueFalseCount} "true-false" (mix of true AND false statements)`);
  if (req.clozeCount > 0) structure.push(`- ${req.clozeCount} "cloze-drag"`);
  if (req.includeHypothesis) structure.push('- 1 "hypothesis-puzzle" (only if the topic has a clear cause→effect relation between two quantities)');
  if (req.includeTableGraph) structure.push('- 1 "data-table" + 1 "graph" right after it (only if the topic has a measurable quantitative relation)');
  if (req.includeSimulation) structure.push('- 1 "embed" with the MOST RELEVANT simulation from ALLOWED SIMULATIONS (set "simFit")');
  if (req.includeOpenQuestion) structure.push('- 1 "open-response" (explain / justify / everyday application)');

  const simsList =
    candidateSims.length > 0
      ? candidateSims
          .map(
            (s) =>
              `- simId "${s.id}": ${s.titleEl} — ΚΑΤΑΛΛΗΛΗ ΓΙΑ: ${s.fitsEl}${s.notForEl ? ` — ${s.notForEl}` : ''}`
          )
          .join('\n')
      : '- (καμία κατάλληλη προσομοίωση — ΜΗΝ βάλεις embed)';

  const sourceBlock = sourceText
    ? `\nSOURCE TEXT FROM THE SCHOOL TEXTBOOK PAGE («${sectionTitle || req.topic}»):\n"""\n${sourceText}\n"""\n`
    : '';

  const strategySpec = getPedagogicalStrategySpec(req.pedagogicalStrategy);
  const workModeSpec = WORK_MODE_SPECS[req.workMode === 'group' ? 'group' : 'individual'];
  const skillsStr =
    req.targetSkills && req.targetSkills.length > 0
      ? req.targetSkills.map((s) => `${s} (${SKILL_TAG_SPECS[s]?.labelEl || s})`).join(', ')
      : 'conceptual, procedural, deductive';

  const pedagogyBlock = `\nPEDAGOGICAL TARGETING (CRITICAL — shape every question around this):
- ${strategySpec ? strategySpec.generatorDirective : 'INSTRUCTIONAL STRATEGY: Balanced Inquiry & Conceptual Understanding.'}
- ${workModeSpec.generatorDirective}
- TARGET SKILLS TO DEVELOP: ${skillsStr}.
- For every closed-ended question (multiple-choice, true-false, cloze-drag, hypothesis-puzzle), set "skillTag" to one of: "conceptual" | "procedural" | "deductive" | "experimental" | "transfer" | "critical_thinking" | "creativity" | "collaboration" | "communication".${
    req.autoConfigureAlbert !== false
      ? `
- ALBERT SCAFFOLDING: Assign "helpMode": "hint" (with a 1-sentence non-spoiling "hintText") on 1–2 medium questions, "helpMode": "agent" (with a brief guiding "hintText" describing what Albert should emphasize) on 1–2 challenging/reasoning/calculation questions, and "helpMode": "none" on easy recall questions.`
      : ''
  }\n`;

  return `You are an experienced ${lang}-speaking secondary-school STEM teacher. Create a NEW interactive worksheet for students.

CLASS / COURSE: ${req.gradeLabel || '(not specified)'}
TOPIC / SECTION: ${req.topic || sectionTitle}
${sourceBlock}${pedagogyBlock}
SCOPE RULES (very important):
1. ${sourceText ? `Use ONLY concepts, definitions, units and examples that belong to the section «${sectionTitle || req.topic}» of the source text. The page may also contain a chapter introduction or other sections — IGNORE concepts that belong to other sections (e.g. if the section is "4.1 Πίεση", do NOT ask about υδροστατική / ατμοσφαιρική πίεση / άνωση which are later sections).` : `Stay strictly at the level and curriculum of "${req.gradeLabel}" for this topic. Do not introduce concepts from later chapters.`}
2. Use the textbook's own wording for definitions and the exact SI units.
3. Write everything in ${lang}. Keep each question short and clear for the students' age.

QUALITY RULES:
- title (ALL blocks): NEVER prefix "title" with numbers like "Ερώτηση 1", "Άσκηση 2", "Question 3" — the app numbers blocks automatically! Always use a short 2–5 word descriptive topic label instead (e.g. "Ορισμός Πίεσης", "Μονάδα S.I.", "Χιονοπέδιλα", "Υπολογισμός Πίεσης", "Εφαρμογή: Μαχαίρια").
- multiple-choice: 4 plausible options of similar length; distractors must be typical student misconceptions. NEVER include two options that are simple negations of each other ("είναι …" / "δεν είναι …"). Put the correct option at index 0 (it will be shuffled automatically).
- true-false: concrete statements, avoid "πάντα/ποτέ" tricks; balance true and false.
- cloze-drag: one sentence with 1–3 blanks written as [correct word]; plus 2–3 wrong "clozeDistractors" from the same topic.
- hypothesis-puzzle: "hypothesisSentence" MUST follow EXACTLY the pattern "Όταν <αυξάνεται|μειώνεται> <quantity A>, τότε <αυξάνεται|μειώνεται|μένει σταθερή> <quantity B>" (single clause, no extra words), plus 2 wrong "hypothesisVerbAlts" (e.g. ["μειώνεται","μένει σταθερή"]) and 1 wrong "hypothesisVariableAlts" (another quantity).
- data-table: 3 columns max; the GIVEN columns contain numbers (locked), the STUDENT column is left EMPTY "" in "tableRows"; put the correct student values in "tableAnswerKey" (same shape as tableRows). Use realistic school-lab numbers with units in the headers, e.g. "Εμβαδόν A (m²)". 4–5 rows.
- graph: x = the varied given quantity column, y = the student column; set graphXColIdx / graphYColIdx (0-based columns of the table) and axis labels with units.
- embed: choose the "simId" ONLY from ALLOWED SIMULATIONS below — the one closest to THIS section. Set "simFit": "exact" if it directly teaches this section, or "partial" if it covers a closely related concept (e.g. "Υπό Πίεση" for solid pressure). Write a 1-sentence "bodyText" telling students what to explore in it for THIS section. Omit the embed ONLY if no simulation is even related.

ALLOWED SIMULATIONS:
${simsList}

REQUIRED STRUCTURE (in this order, skip items that do not fit the topic rather than forcing them):
${structure.join('\n')}

Return ONLY raw JSON:
{
  "title": "Worksheet title",
  "items": [
    {
      "kind": "section-header" | "text" | "multiple-choice" | "true-false" | "cloze-drag" | "hypothesis-puzzle" | "data-table" | "graph" | "embed" | "open-response",
      "title": "Short label",
      "bodyText": "Question / statement / instruction",
      "options": ["correct", "wrong", "wrong", "wrong"],
      "correctBoolean": true,
      "clozeTemplate": "Sentence with [correct word]",
      "clozeDistractors": ["wrong1", "wrong2"],
      "hypothesisSentence": "Όταν αυξάνεται …, τότε μειώνεται …",
      "hypothesisVerbAlts": ["…", "…"],
      "hypothesisVariableAlts": ["…"],
      "tableColumns": ["…", "…", "…"],
      "tableRows": [["…", "…", ""]],
      "tableLockedCols": [true, true, false],
      "tableAnswerKey": [["…", "…", "…"]],
      "graphXLabel": "…", "graphYLabel": "…", "graphXColIdx": 1, "graphYColIdx": 2,
      "simId": "phet-…",
      "simFit": "exact" | "partial",
      "skillTag": "conceptual" | "procedural" | "deductive" | "experimental" | "transfer" | "critical_thinking" | "creativity" | "collaboration" | "communication",
      "helpMode": "none" | "hint" | "agent",
      "hintText": "Optional short non-spoiling guiding hint in ${lang}"
    }
  ]
}`;
}

function buildGenerationConfig(model: string): Record<string, unknown> {
  const base: Record<string, unknown> = {
    temperature: 0.35,
    responseMimeType: 'application/json',
    maxOutputTokens: 16384,
  };
  if (model.startsWith('gemini-4')) return { ...base, thinkingConfig: { thinkingLevel: 'low' } };
  if (model.includes('lite')) return base;
  return { ...base, thinkingConfig: { thinkingBudget: 1024 } };
}

/** Start the next model in the chain if the current ones have not answered within this time. */
const HEDGE_DELAY_MS = 9_000;
/** Per-model hard cap (free models sometimes hang until a long upstream timeout). */
const PER_MODEL_TIMEOUT_MS = 50_000;
const MAX_PARALLEL_ATTEMPTS = 3;

type AttemptResult =
  | { kind: 'ok'; parsed: any; model: string }
  | { kind: 'fail'; tag: string; error?: string }
  | { kind: 'fatal'; error: Error };

/**
 * Hedged Gemini cascade (keeps the project model order of Rule §6, but does NOT wait for a slow
 * or overloaded model to time out): the next model starts after `HEDGE_DELAY_MS` if nothing has
 * answered yet, up to 3 attempts in flight. The first valid worksheet wins. All attempts share one
 * `operationId`, so the server charges at most 1 AI quota unit.
 */
async function invokeGenerateCascade(
  prompt: string,
  onProgress?: (msg: string) => void
): Promise<{ parsed: any; model: string }> {
  const opId = beginLogicalGeminiOperation('worksheet_generate');
  const byokKey = readStoredUserByokGeminiKey();
  const contents = [{ role: 'user', parts: [{ text: prompt }] }];
  const tried: string[] = [];
  let lastError = 'Αδυναμία επικοινωνίας με το Gemini AI.';

  const acceptText = (txt: string, model: string): AttemptResult => {
    try {
      const parsed = parseJsonLoose(txt);
      if (Array.isArray(parsed?.items) && parsed.items.length >= 3) return { kind: 'ok', parsed, model };
      return { kind: 'fail', tag: `${model}:few-items` };
    } catch {
      return { kind: 'fail', tag: `${model}:bad-json` };
    }
  };

  const attempt = async (model: string): Promise<AttemptResult> => {
    const generationConfig = buildGenerationConfig(model);
    if (byokKey) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(byokKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contents, generationConfig }),
            signal: AbortSignal.timeout(PER_MODEL_TIMEOUT_MS),
          }
        );
        if (!res.ok) return { kind: 'fail', tag: `${model}:${res.status}` };
        const data = await res.json();
        const txt = (data?.candidates?.[0]?.content?.parts || [])
          .filter((p: any) => typeof p?.text === 'string' && !p.thought)
          .map((p: any) => p.text)
          .join('')
          .trim();
        return txt ? acceptText(txt, model) : { kind: 'fail', tag: `${model}:empty` };
      } catch {
        return { kind: 'fail', tag: `${model}:timeout` };
      }
    }

    const proxyRes = await callGeminiViaCloudProxy({
      model,
      contents,
      generationConfig,
      feature: 'worksheet_generate',
      operationId: opId,
      timeoutMs: PER_MODEL_TIMEOUT_MS,
    });
    if (proxyRes.ok && proxyRes.rawText) return acceptText(proxyRes.rawText.trim(), model);
    if (proxyRes.status === 401) {
      return { kind: 'fatal', error: new Error('Συνδέσου στον λογαριασμό σου για να δημιουργήσεις φύλλο με AI.') };
    }
    if (proxyRes.quotaError === 'ai_daily' || proxyRes.quotaError === 'ai_weekly') {
      return { kind: 'fatal', error: new Error('Έφτασες το όριο AI κλήσεων του πλάνου σου για σήμερα.') };
    }
    return { kind: 'fail', tag: `${model}:${proxyRes.status || 'err'}`, error: proxyRes.error };
  };

  const label = (m: string) => m.replace('gemini-', 'Gemini ').replace('-preview', '');

  try {
    return await new Promise<{ parsed: any; model: string }>((resolve, reject) => {
      let nextIdx = 0;
      let inFlight = 0;
      let settled = false;
      let hedgeTimer: ReturnType<typeof setTimeout> | null = null;
      const active = new Set<string>();

      const reportProgress = () => {
        if (!settled && active.size > 0) {
          onProgress?.(`✨ Δημιουργία φύλλου (${Array.from(active).map(label).join(' + ')})...`);
        }
      };

      const finishWithError = () => {
        if (settled) return;
        settled = true;
        if (hedgeTimer) clearTimeout(hedgeTimer);
        reject(
          new Error(
            `${lastError} Τα δωρεάν μοντέλα έχουν φόρτο αυτή τη στιγμή — δοκίμασε ξανά σε λίγο. (${tried.slice(0, 5).join(', ')})`
          )
        );
      };

      const launchNext = () => {
        if (settled) return;
        if (nextIdx >= GENERATE_MODEL_CHAIN.length) {
          if (inFlight === 0) finishWithError();
          return;
        }
        const model = GENERATE_MODEL_CHAIN[nextIdx++];
        inFlight++;
        active.add(model);
        reportProgress();

        void attempt(model).then((result) => {
          inFlight--;
          active.delete(model);
          if (settled) return;
          if (result.kind === 'ok') {
            settled = true;
            if (hedgeTimer) clearTimeout(hedgeTimer);
            resolve({ parsed: result.parsed, model: result.model });
            return;
          }
          if (result.kind === 'fatal') {
            settled = true;
            if (hedgeTimer) clearTimeout(hedgeTimer);
            reject(result.error);
            return;
          }
          tried.push(result.tag);
          if (result.error) lastError = result.error;
          reportProgress();
          // A failed model frees a slot: start the next one immediately
          launchNext();
        });

        if (hedgeTimer) clearTimeout(hedgeTimer);
        hedgeTimer = setTimeout(() => {
          if (!settled && inFlight < MAX_PARALLEL_ATTEMPTS) launchNext();
        }, HEDGE_DELAY_MS);
      };

      launchNext();
    });
  } finally {
    finishLogicalGeminiOperation();
  }
}

function parseJsonLoose(raw: string): any {
  const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    // Extract the FIRST balanced top-level {...} object (models sometimes append a 2nd object or prose)
    const start = cleaned.indexOf('{');
    if (start < 0) throw new Error('bad json');
    let depth = 0;
    let inStr = false;
    let esc = false;
    for (let i = start; i < cleaned.length; i++) {
      const ch = cleaned[i];
      if (inStr) {
        if (esc) esc = false;
        else if (ch === '\\') esc = true;
        else if (ch === '"') inStr = false;
        continue;
      }
      if (ch === '"') inStr = true;
      else if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        if (depth === 0) return JSON.parse(cleaned.slice(start, i + 1));
      }
    }
    throw new Error('bad json');
  }
}

function niceAxisMax(maxVal: number): number {
  if (!Number.isFinite(maxVal) || maxVal <= 0) return 10;
  const padded = maxVal * 1.15;
  const mag = Math.pow(10, Math.floor(Math.log10(padded)));
  const steps = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
  for (const s of steps) {
    if (padded <= s * mag) return Number((s * mag).toFixed(6));
  }
  return Math.ceil(padded);
}

function parseNum(s: unknown): number {
  const n = Number(String(s ?? '').replace(',', '.').replace(/[^\d.\-eE]/g, ''));
  return Number.isFinite(n) ? n : NaN;
}

function cleanGeneratedTitle(raw: string): string {
  return (raw || '')
    .trim()
    .replace(
      /^(?:Ερώτηση|Άσκηση|Δραστηριότητα|Θέμα|Question|Exercise|Task)\s*\d+\s*(?:[:.\-–—]\s*|$)/i,
      ''
    )
    .trim();
}

/**
 * Converts the raw model JSON into reviewed `WorksheetDraftItem[]` with automatic quality fixes,
 * and returns human-readable warnings for anything the teacher should double-check.
 */
export function postProcessGeneratedItems(
  parsed: any,
  req: AiWorksheetGenerateRequest,
  allowedSims: Map<string, PhetSimEntry>
): { drafts: WorksheetDraftItem[]; warnings: string[] } {
  const isEl = req.locale === 'el';
  const rawItems: any[] = Array.isArray(parsed?.items) ? parsed.items : [];
  const drafts: WorksheetDraftItem[] = [];
  const warnings: string[] = [];
  const seenQuestions = new Set<string>();
  let lastTableDraft: WorksheetDraftItem | null = null;
  let lastTableAnswerKey: string[][] | null = null;
  let mcqNo = 0;
  let embedCount = 0;

  rawItems.forEach((it, idx) => {
    const kind = String(it?.kind || '');
    const rawTitle = String(it?.title || '').trim();
    const title = kind === 'section-header' ? rawTitle : cleanGeneratedTitle(rawTitle);
    const bodyText = String(it?.bodyText || '').trim();
    const rawSkill = String(it?.skillTag || '').trim() as WorksheetSkillTag;
    const validSkill: WorksheetSkillTag | undefined =
      rawSkill in SKILL_TAG_SPECS ? rawSkill : req.targetSkills?.[0];
    const rawHelp = String(it?.helpMode || '').trim();
    const validHelpMode =
      req.autoConfigureAlbert !== false &&
      (rawHelp === 'hint' || rawHelp === 'agent' || rawHelp === 'none')
        ? rawHelp
        : undefined;
    const hintText =
      req.autoConfigureAlbert !== false && typeof it?.hintText === 'string' && it.hintText.trim()
        ? it.hintText.trim().slice(0, 260)
        : undefined;

    const base: WorksheetDraftItem = {
      id: makeDraftId(kind || 'item', idx),
      kind: 'text',
      pageIndex: 0,
      included: true,
      title,
      bodyText,
      ...(req.pedagogicalStrategy ? { pedagogicalStrategy: req.pedagogicalStrategy } : {}),
      ...(validSkill ? { skillTag: validSkill } : {}),
      ...(req.workMode ? { workMode: req.workMode } : {}),
      ...(validHelpMode ? { helpMode: validHelpMode } : {}),
      ...(hintText ? { hintText } : {}),
    };

    // De-duplicate near-identical questions
    const qKey = normalizeForCompare(`${kind} ${bodyText || it?.clozeTemplate || it?.hypothesisSentence || ''}`);
    if (kind !== 'section-header' && qKey.length > 12) {
      if (seenQuestions.has(qKey)) return;
      seenQuestions.add(qKey);
    }

    switch (kind) {
      case 'section-header':
        if (!title && !bodyText) return;
        drafts.push({ ...base, kind: 'section-header', title: title || bodyText, bodyText: '' });
        return;
      case 'text':
        if (!bodyText) return;
        drafts.push({ ...base, kind: 'text' });
        return;
      case 'open-response':
        if (!bodyText) return;
        drafts.push({ ...base, kind: 'open-response' });
        return;
      case 'true-false':
        if (!bodyText) return;
        drafts.push({ ...base, kind: 'true-false', correctBoolean: it?.correctBoolean !== false });
        return;
      case 'multiple-choice': {
        const opts: string[] = (Array.isArray(it?.options) ? it.options : [])
          .map((o: unknown) => String(o ?? '').trim())
          .filter(Boolean)
          .slice(0, 5);
        if (!bodyText || opts.length < 2) return;
        mcqNo++;
        drafts.push({ ...base, kind: 'multiple-choice', options: opts, correctOptionIdx: 0 });
        // Detect negation-pair options that give the answer away
        const norm = opts.map((o) => normalizeForCompare(o));
        for (let a = 0; a < norm.length; a++) {
          for (let b = a + 1; b < norm.length; b++) {
            const x = norm[a].replace(/\bδεν\b|\bμη\b|\bnot\b/g, '').replace(/\s+/g, ' ').trim();
            const y = norm[b].replace(/\bδεν\b|\bμη\b|\bnot\b/g, '').replace(/\s+/g, ' ').trim();
            if (x && x === y && norm[a] !== norm[b]) {
              warnings.push(
                isEl
                  ? `Πολλαπλής ${mcqNo}: δύο επιλογές είναι αντίθετες («…δεν…») και προδίδουν την απάντηση — καλό είναι να αλλάξεις τη μία.`
                  : `MCQ ${mcqNo}: two options are negations of each other and give the answer away.`
              );
              a = norm.length;
              break;
            }
          }
        }
        return;
      }
      case 'cloze-drag': {
        const tmpl = String(it?.clozeTemplate || bodyText || '').trim();
        if (!/\[[^\]]+\]/.test(tmpl)) return;
        const distractors: string[] = (Array.isArray(it?.clozeDistractors) ? it.clozeDistractors : [])
          .map((w: unknown) => String(w ?? '').trim())
          .filter(Boolean)
          .slice(0, 4);
        drafts.push({
          ...base,
          kind: 'cloze-drag',
          bodyText: tmpl.replace(/\[([^\]]+)\]/g, '___'),
          clozeTemplate: tmpl,
          clozeDistractors: distractors,
        });
        return;
      }
      case 'hypothesis-puzzle': {
        const sentence = String(it?.hypothesisSentence || bodyText || '').trim().replace(/\.$/, '');
        const looksValid = /^όταν\s+.+,\s*τότε\s+.+/i.test(sentence) || /^when\s+.+,\s*then\s+.+/i.test(sentence);
        if (!looksValid) {
          warnings.push(
            isEl
              ? 'Η «Υπόθεση» δεν είχε τη μορφή «Όταν …, τότε …» και παραλείφθηκε.'
              : 'The hypothesis did not follow "When …, then …" and was skipped.'
          );
          return;
        }
        drafts.push({
          ...base,
          kind: 'hypothesis-puzzle',
          title: title || (isEl ? 'Υπόθεση' : 'Hypothesis'),
          bodyText: sentence,
          hypothesisSentence: sentence,
          hypothesisVerbAlts: (Array.isArray(it?.hypothesisVerbAlts) ? it.hypothesisVerbAlts : [])
            .map((w: unknown) => String(w ?? '').trim())
            .filter(Boolean)
            .slice(0, 3),
          hypothesisVariableAlts: (Array.isArray(it?.hypothesisVariableAlts) ? it.hypothesisVariableAlts : [])
            .map((w: unknown) => String(w ?? '').trim())
            .filter(Boolean)
            .slice(0, 2),
        });
        return;
      }
      case 'data-table': {
        const cols: string[] = (Array.isArray(it?.tableColumns) ? it.tableColumns : [])
          .map((c: unknown) => String(c ?? '').trim())
          .filter(Boolean)
          .slice(0, 5);
        if (cols.length < 2) return;
        const locked: boolean[] = cols.map((_, cIdx) =>
          Array.isArray(it?.tableLockedCols) ? Boolean(it.tableLockedCols[cIdx]) : cIdx < cols.length - 1
        );
        if (locked.every(Boolean)) locked[locked.length - 1] = false;
        const rows: string[][] = (Array.isArray(it?.tableRows) ? it.tableRows : [])
          .slice(0, 8)
          .map((r: unknown) =>
            cols.map((_, cIdx) => {
              const cell = Array.isArray(r) ? String(r[cIdx] ?? '').trim() : '';
              // NEVER leak answer values into student (unlocked) columns
              return locked[cIdx] ? cell : '';
            })
          );
        if (rows.length === 0) return;
        const draft: WorksheetDraftItem = {
          ...base,
          kind: 'data-table',
          title: title || (isEl ? 'Πίνακας Τιμών' : 'Data Table'),
          tableColumns: cols,
          tableRows: rows,
          tableLockedCols: locked,
        };
        drafts.push(draft);
        lastTableDraft = draft;
        lastTableAnswerKey = Array.isArray(it?.tableAnswerKey) ? it.tableAnswerKey : null;
        return;
      }
      case 'graph': {
        const tbl = lastTableDraft as WorksheetDraftItem | null;
        if (!tbl || !tbl.tableColumns) {
          warnings.push(
            isEl ? 'Το διάγραμμα παραλείφθηκε γιατί δεν υπήρχε πίνακας πριν από αυτό.' : 'Graph skipped (no table before it).'
          );
          return;
        }
        const nCols = tbl.tableColumns.length;
        let xIdx = Number.isInteger(it?.graphXColIdx) ? Number(it.graphXColIdx) : Math.max(0, nCols - 2);
        let yIdx = Number.isInteger(it?.graphYColIdx) ? Number(it.graphYColIdx) : nCols - 1;
        xIdx = Math.max(0, Math.min(nCols - 1, xIdx));
        yIdx = Math.max(0, Math.min(nCols - 1, yIdx));
        if (xIdx === yIdx) yIdx = nCols - 1 === xIdx ? 0 : nCols - 1;
        const keyRows: string[][] = (lastTableAnswerKey as string[][] | null) || tbl.tableRows || [];
        const xs = keyRows.map((r) => parseNum(Array.isArray(r) ? r[xIdx] : ''));
        const ys = keyRows.map((r) => parseNum(Array.isArray(r) ? r[yIdx] : ''));
        drafts.push({
          ...base,
          kind: 'graph',
          title: title || (isEl ? 'Διάγραμμα' : 'Graph'),
          graphXLabel: String(it?.graphXLabel || tbl.tableColumns[xIdx]),
          graphYLabel: String(it?.graphYLabel || tbl.tableColumns[yIdx]),
          graphXColIdx: xIdx,
          graphYColIdx: yIdx,
          graphXMax: niceAxisMax(Math.max(0, ...xs.filter(Number.isFinite))),
          graphYMax: niceAxisMax(Math.max(0, ...ys.filter(Number.isFinite))),
          linkedTableDraftId: tbl.id,
        });
        return;
      }
      case 'embed': {
        if (embedCount >= 1) return;
        const sim = allowedSims.get(String(it?.simId || ''));
        if (!sim) return;
        if (String(it?.simFit || '').toLowerCase() === 'partial') {
          warnings.push(
            isEl
              ? `Η προσομοίωση «${sim.titleEl}» ταιριάζει μερικώς στην ενότητα (${sim.notForEl || sim.fitsEl}). Έλεγξε αν σε καλύπτει.`
              : `The simulation "${sim.titleEl}" is only a partial fit for this section.`
          );
        }
        const url = buildPhetSimUrl(sim, req.locale);
        const resolved = resolveSmartEmbedUrl(url, req.locale);
        embedCount++;
        drafts.push({
          ...base,
          kind: 'embed',
          title: title || `PhET: ${sim.titleEl}`,
          bodyText: bodyText || sim.fitsEl,
          embedUrl: url,
          embedProviderLabel: resolved.label || 'PhET',
        });
        return;
      }
      default:
        return;
    }
  });

  // Fix #1: spread MCQ correct answers over different letters (A/B/C/D) instead of clustering
  const mcqs = drafts.filter((d) => d.kind === 'multiple-choice');
  const slots: number[] = [];
  mcqs.forEach((d, i) => {
    const n = d.options?.length || 4;
    if (i % n === 0) {
      const round = shuffleInPlace(Array.from({ length: n }, (_, k) => k));
      slots.push(...round);
    }
  });
  mcqs.forEach((d, i) => {
    const opts = [...(d.options || [])];
    const correct = opts[0];
    const wrong = shuffleInPlace(opts.slice(1));
    const target = Math.min(opts.length - 1, slots[i] ?? 0);
    wrong.splice(target, 0, correct);
    d.options = wrong;
    d.correctOptionIdx = target;
  });

  // Fix #2: honest warnings for things the teacher should review
  const tfs = drafts.filter((d) => d.kind === 'true-false');
  if (tfs.length >= 3 && (tfs.every((d) => d.correctBoolean) || tfs.every((d) => !d.correctBoolean))) {
    warnings.push(
      isEl
        ? 'Όλα τα «Σωστό/Λάθος» έχουν την ίδια απάντηση — άλλαξε κάποιο για ισορροπία.'
        : 'All True/False items have the same answer — consider changing one.'
    );
  }
  if (req.includeSimulation && embedCount === 0) {
    warnings.push(
      isEl
        ? 'Το AI δεν βρήκε σχετική προσομοίωση PhET στη λίστα μας για αυτή την ενότητα (μπορείς να προσθέσεις δική σου από «Βίντεο / Embed»).'
        : 'No PhET simulation fits this exact section, so no embed was added.'
    );
  }
  if (req.includeTableGraph && !drafts.some((d) => d.kind === 'data-table')) {
    warnings.push(
      isEl
        ? 'Το θέμα δεν είχε κατάλληλη ποσοτική σχέση για Πίνακα Τιμών + Διάγραμμα.'
        : 'The topic had no suitable quantitative relation for a table + graph.'
    );
  }

  return { drafts, warnings };
}

/**
 * Generates a brand-new interactive worksheet (as reviewable drafts) from a topic and/or a
 * textbook page link. Costs exactly 1 logical AI call (shared operationId across fallbacks).
 */
export async function generateWorksheetWithGeminiAi(
  req: AiWorksheetGenerateRequest,
  onProgress?: (msg: string) => void
): Promise<{ rawDoc: RawWorksheetDocument; drafts: WorksheetDraftItem[]; modelUsed: string }> {
  const isEl = req.locale === 'el';
  const warnings: string[] = [];
  let sectionTitle = '';
  let sourceText = '';

  if (req.sourceUrl && req.sourceUrl.trim()) {
    onProgress?.(isEl ? '📖 Ανάγνωση σελίδας μαθήματος...' : '📖 Reading lesson page...');
    const page = await fetchLessonPageTextViaServer(req.sourceUrl.trim());
    if (page.ok && page.text) {
      sectionTitle = (page.title || '').split(/[|–—-]\s*(?:Φυσική|Χημεία|Βιολογία|Μαθηματικά|Βιβλίο)/)[0].trim();
      sourceText = page.text.slice(0, 16_000);
    } else {
      warnings.push(
        isEl
          ? `Το link δεν διαβάστηκε (${page.error || 'άγνωστο σφάλμα'}) — το φύλλο φτιάχτηκε μόνο από το θέμα.`
          : `The link could not be read (${page.error || 'unknown error'}) — generated from the topic only.`
      );
    }
  }

  if (!req.topic.trim() && !sourceText) {
    throw new Error(isEl ? 'Γράψε θέμα ή δώσε link μαθήματος.' : 'Enter a topic or a lesson link.');
  }

  // Give the model the FULL curated list (27 short lines), keyword matches first, so a relevant sim is never hidden
  const keywordMatches = req.includeSimulation
    ? findCandidatePhetSims(`${req.topic} ${sectionTitle} ${sourceText.slice(0, 3000)}`, 8)
    : [];
  const candidateSims = req.includeSimulation
    ? [...keywordMatches, ...PHET_SIM_CATALOG.filter((s) => !keywordMatches.includes(s))]
    : [];
  const allowedSims = new Map(candidateSims.map((s) => [s.id, s]));

  const prompt = buildGeneratePrompt(req, sectionTitle, sourceText, candidateSims);
  const { parsed, model } = await invokeGenerateCascade(prompt, onProgress);
  const { drafts, warnings: qWarnings } = postProcessGeneratedItems(parsed, req, allowedSims);

  if (drafts.length === 0) {
    throw new Error(
      isEl
        ? 'Το AI δεν επέστρεψε χρήσιμα στοιχεία. Δοκίμασε ξανά ή γράψε πιο συγκεκριμένο θέμα.'
        : 'The AI returned no usable items. Try again with a more specific topic.'
    );
  }

  void import('../../admin/services/trafficService').then((m) => m.trackAiAction('worksheet'));

  const title =
    String(parsed?.title || '').trim() ||
    (isEl ? `Φύλλο Εργασίας: ${req.topic || sectionTitle}` : `Worksheet: ${req.topic || sectionTitle}`);

  return {
    rawDoc: {
      fileName: req.sourceUrl ? sectionTitle || req.topic : req.topic,
      sourceType: 'pdf',
      title,
      pageCount: 1,
      warnings: [...warnings, ...qWarnings],
      nodes: [],
    },
    drafts,
    modelUsed: model,
  };
}
