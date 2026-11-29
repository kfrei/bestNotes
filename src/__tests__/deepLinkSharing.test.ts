import { describe, expect, it } from 'vitest';
import type { Notebook } from '../types/note';
import {
  buildShowcaseShareSlug,
  buildShowcaseShareUrl,
  buildVideoShareUrl,
  parseInitialDeepLinkParams,
  resolveShowcaseNotebookFromParam,
  slugifyGreekOrLatinTitle,
} from '../features/share/deepLinkSharing';

function makeMockNotebook(overrides: Partial<Notebook>): Notebook {
  return {
    id: 'nb-1',
    title: 'Σημείωση',
    folder: '',
    coverColor: '#234978',
    updatedAt: '2026-11-29T10:00:00.000Z',
    pages: [
      {
        id: 'p-1',
        title: 'Σελίδα 1',
        template: 'grid',
        layers: [{ id: 'layer-1', name: 'Layer 1', visible: true, locked: false, opacity: 1 }],
        strokes: [],
        texts: [],
        images: [],
        tapes: [],
      },
    ],
    ...overrides,
  };
}

describe('Shareable Deep Links (`?showcase=...` & `?video=...`)', () => {
  it('transliterates accented Greek titles into clean ASCII slugs', () => {
    expect(slugifyGreekOrLatinTitle('Η Φωτοσύνθεση')).toBe('i-fotosynthesi');
    expect(slugifyGreekOrLatinTitle('Διαφορά Δυναμικού')).toBe('diafora-dynamikou');
    expect(slugifyGreekOrLatinTitle('Νόμος Hooke (Ελατήρια)')).toBe('nomos-hooke-elatiria');
  });

  it('builds canonical share URLs for tutorial notebooks and standalone showcase notes', () => {
    const hookeNb = makeMockNotebook({
      id: 'showcase-tutorial-nomos-hooke',
      title: 'Νόμος Hooke',
      tutorialVideoId: 'nomos-hooke',
      isShowcase: true,
    });
    expect(buildShowcaseShareSlug(hookeNb)).toBe('nomos-hooke');
    expect(buildShowcaseShareUrl(hookeNb, 'https://explainboards.web.app')).toBe(
      'https://explainboards.web.app/?showcase=nomos-hooke'
    );

    const photoNb = makeMockNotebook({
      id: 'showcase-seed-1',
      title: 'Η Φωτοσύνθεση',
      isShowcase: true,
    });
    expect(buildShowcaseShareUrl(photoNb, 'https://explainboards.web.app')).toBe(
      'https://explainboards.web.app/?showcase=i-fotosynthesi'
    );

    expect(buildVideoShareUrl('diafora-dynamikou', 'https://explainboards.web.app')).toBe(
      'https://explainboards.web.app/?video=diafora-dynamikou'
    );
  });

  it('parses `?showcase=`, `?video=`, and `?live=` query parameters safely', () => {
    expect(parseInitialDeepLinkParams('?showcase=nomos-hooke&video=diafora-dynamikou')).toEqual({
      showcaseParam: 'nomos-hooke',
      videoParam: 'diafora-dynamikou',
      liveParam: null,
    });
    expect(parseInitialDeepLinkParams('?live=nomos-hooke')).toEqual({
      showcaseParam: null,
      videoParam: null,
      liveParam: 'nomos-hooke',
    });
    expect(parseInitialDeepLinkParams('?video=unknown-video')).toEqual({
      showcaseParam: null,
      videoParam: null,
      liveParam: null,
    });
  });

  it('resolves showcase notebooks by slug, video id, Greek title, or ID while ignoring private notes', () => {
    const privateSecret = makeMockNotebook({
      id: 'nb-private-1',
      title: 'Νόμος Hooke',
      isShowcase: false,
    });
    const publicWater = makeMockNotebook({
      id: 'showcase-seed-3',
      title: 'Κύκλος Νερού',
      isShowcase: true,
    });
    const publicPhotosynthesis = makeMockNotebook({
      id: 'showcase-seed-1',
      title: 'Η Φωτοσύνθεση',
      isShowcase: true,
    });

    // Private note with no showcase match returns null (never leaks private notes)
    expect(resolveShowcaseNotebookFromParam('nomos-hooke', [privateSecret])?.id).toBeUndefined();

    const list = [privateSecret, publicWater, publicPhotosynthesis];
    expect(resolveShowcaseNotebookFromParam('kyklos-nerou', list)?.id).toBe('showcase-seed-3');
    expect(resolveShowcaseNotebookFromParam('Κύκλος Νερού', list)?.id).toBe('showcase-seed-3');
    expect(resolveShowcaseNotebookFromParam('i-fotosynthesi', list)?.id).toBe('showcase-seed-1');
    expect(resolveShowcaseNotebookFromParam('showcase-seed-1', list)?.id).toBe('showcase-seed-1');
  });
});
