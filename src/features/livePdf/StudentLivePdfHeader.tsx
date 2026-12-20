import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  Globe,
  GraduationCap,
  Link2,
  Loader2,
  Pencil,
  RefreshCw,
  Ruler,
  Send,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { Notebook, NotePage } from '../../types/note';
import { isNotebookPublishedAsLivePdf } from './livePdfCloudService';
import {
  getStudentWorksheetSession,
  initStudentWorksheetContext,
  submitCurrentStudentWorksheet,
  subscribeStudentWorksheetSession,
} from '../teacherPortal/studentSessionStore';

const LazyStudentWorksheetGateModal = React.lazy(
  () => import('../teacherPortal/StudentWorksheetGateModal')
);

export interface StudentLivePdfHeaderProps {
  notebook: Notebook;
  activePage: NotePage;
  activePageIndex: number;
  totalPages: number;
  zoom: number;
  rulerVisible: boolean;
  /** True when an external student opened `?live=<slug>` (hides Teacher Preview capsule). */
  isExternalStudentViewer: boolean;
  isPublishingLink: boolean;
  onToggleRuler: () => void;
  onChangePage: (nextIdx: number) => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
  onZoomIn: () => void;
  onPublishAndCopyLink: () => void;
  onUnpublishLivePdf?: () => void;
  onDownloadClassicPdf: () => void;
  onExitTeacherPreview: () => void;
}

export const StudentLivePdfHeader: React.FC<StudentLivePdfHeaderProps> = ({
  notebook,
  activePage,
  activePageIndex,
  totalPages,
  zoom,
  rulerVisible,
  isExternalStudentViewer,
  isPublishingLink,
  onToggleRuler,
  onChangePage,
  onZoomOut,
  onZoomReset,
  onZoomIn,
  onPublishAndCopyLink,
  onUnpublishLivePdf,
  onDownloadClassicPdf,
  onExitTeacherPreview,
}) => {
  const isPublished = isNotebookPublishedAsLivePdf(notebook);
  const isWorksheetNotebook = notebook.pages.some((p) => (p.worksheetBlocks?.length || 0) > 0);
  const totalGradable = notebook.pages.reduce(
    (sum, p) =>
      sum +
      (p.worksheetBlocks || []).filter(
        (b) => b.kind !== 'section-header' && b.kind !== 'youtube-video'
      ).length,
    0
  );
  const [studentSession, setStudentSession] = useState(() => getStudentWorksheetSession());
  const [showGateModal, setShowGateModal] = useState<boolean>(
    () => Boolean(isExternalStudentViewer && isWorksheetNotebook && !getStudentWorksheetSession().identity)
  );
  const [submitBanner, setSubmitBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!isWorksheetNotebook) return;
    initStudentWorksheetContext({
      worksheetSlug: notebook.livePdfSlug || notebook.id,
      worksheetTitle: notebook.title || 'Φύλλο Εργασίας',
      totalGradable,
    });
    return subscribeStudentWorksheetSession(() => {
      setStudentSession({ ...getStudentWorksheetSession() });
    });
  }, [isWorksheetNotebook, notebook.id, notebook.livePdfSlug, notebook.title, totalGradable]);

  const handleSubmitWorksheet = async () => {
    if (!studentSession.identity || studentSession.identity.mode !== 'student') {
      setShowGateModal(true);
      return;
    }
    try {
      const res = await submitCurrentStudentWorksheet();
      if (res.ok) {
        setSubmitBanner(
          `✓ Υποβλήθηκε στον καθηγητή @${studentSession.identity.teacherNickname} (${res.answeredCount} απαντήσεις)`
        );
        window.setTimeout(() => setSubmitBanner(null), 5000);
      }
    } catch {
      setSubmitBanner('⚠️ Σφάλμα υποβολής — δοκίμασε ξανά.');
      window.setTimeout(() => setSubmitBanner(null), 4000);
    }
  };
  const showRulerButton = !(
    (activePage.circuitSims?.length || 0) > 0 &&
    (activePage.springSims?.length || 0) === 0 &&
    (activePage.forceSims?.length || 0) === 0 &&
    !activePage.ruler?.visible
  );

  return (
    <>
      {/* =====================================================================
          1. EXACT STUDENT TOP HEADER (Identical for Students & Teacher Preview)
         ===================================================================== */}
      <header
        data-sticky-app-nav="true"
        style={{ touchAction: 'manipulation', zIndex: 100003 }}
        className="bn-safe-top-header sticky top-0 w-full bg-[#1b2a4a] text-white border-b border-white/15 px-2.5 sm:px-4 py-1.5 sm:py-2 flex items-center justify-between gap-1.5 sm:gap-2 shadow-sm shrink-0 overflow-x-hidden"
      >
        {/* Left: ExplainBoards Brand + LIVE PDF Tag + Read-Only Title */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1">
          <img
            src="/explainboards-icon.png?v=1"
            alt="ExplainBoards"
            className="w-5 h-5 sm:w-6 sm:h-6 rounded-md object-cover shrink-0 border border-white/20"
          />
          <span className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-[5px] bg-emerald-600 text-white text-[9.5px] sm:text-[10px] font-extrabold tracking-wider uppercase shrink-0 shadow-2xs">
            <Globe className="w-3 h-3 shrink-0" />
            <span className="hidden xs:inline sm:inline">LIVE PDF</span>
            <span className="xs:hidden sm:hidden">LIVE</span>
          </span>
          <h1 className="text-xs sm:text-sm font-bold text-white truncate min-w-0 max-w-[190px] sm:max-w-[280px] lg:max-w-[340px]">
            {notebook.title || 'Διαδραστικό Φύλλο'}
          </h1>

          {/* Teacher Preview Actions docked directly inside top bar next to title (hidden for external students) */}
          {!isExternalStudentViewer && (
            <div className="flex items-center gap-1 sm:gap-1.5 pl-1 sm:pl-2 ml-0.5 border-l border-white/15 shrink-0">
              <button
                type="button"
                disabled={isPublishingLink}
                onClick={onPublishAndCopyLink}
                className="flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg bg-[#2e5b96] hover:bg-[#386bad] disabled:opacity-60 text-white text-[11px] sm:text-xs font-bold border border-white/15 shadow-2xs transition cursor-pointer shrink-0"
                title="Δημοσίευση / Ενημέρωση Live PDF στο Cloud και αντιγραφή συνδέσμου μαθητή (?live=...)"
              >
                {isPublishingLink ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
                ) : (
                  <Link2 className="w-3.5 h-3.5 text-sky-200 shrink-0" />
                )}
                <span className="hidden md:inline">Αντιγραφή Link</span>
              </button>

              {isPublished && onUnpublishLivePdf && !notebook.isShowcase && (
                <button
                  type="button"
                  onClick={onUnpublishLivePdf}
                  className="flex items-center justify-center p-1 sm:px-2 sm:py-1 rounded-lg bg-rose-950/55 hover:bg-rose-900/75 border border-rose-300/25 text-rose-200 hover:text-white text-xs font-semibold transition cursor-pointer shrink-0"
                  title="Κατάργηση του δημόσιου συνδέσμου Live PDF για αυτή τη σημείωση"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={onExitTeacherPreview}
                className="flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg bg-[#fdfbf7]/92 hover:bg-white border border-white/80 text-[#1b2a4a] text-[11px] sm:text-xs font-bold shadow-2xs transition cursor-pointer shrink-0"
                title="Έξοδος από την Προβολή Μαθητή και επιστροφή στα εργαλεία επεξεργασίας"
              >
                <Pencil className="w-3.5 h-3.5 text-[#234978] shrink-0" />
                <span className="hidden sm:inline">Επιστροφή</span>
              </button>
            </div>
          )}
        </div>

        {/* Right: Pure Student Interactive Controls (Zero Drawing/Destructive Tools!) */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {/* Student Identity & Final Worksheet Submission Button */}
          {isWorksheetNotebook && (
            <>
              {studentSession.identity?.mode === 'student' ? (
                <>
                  <button
                    type="button"
                    onClick={() => setShowGateModal(true)}
                    className="hidden md:flex items-center gap-1 px-2 py-1 rounded-lg bg-[#263961] hover:bg-[#31487a] border border-white/15 text-[11px] font-bold text-sky-100 cursor-pointer"
                    title="Αλλαγή στοιχείων μαθητή / καθηγητή"
                  >
                    <GraduationCap className="w-3.5 h-3.5 text-sky-200 shrink-0" />
                    <span className="max-w-[110px] truncate">
                      {studentSession.identity.studentCode}
                      {studentSession.identity.classSectionNorm
                        ? ` · ${studentSession.identity.classSectionNorm}`
                        : ''}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={studentSession.isSubmitting}
                    onClick={() => void handleSubmitWorksheet()}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer shadow-2xs ${
                      studentSession.submitted
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-[#2e5b96] hover:bg-[#386bad] text-white border border-white/20'
                    }`}
                    title="Οριστική υποβολή απαντήσεων στον καθηγητή"
                  >
                    {studentSession.isSubmitting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    ) : studentSession.submitted ? (
                      <Check className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Send className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>{studentSession.submitted ? 'Υποβλήθηκε' : 'Υποβολή'}</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowGateModal(true)}
                  className="flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg bg-[#2e5b96] hover:bg-[#386bad] text-white border border-white/20 text-xs font-bold transition cursor-pointer"
                  title="Σύνδεση ως Μαθητής για αποθήκευση & υποβολή απαντήσεων στον καθηγητή"
                >
                  <GraduationCap className="w-3.5 h-3.5 shrink-0 text-sky-200" />
                  <span className="hidden sm:inline">Υποβολή / Μαθητής</span>
                  <span className="sm:hidden">Μαθητής</span>
                </button>
              )}
            </>
          )}

          {/* Download independent multi-page PDF directly from Student Preview */}
          <button
            type="button"
            onClick={onDownloadClassicPdf}
            className="flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-lg bg-[#263961] hover:bg-[#31487a] text-sky-100 hover:text-white border border-white/15 text-xs font-semibold transition cursor-pointer"
            title="Λήψη φύλλου σε PDF (ανεξάρτητες σελίδες με μικρογραφίες βίντεο & προσομοιώσεων)"
          >
            <FileText className="w-3.5 h-3.5 shrink-0 text-sky-200" />
            <span className="hidden sm:inline">Λήψη PDF</span>
            <span className="sm:hidden">.pdf</span>
          </button>

          {/* Interactive Draggable Ruler Toggle (hidden on pure electrical circuit pages) */}
          {showRulerButton && (
            <button
              type="button"
              onClick={onToggleRuler}
              className={`flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                rulerVisible
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'bg-[#263961] hover:bg-[#31487a] text-sky-100 hover:text-white border border-white/15'
              }`}
              title="Εμφάνιση / Απόκρυψη διαδραστικού Χάρακα μέτρησης (cm / mm)"
            >
              <Ruler className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Χάρακας</span>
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

      {submitBanner && (
        <div
          style={{ zIndex: 100010 }}
          className="fixed top-14 left-1/2 -translate-x-1/2 px-4 py-2 rounded-xl bg-[#1b2a4a] text-white text-xs font-bold shadow-lg border border-white/15"
        >
          {submitBanner}
        </div>
      )}

      {showGateModal && isWorksheetNotebook && (
        <React.Suspense fallback={null}>
          <LazyStudentWorksheetGateModal
            worksheetId={notebook.livePdfId || notebook.id || 'ws'}
            worksheetTitle={notebook.title || 'Φύλλο Εργασίας'}
            publishedOwnerUid={(notebook as any).livePdfOwnerUid || null}
            workMode={
              notebook.pages?.some((p) =>
                p.worksheetBlocks?.some((b) => b.workMode === 'group')
              )
                ? 'group'
                : 'individual'
            }
            onDone={() => setShowGateModal(false)}
          />
        </React.Suspense>
      )}
    </>
  );
};
