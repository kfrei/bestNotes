import type { BezierPoint, StrokeObject, TextObject } from '../../types/note';
import {
  compileMathExprEvaluator,
  createMathGraphLabelText,
  extractEquationItemsForPlot,
  normalizeMathEquationForPlot,
} from './mathEquationParserAndEvaluator';
import { tryBuildOscillationDiagramStrokes } from './oscillationAndGraphPlotter';

/**
 * Generates editable vector `StrokeObject[]` and independent `TextObject[]` (grouped under a single `math-graph-grp-...` ID)
 * representing a Cartesian $(x, y)$ coordinate diagram and plotted curve(s) for any equation:
 * - Physics Oscillation Diagrams (`K = 1/2 m u^2`, `U = 1/2 D x^2`, `ΣF = -D x`, `a = -ω^2 x`, `x = A ημ(ωt)`, etc.)
 * - Circle (`x^2 + y^2 = 1`, `(x - a)^2 + (y - b)^2 = R^2`)
 * - Ellipse (`(x^2)/9 + (y^2)/16 = 25`, `x^2/a^2 + y^2/b^2 = 1`)
 * - Hyperbola (`y = a/x`, `xy = c`, `x^2/a^2 - y^2/b^2 = 1`, `y^2/b^2 - x^2/a^2 = 1`)
 * - Parabola (`y = ax^2 + bx + c`, `y = x^2 - 4`, `y^2 = 2px`)
 * - Line (`y = ax + b`, `y = αχ + β`, `2x + 3y = 6`, `x = c`, `y = c`)
 * - Polynomials & Functions (`y = x^3 - 3x`, `y = x^4 - 2x^2`, `y = sin(x)`, `y = e^x`, `y = ln(x)`, `y = sqrt(x)`, `y = |x|`)
 * - General Implicit Curves (`F(x, y) = 0`)
 */
export function buildMathGraphStrokesFromEquation(
  rawEquation: string,
  centerX: number,
  centerY: number,
  width = 250,
  height = 250,
  curveColor = '#dc2626',
  axisColor = '#0f172a',
  layerId = 'layer-1'
): { strokes: StrokeObject[]; texts: TextObject[]; groupId: string; kindLabel: string } | null {
  const eqItems = extractEquationItemsForPlot(rawEquation);
  const singleCurveLabel = eqItems.length === 1 ? eqItems[0].curveLabel : null;
  const yAxisVar = (eqItems.find((it) => it.yAxisVar)?.yAxisVar || 'y').trim() || 'y';
  const xAxisVar = (eqItems.find((it) => it.xAxisVar)?.xAxisVar || 'x').trim() || 'x';
  const isOrthonormalAxes = xAxisVar.toLowerCase() === 'x' && yAxisVar.toLowerCase() === 'y';

  // First check specialized Physics Oscillation Diagrams (K-u, U-x, K-x, E-x, ΣF-x, a-x, x-t, u-t, a-t) when plotting a single equation
  if (eqItems.length <= 1) {
    const oscDiag = tryBuildOscillationDiagramStrokes(
      rawEquation,
      centerX,
      centerY,
      width,
      height,
      curveColor,
      axisColor,
      layerId
    );
    if (oscDiag) return oscDiag;
  }

  const normalized = eqItems.length > 0 ? eqItems[0].normalized : normalizeMathEquationForPlot(rawEquation);
  if (!normalized || !normalized.includes('=')) return null;

  const eqIdx = normalized.indexOf('=');
  const lhsStr = normalized.slice(0, eqIdx).trim();
  const rhsStr = normalized.slice(eqIdx + 1).trim();
  if (!lhsStr || !rhsStr) return null;

  // Check if symbolic ellipse/hyperbola with a^2 and b^2 so we give distinct semi-axes a != b
  const hasBothAB =
    (/[aαA]/.test(normalized) && /[bβB]/.test(normalized)) ||
    (/[aαA]/.test(lhsStr) && /[bβB]/.test(rhsStr));
  const paramOverrides: Record<string, number> = hasBothAB
    ? { a: 1.5, α: 1.5, A: 1.5, b: 1.0, β: 1.0, B: 1.0, c: 0.4, γ: 0.4, C: 0.4 }
    : { a: 1.2, α: 1.2, A: 1.2, b: 1.4, β: 1.4, B: 1.4, c: 0.5, γ: 0.5, C: 0.5 };

  const evalLhs = compileMathExprEvaluator(lhsStr, paramOverrides);
  const evalRhs = compileMathExprEvaluator(rhsStr, paramOverrides);
  const evalF = (x: number, y: number): number => evalLhs(x, y) - evalRhs(x, y);

  const halfW = Math.max(70, width / 2);
  const halfH = Math.max(70, height / 2);
  const plotHalfW = halfW * 0.85;
  const plotHalfH = halfH * 0.85;
  const groupId = `math-graph-grp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const nowId = `${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;

  const strokes: StrokeObject[] = [];
  const texts: TextObject[] = [];

  // 1. Horizontal X-axis with open arrow at right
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

  // 2. Vertical Y-axis with open arrow at top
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

  // 3. Independent TextObjects for horizontal (`xAxisVar`) and vertical (`yAxisVar`) axes near arrow tips ('neohellenic' / Ρέουσα)
  const lx = centerX + halfW + 9;
  const ly = centerY - 12;
  const yx = centerX - 16;
  const yy = centerY - halfH + 8;
  texts.push(
    createMathGraphLabelText(
      xAxisVar,
      lx,
      ly,
      'center',
      18,
      axisColor,
      layerId,
      groupId,
      `${nowId}-lx`
    ),
    createMathGraphLabelText(
      yAxisVar,
      yx,
      yy,
      'center',
      18,
      axisColor,
      layerId,
      groupId,
      `${nowId}-ly`
    )
  );

  const addCurveStroke = (
    pts: { x: number; y: number }[],
    idx: number,
    asLineShape = false,
    fnIdx = 0,
    customColor = curveColor
  ) => {
    if (pts.length < 2) return;
    strokes.push({
      id: `st-${nowId}-crv-fn${fnIdx}-${idx}`,
      tool: 'pen',
      color: customColor,
      width: 3.0,
      opacity: 1,
      points: pts.map((p) => ({ x: p.x, y: p.y, pressure: 0.7 })),
      layerId,
      groupId,
      isShape: asLineShape,
      shapeType: asLineShape ? 'line' : undefined,
    });
  };

  // Detect whether the equation is quantitative (numerical constants only, no symbolic parameters like a, b, c, R)
  // Note: exclude `x`, `y` (coordinate variables), `π` (Pi constant), and `e` (Euler's constant) from the symbolic parameter check!
  const strippedForVars = normalized
    .replace(/\b(SIN|COS|TAN|SQRT|ABS|EXP|LN|LOG|PI)\b/gi, '')
    .replace(/[πΠ]/g, '');
  const isQuantitative = !/[a-df-wzA-DF-WZα-ωΑ-Ω]/.test(strippedForVars);

  const formatNumLabel = (val: number): string => {
    if (!Number.isFinite(val) || Math.abs(val) < 1e-5) return '0';
    if (Math.abs(val - Math.round(val)) < 1e-3) {
      return String(Math.round(val));
    }
    // Check if `val` is a clean multiple or fraction of π (e.g. π, -π, 2π, π/2, 3π/2, π/3, π/4)
    const piRatio = val / Math.PI;
    const absPiRatio = Math.abs(piRatio);
    const signStr = piRatio < 0 ? '-' : '';
    const roundMult = Math.round(absPiRatio);
    if (roundMult >= 1 && roundMult <= 24 && Math.abs(absPiRatio - roundMult) < 1.5e-3) {
      return `${signStr}${roundMult === 1 ? 'π' : `${roundMult}π`}`;
    }
    for (const den of [2, 3, 4, 6]) {
      const numCand = Math.round(absPiRatio * den);
      if (numCand >= 1 && numCand <= 24 && Math.abs(absPiRatio * den - numCand) < 1.5e-3) {
        return `${signStr}${numCand === 1 ? 'π' : `${numCand}π`}/${den}`;
      }
    }
    const decimals = Math.abs(val) < 10 ? 2 : 1;
    return Number(val.toFixed(decimals)).toString();
  };

  let tickCounter = 0;
  const placedXTicksPx: number[] = [];
  const placedYTicksPx: number[] = [];
  const placedLabelBoxes: { minX: number; maxX: number; minY: number; maxY: number }[] = [
    // Reserve boxes around the 'x' and 'y' axis-tip labels so tick numbers never collide with them
    { minX: lx - 8, maxX: lx + 8, minY: ly - 8, maxY: ly + 8 },
    { minX: yx - 8, maxX: yx + 8, minY: yy - 8, maxY: yy + 10 },
  ];

  const getDenseCurvePointsForClearance = (): { x: number; y: number }[] => {
    const pts: { x: number; y: number }[] = [];
    for (const s of strokes) {
      if (
        !s.id.includes('-crv-') &&
        !s.id.includes('-proj') &&
        !s.id.includes('-trig-')
      ) {
        continue;
      }
      if ((s.shapeType === 'ellipse' || s.shapeType === 'circle') && s.points.length >= 4) {
        const [pTop, pRight, pBot, pLeft] = s.points;
        const ecx = (pLeft.x + pRight.x) / 2;
        const ecy = (pTop.y + pBot.y) / 2;
        const erx = Math.abs(pRight.x - pLeft.x) / 2;
        const ery = Math.abs(pBot.y - pTop.y) / 2;
        for (let k = 0; k < 64; k++) {
          const ang = (k / 64) * Math.PI * 2;
          pts.push({ x: ecx + erx * Math.cos(ang), y: ecy + ery * Math.sin(ang) });
        }
        continue;
      }
      for (let i = 0; i < s.points.length; i++) {
        const pA = s.points[i];
        pts.push({ x: pA.x, y: pA.y });
        if (i + 1 < s.points.length) {
          const pB = s.points[i + 1];
          const segLen = Math.hypot(pB.x - pA.x, pB.y - pA.y);
          if (segLen > 3.5) {
            const subSteps = Math.min(40, Math.ceil(segLen / 3.5));
            for (let k = 1; k < subSteps; k++) {
              const t = k / subSteps;
              pts.push({
                x: pA.x + (pB.x - pA.x) * t,
                y: pA.y + (pB.y - pA.y) * t,
              });
            }
          }
        }
      }
    }
    return pts;
  };

  const computeLabelBox = (
    labelText: string,
    anchorX: number,
    anchorY: number,
    align: 'left' | 'center' | 'right',
    fontH: number
  ) => {
    const [mainPart, subPart] = labelText.split('_');
    const measurePartW = (part: string, charH: number) => {
      let w = 0;
      for (let i = 0; i < part.length; i++) {
        const ch = part[i];
        w += ch === '-' || ch === '.' || ch === '1' ? charH * 0.4 : charH * 0.6;
      }
      return w;
    };
    const mainTotalW = mainPart.length > 0 ? measurePartW(mainPart, fontH) : 0;
    const subTotalW =
      subPart && subPart.length > 0 ? measurePartW(subPart, fontH * 0.65) + fontH * 0.06 : 0;
    const totalW = mainTotalW + subTotalW;
    const minX =
      align === 'center'
        ? anchorX - totalW / 2
        : align === 'right'
        ? anchorX - totalW
        : anchorX;
    return {
      minX: minX - 1.5,
      maxX: minX + totalW + 1.5,
      minY: anchorY - fontH / 2 - 1.5,
      maxY: anchorY + fontH / 2 + 1.5,
    };
  };

  const scoreCandidateBox = (
    box: { minX: number; maxX: number; minY: number; maxY: number },
    curvePts: { x: number; y: number }[]
  ): number => {
    let minClearance = 36;
    for (const p of curvePts) {
      const dx = Math.max(box.minX - p.x, 0, p.x - box.maxX);
      const dy = Math.max(box.minY - p.y, 0, p.y - box.maxY);
      let d: number;
      if (dx === 0 && dy === 0) {
        d = -Math.min(p.x - box.minX, box.maxX - p.x, p.y - box.minY, box.maxY - p.y) - 2;
      } else {
        d = Math.hypot(dx, dy);
      }
      if (d < minClearance) minClearance = d;
    }
    for (const ob of placedLabelBoxes) {
      const ox = Math.max(box.minX - ob.maxX, 0, ob.minX - box.maxX);
      const oy = Math.max(box.minY - ob.maxY, 0, ob.minY - box.maxY);
      const od = ox === 0 && oy === 0 ? -12 : Math.hypot(ox, oy);
      if (od < minClearance) minClearance = od;
    }
    // Also keep at least 5px clear of the two axes themselves so labels don't sit on the axis lines
    const distToXAxis = Math.max(box.minY - centerY, 0, centerY - box.maxY);
    const distToYAxis = Math.max(box.minX - centerX, 0, centerX - box.maxX);
    if (distToXAxis < 4) minClearance = Math.min(minClearance, distToXAxis - 4);
    if (distToYAxis < 4) minClearance = Math.min(minClearance, distToYAxis - 4);
    return minClearance;
  };

  const addXAxisTickAndLabel = (
    px: number,
    labelText: string,
    placeAbove = false,
    xLabelOffset = 0
  ) => {
    if (Math.abs(px - centerX) > halfW - 6 || Math.abs(px - centerX) < 11) return;
    if (placedXTicksPx.some((existingPx) => Math.abs(existingPx - px) < 4.5)) return;
    placedXTicksPx.push(px);
    const tId = tickCounter++;
    strokes.push({
      id: `math-graph-lbl-${nowId}-xtick-${tId}`,
      tool: 'pen',
      color: axisColor,
      width: 1.35,
      opacity: 1,
      points: [
        { x: px, y: centerY - 4.5, pressure: 0.7 },
        { x: px, y: centerY + 4.5, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'line',
    });

    const fontH = 15;
    const curvePts = getDenseCurvePointsForClearance();
    const outDir = px < centerX ? -1 : 1;
    const dxCandidates = [
      xLabelOffset,
      0,
      outDir * 3,
      -outDir * 3,
      outDir * 6,
      -outDir * 6,
    ];
    const aboveOptions = [placeAbove, !placeAbove];

    let bestAx = px + xLabelOffset;
    let bestAy = placeAbove ? centerY - 11 : centerY + 11.5;
    let bestBox = computeLabelBox(labelText, bestAx, bestAy, 'center', fontH);
    let bestScore = -Infinity;

    for (const isAbove of aboveOptions) {
      const candY = isAbove ? centerY - 11 : centerY + 11.5;
      for (const dx of dxCandidates) {
        const candX = px + dx;
        if (Math.abs(candX - centerX) < 9) continue;
        const box = computeLabelBox(labelText, candX, candY, 'center', fontH);
        const clearance = scoreCandidateBox(box, curvePts);
        const prefBonus =
          (isAbove === placeAbove ? 1.4 : 0) +
          (Math.abs(dx - xLabelOffset) < 1.5 ? 1.2 : 0) -
          Math.abs(dx) * 1.1;
        const score = Math.min(clearance, 2.2) * 3.5 + prefBonus;
        if (score > bestScore) {
          bestScore = score;
          bestAx = candX;
          bestAy = candY;
          bestBox = box;
        }
      }
    }

    placedLabelBoxes.push(bestBox);
    texts.push(
      createMathGraphLabelText(
        labelText,
        bestAx,
        bestAy,
        'center',
        16,
        axisColor,
        layerId,
        groupId,
        `${nowId}-xlbl-${tId}`
      )
    );
  };

  const addYAxisTickAndLabel = (
    py: number,
    labelText: string,
    placeLeft = false,
    yLabelOffset = 0
  ) => {
    if (Math.abs(py - centerY) > halfH - 6 || Math.abs(py - centerY) < 11) return;
    if (placedYTicksPx.some((existingPy) => Math.abs(existingPy - py) < 4.5)) return;
    placedYTicksPx.push(py);
    const tId = tickCounter++;
    strokes.push({
      id: `math-graph-lbl-${nowId}-ytick-${tId}`,
      tool: 'pen',
      color: axisColor,
      width: 1.35,
      opacity: 1,
      points: [
        { x: centerX - 4.5, y: py, pressure: 0.7 },
        { x: centerX + 4.5, y: py, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'line',
    });

    const fontH = 15;
    const curvePts = getDenseCurvePointsForClearance();
    const outDirY = py < centerY ? -1 : 1;
    const dyCandidates = [
      yLabelOffset,
      0,
      outDirY * 3,
      -outDirY * 3,
      outDirY * 5,
      -outDirY * 5,
    ];
    const leftOptions = [placeLeft, !placeLeft];

    let bestAx = placeLeft ? centerX - 4.5 : centerX + 4.5;
    let bestAy = py + yLabelOffset;
    let bestAlign: 'left' | 'right' = placeLeft ? 'right' : 'left';
    let bestBox = computeLabelBox(labelText, bestAx, bestAy, bestAlign, fontH);
    let bestScore = -Infinity;

    for (const isLeft of leftOptions) {
      const candX = isLeft ? centerX - 4.5 : centerX + 4.5;
      const candAlign: 'left' | 'right' = isLeft ? 'right' : 'left';
      for (const dy of dyCandidates) {
        const candY = py + dy;
        if (Math.abs(candY - centerY) < 9) continue;
        const box = computeLabelBox(labelText, candX, candY, candAlign, fontH);
        const clearance = scoreCandidateBox(box, curvePts);
        const prefBonus =
          (isLeft === placeLeft ? 1.4 : 0) +
          (Math.abs(dy - yLabelOffset) < 1.5 ? 1.4 : 0) -
          Math.abs(dy) * 1.2;
        const score = Math.min(clearance, 2.0) * 3.2 + prefBonus;
        if (score > bestScore) {
          bestScore = score;
          bestAx = candX;
          bestAy = candY;
          bestAlign = candAlign;
          bestBox = box;
        }
      }
    }

    placedLabelBoxes.push(bestBox);
    texts.push(
      createMathGraphLabelText(
        labelText,
        bestAx,
        bestAy,
        bestAlign,
        16,
        axisColor,
        layerId,
        groupId,
        `${nowId}-ylbl-${tId}`
      )
    );
  };

  const addDashedCoordProjection = (
    px: number,
    py: number,
    vxLabel: string,
    vyLabel: string
  ) => {
    const tId = tickCounter++;
    if (Math.abs(px - centerX) >= 12 && Math.abs(py - centerY) >= 12) {
      strokes.push({
        id: `st-${nowId}-projv-${tId}`,
        tool: 'pen',
        color: '#2563eb',
        width: 1.7,
        opacity: 0.9,
        lineStyle: 'dashed',
        points: [
          { x: px, y: py, pressure: 0.7 },
          { x: px, y: centerY, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-guide-top',
      });
      strokes.push({
        id: `st-${nowId}-projh-${tId}`,
        tool: 'pen',
        color: '#2563eb',
        width: 1.7,
        opacity: 0.9,
        lineStyle: 'dashed',
        points: [
          { x: px, y: py, pressure: 0.7 },
          { x: centerX, y: py, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-guide-bottom',
      });
    }
    if (vxLabel && vxLabel !== '0') {
      addXAxisTickAndLabel(px, vxLabel, py > centerY);
    }
    if (vyLabel && vyLabel !== '0') {
      addYAxisTickAndLabel(py, vyLabel, px > centerX);
    }
  };

  const addCurveNameLabel = (fnIdx: number, labelText: string | null, fnColor: string) => {
    if (!labelText) return;
    const fnStrokes = strokes.filter((s) => s.id.includes(`-crv-fn${fnIdx}-`) || (fnIdx === 0 && s.id.includes('-crv-ellipse')));
    if (fnStrokes.length === 0) return;

    // Pick the best tip point (preferring rightmost endpoint in the upper half-plane, or rightmost endpoint overall)
    let tipPt: { x: number; y: number } | null = null;
    let bestTipMetric = -Infinity;
    for (const s of fnStrokes) {
      if ((s.shapeType === 'ellipse' || s.shapeType === 'circle') && s.points.length >= 4) {
        const [pTop, pRight] = s.points;
        const ecx = (s.points[3].x + pRight.x) / 2;
        const ecy = (pTop.y + s.points[2].y) / 2;
        const erx = Math.abs(pRight.x - s.points[3].x) / 2;
        const ery = Math.abs(s.points[2].y - pTop.y) / 2;
        tipPt = {
          x: ecx + erx * Math.cos(-Math.PI / 4),
          y: ecy + ery * Math.sin(-Math.PI / 4),
        };
        break;
      }
      const endpoints = [s.points[0], s.points[s.points.length - 1]].filter(Boolean);
      for (const ep of endpoints) {
        const metric = (ep.x - centerX) * 1.4 - (ep.y - centerY) * 0.8;
        if (metric > bestTipMetric) {
          bestTipMetric = metric;
          tipPt = { x: ep.x, y: ep.y };
        }
      }
    }
    if (!tipPt) return;

    const fontH = 16;
    const curvePts = getDenseCurvePointsForClearance();
    const candidates = [
      { x: tipPt.x + 2, y: tipPt.y - 13, pref: 2.0 },
      { x: tipPt.x + 11, y: tipPt.y - 11, pref: 1.8 },
      { x: tipPt.x - 9, y: tipPt.y - 13, pref: 1.5 },
      { x: tipPt.x + 14, y: tipPt.y - 2, pref: 1.4 },
      { x: tipPt.x + 12, y: tipPt.y + 11, pref: 1.0 },
      { x: tipPt.x - 14, y: tipPt.y - 4, pref: 0.9 },
    ];

    let bestAx = candidates[0].x;
    let bestAy = candidates[0].y;
    let bestBox = computeLabelBox(labelText, bestAx, bestAy, 'center', fontH);
    let bestScore = -Infinity;

    for (const c of candidates) {
      const box = computeLabelBox(labelText, c.x, c.y, 'center', fontH);
      const clearance = scoreCandidateBox(box, curvePts);
      const score = Math.min(clearance, 18) * 3.0 + c.pref;
      if (score > bestScore) {
        bestScore = score;
        bestAx = c.x;
        bestAy = c.y;
        bestBox = box;
      }
    }

    placedLabelBoxes.push(bestBox);
    texts.push(
      createMathGraphLabelText(
        labelText,
        bestAx,
        bestAy,
        'center',
        17,
        fnColor,
        layerId,
        groupId,
        `${nowId}-clbl-fn${fnIdx}`
      )
    );
  };

  // MULTI-FUNCTION SHARED COORDINATE SYSTEM PLOTTER (2 to 4 functions y_1, y_2, ... on shared axes!)
  if (eqItems.length >= 2) {
    const palette = [
      curveColor || '#dc2626',
      (curveColor || '').toLowerCase() === '#2563eb' ? '#dc2626' : '#2563eb',
      '#16a34a',
      '#7c3aed',
    ];

    type MultiFnSpec = {
      idx: number;
      curveLabel: string;
      color: string;
      normalized: string;
      isQuantitative: boolean;
      kind: 'line' | 'parabola' | 'explicit';
      evalF: (x: number, y: number) => number;
      fnEval: (x: number) => number;
      A: number;
      B: number;
      C: number;
      D: number;
      E: number;
      G: number;
      pa: number;
      pb: number;
      pc: number;
      xv: number;
      yv: number;
      disc: number;
      idealXSpan: number;
      idealYSpan: number;
      edgeTopY: number | null;
    };

    const specs: MultiFnSpec[] = [];

    for (let idx = 0; idx < eqItems.length; idx++) {
      const item = eqItems[idx];
      const norm = item.normalized;
      const eqPos = norm.indexOf('=');
      if (eqPos === -1) continue;
      const lStr = norm.slice(0, eqPos).trim();
      const rStr = norm.slice(eqPos + 1).trim();
      if (!lStr || !rStr) continue;

      const evL = compileMathExprEvaluator(lStr, paramOverrides);
      const evR = compileMathExprEvaluator(rStr, paramOverrides);
      const evF = (x: number, y: number) => evL(x, y) - evR(x, y);

      const stripped = norm
        .replace(/\b(SIN|COS|TAN|SQRT|ABS|EXP|LN|LOG|PI)\b/gi, '')
        .replace(/[πΠ]/g, '');
      const isQuant = !/[a-df-wzA-DF-WZα-ωΑ-Ω]/.test(stripped);

      const v00 = evF(0, 0);
      const v10 = evF(1, 0);
      const vm10 = evF(-1, 0);
      const v01 = evF(0, 1);
      const v0m1 = evF(0, -1);
      const v11 = evF(1, 1);
      const canConic =
        Number.isFinite(v00) &&
        Number.isFinite(v10) &&
        Number.isFinite(vm10) &&
        Number.isFinite(v01) &&
        Number.isFinite(v0m1) &&
        Number.isFinite(v11);

      const G = canConic ? v00 : 0;
      const D = canConic ? (v10 - vm10) / 2 : 0;
      const E = canConic ? (v01 - v0m1) / 2 : -1;
      const A = canConic ? (v10 + vm10) / 2 - G : 0;
      const C = canConic ? (v01 + v0m1) / 2 - G : 0;
      const B = canConic ? v11 - (A + C + D + E + G) : 0;

      const testPts = [
        [2.3, -1.7],
        [-0.7, 3.1],
        [1.4, 2.2],
      ];
      const isQuadOrLin =
        canConic &&
        testPts.every(([tx, ty]) => {
          const act = evF(tx, ty);
          if (!Number.isFinite(act)) return false;
          const pred = A * tx * tx + B * tx * ty + C * ty * ty + D * tx + E * ty + G;
          return Math.abs(act - pred) <= 1e-5 * Math.max(1, Math.abs(act), Math.abs(pred));
        });

      const eps = 1e-6;
      const hasQuad = Math.abs(A) > eps || Math.abs(B) > eps || Math.abs(C) > eps;

      if (isQuadOrLin && !hasQuad && (Math.abs(D) > eps || Math.abs(E) > eps)) {
        const xInt = Math.abs(D) > eps ? -G / D : 0;
        const yInt = Math.abs(E) > eps ? -G / E : 0;
        const idealX = Math.abs(D) > eps ? Math.max(1.4, Math.abs(xInt) * 1.38) : 0;
        const idealY = Math.abs(E) > eps ? Math.max(1.4, Math.abs(yInt) * 1.38) : 0;
        const fnEval = Math.abs(E) > eps ? (x: number) => (-D * x - G) / E : () => NaN;
        specs.push({
          idx,
          curveLabel: item.curveLabel || `${yAxisVar}_${idx + 1}`,
          color: palette[idx % palette.length],
          normalized: norm,
          isQuantitative: isQuant,
          kind: 'line',
          evalF: evF,
          fnEval,
          A,
          B,
          C,
          D,
          E,
          G,
          pa: 0,
          pb: Math.abs(E) > eps ? -D / E : 0,
          pc: yInt,
          xv: xInt,
          yv: yInt,
          disc: 0,
          idealXSpan: idealX,
          idealYSpan: idealY,
          edgeTopY: null,
        });
        continue;
      }

      if (isQuadOrLin && Math.abs(B) <= eps && Math.abs(A) > eps && Math.abs(C) <= eps && Math.abs(E) > eps) {
        const pa = -A / E;
        const pb = -D / E;
        const pc = -G / E;
        const xv = -pb / (2 * pa);
        const yv = pa * xv * xv + pb * xv + pc;
        const disc = pb * pb - 4 * pa * pc;
        const rootSpan = disc > 0 ? Math.sqrt(disc) / Math.abs(2 * pa) : 0;
        const halfDomainX = Math.max(1.45, rootSpan * 1.4, Math.abs(xv) * 0.6 + 1.35);
        const xSpan = Math.max(Math.abs(xv) + halfDomainX, 1.55);
        const yAtEdge1 = pa * (xv + halfDomainX) * (xv + halfDomainX) + pb * (xv + halfDomainX) + pc;
        const ySpan = Math.max(Math.abs(yv) * 1.3, Math.abs(yAtEdge1) * 0.96, Math.abs(pc) * 1.25, 1.25);
        specs.push({
          idx,
          curveLabel: item.curveLabel || `y_${idx + 1}`,
          color: palette[idx % palette.length],
          normalized: norm,
          isQuantitative: isQuant,
          kind: 'parabola',
          evalF: evF,
          fnEval: (x: number) => pa * x * x + pb * x + pc,
          A,
          B,
          C,
          D,
          E,
          G,
          pa,
          pb,
          pc,
          xv,
          yv,
          disc,
          idealXSpan: xSpan,
          idealYSpan: ySpan,
          edgeTopY: yAtEdge1,
        });
        continue;
      }

      // General explicit function y = f(x)
      const isLhsYFn = lStr === 'y' && !/\by\b/.test(rStr);
      const isRhsYFn = rStr === 'y' && !/\by\b/.test(lStr);
      const fnEval = isLhsYFn
        ? (x: number) => evR(x, 0)
        : isRhsYFn
        ? (x: number) => evL(x, 0)
        : (x: number) => -evF(x, 0);
      const fnStr = isLhsYFn ? rStr : lStr;
      let xSpan = /SIN|COS|TAN/i.test(fnStr) ? (fnStr.includes('π') ? 2.1 : 6.5) : 3.4;
      let maxExtremaX = 0;
      let maxExtremaY = 0;
      const sampleCheck: { x: number; y: number }[] = [];
      for (let sx = -5.0; sx <= 5.0; sx += 0.1) {
        const sy = fnEval(sx);
        if (Number.isFinite(sy) && Math.abs(sy) < 120) {
          sampleCheck.push({ x: sx, y: sy });
        }
      }
      for (let i = 1; i < sampleCheck.length - 1; i++) {
        const yPrev = sampleCheck[i - 1].y;
        const yCur = sampleCheck[i].y;
        const yNext = sampleCheck[i + 1].y;
        if ((yCur > yPrev && yCur > yNext) || (yCur < yPrev && yCur < yNext)) {
          maxExtremaX = Math.max(maxExtremaX, Math.abs(sampleCheck[i].x));
          maxExtremaY = Math.max(maxExtremaY, Math.abs(yCur));
        }
      }
      if (maxExtremaX > 0.2 && !/SIN|COS|TAN/i.test(fnStr)) {
        xSpan = Math.max(2.6, Math.min(6.5, maxExtremaX * 2.1));
      }
      const validAbsY: number[] = [];
      for (let i = 0; i <= 100; i++) {
        const wx = -xSpan + (2 * xSpan * i) / 100;
        if (Math.abs(wx) < 0.08) continue;
        const wy = fnEval(wx);
        if (Number.isFinite(wy) && Math.abs(wy) < 200) validAbsY.push(Math.abs(wy));
      }
      validAbsY.sort((a, b) => a - b);
      const p75 = validAbsY.length > 0 ? validAbsY[Math.floor(validAbsY.length * 0.75)] : 2.5;
      const ySpan =
        /SIN|COS/i.test(fnStr) && maxExtremaY > 1e-4
          ? maxExtremaY * 1.2
          : Math.max(1.2, maxExtremaY * 1.25, Math.min(24, p75 * 1.18));

      specs.push({
        idx,
        curveLabel: item.curveLabel || `y_${idx + 1}`,
        color: palette[idx % palette.length],
        normalized: norm,
        isQuantitative: isQuant,
        kind: 'explicit',
        evalF: evF,
        fnEval,
        A,
        B,
        C,
        D,
        E,
        G,
        pa: 0,
        pb: 0,
        pc: fnEval(0),
        xv: 0,
        yv: 0,
        disc: 0,
        idealXSpan: xSpan,
        idealYSpan: ySpan,
        edgeTopY: null,
      });
    }

    if (specs.length >= 2) {
      const sharedYSpan = Math.max(1.6, ...specs.map((s) => s.idealYSpan));
      const adjustedXSpans = specs.map((s) => {
        if (s.kind === 'line' && Math.abs(s.pb) > 1e-6) {
          const xAtTop = Math.abs((sharedYSpan - s.pc) / s.pb);
          const xAtBot = Math.abs((-sharedYSpan - s.pc) / s.pb);
          const xReach = Math.max(xAtTop, xAtBot, Math.abs(s.xv));
          if (!isOrthonormalAxes || Math.abs(s.pb) >= 2.0) {
            return Math.max(1.4, xReach * 1.25);
          }
          return Math.max(s.idealXSpan, xReach * 1.15);
        }
        return s.idealXSpan;
      });
      const rawMaxXSpan = Math.max(...adjustedXSpans);
      const sharedXSpan = rawMaxXSpan > 0.1 ? Math.max(1.4, rawMaxXSpan) : sharedYSpan;

      // Step 1: Plot all curve strokes on the shared (sharedXSpan, sharedYSpan) coordinate system
      for (const sp of specs) {
        if (sp.kind === 'line') {
          const eps = 1e-6;
          const wSpan = sharedXSpan;
          const hSpan = sharedYSpan;
          const boxHits: { x: number; y: number }[] = [];
          if (Math.abs(sp.E) > eps) {
            for (const bx of [-wSpan, wSpan]) {
              const by = (-sp.G - sp.D * bx) / sp.E;
              if (by >= -hSpan - 1e-5 && by <= hSpan + 1e-5) {
                boxHits.push({ x: bx, y: by });
              }
            }
          }
          if (Math.abs(sp.D) > eps) {
            for (const by of [-hSpan, hSpan]) {
              const bx = (-sp.G - sp.E * by) / sp.D;
              if (bx >= -wSpan - 1e-5 && bx <= wSpan + 1e-5) {
                if (!boxHits.some((p) => Math.hypot(p.x - bx, p.y - by) < 1e-4)) {
                  boxHits.push({ x: bx, y: by });
                }
              }
            }
          }
          if (boxHits.length >= 2) {
            const p0 = boxHits[0];
            const p1 = boxHits[boxHits.length - 1];
            addCurveStroke(
              [
                {
                  x: centerX + (p0.x / wSpan) * plotHalfW,
                  y: centerY - (p0.y / hSpan) * plotHalfH,
                },
                {
                  x: centerX + (p1.x / wSpan) * plotHalfW,
                  y: centerY - (p1.y / hSpan) * plotHalfH,
                },
              ],
              0,
              true,
              sp.idx,
              sp.color
            );
          }
          continue;
        }

        // For parabolas and explicit functions: sample across [-sharedXSpan * 0.96, sharedXSpan * 0.96]
        // and clip smoothly at ±yCapWorld so multiple parabolas reach a clean, harmonious height!
        const xMaxWorld = sharedXSpan * 0.96;
        const yCapWorld = sharedYSpan * 0.88;
        const numSteps = 160;
        let currentBranch: { x: number; y: number }[] = [];
        let branchIdx = 0;
        let prevWx: number | null = null;
        let prevWy: number | null = null;

        const toPx = (wx: number, wy: number) => ({
          x: centerX + (wx / sharedXSpan) * plotHalfW,
          y: centerY - (wy / sharedYSpan) * plotHalfH,
        });

        for (let i = 0; i <= numSteps; i++) {
          const wx = -xMaxWorld + (2 * xMaxWorld * i) / numSteps;
          const wy = sp.fnEval(wx);
          const isFiniteWy = Number.isFinite(wy);
          const isInside = isFiniteWy && Math.abs(wy) <= yCapWorld;
          const wasInside = prevWy !== null && Number.isFinite(prevWy) && Math.abs(prevWy) <= yCapWorld;
          const isAsymptoteJump =
            prevWy !== null &&
            isFiniteWy &&
            Math.abs(wy - prevWy) > sharedYSpan * 1.35 &&
            wy * prevWy < 0;

          if (isAsymptoteJump) {
            if (currentBranch.length >= 2) {
              addCurveStroke(currentBranch, branchIdx++, false, sp.idx, sp.color);
            }
            currentBranch = isInside ? [toPx(wx, wy)] : [];
            prevWx = wx;
            prevWy = isFiniteWy ? wy : null;
            continue;
          }

          if (isInside) {
            if (!wasInside && prevWx !== null && prevWy !== null && Number.isFinite(prevWy)) {
              const boundY = prevWy > yCapWorld ? yCapWorld : -yCapWorld;
              const t = (boundY - prevWy) / (wy - prevWy);
              if (t >= 0 && t <= 1) {
                currentBranch.push(toPx(prevWx + (wx - prevWx) * t, boundY));
              }
            }
            currentBranch.push(toPx(wx, wy));
          } else {
            if (wasInside && prevWx !== null && prevWy !== null && isFiniteWy) {
              const boundY = wy > yCapWorld ? yCapWorld : -yCapWorld;
              const t = (boundY - prevWy) / (wy - prevWy);
              if (t >= 0 && t <= 1) {
                currentBranch.push(toPx(prevWx + (wx - prevWx) * t, boundY));
              }
            }
            if (currentBranch.length >= 2) {
              addCurveStroke(currentBranch, branchIdx++, false, sp.idx, sp.color);
            }
            currentBranch = [];
          }

          prevWx = wx;
          prevWy = isFiniteWy ? wy : null;
        }
        if (currentBranch.length >= 2) {
          addCurveStroke(currentBranch, branchIdx++, false, sp.idx, sp.color);
        }
      }

      // Step 2: Add quantitative ticks & labels for all curves on the shared axes
      for (const sp of specs) {
        if (!sp.isQuantitative) continue;
        if (sp.kind === 'line') {
          const eps = 1e-6;
          const xInt = Math.abs(sp.D) > eps ? -sp.G / sp.D : 0;
          const yInt = Math.abs(sp.E) > eps ? -sp.G / sp.E : 0;
          if (Math.abs(sp.D) > eps && Math.abs(xInt) > 1e-4) {
            const pxInt = centerX + (xInt / sharedXSpan) * plotHalfW;
            addXAxisTickAndLabel(pxInt, formatNumLabel(xInt), yInt < -1e-4);
          }
          if (Math.abs(sp.E) > eps && Math.abs(yInt) > 1e-4) {
            const pyInt = centerY - (yInt / sharedYSpan) * plotHalfH;
            addYAxisTickAndLabel(pyInt, formatNumLabel(yInt), xInt > 1e-4);
          }
        } else if (sp.kind === 'parabola') {
          if (sp.disc > 1e-5) {
            const sqrtD = Math.sqrt(sp.disc);
            const r1 = (-sp.pb - sqrtD) / (2 * sp.pa);
            const r2 = (-sp.pb + sqrtD) / (2 * sp.pa);
            for (const r of [Math.min(r1, r2), Math.max(r1, r2)]) {
              if (Math.abs(r) > 1e-4) {
                const px = centerX + (r / sharedXSpan) * plotHalfW;
                addXAxisTickAndLabel(px, formatNumLabel(r), sp.pa < 0, r < sp.xv ? -4 : 4);
              }
            }
          } else if (Math.abs(sp.disc) <= 1e-5 && Math.abs(sp.xv) > 1e-4) {
            const px = centerX + (sp.xv / sharedXSpan) * plotHalfW;
            addXAxisTickAndLabel(px, formatNumLabel(sp.xv), sp.pa < 0);
          }
          if (Math.abs(sp.pc) > 1e-4) {
            const pyc = centerY - (sp.pc / sharedYSpan) * plotHalfH;
            addYAxisTickAndLabel(pyc, formatNumLabel(sp.pc), true, 0);
          }
        } else {
          const y0Val = sp.fnEval(0);
          if (Number.isFinite(y0Val) && Math.abs(y0Val) > 1e-4 && Math.abs(y0Val) <= sharedYSpan * 0.92) {
            const py0 = centerY - (y0Val / sharedYSpan) * plotHalfH;
            addYAxisTickAndLabel(py0, formatNumLabel(y0Val), true, 0);
          }
          const foundRoots: number[] = [];
          const rootScanSteps = 140;
          const scanRange = sharedXSpan * 0.92;
          for (let i = 0; i < rootScanSteps; i++) {
            const xA = -scanRange + (2 * scanRange * i) / rootScanSteps;
            const xB = -scanRange + (2 * scanRange * (i + 1)) / rootScanSteps;
            const yA = sp.fnEval(xA);
            const yB = sp.fnEval(xB);
            if (!Number.isFinite(yA) || !Number.isFinite(yB)) continue;
            if (Math.abs(yA - yB) > sharedYSpan * 1.2) continue;
            let rootCand: number | null = null;
            if (Math.abs(yA) <= 1e-5) {
              rootCand = xA;
            } else if (yA * yB < 0) {
              let lo = xA;
              let hi = xB;
              let fLo = yA;
              for (let iter = 0; iter < 14; iter++) {
                const mid = 0.5 * (lo + hi);
                const fMid = sp.fnEval(mid);
                if (!Number.isFinite(fMid)) break;
                if (fLo * fMid <= 0) hi = mid;
                else {
                  lo = mid;
                  fLo = fMid;
                }
              }
              rootCand = 0.5 * (lo + hi);
            }
            if (
              rootCand !== null &&
              Math.abs(rootCand) > 0.06 * sharedXSpan &&
              !foundRoots.some((r) => Math.abs(r - rootCand!) < 0.1 * sharedXSpan)
            ) {
              foundRoots.push(rootCand);
            }
          }
          if (foundRoots.length <= 4) {
            for (const r of foundRoots) {
              const px = centerX + (r / sharedXSpan) * plotHalfW;
              addXAxisTickAndLabel(px, formatNumLabel(r), false);
            }
          }
        }
      }

      // Step 3: Place colored curve labels (`y_1`, `y_2`, etc.) near the tip of each curve
      for (const sp of specs) {
        addCurveNameLabel(sp.idx, sp.curveLabel, sp.color);
      }

      if (strokes.length > 2) {
        const labelsSummary = specs.map((s) => s.curveLabel.replace('_', '')).join(', ');
        return {
          strokes,
          texts,
          groupId,
          kindLabel: `Κοινό Σύστημα Αξόνων (${labelsSummary})`,
        };
      }
    }
  }

  let kindLabel = 'Συνάρτηση';

  // Step A: Test if F(x, y) is an exact polynomial of degree <= 2 (Line, Circle, Ellipse, Parabola, or Conic Hyperbola):
  // F(x, y) = A*x^2 + B*x*y + C*y^2 + D*x + E*y + G
  const f00 = evalF(0, 0);
  const f10 = evalF(1, 0);
  const fm10 = evalF(-1, 0);
  const f01 = evalF(0, 1);
  const f0m1 = evalF(0, -1);
  const f11 = evalF(1, 1);

  const canBeConic =
    Number.isFinite(f00) &&
    Number.isFinite(f10) &&
    Number.isFinite(fm10) &&
    Number.isFinite(f01) &&
    Number.isFinite(f0m1) &&
    Number.isFinite(f11);

  if (canBeConic) {
    const G = f00;
    const D = (f10 - fm10) / 2;
    const E = (f01 - f0m1) / 2;
    const A = (f10 + fm10) / 2 - G;
    const C = (f01 + f0m1) / 2 - G;
    const B = f11 - (A + C + D + E + G);

    const testPts = [
      [2.3, -1.7],
      [-0.7, 3.1],
      [1.4, 2.2],
      [-2.1, -1.3],
      [0.6, -0.9],
    ];
    const isExactQuadraticOrLinear = testPts.every(([tx, ty]) => {
      const actual = evalF(tx, ty);
      if (!Number.isFinite(actual)) return false;
      const pred = A * tx * tx + B * tx * ty + C * ty * ty + D * tx + E * ty + G;
      const scale = Math.max(1, Math.abs(actual), Math.abs(pred));
      return Math.abs(actual - pred) <= 1e-5 * scale;
    });

    if (isExactQuadraticOrLinear) {
      const eps = 1e-6;
      const hasQuad = Math.abs(A) > eps || Math.abs(B) > eps || Math.abs(C) > eps;

      // 1. LINE: D*x + E*y + G = 0
      if (!hasQuad && (Math.abs(D) > eps || Math.abs(E) > eps)) {
        kindLabel = 'Ευθεία';
        const xInt = Math.abs(D) > eps ? -G / D : 0;
        const yInt = Math.abs(E) > eps ? -G / E : 0;
        const maxIntercept = Math.max(
          1.25,
          Math.abs(xInt) > eps ? Math.abs(xInt) * 1.35 : 0,
          Math.abs(yInt) > eps ? Math.abs(yInt) * 1.35 : 0
        );
        let wSpan = maxIntercept;
        let hSpan = maxIntercept;
        if (
          (!isOrthonormalAxes || Math.abs(D / (E || 1)) >= 2.2) &&
          Math.abs(D) > eps &&
          Math.abs(E) > eps
        ) {
          const slope = -D / E;
          hSpan = Math.max(1.4, Math.abs(yInt) > eps ? Math.abs(yInt) * 1.85 : 2.0);
          const xReach = Math.max(
            Math.abs((hSpan - yInt) / slope),
            Math.abs((-hSpan - yInt) / slope),
            Math.abs(xInt)
          );
          wSpan = Math.max(1.2, xReach * 1.25);
        }

        // Clip infinite line D*x + E*y + G = 0 to [-wSpan, wSpan] x [-hSpan, hSpan]
        const boxHits: { x: number; y: number }[] = [];
        if (Math.abs(E) > eps) {
          for (const bx of [-wSpan, wSpan]) {
            const by = (-G - D * bx) / E;
            if (by >= -hSpan - 1e-5 && by <= hSpan + 1e-5) {
              boxHits.push({ x: bx, y: by });
            }
          }
        }
        if (Math.abs(D) > eps) {
          for (const by of [-hSpan, hSpan]) {
            const bx = (-G - E * by) / D;
            if (bx >= -wSpan - 1e-5 && bx <= wSpan + 1e-5) {
              if (!boxHits.some((p) => Math.hypot(p.x - bx, p.y - by) < 1e-4)) {
                boxHits.push({ x: bx, y: by });
              }
            }
          }
        }
        if (boxHits.length >= 2) {
          const p0 = boxHits[0];
          const p1 = boxHits[boxHits.length - 1];
          addCurveStroke(
            [
              {
                x: centerX + (p0.x / wSpan) * plotHalfW,
                y: centerY - (p0.y / hSpan) * plotHalfH,
              },
              {
                x: centerX + (p1.x / wSpan) * plotHalfW,
                y: centerY - (p1.y / hSpan) * plotHalfH,
              },
            ],
            0,
            true
          );
          if (isQuantitative) {
            if (Math.abs(D) > eps && Math.abs(xInt) > 1e-4) {
              const pxInt = centerX + (xInt / wSpan) * plotHalfW;
              addXAxisTickAndLabel(pxInt, formatNumLabel(xInt), yInt < -1e-4);
            }
            if (Math.abs(E) > eps && Math.abs(yInt) > 1e-4) {
              const pyInt = centerY - (yInt / hSpan) * plotHalfH;
              addYAxisTickAndLabel(pyInt, formatNumLabel(yInt), xInt > 1e-4);
            }
            if (Math.abs(G) <= eps && Math.abs(D) > eps && Math.abs(E) > eps) {
              const slope = -D / E;
              const px1 = centerX + (1 / wSpan) * plotHalfW;
              const py1 = centerY - (slope / hSpan) * plotHalfH;
              addDashedCoordProjection(px1, py1, '1', formatNumLabel(slope));
            }
          }
          addCurveNameLabel(0, singleCurveLabel, curveColor);
          return { strokes, texts, groupId, kindLabel };
        }
      }

      // 2. CIRCLE OR ELLIPSE: B ≈ 0 and A * C > 0
      if (Math.abs(B) <= eps && A * C > eps * eps) {
        const x0 = -D / (2 * A);
        const y0 = -E / (2 * C);
        const rhsConst = A * x0 * x0 + C * y0 * y0 - G;
        const absK = Math.abs(rhsConst) > eps ? Math.abs(rhsConst) : Math.abs(A);
        const aSemi = Math.sqrt(absK / Math.abs(A));
        const bSemi = Math.sqrt(absK / Math.abs(C));
        const isCircle = Math.abs(aSemi - bSemi) <= 1e-3 * Math.max(aSemi, bSemi);
        kindLabel = isCircle ? 'Κύκλος' : 'Έλλειψη';

        const maxCenterOffset = Math.max(Math.abs(x0), Math.abs(y0));
        const baseRadiusPx = Math.min(plotHalfW, plotHalfH) * (maxCenterOffset > 0.05 ? 0.58 : 0.80);
        let rxPx = baseRadiusPx;
        let ryPx = baseRadiusPx;

        if (!isCircle) {
          if (aSemi > bSemi) {
            const ratio = Math.min(0.64, Math.max(0.34, bSemi / aSemi));
            rxPx = baseRadiusPx * 1.08;
            ryPx = rxPx * ratio;
          } else {
            const ratio = Math.min(0.64, Math.max(0.34, aSemi / bSemi));
            ryPx = baseRadiusPx * 1.08;
            rxPx = ryPx * ratio;
          }
        }

        const worldRef = Math.max(aSemi, bSemi, 1e-4);
        const cxPx = centerX + (x0 / (worldRef * 1.8)) * plotHalfW;
        const cyPx = centerY - (y0 / (worldRef * 1.8)) * plotHalfH;

        strokes.push({
          id: `st-${nowId}-crv-ellipse`,
          tool: 'pen',
          color: curveColor,
          width: 3.0,
          opacity: 1,
          points: [
            { x: cxPx, y: cyPx - ryPx, pressure: 0.7 },
            { x: cxPx + rxPx, y: cyPx, pressure: 0.7 },
            { x: cxPx, y: cyPx + ryPx, pressure: 0.7 },
            { x: cxPx - rxPx, y: cyPx, pressure: 0.7 },
          ],
          layerId,
          groupId,
          isShape: true,
          shapeType: 'ellipse',
        });

        if (maxCenterOffset <= 0.05) {
          let lblXPos = '';
          let lblXNeg = '';
          let lblYPos = '';
          let lblYNeg = '';
          if (isQuantitative) {
            const aStr = formatNumLabel(aSemi);
            const bStr = formatNumLabel(bSemi);
            lblXPos = aStr;
            lblXNeg = `-${aStr}`;
            lblYPos = bStr;
            lblYNeg = `-${bStr}`;
          } else if (/\b[rR]\b/.test(normalized)) {
            lblXPos = 'R';
            lblXNeg = '-R';
            lblYPos = 'R';
            lblYNeg = '-R';
          } else if (hasBothAB) {
            lblXPos = 'a';
            lblXNeg = '-a';
            lblYPos = 'b';
            lblYNeg = '-b';
          }
          if (lblXPos) {
            addXAxisTickAndLabel(cxPx - rxPx, lblXNeg, true, -6);
            addXAxisTickAndLabel(cxPx + rxPx, lblXPos, true, 6);
            addYAxisTickAndLabel(cyPx - ryPx, lblYPos, false, 0);
            addYAxisTickAndLabel(cyPx + ryPx, lblYNeg, false, 0);
          }
        } else if (isQuantitative) {
          addDashedCoordProjection(cxPx, cyPx, formatNumLabel(x0), formatNumLabel(y0));
        }

        addCurveNameLabel(0, singleCurveLabel, curveColor);
        return { strokes, texts, groupId, kindLabel };
      }

      // 3. VERTICAL PARABOLA: A != 0, C ≈ 0, B ≈ 0, E != 0 -> y = a*x^2 + b*x + c
      if (Math.abs(B) <= eps && Math.abs(A) > eps && Math.abs(C) <= eps && Math.abs(E) > eps) {
        kindLabel = 'Παραβολή';
        const pa = -A / E;
        const pb = -D / E;
        const pc = -G / E;
        const xv = -pb / (2 * pa);
        const yv = pa * xv * xv + pb * xv + pc;
        const disc = pb * pb - 4 * pa * pc;
        const rootSpan = disc > 0 ? Math.sqrt(disc) / Math.abs(2 * pa) : 0;
        const halfDomainX = Math.max(1.45, rootSpan * 1.4, Math.abs(xv) * 0.6 + 1.35);
        const xSpan = Math.max(Math.abs(xv) + halfDomainX, 1.55);
        const yAtEdge1 = pa * (xv + halfDomainX) * (xv + halfDomainX) + pb * (xv + halfDomainX) + pc;
        const ySpan = Math.max(Math.abs(yv) * 1.3, Math.abs(yAtEdge1) * 0.96, Math.abs(pc) * 1.25, 1.25);

        const pts: { x: number; y: number }[] = [];
        const steps = 80;
        const xMin = Math.max(-xSpan, xv - halfDomainX);
        const xMax = Math.min(xSpan, xv + halfDomainX);
        for (let i = 0; i <= steps; i++) {
          const wx = xMin + ((xMax - xMin) * i) / steps;
          const wy = pa * wx * wx + pb * wx + pc;
          if (Math.abs(wy) <= ySpan * 1.08) {
            pts.push({
              x: centerX + (wx / xSpan) * plotHalfW,
              y: centerY - (wy / ySpan) * plotHalfH,
            });
          }
        }
        addCurveStroke(pts, 0, false);

        if (isQuantitative) {
          // 1. Roots on X-axis (where y = 0)
          if (disc > 1e-5) {
            const sqrtD = Math.sqrt(disc);
            const r1 = (-pb - sqrtD) / (2 * pa);
            const r2 = (-pb + sqrtD) / (2 * pa);
            const roots = [Math.min(r1, r2), Math.max(r1, r2)];
            for (const r of roots) {
              if (Math.abs(r) > 1e-4) {
                const px = centerX + (r / xSpan) * plotHalfW;
                addXAxisTickAndLabel(px, formatNumLabel(r), pa < 0, r < xv ? -5 : 5);
              }
            }
          } else if (Math.abs(disc) <= 1e-5 && Math.abs(xv) > 1e-4) {
            const px = centerX + (xv / xSpan) * plotHalfW;
            addXAxisTickAndLabel(px, formatNumLabel(xv), pa < 0);
          }

          // 2. Y-intercept (x = 0, y = pc)
          if (Math.abs(pc) > 1e-4) {
            const pyc = centerY - (pc / ySpan) * plotHalfH;
            addYAxisTickAndLabel(pyc, formatNumLabel(pc), true, 0);
          }

          // 3. Off-axis vertex projection (xv, yv)
          if (Math.abs(xv) > 0.08 && Math.abs(yv) > 1e-4) {
            const pxv = centerX + (xv / xSpan) * plotHalfW;
            const pyv = centerY - (yv / ySpan) * plotHalfH;
            addDashedCoordProjection(pxv, pyv, formatNumLabel(xv), formatNumLabel(yv));
          }
        }

        addCurveNameLabel(0, singleCurveLabel, curveColor);
        return { strokes, texts, groupId, kindLabel };
      }

      // 4. HORIZONTAL PARABOLA: C != 0, A ≈ 0, B ≈ 0, D != 0 -> x = a*y^2 + b*y + c (e.g. y^2 = 2px)
      if (Math.abs(B) <= eps && Math.abs(C) > eps && Math.abs(A) <= eps && Math.abs(D) > eps) {
        kindLabel = 'Παραβολή';
        const pa = -C / D;
        const pb = -E / D;
        const pc = -G / D;
        const yv = -pb / (2 * pa);
        const xv = pa * yv * yv + pb * yv + pc;
        const disc = pb * pb - 4 * pa * pc;
        const rootSpan = disc > 0 ? Math.sqrt(disc) / Math.abs(2 * pa) : 0;
        const halfDomainY = Math.max(1.45, rootSpan * 1.4, Math.abs(yv) * 0.6 + 1.35);
        const ySpan = Math.max(Math.abs(yv) + halfDomainY, 1.55);
        const xAtEdge = pa * (yv + halfDomainY) * (yv + halfDomainY) + pb * (yv + halfDomainY) + pc;
        const xSpan = Math.max(Math.abs(xv) * 1.3, Math.abs(xAtEdge) * 0.96, Math.abs(pc) * 1.25, 1.25);

        const pts: { x: number; y: number }[] = [];
        const steps = 80;
        const yMin = Math.max(-ySpan, yv - halfDomainY);
        const yMax = Math.min(ySpan, yv + halfDomainY);
        for (let i = 0; i <= steps; i++) {
          const wy = yMin + ((yMax - yMin) * i) / steps;
          const wx = pa * wy * wy + pb * wy + pc;
          if (Math.abs(wx) <= xSpan * 1.08) {
            pts.push({
              x: centerX + (wx / xSpan) * plotHalfW,
              y: centerY - (wy / ySpan) * plotHalfH,
            });
          }
        }
        addCurveStroke(pts, 0, false);

        if (isQuantitative) {
          if (disc > 1e-5) {
            const sqrtD = Math.sqrt(disc);
            const r1 = (-pb - sqrtD) / (2 * pa);
            const r2 = (-pb + sqrtD) / (2 * pa);
            for (const r of [Math.min(r1, r2), Math.max(r1, r2)]) {
              if (Math.abs(r) > 1e-4) {
                const py = centerY - (r / ySpan) * plotHalfH;
                addYAxisTickAndLabel(py, formatNumLabel(r), pa > 0, r < yv ? 8 : -8);
              }
            }
          }
          if (Math.abs(pc) > 1e-4) {
            const pxc = centerX + (pc / xSpan) * plotHalfW;
            addXAxisTickAndLabel(pxc, formatNumLabel(pc), false);
          }
        }

        addCurveNameLabel(0, singleCurveLabel, curveColor);
        return { strokes, texts, groupId, kindLabel };
      }

      // 5. CONIC HYPERBOLA: B ≈ 0 and A * C < 0 (e.g. x^2/a^2 - y^2/b^2 = 1 or y^2/b^2 - x^2/a^2 = 1)
      if (Math.abs(B) <= eps && A * C < -eps * eps) {
        kindLabel = 'Υπερβολή';
        const x0 = -D / (2 * A);
        const y0 = -E / (2 * C);
        const K = A * x0 * x0 + C * y0 * y0 - G;
        const effK = Math.abs(K) > eps ? K : A;
        const aSemi = Math.sqrt(Math.abs(effK / A));
        const bSemi = Math.sqrt(Math.abs(effK / C));
        const opensEastWest = effK / A > 0;

        const xSpan = Math.max(aSemi * 2.15, Math.abs(x0) + aSemi * 1.95, 1.5);
        const ySpan = Math.max(bSemi * 2.15, Math.abs(y0) + bSemi * 1.95, 1.5);
        const steps = 72;

        if (opensEastWest) {
          // x = x0 ± a * sqrt(1 + (y - y0)^2 / b^2)
          const branchRight: { x: number; y: number }[] = [];
          const branchLeft: { x: number; y: number }[] = [];
          const yRange = ySpan * 0.92;
          for (let i = 0; i <= steps; i++) {
            const wy = -yRange + (2 * yRange * i) / steps;
            const rad = aSemi * Math.sqrt(1 + ((wy - y0) * (wy - y0)) / (bSemi * bSemi));
            const wxR = x0 + rad;
            const wxL = x0 - rad;
            if (Math.abs(wxR) <= xSpan * 1.08) {
              branchRight.push({
                x: centerX + (wxR / xSpan) * plotHalfW,
                y: centerY - (wy / ySpan) * plotHalfH,
              });
            }
            if (Math.abs(wxL) <= xSpan * 1.08) {
              branchLeft.push({
                x: centerX + (wxL / xSpan) * plotHalfW,
                y: centerY - (wy / ySpan) * plotHalfH,
              });
            }
          }
          addCurveStroke(branchRight, 0, false);
          addCurveStroke(branchLeft, 1, false);
          if (isQuantitative && Math.abs(y0) <= 0.05) {
            const pxL = centerX + ((x0 - aSemi) / xSpan) * plotHalfW;
            const pxR = centerX + ((x0 + aSemi) / xSpan) * plotHalfW;
            addXAxisTickAndLabel(pxL, formatNumLabel(x0 - aSemi), false, -6);
            addXAxisTickAndLabel(pxR, formatNumLabel(x0 + aSemi), false, 6);
          }
          addCurveNameLabel(0, singleCurveLabel, curveColor);
          return { strokes, texts, groupId, kindLabel };
        } else {
          // y = y0 ± b * sqrt(1 + (x - x0)^2 / a^2)
          const branchTop: { x: number; y: number }[] = [];
          const branchBot: { x: number; y: number }[] = [];
          const xRange = xSpan * 0.92;
          for (let i = 0; i <= steps; i++) {
            const wx = -xRange + (2 * xRange * i) / steps;
            const rad = bSemi * Math.sqrt(1 + ((wx - x0) * (wx - x0)) / (aSemi * aSemi));
            const wyT = y0 + rad;
            const wyB = y0 - rad;
            if (Math.abs(wyT) <= ySpan * 1.08) {
              branchTop.push({
                x: centerX + (wx / xSpan) * plotHalfW,
                y: centerY - (wyT / ySpan) * plotHalfH,
              });
            }
            if (Math.abs(wyB) <= ySpan * 1.08) {
              branchBot.push({
                x: centerX + (wx / xSpan) * plotHalfW,
                y: centerY - (wyB / ySpan) * plotHalfH,
              });
            }
          }
          addCurveStroke(branchTop, 0, false);
          addCurveStroke(branchBot, 1, false);
          if (isQuantitative && Math.abs(x0) <= 0.05) {
            const pyT = centerY - ((y0 + bSemi) / ySpan) * plotHalfH;
            const pyB = centerY - ((y0 - bSemi) / ySpan) * plotHalfH;
            addYAxisTickAndLabel(pyT, formatNumLabel(y0 + bSemi), false, -8);
            addYAxisTickAndLabel(pyB, formatNumLabel(y0 - bSemi), false, 8);
          }
          addCurveNameLabel(0, singleCurveLabel, curveColor);
          return { strokes, texts, groupId, kindLabel };
        }
      }

      // 6. RECTANGULAR HYPERBOLA: B != 0, A ≈ 0, C ≈ 0 -> B*x*y + D*x + E*y + G = 0 (e.g. x*y = c)
      if (Math.abs(B) > eps && Math.abs(A) <= eps && Math.abs(C) <= eps) {
        kindLabel = 'Υπερβολή';
        const xAsym = -E / B;
        const yAsym = -D / B;
        const numK = (D * E) / (B * B) - G / B;
        const effC = Math.abs(numK) > eps ? numK : 1.2;
        const sVal = Math.sqrt(Math.abs(effC));
        const span = Math.max(sVal * 3.0, Math.abs(xAsym) + sVal * 2.5, Math.abs(yAsym) + sVal * 2.5, 2.5);

        const branch1: { x: number; y: number }[] = [];
        const branch2: { x: number; y: number }[] = [];
        const steps = 64;
        const tMin = sVal * 0.36;
        const tMax = sVal * 2.75;
        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          const dx = tMin * Math.pow(tMax / tMin, u);
          const dy = effC / dx;
          // Positive dx branch
          branch1.push({
            x: centerX + ((xAsym + dx) / span) * plotHalfW,
            y: centerY - ((yAsym + dy) / span) * plotHalfH,
          });
          // Negative dx branch
          branch2.push({
            x: centerX + ((xAsym - dx) / span) * plotHalfW,
            y: centerY - ((yAsym - dy) / span) * plotHalfH,
          });
        }
        addCurveStroke(branch1, 0, false);
        addCurveStroke(branch2, 1, false);
        addCurveNameLabel(0, singleCurveLabel, curveColor);
        return { strokes, texts, groupId, kindLabel };
      }
    }
  }

  // Step B: Check if explicit function y = f(x) (either LHS is 'y' and RHS has no 'y', or RHS is 'y' and LHS has no 'y')
  const isLhsY = lhsStr === 'y' && !/\by\b/.test(rhsStr);
  const isRhsY = rhsStr === 'y' && !/\by\b/.test(lhsStr);
  if (isLhsY || isRhsY) {
    const fnEval = isLhsY ? (x: number) => evalRhs(x, 0) : (x: number) => evalLhs(x, 0);
    const fnStr = isLhsY ? rhsStr : lhsStr;

    if (/\//.test(fnStr) && /x/.test(fnStr.split('/')[1] || '')) {
      kindLabel = 'Υπερβολή';
    } else if (/\^/.test(fnStr)) {
      kindLabel = 'Πολυώνυμο';
    } else if (/SIN|COS|TAN/i.test(fnStr)) {
      kindLabel = 'Τριγωνομετρική';
    }

    // Choose domain xSpan and range ySpan to capture roots, extrema, or periods cleanly
    let xSpan = /SIN|COS|TAN/i.test(fnStr) ? (fnStr.includes('π') ? 2.1 : 6.5) : 3.2;
    const sampleCheck: { x: number; y: number }[] = [];
    for (let sx = -4.5; sx <= 4.5; sx += 0.1) {
      const sy = fnEval(sx);
      if (Number.isFinite(sy) && Math.abs(sy) < 80) {
        sampleCheck.push({ x: sx, y: sy });
      }
    }
    // Find turning points (local extrema) to size window cleanly
    let maxExtremaX = 0;
    let maxExtremaY = 0;
    for (let i = 1; i < sampleCheck.length - 1; i++) {
      const yPrev = sampleCheck[i - 1].y;
      const yCur = sampleCheck[i].y;
      const yNext = sampleCheck[i + 1].y;
      if ((yCur > yPrev && yCur > yNext) || (yCur < yPrev && yCur < yNext)) {
        maxExtremaX = Math.max(maxExtremaX, Math.abs(sampleCheck[i].x));
        maxExtremaY = Math.max(maxExtremaY, Math.abs(yCur));
      }
    }
    if (maxExtremaX > 0.2 && !/SIN|COS|TAN/i.test(fnStr)) {
      xSpan = Math.max(2.4, Math.min(6.0, maxExtremaX * 2.1));
    }

    // Compute robust ySpan (75th percentile / extrema so vertical asymptotes like 1/x don't flatten the curve!)
    const validAbsY: number[] = [];
    for (let i = 0; i <= 120; i++) {
      const wx = -xSpan + (2 * xSpan * i) / 120;
      if (Math.abs(wx) < 0.08) continue;
      const wy = fnEval(wx);
      if (Number.isFinite(wy) && Math.abs(wy) < 200) {
        validAbsY.push(Math.abs(wy));
      }
    }
    validAbsY.sort((a, b) => a - b);
    const p75 = validAbsY.length > 0 ? validAbsY[Math.floor(validAbsY.length * 0.75)] : 2.5;
    const ySpan =
      /SIN|COS/i.test(fnStr) && maxExtremaY > 1e-4
        ? maxExtremaY * 1.18
        : Math.max(1.1, maxExtremaY * 1.25, Math.min(18, p75 * 1.18));

    // Sample continuous branches, splitting across vertical asymptotes or domain gaps
    const numSteps = 160;
    let currentBranch: { x: number; y: number }[] = [];
    let branchIdx = 0;
    let prevWy: number | null = null;

    for (let i = 0; i <= numSteps; i++) {
      const wx = -xSpan + (2 * xSpan * i) / numSteps;
      const wy = fnEval(wx);
      const isJump =
        prevWy !== null &&
        Number.isFinite(wy) &&
        Math.abs(wy - prevWy) > ySpan * 1.35 &&
        wy * prevWy < 0;

      if (!Number.isFinite(wy) || Math.abs(wy) > ySpan * 1.06 || isJump) {
        if (currentBranch.length >= 2) {
          addCurveStroke(currentBranch, branchIdx++, false);
        }
        currentBranch = [];
        prevWy = Number.isFinite(wy) ? wy : null;
        if (Number.isFinite(wy) && Math.abs(wy) <= ySpan * 1.06 && isJump) {
          currentBranch.push({
            x: centerX + (wx / xSpan) * plotHalfW,
            y: centerY - (wy / ySpan) * plotHalfH,
          });
        }
        continue;
      }

      currentBranch.push({
        x: centerX + (wx / xSpan) * plotHalfW,
        y: centerY - (wy / ySpan) * plotHalfH,
      });
      prevWy = wy;
    }
    if (currentBranch.length >= 2) {
      addCurveStroke(currentBranch, branchIdx++, false);
    }

    if (strokes.length > 2 && /SIN|COS/i.test(fnStr) && maxExtremaY > 1e-4) {
      // For sine / cosine functions (sin(x), ημ(χ), cos(x), συν(χ)), mark +ymax and -ymax on Y-axis with dashed amplitude guides!
      const pyTop = centerY - (maxExtremaY / ySpan) * plotHalfH;
      const pyBot = centerY + (maxExtremaY / ySpan) * plotHalfH;
      const topLbl = isQuantitative ? formatNumLabel(maxExtremaY) : 'A';
      const botLbl = isQuantitative ? `-${formatNumLabel(maxExtremaY)}` : '-A';
      strokes.push({
        id: `st-${nowId}-trig-gtop`,
        tool: 'pen',
        color: '#2563eb',
        width: 1.6,
        opacity: 0.85,
        lineStyle: 'dashed',
        points: [
          { x: centerX - plotHalfW, y: pyTop, pressure: 0.7 },
          { x: centerX + plotHalfW, y: pyTop, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-guide-top',
      });
      strokes.push({
        id: `st-${nowId}-trig-gbot`,
        tool: 'pen',
        color: '#2563eb',
        width: 1.6,
        opacity: 0.85,
        lineStyle: 'dashed',
        points: [
          { x: centerX - plotHalfW, y: pyBot, pressure: 0.7 },
          { x: centerX + plotHalfW, y: pyBot, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-guide-bottom',
      });
      addYAxisTickAndLabel(pyTop, topLbl, true, 0);
      addYAxisTickAndLabel(pyBot, botLbl, true, 0);
    } else if (strokes.length > 2 && isQuantitative) {
      // 1. Y-intercept (x = 0, y0 = f(0))
      const y0Val = fnEval(0);
      if (Number.isFinite(y0Val) && Math.abs(y0Val) > 1e-4 && Math.abs(y0Val) <= ySpan * 0.95) {
        const py0 = centerY - (y0Val / ySpan) * plotHalfH;
        addYAxisTickAndLabel(py0, formatNumLabel(y0Val), true, 0);
      }

      // 2. X-intercepts (real roots f(x) = 0 in [-xSpan * 0.92, xSpan * 0.92])
      const foundRoots: number[] = [];
      const rootScanSteps = 160;
      const scanRange = xSpan * 0.92;
      for (let i = 0; i < rootScanSteps; i++) {
        const xA = -scanRange + (2 * scanRange * i) / rootScanSteps;
        const xB = -scanRange + (2 * scanRange * (i + 1)) / rootScanSteps;
        const yA = fnEval(xA);
        const yB = fnEval(xB);
        if (!Number.isFinite(yA) || !Number.isFinite(yB)) continue;
        if (Math.abs(yA - yB) > ySpan * 1.2) continue; // skip asymptote jumps
        let rootCand: number | null = null;
        if (Math.abs(yA) <= 1e-5) {
          rootCand = xA;
        } else if (yA * yB < 0) {
          let lo = xA;
          let hi = xB;
          let fLo = yA;
          for (let iter = 0; iter < 14; iter++) {
            const mid = 0.5 * (lo + hi);
            const fMid = fnEval(mid);
            if (!Number.isFinite(fMid)) break;
            if (fLo * fMid <= 0) {
              hi = mid;
            } else {
              lo = mid;
              fLo = fMid;
            }
          }
          rootCand = 0.5 * (lo + hi);
        }
        if (
          rootCand !== null &&
          Math.abs(rootCand) > 0.07 * xSpan &&
          !foundRoots.some((r) => Math.abs(r - rootCand!) < 0.14 * xSpan)
        ) {
          foundRoots.push(rootCand);
        }
      }
      if (foundRoots.length <= 4) {
        for (const r of foundRoots) {
          const px = centerX + (r / xSpan) * plotHalfW;
          addXAxisTickAndLabel(px, formatNumLabel(r), false);
        }
      }
    }

    if (strokes.length > 2) {
      addCurveNameLabel(0, singleCurveLabel, curveColor);
      return { strokes, texts, groupId, kindLabel };
    }
  }

  // Step C: General Implicit Contour Plotter (2-Pass Adaptive Marching Squares on F(x, y) = 0 so the curve fills ~80% of the axes!)
  const findContourExtent = (testSpan: number, nSteps: number) => {
    let maxAbsX = 0;
    let maxAbsY = 0;
    let count = 0;
    const vals: number[][] = [];
    for (let r = 0; r <= nSteps; r++) {
      const row: number[] = [];
      const wy = testSpan - (2 * testSpan * r) / nSteps;
      for (let c = 0; c <= nSteps; c++) {
        const wx = -testSpan + (2 * testSpan * c) / nSteps;
        row.push(evalF(wx, wy));
      }
      vals.push(row);
    }
    const updatePt = (x1: number, y1: number, v1: number, x2: number, y2: number, v2: number) => {
      const denom = v1 - v2;
      const t = Math.abs(denom) > 1e-9 ? Math.max(0, Math.min(1, v1 / denom)) : 0.5;
      const wx = x1 + (x2 - x1) * t;
      const wy = y1 + (y2 - y1) * t;
      maxAbsX = Math.max(maxAbsX, Math.abs(wx));
      maxAbsY = Math.max(maxAbsY, Math.abs(wy));
      count++;
    };
    for (let r = 0; r < nSteps; r++) {
      const wyTop = testSpan - (2 * testSpan * r) / nSteps;
      const wyBot = testSpan - (2 * testSpan * (r + 1)) / nSteps;
      for (let c = 0; c < nSteps; c++) {
        const wxLeft = -testSpan + (2 * testSpan * c) / nSteps;
        const wxRight = -testSpan + (2 * testSpan * (c + 1)) / nSteps;
        const vTL = vals[r][c];
        const vTR = vals[r][c + 1];
        const vBR = vals[r + 1][c + 1];
        const vBL = vals[r + 1][c];
        if (!Number.isFinite(vTL) || !Number.isFinite(vTR) || !Number.isFinite(vBR) || !Number.isFinite(vBL)) {
          continue;
        }
        if ((vTL >= 0) !== (vTR >= 0)) updatePt(wxLeft, wyTop, vTL, wxRight, wyTop, vTR);
        if ((vTR >= 0) !== (vBR >= 0)) updatePt(wxRight, wyTop, vTR, wxRight, wyBot, vBR);
        if ((vBR >= 0) !== (vBL >= 0)) updatePt(wxRight, wyBot, vBR, wxLeft, wyBot, vBL);
        if ((vBL >= 0) !== (vTL >= 0)) updatePt(wxLeft, wyBot, vBL, wxLeft, wyTop, vTL);
      }
    }
    return { maxAbsX, maxAbsY, count };
  };

  let scout = findContourExtent(3.2, 48);
  if (scout.count === 0) {
    scout = findContourExtent(10.0, 56);
  }

  const gridN = 76;
  const maxCurveSpan = Math.max(scout.maxAbsX, scout.maxAbsY, 0.4);
  const aspectRatio =
    scout.maxAbsX > 0.1 && scout.maxAbsY > 0.1
      ? Math.max(scout.maxAbsX / scout.maxAbsY, scout.maxAbsY / scout.maxAbsX)
      : 1;
  // Fit the contour tightly so it occupies ~80% of the coordinate axes!
  const wSpan =
    scout.count > 0
      ? (aspectRatio > 1.8 ? Math.max(0.25, scout.maxAbsX) : maxCurveSpan) * 1.04
      : 3.0;
  const hSpan =
    scout.count > 0
      ? (aspectRatio > 1.8 ? Math.max(0.25, scout.maxAbsY) : maxCurveSpan) * 1.04
      : 3.0;
  const gridVals: number[][] = [];
  for (let r = 0; r <= gridN; r++) {
    const row: number[] = [];
    const wy = hSpan - (2 * hSpan * r) / gridN;
    for (let c = 0; c <= gridN; c++) {
      const wx = -wSpan + (2 * wSpan * c) / gridN;
      row.push(evalF(wx, wy));
    }
    gridVals.push(row);
  }

  type Seg = { p1: { x: number; y: number }; p2: { x: number; y: number }; used?: boolean };
  const segs: Seg[] = [];

  const interpPt = (
    x1: number,
    y1: number,
    v1: number,
    x2: number,
    y2: number,
    v2: number
  ): { x: number; y: number } => {
    const denom = v1 - v2;
    const t = Math.abs(denom) > 1e-9 ? Math.max(0, Math.min(1, v1 / denom)) : 0.5;
    const wx = x1 + (x2 - x1) * t;
    const wy = y1 + (y2 - y1) * t;
    return {
      x: centerX + (wx / wSpan) * plotHalfW,
      y: centerY - (wy / hSpan) * plotHalfH,
    };
  };

  for (let r = 0; r < gridN; r++) {
    const wyTop = hSpan - (2 * hSpan * r) / gridN;
    const wyBot = hSpan - (2 * hSpan * (r + 1)) / gridN;
    for (let c = 0; c < gridN; c++) {
      const wxLeft = -wSpan + (2 * wSpan * c) / gridN;
      const wxRight = -wSpan + (2 * wSpan * (c + 1)) / gridN;
      const vTL = gridVals[r][c];
      const vTR = gridVals[r][c + 1];
      const vBR = gridVals[r + 1][c + 1];
      const vBL = gridVals[r + 1][c];
      if (
        !Number.isFinite(vTL) ||
        !Number.isFinite(vTR) ||
        !Number.isFinite(vBR) ||
        !Number.isFinite(vBL)
      ) {
        continue;
      }
      const edgePts: { x: number; y: number }[] = [];
      if ((vTL >= 0) !== (vTR >= 0)) {
        edgePts.push(interpPt(wxLeft, wyTop, vTL, wxRight, wyTop, vTR));
      }
      if ((vTR >= 0) !== (vBR >= 0)) {
        edgePts.push(interpPt(wxRight, wyTop, vTR, wxRight, wyBot, vBR));
      }
      if ((vBR >= 0) !== (vBL >= 0)) {
        edgePts.push(interpPt(wxRight, wyBot, vBR, wxLeft, wyBot, vBL));
      }
      if ((vBL >= 0) !== (vTL >= 0)) {
        edgePts.push(interpPt(wxLeft, wyBot, vBL, wxLeft, wyTop, vTL));
      }
      if (edgePts.length === 2) {
        segs.push({ p1: edgePts[0], p2: edgePts[1] });
      }
    }
  }

  // Chain segments into continuous polylines
  let chainIdx = 0;
  for (let i = 0; i < segs.length; i++) {
    if (segs[i].used) continue;
    segs[i].used = true;
    const poly: { x: number; y: number }[] = [segs[i].p1, segs[i].p2];
    let extended = true;
    while (extended) {
      extended = false;
      const tail = poly[poly.length - 1];
      const head = poly[0];
      for (let j = 0; j < segs.length; j++) {
        if (segs[j].used) continue;
        if (Math.hypot(segs[j].p1.x - tail.x, segs[j].p1.y - tail.y) < 3.5) {
          segs[j].used = true;
          poly.push(segs[j].p2);
          extended = true;
          break;
        }
        if (Math.hypot(segs[j].p2.x - tail.x, segs[j].p2.y - tail.y) < 3.5) {
          segs[j].used = true;
          poly.push(segs[j].p1);
          extended = true;
          break;
        }
        if (Math.hypot(segs[j].p1.x - head.x, segs[j].p1.y - head.y) < 3.5) {
          segs[j].used = true;
          poly.unshift(segs[j].p2);
          extended = true;
          break;
        }
        if (Math.hypot(segs[j].p2.x - head.x, segs[j].p2.y - head.y) < 3.5) {
          segs[j].used = true;
          poly.unshift(segs[j].p1);
          extended = true;
          break;
        }
      }
    }
    if (poly.length >= 3) {
      addCurveStroke(poly, chainIdx++, false);
    }
  }

  if (strokes.length <= 2) {
    return null;
  }

  // Quantitative Axis Intercepts for General Implicit Curves F(x, y) = 0
  // (e.g. Heart curve `(x^2+y^2-1)^3 - x^2*y^3 = 0` -> x-intercepts at -1, 1 and y-intercepts at -1, 1)
  if (isQuantitative) {
    const find1DRoots = (fn1D: (t: number) => number, span: number): number[] => {
      const roots: number[] = [];
      const steps = 200;
      const range = span * 0.98;
      for (let i = 0; i < steps; i++) {
        const tA = -range + (2 * range * i) / steps;
        const tB = -range + (2 * range * (i + 1)) / steps;
        const vA = fn1D(tA);
        const vB = fn1D(tB);
        if (!Number.isFinite(vA) || !Number.isFinite(vB)) continue;
        let rootCand: number | null = null;
        if (Math.abs(vA) <= 1e-6) {
          rootCand = tA;
        } else if ((vA > 0) !== (vB > 0)) {
          let lo = tA;
          let hi = tB;
          let fLo = vA;
          for (let iter = 0; iter < 18; iter++) {
            const mid = 0.5 * (lo + hi);
            const fMid = fn1D(mid);
            if (!Number.isFinite(fMid)) break;
            if ((fLo > 0) !== (fMid > 0) || fMid === 0) {
              hi = mid;
            } else {
              lo = mid;
              fLo = fMid;
            }
          }
          rootCand = 0.5 * (lo + hi);
        }
        if (
          rootCand !== null &&
          Math.abs(rootCand) > 0.08 * span &&
          !roots.some((r) => Math.abs(r - rootCand!) < 0.14 * span)
        ) {
          roots.push(rootCand);
        }
      }
      return roots;
    };

    const xIntercepts = find1DRoots((wx) => evalF(wx, 0), wSpan);
    if (xIntercepts.length <= 4) {
      for (const rx of xIntercepts) {
        const px = centerX + (rx / wSpan) * plotHalfW;
        addXAxisTickAndLabel(px, formatNumLabel(rx), true, rx < 0 ? -10 : 10);
      }
    }

    const yIntercepts = find1DRoots((wy) => evalF(0, wy), hSpan);
    if (yIntercepts.length <= 4) {
      for (const ry of yIntercepts) {
        const py = centerY - (ry / hSpan) * plotHalfH;
        addYAxisTickAndLabel(py, formatNumLabel(ry), false, ry > 0 ? -10 : 11);
      }
    }
  }

  addCurveNameLabel(0, singleCurveLabel, curveColor);
  return { strokes, texts, groupId, kindLabel };
}
