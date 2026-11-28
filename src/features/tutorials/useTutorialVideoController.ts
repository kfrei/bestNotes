import { useCallback, useState } from 'react';
import type { Notebook } from '../../types/note';
import {
  getMonotonicIsoTimestamp,
  isShowcaseNotebook,
  saveNotebooksToLocalAndIdb,
  saveUserEditedSessionIds,
} from '../../services/storage';
import {
  TUTORIAL_VIDEO_NONE,
  getTutorialVideoById,
  resolveNotebookTutorialVideo,
  type TutorialVideoId,
} from './tutorialVideosCatalog';

export interface TutorialModalState {
  isOpen: boolean;
  videoId?: TutorialVideoId | null;
  notebookId?: string | null;
}

export interface UseTutorialVideoControllerParams {
  notebooks: Notebook[];
  notebooksRef: React.MutableRefObject<Notebook[]>;
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
  currentUserUid?: string | null;
  isAdminUserRef: React.MutableRefObject<boolean>;
  remoteUpdatedAtMapRef: React.MutableRefObject<Map<string, string>>;
  userEditedInSessionRef: React.MutableRefObject<Set<string>>;
  pushNotebookToCloudTracked: (uid: string, nb: Notebook) => void;
  pauseAndReleaseSimulations: (opts?: {
    targetNotebookId?: string;
    closingTab?: boolean;
    leavingEditor?: boolean;
  }) => void;
  setIsDirty: React.Dispatch<React.SetStateAction<boolean>>;
  setSyncStatus: React.Dispatch<React.SetStateAction<any>>;
  showToast: (msg: string) => void;
}

export function useTutorialVideoController({
  notebooks,
  notebooksRef,
  setNotebooks,
  currentUserUid,
  isAdminUserRef,
  remoteUpdatedAtMapRef,
  userEditedInSessionRef,
  pushNotebookToCloudTracked,
  pauseAndReleaseSimulations,
  setIsDirty,
  setSyncStatus,
  showToast,
}: UseTutorialVideoControllerParams) {
  const [tutorialModalState, setTutorialModalState] = useState<TutorialModalState>({
    isOpen: false,
    videoId: null,
    notebookId: null,
  });
  const [dismissedFloatingNoteIds, setDismissedFloatingNoteIds] = useState<Set<string>>(
    () => new Set()
  );

  const openTutorialModal = useCallback(
    (opts?: { videoId?: TutorialVideoId | null; notebookId?: string | null }) => {
      pauseAndReleaseSimulations();
      setTutorialModalState({
        isOpen: true,
        videoId: opts?.videoId || null,
        notebookId: opts?.notebookId || null,
      });
    },
    [pauseAndReleaseSimulations]
  );

  const closeTutorialModal = useCallback(() => {
    setTutorialModalState((prev) => ({ ...prev, isOpen: false }));
  }, []);

  const dismissFloatingPillForNotebook = useCallback((notebookId: string) => {
    if (!notebookId) return;
    setDismissedFloatingNoteIds((prev) => {
      const next = new Set(prev);
      next.add(notebookId);
      return next;
    });
  }, []);

  const assignNotebookTutorialVideo = useCallback(
    (targetNb: Notebook, nextVideoId: string | undefined) => {
      const existingNb = notebooksRef.current.find((nb) => nb.id === targetNb.id);
      if (!existingNb) return;
      if (isShowcaseNotebook(existingNb) && !isAdminUserRef.current) {
        showToast('🔒 Μόνο ο Διαχειριστής μπορεί να συνδέσει βίντεο σε δημόσιες Σημειώσεις Demo.');
        return;
      }

      const nowIso = getMonotonicIsoTimestamp(
        existingNb.updatedAt,
        remoteUpdatedAtMapRef.current.get(existingNb.id)
      );
      const updatedNb: Notebook = {
        ...existingNb,
        tutorialVideoId: nextVideoId,
        updatedAt: nowIso,
      };
      const nextList = notebooksRef.current.map((nb) =>
        nb.id === existingNb.id ? updatedNb : nb
      );
      notebooksRef.current = nextList;
      userEditedInSessionRef.current.add(existingNb.id);
      saveUserEditedSessionIds(userEditedInSessionRef.current);
      setNotebooks(nextList);

      if (currentUserUid) {
        saveNotebooksToLocalAndIdb(currentUserUid, nextList);
        pushNotebookToCloudTracked(currentUserUid, updatedNb);
      }
      setIsDirty(true);
      setSyncStatus('dirty');

      if (!nextVideoId || nextVideoId === TUTORIAL_VIDEO_NONE) {
        showToast(`🔗 Αφαιρέθηκε το συνδεδεμένο βίντεο από «${existingNb.title}».`);
      } else {
        const entry = getTutorialVideoById(nextVideoId);
        showToast(
          `🎬 Συνδέθηκε το βίντεο «${entry?.shortTitle || nextVideoId}» στη σημείωση «${existingNb.title}»!`
        );
      }
    },
    [
      currentUserUid,
      isAdminUserRef,
      notebooksRef,
      pushNotebookToCloudTracked,
      remoteUpdatedAtMapRef,
      setIsDirty,
      setNotebooks,
      setSyncStatus,
      showToast,
      userEditedInSessionRef,
    ]
  );

  const modalTargetNotebook = tutorialModalState.notebookId
    ? notebooks.find((n) => n.id === tutorialModalState.notebookId) || null
    : null;

  return {
    tutorialModalState,
    modalTargetNotebook,
    dismissedFloatingNoteIds,
    openTutorialModal,
    closeTutorialModal,
    dismissFloatingPillForNotebook,
    assignNotebookTutorialVideo,
    resolveNotebookTutorialVideo,
  };
}
