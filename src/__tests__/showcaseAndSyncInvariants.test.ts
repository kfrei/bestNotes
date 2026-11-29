import { describe, expect, it } from 'vitest';
import type { Notebook } from '../types/note';
import { findMissingTutorialShowcaseEntries } from '../services/storage/tutorialShowcaseSync';
import { reassembleShowcaseNotebooksFromDocs } from '../services/storage/publicShowcaseLogic';
import { getMonotonicIsoTimestamp, splitStringByUtf8Bytes } from '../services/storage/firestoreSync';

function createNote(id: string, title: string, isShowcase = false, strokeCount = 1): Notebook {
  return {
    id,
    title,
    folder: isShowcase ? 'Σημειώσεις' : '',
    coverColor: '#234978',
    isShowcase,
    updatedAt: '2026-11-29T08:00:00.000Z',
    pages: [
      {
        id: `${id}-p1`,
        title: 'Σελίδα 1',
        template: 'grid',
        layers: [{ id: 'l1', name: 'Layer 1', visible: true, locked: false, opacity: 1 }],
        texts: [],
        images: [],
        tapes: [],
        strokes: Array.from({ length: strokeCount }, (_, i) => ({
          id: `s-${i}`,
          layerId: 'l1',
          color: '#000',
          width: 2,
          opacity: 1,
          tool: 'pen' as const,
          points: [{ x: i, y: i }],
        })),
      },
    ],
  };
}

describe('Public Showcase Auto-Sync & Multi-Device Firestore Invariants', () => {
  it('skips existing «Κύκλος Νερού» and identifies missing «Διαφορά Δυναμικού» & «Νόμος Hooke»', () => {
    const existingShowcaseWater = createNote('showcase-seed-3', 'Κύκλος Νερού', true, 5);
    const adminPersonalVoltage = createNote('nb-admin-1', '2026-11-11 Φυσική, Τάση', false, 12);
    const adminPersonalHooke = createNote('nb-admin-2', 'Νόμος Hooke', false, 9);
    const adminPersonalWater = createNote('nb-admin-3', 'Κύκλος Νερού', false, 5);

    const showcaseMap = new Map<string, Notebook>([
      [existingShowcaseWater.id, existingShowcaseWater],
    ]);

    const missing = findMissingTutorialShowcaseEntries(
      [existingShowcaseWater, adminPersonalVoltage, adminPersonalHooke, adminPersonalWater],
      showcaseMap
    );

    expect(missing.map((m) => m.video.id)).toEqual(['diafora-dynamikou', 'nomos-hooke']);
    expect(missing[0].video.shortTitle).toBe('Διαφορά Δυναμικού');
    expect(missing[0].source.id).toBe('nb-admin-1');
    expect(missing[1].video.shortTitle).toBe('Νόμος Hooke');
    expect(missing[1].source.id).toBe('nb-admin-2');
  });

  it('reassembles multi-chunk Showcase notebooks cleanly without losing Greek characters', () => {
    const original = createNote('showcase-tutorial-nomos-hooke', 'Νόμος Hooke', true, 3);
    const fullJson = JSON.stringify(original);
    const half = Math.floor(fullJson.length / 2);
    const c0 = fullJson.slice(0, half);
    const c1 = fullJson.slice(half);

    const rawDocs = [
      {
        id: 'showcase-tutorial-nomos-hooke',
        data: {
          id: 'showcase-tutorial-nomos-hooke',
          title: 'Νόμος Hooke',
          updatedAt: '2026-11-29T10:00:00.000Z',
          deleted: false,
          dataJson: JSON.stringify({
            __chunked: true,
            chunkCount: 2,
            totalLength: fullJson.length,
            chunk0: c0,
          }),
        },
      },
      {
        id: 'showcase-tutorial-nomos-hooke__chunk_1',
        data: {
          dataJson: c1,
        },
      },
    ];

    const reassembled = reassembleShowcaseNotebooksFromDocs(rawDocs, 'Σημειώσεις');
    expect(reassembled).toHaveLength(1);
    expect(reassembled[0].title).toBe('Νόμος Hooke');
    expect(reassembled[0].folder).toBe('Σημειώσεις');
    expect(reassembled[0].pages[0].strokes).toHaveLength(3);
  });

  it('guarantees strictly monotonic ISO timestamps even when another device clock is ahead', () => {
    const futureRemote = '2099-05-10T12:00:00.500Z';
    const nextTs = getMonotonicIsoTimestamp('2026-01-01T00:00:00.000Z', futureRemote);
    expect(new Date(nextTs).getTime()).toBeGreaterThan(new Date(futureRemote).getTime());
  });

  it('splits multi-byte Greek UTF-8 strings on valid codepoint boundaries', () => {
    const sample = 'Ελληνική Φυσική & Μαθηματικά — Δύναμη Ελατηρίου Fελ = k·Δl '.repeat(20);
    const parts = splitStringByUtf8Bytes(sample, 120);
    expect(parts.length).toBeGreaterThan(5);
    expect(parts.join('')).toBe(sample);
  });
});
