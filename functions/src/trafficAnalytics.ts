import * as crypto from 'crypto';
import { onCall } from 'firebase-functions/v2/https';
import { getAthensDayKey } from './geminiQuotaAndPlanGuard';
import {
  ADMIN_EMAIL,
  ALLOWED_CORS_ORIGINS,
  admin,
  db,
} from './shared';

// =========================================================================
// REAL UNIQUE VISITORS TELEMETRY (GDPR-SAFE ANONYMOUS IP HASH + ADMIN IP EXCLUSION)
// Automatically excludes all IPs used by Admin (2 Mac minis, 2 iPads, 1 MacBook, etc.)
// even in Incognito or secondary browsers, and counts real unique devices & unique IPs/day.
// =========================================================================
const ADMIN_EXCLUDED_IPS_DOC = 'app_config/admin_excluded_ips';
const ADMIN_IP_TTL_MS = 45 * 24 * 60 * 60 * 1000; // 45 days
let cachedAdminIpHashes: { expiresAt: number; hashes: Set<string> } | null = null;

function extractClientIp(rawReq: { headers?: Record<string, unknown>; ip?: string } | undefined): string {
  if (!rawReq) return '';
  const xff = rawReq.headers?.['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim();
  }
  if (Array.isArray(xff) && typeof xff[0] === 'string' && xff[0].trim()) {
    return xff[0].split(',')[0].trim();
  }
  return typeof rawReq.ip === 'string' ? rawReq.ip.trim() : '';
}

function sha256Short(input: string, len = 20): string {
  return crypto.createHash('sha256').update(input).digest('hex').slice(0, len);
}

async function getAdminExcludedIpHashes(): Promise<Set<string>> {
  const now = Date.now();
  if (cachedAdminIpHashes && now < cachedAdminIpHashes.expiresAt) {
    return cachedAdminIpHashes.hashes;
  }
  const snap = await db.doc(ADMIN_EXCLUDED_IPS_DOC).get();
  const rawMap = (snap.exists ? snap.data()?.ipHashes : null) as Record<string, number> | null;
  const active = new Set<string>();
  if (rawMap && typeof rawMap === 'object') {
    for (const [hash, ts] of Object.entries(rawMap)) {
      if (typeof ts === 'number' && now - ts <= ADMIN_IP_TTL_MS) {
        active.add(hash);
      }
    }
  }
  cachedAdminIpHashes = { expiresAt: now + 5 * 60 * 1000, hashes: active };
  return active;
}

export const recordUniqueVisitor = onCall(
  {
    region: 'europe-west1',
    cors: ALLOWED_CORS_ORIGINS,
    consumeAppCheckToken: false,
    maxInstances: 4,
    timeoutSeconds: 15,
    memory: '256MiB',
  },
  async (request) => {
    const data = (request.data || {}) as {
      mode?: 'visit' | 'register_admin_ip';
      deviceId?: string;
      isGuest?: boolean;
    };

    const clientIp = extractClientIp(request.rawRequest as any);
    const adminIpHash = clientIp ? sha256Short(`${clientIp}:eb-admin-ip-v1`, 24) : '';
    const tokenEmail =
      typeof request.auth?.token?.email === 'string'
        ? request.auth.token.email.trim().toLowerCase()
        : '';
    const isAdminCaller = tokenEmail === ADMIN_EMAIL;

    // 1. Admin device auto-registration: remember this IP hash (never raw IP) so all 5 admin devices
    //    (2 Mac minis, 2 iPads, 1 MacBook) are excluded automatically — even in Incognito!
    if (isAdminCaller || data.mode === 'register_admin_ip') {
      if (!isAdminCaller) {
        return { status: 'ignored_unauth_admin_reg' };
      }
      if (adminIpHash) {
        const now = Date.now();
        const docRef = db.doc(ADMIN_EXCLUDED_IPS_DOC);
        const snap = await docRef.get();
        const existing = ((snap.exists ? snap.data()?.ipHashes : {}) || {}) as Record<string, number>;
        const pruned: Record<string, number> = {};
        for (const [h, ts] of Object.entries(existing)) {
          if (typeof ts === 'number' && now - ts <= ADMIN_IP_TTL_MS) {
            pruned[h] = ts;
          }
        }
        pruned[adminIpHash] = now;
        await docRef.set(
          {
            ipHashes: pruned,
            count: Object.keys(pruned).length,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
        cachedAdminIpHashes = {
          expiresAt: now + 5 * 60 * 1000,
          hashes: new Set(Object.keys(pruned)),
        };
      }
      return { status: 'admin_ip_registered' };
    }

    // 2. Exclude any visit coming from any of Admin's known IP hashes
    if (adminIpHash) {
      const excludedHashes = await getAdminExcludedIpHashes();
      if (excludedHashes.has(adminIpHash)) {
        return { status: 'ignored_admin_ip' };
      }
    }

    // 3. Deduplicate real unique visitors per Athens day by anonymous device hash + daily IP hash
    const today = getAthensDayKey(new Date());
    const rawDeviceId =
      typeof data.deviceId === 'string' && data.deviceId.trim().length >= 6
        ? data.deviceId.trim().slice(0, 64)
        : '';
    const deviceHash = rawDeviceId ? sha256Short(`${rawDeviceId}:${today}:eb-dev-v1`, 16) : '';
    const dailyIpHash = clientIp ? sha256Short(`${clientIp}:${today}:eb-ip-v1`, 16) : '';
    const isGuest = data.isGuest !== false && !request.auth?.uid;

    if (!deviceHash && !dailyIpHash) {
      return { status: 'ignored_no_id' };
    }

    const uniqueDocRef = db.collection('daily_traffic_unique').doc(today);
    const trafficDocRef = db.collection('daily_traffic').doc(today);

    const result = await db.runTransaction(async (tx) => {
      const snap = await tx.get(uniqueDocRef);
      const docData = snap.exists ? snap.data() || {} : {};
      const devList: string[] = Array.isArray(docData.deviceHashes) ? docData.deviceHashes : [];
      const ipList: string[] = Array.isArray(docData.ipHashes) ? docData.ipHashes : [];

      const isNewDevice = Boolean(deviceHash) && !devList.includes(deviceHash) && devList.length < 10000;
      const isNewIp = Boolean(dailyIpHash) && !ipList.includes(dailyIpHash) && ipList.length < 10000;

      if (!isNewDevice && !isNewIp) {
        return { isNewDevice: false, isNewIp: false };
      }

      const uniqueUpdate: Record<string, unknown> = {
        date: today,
        updatedAt: new Date().toISOString(),
      };
      if (isNewDevice) {
        uniqueUpdate.deviceHashes = admin.firestore.FieldValue.arrayUnion(deviceHash);
      }
      if (isNewIp) {
        uniqueUpdate.ipHashes = admin.firestore.FieldValue.arrayUnion(dailyIpHash);
      }
      tx.set(uniqueDocRef, uniqueUpdate, { merge: true });

      const trafficUpdate: Record<string, unknown> = {
        date: today,
        updatedAt: new Date().toISOString(),
      };
      if (isNewDevice) {
        trafficUpdate.uniqueVisitors = admin.firestore.FieldValue.increment(1);
        if (isGuest) {
          trafficUpdate.uniqueGuestVisitors = admin.firestore.FieldValue.increment(1);
        } else {
          trafficUpdate.uniqueRegisteredVisitors = admin.firestore.FieldValue.increment(1);
        }
      }
      if (isNewIp) {
        trafficUpdate.uniqueIps = admin.firestore.FieldValue.increment(1);
      }
      tx.set(trafficDocRef, trafficUpdate, { merge: true });

      return { isNewDevice, isNewIp };
    });

    return { status: 'recorded', ...result };
  }
);
