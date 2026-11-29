import React from 'react';
import { Play } from 'lucide-react';
import type { TutorialVideoEntry } from '../../tutorials/tutorialVideosCatalog';

export interface VideoBookmarkBadgeProps {
  video: TutorialVideoEntry;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  className?: string;
}

/**
 * Top-left frosted grey Liquid Glass bookmark ribbon badge matching the card's
 * bottom frosted ribbon (`bg-slate-200/75 backdrop-blur-[2px]`), displaying the
 * blue Play triangle directly on the glass ribbon (no white backdrop).
 */
export const VideoBookmarkBadge: React.FC<VideoBookmarkBadgeProps> = ({
  video,
  onClick,
  className = 'absolute top-0 left-3.5',
}) => {
  return (
    <button
      type="button"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={onClick}
      title={`Βίντεο Οδηγός (${video.durationLabel}): «${video.title}»`}
      aria-label={`Αναπαραγωγή βίντεο οδηγού: ${video.shortTitle}`}
      className={`${className} z-20 pointer-events-auto group/bm w-[34px] h-[42px] cursor-pointer focus:outline-none transition-transform duration-200 hover:translate-y-0.5`}
    >
      {/* Subtle 3D top-right folded curl tab (matching reference bookmark silhouette) */}
      <span
        aria-hidden="true"
        className="absolute top-0 right-0 w-[6px] h-[7px] rounded-tr-[5px] bg-slate-400/55 border-t border-r border-slate-400/60"
      />

      {/* Frosted Grey Liquid Glass Ribbon Body with classic V-notch */}
      <span
        style={{
          clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 78%, 0 100%)',
        }}
        className="relative flex items-start justify-center pt-[9px] w-[29px] h-[42px] bg-slate-200/80 group-hover/bm:bg-slate-200/92 backdrop-blur-[3px] shadow-[0_4px_12px_rgba(15,23,42,0.14),inset_0_1px_0_rgba(255,255,255,0.75)] transition-colors"
      >
        {/* Crisp translucent glass edge outline SVG matching the exact V-notch */}
        <svg
          aria-hidden="true"
          viewBox="0 0 29 42"
          fill="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
        >
          <path
            d="M0.5 0.5 H28.5 V41.2 L14.5 32.6 L0.5 41.2 Z"
            stroke="rgba(148,163,184,0.68)"
            strokeWidth="1"
          />
        </svg>

        {/* Blue Play Triangle directly on the grey glass bookmark (no white background) */}
        <Play className="relative z-10 w-3.5 h-3.5 fill-current text-[#0284c7] group-hover/bm:text-[#234978] group-hover/bm:scale-115 transition-all duration-200 translate-x-[0.5px] drop-shadow-[0_1px_1px_rgba(255,255,255,0.75)]" />
      </span>
    </button>
  );
};

export default VideoBookmarkBadge;
