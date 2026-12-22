export interface ParallelTopologyCompLike {
  key: string;
  kind: string;
  cx: number;
  cy: number;
  leftTerm: { x: number; y: number };
  rightTerm: { x: number; y: number };
  circleCy?: number;
  strokeIds: string[];
}

export interface ExternalWireSegLike {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  avgX: number;
  avgY: number;
  orientation: 'h' | 'v' | 'diag';
}

export interface TopRowSlot<T extends ParallelTopologyCompLike> {
  /** Parallel horizontal branches inside this serial slot, ordered top-to-bottom. Each branch is ordered left-to-right. */
  branches: T[][];
}

export interface ParallelTopologyDetection<T extends ParallelTopologyCompLike> {
  hasParallelLoads: boolean;
  slots: TopRowSlot<T>[];
}

export interface ParallelSpanSpec {
  id: string;
  kind: 'h-top' | 'h-bot' | 'v-left' | 'v-right';
  fixedX1?: number;
  fixedX2?: number;
  fixedY1?: number;
  fixedY2?: number;
  yOffset?: number;
  yOffset2?: number;
  existingStrokeId?: string;
}

const getCompRefY = (c: ParallelTopologyCompLike): number =>
  c.kind === 'ammeter' || c.kind === 'voltmeter' ? (c.circleCy ?? c.cy) : c.leftTerm.y;

/**
 * Detects whether the top-row circuit components form a parallel or mixed (series + parallel)
 * topology rather than a single flat series row.
 */
export function detectParallelTopRowSlots<T extends ParallelTopologyCompLike>(
  topCompsInit: T[],
  rawExternalSegs: ExternalWireSegLike[]
): ParallelTopologyDetection<T> {
  if (topCompsInit.length < 2) {
    return {
      hasParallelLoads: false,
      slots: topCompsInit.length > 0 ? [{ branches: [[...topCompsInit]] }] : [],
    };
  }

  const refYs = topCompsInit.map(getCompRefY);
  const minY = Math.min(...refYs);
  const maxY = Math.max(...refYs);
  if (maxY - minY < 52) {
    return {
      hasParallelLoads: false,
      slots: [{ branches: [[...topCompsInit].sort((a, b) => a.cx - b.cx)] }],
    };
  }

  const minLeftX = Math.min(...topCompsInit.map((c) => c.leftTerm.x));
  const maxRightX = Math.max(...topCompsInit.map((c) => c.rightTerm.x));

  // Identify internal vertical bus/junction bars drawn between left and right extremes of topCompsInit
  const internalVertBars = rawExternalSegs.filter((s) => {
    if (s.orientation !== 'v') return false;
    const h = Math.abs(s.y2 - s.y1);
    if (h < 42) return false;
    if (s.avgX <= minLeftX + 12 || s.avgX >= maxRightX - 12) return false;
    const barMinY = Math.min(s.y1, s.y2);
    const barMaxY = Math.max(s.y1, s.y2);
    // Must vertically span at least into the topComps vertical band
    return barMaxY >= minY - 35 && barMinY <= maxY + 35;
  });

  // Sort components left-to-right by center X and partition into serial slots
  const sortedByX = [...topCompsInit].sort((a, b) => a.cx - b.cx);
  const rawSlots: T[][] = [];

  for (const comp of sortedByX) {
    if (rawSlots.length === 0) {
      rawSlots.push([comp]);
      continue;
    }

    const curSlot = rawSlots[rawSlots.length - 1];
    const slotMaxRightX = Math.max(...curSlot.map((c) => c.rightTerm.x));
    const slotMaxCx = Math.max(...curSlot.map((c) => c.cx));

    // Check if an internal vertical junction bar sits strictly between the current slot and `comp`
    const separatedByVertBar = internalVertBars.some(
      (bar) => bar.avgX >= slotMaxCx + 12 && bar.avgX <= comp.cx - 12
    );

    if (separatedByVertBar) {
      rawSlots.push([comp]);
      continue;
    }

    // Check if `comp` sits on a different vertical level (parallel branch candidate) and is horizontally near/overlapping the slot
    const hasDifferentYInSlot = curSlot.some((c) => Math.abs(getCompRefY(c) - getCompRefY(comp)) >= 48);
    const horizontalGap = comp.leftTerm.x - slotMaxRightX;
    const avgW =
      curSlot.reduce((acc, c) => acc + Math.max(36, c.rightTerm.x - c.leftTerm.x), 0) /
      curSlot.length;

    if (hasDifferentYInSlot && horizontalGap <= Math.max(105, avgW * 1.45)) {
      curSlot.push(comp);
    } else if (!hasDifferentYInSlot && horizontalGap <= Math.max(60, avgW * 0.85)) {
      // Same horizontal level right next to it — keep in same slot only if the slot later becomes parallel;
      // otherwise it's just a series neighbor.
      curSlot.push(comp);
    } else {
      rawSlots.push([comp]);
    }
  }

  // Group components within each slot into horizontal branches by Y
  const slots: TopRowSlot<T>[] = rawSlots.map((slotComps) => {
    const byY = [...slotComps].sort((a, b) => getCompRefY(a) - getCompRefY(b));
    const branches: T[][] = [];
    for (const c of byY) {
      const cy = getCompRefY(c);
      const existingBranch = branches.find((br) => {
        const brAvgY = br.reduce((acc, item) => acc + getCompRefY(item), 0) / br.length;
        return Math.abs(brAvgY - cy) < 48;
      });
      if (existingBranch) {
        existingBranch.push(c);
      } else {
        branches.push([c]);
      }
    }
    for (const br of branches) {
      br.sort((a, b) => a.cx - b.cx);
    }
    branches.sort((a, b) => getCompRefY(a[0]) - getCompRefY(b[0]));
    return { branches };
  });

  const hasParallelLoads = slots.some((sl) => sl.branches.length >= 2);
  return { hasParallelLoads, slots };
}

export interface ParallelTopRowLayoutResult {
  yTop: number;
  minRequiredYBot: number;
  slotKeys: string[][][]; // slotIdx -> branchIdx -> comp.key[]
  slotSeedIds: string[][][][]; // slotIdx -> branchIdx -> compIdx -> strokeIds[]
}

/**
 * Computes clean, aligned (dx, dy) offsets for all components in parallel/mixed top-row slots.
 * Preserves each parallel branch's vertical separation, horizontally centers parallel branches
 * within each parallel slot, and vertically centers adjacent series slots at the midpoint of
 * the parallel block.
 */
export function computeParallelTopRowLayout<T extends ParallelTopologyCompLike>(
  slots: TopRowSlot<T>[],
  dxByStrokeId: Map<string, number>,
  dyByStrokeId: Map<string, number>
): ParallelTopRowLayoutResult {
  const MIN_BRANCH_GAP_Y = 105;
  const MIN_IN_BRANCH_GAP_X = 34;
  const BUS_PADDING_X = 34; // horizontal wire from component terminal to vertical junction bar
  const SERIES_CONNECTOR_GAP_X = 48; // horizontal wire between a junction bar and the next slot

  // 1. Determine vertical levels for every parallel slot first
  const slotBranchYs: number[][] = [];
  const slotMidY: number[] = [];

  for (const sl of slots) {
    if (sl.branches.length >= 2) {
      const ys = sl.branches.map(
        (br) => Math.round(br.reduce((acc, c) => acc + getCompRefY(c), 0) / br.length)
      );
      for (let b = 1; b < ys.length; b++) {
        if (ys[b] < ys[b - 1] + MIN_BRANCH_GAP_Y) {
          ys[b] = ys[b - 1] + MIN_BRANCH_GAP_Y;
        }
      }
      slotBranchYs.push(ys);
      slotMidY.push(Math.round((ys[0] + ys[ys.length - 1]) / 2));
    } else {
      const br = sl.branches[0];
      const avgY = Math.round(br.reduce((acc, c) => acc + getCompRefY(c), 0) / br.length);
      slotBranchYs.push([avgY]);
      slotMidY.push(avgY);
    }
  }

  // Align single-branch series slots vertically to the midpoint of their nearest parallel slot
  // (so the horizontal wire from the parallel junction bar goes straight into the series bulb/load!)
  const firstParallelIdx = slots.findIndex((sl) => sl.branches.length >= 2);
  const referenceMidY = firstParallelIdx >= 0 ? slotMidY[firstParallelIdx] : slotMidY[0] ?? 120;
  for (let sIdx = 0; sIdx < slots.length; sIdx++) {
    if (slots[sIdx].branches.length === 1) {
      // Find nearest parallel slot's midpoint Y
      let nearestDist = Infinity;
      let nearestMid = referenceMidY;
      for (let pIdx = 0; pIdx < slots.length; pIdx++) {
        if (slots[pIdx].branches.length >= 2 && Math.abs(pIdx - sIdx) < nearestDist) {
          nearestDist = Math.abs(pIdx - sIdx);
          nearestMid = slotMidY[pIdx];
        }
      }
      slotBranchYs[sIdx] = [nearestMid];
      slotMidY[sIdx] = nearestMid;
    }
  }

  // `yTop` is the top-left corner Y (the top-most branch of slot 0)
  const yTop = slotBranchYs[0][0];
  let maxBranchY = yTop;
  for (const ys of slotBranchYs) {
    for (const y of ys) {
      if (y > maxBranchY) maxBranchY = y;
    }
  }

  // 2. Compute horizontal placement slot-by-slot from left to right
  let cursorMinLeftX = -Infinity;

  for (let sIdx = 0; sIdx < slots.length; sIdx++) {
    const sl = slots[sIdx];
    const isParallel = sl.branches.length >= 2;
    const isFirst = sIdx === 0;
    const isLast = sIdx === slots.length - 1;

    // For each branch, compute its natural width (after spacing out multi-component branches)
    const branchWidths: number[] = [];
    const branchNaturalLefts: number[] = [];
    const branchRelDxs: number[][] = [];

    for (const br of sl.branches) {
      const relDxs: number[] = [0];
      let prevRight = br[0].rightTerm.x;
      for (let i = 1; i < br.length; i++) {
        const curLeft = br[i].leftTerm.x;
        let dx = 0;
        if (curLeft < prevRight + MIN_IN_BRANCH_GAP_X) {
          dx = Math.round(prevRight + MIN_IN_BRANCH_GAP_X - curLeft);
        }
        relDxs.push(dx);
        prevRight = br[i].rightTerm.x + dx;
      }
      const leftX = br[0].leftTerm.x;
      const rightX = prevRight;
      branchWidths.push(Math.max(1, rightX - leftX));
      branchNaturalLefts.push(leftX);
      branchRelDxs.push(relDxs);
    }

    const maxBranchW = Math.max(...branchWidths);
    // Natural center X of the slot
    const naturalSlotCx =
      sl.branches.reduce((acc, br, idx) => acc + (branchNaturalLefts[idx] + branchWidths[idx] / 2), 0) /
      sl.branches.length;

    let slotLeftX = Math.round(naturalSlotCx - maxBranchW / 2);
    if (cursorMinLeftX > -Infinity) {
      const neededLeft =
        cursorMinLeftX + (isParallel && !isFirst ? BUS_PADDING_X : 0);
      if (slotLeftX < neededLeft) {
        slotLeftX = Math.round(neededLeft);
      }
    }

    const slotCenterX = slotLeftX + maxBranchW / 2;

    // Assign (dx, dy) for every component in every branch of this slot
    for (let bIdx = 0; bIdx < sl.branches.length; bIdx++) {
      const br = sl.branches[bIdx];
      const brW = branchWidths[bIdx];
      const targetBrLeftX = Math.round(slotCenterX - brW / 2);
      const baseDx = targetBrLeftX - branchNaturalLefts[bIdx];

      let curWireY = slotBranchYs[sIdx][bIdx];
      for (let cIdx = 0; cIdx < br.length; cIdx++) {
        const comp = br[cIdx];
        const totalDx = baseDx + branchRelDxs[bIdx][cIdx];
        const refY = getCompRefY(comp);
        const totalDy = curWireY - refY;
        for (const sid of comp.strokeIds) {
          dxByStrokeId.set(sid, (dxByStrokeId.get(sid) || 0) + totalDx);
          dyByStrokeId.set(sid, (dyByStrokeId.get(sid) || 0) + totalDy);
        }
        curWireY += comp.rightTerm.y - comp.leftTerm.y;
        if (curWireY > maxBranchY) maxBranchY = curWireY;
      }
    }

    const slotRightX = slotLeftX + maxBranchW;
    cursorMinLeftX =
      slotRightX +
      (isParallel && !isLast ? BUS_PADDING_X : 0) +
      SERIES_CONNECTOR_GAP_X;
  }

  return {
    yTop,
    minRequiredYBot: Math.round(maxBranchY + 115),
    slotKeys: slots.map((sl) => sl.branches.map((br) => br.map((c) => c.key))),
    slotSeedIds: slots.map((sl) => sl.branches.map((br) => br.map((c) => [...c.strokeIds]))),
  };
}

export interface ParallelTopRowSpansResult {
  spans: ParallelSpanSpec[];
  topRightYOffset: number;
  leftSwitchTopYOffset: number;
  minCompLeftX: number;
  maxCompRightX: number;
}

/**
 * Reconstructs the shifted slots from `finalMainComps` and emits all horizontal branch spans,
 * vertical junction bars, and inter-slot connector spans compatible with `evalCircuitProposalSpan`.
 */
export function buildParallelTopRowSpans<T extends ParallelTopologyCompLike>(
  finalMainComps: T[],
  layout: ParallelTopRowLayoutResult,
  yTop: number
): ParallelTopRowSpansResult {
  const BUS_PADDING_X = 34;

  // Re-map shifted components back into their slots/branches
  const resolvedSlots: TopRowSlot<T>[] = [];
  for (let sIdx = 0; sIdx < layout.slotKeys.length; sIdx++) {
    const branches: T[][] = [];
    for (let bIdx = 0; bIdx < layout.slotKeys[sIdx].length; bIdx++) {
      const br: T[] = [];
      for (let cIdx = 0; cIdx < layout.slotKeys[sIdx][bIdx].length; cIdx++) {
        const key = layout.slotKeys[sIdx][bIdx][cIdx];
        const seedIds = layout.slotSeedIds[sIdx][bIdx][cIdx];
        const found = finalMainComps.find(
          (c) => c.key === key || c.strokeIds.some((sid) => seedIds.includes(sid))
        );
        if (found) br.push(found);
      }
      if (br.length > 0) {
        br.sort((a, b) => a.cx - b.cx);
        branches.push(br);
      }
    }
    if (branches.length > 0) {
      resolvedSlots.push({ branches });
    }
  }

  const spans: ParallelSpanSpec[] = [];
  let minCompLeftX = Infinity;
  let maxCompRightX = -Infinity;

  // Precompute left/right bar X coordinates for each slot
  const slotGeom = resolvedSlots.map((sl, sIdx) => {
    const isParallel = sl.branches.length >= 2;
    const isFirst = sIdx === 0;
    const isLast = sIdx === resolvedSlots.length - 1;
    const allComps = sl.branches.flat();
    const minL = Math.min(...allComps.map((c) => c.leftTerm.x));
    const maxR = Math.max(...allComps.map((c) => c.rightTerm.x));
    const xBarL = isParallel && !isFirst ? Math.round(minL - BUS_PADDING_X) : undefined;
    const xBarR = isParallel && !isLast ? Math.round(maxR + BUS_PADDING_X) : undefined;

    const topBranchLeftY = Math.round(sl.branches[0][0].leftTerm.y);
    const botBranchLeftY = Math.round(sl.branches[sl.branches.length - 1][0].leftTerm.y);
    const topBranchRightY = Math.round(
      sl.branches[0][sl.branches[0].length - 1].rightTerm.y
    );
    const botBranchRightY = Math.round(
      sl.branches[sl.branches.length - 1][sl.branches[sl.branches.length - 1].length - 1].rightTerm.y
    );

    if (xBarL !== undefined) minCompLeftX = Math.min(minCompLeftX, xBarL);
    else minCompLeftX = Math.min(minCompLeftX, minL);
    if (xBarR !== undefined) maxCompRightX = Math.max(maxCompRightX, xBarR);
    else maxCompRightX = Math.max(maxCompRightX, maxR);

    return {
      isParallel,
      isFirst,
      isLast,
      minL,
      maxR,
      xBarL,
      xBarR,
      topBranchLeftY,
      botBranchLeftY,
      topBranchRightY,
      botBranchRightY,
      midLeftY: Math.round((topBranchLeftY + botBranchLeftY) / 2),
      midRightY: Math.round((topBranchRightY + botBranchRightY) / 2),
    };
  });

  // Emit spans for each slot
  for (let sIdx = 0; sIdx < resolvedSlots.length; sIdx++) {
    const sl = resolvedSlots[sIdx];
    const g = slotGeom[sIdx];

    // Left vertical junction bar (if parallel and not directly attached to xLeft)
    if (g.isParallel && g.xBarL !== undefined) {
      spans.push({
        id: `par-bar-l-${sIdx}`,
        kind: 'h-top',
        fixedX1: g.xBarL,
        fixedX2: g.xBarL,
        yOffset: g.topBranchLeftY - yTop,
        yOffset2: g.botBranchLeftY - yTop,
      });
    }

    // Horizontal branch spans
    for (let bIdx = 0; bIdx < sl.branches.length; bIdx++) {
      const br = sl.branches[bIdx];
      const firstC = br[0];
      const lastC = br[br.length - 1];

      // Left lead of this branch
      if (g.isFirst) {
        // Connects directly to outer xLeft
        spans.push({
          id: `par-s${sIdx}-b${bIdx}-l`,
          kind: 'h-top',
          fixedX2: Math.round(firstC.leftTerm.x),
          yOffset: Math.round(firstC.leftTerm.y - yTop),
        });
      } else if (g.xBarL !== undefined) {
        // Connects from left junction bar to first component in branch
        spans.push({
          id: `par-s${sIdx}-b${bIdx}-l`,
          kind: 'h-top',
          fixedX1: g.xBarL,
          fixedX2: Math.round(firstC.leftTerm.x),
          yOffset: Math.round(firstC.leftTerm.y - yTop),
        });
      }

      // Internal series spans inside the branch
      for (let i = 0; i < br.length - 1; i++) {
        spans.push({
          id: `par-s${sIdx}-b${bIdx}-mid-${i}`,
          kind: 'h-top',
          fixedX1: Math.round(br[i].rightTerm.x),
          fixedX2: Math.round(br[i + 1].leftTerm.x),
          yOffset: Math.round(br[i].rightTerm.y - yTop),
        });
      }

      // Right lead of this branch
      if (g.isLast) {
        // Connects directly to outer xRight
        spans.push({
          id: `par-s${sIdx}-b${bIdx}-r`,
          kind: 'h-top',
          fixedX1: Math.round(lastC.rightTerm.x),
          yOffset: Math.round(lastC.rightTerm.y - yTop),
        });
      } else if (g.xBarR !== undefined) {
        // Connects from last component in branch to right junction bar
        spans.push({
          id: `par-s${sIdx}-b${bIdx}-r`,
          kind: 'h-top',
          fixedX1: Math.round(lastC.rightTerm.x),
          fixedX2: g.xBarR,
          yOffset: Math.round(lastC.rightTerm.y - yTop),
        });
      }
    }

    // Right vertical junction bar (if parallel and not directly attached to xRight)
    if (g.isParallel && g.xBarR !== undefined) {
      spans.push({
        id: `par-bar-r-${sIdx}`,
        kind: 'h-top',
        fixedX1: g.xBarR,
        fixedX2: g.xBarR,
        yOffset: g.topBranchRightY - yTop,
        yOffset2: g.botBranchRightY - yTop,
      });
    }

    // Inter-slot connector wire between slot `sIdx` and `sIdx + 1`
    if (sIdx < resolvedSlots.length - 1) {
      const nextSl = resolvedSlots[sIdx + 1];
      const nextG = slotGeom[sIdx + 1];
      const connX1 =
        g.xBarR !== undefined
          ? g.xBarR
          : Math.round(sl.branches[0][sl.branches[0].length - 1].rightTerm.x);
      const connX2 =
        nextG.xBarL !== undefined
          ? nextG.xBarL
          : Math.round(nextSl.branches[0][0].leftTerm.x);
      const connY =
        !nextG.isParallel
          ? Math.round(nextSl.branches[0][0].leftTerm.y)
          : !g.isParallel
          ? Math.round(sl.branches[0][sl.branches[0].length - 1].rightTerm.y)
          : g.midRightY;

      spans.push({
        id: `par-conn-${sIdx}`,
        kind: 'h-top',
        fixedX1: connX1,
        fixedX2: connX2,
        yOffset: connY - yTop,
      });
    }
  }

  const firstSlotG = slotGeom[0];
  const lastSlotG = slotGeom[slotGeom.length - 1];
  const topRightYOffset = lastSlotG ? lastSlotG.topBranchRightY - yTop : 0;
  // If slot 0 is parallel (attached directly to xLeft), push the auto-switch below its lowest branch
  const leftSwitchTopYOffset =
    firstSlotG && firstSlotG.isParallel ? Math.max(0, firstSlotG.botBranchLeftY - yTop) : 0;

  return {
    spans,
    topRightYOffset,
    leftSwitchTopYOffset,
    minCompLeftX: Number.isFinite(minCompLeftX) ? minCompLeftX : 0,
    maxCompRightX: Number.isFinite(maxCompRightX) ? maxCompRightX : 0,
  };
}
