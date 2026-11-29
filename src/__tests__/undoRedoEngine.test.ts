import { describe, expect, it, vi } from 'vitest';
import {
  createClonePageFast,
  createHandleRedo,
  createHandleUndo,
  createIsSamePageStateForUndo,
  createUpdateActivePage,
} from '../hooks/undoRedoAndPageOps';
import type { Notebook, NotePage } from '../types/note';

// Mock browser globals needed in node environment
if (typeof globalThis.localStorage === 'undefined') {
  const mem = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => mem.set(k, String(v)),
    removeItem: (k: string) => mem.delete(k),
    clear: () => mem.clear(),
  };
}
if (typeof globalThis.document === 'undefined') {
  (globalThis as any).document = { activeElement: null };
}
if (typeof (globalThis as any).HTMLTextAreaElement === 'undefined') {
  (globalThis as any).HTMLTextAreaElement = class {};
}
if (typeof globalThis.window === 'undefined') {
  (globalThis as any).window = {
    requestAnimationFrame: (cb: FrameRequestCallback) => setTimeout(() => cb(0), 0) as unknown as number,
    cancelAnimationFrame: (id: number) => clearTimeout(id),
  };
}

function makeBasePage(id = 'page-1'): NotePage {
  return {
    id,
    title: 'Σελίδα 1',
    template: 'grid',
    orientation: 'portrait',
    strokes: [],
    texts: [],
    images: [],
    tapes: [],
    layers: [{ id: 'layer-1', name: 'Επίπεδο 1', visible: true, locked: false, opacity: 1 }],
  };
}

function mkStroke(id: string, points: { x: number; y: number; pressure?: number }[]) {
  return {
    id,
    tool: 'pen' as const,
    color: '#1b2a4a',
    width: 2.5,
    opacity: 1,
    layerId: 'layer-1',
    points,
  };
}

function createUndoRedoTestHarness(initialUpdatedAt = '2026-11-29T10:00:00.000Z') {
  const clonePageFast = createClonePageFast({});
  const isSamePageStateForUndo = createIsSamePageStateForUndo({});

  const initialNb: Notebook = {
    id: 'nb-1',
    title: 'Δοκιμή Undo',
    folder: 'Φυσική',
    coverColor: '#1b2a4a',
    updatedAt: initialUpdatedAt,
    pages: [makeBasePage('page-1')],
  };

  let notebooksState: Notebook[] = [initialNb];
  const notebooksRef = { current: notebooksState };
  const activeNotebookLiveRef = { current: initialNb };
  const undoStackRef = { current: [] as NotePage[] };
  const redoStackRef = { current: [] as NotePage[] };
  const suppressNextUndoRecordRef = { current: false };
  const remoteUpdatedAtMapRef = { current: new Map<string, string>() };
  const userEditedInSessionRef = { current: new Set<string>() };

  let selectedStrokeIds: string[] = [];
  let selectedImageIds: string[] = [];
  let selectedLassoTextIds: string[] = [];
  const toasts: string[] = [];

  const setNotebooks = (updater: any) => {
    notebooksState = typeof updater === 'function' ? updater(notebooksState) : updater;
    notebooksRef.current = notebooksState;
    activeNotebookLiveRef.current = notebooksState[0];
  };

  const pushUndoSnapshot = (snap: NotePage) => {
    undoStackRef.current = [...undoStackRef.current, clonePageFast(snap)];
    redoStackRef.current = [];
  };

  const updateActivePage = createUpdateActivePage({
    activeDrawingPageIndexRef: { current: 0 },
    activeNotebookLiveRef,
    activePageIndexLiveRef: { current: 0 },
    clonePageFast,
    draggingAtomHandleRef: { current: null },
    draggingForceHandleRef: { current: null },
    draggingSpringAmpHandleRef: { current: null },
    draggingSpringGraphRef: { current: null },
    draggingSpringGraphResizeRef: { current: null },
    draggingSpringMassRef: { current: null },
    isDrawingRef: { current: false },
    isSamePageStateForUndo,
    notebooksRef,
    pushUndoSnapshot,
    remoteUpdatedAtMapRef,
    setIsDirty: vi.fn(),
    setNotebooks,
    setSyncStatus: vi.fn(),
    simDragCommitRafRef: { current: null },
    suppressNextUndoRecordRef,
    userEditedInSessionRef,
  });

  const makeSharedCtx = () => ({
    MAX_UNDO_STACK_SIZE: 50,
    PAGE_GAP: 44,
    activeDrawingPageIndexRef: { current: 0 },
    activeNotebook: activeNotebookLiveRef.current,
    activeNotebookLiveRef,
    activePage: activeNotebookLiveRef.current.pages[0],
    activePageIndex: 0,
    activePageIndexLiveRef: { current: 0 },
    applyPaperTransformDirect: vi.fn(),
    circuitProposal: null,
    clonePageFast,
    deletedPageRestoreMapRef: { current: new Map() },
    draggingProposalCornerRef: { current: null },
    flushPendingSimDragCommit: vi.fn(),
    isCleanProjectorMode: false,
    isDrawingRef: { current: false },
    isSamePageStateForUndo,
    notebooksRef,
    proposalOverlayHitRef: { current: null },
    redoStackRef,
    remoteUpdatedAtMapRef,
    renderStaticSceneRef: { current: null },
    setActiveNodeStrokeId: vi.fn(),
    setActivePageIndex: vi.fn(),
    setCircuitProposal: vi.fn(),
    setEditingTextId: vi.fn(),
    setImageCropMode: vi.fn(),
    setIsDirty: vi.fn(),
    setIsSimulating: vi.fn(),
    setNotebooks,
    setRedoStack: (s: any) => {
      redoStackRef.current = typeof s === 'function' ? s(redoStackRef.current) : s;
    },
    setSelectedImageId: vi.fn(),
    setSelectedImageIds: (fn: any) => {
      selectedImageIds = typeof fn === 'function' ? fn(selectedImageIds) : fn;
    },
    setSelectedLassoTextIds: (fn: any) => {
      selectedLassoTextIds = typeof fn === 'function' ? fn(selectedLassoTextIds) : fn;
    },
    setSelectedStrokeIds: (fn: any) => {
      selectedStrokeIds = typeof fn === 'function' ? fn(selectedStrokeIds) : fn;
    },
    setSelectedTextId: vi.fn(),
    setSimCircuitSwitchClosed: vi.fn(),
    setSyncStatus: vi.fn(),
    setUndoStack: (s: any) => {
      undoStackRef.current = typeof s === 'function' ? s(undoStackRef.current) : s;
    },
    showToast: (msg: string) => toasts.push(msg),
    staticPageRenderCacheRef: { current: new Map() },
    suppressNextUndoRecordRef,
    syncRuntimeSimStateToRestoredPage: vi.fn(),
    textEditUndoRecordedForIdRef: { current: null },
    totalDocumentHeightRef: { current: 1120 },
    undoStackRef,
    updateActivePage,
    userEditedInSessionRef,
    zoomRef: { current: 1 },
  });

  return {
    clonePageFast,
    isSamePageStateForUndo,
    updateActivePage,
    undo: () => createHandleUndo(makeSharedCtx())(),
    redo: () => createHandleRedo(makeSharedCtx())(),
    getPage: () => activeNotebookLiveRef.current.pages[0],
    getNotebook: () => activeNotebookLiveRef.current,
    undoStackRef,
    redoStackRef,
    suppressNextUndoRecordRef,
    remoteUpdatedAtMapRef,
    setSelectedStrokeIdsDirect: (ids: string[]) => {
      selectedStrokeIds = ids;
    },
    getSelectedStrokeIds: () => selectedStrokeIds,
  };
}

describe('Undo / Redo Engine & Page Snapshot Guarantees', () => {
  it('deep-clones strokes, texts, images, and angleMarks without shared mutation references', () => {
    const clonePageFast = createClonePageFast({});
    const orig: NotePage = {
      ...makeBasePage(),
      strokes: [mkStroke('s1', [{ x: 10, y: 20, pressure: 0.5 }])],
      texts: [
        {
          id: 't1',
          layerId: 'layer-1',
          x: 50,
          y: 60,
          text: 'Νόμος Ohm',
          color: '#000',
          fontSize: 20,
          spans: [{ start: 0, end: 5, bold: true }],
        },
      ],
      angleMarks: [
        {
          id: 'ang-1',
          vertex: { x: 0, y: 0 },
          armA: { x: 50, y: 0 },
          armB: { x: 0, y: 50 },
          radius: 28,
          color: '#2563eb',
        } as any,
      ],
    };

    const copy = clonePageFast(orig);
    copy.strokes[0].points[0].x = 999;
    copy.texts![0].spans![0].bold = false;
    (copy.angleMarks![0].armA as any).x = 777;

    expect(orig.strokes[0].points[0].x).toBe(10);
    expect(orig.texts![0].spans![0].bold).toBe(true);
    expect((orig.angleMarks![0].armA as any).x).toBe(50);
  });

  it('treats sub-0.05px floating jitter as identical in isSamePageStateForUndo while catching real edits', () => {
    const clonePageFast = createClonePageFast({});
    const isSame = createIsSamePageStateForUndo({});
    const a: NotePage = {
      ...makeBasePage(),
      strokes: [mkStroke('s1', [{ x: 100, y: 200 }])],
    };
    const bJitter = clonePageFast(a);
    bJitter.strokes[0].points[0].x = 100.03;
    expect(isSame(a, bJitter)).toBe(true);

    const bMoved = clonePageFast(a);
    bMoved.strokes[0].points[0].x = 104;
    expect(isSame(a, bMoved)).toBe(false);
  });

  it('supports 1-click Undo and 1-click Redo across strokes, texts, images, and angleMarks', () => {
    const h = createUndoRedoTestHarness();

    // 1. Add a stroke
    h.updateActivePage((p) => ({
      ...p,
      strokes: [mkStroke('s-1', [{ x: 10, y: 10 }, { x: 80, y: 10 }])],
    }));
    // 2. Add a text & angleMark
    h.updateActivePage((p) => ({
      ...p,
      texts: [{ id: 't-1', layerId: 'layer-1', x: 30, y: 40, text: 'F = k·x', color: '#1b2a4a', fontSize: 22 }],
      angleMarks: [{ id: 'a-1', vertex: { x: 0, y: 0 }, armA: { x: 40, y: 0 }, armB: { x: 0, y: 40 }, radius: 24, color: '#000' } as any],
    }));

    expect(h.getPage().strokes).toHaveLength(1);
    expect(h.getPage().texts).toHaveLength(1);
    expect(h.getPage().angleMarks).toHaveLength(1);

    // 1st Undo -> removes text & angleMark, keeps stroke
    h.undo();
    expect(h.getPage().texts).toHaveLength(0);
    expect(h.getPage().angleMarks ?? []).toHaveLength(0);
    expect(h.getPage().strokes).toHaveLength(1);

    // 2nd Undo -> removes stroke
    h.undo();
    expect(h.getPage().strokes).toHaveLength(0);

    // 1st Redo -> restores stroke
    h.redo();
    expect(h.getPage().strokes).toHaveLength(1);
    expect(h.getPage().texts).toHaveLength(0);

    // 2nd Redo -> restores text & angleMark
    h.redo();
    expect(h.getPage().texts).toHaveLength(1);
    expect(h.getPage().angleMarks).toHaveLength(1);
  });

  it('automatically resets suppressNextUndoRecordRef after a suppressed live-drag update so the next edit is 100% undoable', () => {
    const h = createUndoRedoTestHarness();
    h.suppressNextUndoRecordRef.current = true;
    h.updateActivePage((p) => ({
      ...p,
      strokes: [mkStroke('drag-1', [{ x: 1, y: 1 }, { x: 9, y: 9 }])],
    }));

    // Flag MUST be auto-cleared after one suppressed frame
    expect(h.suppressNextUndoRecordRef.current).toBe(false);
    expect(h.undoStackRef.current).toHaveLength(0);

    // Subsequent edit records Undo normally without manual intervention
    h.updateActivePage((p) => ({
      ...p,
      strokes: [...p.strokes, mkStroke('s-2', [{ x: 20, y: 20 }, { x: 40, y: 40 }])],
    }));
    expect(h.undoStackRef.current).toHaveLength(1);
    h.undo();
    expect(h.getPage().strokes.map((s) => s.id)).toEqual(['drag-1']);
  });

  it('skips accidental duplicate/no-op snapshots on the Undo stack so 1 click always undoes 1 real change', () => {
    const h = createUndoRedoTestHarness();
    h.updateActivePage((p) => ({
      ...p,
      strokes: [mkStroke('s-real', [{ x: 0, y: 0 }, { x: 50, y: 0 }])],
    }));
    // Simulate a duplicate snapshot equal to current page pushed onto undoStackRef
    h.undoStackRef.current.push(h.clonePageFast(h.getPage()));
    expect(h.undoStackRef.current).toHaveLength(2);

    // Single Undo click must skip the identical top snapshot and undo `s-real`!
    h.undo();
    expect(h.getPage().strokes).toHaveLength(0);
  });

  it('prunes stale selectedStrokeIds when Undo removes a newly created stroke', () => {
    const h = createUndoRedoTestHarness();
    h.updateActivePage((p) => ({
      ...p,
      strokes: [mkStroke('new-shape', [{ x: 0, y: 0 }, { x: 30, y: 30 }])],
    }));
    h.setSelectedStrokeIdsDirect(['new-shape']);
    expect(h.getSelectedStrokeIds()).toEqual(['new-shape']);

    h.undo();
    expect(h.getSelectedStrokeIds()).toEqual([]);
  });

  it('advances notebook updatedAt monotonically even when remoteUpdatedAtMapRef is ahead of local clock', () => {
    const futureRemoteIso = '2099-05-01T12:00:00.000Z';
    const h = createUndoRedoTestHarness('2026-11-29T10:00:00.000Z');
    h.remoteUpdatedAtMapRef.current.set('nb-1', futureRemoteIso);

    h.updateActivePage((p) => ({
      ...p,
      strokes: [mkStroke('s-clock', [{ x: 5, y: 5 }, { x: 25, y: 25 }])],
    }));

    expect(Date.parse(h.getNotebook().updatedAt)).toBeGreaterThan(Date.parse(futureRemoteIso));
  });

  it('clears the Redo stack immediately when a fresh edit occurs after Undo', () => {
    const h = createUndoRedoTestHarness();
    h.updateActivePage((p) => ({
      ...p,
      strokes: [mkStroke('s-a', [{ x: 0, y: 0 }, { x: 20, y: 0 }])],
    }));
    h.undo();
    expect(h.redoStackRef.current.length).toBeGreaterThan(0);

    h.updateActivePage((p) => ({
      ...p,
      strokes: [mkStroke('s-b', [{ x: 0, y: 10 }, { x: 20, y: 10 }])],
    }));
    expect(h.redoStackRef.current).toHaveLength(0);
  });

  it('detects paper template, orientation, and paperColor changes in isSamePageStateForUndo', () => {
    const isSame = createIsSamePageStateForUndo({});
    const p1 = makeBasePage('p-meta');
    expect(isSame(p1, { ...p1, template: 'blank' })).toBe(false);
    expect(isSame(p1, { ...p1, orientation: 'landscape' })).toBe(false);
    expect(isSame(p1, { ...p1, paperColor: '#fef3c7' })).toBe(false);
  });
});
