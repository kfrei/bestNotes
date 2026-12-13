const MUTE_STORAGE_KEY = 'explainboards_worksheet_sound_muted_v1';

let sharedAudioCtx: AudioContext | null = null;

function getAudioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function isWorksheetSoundMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setWorksheetSoundMuted(muted: boolean): void {
  try {
    localStorage.setItem(MUTE_STORAGE_KEY, muted ? '1' : '0');
  } catch {
    // ignore
  }
}

function playTone(freq: number, startOffset: number, duration: number, gainPeak: number, type: OscillatorType = 'sine'): void {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/** Crisp, gentle two-note chime for a correct answer */
export function playWorksheetCorrectChime(): void {
  if (isWorksheetSoundMuted()) return;
  playTone(587.33, 0, 0.16, 0.09, 'sine');     // D5
  playTone(880.0, 0.09, 0.24, 0.10, 'sine');   // A5
}

/** Subtle, non-jarring low tone for an incorrect answer */
export function playWorksheetWrongTone(): void {
  if (isWorksheetSoundMuted()) return;
  playTone(246.94, 0, 0.18, 0.075, 'triangle'); // B3
  playTone(207.65, 0.10, 0.22, 0.07, 'triangle'); // G#3
}

/** Warm celebratory triad when a student scores 100% on a block */
export function playWorksheetPerfectFanfare(): void {
  if (isWorksheetSoundMuted()) return;
  playTone(523.25, 0, 0.16, 0.085, 'sine');    // C5
  playTone(659.25, 0.08, 0.18, 0.09, 'sine');  // E5
  playTone(783.99, 0.16, 0.22, 0.095, 'sine'); // G5
  playTone(1046.5, 0.24, 0.34, 0.10, 'sine');  // C6
}
