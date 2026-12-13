export type WorksheetBlockKind = 'table-graph' | 'multiple-choice' | 'true-false' | 'cloze-drag';

export interface WorksheetTableRow {
  id: string;
  x: number;
  yExpected: number;
  /** When true, the y value is shown pre-filled to the student as a reference point. */
  locked?: boolean;
}

export interface WorksheetBlockBase {
  id: string;
  version: 1;
  kind: WorksheetBlockKind;
  x: number;
  y: number;
  width: number;
  height: number;
  title: string;
  points: number;
  locale: 'el' | 'en';
  /** Future-proof metadata for Community Block Sharing & Subject Library */
  subject?: string;
  grade?: string;
  tags?: string[];
  sharedBlockId?: string;
  layerId?: string;
  zOrder?: number;
  createdAt?: string;
}

export interface TableGraphWorksheetBlock extends WorksheetBlockBase {
  kind: 'table-graph';
  xLabel: string;
  yLabel: string;
  xMax: number;
  yMax: number;
  /** 'auto-plot': student types missing y values & graph plots automatically.
   *  'student-drag': table shows (x, y) and student drags points onto the graph. */
  graphMode: 'auto-plot' | 'student-drag';
  tolerancePct: number;
  allowStudentAddRow: boolean;
  rows: WorksheetTableRow[];
}

export interface MultipleChoiceOption {
  id: string;
  text: string;
}

export interface MultipleChoiceWorksheetBlock extends WorksheetBlockBase {
  kind: 'multiple-choice';
  prompt: string;
  options: MultipleChoiceOption[];
  correctOptionId: string;
}

export interface TrueFalseWorksheetBlock extends WorksheetBlockBase {
  kind: 'true-false';
  statement: string;
  correctAnswer: boolean;
}

export interface ClozeDragWorksheetBlock extends WorksheetBlockBase {
  kind: 'cloze-drag';
  /** Plain sentence with [word] brackets marking each interactive drag-and-drop blank. */
  template: string;
  /** Extra distractor words added to the word bank. */
  distractors: string[];
}

export type WorksheetBlockObject =
  | TableGraphWorksheetBlock
  | MultipleChoiceWorksheetBlock
  | TrueFalseWorksheetBlock
  | ClozeDragWorksheetBlock;

/** Future-proof GDPR-compliant student submission record (Phase 2 Dashboard & School Leaderboards) */
export interface WorksheetSubmissionRecord {
  id: string;
  notebookId: string;
  classCode: string;
  /** Full name visible only to the class teacher */
  studentName: string;
  /** GDPR-safe public display name (e.g. "Μαρία Π.") for school leaderboards */
  publicDisplayName: string;
  studentUid?: string;
  schoolId?: string;
  score: number;
  maxScore: number;
  xpEarned: number;
  submittedAt: string;
}

export function parseClozeTemplate(template: string): Array<
  | { type: 'text'; text: string }
  | { type: 'blank'; index: number; expected: string }
> {
  const tokens: Array<
    | { type: 'text'; text: string }
    | { type: 'blank'; index: number; expected: string }
  > = [];
  const regex = /\[([^\]]+)\]/g;
  let lastIdx = 0;
  let blankIdx = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(template)) !== null) {
    if (match.index > lastIdx) {
      tokens.push({ type: 'text', text: template.slice(lastIdx, match.index) });
    }
    const word = match[1].trim();
    if (word) {
      tokens.push({ type: 'blank', index: blankIdx++, expected: word });
    }
    lastIdx = regex.lastIndex;
  }
  if (lastIdx < template.length) {
    tokens.push({ type: 'text', text: template.slice(lastIdx) });
  }
  return tokens;
}

function makeUid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function createDefaultTableGraphBlock(
  locale: 'el' | 'en',
  x: number,
  y: number,
  layerId?: string,
  zOrder?: number
): TableGraphWorksheetBlock {
  const isEl = locale === 'el';
  return {
    id: makeUid('ws-tg'),
    version: 1,
    kind: 'table-graph',
    x,
    y,
    width: 600,
    height: 290,
    title: isEl ? 'Νόμος του Hooke: F = 10·x' : "Hooke's Law: F = 10·x",
    points: 2,
    locale,
    xLabel: 'x (m)',
    yLabel: 'F (N)',
    xMax: 4,
    yMax: 40,
    graphMode: 'student-drag',
    tolerancePct: 5,
    allowStudentAddRow: true,
    rows: [
      { id: 'r1', x: 1, yExpected: 10, locked: true },
      { id: 'r2', x: 2, yExpected: 20, locked: false },
      { id: 'r3', x: 3, yExpected: 30, locked: false },
    ],
    layerId,
    zOrder,
    createdAt: new Date().toISOString(),
  };
}

export function createDefaultMultipleChoiceBlock(
  locale: 'el' | 'en',
  x: number,
  y: number,
  layerId?: string,
  zOrder?: number
): MultipleChoiceWorksheetBlock {
  const isEl = locale === 'el';
  return {
    id: makeUid('ws-mc'),
    version: 1,
    kind: 'multiple-choice',
    x,
    y,
    width: 540,
    height: 185,
    title: isEl ? 'Πολλαπλής Επιλογής' : 'Multiple Choice',
    points: 1,
    locale,
    prompt: isEl
      ? 'Ποια είναι η σταθερά k του ελατηρίου από τον παραπάνω πίνακα;'
      : 'What is the spring constant k from the table above?',
    options: [
      { id: 'A', text: isEl ? 'Α. k = 5 N/m' : 'A. k = 5 N/m' },
      { id: 'B', text: isEl ? 'Β. k = 10 N/m' : 'B. k = 10 N/m' },
      { id: 'C', text: isEl ? 'Γ. k = 20 N/m' : 'C. k = 20 N/m' },
      { id: 'D', text: isEl ? 'Δ. k = 30 N/m' : 'D. k = 30 N/m' },
    ],
    correctOptionId: 'B',
    layerId,
    zOrder,
    createdAt: new Date().toISOString(),
  };
}

export function createDefaultTrueFalseBlock(
  locale: 'el' | 'en',
  x: number,
  y: number,
  layerId?: string,
  zOrder?: number
): TrueFalseWorksheetBlock {
  const isEl = locale === 'el';
  return {
    id: makeUid('ws-tf'),
    version: 1,
    kind: 'true-false',
    x,
    y,
    width: 520,
    height: 140,
    title: isEl ? 'Σωστό / Λάθος' : 'True / False',
    points: 1,
    locale,
    statement: isEl
      ? 'Η δύναμη επαναφοράς ενός ιδανικού ελατηρίου είναι ανάλογη της επιμήκυνσης.'
      : 'The restoring force of an ideal spring is directly proportional to its extension.',
    correctAnswer: true,
    layerId,
    zOrder,
    createdAt: new Date().toISOString(),
  };
}

export function createDefaultClozeBlock(
  locale: 'el' | 'en',
  x: number,
  y: number,
  layerId?: string,
  zOrder?: number
): ClozeDragWorksheetBlock {
  const isEl = locale === 'el';
  return {
    id: makeUid('ws-cloze'),
    version: 1,
    kind: 'cloze-drag',
    x,
    y,
    width: 580,
    height: 195,
    title: isEl ? 'Συμπλήρωση Κενού' : 'Fill in the Blanks',
    points: 3,
    locale,
    template: isEl
      ? 'Στον νόμο του Hooke, η δύναμη επαναφοράς είναι [ανάλογη] με την [επιμήκυνση] και έχει [αντίθετη] κατεύθυνση.'
      : "In Hooke's law, the restoring force is [proportional] to the [extension] and acts in the [opposite] direction.",
    distractors: isEl ? ['αντιστρόφως ανάλογη'] : ['inversely proportional'],
    layerId,
    zOrder,
    createdAt: new Date().toISOString(),
  };
}
