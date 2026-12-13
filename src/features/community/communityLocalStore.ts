import type { CommunityItem } from './types';

const COMMUNITY_ITEMS_KEY = 'explainboards_community_items_v1';
const COMMUNITY_FAVS_KEY = 'explainboards_community_favs_v1';
const COMMUNITY_DELETED_SEEDS_KEY = 'explainboards_community_deleted_seeds_v1';

export const COMMUNITY_SEED_ITEMS: CommunityItem[] = [
  {
    id: 'seed-hooke-worksheet',
    kind: 'worksheet',
    title: 'Νόμος του Hooke — Πείραμα Ελατηρίου',
    description:
      'Πλήρες διαδραστικό φύλλο εργασίας 3 σελίδων με προσομοίωση ελατηρίου, βίντεο YouTube, PhET, GeoGebra, υπόθεση puzzle, πίνακα τιμών, διάγραμμα F–x και ερωτήσεις αυτοαξιολόγησης.',
    authorName: 'Φ. Κώστας',
    authorSchool: 'Γυμνάσιο Αρναίας',
    subject: 'Φυσική',
    tags: ['φυσική', 'hooke', 'ελατήριο', 'δυναμική'],
    pageCount: 3,
    sizeKb: 142,
    createdAt: '2026-12-13T09:30:00.000Z',
    likesCount: 28,
    downloadsCount: 64,
    spineColor: '#234978',
    previewLines: ['F = k · x', 'Υπόθεση Puzzle', 'Πίνακας + Διάγραμμα', 'PhET & GeoGebra'],
    isDemoSeed: true,
  },
  {
    id: 'seed-chemistry-folder',
    kind: 'folder',
    title: 'Χημεία Γ΄ Γυμνασίου — Οξέα, Βάσεις & Άλατα',
    description:
      'Ολοκληρωμένος φάκελος ενότητας με 5 οργανωμένες σημειώσεις, δείκτες pH, εξουδετέρωση και ασκήσεις εμπέδωσης έτοιμες για προβολή στην τάξη.',
    authorName: 'Μ. Παπαδοπούλου',
    authorSchool: '2ο Γυμνάσιο Θεσσαλονίκης',
    subject: 'Χημεία',
    tags: ['χημεία', 'οξέα', 'βάσεις', 'pH'],
    pageCount: 14,
    noteCount: 5,
    folderNoteTitles: [
      '1. Ιδιότητες Οξέων & Κλίμακα pH',
      '2. Βάσεις & Δείκτες',
      '3. Εξουδετέρωση στο Εργαστήριο',
      '4. Άλατα στην Καθημερινή Ζωή',
      '5. Επαναληπτικό Φύλλο Εργασίας',
    ],
    sizeKb: 418,
    createdAt: '2026-12-10T14:15:00.000Z',
    likesCount: 19,
    downloadsCount: 41,
    spineColor: '#4a6278',
    previewLines: ['pH < 7 → Οξύ', 'pH = 7 → Ουδέτερο', 'pH > 7 → Βάση', '5 σημειώσεις'],
    isDemoSeed: true,
  },
  {
    id: 'seed-parallel-resistors-note',
    kind: 'note',
    title: '2026-12-09 Φυσική, Παράλληλη Σύνδεση',
    description:
      'Καθαρή χειρόγραφη σημείωση με διάγραμμα κυκλώματος, ισοδύναμη αντίσταση 1/Rολ = 1/R₁ + 1/R₂ και λυμένο παράδειγμα Γ΄ Γυμνασίου.',
    authorName: 'Γ. Νικολάου',
    authorSchool: 'Γυμνάσιο Αρναίας / Γ2',
    subject: 'Φυσική',
    tags: ['ηλεκτρισμός', 'αντιστάτες', 'κύκλωμα'],
    pageCount: 1,
    sizeKb: 33,
    createdAt: '2026-12-09T11:20:00.000Z',
    likesCount: 34,
    downloadsCount: 89,
    spineColor: '#18a572',
    previewLines: ['V₁ = V₂ = V', 'Iολ = I₁ + I₂', '1/Rολ = 1/R₁ + 1/R₂'],
    isDemoSeed: true,
  },
  {
    id: 'seed-physics-forces-folder',
    kind: 'folder',
    title: 'Φυσική Β΄ Γυμνασίου — Δυνάμεις & Κίνηση',
    description:
      'Πλήρης σειρά 6 μαθημάτων για την ευθύγραμμη ομαλή κίνηση, διαγράμματα x–t, υ–t, συνισταμένη δυνάμεων και νόμους του Νεύτωνα.',
    authorName: 'Ε. Δημητρίου',
    authorSchool: 'Πειραματικό Γυμνάσιο',
    subject: 'Φυσική',
    tags: ['φυσική', 'δύναμη', 'κίνηση', 'νεύτωνας'],
    pageCount: 19,
    noteCount: 6,
    folderNoteTitles: [
      '1. Θέση, Μετατόπιση & Ταχύτητα',
      '2. Διαγράμματα x–t & υ–t',
      '3. Έννοια Δύναμης & Δυναμόμετρο',
      '4. Σύνθεση Δυνάμεων',
      '5. Νόμος Αδράνειας & Ισορροπία',
      '6. Δράση – Αντίδραση',
    ],
    sizeKb: 526,
    createdAt: '2026-12-06T16:40:00.000Z',
    likesCount: 42,
    downloadsCount: 112,
    spineColor: '#1b2a4a',
    previewLines: ['υ = Δx / Δt', 'ΣF = 0', '6 σημειώσεις'],
    isDemoSeed: true,
  },
  {
    id: 'seed-ph-worksheet',
    kind: 'worksheet',
    title: 'Εργαστήριο pH — Δοκιμή Καθημερινών Διαλυμάτων',
    description:
      'Φύλλο εργασίας με πίνακα μετρήσεων pH (λεμόνι, νερό, σαπούνι), ερωτήσεις πολλαπλής επιλογής και υποβολή φωτογραφίας από το πείραμα.',
    authorName: 'Α. Γεωργίου',
    authorSchool: '1ο Λύκειο Πολυγύρου',
    subject: 'Χημεία',
    tags: ['χημεία', 'pH', 'εργαστήριο'],
    pageCount: 2,
    sizeKb: 96,
    createdAt: '2026-12-04T08:50:00.000Z',
    likesCount: 15,
    downloadsCount: 37,
    spineColor: '#234978',
    previewLines: ['Μέτρηση pH', 'Πίνακας Δεικτών', 'Σωστό / Λάθος'],
    isDemoSeed: true,
  },
  {
    id: 'seed-photosynthesis-note',
    kind: 'note',
    title: 'Φωτοσύνθεση & Κυτταρική Αναπνοή — Σύγκριση',
    description:
      'Συνοπτική οπτική σύγκριση χλωροπλάστη – μιτοχονδρίου με χημικές εξισώσεις και καθαρά σχήματα για εύκολη επανάληψη.',
    authorName: 'Κ. Βλάχου',
    authorSchool: '3ο Γυμνάσιο Καβάλας',
    subject: 'Βιολογία',
    tags: ['βιολογία', 'φωτοσύνθεση', 'κύτταρο'],
    pageCount: 2,
    sizeKb: 58,
    createdAt: '2026-12-01T18:10:00.000Z',
    likesCount: 23,
    downloadsCount: 54,
    spineColor: '#236b47',
    previewLines: ['CO₂ + H₂O → C₆H₁₂O₆ + O₂', 'Χλωροπλάστης', 'Μιτοχόνδριο'],
    isDemoSeed: true,
  },
];

function readDeletedSeeds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(COMMUNITY_DELETED_SEEDS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

export function loadCommunityItems(): CommunityItem[] {
  const deletedSeeds = readDeletedSeeds();
  let custom: CommunityItem[] = [];
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(COMMUNITY_ITEMS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) custom = parsed;
      }
    } catch {
      custom = [];
    }
  }
  const customIds = new Set(custom.map((c) => c.id));
  const seeds = COMMUNITY_SEED_ITEMS.filter((s) => !deletedSeeds.has(s.id) && !customIds.has(s.id));
  return [...custom, ...seeds];
}

export function publishCommunityItem(item: CommunityItem): CommunityItem[] {
  let custom: CommunityItem[] = [];
  try {
    const raw = localStorage.getItem(COMMUNITY_ITEMS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) custom = parsed;
    }
  } catch {
    custom = [];
  }
  const nextCustom = [item, ...custom.filter((c) => c.id !== item.id)];
  try {
    localStorage.setItem(COMMUNITY_ITEMS_KEY, JSON.stringify(nextCustom));
  } catch {
    // Fallback: strip heavy embedded payloads if localStorage quota is tight
    const slim = nextCustom.map((entry) =>
      entry.id === item.id
        ? { ...entry, sourceNotebook: undefined, sourceFolderNotebooks: undefined }
        : entry
    );
    try {
      localStorage.setItem(COMMUNITY_ITEMS_KEY, JSON.stringify(slim));
    } catch {
      // ignore
    }
  }
  return loadCommunityItems();
}

export function deleteCommunityItem(id: string): CommunityItem[] {
  const isSeed = COMMUNITY_SEED_ITEMS.some((s) => s.id === id);
  if (isSeed) {
    const deleted = readDeletedSeeds();
    deleted.add(id);
    try {
      localStorage.setItem(COMMUNITY_DELETED_SEEDS_KEY, JSON.stringify(Array.from(deleted)));
    } catch {
      // ignore
    }
  }
  try {
    const raw = localStorage.getItem(COMMUNITY_ITEMS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const filtered = parsed.filter((c: CommunityItem) => c.id !== id);
        localStorage.setItem(COMMUNITY_ITEMS_KEY, JSON.stringify(filtered));
      }
    }
  } catch {
    // ignore
  }
  return loadCommunityItems();
}

export function loadCommunityFavorites(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(COMMUNITY_FAVS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

export function toggleCommunityFavorite(id: string): Set<string> {
  const favs = loadCommunityFavorites();
  if (favs.has(id)) favs.delete(id);
  else favs.add(id);
  try {
    localStorage.setItem(COMMUNITY_FAVS_KEY, JSON.stringify(Array.from(favs)));
  } catch {
    // ignore
  }
  return favs;
}

export function formatCommunityDate(iso: string, locale: 'el' | 'en'): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(locale === 'el' ? 'el-GR' : 'en-US', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso.slice(0, 10);
  }
}
