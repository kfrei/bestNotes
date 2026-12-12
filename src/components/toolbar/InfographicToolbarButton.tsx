import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, Sparkles } from 'lucide-react';
import {
  analyzePageOccupancyForInfographic,
  generateEditableInfographicObjects,
  type InfographicStyle,
} from '../../stem-engines/ai/aiInfographicGenerator';
import { getActiveCanvasLocale } from '../../i18n/canvasLocale';
import { getPageLogicalHeight, getPageLogicalWidth, type NotePage } from '../../types/note';
import type { EditorTopToolbarCtx } from './EditorTopToolbar';

const STYLE_OPTIONS: Array<{
  id: InfographicStyle;
  labelEl: string;
  labelEn: string;
  descEl: string;
  descEn: string;
  swatches: [string, string, string];
}> = [
  {
    id: 'studio',
    labelEl: 'Σημειώσεων',
    labelEn: 'Notes',
    descEl: 'Απλά περιγράμματα & παστέλ κάρτες',
    descEn: 'Clean outlines & pastel cards',
    swatches: ['#1b2a4a', '#dbeafe', '#fef9c3'],
  },
  {
    id: 'ink',
    labelEl: 'Μονόχρωμο',
    labelEn: 'Monochrome',
    descEl: 'Καθαρό μελάνι τετραδίου',
    descEn: 'Crisp notebook ink outlines',
    swatches: ['#1b2a4a', '#e2e8f0', '#ffffff'],
  },
  {
    id: 'vintage',
    labelEl: 'Vintage',
    labelEn: 'Vintage',
    descEl: 'Χειρόγραφα σκίτσα Da Vinci & σέπια',
    descEn: 'Hand-drawn Da Vinci & sepia sketches',
    swatches: ['#5c3a21', '#e6ccb2', '#faf3e4'],
  },
];

export const InfographicToolbarButton: React.FC<{ ctx: EditorTopToolbarCtx }> = ({ ctx }) => {
  const {
    activeLayerId,
    activeNotebook,
    activePage,
    activePageIndex,
    activeDrawingPageIndexRef,
    applyPaperTransformDirect,
    checkPageLimitOrOpenModal,
    editingTextId,
    getNextPageZOrder,
    isCleanProjectorMode,
    markNotebookMetaDirty,
    notebooksRef,
    PAGE_GAP,
    renderStaticSceneRef,
    selectedLassoTextIds,
    selectedStrokeIds,
    selectedTextId,
    setActivePageIndex,
    setEditingTextId,
    setNotebooks,
    setSelectedLassoTextIds,
    setSelectedStrokeIds,
    setSelectedTextId,
    setShowColorPopover,
    setShowLayersPanel,
    setShowShapeLibraryPanel,
    setShowWidthPopover,
    showToast,
    staticPageRenderCacheRef,
    suppressNextUndoRecordRef,
    totalDocumentHeightRef,
    updateActivePage,
    userEditedInSessionRef,
    zoomRef,
  } = ctx;

  const [isOpen, setIsOpen] = useState(false);
  const [selectedStyle, setSelectedStyle] = useState<InfographicStyle>('studio');
  const [customTitle, setCustomTitle] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [popoverPos, setPopoverPos] = useState<{ top: number; left: number }>({ top: 96, left: 200 });

  const btnRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const locale = getActiveCanvasLocale();
  const isEl = locale === 'el';

  const analysis = useMemo(
    () =>
      analyzePageOccupancyForInfographic(
        activePage,
        selectedTextId ?? null,
        selectedLassoTextIds || [],
        editingTextId ?? null,
        selectedStrokeIds || []
      ),
    [activePage, selectedTextId, selectedLassoTextIds, editingTextId, selectedStrokeIds]
  );

  const hasSelectedText = analysis.titleText.length > 0;

  useEffect(() => {
    if (!isOpen) return;
    const onOutsidePress = (ev: Event) => {
      const t = ev.target as Node | null;
      if (!t) return;
      if (btnRef.current?.contains(t) || popoverRef.current?.contains(t)) return;
      setIsOpen(false);
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('pointerdown', onOutsidePress, true);
    window.addEventListener('mousedown', onOutsidePress, true);
    window.addEventListener('touchstart', onOutsidePress, true);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onOutsidePress, true);
      window.removeEventListener('mousedown', onOutsidePress, true);
      window.removeEventListener('touchstart', onOutsidePress, true);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  const handleTogglePopover = () => {
    if (isGenerating) {
      setIsOpen((v) => !v);
      return;
    }
    if (!hasSelectedText) {
      showToast(
        isEl
          ? 'ℹ️ Επίλεξε πρώτα ένα κείμενο/τίτλο στη σελίδα για δημιουργία Infographic!'
          : 'ℹ️ Select a text/title on the page first to generate an Infographic!'
      );
      return;
    }

    if (!isOpen) {
      setCustomTitle(analysis.titleText);
      const rect = btnRef.current?.getBoundingClientRect();
      if (rect) {
        const popW = 276;
        const left = Math.max(12, Math.min(window.innerWidth - popW - 12, rect.left + rect.width / 2 - popW / 2));
        setPopoverPos({ top: rect.bottom + 10, left });
      }
      setShowLayersPanel?.(false);
      setShowShapeLibraryPanel?.(false);
      setShowWidthPopover?.(false);
      setShowColorPopover?.(false);
    }
    setIsOpen((v) => !v);
  };

  const handleGenerate = async () => {
    const topicTitle = (customTitle || analysis.titleText).trim();
    if (!topicTitle || isGenerating) return;

    const placeOnNewPage = !analysis.isEmptyPage;
    if (placeOnNewPage && checkPageLimitOrOpenModal && !checkPageLimitOrOpenModal(activeNotebook, 1)) {
      return;
    }

    setIsGenerating(true);
    try {
      const pW = getPageLogicalWidth(activePage);
      const pH = getPageLogicalHeight(activePage);
      const targetLayerId = placeOnNewPage ? 'layer-1' : activeLayerId || activePage.layers?.[0]?.id || 'layer-1';
      const baseZ = placeOnNewPage ? 1 : getNextPageZOrder ? getNextPageZOrder(activePage) : 100;

      const result = await generateEditableInfographicObjects({
        title: topicTitle,
        style: selectedStyle,
        locale: isEl ? 'el' : 'en',
        pageWidth: pW,
        pageHeight: pH,
        startY: analysis.titleBottomY + 22,
        includeTitleBanner: placeOnNewPage,
        overrideFontFamily: analysis.titleFontFamily,
        layerId: targetLayerId,
        baseZOrder: baseZ,
      });

      if (!result) {
        showToast(
          isEl
            ? '⚠️ Δεν ήταν δυνατή η δημιουργία του Infographic αυτή τη στιγμή. Δοκίμασε ξανά!'
            : '⚠️ Could not generate the Infographic right now. Please try again!'
        );
        return;
      }

      if (placeOnNewPage && setNotebooks && activeNotebook) {
        // Insert a brand-new blank page right after the current page containing the full editable Infographic
        const latestNb =
          (notebooksRef?.current || []).find((n: any) => n.id === activeNotebook.id) || activeNotebook;
        const insertIdx = Math.min(latestNb.pages.length, activePageIndex + 1);
        const refPage = latestNb.pages[activePageIndex] || activePage;
        const newPage: NotePage = {
          id: `page-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title: topicTitle.slice(0, 42),
          template: refPage.backgroundDataUrl ? 'blank' : refPage.template,
          paperColor: refPage.backgroundDataUrl ? undefined : refPage.paperColor,
          orientation: refPage.orientation || 'portrait',
          layers: [
            { id: 'layer-1', name: isEl ? 'Σημειώσεις & Σχήματα' : 'Notes & Shapes', visible: true, locked: false, opacity: 1 },
            { id: 'layer-2', name: isEl ? 'Λύσεις / Προσθήκες' : 'Solutions / Notes', visible: true, locked: false, opacity: 1 },
          ],
          strokes: result.strokes,
          texts: result.texts,
          images: result.images,
          tapes: [],
        };

        const gap = typeof PAGE_GAP === 'number' ? PAGE_GAP : 32;
        let newTopY = 0;
        for (let i = 0; i < insertIdx && i < latestNb.pages.length; i++) {
          newTopY += getPageLogicalHeight(latestNb.pages[i]) + gap;
        }
        const previewPages = [...latestNb.pages];
        previewPages.splice(insertIdx, 0, newPage);
        let nextTotalH = 0;
        previewPages.forEach((p: NotePage, idx: number) => {
          nextTotalH += getPageLogicalHeight(p) + (idx > 0 ? gap : 0);
        });
        if (totalDocumentHeightRef) totalDocumentHeightRef.current = nextTotalH;

        userEditedInSessionRef?.current?.add(latestNb.id);
        markNotebookMetaDirty?.(latestNb.id);
        setNotebooks((prev: any[]) =>
          prev.map((nb) => {
            if (nb.id !== latestNb.id) return nb;
            const nextPages = [...nb.pages];
            nextPages.splice(insertIdx, 0, newPage);
            return { ...nb, updatedAt: new Date().toISOString(), pages: nextPages };
          })
        );
        setActivePageIndex?.(insertIdx);
        if (activeDrawingPageIndexRef) activeDrawingPageIndexRef.current = insertIdx;
        const z = zoomRef?.current || 1;
        const targetPanY = -newTopY * z;
        applyPaperTransformDirect?.(z, 0, targetPanY, true);
        setSelectedTextId?.(null);
        setSelectedLassoTextIds?.([]);
        setSelectedStrokeIds?.([]);
        setEditingTextId?.(null);
        staticPageRenderCacheRef?.current?.clear();
        queueMicrotask(() => renderStaticSceneRef?.current?.(true));
        showToast(
          isEl
            ? '✨ Δημιουργήθηκε editable Infographic σε νέα σελίδα!'
            : '✨ Created editable Infographic on a new page!'
        );
      } else {
        // Current page is empty (except title) -> insert directly below the title with 100% 1-click Undo!
        if (suppressNextUndoRecordRef) suppressNextUndoRecordRef.current = false;
        updateActivePage(
          (page) => ({
            ...page,
            strokes: [...page.strokes, ...result.strokes],
            texts: [...(page.texts || []), ...result.texts],
            images: [...(page.images || []), ...result.images],
          }),
          true
        );
        setSelectedTextId?.(null);
        setSelectedLassoTextIds?.([]);
        setSelectedStrokeIds?.([]);
        setEditingTextId?.(null);
        staticPageRenderCacheRef?.current?.clear();
        queueMicrotask(() => renderStaticSceneRef?.current?.(true));
        showToast(
          isEl
            ? '✨ Δημιουργήθηκε editable Infographic! (1-κλικ Undo διαθέσιμο)'
            : '✨ Created editable Infographic! (1-click Undo ready)'
        );
      }

      setIsOpen(false);
    } catch (err: any) {
      const msg = String(err?.message || '');
      if (msg.includes('QUOTA_AI_DAILY') || msg.includes('QUOTA_AI_WEEKLY')) {
        showToast(
          isEl
            ? '⚠️ Έφτασες το όριο AI του πλάνου σου για σήμερα.'
            : '⚠️ You reached your plan AI quota for today.'
        );
      } else {
        showToast(
          isEl
            ? '⚠️ Σφάλμα κατά τη δημιουργία του Infographic.'
            : '⚠️ Error generating the Infographic.'
        );
      }
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        data-popover-trigger="infographic"
        onClick={handleTogglePopover}
        className={`p-1.5 xl:p-2 rounded-lg transition ${
          isOpen || isGenerating
            ? 'bg-[#234978] text-white shadow-xs cursor-pointer'
            : hasSelectedText
            ? 'text-[#475569] hover:bg-[#ece7dc] hover:text-[#234978] cursor-pointer'
            : 'text-[#475569]/40 cursor-not-allowed'
        }`}
        title={
          hasSelectedText
            ? isEl
              ? 'Δημιουργία Editable Infographic από τον επιλεγμένο τίτλο'
              : 'Generate Editable Infographic from selected title'
            : isEl
            ? 'Επίλεξε πρώτα ένα κείμενο/τίτλο για δημιουργία Infographic'
            : 'Select a text/title first to generate an Infographic'
        }
        aria-label={isEl ? 'Δημιουργία Infographic' : 'Generate Infographic'}
      >
        {isGenerating ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Sparkles className="w-4 h-4" />
        )}
      </button>

      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            style={{ top: popoverPos.top, left: popoverPos.left }}
            className="fixed z-[120] w-[276px] rounded-xl bg-[#fdfbf7]/92 backdrop-blur-2xl border border-white/85 shadow-[0_14px_38px_-10px_rgba(27,42,74,0.24),inset_0_1px_0_rgba(255,255,255,0.92)] p-3 text-[#1b2a4a]"
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#1b2a4a]">
                <Sparkles className="w-3.5 h-3.5 text-[#234978]" />
                <span>{isEl ? 'AI Infographic (Editable)' : 'AI Infographic (Editable)'}</span>
              </div>
              <span
                className={`px-1.5 py-0.5 rounded-[5px] text-[10px] font-semibold ${
                  analysis.isEmptyPage
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                    : 'bg-amber-50 text-amber-800 border border-amber-200/80'
                }`}
              >
                {analysis.isEmptyPage
                  ? isEl
                    ? 'Σε αυτή τη σελίδα'
                    : 'On this page'
                  : isEl
                  ? '+ Νέα σελίδα'
                  : '+ New page'}
              </span>
            </div>

            <div className="mb-2.5">
              <input
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder={isEl ? 'Θέμα / Τίτλος...' : 'Topic / Title...'}
                disabled={isGenerating}
                className="w-full px-2.5 py-1.5 rounded-lg bg-white/85 border border-[#dfd8cb] text-xs font-semibold text-[#1b2a4a] focus:outline-none focus:border-[#234978]"
              />
            </div>

            <div className="text-[10px] font-bold tracking-wider text-slate-500 mb-1.5">
              {isEl ? 'ΣΤΥΛ ΣΚΙΤΣΩΝ & ΚΑΡΤΩΝ' : 'SKETCH & CARD STYLE'}
            </div>

            <div className="space-y-1.5 mb-3">
              {STYLE_OPTIONS.map((opt) => {
                const active = selectedStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isGenerating}
                    onClick={() => setSelectedStyle(opt.id)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-left transition cursor-pointer ${
                      active
                        ? 'bg-[#234978]/10 border-[#234978] shadow-xs'
                        : 'bg-white/65 border-[#dfd8cb]/80 hover:bg-white/90'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#1b2a4a] leading-tight">
                        {isEl ? opt.labelEl : opt.labelEn}
                      </div>
                      <div className="text-[10.5px] text-slate-500 leading-tight mt-0.5 truncate">
                        {isEl ? opt.descEl : opt.descEn}
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      {opt.swatches.map((hex, i) => (
                        <span
                          key={i}
                          className="w-3 h-3 rounded-[3px] border border-black/15"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={isGenerating || !customTitle.trim()}
              onClick={handleGenerate}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#1b2a4a] hover:bg-[#234978] disabled:opacity-50 text-white text-xs font-bold transition cursor-pointer shadow-xs"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{isEl ? 'Δημιουργία...' : 'Generating...'}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isEl ? 'Δημιουργία Infographic' : 'Create Infographic'}</span>
                </>
              )}
            </button>
          </div>,
          document.body
        )}
    </>
  );
};
