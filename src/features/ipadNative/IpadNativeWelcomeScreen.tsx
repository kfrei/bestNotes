import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react';
import {
  INTRO_HYPE_SLIDES,
  createWelcomeMusicController,
} from './welcomeIntroReelAndMusic';
import { useI18n } from '../../i18n/I18nContext';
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
    startSec: 10,
    durationMs: 76500,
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

export const IpadNativeWelcomeScreen: React.FC<IpadNativeWelcomeScreenProps> = ({
  onEnterApp,
  onGoogleLoginSuccess,
}) => {
  const { locale } = useI18n();
  const [stagePhase, setStagePhase] = useState<'intro' | 'video' | 'result'>('intro');
  const [introIdx, setIntroIdx] = useState(0);
  const [clipIdx, setClipIdx] = useState(0);
  const [isFading, setIsFading] = useState(false);
  const [musicOn, setMusicOn] = useState(false);

  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busyProvider, setBusyProvider] = useState<'google' | 'apple' | 'email' | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const musicCtrlRef = useRef<ReturnType<typeof createWelcomeMusicController> | null>(null);
  const userMutedRef = useRef(false);
  const activeIntroSlide = INTRO_HYPE_SLIDES[introIdx];
  const activeClip = SHOWCASE_CLIPS[clipIdx];

  // Preload all 30s hype intro close-up images immediately so rapid beat cuts are 100% instant
  useEffect(() => {
    const seen = new Set<string>();
    INTRO_HYPE_SLIDES.forEach((s) => {
      if (seen.has(s.src)) return;
      seen.add(s.src);
      const img = new Image();
      img.decoding = 'async';
      img.src = s.src;
    });
  }, []);

  // 1) 30s rapid-fire close-up hype montage -> 2) Full videos -> 3) 3.8s result zoom-in -> next video
  useEffect(() => {
    if (stagePhase === 'intro') {
      const dur = activeIntroSlide.durationMs;
      const isLastIntro = introIdx >= INTRO_HYPE_SLIDES.length - 1;
      const fadeTimer = isLastIntro
        ? window.setTimeout(() => setIsFading(true), Math.max(250, dur - 280))
        : null;
      const nextTimer = window.setTimeout(() => {
        if (isLastIntro) {
          setStagePhase('video');
          setClipIdx(0);
          setIsFading(false);
          musicCtrlRef.current?.setMode('cheerful');
        } else {
          setIntroIdx((prev) => prev + 1);
        }
      }, dur);
      return () => {
        if (fadeTimer !== null) window.clearTimeout(fadeTimer);
        window.clearTimeout(nextTimer);
      };
    }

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
  }, [stagePhase, introIdx, clipIdx, activeIntroSlide.durationMs, activeClip.durationMs]);

  // Dual-mode WebAudio soundtrack: 128 BPM hype beat during 30s intro -> 112 BPM cheerful kalimba for tutorials
  useEffect(() => {
    const ctrl = createWelcomeMusicController();
    musicCtrlRef.current = ctrl;
    void ctrl.start('hype').then((ok) => {
      if (ok) setMusicOn(true);
    });
    return () => {
      ctrl.destroy();
      musicCtrlRef.current = null;
    };
  }, []);

  const ensureAmbientOnFirstGesture = useCallback(() => {
    if (musicOn || userMutedRef.current) return;
    const desiredMode = stagePhase === 'intro' ? 'hype' : 'cheerful';
    void musicCtrlRef.current?.start(desiredMode).then((ok) => {
      if (ok) setMusicOn(true);
    });
  }, [musicOn, stagePhase]);

  const handleToggleMusic = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      if (musicOn) {
        userMutedRef.current = true;
        musicCtrlRef.current?.stop();
        setMusicOn(false);
      } else {
        userMutedRef.current = false;
        const desiredMode = stagePhase === 'intro' ? 'hype' : 'cheerful';
        void musicCtrlRef.current?.start(desiredMode).then((ok) => {
          setMusicOn(ok);
        });
      }
    },
    [musicOn, stagePhase]
  );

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

  const resolvedClipSlug =
    locale === 'el'
      ? activeClip.slug
      : activeClip.slug === 'kyklos-nerou'
      ? 'water-cycle-en'
      : activeClip.slug === 'nomos-hooke'
      ? 'hookes-law-en'
      : 'potential-difference-en';
  const previewUrl = `/tutorial-videos/${resolvedClipSlug}/player.html?preview=1&start=${activeClip.startSec}&v=2`;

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
          <div className="flex items-center gap-2.5">
            <span className="hidden sm:inline text-sm font-bold text-[#475569] tracking-tight">
              Δώστε ζωή &amp; κίνηση στο μολύβι σας
            </span>
            <button
              type="button"
              onClick={handleToggleMusic}
              onPointerDown={(e) => e.stopPropagation()}
              aria-label={musicOn ? 'Σίγαση μουσικής' : 'Ενεργοποίηση μουσικής'}
              title={musicOn ? 'Ήχος: ON (κλικ για σίγαση)' : 'Ήχος: OFF (κλικ για ενεργοποίηση)'}
              className={`h-8 w-8 rounded-lg border flex items-center justify-center transition cursor-pointer shadow-2xs ${
                musicOn
                  ? 'bg-[#fdfbf7]/90 border-[#dfd8cb] text-[#1b2a4a] hover:bg-white'
                  : 'bg-[#f1ede4]/85 border-[#dfd8cb]/80 text-[#94a3b8] hover:text-[#475569] hover:bg-white'
              }`}
            >
              {musicOn ? (
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                </svg>
              ) : (
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <line x1="22" y1="9" x2="16" y2="15" />
                  <line x1="16" y1="9" x2="22" y2="15" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {/* Full-Size Edge-to-Edge Live Animation Stage (Seamless beige grid, zero border, zero chrome) */}
        <div className="flex-1 min-h-[320px] bg-transparent overflow-hidden relative flex items-center justify-center">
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
            @keyframes ebHypeCrashCenter {
              0% { transform: scale(1.0) translate3d(0, 0, 0); opacity: 0.86; }
              14% { opacity: 1; }
              100% { transform: scale(1.05) translate3d(0, -1.0%, 0); opacity: 1; }
            }
            @keyframes ebHypePunchLeft {
              0% { transform: scale(1.01) translate3d(0.6%, 0.4%, 0); opacity: 0.86; }
              14% { opacity: 1; }
              100% { transform: scale(1.055) translate3d(-0.6%, -0.4%, 0); opacity: 1; }
            }
            @keyframes ebHypePunchRight {
              0% { transform: scale(1.01) translate3d(-0.6%, -0.4%, 0); opacity: 0.86; }
              14% { opacity: 1; }
              100% { transform: scale(1.055) translate3d(0.6%, 0.4%, 0); opacity: 1; }
            }
            @keyframes ebHypeSweepUp {
              0% { transform: scale(1.0) translate3d(0, 1.8%, 0); opacity: 0.86; }
              14% { opacity: 1; }
              100% { transform: scale(1.05) translate3d(0, -1.6%, 0); opacity: 1; }
            }
            @keyframes ebHypeSweepDown {
              0% { transform: scale(1.0) translate3d(0, -1.6%, 0); opacity: 0.86; }
              14% { opacity: 1; }
              100% { transform: scale(1.05) translate3d(0, 1.8%, 0); opacity: 1; }
            }
            .eb-hype-zoom-crash-center { animation: ebHypeCrashCenter var(--eb-hype-dur, 900ms) cubic-bezier(0.2, 0.85, 0.35, 1) forwards; will-change: transform, opacity; }
            .eb-hype-zoom-punch-left   { animation: ebHypePunchLeft   var(--eb-hype-dur, 900ms) cubic-bezier(0.2, 0.85, 0.35, 1) forwards; will-change: transform, opacity; }
            .eb-hype-zoom-punch-right  { animation: ebHypePunchRight  var(--eb-hype-dur, 900ms) cubic-bezier(0.2, 0.85, 0.35, 1) forwards; will-change: transform, opacity; }
            .eb-hype-zoom-sweep-up     { animation: ebHypeSweepUp     var(--eb-hype-dur, 900ms) cubic-bezier(0.2, 0.85, 0.35, 1) forwards; will-change: transform, opacity; }
            .eb-hype-zoom-sweep-down   { animation: ebHypeSweepDown   var(--eb-hype-dur, 900ms) cubic-bezier(0.2, 0.85, 0.35, 1) forwards; will-change: transform, opacity; }
          `}</style>
          {stagePhase === 'intro' ? (
            <div
              key={activeIntroSlide.id}
              className={`w-full h-full overflow-hidden rounded-xl bg-transparent flex items-center justify-center transition-opacity duration-300 ${
                isFading ? 'opacity-0' : 'opacity-100'
              }`}
            >
              <img
                src={activeIntroSlide.src}
                alt={activeIntroSlide.alt}
                style={
                  {
                    objectPosition: activeIntroSlide.focusPos || '50% 50%',
                    '--eb-hype-dur': `${activeIntroSlide.durationMs + 120}ms`,
                  } as React.CSSProperties
                }
                className={`w-full h-full object-cover select-none pointer-events-none eb-hype-${activeIntroSlide.motion}`}
              />
            </div>
          ) : stagePhase === 'video' ? (
            <iframe
              key={`${activeClip.id}-video`}
              src={previewUrl}
              title={activeClip.title}
              style={{ background: 'transparent' }}
              className={`w-full h-full border-0 bg-transparent pointer-events-none transition-opacity duration-300 ${
                isFading ? 'opacity-0' : 'opacity-100'
              }`}
            />
          ) : (
            <div
              key={`${activeClip.id}-result`}
              className={`w-full h-full overflow-hidden bg-transparent flex items-center justify-center transition-opacity duration-300 ${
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
