import * as crypto from 'crypto';
import * as admin from 'firebase-admin';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { defineSecret, defineString } from 'firebase-functions/params';
import {
  DEFAULT_SERVER_PLANS,
  evaluateServerPlanAndAiQuota,
  getAthensDayKey,
  getAthensIsoWeekKey,
  normalizeServerAiUsage,
  resolveServerEffectivePlan,
  type ServerAiUsageSnapshot,
  type ServerPlanLimits,
} from './geminiQuotaAndPlanGuard';

admin.initializeApp();
const db = admin.firestore();

const PROJECT_ID = 'bestnotes-2026';
const ADMIN_EMAIL = 'freiderikoskostas@gmail.com';
const MONITORING_SERVICE_ACCOUNT = '867655609873-compute@developer.gserviceaccount.com';

function sanitizeGcpProjectId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return '';
  // GCP Project IDs: 6-30 lowercase letters, digits, or hyphens; start with letter; no trailing hyphen
  return /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(trimmed) ? trimmed : '';
}

function mergeDateCounts(
  a: Record<string, number>,
  b: Record<string, number>
): Record<string, number> {
  const out: Record<string, number> = { ...a };
  for (const [k, v] of Object.entries(b)) {
    out[k] = (out[k] || 0) + v;
  }
  return out;
}

const GOOGLE_OAUTH_CLIENT_ID = defineString('GOOGLE_OAUTH_CLIENT_ID', {
  default: '867655609873-t8lm31dtq13mkmeuc5tkn8t0odum0bhf.apps.googleusercontent.com',
});
const GOOGLE_OAUTH_CLIENT_SECRET = defineSecret('GOOGLE_OAUTH_CLIENT_SECRET');

const ALLOWED_CORS_ORIGINS = [
  'https://explainboards.web.app',
  'https://explainboards.firebaseapp.com',
  'https://mybestnotes.web.app',
  'https://mybestnotes.firebaseapp.com',
  'https://bestnotes-2026.web.app',
  'https://bestnotes-2026.firebaseapp.com',
  /^http:\/\/localhost:\d+$/,
  /^http:\/\/127\.0\.0\.1:\d+$/,
];

interface GoogleTokenResponse {
  access_token?: string;
  expires_in?: number;
  refresh_token?: string;
  scope?: string;
  token_type?: string;
  id_token?: string;
  error?: string;
  error_description?: string;
}

function getUtcDateString(d = new Date()): string {
  return d.toISOString().slice(0, 10);
}

async function recordServerFunctionMetric(
  fields: Record<string, number>
): Promise<void> {
  try {
    const today = getUtcDateString();
    const payload: Record<string, unknown> = {
      date: today,
      updatedAt: new Date().toISOString(),
    };
    for (const [k, v] of Object.entries(fields)) {
      if (v !== 0) {
        payload[k] = admin.firestore.FieldValue.increment(v);
      }
    }
    await db.collection('firebase_usage_daily').doc(today).set(payload, { merge: true });
  } catch {
    // Non-blocking telemetry
  }
}

async function fetchGoogleUserInfoEmail(accessToken: string): Promise<string | null> {
  try {
    const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { email?: string };
    return json.email || null;
  } catch {
    return null;
  }
}

/**
 * Retrieves an OAuth2 access token for the Cloud Functions runtime service account
 * so we can read official Google Cloud Monitoring v3 billable metrics (`monitoring.timeSeries.list`).
 */
async function getRuntimeServiceAccountToken(): Promise<string | null> {
  try {
    const metaRes = await fetch(
      'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token',
      { headers: { 'Metadata-Flavor': 'Google' } }
    );
    if (metaRes.ok) {
      const metaJson = (await metaRes.json()) as { access_token?: string };
      if (metaJson.access_token) return metaJson.access_token;
    }
  } catch {
    // Fallback to Admin SDK credential outside Cloud Run metadata environment
  }
  try {
    const cred = admin.app().options.credential;
    if (cred && typeof cred.getAccessToken === 'function') {
      const tok = await cred.getAccessToken();
      if (tok?.access_token) return tok.access_token;
    }
  } catch {
    // ignore
  }
  return null;
}

/**
 * Called ONCE when the user connects Google Drive (GoodNotes-style offline OAuth2 authorization code exchange).
 * Stores the long-lived `refresh_token` in server-only Firestore (`drivePrivateTokens/{uid}`)
 * so neither iPad nor Mac mini ever needs to open an OAuth popup window again.
 */
export const exchangeDriveAuthCode = onCall(
  {
    region: 'europe-west1',
    cors: ALLOWED_CORS_ORIGINS,
    secrets: [GOOGLE_OAUTH_CLIENT_SECRET],
    maxInstances: 3,
  },
  async (request) => {
    const uid = request.auth?.uid;
    if (!uid) {
      throw new HttpsError('unauthenticated', 'Απαιτείται σύνδεση χρήστη.');
    }

    void recordServerFunctionMetric({ fnTotalCalls: 1, fnDriveAuthExchanges: 1 });

    const code = typeof request.data?.code === 'string' ? request.data.code.trim() : '';
    const redirectUri =
      typeof request.data?.redirectUri === 'string' && request.data.redirectUri.trim()
        ? request.data.redirectUri.trim()
        : 'postmessage';

    if (!code) {
      throw new HttpsError('invalid-argument', 'Λείπει ο κωδικός εξουσιοδότησης (code).');
    }

    const clientId = GOOGLE_OAUTH_CLIENT_ID.value().trim();
    const clientSecret = GOOGLE_OAUTH_CLIENT_SECRET.value().trim();
    if (!clientId || !clientSecret) {
      throw new HttpsError('failed-precondition', 'Λείπουν τα Google OAuth credentials στον server.');
    }

    const body = new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    });

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });

    const tokenData = (await tokenRes.json()) as GoogleTokenResponse;
    if (!tokenRes.ok || !tokenData.access_token) {
      throw new HttpsError(
        'permission-denied',
        tokenData.error_description || tokenData.error || 'Αποτυχία ανταλλαγής κωδικού Google Drive.'
      );
    }

    const now = Date.now();
    const expiresInSec = Number(tokenData.expires_in || 3599);
    const expiresAtMs = now + expiresInSec * 1000;
    const email =
      (await fetchGoogleUserInfoEmail(tokenData.access_token)) ||
      (typeof request.auth?.token?.email === 'string' ? request.auth.token.email : '') ||
      '';

    const privateRef = db.collection('drivePrivateTokens').doc(uid);
    const existingPrivateSnap = await privateRef.get();
    const existingRefreshToken = existingPrivateSnap.exists
      ? (existingPrivateSnap.data()?.refreshToken as string | undefined)
      : undefined;
    const finalRefreshToken = tokenData.refresh_token || existingRefreshToken || '';

    if (!finalRefreshToken) {
      throw new HttpsError(
        'failed-precondition',
        'Η Google δεν επέστρεψε refresh_token. Δοκιμάστε ξανά με επιλογή λογαριασμού.'
      );
    }

    await privateRef.set(
      {
        refreshToken: finalRefreshToken,
        cachedAccessToken: tokenData.access_token,
        cachedExpiresAtMs: expiresAtMs,
        email,
        scope: tokenData.scope || '',
        updatedAt: new Date(now).toISOString(),
      },
      { merge: true }
    );

    await db
      .collection('users')
      .doc(uid)
      .set(
        {
          driveOfflineLinked: true,
          ...(email ? { driveEmail: email } : {}),
          driveAccessTokenV3: tokenData.access_token,
          driveTokenIssuedAtV3: now,
          updatedAt: new Date(now).toISOString(),
        },
        { merge: true }
      );

    return {
      accessToken: tokenData.access_token,
      expiresAtMs,
      issuedAt: now,
      email,
      offlineLinked: true,
    };
  }
);

/**
 * Silent background Google Drive token refresher (0 popups, 0 window.open, works across Mac mini & iPad PWA!).
 * Returns a cached valid access_token or exchanges the server-stored refresh_token in ~80ms.
 */
export const getFreshDriveAccessToken = onCall(
  {
    region: 'europe-west1',
    cors: ALLOWED_CORS_ORIGINS,
    secrets: [GOOGLE_OAUTH_CLIENT_SECRET],
    maxInstances: 3,
  },
  async (request) => {
    const uid = request.auth?.uid;
    if (!uid) {
      throw new HttpsError('unauthenticated', 'Απαιτείται σύνδεση χρήστη.');
    }

    const forceRefresh = Boolean(request.data?.forceRefresh);
    const privateRef = db.collection('drivePrivateTokens').doc(uid);
    const snap = await privateRef.get();
    if (!snap.exists) {
      void recordServerFunctionMetric({ fnTotalCalls: 1 });
      throw new HttpsError('not-found', 'NO_DRIVE_REFRESH_TOKEN');
    }

    const docData = snap.data() || {};
    const refreshToken = typeof docData.refreshToken === 'string' ? docData.refreshToken : '';
    if (!refreshToken) {
      void recordServerFunctionMetric({ fnTotalCalls: 1 });
      throw new HttpsError('not-found', 'NO_DRIVE_REFRESH_TOKEN');
    }

    const now = Date.now();
    const cachedToken = typeof docData.cachedAccessToken === 'string' ? docData.cachedAccessToken : '';
    const cachedExpiresAtMs = typeof docData.cachedExpiresAtMs === 'number' ? docData.cachedExpiresAtMs : 0;
    const savedEmail = typeof docData.email === 'string' ? docData.email : '';

    // Reuse cached token if it still has > 6 minutes remaining and caller didn't request forced refresh
    if (!forceRefresh && cachedToken && cachedExpiresAtMs - now > 6 * 60 * 1000) {
      void recordServerFunctionMetric({ fnTotalCalls: 1, fnDriveCacheHits: 1 });
      return {
        accessToken: cachedToken,
        expiresAtMs: cachedExpiresAtMs,
        issuedAt: cachedExpiresAtMs - 3600 * 1000,
        email: savedEmail,
        fromCache: true,
      };
    }

    const clientId = GOOGLE_OAUTH_CLIENT_ID.value().trim();
    const clientSecret = GOOGLE_OAUTH_CLIENT_SECRET.value().trim();
    if (!clientId || !clientSecret) {
      throw new HttpsError('failed-precondition', 'Λείπουν τα Google OAuth credentials στον server.');
    }

    const body = new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    });

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });

    const tokenData = (await tokenRes.json()) as GoogleTokenResponse;
    if (!tokenRes.ok || !tokenData.access_token) {
      void recordServerFunctionMetric({ fnTotalCalls: 1 });
      if (tokenData.error === 'invalid_grant') {
        await db
          .collection('users')
          .doc(uid)
          .set(
            {
              driveOfflineLinked: false,
              updatedAt: new Date(now).toISOString(),
            },
            { merge: true }
          );
        throw new HttpsError('permission-denied', 'DRIVE_REFRESH_REVOKED');
      }
      throw new HttpsError(
        'unavailable',
        tokenData.error_description || tokenData.error || 'Αποτυχία ανανέωσης Google Drive token.'
      );
    }

    const expiresInSec = Number(tokenData.expires_in || 3599);
    const expiresAtMs = now + expiresInSec * 1000;

    await privateRef.set(
      {
        cachedAccessToken: tokenData.access_token,
        cachedExpiresAtMs: expiresAtMs,
        updatedAt: new Date(now).toISOString(),
      },
      { merge: true }
    );

    await db
      .collection('users')
      .doc(uid)
      .set(
        {
          driveOfflineLinked: true,
          ...(savedEmail ? { driveEmail: savedEmail } : {}),
          driveAccessTokenV3: tokenData.access_token,
          driveTokenIssuedAtV3: now,
          updatedAt: new Date(now).toISOString(),
        },
        { merge: true }
      );

    void recordServerFunctionMetric({ fnTotalCalls: 1, fnDriveRefreshCalls: 1 });

    return {
      accessToken: tokenData.access_token,
      expiresAtMs,
      issuedAt: now,
      email: savedEmail,
      fromCache: false,
    };
  }
);

interface MonitoringPoint {
  interval?: { startTime?: string; endTime?: string };
  value?: { int64Value?: string; doubleValue?: number };
}

interface MonitoringResponse {
  timeSeries?: Array<{
    metric?: { labels?: Record<string, string> };
    resource?: { labels?: Record<string, string> };
    points?: MonitoringPoint[];
  }>;
  nextPageToken?: string;
}

async function queryDailyMonitoringSeries(
  accessToken: string,
  metricType: string,
  startIso: string,
  endIso: string,
  extraFilter?: string
): Promise<Record<string, number>> {
  const byDate: Record<string, number> = {};
  try {
    const filterExpr = extraFilter
      ? `metric.type="${metricType}" AND ${extraFilter}`
      : `metric.type="${metricType}"`;
    const url =
      `https://monitoring.googleapis.com/v3/projects/${PROJECT_ID}/timeSeries` +
      `?filter=${encodeURIComponent(filterExpr)}` +
      `&interval.startTime=${encodeURIComponent(startIso)}` +
      `&interval.endTime=${encodeURIComponent(endIso)}` +
      `&aggregation.alignmentPeriod=86400s` +
      `&aggregation.perSeriesAligner=ALIGN_SUM` +
      `&aggregation.crossSeriesReducer=REDUCE_SUM`;

    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) return byDate;
    const data = (await res.json()) as MonitoringResponse;
    for (const ts of data.timeSeries || []) {
      for (const pt of ts.points || []) {
        const day = pt.interval?.startTime?.slice(0, 10);
        if (!day) continue;
        const val = Number(pt.value?.int64Value ?? pt.value?.doubleValue ?? 0) || 0;
        byDate[day] = (byDate[day] || 0) + val;
      }
    }
  } catch {
    // ignore individual metric fetch failure
  }
  return byDate;
}

async function queryLatestGaugeSumBytes(
  accessToken: string,
  metricType: string,
  nowMs: number
): Promise<number> {
  try {
    const startIso = new Date(nowMs - 48 * 60 * 60 * 1000).toISOString();
    const endIso = new Date(nowMs).toISOString();
    const filterExpr = `metric.type="${metricType}"`;
    const url =
      `https://monitoring.googleapis.com/v3/projects/${PROJECT_ID}/timeSeries` +
      `?filter=${encodeURIComponent(filterExpr)}` +
      `&interval.startTime=${encodeURIComponent(startIso)}` +
      `&interval.endTime=${encodeURIComponent(endIso)}` +
      `&aggregation.alignmentPeriod=3600s` +
      `&aggregation.perSeriesAligner=ALIGN_MAX` +
      `&aggregation.crossSeriesReducer=REDUCE_SUM`;

    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) return 0;
    const data = (await res.json()) as MonitoringResponse;
    let latestTime = '';
    let latestVal = 0;
    for (const ts of data.timeSeries || []) {
      for (const pt of ts.points || []) {
        const t = pt.interval?.endTime || pt.interval?.startTime || '';
        const val = Number(pt.value?.int64Value ?? pt.value?.doubleValue ?? 0) || 0;
        if (t >= latestTime && val > 0) {
          latestTime = t;
          latestVal = val;
        }
      }
    }
    return Math.round(latestVal);
  } catch {
    return 0;
  }
}

async function queryDailyGeminiApiSeries(
  accessToken: string,
  projectId: string,
  startIso: string,
  endIso: string
): Promise<{
  okByDate: Record<string, number>;
  errByDate: Record<string, number>;
  accessible: boolean;
  statusCode: number;
}> {
  const okByDate: Record<string, number> = {};
  const errByDate: Record<string, number> = {};
  if (!projectId) {
    return { okByDate, errByDate, accessible: false, statusCode: 0 };
  }
  try {
    const filterExpr =
      'metric.type="serviceruntime.googleapis.com/api/request_count" AND resource.labels.service="generativelanguage.googleapis.com"';
    const baseUrl =
      `https://monitoring.googleapis.com/v3/projects/${encodeURIComponent(projectId)}/timeSeries` +
      `?filter=${encodeURIComponent(filterExpr)}` +
      `&interval.startTime=${encodeURIComponent(startIso)}` +
      `&interval.endTime=${encodeURIComponent(endIso)}` +
      `&aggregation.alignmentPeriod=86400s` +
      `&aggregation.perSeriesAligner=ALIGN_SUM` +
      `&aggregation.crossSeriesReducer=REDUCE_SUM` +
      `&aggregation.groupByFields=resource.labels.method` +
      `&aggregation.groupByFields=metric.labels.response_code_class`;

    let pageToken = '';
    let lastStatus = 200;
    for (let page = 0; page < 5; page++) {
      const url = pageToken
        ? `${baseUrl}&pageToken=${encodeURIComponent(pageToken)}`
        : baseUrl;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      lastStatus = res.status;
      if (!res.ok) {
        return { okByDate, errByDate, accessible: false, statusCode: res.status };
      }
      const data = (await res.json()) as MonitoringResponse;
      for (const ts of data.timeSeries || []) {
        const method = ts.resource?.labels?.method || '';
        const codeClass = ts.metric?.labels?.response_code_class || '';
        if (method && !method.includes('GenerateContent') && !method.includes('Generate')) {
          // Keep non-2xx errors when method is unknown/empty; skip read-only ListModels/GetModel calls
          if (codeClass === '2xx' || method !== 'unknown') continue;
        }
        for (const pt of ts.points || []) {
          const day = pt.interval?.startTime?.slice(0, 10);
          if (!day) continue;
          const val = Number(pt.value?.int64Value ?? pt.value?.doubleValue ?? 0) || 0;
          if (codeClass === '2xx') {
            okByDate[day] = (okByDate[day] || 0) + val;
          } else {
            errByDate[day] = (errByDate[day] || 0) + val;
          }
        }
      }
      if (!data.nextPageToken) break;
      pageToken = data.nextPageToken;
    }
    return { okByDate, errByDate, accessible: true, statusCode: lastStatus };
  } catch {
    return { okByDate, errByDate, accessible: false, statusCode: 0 };
  }
}

let cachedAdminUsagePayload: { expiresAt: number; data: unknown } | null = null;

/**
 * Admin-only live Firebase & Google Cloud Monitoring telemetry + exact EUR cost calculator.
 * Pulls exact daily & monthly Firestore Reads/Writes/Deletes, Cloud Functions requests,
 * Firebase Hosting bandwidth, Silent Drive token refreshes, and Gemini AI calls.
 */
export const getAdminFirebaseUsageStats = onCall(
  {
    region: 'europe-west1',
    cors: ALLOWED_CORS_ORIGINS,
    maxInstances: 2,
  },
  async (request) => {
    const uid = request.auth?.uid;
    const callerEmail =
      typeof request.auth?.token?.email === 'string' ? request.auth.token.email.toLowerCase() : '';
    if (!uid || callerEmail !== ADMIN_EMAIL) {
      throw new HttpsError('permission-denied', 'Πρόσβαση μόνο για τον διαχειριστή.');
    }

    const forceRefresh = Boolean(request.data?.forceRefresh);
    const saveGeminiProjectId = Boolean(request.data?.saveGeminiProjectId);
    const rawRequestedGeminiProjectId =
      typeof request.data?.geminiProjectId === 'string'
        ? request.data.geminiProjectId.trim().toLowerCase()
        : undefined;

    if (
      rawRequestedGeminiProjectId !== undefined &&
      rawRequestedGeminiProjectId !== '' &&
      !sanitizeGcpProjectId(rawRequestedGeminiProjectId)
    ) {
      throw new HttpsError(
        'invalid-argument',
        'Μη έγκυρο Google Cloud Project ID (6–30 πεζοί λατινικοί χαρακτήρες, αριθμοί ή παύλες χωρίς τελική παύλα, π.χ. gen-lang-client-0123456789).'
      );
    }

    if (saveGeminiProjectId) {
      const sanitizedToSave = sanitizeGcpProjectId(rawRequestedGeminiProjectId ?? '');
      await db.collection('app_config').doc('gemini').set(
        {
          monitoringProjectId: sanitizedToSave,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      cachedAdminUsagePayload = null;
    }

    const nowMs = Date.now();
    const bypassCache =
      forceRefresh || saveGeminiProjectId || rawRequestedGeminiProjectId !== undefined;
    if (!bypassCache && cachedAdminUsagePayload && cachedAdminUsagePayload.expiresAt > nowMs) {
      return cachedAdminUsagePayload.data;
    }

    void recordServerFunctionMetric({ fnTotalCalls: 1, fnAdminStatsCalls: 1 });

    const now = new Date();
    // Query last 62 days aligned cleanly to UTC midnight boundaries
    const endMidnightTomorrow = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0)
    );
    const start62d = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 61, 0, 0, 0)
    );
    const startIso = start62d.toISOString();
    const endIso = endMidnightTomorrow.toISOString();

    const [saToken, fnDailySnap, trafficSnap, drivePrivSnap, geminiConfigSnap] = await Promise.all([
      getRuntimeServiceAccountToken(),
      db.collection('firebase_usage_daily').orderBy('date', 'desc').limit(65).get(),
      db.collection('daily_traffic').orderBy('date', 'desc').limit(65).get(),
      db.collection('drivePrivateTokens').doc(uid).get(),
      db.collection('app_config').doc('gemini').get(),
    ]);

    const storedGeminiProjectId = sanitizeGcpProjectId(
      geminiConfigSnap.exists ? geminiConfigSnap.data()?.monitoringProjectId : ''
    );
    const envGeminiProjectId = sanitizeGcpProjectId(process.env.GEMINI_MONITORING_PROJECT_ID);
    const requestedGeminiProjectId =
      rawRequestedGeminiProjectId !== undefined
        ? sanitizeGcpProjectId(rawRequestedGeminiProjectId)
        : undefined;
    const geminiProjectId =
      requestedGeminiProjectId !== undefined
        ? requestedGeminiProjectId
        : storedGeminiProjectId || envGeminiProjectId || '';

    let monitoringAvailable = false;
    let geminiMonitoringConnected = false;
    let geminiMonitoringStatusCode = 0;
    let readsByDate: Record<string, number> = {};
    let writesByDate: Record<string, number> = {};
    let deletesByDate: Record<string, number> = {};
    let runReqByDate: Record<string, number> = {};
    let cfExecByDate: Record<string, number> = {};
    let hostingBytesByDate: Record<string, number> = {};
    let geminiApiOkByDate: Record<string, number> = {};
    let geminiApiErrByDate: Record<string, number> = {};

    let hostingStorageBytes = 0;
    if (saToken) {
      const shouldQueryExtraGeminiProject =
        Boolean(geminiProjectId) && geminiProjectId !== PROJECT_ID;

      const [
        reads,
        writes,
        deletes,
        runReqs,
        cfExecs,
        hostBytes,
        primaryGeminiApi,
        extraGeminiApi,
        hostStorageBytes,
      ] = await Promise.all([
        queryDailyMonitoringSeries(
          saToken,
          'firestore.googleapis.com/document/read_count',
          startIso,
          endIso
        ),
        queryDailyMonitoringSeries(
          saToken,
          'firestore.googleapis.com/document/write_count',
          startIso,
          endIso
        ),
        queryDailyMonitoringSeries(
          saToken,
          'firestore.googleapis.com/document/delete_count',
          startIso,
          endIso
        ),
        queryDailyMonitoringSeries(
          saToken,
          'run.googleapis.com/request_count',
          startIso,
          endIso
        ),
        queryDailyMonitoringSeries(
          saToken,
          'cloudfunctions.googleapis.com/function/execution_count',
          startIso,
          endIso
        ),
        queryDailyMonitoringSeries(
          saToken,
          'firebasehosting.googleapis.com/network/sent_bytes_count',
          startIso,
          endIso
        ),
        queryDailyGeminiApiSeries(saToken, PROJECT_ID, startIso, endIso),
        shouldQueryExtraGeminiProject
          ? queryDailyGeminiApiSeries(saToken, geminiProjectId, startIso, endIso)
          : Promise.resolve(null),
        queryLatestGaugeSumBytes(
          saToken,
          'firebasehosting.googleapis.com/storage/total_bytes',
          now.getTime()
        ),
      ]);
      readsByDate = reads;
      writesByDate = writes;
      deletesByDate = deletes;
      runReqByDate = runReqs;
      cfExecByDate = cfExecs;
      hostingBytesByDate = hostBytes;
      geminiApiOkByDate = extraGeminiApi
        ? mergeDateCounts(primaryGeminiApi.okByDate, extraGeminiApi.okByDate)
        : primaryGeminiApi.okByDate;
      geminiApiErrByDate = extraGeminiApi
        ? mergeDateCounts(primaryGeminiApi.errByDate, extraGeminiApi.errByDate)
        : primaryGeminiApi.errByDate;
      hostingStorageBytes = hostStorageBytes;

      if (shouldQueryExtraGeminiProject && extraGeminiApi) {
        geminiMonitoringConnected = extraGeminiApi.accessible;
        geminiMonitoringStatusCode = extraGeminiApi.statusCode;
      } else if (geminiProjectId === PROJECT_ID) {
        geminiMonitoringConnected = primaryGeminiApi.accessible;
        geminiMonitoringStatusCode = primaryGeminiApi.statusCode;
      }

      monitoringAvailable =
        Object.keys(reads).length > 0 ||
        Object.keys(writes).length > 0 ||
        Object.keys(hostBytes).length > 0 ||
        Object.keys(runReqs).length > 0 ||
        Object.keys(geminiApiOkByDate).length > 0 ||
        Object.keys(geminiApiErrByDate).length > 0 ||
        hostStorageBytes > 0;
    }

    const fnCustomByDate: Record<
      string,
      {
        fnTotalCalls: number;
        fnDriveRefreshCalls: number;
        fnDriveCacheHits: number;
        fnDriveAuthExchanges: number;
        fnAdminStatsCalls: number;
      }
    > = {};
    fnDailySnap.forEach((docSnap) => {
      const d = docSnap.data() || {};
      const dateKey = (typeof d.date === 'string' && d.date) || docSnap.id;
      fnCustomByDate[dateKey] = {
        fnTotalCalls: Number(d.fnTotalCalls) || 0,
        fnDriveRefreshCalls: Number(d.fnDriveRefreshCalls) || 0,
        fnDriveCacheHits: Number(d.fnDriveCacheHits) || 0,
        fnDriveAuthExchanges: Number(d.fnDriveAuthExchanges) || 0,
        fnAdminStatsCalls: Number(d.fnAdminStatsCalls) || 0,
      };
    });

    const aiByDate: Record<string, { ocrTotal: number; visits: number }> = {};
    trafficSnap.forEach((docSnap) => {
      const d = docSnap.data() || {};
      const dateKey = (typeof d.date === 'string' && d.date) || docSnap.id;
      aiByDate[dateKey] = {
        ocrTotal: Number(d.ocrTotalCount) || 0,
        visits: Number(d.totalVisits) || 0,
      };
    });

    // Official Firebase Blaze Free Tier & Europe Pricing (converted at ~0.93 EUR/USD)
    const USD_TO_EUR = 0.93;
    const FREE_READS_PER_DAY = 50_000;
    const FREE_WRITES_PER_DAY = 20_000;
    const FREE_DELETES_PER_DAY = 20_000;
    const FREE_HOSTING_BYTES_PER_DAY = 360 * 1024 * 1024; // legacy Spark reference
    const FREE_HOSTING_BYTES_PER_MONTH = 10 * 1024 * 1024 * 1024; // 10 GB/month cumulative on Blaze plan
    const FREE_FUNCTIONS_PER_MONTH = 2_000_000;
    const FREE_GEMINI_PER_DAY = 1_500;

    // Build complete sorted list of dates
    const allDatesSet = new Set<string>([
      getUtcDateString(now),
      ...Object.keys(readsByDate),
      ...Object.keys(writesByDate),
      ...Object.keys(deletesByDate),
      ...Object.keys(runReqByDate),
      ...Object.keys(cfExecByDate),
      ...Object.keys(hostingBytesByDate),
      ...Object.keys(geminiApiOkByDate),
      ...Object.keys(geminiApiErrByDate),
      ...Object.keys(fnCustomByDate),
      ...Object.keys(aiByDate),
    ]);

    const sortedDatesAsc = Array.from(allDatesSet)
      .filter((dt) => /^\d{4}-\d{2}-\d{2}$/.test(dt) && dt >= startIso.slice(0, 10))
      .sort((a, b) => a.localeCompare(b));

    // Track cumulative monthly function invocations (2M/month) & Hosting CDN transfer (10 GB/month on Blaze)!
    const monthFnAccum: Record<string, number> = {};
    const monthHostingBytesAccum: Record<string, number> = {};

    const dailyRowsAsc = sortedDatesAsc.map((date) => {
      const monthKey = date.slice(0, 7); // YYYY-MM
      const fsReads = Math.round(readsByDate[date] || 0);
      const fsWrites = Math.round(writesByDate[date] || 0);
      const fsDeletes = Math.round(deletesByDate[date] || 0);
      const monFn = Math.max(Math.round(runReqByDate[date] || 0), Math.round(cfExecByDate[date] || 0));
      const customFn = fnCustomByDate[date]?.fnTotalCalls || 0;
      const fnCalls = Math.max(monFn, customFn);
      const hostingBytes = Math.round(hostingBytesByDate[date] || 0);
      const geminiApiCalls = Math.round(geminiApiOkByDate[date] || 0);
      const geminiApiErrors = Math.round(geminiApiErrByDate[date] || 0);
      const geminiCalls = Math.max(geminiApiCalls, aiByDate[date]?.ocrTotal || 0);
      // Estimated Gemini Flash OCR cost on Blaze Paid Tier 1 (~800 input + ~150 output tokens ≈ $0.0005 / call ≈ 0.000465 EUR)
      const geminiEstCostEur = geminiApiCalls * 0.0005 * USD_TO_EUR;
      const visits = aiByDate[date]?.visits || 0;
      const driveRefreshes = fnCustomByDate[date]?.fnDriveRefreshCalls || 0;
      const driveCacheHits = fnCustomByDate[date]?.fnDriveCacheHits || 0;
      const driveLinks = fnCustomByDate[date]?.fnDriveAuthExchanges || 0;

      const prevMonthFn = monthFnAccum[monthKey] || 0;
      const nextMonthFn = prevMonthFn + fnCalls;
      monthFnAccum[monthKey] = nextMonthFn;

      const prevMonthHostingBytes = monthHostingBytesAccum[monthKey] || 0;
      const nextMonthHostingBytes = prevMonthHostingBytes + hostingBytes;
      monthHostingBytesAccum[monthKey] = nextMonthHostingBytes;

      const billableReads = Math.max(0, fsReads - FREE_READS_PER_DAY);
      const billableWrites = Math.max(0, fsWrites - FREE_WRITES_PER_DAY);
      const billableDeletes = Math.max(0, fsDeletes - FREE_DELETES_PER_DAY);
      const billableHostingBytes = Math.max(
        0,
        nextMonthHostingBytes - Math.max(FREE_HOSTING_BYTES_PER_MONTH, prevMonthHostingBytes)
      );
      const billableFnToday = Math.max(
        0,
        nextMonthFn - Math.max(FREE_FUNCTIONS_PER_MONTH, prevMonthFn)
      );

      // Official Blaze overage rates:
      // Reads: $0.06 / 100k | Writes: $0.18 / 100k | Deletes: $0.02 / 100k
      // Hosting: $0.15 / GB | Functions: $0.40 / 1M
      const costReadsEur = (billableReads / 100_000) * 0.06 * USD_TO_EUR;
      const costWritesEur = (billableWrites / 100_000) * 0.18 * USD_TO_EUR;
      const costDeletesEur = (billableDeletes / 100_000) * 0.02 * USD_TO_EUR;
      const costHostingEur = (billableHostingBytes / (1024 * 1024 * 1024)) * 0.15 * USD_TO_EUR;
      const costFnEur = (billableFnToday / 1_000_000) * 0.40 * USD_TO_EUR;
      const exactBillableCostEur =
        costReadsEur + costWritesEur + costDeletesEur + costHostingEur + costFnEur;

      // Theoretical value covered by Free Tier (so admin sees how much free quota saved!)
      const rawValueWithoutFreeTierEur =
        ((fsReads / 100_000) * 0.06 +
          (fsWrites / 100_000) * 0.18 +
          (fsDeletes / 100_000) * 0.02 +
          (hostingBytes / (1024 * 1024 * 1024)) * 0.15 +
          (fnCalls / 1_000_000) * 0.40) *
        USD_TO_EUR;

      return {
        date,
        month: monthKey,
        fsReads,
        fsWrites,
        fsDeletes,
        fnCalls,
        driveRefreshes,
        driveCacheHits,
        driveLinks,
        hostingBytes,
        geminiCalls,
        geminiApiCalls,
        geminiApiErrors,
        geminiEstCostEur: Number(geminiEstCostEur.toFixed(6)),
        visits,
        billableReads,
        billableWrites,
        billableDeletes,
        billableHostingBytes,
        billableFnToday,
        exactCostEur: Number(exactBillableCostEur.toFixed(6)),
        totalWithGeminiEstEur: Number((exactBillableCostEur + geminiEstCostEur).toFixed(6)),
        savedByFreeTierEur: Number(
          Math.max(0, rawValueWithoutFreeTierEur - exactBillableCostEur).toFixed(6)
        ),
      };
    });

    const daily = [...dailyRowsAsc].reverse(); // Newest day first

    // Group monthly summaries
    const monthlyMap: Record<
      string,
      {
        month: string;
        daysCount: number;
        fsReads: number;
        fsWrites: number;
        fsDeletes: number;
        fnCalls: number;
        driveRefreshes: number;
        driveCacheHits: number;
        hostingBytes: number;
        geminiCalls: number;
        geminiApiCalls: number;
        geminiApiErrors: number;
        geminiEstCostEur: number;
        exactCostEur: number;
        totalWithGeminiEstEur: number;
        savedByFreeTierEur: number;
      }
    > = {};

    for (const r of dailyRowsAsc) {
      if (!monthlyMap[r.month]) {
        monthlyMap[r.month] = {
          month: r.month,
          daysCount: 0,
          fsReads: 0,
          fsWrites: 0,
          fsDeletes: 0,
          fnCalls: 0,
          driveRefreshes: 0,
          driveCacheHits: 0,
          hostingBytes: 0,
          geminiCalls: 0,
          geminiApiCalls: 0,
          geminiApiErrors: 0,
          geminiEstCostEur: 0,
          exactCostEur: 0,
          totalWithGeminiEstEur: 0,
          savedByFreeTierEur: 0,
        };
      }
      const m = monthlyMap[r.month];
      m.daysCount += 1;
      m.fsReads += r.fsReads;
      m.fsWrites += r.fsWrites;
      m.fsDeletes += r.fsDeletes;
      m.fnCalls += r.fnCalls;
      m.driveRefreshes += r.driveRefreshes;
      m.driveCacheHits += r.driveCacheHits;
      m.hostingBytes += r.hostingBytes;
      m.geminiCalls += r.geminiCalls;
      m.geminiApiCalls += r.geminiApiCalls;
      m.geminiApiErrors += r.geminiApiErrors;
      m.geminiEstCostEur = Number((m.geminiEstCostEur + r.geminiEstCostEur).toFixed(6));
      m.exactCostEur = Number((m.exactCostEur + r.exactCostEur).toFixed(6));
      m.totalWithGeminiEstEur = Number((m.totalWithGeminiEstEur + r.totalWithGeminiEstEur).toFixed(6));
      m.savedByFreeTierEur = Number((m.savedByFreeTierEur + r.savedByFreeTierEur).toFixed(6));
    }

    const FREE_HOSTING_STORAGE_BYTES = 10 * 1024 * 1024 * 1024; // 10 GB free tier total
    const billableHostingStorageBytes = Math.max(0, hostingStorageBytes - FREE_HOSTING_STORAGE_BYTES);
    const hostingStorageEstMonthlyCostEur = Number(
      ((billableHostingStorageBytes / (1024 * 1024 * 1024)) * 0.026 * USD_TO_EUR).toFixed(6)
    );

    const currentMonthKey = getUtcDateString(now).slice(0, 7);
    if (monthlyMap[currentMonthKey] && hostingStorageEstMonthlyCostEur > 0) {
      monthlyMap[currentMonthKey].exactCostEur = Number(
        (monthlyMap[currentMonthKey].exactCostEur + hostingStorageEstMonthlyCostEur).toFixed(6)
      );
      monthlyMap[currentMonthKey].totalWithGeminiEstEur = Number(
        (
          monthlyMap[currentMonthKey].totalWithGeminiEstEur + hostingStorageEstMonthlyCostEur
        ).toFixed(6)
      );
    }

    const monthly = Object.values(monthlyMap).sort((a, b) => b.month.localeCompare(a.month));

    const privData = drivePrivSnap.exists ? drivePrivSnap.data() || {} : {};
    const driveOfflineStatus = {
      linked: Boolean(privData.refreshToken),
      email: typeof privData.email === 'string' ? privData.email : '',
      updatedAt: typeof privData.updatedAt === 'string' ? privData.updatedAt : '',
      tokenExpiresAtMs: typeof privData.cachedExpiresAtMs === 'number' ? privData.cachedExpiresAtMs : 0,
    };

    const resultPayload = {
      projectId: PROJECT_ID,
      geminiProjectId,
      geminiMonitoringConnected,
      geminiMonitoringStatusCode,
      monitoringServiceAccount: MONITORING_SERVICE_ACCOUNT,
      fetchedAt: new Date().toISOString(),
      monitoringAvailable,
      hostingStorage: {
        totalBytes: hostingStorageBytes,
        freeLimitBytes: FREE_HOSTING_STORAGE_BYTES,
        billableBytes: billableHostingStorageBytes,
        estMonthlyCostEur: hostingStorageEstMonthlyCostEur,
      },
      quotas: {
        freeReadsPerDay: FREE_READS_PER_DAY,
        freeWritesPerDay: FREE_WRITES_PER_DAY,
        freeDeletesPerDay: FREE_DELETES_PER_DAY,
        freeHostingBytesPerDay: FREE_HOSTING_BYTES_PER_DAY,
        freeHostingBytesPerMonth: FREE_HOSTING_BYTES_PER_MONTH,
        freeFunctionsPerMonth: FREE_FUNCTIONS_PER_MONTH,
        freeGeminiPerDay: FREE_GEMINI_PER_DAY,
        budgetAlertEur: 5,
      },
      driveOfflineStatus,
      todayDate: getUtcDateString(now),
      currentMonth: getUtcDateString(now).slice(0, 7),
      daily,
      monthly,
    };

    if (rawRequestedGeminiProjectId === undefined || saveGeminiProjectId) {
      cachedAdminUsagePayload = {
        expiresAt: Date.now() + 60 * 1000,
        data: resultPayload,
      };
    }

    return resultPayload;
  }
);

// ============================================================================
// SECURE GEMINI CLOUD PROXY (`geminiGenerateProxy`)
// Keeps shared Gemini API keys strictly on the server (never exposed in client DevTools),
// enforces authentication, model allowlisting, per-UID sliding-window rate limiting,
// and automatic multi-key failover.
// ============================================================================

const GEMINI_MODEL_NAME_RE = /^gemini-[a-z0-9.-]{2,64}$/i;
const MAX_PROXY_BODY_CHARS = 5_500_000;
const USER_RATE_WINDOW_MS = 60_000;
const USER_MAX_CALLS_PER_MINUTE = 30;
const OPERATION_DEDUPE_TTL_MS = 2 * 60 * 1000;

let cachedServerGeminiKeys: { expiresAt: number; keys: string[] } | null = null;
let cachedServerPlansMap: { expiresAt: number; map: Map<string, ServerPlanLimits> } | null = null;
let cachedServerSecurityCfg: { expiresAt: number; enforceAppCheck: boolean } | null = null;
const perUidMinuteWindow = new Map<string, { windowStartMs: number; count: number }>();
const chargedOperationKeys = new Map<string, number>();

async function resolveServerPlansMap(): Promise<Map<string, ServerPlanLimits>> {
  if (cachedServerPlansMap && Date.now() < cachedServerPlansMap.expiresAt) {
    return cachedServerPlansMap.map;
  }
  const map = new Map<string, ServerPlanLimits>();
  for (const [k, defPlan] of Object.entries(DEFAULT_SERVER_PLANS)) {
    map.set(k, { ...defPlan });
  }
  try {
    const snap = await db.collection('app_plans').get();
    snap.forEach((docSnap) => {
      const d = docSnap.data() || {};
      const id = docSnap.id.trim().toLowerCase();
      if (!id) return;
      const base = DEFAULT_SERVER_PLANS[id];
      map.set(id, {
        id,
        name: typeof d.name === 'string' && d.name.trim() ? d.name.trim() : base?.name || id.toUpperCase(),
        isUnlimited: typeof d.isUnlimited === 'boolean' ? d.isUnlimited : Boolean(base?.isUnlimited),
        aiCallsPerDay:
          typeof d.aiCallsPerDay === 'number' ? Math.floor(d.aiCallsPerDay) : (base?.aiCallsPerDay ?? 3),
        aiCallsPerWeek:
          typeof d.aiCallsPerWeek === 'number' ? Math.floor(d.aiCallsPerWeek) : (base?.aiCallsPerWeek ?? 10),
        allowAutoTags:
          typeof d.allowAutoTags === 'boolean' ? d.allowAutoTags : Boolean(base?.allowAutoTags),
      });
    });
  } catch {
    // Fallback to DEFAULT_SERVER_PLANS if transient error
  }
  cachedServerPlansMap = {
    expiresAt: Date.now() + 5 * 60 * 1000,
    map,
  };
  return map;
}

async function resolveServerSecurityConfig(): Promise<{ enforceAppCheck: boolean }> {
  if (process.env.ENFORCE_APP_CHECK === 'true') {
    return { enforceAppCheck: true };
  }
  if (cachedServerSecurityCfg && Date.now() < cachedServerSecurityCfg.expiresAt) {
    return { enforceAppCheck: cachedServerSecurityCfg.enforceAppCheck };
  }
  let enforceAppCheck = false;
  try {
    const secSnap = await db.collection('app_config_private').doc('security').get();
    if (secSnap.exists) {
      enforceAppCheck = Boolean(secSnap.data()?.enforceAppCheck);
    }
  } catch {
    // ignore
  }
  cachedServerSecurityCfg = {
    expiresAt: Date.now() + 5 * 60 * 1000,
    enforceAppCheck,
  };
  return { enforceAppCheck };
}

function isOriginAllowedForProxy(originHeader: string | undefined): boolean {
  if (!originHeader) return true;
  const trimmed = originHeader.trim();
  return ALLOWED_CORS_ORIGINS.some((rule) =>
    typeof rule === 'string' ? rule === trimmed : rule.test(trimmed)
  );
}

function isOperationAlreadyCharged(uid: string, operationId: string): boolean {
  if (!operationId) return false;
  const nowMs = Date.now();
  const key = `${uid}::${operationId}`;
  const exp = chargedOperationKeys.get(key);
  if (exp && exp > nowMs) return true;
  if (exp) chargedOperationKeys.delete(key);
  return false;
}

function markOperationCharged(uid: string, operationId: string): void {
  if (!operationId) return;
  const nowMs = Date.now();
  chargedOperationKeys.set(`${uid}::${operationId}`, nowMs + OPERATION_DEDUPE_TTL_MS);
  if (chargedOperationKeys.size > 1000) {
    for (const [k, exp] of chargedOperationKeys.entries()) {
      if (exp <= nowMs) chargedOperationKeys.delete(k);
    }
  }
}

async function commitServerAiQuotaUsage(
  uid: string,
  userEmail: string,
  operationId: string
): Promise<ServerAiUsageSnapshot> {
  const now = new Date();
  const nowIso = now.toISOString();
  const todayKey = getAthensDayKey(now);
  const weekKey = getAthensIsoWeekKey(now);
  const profileRef = db.collection('user_profiles').doc(uid);

  const updated = await db.runTransaction(async (tx) => {
    const snap = await tx.get(profileRef);
    const data = snap.exists ? snap.data() || {} : null;
    const base = normalizeServerAiUsage(data, now);
    const nextUsage: ServerAiUsageSnapshot = {
      dayKey: todayKey,
      dayCount: base.dayCount + 1,
      weekKey,
      weekCount: base.weekCount + 1,
      totalCount: base.totalCount + 1,
      updatedAt: nowIso,
    };

    if (snap.exists) {
      tx.set(
        profileRef,
        {
          aiDayKey: nextUsage.dayKey,
          aiDayCount: nextUsage.dayCount,
          aiWeekKey: nextUsage.weekKey,
          aiWeekCount: nextUsage.weekCount,
          aiTotalCount: nextUsage.totalCount,
          updatedAt: nowIso,
        },
        { merge: true }
      );
    } else {
      const safeEmail = userEmail.trim() || `${uid}@user.local`;
      const safeName = safeEmail.split('@')[0] || 'Χρήστης';
      tx.set(
        profileRef,
        {
          uid,
          email: safeEmail,
          displayName: safeName,
          createdAt: nowIso,
          lastSeenAt: nowIso,
          notebooksCount: 0,
          totalSizeBytes: 0,
          totalActiveSeconds: 0,
          activeDaysCount: 1,
          avgDailyMinutes: 0,
          planId: 'free',
          aiDayKey: nextUsage.dayKey,
          aiDayCount: nextUsage.dayCount,
          aiWeekKey: nextUsage.weekKey,
          aiWeekCount: nextUsage.weekCount,
          aiTotalCount: nextUsage.totalCount,
          updatedAt: nowIso,
        },
        { merge: true }
      );
    }
    return nextUsage;
  });

  if (operationId) {
    markOperationCharged(uid, operationId);
  }
  return updated;
}

function parseCommaOrNewlineKeys(raw: unknown): string[] {
  if (typeof raw !== 'string') return [];
  return raw
    .split(/[\n,;]+/)
    .map((k) => k.trim())
    .filter((k) => k.length >= 20 && /^[A-Za-z0-9._-]+$/.test(k));
}

async function resolveServerGeminiApiKeys(): Promise<string[]> {
  if (cachedServerGeminiKeys && Date.now() < cachedServerGeminiKeys.expiresAt) {
    return cachedServerGeminiKeys.keys;
  }

  const collected: string[] = [];
  const seen = new Set<string>();
  const pushKey = (k: string) => {
    if (k && !seen.has(k)) {
      seen.add(k);
      collected.push(k);
    }
  };

  parseCommaOrNewlineKeys(process.env.GEMINI_API_KEYS).forEach(pushKey);
  parseCommaOrNewlineKeys(process.env.GEMINI_API_KEY).forEach(pushKey);

  // 1. Prefer server-only Firestore doc `app_config_private/gemini` (unreadable by all clients per default-deny rules)
  try {
    const privSnap = await db.collection('app_config_private').doc('gemini').get();
    if (privSnap.exists) {
      const d = privSnap.data() || {};
      if (Array.isArray(d.geminiApiKeys)) {
        d.geminiApiKeys.forEach((item: unknown) => parseCommaOrNewlineKeys(item).forEach(pushKey));
      }
      parseCommaOrNewlineKeys(d.geminiApiKey).forEach(pushKey);
    }
  } catch {
    // ignore
  }

  // 2. Fallback to existing Admin config doc `app_config/gemini` during transition
  if (collected.length === 0) {
    try {
      const pubSnap = await db.collection('app_config').doc('gemini').get();
      if (pubSnap.exists) {
        const d = pubSnap.data() || {};
        if (Array.isArray(d.geminiApiKeys)) {
          d.geminiApiKeys.forEach((item: unknown) => parseCommaOrNewlineKeys(item).forEach(pushKey));
        }
        parseCommaOrNewlineKeys(d.geminiApiKey).forEach(pushKey);
      }
    } catch {
      // ignore
    }
  }

  cachedServerGeminiKeys = {
    expiresAt: Date.now() + 5 * 60 * 1000,
    keys: collected,
  };
  return collected;
}

function checkUserProxyRateLimit(uid: string): boolean {
  const nowMs = Date.now();
  const entry = perUidMinuteWindow.get(uid);
  if (!entry || nowMs - entry.windowStartMs >= USER_RATE_WINDOW_MS) {
    perUidMinuteWindow.set(uid, { windowStartMs: nowMs, count: 1 });
    // Opportunistic cleanup so Map never grows unbounded
    if (perUidMinuteWindow.size > 500) {
      for (const [k, v] of perUidMinuteWindow.entries()) {
        if (nowMs - v.windowStartMs >= USER_RATE_WINDOW_MS) {
          perUidMinuteWindow.delete(k);
        }
      }
    }
    return true;
  }
  if (entry.count >= USER_MAX_CALLS_PER_MINUTE) {
    return false;
  }
  entry.count += 1;
  return true;
}

export const geminiGenerateProxy = onCall(
  {
    region: 'europe-west1',
    cors: ALLOWED_CORS_ORIGINS,
    consumeAppCheckToken: false,
    maxInstances: 6,
    timeoutSeconds: 60,
    memory: '256MiB',
  },
  async (request) => {
    const uid = request.auth?.uid;
    const tokenEmail = typeof request.auth?.token?.email === 'string' ? request.auth.token.email : '';
    if (!uid) {
      throw new HttpsError(
        'unauthenticated',
        'Απαιτείται σύνδεση λογαριασμού για χρήση εργαλείων AI.'
      );
    }

    const originHeader = request.rawRequest?.headers?.origin;
    if (!isOriginAllowedForProxy(typeof originHeader === 'string' ? originHeader : undefined)) {
      throw new HttpsError('permission-denied', 'Μη εξουσιοδοτημένο origin αιτήματος.');
    }

    const hasValidAppCheckToken = Boolean(request.app?.appId);
    const { enforceAppCheck } = await resolveServerSecurityConfig();
    if (hasValidAppCheckToken) {
      void recordServerFunctionMetric({ geminiAppCheckVerified: 1 });
    } else {
      void recordServerFunctionMetric({ geminiAppCheckMissing: 1 });
    }

    if (!checkUserProxyRateLimit(uid)) {
      return {
        status: 429,
        ok: false,
        rawText: null,
        error: 'Υπέρβαση ορίου αιτημάτων ανά λεπτό. Δοκίμασε ξανά σε λίγο.',
      };
    }

    const rawModel = String(request.data?.model || '')
      .trim()
      .replace(/^models\//, '');
    if (!GEMINI_MODEL_NAME_RE.test(rawModel)) {
      throw new HttpsError('invalid-argument', 'Μη έγκυρο όνομα μοντέλου Gemini.');
    }

    const feature = typeof request.data?.feature === 'string' ? request.data.feature.trim() : 'ocr';
    const operationId =
      typeof request.data?.operationId === 'string'
        ? request.data.operationId.trim().slice(0, 80)
        : '';

    const contents = request.data?.contents;
    const generationConfig = request.data?.generationConfig;
    if (!Array.isArray(contents) || contents.length === 0) {
      throw new HttpsError('invalid-argument', 'Λείπει το περιεχόμενο (contents) του αιτήματος.');
    }

    const bodyJson = JSON.stringify({
      contents,
      ...(generationConfig && typeof generationConfig === 'object' ? { generationConfig } : {}),
    });
    if (bodyJson.length > MAX_PROXY_BODY_CHARS) {
      throw new HttpsError('invalid-argument', 'Το μέγεθος του αιτήματος υπερβαίνει το επιτρεπτό όριο.');
    }

    // Authoritative Server-Side Plan (`user_profiles/{uid}.planId` + `app_plans/{planId}`) & Daily/Weekly AI Quota Guard
    const [plansMap, profileSnap] = await Promise.all([
      resolveServerPlansMap(),
      db.collection('user_profiles').doc(uid).get(),
    ]);
    const profileData = profileSnap.exists ? profileSnap.data() || {} : {};
    const assignedPlanId =
      typeof profileData.planId === 'string' ? profileData.planId : 'free';
    const profileEmail =
      typeof profileData.email === 'string' ? profileData.email : '';
    const effectivePlan = resolveServerEffectivePlan({
      userEmail: tokenEmail,
      profileEmail,
      assignedPlanId,
      plansMap,
    });
    const currentUsage = normalizeServerAiUsage(profileData);
    const alreadyChargedForOperation = isOperationAlreadyCharged(uid, operationId);

    const quotaDecision = evaluateServerPlanAndAiQuota({
      plan: effectivePlan,
      usage: currentUsage,
      feature,
      alreadyChargedForOperation,
      enforceAppCheck,
      hasValidAppCheckToken,
    });

    if (!quotaDecision.allowed) {
      void recordServerFunctionMetric({ geminiQuotaBlocked: 1 });
      if (quotaDecision.reason === 'app_check') {
        throw new HttpsError(
          'failed-precondition',
          quotaDecision.message || 'Αποτυχία επαλήθευσης App Check.'
        );
      }
      return {
        status: quotaDecision.reason === 'auto_tags' ? 403 : 429,
        ok: false,
        rawText: null,
        quotaError: quotaDecision.reason,
        planId: effectivePlan.id,
        usage: currentUsage,
        limitValue: quotaDecision.limitValue,
        error: quotaDecision.message,
      };
    }

    const keys = await resolveServerGeminiApiKeys();
    if (keys.length === 0) {
      return {
        status: 503,
        ok: false,
        rawText: null,
        error: 'Δεν έχουν ρυθμιστεί server κλειδιά Gemini.',
      };
    }

    let lastStatus = 0;
    let saw402Or403 = false;
    let saw429 = false;
    let brokeOnNonKeyError = false;

    for (let i = 0; i < keys.length; i++) {
      const apiKey = keys[i];
      let upstreamRes: Response;
      try {
        upstreamRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
            rawModel
          )}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: bodyJson,
            signal: AbortSignal.timeout(7_500),
          }
        );
      } catch (err) {
        const isTimeout =
          err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
        lastStatus = isTimeout ? 504 : 502;
        console.warn('[geminiGenerateProxy] upstream fetch error', {
          model: rawModel,
          keyIdx: i,
          status: lastStatus,
          error: err instanceof Error ? err.message : String(err),
        });
        brokeOnNonKeyError = true;
        break;
      }

      lastStatus = upstreamRes.status;
      if (!upstreamRes.ok) {
        console.warn('[geminiGenerateProxy] upstream non-OK', {
          model: rawModel,
          keyIdx: i,
          status: upstreamRes.status,
        });
      }
      if (upstreamRes.ok) {
        const data = (await upstreamRes.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const candidateParts = data?.candidates?.[0]?.content?.parts || [];
        let rawText: string | null = null;
        for (const p of candidateParts) {
          if (typeof p?.text === 'string' && p.text.length > 0) {
            rawText = p.text;
            break;
          }
        }

        // Charge 1 quota unit atomically ONLY on 200 OK (and at most once per logical `operationId`!)
        let latestUsage = currentUsage;
        if (!alreadyChargedForOperation) {
          try {
            latestUsage = await commitServerAiQuotaUsage(
              uid,
              tokenEmail || profileEmail,
              operationId
            );
          } catch {
            // Non-fatal if profile write races
          }
        }

        void recordServerFunctionMetric({ geminiProxyCalls: 1 });
        return {
          status: upstreamRes.status,
          ok: true,
          rawText,
          planId: effectivePlan.id,
          usage: latestUsage,
        };
      }

      if (
        upstreamRes.status === 402 ||
        upstreamRes.status === 429 ||
        upstreamRes.status === 403 ||
        upstreamRes.status === 400
      ) {
        if (upstreamRes.status === 402 || upstreamRes.status === 403) {
          saw402Or403 = true;
        } else if (upstreamRes.status === 429) {
          saw429 = true;
        }
        continue;
      }

      brokeOnNonKeyError = true;
      break;
    }

    const effectiveStatus =
      !brokeOnNonKeyError && saw402Or403
        ? 402
        : !brokeOnNonKeyError && saw429
        ? 429
        : lastStatus || 502;

    void recordServerFunctionMetric({ geminiProxyErrors: 1 });
    return {
      status: effectiveStatus,
      ok: false,
      rawText: null,
    };
  }
);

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
