import type React from "react";
import { DEFAULT_SHOWCASE_FOLDER_COLOR, DEFAULT_SHOWCASE_FOLDER_ICON, DEFAULT_SHOWCASE_FOLDER_NAME, SHOWCASE_ID_PREFIX, ackNotebookCloudSynced, buildShowcaseCloneFromNotebook, clearNotebookWrittenChunksCache, getMonotonicIsoTimestamp, getNotebookContentScore, getNotebookDirtyVersion, isShowcaseFolderPath, isShowcaseNotebook, markNotebookMetaDirty, saveCustomFoldersToLocalAndIdb, saveNotebookToFirestoreChunked, saveShowcaseMetaToFirestore, saveShowcaseNotebookToFirestoreChunked, saveUserEditedSessionIds, serializeNotebookForFirestore, sessionDeletedNotebookIds, sessionRestoredNotebookIds, softDeleteShowcaseNotebookInFirestore } from "../../services/storage";
import { checkFileCreationAllowed, checkPageAdditionAllowed, checkStorageAllowed } from "../plans";
import { computeTotalNotebooksSizeBytes } from "../../utils/notebookStorageSize";
import { CustomFolderMeta, ImageObject, Notebook, StrokeObject, TextObject } from "../../types/note";
import { loadFirebase } from "../../services/firebaseLazy";
import { normalizeGreekSearchText } from "../../utils/search/greekSmartNotebookSearch";
import { ADMIN_EMAIL, trackAiAction, trackFileCreation } from "../admin";
import { exportNotebookToPdfBlob } from "../../utils/lazyPdfAndDrive";
import type { SavedLibraryItem } from "../../components/panels/ShapeLibraryPanel";
import { instantiateSavedSnippetAtPoint } from "../snippets/customSnippetsEngine";
import type { NotePage } from "../../types/note";
import { getActiveCanvasLocale } from "../../i18n/canvasLocale";
import { sanitizePersistedFolderPath } from "../../utils/notebookRepairAndFolders";

export interface createCheckFileAndStorageOrOpenModalCtx {
  notebooks: Notebook[];
  openNotebookIds: string[];
  [key: string]: any;
}

export function createCheckFileAndStorageOrOpenModal(fnCtx: createCheckFileAndStorageOrOpenModalCtx) {
  const {
    activePlan,
    currentUser,
    notebooks,
    openNotebookIds,
    setUpgradeModalContext
  } = fnCtx;

  const checkFileAndStorageOrOpenModal = (additionalFiles = 1, additionalBytes = 0): boolean => {
      // Admin account has unlimited files & storage across all devices
      if ((currentUser?.email || '').trim().toLowerCase() === ADMIN_EMAIL.toLowerCase()) {
        return true;
      }
      const personalNotebooks = notebooks.filter((n) => !isShowcaseNotebook(n));
      const nonEmptyNotebooksCount = personalNotebooks.filter(
        (n) => !(n.id === 'nb-blank-1' && getNotebookContentScore(n) === 0)
      ).length;
      const personalOpenCount = openNotebookIds.filter(
        (id) => !id.startsWith(SHOWCASE_ID_PREFIX)
      ).length;
      const effectiveFilesCount = currentUser
        ? nonEmptyNotebooksCount
        : Math.max(personalOpenCount, nonEmptyNotebooksCount);
      const fileCheck = checkFileCreationAllowed({
        isAuthenticated: Boolean(currentUser),
        plan: activePlan,
        currentFilesCount: effectiveFilesCount,
        additionalFiles,
      });
      if (!fileCheck.allowed) {
        setUpgradeModalContext({
          reason: fileCheck.reason || 'files',
          currentValue: fileCheck.currentValue,
          limitValue: fileCheck.limitValue,
        });
        return false;
      }
      const totalBytes = computeTotalNotebooksSizeBytes(personalNotebooks);
      const storageCheck = checkStorageAllowed({
        isAuthenticated: Boolean(currentUser),
        plan: activePlan,
        currentTotalBytes: totalBytes,
        additionalBytes,
      });
      if (!storageCheck.allowed) {
        setUpgradeModalContext({
          reason: storageCheck.reason || 'storage',
          currentValue: storageCheck.currentValue,
          limitValue: storageCheck.limitValue,
        });
        return false;
      }
      return true;
    };

  return checkFileAndStorageOrOpenModal;
}

export interface createCheckPageLimitOrOpenModalCtx {
  notebooks: Notebook[];
  [key: string]: any;
}

export function createCheckPageLimitOrOpenModal(fnCtx: createCheckPageLimitOrOpenModalCtx) {
  const {
    activePlan,
    currentUser,
    notebooks,
    setUpgradeModalContext
  } = fnCtx;

  const checkPageLimitOrOpenModal = (targetNb: Notebook, additionalPages = 1, additionalBytes = 0): boolean => {
      // Admin account has unlimited pages & storage
      if ((currentUser?.email || '').trim().toLowerCase() === ADMIN_EMAIL.toLowerCase()) {
        return true;
      }
      // Public showcase demo notebooks are never blocked by Guest / FREE / PLUS page or storage limits
      if (isShowcaseNotebook(targetNb)) {
        return true;
      }
      const isNativeNotebook = targetNb.sourceFormat !== '.pdf';
      const pageCheck = checkPageAdditionAllowed({
        isAuthenticated: Boolean(currentUser),
        plan: activePlan,
        currentPagesCount: targetNb.pages.length,
        isNativeNotebook,
        additionalPages,
      });
      if (!pageCheck.allowed) {
        setUpgradeModalContext({
          reason: pageCheck.reason || 'pages',
          currentValue: pageCheck.currentValue,
          limitValue: pageCheck.limitValue,
        });
        return false;
      }
      if (additionalBytes > 0) {
        const totalBytes = computeTotalNotebooksSizeBytes(
          notebooks.filter((n) => !isShowcaseNotebook(n))
        );
        const storageCheck = checkStorageAllowed({
          isAuthenticated: Boolean(currentUser),
          plan: activePlan,
          currentTotalBytes: totalBytes,
          additionalBytes,
        });
        if (!storageCheck.allowed) {
          setUpgradeModalContext({
            reason: storageCheck.reason || 'storage',
            currentValue: storageCheck.currentValue,
            limitValue: storageCheck.limitValue,
          });
          return false;
        }
      }
      return true;
    };

  return checkPageLimitOrOpenModal;
}

export interface createPushDriveSyncMetaToCloudCtx {

  [key: string]: any;
}

export function createPushDriveSyncMetaToCloud(fnCtx: createPushDriveSyncMetaToCloudCtx) {
  const {
    currentUser,
    driveSyncMetaPushTimerRef,
    driveSyncedFolderTimesRef,
    driveSyncedFoldersRef,
    driveSyncedRecordsRef,
    lastPushedDriveSyncJsonRef,
    remoteDriveSyncMetaUpdatedAtRef
  } = fnCtx;

  const pushDriveSyncMetaToCloud = (immediate = false) => {
      const uid = currentUser?.uid;
      if (!uid) return;
      const execPush = () => {
        const recs = driveSyncedRecordsRef.current;
        const folds = driveSyncedFoldersRef.current;
        const fTimes = driveSyncedFolderTimesRef.current;
        let maxSyncMs = 0;
        for (const rec of Object.values(recs)) {
          if (rec && typeof (rec as any).syncedAtMs === 'number' && (rec as any).syncedAtMs > maxSyncMs) {
            maxSyncMs = (rec as any).syncedAtMs;
          }
        }
        const devId = (() => {
          try {
            return localStorage.getItem('bestnotes_device_id_v1') || 'web';
          } catch {
            return 'web';
          }
        })();
        const payloadObj = {
          records: recs,
          folders: folds,
          folderTimes: fTimes,
          lastSyncedAtMs: maxSyncMs,
          updatedByDeviceId: devId,
        };
        const latestJson = JSON.stringify(payloadObj);
        if (latestJson.length >= 900000 || latestJson === lastPushedDriveSyncJsonRef.current) {
          return;
        }
        const prevRemoteMs = Date.parse(
          remoteDriveSyncMetaUpdatedAtRef.current || '1970-01-01T00:00:00.000Z'
        );
        const nextMs = Math.max(Date.now(), (Number.isFinite(prevRemoteMs) ? prevRemoteMs : 0) + 1);
        const nextIso = new Date(nextMs).toISOString();
        remoteDriveSyncMetaUpdatedAtRef.current = nextIso;
        lastPushedDriveSyncJsonRef.current = latestJson;
        void loadFirebase()
          .then(({ db, doc, setDoc }) =>
            setDoc(
              doc(db, 'users', uid, 'notebooks', 'drive_sync_meta_v1'),
              {
                id: 'drive_sync_meta_v1',
                title: '__DRIVE_SYNC_META__',
                updatedAt: nextIso,
                dataJson: latestJson,
                deleted: false,
                deviceId: devId,
              },
              { merge: true }
            )
          )
          .catch(() => {});
      };

      if (driveSyncMetaPushTimerRef.current !== null) {
        window.clearTimeout(driveSyncMetaPushTimerRef.current);
        driveSyncMetaPushTimerRef.current = null;
      }
      if (immediate) {
        execPush();
      } else {
        driveSyncMetaPushTimerRef.current = window.setTimeout(() => {
          driveSyncMetaPushTimerRef.current = null;
          execPush();
        }, 400);
      }
    };

  return pushDriveSyncMetaToCloud;
}

export interface createMarkFolderDriveSyncedCtx {

  [key: string]: any;
}

export function createMarkFolderDriveSynced(fnCtx: createMarkFolderDriveSyncedCtx) {
  const {
    driveBasePath,
    driveSyncedFolderTimesRef,
    driveSyncedFoldersRef,
    pushDriveSyncMetaToCloud,
    setDriveSyncedFolders
  } = fnCtx;

  const markFolderDriveSynced = (rawFolderPath: string, basePathOverride?: string) => {
      const normF = (rawFolderPath || '')
        .split('/')
        .map((s) => s.trim())
        .filter(Boolean)
        .join('/');
      if (!normF) return;
      const effBase = (basePathOverride ?? driveBasePath).trim();
      const parts = normF.split('/');
      const nextFolders = { ...driveSyncedFoldersRef.current };
      const nextFolderTimes = { ...driveSyncedFolderTimesRef.current };
      const nowMs = Date.now();
      let acc = '';
      let changed = false;
      for (const seg of parts) {
        acc = acc ? `${acc}/${seg}` : seg;
        if (nextFolders[acc] !== effBase) {
          nextFolders[acc] = effBase;
          nextFolderTimes[acc] = nowMs;
          changed = true;
        }
      }
      if (!changed) return;
      driveSyncedFoldersRef.current = nextFolders;
      driveSyncedFolderTimesRef.current = nextFolderTimes;
      setDriveSyncedFolders(nextFolders);
      try {
        localStorage.setItem('bestnotes_drive_synced_folders_v1', JSON.stringify(nextFolders));
        localStorage.setItem(
          'bestnotes_drive_synced_folders_ts_v1',
          JSON.stringify(nextFolderTimes)
        );
      } catch {
        // ignore
      }
      pushDriveSyncMetaToCloud(false);
    };

  return markFolderDriveSynced;
}

export interface createBuildCurrentSessionSnapshotCtx {
  openNotebookIds: string[];
  [key: string]: any;
}

export function createBuildCurrentSessionSnapshot(fnCtx: createBuildCurrentSessionSnapshotCtx) {
  const {
    activeLayerId,
    activeLibraryFolder,
    activeNotebookId,
    activePageIndex,
    activeTool,
    activeWidthSlotIdx,
    arrowEnd,
    doubleTapEmptyEraserEnabled,
    eraserSize,
    eraserSubType,
    fillColor,
    fillGradient,
    fillStyle,
    fillTransparency,
    heatStopwatchPos,
    heatStopwatchWidth,
    holdToSnapEnabled,
    isSimulating,
    isSpringPaused,
    isSpringSimulating,
    lassoMode,
    libraryGradeFilter,
    librarySubjectFilter,
    libraryTab,
    lineStyle,
    openNotebookIds,
    panRef,
    penSubType,
    pencilOnlyMode,
    pendulumStopwatchPos,
    pendulumStopwatchWidth,
    scribbleToEraseEnabled,
    shapePreset,
    showHeatStopwatch,
    showLayersPanel,
    showPendulumStopwatch,
    showShapeLibraryPanel,
    showSimulationPanel,
    showToolSubBar,
    simActiveCategory,
    simCircuitSwitchClosed,
    simFlowDirection,
    simPanelPos,
    simParticleStyle,
    simShowDarkWireTrack,
    simShowElectrons,
    simSpeedMultiplier,
    springSimElapsedRef,
    stickerCategoryFilter,
    stickerColorStyleFilter,
    strokeColor,
    strokeWidth,
    textAlign,
    textBold,
    textFontFamily,
    textFontSize,
    textShadow,
    viewMode,
    waveGuideColor,
    widthSlots,
    zoomRef
  } = fnCtx;

  const buildCurrentSessionSnapshot = () => ({
      viewMode,
      activeLibraryFolder,
      openNotebookIds,
      activeNotebookId,
      activePageIndex,
      zoom: zoomRef.current,
      panY: panRef.current.y,
      activeTool,
      lassoMode,
      penSubType,
      eraserSubType,
      eraserSize,
      shapePreset,
      waveGuideColor,
      strokeColor,
      fillColor,
      fillStyle,
      fillTransparency,
      fillGradient,
      strokeWidth,
      widthSlots,
      activeWidthSlotIdx,
      lineStyle,
      arrowEnd,
      scribbleToEraseEnabled,
      doubleTapEmptyEraserEnabled,
      holdToSnapEnabled,
      pencilOnlyMode,
      showToolSubBar,
      textFontSize,
      textBold,
      textShadow,
      textFontFamily,
      textAlign,
      activeLayerId,
      showLayersPanel,
      showSimulationPanel,
      simActiveCategory,
      simPanelPos,
      showPendulumStopwatch,
      pendulumStopwatchPos,
      pendulumStopwatchWidth,
      showHeatStopwatch,
      heatStopwatchPos,
      heatStopwatchWidth,
      isSimulating,
      isSpringSimulating,
      isSpringPaused,
      springSimElapsed: springSimElapsedRef.current,
      simCircuitSwitchClosed,
      simShowElectrons,
      simParticleStyle,
      simFlowDirection,
      simShowDarkWireTrack,
      simSpeedMultiplier,
      showShapeLibraryPanel,
      libraryTab,
      librarySubjectFilter,
      libraryGradeFilter,
      stickerCategoryFilter,
      stickerColorStyleFilter,
    });

  return buildCurrentSessionSnapshot;
}

export interface createNavigateAppHistoryCtx {
  notebooksRef: React.MutableRefObject<Notebook[]>;
  [key: string]: any;
}

export function createNavigateAppHistory(fnCtx: createNavigateAppHistoryCtx) {
  const {
    activeLibraryFolder,
    activeNotebookId,
    applyNavHistoryEntry,
    lastNavSwipeTriggeredAtRef,
    navHistoryIndexRef,
    navHistoryStackRef,
    notebooksRef,
    viewMode
  } = fnCtx;

  const navigateAppHistory = (direction: 'back' | 'forward', fromPopState = false): boolean => {
      const now = performance.now();
      if (!fromPopState && now - lastNavSwipeTriggeredAtRef.current < 480) {
        return false;
      }
      const stack = navHistoryStackRef.current;
      const curIdx = navHistoryIndexRef.current;

      if (direction === 'back') {
        if (curIdx > 0) {
          lastNavSwipeTriggeredAtRef.current = now;
          const nextIdx = curIdx - 1;
          navHistoryIndexRef.current = nextIdx;
          const target = stack[nextIdx];
          applyNavHistoryEntry(target, 'back');
          if (!fromPopState) {
            try {
              window.history.replaceState({ bestNotesNavIdx: nextIdx }, '');
            } catch {
              // ignore
            }
          }
          return true;
        }
        // Smart hierarchical fallback at index 0 (e.g. right after opening the app inside a note or subfolder):
        // Step back to the note's folder in Library, or from a subfolder up to its parent folder / Library root,
        // while keeping the current location at index 1 so a Forward swipe brings you right back!
        const current = stack[0] || {
          viewMode,
          activeLibraryFolder,
          activeNotebookId,
        };
        if (current.viewMode === 'editor') {
          lastNavSwipeTriggeredAtRef.current = now;
          const nb = notebooksRef.current.find((n) => n.id === current.activeNotebookId);
          const fallbackFolder =
            current.activeLibraryFolder ?? (nb?.folder?.trim() ? nb.folder.trim() : null);
          const parentEntry = {
            viewMode: 'library' as const,
            activeLibraryFolder: fallbackFolder,
            activeNotebookId: current.activeNotebookId,
          };
          navHistoryStackRef.current = [parentEntry, ...stack];
          navHistoryIndexRef.current = 0;
          applyNavHistoryEntry(parentEntry, 'back');
          return true;
        }
        if (current.viewMode === 'library' && current.activeLibraryFolder) {
          lastNavSwipeTriggeredAtRef.current = now;
          const parts = current.activeLibraryFolder
            .split('/')
            .map((s: any) => s.trim())
            .filter(Boolean);
          const parentFolder = parts.length > 1 ? parts.slice(0, -1).join('/') : null;
          const parentEntry = {
            viewMode: 'library' as const,
            activeLibraryFolder: parentFolder,
            activeNotebookId: current.activeNotebookId,
          };
          navHistoryStackRef.current = [parentEntry, ...stack];
          navHistoryIndexRef.current = 0;
          applyNavHistoryEntry(parentEntry, 'back');
          return true;
        }
        return false;
      } else {
        if (curIdx < stack.length - 1) {
          lastNavSwipeTriggeredAtRef.current = now;
          const nextIdx = curIdx + 1;
          navHistoryIndexRef.current = nextIdx;
          const target = stack[nextIdx];
          applyNavHistoryEntry(target, 'forward');
          if (!fromPopState) {
            try {
              window.history.replaceState({ bestNotesNavIdx: nextIdx }, '');
            } catch {
              // ignore
            }
          }
          return true;
        }
        return false;
      }
    };

  return navigateAppHistory;
}

export interface createPushNotebookToCloudTrackedCtx {
  notebooksRef: React.MutableRefObject<Notebook[]>;
  [key: string]: any;
}

export function createPushNotebookToCloudTracked(fnCtx: createPushNotebookToCloudTrackedCtx) {
  const {
    deviceIdRef,
    failedSyncRetryTimersRef,
    hasCompletedInitialCloudLoadRef,
    inFlightSavesMapRef,
    isAdminUserRef,
    lastSeenRemoteJsonMapRef,
    lastSyncedJsonMapRef,
    notebooksRef,
    publicShowcaseMetaRef,
    remoteDeletedIdsRef,
    remoteUpdatedAtMapRef,
    setIsDirty,
    setSyncStatus,
    showcaseFolderNameRef,
    showcaseMasterNotebooksRef,
    userEditedInSessionRef
  } = fnCtx;

  const pushNotebookToCloudTracked = (uid: string, nb: Notebook, explicitJson?: string, retryAttempt = 0) => {
    try {
      const isShowcase = isShowcaseNotebook(nb);
      if (isShowcase && !isAdminUserRef.current) {
        // Non-admin edits to public showcase notebooks are strictly ephemeral in-memory only
        return;
      }
      if (isShowcase && ((nb as any).__localizedShowcaseLocale || getActiveCanvasLocale() !== 'el')) {
        // Never overwrite canonical Greek public_showcase_notebooks in Firestore with a localized projection!
        return;
      }
      if (sessionDeletedNotebookIds.has(nb.id)) {
        return;
      }
      if (!isShowcase && remoteDeletedIdsRef.current.has(nb.id) && !sessionRestoredNotebookIds.has(nb.id)) {
        return;
      }
      const remoteTime = remoteUpdatedAtMapRef.current.get(nb.id) || '';
      let nbToSave = nb;
      let effectiveExplicitJson = explicitJson;
      if (remoteTime && (nb.updatedAt || '') < remoteTime) {
        if (sessionRestoredNotebookIds.has(nb.id)) {
          // Explicit Recycle Bin restore: bump updatedAt strictly above remote tombstone
          const bumpedIso = getMonotonicIsoTimestamp(nb.updatedAt, remoteTime);
          nbToSave = { ...nb, updatedAt: bumpedIso };
          effectiveExplicitJson = undefined;
        } else {
          // NEVER allow a stale local version (older updatedAt than Cloud) to overwrite a newer Cloud version!
          console.warn(
            `[CloudSync] Blocked stale push of ${nb.id} (local ${nb.updatedAt} < remote ${remoteTime})`
          );
          userEditedInSessionRef.current.delete(nb.id);
          saveUserEditedSessionIds(userEditedInSessionRef.current);
          return;
        }
      }
      const existingRetryTimer = failedSyncRetryTimersRef.current.get(nbToSave.id);
      if (existingRetryTimer !== undefined) {
        window.clearTimeout(existingRetryTimer);
        failedSyncRetryTimersRef.current.delete(nbToSave.id);
      }
      const dirtyVerBeforeSave = getNotebookDirtyVersion(nbToSave.id);
      const dataJson = effectiveExplicitJson ?? serializeNotebookForFirestore(nbToSave);
      lastSyncedJsonMapRef.current.set(nbToSave.id, dataJson);
      inFlightSavesMapRef.current.set(nbToSave.id, (inFlightSavesMapRef.current.get(nbToSave.id) || 0) + 1);
      setSyncStatus('syncing');
      // Always verify against live Firestore server unless we just received a live snapshot in this session
      // AND this is not a wake-up/recovery push. Even then, if server has a newer updatedAt, server wins!
      const saveOpts = { skipServerPreRead: false };
      const savePromise = isShowcase
        ? saveShowcaseNotebookToFirestoreChunked(nbToSave, dataJson, deviceIdRef.current, saveOpts)
        : saveNotebookToFirestoreChunked(uid, nbToSave, dataJson, deviceIdRef.current, saveOpts);
      savePromise
        .then((didWrite) => {
          if (didWrite) {
            ackNotebookCloudSynced(nbToSave.id, dirtyVerBeforeSave);
            if (isShowcase) {
              showcaseMasterNotebooksRef.current.set(nbToSave.id, structuredClone(nbToSave));
              // Bump public_showcase_meta/config.updatedAt monotonically so non-admin IndexedDB caches always refresh
              const curMeta = publicShowcaseMetaRef.current;
              void saveShowcaseMetaToFirestore({
                folderName: curMeta?.folderName || showcaseFolderNameRef.current || DEFAULT_SHOWCASE_FOLDER_NAME,
                folderColor: curMeta?.folderColor || DEFAULT_SHOWCASE_FOLDER_COLOR,
                folderIcon: curMeta?.folderIcon || DEFAULT_SHOWCASE_FOLDER_ICON,
                seeded: curMeta?.seeded ?? true,
                seededAt: curMeta?.seededAt,
                updatedAt: getMonotonicIsoTimestamp(nbToSave.updatedAt, curMeta?.updatedAt),
                deviceId: deviceIdRef.current,
              }).catch(() => {});
            }
            lastSeenRemoteJsonMapRef.current.set(nbToSave.id, dataJson);
            if (nbToSave.updatedAt) {
              const curRem = remoteUpdatedAtMapRef.current.get(nbToSave.id) || '';
              if (!curRem || nbToSave.updatedAt >= curRem) {
                remoteUpdatedAtMapRef.current.set(nbToSave.id, nbToSave.updatedAt);
              }
            }
          } else {
            // Only clear if no newer write replaced this dataJson in the meantime
            if (lastSyncedJsonMapRef.current.get(nbToSave.id) === dataJson) {
              lastSyncedJsonMapRef.current.delete(nbToSave.id);
            }
          }
        })
        .catch((err) => {
          console.error('Firestore notebook sync error:', err);
          // CRITICAL: Roll back optimistic synced state & chunk diff cache so failed writes are NEVER silently dropped
          if (lastSyncedJsonMapRef.current.get(nb.id) === dataJson) {
            lastSyncedJsonMapRef.current.delete(nb.id);
          }
          clearNotebookWrittenChunksCache(uid, nb.id);
          markNotebookMetaDirty(nb.id);
          setIsDirty(true);
          setSyncStatus('dirty');
          if (retryAttempt < 3 && typeof navigator !== 'undefined' && navigator.onLine !== false) {
            const delayMs = 4000 * (retryAttempt + 1);
            const t = window.setTimeout(() => {
              failedSyncRetryTimersRef.current.delete(nb.id);
              const latestNb = notebooksRef.current.find((n) => n.id === nb.id);
              if (latestNb && !sessionDeletedNotebookIds.has(nb.id)) {
                pushNotebookToCloudTracked(uid, latestNb, undefined, retryAttempt + 1);
              }
            }, delayMs);
            failedSyncRetryTimersRef.current.set(nb.id, t);
          }
        })
        .finally(() => {
          const count = inFlightSavesMapRef.current.get(nb.id) || 1;
          if (count <= 1) {
            inFlightSavesMapRef.current.delete(nb.id);
          } else {
            inFlightSavesMapRef.current.set(nb.id, count - 1);
          }
          if (inFlightSavesMapRef.current.size === 0) {
            // Confirm 'synced' ONLY when all edited notebooks match lastSyncedJsonMapRef
            let stillUnsynced = false;
            for (const curNb of notebooksRef.current) {
              if (isShowcaseNotebook(curNb) && !isAdminUserRef.current) continue;
              if (!userEditedInSessionRef.current.has(curNb.id)) continue;
              try {
                const curJson = serializeNotebookForFirestore(curNb);
                if (lastSyncedJsonMapRef.current.get(curNb.id) !== curJson) {
                  stillUnsynced = true;
                  break;
                }
              } catch {
                // ignore
              }
            }
            if (!stillUnsynced) {
              setIsDirty(false);
              setSyncStatus('synced');
            } else {
              setIsDirty(true);
              setSyncStatus('dirty');
            }
          }
        });
    } catch {
      // ignore
    }
  };

  return pushNotebookToCloudTracked;
}

export interface createCommitUserFoldersChangeCtx {

  [key: string]: any;
}

export function createCommitUserFoldersChange(fnCtx: createCommitUserFoldersChangeCtx) {
  const {
    currentUser,
    customFoldersRef,
    deviceIdRef,
    initialAuthUid,
    lastSyncedMetaRef,
    setCustomFolders,
    userEditedFoldersInSessionRef
  } = fnCtx;

  const commitUserFoldersChange = (nextFolders: CustomFolderMeta[]) => {
      const nowIso = new Date().toISOString();
      userEditedFoldersInSessionRef.current = true;
      customFoldersRef.current = nextFolders;
      setCustomFolders(nextFolders);
      const foldersStr = JSON.stringify(nextFolders);
      const uid = currentUser?.uid || initialAuthUid;
      if (uid) {
        saveCustomFoldersToLocalAndIdb(uid, nextFolders, nowIso);
      }
      if (currentUser && foldersStr.length < 900000) {
        lastSyncedMetaRef.current.folders = foldersStr;
        const targetUid = currentUser.uid;
        void loadFirebase().then(({ db, doc, setDoc }) => {
          void setDoc(
            doc(db, 'users', targetUid, 'notebooks', 'folders_meta_v1'),
            {
              id: 'folders_meta_v1',
              title: '__FOLDERS_META__',
              updatedAt: nowIso,
              dataJson: foldersStr,
              deleted: false,
              deviceId: deviceIdRef.current,
            },
            { merge: true }
          ).catch(() => {});
          void setDoc(
            doc(db, 'users', targetUid),
            {
              customFoldersJson: foldersStr,
              foldersUpdatedAt: nowIso,
              updatedAt: nowIso,
              deviceId: deviceIdRef.current,
            },
            { merge: true }
          ).catch(() => {});
        });
      }
    };

  return commitUserFoldersChange;
}

export interface createAddTagsToNotebookCtx {
  notebooksRef: React.MutableRefObject<Notebook[]>;
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
  [key: string]: any;
}

export function createAddTagsToNotebook(fnCtx: createAddTagsToNotebookCtx) {
  const {
    currentUser,
    isAdminUserRef,
    notebooksRef,
    pushNotebookToCloudTracked,
    remoteUpdatedAtMapRef,
    setIsDirty,
    setNotebooks,
    setSyncStatus,
    showToast,
    userEditedInSessionRef
  } = fnCtx;

  const addTagsToNotebook = (nbId: string, rawTagsInput: string) => {
      const cleanedInput = rawTagsInput.trim();
      if (!cleanedInput) return;
      const newTags = (cleanedInput.includes(',') || cleanedInput.includes('#')
        ? cleanedInput.split(/[,;#]+/)
        : cleanedInput.split(/[\s,;#]+/)
      )
        .map((t) => t.replace(/^#+/, '').trim())
        .filter((t) => t.length >= 2);
      if (newTags.length === 0) return;

      const existingNb = notebooksRef.current.find((nb) => nb.id === nbId);
      if (!existingNb) return;
      if (isShowcaseNotebook(existingNb) && !isAdminUserRef.current) {
        showToast('🔒 Οι ετικέτες των demo σημειώσεων δεν αποθηκεύονται — κάνε «Αντίγραφο» πρώτα.');
        return;
      }
      const existing = existingNb.tags || [];
      const existingNorm = new Set(existing.map((e) => normalizeGreekSearchText(e)));
      const merged = [...existing];
      let addedCount = 0;
      for (const nt of newTags) {
        const norm = normalizeGreekSearchText(nt);
        if (norm && !existingNorm.has(norm)) {
          existingNorm.add(norm);
          merged.push(nt);
          addedCount++;
        }
      }
      if (addedCount === 0) return;
      const nowIso = getMonotonicIsoTimestamp(
        existingNb.updatedAt,
        remoteUpdatedAtMapRef.current.get(nbId)
      );
      const updatedNb: Notebook = { ...existingNb, tags: merged, updatedAt: nowIso };
      userEditedInSessionRef.current.add(nbId);
      saveUserEditedSessionIds(userEditedInSessionRef.current);
      setNotebooks((prev) => prev.map((nb) => (nb.id === nbId ? updatedNb : nb)));
      if (currentUser) {
        pushNotebookToCloudTracked(currentUser.uid, updatedNb);
      }
      setIsDirty(true);
      setSyncStatus('dirty');
      showToast(`🏷️ Προστέθηκαν ${addedCount} tag(s) στη σημείωση!`);
    };

  return addTagsToNotebook;
}

export interface createTriggerSmartAutoTagsForNotebookCtx {
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
  [key: string]: any;
}

export function createTriggerSmartAutoTagsForNotebook(fnCtx: createTriggerSmartAutoTagsForNotebookCtx) {
  const {
    activePlan,
    canUseAutoTags,
    currentUser,
    isAdminUserRef,
    setIsAutoTaggingNbId,
    setIsDirty,
    setNotebooks,
    setSyncStatus,
    setUpgradeModalContext,
    showToast,
    userEditedInSessionRef
  } = fnCtx;

  const triggerSmartAutoTagsForNotebook = async (targetNb: Notebook, extraImageDataUrls: string[] = [], silent = false) => {
      if (isShowcaseNotebook(targetNb) && !isAdminUserRef.current) {
        if (!silent) {
          showToast('🔒 Οι ετικέτες των demo σημειώσεων δεν αποθηκεύονται — κάνε «Αντίγραφο» πρώτα.');
        }
        return;
      }
      // Auto-Tags (#tags) is ULTRA-only: silent background triggers skip quietly; manual click opens Liquid Upgrade Modal
      if (!canUseAutoTags) {
        if (!silent) {
          setUpgradeModalContext({
            reason: 'auto_tags',
            featureLabel: '✨ Auto-Tags',
            currentValue: activePlan?.name || 'Επισκέπτης',
            limitValue: 'Μόνο ULTRA',
          });
        }
        return;
      }
      // Do not spend AI resources automatically extracting tags for PDFs, standalone images, or documents with > 3 pages
      if (
        silent &&
        ((targetNb.pages?.length || 0) > 3 ||
          targetNb.sourceFormat === '.pdf' ||
          targetNb.sourceFormat === '.image' ||
          (targetNb.nativeFileSizeBytes || 0) > 3 * 1024 * 1024)
      ) {
        return;
      }
      const genericShapeTagNorms = new Set([
        'σχημα',
        'γωνια',
        'γραμμη',
        'σχεδιο',
        'σημειωση',
        'πολυγωνο',
      ]);
      const collectedUrls: string[] = [...extraImageDataUrls];
      const { generateSmartGreekTagsFromImages, renderPageStrokesToSnapshotDataUrl } =
        await import('../../utils/geometryAndAlgorithms');
      for (const p of targetNb.pages || []) {
        if (p.strokes && p.strokes.length > 0) {
          // 1) Prioritize a tight close-up snapshot of FREEHAND handwritten strokes (!s.isShape)
          // so handwritten words like "Αγωγός - Φορτίο" are crystal-clear even without OCR!
          const freehandStrokes = p.strokes.filter(
            (s) => !s.isShape && s.points && s.points.length >= 2
          );
          if (freehandStrokes.length > 0) {
            const freehandSnap = renderPageStrokesToSnapshotDataUrl(freehandStrokes);
            if (freehandSnap) {
              collectedUrls.push(freehandSnap);
            }
          }
          // 2) Full page strokes snapshot if shapes are also present
          if (freehandStrokes.length < p.strokes.length) {
            const strokeSnap = renderPageStrokesToSnapshotDataUrl(p.strokes);
            if (strokeSnap) {
              collectedUrls.push(strokeSnap);
            }
          }
        }
        if (p.backgroundDataUrl && p.backgroundDataUrl.startsWith('data:image/')) {
          collectedUrls.push(p.backgroundDataUrl);
        }
        for (const im of p.images || []) {
          if (im.dataUrl && im.dataUrl.startsWith('data:image/')) {
            collectedUrls.push(im.dataUrl);
          }
        }
      }
      const uniqueUrls = Array.from(new Set(collectedUrls)).slice(0, 4);
      const pageTexts = (targetNb.pages || []).flatMap((p) =>
        (p.texts || []).map((t) => t.text).filter(Boolean)
      );

      if (uniqueUrls.length === 0 && pageTexts.length === 0) {
        if (!silent) {
          showToast('ℹ️ Η σημείωση δεν περιέχει χειρόγραφα, εικόνες ή κείμενο για εξαγωγή tags!');
        }
        return;
      }

      setIsAutoTaggingNbId(targetNb.id);
      if (!silent) {
        showToast('✨ Ανάλυση χειρόγραφων, εικόνων & κειμένου για αυτόματη εξαγωγή 4 βασικών #tags...');
      }
      try {
        trackAiAction('text', currentUser);
        const aiTags = await generateSmartGreekTagsFromImages(
          targetNb.title,
          uniqueUrls,
          pageTexts
        );
        if (aiTags.length === 0) {
          if (!silent) {
            showToast('ℹ️ Δεν εντοπίστηκαν επιπλέον λέξεις-κλειδιά στη σημείωση.');
          }
          return;
        }

        const hasNonGenericAiTag = aiTags.some(
          (nt) => !genericShapeTagNorms.has(normalizeGreekSearchText(nt))
        );

        const addedList: string[] = [];
        setNotebooks((prev) =>
          prev.map((nb) => {
            if (nb.id !== targetNb.id) return nb;
            const rawExisting = nb.tags || [];
            // If Gemini found real handwritten/subject tags (e.g. "αγωγός", "φορτίο"),
            // drop any earlier generic geometric placeholder tags ("γωνία", "σχήμα")!
            const existing = hasNonGenericAiTag
              ? rawExisting.filter(
                  (e) => !genericShapeTagNorms.has(normalizeGreekSearchText(e))
                )
              : rawExisting;
            const existingNorm = new Set(existing.map((e) => normalizeGreekSearchText(e)));
            const merged = [...existing];
            for (const nt of aiTags) {
              const norm = normalizeGreekSearchText(nt);
              if (hasNonGenericAiTag && genericShapeTagNorms.has(norm)) continue;
              if (norm && !existingNorm.has(norm) && merged.length < 6) {
                existingNorm.add(norm);
                merged.push(nt);
                addedList.push(nt);
              }
            }
            if (
              merged.length === rawExisting.length &&
              merged.every((m, idx) => m === rawExisting[idx])
            ) {
              return nb;
            }
            if (!silent) {
              userEditedInSessionRef.current.add(targetNb.id);
            }
            return {
              ...nb,
              tags: merged,
              updatedAt: silent ? nb.updatedAt : new Date().toISOString(),
            };
          })
        );

        if (addedList.length > 0) {
          if (!silent) {
            setIsDirty(true);
            setSyncStatus('dirty');
          }
          showToast(`🏷️ Auto-Tags: ${addedList.join(', ')}`);
        } else if (!silent) {
          showToast(`✅ Τα βασικά tags υπάρχουν ήδη (${aiTags.join(', ')})!`);
        }
      } finally {
        setIsAutoTaggingNbId((prev: any) => (prev === targetNb.id ? null : prev));
      }
    };

  return triggerSmartAutoTagsForNotebook;
}

export interface createChangeNotebookFolderCtx {
  notebooksRef: React.MutableRefObject<Notebook[]>;
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
  setOpenNotebookIds: React.Dispatch<React.SetStateAction<string[]>>;
  [key: string]: any;
}

export function createChangeNotebookFolder(fnCtx: createChangeNotebookFolderCtx) {
  const {
    activeNotebookId,
    currentUser,
    deviceIdRef,
    isAdminUserRef,
    notebooksRef,
    publicShowcaseMetaRef,
    pushNotebookToCloudTracked,
    remoteUpdatedAtMapRef,
    setActiveNotebookId,
    setFolderPickerNbId,
    setIsDirty,
    setNotebooks,
    setOpenNotebookIds,
    setSyncStatus,
    showToast,
    showcaseFolderNameRef,
    showcaseMasterNotebooksRef,
    userEditedInSessionRef
  } = fnCtx;

  const changeNotebookFolder = (nbId: string, nextFolder: string) => {
      const cleanFolder = nextFolder.trim();
      const existingNb = notebooksRef.current.find((nb) => nb.id === nbId);
      if (!existingNb) {
        setFolderPickerNbId(null);
        return;
      }
      const liveShowcaseRoot = showcaseFolderNameRef.current;
      const isTargetShowcase = isShowcaseFolderPath(cleanFolder, liveShowcaseRoot);
      const isSourceShowcase = isShowcaseNotebook(existingNb);

      if (!isAdminUserRef.current && (isSourceShowcase || isTargetShowcase)) {
        setFolderPickerNbId(null);
        showToast(
          '🔒 Δεν επιτρέπεται μετακίνηση μέσα ή έξω από τον φάκελο Demo — κάνε «Αντίγραφο» για δική σου έκδοση.'
        );
        return;
      }

      const nowIso = getMonotonicIsoTimestamp(
        existingNb.updatedAt,
        remoteUpdatedAtMapRef.current.get(nbId)
      );

      // Admin moving a personal notebook INTO the public showcase folder -> publish to `public_showcase_notebooks`
      if (isAdminUserRef.current && !isSourceShowcase && isTargetShowcase) {
        const newShowcaseId = `${SHOWCASE_ID_PREFIX}${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const publishedNb = buildShowcaseCloneFromNotebook(
          existingNb,
          newShowcaseId,
          cleanFolder,
          nowIso
        );
        sessionDeletedNotebookIds.add(existingNb.id);
        userEditedInSessionRef.current.delete(existingNb.id);
        userEditedInSessionRef.current.add(publishedNb.id);
        saveUserEditedSessionIds(userEditedInSessionRef.current);
        showcaseMasterNotebooksRef.current.set(publishedNb.id, structuredClone(publishedNb));
        setNotebooks((prev) =>
          prev.map((nb) => (nb.id === existingNb.id ? publishedNb : nb))
        );
        setOpenNotebookIds((prev) =>
          prev.map((id) => (id === existingNb.id ? publishedNb.id : id))
        );
        if (activeNotebookId === existingNb.id) {
          setActiveNotebookId(publishedNb.id);
        }
        if (currentUser) {
          pushNotebookToCloudTracked(currentUser.uid, publishedNb);
          const targetUid = currentUser.uid;
          void loadFirebase()
            .then(({ db, doc, setDoc }) =>
              setDoc(
                doc(db, 'users', targetUid, 'notebooks', existingNb.id),
                {
                  id: existingNb.id,
                  title: (existingNb.title || 'Σημείωση').slice(0, 900),
                  updatedAt: nowIso,
                  deleted: true,
                  deviceId: deviceIdRef.current,
                },
                { merge: true }
              )
            )
            .catch(() => {});
        }
        setFolderPickerNbId(null);
        setIsDirty(true);
        setSyncStatus('dirty');
        showToast(`🌐 Δημοσιεύθηκε στον φάκελο Demo «${cleanFolder}»!`);
        return;
      }

      // Admin moving a showcase notebook OUT of the public showcase folder -> convert to personal notebook
      if (isAdminUserRef.current && isSourceShowcase && !isTargetShowcase) {
        const newPersonalId = `nb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const { isShowcase: _stripShowcase, ...restNb } = structuredClone(existingNb);
        const personalNb: Notebook = {
          ...restNb,
          id: newPersonalId,
          folder: cleanFolder,
          updatedAt: nowIso,
        };
        sessionDeletedNotebookIds.add(existingNb.id);
        showcaseMasterNotebooksRef.current.delete(existingNb.id);
        userEditedInSessionRef.current.delete(existingNb.id);
        userEditedInSessionRef.current.add(personalNb.id);
        saveUserEditedSessionIds(userEditedInSessionRef.current);
        setNotebooks((prev) =>
          prev.map((nb) => (nb.id === existingNb.id ? personalNb : nb))
        );
        setOpenNotebookIds((prev) =>
          prev.map((id) => (id === existingNb.id ? personalNb.id : id))
        );
        if (activeNotebookId === existingNb.id) {
          setActiveNotebookId(personalNb.id);
        }
        if (currentUser) {
          pushNotebookToCloudTracked(currentUser.uid, personalNb);
          void softDeleteShowcaseNotebookInFirestore(existingNb, nowIso, deviceIdRef.current)
            .then(() => {
              const curMeta = publicShowcaseMetaRef.current;
              return saveShowcaseMetaToFirestore({
                folderName: curMeta?.folderName || showcaseFolderNameRef.current || DEFAULT_SHOWCASE_FOLDER_NAME,
                folderColor: curMeta?.folderColor || DEFAULT_SHOWCASE_FOLDER_COLOR,
                folderIcon: curMeta?.folderIcon || DEFAULT_SHOWCASE_FOLDER_ICON,
                seeded: curMeta?.seeded ?? true,
                seededAt: curMeta?.seededAt,
                updatedAt: getMonotonicIsoTimestamp(nowIso, curMeta?.updatedAt),
                deviceId: deviceIdRef.current,
              });
            })
            .catch(() => {});
        }
        setFolderPickerNbId(null);
        setIsDirty(true);
        setSyncStatus('dirty');
        showToast(
          cleanFolder
            ? `📁 Αφαιρέθηκε από τα Demo και μετακινήθηκε στον φάκελο «${cleanFolder}»!`
            : '📁 Αφαιρέθηκε από τα Demo και μετακινήθηκε στη Βιβλιοθήκη σου!'
        );
        return;
      }

      const updatedNb: Notebook = { ...existingNb, folder: cleanFolder, updatedAt: nowIso };
      userEditedInSessionRef.current.add(nbId);
      saveUserEditedSessionIds(userEditedInSessionRef.current);
      setNotebooks((prev) => prev.map((nb) => (nb.id === nbId ? updatedNb : nb)));
      if (currentUser) {
        pushNotebookToCloudTracked(currentUser.uid, updatedNb);
      }
      setFolderPickerNbId(null);
      setIsDirty(true);
      setSyncStatus('dirty');
      showToast(
        cleanFolder
          ? `📁 Μετακινήθηκε στον φάκελο «${cleanFolder}»!`
          : '📁 Αφαιρέθηκε ο φάκελος από τη σημείωση!'
      );
    };

  return changeNotebookFolder;
}

export interface createHandleDownloadActiveNotebookPdfCtx {
  activeNotebook: Notebook;
  activePage: NotePage;
  [key: string]: any;
}

export function createHandleDownloadActiveNotebookPdf(fnCtx: createHandleDownloadActiveNotebookPdfCtx) {
  const {
    activeNotebook,
    activePage,
    isSimulating,
    rulersByPageId,
    showToast,
    simCanvasRef,
    simCircuitSwitchClosed,
    simFlowDirection,
    simShowDarkWireTrack,
    simShowElectrons
  } = fnCtx;

  const handleDownloadActiveNotebookPdf = async (targetNotebook?: Notebook) => {
      const nb = targetNotebook ?? activeNotebook;
      try {
        showToast(`📄 Δημιουργία PDF «${nb.title}.pdf» (με όλες τις προσομοιώσεις)...`);
        const blob = await exportNotebookToPdfBlob(nb, {
          activePageId: activePage.id,
          liveSimCanvas: simCanvasRef.current,
          rulersByPageId,
          isCircuitSimulating: isSimulating,
          circuitSwitchClosed: simCircuitSwitchClosed,
          circuitShowElectrons: simShowElectrons,
          circuitFlowDirection: simFlowDirection,
          circuitShowDarkWireTrack: simShowDarkWireTrack,
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const safeTitle = (nb.title || 'Σημείωση').replace(/[\\/:*?"<>|]/g, '_').trim();
        a.href = url;
        a.download = `${safeTitle}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(url), 5000);
        showToast(`📥 Κατέβηκε το PDF «${safeTitle}.pdf»!`);
      } catch (err: any) {
        showToast(`❌ Σφάλμα εξαγωγής PDF: ${err?.message || 'Άγνωστο σφάλμα'}`);
      }
    };

  return handleDownloadActiveNotebookPdf;
}

export interface createHandleShareNotebookPdfCtx {
  activeNotebook: Notebook;
  activePage: NotePage;
  [key: string]: any;
}

export function createHandleShareNotebookPdf(fnCtx: createHandleShareNotebookPdfCtx) {
  const {
    activeNotebook,
    activePage,
    isSimulating,
    rulersByPageId,
    setPendingShareFile,
    setStatusBanner,
    showToast,
    simCanvasRef,
    simCircuitSwitchClosed,
    simFlowDirection,
    simShowDarkWireTrack,
    simShowElectrons
  } = fnCtx;

  const handleShareNotebookPdf = async (targetNotebook?: Notebook) => {
      const nb = targetNotebook ?? activeNotebook;
      const safeTitle = (nb.title || 'Σημείωση').replace(/[\\/:*?"<>|]/g, '_').trim();
      const fileName = `${safeTitle}.pdf`;
      try {
        showToast(`📤 Προετοιμασία PDF «${fileName}» για Κοινοποίηση (AirDrop, Viber, Messenger, Goodnotes)...`);
        const blob = await exportNotebookToPdfBlob(nb, {
          activePageId: activePage.id,
          liveSimCanvas: simCanvasRef.current,
          rulersByPageId,
          isCircuitSimulating: isSimulating,
          circuitSwitchClosed: simCircuitSwitchClosed,
          circuitShowElectrons: simShowElectrons,
          circuitFlowDirection: simFlowDirection,
          circuitShowDarkWireTrack: simShowDarkWireTrack,
        });
        const pdfFile = new File([blob], fileName, {
          type: 'application/pdf',
          lastModified: Date.now(),
        });

        const nav = navigator as Navigator & {
          canShare?: (data?: ShareData) => boolean;
          share?: (data?: ShareData) => Promise<void>;
        };

        if (typeof nav.share === 'function') {
          const canShareFiles =
            typeof nav.canShare === 'function' ? nav.canShare({ files: [pdfFile] }) : true;

          if (canShareFiles) {
            try {
              // IMPORTANT: Pass ONLY `files: [pdfFile]` (without `text` or `title`)!
              // On iOS/iPadOS, mixing `files` + `text` in navigator.share creates a multi-item
              // payload (PDF + plain-text) which causes Viber's Share Extension filter to hide Viber!
              await nav.share({
                files: [pdfFile],
              });
              showToast(`✅ Κοινοποιήθηκε το «${fileName}»!`);
              return;
            } catch (shareErr: any) {
              if (shareErr?.name === 'AbortError') {
                setStatusBanner(null);
                return;
              }
              if (shareErr?.name === 'NotAllowedError') {
                // Safari/iPadOS transient user activation expired during PDF generation of a multi-page note:
                // Show 1-tap instant share modal with the already-built PDF File in memory!
                setPendingShareFile({ file: pdfFile, title: safeTitle });
                setStatusBanner(null);
                return;
              }
            }
          }
        }

        // Fallback for desktop browsers without Web Share API file support: download the PDF directly
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(url), 5000);
        showToast(`📥 Κατέβηκε το PDF «${fileName}»!`);
      } catch (err: any) {
        showToast(`❌ Σφάλμα κοινοποίησης PDF: ${err?.message || 'Άγνωστο σφάλμα'}`);
      }
    };

  return handleShareNotebookPdf;
}

export interface createHandleCreateNewNoteTabCtx {
  activeNotebook: Notebook;
  notebooksRef: React.MutableRefObject<Notebook[]>;
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
  setOpenNotebookIds: React.Dispatch<React.SetStateAction<string[]>>;
  [key: string]: any;
}

export function createHandleCreateNewNoteTab(fnCtx: createHandleCreateNewNoteTabCtx) {
  const {
    activeDrawingPageIndexRef,
    activeLibraryFolder,
    activeNotebook,
    checkFileAndStorageOrOpenModal,
    currentUser,
    getNextAvailableNoteTitle,
    isAdminUserRef,
    notebooksRef,
    panRef,
    pauseAndReleaseSimulationsRef,
    setActiveNotebookId,
    setActivePageIndex,
    setNotebooks,
    setOpenNotebookIds,
    setPan,
    setViewMode,
    showToast,
    showcaseFolderNameRef,
    showcaseMasterNotebooksRef,
    userEditedInSessionRef
  } = fnCtx;

  const handleCreateNewNoteTab = () => {
    const rawTargetFolder =
      sanitizePersistedFolderPath(activeLibraryFolder) ||
      sanitizePersistedFolderPath(activeNotebook?.folder);
    const isTargetShowcase = isShowcaseFolderPath(rawTargetFolder, showcaseFolderNameRef.current);
    const effectiveFolder = !isAdminUserRef.current && isTargetShowcase ? '' : rawTargetFolder;
    const creatingAsShowcase = isAdminUserRef.current && isTargetShowcase;
    if (!creatingAsShowcase && !checkFileAndStorageOrOpenModal(1, 1024)) return;
    pauseAndReleaseSimulationsRef.current({ closingTab: false });
    const newNb: Notebook = {
      id: creatingAsShowcase
        ? `${SHOWCASE_ID_PREFIX}${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
        : `nb-${Date.now()}`,
      title: getNextAvailableNoteTitle(notebooksRef.current),
      folder: effectiveFolder,
      coverColor: '#0284c7',
      updatedAt: new Date().toISOString(),
      sourceFormat: '.bestnotes',
      ...(creatingAsShowcase ? { isShowcase: true } : {}),
      pages: [
        {
          id: `p-${Date.now()}`,
          title: 'Σελίδα 1',
          template: 'grid',
          orientation: 'portrait',
          layers: [
            { id: 'layer-1', name: 'Σχήμα Άσκησης', visible: true, locked: false, opacity: 1 },
            { id: 'layer-2', name: 'Πράξεις & Λύση', visible: true, locked: false, opacity: 1 },
          ],
          strokes: [],
          texts: [],
          images: [],
          tapes: [],
        },
      ],
    };
    userEditedInSessionRef.current.add(newNb.id);
    if (creatingAsShowcase) {
      showcaseMasterNotebooksRef.current.set(newNb.id, structuredClone(newNb));
    }
    trackFileCreation(currentUser);
    setNotebooks((prev) => [newNb, ...prev]);
    setOpenNotebookIds((prev) => [...prev, newNb.id]);
    setActiveNotebookId(newNb.id);
    setActivePageIndex(0);
    activeDrawingPageIndexRef.current = 0;
    panRef.current = { x: 0, y: 0 };
    setPan({ x: 0, y: 0 });
    setViewMode('editor');
    showToast(`📄 Νέα Σημείωση: «${newNb.title}»`);
  };

  return handleCreateNewNoteTab;
}

export interface createHandleCloseCurrentTabCtx {
  activeNotebook: Notebook;
  notebooks: Notebook[];
  openNotebookIds: string[];
  setOpenNotebookIds: React.Dispatch<React.SetStateAction<string[]>>;
  [key: string]: any;
}

export function createHandleCloseCurrentTab(fnCtx: createHandleCloseCurrentTabCtx) {
  const {
    activeDrawingPageIndexRef,
    activeLibraryFolder,
    activeNotebook,
    activeNotebookId,
    clearGuestEphemeralWorkspace,
    currentUser,
    discardEmptyUntitledNotebookOnClose,
    isAdminUserRef,
    notebooks,
    openNotebookIds,
    pauseAndReleaseSimulationsRef,
    restoreShowcaseNotebookToMaster,
    setActiveLibraryFolder,
    setActiveNotebookId,
    setActivePageIndex,
    setIsClosingDocument,
    setOpenNotebookIds,
    setViewMode,
    showToast,
    showcaseFolderNameRef,
    viewMode
  } = fnCtx;

  const handleCloseCurrentTab = () => {
    if (viewMode !== 'editor') return;
    const targetCloseId = activeNotebookId || activeNotebook?.id;
    if (!targetCloseId) return;
    const closingNb = notebooks.find((n) => n.id === targetCloseId) || activeNotebook;
    const closingIsShowcase = isShowcaseNotebook(closingNb);
    pauseAndReleaseSimulationsRef.current({ targetNotebookId: targetCloseId, closingTab: true });
    if (!currentUser) {
      setIsClosingDocument(true);
      window.setTimeout(() => {
        setIsClosingDocument(false);
        if (closingIsShowcase) {
          restoreShowcaseNotebookToMaster(targetCloseId);
          const remGuest = openNotebookIds.filter(
            (id) => id !== targetCloseId && notebooks.some((n) => n.id === id)
          );
          setOpenNotebookIds(remGuest);
          if (remGuest.length === 0) {
            setActiveNotebookId('');
            setActiveLibraryFolder(closingNb?.folder || showcaseFolderNameRef.current);
            setViewMode('library');
          } else {
            setActiveNotebookId(remGuest[remGuest.length - 1]);
            setActivePageIndex(0);
            activeDrawingPageIndexRef.current = 0;
          }
          showToast('🔄 Οι αλλαγές στη demo σημείωση δεν αποθηκεύτηκαν — επανήλθε στην αρχική κατάσταση.');
        } else {
          clearGuestEphemeralWorkspace();
          setViewMode('landing');
          showToast('ℹ️ Η προσωρινή σημείωση επισκέπτη διαγράφηκε (χωρίς αποθήκευση).');
        }
      }, 110);
      return;
    }
    const rem = openNotebookIds.filter(
      (id) => id !== targetCloseId && notebooks.some((n) => n.id === id)
    );
    setIsClosingDocument(true);
    window.setTimeout(() => {
      setIsClosingDocument(false);
      if (closingIsShowcase && !isAdminUserRef.current) {
        restoreShowcaseNotebookToMaster(targetCloseId);
        showToast('🔄 Οι αλλαγές στη demo σημείωση δεν αποθηκεύτηκαν — επανήλθε στην αρχική κατάσταση.');
      } else {
        discardEmptyUntitledNotebookOnClose?.(closingNb);
      }
      setOpenNotebookIds(rem);
      if (rem.length === 0) {
        if (!activeLibraryFolder && activeNotebook?.folder) {
          setActiveLibraryFolder(activeNotebook.folder);
        }
        setActiveNotebookId('');
        setViewMode('library');
      } else {
        setActiveNotebookId(rem[rem.length - 1]);
        setActivePageIndex(0);
        activeDrawingPageIndexRef.current = 0;
      }
    }, 110);
  };

  return handleCloseCurrentTab;
}

export interface createHandleInsertFromShapeLibraryCtx {
  activePage: NotePage;
  setSelectedLassoTextIds: React.Dispatch<React.SetStateAction<string[]>>;
  setSelectedStrokeIds: React.Dispatch<React.SetStateAction<string[]>>;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createHandleInsertFromShapeLibrary(fnCtx: createHandleInsertFromShapeLibraryCtx) {
  const {
    activeLayerId,
    activePage,
    getNextPageZOrder,
    insertImageDataUrlOnPage,
    setActiveNodeStrokeId,
    setActiveTool,
    setSelectedImageId,
    setSelectedImageIds,
    setSelectedLassoTextIds,
    setSelectedStrokeIds,
    setShowShapeLibraryPanel,
    showToast,
    suppressNextUndoRecordRef,
    updateActivePage
  } = fnCtx;

  const handleInsertFromShapeLibrary = (
    item: SavedLibraryItem,
    opts?: { dropPoint?: { x: number; y: number }; keepPanelOpen?: boolean }
  ) => {
    const targetPoint = opts?.dropPoint || { x: 420, y: 380 };
    const instantiated = instantiateSavedSnippetAtPoint(
      item,
      targetPoint,
      activeLayerId,
      getNextPageZOrder(activePage)
    );

    if (
      instantiated.strokes.length === 0 &&
      instantiated.texts.length === 0 &&
      instantiated.images.length === 0
    ) {
      const fallbackImgUrl = item.thumbnailDataUrl?.trim();
      if (!fallbackImgUrl) return;

      // Favorited catalog stickers / science images store their asset in `thumbnailDataUrl`
      // with empty `strokes: []`. Handle both tap-to-insert and drag-and-drop cleanly!
      if (!opts?.dropPoint && typeof insertImageDataUrlOnPage === 'function') {
        if (suppressNextUndoRecordRef) {
          suppressNextUndoRecordRef.current = false;
        }
        insertImageDataUrlOnPage(
          fallbackImgUrl,
          `📥 Εισήχθη το «${item.title}» από τα Αγαπημένα!`
        );
        setActiveNodeStrokeId(null);
        if (!opts?.keepPanelOpen) {
          setShowShapeLibraryPanel(false);
        }
        return;
      }

      const dropPt = opts?.dropPoint || targetPoint;
      const img = new Image();
      if (fallbackImgUrl.startsWith('http') || fallbackImgUrl.startsWith('/')) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => {
        const natW = Math.max(1, img.naturalWidth || img.width || 240);
        const natH = Math.max(1, img.naturalHeight || img.height || 240);
        const maxW = 360;
        const maxH = 440;
        let scale = Math.min(1, maxW / natW, maxH / natH);
        if (Math.max(natW * scale, natH * scale) < 160) {
          scale = 160 / Math.max(natW, natH);
        }
        const w = Math.max(24, Math.round(natW * scale));
        const h = Math.max(24, Math.round(natH * scale));
        const newImgId = `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        if (suppressNextUndoRecordRef) {
          suppressNextUndoRecordRef.current = false;
        }
        updateActivePage(
          (page) => ({
            ...page,
            images: [
              ...(page.images || []),
              {
                id: newImgId,
                x: Math.max(12, Math.round(dropPt.x - w / 2)),
                y: Math.max(12, Math.round(dropPt.y - h / 2)),
                width: w,
                height: h,
                naturalWidth: natW,
                naturalHeight: natH,
                dataUrl: fallbackImgUrl,
                originalDataUrl: fallbackImgUrl.startsWith('/') ? fallbackImgUrl : undefined,
                layerId: activeLayerId,
                zOrder: getNextPageZOrder(page),
              },
            ],
          }),
          true
        );
        setSelectedStrokeIds([]);
        setSelectedLassoTextIds([]);
        if (setSelectedImageIds) {
          setSelectedImageIds([newImgId]);
        }
        setSelectedImageId(newImgId);
        setActiveNodeStrokeId(null);
        setActiveTool('lasso');
        if (!opts?.keepPanelOpen) {
          setShowShapeLibraryPanel(false);
        }
        showToast(
          opts?.dropPoint
            ? `📥 Τοποθετήθηκε το «${item.title}» από τα Αγαπημένα!`
            : `📥 Εισήχθη το «${item.title}» από τα Αγαπημένα!`
        );
      };
      img.src = fallbackImgUrl;
      return;
    }

    if (suppressNextUndoRecordRef) {
      suppressNextUndoRecordRef.current = false;
    }

    updateActivePage(
      (page) => ({
        ...page,
        strokes: [...page.strokes, ...instantiated.strokes],
        texts: [...(page.texts || []), ...instantiated.texts],
        images: [...(page.images || []), ...instantiated.images],
      }),
      true
    );

    setSelectedStrokeIds(instantiated.strokes.map((s) => s.id));
    setSelectedLassoTextIds(instantiated.texts.map((t) => t.id));
    if (setSelectedImageIds) {
      setSelectedImageIds(instantiated.images.map((im) => im.id));
    }
    setSelectedImageId(
      instantiated.images.length === 1 &&
        instantiated.strokes.length === 0 &&
        instantiated.texts.length === 0
        ? instantiated.images[0].id
        : null
    );
    setActiveNodeStrokeId(null);
    setActiveTool('lasso');
    if (!opts?.keepPanelOpen) {
      setShowShapeLibraryPanel(false);
    }
    showToast(
      opts?.dropPoint
        ? `📥 Τοποθετήθηκε το «${item.title}» από τα Αγαπημένα!`
        : `📥 Εισήχθη το «${item.title}» από τα Αγαπημένα!`
    );
  };

  return handleInsertFromShapeLibrary;
}
