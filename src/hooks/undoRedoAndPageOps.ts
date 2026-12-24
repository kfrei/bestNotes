import type React from "react";
import { NotePage, getPageLogicalHeight, getPageLogicalWidth } from "../types/note";
import { refitPageContentToOrientation } from "../utils/pageOrientationRefit";
import { computeFloatingPanelPageShiftX } from "../utils/floatingPanelPageShift";
import {
  getMonotonicIsoTimestamp,
  markNotebookMetaDirty,
  markNotebookPageDirty,
  saveUserEditedSessionIds,
} from "../services/storage";
import type { Notebook } from "../types/note";

export interface createClonePageFastCtx {

  [key: string]: any;
}

export function createClonePageFast(fnCtx: createClonePageFastCtx) {

  const clonePageFast = (p: NotePage): NotePage => ({
    ...p,
    layers: (p.layers || []).map((l) => ({ ...l })),
    strokes: (p.strokes || []).map((s) => ({
      ...s,
      points: (s.points || []).map((pt) => ({ ...pt })),
      keyNodeIndices: s.keyNodeIndices ? [...s.keyNodeIndices] : undefined,
      springSupport: s.springSupport ? { ...s.springSupport } : undefined,
      rodSupport: s.rodSupport ? { ...s.rodSupport } : undefined,
      circuitBox: s.circuitBox ? { ...s.circuitBox } : undefined,
    })),
    texts: (p.texts || []).map((t) => ({
      ...t,
      spans: t.spans ? t.spans.map((sp) => ({ ...sp })) : undefined,
    })),
    images: (p.images || []).map((im) => ({
      ...im,
      clipPolygon: im.clipPolygon ? im.clipPolygon.map((cp) => ({ ...cp })) : undefined,
    })),
    tapes: (p.tapes || []).map((tp) => ({ ...tp })),
    angleMarks: p.angleMarks
      ? p.angleMarks.map((m) => ({ ...m, armA: { ...m.armA }, armB: { ...m.armB } }))
      : undefined,
    ruler: p.ruler ? { ...p.ruler } : undefined,
    springSims: p.springSims
      ? p.springSims.map((sm) => ({
          ...sm,
          graphs: sm.graphs
            ? {
                xt: sm.graphs.xt ? { ...sm.graphs.xt } : { visible: false },
                vt: sm.graphs.vt ? { ...sm.graphs.vt } : { visible: false },
                at: sm.graphs.at ? { ...sm.graphs.at } : { visible: false },
                hooke: sm.graphs.hooke ? { ...sm.graphs.hooke } : undefined,
              }
            : {
                xt: { visible: false },
                vt: { visible: false },
                at: { visible: false },
              },
          hookeMeasurements: sm.hookeMeasurements
            ? sm.hookeMeasurements.map((m) => ({ ...m }))
            : undefined,
          hookePlottedWeights: sm.hookePlottedWeights ? [...sm.hookePlottedWeights] : undefined,
        }))
      : undefined,
    forceSims: p.forceSims
      ? p.forceSims.map((fs) => ({
          ...fs,
          calcBoxPos: fs.calcBoxPos ? { ...fs.calcBoxPos } : undefined,
        }))
      : undefined,
    circuitSims: p.circuitSims
      ? p.circuitSims.map((cs) => ({
          ...cs,
          strokeIds: cs.strokeIds ? [...cs.strokeIds] : [],
          rawStrokesBackup: cs.rawStrokesBackup
            ? cs.rawStrokesBackup.map((rs) => ({
                ...rs,
                points: (rs.points || []).map((pt) => ({ ...pt })),
              }))
            : undefined,
        }))
      : undefined,
    atomSims: p.atomSims
      ? p.atomSims.map((as) => ({
          ...as,
          atoms: (as.atoms || []).map((at) => ({ ...at })),
          bonds: as.bonds ? as.bonds.map((b) => ({ ...b })) : [],
          reactionCharColors: as.reactionCharColors ? [...as.reactionCharColors] : undefined,
        }))
      : undefined,
    heatSims: p.heatSims
      ? p.heatSims.map((hs) => ({
          ...hs,
          objects: (hs.objects || []).map((obj) => ({
            ...obj,
            burnerState: obj.burnerState ? { ...obj.burnerState } : undefined,
            containerState: obj.containerState ? { ...obj.containerState } : undefined,
            thermometerState: obj.thermometerState ? { ...obj.thermometerState } : undefined,
            tripodState: obj.tripodState ? { ...obj.tripodState } : undefined,
          })),
          graph: hs.graph
            ? { ...hs.graph, boundContainerIds: hs.graph.boundContainerIds ? [...hs.graph.boundContainerIds] : undefined }
            : { visible: false, x: 0, y: 0, width: 260, height: 180 },
          graphs: hs.graphs
            ? hs.graphs.map((g) => ({
                ...g,
                boundContainerIds: g.boundContainerIds ? [...g.boundContainerIds] : undefined,
              }))
            : undefined,
          history: hs.history ? hs.history.slice() : [],
          elapsedSec: hs.elapsedSec ?? 0,
          ambientTemperature: hs.ambientTemperature ?? 20,
        }))
      : undefined,
    activeHeatSimId: p.activeHeatSimId,
    activeCircuitSimId: p.activeCircuitSimId,
    activeSpringSimId: p.activeSpringSimId,
    activeForceSimId: p.activeForceSimId,
    activeAtomSimId: p.activeAtomSimId,
    worksheetBlocks: p.worksheetBlocks
      ? p.worksheetBlocks.map((wb) =>
          typeof structuredClone === 'function' ? structuredClone(wb) : JSON.parse(JSON.stringify(wb))
        )
      : undefined,
    aiAnimations: p.aiAnimations ? p.aiAnimations.map((a) => ({ ...a })) : undefined,
    gravityGraphs: p.gravityGraphs
      ? typeof structuredClone === 'function'
        ? structuredClone(p.gravityGraphs)
        : JSON.parse(JSON.stringify(p.gravityGraphs))
      : undefined,
  });

  return clonePageFast;
}

export interface createIsSamePageStateForUndoCtx {

  [key: string]: any;
}

export function createIsSamePageStateForUndo(fnCtx: createIsSamePageStateForUndoCtx) {

  const isSamePageStateForUndo = (a: NotePage, b: NotePage): boolean => {
    if (a === b) return true;

    const eqVal = (x: unknown, y: unknown, depth = 0): boolean => {
      if (x === y) return true;
      if (x == null || y == null) return x == null && y == null;
      if (typeof x === 'number' && typeof y === 'number') {
        if (Number.isNaN(x) && Number.isNaN(y)) return true;
        return Math.abs(x - y) <= 0.05;
      }
      if (typeof x !== typeof y || typeof x !== 'object') return false;
      if (depth > 8) return false;
      if (Array.isArray(x)) {
        if (!Array.isArray(y) || x.length !== y.length) return false;
        for (let i = 0; i < x.length; i++) {
          if (!eqVal(x[i], y[i], depth + 1)) return false;
        }
        return true;
      }
      if (Array.isArray(y)) return false;
      const ox = x as Record<string, unknown>;
      const oy = y as Record<string, unknown>;
      const kx = Object.keys(ox);
      const ky = Object.keys(oy);
      let nonUndefX = 0;
      for (let i = 0; i < kx.length; i++) {
        const k = kx[i];
        const vx = ox[k];
        if (vx === undefined) continue;
        nonUndefX++;
        if (!eqVal(vx, oy[k], depth + 1)) return false;
      }
      let nonUndefY = 0;
      for (let i = 0; i < ky.length; i++) {
        if (oy[ky[i]] !== undefined) nonUndefY++;
      }
      return nonUndefX === nonUndefY;
    };

    if (
      a.id !== b.id ||
      a.template !== b.template ||
      (a.paperColor || '') !== (b.paperColor || '') ||
      a.orientation !== b.orientation ||
      (a.rotation || 0) !== (b.rotation || 0) ||
      (a.backgroundDataUrl || '') !== (b.backgroundDataUrl || '') ||
      a.strokes.length !== b.strokes.length ||
      (a.texts?.length || 0) !== (b.texts?.length || 0) ||
      (a.images?.length || 0) !== (b.images?.length || 0) ||
      (a.tapes?.length || 0) !== (b.tapes?.length || 0) ||
      (a.layers?.length || 0) !== (b.layers?.length || 0) ||
      (a.angleMarks?.length || 0) !== (b.angleMarks?.length || 0) ||
      (a.springSims?.length || 0) !== (b.springSims?.length || 0) ||
      (a.forceSims?.length || 0) !== (b.forceSims?.length || 0) ||
      (a.circuitSims?.length || 0) !== (b.circuitSims?.length || 0) ||
      (a.atomSims?.length || 0) !== (b.atomSims?.length || 0) ||
      (a.heatSims?.length || 0) !== (b.heatSims?.length || 0) ||
      (a.worksheetBlocks?.length || 0) !== (b.worksheetBlocks?.length || 0) ||
      (a.aiAnimations?.length || 0) !== (b.aiAnimations?.length || 0) ||
      a.activeHeatSimId !== b.activeHeatSimId ||
      a.activeCircuitSimId !== b.activeCircuitSimId ||
      a.activeSpringSimId !== b.activeSpringSimId ||
      a.activeForceSimId !== b.activeForceSimId ||
      a.activeAtomSimId !== b.activeAtomSimId
    ) {
      return false;
    }

    if (!eqVal(a.ruler, b.ruler)) return false;
    if (!eqVal(a.strokes, b.strokes)) return false;
    if (!eqVal(a.texts || [], b.texts || [])) return false;
    if (!eqVal(a.images || [], b.images || [])) return false;
    if (!eqVal(a.tapes || [], b.tapes || [])) return false;
    if (!eqVal(a.layers || [], b.layers || [])) return false;
    if (!eqVal(a.angleMarks || [], b.angleMarks || [])) return false;
    if (!eqVal(a.springSims || [], b.springSims || [])) return false;
    if (!eqVal(a.forceSims || [], b.forceSims || [])) return false;
    if (!eqVal(a.circuitSims || [], b.circuitSims || [])) return false;
    if (!eqVal(a.atomSims || [], b.atomSims || [])) return false;
    if (!eqVal(a.heatSims || [], b.heatSims || [])) return false;
    if (!eqVal(a.worksheetBlocks || [], b.worksheetBlocks || [])) return false;
    if (!eqVal(a.aiAnimations || [], b.aiAnimations || [])) return false;
    if (!eqVal(a.gravityGraphs, b.gravityGraphs)) return false;

    return true;
  };

  return isSamePageStateForUndo;
}

export interface createUpdateActivePageCtx {
  activeNotebookLiveRef: React.MutableRefObject<Notebook>;
  notebooksRef: React.MutableRefObject<Notebook[]>;
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
  [key: string]: any;
}

export function createUpdateActivePage(fnCtx: createUpdateActivePageCtx) {
  const {
    activeDrawingPageIndexRef,
    activeNotebookLiveRef,
    activePageIndexLiveRef,
    clonePageFast,
    draggingAtomHandleRef,
    draggingForceHandleRef,
    draggingSpringAmpHandleRef,
    draggingSpringGraphRef,
    draggingSpringGraphResizeRef,
    draggingSpringMassRef,
    isDrawingRef,
    isSamePageStateForUndo,
    notebooksRef,
    pushUndoSnapshot,
    remoteUpdatedAtMapRef,
    setIsDirty,
    setNotebooks,
    setSyncStatus,
    simDragCommitRafRef,
    suppressNextUndoRecordRef,
    userEditedInSessionRef
  } = fnCtx;

  const updateActivePage = (updater: (prev: NotePage) => NotePage, recordUndo = true) => {
      const isSandbox = Boolean(fnCtx.isLivePdfModeRef?.current || fnCtx.isAdminViewerModeRef?.current);
      const liveNbId = activeNotebookLiveRef.current.id;
      const targetIdx = isDrawingRef.current
        ? (activeDrawingPageIndexRef.current ?? activePageIndexLiveRef.current)
        : activePageIndexLiveRef.current;
      const shouldRecordUndo = !isSandbox && recordUndo && !suppressNextUndoRecordRef.current;
      suppressNextUndoRecordRef.current = false;

      // Compute synchronously against notebooksRef.current so pushUndoSnapshot & notebooksRef never race with React async batching!
      const baseNotebooks = notebooksRef.current;
      let didChangeAny = false;
      const nextNotebooks = baseNotebooks.map((nb) => {
        if (nb.id !== liveNbId) return nb;
        const safeIdx = Math.min(targetIdx, nb.pages.length - 1);
        const currentPage = nb.pages[safeIdx] || nb.pages[0];
        if (!currentPage) return nb;
        const preSnap = shouldRecordUndo ? clonePageFast(currentPage) : null;
        const updatedPage = updater(currentPage);
        if (updatedPage === currentPage && !preSnap) return nb;
        if (preSnap && !isSamePageStateForUndo(preSnap, updatedPage)) {
          pushUndoSnapshot(preSnap, true);
        } else if (updatedPage === currentPage) {
          return nb;
        }
        didChangeAny = true;
        if (!isSandbox) {
          markNotebookPageDirty(nb.id, updatedPage.id);
        }
        const newPages = [...nb.pages];
        newPages[safeIdx] = updatedPage;
        return {
          ...nb,
          updatedAt: isSandbox
            ? nb.updatedAt
            : getMonotonicIsoTimestamp(nb.updatedAt, remoteUpdatedAtMapRef.current.get(nb.id)),
          pages: newPages,
        };
      });

      if (!didChangeAny) return;
      if (!isSandbox && !userEditedInSessionRef.current.has(liveNbId)) {
        userEditedInSessionRef.current.add(liveNbId);
        markNotebookMetaDirty(liveNbId);
        saveUserEditedSessionIds(userEditedInSessionRef.current);
      }
      notebooksRef.current = nextNotebooks;
      const liveNb = nextNotebooks.find((n) => n.id === liveNbId);
      if (liveNb) activeNotebookLiveRef.current = liveNb;

      const isHighFreqSimDrag =
        !shouldRecordUndo &&
        isDrawingRef.current &&
        (draggingAtomHandleRef.current !== null ||
          draggingForceHandleRef.current !== null ||
          draggingSpringAmpHandleRef.current !== null ||
          draggingSpringGraphResizeRef.current !== null ||
          draggingSpringGraphRef.current !== null ||
          draggingSpringMassRef.current !== null);

      if (isHighFreqSimDrag) {
        if (simDragCommitRafRef.current === null) {
          simDragCommitRafRef.current = window.requestAnimationFrame(() => {
            simDragCommitRafRef.current = null;
            setNotebooks(notebooksRef.current);
            if (!isSandbox) {
              setIsDirty(true);
              setSyncStatus('dirty');
            }
          });
        }
      } else {
        if (simDragCommitRafRef.current !== null) {
          window.cancelAnimationFrame(simDragCommitRafRef.current);
          simDragCommitRafRef.current = null;
        }
        setNotebooks(nextNotebooks);
        if (!isSandbox) {
          setIsDirty(true);
          setSyncStatus('dirty');
        }
      }
    };

  return updateActivePage;
}

export interface createHandleUndoCtx {
  activeNotebook: Notebook;
  activeNotebookLiveRef: React.MutableRefObject<Notebook>;
  activePage: NotePage;
  notebooksRef: React.MutableRefObject<Notebook[]>;
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
  setSelectedImageIds: React.Dispatch<React.SetStateAction<string[]>>;
  setSelectedLassoTextIds: React.Dispatch<React.SetStateAction<string[]>>;
  setSelectedStrokeIds: React.Dispatch<React.SetStateAction<string[]>>;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createHandleUndo(fnCtx: createHandleUndoCtx) {
  const {
    MAX_UNDO_STACK_SIZE,
    activeDrawingPageIndexRef,
    activeNotebook,
    activeNotebookLiveRef,
    activePage,
    activePageIndex,
    activePageIndexLiveRef,
    applyPaperTransformDirect,
    circuitProposal,
    clonePageFast,
    deletedPageRestoreMapRef,
    draggingProposalCornerRef,
    flushPendingSimDragCommit,
    isCleanProjectorMode,
    isDrawingRef,
    isSamePageStateForUndo,
    notebooksRef,
    proposalOverlayHitRef,
    redoStackRef,
    remoteUpdatedAtMapRef,
    renderStaticSceneRef,
    setActiveNodeStrokeId,
    setActivePageIndex,
    setCircuitProposal,
    setEditingTextId,
    setImageCropMode,
    setIsDirty,
    setIsSimulating,
    setNotebooks,
    setRedoStack,
    setSelectedImageId,
    setSelectedImageIds,
    setSelectedLassoTextIds,
    setSelectedStrokeIds,
    setSelectedTextId,
    setSimCircuitSwitchClosed,
    setSyncStatus,
    setUndoStack,
    showToast,
    staticPageRenderCacheRef,
    suppressNextUndoRecordRef,
    syncRuntimeSimStateToRestoredPage,
    textEditUndoRecordedForIdRef,
    totalDocumentHeightRef,
    undoStackRef,
    updateActivePage,
    userEditedInSessionRef,
    zoomRef,
    PAGE_GAP
  } = fnCtx;

  const handleUndo = () => {
    if (circuitProposal && circuitProposal.pageId === activePage.id && circuitProposal.preProposalPageSnapshot) {
      const prop = circuitProposal;
      setCircuitProposal(null);
      proposalOverlayHitRef.current = null;
      draggingProposalCornerRef.current = null;
      const snap = clonePageFast(prop.preProposalPageSnapshot!);
      updateActivePage(
        (page) => ({
          ...page,
          strokes: snap.strokes,
          texts: snap.texts,
          circuitSims: snap.circuitSims,
          activeCircuitSimId: snap.activeCircuitSimId,
        }),
        false
      );
      setSelectedStrokeIds(prop.preProposalSelectedStrokeIds || []);
      setIsSimulating(prop.preProposalIsSimulating ?? false);
      if (typeof prop.preProposalSimCircuitSwitchClosed === 'boolean') {
        setSimCircuitSwitchClosed(prop.preProposalSimCircuitSwitchClosed);
      }
      staticPageRenderCacheRef.current.delete(activePage.id);
      queueMicrotask(() => renderStaticSceneRef.current?.());
      showToast('✕ Η πρόταση ολοκλήρωσης ακυρώθηκε.');
      return;
    }

    const stack = [...undoStackRef.current];
    if (stack.length === 0) {
      showToast('ℹ️ Δεν υπάρχει προηγούμενη ενέργεια για Αναίρεση (Undo)!');
      return;
    }

    // 1-Click Undo for a deleted page (restores the entire page at its exact original index!)
    const topEntry = stack[stack.length - 1];
    // 1-Click Undo for page reordering (`__reorder_page__fromIdx__toIdx__ts`)
    if (topEntry && topEntry.id.startsWith('__reorder_page__')) {
      const parts = topEntry.id.split('__');
      const origFrom = Number(parts[2]);
      const origTo = Number(parts[3]);
      stack.pop();
      undoStackRef.current = stack;
      setUndoStack(stack);
      const liveNbId = activeNotebookLiveRef.current.id || activeNotebook.id;
      const curNb = notebooksRef.current.find((n) => n.id === liveNbId) || activeNotebook;
      if (
        Number.isFinite(origFrom) &&
        Number.isFinite(origTo) &&
        origFrom !== origTo &&
        origFrom >= 0 &&
        origTo >= 0 &&
        origFrom < curNb.pages.length &&
        origTo < curNb.pages.length
      ) {
        flushPendingSimDragCommit();
        const restoredPages = [...curNb.pages];
        const [moved] = restoredPages.splice(origTo, 1);
        restoredPages.splice(origFrom, 0, moved);

        const redoKey = `__redo_reorder_page__${origFrom}__${origTo}__${Date.now()}`;
        const nextR = [
          ...redoStackRef.current.slice(-(MAX_UNDO_STACK_SIZE - 1)),
          { ...clonePageFast(moved), id: redoKey },
        ];
        redoStackRef.current = nextR;
        setRedoStack(nextR);

        totalDocumentHeightRef.current = restoredPages.reduce(
          (acc, p, idx) => acc + getPageLogicalHeight(p) + (idx > 0 ? PAGE_GAP : 0),
          0
        );
        const nextActive = origFrom;
        let newTopY = 0;
        for (let i = 0; i < nextActive && i < restoredPages.length; i++) {
          newTopY += getPageLogicalHeight(restoredPages[i]) + PAGE_GAP;
        }
        const nextNotebooks = notebooksRef.current.map((nb) => {
          if (nb.id !== liveNbId) return nb;
          return {
            ...nb,
            updatedAt: getMonotonicIsoTimestamp(nb.updatedAt, remoteUpdatedAtMapRef.current.get(nb.id)),
            pages: restoredPages,
          };
        });
        notebooksRef.current = nextNotebooks;
        const liveNb = nextNotebooks.find((n) => n.id === liveNbId);
        if (liveNb) activeNotebookLiveRef.current = liveNb;
        userEditedInSessionRef.current.add(liveNbId);
        markNotebookMetaDirty(liveNbId);
        saveUserEditedSessionIds(userEditedInSessionRef.current);
        setNotebooks(nextNotebooks);
        setActivePageIndex(nextActive);
        activeDrawingPageIndexRef.current = nextActive;
        activePageIndexLiveRef.current = nextActive;
        setIsDirty(true);
        setSyncStatus('dirty');
        const targetPanY =
          nextActive === 0 && !isCleanProjectorMode
            ? Math.round(32 * zoomRef.current)
            : -newTopY * zoomRef.current;
        applyPaperTransformDirect(zoomRef.current, 0, targetPanY, true);
        showToast(`↩️ Αναιρέθηκε η μετακίνηση σελίδας (#${origTo + 1} → #${origFrom + 1})`);
        return;
      }
    }

    // 1-Click Undo for a deleted page (restores the entire page at its exact original index!)
    if (topEntry && topEntry.id.startsWith('__deleted_page_restore__')) {
      const restoreEntry = deletedPageRestoreMapRef.current.get(topEntry.id);
      stack.pop();
      undoStackRef.current = stack;
      setUndoStack(stack);
      if (restoreEntry) {
        flushPendingSimDragCommit();
        const liveNbId = activeNotebookLiveRef.current.id || activeNotebook.id;
        const restoredPage = clonePageFast(restoreEntry.page);
        let insertedIdx = restoreEntry.pageIndex;
        const nextNotebooks = notebooksRef.current.map((nb) => {
          if (nb.id !== liveNbId) return nb;
          const clampedIdx = Math.max(0, Math.min(restoreEntry.pageIndex, nb.pages.length));
          insertedIdx = clampedIdx;
          const newPages = [...nb.pages];
          newPages.splice(clampedIdx, 0, restoredPage);
          return {
            ...nb,
            updatedAt: getMonotonicIsoTimestamp(nb.updatedAt, remoteUpdatedAtMapRef.current.get(nb.id)),
            pages: newPages,
          };
        });
        notebooksRef.current = nextNotebooks;
        const liveNb = nextNotebooks.find((n) => n.id === liveNbId);
        if (liveNb) activeNotebookLiveRef.current = liveNb;

        // Record Redo marker so Redo can re-delete the page cleanly
        const redoKey = `__redo_delete_page__${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        deletedPageRestoreMapRef.current.set(redoKey, {
          pageIndex: insertedIdx,
          page: clonePageFast(restoredPage),
        });
        const nextR = [
          ...redoStackRef.current.slice(-(MAX_UNDO_STACK_SIZE - 1)),
          { ...clonePageFast(restoredPage), id: redoKey },
        ];
        redoStackRef.current = nextR;
        setRedoStack(nextR);

        userEditedInSessionRef.current.add(liveNbId);
        markNotebookMetaDirty(liveNbId);
        saveUserEditedSessionIds(userEditedInSessionRef.current);
        setNotebooks(nextNotebooks);
        setActivePageIndex(insertedIdx);
        activeDrawingPageIndexRef.current = insertedIdx;
        activePageIndexLiveRef.current = insertedIdx;
        setIsDirty(true);
        setSyncStatus('dirty');
        if (liveNb) {
          let newTopY = 0;
          for (let i = 0; i < insertedIdx && i < liveNb.pages.length; i++) {
            newTopY += getPageLogicalHeight(liveNb.pages[i]) + PAGE_GAP;
          }
          totalDocumentHeightRef.current = liveNb.pages.reduce(
            (acc, p, idx) => acc + getPageLogicalHeight(p) + (idx > 0 ? PAGE_GAP : 0),
            0
          );
          const targetPanY =
            insertedIdx === 0 && !isCleanProjectorMode
              ? Math.round(32 * zoomRef.current)
              : -newTopY * zoomRef.current;
          applyPaperTransformDirect(zoomRef.current, 0, targetPanY, true);
        }
        showToast(`↩️ Επαναφέρθηκε η διαγραμμένη Σελίδα #${insertedIdx + 1}!`);
        return;
      }
    }

    flushPendingSimDragCommit();
    textEditUndoRecordedForIdRef.current = null;
    suppressNextUndoRecordRef.current = false;
    const liveNbId = activeNotebookLiveRef.current.id || activeNotebook.id;
    const curNb =
      notebooksRef.current.find((n) => n.id === liveNbId) || activeNotebook;
    let prevPage: NotePage | null = null;
    let targetIdx = Math.min(
      (isDrawingRef.current ? activeDrawingPageIndexRef.current : null) ??
        activePageIndexLiveRef.current ??
        activePageIndex,
      curNb.pages.length - 1
    );
    let currentTargetPage = curNb.pages[targetIdx] || activePage;

    // Pop from stack, skipping any accidental no-op/identical snapshots so 1 click ALWAYS undoes 1 real change immediately!
    while (stack.length > 0) {
      const candidate = stack.pop()!;
      const matchedIdx = curNb.pages.findIndex((p) => p.id === candidate.id);
      const cIdx =
        matchedIdx >= 0
          ? matchedIdx
          : Math.min(
              activeDrawingPageIndexRef.current ?? activePageIndexLiveRef.current ?? activePageIndex,
              curNb.pages.length - 1
            );
      const cTarget = curNb.pages[cIdx] || activePage;
      if (!isSamePageStateForUndo(candidate, cTarget) || stack.length === 0) {
        prevPage = candidate;
        targetIdx = cIdx;
        currentTargetPage = cTarget;
        break;
      }
    }

    if (!prevPage || isSamePageStateForUndo(prevPage, currentTargetPage)) {
      undoStackRef.current = stack;
      setUndoStack(stack);
      showToast('ℹ️ Δεν υπάρχει προηγούμενη ενέργεια για Αναίρεση (Undo)!');
      return;
    }

    undoStackRef.current = stack;
    setUndoStack(stack);
    userEditedInSessionRef.current.add(liveNbId);
    saveUserEditedSessionIds(userEditedInSessionRef.current);

    const redoSnap = clonePageFast(currentTargetPage);
    const nextR = [...redoStackRef.current.slice(-(MAX_UNDO_STACK_SIZE - 1)), redoSnap];
    redoStackRef.current = nextR;
    setRedoStack(nextR);

    if (circuitProposal && circuitProposal.pageId === prevPage.id) {
      setCircuitProposal(null);
      proposalOverlayHitRef.current = null;
      draggingProposalCornerRef.current = null;
    }

    if (targetIdx !== activePageIndex) {
      activeDrawingPageIndexRef.current = targetIdx;
      activePageIndexLiveRef.current = targetIdx;
      setActivePageIndex(targetIdx);
    }
    const restoredPage = clonePageFast(prevPage);
    markNotebookPageDirty(liveNbId, restoredPage.id);
    const nextNotebooks = notebooksRef.current.map((nb) => {
      if (nb.id !== liveNbId) return nb;
      const idxById = nb.pages.findIndex((p) => p.id === restoredPage.id);
      const safeIdx = idxById >= 0 ? idxById : Math.min(targetIdx, nb.pages.length - 1);
      const newPages = [...nb.pages];
      newPages[safeIdx] = restoredPage;
      return {
        ...nb,
        updatedAt: getMonotonicIsoTimestamp(nb.updatedAt, remoteUpdatedAtMapRef.current.get(nb.id)),
        pages: newPages,
      };
    });
    notebooksRef.current = nextNotebooks;
    const liveNb = nextNotebooks.find((n) => n.id === liveNbId);
    if (liveNb) activeNotebookLiveRef.current = liveNb;
    setNotebooks(nextNotebooks);
    setIsDirty(true);
    setSyncStatus('dirty');

    syncRuntimeSimStateToRestoredPage(restoredPage);

    const validStrokeIds = new Set(restoredPage.strokes.map((s: any) => s.id));
    const validImgIds = new Set((restoredPage.images || []).map((im: any) => im.id));
    const validTxtIds = new Set((restoredPage.texts || []).map((t: any) => t.id));
    setSelectedStrokeIds((prev) => prev.filter((id) => validStrokeIds.has(id)));
    setActiveNodeStrokeId((prev: any) => (prev && validStrokeIds.has(prev) ? prev : null));
    setSelectedImageIds((prev) => prev.filter((id) => validImgIds.has(id)));
    setSelectedImageId((prev: any) => (prev && validImgIds.has(prev) ? prev : null));
    setSelectedTextId((prev: any) => (prev && validTxtIds.has(prev) ? prev : null));
    setEditingTextId(null);
    if (
      document.activeElement instanceof HTMLTextAreaElement &&
      document.activeElement.closest('[data-text-id]')
    ) {
      document.activeElement.blur();
    }
    setSelectedLassoTextIds((prev) => prev.filter((id) => validTxtIds.has(id)));
    setImageCropMode('none');
    showToast('↩️ Αναίρεση (Undo)!');
  };

  return handleUndo;
}

export interface createHandleRedoCtx {
  activeNotebook: Notebook;
  activeNotebookLiveRef: React.MutableRefObject<Notebook>;
  activePage: NotePage;
  notebooksRef: React.MutableRefObject<Notebook[]>;
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
  setSelectedImageIds: React.Dispatch<React.SetStateAction<string[]>>;
  setSelectedLassoTextIds: React.Dispatch<React.SetStateAction<string[]>>;
  setSelectedStrokeIds: React.Dispatch<React.SetStateAction<string[]>>;
  [key: string]: any;
}

export function createHandleRedo(fnCtx: createHandleRedoCtx) {
  const {
    MAX_UNDO_STACK_SIZE,
    activeDrawingPageIndexRef,
    activeNotebook,
    activeNotebookLiveRef,
    activePage,
    activePageIndex,
    activePageIndexLiveRef,
    clonePageFast,
    deletedPageRestoreMapRef,
    flushPendingSimDragCommit,
    isDrawingRef,
    isSamePageStateForUndo,
    notebooksRef,
    redoStackRef,
    remoteUpdatedAtMapRef,
    setActiveNodeStrokeId,
    setActivePageIndex,
    setEditingTextId,
    setImageCropMode,
    setIsDirty,
    setNotebooks,
    setRedoStack,
    setSelectedImageId,
    setSelectedImageIds,
    setSelectedLassoTextIds,
    setSelectedStrokeIds,
    setSelectedTextId,
    setSyncStatus,
    setUndoStack,
    showToast,
    suppressNextUndoRecordRef,
    syncRuntimeSimStateToRestoredPage,
    textEditUndoRecordedForIdRef,
    undoStackRef,
    userEditedInSessionRef
  } = fnCtx;

  const handleRedo = () => {
    const stack = [...redoStackRef.current];
    if (stack.length === 0) {
      showToast('ℹ️ Δεν υπάρχει ενέργεια για Επανάληψη (Redo)!');
      return;
    }

    // 1-Click Redo for page reordering (`__redo_reorder_page__fromIdx__toIdx__ts`)
    const topRedoEntry = stack[stack.length - 1];
    if (topRedoEntry && topRedoEntry.id.startsWith('__redo_reorder_page__')) {
      const parts = topRedoEntry.id.split('__');
      const origFrom = Number(parts[2]);
      const origTo = Number(parts[3]);
      stack.pop();
      redoStackRef.current = stack;
      setRedoStack(stack);
      const liveNbId = activeNotebookLiveRef.current.id || activeNotebook.id;
      const curNb = notebooksRef.current.find((n) => n.id === liveNbId) || activeNotebook;
      if (
        Number.isFinite(origFrom) &&
        Number.isFinite(origTo) &&
        origFrom !== origTo &&
        origFrom >= 0 &&
        origTo >= 0 &&
        origFrom < curNb.pages.length &&
        origTo < curNb.pages.length
      ) {
        flushPendingSimDragCommit();
        const reorderedPages = [...curNb.pages];
        const [moved] = reorderedPages.splice(origFrom, 1);
        reorderedPages.splice(origTo, 0, moved);

        const undoKey = `__reorder_page__${origFrom}__${origTo}__${Date.now()}`;
        const nextU = [
          ...undoStackRef.current.slice(-(MAX_UNDO_STACK_SIZE - 1)),
          { ...clonePageFast(moved), id: undoKey },
        ];
        undoStackRef.current = nextU;
        setUndoStack(nextU);

        const nextNotebooks = notebooksRef.current.map((nb) => {
          if (nb.id !== liveNbId) return nb;
          return {
            ...nb,
            updatedAt: getMonotonicIsoTimestamp(nb.updatedAt, remoteUpdatedAtMapRef.current.get(nb.id)),
            pages: reorderedPages,
          };
        });
        notebooksRef.current = nextNotebooks;
        const liveNb = nextNotebooks.find((n) => n.id === liveNbId);
        if (liveNb) activeNotebookLiveRef.current = liveNb;
        userEditedInSessionRef.current.add(liveNbId);
        markNotebookMetaDirty(liveNbId);
        saveUserEditedSessionIds(userEditedInSessionRef.current);
        setNotebooks(nextNotebooks);
        setActivePageIndex(origTo);
        activeDrawingPageIndexRef.current = origTo;
        activePageIndexLiveRef.current = origTo;
        setIsDirty(true);
        setSyncStatus('dirty');
        showToast(`↪️ Επαναλήφθηκε η μετακίνηση σελίδας (#${origFrom + 1} → #${origTo + 1})`);
        return;
      }
    }

    // 1-Click Redo for re-deleting a previously undone page deletion
    if (topRedoEntry && topRedoEntry.id.startsWith('__redo_delete_page__')) {
      const redoDel = deletedPageRestoreMapRef.current.get(topRedoEntry.id);
      stack.pop();
      redoStackRef.current = stack;
      setRedoStack(stack);
      if (redoDel) {
        flushPendingSimDragCommit();
        const liveNbId = activeNotebookLiveRef.current.id || activeNotebook.id;
        const curNb = notebooksRef.current.find((n) => n.id === liveNbId) || activeNotebook;
        if (curNb.pages.length > 1) {
          const matchIdx = curNb.pages.findIndex((p) => p.id === redoDel.page.id);
          const delIdx = matchIdx >= 0 ? matchIdx : Math.min(redoDel.pageIndex, curNb.pages.length - 1);
          const pageBeingDeleted = curNb.pages[delIdx];
          const restoreKey = `__deleted_page_restore__${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
          deletedPageRestoreMapRef.current.set(restoreKey, {
            pageIndex: delIdx,
            page: clonePageFast(pageBeingDeleted),
          });
          const nextU = [
            ...undoStackRef.current.slice(-(MAX_UNDO_STACK_SIZE - 1)),
            { ...clonePageFast(pageBeingDeleted), id: restoreKey },
          ];
          undoStackRef.current = nextU;
          setUndoStack(nextU);

          const nextIdx = Math.max(0, Math.min(delIdx, curNb.pages.length - 2));
          const nextNotebooks = notebooksRef.current.map((nb) => {
            if (nb.id !== liveNbId) return nb;
            return {
              ...nb,
              updatedAt: getMonotonicIsoTimestamp(nb.updatedAt, remoteUpdatedAtMapRef.current.get(nb.id)),
              pages: nb.pages.filter((_, idx) => idx !== delIdx),
            };
          });
          notebooksRef.current = nextNotebooks;
          const liveNb = nextNotebooks.find((n) => n.id === liveNbId);
          if (liveNb) activeNotebookLiveRef.current = liveNb;
          userEditedInSessionRef.current.add(liveNbId);
          markNotebookMetaDirty(liveNbId);
          saveUserEditedSessionIds(userEditedInSessionRef.current);
          setNotebooks(nextNotebooks);
          setActivePageIndex(nextIdx);
          activeDrawingPageIndexRef.current = nextIdx;
          activePageIndexLiveRef.current = nextIdx;
          setIsDirty(true);
          setSyncStatus('dirty');
          showToast(`↪️ Επανάληψη: διαγράφηκε ξανά η Σελίδα #${delIdx + 1}`);
          return;
        }
      }
    }
    flushPendingSimDragCommit();
    textEditUndoRecordedForIdRef.current = null;
    suppressNextUndoRecordRef.current = false;
    const liveNbId = activeNotebookLiveRef.current.id || activeNotebook.id;
    const curNb =
      notebooksRef.current.find((n) => n.id === liveNbId) || activeNotebook;

    let nextPage: NotePage | null = null;
    let targetIdx = Math.min(
      (isDrawingRef.current ? activeDrawingPageIndexRef.current : null) ??
        activePageIndexLiveRef.current ??
        activePageIndex,
      curNb.pages.length - 1
    );
    let currentTargetPage = curNb.pages[targetIdx] || activePage;

    while (stack.length > 0) {
      const candidate = stack.pop()!;
      const matchedIdx = curNb.pages.findIndex((p) => p.id === candidate.id);
      const cIdx =
        matchedIdx >= 0
          ? matchedIdx
          : Math.min(
              activeDrawingPageIndexRef.current ?? activePageIndexLiveRef.current ?? activePageIndex,
              curNb.pages.length - 1
            );
      const cTarget = curNb.pages[cIdx] || activePage;
      if (!isSamePageStateForUndo(candidate, cTarget) || stack.length === 0) {
        nextPage = candidate;
        targetIdx = cIdx;
        currentTargetPage = cTarget;
        break;
      }
    }

    if (!nextPage || isSamePageStateForUndo(nextPage, currentTargetPage)) {
      redoStackRef.current = stack;
      setRedoStack(stack);
      showToast('ℹ️ Δεν υπάρχει ενέργεια για Επανάληψη (Redo)!');
      return;
    }

    redoStackRef.current = stack;
    setRedoStack(stack);
    userEditedInSessionRef.current.add(liveNbId);
    saveUserEditedSessionIds(userEditedInSessionRef.current);

    const undoSnap = clonePageFast(currentTargetPage);
    const nextU = [...undoStackRef.current.slice(-(MAX_UNDO_STACK_SIZE - 1)), undoSnap];
    undoStackRef.current = nextU;
    setUndoStack(nextU);

    if (targetIdx !== activePageIndex) {
      activeDrawingPageIndexRef.current = targetIdx;
      activePageIndexLiveRef.current = targetIdx;
      setActivePageIndex(targetIdx);
    }
    const restoredPage = clonePageFast(nextPage);
    markNotebookPageDirty(liveNbId, restoredPage.id);
    const nextNotebooks = notebooksRef.current.map((nb) => {
      if (nb.id !== liveNbId) return nb;
      const idxById = nb.pages.findIndex((p) => p.id === restoredPage.id);
      const safeIdx = idxById >= 0 ? idxById : Math.min(targetIdx, nb.pages.length - 1);
      const newPages = [...nb.pages];
      newPages[safeIdx] = restoredPage;
      return {
        ...nb,
        updatedAt: getMonotonicIsoTimestamp(nb.updatedAt, remoteUpdatedAtMapRef.current.get(nb.id)),
        pages: newPages,
      };
    });
    notebooksRef.current = nextNotebooks;
    const liveNb = nextNotebooks.find((n) => n.id === liveNbId);
    if (liveNb) activeNotebookLiveRef.current = liveNb;
    setNotebooks(nextNotebooks);
    setIsDirty(true);
    setSyncStatus('dirty');

    syncRuntimeSimStateToRestoredPage(restoredPage);

    const validStrokeIds = new Set(restoredPage.strokes.map((s: any) => s.id));
    const validImgIds = new Set((restoredPage.images || []).map((im: any) => im.id));
    const validTxtIds = new Set((restoredPage.texts || []).map((t: any) => t.id));
    setSelectedStrokeIds((prev) => prev.filter((id) => validStrokeIds.has(id)));
    setActiveNodeStrokeId((prev: any) => (prev && validStrokeIds.has(prev) ? prev : null));
    setSelectedImageIds((prev) => prev.filter((id) => validImgIds.has(id)));
    setSelectedImageId((prev: any) => (prev && validImgIds.has(prev) ? prev : null));
    setSelectedTextId((prev: any) => (prev && validTxtIds.has(prev) ? prev : null));
    setEditingTextId(null);
    if (
      document.activeElement instanceof HTMLTextAreaElement &&
      document.activeElement.closest('[data-text-id]')
    ) {
      document.activeElement.blur();
    }
    setSelectedLassoTextIds((prev) => prev.filter((id) => validTxtIds.has(id)));
    setImageCropMode('none');
    showToast('↪️ Επανάληψη (Redo)!');
  };

  return handleRedo;
}

export interface createInsertPageAtIndexCtx {
  activeNotebook: Notebook;
  activePage: NotePage;
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
  [key: string]: any;
}

export function createInsertPageAtIndex(fnCtx: createInsertPageAtIndexCtx) {
  const {
    activeDrawingPageIndexRef,
    activeNotebook,
    activePage,
    applyPaperTransformDirect,
    checkPageLimitOrOpenModal,
    isCleanProjectorMode,
    setActivePageIndex,
    setNotebooks,
    showToast,
    totalDocumentHeightRef,
    userEditedInSessionRef,
    zoomRef,
    PAGE_GAP
  } = fnCtx;

  const insertPageAtIndex = (insertIdx: number) => {
      if (!checkPageLimitOrOpenModal(activeNotebook, 1)) return;
      const clampedIdx = Math.max(0, Math.min(activeNotebook.pages.length, insertIdx));
      const refPage = activeNotebook.pages[Math.min(clampedIdx, activeNotebook.pages.length - 1)] || activePage;
      const newPage: NotePage = {
        id: `page-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: `Σελίδα ${clampedIdx + 1}`,
        template: refPage.backgroundDataUrl ? 'blank' : refPage.template,
        paperColor: refPage.backgroundDataUrl ? undefined : refPage.paperColor,
        orientation: refPage.orientation || 'portrait',
        layers: [
          { id: 'layer-1', name: 'Σημειώσεις & Σχήματα', visible: true, locked: false, opacity: 1 },
          { id: 'layer-2', name: 'Λύσεις / Προσθήκες', visible: true, locked: false, opacity: 1 },
        ],
        strokes: [],
        texts: [],
        images: [],
        tapes: [],
      };

      let newTopY = 0;
      for (let i = 0; i < clampedIdx && i < activeNotebook.pages.length; i++) {
        const p = activeNotebook.pages[i];
        newTopY += getPageLogicalHeight(p) + PAGE_GAP;
      }

      let nextTotalH = 0;
      const previewPages = [...activeNotebook.pages];
      previewPages.splice(clampedIdx, 0, newPage);
      previewPages.forEach((p, idx) => {
        nextTotalH += getPageLogicalHeight(p) + (idx > 0 ? PAGE_GAP : 0);
      });
      totalDocumentHeightRef.current = nextTotalH;

      userEditedInSessionRef.current.add(activeNotebook.id);
      markNotebookMetaDirty(activeNotebook.id);
      setNotebooks((prev) =>
        prev.map((nb) => {
          if (nb.id !== activeNotebook.id) return nb;
          const nextPages = [...nb.pages];
          nextPages.splice(clampedIdx, 0, newPage);
          return { ...nb, updatedAt: new Date().toISOString(), pages: nextPages };
        })
      );
      setActivePageIndex(clampedIdx);
      activeDrawingPageIndexRef.current = clampedIdx;
      const targetPanY =
        clampedIdx === 0 && !isCleanProjectorMode
          ? Math.round(32 * zoomRef.current)
          : -newTopY * zoomRef.current;
      applyPaperTransformDirect(zoomRef.current, 0, targetPanY, true);
      showToast(
        clampedIdx === 0
          ? '📄 Προστέθηκε Νέα Σελίδα στην αρχή του εγγράφου!'
          : clampedIdx === activeNotebook.pages.length
          ? '📄 Προστέθηκε Νέα Σελίδα στο τέλος του εγγράφου!'
          : `📄 Προστέθηκε Νέα Σελίδα στη μέση (Θέση #${clampedIdx + 1})!`
      );
    };

  return insertPageAtIndex;
}

export interface createDuplicatePageAtIndexCtx {
  activeNotebook: Notebook;
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
  [key: string]: any;
}

export function createDuplicatePageAtIndex(fnCtx: createDuplicatePageAtIndexCtx) {
  const {
    activeDrawingPageIndexRef,
    activeNotebook,
    applyPaperTransformDirect,
    checkPageLimitOrOpenModal,
    clonePageFast,
    setActivePageIndex,
    setNotebooks,
    showToast,
    totalDocumentHeightRef,
    userEditedInSessionRef,
    zoomRef,
    PAGE_GAP
  } = fnCtx;

  const duplicatePageAtIndex = (sourceIdx: number) => {
      const srcPage = activeNotebook.pages[sourceIdx];
      if (!srcPage) return;
      const approxPageBytes =
        (srcPage.backgroundDataUrl?.length || 0) +
        (srcPage.images || []).reduce((acc, im) => acc + (im.dataUrl?.length || 0), 0);
      if (!checkPageLimitOrOpenModal(activeNotebook, 1, approxPageBytes)) return;
      const cloned: NotePage = {
        ...clonePageFast(srcPage),
        id: `page-dup-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: `${srcPage.title} (Αντίγραφο)`,
      };
      const insertIdx = sourceIdx + 1;
      let newTopY = 0;
      for (let i = 0; i < insertIdx && i < activeNotebook.pages.length; i++) {
        const p = activeNotebook.pages[i];
        newTopY += getPageLogicalHeight(p) + PAGE_GAP;
      }
      let nextTotalH = 0;
      const previewPages = [...activeNotebook.pages];
      previewPages.splice(insertIdx, 0, cloned);
      previewPages.forEach((p, idx) => {
        nextTotalH += getPageLogicalHeight(p) + (idx > 0 ? PAGE_GAP : 0);
      });
      totalDocumentHeightRef.current = nextTotalH;

      userEditedInSessionRef.current.add(activeNotebook.id);
      markNotebookMetaDirty(activeNotebook.id);
      setNotebooks((prev) =>
        prev.map((nb) => {
          if (nb.id !== activeNotebook.id) return nb;
          const nextPages = [...nb.pages];
          nextPages.splice(insertIdx, 0, cloned);
          return { ...nb, updatedAt: new Date().toISOString(), pages: nextPages };
        })
      );
      setActivePageIndex(insertIdx);
      activeDrawingPageIndexRef.current = insertIdx;
      applyPaperTransformDirect(zoomRef.current, 0, -newTopY * zoomRef.current, true);
      showToast(`📑 Διπλασιάστηκε η Σελίδα #${sourceIdx + 1} στη θέση #${insertIdx + 1}!`);
    };

  return duplicatePageAtIndex;
}

export interface createConfirmDeletePageAtIndexCtx {
  activeNotebook: Notebook;
  activeNotebookLiveRef: React.MutableRefObject<Notebook>;
  notebooksRef: React.MutableRefObject<Notebook[]>;
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createConfirmDeletePageAtIndex(fnCtx: createConfirmDeletePageAtIndexCtx) {
  const {
    MAX_UNDO_STACK_SIZE,
    activeDrawingPageIndexRef,
    activeNotebook,
    activeNotebookLiveRef,
    activePageIndexLiveRef,
    applyPaperTransformDirect,
    clonePageFast,
    deletedPageRestoreMapRef,
    heatSimLiveRef,
    isCleanProjectorMode,
    notebooksRef,
    redoStackRef,
    remoteUpdatedAtMapRef,
    setActivePageIndex,
    setIsDirty,
    setIsSimulating,
    setIsSpringPaused,
    setNotebooks,
    setPendingDeletePage,
    setRedoStack,
    setSyncStatus,
    setUndoStack,
    showToast,
    suppressNextUndoRecordRef,
    totalDocumentHeightRef,
    undoStackRef,
    updateActivePage,
    userEditedInSessionRef,
    zoomRef,
    PAGE_GAP
  } = fnCtx;

  const confirmDeletePageAtIndex = (targetIdx: number) => {
      setPendingDeletePage(null);
      const liveNbId = activeNotebookLiveRef.current.id || activeNotebook.id;
      const curNb = notebooksRef.current.find((n) => n.id === liveNbId) || activeNotebook;
      const deletedPage = curNb.pages[targetIdx];
      if (!deletedPage) return;
      const deletedPageId = deletedPage.id;

      // Always pause any running simulations before clearing/deleting a page
      setIsSimulating(false);
      setIsSpringPaused(true);
      heatSimLiveRef.current?.pauseHeatingAndSim?.();

      if (curNb.pages.length <= 1) {
        // Ensure 1-click Undo restores the cleared single page completely
        suppressNextUndoRecordRef.current = false;
        updateActivePage(
          (page) => ({
            ...page,
            backgroundDataUrl: undefined,
            pdfPageNumber: undefined,
            pdfSourceId: undefined,
            customWidth: undefined,
            customHeight: undefined,
            strokes: [],
            texts: [],
            images: [],
            tapes: [],
            angleMarks: [],
            heatSims: [],
            springSims: [],
            circuitSims: [],
            forceSims: [],
            atomSims: [],
            activeHeatSimId: undefined,
            activeSpringSimId: undefined,
            activeCircuitSimId: undefined,
            activeForceSimId: undefined,
            activeAtomSimId: undefined,
          }),
          true
        );
        showToast('🧹 Καθαρίστηκε η Σελίδα #1 — πάτησε Undo (↩) για άμεση επαναφορά!');
        return;
      }

      // Prune stale in-page snapshots belonging to the deleted page, then push a full page-restore Undo entry!
      if (deletedPageId) {
        undoStackRef.current = undoStackRef.current.filter((p: any) => p.id !== deletedPageId);
      }
      const restoreKey = `__deleted_page_restore__${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const clonedDeletedPage = clonePageFast(deletedPage);
      deletedPageRestoreMapRef.current.set(restoreKey, {
        pageIndex: targetIdx,
        page: clonedDeletedPage,
      });
      const nextUndoStack = [
        ...undoStackRef.current.slice(-(MAX_UNDO_STACK_SIZE - 1)),
        { ...clonedDeletedPage, id: restoreKey },
      ];
      undoStackRef.current = nextUndoStack;
      setUndoStack(nextUndoStack);
      redoStackRef.current = [];
      setRedoStack([]);

      const nextIdx = Math.max(0, Math.min(targetIdx, curNb.pages.length - 2));
      let newTopY = 0;
      const remainingPages = curNb.pages.filter((_, i) => i !== targetIdx);
      for (let i = 0; i < nextIdx && i < remainingPages.length; i++) {
        const p = remainingPages[i];
        newTopY += getPageLogicalHeight(p) + PAGE_GAP;
      }
      totalDocumentHeightRef.current = remainingPages.reduce(
        (acc, p, idx) => acc + getPageLogicalHeight(p) + (idx > 0 ? PAGE_GAP : 0),
        0
      );

      userEditedInSessionRef.current.add(liveNbId);
      markNotebookMetaDirty(liveNbId);
      saveUserEditedSessionIds(userEditedInSessionRef.current);
      const nextNotebooks = notebooksRef.current.map((nb) => {
        if (nb.id !== liveNbId) return nb;
        return {
          ...nb,
          updatedAt: getMonotonicIsoTimestamp(nb.updatedAt, remoteUpdatedAtMapRef.current.get(nb.id)),
          pages: nb.pages.filter((_, idx) => idx !== targetIdx),
        };
      });
      notebooksRef.current = nextNotebooks;
      const updatedNb = nextNotebooks.find((n) => n.id === liveNbId);
      if (updatedNb) activeNotebookLiveRef.current = updatedNb;
      setNotebooks(nextNotebooks);
      setIsDirty(true);
      setSyncStatus('dirty');

      setActivePageIndex(nextIdx);
      activeDrawingPageIndexRef.current = nextIdx;
      activePageIndexLiveRef.current = nextIdx;
      const targetPanY =
        nextIdx === 0 && !isCleanProjectorMode
          ? Math.round(32 * zoomRef.current)
          : -newTopY * zoomRef.current;
      applyPaperTransformDirect(zoomRef.current, 0, targetPanY, true);
      showToast(`🗑️ Διαγράφηκε η Σελίδα #${targetIdx + 1} — πάτησε Undo (↩) για επαναφορά!`);
    };

  return confirmDeletePageAtIndex;
}

export function createReorderPageAtIndex(fnCtx: Record<string, any>) {
  const {
    MAX_UNDO_STACK_SIZE = 40,
    activeDrawingPageIndexRef,
    activeNotebook,
    activeNotebookLiveRef,
    activePageIndex,
    activePageIndexLiveRef,
    applyPaperTransformDirect,
    clonePageFast,
    isCleanProjectorMode,
    notebooksRef,
    redoStackRef,
    remoteUpdatedAtMapRef,
    setActivePageIndex,
    setIsDirty,
    setNotebooks,
    setRedoStack,
    setSyncStatus,
    setUndoStack,
    showToast,
    totalDocumentHeightRef,
    undoStackRef,
    userEditedInSessionRef,
    zoomRef,
    PAGE_GAP,
  } = fnCtx;

  return (fromIdx: number, toIdx: number) => {
    const liveNbId = activeNotebookLiveRef.current?.id || activeNotebook.id;
    const curNb = notebooksRef.current.find((n: Notebook) => n.id === liveNbId) || activeNotebook;
    if (
      !curNb ||
      fromIdx === toIdx ||
      fromIdx < 0 ||
      toIdx < 0 ||
      fromIdx >= curNb.pages.length ||
      toIdx >= curNb.pages.length
    ) {
      return;
    }

    const reorderedPages = [...curNb.pages];
    const [moved] = reorderedPages.splice(fromIdx, 1);
    reorderedPages.splice(toIdx, 0, moved);

    if (undoStackRef && setUndoStack && clonePageFast) {
      const undoKey = `__reorder_page__${fromIdx}__${toIdx}__${Date.now()}`;
      const nextU = [
        ...undoStackRef.current.slice(-(MAX_UNDO_STACK_SIZE - 1)),
        { ...clonePageFast(moved), id: undoKey },
      ];
      undoStackRef.current = nextU;
      setUndoStack(nextU);
      if (redoStackRef && setRedoStack) {
        redoStackRef.current = [];
        setRedoStack([]);
      }
    }

    const curActive = activePageIndexLiveRef.current ?? activePageIndex;
    let nextActive = curActive;
    if (curActive === fromIdx) {
      nextActive = toIdx;
    } else if (fromIdx < curActive && toIdx >= curActive) {
      nextActive = curActive - 1;
    } else if (fromIdx > curActive && toIdx <= curActive) {
      nextActive = curActive + 1;
    }

    totalDocumentHeightRef.current = reorderedPages.reduce(
      (acc: number, p: NotePage, idx: number) => acc + getPageLogicalHeight(p) + (idx > 0 ? PAGE_GAP : 0),
      0
    );

    let newTopY = 0;
    for (let i = 0; i < nextActive && i < reorderedPages.length; i++) {
      newTopY += getPageLogicalHeight(reorderedPages[i]) + PAGE_GAP;
    }

    userEditedInSessionRef.current.add(liveNbId);
    markNotebookMetaDirty(liveNbId);
    saveUserEditedSessionIds(userEditedInSessionRef.current);
    const nextNotebooks = notebooksRef.current.map((nb: Notebook) => {
      if (nb.id !== liveNbId) return nb;
      return {
        ...nb,
        updatedAt: getMonotonicIsoTimestamp(nb.updatedAt, remoteUpdatedAtMapRef.current.get(nb.id)),
        pages: reorderedPages,
      };
    });
    notebooksRef.current = nextNotebooks;
    const updatedNb = nextNotebooks.find((n: Notebook) => n.id === liveNbId);
    if (updatedNb) activeNotebookLiveRef.current = updatedNb;
    setNotebooks(nextNotebooks);
    setIsDirty(true);
    setSyncStatus('dirty');

    setActivePageIndex(nextActive);
    activeDrawingPageIndexRef.current = nextActive;
    activePageIndexLiveRef.current = nextActive;
    const targetPanY =
      nextActive === 0 && !isCleanProjectorMode
        ? Math.round(32 * zoomRef.current)
        : -newTopY * zoomRef.current;
    applyPaperTransformDirect(zoomRef.current, 0, targetPanY, true);
    showToast(`📄 Η Σελίδα #${fromIdx + 1} μετακινήθηκε στη θέση #${toIdx + 1}`);
  };
}

export interface createHandleRotatePageCtx {
  activeNotebook: Notebook;
  activePage: NotePage;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createHandleRotatePage(fnCtx: createHandleRotatePageCtx) {
  const {
    activeDrawingPageIndexRef,
    activeNotebook,
    activePage,
    applyPaperTransformDirect,
    panRef,
    setActivePageIndex,
    showToast,
    updateActivePage,
    zoomRef
  } = fnCtx;

  const handleRotatePage = (_direction: 'left' | 'right', targetPageIndex?: number) => {
      if (typeof targetPageIndex === 'number') {
        activeDrawingPageIndexRef.current = targetPageIndex;
        setActivePageIndex(targetPageIndex);
      }
      const pageToRotate =
        typeof targetPageIndex === 'number'
          ? activeNotebook.pages[targetPageIndex] || activePage
          : activePage;
      const previewRefit = refitPageContentToOrientation(pageToRotate);

      updateActivePage((page) => refitPageContentToOrientation(page).nextPage, true);

      applyPaperTransformDirect(zoomRef.current, 0, panRef.current.y, true);
      const scalePct = Math.round(previewRefit.scale * 100);
      showToast(
        previewRefit.nextOrientation === 'landscape'
          ? scalePct < 100
            ? `↔️ Οριζόντια Σελίδα (Landscape) · προσαρμογή περιεχομένου στο ${scalePct}%`
            : '↔️ Οριζόντια Σελίδα (Landscape) — όλο το περιεχόμενο παρέμεινε όρθιο!'
          : scalePct < 100
            ? `↕️ Κατακόρυφη Σελίδα (Portrait) · προσαρμογή περιεχομένου στο ${scalePct}%`
            : '↕️ Κατακόρυφη Σελίδα (Portrait) — όλο το περιεχόμενο παρέμεινε όρθιο!'
      );
    };

  return handleRotatePage;
}

export interface createApplyPaperTransformDirectCtx {
  activeNotebook: Notebook;
  [key: string]: any;
}

export function createApplyPaperTransformDirect(fnCtx: createApplyPaperTransformDirectCtx) {
  const {
    activeDrawingPageIndexRef,
    activeNotebook,
    activePageIndex,
    activeTextFloatingBarRef,
    anyPageBottomVisibleRef,
    checkScrollSpyActiveCircuitRef,
    computeTotalDocumentHeight,
    debouncedTransformCommitRef,
    getMultiPageSpreadCols,
    getPageTopOffset,
    isCleanProjectorMode,
    isFullBleedWidth,
    isMultiPageSpreadEnabledRef,
    isTvReceiverModeRef,
    liveTvSenderRef,
    outsidePanDragRef,
    pageWidth,
    panRef,
    paperTransformElRef,
    pinchStateRef,
    prevSpreadColsRef,
    pullToAddPageStateRef,
    scrollMomentumRafRef,
    setActivePageIndex,
    setPan,
    setZoom,
    simScrollAnimRef,
    syncActivePageFromPanYRef,
    totalDocumentHeightRef,
    triggerPageControlsVisibility,
    workspaceRef,
    zoomRef,
    PAGE_GAP
  } = fnCtx;

  const applyPaperTransformDirect = (
      nextZoom: number,
      nextPanX: number,
      nextPanY: number,
      commitReactState = false,
      keepActivePage = false
    ) => {
      const minZoomAllowed = isMultiPageSpreadEnabledRef.current ? 0.12 : 0.2;
      const clampedZoom = Math.min(10, Math.max(minZoomAllowed, nextZoom));
      const wsWidth = workspaceRef.current?.clientWidth || window.innerWidth || 980;
      const wsHeight = workspaceRef.current?.clientHeight || window.innerHeight || 820;
      const cols = getMultiPageSpreadCols(
        clampedZoom,
        isMultiPageSpreadEnabledRef.current,
        activeNotebook.pages.length
      );
      const prevCols = prevSpreadColsRef.current;
      const crossedGridZoomThreshold = cols !== prevCols;
      if (crossedGridZoomThreshold) {
        prevSpreadColsRef.current = cols;
        const targetPageIdx = Math.max(
          0,
          Math.min(activeNotebook.pages.length - 1, activeDrawingPageIndexRef.current)
        );
        nextPanX = 0;
        nextPanY = -getPageTopOffset(targetPageIdx, clampedZoom) * clampedZoom + 12;
        keepActivePage = true;
        if (pinchStateRef.current?.active) {
          const st = pinchStateRef.current;
          st.initialZoom = clampedZoom;
          st.initialPanX = 0;
          st.initialPanY = nextPanY;
          st.initialDist = Math.max(10, st.lastDist);
          st.startMidX = st.lastMidX;
          st.startMidY = st.lastMidY;
          st.paperOffsetX = 0;
          st.paperOffsetY = (st.lastMidY - nextPanY) / clampedZoom;
        }
      }
      const logicalDocW = cols * pageWidth + (cols - 1) * PAGE_GAP;
      const scaledW = clampedZoom * logicalDocW;
      // Allow smooth horizontal focal-point pan when zoomed in wider than the viewport;
      // when fit-to-width, lock cleanly to the automatic panel-avoidance shift (or 0 when no side panel is open) with ZERO stray horizontal scroll!
      const panelShiftX = isCleanProjectorMode ? 0 : computeFloatingPanelPageShiftX(wsWidth, scaledW);
      const maxPanX = scaledW > wsWidth ? (scaledW - wsWidth) / 2 + 64 : 0;
      const clampedPanX =
        maxPanX > 0 ? Math.max(-maxPanX, Math.min(maxPanX, nextPanX)) : panelShiftX;

      // Clamp vertical pan leaving a small strip at the top (~32px) for the page header buttons (+ Πριν, Αντίγραφο, Διαγραφή)
      // and at the bottom (workspaceRef pt-[98px] + ~56px scaled gap) for "+ Σελίδα Μετά" & clean margin
      const topHeaderAllowance = isCleanProjectorMode ? 0 : Math.round(32 * clampedZoom);
      const workspaceTopPad = isCleanProjectorMode ? 0 : 98;
      const bottomFooterAllowance = isCleanProjectorMode
        ? 0
        : workspaceTopPad + Math.max(48, Math.round(56 * clampedZoom));
      const effectiveDocH = computeTotalDocumentHeight(clampedZoom);
      totalDocumentHeightRef.current = effectiveDocH;
      const scaledDocH = clampedZoom * effectiveDocH;
      const maxPanY = topHeaderAllowance;
      const minPanY = Math.min(maxPanY, wsHeight - scaledDocH - bottomFooterAllowance);
      const bottomRubberBandPx = pullToAddPageStateRef?.current?.visualOverscrollPx || 0;
      const clampedPanY = Math.max(minPanY - bottomRubberBandPx, Math.min(maxPanY, nextPanY));

      const prevPanY = panRef.current.y;
      const didScrollVertically = Math.abs(clampedPanY - prevPanY) > 0.5;
      const attemptedVerticalScroll = Math.abs(nextPanY - prevPanY) > 0.5 || didScrollVertically;
      zoomRef.current = clampedZoom;
      panRef.current = { x: clampedPanX, y: clampedPanY };
      if (paperTransformElRef.current) {
        paperTransformElRef.current.style.transform = `translate3d(${clampedPanX}px, ${clampedPanY}px, 0) scale(${clampedZoom})`;
      }
      if (!isTvReceiverModeRef.current && liveTvSenderRef.current) {
        const senderBaseZ = isFullBleedWidth ? wsWidth / Math.max(200, pageWidth) : 1;
        liveTvSenderRef.current.sendViewport({
          z: clampedZoom,
          baseZ: senderBaseZ,
          // Never forward local floating-panel avoidance shift to HDMI / Live TV (external screen has no menus)
          px: maxPanX > 0 ? clampedPanX : 0,
          py: clampedPanY,
          w: wsWidth,
          h: wsHeight,
          pIdx: activePageIndex,
          pW: pageWidth,
        });
      }
      // Update the active text floating toolbar's inverse-zoom scale & edge shift directly on its leaf DOM node
      // (avoids mutating an inherited CSS variable on paperTransformElRef, preventing WebKit full-subtree style recalculations at 120Hz!)
      const barEl = activeTextFloatingBarRef.current;
      if (barEl) {
        const invZ = 1 / Math.max(0.25, clampedZoom);
        const txtX = Number(barEl.getAttribute('data-txt-x') || 0);
        const pW = Number(barEl.getAttribute('data-page-w') || pageWidth || 920);
        const placeBelow = barEl.getAttribute('data-place-below') === '1';
        const estBarW = 475 * invZ;
        let shiftX = 0;
        if (txtX + estBarW > pW - 8) {
          shiftX = (pW - 8) - (txtX + estBarW);
        }
        if (txtX + shiftX < 8) {
          shiftX = 8 - txtX;
        }
        const gapPx = Math.max(2, Math.round(8 * invZ));
        if (placeBelow) {
          barEl.style.top = `calc(100% + ${gapPx}px)`;
        } else {
          barEl.style.bottom = `calc(100% + ${gapPx}px)`;
        }
        barEl.style.left = '0px';
        barEl.style.transformOrigin = placeBelow ? '0% 0%' : '0% 100%';
        barEl.style.transform = `${
          shiftX ? `translateX(${Math.round(shiftX)}px)` : 'translateX(0px)'
        } scale(${invZ})`;
      }

      // Detect when the bottom edge of the LAST page enters or leaves the visible viewport in O(1) time
      // so "+ Σελίδα Μετά" fades in without triggering React re-renders on intermediate page boundaries!
      const lastBottomScreenY = 8 + clampedPanY + totalDocumentHeightRef.current * clampedZoom;
      const isAnyBottomVisible = lastBottomScreenY <= wsHeight + 36 && lastBottomScreenY >= 60;
      const bottomVisibilityChanged = isAnyBottomVisible !== anyPageBottomVisibleRef.current;
      if (bottomVisibilityChanged) {
        anyPageBottomVisibleRef.current = isAnyBottomVisible;
        if (isAnyBottomVisible) {
          triggerPageControlsVisibility();
        }
      }

      const isTouchGestureActive = Boolean(
        pinchStateRef.current?.active || outsidePanDragRef.current?.active
      );
      const isActiveScrollOrMomentum =
        isTouchGestureActive || scrollMomentumRafRef.current !== null;

      // Update activePageIndex live as the user scrolls across pages so the virtualized 5-page canvas window
      // shifts on long PDFs while avoiding synchronous React re-renders across adjacent pages mid-swipe!
      if (!keepActivePage && didScrollVertically && activeNotebook.pages.length > 1) {
        const docFocusY = (-clampedPanY + wsHeight * 0.5) / clampedZoom;
        let accumY = 0;
        let bestIdx = 0;
        if (cols <= 1) {
          for (let i = 0; i < activeNotebook.pages.length; i++) {
            const pH = getPageLogicalHeight(activeNotebook.pages[i]);
            if (docFocusY >= accumY && docFocusY <= accumY + pH + PAGE_GAP) {
              bestIdx = i;
              break;
            }
            if (docFocusY > accumY + pH + PAGE_GAP) {
              bestIdx = i;
            }
            accumY += pH + PAGE_GAP;
          }
        } else {
          const numRows = Math.ceil(activeNotebook.pages.length / cols);
          let bestRow = 0;
          for (let r = 0; r < numRows; r++) {
            let rowMaxH = 0;
            for (let c = 0; c < cols; c++) {
              const idx = r * cols + c;
              if (idx < activeNotebook.pages.length) {
                rowMaxH = Math.max(rowMaxH, getPageLogicalHeight(activeNotebook.pages[idx]));
              }
            }
            if (docFocusY >= accumY && docFocusY <= accumY + rowMaxH + PAGE_GAP) {
              bestRow = r;
              break;
            }
            if (docFocusY > accumY + rowMaxH + PAGE_GAP) {
              bestRow = r;
            }
            accumY += rowMaxH + PAGE_GAP;
          }
          const colOffset = activeDrawingPageIndexRef.current % cols;
          bestIdx = Math.min(activeNotebook.pages.length - 1, bestRow * cols + colOffset);
        }
        activeDrawingPageIndexRef.current = bestIdx;
        if (
          bestIdx !== activePageIndex &&
          (!isActiveScrollOrMomentum || Math.abs(bestIdx - activePageIndex) >= 2)
        ) {
          setActivePageIndex(bestIdx);
        }
      }

      // Scroll-Spy: Automatically highlight the closest visible circuit in the dashboard
      // and load its exact switch state, flow direction & settings as the user scrolls!
      if (!keepActivePage && didScrollVertically && simScrollAnimRef.current === null) {
        checkScrollSpyActiveCircuitRef.current?.(clampedPanY, clampedZoom, wsHeight);
      }

      if (attemptedVerticalScroll) {
        triggerPageControlsVisibility();
      }
      if (debouncedTransformCommitRef.current !== null) {
        window.clearTimeout(debouncedTransformCommitRef.current);
        debouncedTransformCommitRef.current = null;
      }
      if (commitReactState || bottomVisibilityChanged || crossedGridZoomThreshold) {
        setZoom(clampedZoom);
        setPan({ x: clampedPanX, y: clampedPanY });
      } else if (!isTouchGestureActive) {
        debouncedTransformCommitRef.current = window.setTimeout(() => {
          debouncedTransformCommitRef.current = null;
          setZoom(zoomRef.current);
          setPan({ ...panRef.current });
          if (!keepActivePage) {
            syncActivePageFromPanYRef.current?.(panRef.current.y);
          }
        }, 120);
      }
    };

  return applyPaperTransformDirect;
}

export interface createSyncActivePageFromPanYCtx {
  activeNotebook: Notebook;
  [key: string]: any;
}

export function createSyncActivePageFromPanY(fnCtx: createSyncActivePageFromPanYCtx) {
  const {
    activeDrawingPageIndexRef,
    activeNotebook,
    activePageIndex,
    getMultiPageSpreadCols,
    isMultiPageSpreadEnabledRef,
    setActivePageIndex,
    workspaceRef,
    zoomRef,
    PAGE_GAP
  } = fnCtx;

  const syncActivePageFromPanY = (panY: number) => {
      const wsHeight = workspaceRef.current?.clientHeight || 820;
      const curZoom = zoomRef.current;
      const cols = getMultiPageSpreadCols(
        curZoom,
        isMultiPageSpreadEnabledRef.current,
        activeNotebook.pages.length
      );
      const docFocusY = (-panY + wsHeight * 0.5) / Math.max(0.05, curZoom);
      let accumY = 0;
      let bestIdx = 0;
      if (cols <= 1) {
        for (let i = 0; i < activeNotebook.pages.length; i++) {
          const p = activeNotebook.pages[i];
          const pH = getPageLogicalHeight(p);
          if (docFocusY >= accumY && docFocusY <= accumY + pH + PAGE_GAP) {
            bestIdx = i;
            break;
          }
          if (docFocusY > accumY + pH + PAGE_GAP) {
            bestIdx = i;
          }
          accumY += pH + PAGE_GAP;
        }
      } else {
        const numRows = Math.ceil(activeNotebook.pages.length / cols);
        let bestRow = 0;
        for (let r = 0; r < numRows; r++) {
          let rowMaxH = 0;
          for (let c = 0; c < cols; c++) {
            const idx = r * cols + c;
            if (idx < activeNotebook.pages.length) {
              rowMaxH = Math.max(rowMaxH, getPageLogicalHeight(activeNotebook.pages[idx]));
            }
          }
          if (docFocusY >= accumY && docFocusY <= accumY + rowMaxH + PAGE_GAP) {
            bestRow = r;
            break;
          }
          if (docFocusY > accumY + rowMaxH + PAGE_GAP) {
            bestRow = r;
          }
          accumY += rowMaxH + PAGE_GAP;
        }
        const colOffset = activeDrawingPageIndexRef.current % cols;
        bestIdx = Math.min(activeNotebook.pages.length - 1, bestRow * cols + colOffset);
      }
      activeDrawingPageIndexRef.current = bestIdx;
      if (bestIdx !== activePageIndex) {
        setActivePageIndex(bestIdx);
      }
    };

  return syncActivePageFromPanY;
}

export interface createStartScrollMomentumCtx {

  [key: string]: any;
}

export function createStartScrollMomentum(fnCtx: createStartScrollMomentumCtx) {
  const {
    applyPaperTransformDirect,
    cancelScrollMomentum,
    isCleanProjectorMode,
    panRef,
    scrollMomentumRafRef,
    setPan,
    syncActivePageFromPanY,
    totalDocumentHeightRef,
    workspaceRef,
    zoomRef
  } = fnCtx;

  const startScrollMomentum = (initialVelocityPxPerMs: number) => {
      cancelScrollMomentum();
      // Brisk yet controlled iPadOS launch ceiling
      let vy = Math.max(-9.2, Math.min(9.2, initialVelocityPxPerMs));
      if (Math.abs(vy) < 0.13) {
        setPan({ ...panRef.current });
        syncActivePageFromPanY(panRef.current.y);
        return;
      }

      let lastFrameTime = performance.now();
      const step = (now: number) => {
        const dt = Math.max(4, Math.min(34, now - lastFrameTime));
        lastFrameTime = now;

        const wsHeight = workspaceRef.current?.clientHeight || 820;
        const scaledDocHeight = totalDocumentHeightRef.current * zoomRef.current;
        const maxPanY = isCleanProjectorMode ? 0 : Math.round(32 * zoomRef.current);
        const workspaceTopPad = isCleanProjectorMode ? 0 : 98;
        const bottomFooterAllowance = isCleanProjectorMode
          ? 0
          : workspaceTopPad + Math.max(48, Math.round(56 * zoomRef.current));
        const minPanY = Math.min(maxPanY, wsHeight - scaledDocHeight - bottomFooterAllowance);

        let nextPanY = panRef.current.y + vy * dt;

        // Smooth brisk iPadOS braking deceleration (0.955 per 60Hz frame, scaled smoothly for 120Hz ProMotion)
        vy *= Math.pow(0.955, dt / 16.67);

        // Hard stop at document top/bottom boundaries so fast flicks never leave empty screen space
        if (nextPanY >= maxPanY) {
          nextPanY = maxPanY;
          vy = 0;
        } else if (nextPanY <= minPanY) {
          nextPanY = minPanY;
          vy = 0;
        }

        applyPaperTransformDirect(zoomRef.current, panRef.current.x, nextPanY, false);

        if (Math.abs(vy) > 0.035) {
          scrollMomentumRafRef.current = window.requestAnimationFrame(step);
        } else {
          scrollMomentumRafRef.current = null;
          setPan({ ...panRef.current });
          syncActivePageFromPanY(panRef.current.y);
        }
      };

      scrollMomentumRafRef.current = window.requestAnimationFrame(step);
    };

  return startScrollMomentum;
}
