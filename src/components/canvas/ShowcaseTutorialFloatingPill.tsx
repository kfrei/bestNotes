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
 * workspace (directly below the "Pencil Only" button) when opening a Showcase /
 * video-linked notebook, allowing 1-tap playback of how the note was created.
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
      className="absolute top-2.5 left-4 z-30 max-w-[calc(100vw-2rem)] flex items-center gap-1.5 pl-1.5 pr-1 py-1 rounded-2xl ipados-liquid-glass bg-[#fdfbf7]/94 backdrop-blur-2xl border border-white/90 shadow-[0_12px_30px_-6px_rgba(15,23,42,0.18),inset_0_1px_1px_rgba(255,255,255,0.95)] ring-1 ring-black/5 text-[#1b2a4a] select-none"
    >
      <button
        type="button"
        onClick={() => onOpenVideo(video)}
        className="flex items-center gap-2.5 pr-1.5 py-0.5 rounded-xl hover:opacity-90 transition cursor-pointer text-left group"
        title={`Παρακολούθησε σε 60fps βίντεο πώς δημιουργήθηκε η σημείωση (${video.title})`}
      >
        <span className="w-8 h-8 rounded-xl bg-[#1b2a4a] group-hover:bg-[#234978] text-white flex items-center justify-center shadow-xs shrink-0 transition">
          <Play className="w-3.5 h-3.5 fill-current text-sky-300 translate-x-[0.5px]" />
        </span>
        <span className="flex flex-col leading-tight">
          <span className="text-[11.5px] font-extrabold text-[#1b2a4a]">
            {isShowcaseNote ? 'Πώς φτιάχτηκε αυτή η σημείωση' : `Βίντεο: ${video.shortTitle}`}
          </span>
          <span className="text-[10px] font-semibold text-[#234978]">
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
