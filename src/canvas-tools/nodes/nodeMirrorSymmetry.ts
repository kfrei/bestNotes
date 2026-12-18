import type { BezierPoint, StrokeObject } from '../../types/note';

/**
 * Mirror symmetry axis for Direct-Node editing:
 * - 'off': normal independent node editing
 * - 'horizontal': horizontal mirror line y = axisY (mirrors Top <-> Bottom nodes & Bezier handles)
 * - 'vertical': vertical mirror line x = axisX (mirrors Left <-> Right nodes & Bezier handles)
 */
export type NodeMirrorAxis = 'off' | 'horizontal' | 'vertical';

type Listener = () => void;

let currentAxis: NodeMirrorAxis = 'off';
const listeners = new Set<Listener>();

interface LockedMirrorDragSession {
  strokeId: string;
  dragIdx: number;
  axis: Exclude<NodeMirrorAxis, 'off'>;
  axisCoord: number;
  partnerIdx: number | null;
  isOnAxis: boolean;
}

let lockedSession: LockedMirrorDragSession | null = null;

function emit() {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore
    }
  });
}

export function getNodeMirrorAxis(): NodeMirrorAxis {
  return currentAxis;
}

export function setNodeMirrorAxis(axis: NodeMirrorAxis): void {
  if (currentAxis === axis) return;
  currentAxis = axis;
  lockedSession = null;
  emit();
}

export function cycleNodeMirrorAxis(): NodeMirrorAxis {
  const next: NodeMirrorAxis =
    currentAxis === 'off'
      ? 'horizontal'
      : currentAxis === 'horizontal'
      ? 'vertical'
      : 'off';
  setNodeMirrorAxis(next);
  return next;
}

export function subscribeNodeMirrorAxis(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function clearLockedMirrorDrag(): void {
  lockedSession = null;
}

export function isClosedMirrorStroke(stroke: StrokeObject): boolean {
  const pts = stroke.points;
  if (!pts || pts.length < 3) return false;
  if (stroke.shapeType === 'ellipse' || stroke.shapeType === 'circle') return true;
  if (
    ((stroke.shapeType === 'line' ||
      stroke.shapeType === 'sine' ||
      stroke.shapeType === 'cosine') &&
      pts[0]?.twist === 999) ||
    stroke.shapeType === 'rectangle' ||
    stroke.shapeType === 'parallelogram' ||
    stroke.shapeType === 'trapezoid' ||
    stroke.shapeType === 'triangle' ||
    stroke.shapeType === 'polygon' ||
    stroke.shapeType === 'cuboid' ||
    stroke.shapeType === 'cylinder' ||
    stroke.shapeType === 'sphere' ||
    stroke.shapeType === 'pyramid' ||
    stroke.shapeType === 'resistor' ||
    stroke.shapeType === 'spring'
  ) {
    return true;
  }
  const first = pts[0];
  const last = pts[pts.length - 1];
  return Math.hypot(first.x - last.x, first.y - last.y) < 3;
}

function getUniqueNodeCount(pts: BezierPoint[], isClosed: boolean): number {
  if (!isClosed || pts.length < 2) return pts.length;
  const first = pts[0];
  const last = pts[pts.length - 1];
  if (Math.hypot(first.x - last.x, first.y - last.y) < 3) {
    return pts.length - 1;
  }
  return pts.length;
}

function computeStrokeNodeBounds(pts: BezierPoint[], uniqueCount: number) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < uniqueCount; i++) {
    const p = pts[i];
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, maxX, minY, maxY };
}

function findMirrorPartner(
  pts: BezierPoint[],
  uniqueCount: number,
  nodeIdx: number,
  axis: Exclude<NodeMirrorAxis, 'off'>,
  axisCoord: number,
  span: number
): { partnerIdx: number | null; isOnAxis: boolean } {
  const safeIdx = nodeIdx >= uniqueCount ? 0 : nodeIdx;
  const p = pts[safeIdx];
  if (!p) return { partnerIdx: null, isOnAxis: false };

  const distToAxis = axis === 'horizontal' ? Math.abs(p.y - axisCoord) : Math.abs(p.x - axisCoord);
  const axisEps = Math.max(8, span * 0.045);
  if (distToAxis <= axisEps) {
    return { partnerIdx: null, isOnAxis: true };
  }

  const idealX = axis === 'vertical' ? 2 * axisCoord - p.x : p.x;
  const idealY = axis === 'horizontal' ? 2 * axisCoord - p.y : p.y;
  const sideSign = axis === 'horizontal' ? p.y - axisCoord : p.x - axisCoord;

  let bestIdx: number | null = null;
  let bestDist = Infinity;

  for (let i = 0; i < uniqueCount; i++) {
    if (i === safeIdx) continue;
    const q = pts[i];
    const qSide = axis === 'horizontal' ? q.y - axisCoord : q.x - axisCoord;
    // Must be on the opposite side of the mirror axis
    if (qSide * sideSign >= 0) continue;
    const d = Math.hypot(q.x - idealX, q.y - idealY);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }

  const maxAllowed = Math.max(96, span * 0.72);
  if (bestIdx !== null && bestDist <= maxAllowed) {
    return { partnerIdx: bestIdx, isOnAxis: false };
  }
  return { partnerIdx: null, isOnAxis: false };
}

export interface NodeMirrorPreview {
  axis: Exclude<NodeMirrorAxis, 'off'>;
  axisCoord: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  partnerIdx: number | null;
  partnerPt: { x: number; y: number } | null;
  isOnAxis: boolean;
}

/**
 * Computes visual preview geometry (symmetry axis line + highlighted opposite partner node)
 * for the currently focused shape node.
 */
export function computeNodeMirrorPreview(
  stroke: StrokeObject,
  focusedNodeIdx: number,
  axis: NodeMirrorAxis = currentAxis
): NodeMirrorPreview | null {
  if (axis === 'off' || !stroke.isShape || stroke.points.length < 3) return null;
  const isClosed = isClosedMirrorStroke(stroke);
  const uniqueCount = getUniqueNodeCount(stroke.points, isClosed);
  if (uniqueCount < 3) return null;

  const { minX, maxX, minY, maxY } = computeStrokeNodeBounds(stroke.points, uniqueCount);
  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);
  const span = Math.max(spanX, spanY);
  const pad = 26;

  // Reuse locked axisCoord while dragging so the guide stays rock-steady
  const useLocked =
    lockedSession &&
    lockedSession.strokeId === stroke.id &&
    lockedSession.axis === axis;
  const axisCoord = useLocked
    ? lockedSession!.axisCoord
    : axis === 'horizontal'
    ? (minY + maxY) / 2
    : (minX + maxX) / 2;

  const { partnerIdx, isOnAxis } = useLocked && lockedSession!.dragIdx === focusedNodeIdx
    ? { partnerIdx: lockedSession!.partnerIdx, isOnAxis: lockedSession!.isOnAxis }
    : findMirrorPartner(stroke.points, uniqueCount, focusedNodeIdx, axis, axisCoord, span);

  const partnerPt =
    partnerIdx !== null && stroke.points[partnerIdx]
      ? { x: stroke.points[partnerIdx].x, y: stroke.points[partnerIdx].y }
      : null;

  return {
    axis,
    axisCoord,
    x1: axis === 'horizontal' ? minX - pad : axisCoord,
    y1: axis === 'horizontal' ? axisCoord : minY - pad,
    x2: axis === 'horizontal' ? maxX + pad : axisCoord,
    y2: axis === 'horizontal' ? axisCoord : maxY + pad,
    partnerIdx,
    partnerPt,
    isOnAxis,
  };
}

/**
 * Applies live 120Hz mirror symmetry to `newPts` right after `newPts[dragIdx]` has been updated
 * by a node or Bezier handle drag. Locks axisCoord & partnerIdx for the duration of the drag.
 */
export function applyNodeMirrorSymmetryOnDrag(params: {
  stroke: StrokeObject;
  newPts: BezierPoint[];
  dragIdx: number;
  isControl: boolean;
  handleSide?: 'in' | 'out';
  isClosedPoly: boolean;
}): void {
  const axis = currentAxis;
  if (axis === 'off') return;
  const { stroke, newPts, dragIdx, isControl, handleSide, isClosedPoly } = params;
  if (!stroke.isShape || newPts.length < 3) return;

  const isClosed = isClosedPoly || isClosedMirrorStroke(stroke);
  const uniqueCount = getUniqueNodeCount(stroke.points, isClosed);
  if (uniqueCount < 3) return;

  // Lock axisCoord & partnerIdx on the first drag frame for this stroke + node
  if (
    !lockedSession ||
    lockedSession.strokeId !== stroke.id ||
    lockedSession.dragIdx !== dragIdx ||
    lockedSession.axis !== axis
  ) {
    const { minX, maxX, minY, maxY } = computeStrokeNodeBounds(stroke.points, uniqueCount);
    const axisCoord = axis === 'horizontal' ? (minY + maxY) / 2 : (minX + maxX) / 2;
    const span = Math.max(1, maxX - minX, maxY - minY);
    const { partnerIdx, isOnAxis } = findMirrorPartner(
      stroke.points,
      uniqueCount,
      dragIdx,
      axis,
      axisCoord,
      span
    );
    lockedSession = {
      strokeId: stroke.id,
      dragIdx,
      axis,
      axisCoord,
      partnerIdx,
      isOnAxis,
    };
  }

  const { axisCoord, partnerIdx, isOnAxis } = lockedSession;
  const targetPt = newPts[dragIdx];
  if (!targetPt) return;

  // Case A: Node sits directly on the symmetry axis (e.g. tip of a teardrop)
  if (isOnAxis) {
    if (!isControl) {
      // Slide cleanly along the symmetry axis without breaking symmetry
      if (axis === 'horizontal') targetPt.y = axisCoord;
      else targetPt.x = axisCoord;
      newPts[dragIdx] = { ...targetPt };
    } else if (handleSide === 'out' || handleSide === 'in') {
      // Mirror the opposite handle of this same on-axis node across the symmetry axis
      const updated = { ...targetPt };
      if (handleSide === 'out' && updated.outDx !== undefined && updated.outDy !== undefined) {
        updated.inDx = axis === 'horizontal' ? updated.outDx : -updated.outDx;
        updated.inDy = axis === 'horizontal' ? -updated.outDy : updated.outDy;
      } else if (handleSide === 'in' && updated.inDx !== undefined && updated.inDy !== undefined) {
        updated.outDx = axis === 'horizontal' ? updated.inDx : -updated.inDx;
        updated.outDy = axis === 'horizontal' ? -updated.inDy : updated.inDy;
      }
      newPts[dragIdx] = updated;
    }
    return;
  }

  // Case B: Paired opposite node across the symmetry axis
  if (partnerIdx === null || partnerIdx === dragIdx || !newPts[partnerIdx]) return;

  const partner = { ...newPts[partnerIdx] };
  const prevPartnerX = partner.x;
  const prevPartnerY = partner.y;

  if (!isControl) {
    partner.x = axis === 'vertical' ? 2 * axisCoord - targetPt.x : targetPt.x;
    partner.y = axis === 'horizontal' ? 2 * axisCoord - targetPt.y : targetPt.y;
    const pdx = partner.x - prevPartnerX;
    const pdy = partner.y - prevPartnerY;
    if (partner.cx !== undefined && partner.cy !== undefined) {
      partner.cx += pdx * 0.5;
      partner.cy += pdy * 0.5;
    }
    const nextPartnerSegIdx = partnerIdx + 1;
    if (nextPartnerSegIdx < newPts.length && nextPartnerSegIdx !== dragIdx) {
      const np = newPts[nextPartnerSegIdx];
      if (np.cx !== undefined && np.cy !== undefined) {
        newPts[nextPartnerSegIdx] = {
          ...np,
          cx: np.cx + pdx * 0.5,
          cy: np.cy + pdy * 0.5,
        };
      }
    }
  } else if (handleSide === 'out' || handleSide === 'in') {
    // Along a closed contour, reflection swaps traversal direction: out <-> in!
    partner.smooth = targetPt.smooth;
    partner.twist = partner.twist === 999 ? 999 : 777;
    if (targetPt.outDx !== undefined && targetPt.outDy !== undefined) {
      partner.inDx = axis === 'horizontal' ? targetPt.outDx : -targetPt.outDx;
      partner.inDy = axis === 'horizontal' ? -targetPt.outDy : targetPt.outDy;
    }
    if (targetPt.inDx !== undefined && targetPt.inDy !== undefined) {
      partner.outDx = axis === 'horizontal' ? targetPt.inDx : -targetPt.inDx;
      partner.outDy = axis === 'horizontal' ? -targetPt.inDy : targetPt.inDy;
    }
  } else if (targetPt.cx !== undefined && targetPt.cy !== undefined) {
    partner.cx = axis === 'vertical' ? 2 * axisCoord - targetPt.cx : targetPt.cx;
    partner.cy = axis === 'horizontal' ? 2 * axisCoord - targetPt.cy : targetPt.cy;
  }

  newPts[partnerIdx] = partner;

  // Keep closed-polygon seam synced if the partner is index 0
  if (isClosedPoly && partnerIdx === 0 && newPts.length > 1) {
    newPts[newPts.length - 1] = {
      ...newPts[newPts.length - 1],
      x: partner.x,
      y: partner.y,
      inDx: partner.inDx,
      inDy: partner.inDy,
      outDx: partner.outDx,
      outDy: partner.outDy,
      smooth: partner.smooth,
      twist: partner.twist,
    };
  }
}
