import { loadFirebase } from '../../services/firebaseLazy';

export type AccountRole = 'teacher' | 'student';

const ACCOUNT_ROLE_KEY = 'explainboards_account_role_v1';

export function getSavedAccountRole(): AccountRole {
  if (typeof window === 'undefined') return 'teacher';
  try {
    const raw = localStorage.getItem(ACCOUNT_ROLE_KEY);
    return raw === 'student' ? 'student' : 'teacher';
  } catch {
    return 'teacher';
  }
}

export function setSavedAccountRole(role: AccountRole): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(ACCOUNT_ROLE_KEY, role);
  } catch {
    // ignore
  }
}

/**
 * Persists the user's chosen role ('teacher' | 'student') to `user_profiles/{uid}.accountRole`.
 * If the profile doc doesn't exist yet, creates it with valid baseline schema fields.
 */
export async function saveUserAccountRoleToFirestore(
  user: { uid: string; email?: string | null; displayName?: string | null; photoURL?: string | null },
  role: AccountRole
): Promise<void> {
  setSavedAccountRole(role);
  if (!user?.uid) return;
  try {
    const { db, doc, getDoc, setDoc } = await loadFirebase();
    const ref = doc(db, 'user_profiles', user.uid);
    const snap = await getDoc(ref);
    const nowIso = new Date().toISOString();
    if (snap.exists()) {
      await setDoc(
        ref,
        {
          accountRole: role,
          updatedAt: nowIso,
          lastSeenAt: nowIso,
        },
        { merge: true }
      );
    } else {
      await setDoc(
        ref,
        {
          uid: user.uid,
          email: (user.email || 'user@explainboards.app').slice(0, 320),
          displayName: (user.displayName || '').slice(0, 256),
          ...(user.photoURL ? { photoURL: user.photoURL.slice(0, 2048) } : {}),
          createdAt: nowIso,
          lastSeenAt: nowIso,
          updatedAt: nowIso,
          notebooksCount: 0,
          totalSizeBytes: 0,
          totalActiveSeconds: 0,
          activeDaysCount: 1,
          avgDailyMinutes: 0,
          accountRole: role,
        },
        { merge: true }
      );
    }
  } catch (err) {
    console.warn('[AccountRole] Failed to persist accountRole to Firestore:', err);
  }
}
