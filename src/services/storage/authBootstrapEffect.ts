import type React from "react";
import { ACTIVE_NOTEBOOK_STORAGE_KEY, AUTH_FLAG_STORAGE_KEY, AUTH_UID_STORAGE_KEY, CUSTOM_FOLDERS_STORAGE_KEY, LIBRARY_CACHE_STORAGE_KEY, RECENT_SHELF_CACHE_KEY, SHAPE_LIBRARY_STORAGE_KEY, STORAGE_KEY, UI_SESSION_STORAGE_KEY, getNotebookContentScore, isShowcaseNotebook, loadCustomFoldersFromIndexedDB, loadNotebooksFromIndexedDB, saveLibraryShelfCache } from "./";
import { CustomFolderMeta, Notebook } from "../../types/note";
import { loadFirebase } from "../firebaseLazy";

export interface runAuthBootstrapEffectCtx {
  setDeletedCloudNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
  setOpenNotebookIds: React.Dispatch<React.SetStateAction<string[]>>;
  [key: string]: any;
}

export function runAuthBootstrapEffect(ctx: runAuthBootstrapEffectCtx): void | (() => void) {
  const {
    activeDrawingPageIndexRef,
    allRemotePrimaryIdsRef,
    buildFreshShowcaseClones,
    customFoldersRef,
    explicitLandingNavRef,
    hasCompletedInitialCloudLoadRef,
    hasLoadedIndexedDbRef,
    hasReceivedCloudFoldersRef,
    initialSession,
    isTvReceiverModeRef,
    localDeletedNotebooksRef,
    panRef,
    remoteDeletedIdsRef,
    setActiveLibraryFolder,
    setActiveNotebookId,
    setActivePageIndex,
    setCloudInitialLoaded,
    setCurrentUser,
    setCustomFolders,
    setDeletedCloudNotebooks,
    setIsAuthResolved,
    setIsIndexedDbLoaded,
    setNotebooks,
    setOpenNotebookIds,
    setPan,
    setShapeLibrary,
    setViewMode,
    setZoom,
    zoomRef,
    createDefaultBlankNotebooks,
    createDefaultFolders,
    ensureGymnasioArnaiasSubfolders,
    mergeCustomFoldersNewest,
    repairNotebookPagesAndMetrisiMazas
  } = ctx;

    let cancelled = false;
    let authResolvedOnce = false;
    let unsubAuth: (() => void) | null = null;

    const triggerOfflineLocalHydration = () => {
      if (cancelled || authResolvedOnce) return;
      if (isTvReceiverModeRef.current || ctx.isExternalStudentViewerRef?.current) {
        setIsAuthResolved(true);
        return;
      }
      setIsAuthResolved(true);
      hasCompletedInitialCloudLoadRef.current = true;
      setCloudInitialLoaded(true);
      let cachedUid = '';
      try {
        cachedUid = localStorage.getItem(AUTH_UID_STORAGE_KEY) || '';
      } catch {
        // ignore
      }
      if (!cachedUid) {
        hasLoadedIndexedDbRef.current = true;
        setIsIndexedDbLoaded(true);
        return;
      }
      void loadNotebooksFromIndexedDB(cachedUid)
        .then((idbNbs) => {
          if (cancelled || authResolvedOnce || !idbNbs || idbNbs.length === 0) return;
          const cleanIdb = idbNbs
            .filter((n) => !(n.id === 'nb-blank-1' && getNotebookContentScore(n) === 0))
            .map((n) => repairNotebookPagesAndMetrisiMazas(n).nb);
          if (cleanIdb.length > 0) {
            setNotebooks((prev) => {
              const existingShowcase = prev.filter((n) => isShowcaseNotebook(n));
              const showcaseToKeep =
                existingShowcase.length > 0 ? existingShowcase : buildFreshShowcaseClones();
              return [...cleanIdb.filter((n) => !isShowcaseNotebook(n)), ...showcaseToKeep];
            });
          }
        })
        .finally(() => {
          if (!cancelled) {
            hasLoadedIndexedDbRef.current = true;
            setIsIndexedDbLoaded(true);
          }
        });
      void loadCustomFoldersFromIndexedDB(cachedUid).then((idbFolders) => {
        if (cancelled || authResolvedOnce || !idbFolders || idbFolders.length === 0) return;
        const merged = ensureGymnasioArnaiasSubfolders(
          mergeCustomFoldersNewest(customFoldersRef.current, idbFolders, false)
        );
        customFoldersRef.current = merged;
        setCustomFolders(merged);
      });
    };

    const offlineAuthTimer =
      typeof navigator !== 'undefined' && navigator.onLine === false
        ? window.setTimeout(triggerOfflineLocalHydration, 1800)
        : null;

    void loadFirebase()
      .then(({ auth, onAuthStateChanged }) => {
      if (cancelled) return;
      unsubAuth = onAuthStateChanged(auth, (user) => {
      authResolvedOnce = true;
      if (offlineAuthTimer !== null) window.clearTimeout(offlineAuthTimer);
      if (isTvReceiverModeRef.current || ctx.isExternalStudentViewerRef?.current) {
        setIsAuthResolved(true);
        return;
      }
      setCurrentUser(user);
      setIsAuthResolved(true);
      try {
        if (user) {
          try {
            localStorage.setItem(AUTH_FLAG_STORAGE_KEY, 'true');
            localStorage.setItem(AUTH_UID_STORAGE_KEY, user.uid);
          } catch {
            try {
              localStorage.removeItem(`${STORAGE_KEY}_${user.uid}`);
              localStorage.setItem(AUTH_FLAG_STORAGE_KEY, 'true');
              localStorage.setItem(AUTH_UID_STORAGE_KEY, user.uid);
            } catch {
              // ignore
            }
          }

          // Load this user's saved notebooks (or start completely empty if newly registered!)
          const savedNbs = localStorage.getItem(`${STORAGE_KEY}_${user.uid}`);
          let loadedNbs: Notebook[] | null = null;
          if (savedNbs) {
            try {
              const parsed = JSON.parse(savedNbs);
              if (Array.isArray(parsed)) {
                loadedNbs = parsed
                  .filter((n: Notebook) => !(n.id === 'nb-blank-1' && getNotebookContentScore(n) === 0))
                  .map((n: Notebook) => repairNotebookPagesAndMetrisiMazas(n).nb);
              }
            } catch {
              // ignore
            }
          }
          const mergePersonalWithShowcase = (
            prev: Notebook[],
            personalNbs: Notebook[]
          ): Notebook[] => {
            const existingShowcase = prev.filter((n) => isShowcaseNotebook(n));
            const showcaseToKeep =
              existingShowcase.length > 0 ? existingShowcase : buildFreshShowcaseClones();
            return [...personalNbs.filter((n) => !isShowcaseNotebook(n)), ...showcaseToKeep];
          };
          if (loadedNbs && loadedNbs.length > 0) {
            const nextPersonal = loadedNbs;
            setNotebooks((prev) => mergePersonalWithShowcase(prev, nextPersonal));
          } else {
            // Also check library shelf cache before single active notebook
            const libRaw =
              localStorage.getItem(`${LIBRARY_CACHE_STORAGE_KEY}_${user.uid}`) ||
              localStorage.getItem(`${LIBRARY_CACHE_STORAGE_KEY}_latest`) ||
              localStorage.getItem(`${RECENT_SHELF_CACHE_KEY}_${user.uid}`) ||
              localStorage.getItem(`${RECENT_SHELF_CACHE_KEY}_latest`);
            if (libRaw) {
              try {
                const parsed = JSON.parse(libRaw);
                if (Array.isArray(parsed) && parsed.length > 0) {
                  const cleaned = parsed
                    .filter(
                      (n: Notebook) =>
                        !isShowcaseNotebook(n) &&
                        !(n.id === 'nb-blank-1' && getNotebookContentScore(n) === 0)
                    )
                    .map((n: Notebook) => repairNotebookPagesAndMetrisiMazas(n).nb);
                  if (cleaned.length > 0) {
                    setNotebooks((prev) => {
                      const prevPersonalCount = prev.filter((n) => !isShowcaseNotebook(n)).length;
                      return prevPersonalCount > cleaned.length
                        ? prev
                        : mergePersonalWithShowcase(prev, cleaned);
                    });
                    loadedNbs = cleaned;
                  }
                }
              } catch {
                // ignore
              }
            }
            if (!loadedNbs && initialSession?.viewMode === 'editor') {
              const activeRaw =
                localStorage.getItem(`${ACTIVE_NOTEBOOK_STORAGE_KEY}_${user.uid}`) ||
                localStorage.getItem(`${ACTIVE_NOTEBOOK_STORAGE_KEY}_latest`);
              if (activeRaw) {
                try {
                  const parsed = JSON.parse(activeRaw);
                  if (
                    parsed &&
                    typeof parsed.id === 'string' &&
                    !isShowcaseNotebook(parsed) &&
                    Array.isArray(parsed.pages) &&
                    parsed.pages.length > 0
                  ) {
                    const repaired = repairNotebookPagesAndMetrisiMazas(parsed).nb;
                    setNotebooks((prev) => {
                      const prevPersonalCount = prev.filter((n) => !isShowcaseNotebook(n)).length;
                      return prevPersonalCount > 1
                        ? prev
                        : mergePersonalWithShowcase(prev, [repaired]);
                    });
                  }
                } catch {
                  // ignore
                }
              }
            }
          }

          // Preserve exact viewMode, activeLibraryFolder, openNotebookIds, activeNotebookId & page across Refresh
          let restoredActiveId = '';
          let restoredOpenIds: string[] = [];
          let restoredPageIdx = 0;
          let restoredViewMode: 'library' | 'editor' | null = null;
          try {
            const rawSession =
              localStorage.getItem(`${UI_SESSION_STORAGE_KEY}_${user.uid}`) ||
              localStorage.getItem(`${UI_SESSION_STORAGE_KEY}_latest`);
            if (rawSession) {
              const sess = JSON.parse(rawSession);
              if (sess && (sess.viewMode === 'library' || sess.viewMode === 'editor')) {
                restoredViewMode = sess.viewMode;
              }
              if (sess && 'activeLibraryFolder' in sess) {
                setActiveLibraryFolder(
                  typeof sess.activeLibraryFolder === 'string' && sess.activeLibraryFolder.trim().length > 0
                    ? sess.activeLibraryFolder.trim()
                    : null
                );
              }
              if (
                sess &&
                typeof sess.activeNotebookId === 'string' &&
                sess.activeNotebookId.length > 0 &&
                sess.activeNotebookId !== 'nb-blank-1'
              ) {
                restoredActiveId = sess.activeNotebookId;
              }
              if (sess && Array.isArray(sess.openNotebookIds)) {
                restoredOpenIds = sess.openNotebookIds.filter(
                  (id: string) => typeof id === 'string' && id.length > 0 && id !== 'nb-blank-1'
                );
              }
              if (sess && typeof sess.activePageIndex === 'number') {
                restoredPageIdx = Math.max(0, sess.activePageIndex);
              }
              if (sess && typeof sess.zoom === 'number' && Number.isFinite(sess.zoom)) {
                const z = Math.min(10, Math.max(0.2, sess.zoom));
                zoomRef.current = z;
                setZoom(z);
              }
              if (sess && typeof sess.panY === 'number' && Number.isFinite(sess.panY)) {
                panRef.current = { x: 0, y: sess.panY };
                setPan({ x: 0, y: sess.panY });
              }
            }
          } catch {
            // ignore
          }
          if (!restoredActiveId && restoredOpenIds.length > 0) {
            restoredActiveId = restoredOpenIds[0];
          }
          if (restoredOpenIds.length === 0 && !restoredActiveId && restoredViewMode === 'editor') {
            restoredViewMode = 'library';
          }
          setOpenNotebookIds(restoredOpenIds);
          setActiveNotebookId(restoredActiveId);
          setActivePageIndex(restoredPageIdx);
          activeDrawingPageIndexRef.current = restoredPageIdx;
          if (!explicitLandingNavRef.current) {
            if (restoredViewMode) {
              setViewMode(restoredViewMode);
            } else {
              setViewMode((prev: any) => (prev === 'landing' ? 'library' : prev));
            }
          }

          // Also load from high-capacity IndexedDB (which never suffers from localStorage 5MB limit!)
          hasLoadedIndexedDbRef.current = false;
          setIsIndexedDbLoaded(false);
          void loadNotebooksFromIndexedDB(user.uid)
            .then((idbNbs) => {
              if (!idbNbs || idbNbs.length === 0) return;
              const cleanIdb = idbNbs
                .filter((n) => !(n.id === 'nb-blank-1' && getNotebookContentScore(n) === 0))
                .map((n) => repairNotebookPagesAndMetrisiMazas(n).nb);
              if (cleanIdb.length === 0) return;
              saveLibraryShelfCache(user.uid, cleanIdb);
              setNotebooks((prev) => {
                const map = new Map<string, Notebook>();
                for (const n of prev) map.set(n.id, n);
                let changed = false;
                for (const idbNb of cleanIdb) {
                  // Only skip if Cloud has explicitly soft-deleted this notebook
                  if (remoteDeletedIdsRef.current.has(idbNb.id)) {
                    continue;
                  }
                  const cur = map.get(idbNb.id);
                  if (!cur) {
                    map.set(idbNb.id, idbNb);
                    changed = true;
                  } else {
                    const idbTime = idbNb.updatedAt || '';
                    const curTime = cur.updatedAt || '';
                    const idbScore = getNotebookContentScore(idbNb);
                    const curScore = getNotebookContentScore(cur);
                    if (idbTime > curTime || (idbTime === curTime && idbScore > curScore)) {
                      map.set(idbNb.id, idbNb);
                      changed = true;
                    } else {
                      // cur is newer or equal; only restore stripped local backgroundDataUrl on PDF pages if missing in cur
                      const idbBgByPageId = new Map<string, string>();
                      for (const p of idbNb.pages || []) {
                        if (p.backgroundDataUrl) idbBgByPageId.set(p.id, p.backgroundDataUrl);
                      }
                      if (idbBgByPageId.size > 0 && (cur.pages || []).some((p) => !p.backgroundDataUrl)) {
                        map.set(idbNb.id, {
                          ...cur,
                          pages: (cur.pages || []).map((p, idx) => {
                            if (p.backgroundDataUrl) return p;
                            const bg = idbBgByPageId.get(p.id) || idbNb.pages?.[idx]?.backgroundDataUrl;
                            return bg ? { ...p, backgroundDataUrl: bg } : p;
                          }),
                        });
                        changed = true;
                      }
                    }
                  }
                }
                const result = changed ? Array.from(map.values()) : prev;
                if (result.length > 0) {
                  saveLibraryShelfCache(user.uid, result);
                }
                return result;
              });
            })
            .finally(() => {
              hasLoadedIndexedDbRef.current = true;
              setIsIndexedDbLoaded(true);
            });

          void loadNotebooksFromIndexedDB(`${user.uid}__recycle_bin`).then((idbBin) => {
            if (!idbBin || idbBin.length === 0) return;
            localDeletedNotebooksRef.current = idbBin;
            setDeletedCloudNotebooks((prev) => {
              const map = new Map<string, Notebook>();
              for (const d of prev) map.set(d.id, d);
              for (const b of idbBin) {
                if (!map.has(b.id)) map.set(b.id, b);
              }
              return Array.from(map.values());
            });
          });

          // Load this user's saved folders from localStorage + IndexedDB (merging with any Cloud folders already loaded)
          const savedFolders = localStorage.getItem(`${CUSTOM_FOLDERS_STORAGE_KEY}_${user.uid}`);
          let loadedFolders: CustomFolderMeta[] | null = null;
          if (savedFolders) {
            try {
              const parsedF = JSON.parse(savedFolders);
              if (Array.isArray(parsedF)) {
                loadedFolders = ensureGymnasioArnaiasSubfolders(parsedF);
              }
            } catch {
              // ignore
            }
          }
          if (loadedFolders && loadedFolders.length > 0 && !hasReceivedCloudFoldersRef.current) {
            const merged = ensureGymnasioArnaiasSubfolders(
              mergeCustomFoldersNewest(customFoldersRef.current, loadedFolders, false)
            );
            customFoldersRef.current = merged;
            setCustomFolders(merged);
          } else if (customFoldersRef.current.length === 0) {
            setCustomFolders(createDefaultFolders());
          }
          void loadCustomFoldersFromIndexedDB(user.uid).then((idbFolders) => {
            if (!idbFolders || idbFolders.length === 0) return;
            // CRITICAL: If Cloud Firestore has ALREADY delivered folders before IndexedDB finished reading,
            // never allow local IndexedDB cache to overwrite the authoritative Cloud folders!
            if (hasReceivedCloudFoldersRef.current) return;
            const merged = ensureGymnasioArnaiasSubfolders(
              mergeCustomFoldersNewest(customFoldersRef.current, idbFolders, false)
            );
            if (JSON.stringify(merged) !== JSON.stringify(customFoldersRef.current)) {
              customFoldersRef.current = merged;
              setCustomFolders(merged);
            }
          });

          // Load this user's saved shape library
          const savedLib = localStorage.getItem(`${SHAPE_LIBRARY_STORAGE_KEY}_${user.uid}`);
          if (savedLib) {
            try {
              const parsedL = JSON.parse(savedLib);
              if (Array.isArray(parsedL)) setShapeLibrary(parsedL);
            } catch {
              // ignore
            }
          } else {
            setShapeLibrary([]);
          }
        } else {
          hasLoadedIndexedDbRef.current = true;
          setIsIndexedDbLoaded(true);
          hasCompletedInitialCloudLoadRef.current = false;
          hasReceivedCloudFoldersRef.current = false;
          allRemotePrimaryIdsRef.current.clear();
          setCloudInitialLoaded(false);
          localStorage.removeItem(AUTH_FLAG_STORAGE_KEY);
          localStorage.removeItem(AUTH_UID_STORAGE_KEY);
          localStorage.removeItem(`${ACTIVE_NOTEBOOK_STORAGE_KEY}_latest`);
          // Guest mode: strictly ephemeral empty personal library + read-only Public Showcase demo notebooks
          const freshBlank = createDefaultBlankNotebooks();
          setNotebooks([...freshBlank, ...buildFreshShowcaseClones()]);
          setOpenNotebookIds([]);
          setActiveNotebookId('');
          setActivePageIndex(0);
          setActiveLibraryFolder(null);
          customFoldersRef.current = [];
          setCustomFolders([]);
          localDeletedNotebooksRef.current = [];
          setDeletedCloudNotebooks([]);
          setShapeLibrary([]);
        }
      } catch {
        // ignore
      }
      });
    })
      .catch(() => {
        triggerOfflineLocalHydration();
      });
    return () => {
      cancelled = true;
      if (offlineAuthTimer !== null) window.clearTimeout(offlineAuthTimer);
      unsubAuth?.();
    };
  
}
