import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { Notebook, NotePage } from '../types/note';
import {
  LIVE_PDF_LIBRARY_FOLDER_KEY,
  buildLivePdfShareUrl,
  computeDeterministicLivePdfId,
  computeLivePdfSlug,
  hasInteractiveSimulationsInNotebook,
  isNotebookPublishedAsLivePdf,
} from '../features/livePdf/livePdfCloudService';
import { createUpdateActivePage } from '../hooks/undoRedoAndPageOps';

function makePage(overrides: Partial<NotePage> = {}): NotePage {
  return {
    id: 'page-1',
    title: 'Σελίδα 1',
    template: 'grid',
    layers: [{ id: 'layer-1', name: 'Layer 1', visible: true, locked: false, opacity: 1 }],
    strokes: [],
    texts: [],
    images: [],
    tapes: [],
    ...overrides,
  };
}

function makeNotebook(overrides: Partial<Notebook> = {}): Notebook {
  return {
    id: 'nb-hooke-1',
    title: 'Νόμος Hooke',
    folder: 'Φυσική Β Γυμνασίου',
    coverColor: '#234978',
    updatedAt: '2026-11-29T12:00:00.000Z',
    pages: [makePage()],
    ...overrides,
  };
}

describe('Live PDF Student Share Links, Collection & Zero-Persistence Sandbox', () => {
  it('computes clean deterministic slugs and shareable `?live=` URLs for Showcase and Teacher notebooks', () => {
    const showcaseNb = makeNotebook({
      id: 'showcase-tutorial-nomos-hooke',
      title: 'Νόμος Hooke',
      tutorialVideoId: 'nomos-hooke',
      isShowcase: true,
    });
    expect(computeLivePdfSlug(showcaseNb)).toBe('nomos-hooke');
    expect(buildLivePdfShareUrl(showcaseNb, null, 'https://explainboards.web.app')).toBe(
      'https://explainboards.web.app/?live=nomos-hooke'
    );

    const teacherNb = makeNotebook({
      id: 'nb-teacher-42',
      title: 'Ηλεκτρικά Κυκλώματα',
      isShowcase: false,
    });
    const slugA = computeLivePdfSlug(teacherNb, 'uid-teacher-1');
    const slugB = computeLivePdfSlug(teacherNb, 'uid-teacher-1');
    expect(slugA).toBe(slugB);
    expect(slugA.startsWith('ilektrika-kyklomata-')).toBe(true);
    expect(buildLivePdfShareUrl(teacherNb, 'uid-teacher-1', 'https://explainboards.web.app')).toBe(
      `https://explainboards.web.app/?live=${slugA}`
    );

    const detId = computeDeterministicLivePdfId('uid-teacher-1', 'nb-teacher-42');
    expect(detId.startsWith('live-')).toBe(true);
    expect(LIVE_PDF_LIBRARY_FOLDER_KEY).toBe('__LIVE_PDF__');
  });

  it('detects interactive simulations and classifies Live PDF collection membership accurately', () => {
    const staticNote = makeNotebook();
    expect(hasInteractiveSimulationsInNotebook(staticNote)).toBe(false);
    expect(isNotebookPublishedAsLivePdf(staticNote)).toBe(false);

    const publishedTeacherNote = makeNotebook({
      livePdfId: 'live-uid-nb1',
      livePdfSlug: 'nomos-hooke-abc12',
      livePdfPublishedAt: '2026-11-29T12:30:00.000Z',
    });
    expect(isNotebookPublishedAsLivePdf(publishedTeacherNote)).toBe(true);

    const unpublishedShowcaseStatic = makeNotebook({
      id: 'showcase-water',
      title: 'Κύκλος Νερού',
      isShowcase: true,
    });
    expect(isNotebookPublishedAsLivePdf(unpublishedShowcaseStatic)).toBe(false);

    const showcaseInteractive = makeNotebook({
      id: 'showcase-tutorial-nomos-hooke',
      title: 'Νόμος Hooke',
      isShowcase: true,
      pages: [
        makePage({
          strokes: [
            {
              id: 'w-1',
              tool: 'pen',
              layerId: 'layer-1',
              color: '#1b2a4a',
              width: 2,
              opacity: 1,
              isShape: true,
              shapeType: 'hooked-weight',
              points: [
                { x: 100, y: 100, pressure: 0.5 },
                { x: 120, y: 130, pressure: 0.5 },
              ],
            },
          ],
        }),
      ],
    });
    expect(hasInteractiveSimulationsInNotebook(showcaseInteractive)).toBe(true);
    expect(isNotebookPublishedAsLivePdf(showcaseInteractive)).toBe(true);
  });

  it('updates page simulations in RAM while blocking Undo, dirty flags, and updatedAt bumps when `isLivePdfModeRef.current` is true', () => {
    const initialNb = makeNotebook({
      updatedAt: '2026-11-29T10:00:00.000Z',
      pages: [makePage({ texts: [] })],
    });

    const activeNotebookLiveRef = { current: initialNb } as React.MutableRefObject<Notebook>;
    const notebooksRef = { current: [initialNb] } as React.MutableRefObject<Notebook[]>;
    const isLivePdfModeRef = { current: true } as React.MutableRefObject<boolean>;
    const userEditedInSessionRef = { current: new Set<string>() } as React.MutableRefObject<Set<string>>;
    const pushUndoSnapshot = vi.fn();
    const setIsDirty = vi.fn();
    const setSyncStatus = vi.fn();
    let latestState: Notebook[] = [initialNb];
    const setNotebooks = vi.fn((next: any) => {
      latestState = typeof next === 'function' ? next(latestState) : next;
    });

    const updateActivePage = createUpdateActivePage({
      activeDrawingPageIndexRef: { current: 0 },
      activeNotebookLiveRef,
      activePageIndexLiveRef: { current: 0 },
      clonePageFast: (p: NotePage) => structuredClone(p),
      draggingAtomHandleRef: { current: null },
      draggingForceHandleRef: { current: null },
      draggingSpringAmpHandleRef: { current: null },
      draggingSpringGraphRef: { current: null },
      draggingSpringGraphResizeRef: { current: null },
      draggingSpringMassRef: { current: null },
      isDrawingRef: { current: false },
      isLivePdfModeRef,
      isSamePageStateForUndo: () => false,
      notebooksRef,
      pushUndoSnapshot,
      remoteUpdatedAtMapRef: { current: new Map() },
      setIsDirty,
      setNotebooks,
      setSyncStatus,
      simDragCommitRafRef: { current: null },
      suppressNextUndoRecordRef: { current: false },
      userEditedInSessionRef,
    });

    updateActivePage((prev) => ({
      ...prev,
      activeCircuitSimId: 'sim-circuit-1',
    }));

    // RAM state updated for smooth 120Hz student interaction:
    expect(latestState[0].pages[0].activeCircuitSimId).toBe('sim-circuit-1');
    // ZERO persistence / dirty / undo side effects:
    expect(latestState[0].updatedAt).toBe('2026-11-29T10:00:00.000Z');
    expect(userEditedInSessionRef.current.has(initialNb.id)).toBe(false);
    expect(pushUndoSnapshot).not.toHaveBeenCalled();
    expect(setIsDirty).not.toHaveBeenCalled();
    expect(setSyncStatus).not.toHaveBeenCalled();
  });
});
