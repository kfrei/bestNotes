import type { Notebook } from '../../types/note';

export type TutorialVideoId = 'kyklos-nerou' | 'nomos-hooke' | 'diafora-dynamikou';

export const TUTORIAL_VIDEO_NONE = 'none';

export interface TutorialVideoEntry {
  id: TutorialVideoId;
  title: string;
  shortTitle: string;
  badge: string;
  durationLabel: string;
  sizeLabel: string;
  description: string;
  playerUrl: string;
}

export const TUTORIAL_VIDEOS_CATALOG: readonly TutorialVideoEntry[] = [
  {
    id: 'kyklos-nerou',
    title: 'Ο Κύκλος του Νερού — Επίπεδα Σελίδας (Layers)',
    shortTitle: 'Κύκλος Νερού (Layers)',
    badge: 'Επίπεδα & Εικόνες',
    durationLabel: '1:26',
    sizeLabel: '~0,51 MB',
    description:
      'Πώς τοποθετούμε εικόνες στο ένα επίπεδο, γράφουμε τίτλο και κείμενο με «Πένα» στο άλλο, και κρύβουμε ή κλειδώνουμε κάθε Layer ανεξάρτητα.',
    playerUrl: '/tutorial-videos/kyklos-nerou/player.html?embed=1',
  },
  {
    id: 'nomos-hooke',
    title: 'Νόμος του Hooke — Ελατήρια, Χάρακας & MathOCR',
    shortTitle: 'Νόμος Hooke (Ελατήρια)',
    badge: 'Προσομοίωση Sim',
    durationLabel: '1:34',
    sizeLabel: '~0,56 MB',
    description:
      'Ζωντανή προσομοίωση ελατηρίων με μαγνητικά βαρίδια, μέτρηση επιμήκυνσης με χάρακα, αυτόματο διάγραμμα Fελ–Δl και αναγνώριση εξίσωσης.',
    playerUrl: '/tutorial-videos/nomos-hooke/player.html?embed=1',
  },
  {
    id: 'diafora-dynamikou',
    title: 'Διαφορά Δυναμικού — Κύκλωμα, Φορά Ρεύματος & Σκιά',
    shortTitle: 'Διαφορά Δυναμικού (Κύκλωμα)',
    badge: 'Ηλεκτρικό Κύκλωμα',
    durationLabel: '1:30',
    sizeLabel: '~0,53 MB',
    description:
      'Τίτλος με διαβάθμιση χρώματος, κύκλωμα με μπαταρία & λαμπτήρα, πραγματική και συμβατική φορά ρεύματος και ανάγλυφη σκιά γραμμάτων.',
    playerUrl: '/tutorial-videos/diafora-dynamikou/player.html?embed=1',
  },
] as const;

export function getTutorialVideoById(id?: string | null): TutorialVideoEntry | null {
  if (!id || id === TUTORIAL_VIDEO_NONE) return null;
  return TUTORIAL_VIDEOS_CATALOG.find((v) => v.id === id) || null;
}

function normalizeGreekForMatch(input: string): string {
  return (input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Resolves the step-by-step tutorial video associated with a notebook:
 * 1. Explicit `nb.tutorialVideoId` ('none' disables auto-matching; valid ID wins immediately)
 * 2. Smart Greek/English title & tags matching for Showcase / Physics / Geography notes
 */
export function resolveNotebookTutorialVideo(
  nb?: Pick<Notebook, 'id' | 'title' | 'tutorialVideoId' | 'tags'> | null
): TutorialVideoEntry | null {
  if (!nb) return null;
  if (nb.tutorialVideoId === TUTORIAL_VIDEO_NONE) return null;
  if (nb.tutorialVideoId) {
    const explicit = getTutorialVideoById(nb.tutorialVideoId);
    if (explicit) return explicit;
  }

  const normTitle = normalizeGreekForMatch(nb.title || '');
  const normTags = normalizeGreekForMatch((nb.tags || []).join(' '));
  const combined = `${normTitle} ${normTags}`;

  if (
    (combined.includes('κυκλος') && combined.includes('νερ')) ||
    combined.includes('water cycle')
  ) {
    return getTutorialVideoById('kyklos-nerou');
  }

  if (
    combined.includes('hook') ||
    combined.includes('χουκ') ||
    combined.includes('ελατηρ')
  ) {
    return getTutorialVideoById('nomos-hooke');
  }

  if (
    combined.includes('διαφορα δυναμικ') ||
    (combined.includes('φυσικη') && combined.includes('ταση')) ||
    (combined.includes('ηλεκτρικ') &&
      (combined.includes('κυκλωμ') || combined.includes('ταση') || combined.includes('πηγη')))
  ) {
    return getTutorialVideoById('diafora-dynamikou');
  }

  return null;
}
