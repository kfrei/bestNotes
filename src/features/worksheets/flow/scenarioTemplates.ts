import type {
  WorksheetPedagogicalStrategy,
  WorksheetSkillTag,
  WorksheetWorkMode,
} from '../pedagogicalStrategies';
import {
  createDefaultClozeBlock,
  createDefaultDataTableBlock,
  createDefaultGraphBlock,
  createDefaultHypothesisPuzzleBlock,
  createDefaultMultipleChoiceBlock,
  createDefaultRichMediaBlock,
  createDefaultSectionHeaderBlock,
  createDefaultSketchPadBlock,
  createDefaultStudentUploadBlock,
  createDefaultTrueFalseBlock,
  createDefaultVariableControlBlock,
  createDefaultYouTubeBlock,
  type WorksheetBlockKind,
  type WorksheetBlockObject,
  type WorksheetFlowRow,
  type WorksheetFlowRowLayout,
} from '../types';

export type ScenarioTemplateMode = 'skeleton' | 'with-starters';

interface ScenarioPhaseSpec {
  titleEl: string;
  titleEn: string;
  subtitleEl: string;
  subtitleEn: string;
  /** Optional starter block(s) inserted beneath this section when mode === 'with-starters' */
  starterRow?: {
    layout: WorksheetFlowRowLayout;
    kinds: WorksheetBlockKind[];
  };
}

export const SCENARIO_PHASE_TEMPLATES: Record<
  WorksheetPedagogicalStrategy,
  ScenarioPhaseSpec[]
> = {
  inquiry_5e: [
    {
      titleEl: '1. Εμπλοκή (Engage)',
      titleEn: '1. Engage',
      subtitleEl: 'Ερέθισμα από την καθημερινή ζωή & ενεργοποίηση περιέργειας',
      subtitleEn: 'Real-world phenomenon & curiosity hook',
      starterRow: { layout: '1', kinds: ['rich-media'] },
    },
    {
      titleEl: '2. Διερεύνηση (Explore)',
      titleEn: '2. Explore',
      subtitleEl: 'Υπόθεση, έλεγχος μεταβλητών & συλλογή δεδομένων',
      subtitleEn: 'Hypothesis, variable control & data collection',
      starterRow: { layout: '1-1', kinds: ['data-table', 'graph'] },
    },
    {
      titleEl: '3. Εξήγηση (Explain)',
      titleEn: '3. Explain',
      subtitleEl: 'Διατύπωση επιστημονικού κανόνα & έννοιες',
      subtitleEn: 'Formulating scientific concepts & rules',
      starterRow: { layout: '1', kinds: ['cloze-drag'] },
    },
    {
      titleEl: '4. Εμβάθυνση (Elaborate)',
      titleEn: '4. Elaborate',
      subtitleEl: 'Εφαρμογή σε νέο πλαίσιο / πρόβλημα',
      subtitleEn: 'Transfer to a new context',
      starterRow: { layout: '1', kinds: ['multiple-choice'] },
    },
    {
      titleEl: '5. Αξιολόγηση (Evaluate)',
      titleEn: '5. Evaluate',
      subtitleEl: 'Αναστοχασμός & τελικός έλεγχος κατανόησης',
      subtitleEn: 'Reflection & understanding check',
      starterRow: { layout: '1', kinds: ['student-upload'] },
    },
  ],
  pedaste_inquiry: [
    {
      titleEl: '1. Προσανατολισμός (Orientation)',
      titleEn: '1. Orientation',
      subtitleEl: 'Παρουσίαση φαινομένου & διατύπωση ερωτήματος διερεύνησης',
      subtitleEn: 'Phenomenon overview & inquiry question',
      starterRow: { layout: '1', kinds: ['rich-media'] },
    },
    {
      titleEl: '2. Εννοιολόγηση (Conceptualization)',
      titleEn: '2. Conceptualization',
      subtitleEl: 'Διατύπωση ελέγξιμης επιστημονικής υπόθεσης',
      subtitleEn: 'Formulating a testable hypothesis',
      starterRow: { layout: '1', kinds: ['hypothesis-puzzle'] },
    },
    {
      titleEl: '3. Διερεύνηση (Investigation)',
      titleEn: '3. Investigation',
      subtitleEl: 'Στρατηγική ελέγχου μεταβλητών, πειραματισμός & δεδομένα',
      subtitleEn: 'Variable control, experimentation & data',
      starterRow: { layout: '1', kinds: ['variable-control'] },
    },
    {
      titleEl: '4. Συμπεράσματα (Conclusion)',
      titleEn: '4. Conclusion',
      subtitleEl: 'Σύγκριση δεδομένων με την αρχική υπόθεση',
      subtitleEn: 'Comparing evidence against the hypothesis',
      starterRow: { layout: '1-1', kinds: ['data-table', 'graph'] },
    },
    {
      titleEl: '5. Συζήτηση & Αναστοχασμός (Discussion)',
      titleEn: '5. Discussion & Reflection',
      subtitleEl: 'Επικοινωνία αποτελεσμάτων & αναστοχασμός ομάδας/τάξης',
      subtitleEn: 'Communicating findings & reflection',
      starterRow: { layout: '1', kinds: ['student-upload'] },
    },
  ],
  guided_poe: [
    {
      titleEl: '1. Πρόβλεψη (Predict)',
      titleEn: '1. Predict',
      subtitleEl: 'Τι περιμένεις να συμβεί και γιατί;',
      subtitleEn: 'What do you predict will happen and why?',
      starterRow: { layout: '1', kinds: ['hypothesis-puzzle'] },
    },
    {
      titleEl: '2. Παρατήρηση (Observe)',
      titleEn: '2. Observe',
      subtitleEl: 'Πείραμα / Προσομοίωση & καταγραφή παρατηρήσεων',
      subtitleEn: 'Experiment / Simulation & observations',
      starterRow: { layout: '1', kinds: ['youtube-video'] },
    },
    {
      titleEl: '3. Εξήγηση (Explain)',
      titleEn: '3. Explain',
      subtitleEl: 'Σύγκριση πρόβλεψης με παρατήρηση & επιστημονική ερμηνεία',
      subtitleEn: 'Reconcile prediction with observation',
      starterRow: { layout: '1', kinds: ['student-upload'] },
    },
  ],
  deductive_cer: [
    {
      titleEl: '1. Ισχυρισμός (Claim)',
      titleEn: '1. Claim',
      subtitleEl: 'Διατύπωση σαφούς απάντησης στο ερώτημα',
      subtitleEn: 'State a clear claim answering the question',
      starterRow: { layout: '1', kinds: ['multiple-choice'] },
    },
    {
      titleEl: '2. Τεκμήρια & Δεδομένα (Evidence)',
      titleEn: '2. Evidence',
      subtitleEl: 'Ποια δεδομένα ή παρατηρήσεις στηρίζουν τον ισχυρισμό;',
      subtitleEn: 'What data or observations support the claim?',
      starterRow: { layout: '1', kinds: ['data-table'] },
    },
    {
      titleEl: '3. Επιστημονική Αιτιολόγηση (Reasoning)',
      titleEn: '3. Reasoning',
      subtitleEl: 'Σύνδεση τεκμηρίων με επιστημονικό νόμο ή αρχή',
      subtitleEn: 'Connect evidence to scientific principles',
      starterRow: { layout: '1', kinds: ['student-upload'] },
    },
  ],
  procedural_scaffolding: [
    {
      titleEl: '1. Δεδομένα & Μονάδες S.I.',
      titleEn: '1. Givens & SI Units',
      subtitleEl: 'Αναγνώριση μεγεθών και μετατροπές μονάδων',
      subtitleEn: 'Identify quantities and convert units',
      starterRow: { layout: '1', kinds: ['cloze-drag'] },
    },
    {
      titleEl: '2. Καθοδηγούμενο Παράδειγμα',
      titleEn: '2. Worked Example',
      subtitleEl: 'Βήμα-βήμα επίλυση & σχήμα',
      subtitleEn: 'Step-by-step solution & diagram',
      starterRow: { layout: '1', kinds: ['sketch-pad'] },
    },
    {
      titleEl: '3. Εφαρμογές & Υπολογισμοί',
      titleEn: '3. Practice Problems',
      subtitleEl: 'Σταδιακές ασκήσεις εξάσκησης',
      subtitleEn: 'Scaffolded practice problems',
      starterRow: { layout: '1', kinds: ['multiple-choice'] },
    },
    {
      titleEl: '4. Έλεγχος Λογικότητας',
      titleEn: '4. Sanity Check',
      subtitleEl: 'Επαλήθευση αποτελεσμάτων & μονάδων',
      subtitleEn: 'Verify results and units',
      starterRow: { layout: '1', kinds: ['true-false'] },
    },
  ],
  conceptual_change: [
    {
      titleEl: '1. Τι πιστεύεις; (Διαισθητική Ιδέα)',
      titleEn: '1. Initial Intuition',
      subtitleEl: 'Ανάδειξη αρχικών ιδεών και πιθανών παρανοήσεων',
      subtitleEn: 'Surface initial ideas and misconceptions',
      starterRow: { layout: '1', kinds: ['true-false'] },
    },
    {
      titleEl: '2. Αντιπαράδειγμα & Παρατήρηση',
      titleEn: '2. Counter-Example & Observation',
      subtitleEl: 'Γνωστική σύγκρουση μέσα από δεδομένα ή προσομοίωση',
      subtitleEn: 'Cognitive conflict through observation',
      starterRow: { layout: '1', kinds: ['rich-media'] },
    },
    {
      titleEl: '3. Νέο Επιστημονικό Μοντέλο',
      titleEn: '3. Scientific Model',
      subtitleEl: 'Αναδόμηση της έννοιας με επιστημονικούς όρους',
      subtitleEn: 'Rebuilding the concept scientifically',
      starterRow: { layout: '1', kinds: ['cloze-drag'] },
    },
    {
      titleEl: '4. Έλεγχος Κατανόησης',
      titleEn: '4. Understanding Check',
      subtitleEl: 'Εφαρμογή του νέου μοντέλου σε νέα περίπτωση',
      subtitleEn: 'Apply the revised model to a new case',
      starterRow: { layout: '1', kinds: ['multiple-choice'] },
    },
  ],
  classic_worksheet: [
    {
      titleEl: '1. Εισαγωγή & Στόχοι',
      titleEn: '1. Introduction & Objectives',
      subtitleEl: 'Σύντομη θεωρία και οδηγίες δραστηριότητας',
      subtitleEn: 'Brief theory and activity instructions',
      starterRow: { layout: '1', kinds: ['rich-media'] },
    },
    {
      titleEl: '2. Δραστηριότητες Κατανόησης',
      titleEn: '2. Comprehension Activities',
      subtitleEl: 'Ερωτήσεις κατανόησης βασικών εννοιών',
      subtitleEn: 'Core concept check questions',
      starterRow: { layout: '1-1', kinds: ['multiple-choice', 'true-false'] },
    },
    {
      titleEl: '3. Εφαρμογή & Εξάσκηση',
      titleEn: '3. Application & Practice',
      subtitleEl: 'Εξάσκηση και επίλυση ασκήσεων',
      subtitleEn: 'Hands-on exercises',
      starterRow: { layout: '1', kinds: ['sketch-pad'] },
    },
    {
      titleEl: '4. Ανακεφαλαίωση',
      titleEn: '4. Wrap-up',
      subtitleEl: 'Τελικό συμπέρασμα & υποβολή',
      subtitleEn: 'Summary & submission',
      starterRow: { layout: '1', kinds: ['student-upload'] },
    },
  ],
};

function instantiateTemplateBlock(
  kind: WorksheetBlockKind,
  locale: 'el' | 'en',
  layerId: string,
  zOrder: number,
  y: number
): WorksheetBlockObject {
  switch (kind) {
    case 'section-header':
      return createDefaultSectionHeaderBlock(locale, 40, y, layerId, zOrder);
    case 'rich-media':
      return createDefaultRichMediaBlock(locale, 40, y, layerId, zOrder);
    case 'sketch-pad':
      return createDefaultSketchPadBlock(locale, 40, y, layerId, zOrder);
    case 'youtube-video':
      return createDefaultYouTubeBlock(locale, 40, y, layerId, zOrder);
    case 'hypothesis-puzzle':
      return createDefaultHypothesisPuzzleBlock(locale, 40, y, layerId, zOrder);
    case 'variable-control':
      return createDefaultVariableControlBlock(locale, 40, y, layerId, zOrder);
    case 'data-table':
      return createDefaultDataTableBlock(locale, 40, y, layerId, zOrder);
    case 'graph':
      return createDefaultGraphBlock(locale, 40, y, undefined, layerId, zOrder);
    case 'multiple-choice':
      return createDefaultMultipleChoiceBlock(locale, 40, y, layerId, zOrder);
    case 'true-false':
      return createDefaultTrueFalseBlock(locale, 40, y, layerId, zOrder);
    case 'student-upload':
      return createDefaultStudentUploadBlock(locale, 40, y, layerId, zOrder);
    case 'cloze-drag':
    default:
      return createDefaultClozeBlock(locale, 40, y, layerId, zOrder);
  }
}

export function buildScenarioFromTemplate(params: {
  strategy: WorksheetPedagogicalStrategy;
  mode: ScenarioTemplateMode;
  workMode: WorksheetWorkMode;
  targetSkills: WorksheetSkillTag[];
  locale: 'el' | 'en';
  layerId?: string;
}): { blocks: WorksheetBlockObject[]; flowRows: WorksheetFlowRow[] } {
  const { strategy, mode, workMode, targetSkills, locale, layerId = 'layer-1' } = params;
  const isEl = locale === 'el';
  const phases = SCENARIO_PHASE_TEMPLATES[strategy] || SCENARIO_PHASE_TEMPLATES.classic_worksheet;
  const primarySkill = targetSkills[0];

  const blocks: WorksheetBlockObject[] = [];
  const flowRows: WorksheetFlowRow[] = [];
  let z = 130;
  let y = 40;
  let rowSeq = 0;

  for (const phase of phases) {
    const header = createDefaultSectionHeaderBlock(locale, 40, y, layerId, z++);
    header.title = isEl ? phase.titleEl : phase.titleEn;
    header.subtitle = isEl ? phase.subtitleEl : phase.subtitleEn;
    header.pedagogicalStrategy = strategy;
    header.workMode = workMode;
    blocks.push(header);
    flowRows.push({
      id: `frow-tpl-${Date.now().toString(36)}-${rowSeq++}`,
      layout: '1',
      blockIds: [header.id],
    });
    y += 96;

    if (mode === 'with-starters' && phase.starterRow) {
      const rowBlockIds: Array<string | null> = [];
      let lastTableId: string | undefined;

      for (const kind of phase.starterRow.kinds) {
        const blk = instantiateTemplateBlock(kind, locale, layerId, z++, y);
        blk.pedagogicalStrategy = strategy;
        blk.workMode = workMode;
        if (primarySkill) blk.skillTag = primarySkill;
        if (blk.kind === 'data-table') lastTableId = blk.id;
        if (blk.kind === 'graph' && lastTableId) {
          blk.linkedTableId = lastTableId;
        }
        blocks.push(blk);
        rowBlockIds.push(blk.id);
      }
      flowRows.push({
        id: `frow-tpl-${Date.now().toString(36)}-${rowSeq++}`,
        layout: phase.starterRow.layout,
        blockIds: rowBlockIds,
      });
      y += 260;
    }
  }

  return { blocks, flowRows };
}
