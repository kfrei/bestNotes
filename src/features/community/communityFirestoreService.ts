import { loadFirebase } from '../../services/firebaseLazy';
import type { Notebook } from '../../types/note';
import type { CommunityItem, CommunityItemKind } from './types';
import { COMMUNITY_SEED_ITEMS } from './communityLocalStore';

export const COMMUNITY_ITEMS_COLLECTION = 'community_items';
const MAX_PAYLOAD_JSON_CHARS = 900_000;

export interface CommunityPayloadData {
  sourceNotebook?: Notebook;
  sourceFolderNotebooks?: Notebook[];
}

export async function fetchCommunityItemsFromFirestore(): Promise<CommunityItem[]> {
  try {
    const { db, collection, getDocs, query, orderBy, limit } = await loadFirebase();
    const q = query(
      collection(db, COMMUNITY_ITEMS_COLLECTION),
      orderBy('createdAt', 'desc'),
      limit(120)
    );
    const snap = await getDocs(q);
    const cloudItems: CommunityItem[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      if (!d || typeof d.title !== 'string') return;
      const kind: CommunityItemKind =
        d.kind === 'folder' || d.kind === 'worksheet' || d.kind === 'note' ? d.kind : 'note';
      cloudItems.push({
        id: docSnap.id,
        ownerUid: typeof d.ownerUid === 'string' ? d.ownerUid : undefined,
        kind,
        title: d.title,
        description: typeof d.description === 'string' ? d.description : '',
        authorName: typeof d.authorName === 'string' ? d.authorName : 'Καθηγητής',
        authorSchool: typeof d.authorSchool === 'string' ? d.authorSchool : undefined,
        subject: typeof d.subject === 'string' ? d.subject : 'Φυσική',
        tags: Array.isArray(d.tags) ? d.tags.map(String) : [],
        pageCount: typeof d.pageCount === 'number' ? d.pageCount : 1,
        noteCount: typeof d.noteCount === 'number' ? d.noteCount : undefined,
        folderNoteTitles: Array.isArray(d.folderNoteTitles) ? d.folderNoteTitles.map(String) : undefined,
        sizeKb: typeof d.sizeKb === 'number' ? d.sizeKb : 16,
        createdAt: typeof d.createdAt === 'string' ? d.createdAt : new Date().toISOString(),
        likesCount: typeof d.likesCount === 'number' ? d.likesCount : 0,
        downloadsCount: typeof d.downloadsCount === 'number' ? d.downloadsCount : 0,
        spineColor: typeof d.spineColor === 'string' ? d.spineColor : '#234978',
        previewLines: Array.isArray(d.previewLines) ? d.previewLines.map(String) : [],
        sourceFolderName: typeof d.sourceFolderName === 'string' ? d.sourceFolderName : undefined,
        hasPayload: Boolean(d.hasPayload),
      });
    });

    const cloudIds = new Set(cloudItems.map((c) => c.id));
    const seeds = COMMUNITY_SEED_ITEMS.filter((s) => !cloudIds.has(s.id));
    return [...cloudItems, ...seeds];
  } catch (err) {
    console.warn('[Community] Firestore fetch failed, using seed fallback:', err);
    return [...COMMUNITY_SEED_ITEMS];
  }
}

export async function fetchCommunityItemPayloadFromFirestore(
  itemId: string
): Promise<CommunityPayloadData | null> {
  try {
    const { db, doc, getDoc } = await loadFirebase();
    const ref = doc(db, COMMUNITY_ITEMS_COLLECTION, itemId, 'payload', 'data');
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const raw = snap.data()?.dataJson;
    if (typeof raw !== 'string' || !raw.trim()) return null;
    return JSON.parse(raw) as CommunityPayloadData;
  } catch (err) {
    console.warn('[Community] Payload fetch failed:', err);
    return null;
  }
}

export async function publishCommunityItemToFirestore(
  item: CommunityItem,
  ownerUid: string
): Promise<void> {
  const { db, doc, setDoc } = await loadFirebase();
  const nowIso = new Date().toISOString();

  // Prepare optional payload JSON (strip heavy backgroundDataUrl if > 900KB)
  let payloadJson = '';
  if (item.sourceNotebook || (item.sourceFolderNotebooks && item.sourceFolderNotebooks.length > 0)) {
    const payloadObj: CommunityPayloadData = {
      ...(item.sourceNotebook ? { sourceNotebook: item.sourceNotebook } : {}),
      ...(item.sourceFolderNotebooks ? { sourceFolderNotebooks: item.sourceFolderNotebooks } : {}),
    };
    const serialized = JSON.stringify(payloadObj);
    if (serialized.length <= MAX_PAYLOAD_JSON_CHARS) {
      payloadJson = serialized;
    } else {
      // Strip heavy embedded backgroundDataUrls so it fits cleanly inside Firestore's 1MB doc limit
      const stripHeavy = (nb: Notebook): Notebook => ({
        ...nb,
        pages: (nb.pages || []).map((p) => ({
          ...p,
          backgroundDataUrl:
            p.backgroundDataUrl && p.backgroundDataUrl.length > 120_000
              ? undefined
              : p.backgroundDataUrl,
        })),
      });
      const lighterObj: CommunityPayloadData = {
        ...(item.sourceNotebook ? { sourceNotebook: stripHeavy(item.sourceNotebook) } : {}),
        ...(item.sourceFolderNotebooks
          ? { sourceFolderNotebooks: item.sourceFolderNotebooks.map(stripHeavy) }
          : {}),
      };
      const lighterSerialized = JSON.stringify(lighterObj);
      if (lighterSerialized.length <= MAX_PAYLOAD_JSON_CHARS) {
        payloadJson = lighterSerialized;
      }
    }
  }

  const cardDoc: Record<string, unknown> = {
    id: item.id,
    ownerUid,
    kind: item.kind,
    title: item.title.slice(0, 200),
    description: (item.description || '').slice(0, 1500),
    authorName: (item.authorName || 'Καθηγητής').slice(0, 120),
    subject: (item.subject || 'Φυσική').slice(0, 80),
    tags: (item.tags || []).slice(0, 10),
    pageCount: Math.max(1, Math.min(5000, Math.round(item.pageCount || 1))),
    sizeKb: Math.max(0, Math.min(100000, Math.round(item.sizeKb || 0))),
    createdAt: item.createdAt || nowIso,
    updatedAt: nowIso,
    likesCount: Math.max(0, Math.round(item.likesCount || 0)),
    downloadsCount: Math.max(0, Math.round(item.downloadsCount || 0)),
    spineColor: (item.spineColor || '#234978').slice(0, 40),
    previewLines: (item.previewLines || []).slice(0, 8),
    hasPayload: Boolean(payloadJson),
  };

  if (item.authorSchool) cardDoc.authorSchool = item.authorSchool.slice(0, 160);
  if (typeof item.noteCount === 'number' && item.noteCount >= 1) {
    cardDoc.noteCount = Math.min(500, Math.round(item.noteCount));
  }
  if (item.folderNoteTitles && item.folderNoteTitles.length > 0) {
    cardDoc.folderNoteTitles = item.folderNoteTitles.slice(0, 100);
  }
  if (item.sourceFolderName) {
    cardDoc.sourceFolderName = item.sourceFolderName.slice(0, 200);
  }

  await setDoc(doc(db, COMMUNITY_ITEMS_COLLECTION, item.id), cardDoc);

  if (payloadJson) {
    await setDoc(doc(db, COMMUNITY_ITEMS_COLLECTION, item.id, 'payload', 'data'), {
      dataJson: payloadJson,
      updatedAt: nowIso,
    });
  }
}

export async function deleteCommunityItemFromFirestore(itemId: string): Promise<void> {
  const { db, doc, deleteDoc } = await loadFirebase();
  try {
    await deleteDoc(doc(db, COMMUNITY_ITEMS_COLLECTION, itemId, 'payload', 'data'));
  } catch {
    // payload subdoc may not exist
  }
  await deleteDoc(doc(db, COMMUNITY_ITEMS_COLLECTION, itemId));
}

export async function updateCommunityItemCounterInFirestore(
  itemId: string,
  patch: { likesCount?: number; downloadsCount?: number }
): Promise<void> {
  try {
    const { db, doc, setDoc } = await loadFirebase();
    await setDoc(
      doc(db, COMMUNITY_ITEMS_COLLECTION, itemId),
      {
        ...patch,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch {
    // ignore for unauthenticated / seed items
  }
}
