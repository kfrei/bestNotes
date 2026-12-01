import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, ArrowRight, Loader2, Check } from 'lucide-react';
import {
  auth,
  googleProvider,
  appleProvider,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
} from '../../firebase';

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
    id: 'dd-1',
    slug: 'diafora-dynamikou',
    startSec: 2,
    durationMs: 12000,
    badge: 'AI / OCR',
    title: 'Διαφορά Δυναμικού',
    subtitle: 'Χειρόγραφο σε καθαρή γραμματοσειρά Πένα',
  },
  {
    id: 'kn-1',
    slug: 'kyklos-nerou',
    startSec: 30,
    durationMs: 10500,
    badge: 'Εργαλεία',
    title: 'Κύκλος Νερού',
    subtitle: 'Βιβλιοθήκη Εικόνων & Επίπεδα (Layers)',
  },
  {
    id: 'nh-1',
    slug: 'nomos-hooke',
    startSec: 18,
    durationMs: 10500,
    badge: 'Προσομοίωση',
    title: 'Νόμος Hooke',
    subtitle: 'Ελατήριο, βάρη & αυτόματη επιμήκυνση',
  },
  {
    id: 'dd-2',
    slug: 'diafora-dynamikou',
    startSec: 42,
    durationMs: 12000,
    badge: 'Προσομοίωση',
    title: 'Διαφορά Δυναμικού',
    subtitle: 'Ζωντανό ηλεκτρικό κύκλωμα & λάμπα',
  },
  {
    id: 'kn-2',
    slug: 'kyklos-nerou',
    startSec: 54,
    durationMs: 10500,
    badge: 'Εργαλεία',
    title: 'Κύκλος Νερού',
    subtitle: 'Απόκρυψη & αποκάλυψη επιπέδων στο μάθημα',
  },
  {
    id: 'nh-2',
    slug: 'nomos-hooke',
    startSec: 56,
    durationMs: 10500,
    badge: 'Προσομοίωση',
    title: 'Νόμος Hooke',
    subtitle: 'Ζωντανή ταλάντωση & γράφημα F(x)',
  },
  {
    id: 'dd-3',
    slug: 'diafora-dynamikou',
    startSec: 92,
    durationMs: 13000,
    badge: 'Live PDF',
    title: 'Διαφορά Δυναμικού',
    subtitle: 'Διαδραστικό Live PDF μαθητή για το σπίτι',
  },
];

export interface IpadNativeWelcomeScreenProps {
  onEnterApp: () => void;
  onGoogleLoginSuccess?: (accessToken?: string, email?: string) => void;
}

/**
 * Gentle, warm low-pass (< 950 Hz) WebAudio ambient music generator (no voice-over).
 * Plays soft electric-piano chords on a calm 4-chord cycle, cleanly fading in/out.
 */
function createAmbientMusicController() {
  let ctx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let filter: BiquadFilterNode | null = null;
  let stepTimer: number | null = null;
  let running = false;
  let stepIdx = 0;

  // Warm, neutral educational progression: Cmaj9 -> Am9 -> Fmaj9 -> G6
  const chords: number[][] = [
    [261.63, 329.63, 392.0, 493.88, 587.33],
    [220.0, 261.63, 329.63, 392.0, 493.88],
    [174.61, 220.0, 261.63, 329.63, 392.0],
    [196.0, 246.94, 293.66, 329.63, 440.0],
  ];

  const scheduleChord = () => {
    if (!running || !ctx || !filter) return;
    const now = ctx.currentTime;
    const chord = chords[stepIdx % chords.length];
    stepIdx += 1;

    chord.forEach((freq, idx) => {
      if (!ctx || !filter) return;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      const t0 = now + idx * 0.14;
      const peak = idx === 0 ? 0.11 : 0.045;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(peak, t0 + 0.65);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 3.9);
      osc.connect(g);
      g.connect(filter);
      osc.start(t0);
      osc.stop(t0 + 4.05);
    });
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
        filter.frequency.setValueAtTime(860, ctx.currentTime);
        filter.Q.setValueAtTime(0.6, ctx.currentTime);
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
          masterGain.gain.exponentialRampToValueAtTime(0.32, ctx.currentTime + 0.9);
        }
        scheduleChord();
        stepTimer = window.setInterval(scheduleChord, 3800);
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
  const [isFading, setIsFading] = useState(false);
  const [musicOn, setMusicOn] = useState(false);
  const [userMutedMusic, setUserMutedMusic] = useState(false);

  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busyProvider, setBusyProvider] = useState<'google' | 'apple' | 'email' | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const musicCtrlRef = useRef<ReturnType<typeof createAmbientMusicController> | null>(null);
  const activeClip = SHOWCASE_CLIPS[clipIdx];

  // Auto-rotate showcase clips every 10-13 seconds with smooth fade
  useEffect(() => {
    const dur = activeClip.durationMs;
    const fadeTimer = window.setTimeout(() => setIsFading(true), Math.max(1000, dur - 320));
    const nextTimer = window.setTimeout(() => {
      setClipIdx((prev) => (prev + 1) % SHOWCASE_CLIPS.length);
      setIsFading(false);
    }, dur);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(nextTimer);
    };
  }, [clipIdx, activeClip.durationMs]);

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
    if (userMutedMusic || musicOn) return;
    void musicCtrlRef.current?.start().then((ok) => {
      if (ok) setMusicOn(true);
    });
  }, [musicOn, userMutedMusic]);

  const toggleMusic = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      if (musicOn) {
        musicCtrlRef.current?.stop();
        setMusicOn(false);
        setUserMutedMusic(true);
      } else {
        setUserMutedMusic(false);
        void musicCtrlRef.current?.start().then((ok) => {
          setMusicOn(ok);
        });
      }
    },
    [musicOn]
  );

  const handleSelectClip = (idx: number) => {
    if (idx === clipIdx) return;
    setIsFading(true);
    window.setTimeout(() => {
      setClipIdx(idx);
      setIsFading(false);
    }, 180);
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setBusyProvider('google');
    try {
      const result = await signInWithPopup(auth, googleProvider);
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
      await signInWithPopup(auth, appleProvider);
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
        const res = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        if (displayName.trim()) {
          await updateProfile(res.user, { displayName: displayName.trim() });
        }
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
      {/* LEFT PANEL (58% on landscape iPad): Authentic Brand + Rotating Live Tutorial Clips */}
      <div className="lg:w-[58%] flex flex-col justify-between p-6 sm:p-8 lg:p-10 lg:border-r border-[#dfd8cb]/90">
        {/* Official ExplainBoards Logo */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <img
              src="/explainboards-icon.png"
              alt="ExplainBoards"
              className="w-10 h-10 rounded-xl shadow-xs border border-[#dfd8cb]/80 bg-white object-contain"
            />
            <span className="text-2xl font-black tracking-tight leading-none">
              <span className="text-[#111827]">Explain</span>
              <span className="text-[#e11d48]">Boards</span>
            </span>
          </div>

          <button
            type="button"
            onClick={toggleMusic}
            className="h-9 px-3 rounded-lg bg-[#fdfbf7]/90 hover:bg-white border border-[#dfd8cb] text-[#1b2a4a] text-xs font-bold flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
            title={musicOn ? 'Σίγαση απαλής μουσικής' : 'Ενεργοποίηση απαλής μουσικής'}
          >
            {musicOn ? <Volume2 className="w-4 h-4 text-[#234978]" /> : <VolumeX className="w-4 h-4 text-[#64748b]" />}
            <span>{musicOn ? 'Μουσική ON' : 'Μουσική OFF'}</span>
          </button>
        </div>

        {/* Hero Headline + Rotating Silent Live Video Stage */}
        <div className="my-5 lg:my-auto space-y-4">
          <div className="space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#111827] leading-tight">
              Δώστε ζωή &amp; κίνηση στο μολύβι σας{' '}
              <span className="text-[#111827]">με το Explain</span>
              <span className="text-[#e11d48]">Boards</span>
            </h1>
            <p className="text-sm text-[#475569] leading-relaxed max-w-xl">
              Εξηγήστε πάνω στα boards σας φαινόμενα, έννοιες, χημικές αντιδράσεις &amp; διαγράμματα με διαδραστικές
              προσομοιώσεις που <strong className="text-[#1b2a4a]">«ζωντανεύουν» κατευθείαν από το μολύβι σας!</strong>
            </p>
          </div>

          {/* 16:9 Live Rotating Tutorial Showcase Card */}
          <div className="rounded-2xl bg-[#fdfbf7]/95 backdrop-blur-xl border border-[#dfd8cb] shadow-[0_20px_48px_-14px_rgba(27,42,74,0.16)] overflow-hidden">
            {/* Stage Header Strip */}
            <div className="px-3.5 py-2 bg-[#f7f5f0] border-b border-[#dfd8cb]/80 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="px-2 py-0.5 rounded-[5px] bg-[#e0f2fe] text-[#0369a1] text-[11px] font-bold shrink-0">
                  {activeClip.badge}
                </span>
                <span className="text-xs font-extrabold text-[#1b2a4a] truncate">{activeClip.title}</span>
                <span className="hidden sm:inline text-xs text-[#64748b] truncate">· {activeClip.subtitle}</span>
              </div>
              <span className="text-[11px] font-mono font-semibold text-[#64748b] shrink-0">
                {clipIdx + 1} / {SHOWCASE_CLIPS.length}
              </span>
            </div>

            {/* 16:9 Silent Interactive Animation Stage */}
            <div className="relative w-full aspect-video bg-[#fdfbf7] overflow-hidden">
              <iframe
                key={activeClip.id}
                src={previewUrl}
                title={activeClip.title}
                className={`w-full h-full border-0 pointer-events-none transition-opacity duration-300 ${
                  isFading ? 'opacity-0' : 'opacity-100'
                }`}
              />
            </div>

            {/* Interactive Clip Switcher Bar */}
            <div className="px-3 py-2 bg-[#f7f5f0]/90 border-t border-[#dfd8cb]/80 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                {(['diafora-dynamikou', 'kyklos-nerou', 'nomos-hooke'] as const).map((slug) => {
                  const isCurrent = activeClip.slug === slug;
                  const label =
                    slug === 'diafora-dynamikou'
                      ? 'Διαφορά Δυναμικού'
                      : slug === 'kyklos-nerou'
                      ? 'Κύκλος Νερού'
                      : 'Νόμος Hooke';
                  const firstIdx = SHOWCASE_CLIPS.findIndex((c) => c.slug === slug);
                  return (
                    <button
                      key={slug}
                      type="button"
                      onClick={() => handleSelectClip(firstIdx)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition cursor-pointer border ${
                        isCurrent
                          ? 'bg-[#234978] text-white border-[#234978]'
                          : 'bg-[#fdfbf7] text-[#475569] border-[#dfd8cb] hover:bg-white'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-1">
                {SHOWCASE_CLIPS.map((c, idx) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-label={c.title}
                    onClick={() => handleSelectClip(idx)}
                    className={`h-1.5 rounded-sm transition-all cursor-pointer ${
                      idx === clipIdx ? 'w-5 bg-[#234978]' : 'w-1.5 bg-[#cbd5e1] hover:bg-[#94a3b8]'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Feature Highlights */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold text-[#475569] pt-2">
          <span className="flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5 text-[#234978]" /> 120Hz Apple Pencil
          </span>
          <span className="flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5 text-[#234978]" /> Δουλεύει και Offline
          </span>
          <span className="flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5 text-[#234978]" /> Έξοδος HDMI 16:9
          </span>
          <span className="flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5 text-[#234978]" /> Live PDF Μαθητή
          </span>
        </div>
      </div>

      {/* RIGHT PANEL (42% on landscape iPad): Clean Native Sign-In & Guest Access */}
      <div className="lg:w-[42%] bg-[#f7f5f0]/95 backdrop-blur-xl flex flex-col justify-center p-6 sm:p-8 lg:p-10">
        <div className="w-full max-w-[380px] mx-auto space-y-5">
          <div>
            <h2 className="text-xl font-black text-[#1b2a4a] tracking-tight">
              Ξεκίνα σε 5 δευτερόλεπτα
            </h2>
            <p className="text-xs text-[#5b697c] mt-1 leading-relaxed">
              Συνδέσου για αυτόματο backup και άμεσο συγχρονισμό σημειώσεων μεταξύ iPad &amp; Mac.
            </p>
          </div>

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

            {authMode === 'register' && (
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Ονοματεπώνυμο"
                autoComplete="name"
                className="w-full h-10 rounded-lg bg-white border border-[#dfd8cb] px-3 text-sm text-[#1b2a4a] placeholder:text-[#94a3b8] focus:outline-none focus:border-[#234978]"
              />
            )}

            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@email.com"
              autoComplete="email"
              required
              className="w-full h-10 rounded-lg bg-white border border-[#dfd8cb] px-3 text-sm text-[#1b2a4a] placeholder:text-[#94a3b8] focus:outline-none focus:border-[#234978]"
            />

            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Κωδικός πρόσβασης"
              autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
              required
              className="w-full h-10 rounded-lg bg-white border border-[#dfd8cb] px-3 text-sm text-[#1b2a4a] placeholder:text-[#94a3b8] focus:outline-none focus:border-[#234978]"
            />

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
