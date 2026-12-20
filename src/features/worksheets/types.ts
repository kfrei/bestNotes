import type {
  WorksheetPedagogicalStrategy,
  WorksheetSkillTag,
  WorksheetWorkMode,
} from './pedagogicalStrategies';

export type WorksheetBlockKind =
  | 'section-header'
  | 'data-table'
  | 'graph'
  | 'youtube-video'
  | 'table-graph'
  | 'multiple-choice'
  | 'true-false'
  | 'cloze-drag'
  | 'hypothesis-puzzle'
  | 'variable-control'
  | 'rich-media'
  | 'sketch-pad'
  | 'student-upload';

export type WorksheetFlowRowLayout = '1' | '1-1' | '1-2' | '2-1';

export interface WorksheetFlowRow {
  id: string;
  layout: WorksheetFlowRowLayout;
  /** Length 1 for '1', length 2 for '1-1' | '1-2' | '2-1'. Null means empty column slot. */
  blockIds: Array<string | null>;
}

export interface WorksheetTableCell {
  value: string;
  /** When true, value is shown as a fixed hint to the student; when false, student must fill it. */
  locked: boolean;
}

export interface DataTableWorksheetBlock extends WorksheetBlockBase {
  kind: 'data-table';
  columns: string[];
  rows: Array<{ id: string; cells: WorksheetTableCell[] }>;
  tolerancePct: number;
  allowStudentAddRow: boolean;
}

export interface GraphWorksheetBlock extends WorksheetBlockBase {
  kind: 'graph';
  xLabel: string;
  yLabel: string;
  xMax: number;
  yMax: number;
  /** Optional custom step for horizontal/vertical axis ticks (auto-computed nice step when omitted) */
  xStep?: number;
  yStep?: number;
  /** Optional ID of a DataTableWorksheetBlock on the same page */
  linkedTableId?: string;
  xColIdx?: number;
  yColIdx?: number;
  /** 'auto-plot': pulls values from linked table; 'student-drag': student plots/drags points on axes */
  graphMode: 'auto-plot' | 'student-drag';
  tolerancePct: number;
  /** Target points when graph is standalone (not linked to a table) */
  standalonePoints?: Array<{ id: string; x: number; y: number; locked?: boolean }>;
}

export interface YouTubeVideoWorksheetBlock extends WorksheetBlockBase {
  kind: 'youtube-video';
  youtubeUrl: string;
  videoId: string;
}

export interface WorksheetTableRow {
  id: string;
  x: number;
  yExpected: number;
  /** When true, the y value is shown pre-filled to the student as a reference point. */
  locked?: boolean;
}

export type WorksheetFontKey =
  | 'sans'
  | 'marker'
  | 'niki'
  | 'akrivi'
  | 'calligraphic'
  | 'neohellenic';

export type WorksheetHelpMode = 'none' | 'hint' | 'agent';

export const CLOSED_ENDED_WORKSHEET_KINDS: ReadonlySet<WorksheetBlockKind> = new Set<WorksheetBlockKind>([
  'multiple-choice',
  'true-false',
  'cloze-drag',
  'hypothesis-puzzle',
  'variable-control',
]);

export function isClosedEndedWorksheetBlock(block: { kind: WorksheetBlockKind }): boolean {
  return CLOSED_ENDED_WORKSHEET_KINDS.has(block.kind);
}

export interface WorksheetBlockBase {
  id: string;
  version: 1;
  kind: WorksheetBlockKind;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Optional proportional visual scale (0.65–1.85) controlled via diagonal corner resize */
  scale?: number;
  /** Optional typography applied across the block */
  fontFamily?: WorksheetFontKey;
  /** Bold weight toggle (defaults to true for headings/prompts) */
  isBold?: boolean;
  /** Color applied ONLY to the title / question prompt (answers remain dark/black) */
  titleColor?: string;
  title: string;
  /** When false, hides the student's instant "Έλεγχος" button & right/wrong reveal (answers graded on final submission). Defaults to true. */
  allowSelfCheck?: boolean;
  /** Per-question Albert AI help mode: 'none' (default), 'hint' (teacher/AI static hint), or 'agent' (open Socratic AI tutor). */
  helpMode?: WorksheetHelpMode;
  /** Optional teacher-edited / AI-generated hint text shown by Albert in 'hint' mode (and passed as guidance in 'agent' mode). */
  hintText?: string;
  /** Max student-Albert Q&A turns per question in 'agent' mode (5 or 10; defaults to 5). */
  albertMaxTurns?: 5 | 10;
  /** Pedagogical strategy shaping how Albert guides the student on this question */
  pedagogicalStrategy?: WorksheetPedagogicalStrategy;
  /** Target cognitive/scientific skill measured by this question (for construct validity & SPSS) */
  skillTag?: WorksheetSkillTag;
  /** Whether this block belongs to an individual or collaborative group worksheet */
  workMode?: WorksheetWorkMode;
  points: number;
  locale: 'el' | 'en';
  /** Future-proof metadata for Community Block Sharing & Subject Library */
  subject?: string;
  grade?: string;
  tags?: string[];
  sharedBlockId?: string;
  layerId?: string;
  zOrder?: number;
  /** Optional shared group identifier so grouped blocks move/select together */
  groupId?: string;
  createdAt?: string;
}

export interface TableGraphWorksheetBlock extends WorksheetBlockBase {
  kind: 'table-graph';
  xLabel: string;
  yLabel: string;
  xMax: number;
  yMax: number;
  /** Optional custom step for horizontal/vertical axis ticks (auto-computed nice step when omitted) */
  xStep?: number;
  yStep?: number;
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
  /** 'grid' = 2 columns (2x2), 'stack' = 1 column (one below another for long answers) */
  layout?: 'grid' | 'stack';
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

export type HypothesisPieceRole = 'fixed' | 'verb' | 'variable';

export interface HypothesisPuzzlePiece {
  id: string;
  text: string;
  role: HypothesisPieceRole;
}

export interface HypothesisPuzzleWorksheetBlock extends WorksheetBlockBase {
  kind: 'hypothesis-puzzle';
  sentence: string;
  pieces: HypothesisPuzzlePiece[];
  verbAlternatives: string[];
  variableAlternatives: string[];
  /** 'check' = auto-grade ✓/✕; 'open' = record student hypothesis before experiment */
  gradingMode: 'check' | 'open';
}

export interface VariableControlItem {
  id: string;
  name: string;
  unit: string;
  /** Predefined discrete values for the slider configured by the teacher */
  sliderValues: string[];
}

export interface VariableControlWorksheetBlock extends WorksheetBlockBase {
  kind: 'variable-control';
  /** Short inquiry question shown above the variables */
  prompt: string;
  /** Independent / controlled variables configured by the teacher */
  variables: VariableControlItem[];
  /** Dependent variable — what will be measured */
  measuredName: string;
  measuredUnit: string;
  /** Optional target variable ID if the teacher requires a specific variable to be varied */
  expectedVaryVariableId?: string;
}

export interface RichMediaWorksheetBlock extends WorksheetBlockBase {
  kind: 'rich-media';
  /** Explanatory text, theory note, or activity instructions */
  bodyText: string;
  /** Optional embedded image (base64 dataUrl or URL) */
  imageDataUrl?: string;
  /** Optional caption under the image */
  imageCaption?: string;
}

export interface SketchPadStroke {
  color: string;
  width: number;
  points: Array<{ x: number; y: number }>;
}

export interface SketchPadWorksheetBlock extends WorksheetBlockBase {
  kind: 'sketch-pad';
  /** Prompt / drawing instruction shown above the pad */
  prompt: string;
  /** Logical canvas height in px (default 240) */
  canvasHeight: number;
  /** Optional background grid style */
  gridStyle?: 'blank' | 'dots' | 'grid';
  /** Optional strokes drawn by teacher as template/starter */
  strokes: SketchPadStroke[];
}

export interface StudentUploadWorksheetBlock extends WorksheetBlockBase {
  kind: 'student-upload';
  prompt: string;
  allowCamera: boolean;
  allowFile: boolean;
  allowText: boolean;
  allowLink: boolean;
  allowVoice?: boolean;
  allowSketch?: boolean;
}

export interface SectionHeaderWorksheetBlock extends WorksheetBlockBase {
  kind: 'section-header';
  subtitle?: string;
}

export type WorksheetBlockObject =
  | SectionHeaderWorksheetBlock
  | DataTableWorksheetBlock
  | GraphWorksheetBlock
  | YouTubeVideoWorksheetBlock
  | TableGraphWorksheetBlock
  | MultipleChoiceWorksheetBlock
  | TrueFalseWorksheetBlock
  | ClozeDragWorksheetBlock
  | HypothesisPuzzleWorksheetBlock
  | VariableControlWorksheetBlock
  | RichMediaWorksheetBlock
  | SketchPadWorksheetBlock
  | StudentUploadWorksheetBlock;

/** Extract 11-char YouTube video ID from watch, youtu.be, shorts, or embed URLs */
export function extractYouTubeVideoId(rawUrl: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const u = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    if (u.hostname.includes('youtu.be')) {
      return u.pathname.replace(/^\//, '').slice(0, 11);
    }
    const v = u.searchParams.get('v');
    if (v && v.length >= 11) return v.slice(0, 11);
    const parts = u.pathname.split('/').filter(Boolean);
    const embedIdx = parts.findIndex((p) => p === 'embed' || p === 'shorts' || p === 'live');
    if (embedIdx >= 0 && parts[embedIdx + 1]) return parts[embedIdx + 1].slice(0, 11);
  } catch {
    const m = trimmed.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([a-zA-Z0-9_-]{11})/);
    if (m) return m[1];
  }
  return '';
}

export interface SmartEmbedResolution {
  provider: 'youtube' | 'phet' | 'geogebra' | 'vimeo' | 'embed' | 'none';
  videoId?: string;
  embedUrl?: string;
  label?: string;
}

/**
 * Resolve any pasted URL or <iframe src="..."> snippet into a safe inline embed:
 * supports YouTube, PhET Colorado HTML5 sims, GeoGebra, Vimeo, Desmos, Wordwall, LearningApps, etc.
 */
export function resolveSmartEmbedUrl(
  rawInput: string,
  locale: 'el' | 'en' = 'el'
): SmartEmbedResolution {
  let raw = (rawInput || '').trim();
  if (!raw) return { provider: 'none' };

  // Extract src="..." if the teacher pasted a full <iframe ...> embed snippet
  const iframeSrcMatch = raw.match(/<iframe[^>]+src=["']([^"']+)["']/i);
  if (iframeSrcMatch?.[1]) {
    raw = iframeSrcMatch[1].trim();
  }

  // Reject dangerous protocols
  if (/^(javascript|data|vbscript|file):/i.test(raw)) {
    return { provider: 'none' };
  }

  // 1. YouTube
  const ytId = extractYouTubeVideoId(raw);
  if (ytId && (raw.includes('youtu') || /^[a-zA-Z0-9_-]{11}$/.test(raw))) {
    return { provider: 'youtube', videoId: ytId, label: 'YouTube' };
  }

  const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  let u: URL;
  try {
    u = new URL(normalized);
  } catch {
    return { provider: 'none' };
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return { provider: 'none' };

  const host = u.hostname.toLowerCase();

  // 2. PhET Colorado (convert normal sim page URLs to direct HTML5 _all.html?locale=...)
  if (host.includes('phet.colorado.edu')) {
    if (u.pathname.includes('/sims/html/')) {
      return { provider: 'phet', embedUrl: u.toString(), label: 'PhET Simulation' };
    }
    const simMatch = u.pathname.match(/\/simulations\/([a-z0-9-]+)/i);
    if (simMatch?.[1]) {
      const slug = simMatch[1].toLowerCase();
      const lang = u.pathname.includes('/el/') ? 'el' : u.pathname.includes('/en/') ? 'en' : locale;
      return {
        provider: 'phet',
        embedUrl: `https://phet.colorado.edu/sims/html/${slug}/latest/${slug}_all.html?locale=${lang}`,
        label: `PhET: ${slug}`,
      };
    }
    return { provider: 'phet', embedUrl: u.toString(), label: 'PhET' };
  }

  // 3. GeoGebra
  if (host.includes('geogebra.org')) {
    const mMatch = u.pathname.match(/\/(?:m|classic|calculator)\/([a-z0-9]+)/i);
    if (mMatch?.[1] && !u.pathname.includes('/material/iframe/')) {
      return {
        provider: 'geogebra',
        embedUrl: `https://www.geogebra.org/material/iframe/id/${mMatch[1]}`,
        label: 'GeoGebra',
      };
    }
    return { provider: 'geogebra', embedUrl: u.toString(), label: 'GeoGebra' };
  }

  // 4. Vimeo
  if (host.includes('vimeo.com')) {
    const vMatch = u.pathname.match(/\/(\d{6,12})/);
    if (vMatch?.[1]) {
      return {
        provider: 'vimeo',
        embedUrl: `https://player.vimeo.com/video/${vMatch[1]}`,
        label: 'Vimeo',
      };
    }
  }

  // 5. Any other HTTPS embed (Desmos, Wordwall, LearningApps, Genially, Google Slides, etc.)
  return {
    provider: 'embed',
    embedUrl: u.toString(),
    label: host.replace(/^www\./, ''),
  };
}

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

export function createDefaultDataTableBlock(
  locale: 'el' | 'en',
  x: number,
  y: number,
  layerId?: string,
  zOrder?: number
): DataTableWorksheetBlock {
  return {
    id: makeUid('ws-tbl'),
    version: 1,
    kind: 'data-table',
    x,
    y,
    width: 340,
    height: 230,
    title: '',
    points: 2,
    locale,
    columns: ['x (m)', 'F (N)'],
    rows: [
      { id: 'r1', cells: [{ value: '1', locked: true }, { value: '10', locked: true }] },
      { id: 'r2', cells: [{ value: '2', locked: true }, { value: '20', locked: false }] },
      { id: 'r3', cells: [{ value: '3', locked: true }, { value: '30', locked: false }] },
    ],
    tolerancePct: 5,
    allowStudentAddRow: true,
    layerId,
    zOrder,
    createdAt: new Date().toISOString(),
  };
}

export function createDefaultGraphBlock(
  locale: 'el' | 'en',
  x: number,
  y: number,
  linkedTable?: DataTableWorksheetBlock,
  layerId?: string,
  zOrder?: number
): GraphWorksheetBlock {
  const isEl = locale === 'el';
  return {
    id: makeUid('ws-grp'),
    version: 1,
    kind: 'graph',
    x,
    y,
    width: 340,
    height: 255,
    title: isEl ? 'Διάγραμμα' : 'Graph',
    points: 2,
    locale,
    xLabel: linkedTable?.columns?.[0] || 'x (m)',
    yLabel: linkedTable?.columns?.[1] || 'F (N)',
    xMax: 4,
    yMax: 40,
    linkedTableId: linkedTable?.id,
    xColIdx: 0,
    yColIdx: 1,
    graphMode: linkedTable ? 'auto-plot' : 'student-drag',
    tolerancePct: 5,
    standalonePoints: [
      { id: 'sp1', x: 1, y: 10, locked: true },
      { id: 'sp2', x: 2, y: 20, locked: false },
      { id: 'sp3', x: 3, y: 30, locked: false },
    ],
    layerId,
    zOrder,
    createdAt: new Date().toISOString(),
  };
}

export function createDefaultYouTubeBlock(
  locale: 'el' | 'en',
  x: number,
  y: number,
  layerId?: string,
  zOrder?: number
): YouTubeVideoWorksheetBlock {
  const isEl = locale === 'el';
  return {
    id: makeUid('ws-yt'),
    version: 1,
    kind: 'youtube-video',
    x,
    y,
    width: 440,
    height: 290,
    title: isEl ? 'Βίντεο Πειράματος' : 'Experiment Video',
    points: 0,
    locale,
    youtubeUrl: '',
    videoId: '',
    layerId,
    zOrder,
    createdAt: new Date().toISOString(),
  };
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

export function createDefaultStudentUploadBlock(
  locale: 'el' | 'en',
  x: number,
  y: number,
  layerId?: string,
  zOrder?: number
): StudentUploadWorksheetBlock {
  const isEl = locale === 'el';
  return {
    id: makeUid('ws-upl'),
    version: 1,
    kind: 'student-upload',
    x,
    y,
    width: 480,
    height: 190,
    title: isEl ? 'Ανέβασμα / Απάντηση' : 'Upload / Response',
    points: 2,
    locale,
    prompt: isEl
      ? 'Ανέβασε φωτογραφία/σάρωση της λύσης σου, ή γράψε κείμενο / link:'
      : 'Upload a photo/scan of your work, or add text / a link:',
    allowCamera: true,
    allowFile: true,
    allowText: true,
    allowLink: true,
    allowVoice: true,
    allowSketch: true,
    layerId,
    zOrder,
    createdAt: new Date().toISOString(),
  };
}

export function createDefaultSectionHeaderBlock(
  locale: 'el' | 'en',
  x: number,
  y: number,
  layerId?: string,
  zOrder?: number
): SectionHeaderWorksheetBlock {
  const isEl = locale === 'el';
  return {
    id: makeUid('ws-sec'),
    version: 1,
    kind: 'section-header',
    x,
    y,
    width: 640,
    height: 54,
    title: isEl ? 'Εισαγωγή' : 'Introduction',
    subtitle: '',
    points: 0,
    locale,
    layerId,
    zOrder,
    createdAt: new Date().toISOString(),
  };
}

const HYPOTHESIS_ARTICLES = new Set([
  'ο', 'η', 'το', 'οι', 'τα', 'τον', 'την', 'του', 'της', 'των', 'τους', 'τις',
  'ένας', 'μία', 'μια', 'ένα', 'the', 'a', 'an',
]);

const HYPOTHESIS_FIXED_WORDS = new Set([
  'όταν', 'οταν', 'αν', 'εάν', 'εαν', 'τότε', 'τοτε', 'και', 'επειδή', 'επειδη',
  'καθώς', 'καθως', 'ενώ', 'ενω', 'άρα', 'αρα', 'σε', 'με', 'από', 'απο', 'για',
  'when', 'if', 'then', 'and', 'because', 'as', 'while', 'so', 'in', 'with',
]);

const HYPOTHESIS_VERB_WORDS = new Set([
  'αυξάνεται', 'αυξανεται', 'αυξάνει', 'αυξανει', 'μειώνεται', 'μειωνεται', 'μειώνει', 'μειωνει',
  'διπλασιάζεται', 'διπλασιαζεται', 'υποδιπλασιάζεται', 'υποδιπλασιαζεται', 'τριπλασιάζεται',
  'μένει', 'μενει', 'παραμένει', 'παραμενει', 'είναι', 'ειναι', 'γίνεται', 'γινεται',
  'μεγαλώνει', 'μικραίνει', 'ανεβαίνει', 'κατεβαίνει', 'σταματά', 'επιταχύνεται', 'επιβραδύνεται',
  'increases', 'increase', 'decreases', 'decrease', 'doubles', 'halves', 'stays', 'remains',
  'rises', 'drops', 'grows', 'shrinks', 'accelerates', 'slows',
]);

/**
 * Smartly split a teacher's hypothesis sentence into interlocking puzzle pieces,
 * keeping Greek/English articles attached to their nouns and auto-classifying
 * connectors (fixed), change verbs (verb), and physical quantities (variable).
 */
export function splitSentenceIntoHypothesisPieces(sentence: string): HypothesisPuzzlePiece[] {
  const cleaned = (sentence || '').trim().replace(/\s+/g, ' ');
  if (!cleaned) return [];

  // Split by spaces while preserving leading comma attached to connectors like ", τότε"
  const rawTokens = cleaned.split(' ').filter(Boolean);
  const grouped: string[] = [];

  for (let i = 0; i < rawTokens.length; i++) {
    let tok = rawTokens[i];
    // Move trailing comma onto next connector if next word is "τότε" / "then"
    const hasTrailingComma = tok.endsWith(',');
    const cleanTok = hasTrailingComma ? tok.slice(0, -1) : tok;
    const lower = cleanTok.toLowerCase();

    // Group article + following noun (e.g. "η" + "πίεση" -> "η πίεση")
    if (HYPOTHESIS_ARTICLES.has(lower) && !hasTrailingComma && i + 1 < rawTokens.length) {
      let nextTok = rawTokens[i + 1];
      const nextComma = nextTok.endsWith(',');
      if (nextComma) nextTok = nextTok.slice(0, -1);
      grouped.push(`${cleanTok} ${nextTok}`);
      if (nextComma) grouped.push(',');
      i++;
      continue;
    }

    // Group "μένει σταθερή/σταθερός/σταθερό" or "stays constant"
    if (
      (lower === 'μένει' || lower === 'παραμένει' || lower === 'stays' || lower === 'remains') &&
      i + 1 < rawTokens.length
    ) {
      const nextRaw = rawTokens[i + 1];
      const nextLow = nextRaw.replace(/[.,;]/g, '').toLowerCase();
      if (
        nextLow.startsWith('σταθερ') ||
        nextLow === 'constant' ||
        nextLow === 'unchanged' ||
        nextLow === 'same'
      ) {
        grouped.push(`${cleanTok} ${nextRaw.replace(/[.,;]+$/, '')}`);
        i++;
        continue;
      }
    }

    grouped.push(cleanTok.replace(/\.+$/, ''));
    if (hasTrailingComma) grouped.push(',');
  }

  // Merge standalone "," with the next connector token (e.g. "," + "τότε" -> ", τότε")
  const merged: string[] = [];
  for (let i = 0; i < grouped.length; i++) {
    if (grouped[i] === ',' && i + 1 < grouped.length) {
      merged.push(`, ${grouped[i + 1]}`);
      i++;
    } else if (grouped[i] !== ',') {
      merged.push(grouped[i]);
    }
  }

  return merged.map((text, idx) => {
    const bare = text.replace(/^,\s*/, '').replace(/[.,;!?]+$/, '').trim().toLowerCase();
    const firstWord = bare.split(' ')[0];
    let role: HypothesisPieceRole = 'variable';
    if (HYPOTHESIS_FIXED_WORDS.has(bare) || HYPOTHESIS_FIXED_WORDS.has(firstWord)) {
      role = 'fixed';
    } else if (HYPOTHESIS_VERB_WORDS.has(bare) || HYPOTHESIS_VERB_WORDS.has(firstWord)) {
      role = 'verb';
    } else if (bare.split(' ').length === 1 && bare.length <= 2) {
      role = 'fixed';
    }
    return {
      id: `hp-${idx}-${Date.now().toString(36).slice(-3)}`,
      text,
      role,
    };
  });
}

export function createDefaultHypothesisPuzzleBlock(
  locale: 'el' | 'en',
  x: number,
  y: number,
  layerId?: string,
  zOrder?: number
): HypothesisPuzzleWorksheetBlock {
  const isEl = locale === 'el';
  const sentence = isEl
    ? 'Όταν αυξάνεται η πίεση, τότε αυξάνεται η θερμοκρασία'
    : 'When the pressure increases, then the temperature increases';
  return {
    id: makeUid('ws-hyp'),
    version: 1,
    kind: 'hypothesis-puzzle',
    x,
    y,
    width: 600,
    height: 220,
    title: isEl ? 'Υπόθεση' : 'Hypothesis',
    points: 2,
    locale,
    sentence,
    pieces: splitSentenceIntoHypothesisPieces(sentence),
    verbAlternatives: isEl
      ? ['μειώνεται', 'μένει σταθερή']
      : ['decreases', 'stays constant'],
    variableAlternatives: isEl ? ['ο όγκος'] : ['the volume'],
    gradingMode: 'check',
    layerId,
    zOrder,
    createdAt: new Date().toISOString(),
  };
}

export function createDefaultVariableControlBlock(
  locale: 'el' | 'en',
  x: number,
  y: number,
  layerId?: string,
  zOrder?: number
): VariableControlWorksheetBlock {
  const isEl = locale === 'el';
  return {
    id: makeUid('ws-vc'),
    version: 1,
    kind: 'variable-control',
    x,
    y,
    width: 640,
    height: 360,
    title: isEl ? 'Στρατηγική Ελέγχου Μεταβλητών' : 'Variable Control Strategy',
    points: 2,
    locale,
    prompt: isEl
      ? 'Διερεύνηση: Από τι εξαρτάται η περίοδος του απλού εκκρεμούς;'
      : 'Investigation: What affects the period of a simple pendulum?',
    variables: isEl
      ? [
          {
            id: makeUid('vc-var'),
            name: 'Μήκος νήματος',
            unit: 'cm',
            sliderValues: ['20', '40', '60', '80', '100'],
          },
          {
            id: makeUid('vc-var'),
            name: 'Μάζα σφαιριδίου',
            unit: 'g',
            sliderValues: ['50', '100', '150', '200'],
          },
          {
            id: makeUid('vc-var'),
            name: 'Γωνία εκτροπής',
            unit: '°',
            sliderValues: ['5', '10', '15', '20'],
          },
        ]
      : [
          {
            id: makeUid('vc-var'),
            name: 'String length',
            unit: 'cm',
            sliderValues: ['20', '40', '60', '80', '100'],
          },
          {
            id: makeUid('vc-var'),
            name: 'Bob mass',
            unit: 'g',
            sliderValues: ['50', '100', '150', '200'],
          },
          {
            id: makeUid('vc-var'),
            name: 'Release angle',
            unit: '°',
            sliderValues: ['5', '10', '15', '20'],
          },
        ],
    measuredName: isEl ? 'Περίοδος ταλάντωσης T' : 'Oscillation period T',
    measuredUnit: 's',
    layerId,
    zOrder,
    createdAt: new Date().toISOString(),
  };
}

export function createDefaultRichMediaBlock(
  locale: 'el' | 'en',
  x: number,
  y: number,
  layerId?: string,
  zOrder?: number
): RichMediaWorksheetBlock {
  const isEl = locale === 'el';
  return {
    id: makeUid('ws-media'),
    version: 1,
    kind: 'rich-media',
    x,
    y,
    width: 560,
    height: 180,
    title: isEl ? 'Κείμενο / Εικόνα' : 'Text / Image',
    points: 0,
    locale,
    bodyText: isEl
      ? 'Παρατήρησε το φαινόμενο και σημείωσε τις βασικές σου παρατηρήσεις πριν ξεκινήσεις τη διερεύνηση.'
      : 'Observe the phenomenon and note your initial observations before starting the investigation.',
    layerId,
    zOrder,
    createdAt: new Date().toISOString(),
  };
}

export function createDefaultSketchPadBlock(
  locale: 'el' | 'en',
  x: number,
  y: number,
  layerId?: string,
  zOrder?: number
): SketchPadWorksheetBlock {
  const isEl = locale === 'el';
  return {
    id: makeUid('ws-sketch'),
    version: 1,
    kind: 'sketch-pad',
    x,
    y,
    width: 560,
    height: 290,
    title: isEl ? 'Πενάκι / Καμβάς' : 'Sketch Pad',
    points: 1,
    locale,
    prompt: isEl
      ? 'Σχεδίασε με το πενάκι σου το διάγραμμα δυνάμεων ή τη διάταξη του πειράματος:'
      : 'Sketch the force diagram or experimental setup below:',
    canvasHeight: 220,
    gridStyle: 'dots',
    strokes: [],
    layerId,
    zOrder,
    createdAt: new Date().toISOString(),
  };
}
