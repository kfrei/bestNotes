import type { Notebook } from '../../types/note';
import { exportNotebookToPdfBlob } from './pdfRulerAndExporter';
import type { PdfExportOptions } from './pdfTypesAndHelpers';

async function throwDriveError(res: Response, contextLabel: string): Promise<never> {
  if (res.status === 401) {
    throw new Error('DRIVE_TOKEN_EXPIRED');
  }
  let detail = '';
  try {
    const errJson = await res.json();
    const msg = errJson?.error?.message || '';
    const reason = errJson?.error?.errors?.[0]?.reason || '';
    if (res.status === 403 && (reason === 'insufficientPermissions' || msg.toLowerCase().includes('insufficient'))) {
      throw new Error('DRIVE_SCOPE_MISSING');
    }
    if (msg) detail = `: ${msg}`;
  } catch (e: any) {
    if (e?.message === 'DRIVE_SCOPE_MISSING') throw e;
  }
  throw new Error(`${contextLabel} (${res.status})${detail}`);
}

export const DEFAULT_DRIVE_BASE_PATH = 'GoodNotes/x Σ Χ Ο Λ Ε Ι Α/2025-2026/Γυμνάσιο Αρναίας';

function normalizeDriveFolderMatchKey(raw: string): string {
  const homoglyphMap: Record<string, string> = {
    α: 'a',
    β: 'b',
    ε: 'e',
    ζ: 'z',
    η: 'h',
    ι: 'i',
    κ: 'k',
    μ: 'm',
    ν: 'n',
    ο: 'o',
    ρ: 'p',
    τ: 't',
    υ: 'y',
    χ: 'x',
  };
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, '')
    .split('')
    .map((ch) => homoglyphMap[ch] || ch)
    .join('');
}

const verifiedTokenScopeCache = new Map<string, { valid: boolean; hasFullDriveScope: boolean; checkedAt: number }>();
const resolvedFolderCache = new Map<
  string,
  { folderId: string; folderIds: string[]; resolvedPathDisplay: string; cachedAt: number }
>();

export function clearDriveFolderResolutionCache(): void {
  resolvedFolderCache.clear();
}

export async function verifyDriveAccessToken(
  accessToken: string
): Promise<{ valid: boolean; hasFullDriveScope: boolean }> {
  const cached = verifiedTokenScopeCache.get(accessToken);
  if (cached && Date.now() - cached.checkedAt < 4 * 60 * 1000) {
    return { valid: cached.valid, hasFullDriveScope: cached.hasFullDriveScope };
  }
  try {
    const res = await fetch(
      `https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=${encodeURIComponent(accessToken)}`
    );
    if (!res.ok) {
      return { valid: false, hasFullDriveScope: false };
    }
    const data = await res.json();
    const expiresIn = Number(data.expires_in || 0);
    if (expiresIn <= 25) {
      return { valid: false, hasFullDriveScope: false };
    }
    const scopes = String(data.scope || '').split(/\s+/);
    const hasFullDriveScope =
      scopes.includes('https://www.googleapis.com/auth/drive') ||
      scopes.includes('https://www.googleapis.com/auth/drive.file');
    const result = { valid: true, hasFullDriveScope };
    verifiedTokenScopeCache.set(accessToken, { ...result, checkedAt: Date.now() });
    return result;
  } catch {
    return { valid: true, hasFullDriveScope: true };
  }
}

interface DriveFolderMeta {
  id: string;
  name: string;
  parents?: string[];
  createdTime?: string;
  shared?: boolean;
}

function sortCandidateDriveFolders(candidates: DriveFolderMeta[]): DriveFolderMeta[] {
  return [...candidates].sort((a, b) => {
    // 1. Prefer shared folders (e.g. school folders shared in Google Drive with 👥 icon)
    const aShared = a.shared ? 1 : 0;
    const bShared = b.shared ? 1 : 0;
    if (aShared !== bShared) return bShared - aShared;
    // 2. Prefer oldest createdTime (the original GoodNotes folder over any newer duplicate folder)
    const aTime = a.createdTime ? Date.parse(a.createdTime) : Number.MAX_SAFE_INTEGER;
    const bTime = b.createdTime ? Date.parse(b.createdTime) : Number.MAX_SAFE_INTEGER;
    return aTime - bTime;
  });
}

async function searchGlobalDriveFoldersByName(
  accessToken: string,
  folderName: string
): Promise<DriveFolderMeta[]> {
  const trimmed = folderName.trim();
  if (!trimmed) return [];
  const escapedFull = trimmed.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const firstWord = trimmed.split(/\s+/)[0] || trimmed;
  const prefix = firstWord.slice(0, Math.min(4, firstWord.length));
  const escapedPrefix = prefix.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const nameClause =
    escapedPrefix.length >= 2 && escapedPrefix !== escapedFull
      ? `(name='${escapedFull}' or name contains '${escapedPrefix}')`
      : `name='${escapedFull}'`;
  const q = `mimeType='application/vnd.google-apps.folder' and ${nameClause} and trashed=false`;
  try {
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
        q
      )}&pageSize=100&orderBy=createdTime&includeItemsFromAllDrives=true&supportsAllDrives=true&fields=files(id,name,parents,createdTime,shared)&spaces=drive`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    if (!res.ok) return [];
    const data = await res.json();
    const files: DriveFolderMeta[] = Array.isArray(data.files) ? data.files : [];
    const targetKey = normalizeDriveFolderMatchKey(trimmed);
    const exact = files.filter((f) => (f.name || '').trim() === trimmed);
    const fuzzy = targetKey
      ? files.filter((f) => normalizeDriveFolderMatchKey(f.name || '') === targetKey)
      : [];
    const matched = exact.length > 0 ? exact : fuzzy;
    return sortCandidateDriveFolders(matched);
  } catch {
    return [];
  }
}

async function ensureDriveFolderAcrossParents(
  accessToken: string,
  folderName: string,
  parentIds: string[] = ['root'],
  alsoSearchGlobally = false
): Promise<{ ids: string[]; primaryId: string; name: string }> {
  const trimmedTarget = folderName.trim();
  const validParents = Array.from(new Set(parentIds.filter(Boolean)));
  if (validParents.length === 0) validParents.push('root');

  const parentClause =
    validParents.length === 1
      ? `'${validParents[0]}' in parents`
      : `(${validParents.slice(0, 25).map((id) => `'${id}' in parents`).join(' or ')})`;
  const q = `mimeType='application/vnd.google-apps.folder' and ${parentClause} and trashed=false`;
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
      q
    )}&pageSize=100&orderBy=createdTime&includeItemsFromAllDrives=true&supportsAllDrives=true&fields=files(id,name,parents,createdTime,shared)&spaces=drive`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!searchRes.ok) {
    await throwDriveError(searchRes, 'Drive API error');
  }
  const data = await searchRes.json();
  const files: DriveFolderMeta[] = Array.isArray(data.files) ? data.files : [];

  // Collect all matching folders (exact trimmed or normalized homoglyph/space-insensitive match)
  const targetKey = normalizeDriveFolderMatchKey(trimmedTarget);
  const exactMatches = files.filter((f) => (f.name || '').trim() === trimmedTarget);
  const fuzzyMatches = targetKey
    ? files.filter((f) => normalizeDriveFolderMatchKey(f.name || '') === targetKey)
    : [];

  let combinedMatches = exactMatches.length > 0 ? exactMatches : fuzzyMatches;

  // For school / class folders (like "Γυμνάσιο Αρναίας" or "Γ2"), also check global Drive folders
  // in case an upper ancestor folder in Drive has a different path or resides under Computers / Shared!
  if (alsoSearchGlobally) {
    const globalMatches = await searchGlobalDriveFoldersByName(accessToken, trimmedTarget);
    if (globalMatches.length > 0) {
      const byId = new Map<string, DriveFolderMeta>();
      for (const m of [...globalMatches, ...combinedMatches]) {
        const existing = byId.get(m.id);
        if (!existing || (m.shared && !existing.shared)) {
          byId.set(m.id, m);
        }
      }
      combinedMatches = Array.from(byId.values());
    }
  }

  if (combinedMatches.length > 0) {
    const sorted = sortCandidateDriveFolders(combinedMatches);
    return {
      ids: sorted.map((f) => f.id),
      primaryId: sorted[0].id,
      name: sorted[0].name,
    };
  }

  // Create subfolder inside the primary (oldest/shared) parent only if no match exists
  const primaryParentId = validParents[0];
  const createRes = await fetch(
    'https://www.googleapis.com/drive/v3/files?supportsAllDrives=true&fields=id,name',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: trimmedTarget,
        mimeType: 'application/vnd.google-apps.folder',
        parents: [primaryParentId],
      }),
    }
  );
  if (!createRes.ok) {
    await throwDriveError(createRes, `Αποτυχία δημιουργίας φακέλου ${trimmedTarget}`);
  }
  const created = await createRes.json();
  const createdId = created.id as string;
  return {
    ids: [createdId],
    primaryId: createdId,
    name: (created.name as string) || trimmedTarget,
  };
}

async function resolveDriveTargetFolder(
  accessToken: string,
  basePathInput?: string,
  notebookFolder?: string
): Promise<{ folderId: string; folderIds: string[]; resolvedPathDisplay: string }> {
  const rawBase = (basePathInput || DEFAULT_DRIVE_BASE_PATH).trim();
  const cacheKey = `${accessToken.slice(-16)}|${rawBase}|${(notebookFolder || '').trim()}`;
  const cached = resolvedFolderCache.get(cacheKey);
  if (cached && Date.now() - cached.cachedAt < 5 * 60 * 1000) {
    return {
      folderId: cached.folderId,
      folderIds: cached.folderIds,
      resolvedPathDisplay: cached.resolvedPathDisplay,
    };
  }

  const nbSegments = (notebookFolder || '')
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean);

  // Support direct Google Drive folder URL (e.g. https://drive.google.com/drive/folders/1AbC...)
  const urlMatch = rawBase.match(/\/folders\/([a-zA-Z0-9_-]{10,})/);
  if (urlMatch) {
    let currentIds = [urlMatch[1]];
    const resolvedNames: string[] = ['Drive Folder'];
    for (const seg of nbSegments) {
      const next = await ensureDriveFolderAcrossParents(accessToken, seg, currentIds, false);
      currentIds = next.ids;
      resolvedNames.push(next.name);
    }
    const res = {
      folderId: currentIds[0],
      folderIds: currentIds,
      resolvedPathDisplay: resolvedNames.join(' / '),
    };
    resolvedFolderCache.set(cacheKey, { ...res, cachedAt: Date.now() });
    return res;
  }

  const baseSegments = rawBase
    .replace(/>>/g, '/')
    .replace(/>/g, '/')
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean);

  // Deduplicate overlapping segments between baseSegments and nbSegments:
  // e.g. if baseSegments ends with "Γυμνάσιο Αρναίας" and nbSegments is ["Γυμνάσιο Αρναίας", "Α1"],
  // avoid creating "Γυμνάσιο Αρναίας/Γυμνάσιο Αρναίας/Α1"!
  const combinedSegments = [...baseSegments];
  if (nbSegments.length > 0) {
    const firstNbKey = normalizeDriveFolderMatchKey(nbSegments[0]);
    const matchIdx = combinedSegments.findIndex(
      (bSeg) => normalizeDriveFolderMatchKey(bSeg) === firstNbKey
    );
    if (matchIdx !== -1) {
      // Truncate combinedSegments up to matchIdx and append nbSegments from there
      combinedSegments.splice(matchIdx, combinedSegments.length - matchIdx, ...nbSegments);
    } else {
      combinedSegments.push(...nbSegments);
    }
  }

  if (combinedSegments.length === 0) {
    combinedSegments.push('BestNotes');
  }

  let currentParentIds = ['root'];
  const resolvedNames: string[] = [];
  for (let idx = 0; idx < combinedSegments.length; idx++) {
    const seg = combinedSegments[idx];
    // Search globally for the root anchor ("GoodNotes") and the school base folder ("Γυμνάσιο Αρναίας")
    // so even if upper folders in Drive differ or if duplicate folders exist, we always include the real school folder!
    const isSchoolAnchor =
      idx === 0 ||
      (seg.length >= 5 &&
        (idx === baseSegments.length - 1 ||
          normalizeDriveFolderMatchKey(seg).includes('gymn') ||
          normalizeDriveFolderMatchKey(seg).includes('arn')));
    const folder = await ensureDriveFolderAcrossParents(
      accessToken,
      seg,
      currentParentIds,
      isSchoolAnchor
    );
    currentParentIds = folder.ids;
    resolvedNames.push(folder.name);
  }

  const result = {
    folderId: currentParentIds[0],
    folderIds: currentParentIds,
    resolvedPathDisplay: resolvedNames.join(' / '),
  };
  resolvedFolderCache.set(cacheKey, { ...result, cachedAt: Date.now() });
  return result;
}

async function uploadOrUpdateDriveFile(
  accessToken: string,
  parentFolderId: string,
  fileName: string,
  mimeType: string,
  blob: Blob
): Promise<{ id: string; name: string; webViewLink?: string }> {
  const escaped = fileName.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const q = `'${parentFolderId}' in parents and name='${escaped}' and trashed=false`;
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
      q
    )}&includeItemsFromAllDrives=true&supportsAllDrives=true&fields=files(id,name,webViewLink)&spaces=drive`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!searchRes.ok) {
    await throwDriveError(searchRes, 'Drive search error');
  }
  const searchData = await searchRes.json();
  const existingFile = Array.isArray(searchData.files) && searchData.files[0] ? searchData.files[0] : null;

  const metadata: Record<string, unknown> = existingFile
    ? { name: fileName, mimeType }
    : { name: fileName, mimeType, parents: [parentFolderId] };

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  form.append('file', blob);

  const url = existingFile
    ? `https://www.googleapis.com/upload/drive/v3/files/${existingFile.id}?uploadType=multipart&supportsAllDrives=true&fields=id,name,webViewLink`
    : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,webViewLink';

  const uploadRes = await fetch(url, {
    method: existingFile ? 'PATCH' : 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    body: form,
  });

  if (!uploadRes.ok) {
    await throwDriveError(uploadRes, 'Drive upload error');
  }
  return await uploadRes.json();
}

/**
 * Ensures a folder path (e.g. `Γυμνάσιο Αρναίας` or `Γυμνάσιο Αρναίας/Α1`) exists inside the configured
 * Google Drive folder hierarchy even if it currently contains 0 notebooks, without deleting anything.
 */
export async function syncDriveFolderStructureToGoogleDrive(
  accessToken: string,
  folderPath: string,
  customBasePath?: string
): Promise<{
  folderId: string;
  folderIds: string[];
  targetPathDisplay: string;
  folderWebViewLink: string;
}> {
  const tokenCheck = await verifyDriveAccessToken(accessToken);
  if (!tokenCheck.valid) {
    throw new Error('DRIVE_TOKEN_EXPIRED');
  }
  if (!tokenCheck.hasFullDriveScope) {
    throw new Error('DRIVE_SCOPE_MISSING');
  }

  const {
    folderId,
    folderIds,
    resolvedPathDisplay,
  } = await resolveDriveTargetFolder(accessToken, customBasePath, folderPath);

  return {
    folderId,
    folderIds,
    targetPathDisplay: resolvedPathDisplay,
    folderWebViewLink: `https://drive.google.com/drive/folders/${folderId}`,
  };
}

/**
 * Syncs a Notebook to Google Drive inside the configured Drive folder hierarchy
 * (default: `GoodNotes / x Σ Χ Ο Λ Ε Ι Α / 2025-2026 / Γυμνάσιο Αρναίας` + subfolder e.g. `Α1`, `Β1`, `Γ1`, `Γ2`),
 * sending ONLY the `<NoteTitle>.pdf` file and NEVER deleting any existing files or folders in Google Drive!
 */
export async function syncNotebookPdfToGoogleDrive(
  accessToken: string,
  notebook: Notebook,
  options?: PdfExportOptions,
  customBasePath?: string
): Promise<{
  folderId: string;
  targetPathDisplay: string;
  pdfFileId: string;
  pdfFileName: string;
  webViewLink?: string;
  folderWebViewLink?: string;
}> {
  // 0. Verify token validity & full Drive scope so we can see existing GoodNotes folders
  const tokenCheck = await verifyDriveAccessToken(accessToken);
  if (!tokenCheck.valid) {
    throw new Error('DRIVE_TOKEN_EXPIRED');
  }
  if (!tokenCheck.hasFullDriveScope) {
    throw new Error('DRIVE_SCOPE_MISSING');
  }

  // 1. Resolve the exact target folder(s) in Google Drive (matching existing GoodNotes folders without creating duplicates)
  const {
    folderId: targetFolderId,
    folderIds: allTargetFolderIds,
    resolvedPathDisplay,
  } = await resolveDriveTargetFolder(accessToken, customBasePath, notebook.folder);

  // 2. Export notebook pages to a real multi-page PDF Blob
  const pdfBlob = await exportNotebookToPdfBlob(notebook, options);
  const safeTitle = (notebook.title || 'Σημείωση').trim().replace(/[/\\?%*:|"<>]/g, '-');
  const pdfFileName = safeTitle.toLowerCase().endsWith('.pdf') ? safeTitle : `${safeTitle}.pdf`;

  // 3. Upload or update `<safeTitle>.pdf` inside the primary target folder AND any secondary matching folder
  //    (e.g. if an earlier sync created a duplicate folder alongside the shared GoodNotes folder)
  const uniqueFolderIds = Array.from(new Set([targetFolderId, ...(allTargetFolderIds || [])])).slice(
    0,
    3
  );
  let primaryUploaded: { id: string; name: string; webViewLink?: string } | null = null;
  for (let i = 0; i < uniqueFolderIds.length; i++) {
    const fId = uniqueFolderIds[i];
    try {
      const up = await uploadOrUpdateDriveFile(
        accessToken,
        fId,
        pdfFileName,
        'application/pdf',
        pdfBlob
      );
      if (i === 0 || !primaryUploaded) {
        primaryUploaded = up;
      }
    } catch (err) {
      if (i === 0) throw err;
    }
  }

  if (!primaryUploaded) {
    throw new Error('Αποτυχία μεταφόρτωσης PDF στο Google Drive.');
  }

  return {
    folderId: targetFolderId,
    targetPathDisplay: resolvedPathDisplay,
    pdfFileId: primaryUploaded.id,
    pdfFileName,
    webViewLink: primaryUploaded.webViewLink,
    folderWebViewLink: `https://drive.google.com/drive/folders/${targetFolderId}`,
  };
}

