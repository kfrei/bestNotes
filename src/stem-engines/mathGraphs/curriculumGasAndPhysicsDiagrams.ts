import type { BezierPoint, StrokeObject, TextObject } from '../../types/note';
import { createMathGraphLabelText } from './mathEquationParserAndEvaluator';

export interface FirstQuadrantPhysicsDiagramCtx {
  rawInput: string;
  compact: string;
  centerX: number;
  centerY: number;
  halfW: number;
  halfH: number;
  curveColor: string;
  axisColor: string;
  layerId: string;
  groupId: string;
  nowId: string;
  strokes: StrokeObject[];
  texts: TextObject[];
  addDashedGuide: (x1: number, y1: number, x2: number, y2: number, idx: number) => void;
  addRulerTick: (x1: number, y1: number, x2: number, y2: number, tag: string) => void;
}

export function tryBuildCurriculumGasAndPhysicsDiagram(
  ctx: FirstQuadrantPhysicsDiagramCtx
): { strokes: StrokeObject[]; texts: TextObject[]; groupId: string; kindLabel: string } | null {
  const {
    rawInput,
    compact,
    centerX,
    centerY,
    halfW,
    halfH,
    curveColor,
    axisColor,
    layerId,
    groupId,
    nowId,
    strokes,
    texts,
    addDashedGuide,
    addRulerTick,
  } = ctx;
  const blueGuide = '#2563eb';

  // Helper for 1st-Quadrant Gymnasium & Lyceum Physics Library Diagrams (Kinematics, Dynamics, Gas Laws PV=nRT, Electricity, Waves, Rigid Body, Fluids, Quantum)
  const buildFirstQuadrantPhysicsDiagram = (opts: {
    yAxisLabel: string;
    xAxisLabel: string;
    curveKind:
      | 'hyperbola'
      | 'inverse-square'
      | 'inv-sqrt'
      | 'line-origin'
      | 'line-offset-up'
      | 'line-offset-down'
      | 'horizontal'
      | 'parabola-up'
      | 'parabola-u0-up'
      | 'parabola-u0-down'
      | 'parabola-offset-down'
      | 'parabola-offset-up'
      | 'projectile-arch'
      | 'resonance-peak'
      | 'standing-wave-amp'
      | 'collision-impulse'
      | 'exp-growth-asymptote'
      | 'closed-circuit-i-r'
      | 'closed-circuit-v-r'
      | 'optical-dispersion'
      | 'nuclear-binding'
      | 'blackbody-planck'
      | 'adiabatic-pv'
      | 'isobaric-pv'
      | 'isochoric-pv'
      | 'doppler-approach'
      | 'rlc-impedance'
      | 'sqrt';
    yInitLabel?: string;
    xEndLabel?: string;
    isGasPV?: boolean;
    gasLineSubLabels?: { x1: string; y1: string };
    topRightNote?: string;
    kindLabel: string;
  }) => {
    const axisLeftX = centerX - halfW * 0.70;
    const axisRightX = centerX + halfW * 0.90;
    const axisBottomY = centerY + halfH * 0.58;
    const axisTopY = centerY - halfH * 0.86;
    const plotW = axisRightX - axisLeftX - 20;
    const plotH = axisBottomY - axisTopY - 20;

    // 1. 1st-Quadrant Axes
    strokes.push(
      {
        id: `st-${nowId}-axy`,
        tool: 'pen',
        color: axisColor,
        width: 2.5,
        opacity: 1,
        arrowEnd: true,
        points: [
          { x: axisLeftX, y: axisBottomY + 16, pressure: 0.7 },
          { x: axisLeftX, y: axisTopY, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-axis-y',
      },
      {
        id: `st-${nowId}-axx`,
        tool: 'pen',
        color: axisColor,
        width: 2.5,
        opacity: 1,
        arrowEnd: true,
        points: [
          { x: axisLeftX - 16, y: axisBottomY, pressure: 0.7 },
          { x: axisRightX, y: axisBottomY, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-axis-x',
      }
    );

    texts.push(
      createMathGraphLabelText(
        opts.yAxisLabel,
        axisLeftX + 8,
        axisTopY + 6,
        'left',
        18,
        axisColor,
        layerId,
        groupId,
        `${nowId}-ly`
      ),
      createMathGraphLabelText(
        opts.xAxisLabel,
        axisRightX + 7,
        axisBottomY + 2,
        'left',
        18,
        axisColor,
        layerId,
        groupId,
        `${nowId}-lx`
      ),
      createMathGraphLabelText(
        '0',
        axisLeftX - 8,
        axisBottomY + 13,
        'right',
        14,
        axisColor,
        layerId,
        groupId,
        `${nowId}-l0`
      )
    );

    if (opts.topRightNote) {
      texts.push(
        createMathGraphLabelText(
          opts.topRightNote,
          axisLeftX + plotW * 0.58,
          axisTopY + plotH * 0.20,
          'left',
          14,
          axisColor,
          layerId,
          groupId,
          `${nowId}-lnote`
        )
      );
    }

    const curvePts: { x: number; y: number; pressure: number }[] = [];
    const steps = 72;

    if (opts.curveKind === 'hyperbola' || opts.curveKind === 'inverse-square' || opts.curveKind === 'adiabatic-pv') {
      const kConst = opts.curveKind === 'hyperbola' ? 0.21 : opts.curveKind === 'adiabatic-pv' ? 0.17 : 0.14;
      const uMin = opts.curveKind === 'hyperbola' ? 0.22 : opts.curveKind === 'adiabatic-pv' ? 0.28 : 0.36;
      const gammaExp = opts.curveKind === 'adiabatic-pv' ? 1.45 : opts.curveKind === 'inverse-square' ? 2.0 : 1.0;
      for (let i = 0; i <= steps; i++) {
        const u = uMin + (1 - uMin) * (i / steps);
        const v = kConst / Math.pow(u, gammaExp);
        if (v > 0.98) continue;
        curvePts.push({
          x: axisLeftX + u * plotW,
          y: axisBottomY - v * plotH,
          pressure: 0.7,
        });
      }
      if (opts.isGasPV) {
        const u1 = opts.curveKind === 'adiabatic-pv' ? 0.32 : 0.28;
        const v1 = kConst / Math.pow(u1, gammaExp);
        const u2 = 0.72;
        const v2 = kConst / Math.pow(u2, gammaExp);
        const x1 = axisLeftX + u1 * plotW;
        const y1 = axisBottomY - v1 * plotH;
        const x2 = axisLeftX + u2 * plotW;
        const y2 = axisBottomY - v2 * plotH;
        addDashedGuide(axisLeftX, y1, x1, y1, 1);
        addDashedGuide(x1, y1, x1, axisBottomY, 2);
        addDashedGuide(axisLeftX, y2, x2, y2, 3);
        addDashedGuide(x2, y2, x2, axisBottomY, 4);
        addRulerTick(axisLeftX - 4, y1, axisLeftX + 4, y1, 'ytick-p1');
        addRulerTick(axisLeftX - 4, y2, axisLeftX + 4, y2, 'ytick-p2');
        addRulerTick(x1, axisBottomY - 4, x1, axisBottomY + 4, 'xtick-v1');
        addRulerTick(x2, axisBottomY - 4, x2, axisBottomY + 4, 'xtick-v2');
        texts.push(
          createMathGraphLabelText('P_1', axisLeftX - 7, y1, 'right', 14, axisColor, layerId, groupId, `${nowId}-lp1`),
          createMathGraphLabelText('P_2', axisLeftX - 7, y2, 'right', 14, axisColor, layerId, groupId, `${nowId}-lp2`),
          createMathGraphLabelText('V_1', x1, axisBottomY + 15, 'center', 14, axisColor, layerId, groupId, `${nowId}-lv1`),
          createMathGraphLabelText('V_2', x2, axisBottomY + 15, 'center', 14, axisColor, layerId, groupId, `${nowId}-lv2`)
        );
      }
    } else if (opts.curveKind === 'isobaric-pv') {
      const yP0 = axisBottomY - plotH * 0.62;
      const x1 = axisLeftX + plotW * 0.26;
      const x2 = axisLeftX + plotW * 0.80;
      curvePts.push(
        { x: x1, y: yP0, pressure: 0.7 },
        { x: x2, y: yP0, pressure: 0.7 }
      );
      addDashedGuide(axisLeftX, yP0, x1, yP0, 1);
      addDashedGuide(x1, yP0, x1, axisBottomY, 2);
      addDashedGuide(x2, yP0, x2, axisBottomY, 3);
      addRulerTick(axisLeftX - 4, yP0, axisLeftX + 4, yP0, 'ytick-p0');
      addRulerTick(x1, axisBottomY - 4, x1, axisBottomY + 4, 'xtick-v1');
      addRulerTick(x2, axisBottomY - 4, x2, axisBottomY + 4, 'xtick-v2');
      texts.push(
        createMathGraphLabelText(opts.yInitLabel || 'P_0', axisLeftX - 7, yP0, 'right', 14, axisColor, layerId, groupId, `${nowId}-lp0`),
        createMathGraphLabelText('V_1', x1, axisBottomY + 15, 'center', 14, axisColor, layerId, groupId, `${nowId}-lv1`),
        createMathGraphLabelText('V_2', x2, axisBottomY + 15, 'center', 14, axisColor, layerId, groupId, `${nowId}-lv2`)
      );
    } else if (opts.curveKind === 'isochoric-pv') {
      const xV0 = axisLeftX + plotW * 0.52;
      const y1 = axisBottomY - plotH * 0.30;
      const y2 = axisBottomY - plotH * 0.80;
      curvePts.push(
        { x: xV0, y: y1, pressure: 0.7 },
        { x: xV0, y: y2, pressure: 0.7 }
      );
      addDashedGuide(axisLeftX, y1, xV0, y1, 1);
      addDashedGuide(axisLeftX, y2, xV0, y2, 2);
      addDashedGuide(xV0, y1, xV0, axisBottomY, 3);
      addRulerTick(axisLeftX - 4, y1, axisLeftX + 4, y1, 'ytick-p1');
      addRulerTick(axisLeftX - 4, y2, axisLeftX + 4, y2, 'ytick-p2');
      addRulerTick(xV0, axisBottomY - 4, xV0, axisBottomY + 4, 'xtick-v0');
      texts.push(
        createMathGraphLabelText('P_1', axisLeftX - 7, y1, 'right', 14, axisColor, layerId, groupId, `${nowId}-lp1`),
        createMathGraphLabelText('P_2', axisLeftX - 7, y2, 'right', 14, axisColor, layerId, groupId, `${nowId}-lp2`),
        createMathGraphLabelText(opts.xEndLabel || 'V_0', xV0, axisBottomY + 15, 'center', 14, axisColor, layerId, groupId, `${nowId}-lv0`)
      );
    } else if (opts.curveKind === 'line-origin') {
      const endX = axisLeftX + plotW * 0.86;
      const endY = axisBottomY - plotH * 0.82;
      curvePts.push(
        { x: axisLeftX, y: axisBottomY, pressure: 0.7 },
        { x: endX, y: endY, pressure: 0.7 }
      );
      if (opts.gasLineSubLabels) {
        const gx = axisLeftX + plotW * 0.68;
        const gy = axisBottomY - plotH * 0.65;
        addDashedGuide(axisLeftX, gy, gx, gy, 1);
        addDashedGuide(gx, gy, gx, axisBottomY, 2);
        addRulerTick(axisLeftX - 4, gy, axisLeftX + 4, gy, 'ytick-g1');
        addRulerTick(gx, axisBottomY - 4, gx, axisBottomY + 4, 'xtick-g1');
        texts.push(
          createMathGraphLabelText(opts.gasLineSubLabels.y1, axisLeftX - 7, gy, 'right', 14, axisColor, layerId, groupId, `${nowId}-lgy1`),
          createMathGraphLabelText(opts.gasLineSubLabels.x1, gx, axisBottomY + 15, 'center', 14, axisColor, layerId, groupId, `${nowId}-lgx1`)
        );
      }
    } else if (opts.curveKind === 'line-offset-up') {
      const startY = axisBottomY - plotH * 0.34;
      const endX = axisLeftX + plotW * 0.88;
      const endY = axisBottomY - plotH * 0.86;
      curvePts.push(
        { x: axisLeftX, y: startY, pressure: 0.7 },
        { x: endX, y: endY, pressure: 0.7 }
      );
      addRulerTick(axisLeftX - 4.5, startY, axisLeftX + 4.5, startY, 'ytick-init');
      if (opts.yInitLabel) {
        texts.push(
          createMathGraphLabelText(opts.yInitLabel, axisLeftX - 7, startY, 'right', 15, axisColor, layerId, groupId, `${nowId}-lyinit`)
        );
      }
    } else if (opts.curveKind === 'line-offset-down') {
      const startY = axisBottomY - plotH * 0.78;
      const endX = axisLeftX + plotW * 0.82;
      curvePts.push(
        { x: axisLeftX, y: startY, pressure: 0.7 },
        { x: endX, y: axisBottomY, pressure: 0.7 }
      );
      addRulerTick(axisLeftX - 4.5, startY, axisLeftX + 4.5, startY, 'ytick-init');
      addRulerTick(endX, axisBottomY - 4.5, endX, axisBottomY + 4.5, 'xtick-end');
      if (opts.yInitLabel) {
        texts.push(
          createMathGraphLabelText(opts.yInitLabel, axisLeftX - 7, startY, 'right', 15, axisColor, layerId, groupId, `${nowId}-lyinit`)
        );
      }
      if (opts.xEndLabel) {
        texts.push(
          createMathGraphLabelText(opts.xEndLabel, endX, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-lxend`)
        );
      }
    } else if (opts.curveKind === 'horizontal') {
      const constY = axisBottomY - plotH * 0.62;
      curvePts.push(
        { x: axisLeftX, y: constY, pressure: 0.7 },
        { x: axisLeftX + plotW * 0.90, y: constY, pressure: 0.7 }
      );
      addRulerTick(axisLeftX - 4.5, constY, axisLeftX + 4.5, constY, 'ytick-const');
      if (opts.yInitLabel) {
        texts.push(
          createMathGraphLabelText(opts.yInitLabel, axisLeftX - 7, constY, 'right', 15, axisColor, layerId, groupId, `${nowId}-lyconst`)
        );
      }
    } else if (opts.curveKind === 'parabola-up') {
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        curvePts.push({
          x: axisLeftX + u * plotW * 0.86,
          y: axisBottomY - u * u * plotH * 0.86,
          pressure: 0.7,
        });
      }
    } else if (opts.curveKind === 'parabola-u0-up') {
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const v = 0.32 * u + 0.68 * u * u;
        curvePts.push({
          x: axisLeftX + u * plotW * 0.86,
          y: axisBottomY - v * plotH * 0.86,
          pressure: 0.7,
        });
      }
    } else if (opts.curveKind === 'parabola-u0-down') {
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const v = 2 * u - u * u; // Concave down from (0,0) reaching maximum at u = 1
        curvePts.push({
          x: axisLeftX + u * plotW * 0.82,
          y: axisBottomY - v * plotH * 0.80,
          pressure: 0.7,
        });
      }
      const peakX = axisLeftX + plotW * 0.82;
      const peakY = axisBottomY - plotH * 0.80;
      addDashedGuide(axisLeftX, peakY, peakX, peakY, 1);
      addDashedGuide(peakX, peakY, peakX, axisBottomY, 2);
    } else if (opts.curveKind === 'parabola-offset-down') {
      // e.g. Free fall from height H (`y = H - 1/2 g t^2`) or horizontal projectile trajectory (`y = H - (g/2u_0^2) x^2`)
      const startY = axisBottomY - plotH * 0.80;
      const endX = axisLeftX + plotW * 0.82;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const v = 1 - u * u;
        curvePts.push({
          x: axisLeftX + u * (endX - axisLeftX),
          y: axisBottomY - v * (axisBottomY - startY),
          pressure: 0.7,
        });
      }
      addRulerTick(axisLeftX - 4.5, startY, axisLeftX + 4.5, startY, 'ytick-h');
      addRulerTick(endX, axisBottomY - 4.5, endX, axisBottomY + 4.5, 'xtick-end');
      if (opts.yInitLabel) {
        texts.push(
          createMathGraphLabelText(opts.yInitLabel, axisLeftX - 7, startY, 'right', 15, axisColor, layerId, groupId, `${nowId}-lyinit`)
        );
      }
      if (opts.xEndLabel) {
        texts.push(
          createMathGraphLabelText(opts.xEndLabel, endX, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-lxend`)
        );
      }
    } else if (opts.curveKind === 'parabola-offset-up') {
      // e.g. `x = x_0 + 1/2 a t^2` or `x = x_0 + u_0 t + 1/2 a t^2`
      const startY = axisBottomY - plotH * 0.28;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        curvePts.push({
          x: axisLeftX + u * plotW * 0.86,
          y: startY - u * u * plotH * 0.58,
          pressure: 0.7,
        });
      }
      addRulerTick(axisLeftX - 4.5, startY, axisLeftX + 4.5, startY, 'ytick-x0');
      if (opts.yInitLabel) {
        texts.push(
          createMathGraphLabelText(opts.yInitLabel, axisLeftX - 7, startY, 'right', 15, axisColor, layerId, groupId, `${nowId}-lyinit`)
        );
      }
    } else if (opts.curveKind === 'projectile-arch') {
      // Oblique projectile trajectory `y = x εφθ - (g / (2 u_0^2 συν^2θ)) x^2` from (0,0) to (S,0) with peak (S/2, h_max)
      const rangeW = plotW * 0.88;
      const peakH = plotH * 0.76;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const v = 4 * u * (1 - u);
        curvePts.push({
          x: axisLeftX + u * rangeW,
          y: axisBottomY - v * peakH,
          pressure: 0.7,
        });
      }
      const xHalf = axisLeftX + 0.5 * rangeW;
      const xRange = axisLeftX + rangeW;
      const yPeak = axisBottomY - peakH;
      addDashedGuide(axisLeftX, yPeak, xHalf, yPeak, 1);
      addDashedGuide(xHalf, yPeak, xHalf, axisBottomY, 2);
      addRulerTick(axisLeftX - 4.5, yPeak, axisLeftX + 4.5, yPeak, 'ytick-hmax');
      addRulerTick(xRange, axisBottomY - 4.5, xRange, axisBottomY + 4.5, 'xtick-s');
      texts.push(
        createMathGraphLabelText(opts.yInitLabel || 'h_max', axisLeftX - 7, yPeak, 'right', 14, axisColor, layerId, groupId, `${nowId}-lhmax`),
        createMathGraphLabelText(opts.xEndLabel || 'S', xRange, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-ls`)
      );
    } else if (opts.curveKind === 'resonance-peak') {
      // Forced Oscillation Resonance Curve `A(f)`: starts at (0, A_0), peaks at (f_0, A_max), decays toward 0
      const uRes = 0.46;
      const gammaW = 0.14;
      const baseAtZero = (gammaW * gammaW) / (uRes * uRes + gammaW * gammaW);
      for (let i = 0; i <= 96; i++) {
        const u = i / 96;
        const lorentz = (gammaW * gammaW) / ((u - uRes) * (u - uRes) + gammaW * gammaW);
        // Blend slightly at u=0 so A(0) = A_0 (~0.24 of peak) is clearly visible
        const v = Math.min(1, 0.16 * Math.exp(-3 * u) + 0.84 * lorentz);
        curvePts.push({
          x: axisLeftX + u * plotW * 0.92,
          y: axisBottomY - v * plotH * 0.84,
          pressure: 0.7,
        });
      }
      const startY = curvePts[0].y;
      const xF0 = axisLeftX + uRes * plotW * 0.92;
      const yAmax = axisBottomY - (0.16 * Math.exp(-3 * uRes) + 0.84) * plotH * 0.84;
      addDashedGuide(axisLeftX, yAmax, xF0, yAmax, 1);
      addDashedGuide(xF0, yAmax, xF0, axisBottomY, 2);
      addRulerTick(axisLeftX - 4.5, startY, axisLeftX + 4.5, startY, 'ytick-a0');
      addRulerTick(axisLeftX - 4.5, yAmax, axisLeftX + 4.5, yAmax, 'ytick-amax');
      addRulerTick(xF0, axisBottomY - 4.5, xF0, axisBottomY + 4.5, 'xtick-f0');
      texts.push(
        createMathGraphLabelText('A_0', axisLeftX - 7, startY, 'right', 14, axisColor, layerId, groupId, `${nowId}-la0`),
        createMathGraphLabelText('A_max', axisLeftX - 7, yAmax, 'right', 14, axisColor, layerId, groupId, `${nowId}-lamax`),
        createMathGraphLabelText(opts.xEndLabel || 'f_0', xF0, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-lf0`)
      );
      void baseAtZero;
    } else if (opts.curveKind === 'standing-wave-amp') {
      // Standing wave amplitude `A'(x) = |2A cos(2π x / λ)|`
      const waveW = plotW * 0.90;
      const peakH = plotH * 0.76;
      const yPeak = axisBottomY - peakH;
      addDashedGuide(axisLeftX, yPeak, axisLeftX + waveW, yPeak, 1);
      addRulerTick(axisLeftX - 4.5, yPeak, axisLeftX + 4.5, yPeak, 'ytick-2a');
      for (let i = 0; i <= 120; i++) {
        const u = i / 120;
        const v = Math.abs(Math.cos(u * Math.PI * 3)); // 1.5 wavelengths
        curvePts.push({
          x: axisLeftX + u * waveW,
          y: axisBottomY - v * peakH,
          pressure: 0.7,
        });
      }
      const xHalfL = axisLeftX + (1 / 3) * waveW;
      const xOneL = axisLeftX + (2 / 3) * waveW;
      const xThreeHalfL = axisLeftX + waveW;
      addRulerTick(xHalfL, axisBottomY - 4.5, xHalfL, axisBottomY + 4.5, 'xtick-lhalf');
      addRulerTick(xOneL, axisBottomY - 4.5, xOneL, axisBottomY + 4.5, 'xtick-l1');
      addRulerTick(xThreeHalfL, axisBottomY - 4.5, xThreeHalfL, axisBottomY + 4.5, 'xtick-l15');
      texts.push(
        createMathGraphLabelText('2A', axisLeftX - 7, yPeak, 'right', 15, axisColor, layerId, groupId, `${nowId}-l2a`),
        createMathGraphLabelText('λ/2', xHalfL, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-llhalf`),
        createMathGraphLabelText('λ', xOneL, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-ll1`),
        createMathGraphLabelText('1.5λ', xThreeHalfL, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-ll15`)
      );
    } else if (opts.curveKind === 'collision-impulse') {
      // Collision Force-Time pulse `F(t)` with area J = Δp
      const u1 = 0.20;
      const u2 = 0.76;
      const peakH = plotH * 0.78;
      const yPeak = axisBottomY - peakH;
      const xMid = axisLeftX + 0.5 * (u1 + u2) * plotW;
      for (let i = 0; i <= 80; i++) {
        const u = u1 + (u2 - u1) * (i / 80);
        const phase = ((u - u1) / (u2 - u1)) * Math.PI;
        const v = Math.pow(Math.sin(phase), 2);
        curvePts.push({
          x: axisLeftX + u * plotW,
          y: axisBottomY - v * peakH,
          pressure: 0.7,
        });
      }
      const x1 = axisLeftX + u1 * plotW;
      const x2 = axisLeftX + u2 * plotW;
      addDashedGuide(axisLeftX, yPeak, xMid, yPeak, 1);
      addDashedGuide(xMid, yPeak, xMid, axisBottomY, 2);
      addRulerTick(axisLeftX - 4.5, yPeak, axisLeftX + 4.5, yPeak, 'ytick-fmax');
      addRulerTick(x1, axisBottomY - 4.5, x1, axisBottomY + 4.5, 'xtick-t1');
      addRulerTick(x2, axisBottomY - 4.5, x2, axisBottomY + 4.5, 'xtick-t2');
      texts.push(
        createMathGraphLabelText('F_max', axisLeftX - 7, yPeak, 'right', 14, axisColor, layerId, groupId, `${nowId}-lfmax`),
        createMathGraphLabelText('t_1', x1, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-lt1`),
        createMathGraphLabelText('t_2', x2, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-lt2`),
        createMathGraphLabelText('J = Δp', xMid + 8, axisBottomY - peakH * 0.42, 'left', 14, axisColor, layerId, groupId, `${nowId}-lj`)
      );
    } else if (opts.curveKind === 'exp-growth-asymptote') {
      // Capacitor charging `Q = Q_0(1 - e^(-t/RC))` or inductor current growth `I = I_max(1 - e^(-t/τ))`
      const asymY = axisBottomY - plotH * 0.78;
      addDashedGuide(axisLeftX, asymY, axisLeftX + plotW * 0.92, asymY, 1);
      addRulerTick(axisLeftX - 4.5, asymY, axisLeftX + 4.5, asymY, 'ytick-asym');
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const v = 1 - Math.exp(-3.4 * u);
        curvePts.push({
          x: axisLeftX + u * plotW * 0.90,
          y: axisBottomY - v * (axisBottomY - asymY),
          pressure: 0.7,
        });
      }
      if (opts.yInitLabel) {
        texts.push(
          createMathGraphLabelText(opts.yInitLabel, axisLeftX - 7, asymY, 'right', 15, axisColor, layerId, groupId, `${nowId}-lyasym`)
        );
      }
    } else if (opts.curveKind === 'inv-sqrt') {
      const kConst = 0.36;
      const uMin = 0.20;
      for (let i = 0; i <= steps; i++) {
        const u = uMin + (1 - uMin) * (i / steps);
        const v = kConst / Math.sqrt(u);
        if (v > 0.96) continue;
        curvePts.push({
          x: axisLeftX + u * plotW * 0.92,
          y: axisBottomY - v * plotH,
          pressure: 0.7,
        });
      }
    } else if (opts.curveKind === 'closed-circuit-i-r') {
      // Closed circuit current vs external resistance: `I = E / (R + r)` starting at `I_βρ = E/r` at R = 0
      const v0 = 0.80;
      const startY = axisBottomY - v0 * plotH;
      addRulerTick(axisLeftX - 4.5, startY, axisLeftX + 4.5, startY, 'ytick-ibr');
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const v = v0 / (1 + 3.2 * u);
        curvePts.push({
          x: axisLeftX + u * plotW * 0.92,
          y: axisBottomY - v * plotH,
          pressure: 0.7,
        });
      }
      const xR = axisLeftX + (1 / 3.2) * plotW * 0.92;
      const yHalf = axisBottomY - 0.5 * v0 * plotH;
      addDashedGuide(axisLeftX, yHalf, xR, yHalf, 1);
      addDashedGuide(xR, yHalf, xR, axisBottomY, 2);
      addRulerTick(axisLeftX - 4.5, yHalf, axisLeftX + 4.5, yHalf, 'ytick-ihalf');
      addRulerTick(xR, axisBottomY - 4.5, xR, axisBottomY + 4.5, 'xtick-r');
      texts.push(
        createMathGraphLabelText(opts.yInitLabel || 'I_βρ', axisLeftX - 7, startY, 'right', 14, axisColor, layerId, groupId, `${nowId}-libr`),
        createMathGraphLabelText('I_βρ/2', axisLeftX - 7, yHalf, 'right', 13, axisColor, layerId, groupId, `${nowId}-lihalf`),
        createMathGraphLabelText('r', xR, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-lr`)
      );
    } else if (opts.curveKind === 'closed-circuit-v-r') {
      // Terminal voltage vs external resistance: `V_π = E * R / (R + r)` approaching E as R -> ∞
      const asymY = axisBottomY - plotH * 0.80;
      addDashedGuide(axisLeftX, asymY, axisLeftX + plotW * 0.92, asymY, 1);
      addRulerTick(axisLeftX - 4.5, asymY, axisLeftX + 4.5, asymY, 'ytick-e');
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const v = (3.5 * u) / (1 + 3.5 * u);
        curvePts.push({
          x: axisLeftX + u * plotW * 0.92,
          y: axisBottomY - v * (axisBottomY - asymY),
          pressure: 0.7,
        });
      }
      const xR = axisLeftX + (1 / 3.5) * plotW * 0.92;
      const yHalf = axisBottomY - 0.5 * (axisBottomY - asymY);
      addDashedGuide(axisLeftX, yHalf, xR, yHalf, 2);
      addDashedGuide(xR, yHalf, xR, axisBottomY, 3);
      addRulerTick(axisLeftX - 4.5, yHalf, axisLeftX + 4.5, yHalf, 'ytick-ehalf');
      addRulerTick(xR, axisBottomY - 4.5, xR, axisBottomY + 4.5, 'xtick-r');
      texts.push(
        createMathGraphLabelText(opts.yInitLabel || 'E', axisLeftX - 7, asymY, 'right', 15, axisColor, layerId, groupId, `${nowId}-le`),
        createMathGraphLabelText('E/2', axisLeftX - 7, yHalf, 'right', 13, axisColor, layerId, groupId, `${nowId}-lehalf`),
        createMathGraphLabelText('r', xR, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-lr`)
      );
    } else if (opts.curveKind === 'optical-dispersion') {
      // Optical Dispersion `n(λ) = A + B/λ^2` (Cauchy curve from violet λ_1 = 400nm to red λ_2 = 700nm)
      const u1 = 0.24;
      const u2 = 0.84;
      for (let i = 0; i <= steps; i++) {
        const u = u1 + (u2 - u1) * (i / steps);
        const norm = (u - u1) / (u2 - u1);
        const v = 0.36 + 0.44 * Math.pow(1 - norm, 1.85);
        curvePts.push({
          x: axisLeftX + u * plotW,
          y: axisBottomY - v * plotH,
          pressure: 0.7,
        });
      }
      const pStart = curvePts[0];
      const pEnd = curvePts[curvePts.length - 1];
      addDashedGuide(axisLeftX, pStart.y, pStart.x, pStart.y, 1);
      addDashedGuide(pStart.x, pStart.y, pStart.x, axisBottomY, 2);
      addDashedGuide(axisLeftX, pEnd.y, pEnd.x, pEnd.y, 3);
      addDashedGuide(pEnd.x, pEnd.y, pEnd.x, axisBottomY, 4);
      addRulerTick(axisLeftX - 4.5, pStart.y, axisLeftX + 4.5, pStart.y, 'ytick-n1');
      addRulerTick(axisLeftX - 4.5, pEnd.y, axisLeftX + 4.5, pEnd.y, 'ytick-n2');
      addRulerTick(pStart.x, axisBottomY - 4.5, pStart.x, axisBottomY + 4.5, 'xtick-l1');
      addRulerTick(pEnd.x, axisBottomY - 4.5, pEnd.x, axisBottomY + 4.5, 'xtick-l2');
      texts.push(
        createMathGraphLabelText('n_ι', axisLeftX - 7, pStart.y, 'right', 14, axisColor, layerId, groupId, `${nowId}-ln1`),
        createMathGraphLabelText('n_ε', axisLeftX - 7, pEnd.y, 'right', 14, axisColor, layerId, groupId, `${nowId}-ln2`),
        createMathGraphLabelText('λ_ι', pStart.x, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-ll1`),
        createMathGraphLabelText('λ_ε', pEnd.x, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-ll2`)
      );
    } else if (opts.curveKind === 'nuclear-binding') {
      // Nuclear Binding Energy per nucleon `E_B/A` vs mass number `A` (steep rise, peak at A=56 Fe ~8.8 MeV, gentle decline)
      const uPeak = 0.30;
      for (let i = 0; i <= 96; i++) {
        const u = 0.04 + 0.88 * (i / 96);
        const v =
          u <= uPeak
            ? 0.82 * (1 - Math.pow(1 - (u - 0.04) / (uPeak - 0.04), 2.4))
            : 0.82 - 0.16 * ((u - uPeak) / (0.92 - uPeak));
        curvePts.push({
          x: axisLeftX + u * plotW,
          y: axisBottomY - v * plotH,
          pressure: 0.7,
        });
      }
      const xFe = axisLeftX + uPeak * plotW;
      const yFe = axisBottomY - 0.82 * plotH;
      addDashedGuide(axisLeftX, yFe, xFe, yFe, 1);
      addDashedGuide(xFe, yFe, xFe, axisBottomY, 2);
      addRulerTick(axisLeftX - 4.5, yFe, axisLeftX + 4.5, yFe, 'ytick-fe');
      addRulerTick(xFe, axisBottomY - 4.5, xFe, axisBottomY + 4.5, 'xtick-fe');
      texts.push(
        createMathGraphLabelText('8.8', axisLeftX - 7, yFe, 'right', 14, axisColor, layerId, groupId, `${nowId}-lyfe`),
        createMathGraphLabelText('56', xFe, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-lxfe`)
      );
    } else if (opts.curveKind === 'blackbody-planck') {
      // Planck Blackbody spectral distribution `I(λ)` peaking at `λ_max`
      const uPeak = 0.34;
      const rawPeak = Math.pow(uPeak, -4) / (Math.exp(4 / (5 * uPeak)) - 1);
      for (let i = 1; i <= 96; i++) {
        const u = 0.08 + 0.84 * (i / 96);
        const rawVal = Math.pow(u, -4) / (Math.exp(4 / (5 * u)) - 1);
        const v = Math.min(1, rawVal / rawPeak) * 0.80;
        curvePts.push({
          x: axisLeftX + u * plotW,
          y: axisBottomY - v * plotH,
          pressure: 0.7,
        });
      }
      const xLmax = axisLeftX + uPeak * plotW;
      const yImax = axisBottomY - 0.80 * plotH;
      addDashedGuide(axisLeftX, yImax, xLmax, yImax, 1);
      addDashedGuide(xLmax, yImax, xLmax, axisBottomY, 2);
      addRulerTick(axisLeftX - 4.5, yImax, axisLeftX + 4.5, yImax, 'ytick-imax');
      addRulerTick(xLmax, axisBottomY - 4.5, xLmax, axisBottomY + 4.5, 'xtick-lmax');
      texts.push(
        createMathGraphLabelText('I_max', axisLeftX - 7, yImax, 'right', 14, axisColor, layerId, groupId, `${nowId}-limax`),
        createMathGraphLabelText('λ_max', xLmax, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-llmax`)
      );
    } else if (opts.curveKind === 'doppler-approach') {
      // Doppler effect when source approaches observer: `f_A = (u / (u - u_S)) f_S`
      const asymX = axisLeftX + plotW * 0.80;
      addDashedGuide(asymX, axisTopY + 10, asymX, axisBottomY, 1);
      addRulerTick(asymX, axisBottomY - 4.5, asymX, axisBottomY + 4.5, 'xtick-u');
      const v0 = 0.28;
      const startY = axisBottomY - v0 * plotH;
      addRulerTick(axisLeftX - 4.5, startY, axisLeftX + 4.5, startY, 'ytick-fs');
      for (let i = 0; i <= steps; i++) {
        const u = (i / steps) * 0.68; // u_S / u up to 0.68 of speed of sound
        const v = v0 / (1 - u / 0.80);
        if (v > 0.94) break;
        curvePts.push({
          x: axisLeftX + u * plotW,
          y: axisBottomY - v * plotH,
          pressure: 0.7,
        });
      }
      texts.push(
        createMathGraphLabelText(opts.yInitLabel || 'f_S', axisLeftX - 7, startY, 'right', 14, axisColor, layerId, groupId, `${nowId}-lfs`),
        createMathGraphLabelText(opts.xEndLabel || 'u', asymX, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-lu`)
      );
    } else if (opts.curveKind === 'rlc-impedance') {
      // RLC Total Impedance `Z(ω) = √(R² + (Lω - 1/(Cω))²)` with minimum `Z_min = R` at resonance `ω_0`
      const uRes = 0.44;
      const rMin = 0.30;
      for (let i = 0; i <= 96; i++) {
        const u = 0.14 + 0.80 * (i / 96);
        const xReact = 0.42 * (u / uRes - uRes / u);
        const v = Math.min(0.92, Math.sqrt(rMin * rMin + xReact * xReact));
        curvePts.push({
          x: axisLeftX + u * plotW,
          y: axisBottomY - v * plotH,
          pressure: 0.7,
        });
      }
      const xW0 = axisLeftX + uRes * plotW;
      const yR = axisBottomY - rMin * plotH;
      addDashedGuide(axisLeftX, yR, xW0, yR, 1);
      addDashedGuide(xW0, yR, xW0, axisBottomY, 2);
      addRulerTick(axisLeftX - 4.5, yR, axisLeftX + 4.5, yR, 'ytick-r');
      addRulerTick(xW0, axisBottomY - 4.5, xW0, axisBottomY + 4.5, 'xtick-w0');
      texts.push(
        createMathGraphLabelText('R', axisLeftX - 7, yR, 'right', 15, axisColor, layerId, groupId, `${nowId}-lr`),
        createMathGraphLabelText(opts.xEndLabel || 'ω_0', xW0, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-lw0`)
      );
    } else if (opts.curveKind === 'sqrt') {
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        curvePts.push({
          x: axisLeftX + u * plotW * 0.90,
          y: axisBottomY - Math.sqrt(u) * plotH * 0.84,
          pressure: 0.7,
        });
      }
    }

    strokes.push({
      id: `st-${nowId}-crv-phys`,
      tool: 'pen',
      color: curveColor,
      width: 2.8,
      opacity: 1,
      points: curvePts,
      layerId,
      groupId,
      isShape: curvePts.length === 2,
      shapeType: curvePts.length === 2 ? 'line' : undefined,
    });

    return { strokes, texts, groupId, kindLabel: opts.kindLabel };
  };

  // CASE 7: Ideal Gas Law (`PV = nRT`) with Two State Variables at a Time (`P - V`, `P - T`, `V - T`)
  // 7A. Isothermal (Boyle-Mariotte, T = σταθ.): `PV = nRT`, `P = nRT/V`, `V = nRT/P`, `PV = σταθ`, `PV = c`, `P - V`
  const isGasIsothermalPV =
    /^(?:P\*?V=n\*?R\*?T|p\*?V=n\*?R\*?T|P\*?V=N\*?k\*?T|P=n\*?R\*?T\/V|V=n\*?R\*?T\/P|P\*?V=(?:σταθ\.?|const|c|[0-9.]+)|P=(?:σταθ\.?|c)\/V|P-V)$/i.test(
      compact
    );
  if (isGasIsothermalPV) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'P',
      xAxisLabel: 'V',
      curveKind: 'hyperbola',
      isGasPV: true,
      topRightNote: 'T = σταθ.',
      kindLabel: 'Ισόθερμη Μεταβολή P(V) (PV = nRT)',
    });
  }

  // 7B. Isochoric (Charles, V = σταθ.): `P = (nR/V)*T`, `P/T = nR/V`, `P/T = σταθ`, `P = c*T`, `P(T) = ...`, `P - T`
  const isGasIsochoricPT =
    /^(?:P(?:\(T\))?=(?:\(?n\*?R\/V\)?\*?T|n\*?R\*?T\/V)|P\/T=(?:n\*?R\/V|σταθ\.?|const|c)|P-T)$/i.test(
      compact
    );
  if (isGasIsochoricPT) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'P',
      xAxisLabel: 'T',
      curveKind: 'line-origin',
      gasLineSubLabels: { x1: 'T_1', y1: 'P_1' },
      topRightNote: 'V = σταθ.',
      kindLabel: 'Ισόχωρη Μεταβολή P(T) (PV = nRT)',
    });
  }

  // 7C. Isobaric (Gay-Lussac, P = σταθ.): `V = (nR/P)*T`, `V/T = nR/P`, `V/T = σταθ`, `V(T) = ...`, `V - T`
  const isGasIsobaricVT =
    /^(?:V(?:\(T\))?=(?:\(?n\*?R\/P\)?\*?T|n\*?R\*?T\/P)|V\/T=(?:n\*?R\/P|σταθ\.?|const|c)|V-T)$/i.test(
      compact
    );
  if (isGasIsobaricVT) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'V',
      xAxisLabel: 'T',
      curveKind: 'line-origin',
      gasLineSubLabels: { x1: 'T_1', y1: 'V_1' },
      topRightNote: 'P = σταθ.',
      kindLabel: 'Ισοβαρής Μεταβολή V(T) (PV = nRT)',
    });
  }

  // 7D. Adiabatic (`PV^γ = σταθ`, `TV^(γ-1) = σταθ`), Isobaric P-V (`P = P_0` on P-V), Isochoric P-V (`V = V_0` on P-V),
  // Kinetic Theory of Gases (`u_εν = √(3RT/M_r)`, `K = 3/2 k T`, `U = n C_V T`), Carnot Efficiency (`n_c = 1 - T_2/T_1`)
  if (/^P\*?V\^[γg]=(?:σταθ\.?|const|c|[0-9.]+)$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'P',
      xAxisLabel: 'V',
      curveKind: 'adiabatic-pv',
      isGasPV: true,
      topRightNote: 'Q = 0 (Αδιαβατική)',
      kindLabel: 'Αδιαβατική Μεταβολή P(V) (PV^γ = σταθ.)',
    });
  }
  if (/^T\*?V\^\(?[γg]-1\)?=(?:σταθ\.?|const|c|[0-9.]+)$|^T-V\(αδιαβατικ[ηή]\)$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'T',
      xAxisLabel: 'V',
      curveKind: 'adiabatic-pv',
      topRightNote: 'T·V^(γ-1) = σταθ.',
      kindLabel: 'Αδιαβατική Μεταβολή T(V) (T·V^(γ-1) = σταθ.)',
    });
  }
  if (/^P(?:\(V\))?=(?:P_?[01]|σταθ\.?|const)$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'P',
      xAxisLabel: 'V',
      curveKind: 'isobaric-pv',
      yInitLabel: 'P_0',
      topRightNote: 'P = σταθ.',
      kindLabel: 'Ισοβαρής Μεταβολή P(V)',
    });
  }
  if (/^V=(?:V_?[01]|σταθ\.?|const)$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'P',
      xAxisLabel: 'V',
      curveKind: 'isochoric-pv',
      xEndLabel: 'V_0',
      topRightNote: 'V = σταθ.',
      kindLabel: 'Ισόχωρη Μεταβολή P(V)',
    });
  }
  if (
    /^[uvυ]_?(?:εν|rms)=(?:SQRT|sqrt|√)\(3\*?(?:R\*?T\/M_?r?|k\*?T\/[mμ])\)$/i.test(compact) ||
    /^[uvυ]_?(?:εν|rms)-T$/i.test(compact)
  ) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'u_εν',
      xAxisLabel: 'T',
      curveKind: 'sqrt',
      kindLabel: 'Ενεργός Ταχύτητα Μορίων Αερίου u_εν(T) = √(3RT/M_r)',
    });
  }
  if (
    /^K(?:_?[μm])?=\(?3\/2\)?\*?k\*?T$|^K=1\.5\*?k\*?T$|^K-T$/i.test(compact) ||
    /^(?:U|ΔU)=(?:\(?[356f]\/2\)?\*?n\*?R\*?(?:Δ?T)|n\*?C_?V\*?(?:Δ?T))$|^U-T$/i.test(compact)
  ) {
    const isInternal = /^U|^ΔU/i.test(compact);
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: isInternal ? 'U' : 'K',
      xAxisLabel: 'T',
      curveKind: 'line-origin',
      kindLabel: isInternal
        ? 'Εσωτερική Ενέργεια Ιδανικού Αερίου U(T) = n·C_V·T'
        : 'Μέση Κινητική Ενέργεια Μορίου K(T) = (3/2)·k·T',
    });
  }
  if (
    /^(?:n_?c|e_?c|η_?c)=1-T_?[c2ψ]\/T_?[h1θ]$/i.test(compact) ||
    /^(?:n_?c|e_?c|η_?c)-T_?[c2ψ]$/i.test(compact)
  ) {
    const ySym = /^e/i.test(compact) ? 'e_c' : 'n_c';
    const xSym = /T_?c/i.test(compact) ? 'T_c' : 'T_2';
    const endSym = /T_?c/i.test(compact) ? 'T_h' : 'T_1';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: ySym,
      xAxisLabel: xSym,
      curveKind: 'line-offset-down',
      yInitLabel: '1',
      xEndLabel: endSym,
      kindLabel: `Συντελεστής Απόδοσης Μηχανής Carnot ${ySym}(${xSym}) = 1 - ${xSym}/${endSym}`,
    });
  }

  // CASE 8: Built-in Gymnasium & Lyceum Physics Equations Library (Checked First Before Generic Math Plotter)
  // 8A. Kinematics (ΕΟΚ, ΕΟΜΚ, Ελεύθερη Πτώση, Κατακόρυφη/Οριζόντια/Πλάγια Βολή, Κυκλική Κίνηση):
  // - `x = u*t`, `s = u*t`, `x = v*t` (ΕΟΚ)
  if (/^([xsχ])(?:\(t\))?=[uvυ]\*?t$/i.test(compact)) {
    const ySym = /^s/i.test(compact) ? 's' : 'x';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: ySym,
      xAxisLabel: 't',
      curveKind: 'line-origin',
      kindLabel: `Ευθύγραμμη Ομαλή Κίνηση ${ySym}(t)`,
    });
  }
  // - `x = x_0 + u*t`, `x = x_0 + v*t`
  if (/^[xχ](?:\(t\))?=[xχ]_?0\+[uvυ]\*?t$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'x',
      xAxisLabel: 't',
      curveKind: 'line-offset-up',
      yInitLabel: 'x_0',
      kindLabel: 'Ευθύγραμμη Ομαλή Κίνηση x(t)',
    });
  }
  // - `u = σταθ`, `u_x = u_0`, `a = σταθ`, `ω = σταθ`
  if (/^([uvυaαω]|u_?x)(?:\(t\))?=(?:σταθ\.?|const|[uvυaαω]_?0)$/i.test(compact)) {
    const isOmega = /^ω/i.test(compact);
    const isUx = /^u_?x/i.test(compact);
    const isVel = /^[uvυ]/i.test(compact);
    const ySym = isOmega ? 'ω' : isUx ? 'u_x' : isVel ? 'u' : 'a';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: ySym,
      xAxisLabel: 't',
      curveKind: 'horizontal',
      yInitLabel: isUx ? 'u_0' : ySym,
      kindLabel: `Διάγραμμα ${ySym}(t)`,
    });
  }
  // - `u = a*t`, `u = g*t`, `u_y = g*t`
  if (/^(?:[uvυ]|u_?y)(?:\(t\))?=[aαg]\*?t$/i.test(compact)) {
    const ySym = /^u_?y/i.test(compact) ? 'u_y' : 'u';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: ySym,
      xAxisLabel: 't',
      curveKind: 'line-origin',
      kindLabel: `ΕΟΜΚ Ταχύτητα ${ySym}(t)`,
    });
  }
  // - `u = u_0 + a*t`, `u = u_0 + g*t`
  if (/^[uvυ](?:\(t\))?=[uvυ]_?0\+[aαg0-9.]*\*?t$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'u',
      xAxisLabel: 't',
      curveKind: 'line-offset-up',
      yInitLabel: 'u_0',
      kindLabel: 'ΕΟΜΚ Επιταχυνόμενη u(t) = u_0 + a·t',
    });
  }
  // - `u = u_0 - a*t`, `u = u_0 - g*t`
  if (/^[uvυ](?:\(t\))?=[uvυ]_?0-[aαg0-9.]*\*?t$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'u',
      xAxisLabel: 't',
      curveKind: 'line-offset-down',
      yInitLabel: 'u_0',
      xEndLabel: 't_ολ',
      kindLabel: 'ΕΟΜΚ Επιβραδυνόμενη u(t) = u_0 - a·t',
    });
  }
  // - `x = 1/2 a t^2`, `s = 1/2 a t^2`, `s = 1/2 g t^2`, `h = 1/2 g t^2`, `y = 1/2 g t^2`
  if (
    /^([xχshy])(?:\(t\))?=(?:(?:\(?1\/2\)?|0\.5)\*?[aαg]\*?t\^2|[aαg]\*?t\^2\/2)$/i.test(compact)
  ) {
    const rawL = compact[0];
    const ySym = /^[sS]$/.test(rawL) ? 's' : /^[hH]$/.test(rawL) ? 'h' : /^[yY]$/.test(rawL) ? 'y' : 'x';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: ySym,
      xAxisLabel: 't',
      curveKind: 'parabola-up',
      kindLabel: `ΕΟΜΚ Μετατόπιση ${ySym}(t)`,
    });
  }
  // - Free fall from height H: `y = H - 1/2 g t^2`, `h = H - 1/2 g t^2`, `y = y_0 - 1/2 g t^2`, `x = x_0 - 1/2 a t^2`
  if (
    /^([yhxχ])(?:\(t\))?=(?:H|h_?0|y_?0|x_?0)-(?:(?:\(?1\/2\)?|0\.5)\*?[aαg0-9.]*\*?t\^2|[aαg0-9.]*\*?t\^2\/2)$/i.test(
      compact
    )
  ) {
    const rawL = compact[0];
    const ySym = /^[hH]$/.test(rawL) ? 'h' : /^[xχX]$/.test(rawL) ? 'x' : 'y';
    const initSym = /H/i.test(compact) ? 'H' : `${ySym}_0`;
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: ySym,
      xAxisLabel: 't',
      curveKind: 'parabola-offset-down',
      yInitLabel: initSym,
      xEndLabel: 't_εδ',
      kindLabel: `Ελεύθερη Πτώση από Ύψος ${ySym}(t) = ${initSym} - ½g·t²`,
    });
  }
  // - ΕΟΜΚ from initial position x_0: `x = x_0 + 1/2 a t^2`, `x = x_0 + u_0 t + 1/2 a t^2`
  if (
    /^[xχy](?:\(t\))?=(?:[xχy]_?0)\+(?:[uvυ]_?0\*?t\+)?(?:(?:\(?1\/2\)?|0\.5)\*?[aαg0-9.]*\*?t\^2|[aαg0-9.]*\*?t\^2\/2)$/i.test(
      compact
    )
  ) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'x',
      xAxisLabel: 't',
      curveKind: 'parabola-offset-up',
      yInitLabel: 'x_0',
      kindLabel: 'ΕΟΜΚ με Αρχική Θέση x(t)',
    });
  }
  // - `x = u_0 t + 1/2 a t^2`, `s = u_0 t + 1/2 a t^2`
  if (
    /^([xχs])(?:\(t\))?=[uvυ]_?0\*?t\+(?:(?:\(?1\/2\)?|0\.5)\*?[aαg0-9.]*\*?t\^2|[aαg0-9.]*\*?t\^2\/2)$/i.test(
      compact
    )
  ) {
    const ySym = /^s/i.test(compact) ? 's' : 'x';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: ySym,
      xAxisLabel: 't',
      curveKind: 'parabola-u0-up',
      kindLabel: `ΕΟΜΚ Επιταχυνόμενη ${ySym}(t) = u_0·t + ½a·t²`,
    });
  }
  // - `x = u_0 t - 1/2 a t^2`, `s = u_0 t - 1/2 a t^2`, `y = u_0 t - 1/2 g t^2` (Κατακόρυφη βολή προς τα πάνω)
  if (
    /^([xχsyh])(?:\(t\))?=[uvυ]_?0\*?t-(?:(?:\(?1\/2\)?|0\.5)\*?[aαg0-9.]*\*?t\^2|[aαg0-9.]*\*?t\^2\/2)$/i.test(
      compact
    )
  ) {
    const rawL = compact[0];
    const ySym = /^[sS]$/.test(rawL) ? 's' : /^[yY]$/.test(rawL) ? 'y' : /^[hH]$/.test(rawL) ? 'h' : 'x';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: ySym,
      xAxisLabel: 't',
      curveKind: 'parabola-u0-down',
      kindLabel: `Επιβραδυνόμενη / Κατακόρυφη Βολή ${ySym}(t) = u_0·t - ½g·t²`,
    });
  }
  // - `u = sqrt(2 a x)`, `u = sqrt(2 g h)`, `u^2 = 2 a x`, `u^2 = 2 g h`
  if (
    /^[uvυ](?:\([xχsh]\))?=(?:SQRT|sqrt|√)\(2\*?[aαg]\*?([xχsh])\)$/i.test(compact) ||
    /^[uvυ]\^2=2\*?[aαg]\*?([xχsh])$/i.test(compact)
  ) {
    const xSym = /h\)?$/i.test(compact) ? 'h' : /s\)?$/i.test(compact) ? 's' : 'x';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'u',
      xAxisLabel: xSym,
      curveKind: 'sqrt',
      kindLabel: `Διάγραμμα Ταχύτητας - Θέσης u(${xSym})`,
    });
  }
  // - Horizontal Projectile Trajectory (`y = (g / (2 u_0^2)) x^2` or `y = H - (g / (2 u_0^2)) x^2`)
  if (
    /^y(?:\(x\))?=\(?g\/\(2\*?[uvυ]_?0\^2\)\)?\*?[xχ]\^2$/i.test(compact) ||
    /^y(?:\(x\))?=g\*?[xχ]\^2\/\(2\*?[uvυ]_?0\^2\)$/i.test(compact)
  ) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'y',
      xAxisLabel: 'x',
      curveKind: 'parabola-up',
      kindLabel: 'Εξίσωση Τροχιάς Οριζόντιας Βολής y(x)',
    });
  }
  if (
    /^y(?:\(x\))?=(?:H|h|y_?0)-(?:\(?g\/\(2\*?[uvυ]_?0\^2\)\)?\*?[xχ]\^2|g\*?[xχ]\^2\/\(2\*?[uvυ]_?0\^2\))$/i.test(
      compact
    )
  ) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'y',
      xAxisLabel: 'x',
      curveKind: 'parabola-offset-down',
      yInitLabel: 'H',
      xEndLabel: 'S',
      kindLabel: 'Τροχιά Οριζόντιας Βολής από Ύψος y(x)',
    });
  }
  // - Oblique Projectile Trajectory (`y = x*εφ(θ) - (g/(2*u_0^2*συν^2(θ)))*x^2`, `y = x*tan(θ) - c*x^2`)
  if (
    /^y(?:\(x\))?=[xχ]\*?(?:εφ|tan|tg)\(?[θφaα]\)?-[^=]*?[xχ]\^2$/i.test(compact) ||
    /^y(?:\(x\))?=(?:εφ|tan|tg)\(?[θφaα]\)?\*?[xχ]-[^=]*?[xχ]\^2$/i.test(compact)
  ) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'y',
      xAxisLabel: 'x',
      curveKind: 'projectile-arch',
      yInitLabel: 'h_max',
      xEndLabel: 'S',
      kindLabel: 'Εξίσωση Τροχιάς Πλάγιας Βολής y(x)',
    });
  }
  // - Circular Motion (Ομαλή & Μεταβαλλόμενη Κυκλική Κίνηση):
  //   `θ = ω*t`, `ω = α_γ*t`, `ω = ω_0 + α_γ*t`, `ω = ω_0 - α_γ*t`, `θ = 1/2 α_γ t^2`, `θ = ω_0 t + 1/2 α_γ t^2`
  if (/^θ(?:\(t\))?=ω\*?t$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'θ',
      xAxisLabel: 't',
      curveKind: 'line-origin',
      kindLabel: 'Ομαλή Κυκλική Κίνηση θ(t) = ω·t',
    });
  }
  if (/^ω(?:\(t\))?=(?:[aα]_?[γg]|[aα])\*?t$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'ω',
      xAxisLabel: 't',
      curveKind: 'line-origin',
      kindLabel: 'Κυκλική Κίνηση ω(t) = α_γ·t',
    });
  }
  if (/^ω(?:\(t\))?=ω_?0\+(?:[aα]_?[γg]|[aα])\*?t$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'ω',
      xAxisLabel: 't',
      curveKind: 'line-offset-up',
      yInitLabel: 'ω_0',
      kindLabel: 'Επιταχυνόμενη Κυκλική Κίνηση ω(t) = ω_0 + α_γ·t',
    });
  }
  if (/^ω(?:\(t\))?=ω_?0-(?:[aα]_?[γg]|[aα])\*?t$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'ω',
      xAxisLabel: 't',
      curveKind: 'line-offset-down',
      yInitLabel: 'ω_0',
      xEndLabel: 't_ολ',
      kindLabel: 'Επιβραδυνόμενη Κυκλική Κίνηση ω(t) = ω_0 - α_γ·t',
    });
  }
  if (/^θ(?:\(t\))?=(?:(?:\(?1\/2\)?|0\.5)\*?(?:[aα]_?[γg]|[aα])\*?t\^2|(?:[aα]_?[γg]|[aα])\*?t\^2\/2)$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'θ',
      xAxisLabel: 't',
      curveKind: 'parabola-up',
      kindLabel: 'Γωνιακή Μετατόπιση θ(t) = ½α_γ·t²',
    });
  }
  if (/^θ(?:\(t\))?=ω_?0\*?t\+(?:(?:\(?1\/2\)?|0\.5)\*?(?:[aα]_?[γg]|[aα])\*?t\^2|(?:[aα]_?[γg]|[aα])\*?t\^2\/2)$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'θ',
      xAxisLabel: 't',
      curveKind: 'parabola-u0-up',
      kindLabel: 'Γωνιακή Μετατόπιση θ(t) = ω_0·t + ½α_γ·t²',
    });
  }
  // - `u = ω*R`, `u = ω*r`, `ω = 2π*f`, `ω = 2π/T`, `a_κ = u^2/R`, `F_κ = m*u^2/R`, `a_κ = ω^2*R`, `F_κ = m*ω^2*R`
  if (/^[uvυ]=ω\*?([Rr])$/i.test(compact)) {
    const xSym = /R$/.test(compact) ? 'R' : 'r';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'u',
      xAxisLabel: xSym,
      curveKind: 'line-origin',
      kindLabel: `Γραμμική Ταχύτητα u(${xSym}) = ω·${xSym}`,
    });
  }
  if (/^ω=2\*?π\*?f$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'ω',
      xAxisLabel: 'f',
      curveKind: 'line-origin',
      kindLabel: 'Γωνιακή Ταχύτητα ω(f) = 2π·f',
    });
  }
  if (/^ω=2\*?π\/T$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'ω',
      xAxisLabel: 'T',
      curveKind: 'hyperbola',
      kindLabel: 'Γωνιακή Ταχύτητα ω(T) = 2π/T',
    });
  }
  if (/^(?:[aα]_?[κk]|F_?[κk])=(?:[mμ]\*?)?[uvυ]\^2\/[Rr]$/i.test(compact)) {
    const isForce = /^F/i.test(compact);
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: isForce ? 'F_κ' : 'a_κ',
      xAxisLabel: 'u',
      curveKind: 'parabola-up',
      kindLabel: isForce ? 'Κεντρομόλος Δύναμη F_κ(u)' : 'Κεντρομόλος Επιτάχυνση a_κ(u)',
    });
  }
  if (/^(?:[aα]_?[κk]|F_?[κk])-[Rr]$/i.test(compact)) {
    const isForce = /^F/i.test(compact);
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: isForce ? 'F_κ' : 'a_κ',
      xAxisLabel: 'R',
      curveKind: 'hyperbola',
      kindLabel: isForce ? 'Κεντρομόλος Δύναμη F_κ(R)' : 'Κεντρομόλος Επιτάχυνση a_κ(R)',
    });
  }
  if (/^(?:[aα]_?[κk]|F_?[κk])=(?:[mμ]\*?)?ω\^2\*?([Rr])$/i.test(compact)) {
    const isForce = /^F/i.test(compact);
    const xSym = /R$/.test(compact) ? 'R' : 'r';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: isForce ? 'F_κ' : 'a_κ',
      xAxisLabel: xSym,
      curveKind: 'line-origin',
      kindLabel: isForce ? `Κεντρομόλος Δύναμη F_κ(${xSym})` : `Κεντρομόλος Επιτάχυνση a_κ(${xSym})`,
    });
  }

  // 8B. Dynamics, Hooke's Law, Momentum, Collisions, Forced Oscillation Resonance, Work, Power, Friction:
  // - Forced Oscillation Resonance Curve (`A - f`, `A - f_δ`, `A(f)`, `A - ω`, `συντονισμός`):
  if (/^(?:A-f|A-f_?[δd]|A\(f\)|A-ω|A\(ω\)|συντονισμ[οό]ς)$/i.test(compact)) {
    const xSym = /ω/i.test(compact) ? 'ω' : 'f';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'A',
      xAxisLabel: xSym,
      curveKind: 'resonance-peak',
      xEndLabel: xSym === 'ω' ? 'ω_0' : 'f_0',
      kindLabel: `Καμπύλη Συντονισμού Εξαναγκασμένης Ταλάντωσης A(${xSym})`,
    });
  }
  // - Oscillation Period of Spring / Pendulum (`T = 2π sqrt(m/D)`, `T = 2π sqrt(m/k)`, `T = 2π sqrt(l/g)`):
  if (/^T=2\*?π\*?(?:SQRT|sqrt|√)\(([mμlL])\/[Dkκg]\)$/i.test(compact)) {
    const isPendulum = /l\/g/i.test(compact);
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'T',
      xAxisLabel: isPendulum ? 'l' : 'm',
      curveKind: 'sqrt',
      kindLabel: isPendulum ? 'Περίοδος Εκκρεμούς T(l) = 2π√(l/g)' : 'Περίοδος Ελατηρίου T(m) = 2π√(m/D)',
    });
  }
  // - Kinetic Energy vs Momentum (`K = p^2 / (2m)`, `p = sqrt(2mK)`) & Collision Impulse (`J = F*Δt`, `Δp = F*Δt`):
  if (/^K=p\^2\/\(2\*?[mμ]\)$|^K=p\^2\/2\*?[mμ]$|^K-p$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'K',
      xAxisLabel: 'p',
      curveKind: 'parabola-up',
      kindLabel: 'Κινητική Ενέργεια - Ορμή K(p) = p²/(2m)',
    });
  }
  if (/^p=(?:SQRT|sqrt|√)\(2\*?[mμ]\*?K\)$|^p-K$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'p',
      xAxisLabel: 'K',
      curveKind: 'sqrt',
      kindLabel: 'Ορμή - Κινητική Ενέργεια p(K) = √(2mK)',
    });
  }
  if (/^(?:J|Dp|Δp)=F\*?[DΔ]?t$|^F-t\(κρο[υύ]ση\)$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'F',
      xAxisLabel: 't',
      curveKind: 'collision-impulse',
      kindLabel: 'Διάγραμμα Δύναμης - Χρόνου Κρούσης F(t)',
    });
  }
  // - Hooke's Law (magnitude): `F = k*x`, `F = D*x`, `F_ελ = k*x`, `F_ελ = D*x`
  if (/^(?:F|F_?ελ)(?:\([xχl]\))?=[kκD]\*?([xχl])$/i.test(compact)) {
    const xSym = /l$/i.test(compact) ? 'Δl' : 'x';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'F',
      xAxisLabel: xSym,
      curveKind: 'line-origin',
      kindLabel: `Νόμος του Hooke F(${xSym})`,
    });
  }
  // - Newton's 2nd Law: `F = m*a`, `ΣF = m*a`, `a = F/m`, `a = ΣF/m`
  if (/^(?:ΣF|F)=[mμ]\*?[aα]$/i.test(compact)) {
    const ySym = /^ΣF/i.test(compact) ? 'ΣF' : 'F';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: ySym,
      xAxisLabel: 'a',
      curveKind: 'line-origin',
      kindLabel: `2ος Νόμος Νεύτωνα ${ySym}(a)`,
    });
  }
  if (/^[aα]=(?:ΣF|F)\/[mμ]$/i.test(compact)) {
    const xSym = /ΣF/i.test(compact) ? 'ΣF' : 'F';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'a',
      xAxisLabel: xSym,
      curveKind: 'line-origin',
      kindLabel: `2ος Νόμος Νεύτωνα a(${xSym})`,
    });
  }
  // - Momentum `p = m*u`, Work `W = F*x` / `W = F*s`, Power `P = F*u`, Friction `T = μ*N`
  if (/^p(?:\([uvυ]\))?=[mμ]\*?[uvυ]$|^p-[uvυ]$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'p',
      xAxisLabel: 'u',
      curveKind: 'line-origin',
      kindLabel: 'Ορμή p(u) = m·u',
    });
  }
  if (/^W=F\*?([xχs])$/i.test(compact)) {
    const xSym = /s$/i.test(compact) ? 's' : 'x';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'W',
      xAxisLabel: xSym,
      curveKind: 'line-origin',
      kindLabel: `Έργο Δύναμης W(${xSym})`,
    });
  }
  if (/^P=F\*?[uvυ]$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'P',
      xAxisLabel: 'u',
      curveKind: 'line-origin',
      kindLabel: 'Ισχύς P(u) = F·u',
    });
  }
  if (/^(?:T|T_?ολ)=[mμ]\*?N$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'T',
      xAxisLabel: 'N',
      curveKind: 'line-origin',
      kindLabel: 'Τριβή Ολίσθησης T(N) = μ·N',
    });
  }

  // 8C. Waves (Τρέχοντα & Στάσιμα Κύματα, Doppler):
  // - Standing wave amplitude `A' = |2A συν(2π x / λ)|`, `A' = 2A |συν(kx)|`, `A' - x`, `A_στ - x`:
  if (
    /^(?:A'|A_?στ)(?:\(x\))?=(?:ABS\(|2\*?A\*?(?:ABS\()?)?(?:2\*?A\*?)?(?:συνημ|συν|cos|ημιτ|ημ|sin)\([^)]*[xχ][^)]*\)\)?$/i.test(
      compact
    ) ||
    /^(?:A'|A_?στ)-[xχ]$/i.test(compact)
  ) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: "A'",
      xAxisLabel: 'x',
      curveKind: 'standing-wave-amp',
      kindLabel: "Πλάτος Στάσιμου Κύματος A'(x) = |2A·συν(2πx/λ)|",
    });
  }
  // - Traveling wave snapshot `y = A ημ(2π(t/T - x/λ))`, `y = A ημ(2π x / λ)`, `y = A ημ(kx)`:
  if (
    /^y(?:\(x\))?=(-?)A\*?(ημιτ|ημ|sin|συνημ|συν|cos)\((?:2\*?π\*?\(t\/T-[xχ]\/λ\)|2\*?π\*?[xχ]\/λ|k\*?[xχ]|ω\*?t-k\*?[xχ])\)$/i.test(
      compact
    )
  ) {
    const axisLeftX = centerX - halfW * 0.72;
    const axisRightX = centerX + halfW * 0.92;
    const ampPx = halfH * 0.62;
    const waveW = axisRightX - axisLeftX - 18;
    const isNeg = compact.includes('=-A');
    const isCos = /συν|cos/i.test(compact);
    strokes.push(
      {
        id: `st-${nowId}-axy`,
        tool: 'pen',
        color: axisColor,
        width: 2.5,
        opacity: 1,
        arrowEnd: true,
        points: [
          { x: axisLeftX, y: centerY + halfH * 0.9, pressure: 0.7 },
          { x: axisLeftX, y: centerY - halfH * 0.9, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-axis-y',
      },
      {
        id: `st-${nowId}-axx`,
        tool: 'pen',
        color: axisColor,
        width: 2.5,
        opacity: 1,
        arrowEnd: true,
        points: [
          { x: axisLeftX, y: centerY, pressure: 0.7 },
          { x: axisRightX, y: centerY, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-axis-x',
      }
    );
    addDashedGuide(axisLeftX, centerY - ampPx, axisRightX - 14, centerY - ampPx, 1);
    addDashedGuide(axisLeftX, centerY + ampPx, axisRightX - 14, centerY + ampPx, 2);
    addRulerTick(axisLeftX - 4.5, centerY - ampPx, axisLeftX + 4.5, centerY - ampPx, 'ytick-p');
    addRulerTick(axisLeftX - 4.5, centerY + ampPx, axisLeftX + 4.5, centerY + ampPx, 'ytick-n');
    const wavePts: { x: number; y: number; pressure: number }[] = [];
    for (let i = 0; i <= 96; i++) {
      const u = i / 96;
      const theta = u * Math.PI * 3;
      const val = (isNeg ? -1 : 1) * (isCos ? Math.cos(theta) : Math.sin(theta));
      wavePts.push({ x: axisLeftX + u * waveW, y: centerY - val * ampPx, pressure: 0.7 });
    }
    strokes.push({
      id: `st-${nowId}-crv-xwave`,
      tool: 'pen',
      color: curveColor,
      width: 2.8,
      opacity: 1,
      points: wavePts,
      layerId,
      groupId,
      isShape: false,
    });
    const xHalfL = axisLeftX + (1 / 3) * waveW;
    const xOneL = axisLeftX + (2 / 3) * waveW;
    const xThreeHalfL = axisLeftX + waveW;
    addRulerTick(xHalfL, centerY - 4.5, xHalfL, centerY + 4.5, 'xtick-lh');
    addRulerTick(xOneL, centerY - 4.5, xOneL, centerY + 4.5, 'xtick-l1');
    addRulerTick(xThreeHalfL, centerY - 4.5, xThreeHalfL, centerY + 4.5, 'xtick-l15');
    texts.push(
      createMathGraphLabelText('y', axisLeftX + 8, centerY - halfH * 0.9 + 6, 'left', 18, axisColor, layerId, groupId, `${nowId}-ly`),
      createMathGraphLabelText('x', axisRightX + 7, centerY + 2, 'left', 18, axisColor, layerId, groupId, `${nowId}-lx`),
      createMathGraphLabelText('+A', axisLeftX - 7, centerY - ampPx, 'right', 15, axisColor, layerId, groupId, `${nowId}-lp`),
      createMathGraphLabelText('-A', axisLeftX - 7, centerY + ampPx, 'right', 15, axisColor, layerId, groupId, `${nowId}-ln`),
      createMathGraphLabelText('λ/2', xHalfL - 6, centerY + 15, 'center', 14, axisColor, layerId, groupId, `${nowId}-llh`),
      createMathGraphLabelText('λ', xOneL + 5, centerY + 15, 'center', 14, axisColor, layerId, groupId, `${nowId}-ll1`),
      createMathGraphLabelText('1.5λ', xThreeHalfL - 6, centerY + 15, 'center', 14, axisColor, layerId, groupId, `${nowId}-ll15`)
    );
    return { strokes, texts, groupId, kindLabel: 'Στιγμιότυπο Αρμονικού Κύματος y(x)' };
  }
  // - Doppler Effect (`f_A = (u / (u - u_S)) f_S`, `f_A = (u / (u + u_S)) f_S`, `f_A = ((u ± u_A)/u) f_S` or `f_A - u_S`):
  if (/^f_?A=\(?[uvυ]\/\([uvυ]-[uvυ]_?S\)\)?\*?f_?S$|^f_?A-[uvυ]_?S$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'f_A',
      xAxisLabel: 'u_S',
      curveKind: 'doppler-approach',
      yInitLabel: 'f_S',
      xEndLabel: 'u',
      kindLabel: 'Φαινόμενο Doppler f_A(u_S) (Πλησιάζει η Πηγή)',
    });
  }
  if (/^f_?A=\(?[uvυ]\/\([uvυ]\+[uvυ]_?S\)\)?\*?f_?S$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'f_A',
      xAxisLabel: 'u_S',
      curveKind: 'closed-circuit-i-r',
      yInitLabel: 'f_S',
      kindLabel: 'Φαινόμενο Doppler f_A(u_S) (Απομακρύνεται η Πηγή)',
    });
  }
  if (/^f_?A=\(?\([uvυ]\+[uvυ]_?A\)\/[uvυ]\)?\*?f_?S$|^f_?A-[uvυ]_?A$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'f_A',
      xAxisLabel: 'u_A',
      curveKind: 'line-offset-up',
      yInitLabel: 'f_S',
      kindLabel: 'Φαινόμενο Doppler f_A(u_A) (Πλησιάζει ο Παρατηρητής)',
    });
  }
  if (/^f_?A=\(?\([uvυ]-[uvυ]_?A\)\/[uvυ]\)?\*?f_?S$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'f_A',
      xAxisLabel: 'u_A',
      curveKind: 'line-offset-down',
      yInitLabel: 'f_S',
      xEndLabel: 'u',
      kindLabel: 'Φαινόμενο Doppler f_A(u_A) (Απομακρύνεται ο Παρατηρητής)',
    });
  }
  // - Wave Phase Difference (`Δφ = 2π Δx / λ`, `Δφ = 2π Δt / T`), String Wave Speed (`u = √(F/μ)`), Spherical Wave Intensity (`I = P / (4π r^2)`):
  if (/^(?:Dφ|Δφ)=2\*?π\*?(?:Dx|Δx|[xχ])\/λ$|^(?:Dφ|Δφ)-(?:Dx|Δx|[xχ])$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'Δφ',
      xAxisLabel: 'Δx',
      curveKind: 'line-origin',
      kindLabel: 'Διαφορά Φάσης Κύματος Δφ(Δx) = 2π·Δx/λ',
    });
  }
  if (/^(?:Dφ|Δφ)=2\*?π\*?(?:Dt|Δt|t)\/T$|^(?:Dφ|Δφ)-(?:Dt|Δt|t)$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'Δφ',
      xAxisLabel: 'Δt',
      curveKind: 'line-origin',
      kindLabel: 'Διαφορά Φάσης Σημείου Δφ(Δt) = 2π·Δt/T',
    });
  }
  if (/^[uvυ]=(?:SQRT|sqrt|√)\(F\/[mμ]\)$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'u',
      xAxisLabel: 'F',
      curveKind: 'sqrt',
      kindLabel: 'Ταχύτητα Εγκάρσιου Κύματος σε Χορδή u(F) = √(F/μ)',
    });
  }
  if (/^I=P\/\(?\s*4\*?π\*?r\^2\s*\)?$|^I-r$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'I',
      xAxisLabel: 'r',
      curveKind: 'inverse-square',
      kindLabel: 'Ένταση Κύματος σε σχέση με την Απόσταση I(r) = P/(4πr²)',
    });
  }

  // 8D. Rigid Body (Στερεό Σώμα) & Fluid Mechanics (Μηχανική Ρευστών):
  // - Moment of Inertia `I = m*R^2`, `I = 1/2 m R^2`, `I = 2/5 m R^2`:
  if (/^I=(?:(?:\(?[0-9]+\/[0-9]+\)?|[0-9.]+)\*?)?[mμM]\*?[Rr]\^2$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'I',
      xAxisLabel: 'R',
      curveKind: 'parabola-up',
      kindLabel: 'Ροπή Αδράνειας I(R) ∝ m·R²',
    });
  }
  // - Steiner's Parallel-Axis Theorem: `I_p = I_cm + M*d^2`, `I = I_cm + m*d^2`, `I - d`
  if (/^I(?:_?[pπz])?=I_?(?:cm|0)\+[mμM]\*?d\^2$|^I_?p-d$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'I_p',
      xAxisLabel: 'd',
      curveKind: 'parabola-offset-up',
      yInitLabel: 'I_cm',
      kindLabel: 'Θεώρημα Steiner I_p(d) = I_cm + M·d²',
    });
  }
  // - Rotational Dynamics `Στ = I*α_γ`, `τ = I*α_γ`, Angular Momentum `L = I*ω`, Rotational KE `K_στρ = 1/2 I ω^2`, Work `W = τ*θ`, Power `P = τ*ω`:
  if (/^(?:Στ|τ)=I\*?(?:[aα]_?[γg]|[aα])$/i.test(compact)) {
    const ySym = /^Στ/i.test(compact) ? 'Στ' : 'τ';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: ySym,
      xAxisLabel: 'α_γ',
      curveKind: 'line-origin',
      kindLabel: `Θεμελιώδης Νόμος Στροφικής Κίνησης ${ySym}(α_γ) = I·α_γ`,
    });
  }
  if (/^L=I\*?ω$|^L-ω$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'L',
      xAxisLabel: 'ω',
      curveKind: 'line-origin',
      kindLabel: 'Στροφορμή Στερεού L(ω) = I·ω',
    });
  }
  if (/^K(?:_?(?:στρ|περ))?=(?:(?:\(?1\/2\)?|0\.5)\*?I\*?ω\^2|I\*?ω\^2\/2)$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'K_στρ',
      xAxisLabel: 'ω',
      curveKind: 'parabola-up',
      kindLabel: 'Στροφική Κινητική Ενέργεια K_στρ(ω) = ½I·ω²',
    });
  }
  if (/^W=τ\*?θ$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'W',
      xAxisLabel: 'θ',
      curveKind: 'line-origin',
      kindLabel: 'Έργο Σταθερής Ροπής W(θ) = τ·θ',
    });
  }
  if (/^(?:P|P_?F)=τ\*?ω$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'P',
      xAxisLabel: 'ω',
      curveKind: 'line-origin',
      kindLabel: 'Ισχύς Ροπής P(ω) = τ·ω',
    });
  }
  // - Conservation of Angular Momentum (`ω = L/I`, `I*ω = σταθ`, `ω - I`), Torque (`τ = F*d`, `τ = F*r`), Point Angular Momentum (`L = m*u*r`):
  if (/^ω=L\/I$|^I\*?ω=(?:L|σταθ\.?|const)$|^ω-I$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'ω',
      xAxisLabel: 'I',
      curveKind: 'hyperbola',
      topRightNote: 'L = I·ω = σταθ.',
      kindLabel: 'Διατήρηση Στροφορμής ω(I) = L/I',
    });
  }
  if (/^τ=F\*?([drl])(?:\*?(?:ημ|sin)\(?[φθ]\)?)?$|^τ-([Fdr])$/i.test(compact)) {
    const xSym = /-F$/i.test(compact) ? 'F' : /r/i.test(compact) ? 'r' : 'd';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'τ',
      xAxisLabel: xSym,
      curveKind: 'line-origin',
      kindLabel: `Ροπή Δύναμης τ(${xSym}) = F·d`,
    });
  }
  if (/^L=[mμ]\*?[uvυ]\*?[rR]$|^L-[rR]$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'L',
      xAxisLabel: 'r',
      curveKind: 'line-origin',
      kindLabel: 'Στροφορμή Υλικού Σημείου L(r) = m·u·r',
    });
  }
  // - Fluid Mechanics: Hydrostatic Pressure `P = ρ*g*h`, `Δp = ρ*g*h`, Total Pressure `P = P_atm + ρ*g*h`,
  //   Archimedes Buoyancy `F_A = ρ*g*V` / `A = ρ*g*V`, Pascal `F_2 = (A_2/A_1)*F_1`,
  //   Volume & Flow Rate `V = Π*t` / `Π = A*u`, Continuity `u = Π/A` / `A*u = σταθ`,
  //   Jet Impact Force `F = ρ*A*u^2`, Viscosity `F_ΤΡ = η*A*u/l`,
  //   Horizontal Bernoulli Pipe `P = P_0 - 1/2 ρ u^2` (`P - u`), Torricelli `u = √(2g(H-y))`:
  if (/^(?:P|p|P_?υδ|Dp|Δp)=[ρd]\*?g\*?h$|^P-h$/i.test(compact)) {
    const ySym = /^P_?υδ/i.test(compact) ? 'P_υδ' : /^D|^Δ/i.test(compact) ? 'Δp' : 'P';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: ySym,
      xAxisLabel: 'h',
      curveKind: 'line-origin',
      kindLabel: `Υδροστατική Πίεση ${ySym}(h) = ρ·g·h`,
    });
  }
  if (/^(?:P|p|P_?ολ)=(?:P_?(?:atm|εξ|0)|p_?(?:atm|εξ|0))\+[ρd]\*?g\*?h$/i.test(compact)) {
    const initSym = /atm/i.test(compact) ? 'P_atm' : /εξ/i.test(compact) ? 'p_εξ' : 'P_0';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'P',
      xAxisLabel: 'h',
      curveKind: 'line-offset-up',
      yInitLabel: initSym,
      kindLabel: `Ολική Πίεση Ρευστού P(h) = ${initSym} + ρ·g·h`,
    });
  }
  if (/^(?:F_?[AΑ]|A)=[ρd](?:_?υγρ)?\*?g\*?V(?:_?βυθ)?$|^(?:F_?[AΑ]|A_?αν)-V$/i.test(compact)) {
    const ySym = /^A$/i.test(compact.split('=')[0]) ? 'A' : 'F_A';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: ySym,
      xAxisLabel: 'V_βυθ',
      curveKind: 'line-origin',
      kindLabel: `Άνωση Αρχιμήδη ${ySym}(V_βυθ) = ρ_υγρ·g·V_βυθ`,
    });
  }
  if (/^F_?2=\(?[AS]_?2\/[AS]_?1\)?\*?F_?1$|^F_?2-F_?1$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'F_2',
      xAxisLabel: 'F_1',
      curveKind: 'line-origin',
      kindLabel: 'Αρχή του Pascal (Υδραυλικό Πιεστήριο) F_2(F_1) = (A_2/A_1)·F_1',
    });
  }
  if (/^(?:V|DV|ΔV)=Π\*?(?:t|Dt|Δt)$|^(?:V|ΔV)-t$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'ΔV',
      xAxisLabel: 't',
      curveKind: 'line-origin',
      kindLabel: 'Όγκος Ρευστού - Χρόνος ΔV(t) = Π·t',
    });
  }
  if (/^[uvυ]=Π\/A$|^A\*?[uvυ]=(?:Π|σταθ\.?|const)$|^Π=A\*?[uvυ]$/i.test(compact)) {
    if (/^Π=A\*?[uvυ]$/i.test(compact)) {
      return buildFirstQuadrantPhysicsDiagram({
        yAxisLabel: 'Π',
        xAxisLabel: 'u',
        curveKind: 'line-origin',
        kindLabel: 'Παροχή Ρευστού Π(u) = A·u',
      });
    }
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'u',
      xAxisLabel: 'A',
      curveKind: 'hyperbola',
      topRightNote: 'Π = A·u = σταθ.',
      kindLabel: 'Εξίσωση Συνέχειας Ρευστού u(A) = Π/A',
    });
  }
  if (/^F=[ρd]\*?[AS]\*?[uvυ]\^2$|^F-[uvυ]\(ρευστ[οό]\)$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'F',
      xAxisLabel: 'u',
      curveKind: 'parabola-up',
      kindLabel: 'Δύναμη Πρόσκρουσης Φλέβας Ρευστού F(u) = ρ·A·u²',
    });
  }
  if (/^F_?(?:ΤΡ|τρ|ΤΡΙΒΩΝ|ιξ)=[ηn]\*?[AS]\*?[uvυ]\/[lyd]$|^F_?(?:ΤΡ|τρ)-[uvυ]$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'F_ΤΡ',
      xAxisLabel: 'u',
      curveKind: 'line-origin',
      kindLabel: 'Δύναμη Εσωτερικής Τριβής (Ιξώδες) F_ΤΡ(u) = η·A·u/l',
    });
  }
  if (/^F_?(?:ΤΡ|τρ)-[ly]$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'F_ΤΡ',
      xAxisLabel: 'l',
      curveKind: 'hyperbola',
      kindLabel: 'Δύναμη Εσωτερικής Τριβής (Ιξώδες) F_ΤΡ(l) = η·A·u/l',
    });
  }
  if (
    /^(?:P|p)=(?:P_?[01]|p_?[01])-(?:(?:\(?1\/2\)?|0\.5)\*?[ρd]\*?[uvυ]\^2|[ρd]\*?[uvυ]\^2\/2)$/i.test(compact) ||
    /^(?:P|p)-[uvυ]\(Bernoulli\)$/i.test(compact) ||
    /^P-[uvυ]$/i.test(compact)
  ) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'P',
      xAxisLabel: 'u',
      curveKind: 'parabola-offset-down',
      yInitLabel: 'P_0',
      xEndLabel: 'u_max',
      kindLabel: 'Εξίσωση Bernoulli Οριζόντιου Σωλήνα P(u) = P_0 - ½ρ·u²',
    });
  }
  if (/^[uvυ](?:_?εκρ)?=(?:SQRT|sqrt|√)\(2\*?g\*?\(H-[yh]\)\)$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'u',
      xAxisLabel: 'h',
      curveKind: 'sqrt',
      kindLabel: 'Θεώρημα Torricelli (Ταχύτητα Εκροής) u(h) = √(2g·h)',
    });
  }

  // 8E. Electricity, Magnetism, Induction, AC/RLC/LC, Optics, Gravitation, Quantum & Nuclear Physics:
  // - Electric Current & Charge (`q = I*t`, `I = q/t`):
  if (/^q=I\*?t$|^q-t$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'q',
      xAxisLabel: 't',
      curveKind: 'line-origin',
      kindLabel: 'Ηλεκτρικό Φορτίο q(t) = I·t',
    });
  }
  // - Ohm's Law: `I = V/R`, `V = I*R`, `I - V`, `V - I`, `I - R`
  if (/^I=V\/R$|^I-V$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'I',
      xAxisLabel: 'V',
      curveKind: 'line-origin',
      kindLabel: 'Νόμος του Ohm I(V)',
    });
  }
  if (/^V=I\*?R$|^R\*?I=V$|^V-I$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'V',
      xAxisLabel: 'I',
      curveKind: 'line-origin',
      kindLabel: 'Νόμος του Ohm V(I)',
    });
  }
  if (/^I-R$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'I',
      xAxisLabel: 'R',
      curveKind: 'hyperbola',
      kindLabel: 'Ένταση Ρεύματος - Αντίσταση I(R)',
    });
  }
  // - Conductor Resistance vs Length, Cross-Sectional Area, Radius & Temperature (`R = ρ*l/S`, `R = R_0(1 + α*θ)`):
  if (/^R=[ρp]\*?[lL]\/[SA]$|^R-[lL]$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'R',
      xAxisLabel: 'l',
      curveKind: 'line-origin',
      kindLabel: 'Αντίσταση Αγωγού - Μήκος R(l) = ρ·l/S',
    });
  }
  if (/^R-[SA]$/i.test(compact)) {
    const xSym = /A$/i.test(compact) ? 'A' : 'S';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'R',
      xAxisLabel: xSym,
      curveKind: 'hyperbola',
      kindLabel: `Αντίσταση Αγωγού - Διατομή R(${xSym}) = ρ·l/${xSym}`,
    });
  }
  if (/^R=[ρp]\*?[lL]\/\(?\s*π\*?[rd]\^2\s*\)?$/i.test(compact)) {
    const xSym = /d\^2/i.test(compact) ? 'd' : 'r';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'R',
      xAxisLabel: xSym,
      curveKind: 'inverse-square',
      kindLabel: `Αντίσταση Αγωγού - Ακτίνα Διατομής R(${xSym}) ∝ 1/${xSym}²`,
    });
  }
  if (
    /^(R|ρ)=(?:R_?0|ρ_?0)\*?\(1\+[aα]\*?(?:D?θ|Δ?θ|T)\)$/i.test(compact) ||
    /^(R|ρ)-(?:θ|T)$/i.test(compact)
  ) {
    const isRho = /^ρ/i.test(compact);
    const ySym = isRho ? 'ρ' : 'R';
    const xSym = /T\)?$/i.test(compact) ? 'T' : 'θ';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: ySym,
      xAxisLabel: xSym,
      curveKind: 'line-offset-up',
      yInitLabel: isRho ? 'ρ_0' : 'R_0',
      kindLabel: `Εξάρτηση ${isRho ? 'Ειδικής Αντίστασης ρ' : 'Αντίστασης R'}(${xSym}) = ${isRho ? 'ρ_0' : 'R_0'}(1 + α·${xSym})`,
    });
  }
  // - Closed Circuit (Νόμος Ohm κλειστού κυκλώματος):
  //   `I = E/(R+r)`, `V_π = E - I*r`, `V_π = E*R/(R+r)`, `P_εξ = E*I - I^2*r`
  if (/^I=(?:E|ε)\/\(R\+r\)$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'I',
      xAxisLabel: 'R',
      curveKind: 'closed-circuit-i-r',
      yInitLabel: 'I_βρ',
      kindLabel: 'Νόμος Ohm Κλειστού Κυκλώματος I(R) = E/(R + r)',
    });
  }
  if (/^(?:V_?[πp]|U|V)=(?:E|ε)-I\*?r$|^V_?[πp]-I$/i.test(compact)) {
    const ySym = /^V_?[πp]/i.test(compact) ? 'V_π' : /^U/i.test(compact) ? 'U' : 'V';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: ySym,
      xAxisLabel: 'I',
      curveKind: 'line-offset-down',
      yInitLabel: 'E',
      xEndLabel: 'I_βρ',
      kindLabel: `Πολική Τάση ${ySym}(I) = E - I·r`,
    });
  }
  if (/^V_?[πp]=(?:E|ε)\*?R\/\(R\+r\)$|^V_?[πp]-R$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'V_π',
      xAxisLabel: 'R',
      curveKind: 'closed-circuit-v-r',
      yInitLabel: 'E',
      kindLabel: 'Πολική Τάση - Εξωτερική Αντίσταση V_π(R) = E·R/(R + r)',
    });
  }
  if (
    /^P(?:_?(?:εξ|R))?=(?:E|ε)\*?I-I\^2\*?r$/i.test(compact) ||
    /^P_?(?:εξ|R)-I$/i.test(compact)
  ) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'P_εξ',
      xAxisLabel: 'I',
      curveKind: 'projectile-arch',
      yInitLabel: 'P_max',
      xEndLabel: 'I_βρ',
      kindLabel: 'Ισχύς Εξωτερικού Κυκλώματος P_εξ(I) = E·I - I²·r',
    });
  }
  // - Joule Power / Energy & Capacitors (`Q = C*V`, `C = ε_0*S/d`, `U = 1/2 C V^2`, `U = Q^2/(2C)`, `U = 1/2 L I^2`):
  if (/^P=I\^2\*?R$|^P=R\*?I\^2$|^P-I$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'P',
      xAxisLabel: 'I',
      curveKind: 'parabola-up',
      kindLabel: 'Ηλεκτρική Ισχύς Joule P(I) = I²·R',
    });
  }
  if (/^P=V\^2\/R$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'P',
      xAxisLabel: 'V',
      curveKind: 'parabola-up',
      kindLabel: 'Ηλεκτρική Ισχύς P(V) = V²/R',
    });
  }
  if (/^P=V\*?I$|^P=I\*?V$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'P',
      xAxisLabel: 'I',
      curveKind: 'line-origin',
      kindLabel: 'Ηλεκτρική Ισχύς P(I) = V·I',
    });
  }
  if (/^(?:Q|W|E)=I\^2\*?R\*?t$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'Q',
      xAxisLabel: 't',
      curveKind: 'line-origin',
      kindLabel: 'Νόμος του Joule Q(t) = I²·R·t',
    });
  }
  if (/^[Qq]=C\*?V$|^C=[Qq]\/V$|^[Qq]-V$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'Q',
      xAxisLabel: 'V',
      curveKind: 'line-origin',
      kindLabel: 'Φορτίο Πυκνωτή Q(V) = C·V',
    });
  }
  if (/^C=ε_?0\*?(?:ε\*?)?([SA])\/([dl])$|^C-([SA])$/i.test(compact)) {
    const xSym = /A/i.test(compact) ? 'A' : 'S';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'C',
      xAxisLabel: xSym,
      curveKind: 'line-origin',
      kindLabel: `Χωρητικότητα Επίπεδου Πυκνωτή C(${xSym}) = ε_0·${xSym}/d`,
    });
  }
  if (/^C-([dl])$/i.test(compact)) {
    const xSym = /l$/i.test(compact) ? 'l' : 'd';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'C',
      xAxisLabel: xSym,
      curveKind: 'hyperbola',
      kindLabel: `Χωρητικότητα Επίπεδου Πυκνωτή C(${xSym}) = ε_0·S/${xSym}`,
    });
  }
  if (
    /^(?:U|U_?E|E)=(?:(?:\(?1\/2\)?|0\.5)\*?C\*?V\^2|C\*?V\^2\/2)$/i.test(compact) ||
    /^U_?E?-V$/i.test(compact)
  ) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'U',
      xAxisLabel: 'V',
      curveKind: 'parabola-up',
      kindLabel: 'Ενέργεια Πυκνωτή U(V) = ½C·V²',
    });
  }
  if (
    /^(?:U|U_?E|E)=[Qq]\^2\/\(?\s*2\*?C\s*\)?$/i.test(compact) ||
    /^U_?E?-[Qq]$/i.test(compact)
  ) {
    const xSym = /q/i.test(compact) && !/Q/.test(compact) ? 'q' : 'Q';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'U_E',
      xAxisLabel: xSym,
      curveKind: 'parabola-up',
      kindLabel: `Ηλεκτρική Ενέργεια Πυκνωτή U_E(${xSym}) = ${xSym}²/(2C)`,
    });
  }
  if (
    /^(?:U|U_?B|U_?L|E|E_?B)=(?:(?:\(?1\/2\)?|0\.5)\*?L\*?[Ii]\^2|L\*?[Ii]\^2\/2)$/i.test(compact) ||
    /^U_?[BL]-[Ii]$/i.test(compact)
  ) {
    const xSym = /i$/i.test(compact) && !/I/.test(compact) ? 'i' : 'I';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'U_B',
      xAxisLabel: xSym,
      curveKind: 'parabola-up',
      kindLabel: `Μαγνητική Ενέργεια Πηνίου U_B(${xSym}) = ½L·${xSym}²`,
    });
  }
  // - Capacitor Charging / RL Current Growth / Discharging Nuclei `N_δ = N_0(1 - e^(-λt))`:
  if (
    /^(Q|q|V_?C|I|N_?[δd])(?:\(t\))?=([Qq]_?0|E|I_?max|I_?0|N_?0)\*?\(1-e\^\(?-[a-zA-Zα-ωΑ-Ω0-9.*/_+]+\)?\)$/i.test(
      compact
    ) ||
    /^N_?[δd]-t$/i.test(compact)
  ) {
    const rawL = compact.includes('=') ? compact.split('=')[0].replace(/\(t\)/i, '') : 'N_δ';
    const initSym = /^N/i.test(rawL) ? 'N_0' : /^I/i.test(rawL) ? 'I_max' : /^V/i.test(rawL) ? 'E' : 'Q_0';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: rawL,
      xAxisLabel: 't',
      curveKind: 'exp-growth-asymptote',
      yInitLabel: initSym,
      kindLabel: /^N/i.test(rawL) ? 'Διασπασθέντες Πυρήνες N_δ(t) = N_0(1 - e^(-λt))' : `Εκθετική Αύξηση ${rawL}(t)`,
    });
  }
  // - Electric Field, Potential & Uniform Field (`F = q*E`, `V = E*d`):
  if (/^F=[qQ]\*?E$|^F-E$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'F',
      xAxisLabel: 'E',
      curveKind: 'line-origin',
      kindLabel: 'Ηλεκτρική Δύναμη F(E) = q·E',
    });
  }
  if (/^V=E\*?d$|^E=V\/d$|^V-d$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'V',
      xAxisLabel: 'd',
      curveKind: 'line-origin',
      kindLabel: 'Δυναμικό Ομογενούς Ηλεκτρικού Πεδίου V(d) = E·d',
    });
  }
  // - Laplace, Lorentz, Cyclotron & Electromagnetic Induction (`F_L = B*I*l`, `F_L = q*u*B`, `R = m*u/(q*B)`, `E_επ = B*u*l`, `E_επ = 1/2 B ω l^2`):
  if (/^(?:F|F_?L)=B\*?I\*?l(?:\*?(?:ημ|sin)\(?[φθ]\)?)?$|^F_?L-I$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'F_L',
      xAxisLabel: 'I',
      curveKind: 'line-origin',
      kindLabel: 'Δύναμη Laplace F_L(I) = B·I·l',
    });
  }
  if (/^(?:F|F_?L)=[qQ]\*?[uvυ]\*?B(?:\*?(?:ημ|sin)\(?[φθ]\)?)?$|^F_?L-[uvυ]$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'F_L',
      xAxisLabel: 'u',
      curveKind: 'line-origin',
      kindLabel: 'Δύναμη Lorentz F_L(u) = |q|·u·B',
    });
  }
  if (
    /^[Rr]=[mμ]\*?[uvυ]\/\(?(?:q\*?B|B\*?q)\)?$/i.test(compact) ||
    /^[Rr]-[uvυ]$/i.test(compact)
  ) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'R',
      xAxisLabel: 'u',
      curveKind: 'line-origin',
      kindLabel: 'Ακτίνα Κυκλικής Τροχιάς Φορτίου R(u) = m·u/(q·B)',
    });
  }
  if (/^[Rr]-B$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'R',
      xAxisLabel: 'B',
      curveKind: 'hyperbola',
      kindLabel: 'Ακτίνα Κυκλικής Τροχιάς Φορτίου R(B) = m·u/(q·B)',
    });
  }
  if (/^T=2\*?π\*?[mμ]\/\(?(?:q\*?B|B\*?q)\)?$|^T-B$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'T',
      xAxisLabel: 'B',
      curveKind: 'hyperbola',
      kindLabel: 'Περίοδος Κυκλικής Κίνησης Φορτίου T(B) = 2πm/(q·B)',
    });
  }
  if (
    /^(?:E_?επ|ε_?επ)=B\*?[uvυ]\*?l$|^E_?επ-[uvυ]$/i.test(compact) ||
    /^I_?επ=B\*?[uvυ]\*?l\/R$|^I_?επ-[uvυ]$/i.test(compact)
  ) {
    const isCurrent = /^I/i.test(compact);
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: isCurrent ? 'I_επ' : 'E_επ',
      xAxisLabel: 'u',
      curveKind: 'line-origin',
      kindLabel: isCurrent ? 'Επαγωγικό Ρεύμα I_επ(u) = B·u·l/R' : 'Επαγωγική ΗΕΔ Κινούμενου Αγωγού E_επ(u) = B·u·l',
    });
  }
  if (/^(?:E_?επ|ε_?επ)=(?:(?:\(?1\/2\)?|0\.5)\*?B\*?ω\*?l\^2|B\*?ω\*?l\^2\/2)$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'E_επ',
      xAxisLabel: 'ω',
      curveKind: 'line-origin',
      kindLabel: 'Επαγωγική ΗΕΔ Περιστρεφόμενης Ράβδου E_επ(ω) = ½B·ω·l²',
    });
  }
  if (/^(?:E_?επ|ε_?επ)-l$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'E_επ',
      xAxisLabel: 'l',
      curveKind: 'parabola-up',
      kindLabel: 'Επαγωγική ΗΕΔ Περιστρεφόμενης Ράβδου E_επ(l) = ½B·ω·l²',
    });
  }
  // - Neumann's Law (Επαγωγικό Φορτίο `q_επ = N * |ΔΦ| / R`):
  if (/^[Qq]_?επ=(?:N\*?)?(?:DΦ|ΔΦ|\|ΔΦ\|)\/R$|^[Qq]_?επ-(?:DΦ|ΔΦ)$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'q_επ',
      xAxisLabel: 'ΔΦ',
      curveKind: 'line-origin',
      kindLabel: 'Νόμος του Neumann (Επαγωγικό Φορτίο) q_επ(ΔΦ) = N·|ΔΦ|/R',
    });
  }
  if (/^[Qq]_?επ-R$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'q_επ',
      xAxisLabel: 'R',
      curveKind: 'hyperbola',
      kindLabel: 'Επαγωγικό Φορτίο - Αντίσταση q_επ(R) = N·|ΔΦ|/R',
    });
  }
  if (/^[Qq]_?επ-(?:Dt|Δt)$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'q_επ',
      xAxisLabel: 'Δt',
      curveKind: 'horizontal',
      yInitLabel: 'N·ΔΦ/R',
      topRightNote: 'Ανεξάρτητο του Δt',
      kindLabel: 'Επαγωγικό Φορτίο - Χρόνος Μεταβολής q_επ(Δt) = σταθ.',
    });
  }
  // - Solenoid Self-Inductance (`L = μ*μ_0*A*N^2/l`):
  if (/^L=(?:[μm]\*?)?[μm]_?0\*?[AS]\*?N\^2\/l$|^L-N$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'L',
      xAxisLabel: 'N',
      curveKind: 'parabola-up',
      kindLabel: 'Συντελεστής Αυτεπαγωγής Σωληνοειδούς L(N) = μ_0·A·N²/l',
    });
  }
  if (/^L-l$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'L',
      xAxisLabel: 'l',
      curveKind: 'hyperbola',
      kindLabel: 'Συντελεστής Αυτεπαγωγής Σωληνοειδούς L(l) = μ_0·A·N²/l',
    });
  }
  // - AC Impedances (`Z_C = 1/(C*ω)`, `Z_L = L*ω`, `Z = √(R^2 + (Lω - 1/(Cω))^2)`), RLC Resonance (`I - ω`, `I - f`), LC Period (`T = 2π√(LC)`):
  if (
    /^Z=(?:SQRT|sqrt|√)\(R\^2\+\(L\*?ω-1\/\(?\s*C\*?ω\s*\)?\)\^2\)$/i.test(compact) ||
    /^Z-[ωf]$/i.test(compact)
  ) {
    const xSym = /f$/i.test(compact) ? 'f' : 'ω';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'Z',
      xAxisLabel: xSym,
      curveKind: 'rlc-impedance',
      xEndLabel: xSym === 'f' ? 'f_0' : 'ω_0',
      kindLabel: `Ολική Εμπέδηση Κυκλώματος RLC Z(${xSym}) = √(R² + (Lω - 1/(Cω))²)`,
    });
  }
  if (
    /^(?:Z_?C|X_?C)=1\/\(?(?:C\*?ω|ω\*?C|2\*?π\*?f\*?C)\)?$/i.test(compact) ||
    /^(?:Z_?C|X_?C)-[ωf]$/i.test(compact)
  ) {
    const ySym = /^X/i.test(compact) ? 'X_C' : 'Z_C';
    const xSym = /f$/i.test(compact) ? 'f' : 'ω';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: ySym,
      xAxisLabel: xSym,
      curveKind: 'hyperbola',
      kindLabel: `Χωρητική Εμπέδηση Πυκνωτή ${ySym}(${xSym}) = 1/(C·ω)`,
    });
  }
  if (
    /^(?:Z_?L|X_?L)=L\*?ω$|^(?:Z_?L|X_?L)=2\*?π\*?f\*?L$/i.test(compact) ||
    /^(?:Z_?L|X_?L)-[ωf]$/i.test(compact)
  ) {
    const ySym = /^X/i.test(compact) ? 'X_L' : 'Z_L';
    const xSym = /f$/i.test(compact) ? 'f' : 'ω';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: ySym,
      xAxisLabel: xSym,
      curveKind: 'line-origin',
      kindLabel: `Επαγωγική Εμπέδηση Πηνίου ${ySym}(${xSym}) = L·ω`,
    });
  }
  if (/^(?:I|I_?εν)-[ωf]$|^συντονισμ[οό]ςRLC$/i.test(compact)) {
    const xSym = /ω/i.test(compact) ? 'ω' : 'f';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'I_εν',
      xAxisLabel: xSym,
      curveKind: 'resonance-peak',
      xEndLabel: xSym === 'ω' ? 'ω_0' : 'f_0',
      kindLabel: `Καμπύλη Συντονισμού Κυκλώματος RLC I_εν(${xSym})`,
    });
  }
  if (/^T=2\*?π\*?(?:SQRT|sqrt|√)\(L\*?C\)$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'T',
      xAxisLabel: 'C',
      curveKind: 'sqrt',
      kindLabel: 'Περίοδος Ηλεκτρικής Ταλάντωσης LC T(C) = 2π√(L·C)',
    });
  }
  // - Coulomb / Universal Gravitation / Electric & Gravitational Field (`1/r^2`):
  //   `F = k q_1 q_2 / r^2`, `F = k Q q / r^2`, `F = G m_1 m_2 / r^2`, `F = G M m / r^2`, `E = k Q / r^2`, `g = G M / r^2`, `E - r`, `g - r`, `F_C - r`
  if (
    /^(?:F|F_?C|E|g)=(?:[kκG](?:_?(?:ηλ|e))?\*?[a-zA-Z0-9_*]+\/r\^2)$/i.test(compact) ||
    /^(?:E|g|F_?C)-r$/i.test(compact)
  ) {
    const ySym = /^E/i.test(compact) ? 'E' : /^g/i.test(compact) ? 'g' : 'F';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: ySym,
      xAxisLabel: 'r',
      curveKind: 'inverse-square',
      kindLabel:
        ySym === 'E'
          ? 'Ένταση Ηλεκτρικού Πεδίου Σημειακού Φορτίου E(r) = k·Q/r²'
          : ySym === 'g'
          ? 'Ένταση Βαρυτικού Πεδίου g(r) = G·M/r²'
          : 'Νόμος Coulomb / Παγκόσμιας Έλξης F(r) ∝ 1/r²',
    });
  }
  // - Satellite & Escape Velocity (`u_δορ = sqrt(G*M/r)`, `u_δ = sqrt(2*G*M/r)`):
  if (
    /^[uvυ](?:_?(?:δορ|δ))?=(?:SQRT|sqrt|√)\((?:2\*?)?G\*?M\/[rR]\)$/i.test(compact) ||
    /^[uvυ]_?(?:δορ|δ)-[rR]$/i.test(compact)
  ) {
    const isEsc = /_?δ(?!ορ)/i.test(compact) || /2\*?G/i.test(compact);
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: isEsc ? 'u_δ' : 'u_δορ',
      xAxisLabel: 'r',
      curveKind: 'inv-sqrt',
      kindLabel: isEsc ? 'Ταχύτητα Διαφυγής u_δ(r) = √(2GM/r)' : 'Ταχύτητα Δορυφόρου u_δορ(r) = √(GM/r)',
    });
  }
  // - Gravitational Potential / Bohr Energy in 4th Quadrant (`V = -G*M/r`, `U = -G*M*m/r`, `E_n = -E_1/n^2`):
  if (
    /^(?:V|U)=-G\*?M(?:\*?[mμ])?\/[rR]$/i.test(compact) ||
    /^E_?n=-(?:E_?[10]|13\.6)\/n\^2$/i.test(compact) ||
    /^E_?n-n$/i.test(compact)
  ) {
    const isBohr = /^E_?n/i.test(compact);
    const ySym = isBohr ? 'E_n' : /^U/i.test(compact) ? 'U' : 'V';
    const xSym = isBohr ? 'n' : 'r';
    const axisLeftX = centerX - halfW * 0.70;
    const axisRightX = centerX + halfW * 0.90;
    const axisZeroY = centerY - halfH * 0.56;
    const axisBotY = centerY + halfH * 0.86;
    const plotW = axisRightX - axisLeftX - 20;
    const plotH = axisBotY - axisZeroY - 20;

    strokes.push(
      {
        id: `st-${nowId}-axy`,
        tool: 'pen',
        color: axisColor,
        width: 2.5,
        opacity: 1,
        arrowEnd: true,
        points: [
          { x: axisLeftX, y: axisBotY },
          { x: axisLeftX, y: axisZeroY - 18 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-axis-y',
      },
      {
        id: `st-${nowId}-axx`,
        tool: 'pen',
        color: axisColor,
        width: 2.5,
        opacity: 1,
        arrowEnd: true,
        points: [
          { x: axisLeftX - 16, y: axisZeroY },
          { x: axisRightX, y: axisZeroY },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-axis-x',
      }
    );

    const pts4Q: { x: number; y: number; pressure: number }[] = [];
    const uMin = isBohr ? 0.34 : 0.24;
    const kC = isBohr ? 0.14 : 0.21;
    const expP = isBohr ? 2 : 1;
    for (let i = 0; i <= 72; i++) {
      const u = uMin + (1 - uMin) * (i / 72);
      const v = kC / Math.pow(u, expP);
      if (v > 0.96) continue;
      pts4Q.push({
        x: axisLeftX + u * plotW,
        y: axisZeroY + v * plotH,
        pressure: 0.7,
      });
    }
    strokes.push({
      id: `st-${nowId}-crv-4q`,
      tool: 'pen',
      color: curveColor,
      width: 2.8,
      opacity: 1,
      points: pts4Q,
      layerId,
      groupId,
      isShape: false,
    });
    texts.push(
      createMathGraphLabelText(ySym, axisLeftX + 8, axisBotY - 10, 'left', 18, axisColor, layerId, groupId, `${nowId}-ly`),
      createMathGraphLabelText(xSym, axisRightX + 7, axisZeroY + 2, 'left', 18, axisColor, layerId, groupId, `${nowId}-lx`),
      createMathGraphLabelText('0', axisLeftX - 8, axisZeroY - 6, 'right', 14, axisColor, layerId, groupId, `${nowId}-l0`)
    );
    return {
      strokes,
      texts,
      groupId,
      kindLabel: isBohr ? 'Ενέργεια Τροχιάς Bohr E_n(n) = -E_1/n²' : `Βαρυτικό Δυναμικό / Ενέργεια ${ySym}(r) = -G·M/r`,
    };
  }
  // - Electric Potential `V = k Q / r`, Electric PE `U = k q_1 q_2 / r`, Magnetic Field `B = k_μ 2I / r` (straight/circular wire), Solenoid `B = μ_0 n I`, Wavelength `λ = u / f`, Period `T = 1 / f`:
  if (
    /^(?:V|U)=[kκ](?:_?(?:ηλ|e))?\*?[a-zA-Z0-9_*]+\/r$/i.test(compact) ||
    /^(?:V|U)-r$/i.test(compact)
  ) {
    const isU = /^U/i.test(compact);
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: isU ? 'U' : 'V',
      xAxisLabel: 'r',
      curveKind: 'hyperbola',
      kindLabel: isU ? 'Ηλεκτρική Δυναμική Ενέργεια U(r) = k·q_1·q_2/r' : 'Ηλεκτρικό Δυναμικό V(r) = k·Q/r',
    });
  }
  if (
    /^B=(?:[kκ](?:_?[μm]|_?μαγ)?\*?2(?:\*?π)?(?:\*?N)?\*?I\/r|[μm]_?0\*?I\/\(?\s*2(?:\*?π)?\*?r\s*\)?|[μm]_?0\/\(?\s*4\*?π\s*\)?\*?2(?:\*?π)?\*?I\/r)$/i.test(
      compact
    ) ||
    /^B-r$/i.test(compact) ||
    /^F=[kκ](?:_?[μm])?\*?2\*?I_?1\*?I_?2(?:\*?l)?\/r$/i.test(compact) ||
    /^F-r$/i.test(compact)
  ) {
    const isForce = /^F/i.test(compact);
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: isForce ? 'F' : 'B',
      xAxisLabel: 'r',
      curveKind: 'hyperbola',
      kindLabel: isForce
        ? 'Δύναμη Μεταξύ Παράλληλων Αγωγών F(r) = k_μ·2I_1·I_2·l/r'
        : 'Μαγνητικό Πεδίο Ρευματοφόρου Αγωγού B(r) = k_μ·2I/r',
    });
  }
  if (
    /^B=(?:[μm]\*?)?[μm]_?0\*?(?:n|N\/l)\*?I$/i.test(compact) ||
    /^B=[kκ](?:_?[μm])?\*?4\*?π\*?(?:n|N\/l)\*?I$/i.test(compact) ||
    /^B-I$/i.test(compact) ||
    /^B-n$/i.test(compact)
  ) {
    const xSym = /-n$/i.test(compact) ? 'n' : 'I';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'B',
      xAxisLabel: xSym,
      curveKind: 'line-origin',
      kindLabel: `Μαγνητικό Πεδίο B(${xSym}) ∝ ${xSym}`,
    });
  }
  if (/^λ=[uvυc]\/f$|^[uvυc]=λ\*?f$|^λ-f$|^f-λ$/i.test(compact)) {
    const isFL = /^f-λ$/i.test(compact);
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: isFL ? 'f' : 'λ',
      xAxisLabel: isFL ? 'λ' : 'f',
      curveKind: 'hyperbola',
      kindLabel: 'Θεμελιώδης Εξίσωση Κυματικής λ(f) = u/f',
    });
  }
  if (/^T=1\/f$|^f=1\/T$|^T-f$|^f-T$/i.test(compact)) {
    const isTF = /^T/i.test(compact);
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: isTF ? 'T' : 'f',
      xAxisLabel: isTF ? 'f' : 'T',
      curveKind: 'hyperbola',
      kindLabel: isTF ? 'Περίοδος - Συχνότητα T(f) = 1/f' : 'Συχνότητα - Περίοδος f(T) = 1/T',
    });
  }
  // - Optics & Dispersion (`n = c/u`, `n - λ`, `n = A + B/λ^2`):
  if (/^n=c(?:_?0)?\/[uvυc]$|^n-[uvυ]$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'n',
      xAxisLabel: 'u',
      curveKind: 'hyperbola',
      kindLabel: 'Δείκτης Διάθλασης n(u) = c_0/u',
    });
  }
  if (/^n(?:\(λ\))?=A\+B\/λ\^2$|^n-λ$|^διασκεδασμ[οό]ς$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'n',
      xAxisLabel: 'λ',
      curveKind: 'optical-dispersion',
      kindLabel: 'Καμπύλη Διασκεδασμού Φωτός n(λ)',
    });
  }
  // - Photoelectric Effect & Stopping Potential (Εξίσωση Einstein `K_max = h*f - φ`, `K_max = h*f - W_εξ`,
  //   Δυναμικό Αποκοπής `e*V_0 = h*f - φ`, `V_0 = (h/e)*f - W_εξ/e`, `V_απ = (h/e)*f - φ/e`, `V_0 - f`, `V_απ - f`, `K_max - f`):
  if (
    /^(?:K(?:_?max)?|E_?k(?:,?max)?|e\*?V_?(?:0|απ|ap))=h\*?(?:[fνu]-(?:φ|Φ|φ_?0|W_?εξ|W_?0|W|b)|\(f-f_?0\))$/i.test(
      compact
    ) ||
    /^V_?(?:0|απ|ap)=(?:h\/e\*?[fνu]-(?:φ|Φ|W_?εξ|W_?0|W)\/e|h\/e\*?\(f-f_?0\)|h\*?[fνu]\/e-(?:φ|Φ|W_?εξ|W_?0|W)\/e)$/i.test(
      compact
    ) ||
    /^(?:K_?max|V_?(?:0|απ|ap))-f$/i.test(compact) ||
    /^δυναμικ[οό]αποκοπ[ηή]ς$/i.test(compact)
  ) {
    const isStoppingPotential =
      /^V_?(?:0|απ|ap)/i.test(compact) ||
      /^e\*?V_?(?:0|απ|ap)/i.test(compact) ||
      /^δυναμικ[οό]αποκοπ[ηή]ς$/i.test(compact);
    const yAxisTitle = isStoppingPotential ? (/απ|ap/i.test(compact) ? 'V_απ' : 'V_0') : 'K_max';
    const hasW = /W/i.test(compact);
    const negInterceptLabel = isStoppingPotential
      ? hasW
        ? '-W_εξ/e'
        : '-φ/e'
      : hasW
      ? '-W_εξ'
      : '-φ';

    const axisLeftX = centerX - halfW * 0.68;
    const axisRightX = centerX + halfW * 0.90;
    const axisZeroY = centerY + halfH * 0.16;
    const axisTopY = centerY - halfH * 0.86;
    const axisBotY = centerY + halfH * 0.86;
    const yWorkFn = centerY + halfH * 0.68; // -W_εξ (-φ) or -W_εξ/e on negative vertical axis
    const xF0 = axisLeftX + (axisRightX - axisLeftX) * 0.36; // threshold frequency f_0
    const xEnd = axisLeftX + (axisRightX - axisLeftX) * 0.86;
    const slope = (axisZeroY - yWorkFn) / (xF0 - axisLeftX);
    const yEnd = axisZeroY + slope * (xEnd - xF0);

    strokes.push(
      {
        id: `st-${nowId}-axy`,
        tool: 'pen',
        color: axisColor,
        width: 2.5,
        opacity: 1,
        arrowEnd: true,
        points: [
          { x: axisLeftX, y: axisBotY, pressure: 0.7 },
          { x: axisLeftX, y: axisTopY, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-axis-y',
      },
      {
        id: `st-${nowId}-axx`,
        tool: 'pen',
        color: axisColor,
        width: 2.5,
        opacity: 1,
        arrowEnd: true,
        points: [
          { x: axisLeftX - 16, y: axisZeroY, pressure: 0.7 },
          { x: axisRightX, y: axisZeroY, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-axis-x',
      },
      {
        id: `st-${nowId}-photo-dash`,
        tool: 'pen',
        color: blueGuide,
        width: 2.2,
        opacity: 0.95,
        lineStyle: 'dashed',
        points: [
          { x: axisLeftX, y: yWorkFn, pressure: 0.7 },
          { x: xF0, y: axisZeroY, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'line',
      },
      {
        id: `st-${nowId}-crv-fn0-photo-solid`,
        tool: 'pen',
        color: curveColor,
        width: 2.9,
        opacity: 1,
        points: [
          { x: xF0, y: axisZeroY, pressure: 0.7 },
          { x: xEnd, y: yEnd, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'line',
      }
    );
    addRulerTick(axisLeftX - 4.5, yWorkFn, axisLeftX + 4.5, yWorkFn, 'ytick-w');
    addRulerTick(xF0, axisZeroY - 4.5, xF0, axisZeroY + 4.5, 'xtick-f0');
    texts.push(
      createMathGraphLabelText(yAxisTitle, axisLeftX + 8, axisTopY + 6, 'left', 18, axisColor, layerId, groupId, `${nowId}-ly`),
      createMathGraphLabelText('f', axisRightX + 7, axisZeroY + 2, 'left', 18, axisColor, layerId, groupId, `${nowId}-lx`),
      createMathGraphLabelText('0', axisLeftX - 8, axisZeroY + 13, 'right', 14, axisColor, layerId, groupId, `${nowId}-l0`),
      createMathGraphLabelText(negInterceptLabel, axisLeftX - 7, yWorkFn, 'right', 15, axisColor, layerId, groupId, `${nowId}-lw`),
      createMathGraphLabelText('f_0', xF0, axisZeroY + 16, 'center', 15, axisColor, layerId, groupId, `${nowId}-lf0`)
    );
    return {
      strokes,
      texts,
      groupId,
      kindLabel: isStoppingPotential
        ? `Δυναμικό Αποκοπής ${yAxisTitle}(f) = (h/e)·f - W_εξ/e`
        : 'Φωτοηλεκτρικό Φαινόμενο K_max(f) = h·f - φ',
    };
  }
  // - Photoelectric Current vs Voltage Characteristic (`I_φ - V`, `I - V (φωτοηλεκτρικό)`, `φωτοηλεκτρικό ρεύμα`):
  if (
    /^I_?φ-V$|^I-V\(φωτοηλεκτρικ[οό]\)$|^φωτοηλεκτρικ[οό]ρε[υύ]μα$/i.test(compact)
  ) {
    const axisMidX = centerX - halfW * 0.18;
    const axisLeftX = centerX - halfW * 0.88;
    const axisRightX = centerX + halfW * 0.90;
    const axisBotY = centerY + halfH * 0.56;
    const axisTopY = centerY - halfH * 0.86;
    const ySat = axisBotY - (axisBotY - axisTopY) * 0.68;
    const xStop = axisMidX - (axisMidX - axisLeftX) * 0.66; // -V_0

    strokes.push(
      {
        id: `st-${nowId}-axy`,
        tool: 'pen',
        color: axisColor,
        width: 2.5,
        opacity: 1,
        arrowEnd: true,
        points: [
          { x: axisMidX, y: axisBotY + 16 },
          { x: axisMidX, y: axisTopY },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-axis-y',
      },
      {
        id: `st-${nowId}-axx`,
        tool: 'pen',
        color: axisColor,
        width: 2.5,
        opacity: 1,
        arrowEnd: true,
        points: [
          { x: axisLeftX, y: axisBotY },
          { x: axisRightX, y: axisBotY },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-axis-x',
      }
    );
    addDashedGuide(axisMidX, ySat, axisRightX - 16, ySat, 1);
    addRulerTick(axisMidX - 4.5, ySat, axisMidX + 4.5, ySat, 'ytick-ikor');
    addRulerTick(xStop, axisBotY - 4.5, xStop, axisBotY + 4.5, 'xtick-v0');

    const ivPts: { x: number; y: number; pressure: number }[] = [];
    const spanX = axisRightX - 18 - xStop;
    for (let i = 0; i <= 80; i++) {
      const u = i / 80;
      const v = 1 - Math.exp(-4.2 * u);
      ivPts.push({
        x: xStop + u * spanX,
        y: axisBotY - v * (axisBotY - ySat),
        pressure: 0.7,
      });
    }
    strokes.push({
      id: `st-${nowId}-crv-photo-iv`,
      tool: 'pen',
      color: curveColor,
      width: 2.8,
      opacity: 1,
      points: ivPts,
      layerId,
      groupId,
      isShape: false,
    });
    texts.push(
      createMathGraphLabelText('I', axisMidX + 8, axisTopY + 6, 'left', 18, axisColor, layerId, groupId, `${nowId}-ly`),
      createMathGraphLabelText('V', axisRightX + 7, axisBotY + 2, 'left', 18, axisColor, layerId, groupId, `${nowId}-lx`),
      createMathGraphLabelText('I_κορ', axisMidX - 7, ySat - 4, 'right', 14, axisColor, layerId, groupId, `${nowId}-likor`),
      createMathGraphLabelText('-V_0', xStop, axisBotY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-lv0`),
      createMathGraphLabelText('0', axisMidX + 8, axisBotY + 14, 'left', 14, axisColor, layerId, groupId, `${nowId}-l0`)
    );
    return { strokes, texts, groupId, kindLabel: 'Φωτοηλεκτρικό Ρεύμα - Τάση I(V) με Δυναμικό Αποκοπής -V_0' };
  }
  // - Photon Energy `E = h*f`, `E = h*c/λ`, de Broglie Wavelength `λ = h/p`, `λ = h/(m*u)`, Wien `λ_max = b/T`, Stefan-Boltzmann `P = σ*A*T^4`, Bohr `r_n = n^2*r_1`, `L_n = n*h/(2π)`, `u_n = u_1/n`:
  if (/^E=h\*?[fν]$|^E-f$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'E',
      xAxisLabel: 'f',
      curveKind: 'line-origin',
      kindLabel: 'Ενέργεια Φωτονίου E(f) = h·f',
    });
  }
  if (/^E=h\*?c\/λ$|^E-λ$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'E',
      xAxisLabel: 'λ',
      curveKind: 'hyperbola',
      kindLabel: 'Ενέργεια Φωτονίου E(λ) = h·c/λ',
    });
  }
  if (/^λ=h\/p$|^p=h\/λ$|^λ=h\/(?:\(?[mμ]\*?[uvυ]\)?)$|^λ-[puυv]$|^p-λ$/i.test(compact)) {
    const isP = /^p/i.test(compact);
    const xSym = isP ? 'λ' : /u|υ|v/i.test(compact) ? 'u' : 'p';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: isP ? 'p' : 'λ',
      xAxisLabel: xSym,
      curveKind: 'hyperbola',
      kindLabel: `Μήκος Κύματος de Broglie ${isP ? 'p(λ)' : `λ(${xSym})`}`,
    });
  }
  if (/^λ_?max=b\/T$|^λ_?max\*?T=b$|^λ_?max-T$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'λ_max',
      xAxisLabel: 'T',
      curveKind: 'hyperbola',
      kindLabel: 'Νόμος Μετατόπισης του Wien λ_max(T) = b/T',
    });
  }
  if (/^I-λ\(μ[εέ]λανσ[ωώ]μα\)$|^μ[εέ]λανσ[ωώ]μα$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'I',
      xAxisLabel: 'λ',
      curveKind: 'blackbody-planck',
      kindLabel: 'Ακτινοβολία Μέλανος Σώματος (Καμπύλη Planck) I(λ)',
    });
  }
  if (/^r_?n=(?:n\^2\*?r_?[10]|r_?[10]\*?n\^2)$|^r_?n-n$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'r_n',
      xAxisLabel: 'n',
      curveKind: 'parabola-up',
      kindLabel: 'Ακτίνα Τροχιάς Bohr r_n(n) = n²·r_1',
    });
  }
  if (/^L_?n=n\*?h\/\(?\s*2\*?π\s*\)?$|^L_?n-n$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'L_n',
      xAxisLabel: 'n',
      curveKind: 'line-origin',
      kindLabel: 'Στροφορμή Ηλεκτρονίου Bohr L_n(n) = n·h/(2π)',
    });
  }
  if (/^[uvυ]_?n=[uvυ]_?[10]\/n$|^[uvυ]_?n-n$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'u_n',
      xAxisLabel: 'n',
      curveKind: 'hyperbola',
      kindLabel: 'Ταχύτητα Ηλεκτρονίου Bohr u_n(n) = u_1/n',
    });
  }
  // - Nuclear Binding Energy per nucleon (`E_B/A - A`, `ενέργεια σύνδεσης`):
  if (/^E_?B\/A-A$|^εν[εέ]ργειασ[υύ]νδεσης$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'E_B/A',
      xAxisLabel: 'A',
      curveKind: 'nuclear-binding',
      kindLabel: 'Ενέργεια Σύνδεσης ανά Νουκλεόνιο E_B/A(A)',
    });
  }

  return null;
}
