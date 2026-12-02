import type React from "react";
import { ACIDS_NOTEBOOK_ID, BASES_NOTEBOOK_ID, CELL_BIOLOGY_NOTEBOOK_ID, CONDUCTORS_CURRENT_NOTEBOOK_ID, DAVINCI_NOTEBOOK_ID, EINSTEIN_NOTEBOOK_ID, ELECTRICAL_RESISTANCE_NOTEBOOK_ID, ELECTRIC_CIRCUIT_NOTEBOOK_ID, PHOTOSYNTHESIS_NOTEBOOK_ID, VOLCANO_NOTEBOOK_ID, WATER_CHEMISTRY_NOTEBOOK_ID, WATER_PHASES_NOTEBOOK_ID, WATER_PHASE_CHANGES_NOTEBOOK_ID, WEIGHT_NOTEBOOK_ID } from "../../data/seedIds";
import { isShowcaseNotebook } from "../storage";
import { refreshGoogleDriveTokenSilently, signInToGoogleDrive } from "../../firebase";
import { syncNotebookPdfToGoogleDrive } from "../../utils/lazyPdfAndDrive";
import type { NotePage, Notebook } from "../../types/note";

export interface createPerformAllNotebooksDrivePdfSyncCtx {
  activeNotebook: Notebook;
  activePage: NotePage;
  notebooks: Notebook[];
  [key: string]: any;
}

export function createPerformAllNotebooksDrivePdfSync(ctx: createPerformAllNotebooksDrivePdfSyncCtx) {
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
    isAdminUserRef,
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
    setDriveSyncingAll,
    setIsDirty,
    setLastDriveAutoSyncAt,
    setLastDrivePdfLink,
    setSecondsToNextSync,
    setSyncStatus,
    setUpgradeModalContext,
    showToast,
    simCircuitSwitchClosed,
    simFlowDirection,
    simShowDarkWireTrack,
    simShowElectrons,
    viewMode
  } = ctx;

  const performAllNotebooksDrivePdfSync = async (overrideToken?: string, silentBackground = false) => {
      if (!canUseGoogleDriveSyncRef.current) {
        if (!silentBackground) {
          setUpgradeModalContext({
            reason: 'drive_sync',
            featureLabel: 'Google Drive Sync (PDF)',
            currentValue: activePlan?.name || 'Επισκέπτης',
            limitValue: 'PLUS / ULTRA',
          });
        }
        return;
      }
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
      const hintEmail = driveEmail || currentUser?.email || null;

      if (!token && !driveNeedsFullScopeConsentRef.current) {
        const silent = await refreshGoogleDriveTokenSilently(false);
        if (silent?.accessToken) {
          token = silent.accessToken;
          saveDriveCredentials(silent.accessToken, silent.email || hintEmail);
        }
      }

      if (!token) {
        if (!silentBackground) {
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
            setDriveSyncingAll(false);
            return;
          }
        } else {
          performCloudFirestoreSyncNow();
          setSyncStatus('synced');
          setDriveSyncingAll(false);
          return;
        }
      }
      setDriveSyncingAll(true);
      setSyncStatus('syncing');
      try {
        let syncedCount = 0;
        let lastLink: string | undefined;
        const batchPdfOpts = {
          activePageId: activePage?.id,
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

        // Sort notebooks so the currently viewed Library folder (e.g. Γ2) & user school folders sync FIRST,
        // and heavy seeded demo notebooks sync last! Never upload read-only public showcase demos to a non-admin's Drive.
        const driveEligibleNotebooks = notebooks.filter(
          (n) => isAdminUserRef.current || !isShowcaseNotebook(n)
        );
        const prioritizedNotebooks = [...driveEligibleNotebooks].sort((a, b) => {
          const aInCur =
            currentLibFolder &&
            (normFolder(a.folder || '') === currentLibFolder ||
              normFolder(a.folder || '').startsWith(`${currentLibFolder}/`))
              ? 1
              : 0;
          const bInCur =
            currentLibFolder &&
            (normFolder(b.folder || '') === currentLibFolder ||
              normFolder(b.folder || '').startsWith(`${currentLibFolder}/`))
              ? 1
              : 0;
          if (aInCur !== bInCur) return bInCur - aInCur;
          const aSeeded = seededIds.has(a.id) ? 1 : 0;
          const bSeeded = seededIds.has(b.id) ? 1 : 0;
          if (aSeeded !== bSeeded) return aSeeded - bSeeded;
          if (a.id === activeNotebook.id) return -1;
          if (b.id === activeNotebook.id) return 1;
          return 0;
        });

        const changedNotebooksOnly = prioritizedNotebooks.filter(
          (nb) => !isNotebookDriveSynced(nb, driveBasePath)
        );
        const alreadyUpToDateCount = prioritizedNotebooks.length - changedNotebooksOnly.length;

        if (changedNotebooksOnly.length === 0) {
          setSyncStatus('synced');
          setIsDirty(false);
          if (!silentBackground) {
            showToast(
              `✅ Όλες οι σημειώσεις (${alreadyUpToDateCount}) είναι ήδη ενημερωμένες στο Google Drive!`
            );
          }
          return;
        }

        for (let i = 0; i < changedNotebooksOnly.length; i++) {
          const nb = changedNotebooksOnly[i];
          setActiveDriveUploadingNbId(nb.id);
          setDriveSyncProgressText(
            `Συγχρονισμός αλλαγών ${i + 1}/${changedNotebooksOnly.length}: «${nb.title}»...`
          );
          let res;
          try {
            res = await syncNotebookPdfToGoogleDrive(token, nb, batchPdfOpts, driveBasePath);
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
                  saveDriveCredentials(silent.accessToken, silent.email || hintEmail);
                  try {
                    res = await syncNotebookPdfToGoogleDrive(token, nb, batchPdfOpts, driveBasePath);
                    recoveredSilently = true;
                  } catch {
                    recoveredSilently = false;
                  }
                }
              }
              if (!recoveredSilently) {
                if (!silentBackground) {
                  try {
                    const refreshed = await signInToGoogleDrive(
                      hintEmail,
                      innerErr?.message === 'DRIVE_SCOPE_MISSING'
                    );
                    driveNeedsFullScopeConsentRef.current = false;
                    token = refreshed.accessToken;
                    saveDriveCredentials(
                      refreshed.accessToken,
                      refreshed.email || refreshed.displayName
                    );
                    res = await syncNotebookPdfToGoogleDrive(token, nb, batchPdfOpts, driveBasePath);
                  } catch {
                    showToast('⚠️ Google Drive: Η άδεια PDF έληξε');
                    break;
                  }
                } else {
                  break;
                }
              }
            } else {
              console.warn('Drive PDF sync error for notebook:', nb.title, innerErr);
              continue;
            }
          }
          markNotebookDriveSynced(nb, driveBasePath);
          syncedCount++;
          if (
            currentLibFolder &&
            normFolder(nb.folder || '') === currentLibFolder &&
            res?.folderWebViewLink
          ) {
            lastLink = res.folderWebViewLink;
          } else if (nb.id === activeNotebook.id && (res?.webViewLink || res?.folderWebViewLink) && !lastLink) {
            lastLink = res.webViewLink || res.folderWebViewLink;
          }
        }
        setActiveDriveUploadingNbId(null);
        setDriveSyncProgressText('');
        const nowMs = Date.now();
        setLastDriveAutoSyncAt(nowMs);
        try {
          localStorage.setItem('bestnotes_drive_last_autosync_at_v1', String(nowMs));
        } catch {
          // ignore
        }
        if (lastLink) setLastDrivePdfLink(lastLink);
        setSyncStatus('synced');
        setIsDirty(false);
        setSecondsToNextSync(20);
        secondsToNextDrivePdfSyncRef.current = 1800;
        hasPendingDrivePdfSyncRef.current = false;
        if (!silentBackground) {
          showToast(
            alreadyUpToDateCount > 0
              ? `☁️ Google Drive: Συγχρονίστηκαν ${syncedCount} σημειώσεις με αλλαγές (${alreadyUpToDateCount} ήδη ενημερωμένες)!`
              : `☁️ Συγχρονίστηκαν ${syncedCount} σημειώσεις & υποφάκελοι σε PDF στο Google Drive (${driveBasePath})!`
          );
        }
      } catch (err: any) {
        setActiveDriveUploadingNbId(null);
        setDriveSyncProgressText('');
        setSyncStatus('dirty');
        if (!silentBackground) {
          showToast(`❌ Σφάλμα συγχρονισμού Google Drive: ${err?.message || 'Άγνωστο σφάλμα'}`);
        }
      } finally {
        setActiveDriveUploadingNbId(null);
        setDriveSyncProgressText('');
        setDriveSyncingAll(false);
        pushDriveSyncMetaToCloud(true);
      }
    };

  return performAllNotebooksDrivePdfSync;
}
