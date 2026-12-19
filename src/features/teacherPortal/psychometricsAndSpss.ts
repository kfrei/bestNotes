import type { StepAnswerRecord, WorksheetSubmission } from './types';

/**
 * Pure TypeScript Psychometric & SPSS-ready Statistical Analysis Engine
 * for ExplainBoards Live Worksheets (GIREP / STEM Education Research grade).
 *
 * Computes:
 * - Descriptive Statistics (N, Mean, SD, Median, IQR, Min, Max, Skewness, Kurtosis)
 * - Score Distribution Histogram (0-100% in 10% bins)
 * - Reliability: Cronbach's Alpha (KR-20 for dichotomous items)
 * - Item Analysis: Difficulty (p-value), Point-Biserial Discrimination (r_pb), Mean Attempts, Albert Usage
 * - Albert Scaffolding Effect: None vs Hint vs AI Tutor + Welch's Independent t-test + Cohen's d
 * - Class Comparison: One-Way ANOVA (F, df1, df2, p-value, eta-squared)
 * - Correlations: Pearson r + two-tailed p-value
 * - Longitudinal Multi-Worksheet Comparison on matched student cohort (Paired t-test + Pearson r)
 * - 1-click SPSS Numeric CSV + SPSS Syntax (.sps) export
 */

export interface DescriptiveStats {
  n: number;
  mean: number;
  sd: number;
  median: number;
  q1: number;
  q3: number;
  iqr: number;
  min: number;
  max: number;
  skewness: number;
  kurtosis: number;
}

export interface ItemAnalysisRow {
  stepNumber: number;
  title: string;
  n: number;
  difficultyP: number; // 0..1
  discriminationR: number; // point-biserial -1..1
  meanAttempts: number;
  hintPct: number;
  agentPct: number;
  meanAlbertTurns: number;
  verdict: 'easy' | 'ideal' | 'hard' | 'review';
}

export interface ClassGroupStats {
  className: string;
  n: number;
  meanPct: number;
  sdPct: number;
  medianPct: number;
}

export interface ScaffoldingGroupStats {
  mode: 'none' | 'hint' | 'agent';
  labelEl: string;
  nResponses: number;
  successPct: number;
  meanAttempts: number;
}

export interface TTestResult {
  t: number;
  df: number;
  pApprox: number;
  cohensD: number;
  meanA: number;
  meanB: number;
  nA: number;
  nB: number;
}

export interface AnovaResult {
  f: number;
  dfBetween: number;
  dfWithin: number;
  etaSquared: number;
  pApprox: number;
}

export interface LongitudinalPairResult {
  ws1Title: string;
  ws2Title: string;
  matchedN: number;
  mean1: number;
  mean2: number;
  deltaMean: number;
  pairedT: number;
  pApprox: number;
  cohensDz: number;
  pearsonR: number;
}

export interface WithinItemScaffoldingRow {
  stepNumber: number;
  title: string;
  noneN: number;
  nonePct: number;
  hintN: number;
  hintPct: number;
  agentN: number;
  agentPct: number;
}

export interface WorksheetStatisticalReport {
  descPct: DescriptiveStats;
  histogramBins: Array<{ label: string; min: number; max: number; count: number }>;
  cronbachAlpha: number | null;
  itemAnalysis: ItemAnalysisRow[];
  withinItemComparisons: WithinItemScaffoldingRow[];
  classGroups: ClassGroupStats[];
  classAnova: AnovaResult | null;
  scaffoldingGroups: ScaffoldingGroupStats[];
  albertEffectTTest: TTestResult | null;
  attemptsScoreCorr: { r: number; pApprox: number; n: number } | null;
  albertScoreCorr: { r: number; pApprox: number; n: number } | null;
}

function mean(xs: number[]): number {
  if (xs.length === 0) return 0;
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

function sampleVariance(xs: number[], m?: number): number {
  if (xs.length < 2) return 0;
  const mu = m ?? mean(xs);
  let sum = 0;
  for (const x of xs) sum += (x - mu) * (x - mu);
  return sum / (xs.length - 1);
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

export function computeDescriptiveStats(values: number[]): DescriptiveStats {
  const n = values.length;
  if (n === 0) {
    return { n: 0, mean: 0, sd: 0, median: 0, q1: 0, q3: 0, iqr: 0, min: 0, max: 0, skewness: 0, kurtosis: 0 };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const m = mean(values);
  const v = sampleVariance(values, m);
  const sd = Math.sqrt(v);
  const q1 = quantile(sorted, 0.25);
  const median = quantile(sorted, 0.5);
  const q3 = quantile(sorted, 0.75);

  let m3 = 0;
  let m4 = 0;
  if (sd > 1e-9 && n >= 3) {
    for (const x of values) {
      const z = (x - m) / sd;
      m3 += z * z * z;
      m4 += z * z * z * z;
    }
    m3 /= n;
    m4 = m4 / n - 3;
  }

  return {
    n,
    mean: m,
    sd,
    median,
    q1,
    q3,
    iqr: q3 - q1,
    min: sorted[0],
    max: sorted[n - 1],
    skewness: m3,
    kurtosis: m4,
  };
}

/** Standard normal two-tailed p-value approximation (Abramowitz & Stegun 7.1.26) */
function normalTwoTailedP(z: number): number {
  const az = Math.abs(z);
  const t = 1 / (1 + 0.2316419 * az);
  const poly =
    t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  const pdf = Math.exp(-0.5 * az * az) / Math.sqrt(2 * Math.PI);
  return Math.max(0.0001, Math.min(1, 2 * pdf * poly));
}

/** Two-tailed p-value approximation for t-statistic using Wilson-Hilferty / normal adjustment */
function tTwoTailedP(tVal: number, df: number): number {
  if (!Number.isFinite(tVal) || df <= 0) return 1;
  const at = Math.abs(tVal);
  // Accurate Cornish-Fisher transform from t(df) to z for df >= 4
  const z =
    df >= 30
      ? at
      : at * (1 - 1 / (4 * Math.max(2, df))) / Math.sqrt(1 + (at * at) / (2 * Math.max(2, df)));
  return normalTwoTailedP(z);
}

/** Right-tail p-value approximation for F(df1, df2) using Wilson-Hilferty transform */
function fRightTailP(fVal: number, df1: number, df2: number): number {
  if (!Number.isFinite(fVal) || fVal <= 0 || df1 < 1 || df2 < 2) return 1;
  const a = 2 / (9 * df1);
  const b = 2 / (9 * df2);
  const num = Math.pow(fVal, 1 / 3) * (1 - b) - (1 - a);
  const den = Math.sqrt(b * Math.pow(fVal, 2 / 3) + a);
  if (den <= 1e-9) return 1;
  const z = num / den;
  if (z <= 0) return Math.min(1, 0.5 + (1 - normalTwoTailedP(z)) / 2);
  return Math.max(0.0001, normalTwoTailedP(z) / 2);
}

export function computePearsonCorrelation(
  xs: number[],
  ys: number[]
): { r: number; pApprox: number; n: number } | null {
  const n = Math.min(xs.length, ys.length);
  if (n < 4) return null;
  const mx = mean(xs);
  const my = mean(ys);
  let num = 0;
  let dx2 = 0;
  let dy2 = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx;
    const dy = ys[i] - my;
    num += dx * dy;
    dx2 += dx * dx;
    dy2 += dy * dy;
  }
  const den = Math.sqrt(dx2 * dy2);
  if (den <= 1e-9) return { r: 0, pApprox: 1, n };
  const r = Math.max(-1, Math.min(1, num / den));
  const t = Math.abs(r) >= 0.9999 ? 10 : (r * Math.sqrt(n - 2)) / Math.sqrt(Math.max(1e-9, 1 - r * r));
  return { r, pApprox: tTwoTailedP(t, n - 2), n };
}

export function computeWelchTTest(groupA: number[], groupB: number[]): TTestResult | null {
  if (groupA.length < 3 || groupB.length < 3) return null;
  const mA = mean(groupA);
  const mB = mean(groupB);
  const vA = sampleVariance(groupA, mA);
  const vB = sampleVariance(groupB, mB);
  const se2 = vA / groupA.length + vB / groupB.length;
  if (se2 <= 1e-9) return null;
  const t = (mA - mB) / Math.sqrt(se2);
  const df =
    (se2 * se2) /
    ((vA * vA) / (groupA.length * groupA.length * (groupA.length - 1)) +
      (vB * vB) / (groupB.length * groupB.length * (groupB.length - 1)));
  const pooledSd = Math.sqrt(
    ((groupA.length - 1) * vA + (groupB.length - 1) * vB) / (groupA.length + groupB.length - 2)
  );
  const cohensD = pooledSd > 1e-9 ? (mA - mB) / pooledSd : 0;
  return {
    t,
    df,
    pApprox: tTwoTailedP(t, df),
    cohensD,
    meanA: mA,
    meanB: mB,
    nA: groupA.length,
    nB: groupB.length,
  };
}

export function computeOneWayAnova(groups: number[][]): AnovaResult | null {
  const valid = groups.filter((g) => g.length >= 2);
  if (valid.length < 2) return null;
  const all = valid.flat();
  const grandMean = mean(all);
  let ssBetween = 0;
  let ssWithin = 0;
  for (const g of valid) {
    const gm = mean(g);
    ssBetween += g.length * (gm - grandMean) * (gm - grandMean);
    for (const x of g) ssWithin += (x - gm) * (x - gm);
  }
  const dfBetween = valid.length - 1;
  const dfWithin = all.length - valid.length;
  if (dfWithin < 2 || ssWithin <= 1e-9) return null;
  const msBetween = ssBetween / dfBetween;
  const msWithin = ssWithin / dfWithin;
  const f = msBetween / msWithin;
  const etaSquared = ssBetween / Math.max(1e-9, ssBetween + ssWithin);
  return {
    f,
    dfBetween,
    dfWithin,
    etaSquared,
    pApprox: fRightTailP(f, dfBetween, dfWithin),
  };
}

export function computeWorksheetStatisticalReport(
  submissions: WorksheetSubmission[]
): WorksheetStatisticalReport {
  const pcts = submissions.map((s) =>
    s.totalGradable > 0 ? (s.correctCount / s.totalGradable) * 100 : 0
  );
  const descPct = computeDescriptiveStats(pcts);

  // Histogram 0..100% in 10% bins
  const histogramBins = Array.from({ length: 10 }, (_, idx) => {
    const min = idx * 10;
    const max = idx === 9 ? 100 : min + 9;
    return {
      label: idx === 9 ? '90–100' : `${min}–${max}`,
      min,
      max,
      count: 0,
    };
  });
  for (const p of pcts) {
    const binIdx = Math.min(9, Math.max(0, Math.floor(p / 10)));
    histogramBins[binIdx].count += 1;
  }

  // Collect all unique step numbers
  const stepMeta = new Map<number, string>();
  for (const s of submissions) {
    for (const a of Object.values(s.answers)) {
      if (a.stepNumber > 0 && !stepMeta.has(a.stepNumber)) {
        stepMeta.set(a.stepNumber, a.blockTitle || `Βήμα ${a.stepNumber}`);
      }
    }
  }
  const stepNumbers = Array.from(stepMeta.keys()).sort((a, b) => a - b);

  // Build N x K dichotomous score matrix for Cronbach's Alpha & Item Analysis
  const itemVectors: number[][] = stepNumbers.map(() => []);
  const totalScores: number[] = [];

  for (const s of submissions) {
    const byStep = new Map<number, StepAnswerRecord>();
    Object.values(s.answers).forEach((a) => byStep.set(a.stepNumber, a));
    let total = 0;
    stepNumbers.forEach((sn, k) => {
      const rec = byStep.get(sn);
      const val = rec?.status === 'correct' ? 1 : 0;
      itemVectors[k].push(val);
      total += val;
    });
    totalScores.push(total);
  }

  // Cronbach's Alpha: (K / (K - 1)) * (1 - sum(var_i) / var_total)
  let cronbachAlpha: number | null = null;
  const K = stepNumbers.length;
  if (K >= 2 && submissions.length >= 5) {
    const varTotal = sampleVariance(totalScores);
    if (varTotal > 1e-9) {
      const sumItemVars = itemVectors.reduce((acc, vec) => acc + sampleVariance(vec), 0);
      cronbachAlpha = (K / (K - 1)) * (1 - sumItemVars / varTotal);
    }
  }

  // Item Analysis rows
  const itemAnalysis: ItemAnalysisRow[] = stepNumbers.map((sn, k) => {
    const vec = itemVectors[k];
    const recs: StepAnswerRecord[] = [];
    for (const s of submissions) {
      const found = Object.values(s.answers).find((a) => a.stepNumber === sn);
      if (found) recs.push(found);
    }
    const n = recs.length;
    const difficultyP = n > 0 ? recs.filter((r) => r.status === 'correct').length / n : 0;
    const restTotals = totalScores.map((tot, i) => tot - vec[i]);
    const corr = computePearsonCorrelation(vec, restTotals);
    const discriminationR = corr ? corr.r : 0;
    const meanAttempts = n > 0 ? mean(recs.map((r) => r.attempts || 1)) : 0;
    const hintPct = n > 0 ? (recs.filter((r) => r.albertHintOpened).length / n) * 100 : 0;
    const agentRecs = recs.filter((r) => (r.albertTurnsCount || 0) > 0);
    const agentPct = n > 0 ? (agentRecs.length / n) * 100 : 0;
    const meanAlbertTurns =
      agentRecs.length > 0 ? mean(agentRecs.map((r) => r.albertTurnsCount || 0)) : 0;

    let verdict: ItemAnalysisRow['verdict'] = 'ideal';
    if (discriminationR < 0.15) verdict = 'review';
    else if (difficultyP > 0.85) verdict = 'easy';
    else if (difficultyP < 0.35) verdict = 'hard';

    return {
      stepNumber: sn,
      title: stepMeta.get(sn) || `Βήμα ${sn}`,
      n,
      difficultyP,
      discriminationR,
      meanAttempts,
      hintPct,
      agentPct,
      meanAlbertTurns,
      verdict,
    };
  });

  // Within-item scaffolding comparison (None vs Hint vs Albert AI inside the exact same question!)
  const withinItemComparisons: WithinItemScaffoldingRow[] = [];
  for (const sn of stepNumbers) {
    const noneArr: number[] = [];
    const hintArr: number[] = [];
    const agentArr: number[] = [];
    for (const s of submissions) {
      const rec = Object.values(s.answers).find((a) => a.stepNumber === sn);
      if (!rec) continue;
      const ok = rec.status === 'correct' ? 100 : 0;
      if ((rec.albertTurnsCount || 0) > 0) agentArr.push(ok);
      else if (rec.albertHintOpened) hintArr.push(ok);
      else noneArr.push(ok);
    }
    if (hintArr.length > 0 || agentArr.length > 0) {
      withinItemComparisons.push({
        stepNumber: sn,
        title: stepMeta.get(sn) || `Βήμα ${sn}`,
        noneN: noneArr.length,
        nonePct: mean(noneArr),
        hintN: hintArr.length,
        hintPct: mean(hintArr),
        agentN: agentArr.length,
        agentPct: mean(agentArr),
      });
    }
  }

  // Class comparison + One-Way ANOVA
  const byClass = new Map<string, number[]>();
  submissions.forEach((s, idx) => {
    const key = s.classSectionNorm || 'Χωρίς Τμήμα';
    const arr = byClass.get(key) || [];
    arr.push(pcts[idx]);
    byClass.set(key, arr);
  });
  const classGroups: ClassGroupStats[] = Array.from(byClass.entries())
    .map(([className, arr]) => {
      const d = computeDescriptiveStats(arr);
      return {
        className,
        n: d.n,
        meanPct: d.mean,
        sdPct: d.sd,
        medianPct: d.median,
      };
    })
    .sort((a, b) => a.className.localeCompare(b.className, 'el'));
  const classAnova = computeOneWayAnova(Array.from(byClass.values()));

  // Albert Scaffolding Effect across all responses (None vs Hint vs AI Agent)
  const noneBin: number[] = [];
  const noneAtt: number[] = [];
  const hintBin: number[] = [];
  const hintAtt: number[] = [];
  const agentBin: number[] = [];
  const agentAtt: number[] = [];

  for (const s of submissions) {
    for (const a of Object.values(s.answers)) {
      const ok = a.status === 'correct' ? 100 : 0;
      const att = a.attempts || 1;
      if ((a.albertTurnsCount || 0) > 0) {
        agentBin.push(ok);
        agentAtt.push(att);
      } else if (a.albertHintOpened) {
        hintBin.push(ok);
        hintAtt.push(att);
      } else {
        noneBin.push(ok);
        noneAtt.push(att);
      }
    }
  }

  const scaffoldingGroups: ScaffoldingGroupStats[] = [
    {
      mode: 'none',
      labelEl: 'Χωρίς Βοήθεια',
      nResponses: noneBin.length,
      successPct: mean(noneBin),
      meanAttempts: mean(noneAtt),
    },
    {
      mode: 'hint',
      labelEl: 'Αλβέρτος Hint',
      nResponses: hintBin.length,
      successPct: mean(hintBin),
      meanAttempts: mean(hintAtt),
    },
    {
      mode: 'agent',
      labelEl: 'Αλβέρτος AI',
      nResponses: agentBin.length,
      successPct: mean(agentBin),
      meanAttempts: mean(agentAtt),
    },
  ];

  const withAlbertBin = [...hintBin, ...agentBin];
  const albertEffectTTest = computeWelchTTest(withAlbertBin, noneBin);

  // Student-level correlations
  const meanAttemptsPerStudent = submissions.map((s) => {
    const vals = Object.values(s.answers).map((a) => a.attempts || 1);
    return vals.length > 0 ? mean(vals) : 0;
  });
  const albertUsesPerStudent = submissions.map((s) =>
    Object.values(s.answers).reduce(
      (acc, a) => acc + (a.albertTurnsCount || 0) + (a.albertHintOpened ? 1 : 0),
      0
    )
  );
  const attemptsScoreCorr = computePearsonCorrelation(meanAttemptsPerStudent, pcts);
  const albertScoreCorr = computePearsonCorrelation(albertUsesPerStudent, pcts);

  return {
    descPct,
    histogramBins,
    cronbachAlpha,
    itemAnalysis,
    withinItemComparisons,
    classGroups,
    classAnova,
    scaffoldingGroups,
    albertEffectTTest,
    attemptsScoreCorr,
    albertScoreCorr,
  };
}

/**
 * Longitudinal (Repeated Measures) analysis when the same student cohort completed 2+ worksheets.
 */
export function computeLongitudinalComparison(
  ws1Subs: WorksheetSubmission[],
  ws2Subs: WorksheetSubmission[]
): LongitudinalPairResult | null {
  if (ws1Subs.length < 3 || ws2Subs.length < 3) return null;
  const map1 = new Map<string, WorksheetSubmission>();
  for (const s of ws1Subs) map1.set(s.studentCodeNorm, s);

  const xs: number[] = [];
  const ys: number[] = [];
  const diffs: number[] = [];
  for (const s2 of ws2Subs) {
    const s1 = map1.get(s2.studentCodeNorm);
    if (!s1) continue;
    const p1 = s1.totalGradable > 0 ? (s1.correctCount / s1.totalGradable) * 100 : 0;
    const p2 = s2.totalGradable > 0 ? (s2.correctCount / s2.totalGradable) * 100 : 0;
    xs.push(p1);
    ys.push(p2);
    diffs.push(p2 - p1);
  }
  if (xs.length < 4) return null;
  const m1 = mean(xs);
  const m2 = mean(ys);
  const md = mean(diffs);
  const sdD = Math.sqrt(sampleVariance(diffs, md));
  const pairedT = sdD > 1e-9 ? md / (sdD / Math.sqrt(diffs.length)) : 0;
  const cohensDz = sdD > 1e-9 ? md / sdD : 0;
  const corr = computePearsonCorrelation(xs, ys);
  return {
    ws1Title: ws1Subs[0].worksheetTitle,
    ws2Title: ws2Subs[0].worksheetTitle,
    matchedN: xs.length,
    mean1: m1,
    mean2: m2,
    deltaMean: md,
    pairedT,
    pApprox: tTwoTailedP(pairedT, diffs.length - 1),
    cohensDz,
    pearsonR: corr ? corr.r : 0,
  };
}

export interface QualitativeSummaryResult {
  worksheetQualityText: string;
  albertImpactText: string;
  groupsAndLongitudinalText: string;
  recommendations: string[];
  plainTextForCopy: string;
}

/**
 * Synthesizes a clear, research-grade Greek qualitative & pedagogical evaluation
 * (including APA-style statistics) from the computed psychometric report.
 */
export function buildQualitativeEvaluationSummary(
  worksheetTitle: string,
  report: WorksheetStatisticalReport,
  longitudinal: LongitudinalPairResult | null
): QualitativeSummaryResult {
  const { descPct, cronbachAlpha, itemAnalysis, withinItemComparisons, albertEffectTTest, classGroups, classAnova } = report;

  const alphaLabel =
    cronbachAlpha === null
      ? 'μη υπολογίσιμη (μικρό δείγμα)'
      : cronbachAlpha >= 0.8
      ? 'υψηλή εσωτερική συνοχή'
      : cronbachAlpha >= 0.7
      ? 'ικανοποιητική εσωτερική συνοχή'
      : cronbachAlpha >= 0.6
      ? 'αποδεκτή διερευνητική συνοχή'
      : 'χαμηλή εσωτερική συνοχή';

  const idealItems = itemAnalysis.filter((i) => i.verdict === 'ideal');
  const easyItems = itemAnalysis.filter((i) => i.verdict === 'easy');
  const hardItems = itemAnalysis.filter((i) => i.verdict === 'hard');
  const reviewItems = itemAnalysis.filter((i) => i.verdict === 'review');

  const worksheetQualityText = `Στο φύλλο «${worksheetTitle}» (N = ${descPct.n} μαθητές), η μέση επίδοση διαμορφώθηκε στο M = ${descPct.mean.toFixed(
    1
  )}% (SD = ${descPct.sd.toFixed(1)}%, Διάμεσος = ${descPct.median.toFixed(1)}%). ${
    cronbachAlpha !== null
      ? `Ο δείκτης αξιοπιστίας Cronbach's α = ${cronbachAlpha.toFixed(3)} υποδηλώνει ${alphaLabel}. `
      : ''
  }Από τις ${itemAnalysis.length} ερωτήσεις, ${idealItems.length} βρίσκονται στο ιδανικό εύρος δυσκολίας & διάκρισης${
    easyItems.length > 0 ? `, ${easyItems.length} κρίθηκαν πολύ εύκολες (${easyItems.map((i) => `Q${i.stepNumber}`).join(', ')})` : ''
  }${
    hardItems.length > 0 ? `, ${hardItems.length} ιδιαίτερα δύσκολες (${hardItems.map((i) => `Q${i.stepNumber}`).join(', ')})` : ''
  }${
    reviewItems.length > 0 ? `, ενώ ${reviewItems.length} εμφανίζουν χαμηλή διάκριση (${reviewItems.map((i) => `Q${i.stepNumber}`).join(', ')}) και προτείνεται έλεγχος διατύπωσης.` : '.'
  }`;

  // 2. Albert Scaffolding Impact
  let albertImpactText = 'Δεν καταγράφηκε χρήση βοήθειας Αλβέρτου σε αυτό το φύλλο εργασίας.';
  if (withinItemComparisons.length > 0) {
    const parts = withinItemComparisons.map((w) => {
      const bits: string[] = [];
      if (w.noneN > 0) bits.push(`Χωρίς: ${w.nonePct.toFixed(1)}%`);
      if (w.hintN > 0) {
        const dH = w.noneN > 0 ? ` (${w.hintPct - w.nonePct >= 0 ? '+' : ''}${(w.hintPct - w.nonePct).toFixed(1)}%)` : '';
        bits.push(`Hint: ${w.hintPct.toFixed(1)}%${dH}`);
      }
      if (w.agentN > 0) {
        const dA = w.noneN > 0 ? ` (${w.agentPct - w.nonePct >= 0 ? '+' : ''}${(w.agentPct - w.nonePct).toFixed(1)}%)` : '';
        bits.push(`Αλβέρτος AI: ${w.agentPct.toFixed(1)}%${dA}`);
      }
      return `Q${w.stepNumber} [${bits.join(' → ')}]`;
    });

    const effectMag =
      albertEffectTTest
        ? Math.abs(albertEffectTTest.cohensD) >= 0.8
          ? 'μεγάλο'
          : Math.abs(albertEffectTTest.cohensD) >= 0.5
          ? 'μέτριο'
          : Math.abs(albertEffectTTest.cohensD) >= 0.2
          ? 'μικρό'
          : 'αμελητέο'
        : '';

    const tSentence = albertEffectTTest
      ? ` Συνολικά, οι απαντήσεις με υποστήριξη Αλβέρτου διέφεραν ${
          albertEffectTTest.pApprox < 0.05 ? 'στατιστικά σημαντικά' : 'μη στατιστικά σημαντικά'
        } από τις απαντήσεις χωρίς βοήθεια (Welch's t(${Math.round(
          albertEffectTTest.df
        )}) = ${albertEffectTTest.t.toFixed(2)}, p ${
          albertEffectTTest.pApprox < 0.001 ? '< .001' : `= ${albertEffectTTest.pApprox.toFixed(3)}`
        }, Cohen's d = ${albertEffectTTest.cohensD.toFixed(2)} — ${effectMag} μέγεθος επίδρασης).`
      : '';

    albertImpactText = `Στις στοχευμένες ερωτήσεις με καθοδήγηση παρατηρήθηκε καθαρή επίδραση των βοηθειών: ${parts.join('; ')}.${tSentence}`;
  }

  // 3. Groups (ANOVA) & Longitudinal
  const groupBits: string[] = [];
  if (classAnova && classGroups.length >= 2) {
    const sorted = [...classGroups].sort((a, b) => b.meanPct - a.meanPct);
    const top = sorted[0];
    const bottom = sorted[sorted.length - 1];
    groupBits.push(
      `Η σύγκριση μεταξύ των ${classGroups.length} ομάδων/τμημάτων έδειξε ${
        classAnova.pApprox < 0.05 ? 'στατιστικά σημαντική διαφορά' : 'ισοδύναμη επίδοση (χωρίς στατιστικά σημαντική διαφορά)'
      } (F(${classAnova.dfBetween}, ${classAnova.dfWithin}) = ${classAnova.f.toFixed(2)}, p ${
        classAnova.pApprox < 0.001 ? '< .001' : `= ${classAnova.pApprox.toFixed(3)}`
      }, η² = ${classAnova.etaSquared.toFixed(3)}), με υψηλότερο μέσο όρο στην ομάδα ${top.className} (${top.meanPct.toFixed(
        1
      )}%) και χαμηλότερο στην ${bottom.className} (${bottom.meanPct.toFixed(1)}%).`
    );
  }
  if (longitudinal) {
    groupBits.push(
      `Διαχρονικά (ίδιο δείγμα N = ${longitudinal.matchedN} μαθητών από «${longitudinal.ws1Title}» σε «${longitudinal.ws2Title}»), καταγράφηκε ${
        longitudinal.deltaMean >= 0 ? 'βελτίωση' : 'μείωση'
      } κατά ${longitudinal.deltaMean >= 0 ? '+' : ''}${longitudinal.deltaMean.toFixed(
        1
      )} ποσοστιαίες μονάδες (Paired t(${longitudinal.matchedN - 1}) = ${longitudinal.pairedT.toFixed(2)}, p ${
        longitudinal.pApprox < 0.001 ? '< .001' : `= ${longitudinal.pApprox.toFixed(3)}`
      }, Cohen's dz = ${longitudinal.cohensDz.toFixed(2)}, σταθερότητα κατάταξης r = ${longitudinal.pearsonR.toFixed(2)}).`
    );
  }
  const groupsAndLongitudinalText =
    groupBits.join(' ') || 'Προσθέστε ≥ 2 τμήματα ή 2ο φύλλο εργασίας στο ίδιο δείγμα για συγκριτική & διαχρονική αποτίμηση.';

  // 4. Concrete Pedagogical Recommendations
  const recommendations: string[] = [];
  if (withinItemComparisons.some((w) => w.agentN > 0 && w.agentPct - w.nonePct >= 10)) {
    recommendations.push(
      'Ο Σωκρατικός Αλβέρτος AI απέδωσε ουσιαστικό μαθησιακό κέρδος στις απαιτητικές ερωτήσεις — διατήρησέ τον σε ασκήσεις υπολογισμού και ερμηνείας διαγραμμάτων.'
    );
  }
  if (hardItems.length > 0) {
    recommendations.push(
      `Ενεργοποίησε Μικρό Hint ή Αλβέρτο AI στις πιο δύσκολες ερωτήσεις χωρίς βοήθεια (${hardItems
        .map((i) => `Q${i.stepNumber}`)
        .join(', ')}) για να μειωθεί η αποθάρρυνση.`
    );
  }
  if (reviewItems.length > 0) {
    recommendations.push(
      `Έλεγξε τη διατύπωση ή τους παραπλανητές στις ${reviewItems
        .map((i) => `Q${i.stepNumber}`)
        .join(', ')} (χαμηλός δείκτης διάκρισης r_pb < 0.15).`
    );
  }
  if (recommendations.length === 0) {
    recommendations.push(
      'Η δομή του φύλλου είναι καλά ισορροπημένη — μπορείς να εξάγεις τα αρχεία SPSS (.csv + .sps) για περαιτέρω παραγοντική ανάλυση ή δημοσίευση.'
    );
  }

  const plainTextForCopy = [
    `ΠΟΙΟΤΙΚΗ ΣΥΝΟΨΗ & ΑΠΟΤΙΜΗΣΗ — ${worksheetTitle}`,
    '',
    `1. Ποιότητα & Αξιοπιστία Φύλλου:\n${worksheetQualityText}`,
    '',
    `2. Επίδραση Βοηθειών Αλβέρτου (Hint & AI):\n${albertImpactText}`,
    '',
    `3. Σύγκριση Ομάδων & Διαχρονική Εξέλιξη:\n${groupsAndLongitudinalText}`,
    '',
    `4. Παιδαγωγικές Προτάσεις:\n${recommendations.map((r) => `- ${r}`).join('\n')}`,
  ].join('\n');

  return {
    worksheetQualityText,
    albertImpactText,
    groupsAndLongitudinalText,
    recommendations,
    plainTextForCopy,
  };
}

/**
 * Builds an SPSS / Jamovi / R ready numeric-coded CSV (1 row per student)
 * plus a companion `.sps` SPSS Syntax script with variable & value labels.
 */
export function buildSpssExportFiles(
  worksheetTitle: string,
  submissions: WorksheetSubmission[]
): { csvContent: string; spsContent: string; baseName: string } {
  const stepNums = Array.from(
    new Set(
      submissions.flatMap((s) => Object.values(s.answers).map((a) => a.stepNumber)).filter((n) => n > 0)
    )
  ).sort((a, b) => a - b);

  const classes = Array.from(new Set(submissions.map((s) => s.classSectionNorm || 'NONE'))).sort();
  const classToCode = new Map<string, number>();
  classes.forEach((c, i) => classToCode.set(c, i + 1));

  const headers = [
    'StudentID',
    'ClassCode',
    'ScorePct',
    'CorrectCount',
    'TotalGradable',
    'MeanAttempts',
    'AlbertHintCount',
    'AlbertTotalTurns',
    'UsedAlbertAny',
    ...stepNums.flatMap((n) => [`Q${n}_Score`, `Q${n}_Attempts`, `Q${n}_AlbertMode`, `Q${n}_AlbertTurns`]),
  ];

  const rows = submissions.map((s, idx) => {
    const byStep = new Map<number, StepAnswerRecord>();
    Object.values(s.answers).forEach((a) => byStep.set(a.stepNumber, a));
    const pct = s.totalGradable > 0 ? Number(((s.correctCount / s.totalGradable) * 100).toFixed(2)) : 0;
    const allAns = Object.values(s.answers);
    const meanAtt =
      allAns.length > 0
        ? Number((allAns.reduce((acc, a) => acc + (a.attempts || 1), 0) / allAns.length).toFixed(2))
        : 0;
    const hintCnt = allAns.filter((a) => a.albertHintOpened).length;
    const turnsSum = allAns.reduce((acc, a) => acc + (a.albertTurnsCount || 0), 0);
    const usedAny = hintCnt > 0 || turnsSum > 0 ? 1 : 0;

    return [
      idx + 1,
      classToCode.get(s.classSectionNorm || 'NONE') || 0,
      pct,
      s.correctCount,
      s.totalGradable,
      meanAtt,
      hintCnt,
      turnsSum,
      usedAny,
      ...stepNums.flatMap((n) => {
        const rec = byStep.get(n);
        const sc = rec?.status === 'correct' ? 1 : 0;
        const att = rec?.attempts || 0;
        const mode = (rec?.albertTurnsCount || 0) > 0 ? 2 : rec?.albertHintOpened ? 1 : 0;
        const trn = rec?.albertTurnsCount || 0;
        return [sc, att, mode, trn];
      }),
    ].join(',');
  });

  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const safeBase = `ExplainBoards_SPSS_${worksheetTitle.replace(/[^a-zA-Z0-9\u0370-\u03ff]+/g, '_').slice(0, 36)}`;

  const classLabels = classes.map((c, i) => `  ${i + 1} '${c}'`).join('\n');
  const qVars = stepNums.map((n) => `Q${n}_Score`).join(' ');
  const spsContent = `* ExplainBoards — Auto-Generated SPSS Syntax for "${worksheetTitle}".
* Import "${safeBase}.csv" first (UTF-8, comma-delimited, variable names on row 1).

VARIABLE LABELS
  StudentID 'Α/Α Μαθητή'
  ClassCode 'Τμήμα'
  ScorePct 'Βαθμολογία (%)'
  CorrectCount 'Σωστές Απαντήσεις'
  MeanAttempts 'Μέσος Όρος Προσπαθειών'
  AlbertHintCount 'Πλήθος Hints Αλβέρτου'
  AlbertTotalTurns 'Σύνολο Ερωταπαντήσεων Αλβέρτου AI'
  UsedAlbertAny 'Χρήση Βοηθού Αλβέρτου (0=Όχι, 1=Ναι)'.

VALUE LABELS
  ClassCode
${classLabels}
  /UsedAlbertAny 0 'Χωρίς Αλβέρτο' 1 'Με Αλβέρτο'.

* 1. Descriptive Statistics.
DESCRIPTIVES VARIABLES=ScorePct MeanAttempts AlbertHintCount AlbertTotalTurns
  /STATISTICS=MEAN STDDEV MIN MAX SKEWNESS KURTOSIS.

* 2. Test Reliability (Cronbach's Alpha).
RELIABILITY
  /VARIABLES=${qVars}
  /SCALE('ALL VARIABLES') ALL
  /MODEL=ALPHA
  /STATISTICS=DESCRIPTIVE SCALE
  /SUMMARY=TOTAL.

* 3. Independent Samples t-Test: Albert Users vs Non-Users.
T-TEST GROUPS=UsedAlbertAny(0 1)
  /VARIABLES=ScorePct MeanAttempts.

* 4. One-Way ANOVA across Classes.
ONEWAY ScorePct BY ClassCode
  /STATISTICS DESCRIPTIVES HOMOGENEITY
  /POSTHOC=TUKEY ALPHA(0.05).

* 5. Pearson Correlations.
CORRELATIONS
  /VARIABLES=ScorePct MeanAttempts AlbertTotalTurns.
`;

  return { csvContent, spsContent, baseName: safeBase };
}
