import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { describe, expect, it, vi } from 'vitest';
import { computeResistorOrSpringPoints } from '../utils/geometry/resistorAndSpringThumbPoints';
import {
  getActiveCircuitSim,
  getValidCircuitSims,
  isCircuitSimConnectedStroke,
} from '../simulations/modules/circuits/circuitPageSelectors';
import { createInitialPullToAddPageStateLite } from '../canvas-tools/lazyEditorEngines';
import type { NotePage } from '../types/note';

describe('Cold Start Bundle (< 280 KB gzip), Font Deferral & Idle Editor Prefetch', () => {
  it('keeps `index.html` free of `.otf` preloads, blocking 9-family Google Fonts, and `katex.min.css`', () => {
    const rootHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
    expect(rootHtml).not.toMatch(/<link[^>]+rel=["']preload["'][^>]+ExplainBoards/i);
    expect(rootHtml).not.toContain('katex.min.css');
    expect(rootHtml).not.toContain('document.fonts.load');
    expect(rootHtml).not.toContain('Alegreya+Sans');
    expect(rootHtml).toContain('Plus+Jakarta+Sans');
    expect(rootHtml).toContain('media="print"');
  });

  it('verifies built `dist/index.html` initial critical JS is strictly < 280 KB gzip when `dist/` exists', () => {
    const distHtmlPath = path.resolve(process.cwd(), 'dist/index.html');
    if (!fs.existsSync(distHtmlPath)) return;

    const html = fs.readFileSync(distHtmlPath, 'utf8');
    expect(html).not.toContain('vendor-math');
    expect(html).not.toContain('vendor-firebase');
    expect(html).not.toContain('editorEnginesRuntime');
    expect(html).not.toContain('EditorTopToolbar');
    expect(html).not.toContain('EditorPagesWorkspace');

    const refs: string[] = [];
    const re =
      /(?:<script[^>]+src=["']([^"']+)["']|<link[^>]+rel=["']modulepreload["'][^>]+href=["']([^"']+)["']|<link[^>]+href=["']([^"']+)["'][^>]+rel=["']modulepreload["'])/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(html))) {
      const ref = m[1] || m[2] || m[3];
      if (ref) refs.push(ref);
    }

    expect(refs.length).toBeGreaterThan(0);
    let totalGzipBytes = 0;
    for (const r of refs) {
      const assetPath = path.resolve(process.cwd(), 'dist', r.replace(/^\//, ''));
      const raw = fs.readFileSync(assetPath);
      totalGzipBytes += zlib.gzipSync(raw, { level: 9 }).length;
    }

    const totalGzipKb = totalGzipBytes / 1024;
    expect(totalGzipKb).toBeLessThan(280);
  });

  it('schedules staggered `requestIdleCallback` prefetch of Editor chunks and handwriting fonts', async () => {
    vi.resetModules();
    const idleQueue: Array<() => void> = [];
    const prevWindow = (globalThis as any).window;
    (globalThis as any).window = {
      ...(prevWindow || {}),
      requestIdleCallback: (cb: () => void) => {
        idleQueue.push(cb);
        return idleQueue.length;
      },
      setTimeout,
    };

    try {
      const { scheduleEditorIdlePrefetch } = await import('../utils/editorIdlePrefetch');
      const stage1Spy = vi.fn().mockResolvedValue('ok-stage1');
      const stage2Spy = vi.fn().mockResolvedValue('ok-stage2');

      scheduleEditorIdlePrefetch([stage1Spy], [stage2Spy]);
      expect(stage1Spy).not.toHaveBeenCalled();
      expect(idleQueue.length).toBe(1);

      // Flush Stage 1 idle slice (Editor JS chunks)
      idleQueue.shift()!();
      expect(stage1Spy).toHaveBeenCalledTimes(1);
      await Promise.resolve();
      await Promise.resolve();

      // Flush Stage 2 idle slice (Fonts & secondary assets)
      expect(idleQueue.length).toBe(1);
      idleQueue.shift()!();
      expect(stage2Spy).toHaveBeenCalledTimes(1);
    } finally {
      (globalThis as any).window = prevWindow;
    }
  });

  it('computes lightweight resistor/spring mini-thumb geometry and circuit selectors without Editor engines', () => {
    const corners = [
      { x: 0, y: 0, pressure: 0.7 },
      { x: 100, y: 0, pressure: 0.7 },
      { x: 100, y: 30, pressure: 0.7 },
      { x: 0, y: 30, pressure: 0.7 },
    ];
    const resPts = computeResistorOrSpringPoints('resistor', corners);
    const sprPts = computeResistorOrSpringPoints('spring', corners);
    expect(resPts.length).toBe(14);
    expect(sprPts.length).toBeGreaterThan(100);

    const mockPage: NotePage = {
      id: 'p1',
      title: 'Σελίδα 1',
      template: 'grid',
      layers: [{ id: 'l1', name: 'Layer 1', visible: true, locked: false, opacity: 1 }],
      strokes: [
        {
          id: 's-bat',
          tool: 'pen',
          color: '#000',
          width: 3,
          opacity: 1,
          layerId: 'l1',
          isShape: true,
          shapeType: 'battery',
          points: corners,
        },
      ],
      texts: [],
      images: [],
      tapes: [],
      circuitSims: [{ id: 'c1', name: 'κύκλωμα1', strokeIds: ['s-bat'], switchClosed: true }],
      activeCircuitSimId: 'c1',
    };

    expect(getValidCircuitSims(mockPage)).toHaveLength(1);
    expect(getActiveCircuitSim(mockPage)?.id).toBe('c1');
    expect(isCircuitSimConnectedStroke(mockPage.strokes[0])).toBe(true);
    expect(createInitialPullToAddPageStateLite().rawPullPx).toBe(0);
  });
});
