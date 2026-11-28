/**
 * Lightweight Local-Only Daily Feature Usage Tracker (Zero Firestore writes, 0.00ms hot-path cost).
 * Stores a rolling 30-day per-day counter in localStorage so after 10–21 days of real teaching/work
 * it is 100% clear which features are used daily vs rarely vs never (0 uses).
 */

export type TrackedFeatureId =
  | 'library_view'
  | 'pdf_export'
  | 'pdf_import'
  | 'goodnotes_import'
  | 'drive_sync'
  | 'thumbnails_modal'
  | 'page_settings_modal'
  | 'ruler_toggle'
  | 'layers_panel'
  | 'math_latex_modal'
  | 'shape_library_open'
  | 'double_tap_eraser'
  | 'color_shortcut_BB'
  | 'color_shortcut_RR'
  | 'color_shortcut_GG'
  | 'color_shortcut_CC'
  | 'ocr_text'
  | 'ocr_math'
  | 'ocr_chem'
  | 'ocr_code'
  | 'ai_animate_open'
  | 'sim_panel_open'
  | 'sim_circuits'
  | 'sim_heat'
  | 'sim_gravity'
  | 'sim_atoms'
  | 'sim_mechanics'
  | 'periodic_table_open'
  | 'live_tv_open';

export interface FeatureCatalogEntry {
  id: TrackedFeatureId;
  label: string;
  group: 'Αρχεία & Σελίδες' | 'Εργαλεία & Συντομεύσεις' | 'AI & Βιβλιοθήκη' | 'Προσομοιώσεις & Live TV';
}

export const FEATURE_USAGE_CATALOG: readonly FeatureCatalogEntry[] = [
  // Αρχεία & Σελίδες
  { id: 'library_view', label: 'Βιβλιοθήκη Σημειώσεων', group: 'Αρχεία & Σελίδες' },
  { id: 'pdf_export', label: 'Εξαγωγή PDF', group: 'Αρχεία & Σελίδες' },
  { id: 'pdf_import', label: 'Εισαγωγή PDF / Εικόνας', group: 'Αρχεία & Σελίδες' },
  { id: 'goodnotes_import', label: 'Εισαγωγή .goodnotes', group: 'Αρχεία & Σελίδες' },
  { id: 'drive_sync', label: 'Google Drive PDF Sync', group: 'Αρχεία & Σελίδες' },
  { id: 'thumbnails_modal', label: 'Μικρογραφίες Σελίδων', group: 'Αρχεία & Σελίδες' },
  { id: 'page_settings_modal', label: 'Ρυθμίσεις Σελίδας / Χαρτιού', group: 'Αρχεία & Σελίδες' },

  // Εργαλεία & Συντομεύσεις
  { id: 'ruler_toggle', label: 'Χάρακας (R / Κουμπί)', group: 'Εργαλεία & Συντομεύσεις' },
  { id: 'layers_panel', label: 'Παράθυρο Layers', group: 'Εργαλεία & Συντομεύσεις' },
  { id: 'math_latex_modal', label: 'LaTeX & Offline CAS Solver', group: 'Εργαλεία & Συντομεύσεις' },
  { id: 'double_tap_eraser', label: 'Διπλό Tap Κενό (Σβήστρα ↔ Μολύβι)', group: 'Εργαλεία & Συντομεύσεις' },
  { id: 'color_shortcut_BB', label: 'Συντόμευση BB (Μαύρο)', group: 'Εργαλεία & Συντομεύσεις' },
  { id: 'color_shortcut_RR', label: 'Συντόμευση RR (Κόκκινο)', group: 'Εργαλεία & Συντομεύσεις' },
  { id: 'color_shortcut_GG', label: 'Συντόμευση GG (Πράσινο)', group: 'Εργαλεία & Συντομεύσεις' },
  { id: 'color_shortcut_CC', label: 'Συντόμευση CC (Μπλε Ciel)', group: 'Εργαλεία & Συντομεύσεις' },

  // AI & Βιβλιοθήκη
  { id: 'shape_library_open', label: 'Βιβλιοθήκη Σχημάτων / Stickers', group: 'AI & Βιβλιοθήκη' },
  { id: 'ocr_text', label: 'AI OCR Κειμένου', group: 'AI & Βιβλιοθήκη' },
  { id: 'ocr_math', label: 'AI OCR Μαθηματικών / LaTeX', group: 'AI & Βιβλιοθήκη' },
  { id: 'ocr_chem', label: 'AI OCR Χημείας', group: 'AI & Βιβλιοθήκη' },
  { id: 'ocr_code', label: 'AI OCR Κώδικα / Ψευδογλώσσας', group: 'AI & Βιβλιοθήκη' },
  { id: 'ai_animate_open', label: 'AI Ζωντάνεμα Σκίτσου', group: 'AI & Βιβλιοθήκη' },

  // Προσομοιώσεις & Live TV
  { id: 'sim_panel_open', label: 'Άνοιγμα Πίνακα Sim', group: 'Προσομοιώσεις & Live TV' },
  { id: 'sim_circuits', label: 'Sim: Ηλεκτρικά Κυκλώματα', group: 'Προσομοιώσεις & Live TV' },
  { id: 'sim_heat', label: 'Sim: Θερμότητα / Καμπύλες T(t)', group: 'Προσομοιώσεις & Live TV' },
  { id: 'sim_gravity', label: 'Sim: Βαρύτητα / Κεκλιμένο', group: 'Προσομοιώσεις & Live TV' },
  { id: 'sim_atoms', label: 'Sim: Άτομα & Χημικές Αντιδράσεις', group: 'Προσομοιώσεις & Live TV' },
  { id: 'sim_mechanics', label: 'Sim: Μηχανική (Ελατήρια/Δυνάμεις)', group: 'Προσομοιώσεις & Live TV' },
  { id: 'periodic_table_open', label: 'Περιοδικός Πίνακας', group: 'Προσομοιώσεις & Live TV' },
  { id: 'live_tv_open', label: 'Live TV 16:9 Προβολή', group: 'Προσομοιώσεις & Live TV' },
];

const STORAGE_KEY = 'bestnotes_feature_usage_v1';
const MAX_DAYS_RETAINED = 35;

interface FeatureUsageStore {
  version: 1;
  startedAt: string; // YYYY-MM-DD
  days: Record<string, Record<string, number>>; // YYYY-MM-DD -> { featureId: count }
}

function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

let memoryStore: FeatureUsageStore | null = null;
let flushTimer: number | null = null;

function readStore(): FeatureUsageStore {
  if (memoryStore) return memoryStore;
  const today = getLocalDateKey();
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw) as FeatureUsageStore;
      if (parsed && parsed.version === 1 && parsed.days && typeof parsed.days === 'object') {
        memoryStore = {
          version: 1,
          startedAt: typeof parsed.startedAt === 'string' ? parsed.startedAt : today,
          days: parsed.days,
        };
        return memoryStore;
      }
    }
  } catch {
    // ignore corrupted storage
  }
  memoryStore = { version: 1, startedAt: today, days: {} };
  return memoryStore;
}

function pruneOldDays(store: FeatureUsageStore): void {
  const keys = Object.keys(store.days).sort();
  if (keys.length <= MAX_DAYS_RETAINED) return;
  const toRemove = keys.slice(0, keys.length - MAX_DAYS_RETAINED);
  for (const k of toRemove) {
    delete store.days[k];
  }
}

export function flushFeatureUsageNow(): void {
  if (flushTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (!memoryStore || typeof window === 'undefined') return;
  try {
    pruneOldDays(memoryStore);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryStore));
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Records a single feature execution for today (debounced write, 0ms blocking cost).
 */
export function trackFeatureUse(featureId: TrackedFeatureId, count = 1): void {
  if (typeof window === 'undefined' || count <= 0) return;
  const store = readStore();
  const today = getLocalDateKey();
  if (!store.days[today]) store.days[today] = {};
  store.days[today][featureId] = (store.days[today][featureId] || 0) + count;

  if (flushTimer === null) {
    flushTimer = window.setTimeout(() => {
      flushTimer = null;
      flushFeatureUsageNow();
    }, 1500);
  }
}

export interface FeatureUsageRow {
  id: TrackedFeatureId;
  label: string;
  group: FeatureCatalogEntry['group'];
  totalCount: number;
  activeDays: number;
  lastUsedDate: string | null;
  tier: 'daily' | 'occasional' | 'unused';
}

export interface FeatureUsageReport {
  startedAt: string;
  windowDays: number;
  daysWithActivity: number;
  totalEvents: number;
  rows: FeatureUsageRow[];
  usedCount: number;
  unusedCount: number;
}

export function getFeatureUsageReport(windowDays = 30): FeatureUsageReport {
  const store = readStore();
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - Math.max(1, windowDays) + 1);
  const cutoffKey = getLocalDateKey(cutoffDate);

  const relevantDates = Object.keys(store.days)
    .filter((d) => d >= cutoffKey)
    .sort();

  const totals: Record<string, number> = {};
  const activeDaySets: Record<string, number> = {};
  const lastUsed: Record<string, string> = {};
  let totalEvents = 0;

  for (const dateKey of relevantDates) {
    const dayMap = store.days[dateKey] || {};
    for (const [fid, val] of Object.entries(dayMap)) {
      const n = Number(val) || 0;
      if (n <= 0) continue;
      totals[fid] = (totals[fid] || 0) + n;
      activeDaySets[fid] = (activeDaySets[fid] || 0) + 1;
      lastUsed[fid] = dateKey;
      totalEvents += n;
    }
  }

  const rows: FeatureUsageRow[] = FEATURE_USAGE_CATALOG.map((item) => {
    const totalCount = totals[item.id] || 0;
    const activeDays = activeDaySets[item.id] || 0;
    const lastUsedDate = lastUsed[item.id] || null;
    const tier: FeatureUsageRow['tier'] =
      totalCount === 0
        ? 'unused'
        : activeDays >= 3 || totalCount >= 10
          ? 'daily'
          : 'occasional';
    return {
      id: item.id,
      label: item.label,
      group: item.group,
      totalCount,
      activeDays,
      lastUsedDate,
      tier,
    };
  });

  rows.sort((a, b) => b.totalCount - a.totalCount || b.activeDays - a.activeDays);

  const usedCount = rows.filter((r) => r.totalCount > 0).length;
  const unusedCount = rows.length - usedCount;

  return {
    startedAt: store.startedAt,
    windowDays,
    daysWithActivity: relevantDates.length,
    totalEvents,
    rows,
    usedCount,
    unusedCount,
  };
}

export function formatFeatureUsageMarkdown(windowDays = 30): string {
  const rep = getFeatureUsageReport(windowDays);
  const lines: string[] = [
    `# ExplainBoards — Αναφορά Χρήσης Λειτουργιών (${rep.windowDays} ημ.)`,
    `- Έναρξη καταγραφής: **${rep.startedAt}**`,
    `- Ενεργές ημέρες στο παράθυρο: **${rep.daysWithActivity}**`,
    `- Σύνολο ενεργειών: **${rep.totalEvents}**`,
    `- Χρησιμοποιήθηκαν: **${rep.usedCount}/${rep.rows.length}** • Μηδενική χρήση: **${rep.unusedCount}**`,
    '',
    '## 🔥 Ενεργές Λειτουργίες',
    ...rep.rows
      .filter((r) => r.totalCount > 0)
      .map(
        (r) =>
          `- **${r.label}** (\`${r.id}\`): **${r.totalCount}×** σε ${r.activeDays} ημ. (τελευταία: ${r.lastUsedDate})`
      ),
    '',
    '## ⚪ Αχρησιμοποίητες (0 χρήσεις)',
    ...rep.rows
      .filter((r) => r.totalCount === 0)
      .map((r) => `- ${r.label} (\`${r.id}\`) — ${r.group}`),
  ];
  return lines.join('\n');
}

export function resetFeatureUsageLog(): void {
  const today = getLocalDateKey();
  memoryStore = { version: 1, startedAt: today, days: {} };
  flushFeatureUsageNow();
}

// Flush safely on pagehide and expose quick DevTools console helper
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushFeatureUsageNow);
  (window as any).__explainboardsUsageReport = (days = 30) => {
    const md = formatFeatureUsageMarkdown(days);
    console.info(md);
    return getFeatureUsageReport(days);
  };
}
