import type { AiAnimationObject, NotePage } from '../../types/note';
import { buildPresetAnimationForVariant } from '../../stem-engines/ai/presetAnimationsLibrary';
import {
  splitSentenceIntoHypothesisPieces,
  type ClozeDragWorksheetBlock,
  type DataTableWorksheetBlock,
  type GraphWorksheetBlock,
  type HypothesisPuzzleWorksheetBlock,
  type MultipleChoiceWorksheetBlock,
  type SectionHeaderWorksheetBlock,
  type StudentUploadWorksheetBlock,
  type TrueFalseWorksheetBlock,
  type WorksheetBlockObject,
  type YouTubeVideoWorksheetBlock,
} from './types';

function makeDemoPage(
  templatePage: NotePage | undefined,
  pageIdx: number,
  worksheetBlocks: WorksheetBlockObject[],
  aiAnimations: AiAnimationObject[] = []
): NotePage {
  const now = Date.now().toString(36);
  return {
    id: templatePage?.id || `page-hooke-${pageIdx + 1}-${now}`,
    title: templatePage?.title || `Σελίδα ${pageIdx + 1}`,
    strokes: [],
    images: [],
    texts: [],
    tapes: [],
    template: 'grid',
    paperColor: '#fcfaf4',
    orientation: 'portrait',
    layers: templatePage?.layers?.length
      ? templatePage.layers
      : [{ id: 'layer-1', name: 'Στρώση 1', visible: true, locked: false, opacity: 1 }],
    worksheetBlocks,
    aiAnimations,
  };
}

/**
 * Generates a complete, publication-grade 3-page Interactive Worksheet Demo
 * on Hooke's Law featuring EVERY worksheet block type + ExplainBoards native
 * Spring simulation + Greek YouTube video + PhET HTML5 + GeoGebra.
 */
export function buildHookeDemoWorksheetPages(
  existingPages: NotePage[],
  locale: 'el' | 'en'
): NotePage[] {
  const isEl = locale === 'el';
  const nowIso = new Date().toISOString();
  const suffix = Date.now().toString(36);

  // --- PAGE 1: Intro, Native ExplainBoards Spring Sim, Greek YouTube, Hypothesis Puzzle, Data Table & Linked Graph ---
  const sec1: SectionHeaderWorksheetBlock = {
    id: `hk-sec1-${suffix}`,
    version: 1,
    kind: 'section-header',
    x: 34,
    y: 42,
    width: 726,
    height: 48,
    title: isEl ? 'Εισαγωγή & Πείραμα' : 'Introduction & Experiment',
    points: 0,
    locale,
    createdAt: nowIso,
  };

  // Native ExplainBoards 0-token interactive Spring Animation (plays in Teacher & Student Live PDF!)
  const springPreset = buildPresetAnimationForVariant('vertical-spring', locale);
  const page1Animations: AiAnimationObject[] = springPreset
    ? [
        {
          id: `hk-sim-spring-${suffix}`,
          title: isEl ? 'Προσομοίωση Ελατηρίου (ExplainBoards)' : 'Spring Simulation (ExplainBoards)',
          subtitle: springPreset.subtitle,
          htmlDoc: springPreset.htmlDoc,
          modelUsed: springPreset.modelUsed,
          x: 34,
          y: 106,
          width: 354,
          height: 256,
          createdAt: nowIso,
        },
      ]
    : [];

  const ytBlock: YouTubeVideoWorksheetBlock = {
    id: `hk-yt-${suffix}`,
    version: 1,
    kind: 'youtube-video',
    x: 404,
    y: 106,
    width: 356,
    height: 256,
    title: isEl ? 'Βίντεο: Δύναμη & Παραμόρφωση' : 'Video: Force & Deformation',
    points: 0,
    locale,
    youtubeUrl: 'https://youtu.be/K3doYa6fbbo',
    videoId: 'K3doYa6fbbo',
    createdAt: nowIso,
  };

  const hypSentence = isEl
    ? 'Όταν αυξάνεται η δύναμη, τότε αυξάνεται η επιμήκυνση'
    : 'When the force increases, then the extension increases';

  const hypBlock: HypothesisPuzzleWorksheetBlock = {
    id: `hk-hyp-${suffix}`,
    version: 1,
    kind: 'hypothesis-puzzle',
    x: 34,
    y: 384,
    width: 726,
    height: 235,
    title: isEl ? 'Υπόθεση Πειράματος' : 'Experiment Hypothesis',
    points: 2,
    locale,
    sentence: hypSentence,
    pieces: splitSentenceIntoHypothesisPieces(hypSentence),
    verbAlternatives: isEl
      ? ['μειώνεται', 'μένει σταθερή', 'διπλασιάζεται']
      : ['decreases', 'stays constant', 'doubles'],
    variableAlternatives: isEl ? ['η μάζα', 'η σταθερά k'] : ['the mass', 'the spring constant k'],
    gradingMode: 'check',
    createdAt: nowIso,
  };

  const tableId = `hk-tbl-${suffix}`;
  const tableBlock: DataTableWorksheetBlock = {
    id: tableId,
    version: 1,
    kind: 'data-table',
    x: 34,
    y: 688,
    width: 348,
    height: 255,
    title: isEl ? 'Μετρήσεις Ελατηρίου' : 'Spring Measurements',
    points: 3,
    locale,
    columns: ['x (m)', 'F (N)'],
    rows: [
      { id: 'hk-r1', cells: [{ value: '0.1', locked: true }, { value: '1', locked: true }] },
      { id: 'hk-r2', cells: [{ value: '0.2', locked: true }, { value: '2', locked: false }] },
      { id: 'hk-r3', cells: [{ value: '0.3', locked: true }, { value: '3', locked: false }] },
      { id: 'hk-r4', cells: [{ value: '0.4', locked: true }, { value: '4', locked: false }] },
    ],
    tolerancePct: 5,
    allowStudentAddRow: true,
    createdAt: nowIso,
  };

  const graphBlock: GraphWorksheetBlock = {
    id: `hk-grp-${suffix}`,
    version: 1,
    kind: 'graph',
    x: 398,
    y: 688,
    width: 362,
    height: 275,
    title: isEl ? 'Διάγραμμα F – x' : 'F – x Graph',
    points: 3,
    locale,
    xLabel: 'x (m)',
    yLabel: 'F (N)',
    xMax: 0.5,
    yMax: 5,
    xStep: 0.1,
    yStep: 1,
    linkedTableId: tableId,
    xColIdx: 0,
    yColIdx: 1,
    graphMode: 'auto-plot',
    tolerancePct: 5,
    createdAt: nowIso,
  };

  // --- PAGE 2: External Interactive Labs (PhET Colorado & GeoGebra) ---
  const sec2: SectionHeaderWorksheetBlock = {
    id: `hk-sec2-${suffix}`,
    version: 1,
    kind: 'section-header',
    x: 34,
    y: 42,
    width: 726,
    height: 48,
    title: isEl ? 'Εξωτερικά Εργαστήρια (PhET & GeoGebra)' : 'External Labs (PhET & GeoGebra)',
    points: 0,
    locale,
    createdAt: nowIso,
  };

  const phetBlock: YouTubeVideoWorksheetBlock = {
    id: `hk-phet-${suffix}`,
    version: 1,
    kind: 'youtube-video',
    x: 42,
    y: 112,
    width: 710,
    height: 455,
    title: isEl ? 'PhET: Νόμος του Hooke' : "PhET: Hooke's Law",
    points: 0,
    locale,
    youtubeUrl: `https://phet.colorado.edu/sims/html/hookes-law/latest/hookes-law_all.html?locale=${locale}`,
    videoId: '',
    createdAt: nowIso,
  };

  const geogebraBlock: YouTubeVideoWorksheetBlock = {
    id: `hk-ggb-${suffix}`,
    version: 1,
    kind: 'youtube-video',
    x: 42,
    y: 618,
    width: 710,
    height: 445,
    title: isEl ? 'GeoGebra: Διαδραστική Εξερεύνηση' : 'GeoGebra: Interactive Exploration',
    points: 0,
    locale,
    youtubeUrl: 'https://www.geogebra.org/m/ftxcgvqj',
    videoId: '',
    createdAt: nowIso,
  };

  // --- PAGE 3: Understanding Check (MC, True/False, Cloze) & Open Conclusion Upload ---
  const sec3: SectionHeaderWorksheetBlock = {
    id: `hk-sec3-${suffix}`,
    version: 1,
    kind: 'section-header',
    x: 34,
    y: 42,
    width: 726,
    height: 48,
    title: isEl ? 'Έλεγχος Κατανόησης & Συμπέρασμα' : 'Assessment & Conclusion',
    points: 0,
    locale,
    createdAt: nowIso,
  };

  const mcBlock: MultipleChoiceWorksheetBlock = {
    id: `hk-mc-${suffix}`,
    version: 1,
    kind: 'multiple-choice',
    x: 42,
    y: 112,
    width: 710,
    height: 215,
    title: isEl ? 'Υπολογισμός Σταθεράς k' : 'Calculate Constant k',
    fontFamily: 'marker',
    titleColor: '#234978',
    layout: 'grid',
    points: 2,
    locale,
    prompt: isEl
      ? 'Με βάση τον Πίνακα #3 και το Διάγραμμα #4, ποια είναι η σταθερά k του ελατηρίου;'
      : 'Based on Table #3 and Graph #4, what is the spring constant k?',
    options: [
      { id: 'a', text: isEl ? 'Α. k = 5 N/m' : 'A. k = 5 N/m' },
      { id: 'b', text: isEl ? 'Β. k = 10 N/m' : 'B. k = 10 N/m' },
      { id: 'c', text: isEl ? 'Γ. k = 20 N/m' : 'C. k = 20 N/m' },
      { id: 'd', text: isEl ? 'Δ. k = 40 N/m' : 'D. k = 40 N/m' },
    ],
    correctOptionId: 'b',
    createdAt: nowIso,
  };

  const tfBlock: TrueFalseWorksheetBlock = {
    id: `hk-tf-${suffix}`,
    version: 1,
    kind: 'true-false',
    x: 42,
    y: 356,
    width: 710,
    height: 140,
    title: isEl ? 'Αναλογικότητα Δύναμης' : 'Force Proportionality',
    points: 1,
    locale,
    statement: isEl
      ? 'Αν διπλασιάσουμε τη δύναμη σε ένα ιδανικό ελατήριο (εντός ορίου ελαστικότητας), η επιμήκυνση διπλασιάζεται.'
      : 'If we double the force on an ideal spring (within the elastic limit), the extension doubles.',
    correctAnswer: true,
    createdAt: nowIso,
  };

  const clozeBlock: ClozeDragWorksheetBlock = {
    id: `hk-clz-${suffix}`,
    version: 1,
    kind: 'cloze-drag',
    x: 42,
    y: 522,
    width: 710,
    height: 195,
    title: isEl ? 'Διατύπωση Νόμου Hooke' : "Hooke's Law Statement",
    points: 3,
    locale,
    template: isEl
      ? 'Στον νόμο του Hooke, η δύναμη επαναφοράς είναι [ανάλογη] με την [επιμήκυνση] και έχει [αντίθετη] κατεύθυνση από αυτήν.'
      : "In Hooke's law, the restoring force is [proportional] to the [extension] and acts in the [opposite] direction.",
    distractors: isEl ? ['αντιστρόφως ανάλογη', 'ίδια'] : ['inversely proportional', 'same'],
    createdAt: nowIso,
  };

  const uploadBlock: StudentUploadWorksheetBlock = {
    id: `hk-upl-${suffix}`,
    version: 1,
    kind: 'student-upload',
    x: 42,
    y: 748,
    width: 710,
    height: 245,
    title: isEl ? 'Συμπέρασμα & Λύση Μαθητή' : 'Student Conclusion & Work',
    points: 2,
    locale,
    prompt: isEl
      ? 'Διατύπωσε το συμπέρασμά σου για τον Νόμο του Hooke (γράψε κείμενο, ηχογράφησε φωνή, σχεδίασε χειρόγραφο ή ανέβασε φωτογραφία του τετραδίου σου):'
      : "State your conclusion for Hooke's Law (write text, record voice, sketch with Apple Pencil, or upload a photo of your notebook):",
    allowCamera: true,
    allowFile: true,
    allowText: true,
    allowLink: true,
    allowVoice: true,
    allowSketch: true,
    createdAt: nowIso,
  };

  const p1 = makeDemoPage(
    existingPages[0],
    0,
    [sec1, ytBlock, hypBlock, tableBlock, graphBlock],
    page1Animations
  );
  const p2 = makeDemoPage(existingPages[1], 1, [sec2, phetBlock, geogebraBlock]);
  const p3 = makeDemoPage(existingPages[2], 2, [sec3, mcBlock, tfBlock, clozeBlock, uploadBlock]);

  return [p1, p2, p3, ...existingPages.slice(3)];
}
