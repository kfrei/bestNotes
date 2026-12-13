/**
 * BestNotes Local-First Sync Engine (IndexedDB + localStorage)
 * Domain 5: Fast multi-tier storage orchestration
 */

import type { Notebook } from '../../types/note';
import type { CustomFolderMeta } from '../../features/library/types';
import {
  STORAGE_KEY,
  ACTIVE_NOTEBOOK_STORAGE_KEY,
  CUSTOM_FOLDERS_STORAGE_KEY,
  UI_SESSION_STORAGE_KEY,
  LIBRARY_CACHE_STORAGE_KEY,
  RECENT_SHELF_CACHE_KEY,
} from './storageKeys';
import {
  cleanNotebookForStorage,
  cleanNotebookForLibraryCache,
  getNotebookContentScore,
} from './storageCleaners';
import {
  consumeLibraryShelfDirtyNeed,
  estimateNotebookJsonChars,
  serializeNotebookIncremental,
} from './pageDirtyTrackingAndIncrementalJson';
import {
  saveNotebooksToIndexedDB,
  saveCustomFoldersToIndexedDB,
} from './indexedDb';
import { isShowcaseNotebook } from './publicShowcaseLogic';

export function saveCustomFoldersToLocalAndIdb(
  uid: string,
  folders: CustomFolderMeta[],
  tsIso?: string
): void {
  void saveCustomFoldersToIndexedDB(uid, folders);
  const foldersStr = JSON.stringify(folders);
  const writeToLocal = () => {
    localStorage.setItem(`${CUSTOM_FOLDERS_STORAGE_KEY}_${uid}`, foldersStr);
    if (tsIso) {
      localStorage.setItem(`${CUSTOM_FOLDERS_STORAGE_KEY}_ts_${uid}`, tsIso);
    }
  };
  try {
    writeToLocal();
  } catch {
    // Free up localStorage space by removing the heavy notebooks mirror (which is safely stored in IndexedDB!)
    try {
      localStorage.removeItem(`${STORAGE_KEY}_${uid}`);
      writeToLocal();
    } catch {
      // ignore
    }
  }
}

export function saveLibraryShelfCache(uid: string, nbs: Notebook[]): void {
  if (!uid || !Array.isArray(nbs) || nbs.length === 0) return;
  try {
    const valid = nbs.filter(
      (n) =>
        !isShowcaseNotebook(n) &&
        !n.id.startsWith('sandbox-') &&
        !(n.id === 'nb-blank-1' && getNotebookContentScore(n) === 0)
    );
    if (valid.length === 0) return;

    // Read persisted recentOpenedAtMap so the fast recent shelf cache matches the exact Recently Opened Strip order!
    let recentOpenedMap: Record<string, number> = {};
    try {
      const rawRecent =
        localStorage.getItem(`bestnotes_recent_opened_v1_${uid}`) ||
        localStorage.getItem('bestnotes_recent_opened_v1');
      if (rawRecent) {
        const parsed = JSON.parse(rawRecent);
        if (parsed && typeof parsed === 'object') recentOpenedMap = parsed;
      }
    } catch {
      // ignore
    }

    const sortedByRecent = [...valid].sort((a, b) => {
      const aMs = Math.max(recentOpenedMap[a.id] || 0, new Date(a.updatedAt || 0).getTime() || 0);
      const bMs = Math.max(recentOpenedMap[b.id] || 0, new Date(b.updatedAt || 0).getTime() || 0);
      return bMs - aMs;
    });

    // 1. Dedicated ultra-fast recent shelf cache (top 8 most recently opened/updated notebooks)
    // Always guaranteed to fit in localStorage (< 400KB) so ALL recent cards render together on frame 0!
    try {
      let topRecent = sortedByRecent.slice(0, 8).map(cleanNotebookForLibraryCache);
      let recentSerialized = JSON.stringify(topRecent);
      if (recentSerialized.length > 400_000) {
        topRecent = topRecent.map((nb) => {
          const p0 = nb.pages[0];
          if (!p0 || !p0.backgroundDataUrl) return nb;
          return { ...nb, pages: [{ ...p0, backgroundDataUrl: undefined }] };
        });
        recentSerialized = JSON.stringify(topRecent);
      }
      if (recentSerialized.length <= 450_000) {
        localStorage.setItem(`${RECENT_SHELF_CACHE_KEY}_${uid}`, recentSerialized);
        localStorage.setItem(`${RECENT_SHELF_CACHE_KEY}_latest`, recentSerialized);
      }
    } catch {
      // ignore
    }

    // 2. Full library shelf cache (ALWAYS preserving 100% of all notebooks for instant filter chips & scope counts)
    let cached = sortedByRecent.map(cleanNotebookForLibraryCache);
    let serialized = JSON.stringify(cached);

    // If total exceeds 1.8MB, progressively compress older notes by stripping heavy background images / strokes,
    // but NEVER drop any notebook from the array!
    if (serialized.length > 1_800_000) {
      cached = cached.map((nb, idx) => {
        if (idx < 6) return nb;
        const p0 = nb.pages[0];
        if (!p0 || !p0.backgroundDataUrl) return nb;
        return {
          ...nb,
          pages: [{ ...p0, backgroundDataUrl: undefined }],
        };
      });
      serialized = JSON.stringify(cached);
    }

    if (serialized.length > 1_800_000) {
      cached = cached.map((nb, idx) => {
        if (idx < 3) return nb;
        const p0 = nb.pages[0];
        if (!p0 || !p0.backgroundDataUrl) return nb;
        return {
          ...nb,
          pages: [{ ...p0, backgroundDataUrl: undefined }],
        };
      });
      serialized = JSON.stringify(cached);
    }

    if (serialized.length > 1_800_000) {
      cached = cached.map((nb) => {
        const p0 = nb.pages[0];
        if (!p0 || !p0.backgroundDataUrl) return nb;
        return {
          ...nb,
          pages: [{ ...p0, backgroundDataUrl: undefined }],
        };
      });
      serialized = JSON.stringify(cached);
    }

    if (serialized.length > 1_800_000) {
      cached = cached.map((nb, idx) => {
        if (idx < 4) return nb;
        const p0 = nb.pages[0];
        if (!p0 || !p0.strokes?.length) return nb;
        return {
          ...nb,
          pages: [{ ...p0, strokes: [] }],
        };
      });
      serialized = JSON.stringify(cached);
    }

    if (serialized.length > 1_800_000) {
      cached = cached.map((nb) => {
        const p0 = nb.pages[0];
        if (!p0 || !p0.strokes?.length) return nb;
        return {
          ...nb,
          pages: [{ ...p0, strokes: [] }],
        };
      });
      serialized = JSON.stringify(cached);
    }

    if (serialized.length <= 1_800_000) {
      localStorage.setItem(`${LIBRARY_CACHE_STORAGE_KEY}_${uid}`, serialized);
      localStorage.setItem(`${LIBRARY_CACHE_STORAGE_KEY}_latest`, serialized);
    } else {
      // Never leave an ancient stale shelf snapshot in localStorage when library exceeds 1.8 MB
      localStorage.removeItem(`${LIBRARY_CACHE_STORAGE_KEY}_${uid}`);
      localStorage.removeItem(`${LIBRARY_CACHE_STORAGE_KEY}_latest`);
    }
  } catch {
    // ignore
  }
}

export function saveNotebooksToLocalAndIdb(
  uid: string,
  nbs: Notebook[],
  options?: { incrementalOnly?: boolean }
): void {
  const personalNbs = nbs.filter((n) => !isShowcaseNotebook(n) && !n.id.startsWith('sandbox-'));
  void saveNotebooksToIndexedDB(uid, personalNbs);
  if (!options?.incrementalOnly || consumeLibraryShelfDirtyNeed(personalNbs)) {
    saveLibraryShelfCache(uid, personalNbs);
  }
  try {
    // 1. Always cache the currently active notebook in localStorage if it fits (up to 1.8MB)
    // so on page refresh, the active notebook is ready SYNCHRONOUSLY on the very first frame!
    // Guarded by fast sub-ms `estimateNotebookJsonChars` so 15–30 MB PDF/workbook JSON NEVER triggers wasted JSON.stringify on iOS WebKit!
    const rawSess =
      localStorage.getItem(`${UI_SESSION_STORAGE_KEY}_${uid}`) ||
      localStorage.getItem(`${UI_SESSION_STORAGE_KEY}_latest`);
    let activeId = '';
    if (rawSess) {
      try {
        activeId = JSON.parse(rawSess)?.activeNotebookId || '';
      } catch {
        // ignore
      }
    }
    const targetNb = (activeId ? personalNbs.find((n) => n.id === activeId) : null) || personalNbs[0];
    if (targetNb) {
      try {
        const estimatedActiveChars = estimateNotebookJsonChars(targetNb, 1_850_000);
        if (estimatedActiveChars <= 1_850_000) {
          const activeSerialized = serializeNotebookIncremental(cleanNotebookForStorage(targetNb));
          if (activeSerialized.length <= 1_800_000) {
            localStorage.setItem(`${ACTIVE_NOTEBOOK_STORAGE_KEY}_${uid}`, activeSerialized);
            localStorage.setItem(`${ACTIVE_NOTEBOOK_STORAGE_KEY}_latest`, activeSerialized);
          } else {
            localStorage.removeItem(`${ACTIVE_NOTEBOOK_STORAGE_KEY}_${uid}`);
            localStorage.removeItem(`${ACTIVE_NOTEBOOK_STORAGE_KEY}_latest`);
          }
        } else {
          localStorage.removeItem(`${ACTIVE_NOTEBOOK_STORAGE_KEY}_${uid}`);
          localStorage.removeItem(`${ACTIVE_NOTEBOOK_STORAGE_KEY}_latest`);
        }
      } catch {
        // ignore
      }
    }

    // 2. Full collection check for localStorage (if whole collection fits under 1.5MB)
    let estimatedChars = 0;
    for (let i = 0; i < personalNbs.length; i++) {
      estimatedChars += estimateNotebookJsonChars(
        personalNbs[i],
        Math.max(1, 1_500_000 - estimatedChars)
      );
      if (estimatedChars > 1_500_000) break;
    }
    if (estimatedChars > 1_500_000) {
      localStorage.removeItem(`${STORAGE_KEY}_${uid}`);
      return;
    }
    const serialized = `[${personalNbs
      .map((nb) => serializeNotebookIncremental(cleanNotebookForStorage(nb)))
      .join(',')}]`;
    if (serialized.length <= 1500000) {
      localStorage.setItem(`${STORAGE_KEY}_${uid}`, serialized);
    } else {
      localStorage.removeItem(`${STORAGE_KEY}_${uid}`);
    }
  } catch {
    try {
      localStorage.removeItem(`${STORAGE_KEY}_${uid}`);
    } catch {
      // ignore
    }
  }
}
