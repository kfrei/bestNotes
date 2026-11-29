/**
 * BestNotes High-Capacity IndexedDB Engine
 * Domain 5: Offline Persistent Storage (supports 50MB+ per notebook)
 */

import type { Notebook, NotePage } from '../../types/note';
import type { CustomFolderMeta } from '../../features/library/types';
import { IDB_NAME, IDB_STORE } from './storageKeys';
import { cleanNotebookForStorage } from './storageCleaners';
import { cleanSinglePageForStorage } from './pageDirtyTrackingAndIncrementalJson';

let cachedIdbPromise: Promise<IDBDatabase> | null = null;

export function openBestNotesIdb(): Promise<IDBDatabase> {
  if (cachedIdbPromise) return cachedIdbPromise;
  cachedIdbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      cachedIdbPromise = null;
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const dbInstance = req.result;
      if (!dbInstance.objectStoreNames.contains(IDB_STORE)) {
        dbInstance.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onclose = () => {
        cachedIdbPromise = null;
      };
      db.onversionchange = () => {
        db.close();
        cachedIdbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => {
      cachedIdbPromise = null;
      reject(req.error);
    };
  });
  return cachedIdbPromise;
}

interface ShardedNotebookIndexV2 {
  v: 2;
  nbIds: string[];
}

type NotebookHeaderV2 = Omit<Notebook, 'pages'> & { pageIds: string[] };

// Differential in-memory tracking so unchanged pages/notebooks NEVER trigger iOS WebKit Structured Clone!
const idbSavedOrderSigByUid = new Map<string, string>();
const idbSavedHeaderSigByKey = new Map<string, string>();
const idbSavedPageIdsByNbKey = new Map<string, string[]>();
const idbSavedPageRefByKey = new Map<string, NotePage>();

function makeNbHeader(nb: Notebook, pageIds: string[]): NotebookHeaderV2 {
  const { pages: _omitPages, ...rest } = nb;
  void _omitPages;
  return { ...rest, pageIds };
}

function seedIdbDiffCacheForNotebooks(uid: string, nbs: Notebook[]): void {
  const nbIds = nbs.map((n) => n.id);
  idbSavedOrderSigByUid.set(uid, nbIds.join('|'));
  for (let i = 0; i < nbs.length; i++) {
    const nb = nbs[i];
    const pages = nb.pages || [];
    const pageIds = pages.map((p) => p.id);
    const nbKey = `${uid}::${nb.id}`;
    const hdr = makeNbHeader(nb, pageIds);
    idbSavedHeaderSigByKey.set(nbKey, JSON.stringify(hdr));
    idbSavedPageIdsByNbKey.set(nbKey, pageIds);
    for (let j = 0; j < pages.length; j++) {
      const cleanedPage = cleanSinglePageForStorage(pages[j]);
      idbSavedPageRefByKey.set(`${nbKey}::${pages[j].id}`, cleanedPage);
    }
  }
}

export async function saveNotebooksToIndexedDB(uid: string, nbs: Notebook[]): Promise<void> {
  if (!uid) return;
  try {
    const idb = await openBestNotesIdb();

    // Recycle bin or auxiliary collections keep simple single-key storage
    if (uid.includes('__')) {
      const cleaned = nbs.map(cleanNotebookForStorage);
      await new Promise<void>((resolve, reject) => {
        const tx = idb.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(cleaned, uid);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
      });
      return;
    }

    // Page-sharded differential v2 persistence:
    // Writes ONLY modified NotePage objects & changed headers (150-page PDF stroke save writes 1 page instead of 150!)
    const nextNbIds = nbs.map((n) => n.id);
    const nextOrderSig = nextNbIds.join('|');
    const prevOrderSig = idbSavedOrderSigByUid.get(uid);
    const prevNbIds = prevOrderSig ? prevOrderSig.split('|').filter(Boolean) : [];
    const nextNbIdSet = new Set(nextNbIds);

    interface PendingHdrWrite {
      idbKey: string;
      nbKey: string;
      hdr: NotebookHeaderV2;
      hdrSig: string;
      pageIds: string[];
    }
    interface PendingPageWrite {
      idbKey: string;
      cacheKey: string;
      page: NotePage;
    }

    const hdrWrites: PendingHdrWrite[] = [];
    const pageWrites: PendingPageWrite[] = [];
    const keysToDelete: string[] = [];

    // Purge removed notebooks & their pages
    for (let i = 0; i < prevNbIds.length; i++) {
      const oldNbId = prevNbIds[i];
      if (!nextNbIdSet.has(oldNbId)) {
        const oldNbKey = `${uid}::${oldNbId}`;
        keysToDelete.push(`${uid}__nb_hdr__${oldNbId}`);
        const oldPageIds = idbSavedPageIdsByNbKey.get(oldNbKey) || [];
        for (let p = 0; p < oldPageIds.length; p++) {
          keysToDelete.push(`${uid}__nb_pg__${oldNbId}__${oldPageIds[p]}`);
          idbSavedPageRefByKey.delete(`${oldNbKey}::${oldPageIds[p]}`);
        }
        idbSavedHeaderSigByKey.delete(oldNbKey);
        idbSavedPageIdsByNbKey.delete(oldNbKey);
      }
    }

    for (let i = 0; i < nbs.length; i++) {
      const nb = nbs[i];
      const nbKey = `${uid}::${nb.id}`;
      const rawPages = nb.pages || [];
      const pageIds = new Array<string>(rawPages.length);

      for (let j = 0; j < rawPages.length; j++) {
        const cleanedPage = cleanSinglePageForStorage(rawPages[j]);
        pageIds[j] = cleanedPage.id;
        const pageCacheKey = `${nbKey}::${cleanedPage.id}`;
        if (idbSavedPageRefByKey.get(pageCacheKey) !== cleanedPage) {
          pageWrites.push({
            idbKey: `${uid}__nb_pg__${nb.id}__${cleanedPage.id}`,
            cacheKey: pageCacheKey,
            page: cleanedPage,
          });
        }
      }

      const prevPageIds = idbSavedPageIdsByNbKey.get(nbKey);
      if (prevPageIds && prevPageIds.length > 0) {
        const curPageSet = new Set(pageIds);
        for (let p = 0; p < prevPageIds.length; p++) {
          if (!curPageSet.has(prevPageIds[p])) {
            keysToDelete.push(`${uid}__nb_pg__${nb.id}__${prevPageIds[p]}`);
            idbSavedPageRefByKey.delete(`${nbKey}::${prevPageIds[p]}`);
          }
        }
      }

      const hdr = makeNbHeader(nb, pageIds);
      const hdrSig = JSON.stringify(hdr);
      if (idbSavedHeaderSigByKey.get(nbKey) !== hdrSig) {
        hdrWrites.push({
          idbKey: `${uid}__nb_hdr__${nb.id}`,
          nbKey,
          hdr,
          hdrSig,
          pageIds,
        });
      }
    }

    const orderChanged = prevOrderSig !== nextOrderSig;
    if (!orderChanged && hdrWrites.length === 0 && pageWrites.length === 0 && keysToDelete.length === 0) {
      return;
    }

    const isFirstV2Migration = prevOrderSig === undefined;

    await new Promise<void>((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);

      if (orderChanged) {
        const idxPayload: ShardedNotebookIndexV2 = { v: 2, nbIds: nextNbIds };
        store.put(idxPayload, `${uid}__nb_idx_v2`);
      }
      for (let i = 0; i < hdrWrites.length; i++) {
        store.put(hdrWrites[i].hdr, hdrWrites[i].idbKey);
      }
      for (let i = 0; i < pageWrites.length; i++) {
        store.put(pageWrites[i].page, pageWrites[i].idbKey);
      }
      for (let i = 0; i < keysToDelete.length; i++) {
        store.delete(keysToDelete[i]);
      }
      // Remove legacy v1 monolithic array once v2 shards are committed so storage isn't duplicated
      if (isFirstV2Migration && nextNbIds.length > 0) {
        store.delete(uid);
      }

      tx.oncomplete = () => {
        idbSavedOrderSigByUid.set(uid, nextOrderSig);
        for (let i = 0; i < hdrWrites.length; i++) {
          idbSavedHeaderSigByKey.set(hdrWrites[i].nbKey, hdrWrites[i].hdrSig);
          idbSavedPageIdsByNbKey.set(hdrWrites[i].nbKey, hdrWrites[i].pageIds);
        }
        for (let i = 0; i < pageWrites.length; i++) {
          idbSavedPageRefByKey.set(pageWrites[i].cacheKey, pageWrites[i].page);
        }
        resolve();
      };
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
    });
  } catch {
    // ignore
  }
}

export async function loadNotebooksFromIndexedDB(uid: string): Promise<Notebook[] | null> {
  if (!uid) return null;
  try {
    const idb = await openBestNotesIdb();

    if (uid.includes('__')) {
      return await new Promise<Notebook[] | null>((resolve, reject) => {
        const tx = idb.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(uid);
        req.onsuccess = () => {
          resolve(Array.isArray(req.result) && req.result.length > 0 ? (req.result as Notebook[]) : null);
        };
        req.onerror = () => reject(req.error);
      });
    }

    return await new Promise<Notebook[] | null>((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const idxReq = store.get(`${uid}__nb_idx_v2`);

      idxReq.onsuccess = () => {
        const idx = idxReq.result as ShardedNotebookIndexV2 | undefined;
        if (idx && idx.v === 2 && Array.isArray(idx.nbIds) && idx.nbIds.length > 0) {
          const nbIds = idx.nbIds;
          const headers = new Array<NotebookHeaderV2 | undefined>(nbIds.length);
          let pendingHdrs = nbIds.length;

          const finishWithHeaders = () => {
            const assembled: (Notebook | null)[] = new Array(nbIds.length).fill(null);
            let pendingPages = 0;

            const tryResolveSharded = () => {
              if (pendingPages === 0) {
                const valid: Notebook[] = [];
                for (let k = 0; k < assembled.length; k++) {
                  const cand = assembled[k];
                  if (!cand) continue;
                  const cleanPages = cand.pages.filter((p): p is NotePage => Boolean(p && p.id));
                  if (cleanPages.length > 0) {
                    valid.push({ ...cand, pages: cleanPages });
                  }
                }
                if (valid.length > 0) {
                  seedIdbDiffCacheForNotebooks(uid, valid);
                  resolve(valid);
                } else {
                  resolve(null);
                }
              }
            };

            for (let i = 0; i < nbIds.length; i++) {
              const hdr = headers[i];
              if (!hdr || !Array.isArray(hdr.pageIds) || hdr.pageIds.length === 0) continue;
              const pageArr = new Array<NotePage | undefined>(hdr.pageIds.length);
              const { pageIds, ...nbRest } = hdr;
              for (let pIdx = 0; pIdx < pageIds.length; pIdx++) {
                pendingPages += 1;
                const pgReq = store.get(`${uid}__nb_pg__${hdr.id}__${pageIds[pIdx]}`);
                pgReq.onsuccess = () => {
                  if (pgReq.result) pageArr[pIdx] = pgReq.result as NotePage;
                  pendingPages -= 1;
                  if (pendingPages === 0) {
                    for (let k = 0; k < nbIds.length; k++) {
                      const h = headers[k];
                      if (!h) continue;
                    }
                    tryResolveSharded();
                  }
                };
                pgReq.onerror = () => {
                  pendingPages -= 1;
                  tryResolveSharded();
                };
              }
              assembled[i] = { ...(nbRest as Omit<Notebook, 'pages'>), pages: pageArr as NotePage[] };
            }

            if (pendingPages === 0) {
              resolve(null);
            }
          };

          for (let i = 0; i < nbIds.length; i++) {
            const hReq = store.get(`${uid}__nb_hdr__${nbIds[i]}`);
            hReq.onsuccess = () => {
              headers[i] = hReq.result as NotebookHeaderV2 | undefined;
              pendingHdrs -= 1;
              if (pendingHdrs === 0) {
                finishWithHeaders();
              }
            };
            hReq.onerror = () => {
              pendingHdrs -= 1;
              if (pendingHdrs === 0) {
                finishWithHeaders();
              }
            };
          }
          return;
        }

        // Seamless fallback to legacy v1 monolithic array key (`uid`)
        const legacyReq = store.get(uid);
        legacyReq.onsuccess = () => {
          if (Array.isArray(legacyReq.result) && legacyReq.result.length > 0) {
            const legacyNbs = legacyReq.result as Notebook[];
            resolve(legacyNbs);
          } else {
            resolve(null);
          }
        };
        legacyReq.onerror = () => reject(legacyReq.error);
      };
      idxReq.onerror = () => reject(idxReq.error);
    });
  } catch {
    return null;
  }
}

export async function saveCustomFoldersToIndexedDB(
  uid: string,
  folders: CustomFolderMeta[]
): Promise<void> {
  try {
    const idb = await openBestNotesIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(folders, `${uid}__custom_folders`);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function loadCustomFoldersFromIndexedDB(
  uid: string
): Promise<CustomFolderMeta[] | null> {
  try {
    const idb = await openBestNotesIdb();
    return await new Promise<CustomFolderMeta[] | null>((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(`${uid}__custom_folders`);
      req.onsuccess = () => {
        if (Array.isArray(req.result)) {
          resolve(req.result as CustomFolderMeta[]);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

const SHOWCASE_CACHE_IDB_KEY = '__public_showcase_cache_v1';

export interface ShowcaseIdbCachePayload {
  updatedAt: string;
  rawDocs: { id: string; data: Record<string, any> }[];
}

export async function saveShowcaseCacheToIndexedDB(
  updatedAt: string,
  rawDocs: { id: string; data: Record<string, any> }[]
): Promise<void> {
  try {
    const idb = await openBestNotesIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put({ updatedAt, rawDocs }, SHOWCASE_CACHE_IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
    });
  } catch {
    // ignore
  }
}

export async function loadShowcaseCacheFromIndexedDB(): Promise<ShowcaseIdbCachePayload | null> {
  try {
    const idb = await openBestNotesIdb();
    return await new Promise<ShowcaseIdbCachePayload | null>((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(SHOWCASE_CACHE_IDB_KEY);
      req.onsuccess = () => {
        const res = req.result as ShowcaseIdbCachePayload | undefined;
        if (res && typeof res.updatedAt === 'string' && Array.isArray(res.rawDocs)) {
          resolve(res);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function saveCustomSnippetsToIndexedDB(
  ownerKey: string,
  items: unknown[]
): Promise<void> {
  if (!ownerKey) return;
  try {
    const idb = await openBestNotesIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(items, `${ownerKey}__custom_snippets`);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
    });
  } catch {
    // ignore
  }
}

export async function loadCustomSnippetsFromIndexedDB<T = unknown>(
  ownerKey: string
): Promise<T[] | null> {
  if (!ownerKey) return null;
  try {
    const idb = await openBestNotesIdb();
    return await new Promise<T[] | null>((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(`${ownerKey}__custom_snippets`);
      req.onsuccess = () => {
        if (Array.isArray(req.result)) {
          resolve(req.result as T[]);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}
