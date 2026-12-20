/**
 * Pedagogical Strategies & Cognitive Skill Tags for ExplainBoards AI Worksheets
 * and the Socratic AI Tutor ("Αλβέρτος").
 *
 * Choosing a teaching strategy & target skills shapes BOTH:
 * 1. The AI-generated worksheet structure, question phrasing & automatic Albert scaffolding
 * 2. Albert's live Socratic dialogue persona & questioning style per question
 */

export type WorksheetWorkMode = 'individual' | 'group';

export interface WorkModeSpec {
  id: WorksheetWorkMode;
  labelEl: string;
  labelEn: string;
  summaryEl: string;
  generatorDirective: string;
  albertDirectiveEl: string;
  albertDirectiveEn: string;
}

export const WORK_MODE_SPECS: Record<WorksheetWorkMode, WorkModeSpec> = {
  individual: {
    id: 'individual',
    labelEl: 'Ατομικό',
    labelEn: 'Individual',
    summaryEl: 'Προσωπική εργασία μαθητή (β\' ενικό)',
    generatorDirective:
      'WORK MODE: Individual student worksheet. Address the student directly in 2nd-person singular (Greek β\' ενικό: «Πρόβλεψε…», «Μέτρησε…», «Σύγκρινε…»).',
    albertDirectiveEl: '',
    albertDirectiveEn: '',
  },
  group: {
    id: 'group',
    labelEl: 'Ομαδικό (2–4)',
    labelEn: 'Group (2–4)',
    summaryEl: 'Ομαδική διερεύνηση (β\' πληθυντικό, ρόλοι & συμφωνία ομάδας)',
    generatorDirective:
      'WORK MODE: Collaborative Group Worksheet (2–4 students sharing 1 device/bench). Address the team in 2nd-person plural (Greek β\' πληθυντικό: «Συζητήστε στην ομάδα…», «Αποφασίστε μαζί…», «Συμφωνήστε…»). In the opening orientation/intro, suggest concise team roles (Πειραματιστής, Καταγραφέας, Αναλυτής, Εκπρόσωπος) and include at least one brief team-consensus or class-presentation prompt at the end.',
    albertDirectiveEl:
      'ΜΟΡΦΗ ΕΡΓΑΣΙΑΣ (Ομαδική 2–4 μαθητών): Απευθύνσου στην ομάδα σε β\' πληθυντικό («Συζητήστε…», «Συμφωνείτε όλοι…;») και ενθάρρυνε τα μέλη να ακούσουν ο ένας το επιχείρημα του άλλου πριν αποφασίσουν.',
    albertDirectiveEn:
      'WORK MODE (Collaborative Group of 2–4): Address the group together ("Discuss as a team…", "Do you all agree…?") and encourage members to share and compare their reasoning before locking in an answer.',
  },
};

export type WorksheetPedagogicalStrategy =
  | 'inquiry_5e'
  | 'pedaste_inquiry'
  | 'guided_poe'
  | 'deductive_cer'
  | 'procedural_scaffolding'
  | 'conceptual_change'
  | 'classic_worksheet';

export type WorksheetSkillTag =
  | 'conceptual'
  | 'procedural'
  | 'deductive'
  | 'experimental'
  | 'transfer'
  | 'critical_thinking'
  | 'creativity'
  | 'collaboration'
  | 'communication';

export interface PedagogicalStrategySpec {
  id: WorksheetPedagogicalStrategy;
  labelEl: string;
  shortLabelEl: string;
  summaryEl: string;
  /** Prompt block injected into AI Worksheet Generator */
  generatorDirective: string;
  /** Socratic directive injected into Albert AI Tutor system instruction */
  albertDirectiveEl: string;
  albertDirectiveEn: string;
  /** Recommended default skill tags when teacher picks this strategy */
  defaultSkills: WorksheetSkillTag[];
}

export const PEDAGOGICAL_STRATEGIES: PedagogicalStrategySpec[] = [
  {
    id: 'inquiry_5e',
    labelEl: 'Διερευνητική Μάθηση (5E)',
    shortLabelEl: '5E Διερευνητική',
    summaryEl: 'Εμπλοκή → Υπόθεση → Διερεύνηση (Πίνακας/PhET) → Εξήγηση → Εφαρμογή',
    generatorDirective:
      'INSTRUCTIONAL STRATEGY: 5E Inquiry-Based Learning (Engage -> Explore -> Explain -> Elaborate -> Evaluate). Sequence the worksheet from an engaging real-world phenomenon, to hypothesis formulation (hypothesis-puzzle), data exploration (simulation/table/graph), conceptual explanation, and final transfer evaluation.',
    albertDirectiveEl:
      'ΣΤΡΑΤΗΓΙΚΗ ΜΑΘΗΜΑΤΟΣ (Διερευνητική Μάθηση 5E): Καθοδήγησε τον μαθητή να παρατηρήσει δεδομένα, πίνακες ή το φαινόμενο, να απομονώσει μία μεταβλητή κάθε φορά και να συνδέσει την παρατήρηση με την υπόθεσή του («Τι παρατήρησες όταν άλλαξε το Χ; Ποια μεταβλητή έμεινε σταθερή;»).',
    albertDirectiveEn:
      'TEACHING STRATEGY (5E Inquiry): Guide the student to inspect evidence/data, control one variable at a time, and connect observations back to their hypothesis.',
    defaultSkills: ['experimental', 'conceptual', 'transfer'],
  },
  {
    id: 'pedaste_inquiry',
    labelEl: 'Κύκλος Διερεύνησης Pedaste',
    shortLabelEl: 'Κύκλος Διερεύνησης Pedaste',
    summaryEl: 'Προσανατολισμός → Εννοιολόγηση (Υπόθεση) → Διερεύνηση (Έλεγχος Μεταβλητών) → Συμπεράσματα → Συζήτηση',
    generatorDirective:
      'INSTRUCTIONAL STRATEGY: Pedaste et al. (2015) Inquiry-Based Learning Cycle (5 Phases: 1. Orientation -> 2. Conceptualization [Questioning & Hypothesis Generation] -> 3. Investigation [Exploration, Experimentation / Control of Variables, Data Interpretation] -> 4. Conclusion [comparing evidence against the hypothesis] -> 5. Discussion [Communication & Reflection]). Organize the worksheet sections explicitly along these 5 phases, pairing Conceptualization with a hypothesis-puzzle, Investigation with experimental design/data-table/graph, Conclusion with evidence-based verification of the hypothesis, and Discussion with a brief reflection/communication prompt.',
    albertDirectiveEl:
      'ΣΤΡΑΤΗΓΙΚΗ ΜΑΘΗΜΑΤΟΣ (Κύκλος Διερεύνησης Pedaste — 5 Φάσεις): Καθοδήγησε τον μαθητή ανάλογα με τη φάση διερεύνησης: στον Προσανατολισμό ενεργοποίησε την απορία, στην Εννοιολόγηση βοήθησε να διατυπώσει ελέγξιμη υπόθεση, στη Διερεύνηση τήρησε τον έλεγχο μεταβλητών (1 μεταβλητή τη φορά) & ανάγνωση δεδομένων, στα Συμπεράσματα σύνδεσε τα δεδομένα με την αρχική υπόθεση («Επιβεβαιώθηκε ή διαψεύστηκε η υπόθεσή σου;») και στη Συζήτηση ενθάρρυνε σύντομο αναστοχασμό.',
    albertDirectiveEn:
      'TEACHING STRATEGY (Pedaste et al. 2015 Inquiry Cycle — 5 Phases): Scaffold the student through Orientation (curiosity/problem), Conceptualization (testable question & hypothesis), Investigation (fair-test variable control & data interpretation), Conclusion (reconciling findings with the hypothesis), and Discussion (communication & reflection).',
    defaultSkills: ['experimental', 'conceptual', 'deductive', 'transfer'],
  },
  {
    id: 'guided_poe',
    labelEl: 'Καθοδηγούμενη Ανακάλυψη (POE)',
    shortLabelEl: 'POE Ανακάλυψη',
    summaryEl: 'Πρόβλεψη → Παρατήρηση → Εξήγηση με ήπια γνωστική σύγκρουση',
    generatorDirective:
      'INSTRUCTIONAL STRATEGY: Guided Discovery (Predict-Observe-Explain / POE). Begin with intuitive prediction questions that surface common expectations, follow with observation/data or counter-intuitive cases, and close with explanation questions that reconcile prediction with observation.',
    albertDirectiveEl:
      'ΣΤΡΑΤΗΓΙΚΗ ΜΑΘΗΜΑΤΟΣ (Καθοδηγούμενη Ανακάλυψη POE): Χρησιμοποίησε ήπια γνωστική σύγκρουση. Ρώτησε πρώτα τι προβλέπει ο μαθητής και μετά φέρε μια παρατήρηση ή αντιπαράδειγμα που τον κάνει να ξανασκεφτεί και να ανακαλύψει μόνος του τον κανόνα.',
    albertDirectiveEn:
      'TEACHING STRATEGY (Guided Discovery POE): Ask for the student prediction first, then introduce a gentle cognitive conflict from observation so they discover the rule themselves.',
    defaultSkills: ['conceptual', 'experimental', 'deductive'],
  },
  {
    id: 'deductive_cer',
    labelEl: 'Παραγωγικός Συλλογισμός (CER)',
    shortLabelEl: 'Παραγωγικός (CER)',
    summaryEl: 'Αλυσίδες «Αν Α και Β, τότε…», ισχυρισμοί, τεκμήρια & αιτιολόγηση',
    generatorDirective:
      'INSTRUCTIONAL STRATEGY: Deductive & Hypothetico-Deductive Reasoning (Claim-Evidence-Reasoning / CER). Emphasize logical chains ("If A doubles and B stays constant, then..."), proportional reasoning, comparative dilemmas, and True/False statements requiring law-based justification.',
    albertDirectiveEl:
      'ΣΤΡΑΤΗΓΙΚΗ ΜΑΘΗΜΑΤΟΣ (Παραγωγικός Συλλογισμός CER): Ζήτα από τον μαθητή να στηρίξει τη σκέψη του σε νόμο/αρχή («Ποιος νόμος ισχύει εδώ; Εφόσον το Α διπλασιάζεται και το Β μένει σταθερό, τι προκύπτει λογικά για το Γ;»).',
    albertDirectiveEn:
      'TEACHING STRATEGY (Deductive CER): Ask the student to ground their claim in a scientific principle and trace the logical "if-then" consequence step by step.',
    defaultSkills: ['deductive', 'conceptual'],
  },
  {
    id: 'procedural_scaffolding',
    labelEl: 'Πράξεις & Κλιμακωτή Επίλυση',
    shortLabelEl: 'Πράξεις & Επίλυση',
    summaryEl: 'Μετατροπές μονάδων S.I., κενά βημάτων & σταδιακοί υπολογισμοί',
    generatorDirective:
      'INSTRUCTIONAL STRATEGY: Worked-Example to Faded Procedural Scaffolding. Progress smoothly from unit conversions and formula identification (cloze-drag / simple MCQ), to guided two-step calculations, to full quantitative problem-solving with realistic SI numbers.',
    albertDirectiveEl:
      'ΣΤΡΑΤΗΓΙΚΗ ΜΑΘΗΜΑΤΟΣ (Πράξεις & Κλιμακωτή Επίλυση): Σπάσε το πρόβλημα σε καθαρά μικρο-βήματα (1. Δεδομένα, 2. Μονάδες S.I., 3. Σχέση/Τύπος, 4. Αριθμητική πράξη & έλεγχος λογικότητας). Προχώρα μόνο ένα μικρο-βήμα τη φορά.',
    albertDirectiveEn:
      'TEACHING STRATEGY (Procedural Scaffolding): Break the calculation into micro-steps (Givens -> SI Units -> Formula -> Computation -> Sanity check), guiding one step at a time.',
    defaultSkills: ['procedural', 'deductive'],
  },
  {
    id: 'conceptual_change',
    labelEl: 'Εννοιολογική Αλλαγή (Παρανοήσεις)',
    shortLabelEl: 'Παρανοήσεις',
    summaryEl: 'Εντοπισμός & ανατροπή κλασικών μαθητικών παρανοήσεων',
    generatorDirective:
      'INSTRUCTIONAL STRATEGY: Conceptual Change (Misconception Refutation). Design MCQs and True/False items specifically targeting classic student misconceptions in this topic (e.g. force vs pressure, mass vs weight, heavier falls faster) paired with everyday counter-examples.',
    albertDirectiveEl:
      'ΣΤΡΑΤΗΓΙΚΗ ΜΑΘΗΜΑΤΟΣ (Εννοιολογική Αλλαγή): Εντόπισε ευγενικά τη διαισθητική παρανόηση του μαθητή και πρόσφερε ένα απλό, ζωντανό αντιπαράδειγμα από την καθημερινή ζωή που ανατρέπει την παρανόηση.',
    albertDirectiveEn:
      'TEACHING STRATEGY (Conceptual Change): Gently surface the student intuitive misconception and offer a vivid everyday counter-example so they revise their mental model.',
    defaultSkills: ['conceptual', 'transfer'],
  },
  {
    id: 'classic_worksheet',
    labelEl: 'Φύλλο Εργασίας (Κλασικό)',
    shortLabelEl: 'Φύλλο Εργασίας',
    summaryEl: 'Εισαγωγή & Στόχοι → Δραστηριότητες Κατανόησης → Εφαρμογές → Ανακεφαλαίωση',
    generatorDirective:
      'INSTRUCTIONAL STRATEGY: Classic Structured Classroom Worksheet. Sequence clearly from brief theory/objectives, to comprehension questions (MCQ, True/False, Fill-in-the-blanks), to applied exercises and a concise wrap-up reflection.',
    albertDirectiveEl:
      'ΣΤΡΑΤΗΓΙΚΗ ΜΑΘΗΜΑΤΟΣ (Φύλλο Εργασίας): Βοήθησε τον μαθητή να συνδέσει την ερώτηση με τη θεωρία του μαθήματος, με καθαρά, σύντομα καθοδηγητικά βήματα και ενθάρρυνση.',
    albertDirectiveEn:
      'TEACHING STRATEGY (Classic Worksheet): Help the student connect the question back to the lesson concepts using clear, concise guiding steps.',
    defaultSkills: ['conceptual', 'procedural', 'transfer'],
  },
];

export const SKILL_TAG_SPECS: Record<
  WorksheetSkillTag,
  { id: WorksheetSkillTag; labelEl: string; shortEl: string; badgeCls: string }
> = {
  conceptual: {
    id: 'conceptual',
    labelEl: 'Εννοιολογική Κατανόηση',
    shortEl: 'Εννοιολογική',
    badgeCls: 'bg-[#e8eef6] text-[#1b2a4a] border-[#b9c9dd]',
  },
  procedural: {
    id: 'procedural',
    labelEl: 'Πράξεις & Μονάδες S.I.',
    shortEl: 'Πράξεις',
    badgeCls: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  deductive: {
    id: 'deductive',
    labelEl: 'Παραγωγικός Συλλογισμός',
    shortEl: 'Παραγωγικός',
    badgeCls: 'bg-[#efe9f7] text-[#5b21b6] border-[#d4c4eb]',
  },
  experimental: {
    id: 'experimental',
    labelEl: 'Πειραματικές Δεξιότητες',
    shortEl: 'Πειραματική',
    badgeCls: 'bg-[#e6f6f4] text-[#0f766e] border-[#a7e0d8]',
  },
  transfer: {
    id: 'transfer',
    labelEl: 'Μεταφορά στη Ζωή',
    shortEl: 'Εφαρμογή',
    badgeCls: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  critical_thinking: {
    id: 'critical_thinking',
    labelEl: 'Κριτική Σκέψη (4C)',
    shortEl: 'Κριτική Σκέψη',
    badgeCls: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  },
  creativity: {
    id: 'creativity',
    labelEl: 'Δημιουργικότητα (4C)',
    shortEl: 'Δημιουργικότητα',
    badgeCls: 'bg-fuchsia-50 text-fuchsia-800 border-fuchsia-200',
  },
  collaboration: {
    id: 'collaboration',
    labelEl: 'Συνεργασία (4C)',
    shortEl: 'Συνεργασία',
    badgeCls: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  communication: {
    id: 'communication',
    labelEl: 'Επικοινωνία (4C)',
    shortEl: 'Επικοινωνία',
    badgeCls: 'bg-rose-50 text-rose-800 border-rose-200',
  },
};

export function getPedagogicalStrategySpec(
  id?: WorksheetPedagogicalStrategy | null
): PedagogicalStrategySpec | null {
  if (!id) return null;
  return PEDAGOGICAL_STRATEGIES.find((s) => s.id === id) || null;
}
