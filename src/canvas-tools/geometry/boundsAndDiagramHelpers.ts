import type React from "react";
import { NotePage, StrokeObject, TextObject, getPageLogicalHeight, getPageLogicalWidth } from "../../types/note";
import { distance, getCubicSegmentControlPoints } from "../../utils/geometryAndAlgorithms";
import { tc } from "../../i18n/canvasLocale";

export interface createFindNearestStrokeEndpointCtx {

  [key: string]: any;
}

export function createFindNearestStrokeEndpoint(fnCtx: createFindNearestStrokeEndpointCtx) {

  const findNearestStrokeEndpoint = (
      pt: { x: number; y: number },
      strokes: StrokeObject[],
      maxDist = 8,
      onlyJoinableLines = false
    ) => {
      const CLOSED_SHAPES = new Set([
        'ellipse',
        'circle',
        'rectangle',
        'square',
        'parallelogram',
        'trapezoid',
        'triangle',
        'rhombus',
        'pentagon',
        'hexagon',
        'star',
        'diamond',
        'cube-3d',
        'cylinder-3d',
        'cone-3d',
        'sphere-3d',
        'prism-3d',
        'pyramid-3d',
        'stickman',
        'stickman-3d',
      ]);
      let best: { x: number; y: number; strokeId: string; endIdx: 0 | 1; dist: number } | null = null;
      for (let i = strokes.length - 1; i >= 0; i--) {
        const s = strokes[i];
        if (
          !s ||
          !s.points ||
          s.points.length < 2 ||
          s.tool === 'highlighter'
        ) {
          continue;
        }
        if (s.isShape && s.shapeType && CLOSED_SHAPES.has(s.shapeType)) continue;
        const p0 = s.points[0];
        const p1 = s.points[s.points.length - 1];
        const chord = Math.hypot(p1.x - p0.x, p1.y - p0.y);
        // Skip closed loops
        if (chord <= 6) continue;
        // When checking for magnetic line-joining hover/snap, ignore short handwriting strokes (e.g. "p =", digits, letters)!
        // Match snapped geometric lines/curves/arrows/polylines (chord >= 18px) OR long freehand curves (chord >= 85px).
        if (onlyJoinableLines) {
          if (s.isShape) {
            if (chord < 18) continue;
          } else {
            if (chord < 85) continue;
          }
        }
        const d0 = Math.hypot(pt.x - p0.x, pt.y - p0.y);
        if (d0 <= maxDist && (!best || d0 < best.dist)) {
          best = { x: p0.x, y: p0.y, strokeId: s.id, endIdx: 0, dist: d0 };
        }
        const d1 = Math.hypot(pt.x - p1.x, pt.y - p1.y);
        if (d1 <= maxDist && (!best || d1 < best.dist)) {
          best = { x: p1.x, y: p1.y, strokeId: s.id, endIdx: 1, dist: d1 };
        }
      }
      return best;
    };

  return findNearestStrokeEndpoint;
}

export interface createTriggerEndpointSnapPulseCtx {

  [key: string]: any;
}

export function createTriggerEndpointSnapPulse(fnCtx: createTriggerEndpointSnapPulseCtx) {
  const {
    activeCanvasRef,
    activeCtxRef,
    endpointSnapHoverRef,
    isDrawingRef,
    CANVAS_DPR
  } = fnCtx;

  const triggerEndpointSnapPulse = (x: number, y: number, key: string, ringColor: string) => {
      const prev = endpointSnapHoverRef.current;
      if (prev && prev.rafId !== null) {
        window.cancelAnimationFrame(prev.rafId);
      }
      const startTime = performance.now();
      const DURATION_MS = 300;
      const state = { key, x, y, rafId: null as number | null };
      endpointSnapHoverRef.current = state;

      const drawFrame = (now: number) => {
        if (isDrawingRef.current || endpointSnapHoverRef.current !== state) {
          state.rafId = null;
          return;
        }
        const c = activeCanvasRef.current;
        const ctx = activeCtxRef.current;
        if (!c || !ctx) {
          state.rafId = null;
          return;
        }
        const t = Math.min(1, (now - startTime) / DURATION_MS);
        ctx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);
        ctx.clearRect(0, 0, c.width / CANVAS_DPR, c.height / CANVAS_DPR);

        if (t >= 1) {
          state.rafId = null;
          return;
        }

        const ease = 1 - Math.pow(1 - t, 3); // fast smooth convergence right into the exact join point
        const ringR = 11.5 * (1 - ease) + 1.8;
        const alpha = (1 - t) * 0.9;
        const dotR = 2.4 * (1 - t * 0.65);

        ctx.save();
        // Subtle white outer contrast halo
        ctx.globalAlpha = alpha * 0.7;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.arc(x, y, ringR, 0, Math.PI * 2);
        ctx.stroke();

        // Crisp converging magnetic snap ring
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.arc(x, y, ringR, 0, Math.PI * 2);
        ctx.stroke();

        // Tiny center anchor dot fading into the exact endpoint
        ctx.fillStyle = ringColor;
        ctx.beginPath();
        ctx.arc(x, y, dotR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        state.rafId = window.requestAnimationFrame(drawFrame);
      };

      state.rafId = window.requestAnimationFrame(drawFrame);
    };

  return triggerEndpointSnapPulse;
}

export interface createIsShapeWithoutNodesCtx {

  [key: string]: any;
}

export function createIsShapeWithoutNodes(fnCtx: createIsShapeWithoutNodesCtx) {

  const isShapeWithoutNodes = (s: StrokeObject | undefined | null): boolean => {
    if (!s) return false;
    if (s.groupId?.startsWith('math-graph-grp-')) return true;
    if (!s.isShape) return false;
    return (
      s.shapeType === 'spring' ||
      s.shapeType === 'hooked-weight' ||
      s.shapeType === 'spring-pointer' ||
      s.shapeType === 'resistor' ||
      s.shapeType === 'cuboid' ||
      s.shapeType === 'cylinder' ||
      s.shapeType === 'sphere' ||
      s.shapeType === 'pyramid' ||
      s.shapeType === 'wave-axis-y' ||
      s.shapeType === 'wave-axis-x' ||
      s.shapeType === 'wave-guide-top' ||
      s.shapeType === 'wave-guide-bottom' ||
      s.shapeType === 'bulb' ||
      s.shapeType === 'battery' ||
      s.shapeType === 'voltage-source' ||
      s.shapeType === 'incline-wedge' ||
      s.shapeType === 'incline-block' ||
      s.shapeType === 'switch' ||
      s.shapeType === 'switch-blade' ||
      s.shapeType === 'switch-knob' ||
      s.shapeType === 'fan' ||
      s.shapeType === 'fan-blade' ||
      s.shapeType === 'fan-hub' ||
      s.shapeType === 'ammeter' ||
      s.shapeType === 'ammeter-needle' ||
      s.shapeType === 'ammeter-label' ||
      s.shapeType === 'voltmeter' ||
      s.shapeType === 'voltmeter-needle' ||
      s.shapeType === 'voltmeter-label' ||
      s.shapeType === 'title-box' ||
      s.shapeType === 'shaded-cuboid' ||
      s.shapeType === 'shaded-cylinder' ||
      s.shapeType === 'shaded-sphere' ||
      s.shapeType === 'shaded-pyramid' ||
      s.shapeType === 'shaded-floor' ||
      s.shapeType === 'shaded-wedge' ||
      s.shapeType === 'shaded-arrow'
    );
  };

  return isShapeWithoutNodes;
}

export interface createCanDeleteStrokeNodeCtx {

  [key: string]: any;
}

export function createCanDeleteStrokeNode(fnCtx: createCanDeleteStrokeNodeCtx) {
  const {
    getValidFreehandKeyNodeIndices
  } = fnCtx;

  const canDeleteStrokeNode = (s: StrokeObject | undefined | null, nodeIdx: number | undefined): boolean => {
    if (!s || nodeIdx === undefined || nodeIdx < 0) return false;
    if (s.shapeType === 'stickman' || s.shapeType === 'stickman-3d') return false;
    if (!s.isShape) {
      const kList = getValidFreehandKeyNodeIndices(s);
      const isWeldedClosed =
        s.points[0]?.twist === 999 &&
        kList.length >= 3 &&
        distance(s.points[0], s.points[s.points.length - 1]) <= 8;
      if (isWeldedClosed) {
        return kList.length > 4;
      }
      // On an open freehand line, endpoints (0 and kList.length - 1) cannot be deleted
      return kList.length > 2 && nodeIdx > 0 && nodeIdx < kList.length - 1;
    }
    if (
      s.shapeType === 'line' ||
      s.shapeType === 'arrow' ||
      s.shapeType === 'double-arrow' ||
      s.shapeType === 'sine' ||
      s.shapeType === 'cosine'
    ) {
      if (
        (s.shapeType === 'line' || s.shapeType === 'sine' || s.shapeType === 'cosine') &&
        s.points[0]?.twist === 999 &&
        s.points.length >= 3
      ) {
        const uniqueVerts = s.points.length - 1;
        return uniqueVerts > 3;
      }
      // On an open line/arrow/wave, endpoints (0 and s.points.length - 1) cannot be deleted
      return s.points.length > 2 && nodeIdx > 0 && nodeIdx < s.points.length - 1;
    }
    if (s.shapeType === 'parabola' || s.shapeType === 'hyperbola' || s.shapeType === 'arc') {
      // Only the middle curvature node (nodeIdx === 1) can be reset/deleted, never the 2 endpoints!
      return s.points.length >= 3 && nodeIdx === 1;
    }
    if (
      s.shapeType === 'rectangle' ||
      s.shapeType === 'square' ||
      s.shapeType === 'parallelogram' ||
      s.shapeType === 'trapezoid' ||
      s.shapeType === 'triangle' ||
      s.shapeType === 'rhombus' ||
      s.shapeType === 'diamond' ||
      s.shapeType === 'pentagon' ||
      s.shapeType === 'hexagon' ||
      s.shapeType === 'star' ||
      s.shapeType === 'polygon'
    ) {
      const hasClosingDup =
        s.points.length >= 2 && distance(s.points[0], s.points[s.points.length - 1]) <= 2;
      const uniqueVerts = hasClosingDup ? s.points.length - 1 : s.points.length;
      return uniqueVerts > 3;
    }
    if (s.shapeType === 'circle' || s.shapeType === 'ellipse') {
      return s.points.length > 3;
    }
    return false;
  };

  return canDeleteStrokeNode;
}

export interface createGetStrokeBoundsCtx {

  [key: string]: any;
}

export function createGetStrokeBounds(fnCtx: createGetStrokeBoundsCtx) {
  const {
    getStrokeSamplePoints,
    strokeBoundsCacheRef
  } = fnCtx;

  const getStrokeBounds = (s: StrokeObject) => {
    const cached = strokeBoundsCacheRef.current.get(s);
    if (
      cached &&
      cached.ptsRef === s.points &&
      cached.ptsLen === s.points.length &&
      cached.width === s.width &&
      cached.arrowStart === s.arrowStart &&
      cached.arrowEnd === s.arrowEnd &&
      cached.shapeType === s.shapeType
    ) {
      return cached.bounds;
    }
    const pts = getStrokeSamplePoints(s);
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    if (
      s.points.length >= 2 &&
      s.shapeType !== 'wave-guide-top' &&
      s.shapeType !== 'wave-guide-bottom' &&
      s.shapeType !== 'wave-axis-x' &&
      s.shapeType !== 'wave-axis-y'
    ) {
      for (let i = 1; i < s.points.length; i++) {
        const pA = s.points[i - 1];
        const pB = s.points[i];
        const cubicCtrl = getCubicSegmentControlPoints(pA, pB);
        if (cubicCtrl) {
          for (const t of [0.2, 0.35, 0.5, 0.65, 0.8]) {
            const u = 1 - t;
            const bx =
              u * u * u * pA.x +
              3 * u * u * t * cubicCtrl.cp1x +
              3 * u * t * t * cubicCtrl.cp2x +
              t * t * t * pB.x;
            const by =
              u * u * u * pA.y +
              3 * u * u * t * cubicCtrl.cp1y +
              3 * u * t * t * cubicCtrl.cp2y +
              t * t * t * pB.y;
            if (bx < minX) minX = bx;
            if (by < minY) minY = by;
            if (bx > maxX) maxX = bx;
            if (by > maxY) maxY = by;
          }
        } else if (pB.cx !== undefined && pB.cy !== undefined) {
          for (const t of [0.25, 0.5, 0.75]) {
            const u = 1 - t;
            const qx = u * u * pA.x + 2 * u * t * pB.cx + t * t * pB.x;
            const qy = u * u * pA.y + 2 * u * t * pB.cy + t * t * pB.y;
            if (qx < minX) minX = qx;
            if (qy < minY) minY = qy;
            if (qx > maxX) maxX = qx;
            if (qy > maxY) maxY = qy;
          }
        }
      }
    }
    if (
      (s.shapeType === 'implies' || s.shapeType === 'iff') &&
      s.points.length >= 2
    ) {
      const p0 = s.points[0];
      const p1 = s.points[s.points.length - 1];
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const len = Math.hypot(dx, dy);
      if (len >= 1) {
        const nx = -dy / len;
        const ny = dx / len;
        const halfGap = Math.max(3.0, s.width * 1.35);
        const wingSpread = halfGap * 2.25;
        const padX = Math.abs(nx) * wingSpread;
        const padY = Math.abs(ny) * wingSpread;
        minX -= padX;
        maxX += padX;
        minY -= padY;
        maxY += padY;
      }
    } else if (
      (s.arrowStart || s.arrowEnd || s.shapeType === 'arrow' || s.shapeType === 'double-arrow') &&
      s.points.length >= 2
    ) {
      const headLen = Math.max(8.5, s.width * 3.1);
      const spread = Math.PI / 6;
      if (s.arrowStart || s.shapeType === 'double-arrow') {
        const first = s.points[0];
        const second = s.points[Math.min(s.points.length - 1, 1)];
        const ang = Math.atan2(first.y - second.y, first.x - second.x);
        for (const sgn of [-1, 1]) {
          const wx = first.x - headLen * Math.cos(ang + sgn * spread);
          const wy = first.y - headLen * Math.sin(ang + sgn * spread);
          if (wx < minX) minX = wx;
          if (wy < minY) minY = wy;
          if (wx > maxX) maxX = wx;
          if (wy > maxY) maxY = wy;
        }
      }
      if (s.arrowEnd || s.shapeType === 'arrow' || s.shapeType === 'double-arrow') {
        const last = s.points[s.points.length - 1];
        const prev = s.points[Math.max(0, s.points.length - 2)];
        const ang = Math.atan2(last.y - prev.y, last.x - prev.x);
        for (const sgn of [-1, 1]) {
          const wx = last.x - headLen * Math.cos(ang + sgn * spread);
          const wy = last.y - headLen * Math.sin(ang + sgn * spread);
          if (wx < minX) minX = wx;
          if (wy < minY) minY = wy;
          if (wx > maxX) maxX = wx;
          if (wy > maxY) maxY = wy;
        }
      }
    }
    const bounds = { minX, minY, maxX, maxY };
    strokeBoundsCacheRef.current.set(s, {
      ptsRef: s.points,
      ptsLen: s.points.length,
      width: s.width,
      arrowStart: s.arrowStart,
      arrowEnd: s.arrowEnd,
      shapeType: s.shapeType,
      bounds,
    });
    return bounds;
  };

  return getStrokeBounds;
}

export interface createGetTextVisualBoundsCtx {

  [key: string]: any;
}

export function createGetTextVisualBounds(fnCtx: createGetTextVisualBoundsCtx) {
  const {
    textMeasureCanvasRef
  } = fnCtx;

  const getTextVisualBounds = (
      t: TextObject
    ): {
      minX: number;
      minY: number;
      maxX: number;
      maxY: number;
      cx: number;
      cy: number;
      opticalCy?: number;
      width: number;
      height: number;
    } => {
      const domEl = document.querySelector(`[data-text-id="${t.id}"]`) as HTMLElement | null;
      if (domEl) {
        const domRect = domEl.getBoundingClientRect();
        const scaleX =
          domRect.width > 0.5 && domEl.offsetWidth > 0 ? domEl.offsetWidth / domRect.width : 1;
        const scaleY =
          domRect.height > 0.5 && domEl.offsetHeight > 0 ? domEl.offsetHeight / domRect.height : 1;
        const contentEl =
          (domEl.querySelector('[data-text-content="true"]') as HTMLElement | null) || domEl;
        try {
          const range = document.createRange();
          range.selectNodeContents(contentEl);
          const rRect = range.getBoundingClientRect();
          if (rRect.width > 0.5 && rRect.height > 0.5 && domRect.width > 0.5) {
            let minX = t.x + (rRect.left - domRect.left) * scaleX;
            let maxX = t.x + (rRect.right - domRect.left) * scaleX;
            let minY = t.y + (rRect.top - domRect.top) * scaleY;
            let maxY = t.y + (rRect.bottom - domRect.top) * scaleY;
            let opticalCy: number | undefined;
            // Refine single-line plain text vertical & horizontal ink bounds via 2D Canvas TextMetrics
            if (!t.isMath && !t.chemRawInput && t.text && !t.text.includes('\n')) {
              const trimmed = t.text.trim();
              if (trimmed.length > 0) {
                const mCanvas =
                  textMeasureCanvasRef.current ||
                  (textMeasureCanvasRef.current = document.createElement('canvas'));
                const mCtx = mCanvas.getContext('2d');
                if (mCtx) {
                  const cs = window.getComputedStyle(contentEl);
                  mCtx.font = cs.font || `${t.bold ? 700 : 500} ${t.fontSize}px sans-serif`;
                  const m = mCtx.measureText(trimmed);
                  if (
                    typeof m.fontBoundingBoxAscent === 'number' &&
                    typeof m.fontBoundingBoxDescent === 'number' &&
                    typeof m.actualBoundingBoxAscent === 'number' &&
                    typeof m.actualBoundingBoxDescent === 'number' &&
                    m.actualBoundingBoxAscent > 0
                  ) {
                    const lineH = maxY - minY;
                    const fontBoxH = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent;
                    const baselineY = minY + (lineH - fontBoxH) / 2 + m.fontBoundingBoxAscent;
                    const inkMinY = baselineY - m.actualBoundingBoxAscent;
                    const inkMaxY = baselineY + m.actualBoundingBoxDescent;
                    if (inkMaxY > inkMinY + 2) {
                      minY = inkMinY;
                      maxY = inkMaxY;
                      // Optical vertical center for centering titles inside boxes:
                      // Anchor to cap-height/x-height to baseline (ignoring deep descenders like γ, ρ, φ, ψ
                      // and high tonos accents) so titles visually sit dead-center inside shapes.
                      const capM = mCtx.measureText('ΠΗ');
                      const capAscent =
                        typeof capM.actualBoundingBoxAscent === 'number' &&
                        capM.actualBoundingBoxAscent > 2
                          ? capM.actualBoundingBoxAscent
                          : m.actualBoundingBoxAscent;
                      const optAscent = Math.min(capAscent, m.actualBoundingBoxAscent);
                      const optDescent = Math.min(
                        Math.max(0, m.actualBoundingBoxDescent),
                        optAscent * 0.1
                      );
                      opticalCy = baselineY - (optAscent - optDescent) / 2;
                    }
                  }
                }
              }
            }
            const width = Math.max(4, maxX - minX);
            const height = Math.max(4, maxY - minY);
            return {
              minX,
              minY,
              maxX,
              maxY,
              cx: (minX + maxX) / 2,
              cy: (minY + maxY) / 2,
              opticalCy,
              width,
              height,
            };
          }
        } catch {
          // fallback below
        }
        const boxW = domEl.offsetWidth || t.boxWidth || 80;
        const boxH = domEl.offsetHeight || t.boxHeight || 36;
        return {
          minX: t.x,
          minY: t.y,
          maxX: t.x + boxW,
          maxY: t.y + boxH,
          cx: t.x + boxW / 2,
          cy: t.y + boxH / 2,
          width: boxW,
          height: boxH,
        };
      }
      const fallbackW =
        t.boxWidth ||
        (t.groupId?.startsWith('math-graph-grp-')
          ? 36
          : Math.max(28, (t.text || ' ').length * t.fontSize * 0.6 + 24));
      const fallbackH =
        t.boxHeight ||
        (t.groupId?.startsWith('math-graph-grp-') ? 24 : Math.max(24, t.fontSize * 1.35 + 12));
      return {
        minX: t.x,
        minY: t.y,
        maxX: t.x + fallbackW,
        maxY: t.y + fallbackH,
        cx: t.x + fallbackW / 2,
        cy: t.y + fallbackH / 2,
        width: fallbackW,
        height: fallbackH,
      };
    };

  return getTextVisualBounds;
}

export interface createIsClientPointOnTextElementGlyphsCtx {

  [key: string]: any;
}

export function createIsClientPointOnTextElementGlyphs(fnCtx: createIsClientPointOnTextElementGlyphsCtx) {

  const isClientPointOnTextElementGlyphs = (clientX: number, clientY: number, domEl: HTMLElement | null, tolPx = 6): boolean => {
      if (!domEl) return false;
      const domRect = domEl.getBoundingClientRect();
      if (domRect.width < 0.5 || domRect.height < 0.5) return false;
      if (
        clientX < domRect.left - tolPx ||
        clientX > domRect.right + tolPx ||
        clientY < domRect.top - tolPx ||
        clientY > domRect.bottom + tolPx
      ) {
        return false;
      }
      try {
        const walker = document.createTreeWalker(domEl, NodeFilter.SHOW_TEXT);
        const range = document.createRange();
        let foundAnyRect = false;
        let node = walker.nextNode();
        while (node) {
          const parentEl = node.parentElement;
          if (
            parentEl &&
            !parentEl.closest('[data-text-drag]') &&
            parentEl.tagName !== 'TEXTAREA' &&
            (node.textContent || '').replace(/[\s\u200B]+/g, '').length > 0
          ) {
            range.selectNodeContents(node);
            const rects = range.getClientRects();
            for (let i = 0; i < rects.length; i++) {
              const r = rects[i];
              if (r.width < 0.5 || r.height < 0.5) continue;
              foundAnyRect = true;
              if (
                clientX >= r.left - tolPx &&
                clientX <= r.right + tolPx &&
                clientY >= r.top - tolPx &&
                clientY <= r.bottom + tolPx
              ) {
                return true;
              }
            }
          }
          node = walker.nextNode();
        }
        if (foundAnyRect) {
          return false;
        }
      } catch {
        // fallback below
      }
      return true;
    };

  return isClientPointOnTextElementGlyphs;
}

export interface createResolveWaveAxesDiagramCtx {

  [key: string]: any;
}

export function createResolveWaveAxesDiagram(fnCtx: createResolveWaveAxesDiagramCtx) {

  const resolveWaveAxesDiagram = (page: NotePage, candidateIds: string[]) => {
    if (!candidateIds || candidateIds.length === 0) return null;
    const candSet = new Set(candidateIds);
    const matchedStroke = page.strokes.find(
      (s) =>
        candSet.has(s.id) &&
        !s.groupId?.startsWith('math-graph-grp-') &&
        (s.groupId?.startsWith('wave-axes-') ||
          s.shapeType === 'wave-axis-y' ||
          s.shapeType === 'wave-axis-x' ||
          s.shapeType === 'wave-guide-top' ||
          s.shapeType === 'wave-guide-bottom')
    );
    if (!matchedStroke || !matchedStroke.groupId || matchedStroke.groupId.startsWith('math-graph-grp-')) {
      return null;
    }
    const grpId = matchedStroke.groupId;
    const members = page.strokes.filter((s) => s.groupId === grpId);
    const axisY = members.find((s) => s.shapeType === 'wave-axis-y');
    const axisX = members.find((s) => s.shapeType === 'wave-axis-x');
    const guideTop = members.find((s) => s.shapeType === 'wave-guide-top');
    const guideBottom = members.find((s) => s.shapeType === 'wave-guide-bottom');
    if (!axisY || (!guideTop && !guideBottom)) return null;

    const pBot = axisY.points[0];
    const pTop = axisY.points[axisY.points.length - 1];
    const vx = pBot.x - pTop.x;
    const vy = pBot.y - pTop.y;
    const axisLen = Math.hypot(vx, vy) || 1;
    const ux = vx / axisLen;
    const uy = vy / axisLen;
    const nx = -uy;
    const ny = ux;
    const pOrig = axisX
      ? axisX.points[0]
      : { x: (pTop.x + pBot.x) / 2, y: (pTop.y + pBot.y) / 2 };
    const tMid = (pOrig.x - pTop.x) * ux + (pOrig.y - pTop.y) * uy;

    const gtStart = guideTop ? guideTop.points[0] : pTop;
    const gtEnd = guideTop ? guideTop.points[guideTop.points.length - 1] : pTop;
    const gtMid = { x: (gtStart.x + gtEnd.x) / 2, y: (gtStart.y + gtEnd.y) / 2 };
    const tTop = (gtStart.x - pTop.x) * ux + (gtStart.y - pTop.y) * uy;

    const gbStart = guideBottom ? guideBottom.points[0] : pBot;
    const gbEnd = guideBottom ? guideBottom.points[guideBottom.points.length - 1] : pBot;
    const gbMid = { x: (gbStart.x + gbEnd.x) / 2, y: (gbStart.y + gbEnd.y) / 2 };
    const tBot = (gbStart.x - pTop.x) * ux + (gbStart.y - pTop.y) * uy;

    const topIndepHandle = { x: gtMid.x, y: gtMid.y };
    const botIndepHandle = { x: gbMid.x, y: gbMid.y };
    const topSymHandle = { x: gtEnd.x + nx * 22, y: gtEnd.y + ny * 22 };
    const botSymHandle = { x: gbEnd.x + nx * 22, y: gbEnd.y + ny * 22 };
    const parallelHandle = {
      x: (gtStart.x + gbStart.x) / 2 - nx * 24,
      y: (gtStart.y + gbStart.y) / 2 - ny * 24,
    };

    return {
      groupId: grpId,
      memberIds: members.map((m) => m.id),
      axisY,
      axisX,
      guideTop,
      guideBottom,
      pTop,
      pBot,
      pOrig,
      axisLen,
      ux,
      uy,
      nx,
      ny,
      tMid,
      tTop,
      tBot,
      topIndepHandle,
      botIndepHandle,
      topSymHandle,
      botSymHandle,
      parallelHandle,
    };
  };

  return resolveWaveAxesDiagram;
}

export interface createResolveMathGraphDiagramCtx {

  [key: string]: any;
}

export function createResolveMathGraphDiagram(fnCtx: createResolveMathGraphDiagramCtx) {

  const resolveMathGraphDiagram = (page: NotePage, candidateIds: string[]) => {
    if (!candidateIds || candidateIds.length === 0) return null;
    const candSet = new Set(candidateIds);
    const matchedStroke = page.strokes.find(
      (s) => candSet.has(s.id) && s.groupId?.startsWith('math-graph-grp-')
    );
    if (!matchedStroke || !matchedStroke.groupId) return null;
    const grpId = matchedStroke.groupId;
    const members = page.strokes.filter((s) => s.groupId === grpId);
    const axisX = members.find((s) => s.id.endsWith('-axx'));
    const axisY = members.find((s) => s.id.endsWith('-axy'));
    if (!axisX || !axisY || axisX.points.length < 2 || axisY.points.length < 2) return null;

    const originX = axisY.points[0].x;
    const originY = axisX.points[0].y;
    const curveAndGuides = members.filter(
      (s) => s.id.includes('-crv-') || s.id.includes('-gd-')
    );
    if (curveAndGuides.length === 0) return null;

    let cMinX = Infinity,
      cMaxX = -Infinity,
      cMinY = Infinity,
      cMaxY = -Infinity;
    for (const st of curveAndGuides) {
      for (const p of st.points) {
        if (p.x < cMinX) cMinX = p.x;
        if (p.x > cMaxX) cMaxX = p.x;
        if (p.y < cMinY) cMinY = p.y;
        if (p.y > cMaxY) cMaxY = p.y;
      }
    }
    if (!Number.isFinite(cMinX) || !Number.isFinite(cMinY)) return null;

    const hasLeftSpan = originX - cMinX >= 18;
    const hasRightSpan = cMaxX - originX >= 18;
    const hasTopPeak = originY - cMinY >= 16;
    const hasBotPeak = cMaxY - originY >= 18;

    const grpTexts = (page.texts || []).filter((t) => t.groupId === grpId);
    const lyTxt = grpTexts.find((t) => t.id.endsWith('-ly'));
    const lxTxt = grpTexts.find((t) => t.id.endsWith('-lx'));
    const hasBlueGuides = members.some((s) => s.id.includes('-gd-'));
    const isOrthonormalXY =
      !hasBlueGuides &&
      (!lyTxt || lyTxt.text.trim().toLowerCase() === 'y') &&
      (!lxTxt || lxTxt.text.trim().toLowerCase() === 'x');

    const topHandle =
      !isOrthonormalXY && hasTopPeak
        ? {
            x: hasLeftSpan ? (cMinX + originX) / 2 : (originX + cMaxX) / 2,
            y: cMinY,
          }
        : null;
    const botHandle =
      !isOrthonormalXY && hasBotPeak
        ? {
            x: hasLeftSpan ? (cMinX + originX) / 2 : (originX + cMaxX) / 2,
            y: cMaxY,
          }
        : null;
    const leftHandle =
      !isOrthonormalXY && hasLeftSpan
        ? {
            x: cMinX,
            y: (cMinY + cMaxY) / 2,
          }
        : null;
    const rightHandle =
      !isOrthonormalXY && hasRightSpan
        ? {
            x: cMaxX,
            y: (cMinY + cMaxY) / 2,
          }
        : null;
    const symCornerHandle = {
      x: hasLeftSpan ? cMinX - 22 : cMaxX + 22,
      y: cMinY,
    };

    const guideStroke = members.find((s) => s.id.includes('-gd-'));
    const curveStroke = members.find((s) => s.id.includes('-crv-'));
    const handleColor = guideStroke?.color || curveStroke?.color || '#2563eb';

    return {
      groupId: grpId,
      memberIds: members.map((m) => m.id),
      members,
      originX,
      originY,
      cMinX,
      cMaxX,
      cMinY,
      cMaxY,
      isOrthonormalXY,
      topHandle,
      botHandle,
      leftHandle,
      rightHandle,
      symCornerHandle,
      handleColor,
    };
  };

  return resolveMathGraphDiagram;
}

export interface createIsReadyMadeSimComponentCtx {

  [key: string]: any;
}

export function createIsReadyMadeSimComponent(fnCtx: createIsReadyMadeSimComponentCtx) {

  const isReadyMadeSimComponent = (strokes: StrokeObject[], page?: NotePage | null): boolean => {
    if (!strokes || strokes.length === 0) return false;
    return strokes.some((s) => {
      // 1. Circuit Component shapes & stencils (bulb, battery, switch, fan, meters, resistor)
      if (
        s.shapeType === 'bulb' ||
        s.shapeType === 'lightbulb' ||
        s.shapeType === 'battery' ||
        s.shapeType === 'voltage-source' ||
        s.shapeType === 'resistor' ||
        s.shapeType === 'switch' ||
        s.shapeType === 'switch-knob' ||
        s.shapeType === 'switch-blade' ||
        s.shapeType === 'fan' ||
        s.shapeType === 'fan-blade' ||
        s.shapeType === 'ammeter' ||
        s.shapeType === 'voltmeter'
      ) {
        return true;
      }
      // 2. Physics & Stencil shapes (Axes, Waves, Inclined Plane)
      if (
        s.shapeType === 'wave-axis-x' ||
        s.shapeType === 'wave-axis-y' ||
        s.shapeType === 'wave-guide-top' ||
        s.shapeType === 'wave-guide-bottom' ||
        s.shapeType === 'inclined-plane' ||
        s.shapeType === 'axes' ||
        s.shapeType === 'axis-x' ||
        s.shapeType === 'axis-y'
      ) {
        return true;
      }
      // 3. Springs & Weights
      if (
        s.shapeType === 'spring' ||
        s.shapeType === 'hooked-weight' ||
        s.shapeType === 'spring-pointer' ||
        Boolean(s.attachedToWeightId) ||
        Boolean(s.attachedToSpringId)
      ) {
        return true;
      }
      // 4. Group ID patterns for simulation stencils
      if (
        s.groupId &&
        (s.groupId.startsWith('switch-grp-') ||
          s.groupId.startsWith('fan-grp-') ||
          s.groupId.startsWith('ammeter-grp-') ||
          s.groupId.startsWith('voltmeter-grp-') ||
          s.groupId.startsWith('wave-axes-grp-') ||
          s.groupId.startsWith('incline-grp-') ||
          s.groupId.startsWith('math-graph-grp-') ||
          s.groupId.startsWith('atom-') ||
          s.groupId.startsWith('reaction-'))
      ) {
        return true;
      }
      // 5. Force / Pendulum Sims
      if (
        page?.forceSims?.some(
          (fs) =>
            fs.primaryStrokeId === s.id ||
            fs.secondaryStrokeId === s.id ||
            fs.supportStrokeId === s.id
        )
      ) {
        return true;
      }
      return false;
    });
  };

  return isReadyMadeSimComponent;
}

export interface createRenderLaserOverlayCtx {
  activePage: NotePage;
  [key: string]: any;
}

export function createRenderLaserOverlay(fnCtx: createRenderLaserOverlayCtx) {
  const {
    activeCanvasRef,
    activeCtxRef,
    activePage,
    currentStrokePtsRef,
    isTvReceiverModeRef,
    laserStrokesRef,
    lastWetInkBroadcastMsRef,
    liveTvSenderRef,
    CANVAS_DPR
  } = fnCtx;

  const renderLaserOverlay = (alpha = 1) => {
    const c = activeCanvasRef.current;
    const ctx = activeCtxRef.current || c?.getContext('2d');
    if (!c || !ctx) return;
    ctx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);
    ctx.clearRect(0, 0, c.width / CANVAS_DPR, c.height / CANVAS_DPR);

    const allLaserPaths = [
      ...laserStrokesRef.current,
      ...(currentStrokePtsRef.current.length > 0 ? [currentStrokePtsRef.current] : []),
    ];
    if (allLaserPaths.length === 0) return;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const traceSmoothLaserPaths = () => {
      ctx.beginPath();
      for (const path of allLaserPaths) {
        if (path.length === 0) continue;
        ctx.moveTo(path[0].x, path[0].y);
        if (path.length === 1) {
          ctx.lineTo(path[0].x + 0.1, path[0].y + 0.1);
        } else if (path.length === 2) {
          ctx.lineTo(path[1].x, path[1].y);
        } else {
          for (let i = 1; i < path.length - 1; i++) {
            const mx = (path[i].x + path[i + 1].x) * 0.5;
            const my = (path[i].y + path[i + 1].y) * 0.5;
            ctx.quadraticCurveTo(path[i].x, path[i].y, mx, my);
          }
          const last = path[path.length - 1];
          ctx.lineTo(last.x, last.y);
        }
      }
      ctx.stroke();
    };

    // 1. Soft outer red halo (0-shadowBlur layered strokes for locked 120Hz responsiveness)
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.24)';
    ctx.lineWidth = 13.0;
    traceSmoothLaserPaths();

    // 2. Mid red laser beam
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 5.0;
    traceSmoothLaserPaths();

    // 3. Inner bright laser core
    ctx.strokeStyle = '#fecaca';
    ctx.lineWidth = 1.8;
    traceSmoothLaserPaths();

    ctx.restore();
    if (!isTvReceiverModeRef.current && liveTvSenderRef.current) {
      const now = performance.now();
      if (now - lastWetInkBroadcastMsRef.current >= 16 || alpha <= 0.05 || alpha >= 0.99) {
        lastWetInkBroadcastMsRef.current = now;
        liveTvSenderRef.current.sendLiveInk({
          active: allLaserPaths.length > 0 && alpha > 0.02,
          pageId: activePage.id,
          isLaser: true,
          tool: 'laser',
          color: '#ef4444',
          width: 5,
          opacity: alpha,
          pts: currentStrokePtsRef.current.slice(-180),
          laserPaths: laserStrokesRef.current.slice(-10).map((p: any) => p.slice(-180)),
          laserAlpha: alpha,
        } as any);
      }
    }
  };

  return renderLaserOverlay;
}

export interface createFindHoveredNodeOnStrokeCtx {

  [key: string]: any;
}

export function createFindHoveredNodeOnStroke(fnCtx: createFindHoveredNodeOnStrokeCtx) {
  const {
    getValidFreehandKeyNodeIndices,
    isShapeWithoutNodes,
    zoomRef
  } = fnCtx;

  const findHoveredNodeOnStroke = (
    pt: { x: number; y: number },
    target: StrokeObject,
    hitRadius = 22
  ): {
    strokeId: string;
    nodeIdx: number;
    x: number;
    y: number;
    btnX: number;
    btnY: number;
    bezierBtnX: number;
    bezierBtnY: number;
  } | null => {
    if (!target || isShapeWithoutNodes(target) || target.shapeType === 'stickman' || target.shapeType === 'stickman-3d') return null;

    if (!target.isShape) {
      const keyIndices = getValidFreehandKeyNodeIndices(target);
      const isWeldedClosed =
        target.points[0]?.twist === 999 &&
        keyIndices.length >= 3 &&
        distance(target.points[0], target.points[target.points.length - 1]) <= 8;
      let bestK = -1;
      let bestDist = hitRadius;
      for (let k = 0; k < keyIndices.length; k++) {
        if (isWeldedClosed && k === keyIndices.length - 1) continue;
        const p = target.points[keyIndices[k]];
        if (p) {
          const d = distance(pt, p);
          if (d < bestDist) {
            bestDist = d;
            bestK = k;
          }
        }
      }
      if (bestK >= 0) {
        const p = target.points[keyIndices[bestK]];
        const s = 1 / Math.max(0.85, zoomRef.current);
        return {
          strokeId: target.id,
          nodeIdx: bestK,
          x: p.x,
          y: p.y,
          btnX: p.x + 32 * s,
          btnY: p.y - 30 * s,
          bezierBtnX: p.x - 32 * s,
          bezierBtnY: p.y - 30 * s,
        };
      }
      return null;
    }

    const isThreePtCurve =
      target.shapeType === 'parabola' ||
      target.shapeType === 'hyperbola' ||
      target.shapeType === 'arc';
    const isClosedPoly =
      ((target.shapeType === 'line' ||
        target.shapeType === 'sine' ||
        target.shapeType === 'cosine') &&
        target.points.length >= 3 &&
        target.points[0]?.twist === 999) ||
      target.shapeType === 'rectangle' ||
      target.shapeType === 'parallelogram' ||
      target.shapeType === 'trapezoid' ||
      target.shapeType === 'triangle' ||
      target.shapeType === 'cuboid' ||
      target.shapeType === 'cylinder' ||
      target.shapeType === 'sphere' ||
      target.shapeType === 'pyramid' ||
      target.shapeType === 'resistor' ||
      target.shapeType === 'spring';
    const nodeCount = isThreePtCurve
      ? Math.min(3, target.points.length)
      : isClosedPoly
      ? Math.max(1, target.points.length - 1)
      : target.points.length;

    let bestIdx = -1;
    let bestDist = hitRadius;
    for (let i = 0; i < nodeCount; i++) {
      const p = target.points[i];
      if (p) {
        const d = distance(pt, p);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
    }
    if (bestIdx >= 0) {
      const p = target.points[bestIdx];
      const s = 1 / Math.max(0.85, zoomRef.current);
      return {
        strokeId: target.id,
        nodeIdx: bestIdx,
        x: p.x,
        y: p.y,
        btnX: p.x + 32 * s,
        btnY: p.y - 30 * s,
        bezierBtnX: p.x - 32 * s,
        bezierBtnY: p.y - 30 * s,
      };
    }
    return null;
  };

  return findHoveredNodeOnStroke;
}

export interface createGetReferenceSnapBoxesCtx {
  activePage: NotePage;
  getStrokeBounds: (stroke: StrokeObject) => { minX: number; minY: number; maxX: number; maxY: number };
  [key: string]: any;
}

export function createGetReferenceSnapBoxes(fnCtx: createGetReferenceSnapBoxesCtx) {
  const {
    activePage,
    getStrokeBounds,
    getTextAlignmentBox
  } = fnCtx;

  const getReferenceSnapBoxes = (
    excludeStrokeIds: string[],
    excludeImgIds: string[],
    excludeTxtIds: string[] = [],
    pageOverride?: NotePage
  ) => {
    const pageObj = pageOverride || activePage;
    const visibleLayerIds = new Set(pageObj.layers.filter((l) => l.visible).map((l) => l.id));
    const boxes: {
      minX: number;
      maxX: number;
      minY: number;
      maxY: number;
      cx: number;
      cy: number;
      isText?: boolean;
    }[] = [];

    for (const s of pageObj.strokes) {
      if (excludeStrokeIds.includes(s.id) || !visibleLayerIds.has(s.layerId)) continue;
      if (s.points.length < 2) continue;
      const b = getStrokeBounds(s);
      if (b.maxX - b.minX < 4 && b.maxY - b.minY < 4) continue;
      boxes.push({
        minX: b.minX,
        maxX: b.maxX,
        minY: b.minY,
        maxY: b.maxY,
        cx: (b.minX + b.maxX) / 2,
        cy: (b.minY + b.maxY) / 2,
      });
    }

    const pW = getPageLogicalWidth(pageObj);
    const pH = getPageLogicalHeight(pageObj);
    for (const im of pageObj.images || []) {
      if (excludeImgIds.includes(im.id) || !visibleLayerIds.has(im.layerId)) continue;
      // Skip full-page imported PDF sheets so we only snap to actual shapes/images on the canvas
      if (im.width * im.height > pW * pH * 0.72) continue;
      boxes.push({
        minX: im.x,
        maxX: im.x + im.width,
        minY: im.y,
        maxY: im.y + im.height,
        cx: im.x + im.width / 2,
        cy: im.y + im.height / 2,
      });
    }

    for (const t of pageObj.texts || []) {
      if (excludeTxtIds.includes(t.id) || !visibleLayerIds.has(t.layerId)) continue;
      if (!(t.text || '').trim()) continue;
      if (t.groupId?.startsWith('math-graph-grp-') || t.id.startsWith('math-graph-txt-')) continue;
      const tb = getTextAlignmentBox(t);
      if (tb.maxX - tb.minX < 2 || tb.maxY - tb.minY < 2) continue;
      boxes.push({
        ...tb,
        isText: true,
      });
    }

    return boxes;
  };

  return getReferenceSnapBoxes;
}

export interface createGetSelectionCombinedBoxCtx {
  activePage: NotePage;
  getStrokeBounds: (stroke: StrokeObject) => { minX: number; minY: number; maxX: number; maxY: number };
  [key: string]: any;
}

export function createGetSelectionCombinedBox(fnCtx: createGetSelectionCombinedBoxCtx) {
  const {
    activePage,
    getStrokeBounds,
    getTextAlignmentBox
  } = fnCtx;

  const getSelectionCombinedBox = (
    strokeIds: string[],
    imgIds: string[],
    offsetX = 0,
    offsetY = 0,
    txtIds: string[] = []
  ): { minX: number; maxX: number; minY: number; maxY: number; cx: number; cy: number } | null => {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (const s of activePage.strokes) {
      if (!strokeIds.includes(s.id)) continue;
      const b = getStrokeBounds(s);
      if (b.minX < minX) minX = b.minX;
      if (b.maxX > maxX) maxX = b.maxX;
      if (b.minY < minY) minY = b.minY;
      if (b.maxY > maxY) maxY = b.maxY;
    }

    for (const im of activePage.images || []) {
      if (!imgIds.includes(im.id)) continue;
      if (im.x < minX) minX = im.x;
      if (im.x + im.width > maxX) maxX = im.x + im.width;
      if (im.y < minY) minY = im.y;
      if (im.y + im.height > maxY) maxY = im.y + im.height;
    }

    for (const t of activePage.texts || []) {
      if (!txtIds.includes(t.id)) continue;
      const tb = getTextAlignmentBox(t);
      if (tb.minX < minX) minX = tb.minX;
      if (tb.maxX > maxX) maxX = tb.maxX;
      if (tb.minY < minY) minY = tb.minY;
      if (tb.maxY > maxY) maxY = tb.maxY;
    }

    if (!Number.isFinite(minX) || !Number.isFinite(minY)) return null;
    const finalMinX = minX + offsetX;
    const finalMaxX = maxX + offsetX;
    const finalMinY = minY + offsetY;
    const finalMaxY = maxY + offsetY;
    return {
      minX: finalMinX,
      maxX: finalMaxX,
      minY: finalMinY,
      maxY: finalMaxY,
      cx: (finalMinX + finalMaxX) / 2,
      cy: (finalMinY + finalMaxY) / 2,
    };
  };

  return getSelectionCombinedBox;
}

export interface createDrawOneToOneSnapOverlayCtx {

  [key: string]: any;
}

export function createDrawOneToOneSnapOverlay(fnCtx: createDrawOneToOneSnapOverlayCtx) {
  const {
    activeCtxRef,
    clearActiveOverlay
  } = fnCtx;

  const drawOneToOneSnapOverlay = (
    cx: number,
    cy: number,
    halfDim: number,
    angleRad: number,
    kind: 'circle' | 'square'
  ) => {
    clearActiveOverlay();
    const aCtx = activeCtxRef.current;
    if (!aCtx || halfDim < 4) return;

    const isCompactShape = halfDim < 58;

    aCtx.save();
    aCtx.translate(cx, cy);
    aCtx.rotate(angleRad);

    // 1. Luminous 1:1 flash outline (stronger brief-flash feel on compact shapes so lock is unmistakable without covering the shape!)
    aCtx.save();
    if (isCompactShape) {
      aCtx.shadowColor = 'rgba(124, 58, 237, 0.78)';
      aCtx.shadowBlur = 11;
      aCtx.fillStyle = 'rgba(139, 92, 246, 0.14)';
      aCtx.beginPath();
      if (kind === 'circle') {
        aCtx.arc(0, 0, halfDim, 0, Math.PI * 2);
      } else {
        aCtx.rect(-halfDim, -halfDim, halfDim * 2, halfDim * 2);
      }
      aCtx.fill();
    }
    aCtx.strokeStyle = isCompactShape ? 'rgba(124, 58, 237, 0.96)' : 'rgba(124, 58, 237, 0.85)';
    aCtx.lineWidth = isCompactShape ? 2.2 : 1.8;
    aCtx.setLineDash(isCompactShape ? [] : [6, 4]);
    aCtx.beginPath();
    if (kind === 'circle') {
      aCtx.arc(0, 0, halfDim, 0, Math.PI * 2);
    } else {
      aCtx.rect(-halfDim, -halfDim, halfDim * 2, halfDim * 2);
    }
    aCtx.stroke();
    aCtx.restore();

    // 2. Dashed equal-diameter / equal-side orthogonal axes (only on medium/large shapes to avoid clutter on tiny shapes)
    if (!isCompactShape) {
      aCtx.strokeStyle = 'rgba(139, 92, 246, 0.75)';
      aCtx.lineWidth = 1.5;
      aCtx.setLineDash([4, 4]);
      aCtx.beginPath();
      aCtx.moveTo(-halfDim, 0);
      aCtx.lineTo(halfDim, 0);
      aCtx.moveTo(0, -halfDim);
      aCtx.lineTo(0, halfDim);
      aCtx.stroke();
    }

    // 3. Double equality ticks ("||") on the horizontal and vertical half-axes
    aCtx.setLineDash([]);
    if (!isCompactShape && halfDim >= 24) {
      const rMid = halfDim * 0.56;
      const tickHalf = 5;
      const drawDoubleTick = (tx: number, ty: number, isHorizAxis: boolean) => {
        for (const off of [-2.4, 2.4]) {
          aCtx.strokeStyle = '#ffffff';
          aCtx.lineWidth = 3.4;
          aCtx.beginPath();
          if (isHorizAxis) {
            aCtx.moveTo(tx + off, ty - tickHalf);
            aCtx.lineTo(tx + off, ty + tickHalf);
          } else {
            aCtx.moveTo(tx - tickHalf, ty + off);
            aCtx.lineTo(tx + tickHalf, ty + off);
          }
          aCtx.stroke();

          aCtx.strokeStyle = '#7c3aed';
          aCtx.lineWidth = 1.8;
          aCtx.beginPath();
          if (isHorizAxis) {
            aCtx.moveTo(tx + off, ty - tickHalf);
            aCtx.lineTo(tx + off, ty + tickHalf);
          } else {
            aCtx.moveTo(tx - tickHalf, ty + off);
            aCtx.lineTo(tx + tickHalf, ty + off);
          }
          aCtx.stroke();
        }
      };
      drawDoubleTick(rMid, 0, true);
      drawDoubleTick(-rMid, 0, true);
      drawDoubleTick(0, rMid, false);
      drawDoubleTick(0, -rMid, false);
    }

    // 4. Upright badge: full "◯ Κύκλος (1:1)" / "□ Τετράγωνο (1:1)" for normal shapes; compact "1:1" flash pill for small shapes
    aCtx.rotate(-angleRad);
    aCtx.font = isCompactShape ? 'bold 10px sans-serif' : 'bold 11px sans-serif';
    const label = isCompactShape
      ? '1:1'
      : kind === 'circle'
      ? tc('◯ Κύκλος (1:1)', '◯ Circle (1:1)')
      : tc('□ Τετράγωνο (1:1)', '□ Square (1:1)');
    const tw = aCtx.measureText(label).width;
    const padX = isCompactShape ? 6 : 8;
    const pillH = isCompactShape ? 17 : 20;
    const badgeY = isCompactShape && halfDim < 28 ? -halfDim - pillH / 2 - 6 : 0;
    aCtx.fillStyle = isCompactShape ? 'rgba(124, 58, 237, 0.94)' : 'rgba(255, 255, 255, 0.95)';
    aCtx.strokeStyle = isCompactShape ? '#ffffff' : '#7c3aed';
    aCtx.lineWidth = 1.6;
    aCtx.beginPath();
    aCtx.roundRect(-tw / 2 - padX, badgeY - pillH / 2, tw + padX * 2, pillH, pillH / 2);
    aCtx.fill();
    aCtx.stroke();
    aCtx.fillStyle = isCompactShape ? '#ffffff' : '#5b21b6';
    aCtx.fillText(label, -tw / 2, badgeY + 3.5);

    aCtx.restore();
  };

  return drawOneToOneSnapOverlay;
}
