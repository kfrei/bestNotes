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
