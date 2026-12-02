import type React from "react";
import { ACIDS_NOTEBOOK_ID, BASES_NOTEBOOK_ID, CELL_BIOLOGY_NOTEBOOK_ID, CONDUCTORS_CURRENT_NOTEBOOK_ID, DAVINCI_NOTEBOOK_ID, EINSTEIN_NOTEBOOK_ID, ELECTRICAL_RESISTANCE_NOTEBOOK_ID, ELECTRIC_CIRCUIT_NOTEBOOK_ID, PHOTOSYNTHESIS_NOTEBOOK_ID, VOLCANO_NOTEBOOK_ID, WATER_CHEMISTRY_NOTEBOOK_ID, WATER_PHASES_NOTEBOOK_ID, WATER_PHASE_CHANGES_NOTEBOOK_ID, WEIGHT_NOTEBOOK_ID } from "../../data/seedIds";
import { Notebook } from "../../types/note";
import { refreshGoogleDriveTokenSilently, signInToGoogleDrive } from "../../firebase";
import { syncNotebookPdfToGoogleDrive } from "../../utils/lazyPdfAndDrive";
import type { NotePage } from "../../types/note";

export interface createPerformDrivePdfSyncCtx {
  activeNotebook: Notebook;
  activePage: NotePage;
  notebooks: Notebook[];
  [key: string]: any;
}

export function createPerformDrivePdfSync(ctx: createPerformDrivePdfSyncCtx) {
  const {
    activeLibraryFolder,
    activeNotebook,
    activePage,
    activePlan,
    canUseGoogleDriveSyncRef,
    currentUser,
    driveAccessToken,
    driveBasePath,
    driveEmail,
    driveNeedsFullScopeConsentRef,
    hasPendingDrivePdfSyncRef,
    invalidateDriveToken,
    isNotebookDriveSynced,
    isSimulating,
    markNotebookDriveSynced,
    notebooks,
    performCloudFirestoreSyncNow,
    pushDriveSyncMetaToCloud,
    rejectedDriveTokensRef,
    rulersByPageId,
    saveDriveCredentials,
    secondsToNextDrivePdfSyncRef,
    setActiveDriveUploadingNbId,
    setDriveSyncProgressText,
    setIsDirty,
    setLastDriveAutoSyncAt,
    setLastDrivePdfLink,
    setSecondsToNextSync,
    setSyncStatus,
    setUpgradeModalContext,
    showToast,
    simCanvasRef,
    simCircuitSwitchClosed,
    simFlowDirection,
    simShowDarkWireTrack,
    simShowElectrons,
    viewMode
  } = ctx;

  const performDrivePdfSync = async (
      showFeedback = true,
      overrideToken?: string,
      overrideNotebook?: Notebook,
      forceDrivePrompt = false
    ) => {
      if (!currentUser) {
        if (showFeedback) {
          setUpgradeModalContext({
            reason: 'drive_sync',
            featureLabel: 'Google Drive Sync (PDF)',
            currentValue: 'Επισκέπτης',
            limitValue: 'PLUS / ULTRA',
          });
        }
        return;
      }

      if (!canUseGoogleDriveSyncRef.current) {
        if (showFeedback) {
          setUpgradeModalContext({
            reason: 'drive_sync',
            featureLabel: 'Google Drive Sync (PDF)',
            currentValue: activePlan?.name || 'FREE',
            limitValue: 'PLUS / ULTRA',
          });
        }
        return;
      }

      // Sync only genuinely newer local notebooks to Cloud Firestore when Cloud Sync is triggered!
      performCloudFirestoreSyncNow();

      let token = overrideToken ?? driveAccessToken;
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
      const targetNb = overrideNotebook ?? activeNotebook;
      const hintEmail = driveEmail || currentUser.email || null;

      if (!token) {
        // First attempt 100% silent server-side refresh_token exchange (works in background too — 0 popups!)
        if (!driveNeedsFullScopeConsentRef.current) {
          const silent = await refreshGoogleDriveTokenSilently(false);
          if (silent?.accessToken) {
            token = silent.accessToken;
            saveDriveCredentials(silent.accessToken, silent.email || hintEmail);
          }
        }
      }

      if (!token) {
        if (showFeedback) {
          try {
            showToast(`🔄 Σύνδεση με το Google Drive (${hintEmail || ''})...`);
            const refreshed = await signInToGoogleDrive(
              hintEmail,
              driveNeedsFullScopeConsentRef.current
            );
            driveNeedsFullScopeConsentRef.current = false;
            token = refreshed.accessToken;
            saveDriveCredentials(refreshed.accessToken, refreshed.email || refreshed.displayName);
          } catch (authErr: any) {
            showToast(`⚠️ Google Drive: Απαιτείται έγκριση (${authErr?.message || 'Ακυρώθηκε'})`);
            setSyncStatus('dirty');
            return;
          }
        } else {
          performCloudFirestoreSyncNow();
          setSyncStatus('synced');
          setIsDirty(false);
          setSecondsToNextSync(20);
          return;
        }
      }

      setSyncStatus('syncing');
      const pdfExportOpts = {
        activePageId: activePage?.id,
        liveSimCanvas: simCanvasRef.current,
        rulersByPageId,
        isCircuitSimulating: isSimulating,
        circuitSwitchClosed: simCircuitSwitchClosed,
        circuitShowElectrons: simShowElectrons,
        circuitFlowDirection: simFlowDirection,
        circuitShowDarkWireTrack: simShowDarkWireTrack,
      };

      const seededIds = new Set<string>([
        VOLCANO_NOTEBOOK_ID,
        PHOTOSYNTHESIS_NOTEBOOK_ID,
        ACIDS_NOTEBOOK_ID,
        BASES_NOTEBOOK_ID,
        WEIGHT_NOTEBOOK_ID,
        WATER_PHASES_NOTEBOOK_ID,
        DAVINCI_NOTEBOOK_ID,
        EINSTEIN_NOTEBOOK_ID,
        WATER_CHEMISTRY_NOTEBOOK_ID,
        WATER_PHASE_CHANGES_NOTEBOOK_ID,
        CELL_BIOLOGY_NOTEBOOK_ID,
        ELECTRICAL_RESISTANCE_NOTEBOOK_ID,
        ELECTRIC_CIRCUIT_NOTEBOOK_ID,
        CONDUCTORS_CURRENT_NOTEBOOK_ID,
      ]);

      const normFolder = (p: string) =>
        (p || '')
          .split('/')
          .map((s) => s.trim())
          .filter(Boolean)
          .join('/');
      const currentLibFolder = viewMode === 'library' ? normFolder(activeLibraryFolder || '') : '';
      const folderNotebooksToSync =
        !overrideNotebook && forceDrivePrompt && currentLibFolder
          ? notebooks.filter((n) => {
              const nf = normFolder(n.folder || '');
              return nf === currentLibFolder || nf.startsWith(`${currentLibFolder}/`);
            })
          : [];

      // Also always include non-seeded user school class notebooks (e.g. inside "Γυμνάσιο Αρναίας/Γ2", "Α1", "Β1", "Β2", "Γ1")
      // when the user clicks the sync button so class folders like Γ2 are ALWAYS kept in sync!
      const userSchoolClassNotebooks =
        !overrideNotebook && forceDrivePrompt
          ? notebooks.filter((n) => {
              if (seededIds.has(n.id)) return false;
              const nf = normFolder(n.folder || '');
              return nf.length > 0 && !nf.endsWith('Γενικά');
            })
          : [];

      const combinedTargetMap = new Map<string, Notebook>();
      for (const nbItem of folderNotebooksToSync) {
        combinedTargetMap.set(nbItem.id, nbItem);
      }
      for (const nbItem of userSchoolClassNotebooks) {
        combinedTargetMap.set(nbItem.id, nbItem);
      }
      if (combinedTargetMap.size === 0 || viewMode !== 'library') {
        combinedTargetMap.set(targetNb.id, targetNb);
      }
      const allCombinedTargets = Array.from(combinedTargetMap.values());
      // Only export & upload notebooks that actually changed since their last Google Drive sync
      // (unless overrideNotebook was explicitly clicked on a single note card)
      const targetsToSync = overrideNotebook
        ? allCombinedTargets
        : allCombinedTargets.filter((nbItem) => !isNotebookDriveSynced(nbItem, driveBasePath));

      if (targetsToSync.length === 0) {
        setSyncStatus('synced');
        setIsDirty(false);
        setSecondsToNextSync(20);
        secondsToNextDrivePdfSyncRef.current = 1800;
        hasPendingDrivePdfSyncRef.current = false;
        if (showFeedback) {
          showToast(
            `✅ Όλα τα αρχεία είναι ήδη ενημερωμένα στο Google Drive (καμία νέα αλλαγή)!`
          );
        }
        return;
      }

      try {
        let lastRes: Awaited<ReturnType<typeof syncNotebookPdfToGoogleDrive>> | null = null;
        for (let i = 0; i < targetsToSync.length; i++) {
          const nbItem = targetsToSync[i];
          setActiveDriveUploadingNbId(nbItem.id);
          if (targetsToSync.length > 1) {
            setDriveSyncProgressText(
              `Συγχρονισμός αλλαγών ${i + 1}/${targetsToSync.length}: «${nbItem.title}»...`
            );
          }
          const res = await syncNotebookPdfToGoogleDrive(
            token,
            nbItem,
            nbItem.id === activeNotebook.id ? pdfExportOpts : { ...pdfExportOpts, liveSimCanvas: null },
            driveBasePath
          );
          markNotebookDriveSynced(nbItem, driveBasePath);
          if (
            !lastRes ||
            (currentLibFolder && normFolder(nbItem.folder || '') === currentLibFolder) ||
            (viewMode !== 'library' && nbItem.id === activeNotebook.id)
          ) {
            lastRes = res;
          }
        }
        setActiveDriveUploadingNbId(null);
        setDriveSyncProgressText('');
        setSyncStatus('synced');
        setIsDirty(false);
        setSecondsToNextSync(20);
        secondsToNextDrivePdfSyncRef.current = 1800;
        hasPendingDrivePdfSyncRef.current = false;
        const nowMs = Date.now();
        setLastDriveAutoSyncAt(nowMs);
        try {
          localStorage.setItem('bestnotes_drive_last_autosync_at_v1', String(nowMs));
        } catch {
          // ignore
        }
        if (lastRes) {
          const linkToSave =
            targetsToSync.length > 1
              ? lastRes.folderWebViewLink || lastRes.webViewLink
              : lastRes.webViewLink || lastRes.folderWebViewLink;
          if (linkToSave) {
            setLastDrivePdfLink(linkToSave);
          }
          if (showFeedback) {
            if (targetsToSync.length > 1) {
              showToast(
                `☁️ Google Drive (${lastRes.targetPathDisplay}): Συγχρονίστηκαν ${targetsToSync.length} PDF (${targetsToSync
                  .map((n) => `«${n.title}»`)
                  .join(', ')})!`
              );
            } else {
              showToast(
                `☁️ Google Drive (${lastRes.targetPathDisplay}): Αποθηκεύτηκε ως «${lastRes.pdfFileName}»!`
              );
            }
          }
        }
      } catch (err: any) {
        setActiveDriveUploadingNbId(null);
        setDriveSyncProgressText('');
        if (err?.message === 'DRIVE_TOKEN_EXPIRED' || err?.message === 'DRIVE_SCOPE_MISSING') {
          if (err?.message === 'DRIVE_SCOPE_MISSING') {
            driveNeedsFullScopeConsentRef.current = true;
          }
          invalidateDriveToken(token);

          // Try 100% silent server-side refresh FIRST (works even in background auto-sync with 0 popups!)
          if (err?.message === 'DRIVE_TOKEN_EXPIRED') {
            const silent = await refreshGoogleDriveTokenSilently(true);
            if (silent?.accessToken) {
              saveDriveCredentials(silent.accessToken, silent.email || hintEmail);
              try {
                let retryRes: Awaited<ReturnType<typeof syncNotebookPdfToGoogleDrive>> | null = null;
                for (const nbItem of targetsToSync) {
                  setActiveDriveUploadingNbId(nbItem.id);
                  retryRes = await syncNotebookPdfToGoogleDrive(
                    silent.accessToken,
                    nbItem,
                    nbItem.id === activeNotebook.id
                      ? pdfExportOpts
                      : { ...pdfExportOpts, liveSimCanvas: null },
                    driveBasePath
                  );
                  markNotebookDriveSynced(nbItem, driveBasePath);
                }
                setActiveDriveUploadingNbId(null);
                setSyncStatus('synced');
                setIsDirty(false);
                setSecondsToNextSync(20);
                secondsToNextDrivePdfSyncRef.current = 1800;
                hasPendingDrivePdfSyncRef.current = false;
                if (retryRes?.folderWebViewLink) setLastDrivePdfLink(retryRes.folderWebViewLink);
                if (showFeedback) {
                  showToast(
                    targetsToSync.length === 1
                      ? `☁️ Google Drive: Συγχρονίστηκε το PDF «${targetsToSync[0].title}»!`
                      : `☁️ Google Drive: Συγχρονίστηκαν ${targetsToSync.length} αρχεία PDF!`
                  );
                }
                return;
              } catch {
                setActiveDriveUploadingNbId(null);
              }
            }
          }

          setSyncStatus('synced');
          setIsDirty(false);
          setSecondsToNextSync(20);
          if (showFeedback) {
            try {
              const refreshed = await signInToGoogleDrive(
                hintEmail,
                err?.message === 'DRIVE_SCOPE_MISSING'
              );
              driveNeedsFullScopeConsentRef.current = false;
              saveDriveCredentials(refreshed.accessToken, refreshed.email || refreshed.displayName);
              let retryRes: Awaited<ReturnType<typeof syncNotebookPdfToGoogleDrive>> | null = null;
              for (const nbItem of targetsToSync) {
                setActiveDriveUploadingNbId(nbItem.id);
                retryRes = await syncNotebookPdfToGoogleDrive(
                  refreshed.accessToken,
                  nbItem,
                  nbItem.id === activeNotebook.id ? pdfExportOpts : { ...pdfExportOpts, liveSimCanvas: null },
                  driveBasePath
                );
                markNotebookDriveSynced(nbItem, driveBasePath);
              }
              setActiveDriveUploadingNbId(null);
              setSyncStatus('synced');
              setIsDirty(false);
              setSecondsToNextSync(20);
              secondsToNextDrivePdfSyncRef.current = 1800;
              hasPendingDrivePdfSyncRef.current = false;
              if (retryRes?.folderWebViewLink) setLastDrivePdfLink(retryRes.folderWebViewLink);
              showToast(
                targetsToSync.length === 1
                  ? `☁️ Google Drive: Συγχρονίστηκε το PDF «${targetsToSync[0].title}»!`
                  : `☁️ Google Drive: Συγχρονίστηκαν ${targetsToSync.length} αρχεία PDF!`
              );
              return;
            } catch {
              showToast('⚠️ Google Drive: Η άδεια PDF έληξε');
            }
          }
          return;
        } else {
          setSyncStatus('dirty');
          if (showFeedback) {
            showToast(`❌ Σφάλμα συγχρονισμού Google Drive: ${err?.message || 'Άγνωστο σφάλμα'}`);
          }
        }
      } finally {
        pushDriveSyncMetaToCloud(true);
      }
    };

  return performDrivePdfSync;
}
