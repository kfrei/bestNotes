import React, { useEffect, useMemo, useState } from 'react';
import { Copy, Group, Scissors, Trash2, Ungroup, X } from 'lucide-react';
import type { NotePage, TextObject } from '../../../types/note';
import type { WorksheetBlockObject } from '../types';
import { getActiveCanvasLocale } from '../../../i18n/canvasLocale';
import type { EditorPagesWorkspaceCtx } from '../../../components/workspace/EditorPagesWorkspace';
import { WorksheetBlockCard } from './WorksheetBlockCard';
import type { StudentTableLiveValues, StudentTablesLiveMap } from './TableGraphAndVideoBlocks';
import {
  cloneWorksheetBlocksForPaste,
  copyWorksheetBlocksToClipboard,
  getCopiedWorksheetBlocks,
  saveFavoriteWorksheetBlock,
} from '../favoriteWorksheetBlocksStore';
import { computeNotebookWorksheetIndex } from '../worksheetIndexUtils';

/** Vertical extent (top → bottom) of a set of worksheet blocks, in page coordinates */
function computeSelectionBand(sel: WorksheetBlockObject[]): { minY: number; maxY: number } {
  let minY = Infinity;
  let maxY = -Infinity;
  for (const b of sel) {
    const sc = b.scale ?? 1;
    if (b.y < minY) minY = b.y;
    const bottom = b.y + (b.height || 120) * sc;
    if (bottom > maxY) maxY = bottom;
  }
  return { minY, maxY };
}

/** Rough rendered height of a canvas text box (lines × font size × line height) */
function estimateTextBoxHeight(t: TextObject): number {
  const lines = Math.max(1, (t.text || '').split(/\r?\n/).length);
  return Math.round(lines * (t.fontSize || 20) * (t.lineHeight || 1.3));
}

export const WORKSHEET_PREVIEW_EVENT = 'eb-worksheet-preview-mode';

let currentTeacherStudentPreview = false;

export function setWorksheetStudentPreviewMode(enabled: boolean): void {
  currentTeacherStudentPreview = enabled;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(WORKSHEET_PREVIEW_EVENT, { detail: { enabled } }));
  }
}

export function getWorksheetStudentPreviewMode(): boolean {
  return currentTeacherStudentPreview;
}

export interface PageWorksheetBlocksOverlayProps {
  ctx: EditorPagesWorkspaceCtx;
  pageObj: NotePage;
  pageIdx: number;
  isCurrentActive: boolean;
  pW: number;
  pH: number;
}

export const PageWorksheetBlocksOverlay: React.FC<PageWorksheetBlocksOverlayProps> = ({
  ctx,
  pageObj,
  pageIdx,
  isCurrentActive,
  pW,
  pH,
}) => {
  const blocks = pageObj.worksheetBlocks || [];
  const [studentPreview, setStudentPreview] = useState<boolean>(() => getWorksheetStudentPreviewMode());
  const [studentTablesMap, setStudentTablesMap] = useState<StudentTablesLiveMap>({});
  const [alignmentGuides, setAlignmentGuides] = useState<{ v: number[]; h: number[] }>({
    v: [],
    h: [],
  });
  const [studentYOffsets, setStudentYOffsets] = useState<Record<string, number>>({});
  const [selectedBlockIds, setSelectedBlockIds] = useState<string[]>([]);

  const handleChangeStudentTableValues = (tableId: string, next: StudentTableLiveValues) => {
    setStudentTablesMap((prev) => ({ ...prev, [tableId]: next }));
  };

  useEffect(() => {
    const onToggle = (ev: Event) => {
      const detail = (ev as CustomEvent<{ enabled?: boolean }>).detail;
      setStudentPreview(Boolean(detail?.enabled));
    };
    window.addEventListener(WORKSHEET_PREVIEW_EVENT, onToggle);
    return () => window.removeEventListener(WORKSHEET_PREVIEW_EVENT, onToggle);
  }, []);

  const locale = getActiveCanvasLocale() === 'el' ? 'el' : 'en';
  const {
    activeNotebook,
    isLivePdfMode,
    markNotebookMetaDirty,
    scrollToPageIndex,
    setNotebooks,
    showToast,
    suppressNextUndoRecordRef,
    updateActivePage,
    userEditedInSessionRef,
    zoomRef,
  } = ctx;

  const isStudentMode = Boolean(isLivePdfMode) || studentPreview;
  const notebookIndex = useMemo(
    () => computeNotebookWorksheetIndex(activeNotebook?.pages || [pageObj], locale),
    [activeNotebook?.pages, locale, pageObj]
  );

  // Automatic Student Mode anti-overlap: if a student card expands (e.g. Check footer, large font, extra rows),
  // gently push overlapping lower cards down visually without altering the teacher's saved coordinates.
  useEffect(() => {
    if (!isStudentMode || blocks.length < 2) {
      setStudentYOffsets((prev) => (Object.keys(prev).length === 0 ? prev : {}));
      return;
    }
    const recompute = () => {
      const sorted = [...blocks].sort((a, b) => a.y - b.y || a.x - b.x);
      const placed: Array<{ id: string; x: number; w: number; bottom: number }> = [];
      const nextOffsets: Record<string, number> = {};
      const MIN_GAP = 16;

      for (const b of sorted) {
        const el = document.querySelector<HTMLElement>(`[data-worksheet-block-id="${b.id}"]`);
        const scale = b.scale ?? 1;
        const w = b.width * scale;
        const measuredH = el ? el.offsetHeight * scale : b.height * scale;
        let effTop = b.y;
        for (const prev of placed) {
          const xOverlaps = prev.x < b.x + w - 12 && prev.x + prev.w > b.x + 12;
          if (xOverlaps && prev.bottom + MIN_GAP > effTop) {
            effTop = prev.bottom + MIN_GAP;
          }
        }
        const delta = Math.round(effTop - b.y);
        if (delta > 0) nextOffsets[b.id] = delta;
        placed.push({ id: b.id, x: b.x, w, bottom: effTop + measuredH });
      }

      setStudentYOffsets((prev) => {
        const prevKeys = Object.keys(prev);
        const nextKeys = Object.keys(nextOffsets);
        if (
          prevKeys.length === nextKeys.length &&
          nextKeys.every((k) => prev[k] === nextOffsets[k])
        ) {
          return prev;
        }
        return nextOffsets;
      });
    };

    const rafId = window.requestAnimationFrame(recompute);
    const tId = window.setTimeout(recompute, 180);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(tId);
    };
  }, [blocks, isStudentMode, studentTablesMap]);

  // Clear selection when switching to Student mode or when selected IDs no longer exist
  useEffect(() => {
    if (isStudentMode) {
      setSelectedBlockIds([]);
      return;
    }
    const existingIds = new Set(blocks.map((b) => b.id));
    setSelectedBlockIds((prev) => {
      const next = prev.filter((id) => existingIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [blocks, isStudentMode]);

  // Listen to Lasso tool selection events for worksheet blocks on this page
  useEffect(() => {
    if (isStudentMode) return;
    const onLassoSelect = (ev: Event) => {
      const detail = (ev as CustomEvent<{ pageId?: string; blockIds?: string[] }>).detail;
      if (!detail || detail.pageId !== pageObj.id) {
        setSelectedBlockIds([]);
        return;
      }
      const ids = Array.isArray(detail.blockIds) ? detail.blockIds : [];
      if (ids.length === 0) return;
      // Expand any grouped members automatically
      const expanded = new Set<string>(ids);
      blocks.forEach((b) => {
        if (expanded.has(b.id) && b.groupId) {
          blocks.forEach((sib) => {
            if (sib.groupId === b.groupId) expanded.add(sib.id);
          });
        }
      });
      setSelectedBlockIds(Array.from(expanded));
    };
    window.addEventListener('eb-worksheet-lasso-select', onLassoSelect);
    return () => window.removeEventListener('eb-worksheet-lasso-select', onLassoSelect);
  }, [blocks, isStudentMode, pageObj.id]);

  // Keyboard shortcuts when worksheet blocks are selected (Escape, Delete, Cmd/Ctrl+C/X/V)
  useEffect(() => {
    if (isStudentMode || !isCurrentActive) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'Escape' && selectedBlockIds.length > 0) {
        setSelectedBlockIds([]);
        return;
      }
      if (selectedBlockIds.length === 0) return;
      if ((e.metaKey || e.ctrlKey) && (e.key === 'a' || e.key === 'A')) {
        e.preventDefault();
        setSelectedBlockIds(blocks.map((b) => b.id));
        return;
      }
      const selBlocks = blocks.filter((b) => selectedBlockIds.includes(b.id));
      if (selBlocks.length === 0) return;

      if ((e.metaKey || e.ctrlKey) && (e.key === 'c' || e.key === 'C')) {
        e.preventDefault();
        copyWorksheetBlocksToClipboard(selBlocks);
        showToast?.(
          locale === 'el'
            ? `📋 Αντιγράφηκαν ${selBlocks.length} αντικείμενα — πάτα Επικόλληση σε όποια σελίδα θέλεις.`
            : `📋 Copied ${selBlocks.length} blocks.`
        );
      } else if ((e.metaKey || e.ctrlKey) && (e.key === 'x' || e.key === 'X')) {
        e.preventDefault();
        copyWorksheetBlocksToClipboard(selBlocks);
        const delSet = new Set(selectedBlockIds);
        updateThisPage(
          (p) => ({
            ...p,
            worksheetBlocks: (p.worksheetBlocks || []).filter((b) => !delSet.has(b.id)),
          }),
          true
        );
        setSelectedBlockIds([]);
        showToast?.(
          locale === 'el'
            ? `✂️ Αποκόπηκαν ${selBlocks.length} αντικείμενα (1-κλικ Undo).`
            : `✂️ Cut ${selBlocks.length} blocks (1-click Undo).`
        );
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        const delSet = new Set(selectedBlockIds);
        updateThisPage(
          (p) => ({
            ...p,
            worksheetBlocks: (p.worksheetBlocks || []).filter((b) => !delSet.has(b.id)),
          }),
          true
        );
        setSelectedBlockIds([]);
        showToast?.(
          locale === 'el'
            ? `🗑️ Διαγράφηκαν ${selBlocks.length} αντικείμενα (1-κλικ Undo).`
            : `🗑️ Deleted ${selBlocks.length} blocks (1-click Undo).`
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [blocks, isCurrentActive, isStudentMode, locale, selectedBlockIds, showToast]);

  // Clear selection when clicking outside on empty canvas
  useEffect(() => {
    if (selectedBlockIds.length === 0) return;
    const onDocDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target?.closest('[data-worksheet-block-id]') ||
        target?.closest('[data-ws-multi-bar="true"]')
      ) {
        return;
      }
      setSelectedBlockIds([]);
    };
    window.addEventListener('pointerdown', onDocDown);
    return () => window.removeEventListener('pointerdown', onDocDown);
  }, [selectedBlockIds.length]);

  if (blocks.length === 0) return null;

  const updateThisPage = (updater: (page: NotePage) => NotePage, recordUndo: boolean) => {
    if (isCurrentActive && updateActivePage) {
      if (recordUndo && suppressNextUndoRecordRef) suppressNextUndoRecordRef.current = false;
      updateActivePage(updater, recordUndo);
      return;
    }
    if (!activeNotebook || !setNotebooks) return;
    if (recordUndo && typeof (ctx as any).pushUndoSnapshot === 'function') {
      (ctx as any).pushUndoSnapshot(pageObj);
    }
    userEditedInSessionRef?.current?.add(activeNotebook.id);
    markNotebookMetaDirty?.(activeNotebook.id);
    const baseNotebooks: any[] = (ctx as any).notebooksRef?.current || [activeNotebook];
    const nextNotebooks = baseNotebooks.map((nb: any) =>
      nb.id === activeNotebook.id
        ? {
            ...nb,
            updatedAt: new Date().toISOString(),
            pages: nb.pages.map((p: NotePage) => (p.id === pageObj.id ? updater(p) : p)),
          }
        : nb
    );
    if ((ctx as any).notebooksRef) {
      (ctx as any).notebooksRef.current = nextNotebooks;
    }
    const updatedNb = nextNotebooks.find((n: any) => n.id === activeNotebook.id);
    if (updatedNb && (ctx as any).activeNotebookLiveRef) {
      (ctx as any).activeNotebookLiveRef.current = updatedNb;
    }
    setNotebooks(nextNotebooks);
  };

  const handleUpdateBlock = (next: WorksheetBlockObject, recordUndo: boolean) => {
    updateThisPage(
      (p) => ({
        ...p,
        worksheetBlocks: (p.worksheetBlocks || []).map((b) => (b.id === next.id ? next : b)),
      }),
      recordUndo
    );
  };

  const handleDeleteBlock = (blockId: string) => {
    updateThisPage(
      (p) => ({
        ...p,
        worksheetBlocks: (p.worksheetBlocks || []).filter((b) => b.id !== blockId),
      }),
      true
    );
    showToast?.(
      locale === 'el'
        ? '🗑️ Το αντικείμενο Φύλλου Εργασίας αφαιρέθηκε (1-κλικ Undo).'
        : '🗑️ Worksheet block removed (1-click Undo).'
    );
  };

  // Pure Copy (NO immediate clone on the same page — paste wherever you want!)
  const handleDuplicateBlock = (src: WorksheetBlockObject) => {
    const toCopy =
      selectedBlockIds.length > 1 && selectedBlockIds.includes(src.id)
        ? blocks.filter((b) => selectedBlockIds.includes(b.id))
        : [src];
    copyWorksheetBlocksToClipboard(toCopy);
    showToast?.(
      locale === 'el'
        ? toCopy.length > 1
          ? `📋 Αντιγράφηκαν ${toCopy.length} αντικείμενα — πάτα «Επικόλληση» σε όποια σελίδα θέλεις.`
          : '📋 Αντιγράφηκε — πάτα «Επικόλληση» σε όποια σελίδα ή τετράδιο θέλεις.'
        : toCopy.length > 1
          ? `📋 Copied ${toCopy.length} blocks — click Paste on any page.`
          : '📋 Copied — click "Paste" on any page or notebook.'
    );
  };

  const handleCutBlock = (src: WorksheetBlockObject) => {
    const toCut =
      selectedBlockIds.length > 1 && selectedBlockIds.includes(src.id)
        ? blocks.filter((b) => selectedBlockIds.includes(b.id))
        : [src];
    const cutIds = new Set(toCut.map((b) => b.id));
    copyWorksheetBlocksToClipboard(toCut);
    updateThisPage(
      (p) => ({
        ...p,
        worksheetBlocks: (p.worksheetBlocks || []).filter((b) => !cutIds.has(b.id)),
      }),
      true
    );
    setSelectedBlockIds([]);
    showToast?.(
      locale === 'el'
        ? toCut.length > 1
          ? `✂️ Αποκόπηκαν ${toCut.length} αντικείμενα — πάτα «Επικόλληση» σε όποια σελίδα θέλεις (1-κλικ Undo).`
          : '✂️ Αποκόπηκε — πάτα «Επικόλληση» σε όποια σελίδα ή τετράδιο θέλεις (1-κλικ Undo).'
        : '✂️ Cut — click "Paste" on any page or notebook (1-click Undo).'
    );
  };

  const handleShiftToggleSelect = (target: WorksheetBlockObject) => {
    setSelectedBlockIds((prev) => {
      const siblingIds = target.groupId
        ? blocks.filter((b) => b.groupId === target.groupId).map((b) => b.id)
        : [target.id];
      const alreadySelected = prev.includes(target.id);
      if (alreadySelected) {
        const dropSet = new Set(siblingIds);
        return prev.filter((id) => !dropSet.has(id));
      }
      return Array.from(new Set([...prev, ...siblingIds]));
    });
  };

  const handleGroupDragCommit = (leadBlock: WorksheetBlockObject, dx: number, dy: number) => {
    const moveIds = new Set<string>(
      selectedBlockIds.includes(leadBlock.id) ? selectedBlockIds : [leadBlock.id]
    );
    if (leadBlock.groupId) {
      blocks.forEach((b) => {
        if (b.groupId === leadBlock.groupId) moveIds.add(b.id);
      });
    }
    // Canvas texts / images / strokes lying inside the selection's vertical band move along with it
    const band = moveIds.size >= 2 ? computeSelectionBand(blocks.filter((b) => moveIds.has(b.id))) : null;
    const inBand = (top: number, bottom: number) =>
      Boolean(band) && top >= band!.minY - 12 && bottom <= band!.maxY + 12;
    const clampY = (y: number) => Math.max(4, Math.min(pH - 24, y));
    updateThisPage(
      (p) => ({
        ...p,
        worksheetBlocks: (p.worksheetBlocks || []).map((b) => {
          if (!moveIds.has(b.id)) return b;
          const sc = b.scale ?? 1;
          return {
            ...b,
            x: Math.round(Math.max(8, Math.min(pW - b.width * sc - 8, b.x + dx))),
            y: Math.round(Math.max(8, Math.min(pH - 80, b.y + dy))),
          };
        }),
        texts: band
          ? (p.texts || []).map((t) =>
              inBand(t.y, t.y + estimateTextBoxHeight(t))
                ? { ...t, x: Math.round(t.x + dx), y: Math.round(clampY(t.y + dy)) }
                : t
            )
          : p.texts,
        images: band
          ? (p.images || []).map((im) =>
              inBand(im.y, im.y + im.height)
                ? { ...im, x: Math.round(im.x + dx), y: Math.round(clampY(im.y + dy)) }
                : im
            )
          : p.images,
        strokes: band
          ? (p.strokes || []).map((s) => {
              if (!s.points || s.points.length === 0) return s;
              let sMin = Infinity;
              let sMax = -Infinity;
              for (const pt of s.points) {
                if (pt.y < sMin) sMin = pt.y;
                if (pt.y > sMax) sMax = pt.y;
              }
              if (!inBand(sMin, sMax)) return s;
              return { ...s, points: s.points.map((pt) => ({ ...pt, x: pt.x + dx, y: pt.y + dy })) };
            })
          : p.strokes,
      }),
      true
    );
  };

  const handleSelectAllBlocks = () => {
    setSelectedBlockIds(blocks.map((b) => b.id));
  };

  const handleSelectFromHereDown = () => {
    if (selectedBlocks.length === 0) return;
    const topY = Math.min(...selectedBlocks.map((b) => b.y));
    setSelectedBlockIds(blocks.filter((b) => b.y >= topY - 2).map((b) => b.id));
  };

  const selectedBlocks = useMemo(
    () => blocks.filter((b) => selectedBlockIds.includes(b.id)),
    [blocks, selectedBlockIds]
  );
  // Canvas text boxes inside the selection's vertical band (previewed live & moved together on drag)
  const bandTextIds: string[] = (() => {
    if (selectedBlocks.length < 2) return [];
    const band = computeSelectionBand(selectedBlocks);
    return (pageObj.texts || [])
      .filter((t) => t.y >= band.minY - 12 && t.y + estimateTextBoxHeight(t) <= band.maxY + 12)
      .map((t) => t.id);
  })();
  const areSelectedGrouped =
    selectedBlocks.length >= 2 &&
    Boolean(selectedBlocks[0]?.groupId) &&
    selectedBlocks.every((b) => b.groupId === selectedBlocks[0].groupId);

  const handleToggleGroupSelected = () => {
    if (selectedBlocks.length < 2) return;
    const selSet = new Set(selectedBlockIds);
    const nextGroupId = areSelectedGrouped ? undefined : `ws-grp-${Date.now().toString(36)}`;
    updateThisPage(
      (p) => ({
        ...p,
        worksheetBlocks: (p.worksheetBlocks || []).map((b) =>
          selSet.has(b.id) ? { ...b, groupId: nextGroupId } : b
        ),
      }),
      true
    );
    showToast?.(
      nextGroupId
        ? locale === 'el'
          ? `🔗 Ομαδοποιήθηκαν ${selectedBlocks.length} αντικείμενα (μετακινούνται μαζί).`
          : `🔗 Grouped ${selectedBlocks.length} blocks.`
        : locale === 'el'
          ? 'Καταργήθηκε η ομαδοποίηση.'
          : 'Ungrouped blocks.'
    );
  };

  const handleMultiDeleteSelected = () => {
    if (selectedBlocks.length === 0) return;
    const delSet = new Set(selectedBlockIds);
    updateThisPage(
      (p) => ({
        ...p,
        worksheetBlocks: (p.worksheetBlocks || []).filter((b) => !delSet.has(b.id)),
      }),
      true
    );
    setSelectedBlockIds([]);
    showToast?.(
      locale === 'el'
        ? `🗑️ Διαγράφηκαν ${selectedBlocks.length} αντικείμενα (1-κλικ Undo).`
        : `🗑️ Deleted ${selectedBlocks.length} blocks (1-click Undo).`
    );
  };

  // Expose quick paste helper on Ctrl/Cmd+V when clipboard has worksheet blocks
  useEffect(() => {
    if (isStudentMode || !isCurrentActive) return;
    const onPasteShortcut = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || (e.key !== 'v' && e.key !== 'V')) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      const copied = getCopiedWorksheetBlocks();
      if (copied.length === 0) return;
      e.preventDefault();
      const pasted = cloneWorksheetBlocksForPaste(copied, blocks, pW, pH);
      updateThisPage(
        (p) => ({
          ...p,
          worksheetBlocks: [...(p.worksheetBlocks || []), ...pasted],
        }),
        true
      );
      setSelectedBlockIds(pasted.map((b) => b.id));
      showToast?.(
        locale === 'el'
          ? `📋 Επικολλήθηκαν ${pasted.length} ${pasted.length === 1 ? 'αντικείμενο' : 'αντικείμενα'} (1-κλικ Undo).`
          : `📋 Pasted ${pasted.length} block(s) (1-click Undo).`
      );
    };
    window.addEventListener('keydown', onPasteShortcut);
    return () => window.removeEventListener('keydown', onPasteShortcut);
  }, [blocks, isCurrentActive, isStudentMode, locale, pH, pW, showToast]);

  const handleFavoriteBlock = (src: WorksheetBlockObject) => {
    saveFavoriteWorksheetBlock(src, locale);
    showToast?.(
      locale === 'el'
        ? '❤️ Αποθηκεύτηκε στα Αγαπημένα Φύλλου Εργασίας.'
        : '❤️ Saved to Worksheet Favorites.'
    );
  };

  const handleMoveBlockToPage = (
    src: WorksheetBlockObject,
    targetPageIdx: number,
    landingX: number,
    direction: 'prev' | 'next'
  ) => {
    if (!activeNotebook || !setNotebooks) return;
    const targetPage = activeNotebook.pages?.[targetPageIdx];
    if (!targetPage || targetPage.id === pageObj.id) return;

    // Move entire group or multi-selection together when dragging a grouped/selected worksheet block!
    const groupSiblings = src.groupId
      ? blocks.filter((b) => b.groupId === src.groupId)
      : [src];
    const selectedPool =
      selectedBlockIds.length > 1 && selectedBlockIds.includes(src.id)
        ? blocks.filter((b) => selectedBlockIds.includes(b.id) || (src.groupId && b.groupId === src.groupId))
        : groupSiblings;
    const movingBlocks = selectedPool.length > 0 ? selectedPool : [src];
    const movingIds = new Set(movingBlocks.map((b) => b.id));

    const minX = Math.min(...movingBlocks.map((b) => b.x));
    const minY = Math.min(...movingBlocks.map((b) => b.y));
    const maxY = Math.max(...movingBlocks.map((b) => b.y + Math.max(120, b.height)));
    const groupH = Math.max(120, maxY - minY);

    const anchorX = Math.round(Math.max(12, Math.min(pW - src.width - 12, landingX)));
    const dx = anchorX - src.x;
    const targetMinY = direction === 'next' ? 48 : Math.max(48, pH - groupH - 48);
    const dy = targetMinY - minY;

    const movedBlocks: WorksheetBlockObject[] = movingBlocks.map((b) => ({
      ...b,
      x: Math.round(Math.max(12, Math.min(pW - b.width - 12, b.x + dx))),
      y: Math.round(Math.max(24, Math.min(pH - 80, b.y + dy))),
    }));

    userEditedInSessionRef?.current?.add(activeNotebook.id);
    markNotebookMetaDirty?.(activeNotebook.id);
    setNotebooks((prev: any[]) =>
      prev.map((nb) =>
        nb.id === activeNotebook.id
          ? {
              ...nb,
              updatedAt: new Date().toISOString(),
              pages: nb.pages.map((p: NotePage) => {
                if (p.id === pageObj.id) {
                  return {
                    ...p,
                    worksheetBlocks: (p.worksheetBlocks || []).filter((b) => !movingIds.has(b.id)),
                  };
                }
                if (p.id === targetPage.id) {
                  return {
                    ...p,
                    worksheetBlocks: [...(p.worksheetBlocks || []), ...movedBlocks],
                  };
                }
                return p;
              }),
            }
          : nb
      )
    );
    setSelectedBlockIds([]);
    scrollToPageIndex?.(targetPageIdx);
    showToast?.(
      movingBlocks.length > 1
        ? locale === 'el'
          ? `📄 Μεταφέρθηκαν ${movingBlocks.length} αντικείμενα στη Σελίδα ${targetPageIdx + 1}.`
          : `📄 Moved ${movingBlocks.length} blocks to Page ${targetPageIdx + 1}.`
        : locale === 'el'
        ? `📄 Μεταφέρθηκε στη Σελίδα ${targetPageIdx + 1}.`
        : `📄 Moved to Page ${targetPageIdx + 1}.`
    );
  };

  return (
    <>
      {(alignmentGuides.v.length > 0 || alignmentGuides.h.length > 0) && (
        <svg
          width={pW}
          height={pH}
          viewBox={`0 0 ${pW} ${pH}`}
          className="absolute inset-0 pointer-events-none z-[85]"
        >
          {alignmentGuides.v.map((xPos, i) => (
            <line
              key={`v-${i}`}
              x1={xPos}
              y1={0}
              x2={xPos}
              y2={pH}
              stroke="#ef4444"
              strokeWidth="1"
              strokeDasharray="4 3"
              opacity="0.88"
            />
          ))}
          {alignmentGuides.h.map((yPos, i) => (
            <line
              key={`h-${i}`}
              x1={0}
              y1={yPos}
              x2={pW}
              y2={yPos}
              stroke="#ef4444"
              strokeWidth="1"
              strokeDasharray="4 3"
              opacity="0.88"
            />
          ))}
        </svg>
      )}
      {/* Floating Multi-Selection Action Bar (Shift+Click or Lasso selection) */}
      {!isStudentMode && selectedBlocks.length >= 1 && (() => {
        const minX = Math.min(...selectedBlocks.map((b) => b.x));
        const minY = Math.min(...selectedBlocks.map((b) => b.y));
        const barLeft = Math.max(12, Math.min(pW - 330, minX));
        const barTop = Math.max(8, minY - 46);
        return (
          <div
            data-ws-multi-bar="true"
            onPointerDown={(e) => e.stopPropagation()}
            style={{ left: `${barLeft}px`, top: `${barTop}px` }}
            className="absolute z-[95] flex items-center gap-1 px-2 py-1 rounded-xl ipados-liquid-glass bg-[#fdfbf7]/95 backdrop-blur-xl border border-[#c8d6e5] shadow-[0_10px_28px_-8px_rgba(27,42,74,0.24)] text-[#1b2a4a] pointer-events-auto select-none"
          >
            <span className="px-1.5 py-0.5 rounded-[5px] bg-[#1b2a4a] text-white text-[10px] font-black tabular-nums">
              {selectedBlocks.length} {locale === 'el' ? 'επιλ.' : 'sel.'}
            </span>
            {selectedBlocks.length < blocks.length && (
              <button
                type="button"
                onClick={handleSelectAllBlocks}
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white hover:bg-[#eef3f8] border border-[#dfd8cb] text-[10.5px] font-bold text-[#1b2a4a] transition cursor-pointer"
                title={locale === 'el' ? 'Επιλογή όλων των αντικειμένων της σελίδας (Cmd/Ctrl+A)' : 'Select all blocks on this page (Cmd/Ctrl+A)'}
              >
                <span>{locale === 'el' ? 'Όλα' : 'All'}</span>
              </button>
            )}
            {selectedBlocks.length < blocks.length && (
              <button
                type="button"
                onClick={handleSelectFromHereDown}
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white hover:bg-[#eef3f8] border border-[#dfd8cb] text-[10.5px] font-bold text-[#1b2a4a] transition cursor-pointer"
                title={locale === 'el' ? 'Επιλογή αυτού και όλων όσων βρίσκονται από κάτω (για να ανοίξεις χώρο)' : 'Select this and everything below'}
              >
                <span>{locale === 'el' ? '↓ Από εδώ και κάτω' : '↓ This & below'}</span>
              </button>
            )}
            {selectedBlocks.length >= 2 && (
              <button
                type="button"
                onClick={handleToggleGroupSelected}
                className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[10.5px] font-bold transition cursor-pointer ${
                  areSelectedGrouped
                    ? 'bg-[#1b2a4a] text-white border-[#1b2a4a]'
                    : 'bg-[#eef3f8] hover:bg-white text-[#1b2a4a] border-[#c8d6e5]'
                }`}
                title={areSelectedGrouped ? 'Κατάργηση Ομάδας' : 'Ομαδοποίηση επιλεγμένων'}
              >
                {areSelectedGrouped ? (
                  <Ungroup className="w-3 h-3" />
                ) : (
                  <Group className="w-3 h-3" />
                )}
                <span>{areSelectedGrouped ? 'Απο-ομαδ.' : 'Ομάδα'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => handleDuplicateBlock(selectedBlocks[0])}
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white hover:bg-[#eef3f8] border border-[#dfd8cb] text-[10.5px] font-bold text-[#1b2a4a] transition cursor-pointer"
              title="Αντιγραφή επιλεγμένων (Copy)"
            >
              <Copy className="w-3 h-3" />
              <span>Copy</span>
            </button>
            <button
              type="button"
              onClick={() => handleCutBlock(selectedBlocks[0])}
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white hover:bg-[#eef3f8] border border-[#dfd8cb] text-[10.5px] font-bold text-[#1b2a4a] transition cursor-pointer"
              title="Αποκοπή επιλεγμένων (Cut)"
            >
              <Scissors className="w-3 h-3" />
              <span>Cut</span>
            </button>
            <button
              type="button"
              onClick={handleMultiDeleteSelected}
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[#fdf2f2] hover:bg-[#fae4e4] border border-[#f5c2c2] text-[10.5px] font-bold text-[#881337] transition cursor-pointer"
              title="Διαγραφή επιλεγμένων (1-κλικ Undo)"
            >
              <Trash2 className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => setSelectedBlockIds([])}
              className="p-1 rounded-lg hover:bg-[#efebe3] text-[#5c768d] cursor-pointer"
              title="Αποεπιλογή (Esc)"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        );
      })()}

      {blocks.map((block) => (
        <WorksheetBlockCard
          key={block.id}
          block={block}
          autoNumber={notebookIndex.numberByBlockId[block.id]}
          allPageBlocks={blocks}
          studentTablesMap={studentTablesMap}
          onChangeStudentTableValues={handleChangeStudentTableValues}
          pW={pW}
          pH={pH}
          pageIdx={pageIdx}
          totalPages={activeNotebook?.pages?.length || 1}
          locale={locale}
          isStudentMode={isStudentMode}
          zoomRef={zoomRef}
          onUpdateBlock={handleUpdateBlock}
          onDeleteBlock={handleDeleteBlock}
          onDuplicateBlock={handleDuplicateBlock}
          onCutBlock={handleCutBlock}
          onFavoriteBlock={handleFavoriteBlock}
          onMoveBlockToPage={handleMoveBlockToPage}
          onAlignmentGuidesChange={setAlignmentGuides}
          studentYOffset={studentYOffsets[block.id] || 0}
          isSelected={selectedBlockIds.includes(block.id)}
          onShiftToggleSelect={handleShiftToggleSelect}
          onToggleSelect={handleShiftToggleSelect}
          onGroupDragCommit={handleGroupDragCommit}
          groupPeerBlockIds={
            selectedBlockIds.length >= 2 && selectedBlockIds.includes(block.id)
              ? selectedBlockIds.filter((id) => id !== block.id)
              : undefined
          }
          groupPeerTextIds={
            selectedBlockIds.length >= 2 && selectedBlockIds.includes(block.id) ? bandTextIds : undefined
          }
        />
      ))}
    </>
  );
};

export default PageWorksheetBlocksOverlay;
