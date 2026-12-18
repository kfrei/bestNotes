import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { ALLOWED_CORS_ORIGINS } from './shared';

// ============================================================================
// LESSON PAGE TEXT FETCHER (`fetchLessonPageText`)
// Server-side reader for school textbook / lesson pages (ebooks.edu.gr, photodentro,
// Wikipedia ...) used by the AI Worksheet Generator. Browsers cannot read these pages
// directly (CORS), so we fetch them here with a strict host allowlist (no SSRF),
// manual redirect validation, size/time caps, and return clean plain text only.
// ============================================================================

const MAX_HTML_BYTES = 2_500_000;
const MAX_TEXT_CHARS = 18_000;
const MAX_REDIRECTS = 3;

function isAllowedLessonHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return (
    h === 'edu.gr' ||
    h.endsWith('.edu.gr') ||
    h === 'sch.gr' ||
    h.endsWith('.sch.gr') ||
    h.endsWith('.wikipedia.org') ||
    h === 'phet.colorado.edu'
  );
}

function decodeHtmlEntities(s: string): string {
  return s
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => {
      const code = Number(n);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : ' ';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => {
      const code = parseInt(n, 16);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : ' ';
    });
}

function htmlToCleanText(html: string): { title: string; text: string } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = decodeHtmlEntities((titleMatch?.[1] || '').replace(/\s+/g, ' ').trim()).slice(0, 200);

  let body = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    // Navigation / table-of-contents widgets (e.g. ebooks.edu.gr chapter <select> menus)
    .replace(/<select[\s\S]*?<\/select>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<header[\s\S]*?<\/header>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ');

  // Keep paragraph / heading / list / table-row boundaries as line breaks
  body = body
    .replace(/<(br|\/p|\/h[1-6]|\/li|\/tr|\/div|\/td|\/th)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');

  const text = decodeHtmlEntities(body)
    .split('\n')
    .map((l) => l.replace(/[ \t\u00a0]+/g, ' ').trim())
    .filter((l) => l.length > 1)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .slice(0, MAX_TEXT_CHARS);

  return { title, text };
}

function detectCharset(contentType: string, headBytes: Uint8Array): string {
  const fromHeader = contentType.match(/charset=([\w-]+)/i)?.[1];
  if (fromHeader) return fromHeader.toLowerCase();
  const asciiHead = Buffer.from(headBytes.slice(0, 4096)).toString('latin1');
  const fromMeta = asciiHead.match(/<meta[^>]+charset=["']?([\w-]+)/i)?.[1];
  return (fromMeta || 'utf-8').toLowerCase();
}

export const fetchLessonPageText = onCall(
  {
    region: 'europe-west1',
    cors: ALLOWED_CORS_ORIGINS,
    consumeAppCheckToken: false,
    maxInstances: 4,
    timeoutSeconds: 30,
    memory: '256MiB',
  },
  async (request) => {
    if (!request.auth?.uid) {
      throw new HttpsError('unauthenticated', 'Απαιτείται σύνδεση λογαριασμού.');
    }

    const rawUrl = typeof request.data?.url === 'string' ? request.data.url.trim() : '';
    let current: URL;
    try {
      current = new URL(rawUrl);
    } catch {
      throw new HttpsError('invalid-argument', 'Μη έγκυρο link.');
    }

    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      if (current.protocol !== 'https:' && current.protocol !== 'http:') {
        throw new HttpsError('invalid-argument', 'Επιτρέπονται μόνο links http/https.');
      }
      if (!isAllowedLessonHost(current.hostname)) {
        return {
          ok: false,
          status: 403,
          error:
            'Υποστηρίζονται σελίδες από ebooks.edu.gr, photodentro.edu.gr, *.sch.gr και Wikipedia.',
        };
      }

      let res: Response;
      try {
        res = await fetch(current.toString(), {
          redirect: 'manual',
          headers: {
            'User-Agent':
              'Mozilla/5.0 (compatible; ExplainBoardsLessonReader/1.0; +https://explainboards.web.app)',
            Accept: 'text/html,application/xhtml+xml',
          },
          signal: AbortSignal.timeout(12_000),
        });
      } catch {
        return { ok: false, status: 504, error: 'Η σελίδα δεν απάντησε εγκαίρως.' };
      }

      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get('location');
        if (!loc) return { ok: false, status: 502, error: 'Μη έγκυρη ανακατεύθυνση.' };
        current = new URL(loc, current);
        continue;
      }

      if (!res.ok) {
        return { ok: false, status: res.status, error: `Η σελίδα επέστρεψε HTTP ${res.status}.` };
      }

      const contentType = res.headers.get('content-type') || '';
      if (contentType && !/text\/html|application\/xhtml/i.test(contentType)) {
        return { ok: false, status: 415, error: 'Το link δεν είναι ιστοσελίδα (HTML).' };
      }

      const buf = new Uint8Array(await res.arrayBuffer());
      if (buf.byteLength > MAX_HTML_BYTES) {
        return { ok: false, status: 413, error: 'Η σελίδα είναι πολύ μεγάλη.' };
      }

      let html: string;
      try {
        html = new TextDecoder(detectCharset(contentType, buf)).decode(buf);
      } catch {
        html = new TextDecoder('utf-8').decode(buf);
      }

      const { title, text } = htmlToCleanText(html);
      if (text.length < 120) {
        return {
          ok: false,
          status: 422,
          error:
            'Δεν βρέθηκε αρκετό κείμενο στη σελίδα (ίσως φορτώνει με JavaScript). Γράψε το θέμα στο πεδίο «Θέμα».',
        };
      }

      return { ok: true, status: 200, url: current.toString(), title, text };
    }

    return { ok: false, status: 508, error: 'Πολλές ανακατευθύνσεις.' };
  }
);
