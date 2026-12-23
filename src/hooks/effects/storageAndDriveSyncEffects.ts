import type React from "react";
import { loadFirebase } from "../../services/firebaseLazy";
import { ACTIVE_NOTEBOOK_STORAGE_KEY, AUTH_FLAG_STORAGE_KEY, DEFAULT_SHOWCASE_FOLDER_COLOR, DEFAULT_SHOWCASE_FOLDER_ICON, DEFAULT_SHOWCASE_FOLDER_NAME, UI_SESSION_STORAGE_KEY, buildShowcaseCloneFromNotebook, cleanNotebookForStorage, findInitialShowcaseSeedMatches, hasNotebookCloudDirtyPages, isShowcaseNotebook, saveLibraryShelfCache, saveNotebooksToLocalAndIdb, saveShowcaseMetaToFirestore, saveShowcaseNotebookToFirestoreChunked, serializeNotebookForFirestore } from "../../services/storage";
import { normalizeGreekSearchText } from "../../utils/search/greekSmartNotebookSearch";
import { ACIDS_NOTEBOOK_ID, BASES_NOTEBOOK_ID, CELL_BIOLOGY_NOTEBOOK_ID, CONDUCTORS_CURRENT_NOTEBOOK_ID, DAVINCI_NOTEBOOK_ID, EINSTEIN_NOTEBOOK_ID, ELECTRICAL_RESISTANCE_NOTEBOOK_ID, ELECTRIC_CIRCUIT_NOTEBOOK_ID, PHOTOSYNTHESIS_NOTEBOOK_ID, VOLCANO_NOTEBOOK_ID, WATER_CHEMISTRY_NOTEBOOK_ID, WATER_PHASES_NOTEBOOK_ID, WATER_PHASE_CHANGES_NOTEBOOK_ID, WEIGHT_NOTEBOOK_ID } from "../../data/seedIds";
import { NotePage, Notebook, TextObject, getPageLogicalHeight, getPageLogicalWidth } from "../../types/note";
import { loadGravityEngine } from "../../simulations/modules/gravity/lazyGravityEngine";
import { trackFeatureUse } from "../../utils/featureUsageTracker";
import type { StrokeObject } from "../../types/note";
import { readPngDimensionsFromBlob } from "../../canvas-tools/clipboard/copySelectionToSystemClipboard";
import { ADMIN_EMAIL } from "../../features/admin/services/userStatsService";


export function runAppEffect_1(fnCtx: Record<string, any> & {

}): void | (() => void) {
  const {
    currentUser,
    driveAccessToken,
    driveAutoSyncIntervalMin,
    driveEmail,
    driveNeedsFullScopeConsentRef,
    saveDriveCredentials,
    setDriveOfflineLinked
  } = fnCtx;

    if (!currentUser || (!driveEmail && !driveAccessToken)) return;
    let cancelled = false;

    const maybeRefreshDriveSilently = async () => {
      if (cancelled || document.visibilityState === 'hidden') return;
      const nowDate = new Date();
      const nowMins = nowDate.getHours() * 60 + nowDate.getMinutes();
      // During smart schedule, avoid waking Cloud Functions overnight (20:30..07:45) unless user actively triggers sync
      if (driveAutoSyncIntervalMin === -1 && (nowMins < 7 * 60 + 45 || nowMins > 20 * 60 + 30)) {
        return;
      }
      let issuedAtMs = 0;
      try {
        issuedAtMs = Number(localStorage.getItem('bestnotes_drive_token_time_v3') || '0');
      } catch {
        // ignore
      }
      const ageMs = Date.now() - issuedAtMs;
      // Proactively refresh every 30 minutes in background so the 60-min token never expires mid-session!
      const needsRefresh = !driveAccessToken || !issuedAtMs || ageMs >= 30 * 60 * 1000;
      if (!needsRefresh) return;

      const { refreshGoogleDriveTokenSilently } = await loadFirebase();
      const silent = await refreshGoogleDriveTokenSilently(ageMs >= 45 * 60 * 1000);
      if (!cancelled && silent?.accessToken) {
        driveNeedsFullScopeConsentRef.current = false;
        setDriveOfflineLinked(true);
        try {
          localStorage.setItem('bestnotes_drive_offline_linked_v1', '1');
        } catch {
          // ignore
        }
        saveDriveCredentials(silent.accessToken, silent.email || driveEmail || currentUser.email || null);
      }
    };

    void maybeRefreshDriveSilently();
    const intervalId = window.setInterval(() => {
      void maybeRefreshDriveSilently();
    }, 10 * 60 * 1000);
    const onVisWake = () => {
      if (document.visibilityState === 'visible') {
        void maybeRefreshDriveSilently();
      }
    };
    document.addEventListener('visibilitychange', onVisWake);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisWake);
    };
  
}


export function runAppEffect_8(fnCtx: Record<string, any> & {
  notebooks: Notebook[];
}): void | (() => void) {
  const {
    cloudIdleSyncTimerRef,
    cloudMaxWaitSyncTimerRef,
    currentUser,
    hasCompletedInitialCloudLoadRef,
    hasLoadedIndexedDbRef,
    hasPendingDrivePdfSyncRef,
    isAdminUserRef,
    isAnySimRunning,
    lastSyncedJsonMapRef,
    notebooks,
    performCloudFirestoreSyncNow,
    setIsDirty,
    setSyncStatus,
    userEditedInSessionRef
  } = fnCtx;

    if (!currentUser) return;
    if (fnCtx.isLivePdfModeRef?.current) return;
    // CRITICAL: Never overwrite IndexedDB with stale localStorage state before initial IndexedDB load has completed!
    if (!hasLoadedIndexedDbRef.current) return;
    const uid = currentUser.uid;
    const timer = window.setTimeout(() => {
      if (fnCtx.isLivePdfModeRef?.current) return;
      saveNotebooksToLocalAndIdb(uid, notebooks, { incrementalOnly: true });
      if (!hasCompletedInitialCloudLoadRef.current) return;
      let anyUnsynced = false;
      for (const nb of notebooks) {
        try {
          if (nb.id.startsWith('sandbox-')) {
            continue;
          }
          if (isShowcaseNotebook(nb) && !isAdminUserRef.current) {
            continue;
          }
          if (!userEditedInSessionRef.current.has(nb.id)) {
            continue;
          }
          // O(1) Page-Level Dirty Check: skips full-notebook JSON.stringify 250ms after every stroke!
          if (hasNotebookCloudDirtyPages(nb.id)) {
            anyUnsynced = true;
            break;
          }
          const dataJson = serializeNotebookForFirestore(nb);
          if (lastSyncedJsonMapRef.current.get(nb.id) !== dataJson) {
            anyUnsynced = true;
            break;
          }
        } catch {
          // ignore
        }
      }
      if (anyUnsynced) {
        // Never waste CPU/network on Cloud Sync or Drive PDF sync while a live physics/circuit simulation is actively running!
        if (isAnySimRunning) {
          if (cloudIdleSyncTimerRef.current !== null) {
            window.clearTimeout(cloudIdleSyncTimerRef.current);
            cloudIdleSyncTimerRef.current = null;
          }
          if (cloudMaxWaitSyncTimerRef.current !== null) {
            window.clearTimeout(cloudMaxWaitSyncTimerRef.current);
            cloudMaxWaitSyncTimerRef.current = null;
          }
          return;
        }
        hasPendingDrivePdfSyncRef.current = true;
        setIsDirty(true);
        setSyncStatus('dirty');
        // 10s idle debounce after last stroke batch
        if (cloudIdleSyncTimerRef.current !== null) {
          window.clearTimeout(cloudIdleSyncTimerRef.current);
        }
        cloudIdleSyncTimerRef.current = window.setTimeout(() => {
          cloudIdleSyncTimerRef.current = null;
          // Do NOT prematurely mark synced here; pushNotebookToCloudTracked marks 'synced' ONLY after Firestore confirms the write!
          performCloudFirestoreSyncNow();
        }, 10000);
        // 45s max-wait during continuous writing so long non-stop writing still checkpoints to Cloud
        if (cloudMaxWaitSyncTimerRef.current === null) {
          cloudMaxWaitSyncTimerRef.current = window.setTimeout(() => {
            cloudMaxWaitSyncTimerRef.current = null;
            performCloudFirestoreSyncNow();
          }, 45000);
        }
      }
    }, 250);
    return () => {
      window.clearTimeout(timer);
    };
  
}


export function runAppEffect_9(fnCtx: Record<string, any> & {
  notebooksRef: React.MutableRefObject<Notebook[]>;
}): void | (() => void) {
  const {
    commitUserFoldersChange,
    currentUser,
    customFoldersRef,
    driveSyncMetaPushTimerRef,
    inFlightSavesMapRef,
    lastSyncedMetaRef,
    notebooksRef,
    performCloudFirestoreSyncNow,
    pushDriveSyncMetaToCloud,
    userEditedFoldersInSessionRef,
    userEditedInSessionRef
  } = fnCtx;

    if (!currentUser) return;
    let wakeSyncTimer: number | null = null;
    const scheduleWakeSyncAfterSnapshot = () => {
      if (userEditedInSessionRef.current.size === 0 || inFlightSavesMapRef.current.size > 0) {
        return;
      }
      if (wakeSyncTimer !== null) window.clearTimeout(wakeSyncTimer);
      // Give live Firestore onSnapshot 1.8s on wake-up to deliver newer Cloud edits from another device
      // before flushing any genuine pending local edits (which also run a strict server pre-read guard).
      wakeSyncTimer = window.setTimeout(() => {
        wakeSyncTimer = null;
        if (userEditedInSessionRef.current.size > 0 && inFlightSavesMapRef.current.size === 0) {
          performCloudFirestoreSyncNow();
        }
      }, 1800);
    };
    const flushOnVisibilityChange = () => {
      if (fnCtx.isLivePdfModeRef?.current) return;
      if (document.visibilityState === 'hidden') {
        if (wakeSyncTimer !== null) {
          window.clearTimeout(wakeSyncTimer);
          wakeSyncTimer = null;
        }
        saveNotebooksToLocalAndIdb(currentUser.uid, notebooksRef.current);
        performCloudFirestoreSyncNow();
        if (driveSyncMetaPushTimerRef.current !== null) {
          pushDriveSyncMetaToCloud(true);
        }
        if (
          userEditedFoldersInSessionRef.current &&
          JSON.stringify(customFoldersRef.current) !== lastSyncedMetaRef.current.folders
        ) {
          commitUserFoldersChange(customFoldersRef.current);
        }
      } else if (document.visibilityState === 'visible') {
        // iPadOS / Safari wake-from-sleep guard: let onSnapshot pull newer Cloud changes first!
        scheduleWakeSyncAfterSnapshot();
      }
    };
    const flushOnWakeFocus = () => {
      scheduleWakeSyncAfterSnapshot();
    };
    const flushOnPageHide = () => {
      if (fnCtx.isLivePdfModeRef?.current) return;
      saveNotebooksToLocalAndIdb(currentUser.uid, notebooksRef.current);
      performCloudFirestoreSyncNow();
      if (driveSyncMetaPushTimerRef.current !== null) {
        pushDriveSyncMetaToCloud(true);
      }
      if (
        userEditedFoldersInSessionRef.current &&
        JSON.stringify(customFoldersRef.current) !== lastSyncedMetaRef.current.folders
      ) {
        commitUserFoldersChange(customFoldersRef.current);
      }
    };
    const flushOnOnline = () => {
      scheduleWakeSyncAfterSnapshot();
    };
    document.addEventListener('visibilitychange', flushOnVisibilityChange);
    window.addEventListener('focus', flushOnWakeFocus);
    window.addEventListener('pageshow', flushOnWakeFocus);
    window.addEventListener('pagehide', flushOnPageHide);
    window.addEventListener('beforeunload', flushOnPageHide);
    window.addEventListener('online', flushOnOnline);
    return () => {
      if (wakeSyncTimer !== null) {
        window.clearTimeout(wakeSyncTimer);
        wakeSyncTimer = null;
      }
      document.removeEventListener('visibilitychange', flushOnVisibilityChange);
      window.removeEventListener('focus', flushOnWakeFocus);
      window.removeEventListener('pageshow', flushOnWakeFocus);
      window.removeEventListener('pagehide', flushOnPageHide);
      window.removeEventListener('beforeunload', flushOnPageHide);
      window.removeEventListener('online', flushOnOnline);
    };
  
}


export function runAppEffect_10(fnCtx: Record<string, any> & {
  notebooks: Notebook[];
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
}): void | (() => void) {
  const {
    checkedLegacyImgIdsRef,
    currentUser,
    hasCompletedInitialCloudLoadRef,
    notebooks,
    setNotebooks
  } = fnCtx;

    if (currentUser && !hasCompletedInitialCloudLoadRef.current) return;
    for (const nb of notebooks) {
      for (const p of nb.pages || []) {
        for (const im of p.images || []) {
          if (
            im.dataUrl &&
            im.dataUrl.startsWith('data:image/png') &&
            im.dataUrl.length > 150000 &&
            !checkedLegacyImgIdsRef.current.has(im.id)
          ) {
            checkedLegacyImgIdsRef.current.add(im.id);
            const targetNbId = nb.id;
            const targetPageId = p.id;
            const targetImgId = im.id;
            const srcUrl = im.dataUrl;
            const imgEl = new Image();
            imgEl.onload = () => {
              try {
                const maxDim = 1350;
                const scale = Math.min(1, maxDim / Math.max(1, imgEl.naturalWidth || 1, imgEl.naturalHeight || 1));
                const c = document.createElement('canvas');
                c.width = Math.max(1, Math.round((imgEl.naturalWidth || 400) * scale));
                c.height = Math.max(1, Math.round((imgEl.naturalHeight || 400) * scale));
                const ctx = c.getContext('2d');
                if (!ctx) return;
                ctx.drawImage(imgEl, 0, 0, c.width, c.height);
                void import('../../utils/image/imageSegmentationAndSobel').then(
                  ({ encodeCanvasOptimizedDataUrl }) => {
                    try {
                      const optUrl = encodeCanvasOptimizedDataUrl(c);
                      if (optUrl.length < srcUrl.length * 0.75) {
                        setNotebooks((prev) =>
                          prev.map((n) =>
                            n.id !== targetNbId
                              ? n
                              : {
                                  ...n,
                                  pages: n.pages.map((pg) =>
                                    pg.id !== targetPageId
                                      ? pg
                                      : {
                                          ...pg,
                                          images: (pg.images || []).map((imgItem) =>
                                            imgItem.id !== targetImgId
                                              ? imgItem
                                              : {
                                                  ...imgItem,
                                                  dataUrl: optUrl,
                                                  originalDataUrl:
                                                    imgItem.originalDataUrl &&
                                                    !imgItem.originalDataUrl.startsWith('data:')
                                                      ? imgItem.originalDataUrl
                                                      : undefined,
                                                }
                                          ),
                                        }
                                  ),
                                }
                          )
                        );
                      }
                    } catch {
                      // ignore
                    }
                  }
                );
              } catch {
                // ignore
              }
            };
            imgEl.src = srcUrl;
          }
        }
      }
    }
  
}


export function runAppEffect_11(fnCtx: Record<string, any> & {
  notebooks: Notebook[];
}): void | (() => void) {
  const {
    cloudInitialLoaded,
    currentUser,
    driveAccessToken,
    handleSyncFolderTreeToGoogleDrive,
    hasLoadedIndexedDbRef,
    hasResumedPendingFolderSyncRef,
    notebooks,
    setSyncingDriveFolderPath
  } = fnCtx;

    if (hasResumedPendingFolderSyncRef.current) return;
    if (!driveAccessToken) return;
    let parsed: {
      folderPath?: string;
      completedFolderPaths?: string[];
      completedNotebookIds?: string[];
      updatedAt?: number;
    } | null = null;
    try {
      const raw = localStorage.getItem('bestnotes_pending_drive_folder_sync_v1');
      if (!raw) return;
      parsed = JSON.parse(raw);
    } catch {
      return;
    }
    if (
      !parsed ||
      typeof parsed.folderPath !== 'string' ||
      !parsed.folderPath.trim() ||
      typeof parsed.updatedAt !== 'number' ||
      Date.now() - parsed.updatedAt >= 15 * 60 * 1000
    ) {
      try {
        localStorage.removeItem('bestnotes_pending_drive_folder_sync_v1');
      } catch {
        // ignore
      }
      setSyncingDriveFolderPath(null);
      return;
    }

    // Wait for Auth + IndexedDB / Cloud notebooks & folders to hydrate before resuming
    let expectsLoggedInUser = false;
    try {
      expectsLoggedInUser = localStorage.getItem(AUTH_FLAG_STORAGE_KEY) === 'true';
    } catch {
      // ignore
    }
    if (expectsLoggedInUser && (!currentUser || (!cloudInitialLoaded && !hasLoadedIndexedDbRef.current))) {
      return;
    }
    const delayMs = notebooks.length > 0 ? 500 : 1800;
    const targetPath = parsed.folderPath.trim();
    const resumeFolders = Array.isArray(parsed.completedFolderPaths)
      ? parsed.completedFolderPaths
      : [];
    const resumeNotebooks = Array.isArray(parsed.completedNotebookIds)
      ? parsed.completedNotebookIds
      : [];

    const timer = window.setTimeout(() => {
      if (hasResumedPendingFolderSyncRef.current) return;
      hasResumedPendingFolderSyncRef.current = true;
      void handleSyncFolderTreeToGoogleDrive(targetPath, {
        completedFolderPaths: resumeFolders,
        completedNotebookIds: resumeNotebooks,
        isAutoResume: true,
      });
    }, delayMs);

    return () => window.clearTimeout(timer);
  
}


export function runAppEffect_12(fnCtx: Record<string, any> & {
  notebooks: Notebook[];
  notebooksRef: React.MutableRefObject<Notebook[]>;
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
}): void | (() => void) {
  const {
    allRemotePrimaryIdsRef,
    currentUser,
    deletedCloudNotebooks,
    hasCompletedInitialCloudLoadRef,
    hasLoadedIndexedDbRef,
    notebooks,
    notebooksRef,
    pushNotebookToCloudTracked,
    setNotebooks
  } = fnCtx;

    if (!currentUser || !hasLoadedIndexedDbRef.current || !hasCompletedInitialCloudLoadRef.current) {
      return;
    }
    if ((currentUser.email || '').trim().toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
      return;
    }
    const seedKey = 'bestnotes_volcano_seeded_v1';
    try {
      const status = localStorage.getItem(seedKey);
      if (status === 'deleted' || status === 'present') return;
    } catch {
      // ignore
    }
    if (allRemotePrimaryIdsRef.current.has(VOLCANO_NOTEBOOK_ID)) {
      return;
    }
    if (deletedCloudNotebooks.some((n: any) => n.id === VOLCANO_NOTEBOOK_ID)) {
      return;
    }

    const existingVolcano = notebooks.find(
      (n) =>
        !isShowcaseNotebook(n) &&
        (n.id === VOLCANO_NOTEBOOK_ID ||
          normalizeGreekSearchText(n.title || '').includes('ηφαιστει'))
    );
    const waterCycleNb = notebooks.find((n) => {
      if (isShowcaseNotebook(n)) return false;
      const norm = normalizeGreekSearchText(n.title || '');
      return norm.includes('κυκλ') && norm.includes('νερ');
    });
    if (!waterCycleNb && !existingVolcano) {
      return;
    }

    if (existingVolcano) {
      try {
        localStorage.setItem(seedKey, 'present');
      } catch {
        // ignore
      }
      if (
        existingVolcano.id === VOLCANO_NOTEBOOK_ID &&
        !existingVolcano.folder &&
        waterCycleNb?.folder
      ) {
        const updatedVolcano = {
          ...existingVolcano,
          folder: waterCycleNb.folder,
          updatedAt: existingVolcano.updatedAt || '2026-11-04T18:00:00.000Z',
        };
        setNotebooks((prev) =>
          prev.map((n) => (n.id === VOLCANO_NOTEBOOK_ID ? updatedVolcano : n))
        );
        if (currentUser) {
          pushNotebookToCloudTracked(currentUser.uid, updatedVolcano);
        }
      }
      return;
    }

    const timer = window.setTimeout(async () => {
      if (currentUser && (!hasLoadedIndexedDbRef.current || !hasCompletedInitialCloudLoadRef.current)) {
        return;
      }
      if (allRemotePrimaryIdsRef.current.has(VOLCANO_NOTEBOOK_ID)) return;
      try {
        const status = localStorage.getItem(seedKey);
        if (status === 'deleted' || status === 'present') return;
      } catch {
        // ignore
      }
      const curList = notebooksRef.current;
      if (
        curList.some(
          (n) =>
            n.id === VOLCANO_NOTEBOOK_ID ||
            normalizeGreekSearchText(n.title || '').includes('ηφαιστει')
        )
      ) {
        return;
      }
      const wc = curList.find((n) => {
        if (isShowcaseNotebook(n)) return false;
        const norm = normalizeGreekSearchText(n.title || '');
        return norm.includes('κυκλ') && norm.includes('νερ');
      });
      const { buildVolcanoCreationNotebook } = await import('../../data/seeds');
      const volcanoNb = buildVolcanoCreationNotebook(wc?.folder || '');
      try {
        localStorage.setItem(seedKey, 'present');
      } catch {
        // ignore
      }
      setNotebooks((prev) => {
        if (prev.some((n) => n.id === VOLCANO_NOTEBOOK_ID)) return prev;
        return [volcanoNb, ...prev];
      });
      if (currentUser) {
        pushNotebookToCloudTracked(currentUser.uid, volcanoNb);
      }
    }, 900);

    return () => window.clearTimeout(timer);
  
}


export function runAppEffect_13(fnCtx: Record<string, any> & {
  notebooks: Notebook[];
  notebooksRef: React.MutableRefObject<Notebook[]>;
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
}): void | (() => void) {
  const {
    allRemotePrimaryIdsRef,
    currentUser,
    deletedCloudNotebooks,
    hasCompletedInitialCloudLoadRef,
    hasLoadedIndexedDbRef,
    notebooks,
    notebooksRef,
    pushNotebookToCloudTracked,
    setNotebooks
  } = fnCtx;

    if (!currentUser || !hasLoadedIndexedDbRef.current || !hasCompletedInitialCloudLoadRef.current) {
      return;
    }
    const isAdminAccount =
      (currentUser.email || '').trim().toLowerCase() === ADMIN_EMAIL.toLowerCase();

    const seedSpecs = [
      { id: VOLCANO_NOTEBOOK_ID, seedKey: 'bestnotes_volcano_seeded_v1' },
      { id: PHOTOSYNTHESIS_NOTEBOOK_ID, seedKey: 'bestnotes_photosynthesis_seeded_v1' },
      { id: ACIDS_NOTEBOOK_ID, seedKey: 'bestnotes_acids_seeded_v1' },
      { id: BASES_NOTEBOOK_ID, seedKey: 'bestnotes_bases_seeded_v1' },
      { id: WEIGHT_NOTEBOOK_ID, seedKey: 'bestnotes_weight_seeded_v1' },
      { id: WATER_PHASES_NOTEBOOK_ID, seedKey: 'bestnotes_water_phases_seeded_v1' },
      { id: DAVINCI_NOTEBOOK_ID, seedKey: 'bestnotes_davinci_seeded_v1' },
      { id: EINSTEIN_NOTEBOOK_ID, seedKey: 'bestnotes_einstein_seeded_v1' },
      { id: WATER_CHEMISTRY_NOTEBOOK_ID, seedKey: 'bestnotes_water_chemistry_seeded_v1' },
      { id: WATER_PHASE_CHANGES_NOTEBOOK_ID, seedKey: 'bestnotes_water_phase_changes_seeded_v1' },
      { id: CELL_BIOLOGY_NOTEBOOK_ID, seedKey: 'bestnotes_cell_biology_seeded_v1' },
      { id: ELECTRICAL_RESISTANCE_NOTEBOOK_ID, seedKey: 'bestnotes_electrical_resistance_seeded_v1' },
      { id: ELECTRIC_CIRCUIT_NOTEBOOK_ID, seedKey: 'bestnotes_electric_circuit_seeded_v1' },
      { id: CONDUCTORS_CURRENT_NOTEBOOK_ID, seedKey: 'bestnotes_conductors_current_seeded_v1' },
    ];

    // NEVER auto-seed legacy Admin starter notes into non-Admin accounts!
    // Self-heal any non-Admin account that was accidentally seeded into `Ιδέες` / `Σημειώσεις` / `Γενικά`.
    if (!isAdminAccount) {
      const seedIdSet = new Set(seedSpecs.map((s) => s.id));
      const polluted = notebooks.filter((n) => {
        if (isShowcaseNotebook(n) || !seedIdSet.has(n.id)) return false;
        const f = (n.folder || '').trim();
        return f === 'Ιδέες' || f === 'Σημειώσεις' || f === 'Γενικά';
      });
      if (polluted.length > 0) {
        const pollutedIds = new Set(polluted.map((p) => p.id));
        seedSpecs.forEach((s) => {
          if (pollutedIds.has(s.id)) {
            try {
              localStorage.setItem(s.seedKey, 'deleted');
            } catch {
              // ignore
            }
          }
        });
        setNotebooks((prev) => prev.filter((n) => !pollutedIds.has(n.id)));
        void loadFirebase()
          .then(({ db, doc, deleteDoc }) =>
            Promise.allSettled(
              polluted.map((nb) => deleteDoc(doc(db, 'users', currentUser.uid, 'notebooks', nb.id)))
            )
          )
          .catch(() => {});
      }
      return;
    }

    const hasWaterCycle = notebooks.some((n) => {
      if (isShowcaseNotebook(n)) return false;
      const norm = normalizeGreekSearchText(n.title || '');
      return norm.includes('κυκλ') && norm.includes('νερ');
    });
    if (!hasWaterCycle) {
      return;
    }

    const missingSpecs = seedSpecs.filter((spec) => {
      if (allRemotePrimaryIdsRef.current.has(spec.id)) return false;
      try {
        const status = localStorage.getItem(spec.seedKey);
        if (status === 'deleted' || status === 'present') return false;
      } catch {
        // ignore
      }
      if (deletedCloudNotebooks.some((n: any) => n.id === spec.id)) return false;
      if (notebooks.some((n) => n.id === spec.id)) {
        try {
          localStorage.setItem(spec.seedKey, 'present');
        } catch {
          // ignore
        }
        return false;
      }
      return true;
    });

    if (missingSpecs.length === 0) return;

    const timer = window.setTimeout(async () => {
      if (currentUser && (!hasLoadedIndexedDbRef.current || !hasCompletedInitialCloudLoadRef.current)) {
        return;
      }
      const curList = notebooksRef.current;
      const wc = curList.find((n) => {
        if (isShowcaseNotebook(n)) return false;
        const norm = normalizeGreekSearchText(n.title || '');
        return norm.includes('κυκλ') && norm.includes('νερ');
      });
      const defaultFolder = wc?.folder || '';
      const seedsMod = await import('../../data/seeds');
      const buildersById: Record<string, (folder: string) => Notebook> = {
        [PHOTOSYNTHESIS_NOTEBOOK_ID]: seedsMod.buildPhotosynthesisNotebook,
        [ACIDS_NOTEBOOK_ID]: seedsMod.buildAcidsNotebook,
        [BASES_NOTEBOOK_ID]: seedsMod.buildBasesNotebook,
        [WEIGHT_NOTEBOOK_ID]: seedsMod.buildWeightMeasurementNotebook,
        [WATER_PHASES_NOTEBOOK_ID]: seedsMod.buildWaterPhasesNotebook,
        [DAVINCI_NOTEBOOK_ID]: () => seedsMod.buildDaVinciNotebook('Γενικά'),
        [EINSTEIN_NOTEBOOK_ID]: () => seedsMod.buildEinsteinNotebook('Γενικά'),
        [WATER_CHEMISTRY_NOTEBOOK_ID]: seedsMod.buildWaterChemistryNotebook,
        [WATER_PHASE_CHANGES_NOTEBOOK_ID]: seedsMod.buildWaterPhaseChangesNotebook,
        [CELL_BIOLOGY_NOTEBOOK_ID]: seedsMod.buildCellBiologyNotebook,
        [ELECTRICAL_RESISTANCE_NOTEBOOK_ID]: seedsMod.buildElectricalResistanceNotebook,
        [ELECTRIC_CIRCUIT_NOTEBOOK_ID]: seedsMod.buildElectricCircuitNotebook,
        [CONDUCTORS_CURRENT_NOTEBOOK_ID]: seedsMod.buildConductorsAndCurrentNotebook,
      };
      const created: Notebook[] = [];

      for (const spec of missingSpecs) {
        if (allRemotePrimaryIdsRef.current.has(spec.id)) continue;
        try {
          const status = localStorage.getItem(spec.seedKey);
          if (status === 'deleted' || status === 'present') continue;
        } catch {
          // ignore
        }
        if (curList.some((n) => n.id === spec.id)) continue;
        const builder = buildersById[spec.id];
        if (!builder) continue;
        const nb = builder(defaultFolder);
        try {
          localStorage.setItem(spec.seedKey, 'present');
        } catch {
          // ignore
        }
        created.push(nb);
      }

      if (created.length === 0) return;

      setNotebooks((prev) => {
        const fresh = created.filter((nb) => !prev.some((p) => p.id === nb.id));
        if (fresh.length === 0) return prev;
        return [...fresh, ...prev];
      });

      if (currentUser) {
        for (const nb of created) {
          pushNotebookToCloudTracked(currentUser.uid, nb);
        }
      }
    }, 950);

    return () => window.clearTimeout(timer);
  
}


export function runAppEffect_14(fnCtx: Record<string, any> & {
  notebooks: Notebook[];
}): void | (() => void) {
  const {
    canUseGoogleDriveSyncRef,
    driveAccessToken,
    driveAutoSyncIntervalMin,
    driveOfflineLinked,
    getCurrentSmartDriveSyncSlotKey,
    hasPendingDrivePdfSyncRef,
    lastDriveAutoSyncAt,
    lastDriveScheduledSlotRef,
    notebooks,
    performAllNotebooksDrivePdfSync,
    performDrivePdfSync,
    secondsToNextDrivePdfSyncRef
  } = fnCtx;

    const INCREMENTAL_DRIVE_SYNC_INTERVAL_MS = 30 * 60 * 1000; // 30 minutes
    let lastIncrementalDriveSyncAt = lastDriveAutoSyncAt || Date.now();
    let scheduleCheckCooldownSec = 60;

    const interval = window.setInterval(() => {
      // Google Drive PDF Sync (/BestNotes):
      //    a) Incremental sync every 30 minutes after editing the active note
      //    b) Scheduled automatic full sync:
      //       - Smart Schedule (-1): 08:00, 09:00, 10:00, 11:00, 12:00, 13:00, 14:00 (1h), then 16:00, 18:00, 20:00 (2h)
      //       - Fixed Interval (30/60/120/240 min)
      if (!canUseGoogleDriveSyncRef.current) return;

      if (secondsToNextDrivePdfSyncRef.current > 0) {
        secondsToNextDrivePdfSyncRef.current -= 1;
      }
      scheduleCheckCooldownSec -= 1;

      if (scheduleCheckCooldownSec > 0 && secondsToNextDrivePdfSyncRef.current > 0) {
        return;
      }
      if (scheduleCheckCooldownSec <= 0) {
        scheduleCheckCooldownSec = 60;
      }

      let isScheduledDue = false;
      let pendingSlotKey: string | null = null;

      if (driveAutoSyncIntervalMin === -1 && notebooks.length > 0) {
        const curSlot = getCurrentSmartDriveSyncSlotKey(new Date());
        if (curSlot && curSlot !== lastDriveScheduledSlotRef.current) {
          isScheduledDue = true;
          pendingSlotKey = curSlot;
        }
      } else if (driveAutoSyncIntervalMin > 0 && notebooks.length > 0) {
        const intervalMs = Math.max(15, driveAutoSyncIntervalMin) * 60 * 1000;
        isScheduledDue = Date.now() - lastDriveAutoSyncAt >= intervalMs;
      }

      const isIncrementalDue =
        hasPendingDrivePdfSyncRef.current &&
        secondsToNextDrivePdfSyncRef.current <= 0 &&
        Date.now() - lastIncrementalDriveSyncAt >= INCREMENTAL_DRIVE_SYNC_INTERVAL_MS;

      if ((driveAccessToken || driveOfflineLinked) && (isScheduledDue || isIncrementalDue)) {
        hasPendingDrivePdfSyncRef.current = false;
        lastIncrementalDriveSyncAt = Date.now();
        secondsToNextDrivePdfSyncRef.current = 1800;
        if (isScheduledDue) {
          if (pendingSlotKey) {
            lastDriveScheduledSlotRef.current = pendingSlotKey;
            try {
              localStorage.setItem('bestnotes_drive_last_slot_v1', pendingSlotKey);
            } catch {
              // ignore
            }
          }
          void performAllNotebooksDrivePdfSync(undefined, true);
        } else {
          void performDrivePdfSync(false);
        }
      }
    }, 1000);
    return () => clearInterval(interval);
  
}


export function runAppEffect_20(fnCtx: Record<string, any> & {
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
}): void | (() => void) {
  const {
    activeLayerId,
    activePage,
    editingTextId,
    hasExternalFocusSinceInternalCopyRef,
    insertImageDataUrlOnPage,
    internalClipboardRef,
    lastLassoEmptyTapPtRef,
    lastPasteHandledAtRef,
    pasteFromInternalClipboard,
    setSelectedTextId,
    showMathModal,
    showToast,
    strokeColor,
    updateActivePage,
    viewMode
  } = fnCtx;

    const onWindowBlur = () => {
      hasExternalFocusSinceInternalCopyRef.current = true;
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        hasExternalFocusSinceInternalCopyRef.current = true;
      }
    };
    window.addEventListener('blur', onWindowBlur);
    document.addEventListener('visibilitychange', onVisibilityChange);

    // Capture native Copy inside any ExplainBoards TextObject (e.g. while editing R₂ in Πένα/Νίκη/Ακριβή)
    // so pasting it back on the page preserves fontFamily, fontSize, bold, color, shadow & spans instead of falling back to plain sans-serif!
    const onWindowCopy = (e: ClipboardEvent) => {
      if (viewMode !== 'editor' || showMathModal) return;
      const target = e.target as HTMLElement | null;
      const textWrap = target?.closest?.('[data-text-id]') as HTMLElement | null;
      const txtId = textWrap?.getAttribute('data-text-id') || editingTextId;
      if (!txtId) return;
      const srcTxt = (activePage?.texts || []).find((t: TextObject) => t.id === txtId);
      if (!srcTxt) return;

      let selectedText = '';
      let isPartialSelection = false;
      let selStart = 0;
      let selEnd = 0;
      if (target && target.tagName === 'TEXTAREA') {
        const ta = target as HTMLTextAreaElement;
        selStart = ta.selectionStart ?? 0;
        selEnd = ta.selectionEnd ?? 0;
        if (selEnd > selStart) {
          selectedText = ta.value.slice(selStart, selEnd);
          isPartialSelection = selStart > 0 || selEnd < ta.value.length;
        } else {
          // Caret inside text box with no highlighted range -> copy the whole styled TextObject
          selectedText = srcTxt.text || ta.value || '';
          if (selectedText && e.clipboardData) {
            e.clipboardData.setData('text/plain', selectedText);
            e.preventDefault();
          }
        }
      } else {
        const winSel = window.getSelection?.()?.toString() || '';
        selectedText = winSel || srcTxt.text || '';
        isPartialSelection = Boolean(winSel && winSel !== srcTxt.text);
      }

      const trimmed = selectedText.trim();
      if (!trimmed) return;

      const clonedTxt: TextObject = structuredClone(srcTxt);
      if (isPartialSelection) {
        clonedTxt.text = selectedText;
        if (Array.isArray(clonedTxt.spans) && clonedTxt.spans.length > 0) {
          clonedTxt.spans = clonedTxt.spans
            .map((sp) => {
              const s = Math.max(sp.start, selStart);
              const en = Math.min(sp.end, selEnd);
              return en > s ? { ...sp, start: s - selStart, end: en - selStart } : null;
            })
            .filter((sp): sp is NonNullable<typeof sp> => Boolean(sp));
        }
      }
      internalClipboardRef.current = {
        strokes: [],
        text: clonedTxt,
        wasCut: false,
        copiedPlainText: trimmed,
      };
      hasExternalFocusSinceInternalCopyRef.current = false;
    };
    window.addEventListener('copy', onWindowCopy);

    const onWindowPaste = (e: ClipboardEvent) => {
      if (viewMode !== 'editor' || editingTextId !== null || showMathModal) return;
      const target = e.target as HTMLElement | null;
      const isBgPasteSink = Boolean(target?.getAttribute?.('data-bg-paste-sink') === 'true');
      const isTextInput =
        target?.tagName === 'INPUT' &&
        !['checkbox', 'radio', 'range', 'button', 'submit', 'reset', 'color'].includes(
          ((target as HTMLInputElement).type || '').toLowerCase()
        );
      if (
        target &&
        !isBgPasteSink &&
        (isTextInput ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable ||
          target.closest('[contenteditable="true"]'))
      ) {
        return;
      }

      const cleanupBgSink = () => {
        if (isBgPasteSink && target) {
          target.innerHTML = '';
          try {
            target.blur();
          } catch {
            // ignore
          }
        }
      };

      // Deduplicate against Cmd+V fallback or toolbar Paste already executed within the last 260ms
      if (performance.now() - lastPasteHandledAtRef.current < 260) {
        e.preventDefault();
        cleanupBgSink();
        return;
      }

      // 0a. Fast-path: if the user copied/cut inside ExplainBoards and has NOT switched to another app/window since,
      //     immediately paste the crisp internal vector objects (strokes/shapes/texts/images) at their exact size
      //     instead of falling through to the 2x PNG snapshot written to the OS clipboard for cross-app pasting.
      const hasNativeBridge = Boolean(
        (window as unknown as { webkit?: { messageHandlers?: { explainboardsNative?: { postMessage?: unknown } } } })
          .webkit?.messageHandlers?.explainboardsNative?.postMessage
      );
      const isIosWebWithoutBridge =
        !hasNativeBridge &&
        typeof navigator !== 'undefined' &&
        (/iPad|iPhone|iPod/i.test(navigator.userAgent) ||
          (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1));
      if (!internalClipboardRef.current) {
        try {
          const raw = localStorage.getItem('explainboards_internal_clipboard_v1');
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
              internalClipboardRef.current = parsed;
            }
          }
        } catch {
          // ignore
        }
      }
      if (
        internalClipboardRef.current &&
        (internalClipboardRef.current.wasCut ||
          (!isIosWebWithoutBridge && !hasExternalFocusSinceInternalCopyRef.current))
      ) {
        e.preventDefault();
        lastPasteHandledAtRef.current = performance.now();
        cleanupBgSink();
        if (pasteFromInternalClipboard()) {
          return;
        }
      }

      // 0b. If the native paste event carries ANY external payload (image, file, HTML <img>, URI, or non-marker text),
      //    the system clipboard is newer than our internal copy → mark the internal clipboard as stale so the
      //    toolbar Paste button won't later resurrect an old internal object (iPad Chrome often skips blur/visibility events
      //    when switching tabs, so this is the reliable signal there).
      {
        const cdPeek = e.clipboardData;
        const peekPlain = (cdPeek?.getData('text/plain') || '').trim();
        const ownPngLen = internalClipboardRef.current?.copiedPngByteLength;
        const ownPlain = internalClipboardRef.current?.copiedPlainText;
        let hasExternalPayload = Boolean(
          (cdPeek?.getData('text/uri-list') || '').trim() ||
            /<img[^>]+src=/i.test(cdPeek?.getData('text/html') || '') ||
            (peekPlain &&
              peekPlain !== '__EXPLAINBOARDS_INTERNAL__' &&
              (!ownPlain || peekPlain !== ownPlain))
        );
        if (!hasExternalPayload && cdPeek?.files && cdPeek.files.length > 0) {
          for (let i = 0; i < cdPeek.files.length; i++) {
            const f = cdPeek.files[i];
            if (!(ownPngLen && f.type === 'image/png' && f.size === ownPngLen)) {
              hasExternalPayload = true;
              break;
            }
          }
        }
        if (!hasExternalPayload && cdPeek?.items) {
          for (let i = 0; i < cdPeek.items.length; i++) {
            if (cdPeek.items[i].type.startsWith('image/')) {
              const f = cdPeek.items[i].getAsFile();
              if (!(ownPngLen && cdPeek.items[i].type === 'image/png' && f && f.size === ownPngLen)) {
                hasExternalPayload = true;
                break;
              }
            }
          }
        }
        if (hasExternalPayload) {
          hasExternalFocusSinceInternalCopyRef.current = true;
          if (internalClipboardRef.current?.wasCut) {
            internalClipboardRef.current = { ...internalClipboardRef.current, wasCut: false };
          }
        }
      }

      // 1. Check clipboardData.items for image/* (prefer browser-decodable formats over image/tiff)
      const items = e.clipboardData?.items;
      if (items) {
        const preferredOrder = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml'];
        const imgItems: DataTransferItem[] = [];
        for (let i = 0; i < items.length; i++) {
          if (items[i].type.startsWith('image/')) imgItems.push(items[i]);
        }
        imgItems.sort((a, b) => {
          const ia = preferredOrder.indexOf(a.type);
          const ib = preferredOrder.indexOf(b.type);
          return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
        });
        for (const item of imgItems) {
          const file = item.getAsFile();
          if (file && file.size > 0) {
            e.preventDefault();
            lastPasteHandledAtRef.current = performance.now();
            cleanupBgSink();
            const clip = internalClipboardRef.current;
            if (
              item.type === 'image/png' &&
              clip?.copiedPngByteLength &&
              file.size === clip.copiedPngByteLength &&
              pasteFromInternalClipboard()
            ) {
              return;
            }
            const ownW = item.type === 'image/png' ? clip?.copiedPngWidth : undefined;
            const ownH = item.type === 'image/png' ? clip?.copiedPngHeight : undefined;
            const insertFileAsImage = () => {
              const reader = new FileReader();
              reader.onload = () => {
                if (typeof reader.result === 'string') {
                  insertImageDataUrlOnPage(reader.result);
                }
              };
              reader.readAsDataURL(file);
            };
            if (ownW && ownH) {
              void readPngDimensionsFromBlob(file).then((dims) => {
                if (dims && dims.width === ownW && dims.height === ownH && pasteFromInternalClipboard()) {
                  return;
                }
                insertFileAsImage();
              });
              return;
            }
            insertFileAsImage();
            return;
          }
        }
      }

      // 2. Check clipboardData.files for image files (e.g. Finder / Desktop file copy)
      const files = e.clipboardData?.files;
      if (files && files.length > 0) {
        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          if (file.type.startsWith('image/') && file.size > 0) {
            e.preventDefault();
            lastPasteHandledAtRef.current = performance.now();
            cleanupBgSink();
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result === 'string') {
                insertImageDataUrlOnPage(reader.result);
              }
            };
            reader.readAsDataURL(file);
            return;
          }
        }
      }

      // 3. Check HTML clipboard for <img src="...">
      const htmlData = e.clipboardData?.getData('text/html');
      if (htmlData) {
        const imgSrcMatch = htmlData.match(/<img[^>]+src=["']([^"']+)["']/i);
        const decodedSrc = imgSrcMatch?.[1]?.replace(/&amp;/g, '&');
        if (decodedSrc && /^(?:data:image\/|https?:\/\/|blob:)/i.test(decodedSrc)) {
          e.preventDefault();
          lastPasteHandledAtRef.current = performance.now();
          cleanupBgSink();
          insertImageDataUrlOnPage(decodedSrc);
          return;
        }
      }

      // 3B. Check text/uri-list (commonly populated by iPad Safari/Chrome on Copy Image)
      const uriList = e.clipboardData?.getData('text/uri-list');
      if (uriList) {
        const uriLine = uriList
          .split(/\r?\n/)
          .map((l) => l.trim())
          .find((l) => l && !l.startsWith('#'));
        if (uriLine && /^(?:data:image\/|https?:\/\/|blob:)/i.test(uriLine)) {
          e.preventDefault();
          lastPasteHandledAtRef.current = performance.now();
          cleanupBgSink();
          insertImageDataUrlOnPage(uriLine);
          return;
        }
      }

      // 4. Check plain text from external copy BEFORE internalClipboardRef so external copies from other apps always win!
      //    If plainTxt matches our own internal text copy (`copiedPlainText`), delegate to `pasteFromInternalClipboard()`
      //    so fontFamily (Πένα, Νίκη, Καλλιγραφική, etc.), fontSize, color, bold, and spans are 100% preserved!
      const plainTxt = (e.clipboardData?.getData('text/plain') || '').trim();
      const ownCopiedPlain = internalClipboardRef.current?.copiedPlainText;
      if (
        plainTxt &&
        plainTxt !== '__EXPLAINBOARDS_INTERNAL__' &&
        (!ownCopiedPlain || plainTxt !== ownCopiedPlain)
      ) {
        e.preventDefault();
        lastPasteHandledAtRef.current = performance.now();
        cleanupBgSink();
        if (/^data:image\//i.test(plainTxt) || /^https?:\/\/\S+\.(?:png|jpe?g|webp|gif|svg)(?:\?\S*)?$/i.test(plainTxt)) {
          insertImageDataUrlOnPage(plainTxt);
          return;
        }
        const tapPt = lastLassoEmptyTapPtRef.current;
        const newTxt: TextObject = {
          id: `txt-${Date.now()}`,
          x: tapPt ? Math.max(12, Math.round(tapPt.x - 40)) : 160,
          y: tapPt ? Math.max(12, Math.round(tapPt.y - 16)) : 200,
          text: plainTxt,
          color: strokeColor,
          fontSize: 18,
          layerId: activeLayerId,
        };
        updateActivePage((page) => ({ ...page, texts: [...(page.texts || []), newTxt] }));
        setSelectedTextId(newTxt.id);
        showToast('📥 Επικόλληση κειμένου από το πρόχειρο!');
        return;
      }

      // 4B. If iOS WebKit inserts a pasted <img> directly into the invisible background paste sink DOM, harvest it cleanly
      if (isBgPasteSink && target) {
        window.setTimeout(() => {
          const domImg = target.querySelector('img');
          if (domImg && domImg.src) {
            lastPasteHandledAtRef.current = performance.now();
            const src = domImg.src.replace(/&amp;/g, '&');
            cleanupBgSink();
            insertImageDataUrlOnPage(src);
            return;
          }
          cleanupBgSink();
        }, 25);
        return;
      }

      // 5. Internal ExplainBoards Clipboard
      if (internalClipboardRef.current) {
        e.preventDefault();
        lastPasteHandledAtRef.current = performance.now();
        cleanupBgSink();
        pasteFromInternalClipboard();
        return;
      }
      cleanupBgSink();
    };
    window.addEventListener('paste', onWindowPaste);
    return () => {
      window.removeEventListener('copy', onWindowCopy);
      window.removeEventListener('paste', onWindowPaste);
      window.removeEventListener('blur', onWindowBlur);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  
}


export function runAppEffect_23(fnCtx: Record<string, any> & {
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
}): void | (() => void) {
  const {
    hasHdmiReceiverRef,
    hdmiChannelRef,
    isCleanProjectorMode,
    latestHdmiPayloadRef,
    setActiveNotebookId,
    setActivePageIndex,
    setIsSimulating,
    setNotebooks,
    setSimCircuitSwitchClosed,
    setSimFlowDirection,
    setSimParticleStyle,
    setSimShowDarkWireTrack,
    setSimShowElectrons,
    setSimSpeedMultiplier,
    setViewMode
  } = fnCtx;

    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel('bestnotes_hdmi_live_v1');
    hdmiChannelRef.current = ch;
    if (!isCleanProjectorMode) {
      ch.onmessage = (ev) => {
        const d = ev.data;
        if (d?.type === 'hdmi-ready') {
          hasHdmiReceiverRef.current = true;
          if (latestHdmiPayloadRef.current) {
            ch.postMessage(latestHdmiPayloadRef.current);
          }
        } else if (d?.type === 'hdmi-bye') {
          hasHdmiReceiverRef.current = false;
        }
      };
      // Discover any already-open ?hdmi=1 projector window
      ch.postMessage({ type: 'hdmi-ping' });
    } else {
      ch.onmessage = (ev) => {
        const d = ev.data;
        if (d?.type === 'hdmi-ping') {
          ch.postMessage({ type: 'hdmi-ready' });
          return;
        }
        if (d?.type === 'sync-state') {
          if (d.activeNotebook && d.activeNotebook.id) {
            setNotebooks((prev) => {
              const exists = prev.some((n) => n.id === d.activeNotebook.id);
              return exists
                ? prev.map((n) => (n.id === d.activeNotebook.id ? d.activeNotebook : n))
                : [d.activeNotebook, ...prev];
            });
          }
          if (d.activeNotebookId) setActiveNotebookId(d.activeNotebookId);
          if (typeof d.activePageIndex === 'number') setActivePageIndex(d.activePageIndex);
          if (typeof d.isSimulating === 'boolean') setIsSimulating(d.isSimulating);
          if (typeof d.simCircuitSwitchClosed === 'boolean') {
            setSimCircuitSwitchClosed(d.simCircuitSwitchClosed);
          }
          if (typeof d.simShowElectrons === 'boolean') setSimShowElectrons(d.simShowElectrons);
          if (d.simParticleStyle) setSimParticleStyle(d.simParticleStyle);
          if (d.simFlowDirection) setSimFlowDirection(d.simFlowDirection);
          if (typeof d.simShowDarkWireTrack === 'boolean') {
            setSimShowDarkWireTrack(d.simShowDarkWireTrack);
          }
          if (typeof d.simSpeedMultiplier === 'number') {
            setSimSpeedMultiplier(d.simSpeedMultiplier);
          }
          setViewMode('editor');
        }
      };
      ch.postMessage({ type: 'hdmi-ready' });
    }
    return () => {
      if (isCleanProjectorMode) {
        try {
          ch.postMessage({ type: 'hdmi-bye' });
        } catch {
          // ignore
        }
      }
      hdmiChannelRef.current = null;
      ch.close();
    };
  
}

