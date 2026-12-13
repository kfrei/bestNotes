/**
 * Live PDF Student Link Publishing, Collection Helpers & Public Cloud Reader (`public_live_pdfs`).
 *
 * Enables teachers (`PLUS` / `ULTRA` / `Admin`) to publish any interactive notebook as a clean,
 * read-only Student Live PDF URL (`https://explainboards.web.app/?live=<slug>`) where students:
 * - Experiment freely with Springs (Hooke weights, SHM), Circuits (ON/OFF switches, meters),
 *   Forces/Incline/Pendulum, Heat/Thermodynamics, 3D Molecules, and Ruler,
 * - Have ZERO drawing/erasing/destructive tools and ZERO write access to the teacher's notebook,
 * - Can reset the page to its exact teacher baseline in 1 click (`↺ Επαναφορά`).
 */

import type { Notebook } from '../../types/note';
import { loadFirebase } from '../../services/firebaseLazy';
import {
  FIRESTORE_CHUNK_SIZE,
  FIRESTORE_SINGLE_DOC_LIMIT,
} from '../../services/storage/storageKeys';
import {
  getMonotonicIsoTimestamp,
  getUtf8ByteLength,
  splitStringByUtf8Bytes,
} from '../../services/storage/firestoreSync';
import { serializeNotebookForFirestore } from '../../services/storage/storageCleaners';
import { isShowcaseNotebook } from '../../services/storage/publicShowcaseLogic';
import {
  buildShowcaseShareSlug,
  resolveShowcaseNotebookFromParam,
  slugifyGreekOrLatinTitle,
} from '../share/deepLinkSharing';

export const PUBLIC_LIVE_PDFS_COLLECTION = 'public_live_pdfs';
export const LIVE_PDF_LIBRARY_FOLDER_KEY = '__LIVE_PDF__';

function resolveOrigin(explicitOrigin?: string): string {
  if (explicitOrigin) return explicitOrigin.replace(/\/+$/, '');
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, '');
  }
  return 'https://explainboards.web.app';
}

function shortStableHash(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36).slice(0, 5);
}

/**
 * Returns `true` if any page of the notebook contains interactive simulations or physics lab widgets.
 */
export function hasInteractiveSimulationsInNotebook(nb: Notebook | null | undefined): boolean {
  if (!nb || !Array.isArray(nb.pages)) return false;
  for (const p of nb.pages) {
    if ((p.circuitSims?.length || 0) > 0) return true;
    if ((p.springSims?.length || 0) > 0) return true;
    if ((p.forceSims?.length || 0) > 0) return true;
    if ((p.atomSims?.length || 0) > 0) return true;
    if ((p.heatSims?.length || 0) > 0) return true;
    if ((p.worksheetBlocks?.length || 0) > 0) return true;
    if ((p.aiAnimations?.length || 0) > 0) return true;
    if (
      (p.strokes || []).some(
        (s) =>
          s.shapeType === 'switch-knob' ||
          s.shapeType === 'switch-blade' ||
          s.shapeType === 'hooked-weight' ||
          s.shapeType === 'spring'
      )
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Returns `true` when a notebook should display the `LIVE PDF` indicator badge and appear
 * inside the Library's `Live PDF` collection:
 * - Any personal notebook explicitly published by the teacher (`livePdfPublishedAt`), OR
 * - Any Public Showcase notebook (`Σημειώσεις`) explicitly marked OR containing live simulations.
 */
export function isNotebookPublishedAsLivePdf(nb: Notebook | null | undefined): boolean {
  if (!nb) return false;
  if (nb.livePdfPublishedAt && (nb.livePdfSlug || nb.livePdfId)) {
    return true;
  }
  if (isShowcaseNotebook(nb) && hasInteractiveSimulationsInNotebook(nb)) {
    return true;
  }
  return false;
}

export function computeDeterministicLivePdfId(ownerUid: string, notebookId: string): string {
  const cleanOwner = (ownerUid || 'anon').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12);
  const cleanNb = (notebookId || 'note').replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 80);
  const hash = shortStableHash(`${ownerUid}::${notebookId}`);
  return `live-${cleanOwner}-${cleanNb}-${hash}`.slice(0, 180);
}

export function computeLivePdfSlug(
  nb: Pick<Notebook, 'id' | 'title' | 'tutorialVideoId' | 'isShowcase' | 'livePdfSlug'>,
  ownerUid?: string | null
): string {
  if (nb.livePdfSlug && nb.livePdfSlug.trim()) {
    return nb.livePdfSlug.trim();
  }
  if (isShowcaseNotebook(nb as Notebook)) {
    return buildShowcaseShareSlug(nb);
  }
  const baseSlug = slugifyGreekOrLatinTitle(nb.title || '') || 'live-simeiosi';
  const suffix = shortStableHash(`${ownerUid || 'u'}::${nb.id}`);
  return `${baseSlug.slice(0, 64)}-${suffix}`;
}

export function buildLivePdfShareUrl(
  nb: Pick<Notebook, 'id' | 'title' | 'tutorialVideoId' | 'isShowcase' | 'livePdfSlug'>,
  ownerUid?: string | null,
  explicitOrigin?: string
): string {
  const base = resolveOrigin(explicitOrigin);
  const slug = computeLivePdfSlug(nb, ownerUid);
  return `${base}/?live=${encodeURIComponent(slug)}`;
}

/**
 * Publishes (or updates) a read-only snapshot of `nb` into `public_live_pdfs/{liveId}`
 * so any student with `https://explainboards.web.app/?live=<slug>` can interact with its
 * simulations without signing in and without touching the teacher's private notebook.
 */
export async function publishNotebookToLivePdfCloud(params: {
  ownerUid: string;
  notebook: Notebook;
  deviceId: string;
  explicitOrigin?: string;
}): Promise<{
  livePdfId: string;
  livePdfSlug: string;
  livePdfPublishedAt: string;
  shareUrl: string;
}> {
  const { ownerUid, notebook, deviceId, explicitOrigin } = params;

  // Public Showcase notebooks are already publicly readable in `public_showcase_notebooks`!
  if (isShowcaseNotebook(notebook)) {
    const slug = buildShowcaseShareSlug(notebook);
    const nowIso = getMonotonicIsoTimestamp(notebook.livePdfPublishedAt);
    return {
      livePdfId: notebook.id,
      livePdfSlug: slug,
      livePdfPublishedAt: nowIso,
      shareUrl: `${resolveOrigin(explicitOrigin)}/?live=${encodeURIComponent(slug)}`,
    };
  }

  const { db, doc, setDoc, deleteDoc, writeBatch } = await loadFirebase();
  const livePdfId = notebook.livePdfId || computeDeterministicLivePdfId(ownerUid, notebook.id);
  const livePdfSlug = computeLivePdfSlug(notebook, ownerUid);
  const nowIso = getMonotonicIsoTimestamp(notebook.updatedAt, notebook.livePdfPublishedAt);
  const safeTitle = (notebook.title || 'Σημείωση').slice(0, 900);

  // Strip private folder styles / personal metadata not needed by students
  const snapshotNotebook: Notebook = {
    ...notebook,
    id: livePdfId,
    folder: '',
    folderStyles: undefined,
    livePdfId,
    livePdfSlug,
    livePdfPublishedAt: nowIso,
  };
  const dataJson = serializeNotebookForFirestore(snapshotNotebook);
  const dataByteLen = getUtf8ByteLength(dataJson);
  const primaryRef = doc(db, PUBLIC_LIVE_PDFS_COLLECTION, livePdfId);

  if (dataByteLen <= FIRESTORE_SINGLE_DOC_LIMIT) {
    await setDoc(
      primaryRef,
      {
        id: livePdfId,
        ownerUid,
        sourceNotebookId: notebook.id,
        slug: livePdfSlug,
        title: safeTitle,
        updatedAt: nowIso,
        dataJson,
        deleted: false,
        deviceId: (deviceId || 'web').slice(0, 250),
      },
      { merge: true }
    );
    // Clean up any old chunks if notebook shrank
    for (let cIdx = 0; cIdx < 6; cIdx++) {
      void deleteDoc(doc(db, PUBLIC_LIVE_PDFS_COLLECTION, `${livePdfId}__chunk_${cIdx}`)).catch(
        () => {}
      );
    }
  } else {
    const chunks = splitStringByUtf8Bytes(dataJson, FIRESTORE_CHUNK_SIZE);
    let manifestIncludesChunk0 = true;
    let manifestJson = JSON.stringify({
      __chunked: true,
      chunkCount: chunks.length,
      totalLength: dataJson.length,
      version: nowIso,
      chunk0: chunks[0],
    });
    if (getUtf8ByteLength(manifestJson) > 900000) {
      manifestIncludesChunk0 = false;
      manifestJson = JSON.stringify({
        __chunked: true,
        chunkCount: chunks.length,
        totalLength: dataJson.length,
        version: nowIso,
      });
    }
    const chunkStartIdx = manifestIncludesChunk0 ? 1 : 0;
    const batch = writeBatch(db);
    for (let cIdx = chunkStartIdx; cIdx < chunks.length; cIdx++) {
      const chunkDocId = `${livePdfId}__chunk_${cIdx}`;
      batch.set(
        doc(db, PUBLIC_LIVE_PDFS_COLLECTION, chunkDocId),
        {
          id: chunkDocId,
          ownerUid,
          sourceNotebookId: notebook.id,
          slug: '__CHUNK__',
          title: '__CHUNK__',
          updatedAt: nowIso,
          dataJson: chunks[cIdx],
          deleted: false,
          deviceId: (deviceId || 'web').slice(0, 250),
        },
        { merge: true }
      );
    }
    batch.set(
      primaryRef,
      {
        id: livePdfId,
        ownerUid,
        sourceNotebookId: notebook.id,
        slug: livePdfSlug,
        title: safeTitle,
        updatedAt: nowIso,
        dataJson: manifestJson,
        deleted: false,
        deviceId: (deviceId || 'web').slice(0, 250),
      },
      { merge: true }
    );
    await batch.commit();
  }

  return {
    livePdfId,
    livePdfSlug,
    livePdfPublishedAt: nowIso,
    shareUrl: `${resolveOrigin(explicitOrigin)}/?live=${encodeURIComponent(livePdfSlug)}`,
  };
}

export async function unpublishNotebookFromLivePdfCloud(params: {
  ownerUid: string;
  notebook: Notebook;
  deviceId: string;
}): Promise<void> {
  const { ownerUid, notebook, deviceId } = params;
  if (isShowcaseNotebook(notebook)) return;
  const livePdfId = notebook.livePdfId || computeDeterministicLivePdfId(ownerUid, notebook.id);
  const livePdfSlug = notebook.livePdfSlug || computeLivePdfSlug(notebook, ownerUid);
  const { db, doc, setDoc, deleteDoc } = await loadFirebase();
  const nowIso = getMonotonicIsoTimestamp(notebook.updatedAt);

  await setDoc(
    doc(db, PUBLIC_LIVE_PDFS_COLLECTION, livePdfId),
    {
      id: livePdfId,
      ownerUid,
      sourceNotebookId: notebook.id,
      slug: livePdfSlug,
      title: (notebook.title || 'Σημείωση').slice(0, 900),
      updatedAt: nowIso,
      dataJson: '',
      deleted: true,
      deviceId: (deviceId || 'web').slice(0, 250),
    },
    { merge: true }
  );

  for (let cIdx = 0; cIdx < 8; cIdx++) {
    void deleteDoc(doc(db, PUBLIC_LIVE_PDFS_COLLECTION, `${livePdfId}__chunk_${cIdx}`)).catch(
      () => {}
    );
  }
}

/**
 * Fetches a published Live PDF notebook for a student opening `?live=<slug-or-id>`.
 * Supports both Public Showcase slugs (`nomos-hooke`, `diafora-dynamikou`, ...) and
 * teacher-published `public_live_pdfs` documents (single-doc & multi-chunk).
 */
export async function fetchPublishedLivePdfNotebook(
  rawLiveParam: string,
  existingNotebooks: readonly Notebook[] = []
): Promise<Notebook | null> {
  const cleanParam = (rawLiveParam || '').trim();
  if (!cleanParam) return null;

  // 1. Check already-hydrated Public Showcase notebooks first (0 Firestore reads!)
  const showcaseMatch = resolveShowcaseNotebookFromParam(cleanParam, existingNotebooks);
  if (showcaseMatch) {
    return structuredClone(showcaseMatch);
  }

  const { db, collection, doc, getDoc, getDocs, query, where, limit } = await loadFirebase();

  let primaryId = '';
  let primaryData: Record<string, any> | null = null;

  // 2. Query by `slug == cleanParam`
  const q = query(
    collection(db, PUBLIC_LIVE_PDFS_COLLECTION),
    where('slug', '==', cleanParam),
    limit(2)
  );
  const qSnap = await getDocs(q);
  for (const d of qSnap.docs) {
    const data = d.data();
    if (data && !data.deleted) {
      primaryId = d.id;
      primaryData = data;
      break;
    }
  }

  // 3. Fallback: direct document ID lookup (`?live=live-...`)
  if (!primaryData) {
    const directSnap = await getDoc(doc(db, PUBLIC_LIVE_PDFS_COLLECTION, cleanParam));
    if (directSnap.exists()) {
      const data = directSnap.data();
      if (data && !data.deleted) {
        primaryId = directSnap.id;
        primaryData = data;
      }
    }
  }

  if (!primaryData || typeof primaryData.dataJson !== 'string' || !primaryData.dataJson) {
    return null;
  }

  let fullJson = primaryData.dataJson;
  if (fullJson.startsWith('{"__chunked":true')) {
    const manifest = JSON.parse(fullJson) as {
      chunkCount?: number;
      chunk0?: string;
    };
    const chunkCount = Math.max(0, Number(manifest.chunkCount) || 0);
    const parts: string[] = new Array(chunkCount).fill('');
    const startIdx = typeof manifest.chunk0 === 'string' ? 1 : 0;
    if (typeof manifest.chunk0 === 'string') {
      parts[0] = manifest.chunk0;
    }
    const chunkSnaps = await Promise.all(
      Array.from({ length: Math.max(0, chunkCount - startIdx) }, (_, i) =>
        getDoc(doc(db, PUBLIC_LIVE_PDFS_COLLECTION, `${primaryId}__chunk_${startIdx + i}`))
      )
    );
    chunkSnaps.forEach((cSnap, idx) => {
      if (cSnap.exists()) {
        const cd = cSnap.data();
        parts[startIdx + idx] = typeof cd?.dataJson === 'string' ? cd.dataJson : '';
      }
    });
    fullJson = parts.join('');
  }

  const parsed = JSON.parse(fullJson) as Notebook;
  if (!parsed || !Array.isArray(parsed.pages) || parsed.pages.length === 0) {
    return null;
  }

  return {
    ...parsed,
    id: `student-live-${primaryId}`,
    title: primaryData.title || parsed.title || 'Live PDF',
    livePdfId: primaryId,
    livePdfSlug: primaryData.slug || cleanParam,
    livePdfPublishedAt: primaryData.updatedAt,
  };
}
