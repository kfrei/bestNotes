import {
  collection,
  doc,
  getDocs,
  query,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../../firebase';
import type {
  AlbertRecordedTurn,
  SchoolSocioProfile,
  StepAnswerRecord,
  StudentDemographicMeta,
  StudentGender,
  StudentHomeLanguage,
  WorksheetSubmission,
} from './types';

export const DEMO_SUBMISSIONS_COLLECTION = 'demo_worksheet_submissions';

/** Deterministic PRNG (Mulberry32) so demo datasets are reproducible & statistically clean */
function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randNormal(rng: () => number): number {
  const u1 = Math.max(1e-6, rng());
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

interface DemoQuestionDef {
  stepNumber: number;
  blockId: string;
  blockTitle: string;
  blockKind: string;
  difficulty: number; // latent threshold (higher = harder)
  /** Latent pedagogical factor: 1 = Conceptual/Definitions, 2 = Application/Problem-Solving */
  factorGroup: 1 | 2;
  helpMode: 'none' | 'hint' | 'agent';
  correctSummary: string;
  wrongSummaries: string[];
}

const PRETEST_QUESTIONS: DemoQuestionDef[] = [
  {
    stepNumber: 1,
    blockId: 'demo-pre-q1',
    blockTitle: 'Έννοια Δύναμης (Αίτιο Μεταβολής)',
    blockKind: 'multiple-choice',
    difficulty: -0.25,
    factorGroup: 1,
    helpMode: 'none',
    correctSummary: 'Αλληλεπίδραση που αλλάζει την κινητική κατάσταση ή παραμορφώνει ένα σώμα',
    wrongSummaries: ['Ιδιότητα που υπάρχει μόνο σε κινούμενα σώματα', 'Ίδια έννοια με τη μάζα'],
  },
  {
    stepNumber: 2,
    blockId: 'demo-pre-q2',
    blockTitle: 'Μονάδες S.I. Δύναμης & Εμβαδού',
    blockKind: 'multiple-choice',
    difficulty: -0.35,
    factorGroup: 1,
    helpMode: 'none',
    correctSummary: 'Newton (N) και m²',
    wrongSummaries: ['kg και cm', 'Joule και m³'],
  },
  {
    stepNumber: 3,
    blockId: 'demo-pre-q3',
    blockTitle: 'Διαφορά Μάζας & Βάρους',
    blockKind: 'true-false',
    difficulty: 0.15,
    factorGroup: 1,
    helpMode: 'none',
    correctSummary: 'Λάθος (η μάζα είναι σταθερή, το βάρος εξαρτάται από το g)',
    wrongSummaries: ['Σωστό'],
  },
  {
    stepNumber: 4,
    blockId: 'demo-pre-q4',
    blockTitle: 'Αρχική Ιδέα Πίεσης (Αιχμηρό vs Πλατύ)',
    blockKind: 'multiple-choice',
    difficulty: 0.35,
    factorGroup: 2,
    helpMode: 'none',
    correctSummary: 'Το μικρότερο εμβαδόν ασκεί μεγαλύτερη πίεση για την ίδια δύναμη',
    wrongSummaries: ['Το πλατύ ασκεί μεγαλύτερη πίεση', 'Ασκούν ακριβώς την ίδια πίεση'],
  },
  {
    stepNumber: 5,
    blockId: 'demo-pre-q5',
    blockTitle: 'Ελαστική Παραμόρφωση Ελατηρίου',
    blockKind: 'true-false',
    difficulty: -0.1,
    factorGroup: 1,
    helpMode: 'none',
    correctSummary: 'Σωστό',
    wrongSummaries: ['Λάθος'],
  },
  {
    stepNumber: 6,
    blockId: 'demo-pre-q6',
    blockTitle: 'Συνισταμένη Αντίρροπων Δυνάμεων',
    blockKind: 'multiple-choice',
    difficulty: 0.4,
    factorGroup: 2,
    helpMode: 'none',
    correctSummary: 'Fολ = 12 N − 5 N = 7 N προς τη μεγαλύτερη δύναμη',
    wrongSummaries: ['Fολ = 17 N', 'Fολ = 0 N'],
  },
  {
    stepNumber: 7,
    blockId: 'demo-pre-q7',
    blockTitle: 'Ανάγνωση Γραφήματος Αναλογίας',
    blockKind: 'multiple-choice',
    difficulty: 0.65,
    factorGroup: 2,
    helpMode: 'none',
    correctSummary: 'Ευθεία που διέρχεται από την αρχή των αξόνων (0,0)',
    wrongSummaries: ['Οριζόντια ευθεία', 'Καμπύλη που μειώνεται'],
  },
  {
    stepNumber: 8,
    blockId: 'demo-pre-q8',
    blockTitle: 'Πρόβλημα Μετατροπής & Λόγου F/A',
    blockKind: 'multiple-choice',
    difficulty: 0.75,
    factorGroup: 2,
    helpMode: 'none',
    correctSummary: 'Διπλασιάζεται όταν το εμβαδόν υποδιπλασιάζεται',
    wrongSummaries: ['Υποδιπλασιάζεται', 'Μένει αμετάβλητη'],
  },
];

const NEWTON_QUESTIONS: DemoQuestionDef[] = [
  {
    stepNumber: 1,
    blockId: 'demo-n-q1',
    blockTitle: '1ος Νόμος Newton (Αδράνεια)',
    blockKind: 'multiple-choice',
    difficulty: -0.55,
    factorGroup: 1,
    helpMode: 'none',
    correctSummary: 'Διατηρεί σταθερή ταχύτητα (ή ηρεμεί) όταν ΣF = 0',
    wrongSummaries: ['Σταματάει αμέσως μόλις μηδενιστεί η δύναμη', 'Επιταχύνεται συνεχώς'],
  },
  {
    stepNumber: 2,
    blockId: 'demo-n-q2',
    blockTitle: 'Κατεύθυνση Δύναμης Τριβής',
    blockKind: 'true-false',
    difficulty: -0.45,
    factorGroup: 1,
    helpMode: 'none',
    correctSummary: 'Σωστό (αντίθετη της τάσης ή της φοράς κίνησης)',
    wrongSummaries: ['Λάθος'],
  },
  {
    stepNumber: 3,
    blockId: 'demo-n-q3',
    blockTitle: 'Υπολογισμός Επιτάχυνσης a = ΣF/m (Hint)',
    blockKind: 'multiple-choice',
    difficulty: 0.35,
    factorGroup: 2,
    helpMode: 'hint',
    correctSummary: 'a = (20 N − 4 N) / 4 kg = 4 m/s²',
    wrongSummaries: ['a = 5 m/s²', 'a = 6 m/s²'],
  },
  {
    stepNumber: 4,
    blockId: 'demo-n-q4',
    blockTitle: '3ος Νόμος Newton (Δράση–Αντίδραση)',
    blockKind: 'multiple-choice',
    difficulty: -0.1,
    factorGroup: 1,
    helpMode: 'none',
    correctSummary: 'Ίσου μέτρου, αντίθετης φοράς, σε διαφορετικά σώματα',
    wrongSummaries: ['Ασκούνται στο ίδιο σώμα και αλληλοαναιρούνται', 'Η μεγαλύτερη μάζα ασκεί μεγαλύτερη δύναμη'],
  },
  {
    stepNumber: 5,
    blockId: 'demo-n-q5',
    blockTitle: 'Εξάρτηση Τριβής από το Εμβαδόν',
    blockKind: 'true-false',
    difficulty: 0.15,
    factorGroup: 1,
    helpMode: 'none',
    correctSummary: 'Λάθος (η τριβή ολίσθησης δεν εξαρτάται από το εμβαδόν επαφής)',
    wrongSummaries: ['Σωστό'],
  },
  {
    stepNumber: 6,
    blockId: 'demo-n-q6',
    blockTitle: 'Υπόθεση (Puzzle): ΣF ↔ Επιτάχυνση',
    blockKind: 'hypothesis-puzzle',
    difficulty: 0.2,
    factorGroup: 2,
    helpMode: 'none',
    correctSummary: 'Όταν αυξάνεται η συνισταμένη δύναμη, τότε αυξάνεται ανάλογα η επιτάχυνση',
    wrongSummaries: ['Όταν αυξάνεται η μάζα, τότε αυξάνεται η επιτάχυνση'],
  },
  {
    stepNumber: 7,
    blockId: 'demo-n-q7',
    blockTitle: 'Πρόβλημα Κίνησης με Τριβή (Αλβέρτος AI)',
    blockKind: 'multiple-choice',
    difficulty: 0.7,
    factorGroup: 2,
    helpMode: 'agent',
    correctSummary: 'F = T = μ·m·g = 0,2·5·10 = 10 N για σταθερή ταχύτητα',
    wrongSummaries: ['F = 50 N', 'F = 25 N', 'F = 0 N'],
  },
  {
    stepNumber: 8,
    blockId: 'demo-n-q8',
    blockTitle: 'Ερμηνεία Διαγράμματος Ταχύτητας–Χρόνου',
    blockKind: 'multiple-choice',
    difficulty: 0.45,
    factorGroup: 2,
    helpMode: 'none',
    correctSummary: 'Οριζόντιο τμήμα σημαίνει ΣF = 0 (σταθερή ταχύτητα)',
    wrongSummaries: ['Οριζόντιο τμήμα σημαίνει ότι το σώμα είναι ακίνητο', 'Η κλίση δίνει τη μάζα'],
  },
];

const POSTTEST_QUESTIONS: DemoQuestionDef[] = [
  {
    stepNumber: 1,
    blockId: 'demo-post-q1',
    blockTitle: 'Σύνθεση Εννοιών Δύναμης & Πίεσης',
    blockKind: 'multiple-choice',
    difficulty: -0.25,
    factorGroup: 1,
    helpMode: 'none',
    correctSummary: 'Η πίεση είναι p = F⊥/A (μονόμετρο σε Pa), η δύναμη διανυσματικό σε N',
    wrongSummaries: ['Πίεση και δύναμη έχουν ίδιες μονάδες', 'Η πίεση αυξάνεται με το εμβαδόν'],
  },
  {
    stepNumber: 2,
    blockId: 'demo-post-q2',
    blockTitle: 'Νόμος Hooke & Σταθερά k',
    blockKind: 'multiple-choice',
    difficulty: -0.35,
    factorGroup: 1,
    helpMode: 'none',
    correctSummary: 'k = F / Δl σε N/m (χαρακτηριστικό του ελατηρίου)',
    wrongSummaries: ['k = F · Δl', 'Εξαρτάται από τη δύναμη που κρεμάμε'],
  },
  {
    stepNumber: 3,
    blockId: 'demo-post-q3',
    blockTitle: 'Νόμοι Newton & Ισορροπία',
    blockKind: 'true-false',
    difficulty: 0.15,
    factorGroup: 1,
    helpMode: 'none',
    correctSummary: 'Σωστό (σταθερή ταχύτητα σε ευθεία σημαίνει ΣF = 0)',
    wrongSummaries: ['Λάθος'],
  },
  {
    stepNumber: 4,
    blockId: 'demo-post-q4',
    blockTitle: 'Μεταφορά Γνώσης: Πίεση σε Διαφορετικές Έδρες',
    blockKind: 'multiple-choice',
    difficulty: 0.35,
    factorGroup: 2,
    helpMode: 'none',
    correctSummary: 'Μέγιστη πίεση όταν ακουμπά στη μικρότερη έδρα (ίδιο βάρος)',
    wrongSummaries: ['Ίδια πίεση σε όλες τις έδρες', 'Μέγιστη πίεση στη μεγαλύτερη έδρα'],
  },
  {
    stepNumber: 5,
    blockId: 'demo-post-q5',
    blockTitle: 'Δράση–Αντίδραση σε Σύγκρουση',
    blockKind: 'true-false',
    difficulty: -0.1,
    factorGroup: 1,
    helpMode: 'none',
    correctSummary: 'Σωστό (οι δυνάμεις αλληλεπίδρασης έχουν πάντα ίσο μέτρο)',
    wrongSummaries: ['Λάθος'],
  },
  {
    stepNumber: 6,
    blockId: 'demo-post-q6',
    blockTitle: 'Σύγκριση 2 Ελατηρίων από Διάγραμμα F–x',
    blockKind: 'multiple-choice',
    difficulty: 0.4,
    factorGroup: 2,
    helpMode: 'none',
    correctSummary: 'Το ελατήριο με μεγαλύτερη κλίση έχει μεγαλύτερη σταθερά k',
    wrongSummaries: ['Έχει μικρότερη σταθερά k', 'Δεν εξαρτάται από την κλίση'],
  },
  {
    stepNumber: 7,
    blockId: 'demo-post-q7',
    blockTitle: 'Υπολογισμός Συνισταμένης & Επιτάχυνσης με Τριβή',
    blockKind: 'multiple-choice',
    difficulty: 0.65,
    factorGroup: 2,
    helpMode: 'none',
    correctSummary: 'a = (F − T) / m = (30 − 6) / 6 = 4 m/s²',
    wrongSummaries: ['a = 5 m/s²', 'a = 6 m/s²'],
  },
  {
    stepNumber: 8,
    blockId: 'demo-post-q8',
    blockTitle: 'Συνδυαστικό Πρόβλημα Πίεσης & Hooke',
    blockKind: 'multiple-choice',
    difficulty: 0.75,
    factorGroup: 2,
    helpMode: 'none',
    correctSummary: 'p = (k·Δl) / A = (200·0,1) / 0,04 = 500 Pa',
    wrongSummaries: ['p = 80 Pa', 'p = 200 Pa'],
  },
];

const SAMPLE_NEWTON_DIALOGUES: AlbertRecordedTurn[][] = [
  [
    { role: 'student', text: 'Για να κινείται με σταθερή ταχύτητα δεν θέλει μεγαλύτερη δύναμη από την τριβή;' },
    {
      role: 'albert',
      text: 'Πολύ συχνή απορία! Θυμήσου τον 1ο Νόμο του Newton: όταν η ταχύτητα είναι σταθερή, πόση πρέπει να είναι η συνισταμένη δύναμη ΣF;',
    },
    { role: 'student', text: 'Μηδέν! Άρα η δύναμη F πρέπει να ισούται με την τριβή T!' },
    {
      role: 'albert',
      text: 'Ακριβώς! Υπολόγισε τώρα την τριβή T = μ·m·g και θα βρεις αμέσως το F.',
    },
  ],
  [
    { role: 'student', text: 'Πώς βρίσκω την κάθετη αντίδραση N;' },
    {
      role: 'albert',
      text: 'Σε οριζόντιο επίπεδο χωρίς άλλες κατακόρυφες δυνάμεις, με ποια δύναμη εξισορροπείται η κάθετη αντίδραση N;',
    },
    { role: 'student', text: 'Με το βάρος B = m·g = 50 N!' },
    {
      role: 'albert',
      text: 'Μπράβο! Τώρα πολλαπλασίασε το N με τον συντελεστή τριβής μ = 0,2.',
    },
  ],
];

const PRESSURE_QUESTIONS: DemoQuestionDef[] = [
  {
    stepNumber: 1,
    blockId: 'demo-p-q1',
    blockTitle: 'Ορισμός Πίεσης',
    blockKind: 'multiple-choice',
    difficulty: -0.75,
    factorGroup: 1,
    helpMode: 'none',
    correctSummary: 'Ως το πηλίκο της κάθετης δύναμης προς το εμβαδόν της επιφάνειας',
    wrongSummaries: [
      'Ως το γινόμενο της κάθετης δύναμης επί το εμβαδόν',
      'Ως η συνολική δύναμη που ασκείται στο σώμα',
    ],
  },
  {
    stepNumber: 2,
    blockId: 'demo-p-q2',
    blockTitle: 'Μονάδα Πίεσης S.I.',
    blockKind: 'multiple-choice',
    difficulty: -0.9,
    factorGroup: 1,
    helpMode: 'none',
    correctSummary: '1 Pascal (1 N/m²)',
    wrongSummaries: ['1 Newton (1 N)', '1 Joule (1 J)'],
  },
  {
    stepNumber: 3,
    blockId: 'demo-p-q3',
    blockTitle: 'Χιονοπέδιλα & Εμβαδόν (Hint)',
    blockKind: 'multiple-choice',
    difficulty: 0.2,
    factorGroup: 2,
    helpMode: 'hint',
    correctSummary: 'Αυξάνουν το εμβαδόν επιφάνειας και μειώνουν την πίεση στο χιόνι',
    wrongSummaries: [
      'Μειώνουν το βάρος του χιονοδρόμου',
      'Αυξάνουν την πίεση ώστε να γλιστρούν ταχύτερα',
    ],
  },
  {
    stepNumber: 4,
    blockId: 'demo-p-q4',
    blockTitle: 'Διαφορά Δύναμης & Πίεσης',
    blockKind: 'multiple-choice',
    difficulty: 0.35,
    factorGroup: 2,
    helpMode: 'none',
    correctSummary: 'Η δύναμη είναι διανυσματικό μέγεθος, ενώ η πίεση μονόμετρο',
    wrongSummaries: ['Η πίεση έχει κατεύθυνση, ενώ η δύναμη όχι', 'Και τα δύο μετρώνται σε Newton'],
  },
  {
    stepNumber: 5,
    blockId: 'demo-p-q5',
    blockTitle: 'Αντιστρόφως Ανάλογη με Εμβαδόν',
    blockKind: 'true-false',
    difficulty: -0.35,
    factorGroup: 1,
    helpMode: 'none',
    correctSummary: 'Σωστό',
    wrongSummaries: ['Λάθος'],
  },
  {
    stepNumber: 6,
    blockId: 'demo-p-q6',
    blockTitle: 'Η Πίεση είναι Διανυσματικό;',
    blockKind: 'true-false',
    difficulty: 0.15,
    factorGroup: 1,
    helpMode: 'none',
    correctSummary: 'Λάθος',
    wrongSummaries: ['Σωστό'],
  },
  {
    stepNumber: 7,
    blockId: 'demo-p-q7',
    blockTitle: 'Υπολογισμός Πίεσης p = F/A (Αλβέρτος AI)',
    blockKind: 'multiple-choice',
    difficulty: 0.65,
    factorGroup: 2,
    helpMode: 'agent',
    correctSummary: 'p = 100 N / 0,2 m² = 500 Pa',
    wrongSummaries: ['p = 20 Pa', 'p = 200 Pa', 'p = 50 Pa'],
  },
  {
    stepNumber: 8,
    blockId: 'demo-p-q8',
    blockTitle: 'Μετατροπή 1 kPa σε Pa',
    blockKind: 'true-false',
    difficulty: -0.5,
    factorGroup: 1,
    helpMode: 'none',
    correctSummary: 'Σωστό (1000 Pa)',
    wrongSummaries: ['Λάθος'],
  },
  {
    stepNumber: 9,
    blockId: 'demo-p-q9',
    blockTitle: 'Συμπλήρωση Κενών Ορισμού',
    blockKind: 'cloze-drag',
    difficulty: 0.05,
    factorGroup: 2,
    helpMode: 'none',
    correctSummary: 'δύναμης, εμβαδόν',
    wrongSummaries: ['μάζας, όγκου', 'δύναμης, όγκου'],
  },
  {
    stepNumber: 10,
    blockId: 'demo-p-q10',
    blockTitle: 'Υπόθεση (Puzzle): Εμβαδόν ↔ Πίεση',
    blockKind: 'hypothesis-puzzle',
    difficulty: 0.25,
    factorGroup: 2,
    helpMode: 'none',
    correctSummary: 'Όταν αυξάνεται το εμβαδόν επιφάνειας, τότε μειώνεται η πίεση',
    wrongSummaries: ['Όταν αυξάνεται το εμβαδόν επιφάνειας, τότε αυξάνεται η πίεση'],
  },
];

const HOOKE_QUESTIONS: DemoQuestionDef[] = [
  {
    stepNumber: 1,
    blockId: 'demo-h-q1',
    blockTitle: 'Αναλογία Δύναμης & Επιμήκυνσης',
    blockKind: 'multiple-choice',
    difficulty: -0.6,
    factorGroup: 1,
    helpMode: 'none',
    correctSummary: 'Θα διπλασιαστεί',
    wrongSummaries: ['Θα υποδιπλασιαστεί', 'Θα μείνει σταθερή'],
  },
  {
    stepNumber: 2,
    blockId: 'demo-h-q2',
    blockTitle: 'Σταθερά k Ελατηρίου (Hint)',
    blockKind: 'multiple-choice',
    difficulty: 0.3,
    factorGroup: 2,
    helpMode: 'hint',
    correctSummary: 'k = 10 N/m',
    wrongSummaries: ['k = 5 N/m', 'k = 20 N/m'],
  },
  {
    stepNumber: 3,
    blockId: 'demo-h-q3',
    blockTitle: 'Όριο Ελαστικότητας',
    blockKind: 'true-false',
    difficulty: -0.2,
    factorGroup: 1,
    helpMode: 'none',
    correctSummary: 'Σωστό',
    wrongSummaries: ['Λάθος'],
  },
  {
    stepNumber: 4,
    blockId: 'demo-h-q4',
    blockTitle: 'Μονάδα Σταθεράς k',
    blockKind: 'multiple-choice',
    difficulty: -0.1,
    factorGroup: 1,
    helpMode: 'none',
    correctSummary: 'N/m',
    wrongSummaries: ['N·m', 'kg/m'],
  },
  {
    stepNumber: 5,
    blockId: 'demo-h-q5',
    blockTitle: 'Υπόθεση (Puzzle): F ↔ Δl',
    blockKind: 'hypothesis-puzzle',
    difficulty: 0.05,
    factorGroup: 2,
    helpMode: 'none',
    correctSummary: 'Όταν αυξάνεται η δύναμη, τότε αυξάνεται η επιμήκυνση',
    wrongSummaries: ['Όταν αυξάνεται η δύναμη, τότε μειώνεται η επιμήκυνση'],
  },
  {
    stepNumber: 6,
    blockId: 'demo-h-q6',
    blockTitle: 'Κλίση Διαγράμματος F–x (Αλβέρτος AI)',
    blockKind: 'multiple-choice',
    difficulty: 0.55,
    factorGroup: 2,
    helpMode: 'agent',
    correctSummary: 'Το σκληρότερο ελατήριο έχει μεγαλύτερη κλίση (μεγαλύτερο k)',
    wrongSummaries: ['Έχει μικρότερη κλίση', 'Έχουν την ίδια κλίση'],
  },
];

const SAMPLE_PRESSURE_DIALOGUES: AlbertRecordedTurn[][] = [
  [
    { role: 'student', text: 'Πολλαπλασιάζω το 100 με το 0,2;' },
    {
      role: 'albert',
      text: 'Καλή ερώτηση! Θυμήσου τον ορισμό της πίεσης: όταν η ίδια δύναμη μοιράζεται σε μικρότερη επιφάνεια, η πίεση μεγαλώνει ή μικραίνει;',
    },
    { role: 'student', text: 'Μεγαλώνει! Άρα πρέπει να διαιρέσω το 100 με το 0,2;' },
    {
      role: 'albert',
      text: 'Ακριβώς! Πόσες φορές χωράει το 0,2 μέσα στο 100; Κάνε τη διαίρεση και διάλεξε την απάντησή σου!',
    },
  ],
  [
    { role: 'student', text: 'Δώσε μου ένα μικρό στοιχείο για να ξεκινήσω' },
    {
      role: 'albert',
      text: 'Κοίτα τις μονάδες του Pascal: 1 Pa = 1 N/m². Ποια πράξη δείχνει η κάθετος «/» ανάμεσα στα Newton και στα m²;',
    },
    { role: 'student', text: 'Διαίρεση! Δύναμη διά εμβαδόν.' },
    {
      role: 'albert',
      text: 'Μπράβο! Τώρα αντικατάστησε F = 100 N και A = 0,2 m² — πρόσεχε μόνο τη διαίρεση με δεκαδικό!',
    },
    { role: 'student', text: '100 / 0,2 είναι σαν 1000 / 2;' },
    {
      role: 'albert',
      text: 'Πολύ έξυπνο κόλπο! Υπολόγισε τώρα το 1000 / 2 και επίλεξε τη σωστή απάντηση.',
    },
  ],
  [
    { role: 'student', text: 'Μπερδεύτηκα, πες μου απλά αν είναι 20 ή 500!' },
    {
      role: 'albert',
      text: 'Δεν θα σου χαλάσω την ανακάλυψη! Σκέψου: αν διαιρέσεις 10 ευρώ σε κομμάτια των 0,5 ευρώ, παίρνεις περισσότερα ή λιγότερα από 10 κομμάτια;',
    },
    { role: 'student', text: 'Περισσότερα, 20 κομμάτια!' },
    {
      role: 'albert',
      text: 'Τέλεια! Άρα όταν διαιρούμε το 100 με το 0,2 (που είναι μικρότερο από 1), το αποτέλεσμα θα είναι μεγαλύτερο ή μικρότερο από 100;',
    },
  ],
];

const SAMPLE_HOOKE_DIALOGUES: AlbertRecordedTurn[][] = [
  [
    { role: 'student', text: 'Τι δείχνει η κλίση στο διάγραμμα F–x;' },
    {
      role: 'albert',
      text: 'Σκέψου: σε ένα σκληρό ελατήριο χρειάζεσαι μεγάλη ή μικρή δύναμη F για να το τεντώσεις κατά 1 cm;',
    },
    { role: 'student', text: 'Μεγάλη δύναμη!' },
    {
      role: 'albert',
      text: 'Ακριβώς! Άρα για το ίδιο x στον οριζόντιο άξονα, η ευθεία του σκληρού ελατηρίου θα ανεβαίνει πιο απότομα ή πιο χαμηλά;',
    },
  ],
  [
    { role: 'student', text: 'Βοήθησέ με να το σκεφτώ βήμα-βήμα' },
    {
      role: 'albert',
      text: 'Η κλίση μιας ευθείας από το (0,0) είναι το πηλίκο F / x. Ποιο φυσικό μέγεθος ισούται με F / x στον νόμο του Hooke;',
    },
    { role: 'student', text: 'Η σταθερά k του ελατηρίου!' },
    {
      role: 'albert',
      text: 'Μπράβο! Άρα μεγαλύτερο k σημαίνει μεγαλύτερη ή μικρότερη κλίση;',
    },
  ],
];

function sigmoid(x: number): number {
  return 1 / (1 + Math.exp(-x));
}

/**
 * Generates 300 realistic demo students in a balanced 3-arm RCT longitudinal design
 * (100 Control / 100 Hint / 100 Albert AI) across 5 chronological worksheets:
 *   T1: Pre-test (baseline equivalence, NO help)
 *   T2: Worksheet 1 — Pressure (intervention starts)
 *   T3: Worksheet 2 — Hooke's Law (cumulative gain)
 *   T4: Worksheet 3 — Newton's Laws (deepening)
 *   T5: Post-test (retention/transfer assessment, NO help)
 * Total = 1,500 submissions inside the isolated `demo_worksheet_submissions` collection.
 */
export async function generateDemo100StudentsSandbox(params: {
  teacherUid: string;
  teacherNickname: string;
}): Promise<{ createdCount: number }> {
  const { teacherUid, teacherNickname } = params;
  // Clear any previous demo sandbox seed first so the 300-student RCT dataset stays clean
  await clearDemoSandboxSubmissions(teacherUid);
  const rng = mulberry32(20261219);

  // Balanced 3-arm experimental groups (100 students each, identical baseline ability distribution)
  type Arm = 'none' | 'hint' | 'agent';
  const armMeta: Record<Arm, { cls: string; label: string }> = {
    none: { cls: 'ΟΜ.Α', label: 'Ομ.Α (Χωρίς)' },
    hint: { cls: 'ΟΜ.Β', label: 'Ομ.Β (Hint)' },
    agent: { cls: 'ΟΜ.Γ', label: 'Ομ.Γ (Αλβέρτος AI)' },
  };

  const worksheets: Array<{
    slug: string;
    title: string;
    questions: DemoQuestionDef[];
    targetSteps: Set<number>;
    dialogues: AlbertRecordedTurn[][];
    armWaveBoost: Record<Arm, number>;
    dayOffset: number;
  }> = [
    {
      slug: 'demo-t1-pretest-300',
      title: 'T1 · Pre-test: Βασικές Έννοιες Μηχανικής [DEMO 300]',
      questions: PRETEST_QUESTIONS,
      targetSteps: new Set<number>(), // Pure Pre-test: NO scaffolding in any group (Baseline Equivalence!)
      dialogues: [],
      armWaveBoost: { none: 0.0, hint: 0.0, agent: 0.0 },
      dayOffset: 28,
    },
    {
      slug: 'demo-t2-pressure-300',
      title: 'T2 · Φύλλο 1: Πίεση & Υδροστατική [DEMO 300]',
      questions: PRESSURE_QUESTIONS,
      targetSteps: new Set([3, 7]),
      dialogues: SAMPLE_PRESSURE_DIALOGUES,
      armWaveBoost: { none: 0.14, hint: 0.36, agent: 0.58 },
      dayOffset: 21,
    },
    {
      slug: 'demo-t3-hooke-300',
      title: 'T3 · Φύλλο 2: Νόμος του Hooke & Ελατήριο [DEMO 300]',
      questions: HOOKE_QUESTIONS,
      targetSteps: new Set([2, 6]),
      dialogues: SAMPLE_HOOKE_DIALOGUES,
      armWaveBoost: { none: 0.24, hint: 0.64, agent: 1.02 },
      dayOffset: 14,
    },
    {
      slug: 'demo-t4-newton-300',
      title: 'T4 · Φύλλο 3: Νόμοι του Newton & Τριβή [DEMO 300]',
      questions: NEWTON_QUESTIONS,
      targetSteps: new Set([3, 7]),
      dialogues: SAMPLE_NEWTON_DIALOGUES,
      armWaveBoost: { none: 0.32, hint: 0.88, agent: 1.38 },
      dayOffset: 7,
    },
    {
      slug: 'demo-t5-posttest-300',
      title: 'T5 · Post-test: Τελική Αποτίμηση Μηχανικής [DEMO 300]',
      questions: POSTTEST_QUESTIONS,
      targetSteps: new Set<number>(), // Pure Post-test: NO scaffolding (measures true retention & transfer!)
      dialogues: [],
      armWaveBoost: { none: 0.36, hint: 0.92, agent: 1.52 },
      dayOffset: 1,
    },
  ];

  // Generate 300 students with 2 correlated latent factors + balanced 4-school equity profiles & gender:
  // factor1 = Conceptual Understanding & Definitions, factor2 = Application & Problem-Solving
  const demoProfiles: SchoolSocioProfile[] = [
    'zep_roma',
    'island_remote',
    'suburban_middle',
    'urban_high',
  ];
  const profileBaselineShift: Record<SchoolSocioProfile, number> = {
    zep_roma: -0.46,
    island_remote: -0.18,
    rural: -0.12,
    suburban_middle: 0.12,
    urban_high: 0.44,
  };
  const profileAiEquityLift: Record<SchoolSocioProfile, number> = {
    zep_roma: 0.52,
    island_remote: 0.34,
    rural: 0.25,
    suburban_middle: 0.12,
    urban_high: 0.0,
  };

  const studentProfiles = Array.from({ length: 300 }, (_, i) => {
    const idx = i + 1;
    const arm: Arm = i < 100 ? 'none' : i < 200 ? 'hint' : 'agent';
    const cls = armMeta[arm].cls;
    const code = `Μαθητής ${String(idx).padStart(3, '0')}`;
    const codeNorm = `demo_m${String(idx).padStart(3, '0')}`;
    const schoolProfile = demoProfiles[i % 4];
    const gender: StudentGender = i % 2 === 0 ? 'boy' : 'girl';
    const homeLanguage: StudentHomeLanguage =
      schoolProfile === 'zep_roma' && rng() < 0.72
        ? 'bilingual_other'
        : rng() < 0.08
        ? 'bilingual_other'
        : 'greek';
    const baseShift = profileBaselineShift[schoolProfile];
    const general = baseShift + randNormal(rng) * 0.45;
    const factor1 = general + randNormal(rng) * 1.1;
    const factor2 = general + randNormal(rng) * 1.1;
    const studentMeta: StudentDemographicMeta = {
      gender,
      homeLanguage,
      schoolProfile,
      gradeLevel: 'B_GYM',
    };
    return { idx, arm, cls, code, codeNorm, factor1, factor2, schoolProfile, studentMeta };
  });

  const allDocs: Array<{ id: string; payload: Record<string, unknown> }> = [];
  const now = Date.now();

  for (let wIdx = 0; wIdx < worksheets.length; wIdx++) {
    const ws = worksheets[wIdx];
    const waveProgress = wIdx / Math.max(1, worksheets.length - 1); // 0 at Pre-test -> 1 at Post-test
    for (const st of studentProfiles) {
      const equityBoost =
        st.arm === 'agent'
          ? profileAiEquityLift[st.schoolProfile] * waveProgress
          : st.arm === 'hint'
          ? profileAiEquityLift[st.schoolProfile] * 0.45 * waveProgress
          : 0;
      const boost = ws.armWaveBoost[st.arm] + equityBoost;
      const f1 = st.factor1 + boost + randNormal(rng) * 0.18;
      const f2 = st.factor2 + boost + randNormal(rng) * 0.18;
      const answers: Record<string, StepAnswerRecord> = {};
      let correctCount = 0;

      for (const q of ws.questions) {
        const ability = q.factorGroup === 1 ? f1 : f2;
        let albertHintOpened = false;
        let albertTurnsCount = 0;
        let albertTranscript: AlbertRecordedTurn[] | undefined;

        const isTargetStep = ws.targetSteps.has(q.stepNumber);
        let helpLift = 0;
        if (isTargetStep && st.arm === 'hint') {
          if (rng() < 0.88) {
            albertHintOpened = true;
            helpLift = 1.05;
          }
        } else if (isTargetStep && st.arm === 'agent') {
          if (rng() < 0.9) {
            const template = ws.dialogues[Math.floor(rng() * ws.dialogues.length)];
            albertTranscript = template;
            albertTurnsCount = template.filter((t) => t.role === 'student').length;
            helpLift = 1.85;
          }
        }

        const pCorrect = sigmoid(1.65 * (ability - q.difficulty) + helpLift);
        const isCorrect = rng() < pCorrect;
        if (isCorrect) correctCount++;

        const attempts = isCorrect
          ? albertTurnsCount > 0
            ? rng() < 0.78
              ? 1
              : 2
            : rng() < 0.65
            ? 1
            : rng() < 0.85
            ? 2
            : 3
          : rng() < 0.45
          ? 2
          : 3;

        const wrongChoice = q.wrongSummaries[Math.floor(rng() * q.wrongSummaries.length)] || 'Λάθος';
        const tsIso = new Date(
          now - ws.dayOffset * 86_400_000 + st.idx * 30_000 + q.stepNumber * 8_000
        ).toISOString();

        answers[q.blockId] = {
          blockId: q.blockId,
          stepNumber: q.stepNumber,
          blockTitle: q.blockTitle,
          blockKind: q.blockKind,
          status: isCorrect ? 'correct' : 'wrong',
          attempts,
          answerSummary: isCorrect ? q.correctSummary : wrongChoice,
          updatedAt: tsIso,
          ...(albertHintOpened ? { albertHintOpened: true } : {}),
          ...(albertTurnsCount > 0 ? { albertTurnsCount } : {}),
          ...(albertTranscript ? { albertTranscript } : {}),
        };
      }

      const id = `demo_seed_${teacherUid.slice(0, 10)}_${ws.slug}_${st.codeNorm}`;
      const createdAt = new Date(now - ws.dayOffset * 86_400_000 + st.idx * 20_000).toISOString();
      const updatedAt = new Date(now - ws.dayOffset * 86_400_000 + st.idx * 20_000 + 600_000).toISOString();

      allDocs.push({
        id,
        payload: {
          id,
          teacherUid,
          teacherNickname: teacherNickname || 'demo',
          worksheetSlug: ws.slug,
          worksheetTitle: ws.title,
          studentCode: st.code,
          studentCodeNorm: st.codeNorm,
          classSection: st.cls,
          classSectionNorm: st.cls,
          answersJson: JSON.stringify(answers),
          answeredCount: ws.questions.length,
          correctCount,
          totalGradable: ws.questions.length,
          submitted: true,
          submittedAt: updatedAt,
          studentProfileJson: JSON.stringify(st.studentMeta),
          createdAt,
          updatedAt,
        },
      });
    }
  }

  // Commit in batches of 400 (Firestore limit is 500 per batch)
  const colRef = collection(db, DEMO_SUBMISSIONS_COLLECTION);
  for (let i = 0; i < allDocs.length; i += 400) {
    const batch = writeBatch(db);
    for (const item of allDocs.slice(i, i + 400)) {
      batch.set(doc(colRef, item.id), item.payload);
    }
    await batch.commit();
  }

  return { createdCount: allDocs.length };
}

export async function listDemoSandboxSubmissions(
  teacherUid: string
): Promise<WorksheetSubmission[]> {
  const q = query(
    collection(db, DEMO_SUBMISSIONS_COLLECTION),
    where('teacherUid', '==', teacherUid)
  );
  const snap = await getDocs(q);
  const out: WorksheetSubmission[] = [];
  snap.forEach((d) => {
    const data = d.data() as Record<string, unknown>;
    let answers: Record<string, StepAnswerRecord> = {};
    if (typeof data.answersJson === 'string') {
      try {
        answers = JSON.parse(data.answersJson);
      } catch {
        answers = {};
      }
    }
    let studentProfile: StudentDemographicMeta | undefined;
    if (typeof data.studentProfileJson === 'string') {
      try {
        studentProfile = JSON.parse(data.studentProfileJson) as StudentDemographicMeta;
      } catch {
        studentProfile = undefined;
      }
    }
    out.push({
      id: String(data.id || d.id),
      teacherUid: String(data.teacherUid || ''),
      teacherNickname: String(data.teacherNickname || ''),
      worksheetSlug: String(data.worksheetSlug || ''),
      worksheetTitle: String(data.worksheetTitle || 'Demo Φύλλο'),
      studentCode: String(data.studentCode || ''),
      studentCodeNorm: String(data.studentCodeNorm || ''),
      classSection: String(data.classSection || ''),
      classSectionNorm: String(data.classSectionNorm || ''),
      answers,
      answeredCount: Number(data.answeredCount || 0),
      correctCount: Number(data.correctCount || 0),
      totalGradable: Number(data.totalGradable || 0),
      submitted: Boolean(data.submitted),
      submittedAt: typeof data.submittedAt === 'string' ? data.submittedAt : undefined,
      ...(studentProfile ? { studentProfile } : {}),
      createdAt: String(data.createdAt || ''),
      updatedAt: String(data.updatedAt || ''),
    });
  });
  return out.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
}

export async function clearDemoSandboxSubmissions(teacherUid: string): Promise<number> {
  const q = query(
    collection(db, DEMO_SUBMISSIONS_COLLECTION),
    where('teacherUid', '==', teacherUid)
  );
  const snap = await getDocs(q);
  if (snap.empty) return 0;

  const docs = snap.docs;
  for (let i = 0; i < docs.length; i += 400) {
    const batch = writeBatch(db);
    for (const d of docs.slice(i, i + 400)) {
      batch.delete(d.ref);
    }
    await batch.commit();
  }
  return docs.length;
}
