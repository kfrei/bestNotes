import * as admin from 'firebase-admin';
import { defineSecret, defineString } from 'firebase-functions/params';

export { admin };

admin.initializeApp();
export const db = admin.firestore();

export const PROJECT_ID = 'bestnotes-2026';
export const ADMIN_EMAIL = 'freiderikoskostas@gmail.com';
export const MONITORING_SERVICE_ACCOUNT = '867655609873-compute@developer.gserviceaccount.com';

export function sanitizeGcpProjectId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return '';
  // GCP Project IDs: 6-30 lowercase letters, digits, or hyphens; start with letter; no trailing hyphen
  return /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(trimmed) ? trimmed : '';
}

export function mergeDateCounts(
  a: Record<string, number>,
  b: Record<string, number>
): Record<string, number> {
  const out: Record<string, number> = { ...a };
  for (const [k, v] of Object.entries(b)) {
    out[k] = (out[k] || 0) + v;
  }
  return out;
}

export const GOOGLE_OAUTH_CLIENT_ID = defineString('GOOGLE_OAUTH_CLIENT_ID', {
  default: '867655609873-t8lm31dtq13mkmeuc5tkn8t0odum0bhf.apps.googleusercontent.com',
});
export const GOOGLE_OAUTH_CLIENT_SECRET = defineSecret('GOOGLE_OAUTH_CLIENT_SECRET');

export const ALLOWED_CORS_ORIGINS = [
  'https://explainboards.web.app',
  'https://explainboards.firebaseapp.com',
  'https://mybestnotes.web.app',
  'https://mybestnotes.firebaseapp.com',
  'https://bestnotes-2026.web.app',
  'https://bestnotes-2026.firebaseapp.com',
  /^http:\/\/localhost:\d+$/,
  /^http:\/\/127\.0\.0\.1:\d+$/,
];

export interface GoogleTokenResponse {
  access_token?: string;
  expires_in?: number;
  refresh_token?: string;
  scope?: string;
  token_type?: string;
  id_token?: string;
  error?: string;
  error_description?: string;
}

export function getUtcDateString(d = new Date()): string {
  return d.toISOString().slice(0, 10);
}

export async function recordServerFunctionMetric(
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

export async function fetchGoogleUserInfoEmail(accessToken: string): Promise<string | null> {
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
export async function getRuntimeServiceAccountToken(): Promise<string | null> {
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

