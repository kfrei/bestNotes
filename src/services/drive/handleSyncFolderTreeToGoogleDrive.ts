import type React from "react";
import { clearDriveFolderResolutionCache, syncDriveFolderStructureToGoogleDrive, syncNotebookPdfToGoogleDrive } from "../../utils/lazyPdfAndDrive";
import { refreshGoogleDriveTokenSilently, signInToGoogleDrive } from "../../firebase";
import { serializeNotebookForFirestore } from "../storage";
import type { NotePage, Notebook } from "../../types/note";

export interface createSyncFolderTreeToGoogleDriveCtx {
  activeNotebook: Notebook;
  activePage: NotePage;
  notebooks: Notebook[];
  [key: string]: any;
}

export function createSyncFolderTreeToGoogleDrive(ctx: createSyncFolderTreeToGoogleDriveCtx) {
  const {
    activeNotebook,
    activePage,
    activePlan,
    canUseGoogleDriveSyncRef,
    currentUser,
    customFolders,
    driveAccessToken,
    driveBasePath,
    driveEmail,
    driveNeedsFullScopeConsentRef,
    driveSyncedFoldersRef,
    driveSyncingAll,
    invalidateDriveToken,
    isNotebookDriveSynced,
    isSimulating,
    lastSyncedJsonMapRef,
    markFolderDriveSynced,
    markNotebookDriveSynced,
    notebooks,
    pushDriveSyncMetaToCloud,
    pushNotebookToCloudTracked,
    rejectedDriveTokensRef,
    rulersByPageId,
    saveDriveCredentials,
    setActiveDriveUploadingNbId,
    setDriveOfflineLinked,
    setDriveSyncProgressText,
    setLastDriveAutoSyncAt,
    setLastDrivePdfLink,
    setSyncStatus,
    setSyncingDriveFolderPath,
    setUpgradeModalContext,
    showToast,
    simCanvasRef,
    simCircuitSwitchClosed,
    simFlowDirection,
    simShowDarkWireTrack,
    simShowElectrons,
    syncingDriveFolderPath
  } = ctx;

  const handleSyncFolderTreeToGoogleDrive = async (
      rawFolderPath: string,
      resumeOpts?: {
        completedFolderPaths?: string[];
        completedNotebookIds?: string[];
        isAutoResume?: boolean;
      }
    ) => {
      const PENDING_SYNC_KEY = 'bestnotes_pending_drive_folder_sync_v1';
      const isAutoResume = Boolean(resumeOpts?.isAutoResume);
      if (!canUseGoogleDriveSyncRef.current) {
        if (!isAutoResume) {
          setUpgradeModalContext({
            reason: 'drive_sync',
            featureLabel: 'Google Drive Sync (PDF)',
            currentValue: activePlan?.name || 'Επισκέπτης',
            limitValue: 'PLUS / ULTRA',
          });
        }
        return;
      }
      const normFolder = (p: string) =>
        (p || '')
          .split('/')
          .map((s) => s.trim())
          .filter(Boolean)
          .join('/');
      const targetRootPath = normFolder(rawFolderPath);
      if (!targetRootPath) return;
      const folderShortName = targetRootPath.split('/').pop() || targetRootPath;
      if ((syncingDriveFolderPath && !isAutoResume) || driveSyncingAll) return;

      let token = driveAccessToken;
      if (!token) {
        try {
          token =
            localStorage.getItem('bestnotes_drive_token_v3') ||
            localStorage.getItem('bestnotes_drive_token_v1') ||
            null;
        } catch {
          // ignore
        }
      }
      if (token && rejectedDriveTokensRef.current.has(token)) {
        token = null;
      }
      const hintEmail = driveEmail || currentUser?.email || null;

      if (!token && !driveNeedsFullScopeConsentRef.current) {
        const silent = await refreshGoogleDriveTokenSilently(false);
        if (silent?.accessToken) {
          token = silent.accessToken;
          setDriveOfflineLinked(true);
          saveDriveCredentials(silent.accessToken, silent.email || hintEmail);
        }
      }

      if (!token) {
        if (isAutoResume) {
          try {
            localStorage.removeItem(PENDING_SYNC_KEY);
          } catch {
            // ignore
          }
          setSyncingDriveFolderPath(null);
          return;
        }
        try {
          showToast(`🔄 Σύνδεση με το Google Drive (${hintEmail || ''})...`);
          const refreshed = await signInToGoogleDrive(
            hintEmail,
            driveNeedsFullScopeConsentRef.current
          );
          driveNeedsFullScopeConsentRef.current = false;
          if (refreshed.offlineLinked) setDriveOfflineLinked(true);
          token = refreshed.accessToken;
          saveDriveCredentials(refreshed.accessToken, refreshed.email || refreshed.displayName);
        } catch (authErr: any) {
          console.warn('Google Drive auth error:', authErr);
          showToast(`⚠️ Google Drive: Απαιτείται έγκριση (${authErr?.message || 'Ακυρώθηκε'})`);
          setSyncingDriveFolderPath(null);
          return;
        }
      }

      const deletedPaths = new Set<string>(
        customFolders
          .filter((cf: any) => cf.deleted)
          .map((cf: any) => normFolder(cf.name))
          .filter(Boolean)
      );
      const isDeletedOrInsideDeleted = (normP: string) => {
        if (!normP) return false;
        for (const delP of deletedPaths) {
          if (normP === delP || normP.startsWith(`${delP}/`)) return true;
        }
        return false;
      };

      const allFolderPathsSet = new Set<string>([targetRootPath]);
      const addMatchingHierarchy = (rawP: string) => {
        const norm = normFolder(rawP);
        if (!norm) return;
        if (norm !== targetRootPath && !norm.startsWith(`${targetRootPath}/`)) return;
        if (isDeletedOrInsideDeleted(norm)) return;
        const parts = norm.split('/');
        const rootDepth = targetRootPath.split('/').length;
        let acc = parts.slice(0, rootDepth).join('/');
        allFolderPathsSet.add(acc);
        for (let i = rootDepth; i < parts.length; i++) {
          acc = `${acc}/${parts[i]}`;
          if (!isDeletedOrInsideDeleted(acc)) {
            allFolderPathsSet.add(acc);
          }
        }
      };

      const deletedDriveFolders = new Set<string>();
      for (const cf of customFolders) {
        if (cf.deleted) {
          deletedDriveFolders.add(normFolder(cf.name));
        } else {
          addMatchingHierarchy(cf.name);
        }
      }
      for (const nb of notebooks) {
        const nbFolderNorm = normFolder(nb.folder || '');
        if (nbFolderNorm) {
          addMatchingHierarchy(nbFolderNorm);
        }
        if (nb.folderStyles && typeof nb.folderStyles === 'object' && nbFolderNorm) {
          for (const stPath of Object.keys(nb.folderStyles)) {
            const normSt = normFolder(stPath);
            if (
              normSt &&
              !deletedDriveFolders.has(normSt) &&
              (nbFolderNorm === normSt || nbFolderNorm.startsWith(`${normSt}/`))
            ) {
              addMatchingHierarchy(normSt);
            }
          }
        }
      }

      const allFolderPaths = Array.from(allFolderPathsSet).sort(
        (a, b) => a.split('/').length - b.split('/').length || a.localeCompare(b, 'el')
      );
      const subfolderPathsCount = Math.max(0, allFolderPaths.length - 1);

      const folderNotebooks = notebooks.filter((n) => {
        const nf = normFolder(n.folder || '');
        return nf === targetRootPath || nf.startsWith(`${targetRootPath}/`);
      });

      const effBase = driveBasePath.trim();
      const foldersToEnsure = allFolderPaths.filter(
        (fp) => driveSyncedFoldersRef.current[fp] !== effBase
      );
      const changedFolderNotebooks = folderNotebooks.filter(
        (nb) => !isNotebookDriveSynced(nb, effBase)
      );
      const alreadySyncedNotesCount = folderNotebooks.length - changedFolderNotebooks.length;

      // Fast path: if all subfolders and all files in this folder have ZERO changes since last Drive sync, skip re-uploading!
      if (foldersToEnsure.length === 0 && changedFolderNotebooks.length === 0) {
        try {
          localStorage.removeItem(PENDING_SYNC_KEY);
        } catch {
          // ignore
        }
        setSyncingDriveFolderPath(null);
        setSyncStatus('synced');
        showToast(
          `✅ Ο φάκελος «${folderShortName}» είναι ήδη πλήρως ενημερωμένος στο Google Drive (${alreadySyncedNotesCount} αρχεία χωρίς νέες αλλαγές)!`
        );
        return;
      }

      const completedFolderPathsSet = new Set<string>(resumeOpts?.completedFolderPaths || []);
      const completedNotebookIdsSet = new Set<string>(resumeOpts?.completedNotebookIds || []);
      const persistCheckpoint = () => {
        try {
          localStorage.setItem(
            PENDING_SYNC_KEY,
            JSON.stringify({
              folderPath: targetRootPath,
              completedFolderPaths: Array.from(completedFolderPathsSet),
              completedNotebookIds: Array.from(completedNotebookIdsSet),
              updatedAt: Date.now(),
            })
          );
        } catch {
          // ignore
        }
      };

      setSyncingDriveFolderPath(targetRootPath);
      setSyncStatus('syncing');
      persistCheckpoint();
      if (!isAutoResume) {
        clearDriveFolderResolutionCache();
      }
      showToast(
        isAutoResume
          ? `🔄 Συνέχιση συγχρονισμού αλλαγών φακέλου «${folderShortName}» με το Google Drive...`
          : changedFolderNotebooks.length > 0 && alreadySyncedNotesCount > 0
          ? `🔄 Συγχρονισμός μόνο των ${changedFolderNotebooks.length} αρχείων με αλλαγές στον φάκελο «${folderShortName}»...`
          : `🔄 Συγχρονισμός φακέλου «${folderShortName}» (υποφάκελοι & περιεχόμενα) με το Google Drive...`
      );
      // Yield one frame so the red spinning sync arrows render immediately before PDF canvas work begins
      await new Promise<void>((resolve) =>
        window.requestAnimationFrame(() => window.setTimeout(resolve, 0))
      );

      try {
        let rootDriveFolderLink: string | undefined;
        let rootTargetPathDisplay = targetRootPath;

        // 1. Ensure ONLY unsynced folders/subfolders (plus root path if needed) exist in Google Drive
        const folderQueue = foldersToEnsure.includes(targetRootPath)
          ? foldersToEnsure
          : foldersToEnsure.length > 0
          ? [targetRootPath, ...foldersToEnsure]
          : [];
        for (let i = 0; i < folderQueue.length; i++) {
          const fPath = folderQueue[i];
          if (fPath !== targetRootPath && completedFolderPathsSet.has(fPath)) {
            continue;
          }
          const subLabel =
            fPath === targetRootPath ? folderShortName : fPath.slice(targetRootPath.length + 1);
          setDriveSyncProgressText(
            `Φάκελος ${i + 1}/${folderQueue.length}: «${subLabel}»...`
          );
          let folderRes;
          try {
            folderRes = await syncDriveFolderStructureToGoogleDrive(token, fPath, driveBasePath);
          } catch (innerErr: any) {
            if (
              innerErr?.message === 'DRIVE_TOKEN_EXPIRED' ||
              innerErr?.message === 'DRIVE_SCOPE_MISSING'
            ) {
              if (innerErr?.message === 'DRIVE_SCOPE_MISSING') {
                driveNeedsFullScopeConsentRef.current = true;
              }
              invalidateDriveToken(token);
              let recoveredSilently = false;
              if (innerErr?.message === 'DRIVE_TOKEN_EXPIRED') {
                const silent = await refreshGoogleDriveTokenSilently(true);
                if (silent?.accessToken) {
                  token = silent.accessToken;
                  setDriveOfflineLinked(true);
                  saveDriveCredentials(silent.accessToken, silent.email || hintEmail);
                  try {
                    folderRes = await syncDriveFolderStructureToGoogleDrive(token, fPath, driveBasePath);
                    recoveredSilently = true;
                  } catch {
                    recoveredSilently = false;
                  }
                }
              }
              if (!recoveredSilently) {
                try {
                  const refreshed = await signInToGoogleDrive(
                    hintEmail,
                    innerErr?.message === 'DRIVE_SCOPE_MISSING'
                  );
                  driveNeedsFullScopeConsentRef.current = false;
                  if (refreshed.offlineLinked) setDriveOfflineLinked(true);
                  token = refreshed.accessToken;
                  saveDriveCredentials(refreshed.accessToken, refreshed.email || refreshed.displayName);
                  folderRes = await syncDriveFolderStructureToGoogleDrive(token, fPath, driveBasePath);
                } catch {
                  showToast('⚠️ Google Drive: Η άδεια PDF έληξε');
                  break;
                }
              }
            } else {
              throw innerErr;
            }
          }
          markFolderDriveSynced(fPath, driveBasePath);
          completedFolderPathsSet.add(fPath);
          persistCheckpoint();
          if (fPath === targetRootPath && folderRes) {
            rootDriveFolderLink = folderRes.folderWebViewLink;
            rootTargetPathDisplay = folderRes.targetPathDisplay;
          }
        }

        // 2. Sync ONLY notebooks that have changes (or have never been synced yet) as PDFs to Google Drive
        const batchPdfOpts = {
          activePageId: activePage?.id,
          liveSimCanvas: simCanvasRef.current,
          rulersByPageId,
          isCircuitSimulating: isSimulating,
          circuitSwitchClosed: simCircuitSwitchClosed,
          circuitShowElectrons: simShowElectrons,
          circuitFlowDirection: simFlowDirection,
          circuitShowDarkWireTrack: simShowDarkWireTrack,
        };
        let syncedNotesCount = 0;
        for (let i = 0; i < changedFolderNotebooks.length; i++) {
          const nb = changedFolderNotebooks[i];
          if (completedNotebookIdsSet.has(nb.id) || isNotebookDriveSynced(nb, driveBasePath)) {
            continue;
          }
          setActiveDriveUploadingNbId(nb.id);
          setDriveSyncProgressText(
            `Συγχρονισμός αλλαγών ${i + 1}/${changedFolderNotebooks.length}: «${nb.title}»...`
          );
          await new Promise<void>((resolve) =>
            window.requestAnimationFrame(() => window.setTimeout(resolve, 0))
          );
          if (currentUser) {
            const nbJson = serializeNotebookForFirestore(nb);
            if (lastSyncedJsonMapRef.current.get(nb.id) !== nbJson) {
              pushNotebookToCloudTracked(currentUser.uid, nb, nbJson);
            }
          }
          try {
            const upRes = await syncNotebookPdfToGoogleDrive(
              token,
              nb,
              nb.id === activeNotebook.id ? batchPdfOpts : { ...batchPdfOpts, liveSimCanvas: null },
              driveBasePath
            );
            if (!rootDriveFolderLink && upRes?.folderWebViewLink) {
              rootDriveFolderLink = upRes.folderWebViewLink;
              rootTargetPathDisplay = upRes.targetPathDisplay;
            }
            markNotebookDriveSynced(nb, driveBasePath);
            completedNotebookIdsSet.add(nb.id);
            persistCheckpoint();
            syncedNotesCount++;
          } catch (innerErr: any) {
            if (
              innerErr?.message === 'DRIVE_TOKEN_EXPIRED' ||
              innerErr?.message === 'DRIVE_SCOPE_MISSING'
            ) {
              if (innerErr?.message === 'DRIVE_SCOPE_MISSING') {
                driveNeedsFullScopeConsentRef.current = true;
              }
              invalidateDriveToken(token);
              let recoveredNoteSilently = false;
              if (innerErr?.message === 'DRIVE_TOKEN_EXPIRED') {
                const silent = await refreshGoogleDriveTokenSilently(true);
                if (silent?.accessToken) {
                  token = silent.accessToken;
                  setDriveOfflineLinked(true);
                  saveDriveCredentials(silent.accessToken, silent.email || hintEmail);
                  try {
                    const retryRes = await syncNotebookPdfToGoogleDrive(
                      token,
                      nb,
                      nb.id === activeNotebook.id ? batchPdfOpts : { ...batchPdfOpts, liveSimCanvas: null },
                      driveBasePath
                    );
                    if (!rootDriveFolderLink && retryRes?.folderWebViewLink) {
                      rootDriveFolderLink = retryRes.folderWebViewLink;
                      rootTargetPathDisplay = retryRes.targetPathDisplay;
                    }
                    markNotebookDriveSynced(nb, driveBasePath);
                    completedNotebookIdsSet.add(nb.id);
                    persistCheckpoint();
                    syncedNotesCount++;
                    recoveredNoteSilently = true;
                  } catch {
                    recoveredNoteSilently = false;
                  }
                }
              }
              if (!recoveredNoteSilently) {
                try {
                  const refreshed = await signInToGoogleDrive(
                    hintEmail,
                    innerErr?.message === 'DRIVE_SCOPE_MISSING'
                  );
                  driveNeedsFullScopeConsentRef.current = false;
                  if (refreshed.offlineLinked) setDriveOfflineLinked(true);
                  token = refreshed.accessToken;
                  saveDriveCredentials(refreshed.accessToken, refreshed.email || refreshed.displayName);
                  const retryRes = await syncNotebookPdfToGoogleDrive(
                    token,
                    nb,
                    nb.id === activeNotebook.id ? batchPdfOpts : { ...batchPdfOpts, liveSimCanvas: null },
                    driveBasePath
                  );
                  if (!rootDriveFolderLink && retryRes?.folderWebViewLink) {
                    rootDriveFolderLink = retryRes.folderWebViewLink;
                    rootTargetPathDisplay = retryRes.targetPathDisplay;
                  }
                  markNotebookDriveSynced(nb, driveBasePath);
                  completedNotebookIdsSet.add(nb.id);
                  persistCheckpoint();
                  syncedNotesCount++;
                } catch {
                  showToast('⚠️ Google Drive: Η άδεια PDF έληξε');
                  break;
                }
              }
            } else {
              console.warn('Drive PDF sync error for notebook:', nb.title, innerErr);
            }
          }
        }

        try {
          localStorage.removeItem(PENDING_SYNC_KEY);
        } catch {
          // ignore
        }
        const nowMs = Date.now();
        setLastDriveAutoSyncAt(nowMs);
        try {
          localStorage.setItem('bestnotes_drive_last_autosync_at_v1', String(nowMs));
        } catch {
          // ignore
        }
        if (rootDriveFolderLink) {
          setLastDrivePdfLink(rootDriveFolderLink);
        }
        setSyncStatus('synced');
        if (alreadySyncedNotesCount > 0) {
          showToast(
            `☁️ Google Drive (${rootTargetPathDisplay}): Ενημερώθηκαν ${syncedNotesCount} ${
              syncedNotesCount === 1 ? 'αρχείο με αλλαγές' : 'αρχεία με αλλαγές'
            } (${alreadySyncedNotesCount} ήδη συγχρονισμένα)!`
          );
        } else {
          const subSummary =
            subfolderPathsCount > 0
              ? `${subfolderPathsCount} ${subfolderPathsCount === 1 ? 'υποφάκελος' : 'υποφάκελοι'} & `
              : '';
          const filesSummary = `${syncedNotesCount} ${
            syncedNotesCount === 1 ? 'αρχείο PDF' : 'αρχεία PDF'
          }`;
          showToast(
            `☁️ Google Drive (${rootTargetPathDisplay}): Συγχρονίστηκε ο φάκελος «${folderShortName}» (${subSummary}${filesSummary})!`
          );
        }
      } catch (err: any) {
        try {
          localStorage.removeItem(PENDING_SYNC_KEY);
        } catch {
          // ignore
        }
        setSyncStatus('dirty');
        showToast(`❌ Σφάλμα συγχρονισμού Google Drive: ${err?.message || 'Άγνωστο σφάλμα'}`);
      } finally {
        setActiveDriveUploadingNbId(null);
        setDriveSyncProgressText('');
        setSyncingDriveFolderPath(null);
        pushDriveSyncMetaToCloud(true);
      }
    };

  return handleSyncFolderTreeToGoogleDrive;
}
