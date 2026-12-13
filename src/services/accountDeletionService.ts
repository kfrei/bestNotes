/**
 * Complete Firebase Auth & Cloud Firestore Account Deletion Service (GDPR / App Store compliant).
 * Deletes all user-owned Firestore documents (`users/{uid}/notebooks/*`, `users/{uid}`,
 * `user_profiles/{uid}`, `public_live_pdfs`, `community_items`), clears local caches,
 * and permanently removes the Firebase Authentication account.
 */

import {
  deleteUser,
  EmailAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  type User,
} from 'firebase/auth';
import { loadFirebase } from './firebaseLazy';

export interface AccountDeletionResult {
  deletedNotebooksCount: number;
  requiresPasswordReauth?: boolean;
}

async function deleteAllUserFirestoreData(uid: string): Promise<number> {
  const { db, collection, getDocs, doc, deleteDoc, query, where } = await loadFirebase();
  let deletedNotebooksCount = 0;

  // 1. Delete all personal notebooks & chunks under `users/{uid}/notebooks`
  try {
    const nbSnap = await getDocs(collection(db, 'users', uid, 'notebooks'));
    deletedNotebooksCount = nbSnap.size;
    await Promise.allSettled(
      nbSnap.docs.map((d) => deleteDoc(doc(db, 'users', uid, 'notebooks', d.id)))
    );
  } catch (err) {
    console.warn('[AccountDeletion] Failed clearing users/{uid}/notebooks:', err);
  }

  // 2. Delete user's published Live PDFs (`public_live_pdfs` where ownerUid == uid)
  try {
    const liveQ = query(collection(db, 'public_live_pdfs'), where('ownerUid', '==', uid));
    const liveSnap = await getDocs(liveQ);
    await Promise.allSettled(
      liveSnap.docs.map((d) => deleteDoc(doc(db, 'public_live_pdfs', d.id)))
    );
  } catch (err) {
    console.warn('[AccountDeletion] Failed clearing public_live_pdfs:', err);
  }

  // 3. Delete user's shared Community items (`community_items` where ownerUid == uid)
  try {
    const commQ = query(collection(db, 'community_items'), where('ownerUid', '==', uid));
    const commSnap = await getDocs(commQ);
    await Promise.allSettled(
      commSnap.docs.map(async (d) => {
        try {
          const payloadSnap = await getDocs(collection(db, 'community_items', d.id, 'payload'));
          await Promise.allSettled(
            payloadSnap.docs.map((pd) => deleteDoc(doc(db, 'community_items', d.id, 'payload', pd.id)))
          );
        } catch {
          // ignore
        }
        await deleteDoc(doc(db, 'community_items', d.id));
      })
    );
  } catch (err) {
    console.warn('[AccountDeletion] Failed clearing community_items:', err);
  }

  // 4. Delete root `users/{uid}` and `user_profiles/{uid}`
  await Promise.allSettled([
    deleteDoc(doc(db, 'users', uid)),
    deleteDoc(doc(db, 'user_profiles', uid)),
  ]);

  return deletedNotebooksCount;
}

function clearLocalUserCaches(uid: string): void {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (
        k.includes(uid) ||
        k.startsWith('bestnotes_') ||
        k.startsWith('explainboards_account_role')
      ) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
    sessionStorage.clear();
  } catch {
    // ignore storage errors
  }
}

/**
 * Permanently deletes the signed-in user's Firestore data and Firebase Auth account.
 * If Firebase Auth requires recent login:
 * - For Google/Apple providers: triggers popup re-authentication automatically.
 * - For Email/Password providers: uses `passwordForReauth` if provided, otherwise returns `{ requiresPasswordReauth: true }`.
 */
export async function deleteCurrentUserAccountCompletely(
  user: User,
  passwordForReauth?: string
): Promise<AccountDeletionResult> {
  const { auth, googleProvider, appleProvider } = await loadFirebase();
  const activeUser = auth.currentUser || user;
  if (!activeUser || !activeUser.uid) {
    throw new Error('Δεν βρέθηκε ενεργός συνδεδεμένος λογαριασμός.');
  }

  const uid = activeUser.uid;
  const providerIds = (activeUser.providerData || []).map((p) => p?.providerId || '');
  const isPasswordAccount = providerIds.includes('password');
  const isGoogleAccount = providerIds.includes('google.com');
  const isAppleAccount = providerIds.includes('apple.com');

  // If password was supplied explicitly for re-auth, reauthenticate BEFORE deleting Firestore docs
  if (passwordForReauth && activeUser.email && isPasswordAccount) {
    const cred = EmailAuthProvider.credential(activeUser.email, passwordForReauth);
    await reauthenticateWithCredential(activeUser, cred);
  }

  // Delete all Firestore documents owned by this user while their auth token is still valid
  const deletedNotebooksCount = await deleteAllUserFirestoreData(uid);

  // Now delete the Firebase Auth account
  try {
    await deleteUser(activeUser);
  } catch (err: any) {
    if (err?.code === 'auth/requires-recent-login') {
      if (isGoogleAccount) {
        await reauthenticateWithPopup(activeUser, googleProvider);
        await deleteUser(activeUser);
      } else if (isAppleAccount) {
        await reauthenticateWithPopup(activeUser, appleProvider);
        await deleteUser(activeUser);
      } else if (isPasswordAccount && activeUser.email) {
        if (!passwordForReauth) {
          return { deletedNotebooksCount, requiresPasswordReauth: true };
        }
        const cred = EmailAuthProvider.credential(activeUser.email, passwordForReauth);
        await reauthenticateWithCredential(activeUser, cred);
        await deleteUser(activeUser);
      } else {
        throw err;
      }
    } else {
      throw err;
    }
  }

  clearLocalUserCaches(uid);
  return { deletedNotebooksCount };
}
