import type React from "react";
import { ImageObject, NotePage, StrokeObject } from "../../types/note";
import { computeFreehandKeyNodeIndices, computeResistorOrSpringPoints, distance, ensureWaveBezierPoints, get3DShapeSubPaths, getCubicSegmentControlPoints } from "../../utils/geometryAndAlgorithms";
import type { Notebook } from "../../types/note";

export const selectionRotateHoverState = { hovered: false };

export const ROTATE_ARC_RADIUS = 15.5;
export const ROTATE_ARC_START_ANGLE = -0.68 * Math.PI;
export const ROTATE_ARC_END_ANGLE = 0.18 * Math.PI;
export const NE_CORNER_RESIZE_INNER_RADIUS = 10.5;

export function isLocalPointOnRotateArc(
  localX: number,
  localY: number,
  hw: number,
  hh: number,
  tipPad = 12
): boolean {
  const distFromNE = Math.hypot(localX - hw, localY + hh);
  // Keep the NE corner dot and its immediate inward neighborhood exclusively for Resize
  if (distFromNE < NE_CORNER_RESIZE_INNER_RADIUS) return false;
  const angFromNE = Math.atan2(localY + hh, localX - hw);
  const rotTipX = hw + ROTATE_ARC_RADIUS * Math.cos(ROTATE_ARC_END_ANGLE);
  const rotTipY = -hh + ROTATE_ARC_RADIUS * Math.sin(ROTATE_ARC_END_ANGLE);
  return (
    (distFromNE >= NE_CORNER_RESIZE_INNER_RADIUS &&
      distFromNE <= 33 &&
      angFromNE >= -0.92 * Math.PI &&
      angFromNE <= 0.42 * Math.PI) ||
    Math.hypot(localX - rotTipX, localY - rotTipY) <= tipPad
  );
}

export interface createIsPointNearStrokeCtx {
  getStrokeBounds: (stroke: StrokeObject) => { minX: number; minY: number; maxX: number; maxY: number };
  [key: string]: any;
}

export function createIsPointNearStroke(fnCtx: createIsPointNearStrokeCtx) {
  const {
    getStrokeBounds,
    isPointNearSegment
  } = fnCtx;

  const isPointNearStroke = (
    pt: { x: number; y: number },
    s: StrokeObject,
    baseTol = 18,
    allowInteriorFill = false,
    preserveExactTol = false
  ): boolean => {
    const effectiveBaseTol = preserveExactTol ? baseTol : Math.min(baseTol, 9);
    const tol =
      s.tool === 'highlighter'
        ? effectiveBaseTol + (s.width || 3) * 1.9
        : effectiveBaseTol + (s.width || 2) * 0.35;
    const hasOpaqueFill = Boolean(
      s.fillStyle &&
        s.fillStyle !== 'none' &&
        s.fillColor &&
        s.fillColor !== 'transparent' &&
        (s.fillTransparency ?? 0) < 0.95
    );
    const b = getStrokeBounds(s);
    if (pt.x < b.minX - tol || pt.x > b.maxX + tol || pt.y < b.minY - tol || pt.y > b.maxY + tol) {
      return false;
    }
    const maxDim = Math.max(b.maxX - b.minX, b.maxY - b.minY);
    const isClosedGeometry =
      s.shapeType === 'circle' ||
      s.shapeType === 'ellipse' ||
      s.shapeType === 'rect' ||
      s.shapeType === 'square' ||
      s.shapeType === 'rounded-rect' ||
      s.shapeType === 'triangle' ||
      s.shapeType === 'right-triangle' ||
      s.shapeType === 'rhombus' ||
      s.shapeType === 'trapezoid' ||
      s.shapeType === 'parallelogram' ||
      s.shapeType === 'pentagon' ||
      s.shapeType === 'hexagon' ||
      s.shapeType === 'star' ||
      s.shapeType === 'cuboid' ||
      s.shapeType === 'cylinder' ||
      s.shapeType === 'sphere' ||
      s.shapeType === 'pyramid' ||
      s.shapeType === 'hooked-weight' ||
      (s.points.length >= 4 && distance(s.points[0], s.points[s.points.length - 1]) <= 14);
    // Allow grabbing small/compact closed bodies (<= 120px) from anywhere inside their contour — filled OR unfilled!
    const canHitInterior = hasOpaqueFill || (isClosedGeometry && maxDim <= 120);

    if ((s.shapeType === 'ellipse' || s.shapeType === 'circle') && s.points.length >= 3) {
      const pts = s.points;
      const n = pts.length;
      const kappa = 0.55228475 * (4 / n);
      for (let i = 0; i < n; i++) {
        const pA = pts[i];
        const pB = pts[(i + 1) % n];
        const pPrev = pts[(i - 1 + n) % n];
        const pNext = pts[(i + 2) % n];
        const cp1x = pA.x + ((pB.x - pPrev.x) / 2) * kappa;
        const cp1y = pA.y + ((pB.y - pPrev.y) / 2) * kappa;
        const cp2x = pB.x - ((pNext.x - pA.x) / 2) * kappa;
        const cp2y = pB.y - ((pNext.y - pA.y) / 2) * kappa;
        let prevPt = { x: pA.x, y: pA.y };
        for (let k = 1; k <= 12; k++) {
          const t = k / 12;
          const u = 1 - t;
          const curPt = {
            x: u * u * u * pA.x + 3 * u * u * t * cp1x + 3 * u * t * t * cp2x + t * t * t * pB.x,
            y: u * u * u * pA.y + 3 * u * u * t * cp1y + 3 * u * t * t * cp2y + t * t * t * pB.y,
          };
          if (isPointNearSegment(pt, prevPt, curPt, tol)) return true;
          prevPt = curPt;
        }
      }
      if (allowInteriorFill && canHitInterior && n >= 3) {
        let cx = 0,
          cy = 0;
        for (const p of pts) {
          cx += p.x;
          cy += p.y;
        }
        cx /= n;
        cy /= n;
        const rx = Math.max(1, (b.maxX - b.minX) / 2);
        const ry = Math.max(1, (b.maxY - b.minY) / 2);
        const normDistSq = ((pt.x - cx) / rx) ** 2 + ((pt.y - cy) / ry) ** 2;
        if (normDistSq <= 1.04) return true;
      }
      return false;
    }

    if (
      (s.shapeType === 'sine' || s.shapeType === 'cosine') &&
      s.points.length >= 2 &&
      s.points.length <= 3 &&
      s.points[0]?.outDx === undefined
    ) {
      const wavePts = ensureWaveBezierPoints(s);
      for (let i = 1; i < wavePts.length; i++) {
        const pA = wavePts[i - 1];
        const pB = wavePts[i];
        const cubicCtrl = getCubicSegmentControlPoints(pA, pB);
        if (cubicCtrl) {
          let prevPt: { x: number; y: number } = pA;
          for (let k = 1; k <= 12; k++) {
            const t = k / 12;
            const u = 1 - t;
            const curPt = {
              x:
                u * u * u * pA.x +
                3 * u * u * t * cubicCtrl.cp1x +
                3 * u * t * t * cubicCtrl.cp2x +
                t * t * t * pB.x,
              y:
                u * u * u * pA.y +
                3 * u * u * t * cubicCtrl.cp1y +
                3 * u * t * t * cubicCtrl.cp2y +
                t * t * t * pB.y,
            };
            if (isPointNearSegment(pt, prevPt, curPt, tol)) return true;
            prevPt = curPt;
          }
        }
      }
      return false;
    }

    if ((s.shapeType === 'parabola' || s.shapeType === 'arc') && s.points.length === 3) {
      const [p0, pMid, p2] = s.points;
      const cx = 2 * pMid.x - (p0.x + p2.x) / 2;
      const cy = 2 * pMid.y - (p0.y + p2.y) / 2;
      let prevPt: { x: number; y: number } | null = null;
      for (let i = 0; i <= 28; i++) {
        const t = i / 28;
        const u = 1 - t;
        const curPt = {
          x: u * u * p0.x + 2 * u * t * cx + t * t * p2.x,
          y: u * u * p0.y + 2 * u * t * cy + t * t * p2.y,
        };
        if (prevPt && isPointNearSegment(pt, prevPt, curPt, tol)) return true;
        prevPt = curPt;
      }
      return false;
    }

    if (s.shapeType === 'hyperbola' && s.points.length === 3) {
      const [p0, pMid, p2] = s.points;
      const wHyp = 1.85;
      const midX = (p0.x + p2.x) / 2;
      const midY = (p0.y + p2.y) / 2;
      const ctrlX = midX + ((1 + wHyp) / wHyp) * (pMid.x - midX);
      const ctrlY = midY + ((1 + wHyp) / wHyp) * (pMid.y - midY);
      let prevPt: { x: number; y: number } | null = null;
      for (let i = 0; i <= 32; i++) {
        const t = i / 32;
        const u = 1 - t;
        const b0 = u * u;
        const b1 = 2 * wHyp * u * t;
        const b2 = t * t;
        const denom = b0 + b1 + b2;
        const curPt = {
          x: (b0 * p0.x + b1 * ctrlX + b2 * p2.x) / denom,
          y: (b0 * p0.y + b1 * ctrlY + b2 * p2.y) / denom,
        };
        if (prevPt && isPointNearSegment(pt, prevPt, curPt, tol)) return true;
        prevPt = curPt;
      }
      return false;
    }

    if (s.shapeType === 'pulley' && s.points.length >= 4) {
      const [q0, q1, q2, q3] = s.points;
      const cx = (q0.x + q1.x + q2.x + q3.x) * 0.25;
      const cy = (q0.y + q1.y + q2.y + q3.y) * 0.25;
      const r =
        Math.hypot((q1.x - q0.x + q2.x - q3.x) * 0.25, (q1.y - q0.y + q2.y - q3.y) * 0.25) * 0.96;
      const d = Math.hypot(pt.x - cx, pt.y - cy);
      if (Math.abs(d - r) <= tol + 4 || d <= Math.max(8, tol + 4)) return true;
      if (allowInteriorFill && d <= r + tol) return true;
      return false;
    }

    if (
      (s.shapeType === 'cuboid' ||
        s.shapeType === 'cylinder' ||
        s.shapeType === 'sphere' ||
        s.shapeType === 'pyramid' ||
        s.shapeType === 'hooked-weight') &&
      s.points.length >= 4
    ) {
      const subPaths = get3DShapeSubPaths(s);
      for (const path of subPaths) {
        for (let i = 1; i < path.length; i++) {
          if (isPointNearSegment(pt, path[i - 1], path[i], tol)) return true;
        }
      }
      if (allowInteriorFill && canHitInterior) {
        let inside = false;
        for (let i = 0, j = s.points.length - 1; i < s.points.length; j = i++) {
          const xi = s.points[i].x,
            yi = s.points[i].y;
          const xj = s.points[j].x,
            yj = s.points[j].y;
          const intersect = yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-9) + xi;
          if (intersect) inside = !inside;
        }
        if (inside) return true;
      }
      return false;
    }

    if ((s.shapeType === 'resistor' || s.shapeType === 'spring') && s.points.length >= 4) {
      const polyPts = computeResistorOrSpringPoints(s.shapeType, s.points);
      for (let i = 1; i < polyPts.length; i++) {
        if (isPointNearSegment(pt, polyPts[i - 1], polyPts[i], tol)) return true;
      }
      return false;
    }

    if (s.points.some((p) => distance(pt, p) < tol)) return true;
    for (let i = 1; i < s.points.length; i++) {
      const pA = s.points[i - 1];
      const pB = s.points[i];
      const cubicCtrl = getCubicSegmentControlPoints(pA, pB);
      if (cubicCtrl) {
        let prevPt: { x: number; y: number } = pA;
        for (let k = 1; k <= 12; k++) {
          const t = k / 12;
          const u = 1 - t;
          const curPt = {
            x:
              u * u * u * pA.x +
              3 * u * u * t * cubicCtrl.cp1x +
              3 * u * t * t * cubicCtrl.cp2x +
              t * t * t * pB.x,
            y:
              u * u * u * pA.y +
              3 * u * u * t * cubicCtrl.cp1y +
              3 * u * t * t * cubicCtrl.cp2y +
              t * t * t * pB.y,
          };
          if (isPointNearSegment(pt, prevPt, curPt, tol)) return true;
          prevPt = curPt;
        }
      } else if (pB.cx !== undefined && pB.cy !== undefined) {
        let prevPt: { x: number; y: number } = pA;
        for (let k = 1; k <= 10; k++) {
          const t = k / 10;
          const u = 1 - t;
          const curPt = {
            x: u * u * pA.x + 2 * u * t * pB.cx + t * t * pB.x,
            y: u * u * pA.y + 2 * u * t * pB.cy + t * t * pB.y,
          };
          if (isPointNearSegment(pt, prevPt, curPt, tol)) return true;
          prevPt = curPt;
        }
      } else if (isPointNearSegment(pt, pA, pB, tol)) {
        return true;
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
        const halfGap = Math.max(3.0, s.width * 1.35);
        const wingSpread = halfGap * 2.25;
        if (isPointNearSegment(pt, p0, p1, tol + wingSpread * 0.75)) {
          return true;
        }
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
        const w1 = {
          x: first.x - headLen * Math.cos(ang - spread),
          y: first.y - headLen * Math.sin(ang - spread),
        };
        const w2 = {
          x: first.x - headLen * Math.cos(ang + spread),
          y: first.y - headLen * Math.sin(ang + spread),
        };
        if (
          isPointNearSegment(pt, first, w1, tol) ||
          isPointNearSegment(pt, first, w2, tol) ||
          isPointNearSegment(pt, w1, w2, tol)
        ) {
          return true;
        }
      }
      if (s.arrowEnd || s.shapeType === 'arrow' || s.shapeType === 'double-arrow') {
        const last = s.points[s.points.length - 1];
        const prev = s.points[Math.max(0, s.points.length - 2)];
        const ang = Math.atan2(last.y - prev.y, last.x - prev.x);
        const w1 = {
          x: last.x - headLen * Math.cos(ang - spread),
          y: last.y - headLen * Math.sin(ang - spread),
        };
        const w2 = {
          x: last.x - headLen * Math.cos(ang + spread),
          y: last.y - headLen * Math.sin(ang + spread),
        };
        if (
          isPointNearSegment(pt, last, w1, tol) ||
          isPointNearSegment(pt, last, w2, tol) ||
          isPointNearSegment(pt, w1, w2, tol)
        ) {
          return true;
        }
      }
    }

    // Allow interior hit-testing on shapes with opaque fill OR small/compact closed bodies (filled or unfilled).
    if (allowInteriorFill && canHitInterior && s.points.length >= 3) {
      let inside = false;
      for (let i = 0, j = s.points.length - 1; i < s.points.length; j = i++) {
        const xi = s.points[i].x,
          yi = s.points[i].y;
        const xj = s.points[j].x,
          yj = s.points[j].y;
        const intersect = yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-9) + xi;
        if (intersect) inside = !inside;
      }
      if (inside) return true;
    }

    return false;
  };

  return isPointNearStroke;
}

export interface createGetSelectionBoundsCtx {
  activePage: NotePage;
  selectedImageId: string | null;
  selectedImageIds: string[];
  selectedLassoTextIds: string[];
  selectedStrokeIds: string[];
  [key: string]: any;
}

export function createGetSelectionBounds(fnCtx: createGetSelectionBoundsCtx) {
  const {
    activePage,
    atomOverlayHitRef,
    getStrokeSamplePoints,
    getTextVisualBounds,
    selectedImageId,
    selectedImageIds,
    selectedLassoTextIds,
    selectedReactionSimIds = [],
    selectedReactionSimIdsRef,
    selectedStrokeIds
  } = fnCtx;

  const getSelectionBounds = () => {
    const effReactionIds: string[] =
      selectedReactionSimIdsRef?.current?.length > 0
        ? selectedReactionSimIdsRef.current
        : selectedReactionSimIds;
    const effectiveImgIds =
      selectedImageIds.length > 0 ? selectedImageIds : selectedImageId ? [selectedImageId] : [];
    const selStrokesForGrp = activePage.strokes.filter((s) => selectedStrokeIds.includes(s.id));
    const selImgsForGrp = (activePage.images || []).filter((i) => effectiveImgIds.includes(i.id));
    const selAllGrpIds = new Set<string>();
    for (const s of selStrokesForGrp) {
      if (s.groupId) selAllGrpIds.add(s.groupId);
    }
    for (const im of selImgsForGrp) {
      if (im.groupId) selAllGrpIds.add(im.groupId);
    }
    const selTexts = (activePage.texts || []).filter(
      (t) => selectedLassoTextIds.includes(t.id) || (t.groupId && selAllGrpIds.has(t.groupId))
    );

    // 0. Unified Selection containing standalone or grouped Text/Math boxes + Strokes/Diagrams/Images + Chemical Reaction Cards
    if (
      effReactionIds.length > 0 ||
      selectedLassoTextIds.length > 0 ||
      selTexts.some((t) => !t.groupId?.startsWith('math-graph-grp-'))
    ) {
      const selImgs = selImgsForGrp;
      const selStrokes = selStrokesForGrp;
      let minX = Infinity,
        minY = Infinity,
        maxX = -Infinity,
        maxY = -Infinity;
      for (const im of selImgs) {
        if (im.x < minX) minX = im.x;
        if (im.y < minY) minY = im.y;
        if (im.x + im.width > maxX) maxX = im.x + im.width;
        if (im.y + im.height > maxY) maxY = im.y + im.height;
      }
      for (const s of selStrokes) {
        const samplePts = getStrokeSamplePoints(s);
        for (const p of samplePts) {
          if (p.x < minX) minX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.x > maxX) maxX = p.x;
          if (p.y > maxY) maxY = p.y;
        }
      }
      for (const t of selTexts) {
        const tb = getTextVisualBounds(t);
        if (tb.minX < minX) minX = tb.minX;
        if (tb.minY < minY) minY = tb.minY;
        if (tb.maxX > maxX) maxX = tb.maxX;
        if (tb.maxY > maxY) maxY = tb.maxY;
      }
      if (effReactionIds.length > 0) {
        const cards = atomOverlayHitRef?.current?.reactionCards || [];
        for (const rc of cards) {
          if (!effReactionIds.includes(rc.simId)) continue;
          if (rc.x1 < minX) minX = rc.x1;
          if (rc.y1 < minY) minY = rc.y1;
          if (rc.x2 > maxX) maxX = rc.x2;
          if (rc.y2 > maxY) maxY = rc.y2;
        }
      }
      if (minX < Infinity) {
        const cx = (minX + maxX) / 2;
        const cy = (minY + maxY) / 2;
        const hw = Math.max(8, (maxX - minX) / 2);
        const hh = Math.max(8, (maxY - minY) / 2);
        return {
          minX,
          minY,
          maxX,
          maxY,
          cx,
          cy,
          hw,
          hh,
          angle: 0,
        };
      }
    }

    // 1. Single Image Only -> preserve exact oriented bounding box & crop handles
    if (effectiveImgIds.length === 1 && selectedStrokeIds.length === 0) {
      const im = activePage.images?.find((i) => i.id === effectiveImgIds[0]);
      if (im) {
        const cx = im.x + im.width / 2;
        const cy = im.y + im.height / 2;
        const hw = im.width / 2;
        const hh = im.height / 2;
        const angle = ((im.rotation || 0) * Math.PI) / 180;
        return {
          minX: im.x,
          minY: im.y,
          maxX: im.x + im.width,
          maxY: im.y + im.height,
          cx,
          cy,
          hw,
          hh,
          angle,
        };
      }
    }

    // 2. Multi-Image OR Mixed Image + Stroke Selection -> unified bounding box across ALL selected images & strokes!
    if (effectiveImgIds.length > 0) {
      const selImgs = (activePage.images || []).filter((i) => effectiveImgIds.includes(i.id));
      const selStrokes = activePage.strokes.filter((s) => selectedStrokeIds.includes(s.id));
      if (selImgs.length > 0 || selStrokes.length > 0) {
        let minX = Infinity,
          minY = Infinity,
          maxX = -Infinity,
          maxY = -Infinity;
        for (const im of selImgs) {
          if (im.x < minX) minX = im.x;
          if (im.y < minY) minY = im.y;
          if (im.x + im.width > maxX) maxX = im.x + im.width;
          if (im.y + im.height > maxY) maxY = im.y + im.height;
        }
        for (const s of selStrokes) {
          const samplePts = getStrokeSamplePoints(s);
          for (const p of samplePts) {
            if (p.x < minX) minX = p.x;
            if (p.y < minY) minY = p.y;
            if (p.x > maxX) maxX = p.x;
            if (p.y > maxY) maxY = p.y;
          }
        }
        if (minX < Infinity) {
          const cx = (minX + maxX) / 2;
          const cy = (minY + maxY) / 2;
          const hw = Math.max(8, (maxX - minX) / 2);
          const hh = Math.max(8, (maxY - minY) / 2);
          return {
            minX,
            minY,
            maxX,
            maxY,
            cx,
            cy,
            hw,
            hh,
            angle: 0,
          };
        }
      }
    }

    // 3. Strokes Only Selection
    if (selectedStrokeIds.length > 0) {
      const sel = activePage.strokes.filter((s) => selectedStrokeIds.includes(s.id));
      if (sel.length > 0) {
        const angle = sel.length === 1 ? sel[0].rotation || 0 : 0;
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);
        let minU = Infinity,
          minV = Infinity,
          maxU = -Infinity,
          maxV = -Infinity;
        for (const s of sel) {
          const samplePts = getStrokeSamplePoints(s);
          for (const p of samplePts) {
            const u = p.x * cosA + p.y * sinA;
            const v = -p.x * sinA + p.y * cosA;
            if (u < minU) minU = u;
            if (v < minV) minV = v;
            if (u > maxU) maxU = u;
            if (v > maxV) maxV = v;
          }
        }
        const midU = (minU + maxU) / 2;
        const midV = (minV + maxV) / 2;
        const hw = Math.max(8, (maxU - minU) / 2);
        const hh = Math.max(8, (maxV - minV) / 2);
        const cx = midU * cosA - midV * sinA;
        const cy = midU * sinA + midV * cosA;
        return {
          minX: cx - hw,
          minY: cy - hh,
          maxX: cx + hw,
          maxY: cy + hh,
          cx,
          cy,
          hw,
          hh,
          angle,
        };
      }
    }
    return null;
  };

  return getSelectionBounds;
}

export interface createIsClientPointInLassoSelectionCtx {
  activePage: NotePage;
  getStrokeBounds: (stroke: StrokeObject) => { minX: number; minY: number; maxX: number; maxY: number };
  selectedImageId: string | null;
  selectedImageIds: string[];
  selectedLassoTextIds: string[];
  selectedStrokeIds: string[];
  [key: string]: any;
}

export function createIsClientPointInLassoSelection(fnCtx: createIsClientPointInLassoSelectionCtx) {
  const {
    activeCanvasRef,
    activeNodeStrokeId,
    activePage,
    activeTool,
    getSelectionBounds,
    getStrokeBounds,
    isPagePointOnTextGlyphs,
    isPointNearStroke,
    selectedImageId,
    selectedImageIds,
    selectedLassoTextIds,
    selectedStrokeIds,
    CANVAS_DPR
  } = fnCtx;

  const isClientPointInLassoSelection = (clientX: number, clientY: number, targetEl?: EventTarget | null): boolean => {
      const canvas = targetEl instanceof HTMLCanvasElement ? targetEl : activeCanvasRef.current;
      if (!canvas) return false;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return false;

      const logicalW = canvas.width / CANVAS_DPR;
      const logicalH = canvas.height / CANVAS_DPR;
      const ptX = (clientX - rect.left) * (logicalW / rect.width);
      const ptY = (clientY - rect.top) * (logicalH / rect.height);

      if (activeTool === 'direct-node' && activeNodeStrokeId) {
        const target = activePage.strokes.find((s) => s.id === activeNodeStrokeId);
        if (target) {
          if (!target.isShape) {
            const keyIndices =
              target.keyNodeIndices && target.keyNodeIndices.length >= 2
                ? target.keyNodeIndices
                : computeFreehandKeyNodeIndices(target.points);
            for (const kIdx of keyIndices) {
              const p = target.points[kIdx];
              if (p && distance({ x: ptX, y: ptY }, p) <= 24) return true;
            }
          } else {
            for (const p of target.points) {
              if (distance({ x: ptX, y: ptY }, p) <= 24) return true;
            }
          }
        }
        return false;
      }

      if (activeTool !== 'lasso') return false;
      const selBounds = getSelectionBounds();
      if (!selBounds) return false;

      const pad = 8;
      const hw = selBounds.hw + pad;
      const hh = selBounds.hh + pad;
      const dx = ptX - selBounds.cx;
      const dy = ptY - selBounds.cy;
      const angle = selBounds.angle || 0;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const localX = dx * cosA + dy * sinA;
      const localY = -dx * sinA + dy * cosA;
      if (isLocalPointOnRotateArc(localX, localY, hw, hh, 14)) {
        return true;
      }
      if (
        selectedStrokeIds.length + selectedImageIds.length + selectedLassoTextIds.length >= 2 &&
        Math.abs(localX) <= 136 &&
        Math.abs(localY - (hh + 26)) <= 20
      )
        return true;
      // Check 4 corner handles and 4 mid-side stretch handles on the selection frame
      if (
        Math.hypot(Math.abs(localX) - hw, Math.abs(localY) - hh) <= 18 ||
        (Math.abs(localX) <= 18 && Math.abs(Math.abs(localY) - hh) <= 18) ||
        (Math.abs(localY) <= 18 && Math.abs(Math.abs(localX) - hw) <= 18)
      ) {
        return true;
      }
      if (Math.abs(localX) <= hw + 14 && Math.abs(localY) <= hh + 14) {
        const effectiveImgIds =
          selectedImageIds.length > 0 ? selectedImageIds : selectedImageId ? [selectedImageId] : [];
        if (selectedStrokeIds.length + effectiveImgIds.length + selectedLassoTextIds.length >= 2) {
          return true;
        }
        // Small/compact selected bodies (<= 130px): anywhere inside the contour is directly draggable (filled or unfilled)
        if (
          Math.max(selBounds.hw * 2, selBounds.hh * 2) <= 130 &&
          Math.abs(localX) <= selBounds.hw + 3 &&
          Math.abs(localY) <= selBounds.hh + 3
        ) {
          return true;
        }
        const selImgs = (activePage.images || []).filter((im) => effectiveImgIds.includes(im.id));
        if (
          selImgs.some(
            (im) => ptX >= im.x && ptX <= im.x + im.width && ptY >= im.y && ptY <= im.y + im.height
          )
        ) {
          return true;
        }
        const selStrokes = activePage.strokes.filter((s) => selectedStrokeIds.includes(s.id));
        if (
          selStrokes.some((s) => {
            if (isPointNearStroke({ x: ptX, y: ptY }, s, 18, true, true)) return true;
            if (
              s.shapeType === 'bulb' ||
              s.shapeType === 'battery' ||
              s.shapeType === 'voltage-source' ||
              s.shapeType === 'switch' ||
              s.shapeType === 'switch-blade' ||
              s.shapeType === 'switch-knob' ||
              s.shapeType === 'resistor' ||
              s.shapeType === 'fan' ||
              s.shapeType === 'fan-blade' ||
              s.shapeType === 'fan-hub' ||
              s.shapeType === 'ammeter' ||
              s.shapeType === 'ammeter-needle' ||
              s.shapeType === 'ammeter-label' ||
              s.shapeType === 'voltmeter' ||
              s.shapeType === 'voltmeter-needle' ||
              s.shapeType === 'voltmeter-label'
            ) {
              const sb = getStrokeBounds(s);
              return (
                ptX >= sb.minX - 12 &&
                ptX <= sb.maxX + 12 &&
                ptY >= sb.minY - 12 &&
                ptY <= sb.maxY + 12
              );
            }
            return false;
          })
        ) {
          return true;
        }
        const selTxts = (activePage.texts || []).filter((t) => selectedLassoTextIds.includes(t.id));
        if (selTxts.some((t) => isPagePointOnTextGlyphs({ x: ptX, y: ptY }, t, 6))) {
          return true;
        }
      }
      return false;
    };

  return isClientPointInLassoSelection;
}

export interface createFindSelectableObjectAtPagePointCtx {
  getStrokeBounds: (stroke: StrokeObject) => { minX: number; minY: number; maxX: number; maxY: number };
  [key: string]: any;
}

export function createFindSelectableObjectAtPagePoint(fnCtx: createFindSelectableObjectAtPagePointCtx) {
  const {
    getStrokeBounds,
    isPointNearStroke
  } = fnCtx;

  const findSelectableObjectAtPagePoint = (
      pt: { x: number; y: number },
      pageObj: NotePage
    ):
      | {
          type: 'stroke';
          stroke: StrokeObject;
          memberIds: string[];
          bounds: { cx: number; cy: number };
          score: number;
        }
      | {
          type: 'image';
          image: ImageObject;
          bounds: { cx: number; cy: number };
          score: number;
        }
      | null => {
      const imgList = pageObj.images || [];
      const strokeList = pageObj.strokes || [];
      const lockedLayers = new Set(pageObj.layers.filter((l) => l.locked).map((l) => l.id));
      const layerRankMap = new Map(
        pageObj.layers.map((l, lIdx) => [l.id, pageObj.layers.length - lIdx])
      );
      const getScore = (layerId: string, z: number) => {
        const rank = layerRankMap.get(layerId) ?? 1;
        return rank * 1000000 + z;
      };

      let topHitImg: { img: ImageObject; score: number } | null = null;
      for (let idx = 0; idx < imgList.length; idx++) {
        const im = imgList[idx];
        if (lockedLayers.has(im.layerId)) continue;
        if (pt.x >= im.x && pt.x <= im.x + im.width && pt.y >= im.y && pt.y <= im.y + im.height) {
          const z = im.zOrder ?? idx + 1;
          const score = getScore(im.layerId, z);
          if (!topHitImg || score >= topHitImg.score) {
            topHitImg = { img: im, score };
          }
        }
      }

      let topHitStroke: { stroke: StrokeObject; score: number } | null = null;
      // Pass 1: Strictly match actual drawn edges/curves so inner shapes inside larger shapes always win!
      for (let idx = 0; idx < strokeList.length; idx++) {
        const s = strokeList[idx];
        if (lockedLayers.has(s.layerId)) continue;
        if (isPointNearStroke(pt, s, 9, false)) {
          const z = s.zOrder ?? imgList.length + idx + 1;
          const score = getScore(s.layerId, z);
          if (!topHitStroke || score >= topHitStroke.score) {
            topHitStroke = { stroke: s, score };
          }
        }
      }
      // Pass 2: Fallback to interior fill & wider shape-border grab zone (15px) if no drawn curve/edge was directly touched
      if (!topHitStroke) {
        for (let idx = 0; idx < strokeList.length; idx++) {
          const s = strokeList[idx];
          if (lockedLayers.has(s.layerId)) continue;
          const fallbackTol = s.isShape ? 15 : 9;
          if (isPointNearStroke(pt, s, fallbackTol, true, Boolean(s.isShape))) {
            const z = s.zOrder ?? imgList.length + idx + 1;
            const score = getScore(s.layerId, z);
            if (!topHitStroke || score >= topHitStroke.score) {
              topHitStroke = { stroke: s, score };
            }
          }
        }
      }

      if (topHitStroke && (!topHitImg || topHitStroke.score >= topHitImg.score)) {
        const tappedStroke = topHitStroke.stroke;
        const matchedFs = (pageObj.forceSims || []).find(
          (fs) =>
            fs.mode === 'pendulum' &&
            (fs.primaryStrokeId === tappedStroke.id ||
              fs.secondaryStrokeId === tappedStroke.id ||
              fs.supportStrokeId === tappedStroke.id)
        );
        let memberStrokes = tappedStroke.groupId
          ? strokeList.filter((s) => s.groupId === tappedStroke.groupId)
          : [tappedStroke];
        if (!tappedStroke.groupId && matchedFs) {
          const pStrokes = [
            strokeList.find((s) => s.id === matchedFs.primaryStrokeId),
            strokeList.find((s) => s.id === matchedFs.secondaryStrokeId),
            matchedFs.supportStrokeId ? strokeList.find((s) => s.id === matchedFs.supportStrokeId) : null,
          ].filter(Boolean) as StrokeObject[];
          memberStrokes = Array.from(new Set([...memberStrokes, ...pStrokes]));
        }
        const memberIds = memberStrokes.map((s) => s.id);
        let minX = Infinity,
          minY = Infinity,
          maxX = -Infinity,
          maxY = -Infinity;
        for (const ms of memberStrokes) {
          const b = getStrokeBounds(ms);
          if (b.minX < minX) minX = b.minX;
          if (b.minY < minY) minY = b.minY;
          if (b.maxX > maxX) maxX = b.maxX;
          if (b.maxY > maxY) maxY = b.maxY;
        }
        return {
          type: 'stroke',
          stroke: tappedStroke,
          memberIds,
          bounds: { cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 },
          score: topHitStroke.score,
        };
      }

      if (topHitImg) {
        const im = topHitImg.img;
        return {
          type: 'image',
          image: im,
          bounds: { cx: im.x + im.width / 2, cy: im.y + im.height / 2 },
          score: topHitImg.score,
        };
      }

      return null;
    };

  return findSelectableObjectAtPagePoint;
}

export interface createIsClientPointOnSelectableOrLassoCtx {
  activeNotebook: Notebook;
  activePage: NotePage;
  selectedStrokeIds: string[];
  [key: string]: any;
}

export function createIsClientPointOnSelectableOrLasso(fnCtx: createIsClientPointOnSelectableOrLassoCtx) {
  const {
    activeCanvasMapRef,
    activeCanvasRef,
    activeNodeStrokeId,
    activeNotebook,
    activePage,
    activeTool,
    atomOverlayHitRef,
    autoSwitchHitRef,
    autoSwitchHitsRef,
    circuitProposal,
    editingTextId,
    findSelectableObjectAtPagePoint,
    forceOverlayHitRef,
    heatSim,
    hitTestWaveAxesGuideHandle,
    isClientPointInLassoSelection,
    isClientPointOnTextElementGlyphs,
    isLivePdfMode,
    isPagePointOnTextGlyphs,
    isPointNearStroke,
    isSimulating,
    isSpringSimulating,
    lastCreatedShapeIdsRef,
    proposalOverlayHitRef,
    resolveWaveAxesDiagram,
    selectedStrokeIds,
    selectedTextId,
    showSimulationPanel,
    simActiveCategory,
    springOverlayHitRef,
    gravityOverlayHitRef,
    CANVAS_DPR
  } = fnCtx;

  const isClientPointOnSelectableOrLasso = (clientX: number, clientY: number, targetEl?: EventTarget | null): boolean => {
      const canvas = targetEl instanceof HTMLCanvasElement ? targetEl : activeCanvasRef.current;
      let ptX = -99999;
      let ptY = -99999;
      let targetPageObj = activePage;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const logicalW = canvas.width / CANVAS_DPR;
          const logicalH = canvas.height / CANVAS_DPR;
          ptX = (clientX - rect.left) * (logicalW / rect.width);
          ptY = (clientY - rect.top) * (logicalH / rect.height);
          for (const p of activeNotebook.pages) {
            if (activeCanvasMapRef.current.get(p.id) === canvas) {
              targetPageObj = p;
              break;
            }
          }
        }
      }

      // Always allow 1-finger touch on interactive Atom / ChemOCR / 3D Molecule controls on iPad (even in Pencil-Only Mode or any tool!)
      if (atomOverlayHitRef.current && ptX > -90000 && ((showSimulationPanel && simActiveCategory === 'atoms') || isLivePdfMode)) {
        const aHit = atomOverlayHitRef.current;
        for (const btn of aHit.buttons || []) {
          if (
            ptX >= btn.x1 - 10 &&
            ptX <= btn.x2 + 10 &&
            ptY >= btn.y1 - 10 &&
            ptY <= btn.y2 + 10
          ) {
            return true;
          }
        }
        for (const rc of aHit.reactionCards || []) {
          if (
            ptX >= rc.x1 - 10 &&
            ptX <= rc.x2 + 10 &&
            ptY >= rc.y1 - 10 &&
            ptY <= rc.y2 + 10
          ) {
            return true;
          }
          const corners = [
            { x: rc.x1, y: rc.y1 },
            { x: rc.x2, y: rc.y1 },
            { x: rc.x1, y: rc.y2 },
            { x: rc.x2, y: rc.y2 },
          ];
          if (corners.some((c) => Math.hypot(ptX - c.x, ptY - c.y) <= 24)) {
            return true;
          }
        }
        for (const b3d of aHit.mol3DBoxes || []) {
          if (
            ptX >= b3d.x1 - 8 &&
            ptX <= b3d.x2 + 8 &&
            ptY >= b3d.y1 - 8 &&
            ptY <= b3d.y2 + 8
          ) {
            return true;
          }
        }
        for (const rh of aHit.resizeHandles || []) {
          if (Math.hypot(ptX - rh.hx, ptY - rh.hy) <= rh.r + 8) {
            return true;
          }
        }
        for (const elHit of aHit.electrons || []) {
          if (Math.hypot(ptX - elHit.x, ptY - elHit.y) <= elHit.r + 6) {
            return true;
          }
        }
        for (const nucHit of aHit.nuclei || []) {
          const hitThreshold =
            activeTool === 'lasso' || activeTool === 'direct-node'
              ? nucHit.outerR + 10
              : nucHit.r + 8;
          if (Math.hypot(ptX - nucHit.x, ptY - nucHit.y) <= hitThreshold) {
            return true;
          }
        }
      }

      const currentTxtId = selectedTextId || editingTextId;
      if (currentTxtId && (activeTool === 'lasso' || activeTool === 'text')) {
        const txtDom = document.querySelector(`[data-text-id="${currentTxtId}"]`) as HTMLElement | null;
        if (txtDom) {
          const r = txtDom.getBoundingClientRect();
          const onCornerOrEdge =
            (Math.abs(clientX - r.left) <= 14 ||
              Math.abs(clientX - r.right) <= 14 ||
              Math.abs(clientX - (r.left + r.width / 2)) <= 14) &&
            (Math.abs(clientY - r.top) <= 14 ||
              Math.abs(clientY - r.bottom) <= 14 ||
              Math.abs(clientY - (r.top + r.height / 2)) <= 14);
          if (onCornerOrEdge || isClientPointOnTextElementGlyphs(clientX, clientY, txtDom, 6)) {
            return true;
          }
        }
        // In Text ('text') tool mode, touching outside the active text box checks if another text box is hit;
        // in Lasso ('lasso') mode, fall through so 1-finger touch on any other text box or object selects it!
        if (activeTool === 'text') {
          const allTxtEls = document.querySelectorAll('[data-text-id]');
          for (let i = 0; i < allTxtEls.length; i++) {
            if (isClientPointOnTextElementGlyphs(clientX, clientY, allTxtEls[i] as HTMLElement, 6)) {
              return true;
            }
          }
          return false;
        }
      }
      if (activeTool === 'lasso' || activeTool === 'text') {
        const allTxtEls = document.querySelectorAll('[data-text-id]');
        for (let i = 0; i < allTxtEls.length; i++) {
          if (isClientPointOnTextElementGlyphs(clientX, clientY, allTxtEls[i] as HTMLElement, 6)) {
            return true;
          }
        }
      }
      if (activeTool === 'lasso' && isClientPointInLassoSelection(clientX, clientY, targetEl)) return true;
      if (!canvas || ptX <= -90000) return false;

      if (activeTool === 'lasso' || activeTool === 'text') {
        const lockedTxtLayerIds = new Set(
          targetPageObj.layers.filter((l) => !l.visible || l.locked).map((l) => l.id)
        );
        for (const txt of targetPageObj.texts || []) {
          if (lockedTxtLayerIds.has(txt.layerId)) continue;
          if (txt.groupId?.startsWith('math-graph-grp-') || txt.id.startsWith('math-graph-txt-')) {
            continue;
          }
          if (isPagePointOnTextGlyphs({ x: ptX, y: ptY }, txt, 6)) {
            return true;
          }
        }
      }

      if (circuitProposal && circuitProposal.pageId === targetPageObj.id && proposalOverlayHitRef.current) {
        const hit = proposalOverlayHitRef.current;
        if (
          ptX >= hit.acceptBox.x1 - 8 &&
          ptX <= hit.acceptBox.x2 + 8 &&
          ptY >= hit.acceptBox.y1 - 8 &&
          ptY <= hit.acceptBox.y2 + 8
        ) {
          return true;
        }
        if (
          ptX >= hit.cancelBox.x1 - 8 &&
          ptX <= hit.cancelBox.x2 + 8 &&
          ptY >= hit.cancelBox.y1 - 8 &&
          ptY <= hit.cancelBox.y2 + 8
        ) {
          return true;
        }
        for (const cPt of [hit.corners.tl, hit.corners.tr, hit.corners.br, hit.corners.bl]) {
          if (Math.hypot(ptX - cPt.x, ptY - cPt.y) <= 32) {
            return true;
          }
        }
      }

      if (forceOverlayHitRef.current && ((showSimulationPanel && simActiveCategory === 'forces') || isLivePdfMode)) {
        const fHit = forceOverlayHitRef.current;
        for (const btn of fHit.buttons) {
          if (
            ptX >= btn.x1 - 6 &&
            ptX <= btn.x2 + 6 &&
            ptY >= btn.y1 - 6 &&
            ptY <= btn.y2 + 6
          ) {
            return true;
          }
        }
        for (const h of fHit.handles) {
          const isHit =
            h.kind === 'calc-box'
              ? Math.abs(ptX - h.x) <= (h.w || 236) / 2 &&
                Math.abs(ptY - h.y) <= (h.h || 110) / 2
              : Math.hypot(ptX - h.x, ptY - h.y) <= h.r + 4;
          if (isHit) {
            return true;
          }
        }
      }

      if (springOverlayHitRef.current) {
        const spHit = springOverlayHitRef.current;
        const isSpringPanelOrLivePdf = Boolean((showSimulationPanel && simActiveCategory === 'springs') || isLivePdfMode);
        // Always allow 1-finger drag/resize on visible Spring Diagrams, +A/-A amplitude handles & position pointer scale (even if Sim panel is closed!)
        for (const rh of spHit.graphResizeHandles) {
          if (Math.hypot(ptX - rh.x, ptY - rh.y) <= 24) {
            return true;
          }
        }
        for (const gb of spHit.graphBoxes) {
          if (
            ptX >= gb.x - 4 &&
            ptX <= gb.x + gb.width + 4 &&
            ptY >= gb.y - 4 &&
            ptY <= gb.y + gb.height + 4
          ) {
            return true;
          }
        }
        for (const hPt of spHit.ampHandles) {
          if (Math.hypot(ptX - hPt.x, ptY - hPt.y) <= 26) {
            return true;
          }
        }
        if (
          spHit.posPointerPt &&
          Math.hypot(ptX - spHit.posPointerPt.x, ptY - spHit.posPointerPt.y) <= 26
        ) {
          return true;
        }
        if (
          spHit.posScaleBox &&
          ptX >= spHit.posScaleBox.minX - 6 &&
          ptX <= spHit.posScaleBox.maxX + 6 &&
          ptY >= spHit.posScaleBox.minY - 6 &&
          ptY <= spHit.posScaleBox.maxY + 6
        ) {
          return true;
        }
        if (
          (isSpringSimulating || Boolean(spHit.posPointerPt)) &&
          ptX >= spHit.massBox.minX - 10 &&
          ptX <= spHit.massBox.maxX + 10 &&
          ptY >= spHit.massBox.minY - 10 &&
          ptY <= spHit.massBox.maxY + 10
        ) {
          return true;
        }
        if (isSpringPanelOrLivePdf) {
        // Mobile-friendly 1-finger tap on Hooke's Law Table rows/dots & "✓ Γραμμή" checkbox
        if (spHit.hookeTableDotBtns && spHit.hookeTableDotBtns.length > 0) {
          for (const dBtn of spHit.hookeTableDotBtns) {
            if (Math.hypot(ptX - dBtn.x, ptY - dBtn.y) <= dBtn.r + 8) {
              return true;
            }
            if (
              dBtn.rowBox &&
              ptX >= dBtn.rowBox.x1 - 4 &&
              ptX <= dBtn.rowBox.x2 + 4 &&
              ptY >= dBtn.rowBox.y1 - 2 &&
              ptY <= dBtn.rowBox.y2 + 2
            ) {
              return true;
            }
          }
        }
        if (spHit.hookeDiagramLineCheckbox) {
          const cb = spHit.hookeDiagramLineCheckbox;
          if (
            ptX >= cb.x - 8 &&
            ptX <= cb.x + cb.width + 8 &&
            ptY >= cb.y - 8 &&
            ptY <= cb.y + cb.height + 8
          ) {
            return true;
          }
        }
        if (
          spHit.pauseBtnBox &&
          ptX >= spHit.pauseBtnBox.x1 - 6 &&
          ptX <= spHit.pauseBtnBox.x2 + 6 &&
          ptY >= spHit.pauseBtnBox.y1 - 6 &&
          ptY <= spHit.pauseBtnBox.y2 + 6
        ) {
          return true;
        }
        if (
          spHit.clearBtnBox &&
          ptX >= spHit.clearBtnBox.x1 - 6 &&
          ptX <= spHit.clearBtnBox.x2 + 6 &&
          ptY >= spHit.clearBtnBox.y1 - 6 &&
          ptY <= spHit.clearBtnBox.y2 + 6
        ) {
          return true;
        }
        if (
          spHit.stopBtnBox &&
          ptX >= spHit.stopBtnBox.x1 - 6 &&
          ptX <= spHit.stopBtnBox.x2 + 6 &&
          ptY >= spHit.stopBtnBox.y1 - 6 &&
          ptY <= spHit.stopBtnBox.y2 + 6
        ) {
          return true;
        }
        for (const hPt of spHit.ampHandles) {
          if (Math.hypot(ptX - hPt.x, ptY - hPt.y) <= 26) {
            return true;
          }
        }
        for (const rh of spHit.graphResizeHandles) {
          if (Math.hypot(ptX - rh.x, ptY - rh.y) <= 24) {
            return true;
          }
        }
        for (const gb of spHit.graphBoxes) {
          if (
            ptX >= gb.x - 4 &&
            ptX <= gb.x + gb.width + 4 &&
            ptY >= gb.y - 4 &&
            ptY <= gb.y + gb.height + 4
          ) {
            return true;
          }
        }
        if (
          spHit.posPointerPt &&
          Math.hypot(ptX - spHit.posPointerPt.x, ptY - spHit.posPointerPt.y) <= 26
        ) {
          return true;
        }
        if (
          spHit.posScaleBox &&
          ptX >= spHit.posScaleBox.minX - 6 &&
          ptX <= spHit.posScaleBox.maxX + 6 &&
          ptY >= spHit.posScaleBox.minY - 6 &&
          ptY <= spHit.posScaleBox.maxY + 6
        ) {
          return true;
        }
        if (
          (isSpringSimulating || (showSimulationPanel && simActiveCategory === 'springs')) &&
          ptX >= spHit.massBox.minX - 10 &&
          ptX <= spHit.massBox.maxX + 10 &&
          ptY >= spHit.massBox.minY - 10 &&
          ptY <= spHit.massBox.maxY + 10
        ) {
          return true;
        }
        }
      }

      // Allow 1-finger drag/resize on transparent Mechanics (Gravity) Diagrams whenever visible
      if (gravityOverlayHitRef?.current) {
        const grHit = gravityOverlayHitRef.current;
        for (const rh of grHit.graphResizeHandles) {
          if (Math.hypot(ptX - rh.x, ptY - rh.y) <= 24) {
            return true;
          }
        }
        for (const gb of grHit.graphBoxes) {
          if (
            ptX >= gb.x - 4 &&
            ptX <= gb.x + gb.width + 4 &&
            ptY >= gb.y - 4 &&
            ptY <= gb.y + gb.height + 4
          ) {
            return true;
          }
        }
      }

      // Allow 1-finger touch on interactive Heat Simulation objects ONLY when Sim panel is open on Heat (or Live PDF mode)
      const curHeatSim = (heatSim as any).getLiveSim ? (heatSim as any).getLiveSim() : heatSim.activeHeatSim;
      if (curHeatSim && ptX > -90000 && ((showSimulationPanel && simActiveCategory === 'heat') || isLivePdfMode)) {
        const visibleHeatGraphs =
          curHeatSim.graphs && curHeatSim.graphs.length > 0
            ? curHeatSim.graphs.filter((g: any) => g?.visible)
            : curHeatSim.graph?.visible
            ? [curHeatSim.graph]
            : [];
        for (const g of visibleHeatGraphs) {
          if (ptX >= g.x - 8 && ptX <= g.x + g.width + 8 && ptY >= g.y - 8 && ptY <= g.y + g.height + 8) {
            return true;
          }
        }
        const selIds = curHeatSim.selectedObjectIds?.length
          ? curHeatSim.selectedObjectIds
          : curHeatSim.selectedObjectId
          ? [curHeatSim.selectedObjectId]
          : [];
        for (const obj of curHeatSim.objects) {
          const isSel = selIds.includes(obj.id);
          if (isSel) {
            const pillY = obj.y + obj.height + 32;
            const cx = obj.x + obj.width / 2;
            if (Math.abs(ptY - pillY) <= 30 && Math.abs(ptX - cx) <= obj.width / 2 + 60) {
              return true;
            }
            if (
              (Math.abs(ptX - (obj.x - 8)) <= 22 || Math.abs(ptX - (obj.x + obj.width + 8)) <= 22) &&
              (Math.abs(ptY - (obj.y - 8)) <= 22 || Math.abs(ptY - (obj.y + obj.height + 8)) <= 22)
            ) {
              return true;
            }
          }
          // Object body or immediate surroundings
          if (
            ptX >= obj.x - 12 &&
            ptX <= obj.x + obj.width + 12 &&
            ptY >= obj.y - 12 &&
            ptY <= obj.y + obj.height + 36
          ) {
            return true;
          }
        }
      }

      if (((isSimulating && showSimulationPanel && simActiveCategory === 'circuits') || isLivePdfMode)) {
        const hits =
          autoSwitchHitsRef.current.length > 0
            ? autoSwitchHitsRef.current
            : autoSwitchHitRef.current
            ? [autoSwitchHitRef.current]
            : [];
        for (const sw of hits) {
          const bladeTipX = sw.x + 25;
          const bladeTipY = sw.yTop + 4;
          const knobX = sw.closed ? sw.x + 14.5 : sw.x + (bladeTipX - sw.x) * 0.78;
          const knobY = sw.closed ? sw.yCenter : sw.yBottom + (bladeTipY - sw.yBottom) * 0.78;
          if (
            Math.hypot(ptX - knobX, ptY - knobY) <= 36 ||
            (Math.abs(ptX - sw.x) <= 32 && ptY >= sw.yTop - 16 && ptY <= sw.yBottom + 16)
          ) {
            return true;
          }
        }
      }

      if (isLivePdfMode) {
        const rect = canvas.getBoundingClientRect();
        const approxScale =
          rect.width > 0 ? rect.width / Math.max(1, canvas.width / CANVAS_DPR) : 1;
        // Zoom-adaptive finger padding so tapping buttons/weights on mobile phones (zoom ~0.38) always hits cleanly!
        const mobileBtnPad =
          approxScale < 0.75 ? Math.min(26, Math.round(11 / Math.max(0.3, approxScale))) : 6;
        const liveBtns = fnCtx.livePdfSimButtonsRef?.current || [];
        for (const lBtn of liveBtns) {
          if (
            ptX >= lBtn.x1 - mobileBtnPad &&
            ptX <= lBtn.x2 + mobileBtnPad &&
            ptY >= lBtn.y1 - mobileBtnPad &&
            ptY <= lBtn.y2 + mobileBtnPad
          ) {
            return true;
          }
        }
        const weightPad =
          approxScale < 0.75 ? Math.min(30, Math.round(14 / Math.max(0.3, approxScale))) : 18;
        for (let i = targetPageObj.strokes.length - 1; i >= 0; i--) {
          const st = targetPageObj.strokes[i];
          if (
            st.shapeType === 'switch-knob' ||
            st.shapeType === 'switch-blade' ||
            st.shapeType === 'hooked-weight'
          ) {
            if (isPointNearStroke({ x: ptX, y: ptY }, st, weightPad, st.shapeType === 'hooked-weight')) {
              return true;
            }
          }
        }
        return false;
      }

      const waveCandIds =
        selectedStrokeIds.length > 0
          ? selectedStrokeIds
          : activeNodeStrokeId
          ? [activeNodeStrokeId]
          : activeTool === 'shape'
          ? lastCreatedShapeIdsRef.current
          : [];
      const activeWaveDiag = resolveWaveAxesDiagram(targetPageObj, waveCandIds);
      if (activeWaveDiag && hitTestWaveAxesGuideHandle({ x: ptX, y: ptY }, activeWaveDiag, true)) {
        return true;
      }

      if (activeTool === 'direct-node' && activeNodeStrokeId) {
        const nodeStroke = targetPageObj.strokes.find((s) => s.id === activeNodeStrokeId);
        if (nodeStroke) {
          const checkPts = !nodeStroke.isShape
            ? (nodeStroke.keyNodeIndices && nodeStroke.keyNodeIndices.length >= 2
                ? nodeStroke.keyNodeIndices
                : computeFreehandKeyNodeIndices(nodeStroke.points)
              )
                .map((idx) => nodeStroke.points[idx])
                .filter(Boolean)
            : nodeStroke.points;
          if (checkPts.some((np) => distance({ x: ptX, y: ptY }, np) <= 32)) {
            return true;
          }
          if (isPointNearStroke({ x: ptX, y: ptY }, nodeStroke, 26, true)) {
            return true;
          }
        }
      }

      if (activeTool !== 'lasso' && activeTool !== 'direct-node') {
        return false;
      }

      return findSelectableObjectAtPagePoint({ x: ptX, y: ptY }, targetPageObj) !== null;
    };

  return isClientPointOnSelectableOrLasso;
}
