import {
  type NotePage,
  type StrokeObject,
  type TextObject,
  getPageLogicalHeight,
  getPageLogicalWidth,
} from '../types/note';

export interface PageRefitResult {
  nextPage: NotePage;
  scale: number;
  nextOrientation: 'portrait' | 'landscape';
}

interface ContentBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

function estimateTextBounds(t: TextObject): ContentBounds {
  const fontSize = Math.max(10, t.fontSize || 16);
  const lines = (t.text || '').split('\n');
  const maxChars = lines.reduce((m, line) => Math.max(m, line.length), 1);
  const estW = Math.max(t.boxWidth || 0, Math.min(480, maxChars * fontSize * 0.62 + 12));
  const estH = Math.max(t.boxHeight || 0, fontSize * 1.4, lines.length * fontSize * 1.38 + 8);
  return {
    minX: t.x,
    minY: t.y,
    maxX: t.x + estW,
    maxY: t.y + estH,
  };
}

function computePageContentBounds(page: NotePage): ContentBounds | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const includePt = (x: number, y: number, pad = 0) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (x - pad < minX) minX = x - pad;
    if (y - pad < minY) minY = y - pad;
    if (x + pad > maxX) maxX = x + pad;
    if (y + pad > maxY) maxY = y + pad;
  };

  for (const s of page.strokes || []) {
    const halfW = Math.max(1, (s.width || 2) * 0.5);
    const exDx = s.extrudeDx || 0;
    const exDy = s.extrudeDy || 0;
    for (const p of s.points || []) {
      includePt(p.x, p.y, halfW);
      if (exDx !== 0 || exDy !== 0) {
        includePt(p.x + exDx, p.y + exDy, halfW);
      }
      if (p.cx !== undefined && p.cy !== undefined) {
        includePt(p.cx, p.cy, halfW);
      }
    }
  }

  for (const im of page.images || []) {
    includePt(im.x, im.y);
    includePt(im.x + im.width, im.y + im.height);
  }

  for (const t of page.texts || []) {
    const tb = estimateTextBounds(t);
    includePt(tb.minX, tb.minY);
    includePt(tb.maxX, tb.maxY);
  }

  for (const tp of page.tapes || []) {
    const pad = Math.max(4, (tp.width || 16) * 0.5);
    includePt(tp.x1, tp.y1, pad);
    includePt(tp.x2, tp.y2, pad);
  }

  for (const atomSim of page.atomSims || []) {
    for (const atom of atomSim.atoms || []) {
      includePt(atom.x, atom.y, 48);
    }
  }

  if (!Number.isFinite(minX) || !Number.isFinite(minY) || !Number.isFinite(maxX) || !Number.isFinite(maxY)) {
    return null;
  }

  return { minX, minY, maxX, maxY };
}

function transformStroke(s: StrokeObject, scale: number, tx: number, ty: number): StrokeObject {
  const nextPoints = (s.points || []).map((p) => ({
    ...p,
    x: p.x * scale + tx,
    y: p.y * scale + ty,
    cx: p.cx !== undefined ? p.cx * scale + tx : undefined,
    cy: p.cy !== undefined ? p.cy * scale + ty : undefined,
    inDx: p.inDx !== undefined ? p.inDx * scale : undefined,
    inDy: p.inDy !== undefined ? p.inDy * scale : undefined,
    outDx: p.outDx !== undefined ? p.outDx * scale : undefined,
    outDy: p.outDy !== undefined ? p.outDy * scale : undefined,
  }));

  return {
    ...s,
    width: Math.max(0.8, Math.round((s.width || 2) * scale * 100) / 100),
    extrudeDx: s.extrudeDx !== undefined ? s.extrudeDx * scale : undefined,
    extrudeDy: s.extrudeDy !== undefined ? s.extrudeDy * scale : undefined,
    circuitBox: s.circuitBox
      ? {
          ...s.circuitBox,
          cx: s.circuitBox.cx * scale + tx,
          termY: s.circuitBox.termY * scale + ty,
          pictorialW: s.circuitBox.pictorialW * scale,
          pictorialH: s.circuitBox.pictorialH * scale,
        }
      : undefined,
    points: nextPoints,
  };
}

/**
 * Switches a page between Portrait and Landscape WITHOUT rotating its contents sideways:
 * - Portrait -> Landscape: uniformly scales content down in height (preserving exact aspect ratios)
 *   so everything stays upright and fits comfortably inside the landscape page.
 * - Landscape -> Portrait: uniformly scales content down in width so everything stays upright
 *   and fits comfortably inside the portrait page (leaving extra writing space below).
 */
export function refitPageContentToOrientation(page: NotePage): PageRefitResult {
  const oldW = getPageLogicalWidth(page);
  const oldH = getPageLogicalHeight(page);
  const nextOrientation: 'portrait' | 'landscape' =
    page.orientation === 'landscape' ? 'portrait' : 'landscape';

  const newW = oldH;
  const newH = oldW;

  const baseSwapped: NotePage = {
    ...page,
    orientation: nextOrientation,
    customWidth: page.customHeight,
    customHeight: page.customWidth,
    rotation: 0,
  };

  const bounds = computePageContentBounds(page);
  if (!bounds) {
    return { nextPage: baseSwapped, scale: 1, nextOrientation };
  }

  const PAD = 24;
  const availW = Math.max(120, newW - PAD * 2);
  const availH = Math.max(120, newH - PAD * 2);
  const contentW = Math.max(1, bounds.maxX - bounds.minX);
  const contentH = Math.max(1, bounds.maxY - bounds.minY);

  // Uniform aspect-ratio-preserving scale (shrinks only when needed so nothing clips or distorts!)
  const scale = Math.min(1, availW / contentW, availH / contentH);
  const scaledW = contentW * scale;
  const scaledH = contentH * scale;

  // Horizontal placement: center cleanly when refitted or overflowing, otherwise preserve X gently inside margins
  let targetMinX: number;
  if (scale < 0.999 || bounds.minX < PAD || bounds.maxX > newW - PAD) {
    targetMinX = Math.max(PAD, Math.round((newW - scaledW) * 0.5));
  } else {
    targetMinX = bounds.minX;
  }

  // Vertical placement:
  // - Portrait -> Landscape (page got shorter): center cleanly vertically so top & bottom margins balance
  // - Landscape -> Portrait (page got taller): preserve natural top offset so extra space remains below
  let targetMinY: number;
  if (newH < oldH) {
    if (scale < 0.999 || bounds.minY < PAD || bounds.maxY > newH - PAD) {
      targetMinY = Math.max(PAD, Math.round((newH - scaledH) * 0.5));
    } else {
      targetMinY = bounds.minY;
    }
  } else {
    const desiredTop = Math.max(PAD, Math.round(bounds.minY * scale));
    targetMinY = Math.min(Math.max(PAD, newH - PAD - scaledH), desiredTop);
  }

  const tx = targetMinX - bounds.minX * scale;
  const ty = targetMinY - bounds.minY * scale;

  const nextPage: NotePage = {
    ...baseSwapped,
    strokes: (page.strokes || []).map((s) => transformStroke(s, scale, tx, ty)),
    images: (page.images || []).map((im) => ({
      ...im,
      x: im.x * scale + tx,
      y: im.y * scale + ty,
      width: im.width * scale,
      height: im.height * scale,
      clipPolygon: im.clipPolygon?.map((cp) => ({
        x: cp.x * scale,
        y: cp.y * scale,
      })),
    })),
    texts: (page.texts || []).map((t) => ({
      ...t,
      x: t.x * scale + tx,
      y: t.y * scale + ty,
      boxWidth: t.boxWidth !== undefined ? t.boxWidth * scale : undefined,
      boxHeight: t.boxHeight !== undefined ? t.boxHeight * scale : undefined,
      fontSize: Math.max(8, Math.round((t.fontSize || 16) * scale * 10) / 10),
      spans: t.spans?.map((sp) => ({
        ...sp,
        fontSize:
          sp.fontSize !== undefined
            ? Math.max(8, Math.round(sp.fontSize * scale * 10) / 10)
            : undefined,
      })),
    })),
    tapes: (page.tapes || []).map((tp) => ({
      ...tp,
      x1: tp.x1 * scale + tx,
      y1: tp.y1 * scale + ty,
      x2: tp.x2 * scale + tx,
      y2: tp.y2 * scale + ty,
      width: Math.max(6, (tp.width || 16) * scale),
    })),
    springSims: page.springSims?.map((sm) => ({
      ...sm,
      naturalLengthPx: sm.naturalLengthPx * scale,
      baseSpringWidthPx: sm.baseSpringWidthPx * scale,
      baseMassWidthPx: sm.baseMassWidthPx * scale,
      baseMassHeightPx: sm.baseMassHeightPx * scale,
      amplitudePx: sm.amplitudePx * scale,
    })),
    atomSims: page.atomSims?.map((as) => ({
      ...as,
      atoms: as.atoms.map((a) => ({
        ...a,
        x: a.x * scale + tx,
        y: a.y * scale + ty,
      })),
      mol3DBoxX: as.mol3DBoxX !== undefined ? as.mol3DBoxX * scale + tx : undefined,
      mol3DBoxY: as.mol3DBoxY !== undefined ? as.mol3DBoxY * scale + ty : undefined,
      reactionBarX: as.reactionBarX !== undefined ? as.reactionBarX * scale + tx : undefined,
      reactionBarY: as.reactionBarY !== undefined ? as.reactionBarY * scale + ty : undefined,
    })),
    ruler: page.ruler
      ? {
          ...page.ruler,
          x: Math.max(20, Math.min(newW - 20, page.ruler.x * scale + tx)),
          y: Math.max(20, Math.min(newH - 20, page.ruler.y * scale + ty)),
        }
      : undefined,
  };

  return { nextPage, scale, nextOrientation };
}
