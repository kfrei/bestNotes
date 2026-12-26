import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export interface WaveDiagramPromptData {
  info: {
    depName: string;
    depSymbol: string;
  };
  displayEq: string;
}

export interface WaveDiagramChoiceModalProps {
  waveDiagramPrompt: WaveDiagramPromptData | null;
  onConfirm: (mode: 'snapshot-x' | 'oscillation-t' | 'both') => void;
  onClose: () => void;
}

export const WaveDiagramChoiceModal: React.FC<WaveDiagramChoiceModalProps> = ({
  waveDiagramPrompt,
  onConfirm,
  onClose,
}) => {
  const [entered, setEntered] = useState(false);
  const [settled, setSettled] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!waveDiagramPrompt) {
      setEntered(false);
      setSettled(false);
      return;
    }
    setEntered(false);
    setSettled(false);
    let settleTimer: number | null = null;
    const rafId = window.requestAnimationFrame(() => {
      setEntered(true);
      settleTimer = window.setTimeout(() => setSettled(true), 280);
    });
    const onOutside = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (!target || panelRef.current?.contains(target)) return;
      onClose();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('pointerdown', onOutside, true);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      window.removeEventListener('pointerdown', onOutside, true);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [waveDiagramPrompt, onClose]);

  if (!waveDiagramPrompt || typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={panelRef}
      data-ui-panel="true"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      style={{
        top: '50%',
        left: '50%',
        backdropFilter: 'blur(24px) saturate(190%)',
        WebkitBackdropFilter: 'blur(24px) saturate(190%)',
        opacity: entered ? 1 : 0,
        transform: settled
          ? 'translate3d(-50%, -50%, 0)'
          : entered
            ? 'translate3d(-50%, -50%, 0) scale(1)'
            : 'translate3d(-50%, -52%, 0) scale(0.95)',
        transition: settled
          ? undefined
          : 'opacity 190ms cubic-bezier(0.22, 1, 0.36, 1), transform 250ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
      className="fixed z-[1050] w-[min(448px,calc(100vw-24px))] rounded-2xl ipados-liquid-glass bg-[#fdfbf7]/36 border border-white/85 shadow-[0_24px_60px_-12px_rgba(27,42,74,0.24),0_6px_18px_-4px_rgba(27,42,74,0.08),inset_0_1px_1px_rgba(255,255,255,0.95)] ring-1 ring-black/5 p-5 flex flex-col gap-3.5 text-[#2c3e50]"
    >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 flex items-center justify-center text-lg">
              🌊
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Εξίσωση Κύματος Δύο Μεταβλητών (x, t)
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Μέγεθος:{' '}
                <span className="font-semibold text-red-600 dark:text-red-400">
                  {waveDiagramPrompt.info.depName} ({waveDiagramPrompt.info.depSymbol})
                </span>{' '}
                • Ποιο διάγραμμα θέλετε να σχεδιαστεί;
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-500 flex items-center justify-center text-xs font-bold cursor-pointer"
            title="Κλείσιμο"
          >
            ✕
          </button>
        </div>

        <div className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 text-xs font-mono text-slate-700 dark:text-slate-200 truncate">
          {waveDiagramPrompt.displayEq}
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            onClick={() => onConfirm('snapshot-x')}
            className="w-full text-left p-3.5 rounded-xl border-2 border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 hover:bg-blue-100/80 dark:hover:bg-blue-900/50 transition-all cursor-pointer flex items-start gap-3"
          >
            <span className="text-xl leading-none mt-0.5">📸</span>
            <div className="flex-1">
              <div className="text-xs font-bold text-blue-900 dark:text-blue-200">
                Στιγμιότυπο Κύματος {waveDiagramPrompt.info.depSymbol} = f(x) με t = σταθ.
              </div>
              <div className="text-[11px] text-blue-700/90 dark:text-blue-300/80 mt-0.5 leading-snug">
                Γραφική παράσταση {waveDiagramPrompt.info.depSymbol}(x) τη χρονική στιγμή t₁ σε
                συνάρτηση με τη θέση x (μέτωπο κύματος x₁ = u·t₁, ακίνητα σημεία για x &gt; x₁).
              </div>
            </div>
          </button>

          <button
            onClick={() => onConfirm('oscillation-t')}
            className="w-full text-left p-3.5 rounded-xl border-2 border-red-200 dark:border-red-800 bg-red-50/70 dark:bg-red-950/40 hover:bg-red-100/80 dark:hover:bg-red-900/50 transition-all cursor-pointer flex items-start gap-3"
          >
            <span className="text-xl leading-none mt-0.5">⏱️</span>
            <div className="flex-1">
              <div className="text-xs font-bold text-red-900 dark:text-red-200">
                Διάγραμμα Ταλάντωσης Σημείου {waveDiagramPrompt.info.depSymbol} = f(t) με x = σταθ.
              </div>
              <div className="text-[11px] text-red-700/90 dark:text-red-300/80 mt-0.5 leading-snug">
                Γραφική παράσταση {waveDiagramPrompt.info.depSymbol}(t) για συγκεκριμένο σημείο x₁:
                παραμένει ακίνητο (0) από t = 0 έως t_αφ = x/u και εκτελεί Α.Α.Τ. για t ≥ t_αφ!
              </div>
            </div>
          </button>

          <button
            onClick={() => onConfirm('both')}
            className="w-full text-left p-3 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/30 hover:bg-emerald-100/70 dark:hover:bg-emerald-900/40 transition-all cursor-pointer flex items-center gap-3"
          >
            <span className="text-lg leading-none">📊</span>
            <div className="flex-1">
              <div className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                Και τα δύο Διαγράμματα ({waveDiagramPrompt.info.depSymbol} = f(x) &amp;{' '}
                {waveDiagramPrompt.info.depSymbol} = f(t))
              </div>
              <div className="text-[11px] text-emerald-700/90 dark:text-emerald-300/80">
                Σχεδιάζει το στιγμιότυπο κύματος και από κάτω το διάγραμμα ταλάντωσης (από t_αφ =
                x/u).
              </div>
            </div>
          </button>
        </div>

        <button
          onClick={onClose}
          className="w-full py-2 rounded-xl bg-white/75 hover:bg-white text-xs font-semibold text-slate-600 border border-[#dfd8cb] cursor-pointer"
        >
          Ακύρωση
        </button>
      </div>,
    document.body
  );
};
