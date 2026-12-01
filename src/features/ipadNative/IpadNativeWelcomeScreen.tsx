import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react';
import {
  auth,
  db,
  doc,
  setDoc,
  googleProvider,
  appleProvider,
  GoogleAuthProvider,
  getAdditionalUserInfo,
  updateProfile,
  signInWithPopup,
  signInWithRedirect,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  type UserCredential,
} from '../../firebase';

/**
 * Automatically pulls full name (`displayName`) and avatar photo (`photoURL`)
 * from Google / Apple OAuth sign-in results, updates the Firebase Auth user
 * profile if missing, and merges them into `user_profiles/{uid}`.
 */
async function syncOAuthProfileFromResult(result: UserCredential): Promise<void> {
  const user = result?.user;
  if (!user) return;
  try {
    const info = getAdditionalUserInfo(result);
    const rawProfile = (info?.profile || {}) as Record<string, any>;

    const profileFullName = (() => {
      if (typeof rawProfile.name === 'string' && rawProfile.name.trim()) {
        return rawProfile.name.trim();
      }
      if (rawProfile.name && typeof rawProfile.name === 'object') {
        const composed = [rawProfile.name.firstName, rawProfile.name.lastName]
          .filter((v) => typeof v === 'string' && v.trim())
          .join(' ')
          .trim();
        if (composed) return composed;
      }
      const givenFamily = [
        rawProfile.given_name || rawProfile.firstName,
        rawProfile.family_name || rawProfile.lastName,
      ]
        .filter((v) => typeof v === 'string' && v.trim())
        .join(' ')
        .trim();
      return givenFamily;
    })();

    const providerName =
      user.providerData?.find((p) => typeof p?.displayName === 'string' && p.displayName.trim())
        ?.displayName?.trim() || '';
    const resolvedName =
      (typeof user.displayName === 'string' && user.displayName.trim()) ||
      profileFullName ||
      providerName ||
      '';

    const profilePic =
      (typeof rawProfile.picture === 'string' && rawProfile.picture.trim()) ||
      (typeof rawProfile.photoURL === 'string' && rawProfile.photoURL.trim()) ||
      '';
    const providerPhoto =
      user.providerData?.find((p) => typeof p?.photoURL === 'string' && p.photoURL.trim())
        ?.photoURL?.trim() || '';
    const resolvedPhoto =
      (typeof user.photoURL === 'string' && user.photoURL.trim()) ||
      profilePic ||
      providerPhoto ||
      '';

    const needsAuthUpdate =
      (Boolean(resolvedName) && user.displayName !== resolvedName) ||
      (Boolean(resolvedPhoto) && user.photoURL !== resolvedPhoto);

    if (needsAuthUpdate) {
      await updateProfile(user, {
        ...(resolvedName ? { displayName: resolvedName } : {}),
        ...(resolvedPhoto ? { photoURL: resolvedPhoto } : {}),
      });
    }

    const nowIso = new Date().toISOString();
    const payload: Record<string, string> = {
      uid: user.uid,
      email: user.email || '',
      updatedAt: nowIso,
      lastSeenAt: nowIso,
    };
    if (resolvedName) payload.displayName = resolvedName;
    if (resolvedPhoto) payload.photoURL = resolvedPhoto;

    await setDoc(doc(db, 'user_profiles', user.uid), payload, { merge: true });
  } catch {
    // Non-blocking best-effort profile sync
  }
}

interface ShowcaseClip {
  id: string;
  slug: 'diafora-dynamikou' | 'kyklos-nerou' | 'nomos-hooke';
  startSec: number;
  durationMs: number;
  badge: string;
  title: string;
  subtitle: string;
}

const SHOWCASE_CLIPS: ShowcaseClip[] = [
  {
    id: 'kn-full',
    slug: 'kyklos-nerou',
    startSec: 0,
    durationMs: 86500,
    badge: 'Εργαλεία',
    title: 'Κύκλος Νερού',
    subtitle: '',
  },
  {
    id: 'nh-full',
    slug: 'nomos-hooke',
    startSec: 0,
    durationMs: 94500,
    badge: 'Προσομοίωση',
    title: 'Νόμος Hooke',
    subtitle: '',
  },
  {
    id: 'dd-full',
    slug: 'diafora-dynamikou',
    startSec: 0,
    durationMs: 114000,
    badge: 'Προσομοίωση',
    title: 'Διαφορά Δυναμικού',
    subtitle: '',
  },
];

export interface IpadNativeWelcomeScreenProps {
  onEnterApp: () => void;
  onGoogleLoginSuccess?: (accessToken?: string, email?: string) => void;
}

/**
 * Bright, cheerful, uplifting WebAudio acoustic-kalimba & soft-marimba loop (112 BPM, G Major).
 * Plays a lively 32-step melodic pattern with bouncy bass and warm pluck chords — never monotonous.
 */
function createAmbientMusicController() {
  let ctx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let filter: BiquadFilterNode | null = null;
  let stepTimer: number | null = null;
  let running = false;
  let step = 0;

  // 4-bar upbeat progression in G Major: G -> D -> Em7 -> Cadd9 (8 eighth-note steps per bar = 32 steps)
  const bassNotes = [196.0, 146.83, 164.81, 130.81]; // G3, D3, E3, C3
  const chordVoicings: number[][] = [
    [293.66, 392.0, 493.88], // G: D4, G4, B4
    [293.66, 369.99, 440.0], // D: D4, F#4, A4
    [329.63, 392.0, 493.88], // Em: E4, G4, B4
    [261.63, 329.63, 392.0], // C: C4, E4, G4
  ];
  // Cheerful, bouncy kalimba/marimba melody (0 = rest) across 32 eighth-note steps
  const melody: number[] = [
    // Bar 1 (G)
    587.33, 0, 659.25, 783.99, 0, 659.25, 587.33, 493.88,
    // Bar 2 (D)
    587.33, 0, 739.99, 880.0, 0, 739.99, 587.33, 0,
    // Bar 3 (Em7)
    659.25, 0, 783.99, 987.77, 0, 783.99, 659.25, 587.33,
    // Bar 4 (Cadd9 -> turnaround)
    523.25, 587.33, 659.25, 783.99, 0, 659.25, 587.33, 0,
  ];

  const playPluck = (freq: number, t0: number, peak: number, dur: number, type: OscillatorType) => {
    if (!ctx || !filter) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(filter);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  };

  const tickStep = () => {
    if (!running || !ctx || !filter) return;
    const now = ctx.currentTime + 0.01;
    const s = step % 32;
    const bar = Math.floor(s / 8);
    const beatInBar = s % 8;
    step += 1;

    // Warm bouncy bass on beats 1 & 3 (steps 0 and 4)
    if (beatInBar === 0 || beatInBar === 4) {
      playPluck(bassNotes[bar], now, beatInBar === 0 ? 0.13 : 0.085, 0.52, 'sine');
    }

    // Light rhythmic chord strum on off-beats (steps 2 and 6) + downbeat 0
    if (beatInBar === 0 || beatInBar === 2 || beatInBar === 6) {
      const chord = chordVoicings[bar];
      chord.forEach((f, idx) => {
        playPluck(f, now + idx * 0.018, beatInBar === 0 ? 0.045 : 0.032, 0.36, 'triangle');
      });
    }

    // Cheerful kalimba/marimba melody note
    const melFreq = melody[s];
    if (melFreq > 0) {
      playPluck(melFreq, now, 0.085, 0.38, 'sine');
      // Soft octave harmonic shimmer for bright marimba warmth
      playPluck(melFreq * 2, now, 0.018, 0.14, 'triangle');
    }
  };

  const start = async (): Promise<boolean> => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return false;
      if (!ctx) {
        ctx = new AudioCtx();
        masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
        filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2400, ctx.currentTime);
        filter.Q.setValueAtTime(0.5, ctx.currentTime);
        filter.connect(masterGain);
        masterGain.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      if (ctx.state !== 'running') return false;
      if (!running) {
        running = true;
        if (masterGain) {
          masterGain.gain.cancelScheduledValues(ctx.currentTime);
          masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), ctx.currentTime);
          masterGain.gain.exponentialRampToValueAtTime(0.28, ctx.currentTime + 0.5);
        }
        tickStep();
        // 112 BPM eighth-note grid (~268ms per step)
        stepTimer = window.setInterval(tickStep, 268);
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
        masterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.12);
      } catch {
        // ignore
      }
    }
  };

  const destroy = () => {
    stop();
    if (ctx) {
      void ctx.close().catch(() => {});
      ctx = null;
      masterGain = null;
      filter = null;
    }
  };

  return { start, stop, destroy };
}

export const IpadNativeWelcomeScreen: React.FC<IpadNativeWelcomeScreenProps> = ({
  onEnterApp,
  onGoogleLoginSuccess,
}) => {
  const [clipIdx, setClipIdx] = useState(0);
  const [stagePhase, setStagePhase] = useState<'video' | 'result'>('video');
  const [isFading, setIsFading] = useState(false);
  const [musicOn, setMusicOn] = useState(false);

  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busyProvider, setBusyProvider] = useState<'google' | 'apple' | 'email' | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const musicCtrlRef = useRef<ReturnType<typeof createAmbientMusicController> | null>(null);
  const activeClip = SHOWCASE_CLIPS[clipIdx];

  // Full video -> 3.8s final result with smooth zoom-in & pan -> next video
  useEffect(() => {
    const dur = stagePhase === 'video' ? activeClip.durationMs : 3800;
    const fadeTimer = window.setTimeout(() => setIsFading(true), Math.max(800, dur - 320));
    const nextTimer = window.setTimeout(() => {
      if (stagePhase === 'video') {
        setStagePhase('result');
      } else {
        setClipIdx((prev) => (prev + 1) % SHOWCASE_CLIPS.length);
        setStagePhase('video');
      }
      setIsFading(false);
    }, dur);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(nextTimer);
    };
  }, [clipIdx, stagePhase, activeClip.durationMs]);

  // Ambient WebAudio music lifecycle (starts softly if allowed, or on first tap unless user muted)
  useEffect(() => {
    const ctrl = createAmbientMusicController();
    musicCtrlRef.current = ctrl;
    void ctrl.start().then((ok) => {
      if (ok) setMusicOn(true);
    });
    return () => {
      ctrl.destroy();
      musicCtrlRef.current = null;
    };
  }, []);

  const ensureAmbientOnFirstGesture = useCallback(() => {
    if (musicOn) return;
    void musicCtrlRef.current?.start().then((ok) => {
      if (ok) setMusicOn(true);
    });
  }, [musicOn]);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setBusyProvider('google');
    try {
      const result = await signInWithPopup(auth, googleProvider);
      await syncOAuthProfileFromResult(result);
      const cred = GoogleAuthProvider.credentialFromResult(result);
      musicCtrlRef.current?.stop();
      onGoogleLoginSuccess?.(cred?.accessToken, result.user?.email || undefined);
      onEnterApp();
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/popup-blocked' || code === 'auth/cancelled-popup-request') {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch {
          setAuthError('Το παράθυρο σύνδεσης Google μπλοκαρίστηκε. Δοκίμασε ξανά.');
        }
      } else if (code !== 'auth/popup-closed-by-user') {
        setAuthError('Αδυναμία σύνδεσης με Google. Έλεγξε τη σύνδεση στο διαδίκτυο.');
      }
    } finally {
      setBusyProvider(null);
    }
  };

  const handleAppleSignIn = async () => {
    setAuthError(null);
    setBusyProvider('apple');
    try {
      const result = await signInWithPopup(auth, appleProvider);
      await syncOAuthProfileFromResult(result);
      musicCtrlRef.current?.stop();
      onEnterApp();
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/popup-blocked') {
        try {
          await signInWithRedirect(auth, appleProvider);
          return;
        } catch {
          setAuthError('Το παράθυρο σύνδεσης Apple μπλοκαρίστηκε.');
        }
      } else if (code === 'auth/operation-not-allowed') {
        setAuthError(
          'Η σύνδεση με Apple χρειάζεται ενεργοποίηση στο Firebase Console (Authentication → Apple).'
        );
      } else if (code !== 'auth/popup-closed-by-user') {
        setAuthError('Αδυναμία σύνδεσης με Apple. Δοκίμασε με Google ή Email.');
      }
    } finally {
      setBusyProvider(null);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || password.length < 6) {
      setAuthError('Συμπλήρωσε έγκυρο email και κωδικό (τουλάχιστον 6 χαρακτήρες).');
      return;
    }
    setAuthError(null);
    setBusyProvider('email');
    try {
      if (authMode === 'register') {
        await createUserWithEmailAndPassword(auth, trimmedEmail, password);
      } else {
        await signInWithEmailAndPassword(auth, trimmedEmail, password);
      }
      musicCtrlRef.current?.stop();
      onEnterApp();
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        setAuthError('Λάθος email ή κωδικός πρόσβασης.');
      } else if (code === 'auth/email-already-in-use') {
        setAuthError('Υπάρχει ήδη λογαριασμός με αυτό το email — επίλεξε «Είσοδος».');
      } else {
        setAuthError('Κάτι πήγε στραβά κατά τη σύνδεση. Δοκίμασε ξανά.');
      }
    } finally {
      setBusyProvider(null);
    }
  };

  const previewUrl = `/tutorial-videos/${activeClip.slug}/player.html?preview=1&start=${activeClip.startSec}`;

  return (
    <div
      onPointerDown={ensureAmbientOnFirstGesture}
      className="min-h-screen w-full flex flex-col lg:flex-row bg-[#fdfbf7] text-[#1b2a4a] select-none overflow-y-auto"
      style={{
        backgroundImage:
          'linear-gradient(to right, rgba(203, 213, 225, 0.32) 1px, transparent 1px), linear-gradient(to bottom, rgba(203, 213, 225, 0.32) 1px, transparent 1px)',
        backgroundSize: '24px 24px',
      }}
    >
      {/* LEFT PANEL (68% on landscape iPad): Extra-Large Pure Rotating Silent Animation */}
      <div className="lg:w-[68%] lg:h-[100dvh] flex flex-col p-3.5 sm:p-5 gap-3 lg:border-r border-[#dfd8cb]/90">
        {/* Clean Official ExplainBoards Brand Header */}
        <div className="flex items-center justify-between gap-3 shrink-0 px-1">
          <div className="flex items-center gap-2.5">
            <img
              src="/explainboards-icon.png"
              alt="ExplainBoards"
              className="w-9 h-9 rounded-xl shadow-xs border border-[#dfd8cb]/80 bg-white object-contain"
            />
            <span className="text-2xl font-black tracking-tight leading-none">
              <span className="text-[#111827]">Explain</span>
              <span className="text-[#e11d48]">Boards</span>
            </span>
          </div>
          <span className="hidden sm:inline text-sm font-bold text-[#475569] tracking-tight">
            Δώστε ζωή &amp; κίνηση στο μολύβι σας
          </span>
        </div>

        {/* Full-Size Edge-to-Edge Live Animation Stage (Zero buttons, zero chrome, zero text overlays) */}
        <div className="flex-1 min-h-[320px] rounded-2xl bg-[#fdfbf7] border border-[#dfd8cb] shadow-[0_20px_48px_-14px_rgba(27,42,74,0.16)] overflow-hidden relative flex items-center justify-center">
          <style>{`
            @keyframes ebResultKenBurns {
              0% {
                transform: scale(1.01) translate3d(1.2%, 0.6%, 0);
              }
              100% {
                transform: scale(1.09) translate3d(-1.5%, -1.0%, 0);
              }
            }
            .eb-result-ken-burns {
              animation: ebResultKenBurns 3.85s ease-in-out forwards;
              will-change: transform;
            }
          `}</style>
          {stagePhase === 'video' ? (
            <iframe
              key={`${activeClip.id}-video`}
              src={previewUrl}
              title={activeClip.title}
              className={`w-full h-full border-0 pointer-events-none transition-opacity duration-300 ${
                isFading ? 'opacity-0' : 'opacity-100'
              }`}
            />
          ) : (
            <div
              key={`${activeClip.id}-result`}
              className={`w-full h-full overflow-hidden bg-[#fdfbf7] flex items-center justify-center transition-opacity duration-300 ${
                isFading ? 'opacity-0' : 'opacity-100'
              }`}
            >
              <img
                src={`/tutorial-videos/${activeClip.slug}/thumb-wide.jpg?v=2`}
                alt={activeClip.title}
                className="w-full h-full object-contain eb-result-ken-burns select-none pointer-events-none"
              />
            </div>
          )}
        </div>
      </div>

      {/* RIGHT PANEL (32% on landscape iPad): Clean Native Sign-In & Guest Access */}
      <div className="lg:w-[32%] bg-[#f7f5f0]/95 backdrop-blur-xl flex flex-col justify-center p-6 sm:p-7">
        <div className="w-full max-w-[380px] mx-auto space-y-5">
          {/* Primary OAuth Buttons: Apple + Google */}
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={busyProvider !== null}
              onClick={handleAppleSignIn}
              className="w-full h-11 rounded-lg bg-[#0f172a] hover:bg-black text-white text-sm font-bold flex items-center justify-center gap-2.5 shadow-sm transition cursor-pointer disabled:opacity-60"
            >
              {busyProvider === 'apple' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M17.05 20.28c-.98.95-2.05.88-3.08.4-1.09-.5-2.08-.48-3.24 0-1.44.62-2.2.44-3.06-.4C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
                </svg>
              )}
              <span>Συνέχεια με Apple</span>
            </button>

            <button
              type="button"
              disabled={busyProvider !== null}
              onClick={handleGoogleSignIn}
              className="w-full h-11 rounded-lg bg-white hover:bg-[#fdfbf7] text-[#1b2a4a] border border-[#dfd8cb] text-sm font-bold flex items-center justify-center gap-2.5 shadow-xs transition cursor-pointer disabled:opacity-60"
            >
              {busyProvider === 'google' ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#234978]" />
              ) : (
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                  <path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z" />
                  <path fill="#FBBC05" d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z" />
                  <path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
                </svg>
              )}
              <span>Συνέχεια με Google</span>
            </button>
          </div>

          <div className="flex items-center gap-3 text-xs text-[#8c96a4]">
            <div className="h-px flex-1 bg-[#dfd8cb]" />
            <span>ή με email</span>
            <div className="h-px flex-1 bg-[#dfd8cb]" />
          </div>

          {/* Email / Password Form */}
          <form onSubmit={handleEmailAuth} className="space-y-2.5">
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#ece7dc] border border-[#dfd8cb]">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setAuthError(null);
                }}
                className={`h-8 rounded-md text-xs font-bold transition cursor-pointer ${
                  authMode === 'login' ? 'bg-white text-[#1b2a4a] shadow-2xs' : 'text-[#5b697c]'
                }`}
              >
                Είσοδος
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register');
                  setAuthError(null);
                }}
                className={`h-8 rounded-md text-xs font-bold transition cursor-pointer ${
                  authMode === 'register' ? 'bg-white text-[#1b2a4a] shadow-2xs' : 'text-[#5b697c]'
                }`}
              >
                Νέος λογαριασμός
              </button>
            </div>

            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@email.com"
              autoComplete="email"
              required
              className="w-full h-10 rounded-lg bg-white border border-[#dfd8cb] px-3 text-sm text-[#1b2a4a] placeholder:text-[#94a3b8] focus:outline-none focus:border-[#234978]"
            />

            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Κωδικός πρόσβασης"
                autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                required
                className="w-full h-10 rounded-lg bg-white border border-[#dfd8cb] pl-3 pr-10 text-sm text-[#1b2a4a] placeholder:text-[#94a3b8] focus:outline-none focus:border-[#234978]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Απόκρυψη κωδικού' : 'Εμφάνιση κωδικού'}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-md flex items-center justify-center text-[#64748b] hover:text-[#1b2a4a] hover:bg-[#f7f5f0] transition cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {authError && (
              <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={busyProvider !== null}
              className="w-full h-10 rounded-lg bg-[#234978] hover:bg-[#1b3a60] text-white text-sm font-bold flex items-center justify-center gap-2 shadow-xs transition cursor-pointer disabled:opacity-60"
            >
              {busyProvider === 'email' && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{authMode === 'register' ? 'Δημιουργία Λογαριασμού' : 'Είσοδος με Email'}</span>
            </button>
          </form>

          {/* Zero-Friction Guest Entry */}
          <div className="pt-1 border-t border-[#dfd8cb]/80">
            <button
              type="button"
              onClick={() => {
                musicCtrlRef.current?.stop();
                onEnterApp();
              }}
              className="w-full h-10 rounded-lg bg-[#ece7dc]/75 hover:bg-[#ece7dc] border border-[#dfd8cb] text-[#1b2a4a] text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <span>Άνοιγμα ως Επισκέπτης (χωρίς λογαριασμό)</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#234978]" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default IpadNativeWelcomeScreen;
