import { describe, expect, it } from 'vitest';
import {
  computeSavedSnippetBounds,
  instantiateSavedSnippetAtPoint,
} from '../features/snippets/customSnippetsEngine';
import type { SavedLibraryItem } from '../components/panels/ShapeLibraryPanel';

describe('«Τα Δικά μου Στοιχεία» (Custom Snippets Engine)', () => {
  const mixedSnippet: SavedLibraryItem = {
    id: 'lib-test-1',
    title: 'Κύκλωμα με Πηγή',
    createdAt: '12:00',
    thumbnailDataUrl: 'data:image/webp;base64,AAA',
    strokes: [
      {
        id: 's-orig',
        layerId: 'old-layer',
        color: '#1b2a4a',
        width: 4,
        opacity: 1,
        tool: 'pen',
        points: [
          { x: 100, y: 200, cx: 110, cy: 205 },
          { x: 200, y: 200 },
        ],
      },
    ],
    texts: [
      {
        id: 't-orig',
        layerId: 'old-layer',
        x: 100,
        y: 220,
        boxWidth: 100,
        boxHeight: 40,
        text: 'V = 12 V',
        fontSize: 22,
        color: '#dc2626',
      },
    ],
    images: [
      {
        id: 'im-orig',
        layerId: 'old-layer',
        dataUrl: 'data:image/png;base64,BBB',
        x: 120,
        y: 140,
        width: 60,
        height: 40,
      },
    ],
  };

  it('computes accurate combined bounds across strokes, texts, and images', () => {
    const bounds = computeSavedSnippetBounds(mixedSnippet);
    expect(bounds).not.toBeNull();
    // minX = 100 - 2 = 98, maxX = 200 + 2 = 202 -> cx = 150
    // minY = 140 (image top), maxY = 260 (text bottom 220+40) -> cy = 200
    expect(bounds!.minX).toBe(98);
    expect(bounds!.maxX).toBe(202);
    expect(bounds!.minY).toBe(140);
    expect(bounds!.maxY).toBe(260);
    expect(bounds!.cx).toBe(150);
    expect(bounds!.cy).toBe(200);
  });

  it('instantiates a dropped snippet centered at the exact canvas drop coordinates with fresh IDs and shared groupId', () => {
    const dropPoint = { x: 500, y: 600 }; // dx = +350, dy = +400
    const res = instantiateSavedSnippetAtPoint(mixedSnippet, dropPoint, 'layer-active', 10, 1700000000000);

    expect(res.strokes).toHaveLength(1);
    expect(res.texts).toHaveLength(1);
    expect(res.images).toHaveLength(1);
    expect(res.groupId).toBeDefined();

    // Verify fresh IDs & target layer assignment
    expect(res.strokes[0].id).not.toBe('s-orig');
    expect(res.texts[0].id).not.toBe('t-orig');
    expect(res.images[0].id).not.toBe('im-orig');
    expect(res.strokes[0].layerId).toBe('layer-active');
    expect(res.strokes[0].groupId).toBe(res.groupId);
    expect(res.texts[0].groupId).toBe(res.groupId);

    // Verify exact translated coordinates (including Bezier control handles!)
    expect(res.strokes[0].points[0].x).toBe(450);
    expect(res.strokes[0].points[0].y).toBe(600);
    expect(res.strokes[0].points[0].cx).toBe(460);
    expect(res.strokes[0].points[0].cy).toBe(605);
    expect(res.texts[0].x).toBe(450);
    expect(res.texts[0].y).toBe(620);
    expect(res.images[0].x).toBe(470);
    expect(res.images[0].y).toBe(540);

    // Verify sequential zOrder starting from baseZOrder = 10
    expect(res.images[0].zOrder).toBe(10);
    expect(res.strokes[0].zOrder).toBe(11);
    expect(res.texts[0].zOrder).toBe(12);
  });
});
