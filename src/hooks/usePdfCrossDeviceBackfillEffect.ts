import { useEffect, useRef } from 'react';
import type React from 'react';
import type { Notebook } from '../types/note';
import { ensurePdfPageDataUrl } from '../utils/lazyPdfAndDrive';
import {
  getMonotonicIsoTimestamp,
  isShowcaseNotebook,
  markNotebookMetaDirty,
  markNotebookPageDirty,
  saveUserEditedSessionIds,
  serializeNotebookForFirestore,
} from '../services/storage';

export interface UsePdfCrossDeviceBackfillParams {
  notebooks: Notebook[];
  cloudInitialLoaded: boolean;
  currentUser: { uid: string } | null;
  notebooksRef: React.MutableRefObject<Notebook[]>;
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
  userEditedInSessionRef: React.MutableRefObject<Set<string>>;
  remoteUpdatedAtMapRef?: React.MutableRefObject<Map<string, string>>;
  lastSyncedJsonMapRef?: React.MutableRefObject<Map<string, string>>;
  pushNotebookToCloudTracked?: (uid: string, nb: Notebook) => void;
  setIsDirty?: React.Dispatch<React.SetStateAction<boolean>>;
}

/**
 * Automatic library-wide self-healing cross-device backfill for all <=20-page PDF notebooks:
 * Once `cloudInitialLoaded` is true, scans every <=20-page PDF notebook on this device.
 * If this device holds the raw PDF in its local IndexedDB (`ensurePdfPageDataUrl` succeeds)
 * for any page missing `backgroundDataUrl` in Firestore, it renders the compact JPEG page
 * backgrounds, preserves 100% of handwritten strokes/texts/images, bumps `updatedAt` monotonically
 * above `remoteUpdatedAtMapRef`, and pushes to Firestore so all other devices (Mac <-> iPad)
 * immediately display every page!
 */
export function usePdfCrossDeviceBackfillEffect({
  notebooks,
  cloudInitialLoaded,
  currentUser,
  notebooksRef,
  setNotebooks,
  userEditedInSessionRef,
  remoteUpdatedAtMapRef,
  lastSyncedJsonMapRef,
  pushNotebookToCloudTracked,
  setIsDirty,
}: UsePdfCrossDeviceBackfillParams): void {
  const attemptedNbIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!cloudInitialLoaded || !currentUser?.uid) return;

    const candidates = notebooks.filter((nb) => {
      if (!nb || isShowcaseNotebook(nb) || nb.id.startsWith('sandbox-')) return false;
      if (!nb.pages || nb.pages.length <= 1 || nb.pages.length > 20) return false;
      if (attemptedNbIdsRef.current.has(nb.id)) return false;
      const hasMissingPdfBg = nb.pages.some(
        (p) => typeof p.pdfPageNumber === 'number' && p.pdfPageNumber >= 1 && !p.backgroundDataUrl
      );
      const hasSecondaryPdfBg = nb.pages.some(
        (p) => typeof p.pdfPageNumber === 'number' && p.pdfPageNumber > 1 && Boolean(p.backgroundDataUrl)
      );
      return hasMissingPdfBg || hasSecondaryPdfBg;
    });

    if (candidates.length === 0) return;
    candidates.forEach((c) => attemptedNbIdsRef.current.add(c.id));

    let cancelled = false;
    const uid = currentUser.uid;

    void (async () => {
      for (const candidate of candidates) {
        if (cancelled) return;
        const nbId = candidate.id;
        const missingPages = candidate.pages.filter(
          (p) => typeof p.pdfPageNumber === 'number' && p.pdfPageNumber >= 1 && !p.backgroundDataUrl
        );

        const resolvedMap = new Map<string, string>();
        for (const p of missingPages) {
          if (cancelled) return;
          const pdfKey = p.pdfSourceId || nbId;
          const url = await ensurePdfPageDataUrl(pdfKey, p.pdfPageNumber!, 'full');
          if (url) {
            resolvedMap.set(p.id, url);
          }
        }
        if (cancelled) return;

        const currentList = notebooksRef.current;
        const liveNb = currentList.find((n) => n.id === nbId);
        if (!liveNb) continue;

        const remoteTs = remoteUpdatedAtMapRef?.current.get(nbId);

        if (resolvedMap.size > 0) {
          const updatedNb: Notebook = {
            ...liveNb,
            updatedAt: getMonotonicIsoTimestamp(liveNb.updatedAt, remoteTs),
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
          pushNotebookToCloudTracked?.(uid, updatedNb);
        } else {
          const secondaryWithBg = liveNb.pages.filter(
            (p) => typeof p.pdfPageNumber === 'number' && p.pdfPageNumber > 1 && Boolean(p.backgroundDataUrl)
          );
          if (secondaryWithBg.length > 0) {
            const lastSynced = lastSyncedJsonMapRef?.current.get(nbId);
            const currentJson = serializeNotebookForFirestore(liveNb);
            if (lastSynced !== currentJson) {
              const bumpedNb: Notebook = {
                ...liveNb,
                updatedAt: getMonotonicIsoTimestamp(liveNb.updatedAt, remoteTs),
              };
              const nextList = currentList.map((n) => (n.id === nbId ? bumpedNb : n));
              notebooksRef.current = nextList;
              secondaryWithBg.forEach((p) => markNotebookPageDirty(nbId, p.id));
              markNotebookMetaDirty(nbId);
              userEditedInSessionRef.current.add(nbId);
              saveUserEditedSessionIds(userEditedInSessionRef.current);
              setIsDirty?.(true);
              setNotebooks(nextList);
              pushNotebookToCloudTracked?.(uid, bumpedNb);
            }
          }
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [cloudInitialLoaded, currentUser?.uid, notebooks.length]);
}
