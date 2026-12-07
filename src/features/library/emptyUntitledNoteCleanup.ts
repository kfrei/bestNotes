import type React from 'react';
import type { Notebook } from '../../types/note';
import {
  getMonotonicIsoTimestamp,
  isShowcaseNotebook,
  saveNotebooksToLocalAndIdb,
  sessionDeletedNotebookIds,
  sessionRestoredNotebookIds,
} from '../../services/storage';
import { loadFirebase } from '../../services/firebaseLazy';

const DEFAULT_UNTITLED_NOTE_RE = /^Σημείωση\s+0*\d+$/i;

/**
 * Returns true ONLY when the notebook still has its untouched auto-generated title
 * (`Σημείωση 01`, `Σημείωση 02`, ...) AND contains zero user content across its single page
 * (no strokes, texts, images, tapes, background PDF/image, angle marks, simulations, graphs,
 * tags, favorite flag, or Live PDF publication).
 */
export function isUntouchedEmptyUntitledNotebook(nb: Notebook | undefined | null): boolean {
  if (!nb) return false;
  if (isShowcaseNotebook(nb)) return false;
  if (!DEFAULT_UNTITLED_NOTE_RE.test((nb.title || '').trim())) return false;
  if (nb.favorite) return false;
  if (nb.livePdfId) return false;
  if ((nb.tags?.length || 0) > 0) return false;
  if (!Array.isArray(nb.pages) || nb.pages.length !== 1) return false;

  const p0 = nb.pages[0];
  if (!p0) return false;
  if ((p0.strokes?.length || 0) > 0) return false;
  if ((p0.texts?.length || 0) > 0) return false;
  if ((p0.images?.length || 0) > 0) return false;
  if ((p0.tapes?.length || 0) > 0) return false;
  if (p0.backgroundDataUrl) return false;
  if ((p0.angleMarks?.length || 0) > 0) return false;
  if ((p0.forceSims?.length || 0) > 0) return false;
  if ((p0.atomSims?.length || 0) > 0) return false;
  if ((p0.circuitSims?.length || 0) > 0) return false;
  if ((p0.heatSims?.length || 0) > 0) return false;
  if ((p0.springSims?.length || 0) > 0) return false;
  if (
    p0.gravityGraphs &&
    Object.values(p0.gravityGraphs).some(
      (v) => v && typeof v === 'object' && (v as { visible?: boolean }).visible
    )
  ) {
    return false;
  }

  return true;
}

export interface DiscardEmptyUntitledNoteCtx {
  currentUser: { uid: string } | null;
  deviceIdRef: React.MutableRefObject<string>;
  lastSyncedJsonMapRef: React.MutableRefObject<Map<string, string>>;
  notebooksRef: React.MutableRefObject<Notebook[]>;
  remoteDeletedIdsRef: React.MutableRefObject<Set<string>>;
  remoteUpdatedAtMapRef: React.MutableRefObject<Map<string, string>>;
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
  showToast: (msg: string) => void;
  userEditedInSessionRef: React.MutableRefObject<Set<string>>;
}

/**
 * Permanently discards an untouched empty untitled notebook (`Σημείωση XX`) on close
 * WITHOUT sending it to the Recycle Bin and WITHOUT asking for confirmation.
 * Returns `true` if the notebook was discarded, `false` otherwise.
 */
export function discardIfEmptyUntitledNotebook(
  nb: Notebook | undefined | null,
  ctx: DiscardEmptyUntitledNoteCtx
): boolean {
  if (!nb || !isUntouchedEmptyUntitledNotebook(nb)) return false;

  const {
    currentUser,
    deviceIdRef,
    lastSyncedJsonMapRef,
    notebooksRef,
    remoteDeletedIdsRef,
    remoteUpdatedAtMapRef,
    setNotebooks,
    showToast,
    userEditedInSessionRef,
  } = ctx;

  sessionDeletedNotebookIds.add(nb.id);
  sessionRestoredNotebookIds.delete(nb.id);
  userEditedInSessionRef.current.delete(nb.id);
  remoteDeletedIdsRef.current.add(nb.id);

  // Compute remaining notebooks synchronously from notebooksRef (React 19 invariant)
  const remaining = notebooksRef.current.filter((n) => n.id !== nb.id);
  notebooksRef.current = remaining;
  setNotebooks(remaining);

  if (currentUser) {
    saveNotebooksToLocalAndIdb(currentUser.uid, remaining);
    const wasSyncedToCloud = lastSyncedJsonMapRef.current.has(nb.id) || remoteUpdatedAtMapRef.current.has(nb.id);
    lastSyncedJsonMapRef.current.delete(nb.id);

    if (wasSyncedToCloud) {
      const purgeIso = getMonotonicIsoTimestamp(
        nb.updatedAt,
        remoteUpdatedAtMapRef.current.get(nb.id)
      );
      remoteUpdatedAtMapRef.current.set(nb.id, purgeIso);
      const purgeUid = currentUser.uid;
      void loadFirebase().then(({ db, doc, setDoc, deleteDoc }) => {
        const nbDocRef = doc(db, 'users', purgeUid, 'notebooks', nb.id);
        void setDoc(nbDocRef, {
          id: nb.id,
          title: '',
          updatedAt: purgeIso,
          dataJson: '',
          deleted: true,
          deviceId: deviceIdRef.current,
        }).catch(() => {
          void deleteDoc(nbDocRef).catch(() => {});
        });
      });
    }
  }

  showToast('🧹 Η κενή σημείωση διαγράφηκε αυτόματα.');
  return true;
}
