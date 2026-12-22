import type React from "react";
import type { NotePage } from "../../../types/note";
import { CircuitSimConfig, StrokeObject } from "../../../types/note";
import { areStrokesWithinCircuitTol, autoAlignAndConnectCircuit, convertCircuitComponents, getActiveCircuitSim, getCircuitComponentsWithTerminals, getSimExpandedStrokeSet, getValidCircuitSims, isCircuitEligibleStroke, isCircuitSimConnectedStroke, recognizeHandDrawnCircuitSymbols, runScopedCircuitOperationOnPage } from "../..";
import {
  buildParallelTopRowSpans,
  computeParallelTopRowLayout,
  detectParallelTopRowSlots,
  type ParallelTopRowLayoutResult,
} from "./circuitParallelTopologyHelper";

export interface CircuitCompletionContext {
  activePage: NotePage;
  activeLayerId: string;
  selectedStrokeIds: string[];
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  clonePageFast: (page: NotePage) => NotePage;
  setSelectedStrokeIds: React.Dispatch<React.SetStateAction<string[]>>;
  setSelectedImageIds: React.Dispatch<React.SetStateAction<string[]>>;
  [key: string]: any;
}

export function createCircuitCompletionController(ctxParams: CircuitCompletionContext) {
  const {
    activeLayerId,
    activePage,
    circuitProposal,
    clonePageFast,
    draggingProposalCornerRef,
    evalCircuitProposalSpan,
    getNextDefaultSimName,
    isSimulating,
    proposalOverlayHitRef,
    pushUndoSnapshot,
    selectedStrokeIds,
    setActiveNodeStrokeId,
    setCircuitAlignFlashStart,
    setCircuitProposal,
    setIsSimulating,
    setSelectedImageId,
    setSelectedImageIds,
    setSelectedStrokeIds,
    setSimCircuitSwitchClosed,
    showToast,
    simCircuitSwitchClosed,
    updateActivePage
  } = ctxParams;

  const handleStartCircuitCompletion = (
    overridePageStrokes?: StrokeObject[],
    overrideSelectedIds?: string[],
    extraReplaceIds?: Set<string>,
    extraRemoveTextIds?: Set<string>
  ) => {
    const preProposalContext =
      circuitProposal &&
      circuitProposal.pageId === activePage.id &&
      circuitProposal.preProposalPageSnapshot
        ? {
            pageSnapshot: circuitProposal.preProposalPageSnapshot,
            selectedStrokeIds: circuitProposal.preProposalSelectedStrokeIds || [],
            isSimulating: circuitProposal.preProposalIsSimulating ?? false,
            simCircuitSwitchClosed: circuitProposal.preProposalSimCircuitSwitchClosed ?? false,
          }
        : {
            pageSnapshot: clonePageFast(activePage),
            selectedStrokeIds: [...selectedStrokeIds],
            isSimulating,
            simCircuitSwitchClosed,
          };

    const sourcePageStrokes = overridePageStrokes || activePage.strokes;
    const sourceSelectedIds =
      overrideSelectedIds !== undefined ? overrideSelectedIds : selectedStrokeIds;
    const pageForSimLookup = overridePageStrokes
      ? { ...activePage, strokes: overridePageStrokes }
      : activePage;
    const activeSim = getActiveCircuitSim(pageForSimLookup);
    const existingPageSims = getValidCircuitSims(pageForSimLookup);
    const registeredSimStrokeIds = new Set<string>();
    for (const es of existingPageSims) {
      for (const sid of getSimExpandedStrokeSet(pageForSimLookup, es)) {
        registeredSimStrokeIds.add(sid);
      }
    }

    const expandedIdSet = new Set<string>();

    if (sourceSelectedIds.length > 0) {
      const rawSelSet = new Set(sourceSelectedIds);
      const selGroupIds = new Set(
        sourcePageStrokes
          .filter((s) => rawSelSet.has(s.id) && s.groupId)
          .map((s) => s.groupId!)
      );
      for (const s of sourcePageStrokes) {
        if (rawSelSet.has(s.id) || (s.groupId && selGroupIds.has(s.groupId))) {
          expandedIdSet.add(s.id);
        }
      }
      const selectionTouchesExistingSim = [...expandedIdSet].some((id) =>
        registeredSimStrokeIds.has(id)
      );
      const eligible = sourcePageStrokes.filter(
        (s) =>
          expandedIdSet.has(s.id) ||
          (isCircuitSimConnectedStroke(s) &&
            (selectionTouchesExistingSim || !registeredSimStrokeIds.has(s.id)))
      );
      let added = true;
      while (added) {
        added = false;
        const members = eligible.filter((s) => expandedIdSet.has(s.id));
        for (const cand of eligible) {
          if (expandedIdSet.has(cand.id)) continue;
          if (members.some((m) => areStrokesWithinCircuitTol(cand, m, 18))) {
            expandedIdSet.add(cand.id);
            added = true;
            if (cand.groupId) {
              for (const g of sourcePageStrokes) {
                if (g.groupId === cand.groupId && isCircuitSimConnectedStroke(g)) {
                  expandedIdSet.add(g.id);
                }
              }
            }
          }
        }
      }
    } else {
      // If nothing is selected with Lasso, first check if there are new unregistered circuit components/wires on this page!
      const unregisteredStrict = sourcePageStrokes.filter(
        (s) => isCircuitSimConnectedStroke(s) && !registeredSimStrokeIds.has(s.id)
      );
      if (unregisteredStrict.length > 0) {
        for (const s of unregisteredStrict) expandedIdSet.add(s.id);
      } else if (activeSim) {
        const simSet = getSimExpandedStrokeSet(pageForSimLookup, activeSim);
        for (const id of simSet) expandedIdSet.add(id);
      } else {
        for (const s of sourcePageStrokes) {
          if (isCircuitEligibleStroke(s)) expandedIdSet.add(s.id);
        }
      }
    }

    const rawSubset = sourcePageStrokes.filter((s) => expandedIdSet.has(s.id));
    if (rawSubset.length === 0) {
      showToast('🎯 Επιλέξτε πρώτα τα ηλεκτρικά στοιχεία ή το κύκλωμα με το Λάσο!');
      return;
    }
    const rawStrokesBackup = rawSubset.map((s) => ({
      ...s,
      points: s.points.map((p) => ({ ...p })),
    }));

    const completionHandRec = recognizeHandDrawnCircuitSymbols(
      rawSubset,
      activePage.texts || [],
      {
        requireCircuitContext: false,
        explicitCircuitIntent: true,
        convertFreehandWires: true,
      }
    );
    const completionRemoveTextSet = new Set<string>([
      ...(completionHandRec.changed ? completionHandRec.removedTextIds : []),
      ...(extraRemoveTextIds ? Array.from(extraRemoveTextIds) : []),
    ]);

    const preAligned = autoAlignAndConnectCircuit(
      completionHandRec.changed ? completionHandRec.strokes : rawSubset
    );
    const comps = getCircuitComponentsWithTerminals(preAligned);
    if (comps.length === 0) {
      showToast('⚠️ Δεν βρέθηκαν ηλεκτρικά στοιχεία (Μπαταρία, Λάμπα, Όργανο, Φτερωτή, Αντίσταση) στην επιλογή!');
      return;
    }

    const compStrokeSet = new Set<string>();
    for (const c of comps) {
      for (const id of c.strokeIds) compStrokeSet.add(id);
    }

    // Extract existing external wire segments (exploded into 2-point segments)
    const rawExternalSegs: {
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      avgX: number;
      avgY: number;
      orientation: 'h' | 'v' | 'diag';
      stroke: StrokeObject;
      used: boolean;
    }[] = [];

    for (const s of preAligned) {
      if (compStrokeSet.has(s.id)) continue;
      if (s.tool === 'highlighter' || s.points.length < 2) continue;
      if (s.shapeType && s.shapeType !== 'line') continue;
      if (s.points[0]?.twist === 999) continue;
      if (!s.isShape && s.points.length > 2) {
        const p0 = s.points[0];
        const p1 = s.points[s.points.length - 1];
        const dx = Math.abs(p1.x - p0.x);
        const dy = Math.abs(p1.y - p0.y);
        if (Math.hypot(dx, dy) >= 12) {
          let orientation: 'h' | 'v' | 'diag' = 'diag';
          if (dy <= Math.max(26, dx * 0.38)) orientation = 'h';
          else if (dx <= Math.max(26, dy * 0.38)) orientation = 'v';
          rawExternalSegs.push({
            x1: p0.x,
            y1: p0.y,
            x2: p1.x,
            y2: p1.y,
            avgX: (p0.x + p1.x) / 2,
            avgY: (p0.y + p1.y) / 2,
            orientation,
            stroke: s,
            used: false,
          });
        }
        continue;
      }
      for (let k = 0; k < s.points.length - 1; k++) {
        const p0 = s.points[k];
        const p1 = s.points[k + 1];
        const dx = Math.abs(p1.x - p0.x);
        const dy = Math.abs(p1.y - p0.y);
        if (Math.hypot(dx, dy) < 10) continue;
        let orientation: 'h' | 'v' | 'diag' = 'diag';
        if (dy <= Math.max(22, dx * 0.35)) orientation = 'h';
        else if (dx <= Math.max(22, dy * 0.35)) orientation = 'v';
        rawExternalSegs.push({
          x1: p0.x,
          y1: p0.y,
          x2: p1.x,
          y2: p1.y,
          avgX: (p0.x + p1.x) / 2,
          avgY: (p0.y + p1.y) / 2,
          orientation,
          stroke: s,
          used: false,
        });
      }
    }

    // Inherit wire color, thickness, and line style if partial wires exist; otherwise default to black ('#111827') solid!
    const refWireStroke = rawExternalSegs[0]?.stroke;
    const wireColor = refWireStroke?.color || '#111827';
    const wireWidth = refWireStroke?.width || 2.0;
    const wireLineStyle = refWireStroke?.lineStyle || 'solid';
    const wirePenSubType = refWireStroke?.penType;
    const wireOpacity = refWireStroke?.opacity ?? 1;

    // Partition SERIES components (including Ammeter in series!) into Top Row and Bottom Row,
    // while keeping Voltmeters aside so each Voltmeter is connected in PARALLEL across a load/source
    // (note: if ONLY a Battery/Source + Voltmeter exist with no series load/ammeter/switch, connect the Voltmeter directly across the Source without creating a short-circuit wire!).
    const rawSeriesComps = comps.filter((c) => c.kind !== 'voltmeter');
    const hasNonSourceSeries = rawSeriesComps.some(
      (c) => c.kind !== 'battery' && c.kind !== 'voltage-source'
    );
    const seriesComps = hasNonSourceSeries ? rawSeriesComps : comps;
    const voltmeterComps = hasNonSourceSeries ? comps.filter((c) => c.kind === 'voltmeter') : [];
    const baseLoopComps = seriesComps.length > 0 ? seriesComps : comps;

    const allX = baseLoopComps.map((c) => c.cx);
    const allY = baseLoopComps.map((c) => c.cy);
    const minAllX = Math.min(...allX);
    const maxAllX = Math.max(...allX);
    const minAllY = Math.min(...allY);
    const maxAllY = Math.max(...allY);
    const spanX = maxAllX - minAllX;
    const spanY = maxAllY - minAllY;
    const midX = (minAllX + maxAllX) / 2;
    const midY = (minAllY + maxAllY) / 2;

    const isRightComp = (c: (typeof baseLoopComps)[number]): boolean => {
      if ((c.kind === 'battery' || c.kind === 'voltage-source') && baseLoopComps.length > 1) {
        return false;
      }
      if (c.orientation !== 'v' && c.kind !== 'ammeter' && c.kind !== 'voltmeter') {
        return false;
      }
      if (c.orientation === 'v' && c.cx >= midX - 24) {
        return true;
      }
      const nearRightVert = rawExternalSegs.some(
        (s) =>
          s.orientation === 'v' &&
          s.avgX > midX &&
          Math.abs(s.avgX - c.cx) <= 60 &&
          Math.min(s.y1, s.y2) <= c.cy + 60 &&
          Math.max(s.y1, s.y2) >= c.cy - 60
      );
      if (nearRightVert && c.cy > minAllY - 30 && c.cy < maxAllY + 30) {
        return true;
      }
      if (
        (c.kind === 'ammeter' || c.kind === 'voltmeter') &&
        c.cx > midX &&
        (c.cx >= maxAllX - 24 || (spanY >= 40 && c.cy >= minAllY + 28 && c.cy <= maxAllY - 28))
      ) {
        // If it shares the horizontal line with another load (e.g. bulb on top row), keep it on that row!
        const isSharingRowWithOther = baseLoopComps.some(
          (other) =>
            other.key !== c.key &&
            other.kind !== 'battery' &&
            other.kind !== 'voltage-source' &&
            Math.abs(other.cy - c.cy) <= 24
        );
        if (!isSharingRowWithOther) {
          return true;
        }
      }
      if (
        spanX >= 60 &&
        spanY >= 50 &&
        c.cx >= minAllX + spanX * 0.55 &&
        c.cy >= minAllY + 20 &&
        c.cy <= maxAllY - 20
      ) {
        return true;
      }
      return false;
    };

    const isLeftComp = (c: (typeof baseLoopComps)[number]): boolean => {
      if ((c.kind === 'battery' || c.kind === 'voltage-source') && baseLoopComps.length > 1) {
        return false;
      }
      if (c.orientation !== 'v' && c.kind !== 'ammeter' && c.kind !== 'voltmeter') {
        return false;
      }
      if (c.orientation === 'v' && c.cx < midX - 24) {
        return true;
      }
      // If circular meter (ammeter/voltmeter) is situated on the left side of the circuit loop
      if (
        (c.kind === 'ammeter' || c.kind === 'voltmeter') &&
        c.cx < midX &&
        (Math.abs(c.cx - minAllX) <= Math.min(Math.abs(c.cy - minAllY), Math.abs(c.cy - maxAllY)) * 1.35 ||
          c.cx <= maxAllX - spanX * 0.52)
      ) {
        return true;
      }
      if (
        spanX >= 60 &&
        spanY >= 50 &&
        c.cx <= maxAllX - spanX * 0.55 &&
        c.cy >= minAllY + 20 &&
        c.cy <= maxAllY - 20
      ) {
        return true;
      }
      const nearLeftVert = rawExternalSegs.some(
        (s) =>
          s.orientation === 'v' &&
          s.avgX < midX &&
          Math.abs(s.avgX - c.cx) <= 50 &&
          Math.min(s.y1, s.y2) <= c.cy + 50 &&
          Math.max(s.y1, s.y2) >= c.cy - 50
      );
      if (nearLeftVert && c.cy >= minAllY + 16 && c.cy <= maxAllY - 16) {
        return true;
      }
      return false;
    };

    const rightCompsInit = baseLoopComps.filter(isRightComp).sort((a, b) => a.cy - b.cy);
    const leftCompsInit = baseLoopComps.filter(isLeftComp).sort((a, b) => a.cy - b.cy);
    for (const c of [...rightCompsInit, ...leftCompsInit]) {
      if (c.kind === 'ammeter' || c.kind === 'voltmeter') {
        c.orientation = 'v';
        const r = c.circleR ?? 20;
        c.leftTerm = c.topTerm ?? { x: c.cx, y: c.cy - r };
        c.rightTerm = c.bottomTerm ?? { x: c.cx, y: c.cy + r };
      }
    }
    const horizComps = baseLoopComps.filter((c) => !isRightComp(c) && !isLeftComp(c));

    const minTermY = Math.min(...(horizComps.length > 0 ? horizComps : baseLoopComps).map((c) => c.leftTerm.y));
    const maxTermY = Math.max(...(horizComps.length > 0 ? horizComps : baseLoopComps).map((c) => c.leftTerm.y));
    let topCompsInit: typeof comps = [];
    let botCompsInit: typeof comps = [];

    if (horizComps.length >= 2 && maxTermY - minTermY >= 35) {
      const midHorizY = (minTermY + maxTermY) / 2;
      topCompsInit = horizComps.filter((c) => c.leftTerm.y < midHorizY).sort((a, b) => a.cx - b.cx);
      botCompsInit = horizComps.filter((c) => c.leftTerm.y >= midHorizY).sort((a, b) => a.cx - b.cx);
      // If a battery/source sits at the bottom row, any non-source load sitting well above the battery
      // (>= 75px higher) is an intermediate parallel branch, NOT part of the battery bottom row!
      const botSources = botCompsInit.filter(
        (c) => c.kind === 'battery' || c.kind === 'voltage-source'
      );
      if (botSources.length > 0 && topCompsInit.length > 0) {
        const botSourceY =
          botSources.reduce((acc, c) => acc + c.leftTerm.y, 0) / botSources.length;
        const promotedToTop = botCompsInit.filter(
          (c) =>
            c.kind !== 'battery' &&
            c.kind !== 'voltage-source' &&
            botSourceY - c.leftTerm.y >= 75
        );
        if (promotedToTop.length > 0) {
          const promotedKeys = new Set(promotedToTop.map((c) => c.key));
          topCompsInit = [...topCompsInit, ...promotedToTop].sort((a, b) => a.cx - b.cx);
          botCompsInit = botCompsInit.filter((c) => !promotedKeys.has(c.key));
        }
      }
    } else if (
      horizComps.some((c) => c.kind === 'battery' || c.kind === 'voltage-source') &&
      horizComps.some((c) => c.kind !== 'battery' && c.kind !== 'voltage-source')
    ) {
      topCompsInit = horizComps
        .filter((c) => c.kind !== 'battery' && c.kind !== 'voltage-source')
        .sort((a, b) => a.cx - b.cx);
      botCompsInit = horizComps
        .filter((c) => c.kind === 'battery' || c.kind === 'voltage-source')
        .sort((a, b) => a.cx - b.cx);
    } else {
      topCompsInit = [...horizComps].sort((a, b) => a.cx - b.cx);
      botCompsInit = [];
    }

    let yTop =
      topCompsInit.length > 0
        ? Math.round(topCompsInit.reduce((acc, c) => acc + c.leftTerm.y, 0) / topCompsInit.length)
        : 0;
    let yBot =
      botCompsInit.length > 0
        ? Math.round(botCompsInit.reduce((acc, c) => acc + c.leftTerm.y, 0) / botCompsInit.length)
        : 0;

    if (topCompsInit.length === 0) {
      const hSegsTop = rawExternalSegs.filter((s) => s.orientation === 'h' && s.avgY < yBot - 40);
      yTop =
        hSegsTop.length > 0
          ? Math.round(hSegsTop.reduce((a, b) => a + b.avgY, 0) / hSegsTop.length)
          : rightCompsInit.length > 0
          ? Math.max(40, Math.round(rightCompsInit[0].cy - 120))
          : Math.max(40, yBot - 165);
    }
    if (botCompsInit.length === 0) {
      const hSegsBot = rawExternalSegs.filter((s) => s.orientation === 'h' && s.avgY > yTop + 40);
      yBot =
        hSegsBot.length > 0
          ? Math.round(hSegsBot.reduce((a, b) => a + b.avgY, 0) / hSegsBot.length)
          : rightCompsInit.length > 0
          ? Math.round(rightCompsInit[rightCompsInit.length - 1].cy + 120)
          : yTop + 165;
    }
    if (voltmeterComps.length > 0 && yTop < 125) {
      yTop = 125;
    }
    if (yBot - yTop < 85) {
      yBot = yTop + 150;
    }

    // Decide which series component each Voltmeter measures in parallel (prefer loads unless placed right next to a source or no loads exist)
    const vmTargetByKey = new Map<string, string>();
    const targetVmMaxRadius = new Map<string, number>();
    if (seriesComps.length > 0 && voltmeterComps.length > 0) {
      const loadComps = seriesComps.filter(
        (c) => c.kind === 'bulb' || c.kind === 'resistor' || c.kind === 'fan'
      );
      for (const vm of voltmeterComps) {
        let bestTarget = seriesComps[0];
        let bestAnyDist = Infinity;
        for (const sc of seriesComps) {
          const d = Math.hypot(sc.cx - vm.cx, sc.cy - vm.cy);
          if (d < bestAnyDist) {
            bestAnyDist = d;
            bestTarget = sc;
          }
        }
        if (loadComps.length > 0 && (bestTarget.kind === 'battery' || bestTarget.kind === 'voltage-source')) {
          let bestLoad = loadComps[0];
          let bestLoadDist = Infinity;
          for (const lc of loadComps) {
            const d = Math.hypot(lc.cx - vm.cx, lc.cy - vm.cy);
            if (d < bestLoadDist) {
              bestLoadDist = d;
              bestLoad = lc;
            }
          }
          if (bestAnyDist > bestLoadDist * 0.68) {
            bestTarget = bestLoad;
          }
        }
        vmTargetByKey.set(vm.key, bestTarget.key);
        const vmRad = vm.circleR ?? Math.max(18, (vm.rightTerm.x - vm.leftTerm.x) / 2);
        targetVmMaxRadius.set(
          bestTarget.key,
          Math.max(targetVmMaxRadius.get(bestTarget.key) || 0, vmRad)
        );
      }
    }

    // Detect parallel / mixed (series + parallel) load branches in topCompsInit BEFORE flattening them into a single row!
    const parallelDetection = detectParallelTopRowSlots(topCompsInit, rawExternalSegs);
    let parallelTopLayout: ParallelTopRowLayoutResult | null = null;

    // Ensure series components on the same row have clean horizontal spacing (including room for parallel Voltmeter taps!)
    const dxByStrokeId = new Map<string, number>();
    const spaceOutSeriesRow = (rowInit: typeof comps) => {
      if (rowInit.length <= 1) return;
      let prevRight = rowInit[0].rightTerm.x;
      let prevVmRad = targetVmMaxRadius.get(rowInit[0].key) || 0;
      let prevHalfSpan = (rowInit[0].rightTerm.x - rowInit[0].leftTerm.x) / 2;
      for (let i = 1; i < rowInit.length; i++) {
        const cur = rowInit[i];
        const curVmRad = targetVmMaxRadius.get(cur.key) || 0;
        const curHalfSpan = (cur.rightTerm.x - cur.leftTerm.x) / 2;
        const needPrevMargin = prevVmRad > 0 ? Math.max(24, Math.ceil(prevVmRad + 22 - prevHalfSpan) * 2) : 0;
        const needCurMargin = curVmRad > 0 ? Math.max(24, Math.ceil(curVmRad + 22 - curHalfSpan) * 2) : 0;
        const minGap = Math.max(32, needPrevMargin, needCurMargin);
        const curLeft = cur.leftTerm.x;
        let dx = 0;
        if (curLeft < prevRight + minGap) {
          dx = Math.round(prevRight + minGap - curLeft);
          for (const sid of cur.strokeIds) {
            dxByStrokeId.set(sid, dx);
          }
        }
        prevRight = cur.rightTerm.x + dx;
        prevVmRad = curVmRad;
        prevHalfSpan = curHalfSpan;
      }
    };
    if (!parallelDetection.hasParallelLoads) {
      spaceOutSeriesRow(topCompsInit);
    }
    spaceOutSeriesRow(botCompsInit);

    // Align all Top Row series components left-to-right (chaining any bulb's stepped rightTerm.y so meters/components sit dead-center on the wire!), and Bottom Row to yBot
    const topKeySet = new Set(topCompsInit.map((c) => c.key));
    const topSeedIdSet = new Set(topCompsInit.flatMap((c) => c.strokeIds));
    const botKeySet = new Set(botCompsInit.map((c) => c.key));
    const botSeedIdSet = new Set(botCompsInit.flatMap((c) => c.strokeIds));
    const rightKeySet = new Set(rightCompsInit.map((c) => c.key));
    const rightSeedIdSet = new Set(rightCompsInit.flatMap((c) => c.strokeIds));
    const leftKeySet = new Set(leftCompsInit.map((c) => c.key));
    const leftSeedIdSet = new Set(leftCompsInit.flatMap((c) => c.strokeIds));
    const dyByStrokeId = new Map<string, number>();
    const alignSeriesRowY = (rowList: typeof comps, startY: number) => {
      let curWireY = startY;
      for (const c of rowList) {
        const refY =
          c.kind === 'ammeter' || c.kind === 'voltmeter'
            ? (c.circleCy ?? c.cy)
            : c.leftTerm.y;
        const dy = curWireY - refY;
        for (const sid of c.strokeIds) {
          dyByStrokeId.set(sid, dy);
        }
        curWireY += c.rightTerm.y - c.leftTerm.y;
      }
    };
    if (parallelDetection.hasParallelLoads) {
      parallelTopLayout = computeParallelTopRowLayout(
        parallelDetection.slots,
        dxByStrokeId,
        dyByStrokeId
      );
      yTop = parallelTopLayout.yTop;
      if (yBot < parallelTopLayout.minRequiredYBot) {
        yBot = parallelTopLayout.minRequiredYBot;
      }
    } else {
      alignSeriesRowY(topCompsInit, yTop);
    }
    alignSeriesRowY(botCompsInit, yBot);

    let shiftedCompStrokes = preAligned
      .filter((s) => compStrokeSet.has(s.id))
      .map((s) => {
        const dx = dxByStrokeId.get(s.id) || 0;
        const dy = dyByStrokeId.get(s.id) || 0;
        if (Math.abs(dx) < 0.25 && Math.abs(dy) < 0.25) return s;
        return {
          ...s,
          circuitBox: s.circuitBox
            ? {
                ...s.circuitBox,
                cx: s.circuitBox.cx + dx,
                termY: s.circuitBox.termY + dy,
              }
            : undefined,
          points: s.points.map((pt) => ({
            ...pt,
            x: pt.x + dx,
            y: pt.y + dy,
            cx: pt.cx !== undefined ? pt.cx + dx : undefined,
            cy: pt.cy !== undefined ? pt.cy + dy : undefined,
          })),
        };
      });

    // Position any Voltmeters on clean parallel branches centered symmetrically above (top row) or below (bottom row) their target component!
    const tempCompsAfterSeries = getCircuitComponentsWithTerminals(shiftedCompStrokes);
    const parallelVmPlacement: {
      vmKey: string;
      vmSeedIds: string[];
      targetKey: string;
      isTopRow: boolean;
      vmTargetY: number;
      vmR: number;
    }[] = [];
    if (seriesComps.length > 0 && voltmeterComps.length > 0) {
      const vmDxMap = new Map<string, number>();
      const vmDyMap = new Map<string, number>();
      const stackCountByTarget = new Map<string, number>();

      for (const origVm of voltmeterComps) {
        const targetKey = vmTargetByKey.get(origVm.key);
        const targetComp =
          tempCompsAfterSeries.find((tc) => tc.key === targetKey) ||
          tempCompsAfterSeries.find((tc) => tc.kind !== 'voltmeter');
        const curVm =
          tempCompsAfterSeries.find((tc) => tc.key === origVm.key) || origVm;
        if (!targetComp) continue;

        const isTopRow =
          topKeySet.has(targetComp.key) ||
          targetComp.strokeIds.some((sid) => topSeedIdSet.has(sid));
        const stackIdx = stackCountByTarget.get(targetComp.key) || 0;
        stackCountByTarget.set(targetComp.key, stackIdx + 1);

        const vmR = curVm.circleR ?? Math.max(18, (curVm.rightTerm.x - curVm.leftTerm.x) / 2);
        const clearance =
          (isTopRow
            ? Math.max(26, yTop - targetComp.minY)
            : Math.max(26, targetComp.maxY - yBot)) +
          vmR +
          30 +
          stackIdx * (vmR * 2 + 28);
        const vmTargetY = isTopRow
          ? Math.max(36, Math.round(yTop - Math.max(82, clearance)))
          : Math.round(yBot + Math.max(82, clearance));

        const targetMidX = (targetComp.leftTerm.x + targetComp.rightTerm.x) / 2;
        const vmCircleCx = curVm.circleCx ?? curVm.cx;
        const vmCircleCy = curVm.circleCy ?? curVm.cy;
        const dxVm = Math.round(targetMidX - vmCircleCx);
        const dyVm = Math.round(vmTargetY - vmCircleCy);
        for (const sid of curVm.strokeIds) {
          vmDxMap.set(sid, dxVm);
          vmDyMap.set(sid, dyVm);
        }
        parallelVmPlacement.push({
          vmKey: curVm.key,
          vmSeedIds: curVm.strokeIds,
          targetKey: targetComp.key,
          isTopRow,
          vmTargetY,
          vmR,
        });
      }

      if (vmDxMap.size > 0) {
        shiftedCompStrokes = shiftedCompStrokes.map((s) => {
          const isVmStroke =
            vmDxMap.has(s.id) ||
            s.shapeType === 'voltmeter' ||
            s.shapeType === 'voltmeter-needle' ||
            s.shapeType === 'voltmeter-label' ||
            Boolean(s.groupId && s.groupId.startsWith('voltmeter-'));
          const dx = vmDxMap.get(s.id) || 0;
          const dy = vmDyMap.get(s.id) || 0;
          if (!isVmStroke && Math.abs(dx) < 0.25 && Math.abs(dy) < 0.25) return s;
          return {
            ...s,
            opacity: isVmStroke ? 0.44 : s.opacity,
            points: s.points.map((pt) => ({
              ...pt,
              x: pt.x + dx,
              y: pt.y + dy,
              cx: pt.cx !== undefined ? pt.cx + dx : undefined,
              cy: pt.cy !== undefined ? pt.cy + dy : undefined,
            })),
          };
        });
      }
    }

    let finalComps = getCircuitComponentsWithTerminals(shiftedCompStrokes);
    const parallelVmKeySet = new Set(parallelVmPlacement.map((p) => p.vmKey));
    const parallelVmStrokeSet = new Set(parallelVmPlacement.flatMap((p) => p.vmSeedIds));
    let finalMainComps = finalComps.filter(
      (c) => !parallelVmKeySet.has(c.key) && !c.strokeIds.some((sid) => parallelVmStrokeSet.has(sid))
    );
    let rightComps = finalMainComps
      .filter((c) => rightKeySet.has(c.key) || c.strokeIds.some((sid) => rightSeedIdSet.has(sid)))
      .sort((a, b) => a.cy - b.cy);
    let leftComps = finalMainComps
      .filter((c) => leftKeySet.has(c.key) || c.strokeIds.some((sid) => leftSeedIdSet.has(sid)))
      .sort((a, b) => a.cy - b.cy);
    let topComps = finalMainComps
      .filter(
        (c) =>
          !rightKeySet.has(c.key) &&
          !leftKeySet.has(c.key) &&
          !c.strokeIds.some((sid) => rightSeedIdSet.has(sid) || leftSeedIdSet.has(sid)) &&
          (topKeySet.has(c.key) || c.strokeIds.some((sid) => topSeedIdSet.has(sid)))
      )
      .sort((a, b) => a.cx - b.cx);
    let botComps = finalMainComps
      .filter(
        (c) =>
          !rightKeySet.has(c.key) &&
          !leftKeySet.has(c.key) &&
          !c.strokeIds.some((sid) => rightSeedIdSet.has(sid) || leftSeedIdSet.has(sid)) &&
          (botKeySet.has(c.key) || c.strokeIds.some((sid) => botSeedIdSet.has(sid)))
      )
      .sort((a, b) => a.cx - b.cx);

    let minCompLeftX = Math.round(Math.min(...finalComps.map((c) => c.leftTerm.x)));
    let maxCompRightX = Math.round(Math.max(...finalComps.map((c) => c.rightTerm.x)));

    // Precompute strictly SYMMETRIC tap X coordinates for any parallel Voltmeters so the Voltmeter circle sits dead-center!
    const computedParallelBranches: {
      rowKind: 'h-top' | 'h-bot';
      rowY: number;
      tapXL: number;
      tapYL: number;
      tapXR: number;
      tapYR: number;
      vmLeftX: number;
      vmRightX: number;
      vmY: number;
      vmStrokeIds: string[];
      isTopRow: boolean;
      targetKey: string;
    }[] = [];

    const vmRecenterDxMap = new Map<string, number>();
    for (const pl of parallelVmPlacement) {
      const rowList = pl.isTopRow ? topComps : botComps;
      const tIdx = rowList.findIndex((c) => c.key === pl.targetKey);
      if (tIdx < 0) continue;
      const tComp = rowList[tIdx];
      const vmComp = finalComps.find(
        (c) => c.key === pl.vmKey || c.strokeIds.some((sid) => pl.vmSeedIds.includes(sid))
      );
      if (!vmComp) continue;
      const vmR = vmComp.circleR ?? pl.vmR;
      const tMidX = (tComp.leftTerm.x + tComp.rightTerm.x) / 2;
      const tHalfW = (tComp.rightTerm.x - tComp.leftTerm.x) / 2;

      const prevComp = tIdx > 0 ? rowList[tIdx - 1] : null;
      const nextComp = tIdx < rowList.length - 1 ? rowList[tIdx + 1] : null;

      const idealHalfSpan = Math.max(tHalfW + 22, vmR + 24);
      const maxLeftHalf = prevComp
        ? Math.max(tHalfW + 12, Math.floor(tMidX - (prevComp.rightTerm.x + tComp.leftTerm.x) / 2))
        : idealHalfSpan;
      const maxRightHalf = nextComp
        ? Math.max(tHalfW + 12, Math.floor((tComp.rightTerm.x + nextComp.leftTerm.x) / 2 - tMidX))
        : idealHalfSpan;
      const symHalfSpan = Math.max(
        Math.max(tHalfW + 12, vmR + 12),
        Math.min(idealHalfSpan, maxLeftHalf, maxRightHalf)
      );

      const tapXL = Math.round(tMidX - symHalfSpan);
      const tapXR = Math.round(tMidX + symHalfSpan);
      const exactBranchMidX = Math.round((tapXL + tapXR) / 2);
      const curVmCircleCx = vmComp.circleCx ?? vmComp.cx;
      const recenterDx = exactBranchMidX - curVmCircleCx;
      if (Math.abs(recenterDx) >= 0.25) {
        for (const sid of vmComp.strokeIds) {
          vmRecenterDxMap.set(sid, recenterDx);
        }
      }

      const vmLeftX = Math.round(exactBranchMidX - vmR);
      const vmRightX = Math.round(exactBranchMidX + vmR);
      const vmCircleCy = Math.round(vmComp.circleCy ?? vmComp.cy);

      minCompLeftX = Math.min(minCompLeftX, tapXL - 28);
      maxCompRightX = Math.max(maxCompRightX, tapXR + 28);

      computedParallelBranches.push({
        rowKind: pl.isTopRow ? 'h-top' : 'h-bot',
        rowY: pl.isTopRow ? yTop : yBot,
        tapXL,
        tapYL: Math.round(tComp.leftTerm.y),
        tapXR,
        tapYR: Math.round(tComp.rightTerm.y),
        vmLeftX,
        vmRightX,
        vmY: vmCircleCy,
        vmStrokeIds: vmComp.strokeIds,
        isTopRow: pl.isTopRow,
        targetKey: tComp.key,
      });
    }

    if (vmRecenterDxMap.size > 0) {
      shiftedCompStrokes = shiftedCompStrokes.map((s) => {
        const dx = vmRecenterDxMap.get(s.id) || 0;
        if (Math.abs(dx) < 0.25) return s;
        return {
          ...s,
          points: s.points.map((pt) => ({
            ...pt,
            x: pt.x + dx,
            cx: pt.cx !== undefined ? pt.cx + dx : undefined,
          })),
        };
      });
    }

    const minHorizCompLeftX = Math.round(
      Math.min(
        ...(topComps.length > 0 || botComps.length > 0
          ? [...topComps, ...botComps]
          : finalComps
        ).map((c) => c.leftTerm.x)
      )
    );
    const maxHorizCompRightX = Math.round(
      Math.max(
        ...(topComps.length > 0 || botComps.length > 0
          ? [...topComps, ...botComps]
          : finalComps
        ).map((c) => c.rightTerm.x)
      )
    );

    const leftVertSegs = rawExternalSegs.filter(
      (s) => s.orientation === 'v' && s.avgX < minHorizCompLeftX - 10
    );
    const rightVertSegs = rawExternalSegs.filter(
      (s) => s.orientation === 'v' && s.avgX > maxHorizCompRightX + 10
    );
    const hOuterLeftXs = rawExternalSegs
      .filter((s) => s.orientation === 'h' && Math.min(s.x1, s.x2) < minHorizCompLeftX - 20)
      .map((s) => Math.min(s.x1, s.x2));
    const hOuterRightXs = rawExternalSegs
      .filter((s) => s.orientation === 'h' && Math.max(s.x1, s.x2) > maxHorizCompRightX + 20)
      .map((s) => Math.max(s.x1, s.x2));

    let xLeft: number;
    if (leftComps.length > 0) {
      xLeft = Math.round(leftComps[0].circleCx ?? leftComps[0].cx);
    } else {
      xLeft =
        leftVertSegs.length > 0
          ? Math.round(leftVertSegs.reduce((a, b) => a + b.avgX, 0) / leftVertSegs.length)
          : hOuterLeftXs.length > 0
          ? Math.round(Math.min(...hOuterLeftXs))
          : Math.max(36, Math.round(minHorizCompLeftX - 88));
    }
    xLeft = Math.min(xLeft, minHorizCompLeftX - 36);

    let xRight: number;
    if (rightComps.length > 0) {
      const rightWireSeg = rawExternalSegs.find(
        (s) =>
          s.orientation === 'v' &&
          Math.abs(s.avgX - (rightComps[0].circleCx ?? rightComps[0].cx)) <= 40
      );
      xRight = rightWireSeg
        ? Math.round(rightWireSeg.avgX)
        : Math.round(rightComps[0].circleCx ?? rightComps[0].cx);
    } else {
      xRight =
        rightVertSegs.length > 0
          ? Math.round(rightVertSegs.reduce((a, b) => a + b.avgX, 0) / rightVertSegs.length)
          : hOuterRightXs.length > 0
          ? Math.round(Math.max(...hOuterRightXs))
          : Math.round(maxHorizCompRightX + 88);
    }
    xRight = Math.max(xRight, maxHorizCompRightX + 36);

    // Align Right and Left vertical branch components to xRight and xLeft, and center meters vertically
    const vertCompDxMap = new Map<string, { dx: number; dy: number }>();
    for (const rc of rightComps) {
      const curX = rc.circleCx ?? rc.cx;
      const dx = xRight - curX;
      let dy = 0;
      if (rc.kind === 'ammeter' || rc.kind === 'voltmeter') {
        const targetCy = Math.round((yTop + yBot) / 2);
        const curY = rc.circleCy ?? rc.cy;
        dy = targetCy - curY;
      }
      if (Math.abs(dx) >= 0.25 || Math.abs(dy) >= 0.25) {
        for (const sid of rc.strokeIds) vertCompDxMap.set(sid, { dx, dy });
      }
    }
    for (const lc of leftComps) {
      const curX = lc.circleCx ?? lc.cx;
      const dx = xLeft - curX;
      let dy = 0;
      if (lc.kind === 'ammeter' || lc.kind === 'voltmeter') {
        const targetCy = Math.round((yTop + yBot) / 2);
        const curY = lc.circleCy ?? lc.cy;
        dy = targetCy - curY;
      }
      if (Math.abs(dx) >= 0.25 || Math.abs(dy) >= 0.25) {
        for (const sid of lc.strokeIds) vertCompDxMap.set(sid, { dx, dy });
      }
    }

    if (vertCompDxMap.size > 0) {
      shiftedCompStrokes = shiftedCompStrokes.map((s) => {
        const shift = vertCompDxMap.get(s.id);
        if (!shift || (Math.abs(shift.dx) < 0.25 && Math.abs(shift.dy) < 0.25)) return s;
        const { dx, dy } = shift;
        return {
          ...s,
          circuitBox: s.circuitBox
            ? {
                ...s.circuitBox,
                cx: s.circuitBox.cx + dx,
                termY: s.circuitBox.termY + dy,
              }
            : undefined,
          points: s.points.map((pt) => ({
            ...pt,
            x: pt.x + dx,
            y: pt.y + dy,
            cx: pt.cx !== undefined ? pt.cx + dx : undefined,
            cy: pt.cy !== undefined ? pt.cy + dy : undefined,
          })),
        };
      });
      finalComps = getCircuitComponentsWithTerminals(shiftedCompStrokes);
      finalMainComps = finalComps.filter(
        (c) =>
          !parallelVmKeySet.has(c.key) &&
          !c.strokeIds.some((sid) => parallelVmStrokeSet.has(sid))
      );
      rightComps = finalMainComps
        .filter(
          (c) =>
            rightKeySet.has(c.key) || c.strokeIds.some((sid) => rightSeedIdSet.has(sid))
        )
        .sort((a, b) => a.cy - b.cy);
      leftComps = finalMainComps
        .filter(
          (c) =>
            leftKeySet.has(c.key) || c.strokeIds.some((sid) => leftSeedIdSet.has(sid))
        )
        .sort((a, b) => a.cy - b.cy);
      for (const c of [...rightComps, ...leftComps]) {
        if (c.kind === 'ammeter' || c.kind === 'voltmeter') {
          c.orientation = 'v';
          const r = c.circleR ?? 20;
          c.leftTerm = c.topTerm ?? { x: c.cx, y: c.cy - r };
          c.rightTerm = c.bottomTerm ?? { x: c.cx, y: c.cy + r };
        }
      }
      topComps = finalMainComps
        .filter(
          (c) =>
            !rightKeySet.has(c.key) &&
            !leftKeySet.has(c.key) &&
            !c.strokeIds.some((sid) => rightSeedIdSet.has(sid) || leftSeedIdSet.has(sid)) &&
            (topKeySet.has(c.key) || c.strokeIds.some((sid) => topSeedIdSet.has(sid)))
        )
        .sort((a, b) => a.cx - b.cx);
      botComps = finalMainComps
        .filter(
          (c) =>
            !rightKeySet.has(c.key) &&
            !leftKeySet.has(c.key) &&
            !c.strokeIds.some((sid) => rightSeedIdSet.has(sid) || leftSeedIdSet.has(sid)) &&
            (botKeySet.has(c.key) || c.strokeIds.some((sid) => botSeedIdSet.has(sid)))
        )
        .sort((a, b) => a.cx - b.cx);
    }

    // Symmetrically center any series Ammeter / Voltmeter along its available horizontal wire span [boundL, boundR]!
    const seriesMeterSymDx = new Map<string, number>();
    const centerSeriesMetersOnRow = (rowList: typeof topComps, isTopRow: boolean) => {
      if (!rowList.some((c) => c.kind === 'ammeter' || c.kind === 'voltmeter')) return;
      const rowBranchByTarget = new Map<string, { tapXL: number; tapXR: number }>();
      for (const pb of computedParallelBranches) {
        if (pb.isTopRow === isTopRow) {
          rowBranchByTarget.set(pb.targetKey, { tapXL: pb.tapXL, tapXR: pb.tapXR });
        }
      }
      let idx = 0;
      while (idx < rowList.length) {
        if (rowList[idx].kind !== 'ammeter' && rowList[idx].kind !== 'voltmeter') {
          idx++;
          continue;
        }
        const startIdx = idx;
        while (
          idx + 1 < rowList.length &&
          (rowList[idx + 1].kind === 'ammeter' || rowList[idx + 1].kind === 'voltmeter')
        ) {
          idx++;
        }
        const endIdx = idx;
        const boundL =
          startIdx > 0
            ? Math.max(
                rowList[startIdx - 1].rightTerm.x,
                rowBranchByTarget.get(rowList[startIdx - 1].key)?.tapXR ?? -Infinity
              )
            : xLeft;
        const boundR =
          endIdx < rowList.length - 1
            ? Math.min(
                rowList[endIdx + 1].leftTerm.x,
                rowBranchByTarget.get(rowList[endIdx + 1].key)?.tapXL ?? Infinity
              )
            : xRight;
        const radii: number[] = [];
        let sumDiam = 0;
        for (let j = startIdx; j <= endIdx; j++) {
          const rj =
            rowList[j].circleR ??
            Math.max(15, (rowList[j].rightTerm.x - rowList[j].leftTerm.x) / 2);
          radii.push(rj);
          sumDiam += rj * 2;
        }
        const count = endIdx - startIdx + 1;
        const freeW = boundR - boundL - sumDiam;
        if (freeW >= (count + 1) * 12) {
          const equalGap = freeW / (count + 1);
          let cursorX = boundL;
          for (let j = startIdx; j <= endIdx; j++) {
            const mc = rowList[j];
            const rj = radii[j - startIdx];
            const targetCx = Math.round(cursorX + equalGap + rj);
            cursorX += equalGap + rj * 2;
            const curCx = mc.circleCx ?? mc.cx;
            const dx = targetCx - curCx;
            if (Math.abs(dx) >= 0.25) {
              for (const sid of mc.strokeIds) {
                seriesMeterSymDx.set(sid, dx);
              }
            }
          }
        }
        idx++;
      }
    };
    if (!parallelTopLayout) {
      centerSeriesMetersOnRow(topComps, true);
    }
    centerSeriesMetersOnRow(botComps, false);

    if (seriesMeterSymDx.size > 0) {
      shiftedCompStrokes = shiftedCompStrokes.map((s) => {
        const dx = seriesMeterSymDx.get(s.id) || 0;
        if (Math.abs(dx) < 0.25) return s;
        return {
          ...s,
          points: s.points.map((pt) => ({
            ...pt,
            x: pt.x + dx,
            cx: pt.cx !== undefined ? pt.cx + dx : undefined,
          })),
        };
      });
      finalComps = getCircuitComponentsWithTerminals(shiftedCompStrokes);
      finalMainComps = finalComps.filter(
        (c) => !parallelVmKeySet.has(c.key) && !c.strokeIds.some((sid) => parallelVmStrokeSet.has(sid))
      );
      rightComps = finalMainComps
        .filter((c) => rightKeySet.has(c.key) || c.strokeIds.some((sid) => rightSeedIdSet.has(sid)))
        .sort((a, b) => a.cy - b.cy);
      leftComps = finalMainComps
        .filter((c) => leftKeySet.has(c.key) || c.strokeIds.some((sid) => leftSeedIdSet.has(sid)))
        .sort((a, b) => a.cy - b.cy);
      for (const c of [...rightComps, ...leftComps]) {
        if (c.kind === 'ammeter' || c.kind === 'voltmeter') {
          c.orientation = 'v';
          const r = c.circleR ?? 20;
          c.leftTerm = c.topTerm ?? { x: c.cx, y: c.cy - r };
          c.rightTerm = c.bottomTerm ?? { x: c.cx, y: c.cy + r };
        }
      }
      topComps = finalMainComps
        .filter(
          (c) =>
            !rightKeySet.has(c.key) &&
            !leftKeySet.has(c.key) &&
            !c.strokeIds.some((sid) => rightSeedIdSet.has(sid) || leftSeedIdSet.has(sid)) &&
            (topKeySet.has(c.key) || c.strokeIds.some((sid) => topSeedIdSet.has(sid)))
        )
        .sort((a, b) => a.cx - b.cx);
      botComps = finalMainComps
        .filter(
          (c) =>
            !rightKeySet.has(c.key) &&
            !leftKeySet.has(c.key) &&
            !c.strokeIds.some((sid) => rightSeedIdSet.has(sid) || leftSeedIdSet.has(sid)) &&
            (botKeySet.has(c.key) || c.strokeIds.some((sid) => botSeedIdSet.has(sid)))
        )
        .sort((a, b) => a.cx - b.cx);
    }

    const hasExplicitSwitchInCircuit = shiftedCompStrokes.some(
      (s) =>
        s.shapeType === 'switch' ||
        Boolean(s.groupId && s.groupId.startsWith('switch-'))
    );

    // Build parameterized rectangular circuit spans (preserving stepped rightTerm.y offset for 2-terminal bulbs,
    // AND full parallel / mixed branch topologies when detected!)
    const spans: NonNullable<typeof circuitProposal>['spans'] = [];
    let topRightYOffset =
      topComps.length > 0
        ? Math.round(topComps[topComps.length - 1].rightTerm.y - yTop)
        : 0;
    let leftSwitchTopYOffset = 0;
    const botRightYOffset =
      botComps.length > 0
        ? Math.round(botComps[botComps.length - 1].rightTerm.y - yBot)
        : 0;

    if (parallelTopLayout) {
      const parRes = buildParallelTopRowSpans(finalMainComps, parallelTopLayout, yTop);
      spans.push(...parRes.spans);
      topRightYOffset = parRes.topRightYOffset;
      leftSwitchTopYOffset = parRes.leftSwitchTopYOffset;
    } else if (topComps.length === 0) {
      spans.push({ id: 'top-all', kind: 'h-top', yOffset: 0 });
    } else {
      spans.push({
        id: 'top-0',
        kind: 'h-top',
        fixedX2: Math.round(topComps[0].leftTerm.x),
        yOffset: Math.round(topComps[0].leftTerm.y - yTop),
      });
      for (let i = 0; i < topComps.length - 1; i++) {
        spans.push({
          id: `top-mid-${i}`,
          kind: 'h-top',
          fixedX1: Math.round(topComps[i].rightTerm.x),
          fixedX2: Math.round(topComps[i + 1].leftTerm.x),
          yOffset: Math.round(topComps[i].rightTerm.y - yTop),
        });
      }
      spans.push({
        id: 'top-last',
        kind: 'h-top',
        fixedX1: Math.round(topComps[topComps.length - 1].rightTerm.x),
        yOffset: topRightYOffset,
      });
    }

    if (botComps.length === 0) {
      spans.push({ id: 'bot-all', kind: 'h-bot', yOffset: 0 });
    } else {
      spans.push({
        id: 'bot-0',
        kind: 'h-bot',
        fixedX2: Math.round(botComps[0].leftTerm.x),
        yOffset: Math.round(botComps[0].leftTerm.y - yBot),
      });
      for (let i = 0; i < botComps.length - 1; i++) {
        spans.push({
          id: `bot-mid-${i}`,
          kind: 'h-bot',
          fixedX1: Math.round(botComps[i].rightTerm.x),
          fixedX2: Math.round(botComps[i + 1].leftTerm.x),
          yOffset: Math.round(botComps[i].rightTerm.y - yBot),
        });
      }
      spans.push({
        id: 'bot-last',
        kind: 'h-bot',
        fixedX1: Math.round(botComps[botComps.length - 1].rightTerm.x),
        yOffset: botRightYOffset,
      });
    }

    // Build vertical branch spans (left and right)
    if (leftComps.length === 0) {
      if (!hasExplicitSwitchInCircuit) {
        const swStartY = yTop + leftSwitchTopYOffset;
        const swYCenter = (swStartY + yBot) / 2;
        const swHalfGap = Math.min(21, Math.max(14, Math.abs(yBot - swStartY) * 0.18));
        const swYTop = Math.round(swYCenter - swHalfGap);
        const swYBot = Math.round(swYCenter + swHalfGap);
        spans.push({
          id: 'v-left-top',
          kind: 'v-left',
          fixedY2: swYTop,
        });
        spans.push({
          id: 'v-left-bot',
          kind: 'v-left',
          fixedY1: swYBot,
        });
      } else {
        spans.push({ id: 'v-left', kind: 'v-left' });
      }
    } else {
      const firstLcTopY = Math.round(
        leftComps[0].orientation === 'v'
          ? Math.min(leftComps[0].leftTerm.y, leftComps[0].rightTerm.y)
          : leftComps[0].cy - (leftComps[0].circleR ?? 20)
      );
      spans.push({
        id: 'v-left-0',
        kind: 'v-left',
        fixedY2: firstLcTopY,
      });
      for (let i = 0; i < leftComps.length - 1; i++) {
        const curBotY = Math.round(
          leftComps[i].orientation === 'v'
            ? Math.max(leftComps[i].leftTerm.y, leftComps[i].rightTerm.y)
            : leftComps[i].cy + (leftComps[i].circleR ?? 20)
        );
        const nextTopY = Math.round(
          leftComps[i + 1].orientation === 'v'
            ? Math.min(leftComps[i + 1].leftTerm.y, leftComps[i + 1].rightTerm.y)
            : leftComps[i + 1].cy - (leftComps[i + 1].circleR ?? 20)
        );
        spans.push({
          id: `v-left-mid-${i}`,
          kind: 'v-left',
          fixedY1: curBotY,
          fixedY2: nextTopY,
        });
      }
      const lastLcBotY = Math.round(
        leftComps[leftComps.length - 1].orientation === 'v'
          ? Math.max(leftComps[leftComps.length - 1].leftTerm.y, leftComps[leftComps.length - 1].rightTerm.y)
          : leftComps[leftComps.length - 1].cy + (leftComps[leftComps.length - 1].circleR ?? 20)
      );
      spans.push({
        id: 'v-left-last',
        kind: 'v-left',
        fixedY1: lastLcBotY,
      });
    }

    if (rightComps.length === 0) {
      spans.push({ id: 'v-right', kind: 'v-right' });
    } else {
      const firstRcTopY = Math.round(
        rightComps[0].orientation === 'v'
          ? Math.min(rightComps[0].leftTerm.y, rightComps[0].rightTerm.y)
          : rightComps[0].cy - (rightComps[0].circleR ?? 20)
      );
      spans.push({
        id: 'v-right-0',
        kind: 'v-right',
        fixedY2: firstRcTopY,
      });
      for (let i = 0; i < rightComps.length - 1; i++) {
        const curBotY = Math.round(
          rightComps[i].orientation === 'v'
            ? Math.max(rightComps[i].leftTerm.y, rightComps[i].rightTerm.y)
            : rightComps[i].cy + (rightComps[i].circleR ?? 20)
        );
        const nextTopY = Math.round(
          rightComps[i + 1].orientation === 'v'
            ? Math.min(rightComps[i + 1].leftTerm.y, rightComps[i + 1].rightTerm.y)
            : rightComps[i + 1].cy - (rightComps[i + 1].circleR ?? 20)
        );
        spans.push({
          id: `v-right-mid-${i}`,
          kind: 'v-right',
          fixedY1: curBotY,
          fixedY2: nextTopY,
        });
      }
      const lastRcBotY = Math.round(
        rightComps[rightComps.length - 1].orientation === 'v'
          ? Math.max(rightComps[rightComps.length - 1].leftTerm.y, rightComps[rightComps.length - 1].rightTerm.y)
          : rightComps[rightComps.length - 1].cy + (rightComps[rightComps.length - 1].circleR ?? 20)
      );
      spans.push({
        id: 'v-right-last',
        kind: 'v-right',
        fixedY1: lastRcBotY,
      });
    }

    // Append parallel branch spans for each Voltmeter (vertical risers + horizontal leads to the circle perimeter!)
    computedParallelBranches.forEach((pb, vIdx) => {
      spans.push({
        id: `par-vm-${vIdx}-vl`,
        kind: pb.rowKind,
        fixedX1: pb.tapXL,
        fixedX2: pb.tapXL,
        yOffset: pb.tapYL - pb.rowY,
        yOffset2: pb.vmY - pb.rowY,
      });
      spans.push({
        id: `par-vm-${vIdx}-hl`,
        kind: pb.rowKind,
        fixedX1: pb.tapXL,
        fixedX2: pb.vmLeftX,
        yOffset: pb.vmY - pb.rowY,
      });
      spans.push({
        id: `par-vm-${vIdx}-hr`,
        kind: pb.rowKind,
        fixedX1: pb.vmRightX,
        fixedX2: pb.tapXR,
        yOffset: pb.vmY - pb.rowY,
      });
      spans.push({
        id: `par-vm-${vIdx}-vr`,
        kind: pb.rowKind,
        fixedX1: pb.tapXR,
        fixedX2: pb.tapXR,
        yOffset: pb.vmY - pb.rowY,
        yOffset2: pb.tapYR - pb.rowY,
      });
    });

    const defaultLayerId = shiftedCompStrokes[0]?.layerId || activeLayerId;
    const matchedWireStrokes: StrokeObject[] = [];
    const matchedOriginalWireIds = new Set<string>();
    // Match existing solid wire segments to main loop spans and snap them cleanly
    for (const sp of spans) {
      if (sp.id.startsWith('par-vm-')) continue;
      const targetCoords =
        sp.kind === 'h-top'
          ? {
              x1: sp.fixedX1 !== undefined ? sp.fixedX1 : xLeft,
              y1: yTop + (sp.yOffset || 0),
              x2: sp.fixedX2 !== undefined ? sp.fixedX2 : xRight,
              y2: yTop + (sp.yOffset2 !== undefined ? sp.yOffset2 : sp.yOffset || 0),
            }
          : sp.kind === 'h-bot'
          ? {
              x1: sp.fixedX1 !== undefined ? sp.fixedX1 : xLeft,
              y1: yBot + (sp.yOffset || 0),
              x2: sp.fixedX2 !== undefined ? sp.fixedX2 : xRight,
              y2: yBot + (sp.yOffset2 !== undefined ? sp.yOffset2 : sp.yOffset || 0),
            }
          : sp.kind === 'v-left'
          ? {
              x1: xLeft,
              y1: sp.fixedY1 !== undefined ? sp.fixedY1 : yTop,
              x2: xLeft,
              y2: sp.fixedY2 !== undefined ? sp.fixedY2 : yBot,
            }
          : {
              x1: xRight,
              y1: sp.fixedY1 !== undefined ? sp.fixedY1 : yTop + topRightYOffset,
              x2: xRight,
              y2: sp.fixedY2 !== undefined ? sp.fixedY2 : yBot + botRightYOffset,
            };

      if (sp.existingStrokeId) continue;

      const isVerticalInternalBar =
        (sp.kind === 'h-top' || sp.kind === 'h-bot') &&
        Math.abs(targetCoords.x2 - targetCoords.x1) < 2 &&
        Math.abs(targetCoords.y2 - targetCoords.y1) >= 12;

      if ((sp.kind === 'h-top' || sp.kind === 'h-bot') && !isVerticalInternalBar) {
        const sMinX = Math.min(targetCoords.x1, targetCoords.x2);
        const sMaxX = Math.max(targetCoords.x1, targetCoords.x2);
        const sLen = Math.max(1, sMaxX - sMinX);
        const targetY = targetCoords.y1;
        const otherY = sp.kind === 'h-top' ? yBot : yTop;

        const match = rawExternalSegs.find((seg) => {
          if (seg.used || seg.orientation !== 'h') return false;
          if (Math.abs(seg.avgY - targetY) > 68) return false;
          if (Math.abs(seg.avgY - targetY) > Math.abs(seg.avgY - otherY) + 8) return false;
          const wMinX = Math.min(seg.x1, seg.x2);
          const wMaxX = Math.max(seg.x1, seg.x2);
          const overlap = Math.max(0, Math.min(sMaxX, wMaxX) - Math.max(sMinX, wMinX));
          return overlap >= Math.min(18, sLen * 0.25);
        });

        if (match) {
          match.used = true;
          matchedOriginalWireIds.add(match.stroke.id);
          const wireId = `st-wire-ex-${Date.now()}-${sp.id}-${Math.random().toString(36).slice(2, 5)}`;
          sp.existingStrokeId = wireId;
          matchedWireStrokes.push({
            id: wireId,
            tool: 'pen',
            penType: match.stroke.penType,
            lineStyle: match.stroke.lineStyle || 'solid',
            color: match.stroke.color || '#111827',
            width: match.stroke.width || 2.0,
            opacity: match.stroke.opacity ?? 1,
            layerId: match.stroke.layerId || defaultLayerId,
            isShape: true,
            shapeType: 'line',
            points: [
              { x: targetCoords.x1, y: targetCoords.y1, pressure: 0.7 },
              {
                x: targetCoords.x2,
                y: targetCoords.y2,
                cx: (targetCoords.x1 + targetCoords.x2) / 2,
                cy: (targetCoords.y1 + targetCoords.y2) / 2,
                pressure: 0.7,
              },
            ],
          });
        }
      } else {
        const targetX = targetCoords.x1;
        const otherX = sp.kind === 'v-left' ? xRight : xLeft;
        const sMinY = Math.min(targetCoords.y1, targetCoords.y2);
        const sMaxY = Math.max(targetCoords.y1, targetCoords.y2);
        const sLen = Math.max(1, sMaxY - sMinY);

        const match = rawExternalSegs.find((seg) => {
          if (seg.used || seg.orientation !== 'v') return false;
          if (Math.abs(seg.avgX - targetX) > 68) return false;
          if (!isVerticalInternalBar && Math.abs(seg.avgX - targetX) > Math.abs(seg.avgX - otherX) + 8) return false;
          const wMinY = Math.min(seg.y1, seg.y2);
          const wMaxY = Math.max(seg.y1, seg.y2);
          const overlap = Math.max(0, Math.min(sMaxY, wMaxY) - Math.max(sMinY, wMinY));
          return overlap >= Math.min(20, sLen * 0.25);
        });

        if (match) {
          match.used = true;
          matchedOriginalWireIds.add(match.stroke.id);
          if (sp.kind === 'v-left' && !hasExplicitSwitchInCircuit) {
            const swStartY = yTop + leftSwitchTopYOffset;
            const swYCenter = (swStartY + yBot) / 2;
            const swHalfGap = Math.min(21, Math.max(14, Math.abs(yBot - swStartY) * 0.18));
            const swYTop = Math.round(swYCenter - swHalfGap);
            const swYBot = Math.round(swYCenter + swHalfGap);
            const wMinY = Math.min(match.y1, match.y2);
            const wMaxY = Math.max(match.y1, match.y2);

            if (sp.id === 'v-left-top') {
              const wireIdTop = `st-wire-ex-${Date.now()}-left-top-${Math.random().toString(36).slice(2, 5)}`;
              sp.existingStrokeId = wireIdTop;
              matchedWireStrokes.push({
                id: wireIdTop,
                tool: 'pen',
                penType: match.stroke.penType,
                lineStyle: match.stroke.lineStyle || 'solid',
                color: match.stroke.color || '#111827',
                width: match.stroke.width || 2.0,
                opacity: match.stroke.opacity ?? 1,
                layerId: match.stroke.layerId || defaultLayerId,
                isShape: true,
                shapeType: 'line',
                points: [
                  { x: targetCoords.x1, y: yTop, pressure: 0.7 },
                  {
                    x: targetCoords.x1,
                    y: swYTop,
                    cx: targetCoords.x1,
                    cy: (yTop + swYTop) / 2,
                    pressure: 0.7,
                  },
                ],
              });
              if (wMaxY >= swYBot + 12) {
                const botSpan = spans.find((s: any) => s.id === 'v-left-bot');
                if (botSpan && !botSpan.existingStrokeId) {
                  const wireIdBot = `st-wire-ex-${Date.now()}-left-bot-${Math.random().toString(36).slice(2, 5)}`;
                  botSpan.existingStrokeId = wireIdBot;
                  matchedWireStrokes.push({
                    id: wireIdBot,
                    tool: 'pen',
                    penType: match.stroke.penType,
                    lineStyle: match.stroke.lineStyle || 'solid',
                    color: match.stroke.color || '#111827',
                    width: match.stroke.width || 2.0,
                    opacity: match.stroke.opacity ?? 1,
                    layerId: match.stroke.layerId || defaultLayerId,
                    isShape: true,
                    shapeType: 'line',
                    points: [
                      { x: targetCoords.x1, y: swYBot, pressure: 0.7 },
                      {
                        x: targetCoords.x1,
                        y: yBot,
                        cx: targetCoords.x1,
                        cy: (swYBot + yBot) / 2,
                        pressure: 0.7,
                      },
                    ],
                  });
                }
              }
            } else if (sp.id === 'v-left-bot') {
              const wireIdBot = `st-wire-ex-${Date.now()}-left-bot-${Math.random().toString(36).slice(2, 5)}`;
              sp.existingStrokeId = wireIdBot;
              matchedWireStrokes.push({
                id: wireIdBot,
                tool: 'pen',
                penType: match.stroke.penType,
                lineStyle: match.stroke.lineStyle || 'solid',
                color: match.stroke.color || '#111827',
                width: match.stroke.width || 2.0,
                opacity: match.stroke.opacity ?? 1,
                layerId: match.stroke.layerId || defaultLayerId,
                isShape: true,
                shapeType: 'line',
                points: [
                  { x: targetCoords.x1, y: swYBot, pressure: 0.7 },
                  {
                    x: targetCoords.x1,
                    y: yBot,
                    cx: targetCoords.x1,
                    cy: (swYBot + yBot) / 2,
                    pressure: 0.7,
                  },
                ],
              });
              if (wMinY <= swYTop - 12) {
                const topSpan = spans.find((s: any) => s.id === 'v-left-top');
                if (topSpan && !topSpan.existingStrokeId) {
                  const wireIdTop = `st-wire-ex-${Date.now()}-left-top-${Math.random().toString(36).slice(2, 5)}`;
                  topSpan.existingStrokeId = wireIdTop;
                  matchedWireStrokes.push({
                    id: wireIdTop,
                    tool: 'pen',
                    penType: match.stroke.penType,
                    lineStyle: match.stroke.lineStyle || 'solid',
                    color: match.stroke.color || '#111827',
                    width: match.stroke.width || 2.0,
                    opacity: match.stroke.opacity ?? 1,
                    layerId: match.stroke.layerId || defaultLayerId,
                    isShape: true,
                    shapeType: 'line',
                    points: [
                      { x: targetCoords.x1, y: yTop, pressure: 0.7 },
                      {
                        x: targetCoords.x1,
                        y: swYTop,
                        cx: targetCoords.x1,
                        cy: (yTop + swYTop) / 2,
                        pressure: 0.7,
                      },
                    ],
                  });
                }
              }
            } else {
              const wireIdTop = `st-wire-ex-${Date.now()}-left-top-${Math.random().toString(36).slice(2, 5)}`;
              const wireIdBot = `st-wire-ex-${Date.now()}-left-bot-${Math.random().toString(36).slice(2, 5)}`;
              sp.existingStrokeId = wireIdTop;
              matchedWireStrokes.push({
                id: wireIdTop,
                tool: 'pen',
                penType: match.stroke.penType,
                lineStyle: match.stroke.lineStyle || 'solid',
                color: match.stroke.color || '#111827',
                width: match.stroke.width || 2.0,
                opacity: match.stroke.opacity ?? 1,
                layerId: match.stroke.layerId || defaultLayerId,
                isShape: true,
                shapeType: 'line',
                points: [
                  { x: targetCoords.x1, y: yTop, pressure: 0.7 },
                  {
                    x: targetCoords.x1,
                    y: swYTop,
                    cx: targetCoords.x1,
                    cy: (yTop + swYTop) / 2,
                    pressure: 0.7,
                  },
                ],
              });
              matchedWireStrokes.push({
                id: wireIdBot,
                tool: 'pen',
                penType: match.stroke.penType,
                lineStyle: match.stroke.lineStyle || 'solid',
                color: match.stroke.color || '#111827',
                width: match.stroke.width || 2.0,
                opacity: match.stroke.opacity ?? 1,
                layerId: match.stroke.layerId || defaultLayerId,
                isShape: true,
                shapeType: 'line',
                points: [
                  { x: targetCoords.x1, y: swYBot, pressure: 0.7 },
                  {
                    x: targetCoords.x1,
                    y: yBot,
                    cx: targetCoords.x1,
                    cy: (swYBot + yBot) / 2,
                    pressure: 0.7,
                  },
                ],
              });
            }
          } else {
            const isParVmMatched = sp.id.startsWith('par-vm-');
            const wireId = `st-wire-ex-${Date.now()}-${sp.id.replace(/[^a-zA-Z0-9_-]/g, '')}-${Math.random().toString(36).slice(2, 5)}`;
            sp.existingStrokeId = wireId;
            matchedWireStrokes.push({
              id: wireId,
              tool: 'pen',
              penType: match.stroke.penType,
              lineStyle: match.stroke.lineStyle || 'solid',
              color: match.stroke.color || '#111827',
              width: isParVmMatched
                ? Math.max(1.5, (match.stroke.width || 2.0) * 0.85)
                : match.stroke.width || 2.0,
              opacity: isParVmMatched ? 0.38 : match.stroke.opacity ?? 1,
              layerId: match.stroke.layerId || defaultLayerId,
              isShape: true,
              shapeType: 'line',
              points: [
                { x: targetCoords.x1, y: targetCoords.y1, pressure: 0.7 },
                {
                  x: targetCoords.x2,
                  y: targetCoords.y2,
                  cx: (targetCoords.x1 + targetCoords.x2) / 2,
                  cy: (targetCoords.y1 + targetCoords.y2) / 2,
                  pressure: 0.7,
                },
              ],
            });
          }
        }
      }
    }

    const validSims = getValidCircuitSims(pageForSimLookup);
    const allReplacedIds = new Set<string>([
      ...expandedIdSet,
      ...matchedOriginalWireIds,
      ...(extraReplaceIds ? Array.from(extraReplaceIds) : []),
      ...(completionHandRec.changed ? completionHandRec.removedStrokeIds : []),
    ]);
    const matchingExisting = validSims.find((sim) => {
      const overlap = sim.strokeIds.filter((id) => allReplacedIds.has(id)).length;
      return overlap >= Math.max(1, Math.min(sim.strokeIds.length, allReplacedIds.size) * 0.4);
    });
    const targetSimId =
      matchingExisting?.id || `sim-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const targetSimName = matchingExisting?.name || getNextDefaultSimName(pageForSimLookup);

    const newSubStrokes = [...shiftedCompStrokes, ...matchedWireStrokes];
    const newSubIds = newSubStrokes.map((s) => s.id);

    updateActivePage((page) => {
      const nextStrokes: StrokeObject[] = [];
      let inserted = false;
      for (const s of page.strokes) {
        if (allReplacedIds.has(s.id)) {
          if (!inserted) {
            nextStrokes.push(...newSubStrokes);
            inserted = true;
          }
          continue;
        }
        nextStrokes.push(s);
      }
      if (!inserted) {
        nextStrokes.push(...newSubStrokes);
      }

      const curValid = getValidCircuitSims(page);
      const nextSims = matchingExisting
        ? curValid.map((sim) =>
            sim.id === matchingExisting.id
              ? {
                  ...sim,
                  strokeIds: newSubIds,
                  rawStrokesBackup: matchingExisting.rawStrokesBackup || rawStrokesBackup,
                }
              : sim
          )
        : [
            ...curValid,
            {
              id: targetSimId,
              name: targetSimName,
              strokeIds: newSubIds,
              rawStrokesBackup,
            },
          ];

      return {
        ...page,
        strokes: nextStrokes,
        texts:
          completionRemoveTextSet.size > 0
            ? (page.texts || []).filter((t) => !completionRemoveTextSet.has(t.id))
            : page.texts,
        circuitSims: nextSims,
        activeCircuitSimId: targetSimId,
      };
    }, false);

    setSelectedStrokeIds([]);
    setSelectedImageId(null);
    setSelectedImageIds([]);
    setActiveNodeStrokeId(null);
    setIsSimulating(false);

    setCircuitProposal({
      pageId: activePage.id,
      simId: targetSimId,
      simName: targetSimName,
      wireColor,
      wireWidth,
      wireLineStyle,
      wirePenSubType,
      wireOpacity,
      xLeft,
      xRight,
      yTop,
      yBot,
      topRightYOffset,
      botRightYOffset,
      leftSwitchTopYOffset,
      initialYTop: yTop,
      initialYBot: yBot,
      minCompLeftX,
      maxCompRightX,
      componentStrokeIds: shiftedCompStrokes.map((s) => s.id),
      topCompStrokeIds: [
        ...topComps.flatMap((c) => c.strokeIds),
        ...computedParallelBranches.filter((pb) => pb.isTopRow).flatMap((pb) => pb.vmStrokeIds),
      ],
      botCompStrokeIds: [
        ...botComps.flatMap((c) => c.strokeIds),
        ...computedParallelBranches.filter((pb) => !pb.isTopRow).flatMap((pb) => pb.vmStrokeIds),
      ],
      rightCompStrokeIds: rightComps.flatMap((c) => c.strokeIds),
      leftCompStrokeIds: leftComps.flatMap((c) => c.strokeIds),
      spans,
      rawStrokesBackup: matchingExisting?.rawStrokesBackup || rawStrokesBackup,
      layerId: defaultLayerId,
      preProposalPageSnapshot: preProposalContext.pageSnapshot,
      preProposalSelectedStrokeIds: preProposalContext.selectedStrokeIds,
      preProposalIsSimulating: preProposalContext.isSimulating,
      preProposalSimCircuitSwitchClosed: preProposalContext.simCircuitSwitchClosed,
    });

    showToast(
      '✨ Πρόταση Ολοκλήρωσης: Σύρε τους 4 κόμβους γωνίας για ρύθμιση καλωδίων ή πάτα «✓ Αποδοχή»!'
    );
  };

  const acceptCircuitCompletionProposal = () => {
    if (!circuitProposal) return;
    const prop = circuitProposal;

    const hasExplicitSwitch = prop.componentStrokeIds.some((id: string) => {
      const st = activePage.strokes.find((s) => s.id === id);
      return (
        st?.shapeType === 'switch' ||
        Boolean(st?.groupId && st.groupId.startsWith('switch-'))
      );
    });

    const createdWires: StrokeObject[] = [];
    for (const sp of prop.spans) {
      if (sp.existingStrokeId) continue;
      const c = evalCircuitProposalSpan(prop, sp);
      if (Math.hypot(c.x2 - c.x1, c.y2 - c.y1) < 4) continue;

      if (sp.id === 'v-left' && !hasExplicitSwitch) {
        const swStartY = prop.yTop + (prop.leftSwitchTopYOffset || 0);
        const swYCenter = (swStartY + prop.yBot) / 2;
        const swHalfGap = Math.min(21, Math.max(14, Math.abs(prop.yBot - swStartY) * 0.18));
        const swYTop = Math.round(swYCenter - swHalfGap);
        const swYBot = Math.round(swYCenter + swHalfGap);

        if (swYTop - c.y1 >= 4) {
          createdWires.push({
            id: `st-wire-comp-${Date.now()}-left-top-${Math.random().toString(36).slice(2, 5)}`,
            tool: 'pen',
            penType: prop.wirePenSubType,
            lineStyle: prop.wireLineStyle || 'solid',
            color: prop.wireColor || '#111827',
            width: prop.wireWidth || 2.0,
            opacity: prop.wireOpacity ?? 1,
            layerId: prop.layerId,
            isShape: true,
            shapeType: 'line',
            points: [
              { x: Math.round(c.x1), y: Math.round(c.y1), pressure: 0.7 },
              {
                x: Math.round(c.x1),
                y: swYTop,
                cx: Math.round(c.x1),
                cy: Math.round((c.y1 + swYTop) / 2),
                pressure: 0.7,
              },
            ],
          });
        }

        if (c.y2 - swYBot >= 4) {
          createdWires.push({
            id: `st-wire-comp-${Date.now()}-left-bot-${Math.random().toString(36).slice(2, 5)}`,
            tool: 'pen',
            penType: prop.wirePenSubType,
            lineStyle: prop.wireLineStyle || 'solid',
            color: prop.wireColor || '#111827',
            width: prop.wireWidth || 2.0,
            opacity: prop.wireOpacity ?? 1,
            layerId: prop.layerId,
            isShape: true,
            shapeType: 'line',
            points: [
              { x: Math.round(c.x1), y: swYBot, pressure: 0.7 },
              {
                x: Math.round(c.x2),
                y: Math.round(c.y2),
                cx: Math.round(c.x1),
                cy: Math.round((swYBot + c.y2) / 2),
                pressure: 0.7,
              },
            ],
          });
        }
        continue;
      }

      if (sp.id === 'v-left-top' && !hasExplicitSwitch) {
        createdWires.push({
          id: `st-wire-comp-${Date.now()}-left-top-${Math.random().toString(36).slice(2, 5)}`,
          tool: 'pen',
          penType: prop.wirePenSubType,
          lineStyle: prop.wireLineStyle || 'solid',
          color: prop.wireColor || '#111827',
          width: prop.wireWidth || 2.0,
          opacity: prop.wireOpacity ?? 1,
          layerId: prop.layerId,
          isShape: true,
          shapeType: 'line',
          points: [
            { x: Math.round(c.x1), y: Math.round(c.y1), pressure: 0.7 },
            {
              x: Math.round(c.x1),
              y: Math.round(c.y2),
              cx: Math.round(c.x1),
              cy: Math.round((c.y1 + c.y2) / 2),
              pressure: 0.7,
            },
          ],
        });
        continue;
      }

      if (sp.id === 'v-left-bot' && !hasExplicitSwitch) {
        createdWires.push({
          id: `st-wire-comp-${Date.now()}-left-bot-${Math.random().toString(36).slice(2, 5)}`,
          tool: 'pen',
          penType: prop.wirePenSubType,
          lineStyle: prop.wireLineStyle || 'solid',
          color: prop.wireColor || '#111827',
          width: prop.wireWidth || 2.0,
          opacity: prop.wireOpacity ?? 1,
          layerId: prop.layerId,
          isShape: true,
          shapeType: 'line',
          points: [
            { x: Math.round(c.x1), y: Math.round(c.y1), pressure: 0.7 },
            {
              x: Math.round(c.x2),
              y: Math.round(c.y2),
              cx: Math.round(c.x1),
              cy: Math.round((c.y1 + c.y2) / 2),
              pressure: 0.7,
            },
          ],
        });
        continue;
      }

      const isParVmWire = sp.id.startsWith('par-vm-');
      createdWires.push({
        id: `st-wire-comp-${Date.now()}-${sp.id.replace(/[^a-zA-Z0-9_-]/g, '')}-${Math.random().toString(36).slice(2, 5)}`,
        tool: 'pen',
        penType: prop.wirePenSubType,
        lineStyle: prop.wireLineStyle || 'solid',
        color: prop.wireColor || '#111827',
        width: isParVmWire
          ? Math.max(1.5, (prop.wireWidth || 2.0) * 0.85)
          : prop.wireWidth || 2.0,
        opacity: isParVmWire ? 0.38 : prop.wireOpacity ?? 1,
        layerId: prop.layerId,
        isShape: true,
        shapeType: 'line',
        points: [
          { x: Math.round(c.x1), y: Math.round(c.y1), pressure: 0.7 },
          {
            x: Math.round(c.x2),
            y: Math.round(c.y2),
            cx: Math.round((c.x1 + c.x2) / 2),
            cy: Math.round((c.y1 + c.y2) / 2),
            pressure: 0.7,
          },
        ],
      });
    }

    const existingWireIds = prop.spans
      .map((sp: any) => sp.existingStrokeId)
      .filter((id: any): id is string => Boolean(id));
    const parVmExistingWireSet = new Set(
      prop.spans
        .filter((sp: any) => sp.id.startsWith('par-vm-') && sp.existingStrokeId)
        .map((sp: any) => sp.existingStrokeId!)
    );
    const allCircuitStrokeIds = [
      ...prop.componentStrokeIds,
      ...existingWireIds,
      ...createdWires.map((w) => w.id),
    ];
    const circuitIdSet = new Set(allCircuitStrokeIds);

    if (prop.preProposalPageSnapshot) {
      pushUndoSnapshot(prop.preProposalPageSnapshot);
    }

    updateActivePage((page) => {
      const combined = [...page.strokes, ...createdWires];
      const subStrokes = combined.filter((s) => circuitIdSet.has(s.id));
      const alignedSubStrokes = subStrokes.map((s) => {
        const isVmComp =
          s.shapeType === 'voltmeter' ||
          s.shapeType === 'voltmeter-needle' ||
          s.shapeType === 'voltmeter-label' ||
          Boolean(s.groupId && s.groupId.startsWith('voltmeter-')) ||
          parVmExistingWireSet.has(s.id) ||
          s.id.includes('par-vm-');
        if (isVmComp) {
          return { ...s, opacity: 0.38 };
        }
        return s;
      });
      const alignedIds = alignedSubStrokes.map((s) => s.id);

      const nextStrokes: StrokeObject[] = [];
      let inserted = false;
      for (const s of combined) {
        if (circuitIdSet.has(s.id)) {
          if (!inserted) {
            nextStrokes.push(...alignedSubStrokes);
            inserted = true;
          }
          continue;
        }
        nextStrokes.push(s);
      }
      if (!inserted) {
        nextStrokes.push(...alignedSubStrokes);
      }

      const curValid = getValidCircuitSims(page);
      const exists = curValid.some((s) => s.id === prop.simId);
      const nextSims: CircuitSimConfig[] = exists
        ? curValid.map((s) =>
            s.id === prop.simId
              ? {
                  ...s,
                  strokeIds: alignedIds,
                  switchClosed: typeof s.switchClosed === 'boolean' ? s.switchClosed : false,
                  flowDirection: s.flowDirection || 'electrons',
                  showElectrons: typeof s.showElectrons === 'boolean' ? s.showElectrons : true,
                  speedMultiplier: typeof s.speedMultiplier === 'number' ? s.speedMultiplier : 1.0,
                  showDarkWireTrack: typeof s.showDarkWireTrack === 'boolean' ? s.showDarkWireTrack : false,
                  componentMode: s.componentMode || 'pictorial',
                  rawStrokesBackup: prop.rawStrokesBackup || s.rawStrokesBackup,
                }
              : s
          )
        : [
            ...curValid,
            {
              id: prop.simId,
              name: prop.simName,
              strokeIds: alignedIds,
              switchClosed: false,
              flowDirection: 'electrons',
              showElectrons: true,
              speedMultiplier: 1.0,
              showDarkWireTrack: false,
              componentMode: 'pictorial',
              rawStrokesBackup: prop.rawStrokesBackup,
            },
          ];
      return {
        ...page,
        strokes: nextStrokes,
        circuitSims: nextSims,
        activeCircuitSimId: prop.simId,
      };
    }, !prop.preProposalPageSnapshot);

    setCircuitProposal(null);
    proposalOverlayHitRef.current = null;
    draggingProposalCornerRef.current = null;
    setSimCircuitSwitchClosed(false);
    setIsSimulating(true);
    setCircuitAlignFlashStart(performance.now());
    showToast(`✅ [${prop.simName}] Το κύκλωμα ολοκληρώθηκε! Πάτησε τον διακόπτη για ροή ρεύματος.`);
  };

  const cancelCircuitCompletionProposal = () => {
    const prop = circuitProposal;
    setCircuitProposal(null);
    proposalOverlayHitRef.current = null;
    draggingProposalCornerRef.current = null;
    if (prop && prop.pageId === activePage.id && prop.preProposalPageSnapshot) {
      const snap = clonePageFast(prop.preProposalPageSnapshot);
      updateActivePage(
        (page) => ({
          ...page,
          strokes: snap.strokes,
          texts: snap.texts,
          circuitSims: snap.circuitSims,
          activeCircuitSimId: snap.activeCircuitSimId,
        }),
        false
      );
      setSelectedStrokeIds(prop.preProposalSelectedStrokeIds || []);
      setIsSimulating(prop.preProposalIsSimulating ?? false);
      if (typeof prop.preProposalSimCircuitSwitchClosed === 'boolean') {
        setSimCircuitSwitchClosed(prop.preProposalSimCircuitSwitchClosed);
      }
    }
    showToast('✕ Η πρόταση ολοκλήρωσης ακυρώθηκε.');
  };

  const handleConvertActiveCircuitMode = (targetMode: 'pictorial' | 'schematic') => {
    const activeSim = getActiveCircuitSim(activePage);
    if (!activeSim) {
      showToast('🎯 Επιλέξτε πρώτα ένα κύκλωμα με το Λάσο!');
      return;
    }

    // If a circuit completion proposal ("✓ Αποδοχή / ✕ Ακύρωση") is active on this page,
    // convert its components and immediately recompute the proposal spans (including the bulb's right-terminal vertical step!)
    if (circuitProposal && circuitProposal.pageId === activePage.id) {
      const prop = circuitProposal;
      const oldCompIdSet = new Set(prop.componentStrokeIds);
      const oldCompStrokes = activePage.strokes.filter((s) => oldCompIdSet.has(s.id));
      if (oldCompStrokes.length > 0) {
        const convertedOnly = convertCircuitComponents(
          oldCompStrokes,
          undefined,
          targetMode
        ).strokes;
        const rawComps = getCircuitComponentsWithTerminals(convertedOnly);
        if (rawComps.length > 0) {
          const parallelSpanSet = prop.spans.filter((sp: any) => sp.id.startsWith('par-vm-'));
          const hasParallelSpans = parallelSpanSet.length > 0;
          const propRightCompSet = new Set(prop.rightCompStrokeIds || []);
          const propLeftCompSet = new Set(prop.leftCompStrokeIds || []);
          const isRightComp = (c: typeof rawComps[0]) =>
            c.strokeIds.some((sid) => propRightCompSet.has(sid)) ||
            (Math.abs(c.cx - prop.xRight) < Math.abs(c.cx - (prop.xLeft + prop.xRight) / 2) &&
              c.cy > prop.yTop + 20 &&
              c.cy < prop.yBot - 20);
          const isLeftComp = (c: typeof rawComps[0]) =>
            c.strokeIds.some((sid) => propLeftCompSet.has(sid)) ||
            (Math.abs(c.cx - prop.xLeft) < Math.abs(c.cx - (prop.xLeft + prop.xRight) / 2) &&
              c.cy > prop.yTop + 20 &&
              c.cy < prop.yBot - 20);

          const dyBySid = new Map<string, number>();
          const dxBySid = new Map<string, number>();
          const topCompKeys = new Set<string>();
          const parallelVmKeys = new Set<string>();
          const topRawList: typeof rawComps = [];
          const botRawList: typeof rawComps = [];
          const rightRawList: typeof rawComps = [];
          const leftRawList: typeof rawComps = [];

          for (const c of rawComps) {
            if (hasParallelSpans && c.kind === 'voltmeter') {
              parallelVmKeys.add(c.key);
              const isTop =
                Math.abs(c.cy - prop.yTop) <= Math.abs(c.cy - prop.yBot);
              if (isTop) topCompKeys.add(c.key);
              continue;
            }
            if (isRightComp(c)) {
              rightRawList.push(c);
              continue;
            }
            if (isLeftComp(c)) {
              leftRawList.push(c);
              continue;
            }
            const refY =
              c.kind === 'ammeter' || c.kind === 'voltmeter'
                ? (c.circleCy ?? c.cy)
                : c.leftTerm.y;
            const isTop =
              Math.abs(refY - prop.yTop) <= Math.abs(refY - prop.yBot);
            if (isTop) {
              topCompKeys.add(c.key);
              topRawList.push(c);
            } else {
              botRawList.push(c);
            }
          }
          topRawList.sort((a, b) => a.cx - b.cx);
          botRawList.sort((a, b) => a.cx - b.cx);
          rightRawList.sort((a, b) => a.cy - b.cy);
          leftRawList.sort((a, b) => a.cy - b.cy);

          const chainRowY = (list: typeof rawComps, startY: number) => {
            let curY = startY;
            for (const c of list) {
              const refY =
                c.kind === 'ammeter' || c.kind === 'voltmeter'
                  ? (c.circleCy ?? c.cy)
                  : c.leftTerm.y;
              const dy = curY - refY;
              for (const sid of c.strokeIds) dyBySid.set(sid, dy);
              curY += c.rightTerm.y - c.leftTerm.y;
            }
          };
          chainRowY(topRawList, prop.yTop);
          chainRowY(botRawList, prop.yBot);

          for (const c of rightRawList) {
            const dx = prop.xRight - c.cx;
            for (const sid of c.strokeIds) dxBySid.set(sid, dx);
          }
          for (const c of leftRawList) {
            const dx = prop.xLeft - c.cx;
            for (const sid of c.strokeIds) dxBySid.set(sid, dx);
          }

          const alignedCompStrokes = convertedOnly.map((s) => {
            const dy = dyBySid.get(s.id) || 0;
            const dx = dxBySid.get(s.id) || 0;
            if (Math.abs(dy) < 0.25 && Math.abs(dx) < 0.25) return s;
            return {
              ...s,
              circuitBox: s.circuitBox
                ? {
                    ...s.circuitBox,
                    cx: s.circuitBox.cx + dx,
                    termY: s.circuitBox.termY + dy,
                  }
                : undefined,
              points: s.points.map((pt) => ({
                ...pt,
                x: pt.x + dx,
                cx: pt.cx !== undefined ? pt.cx + dx : undefined,
                y: pt.y + dy,
                cy: pt.cy !== undefined ? pt.cy + dy : undefined,
              })),
            };
          });

          const finalComps = getCircuitComponentsWithTerminals(alignedCompStrokes);
          const finalMainComps = finalComps.filter((c) => !parallelVmKeys.has(c.key));
          const rightCompKeys = new Set(rightRawList.map((c) => c.key));
          const leftCompKeys = new Set(leftRawList.map((c) => c.key));
          const rightComps = finalMainComps
            .filter((c) => rightCompKeys.has(c.key))
            .sort((a, b) => a.cy - b.cy);
          const leftComps = finalMainComps
            .filter((c) => leftCompKeys.has(c.key))
            .sort((a, b) => a.cy - b.cy);
          const topComps = finalMainComps
            .filter((c) => topCompKeys.has(c.key) && !rightCompKeys.has(c.key) && !leftCompKeys.has(c.key))
            .sort((a, b) => a.cx - b.cx);
          const botComps = finalMainComps
            .filter((c) => !topCompKeys.has(c.key) && !rightCompKeys.has(c.key) && !leftCompKeys.has(c.key))
            .sort((a, b) => a.cx - b.cx);

          const topRightYOffset =
            topComps.length > 0
              ? Math.round(topComps[topComps.length - 1].rightTerm.y - prop.yTop)
              : 0;
          const botRightYOffset =
            botComps.length > 0
              ? Math.round(botComps[botComps.length - 1].rightTerm.y - prop.yBot)
              : 0;
          const horizComps = [...topComps, ...botComps];
          const minCompLeftX = Math.round(
            horizComps.length > 0
              ? Math.min(...horizComps.map((c) => c.leftTerm.x))
              : prop.xLeft + 30
          );
          const maxCompRightX = Math.round(
            horizComps.length > 0
              ? Math.max(...horizComps.map((c) => c.rightTerm.x))
              : prop.xRight - 30
          );

          const oldSpanById = new Map<string, any>(prop.spans.map((sp: any) => [sp.id, sp]));
          const nextSpans: typeof prop.spans = [];

          if (topComps.length === 0) {
            nextSpans.push({
              id: 'top-all',
              kind: 'h-top',
              yOffset: 0,
              existingStrokeId: oldSpanById.get('top-all')?.existingStrokeId,
            });
          } else {
            nextSpans.push({
              id: 'top-0',
              kind: 'h-top',
              fixedX2: Math.round(topComps[0].leftTerm.x),
              yOffset: Math.round(topComps[0].leftTerm.y - prop.yTop),
              existingStrokeId: oldSpanById.get('top-0')?.existingStrokeId,
            });
            for (let i = 0; i < topComps.length - 1; i++) {
              const midId = `top-mid-${i}`;
              nextSpans.push({
                id: midId,
                kind: 'h-top',
                fixedX1: Math.round(topComps[i].rightTerm.x),
                fixedX2: Math.round(topComps[i + 1].leftTerm.x),
                yOffset: Math.round(topComps[i].rightTerm.y - prop.yTop),
                existingStrokeId: oldSpanById.get(midId)?.existingStrokeId,
              });
            }
            nextSpans.push({
              id: 'top-last',
              kind: 'h-top',
              fixedX1: Math.round(topComps[topComps.length - 1].rightTerm.x),
              yOffset: topRightYOffset,
              existingStrokeId: oldSpanById.get('top-last')?.existingStrokeId,
            });
          }

          if (botComps.length === 0) {
            nextSpans.push({
              id: 'bot-all',
              kind: 'h-bot',
              yOffset: 0,
              existingStrokeId: oldSpanById.get('bot-all')?.existingStrokeId,
            });
          } else {
            nextSpans.push({
              id: 'bot-0',
              kind: 'h-bot',
              fixedX2: Math.round(botComps[0].leftTerm.x),
              yOffset: Math.round(botComps[0].leftTerm.y - prop.yBot),
              existingStrokeId: oldSpanById.get('bot-0')?.existingStrokeId,
            });
            for (let i = 0; i < botComps.length - 1; i++) {
              const midId = `bot-mid-${i}`;
              nextSpans.push({
                id: midId,
                kind: 'h-bot',
                fixedX1: Math.round(botComps[i].rightTerm.x),
                fixedX2: Math.round(botComps[i + 1].leftTerm.x),
                yOffset: Math.round(botComps[i].rightTerm.y - prop.yBot),
                existingStrokeId: oldSpanById.get(midId)?.existingStrokeId,
              });
            }
            nextSpans.push({
              id: 'bot-last',
              kind: 'h-bot',
              fixedX1: Math.round(botComps[botComps.length - 1].rightTerm.x),
              yOffset: botRightYOffset,
              existingStrokeId: oldSpanById.get('bot-last')?.existingStrokeId,
            });
          }

          if (leftComps.length === 0) {
            const hasExplicitSw = finalComps.some(
              (c) =>
                c.kind === 'switch' ||
                c.strokeIds.some((id) => {
                  const st = alignedCompStrokes.find((s) => s.id === id);
                  return (
                    st?.shapeType === 'switch' ||
                    Boolean(st?.groupId && st.groupId.startsWith('switch-'))
                  );
                })
            );
            if (!hasExplicitSw) {
              const swYCenter = (prop.yTop + prop.yBot) / 2;
              const swHalfGap = Math.min(21, Math.max(14, Math.abs(prop.yBot - prop.yTop) * 0.18));
              const swYTop = Math.round(swYCenter - swHalfGap);
              const swYBot = Math.round(swYCenter + swHalfGap);
              nextSpans.push({
                id: 'v-left-top',
                kind: 'v-left',
                fixedY2: swYTop,
                existingStrokeId: oldSpanById.get('v-left-top')?.existingStrokeId || oldSpanById.get('v-left')?.existingStrokeId,
              });
              nextSpans.push({
                id: 'v-left-bot',
                kind: 'v-left',
                fixedY1: swYBot,
                existingStrokeId: oldSpanById.get('v-left-bot')?.existingStrokeId,
              });
            } else {
              nextSpans.push({
                id: 'v-left',
                kind: 'v-left',
                existingStrokeId: oldSpanById.get('v-left')?.existingStrokeId,
              });
            }
          } else {
            const firstLcTopY = Math.round(
              leftComps[0].orientation === 'v'
                ? Math.min(leftComps[0].leftTerm.y, leftComps[0].rightTerm.y)
                : leftComps[0].cy - (leftComps[0].circleR ?? 20)
            );
            nextSpans.push({
              id: 'v-left-0',
              kind: 'v-left',
              fixedY2: firstLcTopY,
              existingStrokeId: oldSpanById.get('v-left-0')?.existingStrokeId,
            });
            for (let i = 0; i < leftComps.length - 1; i++) {
              const midId = `v-left-mid-${i}`;
              const curBotY = Math.round(
                leftComps[i].orientation === 'v'
                  ? Math.max(leftComps[i].leftTerm.y, leftComps[i].rightTerm.y)
                  : leftComps[i].cy + (leftComps[i].circleR ?? 20)
              );
              const nextTopY = Math.round(
                leftComps[i + 1].orientation === 'v'
                  ? Math.min(leftComps[i + 1].leftTerm.y, leftComps[i + 1].rightTerm.y)
                  : leftComps[i + 1].cy - (leftComps[i + 1].circleR ?? 20)
              );
              nextSpans.push({
                id: midId,
                kind: 'v-left',
                fixedY1: curBotY,
                fixedY2: nextTopY,
                existingStrokeId: oldSpanById.get(midId)?.existingStrokeId,
              });
            }
            const lastLcBotY = Math.round(
              leftComps[leftComps.length - 1].orientation === 'v'
                ? Math.max(leftComps[leftComps.length - 1].leftTerm.y, leftComps[leftComps.length - 1].rightTerm.y)
                : leftComps[leftComps.length - 1].cy + (leftComps[leftComps.length - 1].circleR ?? 20)
            );
            nextSpans.push({
              id: 'v-left-last',
              kind: 'v-left',
              fixedY1: lastLcBotY,
              existingStrokeId: oldSpanById.get('v-left-last')?.existingStrokeId,
            });
          }

          if (rightComps.length === 0) {
            nextSpans.push({
              id: 'v-right',
              kind: 'v-right',
              existingStrokeId: oldSpanById.get('v-right')?.existingStrokeId,
            });
          } else {
            const firstRcTopY = Math.round(
              rightComps[0].orientation === 'v'
                ? Math.min(rightComps[0].leftTerm.y, rightComps[0].rightTerm.y)
                : rightComps[0].cy - (rightComps[0].circleR ?? 20)
            );
            nextSpans.push({
              id: 'v-right-0',
              kind: 'v-right',
              fixedY2: firstRcTopY,
              existingStrokeId: oldSpanById.get('v-right-0')?.existingStrokeId,
            });
            for (let i = 0; i < rightComps.length - 1; i++) {
              const midId = `v-right-mid-${i}`;
              const curBotY = Math.round(
                rightComps[i].orientation === 'v'
                  ? Math.max(rightComps[i].leftTerm.y, rightComps[i].rightTerm.y)
                  : rightComps[i].cy + (rightComps[i].circleR ?? 20)
              );
              const nextTopY = Math.round(
                rightComps[i + 1].orientation === 'v'
                  ? Math.min(rightComps[i + 1].leftTerm.y, rightComps[i + 1].rightTerm.y)
                  : rightComps[i + 1].cy - (rightComps[i + 1].circleR ?? 20)
              );
              nextSpans.push({
                id: midId,
                kind: 'v-right',
                fixedY1: curBotY,
                fixedY2: nextTopY,
                existingStrokeId: oldSpanById.get(midId)?.existingStrokeId,
              });
            }
            const lastRcBotY = Math.round(
              rightComps[rightComps.length - 1].orientation === 'v'
                ? Math.max(rightComps[rightComps.length - 1].leftTerm.y, rightComps[rightComps.length - 1].rightTerm.y)
                : rightComps[rightComps.length - 1].cy + (rightComps[rightComps.length - 1].circleR ?? 20)
            );
            nextSpans.push({
              id: 'v-right-last',
              kind: 'v-right',
              fixedY1: lastRcBotY,
              existingStrokeId: oldSpanById.get('v-right-last')?.existingStrokeId,
            });
          }

          for (const psp of parallelSpanSet) {
            nextSpans.push({ ...psp });
          }

          const nextProp: NonNullable<typeof circuitProposal> = {
            ...prop,
            topRightYOffset,
            botRightYOffset,
            minCompLeftX,
            maxCompRightX,
            componentStrokeIds: alignedCompStrokes.map((s) => s.id),
            topCompStrokeIds: finalComps
              .filter((c) => topCompKeys.has(c.key))
              .flatMap((c) => c.strokeIds),
            botCompStrokeIds: finalComps
              .filter((c) => !topCompKeys.has(c.key) && !rightCompKeys.has(c.key) && !leftCompKeys.has(c.key))
              .flatMap((c) => c.strokeIds),
            rightCompStrokeIds: rightComps.flatMap((c) => c.strokeIds),
            leftCompStrokeIds: leftComps.flatMap((c) => c.strokeIds),
            spans: nextSpans,
          };

          const spanCoordMap = new Map<
            string,
            { x1: number; y1: number; x2: number; y2: number }
          >();
          for (const sp of nextSpans) {
            if (sp.existingStrokeId) {
              spanCoordMap.set(sp.existingStrokeId, evalCircuitProposalSpan(nextProp, sp));
            }
          }

          const newSimStrokeIds = [
            ...alignedCompStrokes.map((s) => s.id),
            ...nextSpans
              .map((sp: any) => sp.existingStrokeId)
              .filter((id: any): id is string => Boolean(id)),
          ];

          updateActivePage((page) => {
            const nextStrokes: StrokeObject[] = [];
            let inserted = false;
            for (const s of page.strokes) {
              if (oldCompIdSet.has(s.id)) {
                if (!inserted) {
                  nextStrokes.push(...alignedCompStrokes);
                  inserted = true;
                }
                continue;
              }
              const updatedWireCoords = spanCoordMap.get(s.id);
              if (updatedWireCoords) {
                nextStrokes.push({
                  ...s,
                  points: [
                    { x: updatedWireCoords.x1, y: updatedWireCoords.y1, pressure: 0.7 },
                    {
                      x: updatedWireCoords.x2,
                      y: updatedWireCoords.y2,
                      cx: (updatedWireCoords.x1 + updatedWireCoords.x2) / 2,
                      cy: (updatedWireCoords.y1 + updatedWireCoords.y2) / 2,
                      pressure: 0.7,
                    },
                  ],
                });
                continue;
              }
              nextStrokes.push(s);
            }
            if (!inserted) {
              nextStrokes.push(...alignedCompStrokes);
            }
            const curValid = getValidCircuitSims(page);
            const nextSims = curValid.map((sim) =>
              sim.id === prop.simId ? { ...sim, strokeIds: newSimStrokeIds, componentMode: targetMode } : sim
            );
            return {
              ...page,
              strokes: nextStrokes,
              circuitSims: nextSims,
            };
          }, false);

          setCircuitProposal(nextProp);
          setSelectedStrokeIds([]);
          showToast(
            targetMode === 'pictorial'
              ? `🔋💡 [${activeSim.name}] Σχήματα: Μπαταρία, Λαμπτήρες & Φτερωτή!`
              : `⚡〰️ [${activeSim.name}] Σύμβολα: Πηγή Τάσης & Αντιστάτες!`
          );
          return;
        }
      }
    }

    updateActivePage((page) => {
      const updatedPage = runScopedCircuitOperationOnPage(
        page,
        (sub) => convertCircuitComponents(sub, undefined, targetMode).strokes,
        activeSim.id
      );
      return {
        ...updatedPage,
        circuitSims: (updatedPage.circuitSims || []).map((cs) =>
          cs.id === activeSim.id ? { ...cs, componentMode: targetMode } : cs
        ),
      };
    });
    setSelectedStrokeIds([]);
    showToast(
      targetMode === 'pictorial'
        ? `🔋💡 [${activeSim.name}] Σχήματα: Μπαταρία, Λαμπτήρες & Φτερωτή!`
        : `⚡〰️ [${activeSim.name}] Σύμβολα: Πηγή Τάσης & Αντιστάτες!`
    );
  };

  // ============================================================================
  // 60FPS / 120FPS INTERACTIVE CIRCUIT SIMULATION OVERLAY ENGINE

  return {
    handleStartCircuitCompletion,
    acceptCircuitCompletionProposal,
    cancelCircuitCompletionProposal,
    handleConvertActiveCircuitMode,
  };
}
