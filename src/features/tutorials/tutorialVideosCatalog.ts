import type { Notebook } from '../../types/note';
import type { TutorialTopicIconId } from './TutorialTopicIcons';
import { getTutorialVideoLocale, type AppLocale } from '../../i18n/types';

export type TutorialVideoId = 'kyklos-nerou' | 'nomos-hooke' | 'diafora-dynamikou';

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
    playerUrl: '/tutorial-videos/diafora-dynamikou/player.html?embed=1&v=5',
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
    playerUrl: '/tutorial-videos/kyklos-nerou/player.html?embed=1&v=3',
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
    playerUrl: '/tutorial-videos/nomos-hooke/player.html?embed=1&v=4',
    thumbUrl: '/tutorial-videos/nomos-hooke/thumb.jpg',
    thumbWideUrl: '/tutorial-videos/nomos-hooke/thumb-wide.jpg?v=2',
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
    playerUrl: '/tutorial-videos/potential-difference-en/player.html?embed=1&v=2',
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
    playerUrl: '/tutorial-videos/water-cycle-en/player.html?embed=1&v=1',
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
    playerUrl: '/tutorial-videos/hookes-law-en/player.html?embed=1&v=1',
    thumbUrl: '/tutorial-videos/hookes-law-en/thumb.jpg?v=1',
    thumbWideUrl: '/tutorial-videos/hookes-law-en/thumb-wide.jpg?v=1',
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
