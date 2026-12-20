import {
  parseClozeTemplate,
  type WorksheetBlockObject,
} from '../types';
import {
  getPedagogicalStrategySpec,
  SKILL_TAG_SPECS,
  WORK_MODE_SPECS,
} from '../pedagogicalStrategies';

export const ALBERT_AVATAR_URL = '/images/albert-avatar.webp';
export const ALBERT_MAX_TURNS_PER_QUESTION = 5;

export interface AlbertQuestionContext {
  kind: string;
  title?: string;
  prompt: string;
  options?: string[];
  correctAnswerSummary: string;
  teacherHint?: string;
  studentSelection?: string;
  /** Pedagogical strategy directive (e.g. 5E Inquiry, POE, CER Deductive, Procedural) */
  strategyDirective?: string;
  /** Target cognitive skill label for this question */
  skillLabel?: string;
  locale: 'el' | 'en';
}

export interface AlbertChatTurn {
  role: 'student' | 'albert';
  text: string;
}

/**
 * Extracts a clean, structured question + hidden answer key summary for Albert
 * from any closed-ended worksheet block (MCQ, True/False, Cloze, Hypothesis Puzzle).
 */
export function buildAlbertQuestionContext(
  block: WorksheetBlockObject,
  locale: 'el' | 'en',
  studentSelection?: string
): AlbertQuestionContext {
  const isEl = locale === 'el';
  const teacherHint = block.hintText?.trim() || undefined;
  const strategySpec = getPedagogicalStrategySpec(block.pedagogicalStrategy);
  const baseStrategyDirective = strategySpec
    ? isEl
      ? strategySpec.albertDirectiveEl
      : strategySpec.albertDirectiveEn
    : undefined;
  const workModeDirective =
    block.workMode === 'group'
      ? isEl
        ? WORK_MODE_SPECS.group.albertDirectiveEl
        : WORK_MODE_SPECS.group.albertDirectiveEn
      : undefined;
  const strategyDirective = [baseStrategyDirective, workModeDirective]
    .filter(Boolean)
    .join('\n') || undefined;
  const skillLabel = block.skillTag ? SKILL_TAG_SPECS[block.skillTag]?.labelEl : undefined;
  const pedMeta = {
    ...(strategyDirective ? { strategyDirective } : {}),
    ...(skillLabel ? { skillLabel } : {}),
  };

  if (block.kind === 'multiple-choice') {
    const opts = block.options.map((o) => o.text.trim()).filter(Boolean);
    const correctOpt = block.options.find((o) => o.id === block.correctOptionId);
    return {
      kind: 'multiple-choice',
      title: block.title,
      prompt: block.prompt,
      options: opts,
      correctAnswerSummary: correctOpt
        ? correctOpt.text.trim()
        : isEl
        ? '(δεν έχει οριστεί)'
        : '(not set)',
      teacherHint,
      studentSelection,
      ...pedMeta,
      locale,
    };
  }

  if (block.kind === 'true-false') {
    return {
      kind: 'true-false',
      title: block.title,
      prompt: block.statement,
      options: isEl ? ['Σωστό', 'Λάθος'] : ['True', 'False'],
      correctAnswerSummary: block.correctAnswer
        ? isEl
          ? 'Σωστό'
          : 'True'
        : isEl
        ? 'Λάθος'
        : 'False',
      teacherHint,
      studentSelection,
      ...pedMeta,
      locale,
    };
  }

  if (block.kind === 'cloze-drag') {
    const tokens = parseClozeTemplate(block.template || '');
    const blanks = tokens
      .filter((t): t is { type: 'blank'; index: number; expected: string } => t.type === 'blank')
      .map((t) => t.expected);
    const promptWithBlanks = tokens
      .map((t) => (t.type === 'text' ? t.text : '____'))
      .join('');
    const wordBank = Array.from(new Set([...blanks, ...(block.distractors || [])]));
    return {
      kind: 'cloze-drag',
      title: block.title,
      prompt: promptWithBlanks,
      options: wordBank,
      correctAnswerSummary: blanks.join(', '),
      teacherHint,
      studentSelection,
      ...pedMeta,
      locale,
    };
  }

  if (block.kind === 'hypothesis-puzzle') {
    const verbs = Array.from(
      new Set([
        ...block.pieces.filter((p) => p.role === 'verb').map((p) => p.text),
        ...(block.verbAlternatives || []),
      ])
    );
    const vars = Array.from(
      new Set([
        ...block.pieces.filter((p) => p.role === 'variable').map((p) => p.text),
        ...(block.variableAlternatives || []),
      ])
    );
    return {
      kind: 'hypothesis-puzzle',
      title: block.title,
      prompt: isEl
        ? `Συμπλήρωσε την επιστημονική υπόθεση: ${block.pieces
            .map((p) => (p.role === 'fixed' ? p.text : '____'))
            .join(' ')}`
        : `Complete the scientific hypothesis: ${block.pieces
            .map((p) => (p.role === 'fixed' ? p.text : '____'))
            .join(' ')}`,
      options: [...verbs, ...vars],
      correctAnswerSummary: block.sentence,
      teacherHint,
      studentSelection,
      ...pedMeta,
      locale,
    };
  }

  if (block.kind === 'variable-control') {
    const varSummary = block.variables
      .map((v) => `${v.name}${v.unit ? ` (${v.unit})` : ''}: [${v.sliderValues.join(', ')}]`)
      .join('; ');
    const expectedVar = block.expectedVaryVariableId
      ? block.variables.find((v) => v.id === block.expectedVaryVariableId)?.name
      : undefined;
    const cvsDirective = isEl
      ? 'ΕΞΕΙΔΙΚΕΥΜΕΝΟ ΠΡΩΤΟΚΟΛΛΟ ΕΛΕΓΧΟΥ ΜΕΤΑΒΛΗΤΩΝ (CVS): Διάβασε τη γραμμή studentSelection (DIAGNOSIS=...). Αν DIAGNOSIS=2_VARYING (2+ μεταβλητές σε ΜΕΤΑΒΑΛΛΩ), χρησιμοποίησε το παράδοξο της «άδικης σύγκρισης» (πώς θα ξέρεις ποια από τις δύο προκάλεσε την αλλαγή;). Αν DIAGNOSIS=0_VARYING, ρώτα πώς θα δεις αλλαγή αν όλα μένουν ίδια. Αν DIAGNOSIS=SINGLE_VALUE, ρώτα με τι θα συγκρίνεις 1 μόνο τιμή στο slider. Αν DIAGNOSIS=WRONG_TARGET, επιβράβευσε τον κανόνα της 1 μεταβλητής και στρέψε τον στο ερώτημα. Αν DIAGNOSIS=VALID, επιβράβευσε τη δίκαιη δοκιμή και κάνε 1 σύντομη ερώτηση μεταγνώσης.'
      : 'SPECIALIZED CVS (Fair Test) PROTOCOL: Read studentSelection (DIAGNOSIS=...). For 2_VARYING use the unfair comparison paradox; for 0_VARYING ask how any effect can be observed if nothing changes; for SINGLE_VALUE ask what a single trial can be compared against; for WRONG_TARGET praise the 1-variable rule and point back to the inquiry question; for VALID praise the fair test and ask 1 brief metacognitive follow-up.';
    const combinedDirective = strategyDirective
      ? `${strategyDirective}\n${cvsDirective}`
      : cvsDirective;
    return {
      kind: 'variable-control',
      title: block.title,
      prompt: `${block.prompt} (${isEl ? 'Μετράμε' : 'Measured'}: ${block.measuredName}${block.measuredUnit ? ` ${block.measuredUnit}` : ''})`,
      options: block.variables.map((v) => v.name),
      correctAnswerSummary: expectedVar
        ? isEl
          ? `Μεταβάλλουμε μόνο «${expectedVar}» και κρατάμε σταθερές τις υπόλοιπες (${varSummary})`
          : `Vary only "${expectedVar}" and keep all others constant (${varSummary})`
        : isEl
        ? `Δίκαιη δοκιμή: μεταβάλλουμε ακριβώς 1 μεταβλητή και κρατάμε σταθερές τις υπόλοιπες (${varSummary})`
        : `Fair test: vary exactly 1 variable and keep all others constant (${varSummary})`,
      teacherHint,
      studentSelection,
      ...pedMeta,
      strategyDirective: combinedDirective,
      locale,
    };
  }

  return {
    kind: block.kind,
    title: block.title,
    prompt: block.title || '',
    correctAnswerSummary: '',
    teacherHint,
    studentSelection,
    ...pedMeta,
    locale,
  };
}

export async function generateAlbertHint(
  block: WorksheetBlockObject,
  locale: 'el' | 'en'
): Promise<string> {
  const { cloudFunctions, httpsCallable } = await import('../../../firebase');
  const callable = httpsCallable<
    { action: 'generate_hint'; context: AlbertQuestionContext },
    { ok: boolean; hint: string; model?: string }
  >(cloudFunctions, 'albertStudentTutor', { timeout: 35_000 });

  const context = buildAlbertQuestionContext(block, locale);
  const res = await callable({ action: 'generate_hint', context });
  const hint = (res.data?.hint || '').trim();
  if (!hint) {
    throw new Error(
      locale === 'el'
        ? 'Δεν δημιουργήθηκε υπόδειξη. Δοκίμασε ξανά.'
        : 'Could not generate a hint. Please retry.'
    );
  }
  return hint;
}

export async function askAlbertTutorTurn(params: {
  block: WorksheetBlockObject;
  locale: 'el' | 'en';
  history: AlbertChatTurn[];
  studentMessage: string;
  studentSelection?: string;
}): Promise<{ reply: string; level: 1 | 2 | 3 }> {
  const { cloudFunctions, httpsCallable } = await import('../../../firebase');
  const callable = httpsCallable<
    {
      action: 'tutor_turn';
      context: AlbertQuestionContext;
      history: AlbertChatTurn[];
      studentMessage: string;
    },
    { ok: boolean; reply: string; level?: number; model?: string }
  >(cloudFunctions, 'albertStudentTutor', { timeout: 35_000 });

  const context = buildAlbertQuestionContext(
    params.block,
    params.locale,
    params.studentSelection
  );
  const res = await callable({
    action: 'tutor_turn',
    context,
    history: params.history,
    studentMessage: params.studentMessage,
  });

  const reply = (res.data?.reply || '').trim();
  if (!reply) {
    throw new Error(
      params.locale === 'el'
        ? 'Ο Αλβέρτος δεν απάντησε. Δοκίμασε ξανά.'
        : 'Albert did not reply. Please retry.'
    );
  }
  const lvl = res.data?.level === 3 ? 3 : res.data?.level === 2 ? 2 : 1;
  return { reply, level: lvl };
}
