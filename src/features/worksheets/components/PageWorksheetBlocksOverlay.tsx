import React, { useEffect, useMemo, useState } from 'react';
import type { NotePage } from '../../../types/note';
import type { WorksheetBlockObject } from '../types';
import { getActiveCanvasLocale } from '../../../i18n/canvasLocale';
import type { EditorPagesWorkspaceCtx } from '../../../components/workspace/EditorPagesWorkspace';
import { WorksheetBlockCard } from './WorksheetBlockCard';
import type { StudentTableLiveValues, StudentTablesLiveMap } from './TableGraphAndVideoBlocks';
import {
  cloneWorksheetBlockForInsert,
  copyWorksheetBlockToClipboard,
  saveFavoriteWorksheetBlock,
} from '../favoriteWorksheetBlocksStore';
import { computeNotebookWorksheetIndex } from '../worksheetIndexUtils';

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

  if (blocks.length === 0) return null;

  const updateThisPage = (updater: (page: NotePage) => NotePage, recordUndo: boolean) => {
    if (isCurrentActive && updateActivePage) {
      if (recordUndo && suppressNextUndoRecordRef) suppressNextUndoRecordRef.current = false;
      updateActivePage(updater, recordUndo);
      return;
    }
    if (!activeNotebook || !setNotebooks) return;
    userEditedInSessionRef?.current?.add(activeNotebook.id);
    markNotebookMetaDirty?.(activeNotebook.id);
    setNotebooks((prev: any[]) =>
      prev.map((nb) =>
        nb.id === activeNotebook.id
          ? {
              ...nb,
              updatedAt: new Date().toISOString(),
              pages: nb.pages.map((p: NotePage) => (p.id === pageObj.id ? updater(p) : p)),
            }
          : nb
      )
    );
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

  const handleDuplicateBlock = (src: WorksheetBlockObject) => {
    copyWorksheetBlockToClipboard(src);
    const nx = Math.round(Math.max(12, Math.min(pW - src.width - 12, src.x + 26)));
    const ny = Math.round(Math.max(12, Math.min(pH - 120, src.y + 26)));
    const cloned = cloneWorksheetBlockForInsert(src, nx, ny, blocks, src.layerId, (src.zOrder || 130) + 1);
    updateThisPage(
      (p) => ({
        ...p,
        worksheetBlocks: [...(p.worksheetBlocks || []), cloned],
      }),
      true
    );
    showToast?.(
      locale === 'el'
        ? '📋 Αντιγράφηκε & προστέθηκε διπλότυπο (διαθέσιμο και για Επικόλληση σε άλλη σελίδα).'
        : '📋 Copied & duplicated (also available to Paste on any page).'
    );
  };

  const handleCutBlock = (src: WorksheetBlockObject) => {
    copyWorksheetBlockToClipboard(src);
    updateThisPage(
      (p) => ({
        ...p,
        worksheetBlocks: (p.worksheetBlocks || []).filter((b) => b.id !== src.id),
      }),
      true
    );
    showToast?.(
      locale === 'el'
        ? '✂️ Αποκόπηκε — πάτα «Επικόλληση» σε όποια σελίδα ή τετράδιο θέλεις (1-κλικ Undo).'
        : '✂️ Cut — click "Paste Block" on any page or notebook (1-click Undo).'
    );
  };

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

    const targetY = direction === 'next' ? 48 : Math.max(48, pH - Math.max(160, src.height) - 48);
    const movedBlock: WorksheetBlockObject = {
      ...src,
      x: Math.round(Math.max(12, Math.min(pW - src.width - 12, landingX))),
      y: Math.round(targetY),
    };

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
                    worksheetBlocks: (p.worksheetBlocks || []).filter((b) => b.id !== src.id),
                  };
                }
                if (p.id === targetPage.id) {
                  return {
                    ...p,
                    worksheetBlocks: [...(p.worksheetBlocks || []), movedBlock],
                  };
                }
                return p;
              }),
            }
          : nb
      )
    );
    scrollToPageIndex?.(targetPageIdx);
    showToast?.(
      locale === 'el'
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
        />
      ))}
    </>
  );
};

export default PageWorksheetBlocksOverlay;
