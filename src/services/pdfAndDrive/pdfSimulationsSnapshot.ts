import {
  NotePage,
  StrokeObject,
  CircuitSimConfig,
  ForceSimConfig,
  HookeMeasurementRow,
  A4_GRID_STEP_PX,
  getPageLogicalWidth,
  getEffectivePaperColor,
  isDarkPaperColor,
} from '../../types/note';
import { tc } from '../../i18n/canvasLocale';
import {
  computeResistorOrSpringPoints,
  distance,
  analyzeCircuitForSimulation,
} from '../../utils/geometryAndAlgorithms';
import {
  getPeriodicElementByZ,
  validateAndCorrectChemicalEquation,
  get3DMoleculeModel,
  inferReactionFromCanvasAtoms,
  getNaturalNucleusRadiusPx,
  getNaturalOuterOrbitRadiusPx,
  normalizeCovalentAtomPositions,
} from '../../utils/periodicTableData';
import { getStrokeBounds, type PdfExportOptions } from './pdfTypesAndHelpers';

function isCircuitEligibleStrokeForPdf(s: StrokeObject): boolean {
  if (!s.isShape) return false;
  if (s.shapeType === 'line') {
    if (s.arrowStart || s.arrowEnd) return false;
    if (s.points[0]?.twist === 999) return false;
    if (s.fillStyle && s.fillStyle !== 'none') return false;
    return s.points.length >= 2;
  }
  return (
    s.shapeType === 'battery' ||
    s.shapeType === 'voltage-source' ||
    s.shapeType === 'bulb' ||
    s.shapeType === 'bulb-symbol' ||
    s.shapeType === 'resistor' ||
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
    s.shapeType === 'voltmeter-label'
  );
}

function isPointNearSegment(
  p: { x: number; y: number },
  a: { x: number; y: number },
  b: { x: number; y: number },
  tol: number
): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(p.x - a.x, p.y - a.y) <= tol;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  return Math.hypot(p.x - projX, p.y - projY) <= tol;
}

function areStrokesWithinCircuitTolForPdf(a: StrokeObject, b: StrokeObject, tol = 40): boolean {
  for (const pt of a.points) {
    if (b.points.length === 1) {
      if (Math.hypot(pt.x - b.points[0].x, pt.y - b.points[0].y) <= tol) return true;
    } else {
      for (let i = 0; i < b.points.length - 1; i++) {
        if (isPointNearSegment(pt, b.points[i], b.points[i + 1], tol)) return true;
      }
    }
  }
  for (const pt of b.points) {
    if (a.points.length === 1) {
      if (Math.hypot(pt.x - a.points[0].x, pt.y - a.points[0].y) <= tol) return true;
    } else {
      for (let i = 0; i < a.points.length - 1; i++) {
        if (isPointNearSegment(pt, a.points[i], a.points[i + 1], tol)) return true;
      }
    }
  }
  return false;
}

function getExpandedCircuitClustersForPdf(
  page: NotePage,
  visibleLayerIds: Set<string>
): { sim: CircuitSimConfig; strokes: StrokeObject[] }[] {
  const allVisible = (page.strokes || []).filter(
    (s) => visibleLayerIds.size === 0 || !s.layerId || visibleLayerIds.has(s.layerId)
  );
  const clusters: { sim: CircuitSimConfig; strokes: StrokeObject[] }[] = [];

  for (const sim of page.circuitSims || []) {
    const baseSet = new Set(sim.strokeIds || []);
    const groupIds = new Set(
      allVisible
        .filter((s) => baseSet.has(s.id) && isCircuitEligibleStrokeForPdf(s) && s.groupId)
        .map((s) => s.groupId!)
    );
    const out = new Set<string>();
    for (const s of allVisible) {
      if (
        isCircuitEligibleStrokeForPdf(s) &&
        (baseSet.has(s.id) || (s.groupId && groupIds.has(s.groupId)))
      ) {
        out.add(s.id);
      }
    }
    const otherSimIds = new Set<string>();
    for (const other of page.circuitSims || []) {
      if (other.id === sim.id) continue;
      for (const id of other.strokeIds || []) otherSimIds.add(id);
    }
    const eligible = allVisible.filter(
      (s) => !otherSimIds.has(s.id) && (out.has(s.id) || isCircuitEligibleStrokeForPdf(s))
    );
    let changed = true;
    while (changed) {
      changed = false;
      const currentMembers = eligible.filter((s) => out.has(s.id));
      for (const cand of eligible) {
        if (out.has(cand.id)) continue;
        if (currentMembers.some((m) => areStrokesWithinCircuitTolForPdf(cand, m, 40))) {
          out.add(cand.id);
          changed = true;
          if (cand.groupId) {
            for (const g of allVisible) {
              if (g.groupId === cand.groupId && !out.has(g.id)) {
                out.add(g.id);
              }
            }
          }
        }
      }
    }
    const clusterStrokes = allVisible.filter((s) => out.has(s.id));
    if (clusterStrokes.length >= 2) {
      clusters.push({ sim, strokes: clusterStrokes });
    }
  }

  return clusters;
}

interface PdfParticleSubSeg {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  effLen: number;
}

interface PdfPreparedParticleChain {
  subSegs: PdfParticleSubSeg[];
  cumEffDist: number[];
  totalEffLen: number;
  count: number;
  stepDist: number;
  avgSpeed: number;
}

function buildParticleChainsForPdf(
  simData: ReturnType<typeof analyzeCircuitForSimulation>
): PdfPreparedParticleChain[] {
  interface SimChainWork {
    startPt: { x: number; y: number };
    endPt: { x: number; y: number };
    subSegs: PdfParticleSubSeg[];
    rawEffLen: number;
    weightedSpeed: number;
    avgSpeed: number;
  }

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
        const d = Math.hypot(polyPts[i + 1].x - polyPts[i].x, polyPts[i + 1].y - polyPts[i].y);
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
      const subSegs: PdfParticleSubSeg[] = [];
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
      });
    }

    const CHAIN_JOIN_TOL = 18;
    let mergedChain = true;
    while (mergedChain && workChains.length > 1) {
      mergedChain = false;
      for (let pass = 0; pass < 2 && !mergedChain; pass++) {
        for (let i = 0; i < workChains.length && !mergedChain; i++) {
          const a = workChains[i];
          const outMatches: number[] = [];
          for (let j = 0; j < workChains.length; j++) {
            if (i === j) continue;
            const b = workChains[j];
            if (Math.abs(a.avgSpeed - b.avgSpeed) > 0.38) continue;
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
              if (Math.abs(c.avgSpeed - b.avgSpeed) > 0.38) continue;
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
    const count = Math.max(1, Math.round(totalEffLen / 32));
    const stepDist = totalEffLen / count;
    return {
      subSegs: wc.subSegs,
      cumEffDist,
      totalEffLen,
      count,
      stepDist,
      avgSpeed: wc.avgSpeed,
    };
  });
}

function getValidForceSimsForPdf(
  page: NotePage,
  visibleLayerIds?: Set<string>
): ForceSimConfig[] {
  const strokes = page.strokes || [];
  const strokeMap = new Map(strokes.map((s) => [s.id, s]));
  const isStrokeVisible = (st: StrokeObject) =>
    !visibleLayerIds || visibleLayerIds.size === 0 || !st.layerId || visibleLayerIds.has(st.layerId);
  return (page.forceSims || []).filter((sim) => {
    if (sim.primaryStrokeId) {
      const pSt = strokeMap.get(sim.primaryStrokeId);
      if (!pSt || pSt.attachedToSpringId || !isStrokeVisible(pSt)) return false;
      if (
        sim.mode === 'analysis' &&
        (!sim.step || sim.step === 0) &&
        (!sim.anMode || sim.anMode === 'none') &&
        pSt.shapeType === 'arrow' &&
        pSt.points.length >= 2
      ) {
        const p0 = pSt.points[0];
        const hasBranchingSiblingArrow = strokes.some(
          (other) =>
            other.id !== pSt.id &&
            (other.shapeType === 'arrow' || Boolean(other.arrowEnd)) &&
            other.points.length >= 2 &&
            Math.hypot(other.points[0].x - p0.x, other.points[0].y - p0.y) <= 45
        );
        if (hasBranchingSiblingArrow) return false;
      }
    }
    if (
      (sim.mode === 'synthesis' || sim.mode === 'incline' || sim.mode === 'pendulum') &&
      sim.secondaryStrokeId
    ) {
      const sSt = strokeMap.get(sim.secondaryStrokeId);
      if (!sSt || sSt.attachedToSpringId || !isStrokeVisible(sSt)) return false;
    }
    return true;
  });
}

export function getActiveForceSimForPdf(
  page: NotePage,
  visibleLayerIds?: Set<string>
): ForceSimConfig | null {
  const valid = getValidForceSimsForPdf(page, visibleLayerIds);
  if (valid.length === 0) return null;
  return valid.find((sim) => sim.id === page.activeForceSimId) || valid[0];
}

/**
 * Renders a static snapshot of all active simulations on a page (atoms, 3D molecules, circuits,
 * force vectors/pendulums/inclines, and spring graphs) when exporting to PDF.
 */
export function drawPageSimulationsSnapshotForPdf(
  ctx: CanvasRenderingContext2D,
  page: NotePage,
  options?: PdfExportOptions,
  skipCircuits = false,
  skipForces = false,
  skipHooke = false
) {
  const visibleLayerIds = new Set(
    (page.layers || []).filter((l) => l.visible).map((l) => l.id)
  );

  // 0. Circuit Simulations (Glowing Bulbs, Fans, Interactive Switch with Green/Red Dot, and Clean Charge Spheres when Switch is Closed!)
  if (!skipCircuits) {
    const circuitClusters = getExpandedCircuitClustersForPdf(page, visibleLayerIds);
    const isThisActivePage = options?.activePageId === page.id;
    const activeCircuitId =
      page.activeCircuitSimId && circuitClusters.some((c) => c.sim.id === page.activeCircuitSimId)
        ? page.activeCircuitSimId
        : circuitClusters[0]?.sim.id;

    for (const { sim, strokes: clusterStrokes } of circuitClusters) {
      const isThisActiveSim =
        isThisActivePage && Boolean(options?.isCircuitSimulating) && sim.id === activeCircuitId;
      const switchClosed =
        typeof sim.switchClosed === 'boolean'
          ? sim.switchClosed
          : isThisActiveSim && options?.circuitSwitchClosed !== undefined
            ? options.circuitSwitchClosed
            : false;
      const showElectrons =
        typeof sim.showElectrons === 'boolean'
          ? sim.showElectrons
          : isThisActiveSim && options?.circuitShowElectrons !== undefined
            ? options.circuitShowElectrons
            : true;
      const flowDir =
        sim.flowDirection ||
        (isThisActiveSim && options?.circuitFlowDirection
          ? options.circuitFlowDirection
          : 'electrons');
      const showDarkTrack =
        typeof sim.showDarkWireTrack === 'boolean'
          ? sim.showDarkWireTrack
          : isThisActiveSim
            ? Boolean(options?.circuitShowDarkWireTrack)
            : false;

      const simData = analyzeCircuitForSimulation(clusterStrokes, switchClosed);
      if (simData.components.length === 0) continue;

      // 0A. Optional dark conductive tube track behind particles
      if (showDarkTrack && simData.wireSegments.length > 0) {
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

      // 0B. Bulb Glow, Radiating Light Rays & Heated Filament (when active / switch closed!)
      for (const cs of simData.components) {
        if (cs.comp.kind !== 'bulb' || !cs.active || cs.powerFactor <= 0.01) continue;
        const b = cs.comp;
        const domeCx = b.cx;
        const domeRx = Math.max(14, Math.min(b.w * 0.27, b.h * 0.34));
        const domeRy = Math.max(14, b.h * 0.33);
        const domeCy = b.minY + domeRy + b.h * 0.02;
        const domeR = Math.max(16, (domeRx + domeRy) / 2);
        const pwr = Math.min(1.6, Math.max(0.45, cs.powerFactor));
        const glowRadius = domeR * (2.05 + pwr * 1.25);

        ctx.save();
        const grad = ctx.createRadialGradient(
          domeCx,
          domeCy,
          domeR * 0.12,
          domeCx,
          domeCy,
          glowRadius
        );
        grad.addColorStop(0, `rgba(254, 240, 138, ${Math.min(0.92, 0.72 * pwr)})`);
        grad.addColorStop(0.45, `rgba(250, 204, 21, ${Math.min(0.65, 0.44 * pwr)})`);
        grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(domeCx, domeCy, glowRadius, 0, Math.PI * 2);
        ctx.fill();

        const numRays = 12;
        const startAng = -Math.PI * 1.18;
        const endAng = Math.PI * 0.18;
        ctx.lineCap = 'round';
        for (let i = 0; i < numRays; i++) {
          const ang = startAng + ((endAng - startAng) * i) / (numRays - 1);
          const rInner = domeR * 1.14;
          const rOuter = domeR * (1.52 + 0.56 * pwr);
          ctx.strokeStyle = `rgba(245, 158, 11, ${Math.min(0.95, 0.78 * pwr)})`;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(domeCx + Math.cos(ang) * rInner, domeCy + Math.sin(ang) * rInner);
          ctx.lineTo(domeCx + Math.cos(ang) * rOuter, domeCy + Math.sin(ang) * rOuter);
          ctx.stroke();
        }

        const filY = domeCy - domeRy * 0.02;
        const coilHalfW = Math.max(7, domeRx * 0.34);
        const coilHalfH = Math.max(4, domeRy * 0.15);
        const filLeftX = domeCx - coilHalfW;
        const filRightX = domeCx + coilHalfW;
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 3.2;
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
        ctx.stroke();
        ctx.restore();
      }

      // 0C. Fan / Propeller Blades
      for (const cs of simData.components) {
        if (cs.comp.kind !== 'fan') continue;
        const f = cs.comp;
        const rOuter = Math.max(20, Math.min(f.w * 0.36, f.h * 0.45));
        const rHub = Math.max(5.5, rOuter * 0.22);
        const fanStrokes = clusterStrokes.filter((s) => f.strokeIds.includes(s.id));
        const ringStroke = fanStrokes.find((s) => s.shapeType === 'fan' && s.points.length > 2);
        const bladeStroke = fanStrokes.find((s) => s.shapeType === 'fan-blade');
        const ringPerimeterColor = ringStroke?.color || '#1e293b';
        const bladeFillColor =
          bladeStroke?.fillStyle === 'none'
            ? 'transparent'
            : bladeStroke?.fillColor || bladeStroke?.color || '#0284c7';
        const bladeBorderColor = bladeStroke?.color || '#0369a1';

        ctx.save();
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 2.8;
        ctx.lineCap = 'round';
        if (f.cx - rOuter > f.minX + 2) {
          ctx.beginPath();
          ctx.moveTo(f.minX, f.cy);
          ctx.lineTo(f.cx - rOuter, f.cy);
          ctx.stroke();
        }
        if (f.maxX > f.cx + rOuter + 2) {
          ctx.beginPath();
          ctx.moveTo(f.cx + rOuter, f.cy);
          ctx.lineTo(f.maxX, f.cy);
          ctx.stroke();
        }

        ctx.fillStyle = '#cbd5e1';
        ctx.strokeStyle = ringPerimeterColor;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(f.cx, f.cy, rOuter, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        for (let b = 0; b < 3; b++) {
          const baseAng = (b * Math.PI * 2) / 3 - Math.PI / 2;
          const bladeLen = rOuter * 0.85;
          const spread = 0.36;
          ctx.beginPath();
          ctx.moveTo(
            f.cx + Math.cos(baseAng - 0.18) * rHub * 0.85,
            f.cy + Math.sin(baseAng - 0.18) * rHub * 0.85
          );
          const arcSteps = 10;
          for (let k = 0; k <= arcSteps; k++) {
            const t = k / arcSteps;
            const ang = baseAng - spread + t * (spread * 2);
            const rCurve = bladeLen * (0.86 + 0.14 * Math.sin(t * Math.PI));
            ctx.lineTo(f.cx + Math.cos(ang) * rCurve, f.cy + Math.sin(ang) * rCurve);
          }
          ctx.lineTo(
            f.cx + Math.cos(baseAng + 0.18) * rHub * 0.85,
            f.cy + Math.sin(baseAng + 0.18) * rHub * 0.85
          );
          ctx.closePath();
          if (bladeFillColor !== 'transparent') {
            ctx.fillStyle = bladeFillColor;
            ctx.fill();
          }
          ctx.strokeStyle = bladeBorderColor;
          ctx.lineWidth = 1.9;
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(f.cx, f.cy, rHub, 0, Math.PI * 2);
        ctx.fillStyle = bladeFillColor !== 'transparent' ? bladeFillColor : bladeBorderColor;
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.restore();
      }

      // 0D. Charge Carriers / Electrons along Continuous Particle Chains (ONLY when switch is CLOSED & current flows!)
      if (
        showElectrons &&
        simData.isCircuitClosed &&
        (!simData.autoSwitch || simData.autoSwitch.closed) &&
        simData.wireSegments.length > 0
      ) {
        const particleChains = buildParticleChainsForPdf(simData);
        const sw = simData.autoSwitch;
        if (particleChains.length > 0) {
          ctx.save();
          if (flowDir === 'electrons') {
            ctx.fillStyle = '#84cc16';
            ctx.shadowColor = '#4ade80';
            ctx.shadowBlur = 7;
          } else {
            ctx.fillStyle = '#38bdf8';
            ctx.shadowColor = '#0ea5e9';
            ctx.shadowBlur = 7;
          }

          for (const chain of particleChains) {
            const { subSegs, cumEffDist, count, stepDist } = chain;
            const rawOffset = stepDist * 0.35;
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

              ctx.beginPath();
              ctx.arc(px, py, 4.8, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.restore();
        }
      }

      // 0E. Automatic Switch on the Left Vertical Conductor (with Green 🟢 or Red 🔴 indicator dot)
      if (simData.autoSwitch) {
        const sw = simData.autoSwitch;
        ctx.save();
        const paperBg = getEffectivePaperColor(page);
        ctx.strokeStyle = paperBg;
        ctx.lineWidth = showDarkTrack ? 16 : 10;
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
          ctx.beginPath();
          ctx.arc(knobX, knobY, 6.4, 0, Math.PI * 2);
          ctx.fillStyle = '#ef4444';
          ctx.fill();
          ctx.strokeStyle = '#fecaca';
          ctx.lineWidth = 1.6;
          ctx.stroke();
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
          ctx.beginPath();
          ctx.arc(knobX, knobY, 6.4, 0, Math.PI * 2);
          ctx.fillStyle = '#22c55e';
          ctx.fill();
          ctx.strokeStyle = '#bbf7d0';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }
  // 1. Atom & Chemistry Simulations (Bohr Orbits, Paired Electrons, Bonds, Reaction Header & 3D Molecule)
  const atomPalette = ['#2563eb', '#dc2626', '#7c3aed', '#0d9488', '#d97706', '#db2777'];
  for (const aSim of page.atomSims || []) {
    if (!aSim.atoms || aSim.atoms.length === 0) continue;
    let minX = Infinity,
      maxX = -Infinity,
      minY = Infinity,
      maxY = -Infinity;
    const normAtoms = normalizeCovalentAtomPositions(aSim.atoms, aSim.bonds);
    for (const at of normAtoms) {
      const rOut = at.outerRadiusPx || getNaturalOuterOrbitRadiusPx(at.z);
      if (at.x - rOut < minX) minX = at.x - rOut;
      if (at.x + rOut > maxX) maxX = at.x + rOut;
      if (at.y - rOut < minY) minY = at.y - rOut;
      if (at.y + rOut > maxY) maxY = at.y + rOut;
    }
    const rScale = Math.max(0.55, Math.min(3.0, aSim.reactionScale || 1));
    const simCenterX =
      aSim.reactionBarX !== undefined
        ? aSim.reactionBarX
        : Number.isFinite(minX)
        ? (minX + maxX) / 2
        : 360;
    const topBarY =
      aSim.reactionBarY !== undefined
        ? aSim.reactionBarY
        : Math.max(28, (Number.isFinite(minY) ? minY : 180) - 54);

    if (aSim.showReactionEquation) {
      const inferred = inferReactionFromCanvasAtoms(aSim.atoms.map((a) => a.z));
      const rawForCheck =
        aSim.userRawReactionText || aSim.reactionEquationText || inferred.equationDisplay;
      const chemVal = validateAndCorrectChemicalEquation(
        rawForCheck,
        aSim.reactionEquationText
      );
      ctx.save();
      ctx.font = 'bold 15px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      const eqText = chemVal.correctedEquation || rawForCheck;
      const cardW = Math.max(210, ctx.measureText(eqText).width + 86);
      const scaledCardW = cardW * rScale;
      const scaledCardX = Math.max(8, simCenterX - scaledCardW / 2);
      ctx.translate(scaledCardX, topBarY);
      ctx.scale(rScale, rScale);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
      ctx.strokeStyle = chemVal.hasCorrections ? '#fca5a5' : '#cbd5e1';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(0, 0, cardW, 38, 12);
      ctx.fill();
      ctx.stroke();

      let curX = 18;
      const midY = 19;
      for (const seg of chemVal.segments) {
        const w = ctx.measureText(seg.text).width;
        if (seg.isCorrection && seg.text.trim()) {
          ctx.fillStyle = '#dc2626';
        } else {
          ctx.fillStyle = '#0f172a';
        }
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(seg.text, curX, midY);
        curX += w + (seg.isCorrection ? 1 : 0);
      }
      ctx.restore();
    }

    if (aSim.showAtomsBelowReaction !== false) {
      const covalentSharedByAtom = new Map<string, number>();
      for (const b of aSim.bonds || []) {
        if (b.kind === 'covalent') {
          covalentSharedByAtom.set(
            b.fromAtomId,
            (covalentSharedByAtom.get(b.fromAtomId) || 0) + (b.count || 1)
          );
          covalentSharedByAtom.set(
            b.toAtomId,
            (covalentSharedByAtom.get(b.toAtomId) || 0) + (b.count || 1)
          );
        }
      }
      const colorByZ = new Map<number, string>();
      const colByAtomId = new Map<string, string>();
      normAtoms.forEach((atom, atomIdx) => {
        if (!colorByZ.has(atom.z)) {
          colorByZ.set(atom.z, atom.color || atomPalette[colorByZ.size % atomPalette.length]);
        }
        const el = getPeriodicElementByZ(atom.z);
        const col = atom.customColor
          ? atom.color || colorByZ.get(atom.z)!
          : colorByZ.get(atom.z)!;
        colByAtomId.set(atom.id, col);
        const rOuter = atom.outerRadiusPx || getNaturalOuterOrbitRadiusPx(atom.z);
        const rNuc = Math.max(13, Math.min(26, getNaturalNucleusRadiusPx(atom.z)));
        const nShells = Math.max(1, el.shells.length);

        const atomCovBondAngles: number[] = [];
        for (const cb of aSim.bonds || []) {
          if (cb.kind !== 'covalent') continue;
          const otherId =
            cb.fromAtomId === atom.id
              ? cb.toAtomId
              : cb.toAtomId === atom.id
              ? cb.fromAtomId
              : null;
          if (!otherId) continue;
          const otherAt = normAtoms.find((a) => a.id === otherId);
          if (otherAt) {
            atomCovBondAngles.push(Math.atan2(otherAt.y - atom.y, otherAt.x - atom.x));
          }
        }

        for (let s = 0; s < nShells; s++) {
          const isOuter = s === nShells - 1;
          const r_s =
            nShells === 1
              ? rOuter
              : rNuc + 14 + ((rOuter - (rNuc + 14)) * (s + 1)) / nShells;
          ctx.save();
          ctx.strokeStyle = col;
          ctx.globalAlpha = isOuter ? 0.85 : 0.35;
          ctx.lineWidth = isOuter ? 1.8 : 1.1;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.arc(atom.x, atom.y, r_s, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();

          const covUsed = isOuter ? covalentSharedByAtom.get(atom.id) || 0 : 0;
          const initShellE = Math.max(0, el.shells[s] + (isOuter ? atom.extraElectrons || 0 : 0));
          const eCount = Math.max(0, initShellE - covUsed);
          if (eCount <= 0) continue;
          const naturalPairs =
            s === 0 || !isOuter
              ? Math.floor(initShellE / 2)
              : initShellE <= 4
              ? 0
              : Math.min(Math.floor(initShellE / 2), initShellE - 4);
          const numPairs = Math.min(Math.floor(eCount / 2), naturalPairs);
          const numUnpaired = Math.max(0, eCount - numPairs * 2);
          const totalSlots = Math.max(1, numPairs + numUnpaired);
          const pairHalfAng = Math.min(0.16, 6.5 / r_s);
          const eAngles: number[] = [];
          for (let g = 0; g < totalSlots; g++) {
            const slotAng = atomIdx * 0.55 - Math.PI / 2 + (g * Math.PI * 2) / totalSlots;
            if (g < numPairs) {
              eAngles.push(slotAng - pairHalfAng);
              eAngles.push(slotAng + pairHalfAng);
            } else {
              eAngles.push(slotAng);
            }
          }
          for (const ang of eAngles) {
            let rEff = r_s;
            if (isOuter && atomCovBondAngles.length > 0) {
              let maxBondOverlap = 0;
              for (const bAng of atomCovBondAngles) {
                const cosDiff = Math.cos(ang - bAng);
                if (cosDiff > 0) {
                  maxBondOverlap = Math.max(maxBondOverlap, Math.pow(cosDiff, 8));
                }
              }
              if (maxBondOverlap > 0.001) {
                rEff = Math.max(rNuc + 10, r_s - 5.2 * maxBondOverlap);
              }
            }
            const ex = atom.x + rEff * Math.cos(ang);
            const ey = atom.y + rEff * Math.sin(ang);
            ctx.save();
            ctx.fillStyle = col;
            ctx.globalAlpha = isOuter ? 0.96 : 0.5;
            ctx.beginPath();
            ctx.arc(ex, ey, isOuter ? 4.2 : 3.1, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }

        // Nucleus
        ctx.save();
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.arc(atom.x, atom.y, rNuc, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = col;
        ctx.globalAlpha = 1;
        ctx.stroke();

        // Symbol badge below nucleus
        const isSingleAtom = normAtoms.length === 1;
        const labelTxt = isSingleAtom ? `${el.symbol} , ${el.nameEl}` : el.symbol;
        ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
        const bw = Math.max(32, ctx.measureText(labelTxt).width + 20);
        const bx = atom.x - bw / 2;
        const by = atom.y + rNuc + 4;
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, 22, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = col;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(labelTxt, atom.x + 3, by + 11);
        ctx.restore();
      });

      // Σχεδίαση ομοιοπολικών δεσμών (σιέλ έλλειψη & κοινά ζεύγη ηλεκτρονίων) στο PDF
      for (const bond of aSim.bonds || []) {
        if (bond.kind !== 'covalent') continue;
        const fromAt = normAtoms.find((a) => a.id === bond.fromAtomId);
        const toAt = normAtoms.find((a) => a.id === bond.toAtomId);
        if (!fromAt || !toAt) continue;
        const natFrom = getNaturalOuterOrbitRadiusPx(fromAt.z);
        const natTo = getNaturalOuterOrbitRadiusPx(toAt.z);
        const rFrom = fromAt.outerRadiusPx || natFrom;
        const rTo = toAt.outerRadiusPx || natTo;
        const dx = toAt.x - fromAt.x;
        const dy = toAt.y - fromAt.y;
        const dist = Math.max(1, Math.hypot(dx, dy));
        const ux = dx / dist;
        const uy = dy / dist;
        const nx = -uy;
        const ny = ux;
        const midOverlapX = (fromAt.x + ux * rFrom + (toAt.x - ux * rTo)) / 2;
        const midOverlapY = (fromAt.y + uy * rFrom + (toAt.y - uy * rTo)) / 2;
        const avgBondScale = Math.max(
          0.55,
          Math.min(2.2, (rFrom / natFrom + rTo / natTo) / 2)
        );
        const halfShellGap = Math.max(8 * avgBondScale, (dist - (rFrom + rTo)) / 2);

        ctx.save();
        ctx.translate(midOverlapX, midOverlapY);
        ctx.rotate(Math.atan2(dy, dx));
        ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
        ctx.strokeStyle = 'rgba(2, 132, 199, 0.65)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([3, 3]);
        const capRadialRx = Math.min(15 * avgBondScale, halfShellGap + 1.5 * avgBondScale);
        const capPerpRy = (9.5 + (bond.count - 1) * 6.2) * avgBondScale;
        ctx.beginPath();
        ctx.ellipse(0, 0, capRadialRx, capPerpRy, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        const colFrom = colByAtomId.get(fromAt.id) || '#2563eb';
        const colTo = colByAtomId.get(toAt.id) || '#ef4444';
        const pairSpacingPerp = 12.4 * avgBondScale;
        const radialPairSep = 3.8 * avgBondScale;
        for (let pIdx = 0; pIdx < bond.count; pIdx++) {
          const pairOffsetPerp = (pIdx - (bond.count - 1) / 2) * pairSpacingPerp;
          const pairCenterX = midOverlapX + nx * pairOffsetPerp;
          const pairCenterY = midOverlapY + ny * pairOffsetPerp;
          const e1x = pairCenterX - ux * radialPairSep;
          const e1y = pairCenterY - uy * radialPairSep;
          const e2x = pairCenterX + ux * radialPairSep;
          const e2y = pairCenterY + uy * radialPairSep;

          ctx.save();
          ctx.fillStyle = colFrom;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(e1x, e1y, 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = colTo;
          ctx.beginPath();
          ctx.arc(e2x, e2y, 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    if (aSim.show3DMolecule) {
      const inferred = inferReactionFromCanvasAtoms(aSim.atoms.map((a) => a.z));
      const mol3D = get3DMoleculeModel(
        aSim.activeReactionTerm || aSim.reactionEquationText || inferred.equationDisplay,
        aSim.atoms.map((a) => a.z),
        aSim.selected3DMolId || aSim.activeReactionTerm
      );
      const boxW = 440;
      const boxH = 224;
      const defaultBoxX = Math.max(18, simCenterX - boxW / 2);
      const defaultBoxY =
        aSim.showReactionEquation === false && aSim.showAtomsBelowReaction === false
          ? Math.max(36, (aSim.atoms[0]?.y ?? 220) - boxH / 2)
          : aSim.showAtomsBelowReaction === false
          ? topBarY + 50
          : Math.max(topBarY + 60, (Number.isFinite(maxY) ? maxY : 320) + 38);
      const boxX = aSim.mol3DBoxX ?? defaultBoxX;
      const boxY = aSim.mol3DBoxY ?? defaultBoxY;
      const cx3d = boxX + boxW * 0.45;
      const cy3d = boxY + 118;

      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxH, 16);
      ctx.fill();
      ctx.stroke();
      ctx.font = 'bold 13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(`🧊 ${mol3D.nameEl}`, boxX + 14, boxY + 20);

      const yaw = aSim.rot3DYaw ?? 0.42;
      const pitch = aSim.rot3DPitch ?? 0.24;
      const cosY = Math.cos(yaw),
        sinY = Math.sin(yaw);
      const cosP = Math.cos(pitch),
        sinP = Math.sin(pitch);
      const scale3D = 64;
      const proj = (x: number, y: number, z3d: number) => {
        const x1 = x * cosY + z3d * sinY;
        const z1 = -x * sinY + z3d * cosY;
        const y2 = y * cosP - z1 * sinP;
        const z2 = y * sinP + z1 * cosP;
        const persp = 1 / (1 - z2 * 0.14);
        return { px: cx3d + x1 * scale3D * persp, py: cy3d + y2 * scale3D * persp, z2, persp };
      };
      const projAtoms = mol3D.atoms.map((at, idx) => {
        const p = proj(at.x, at.y, at.z3d);
        return { ...at, idx, px: p.px, py: p.py, depth: p.z2, rPx: 22 * at.radiusFactor * p.persp };
      });
      for (const b of mol3D.bonds) {
        const a1 = projAtoms[b.fromIdx];
        const a2 = projAtoms[b.toIdx];
        if (!a1 || !a2) continue;
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(a1.px, a1.py);
        ctx.lineTo(a2.px, a2.py);
        ctx.stroke();
      }
      for (const at of [...projAtoms].sort((a, b) => a.depth - b.depth)) {
        ctx.fillStyle = at.color;
        ctx.beginPath();
        ctx.arc(at.px, at.py, at.rPx, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(at.symbol, at.px, at.py);
      }
      ctx.restore();
    }
  }

  // 2. Spring Simulations — Hooke's Law Table of Values & Elastic Deformation Diagram F_ελ(N) – Δl(cm)
  const springSims = page.springSims || [];
  const hookeSim = !skipHooke
    ? springSims.find(
        (sm) => Boolean(sm.showHookeCanvasTable) || Boolean(sm.graphs?.hooke?.visible)
      )
    : undefined;
  if (hookeSim) {
    const oneMmPx = 4.6;
    const w = getPageLogicalWidth(page);
    const isDarkGrid = isDarkPaperColor(getEffectivePaperColor(page));
    const axisInk = isDarkGrid ? '#f8fafc' : '#0f172a';

    const getSpringLengthPx = (sp: StrokeObject): number => {
      if (sp.points.length >= 4) {
        const sTerm = {
          x: (sp.points[0].x + sp.points[3].x) / 2,
          y: (sp.points[0].y + sp.points[3].y) / 2,
        };
        const eTerm = {
          x: (sp.points[1].x + sp.points[2].x) / 2,
          y: (sp.points[1].y + sp.points[2].y) / 2,
        };
        return Math.max(8, Math.hypot(eTerm.x - sTerm.x, eTerm.y - sTerm.y));
      }
      if (sp.points.length >= 2) {
        const p0 = sp.points[0];
        const p1 = sp.points[sp.points.length - 1];
        return Math.max(8, Math.hypot(p1.x - p0.x, p1.y - p0.y));
      }
      return 92;
    };

    const getWeightChainCount = (rootWeightId: string): number => {
      const visited = new Set<string>();
      const queue = [rootWeightId];
      while (queue.length > 0) {
        const currId = queue.shift()!;
        if (visited.has(currId)) continue;
        const st = (page.strokes || []).find((s) => s.id === currId);
        if (!st) continue;
        visited.add(currId);
        for (const s of page.strokes || []) {
          if (s.attachedToWeightId === currId && !visited.has(s.id)) {
            queue.push(s.id);
          }
        }
      }
      return visited.size;
    };

    const plottedSet = new Set<number>(hookeSim.hookePlottedWeights || []);
    for (const sm of springSims) {
      for (const pw of sm.hookePlottedWeights || []) {
        plottedSet.add(pw);
      }
    }

    const byWeight = new Map<number, HookeMeasurementRow>();
    const allSprings = (page.strokes || []).filter((s) => s.shapeType === 'spring');
    for (const sp of allSprings) {
      const ptr = (page.strokes || []).find(
        (s) => s.attachedToSpringId === sp.id && s.points.length >= 2
      );
      if (!ptr) continue;
      const spLen = getSpringLengthPx(sp);
      const sm = springSims.find((m) => m.eqSpringStrokeId === sp.id);
      const ptrColor = ptr.color || '#dc2626';
      if (sm) {
        const chainCount = getWeightChainCount(sm.massStrokeId);
        const forceN = chainCount * 1.0;
        const smL0Mm = Math.round(sm.naturalLengthPx / oneMmPx);
        const smDeltaLMm = Math.round(Math.abs(spLen - sm.naturalLengthPx) / oneMmPx);
        byWeight.set(chainCount, {
          id: `hm-pdf-${sp.id}-${chainCount}`,
          weightsCount: chainCount,
          forceN,
          lengthMm: smL0Mm + smDeltaLMm,
          deltaLMm: smDeltaLMm,
          plotted: plottedSet.has(chainCount),
          springStrokeId: sp.id,
          pointerColor: ptrColor,
        });
      } else {
        const spLMm = Math.round(spLen / oneMmPx);
        byWeight.set(0, {
          id: `hm-pdf-${sp.id}-0`,
          weightsCount: 0,
          forceN: 0,
          lengthMm: spLMm,
          deltaLMm: 0,
          plotted: plottedSet.has(0),
          springStrokeId: sp.id,
          pointerColor: ptrColor,
        });
      }
    }

    const recordedRows = Array.from(byWeight.values()).sort(
      (a, b) => a.weightsCount - b.weightsCount || a.deltaLMm - b.deltaLMm
    );

    const eqSpring =
      (page.strokes || []).find((s) => s.id === hookeSim.eqSpringStrokeId) || allSprings[0];
    const eqSpBounds = eqSpring
      ? getStrokeBounds(eqSpring)
      : { minX: 200, maxX: 260, minY: 80, maxY: 260 };
    const hCfg = hookeSim.graphs?.hooke || { visible: false };
    const defaultHookeW = 248;
    const hW = Math.max(160, Math.min(520, hCfg.width || defaultHookeW));
    const uiScale = Math.max(0.66, Math.min(1.24, hW / defaultHookeW));
    const hPlotH = Math.max(70, Math.min(280, (hCfg.height || 62) * 2));
    const baseDefaultX = Math.max(20, eqSpBounds.maxX + 56);
    const defaultHookeX = Math.min(baseDefaultX, w - hW - 14);
    const defaultHookeY = Math.max(48, eqSpBounds.minY + 8);
    const rawHx = hCfg.customMoved && hCfg.x !== undefined ? hCfg.x : defaultHookeX;
    const hx = Math.max(8, Math.min(w - hW - 14, rawHx));
    const hy = hCfg.customMoved && hCfg.y !== undefined ? hCfg.y : defaultHookeY;

    let diagramTopY = hy;

    // 2A. Hooke's Law Canvas Table of Values
    if (hookeSim.showHookeCanvasTable) {
      const rowH = Math.max(16, Math.round(20 * uiScale));
      const headerH = Math.max(18, Math.round(22 * uiScale));
      const displayRowCount = Math.max(1, recordedRows.length);
      const tblW = hW;
      const tblH = headerH + displayRowCount * rowH + 5;
      const tblX = hx;
      const tblY = hy;
      diagramTopY = tblY + tblH + Math.round(20 * uiScale);

      ctx.save();
      ctx.fillStyle = isDarkGrid ? 'rgba(15, 23, 42, 0.93)' : 'rgba(255, 255, 255, 0.95)';
      ctx.strokeStyle = isDarkGrid ? '#334155' : '#cbd5e1';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(tblX, tblY, tblW, tblH, 8);
      ctx.fill();
      ctx.stroke();

      const hdrY = tblY + 1;
      ctx.fillStyle = isDarkGrid ? '#1e293b' : '#f1f5f9';
      ctx.beginPath();
      ctx.roundRect(tblX + 1, hdrY, tblW - 2, headerH, [7, 7, 0, 0]);
      ctx.fill();

      const colX = [
        tblX + tblW * 0.11,
        tblX + tblW * 0.30,
        tblX + tblW * 0.53,
        tblX + tblW * 0.76,
        tblX + tblW * 0.92,
      ];
      ctx.font = `bold ${Math.max(8, Math.round(10 * uiScale))}px system-ui, -apple-system, sans-serif`;
      ctx.fillStyle = isDarkGrid ? '#e2e8f0' : '#1e293b';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tc('Βάρη', 'Loads'), colX[0], hdrY + headerH / 2);
      ctx.fillText('m (kg)', colX[1], hdrY + headerH / 2);
      ctx.fillText(tc('W=Fελ(N)', 'W=Fs(N)'), colX[2], hdrY + headerH / 2);
      ctx.fillText('Δl (cm)', colX[3], hdrY + headerH / 2);

      ctx.beginPath();
      ctx.arc(colX[4], hdrY + headerH / 2, Math.max(3.5, 4.2 * uiScale), 0, Math.PI * 2);
      ctx.fillStyle = '#0284c7';
      ctx.fill();

      const rowsStartY = hdrY + headerH;
      if (recordedRows.length === 0) {
        ctx.font = `italic ${Math.max(8, Math.round(9.2 * uiScale))}px system-ui, -apple-system, sans-serif`;
        ctx.fillStyle = isDarkGrid ? '#94a3b8' : '#64748b';
        ctx.fillText(
          tc(
            'Βάλε δείκτη (βελονάκι) σε ελατήριο δίπλα στον χάρακα',
            'Place pointer arrow on a spring next to the ruler'
          ),
          tblX + tblW / 2,
          rowsStartY + rowH / 2
        );
      } else {
        for (let rIdx = 0; rIdx < recordedRows.length; rIdx++) {
          const r = recordedRows[rIdx];
          const ry = rowsStartY + rIdx * rowH;
          ctx.strokeStyle = isDarkGrid ? 'rgba(51, 65, 85, 0.6)' : 'rgba(226, 232, 240, 0.9)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(tblX + 4, ry);
          ctx.lineTo(tblX + tblW - 4, ry);
          ctx.stroke();

          const rowFontPx = Math.max(8.5, Math.round(10.2 * uiScale));
          ctx.font = `600 ${rowFontPx}px system-ui, -apple-system, sans-serif`;
          ctx.fillStyle = isDarkGrid ? '#f1f5f9' : '#334155';
          const massKgStr =
            r.forceN === 0 ? '0' : (r.forceN / 10).toFixed(1).replace('.', ',');
          const forceStr = Number(r.forceN.toFixed(1)).toString().replace('.', ',');
          const deltaLCmStr = Number((r.deltaLMm / 10).toFixed(1))
            .toString()
            .replace('.', ',');
          ctx.fillText(String(r.weightsCount), colX[0], ry + rowH / 2 + 1);
          ctx.fillText(massKgStr, colX[1], ry + rowH / 2 + 1);
          ctx.fillText(forceStr, colX[2], ry + rowH / 2 + 1);
          ctx.fillText(deltaLCmStr, colX[3], ry + rowH / 2 + 1);

          const dotX = colX[4];
          const dotY = ry + rowH / 2;
          const dotR = Math.max(4.5, 5.5 * uiScale);
          ctx.beginPath();
          ctx.arc(dotX, dotY, dotR, 0, Math.PI * 2);
          if (r.plotted) {
            ctx.fillStyle = '#0284c7';
            ctx.fill();
            ctx.strokeStyle = '#0369a1';
            ctx.lineWidth = 1.5;
            ctx.stroke();
          } else {
            ctx.fillStyle = '#ffffff';
            ctx.fill();
            ctx.strokeStyle = '#64748b';
            ctx.lineWidth = 1.6;
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    }

    // 2B. Hooke's Law Diagram F_ελ(N) – Δl(cm)
    if (hookeSim.graphs?.hooke?.visible) {
      const leftPad = Math.max(22, Math.round(30 * uiScale));
      const rightPad = Math.max(12, Math.round(16 * uiScale));
      const axisLeftX = hx + leftPad;
      const axisRightX = hx + hW - rightPad;
      const axisTopY = diagramTopY + Math.round(14 * uiScale);
      const axisBotY = axisTopY + hPlotH;
      const plotSpanW = Math.max(70, axisRightX - axisLeftX - Math.round(18 * uiScale));
      const plotSpanH = Math.max(52, axisBotY - axisTopY - Math.round(18 * uiScale));

      const deltaL1Mm = 10;
      const maxRowForce = Math.max(4, ...recordedRows.map((r) => r.forceN));
      const maxRowDeltaL = Math.max(deltaL1Mm * 4, ...recordedRows.map((r) => r.deltaLMm));

      ctx.save();
      ctx.strokeStyle = axisInk;
      ctx.fillStyle = axisInk;
      ctx.lineWidth = Math.max(1.8, 2.3 * uiScale);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(axisLeftX, axisBotY);
      ctx.lineTo(axisLeftX, axisTopY);
      ctx.moveTo(axisLeftX - 5, axisTopY + 7);
      ctx.lineTo(axisLeftX, axisTopY);
      ctx.lineTo(axisLeftX + 5, axisTopY + 7);
      ctx.moveTo(axisLeftX, axisBotY);
      ctx.lineTo(axisRightX, axisBotY);
      ctx.moveTo(axisRightX - 7, axisBotY - 5);
      ctx.lineTo(axisRightX, axisBotY);
      ctx.lineTo(axisRightX - 7, axisBotY + 5);
      ctx.stroke();

      const titleFontPx = Math.max(11, Math.round(14 * uiScale));
      ctx.font = `italic bold ${titleFontPx}px Georgia, "Times New Roman", serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('Fελ (N)', axisLeftX + 7, axisTopY + 4);
      ctx.textAlign = 'right';
      ctx.fillText('Δl (cm)', axisRightX - 2, axisBotY - Math.max(10, Math.round(13 * uiScale)));
      ctx.font = `bold ${Math.max(9.5, Math.round(11 * uiScale))}px system-ui, -apple-system, sans-serif`;
      ctx.fillText('0', axisLeftX - 5, axisBotY + 9);

      const isLineDrawn =
        Boolean(hookeSim.hookeLineDrawn) || springSims.some((sm) => sm.hookeLineDrawn);
      const cbSize = Math.max(12, Math.round(14 * uiScale));
      const cbBoxW = Math.max(58, Math.round(68 * uiScale));
      const cbBoxH = Math.max(18, Math.round(21 * uiScale));
      const cbBoxX = axisRightX - cbBoxW;
      const cbBoxY = axisTopY - Math.round(5 * uiScale);
      const cbSqX = cbBoxX + 4;
      const cbSqY = cbBoxY + (cbBoxH - cbSize) / 2;

      ctx.save();
      ctx.fillStyle = isDarkGrid ? 'rgba(15, 23, 42, 0.88)' : 'rgba(255, 255, 255, 0.92)';
      ctx.strokeStyle = isLineDrawn ? '#16a34a' : isDarkGrid ? '#475569' : '#cbd5e1';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.roundRect(cbBoxX, cbBoxY, cbBoxW, cbBoxH, 5);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.roundRect(cbSqX, cbSqY, cbSize, cbSize, 3);
      if (isLineDrawn) {
        ctx.fillStyle = '#16a34a';
        ctx.fill();
        ctx.strokeStyle = '#15803d';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(cbSqX + cbSize * 0.22, cbSqY + cbSize * 0.52);
        ctx.lineTo(cbSqX + cbSize * 0.44, cbSqY + cbSize * 0.74);
        ctx.lineTo(cbSqX + cbSize * 0.78, cbSqY + cbSize * 0.26);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      ctx.font = `bold ${Math.max(8, Math.round(9.5 * uiScale))}px system-ui, -apple-system, sans-serif`;
      ctx.fillStyle = isLineDrawn ? '#15803d' : isDarkGrid ? '#e2e8f0' : '#334155';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(tc('Γραμμή', 'Fit Line'), cbSqX + cbSize + 4, cbBoxY + cbBoxH / 2 + 0.5);
      ctx.restore();

      const plottedRows = recordedRows.filter((r) => r.plotted);

      for (const row of plottedRows) {
        const px =
          axisLeftX + (Math.max(0, row.deltaLMm) / Math.max(1, maxRowDeltaL)) * plotSpanW;
        const py =
          axisBotY - (Math.max(0, row.forceN) / Math.max(1, maxRowForce)) * plotSpanH;
        if (row.deltaLMm > 0 || row.forceN > 0) {
          ctx.save();
          ctx.strokeStyle = 'rgba(2, 132, 199, 0.58)';
          ctx.lineWidth = 1.35;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px, axisBotY);
          ctx.moveTo(px, py);
          ctx.lineTo(axisLeftX, py);
          ctx.stroke();
          ctx.restore();

          const tickFontPx = Math.max(8.5, Math.round(10 * uiScale));
          const rowDeltaLCm = Number((row.deltaLMm / 10).toFixed(1))
            .toString()
            .replace('.', ',');
          ctx.save();
          ctx.font = `bold ${tickFontPx}px system-ui, -apple-system, sans-serif`;
          ctx.fillStyle = axisInk;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillText(rowDeltaLCm, px, axisBotY + 4);
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          ctx.fillText(
            `${Number(row.forceN.toFixed(1)).toString().replace('.', ',')}`,
            axisLeftX - 5,
            py
          );
          ctx.restore();
        }

        ctx.save();
        ctx.fillStyle = 'rgba(2, 132, 199, 0.2)';
        ctx.beginPath();
        ctx.arc(px, py, Math.max(5.5, 7 * uiScale), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0284c7';
        ctx.beginPath();
        ctx.arc(px, py, Math.max(3.5, 4.3 * uiScale), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (isLineDrawn) {
        const maxPlottedDeltaL =
          plottedRows.length > 0 ? Math.max(...plottedRows.map((r) => r.deltaLMm)) : 0;
        const lineMaxDeltaL = maxPlottedDeltaL > 0 ? maxPlottedDeltaL : maxRowDeltaL;
        let endRayDeltaL = lineMaxDeltaL;
        let endRayForce = (lineMaxDeltaL / Math.max(1, deltaL1Mm)) * 1.0;
        if (endRayForce > maxRowForce) {
          endRayForce = maxRowForce;
          endRayDeltaL = endRayForce * deltaL1Mm;
        }
        const rayEndX =
          axisLeftX + (endRayDeltaL / Math.max(1, maxRowDeltaL)) * plotSpanW;
        const rayEndY = axisBotY - (endRayForce / Math.max(1, maxRowForce)) * plotSpanH;

        ctx.save();
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = Math.max(2.0, 2.7 * uiScale);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(axisLeftX, axisBotY);
        ctx.lineTo(rayEndX, rayEndY);
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
    }
  }

  // 3. Force Vector / Pendulum / Inclined Plane Simulations (Active valid simulation only!)
  if (!skipForces) {
    const fSim = getActiveForceSimForPdf(page, visibleLayerIds);
    if (fSim) {
      ctx.save();
      if (fSim.mode === 'analysis') {
        const ox = fSim.originX;
        const oy = fSim.originY;
        const fxPx = (fSim.fxUnits ?? 8) * A4_GRID_STEP_PX;
        const fyPx = -(fSim.fyUnits ?? 6) * A4_GRID_STEP_PX;
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(ox + fxPx, oy);
        ctx.lineTo(ox + fxPx, oy + fyPx);
        ctx.lineTo(ox, oy + fyPx);
        ctx.stroke();
        ctx.setLineDash([]);
        // Fx & Fy arrows
        ctx.strokeStyle = '#16a34a';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(ox + fxPx, oy);
        ctx.stroke();
        ctx.strokeStyle = '#dc2626';
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(ox, oy + fyPx);
        ctx.stroke();
      } else if (fSim.mode === 'pendulum') {
        const drawHaloLabel = (
          txt: string,
          lx: number,
          ly: number,
          color: string,
          font = 'bold 14px system-ui, -apple-system, sans-serif',
          align: CanvasTextAlign = 'center'
        ) => {
          ctx.save();
          ctx.font = font;
          ctx.textAlign = align;
          ctx.textBaseline = 'middle';
          ctx.lineWidth = 3.6;
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
          ctx.lineJoin = 'round';
          ctx.strokeText(txt, lx, ly);
          ctx.fillStyle = color;
          ctx.fillText(txt, lx, ly);
          ctx.restore();
        };

        const drawSimLineOrAxis = (
          x1: number,
          y1: number,
          x2: number,
          y2: number,
          color: string,
          lineWidth: number,
          dash: number[],
          hasArrow: boolean,
          labelTxt?: string,
          labelColor?: string,
          labelFont = 'italic bold 19px Georgia, "Times New Roman", serif'
        ) => {
          const angDir = Math.atan2(y2 - y1, x2 - x1);
          ctx.save();
          ctx.strokeStyle = color;
          ctx.fillStyle = color;
          ctx.lineWidth = lineWidth;
          ctx.lineCap = 'round';
          ctx.setLineDash(dash);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          ctx.setLineDash([]);
          if (hasArrow && Math.hypot(x2 - x1, y2 - y1) >= 8) {
            const headLen = 9.5;
            ctx.beginPath();
            ctx.moveTo(x2, y2);
            ctx.lineTo(
              x2 - headLen * Math.cos(angDir - 0.42),
              y2 - headLen * Math.sin(angDir - 0.42)
            );
            ctx.lineTo(
              x2 - headLen * Math.cos(angDir + 0.42),
              y2 - headLen * Math.sin(angDir + 0.42)
            );
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
          if (labelTxt) {
            drawHaloLabel(
              labelTxt,
              x2 + 15 * Math.cos(angDir),
              y2 + 15 * Math.sin(angDir),
              labelColor || color,
              labelFont
            );
          }
        };

        const drawSimVector = (
          x1: number,
          y1: number,
          x2: number,
          y2: number,
          color: string,
          lineWidth: number,
          labelTxt?: string,
          labelPos?: { x: number; y: number }
        ) => {
          const totalLen = Math.hypot(x2 - x1, y2 - y1);
          if (totalLen < 2) return;
          const angDir = Math.atan2(y2 - y1, x2 - x1);
          const headLen = Math.min(12.5, Math.max(8, totalLen * 0.35));
          const shaftEndX = x2 - headLen * 0.65 * Math.cos(angDir);
          const shaftEndY = y2 - headLen * 0.65 * Math.sin(angDir);

          ctx.save();
          ctx.strokeStyle = color;
          ctx.fillStyle = color;
          ctx.lineWidth = lineWidth;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(shaftEndX, shaftEndY);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(x2, y2);
          ctx.lineTo(
            x2 - headLen * Math.cos(angDir - 0.44),
            y2 - headLen * Math.sin(angDir - 0.44)
          );
          ctx.lineTo(
            x2 - headLen * Math.cos(angDir + 0.44),
            y2 - headLen * Math.sin(angDir + 0.44)
          );
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          if (labelTxt) {
            const lx = labelPos ? labelPos.x : x2 + 18 * Math.cos(angDir);
            const ly = labelPos ? labelPos.y : y2 + 18 * Math.sin(angDir);
            drawHaloLabel(labelTxt, lx, ly, color, 'bold 14.5px system-ui, -apple-system, sans-serif');
          }
        };

        const PX = fSim.originX;
        const PY = fSim.originY;
        const L = fSim.rodLengthPx || 230;
        const ang = fSim.pendulumAngleRad ?? Math.PI / 4;
        const bx = PX + L * Math.sin(ang);
        const by = PY + L * Math.cos(ang);

        // Vertical Dashed Equilibrium Line (Θ.Ι.)
        ctx.save();
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.55)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(PX, PY);
        ctx.lineTo(PX, PY + L + 16);
        ctx.stroke();
        ctx.restore();

        drawHaloLabel(
          tc('Θ.Ι.', 'Eq.'),
          PX,
          PY + L + 28,
          '#64748b',
          '600 11px system-ui, -apple-system, sans-serif'
        );

        // Visual Retention of Maximum Angle / Amplitude (θmax) ghost bobs
        const maxA = fSim.pendulumMaxAngleRad || 0;
        if (!fSim.showForces && maxA > 0.05) {
          const maxBxL = PX - L * Math.sin(maxA);
          const maxByL = PY + L * Math.cos(maxA);
          const maxBxR = PX + L * Math.sin(maxA);
          const maxByR = PY + L * Math.cos(maxA);

          ctx.save();
          ctx.strokeStyle = 'rgba(100, 116, 139, 0.35)';
          ctx.lineWidth = 1.2;
          ctx.setLineDash([3, 3]);

          ctx.beginPath();
          ctx.arc(maxBxL, maxByL, 19, 0, Math.PI * 2);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(maxBxR, maxByR, 19, 0, Math.PI * 2);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(PX, PY);
          ctx.lineTo(maxBxL, maxByL);
          ctx.moveTo(PX, PY);
          ctx.lineTo(maxBxR, maxByR);
          ctx.stroke();
          ctx.restore();
        }

        // Angle Sector & 'θ' Label when displaced
        if (Math.abs(ang) > 0.04) {
          const arcR = Math.min(48, Math.max(30, L * 0.22));
          const startA = Math.PI / 2 - ang;
          const endA = Math.PI / 2;
          ctx.save();
          ctx.fillStyle = 'rgba(14, 165, 233, 0.10)';
          ctx.strokeStyle = '#64748b';
          ctx.lineWidth = 1.2;
          ctx.setLineDash([3, 2]);
          ctx.beginPath();
          ctx.moveTo(PX, PY);
          ctx.arc(PX, PY, arcR, startA, endA, ang < 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
          const midA = Math.PI / 2 - ang / 2;
          drawHaloLabel(
            'θ',
            PX + (arcR + 12) * Math.cos(midA),
            PY + (arcR + 12) * Math.sin(midA),
            '#334155',
            'italic bold 13.5px Georgia, serif'
          );
        }

        // Dark Rod + Bob (matching live canvas vector style)
        ctx.save();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(PX, PY);
        ctx.lineTo(bx, by);
        ctx.stroke();

        ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
        ctx.beginPath();
        ctx.arc(bx, by + 3, 20, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(bx, by, 19, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        const B_N = 10;
        const L_m = Math.max(0.2, L / 230);
        const G = 9.81;
        const omega = fSim.isPaused ? 0 : (fSim.pendulumAngVel || 0);
        const centripetalRatio = (omega * omega * L_m) / G;
        const t_ratio = Math.max(0, Math.cos(ang) + centripetalRatio);
        const T_N = t_ratio * B_N;

        const wm_vis = Math.min(102, Math.max(48, L * 0.52));
        const tm_vis = Math.min(wm_vis * t_ratio, Math.max(20, L - 20));
        const wa = Math.PI / 2;
        const ta = Math.atan2(PY - by, PX - bx);
        const showNums = Boolean(fSim.showNumericValues);
        const curStep = fSim.step || 0;
        const axLen = 150;
        const isLeft = bx < PX;
        const s = Math.sin(ang);
        const c = Math.cos(ang);

        // Step-by-step Analysis of T or B when paused
        if (fSim.isPaused && fSim.showForces && fSim.anMode === 'T') {
          const vecTipX = bx + tm_vis * Math.cos(ta);
          const vecTipY = by + tm_vis * Math.sin(ta);
          const xax1 = isLeft ? { x: bx - axLen, y: by } : { x: bx + axLen, y: by };
          const xax2 = isLeft ? { x: bx + axLen, y: by } : { x: bx - axLen, y: by };
          const yax1 = { x: bx, y: by + axLen };
          const yax2 = { x: bx, y: by - axLen };

          if (curStep >= 1) {
            drawSimLineOrAxis(xax1.x, xax1.y, xax2.x, xax2.y, '#7cb342', 1.8, [5, 4], true, 'x', '#558b2f');
          }
          if (curStep >= 2) {
            drawSimLineOrAxis(yax1.x, yax1.y, yax2.x, yax2.y, '#7cb342', 1.8, [5, 4], true, 'y', '#558b2f');
          }
          if (curStep >= 3) {
            drawSimLineOrAxis(vecTipX, vecTipY, vecTipX, by, '#64748b', 1.7, [3, 3], false);
          }
          if (curStep >= 4) {
            drawSimVector(
              bx,
              by,
              vecTipX,
              by,
              '#0e6efd',
              3.2,
              showNums ? `Tx = ${(T_N * Math.abs(s)).toFixed(1)} N` : 'Tx'
            );
          }
          if (curStep >= 5) {
            drawSimLineOrAxis(vecTipX, vecTipY, bx, vecTipY, '#64748b', 1.7, [3, 3], false);
          }
          if (curStep >= 6) {
            drawSimVector(
              bx,
              by,
              bx,
              vecTipY,
              '#0e6efd',
              3.2,
              showNums ? `Ty = ${(T_N * c).toFixed(1)} N` : 'Ty'
            );
          }
        } else if (fSim.isPaused && fSim.showForces && fSim.anMode === 'B') {
          const wTipX = bx;
          const wTipY = by + wm_vis;
          const yHalfLen = Math.max(tm_vis + 24, L * 0.52);
          const yax2 = { x: bx - yHalfLen * s, y: by - yHalfLen * c };
          const yNegLen = 135;
          const yax1 = { x: bx + yNegLen * s, y: by + yNegLen * c };

          const axLenX = 165;
          const p1 = { x: bx - axLenX * c, y: by + axLenX * s };
          const p2 = { x: bx + axLenX * c, y: by - axLenX * s };
          const xax1 = isLeft ? (p1.x < p2.x ? p1 : p2) : p1.x > p2.x ? p1 : p2;
          const xax2 = isLeft ? (p1.x < p2.x ? p2 : p1) : p1.x > p2.x ? p2 : p1;

          const wy = wm_vis * Math.cos(ang);
          const vByX = wy * Math.sin(ang);
          const vByY = wy * Math.cos(ang);
          const vBxX = -vByX;
          const vBxY = wm_vis - vByY;
          const pByX = bx + vByX;
          const pByY = by + vByY;
          const pBxX = bx + vBxX;
          const pBxY = by + vBxY;

          if (curStep >= 1) {
            drawSimLineOrAxis(xax1.x, xax1.y, xax2.x, xax2.y, '#7cb342', 1.8, [5, 4], true, 'x', '#558b2f');
          }
          if (curStep >= 2) {
            drawSimLineOrAxis(yax1.x, yax1.y, yax2.x, yax2.y, '#7cb342', 1.8, [5, 4], true, 'y', '#558b2f');
          }
          if (curStep >= 3) {
            drawSimLineOrAxis(wTipX, wTipY, pBxX, pBxY, '#64748b', 1.7, [3, 3], false);
          }
          if (curStep >= 4) {
            drawSimVector(
              bx,
              by,
              pBxX,
              pBxY,
              '#dc3545',
              3.2,
              showNums ? `Bx = ${(B_N * Math.abs(s)).toFixed(1)} N` : 'Bx'
            );
          }
          if (curStep >= 5) {
            drawSimLineOrAxis(wTipX, wTipY, pByX, pByY, '#64748b', 1.7, [3, 3], false);
          }
          if (curStep >= 6) {
            drawSimVector(
              bx,
              by,
              pByX,
              pByY,
              '#dc3545',
              3.2,
              showNums ? `By = ${(B_N * c).toFixed(1)} N` : 'By'
            );
          }
        }

        // B & T Force Vectors
        if (fSim.showForces) {
          drawSimVector(
            bx,
            by,
            bx,
            by + wm_vis,
            '#dc3545',
            3.6,
            showNums ? `B = ${B_N} N` : 'B'
          );
          const tTipX = bx + tm_vis * Math.cos(ta);
          const tTipY = by + tm_vis * Math.sin(ta);
          const isNearVertical = Math.abs(ang) < 0.12;
          const sideSign = ang >= 0 ? 1 : -1;
          const tLabelPos = isNearVertical
            ? { x: tTipX + (showNums ? 34 : 15), y: Math.max(PY + 14, tTipY + 2) }
            : {
                x: tTipX + sideSign * (showNums ? 26 : 14) * Math.cos(ang),
                y: Math.max(PY + 14, tTipY - 6),
              };
          drawSimVector(
            bx,
            by,
            tTipX,
            tTipY,
            '#0e6efd',
            3.6,
            showNums ? `T = ${T_N.toFixed(1)} N` : 'T',
            tLabelPos
          );
        }

        // ΣF Resultant & Parallelogram Dashed Lines
        if (fSim.showForces && fSim.showResultant) {
          const wx = wm_vis * Math.cos(wa);
          const wy = wm_vis * Math.sin(wa);
          const tx = tm_vis * Math.cos(ta);
          const ty = tm_vis * Math.sin(ta);
          const sx = wx + tx;
          const sy = wy + ty;

          if (fSim.isPaused) {
            drawSimLineOrAxis(bx + tx, by + ty, bx + sx, by + sy, '#64748b', 1.6, [5, 4], false);
            drawSimLineOrAxis(bx + wx, by + wy, bx + sx, by + sy, '#64748b', 1.6, [5, 4], false);
          }
          drawSimVector(bx, by, bx + sx, by + sy, '#27a69a', 3.8, 'ΣF');
        }
      }
      ctx.restore();
    }
  }
}

let katexFontsReadyPromise: Promise<void> | null = null;
