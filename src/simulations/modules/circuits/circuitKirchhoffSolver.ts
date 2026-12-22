import type { BezierPoint, StrokeObject } from '../../../types/note';
import { distance } from '../../../utils/geometry/coreStrokePrimitives';
import { computeResistorOrSpringPoints } from '../../../utils/geometry/physicsStencilsAndShapeRecognition';
import {
  getCubicSegmentControlPoints,
  isQuadraticSegmentCollinear,
} from '../../../utils/geometry/bezierNodesAndCircleErase';
import {
  classifyCircuitStrokeKind,
  getCircuitComponentsWithTerminals,
  pointToSegmentDist,
  type CircuitComponentInfo,
  type CircuitComponentKind,
} from './circuitSymbolClassifierAndTerminals';

export interface SimulatedWireSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  length: number;
  active: boolean;
  inClosedLoop: boolean;
  currentSpeed: number;
  highEnergy: boolean;
  /** 0 = simple series (default color), -1 = main combined branch (alternating branch colors), 1..3 = parallel branch index */
  branchColorGroup?: number;
  pathPoints?: { x: number; y: number }[];
}

export interface SimulatedComponentState {
  comp: CircuitComponentInfo;
  active: boolean;
  powerFactor: number;
}

export interface AutoVerticalSwitchInfo {
  x: number;
  yCenter: number;
  yTop: number;
  yBottom: number;
  wireIdx: number;
  closed: boolean;
}

export interface CircuitSimulationData {
  hasSource: boolean;
  isCircuitClosed: boolean;
  sourceCount: number;
  wireSegments: SimulatedWireSegment[];
  components: SimulatedComponentState[];
  autoSwitch: AutoVerticalSwitchInfo | null;
  parallelBranchCount?: number;
}


function distanceToComponentSide(
  pt: { x: number; y: number },
  c: CircuitComponentInfo,
  side: 'L' | 'R'
): number {
  if (c.kind === 'battery') {
    if (side === 'L') {
      return pointToSegmentDist(
        pt.x,
        pt.y,
        c.minX - 6,
        c.cy,
        c.minX + c.w * 0.28,
        c.cy
      );
    }
    return pointToSegmentDist(
      pt.x,
      pt.y,
      c.maxX - c.w * 0.22,
      c.cy,
      c.maxX + 6,
      c.cy
    );
  }
  if (c.kind === 'bulb') {
    const yTop = c.minY + c.h * 0.58;
    const yBot = c.maxY + 4;
    if (side === 'L') {
      return Math.min(
        pointToSegmentDist(pt.x, pt.y, c.minX, c.leftTerm.y, c.cx - c.w * 0.1, c.leftTerm.y),
        pointToSegmentDist(pt.x, pt.y, c.cx - c.w * 0.25, yTop, c.cx - c.w * 0.15, yBot),
        Math.hypot(pt.x - c.leftTerm.x, pt.y - c.leftTerm.y)
      );
    }
    return Math.min(
      pointToSegmentDist(pt.x, pt.y, c.cx + c.w * 0.08, c.rightTerm.y, c.maxX, c.rightTerm.y),
      pointToSegmentDist(pt.x, pt.y, c.cx + c.w * 0.25, yTop, c.cx + c.w * 0.15, yBot),
      Math.hypot(pt.x - c.rightTerm.x, pt.y - c.rightTerm.y)
    );
  }
  if (c.kind === 'fan') {
    const rOuter = Math.max(18, Math.min(c.w * 0.36, c.h * 0.45));
    if (side === 'L') {
      return pointToSegmentDist(pt.x, pt.y, c.minX, c.cy, c.cx - rOuter * 0.75, c.cy);
    }
    return pointToSegmentDist(pt.x, pt.y, c.cx + rOuter * 0.75, c.cy, c.maxX, c.cy);
  }
  if (c.kind === 'voltage-source') {
    const plateGap = Math.max(10, Math.min(26, c.w * 0.11));
    if (side === 'L') {
      return pointToSegmentDist(pt.x, pt.y, c.minX, c.cy, c.cx - plateGap / 2, c.cy);
    }
    return pointToSegmentDist(pt.x, pt.y, c.cx + plateGap / 2, c.cy, c.maxX, c.cy);
  }
  if (c.kind === 'switch') {
    const wireY = c.minY + c.h * 0.68;
    if (side === 'L') {
      return pointToSegmentDist(pt.x, pt.y, c.minX, wireY, c.minX + c.w * 0.28, wireY);
    }
    return pointToSegmentDist(pt.x, pt.y, c.minX + c.w * 0.72, wireY, c.maxX, wireY);
  }
  if (c.kind === 'resistor') {
    if (side === 'L') {
      return pointToSegmentDist(pt.x, pt.y, c.minX, c.minY + c.h * 0.15, c.minX, c.maxY - c.h * 0.15);
    }
    return pointToSegmentDist(pt.x, pt.y, c.maxX, c.minY + c.h * 0.15, c.maxX, c.maxY - c.h * 0.15);
  }
  return side === 'L'
    ? Math.hypot(pt.x - c.leftTerm.x, pt.y - c.leftTerm.y)
    : Math.hypot(pt.x - c.rightTerm.x, pt.y - c.rightTerm.y);
}

const circuitSimAnalysisCache = new Map<string, CircuitSimulationData>();

function buildCircuitStrokesSignature(strokes: StrokeObject[], circuitSwitchClosed: boolean): string {
  let sig = circuitSwitchClosed ? "1|" : "0|";
  for (let i = 0; i < strokes.length; i++) {
    const s = strokes[i];
    const pts = s.points;
    const n = pts.length;
    const p0 = n > 0 ? pts[0] : null;
    const pMid = n > 2 ? pts[n >> 1] : null;
    const pLast = n > 1 ? pts[n - 1] : p0;
    sig += `${s.id}:${s.shapeType || ""}:${n}:${p0 ? `${Math.round(p0.x * 2)},${Math.round(p0.y * 2)}` : ""}:${pMid ? `${Math.round(pMid.x * 2)},${Math.round(pMid.y * 2)}` : ""}:${pLast ? `${Math.round(pLast.x * 2)},${Math.round(pLast.y * 2)}` : ""};`;
  }
  return sig;
}

export function analyzeCircuitForSimulation(
  strokes: StrokeObject[],
  circuitSwitchClosed = true
): CircuitSimulationData {
  const cacheKey = buildCircuitStrokesSignature(strokes, circuitSwitchClosed);
  const cached = circuitSimAnalysisCache.get(cacheKey);
  if (cached) {
    return cached;
  }
  const result = analyzeCircuitForSimulationUncached(strokes, circuitSwitchClosed);
  if (circuitSimAnalysisCache.size >= 48) {
    const firstKey = circuitSimAnalysisCache.keys().next().value;
    if (firstKey !== undefined) circuitSimAnalysisCache.delete(firstKey);
  }
  circuitSimAnalysisCache.set(cacheKey, result);
  return result;
}

function analyzeCircuitForSimulationUncached(
  strokes: StrokeObject[],
  circuitSwitchClosed = true
): CircuitSimulationData {
  const comps = getCircuitComponentsWithTerminals(strokes);
  const compStrokeSet = new Set<string>();
  for (const c of comps) {
    for (const id of c.strokeIds) compStrokeSet.add(id);
  }

  const rawWires: { x1: number; y1: number; x2: number; y2: number; length: number }[] = [];
  for (const s of strokes) {
    if (compStrokeSet.has(s.id)) continue;
    if (s.tool === 'highlighter' || s.points.length < 2) continue;
    if (s.fillStyle && s.fillStyle !== 'none') continue;
    if (s.points[0]?.twist === 999) continue;
    if (!s.isShape || s.shapeType !== 'line') continue;
    if (s.arrowStart || s.arrowEnd) continue;

    for (let i = 0; i < s.points.length - 1; i++) {
      const a = s.points[i];
      const b = s.points[i + 1];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      if (len >= 6) {
        rawWires.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, length: len });
      }
    }
  }

  const splitPointsForWire: { x: number; y: number }[][] = rawWires.map(() => []);
  const allInterestPts: { x: number; y: number }[] = [];
  for (const w of rawWires) {
    allInterestPts.push({ x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 });
  }
  for (const c of comps) {
    allInterestPts.push(
      c.leftTerm,
      c.rightTerm,
      { x: c.minX, y: c.leftTerm.y },
      { x: c.maxX, y: c.rightTerm.y }
    );
  }

  // 1a. Split wires where another wire's endpoint or component terminal touches the wire's interior (T-junction)
  const TJUNCTION_TOL = 40;
  for (let i = 0; i < rawWires.length; i++) {
    const w = rawWires[i];
    const dx = w.x2 - w.x1;
    const dy = w.y2 - w.y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 100) continue;
    for (const pt of allInterestPts) {
      const t = ((pt.x - w.x1) * dx + (pt.y - w.y1) * dy) / lenSq;
      if (t > 0.04 && t < 0.96) {
        const projX = w.x1 + t * dx;
        const projY = w.y1 + t * dy;
        if (Math.hypot(pt.x - projX, pt.y - projY) <= TJUNCTION_TOL) {
          splitPointsForWire[i].push({ x: projX, y: projY });
        }
      }
    }
  }

  // 1b. Also split wires at wire-wire crossings (e.g. L-corners where both wires slightly overhang past the corner)
  for (let i = 0; i < rawWires.length; i++) {
    const a = rawWires[i];
    const dax = a.x2 - a.x1;
    const day = a.y2 - a.y1;
    for (let j = i + 1; j < rawWires.length; j++) {
      const b = rawWires[j];
      const dbx = b.x2 - b.x1;
      const dby = b.y2 - b.y1;
      const denom = dax * dby - day * dbx;
      if (Math.abs(denom) < 1e-4) continue;
      const t = ((b.x1 - a.x1) * dby - (b.y1 - a.y1) * dbx) / denom;
      const u = ((b.x1 - a.x1) * day - (b.y1 - a.y1) * dax) / denom;
      if (t >= -0.05 && t <= 1.05 && u >= -0.05 && u <= 1.05) {
        const tc = Math.max(0, Math.min(1, t));
        const uc = Math.max(0, Math.min(1, u));
        const ix = a.x1 + tc * dax;
        const iy = a.y1 + tc * day;
        if (tc > 0.04 && tc < 0.96) {
          splitPointsForWire[i].push({ x: ix, y: iy });
        }
        if (uc > 0.04 && uc < 0.96) {
          splitPointsForWire[j].push({ x: ix, y: iy });
        }
      }
    }
  }

  const wires: { x1: number; y1: number; x2: number; y2: number; length: number }[] = [];
  for (let i = 0; i < rawWires.length; i++) {
    const w = rawWires[i];
    const splits = splitPointsForWire[i];
    if (splits.length === 0) {
      wires.push(w);
      continue;
    }
    const dx = w.x2 - w.x1;
    const dy = w.y2 - w.y1;
    const lenSq = dx * dx + dy * dy;
    const sorted = [
      { x: w.x1, y: w.y1, t: 0 },
      ...splits.map((p) => ({
        x: p.x,
        y: p.y,
        t: ((p.x - w.x1) * dx + (p.y - w.y1) * dy) / lenSq,
      })),
      { x: w.x2, y: w.y2, t: 1 },
    ].sort((a, b) => a.t - b.t);

    for (let k = 0; k < sorted.length - 1; k++) {
      const a = sorted[k];
      const b = sorted[k + 1];
      const segLen = Math.hypot(b.x - a.x, b.y - a.y);
      if (segLen >= 6) {
        wires.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, length: segLen });
      }
    }
  }

  // Create dedicated terminal nodes for each component first so leftTerm and rightTerm NEVER merge into the same node!
  const nodeCenters: { x: number; y: number; compKey?: string; side?: 'L' | 'R' }[] = [];
  const compNodes = comps.map((c) => {
    const u = nodeCenters.length;
    nodeCenters.push({ x: c.leftTerm.x, y: c.leftTerm.y, compKey: c.key, side: 'L' });
    const v = nodeCenters.length;
    nodeCenters.push({ x: c.rightTerm.x, y: c.rightTerm.y, compKey: c.key, side: 'R' });
    return { comp: c, u, v };
  });

  // Strict proximity tolerances so ONLY visibly close lines (<= 42px) form a closed circuit!
  const TERM_SNAP_TOL = 42;
  const WIRE_JOIN_TOL = 40;

  const resolveWireEndpointNode = (
    pt: { x: number; y: number },
    otherEnd: { x: number; y: number }
  ): number => {
    // 1. Check if wire endpoint is connecting to a component terminal zone
    let bestTermNode = -1;
    let bestTermDist = TERM_SNAP_TOL;
    for (const cn of compNodes) {
      const c = cn.comp;
      const dL = distanceToComponentSide(pt, c, 'L');
      const dR = distanceToComponentSide(pt, c, 'R');
      if (c.orientation === 'v') {
        const rHalf = (c.circleR ?? c.h * 0.35) * 0.5;
        if (dL <= dR && dL <= bestTermDist && otherEnd.y <= c.cy + rHalf) {
          bestTermDist = dL;
          bestTermNode = cn.u;
        } else if (dR < dL && dR <= bestTermDist && otherEnd.y >= c.cy - rHalf) {
          bestTermDist = dR;
          bestTermNode = cn.v;
        } else if (dL <= bestTermDist && dL <= dR) {
          bestTermDist = dL;
          bestTermNode = cn.u;
        } else if (dR <= bestTermDist && dR < dL) {
          bestTermDist = dR;
          bestTermNode = cn.v;
        }
        continue;
      }
      if (dL <= dR && dL <= bestTermDist && otherEnd.x <= c.cx + c.w * 0.25) {
        bestTermDist = dL;
        bestTermNode = cn.u;
      } else if (dR < dL && dR <= bestTermDist && otherEnd.x >= c.cx - c.w * 0.25) {
        bestTermDist = dR;
        bestTermNode = cn.v;
      } else if (dL <= bestTermDist && dL <= dR) {
        bestTermDist = dL;
        bestTermNode = cn.u;
      } else if (dR <= bestTermDist && dR < dL) {
        bestTermDist = dR;
        bestTermNode = cn.v;
      }
    }
    if (bestTermNode >= 0) return bestTermNode;

    // 2. Otherwise match existing non-component wire junction node within WIRE_JOIN_TOL
    let bestWireNode = -1;
    let bestWireDist = WIRE_JOIN_TOL;
    for (let i = 0; i < nodeCenters.length; i++) {
      if (nodeCenters[i].compKey) continue;
      const d = Math.hypot(pt.x - nodeCenters[i].x, pt.y - nodeCenters[i].y);
      if (d <= bestWireDist) {
        bestWireDist = d;
        bestWireNode = i;
      }
    }
    if (bestWireNode >= 0) return bestWireNode;

    nodeCenters.push({ x: pt.x, y: pt.y });
    return nodeCenters.length - 1;
  };

  const sources = comps.filter((c) => c.kind === 'battery' || c.kind === 'voltage-source');
  const loadCompsList = comps.filter(
    (c) => c.kind === 'bulb' || c.kind === 'resistor' || c.kind === 'fan'
  );
  const hasSource = sources.length > 0;
  const openSwitches = comps.filter((c) => c.kind === 'switch' && c.switchClosed === false);

  const wireNodes = wires.map((w, idx) => ({
    idx,
    w,
    u: resolveWireEndpointNode({ x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }),
    v: resolveWireEndpointNode({ x: w.x2, y: w.y2 }, { x: w.x1, y: w.y1 }),
  }));

  interface GraphEdge {
    to: number;
    type: 'wire' | 'load' | 'closed-switch';
    wireIdx?: number;
    compKey?: string;
    resistance: number;
    forwardFromU: boolean;
  }

  const adj: GraphEdge[][] = Array.from({ length: nodeCenters.length }, () => []);
  for (const wn of wireNodes) {
    if (wn.u === wn.v) continue;
    adj[wn.u].push({
      to: wn.v,
      type: 'wire',
      wireIdx: wn.idx,
      resistance: 0.25,
      forwardFromU: true,
    });
    adj[wn.v].push({
      to: wn.u,
      type: 'wire',
      wireIdx: wn.idx,
      resistance: 0.25,
      forwardFromU: false,
    });
  }

  // Detect if there is a vertical gap on the left conductor (Auto-Switch Gap between two collinear vertical wire segments)
  let autoSwitchGap: {
    uTop: number;
    vBot: number;
    x: number;
    yTop: number;
    yBottom: number;
    yCenter: number;
    topWireIdx: number;
    botWireIdx: number;
  } | null = null;

  if (openSwitches.length === 0 && !comps.some((c) => c.kind === 'switch')) {
    let bestX = Infinity;
    for (let i = 0; i < wireNodes.length; i++) {
      const wi = wireNodes[i].w;
      const dxi = Math.abs(wi.x2 - wi.x1);
      const dyi = Math.abs(wi.y2 - wi.y1);
      if (dyi < 10 || dxi > 14) continue;
      const xColI = (wi.x1 + wi.x2) / 2;
      const yMinI = Math.min(wi.y1, wi.y2);
      const yMaxI = Math.max(wi.y1, wi.y2);

      for (let j = 0; j < wireNodes.length; j++) {
        if (i === j) continue;
        const wj = wireNodes[j].w;
        const dxj = Math.abs(wj.x2 - wj.x1);
        const dyj = Math.abs(wj.y2 - wj.y1);
        if (dyj < 10 || dxj > 14) continue;
        const xColJ = (wj.x1 + wj.x2) / 2;
        if (Math.abs(xColI - xColJ) > 14) continue;

        const yMinJ = Math.min(wj.y1, wj.y2);
        const yMaxJ = Math.max(wj.y1, wj.y2);

        if (yMinJ > yMaxI && yMinJ - yMaxI >= 14 && yMinJ - yMaxI <= 65) {
          const compInGap = comps.some(
            (c) =>
              Math.abs(c.cx - xColI) <= 32 &&
              c.cy >= yMaxI - 10 &&
              c.cy <= yMinJ + 10
          );
          if (!compInGap && xColI < bestX) {
            bestX = xColI;
            const nodeTop =
              Math.abs(wi.y1 - yMaxI) < Math.abs(wi.y2 - yMaxI)
                ? wireNodes[i].u
                : wireNodes[i].v;
            const nodeBot =
              Math.abs(wj.y1 - yMinJ) < Math.abs(wj.y2 - yMinJ)
                ? wireNodes[j].u
                : wireNodes[j].v;
            autoSwitchGap = {
              uTop: nodeTop,
              vBot: nodeBot,
              x: Math.round((xColI + xColJ) / 2),
              yTop: yMaxI,
              yBottom: yMinJ,
              yCenter: Math.round((yMaxI + yMinJ) / 2),
              topWireIdx: i,
              botWireIdx: j,
            };
          }
        }
      }
    }
  }

  // If autoSwitchGap exists and circuitSwitchClosed is TRUE, bridge the switch gap with a virtual switch edge in adj!
  if (autoSwitchGap && circuitSwitchClosed) {
    adj[autoSwitchGap.uTop].push({
      to: autoSwitchGap.vBot,
      type: 'closed-switch',
      resistance: 0.02,
      forwardFromU: true,
    });
    adj[autoSwitchGap.vBot].push({
      to: autoSwitchGap.uTop,
      type: 'closed-switch',
      resistance: 0.02,
      forwardFromU: false,
    });
  }

  for (const cn of compNodes) {
    if (
      cn.comp.kind === 'battery' ||
      cn.comp.kind === 'voltage-source' ||
      cn.comp.kind === 'voltmeter'
    ) {
      // Sources are handled separately, and ideal Voltmeters have infinite internal resistance (zero loop current through a voltmeter)!
      continue;
    }
    if (cn.comp.kind === 'switch' || cn.comp.kind === 'ammeter') {
      if (cn.comp.kind === 'switch' && cn.comp.switchClosed === false) continue;
      adj[cn.u].push({
        to: cn.v,
        type: 'closed-switch',
        compKey: cn.comp.key,
        resistance: 0.02,
        forwardFromU: true,
      });
      adj[cn.v].push({
        to: cn.u,
        type: 'closed-switch',
        compKey: cn.comp.key,
        resistance: 0.02,
        forwardFromU: false,
      });
    } else {
      adj[cn.u].push({
        to: cn.v,
        type: 'load',
        compKey: cn.comp.key,
        resistance: 1.0,
        forwardFromU: true,
      });
      adj[cn.v].push({
        to: cn.u,
        type: 'load',
        compKey: cn.comp.key,
        resistance: 1.0,
        forwardFromU: false,
      });
    }
  }

  if (sources.length > 1) {
    for (let i = 1; i < compNodes.length; i++) {
      const cn = compNodes[i];
      if (cn.comp.kind === 'battery' || cn.comp.kind === 'voltage-source') {
        adj[cn.u].push({
          to: cn.v,
          type: 'closed-switch',
          compKey: cn.comp.key,
          resistance: 0.02,
          forwardFromU: true,
        });
        adj[cn.v].push({
          to: cn.u,
          type: 'closed-switch',
          compKey: cn.comp.key,
          resistance: 0.02,
          forwardFromU: false,
        });
      }
    }
  }

  // Step 1: Identify all edges and nodes that belong to a genuine complete closed loop
  // starting at Source (+) and returning to Source (-), including parallel pure-wire branches without loads!
  const wireInLoop = new Uint8Array(wires.length);
  const compInLoop = new Set<string>();
  const nodeInLoop = new Uint8Array(nodeCenters.length);
  let anyClosedLoop = false;

  if (hasSource && openSwitches.length === 0) {
    const primarySourceNode = compNodes.find(
      (cn) => cn.comp.kind === 'battery' || cn.comp.kind === 'voltage-source'
    )!;
    const startNode = primarySourceNode.u;
    const targetNodes = new Set<number>([primarySourceNode.v]);
    for (const cn of compNodes) {
      if (cn.comp.kind === 'battery' || cn.comp.kind === 'voltage-source') {
        targetNodes.add(cn.v);
      }
    }

    const visited = new Uint8Array(nodeCenters.length);
    const pathNodes: number[] = [startNode];
    const pathEdges: GraphEdge[] = [];
    let dfsSteps = 0;
    const MAX_DFS_STEPS = 2048;

    const dfs = (curr: number, depth: number) => {
      if (depth > 28 || dfsSteps > MAX_DFS_STEPS) return;
      dfsSteps++;
      if (targetNodes.has(curr) && pathEdges.length >= 1) {
        anyClosedLoop = true;
        for (const nIdx of pathNodes) nodeInLoop[nIdx] = 1;
        for (const edge of pathEdges) {
          if (edge.wireIdx !== undefined) wireInLoop[edge.wireIdx] = 1;
          if (edge.compKey) compInLoop.add(edge.compKey);
        }
        return;
      }

      visited[curr] = 1;
      for (const edge of adj[curr]) {
        if (!visited[edge.to]) {
          pathNodes.push(edge.to);
          pathEdges.push(edge);
          dfs(edge.to, depth + 1);
          pathEdges.pop();
          pathNodes.pop();
        }
      }
      visited[curr] = 0;
    };

    dfs(startNode, 0);
  }

  // Step 2: Solve exact physical Kirchhoff Nodal Potentials (V_i in [0, 1]) on the closed-loop subgraph!
  // Source (+) is fixed at V = 1.0, Source (-) is fixed at V = 0.0.
  // Because current I = g * (V_u - V_v) is derived from a single-valued node potential V,
  // current is 100% guaranteed to flow in ONE consistent direction around every branch & corner!
  const wireFlowSum = new Float64Array(wires.length);
  const wireHighEnergy = new Array<boolean>(wires.length).fill(false);
  const compPowerMap = new Map<string, number>();
  const compSignedFlowMap = new Map<string, number>();
  const V = new Float64Array(nodeCenters.length).fill(0.5);

  if (anyClosedLoop) {
    const primarySourceNode = compNodes.find(
      (cn) => cn.comp.kind === 'battery' || cn.comp.kind === 'voltage-source'
    )!;
    const isFixed = new Uint8Array(nodeCenters.length);
    V[primarySourceNode.u] = 1.0;
    isFixed[primarySourceNode.u] = 1;
    V[primarySourceNode.v] = 0.0;
    isFixed[primarySourceNode.v] = 1;

    for (let iter = 0; iter < 240; iter++) {
      let maxDelta = 0;
      for (let u = 0; u < nodeCenters.length; u++) {
        if (isFixed[u] || !nodeInLoop[u]) continue;
        let sumGV = 0;
        let sumG = 0;
        for (const edge of adj[u]) {
          if (!nodeInLoop[edge.to]) continue;
          if (edge.wireIdx !== undefined && !wireInLoop[edge.wireIdx]) continue;
          if (edge.compKey && !compInLoop.has(edge.compKey)) continue;
          const g = 1.0 / Math.max(0.01, edge.resistance);
          sumGV += g * V[edge.to];
          sumG += g;
        }
        if (sumG > 0) {
          const nextVu = sumGV / sumG;
          const d = Math.abs(nextVu - V[u]);
          if (d > maxDelta) maxDelta = d;
          V[u] = nextVu;
        }
      }
      if (iter >= 4 && maxDelta < 1e-5) break;
    }

    const voltageBoost = Math.min(2.2, 1 + (sources.length - 1) * 0.45);

    // Compute maximum physical branch current across the active circuit so parallel vs main branches
    // preserve exact Kirchhoff current ratios (e.g., I_total = 1.0, I1 = I2 = 0.5 -> 2x speed & ~4x power I²R!)
    let maxPhysCurrent = 0;
    for (const wn of wireNodes) {
      if (!wireInLoop[wn.idx] || wn.u === wn.v) continue;
      const physI = Math.abs((V[wn.u] - V[wn.v]) / 0.25);
      if (physI > maxPhysCurrent) maxPhysCurrent = physI;
    }
    for (const cn of compNodes) {
      if (!compInLoop.has(cn.comp.key) || cn.comp.kind === 'voltmeter') continue;
      const rComp = cn.comp.kind === 'switch' || cn.comp.kind === 'ammeter' ? 0.02 : 1.0;
      const physI = Math.abs((V[cn.u] - V[cn.v]) / rComp);
      if (physI > maxPhysCurrent) maxPhysCurrent = physI;
    }

    for (const wn of wireNodes) {
      if (!wireInLoop[wn.idx] || wn.u === wn.v) continue;
      const dV = V[wn.u] - V[wn.v];
      // Physical branch current I = dV / R_wire (R_wire = 0.25 -> g = 4.0) so series wires & loads share identical current!
      const physCurrent = dV / 0.25;
      const sign = dV >= 0 ? 1 : -1;
      const relI = maxPhysCurrent > 1e-5 ? Math.min(1, Math.abs(physCurrent) / maxPhysCurrent) : 1;
      const mag =
        Math.abs(physCurrent) > 1e-5
          ? Math.max(0.28, Math.min(2.0, relI * 1.38 * voltageBoost))
          : 0.28;
      wireFlowSum[wn.idx] = sign * mag;
      wireHighEnergy[wn.idx] = (V[wn.u] + V[wn.v]) / 2 >= 0.5;
    }

    for (const cn of compNodes) {
      if (!compInLoop.has(cn.comp.key)) continue;
      const dV = V[cn.u] - V[cn.v];
      const rComp = cn.comp.kind === 'switch' || cn.comp.kind === 'ammeter' ? 0.02 : 1.0;
      const physCurrent = dV / rComp;
      const relI = maxPhysCurrent > 1e-5 ? Math.min(1, Math.abs(physCurrent) / maxPhysCurrent) : 1;
      const flowMag =
        Math.abs(physCurrent) > 1e-5
          ? Math.max(0.28, Math.min(2.0, relI * 1.38 * voltageBoost))
          : 0.28;
      // Physical power P = I²R: parallel bulbs carrying I_total/2 shine equally to each other
      // and noticeably dimmer (~1/4 power) than a bulb in the main branch carrying I_total!
      const pwr =
        cn.comp.kind === 'ammeter'
          ? Math.abs(physCurrent) > 1e-4
            ? Math.max(0.45, Math.min(1.8, relI * 1.35 * voltageBoost))
            : 0
          : Math.max(0.20, Math.min(1.65, (0.12 + 0.98 * relI * relI) * voltageBoost));
      compPowerMap.set(cn.comp.key, pwr);
      compSignedFlowMap.set(cn.comp.key, (dV >= 0 ? 1 : -1) * flowMag);
    }
  }

  // Detect the Left Vertical Conductor for the automatic interactive switch!
  let autoSwitch: AutoVerticalSwitchInfo | null = null;
  if (autoSwitchGap) {
    autoSwitch = {
      x: autoSwitchGap.x,
      yCenter: autoSwitchGap.yCenter,
      yTop: autoSwitchGap.yTop,
      yBottom: autoSwitchGap.yBottom,
      wireIdx: -1,
      closed: circuitSwitchClosed,
    };
  } else if (anyClosedLoop && wires.length > 0) {
    let minCircuitX = Infinity;
    let maxCircuitX = -Infinity;
    for (let i = 0; i < wires.length; i++) {
      if (!wireInLoop[i]) continue;
      const w = wires[i];
      minCircuitX = Math.min(minCircuitX, w.x1, w.x2);
      maxCircuitX = Math.max(maxCircuitX, w.x1, w.x2);
    }
    const circuitSpanW = Math.max(100, maxCircuitX - minCircuitX);
    const sourceY = sources.length > 0 ? sources[0].cy : Infinity;

    let bestLeftVertIdx = -1;
    let bestScore = Infinity;
    for (let i = 0; i < wires.length; i++) {
      if (!wireInLoop[i]) continue;
      const w = wires[i];
      const dx = Math.abs(w.x2 - w.x1);
      const dy = Math.abs(w.y2 - w.y1);
      if (dy < 42 || dx > dy * 0.4) continue;
      const midX = (w.x1 + w.x2) / 2;
      const midY = (w.y1 + w.y2) / 2;
      if (midX > minCircuitX + circuitSpanW * 0.42) continue;
      const score = (midX - minCircuitX) * 3 + Math.abs(midY - sourceY) * 0.5;
      if (score < bestScore) {
        bestScore = score;
        bestLeftVertIdx = i;
      }
    }

    if (bestLeftVertIdx >= 0) {
      const swWire = wires[bestLeftVertIdx];
      const x = (swWire.x1 + swWire.x2) / 2;
      const yCenter = (swWire.y1 + swWire.y2) / 2;
      const halfGap = Math.min(21, Math.max(14, swWire.length * 0.22));
      autoSwitch = {
        x,
        yCenter,
        yTop: yCenter - halfGap,
        yBottom: yCenter + halfGap,
        wireIdx: bestLeftVertIdx,
        closed: circuitSwitchClosed,
      };
    }
  }

  const simulatedWires: SimulatedWireSegment[] = wires.map((w, idx) => {
    const flow = wireFlowSum[idx];
    const inClosedLoop = Boolean(wireInLoop[idx]) && Math.abs(flow) > 0.01;
    const active = circuitSwitchClosed && inClosedLoop;
    const speed = Math.min(2.2, Math.max(0.4, Math.abs(flow)));

    // Extend wire endpoints that connect to a Battery, Voltage Source, Fan, or Switch right up to the inner element
    // so electrons flow seamlessly across the component's horizontal black leads with 100% uniform spacing!
    let wx1 = w.x1;
    let wy1 = w.y1;
    let wx2 = w.x2;
    let wy2 = w.y2;
    const wn = wireNodes[idx];
    if (inClosedLoop && Math.abs(w.y2 - w.y1) <= Math.abs(w.x2 - w.x1) * 0.35) {
      for (const cn of compNodes) {
        const c = cn.comp;
        if (c.kind === 'battery') {
          const batCapLeftX = c.minX + c.w * 0.16;
          const batBodyRightX = c.maxX - c.w * 0.16;
          if (wn.u === cn.u && wx1 < batCapLeftX && wx2 < wx1) wx1 = batCapLeftX;
          else if (wn.v === cn.u && wx2 < batCapLeftX && wx1 < wx2) wx2 = batCapLeftX;
          if (wn.u === cn.v && wx1 > batBodyRightX && wx2 > wx1) wx1 = batBodyRightX;
          else if (wn.v === cn.v && wx2 > batBodyRightX && wx1 > wx2) wx2 = batBodyRightX;
        } else if (c.kind === 'voltage-source') {
          const plateGap = Math.max(10, Math.min(26, c.w * 0.11));
          const plusPlateX = c.cx - plateGap / 2;
          const minusPlateX = c.cx + plateGap / 2;
          if (wn.u === cn.u && wx1 < plusPlateX && wx2 < wx1) wx1 = plusPlateX;
          else if (wn.v === cn.u && wx2 < plusPlateX && wx1 < wx2) wx2 = plusPlateX;
          if (wn.u === cn.v && wx1 > minusPlateX && wx2 > wx1) wx1 = minusPlateX;
          else if (wn.v === cn.v && wx2 > minusPlateX && wx1 > wx2) wx2 = minusPlateX;
        } else if (c.kind === 'fan') {
          const rOuter = Math.max(20, Math.min(c.w * 0.36, c.h * 0.45));
          const fanLeftEdgeX = c.cx - rOuter;
          const fanRightEdgeX = c.cx + rOuter;
          if (wn.u === cn.u && wx1 < fanLeftEdgeX && wx2 < wx1) wx1 = fanLeftEdgeX;
          else if (wn.v === cn.u && wx2 < fanLeftEdgeX && wx1 < wx2) wx2 = fanLeftEdgeX;
          if (wn.u === cn.v && wx1 > fanRightEdgeX && wx2 > wx1) wx1 = fanRightEdgeX;
          else if (wn.v === cn.v && wx2 > fanRightEdgeX && wx1 > wx2) wx2 = fanRightEdgeX;
        } else if (c.kind === 'switch') {
          const swLeftX = c.minX + c.w * 0.26;
          const swRightX = c.minX + c.w * 0.74;
          if (wn.u === cn.u && wx1 < swLeftX && wx2 < wx1) wx1 = swLeftX;
          else if (wn.v === cn.u && wx2 < swLeftX && wx1 < wx2) wx2 = swLeftX;
          if (wn.u === cn.v && wx1 > swRightX && wx2 > wx1) wx1 = swRightX;
          else if (wn.v === cn.v && wx2 > swRightX && wx1 > wx2) wx2 = swRightX;
        } else if (c.kind === 'bulb') {
          const domeRx = Math.max(14, Math.min(c.w * 0.27, c.h * 0.34));
          const baseRx = Math.max(8, domeRx * 0.52);
          const sideTermX = c.cx - baseRx * 0.96;
          const botRightX = c.cx + baseRx * 0.42;
          if (
            (wn.u === cn.u || wn.v === cn.u) &&
            Math.max(wx1, wx2) <= c.cx &&
            Math.abs(wy1 - c.leftTerm.y) <= 22 &&
            Math.abs(wy2 - c.leftTerm.y) <= 22
          ) {
            wy1 = c.leftTerm.y;
            wy2 = c.leftTerm.y;
            if (wn.u === cn.u && wx1 < sideTermX && wx2 < wx1) wx1 = sideTermX;
            else if (wn.v === cn.u && wx2 < sideTermX && wx1 < wx2) wx2 = sideTermX;
          }
          if (
            (wn.u === cn.v || wn.v === cn.v) &&
            Math.min(wx1, wx2) >= c.cx &&
            Math.abs(wy1 - c.rightTerm.y) <= 22 &&
            Math.abs(wy2 - c.rightTerm.y) <= 22
          ) {
            wy1 = c.rightTerm.y;
            wy2 = c.rightTerm.y;
            if (wn.u === cn.v && wx1 > botRightX && wx2 > wx1) wx1 = botRightX;
            else if (wn.v === cn.v && wx2 > botRightX && wx1 > wx2) wx2 = botRightX;
          }
        } else if (c.kind === 'resistor') {
          if (
            (wn.u === cn.u || wn.v === cn.u) &&
            Math.max(wx1, wx2) <= c.cx &&
            Math.abs(wy1 - c.cy) <= 22 &&
            Math.abs(wy2 - c.cy) <= 22
          ) {
            wy1 = c.cy;
            wy2 = c.cy;
            if (wn.u === cn.u && wx2 < wx1) wx1 = c.minX;
            else if (wn.v === cn.u && wx1 < wx2) wx2 = c.minX;
          }
          if (
            (wn.u === cn.v || wn.v === cn.v) &&
            Math.min(wx1, wx2) >= c.cx &&
            Math.abs(wy1 - c.cy) <= 22 &&
            Math.abs(wy2 - c.cy) <= 22
          ) {
            wy1 = c.cy;
            wy2 = c.cy;
            if (wn.u === cn.v && wx2 > wx1) wx1 = c.maxX;
            else if (wn.v === cn.v && wx1 > wx2) wx2 = c.maxX;
          }
        }
      }
    }
    const adjLen = Math.hypot(wx2 - wx1, wy2 - wy1);

    if (flow >= 0) {
      return {
        x1: wx1,
        y1: wy1,
        x2: wx2,
        y2: wy2,
        length: adjLen,
        inClosedLoop,
        active,
        currentSpeed: active ? speed : 0,
        highEnergy: wireHighEnergy[idx],
      };
    } else {
      return {
        x1: wx2,
        y1: wy2,
        x2: wx1,
        y2: wy1,
        length: adjLen,
        inClosedLoop,
        active,
        currentSpeed: active ? speed : 0,
        highEnergy: wireHighEnergy[idx],
      };
    }
  });

  // Also add the built-in horizontal lead wires of active Fan, Voltage-Source, Resistor, Battery, and Switch components
  // so electrons flow all the way across Resistors, next to the Fan circle, and next to the Voltage Source plates with zero gaps!
  if (anyClosedLoop) {
    // First ensure any horizontal wire segment on the left or right of an active bulb aligns strictly to leftTerm.y / rightTerm.y
    // BEFORE adding component lead segments and merging contiguous horizontal segments!
    const activeBulbs = comps.filter((c) => c.kind === 'bulb' && compInLoop.has(c.key));
    if (activeBulbs.length > 0) {
      for (const sw of simulatedWires) {
        if (!sw.inClosedLoop || sw.pathPoints) continue;
        const dx = sw.x2 - sw.x1;
        const dy = sw.y2 - sw.y1;
        if (Math.abs(dy) > Math.abs(dx) * 0.35 || Math.abs(dx) < 4) continue;
        const avgY = (sw.y1 + sw.y2) / 2;
        const minX = Math.min(sw.x1, sw.x2);
        const maxX = Math.max(sw.x1, sw.x2);
        // Snap ONLY to the bulb whose left/right terminal this horizontal wire actually touches
        // (prevents a 2nd bulb in series on the same row from hijacking the 1st bulb's wire Y!).
        let bestBulb: (typeof activeBulbs)[number] | null = null;
        let bestSide: 'L' | 'R' | null = null;
        let bestDist = Infinity;
        for (const b of activeBulbs) {
          if (
            maxX <= b.cx + 6 &&
            maxX >= b.minX - 28 &&
            Math.abs(avgY - b.leftTerm.y) <= 22
          ) {
            const d = Math.hypot(maxX - b.leftTerm.x, avgY - b.leftTerm.y);
            if (d < bestDist) {
              bestDist = d;
              bestBulb = b;
              bestSide = 'L';
            }
          }
          if (
            minX >= b.cx - 6 &&
            minX <= b.maxX + 28 &&
            Math.abs(avgY - b.rightTerm.y) <= 22
          ) {
            const d = Math.hypot(minX - b.rightTerm.x, avgY - b.rightTerm.y);
            if (d < bestDist) {
              bestDist = d;
              bestBulb = b;
              bestSide = 'R';
            }
          }
        }
        if (bestBulb && bestSide) {
          const domeRx = Math.max(14, Math.min(bestBulb.w * 0.27, bestBulb.h * 0.34));
          const baseRx = Math.max(8, domeRx * 0.52);
          const sideTermX = bestBulb.cx - baseRx * 0.96;
          const botTargetX = bestBulb.cx + baseRx * 0.42;
          if (bestSide === 'L') {
            sw.y1 = bestBulb.leftTerm.y;
            sw.y2 = bestBulb.leftTerm.y;
            if (sw.x1 > sideTermX && sw.x2 < sw.x1) sw.x1 = sideTermX;
            if (sw.x2 > sideTermX && sw.x1 < sw.x2) sw.x2 = sideTermX;
            sw.length = Math.max(1, Math.hypot(sw.x2 - sw.x1, sw.y2 - sw.y1));
          } else {
            sw.y1 = bestBulb.rightTerm.y;
            sw.y2 = bestBulb.rightTerm.y;
            if (sw.x1 < botTargetX && sw.x2 > sw.x1) sw.x1 = botTargetX;
            if (sw.x2 < botTargetX && sw.x1 > sw.x2) sw.x2 = botTargetX;
            sw.length = Math.max(1, Math.hypot(sw.x2 - sw.x1, sw.y2 - sw.y1));
          }
        }
      }
    }

    const addComponentLeadSegment = (
      lx1: number,
      ly1: number,
      lx2: number,
      ly2: number,
      signedFlow: number
    ) => {
      const len = Math.hypot(lx2 - lx1, ly2 - ly1);
      if (len < 8) return;
      const midX = (lx1 + lx2) / 2;
      const midY = (ly1 + ly2) / 2;
      // Avoid duplicating if a wire segment already covers this exact midpoint
      const alreadyCovered = simulatedWires.some(
        (sw) =>
          sw.inClosedLoop &&
          pointToSegmentDist(midX, midY, sw.x1, sw.y1, sw.x2, sw.y2) <= 8
      );
      if (alreadyCovered) return;
      const active = circuitSwitchClosed;
      const speed = Math.min(2.2, Math.max(0.4, Math.abs(signedFlow)));
      if (signedFlow >= 0) {
        simulatedWires.push({
          x1: lx1,
          y1: ly1,
          x2: lx2,
          y2: ly2,
          length: len,
          inClosedLoop: true,
          active,
          currentSpeed: active ? speed : 0,
          highEnergy: true,
        });
      } else {
        simulatedWires.push({
          x1: lx2,
          y1: ly2,
          x2: lx1,
          y2: ly1,
          length: len,
          inClosedLoop: true,
          active,
          currentSpeed: active ? speed : 0,
          highEnergy: true,
        });
      }
    };

      const activeLoopSpeeds = simulatedWires
        .filter((sw) => sw.inClosedLoop && sw.currentSpeed > 0.01)
        .map((sw) => sw.currentSpeed);
      const defaultLoopSpeed =
        activeLoopSpeeds.length > 0
          ? activeLoopSpeeds.reduce((a, b) => a + b, 0) / activeLoopSpeeds.length
          : 0.95;

      for (const cn of compNodes) {
      const c = cn.comp;
      if (c.kind === 'resistor' && compInLoop.has(c.key)) {
        const flow = compSignedFlowMap.get(c.key) ?? defaultLoopSpeed;
        const resStroke = strokes.find(
          (s) => c.strokeIds.includes(s.id) && s.shapeType === 'resistor'
        );
        let zigPts: { x: number; y: number }[];
        if (resStroke && resStroke.points.length >= 4) {
          zigPts = computeResistorOrSpringPoints('resistor', resStroke.points).map((p) => ({
            x: p.x,
            y: p.y,
          }));
        } else {
          const uStart = 0.12;
          const uEnd = 0.88;
          const numPeaks = 10;
          zigPts = [
            { x: c.minX, y: c.cy },
            { x: c.minX + uStart * c.w, y: c.cy },
          ];
          for (let k = 0; k < numPeaks; k++) {
            const u = uStart + ((k + 0.5) / numPeaks) * (uEnd - uStart);
            const vy = k % 2 === 0 ? c.minY + 0.04 * c.h : c.minY + 0.96 * c.h;
            zigPts.push({ x: c.minX + u * c.w, y: vy });
          }
          zigPts.push({ x: c.minX + uEnd * c.w, y: c.cy });
          zigPts.push({ x: c.maxX, y: c.cy });
        }
        if (zigPts.length >= 4) {
          if (zigPts[0].x > zigPts[zigPts.length - 1].x) {
            zigPts.reverse();
          }
          zigPts[0].y = c.cy;
          zigPts[1].y = c.cy;
          zigPts[zigPts.length - 2].y = c.cy;
          zigPts[zigPts.length - 1].y = c.cy;
        }
        const orderedZigPts = flow >= 0 ? zigPts : [...zigPts].reverse();
        let totalZigLen = 0;
        for (let k = 0; k < orderedZigPts.length - 1; k++) {
          totalZigLen += Math.hypot(
            orderedZigPts[k + 1].x - orderedZigPts[k].x,
            orderedZigPts[k + 1].y - orderedZigPts[k].y
          );
        }
        const active = circuitSwitchClosed;
        const speed = Math.min(2.2, Math.max(0.4, Math.abs(flow)));
        simulatedWires.push({
          x1: orderedZigPts[0].x,
          y1: orderedZigPts[0].y,
          x2: orderedZigPts[orderedZigPts.length - 1].x,
          y2: orderedZigPts[orderedZigPts.length - 1].y,
          length: Math.max(12, totalZigLen),
          inClosedLoop: true,
          active,
          currentSpeed: active ? speed : 0,
          highEnergy: true,
          pathPoints: orderedZigPts,
        });
      } else if (c.kind === 'fan' && compInLoop.has(c.key)) {
        const rOuter = Math.max(20, Math.min(c.w * 0.36, c.h * 0.45));
        const flow = compSignedFlowMap.get(c.key) ?? defaultLoopSpeed;
        addComponentLeadSegment(c.minX, c.cy, c.cx - rOuter, c.cy, flow);
        addComponentLeadSegment(c.cx + rOuter, c.cy, c.maxX, c.cy, flow);
      } else if (c.kind === 'voltage-source') {
        const plateGap = Math.max(10, Math.min(26, c.w * 0.11));
        // Conventional current leaves (+) on the left (cx - plateGap/2 -> minX) and enters (-) on the right (maxX -> cx + plateGap/2)
        addComponentLeadSegment(c.cx - plateGap / 2, c.cy, c.minX, c.cy, defaultLoopSpeed);
        addComponentLeadSegment(c.maxX, c.cy, c.cx + plateGap / 2, c.cy, defaultLoopSpeed);
      } else if (c.kind === 'battery') {
        const batCapLeftX = c.minX + c.w * 0.16;
        const batBodyRightX = c.maxX - c.w * 0.16;
        addComponentLeadSegment(batCapLeftX, c.cy, c.minX, c.cy, defaultLoopSpeed);
        addComponentLeadSegment(c.maxX, c.cy, batBodyRightX, c.cy, defaultLoopSpeed);
      } else if (c.kind === 'switch' && compInLoop.has(c.key)) {
        const wireY = c.minY + c.h * 0.68;
        const flow = compSignedFlowMap.get(c.key) ?? defaultLoopSpeed;
        addComponentLeadSegment(c.minX, wireY, c.minX + c.w * 0.26, wireY, flow);
        addComponentLeadSegment(c.minX + c.w * 0.74, wireY, c.maxX, wireY, flow);
      } else if (c.kind === 'bulb' && compInLoop.has(c.key)) {
        const flow = compSignedFlowMap.get(c.key) ?? defaultLoopSpeed;
        const domeRx = Math.max(14, Math.min(c.w * 0.27, c.h * 0.34));
        const domeRy = Math.max(14, c.h * 0.33);
        const domeCy = c.minY + domeRy + c.h * 0.02;
        const baseRx = Math.max(8, domeRx * 0.52);
        const sideTermX = c.cx - baseRx * 0.96;
        const botTargetX = c.cx + baseRx * 0.42;
        const filY = domeCy - domeRy * 0.02;
        const coilHalfW = Math.max(7, domeRx * 0.34);
        const filLeftX = c.cx - coilHalfW;
        const filRightX = c.cx + coilHalfW;

        // External horizontal leads (merge seamlessly with left & right stepped horizontal circuit wires)
        addComponentLeadSegment(c.minX, c.leftTerm.y, sideTermX, c.leftTerm.y, flow);
        addComponentLeadSegment(botTargetX, c.rightTerm.y, c.maxX, c.rightTerm.y, flow);

        // Internal path through the 2 terminals & filament (up left lead -> across filament -> down right lead)
        const rawBulbPath = [
          { x: sideTermX, y: c.leftTerm.y },
          { x: filLeftX, y: filY },
          { x: filRightX, y: filY },
          { x: botTargetX, y: c.rightTerm.y },
        ];
        const orderedPath = flow >= 0 ? rawBulbPath : [...rawBulbPath].reverse();
        let totalInnerLen = 0;
        for (let k = 0; k < orderedPath.length - 1; k++) {
          totalInnerLen += Math.hypot(
            orderedPath[k + 1].x - orderedPath[k].x,
            orderedPath[k + 1].y - orderedPath[k].y
          );
        }
        const active = circuitSwitchClosed;
        const speed = Math.min(2.2, Math.max(0.4, Math.abs(flow)));
        simulatedWires.push({
          x1: orderedPath[0].x,
          y1: orderedPath[0].y,
          x2: orderedPath[orderedPath.length - 1].x,
          y2: orderedPath[orderedPath.length - 1].y,
          length: totalInnerLen,
          inClosedLoop: true,
          active,
          currentSpeed: active ? speed : 0,
          highEnergy: true,
          pathPoints: orderedPath,
        });
      }
    }

    if (autoSwitchGap && circuitSwitchClosed) {
      const topFlow = wireFlowSum[autoSwitchGap.topWireIdx];
      const botFlow = wireFlowSum[autoSwitchGap.botWireIdx];
      const effFlow = Math.abs(topFlow) > 0.01 ? topFlow : botFlow;
      const bladeSpeed = Math.min(2.2, Math.max(0.4, Math.abs(effFlow) || 1.0));
      const dVBlade = V[autoSwitchGap.uTop] - V[autoSwitchGap.vBot];
      const fromTopToBot = dVBlade >= 0;
      simulatedWires.push({
        x1: autoSwitchGap.x,
        y1: fromTopToBot ? autoSwitchGap.yTop : autoSwitchGap.yBottom,
        x2: autoSwitchGap.x,
        y2: fromTopToBot ? autoSwitchGap.yBottom : autoSwitchGap.yTop,
        length: Math.abs(autoSwitchGap.yBottom - autoSwitchGap.yTop),
        inClosedLoop: true,
        active: true,
        currentSpeed: bladeSpeed,
        highEnergy: (V[autoSwitchGap.uTop] + V[autoSwitchGap.vBot]) / 2 >= 0.5,
      });
    }

    // Merge contiguous collinear horizontal segments that touch/overlap along the same row and flow in the same direction
    // so electrons march at a 100% uniform 32px spacing across wires, fan leads, and source leads!
    const activeResistors = comps.filter((c) => c.kind === 'resistor' && compInLoop.has(c.key));
    let mergedAny = true;
    while (mergedAny) {
      mergedAny = false;
      for (let i = 0; i < simulatedWires.length; i++) {
        const a = simulatedWires[i];
        if (!a.inClosedLoop || a.pathPoints) continue;
        const dax = a.x2 - a.x1;
        const day = a.y2 - a.y1;
        if (Math.abs(day) > Math.abs(dax) * 0.2 || Math.abs(dax) < 4) continue;
        const dirA = dax >= 0 ? 1 : -1;
        const yA = (a.y1 + a.y2) / 2;
        const minAx = Math.min(a.x1, a.x2);
        const maxAx = Math.max(a.x1, a.x2);

        for (let j = i + 1; j < simulatedWires.length; j++) {
          const b = simulatedWires[j];
          if (!b.inClosedLoop || b.pathPoints) continue;
          const dbx = b.x2 - b.x1;
          const dby = b.y2 - b.y1;
          if (Math.abs(dby) > Math.abs(dbx) * 0.2 || Math.abs(dbx) < 4) continue;
          const dirB = dbx >= 0 ? 1 : -1;
          if (dirA !== dirB) continue;
          const yB = (b.y1 + b.y2) / 2;
          if (Math.abs(yA - yB) > 8) continue;
          if (Math.abs(a.currentSpeed - b.currentSpeed) > 0.20) continue;

          const minBx = Math.min(b.x1, b.x2);
          const maxBx = Math.max(b.x1, b.x2);
          const crossesBulb = activeBulbs.some(
            (bulb) =>
              Math.min(minAx, minBx) < bulb.cx - 4 &&
              Math.max(maxAx, maxBx) > bulb.cx + 4 &&
              (Math.abs(yA - bulb.leftTerm.y) <= 26 || Math.abs(yA - bulb.rightTerm.y) <= 26)
          );
          if (crossesBulb) continue;
          const crossesResistor = activeResistors.some(
            (res) =>
              Math.min(minAx, minBx) < res.cx - 4 &&
              Math.max(maxAx, maxBx) > res.cx + 4 &&
              Math.abs(yA - res.cy) <= 24
          );
          if (crossesResistor) continue;
          const crossesMeter = comps.some(
            (mc) =>
              (mc.kind === 'ammeter' || mc.kind === 'voltmeter') &&
              mc.orientation !== 'v' &&
              Math.min(minAx, minBx) < mc.cx - 4 &&
              Math.max(maxAx, maxBx) > mc.cx + 4 &&
              Math.abs(yA - mc.cy) <= (mc.circleR ?? 24)
          );
          if (crossesMeter) continue;
          const gap = Math.max(minAx, minBx) - Math.min(maxAx, maxBx);
          if (gap <= 14) {
            const newMinX = Math.min(minAx, minBx);
            const newMaxX = Math.max(maxAx, maxBx);
            const newY = (yA + yB) / 2;
            const newLen = newMaxX - newMinX;
            const avgSpeed = (a.currentSpeed * a.length + b.currentSpeed * b.length) / Math.max(1, a.length + b.length);
            simulatedWires[i] = {
              x1: dirA > 0 ? newMinX : newMaxX,
              y1: newY,
              x2: dirA > 0 ? newMaxX : newMinX,
              y2: newY,
              length: newLen,
              inClosedLoop: true,
              active: a.active || b.active,
              currentSpeed: avgSpeed,
              highEnergy: a.highEnergy || b.highEnergy,
            };
            simulatedWires.splice(j, 1);
            mergedAny = true;
            break;
          }
        }
        if (mergedAny) break;
      }
    }
  }

  // Assign distinct branch color groups when parallel current splitting exists (Kirchhoff I1 + I2 = I_total):
  // - branchColorGroup = 0  -> simple series circuit (single uniform color)
  // - branchColorGroup = -1 -> main combined branch (I_total: alternating colors of parallel branches)
  // - branchColorGroup = 1..3 -> distinct parallel sub-branches ordered top-to-bottom (I1 = cyan, I2 = emerald, I3 = violet)
  let parallelBranchCount = 0;
  const activeClosedWires = simulatedWires.filter((w) => w.inClosedLoop && w.active && w.currentSpeed > 0.01);
  if (activeClosedWires.length > 0) {
    const maxWireSpeed = Math.max(...activeClosedWires.map((w) => w.currentSpeed));
    const hasParallelSplit = activeClosedWires.some((w) => w.currentSpeed < maxWireSpeed * 0.82);

    if (hasParallelSplit) {
      const mainSegs: SimulatedWireSegment[] = [];
      const subSegs: SimulatedWireSegment[] = [];
      for (const w of activeClosedWires) {
        if (w.currentSpeed >= maxWireSpeed * 0.82) {
          w.branchColorGroup = -1;
          mainSegs.push(w);
        } else {
          subSegs.push(w);
        }
      }

      const getEndpoints = (w: SimulatedWireSegment) => {
        if (w.pathPoints && w.pathPoints.length >= 2) {
          return [w.pathPoints[0], w.pathPoints[w.pathPoints.length - 1]];
        }
        return [
          { x: w.x1, y: w.y1 },
          { x: w.x2, y: w.y2 },
        ];
      };

      const isJunctionBoundary = (pt: { x: number; y: number }): boolean => {
        // 1. Touches any main-branch segment (I_total)
        for (const ms of mainSegs) {
          if (pointToSegmentDist(pt.x, pt.y, ms.x1, ms.y1, ms.x2, ms.y2) <= 22) {
            return true;
          }
        }
        // 2. Touches the automatic vertical switch terminals (where main wire splits into parallel branches)
        if (
          autoSwitch &&
          Math.abs(pt.x - autoSwitch.x) <= 22 &&
          (Math.abs(pt.y - autoSwitch.yTop) <= 26 || Math.abs(pt.y - autoSwitch.yBottom) <= 26)
        ) {
          return true;
        }
        // 3. Any T-junction / split node where >= 3 active wire segments meet (works for 2, 3, or more parallel branches!)
        let incidentCount = 0;
        for (const w of activeClosedWires) {
          const wPts = getEndpoints(w);
          const touchesEnd = wPts.some((wp) => distance(pt, wp) <= 18);
          if (touchesEnd) {
            incidentCount++;
          } else if (pointToSegmentDist(pt.x, pt.y, w.x1, w.y1, w.x2, w.y2) <= 14) {
            // T-junction landing in the middle of a continuous wire counts as 2 incident branches
            incidentCount += 2;
          }
          if (incidentCount >= 3) return true;
        }
        return false;
      };

      // Group sub-branch segments into connected components that do NOT cross through junction/split nodes
      const visited = new Array<boolean>(subSegs.length).fill(false);
      const components: { segs: SimulatedWireSegment[]; avgY: number; totalLen: number }[] = [];

      for (let i = 0; i < subSegs.length; i++) {
        if (visited[i]) continue;
        visited[i] = true;
        const queue = [i];
        const compSegs: SimulatedWireSegment[] = [];

        while (queue.length > 0) {
          const curIdx = queue.shift()!;
          const cur = subSegs[curIdx];
          compSegs.push(cur);
          const curPts = getEndpoints(cur);

          for (let j = 0; j < subSegs.length; j++) {
            if (visited[j]) continue;
            const cand = subSegs[j];
            const candPts = getEndpoints(cand);

            let connected = false;
            for (const p1 of curPts) {
              if (isJunctionBoundary(p1)) continue;
              for (const p2 of candPts) {
                if (isJunctionBoundary(p2)) continue;
                if (distance(p1, p2) <= 28) {
                  connected = true;
                  break;
                }
              }
              if (connected) break;
            }
            // Also bridge across a bulb/resistor/load sitting inside the same parallel branch
            if (!connected) {
              for (const c of comps) {
                if (c.kind === 'battery' || c.kind === 'voltage-source' || c.kind === 'voltmeter') continue;
                const curTouchesComp = curPts.some(
                  (p) => distance(p, c.leftTerm) <= 26 || distance(p, c.rightTerm) <= 26
                );
                const candTouchesComp = candPts.some(
                  (p) => distance(p, c.leftTerm) <= 26 || distance(p, c.rightTerm) <= 26
                );
                if (curTouchesComp && candTouchesComp) {
                  connected = true;
                  break;
                }
              }
            }

            if (connected) {
              visited[j] = true;
              queue.push(j);
            }
          }
        }

        const avgY =
          compSegs.reduce((acc, s) => acc + (s.y1 + s.y2) / 2, 0) / Math.max(1, compSegs.length);
        const totalLen = compSegs.reduce((acc, s) => acc + s.length, 0);
        components.push({ segs: compSegs, avgY, totalLen });
      }

      // Absorb tiny orphan/internal sub-segments (e.g. bulb filament bridge < 55px) into the nearest real branch
      // so a 2-branch parallel circuit NEVER falsely counts a 3rd ghost branch!
      const majorComponents = components.filter((c) => c.totalLen >= 55);
      const minorComponents = components.filter((c) => c.totalLen < 55);
      const finalComponents = majorComponents.length >= 2 ? majorComponents : components;
      if (majorComponents.length >= 2 && minorComponents.length > 0) {
        for (const mc of minorComponents) {
          let best = finalComponents[0];
          let bestDy = Math.abs(mc.avgY - best.avgY);
          for (const fc of finalComponents) {
            const dy = Math.abs(mc.avgY - fc.avgY);
            if (dy < bestDy) {
              bestDy = dy;
              best = fc;
            }
          }
          best.segs.push(...mc.segs);
        }
      }

      finalComponents.sort((a, b) => a.avgY - b.avgY);
      parallelBranchCount = Math.min(3, Math.max(2, finalComponents.length));
      finalComponents.forEach((comp, idx) => {
        const groupNum = (idx % parallelBranchCount) + 1;
        for (const s of comp.segs) {
          s.branchColorGroup = groupNum;
        }
      });
    } else {
      for (const w of activeClosedWires) {
        w.branchColorGroup = 0;
      }
    }
  }

  // Solve general nodal potentials (including open-circuit islands connected to Source + or -)
  // so Voltmeters accurately detect voltage across a source or open switch even when zero current flows!
  const voltmeterReadingMap = new Map<string, number>();
  if (hasSource && comps.some((c) => c.kind === 'voltmeter')) {
    const primarySourceNode = compNodes.find(
      (cn) => cn.comp.kind === 'battery' || cn.comp.kind === 'voltage-source'
    )!;
    const passAdj: { to: number; g: number }[][] = Array.from(
      { length: nodeCenters.length },
      () => []
    );
    for (const wn of wireNodes) {
      if (wn.u === wn.v) continue;
      if (!circuitSwitchClosed && autoSwitch && wn.idx === autoSwitch.wireIdx) continue;
      passAdj[wn.u].push({ to: wn.v, g: 40.0 });
      passAdj[wn.v].push({ to: wn.u, g: 40.0 });
    }
    if (autoSwitchGap && circuitSwitchClosed) {
      passAdj[autoSwitchGap.uTop].push({ to: autoSwitchGap.vBot, g: 100.0 });
      passAdj[autoSwitchGap.vBot].push({ to: autoSwitchGap.uTop, g: 100.0 });
    }
    for (const cn of compNodes) {
      const k = cn.comp.kind;
      if (k === 'voltmeter' || k === 'battery' || k === 'voltage-source') continue;
      if (k === 'switch' && (!circuitSwitchClosed || cn.comp.switchClosed === false)) continue;
      const g = k === 'switch' || k === 'ammeter' ? 100.0 : 1.0;
      passAdj[cn.u].push({ to: cn.v, g });
      passAdj[cn.v].push({ to: cn.u, g });
    }
    if (sources.length > 1) {
      for (let i = 1; i < compNodes.length; i++) {
        const cn = compNodes[i];
        if (cn.comp.kind === 'battery' || cn.comp.kind === 'voltage-source') {
          passAdj[cn.u].push({ to: cn.v, g: 50.0 });
          passAdj[cn.v].push({ to: cn.u, g: 50.0 });
        }
      }
    }

    const bfsReach = (start: number): Uint8Array => {
      const seen = new Uint8Array(nodeCenters.length);
      const q: number[] = [start];
      seen[start] = 1;
      for (let qi = 0; qi < q.length; qi++) {
        const cur = q[qi];
        for (const e of passAdj[cur]) {
          if (!seen[e.to]) {
            seen[e.to] = 1;
            q.push(e.to);
          }
        }
      }
      return seen;
    };

    const reachPlus = bfsReach(primarySourceNode.u);
    const reachMinus = bfsReach(primarySourceNode.v);
    const Vgen = new Float64Array(nodeCenters.length).fill(NaN);
    const fixedGen = new Uint8Array(nodeCenters.length);

    for (let i = 0; i < nodeCenters.length; i++) {
      if (reachPlus[i] && !reachMinus[i]) {
        Vgen[i] = 1.0;
        fixedGen[i] = 1;
      } else if (reachMinus[i] && !reachPlus[i]) {
        Vgen[i] = 0.0;
        fixedGen[i] = 1;
      } else if (reachPlus[i] && reachMinus[i]) {
        Vgen[i] = 0.5;
      }
    }
    Vgen[primarySourceNode.u] = 1.0;
    fixedGen[primarySourceNode.u] = 1;
    Vgen[primarySourceNode.v] = 0.0;
    fixedGen[primarySourceNode.v] = 1;

    for (let iter = 0; iter < 200; iter++) {
      let maxDelta = 0;
      for (let u = 0; u < nodeCenters.length; u++) {
        if (fixedGen[u] || !Number.isFinite(Vgen[u])) continue;
        let sumGV = 0;
        let sumG = 0;
        for (const e of passAdj[u]) {
          if (!Number.isFinite(Vgen[e.to])) continue;
          sumGV += e.g * Vgen[e.to];
          sumG += e.g;
        }
        if (sumG > 0) {
          const nextVu = sumGV / sumG;
          const d = Math.abs(nextVu - Vgen[u]);
          if (d > maxDelta) maxDelta = d;
          Vgen[u] = nextVu;
        }
      }
      if (iter >= 4 && maxDelta < 1e-5) break;
    }

    const vBoost = Math.min(2.2, 1 + (sources.length - 1) * 0.45);
    for (const cn of compNodes) {
      if (cn.comp.kind !== 'voltmeter') continue;
      const vu = Vgen[cn.u];
      const vv = Vgen[cn.v];
      const diff = Number.isFinite(vu) && Number.isFinite(vv) ? Math.abs(vu - vv) : 0;
      if (diff > 0.025) {
        voltmeterReadingMap.set(
          cn.comp.key,
          Math.max(0.55, Math.min(1.8, diff * 1.15 * vBoost))
        );
      }
    }
  }

  const simulatedComps: SimulatedComponentState[] = comps.map((c) => {
    if (c.kind === 'battery' || c.kind === 'voltage-source') {
      return {
        comp: c,
        active: circuitSwitchClosed && anyClosedLoop,
        powerFactor: circuitSwitchClosed && anyClosedLoop ? 1 : 0,
      };
    }
    if (c.kind === 'switch') {
      return {
        comp: c,
        active: Boolean(circuitSwitchClosed && c.switchClosed && anyClosedLoop),
        powerFactor: circuitSwitchClosed && c.switchClosed && anyClosedLoop ? 1 : 0,
      };
    }
    if (c.kind === 'voltmeter') {
      const vmPwr = voltmeterReadingMap.get(c.key) || 0;
      return {
        comp: c,
        active: vmPwr > 0.01,
        powerFactor: vmPwr,
      };
    }
    const pwr = circuitSwitchClosed ? compPowerMap.get(c.key) || 0 : 0;
    return {
      comp: c,
      active: pwr > 0.01,
      powerFactor: pwr,
    };
  });

  return {
    hasSource,
    isCircuitClosed: circuitSwitchClosed && anyClosedLoop,
    sourceCount: sources.length,
    wireSegments:
      hasSource && anyClosedLoop ? simulatedWires.filter((w) => w.inClosedLoop) : [],
    components: simulatedComps,
    autoSwitch,
    parallelBranchCount,
  };
}


