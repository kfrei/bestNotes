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
 * 30-second high-energy Apple-Keynote-style close-up montage of ExplainBoards'
 * best science notes, historical sketches, and live simulations.
 * Accelerates from punchy 1.2s cuts -> rapid 0.78s beats -> 0.58s climax flashes.
 * Total duration: ~30,000 ms.
 */
export const INTRO_HYPE_SLIDES: readonly IntroHypeSlide[] = [
  // Phase 1: Punchy cinematic close-ups (0s -> 11.4s, ~1.14s each)
  {
    id: 'hype-1',
    src: '/tutorial-videos/diafora-dynamikou/thumb-wide.jpg?v=2',
    alt: 'Διαφορά Δυναμικού',
    durationMs: 1200,
    motion: 'zoom-crash-center',
    focusPos: '50% 38%',
  },
  {
    id: 'hype-2',
    src: '/mind_maps/geography_extra/mm_659_volcano_cross_section.webp',
    alt: 'Η Δημιουργία Ηφαιστείου',
    durationMs: 1150,
    motion: 'zoom-sweep-up',
    focusPos: '50% 55%',
  },
  {
    id: 'hype-3',
    src: '/showcase/fotosynthesi.jpg',
    alt: 'Η Φωτοσύνθεση',
    durationMs: 1150,
    motion: 'zoom-punch-left',
    focusPos: '55% 45%',
  },
  {
    id: 'hype-4',
    src: '/showcase/kyklos-nerou.png',
    alt: 'Ο Κύκλος του Νερού',
    durationMs: 1150,
    motion: 'zoom-punch-right',
    focusPos: '50% 42%',
  },
  {
    id: 'hype-5',
    src: '/tutorial-videos/nomos-hooke/thumb-wide.jpg?v=2',
    alt: 'Νόμος Hooke',
    durationMs: 1150,
    motion: 'zoom-crash-center',
    focusPos: '46% 50%',
  },
  {
    id: 'hype-6',
    src: '/mind_maps/premium_pdf/premium_davinci_portrait_vitruvian_blue_sketch.webp',
    alt: 'Λεονάρντο ντα Βίντσι',
    durationMs: 1100,
    motion: 'zoom-sweep-down',
    focusPos: '50% 35%',
  },
  {
    id: 'hype-7',
    src: '/mind_maps/premium_pdf/premium_einstein_portrait_blue_sketch.webp',
    alt: 'Άλμπερτ Αϊνστάιν',
    durationMs: 1100,
    motion: 'zoom-crash-center',
    focusPos: '50% 38%',
  },
  {
    id: 'hype-8',
    src: '/showcase/aimofora-aggeia.jpg',
    alt: 'Αιμοφόρα Αγγεία',
    durationMs: 1100,
    motion: 'zoom-punch-left',
    focusPos: '50% 48%',
  },
  {
    id: 'hype-9',
    src: '/showcase/oxea.jpg',
    alt: 'Οξέα & Βάσεις',
    durationMs: 1100,
    motion: 'zoom-punch-right',
    focusPos: '50% 45%',
  },
  {
    id: 'hype-10',
    src: '/showcase/maza.png',
    alt: 'Μέτρηση Μάζας',
    durationMs: 1100,
    motion: 'zoom-sweep-up',
    focusPos: '50% 50%',
  },

  // Phase 2: Fast beat-synced adrenaline cuts (11.3s -> 23.8s, ~0.82s each)
  {
    id: 'hype-11',
    src: '/showcase/sim-forces.gif',
    alt: 'Προσομοίωση Δυνάμεων',
    durationMs: 900,
    motion: 'zoom-crash-center',
    focusPos: '50% 50%',
  },
  {
    id: 'hype-12',
    src: '/mind_maps/premium_pdf/premium_cell_plant_eukaryotic_isolated.webp',
    alt: 'Φυτικό Κύτταρο',
    durationMs: 820,
    motion: 'zoom-punch-right',
    focusPos: '50% 50%',
  },
  {
    id: 'hype-13',
    src: '/showcase/sim-circuits.gif',
    alt: 'Ηλεκτρικά Κυκλώματα',
    durationMs: 900,
    motion: 'zoom-punch-left',
    focusPos: '50% 50%',
  },
  {
    id: 'hype-14',
    src: '/mind_maps/premium_pdf/premium_cell_animal_eukaryotic_isolated.webp',
    alt: 'Ζωικό Κύτταρο',
    durationMs: 800,
    motion: 'zoom-crash-center',
    focusPos: '50% 50%',
  },
  {
    id: 'hype-15',
    src: '/showcase/sim-springs.gif',
    alt: 'Ελατήρια & Ταλαντώσεις',
    durationMs: 900,
    motion: 'zoom-sweep-up',
    focusPos: '50% 50%',
  },
  {
    id: 'hype-16',
    src: '/mind_maps/premium_pdf/premium_einstein_spacetime_curvature_blue_sketch.webp',
    alt: 'Χωροχρόνος',
    durationMs: 800,
    motion: 'zoom-punch-left',
    focusPos: '50% 50%',
  },
  {
    id: 'hype-17',
    src: '/showcase/sim-atoms.gif',
    alt: 'Άτομα & Χημικοί Δεσμοί',
    durationMs: 900,
    motion: 'zoom-crash-center',
    focusPos: '50% 50%',
  },
  {
    id: 'hype-18',
    src: '/mind_maps/biology_extra/mm617_mitochondrion_cross_section.webp',
    alt: 'Μιτοχόνδριο',
    durationMs: 780,
    motion: 'zoom-punch-right',
    focusPos: '50% 50%',
  },
  {
    id: 'hype-19',
    src: '/showcase/maza-diagram.png',
    alt: 'Διάγραμμα Μάζας',
    durationMs: 780,
    motion: 'zoom-sweep-down',
    focusPos: '50% 50%',
  },
  {
    id: 'hype-20',
    src: '/mind_maps/premium_pdf/premium_davinci_aerial_screw_helicopter_blue_sketch.webp',
    alt: 'Ελικόπτερο DaVinci',
    durationMs: 780,
    motion: 'zoom-crash-center',
    focusPos: '50% 50%',
  },
  {
    id: 'hype-21',
    src: '/mind_maps/chemistry_extra/bohr_atomic_model.webp',
    alt: 'Μοντέλο Bohr',
    durationMs: 780,
    motion: 'zoom-punch-left',
    focusPos: '50% 50%',
  },
  {
    id: 'hype-22',
    src: '/mind_maps/geography_extra/mm_687_solar_system_planets.webp',
    alt: 'Ηλιακό Σύστημα',
    durationMs: 780,
    motion: 'zoom-punch-right',
    focusPos: '50% 50%',
  },
  {
    id: 'hype-23',
    src: '/mind_maps/biology_extra/mm626_dna_replication_fork.webp',
    alt: 'Αντιγραφή DNA',
    durationMs: 780,
    motion: 'zoom-sweep-up',
    focusPos: '50% 50%',
  },
  {
    id: 'hype-24',
    src: '/mind_maps/premium_pdf/premium_einstein_emc2_equation_blue_sketch.webp',
    alt: 'E = mc²',
    durationMs: 780,
    motion: 'zoom-crash-center',
    focusPos: '50% 50%',
  },
  {
    id: 'hype-25',
    src: '/mind_maps/premium_pdf/premium_cell_optical_microscope.webp',
    alt: 'Οπτικό Μικροσκόπιο',
    durationMs: 760,
    motion: 'zoom-punch-left',
    focusPos: '50% 50%',
  },

  // Phase 3: Ultra-fast climax finale (23.6s -> 30.0s, ~0.62s rapid fire)
  {
    id: 'hype-26',
    src: '/tutorial-videos/kyklos-nerou/thumb-wide.jpg?v=2',
    alt: 'Κύκλος Νερού',
    durationMs: 650,
    motion: 'zoom-crash-center',
    focusPos: '50% 42%',
  },
  {
    id: 'hype-27',
    src: '/mind_maps/premium_pdf/premium_davinci_mona_lisa_blue_sketch.webp',
    alt: 'Μόνα Λίζα',
    durationMs: 620,
    motion: 'zoom-punch-right',
    focusPos: '50% 35%',
  },
  {
    id: 'hype-28',
    src: '/tutorial-videos/nomos-hooke/thumb-wide.jpg?v=2',
    alt: 'Νόμος Hooke',
    durationMs: 620,
    motion: 'zoom-punch-left',
    focusPos: '48% 50%',
  },
  {
    id: 'hype-29',
    src: '/mind_maps/geography_extra/mm_661_earthquake_fault_waves.webp',
    alt: 'Σεισμικά Κύματα',
    durationMs: 620,
    motion: 'zoom-sweep-up',
    focusPos: '50% 50%',
  },
  {
    id: 'hype-30',
    src: '/showcase/fotosynthesi.jpg',
    alt: 'Η Φωτοσύνθεση',
    durationMs: 620,
    motion: 'zoom-crash-center',
    focusPos: '50% 50%',
  },
  {
    id: 'hype-31',
    src: '/mind_maps/biology_extra/mm618_chloroplast_cross_section.webp',
    alt: 'Χλωροπλάστης',
    durationMs: 620,
    motion: 'zoom-punch-right',
    focusPos: '50% 50%',
  },
  {
    id: 'hype-32',
    src: '/mind_maps/premium_pdf/premium_einstein_photoelectric_effect_blue_sketch.webp',
    alt: 'Φωτοηλεκτρικό Φαινόμενο',
    durationMs: 620,
    motion: 'zoom-punch-left',
    focusPos: '50% 50%',
  },
  {
    id: 'hype-33',
    src: '/tutorial-videos/diafora-dynamikou/thumb-wide.jpg?v=2',
    alt: 'Διαφορά Δυναμικού',
    durationMs: 650,
    motion: 'zoom-crash-center',
    focusPos: '50% 42%',
  },
  {
    id: 'hype-34',
    src: '/showcase/aimofora-aggeia.jpg',
    alt: 'Αιμοφόρα Αγγεία',
    durationMs: 620,
    motion: 'zoom-sweep-down',
    focusPos: '50% 48%',
  },
  {
    id: 'hype-35',
    src: '/tutorial-videos/kyklos-nerou/thumb-wide.jpg?v=2',
    alt: 'Κύκλος Νερού',
    durationMs: 780,
    motion: 'zoom-crash-center',
    focusPos: '50% 45%',
  },
];

export type WelcomeMusicMode = 'hype' | 'cheerful';

/**
 * Dual-mode WebAudio soundtrack engine:
 * - `hype`: Punchy, driving 128 BPM cinematic electronic-pop beat (kick, snare, hi-hat,
 *   energetic bass & bright staccato synth arp in A minor / C major) for the 30s intro reel.
 * - `cheerful`: Uplifting 112 BPM G-Major kalimba/marimba melody for the tutorial videos.
 */
export function createWelcomeMusicController() {
  let ctx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let noiseBuffer: AudioBuffer | null = null;
  let stepTimer: number | null = null;
  let running = false;
  let mode: WelcomeMusicMode = 'hype';
  let step = 0;

  // --- HYPE MODE (128 BPM, 16th-note grid = 117.1875 ms per step, 4 bars = 64 steps) ---
  // Epic progression: Am -> F -> C -> G
  const hypeBassRoots = [110.0, 87.31, 130.81, 98.0]; // A2, F2, C3, G2
  const hypeArpChords: number[][] = [
    [440.0, 523.25, 659.25, 880.0], // Am: A4 C5 E5 A5
    [349.23, 440.0, 523.25, 698.46], // F: F4 A4 C5 F5
    [523.25, 659.25, 783.99, 1046.5], // C: C5 E5 G5 C6
    [392.0, 493.88, 587.33, 783.99], // G: G4 B4 D5 G5
  ];
  const hypeLeadSteps: number[] = [
    // Bar 1 (Am)
    659.25, 0, 880.0, 0, 783.99, 0, 659.25, 587.33, 659.25, 0, 0, 880.0, 0, 783.99, 659.25, 0,
    // Bar 2 (F)
    698.46, 0, 880.0, 0, 783.99, 0, 698.46, 659.25, 523.25, 0, 659.25, 0, 698.46, 0, 880.0, 0,
    // Bar 3 (C)
    1046.5, 0, 987.77, 0, 880.0, 0, 783.99, 659.25, 783.99, 0, 880.0, 0, 1046.5, 0, 783.99, 0,
    // Bar 4 (G)
    783.99, 0, 880.0, 0, 987.77, 0, 783.99, 587.33, 659.25, 0, 783.99, 0, 880.0, 987.77, 783.99, 0,
  ];

  // --- CHEERFUL MODE (112 BPM, 8th-note grid = 267.86 ms per step, 4 bars = 32 steps) ---
  const cheerfulBass = [196.0, 146.83, 164.81, 130.81];
  const cheerfulChords: number[][] = [
    [293.66, 392.0, 493.88],
    [293.66, 369.99, 440.0],
    [329.63, 392.0, 493.88],
    [261.63, 329.63, 392.0],
  ];
  const cheerfulMelody: number[] = [
    587.33, 0, 659.25, 783.99, 0, 659.25, 587.33, 493.88,
    587.33, 0, 739.99, 880.0, 0, 739.99, 587.33, 0,
    659.25, 0, 783.99, 987.77, 0, 880.0, 783.99, 659.25,
    523.25, 659.25, 783.99, 659.25, 587.33, 0, 493.88, 0,
  ];

  const ensureNoiseBuffer = (c: AudioContext) => {
    if (noiseBuffer) return noiseBuffer;
    const len = Math.floor(c.sampleRate * 0.25);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    noiseBuffer = buf;
    return buf;
  };

  const triggerKick = (c: AudioContext, dest: AudioNode, time: number, vol: number) => {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(155, time);
    osc.frequency.exponentialRampToValueAtTime(46, time + 0.11);
    g.gain.setValueAtTime(vol, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.18);
    osc.connect(g);
    g.connect(dest);
    osc.start(time);
    osc.stop(time + 0.2);
  };

  const triggerSnare = (c: AudioContext, dest: AudioNode, time: number, vol: number) => {
    const src = c.createBufferSource();
    src.buffer = ensureNoiseBuffer(c);
    const hp = c.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(1950, time);
    hp.Q.setValueAtTime(0.9, time);
    const g = c.createGain();
    g.gain.setValueAtTime(vol, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.11);
    src.connect(hp);
    hp.connect(g);
    g.connect(dest);
    src.start(time);
    src.stop(time + 0.12);
  };

  const triggerHat = (c: AudioContext, dest: AudioNode, time: number, vol: number, open = false) => {
    const src = c.createBufferSource();
    src.buffer = ensureNoiseBuffer(c);
    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(7500, time);
    const g = c.createGain();
    g.gain.setValueAtTime(vol, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + (open ? 0.12 : 0.04));
    src.connect(hp);
    hp.connect(g);
    g.connect(dest);
    src.start(time);
    src.stop(time + (open ? 0.13 : 0.045));
  };

  const triggerSynth = (
    c: AudioContext,
    dest: AudioNode,
    freq: number,
    time: number,
    dur: number,
    vol: number,
    type: OscillatorType,
    cutoff = 2800
  ) => {
    const osc = c.createOscillator();
    const flt = c.createBiquadFilter();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(cutoff, time);
    flt.frequency.exponentialRampToValueAtTime(Math.max(420, cutoff * 0.35), time + dur);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol, time + 0.009);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(flt);
    flt.connect(g);
    g.connect(dest);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  };

  const playHypeStep = () => {
    if (!ctx || !masterGain || !running) return;
    const now = ctx.currentTime + 0.015;
    const s = step % 64;
    const bar = Math.floor(s / 16);
    const beatInBar = s % 16;

    // 1. Four-on-the-floor + syncopated EDM kick
    if (beatInBar === 0 || beatInBar === 4 || beatInBar === 8 || beatInBar === 12 || beatInBar === 14) {
      triggerKick(ctx, masterGain, now, beatInBar === 14 ? 0.24 : 0.38);
    }
    // 2. Crisp clap/snare on beats 2 & 4
    if (beatInBar === 4 || beatInBar === 12) {
      triggerSnare(ctx, masterGain, now, 0.16);
    }
    // 3. Driving 16th-note hi-hats
    if (beatInBar % 2 === 0) {
      triggerHat(ctx, masterGain, now, beatInBar % 4 === 2 ? 0.085 : 0.045, beatInBar === 10);
    } else if (beatInBar === 15) {
      triggerHat(ctx, masterGain, now, 0.055, false);
    }

    // 4. Driving off-beat saw bass
    const bassFreq = hypeBassRoots[bar];
    if (beatInBar % 2 === 0) {
      const accent = beatInBar % 4 === 2 ? 0.17 : 0.11;
      triggerSynth(ctx, masterGain, bassFreq, now, 0.14, accent, 'sawtooth', 950);
    }

    // 5. Energetic synth arpeggio pulse on 16ths
    const chord = hypeArpChords[bar];
    const arpFreq = chord[beatInBar % chord.length];
    triggerSynth(ctx, masterGain, arpFreq, now, 0.11, 0.062, 'triangle', 3200);

    // 6. Bright hook lead melody
    const leadFreq = hypeLeadSteps[s];
    if (leadFreq > 0) {
      triggerSynth(ctx, masterGain, leadFreq, now, 0.22, 0.095, 'sawtooth', 2600);
      triggerSynth(ctx, masterGain, leadFreq * 2, now, 0.14, 0.028, 'sine', 4200);
    }

    step += 1;
  };

  const playCheerfulStep = () => {
    if (!ctx || !masterGain || !running) return;
    const now = ctx.currentTime + 0.02;
    const s = step % 32;
    const bar = Math.floor(s / 8);
    const beatInBar = s % 8;

    if (beatInBar === 0 || beatInBar === 4 || beatInBar === 6) {
      triggerSynth(
        ctx,
        masterGain,
        cheerfulBass[bar],
        now,
        0.38,
        beatInBar === 0 ? 0.17 : 0.11,
        'triangle',
        1200
      );
    }
    if (beatInBar === 2 || beatInBar === 6) {
      const chord = cheerfulChords[bar];
      chord.forEach((f, idx) => {
        triggerSynth(ctx!, masterGain!, f, now + idx * 0.015, 0.28, 0.058, 'sine', 2200);
      });
    }
    const mel = cheerfulMelody[s];
    if (mel > 0) {
      triggerSynth(ctx, masterGain, mel, now, 0.34, 0.13, 'triangle', 2600);
      triggerSynth(ctx, masterGain, mel * 2, now, 0.16, 0.035, 'sine', 3400);
    }
    step += 1;
  };

  const restartLoopTimer = () => {
    if (stepTimer !== null) {
      window.clearInterval(stepTimer);
      stepTimer = null;
    }
    if (!running) return;
    const stepMs = mode === 'hype' ? Math.round((60 / 128 / 4) * 1000) : Math.round((60 / 112 / 2) * 1000);
    if (mode === 'hype') {
      playHypeStep();
      stepTimer = window.setInterval(playHypeStep, stepMs);
    } else {
      playCheerfulStep();
      stepTimer = window.setInterval(playCheerfulStep, stepMs);
    }
  };

  const setMode = (nextMode: WelcomeMusicMode) => {
    if (mode === nextMode) return;
    mode = nextMode;
    step = 0;
    if (ctx && masterGain && running) {
      const targetVol = nextMode === 'hype' ? 0.24 : 0.20;
      masterGain.gain.cancelScheduledValues(ctx.currentTime);
      masterGain.gain.setTargetAtTime(targetVol, ctx.currentTime, 0.25);
    }
    restartLoopTimer();
  };

  const start = async (initialMode?: WelcomeMusicMode): Promise<boolean> => {
    if (initialMode) mode = initialMode;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return false;
      if (!ctx) {
        ctx = new AudioCtx();
        masterGain = ctx.createGain();
        masterGain.gain.value = 0.0001;
        masterGain.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      if (ctx.state !== 'running') return false;
      if (!running) {
        running = true;
        step = 0;
        const targetVol = mode === 'hype' ? 0.24 : 0.20;
        masterGain!.gain.cancelScheduledValues(ctx.currentTime);
        masterGain!.gain.setValueAtTime(Math.max(0.0001, masterGain!.gain.value), ctx.currentTime);
        masterGain!.gain.linearRampToValueAtTime(targetVol, ctx.currentTime + 0.55);
        restartLoopTimer();
      }
      return true;
    } catch {
      return false;
    }
  };

  const stop = () => {
    running = false;
    if (stepTimer !== null) {
      window.clearInterval(stepTimer);
      stepTimer = null;
    }
    if (ctx && masterGain) {
      try {
        masterGain.gain.cancelScheduledValues(ctx.currentTime);
        masterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.14);
      } catch {
        // ignore
      }
    }
  };

  const destroy = () => {
    stop();
    if (ctx) {
      try {
        void ctx.close();
      } catch {
        // ignore
      }
      ctx = null;
    }
    masterGain = null;
    noiseBuffer = null;
  };

  return { start, stop, destroy, setMode };
}
