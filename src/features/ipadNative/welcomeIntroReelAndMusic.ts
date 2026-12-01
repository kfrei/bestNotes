export interface IntroHypeSlide {
  id: string;
  src: string;
  alt: string;
  durationMs: number;
  /** CSS keyframe motion preset for aggressive close-up zoom + pan */
  motion: 'zoom-punch-left' | 'zoom-punch-right' | 'zoom-crash-center' | 'zoom-sweep-up' | 'zoom-sweep-down';
  /** Focal point for object-position so close-ups land on the richest detail */
  focusPos?: string;
}

/**
 * 30-second fast-paced editorial showcase of ALL 16 real `Γενικά` notebook pages
 * (plus the 3 tutorial finished sheets), framed cleanly at 1/2, 1/3, and 1/4 of each page
 * with smooth zoom-in & pan synced to the 128 BPM hype beat.
 * Total duration: ~30,000 ms.
 */
export const INTRO_HYPE_SLIDES: readonly IntroHypeSlide[] = [
  // Phase 1: Wide 1/2-page Retina editorial sweeps (0s -> 11.4s, ~1.14s each)
  {
    id: 'hype-1',
    src: '/welcome-reel/volcano.webp?v=2',
    alt: 'Η Δημιουργία Ηφαιστείου',
    durationMs: 1180,
    motion: 'zoom-sweep-up',
    focusPos: '50% 42%',
  },
  {
    id: 'hype-2',
    src: '/welcome-reel/einstein.webp?v=2',
    alt: 'Άλμπερτ Αϊνστάιν',
    durationMs: 1150,
    motion: 'zoom-crash-center',
    focusPos: '50% 20%',
  },
  {
    id: 'hype-3',
    src: '/welcome-reel/conductors.webp?v=2',
    alt: 'Αγωγοί, Μονωτές & Ηλεκτρικό Ρεύμα',
    durationMs: 1150,
    motion: 'zoom-sweep-down',
    focusPos: '50% 24%',
  },
  {
    id: 'hype-4',
    src: '/welcome-reel/cell.webp?v=2',
    alt: 'Το Κύτταρο',
    durationMs: 1150,
    motion: 'zoom-sweep-up',
    focusPos: '50% 62%',
  },
  {
    id: 'hype-5',
    src: '/welcome-reel/davinci.webp?v=2',
    alt: 'Λεονάρντο ντα Βίντσι',
    durationMs: 1150,
    motion: 'zoom-crash-center',
    focusPos: '50% 22%',
  },
  {
    id: 'hype-6',
    src: '/welcome-reel/resistance.webp?v=2',
    alt: 'Ηλεκτρική Αντίσταση',
    durationMs: 1120,
    motion: 'zoom-sweep-down',
    focusPos: '50% 24%',
  },
  {
    id: 'hype-7',
    src: '/welcome-reel/photosynthesis.webp?v=2',
    alt: 'Η Φωτοσύνθεση',
    durationMs: 1120,
    motion: 'zoom-crash-center',
    focusPos: '50% 50%',
  },
  {
    id: 'hype-8',
    src: '/welcome-reel/acids.webp?v=2',
    alt: 'Τα Οξέα',
    durationMs: 1120,
    motion: 'zoom-sweep-down',
    focusPos: '50% 20%',
  },
  {
    id: 'hype-9',
    src: '/welcome-reel/bases.webp?v=2',
    alt: 'Οι Βάσεις',
    durationMs: 1120,
    motion: 'zoom-sweep-up',
    focusPos: '50% 22%',
  },
  {
    id: 'hype-10',
    src: '/welcome-reel/water-phases.webp?v=2',
    alt: 'Οι Φάσεις του Νερού',
    durationMs: 1120,
    motion: 'zoom-sweep-up',
    focusPos: '50% 30%',
  },

  // Phase 2: Fast beat-synced 1/3-page cuts across all Γενικά notes (11.4s -> 23.6s, ~0.81s each)
  {
    id: 'hype-11',
    src: '/welcome-reel/circuit.webp?v=2',
    alt: 'Το Ηλεκτρικό Κύκλωμα',
    durationMs: 850,
    motion: 'zoom-crash-center',
    focusPos: '50% 24%',
  },
  {
    id: 'hype-12',
    src: '/welcome-reel/weight.webp?v=2',
    alt: 'Τι είναι Βάρος και Πώς το Μετράμε',
    durationMs: 840,
    motion: 'zoom-sweep-down',
    focusPos: '50% 30%',
  },
  {
    id: 'hype-13',
    src: '/welcome-reel/water-chem.webp?v=2',
    alt: 'Το Νερό',
    durationMs: 820,
    motion: 'zoom-sweep-up',
    focusPos: '50% 24%',
  },
  {
    id: 'hype-14',
    src: '/welcome-reel/water-changes.webp?v=2',
    alt: 'Φάσεις & Μεταβολές του Νερού',
    durationMs: 820,
    motion: 'zoom-sweep-down',
    focusPos: '50% 28%',
  },
  {
    id: 'hype-15',
    src: '/tutorial-videos/diafora-dynamikou/thumb-wide.jpg?v=2',
    alt: 'Διαφορά Δυναμικού',
    durationMs: 840,
    motion: 'zoom-crash-center',
    focusPos: '50% 45%',
  },
  {
    id: 'hype-16',
    src: '/welcome-reel/volcano.webp?v=2',
    alt: 'Η Δημιουργία Ηφαιστείου — Μάγμα',
    durationMs: 800,
    motion: 'zoom-sweep-up',
    focusPos: '50% 68%',
  },
  {
    id: 'hype-17',
    src: '/welcome-reel/einstein.webp?v=2',
    alt: 'Άλμπερτ Αϊνστάιν — E = mc²',
    durationMs: 800,
    motion: 'zoom-crash-center',
    focusPos: '50% 56%',
  },
  {
    id: 'hype-18',
    src: '/tutorial-videos/nomos-hooke/thumb-wide.jpg?v=2',
    alt: 'Νόμος Hooke',
    durationMs: 820,
    motion: 'zoom-sweep-up',
    focusPos: '50% 50%',
  },
  {
    id: 'hype-19',
    src: '/welcome-reel/cell.webp?v=2',
    alt: 'Το Κύτταρο — Πάνω Μέρος',
    durationMs: 800,
    motion: 'zoom-crash-center',
    focusPos: '50% 20%',
  },
  {
    id: 'hype-20',
    src: '/welcome-reel/davinci.webp?v=2',
    alt: 'Λεονάρντο ντα Βίντσι — Εφευρέσεις',
    durationMs: 800,
    motion: 'zoom-sweep-down',
    focusPos: '50% 70%',
  },
  {
    id: 'hype-21',
    src: '/welcome-reel/conductors.webp?v=2',
    alt: 'Αγωγοί & Μονωτές — Κάτω Μέρος',
    durationMs: 800,
    motion: 'zoom-sweep-up',
    focusPos: '50% 72%',
  },
  {
    id: 'hype-22',
    src: '/welcome-reel/resistance.webp?v=2',
    alt: 'Ηλεκτρική Αντίσταση — Νόμος του Ohm',
    durationMs: 790,
    motion: 'zoom-sweep-down',
    focusPos: '50% 72%',
  },
  {
    id: 'hype-23',
    src: '/tutorial-videos/kyklos-nerou/thumb-wide.jpg?v=2',
    alt: 'Κύκλος Νερού',
    durationMs: 800,
    motion: 'zoom-crash-center',
    focusPos: '50% 45%',
  },
  {
    id: 'hype-24',
    src: '/welcome-reel/acids.webp?v=2',
    alt: 'Τα Οξέα — Κλίμακα pH',
    durationMs: 790,
    motion: 'zoom-sweep-up',
    focusPos: '50% 70%',
  },
  {
    id: 'hype-25',
    src: '/welcome-reel/bases.webp?v=2',
    alt: 'Οι Βάσεις — Ιδιότητες',
    durationMs: 790,
    motion: 'zoom-sweep-down',
    focusPos: '50% 70%',
  },

  // Phase 3: Ultra-fast rhythmic 1/3-page climax (23.6s -> 30.0s, ~0.64s each)
  {
    id: 'hype-26',
    src: '/welcome-reel/water-phases.webp?v=2',
    alt: 'Οι Φάσεις του Νερού — Μόρια',
    durationMs: 650,
    motion: 'zoom-crash-center',
    focusPos: '50% 70%',
  },
  {
    id: 'hype-27',
    src: '/welcome-reel/circuit.webp?v=2',
    alt: 'Το Ηλεκτρικό Κύκλωμα — Σύμβολα',
    durationMs: 630,
    motion: 'zoom-sweep-up',
    focusPos: '50% 70%',
  },
  {
    id: 'hype-28',
    src: '/welcome-reel/weight.webp?v=2',
    alt: 'Τι είναι Βάρος — Δυναμόμετρο',
    durationMs: 630,
    motion: 'zoom-sweep-down',
    focusPos: '50% 68%',
  },
  {
    id: 'hype-29',
    src: '/welcome-reel/water-chem.webp?v=2',
    alt: 'Το Νερό — Ηλεκτρόλυση',
    durationMs: 630,
    motion: 'zoom-sweep-up',
    focusPos: '50% 72%',
  },
  {
    id: 'hype-30',
    src: '/welcome-reel/water-changes.webp?v=2',
    alt: 'Φάσεις & Μεταβολές — Γράφημα',
    durationMs: 630,
    motion: 'zoom-crash-center',
    focusPos: '50% 74%',
  },
  {
    id: 'hype-31',
    src: '/welcome-reel/einstein.webp?v=2',
    alt: 'Άλμπερτ Αϊνστάιν — Χρονολόγιο',
    durationMs: 630,
    motion: 'zoom-sweep-up',
    focusPos: '50% 82%',
  },
  {
    id: 'hype-32',
    src: '/welcome-reel/davinci.webp?v=2',
    alt: 'Λεονάρντο ντα Βίντσι — Πορτρέτο',
    durationMs: 630,
    motion: 'zoom-sweep-down',
    focusPos: '50% 32%',
  },
  {
    id: 'hype-33',
    src: '/welcome-reel/volcano.webp?v=2',
    alt: 'Η Δημιουργία Ηφαιστείου',
    durationMs: 650,
    motion: 'zoom-sweep-down',
    focusPos: '50% 26%',
  },
  {
    id: 'hype-34',
    src: '/welcome-reel/photosynthesis.webp?v=2',
    alt: 'Η Φωτοσύνθεση',
    durationMs: 650,
    motion: 'zoom-crash-center',
    focusPos: '50% 50%',
  },
  {
    id: 'hype-35',
    src: '/tutorial-videos/kyklos-nerou/thumb-wide.jpg?v=2',
    alt: 'Κύκλος Νερού',
    durationMs: 760,
    motion: 'zoom-crash-center',
    focusPos: '50% 45%',
  },
];

export type WelcomeMusicMode = 'hype' | 'cheerful';

/**
 * Real studio-recorded upbeat presentation music player (`/welcome-reel/presentation-music.m4a`).
 * Plays crisp, fast, non-robotic modern presentation music with smooth volume transitions
 * (`0.52` during the 30s intro reel, gently ducked to `0.34` during the tutorial videos).
 */
export function createWelcomeMusicController() {
  let audio: HTMLAudioElement | null = null;
  let fadeTimer: number | null = null;
  let mode: WelcomeMusicMode = 'hype';

  const getTargetVolume = (m: WelcomeMusicMode) => (m === 'hype' ? 0.52 : 0.34);

  const ensureAudio = () => {
    if (!audio) {
      audio = new Audio('/welcome-reel/presentation-music.m4a');
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = 0;
    }
    return audio;
  };

  const rampVolume = (target: number, durationMs: number, onDone?: () => void) => {
    if (fadeTimer !== null) {
      window.clearInterval(fadeTimer);
      fadeTimer = null;
    }
    if (!audio) {
      onDone?.();
      return;
    }
    const startVol = audio.volume;
    const steps = Math.max(1, Math.round(durationMs / 25));
    let cur = 0;
    fadeTimer = window.setInterval(() => {
      cur += 1;
      const t = Math.min(1, cur / steps);
      if (audio) {
        audio.volume = Math.max(0, Math.min(1, startVol + (target - startVol) * t));
      }
      if (t >= 1) {
        if (fadeTimer !== null) {
          window.clearInterval(fadeTimer);
          fadeTimer = null;
        }
        onDone?.();
      }
    }, 25);
  };

  const setMode = (nextMode: WelcomeMusicMode) => {
    mode = nextMode;
    if (audio && !audio.paused) {
      rampVolume(getTargetVolume(nextMode), 450);
    }
  };

  const start = async (initialMode?: WelcomeMusicMode): Promise<boolean> => {
    if (initialMode) mode = initialMode;
    try {
      const el = ensureAudio();
      if (el.paused) {
        el.volume = 0.02;
        await el.play();
      }
      rampVolume(getTargetVolume(mode), 500);
      return true;
    } catch {
      return false;
    }
  };

  const stop = () => {
    if (!audio) return;
    rampVolume(0, 220, () => {
      if (audio) {
        audio.pause();
      }
    });
  };

  const destroy = () => {
    if (fadeTimer !== null) {
      window.clearInterval(fadeTimer);
      fadeTimer = null;
    }
    if (audio) {
      audio.pause();
      audio.src = '';
      audio = null;
    }
  };

  return { start, stop, destroy, setMode };
}
