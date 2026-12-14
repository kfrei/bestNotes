import React, { useEffect } from 'react';
import { Trash2, RotateCcw } from 'lucide-react';
import type { NotePage } from '../../types/note';

export interface PendingDeletePageInfo {
  pageIndex: number;
  page: NotePage;
  totalPages: number;
}

export interface DeletePageConfirmModalProps {
  pendingDeletePage: PendingDeletePageInfo | null;
  onCancel: () => void;
  onConfirm: (pageIndex: number) => void;
}

export const DeletePageConfirmModal: React.FC<DeletePageConfirmModalProps> = ({
  pendingDeletePage,
  onCancel,
  onConfirm,
}) => {
  useEffect(() => {
    if (!pendingDeletePage) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [pendingDeletePage, onCancel]);

  if (!pendingDeletePage) return null;

  const { pageIndex, page, totalPages } = pendingDeletePage;
  const isSinglePageClear = totalPages <= 1;

  const strokeCount = page.strokes?.length || 0;
  const textCount = page.texts?.length || 0;
  const imageCount = page.images?.length || 0;
  const simCount =
    (page.circuitSims?.length || 0) +
    (page.springSims?.length || 0) +
    (page.forceSims?.length || 0) +
    (page.atomSims?.length || 0) +
    (page.heatSims?.length || 0);
  const hasBg = Boolean(page.backgroundDataUrl || page.pdfPageNumber);

  const summaryParts: string[] = [];
  if (strokeCount > 0) summaryParts.push(`${strokeCount} ${strokeCount === 1 ? 'γραμμή' : 'γραμμές'}`);
  if (textCount > 0) summaryParts.push(`${textCount} ${textCount === 1 ? 'κείμενο' : 'κείμενα'}`);
  if (imageCount > 0) summaryParts.push(`${imageCount} ${imageCount === 1 ? 'εικόνα' : 'εικόνες'}`);
  if (simCount > 0) summaryParts.push(`${simCount} ${simCount === 1 ? 'προσομοίωση' : 'προσομοιώσεις'}`);
  if (hasBg && summaryParts.length === 0) summaryParts.push('φόντο PDF/εικόνας');

  return (
    <div
      data-ui-panel="true"
      onClick={onCancel}
      style={{ zIndex: 100090 }}
      className="fixed inset-0 bg-slate-900/40 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm ipados-liquid-glass bg-[#fdfbf7]/90 backdrop-blur-2xl backdrop-saturate-200 rounded-2xl shadow-[0_24px_60px_-12px_rgba(0,0,0,0.24),inset_0_1px_1px_rgba(255,255,255,0.95)] border border-white/85 ring-1 ring-[#dfd8cb]/70 p-6 flex flex-col items-center text-center animate-in fade-in zoom-in-95 duration-150"
      >
        <div className="w-14 h-14 rounded-2xl bg-rose-50 border border-rose-200/80 flex items-center justify-center text-rose-600 mb-4 shadow-2xs">
          <Trash2 className="w-7 h-7" />
        </div>

        <h3 className="text-base font-extrabold text-[#1b2a4a]">
          {isSinglePageClear
            ? 'Καθαρισμός Σελίδας #1;'
            : `Διαγραφή Σελίδας #${pageIndex + 1};`}
        </h3>

        <p className="mt-2 text-xs text-slate-600 leading-relaxed">
          {isSinglePageClear ? (
            <>
              Το έγγραφο έχει μόνο 1 σελίδα — θα καθαριστεί όλο το περιεχόμενό της
              {summaryParts.length > 0 ? (
                <>
                  {' '}
                  (<span className="font-bold text-[#1b2a4a]">{summaryParts.join(', ')}</span>)
                </>
              ) : null}
              .
            </>
          ) : (
            <>
              Είσαι σίγουρος ότι θέλεις να διαγράψεις τη{' '}
              <span className="font-bold text-[#1b2a4a]">
                Σελίδα #{pageIndex + 1} από {totalPages}
              </span>
              {summaryParts.length > 0 ? (
                <>
                  {' '}
                  ({summaryParts.join(', ')})
                </>
              ) : (
                ' (κενή σελίδα)'
              )}
              ;
            </>
          )}
        </p>

        <div className="mt-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#f7f5f0] border border-[#dfd8cb] text-[11px] font-semibold text-[#234978]">
          <RotateCcw className="w-3 h-3 shrink-0" />
          <span>Υποστηρίζει άμεση επαναφορά με Undo (↩)</span>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5 w-full">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2.5 rounded-xl bg-[#f3efe8] hover:bg-[#eae4d9] border border-[#dfd8cb] text-[#1b2a4a] text-xs font-bold transition cursor-pointer"
          >
            Ακύρωση
          </button>
          <button
            type="button"
            onClick={() => onConfirm(pageIndex)}
            className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md shadow-rose-600/20 transition cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{isSinglePageClear ? 'Καθαρισμός' : 'Διαγραφή'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default DeletePageConfirmModal;
