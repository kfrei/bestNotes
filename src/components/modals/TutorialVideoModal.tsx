import React, { useEffect, useState } from 'react';
import { Check, Film, Link2, Sparkles, X } from 'lucide-react';
import type { Notebook } from '../../types/note';
import {
  TUTORIAL_VIDEOS_CATALOG,
  TUTORIAL_VIDEO_NONE,
  getTutorialVideoById,
  resolveNotebookTutorialVideo,
  type TutorialVideoId,
} from '../../features/tutorials/tutorialVideosCatalog';

export interface TutorialVideoModalProps {
  isOpen: boolean;
  initialVideoId?: TutorialVideoId | null;
  targetNotebook?: Notebook | null;
  isAdminUser?: boolean;
  onAssignNotebookVideo?: (notebook: Notebook, nextVideoId: string | undefined) => void;
  onClose: () => void;
}

export const TutorialVideoModal: React.FC<TutorialVideoModalProps> = ({
  isOpen,
  initialVideoId,
  targetNotebook,
  isAdminUser = false,
  onAssignNotebookVideo,
  onClose,
}) => {
  const notebookMatchedVideo = resolveNotebookTutorialVideo(targetNotebook);
  const [selectedId, setSelectedId] = useState<TutorialVideoId>(
    initialVideoId || notebookMatchedVideo?.id || 'kyklos-nerou'
  );

  useEffect(() => {
    if (!isOpen) return;
    const preferred =
      (initialVideoId && getTutorialVideoById(initialVideoId)?.id) ||
      notebookMatchedVideo?.id ||
      'kyklos-nerou';
    setSelectedId(preferred);
  }, [isOpen, initialVideoId, notebookMatchedVideo?.id]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const activeEntry =
    TUTORIAL_VIDEOS_CATALOG.find((v) => v.id === selectedId) || TUTORIAL_VIDEOS_CATALOG[0];

  return (
    <div
      data-ui-panel="true"
      onClick={onClose}
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-[100040] flex items-center justify-center p-2.5 sm:p-5 bg-slate-900/50 backdrop-blur-sm select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[1060px] max-h-[95dvh] flex flex-col ipados-liquid-glass bg-[#fdfbf7]/96 backdrop-blur-2xl border border-white/90 rounded-3xl shadow-[0_28px_70px_-12px_rgba(15,23,42,0.34),inset_0_1px_1px_rgba(255,255,255,0.95)] ring-1 ring-black/5 overflow-hidden text-[#1b2a4a]"
      >
        {/* Top Header Bar */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-[#dfd8cb]/80 bg-[#fdfbf7]/90 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-[#1b2a4a] text-white flex items-center justify-center shadow-xs shrink-0">
              <Film className="w-4 h-4 text-sky-300" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-extrabold text-[#1b2a4a] truncate">
                  {activeEntry.title}
                </h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/90 text-emerald-800 text-[10.5px] font-bold shrink-0">
                  <Sparkles className="w-3 h-3 text-emerald-600" />
                  <span>Σταδιακή Φόρτωση ({activeEntry.sizeLabel} · 60fps)</span>
                </span>
              </div>
              <p className="text-[11.5px] text-slate-600 truncate mt-0.5">
                {activeEntry.description}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            title="Κλείσιμο Βίντεο (Esc)"
            className="p-2 rounded-2xl bg-[#efebe3] hover:bg-[#e3ddd1] text-[#1b2a4a] border border-[#dfd8cb] transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Video Switcher Strip (All 3 Guides Accessible in 1 Click) */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-6 py-2 bg-[#f5f1e8]/85 border-b border-[#dfd8cb]/70 overflow-x-auto shrink-0">
          <div className="flex items-center gap-1.5">
            {TUTORIAL_VIDEOS_CATALOG.map((video) => {
              const isSelected = video.id === activeEntry.id;
              const isMatchedToCurrentNote = notebookMatchedVideo?.id === video.id;
              return (
                <button
                  key={video.id}
                  type="button"
                  onClick={() => setSelectedId(video.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border transition cursor-pointer ${
                    isSelected
                      ? 'bg-[#1b2a4a] text-white border-[#1b2a4a] shadow-xs'
                      : 'bg-[#fdfbf7] hover:bg-[#efebe3] text-[#1b2a4a] border-[#dfd8cb]'
                  }`}
                >
                  <span>{video.shortTitle}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-md font-semibold ${
                      isSelected
                        ? 'bg-white/15 text-sky-200'
                        : 'bg-[#efebe3] text-slate-600'
                    }`}
                  >
                    {video.durationLabel}
                  </span>
                  {isMatchedToCurrentNote && (
                    <span
                      className={`text-[9.5px] px-1.5 py-0.2 rounded-md font-extrabold ${
                        isSelected
                          ? 'bg-amber-400/25 text-amber-200 border border-amber-300/40'
                          : 'bg-amber-100 text-amber-900 border border-amber-300/70'
                      }`}
                    >
                      Αυτή η Σημείωση
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Optional Admin 1-Click Assignment onto Active Notebook (including Σημειώσεις Showcase!) */}
          {isAdminUser && targetNotebook && onAssignNotebookVideo && (
            <div className="flex items-center gap-1.5 shrink-0 pl-2">
              <span className="text-[10.5px] font-bold text-slate-500 hidden md:inline">
                Σύνδεση με «{targetNotebook.title.slice(0, 22)}»:
              </span>
              {targetNotebook.tutorialVideoId === activeEntry.id ? (
                <button
                  type="button"
                  onClick={() => onAssignNotebookVideo(targetNotebook, TUTORIAL_VIDEO_NONE)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-100 hover:bg-rose-100 text-emerald-900 hover:text-rose-800 border border-emerald-300 hover:border-rose-300 text-[11px] font-bold transition cursor-pointer"
                  title="Αφαίρεση συνδεδεμένου βίντεο από αυτή τη σημείωση"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Συνδεδεμένο (Αφαίρεση)</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onAssignNotebookVideo(targetNotebook, activeEntry.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#efebe3] hover:bg-[#234978] text-[#1b2a4a] hover:text-white border border-[#dfd8cb] text-[11px] font-bold transition cursor-pointer"
                  title="Σύνδεσε αυτό το βίντεο με την ανοιχτή σημείωση ώστε να εμφανίζεται στους επισκέπτες"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>Σύνδεση στη Σημείωση</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Progressive Web Player Stage (Unmounts to 0 RAF on Close) */}
        <div className="flex-1 min-h-0 p-2 sm:p-3 bg-[#f5f3ee] overflow-y-auto flex items-center justify-center">
          <iframe
            key={activeEntry.id}
            src={activeEntry.playerUrl}
            title={activeEntry.title}
            allow="autoplay"
            className="w-full max-w-[980px] h-[68dvh] min-h-[460px] max-h-[780px] rounded-2xl border border-[#dfd8cb] bg-[#f5f3ee] shadow-xs"
          />
        </div>
      </div>
    </div>
  );
};

export default TutorialVideoModal;
