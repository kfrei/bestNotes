import { loadFirebase } from '../../services/firebaseLazy';
import type { CustomFolderMeta, Notebook } from '../../types/note';
import { repairNotebookPagesAndMetrisiMazas } from '../../utils/notebookRepairAndFolders';

export interface AdminViewerEntitlement {
  canView: boolean;
  adminOwnerUid: string;
}

/**
 * Checks whether the signed-in user has Admin-granted read-only access to the Admin's workspace
 * (`user_profiles/{uid}.canViewAdminWorkspace === true`).
 */
export async function fetchMyAdminViewerEntitlement(uid: string): Promise<AdminViewerEntitlement> {
  if (!uid) return { canView: false, adminOwnerUid: '' };
  try {
    const { db, doc, getDoc } = await loadFirebase();
    const snap = await getDoc(doc(db, 'user_profiles', uid));
    if (!snap.exists()) return { canView: false, adminOwnerUid: '' };
    const data = snap.data() as {
      canViewAdminWorkspace?: boolean;
      adminWorkspaceOwnerUid?: string;
    };
    const canView = data?.canViewAdminWorkspace === true;
    const adminOwnerUid =
      typeof data?.adminWorkspaceOwnerUid === 'string'
        ? data.adminWorkspaceOwnerUid.trim()
        : '';
    if (!canView || !adminOwnerUid || adminOwnerUid === uid) {
      return { canView: false, adminOwnerUid: '' };
    }
    return { canView: true, adminOwnerUid };
  } catch (err) {
    console.warn('[AdminViewer] Failed to read viewer entitlement:', err);
    return { canView: false, adminOwnerUid: '' };
  }
}

/**
 * Loads the Admin's full workspace (folders + non-deleted notebooks, including chunked notebooks)
 * strictly read-only from Firestore (`users/{adminOwnerUid}` + `users/{adminOwnerUid}/notebooks`).
 * Enforced read-only by Firestore Security Rules.
 */
export async function fetchAdminWorkspaceReadOnly(adminOwnerUid: string): Promise<{
  notebooks: Notebook[];
  customFolders: CustomFolderMeta[];
}> {
  const { db, collection, doc, getDoc, getDocs } = await loadFirebase();

  const [nbsSnap, userSnap] = await Promise.all([
    getDocs(collection(db, 'users', adminOwnerUid, 'notebooks')),
    getDoc(doc(db, 'users', adminOwnerUid)).catch(() => null),
  ]);

  const chunkMap = new Map<string, string>();
  const primaryDocs: Array<{ id: string; data: Record<string, any> }> = [];
  let foldersFromMeta: CustomFolderMeta[] = [];

  nbsSnap.forEach((d) => {
    const data = d.data() as Record<string, any>;
    if (!data) return;
    if (d.id === 'drive_sync_meta_v1') return;
    if (d.id === 'folders_meta_v1') {
      if (typeof data.dataJson === 'string' && data.dataJson.length > 0) {
        try {
          const parsedFolders = JSON.parse(data.dataJson);
          if (Array.isArray(parsedFolders)) {
            foldersFromMeta = parsedFolders.filter((f) => f && f.name && !f.deleted);
          }
        } catch {
          // ignore malformed folder metadata
        }
      }
      return;
    }
    if (d.id.includes('__chunk_')) {
      if (typeof data.dataJson === 'string') {
        chunkMap.set(d.id, data.dataJson);
      }
      return;
    }
    primaryDocs.push({ id: d.id, data });
  });

  // Also check legacy `users/{adminOwnerUid}.customFoldersJson` if `folders_meta_v1` was empty
  if (foldersFromMeta.length === 0 && userSnap && userSnap.exists()) {
    const uData = userSnap.data() as Record<string, any>;
    if (typeof uData?.customFoldersJson === 'string' && uData.customFoldersJson.length > 0) {
      try {
        const parsedFolders = JSON.parse(uData.customFoldersJson);
        if (Array.isArray(parsedFolders)) {
          foldersFromMeta = parsedFolders.filter((f) => f && f.name && !f.deleted);
        }
      } catch {
        // ignore
      }
    }
  }

  const notebooks: Notebook[] = [];
  for (const { id, data } of primaryDocs) {
    if (data.deleted === true) continue;
    if (typeof data.dataJson !== 'string' || !data.dataJson) continue;
    try {
      let fullJson = data.dataJson;
      if (fullJson.startsWith('{"__chunked":true')) {
        const manifest = JSON.parse(fullJson) as {
          __chunked?: boolean;
          chunkCount?: number;
          chunk0?: string;
        };
        const chunkCount = typeof manifest.chunkCount === 'number' ? manifest.chunkCount : 0;
        const parts: string[] = [];
        let startIdx = 0;
        if (typeof manifest.chunk0 === 'string') {
          parts.push(manifest.chunk0);
          startIdx = 1;
        }
        let missingChunk = false;
        for (let cIdx = startIdx; cIdx < chunkCount; cIdx++) {
          const chunkData = chunkMap.get(`${data.id || id}__chunk_${cIdx}`);
          if (typeof chunkData !== 'string') {
            missingChunk = true;
            break;
          }
          parts.push(chunkData);
        }
        if (missingChunk) continue;
        fullJson = parts.join('');
      }

      const parsed = JSON.parse(fullJson) as Notebook;
      if (parsed && parsed.id && Array.isArray(parsed.pages) && parsed.pages.length > 0) {
        const repaired = repairNotebookPagesAndMetrisiMazas(parsed).nb;
        notebooks.push(repaired);
      }
    } catch {
      // skip corrupt doc
    }
  }

  notebooks.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));

  return {
    notebooks,
    customFolders: foldersFromMeta,
  };
}
