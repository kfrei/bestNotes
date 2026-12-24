import type { Notebook } from '../../types/note';
import type { TutorialTopicIconId } from './TutorialTopicIcons';
import { getTutorialVideoLocale, type AppLocale } from '../../i18n/types';

export type TutorialVideoId =
  | 'kyklos-nerou'
  | 'nomos-hooke'
  | 'diafora-dynamikou'
  | 'prosomoioseis-fysikis'
  | 'dimiourgia-senariou'
  | 'epilysi-senariou';

export const TUTORIAL_VIDEO_NONE = 'none';

export interface TutorialVideoEntry {
  id: TutorialVideoId;
  title: string;
  shortTitle: string;
  /** Exact notebook title(s) in Admin's library used to auto-copy missing tutorial notes into Public Showcase (`Σημειώσεις`) under `shortTitle`. */
  sourceNotebookTitles: readonly string[];
  badge: string;
  topicIcon: TutorialTopicIconId;
  cardSubtitle: string;
  durationLabel: string;
  sizeLabel: string;
  description: string;
  playerUrl: string;
  thumbUrl: string;
  thumbWideUrl: string;
}

export const TUTORIAL_VIDEOS_CATALOG: readonly TutorialVideoEntry[] = [
  {
    id: 'diafora-dynamikou',
    title: 'Διαφορά Δυναμικού — Κύκλωμα, Φορά Ρεύματος & Σκιά',
    shortTitle: 'Διαφορά Δυναμικού',
    sourceNotebookTitles: ['Διαφορά Δυναμικού', '2026-11-11 Φυσική, Τάση'],
    badge: 'Προσομοίωση',
    topicIcon: 'battery',
    cardSubtitle: 'Ηλεκτρικό κύκλωμα & Live PDF μαθητή',
    durationLabel: '1:54',
    sizeLabel: '~0,67 MB',
    description:
      'Τίτλος με διαβάθμιση χρώματος, κύκλωμα με μπαταρία & λαμπτήρα, πραγματική και συμβατική φορά ρεύματος, ανάγλυφη σκιά γραμμάτων και διαδραστικό Live PDF μαθητή.',
    playerUrl: '/tutorial-videos/diafora-dynamikou/player.html?embed=1&v=6',
    thumbUrl: '/tutorial-videos/diafora-dynamikou/thumb.jpg',
    thumbWideUrl: '/tutorial-videos/diafora-dynamikou/thumb-wide.jpg?v=2',
  },
  {
    id: 'kyklos-nerou',
    title: 'Ο Κύκλος του Νερού — Επίπεδα Σελίδας (Layers)',
    shortTitle: 'Κύκλος Νερού',
    sourceNotebookTitles: ['Κύκλος Νερού'],
    badge: 'Εργαλεία',
    topicIcon: 'layers',
    cardSubtitle: 'Επίπεδα (Layers) οργάνωσης και απόκρυψης',
    durationLabel: '1:26',
    sizeLabel: '~0,51 MB',
    description:
      'Πώς τοποθετούμε εικόνες στο ένα επίπεδο, γράφουμε τίτλο και κείμενο με «Πένα» στο άλλο, και κρύβουμε ή κλειδώνουμε κάθε Layer ανεξάρτητα.',
    playerUrl: '/tutorial-videos/kyklos-nerou/player.html?embed=1&v=4',
    thumbUrl: '/tutorial-videos/kyklos-nerou/thumb.jpg',
    thumbWideUrl: '/tutorial-videos/kyklos-nerou/thumb-wide.jpg?v=2',
  },
  {
    id: 'nomos-hooke',
    title: 'Νόμος του Hooke — Ελατήρια, Χάρακας & MathOCR',
    shortTitle: 'Νόμος Hooke',
    sourceNotebookTitles: ['Νόμος Hooke'],
    badge: 'Προσομοίωση',
    topicIcon: 'spring',
    cardSubtitle: 'Ελατήρια, βαρίδια, ισορροπία',
    durationLabel: '1:34',
    sizeLabel: '~0,56 MB',
    description:
      'Ζωντανή προσομοίωση ελατηρίων με μαγνητικά βαρίδια, μέτρηση επιμήκυνσης με χάρακα, αυτόματο διάγραμμα Fελ–Δl και αναγνώριση εξίσωσης.',
    playerUrl: '/tutorial-videos/nomos-hooke/player.html?embed=1&v=5',
    thumbUrl: '/tutorial-videos/nomos-hooke/thumb.jpg',
    thumbWideUrl: '/tutorial-videos/nomos-hooke/thumb-wide.jpg?v=2',
  },
  {
    id: 'prosomoioseis-fysikis',
    title: 'Δημιουργία Προσομοιώσεων — Ταλάντωση, Θερμική Ισορροπία & 6 Εργαστήρια',
    shortTitle: 'Δημιουργία Προσομοιώσεων',
    sourceNotebookTitles: ['Δημιουργία Προσομοιώσεων', 'Προσομοιώσεις Φυσικής'],
    badge: 'Προσομοίωση',
    topicIcon: 'oscillation',
    cardSubtitle: 'Όλα τα εργαστήρια, δημιουργία & βηματική κίνηση',
    durationLabel: '3:09',
    sizeLabel: '~0,95 MB',
    description:
      'Αναλυτική παρουσίαση όλων των εργαστηρίων του Sim & του νέου Mini-Player: εισαγωγή στοιχείων, ελεύθερο σχέδιο Μηχανικής, ζωντανά διαγράμματα, βηματική παρακολούθηση (+A/-A & ανώτερο σημείο βολής) και Live PDF.',
    playerUrl: '/tutorial-videos/prosomoioseis-fysikis/player.html?embed=1&v=11',
    thumbUrl: '/tutorial-videos/prosomoioseis-fysikis/thumb.jpg?v=2',
    thumbWideUrl: '/tutorial-videos/prosomoioseis-fysikis/thumb-wide.jpg?v=2',
  },
  {
    id: 'dimiourgia-senariou',
    title: 'Δημιουργία Σεναρίου — Εργαλεία, AI, Word/PDF & Στρατηγικές',
    shortTitle: 'Δημιουργία Σεναρίου',
    sourceNotebookTitles: ['Δημιουργία Σεναρίου'],
    badge: 'Σενάρια',
    topicIcon: 'worksheet',
    cardSubtitle: 'Χειροκίνητα, με AI, Word/PDF & στρατηγικές',
    durationLabel: '2:55',
    sizeLabel: '~0,81 MB',
    description:
      'Πλήρης οδηγός δημιουργίας διαδραστικού σεναρίου: χειροκίνητα blocks & στήλες, αυτόματη δημιουργία με AI & διδακτικές στρατηγικές, εισαγωγή Word/PDF, Αλβέρτος AI & Live PDF.',
    playerUrl: '/tutorial-videos/dimiourgia-senariou/player.html?embed=1&v=6',
    thumbUrl: '/tutorial-videos/dimiourgia-senariou/thumb.jpg?v=1',
    thumbWideUrl: '/tutorial-videos/dimiourgia-senariou/thumb-wide.jpg?v=1',
  },
  {
    id: 'epilysi-senariou',
    title: 'Επίλυση Σεναρίου — Αλβέρτος AI, Έλεγχος, Πίνακας Τιμών & Χειρόγραφο',
    shortTitle: 'Επίλυση Σεναρίου',
    sourceNotebookTitles: ['Φύλλο Εργασίας - Πίεση', 'Φύλλο Εργασίας - Νόμος του Hooke', 'Επίλυση Σεναρίου'],
    badge: 'Σενάρια',
    topicIcon: 'worksheet',
    cardSubtitle: 'Αλβέρτος AI, έλεγχος, πίνακας τιμών & χειρόγραφο',
    durationLabel: '2:07',
    sizeLabel: '~0,92 MB',
    description:
      'Ενιαία ροή επίλυσης διαδραστικών φύλλων εργασίας (Νόμος του Hooke & Πίεση) στο Live PDF: είσοδος μαθητή με nickname, βίντεο & προσομοίωση ελατηρίου, χειρόγραφη υπόθεση, πίνακας τιμών → αυτόματο διάγραμμα F–x, έλεγχος απαντήσεων, Αλβέρτος AI και υποβολή στον καθηγητή.',
    playerUrl: '/tutorial-videos/epilysi-senariou/player.html?embed=1&v=4',
    thumbUrl: '/tutorial-videos/epilysi-senariou/thumb.jpg?v=2',
    thumbWideUrl: '/tutorial-videos/epilysi-senariou/thumb-wide.jpg?v=2',
  },
] as const;

export const TUTORIAL_VIDEOS_EN_OVERRIDES: Readonly<
  Record<
    TutorialVideoId,
    Partial<
      Pick<
        TutorialVideoEntry,
        | 'title'
        | 'shortTitle'
        | 'badge'
        | 'cardSubtitle'
        | 'durationLabel'
        | 'sizeLabel'
        | 'description'
        | 'playerUrl'
        | 'thumbUrl'
        | 'thumbWideUrl'
      >
    >
  >
> = {
  'diafora-dynamikou': {
    title: 'Potential Difference — Electric Circuit, Current Flow & Text Shadow',
    shortTitle: 'Potential Difference',
    badge: 'Simulation',
    cardSubtitle: 'Electric circuit & Student Live PDF',
    durationLabel: '1:24',
    sizeLabel: '~0.45 MB',
    description:
      'Gradient title frame, battery & bulb circuit, real electron flow vs. conventional current, soft text shadow, and interactive Student Live PDF.',
    playerUrl: '/tutorial-videos/potential-difference-en/player.html?embed=1&v=3',
    thumbUrl: '/tutorial-videos/potential-difference-en/thumb.jpg?v=2',
    thumbWideUrl: '/tutorial-videos/potential-difference-en/thumb-wide.jpg?v=2',
  },
  'kyklos-nerou': {
    title: 'The Water Cycle — Page Layers',
    shortTitle: 'Water Cycle',
    badge: 'Tools',
    cardSubtitle: 'Page Layers organization & visibility',
    durationLabel: '1:12',
    sizeLabel: '~0.45 MB',
    description:
      'Place illustrations on one layer, write titles and notes in Pen font on another, and hide or lock each layer independently.',
    playerUrl: '/tutorial-videos/water-cycle-en/player.html?embed=1&v=2',
    thumbUrl: '/tutorial-videos/water-cycle-en/thumb.jpg?v=1',
    thumbWideUrl: '/tutorial-videos/water-cycle-en/thumb-wide.jpg?v=1',
  },
  'nomos-hooke': {
    title: "Hooke's Law — Springs, Ruler & MathOCR",
    shortTitle: "Hooke's Law",
    badge: 'Simulation',
    cardSubtitle: 'Springs, weights, equilibrium',
    durationLabel: '1:15',
    sizeLabel: '~0.49 MB',
    description:
      'Live spring simulation with magnetic weights, ruler measurement, automatic F–Δl graph, and handwritten equation recognition.',
    playerUrl: '/tutorial-videos/hookes-law-en/player.html?embed=1&v=2',
    thumbUrl: '/tutorial-videos/hookes-law-en/thumb.jpg?v=1',
    thumbWideUrl: '/tutorial-videos/hookes-law-en/thumb-wide.jpg?v=1',
  },
  'prosomoioseis-fysikis': {
    title: 'Simulation Creation — All Labs, Creation & Step-by-Step Control',
    shortTitle: 'Simulation Creation',
    badge: 'Simulation',
    cardSubtitle: 'All labs, creation & step-by-step control',
    durationLabel: '2:57',
    sizeLabel: '~0.92 MB',
    description:
      'Full walkthrough of all Sim labs & the floating Mini-Player: component insertion, freehand Mechanics, live graphs, step-by-step freeze (+A/-A & projectile apex), and Live PDF.',
    playerUrl: '/tutorial-videos/simulation-creation-en/player.html?embed=1&v=4',
    thumbUrl: '/tutorial-videos/simulation-creation-en/thumb.jpg?v=1',
    thumbWideUrl: '/tutorial-videos/simulation-creation-en/thumb-wide.jpg?v=1',
  },
  'dimiourgia-senariou': {
    title: 'Scenario Creation — Tools, AI, Word/PDF & Strategies',
    shortTitle: 'Scenario Creation',
    badge: 'Scenarios',
    cardSubtitle: 'Manual, AI, Word/PDF & teaching strategies',
    durationLabel: '2:40',
    sizeLabel: '~0.79 MB',
    description:
      'Complete guide to building interactive scenarios: manual blocks & columns, AI generation with teaching strategies & target skills, Word/PDF import, Albert AI & Live PDF.',
    playerUrl: '/tutorial-videos/scenario-creation-en/player.html?embed=1&v=1',
    thumbUrl: '/tutorial-videos/scenario-creation-en/thumb.jpg?v=1',
    thumbWideUrl: '/tutorial-videos/scenario-creation-en/thumb-wide.jpg?v=1',
  },
  'epilysi-senariou': {
    title: 'Student Scenario — Albert AI, Instant Check, Data Table & Handwriting',
    shortTitle: 'Student Scenario',
    badge: 'Scenarios',
    cardSubtitle: 'Albert AI, instant check, data table & handwriting',
    durationLabel: '2:11',
    sizeLabel: '~0.65 MB',
    description:
      'How a student completes an interactive Live PDF worksheet: instant answer checks, Socratic Albert AI dialogue, live spring simulation, freehand hypothesis, data table auto-plotting F–x, and teacher submission.',
    playerUrl: '/tutorial-videos/student-scenario-en/player.html?embed=1&v=1',
    thumbUrl: '/tutorial-videos/student-scenario-en/thumb.jpg?v=1',
    thumbWideUrl: '/tutorial-videos/student-scenario-en/thumb-wide.jpg?v=1',
  },
};

/**
 * Returns the tutorial catalog localized for the active language:
 * - Greek ('el') -> Greek narrated videos.
 * - English ('en') and all other non-Greek languages ('de', 'fr', ...) -> English narrated videos.
 */
export function getLocalizedTutorialVideos(locale: AppLocale): readonly TutorialVideoEntry[] {
  if (getTutorialVideoLocale(locale) === 'el') {
    return TUTORIAL_VIDEOS_CATALOG;
  }
  return TUTORIAL_VIDEOS_CATALOG.map((entry) => ({
    ...entry,
    ...(TUTORIAL_VIDEOS_EN_OVERRIDES[entry.id] || {}),
  }));
}

export function getTutorialVideoById(
  id?: string | null,
  locale: AppLocale = 'el'
): TutorialVideoEntry | null {
  if (!id || id === TUTORIAL_VIDEO_NONE) return null;
  const list = getLocalizedTutorialVideos(locale);
  return list.find((v) => v.id === id) || null;
}

function normalizeGreekForMatch(input: string): string {
  return (input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

const EXACT_NOTEBOOK_TITLE_TO_VIDEO: Readonly<Record<string, TutorialVideoId>> = {
  'κυκλος νερου': 'kyklos-nerou',
  'water cycle': 'kyklos-nerou',
  'νομος hooke': 'nomos-hooke',
  "hooke's law": 'nomos-hooke',
  'διαφορα δυναμικου': 'diafora-dynamikou',
  'potential difference': 'diafora-dynamikou',
  '2026-11-11 φυσικη, ταση': 'diafora-dynamikou',
  'δημιουργια προσομοιωσεων': 'prosomoioseis-fysikis',
  'simulation creation': 'prosomoioseis-fysikis',
  'προσομοιωσεις φυσικης': 'prosomoioseis-fysikis',
  'physics simulations': 'prosomoioseis-fysikis',
  'δημιουργια σεναριου': 'dimiourgia-senariou',
  'scenario creation': 'dimiourgia-senariou',
  'επιλυση σεναριου': 'epilysi-senariou',
  'student scenario': 'epilysi-senariou',
  'φυλλο εργασιας - πιεση': 'epilysi-senariou',
  'φυλλο εργασιας - νομος του hooke': 'epilysi-senariou',
};

/**
 * Strict 1-to-1 mapping: each of the 3 tutorial videos corresponds to ONLY its 1 exact notebook
 * (or an explicit `nb.tutorialVideoId` override). Never matches tags or partial words.
 */
export function resolveNotebookTutorialVideo(
  nb?: Pick<Notebook, 'id' | 'title' | 'tutorialVideoId'> | null
): TutorialVideoEntry | null {
  if (!nb) return null;
  if (nb.tutorialVideoId === TUTORIAL_VIDEO_NONE) return null;
  if (nb.tutorialVideoId) {
    const explicit = getTutorialVideoById(nb.tutorialVideoId);
    if (explicit) return explicit;
  }

  const normTitle = normalizeGreekForMatch(nb.title || '');
  const matchedId = EXACT_NOTEBOOK_TITLE_TO_VIDEO[normTitle];
  return matchedId ? getTutorialVideoById(matchedId) : null;
}
