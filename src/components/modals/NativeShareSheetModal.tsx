import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Share2 } from 'lucide-react';

export interface PendingShareFile {
  file: File;
  title: string;
}

export interface NativeShareSheetModalProps {
  pendingShareFile: PendingShareFile | null;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const NativeShareSheetModal: React.FC<NativeShareSheetModalProps> = ({
  pendingShareFile,
  onClose,
  onToast,
}) => {
  const [entered, setEntered] = useState(false);
  const [settled, setSettled] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!pendingShareFile) {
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
  }, [pendingShareFile, onClose]);

  if (!pendingShareFile || typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={panelRef}
      data-ui-panel="true"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      style={{
        top: 62,
        right: 16,
        backdropFilter: 'blur(24px) saturate(190%)',
        WebkitBackdropFilter: 'blur(24px) saturate(190%)',
        opacity: entered ? 1 : 0,
        transformOrigin: 'top right',
        transform: settled
          ? undefined
          : entered
            ? 'translate3d(0, 0, 0) scale(1)'
            : 'translate3d(0, -8px, 0) scale(0.95)',
        transition: settled
          ? undefined
          : 'opacity 190ms cubic-bezier(0.22, 1, 0.36, 1), transform 250ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
      className="fixed z-[100040] rounded-2xl ipados-liquid-glass bg-[#fdfbf7]/36 text-[#2c3e50] border border-white/85 p-5 w-[min(360px,calc(100vw-24px))] shadow-[0_22px_54px_-12px_rgba(27,42,74,0.24),0_6px_18px_-4px_rgba(27,42,74,0.08),inset_0_1px_1px_rgba(255,255,255,0.95)] ring-1 ring-black/5 space-y-4 text-center"
    >
        <div className="w-12 h-12 mx-auto rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center text-[#234978]">
          <Share2 className="w-6 h-6" />
        </div>
        <div>
          <h3 className="text-base font-bold text-[#1b2a4a]">
            Το PDF «{pendingShareFile.title}.pdf» είναι έτοιμο!
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Πάτησε παρακάτω για να ανοίξει το παράθυρο κοινοποίησης του iPadOS (AirDrop, Viber, Messenger, Goodnotes, Mail, Αρχεία).
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <button
            onClick={async () => {
              const ready = pendingShareFile;
              onClose();
              try {
                await navigator.share({
                  files: [ready.file],
                });
                onToast(`✅ Κοινοποιήθηκε το «${ready.file.name}»!`);
              } catch (err: any) {
                if (err?.name !== 'AbortError') {
                  const url = URL.createObjectURL(ready.file);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = ready.file.name;
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
                }
              }
            }}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#234978] hover:bg-blue-600 text-white text-sm font-bold shadow-md cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            <span>Άνοιγμα iPadOS Share ({pendingShareFile.title}.pdf)</span>
          </button>
          <button
            onClick={onClose}
            className="w-full py-2 rounded-xl bg-white/75 hover:bg-white text-xs font-semibold text-slate-600 border border-[#dfd8cb] cursor-pointer"
          >
            Ακύρωση
          </button>
        </div>
      </div>,
    document.body
  );
};
