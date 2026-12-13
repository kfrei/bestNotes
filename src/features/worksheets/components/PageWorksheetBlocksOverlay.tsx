import React, { useEffect, useState } from 'react';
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
  isCurrentActive,
  pW,
  pH,
}) => {
  const blocks = pageObj.worksheetBlocks || [];
  const [studentPreview, setStudentPreview] = useState<boolean>(() => getWorksheetStudentPreviewMode());
  const [studentTablesMap, setStudentTablesMap] = useState<StudentTablesLiveMap>({});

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

  if (blocks.length === 0) return null;

  const locale = getActiveCanvasLocale() === 'el' ? 'el' : 'en';
  const {
    activeNotebook,
    isLivePdfMode,
    markNotebookMetaDirty,
    setNotebooks,
    showToast,
    suppressNextUndoRecordRef,
    updateActivePage,
    userEditedInSessionRef,
    zoomRef,
  } = ctx;

  const isStudentMode = Boolean(isLivePdfMode) || studentPreview;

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

  const handleFavoriteBlock = (src: WorksheetBlockObject) => {
    saveFavoriteWorksheetBlock(src, locale);
    showToast?.(
      locale === 'el'
        ? '❤️ Αποθηκεύτηκε στα Αγαπημένα Φύλλου Εργασίας.'
        : '❤️ Saved to Worksheet Favorites.'
    );
  };

  return (
    <>
      {blocks.map((block) => (
        <WorksheetBlockCard
          key={block.id}
          block={block}
          allPageBlocks={blocks}
          studentTablesMap={studentTablesMap}
          onChangeStudentTableValues={handleChangeStudentTableValues}
          pW={pW}
          pH={pH}
          locale={locale}
          isStudentMode={isStudentMode}
          zoomRef={zoomRef}
          onUpdateBlock={handleUpdateBlock}
          onDeleteBlock={handleDeleteBlock}
          onDuplicateBlock={handleDuplicateBlock}
          onFavoriteBlock={handleFavoriteBlock}
        />
      ))}
    </>
  );
};

export default PageWorksheetBlocksOverlay;
