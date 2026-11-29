import React from 'react';
import { Play, X } from 'lucide-react';
import type { TutorialVideoEntry } from '../../features/tutorials/tutorialVideosCatalog';

export interface ShowcaseTutorialFloatingPillProps {
  video: TutorialVideoEntry | null;
  isShowcaseNote: boolean;
  dismissed: boolean;
  onOpenVideo: (video: TutorialVideoEntry) => void;
  onDismiss: () => void;
}

/**
 * Non-intrusive Warm Liquid Glass floating pill shown in the top-left of the Editor
 * workspace (directly below the "Pencil Only" button) when opening one of the 3
 * video-guided notebooks, with a lively pure-CSS spring & pulse hover animation (0 RAF idle).
 */
export const ShowcaseTutorialFloatingPill: React.FC<ShowcaseTutorialFloatingPillProps> = ({
  video,
  isShowcaseNote,
  dismissed,
  onOpenVideo,
  onDismiss,
}) => {
  if (!video || dismissed) return null;

  return (
    <div
      data-ui-panel="true"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className="bn-vid-pill absolute top-2.5 left-4 z-30 max-w-[calc(100vw-2rem)] flex items-center gap-1.5 pl-1.5 pr-1 py-1 rounded-2xl ipados-liquid-glass bg-[#fdfbf7]/95 backdrop-blur-2xl border border-white/90 shadow-[0_12px_30px_-6px_rgba(15,23,42,0.18),inset_0_1px_1px_rgba(255,255,255,0.95)] ring-1 ring-black/5 text-[#1b2a4a] select-none transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:-translate-y-1 hover:translate-x-1 hover:scale-[1.055] hover:bg-[#fffdf9] hover:border-[#234978]/35 hover:shadow-[0_20px_42px_-8px_rgba(35,73,120,0.34),0_0_0_2px_rgba(56,189,248,0.28)] active:scale-[0.98]"
    >
      <style>{`
        @keyframes bnVidBadgePop {
          0%, 100% { transform: scale(1) rotate(0deg); }
          35% { transform: scale(1.16) rotate(-5deg); }
          70% { transform: scale(1.10) rotate(3deg); }
        }
        @keyframes bnVidArrowDrive {
          0%, 100% { transform: translateX(0.5px) scale(1); }
          45% { transform: translateX(3px) scale(1.22); }
        }
        @keyframes bnVidRippleRing {
          0% { transform: scale(0.92); opacity: 0.75; }
          100% { transform: scale(1.55); opacity: 0; }
        }
        .bn-vid-pill:hover .bn-vid-badge {
          background-color: #234978;
          animation: bnVidBadgePop 0.75s cubic-bezier(0.34, 1.56, 0.64, 1) infinite;
        }
        .bn-vid-pill:hover .bn-vid-arrow {
          animation: bnVidArrowDrive 0.75s ease-in-out infinite;
        }
        .bn-vid-pill:hover .bn-vid-ring {
          animation: bnVidRippleRing 1.05s cubic-bezier(0.16, 1, 0.3, 1) infinite;
        }
      `}</style>

      <button
        type="button"
        onClick={() => onOpenVideo(video)}
        className="flex items-center gap-2.5 pr-1.5 py-0.5 rounded-xl cursor-pointer text-left group"
        title={`Παρακολούθησε σε 60fps βίντεο πώς δημιουργήθηκε η σημείωση (${video.title})`}
      >
        <span className="relative w-8 h-8 flex items-center justify-center shrink-0">
          <span className="bn-vid-ring pointer-events-none absolute inset-0 rounded-xl border-2 border-sky-400 opacity-0" />
          <span className="bn-vid-badge relative w-8 h-8 rounded-xl bg-[#1b2a4a] text-white flex items-center justify-center shadow-xs transition-colors duration-200">
            <Play className="bn-vid-arrow w-3.5 h-3.5 fill-current text-sky-300 translate-x-[0.5px]" />
          </span>
        </span>
        <span className="flex flex-col leading-tight">
          <span className="text-[11.5px] font-extrabold text-[#1b2a4a] group-hover:text-[#0f172a] transition-colors">
            {isShowcaseNote ? 'Πώς φτιάχτηκε αυτή η σημείωση' : `Βίντεο: ${video.shortTitle}`}
          </span>
          <span className="text-[10px] font-semibold text-[#234978] group-hover:text-[#0284c7] transition-colors">
            Βήμα-προς-βήμα οδηγός • {video.durationLabel}
          </span>
        </span>
      </button>

      <button
        type="button"
        onClick={onDismiss}
        title="Απόκρυψη ένδειξης (παραμένει διαθέσιμο πάνω δεξιά στο κουμπί «Βίντεο»)"
        className="p-1 rounded-lg hover:bg-[#efebe3] text-slate-400 hover:text-[#1b2a4a] transition cursor-pointer shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};

export default ShowcaseTutorialFloatingPill;
