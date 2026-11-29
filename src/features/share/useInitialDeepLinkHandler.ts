import { useEffect, useRef } from 'react';
import type React from 'react';
import type { Notebook } from '../../types/note';
import type { TutorialVideoId } from '../tutorials/tutorialVideosCatalog';
import {
  clearDeepLinkParamsFromUrl,
  parseInitialDeepLinkParams,
  resolveShowcaseNotebookFromParam,
} from './deepLinkSharing';

export interface UseInitialDeepLinkHandlerParams {
  notebooks: Notebook[];
  hasLoadedShowcaseMeta: boolean;
  setActiveNotebookId: React.Dispatch<React.SetStateAction<string>>;
  setActivePageIndex: React.Dispatch<React.SetStateAction<number>>;
  setOpenNotebookIds: React.Dispatch<React.SetStateAction<string[]>>;
  setViewMode: React.Dispatch<React.SetStateAction<'landing' | 'editor' | 'library'>>;
  openTutorialModal: (opts?: { videoId?: TutorialVideoId | null; notebookId?: string | null }) => void;
  showToast: (msg: string) => void;
}

/**
 * Handles incoming `?showcase=<slug>` and `?video=<id>` student/guest deep links:
 * - `?video=<id>` opens the Tutorial Video Cinema Modal directly over the Library/Editor.
 * - `?showcase=<slug>` waits until Public Showcase (`Σημειώσεις`) finishes hydrating and opens
 *   the requested public notebook directly inside the Editor for reading & interactive simulations.
 */
export function useInitialDeepLinkHandler({
  notebooks,
  hasLoadedShowcaseMeta,
  setActiveNotebookId,
  setActivePageIndex,
  setOpenNotebookIds,
  setViewMode,
  openTutorialModal,
  showToast,
}: UseInitialDeepLinkHandlerParams): void {
  const pendingRef = useRef(() => parseInitialDeepLinkParams());
  const stateRef = useRef<{
    showcaseParam: string | null;
    videoParam: TutorialVideoId | null;
    handledVideo: boolean;
    handledShowcase: boolean;
  } | null>(null);

  if (stateRef.current === null) {
    const parsed = pendingRef.current();
    stateRef.current = {
      showcaseParam: parsed.showcaseParam,
      videoParam: parsed.videoParam,
      handledVideo: !parsed.videoParam,
      handledShowcase: !parsed.showcaseParam,
    };
  }

  useEffect(() => {
    const st = stateRef.current;
    if (!st) return;

    // 1. Open `?video=<id>` immediately (unless also waiting for a `?showcase=` notebook)
    if (!st.handledVideo && st.videoParam && !st.showcaseParam) {
      st.handledVideo = true;
      openTutorialModal({ videoId: st.videoParam });
      if (st.handledShowcase) {
        clearDeepLinkParamsFromUrl();
      }
    }

    // 2. Open `?showcase=<slug>` as soon as Showcase notebooks are hydrated in state
    if (!st.handledShowcase && st.showcaseParam) {
      const targetNb = resolveShowcaseNotebookFromParam(st.showcaseParam, notebooks);
      if (targetNb) {
        st.handledShowcase = true;
        setOpenNotebookIds((prev) =>
          prev.includes(targetNb.id) ? prev : [...prev, targetNb.id]
        );
        setActiveNotebookId(targetNb.id);
        setActivePageIndex(0);
        setViewMode('editor');

        if (!st.handledVideo && st.videoParam) {
          st.handledVideo = true;
          openTutorialModal({ videoId: st.videoParam, notebookId: targetNb.id });
        }
        clearDeepLinkParamsFromUrl();
      } else if (hasLoadedShowcaseMeta && notebooks.some((n) => n.isShowcase)) {
        // Showcase notebooks loaded, but slug was not found -> fail gracefully into Library
        st.handledShowcase = true;
        clearDeepLinkParamsFromUrl();
        showToast('ℹ️ Η δημόσια σημείωση του συνδέσμου δεν βρέθηκε — άνοιξε η Βιβλιοθήκη.');
      }
    }
  }, [
    notebooks,
    hasLoadedShowcaseMeta,
    openTutorialModal,
    setActiveNotebookId,
    setActivePageIndex,
    setOpenNotebookIds,
    setViewMode,
    showToast,
  ]);
}
