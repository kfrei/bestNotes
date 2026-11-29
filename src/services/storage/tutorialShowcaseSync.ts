/**
 * Automatic Admin Tutorial-Video -> Public Showcase (`Σημειώσεις`) Sync
 *
 * Ensures that every tutorial video listed in `TUTORIAL_VIDEOS_CATALOG` has a corresponding
 * public read-only copy inside the public `Σημειώσεις` folder (`public_showcase_notebooks`),
 * titled cleanly with the video's `shortTitle` (e.g. `Διαφορά Δυναμικού`, `Νόμος Hooke`,
 * `Κύκλος Νερού`), so all Guests and Signed-in Users can open every tutorial notebook directly
 * from `Σημειώσεις` alongside its tutorial video.
 */

import type React from 'react';
import type { Notebook } from '../../types/note';
import {
  TUTORIAL_VIDEOS_CATALOG,
  type TutorialVideoEntry,
} from '../../features/tutorials/tutorialVideosCatalog';
import {
  DEFAULT_SHOWCASE_FOLDER_COLOR,
  DEFAULT_SHOWCASE_FOLDER_ICON,
  DEFAULT_SHOWCASE_FOLDER_NAME,
  SHOWCASE_ID_PREFIX,
  buildShowcaseCloneFromNotebook,
  isShowcaseNotebook,
  normalizeShowcaseTitle,
  type PublicShowcaseMeta,
} from './publicShowcaseLogic';
import {
  saveShowcaseMetaToFirestore,
  saveShowcaseNotebookToFirestoreChunked,
} from './publicShowcaseSync';
import { getNotebookContentScore, serializeNotebookForFirestore } from './storageCleaners';
import { getMonotonicIsoTimestamp } from './firestoreSync';

export interface MissingTutorialShowcaseMatch {
  video: TutorialVideoEntry;
  showcaseId: string;
  source: Notebook;
}

/**
 * Finds tutorial videos whose public showcase notebook does not yet exist in `public_showcase_notebooks`,
 * and matches each missing entry to the richest/newest personal Admin notebook from `video.sourceNotebookTitles`.
 */
export function findMissingTutorialShowcaseEntries(
  allNotebooks: Notebook[],
  existingShowcaseMap?: Map<string, Notebook>
): MissingTutorialShowcaseMatch[] {
  const showcaseList: Notebook[] = existingShowcaseMap && existingShowcaseMap.size > 0
    ? Array.from(existingShowcaseMap.values())
    : allNotebooks.filter((nb) => isShowcaseNotebook(nb));

  const personalNotebooks = allNotebooks.filter((nb) => !isShowcaseNotebook(nb));
  if (personalNotebooks.length === 0) return [];

  const personalByNormTitle = new Map<string, Notebook[]>();
  for (const nb of personalNotebooks) {
    const key = normalizeShowcaseTitle(nb.title || '');
    if (!key) continue;
    const list = personalByNormTitle.get(key) || [];
    list.push(nb);
    personalByNormTitle.set(key, list);
  }

  const missing: MissingTutorialShowcaseMatch[] = [];

  for (const video of TUTORIAL_VIDEOS_CATALOG) {
    const showcaseId = `${SHOWCASE_ID_PREFIX}tutorial-${video.id}`;
    const targetNormTitle = normalizeShowcaseTitle(video.shortTitle);

    const alreadyExists = showcaseList.some((nb) => {
      if (nb.id === showcaseId) return true;
      if (nb.tutorialVideoId === video.id) return true;
      if (normalizeShowcaseTitle(nb.title || '') === targetNormTitle) return true;
      return false;
    });

    if (alreadyExists) continue;

    // Locate the best matching source notebook in Admin's personal library
    const candidates: Notebook[] = [];
    const seenIds = new Set<string>();
    const searchTitles = Array.from(
      new Set([video.shortTitle, ...(video.sourceNotebookTitles || [])])
    );

    for (const candidateTitle of searchTitles) {
      const norm = normalizeShowcaseTitle(candidateTitle);
      const matches = personalByNormTitle.get(norm);
      if (!matches) continue;
      for (const m of matches) {
        if (!seenIds.has(m.id)) {
          seenIds.add(m.id);
          candidates.push(m);
        }
      }
    }

    if (candidates.length === 0) continue;

    const bestSource = [...candidates].sort((a, b) => {
      const scoreDiff = getNotebookContentScore(b) - getNotebookContentScore(a);
      if (scoreDiff !== 0) return scoreDiff;
      return new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime();
    })[0];

    missing.push({
      video,
      showcaseId,
      source: bestSource,
    });
  }

  return missing;
}

export interface RunTutorialShowcaseSyncEffectCtx {
  cloudInitialLoaded: boolean;
  currentUser: { uid: string } | null;
  deviceIdRef: React.MutableRefObject<string>;
  hasLoadedShowcaseMeta: boolean;
  isAdminUser: boolean;
  notebooks: Notebook[];
  publicShowcaseMeta: PublicShowcaseMeta | null;
  showcaseMasterNotebooksRef: React.MutableRefObject<Map<string, Notebook>>;
  syncedTutorialShowcaseIdsRef: React.MutableRefObject<Set<string>>;
  showToast: (msg: string) => void;
}

/**
 * Admin-only effect: whenever a tutorial video is missing from Public Showcase (`Σημειώσεις`),
 * automatically copies the Admin's matching source notebook into `public_showcase_notebooks`
 * using the video's clean `shortTitle`, attaches `tutorialVideoId`, and bumps `public_showcase_meta/config.updatedAt`
 * so all Guests and Signed-in Users receive it immediately.
 */
export function runTutorialShowcaseSyncEffect(
  ctx: RunTutorialShowcaseSyncEffectCtx
): void {
  const {
    cloudInitialLoaded,
    currentUser,
    deviceIdRef,
    hasLoadedShowcaseMeta,
    isAdminUser,
    notebooks,
    publicShowcaseMeta,
    showcaseMasterNotebooksRef,
    syncedTutorialShowcaseIdsRef,
    showToast,
  } = ctx;

  if (!isAdminUser || !currentUser || !cloudInitialLoaded || !hasLoadedShowcaseMeta) return;
  if (publicShowcaseMeta?.seeded !== true) return;
  if (showcaseMasterNotebooksRef.current.size === 0) return;

  const missingMatches = findMissingTutorialShowcaseEntries(
    notebooks,
    showcaseMasterNotebooksRef.current
  ).filter((m) => !syncedTutorialShowcaseIdsRef.current.has(m.video.id));

  if (missingMatches.length === 0) return;

  // Mark immediately so concurrent renders do not double-publish
  for (const m of missingMatches) {
    syncedTutorialShowcaseIdsRef.current.add(m.video.id);
  }

  const targetFolderName = publicShowcaseMeta?.folderName || DEFAULT_SHOWCASE_FOLDER_NAME;
  const targetFolderColor = publicShowcaseMeta?.folderColor || DEFAULT_SHOWCASE_FOLDER_COLOR;
  const targetFolderIcon = publicShowcaseMeta?.folderIcon || DEFAULT_SHOWCASE_FOLDER_ICON;
  const nowIso = getMonotonicIsoTimestamp(publicShowcaseMeta?.updatedAt);

  void (async () => {
    let savedCount = 0;
    const savedTitles: string[] = [];
    try {
      for (const match of missingMatches) {
        const clonedBase = buildShowcaseCloneFromNotebook(
          match.source,
          match.showcaseId,
          targetFolderName,
          nowIso
        );
        const cloned: Notebook = {
          ...clonedBase,
          title: match.video.shortTitle,
          tutorialVideoId: match.video.id,
        };
        const dataJson = serializeNotebookForFirestore(cloned);
        await saveShowcaseNotebookToFirestoreChunked(cloned, dataJson, deviceIdRef.current);
        showcaseMasterNotebooksRef.current.set(cloned.id, structuredClone(cloned));
        savedCount++;
        savedTitles.push(cloned.title);
      }

      if (savedCount > 0) {
        await saveShowcaseMetaToFirestore({
          folderName: targetFolderName,
          folderColor: targetFolderColor,
          folderIcon: targetFolderIcon,
          seeded: true,
          seededAt: publicShowcaseMeta?.seededAt || nowIso,
          updatedAt: getMonotonicIsoTimestamp(publicShowcaseMeta?.updatedAt, nowIso),
          deviceId: deviceIdRef.current,
        });
        showToast(
          savedCount === 1
            ? `✨ Προστέθηκε το «${savedTitles[0]}» στον δημόσιο φάκελο «${targetFolderName}»!`
            : `✨ Προστέθηκαν ${savedCount} τετράδια βίντεο (${savedTitles.join(', ')}) στις δημόσιες «${targetFolderName}»!`
        );
      }
    } catch (err) {
      console.error('[Showcase] Tutorial video auto-copy error:', err);
      for (const m of missingMatches) {
        syncedTutorialShowcaseIdsRef.current.delete(m.video.id);
      }
    }
  })();
}
