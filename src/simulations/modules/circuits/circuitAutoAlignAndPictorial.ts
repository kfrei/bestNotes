import type { BezierPoint, ShapePresetType, StrokeObject } from '../../../types/note';
import { distance, rdpSimplify } from '../../../utils/geometry/coreStrokePrimitives';
import {
  computeResistorOrSpringPoints,
  createPhysicsStencilStrokes,
  makePolygonBezier,
} from '../../../utils/geometry/physicsStencilsAndShapeRecognition';
import {
  getCubicSegmentControlPoints,
  isQuadraticSegmentCollinear,
} from '../../../utils/geometry/bezierNodesAndCircleErase';
import {
  classifyCircuitStrokeKind,
  getCircuitComponentsWithTerminals,
  isVerticalCircuitComponent,
  pointToSegmentDist,
  repairCircuitMeterStrokes,
  splitWiresUnderCircuitComponent,
  type CircuitComponentInfo,
  type CircuitComponentKind,
} from './circuitSymbolClassifierAndTerminals';
import { getStrokeBBoxHelper, recognizeHandDrawnCircuitSymbols } from './circuitHandDrawnRecognizer';

export function autoAlignAndConnectCircuit(
  strokes: StrokeObject[],
  options?: { recognizeHandDrawn?: boolean }
): StrokeObject[] {
  let currentStrokes = strokes.map((s) => ({
    ...s,
    points: s.points.map((p) => ({ ...p })),
  }));

  // 0a. Only run hand-drawn symbol guessing when explicitly requested by Simulation -> Circuits!
  if (options?.recognizeHandDrawn === true) {
    const handRec = recognizeHandDrawnCircuitSymbols(currentStrokes, [], {
      requireCircuitContext: false,
      explicitCircuitIntent: true,
      convertFreehandWires: true,
    });
    if (handRec.changed) {
      currentStrokes = handRec.strokes;
    }
  }

  // 0. Strip any legacy M-shaped bulb filament strokes ('-bulb-fil' or 5-point bulb filament),
  //    upgrade legacy 4-point diamond fans, and auto-repair any oversized fan/resistor from older conversions!
  currentStrokes = currentStrokes.filter(
    (s) => !(s.id.includes('-bulb-fil') || (s.shapeType === 'bulb' && s.points.length === 5))
  );
  const preComps = getCircuitComponentsWithTerminals(currentStrokes);
  if (preComps.length === 0) return currentStrokes;

  let repairedOversizedComp = false;
  for (const comp of preComps) {
    if (comp.kind === 'fan') {
      const compStrokes = currentStrokes.filter((s) => comp.strokeIds.includes(s.id));
      const hasFanBody = compStrokes.some(
        (s) => s.points.length > 2 || s.shapeType === 'fan-blade' || s.shapeType === 'fan-hub'
      );
      // Never spawn a mini-fan from an orphaned 2-point wire lead (`fan-wl` / `fan-wr`)!
      if (!hasFanBody) {
        const leadSet = new Set(comp.strokeIds);
        currentStrokes = currentStrokes.map((s) =>
          leadSet.has(s.id) ? { ...s, shapeType: 'line' } : s
        );
        continue;
      }
      const hasModernBlades = compStrokes.some((s) => s.shapeType === 'fan-blade');
      const isOversizedFan = comp.w > 135 || comp.h > 110;
      if (!hasModernBlades || isOversizedFan) {
        if (isOversizedFan) repairedOversizedComp = true;
        const fw = isOversizedFan ? 96 : Math.max(88, Math.min(125, comp.w));
        const fh = isOversizedFan ? 72 : Math.max(68, Math.min(96, Math.round(fw * 0.75)));
        const fx = comp.cx - fw / 2;
        const fy = comp.cy - fh / 2;
        const box = {
          cx: comp.cx,
          termY: comp.cy,
          pictorialW: fw,
          pictorialH: fh,
          schematicW: Math.max(76, Math.min(100, Math.round(fw * 0.88))),
          schematicH: 36,
        };
        const upgradedFan = createPhysicsStencilStrokes(
          'fan',
          fx,
          fy,
          fw,
          fh,
          comp.color,
          comp.layerId
        ).map((s) => ({ ...s, circuitBox: box }));
        const removeSet = new Set(comp.strokeIds);
        const next: StrokeObject[] = [];
        let inserted = false;
        for (const s of currentStrokes) {
          if (removeSet.has(s.id)) {
            if (!inserted) {
              next.push(...upgradedFan);
              inserted = true;
            }
            continue;
          }
          next.push(s);
        }
        currentStrokes = next;
      }
    } else if (comp.kind === 'resistor' && (comp.w > 135 || comp.h > 80)) {
      repairedOversizedComp = true;
      const origStroke = currentStrokes.find((s) => comp.strokeIds.includes(s.id));
      const isFromFan = origStroke?.originalCircuitType === 'fan';
      const rw = isFromFan ? 84 : 74;
      const rh = 36;
      const rx = comp.cx - rw / 2;
      const ry = comp.cy - rh / 2;
      const box = {
        cx: comp.cx,
        termY: comp.cy,
        pictorialW: isFromFan ? 96 : 68,
        pictorialH: isFromFan ? 72 : 88,
        schematicW: rw,
        schematicH: rh,
      };
      const fixedRes: StrokeObject = {
        id: `st-${Date.now()}-res-${Math.random().toString(36).slice(2, 6)}`,
        tool: 'pen',
        color: comp.color,
        width: 2.0,
        opacity: 1,
        points: makePolygonBezier([
          { x: rx, y: ry },
          { x: rx + rw, y: ry },
          { x: rx + rw, y: ry + rh },
          { x: rx, y: ry + rh },
        ]),
        layerId: comp.layerId,
        isShape: true,
        shapeType: 'resistor',
        originalCircuitType: origStroke?.originalCircuitType ?? 'fan',
        circuitBox: box,
      };
      const removeSet = new Set(comp.strokeIds);
      const next: StrokeObject[] = [];
      let inserted = false;
      for (const s of currentStrokes) {
        if (removeSet.has(s.id)) {
          if (!inserted) {
            next.push(fixedRes);
            inserted = true;
          }
          continue;
        }
        next.push(s);
      }
      currentStrokes = next;
    } else if (comp.kind === 'bulb') {
      const hasModernBulb = currentStrokes.some(
        (s) => comp.strokeIds.includes(s.id) && s.id.includes('-bulb-coil')
      );
      if (!hasModernBulb) {
        const bw = comp.w < 84 ? Math.max(96, Math.round(comp.w * 1.5)) : Math.max(92, Math.min(128, comp.w));
        const bh = Math.max(82, Math.min(110, comp.h));
        const bx = comp.cx - bw / 2;
        const by = comp.minY;
        const upgradedBulb = createPhysicsStencilStrokes(
          'bulb',
          bx,
          by,
          bw,
          bh,
          comp.color,
          comp.layerId
        );
        const removeSet = new Set(comp.strokeIds);
        const next: StrokeObject[] = [];
        let inserted = false;
        for (const s of currentStrokes) {
          if (removeSet.has(s.id)) {
            if (!inserted) {
              next.push(...upgradedBulb);
              inserted = true;
            }
            continue;
          }
          next.push(s);
        }
        currentStrokes = next;
      }
    } else if (comp.kind === 'battery') {
      const targetSignY = comp.minY + comp.h * 0.22;
      const idSet = new Set(comp.strokeIds);
      currentStrokes = currentStrokes.map((s) => {
        if (!idSet.has(s.id) || s.points.length !== 2) return s;
        const midY = (s.points[0].y + s.points[1].y) / 2;
        if (Math.abs(midY - comp.cy) <= comp.h * 0.16) {
          const dy = targetSignY - midY;
          return {
            ...s,
            points: s.points.map((pt) => ({
              ...pt,
              y: pt.y + dy,
              cy: pt.cy !== undefined ? pt.cy + dy : undefined,
            })),
          };
        }
        return s;
      });
    } else if (comp.kind === 'ammeter' || comp.kind === 'voltmeter') {
      const rC = comp.circleR ?? Math.max(15, Math.min(comp.w, comp.h) * 0.33);
      const ccx = comp.circleCx ?? comp.cx;
      const ccy = comp.circleCy ?? comp.cy;
      const shaftSt = currentStrokes.find(
        (s) =>
          comp.strokeIds.includes(s.id) &&
          (s.shapeType === 'ammeter-needle' || s.shapeType === 'voltmeter-needle') &&
          s.points.length === 2
      );
      if (shaftSt && distance(shaftSt.points[0], shaftSt.points[1]) < rC * 2.22) {
        const boxW = Math.max(15, rC) / 0.33;
        const boxH = boxW;
        const boxX = ccx - boxW * 0.42;
        const boxY = ccy - boxH * 0.58;
        const upgradedMeter = createPhysicsStencilStrokes(
          comp.kind,
          boxX,
          boxY,
          boxW,
          boxH,
          comp.color,
          comp.layerId
        );
        const removeSet = new Set(comp.strokeIds);
        const next: StrokeObject[] = [];
        let inserted = false;
        for (const s of currentStrokes) {
          if (removeSet.has(s.id)) {
            if (!inserted) {
              next.push(...upgradedMeter);
              inserted = true;
            }
            continue;
          }
          next.push(s);
        }
        currentStrokes = next;
      }
    }
  }

  // 0b. First split any wire that physically passes straight through a circuit component's body
  const allCompStrokeIds = currentStrokes
    .filter(
      (s) =>
        s.shapeType === 'bulb' ||
        s.shapeType === 'battery' ||
        s.shapeType === 'voltage-source' ||
        s.shapeType === 'resistor' ||
        s.shapeType === 'fan' ||
        s.shapeType === 'ammeter' ||
        s.shapeType === 'voltmeter'
    )
    .map((s) => s.id);
  if (allCompStrokeIds.length > 0) {
    currentStrokes = splitWiresUnderCircuitComponent(currentStrokes, allCompStrokeIds);
  }

  const initialComps = getCircuitComponentsWithTerminals(currentStrokes);
  if (initialComps.length === 0) return currentStrokes;

  const compStrokeSet = new Set<string>();
  for (const c of initialComps) {
    for (const id of c.strokeIds) compStrokeSet.add(id);
  }

  // 1. Identify straight wire segments (not belonging to any circuit component)
  interface WireRef {
    strokeIdx: number;
    stroke: StrokeObject;
    orientation: 'h' | 'v' | 'diag';
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    avgX: number;
    avgY: number;
  }

  const wireRefs: WireRef[] = [];
  currentStrokes.forEach((s, idx) => {
    if (compStrokeSet.has(s.id)) return;
    if (s.tool === 'highlighter' || s.points.length < 2) return;
    if (!s.isShape || s.shapeType !== 'line') return;
    if (s.arrowStart || s.arrowEnd) return;
    if (s.points[0]?.twist === 999) return;
    for (let k = 0; k < s.points.length - 1; k++) {
      const p0 = s.points[k];
      const p1 = s.points[k + 1];
      const dx = Math.abs(p1.x - p0.x);
      const dy = Math.abs(p1.y - p0.y);
      const len = Math.hypot(dx, dy);
      if (len < 10) continue;
      let orientation: 'h' | 'v' | 'diag' = 'diag';
      if (dy <= Math.max(20, dx * 0.28)) orientation = 'h';
      else if (dx <= Math.max(20, dy * 0.28)) orientation = 'v';
      wireRefs.push({
        strokeIdx: idx,
        stroke: s,
        orientation,
        x1: p0.x,
        y1: p0.y,
        x2: p1.x,
        y2: p1.y,
        avgX: (p0.x + p1.x) / 2,
        avgY: (p0.y + p1.y) / 2,
      });
    }
  });

  if (wireRefs.length === 0) return currentStrokes;

  // 2. Cluster horizontal rows (within 36px) & vertical columns (within 36px)
  const hRows: { yValues: number[]; yRow: number; wireIndices: number[] }[] = [];
  for (let i = 0; i < wireRefs.length; i++) {
    const w = wireRefs[i];
    if (w.orientation !== 'h') continue;
    const row = hRows.find((r) => Math.abs(r.yRow - w.avgY) <= 36);
    if (row) {
      row.yValues.push(w.avgY);
      row.yRow = row.yValues.reduce((a, b) => a + b, 0) / row.yValues.length;
      row.wireIndices.push(i);
    } else {
      hRows.push({ yValues: [w.avgY], yRow: w.avgY, wireIndices: [i] });
    }
  }

  const vCols: { xValues: number[]; xCol: number; wireIndices: number[] }[] = [];
  for (let i = 0; i < wireRefs.length; i++) {
    const w = wireRefs[i];
    if (w.orientation !== 'v') continue;
    const col = vCols.find((c) => Math.abs(c.xCol - w.avgX) <= 36);
    if (col) {
      col.xValues.push(w.avgX);
      col.xCol = col.xValues.reduce((a, b) => a + b, 0) / col.xValues.length;
      col.wireIndices.push(i);
    } else {
      vCols.push({ xValues: [w.avgX], xCol: w.avgX, wireIndices: [i] });
    }
  }

  for (const row of hRows) {
    row.yRow = Math.round(row.yRow);
  }
  vCols.sort((a, b) => a.xCol - b.xCol);
  for (const col of vCols) {
    col.xCol = Math.round(col.xCol);
    for (const wi of col.wireIndices) {
      wireRefs[wi].x1 = col.xCol;
      wireRefs[wi].x2 = col.xCol;
      wireRefs[wi].avgX = col.xCol;
    }
  }

  // 3. Vertically align each horizontal-wired circuit component to its nearest horizontal wire row ONLY if visibly close
  //    (chaining stepped 2-terminal bulb heights left-to-right so any meter/component after a bulb centers dead-on the wire!),
  //    and horizontally align vertical-wired meters to their nearest vertical column!
  const maxRowAlignDist = repairedOversizedComp ? 95 : 42;
  const compsByRowIdx = new Map<number, typeof initialComps>();
  for (const comp of initialComps) {
    if (comp.orientation === 'v') {
      let bestCol: (typeof vCols)[number] | null = null;
      let bestColDist = maxRowAlignDist;
      const refX = comp.circleCx ?? comp.cx;
      for (const col of vCols) {
        const d = Math.abs(col.xCol - refX);
        if (d <= bestColDist) {
          bestColDist = d;
          bestCol = col;
        }
      }
      if (bestCol) {
        const dx = bestCol.xCol - refX;
        if (Math.abs(dx) >= 0.5) {
          const idSet = new Set(comp.strokeIds);
          currentStrokes = currentStrokes.map((s) =>
            !idSet.has(s.id)
              ? s
              : {
                  ...s,
                  points: s.points.map((p) => ({
                    ...p,
                    x: p.x + dx,
                    cx: p.cx !== undefined ? p.cx + dx : undefined,
                  })),
                }
          );
        }
      }
      continue;
    }

    if (comp.kind === 'ammeter' || comp.kind === 'voltmeter') {
      const refX = comp.circleCx ?? comp.cx;
      const refY = comp.circleCy ?? comp.cy;
      let minColDist = Infinity;
      let closestCol: (typeof vCols)[number] | null = null;
      for (const col of vCols) {
        const d = Math.abs(col.xCol - refX);
        if (d < minColDist) {
          minColDist = d;
          closestCol = col;
        }
      }
      const hasVertWiresNearby = wireRefs.some(
        (w) =>
          w.orientation === 'v' &&
          Math.abs(w.avgX - refX) <= Math.max(38, maxRowAlignDist) &&
          Math.min(w.y1, w.y2) <= refY + 50 &&
          Math.max(w.y1, w.y2) >= refY - 50
      );
      const hasRightHWire = wireRefs.some(
        (w) =>
          w.orientation === 'h' &&
          w.avgX > refX + 20 &&
          Math.abs(w.avgY - refY) <= 36
      );
      const isVertBranchMeter =
        Boolean(closestCol && minColDist <= maxRowAlignDist && (hasVertWiresNearby || !hasRightHWire));

      if (isVertBranchMeter && closestCol) {
        comp.orientation = 'v';
        const rC = comp.circleR ?? Math.max(15, Math.min(comp.w, comp.h) * 0.33);
        comp.leftTerm = { x: closestCol.xCol, y: refY - rC };
        comp.rightTerm = { x: closestCol.xCol, y: refY + rC };
        comp.topTerm = { x: closestCol.xCol, y: refY - rC };
        comp.bottomTerm = { x: closestCol.xCol, y: refY + rC };
        const dx = closestCol.xCol - refX;
        if (Math.abs(dx) >= 0.5) {
          const idSet = new Set(comp.strokeIds);
          currentStrokes = currentStrokes.map((s) =>
            !idSet.has(s.id)
              ? s
              : {
                  ...s,
                  points: s.points.map((p) => ({
                    ...p,
                    x: p.x + dx,
                    cx: p.cx !== undefined ? p.cx + dx : undefined,
                  })),
                }
          );
        }
        continue;
      }
    }
    const termY =
      comp.kind === 'ammeter' || comp.kind === 'voltmeter'
        ? (comp.circleCy ?? comp.cy)
        : comp.leftTerm.y;
    let bestRowIdx = -1;
    let bestDist = maxRowAlignDist;
    for (let rIdx = 0; rIdx < hRows.length; rIdx++) {
      const row = hRows[rIdx];
      const d =
        comp.kind === 'bulb'
          ? Math.min(Math.abs(row.yRow - comp.leftTerm.y), Math.abs(row.yRow - comp.rightTerm.y))
          : Math.abs(row.yRow - termY);
      if (d <= bestDist) {
        bestDist = d;
        bestRowIdx = rIdx;
      }
    }
    if (bestRowIdx >= 0) {
      const list = compsByRowIdx.get(bestRowIdx) || [];
      list.push(comp);
      compsByRowIdx.set(bestRowIdx, list);
    }
  }

  for (const [rIdx, list] of compsByRowIdx.entries()) {
    const row = hRows[rIdx];
    list.sort((a, b) => a.cx - b.cx);
    let curWireY = row.yRow;
    const firstBulb = list.find((c) => c.kind === 'bulb');
    if (firstBulb && list[0].key === firstBulb.key) {
      const leftWires = row.wireIndices
        .map((wi) => wireRefs[wi])
        .filter((w) => w.avgX < firstBulb.cx - 4);
      const rightWires = row.wireIndices
        .map((wi) => wireRefs[wi])
        .filter((w) => w.avgX > firstBulb.cx + 4);
      if (leftWires.length > 0 && rightWires.length > 0) {
        const avgLeftY = leftWires.reduce((acc, w) => acc + w.avgY, 0) / leftWires.length;
        const avgRightY = rightWires.reduce((acc, w) => acc + w.avgY, 0) / rightWires.length;
        if (
          Math.abs(avgLeftY - firstBulb.leftTerm.y) <= 4 &&
          Math.abs(avgRightY - firstBulb.rightTerm.y) <= 4
        ) {
          curWireY = Math.round(firstBulb.leftTerm.y);
          row.yRow = curWireY;
        } else {
          curWireY = Math.round(avgLeftY);
          row.yRow = curWireY;
        }
      }
    }

    for (const comp of list) {
      const refY =
        comp.kind === 'ammeter' || comp.kind === 'voltmeter'
          ? (comp.circleCy ?? comp.cy)
          : comp.leftTerm.y;
      const dy = Math.round(curWireY) - refY;
      if (Math.abs(dy) >= 0.5) {
        const idSet = new Set(comp.strokeIds);
        currentStrokes = currentStrokes.map((s) => {
          if (!idSet.has(s.id)) return s;
          return {
            ...s,
            circuitBox: s.circuitBox
              ? { ...s.circuitBox, termY: s.circuitBox.termY + dy }
              : undefined,
            points: s.points.map((p) => ({
              ...p,
              y: p.y + dy,
              cy: p.cy !== undefined ? p.cy + dy : undefined,
            })),
          };
        });
      }
      curWireY += comp.rightTerm.y - comp.leftTerm.y;
    }
  }

  for (const row of hRows) {
    for (const wi of row.wireIndices) {
      wireRefs[wi].y1 = row.yRow;
      wireRefs[wi].y2 = row.yRow;
      wireRefs[wi].avgY = row.yRow;
    }
  }

  const CLOSE_SNAP_TOL = 44;
  const TERM_SNAP_TOL = 56;

  // 3b. Symmetrically center Ammeters & Voltmeters along their horizontal or vertical wire spans
  //     so the circle sits dead-center between its bounding junctions/components!
  const preSymComps = getCircuitComponentsWithTerminals(currentStrokes);
  for (let rIdx = 0; rIdx < hRows.length; rIdx++) {
    const row = hRows[rIdx];
    const yRow = row.yRow;
    const rowComps = preSymComps
      .filter(
        (c) =>
          c.orientation !== 'v' &&
          (Math.abs(c.leftTerm.y - yRow) <= 44 || Math.abs(c.rightTerm.y - yRow) <= 44)
      )
      .sort((a, b) => a.cx - b.cx);
    if (!rowComps.some((c) => c.kind === 'ammeter' || c.kind === 'voltmeter')) continue;

    const activeRowCols = vCols
      .filter((col) =>
        col.wireIndices.some((cwi) => {
          const cw = wireRefs[cwi];
          const minY = Math.min(cw.y1, cw.y2) - CLOSE_SNAP_TOL;
          const maxY = Math.max(cw.y1, cw.y2) + CLOSE_SNAP_TOL;
          return yRow >= minY && yRow <= maxY;
        })
      )
      .sort((a, b) => a.xCol - b.xCol);

    let minRowWireX = Infinity;
    let maxRowWireX = -Infinity;
    for (const wi of row.wireIndices) {
      const w = wireRefs[wi];
      minRowWireX = Math.min(minRowWireX, w.x1, w.x2);
      maxRowWireX = Math.max(maxRowWireX, w.x1, w.x2);
    }

    let idx = 0;
    while (idx < rowComps.length) {
      if (rowComps[idx].kind !== 'ammeter' && rowComps[idx].kind !== 'voltmeter') {
        idx++;
        continue;
      }
      const startIdx = idx;
      while (
        idx + 1 < rowComps.length &&
        (rowComps[idx + 1].kind === 'ammeter' || rowComps[idx + 1].kind === 'voltmeter')
      ) {
        idx++;
      }
      const endIdx = idx;

      const prevCompRight = startIdx > 0 ? rowComps[startIdx - 1].rightTerm.x : undefined;
      const nextCompLeft =
        endIdx < rowComps.length - 1 ? rowComps[endIdx + 1].leftTerm.x : undefined;

      // Also respect any T-junction vertical column (e.g. parallel Voltmeter riser) between neighbors!
      let boundL = prevCompRight;
      for (const col of activeRowCols) {
        if (
          col.xCol <= rowComps[startIdx].leftTerm.x + 6 &&
          (prevCompRight === undefined || col.xCol >= prevCompRight - 4)
        ) {
          boundL = boundL !== undefined ? Math.max(boundL, col.xCol) : col.xCol;
        }
      }
      if (boundL === undefined && Number.isFinite(minRowWireX) && minRowWireX < rowComps[startIdx].leftTerm.x - 8) {
        boundL = minRowWireX;
      }

      let boundR = nextCompLeft;
      for (let ci = activeRowCols.length - 1; ci >= 0; ci--) {
        const col = activeRowCols[ci];
        if (
          col.xCol >= rowComps[endIdx].rightTerm.x - 6 &&
          (nextCompLeft === undefined || col.xCol <= nextCompLeft + 4)
        ) {
          boundR = boundR !== undefined ? Math.min(boundR, col.xCol) : col.xCol;
        }
      }
      if (boundR === undefined && Number.isFinite(maxRowWireX) && maxRowWireX > rowComps[endIdx].rightTerm.x + 8) {
        boundR = maxRowWireX;
      }

      if (boundL !== undefined && boundR !== undefined) {
        const radii: number[] = [];
        let sumDiam = 0;
        for (let j = startIdx; j <= endIdx; j++) {
          const rj =
            rowComps[j].circleR ??
            Math.max(15, (rowComps[j].rightTerm.x - rowComps[j].leftTerm.x) / 2);
          radii.push(rj);
          sumDiam += rj * 2;
        }
        const count = endIdx - startIdx + 1;
        const freeW = boundR - boundL - sumDiam;
        if (freeW >= (count + 1) * 10) {
          const equalGap = freeW / (count + 1);
          let cursorX = boundL;
          for (let j = startIdx; j <= endIdx; j++) {
            const mc = rowComps[j];
            const rj = radii[j - startIdx];
            const oldCx = mc.circleCx ?? mc.cx;
            const oldLeftX = oldCx - rj;
            const oldRightX = oldCx + rj;
            const targetCx = Math.round(cursorX + equalGap + rj);
            cursorX += equalGap + rj * 2;
            const dx = targetCx - oldCx;
            if (Math.abs(dx) >= 0.5) {
              const idSet = new Set(mc.strokeIds);
              currentStrokes = currentStrokes.map((s) =>
                !idSet.has(s.id)
                  ? s
                  : {
                      ...s,
                      points: s.points.map((p) => ({
                        ...p,
                        x: p.x + dx,
                        cx: p.cx !== undefined ? p.cx + dx : undefined,
                      })),
                    }
              );
              const newLeftX = targetCx - rj;
              const newRightX = targetCx + rj;
              for (const wi of row.wireIndices) {
                const w = wireRefs[wi];
                const minW = Math.min(w.x1, w.x2);
                const maxW = Math.max(w.x1, w.x2);
                if (maxW <= oldCx + 2 && Math.abs(maxW - oldLeftX) <= TERM_SNAP_TOL) {
                  if (w.x1 >= w.x2) w.x1 = newLeftX;
                  else w.x2 = newLeftX;
                  w.avgX = (w.x1 + w.x2) / 2;
                } else if (minW >= oldCx - 2 && Math.abs(minW - oldRightX) <= TERM_SNAP_TOL) {
                  if (w.x1 <= w.x2) w.x1 = newRightX;
                  else w.x2 = newRightX;
                  w.avgX = (w.x1 + w.x2) / 2;
                }
              }
            }
          }
        }
      }
      idx++;
    }
  }

  for (let cIdx = 0; cIdx < vCols.length; cIdx++) {
    const col = vCols[cIdx];
    const xCol = col.xCol;
    const colComps = preSymComps
      .filter((c) => c.orientation === 'v' && Math.abs((c.circleCx ?? c.cx) - xCol) <= 38)
      .sort((a, b) => a.cy - b.cy);
    if (!colComps.some((c) => c.kind === 'ammeter' || c.kind === 'voltmeter')) continue;

    const activeColRows = hRows
      .filter((row) =>
        row.wireIndices.some((rwi) => {
          const rw = wireRefs[rwi];
          const minX = Math.min(rw.x1, rw.x2) - CLOSE_SNAP_TOL;
          const maxX = Math.max(rw.x1, rw.x2) + CLOSE_SNAP_TOL;
          return xCol >= minX && xCol <= maxX;
        })
      )
      .sort((a, b) => a.yRow - b.yRow);

    let minColWireY = Infinity;
    let maxColWireY = -Infinity;
    for (const wi of col.wireIndices) {
      const w = wireRefs[wi];
      minColWireY = Math.min(minColWireY, w.y1, w.y2);
      maxColWireY = Math.max(maxColWireY, w.y1, w.y2);
    }

    let idx = 0;
    while (idx < colComps.length) {
      if (colComps[idx].kind !== 'ammeter' && colComps[idx].kind !== 'voltmeter') {
        idx++;
        continue;
      }
      const startIdx = idx;
      while (
        idx + 1 < colComps.length &&
        (colComps[idx + 1].kind === 'ammeter' || colComps[idx + 1].kind === 'voltmeter')
      ) {
        idx++;
      }
      const endIdx = idx;

      const prevCompBot = startIdx > 0 ? colComps[startIdx - 1].rightTerm.y : undefined;
      const nextCompTop =
        endIdx < colComps.length - 1 ? colComps[endIdx + 1].leftTerm.y : undefined;

      let boundT = prevCompBot;
      for (const row of activeColRows) {
        if (
          row.yRow <= colComps[startIdx].leftTerm.y + 6 &&
          (prevCompBot === undefined || row.yRow >= prevCompBot - 4)
        ) {
          boundT = boundT !== undefined ? Math.max(boundT, row.yRow) : row.yRow;
        }
      }
      if (boundT === undefined && Number.isFinite(minColWireY) && minColWireY < colComps[startIdx].leftTerm.y - 8) {
        boundT = minColWireY;
      }

      let boundB = nextCompTop;
      for (let ri = activeColRows.length - 1; ri >= 0; ri--) {
        const row = activeColRows[ri];
        if (
          row.yRow >= colComps[endIdx].rightTerm.y - 6 &&
          (nextCompTop === undefined || row.yRow <= nextCompTop + 4)
        ) {
          boundB = boundB !== undefined ? Math.min(boundB, row.yRow) : row.yRow;
        }
      }
      if (boundB === undefined && Number.isFinite(maxColWireY) && maxColWireY > colComps[endIdx].rightTerm.y + 8) {
        boundB = maxColWireY;
      }

      if (boundT !== undefined && boundB !== undefined) {
        const radii: number[] = [];
        let sumDiam = 0;
        for (let j = startIdx; j <= endIdx; j++) {
          const rj =
            colComps[j].circleR ??
            Math.max(15, (colComps[j].rightTerm.y - colComps[j].leftTerm.y) / 2);
          radii.push(rj);
          sumDiam += rj * 2;
        }
        const count = endIdx - startIdx + 1;
        const freeH = boundB - boundT - sumDiam;
        if (freeH >= (count + 1) * 10) {
          const equalGap = freeH / (count + 1);
          let cursorY = boundT;
          for (let j = startIdx; j <= endIdx; j++) {
            const mc = colComps[j];
            const rj = radii[j - startIdx];
            const oldCy = mc.circleCy ?? mc.cy;
            const oldTopY = oldCy - rj;
            const oldBotY = oldCy + rj;
            const targetCy = Math.round(cursorY + equalGap + rj);
            cursorY += equalGap + rj * 2;
            const dy = targetCy - oldCy;
            if (Math.abs(dy) >= 0.5) {
              const idSet = new Set(mc.strokeIds);
              currentStrokes = currentStrokes.map((s) =>
                !idSet.has(s.id)
                  ? s
                  : {
                      ...s,
                      points: s.points.map((p) => ({
                        ...p,
                        y: p.y + dy,
                        cy: p.cy !== undefined ? p.cy + dy : undefined,
                      })),
                    }
              );
              const newTopY = targetCy - rj;
              const newBotY = targetCy + rj;
              for (const wi of col.wireIndices) {
                const w = wireRefs[wi];
                const minW = Math.min(w.y1, w.y2);
                const maxW = Math.max(w.y1, w.y2);
                if (maxW <= oldCy + 2 && Math.abs(maxW - oldTopY) <= TERM_SNAP_TOL) {
                  if (w.y1 >= w.y2) w.y1 = newTopY;
                  else w.y2 = newTopY;
                  w.avgY = (w.y1 + w.y2) / 2;
                } else if (minW >= oldCy - 2 && Math.abs(minW - oldBotY) <= TERM_SNAP_TOL) {
                  if (w.y1 <= w.y2) w.y1 = newBotY;
                  else w.y2 = newBotY;
                  w.avgY = (w.y1 + w.y2) / 2;
                }
              }
            }
          }
        }
      }
      idx++;
    }
  }

  // Recompute component terminal positions after vertical & symmetric alignment
  const alignedComps = getCircuitComponentsWithTerminals(currentStrokes);

  // 4. Snap horizontal wire endpoints when visibly close to a component terminal or vertical wire,
  //    never snap/merge across a component body, and merge collinear horizontal segments!
  const replacedWireStrokeIds = new Set<string>();
  const newWireStrokes: StrokeObject[] = [];

  const makeCleanWireStroke = (
    templateStroke: StrokeObject,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    suffix: string
  ): StrokeObject => ({
    ...templateStroke,
    id: `st-wire-${Date.now()}-${suffix}-${Math.random().toString(36).slice(2, 6)}`,
    groupId: templateStroke.groupId,
    fillStyle: 'none',
    fillColor: undefined,
    originalCircuitType: undefined,
    circuitBox: undefined,
    isShape: true,
    shapeType: 'line',
    points: [
      { x: Math.round(x1), y: Math.round(y1), pressure: 0.7 },
      {
        x: Math.round(x2),
        y: Math.round(y2),
        cx: Math.round((x1 + x2) / 2),
        cy: Math.round((y1 + y2) / 2),
        pressure: 0.7,
      },
    ],
  });

  for (let rIdx = 0; rIdx < hRows.length; rIdx++) {
    const row = hRows[rIdx];
    const yRow = row.yRow;
    const rowComps = alignedComps
      .filter(
        (c) =>
          c.orientation !== 'v' &&
          (Math.abs(c.leftTerm.y - yRow) <= 44 || Math.abs(c.rightTerm.y - yRow) <= 44)
      )
      .sort((a, b) => a.cx - b.cx);

    // Compute exact wire Y for any horizontal segment [segXL, segXR] along this row,
    // stepping smoothly across 2-terminal bulbs whose rightTerm.y sits at the bottom contact!
    const getRowSegY = (segXL: number, segXR: number): number => {
      const segMidX = (segXL + segXR) / 2;
      let curY = yRow;
      for (const c of rowComps) {
        if (segMidX < c.cx) {
          return Math.round(c.leftTerm.y);
        }
        curY = Math.round(c.rightTerm.y);
      }
      return curY;
    };

    // Identify vertical columns that connect to this row
    const activeRowCols = vCols
      .filter((col) =>
        col.wireIndices.some((cwi) => {
          const cw = wireRefs[cwi];
          const minY = Math.min(cw.y1, cw.y2) - CLOSE_SNAP_TOL;
          const maxY = Math.max(cw.y1, cw.y2) + CLOSE_SNAP_TOL;
          return yRow >= minY && yRow <= maxY;
        })
      )
      .sort((a, b) => a.xCol - b.xCol);

    // Split any raw wire segment that physically crosses over a component on this row
    const rawSegs: { xL: number; xR: number; stroke: StrokeObject }[] = [];
    for (const wi of row.wireIndices) {
      const w = wireRefs[wi];
      replacedWireStrokeIds.add(w.stroke.id);
      let pieces = [{ xL: Math.min(w.x1, w.x2), xR: Math.max(w.x1, w.x2), stroke: w.stroke }];
      for (const c of rowComps) {
        const nextPieces: typeof pieces = [];
        for (const p of pieces) {
          if (p.xL < c.leftTerm.x - 2 && p.xR > c.rightTerm.x + 2) {
            nextPieces.push({ xL: p.xL, xR: c.leftTerm.x, stroke: p.stroke });
            nextPieces.push({ xL: c.rightTerm.x, xR: p.xR, stroke: p.stroke });
          } else {
            nextPieces.push(p);
          }
        }
        pieces = nextPieces;
      }
      rawSegs.push(...pieces);
    }

    const intervals: { xL: number; xR: number; stroke: StrokeObject }[] = [];
    for (const seg of rawSegs) {
      let xL = seg.xL;
      let xR = seg.xR;

      // Trim or snap if wire endpoint overlaps or approaches a component's terminal from outside
      for (const c of rowComps) {
        if (xL >= c.leftTerm.x - 4 && xR <= c.rightTerm.x + 4) {
          xR = xL;
          break;
        }
        if (xL >= c.leftTerm.x - 10 && xL <= c.rightTerm.x + TERM_SNAP_TOL && xR > c.rightTerm.x + 4) {
          const otherCompBetween = rowComps.some(
            (oc) => oc.key !== c.key && oc.cx > c.rightTerm.x && oc.cx < xL
          );
          if (!otherCompBetween) xL = c.rightTerm.x;
        }
        if (xR <= c.rightTerm.x + 10 && xR >= c.leftTerm.x - TERM_SNAP_TOL && xL < c.leftTerm.x - 4) {
          const otherCompBetween = rowComps.some(
            (oc) => oc.key !== c.key && oc.cx > xR && oc.cx < c.leftTerm.x
          );
          if (!otherCompBetween) xR = c.leftTerm.x;
        }
      }
      if (xR - xL < 4) continue;

      // Snap left endpoint xL to a vertical column ONLY if xL is NOT attached to a component's right terminal
      // and no component lies between xL and col.xCol
      const xLAtCompRight = rowComps.some((c) => Math.abs(xL - c.rightTerm.x) <= 14);
      if (!xLAtCompRight) {
        for (const col of activeRowCols) {
          const compBlocking = rowComps.some(
            (c) => c.cx >= Math.min(xL, col.xCol) - 6 && c.cx <= Math.max(xL, col.xCol) + 6
          );
          if (!compBlocking && Math.abs(xL - col.xCol) <= CLOSE_SNAP_TOL) {
            xL = col.xCol;
            break;
          }
        }
      }

      // Snap right endpoint xR to a vertical column ONLY if xR is NOT attached to a component's left terminal
      // and no component lies between xR and col.xCol
      const xRAtCompLeft = rowComps.some((c) => Math.abs(xR - c.leftTerm.x) <= 14);
      if (!xRAtCompLeft) {
        for (const col of activeRowCols) {
          const compBlocking = rowComps.some(
            (c) => c.cx >= Math.min(xR, col.xCol) - 6 && c.cx <= Math.max(xR, col.xCol) + 6
          );
          if (!compBlocking && Math.abs(xR - col.xCol) <= CLOSE_SNAP_TOL) {
            xR = col.xCol;
            break;
          }
        }
      }

      // Trim any dangling outer overhang past the outermost vertical rail on this row (e.g. left corner tail)
      if (activeRowCols.length > 0) {
        const leftRailX = activeRowCols[0].xCol;
        const hasCompLeftOfRail = rowComps.some((c) => c.cx < leftRailX);
        if (
          !hasCompLeftOfRail &&
          xL < leftRailX &&
          xR > leftRailX + 6 &&
          leftRailX - xL <= 150
        ) {
          xL = leftRailX;
        }
        const rightRailX = activeRowCols[activeRowCols.length - 1].xCol;
        const hasCompRightOfRail = rowComps.some((c) => c.cx > rightRailX);
        if (
          !hasCompRightOfRail &&
          xR > rightRailX &&
          xL < rightRailX - 6 &&
          xR - rightRailX <= 150
        ) {
          xR = rightRailX;
        }
      }

      if (xR - xL >= 6) {
        intervals.push({ xL, xR, stroke: seg.stroke });
      }
    }

    // Sort intervals left-to-right and merge collinear segments that touch or have a tiny gap (<= 38px) with no component between them
    intervals.sort((a, b) => a.xL - b.xL);
    const merged: { xL: number; xR: number; stroke: StrokeObject }[] = [];
    for (const seg of intervals) {
      if (merged.length === 0) {
        merged.push({ ...seg });
      } else {
        const prev = merged[merged.length - 1];
        const gap = seg.xL - prev.xR;
        const spanMin = Math.min(prev.xR, seg.xL) - 8;
        const spanMax = Math.max(prev.xR, seg.xL) + 8;
        const compBetween = rowComps.some(
          (c) => c.cx >= spanMin && c.cx <= spanMax
        );
        if (gap <= 38 && !compBetween) {
          prev.xR = Math.max(prev.xR, seg.xR);
          if ((seg.stroke.opacity ?? 1) > (prev.stroke.opacity ?? 1)) {
            prev.stroke = seg.stroke;
          }
        } else {
          merged.push({ ...seg });
        }
      }
    }

    // Re-snap merged interval endpoints to nearby component terminals (<= TERM_SNAP_TOL)
    // and ensure no merged interval overlaps inside [c.leftTerm.x, c.rightTerm.x]
    const finalRowSegments: { xL: number; xR: number; stroke: StrokeObject }[] = [];
    for (let mIdx = 0; mIdx < merged.length; mIdx++) {
      const m = merged[mIdx];
      for (const c of rowComps) {
        if (m.xL >= c.leftTerm.x - 4 && m.xR <= c.rightTerm.x + 4) {
          m.xR = m.xL;
          break;
        }
        const otherBetweenR = rowComps.some(
          (oc) => oc.key !== c.key && oc.cx > c.rightTerm.x && oc.cx < m.xL
        );
        if (
          !otherBetweenR &&
          (Math.abs(m.xL - c.rightTerm.x) <= TERM_SNAP_TOL ||
            (m.xL >= c.leftTerm.x - 4 && m.xL <= c.rightTerm.x)) &&
          m.xR > c.rightTerm.x + 4
        ) {
          m.xL = c.rightTerm.x;
        }
        const otherBetweenL = rowComps.some(
          (oc) => oc.key !== c.key && oc.cx > m.xR && oc.cx < c.leftTerm.x
        );
        if (
          !otherBetweenL &&
          (Math.abs(m.xR - c.leftTerm.x) <= TERM_SNAP_TOL ||
            (m.xR >= c.leftTerm.x && m.xR <= c.rightTerm.x + 4)) &&
          m.xL < c.leftTerm.x - 4
        ) {
          m.xR = c.leftTerm.x;
        }
      }
      if (m.xR - m.xL >= 6) {
        finalRowSegments.push(m);
        const segY = getRowSegY(m.xL, m.xR);
        newWireStrokes.push(
          makeCleanWireStroke(m.stroke, m.xL, segY, m.xR, segY, `h${rIdx}-${mIdx}`)
        );
      }
    }

    // Bridge any small gap where a component's leftTerm or rightTerm sits next to a vertical rail
    // or adjacent component on the same row (especially after shrinking a resistor back to a bulb or repairing an oversized fan!)
    const templateWireStroke =
      finalRowSegments[0]?.stroke || wireRefs[row.wireIndices[0]]?.stroke || currentStrokes[0];
    if (templateWireStroke) {
      const railBridgeTol = repairedOversizedComp ? 380 : 62;
      for (const c of rowComps) {
        for (const col of activeRowCols) {
          const distR = col.xCol - c.rightTerm.x;
          const compBetweenR = rowComps.some(
            (oc) => oc.key !== c.key && oc.cx > c.cx && oc.cx < col.xCol + 6
          );
          if (!compBetweenR && distR > 1 && distR <= railBridgeTol) {
            const alreadyBridged = finalRowSegments.some(
              (m) => m.xL <= c.rightTerm.x + 6 && m.xR >= col.xCol - 6
            );
            if (!alreadyBridged) {
              const br = { xL: c.rightTerm.x, xR: col.xCol, stroke: templateWireStroke };
              finalRowSegments.push(br);
              const segYR = getRowSegY(c.rightTerm.x, col.xCol);
              newWireStrokes.push(
                makeCleanWireStroke(
                  templateWireStroke,
                  c.rightTerm.x,
                  segYR,
                  col.xCol,
                  segYR,
                  `hbr-r-${rIdx}-${c.key}`
                )
              );
            }
          }
          const distL = c.leftTerm.x - col.xCol;
          const compBetweenL = rowComps.some(
            (oc) => oc.key !== c.key && oc.cx < c.cx && oc.cx > col.xCol - 6
          );
          if (!compBetweenL && distL > 1 && distL <= railBridgeTol) {
            const alreadyBridged = finalRowSegments.some(
              (m) => m.xL <= col.xCol + 6 && m.xR >= c.leftTerm.x - 6
            );
            if (!alreadyBridged) {
              const br = { xL: col.xCol, xR: c.leftTerm.x, stroke: templateWireStroke };
              finalRowSegments.push(br);
              const segYL = getRowSegY(col.xCol, c.leftTerm.x);
              newWireStrokes.push(
                makeCleanWireStroke(
                  templateWireStroke,
                  col.xCol,
                  segYL,
                  c.leftTerm.x,
                  segYL,
                  `hbr-l-${rIdx}-${c.key}`
                )
              );
            }
          }
        }
      }

      // Also bridge adjacent components on the same row if their connecting wire was eaten by an oversized component
      // or by resistor->bulb terminal contraction
      const interCompTol = repairedOversizedComp ? 380 : 68;
      for (let ci = 0; ci < rowComps.length - 1; ci++) {
        const cLeft = rowComps[ci];
        const cRight = rowComps[ci + 1];
        const gap = cRight.leftTerm.x - cLeft.rightTerm.x;
        if (gap > 2 && gap <= interCompTol) {
          const alreadyConnected = finalRowSegments.some(
            (m) => m.xL <= cLeft.rightTerm.x + 8 && m.xR >= cRight.leftTerm.x - 8
          );
          if (!alreadyConnected) {
            const segYCC = getRowSegY(cLeft.rightTerm.x, cRight.leftTerm.x);
            newWireStrokes.push(
              makeCleanWireStroke(
                templateWireStroke,
                cLeft.rightTerm.x,
                segYCC,
                cRight.leftTerm.x,
                segYCC,
                `hbr-cc-${rIdx}-${ci}`
              )
            );
          }
        }
      }
    }
  }

  // 5. Snap vertical wire endpoints ONLY when visibly close (<= 44px) to horizontal wire endpoints,
  //    merge collinear vertical segments (gap <= 38px), and split at real T-junctions!
  const hWireSpans: { xL: number; xR: number; y: number }[] = [];
  for (const nw of newWireStrokes) {
    if (nw.points.length >= 2) {
      const p0 = nw.points[0];
      const p1 = nw.points[nw.points.length - 1];
      if (Math.abs(p0.y - p1.y) <= 2) {
        hWireSpans.push({
          xL: Math.min(p0.x, p1.x),
          xR: Math.max(p0.x, p1.x),
          y: Math.round((p0.y + p1.y) / 2),
        });
      }
    }
  }

  for (let cIdx = 0; cIdx < vCols.length; cIdx++) {
    const col = vCols[cIdx];
    const xCol = col.xCol;
    const colComps = alignedComps
      .filter((c) => c.orientation === 'v' && Math.abs(c.cx - xCol) <= 36)
      .sort((a, b) => a.cy - b.cy);
    const vIntervals: { yT: number; yB: number; stroke: StrokeObject }[] = [];

    for (const wi of col.wireIndices) {
      const w = wireRefs[wi];
      replacedWireStrokeIds.add(w.stroke.id);
      let yT = Math.min(w.y1, w.y2);
      let yB = Math.max(w.y1, w.y2);

      for (const hsp of hWireSpans) {
        if (xCol >= hsp.xL - CLOSE_SNAP_TOL && xCol <= hsp.xR + CLOSE_SNAP_TOL) {
          if (Math.abs(yT - hsp.y) <= CLOSE_SNAP_TOL && yB > hsp.y + 8) {
            yT = hsp.y;
          }
          if (Math.abs(yB - hsp.y) <= CLOSE_SNAP_TOL && yT < hsp.y - 8) {
            yB = hsp.y;
          }
        }
      }
      if (yB - yT < 6) continue;
      let pieces = [{ yT, yB, stroke: w.stroke }];
      for (const vc of colComps) {
        const compTop = Math.min(vc.leftTerm.y, vc.rightTerm.y);
        const compBot = Math.max(vc.leftTerm.y, vc.rightTerm.y);
        const nextPieces: typeof pieces = [];
        for (const p of pieces) {
          if (p.yB <= compTop) {
            nextPieces.push(p);
          } else if (p.yT >= compBot) {
            nextPieces.push(p);
          } else {
            if (p.yT < compTop && compTop - p.yT >= 6) {
              nextPieces.push({ yT: p.yT, yB: compTop, stroke: p.stroke });
            }
            if (p.yB > compBot && p.yB - compBot >= 6) {
              nextPieces.push({ yT: compBot, yB: p.yB, stroke: p.stroke });
            }
          }
        }
        pieces = nextPieces;
      }
      vIntervals.push(...pieces);
    }

    vIntervals.sort((a, b) => a.yT - b.yT);
    const mergedV: { yT: number; yB: number; stroke: StrokeObject }[] = [];
    for (const seg of vIntervals) {
      if (mergedV.length === 0) {
        mergedV.push({ ...seg });
      } else {
        const prev = mergedV[mergedV.length - 1];
        const vGapMin = Math.min(prev.yB, seg.yT) - 6;
        const vGapMax = Math.max(prev.yB, seg.yT) + 6;
        const vertCompBetween = colComps.some(
          (vc) => vc.cy >= vGapMin && vc.cy <= vGapMax
        );
        const isSwitchGap = seg.yT - prev.yB >= 14 && seg.yT - prev.yB <= 65;
        if (seg.yT - prev.yB <= 14 && !vertCompBetween) {
          prev.yB = Math.max(prev.yB, seg.yB);
        } else if (seg.yT - prev.yB <= 38 && !vertCompBetween && !isSwitchGap) {
          prev.yB = Math.max(prev.yB, seg.yB);
        } else {
          mergedV.push({ ...seg });
        }
      }
    }

    // For the leftmost vertical conductor (cIdx === 0 or lowest xCol), if there is no explicit switch anywhere in this circuit
    // and no vertical components on this column, ensure the knife switch gap is physically split and preserved!
    const hasAnyExplicitSwitch = alignedComps.some((c) => c.kind === 'switch');
    const isLeftmostCol = cIdx === 0 || xCol <= Math.min(...vCols.map((c) => c.xCol)) + 12;
    if (isLeftmostCol && !hasAnyExplicitSwitch && colComps.length === 0 && mergedV.length > 0) {
      const minY = Math.min(...mergedV.map((v) => v.yT));
      let maxY = Math.max(...mergedV.map((v) => v.yB));

      // Check if there is a bottom horizontal wire at this column that needs to be reached
      const bottomHep = hWireSpans
        .filter((hsp) => xCol >= hsp.xL - CLOSE_SNAP_TOL && xCol <= hsp.xR + CLOSE_SNAP_TOL && hsp.y > minY + 50)
        .sort((a, b) => b.y - a.y)[0];
      if (bottomHep && bottomHep.y > maxY + 30) {
        maxY = bottomHep.y;
      }

      const totalH = maxY - minY;
      if (totalH >= 50) {
        const swYCenter = (minY + maxY) / 2;
        const swHalfGap = Math.min(22, Math.max(16, totalH * 0.18));
        const swYTop = Math.round(swYCenter - swHalfGap);
        const swYBot = Math.round(swYCenter + swHalfGap);
        const nextMergedV: typeof mergedV = [];
        for (const seg of mergedV) {
          if (seg.yB <= swYTop) {
            nextMergedV.push(seg);
          } else if (seg.yT >= swYBot) {
            nextMergedV.push(seg);
          } else {
            if (seg.yT < swYTop && swYTop - seg.yT >= 6) {
              nextMergedV.push({ yT: seg.yT, yB: swYTop, stroke: seg.stroke });
            }
            if (seg.yB > swYBot && seg.yB - swYBot >= 6) {
              nextMergedV.push({ yT: swYBot, yB: seg.yB, stroke: seg.stroke });
            }
          }
        }
        // If there is no lower vertical segment reaching down to maxY, synthesize it so the knife switch has a bottom wire!
        const templateStroke = mergedV[0]?.stroke || currentStrokes[0];
        const hasBottomSeg = nextMergedV.some((seg) => seg.yB >= maxY - 14);
        if (!hasBottomSeg && templateStroke && maxY - swYBot >= 6) {
          nextMergedV.push({ yT: swYBot, yB: maxY, stroke: templateStroke });
        }
        mergedV.length = 0;
        mergedV.push(...nextMergedV);
      }
    }

    for (let mIdx = 0; mIdx < mergedV.length; mIdx++) {
      const mv = mergedV[mIdx];
      const yBreaks: number[] = [mv.yT];
      for (const hsp of hWireSpans) {
        if (
          xCol >= hsp.xL - CLOSE_SNAP_TOL &&
          xCol <= hsp.xR + CLOSE_SNAP_TOL &&
          hsp.y > mv.yT + 10 &&
          hsp.y < mv.yB - 10 &&
          !yBreaks.some((yb) => Math.abs(yb - hsp.y) <= 8)
        ) {
          yBreaks.push(hsp.y);
        }
      }
      yBreaks.push(mv.yB);
      yBreaks.sort((a, b) => a - b);

      for (let k = 0; k < yBreaks.length - 1; k++) {
        if (yBreaks[k + 1] - yBreaks[k] >= 6) {
          newWireStrokes.push(
            makeCleanWireStroke(
              mv.stroke,
              xCol,
              yBreaks[k],
              xCol,
              yBreaks[k + 1],
              `v${cIdx}-${mIdx}-${k}`
            )
          );
        }
      }
    }
  }

  // Final Guarantee: For any pictorial bulb (asymmetric left/right terminal heights),
  // if the adjacent horizontal wire at leftTerm.x or rightTerm.x sits on a different row (e.g. main rail Y vs bottom contact Y),
  // synthesize the vertical step-bridge segment so a completed/aligned circuit NEVER has a floating gap!
  const allResultWiresForBridge = [
    ...currentStrokes.filter((s) => !replacedWireStrokeIds.has(s.id) && !classifyCircuitStrokeKind(s) && s.points.length === 2),
    ...newWireStrokes,
  ];
  for (let bIdx = 0; bIdx < alignedComps.length; bIdx++) {
    const comp = alignedComps[bIdx];
    if (comp.kind !== 'bulb') continue;
    const terminals = [
      { key: 'L', pt: comp.leftTerm, isRight: false },
      { key: 'R', pt: comp.rightTerm, isRight: true },
    ];
    for (const term of terminals) {
      // Find nearest horizontal wire whose endpoint sits near term.pt.x but offset vertically (4..48px)
      let bestWire: StrokeObject | null = null;
      let bestWireY = term.pt.y;
      let bestDist = Infinity;
      for (const w of allResultWiresForBridge) {
        const a = w.points[0];
        const b = w.points[w.points.length - 1];
        if (Math.abs(a.y - b.y) > 4) continue; // horizontal wires only
        const wy = (a.y + b.y) / 2;
        const dy = Math.abs(wy - term.pt.y);
        if (dy < 4 || dy > 48) continue;
        const xMin = Math.min(a.x, b.x);
        const xMax = Math.max(a.x, b.x);
        const nearEndpointX = term.isRight ? xMin : xMax;
        const dx = Math.abs(nearEndpointX - term.pt.x);
        if (dx <= 26 && dx + dy < bestDist) {
          bestDist = dx + dy;
          bestWire = w;
          bestWireY = wy;
        }
      }
      if (!bestWire) continue;

      const bridgeX = term.pt.x;
      const yTop = Math.min(term.pt.y, bestWireY);
      const yBot = Math.max(term.pt.y, bestWireY);

      // Check if a vertical wire already bridges (bridgeX, yTop..yBot)
      const alreadyBridged = allResultWiresForBridge.some((w) => {
        const a = w.points[0];
        const b = w.points[w.points.length - 1];
        if (Math.abs(a.x - b.x) > 5) return false;
        const wx = (a.x + b.x) / 2;
        if (Math.abs(wx - bridgeX) > 10) return false;
        const wyMin = Math.min(a.y, b.y);
        const wyMax = Math.max(a.y, b.y);
        return wyMin <= yTop + 4 && wyMax >= yBot - 4;
      });
      if (alreadyBridged) continue;

      // Snap the adjacent horizontal wire's endpoint X cleanly to bridgeX so the corner meets at 90°
      if (bestWire.points.length === 2) {
        const p0 = bestWire.points[0];
        const p1 = bestWire.points[1];
        if (term.isRight) {
          if (p0.x <= p1.x) p0.x = bridgeX;
          else p1.x = bridgeX;
        } else {
          if (p0.x >= p1.x) p0.x = bridgeX;
          else p1.x = bridgeX;
        }
        p1.cx = (p0.x + p1.x) / 2;
        p1.cy = (p0.y + p1.y) / 2;
      }

      const bridgeStroke = makeCleanWireStroke(
        bestWire,
        bridgeX,
        yTop,
        bridgeX,
        yBot,
        `bulb-bridge-${bIdx}-${term.key}`
      );
      newWireStrokes.push(bridgeStroke);
      allResultWiresForBridge.push(bridgeStroke);
    }
  }

  const keptStrokes = currentStrokes.filter((s) => !replacedWireStrokeIds.has(s.id));
  return [...keptStrokes, ...newWireStrokes];
}

export function convertCircuitComponents(
  strokes: StrokeObject[],
  targetStrokeIds?: string[],
  forceMode: 'toggle' | 'schematic' | 'pictorial' = 'toggle'
): { strokes: StrokeObject[]; convertedCount: number; newIds: string[] } {
  const allComps = getCircuitComponentsWithTerminals(strokes);
  const targetSet =
    targetStrokeIds && targetStrokeIds.length > 0 ? new Set(targetStrokeIds) : null;

  const compsToConvert = allComps.filter((c) => {
    if (
      c.kind !== 'battery' &&
      c.kind !== 'voltage-source' &&
      c.kind !== 'bulb' &&
      c.kind !== 'resistor' &&
      c.kind !== 'fan'
    ) {
      return false;
    }
    if (targetSet) {
      return c.strokeIds.some((id) => targetSet.has(id));
    }
    return true;
  });

  if (compsToConvert.length === 0) {
    return { strokes: autoAlignAndConnectCircuit(strokes), convertedCount: 0, newIds: [] };
  }

  let currentStrokes = [...strokes];
  let convertedCount = 0;
  const newIds: string[] = [];

  for (const comp of compsToConvert) {
    const origStroke = currentStrokes.find((s) => comp.strokeIds.includes(s.id));
    let targetKind: 'battery' | 'voltage-source' | 'bulb' | 'resistor' | 'fan' | null = null;
    if (comp.kind === 'battery') {
      if (forceMode === 'toggle' || forceMode === 'schematic') targetKind = 'voltage-source';
    } else if (comp.kind === 'voltage-source') {
      if (forceMode === 'toggle' || forceMode === 'pictorial') targetKind = 'battery';
    } else if (comp.kind === 'bulb' || comp.kind === 'fan') {
      if (forceMode === 'toggle' || forceMode === 'schematic') targetKind = 'resistor';
    } else if (comp.kind === 'resistor') {
      if (forceMode === 'toggle' || forceMode === 'pictorial') {
        targetKind = origStroke?.originalCircuitType === 'fan' ? 'fan' : 'bulb';
      }
    }

    if (!targetKind) continue;
    convertedCount++;

    // Build or reuse invariant circuitBox so repeated toggles NEVER drift in size or position
    const rawBox = origStroke?.circuitBox;
    const isValidBox =
      rawBox &&
      rawBox.pictorialW >= 48 &&
      rawBox.pictorialW <= 165 &&
      rawBox.schematicW >= 48 &&
      rawBox.schematicW <= 165;

    const isFanFamily =
      comp.kind === 'fan' ||
      targetKind === 'fan' ||
      (comp.kind === 'resistor' && origStroke?.originalCircuitType === 'fan');
    const isSourceFamily =
      comp.kind === 'battery' ||
      comp.kind === 'voltage-source' ||
      targetKind === 'battery' ||
      targetKind === 'voltage-source';

    let box: NonNullable<StrokeObject['circuitBox']>;
    if (isValidBox) {
      box = {
        ...rawBox,
        cx: comp.cx,
        termY: comp.leftTerm.y,
      };
    } else if (isFanFamily) {
      const isOversized = comp.w > 135 || comp.h > 110;
      const picW = isOversized ? 96 : Math.max(88, Math.min(120, Math.round(comp.w)));
      const picH = isOversized ? 72 : Math.max(68, Math.min(92, Math.round(picW * 0.75)));
      box = {
        cx: comp.cx,
        termY: comp.leftTerm.y,
        pictorialW: picW,
        pictorialH: picH,
        schematicW: Math.max(76, Math.min(96, Math.round(picW * 0.88))),
        schematicH: 36,
      };
    } else if (isSourceFamily) {
      const picW =
        comp.kind === 'battery'
          ? Math.max(125, Math.min(160, Math.round(comp.w)))
          : Math.max(130, Math.min(155, Math.round(comp.w * 1.12)));
      const picH =
        comp.kind === 'battery'
          ? Math.max(56, Math.min(76, Math.round(comp.h)))
          : Math.max(58, Math.min(72, Math.round(comp.h * 0.92)));
      const schW =
        comp.kind === 'voltage-source'
          ? Math.max(112, Math.min(145, Math.round(comp.w)))
          : Math.max(112, Math.min(140, Math.round(picW * 0.88)));
      const schH =
        comp.kind === 'voltage-source'
          ? Math.max(64, Math.min(82, Math.round(comp.h)))
          : Math.max(64, Math.min(78, Math.round(picH * 1.06)));
      box = {
        cx: comp.cx,
        termY: comp.leftTerm.y,
        pictorialW: picW,
        pictorialH: picH,
        schematicW: schW,
        schematicH: schH,
      };
    } else {
      // Bulb <-> Resistor
      const picW =
        comp.kind === 'bulb'
          ? Math.max(92, Math.min(125, Math.round(comp.w)))
          : Math.max(96, Math.min(115, Math.round(comp.w * 1.32)));
      const picH =
        comp.kind === 'bulb'
          ? Math.max(80, Math.min(108, Math.round(comp.h)))
          : Math.max(84, Math.min(98, Math.round(picW * 0.86)));
      const schW =
        comp.kind === 'resistor' && comp.w <= 110
          ? Math.max(68, Math.min(88, Math.round(comp.w)))
          : Math.max(68, Math.min(84, Math.round(picW * 0.76)));
      box = {
        cx: comp.cx,
        termY: comp.leftTerm.y,
        pictorialW: picW,
        pictorialH: picH,
        schematicW: schW,
        schematicH: 34,
      };
    }

    const compIdSet = new Set(comp.strokeIds);
    const sharedMacroGroupId =
      origStroke?.groupId &&
      currentStrokes.some((st) => !compIdSet.has(st.id) && st.groupId === origStroke.groupId)
        ? origStroke.groupId
        : undefined;

    let replacement: StrokeObject[] = [];
    if (targetKind === 'resistor') {
      const rw = box.schematicW;
      const rh = box.schematicH;
      const rx = box.cx - rw / 2;
      const ry = box.termY - rh / 2;
      const resStroke: StrokeObject = {
        id: `st-${Date.now()}-res-${Math.random().toString(36).slice(2, 6)}`,
        groupId: sharedMacroGroupId,
        tool: 'pen',
        color: comp.color,
        width: 2.0,
        opacity: 1,
        points: makePolygonBezier([
          { x: rx, y: ry },
          { x: rx + rw, y: ry },
          { x: rx + rw, y: ry + rh },
          { x: rx, y: ry + rh },
        ]),
        layerId: comp.layerId,
        isShape: true,
        shapeType: 'resistor',
        originalCircuitType: isFanFamily ? 'fan' : 'bulb',
        circuitBox: box,
      };
      replacement = [resStroke];
    } else if (targetKind === 'fan') {
      const fw = box.pictorialW;
      const fh = box.pictorialH;
      const fx = box.cx - fw / 2;
      const fy = box.termY - fh / 2;
      replacement = createPhysicsStencilStrokes(
        'fan',
        fx,
        fy,
        fw,
        fh,
        comp.color,
        comp.layerId
      ).map((s) => ({
        ...s,
        groupId: sharedMacroGroupId || s.groupId,
        circuitBox: box,
      }));
    } else if (targetKind === 'bulb') {
      const bw = Math.max(92, box.pictorialW);
      const bh = Math.max(80, box.pictorialH);
      const bx = box.cx - bw / 2;
      const by = box.termY - bh * 0.753;
      replacement = createPhysicsStencilStrokes(
        'bulb',
        bx,
        by,
        bw,
        bh,
        comp.color,
        comp.layerId
      ).map((s) => ({
        ...s,
        groupId: sharedMacroGroupId || s.groupId,
        circuitBox: box,
      }));
    } else if (targetKind === 'voltage-source') {
      const vw = box.schematicW;
      const vh = box.schematicH;
      const vx = box.cx - vw / 2;
      const vy = box.termY - vh / 2;
      replacement = createPhysicsStencilStrokes(
        'voltage-source',
        vx,
        vy,
        vw,
        vh,
        comp.color,
        comp.layerId
      ).map((s) => ({
        ...s,
        groupId: sharedMacroGroupId || s.groupId,
        circuitBox: box,
      }));
    } else if (targetKind === 'battery') {
      const batW = box.pictorialW;
      const batH = box.pictorialH;
      const batX = box.cx - batW / 2;
      const batY = box.termY - batH / 2;
      replacement = createPhysicsStencilStrokes(
        'battery',
        batX,
        batY,
        batW,
        batH,
        comp.color,
        comp.layerId
      ).map((s) => ({
        ...s,
        groupId: sharedMacroGroupId || s.groupId,
        circuitBox: box,
      }));
    }

    newIds.push(...replacement.map((s) => s.id));
    const newCompInfo = getCircuitComponentsWithTerminals(replacement)[0];
    const removeSet = new Set(comp.strokeIds);
    const updated: StrokeObject[] = [];
    let inserted = false;
    for (const s of currentStrokes) {
      if (removeSet.has(s.id)) {
        if (!inserted) {
          updated.push(...replacement);
          inserted = true;
        }
        continue;
      }
      // Adjust adjacent horizontal wire endpoints on the same row when converting between stepped Bulb and flat Resistor (or Battery <-> Voltage Source)
      if (
        newCompInfo &&
        classifyCircuitStrokeKind(s) === null &&
        s.points.length === 2 &&
        s.tool !== 'highlighter' &&
        (!s.shapeType || s.shapeType === 'line')
      ) {
        const p0 = s.points[0];
        const p1 = s.points[1];
        const dx = Math.abs(p1.x - p0.x);
        const dy = Math.abs(p1.y - p0.y);
        if (dx >= 10 && dy <= Math.max(18, dx * 0.28)) {
          const avgX = (p0.x + p1.x) / 2;
          const avgY = (p0.y + p1.y) / 2;
          const leftIdx = p0.x <= p1.x ? 0 : 1;
          const rightIdx = leftIdx === 0 ? 1 : 0;
          const wLeft = s.points[leftIdx];
          const wRight = s.points[rightIdx];

          if (
            avgX > comp.cx &&
            Math.abs(avgY - comp.rightTerm.y) <= 34 &&
            Math.abs(wLeft.x - comp.rightTerm.x) <= 68 &&
            wRight.x > newCompInfo.rightTerm.x + 6
          ) {
            const np0 = { ...p0 };
            const np1 = { ...p1 };
            const nLeft = leftIdx === 0 ? np0 : np1;
            const nRight = leftIdx === 0 ? np1 : np0;
            nLeft.x = Math.round(newCompInfo.rightTerm.x);
            nLeft.y = Math.round(newCompInfo.rightTerm.y);
            nRight.y = Math.round(newCompInfo.rightTerm.y);
            np1.cx = (np0.x + np1.x) / 2;
            np1.cy = (np0.y + np1.y) / 2;
            updated.push({ ...s, points: [np0, np1] });
            continue;
          }
          if (
            avgX < comp.cx &&
            Math.abs(avgY - comp.leftTerm.y) <= 34 &&
            Math.abs(wRight.x - comp.leftTerm.x) <= 68 &&
            wLeft.x < newCompInfo.leftTerm.x - 6
          ) {
            const np0 = { ...p0 };
            const np1 = { ...p1 };
            const nLeft = leftIdx === 0 ? np0 : np1;
            const nRight = leftIdx === 0 ? np1 : np0;
            nRight.x = Math.round(newCompInfo.leftTerm.x);
            nRight.y = Math.round(newCompInfo.leftTerm.y);
            nLeft.y = Math.round(newCompInfo.leftTerm.y);
            np1.cx = (np0.x + np1.x) / 2;
            np1.cy = (np0.y + np1.y) / 2;
            updated.push({ ...s, points: [np0, np1] });
            continue;
          }
        }
      }
      updated.push(s);
    }
    currentStrokes = updated;
  }

  // Automatically align & join all circuit wires to the newly converted components!
  currentStrokes = autoAlignAndConnectCircuit(currentStrokes);

  return { strokes: currentStrokes, convertedCount, newIds };
}
