type DriveSyncedRecordEntry = { driveFileId?: string; syncedAt?: string; [key: string]: any };
import type React from "react";
import { CUSTOM_FOLDERS_STORAGE_KEY, clearAllNotebookSyncCaches, clearNotebookWrittenChunksCache, getNotebookContentScore, hasNotebookCloudDirtyPages, isShowcaseNotebook, recordRemoteNotebookChunkCount, saveCustomFoldersToLocalAndIdb, saveNotebooksToIndexedDB, saveNotebooksToLocalAndIdb, saveUserEditedSessionIds, serializeNotebookForFirestore, sessionDeletedNotebookIds } from "./";
import { CustomFolderMeta, Notebook } from "../../types/note";
import { loadFirebase } from "../firebaseLazy";

export interface runCloudFirestoreSyncEffectCtx {
  activeNotebookLiveRef: React.MutableRefObject<Notebook>;
  notebooksRef: React.MutableRefObject<Notebook[]>;
  setDeletedCloudNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
  [key: string]: any;
}

export function runCloudFirestoreSyncEffect(ctx: runCloudFirestoreSyncEffectCtx): void | (() => void) {
  const {
    activeNotebookLiveRef,
    allRemotePrimaryIdsRef,
    currentUser,
    customFoldersRef,
    deviceIdRef,
    driveSyncedFolderTimesRef,
    driveSyncedFoldersRef,
    driveSyncedRecordsRef,
    eraserDidModifyRef,
    failedSyncRetryTimersRef,
    hasCompletedInitialCloudLoadRef,
    hasLoadedUserDocRef,
    hasReceivedCloudFoldersRef,
    inFlightSavesMapRef,
    isActivelyErasingRef,
    isDrawingRef,
    lastPushedDriveSyncJsonRef,
    lastSeenRemoteJsonMapRef,
    lastSyncedJsonMapRef,
    lastSyncedMetaRef,
    localDeletedNotebooksRef,
    notebooksRef,
    pushDriveSyncMetaToCloud,
    pushNotebookToCloudTracked,
    rejectedDriveTokensRef,
    remoteDeletedIdsRef,
    remoteDriveSyncMetaUpdatedAtRef,
    remoteUpdatedAtMapRef,
    setCloudInitialLoaded,
    setCustomFolders,
    setDeletedCloudNotebooks,
    setDriveAccessToken,
    setDriveBasePath,
    setDriveEmail,
    setDriveOfflineLinked,
    setDriveSyncedFolders,
    setDriveSyncedRecords,
    setLastDriveAutoSyncAt,
    setNotebooks,
    setShapeLibrary,
    userEditedFoldersInSessionRef,
    userEditedInSessionRef,
    RESTORED_USER_FOLDERS_PRESET,
    createDefaultBlankNotebooks,
    ensureGymnasioArnaiasSubfolders,
    mergeCustomFoldersNewest,
    repairNotebookPagesAndMetrisiMazas
  } = ctx;

    if (!currentUser) {
      lastSyncedJsonMapRef.current.clear();
      lastSeenRemoteJsonMapRef.current.clear();
      inFlightSavesMapRef.current.clear();
      for (const t of failedSyncRetryTimersRef.current.values()) {
        window.clearTimeout(t);
      }
      failedSyncRetryTimersRef.current.clear();
      remoteDriveSyncMetaUpdatedAtRef.current = '';
      lastPushedDriveSyncJsonRef.current = '';
      return;
    }

    // Pause personal Firestore listener while in Read-Only Admin Viewer mode so
    // the user's own personal notes never overwrite the Admin workspace preview.
    if (ctx.isAdminViewerMode) {
      return;
    }

    const uid = currentUser.uid;
    let cancelled = false;
    let innerCleanup: (() => void) | null = null;
    void loadFirebase().then(({ collection, db, doc, onSnapshot, setDoc }) => {
      if (cancelled) return;
    const nbsColRef = collection(db, 'users', uid, 'notebooks');
    const userDocRef = doc(db, 'users', uid);

    const foldersMetaDocRef = doc(db, 'users', uid, 'notebooks', 'folders_meta_v1');
    const driveSyncMetaDocRef = doc(db, 'users', uid, 'notebooks', 'drive_sync_meta_v1');

    const mergeAndApplyRemoteDriveSyncMeta = (
      rawSyncJson: string,
      remoteSyncTs: string,
      fromCache = false
    ) => {
      if (!rawSyncJson || rawSyncJson.length === 0) return;
      try {
        const parsed = JSON.parse(rawSyncJson) as {
          records?: Record<string, DriveSyncedRecordEntry>;
          folders?: Record<string, string>;
          folderTimes?: Record<string, number>;
          lastSyncedAtMs?: number;
        };
        if (!parsed || typeof parsed !== 'object') return;
        if (
          remoteSyncTs &&
          (!remoteDriveSyncMetaUpdatedAtRef.current ||
            remoteSyncTs > remoteDriveSyncMetaUpdatedAtRef.current)
        ) {
          remoteDriveSyncMetaUpdatedAtRef.current = remoteSyncTs;
        }

        const remoteRecs =
          parsed.records && typeof parsed.records === 'object' ? parsed.records : {};
        const remoteFolders =
          parsed.folders && typeof parsed.folders === 'object' ? parsed.folders : {};
        const remoteFolderTimes =
          parsed.folderTimes && typeof parsed.folderTimes === 'object' ? parsed.folderTimes : {};

        const localRecs = driveSyncedRecordsRef.current;
        const localFolders = driveSyncedFoldersRef.current;
        const localFolderTimes = driveSyncedFolderTimesRef.current;

        const mergedRecs: Record<string, DriveSyncedRecordEntry> = {};
        let localHasNewer = false;
        const allNbIds = new Set([...Object.keys(localRecs), ...Object.keys(remoteRecs)]);
        for (const id of allNbIds) {
          const loc = localRecs[id];
          const rem = remoteRecs[id];
          if (loc && !rem) {
            mergedRecs[id] = loc;
            localHasNewer = true;
          } else if (!loc && rem) {
            mergedRecs[id] = rem;
          } else if (loc && rem) {
            const locVer = loc.mathPdfVer || 0;
            const remVer = rem.mathPdfVer || 0;
            const locUpd = loc.updatedAt || '';
            const remUpd = rem.updatedAt || '';
            const locTs = loc.syncedAtMs || 0;
            const remTs = rem.syncedAtMs || 0;
            const locWins =
              locUpd !== remUpd
                ? locUpd > remUpd
                : loc.basePath === rem.basePath && locVer !== remVer
                ? locVer > remVer
                : locTs > remTs;
            if (locWins) {
              mergedRecs[id] = loc;
              if (
                loc.updatedAt !== rem.updatedAt ||
                loc.syncedAtMs > rem.syncedAtMs ||
                locVer > remVer ||
                loc.basePath !== rem.basePath ||
                loc.folder !== rem.folder ||
                loc.title !== rem.title
              ) {
                localHasNewer = true;
              }
            } else {
              mergedRecs[id] = rem;
            }
          }
        }

        const mergedFolders: Record<string, string> = {};
        const mergedFolderTimes: Record<string, number> = {};
        const allFolderKeys = new Set([...Object.keys(localFolders), ...Object.keys(remoteFolders)]);
        for (const fKey of allFolderKeys) {
          const locVal = localFolders[fKey];
          const remVal = remoteFolders[fKey];
          const locFT = localFolderTimes[fKey] || 0;
          const remFT = remoteFolderTimes[fKey] || 0;
          if (locVal !== undefined && remVal === undefined) {
            mergedFolders[fKey] = locVal;
            if (locFT > 0) mergedFolderTimes[fKey] = locFT;
            localHasNewer = true;
          } else if (locVal === undefined && remVal !== undefined) {
            mergedFolders[fKey] = remVal;
            if (remFT > 0) mergedFolderTimes[fKey] = remFT;
          } else if (locVal !== undefined && remVal !== undefined) {
            if (locVal === remVal) {
              mergedFolders[fKey] = remVal;
              const maxT = Math.max(locFT, remFT);
              if (maxT > 0) mergedFolderTimes[fKey] = maxT;
            } else if (locFT > remFT) {
              mergedFolders[fKey] = locVal;
              mergedFolderTimes[fKey] = locFT;
              localHasNewer = true;
            } else {
              mergedFolders[fKey] = remVal;
              if (remFT > 0) mergedFolderTimes[fKey] = remFT;
            }
          }
        }

        if (JSON.stringify(mergedRecs) !== JSON.stringify(localRecs)) {
          driveSyncedRecordsRef.current = mergedRecs;
          setDriveSyncedRecords(mergedRecs);
          try {
            localStorage.setItem('bestnotes_drive_synced_records_v1', JSON.stringify(mergedRecs));
          } catch {
            // ignore
          }
        }
        if (JSON.stringify(mergedFolders) !== JSON.stringify(localFolders)) {
          driveSyncedFoldersRef.current = mergedFolders;
          setDriveSyncedFolders(mergedFolders);
          try {
            localStorage.setItem(
              'bestnotes_drive_synced_folders_v1',
              JSON.stringify(mergedFolders)
            );
          } catch {
            // ignore
          }
        }
        if (JSON.stringify(mergedFolderTimes) !== JSON.stringify(localFolderTimes)) {
          driveSyncedFolderTimesRef.current = mergedFolderTimes;
          try {
            localStorage.setItem(
              'bestnotes_drive_synced_folders_ts_v1',
              JSON.stringify(mergedFolderTimes)
            );
          } catch {
            // ignore
          }
        }

        if (typeof parsed.lastSyncedAtMs === 'number' && parsed.lastSyncedAtMs > 0) {
          setLastDriveAutoSyncAt((prev: any) => {
            if (prev && prev >= parsed.lastSyncedAtMs!) return prev;
            try {
              localStorage.setItem(
                'bestnotes_drive_last_autosync_at_v1',
                String(parsed.lastSyncedAtMs)
              );
            } catch {
              // ignore
            }
            return parsed.lastSyncedAtMs!;
          });
        }

        if (!fromCache && localHasNewer) {
          pushDriveSyncMetaToCloud(true);
        } else {
          lastPushedDriveSyncJsonRef.current = rawSyncJson;
        }
      } catch {
        // ignore
      }
    };

    const mergeAndApplyRemoteFolders = (
      rawFoldersJson: string,
      remoteFoldersTs: string,
      fromCache = false
    ) => {
      if (!rawFoldersJson || rawFoldersJson.length === 0) return;
      try {
        const parsedRemote = JSON.parse(rawFoldersJson);
        if (!Array.isArray(parsedRemote)) return;
        if (!fromCache) {
          hasReceivedCloudFoldersRef.current = true;
        }
        const localFoldersTs = localStorage.getItem(`${CUSTOM_FOLDERS_STORAGE_KEY}_ts_${uid}`) || '';
        if (remoteFoldersTs && localFoldersTs && remoteFoldersTs > localFoldersTs) {
          userEditedFoldersInSessionRef.current = false;
        }
        // CRITICAL MULTI-DEVICE GUARD:
        // A waking device (iPad or Mac) where the user has NOT edited folders in this active session
        // (userEditedFoldersInSessionRef.current === false) MUST NEVER treat its local cache as newer than the Cloud!
        const localIsNewer =
          userEditedFoldersInSessionRef.current &&
          Boolean(localFoldersTs && (!remoteFoldersTs || localFoldersTs > remoteFoldersTs));
        const currentLocal = customFoldersRef.current;
        const mergedFolders = ensureGymnasioArnaiasSubfolders(
          localIsNewer
            ? mergeCustomFoldersNewest(currentLocal, parsedRemote, true)
            : mergeCustomFoldersNewest(parsedRemote, currentLocal, false)
        );
        const mergedStr = JSON.stringify(mergedFolders);
        const bestTs = localIsNewer
          ? localFoldersTs
          : remoteFoldersTs || localFoldersTs || '2026-11-06T22:55:00.000Z';

        if (mergedStr !== JSON.stringify(currentLocal)) {
          customFoldersRef.current = mergedFolders;
          setCustomFolders(mergedFolders);
        }
        saveCustomFoldersToLocalAndIdb(uid, mergedFolders, bestTs);

        // NEVER write back to Firestore from a cached snapshot (fromCache === true),
        // and only write back when the user actually edited folders in this session (or if the server was missing the core preset folders).
        const serverMissingCorePresets =
          !fromCache && parsedRemote.length < RESTORED_USER_FOLDERS_PRESET.length;
        if (
          !fromCache &&
          (userEditedFoldersInSessionRef.current || serverMissingCorePresets) &&
          mergedStr !== rawFoldersJson &&
          mergedStr.length < 900000
        ) {
          lastSyncedMetaRef.current.folders = mergedStr;
          void setDoc(
            foldersMetaDocRef,
            {
              id: 'folders_meta_v1',
              title: '__FOLDERS_META__',
              updatedAt: bestTs,
              dataJson: mergedStr,
              deleted: false,
              deviceId: deviceIdRef.current,
            },
            { merge: true }
          ).catch(() => {});
          void setDoc(
            userDocRef,
            {
              customFoldersJson: mergedStr,
              foldersUpdatedAt: bestTs,
              updatedAt: bestTs,
              deviceId: deviceIdRef.current,
            },
            { merge: true }
          ).catch(() => {});
        } else {
          lastSyncedMetaRef.current.folders = mergedStr;
        }
      } catch {
        // ignore
      }
    };

    const offlineLoadFallbackTimer = window.setTimeout(() => {
      if (!hasCompletedInitialCloudLoadRef.current) {
        hasCompletedInitialCloudLoadRef.current = true;
        setCloudInitialLoaded(true);
      }
      if (!hasLoadedUserDocRef.current) {
        hasLoadedUserDocRef.current = true;
      }
    }, 10000);

    const parsedSnapshotDocCache = new Map<
      string,
      {
        sig: string;
        entry: { nb?: Notebook; deleted?: boolean; deviceId?: string; dataJson?: string; updatedAt?: string };
        softDeletedNb?: Notebook;
        rescuedStyles: CustomFolderMeta[];
      }
    >();

    const unsubNotebooks = onSnapshot(
      nbsColRef,
      (snapshot) => {
        const isFromCache = snapshot.metadata.fromCache;
        if (snapshot.empty) {
          // Never mistake an empty local cache before server response for an empty Cloud account!
          if (isFromCache) return;
          for (const localNb of notebooksRef.current) {
            if (userEditedInSessionRef.current.has(localNb.id)) {
              pushNotebookToCloudTracked(uid, localNb);
            }
          }
          if (userEditedFoldersInSessionRef.current && customFoldersRef.current.length > 0) {
            const foldersStr = JSON.stringify(customFoldersRef.current);
            const nowIso = new Date().toISOString();
            void setDoc(
              foldersMetaDocRef,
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
          }
          if (
            Object.keys(driveSyncedRecordsRef.current).length > 0 ||
            Object.keys(driveSyncedFoldersRef.current).length > 0
          ) {
            pushDriveSyncMetaToCloud(true);
          }
          return;
        }

        // Pass 1: Collect chunk documents ("${nbId}__chunk_0", "${nbId}__chunk_1", ...) with their updatedAt version
        const chunkMap = new Map<string, { dataJson: string; updatedAt?: string }>();
        // Track ALL primary document IDs present in Firestore (even if chunks are still in transit!)
        // so the 2nd device NEVER mistakes an in-transit chunked doc for a "missing" doc and overwrites it!
        const allRemotePrimaryIds = new Set<string>();
        const remoteDeletedIds = new Set<string>();
        let hasFoldersMetaDoc = false;
        let remoteFoldersMetaJson = '';
        let remoteFoldersMetaTs = '';
        let hasDriveSyncMetaDoc = false;
        let remoteDriveSyncMetaJson = '';
        let remoteDriveSyncMetaTs = '';

        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          if (!data || typeof data.id !== 'string') return;
          if (
            data.id === 'folders_meta_v1' ||
            data.id === '__folders_meta__' ||
            data.title === '__FOLDERS_META__'
          ) {
            hasFoldersMetaDoc = true;
            if (typeof data.dataJson === 'string' && data.dataJson.length > 0) {
              remoteFoldersMetaJson = data.dataJson;
              remoteFoldersMetaTs = typeof data.updatedAt === 'string' ? data.updatedAt : '';
            }
            return;
          }
          if (data.id === 'drive_sync_meta_v1' || data.title === '__DRIVE_SYNC_META__') {
            hasDriveSyncMetaDoc = true;
            if (typeof data.dataJson === 'string' && data.dataJson.length > 0) {
              remoteDriveSyncMetaJson = data.dataJson;
              remoteDriveSyncMetaTs = typeof data.updatedAt === 'string' ? data.updatedAt : '';
            }
            return;
          }
          if (data.id.includes('__chunk_') || data.title === '__CHUNK__') {
            const baseId = data.id.split('__chunk_')[0];
            if (baseId) allRemotePrimaryIds.add(baseId);
            if (typeof data.dataJson === 'string') {
              chunkMap.set(data.id, { dataJson: data.dataJson, updatedAt: data.updatedAt });
            }
          } else {
            allRemotePrimaryIds.add(data.id);
            if (data.deleted === true) {
              remoteDeletedIds.add(data.id);
            }
            if (typeof data.updatedAt === 'string' && data.updatedAt.length > 0) {
              const curRemoteTs = remoteUpdatedAtMapRef.current.get(data.id) || '';
              if (
                (inFlightSavesMapRef.current.get(data.id) || 0) === 0 &&
                (!isFromCache || !curRemoteTs) &&
                data.updatedAt >= curRemoteTs
              ) {
                remoteUpdatedAtMapRef.current.set(data.id, data.updatedAt);
              }
            }
          }
        });
        allRemotePrimaryIdsRef.current = allRemotePrimaryIds;
        for (const delId of sessionDeletedNotebookIds) {
          remoteDeletedIds.add(delId);
        }
        remoteDeletedIdsRef.current = remoteDeletedIds;
        if (!isFromCache && !hasCompletedInitialCloudLoadRef.current) {
          hasCompletedInitialCloudLoadRef.current = true;
          setCloudInitialLoaded(true);
        }

        // Pass 2: Reassemble and parse primary notebook documents
        const remoteMap = new Map<
          string,
          { nb?: Notebook; deleted?: boolean; deviceId?: string; dataJson?: string; updatedAt?: string }
        >();
        const softDeletedList: Notebook[] = [];
        const purgedRemoteIds = new Set<string>();
        const rescuedFolderStyles: CustomFolderMeta[] = [];

        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          if (!data || typeof data.id !== 'string') return;
          if (
            data.id === 'folders_meta_v1' ||
            data.id === '__folders_meta__' ||
            data.title === '__FOLDERS_META__' ||
            data.id === 'drive_sync_meta_v1' ||
            data.title === '__DRIVE_SYNC_META__' ||
            data.id.includes('__chunk_') ||
            data.title === '__CHUNK__'
          ) {
            return;
          }

          if (typeof data.dataJson === 'string' && data.dataJson.length > 0) {
            const isSessionDel = sessionDeletedNotebookIds.has(data.id);
            const docSig = `${data.updatedAt || ''}|${data.deleted === true ? '1' : '0'}|${isSessionDel ? '1' : '0'}|${data.dataJson.length}|${data.deviceId || ''}`;
            const cachedParsed = parsedSnapshotDocCache.get(data.id);
            if (cachedParsed && cachedParsed.sig === docSig) {
              if (cachedParsed.softDeletedNb) {
                softDeletedList.push(cachedParsed.softDeletedNb);
              }
              if (cachedParsed.rescuedStyles.length > 0) {
                for (const st of cachedParsed.rescuedStyles) {
                  rescuedFolderStyles.push(st);
                }
              }
              remoteMap.set(data.id, cachedParsed.entry);
              return;
            }

            try {
              let fullJson = data.dataJson;
              let remoteChunkCount = 0;
              if (fullJson.startsWith('{"__chunked":true')) {
                const manifest = JSON.parse(fullJson) as {
                  __chunked: boolean;
                  chunkCount: number;
                  chunk0?: string;
                  version?: string;
                };
                remoteChunkCount = typeof manifest.chunkCount === 'number' ? manifest.chunkCount : 0;
                const parts: string[] = [];
                let startIdx = 0;
                if (typeof manifest.chunk0 === 'string') {
                  parts.push(manifest.chunk0);
                  startIdx = 1;
                }
                let missingChunk = false;
                for (let cIdx = startIdx; cIdx < manifest.chunkCount; cIdx++) {
                  const chunkEntry = chunkMap.get(`${data.id}__chunk_${cIdx}`);
                  if (!chunkEntry) {
                    missingChunk = true;
                    break;
                  }
                  parts.push(chunkEntry.dataJson);
                }
                if (missingChunk) {
                  if (data.deleted === true) {
                    remoteMap.set(data.id, { deleted: true, deviceId: data.deviceId, updatedAt: data.updatedAt });
                  } else {
                    allRemotePrimaryIds.delete(data.id);
                  }
                  return;
                }
                fullJson = parts.join('');
              }

              recordRemoteNotebookChunkCount(uid, data.id, remoteChunkCount);
              if (data.deviceId && data.deviceId !== deviceIdRef.current) {
                clearNotebookWrittenChunksCache(uid, data.id);
              }

              const parsed = JSON.parse(fullJson) as Notebook;
              if (parsed && parsed.id && Array.isArray(parsed.pages)) {
                if (data.deleted === true || isSessionDel) {
                  const delTs = data.updatedAt || parsed.updatedAt || '';
                  if (delTs) {
                    const prevRemTs = remoteUpdatedAtMapRef.current.get(data.id) || '';
                    if (!prevRemTs || delTs > prevRemTs) {
                      remoteUpdatedAtMapRef.current.set(data.id, delTs);
                    }
                  }
                  const softDelNb = delTs ? { ...parsed, updatedAt: delTs } : parsed;
                  const delEntry = { deleted: true, deviceId: data.deviceId, updatedAt: delTs };
                  softDeletedList.push(softDelNb);
                  remoteMap.set(data.id, delEntry);
                  parsedSnapshotDocCache.set(data.id, {
                    sig: docSig,
                    entry: delEntry,
                    softDeletedNb: softDelNb,
                    rescuedStyles: [],
                  });
                  return;
                }

                const { nb: repairedRemoteNb, repaired: remoteWasRepaired } =
                  repairNotebookPagesAndMetrisiMazas(parsed);
                const docRescuedStyles: CustomFolderMeta[] = [];
                if (repairedRemoteNb.folderStyles && typeof repairedRemoteNb.folderStyles === 'object') {
                  const nbFolderNorm = String(repairedRemoteNb.folder || '')
                    .split('/')
                    .map((s: string) => s.trim())
                    .filter(Boolean)
                    .join('/');
                  for (const [fKey, fStyle] of Object.entries(repairedRemoteNb.folderStyles) as [string, any][]) {
                    const normFKey = String(fKey || '')
                      .split('/')
                      .map((s: string) => s.trim())
                      .filter(Boolean)
                      .join('/');
                    if (
                      normFKey &&
                      fStyle &&
                      nbFolderNorm &&
                      (nbFolderNorm === normFKey || nbFolderNorm.startsWith(`${normFKey}/`))
                    ) {
                      const styleEntry: CustomFolderMeta = {
                        name: normFKey,
                        updatedAt: fStyle.updatedAt || repairedRemoteNb.updatedAt || '',
                        color: fStyle.color,
                        icon: fStyle.icon,
                        favorite: fStyle.favorite,
                      };
                      docRescuedStyles.push(styleEntry);
                      rescuedFolderStyles.push(styleEntry);
                    }
                  }
                }
                const effectiveDataJson = remoteWasRepaired
                  ? serializeNotebookForFirestore(repairedRemoteNb)
                  : fullJson;

                const parsedEntry = {
                  nb: repairedRemoteNb,
                  deleted: false,
                  deviceId: data.deviceId,
                  dataJson: effectiveDataJson,
                  updatedAt: remoteWasRepaired
                    ? repairedRemoteNb.updatedAt
                    : data.updatedAt || repairedRemoteNb.updatedAt,
                };
                remoteMap.set(repairedRemoteNb.id, parsedEntry);
                parsedSnapshotDocCache.set(data.id, {
                  sig: docSig,
                  entry: parsedEntry,
                  rescuedStyles: docRescuedStyles,
                });
                // NEVER auto-push compaction/repair-only changes back to Firestore inside onSnapshot
                // (prevents cascading cross-device write/read echo-loops).
                return;
              }
            } catch {
              // ignore malformed doc
            }
          }

          if (data.deleted === true) {
            if (typeof data.updatedAt === 'string' && data.updatedAt.length > 0) {
              const prevRemTs = remoteUpdatedAtMapRef.current.get(data.id) || '';
              if (!prevRemTs || data.updatedAt > prevRemTs) {
                remoteUpdatedAtMapRef.current.set(data.id, data.updatedAt);
              }
            }
            // Empty dataJson with deleted:true means permanently purged from Recycle Bin on a device
            if (!data.dataJson || (typeof data.dataJson === 'string' && data.dataJson.trim().length === 0)) {
              purgedRemoteIds.add(data.id);
            }
            if (!isFromCache) {
              remoteDeletedIdsRef.current.add(data.id);
              if (userEditedInSessionRef.current.has(data.id)) {
                userEditedInSessionRef.current.delete(data.id);
                saveUserEditedSessionIds(userEditedInSessionRef.current);
              }
            }
            remoteMap.set(data.id, { deleted: true, deviceId: data.deviceId, updatedAt: data.updatedAt });
          }
        });

        // Apply any folder styling rescued from notebooks or from the dedicated folders_meta_v1 subcollection doc!
        if (rescuedFolderStyles.length > 0) {
          const mergedWithRescued = ensureGymnasioArnaiasSubfolders(
            mergeCustomFoldersNewest(customFoldersRef.current, rescuedFolderStyles, false)
          );
          if (JSON.stringify(mergedWithRescued) !== JSON.stringify(customFoldersRef.current)) {
            customFoldersRef.current = mergedWithRescued;
            setCustomFolders(mergedWithRescued);
            saveCustomFoldersToLocalAndIdb(uid, mergedWithRescued);
          }
        }
        if (remoteFoldersMetaJson) {
          mergeAndApplyRemoteFolders(remoteFoldersMetaJson, remoteFoldersMetaTs, isFromCache);
        } else if (!isFromCache && !hasFoldersMetaDoc && customFoldersRef.current.length > 0) {
          // CRITICAL: Only seed folders_meta_v1 when the LIVE SERVER (!isFromCache) genuinely has no folders_meta_v1 doc,
          // NEVER from a waking device's stale local cache (where folders_meta_v1 didn't exist yet)!
          const seededFolders = ensureGymnasioArnaiasSubfolders(customFoldersRef.current);
          const foldersStr = JSON.stringify(seededFolders);
          const localFoldersTs =
            localStorage.getItem(`${CUSTOM_FOLDERS_STORAGE_KEY}_ts_${uid}`) ||
            '2026-11-06T22:55:00.000Z';
          if (foldersStr.length < 900000) {
            void setDoc(
              foldersMetaDocRef,
              {
                id: 'folders_meta_v1',
                title: '__FOLDERS_META__',
                updatedAt: localFoldersTs,
                dataJson: foldersStr,
                deleted: false,
                deviceId: deviceIdRef.current,
              },
              { merge: true }
            ).catch(() => {});
          }
        }
        if (remoteDriveSyncMetaJson) {
          mergeAndApplyRemoteDriveSyncMeta(
            remoteDriveSyncMetaJson,
            remoteDriveSyncMetaTs,
            isFromCache
          );
        } else if (
          !isFromCache &&
          !hasDriveSyncMetaDoc &&
          (Object.keys(driveSyncedRecordsRef.current).length > 0 ||
            Object.keys(driveSyncedFoldersRef.current).length > 0)
        ) {
          pushDriveSyncMetaToCloud(true);
        }

        const mergedBinMap = new Map<string, Notebook>();
        for (const item of softDeletedList) mergedBinMap.set(item.id, item);
        for (const item of localDeletedNotebooksRef.current) {
          // Never resurrect an item that was permanently purged or restored on another device!
          if (purgedRemoteIds.has(item.id)) continue;
          if (remoteMap.get(item.id)?.nb) continue;
          // On a live authoritative server snapshot (!isFromCache), trust the server's Recycle Bin
          // unless the item was deleted locally in this very session and hasn't reached the server yet.
          if (!isFromCache && !mergedBinMap.has(item.id) && !sessionDeletedNotebookIds.has(item.id)) {
            continue;
          }
          if (!mergedBinMap.has(item.id)) {
            mergedBinMap.set(item.id, item);
          }
        }
        const finalBinList = Array.from(mergedBinMap.values());
        // Keep local IndexedDB recycle bin strictly synced with the reconciled list so stale items never stick!
        const prevBinIds = localDeletedNotebooksRef.current.map((n: any) => n.id).join(',');
        const nextBinIds = finalBinList.map((n) => n.id).join(',');
        if (prevBinIds !== nextBinIds) {
          localDeletedNotebooksRef.current = finalBinList;
          void saveNotebooksToIndexedDB(`${uid}__recycle_bin`, finalBinList);
        }
        setDeletedCloudNotebooks(finalBinList);

        // Compute notebooks that are strictly newer locally (or unsynced local-only) SYNCHRONOUSLY from notebooksRef.current!
        // Never populate this inside setNotebooks(prev => ...) because React 18/19 defers state updaters asynchronously.
        const notebooksToPushBack: Notebook[] = [];
        if (!isFromCache) {
          const currentLocalMap = new Map<string, Notebook>();
          for (const rawLocalNb of notebooksRef.current) {
            // Showcase & ephemeral Community sandbox notebooks never sync to `users/{uid}/notebooks`
            if (isShowcaseNotebook(rawLocalNb) || rawLocalNb.id.startsWith('sandbox-')) continue;
            const { nb: localNb } = repairNotebookPagesAndMetrisiMazas(rawLocalNb);
            currentLocalMap.set(localNb.id, localNb);
          }
          for (const [id, rem] of remoteMap.entries()) {
            const localNb = currentLocalMap.get(id);
            if (!localNb || rem.deleted || sessionDeletedNotebookIds.has(id) || !rem.nb || !rem.dataJson) {
              continue;
            }
            if ((inFlightSavesMapRef.current.get(id) || 0) > 0) {
              continue;
            }
            const localJson = serializeNotebookForFirestore(localNb);
            if (localJson === rem.dataJson) {
              continue;
            }
            const localUpdatedAt = localNb.updatedAt || '';
            const remoteUpdatedAt = rem.updatedAt || rem.nb.updatedAt || '';
            if (localUpdatedAt && remoteUpdatedAt && localUpdatedAt > remoteUpdatedAt) {
              userEditedInSessionRef.current.add(id);
              saveUserEditedSessionIds(userEditedInSessionRef.current);
              notebooksToPushBack.push(localNb);
            } else if (
              (!remoteUpdatedAt || localUpdatedAt === remoteUpdatedAt) &&
              userEditedInSessionRef.current.has(id)
            ) {
              notebooksToPushBack.push(localNb);
            }
          }
          for (const localNb of currentLocalMap.values()) {
            if (
              !allRemotePrimaryIds.has(localNb.id) &&
              userEditedInSessionRef.current.has(localNb.id) &&
              (inFlightSavesMapRef.current.get(localNb.id) || 0) === 0
            ) {
              notebooksToPushBack.push(localNb);
            }
          }
        }

        setNotebooks((prevLocal) => {
          const mergedMap = new Map<string, Notebook>();
          let anyChanged = false;
          for (const rawLocalNb of prevLocal) {
            const { nb: localNb, repaired: localWasRepaired } = repairNotebookPagesAndMetrisiMazas(rawLocalNb);
            if (localWasRepaired) {
              anyChanged = true;
            }
            mergedMap.set(localNb.id, localNb);
          }

          // Process remote notebooks
          for (const [id, rem] of remoteMap.entries()) {
            const localNb = mergedMap.get(id);
            if (rem.deleted || sessionDeletedNotebookIds.has(id)) {
              if (localNb) {
                if (
                  !sessionDeletedNotebookIds.has(id) &&
                  isFromCache &&
                  rem.updatedAt &&
                  (localNb.updatedAt || '') > rem.updatedAt
                ) {
                  continue;
                }
                mergedMap.delete(id);
                lastSyncedJsonMapRef.current.delete(id);
                lastSeenRemoteJsonMapRef.current.delete(id);
                anyChanged = true;
              }
              continue;
            }

            if (!rem.nb || !rem.dataJson) continue;

            // Never overwrite the local notebook while:
            // 1) this device has an in-flight save or unsynced local dirty pages for it,
            // 2) the stylus/mouse is actively drawing or erasing on the active notebook, or
            // 3) the snapshot is a self-echo from THIS SAME device and we already hold localNb in memory!
            if (
              (inFlightSavesMapRef.current.get(id) || 0) > 0 ||
              (localNb && hasNotebookCloudDirtyPages(id)) ||
              (localNb && rem.deviceId && rem.deviceId === deviceIdRef.current) ||
              ((isDrawingRef?.current || (isActivelyErasingRef.current && eraserDidModifyRef.current)) &&
                id === activeNotebookLiveRef.current.id)
            ) {
              if (localNb && rem.deviceId && rem.deviceId === deviceIdRef.current && !hasNotebookCloudDirtyPages(id)) {
                lastSeenRemoteJsonMapRef.current.set(id, rem.dataJson);
              }
              continue;
            }

            if (!localNb) {
              mergedMap.set(id, rem.nb);
              lastSyncedJsonMapRef.current.set(id, rem.dataJson);
              lastSeenRemoteJsonMapRef.current.set(id, rem.dataJson);
              anyChanged = true;
              continue;
            }

            // Both local and remote have this notebook ID
            const localJson = serializeNotebookForFirestore(localNb);
            if (localJson === rem.dataJson) {
              lastSyncedJsonMapRef.current.set(id, rem.dataJson);
              lastSeenRemoteJsonMapRef.current.set(id, rem.dataJson);
              continue;
            }

            const localUpdatedAt = localNb.updatedAt || '';
            const remoteUpdatedAt = rem.updatedAt || rem.nb.updatedAt || '';

            // 1. REFRESH & MULTI-DEVICE TIMESTAMP RULE:
            // If local is strictly newer than remote, KEEP local! Never overwrite newer local work with an older Cloud snapshot!
            if (localUpdatedAt && remoteUpdatedAt && localUpdatedAt > remoteUpdatedAt) {
              userEditedInSessionRef.current.add(id);
              saveUserEditedSessionIds(userEditedInSessionRef.current);
              continue;
            }

            // 2. Otherwise, if the Cloud version has a strictly newer timestamp, pull the authoritative Cloud version down!
            if (remoteUpdatedAt && (!localUpdatedAt || remoteUpdatedAt > localUpdatedAt)) {
              userEditedInSessionRef.current.delete(id);
              saveUserEditedSessionIds(userEditedInSessionRef.current);
              const localBgByPageId = new Map<string, string>();
              for (const lp of localNb.pages || []) {
                if (lp.backgroundDataUrl) localBgByPageId.set(lp.id, lp.backgroundDataUrl);
              }
              const mergedRemoteNb: Notebook =
                localBgByPageId.size > 0
                  ? {
                      ...rem.nb,
                      pages: (rem.nb.pages || []).map((rp, idx) => {
                        if (rp.backgroundDataUrl) return rp;
                        const preservedBg =
                          localBgByPageId.get(rp.id) || localNb.pages?.[idx]?.backgroundDataUrl;
                        return preservedBg ? { ...rp, backgroundDataUrl: preservedBg } : rp;
                      }),
                    }
                  : rem.nb;
              mergedMap.set(id, mergedRemoteNb);
              lastSyncedJsonMapRef.current.set(id, rem.dataJson);
              lastSeenRemoteJsonMapRef.current.set(id, rem.dataJson);
              anyChanged = true;
              continue;
            }

            // 3. Timestamps are equal or remoteUpdatedAt is missing:
            if (userEditedInSessionRef.current.has(id)) {
              continue;
            }
            const localScore = getNotebookContentScore(localNb);
            const remoteScore = getNotebookContentScore(rem.nb);
            if (remoteScore > localScore) {
              mergedMap.set(id, rem.nb);
              lastSyncedJsonMapRef.current.set(id, rem.dataJson);
              lastSeenRemoteJsonMapRef.current.set(id, rem.dataJson);
              anyChanged = true;
              continue;
            }
            continue;
          }

          if (!anyChanged) return prevLocal;
          const nextList = Array.from(mergedMap.values());
          if (nextList.length === 0) {
            return createDefaultBlankNotebooks();
          }
          saveNotebooksToLocalAndIdb(uid, nextList);
          return nextList;
        });

        if (!isFromCache && notebooksToPushBack.length > 0) {
          for (const nbToPush of notebooksToPushBack) {
            pushNotebookToCloudTracked(uid, nbToPush);
          }
        }
        // Prune removed/purged doc IDs from parsedSnapshotDocCache so it stays bounded
        for (const cachedId of Array.from(parsedSnapshotDocCache.keys())) {
          if (!allRemotePrimaryIds.has(cachedId)) {
            parsedSnapshotDocCache.delete(cachedId);
          }
        }
      },
      () => {
        // Ignore transient offline errors
      }
    );

    const applyRemoteUserDocData = (
      data: Record<string, any> | undefined,
      fromCache = false
    ) => {
      if (!data) return;
      if (!fromCache) {
        hasLoadedUserDocRef.current = true;
      }

      // Always restore Google Drive linked email & active token across devices / PWA sessions
      if (typeof data.driveEmail === 'string' && data.driveEmail.length > 0) {
        setDriveEmail((prev: any) => {
          if (prev === data.driveEmail) return prev;
          try {
            localStorage.setItem('bestnotes_drive_email_v1', data.driveEmail);
          } catch {
            // ignore
          }
          return data.driveEmail;
        });
      }
      if (typeof data.driveOfflineLinked === 'boolean') {
        setDriveOfflineLinked(data.driveOfflineLinked);
        try {
          localStorage.setItem(
            'bestnotes_drive_offline_linked_v1',
            data.driveOfflineLinked ? '1' : '0'
          );
        } catch {
          // ignore
        }
      }
      if (
        typeof data.driveAccessTokenV3 === 'string' &&
        data.driveAccessTokenV3.length > 0 &&
        !rejectedDriveTokensRef.current.has(data.driveAccessTokenV3)
      ) {
        setDriveAccessToken((prev: any) => {
          if (prev === data.driveAccessTokenV3) return prev;
          try {
            localStorage.setItem('bestnotes_drive_token_v3', data.driveAccessTokenV3);
            localStorage.setItem('bestnotes_drive_token_time_v3', String(data.driveTokenIssuedAtV3));
          } catch {
            // ignore
          }
          return data.driveAccessTokenV3;
        });
      }
      if (
        typeof data.driveBasePath === 'string' &&
        data.driveBasePath.trim().length > 0 &&
        data.driveBasePath.trim() !== 'BestNotes'
      ) {
        const remoteBase = data.driveBasePath.trim();
        setDriveBasePath((prev: any) => {
          if (prev === remoteBase) return prev;
          try {
            localStorage.setItem('bestnotes_drive_base_path_v1', remoteBase);
          } catch {
            // ignore
          }
          return remoteBase;
        });
      }

      if (typeof data.customFoldersJson === 'string' && data.customFoldersJson.length > 0) {
        const remoteFoldersTs =
          typeof data.foldersUpdatedAt === 'string' && data.foldersUpdatedAt.length > 0
            ? data.foldersUpdatedAt
            : '1970-01-01T00:00:00.000Z';
        mergeAndApplyRemoteFolders(data.customFoldersJson, remoteFoldersTs, fromCache);
      }

      if (
        typeof data.shapeLibraryJson === 'string' &&
        data.shapeLibraryJson !== lastSyncedMetaRef.current.shapeLib
      ) {
        try {
          const parsedL = JSON.parse(data.shapeLibraryJson);
          if (Array.isArray(parsedL)) {
            lastSyncedMetaRef.current.shapeLib = data.shapeLibraryJson;
            setShapeLibrary(parsedL);
          }
        } catch {
          // ignore
        }
      }
    };

    const unsubUserDoc = onSnapshot(
      userDocRef,
      (docSnap) => {
        if (!docSnap.metadata.fromCache) {
          hasLoadedUserDocRef.current = true;
        }
        if (!docSnap.exists()) return;
        applyRemoteUserDocData(docSnap.data(), docSnap.metadata.fromCache);
      },
      () => {
        // Ignore transient offline errors
      }
    );

    innerCleanup = () => {
      window.clearTimeout(offlineLoadFallbackTimer);
      unsubNotebooks();
      unsubUserDoc();
      clearAllNotebookSyncCaches(uid);
    };
    });

    return () => {
      cancelled = true;
      innerCleanup?.();
    };
  
}
