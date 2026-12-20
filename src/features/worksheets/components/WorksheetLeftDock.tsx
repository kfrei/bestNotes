import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bookmark,
  Check,
  CheckSquare,
  ClipboardList,
  ClipboardPaste,
  Copy,
  ExternalLink,
  FileText,
  FileUp,
  GripVertical,
  Heart,
  LineChart,
  ListChecks,
  Loader2,
  PenTool,
  Puzzle,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Table2,
  Trash2,
  Type,
  Upload,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  createDefaultClozeBlock,
  createDefaultDataTableBlock,
  createDefaultGraphBlock,
  createDefaultHypothesisPuzzleBlock,
  createDefaultMultipleChoiceBlock,
  createDefaultRichMediaBlock,
  createDefaultSectionHeaderBlock,
  createDefaultSketchPadBlock,
  createDefaultStudentUploadBlock,
  createDefaultTableGraphBlock,
  createDefaultTrueFalseBlock,
  createDefaultVariableControlBlock,
  createDefaultYouTubeBlock,
  type DataTableWorksheetBlock,
  type WorksheetBlockKind,
  type WorksheetBlockObject,
} from '../types';
import { isWorksheetSoundMuted, setWorksheetSoundMuted } from '../worksheetAudioFeedback';
import {
  buildLivePdfShareUrl,
  publishNotebookToLivePdfCloud,
} from '../../livePdf/livePdfCloudService';
import { copyShareUrlToClipboard } from '../../share/deepLinkSharing';
import {
  cloneWorksheetBlockForInsert,
  cloneWorksheetBlocksForPaste,
  deriveWorksheetBlockLabel,
  getCopiedWorksheetBlocks,
  loadFavoriteWorksheetBlocks,
  removeFavoriteWorksheetBlock,
  subscribeCopiedWorksheetBlock,
  subscribeFavoriteWorksheetBlocks,
  type FavoriteWorksheetBlockItem,
} from '../favoriteWorksheetBlocksStore';
import {
  getWorksheetStudentPreviewMode,
  setWorksheetStudentPreviewMode,
} from './PageWorksheetBlocksOverlay';
import { getActiveCanvasLocale } from '../../../i18n/canvasLocale';
import { getPageLogicalHeight, getPageLogicalWidth, type Notebook } from '../../../types/note';
import type { EditorTopToolbarCtx } from '../../../components/toolbar/EditorTopToolbar';
import {
  getMonotonicIsoTimestamp,
  markNotebookMetaDirty,
  saveUserEditedSessionIds,
} from '../../../services/storage';
import {
  buildWorksheetPagesFromDrafts,
  countGeneratedWorksheetBlocks,
} from '../importer/worksheetNotebookBuilder';
import type { ScenarioTemplateApplyParams } from '../importer/AiWorksheetGenerateForm';
import { buildScenarioFromTemplate } from '../flow/scenarioTemplates';
import { buildInitialFlowRowsFromNotebook } from '../flow/worksheetFlowHelpers';
import { getPedagogicalStrategySpec } from '../pedagogicalStrategies';
import type { WorksheetDraftItem, WorksheetImportOptions } from '../importer/types';
import {
  getWorksheetBgState,
  subscribeWorksheetBg,
  type BgJobStatus,
} from '../../../stem-engines/ai/aiBackgroundJobsStore';

const LazyWorksheetImportPreviewModal = React.lazy(
  () => import('../importer/WorksheetImportPreviewModal')
);

export interface WorksheetLeftDockProps {
  ctx: EditorTopToolbarCtx;
  onClose: () => void;
}

const DOCK_POS_STORAGE_KEY = 'explainboards_worksheet_dock_pos_v2';
const DOCK_WIDTH = 228;

export const WorksheetLeftDock: React.FC<WorksheetLeftDockProps> = ({ ctx, onClose }) => {
  const {
    activeLayerId,
    activePage,
    getNextPageZOrder,
    showToast,
    suppressNextUndoRecordRef,
    updateActivePage,
  } = ctx;

  const locale = getActiveCanvasLocale() === 'el' ? 'el' : 'en';
  const isEl = locale === 'el';

  const [studentPreview, setStudentPreview] = useState<boolean>(() => getWorksheetStudentPreviewMode());
  const [muted, setMuted] = useState<boolean>(() => isWorksheetSoundMuted());
  const [isPublishingLive, setIsPublishingLive] = useState(false);
  const [publishedUrl, setPublishedUrl] = useState<string>(() =>
    ctx.activeNotebook?.livePdfSlug ? buildLivePdfShareUrl(ctx.activeNotebook) : ''
  );
  const [copiedLinkFlash, setCopiedLinkFlash] = useState(false);
  const [favorites, setFavorites] = useState<FavoriteWorksheetBlockItem[]>(() =>
    loadFavoriteWorksheetBlocks()
  );
  const [copiedBlocks, setCopiedBlocks] = useState<WorksheetBlockObject[]>(() =>
    getCopiedWorksheetBlocks()
  );
  const [bgWsStatus, setBgWsStatus] = useState<{ generate: BgJobStatus; import: BgJobStatus }>(() => ({
    generate: getWorksheetBgState('generate').status,
    import: getWorksheetBgState('import').status,
  }));

  useEffect(() => {
    const sync = () =>
      setBgWsStatus({
        generate: getWorksheetBgState('generate').status,
        import: getWorksheetBgState('import').status,
      });
    sync();
    return subscribeWorksheetBg(sync);
  }, []);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importModalMode, setImportModalMode] = useState<'import' | 'generate'>('import');

  useEffect(() => {
    const unsubFavs = subscribeFavoriteWorksheetBlocks(() =>
      setFavorites(loadFavoriteWorksheetBlocks())
    );
    const unsubClip = subscribeCopiedWorksheetBlock(() =>
      setCopiedBlocks(getCopiedWorksheetBlocks())
    );
    return () => {
      unsubFavs();
      unsubClip();
    };
  }, []);
  const [dockPos, setDockPos] = useState<{ x: number; y: number }>(() => {
    if (typeof window === 'undefined') return { x: 12, y: 104 };
    try {
      const saved = localStorage.getItem(DOCK_POS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed?.x === 'number' && typeof parsed?.y === 'number') {
          return {
            x: Math.max(8, Math.min(window.innerWidth - DOCK_WIDTH - 8, parsed.x)),
            y: Math.max(76, Math.min(window.innerHeight - 160, parsed.y)),
          };
        }
      }
    } catch {
      // ignore
    }
    return { x: 12, y: 104 };
  });

  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    lastPos?: { x: number; y: number };
  } | null>(null);

  // Smart exact shift: when the dock sits on the left side, shift the centered page right
  // by the exact amount needed to clear the dock (up to hugging the right edge with 12px margin),
  // leaving zero wasted space on the right and never adding excess left whitespace.
  useEffect(() => {
    const applyExactShift = () => {
      const wsEl = document.querySelector('[data-editor-workspace="true"]') as HTMLElement | null;
      if (!wsEl) return;
      wsEl.style.transition = 'padding-left 180ms ease';
      if (window.innerWidth < 760 || dockPos.x > 160) {
        wsEl.style.paddingLeft = '';
        return;
      }
      const wsW = wsEl.clientWidth || window.innerWidth;
      const firstChild = wsEl.firstElementChild as HTMLElement | null;
      const measuredW = firstChild ? firstChild.getBoundingClientRect().width : 0;
      const fallbackW = activePage
        ? getPageLogicalWidth(activePage) * (ctx.zoomRef?.current || 1)
        : 794;
      const renderedPageW = measuredW > 120 ? measuredW : fallbackW;

      const naturalMargin = Math.max(0, (wsW - renderedPageW) / 2);
      const dockRightEdge = dockPos.x + DOCK_WIDTH + 12;
      const desiredShift = Math.max(0, dockRightEdge - naturalMargin);
      // Allow shifting right all the way until the page hugs the right edge (12px margin)
      const maxShift = Math.max(0, naturalMargin - 12);
      const shift = Math.min(desiredShift, maxShift);
      // In a justify-center flex container, paddingLeft shifts the centered child by paddingLeft / 2
      const neededPadding = shift > 1 ? Math.round(shift * 2) : 0;
      wsEl.style.paddingLeft = neededPadding > 0 ? `${neededPadding}px` : '';
    };
    applyExactShift();
    const rafId = window.requestAnimationFrame(applyExactShift);
    const wsEl = document.querySelector('[data-editor-workspace="true"]') as HTMLElement | null;
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(applyExactShift) : null;
    if (ro && wsEl) {
      ro.observe(wsEl);
      if (wsEl.firstElementChild) ro.observe(wsEl.firstElementChild);
    }
    window.addEventListener('resize', applyExactShift);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('resize', applyExactShift);
    };
  }, [activePage, ctx.zoom, ctx.zoomRef, dockPos.x]);

  // Clean up workspace padding and student preview mode on unmount
  useEffect(() => {
    return () => {
      const wsEl = document.querySelector('[data-editor-workspace="true"]') as HTMLElement | null;
      if (wsEl) wsEl.style.paddingLeft = '';
      setWorksheetStudentPreviewMode(false);
    };
  }, []);

  const handleTogglePreview = (nextStudent: boolean) => {
    setStudentPreview(nextStudent);
    setWorksheetStudentPreviewMode(nextStudent);
  };

  const handlePublishWorksheetLivePdf = async () => {
    const nb = ctx.activeNotebook;
    if (!nb) return;
    if (!ctx.currentUser?.uid) {
      showToast?.(
        isEl
          ? '🔐 Συνδέσου πρώτα στον λογαριασμό σου για να δημιουργήσεις link διανομής Live PDF.'
          : '🔐 Please sign in first to publish a Live PDF student link.'
      );
      return;
    }
    setIsPublishingLive(true);
    try {
      const res = await publishNotebookToLivePdfCloud({
        ownerUid: ctx.currentUser.uid,
        notebook: nb,
        deviceId: ctx.deviceIdRef?.current || 'ws-dock',
      });
      setPublishedUrl(res.shareUrl);
      ctx.setNotebooks?.((prev: any[]) =>
        prev.map((item) =>
          item.id === nb.id
            ? {
                ...item,
                livePdfId: res.livePdfId,
                livePdfSlug: res.livePdfSlug,
                livePdfPublishedAt: res.livePdfPublishedAt,
              }
            : item
        )
      );
      await copyShareUrlToClipboard(res.shareUrl);
      setCopiedLinkFlash(true);
      window.setTimeout(() => setCopiedLinkFlash(false), 2000);
      showToast?.(
        isEl
          ? `🔗 Το link Μαθητή δημοσιεύτηκε & αντιγράφηκε: ${res.shareUrl}`
          : `🔗 Student Live PDF link published & copied: ${res.shareUrl}`
      );
    } catch {
      showToast?.(
        isEl
          ? '⚠️ Αδυναμία δημοσίευσης Live PDF αυτή τη στιγμή. Δοκίμασε ξανά.'
          : '⚠️ Could not publish Live PDF right now. Please try again.'
      );
    } finally {
      setIsPublishingLive(false);
    }
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    setWorksheetSoundMuted(next);
  };

  const handlePasteCopiedBlocks = () => {
    if (!activePage || !updateActivePage || copiedBlocks.length === 0) return;
    if (studentPreview) {
      handleTogglePreview(false);
    }
    const pW = getPageLogicalWidth(activePage);
    const pH = getPageLogicalHeight(activePage);
    const existing = activePage.worksheetBlocks || [];
    const layerId = activeLayerId || activePage.layers?.[0]?.id || 'layer-1';
    const pasted = cloneWorksheetBlocksForPaste(copiedBlocks, existing, pW, pH, layerId);
    if (pasted.length === 0) return;

    if (suppressNextUndoRecordRef) suppressNextUndoRecordRef.current = false;
    updateActivePage(
      (p) => ({
        ...p,
        worksheetBlocks: [...(p.worksheetBlocks || []), ...pasted],
      }),
      true
    );
    showToast?.(
      pasted.length > 1
        ? isEl
          ? `📋 Έγινε επικόλληση ${pasted.length} αντικειμένων.`
          : `📋 Pasted ${pasted.length} worksheet blocks.`
        : isEl
        ? '📋 Έγινε επικόλληση του αντιγραμμένου αντικειμένου.'
        : '📋 Pasted copied worksheet block.'
    );
  };

  const handleInsertClonedBlock = (source: WorksheetBlockObject, toastEl: string, toastEn: string) => {
    if (!activePage || !updateActivePage) return;
    if (studentPreview) {
      handleTogglePreview(false);
    }
    const pW = getPageLogicalWidth(activePage);
    const pH = getPageLogicalHeight(activePage);
    const existing = activePage.worksheetBlocks || [];
    const offset = (existing.length % 4) * 32;
    const x = Math.round(Math.max(36, Math.min(pW - source.width - 20, 60 + offset)));
    const y = Math.round(Math.max(96, Math.min(pH - 220, 140 + existing.length * 145)));
    const layerId = activeLayerId || activePage.layers?.[0]?.id || 'layer-1';
    const zOrder = getNextPageZOrder ? getNextPageZOrder(activePage) : 130;
    const cloned = cloneWorksheetBlockForInsert(source, x, y, existing, layerId, zOrder);

    if (suppressNextUndoRecordRef) suppressNextUndoRecordRef.current = false;
    updateActivePage(
      (p) => ({
        ...p,
        worksheetBlocks: [...(p.worksheetBlocks || []), cloned],
      }),
      true
    );
    showToast?.(isEl ? toastEl : toastEn);
  };

  const handleConfirmWorksheetDocImport = (
    drafts: WorksheetDraftItem[],
    docTitle: string,
    options: WorksheetImportOptions
  ): boolean => {
    try {
      const nbId = ctx.activeNotebookLiveRef?.current?.id || ctx.activeNotebook?.id;
      const allNbs: Notebook[] = ctx.notebooksRef?.current || [];
      const curNb = allNbs.find((n) => n.id === nbId) || ctx.activeNotebook;
      if (!curNb) {
        showToast?.(isEl ? '⚠️ Δεν βρέθηκε ενεργό τετράδιο για εισαγωγή.' : '⚠️ No active notebook found.');
        return false;
      }

      if (studentPreview) {
        handleTogglePreview(false);
      }

      const firstPg = curNb.pages?.[0];
      const isSingleEmptyPage =
        curNb.pages?.length === 1 &&
        (firstPg?.strokes?.length || 0) === 0 &&
        (firstPg?.worksheetBlocks?.length || 0) === 0 &&
        (firstPg?.texts?.length || 0) === 0 &&
        (firstPg?.images?.length || 0) === 0 &&
        !firstPg?.backgroundDataUrl;

      const startPageNum = isSingleEmptyPage ? 1 : (curNb.pages?.length || 0) + 1;
      const generatedPages = buildWorksheetPagesFromDrafts(
        drafts,
        options,
        firstPg?.template || 'grid',
        firstPg?.paperColor,
        startPageNum
      );
      if (generatedPages.length === 0) {
        showToast?.(
          isEl
            ? '⚠️ Δεν δημιουργήθηκαν στοιχεία από την προεπισκόπηση — έλεγξε ότι υπάρχουν ενεργά στοιχεία.'
            : '⚠️ No worksheet blocks could be built from the selected items.'
        );
        return false;
      }

      const totalBlocks = countGeneratedWorksheetBlocks(generatedPages);

      // Default AI & imported scenarios to Continuous Flow Page (1-click toggle back to A4 Pages anytime)
      const nextPages = isSingleEmptyPage
        ? generatedPages
        : [...curNb.pages, ...generatedPages];

      const isDefaultTitle = /^(?:νέα\s+σημείωση|φύλλο\s+εργασίας|σενάριο|χωρίς\s+τίτλο|untitled|new\s+note)/i.test(
        (curNb.title || '').trim()
      );
      const nextTitle = isSingleEmptyPage && isDefaultTitle && docTitle ? docTitle.slice(0, 80) : curNb.title;
      const remoteTs = ctx.remoteUpdatedAtMapRef?.current?.get(curNb.id);
      const draftNb: Notebook = {
        ...curNb,
        title: nextTitle,
        updatedAt: getMonotonicIsoTimestamp(curNb.updatedAt, remoteTs),
        pages: nextPages,
      };
      const updatedNb: Notebook = {
        ...draftNb,
        worksheetLayoutMode: curNb.worksheetLayoutMode || 'flow-page',
        worksheetFlowRows: buildInitialFlowRowsFromNotebook(draftNb),
      };
      const targetPageIndex = isSingleEmptyPage ? 0 : curNb.pages.length;

      const hasInAll = allNbs.some((n) => n.id === curNb.id);
      const nextList = hasInAll
        ? allNbs.map((n) => (n.id === curNb.id ? updatedNb : n))
        : [...allNbs, updatedNb];
      if (ctx.notebooksRef) ctx.notebooksRef.current = nextList;
      if (ctx.activeNotebookLiveRef) ctx.activeNotebookLiveRef.current = updatedNb;
      markNotebookMetaDirty(curNb.id);
      if (ctx.userEditedInSessionRef?.current) {
        ctx.userEditedInSessionRef.current.add(curNb.id);
        saveUserEditedSessionIds(ctx.userEditedInSessionRef.current);
      }
      ctx.setNotebooks?.(nextList);
      ctx.setIsDirty?.(true);
      ctx.setSyncStatus?.('dirty');
      ctx.setActivePageIndex?.(targetPageIndex);
      if (ctx.activeDrawingPageIndexRef) ctx.activeDrawingPageIndexRef.current = targetPageIndex;
      if (ctx.activePageIndexLiveRef) ctx.activePageIndexLiveRef.current = targetPageIndex;
      if (typeof (ctx as any).scrollToPageIndex === 'function') {
        window.setTimeout(() => (ctx as any).scrollToPageIndex?.(targetPageIndex), 60);
      }
      if (ctx.currentUser?.uid) {
        ctx.pushNotebookToCloudTracked?.(ctx.currentUser.uid, updatedNb);
      }

      showToast?.(
        isEl
          ? `📄 Δημιουργήθηκαν ${generatedPages.length} σελίδες (${totalBlocks} διαδραστικά στοιχεία) από «${docTitle}»!`
          : `📄 Created ${generatedPages.length} pages (${totalBlocks} interactive blocks) from "${docTitle}"!`
      );
      return true;
    } catch (err: any) {
      console.error('[WorksheetImport] Failed to insert generated pages:', err);
      showToast?.(
        isEl
          ? `⚠️ Σφάλμα εισαγωγής: ${err?.message || 'Δοκίμασε ξανά.'}`
          : `⚠️ Import error: ${err?.message || 'Please try again.'}`
      );
      return false;
    }
  };

  const handleApplyScenarioTemplate = (params: ScenarioTemplateApplyParams) => {
    const allNbs: Notebook[] = ctx.notebooksRef?.current || [];
    const curNb: Notebook | undefined =
      ctx.activeNotebookLiveRef?.current ||
      allNbs.find((n) => n.id === ctx.activeNotebook?.id) ||
      ctx.activeNotebook;
    if (!curNb || !ctx.setNotebooks) return;

    const firstPg = curNb.pages?.[0];
    const layerId = firstPg?.layers?.[0]?.id || 'layer-1';
    const { blocks, flowRows } = buildScenarioFromTemplate({
      strategy: params.strategy,
      mode: params.mode,
      workMode: params.workMode,
      targetSkills: params.targetSkills,
      locale,
      layerId,
    });

    const strategySpec = getPedagogicalStrategySpec(params.strategy);
    const isDefaultTitle = /^(?:νέα\s+σημείωση|φύλλο\s+εργασίας|σενάριο|χωρίς\s+τίτλο|untitled|new\s+note)/i.test(
      (curNb.title || '').trim()
    );
    const nextTitle =
      params.topic ||
      (isDefaultTitle && strategySpec ? strategySpec.labelEl : curNb.title);

    const nextPages = curNb.pages.map((p, idx) =>
      idx === 0
        ? { ...p, worksheetBlocks: [...(p.worksheetBlocks || []), ...blocks] }
        : p
    );
    const existingRows = curNb.worksheetFlowRows || [];
    const updatedNb: Notebook = {
      ...curNb,
      title: nextTitle.slice(0, 80),
      worksheetLayoutMode: 'flow-page',
      worksheetFlowRows: [...existingRows, ...flowRows],
      updatedAt: getMonotonicIsoTimestamp(curNb.updatedAt),
      pages: nextPages,
    };

    const nextList = allNbs.some((n) => n.id === curNb.id)
      ? allNbs.map((n) => (n.id === curNb.id ? updatedNb : n))
      : [...allNbs, updatedNb];
    if (ctx.notebooksRef) ctx.notebooksRef.current = nextList;
    if (ctx.activeNotebookLiveRef) ctx.activeNotebookLiveRef.current = updatedNb;
    markNotebookMetaDirty(curNb.id);
    if (ctx.userEditedInSessionRef?.current) {
      ctx.userEditedInSessionRef.current.add(curNb.id);
      saveUserEditedSessionIds(ctx.userEditedInSessionRef.current);
    }
    ctx.setNotebooks(nextList);
    showToast?.(
      isEl
        ? `✨ Εφαρμόστηκε το template «${strategySpec?.shortLabelEl || 'Σενάριο'}» σε Ενιαία Σελίδα!`
        : `✨ Applied "${strategySpec?.shortLabelEl || 'Scenario'}" template in Flow Page!`
    );
  };

  const handleInsertBlock = (kind: WorksheetBlockKind) => {
    if (!activePage || !updateActivePage) return;
    // Switch back to Teacher mode if user inserts a new block while previewing Student mode
    if (studentPreview) {
      handleTogglePreview(false);
    }

    const pW = getPageLogicalWidth(activePage);
    const pH = getPageLogicalHeight(activePage);
    const existing = activePage.worksheetBlocks || [];
    const offset = (existing.length % 4) * 36;
    const x = Math.round(Math.max(36, Math.min(pW - 580, (pW - 560) / 2)));
    const y = Math.round(Math.max(96, Math.min(pH - 260, 140 + existing.length * 165 + (offset % 40))));
    const layerId = activeLayerId || activePage.layers?.[0]?.id || 'layer-1';
    const zOrder = getNextPageZOrder ? getNextPageZOrder(activePage) : 130;

    let newBlock: WorksheetBlockObject;
    if (kind === 'section-header') {
      newBlock = createDefaultSectionHeaderBlock(locale, Math.max(36, Math.round(pW * 0.06)), y, layerId, zOrder);
    } else if (kind === 'data-table') {
      newBlock = createDefaultDataTableBlock(locale, Math.max(36, Math.round(pW * 0.06)), y, layerId, zOrder);
    } else if (kind === 'graph') {
      const latestTable = [...existing]
        .reverse()
        .find((b): b is DataTableWorksheetBlock => b.kind === 'data-table');
      const gx = latestTable ? Math.min(pW - 356, latestTable.x + latestTable.width + 18) : x;
      const gy = latestTable ? latestTable.y : y;
      newBlock = createDefaultGraphBlock(locale, gx, gy, latestTable, layerId, zOrder);
    } else if (kind === 'youtube-video') {
      newBlock = createDefaultYouTubeBlock(locale, x, y, layerId, zOrder);
    } else if (kind === 'table-graph') {
      newBlock = createDefaultTableGraphBlock(locale, x, y, layerId, zOrder);
    } else if (kind === 'multiple-choice') {
      newBlock = createDefaultMultipleChoiceBlock(locale, x, y, layerId, zOrder);
    } else if (kind === 'true-false') {
      newBlock = createDefaultTrueFalseBlock(locale, x, y, layerId, zOrder);
    } else if (kind === 'student-upload') {
      newBlock = createDefaultStudentUploadBlock(locale, x, y, layerId, zOrder);
    } else if (kind === 'hypothesis-puzzle') {
      newBlock = createDefaultHypothesisPuzzleBlock(locale, x, y, layerId, zOrder);
    } else if (kind === 'variable-control') {
      newBlock = createDefaultVariableControlBlock(locale, x, y, layerId, zOrder);
    } else if (kind === 'rich-media') {
      newBlock = createDefaultRichMediaBlock(locale, x, y, layerId, zOrder);
    } else if (kind === 'sketch-pad') {
      newBlock = createDefaultSketchPadBlock(locale, x, y, layerId, zOrder);
    } else {
      newBlock = createDefaultClozeBlock(locale, x, y, layerId, zOrder);
    }

    if (suppressNextUndoRecordRef) suppressNextUndoRecordRef.current = false;
    updateActivePage(
      (page) => ({
        ...page,
        worksheetBlocks: [...(page.worksheetBlocks || []), newBlock],
      }),
      true
    );
    showToast?.(
      isEl
        ? '✓ Προστέθηκε αντικείμενο Φύλλου Εργασίας! (1-κλικ Undo)'
        : '✓ Worksheet block added! (1-click Undo)'
    );
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <aside
      style={{
        left: `${dockPos.x}px`,
        top: `${dockPos.y}px`,
        width: `${DOCK_WIDTH}px`,
        background:
          'linear-gradient(180deg, rgba(247, 245, 240, 0.58) 0%, rgba(238, 242, 246, 0.46) 100%)',
      }}
      className="fixed z-[112] rounded-2xl p-2.5 backdrop-blur-2xl backdrop-saturate-[190%] border border-white/85 shadow-[0_14px_38px_-12px_rgba(27,42,74,0.22),inset_0_1px_0_rgba(255,255,255,0.95)] text-[#1b2a4a] flex flex-col gap-2.5 select-none"
    >
      {/* Draggable Header */}
      <div
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          dragRef.current = { startX: e.clientX, startY: e.clientY, origX: dockPos.x, origY: dockPos.y };
        }}
        onPointerMove={(e) => {
          const d = dragRef.current;
          if (!d) return;
          const nx = Math.max(8, Math.min(window.innerWidth - DOCK_WIDTH - 8, d.origX + (e.clientX - d.startX)));
          const ny = Math.max(76, Math.min(window.innerHeight - 160, d.origY + (e.clientY - d.startY)));
          const next = { x: Math.round(nx), y: Math.round(ny) };
          d.lastPos = next;
          setDockPos(next);
        }}
        onPointerUp={() => {
          const last = dragRef.current?.lastPos;
          dragRef.current = null;
          if (last) {
            try {
              localStorage.setItem(DOCK_POS_STORAGE_KEY, JSON.stringify(last));
            } catch {
              // ignore
            }
          }
        }}
        onPointerCancel={() => {
          dragRef.current = null;
        }}
        style={{ touchAction: 'none' }}
        className="flex items-center justify-between gap-1 px-0.5 cursor-grab active:cursor-grabbing"
        title={isEl ? 'Σύρε από εδώ για μετακίνηση' : 'Drag here to move'}
      >
        <div className="flex items-center gap-1 min-w-0">
          <GripVertical className="w-3.5 h-3.5 text-[#5c768d]/70 shrink-0" />
          <ClipboardList className="w-3.5 h-3.5 text-[#4a6278] shrink-0" />
          <span className="text-[11.5px] font-bold whitespace-nowrap">
            {isEl ? 'Σενάρια' : 'Scenarios'}
          </span>
          <span className="px-1 py-0.5 rounded-[5px] text-[8.5px] font-bold bg-[#4a6278]/12 text-[#4a6278] border border-[#4a6278]/25 shrink-0">
            BETA
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg hover:bg-white/75 text-[#5c768d] hover:text-[#1b2a4a] transition cursor-pointer shrink-0"
          title={isEl ? 'Κλείσιμο' : 'Close'}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Mode Switcher: Teacher Edit vs Student Fill Preview */}
      <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-[#e6e1d7]/75 border border-[#d8d1c4]">
        <button
          type="button"
          onClick={() => handleTogglePreview(false)}
          className={`py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
            !studentPreview
              ? 'bg-[#1b2a4a] text-white shadow-xs'
              : 'text-[#4a6278] hover:text-[#1b2a4a]'
          }`}
        >
          {isEl ? 'Καθηγητής' : 'Teacher'}
        </button>
        <button
          type="button"
          onClick={() => handleTogglePreview(true)}
          className={`py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
            studentPreview
              ? 'bg-[#1b2a4a] text-white shadow-xs'
              : 'text-[#4a6278] hover:text-[#1b2a4a]'
          }`}
        >
          {isEl ? 'Μαθητής' : 'Student'}
        </button>
      </div>

      {/* Import Existing Word / PDF Worksheet */}
      <button
        type="button"
        onClick={() => {
          setImportModalMode('import');
          setShowImportModal(true);
        }}
        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#e8eef6]/90 hover:bg-[#dce6f3] border border-[#b9c9dd] shadow-[0_2px_8px_-4px_rgba(27,42,74,0.14),inset_0_1px_0_rgba(255,255,255,0.92)] text-left transition cursor-pointer"
        title={
          isEl
            ? 'Μετατροπή έτοιμου Word (.docx) ή ψηφιακού PDF (.pdf) σε Ζωντανό Φύλλο Εργασίας'
            : 'Convert an existing Word (.docx) or digital PDF (.pdf) into a Live Worksheet'
        }
      >
        {bgWsStatus.import === 'running' ? (
          <Loader2 className="w-4 h-4 text-[#234978] animate-spin shrink-0" />
        ) : (
          <FileUp className="w-4 h-4 text-[#234978] shrink-0" />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11.5px] font-extrabold leading-tight text-[#1b2a4a] truncate">
              {isEl ? 'Εισαγωγή Word / PDF' : 'Import Word / PDF'}
            </span>
            {bgWsStatus.import === 'done' && (
              <span className="px-1 py-[1px] rounded-[5px] text-[9px] font-bold bg-emerald-600 text-white shrink-0">
                {isEl ? 'Έτοιμο' : 'Ready'}
              </span>
            )}
          </div>
          <div className="text-[10px] text-[#4a6278] leading-tight truncate">
            {bgWsStatus.import === 'running'
              ? isEl
                ? 'Μετατροπή στο παρασκήνιο…'
                : 'Converting in background…'
              : bgWsStatus.import === 'done'
              ? isEl
                ? 'Πάτα για προεπισκόπηση & εισαγωγή'
                : 'Tap to review & insert'
              : isEl
              ? 'Ζωντάνεμα έτοιμου φύλλου'
              : 'Convert existing sheet'}
          </div>
        </div>
      </button>

      {/* Generate a NEW worksheet from a topic / textbook link with AI */}
      <button
        type="button"
        onClick={() => {
          setImportModalMode('generate');
          setShowImportModal(true);
        }}
        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#efe9f7]/90 hover:bg-[#e6ddf3] border border-[#cdbfe3] shadow-[0_2px_8px_-4px_rgba(27,42,74,0.14),inset_0_1px_0_rgba(255,255,255,0.92)] text-left transition cursor-pointer"
        title={
          isEl
            ? 'Νέο διαδραστικό φύλλο από θέμα ή link σχολικού βιβλίου (ebooks.edu.gr) με τα δικά μας εργαλεία'
            : 'New interactive worksheet from a topic or textbook link, built with our blocks'
        }
      >
        {bgWsStatus.generate === 'running' ? (
          <Loader2 className="w-4 h-4 text-[#5b3f8c] animate-spin shrink-0" />
        ) : (
          <Sparkles className="w-4 h-4 text-[#5b3f8c] shrink-0" />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11.5px] font-extrabold leading-tight text-[#1b2a4a] truncate">
              {isEl ? 'Νέο Σενάριο (Template / AI)' : 'New Scenario (Template / AI)'}
            </span>
            {bgWsStatus.generate === 'done' && (
              <span className="px-1 py-[1px] rounded-[5px] text-[9px] font-bold bg-emerald-600 text-white shrink-0">
                {isEl ? 'Έτοιμο' : 'Ready'}
              </span>
            )}
          </div>
          <div className="text-[10px] text-[#4a6278] leading-tight truncate">
            {bgWsStatus.generate === 'running'
              ? isEl
                ? 'Δημιουργείται στο παρασκήνιο…'
                : 'Generating in background…'
              : bgWsStatus.generate === 'done'
              ? isEl
                ? 'Πάτα για προεπισκόπηση & εισαγωγή'
                : 'Tap to review & insert'
              : isEl
              ? 'Από θέμα ή link βιβλίου'
              : 'From topic or textbook link'}
          </div>
        </div>
      </button>

      {/* Layout Mode Toggle: Classic A4 Pages vs Continuous Flow Page */}
      {(() => {
        const curNb = ctx.activeNotebook as Notebook | undefined;
        const setNbs = ctx.setNotebooks as React.Dispatch<React.SetStateAction<Notebook[]>> | undefined;
        if (!curNb || !setNbs) return null;
        return (
        <div className="rounded-xl bg-[#f7f5f0]/85 border border-[#dfd8cb] p-2 space-y-1.5">
          <div className="text-[10px] font-bold tracking-wider text-[#5c768d]">
            {isEl ? 'ΜΟΡΦΗ ΣΕΝΑΡΙΟΥ' : 'SCENARIO LAYOUT'}
          </div>
          <div className="grid grid-cols-2 gap-1 bg-[#ece7dc] p-0.5 rounded-lg border border-[#dfd8cb]">
            <button
              type="button"
              onClick={async () => {
                const { paginateFlowRowsToA4Pages } = await import('../flow/worksheetFlowHelpers');
                const paginatedPages =
                  curNb.worksheetLayoutMode === 'flow-page'
                    ? paginateFlowRowsToA4Pages(curNb)
                    : curNb.pages;
                setNbs((prev: Notebook[]) =>
                  prev.map((nb) =>
                    nb.id === curNb.id
                      ? {
                          ...nb,
                          worksheetLayoutMode: 'canvas-pages',
                          pages: paginatedPages,
                          updatedAt: getMonotonicIsoTimestamp(),
                        }
                      : nb
                  )
                );
                showToast?.(
                  isEl
                    ? `📄 Σελιδοποιήθηκε σε ${paginatedPages.length} ${paginatedPages.length === 1 ? 'σελίδα' : 'σελίδες'} A4 (με διατήρηση στηλών)!`
                    : `📄 Paginated into ${paginatedPages.length} A4 page(s)!`
                );
              }}
              className={`px-2 py-1 rounded-md text-[10.5px] font-bold transition cursor-pointer ${
                curNb.worksheetLayoutMode !== 'flow-page'
                  ? 'bg-[#1b2a4a] text-white shadow-xs'
                  : 'text-[#475569] hover:text-[#1b2a4a]'
              }`}
            >
              {isEl ? 'Σελίδες A4' : 'A4 Pages'}
            </button>
            <button
              type="button"
              onClick={async () => {
                const { promoteLegacyCanvasMediaToFlowBlocks, reconcileFlowRows } = await import(
                  '../flow/worksheetFlowHelpers'
                );
                const promotedNb = promoteLegacyCanvasMediaToFlowBlocks(curNb, locale);
                const rows = reconcileFlowRows(
                  promotedNb !== curNb ? undefined : promotedNb.worksheetFlowRows,
                  promotedNb
                );
                setNbs((prev: Notebook[]) =>
                  prev.map((nb) =>
                    nb.id === curNb.id
                      ? {
                          ...promotedNb,
                          worksheetLayoutMode: 'flow-page',
                          worksheetFlowRows: rows,
                          updatedAt: getMonotonicIsoTimestamp(),
                        }
                      : nb
                  )
                );
                showToast?.(
                  isEl
                    ? '✨ Ενιαία Σελίδα (Flow) — πρόσθεσε blocks ανάμεσα & στήλες 1/2 ή 1/3!'
                    : '✨ Continuous Flow Page enabled!'
                );
              }}
              className={`px-2 py-1 rounded-md text-[10.5px] font-bold transition cursor-pointer ${
                curNb.worksheetLayoutMode === 'flow-page'
                  ? 'bg-[#1b2a4a] text-white shadow-xs'
                  : 'text-[#475569] hover:text-[#1b2a4a]'
              }`}
            >
              {isEl ? 'Ενιαία Σελίδα' : 'Flow Page'}
            </button>
          </div>
        </div>
        );
      })()}

      {/* Insert Interactive Blocks */}
      <div className="space-y-1.5">
        <div className="text-[10px] font-bold tracking-wider text-[#5c768d] px-1">
          {isEl ? 'ΕΙΣΑΓΩΓΗ ΣΤΗ ΣΕΛΙΔΑ' : 'INSERT ON PAGE'}
        </div>

        <button
          type="button"
          onClick={() => handleInsertBlock('section-header')}
          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#dfe7ef]/75 hover:bg-[#dfe7ef] border border-[#a9bac9] text-left transition cursor-pointer"
        >
          <Bookmark className="w-4 h-4 text-[#1b2a4a] shrink-0" />
          <div className="min-w-0">
            <div className="text-[11.5px] font-bold leading-tight text-[#1b2a4a] truncate">
              {isEl ? 'Επικεφαλίδα Ενότητας' : 'Section Header'}
            </div>
            <div className="text-[10px] text-[#4a6278] leading-tight truncate">
              {isEl ? 'Εισαγωγή, Πείραμα, κ.λπ.' : 'Intro, Experiment, etc.'}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleInsertBlock('rich-media')}
          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#fdfbf7]/80 hover:bg-white border border-[#dfd8cb] shadow-[0_2px_8px_-4px_rgba(27,42,74,0.12),inset_0_1px_0_rgba(255,255,255,0.94)] text-left transition cursor-pointer"
        >
          <FileText className="w-4 h-4 text-[#1b2a4a] shrink-0" />
          <div className="min-w-0">
            <div className="text-[11.5px] font-bold leading-tight text-[#1b2a4a] truncate">
              {isEl ? 'Κείμενο / Εικόνα' : 'Text / Image'}
            </div>
            <div className="text-[10px] text-[#5c768d] leading-tight truncate">
              {isEl ? 'Θεωρία, εκφώνηση & φωτό' : 'Theory, prompt & image'}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleInsertBlock('sketch-pad')}
          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#fdfbf7]/80 hover:bg-white border border-[#dfd8cb] shadow-[0_2px_8px_-4px_rgba(27,42,74,0.12),inset_0_1px_0_rgba(255,255,255,0.94)] text-left transition cursor-pointer"
        >
          <PenTool className="w-4 h-4 text-[#1b2a4a] shrink-0" />
          <div className="min-w-0">
            <div className="text-[11.5px] font-bold leading-tight text-[#1b2a4a] truncate">
              {isEl ? 'Πενάκι / Καμβάς' : 'Sketch Pad'}
            </div>
            <div className="text-[10px] text-[#5c768d] leading-tight truncate">
              {isEl ? 'Ελεύθερη γραφή & σχέδιο' : 'Freehand pen & drawing'}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleInsertBlock('data-table')}
          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#fdfbf7]/80 hover:bg-white border border-[#dfd8cb] shadow-[0_2px_8px_-4px_rgba(27,42,74,0.12),inset_0_1px_0_rgba(255,255,255,0.94)] text-left transition cursor-pointer"
        >
          <Table2 className="w-4 h-4 text-[#1b2a4a] shrink-0" />
          <div className="min-w-0">
            <div className="text-[11.5px] font-bold leading-tight text-[#1b2a4a] truncate">
              {isEl ? 'Πίνακας Τιμών' : 'Data Table'}
            </div>
            <div className="text-[10px] text-[#5c768d] leading-tight truncate">
              {isEl ? 'Στήλες, τιμές & κενά' : 'Editable columns & cells'}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleInsertBlock('graph')}
          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#fdfbf7]/80 hover:bg-white border border-[#dfd8cb] shadow-[0_2px_8px_-4px_rgba(27,42,74,0.12),inset_0_1px_0_rgba(255,255,255,0.94)] text-left transition cursor-pointer"
        >
          <LineChart className="w-4 h-4 text-[#1b2a4a] shrink-0" />
          <div className="min-w-0">
            <div className="text-[11.5px] font-bold leading-tight text-[#1b2a4a] truncate">
              {isEl ? 'Διάγραμμα' : 'Interactive Graph'}
            </div>
            <div className="text-[10px] text-[#5c768d] leading-tight truncate">
              {isEl ? 'Σύνδεση με πίνακα / Drag' : 'Link to table / Drag pts'}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleInsertBlock('youtube-video')}
          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#fdfbf7]/80 hover:bg-white border border-[#dfd8cb] shadow-[0_2px_8px_-4px_rgba(27,42,74,0.12),inset_0_1px_0_rgba(255,255,255,0.94)] text-left transition cursor-pointer"
        >
          <Video className="w-4 h-4 text-[#1b2a4a] shrink-0" />
          <div className="min-w-0">
            <div className="text-[11.5px] font-bold leading-tight text-[#1b2a4a] truncate">
              {isEl ? 'Βίντεο / Embed' : 'Video / Embed'}
            </div>
            <div className="text-[10px] text-[#5c768d] leading-tight truncate">
              {isEl ? 'YouTube, PhET, GeoGebra' : 'YouTube, PhET, GeoGebra'}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleInsertBlock('multiple-choice')}
          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#fdfbf7]/80 hover:bg-white border border-[#dfd8cb] shadow-[0_2px_8px_-4px_rgba(27,42,74,0.12),inset_0_1px_0_rgba(255,255,255,0.94)] text-left transition cursor-pointer"
        >
          <ListChecks className="w-4 h-4 text-[#1b2a4a] shrink-0" />
          <div className="min-w-0">
            <div className="text-[11.5px] font-bold leading-tight text-[#1b2a4a] truncate">
              {isEl ? 'Πολλαπλής Επιλογής' : 'Multiple Choice'}
            </div>
            <div className="text-[10px] text-[#5c768d] leading-tight truncate">
              {isEl ? 'Αυτόματη βαθμολόγηση' : 'Auto-graded choices'}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleInsertBlock('true-false')}
          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#fdfbf7]/80 hover:bg-white border border-[#dfd8cb] shadow-[0_2px_8px_-4px_rgba(27,42,74,0.12),inset_0_1px_0_rgba(255,255,255,0.94)] text-left transition cursor-pointer"
        >
          <CheckSquare className="w-4 h-4 text-[#1b2a4a] shrink-0" />
          <div className="min-w-0">
            <div className="text-[11.5px] font-bold leading-tight text-[#1b2a4a] truncate">
              {isEl ? 'Σωστό / Λάθος' : 'True / False'}
            </div>
            <div className="text-[10px] text-[#5c768d] leading-tight truncate">
              {isEl ? 'Έλεγχος δήλωσης' : 'Quick statement check'}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleInsertBlock('cloze-drag')}
          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#fdfbf7]/80 hover:bg-white border border-[#dfd8cb] shadow-[0_2px_8px_-4px_rgba(27,42,74,0.12),inset_0_1px_0_rgba(255,255,255,0.94)] text-left transition cursor-pointer"
        >
          <Type className="w-4 h-4 text-[#1b2a4a] shrink-0" />
          <div className="min-w-0">
            <div className="text-[11.5px] font-bold leading-tight text-[#1b2a4a] truncate">
              {isEl ? 'Συμπλήρωση Κενού' : 'Fill in the Blanks'}
            </div>
            <div className="text-[10px] text-[#5c768d] leading-tight truncate">
              {isEl ? 'Drag & Drop λέξεων' : 'Drag & Drop words'}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleInsertBlock('hypothesis-puzzle')}
          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#fdfbf7]/80 hover:bg-white border border-[#dfd8cb] shadow-[0_2px_8px_-4px_rgba(27,42,74,0.12),inset_0_1px_0_rgba(255,255,255,0.94)] text-left transition cursor-pointer"
        >
          <Puzzle className="w-4 h-4 text-[#1b2a4a] shrink-0" />
          <div className="min-w-0">
            <div className="text-[11.5px] font-bold leading-tight text-[#1b2a4a] truncate">
              {isEl ? 'Υπόθεση (Puzzle)' : 'Hypothesis Puzzle'}
            </div>
            <div className="text-[10px] text-[#5c768d] leading-tight truncate">
              {isEl ? 'Κουμπώματα πρότασης' : 'Interlocking puzzle blocks'}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleInsertBlock('variable-control')}
          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#fdfbf7]/80 hover:bg-white border border-[#dfd8cb] shadow-[0_2px_8px_-4px_rgba(27,42,74,0.12),inset_0_1px_0_rgba(255,255,255,0.94)] text-left transition cursor-pointer"
        >
          <SlidersHorizontal className="w-4 h-4 text-[#1b2a4a] shrink-0" />
          <div className="min-w-0">
            <div className="text-[11.5px] font-bold leading-tight text-[#1b2a4a] truncate">
              {isEl ? 'Έλεγχος Μεταβλητών' : 'Variable Control'}
            </div>
            <div className="text-[10px] text-[#5c768d] leading-tight truncate">
              {isEl ? 'Σταθερές & sliders δοκιμών' : 'Constants & trial sliders'}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleInsertBlock('student-upload')}
          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#fdfbf7]/80 hover:bg-white border border-[#dfd8cb] shadow-[0_2px_8px_-4px_rgba(27,42,74,0.12),inset_0_1px_0_rgba(255,255,255,0.94)] text-left transition cursor-pointer"
        >
          <Upload className="w-4 h-4 text-[#1b2a4a] shrink-0" />
          <div className="min-w-0">
            <div className="text-[11.5px] font-bold leading-tight text-[#1b2a4a] truncate">
              {isEl ? 'Ανέβασμα / Απάντηση' : 'Upload / Response'}
            </div>
            <div className="text-[10px] text-[#5c768d] leading-tight truncate">
              {isEl ? 'Κάμερα, φωτό, κείμενο, link' : 'Camera, photo, text, link'}
            </div>
          </div>
        </button>

        {/* Paste from Worksheet Clipboard (works across pages & notebooks; supports multi-block groups) */}
        {copiedBlocks.length > 0 && (
          <button
            type="button"
            onClick={handlePasteCopiedBlocks}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#e8eef4]/85 hover:bg-[#dce6f0] border border-[#b9c4ce] text-left transition cursor-pointer"
          >
            <ClipboardPaste className="w-4 h-4 text-[#234978] shrink-0" />
            <div className="min-w-0">
              <div className="text-[11px] font-bold leading-tight text-[#1b2a4a] truncate">
                {copiedBlocks.length > 1
                  ? isEl
                    ? `Επικόλληση (${copiedBlocks.length})`
                    : `Paste (${copiedBlocks.length})`
                  : isEl
                  ? 'Επικόλληση'
                  : 'Paste Block'}
              </div>
              <div className="text-[10px] text-[#4a6278] leading-tight truncate">
                {copiedBlocks.length > 1
                  ? isEl
                    ? `${copiedBlocks.length} αντικείμενα στο πρόχειρο`
                    : `${copiedBlocks.length} blocks in clipboard`
                  : deriveWorksheetBlockLabel(copiedBlocks[0], locale)}
              </div>
            </div>
          </button>
        )}
      </div>

      {/* Saved Favorite Worksheet Blocks */}
      {favorites.length > 0 && (
        <div className="pt-1.5 border-t border-[#dfd8cb]/80 space-y-1">
          <div className="flex items-center justify-between px-0.5">
            <span className="flex items-center gap-1 text-[10px] font-bold tracking-wider uppercase text-[#5c768d]">
              <Heart className="w-3 h-3 text-[#7f1d2d] fill-[#7f1d2d]/20" />
              {isEl ? 'ΑΓΑΠΗΜΕΝΑ' : 'FAVORITES'}
            </span>
            <span className="text-[10px] font-bold text-[#5c768d]">{favorites.length}</span>
          </div>
          <div className="max-h-[126px] overflow-y-auto space-y-1 pr-0.5">
            {favorites.map((fav) => (
              <div
                key={fav.id}
                className="group flex items-center gap-1 rounded-lg bg-[#fdfbf7]/80 hover:bg-white border border-[#dfd8cb] px-2 py-1 transition"
              >
                <button
                  type="button"
                  onClick={() =>
                    handleInsertClonedBlock(
                      fav.block,
                      `❤️ Εισήχθη «${fav.label}» στη σελίδα.`,
                      `❤️ Inserted "${fav.label}" onto page.`
                    )
                  }
                  className="flex-1 min-w-0 text-left cursor-pointer"
                  title={isEl ? 'Κλικ για εισαγωγή στη σελίδα' : 'Click to insert onto page'}
                >
                  <div className="text-[11px] font-bold text-[#1b2a4a] truncate">{fav.label}</div>
                </button>
                <button
                  type="button"
                  onClick={() => removeFavoriteWorksheetBlock(fav.id)}
                  className="p-0.5 text-[#5c768d]/60 hover:text-[#7f1d2d] opacity-70 group-hover:opacity-100 transition cursor-pointer shrink-0"
                  title={isEl ? 'Αφαίρεση από αγαπημένα' : 'Remove from favorites'}
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Footer: Sound Toggle & Live PDF Student Share */}
      <div className="pt-2 border-t border-[#dfd8cb]/80 space-y-1.5">
        <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={handleToggleMute}
          className="p-1.5 rounded-lg bg-[#fdfbf7]/80 hover:bg-white border border-[#dfd8cb] text-[#4a6278] transition cursor-pointer shrink-0"
          title={
            muted
              ? isEl ? 'Ενεργοποίηση ήχων ελέγχου' : 'Unmute feedback sounds'
              : isEl ? 'Σίγαση ήχων ελέγχου' : 'Mute feedback sounds'
          }
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>

        <button
          type="button"
          disabled={isPublishingLive}
          onClick={() => void handlePublishWorksheetLivePdf()}
          className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg bg-[#4a6278] hover:bg-[#3b5064] disabled:opacity-60 text-white text-[11px] font-bold transition cursor-pointer shadow-xs"
        >
          {isPublishingLive ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
          ) : (
            <Share2 className="w-3.5 h-3.5 shrink-0" />
          )}
          <span className="truncate">
            {isPublishingLive
              ? isEl ? 'Δημοσίευση...' : 'Publishing...'
              : isEl ? 'Διανομή (Live PDF)' : 'Share (Live PDF)'}
          </span>
        </button>
        </div>

        {/* Published Student Link Box (Copy or Open in new tab) */}
        {publishedUrl && (
          <div className="flex items-center gap-1 px-1.5 py-1 rounded-lg bg-[#fdfbf7]/90 border border-[#b9c4ce] text-[10px]">
            <span className="flex-1 min-w-0 truncate font-mono text-[#1b2a4a]" title={publishedUrl}>
              {publishedUrl.replace(/^https?:\/\//, '')}
            </span>
            <button
              type="button"
              onClick={async () => {
                await copyShareUrlToClipboard(publishedUrl);
                setCopiedLinkFlash(true);
                window.setTimeout(() => setCopiedLinkFlash(false), 1800);
              }}
              className={`p-1 rounded transition cursor-pointer shrink-0 ${
                copiedLinkFlash ? 'text-[#236b47] bg-[#e8f5ee]' : 'text-[#4a6278] hover:bg-white hover:text-[#1b2a4a]'
              }`}
              title={isEl ? 'Αντιγραφή συνδέσμου' : 'Copy link'}
            >
              {copiedLinkFlash ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
            </button>
            <a
              href={publishedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="p-1 rounded text-[#4a6278] hover:bg-white hover:text-[#1b2a4a] transition shrink-0"
              title={isEl ? 'Άνοιγμα σε νέα καρτέλα (όψη Μαθητή)' : 'Open in new tab (Student view)'}
            >
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        )}
      </div>
      {showImportModal && (
        <React.Suspense fallback={null}>
          <LazyWorksheetImportPreviewModal
            isOpen={showImportModal}
            locale={locale}
            mode={importModalMode}
            onClose={() => setShowImportModal(false)}
            onConfirmImport={handleConfirmWorksheetDocImport}
            onApplyTemplate={handleApplyScenarioTemplate}
            showToast={showToast}
          />
        </React.Suspense>
      )}
    </aside>,
    document.body
  );
};

export default WorksheetLeftDock;
