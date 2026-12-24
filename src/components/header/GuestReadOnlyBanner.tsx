import React from 'react';
import { Eye, Lock, LogIn } from 'lucide-react';

export interface GuestReadOnlyBannerProps {
  onOpenSignIn: () => void;
}

/**
 * Compact top bar shown whenever an unauthenticated Guest browses the app
 * (outside Student Live PDF), clarifying that Guest mode is strictly view-only
 * (tutorial videos, Ideas folder & live simulations — zero edits or saves).
 */
export const GuestReadOnlyBanner: React.FC<GuestReadOnlyBannerProps> = ({
  onOpenSignIn,
}) => {
  return (
    <div
      data-ui-panel="true"
      className="relative z-[100025] w-full shrink-0 bg-[#1b2a4a] text-white border-b border-sky-300/30 shadow-[0_6px_18px_-8px_rgba(15,23,42,0.42)] px-3 sm:px-5 py-1.5 flex items-center justify-between gap-2 flex-wrap"
    >
      <div className="flex items-center gap-2 min-w-0">
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[5px] bg-sky-400/20 border border-sky-300/45 text-sky-200 text-[10.5px] font-black tracking-wider shrink-0">
          <Eye className="w-3.5 h-3.5" />
          <span>ΕΠΙΣΚΕΠΤΗΣ</span>
        </span>
        <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-white/90 truncate">
          <Lock className="w-3 h-3 text-sky-300 shrink-0" />
          <span className="truncate">
            Ελεύθερη Δοκιμή (γραφή, εργαλεία &amp; προσομοιώσεις) — χωρίς AI &amp; χωρίς αποθήκευση
          </span>
        </span>
      </div>

      <button
        type="button"
        onClick={onOpenSignIn}
        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#fdfbf7] hover:bg-white text-[#1b2a4a] border border-white/90 text-[11px] font-extrabold shadow-xs transition cursor-pointer shrink-0"
      >
        <LogIn className="w-3.5 h-3.5" />
        <span>Σύνδεση</span>
      </button>
    </div>
  );
};
