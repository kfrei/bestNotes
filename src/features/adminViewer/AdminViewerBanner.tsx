import React from 'react';
import { ArrowLeft, Eye, Lock, RefreshCw } from 'lucide-react';

export interface AdminViewerBannerProps {
  isLoading?: boolean;
  onExit: () => void;
  onRefresh?: () => void;
}

/**
 * Unmistakable top bar displayed across Library & Editor whenever the user is in
 * Read-Only Admin Viewer Mode so it is 100% clear they are viewing the Admin's workspace
 * completely isolated from their own files.
 */
export const AdminViewerBanner: React.FC<AdminViewerBannerProps> = ({
  isLoading = false,
  onExit,
  onRefresh,
}) => {
  return (
    <div
      data-ui-panel="true"
      className="relative z-[100025] w-full shrink-0 bg-[#1b2a4a] text-white border-b border-amber-300/35 shadow-[0_6px_18px_-8px_rgba(15,23,42,0.45)] px-3 sm:px-5 py-1.5 flex items-center justify-between gap-2 flex-wrap"
    >
      <div className="flex items-center gap-2 min-w-0">
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[5px] bg-amber-400/20 border border-amber-300/45 text-amber-200 text-[10.5px] font-black tracking-wider shrink-0">
          <Eye className="w-3.5 h-3.5" />
          <span>ADMIN VIEW</span>
        </span>
        <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-white/90 truncate">
          <Lock className="w-3 h-3 text-amber-300 shrink-0" />
          <span className="truncate">
            Μόνο Προβολή, Sim &amp; Live PDF — Χώρος Admin (μακριά από τα δικά σου αρχεία, 0 αλλαγές)
          </span>
        </span>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            title="Ανανέωση αρχείων Admin"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-[11px] font-bold text-white/95 transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Ανανέωση</span>
          </button>
        )}
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#fdfbf7] hover:bg-white text-[#1b2a4a] border border-white/90 text-[11px] font-extrabold shadow-xs transition cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Επιστροφή στα Δικά μου</span>
        </button>
      </div>
    </div>
  );
};
