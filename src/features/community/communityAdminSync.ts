import type { Notebook } from '../../types/note';
import type { CommunityItem } from './types';
import { publishCommunityItemToFirestore } from './communityFirestoreService';
import { publishCommunityItem } from './communityLocalStore';

export const COMMUNITY_ADMIN_EDIT_PREFIX = 'community-admin-edit::';

interface ActiveAdminEditSession {
  item: CommunityItem;
  ownerUid: string;
  debounceTimer?: ReturnType<typeof setTimeout>;
  lastSerialized?: string;
}

const activeSessions = new Map<string, ActiveAdminEditSession>();
const statusListeners = new Set<() => void>();
let lastSaveStatus: 'idle' | 'saving' | 'saved' | 'error' = 'idle';

function notifyStatus(): void {
  statusListeners.forEach((fn) => fn());
}

export function getCommunityAdminSaveStatus(): 'idle' | 'saving' | 'saved' | 'error' {
  return lastSaveStatus;
}

export function subscribeCommunityAdminSaveStatus(fn: () => void): () => void {
  statusListeners.add(fn);
  return () => statusListeners.delete(fn);
}

export function isCommunityAdminEditNotebookId(nbId?: string | null): boolean {
  return Boolean(nbId && nbId.startsWith(COMMUNITY_ADMIN_EDIT_PREFIX));
}

export function buildCommunityAdminEditNotebookId(itemId: string): string {
  return `${COMMUNITY_ADMIN_EDIT_PREFIX}${itemId}`;
}

export function registerCommunityAdminEditSession(
  nbId: string,
  item: CommunityItem,
  ownerUid: string
): void {
  activeSessions.set(nbId, { item, ownerUid });
  lastSaveStatus = 'idle';
  notifyStatus();
}

function estimateSizeKb(nb: Notebook): number {
  try {
    return Math.max(8, Math.round(new Blob([JSON.stringify(nb)]).size / 1024));
  } catch {
    return Math.max(12, (nb.pages?.length || 1) * 18);
  }
}

export async function flushCommunityAdminEditNotebook(nb: Notebook): Promise<boolean> {
  const sess = activeSessions.get(nb.id);
  if (!sess) return false;
  if (sess.debounceTimer) {
    clearTimeout(sess.debounceTimer);
    sess.debounceTimer = undefined;
  }

  const cleanNotebook: Notebook = {
    ...nb,
    id: sess.item.id,
    folder: '',
    updatedAt: new Date().toISOString(),
  };

  const updatedItem: CommunityItem = {
    ...sess.item,
    ownerUid: sess.item.ownerUid || sess.ownerUid,
    hasPayload: true,
    isDemoSeed: false,
    title: nb.title?.trim() || sess.item.title,
    pageCount: nb.pages?.length || 1,
    sizeKb: estimateSizeKb(cleanNotebook),
    sourceNotebook: cleanNotebook,
  };

  lastSaveStatus = 'saving';
  notifyStatus();
  try {
    await publishCommunityItemToFirestore(updatedItem, sess.ownerUid);
    publishCommunityItem(updatedItem);
    sess.item = updatedItem;
    sess.lastSerialized = JSON.stringify(nb.pages);
    lastSaveStatus = 'saved';
    notifyStatus();
    return true;
  } catch (err) {
    console.error('[CommunityAdminSync] Failed to save community item:', err);
    lastSaveStatus = 'error';
    notifyStatus();
    return false;
  }
}

export function scheduleCommunityAdminEditSync(nb: Notebook): void {
  const sess = activeSessions.get(nb.id);
  if (!sess) return;
  const sig = JSON.stringify(nb.pages);
  if (sess.lastSerialized === undefined) {
    sess.lastSerialized = sig;
    return;
  }
  if (sig === sess.lastSerialized) return;
  if (sess.debounceTimer) clearTimeout(sess.debounceTimer);
  lastSaveStatus = 'saving';
  notifyStatus();
  sess.debounceTimer = setTimeout(() => {
    void flushCommunityAdminEditNotebook(nb);
  }, 1600);
}
