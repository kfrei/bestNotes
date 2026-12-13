import type React from 'react';
import {
  getPageLogicalHeight,
  getPageLogicalWidth,
  type ImageObject,
  type NotePage,
  type Notebook,
  type StrokeObject,
  type TextObject,
} from '../../types/note';
import {
  getMonotonicIsoTimestamp,
  markNotebookMetaDirty,
  markNotebookPageDirty,
} from '../../services/storage';

export interface CrossPageDropTarget {
  targetPageIdx: number;
  pageX: number;
  pageY: number;
  targetW: number;
  targetH: number;
}

/**
 * Checks whether a viewport pointer coordinate `(clientX, clientY)` landed over
 * a DIFFERENT `<canvas data-eb-page-canvas="true">` page than `sourcePageIdx`.
 * Returns logical page coordinates on the target page, or `null` if still on the same page.
 */
export function detectCrossPageDropTarget(
  clientX: number,
  clientY: number,
  sourcePageIdx: number
): CrossPageDropTarget | null {
  if (typeof document === 'undefined') return null;
  const canvases = Array.from(
    document.querySelectorAll<HTMLCanvasElement>('canvas[data-eb-page-canvas="true"]')
  );
  if (canvases.length <= 1) return null;

  // 1. Exact hit inside another page's bounding rect (with a small 14px vertical margin for page gaps)
  for (const canvas of canvases) {
    const idxRaw = canvas.getAttribute('data-eb-page-idx');
    if (idxRaw === null) continue;
    const idx = Number(idxRaw);
    if (!Number.isFinite(idx) || idx === sourcePageIdx) continue;

    const rect = canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) continue;

    const padY = 14;
    const padX = 24;
    if (
      clientX >= rect.left - padX &&
      clientX <= rect.right + padX &&
      clientY >= rect.top - padY &&
      clientY <= rect.bottom + padY
    ) {
      const targetW = Number(canvas.getAttribute('data-eb-page-w')) || 794;
      const targetH = Number(canvas.getAttribute('data-eb-page-h')) || 1123;
      const rx = (clientX - rect.left) / rect.width;
      const ry = (clientY - rect.top) / rect.height;
      return {
        targetPageIdx: idx,
        pageX: Math.max(24, Math.min(targetW - 24, rx * targetW)),
        pageY: Math.max(24, Math.min(targetH - 24, ry * targetH)),
        targetW,
        targetH,
      };
    }
  }
  return null;
}

function translateStrokeObject(
  s: StrokeObject,
  dx: number,
  dy: number,
  targetLayerId: string
): StrokeObject {
  return {
    ...s,
    layerId: targetLayerId,
    points: (s.points || []).map((pt: any) => ({
      ...pt,
      x: pt.x + dx,
      y: pt.y + dy,
      ...(typeof pt.cp1x === 'number' ? { cp1x: pt.cp1x + dx } : {}),
      ...(typeof pt.cp1y === 'number' ? { cp1y: pt.cp1y + dy } : {}),
      ...(typeof pt.cp2x === 'number' ? { cp2x: pt.cp2x + dx } : {}),
      ...(typeof pt.cp2y === 'number' ? { cp2y: pt.cp2y + dy } : {}),
    })),
    ...(s.circuitBox
      ? {
          circuitBox: {
            ...s.circuitBox,
            cx: s.circuitBox.cx + dx,
            termY: s.circuitBox.termY + dy,
          },
        }
      : {}),
  };
}

export interface TransferCanvasObjectsParams {
  activeNotebookId: string;
  sourcePageIdx: number;
  target: CrossPageDropTarget;
  strokeIds: string[];
  imageIds: string[];
  textIds: string[];
  getStrokeBounds?: (stroke: StrokeObject) => { minX: number; minY: number; maxX: number; maxY: number };
  notebooksRef: React.MutableRefObject<Notebook[]>;
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
  activeDrawingPageIndexRef?: React.MutableRefObject<number>;
  setActivePageIndex?: React.Dispatch<React.SetStateAction<number>>;
  userEditedInSessionRef?: React.MutableRefObject<Set<string>>;
  setIsDirty?: React.Dispatch<React.SetStateAction<boolean>>;
  pushUndoSnapshot?: (pageSnap: NotePage, clearRedo?: boolean) => void;
  clonePageFast?: (p: NotePage) => NotePage;
  showToast?: (msg: string) => void;
}

/**
 * Atomically transfers any combination of selected Images, Strokes/Shapes, Texts, and Groups
 * from `sourcePageIdx` to `target.targetPageIdx`, placing their bounding box cleanly at
 * `(target.pageX, target.pageY)` with full dirty-page tracking and 1-click Undo support.
 */
export function transferCanvasObjectsAcrossPages(params: TransferCanvasObjectsParams): boolean {
  const {
    activeNotebookId,
    sourcePageIdx,
    target,
    strokeIds,
    imageIds,
    textIds,
    getStrokeBounds,
    notebooksRef,
    setNotebooks,
    activeDrawingPageIndexRef,
    setActivePageIndex,
    userEditedInSessionRef,
    setIsDirty,
    pushUndoSnapshot,
    clonePageFast,
    showToast,
  } = params;

  const currentNotebooks = notebooksRef.current;
  const nb = currentNotebooks.find((n) => n.id === activeNotebookId);
  if (!nb) return false;
  const sourcePage = nb.pages[sourcePageIdx];
  const targetPage = nb.pages[target.targetPageIdx];
  if (!sourcePage || !targetPage || sourcePage.id === targetPage.id) return false;

  // Expand selection to include any siblings sharing a `groupId` with the moved objects
  const strokeIdSet = new Set(strokeIds);
  const imageIdSet = new Set(imageIds);
  const textIdSet = new Set(textIds);

  const groupIds = new Set<string>();
  (sourcePage.strokes || []).forEach((s) => {
    if (strokeIdSet.has(s.id) && s.groupId) groupIds.add(s.groupId);
  });
  (sourcePage.images || []).forEach((im) => {
    if (imageIdSet.has(im.id) && im.groupId) groupIds.add(im.groupId);
  });
  (sourcePage.texts || []).forEach((t) => {
    if (textIdSet.has(t.id) && t.groupId) groupIds.add(t.groupId);
  });

  if (groupIds.size > 0) {
    (sourcePage.strokes || []).forEach((s) => {
      if (s.groupId && groupIds.has(s.groupId)) strokeIdSet.add(s.id);
    });
    (sourcePage.images || []).forEach((im) => {
      if (im.groupId && groupIds.has(im.groupId)) imageIdSet.add(im.id);
    });
    (sourcePage.texts || []).forEach((t) => {
      if (t.groupId && groupIds.has(t.groupId)) textIdSet.add(t.id);
    });
  }

  const movingStrokes = (sourcePage.strokes || []).filter((s) => strokeIdSet.has(s.id));
  const movingImages = (sourcePage.images || []).filter((im) => imageIdSet.has(im.id));
  const movingTexts = (sourcePage.texts || []).filter((t) => textIdSet.has(t.id));

  if (movingStrokes.length === 0 && movingImages.length === 0 && movingTexts.length === 0) {
    return false;
  }

  // Compute combined bounding box on the source page
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const s of movingStrokes) {
    if (getStrokeBounds) {
      const b = getStrokeBounds(s);
      minX = Math.min(minX, b.minX);
      minY = Math.min(minY, b.minY);
      maxX = Math.max(maxX, b.maxX);
      maxY = Math.max(maxY, b.maxY);
    } else {
      for (const pt of s.points || []) {
        minX = Math.min(minX, pt.x);
        minY = Math.min(minY, pt.y);
        maxX = Math.max(maxX, pt.x);
        maxY = Math.max(maxY, pt.y);
      }
    }
  }
  for (const im of movingImages) {
    minX = Math.min(minX, im.x);
    minY = Math.min(minY, im.y);
    maxX = Math.max(maxX, im.x + (im.width || 120));
    maxY = Math.max(maxY, im.y + (im.height || 120));
  }
  for (const t of movingTexts) {
    const tw = t.boxWidth || Math.max(80, (t.text || '').length * (t.fontSize || 18) * 0.55);
    const th = t.boxHeight || Math.max(28, (t.fontSize || 18) * 1.4);
    minX = Math.min(minX, t.x);
    minY = Math.min(minY, t.y);
    maxX = Math.max(maxX, t.x + tw);
    maxY = Math.max(maxY, t.y + th);
  }

  if (!Number.isFinite(minX) || !Number.isFinite(minY)) return false;

  const boxW = Math.max(10, maxX - minX);
  const boxH = Math.max(10, maxY - minY);
  const tW = getPageLogicalWidth(targetPage) || target.targetW;
  const tH = getPageLogicalHeight(targetPage) || target.targetH;

  // Center the moved bounding box on the drop coordinate, clamped comfortably inside the target page
  const desiredMinX = Math.max(12, Math.min(tW - boxW - 12, target.pageX - boxW / 2));
  const desiredMinY = Math.max(12, Math.min(tH - boxH - 12, target.pageY - boxH / 2));
  const dx = desiredMinX - minX;
  const dy = desiredMinY - minY;

  const targetLayerIds = new Set((targetPage.layers || []).map((l) => l.id));
  const fallbackLayerId = targetPage.layers?.[0]?.id || 'layer-1';
  const resolveLayerId = (oldId: string) => (targetLayerIds.has(oldId) ? oldId : fallbackLayerId);

  // Record Undo snapshots for both affected pages before mutating
  if (pushUndoSnapshot && clonePageFast) {
    pushUndoSnapshot(clonePageFast(sourcePage), true);
    pushUndoSnapshot(clonePageFast(targetPage), false);
  }

  const movedStrokes: StrokeObject[] = movingStrokes.map((s) =>
    translateStrokeObject(s, dx, dy, resolveLayerId(s.layerId))
  );
  const movedImages: ImageObject[] = movingImages.map((im) => ({
    ...im,
    layerId: resolveLayerId(im.layerId),
    x: Math.round(im.x + dx),
    y: Math.round(im.y + dy),
  }));
  const movedTexts: TextObject[] = movingTexts.map((t) => ({
    ...t,
    layerId: resolveLayerId(t.layerId),
    x: Math.round(t.x + dx),
    y: Math.round(t.y + dy),
  }));

  const nextUpdatedAt = getMonotonicIsoTimestamp(nb.updatedAt);
  const nextNotebooks = currentNotebooks.map((item) => {
    if (item.id !== nb.id) return item;
    return {
      ...item,
      updatedAt: nextUpdatedAt,
      pages: item.pages.map((p) => {
        if (p.id === sourcePage.id) {
          return {
            ...p,
            strokes: (p.strokes || []).filter((s) => !strokeIdSet.has(s.id)),
            images: (p.images || []).filter((im) => !imageIdSet.has(im.id)),
            texts: (p.texts || []).filter((t) => !textIdSet.has(t.id)),
          };
        }
        if (p.id === targetPage.id) {
          return {
            ...p,
            strokes: [...(p.strokes || []), ...movedStrokes],
            images: [...(p.images || []), ...movedImages],
            texts: [...(p.texts || []), ...movedTexts],
          };
        }
        return p;
      }),
    };
  });

  notebooksRef.current = nextNotebooks;
  markNotebookPageDirty(nb.id, sourcePage.id);
  markNotebookPageDirty(nb.id, targetPage.id);
  markNotebookMetaDirty(nb.id);
  userEditedInSessionRef?.current?.add(nb.id);
  setIsDirty?.(true);
  setNotebooks(nextNotebooks);

  if (activeDrawingPageIndexRef) {
    activeDrawingPageIndexRef.current = target.targetPageIdx;
  }
  setActivePageIndex?.(target.targetPageIdx);

  showToast?.(`📄 Μεταφέρθηκε στη Σελίδα ${target.targetPageIdx + 1}.`);
  return true;
}
