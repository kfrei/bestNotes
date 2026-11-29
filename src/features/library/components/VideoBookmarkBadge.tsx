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
  className = 'absolute -top-[5px] left-4',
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
      {/* Back 3D curled flap tucked over & behind the top edge of the page */}
      <svg
        aria-hidden="true"
        viewBox="0 0 37 46"
        fill="none"
        className="pointer-events-none absolute inset-0 w-full h-full overflow-visible drop-shadow-[0_3px_5px_rgba(15,23,42,0.16)]"
      >
        <defs>
          <linearGradient id="bnBmBackFlap" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#94a3b8" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#64748b" stopOpacity="0.88" />
          </linearGradient>
        </defs>
        {/* Curved top-right folded-back flap */}
        <path
          d="M27.5 1.2 H31.2 C34.1 1.2 35.8 3.1 35.8 6.0 V9.4 H27.5 Z"
          fill="url(#bnBmBackFlap)"
          stroke="rgba(100,116,139,0.55)"
          strokeWidth="0.9"
        />
      </svg>

      {/* Main Frosted Grey Liquid Glass Ribbon Body with 3D rounded top curl & V-notch */}
      <span
        style={{
          clipPath:
            'path("M 0.5 6.5 C 0.5 2.5 2.8 0.8 6.5 0.8 L 31.2 0.8 C 28.9 0.8 27.8 2.6 27.8 5.8 L 27.8 44.5 L 14.15 35.4 L 0.5 44.5 Z")',
          background:
            'linear-gradient(180deg, rgba(255,255,255,0.88) 0%, rgba(226,232,240,0.86) 16%, rgba(212,220,231,0.82) 100%)',
        }}
        className="relative flex items-start justify-center pt-[13px] w-[32px] h-[46px] backdrop-blur-[3.5px] transition-all duration-200 group-hover/bm:brightness-[1.03]"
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
            d="M2 5.2 C2.8 2.6 4.8 1.6 7.5 1.6 H28.8"
            stroke="rgba(255,255,255,0.92)"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          {/* Subtle shadow crease right where the ribbon crosses the top page edge */}
          <line
            x1="1"
            y1="6.4"
            x2="27.2"
            y2="6.4"
            stroke="rgba(148,163,184,0.28)"
            strokeWidth="1"
          />
          {/* Crisp glass border around the full ribbon silhouette */}
          <path
            d="M0.9 6.5 C0.9 2.7 3.1 1.2 6.6 1.2 H30.8 C28.7 1.3 27.4 3.0 27.4 5.9 V43.8 L14.15 35.0 L0.9 43.8 Z"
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
