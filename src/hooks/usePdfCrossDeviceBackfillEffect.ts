import { useEffect, useRef } from 'react';
import type React from 'react';
import type { Notebook } from '../types/note';
import { ensurePdfPageDataUrl } from '../utils/lazyPdfAndDrive';
import {
  getMonotonicIsoTimestamp,
  markNotebookMetaDirty,
  markNotebookPageDirty,
  saveUserEditedSessionIds,
} from '../services/storage';

export interface UsePdfCrossDeviceBackfillParams {
  activeNotebook: Notebook | undefined;
  currentUser: { uid: string } | null;
  notebooksRef: React.MutableRefObject<Notebook[]>;
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
  userEditedInSessionRef: React.MutableRefObject<Set<string>>;
  pushNotebookToCloudTracked?: (uid: string, nb: Notebook) => void;
  setIsDirty?: React.Dispatch<React.SetStateAction<boolean>>;
}

/**
 * Self-healing cross-device backfill for existing <=20-page PDF notebooks:
 * If a PDF was originally imported on Device A (e.g. iPad) when only Page 1 saved `backgroundDataUrl`,
 * opening it on Device A automatically renders any missing `backgroundDataUrl` pages from local
 * IndexedDB and pushes them to Firestore so Device B (e.g. Mac Mini Chrome) displays every page
 * without re-importing and without losing any handwritten strokes!
 */
export function usePdfCrossDeviceBackfillEffect({
  activeNotebook,
  currentUser,
  notebooksRef,
  setNotebooks,
  userEditedInSessionRef,
  pushNotebookToCloudTracked,
  setIsDirty,
}: UsePdfCrossDeviceBackfillParams): void {
  const attemptedNbIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!activeNotebook || !currentUser?.uid) return;
    if (activeNotebook.pages.length === 0 || activeNotebook.pages.length > 20) return;

    const missingPages = activeNotebook.pages.filter(
      (p) => typeof p.pdfPageNumber === 'number' && p.pdfPageNumber >= 1 && !p.backgroundDataUrl
    );
    if (missingPages.length === 0) return;
    if (attemptedNbIdsRef.current.has(activeNotebook.id)) return;
    attemptedNbIdsRef.current.add(activeNotebook.id);

    let cancelled = false;
    const nbId = activeNotebook.id;

    void (async () => {
      const resolvedMap = new Map<string, string>();
      for (const p of missingPages) {
        if (cancelled) return;
        const pdfKey = p.pdfSourceId || nbId;
        const url = await ensurePdfPageDataUrl(pdfKey, p.pdfPageNumber!, 'full');
        if (url) {
          resolvedMap.set(p.id, url);
        }
      }
      if (cancelled || resolvedMap.size === 0) return;

      // Read synchronously from notebooksRef.current (React 19 safe) to preserve all strokes/annotations
      const currentList = notebooksRef.current;
      const liveNb = currentList.find((n) => n.id === nbId);
      if (!liveNb) return;

      const updatedNb: Notebook = {
        ...liveNb,
        updatedAt: getMonotonicIsoTimestamp(liveNb.updatedAt),
        pages: liveNb.pages.map((p) => {
          const url = resolvedMap.get(p.id);
          return url && !p.backgroundDataUrl ? { ...p, backgroundDataUrl: url } : p;
        }),
      };

      const nextList = currentList.map((n) => (n.id === nbId ? updatedNb : n));
      notebooksRef.current = nextList;
      resolvedMap.forEach((_url, pageId) => markNotebookPageDirty(nbId, pageId));
      markNotebookMetaDirty(nbId);
      userEditedInSessionRef.current.add(nbId);
      saveUserEditedSessionIds(userEditedInSessionRef.current);
      setIsDirty?.(true);
      setNotebooks(nextList);
      pushNotebookToCloudTracked?.(currentUser.uid, updatedNb);
    })();

    return () => {
      cancelled = true;
    };
  }, [activeNotebook?.id, currentUser?.uid]);
}
