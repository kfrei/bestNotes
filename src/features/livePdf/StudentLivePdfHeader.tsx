import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Film,
  Link2,
  Pause,
  Pencil,
  Play,
  RefreshCw,
  RotateCcw,
  Ruler,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { Notebook, NotePage } from '../../types/note';
import { resolveNotebookTutorialVideo } from '../tutorials/tutorialVideosCatalog';
import { isNotebookPublishedAsLivePdf } from './livePdfCloudService';

export interface StudentLivePdfHeaderProps {
  notebook: Notebook;
  activePage: NotePage;
  activePageIndex: number;
  totalPages: number;
  zoom: number;
  rulerVisible: boolean;
  anySimPlaying: boolean;
  /** True when an external student opened `?live=<slug>` (hides Teacher Preview capsule). */
  isExternalStudentViewer: boolean;
  isPublishingLink: boolean;
  onTogglePlayAll: () => void;
  onResetSandbox: () => void;
  onToggleRuler: () => void;
  onChangePage: (nextIdx: number) => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
  onZoomIn: () => void;
  onOpenTutorialVideo?: () => void;
  onPublishAndCopyLink: () => void;
  onUnpublishLivePdf?: () => void;
  onDownloadLiveHtml: () => void;
  onDownloadClassicPdf: () => void;
  onExitTeacherPreview: () => void;
}

export const StudentLivePdfHeader: React.FC<StudentLivePdfHeaderProps> = ({
  notebook,
  activePageIndex,
  totalPages,
  zoom,
  rulerVisible,
  anySimPlaying,
  isExternalStudentViewer,
  isPublishingLink,
  onTogglePlayAll,
  onResetSandbox,
  onToggleRuler,
  onChangePage,
  onZoomOut,
  onZoomReset,
  onZoomIn,
  onOpenTutorialVideo,
  onPublishAndCopyLink,
  onUnpublishLivePdf,
  onDownloadLiveHtml,
  onDownloadClassicPdf,
  onExitTeacherPreview,
}) => {
  const linkedVideo = resolveNotebookTutorialVideo(notebook);
  const isPublished = isNotebookPublishedAsLivePdf(notebook);

  return (
    <>
      {/* =====================================================================
          1. EXACT STUDENT TOP HEADER (Identical for Students & Teacher Preview)
         ===================================================================== */}
      <header
        data-sticky-app-nav="true"
        style={{ touchAction: 'manipulation', zIndex: 100003 }}
        className="bn-safe-top-header sticky top-0 w-full bg-[#1b2a4a] text-white border-b border-white/15 px-3 sm:px-4 py-2 flex items-center justify-between gap-2 shadow-sm shrink-0 overflow-x-auto"
      >
        {/* Left: ExplainBoards Brand + LIVE PDF Tag + Read-Only Title */}
        <div className="flex items-center gap-2.5 min-w-0 shrink">
          <img
            src="/explainboards-icon.png?v=1"
            alt="ExplainBoards"
            className="w-6 h-6 rounded-md object-cover shrink-0 border border-white/20"
          />
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[5px] bg-emerald-600 text-white text-[10px] font-extrabold tracking-wider uppercase shrink-0 shadow-2xs">
            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
            LIVE PDF
          </span>
          <h1 className="text-xs sm:text-sm font-bold text-white truncate max-w-[180px] sm:max-w-[340px]">
            {notebook.title || 'Διαδραστικό Φύλλο'}
          </h1>
          <span className="hidden xl:inline text-[11px] text-sky-200/85 font-medium truncate">
            • Πειραματίσου με ελατήρια, βαρίδια, διακόπτες &amp; όργανα μέτρησης
          </span>
        </div>

        {/* Right: Pure Student Interactive Controls (Zero Drawing/Destructive Tools!) */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Play / Pause All Simulations */}
          <button
            type="button"
            onClick={onTogglePlayAll}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
              anySimPlaying
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs'
                : 'bg-[#263961] hover:bg-[#31487a] text-sky-100 hover:text-white border border-white/15'
            }`}
            title="Εκκίνηση / Παύση όλων των προσομοιώσεων της σελίδας"
          >
            {anySimPlaying ? (
              <Pause className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Play className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{anySimPlaying ? 'Παύση' : 'Play'}</span>
          </button>

          {/* 1-Click Reset Student Sandbox */}
          <button
            type="button"
            onClick={onResetSandbox}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#263961] hover:bg-[#31487a] text-sky-100 hover:text-white border border-white/15 text-xs font-semibold transition cursor-pointer"
            title="Επαναφορά όλων των προσομοιώσεων, βαριδίων και διακοπτών στην αρχική κατάσταση του καθηγητή"
          >
            <RotateCcw className="w-3.5 h-3.5 text-sky-300 shrink-0" />
            <span className="hidden sm:inline">Επαναφορά</span>
          </button>

          {/* Interactive Draggable Ruler Toggle */}
          <button
            type="button"
            onClick={onToggleRuler}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
              rulerVisible
                ? 'bg-sky-600 text-white shadow-xs'
                : 'bg-[#263961] hover:bg-[#31487a] text-sky-100 hover:text-white border border-white/15'
            }`}
            title="Εμφάνιση / Απόκρυψη διαδραστικού Χάρακα μέτρησης (cm / mm)"
          >
            <Ruler className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden md:inline">Χάρακας</span>
          </button>

          {/* Linked Tutorial Video (if available on this notebook) */}
          {linkedVideo && onOpenTutorialVideo && (
            <button
              type="button"
              onClick={onOpenTutorialVideo}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-300/40 text-amber-100 text-xs font-semibold transition cursor-pointer"
              title={`Παρακολούθηση βίντεο οδηγιών: ${linkedVideo.shortTitle}`}
            >
              <Film className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="hidden md:inline">Βίντεο</span>
            </button>
          )}

          {/* Multi-Page Navigation */}
          {totalPages > 1 && (
            <div className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-lg bg-[#263961] border border-white/15 text-xs font-semibold">
              <button
                type="button"
                disabled={activePageIndex <= 0}
                onClick={() => onChangePage(Math.max(0, activePageIndex - 1))}
                className="p-0.5 rounded-md hover:bg-white/10 disabled:opacity-35 cursor-pointer"
                title="Προηγούμενη σελίδα"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="px-1.5 text-[11px] tabular-nums">
                {activePageIndex + 1}/{totalPages}
              </span>
              <button
                type="button"
                disabled={activePageIndex >= totalPages - 1}
                onClick={() => onChangePage(Math.min(totalPages - 1, activePageIndex + 1))}
                className="p-0.5 rounded-md hover:bg-white/10 disabled:opacity-35 cursor-pointer"
                title="Επόμενη σελίδα"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Clean Zoom Controls */}
          <div className="hidden sm:flex items-center gap-0.5 px-1.5 py-0.5 rounded-lg bg-[#263961] border border-white/15 text-xs font-semibold">
            <button
              type="button"
              onClick={onZoomOut}
              className="p-0.5 rounded-md hover:bg-white/10 cursor-pointer"
              title="Σμίκρυνση"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onZoomReset}
              className="px-1.5 text-[11px] tabular-nums hover:text-sky-200 cursor-pointer"
              title="Προσαρμογή στο πλάτος οθόνης"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={onZoomIn}
              className="p-0.5 rounded-md hover:bg-white/10 cursor-pointer"
              title="Μεγέθυνση"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* =====================================================================
          2. FLOATING TEACHER PREVIEW CAPSULE (NEVER shown to external students!)
         ===================================================================== */}
      {!isExternalStudentViewer && (
        <div
          data-ui-panel="true"
          style={{ zIndex: 100005 }}
          className="fixed bottom-4 right-4 max-w-[calc(100vw-2rem)] ipados-liquid-glass bg-[#fdfbf7]/95 backdrop-blur-2xl border border-[#dfd8cb] rounded-xl shadow-[0_18px_42px_-10px_rgba(27,42,74,0.28)] px-3.5 py-2.5 flex flex-col gap-2 text-[#1b2a4a]"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-[5px] bg-[#1b2a4a] text-white text-[10px] font-bold tracking-wide">
                ΠΡΟΒΟΛΗ ΜΑΘΗΤΗ
              </span>
              <span className="text-[11px] font-semibold text-[#475569]">
                Ακριβής προεπισκόπηση (χωρίς αλλοίωση αρχείου)
              </span>
            </div>
            {isPublished && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Ενεργό Link
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={isPublishingLink}
              onClick={onPublishAndCopyLink}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#234978] hover:bg-[#1b2a4a] disabled:opacity-60 text-white text-xs font-bold shadow-xs transition cursor-pointer"
              title="Δημοσίευση / Ενημέρωση Live PDF στο Cloud και αντιγραφή συνδέσμου μαθητή (?live=...)"
            >
              {isPublishingLink ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <Link2 className="w-3.5 h-3.5 text-sky-200 shrink-0" />
              )}
              <span>
                {isPublished ? 'Αντιγραφή & Ενημέρωση Link' : 'Δημοσίευση & Αντιγραφή Link'}
              </span>
            </button>

            <button
              type="button"
              onClick={onDownloadLiveHtml}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#f3efe6] hover:bg-[#e8e2d5] border border-[#dfd8cb] text-[#1b2a4a] text-xs font-semibold transition cursor-pointer"
              title="Λήψη αυτόνομου διαδραστικού αρχείου .live.html για αποστολή χωρίς internet"
            >
              <Download className="w-3.5 h-3.5 text-[#234978]" />
              <span>.html</span>
            </button>

            <button
              type="button"
              onClick={onDownloadClassicPdf}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#f3efe6] hover:bg-[#e8e2d5] border border-[#dfd8cb] text-[#1b2a4a] text-xs font-semibold transition cursor-pointer"
              title="Λήψη κλασικού στατικού αρχείου .pdf"
            >
              <FileText className="w-3.5 h-3.5 text-[#234978]" />
              <span>.pdf</span>
            </button>

            {isPublished && onUnpublishLivePdf && !notebook.isShowcase && (
              <button
                type="button"
                onClick={onUnpublishLivePdf}
                className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#fdf6f6] hover:bg-[#fae8e8] border border-[#f3d4d4] text-[#b91c1c] text-xs font-semibold transition cursor-pointer"
                title="Κατάργηση του δημόσιου συνδέσμου Live PDF για αυτή τη σημείωση"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Διακοπή Link</span>
              </button>
            )}

            <button
              type="button"
              onClick={onExitTeacherPreview}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#efebe3] hover:bg-[#e2dcd0] border border-[#cfc6b4] text-[#1b2a4a] text-xs font-bold transition cursor-pointer ml-auto"
              title="Έξοδος από την Προβολή Μαθητή και επιστροφή στα εργαλεία επεξεργασίας"
            >
              <Pencil className="w-3.5 h-3.5 text-[#234978]" />
              <span>Επιστροφή στην Επεξεργασία</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
};
