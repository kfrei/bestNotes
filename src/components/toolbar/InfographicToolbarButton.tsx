import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Heart, LayoutGrid, Loader2, Play, Sparkles, Upload, X, Zap } from 'lucide-react';
import {
  analyzePageOccupancyForInfographic,
  generateEditableInfographicObjects,
  type InfographicArchetype,
  type InfographicStyle,
} from '../../stem-engines/ai/aiInfographicGenerator';
import {
  generateInteractiveAiAnimation,
  matchNativeSimulationForTopic,
  type GeneratedAiAnimation,
} from '../../stem-engines/ai/aiAnimationGenerator';
import { buildPresetAnimationForVariant } from '../../stem-engines/ai/presetAnimationsLibrary';
import {
  loadFavoriteAiAnimations,
  removeFavoriteAiAnimationById,
  type SavedFavoriteAiAnimation,
} from '../../stem-engines/ai/favoriteAiAnimationsStore';
import { getActiveCanvasLocale } from '../../i18n/canvasLocale';
import {
  A4_LONG_PX,
  A4_SHORT_PX,
  getPageLogicalHeight,
  getPageLogicalWidth,
  type AiAnimationObject,
  type NotePage,
} from '../../types/note';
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
    setShowSimulationPanel,
    setShowWidthPopover,
    setSimActiveCategory,
    showToast,
    staticPageRenderCacheRef,
    suppressNextUndoRecordRef,
    totalDocumentHeightRef,
    updateActivePage,
    userEditedInSessionRef,
    zoomRef,
  } = ctx;

  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'infographic' | 'animation'>('infographic');
  const [selectedStyle, setSelectedStyle] = useState<InfographicStyle>('studio');
  const [selectedArchetype, setSelectedArchetype] = useState<InfographicArchetype>('auto');
  const [targetOrientation, setTargetOrientation] = useState<'landscape' | 'portrait'>('landscape');
  const [customTitle, setCustomTitle] = useState('');
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [favoriteAnimations, setFavoriteAnimations] = useState<SavedFavoriteAiAnimation[]>(() =>
    loadFavoriteAiAnimations()
  );
  const [popoverPos, setPopoverPos] = useState<{ top: number; left: number; originX: number }>({
    top: 96,
    left: 200,
    originX: 156,
  });
  const [popoverEntered, setPopoverEntered] = useState(false);
  const [popoverSettled, setPopoverSettled] = useState(false);

  const btnRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const importInfographicInputRef = useRef<HTMLInputElement | null>(null);
  const [isImportingInfographic, setIsImportingInfographic] = useState(false);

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
  const effectiveTopic = (customTitle || analysis.titleText).trim();

  const nativeMatch = useMemo(
    () => matchNativeSimulationForTopic(effectiveTopic, isEl ? 'el' : 'en'),
    [effectiveTopic, isEl]
  );

  useEffect(() => {
    if (nativeMatch && nativeMatch.variants.length > 0) {
      if (!nativeMatch.variants.some((v) => v.id === selectedVariantId)) {
        setSelectedVariantId(nativeMatch.variants[0].id);
      }
    } else {
      setSelectedVariantId('');
    }
  }, [nativeMatch, selectedVariantId]);

  // Keep Favorites list live-synced when toggled from any page animation card
  useEffect(() => {
    const syncFavs = () => setFavoriteAnimations(loadFavoriteAiAnimations());
    window.addEventListener('eb-fav-animations-changed', syncFavs);
    return () => window.removeEventListener('eb-fav-animations-changed', syncFavs);
  }, []);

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

  useEffect(() => {
    if (!isOpen) {
      setPopoverEntered(false);
      setPopoverSettled(false);
      return;
    }
    setPopoverEntered(false);
    setPopoverSettled(false);
    let settleTimer: number | null = null;
    const rafId = window.requestAnimationFrame(() => {
      setPopoverEntered(true);
      settleTimer = window.setTimeout(() => setPopoverSettled(true), 290);
    });
    return () => {
      window.cancelAnimationFrame(rafId);
      if (settleTimer !== null) window.clearTimeout(settleTimer);
    };
  }, [isOpen]);

  const handleTogglePopover = () => {
    if (isGenerating) {
      setIsOpen((v) => !v);
      return;
    }

    if (!isOpen) {
      if (analysis.titleText) {
        setCustomTitle(analysis.titleText);
      }
      const rect = btnRef.current?.getBoundingClientRect();
      if (rect) {
        const popW = 312;
        const left = Math.max(12, Math.min(window.innerWidth - popW - 12, Math.round(rect.left + rect.width / 2 - popW / 2)));
        const originX = Math.max(20, Math.min(popW - 20, Math.round(rect.left + rect.width / 2 - left)));
        setPopoverPos({ top: Math.round(rect.bottom + 14), left, originX });
      }
      setShowLayersPanel?.(false);
      setShowShapeLibraryPanel?.(false);
      setShowWidthPopover?.(false);
      setShowColorPopover?.(false);
    }
    setIsOpen((v) => !v);
  };

  const handleInsertPresetAnimation = () => {
    if (!nativeMatch) return;
    const chosenVariant =
      nativeMatch.variants.find((v) => v.id === selectedVariantId) || nativeMatch.variants[0];
    const preset = chosenVariant
      ? buildPresetAnimationForVariant(chosenVariant.id, isEl ? 'el' : 'en')
      : null;
    if (preset) {
      insertAnimationOnActivePage(preset);
      setIsOpen(false);
    } else {
      handleGenerateAnimation();
    }
  };

  const insertAnimationOnActivePage = useCallback(
    (anim: GeneratedAiAnimation) => {
      if (!activePage) return;
      const pW = getPageLogicalWidth(activePage);
      const pH = getPageLogicalHeight(activePage);
      const existingCount = (activePage.aiAnimations || []).length;
      const w = Math.min(620, Math.max(360, pW - 64));
      const h = 390;
      const offset = (existingCount % 3) * 26;
      const x = Math.round(Math.max(16, Math.min(pW - w - 16, (pW - w) / 2 + offset)));
      const baseTop = analysis.titleBottomY > 40 ? analysis.titleBottomY + 28 : Math.round((pH - h) / 2);
      const y = Math.round(Math.max(24, Math.min(pH - h - 24, baseTop + offset)));
      const layerId = activeLayerId || activePage.layers?.[0]?.id || 'layer-1';
      const zOrder = getNextPageZOrder ? getNextPageZOrder(activePage) : 120;

      const newObj: AiAnimationObject = {
        id: `ai-anim-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        x,
        y,
        width: w,
        height: h,
        title: anim.title,
        subtitle: anim.subtitle,
        htmlDoc: anim.htmlDoc,
        modelUsed: anim.modelUsed,
        layerId,
        zOrder,
        createdAt: new Date().toISOString(),
      };

      if (suppressNextUndoRecordRef) suppressNextUndoRecordRef.current = false;
      updateActivePage(
        (page) => ({
          ...page,
          aiAnimations: [...(page.aiAnimations || []), newObj],
        }),
        true
      );
      showToast(
        isEl
          ? `✨ Το Animation «${anim.title}» προστέθηκε στη σελίδα! (Αποθηκεύεται αυτόματα)`
          : `✨ Animation "${anim.title}" added to page! (Auto-saved)`
      );
    },
    [
      activeLayerId,
      activePage,
      analysis.titleBottomY,
      getNextPageZOrder,
      isEl,
      showToast,
      suppressNextUndoRecordRef,
      updateActivePage,
    ]
  );

  const handleGenerateAnimation = async (overrideTopic?: string) => {
    const topicTitle = (overrideTopic ?? customTitle ?? analysis.titleText).trim();
    if (!topicTitle || isGenerating) return;

    const chosenVariant = nativeMatch?.variants.find((v) => v.id === selectedVariantId);
    const variantLabel = chosenVariant
      ? isEl
        ? chosenVariant.labelEl
        : chosenVariant.labelEn
      : undefined;

    setIsGenerating(true);
    try {
      const result = await generateInteractiveAiAnimation({
        title: topicTitle,
        variantLabel,
        locale: isEl ? 'el' : 'en',
      });
      if (!result) {
        showToast(
          isEl
            ? '⚠️ Δεν ήταν δυνατή η δημιουργία του Animation αυτή τη στιγμή. Δοκίμασε ξανά!'
            : '⚠️ Could not generate the Animation right now. Please try again!'
        );
        return;
      }
      insertAnimationOnActivePage(result);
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
            ? '⚠️ Σφάλμα κατά τη δημιουργία του Animation.'
            : '⚠️ Error generating the Animation.'
        );
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGenerate = async () => {
    const topicTitle = (customTitle || analysis.titleText).trim();
    if (!topicTitle || isGenerating) return;

    const hasExistingCanvasTitle = analysis.selectedTitleTextIds.length > 0;
    const currentPageOrient: 'landscape' | 'portrait' =
      activePage.orientation === 'landscape' ? 'landscape' : 'portrait';
    // Keep on the current page ONLY if it is completely blank OR if it only holds the selected canvas title in matching orientation
    const canStayOnCurrentPage =
      analysis.isEmptyPage && (!hasExistingCanvasTitle || currentPageOrient === targetOrientation);
    const placeOnNewPage = !canStayOnCurrentPage;
    // Always include the poster Title & Subtitle banner UNLESS staying directly underneath an already-written canvas title!
    const includeTitleBanner = placeOnNewPage || !hasExistingCanvasTitle;

    if (placeOnNewPage && checkPageLimitOrOpenModal && !checkPageLimitOrOpenModal(activeNotebook, 1)) {
      return;
    }

    setIsGenerating(true);
    try {
      const effectiveOrient: 'landscape' | 'portrait' = includeTitleBanner
        ? targetOrientation
        : currentPageOrient;
      const pW = effectiveOrient === 'landscape' ? A4_LONG_PX : A4_SHORT_PX;
      const pH = effectiveOrient === 'landscape' ? A4_SHORT_PX : A4_LONG_PX;
      const targetLayerId = placeOnNewPage
        ? 'layer-1'
        : activeLayerId || activePage.layers?.[0]?.id || 'layer-1';
      const baseZ = placeOnNewPage ? 1 : getNextPageZOrder ? getNextPageZOrder(activePage) : 100;

      const result = await generateEditableInfographicObjects({
        title: topicTitle,
        style: selectedStyle,
        locale: isEl ? 'el' : 'en',
        pageWidth: pW,
        pageHeight: pH,
        startY: includeTitleBanner ? 28 : analysis.titleBottomY + 18,
        includeTitleBanner,
        overrideFontFamily: analysis.titleFontFamily,
        preferredArchetype: selectedArchetype,
        layerId: targetLayerId,
        baseZOrder: baseZ,
        onProgress: (msg) => showToast(msg),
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
          template: refPage.backgroundDataUrl ? 'grid' : refPage.template,
          paperColor: refPage.backgroundDataUrl ? undefined : refPage.paperColor,
          orientation: effectiveOrient,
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
        // Push an empty pre-insert Undo snapshot for the new page so 1-click Cmd+Z clears the imported objects cleanly!
        ctx.pushUndoSnapshot?.(
          { ...newPage, strokes: [], texts: [], images: [] },
          true
        );
        const nextNbs = (notebooksRef?.current || [latestNb]).map((nb: any) => {
          if (nb.id !== latestNb.id) return nb;
          const nextPages = [...nb.pages];
          nextPages.splice(insertIdx, 0, newPage);
          return { ...nb, updatedAt: new Date().toISOString(), pages: nextPages };
        });
        if (notebooksRef) notebooksRef.current = nextNbs;
        setNotebooks(nextNbs);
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
            ? `✨ Δημιουργήθηκε editable Infographic (${
                effectiveOrient === 'landscape' ? 'Οριζόντια' : 'Κάθετη'
              } σελίδα)!`
            : '✨ Created editable Infographic on a new page!'
        );
      } else {
        // Current page is empty -> apply desired orientation & insert with 100% 1-click Undo!
        if (suppressNextUndoRecordRef) suppressNextUndoRecordRef.current = false;
        updateActivePage(
          (page) => ({
            ...page,
            title: includeTitleBanner ? topicTitle.slice(0, 42) : page.title,
            orientation: effectiveOrient,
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
            ? `✨ Δημιουργήθηκε editable Infographic (${
                effectiveOrient === 'landscape' ? 'Οριζόντια' : 'Κάθετη'
              } • 1-κλικ Undo)!`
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

  const handleImportInfographicFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || isImportingInfographic || isGenerating) return;
    setIsImportingInfographic(true);
    setIsOpen(false);
    showToast(
      isEl
        ? '✨ Εισαγωγή & μετατροπή Infographic σε επεξεργάσιμη μορφή...'
        : '✨ Importing & converting Infographic to editable objects...'
    );
    try {
      const { decomposeInfographicFilePages } = await import(
        '../../stem-engines/ai/aiInfographicDecomposer'
      );
      const currentOrient: 'portrait' | 'landscape' =
        activePage.orientation === 'landscape' ? 'landscape' : 'portrait';
      const isPageCompletelyEmpty =
        (activePage.strokes?.length || 0) === 0 &&
        (activePage.images?.length || 0) === 0 &&
        (activePage.texts || []).filter((t) => (t.text || '').trim().length > 0).length === 0 &&
        !activePage.backgroundDataUrl &&
        !(activePage.worksheetBlocks && activePage.worksheetBlocks.length > 0);

      const placeFirstOnNewPage = !isPageCompletelyEmpty && Boolean(setNotebooks && activeNotebook);
      const targetLayerId = placeFirstOnNewPage ? 'layer-1' : activeLayerId;
      const baseZ = placeFirstOnNewPage
        ? 1
        : (activePage.images?.length || 0) +
          (activePage.strokes?.length || 0) +
          (activePage.texts?.length || 0) +
          1;
      const pageResults = await decomposeInfographicFilePages(
        file,
        currentOrient,
        targetLayerId,
        baseZ,
        (msg) => showToast(msg),
        4
      );
      const firstRes = pageResults[0];
      if (!firstRes) return;

      const extraNewPagesNeeded = placeFirstOnNewPage
        ? pageResults.length
        : Math.max(0, pageResults.length - 1);
      if (
        extraNewPagesNeeded > 0 &&
        checkPageLimitOrOpenModal &&
        !checkPageLimitOrOpenModal(activeNotebook, extraNewPagesNeeded)
      ) {
        return;
      }

      if ((placeFirstOnNewPage || pageResults.length > 1) && setNotebooks && activeNotebook) {
        const latestNb =
          (notebooksRef?.current || []).find((n: any) => n.id === activeNotebook.id) || activeNotebook;
        const refPage = latestNb.pages[activePageIndex] || activePage;
        const makeImportedPage = (r: typeof firstRes, idxOffset: number): NotePage => ({
          id: `page-${Date.now()}-${idxOffset}-${Math.random().toString(36).slice(2, 6)}`,
          title: r.inferredTitle || 'Infographic',
          template: refPage.backgroundDataUrl ? 'grid' : refPage.template,
          paperColor: refPage.backgroundDataUrl ? undefined : refPage.paperColor,
          orientation: r.desiredOrientation,
          layers: [
            { id: 'layer-1', name: isEl ? 'Σημειώσεις & Σχήματα' : 'Notes & Shapes', visible: true, locked: false, opacity: 1 },
            { id: 'layer-2', name: isEl ? 'Λύσεις / Προσθήκες' : 'Solutions / Notes', visible: true, locked: false, opacity: 1 },
          ],
          strokes: r.strokes,
          texts: r.texts,
          images: r.images,
          tapes: [],
        });

        const nextPages = [...latestNb.pages];
        let targetIdx = activePageIndex;
        if (placeFirstOnNewPage) {
          const insertIdx = Math.min(nextPages.length, activePageIndex + 1);
          const created = pageResults.map((r, i) => makeImportedPage(r, i));
          nextPages.splice(insertIdx, 0, ...created);
          targetIdx = insertIdx;
          ctx.pushUndoSnapshot?.(
            { ...created[0], strokes: [], texts: [], images: [] },
            true
          );
        } else {
          // Put page 1 onto the currently empty active page and insert pages 2..N right after it!
          ctx.pushUndoSnapshot?.(refPage, true);
          nextPages[activePageIndex] = {
            ...refPage,
            title: firstRes.inferredTitle || refPage.title,
            orientation: firstRes.desiredOrientation,
            strokes: [...refPage.strokes, ...firstRes.strokes],
            images: [...(refPage.images || []), ...firstRes.images],
            texts: [...(refPage.texts || []), ...firstRes.texts],
          };
          const trailing = pageResults.slice(1).map((r, i) => makeImportedPage(r, i + 1));
          if (trailing.length > 0) {
            nextPages.splice(activePageIndex + 1, 0, ...trailing);
          }
          targetIdx = activePageIndex;
        }

        const gap = typeof PAGE_GAP === 'number' ? PAGE_GAP : 32;
        let newTopY = 0;
        for (let i = 0; i < targetIdx && i < nextPages.length; i++) {
          newTopY += getPageLogicalHeight(nextPages[i]) + gap;
        }
        let nextTotalH = 0;
        nextPages.forEach((p: NotePage, idx: number) => {
          nextTotalH += getPageLogicalHeight(p) + (idx > 0 ? gap : 0);
        });
        if (totalDocumentHeightRef) totalDocumentHeightRef.current = nextTotalH;

        userEditedInSessionRef?.current?.add(latestNb.id);
        markNotebookMetaDirty?.(latestNb.id);
        const nextNbs = (notebooksRef?.current || [latestNb]).map((nb: any) =>
          nb.id === latestNb.id
            ? { ...nb, updatedAt: new Date().toISOString(), pages: nextPages }
            : nb
        );
        if (notebooksRef) notebooksRef.current = nextNbs;
        setNotebooks(nextNbs);
        setActivePageIndex?.(targetIdx);
        if (activeDrawingPageIndexRef) activeDrawingPageIndexRef.current = targetIdx;
        const z = zoomRef?.current || 1;
        applyPaperTransformDirect?.(z, 0, -newTopY * z, true);
      } else {
        if (suppressNextUndoRecordRef) suppressNextUndoRecordRef.current = false;
        updateActivePage(
          (page) => ({
            ...page,
            title: firstRes.inferredTitle || page.title,
            orientation: firstRes.desiredOrientation,
            strokes: [...page.strokes, ...firstRes.strokes],
            images: [...(page.images || []), ...firstRes.images],
            texts: [...(page.texts || []), ...firstRes.texts],
          }),
          true
        );
      }

      setSelectedTextId?.(null);
      setSelectedLassoTextIds?.([]);
      setSelectedStrokeIds?.([]);
      setEditingTextId?.(null);
      staticPageRenderCacheRef?.current?.clear();
      queueMicrotask(() => renderStaticSceneRef?.current?.(true));
      const totalCards = pageResults.reduce((s, r) => s + r.cardCount, 0);
      const totalImgs = pageResults.reduce((s, r) => s + r.illustrationCount, 0);
      const totalBlocks = pageResults.reduce((s, r) => s + r.blockCount, 0);
      const allNoAi = pageResults.every((r) => !r.usedAi);
      const cardsPart = totalCards > 0 ? `${totalCards} κάρτες • ` : '';
      const pagesPart = pageResults.length > 1 ? `${pageResults.length} σελίδες • ` : '';
      showToast(
        isEl
          ? `✅ Editable Infographic (${pagesPart}${cardsPart}${totalImgs} διάφανες εικόνες • ${totalBlocks} κείμενα${
              allNoAi ? ' • χωρίς AI' : ''
            } • ${firstRes.desiredOrientation === 'landscape' ? 'Οριζόντια' : 'Κάθετη'} σελίδα)!`
          : `✅ Editable Infographic (${totalImgs} transparent images • ${totalBlocks} texts)!`
      );
    } catch (err: any) {
      showToast(
        `⚠️ ${
          err?.message ||
          (isEl
            ? 'Αδυναμία μετατροπής Infographic — δοκίμασε ξανά.'
            : 'Could not convert Infographic — please try again.')
        }`
      );
    } finally {
      setIsImportingInfographic(false);
    }
  };

  return (
    <>
      <input
        ref={importInfographicInputRef}
        type="file"
        accept="application/pdf,.pdf,image/*,.png,.jpg,.jpeg,.webp"
        className="hidden"
        onChange={handleImportInfographicFileChange}
      />
      <button
        ref={btnRef}
        type="button"
        data-popover-trigger="infographic"
        data-rich-tip="tool-infographic"
        onClick={handleTogglePopover}
        className={`p-1.5 xl:p-2 rounded-lg transition cursor-pointer ${
          isOpen || isGenerating || isImportingInfographic
            ? 'bg-[#234978] text-white shadow-xs'
            : hasSelectedText
            ? 'text-[#234978] hover:bg-[#ece7dc]'
            : 'text-[#475569] hover:bg-[#ece7dc] hover:text-[#234978]'
        }`}
        aria-label={isEl ? 'AI Infographic & Animation' : 'AI Infographic & Animation'}
      >
        {isGenerating || isImportingInfographic ? (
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
            data-ui-panel="true"
            onPointerDown={(e) => e.stopPropagation()}
            onWheel={(e) => e.stopPropagation()}
            style={{
              top: popoverPos.top,
              left: popoverPos.left,
              transformOrigin: `${popoverPos.originX}px 0px`,
              backdropFilter: 'blur(24px) saturate(190%)',
              WebkitBackdropFilter: 'blur(24px) saturate(190%)',
              opacity: popoverEntered ? 1 : 0,
              transform: popoverSettled
                ? undefined
                : popoverEntered
                  ? 'translate3d(0, 0, 0) scale(1)'
                  : 'translate3d(0, -8px, 0) scale(0.94)',
              transition: popoverSettled
                ? undefined
                : 'opacity 200ms cubic-bezier(0.22, 1, 0.36, 1), transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
            className="fixed z-[120] w-[312px] rounded-2xl ipados-liquid-glass bg-[#fdfbf7]/36 border border-white/85 shadow-[0_18px_46px_-10px_rgba(27,42,74,0.22),0_4px_16px_-4px_rgba(27,42,74,0.08),inset_0_1px_1px_rgba(255,255,255,0.95)] ring-1 ring-black/5 p-3 text-[#1b2a4a]"
          >
            {/* 2-Tab Dropdown Switcher: Infographic | Animation */}
            <div className="grid grid-cols-2 gap-1 p-1 mb-2.5 rounded-lg bg-[#ece7dc]/52 border border-white/75">
              <button
                type="button"
                onClick={() => setActiveTab('infographic')}
                className={`flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-bold transition cursor-pointer ${
                  activeTab === 'infographic'
                    ? 'bg-[#1b2a4a] text-white shadow-xs'
                    : 'text-[#475569] hover:text-[#1b2a4a]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Infographic</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('animation')}
                className={`flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-bold transition cursor-pointer ${
                  activeTab === 'animation'
                    ? 'bg-[#1b2a4a] text-white shadow-xs'
                    : 'text-[#475569] hover:text-[#1b2a4a]'
                }`}
              >
                <Play className="w-3.5 h-3.5" />
                <span>Animation</span>
              </button>
            </div>

            {/* Topic Input Row */}
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-[10px] font-bold tracking-wider text-slate-500">
                {isEl ? 'ΘΕΜΑ / ΤΙΤΛΟΣ' : 'TOPIC / TITLE'}
              </span>
              {activeTab === 'infographic' && (() => {
                const staysOnPage =
                  analysis.isEmptyPage &&
                  (analysis.selectedTitleTextIds.length === 0 ||
                    (activePage.orientation === 'landscape' ? 'landscape' : 'portrait') ===
                      targetOrientation);
                return (
                  <span
                    className={`px-1.5 py-0.5 rounded-[5px] text-[10px] font-semibold ${
                      staysOnPage
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                        : 'bg-amber-50 text-amber-800 border border-amber-200/80'
                    }`}
                  >
                    {staysOnPage
                      ? isEl
                        ? 'Σε αυτή τη σελίδα'
                        : 'On this page'
                      : isEl
                      ? '+ Νέα σελίδα'
                      : '+ New page'}
                  </span>
                );
              })()}
            </div>

            <div className="mb-2.5">
              <input
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && customTitle.trim() && !isGenerating) {
                    if (activeTab === 'infographic') handleGenerate();
                    else handleGenerateAnimation();
                  }
                }}
                placeholder={
                  activeTab === 'infographic'
                    ? isEl
                      ? 'π.χ. Βάσεις, 1ος Νόμος Νεύτωνα...'
                      : 'e.g. Bases, Newton’s 1st Law...'
                    : isEl
                    ? 'π.χ. Στάσιμο Κύμα, Ταλάντωση, Βρασμός...'
                    : 'e.g. Standing Wave, Oscillation, Boiling...'
                }
                disabled={isGenerating}
                className="w-full px-2.5 py-1.5 rounded-lg bg-white/65 border border-white/85 text-xs font-semibold text-[#1b2a4a] focus:bg-white/90 focus:outline-none focus:border-[#234978] shadow-2xs"
              />
            </div>

            {activeTab === 'infographic' ? (
              <>
                {/* Page Orientation & Pedagogical Archetype Controls */}
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-[10px] font-bold tracking-wider text-slate-600">
                    {isEl ? 'ΣΕΛΙΔΑ & ΔΟΜΗ' : 'PAGE & LAYOUT'}
                  </span>
                  <div className="grid grid-cols-2 gap-0.5 p-0.5 rounded-md bg-[#ece7dc]/55 border border-white/75">
                    <button
                      type="button"
                      disabled={isGenerating}
                      onClick={() => setTargetOrientation('landscape')}
                      className={`px-2 py-0.5 rounded-[4px] text-[10.5px] font-bold transition cursor-pointer ${
                        targetOrientation === 'landscape'
                          ? 'bg-[#1b2a4a] text-white shadow-2xs'
                          : 'text-[#475569] hover:text-[#1b2a4a]'
                      }`}
                    >
                      {isEl ? 'Οριζόντια' : 'Landscape'}
                    </button>
                    <button
                      type="button"
                      disabled={isGenerating}
                      onClick={() => setTargetOrientation('portrait')}
                      className={`px-2 py-0.5 rounded-[4px] text-[10.5px] font-bold transition cursor-pointer ${
                        targetOrientation === 'portrait'
                          ? 'bg-[#1b2a4a] text-white shadow-2xs'
                          : 'text-[#475569] hover:text-[#1b2a4a]'
                      }`}
                    >
                      {isEl ? 'Κάθετη' : 'Portrait'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-1 mb-2.5">
                  {(
                    [
                      { id: 'auto', el: 'Αυτόματη', en: 'Auto' },
                      { id: 'process', el: 'Στάδια →', en: 'Flow →' },
                      { id: 'comparison', el: 'Σύγκριση', en: 'Compare' },
                      { id: 'concept_grid', el: '4 Κάρτες', en: '4 Cards' },
                    ] as Array<{ id: InfographicArchetype; el: string; en: string }>
                  ).map((arch) => {
                    const active = selectedArchetype === arch.id;
                    return (
                      <button
                        key={arch.id}
                        type="button"
                        disabled={isGenerating}
                        onClick={() => setSelectedArchetype(arch.id)}
                        className={`py-1 px-1 rounded-md border text-[10.5px] font-bold transition cursor-pointer text-center truncate ${
                          active
                            ? 'bg-[#234978]/14 border-[#234978] text-[#1b2a4a]'
                            : 'bg-white/55 border-white/80 text-[#475569] hover:bg-white/85 hover:text-[#1b2a4a]'
                        }`}
                      >
                        {isEl ? arch.el : arch.en}
                      </button>
                    );
                  })}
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
                            ? 'bg-[#234978]/12 border-[#234978] shadow-xs'
                            : 'bg-white/55 border-white/80 hover:bg-white/85'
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

                <div className="my-2.5 flex items-center gap-2">
                  <div className="h-px flex-1 bg-[#dfd8cb]/80" />
                  <span className="text-[10px] font-semibold text-slate-400">
                    {isEl ? 'ή' : 'or'}
                  </span>
                  <div className="h-px flex-1 bg-[#dfd8cb]/80" />
                </div>

                <button
                  type="button"
                  disabled={isGenerating || isImportingInfographic}
                  onClick={() => importInfographicInputRef.current?.click()}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white/62 hover:bg-white/90 disabled:opacity-50 border border-white/85 text-[#1b2a4a] text-xs font-bold transition cursor-pointer shadow-2xs"
                  title={
                    isEl
                      ? 'Άνοιξε έτοιμο Infographic (PDF ή Εικόνα) — μετατρέπει τα κείμενα σε επεξεργάσιμα Text boxes (0 AI σε ψηφιακά PDF!)'
                      : 'Import a ready-made Infographic (PDF or Image) and convert its text into editable Text boxes'
                  }
                >
                  <Upload className="w-3.5 h-3.5 text-[#234978]" />
                  <span>
                    {isEl
                      ? 'Εισαγωγή Infographic (PDF / Εικόνα)'
                      : 'Import Infographic (PDF / Image)'}
                  </span>
                </button>
              </>
            ) : (
              <>
                {/* Native 120Hz Simulation Match + Clarifying Variant Chips */}
                {nativeMatch ? (
                  <div className="mb-3 p-2.5 rounded-lg bg-emerald-50/75 border border-emerald-200/90 space-y-2">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-800">
                        <Zap className="w-3.5 h-3.5 shrink-0" />
                        <span>{isEl ? 'Έτοιμη Προσομοίωση!' : 'Native Sim Available!'}</span>
                      </span>
                      <span className="text-[10px] font-semibold text-emerald-700 truncate">
                        {isEl ? nativeMatch.nameEl : nativeMatch.nameEn}
                      </span>
                    </div>

                    {nativeMatch.variants.length > 0 && (
                      <div>
                        <div className="text-[10px] font-semibold text-emerald-900/80 mb-1">
                          {isEl ? 'Επίλεξε διάταξη:' : 'Choose setup:'}
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {nativeMatch.variants.map((v) => {
                            const active = selectedVariantId === v.id;
                            return (
                              <button
                                key={v.id}
                                type="button"
                                onClick={() => setSelectedVariantId(v.id)}
                                className={`px-2 py-1 rounded-[5px] text-[10.5px] font-semibold border transition cursor-pointer ${
                                  active
                                    ? 'bg-[#1b2a4a] text-white border-[#1b2a4a]'
                                    : 'bg-white/90 text-[#1b2a4a] border-emerald-200 hover:bg-white'
                                }`}
                              >
                                {isEl ? v.labelEl : v.labelEn}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={handleInsertPresetAnimation}
                      className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition cursor-pointer shadow-xs"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>
                        {isEl
                          ? 'Εισαγωγή Έτοιμου Animation (0 tokens)'
                          : 'Insert Instant Animation (0 tokens)'}
                      </span>
                    </button>
                  </div>
                ) : !customTitle.trim() ? (
                  <div className="mb-3">
                    <div className="text-[10px] font-bold tracking-wider text-slate-500 mb-1.5">
                      {isEl ? 'ΓΡΗΓΟΡΕΣ ΙΔΕΕΣ' : 'QUICK IDEAS'}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(isEl
                        ? ['Στάσιμο Κύμα', 'Κύκλος Νερού', 'Οξείδωση', 'Ταλάντωση']
                        : ['Standing Wave', 'Water Cycle', 'Oxidation', 'Oscillation']
                      ).map((idea) => (
                        <button
                          key={idea}
                          type="button"
                          onClick={() => setCustomTitle(idea)}
                          className="px-2 py-1 rounded-[5px] bg-white/80 hover:bg-white border border-[#dfd8cb] text-[11px] font-semibold text-[#1b2a4a] transition cursor-pointer"
                        >
                          {idea}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                {/* Saved Favorite Animations (0-token instant launch!) */}
                {favoriteAnimations.length > 0 && (
                  <div className="mb-3">
                    <div className="flex items-center gap-1 text-[10px] font-bold tracking-wider text-slate-500 mb-1.5">
                      <Heart className="w-3 h-3 fill-rose-500 text-rose-500" />
                      <span>{isEl ? 'ΑΓΑΠΗΜΕΝΑ ANIMATIONS' : 'FAVORITE ANIMATIONS'}</span>
                    </div>
                    <div className="max-h-[120px] overflow-y-auto space-y-1 pr-0.5">
                      {favoriteAnimations.map((fav) => (
                        <div
                          key={fav.id}
                          className="flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg bg-white/75 hover:bg-white border border-[#dfd8cb]/90 transition"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              insertAnimationOnActivePage(fav);
                              setIsOpen(false);
                            }}
                            className="flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer"
                            title={fav.subtitle || fav.title}
                          >
                            <Play className="w-3 h-3 text-[#234978] shrink-0" />
                            <span className="text-[11.5px] font-semibold text-[#1b2a4a] truncate">
                              {fav.title}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={(ev) => {
                              ev.stopPropagation();
                              setFavoriteAnimations(removeFavoriteAiAnimationById(fav.id));
                              window.dispatchEvent(new CustomEvent('eb-fav-animations-changed'));
                            }}
                            className="p-0.5 rounded hover:bg-red-50 text-slate-400 hover:text-red-500 transition cursor-pointer shrink-0"
                            title={isEl ? 'Διαγραφή από τα Αγαπημένα' : 'Remove from Favorites'}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  disabled={isGenerating || !customTitle.trim()}
                  onClick={() => handleGenerateAnimation()}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#1b2a4a] hover:bg-[#234978] disabled:opacity-50 text-white text-xs font-bold transition cursor-pointer shadow-xs"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{isEl ? 'Δημιουργία Animation...' : 'Creating Animation...'}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        {nativeMatch
                          ? isEl
                            ? 'Ή Δημιουργία AI Animation'
                            : 'Or Create AI Animation'
                          : isEl
                          ? 'Δημιουργία AI Animation'
                          : 'Create AI Animation'}
                      </span>
                    </>
                  )}
                </button>
              </>
            )}
          </div>,
          document.body
        )}
    </>
  );
};
