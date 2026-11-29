import type { BezierPoint, StrokeObject, TextObject } from '../../types/note';
import {
  createMathGraphLabelText,
  normalizePhysicsEquationToCompact,
  parseWaveTwoVarFromCompact,
} from './mathEquationParserAndEvaluator';
import { tryBuildCurriculumGasAndPhysicsDiagram } from './curriculumGasAndPhysicsDiagrams';

export * from './mathEquationParserAndEvaluator';
export * from './curriculumGasAndPhysicsDiagrams';
export * from './cartesianMathGraphBuilder';
export * from './mathGraphDrawingAnimation';

/**
 * Specialized Greek Physics Oscillation & Curriculum Diagram Builder:
 * Recognizes and plots textbook oscillation, wave, kinematics, dynamics, gas, electricity,
 * magnetism, optics, and quantum diagrams (qualitative or quantitative) with blue dashed
 * amplitude/extrema projection lines and textbook axis/extrema labels.
 */
export function tryBuildOscillationDiagramStrokes(
  rawInput: string,
  centerX: number,
  centerY: number,
  width: number,
  height: number,
  curveColor: string,
  axisColor: string,
  layerId: string,
  waveMode?: 'snapshot-x' | 'oscillation-t'
): { strokes: StrokeObject[]; texts: TextObject[]; groupId: string; kindLabel: string } | null {
  if (!rawInput || !rawInput.trim()) return null;

  const compact = normalizePhysicsEquationToCompact(rawInput);
  if (!compact) return null;
  const groupId = `math-graph-grp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const nowId = `${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
  const halfW = Math.max(85, width / 2);
  const halfH = Math.max(85, height / 2);
  const blueGuide = '#2563eb';
  const strokes: StrokeObject[] = [];
  const texts: TextObject[] = [];

  const addDashedGuide = (x1: number, y1: number, x2: number, y2: number, idx: number) => {
    strokes.push({
      id: `st-${nowId}-gd-${idx}`,
      tool: 'pen',
      color: blueGuide,
      width: 2.0,
      opacity: 1,
      lineStyle: 'dashed',
      points: [
        { x: x1, y: y1, pressure: 0.7 },
        { x: x2, y: y2, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'wave-guide-top',
    });
  };

  const addRulerTick = (x1: number, y1: number, x2: number, y2: number, tag: string) => {
    strokes.push({
      id: `math-graph-lbl-${nowId}-${tag}`,
      tool: 'pen',
      color: axisColor,
      width: 1.35,
      opacity: 1,
      points: [
        { x: x1, y: y1, pressure: 0.7 },
        { x: x2, y: y2, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'line',
    });
  };

  // Helper for Non-Negative Energy Parabola Diagrams (K-u, U-x, K-x, E-x) where vertical axis starts near the bottom!
  const buildEnergyParabolaDiagram = (opts: {
    yAxisLabel: string;
    xAxisLabel: string;
    leftXLabel: string;
    rightXLabel: string;
    topYLabel: string;
    inverted?: boolean;
    alsoPlotComplement?: boolean;
    kindLabel: string;
  }) => {
    const axisY = centerY + halfH * 0.48;
    const axisTopY = centerY - halfH * 0.88;
    const axisBotY = axisY + 24;
    const xMaxPx = halfW * 0.68;
    const yPeakPx = axisY - (axisY - axisTopY) * 0.74;

    // 1. Horizontal axis (u or x)
    strokes.push({
      id: `st-${nowId}-axx`,
      tool: 'pen',
      color: axisColor,
      width: 2.5,
      opacity: 1,
      arrowEnd: true,
      points: [
        { x: centerX - halfW, y: axisY, pressure: 0.7 },
        { x: centerX + halfW, y: axisY, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'wave-axis-x',
    });

    // 2. Vertical axis (K or U or E)
    strokes.push({
      id: `st-${nowId}-axy`,
      tool: 'pen',
      color: axisColor,
      width: 2.5,
      opacity: 1,
      arrowEnd: true,
      points: [
        { x: centerX, y: axisBotY, pressure: 0.7 },
        { x: centerX, y: axisTopY, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'wave-axis-y',
    });

    // 3. Ruler-style thin ticks on axes + Axis tip labels (K at top-right of vertical arrow, u/x at right of horizontal arrow)
    addRulerTick(centerX - xMaxPx, axisY - 4.5, centerX - xMaxPx, axisY + 4.5, 'xtick-0');
    addRulerTick(centerX + xMaxPx, axisY - 4.5, centerX + xMaxPx, axisY + 4.5, 'xtick-1');
    addRulerTick(centerX - 4.5, yPeakPx, centerX + 4.5, yPeakPx, 'ytick-0');

    texts.push(
      createMathGraphLabelText(
        opts.yAxisLabel,
        centerX + 8,
        axisTopY + 8,
        'left',
        18,
        axisColor,
        layerId,
        groupId,
        `st-${nowId}-ly`
      )
    );
    texts.push(
      createMathGraphLabelText(
        opts.xAxisLabel,
        centerX + halfW + 8,
        axisY,
        'left',
        18,
        axisColor,
        layerId,
        groupId,
        `st-${nowId}-lx`
      )
    );

    // 4. Blue dashed projection box
    if (!opts.inverted) {
      // Left & right vertical dashed lines from (-xMax, 0) and (+xMax, 0) up to yPeakPx + top horizontal dashed line
      addDashedGuide(centerX - xMaxPx, axisY, centerX - xMaxPx, yPeakPx, 1);
      addDashedGuide(centerX + xMaxPx, axisY, centerX + xMaxPx, yPeakPx, 2);
      addDashedGuide(centerX - xMaxPx, yPeakPx, centerX + xMaxPx, yPeakPx, 3);
    } else {
      // Top horizontal dashed guide at K_max
      addDashedGuide(centerX - xMaxPx, yPeakPx, centerX + xMaxPx, yPeakPx, 1);
      addDashedGuide(centerX - xMaxPx, axisY, centerX - xMaxPx, yPeakPx, 2);
      addDashedGuide(centerX + xMaxPx, axisY, centerX + xMaxPx, yPeakPx, 3);
    }

    // 5. Parabola curve (upward for K-u and U-x; downward for K-x)
    const steps = 72;
    const curvePts: { x: number; y: number; pressure: number }[] = [];
    const ampH = axisY - yPeakPx;
    for (let i = 0; i <= steps; i++) {
      const uNorm = -1 + (2 * i) / steps;
      const px = centerX + uNorm * xMaxPx;
      const py = opts.inverted
        ? axisY - (1 - uNorm * uNorm) * ampH
        : axisY - uNorm * uNorm * ampH;
      curvePts.push({ x: px, y: py, pressure: 0.7 });
    }
    strokes.push({
      id: `st-${nowId}-crv-main`,
      tool: 'pen',
      color: curveColor,
      width: 2.8,
      opacity: 1,
      points: curvePts,
      layerId,
      groupId,
      isShape: false,
    });

    if (opts.alsoPlotComplement) {
      const compPts: { x: number; y: number; pressure: number }[] = [];
      for (let i = 0; i <= steps; i++) {
        const uNorm = -1 + (2 * i) / steps;
        const px = centerX + uNorm * xMaxPx;
        const py = axisY - (1 - uNorm * uNorm) * ampH;
        compPts.push({ x: px, y: py, pressure: 0.7 });
      }
      strokes.push({
        id: `st-${nowId}-crv-comp`,
        tool: 'pen',
        color: '#16a34a',
        width: 2.6,
        opacity: 1,
        points: compPts,
        layerId,
        groupId,
        isShape: false,
      });
    }

    // 6. Extrema labels: `-u_max` / `-A` on left, `+u_max` / `+A` on right, `K_max` / `U_max` below top dashed line
    texts.push(
      createMathGraphLabelText(
        opts.leftXLabel,
        centerX - xMaxPx,
        axisY + 17,
        'center',
        16,
        axisColor,
        layerId,
        groupId,
        `st-${nowId}-ll`
      )
    );
    texts.push(
      createMathGraphLabelText(
        opts.rightXLabel,
        centerX + xMaxPx,
        axisY + 17,
        'center',
        16,
        axisColor,
        layerId,
        groupId,
        `st-${nowId}-lr`
      )
    );
    texts.push(
      createMathGraphLabelText(
        opts.topYLabel,
        centerX + 8,
        opts.inverted ? yPeakPx - 14 : yPeakPx + 15,
        'left',
        16,
        axisColor,
        layerId,
        groupId,
        `st-${nowId}-lt`
      )
    );

    return { strokes, texts, groupId, kindLabel: opts.kindLabel };
  };

  // CASE 1: Kinetic Energy vs Velocity `K = 1/2 m u^2` or `K - u`
  const isKineticVelocity =
    /^(?:[KΚκ]|E_?[kKκ])(?:\([uvυ]\))?=(?:(?:\(?1\/2\)?|0\.5)\*?[mμM]?\*?[uvυ]\^2|[mμM]?\*?[uvυ]\^2\/2|[0-9.]*\*?[mμM]?\*?[uvυ]\^2)$/i.test(
      compact
    ) || /^[KΚκ]-[uvυ]$/i.test(compact);

  if (isKineticVelocity) {
    return buildEnergyParabolaDiagram({
      yAxisLabel: 'K',
      xAxisLabel: 'u',
      leftXLabel: '-u_max',
      rightXLabel: '+u_max',
      topYLabel: 'E, K_max',
      inverted: false,
      kindLabel: 'Κινητική Ενέργεια K(u)',
    });
  }

  // CASE 2: Potential Energy vs Displacement `U = 1/2 D x^2` or `U = 1/2 k x^2` or `U - x`
  const isPotentialDisplacement =
    /^(?:U|E_?[pU])(?:\([xχ]\))?=(?:(?:\(?1\/2\)?|0\.5)\*?[DkκΔδ]?\*?[xχ]\^2|[DkκΔδ]?\*?[xχ]\^2\/2|[0-9.]*\*?[DkκΔδ]?\*?[xχ]\^2)$/i.test(
      compact
    ) || /^U-[xχ]$/i.test(compact);

  if (isPotentialDisplacement) {
    return buildEnergyParabolaDiagram({
      yAxisLabel: 'U',
      xAxisLabel: 'x',
      leftXLabel: '-A',
      rightXLabel: '+A',
      topYLabel: 'E, U_max',
      inverted: false,
      kindLabel: 'Δυναμική Ενέργεια U(x)',
    });
  }

  // CASE 3: Kinetic Energy vs Displacement `K = E - 1/2 D x^2` or `K = 1/2 D (A^2 - x^2)` or `K - x`
  const isKineticDisplacement =
    /^K\s*=\s*(?:(?:E|K_?max)\s*-\s*(?:\(?1\/2\)?|0\.5)?\s*\*?\s*[Dkκ]?\s*\*?\s*[xχ]\^2|(?:\(?1\/2\)?|0\.5)?\s*\*?\s*[Dkκ]?\s*\*?\s*\(\s*A\^2\s*-\s*[xχ]\^2\s*\))$/i.test(
      compact
    ) || /^K\s*-\s*[xχ]$/i.test(compact);

  if (isKineticDisplacement) {
    return buildEnergyParabolaDiagram({
      yAxisLabel: 'K',
      xAxisLabel: 'x',
      leftXLabel: '-A',
      rightXLabel: '+A',
      topYLabel: 'E, K_max',
      inverted: true,
      kindLabel: 'Κινητική Ενέργεια K(x)',
    });
  }

  // CASE 3B: Potential Energy vs Velocity `U = E - 1/2 m u^2` or `U = 1/2 m (u_max^2 - u^2)` or `U - u`
  const isPotentialVelocity =
    /^U\s*=\s*(?:(?:E|U_?max)\s*-\s*(?:\(?1\/2\)?|0\.5)?\s*\*?\s*[mμM]?\s*\*?\s*[uvυ]\^2|(?:\(?1\/2\)?|0\.5)?\s*\*?\s*[mμM]?\s*\*?\s*\(\s*[uvυ]_?max\^2\s*-\s*[uvυ]\^2\s*\))$/i.test(
      compact
    ) || /^U\s*-\s*[uvυ]$/i.test(compact);

  if (isPotentialVelocity) {
    return buildEnergyParabolaDiagram({
      yAxisLabel: 'U',
      xAxisLabel: 'u',
      leftXLabel: '-u_max',
      rightXLabel: '+u_max',
      topYLabel: 'E, U_max',
      inverted: true,
      kindLabel: 'Δυναμική Ενέργεια U(u) = E - ½m·u²',
    });
  }

  // CASE 4: Combined Energy `E = K + U` or `E = 1/2 D A^2` or `E - x`
  const isTotalEnergy =
    /^E\s*=\s*(?:K\s*\+\s*U|U\s*\+\s*K|(?:\(?1\/2\)?|0\.5)\s*\*?\s*[Dkκ]\s*\*?\s*A\^2)$/i.test(
      compact
    ) || /^E\s*-\s*[xχ]$/i.test(compact);

  if (isTotalEnergy) {
    return buildEnergyParabolaDiagram({
      yAxisLabel: 'E',
      xAxisLabel: 'x',
      leftXLabel: '-A',
      rightXLabel: '+A',
      topYLabel: 'E',
      inverted: false,
      alsoPlotComplement: /K\s*\+\s*U|U\s*\+\s*K/i.test(compact),
      kindLabel: 'Ενέργεια Ταλάντωσης E(x)',
    });
  }

  // CASE 5: Restoring Force `ΣF = -D x` / `F = -k x` / `ΣF - x` OR Acceleration `a = -ω^2 x` / `a_y = -ω^2 y` / `a - x` / `a_y - y`
  const isForceDisplacement =
    /^(?:ΣF|F)\s*=\s*-\s*(?:[Dkκ]|[0-9.]+)\s*\*?\s*([xχy])$/i.test(compact) ||
    /^(?:ΣF|F)\s*-\s*([xχy])$/i.test(compact);
  const isAccelDisplacement =
    /^(?:[aα]_?y|[aα])\s*=\s*-\s*(?:ω\^2|\(?2\*?π\/T\)?\^2|[0-9.]+)\s*\*?\s*([xχy])$/i.test(compact) ||
    /^(?:[aα]_?y|[aα])\s*-\s*([xχy])$/i.test(compact);

  if (isForceDisplacement || isAccelDisplacement) {
    const isSigmaF = /ΣF/i.test(compact);
    const isAy = /^[aα]_?y/i.test(compact);
    const isYDisp = /y$/i.test(compact);
    const yAxisTitle = isForceDisplacement ? (isSigmaF ? 'ΣF' : 'F') : isAy ? 'a_y' : 'a';
    const xAxisTitle = isYDisp ? 'y' : 'x';
    const topValLabel = isForceDisplacement
      ? isSigmaF
        ? '+ΣF_max'
        : '+F_max'
      : '+a_max';
    const botValLabel = isForceDisplacement
      ? isSigmaF
        ? '-ΣF_max'
        : '-F_max'
      : '-a_max';
    const xMaxPx = halfW * 0.64;
    const yMaxPx = halfH * 0.64;

    // 1. Horizontal x/y-axis
    strokes.push({
      id: `st-${nowId}-axx`,
      tool: 'pen',
      color: axisColor,
      width: 2.5,
      opacity: 1,
      arrowEnd: true,
      points: [
        { x: centerX - halfW, y: centerY, pressure: 0.7 },
        { x: centerX + halfW, y: centerY, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'wave-axis-x',
    });

    // 2. Vertical ΣF / F / a axis
    strokes.push({
      id: `st-${nowId}-axy`,
      tool: 'pen',
      color: axisColor,
      width: 2.5,
      opacity: 1,
      arrowEnd: true,
      points: [
        { x: centerX, y: centerY + halfH, pressure: 0.7 },
        { x: centerX, y: centerY - halfH, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'wave-axis-y',
    });

    // 3. Axis tip labels as independent TextObjects ('neohellenic' / Ρέουσα)
    texts.push(
      createMathGraphLabelText(
        yAxisTitle,
        centerX + 8,
        centerY - halfH + 8,
        'left',
        18,
        axisColor,
        layerId,
        groupId,
        `${nowId}-ly`
      ),
      createMathGraphLabelText(
        xAxisTitle,
        centerX + halfW + 8,
        centerY + 2,
        'left',
        18,
        axisColor,
        layerId,
        groupId,
        `${nowId}-lx`
      )
    );

    // 4. 4 Blue dashed projection lines from (-A, +F_max) and (+A, -F_max) to axes + ruler ticks
    const pTL = { x: centerX - xMaxPx, y: centerY - yMaxPx };
    const pBR = { x: centerX + xMaxPx, y: centerY + yMaxPx };
    addDashedGuide(pTL.x, pTL.y, pTL.x, centerY, 1);
    addDashedGuide(pTL.x, pTL.y, centerX, pTL.y, 2);
    addDashedGuide(pBR.x, pBR.y, pBR.x, centerY, 3);
    addDashedGuide(pBR.x, pBR.y, centerX, pBR.y, 4);
    addRulerTick(pTL.x, centerY - 4.5, pTL.x, centerY + 4.5, 'xtick-l');
    addRulerTick(pBR.x, centerY - 4.5, pBR.x, centerY + 4.5, 'xtick-r');
    addRulerTick(centerX - 4.5, pTL.y, centerX + 4.5, pTL.y, 'ytick-t');
    addRulerTick(centerX - 4.5, pBR.y, centerX + 4.5, pBR.y, 'ytick-b');

    // 5. Red negative-slope straight line from (-A, +F_max) through (0,0) to (+A, -F_max)
    strokes.push({
      id: `st-${nowId}-crv-line`,
      tool: 'pen',
      color: curveColor,
      width: 3.0,
      opacity: 1,
      points: [
        { x: pTL.x, y: pTL.y, pressure: 0.7 },
        { x: pBR.x, y: pBR.y, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'line',
    });

    // 6. Labels: `-A` below -A, `+A` above +A, `+F_max` right of axis, `-F_max` left of axis
    texts.push(
      createMathGraphLabelText(
        '-A',
        centerX - xMaxPx,
        centerY + 15,
        'center',
        16,
        axisColor,
        layerId,
        groupId,
        `${nowId}-la1`
      ),
      createMathGraphLabelText(
        '+A',
        centerX + xMaxPx,
        centerY - 15,
        'center',
        16,
        axisColor,
        layerId,
        groupId,
        `${nowId}-la2`
      ),
      createMathGraphLabelText(
        topValLabel,
        centerX + 8,
        centerY - yMaxPx,
        'left',
        16,
        axisColor,
        layerId,
        groupId,
        `${nowId}-lf1`
      ),
      createMathGraphLabelText(
        botValLabel,
        centerX - 8,
        centerY + yMaxPx,
        'right',
        16,
        axisColor,
        layerId,
        groupId,
        `${nowId}-lf2`
      )
    );

    return {
      strokes,
      texts,
      groupId,
      kindLabel: isForceDisplacement ? `Διάγραμμα ${yAxisTitle}(${xAxisTitle})` : `Διάγραμμα ${yAxisTitle}(${xAxisTitle})`,
    };
  }

  // CASE 5B: Damped Oscillation (Φθίνουσα Ταλάντωση) `x = A_0 e^(-Λt) συν(ωt)` / `ημ(ωt)`
  // and Exponential Amplitude / Energy Decay `A = A_0 e^(-Λt)`, `E = E_0 e^(-2Λt)`
  // Note: Also accepts optional `*` after `συν`/`ημ`, Greek omicron `ο` in `A_ο`, Greek `χ` on LHS, and any exponent format on `e^(...)`.
  const dampedOscMatch = compact.match(
    /^(x|χ|y|ψ|u|υ|v|a|α|ΣF|F)(?:\([tτxχ]\))?=(-?)([a-zA-Zα-ωΑ-Ω0-9._*]*?)\*?(?:[eε]\^\(?-?[a-zA-Zα-ωΑ-Ω0-9.*/_+-]+?\)?|exp\(-?[a-zA-Zα-ωΑ-Ω0-9.*/_+-]+?\))\*?(ημιτ|ημ|sin|συνημ|συν|cos)\*?\(?(.*?)[tτxχ]([^)]*)\)?$/i
  );
  const dampedOscRevMatch = !dampedOscMatch
    ? compact.match(
        /^(x|χ|y|ψ|u|υ|v|a|α|ΣF|F)(?:\([tτxχ]\))?=(-?)([a-zA-Zα-ωΑ-Ω0-9._*]*?)\*?(ημιτ|ημ|sin|συνημ|συν|cos)\*?\(?(.*?)[tτxχ]([^)]*)\)?\*?(?:[eε]\^\(?-?[a-zA-Zα-ωΑ-Ω0-9.*/_+-]+?\)?|exp\(-?[a-zA-Zα-ωΑ-Ω0-9.*/_+-]+?\))$/i
      )
    : null;

  if (dampedOscMatch || dampedOscRevMatch) {
    const m = (dampedOscMatch || dampedOscRevMatch)!;
    const rawVar = m[1].trim();
    const yVar =
      /^(?:u|υ|v)$/i.test(rawVar)
        ? 'u'
        : /^(?:a|α)$/i.test(rawVar)
        ? 'a'
        : /^ΣF$/i.test(rawVar)
        ? 'ΣF'
        : /^F$/i.test(rawVar)
        ? 'F'
        : /^y$/i.test(rawVar)
        ? 'y'
        : 'x';

    const isNeg = m[2] === '-';
    const ampStr = (m[3] || '').replace(/\*/g, '');
    const numAmp = /^(?:[0-9.]+|(?:[0-9.]+)?π(?:\^[0-9]+)?)$/.test(ampStr) ? ampStr : '';
    const trig = m[4].toLowerCase();
    const baseIsCos = trig === 'συν' || trig === 'συνημ' || trig === 'cos';
    const baseSign = isNeg ? -1 : 1;

    let phaseRad = 0;
    const rawPhase = (m[6] || '').replace(/[()\s{}]/g, '');
    if (rawPhase) {
      const phasePiMatch = rawPhase.match(/^([+-])(?:([0-9.]+)\*?)?π(?:\/([0-9.]+))?$/);
      if (phasePiMatch) {
        const sgn = phasePiMatch[1] === '-' ? -1 : 1;
        const pNum = phasePiMatch[2] ? parseFloat(phasePiMatch[2]) : 1;
        const pDen = phasePiMatch[3] ? parseFloat(phasePiMatch[3]) : 1;
        phaseRad = sgn * (pNum / Math.max(1e-6, pDen)) * Math.PI;
      } else {
        const parsedPhase = parseFloat(rawPhase);
        if (Number.isFinite(parsedPhase)) {
          phaseRad = parsedPhase;
        }
      }
    }

    const hasSubZero = /_?0|_?o/i.test(ampStr) || !ampStr || /^A_?0$/i.test(ampStr);
    const baseSym =
      yVar === 'u'
        ? 'u_0'
        : yVar === 'a'
        ? 'a_0'
        : yVar === 'ΣF'
        ? 'ΣF_0'
        : yVar === 'F'
        ? 'F_0'
        : hasSubZero
        ? 'A_0'
        : 'A';
    const posLabel = numAmp ? `+${numAmp}` : `+${baseSym}`;
    const negLabel = numAmp ? `-${numAmp}` : `-${baseSym}`;

    const axisLeftX = centerX - halfW * 0.74;
    const axisRightX = centerX + halfW * 0.92;
    const ampPx = halfH * 0.68;
    const waveW = axisRightX - axisLeftX - 16;
    const decayRate = 1.75; // Decays to ~17% across 3.25 periods

    // 1. Vertical axis on left
    strokes.push({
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
    });

    // 2. Horizontal t-axis from axisLeftX to axisRightX
    strokes.push({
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
    });

    // 3. Upper & Lower Exponentially Decaying Blue Dashed Envelope Curves (+A_0 e^(-Λt) & -A_0 e^(-Λt))
    const envSteps = 64;
    const topEnvPts: { x: number; y: number; pressure: number }[] = [];
    const botEnvPts: { x: number; y: number; pressure: number }[] = [];
    for (let i = 0; i <= envSteps; i++) {
      const u = i / envSteps;
      const envAmp = ampPx * Math.exp(-decayRate * u);
      const px = axisLeftX + u * waveW;
      topEnvPts.push({ x: px, y: centerY - envAmp, pressure: 0.65 });
      botEnvPts.push({ x: px, y: centerY + envAmp, pressure: 0.65 });
    }
    strokes.push(
      {
        id: `st-${nowId}-gd-top`,
        tool: 'pen',
        color: blueGuide,
        width: 1.9,
        opacity: 0.95,
        lineStyle: 'dashed',
        points: topEnvPts,
        layerId,
        groupId,
        isShape: false,
      },
      {
        id: `st-${nowId}-gd-bot`,
        tool: 'pen',
        color: blueGuide,
        width: 1.9,
        opacity: 0.95,
        lineStyle: 'dashed',
        points: botEnvPts,
        layerId,
        groupId,
        isShape: false,
      }
    );

    addRulerTick(axisLeftX - 4.5, centerY - ampPx, axisLeftX + 4.5, centerY - ampPx, 'ytick-p');
    addRulerTick(axisLeftX - 4.5, centerY + ampPx, axisLeftX + 4.5, centerY + ampPx, 'ytick-n');

    // 4. Damped oscillating wave curve (3.25 periods inside the decaying envelope)
    const steps = 160;
    const wavePts: { x: number; y: number; pressure: number }[] = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const theta = u * Math.PI * 6.5; // 3.25 periods
      const env = Math.exp(-decayRate * u);
      const osc = baseSign * (baseIsCos ? Math.cos(theta + phaseRad) : Math.sin(theta + phaseRad));
      wavePts.push({
        x: axisLeftX + u * waveW,
        y: centerY - env * osc * ampPx,
        pressure: 0.7,
      });
    }
    strokes.push({
      id: `st-${nowId}-crv-wave`,
      tool: 'pen',
      color: curveColor,
      width: 2.8,
      opacity: 1,
      points: wavePts,
      layerId,
      groupId,
      isShape: false,
    });

    // 5. Labels: yVar at top, t at right, +A_0 and -A_0 to the left of vertical axis
    texts.push(
      createMathGraphLabelText(
        yVar,
        axisLeftX + 8,
        centerY - halfH * 0.9 + 6,
        'left',
        18,
        axisColor,
        layerId,
        groupId,
        `${nowId}-ly`
      ),
      createMathGraphLabelText(
        't',
        axisRightX + 7,
        centerY + 2,
        'left',
        18,
        axisColor,
        layerId,
        groupId,
        `${nowId}-lx`
      ),
      createMathGraphLabelText(
        posLabel,
        axisLeftX - 7,
        centerY - ampPx,
        'right',
        15,
        axisColor,
        layerId,
        groupId,
        `${nowId}-lp`
      ),
      createMathGraphLabelText(
        negLabel,
        axisLeftX - 7,
        centerY + ampPx,
        'right',
        15,
        axisColor,
        layerId,
        groupId,
        `${nowId}-ln`
      )
    );

    return {
      strokes,
      texts,
      groupId,
      kindLabel: `Διάγραμμα Φθίνουσας Ταλάντωσης ${yVar}(t)`,
    };
  }

  // CASE 5C: Damped Oscillation Amplitude/Energy Decay `A = A_0 e^(-Λt)`, `E = E_0 e^(-2Λt)` & Physics Exponential Decay `N = N_0 e^(-λt)`, `I = I_0 e^(-t/τ)`, `Q = Q_0 e^(-t/RC)`
  const ampDecayMatch = compact.match(
    /^(A|E|N|m|I|Q|q)(?:\([tτ]\))?=([0-9.]+|[AENmIQq]_?[0oO])?\*?(?:e\^\(?-[a-zA-Zα-ωΑ-Ω0-9.*/_+]*[tτ][a-zA-Zα-ωΑ-Ω0-9.*/_+]*\)?|exp\(-[a-zA-Zα-ωΑ-Ω0-9.*/_+]*[tτ][a-zA-Zα-ωΑ-Ω0-9.*/_+]*\))$/i
  );
  if (ampDecayMatch) {
    const rawLhs = ampDecayMatch[1];
    const yVar = /^[eE]$/.test(rawLhs)
      ? 'E'
      : /^[nN]$/.test(rawLhs)
      ? 'N'
      : /^[mM]$/.test(rawLhs)
      ? 'm'
      : /^[iI]$/.test(rawLhs)
      ? 'I'
      : /^[qQ]$/.test(rawLhs)
      ? rawLhs
      : 'A';
    const rawInit = (ampDecayMatch[2] || '').replace(/\*/g, '');
    const initLabel = /^[0-9.]+$/.test(rawInit) ? rawInit : `${yVar}_0`;

    const axisLeftX = centerX - halfW * 0.72;
    const axisRightX = centerX + halfW * 0.9;
    const axisBottomY = centerY + halfH * 0.62;
    const axisTopY = centerY - halfH * 0.85;
    const startY = centerY - halfH * 0.56;
    const ampH = axisBottomY - startY;
    const curveW = axisRightX - axisLeftX - 18;

    strokes.push(
      {
        id: `st-${nowId}-axy`,
        tool: 'pen',
        color: axisColor,
        width: 2.5,
        opacity: 1,
        arrowEnd: true,
        points: [
          { x: axisLeftX, y: axisBottomY + 14, pressure: 0.7 },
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
          { x: axisLeftX - 14, y: axisBottomY, pressure: 0.7 },
          { x: axisRightX, y: axisBottomY, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-axis-x',
      }
    );

    addRulerTick(axisLeftX - 4.5, startY, axisLeftX + 4.5, startY, 'ytick-a0');

    const decayPts: { x: number; y: number; pressure: number }[] = [];
    const steps = 72;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      decayPts.push({
        x: axisLeftX + u * curveW,
        y: axisBottomY - ampH * Math.exp(-2.8 * u),
        pressure: 0.7,
      });
    }
    strokes.push({
      id: `st-${nowId}-crv-decay`,
      tool: 'pen',
      color: curveColor,
      width: 2.8,
      opacity: 1,
      points: decayPts,
      layerId,
      groupId,
      isShape: false,
    });

    texts.push(
      createMathGraphLabelText(
        yVar,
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
        't',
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
        initLabel,
        axisLeftX - 7,
        startY,
        'right',
        15,
        axisColor,
        layerId,
        groupId,
        `${nowId}-la0`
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

    return {
      strokes,
      texts,
      groupId,
      kindLabel: `Διάγραμμα Φθίνουσας Ταλάντωσης ${yVar}(t)`,
    };
  }

  // CASE 6W: Two-Variable Wave Equations in (x, t):
  // `y = A ημ(2πt/T - 2πx/λ)`, `y = A ημ(2π(t/T - x/λ))`, `y = A ημ(ωt - kx)`,
  // `u = u_max συν(2πt/T - 2πx/λ)`, `u_y = ωA συν(2π(t/T - x/λ))`,
  // `a = -a_max ημ(2πt/T - 2πx/λ)`, `a_y = -ω²A ημ(2π(t/T - x/λ))`,
  // Standing Wave `y = 2A συν(2πx/λ) ημ(2πt/T)` & Wave Phase `φ = 2π(t/T - x/λ)`
  const waveXT = parseWaveTwoVarFromCompact(compact);
  if (waveXT) {
    const mode: 'snapshot-x' | 'oscillation-t' = waveMode || waveXT.forcedMode || 'snapshot-x';
    const axisLeftX = centerX - halfW * 0.72;
    const axisRightX = centerX + halfW * 0.92;
    const ampPx = halfH * 0.62;
    const waveW = axisRightX - axisLeftX - 18;

    // Special case: Wave Phase φ(x, t) = 2π(t/T - x/λ)
    if (waveXT.yVar === 'φ') {
      const axisBottomY = centerY + halfH * 0.58;
      const axisTopY = centerY - halfH * 0.86;
      const plotW = axisRightX - axisLeftX - 20;
      const plotH = axisBottomY - axisTopY - 20;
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
      if (mode === 'snapshot-x') {
        const startY = axisBottomY - plotH * 0.78;
        const endX = axisLeftX + plotW * 0.82;
        strokes.push({
          id: `st-${nowId}-crv-phix`,
          tool: 'pen',
          color: curveColor,
          width: 2.8,
          opacity: 1,
          points: [
            { x: axisLeftX, y: startY, pressure: 0.7 },
            { x: endX, y: axisBottomY, pressure: 0.7 },
          ],
          layerId,
          groupId,
          isShape: true,
          shapeType: 'line',
        });
        addRulerTick(axisLeftX - 4.5, startY, axisLeftX + 4.5, startY, 'ytick-ph0');
        addRulerTick(endX, axisBottomY - 4.5, endX, axisBottomY + 4.5, 'xtick-x1');
        texts.push(
          createMathGraphLabelText('φ', axisLeftX + 8, axisTopY + 6, 'left', 18, axisColor, layerId, groupId, `${nowId}-ly`),
          createMathGraphLabelText('x', axisRightX + 7, axisBottomY + 2, 'left', 18, axisColor, layerId, groupId, `${nowId}-lx`),
          createMathGraphLabelText('2πt_1/T', axisLeftX - 7, startY, 'right', 14, axisColor, layerId, groupId, `${nowId}-lph0`),
          createMathGraphLabelText('x_1 = u·t_1', endX, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-lx1`),
          createMathGraphLabelText('t = t_1 = σταθ.', axisLeftX + plotW * 0.54, axisTopY + 18, 'left', 14, axisColor, layerId, groupId, `${nowId}-lnote`)
        );
        return { strokes, texts, groupId, kindLabel: 'Φάση Κύματος φ(x) (t = σταθ.)' };
      } else {
        const xTaf = axisLeftX + plotW * 0.30;
        const endX = axisLeftX + plotW * 0.88;
        const endY = axisBottomY - plotH * 0.82;
        strokes.push({
          id: `st-${nowId}-crv-phit`,
          tool: 'pen',
          color: curveColor,
          width: 2.8,
          opacity: 1,
          points: [
            { x: xTaf, y: axisBottomY, pressure: 0.7 },
            { x: endX, y: endY, pressure: 0.7 },
          ],
          layerId,
          groupId,
          isShape: true,
          shapeType: 'line',
        });
        addRulerTick(xTaf, axisBottomY - 4.5, xTaf, axisBottomY + 4.5, 'xtick-taf');
        texts.push(
          createMathGraphLabelText('φ', axisLeftX + 8, axisTopY + 6, 'left', 18, axisColor, layerId, groupId, `${nowId}-ly`),
          createMathGraphLabelText('t', axisRightX + 7, axisBottomY + 2, 'left', 18, axisColor, layerId, groupId, `${nowId}-lx`),
          createMathGraphLabelText('t_αφ = x/u', xTaf, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-ltaf`),
          createMathGraphLabelText('x = σταθ.', axisLeftX + plotW * 0.58, axisTopY + 18, 'left', 14, axisColor, layerId, groupId, `${nowId}-lnote`)
        );
        return { strokes, texts, groupId, kindLabel: 'Φάση Κύματος φ(t) (x = σταθ., t ≥ t_αφ = x/u)' };
      }
    }

    // Standard Wave Quantities: y(x,t), u(x,t) / u_y(x,t), a(x,t) / a_y(x,t)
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

    const baseAmpSym =
      waveXT.yVar === 'u' || waveXT.yVar === 'u_y'
        ? 'u_max'
        : waveXT.yVar === 'a' || waveXT.yVar === 'a_y'
        ? 'a_max'
        : 'A';

    if (mode === 'snapshot-x') {
      const posLabel = waveXT.numAmp
        ? `+${waveXT.numAmp}`
        : waveXT.isStanding
        ? `+2${baseAmpSym}`
        : `+${baseAmpSym}`;
      const negLabel = waveXT.numAmp
        ? `-${waveXT.numAmp}`
        : waveXT.isStanding
        ? `-2${baseAmpSym}`
        : `-${baseAmpSym}`;

      const frontW = waveXT.isStanding ? waveW : waveW * 0.86;
      const wavePts: { x: number; y: number; pressure: number }[] = [];
      const steps = 96;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const theta = u * Math.PI * 3; // 1.5 wavelengths (up to x_1 = 1.5λ)
        const val =
          (waveXT.isNeg ? -1 : 1) * (waveXT.isCos ? Math.cos(theta) : Math.sin(theta));
        wavePts.push({
          x: axisLeftX + u * frontW,
          y: centerY - val * ampPx,
          pressure: 0.7,
        });
      }
      // For travelling wave: beyond wavefront x_1 = u·t_1 = 1.5λ, medium is undisturbed (μ = 0)
      if (!waveXT.isStanding) {
        if (waveXT.isCos) {
          addDashedGuide(
            axisLeftX + frontW,
            wavePts[wavePts.length - 1].y,
            axisLeftX + frontW,
            centerY,
            3
          );
        }
        strokes.push({
          id: `st-${nowId}-crv-xrest`,
          tool: 'pen',
          color: curveColor,
          width: 2.8,
          opacity: 1,
          points: [
            { x: axisLeftX + frontW, y: centerY, pressure: 0.7 },
            { x: axisLeftX + waveW, y: centerY, pressure: 0.7 },
          ],
          layerId,
          groupId,
          isShape: true,
          shapeType: 'line',
        });
      } else {
        // Standing wave opposite-phase dashed profile
        const oppPts: { x: number; y: number; pressure: number }[] = [];
        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          const theta = u * Math.PI * 3;
          const val =
            -(waveXT.isNeg ? -1 : 1) * (waveXT.isCos ? Math.cos(theta) : Math.sin(theta));
          oppPts.push({
            x: axisLeftX + u * frontW,
            y: centerY - val * ampPx,
            pressure: 0.65,
          });
        }
        strokes.push({
          id: `st-${nowId}-gd-st-opp`,
          tool: 'pen',
          color: blueGuide,
          width: 1.8,
          opacity: 0.85,
          lineStyle: 'dashed',
          points: oppPts,
          layerId,
          groupId,
          isShape: false,
        });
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

      const xHalfL = axisLeftX + (1 / 3) * frontW;
      const xOneL = axisLeftX + (2 / 3) * frontW;
      const xThreeHalfL = axisLeftX + frontW;
      addRulerTick(xHalfL, centerY - 4.5, xHalfL, centerY + 4.5, 'xtick-lh');
      addRulerTick(xOneL, centerY - 4.5, xOneL, centerY + 4.5, 'xtick-l1');
      addRulerTick(xThreeHalfL, centerY - 4.5, xThreeHalfL, centerY + 4.5, 'xtick-l15');

      texts.push(
        createMathGraphLabelText(waveXT.yVar, axisLeftX + 8, centerY - halfH * 0.9 + 6, 'left', 18, axisColor, layerId, groupId, `${nowId}-ly`),
        createMathGraphLabelText('x', axisRightX + 7, centerY + 2, 'left', 18, axisColor, layerId, groupId, `${nowId}-lx`),
        createMathGraphLabelText(posLabel, axisLeftX - 7, centerY - ampPx, 'right', 15, axisColor, layerId, groupId, `${nowId}-lp`),
        createMathGraphLabelText(negLabel, axisLeftX - 7, centerY + ampPx, 'right', 15, axisColor, layerId, groupId, `${nowId}-ln`),
        createMathGraphLabelText('λ/2', xHalfL - 6, centerY + 15, 'center', 14, axisColor, layerId, groupId, `${nowId}-llh`),
        createMathGraphLabelText('λ', xOneL + 5, centerY + 15, 'center', 14, axisColor, layerId, groupId, `${nowId}-ll1`),
        createMathGraphLabelText('1.5λ', xThreeHalfL - 4, centerY + 15, 'center', 14, axisColor, layerId, groupId, `${nowId}-ll15`),
        createMathGraphLabelText('t = σταθ.', axisRightX - 6, centerY - halfH * 0.84, 'right', 13, axisColor, layerId, groupId, `${nowId}-ltnote`)
      );

      return {
        strokes,
        texts,
        groupId,
        kindLabel: `Στιγμιότυπο Κύματος ${waveXT.yVar}(x) (t = σταθ.)`,
      };
    } else {
      // mode === 'oscillation-t': Διάγραμμα Ταλάντωσης Σημείου μ = f(t) με x = σταθ.
      // Ξεκινάει από t = t_αφ = x/u και μετά (ακίνητο μ = 0 για 0 ≤ t < t_αφ)!
      const posLabel = waveXT.numAmp
        ? `+${waveXT.numAmp}`
        : waveXT.isStanding
        ? `+${baseAmpSym}'`
        : `+${baseAmpSym}`;
      const negLabel = waveXT.numAmp
        ? `-${waveXT.numAmp}`
        : waveXT.isStanding
        ? `-${baseAmpSym}'`
        : `-${baseAmpSym}`;

      const tafRatio = waveXT.isStanding ? 0 : 0.24;
      const xTaf = axisLeftX + tafRatio * waveW;
      const oscW = waveW - tafRatio * waveW;

      // 1. Undisturbed flat segment on t-axis from t = 0 to t = t_αφ = x/u
      if (!waveXT.isStanding) {
        strokes.push({
          id: `st-${nowId}-crv-trest`,
          tool: 'pen',
          color: curveColor,
          width: 3.0,
          opacity: 1,
          points: [
            { x: axisLeftX, y: centerY, pressure: 0.7 },
            { x: xTaf, y: centerY, pressure: 0.7 },
          ],
          layerId,
          groupId,
          isShape: true,
          shapeType: 'line',
        });
      }

      // 2. Harmonic oscillation starting at t = t_αφ = x/u over 1.5 periods
      const wavePts: { x: number; y: number; pressure: number }[] = [];
      const steps = 96;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const theta = u * Math.PI * 3; // 1.5 periods after t_αφ
        const val =
          (waveXT.isNeg ? -1 : 1) * (waveXT.isCos ? Math.cos(theta) : Math.sin(theta));
        wavePts.push({
          x: xTaf + u * oscW,
          y: centerY - val * ampPx,
          pressure: 0.7,
        });
      }
      if (!waveXT.isStanding && waveXT.isCos) {
        addDashedGuide(xTaf, centerY, xTaf, wavePts[0].y, 3);
      }

      strokes.push({
        id: `st-${nowId}-crv-twave`,
        tool: 'pen',
        color: curveColor,
        width: 2.8,
        opacity: 1,
        points: wavePts,
        layerId,
        groupId,
        isShape: false,
      });

      const xHalfT = xTaf + (1 / 3) * oscW;
      const xOneT = xTaf + (2 / 3) * oscW;
      const xThreeHalfT = xTaf + oscW;
      if (!waveXT.isStanding) {
        addRulerTick(xTaf, centerY - 4.5, xTaf, centerY + 4.5, 'xtick-taf');
      }
      addRulerTick(xHalfT, centerY - 4.5, xHalfT, centerY + 4.5, 'xtick-th');
      addRulerTick(xOneT, centerY - 4.5, xOneT, centerY + 4.5, 'xtick-t1');
      addRulerTick(xThreeHalfT, centerY - 4.5, xThreeHalfT, centerY + 4.5, 'xtick-t15');

      texts.push(
        createMathGraphLabelText(waveXT.yVar, axisLeftX + 8, centerY - halfH * 0.9 + 6, 'left', 18, axisColor, layerId, groupId, `${nowId}-ly`),
        createMathGraphLabelText('t', axisRightX + 7, centerY + 2, 'left', 18, axisColor, layerId, groupId, `${nowId}-lx`),
        createMathGraphLabelText(posLabel, axisLeftX - 7, centerY - ampPx, 'right', 15, axisColor, layerId, groupId, `${nowId}-lp`),
        createMathGraphLabelText(negLabel, axisLeftX - 7, centerY + ampPx, 'right', 15, axisColor, layerId, groupId, `${nowId}-ln`),
        createMathGraphLabelText(
          waveXT.isStanding ? 'x = σταθ.' : 'x = σταθ. (t_αφ = x/u)',
          axisRightX - 6,
          centerY - halfH * 0.84,
          'right',
          13,
          axisColor,
          layerId,
          groupId,
          `${nowId}-lxnote`
        )
      );

      if (!waveXT.isStanding) {
        texts.push(
          createMathGraphLabelText('t_αφ = x/u', xTaf - 2, centerY + 16, 'center', 13, axisColor, layerId, groupId, `${nowId}-ltaf`),
          createMathGraphLabelText('t_αφ+T', xOneT + 4, centerY + 16, 'center', 13, axisColor, layerId, groupId, `${nowId}-lt1`)
        );
      } else {
        texts.push(
          createMathGraphLabelText('T/2', xHalfT - 6, centerY + 15, 'center', 14, axisColor, layerId, groupId, `${nowId}-lth`),
          createMathGraphLabelText('T', xOneT + 5, centerY + 15, 'center', 14, axisColor, layerId, groupId, `${nowId}-lt1`),
          createMathGraphLabelText('1.5T', xThreeHalfT - 6, centerY + 15, 'center', 14, axisColor, layerId, groupId, `${nowId}-lt15`)
        );
      }

      return {
        strokes,
        texts,
        groupId,
        kindLabel: `Διάγραμμα Ταλάντωσης Σημείου ${waveXT.yVar}(t) (x = σταθ., από t_αφ = x/u)`,
      };
    }
  }

  // CASE 6: Time Oscillation & AC / Induction Diagrams `x(t)`, `y(t)`, `u(t)`, `a(t)`, `ΣF(t)`, `Φ(t)`, `E_επ(t)`, `i(t)`, `V(t)` (including initial phase φ_0)
  const timeOscMatch = compact.match(
    /^(x|y|u_?y|υ_?y|v_?y|u|υ|v|a_?y|α_?y|a|α|ΣF|F|Φ|E_?επ|I|i|V)\s*(?:\(\s*t\s*\))?\s*=\s*(-?)\s*((?:[0-9.]+\*?)?π(?:\^[0-9]+)?|[0-9.]+|A|[uvυ]_?max|[aα]_?max|ΣF_?max|F_?max|Φ_?max|B\*?A|N\*?B\*?A|E_?max|V_?max|I_?max|ω\*?A|ω\^2\*?A)?\s*\*?\s*(ημιτ|ημ|sin|συνημ|συν|cos)\s*\(?(.*?)[tτ]([^)]*)\)?$/i
  );
  const shorthandTimeMatch = compact.match(/^(x|y|u_?y|u|υ|v|a_?y|a|α|ΣF|F|Φ|E_?επ)\s*-\s*t$/i);

  if (timeOscMatch || shorthandTimeMatch) {
    const rawVar = (timeOscMatch ? timeOscMatch[1] : shorthandTimeMatch![1]).trim();
    const yVar =
      /^(?:u_?y|υ_?y|v_?y)$/i.test(rawVar)
        ? 'u_y'
        : /^(?:u|υ|v)$/i.test(rawVar)
        ? 'u'
        : /^(?:a_?y|α_?y)$/i.test(rawVar)
        ? 'a_y'
        : /^(?:a|α)$/i.test(rawVar)
        ? 'a'
        : /^y$/i.test(rawVar)
        ? 'y'
        : /^ΣF$/i.test(rawVar)
        ? 'ΣF'
        : /^F$/i.test(rawVar)
        ? 'F'
        : /^Φ$/i.test(rawVar)
        ? 'Φ'
        : /^E_?επ$/i.test(rawVar)
        ? 'E_επ'
        : /^I|i$/i.test(rawVar)
        ? 'i'
        : /^V$/i.test(rawVar)
        ? 'V'
        : 'x';

    let waveKind: 'sin' | 'cos' | '-sin' | '-cos' =
      yVar === 'u' || yVar === 'Φ'
        ? 'cos'
        : yVar === 'a' || yVar === 'ΣF' || yVar === 'F'
        ? '-sin'
        : 'sin';
    let baseIsCos = waveKind === 'cos';
    let baseSign = waveKind === '-sin' ? -1 : 1;
    let phaseRad = 0;

    let numAmp = '';
    let halfPeriodLabel = 'T/2';
    let periodLabel = '1T';
    let threeHalfPeriodLabel = '1.5T';
    if (timeOscMatch) {
      const isNeg = timeOscMatch[2] === '-';
      const ampStr = (timeOscMatch[3] || '').replace(/\*/g, '');
      if (/^(?:[0-9.]+|(?:[0-9.]+)?π(?:\^[0-9]+)?)$/.test(ampStr)) {
        numAmp = ampStr;
      }
      const trig = timeOscMatch[4].toLowerCase();
      const isCos = trig === 'συν' || trig === 'συνημ' || trig === 'cos';
      baseIsCos = isCos;
      baseSign = isNeg ? -1 : 1;

      // Parse optional initial phase φ_0 after `t` (e.g. `+π/2`, `+(π)/(2)`, `-π/2`, `+π`, `+3*π/2`, `+π/6`)
      const rawPhase = (timeOscMatch[6] || '').replace(/[()\s{}]/g, '');
      if (rawPhase) {
        const phasePiMatch = rawPhase.match(/^([+-])(?:([0-9.]+)\*?)?π(?:\/([0-9.]+))?$/);
        if (phasePiMatch) {
          const sgn = phasePiMatch[1] === '-' ? -1 : 1;
          const pNum = phasePiMatch[2] ? parseFloat(phasePiMatch[2]) : 1;
          const pDen = phasePiMatch[3] ? parseFloat(phasePiMatch[3]) : 1;
          phaseRad = sgn * (pNum / Math.max(1e-6, pDen)) * Math.PI;
        } else {
          const parsedPhase = parseFloat(rawPhase);
          if (Number.isFinite(parsedPhase)) {
            phaseRad = parsedPhase;
          }
        }
      }

      // Determine effective waveKind ('sin' | 'cos' | '-sin' | '-cos') after applying phase shift φ_0
      // e.g. for `u = u_max συν(ωt + π/2)`, cos(θ + π/2) = -sin(θ) -> effective waveKind is '-sin'!
      const v0 = baseSign * (baseIsCos ? Math.cos(phaseRad) : Math.sin(phaseRad));
      const dv0 = baseSign * (baseIsCos ? -Math.sin(phaseRad) : Math.cos(phaseRad));
      if (Math.abs(v0) >= 0.7) {
        waveKind = v0 >= 0 ? 'cos' : '-cos';
      } else {
        waveKind = dv0 >= 0 ? 'sin' : '-sin';
      }

      // Parse angular frequency ω multiplying `t` inside trig argument to determine quantitative vs qualitative period T = 2π/ω
      const rawOmega = (timeOscMatch[5] || '')
        .replace(/^[(*\s]+|[)*\s]+$/g, '')
        .trim();
      const gcdInt = (a: number, b: number): number => {
        let x = Math.abs(Math.round(a));
        let y = Math.abs(Math.round(b));
        while (y > 0) {
          const r = x % y;
          x = y;
          y = r;
        }
        return Math.max(1, x);
      };
      const formatPiFraction = (numInt: number, denInt: number): string => {
        const g = gcdInt(numInt, denInt);
        const pRed = Math.round(numInt / g);
        const qRed = Math.round(denInt / g);
        if (qRed === 1) {
          return pRed === 1 ? 'π' : `${pRed}π`;
        }
        return `${pRed === 1 ? 'π' : `${pRed}π`}/${qRed}`;
      };
      if (rawOmega && !/[ωfT]/i.test(rawOmega)) {
        const piMatch = rawOmega.match(/^([0-9.]+)?\s*\*?\s*π(?:\s*\/\s*([0-9.]+))?$/);
        const pureNumMatch = rawOmega.match(/^([0-9.]+)(?:\s*\/\s*([0-9.]+))?$/);
        if (piMatch) {
          const num = piMatch[1] ? parseFloat(piMatch[1]) : 1;
          const den = piMatch[2] ? parseFloat(piMatch[2]) : 1;
          const k = num / Math.max(1e-6, den); // ω = k * π => T = 2 / k
          if (k > 0) {
            const fullT = 2 / k;
            halfPeriodLabel = String(+(0.5 * fullT).toFixed(2));
            periodLabel = String(+fullT.toFixed(2));
            threeHalfPeriodLabel = String(+(1.5 * fullT).toFixed(2));
          }
        } else if (pureNumMatch) {
          const num = parseFloat(pureNumMatch[1]);
          const den = pureNumMatch[2] ? parseFloat(pureNumMatch[2]) : 1;
          const omegaVal = num / Math.max(1e-6, den); // ω = omegaVal => T = 2π / omegaVal (keep π symbolically!)
          if (omegaVal > 0) {
            if (
              Math.abs(num - Math.round(num)) < 1e-4 &&
              Math.abs(den - Math.round(den)) < 1e-4
            ) {
              const nInt = Math.round(num);
              const dInt = Math.round(den);
              halfPeriodLabel = formatPiFraction(1 * dInt, nInt);
              periodLabel = formatPiFraction(2 * dInt, nInt);
              threeHalfPeriodLabel = formatPiFraction(3 * dInt, nInt);
            } else {
              const ratioToPi = 2 / omegaVal;
              halfPeriodLabel = `${+(0.5 * ratioToPi).toFixed(2)}π`;
              periodLabel = `${+ratioToPi.toFixed(2)}π`;
              threeHalfPeriodLabel = `${+(1.5 * ratioToPi).toFixed(2)}π`;
            }
          }
        }
      } else if (!rawOmega && numAmp) {
        // e.g. u = 10 συν(t) where ω = 1 => T = 2π
        halfPeriodLabel = 'π';
        periodLabel = '2π';
        threeHalfPeriodLabel = '3π';
      }
    }

    const posLabel = numAmp
      ? `+${numAmp}`
      : yVar === 'x'
      ? '+A'
      : yVar === 'u'
      ? '+u_max'
      : yVar === 'a'
      ? '+a_max'
      : yVar === 'ΣF'
      ? '+ΣF_max'
      : yVar === 'Φ'
      ? '+Φ_max'
      : yVar === 'E_επ'
      ? '+E_max'
      : yVar === 'i'
      ? '+I_max'
      : yVar === 'V'
      ? '+V_max'
      : '+F_max';
    const negLabel = numAmp
      ? `-${numAmp}`
      : yVar === 'x'
      ? '-A'
      : yVar === 'u'
      ? '-u_max'
      : yVar === 'a'
      ? '-a_max'
      : yVar === 'ΣF'
      ? '-ΣF_max'
      : yVar === 'Φ'
      ? '-Φ_max'
      : yVar === 'E_επ'
      ? '-E_max'
      : yVar === 'i'
      ? '-I_max'
      : yVar === 'V'
      ? '-V_max'
      : '-F_max';

    const axisLeftX = centerX - halfW * 0.72;
    const axisRightX = centerX + halfW * 0.92;
    const ampPx = halfH * 0.62;

    // 1. Vertical axis on left
    strokes.push({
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
    });

    // 2. Horizontal t-axis from axisLeftX to axisRightX
    strokes.push({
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
    });

    // 3. Upper & Lower Blue Dashed Envelope Lines + ruler ticks on vertical axis
    addDashedGuide(axisLeftX, centerY - ampPx, axisRightX - 14, centerY - ampPx, 1);
    addDashedGuide(axisLeftX, centerY + ampPx, axisRightX - 14, centerY + ampPx, 2);
    addRulerTick(axisLeftX - 4.5, centerY - ampPx, axisLeftX + 4.5, centerY - ampPx, 'ytick-p');
    addRulerTick(axisLeftX - 4.5, centerY + ampPx, axisLeftX + 4.5, centerY + ampPx, 'ytick-n');

    // 4. Wave curve (1.5 periods)
    const waveW = axisRightX - axisLeftX - 18;
    const steps = 96;
    const wavePts: { x: number; y: number; pressure: number }[] = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const theta = u * Math.PI * 3; // 1.5 periods
      const val = baseSign * (baseIsCos ? Math.cos(theta + phaseRad) : Math.sin(theta + phaseRad));
      wavePts.push({
        x: axisLeftX + u * waveW,
        y: centerY - val * ampPx,
        pressure: 0.7,
      });
    }
    strokes.push({
      id: `st-${nowId}-crv-wave`,
      tool: 'pen',
      color: curveColor,
      width: 2.8,
      opacity: 1,
      points: wavePts,
      layerId,
      groupId,
      isShape: false,
    });

    // 4b. Ticks & labels at T/2 (u = 1/3), 1T (u = 2/3), and 1.5T (u = 1) on the horizontal t-axis.
    // Only draw the vertical dashed projection line at 1T when the wave is at a peak (`cos` or `-cos`);
    // for `sin` / `-sin`, the curve is already on the t-axis at T/2, 1T, and 1.5T!
    const xHalfPeriod = axisLeftX + (1 / 3) * waveW;
    const xPeriod = axisLeftX + (2 / 3) * waveW;
    const xThreeHalfPeriod = axisLeftX + waveW;
    const isCosWave = waveKind === 'cos' || waveKind === '-cos';
    if (isCosWave) {
      const yPeakAtPeriod = waveKind === '-cos' ? centerY + ampPx : centerY - ampPx;
      strokes.push({
        id: `st-${nowId}-tguide-1`,
        tool: 'pen',
        color: axisColor,
        width: 1.4,
        opacity: 0.9,
        lineStyle: 'dashed',
        points: [
          { x: xPeriod, y: yPeakAtPeriod, pressure: 0.6 },
          { x: xPeriod, y: centerY, pressure: 0.6 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'line',
      });
    }
    addRulerTick(xHalfPeriod, centerY - 4.5, xHalfPeriod, centerY + 4.5, 'xtick-thalf');
    addRulerTick(xPeriod, centerY - 4.5, xPeriod, centerY + 4.5, 'xtick-t1');
    addRulerTick(xThreeHalfPeriod, centerY - 4.5, xThreeHalfPeriod, centerY + 4.5, 'xtick-t15');

    const halfLblDx = waveKind === 'sin' ? -6 : waveKind === '-sin' ? 6 : 0;
    const oneLblDx = waveKind === 'sin' ? 5 : waveKind === '-sin' ? -5 : 0;
    const threeHalfLblDx = waveKind === 'sin' ? -6 : waveKind === '-sin' ? 6 : 0;

    // 5. Labels: yVar at top, t at right, +Max and -Max to the left of vertical axis, and T/2, 1T, 1.5T (or numeric values) on t-axis
    texts.push(
      createMathGraphLabelText(
        yVar,
        axisLeftX + 8,
        centerY - halfH * 0.9 + 6,
        'left',
        18,
        axisColor,
        layerId,
        groupId,
        `${nowId}-ly`
      ),
      createMathGraphLabelText(
        't',
        axisRightX + 7,
        centerY + 2,
        'left',
        18,
        axisColor,
        layerId,
        groupId,
        `${nowId}-lx`
      ),
      createMathGraphLabelText(
        posLabel,
        axisLeftX - 7,
        centerY - ampPx,
        'right',
        15,
        axisColor,
        layerId,
        groupId,
        `${nowId}-lp`
      ),
      createMathGraphLabelText(
        negLabel,
        axisLeftX - 7,
        centerY + ampPx,
        'right',
        15,
        axisColor,
        layerId,
        groupId,
        `${nowId}-ln`
      ),
      createMathGraphLabelText(
        halfPeriodLabel,
        xHalfPeriod + halfLblDx,
        centerY + 15,
        'center',
        14,
        axisColor,
        layerId,
        groupId,
        `${nowId}-xlbl-thalf`
      ),
      createMathGraphLabelText(
        periodLabel,
        xPeriod + oneLblDx,
        waveKind === '-cos' ? centerY - 15 : centerY + 15,
        'center',
        14,
        axisColor,
        layerId,
        groupId,
        `${nowId}-xlbl-t1`
      ),
      createMathGraphLabelText(
        threeHalfPeriodLabel,
        xThreeHalfPeriod + threeHalfLblDx,
        centerY + 15,
        'center',
        14,
        axisColor,
        layerId,
        groupId,
        `${nowId}-xlbl-t15`
      )
    );

    return { strokes, texts, groupId, kindLabel: `Διάγραμμα Ταλάντωσης ${yVar}(t)` };
  }

  // CASE 6A: Squared-Trig Oscillation Energy & AC Instantaneous Power vs Time
  // `K = 1/2 m u_max^2 συν^2(ωt)`, `U = 1/2 D A^2 ημ^2(ωt)`, `U_E = E συν^2(ωt)`, `U_B = E ημ^2(ωt)`, `p = P_max ημ^2(ωt)`, `p = V I ημ^2(ωt)`, `K - t`, `U - t`, `p - t`
  const sqTrigTimeMatch = compact.match(
    /^(K|U|U_?[EB]|E_?[kKκpU]|E|p|P|x|y)(?:\([tτ]\))?=([^=]*?)(ημιτ|ημ|sin|συνημ|συν|cos)\^2\(?(.*?)[tτ]([^)]*)\)?$/i
  );
  const sqTrigShorthandMatch = compact.match(/^(K|U|U_?[EB]|p)-t$|^P-t\(Ε\.?Ρ\.?\)$/i);

  if (sqTrigTimeMatch || sqTrigShorthandMatch) {
    const rawLhs = (sqTrigTimeMatch ? sqTrigTimeMatch[1] : sqTrigShorthandMatch![1] || 'p').trim();
    const isACPower = /^[pP]$/.test(rawLhs);
    const yVar = isACPower
      ? 'p'
      : /^U_?E$/i.test(rawLhs)
      ? 'U_E'
      : /^U_?B$/i.test(rawLhs)
      ? 'U_B'
      : /^U|E_?[pU]$/i.test(rawLhs)
      ? 'U'
      : /^K|E_?[kKκ]$/i.test(rawLhs)
      ? 'K'
      : rawLhs;

    const trigStr = sqTrigTimeMatch
      ? sqTrigTimeMatch[3].toLowerCase()
      : yVar === 'U' || yVar === 'U_B' || isACPower
      ? 'ημ'
      : 'συν';
    const baseIsCos = trigStr === 'συν' || trigStr === 'συνημ' || trigStr === 'cos';

    let phaseRad = 0;
    const rawPhase = sqTrigTimeMatch ? (sqTrigTimeMatch[5] || '').replace(/[()\s{}]/g, '') : '';
    if (rawPhase) {
      const phasePiMatch = rawPhase.match(/^([+-])(?:([0-9.]+)\*?)?π(?:\/([0-9.]+))?$/);
      if (phasePiMatch) {
        const sgn = phasePiMatch[1] === '-' ? -1 : 1;
        const pNum = phasePiMatch[2] ? parseFloat(phasePiMatch[2]) : 1;
        const pDen = phasePiMatch[3] ? parseFloat(phasePiMatch[3]) : 1;
        phaseRad = sgn * (pNum / Math.max(1e-6, pDen)) * Math.PI;
      } else {
        const parsedPhase = parseFloat(rawPhase);
        if (Number.isFinite(parsedPhase)) {
          phaseRad = parsedPhase;
        }
      }
    }

    // Parse optional numerical amplitude or default to textbook `E, K_max` / `E, U_max` / `P_max`
    const prefactor = sqTrigTimeMatch ? (sqTrigTimeMatch[2] || '').replace(/^\*+|\*+$/g, '') : '';
    const isPureNumPrefactor =
      prefactor.length > 0 && /^[0-9.]+(?:\/[0-9.]+)?$/.test(prefactor) && prefactor !== '1/2' && prefactor !== '0.5';
    const topLabel = isPureNumPrefactor
      ? prefactor
      : isACPower
      ? 'P_max'
      : yVar === 'K'
      ? 'E, K_max'
      : yVar === 'U'
      ? 'E, U_max'
      : `${yVar}_max`;

    // Parse angular frequency ω for period labels T/2, 1T, 1.5T
    let halfPeriodLabel = 'T/2';
    let periodLabel = '1T';
    let threeHalfPeriodLabel = '1.5T';
    if (sqTrigTimeMatch) {
      const rawOmega = (sqTrigTimeMatch[4] || '').replace(/^[(*\s]+|[)*\s]+$/g, '').trim();
      const piMatch = rawOmega.match(/^([0-9.]+)?\s*\*?\s*π(?:\s*\/\s*([0-9.]+))?$/);
      if (piMatch) {
        const num = piMatch[1] ? parseFloat(piMatch[1]) : 1;
        const den = piMatch[2] ? parseFloat(piMatch[2]) : 1;
        const k = num / Math.max(1e-6, den);
        if (k > 0) {
          const fullT = 2 / k;
          halfPeriodLabel = String(+(0.5 * fullT).toFixed(2));
          periodLabel = String(+fullT.toFixed(2));
          threeHalfPeriodLabel = String(+(1.5 * fullT).toFixed(2));
        }
      }
    }

    const axisLeftX = centerX - halfW * 0.70;
    const axisRightX = centerX + halfW * 0.92;
    const axisBottomY = centerY + halfH * 0.56;
    const axisTopY = centerY - halfH * 0.88;
    const yPeakPx = centerY - halfH * 0.54;
    const ampPx = axisBottomY - yPeakPx;
    const waveW = axisRightX - axisLeftX - 18;

    // 1. Vertical K / U / p axis on left (non-negative diagram, horizontal t-axis at bottom)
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
          { x: axisLeftX - 14, y: axisBottomY, pressure: 0.7 },
          { x: axisRightX, y: axisBottomY, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-axis-x',
      }
    );

    // 2. Top horizontal blue dashed envelope at E, K_max / E, U_max / P_max (plus average power P_μ = P_max/2 for AC power)
    addDashedGuide(axisLeftX, yPeakPx, axisRightX - 14, yPeakPx, 1);
    addRulerTick(axisLeftX - 4.5, yPeakPx, axisLeftX + 4.5, yPeakPx, 'ytick-p');
    if (isACPower) {
      const yMidPx = axisBottomY - 0.5 * ampPx;
      addDashedGuide(axisLeftX, yMidPx, axisRightX - 14, yMidPx, 3);
      addRulerTick(axisLeftX - 4.5, yMidPx, axisLeftX + 4.5, yMidPx, 'ytick-pmid');
      texts.push(
        createMathGraphLabelText('P_μ', axisLeftX - 7, yMidPx, 'right', 14, axisColor, layerId, groupId, `${nowId}-lpmid`)
      );
    }

    // 3. Squared-trig wave curve over 1.5 oscillation periods (3 lobes since T_energy = T/2)
    const steps = 144;
    const wavePts: { x: number; y: number; pressure: number }[] = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const theta = u * Math.PI * 3; // 1.5 periods of x(t) = 3 full lobes of K(t) / U(t) / p(t)
      const trigVal = baseIsCos ? Math.cos(theta + phaseRad) : Math.sin(theta + phaseRad);
      const val = trigVal * trigVal; // Non-negative in [0, 1]
      wavePts.push({
        x: axisLeftX + u * waveW,
        y: axisBottomY - val * ampPx,
        pressure: 0.7,
      });
    }
    strokes.push({
      id: `st-${nowId}-crv-sqwave`,
      tool: 'pen',
      color: curveColor,
      width: 2.8,
      opacity: 1,
      points: wavePts,
      layerId,
      groupId,
      isShape: false,
    });

    // 4. Ticks & labels at T/2, 1T, 1.5T along bottom t-axis
    const xHalfPeriod = axisLeftX + (1 / 3) * waveW;
    const xPeriod = axisLeftX + (2 / 3) * waveW;
    const xThreeHalfPeriod = axisLeftX + waveW;
    addRulerTick(xHalfPeriod, axisBottomY - 4.5, xHalfPeriod, axisBottomY + 4.5, 'xtick-thalf');
    addRulerTick(xPeriod, axisBottomY - 4.5, xPeriod, axisBottomY + 4.5, 'xtick-t1');
    addRulerTick(xThreeHalfPeriod, axisBottomY - 4.5, xThreeHalfPeriod, axisBottomY + 4.5, 'xtick-t15');

    // Vertical dashed guide at 1T when cos^2 has a peak there
    const valAtPeriod = Math.pow(baseIsCos ? Math.cos(2 * Math.PI + phaseRad) : Math.sin(2 * Math.PI + phaseRad), 2);
    if (valAtPeriod > 0.85) {
      addDashedGuide(xPeriod, yPeakPx, xPeriod, axisBottomY, 2);
    }

    texts.push(
      createMathGraphLabelText(
        yVar,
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
        't',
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
        topLabel,
        axisLeftX - 7,
        yPeakPx,
        'right',
        15,
        axisColor,
        layerId,
        groupId,
        `${nowId}-lp`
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
      ),
      createMathGraphLabelText(
        halfPeriodLabel,
        xHalfPeriod,
        axisBottomY + 16,
        'center',
        14,
        axisColor,
        layerId,
        groupId,
        `${nowId}-xlbl-thalf`
      ),
      createMathGraphLabelText(
        periodLabel,
        xPeriod,
        axisBottomY + 16,
        'center',
        14,
        axisColor,
        layerId,
        groupId,
        `${nowId}-xlbl-t1`
      ),
      createMathGraphLabelText(
        threeHalfPeriodLabel,
        xThreeHalfPeriod,
        axisBottomY + 16,
        'center',
        14,
        axisColor,
        layerId,
        groupId,
        `${nowId}-xlbl-t15`
      )
    );

    return {
      strokes,
      texts,
      groupId,
      kindLabel: isACPower ? 'Στιγμιαία Ισχύς Ε.Ρ. p(t) = P_max·ημ²(ωt)' : `Διάγραμμα Ενέργειας ${yVar}(t)`,
    };
  }

  // CASE 6B: Phase-Space Ellipse for SHM & Waves (`u = ±ω√(A^2 - x^2)`, `u_y = ±ω√(A^2 - y^2)`, `u^2 = ω^2(A^2 - x^2)`, `u - x`, `u_y - y`),
  // SHM Acceleration-Velocity (`a = ±ω√(u_max^2 - u^2)`, `a^2 = ω^2(u_max^2 - u^2)`),
  // and LC Electrical Oscillation (`i = ±ω√(Q^2 - q^2)`, `i^2 = ω^2(Q^2 - q^2)`, `i - q`)
  const isSHMPhaseEllipse =
    /^(?:[uvυ]_?y|[uvυ])=(?:\+-|±|-)?ω\*?(?:SQRT|sqrt|√)\(A\^2-[xχy]\^2\)$/i.test(compact) ||
    /^(?:[uvυ]_?y|[uvυ])\^2=ω\^2\*?\(A\^2-[xχy]\^2\)$/i.test(compact) ||
    /^(?:[uvυ]_?y|[uvυ])-[xχy]$/i.test(compact);
  const isSHMAccelVelEllipse =
    /^[aα]=(?:\+-|±|-)?ω\*?(?:SQRT|sqrt|√)\([uvυ]_?max\^2-[uvυ]\^2\)$/i.test(compact) ||
    /^[aα]\^2=ω\^2\*?\([uvυ]_?max\^2-[uvυ]\^2\)$/i.test(compact);
  const isLCPhaseEllipse =
    /^[iI]=(?:\+-|±|-)?ω\*?(?:SQRT|sqrt|√)\(Q\^2-q\^2\)$/i.test(compact) ||
    /^[iI]\^2=ω\^2\*?\(Q\^2-q\^2\)$/i.test(compact) ||
    /^[iI]-q$/i.test(compact);

  if (isSHMPhaseEllipse || isSHMAccelVelEllipse || isLCPhaseEllipse) {
    const rx = halfW * 0.66;
    const ry = halfH * 0.56;
    const isWaveUy = /^[uvυ]_?y/i.test(compact);
    const isWaveY = /y\^2\)$|-y$/i.test(compact);
    const yTitle = isLCPhaseEllipse ? 'i' : isSHMAccelVelEllipse ? 'a' : isWaveUy ? 'u_y' : 'u';
    const xTitle = isLCPhaseEllipse ? 'q' : isSHMAccelVelEllipse ? 'u' : isWaveY ? 'y' : 'x';
    const leftX = isLCPhaseEllipse ? '-Q' : isSHMAccelVelEllipse ? '-u_max' : '-A';
    const rightX = isLCPhaseEllipse ? '+Q' : isSHMAccelVelEllipse ? '+u_max' : '+A';
    const topY = isLCPhaseEllipse ? '+I_max' : isSHMAccelVelEllipse ? '+a_max' : '+u_max';
    const botY = isLCPhaseEllipse ? '-I_max' : isSHMAccelVelEllipse ? '-a_max' : '-u_max';

    strokes.push(
      {
        id: `st-${nowId}-axx`,
        tool: 'pen',
        color: axisColor,
        width: 2.5,
        opacity: 1,
        arrowEnd: true,
        points: [
          { x: centerX - halfW, y: centerY, pressure: 0.7 },
          { x: centerX + halfW, y: centerY, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-axis-x',
      },
      {
        id: `st-${nowId}-axy`,
        tool: 'pen',
        color: axisColor,
        width: 2.5,
        opacity: 1,
        arrowEnd: true,
        points: [
          { x: centerX, y: centerY + halfH, pressure: 0.7 },
          { x: centerX, y: centerY - halfH, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-axis-y',
      }
    );

    const ellPts: { x: number; y: number; pressure: number }[] = [];
    for (let i = 0; i <= 96; i++) {
      const ang = (i / 96) * Math.PI * 2;
      ellPts.push({
        x: centerX + rx * Math.cos(ang),
        y: centerY - ry * Math.sin(ang),
        pressure: 0.7,
      });
    }
    strokes.push({
      id: `st-${nowId}-crv-phase-ell`,
      tool: 'pen',
      color: curveColor,
      width: 2.8,
      opacity: 1,
      points: ellPts,
      layerId,
      groupId,
      isShape: false,
    });

    addRulerTick(centerX - rx, centerY - 4.5, centerX - rx, centerY + 4.5, 'xtick-l');
    addRulerTick(centerX + rx, centerY - 4.5, centerX + rx, centerY + 4.5, 'xtick-r');
    addRulerTick(centerX - 4.5, centerY - ry, centerX + 4.5, centerY - ry, 'ytick-t');
    addRulerTick(centerX - 4.5, centerY + ry, centerX + 4.5, centerY + ry, 'ytick-b');

    texts.push(
      createMathGraphLabelText(yTitle, centerX + 8, centerY - halfH + 8, 'left', 18, axisColor, layerId, groupId, `${nowId}-ly`),
      createMathGraphLabelText(xTitle, centerX + halfW + 8, centerY + 2, 'left', 18, axisColor, layerId, groupId, `${nowId}-lx`),
      createMathGraphLabelText(leftX, centerX - rx - 6, centerY + 16, 'right', 15, axisColor, layerId, groupId, `${nowId}-lxl`),
      createMathGraphLabelText(rightX, centerX + rx + 6, centerY + 16, 'left', 15, axisColor, layerId, groupId, `${nowId}-lxr`),
      createMathGraphLabelText(topY, centerX + 8, centerY - ry - 12, 'left', 15, axisColor, layerId, groupId, `${nowId}-lyt`),
      createMathGraphLabelText(botY, centerX + 8, centerY + ry + 14, 'left', 15, axisColor, layerId, groupId, `${nowId}-lyb`)
    );

    return {
      strokes,
      texts,
      groupId,
      kindLabel: isLCPhaseEllipse
        ? 'Διάγραμμα Έντασης - Φορτίου i(q) = ±ω√(Q² - q²)'
        : isSHMAccelVelEllipse
        ? 'Διάγραμμα Επιτάχυνσης - Ταχύτητας ΑΑΤ a(u) = ±ω√(u_max² - u²)'
        : 'Διάγραμμα Ταχύτητας - Απομάκρυνσης u(x) = ±ω√(A² - x²)',
    };
  }

  // CASE 6C: Beats / Διακρότημα (`x = 2A συν((ω_1 - ω_2)/2 t) ημ((ω_1 + ω_2)/2 t)`, `διακρότημα`)
  if (
    /^x=2\*?A\*?(?:συνημ|συν|cos)\([^)]*\)\*?(?:ημιτ|ημ|sin)\([^)]*\)$/i.test(compact) ||
    /^διακρ[οό]τημα$/i.test(compact)
  ) {
    const axisLeftX = centerX - halfW * 0.74;
    const axisRightX = centerX + halfW * 0.92;
    const ampPx = halfH * 0.66;
    const waveW = axisRightX - axisLeftX - 16;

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

    const envSteps = 96;
    const topEnvPts: { x: number; y: number; pressure: number }[] = [];
    const botEnvPts: { x: number; y: number; pressure: number }[] = [];
    for (let i = 0; i <= envSteps; i++) {
      const u = i / envSteps;
      const env = Math.cos(u * Math.PI * 2); // 2 beat lobes
      const px = axisLeftX + u * waveW;
      topEnvPts.push({ x: px, y: centerY - env * ampPx, pressure: 0.65 });
      botEnvPts.push({ x: px, y: centerY + env * ampPx, pressure: 0.65 });
    }
    strokes.push(
      {
        id: `st-${nowId}-gd-top`,
        tool: 'pen',
        color: blueGuide,
        width: 1.8,
        opacity: 0.95,
        lineStyle: 'dashed',
        points: topEnvPts,
        layerId,
        groupId,
        isShape: false,
      },
      {
        id: `st-${nowId}-gd-bot`,
        tool: 'pen',
        color: blueGuide,
        width: 1.8,
        opacity: 0.95,
        lineStyle: 'dashed',
        points: botEnvPts,
        layerId,
        groupId,
        isShape: false,
      }
    );

    const wavePts: { x: number; y: number; pressure: number }[] = [];
    const steps = 220;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const env = Math.cos(u * Math.PI * 2);
      const carrier = Math.sin(u * Math.PI * 16);
      wavePts.push({
        x: axisLeftX + u * waveW,
        y: centerY - env * carrier * ampPx,
        pressure: 0.7,
      });
    }
    strokes.push({
      id: `st-${nowId}-crv-beats`,
      tool: 'pen',
      color: curveColor,
      width: 2.5,
      opacity: 1,
      points: wavePts,
      layerId,
      groupId,
      isShape: false,
    });

    addRulerTick(axisLeftX - 4.5, centerY - ampPx, axisLeftX + 4.5, centerY - ampPx, 'ytick-p');
    addRulerTick(axisLeftX - 4.5, centerY + ampPx, axisLeftX + 4.5, centerY + ampPx, 'ytick-n');
    const xTdelta = axisLeftX + 0.5 * waveW;
    addRulerTick(xTdelta, centerY - 4.5, xTdelta, centerY + 4.5, 'xtick-td');

    texts.push(
      createMathGraphLabelText('x', axisLeftX + 8, centerY - halfH * 0.9 + 6, 'left', 18, axisColor, layerId, groupId, `${nowId}-ly`),
      createMathGraphLabelText('t', axisRightX + 7, centerY + 2, 'left', 18, axisColor, layerId, groupId, `${nowId}-lx`),
      createMathGraphLabelText('+2A', axisLeftX - 7, centerY - ampPx, 'right', 15, axisColor, layerId, groupId, `${nowId}-lp`),
      createMathGraphLabelText('-2A', axisLeftX - 7, centerY + ampPx, 'right', 15, axisColor, layerId, groupId, `${nowId}-ln`),
      createMathGraphLabelText('T_δ', xTdelta, centerY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-ltd`)
    );

    return { strokes, texts, groupId, kindLabel: 'Διάγραμμα Διακροτήματος x(t)' };
  }

  return tryBuildCurriculumGasAndPhysicsDiagram({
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
  });
}
