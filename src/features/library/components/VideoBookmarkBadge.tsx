import React from 'react';
import { Play } from 'lucide-react';
import type { TutorialVideoEntry } from '../../tutorials/tutorialVideosCatalog';

export interface VideoBookmarkBadgeProps {
  video: TutorialVideoEntry;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  className?: string;
}

/**
 * 3D folded-top frosted grey Liquid Glass bookmark ribbon badge that wraps
 * slightly above the top edge of the notebook card (`-top-[5px]`), matching the
 * frosted grey bottom ribbon with a crisp blue Play triangle directly on glass.
 */
export const VideoBookmarkBadge: React.FC<VideoBookmarkBadgeProps> = ({
  video,
  onClick,
  className = 'absolute -top-[6px] left-4',
}) => {
  return (
    <button
      type="button"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={onClick}
      title={`Βίντεο Οδηγός (${video.durationLabel}): «${video.title}»`}
      aria-label={`Αναπαραγωγή βίντεο οδηγού: ${video.shortTitle}`}
      className={`${className} z-30 pointer-events-auto group/bm w-[37px] h-[46px] cursor-pointer focus:outline-none transition-transform duration-200 group-hover:-translate-y-1 hover:scale-[1.04]`}
    >
      {/* Back 3D curled flap tucked flush behind the top edge of the notebook (y = 6) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 37 46"
        fill="none"
        className="pointer-events-none absolute inset-0 w-full h-full overflow-visible drop-shadow-[0_2px_4px_rgba(15,23,42,0.14)]"
      >
        <defs>
          <linearGradient id="bnBmBackFlap" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#94a3b8" stopOpacity="0.96" />
            <stop offset="100%" stopColor="#64748b" stopOpacity="0.94" />
          </linearGradient>
        </defs>
        {/* Curved top-right folded-back flap ending cleanly at the notebook top edge */}
        <path
          d="M27.4 0.8 H31.2 C34.1 0.8 35.8 2.5 35.8 5.1 V5.95 H27.4 Z"
          fill="url(#bnBmBackFlap)"
          stroke="rgba(100,116,139,0.6)"
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
      </svg>

      {/* Main Frosted Grey Liquid Glass Ribbon Body with 3D rounded top curl & V-notch */}
      <span
        style={{
          clipPath:
            'path("M 0.5 6.4 C 0.5 2.4 2.8 0.8 6.5 0.8 L 31.2 0.8 C 28.9 0.8 27.8 2.5 27.8 5.6 L 27.8 44.5 L 14.15 35.4 L 0.5 44.5 Z")',
          background:
            'linear-gradient(180deg, rgba(248,250,252,0.99) 0%, rgba(232,238,245,0.98) 18%, rgba(220,228,238,0.94) 48%, rgba(212,220,231,0.90) 100%)',
        }}
        className="relative flex items-start justify-center pt-[14px] w-[32px] h-[46px] backdrop-blur-[4px] transition-all duration-200 group-hover/bm:brightness-[1.03]"
      >
        {/* Soft 3D cylindrical top-fold highlight + crisp glass edge outline */}
        <svg
          aria-hidden="true"
          viewBox="0 0 32 46"
          fill="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
        >
          {/* Top 3D fold ridge specular glint */}
          <path
            d="M2.2 5.0 C3.0 2.5 4.9 1.6 7.5 1.6 H28.6"
            stroke="rgba(255,255,255,0.95)"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          {/* Crisp glass border around the full ribbon silhouette */}
          <path
            d="M0.9 6.4 C0.9 2.6 3.1 1.2 6.6 1.2 H30.8 C28.7 1.3 27.4 2.9 27.4 5.7 V43.8 L 14.15 35.0 L 0.9 43.8 Z"
            stroke="rgba(148,163,184,0.68)"
            strokeWidth="1"
            strokeLinejoin="round"
          />
        </svg>

        {/* Blue Play Triangle directly on the grey glass bookmark (no white background) */}
        <Play className="relative z-10 w-3.5 h-3.5 fill-current text-[#0284c7] group-hover/bm:text-[#234978] group-hover/bm:scale-115 transition-all duration-200 -translate-x-[1px] drop-shadow-[0_1px_1.5px_rgba(255,255,255,0.85)]" />
      </span>
    </button>
  );
};

export default VideoBookmarkBadge;
