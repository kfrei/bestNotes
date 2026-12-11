import type React from "react";
import { DEFAULT_SHOWCASE_FOLDER_NAME, clearShowcaseWrittenChunksCache, fetchPublicShowcaseNotebooksOnce, isShowcaseNotebook, loadShowcaseCacheFromIndexedDB, reassembleShowcaseNotebooksFromDocs, recordRemoteShowcaseChunkCount, saveCachedPublicShowcaseMeta, saveShowcaseCacheToIndexedDB, sessionDeletedNotebookIds, subscribePublicShowcaseMeta, subscribePublicShowcaseNotebooks } from "./";
import type { PublicShowcaseMeta, RawShowcaseFirestoreDoc } from "./";
import { Notebook } from "../../types/note";
import { getActiveCanvasLocale } from "../../i18n/canvasLocale";
import {
  ensureShowcaseLocalePackLoaded,
  localizeShowcaseNotebookSync,
} from "../../i18n/showcaseNotebookLocalizer";

export interface runPublicShowcaseSyncEffectCtx {
  activeNotebookLiveRef: React.MutableRefObject<Notebook>;
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
  [key: string]: any;
}

export function runPublicShowcaseSyncEffect(ctx: runPublicShowcaseSyncEffectCtx): void | (() => void) {
  const {
    activeNotebookLiveRef,
    deviceIdRef,
    eraserDidModifyRef,
    inFlightSavesMapRef,
    isActivelyErasingRef,
    isAdminUser,
    isAdminUserRef,
    openNotebookIdsRef,
    publicShowcaseMetaRef,
    rawShowcaseDocsRef,
    setHasLoadedShowcaseMeta,
    setNotebooks,
    setPublicShowcaseMeta,
    showcaseFolderNameRef,
    showcaseMasterNotebooksRef
  } = ctx;

    const mergeShowcaseNotebooksIntoState = (
      rawDocs: RawShowcaseFirestoreDoc[],
      liveFolderName: string
    ) => {
      const assembled = reassembleShowcaseNotebooksFromDocs(rawDocs, liveFolderName);
      const nextMasterMap = new Map<string, Notebook>();
      for (const nb of assembled) {
        if (sessionDeletedNotebookIds.has(nb.id)) continue;
        nextMasterMap.set(nb.id, nb);
      }
      showcaseMasterNotebooksRef.current = nextMasterMap;

      const curLocale = getActiveCanvasLocale();
      if (curLocale !== 'el') {
        void ensureShowcaseLocalePackLoaded(curLocale);
      }

      setNotebooks((prev) => {
        const openSet = new Set(openNotebookIdsRef.current);
        const personalOnly = prev.filter((n) => !isShowcaseNotebook(n));
        const existingShowcaseById = new Map<string, Notebook>();
        for (const n of prev) {
          if (isShowcaseNotebook(n)) {
            existingShowcaseById.set(n.id, n);
          }
        }

        const mergedShowcase: Notebook[] = [];
        for (const [id, masterNb] of nextMasterMap.entries()) {
          const existing = existingShowcaseById.get(id);
          const existingProjLocale = ((existing as any)?.__localizedShowcaseLocale || 'el') as string;
          // Preserve active in-memory edits while a showcase notebook is currently open in the editor
          // ONLY when its projected locale matches the active locale!
          if (
            existing &&
            existingProjLocale === curLocale &&
            (openSet.has(id) ||
              (isAdminUserRef.current &&
                curLocale === 'el' &&
                ((inFlightSavesMapRef.current.get(id) || 0) > 0 ||
                  (isActivelyErasingRef.current &&
                    eraserDidModifyRef.current &&
                    id === activeNotebookLiveRef.current.id))))
          ) {
            mergedShowcase.push(
              existing.folder === masterNb.folder
                ? existing
                : { ...existing, folder: masterNb.folder }
            );
          } else {
            mergedShowcase.push(localizeShowcaseNotebookSync(masterNb, curLocale));
          }
        }

        // Also keep any newly created Admin showcase notebook whose save is still in-flight
        if (isAdminUserRef.current) {
          for (const [id, existing] of existingShowcaseById.entries()) {
            if (
              !nextMasterMap.has(id) &&
              !sessionDeletedNotebookIds.has(id) &&
              (inFlightSavesMapRef.current.get(id) || 0) > 0
            ) {
              mergedShowcase.push(existing);
            }
          }
        }

        return [...personalOnly, ...mergedShowcase];
      });
    };

    const recordShowcaseChunkCounts = (rawDocs: RawShowcaseFirestoreDoc[]) => {
      for (const entry of rawDocs) {
        if (!entry?.id || !entry?.data || entry.id.includes('__chunk_')) continue;
        let cCount = 0;
        if (
          typeof entry.data.dataJson === 'string' &&
          entry.data.dataJson.startsWith('{"__chunked":true')
        ) {
          try {
            const m = JSON.parse(entry.data.dataJson) as { chunkCount?: number };
            if (typeof m.chunkCount === 'number' && m.chunkCount > 0) {
              cCount = m.chunkCount;
            }
          } catch {
            // ignore
          }
        }
        recordRemoteShowcaseChunkCount(entry.id, cCount);
        if (entry.data.deviceId && entry.data.deviceId !== deviceIdRef.current) {
          clearShowcaseWrittenChunksCache(entry.id);
        }
      }
    };

    let cancelled = false;
    let cachedShowcaseUpdatedAt = '';
    let lastFetchedMetaUpdatedAt = '';
    let idbCacheReady = false;
    let pendingMetaForNonAdmin: { meta: PublicShowcaseMeta | null; exists: boolean; fromCache: boolean } | null = null;

    const handleNonAdminShowcaseMeta = (
      meta: PublicShowcaseMeta | null,
      exists: boolean,
      fromCache: boolean
    ) => {
      if (cancelled) return;
      const targetUpdatedAt = meta?.updatedAt || '';
      if (targetUpdatedAt) {
        if (
          (cachedShowcaseUpdatedAt === targetUpdatedAt || lastFetchedMetaUpdatedAt === targetUpdatedAt) &&
          rawShowcaseDocsRef.current.length > 0
        ) {
          return;
        }
        lastFetchedMetaUpdatedAt = targetUpdatedAt;
        void fetchPublicShowcaseNotebooksOnce()
          .then((rawDocs) => {
            if (cancelled) return;
            rawShowcaseDocsRef.current = rawDocs;
            cachedShowcaseUpdatedAt = targetUpdatedAt;
            recordShowcaseChunkCounts(rawDocs);
            mergeShowcaseNotebooksIntoState(rawDocs, showcaseFolderNameRef.current);
            void saveShowcaseCacheToIndexedDB(targetUpdatedAt, rawDocs);
          })
          .catch((err) => {
            console.warn('[Showcase] Could not fetch public_showcase_notebooks:', err);
            if (lastFetchedMetaUpdatedAt === targetUpdatedAt) {
              lastFetchedMetaUpdatedAt = '';
            }
          });
      } else if (!exists && !fromCache && rawShowcaseDocsRef.current.length === 0 && lastFetchedMetaUpdatedAt !== '__none__') {
        lastFetchedMetaUpdatedAt = '__none__';
        void fetchPublicShowcaseNotebooksOnce()
          .then((rawDocs) => {
            if (cancelled) return;
            rawShowcaseDocsRef.current = rawDocs;
            recordShowcaseChunkCounts(rawDocs);
            mergeShowcaseNotebooksIntoState(rawDocs, showcaseFolderNameRef.current);
          })
          .catch(() => {});
      }
    };

    // For non-admin users, hydrate showcase notebooks instantly from IndexedDB cache first
    // and only fetch `public_showcase_notebooks` via getDocs when `public_showcase_meta/config.updatedAt` changes!
    if (!isAdminUser) {
      void loadShowcaseCacheFromIndexedDB().then((cached) => {
        if (cancelled) return;
        idbCacheReady = true;
        if (cached && cached.rawDocs.length > 0) {
          cachedShowcaseUpdatedAt = cached.updatedAt;
          if (rawShowcaseDocsRef.current.length === 0) {
            rawShowcaseDocsRef.current = cached.rawDocs;
            recordShowcaseChunkCounts(cached.rawDocs);
            mergeShowcaseNotebooksIntoState(cached.rawDocs, showcaseFolderNameRef.current);
          }
        }
        if (pendingMetaForNonAdmin) {
          const p = pendingMetaForNonAdmin;
          pendingMetaForNonAdmin = null;
          handleNonAdminShowcaseMeta(p.meta, p.exists, p.fromCache);
        }
      });
    }

    const unsubMeta = subscribePublicShowcaseMeta((meta, exists, fromCache) => {
      if (!fromCache || exists) {
        setHasLoadedShowcaseMeta(true);
      }
      if (meta) {
        saveCachedPublicShowcaseMeta(meta);
        setPublicShowcaseMeta(meta);
      } else if (!fromCache || !publicShowcaseMetaRef.current) {
        setPublicShowcaseMeta(meta);
      }
      const nextFolderName =
        meta?.folderName || publicShowcaseMetaRef.current?.folderName || DEFAULT_SHOWCASE_FOLDER_NAME;
      showcaseFolderNameRef.current = nextFolderName;
      if (rawShowcaseDocsRef.current.length > 0) {
        mergeShowcaseNotebooksIntoState(rawShowcaseDocsRef.current, nextFolderName);
      }
      if (!isAdminUser) {
        if (!idbCacheReady) {
          pendingMetaForNonAdmin = { meta, exists, fromCache };
        } else {
          handleNonAdminShowcaseMeta(meta, exists, fromCache);
        }
      }
    });

    // Admin keeps live onSnapshot on `public_showcase_notebooks` so edits stay 100% instant
    const unsubNotebooks = isAdminUser
      ? subscribePublicShowcaseNotebooks((rawDocs) => {
          rawShowcaseDocsRef.current = rawDocs;
          recordShowcaseChunkCounts(rawDocs);
          mergeShowcaseNotebooksIntoState(rawDocs, showcaseFolderNameRef.current);
          const metaTs = publicShowcaseMetaRef.current?.updatedAt;
          if (metaTs) {
            void saveShowcaseCacheToIndexedDB(metaTs, rawDocs);
          }
        })
      : () => {};

    const reprojectAllShowcaseForLocale = () => {
      if (cancelled || showcaseMasterNotebooksRef.current.size === 0) return;
      const loc = getActiveCanvasLocale();
      if (loc !== 'el') {
        void ensureShowcaseLocalePackLoaded(loc);
      }
      const folderName = showcaseFolderNameRef.current || DEFAULT_SHOWCASE_FOLDER_NAME;
      setNotebooks((prev) => {
        const personalOnly = prev.filter((n) => !isShowcaseNotebook(n));
        const reprojected: Notebook[] = [];
        for (const masterNb of showcaseMasterNotebooksRef.current.values()) {
          if (sessionDeletedNotebookIds.has(masterNb.id)) continue;
          const proj = localizeShowcaseNotebookSync(masterNb, loc);
          proj.folder = folderName;
          reprojected.push(proj);
        }
        return [...personalOnly, ...reprojected];
      });
    };

    if (typeof window !== 'undefined') {
      if (getActiveCanvasLocale() !== 'el') {
        void ensureShowcaseLocalePackLoaded(getActiveCanvasLocale());
      }
      window.addEventListener('eb-locale-change', reprojectAllShowcaseForLocale);
      window.addEventListener('eb-showcase-i18n-ready', reprojectAllShowcaseForLocale);
    }

    return () => {
      cancelled = true;
      if (typeof window !== 'undefined') {
        window.removeEventListener('eb-locale-change', reprojectAllShowcaseForLocale);
        window.removeEventListener('eb-showcase-i18n-ready', reprojectAllShowcaseForLocale);
      }
      unsubMeta();
      unsubNotebooks();
    };
  
}
