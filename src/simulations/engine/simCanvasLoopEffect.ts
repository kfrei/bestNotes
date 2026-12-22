import type React from "react";
import { CircuitSimConfig, StrokeObject, getEffectivePaperColor, isDarkPaperColor } from "../../types/note";
import { analyzeCircuitForSimulation, getActiveCircuitSim, getHeatSimulationWorldBounds, getSimExpandedStrokeSet, getValidCircuitSims, isHeatSimulationVisuallyActive, renderHeatSimulation } from "..";
import { getNaturalOuterOrbitRadiusPx } from "../../utils/periodicTableData";
import { markSimLoopStopped, recordSimFrameSample } from "../../utils/perfTelemetry";
import { renderAtomSimOverlay } from "../modules/atoms/renderAtomOverlay";
import { renderForceSimOverlay } from "../modules/forces/renderForceOverlay";
import { isHookeGraphDotPulseActive, renderSpringSimOverlay } from "../modules/springs/renderSpringOverlay";
import { isHookeMultiSpringPage } from "../../features/livePdf/hookeLivePdfLock";
import type { AtomSimConfig, NotePage, Notebook } from "../../types/note";
import { tc } from "../../i18n/canvasLocale";

export interface runSimCanvasLoopEffectCtx {
  activePageLiveForSimRef: React.MutableRefObject<NotePage>;
  activeNotebook: Notebook;
  getStrokeBounds: (stroke: StrokeObject) => { minX: number; minY: number; maxX: number; maxY: number };
  getValidAtomSims: (page: NotePage) => AtomSimConfig[];
  [key: string]: any;
}

export function runSimCanvasLoopEffect(effectCtx: runSimCanvasLoopEffectCtx): void | (() => void) {
  const {
    activeChemCorrectionRef,
    activeNotebook,
    activePageIndexLiveRef,
    activePageLiveForSimRef,
    atomOverlayHitRef,
    atomReactionAnim,
    atomReactionAnimRef,
    autoSwitchHitRef,
    autoSwitchHitsRef,
    buildSpringQuadCorners,
    circuitAlignFlashStart,
    circuitProposal,
    computeEquilibriumLengthPx,
    draggingAtomHandleRef,
    draggingForceHandleRef,
    draggingProposalCornerRef,
    draggingSpringAmpHandleRef,
    draggingSpringGraphRef,
    draggingSpringGraphResizeRef,
    draggingSpringMassRef,
    drawStrokeOnContext,
    editingReactionSimIdRef,
    evalCircuitProposalSpan,
    forceOverlayHitRef,
    forceSimAnim,
    forceSimAnimRef,
    getActiveForceSim,
    getActiveSpringSim,
    getCircuitGlowSprites,
    getCombinedHookeRowsForPage,
    getPageTopOffset,
    getSpringTerminalsAndWidthVec,
    getStrokeBounds,
    getValidAtomSims,
    getWeightChainIds,
    heatSimLastFrameRef,
    heatSimLiveRef,
    heatSimSpeed,
    heatStopwatchLiveMsRef,
    heatStopwatchRunning,
    hookeLineAnim,
    isForceSimAtIntegerValues,
    isHeatSelectTool,
    isLassoTool,
    isLivePdfMode,
    isNearExactInt,
    isSimulating,
    isSpringPaused,
    isSpringSimulating,
    isTvReceiverMode,
    lastHeatIdlePageIdRef,
    lastHeatIdleSigRef,
    lastSpringRenderedDispRef,
    livePdfSimButtonsRef,
    mathGraphHandImgObjRef,
    mol3DAutoYawRef,
    pageHeight,
    pageWidth,
    panRef,
    pendulumPhysRef,
    prevSimDirtyRectRef,
    proposalOverlayHitRef,
    recent3DMoleculesRef,
    selectedHookeSpringId,
    selectedReactionSimIdRef,
    selectedSpringGraphKey,
    selectedSpringGraphKeys,
    setAtomReactionAnim,
    setCircuitAlignFlashStart,
    setForceSimAnim,
    setHookeLineAnim,
    setSpringPhaseShiftAnim,
    setSpringSettleAnim,
    showHeatStopwatch,
    showPendulumStopwatch,
    showSimulationPanel,
    simActiveCategory,
    simAnimOriginMsRef,
    simCanvasDirtyRef,
    simCanvasLastElRef,
    simCanvasRef,
    simCircuitSwitchClosed,
    simFlowDirection,
    simShowDarkWireTrack,
    simShowElectrons,
    simSpeedMultiplier,
    springOverlayHitRef,
    springPhaseShiftAnim,
    springSettleAnim,
    springSettleAnimRef,
    springSimElapsedRef,
    springSimLastFrameTimeRef,
    syncRulerPointerDomReadout,
    triggerForceSimStep,
    viewMode,
    wakeSimCanvasImplRef,
    workspaceRef,
    zoomRef,
    CANVAS_DPR
  } = effectCtx;

    const activePage = activePageLiveForSimRef.current;
    const canvas = simCanvasRef.current;
    if (!canvas) {
      wakeSimCanvasImplRef.current = null;
      autoSwitchHitRef.current = null;
      proposalOverlayHitRef.current = null;
      springOverlayHitRef.current = null;
      forceOverlayHitRef.current = null;
      atomOverlayHitRef.current = null;
      livePdfSimButtonsRef.current = [];
      return;
    }
    if (lastHeatIdlePageIdRef.current !== activePage.id) {
      lastHeatIdlePageIdRef.current = activePage.id;
      lastHeatIdleSigRef.current = '';
    }
    if (simCanvasLastElRef.current !== canvas) {
      simCanvasLastElRef.current = canvas;
      simCanvasDirtyRef.current = false;
      prevSimDirtyRectRef.current = null;
      lastHeatIdleSigRef.current = '';
    }

    // Strict active-view gate: NEVER run simulation RAF loops while in Library or Landing view!
    if (viewMode !== 'editor') {
      if (simCanvasDirtyRef.current) {
        const clearCtx = canvas.getContext('2d');
        if (clearCtx) {
          clearCtx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);
          clearCtx.clearRect(0, 0, canvas.width / CANVAS_DPR, canvas.height / CANVAS_DPR);
        }
        simCanvasDirtyRef.current = false;
        prevSimDirtyRectRef.current = null;
      }
      return;
    }

    const activeSim = getActiveCircuitSim(activePage);
    const activeSpringSim = getActiveSpringSim(activePage);
    const activeForceSim = getActiveForceSim(activePage);
    const pageAtomSims = getValidAtomSims(activePage);
    const pageHeatSims = activePage.heatSims || [];
    const isSimModeActive = showSimulationPanel || isSimulating || isSpringSimulating;
    const hasHeatOverlay =
      pageHeatSims.length > 0 ||
      (showSimulationPanel && simActiveCategory === 'heat');
    const hasAtomOverlay =
      pageAtomSims.length > 0 ||
      atomReactionAnim !== null ||
      draggingAtomHandleRef.current !== null;
    const hasForceOverlay =
      Boolean(activeForceSim) ||
      forceSimAnim !== null ||
      draggingForceHandleRef.current !== null;
    const hasSpringOverlay =
      Boolean(activeSpringSim) ||
      Boolean(springSettleAnim?.springStrokeId) ||
      springSettleAnim !== null ||
      springPhaseShiftAnim !== null ||
      draggingSpringMassRef.current !== null ||
      draggingSpringAmpHandleRef.current !== null ||
      draggingSpringGraphResizeRef.current !== null ||
      draggingSpringGraphRef.current !== null;
    const hasAlignFlash = circuitAlignFlashStart !== null;
    const hasProposal = circuitProposal !== null && circuitProposal.pageId === activePage.id;
    const hasAnySimInLivePdf =
      isLivePdfMode &&
      (Boolean(activeSim) ||
        Boolean(activeSpringSim) ||
        Boolean(activeForceSim) ||
        pageAtomSims.length > 0 ||
        pageHeatSims.length > 0);
    if (
      !hasAnySimInLivePdf &&
      !hasProposal &&
      !hasSpringOverlay &&
      !hasForceOverlay &&
      !hasAtomOverlay &&
      !hasHeatOverlay &&
      ((!isSimulating && !hasAlignFlash) || !activeSim)
    ) {
      autoSwitchHitRef.current = null;
      proposalOverlayHitRef.current = null;
      springOverlayHitRef.current = null;
      forceOverlayHitRef.current = null;
      atomOverlayHitRef.current = null;
      livePdfSimButtonsRef.current = [];
      if (simCanvasDirtyRef.current) {
        const clearCtx = canvas.getContext('2d');
        if (clearCtx) {
          clearCtx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);
          clearCtx.clearRect(0, 0, canvas.width / CANVAS_DPR, canvas.height / CANVAS_DPR);
        }
        simCanvasDirtyRef.current = false;
      }
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    simCanvasDirtyRef.current = true;

    const visibleLayerIds = new Set(
      activePage.layers.filter((l: any) => l.visible).map((l: any) => l.id)
    );
    const activeSimSet = activeSim ? getSimExpandedStrokeSet(activePage, activeSim) : new Set<string>();
    const visibleStrokes = activePage.strokes.filter(
      (s: any) => visibleLayerIds.has(s.layerId) && activeSimSet.has(s.id)
    );

    // Pre-stitch connected active wire segments & resistor zig-zags into continuous chains
    // so charge carriers glide around corners and through resistors at 100% uniform period with zero jumps!
    type SimSubSeg = { x1: number; y1: number; x2: number; y2: number; effLen: number };
    type SimChainWork = {
      startPt: { x: number; y: number };
      endPt: { x: number; y: number };
      subSegs: SimSubSeg[];
      rawEffLen: number;
      weightedSpeed: number;
      avgSpeed: number;
      branchColorGroup: number;
    };
    type PreparedParticleChain = {
      subSegs: SimSubSeg[];
      cumEffDist: number[];
      totalEffLen: number;
      count: number;
      stepDist: number;
      avgSpeed: number;
      branchColorGroup: number;
    };

    const buildParticleChainsForSim = (
      simData: ReturnType<typeof analyzeCircuitForSimulation>
    ): PreparedParticleChain[] => {
      const workChains: SimChainWork[] = [];
      if (
        simData.isCircuitClosed &&
        (!simData.autoSwitch || simData.autoSwitch.closed) &&
        simData.wireSegments.length > 0
      ) {
        for (const seg of simData.wireSegments) {
          if (!seg.inClosedLoop || !seg.active || seg.currentSpeed <= 0.001) continue;
          const polyPts =
            seg.pathPoints && seg.pathPoints.length >= 2
              ? seg.pathPoints
              : [
                  { x: seg.x1, y: seg.y1 },
                  { x: seg.x2, y: seg.y2 },
                ];
          const actualLens: number[] = [];
          let totalActual = 0;
          for (let i = 0; i < polyPts.length - 1; i++) {
            const d = Math.hypot(
              polyPts[i + 1].x - polyPts[i].x,
              polyPts[i + 1].y - polyPts[i].y
            );
            actualLens.push(d);
            totalActual += d;
          }
          if (totalActual < 1) continue;
          const isResistorZigZag = Boolean(seg.pathPoints && seg.pathPoints.length >= 8);
          const startPt = polyPts[0];
          const endPt = polyPts[polyPts.length - 1];
          const horizSpan = Math.max(24, Math.hypot(endPt.x - startPt.x, endPt.y - startPt.y));
          const targetEffLen = isResistorZigZag ? horizSpan : totalActual;
          const scale = targetEffLen / Math.max(1e-4, totalActual);
          const subSegs: SimSubSeg[] = [];
          for (let i = 0; i < polyPts.length - 1; i++) {
            if (actualLens[i] < 1e-4) continue;
            subSegs.push({
              x1: polyPts[i].x,
              y1: polyPts[i].y,
              x2: polyPts[i + 1].x,
              y2: polyPts[i + 1].y,
              effLen: actualLens[i] * scale,
            });
          }
          if (subSegs.length === 0) continue;
          workChains.push({
            startPt: { x: startPt.x, y: startPt.y },
            endPt: { x: endPt.x, y: endPt.y },
            subSegs,
            rawEffLen: targetEffLen,
            weightedSpeed: targetEffLen * seg.currentSpeed,
            avgSpeed: seg.currentSpeed,
            branchColorGroup: seg.branchColorGroup ?? 0,
          });
        }

        const CHAIN_JOIN_TOL = 18;
        let mergedChain = true;
        while (mergedChain && workChains.length > 1) {
          mergedChain = false;
          // Pass 1: unique 1-to-1 connections (prevents wrong pairing at 3-way parallel T-junctions)
          // Pass 2: any remaining connection within tolerance
          for (let pass = 0; pass < 2 && !mergedChain; pass++) {
            for (let i = 0; i < workChains.length && !mergedChain; i++) {
              const a = workChains[i];
              const outMatches: number[] = [];
              for (let j = 0; j < workChains.length; j++) {
                if (i === j) continue;
                const b = workChains[j];
                if (a.branchColorGroup !== b.branchColorGroup) continue;
                if (Math.abs(a.avgSpeed - b.avgSpeed) > 0.22) continue;
                if (Math.hypot(a.endPt.x - b.startPt.x, a.endPt.y - b.startPt.y) <= CHAIN_JOIN_TOL) {
                  outMatches.push(j);
                }
              }
              if (outMatches.length === 0) continue;
              if (pass === 0 && outMatches.length > 1) continue;
              const j = outMatches[0];
              const b = workChains[j];
              if (pass === 0) {
                let inCount = 0;
                for (let k = 0; k < workChains.length; k++) {
                  if (k === j) continue;
                  const c = workChains[k];
                  if (c.branchColorGroup !== b.branchColorGroup) continue;
                  if (Math.abs(c.avgSpeed - b.avgSpeed) > 0.22) continue;
                  if (Math.hypot(c.endPt.x - b.startPt.x, c.endPt.y - b.startPt.y) <= CHAIN_JOIN_TOL) {
                    inCount++;
                  }
                }
                if (inCount > 1) continue;
              }
              const gap = Math.hypot(b.startPt.x - a.endPt.x, b.startPt.y - a.endPt.y);
              if (gap > 0.5) {
                a.subSegs.push({
                  x1: a.endPt.x,
                  y1: a.endPt.y,
                  x2: b.startPt.x,
                  y2: b.startPt.y,
                  effLen: gap,
                });
                a.rawEffLen += gap;
                a.weightedSpeed += gap * ((a.avgSpeed + b.avgSpeed) * 0.5);
              }
              a.subSegs.push(...b.subSegs);
              a.endPt = { ...b.endPt };
              a.rawEffLen += b.rawEffLen;
              a.weightedSpeed += b.weightedSpeed;
              a.avgSpeed = a.weightedSpeed / Math.max(1, a.rawEffLen);
              workChains.splice(j, 1);
              mergedChain = true;
            }
          }
        }
      }

      return workChains.map((wc) => {
        const cumEffDist: number[] = [0];
        for (const ss of wc.subSegs) {
          cumEffDist.push(cumEffDist[cumEffDist.length - 1] + ss.effLen);
        }
        const totalEffLen = Math.max(1, cumEffDist[cumEffDist.length - 1]);
        // Slightly denser carriers on the combined main branch (I_total = I1 + I2)
        const nominalSpacing = wc.branchColorGroup === -1 ? 24 : 32;
        const count = Math.max(1, Math.round(totalEffLen / nominalSpacing));
        const stepDist = totalEffLen / count;
        return {
          subSegs: wc.subSegs,
          cumEffDist,
          totalEffLen,
          count,
          stepDist,
          avgSpeed: wc.avgSpeed,
          branchColorGroup: wc.branchColorGroup,
        };
      });
    };

    const pageValidSims = getValidCircuitSims(activePage);
    const simsToSimulate =
      pageValidSims.length > 0 ? pageValidSims : activeSim ? [activeSim] : [];

    interface PreparedMeterMeta {
      compIdx: number;
      kind: 'ammeter' | 'voltmeter';
      active: boolean;
      pvx: number;
      pvy: number;
      totalNeedleLen: number;
      headLen: number;
      headHalfW: number;
      needleColor: string;
      lineW: number;
      alpha: number;
    }

    interface PreparedFanMeta {
      compIdx: number;
      active: boolean;
      powerFactor: number;
      cx: number;
      cy: number;
      minX: number;
      maxX: number;
      rOuter: number;
      rHub: number;
      ringPerimeterColor: string;
      bladeFillColor: string;
      bladeBorderColor: string;
    }

    interface PreparedCircuitSim {
      sim: CircuitSimConfig;
      isThisActive: boolean;
      closed: boolean;
      flowDirection: 'electrons' | 'conventional';
      showElectrons: boolean;
      speedMultiplier: number;
      showDarkWireTrack: boolean;
      simStrokes: StrokeObject[];
      simData: ReturnType<typeof analyzeCircuitForSimulation>;
      particleChains: PreparedParticleChain[];
      meters: PreparedMeterMeta[];
      fans: PreparedFanMeta[];
      bounds: { minX: number; minY: number; maxX: number; maxY: number } | null;
    }

    const nextAutoSwitchHits: Array<{
      simId: string;
      x: number;
      yCenter: number;
      yTop: number;
      yBottom: number;
      closed: boolean;
    }> = [];

    const preparedCircuitSims: PreparedCircuitSim[] = [];
    for (const s of simsToSimulate) {
      const isThisActive = s.id === activeSim?.id;
      const closed = typeof s.switchClosed === 'boolean'
        ? s.switchClosed
        : (isThisActive ? simCircuitSwitchClosed : false);
      const flowDirection = s.flowDirection || (isThisActive ? simFlowDirection : 'electrons');
      const showElectrons = typeof s.showElectrons === 'boolean'
        ? s.showElectrons
        : (isThisActive ? simShowElectrons : true);
      const speedMultiplier = typeof s.speedMultiplier === 'number'
        ? s.speedMultiplier
        : (isThisActive ? simSpeedMultiplier : 1.0);
      const showDarkWireTrack = typeof s.showDarkWireTrack === 'boolean'
        ? s.showDarkWireTrack
        : (isThisActive ? simShowDarkWireTrack : false);

      const simSet = getSimExpandedStrokeSet(activePage, s);
      const simStrokes = activePage.strokes.filter(
        (st: any) => visibleLayerIds.has(st.layerId) && simSet.has(st.id)
      );
      const simStrokeById = new Map(simStrokes.map((st: any) => [st.id, st]));
      let cMinX = Infinity,
        cMinY = Infinity,
        cMaxX = -Infinity,
        cMaxY = -Infinity;
      for (let i = 0; i < simStrokes.length; i++) {
        const sb = getStrokeBounds(simStrokes[i]);
        if (sb.minX < cMinX) cMinX = sb.minX;
        if (sb.minY < cMinY) cMinY = sb.minY;
        if (sb.maxX > cMaxX) cMaxX = sb.maxX;
        if (sb.maxY > cMaxY) cMaxY = sb.maxY;
      }
      const simBounds = Number.isFinite(cMinX)
        ? { minX: cMinX - 135, minY: cMinY - 135, maxX: cMaxX + 135, maxY: cMaxY + 135 }
        : null;

      const simData = analyzeCircuitForSimulation(simStrokes, closed);
      if (!hasProposal && simData.autoSwitch) {
        nextAutoSwitchHits.push({
          simId: s.id,
          x: simData.autoSwitch.x,
          yCenter: simData.autoSwitch.yCenter,
          yTop: simData.autoSwitch.yTop,
          yBottom: simData.autoSwitch.yBottom,
          closed: simData.autoSwitch.closed,
        });
      }

      const meters: PreparedMeterMeta[] = [];
      const fans: PreparedFanMeta[] = [];
      for (let mIdx = 0; mIdx < simData.components.length; mIdx++) {
        const cs = simData.components[mIdx];
        if (cs.comp.kind === 'ammeter' || cs.comp.kind === 'voltmeter') {
          const m = cs.comp;
          const ccx = m.circleCx ?? m.cx;
          const ccy = m.circleCy ?? m.cy;
          const rC =
            m.circleR ?? Math.max(14, Math.min(m.maxX - m.minX, m.maxY - m.minY) * 0.36);
          let ringStroke: StrokeObject | undefined;
          let needleStroke: StrokeObject | undefined;
          for (const sid of m.strokeIds) {
            const ms = simStrokeById.get(sid);
            if (!ms) continue;
            if (!ringStroke && (ms.shapeType === 'ammeter' || ms.shapeType === 'voltmeter')) {
              ringStroke = ms;
            }
            if (
              !needleStroke &&
              (ms.shapeType === 'ammeter-needle' || ms.shapeType === 'voltmeter-needle')
            ) {
              needleStroke = ms;
            }
          }
          const needleColor = needleStroke?.color || ringStroke?.color || m.color || '#111827';
          const lineW = Math.max(1.8, ringStroke?.width || 2.0);
          const alpha =
            cs.comp.kind === 'voltmeter'
              ? ringStroke?.opacity !== undefined && ringStroke.opacity < 0.9
                ? ringStroke.opacity
                : 0.38
              : ringStroke?.opacity ?? 1;
          const headLen = Math.max(7.2, rC * 0.32);
          meters.push({
            compIdx: mIdx,
            kind: cs.comp.kind,
            active: cs.active,
            pvx: ccx - rC * Math.SQRT1_2,
            pvy: ccy + rC * Math.SQRT1_2,
            totalNeedleLen: rC * 2.6,
            headLen,
            headHalfW: Math.max(4.2, headLen * 0.52),
            needleColor,
            lineW,
            alpha,
          });
        } else if (cs.comp.kind === 'fan') {
          const f = cs.comp;
          let ringStroke: StrokeObject | undefined;
          let bladeStroke: StrokeObject | undefined;
          for (const sid of f.strokeIds) {
            const fs = simStrokeById.get(sid);
            if (!fs) continue;
            if (!ringStroke && fs.shapeType === 'fan' && fs.points.length > 2) ringStroke = fs;
            if (!bladeStroke && fs.shapeType === 'fan-blade') bladeStroke = fs;
          }
          const ringB = ringStroke ? getStrokeBounds(ringStroke) : null;
          const rOuter = ringB
            ? Math.max(16, (ringB.maxX - ringB.minX + (ringB.maxY - ringB.minY)) * 0.25)
            : Math.max(20, Math.min(f.w * 0.36, f.h * 0.45));
          const fanCx = ringB ? (ringB.minX + ringB.maxX) * 0.5 : f.cx;
          const fanCy = ringB ? (ringB.minY + ringB.maxY) * 0.5 : f.cy;
          const rHub = Math.max(5.5, rOuter * 0.22);
          fans.push({
            compIdx: mIdx,
            active: cs.active,
            powerFactor: cs.powerFactor,
            cx: fanCx,
            cy: fanCy,
            minX: f.minX,
            maxX: f.maxX,
            rOuter,
            rHub,
            ringPerimeterColor: ringStroke?.color || '#475569',
            bladeFillColor:
              bladeStroke?.fillStyle === 'none'
                ? 'transparent'
                : bladeStroke?.fillColor || bladeStroke?.color || '#0284c7',
            bladeBorderColor: bladeStroke?.color || '#0369a1',
          });
        }
      }

      const particleChains = buildParticleChainsForSim(simData);
      preparedCircuitSims.push({
        sim: s,
        isThisActive,
        closed,
        flowDirection,
        showElectrons,
        speedMultiplier,
        showDarkWireTrack,
        simStrokes,
        simData,
        particleChains,
        meters,
        fans,
        bounds: simBounds,
      });
    }

    autoSwitchHitsRef.current = nextAutoSwitchHits;
    const activeHit =
      nextAutoSwitchHits.find((h) => h.simId === activeSim?.id) ||
      nextAutoSwitchHits[0] ||
      null;
    autoSwitchHitRef.current = activeHit;

    const anyCircuitActivelyFlowing =
      isSimulating &&
      preparedCircuitSims.some(
        (ps) =>
          ps.meters.some((m) => m.active) ||
          (ps.simData.isCircuitClosed &&
            (!ps.simData.autoSwitch || ps.simData.autoSwitch.closed) &&
            (ps.particleChains.length > 0 ||
              ps.simData.components.some(
                (cs) => (cs.comp.kind === 'bulb' || cs.comp.kind === 'fan') && cs.active && cs.powerFactor > 0.01
              )))
      );
    const anyAtomRotating = pageAtomSims.some((s) => s.isRotating !== false);
    const glowSprites = getCircuitGlowSprites();
    const effectivePaperBg = getEffectivePaperColor(activePage);

    let rafId = 0;
    let wakeQueued = false;

    const isPageYRangeVisible = (minY: number, maxY: number): boolean => {
      if (!Number.isFinite(minY) || !Number.isFinite(maxY)) return true;
      const curZoom = Math.max(0.05, zoomRef.current);
      const pageTopY = getPageTopOffset(activePageIndexLiveRef.current, curZoom);
      const screenTop = panRef.current.y + (pageTopY + minY) * curZoom;
      const screenBottom = panRef.current.y + (pageTopY + maxY) * curZoom;
      const wsH =
        workspaceRef.current?.clientHeight ||
        (typeof window !== 'undefined' ? window.innerHeight : 900);
      return screenBottom >= -90 && screenTop <= wsH + 90;
    };

    const renderSimFrame = (now: number) => {
      const simFrameStartMs = performance.now();
      wakeQueued = false;
      const activePage = activePageLiveForSimRef.current;
      const heatApi = heatSimLiveRef.current;
      const hasHeatSims = Boolean(activePage.heatSims && activePage.heatSims.length > 0);
      const isOtherSimPresent =
        isLivePdfMode ||
        isSimulating ||
        Boolean(activeSpringSim) ||
        hasProposal ||
        springSettleAnim !== null ||
        springPhaseShiftAnim !== null ||
        hookeLineAnim !== null ||
        forceSimAnim !== null ||
        forceSimAnimRef.current !== null ||
        hasAtomOverlay ||
        atomReactionAnim !== null ||
        atomReactionAnimRef.current !== null ||
        Boolean(activeForceSim) ||
        (circuitAlignFlashStart !== null && now - circuitAlignFlashStart <= 560);

      // Fast-path for pages that ONLY contain a Heat Simulation:
      // 1. Advance physics & stopwatch ONLY when running/sloshing/settling.
      // 2. When paused & resting (`!isHeatActive`), draw 1 crisp static frame and STOP scheduling RAF (0 FPS / 0% CPU)!
      if (hasHeatSims && !isOtherSimPresent) {
        if (!isTvReceiverMode && (!showHeatStopwatch || !heatStopwatchRunning) && heatApi.activeHeatSim?.isRunning) {
          heatApi.pauseHeatingAndSim();
        }
        const preLive =
          (heatApi.getLiveSim ? heatApi.getLiveSim() : heatApi.activeHeatSim) || activePage.heatSims![0];
        const isHeatActive =
          Boolean(preLive?.isRunning) ||
          heatApi.isDragging() ||
          isHeatSimulationVisuallyActive(preLive);

        if (isHeatActive && heatSimLastFrameRef.current !== null && heatSimLastFrameRef.current !== now) {
          const rawHDt = Math.max(0.001, (now - heatSimLastFrameRef.current) / 1000);
          heatApi.stepPhysicsFrame(heatStopwatchRunning ? rawHDt * heatSimSpeed : rawHDt);
        }
        const syncedLiveSim =
          (heatApi.getLiveSim ? heatApi.getLiveSim() : heatApi.activeHeatSim) || preLive;
        if (syncedLiveSim && typeof syncedLiveSim.elapsedSec === 'number') {
          heatStopwatchLiveMsRef.current = Math.round(syncedLiveSim.elapsedSec * 1000);
        }
        heatSimLastFrameRef.current = isHeatActive ? now : null;

        // Zero-reflow viewport visibility check: skip GPU/Canvas work when Heat Simulation is scrolled out of view
        let anyVisible = false;
        for (const hSim of activePage.heatSims!) {
          const liveSim =
            (heatApi.getLiveSim && heatApi.getLiveSim()?.id === hSim.id
              ? heatApi.getLiveSim()
              : hSim) || hSim;
          const bounds = getHeatSimulationWorldBounds(liveSim);
          if (!bounds || isPageYRangeVisible(bounds.minY, bounds.maxY)) {
            anyVisible = true;
            break;
          }
        }
        if (!anyVisible) {
          if (isHeatActive) {
            rafId = window.requestAnimationFrame(renderSimFrame);
          }
          return;
        }

        if (!isHeatActive) {
          const hoverPt = heatApi.getHoverPoint();
          const selectActive =
            isHeatSelectTool ||
            (showSimulationPanel && simActiveCategory === 'heat');
          const sig = `${syncedLiveSim?.id || ''}|${Math.round((syncedLiveSim?.elapsedSec || 0) * 100)}|${
            syncedLiveSim?.ambientTemperature ?? 20
          }|${syncedLiveSim?.selectedObjectId || ''}|${(syncedLiveSim?.selectedObjectIds || []).join(
            ','
          )}|${selectActive ? 1 : 0}|${
            hoverPt ? `${Math.round(hoverPt.x)},${Math.round(hoverPt.y)}` : ''
          }|${(syncedLiveSim?.objects || [])
            .map(
              (o: any) =>
                `${o.id}:${Math.round(o.x)},${Math.round(o.y)},${o.width},${o.height},${
                  o.strokeColor || ''
                },${Math.round(o.containerState?.volumeMl ?? 0)},${
                  o.containerState?.liquidType || ''
                },${(o.containerState?.temperature ?? 0).toFixed(1)},${(
                  o.thermometerState?.temperature ?? 0
                ).toFixed(1)},${o.burnerState?.isOn ? 1 : 0}`
            )
            .join(';')}|${(
            syncedLiveSim?.graphs || (syncedLiveSim?.graph ? [syncedLiveSim.graph] : [])
          )
            .map(
              (g: any) =>
                `${g.visible ? 1 : 0},${Math.round(g.x)},${Math.round(g.y)},${g.width},${
                  g.height
                },${(g.boundContainerIds || []).join('+')}`
            )
            .join(';')}`;

          if (sig === lastHeatIdleSigRef.current) {
            // Truly paused & unchanged -> STOP RAF (0 FPS / 0% CPU)! Woken on demand by wakeSimCanvas().
            markSimLoopStopped();
            return;
          }
          lastHeatIdleSigRef.current = sig;
        } else {
          lastHeatIdleSigRef.current = '';
        }
      }

      const elapsedSec = (now - simAnimOriginMsRef.current) / 1000;
      const w = canvas.width / CANVAS_DPR;
      const h = canvas.height / CANVAS_DPR;
      ctx.save();
      ctx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);

      // Dirty-rect clear when ONLY circuits are rendered (cuts 20.1 MB full-page Retina clear by ~88%!)
      const canUseCircuitDirtyClear =
        !isLivePdfMode &&
        !hasProposal &&
        !hasSpringOverlay &&
        !hasForceOverlay &&
        !hasAtomOverlay &&
        !hasHeatOverlay &&
        circuitAlignFlashStart === null &&
        preparedCircuitSims.length > 0 &&
        preparedCircuitSims.every((ps) => ps.bounds !== null);

      if (canUseCircuitDirtyClear) {
        let dMinX = Infinity,
          dMinY = Infinity,
          dMaxX = -Infinity,
          dMaxY = -Infinity;
        for (let i = 0; i < preparedCircuitSims.length; i++) {
          const b = preparedCircuitSims[i].bounds!;
          if (b.minX < dMinX) dMinX = b.minX;
          if (b.minY < dMinY) dMinY = b.minY;
          if (b.maxX > dMaxX) dMaxX = b.maxX;
          if (b.maxY > dMaxY) dMaxY = b.maxY;
        }
        const curRect = {
          x: Math.max(0, Math.floor(dMinX)),
          y: Math.max(0, Math.floor(dMinY)),
          w: Math.min(w, Math.ceil(dMaxX)) - Math.max(0, Math.floor(dMinX)),
          h: Math.min(h, Math.ceil(dMaxY)) - Math.max(0, Math.floor(dMinY)),
        };
        const prevRect = prevSimDirtyRectRef.current;
        if (prevRect) {
          ctx.clearRect(prevRect.x, prevRect.y, prevRect.w, prevRect.h);
        } else {
          ctx.clearRect(0, 0, w, h);
        }
        ctx.clearRect(curRect.x, curRect.y, curRect.w, curRect.h);
        prevSimDirtyRectRef.current = curRect;
      } else {
        ctx.clearRect(0, 0, w, h);
        prevSimDirtyRectRef.current = null;
      }

      // 0. 0.56s Wire Alignment Flash (triggered when clicking "📐 Ένωση & Ευθυγράμμιση Αγωγών")
      if (circuitAlignFlashStart !== null) {
        const flashElapsed = now - circuitAlignFlashStart;
        if (flashElapsed <= 560) {
          const tFlash = Math.max(0, Math.min(1, flashElapsed / 560));
          const flashAlpha = Math.sin(tFlash * Math.PI);
          const wireStrokes = visibleStrokes.filter(
            (s: any) => s.shapeType === 'line' && s.points.length >= 2
          );
          if (wireStrokes.length > 0) {
            ctx.save();
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            // Outer electric cyan/indigo halo
            ctx.strokeStyle = `rgba(56, 189, 248, ${(0.88 * flashAlpha).toFixed(3)})`;
            ctx.shadowColor = '#0284c7';
            ctx.shadowBlur = 18;
            ctx.lineWidth = 9.5;
            for (const ws of wireStrokes) {
              ctx.beginPath();
              ctx.moveTo(ws.points[0].x, ws.points[0].y);
              for (let i = 1; i < ws.points.length; i++) {
                ctx.lineTo(ws.points[i].x, ws.points[i].y);
              }
              ctx.stroke();
            }
            // Inner bright core pulse
            ctx.strokeStyle = `rgba(224, 242, 254, ${(0.96 * flashAlpha).toFixed(3)})`;
            ctx.shadowColor = '#38bdf8';
            ctx.shadowBlur = 8;
            ctx.lineWidth = 3.8;
            for (const ws of wireStrokes) {
              ctx.beginPath();
              ctx.moveTo(ws.points[0].x, ws.points[0].y);
              for (let i = 1; i < ws.points.length; i++) {
                ctx.lineTo(ws.points[i].x, ws.points[i].y);
              }
              ctx.stroke();
            }
            ctx.restore();
          }
        } else {
          setCircuitAlignFlashStart(null);
        }
      }

      // 0B. Interactive Circuit Auto-Completion Proposal ("✨ Ολοκλήρωση"):
      //     - Case 1 (partial wires exist): Red Dashed (#ef4444) missing wires + proposed Switch
      //     - Case 2 (only components selected): Green Dashed (#16a34a) complete loop + proposed Switch
      //     - 4 Draggable Corner Nodes (tl, tr, br, bl) that slide horizontal/vertical wires without moving components
      //     - On-Diagram "✓ Αποδοχή" check button + "✕" cancel button
      if (circuitProposal && circuitProposal.pageId === activePage.id) {
        const prop = circuitProposal;
        const dashColor = prop.wireColor || '#111827';
        const dashWidth = Math.max(2.2, prop.wireWidth || 2.8);
        const swX = prop.xLeft;
        const swStartY = prop.yTop + (prop.leftSwitchTopYOffset || 0);
        const swYCenter = (swStartY + prop.yBot) / 2;
        const swHalfGap = Math.min(21, Math.max(14, Math.abs(prop.yBot - swStartY) * 0.18));
        const swYTop = swYCenter - swHalfGap;
        const swYBot = swYCenter + swHalfGap;

        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // 1. Always cleanly mask the switch gap with the effective paper background color,
        // ensuring NO underlying black wire stroke is visible behind the proposed knife switch!
        const paperBg = getEffectivePaperColor(activePage);
        ctx.save();
        ctx.strokeStyle = paperBg;
        ctx.lineWidth = 16;
        ctx.lineCap = 'butt';
        ctx.beginPath();
        ctx.moveTo(swX, swYTop + 2);
        ctx.lineTo(swX, swYBot - 2);
        ctx.stroke();
        ctx.restore();

        // Draw proposed dashed wire spans
        for (const sp of prop.spans) {
          if (sp.existingStrokeId) {
            continue;
          }
          const c = evalCircuitProposalSpan(prop, sp);
          const isParVmSpan = sp.id.startsWith('par-vm-');
          ctx.save();
          if (isParVmSpan) {
            ctx.globalAlpha = 0.42;
          }
          ctx.strokeStyle = dashColor;
          ctx.lineWidth = isParVmSpan ? Math.max(1.6, dashWidth * 0.85) : dashWidth;
          ctx.setLineDash([9, 7]);
          ctx.beginPath();
          if (sp.id === 'v-left') {
            ctx.moveTo(c.x1, c.y1);
            ctx.lineTo(c.x1, swYTop);
            ctx.moveTo(c.x1, swYBot);
            ctx.lineTo(c.x2, c.y2);
          } else {
            ctx.moveTo(c.x1, c.y1);
            ctx.lineTo(c.x2, c.y2);
          }
          ctx.stroke();
          ctx.restore();
        }

        // 2. Draw Proposed Switch on the Left Vertical Wire (with tilted blade & red knob 🔴)
        for (const ty of [swYTop, swYBot]) {
          ctx.beginPath();
          ctx.arc(swX, ty, 4.2, 0, Math.PI * 2);
          ctx.fillStyle = '#334155';
          ctx.fill();
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
        const bladeTipX = swX + 25;
        const bladeTipY = swYTop + 4;
        ctx.save();
        ctx.strokeStyle = dashColor;
        ctx.lineWidth = Math.max(3.0, dashWidth);
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(swX, swYBot);
        ctx.lineTo(bladeTipX, bladeTipY);
        ctx.stroke();
        ctx.restore();

        const knobX = swX + (bladeTipX - swX) * 0.78;
        const knobY = swYBot + (bladeTipY - swYBot) * 0.78;
        ctx.beginPath();
        ctx.arc(knobX, knobY, 6.2, 0, Math.PI * 2);
        ctx.fillStyle = '#ef4444';
        ctx.fill();
        ctx.strokeStyle = '#fecaca';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // 3. Draw 4 Draggable Corner Nodes (TL, TR, BR, BL) to slide horizontal/vertical wires
        const corners = {
          tl: { x: prop.xLeft, y: prop.yTop },
          tr: { x: prop.xRight, y: prop.yTop + (prop.topRightYOffset || 0) },
          br: { x: prop.xRight, y: prop.yBot + (prop.botRightYOffset || 0) },
          bl: { x: prop.xLeft, y: prop.yBot },
        };
        for (const [cKey, cPt] of Object.entries(corners) as [
          'tl' | 'tr' | 'br' | 'bl',
          { x: number; y: number }
        ][]) {
          const isDraggingThis = draggingProposalCornerRef.current === cKey;
          ctx.save();
          ctx.beginPath();
          ctx.arc(cPt.x, cPt.y, isDraggingThis ? 15 : 13, 0, Math.PI * 2);
          ctx.fillStyle = isDraggingThis
            ? 'rgba(37, 99, 235, 0.24)'
            : 'rgba(15, 23, 42, 0.14)';
          ctx.fill();

          ctx.beginPath();
          ctx.arc(cPt.x, cPt.y, 9.2, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fill();
          ctx.strokeStyle = isDraggingThis ? '#2563eb' : dashColor;
          ctx.lineWidth = 2.6;
          ctx.stroke();

          // 4-way wire-sliding crosshair inside corner node
          ctx.strokeStyle = isDraggingThis ? '#2563eb' : '#334155';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(cPt.x - 4.2, cPt.y);
          ctx.lineTo(cPt.x + 4.2, cPt.y);
          ctx.moveTo(cPt.x, cPt.y - 4.2);
          ctx.lineTo(cPt.x, cPt.y + 4.2);
          ctx.stroke();
          ctx.restore();
        }

        // 4. Draw Gently Blinking On-Diagram Pill Buttons ("✓ Αποδοχή" & "✕ Ακύρωση") inside the circuit loop
        const midX = (prop.xLeft + prop.xRight) / 2;
        const midY = (prop.yTop + prop.yBot) / 2;
        const pillW = 112;
        const cancelPillW = 112;
        const pillH = 34;
        const pillGap = 10;
        const totalBtnsW = pillW + pillGap + cancelPillW;
        const pillX = midX - totalBtnsW / 2;
        const pillY = midY - pillH / 2;
        const cancelPillX = pillX + pillW + pillGap;

        proposalOverlayHitRef.current = {
          acceptBox: { x1: pillX, y1: pillY, x2: pillX + pillW, y2: pillY + pillH },
          cancelBox: {
            x1: cancelPillX,
            y1: pillY,
            x2: cancelPillX + cancelPillW,
            y2: pillY + pillH,
          },
          corners,
        };

        // Gentle synchronous breathing/blinking wave until the user clicks either button
        const btnBlink = 0.5 + 0.5 * Math.sin(elapsedSec * 4.2);
        const btnAlpha = 0.72 + 0.28 * btnBlink;
        const btnGlow = 6 + 9 * btnBlink;

        // Green Accept Pill ("✓ Αποδοχή") — 0 shadowBlur for 60fps Retina speed
        ctx.save();
        ctx.globalAlpha = btnAlpha;
        ctx.fillStyle = 'rgba(22, 163, 74, 0.24)';
        ctx.beginPath();
        ctx.roundRect(pillX - 3, pillY - 2, pillW + 6, pillH + 6, 20);
        ctx.fill();
        ctx.fillStyle = '#16a34a';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(pillX, pillY, pillW, pillH, 17);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 13px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tc('✓ Αποδοχή', '✓ Accept'), pillX + pillW / 2, pillY + pillH / 2 + 0.5);
        ctx.restore();

        // Red Cancel Pill ("✕ Ακύρωση") — 0 shadowBlur for 60fps Retina speed
        ctx.save();
        ctx.globalAlpha = btnAlpha;
        ctx.fillStyle = 'rgba(220, 38, 38, 0.24)';
        ctx.beginPath();
        ctx.roundRect(cancelPillX - 3, pillY - 2, cancelPillW + 6, pillH + 6, 20);
        ctx.fill();
        ctx.fillStyle = '#dc2626';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(cancelPillX, pillY, cancelPillW, pillH, 17);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 13px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tc('✕ Ακύρωση', '✕ Cancel'), cancelPillX + cancelPillW / 2, pillY + pillH / 2 + 0.5);
        ctx.restore();

        ctx.restore();
      } else {
        proposalOverlayHitRef.current = null;
      }

      if ((isSimulating || showSimulationPanel || isLivePdfMode) && preparedCircuitSims.length > 0) {
        for (const pcs of preparedCircuitSims) {
          if (pcs.bounds && !isPageYRangeVisible(pcs.bounds.minY, pcs.bounds.maxY)) {
            continue;
          }
          const {
            simData,
            particleChains,
            flowDirection,
            showElectrons,
            speedMultiplier,
            showDarkWireTrack,
            meters,
            fans,
          } = pcs;

          // 1. Optional PhET-style Dark Conductive Tube Track behind particles
          if (showDarkWireTrack && simData.wireSegments.length > 0) {
            ctx.save();
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.strokeStyle = '#1e293b';
            ctx.lineWidth = 11.5;
            for (const seg of simData.wireSegments) {
              if (!seg.inClosedLoop) continue;
              ctx.beginPath();
              if (seg.pathPoints && seg.pathPoints.length >= 2) {
                ctx.moveTo(seg.pathPoints[0].x, seg.pathPoints[0].y);
                for (let pIdx = 1; pIdx < seg.pathPoints.length; pIdx++) {
                  ctx.lineTo(seg.pathPoints[pIdx].x, seg.pathPoints[pIdx].y);
                }
              } else {
                ctx.moveTo(seg.x1, seg.y1);
                ctx.lineTo(seg.x2, seg.y2);
              }
              ctx.stroke();
            }
            ctx.restore();
          }

      // 2. Bulb Glow, Blinking/Pulsing Light Rays & Heated Filament (0 shadowBlur / 0 per-frame radialGradient!)
      for (const cs of isSimulating ? simData.components : []) {
        if (cs.comp.kind !== 'bulb' || !cs.active || cs.powerFactor <= 0.01) continue;
        const b = cs.comp;
        const domeCx = b.cx;
        const domeRx = Math.max(14, Math.min(b.w * 0.27, b.h * 0.34));
        const domeRy = Math.max(14, b.h * 0.33);
        const domeCy = b.minY + domeRy + b.h * 0.02;
        const domeR = Math.max(16, (domeRx + domeRy) / 2);
        const pwr = Math.min(1.65, Math.max(0.18, cs.powerFactor));
        const blinkWave = 0.5 + 0.5 * Math.sin(elapsedSec * 9.5);
        const pulse = 0.92 + 0.16 * blinkWave;
        const glowRadius = domeR * (1.28 + pwr * 1.85) * pulse;

        ctx.save();
        if (glowSprites?.bulbHalo) {
          ctx.globalAlpha = Math.min(0.96, Math.max(0.18, (0.55 + 0.24 * blinkWave) * pwr));
          ctx.drawImage(
            glowSprites.bulbHalo,
            domeCx - glowRadius,
            domeCy - glowRadius,
            glowRadius * 2,
            glowRadius * 2
          );
          ctx.globalAlpha = 1;
        }

        // Batched Radiating Light Rays (2 stroke batches instead of 12 shadowBlur passes!)
        const numRays = 12;
        const startAng = -Math.PI * 1.18;
        const endAng = Math.PI * 0.18;
        ctx.lineCap = 'round';
        for (let parity = 0; parity < 2; parity++) {
          const rayPhase = Math.sin(elapsedSec * 10.5 + (parity === 0 ? 0 : Math.PI * 0.85));
          const rayAlpha = Math.min(0.98, Math.max(0.18, (0.62 + 0.34 * rayPhase) * pwr));
          const rInner = domeR * (1.12 + 0.06 * (1 - rayPhase));
          const rOuter = domeR * (1.24 + (0.62 + 0.28 * rayPhase) * pwr);
          ctx.beginPath();
          for (let i = parity; i < numRays; i += 2) {
            const ang = startAng + ((endAng - startAng) * i) / (numRays - 1);
            ctx.moveTo(domeCx + Math.cos(ang) * rInner, domeCy + Math.sin(ang) * rInner);
            ctx.lineTo(domeCx + Math.cos(ang) * rOuter, domeCy + Math.sin(ang) * rOuter);
          }
          ctx.strokeStyle = `rgba(251, 191, 36, ${rayAlpha * 0.32})`;
          ctx.lineWidth = 6.2;
          ctx.stroke();
          ctx.strokeStyle = `rgba(245, 158, 11, ${rayAlpha})`;
          ctx.lineWidth = 2.6 + (rayPhase > 0 ? 0.6 : 0);
          ctx.stroke();
        }

        // Heated glowing orange/golden filament coil (soft outer glow stroke + bright core, 0 shadowBlur!)
        const filY = domeCy - domeRy * 0.02;
        const coilHalfW = Math.max(7, domeRx * 0.34);
        const coilHalfH = Math.max(4, domeRy * 0.15);
        const filLeftX = domeCx - coilHalfW;
        const filRightX = domeCx + coilHalfW;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.beginPath();
        const numCoilSteps = 6;
        for (let i = 0; i <= numCoilSteps; i++) {
          const t = i / numCoilSteps;
          const px = filLeftX + (filRightX - filLeftX) * t;
          const py =
            i === 0 || i === numCoilSteps
              ? filY
              : i % 2 === 1
                ? filY - coilHalfH
                : filY + coilHalfH * 0.55;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = 'rgba(251, 146, 60, 0.42)';
        ctx.lineWidth = 7.4;
        ctx.stroke();
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 3.2;
        ctx.stroke();
        ctx.restore();
      }

      // 3. Spinning Fan / Propeller Blades (uses precomputed fan metadata — 0 .filter()/.find() per frame!)
      if (isSimulating && fans.length > 0) {
        for (let fIdx = 0; fIdx < fans.length; fIdx++) {
          const f = fans[fIdx];
          const spinAng =
            f.active && f.powerFactor > 0.01
              ? elapsedSec * 5.6 * f.powerFactor * speedMultiplier
              : 0;

          ctx.save();
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 2.8;
          ctx.lineCap = 'round';
          if (f.cx - f.rOuter > f.minX + 2) {
            ctx.beginPath();
            ctx.moveTo(f.minX, f.cy);
            ctx.lineTo(f.cx - f.rOuter, f.cy);
            ctx.stroke();
          }
          if (f.maxX > f.cx + f.rOuter + 2) {
            ctx.beginPath();
            ctx.moveTo(f.cx + f.rOuter, f.cy);
            ctx.lineTo(f.maxX, f.cy);
            ctx.stroke();
          }

          ctx.fillStyle = '#cbd5e1';
          ctx.strokeStyle = f.ringPerimeterColor;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(f.cx, f.cy, f.rOuter, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          for (let b = 0; b < 3; b++) {
            const baseAng = spinAng + (b * Math.PI * 2) / 3 - Math.PI / 2;
            const bladeLen = f.rOuter * 0.85;
            const spread = 0.36;
            ctx.beginPath();
            ctx.moveTo(
              f.cx + Math.cos(baseAng - 0.18) * f.rHub * 0.85,
              f.cy + Math.sin(baseAng - 0.18) * f.rHub * 0.85
            );
            const arcSteps = 10;
            for (let k = 0; k <= arcSteps; k++) {
              const t = k / arcSteps;
              const ang = baseAng - spread + t * (spread * 2);
              const rCurve = bladeLen * (0.86 + 0.14 * Math.sin(t * Math.PI));
              ctx.lineTo(f.cx + Math.cos(ang) * rCurve, f.cy + Math.sin(ang) * rCurve);
            }
            ctx.lineTo(
              f.cx + Math.cos(baseAng + 0.18) * f.rHub * 0.85,
              f.cy + Math.sin(baseAng + 0.18) * f.rHub * 0.85
            );
            ctx.closePath();
            if (f.bladeFillColor !== 'transparent') {
              ctx.fillStyle = f.bladeFillColor;
              ctx.fill();
            }
            ctx.strokeStyle = f.bladeBorderColor;
            ctx.lineWidth = 1.9;
            ctx.stroke();
          }

          ctx.beginPath();
          ctx.arc(f.cx, f.cy, f.rHub, 0, Math.PI * 2);
          ctx.fillStyle = f.bladeFillColor !== 'transparent' ? f.bladeFillColor : f.bladeBorderColor;
          ctx.fill();
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 2.2;
          ctx.stroke();
          ctx.restore();
        }
      }

      // 3b. Live Ammeter & Voltmeter Needles (uses precomputed meter metadata — 0 .filter()/.find() per frame!)
      // Respect exact Kirchhoff `m.active` per meter so a Voltmeter across the battery stays live even when the main switch is open!
      if (isSimulating && meters.length > 0) {
        for (let mIdx = 0; mIdx < meters.length; mIdx++) {
          const m = meters[mIdx];
          const baseAng = -Math.PI / 4;
          const phaseSeed = m.compIdx * 1.37;
          const oscAng = m.active
            ? Math.sin(elapsedSec * 9.4 * speedMultiplier + phaseSeed) * 0.052 +
              Math.sin(elapsedSec * 16.3 * speedMultiplier + phaseSeed + 0.85) * 0.021
            : 0;
          const ang = baseAng + oscAng;
          const ux = Math.cos(ang);
          const uy = Math.sin(ang);
          const nx = -uy;
          const ny = ux;

          const tipX = m.pvx + ux * m.totalNeedleLen;
          const tipY = m.pvy + uy * m.totalNeedleLen;
          const baseHeadX = tipX - ux * m.headLen;
          const baseHeadY = tipY - uy * m.headLen;
          const shaftEndX = tipX - ux * (m.headLen * 0.78);
          const shaftEndY = tipY - uy * (m.headLen * 0.78);

          ctx.save();
          ctx.globalAlpha = m.alpha;
          ctx.strokeStyle = m.needleColor;
          ctx.fillStyle = m.needleColor;
          ctx.lineWidth = m.lineW;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';

          ctx.beginPath();
          ctx.moveTo(m.pvx, m.pvy);
          ctx.lineTo(shaftEndX, shaftEndY);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(tipX, tipY);
          ctx.lineTo(baseHeadX + nx * m.headHalfW, baseHeadY + ny * m.headHalfW);
          ctx.lineTo(baseHeadX - nx * m.headHalfW, baseHeadY - ny * m.headHalfW);
          ctx.closePath();
          ctx.fill();
          ctx.lineWidth = Math.max(1.2, m.lineW * 0.72);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 4. Moving Charge Carriers / Electrons via Pre-Rendered Offscreen Sprite (0 shadowBlur per frame!)
      if (isSimulating && showElectrons && particleChains.length > 0) {
        const dirSign = flowDirection === 'conventional' ? 1 : -1;
        const sw = simData.autoSwitch;
        const defaultCarrierSprite =
          flowDirection === 'electrons' ? glowSprites?.electronGreen : glowSprites?.electronCyan;
        const parallelPaletteSprites = [
          glowSprites?.electronCyan,
          glowSprites?.electronEmerald,
          glowSprites?.electronViolet,
        ].slice(0, Math.max(2, Math.min(3, simData.parallelBranchCount || 2)));
        const parallelPaletteColors = ['#38bdf8', '#10b981', '#a78bfa'].slice(
          0,
          Math.max(2, Math.min(3, simData.parallelBranchCount || 2))
        );

        for (let cIdx = 0; cIdx < particleChains.length; cIdx++) {
          const chain = particleChains[cIdx];
          const { subSegs, cumEffDist, count, stepDist, avgSpeed, branchColorGroup } = chain;
          const speedPxPerSec = 64 * avgSpeed * speedMultiplier * dirSign;
          const totalShift = elapsedSec * speedPxPerSec;
          const rawOffset = ((totalShift % stepDist) + stepDist) % stepDist;
          const stepIndexShift = Math.floor(totalShift / stepDist);

          let subIdx = 0;
          for (let k = 0; k < count; k++) {
            const d = rawOffset + k * stepDist;
            while (subIdx < subSegs.length - 1 && cumEffDist[subIdx + 1] < d) {
              subIdx++;
            }
            const ss = subSegs[subIdx];
            const segLenSub = Math.max(1e-4, ss.effLen);
            const tSub = Math.max(0, Math.min(1, (d - cumEffDist[subIdx]) / segLenSub));
            const px = ss.x1 + tSub * (ss.x2 - ss.x1);
            const py = ss.y1 + tSub * (ss.y2 - ss.y1);

            if (
              sw &&
              !sw.closed &&
              Math.abs(px - sw.x) <= 14 &&
              py >= sw.yTop - 4 &&
              py <= sw.yBottom + 4
            ) {
              continue;
            }

            let dotSprite = defaultCarrierSprite;
            let dotFallbackColor = flowDirection === 'electrons' ? '#84cc16' : '#38bdf8';
            if (branchColorGroup === -1) {
              const pLen = parallelPaletteSprites.length;
              const phaseIdx = (((k - stepIndexShift) % pLen) + pLen) % pLen;
              dotSprite = parallelPaletteSprites[phaseIdx] || defaultCarrierSprite;
              dotFallbackColor = parallelPaletteColors[phaseIdx] || dotFallbackColor;
            } else if (branchColorGroup >= 1) {
              const pIdx = (branchColorGroup - 1) % parallelPaletteSprites.length;
              dotSprite = parallelPaletteSprites[pIdx] || defaultCarrierSprite;
              dotFallbackColor = parallelPaletteColors[pIdx] || dotFallbackColor;
            }

            if (dotSprite) {
              ctx.drawImage(dotSprite, px - 18, py - 18, 36, 36);
            } else {
              ctx.fillStyle = dotFallbackColor;
              ctx.beginPath();
              ctx.arc(px, py, 4.8, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }

      // 5. Automatic Interactive Switch on the Left Vertical Conductor (Sprite-cached knob -> 0 shadowBlur!)
      if (isSimulating && simData.autoSwitch) {
        const sw = simData.autoSwitch;
        ctx.save();
        ctx.strokeStyle = effectivePaperBg;
        ctx.lineWidth = 16;
        ctx.lineCap = 'butt';
        ctx.beginPath();
        ctx.moveTo(sw.x, sw.yTop + 2);
        ctx.lineTo(sw.x, sw.yBottom - 2);
        ctx.stroke();

        for (const ty of [sw.yTop, sw.yBottom]) {
          ctx.beginPath();
          ctx.arc(sw.x, ty, 4.2, 0, Math.PI * 2);
          ctx.fillStyle = '#334155';
          ctx.fill();
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }

        if (!sw.closed) {
          const bladeTipX = sw.x + 25;
          const bladeTipY = sw.yTop + 4;
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 3.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(sw.x, sw.yBottom);
          ctx.lineTo(bladeTipX, bladeTipY);
          ctx.stroke();

          const knobX = sw.x + (bladeTipX - sw.x) * 0.78;
          const knobY = sw.yBottom + (bladeTipY - sw.yBottom) * 0.78;
          if (glowSprites?.switchRed) {
            ctx.drawImage(glowSprites.switchRed, knobX - 18, knobY - 18, 36, 36);
          }
        } else {
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 3.8;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(sw.x, sw.yBottom);
          ctx.lineTo(sw.x, sw.yTop);
          ctx.stroke();

          const knobX = sw.x + 14.5;
          const knobY = sw.yCenter;
          if (glowSprites?.switchGreen) {
            ctx.drawImage(glowSprites.switchGreen, knobX - 18, knobY - 18, 36, 36);
          }
        }
        ctx.restore();
      }
      }
      } // end if (isSimulating && preparedCircuitSims.length > 0)

      renderSpringSimOverlay({
        ctx, now, w, hasSpringOverlay, activePage, activeSpringSim,
        showSimulationPanel, simActiveCategory, isLassoTool,
        isSpringSimulating, isSpringPaused,
        springSettleAnim, springSettleAnimRef, setSpringSettleAnim,
        springPhaseShiftAnim, setSpringPhaseShiftAnim,
        hookeLineAnim, setHookeLineAnim,
        selectedHookeSpringId, selectedSpringGraphKey, selectedSpringGraphKeys,
        springOverlayHitRef, draggingSpringAmpHandleRef, draggingSpringGraphRef,
        draggingSpringGraphResizeRef, draggingSpringMassRef,
        lastSpringRenderedDispRef, springSimElapsedRef, springSimLastFrameTimeRef,
        mathGraphHandImgObjRef, buildSpringQuadCorners, computeEquilibriumLengthPx,
        getCombinedHookeRowsForPage, getSpringTerminalsAndWidthVec,
        getStrokeBounds, getWeightChainIds, syncRulerPointerDomReadout, drawStrokeOnContext,
      });

      renderForceSimOverlay({
        ctx, now, w, h, hasForceOverlay, activePage, activeForceSim,
        draggingForceHandleRef, forceOverlayHitRef,
        forceSimAnim, forceSimAnimRef, setForceSimAnim,
        pendulumPhysRef, mathGraphHandImgObjRef,
        isForceSimAtIntegerValues, isNearExactInt, triggerForceSimStep,
      });

      renderAtomSimOverlay({
        ctx, now, pageWidth, pageHeight, hasAtomOverlay, pageAtomSims,
        activeNotebook, atomOverlayHitRef, atomReactionAnimRef,
        activeChemCorrectionRef, draggingAtomHandleRef, mol3DAutoYawRef,
        recent3DMoleculesRef, selectedReactionSimIdRef, editingReactionSimIdRef, setAtomReactionAnim,
        isPageYRangeVisible,
        showSimulationPanel,
        isLivePdfMode,
      });

      // 5. Heat & Thermodynamics Simulation Overlay (Active in ALL simulation modes!)
      let isSharedHeatVisuallyActive = false;
      if (activePage.heatSims && activePage.heatSims.length > 0) {
        const isDarkPaper = isDarkPaperColor(effectivePaperBg);
        for (const hSim of activePage.heatSims) {
          const liveCand = heatApi.getLiveSim ? heatApi.getLiveSim() : null;
          const liveSim = liveCand && liveCand.id === hSim.id ? liveCand : hSim;
          if (liveSim.isRunning || heatApi.isDragging() || isHeatSimulationVisuallyActive(liveSim)) {
            isSharedHeatVisuallyActive = true;
          }
          const bounds = getHeatSimulationWorldBounds(liveSim);
          if (!bounds || isPageYRangeVisible(bounds.minY, bounds.maxY)) {
            renderHeatSimulation(ctx, liveSim || hSim, {
              isDark: isDarkPaper,
              hoverPoint: heatApi.getHoverPoint(),
              isSelectActive:
                isHeatSelectTool ||
                (showSimulationPanel && simActiveCategory === 'heat'),
            });
          }
        }

        if (!isTvReceiverMode && (!showHeatStopwatch || !heatStopwatchRunning) && heatApi.activeHeatSim?.isRunning) {
          heatApi.pauseHeatingAndSim();
        }
        if (
          isSharedHeatVisuallyActive &&
          heatSimLastFrameRef.current !== null &&
          heatSimLastFrameRef.current !== now
        ) {
          const rawHDt = Math.max(0.001, (now - heatSimLastFrameRef.current) / 1000);
          heatApi.stepPhysicsFrame(heatStopwatchRunning ? rawHDt * heatSimSpeed : rawHDt);
        }
        const syncedLiveSim = heatApi.getLiveSim ? heatApi.getLiveSim() : heatApi.activeHeatSim;
        if (syncedLiveSim && typeof syncedLiveSim.elapsedSec === 'number') {
          heatStopwatchLiveMsRef.current = Math.round(syncedLiveSim.elapsedSec * 1000);
        }
        heatSimLastFrameRef.current = isSharedHeatVisuallyActive ? now : null;
      } else {
        heatSimLastFrameRef.current = null;
      }

      // 7. LIVE PDF MODE: Legacy per-simulation canvas buttons replaced by the Unified Top Mini Simulation Player
      // (direct canvas interactions like clicking circuit switches & dragging spring weights remain 100% active!)
      const enableLegacyLivePdfCanvasButtons = false;
      if (enableLegacyLivePdfCanvasButtons && isLivePdfMode) {
        const nextLiveBtns: typeof livePdfSimButtonsRef.current = [];
        const drawLiveSimFrame = (
          bx: number,
          by: number,
          bw: number,
          bh: number,
          title: string,
          playing: boolean,
          playKind: 'circuit-play' | 'spring-play' | 'force-play' | 'atom-play',
          simId?: string,
          extraSwitchState?: boolean,
          extraFlowState?: { showElectrons: boolean; flowDirection: 'electrons' | 'conventional' }
        ) => {
          const isActiveFrame =
            playKind === 'circuit-play'
              ? playing && extraSwitchState !== false
              : playing;
          ctx.save();
          ctx.strokeStyle = isActiveFrame ? 'rgba(14, 165, 233, 0.78)' : 'rgba(148, 163, 184, 0.65)';
          ctx.lineWidth = 1.8;
          ctx.setLineDash([7, 5]);
          ctx.beginPath();
          ctx.roundRect(bx, by, bw, bh, 12);
          ctx.stroke();
          ctx.setLineDash([]);

          // Fieldset-style legend title seated cleanly in a gap of the top dashed border (clearly non-button, accent-free Greek uppercase)
          const legendText = title
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLocaleUpperCase('el-GR');
          ctx.font = '800 11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
          const legendW = ctx.measureText(legendText).width + 14;
          const legendX = bx + 12;
          ctx.clearRect(legendX - 2, by - 4, legendW + 4, 8);
          ctx.fillStyle = 'rgba(253, 251, 247, 0.92)';
          ctx.fillRect(legendX, by - 9, legendW, 18);
          ctx.fillStyle = '#475569';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(legendText, legendX + 7, by);
          ctx.font = 'bold 11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

          const drawUniformLiveBtn = (
            x: number,
            w: number,
            label: string,
            bg: string,
            border: string,
            textColor: string
          ) => {
            ctx.fillStyle = bg;
            ctx.beginPath();
            ctx.roundRect(x, by - 11, w, 20, 6);
            ctx.fill();
            ctx.strokeStyle = border;
            ctx.lineWidth = 1;
            ctx.stroke();
            ctx.fillStyle = textColor;
            ctx.textAlign = 'center';
            ctx.fillText(label, x + w / 2, by - 1);
          };

          let curRightX = bx + bw - 10;
          const isHookeNoPlay = playKind === 'spring-play' && isHookeMultiSpringPage(activePage);
          if (playKind !== 'circuit-play' && !isHookeNoPlay) {
            const playLabel = playing ? '⏸ Stop' : '▶ Play';
            const playW = ctx.measureText(playLabel).width + 18;
            curRightX -= playW;
            drawUniformLiveBtn(
              curRightX,
              playW,
              playLabel,
              playing ? '#234978' : '#f3efe6',
              playing ? '#1b2a4a' : '#cfc6b4',
              playing ? '#ffffff' : '#1b2a4a'
            );
            nextLiveBtns.push({
              x1: curRightX,
              y1: by - 13,
              x2: curRightX + playW,
              y2: by + 11,
              kind: playKind,
              simId,
            });
            curRightX -= 6;
          }
          if (playKind === 'spring-play') {
            const resetLabel = tc('↺ Επαναφορά', '↺ Reset');
            const resetW = ctx.measureText(resetLabel).width + 16;
            curRightX -= resetW;
            drawUniformLiveBtn(
              curRightX,
              resetW,
              resetLabel,
              '#f3efe6',
              '#cfc6b4',
              '#1b2a4a'
            );
            nextLiveBtns.push({
              x1: curRightX,
              y1: by - 13,
              x2: curRightX + resetW,
              y2: by + 11,
              kind: 'spring-reset',
              simId,
            });
            curRightX -= 6;
          }

          if (typeof extraSwitchState === 'boolean') {
            const swLabel = extraSwitchState
              ? tc('Διακόπτης ON', 'Switch ON')
              : tc('Διακόπτης OFF', 'Switch OFF');
            const swW = ctx.measureText(swLabel).width + 18;
            curRightX -= swW;
            drawUniformLiveBtn(
              curRightX,
              swW,
              swLabel,
              extraSwitchState ? '#234978' : '#f3efe6',
              extraSwitchState ? '#1b2a4a' : '#cfc6b4',
              extraSwitchState ? '#ffffff' : '#1b2a4a'
            );
            nextLiveBtns.push({
              x1: curRightX,
              y1: by - 13,
              x2: curRightX + swW,
              y2: by + 11,
              kind: 'circuit-switch',
              simId,
            });
          }

          if (extraFlowState) {
            const flowDisabled = extraSwitchState === false;
            const flowOn = !flowDisabled && extraFlowState.showElectrons;
            const flowLabel = !flowOn
              ? tc('Φορτία OFF', 'Charges OFF')
              : extraFlowState.flowDirection === 'electrons'
              ? tc('e⁻ Ηλεκτρόνια', 'e⁻ Electrons')
              : tc('Συμβατική Φορά', 'Conventional');
            const flowW = ctx.measureText(flowLabel).width + 18;
            curRightX -= flowW + 6;
            const flowBg = flowDisabled
              ? '#eceef1'
              : !flowOn
              ? '#f3efe6'
              : extraFlowState.flowDirection === 'electrons'
              ? '#15803d'
              : '#0284c7';
            const flowBorder = flowDisabled
              ? '#d4d8de'
              : !flowOn
              ? '#cfc6b4'
              : extraFlowState.flowDirection === 'electrons'
              ? '#166534'
              : '#0369a1';
            const flowTextColor = flowDisabled
              ? '#94a3b8'
              : flowOn
              ? '#ffffff'
              : '#1b2a4a';
            drawUniformLiveBtn(
              curRightX,
              flowW,
              flowLabel,
              flowBg,
              flowBorder,
              flowTextColor
            );
            if (!flowDisabled) {
              nextLiveBtns.push({
                x1: curRightX,
                y1: by - 13,
                x2: curRightX + flowW,
                y2: by + 11,
                kind: 'circuit-flow',
                simId,
              });
            }
          }
          ctx.restore();
        };

        // 7a. Circuit border
        if (activeSim && visibleStrokes.length > 0) {
          let cMinX = Infinity,
            cMaxX = -Infinity,
            cMinY = Infinity,
            cMaxY = -Infinity;
          for (const st of visibleStrokes) {
            for (const p of st.points) {
              if (p.x < cMinX) cMinX = p.x;
              if (p.x > cMaxX) cMaxX = p.x;
              if (p.y < cMinY) cMinY = p.y;
              if (p.y > cMaxY) cMaxY = p.y;
            }
          }
          if (Number.isFinite(cMinX)) {
            const activeSwitchClosed =
              typeof activeSim.switchClosed === 'boolean'
                ? activeSim.switchClosed
                : simCircuitSwitchClosed;
            const activeShowElectrons =
              typeof activeSim.showElectrons === 'boolean'
                ? activeSim.showElectrons
                : simShowElectrons;
            const activeFlowDir: 'electrons' | 'conventional' =
              activeSim.flowDirection || simFlowDirection || 'electrons';
            drawLiveSimFrame(
              cMinX - 24,
              cMinY - 24,
              cMaxX - cMinX + 48,
              cMaxY - cMinY + 48,
              tc('⚡ Κύκλωμα', '⚡ Circuit'),
              isSimulating,
              'circuit-play',
              activeSim.id,
              activeSwitchClosed,
              { showElectrons: activeShowElectrons, flowDirection: activeFlowDir }
            );
          }
        }

        // 7b. Spring / Hooke's Law border (embraces all springs & hanging weights cleanly without overlapping title/buttons!)
        if (activeSpringSim && springOverlayHitRef.current) {
          const spHit = springOverlayHitRef.current;
          const visibleSpringAndWeightStrokes = activePage.strokes.filter(
            (s: any) =>
              visibleLayerIds.has(s.layerId) &&
              (s.shapeType === 'spring' || s.shapeType === 'hooked-weight')
          );
          const springCount = visibleSpringAndWeightStrokes.filter(
            (s: any) => s.shapeType === 'spring'
          ).length;
          let sMinX = Infinity,
            sMaxX = -Infinity,
            sMinY = Infinity,
            sMaxY = -Infinity;
          for (const st of visibleSpringAndWeightStrokes) {
            const sb = getStrokeBounds(st);
            if (sb.minX < sMinX) sMinX = sb.minX;
            if (sb.maxX > sMaxX) sMaxX = sb.maxX;
            if (sb.minY < sMinY) sMinY = sb.minY;
            if (sb.maxY > sMaxY) sMaxY = sb.maxY;
          }
          const rawBx = Number.isFinite(sMinX) ? sMinX - 24 : spHit.eqCenterX - 140;
          const rawBy = Number.isFinite(sMinY)
            ? Math.max(20, sMinY - 22)
            : Math.max(20, spHit.eqCenterY - (activeSpringSim.naturalLengthPx || 140) - 36);
          const rawBw = Number.isFinite(sMinX) ? sMaxX - sMinX + 48 : 280;
          const bw = Math.max(280, rawBw);
          const bx = Number.isFinite(sMinX)
            ? rawBx - Math.max(0, (bw - rawBw) / 2)
            : spHit.eqCenterX - bw / 2;
          const bh = Number.isFinite(sMinY)
            ? Math.max(180, sMaxY - sMinY + 52)
            : (activeSpringSim.naturalLengthPx || 140) + (activeSpringSim.amplitudePx || 55) + 110;
          drawLiveSimFrame(
            bx,
            rawBy,
            bw,
            bh,
            springCount > 1 ? tc('🌀 Νόμος Hooke', "🌀 Hooke's Law") : tc('🌀 Ελατήριο', '🌀 Spring'),
            isSpringSimulating && !isSpringPaused,
            'spring-play',
            activeSpringSim.id
          );
        }

        // 7c. Force / Pendulum / Incline border
        if (activeForceSim) {
          const ox = activeForceSim.originX;
          const oy = activeForceSim.originY;
          if (activeForceSim.mode === 'pendulum') {
            const L = activeForceSim.rodLengthPx || 230;
            drawLiveSimFrame(
              ox - L - 28,
              Math.max(18, oy - 28),
              L * 2 + 56,
              L + 84,
              tc('⏱️ Εκκρεμές (Drag & Drop)', '⏱️ Pendulum (Drag & Drop)'),
              !activeForceSim.isPaused,
              'force-play',
              activeForceSim.id
            );
          } else {
            drawLiveSimFrame(
              Math.max(16, ox - 200),
              Math.max(18, oy - 200),
              400,
              320,
              activeForceSim.mode === 'synthesis'
                ? tc('🎯 Σύνθεση Δυνάμεων', '🎯 Force Addition')
                : activeForceSim.mode === 'incline'
                ? tc('📐 Κεκλιμένο Επίπεδο', '📐 Inclined Plane')
                : tc('🎯 Ανάλυση Δύναμης (Drag Κορυφή)', '🎯 Force Components (Drag Tip)'),
              true,
              'force-play',
              activeForceSim.id
            );
          }
        }

        // 7d. Atom & 3D Molecule border
        for (const aSim of pageAtomSims) {
          let aMinX = Infinity,
            aMaxX = -Infinity,
            aMinY = Infinity,
            aMaxY = -Infinity;
          for (const at of aSim.atoms) {
            const rOut = at.outerRadiusPx || getNaturalOuterOrbitRadiusPx(at.z);
            if (at.x - rOut < aMinX) aMinX = at.x - rOut;
            if (at.x + rOut > aMaxX) aMaxX = at.x + rOut;
            if (at.y - rOut < aMinY) aMinY = at.y - rOut;
            if (at.y + rOut > aMaxY) aMaxY = at.y + rOut;
          }
          if (Number.isFinite(aMinX)) {
            const cx = (aMinX + aMaxX) / 2;
            const bx = Math.max(14, Math.min(aMinX - 24, cx - 230));
            const by = Math.max(18, aMinY - 72);
            const bw = Math.max(aMaxX - aMinX + 48, 460);
            const bh = (aSim.show3DMolecule ? 250 : 0) + (aMaxY - by) + 46;
            drawLiveSimFrame(
              bx,
              by,
              bw,
              bh,
              tc('⚛️ Άτομο & Χημεία', '⚛️ Atom & Chemistry'),
              aSim.isRotating !== false,
              'atom-play',
              aSim.id
            );
          }
        }

        // 7e. Heat & Thermodynamics Simulation Frame in Live PDF Mode
        for (const hSim of pageHeatSims) {
          if (hSim.objects.length > 0) {
            let minHX = Infinity, maxHX = -Infinity, minHY = Infinity, maxHY = -Infinity;
            for (const obj of hSim.objects) {
              if (obj.x < minHX) minHX = obj.x;
              if (obj.x + obj.width > maxHX) maxHX = obj.x + obj.width;
              if (obj.y < minHY) minHY = obj.y;
              if (obj.y + obj.height > maxHY) maxHY = obj.y + obj.height;
            }
            if (hSim.graph && hSim.graph.visible) {
              if (hSim.graph.x < minHX) minHX = hSim.graph.x;
              if (hSim.graph.x + hSim.graph.width > maxHX) maxHX = hSim.graph.x + hSim.graph.width;
              if (hSim.graph.y < minHY) minHY = hSim.graph.y;
              if (hSim.graph.y + hSim.graph.height > maxHY) maxHY = hSim.graph.y + hSim.graph.height;
            }
            if (Number.isFinite(minHX)) {
              drawLiveSimFrame(
                minHX - 16,
                minHY - 16,
                maxHX - minHX + 32,
                maxHY - minHY + 32,
                tc('🔥 Θερμότητα & Θερμοδυναμική', '🔥 Heat & Thermodynamics'),
                hSim.isRunning,
                'force-play',
                hSim.id
              );
            }
          }
        }

        livePdfSimButtonsRef.current = nextLiveBtns;
      } else {
        livePdfSimButtonsRef.current = [];
      }

      ctx.restore();
      const isSimInteractionLive =
        viewMode === 'editor' &&
        (showSimulationPanel ||
          Boolean(isSimulating) ||
          Boolean(isSpringSimulating && !isSpringPaused) ||
          Boolean(isSharedHeatVisuallyActive) ||
          Boolean(activeForceSim && activeForceSim.mode === 'pendulum' && !activeForceSim.isPaused) ||
          Boolean(forceSimAnim || forceSimAnimRef.current) ||
          Boolean(atomReactionAnim || atomReactionAnimRef.current) ||
          Boolean(showPendulumStopwatch) ||
          Boolean(showHeatStopwatch) ||
          isLivePdfMode ||
          Boolean(isTvReceiverMode));
      const willContinueSimRaf = Boolean(
        (isSimInteractionLive &&
          (anyCircuitActivelyFlowing ||
            (isSpringSimulating && !isSpringPaused) ||
            hasProposal ||
            springSettleAnim !== null ||
            springPhaseShiftAnim !== null ||
            hookeLineAnim !== null ||
            isHookeGraphDotPulseActive() ||
            forceSimAnim !== null ||
            forceSimAnimRef.current !== null ||
            anyAtomRotating ||
            draggingAtomHandleRef.current !== null ||
            atomReactionAnim !== null ||
            atomReactionAnimRef.current !== null ||
            (activeForceSim && activeForceSim.mode === 'pendulum' && !activeForceSim.isPaused) ||
            isSharedHeatVisuallyActive)) ||
          (circuitAlignFlashStart !== null && now - circuitAlignFlashStart <= 560)
      );
      if (willContinueSimRaf) {
        const activeLabels: string[] = [];
        if (anyCircuitActivelyFlowing) activeLabels.push(tc('⚡ Κύκλωμα', '⚡ Circuit'));
        if (isSpringSimulating && !isSpringPaused) activeLabels.push(tc('🌀 Ελατήριο', '🌀 Spring'));
        if (activeForceSim && activeForceSim.mode === 'pendulum' && !activeForceSim.isPaused)
          activeLabels.push(tc('🕰️ Εκκρεμές', '🕰️ Pendulum'));
        if (anyAtomRotating) activeLabels.push(tc('⚛️ 3D Μόριο', '⚛️ 3D Molecule'));
        if (isSharedHeatVisuallyActive) activeLabels.push(tc('🔥 Θερμότητα', '🔥 Heat'));
        if (activeLabels.length === 0) activeLabels.push(tc('✨ Μετάβαση', '✨ Transition'));
        recordSimFrameSample(performance.now() - simFrameStartMs, true, activeLabels);
        rafId = window.requestAnimationFrame(renderSimFrame);
      } else {
        recordSimFrameSample(performance.now() - simFrameStartMs, false, []);
      }
    };

    wakeSimCanvasImplRef.current = () => {
      if (!wakeQueued) {
        wakeQueued = true;
        window.cancelAnimationFrame(rafId);
        rafId = window.requestAnimationFrame(renderSimFrame);
      }
    };
    const handleCanvasLocaleChange = () => {
      effectCtx.renderStaticSceneRef?.current?.();
      wakeSimCanvasImplRef.current?.();
    };
    window.addEventListener('eb-locale-change', handleCanvasLocaleChange);
    rafId = window.requestAnimationFrame(renderSimFrame);
    return () => {
      window.removeEventListener('eb-locale-change', handleCanvasLocaleChange);
      wakeSimCanvasImplRef.current = null;
      window.cancelAnimationFrame(rafId);
      markSimLoopStopped();
    };
  
}
