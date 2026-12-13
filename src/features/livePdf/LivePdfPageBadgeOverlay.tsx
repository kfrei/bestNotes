import React from 'react';
import { Globe } from 'lucide-react';

export interface LivePdfPageBadgeOverlayProps {
  liveUrl: string;
  isWorksheet?: boolean;
  onClick: () => void;
}

/**
 * Compact 2-line soft-green Liquid Glass "Ζωντανή Προσομοίωση" / "Ζωντανό Φύλλο Εργασίας" button-tag
 * placed top-right on Page 1 of the original notebook whenever a Live PDF link is active.
 * Matches 1:1 the clickable PDF URI badge drawn onto exported `.pdf` files.
 */
export const LivePdfPageBadgeOverlay: React.FC<LivePdfPageBadgeOverlayProps> = ({
  liveUrl,
  isWorksheet = false,
  onClick,
}) => {
  const badgeLabel = isWorksheet ? 'Ζωντανό Φύλλο Εργασίας' : 'Ζωντανή Προσομοίωση';
  return (
    <button
      type="button"
      data-ui-panel="true"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      style={{
        position: 'absolute',
        top: 16,
        right: 18,
        zIndex: 65,
        background:
          'linear-gradient(180deg, rgba(236, 253, 245, 0.96) 0%, rgba(209, 250, 229, 0.93) 100%)',
        boxShadow:
          '0 3px 10px rgba(15, 23, 42, 0.11), 0 1px 0 rgba(255, 255, 255, 0.95) inset',
      }}
      className="group inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-emerald-300/95 hover:border-emerald-500/80 text-emerald-950 select-none cursor-pointer transition-transform hover:scale-[1.02] active:scale-[0.98]"
      title={`${badgeLabel} — Ενεργός σύνδεσμος Live PDF (${liveUrl})`}
    >
      <span className="w-6 h-6 rounded-md bg-emerald-600/12 border border-emerald-400/45 flex items-center justify-center shrink-0">
        <Globe className="w-3.5 h-3.5 text-emerald-600" />
      </span>
      <span className="flex flex-col items-start text-left leading-tight pr-1">
        <span className="text-[11px] font-extrabold text-emerald-900 tracking-tight">
          {badgeLabel}
        </span>
        <span className="text-[9.5px] font-semibold text-emerald-700/85">
          Πάτησε για εκκίνηση
        </span>
      </span>
      {/* Crisp white pointer hand touching the bottom-right corner */}
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="absolute -bottom-3 -right-1.5 drop-shadow-xs pointer-events-none transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
      >
        <path
          d="M9 11V4.5a1.5 1.5 0 0 1 3 0V10m0-1.5a1.5 1.5 0 0 1 3 0V11m0-1a1.5 1.5 0 0 1 3 0v1.5m0-0.5a1.5 1.5 0 0 1 3 0v3.5c0 4-2.5 6.5-6.5 6.5H12c-2.6 0-4.4-1.3-5.8-3.4l-2.3-3.5a1.4 1.4 0 0 1 2.2-1.7L9 13.5V11z"
          fill="#ffffff"
          stroke="#1b2a4a"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
};
