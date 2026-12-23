import type { NotePage, SpringSimConfig, StrokeObject } from "../../../types/note";
import { getEffectivePaperColor, isDarkPaperColor } from "../../../types/note";
import { isCanvasGreek, tc } from "../../../i18n/canvasLocale";

let hookeRowPulseTarget: { weightsCount: number; startMs: number } | null = null;
const HOOKE_PULSE_DURATION_MS = 2400;

export function triggerHookeGraphDotPulse(weightsCount: number): void {
  hookeRowPulseTarget = { weightsCount, startMs: performance.now() };
}

export function isHookeGraphDotPulseActive(): boolean {
  return Boolean(
    hookeRowPulseTarget && performance.now() - hookeRowPulseTarget.startMs < HOOKE_PULSE_DURATION_MS
  );
}

export interface SpringOverlayRenderParams {
  ctx: CanvasRenderingContext2D;
  now: number;
  w: number;
  hasSpringOverlay: boolean;
  activePage: NotePage;
  activeSpringSim: SpringSimConfig | null;
  showSimulationPanel: boolean;
  simActiveCategory: string | null;
  isLassoTool: boolean;
  isSpringSimulating: boolean;
  isSpringPaused: boolean;
  springSettleAnim: any;
  springSettleAnimRef: any;
  setSpringSettleAnim: any;
  springPhaseShiftAnim: any;
  setSpringPhaseShiftAnim: any;
  hookeLineAnim: any;
  setHookeLineAnim: any;
  selectedHookeSpringId: string | null;
  selectedSpringGraphKey: any;
  selectedSpringGraphKeys?: any;
  springOverlayHitRef: any;
  draggingSpringAmpHandleRef: any;
  draggingSpringGraphRef: any;
  draggingSpringGraphResizeRef: any;
  draggingSpringMassRef: any;
  lastSpringRenderedDispRef: any;
  springSimElapsedRef: any;
  springSimLastFrameTimeRef: any;
  mathGraphHandImgObjRef: any;
  buildSpringQuadCorners: any;
  computeEquilibriumLengthPx: any;
  getCombinedHookeRowsForPage: (...args: any[]) => any[];
  getSpringTerminalsAndWidthVec: any;
  getStrokeBounds: any;
  getWeightChainIds: any;
  syncRulerPointerDomReadout: any;
  drawStrokeOnContext: (ctx: CanvasRenderingContext2D, s: StrokeObject, isSelected?: boolean) => void;
}

export function renderSpringSimOverlay(params: SpringOverlayRenderParams): void {
  const {
    ctx,
    now,
    w,
    hasSpringOverlay,
    activePage,
    activeSpringSim,
    showSimulationPanel,
    simActiveCategory,
    isLassoTool,
    isSpringSimulating,
    isSpringPaused,
    springSettleAnim,
    springSettleAnimRef,
    setSpringSettleAnim,
    springPhaseShiftAnim,
    setSpringPhaseShiftAnim,
    hookeLineAnim,
    setHookeLineAnim,
    selectedHookeSpringId,
    selectedSpringGraphKey,
    selectedSpringGraphKeys,
    springOverlayHitRef,
    draggingSpringAmpHandleRef,
    draggingSpringGraphRef,
    draggingSpringGraphResizeRef,
    draggingSpringMassRef,
    lastSpringRenderedDispRef,
    springSimElapsedRef,
    springSimLastFrameTimeRef,
    mathGraphHandImgObjRef,
    buildSpringQuadCorners,
    computeEquilibriumLengthPx,
    getCombinedHookeRowsForPage,
    getSpringTerminalsAndWidthVec,
    getStrokeBounds,
    getWeightChainIds,
    syncRulerPointerDomReadout,
    drawStrokeOnContext,
  } = params;

  // ======================================================================
  // 6. SPRING & HARMONIC OSCILLATION OVERLAY (60fps Spring + Mass,
  //    Θ.Ι. Black Dashed Line, Symmetric Blue Dashed +A/-A Handles,
  //    Live Force Vectors & 3 Draggable Live Graphs x(t), υ(t), α(t))
  // ======================================================================
  if (springSettleAnim?.springStrokeId) {
    const SETTLE_DURATION_MS = 2350;
    const elapsedMs = now - springSettleAnim.startTime;
    const unloadedSp = activePage.strokes.find(
      (s) => s.id === springSettleAnim.springStrokeId
    );
    if (unloadedSp && elapsedMs < SETTLE_DURATION_MS) {
      const spInfo = getSpringTerminalsAndWidthVec(unloadedSp);
      const fEnd = springSettleAnim.fixedEnd || unloadedSp.springSupport?.fixedEnd || 'start';
      const fixedPt = fEnd === 'start' ? spInfo.startTerm : spInfo.endTerm;
      const freePt = fEnd === 'start' ? spInfo.endTerm : spInfo.startTerm;
      const axDx = freePt.x - fixedPt.x;
      const axDy = freePt.y - fixedPt.y;
      const axLen = Math.max(12, Math.hypot(axDx, axDy));
      const axisUx = axDx / axLen;
      const axisUy = axDy / axLen;
      const elapsedSecSettle = elapsedMs / 1000;
      const u = Math.max(0, Math.min(1, elapsedSecSettle / (SETTLE_DURATION_MS / 1000)));
      const startLen = springSettleAnim.fromLengthPx ?? axLen + 36;
      const rawDelta = axLen - startLen;
      const signDelta = rawDelta >= 0 ? 1 : -1;
      const baseDelta = Math.abs(rawDelta) >= 12 ? rawDelta : signDelta * 36;
      const swingAmp = Math.max(38, Math.abs(baseDelta) * 1.15) * signDelta;
      const omegaSettle = Math.PI * 2 * 2.25;
      const decay = Math.exp(-1.12 * elapsedSecSettle) * (1 - u * u);
      const deltaFromEqAlongAxis =
        decay *
        (-baseDelta * Math.cos(elapsedSecSettle * omegaSettle) +
          swingAmp * 0.65 * Math.sin(elapsedSecSettle * omegaSettle));
      const curFreePt = {
        x: freePt.x + deltaFromEqAlongAxis * axisUx,
        y: freePt.y + deltaFromEqAlongAxis * axisUy,
      };
      const curStartTerm = fEnd === 'start' ? fixedPt : curFreePt;
      const curEndTerm = fEnd === 'start' ? curFreePt : fixedPt;
      const oscCorners = buildSpringQuadCorners(curStartTerm, curEndTerm, spInfo.widthVec);
      drawStrokeOnContext(ctx, { ...unloadedSp, points: oscCorners }, false);
      const unlDx = deltaFromEqAlongAxis * axisUx;
      const unlDy = deltaFromEqAlongAxis * axisUy;
      for (const pSt of activePage.strokes) {
        if (pSt.attachedToSpringId === unloadedSp.id) {
          drawStrokeOnContext(
            ctx,
            {
              ...pSt,
              points: pSt.points.map((p) => ({
                ...p,
                x: p.x + unlDx,
                y: p.y + unlDy,
                cx: p.cx !== undefined ? p.cx + unlDx : undefined,
                cy: p.cy !== undefined ? p.cy + unlDy : undefined,
              })),
            },
            false
          );
          syncRulerPointerDomReadout(pSt, unlDx, unlDy);
        }
      }
    } else if (elapsedMs >= SETTLE_DURATION_MS) {
      springSettleAnimRef.current = null;
      setSpringSettleAnim(null);
    }
  }

  if (activeSpringSim && hasSpringOverlay) {
    const eqSpring = activePage.strokes.find(
      (s) => s.id === activeSpringSim.eqSpringStrokeId
    );
    const massStroke = activePage.strokes.find(
      (s) => s.id === activeSpringSim.massStrokeId
    );
    if (eqSpring && massStroke) {
      const spInfo = getSpringTerminalsAndWidthVec(eqSpring);
      const mb = getStrokeBounds(massStroke);
      const fixedPt =
        activeSpringSim.fixedEnd === 'start' ? spInfo.startTerm : spInfo.endTerm;
      const eqFreePt =
        activeSpringSim.fixedEnd === 'start' ? spInfo.endTerm : spInfo.startTerm;
      const eqMassCx = (mb.minX + mb.maxX) / 2;
      const eqMassCy = (mb.minY + mb.maxY) / 2;
      const massW = Math.max(20, mb.maxX - mb.minX);
      const massH = Math.max(20, mb.maxY - mb.minY);

      const axDx = eqFreePt.x - fixedPt.x;
      const axDy = eqFreePt.y - fixedPt.y;
      const axLen = Math.max(12, Math.hypot(axDx, axDy));
      const axisUx = axDx / axLen;
      const axisUy = axDy / axLen;

      // Unit oscillation vector towards +A:
      // For vertical springs (hanging or standing), +A is UPWARDS (0, -1) and -A is DOWNWARDS (0, +1)
      const isVertSpring = Math.abs(axisUy) >= 0.5;
      const oscUx = isVertSpring ? 0 : axisUx >= 0 ? axisUx : -axisUx;
      const oscUy = isVertSpring ? -1 : axisUx >= 0 ? axisUy : -axisUy;
      // Perpendicular unit vector along which the Θ.Ι. and +A/-A dashed lines extend (rightwards for vertical springs)
      const perpUx = -oscUy;
      const perpUy = oscUx;

      const omega =
        2.6 *
        Math.sqrt(activeSpringSim.stiffness / Math.max(0.2, activeSpringSim.mass));
      const phi0 =
        activeSpringSim.initialPhaseMode === 'eq'
          ? 0
          : activeSpringSim.initialPhaseMode === 'eqDown'
          ? Math.PI
          : activeSpringSim.initialPhaseMode === 'plusA'
          ? Math.PI / 2
          : activeSpringSim.initialPhaseMode === 'minusA'
          ? -Math.PI / 2
          : activeSpringSim.customInitialPhaseRad ?? -Math.PI / 2;
      const A = Math.max(16, activeSpringSim.amplitudePx || 55);

      const SETTLE_DURATION_MS = 2350;
      const isSettlingToEq =
        springSettleAnim !== null &&
        springSettleAnim.simId === activeSpringSim.id &&
        now - springSettleAnim.startTime < SETTLE_DURATION_MS;
      const isPhaseShifting =
        springPhaseShiftAnim !== null &&
        springPhaseShiftAnim.simId === activeSpringSim.id &&
        now - springPhaseShiftAnim.startTime < 380;

      if (isSpringSimulating && !isSpringPaused && !isPhaseShifting) {
        if (springSimLastFrameTimeRef.current !== null) {
          const dt = Math.max(
            0,
            Math.min(0.1, (now - springSimLastFrameTimeRef.current) / 1000)
          );
          springSimElapsedRef.current += dt;
        }
        springSimLastFrameTimeRef.current = now;
      } else {
        springSimLastFrameTimeRef.current = null;
      }
      const springElapsedSec = springSimElapsedRef.current;

      const targetInitDisp =
        activeSpringSim.initialPhaseMode === 'eq' ||
        activeSpringSim.initialPhaseMode === 'eqDown'
          ? 0
          : A * Math.sin(phi0);
      let xDisp = 0;
      let dispDx = 0;
      let dispDy = 0;

      if (draggingSpringMassRef.current?.simId === activeSpringSim.id) {
        xDisp = draggingSpringMassRef.current.currentDisplacementPx;
        dispDx = xDisp * oscUx;
        dispDy = xDisp * oscUy;
      } else if (isPhaseShifting && springPhaseShiftAnim) {
        const u = Math.max(0, Math.min(1, (now - springPhaseShiftAnim.startTime) / 380));
        const ease = 1 - Math.pow(1 - u, 3);
        if (
          springPhaseShiftAnim.nudgeDir &&
          Math.abs(springPhaseShiftAnim.fromDispPx) < 2 &&
          Math.abs(targetInitDisp) < 2
        ) {
          // Subtle directional pulse (+14px upwards for υ↑, -14px downwards for υ↓) settling back to 0
          xDisp = springPhaseShiftAnim.nudgeDir * 14 * Math.sin(u * Math.PI) * (1 - u * 0.35);
        } else {
          xDisp =
            springPhaseShiftAnim.fromDispPx +
            (targetInitDisp - springPhaseShiftAnim.fromDispPx) * ease;
        }
        dispDx = xDisp * oscUx;
        dispDy = xDisp * oscUy;
      } else if (isSpringSimulating) {
        xDisp = A * Math.sin(omega * springElapsedSec + phi0);
        dispDx = xDisp * oscUx;
        dispDy = xDisp * oscUy;
      } else if (isSettlingToEq && springSettleAnim) {
        // Fast 2.35s damped harmonic oscillation (γρήγορη φθίνουσα ταλάντωση ~2.35s) around the new Equilibrium (Θ.Ι.)!
        const elapsedSecSettle = (now - springSettleAnim.startTime) / 1000;
        const u = Math.max(0, Math.min(1, elapsedSecSettle / (SETTLE_DURATION_MS / 1000)));
        const startLen = springSettleAnim.fromLengthPx ?? activeSpringSim.naturalLengthPx;
        const rawDelta = axLen - startLen;
        const signDelta = rawDelta >= 0 ? 1 : -1;
        const baseDelta = Math.abs(rawDelta) >= 12 ? rawDelta : signDelta * 36;
        const swingAmp = Math.max(38, Math.abs(baseDelta) * 1.15) * signDelta;
        const omegaSettle = Math.PI * 2 * 2.25;
        const decay = Math.exp(-1.12 * elapsedSecSettle) * (1 - u * u);
        const deltaFromEqAlongAxis =
          decay *
          (-baseDelta * Math.cos(elapsedSecSettle * omegaSettle) +
            swingAmp * 0.65 * Math.sin(elapsedSecSettle * omegaSettle));
        dispDx = deltaFromEqAlongAxis * axisUx;
        dispDy = deltaFromEqAlongAxis * axisUy;
        xDisp = dispDx * oscUx + dispDy * oscUy;
      } else {
        if (
          springSettleAnim !== null &&
          springSettleAnim.simId === activeSpringSim.id &&
          now - springSettleAnim.startTime >= SETTLE_DURATION_MS
        ) {
          springSettleAnimRef.current = null;
          setSpringSettleAnim(null);
        }
        if (
          springPhaseShiftAnim !== null &&
          springPhaseShiftAnim.simId === activeSpringSim.id &&
          now - springPhaseShiftAnim.startTime >= 380
        ) {
          setSpringPhaseShiftAnim(null);
        }
        xDisp = targetInitDisp;
        dispDx = xDisp * oscUx;
        dispDy = xDisp * oscUy;
      }
      lastSpringRenderedDispRef.current = xDisp;

      const curMassCx = eqMassCx + dispDx;
      const curMassCy = eqMassCy + dispDy;

      // 6A. Draw Live Oscillating (or Pulled / Settling / Displaced at -A or +A) Spring & Mass Block
      if (
        isSpringSimulating ||
        isSettlingToEq ||
        isPhaseShifting ||
        (activeSpringSim.initialPhaseMode !== 'eq' &&
          activeSpringSim.initialPhaseMode !== 'eqDown') ||
        draggingSpringMassRef.current?.simId === activeSpringSim.id
      ) {
        const curFreePt = {
          x: eqFreePt.x + dispDx,
          y: eqFreePt.y + dispDy,
        };
        const curStartTerm =
          activeSpringSim.fixedEnd === 'start' ? fixedPt : curFreePt;
        const curEndTerm =
          activeSpringSim.fixedEnd === 'start' ? curFreePt : fixedPt;
        const oscCorners = buildSpringQuadCorners(
          curStartTerm,
          curEndTerm,
          spInfo.widthVec
        );
        const oscSpringStroke: StrokeObject = {
          ...eqSpring,
          points: oscCorners,
        };
        drawStrokeOnContext(ctx, oscSpringStroke, false);

        const chainIdsForOsc = getWeightChainIds(activePage, activeSpringSim.massStrokeId);
        for (const cId of chainIdsForOsc) {
          const cSt = activePage.strokes.find((s) => s.id === cId);
          if (!cSt) continue;
          const oscWeightStroke: StrokeObject = {
            ...cSt,
            points: cSt.points.map((p) => ({
              ...p,
              x: p.x + dispDx,
              y: p.y + dispDy,
              cx: p.cx !== undefined ? p.cx + dispDx : undefined,
              cy: p.cy !== undefined ? p.cy + dispDy : undefined,
            })),
          };
          drawStrokeOnContext(ctx, oscWeightStroke, false);
        }
        for (const pSt of activePage.strokes) {
          if (pSt.attachedToSpringId === activeSpringSim.eqSpringStrokeId) {
            drawStrokeOnContext(
              ctx,
              {
                ...pSt,
                points: pSt.points.map((p) => ({
                  ...p,
                  x: p.x + dispDx,
                  y: p.y + dispDy,
                  cx: p.cx !== undefined ? p.cx + dispDx : undefined,
                  cy: p.cy !== undefined ? p.cy + dispDy : undefined,
                })),
              },
              false
            );
            syncRulerPointerDomReadout(pSt, dispDx, dispDy);
          }
        }
      }

      const ampHandles: { x: number; y: number }[] = [];
      let posPointerPtHit: { x: number; y: number } | undefined;
      let posScaleBoxHit:
        | { minX: number; minY: number; maxX: number; maxY: number }
        | undefined;

      const showSpringOscGuides =
        !isSettlingToEq &&
        (Boolean(activeSpringSim.showAmplitudeLines) ||
          isSpringSimulating ||
          (showSimulationPanel && simActiveCategory === 'springs') ||
          draggingSpringMassRef.current?.simId === activeSpringSim.id ||
          draggingSpringAmpHandleRef.current?.simId === activeSpringSim.id);

      // 6B-0. Faint Grey Position Scale & Draggable Position Pointer Arrow (αχνή γκρι κλίμακα θέσης με βελάκι δείκτη) on the left of the mass block!
      if (showSpringOscGuides && activeSpringSim.showAmplitudeLines) {
        const scaleDist = massW / 2 + 18;
        const scaleMidX = eqMassCx - perpUx * scaleDist;
        const scaleMidY = eqMassCy - perpUy * scaleDist;
        const scaleTopX = scaleMidX + A * oscUx;
        const scaleTopY = scaleMidY + A * oscUy;
        const scaleBotX = scaleMidX - A * oscUx;
        const scaleBotY = scaleMidY - A * oscUy;

        const clampedDisp = Math.max(-A, Math.min(A, xDisp));
        const ptrX = scaleMidX + clampedDisp * oscUx;
        const ptrY = scaleMidY + clampedDisp * oscUy;
        const isDraggingPos =
          draggingSpringMassRef.current?.simId === activeSpringSim.id;
        const isSnappedPlusA = Math.abs(clampedDisp - A) <= 1.5;
        const isSnappedZero = Math.abs(clampedDisp) <= 1.5;
        const isSnappedMinusA = Math.abs(clampedDisp + A) <= 1.5;

        ctx.save();
        ctx.setLineDash([]);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Main faint grey scale line from +A to -A
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.44)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(scaleTopX + oscUx * 4, scaleTopY + oscUy * 4);
        ctx.lineTo(scaleBotX - oscUx * 4, scaleBotY - oscUy * 4);
        ctx.stroke();

        // Graduated scale ticks at -1, -0.75, -0.5, -0.25, 0, +0.25, +0.5, +0.75, +1
        const tickFracs = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1];
        for (const f of tickFracs) {
          const tx = scaleMidX + f * A * oscUx;
          const ty = scaleMidY + f * A * oscUy;
          const isMajor = f === 1 || f === 0 || f === -1;
          const isMed = Math.abs(f) === 0.5;
          const tickLen = isMajor ? 7.5 : isMed ? 4.8 : 3.0;
          const isLockedHere =
            (f === 1 && isSnappedPlusA) ||
            (f === 0 && isSnappedZero) ||
            (f === -1 && isSnappedMinusA);

          ctx.strokeStyle = isLockedHere
            ? '#2563eb'
            : isMajor
            ? 'rgba(71, 85, 105, 0.72)'
            : 'rgba(100, 116, 139, 0.42)';
          ctx.lineWidth = isLockedHere ? 2.2 : isMajor ? 1.7 : 1.2;
          ctx.beginPath();
          ctx.moveTo(tx - perpUx * tickLen, ty - perpUy * tickLen);
          ctx.lineTo(tx + perpUx * (isMajor ? 2.2 : 1.0), ty + perpUy * (isMajor ? 2.2 : 1.0));
          ctx.stroke();

          if (isMajor) {
            const lbl = f === 1 ? '+A' : f === -1 ? '-A' : '0';
            ctx.fillStyle = isLockedHere
              ? '#2563eb'
              : 'rgba(100, 116, 139, 0.78)';
            ctx.font = `${isLockedHere ? '800' : '600'} 9.5px system-ui, -apple-system, sans-serif`;
            const isHorizontalScale = Math.abs(oscUx) > Math.abs(oscUy);
            if (isHorizontalScale) {
              ctx.textAlign = 'center';
              ctx.textBaseline = -perpUy <= 0 ? 'bottom' : 'top';
              const labelOffset = tickLen + 8.5;
              ctx.fillText(lbl, tx - perpUx * labelOffset, ty - perpUy * labelOffset);
            } else {
              ctx.textAlign = -perpUx <= 0 ? 'right' : 'left';
              ctx.textBaseline = 'middle';
              ctx.fillText(lbl, tx - perpUx * (tickLen + 3.5), ty - perpUy * (tickLen + 3.5));
            }
          }
        }

        // Faint horizontal dotted line from pointer arrow tip to left edge of mass block
        const tipX = ptrX + perpUx * 8.5;
        const tipY = ptrY + perpUy * 8.5;
        const massLeftX = curMassCx - perpUx * (massW / 2);
        const massLeftY = curMassCy - perpUy * (massW / 2);
        ctx.save();
        ctx.strokeStyle = isDraggingPos
          ? 'rgba(37, 99, 235, 0.55)'
          : 'rgba(100, 116, 139, 0.42)';
        ctx.lineWidth = 1.3;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(tipX, tipY);
        ctx.lineTo(massLeftX, massLeftY);
        ctx.stroke();
        ctx.restore();

        // Position Pointer Arrow (βελάκι δείκτης θέσης) on the scale
        const tailX = ptrX - perpUx * 10.5;
        const tailY = ptrY - perpUy * 10.5;
        if (isDraggingPos) {
          ctx.fillStyle = 'rgba(37, 99, 235, 0.15)';
          ctx.beginPath();
          ctx.arc(ptrX, ptrY, 12, 0, Math.PI * 2);
          ctx.fill();
        }
        const arrowColor = isDraggingPos
          ? '#1d4ed8'
          : isSnappedPlusA || isSnappedZero || isSnappedMinusA
          ? '#334155'
          : '#475569';
        ctx.strokeStyle = arrowColor;
        ctx.fillStyle = arrowColor;
        ctx.lineWidth = 2.0;
        // Shaft from tail to tip
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(tipX, tipY);
        ctx.stroke();
        // Filled pointer arrowhead at tip pointing right towards mass block
        const headLen = 6.2;
        const headHalfW = 3.8;
        ctx.beginPath();
        ctx.moveTo(tipX, tipY);
        ctx.lineTo(
          tipX - perpUx * headLen + oscUx * headHalfW,
          tipY - perpUy * headLen + oscUy * headHalfW
        );
        ctx.lineTo(
          tipX - perpUx * headLen - oscUx * headHalfW,
          tipY - perpUy * headLen - oscUy * headHalfW
        );
        ctx.closePath();
        ctx.fill();
        // Small grip dot at tail so it's super easy to grab by hand
        ctx.beginPath();
        ctx.arc(tailX, tailY, 2.6, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();

        posPointerPtHit = { x: ptrX, y: ptrY };
        posScaleBoxHit = {
          minX: Math.min(scaleTopX, scaleBotX) - 18,
          minY: Math.min(scaleTopY, scaleBotY) - 14,
          maxX: Math.max(scaleTopX, scaleBotX) + 14,
          maxY: Math.max(scaleTopY, scaleBotY) + 14,
        };
      }

      // 6B. Draw Black Dashed Equilibrium Line (Θ.Ι.) & 2 Blue Dashed Amplitude Lines (+A / -A) with Double-Arrow Handles (↕)
      if (showSpringOscGuides && activeSpringSim.showAmplitudeLines) {
        const perpHalfMass = (isVertSpring ? massW : massH) / 2;
        const eqStartDist = perpHalfMass + 12;
        const lineEndDist = perpHalfMass + 96;
        const blueStartDist = Math.max(8, spInfo.springWidth / 2 + 8);

        ctx.save();
        ctx.lineCap = 'round';
        // Black Dashed Line (Θ.Ι.)
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(
          eqMassCx + perpUx * eqStartDist,
          eqMassCy + perpUy * eqStartDist
        );
        ctx.lineTo(
          eqMassCx + perpUx * lineEndDist,
          eqMassCy + perpUy * lineEndDist
        );
        ctx.stroke();

        // Two Symmetric Blue Dashed Lines (+A and -A) with Blue Square Handles (□) at their right ends!
        for (const sign of [1, -1]) {
          const lvlX = eqMassCx + sign * A * oscUx;
          const lvlY = eqMassCy + sign * A * oscUy;
          const bx1 = lvlX + perpUx * blueStartDist;
          const by1 = lvlY + perpUy * blueStartDist;
          const bx2 = lvlX + perpUx * lineEndDist;
          const by2 = lvlY + perpUy * lineEndDist;

          ctx.save();
          ctx.strokeStyle = '#2563eb';
          ctx.lineWidth = 2.4;
          ctx.setLineDash([7, 5]);
          ctx.beginPath();
          ctx.moveTo(bx1, by1);
          ctx.lineTo(bx2, by2);
          ctx.stroke();
          ctx.restore();

          // Small Up-Down Double Arrow Handle (↕) at the end of the blue dashed line
          const hx = bx2 + perpUx * 9;
          const hy = by2 + perpUy * 9;
          const isDraggingAmp =
            draggingSpringAmpHandleRef.current?.simId === activeSpringSim.id;
          const halfLen = 8.5;
          const wingLen = 4.2;
          const wingSpread = 3.6;
          const topX = hx - oscUx * halfLen;
          const topY = hy - oscUy * halfLen;
          const botX = hx + oscUx * halfLen;
          const botY = hy + oscUy * halfLen;

          ctx.save();
          ctx.setLineDash([]);
          if (isDraggingAmp) {
            ctx.fillStyle = 'rgba(37, 99, 235, 0.14)';
            ctx.beginPath();
            ctx.arc(hx, hy, 11, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.strokeStyle = isDraggingAmp ? '#1d4ed8' : '#2563eb';
          ctx.lineWidth = 2.1;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          // Main shaft
          ctx.moveTo(topX, topY);
          ctx.lineTo(botX, botY);
          // Upper arrowhead (^)
          ctx.moveTo(
            topX + oscUx * wingLen - perpUx * wingSpread,
            topY + oscUy * wingLen - perpUy * wingSpread
          );
          ctx.lineTo(topX, topY);
          ctx.lineTo(
            topX + oscUx * wingLen + perpUx * wingSpread,
            topY + oscUy * wingLen + perpUy * wingSpread
          );
          // Lower arrowhead (v)
          ctx.moveTo(
            botX - oscUx * wingLen - perpUx * wingSpread,
            botY - oscUy * wingLen - perpUy * wingSpread
          );
          ctx.lineTo(botX, botY);
          ctx.lineTo(
            botX - oscUx * wingLen + perpUx * wingSpread,
            botY - oscUy * wingLen + perpUy * wingSpread
          );
          ctx.stroke();
          ctx.restore();

          ampHandles.push({ x: hx, y: hy });
        }
        ctx.restore();
      }

      // 6C. Draw Dynamic Force Vectors (W, F_ελ, ΣF) when enabled
      if (activeSpringSim.showForceVectors) {
        const drawPhysicsArrow = (
          x1: number,
          y1: number,
          x2: number,
          y2: number,
          color: string,
          label: string,
          labelSide: 'right' | 'left' = 'right'
        ) => {
          const len = Math.hypot(x2 - x1, y2 - y1);
          if (len < 4) return;
          const ang = Math.atan2(y2 - y1, x2 - x1);
          ctx.save();
          ctx.strokeStyle = color;
          ctx.fillStyle = color;
          ctx.lineWidth = 3.1;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(x1, y1, 3.0, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          const head = Math.min(10.5, Math.max(6.5, len * 0.55));
          ctx.beginPath();
          ctx.moveTo(x2, y2);
          ctx.lineTo(
            x2 - head * Math.cos(ang - 0.45),
            y2 - head * Math.sin(ang - 0.45)
          );
          ctx.lineTo(
            x2 - head * Math.cos(ang + 0.45),
            y2 - head * Math.sin(ang + 0.45)
          );
          ctx.closePath();
          ctx.fill();
          ctx.font = 'bold 13.5px system-ui, -apple-system, sans-serif';
          ctx.textAlign = labelSide === 'left' ? 'right' : 'left';
          ctx.fillText(label, labelSide === 'left' ? x2 - 9 : x2 + 9, y2 + 4);
          ctx.restore();
        };

        // Measure exact spring deformation relative to natural length l0:
        // - At natural length (aligned with left l0 spring): deltaL = 0 => F_ελ = 0!
        // - Below natural length (stretched): deltaL > 0 => F_ελ points upwards (-axisU)
        // - Above natural length (compressed / συσπειρωμένο): deltaL < 0 => F_ελ points downwards (+axisU) and grows as we go higher!
        const eqDeltaL = Math.max(12, Math.abs(axLen - activeSpringSim.naturalLengthPx));
        const wLen = 64 * activeSpringSim.mass;
        const forcePerPx = wLen / eqDeltaL;
        const curSpringLenAlongAxis =
          axLen + (dispDx * axisUx + dispDy * axisUy);
        const curDeltaL = curSpringLenAlongAxis - activeSpringSim.naturalLengthPx;
        const netFLen = -xDisp * forcePerPx;

        if (isVertSpring) {
          const forceLineX = curMassCx;
          // fElUpward > 0 means upwards; fElUpward < 0 means downwards (when compressed above natural length l0!)
          const fElUpward = curDeltaL * axisUy * forcePerPx;
          const bothDownwards = fElUpward < -4;

          // Draw longer downward arrow first so shorter arrow's head stays visible on top
          if (bothDownwards && Math.abs(fElUpward) > wLen) {
            drawPhysicsArrow(
              forceLineX,
              curMassCy,
              forceLineX,
              curMassCy - fElUpward,
              '#e11d48',
              tc('Fελ', 'Fs'),
              'left'
            );
            drawPhysicsArrow(
              forceLineX,
              curMassCy,
              forceLineX,
              curMassCy + wLen,
              '#0284c7',
              'W',
              'right'
            );
          } else {
            drawPhysicsArrow(
              forceLineX,
              curMassCy,
              forceLineX,
              curMassCy + wLen,
              '#0284c7',
              'W',
              'right'
            );
            if (Math.abs(fElUpward) >= 4) {
              drawPhysicsArrow(
                forceLineX,
                curMassCy,
                forceLineX,
                curMassCy - fElUpward,
                '#e11d48',
                tc('Fελ', 'Fs'),
                bothDownwards ? 'left' : 'right'
              );
            }
          }
        }
        // Restoring Force ΣF = -k*x placed cleanly to the right of the mass box (Green #16a34a, matching a(t) since ΣF = m·a)!
        if (Math.abs(netFLen) >= 4) {
          const sfOriginX = curMassCx + perpUx * (massW / 2 + 16);
          const sfOriginY = curMassCy + perpUy * (massW / 2 + 16);
          drawPhysicsArrow(
            sfOriginX,
            sfOriginY,
            sfOriginX + oscUx * netFLen,
            sfOriginY + oscUy * netFLen,
            '#16a34a',
            'ΣF'
          );
        }
      }

      // 6D. Draw the 3 Textbook Live Animated Diagrams directly on the grid paper:
      //     - x - t [Red #ef4444] + Blue Dashed +A/-A lines aligned 1:1 with the spring's +A/-A lines!
      //     - u - t [Purple #9333ea] + Blue Dashed envelope lines
      //     - a - t [Green #16a34a, matching ΣF since ΣF = m·a] + Blue Dashed envelope lines
      const visibleGraphKeys = (['xt', 'vt', 'at', 'ku'] as const).filter(
        (k) => activeSpringSim.graphs[k]?.visible
      );
      const graphBoxesHit: {
        key: 'xt' | 'vt' | 'at' | 'ku' | 'hooke';
        x: number;
        y: number;
        origX?: number;
        origY?: number;
        halfAxisH?: number;
        width: number;
        height: number;
        closePt: { x: number; y: number; r: number };
      }[] = [];
      const graphResizeHandlesHit: {
        key: 'xt' | 'vt' | 'at' | 'ku' | 'hooke';
        mode: 'width' | 'height' | 'scale';
        x: number;
        y: number;
        axisLeftX: number;
        axisMidY: number;
        gx: number;
        customMoved: boolean;
      }[] = [];

      const eqSpBounds = getStrokeBounds(eqSpring);
      const origSpringStroke = activePage.strokes.find(
        (s) => s.id === activeSpringSim.naturalSpringStrokeId
      );
      const origSpBounds = origSpringStroke ? getStrokeBounds(origSpringStroke) : null;
      const supportStroke = activePage.strokes.find(
        (s) => s.id === activeSpringSim.supportStrokeId
      );
      const supBounds = supportStroke ? getStrokeBounds(supportStroke) : null;
      const ampRightEdge =
        isVertSpring && activeSpringSim.showAmplitudeLines
          ? eqMassCx + massW / 2 + 156
          : mb.maxX + (isVertSpring ? 44 : A + 52);
      const baseDefaultX = Math.max(
        20,
        ampRightEdge,
        eqSpBounds.maxX + 56,
        origSpBounds ? origSpBounds.maxX + 56 : 0,
        supBounds ? supBounds.maxX + 56 : 0
      );

      let runningPrevBotY = 0;
      for (let gIdx = 0; gIdx < visibleGraphKeys.length; gIdx++) {
        const gKey = visibleGraphKeys[gIdx];
        const gCfg = activeSpringSim.graphs[gKey] || { visible: true, customMoved: false };
        const isEnergyGraph = gKey === 'ku';
        const defaultGraphW = Math.min(448, Math.max(260, w - baseDefaultX - 14));
        const gW = gCfg.width || defaultGraphW;

        // All 4 diagrams (x-t, u-t, a-t, K/U-t) share the exact same vertical span by default!
        const envHalfH = gCfg.height || A;

        const topPad = 28;
        const botPad = isEnergyGraph ? 20 : 24;
        const halfAxisH = envHalfH + topPad;

        const defaultX = baseDefaultX;
        let defaultMidY: number;
        if (gIdx === 0) {
          // 1st checked diagram is ALWAYS directly to the right of the spring, with its t-axis on Θ.Ι. (eqMassCy)!
          defaultMidY = eqMassCy;
          runningPrevBotY = defaultMidY + envHalfH + botPad;
        } else {
          // 2nd and 3rd checked diagrams stack cleanly in a vertical column below the 1st diagram
          const nextTopY = runningPrevBotY + 34;
          defaultMidY = nextTopY + envHalfH + topPad;
          runningPrevBotY = defaultMidY + envHalfH + botPad;
        }

        const defaultY = defaultMidY - halfAxisH;
        const gx =
          gCfg.customMoved && gCfg.x !== undefined ? gCfg.x : defaultX;
        const gy =
          gCfg.customMoved && gCfg.y !== undefined ? gCfg.y : defaultY;

        const axisLeftX = gx + 18;
        const axisRightX = gx + gW - 14;
        const axisTopY = gy;
        const axisMidY = isEnergyGraph ? gy + topPad + envHalfH * 2 : gy + halfAxisH;
        const axisBotY = isEnergyGraph ? axisMidY + botPad : axisMidY + envHalfH + botPad;

        const meta =
          gKey === 'xt'
            ? {
                yLabel: 'x',
                curveColor: '#92400e',
              }
            : gKey === 'vt'
            ? {
                yLabel: 'u',
                curveColor: '#9333ea',
              }
            : gKey === 'ku'
            ? {
                yLabel: 'E',
                curveColor: '#2563eb',
              }
            : {
                yLabel: 'a',
                curveColor: '#16a34a',
              };

        const isDarkGrid = isDarkPaperColor(getEffectivePaperColor(activePage));
        const axisInk = isDarkGrid ? '#f8fafc' : '#0f172a';

        ctx.save();

        const selKeysArr: string[] = Array.isArray(selectedSpringGraphKeys)
          ? selectedSpringGraphKeys
          : selectedSpringGraphKey
          ? [selectedSpringGraphKey]
          : [];
        const isDraggingThisGraph =
          draggingSpringGraphRef.current?.graphKey === gKey ||
          Boolean(
            draggingSpringGraphRef.current?.multiItems?.some((it: any) => it.graphKey === gKey)
          );
        const isSelectedThisGraph = selKeysArr.includes(gKey);

        // Clean rounded selection outline ONLY when selected with the Lasso tool
        if (isLassoTool && isSelectedThisGraph) {
          ctx.save();
          const bx = gx - 6;
          const by = axisTopY - 8;
          const bw = gW + 12;
          const bh = axisBotY - axisTopY + 16;
          ctx.fillStyle = 'rgba(37, 99, 235, 0.04)';
          ctx.strokeStyle = 'rgba(37, 99, 235, 0.65)';
          ctx.lineWidth = 1.35;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          if (typeof ctx.roundRect === 'function') {
            ctx.roundRect(bx, by, bw, bh, 8);
          } else {
            ctx.rect(bx, by, bw, bh);
          }
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        // Register full hit box for drag & Lasso multi-select (pointerDown filters pen vs lasso/sim)
        graphBoxesHit.push({
          key: gKey,
          x: gx,
          y: axisTopY - 6,
          origX: gx,
          origY: gy,
          halfAxisH,
          width: gW,
          height: axisBotY - axisTopY + 12,
          closePt: { x: -9999, y: -9999, r: -1 },
        });

        // Visual magnetic snap guide when this diagram's t-axis is locked to Equilibrium (Θ.Ι.)!
        if (
          isDraggingThisGraph &&
          draggingSpringGraphRef.current?.snappedToEqY != null &&
          Math.abs(axisMidY - draggingSpringGraphRef.current.snappedToEqY) <= 1.5
        ) {
          const snapY = draggingSpringGraphRef.current.snappedToEqY;
          const leftAnchorX = eqMassCx + massW / 2 + 8;
          const rightAnchorX = axisRightX;
          ctx.save();
          ctx.strokeStyle = '#059669';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.moveTo(Math.min(leftAnchorX, axisLeftX), snapY);
          ctx.lineTo(Math.max(rightAnchorX, leftAnchorX), snapY);
          ctx.stroke();

          // Crisp small "Θ.Ι." magnetic lock badge between spring and graph
          const badgeX =
            axisLeftX > leftAnchorX + 36
              ? (leftAnchorX + axisLeftX) / 2
              : axisLeftX + 26;
          const badgeY = snapY - 12;
          ctx.setLineDash([]);
          ctx.fillStyle = 'rgba(5, 150, 105, 0.92)';
          ctx.beginPath();
          ctx.roundRect(badgeX - 18, badgeY - 8.5, 36, 17, 5);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 10px system-ui, -apple-system, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('Θ.Ι.', badgeX, badgeY + 0.5);
          ctx.restore();
        }

        // 1. Upper & Lower Blue Dashed Envelope Lines (#2563eb) + Small Up-Down Height Resize Arrows (↕)
        //    For K, U(t) (1st quadrant E >= 0): only the upper dashed total energy ceiling E = K + U!
        const yEnvTop = isEnergyGraph ? gy + topPad : axisMidY - envHalfH;
        const yEnvBot = isEnergyGraph ? axisMidY : axisMidY + envHalfH;
        const energySpanH = envHalfH * 2;
        ctx.save();
        ctx.strokeStyle = '#2563eb';
        ctx.lineWidth = 2.3;
        ctx.lineCap = 'round';
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(axisLeftX, yEnvTop);
        ctx.lineTo(axisRightX - 16, yEnvTop);
        if (!isEnergyGraph) {
          ctx.moveTo(axisLeftX, yEnvBot);
          ctx.lineTo(axisRightX - 16, yEnvBot);
        }
        ctx.stroke();

        // Draw small up-down double arrow (↕) at the right end of the envelope line(s) to resize height
        const isResizingThisHeight =
          draggingSpringGraphResizeRef.current?.mode === 'height' &&
          draggingSpringGraphResizeRef.current.stackedKeys.includes(gKey);
        ctx.setLineDash([]);
        ctx.strokeStyle = isResizingThisHeight ? '#1d4ed8' : '#2563eb';
        ctx.lineWidth = 1.9;
        ctx.lineJoin = 'round';
        const envResizeYs = isEnergyGraph ? [yEnvTop] : [yEnvTop, yEnvBot];
        for (const envY of envResizeYs) {
          const rhX = axisRightX - 8;
          const rhY = envY;
          const hLen = 7;
          const wLen = 3.4;
          const wSpr = 3.0;
          if (isResizingThisHeight) {
            ctx.fillStyle = 'rgba(37, 99, 235, 0.14)';
            ctx.beginPath();
            ctx.arc(rhX, rhY, 9.5, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.beginPath();
          ctx.moveTo(rhX, rhY - hLen);
          ctx.lineTo(rhX, rhY + hLen);
          ctx.moveTo(rhX - wSpr, rhY - hLen + wLen);
          ctx.lineTo(rhX, rhY - hLen);
          ctx.lineTo(rhX + wSpr, rhY - hLen + wLen);
          ctx.moveTo(rhX - wSpr, rhY + hLen - wLen);
          ctx.lineTo(rhX, rhY + hLen);
          ctx.lineTo(rhX + wSpr, rhY + hLen - wLen);
          ctx.stroke();
          graphResizeHandlesHit.push({
            key: gKey,
            mode: 'height',
            x: rhX,
            y: rhY,
            axisLeftX,
            axisMidY,
            gx,
            customMoved: Boolean(gCfg.customMoved),
          });
        }

        // Draw small left-right double arrow (↔) just to the right of the horizontal t-axis arrow to resize width
        const isResizingThisWidth =
          draggingSpringGraphResizeRef.current?.mode === 'width' &&
          draggingSpringGraphResizeRef.current.stackedKeys.includes(gKey);
        const rwX = axisRightX + 12;
        const rwY = axisMidY;
        const wHalf = 7;
        const wWing = 3.4;
        const wSpread = 3.0;
        if (isResizingThisWidth) {
          ctx.fillStyle = 'rgba(37, 99, 235, 0.14)';
          ctx.beginPath();
          ctx.arc(rwX, rwY, 9.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.strokeStyle = isResizingThisWidth ? '#1d4ed8' : '#2563eb';
        ctx.beginPath();
        ctx.moveTo(rwX - wHalf, rwY);
        ctx.lineTo(rwX + wHalf, rwY);
        ctx.moveTo(rwX - wHalf + wWing, rwY - wSpread);
        ctx.lineTo(rwX - wHalf, rwY);
        ctx.lineTo(rwX - wHalf + wWing, rwY + wSpread);
        ctx.moveTo(rwX + wHalf - wWing, rwY - wSpread);
        ctx.lineTo(rwX + wHalf, rwY);
        ctx.lineTo(rwX + wHalf - wWing, rwY + wSpread);
        ctx.stroke();
        graphResizeHandlesHit.push({
          key: gKey,
          mode: 'width',
          x: rwX,
          y: rwY,
          axisLeftX,
          axisMidY,
          gx,
          customMoved: Boolean(gCfg.customMoved),
        });
        ctx.restore();

        // 2. Vertical Axis (x, u, a) & Horizontal Time Axis (t) with open V-shaped arrowheads (^ and >)
        ctx.save();
        ctx.strokeStyle = axisInk;
        ctx.fillStyle = axisInk;
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        // Vertical axis line
        ctx.moveTo(axisLeftX, axisBotY);
        ctx.lineTo(axisLeftX, axisTopY);
        // Open '^' arrowhead at top of vertical axis
        ctx.moveTo(axisLeftX - 5.5, axisTopY + 8);
        ctx.lineTo(axisLeftX, axisTopY);
        ctx.lineTo(axisLeftX + 5.5, axisTopY + 8);
        // Horizontal t-axis line
        ctx.moveTo(axisLeftX, axisMidY);
        ctx.lineTo(axisRightX, axisMidY);
        // Open '>' arrowhead at right of horizontal t-axis
        ctx.moveTo(axisRightX - 8, axisMidY - 5.5);
        ctx.lineTo(axisRightX, axisMidY);
        ctx.lineTo(axisRightX - 8, axisMidY + 5.5);
        ctx.stroke();

        // Bold italic textbook axis labels: 'x', 'u', 'a', 'E' at top-left of vertical arrow, 't' above right arrow
        ctx.font = 'italic bold 17px Georgia, "Times New Roman", serif';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(meta.yLabel, axisLeftX - 8, axisTopY + 6);
        ctx.textAlign = 'center';
        ctx.fillText('t', axisRightX - 2, axisMidY - 14);

        if (isEnergyGraph) {
          // Compact K (blue) & U (emerald) legend neatly above the dashed E ceiling
          const legY = axisTopY + 12;
          const legRightX = axisRightX - 36;
          ctx.font = '700 11px system-ui, -apple-system, sans-serif';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#2563eb';
          ctx.beginPath();
          ctx.arc(legRightX - 48, legY, 3.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillText('K', legRightX - 41, legY + 0.5);

          ctx.fillStyle = '#059669';
          ctx.beginPath();
          ctx.arc(legRightX - 16, legY, 3.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillText('U', legRightX - 9, legY + 0.5);
        }
        ctx.restore();

        // 3. Wave / Energy Curves
        const waveSpanW = axisRightX - axisLeftX - 20;
        const periodSec = omega > 1e-4 ? (2 * Math.PI) / omega : 2.0;
        const timeWindowSec = 3 * periodSec; // Exactly 3 full periods (3T) on the horizontal t-axis
        const evalWaveNorm = (theta: number): number => {
          if (gKey === 'xt') return Math.sin(theta);
          if (gKey === 'vt') return Math.cos(theta);
          return -Math.sin(theta);
        };

        const numSamples = 210;
        const isActivelyScrubbingPos =
          draggingSpringMassRef.current?.simId === activeSpringSim.id;

        if (isEnergyGraph) {
          // Exact SHM Energies: U(t) = E·sin²(ωt + φ₀) [emerald], K(t) = E·cos²(ωt + φ₀) [blue]
          const drawEnergyCurve = (
            evalFn: (theta: number) => number,
            color: string
          ) => {
            ctx.save();
            ctx.strokeStyle = color;
            ctx.lineWidth = 2.6;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';

            if (!isSpringSimulating || springElapsedSec <= 0.005) {
              if (isActivelyScrubbingPos) {
                ctx.save();
                ctx.globalAlpha = 0.32;
                ctx.beginPath();
                for (let i = 0; i <= numSamples; i++) {
                  const u = i / numSamples;
                  const tau = u * timeWindowSec;
                  const theta = omega * tau + phi0;
                  const wx = axisLeftX + u * waveSpanW;
                  const wy = axisMidY - evalFn(theta) * energySpanH;
                  if (i === 0) ctx.moveTo(wx, wy);
                  else ctx.lineTo(wx, wy);
                }
                ctx.stroke();
                ctx.restore();
              }
              const startY = axisMidY - evalFn(phi0) * energySpanH;
              ctx.fillStyle = color;
              ctx.beginPath();
              ctx.arc(axisLeftX, startY, 4.8, 0, Math.PI * 2);
              ctx.fill();
            } else {
              const tStart =
                springElapsedSec > timeWindowSec ? springElapsedSec - timeWindowSec : 0;
              const tEnd = springElapsedSec;
              const activeFraction = Math.min(1, springElapsedSec / timeWindowSec);
              const activeSamples = Math.max(2, Math.round(numSamples * activeFraction));
              let tipX = axisLeftX;
              let tipY = axisMidY;

              ctx.beginPath();
              for (let i = 0; i <= activeSamples; i++) {
                const frac = i / activeSamples;
                const tau = tStart + frac * (tEnd - tStart);
                const theta = omega * tau + phi0;
                const wx = axisLeftX + frac * activeFraction * waveSpanW;
                const wy = axisMidY - evalFn(theta) * energySpanH;
                if (i === 0) ctx.moveTo(wx, wy);
                else ctx.lineTo(wx, wy);
                if (i === activeSamples) {
                  tipX = wx;
                  tipY = wy;
                }
              }
              ctx.stroke();

              ctx.globalAlpha = 0.25;
              ctx.fillStyle = color;
              ctx.beginPath();
              ctx.arc(tipX, tipY, 8.2, 0, Math.PI * 2);
              ctx.fill();
              ctx.globalAlpha = 1;
              ctx.beginPath();
              ctx.arc(tipX, tipY, 4.8, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          };

          // Draw U first, then K on top so both remain crisp
          drawEnergyCurve((th) => {
            const s = Math.sin(th);
            return s * s;
          }, '#059669');
          drawEnergyCurve((th) => {
            const c = Math.cos(th);
            return c * c;
          }, '#2563eb');
        } else {
        ctx.save();
        ctx.strokeStyle = meta.curveColor;
        ctx.lineWidth = 2.8;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        if (!isSpringSimulating || springElapsedSec <= 0.005) {
          // When actively dragging the left position pointer (or mass block) while stopped, show faint shifted wave preview + live starting dot!
          if (isActivelyScrubbingPos) {
            ctx.save();
            ctx.globalAlpha = 0.35;
            ctx.beginPath();
            for (let i = 0; i <= numSamples; i++) {
              const u = i / numSamples;
              const tau = u * timeWindowSec;
              const theta = omega * tau + phi0;
              const val = evalWaveNorm(theta);
              const wx = axisLeftX + u * waveSpanW;
              const wy = axisMidY - val * envHalfH;
              if (i === 0) ctx.moveTo(wx, wy);
              else ctx.lineTo(wx, wy);
            }
            ctx.stroke();
            ctx.restore();
          }
          const startVal = evalWaveNorm(phi0);
          const startY = axisMidY - startVal * envHalfH;
          ctx.fillStyle = meta.curveColor;
          ctx.beginPath();
          ctx.arc(axisLeftX, startY, 5.0, 0, Math.PI * 2);
          ctx.fill();
          if (gKey === 'xt' && Math.abs(startY - curMassCy) <= 28) {
            ctx.save();
            ctx.strokeStyle = 'rgba(146, 64, 14, 0.45)';
            ctx.lineWidth = 1.4;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(curMassCx + massW / 2, curMassCy);
            ctx.lineTo(axisLeftX, startY);
            ctx.stroke();
            ctx.restore();
          }
        } else {
          // Live progressive / scrolling wave during Play (freezes at current instant when Paused)!
          const tStart =
            springElapsedSec > timeWindowSec ? springElapsedSec - timeWindowSec : 0;
          const tEnd = springElapsedSec;
          const activeFraction = Math.min(1, springElapsedSec / timeWindowSec);
          const activeSamples = Math.max(
            2,
            Math.round(numSamples * activeFraction)
          );
          let tipX = axisLeftX;
          let tipY = axisMidY;

          ctx.beginPath();
          for (let i = 0; i <= activeSamples; i++) {
            const frac = i / activeSamples;
            const tau = tStart + frac * (tEnd - tStart);
            const theta = omega * tau + phi0;
            const val = evalWaveNorm(theta);
            const wx = axisLeftX + frac * activeFraction * waveSpanW;
            const wy = axisMidY - val * envHalfH;
            if (i === 0) ctx.moveTo(wx, wy);
            else ctx.lineTo(wx, wy);
            if (i === activeSamples) {
              tipX = wx;
              tipY = wy;
            }
          }
          ctx.stroke();

          // Glowing leading phase dot at current instant t (zero-blur concentric halo)
          ctx.save();
          ctx.globalAlpha = 0.25;
          ctx.fillStyle = meta.curveColor;
          ctx.beginPath();
          ctx.arc(tipX, tipY, 8.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.beginPath();
          ctx.arc(tipX, tipY, 5.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // Dotted horizontal projection line from oscillating mass to x(t) leading dot!
          if (gKey === 'xt' && Math.abs(tipY - curMassCy) <= 28) {
            ctx.save();
            ctx.strokeStyle = 'rgba(146, 64, 14, 0.45)';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(curMassCx + massW / 2, curMassCy);
            ctx.lineTo(tipX, tipY);
            ctx.stroke();
            ctx.restore();
          }
        }

        ctx.restore();
        }
        ctx.restore();
      }

      // 6E. Hooke's Law (F_ελ – Δl) Live Table of Values & Elastic Deformation Diagram on Canvas!
      const hookeTableDotBtnsHit: {
        weightsCount: number;
        x: number;
        y: number;
        r: number;
        rowBox?: { x1: number; y1: number; x2: number; y2: number };
      }[] = [];
      let hookeDiagramLineCheckboxHit: {
        x: number;
        y: number;
        width: number;
        height: number;
      } | null = null;

      const hookeOwnerSim =
        Boolean(activeSpringSim.graphs.hooke?.visible) || Boolean(activeSpringSim.showHookeCanvasTable)
          ? activeSpringSim
          : (activePage.springSims || []).find(
              (sm) => Boolean(sm.graphs?.hooke?.visible) || Boolean(sm.showHookeCanvasTable)
            ) || activeSpringSim;

      if (
        Boolean(hookeOwnerSim.graphs.hooke?.visible) ||
        Boolean(hookeOwnerSim.showHookeCanvasTable)
      ) {
        const oneMmPx = 4.6;
        const eqLen1Px = computeEquilibriumLengthPx(
          hookeOwnerSim.naturalLengthPx,
          axisUx,
          axisUy,
          1.0,
          hookeOwnerSim.stiffness
        );
        const deltaL1Mm = Math.max(
          1,
          Math.round(Math.abs(eqLen1Px - hookeOwnerSim.naturalLengthPx) / oneMmPx)
        );
        const signDir = axisUy < -0.78 ? -1 : 1;

        const recordedRows = getCombinedHookeRowsForPage(activePage, hookeOwnerSim);

        const hCfg = hookeOwnerSim.graphs.hooke || { visible: false };
        const defaultHookeW = 248;
        const hW = Math.max(160, Math.min(520, hCfg.width || defaultHookeW));
        const uiScale = Math.max(0.66, Math.min(1.24, hW / defaultHookeW));
        const hPlotH = Math.max(70, Math.min(280, (hCfg.height || 62) * 2));
        const defaultHookeX = Math.min(baseDefaultX, w - hW - 14);
        const defaultHookeY =
          runningPrevBotY > 0
            ? runningPrevBotY + 34
            : Math.max(48, fixedPt.y + 8);
        const rawHx =
          hCfg.customMoved && hCfg.x !== undefined ? hCfg.x : defaultHookeX;
        const hx = Math.max(8, Math.min(w - hW - 14, rawHx));
        const hy =
          hCfg.customMoved && hCfg.y !== undefined ? hCfg.y : defaultHookeY;

        const isDarkGrid = isDarkPaperColor(getEffectivePaperColor(activePage));
        const axisInk = isDarkGrid ? '#f8fafc' : '#0f172a';
        let diagramTopY = hy;
        let frameBotY = hy;

        // 6E-1. Optional Canvas Table of Values (Πίνακας Τιμών Νόμου του Hooke: Βάρη, m (kg), W=Fελ (N), Δl (cm), ●)
        if (hookeOwnerSim.showHookeCanvasTable) {
          const rowH = Math.max(16, Math.round(20 * uiScale));
          const headerH = Math.max(18, Math.round(22 * uiScale));
          const displayRowCount = Math.max(1, recordedRows.length);
          const tblW = hW;
          const tblH = headerH + displayRowCount * rowH + 5;
          const tblX = hx;
          const tblY = hy;
          diagramTopY = tblY + tblH + Math.round(20 * uiScale);
          frameBotY = tblY + tblH + 6;

          ctx.save();
          ctx.fillStyle = isDarkGrid
            ? 'rgba(15, 23, 42, 0.93)'
            : 'rgba(255, 255, 255, 0.95)';
          ctx.strokeStyle = isDarkGrid ? '#334155' : '#cbd5e1';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.roundRect(tblX, tblY, tblW, tblH, 8);
          ctx.fill();
          ctx.stroke();

          // Column Header background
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

          // Small hollow/filled dot icon in the 5th column header
          ctx.save();
          ctx.beginPath();
          ctx.arc(colX[4], hdrY + headerH / 2, Math.max(3.5, 4.2 * uiScale), 0, Math.PI * 2);
          ctx.fillStyle = '#0284c7';
          ctx.fill();
          ctx.restore();

          const rowsStartY = hdrY + headerH;
          const targetHighlightSpId =
            selectedHookeSpringId || activeSpringSim.eqSpringStrokeId;

          if (recordedRows.length === 0) {
            ctx.font = `italic ${Math.max(8, Math.round(9.2 * uiScale))}px system-ui, -apple-system, sans-serif`;
            ctx.fillStyle = isDarkGrid ? '#94a3b8' : '#64748b';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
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
              const isSelectedSpringRow = Boolean(
                r.springStrokeId && r.springStrokeId === targetHighlightSpId
              );
              const isRowPulsing = Boolean(
                hookeRowPulseTarget &&
                  hookeRowPulseTarget.weightsCount === r.weightsCount &&
                  now - hookeRowPulseTarget.startMs < HOOKE_PULSE_DURATION_MS
              );
              if (isRowPulsing) {
                ctx.fillStyle = isDarkGrid
                  ? 'rgba(245, 158, 11, 0.34)'
                  : 'rgba(254, 243, 199, 0.95)';
                ctx.fillRect(tblX + 2, ry + 1, tblW - 4, rowH - 1);
              } else if (isSelectedSpringRow) {
                ctx.fillStyle = isDarkGrid
                  ? 'rgba(2, 132, 199, 0.32)'
                  : 'rgba(186, 230, 253, 0.88)';
                ctx.fillRect(tblX + 2, ry + 1, tblW - 4, rowH - 1);
              }
              ctx.strokeStyle = isDarkGrid
                ? 'rgba(51, 65, 85, 0.6)'
                : 'rgba(226, 232, 240, 0.9)';
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.moveTo(tblX + 4, ry);
              ctx.lineTo(tblX + tblW - 4, ry);
              ctx.stroke();

              const rowFontPx = Math.max(
                8.5,
                Math.round((isSelectedSpringRow ? 10.8 : 10.2) * uiScale)
              );
              ctx.font = `${isSelectedSpringRow ? 'bold' : '600'} ${rowFontPx}px system-ui, -apple-system, sans-serif`;
              ctx.fillStyle = isSelectedSpringRow
                ? '#0284c7'
                : isDarkGrid
                ? '#f1f5f9'
                : '#334155';
              const fmtDec = (s: string) => (isCanvasGreek() ? s.replace('.', ',') : s);
              const massKgStr =
                r.forceN === 0 ? '0' : fmtDec((r.forceN / 10).toFixed(1));
              const forceStr = fmtDec(Number(r.forceN.toFixed(1)).toString());
              const deltaLCm = Number((r.deltaLMm / 10).toFixed(1));
              const deltaLCmStr = fmtDec(deltaLCm.toString());
              ctx.fillText(String(r.weightsCount), colX[0], ry + rowH / 2 + 1);
              ctx.fillText(massKgStr, colX[1], ry + rowH / 2 + 1);
              ctx.fillText(forceStr, colX[2], ry + rowH / 2 + 1);
              ctx.fillText(deltaLCmStr, colX[3], ry + rowH / 2 + 1);

              // 5th column: clickable dot (hollow white circle ○ -> filled blue circle ● when clicked)
              const dotX = colX[4];
              const dotY = ry + rowH / 2;
              const dotR = Math.max(4.5, 5.5 * uiScale);
              ctx.save();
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
              ctx.restore();

              hookeTableDotBtnsHit.push({
                weightsCount: r.weightsCount,
                x: dotX,
                y: dotY,
                r: Math.max(10, dotR + 5),
                rowBox: { x1: tblX + 2, y1: ry, x2: tblX + tblW - 2, y2: ry + rowH },
              });
            }
          }
          ctx.restore();
        }

        // 6E-2. Elastic Deformation Diagram F_ελ – Δl (Νόμος του Hooke: F_ελ = k · Δl)
        if (hookeOwnerSim.graphs.hooke?.visible) {
          const leftPad = Math.max(22, Math.round(30 * uiScale));
          const rightPad = Math.max(12, Math.round(16 * uiScale));
          const axisLeftX = hx + leftPad;
          const axisRightX = hx + hW - rightPad;
          const axisTopY = diagramTopY + Math.round(14 * uiScale);
          const axisBotY = axisTopY + hPlotH;
          frameBotY = axisBotY + Math.round(22 * uiScale);
          const plotSpanW = Math.max(70, axisRightX - axisLeftX - Math.round(18 * uiScale));
          const plotSpanH = Math.max(52, axisBotY - axisTopY - Math.round(18 * uiScale));

          const maxRowForce = Math.max(
            4,
            ...recordedRows.map((r) => r.forceN)
          );
          const maxRowDeltaL = Math.max(
            deltaL1Mm * 4,
            ...recordedRows.map((r) => r.deltaLMm)
          );

          ctx.save();

          const isDraggingOrResizingHookeForHandles =
            draggingSpringGraphRef.current?.graphKey === 'hooke' ||
            draggingSpringGraphResizeRef.current?.graphKey === 'hooke';
          const isHookeSelectedForHandles =
            isLassoTool &&
            (selectedSpringGraphKey === 'hooke' || isDraggingOrResizingHookeForHandles);

          // Resize handles: Height (↕) near top of F_ελ axis, Width (↔) to the right of Δl axis (only when selected with Lasso/Select)
          if (isHookeSelectedForHandles) {
            const rhX = axisLeftX;
            const rhY = axisTopY - 10;
            ctx.save();
            ctx.strokeStyle = '#2563eb';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(rhX, rhY - 5.5);
            ctx.lineTo(rhX, rhY + 5.5);
            ctx.moveTo(rhX - 2.8, rhY - 2.8);
            ctx.lineTo(rhX, rhY - 5.5);
            ctx.lineTo(rhX + 2.8, rhY - 2.8);
            ctx.moveTo(rhX - 2.8, rhY + 2.8);
            ctx.lineTo(rhX, rhY + 5.5);
            ctx.lineTo(rhX + 2.8, rhY + 2.8);
            ctx.stroke();
            graphResizeHandlesHit.push({
              key: 'hooke',
              mode: 'height',
              x: rhX,
              y: rhY,
              axisLeftX,
              axisMidY: (axisTopY + axisBotY) / 2,
              gx: hx,
              customMoved: Boolean(hCfg.customMoved),
            });

            const rwX = axisRightX + 9;
            const rwY = axisBotY;
            ctx.beginPath();
            ctx.moveTo(rwX - 5.5, rwY);
            ctx.lineTo(rwX + 5.5, rwY);
            ctx.moveTo(rwX - 2.8, rwY - 2.8);
            ctx.lineTo(rwX - 5.5, rwY);
            ctx.lineTo(rwX - 2.8, rwY + 2.8);
            ctx.moveTo(rwX + 2.8, rwY - 2.8);
            ctx.lineTo(rwX + 5.5, rwY);
            ctx.lineTo(rwX + 2.8, rwY + 2.8);
            ctx.stroke();
            graphResizeHandlesHit.push({
              key: 'hooke',
              mode: 'width',
              x: rwX,
              y: rwY,
              axisLeftX,
              axisMidY: axisBotY,
              gx: hx,
              customMoved: Boolean(hCfg.customMoved),
            });
            ctx.restore();
          }

          // Draw Vertical Axis F_ελ (N) and Horizontal Axis Δl (cm)
          ctx.save();
          ctx.strokeStyle = axisInk;
          ctx.fillStyle = axisInk;
          ctx.lineWidth = Math.max(1.8, 2.3 * uiScale);
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          // Vertical axis
          ctx.moveTo(axisLeftX, axisBotY);
          ctx.lineTo(axisLeftX, axisTopY);
          ctx.moveTo(axisLeftX - 5, axisTopY + 7);
          ctx.lineTo(axisLeftX, axisTopY);
          ctx.lineTo(axisLeftX + 5, axisTopY + 7);
          // Horizontal axis
          ctx.moveTo(axisLeftX, axisBotY);
          ctx.lineTo(axisRightX, axisBotY);
          ctx.moveTo(axisRightX - 7, axisBotY - 5);
          ctx.lineTo(axisRightX, axisBotY);
          ctx.lineTo(axisRightX - 7, axisBotY + 5);
          ctx.stroke();

          // Axis titles: F_ελ (N) & Δl (cm) + origin 0
          const titleFontPx = Math.max(11, Math.round(14 * uiScale));
          ctx.font = `italic bold ${titleFontPx}px Georgia, "Times New Roman", serif`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(tc('Fελ (N)', 'Fs (N)'), axisLeftX + 7, axisTopY + 4);
          ctx.textAlign = 'right';
          ctx.fillText(
            signDir < 0 ? tc('Δl συσπ. (cm)', 'Δl comp. (cm)') : 'Δl (cm)',
            axisRightX - 2,
            axisBotY - Math.max(10, Math.round(13 * uiScale))
          );
          ctx.font = `bold ${Math.max(9.5, Math.round(11 * uiScale))}px system-ui, -apple-system, sans-serif`;
          ctx.textAlign = 'right';
          ctx.fillText('0', axisLeftX - 5, axisBotY + 9);
          ctx.restore();

          // Green Checkbox at Top-Right of Diagram to Draw the Hooke's Law Line with 2s Pencil Animation!
          const isLineDrawn =
            Boolean(activeSpringSim.hookeLineDrawn) ||
            (activePage.springSims || []).some((sm) => sm.hookeLineDrawn);
          const cbSize = Math.max(12, Math.round(14 * uiScale));
          const cbBoxW = Math.max(58, Math.round(68 * uiScale));
          const cbBoxH = Math.max(18, Math.round(21 * uiScale));
          const cbBoxX = axisRightX - cbBoxW;
          const cbBoxY = axisTopY - Math.round(5 * uiScale);
          const cbSqX = cbBoxX + 4;
          const cbSqY = cbBoxY + (cbBoxH - cbSize) / 2;

          ctx.save();
          ctx.fillStyle = isDarkGrid
            ? 'rgba(15, 23, 42, 0.88)'
            : 'rgba(255, 255, 255, 0.92)';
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
            // White checkmark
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
          ctx.fillStyle = isLineDrawn
            ? '#15803d'
            : isDarkGrid
            ? '#e2e8f0'
            : '#334155';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(tc('Γραμμή', 'Fit Line'), cbSqX + cbSize + 4, cbBoxY + cbBoxH / 2 + 0.5);
          ctx.restore();

          hookeDiagramLineCheckboxHit = {
            x: cbBoxX,
            y: cbBoxY,
            width: cbBoxW,
            height: cbBoxH,
          };

          const plottedRows = recordedRows.filter((r) => r.plotted);

          // Plot each user-selected measurement point (Δl_i, F_ελ,i) with dashed projection lines & axis ticks in cm!
          for (const row of plottedRows) {
            const px =
              axisLeftX +
              (Math.max(0, row.deltaLMm) / Math.max(1, maxRowDeltaL)) * plotSpanW;
            const py =
              axisBotY -
              (Math.max(0, row.forceN) / Math.max(1, maxRowForce)) * plotSpanH;

            if (row.deltaLMm > 0 || row.forceN > 0) {
              ctx.save();
              ctx.strokeStyle = 'rgba(2, 132, 199, 0.58)';
              ctx.lineWidth = 1.35;
              ctx.setLineDash([4, 3]);
              ctx.beginPath();
              // Vertical projection to Δl axis
              ctx.moveTo(px, py);
              ctx.lineTo(px, axisBotY);
              // Horizontal projection to F_ελ axis
              ctx.moveTo(px, py);
              ctx.lineTo(axisLeftX, py);
              ctx.stroke();
              ctx.restore();

              // Axis tick labels (in cm on horizontal axis, N on vertical axis)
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

            // Blue point dot (with golden pulse flash when clicked from the table of values!)
            const pulseElapsed =
              hookeRowPulseTarget && hookeRowPulseTarget.weightsCount === row.weightsCount
                ? now - hookeRowPulseTarget.startMs
                : -1;
            const isDotPulsing = pulseElapsed >= 0 && pulseElapsed < HOOKE_PULSE_DURATION_MS;
            ctx.save();
            if (isDotPulsing) {
              if (row.deltaLMm > 0 || row.forceN > 0) {
                ctx.strokeStyle = 'rgba(245, 158, 11, 0.92)';
                ctx.lineWidth = 2.1;
                ctx.setLineDash([4, 3]);
                ctx.beginPath();
                ctx.moveTo(px, py);
                ctx.lineTo(px, axisBotY);
                ctx.moveTo(px, py);
                ctx.lineTo(axisLeftX, py);
                ctx.stroke();
                ctx.setLineDash([]);
              }
              const cycle = (pulseElapsed % 800) / 800;
              const ringR = Math.max(6, 7 * uiScale) + cycle * 15 * uiScale;
              const fade = (1 - cycle) * (1 - pulseElapsed / HOOKE_PULSE_DURATION_MS);
              ctx.strokeStyle = `rgba(245, 158, 11, ${Math.max(0.15, fade * 0.95).toFixed(2)})`;
              ctx.lineWidth = 2.6;
              ctx.beginPath();
              ctx.arc(px, py, ringR, 0, Math.PI * 2);
              ctx.stroke();

              ctx.fillStyle = 'rgba(245, 158, 11, 0.35)';
              ctx.beginPath();
              ctx.arc(px, py, Math.max(8, 10 * uiScale), 0, Math.PI * 2);
              ctx.fill();

              ctx.fillStyle = '#f59e0b';
              ctx.beginPath();
              ctx.arc(px, py, Math.max(4.8, 5.6 * uiScale), 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 1.6;
              ctx.stroke();
            } else {
              ctx.fillStyle = 'rgba(2, 132, 199, 0.2)';
              ctx.beginPath();
              ctx.arc(px, py, Math.max(5.5, 7 * uiScale), 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#0284c7';
              ctx.beginPath();
              ctx.arc(px, py, Math.max(3.5, 4.3 * uiScale), 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }

          // Linear Hooke's Law Ray F_ελ = k · Δl from origin (0,0) — only drawn when the green checkbox is checked!
          let HandTipToDraw: { x: number; y: number } | null = null;
          if (isLineDrawn) {
            const maxPlottedDeltaL =
              plottedRows.length > 0
                ? Math.max(...plottedRows.map((r) => r.deltaLMm))
                : 0;
            const lineMaxDeltaL =
              maxPlottedDeltaL > 0 ? maxPlottedDeltaL : maxRowDeltaL;
            const lineMaxForce = (lineMaxDeltaL / Math.max(1, deltaL1Mm)) * 1.0;
            let endRayDeltaL = lineMaxDeltaL;
            let endRayForce = lineMaxForce;
            if (endRayForce > maxRowForce) {
              endRayForce = maxRowForce;
              endRayDeltaL = endRayForce * deltaL1Mm;
            }
            const rayEndX =
              axisLeftX + (endRayDeltaL / Math.max(1, maxRowDeltaL)) * plotSpanW;
            const rayEndY =
              axisBotY - (endRayForce / Math.max(1, maxRowForce)) * plotSpanH;

            const animElapsed = hookeLineAnim ? now - hookeLineAnim.startTime : 99999;
            const isAnimatingLine = hookeLineAnim !== null && animElapsed < 2000;
            const lineProgress = isAnimatingLine
              ? Math.max(0, Math.min(1, animElapsed / 2000))
              : 1;
            if (hookeLineAnim !== null && animElapsed >= 2000) {
              queueMicrotask(() => setHookeLineAnim(null));
            }

            const curEndX = axisLeftX + (rayEndX - axisLeftX) * lineProgress;
            const curEndY = axisBotY + (rayEndY - axisBotY) * lineProgress;

            ctx.save();
            ctx.strokeStyle = '#0284c7';
            ctx.lineWidth = Math.max(2.0, 2.7 * uiScale);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(axisLeftX, axisBotY);
            ctx.lineTo(curEndX, curEndY);
            ctx.stroke();
            ctx.restore();

            if (isAnimatingLine) {
              HandTipToDraw = { x: curEndX, y: curEndY };
            }
          }

          if (HandTipToDraw) {
            const handImg = mathGraphHandImgObjRef.current;
            if (handImg && handImg.complete && handImg.naturalWidth > 0) {
              ctx.save();
              ctx.shadowColor = 'rgba(15, 23, 42, 0.22)';
              ctx.shadowBlur = 5;
              ctx.shadowOffsetX = 2;
              ctx.shadowOffsetY = 4;
              ctx.drawImage(
                handImg,
                HandTipToDraw.x - 3.71,
                HandTipToDraw.y - 18.17,
                112,
                84.56
              );
              ctx.restore();
            }
          }

          ctx.restore();
        }

        // 6E-3. Outer Resizable Frame + Bottom-Right Corner Scale Handle (⤡) for the entire Table + Diagram block (ONLY when selected with Lasso/Select)!
        const isDraggingOrResizingHooke =
          draggingSpringGraphRef.current?.graphKey === 'hooke' ||
          draggingSpringGraphResizeRef.current?.graphKey === 'hooke';
        const isHookeSelected =
          isLassoTool &&
          (selectedSpringGraphKey === 'hooke' || isDraggingOrResizingHooke);
        const frameX = hx - 4;
        const frameY = hy - 4;
        const frameW = hW + 8;
        const frameH = Math.max(40, frameBotY - hy + 8);

        if (isHookeSelected) {
          ctx.save();
          ctx.strokeStyle = isDraggingOrResizingHooke
            ? '#0284c7'
            : 'rgba(2, 132, 199, 0.72)';
          ctx.lineWidth = isDraggingOrResizingHooke ? 1.7 : 1.4;
          ctx.setLineDash([5, 4]);
          ctx.strokeRect(frameX, frameY, frameW, frameH);
          ctx.setLineDash([]);

          // Corner scale handle (⤡) at bottom-right of the frame to shrink/enlarge the whole Table + Diagram together
          const cornerX = frameX + frameW;
          const cornerY = frameY + frameH;
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#0284c7';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(cornerX, cornerY, 7.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(cornerX - 3.2, cornerY - 3.2);
          ctx.lineTo(cornerX + 3.2, cornerY + 3.2);
          ctx.moveTo(cornerX + 0.5, cornerY + 3.2);
          ctx.lineTo(cornerX + 3.2, cornerY + 3.2);
          ctx.lineTo(cornerX + 3.2, cornerY + 0.5);
          ctx.moveTo(cornerX - 0.5, cornerY - 3.2);
          ctx.lineTo(cornerX - 3.2, cornerY - 3.2);
          ctx.lineTo(cornerX - 3.2, cornerY - 0.5);
          ctx.stroke();
          ctx.restore();

          graphResizeHandlesHit.push({
            key: 'hooke',
            mode: 'scale',
            x: cornerX,
            y: cornerY,
            axisLeftX: hx,
            axisMidY: diagramTopY,
            gx: hx,
            customMoved: Boolean(hCfg.customMoved),
          });
        }

        graphBoxesHit.push({
          key: 'hooke',
          x: hx,
          y: hy - 4,
          origX: hx,
          origY: hy,
          width: hW,
          height: frameH,
          closePt: { x: -9999, y: -9999, r: -1 },
        });
      }

      springOverlayHitRef.current = {
        simId: activeSpringSim.id,
        eqCenterX: eqMassCx,
        eqCenterY: eqMassCy,
        oscUx,
        oscUy,
        massBox: {
          minX: curMassCx - massW / 2,
          minY: curMassCy - massH / 2,
          maxX: curMassCx + massW / 2,
          maxY: curMassCy + massH / 2,
        },
        posPointerPt: posPointerPtHit,
        posScaleBox: posScaleBoxHit,
        ampHandles,
        graphResizeHandles: graphResizeHandlesHit,
        graphBoxes: graphBoxesHit,
        hookeTableDotBtns: hookeTableDotBtnsHit,
        hookeDiagramLineCheckbox: hookeDiagramLineCheckboxHit,
      };
    } else {
      springOverlayHitRef.current = null;
    }
  } else {
    springOverlayHitRef.current = null;
  }
}
