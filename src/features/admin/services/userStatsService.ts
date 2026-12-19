/**
 * BestNotes User Telemetry & Admin Analytics Service
 * Domain: Telemetry, Session Tracking & Multi-User Analytics
 */

import { loadFirebase, type User } from '../../../services/firebaseLazy';
import type { Notebook } from '../../../types/note';
import type { UserProfileStats, AdminAggregateMetrics } from '../types';
import { computeTotalNotebooksSizeBytes as unifiedComputeTotalNotebooksSizeBytes } from '../../../utils/notebookStorageSize';
import type { AccountRole } from '../../community/accountRoleStore';

export const ADMIN_EMAIL = 'freiderikoskostas@gmail.com';

const ACTIVE_DAYS_SET_KEY_PREFIX = 'bestnotes_active_days_';
const TODAY_SECONDS_KEY_PREFIX = 'bestnotes_active_secs_';

function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Tracks active engagement seconds for the current user.
 */
export function recordActiveSecondsLocally(uid: string, deltaSec: number): void {
  if (!uid || deltaSec <= 0) return;
  try {
    const today = getTodayKey();
    const daySecsKey = `${TODAY_SECONDS_KEY_PREFIX}${uid}_${today}`;
    const curSecs = parseInt(localStorage.getItem(daySecsKey) || '0', 10) || 0;
    localStorage.setItem(daySecsKey, String(curSecs + deltaSec));

    const daysSetKey = `${ACTIVE_DAYS_SET_KEY_PREFIX}${uid}`;
    let recordedDays: string[] = [];
    try {
      const raw = localStorage.getItem(daysSetKey);
      if (raw) recordedDays = JSON.parse(raw);
    } catch {
      // ignore
    }
    if (!recordedDays.includes(today)) {
      recordedDays.push(today);
      localStorage.setItem(daysSetKey, JSON.stringify(recordedDays));
    }
  } catch {
    // ignore
  }
}

/**
 * Calculates total accumulated seconds and active days for the current user.
 */
export function getUserActivitySummaryLocally(uid: string): {
  totalSeconds: number;
  activeDaysCount: number;
  avgDailyMinutes: number;
} {
  try {
    const daysSetKey = `${ACTIVE_DAYS_SET_KEY_PREFIX}${uid}`;
    let recordedDays: string[] = [];
    try {
      const raw = localStorage.getItem(daysSetKey);
      if (raw) recordedDays = JSON.parse(raw);
    } catch {
      // ignore
    }
    if (!recordedDays.includes(getTodayKey())) {
      recordedDays.push(getTodayKey());
    }

    let totalSeconds = 0;
    for (const d of recordedDays) {
      const secs = parseInt(localStorage.getItem(`${TODAY_SECONDS_KEY_PREFIX}${uid}_${d}`) || '0', 10) || 0;
      totalSeconds += secs;
    }

    // Baseline minimum 120s if brand new active session
    if (totalSeconds < 120) totalSeconds = 120;
    const activeDaysCount = Math.max(1, recordedDays.length);
    const avgDailyMinutes = Math.round((totalSeconds / 60) / activeDaysCount);

    return { totalSeconds, activeDaysCount, avgDailyMinutes };
  } catch {
    return { totalSeconds: 120, activeDaysCount: 1, avgDailyMinutes: 2 };
  }
}

/**
 * Estimates total storage bytes consumed by user's notebooks (unified with App.tsx)
 */
export function computeTotalNotebooksSizeBytes(notebooks: Notebook[]): number {
  return unifiedComputeTotalNotebooksSizeBytes(notebooks);
}

/**
 * Synthesizes a UserProfileStats object from the currently authenticated User and notebooks
 */
export function buildUserProfileFromUser(
  user: User,
  notebooks: Notebook[] = []
): UserProfileStats {
  const uid = user.uid;
  const { totalSeconds, activeDaysCount, avgDailyMinutes } = getUserActivitySummaryLocally(uid);
  const totalSizeBytes = computeTotalNotebooksSizeBytes(notebooks);
  const nowIso = new Date().toISOString();
  const createdAt = user.metadata?.creationTime
    ? new Date(user.metadata.creationTime).toISOString()
    : nowIso;

  const providerDisplayName =
    user.providerData?.find((p) => typeof p?.displayName === 'string' && p.displayName.trim())
      ?.displayName?.trim() || '';
  const providerPhotoURL =
    user.providerData?.find((p) => typeof p?.photoURL === 'string' && p.photoURL.trim())
      ?.photoURL?.trim() || '';
  const resolvedDisplayName =
    (typeof user.displayName === 'string' && user.displayName.trim()) ||
    providerDisplayName ||
    user.email?.split('@')[0] ||
    'Χρήστης BestNotes';
  const resolvedPhotoURL =
    (typeof user.photoURL === 'string' && user.photoURL.trim()) || providerPhotoURL;

  const isAdminAccount = (user.email || '').trim().toLowerCase() === ADMIN_EMAIL.toLowerCase();
  const profile: UserProfileStats = {
    uid,
    email: user.email || '',
    displayName: resolvedDisplayName,
    createdAt,
    lastSeenAt: nowIso,
    notebooksCount: Number(notebooks.length) || 0,
    totalSizeBytes: Number(totalSizeBytes) || 0,
    totalActiveSeconds: Math.max(60, Number(totalSeconds) || 60),
    activeDaysCount: Math.max(1, Number(activeDaysCount) || 1),
    avgDailyMinutes: Math.max(1, Number(avgDailyMinutes) || 1),
    ...(isAdminAccount ? { accountRole: 'teacher' as const } : {}),
    updatedAt: nowIso,
  };

  if (resolvedPhotoURL) {
    profile.photoURL = resolvedPhotoURL;
  }

  return profile;
}

/**
 * Synchronizes user profile and metrics to Firestore `user_profiles/{uid}`
 */
export async function syncCurrentUserProfileStats(
  user: User,
  notebooks: Notebook[] = []
): Promise<UserProfileStats | null> {
  if (!user || !user.uid) return null;
  try {
    const { db, doc, setDoc } = await loadFirebase();
    const profileData = buildUserProfileFromUser(user, notebooks);
    const docRef = doc(db, 'user_profiles', user.uid);
    // Write clean payload to Firestore (no undefined values)
    await setDoc(docRef, { ...profileData }, { merge: true });
    return profileData;
  } catch (err) {
    console.error('[Telemetry] syncCurrentUserProfileStats error:', err);
    return null;
  }
}

/**
 * Admin: Queries and retrieves all registered user profiles
 * Also scans the fallback `users` collection to include all registered users
 */
export async function fetchAdminUsersList(
  currentUser?: User | null,
  notebooks: Notebook[] = []
): Promise<UserProfileStats[]> {
  const { db, collection, getDocs, query, orderBy, limit } = await loadFirebase();
  const userMap = new Map<string, UserProfileStats>();

  // 1. Always include the authenticated admin as a user in the statistics
  if (currentUser && currentUser.uid) {
    const adminProfile = buildUserProfileFromUser(currentUser, notebooks);
    userMap.set(currentUser.uid, adminProfile);
    void syncCurrentUserProfileStats(currentUser, notebooks);
  }

  // 2. Fetch all registered user profiles from `user_profiles`
  try {
    const colRef = collection(db, 'user_profiles');
    let snap;
    try {
      const q = query(colRef, orderBy('lastSeenAt', 'desc'), limit(500));
      snap = await getDocs(q);
    } catch {
      snap = await getDocs(colRef);
    }

    snap.forEach((d) => {
      const data = d.data() as UserProfileStats;
      if (data && data.uid) {
        if (currentUser && data.uid === currentUser.uid) {
          const fresh = buildUserProfileFromUser(currentUser, notebooks);
          userMap.set(data.uid, {
            ...data,
            ...fresh,
            notebooksCount: Math.max(data.notebooksCount || 0, notebooks.length),
            totalSizeBytes: Math.max(data.totalSizeBytes || 0, fresh.totalSizeBytes),
          });
        } else {
          userMap.set(data.uid, data);
        }
      }
    });
  } catch (err) {
    console.warn('[Admin] fetch user_profiles error:', err);
  }

  // 3. Scan the classic `users` collection for users registered before user_profiles
  try {
    const usersColRef = collection(db, 'users');
    const usersSnap = await getDocs(usersColRef);
    for (const uDoc of usersSnap.docs) {
      const uid = uDoc.id;
      if (!userMap.has(uid)) {
        const uData = uDoc.data();
        const email = uData.email || uData.driveEmail || uData.userEmail || '';
        const displayName =
          uData.displayName ||
          uData.fullName ||
          uData.name ||
          (email ? email.split('@')[0] : `Χρήστης (UID: ${uid.slice(0, 6)})`);
        const updatedAt = uData.updatedAt || new Date().toISOString();

        userMap.set(uid, {
          uid,
          email,
          displayName,
          createdAt: updatedAt,
          lastSeenAt: updatedAt,
          notebooksCount: 1,
          totalSizeBytes: 10240,
          totalActiveSeconds: 120,
          activeDaysCount: 1,
          avgDailyMinutes: 2,
          updatedAt,
        });
      }
    }
  } catch (err) {
    console.debug('[Admin] scanning users collection skipped:', err);
  }

  const sortedUsers = Array.from(userMap.values()).sort((a, b) =>
    (b.lastSeenAt || b.updatedAt || '').localeCompare(a.lastSeenAt || a.updatedAt || '')
  );

  // 4. Auto-backfill all existing users without an explicit accountRole as 'teacher' in Firestore
  const isCurrentAdmin =
    (currentUser?.email || '').trim().toLowerCase() === ADMIN_EMAIL.toLowerCase();
  if (isCurrentAdmin) {
    const missingRoleUsers = sortedUsers.filter((u) => !u.accountRole);
    if (missingRoleUsers.length > 0) {
      await Promise.allSettled(
        missingRoleUsers.map(async (u) => {
          await assignUserAccountRoleInFirestore(u, 'teacher');
          u.accountRole = 'teacher';
        })
      );
    }
  }

  return sortedUsers;
}

/**
 * Admin: Assigns or updates `accountRole` ('teacher' | 'student') in Firestore `user_profiles/{uid}`.
 * Safely seeds required schema fields if a legacy user doc did not exist in `user_profiles` yet.
 */
export async function assignUserAccountRoleInFirestore(
  targetUser: UserProfileStats,
  role: AccountRole
): Promise<void> {
  if (!targetUser?.uid) return;
  const { db, doc, getDoc, setDoc } = await loadFirebase();
  const docRef = doc(db, 'user_profiles', targetUser.uid);
  const nowIso = new Date().toISOString();
  const existing = await getDoc(docRef);
  if (existing.exists()) {
    await setDoc(
      docRef,
      {
        accountRole: role,
        updatedAt: nowIso,
      },
      { merge: true }
    );
  } else {
    const safeEmail =
      (targetUser.email && targetUser.email.trim()) ||
      `${targetUser.uid}@explainboards.app`;
    await setDoc(
      docRef,
      {
        uid: targetUser.uid,
        email: safeEmail.slice(0, 320),
        displayName: (targetUser.displayName || 'Χρήστης').slice(0, 256),
        ...(targetUser.photoURL ? { photoURL: targetUser.photoURL.slice(0, 2048) } : {}),
        createdAt: targetUser.createdAt || nowIso,
        lastSeenAt: targetUser.lastSeenAt || nowIso,
        notebooksCount: Number(targetUser.notebooksCount) || 0,
        totalSizeBytes: Number(targetUser.totalSizeBytes) || 0,
        totalActiveSeconds: Number(targetUser.totalActiveSeconds) || 120,
        activeDaysCount: Number(targetUser.activeDaysCount) || 1,
        avgDailyMinutes: Number(targetUser.avgDailyMinutes) || 2,
        accountRole: role,
        updatedAt: nowIso,
      },
      { merge: true }
    );
  }
}

/**
 * Admin: Grants or revokes read-only Admin Workspace Viewer access (`canViewAdminWorkspace`)
 * for a specific user in Firestore `user_profiles/{uid}`.
 * Enforced by Firestore Security Rules so only `isAdmin()` can toggle this flag.
 */
export async function assignUserAdminViewerAccessInFirestore(
  targetUser: UserProfileStats,
  enabled: boolean,
  adminOwnerUid: string
): Promise<void> {
  if (!targetUser?.uid || !adminOwnerUid) return;
  const { db, doc, getDoc, setDoc } = await loadFirebase();
  const docRef = doc(db, 'user_profiles', targetUser.uid);
  const nowIso = new Date().toISOString();
  const existing = await getDoc(docRef);
  if (existing.exists()) {
    await setDoc(
      docRef,
      {
        canViewAdminWorkspace: enabled,
        adminWorkspaceOwnerUid: enabled ? adminOwnerUid : '',
        updatedAt: nowIso,
      },
      { merge: true }
    );
  } else {
    const safeEmail =
      (targetUser.email && targetUser.email.trim()) ||
      `${targetUser.uid}@explainboards.app`;
    await setDoc(
      docRef,
      {
        uid: targetUser.uid,
        email: safeEmail.slice(0, 320),
        displayName: (targetUser.displayName || 'Χρήστης').slice(0, 256),
        ...(targetUser.photoURL ? { photoURL: targetUser.photoURL.slice(0, 2048) } : {}),
        createdAt: targetUser.createdAt || nowIso,
        lastSeenAt: targetUser.lastSeenAt || nowIso,
        notebooksCount: Number(targetUser.notebooksCount) || 0,
        totalSizeBytes: Number(targetUser.totalSizeBytes) || 0,
        totalActiveSeconds: Number(targetUser.totalActiveSeconds) || 120,
        activeDaysCount: Number(targetUser.activeDaysCount) || 1,
        avgDailyMinutes: Number(targetUser.avgDailyMinutes) || 2,
        canViewAdminWorkspace: enabled,
        adminWorkspaceOwnerUid: enabled ? adminOwnerUid : '',
        updatedAt: nowIso,
      },
      { merge: true }
    );
  }
}

/**
 * Computes high-level KPI aggregate metrics across all users
 */
export function computeAdminMetrics(users: UserProfileStats[]): AdminAggregateMetrics {
  const totalUsers = users.length;
  let totalNotebooks = 0;
  let totalSizeBytes = 0;
  let totalDailyMinutes = 0;
  let adminNotebooksCount = 0;
  let adminSizeBytes = 0;
  let adminActiveMinutes = 0;

  const todayStr = new Date().toISOString().slice(0, 10);
  let activeTodayCount = 0;

  for (const u of users) {
    const isAdm = u.email === ADMIN_EMAIL;
    if (isAdm) {
      adminNotebooksCount += u.notebooksCount || 0;
      adminSizeBytes += u.totalSizeBytes || 0;
      adminActiveMinutes += u.avgDailyMinutes || 0;
    }
    totalNotebooks += u.notebooksCount || 0;
    totalSizeBytes += u.totalSizeBytes || 0;
    totalDailyMinutes += u.avgDailyMinutes || 0;
    if (u.lastSeenAt && u.lastSeenAt.startsWith(todayStr)) {
      activeTodayCount++;
    }
  }

  const otherUsersNotebooksCount = Math.max(0, totalNotebooks - adminNotebooksCount);
  const otherUsersSizeBytes = Math.max(0, totalSizeBytes - adminSizeBytes);
  const avgDailyMinutesAll = totalUsers > 0 ? Math.round(totalDailyMinutes / totalUsers) : 0;

  return {
    totalUsers,
    totalNotebooks,
    totalSizeBytes,
    avgDailyMinutesAll,
    activeTodayCount,
    adminNotebooksCount,
    otherUsersNotebooksCount,
    adminSizeBytes,
    otherUsersSizeBytes,
    adminActiveMinutes,
  };
}

/**
 * Format bytes into human readable KB, MB, GB
 */
export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  const gb = mb / 1024;
  return `${gb.toFixed(2)} GB`;
}

/**
 * Format minutes into readable Greek time string (π.χ. "45 λεπτά" ή "1ω 20λ")
 */
export function formatMinutesLabel(mins: number): string {
  if (!mins || mins <= 0) return '0 λ';
  if (mins < 60) return `${mins} λ/ημ`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}ω ${m > 0 ? `${m}λ` : ''}/ημ`;
}
