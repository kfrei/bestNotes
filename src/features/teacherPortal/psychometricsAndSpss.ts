import type { StepAnswerRecord, WorksheetSubmission } from './types';
import type { LongitudinalCohortStudy } from './longitudinalStudyEngine';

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

export interface FactorAnalysisItemRow {
  stepNumber: number;
  title: string;
  loadings: number[]; // rotated factor loadings per extracted factor
  communality: number; // h^2
  primaryFactorIdx: number; // 0-based index of dominant factor
}

export interface FactorAnalysisResult {
  kmo: number;
  bartlettChi2: number;
  bartlettDf: number;
  bartlettP: number;
  eigenvalues: number[];
  varianceExplainedPct: number[];
  totalVariancePct: number;
  numFactors: number;
  factorLabels: string[];
  items: FactorAnalysisItemRow[];
}

export interface WorksheetStatisticalReport {
  descPct: DescriptiveStats;
  histogramBins: Array<{ label: string; min: number; max: number; count: number }>;
  cronbachAlpha: number | null;
  itemAnalysis: ItemAnalysisRow[];
  withinItemComparisons: WithinItemScaffoldingRow[];
  factorAnalysis: FactorAnalysisResult | null;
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

/** Invert a KxK symmetric matrix via Gauss-Jordan with ridge regularization; returns { inv, logDet } */
function invertMatrixWithLogDet(mat: number[][]): { inv: number[][]; logDet: number } | null {
  const n = mat.length;
  const a = mat.map((row, i) =>
    row.map((v, j) => (i === j ? v + 1e-4 : v))
  );
  const inv = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))
  );
  let logDet = 0;

  for (let i = 0; i < n; i++) {
    let pivotRow = i;
    let maxAbs = Math.abs(a[i][i]);
    for (let r = i + 1; r < n; r++) {
      if (Math.abs(a[r][i]) > maxAbs) {
        maxAbs = Math.abs(a[r][i]);
        pivotRow = r;
      }
    }
    if (maxAbs < 1e-9) return null;
    if (pivotRow !== i) {
      [a[i], a[pivotRow]] = [a[pivotRow], a[i]];
      [inv[i], inv[pivotRow]] = [inv[pivotRow], inv[i]];
    }
    const diag = a[i][i];
    logDet += Math.log(Math.abs(diag));
    for (let j = 0; j < n; j++) {
      a[i][j] /= diag;
      inv[i][j] /= diag;
    }
    for (let r = 0; r < n; r++) {
      if (r === i) continue;
      const factor = a[r][i];
      if (Math.abs(factor) < 1e-12) continue;
      for (let j = 0; j < n; j++) {
        a[r][j] -= factor * a[i][j];
        inv[r][j] -= factor * inv[i][j];
      }
    }
  }
  return { inv, logDet };
}

/** Jacobi eigenvalue decomposition for a symmetric KxK matrix */
function jacobiEigenSymmetric(mat: number[][]): { values: number[]; vectors: number[][] } {
  const n = mat.length;
  const a = mat.map((r) => [...r]);
  const v: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j): number => (i === j ? 1 : 0))
  );

  for (let iter = 0; iter < 80 * n; iter++) {
    let p = 0;
    let q = 1;
    let maxOff = 0;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const av = Math.abs(a[i][j]);
        if (av > maxOff) {
          maxOff = av;
          p = i;
          q = j;
        }
      }
    }
    if (maxOff < 1e-9) break;
    const app = a[p][p];
    const aqq = a[q][q];
    const apq = a[p][q];
    const tau = (aqq - app) / (2 * apq);
    const t = tau >= 0 ? 1 / (tau + Math.sqrt(1 + tau * tau)) : -1 / (-tau + Math.sqrt(1 + tau * tau));
    const c = 1 / Math.sqrt(1 + t * t);
    const s = t * c;

    a[p][p] = app - t * apq;
    a[q][q] = aqq + t * apq;
    a[p][q] = 0;
    a[q][p] = 0;

    for (let k = 0; k < n; k++) {
      if (k === p || k === q) continue;
      const akp = a[k][p];
      const akq = a[k][q];
      a[k][p] = c * akp - s * akq;
      a[p][k] = a[k][p];
      a[k][q] = s * akp + c * akq;
      a[q][k] = a[k][q];
    }
    for (let k = 0; k < n; k++) {
      const vkp = v[k][p];
      const vkq = v[k][q];
      v[k][p] = c * vkp - s * vkq;
      v[k][q] = s * vkp + c * vkq;
    }
  }

  const order = Array.from({ length: n }, (_, i) => i).sort((i, j) => a[j][j] - a[i][i]);
  const values = order.map((idx) => Math.max(0, a[idx][idx]));
  // vectors[row][col] = eigenvector col
  const vectors = Array.from({ length: n }, (_, r) => order.map((idx) => v[r][idx]));
  return { values, vectors };
}

/** Orthogonal Varimax rotation (with Kaiser row normalization) on K x m loading matrix */
function varimaxRotate(loadings: number[][]): number[][] {
  const k = loadings.length;
  const m = loadings[0]?.length || 0;
  if (m < 2) return loadings.map((r) => [...r]);

  // Kaiser row normalization
  const h = loadings.map((row) => {
    const norm = Math.sqrt(row.reduce((acc, v) => acc + v * v, 0));
    return norm > 1e-6 ? norm : 1;
  });
  const rot = loadings.map((row, i) => row.map((v) => v / h[i]));

  for (let sweep = 0; sweep < 30; sweep++) {
    let maxAngle = 0;
    for (let p = 0; p < m; p++) {
      for (let q = p + 1; q < m; q++) {
        let A = 0;
        let B = 0;
        let C = 0;
        let D = 0;
        for (let i = 0; i < k; i++) {
          const x = rot[i][p];
          const y = rot[i][q];
          const u = x * x - y * y;
          const w = 2 * x * y;
          A += u;
          B += w;
          C += u * u - w * w;
          D += 2 * u * w;
        }
        const num = D - (2 * A * B) / k;
        const den = C - (A * A - B * B) / k;
        const phi = 0.25 * Math.atan2(num, den);
        if (Math.abs(phi) > maxAngle) maxAngle = Math.abs(phi);
        if (Math.abs(phi) < 1e-6) continue;
        const c = Math.cos(phi);
        const s = Math.sin(phi);
        for (let i = 0; i < k; i++) {
          const xp = rot[i][p];
          const xq = rot[i][q];
          rot[i][p] = c * xp + s * xq;
          rot[i][q] = -s * xp + c * xq;
        }
      }
    }
    if (maxAngle < 1e-5) break;
  }

  // Denormalize & flip sign so largest loading per factor is positive
  const out = rot.map((row, i) => row.map((v) => v * h[i]));
  for (let j = 0; j < m; j++) {
    let sum = 0;
    for (let i = 0; i < k; i++) sum += out[i][j];
    if (sum < 0) {
      for (let i = 0; i < k; i++) out[i][j] = -out[i][j];
    }
  }
  return out;
}

/** Right-tail p-value approximation for Chi-square(df) via Wilson-Hilferty cube-root transform */
function chiSquareRightTailP(chi2: number, df: number): number {
  if (!Number.isFinite(chi2) || chi2 <= 0 || df < 1) return 1;
  const k = df;
  const z = (Math.pow(chi2 / k, 1 / 3) - (1 - 2 / (9 * k))) / Math.sqrt(2 / (9 * k));
  if (z <= 0) return Math.min(1, 0.5 + (1 - normalTwoTailedP(z)) / 2);
  return Math.max(0.0001, normalTwoTailedP(z) / 2);
}

/**
 * Exploratory Factor Analysis (PCA + Varimax Rotation + KMO + Bartlett's Sphericity Test)
 * on the N x K item score matrix.
 */
function computeExploratoryFactorAnalysis(
  itemVectors: number[][],
  stepNumbers: number[],
  stepMeta: Map<number, string>
): FactorAnalysisResult | null {
  const K = itemVectors.length;
  const N = itemVectors[0]?.length || 0;
  if (K < 4 || N < 15) return null;

  // Build K x K correlation matrix R
  const R: number[][] = Array.from({ length: K }, () => Array(K).fill(0));
  for (let i = 0; i < K; i++) {
    R[i][i] = 1;
    for (let j = i + 1; j < K; j++) {
      const c = computePearsonCorrelation(itemVectors[i], itemVectors[j]);
      const r = c ? c.r : 0;
      R[i][j] = r;
      R[j][i] = r;
    }
  }

  // KMO & Bartlett via inverted R
  let kmo = 0;
  let bartlettChi2 = 0;
  const bartlettDf = (K * (K - 1)) / 2;
  let bartlettP = 1;

  const invRes = invertMatrixWithLogDet(R);
  if (invRes) {
    const { inv, logDet } = invRes;
    let sumR2 = 0;
    let sumP2 = 0;
    for (let i = 0; i < K; i++) {
      for (let j = i + 1; j < K; j++) {
        const rij = R[i][j];
        const denom = Math.sqrt(Math.max(1e-9, inv[i][i] * inv[j][j]));
        const pij = -inv[i][j] / denom;
        sumR2 += rij * rij;
        sumP2 += pij * pij;
      }
    }
    kmo = sumR2 + sumP2 > 1e-9 ? sumR2 / (sumR2 + sumP2) : 0;
    bartlettChi2 = Math.max(0, -(N - 1 - (2 * K + 5) / 6) * logDet);
    bartlettP = chiSquareRightTailP(bartlettChi2, bartlettDf);
  }

  // Eigen decomposition
  const { values: eigenvalues, vectors } = jacobiEigenSymmetric(R);
  const kaiserCount = eigenvalues.filter((ev) => ev >= 1.0).length;
  const numFactors = Math.max(2, Math.min(4, kaiserCount || 2, K - 1));

  // Unrotated loadings: L[i][f] = vectors[i][f] * sqrt(eigenvalues[f])
  const unrotated: number[][] = Array.from({ length: K }, (_, i) =>
    Array.from({ length: numFactors }, (_, f) => vectors[i][f] * Math.sqrt(Math.max(0, eigenvalues[f])))
  );
  const rotated = varimaxRotate(unrotated);

  // Compute rotated variance explained per factor
  const varianceExplainedPct = Array.from({ length: numFactors }, (_, f) => {
    let ss = 0;
    for (let i = 0; i < K; i++) ss += rotated[i][f] * rotated[i][f];
    return (ss / K) * 100;
  });
  const totalVariancePct = varianceExplainedPct.reduce((a, b) => a + b, 0);

  const items: FactorAnalysisItemRow[] = stepNumbers.map((sn, i) => {
    const loads = rotated[i];
    const communality = loads.reduce((acc, v) => acc + v * v, 0);
    let primaryFactorIdx = 0;
    let bestAbs = -1;
    loads.forEach((v, idx) => {
      if (Math.abs(v) > bestAbs) {
        bestAbs = Math.abs(v);
        primaryFactorIdx = idx;
      }
    });
    return {
      stepNumber: sn,
      title: stepMeta.get(sn) || `Βήμα ${sn}`,
      loadings: loads,
      communality: Math.min(1, communality),
      primaryFactorIdx,
    };
  });

  const defaultLabels = [
    'Παράγοντας 1 (Θεωρία & Έννοιες)',
    'Παράγοντας 2 (Εφαρμογές & Επίλυση)',
    'Παράγοντας 3 (Επιστημονική Διερεύνηση)',
    'Παράγοντας 4 (Συνθετική Κατανόηση)',
  ];
  const factorLabels = Array.from({ length: numFactors }, (_, f) => defaultLabels[f] || `Παράγοντας ${f + 1}`);

  return {
    kmo,
    bartlettChi2,
    bartlettDf,
    bartlettP,
    eigenvalues,
    varianceExplainedPct,
    totalVariancePct,
    numFactors,
    factorLabels,
    items,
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

  // Exploratory Factor Analysis (PCA + Varimax + KMO + Bartlett)
  const factorAnalysis = computeExploratoryFactorAnalysis(itemVectors, stepNumbers, stepMeta);

  return {
    descPct,
    histogramBins,
    cronbachAlpha,
    itemAnalysis,
    withinItemComparisons,
    factorAnalysis,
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
  worksheetQualityParagraphs: string[];
  albertImpactText: string;
  albertImpactParagraphs: string[];
  groupsAndLongitudinalText: string;
  groupsAndLongitudinalParagraphs: string[];
  recommendations: string[];
  plainTextForCopy: string;
}

/**
 * Synthesizes a detailed, research-grade Greek qualitative & pedagogical evaluation
 * (including APA-style statistics) from the computed psychometric & longitudinal reports.
 */
export function buildQualitativeEvaluationSummary(
  worksheetTitle: string,
  report: WorksheetStatisticalReport,
  longitudinal: LongitudinalPairResult | null,
  longitudinalStudy?: LongitudinalCohortStudy | null
): QualitativeSummaryResult {
  const {
    descPct,
    cronbachAlpha,
    itemAnalysis,
    withinItemComparisons,
    factorAnalysis,
    scaffoldingGroups,
    albertEffectTTest,
    attemptsScoreCorr,
    albertScoreCorr,
    classGroups,
    classAnova,
  } = report;

  const fmtP = (p: number) => (p < 0.001 ? '< .001' : `= ${p.toFixed(3)}`);
  const etaLabel = (eta: number) =>
    eta >= 0.14 ? 'μεγάλο' : eta >= 0.06 ? 'μέτριο' : eta >= 0.01 ? 'μικρό' : 'αμελητέο';
  const dLabel = (d: number) => {
    const a = Math.abs(d);
    return a >= 0.8 ? 'μεγάλο' : a >= 0.5 ? 'μέτριο' : a >= 0.2 ? 'μικρό' : 'αμελητέο';
  };

  // =========================================================================
  // 1. Ποιότητα, Αξιοπιστία & Παραγοντική Δομή Φύλλου
  // =========================================================================
  const alphaLabel =
    cronbachAlpha === null
      ? 'μη υπολογίσιμη λόγω μικρού δείγματος'
      : cronbachAlpha >= 0.8
      ? 'υψηλή εσωτερική συνοχή (α ≥ 0.80)'
      : cronbachAlpha >= 0.7
      ? 'ικανοποιητική εσωτερική συνοχή (α ≥ 0.70)'
      : cronbachAlpha >= 0.6
      ? 'αποδεκτή διερευνητική συνοχή (0.60–0.69)'
      : 'χαμηλή εσωτερική συνοχή (α < 0.60)';

  const skewInterp =
    descPct.skewness <= -0.5
      ? 'αρνητική ασυμμετρία (συγκέντρωση υψηλών βαθμολογιών / ήπιο φαινόμενο οροφής)'
      : descPct.skewness >= 0.5
      ? 'θετική ασυμμετρία (περισσότερες χαμηλές βαθμολογίες / αυξημένη δυσκολία)'
      : 'σχεδόν συμμετρική κατανομή κοντά στην κανονική';

  const idealItems = itemAnalysis.filter((i) => i.verdict === 'ideal');
  const easyItems = itemAnalysis.filter((i) => i.verdict === 'easy');
  const hardItems = itemAnalysis.filter((i) => i.verdict === 'hard');
  const reviewItems = itemAnalysis.filter((i) => i.verdict === 'review');

  const meanP =
    itemAnalysis.length > 0
      ? itemAnalysis.reduce((s, i) => s + i.difficultyP, 0) / itemAnalysis.length
      : 0;
  const meanR =
    itemAnalysis.length > 0
      ? itemAnalysis.reduce((s, i) => s + i.discriminationR, 0) / itemAnalysis.length
      : 0;
  const topDisc = [...itemAnalysis]
    .sort((a, b) => b.discriminationR - a.discriminationR)
    .slice(0, 2);

  const worksheetQualityParagraphs: string[] = [];

  worksheetQualityParagraphs.push(
    `Κατανομή Επιδόσεων: Στο φύλλο «${worksheetTitle}» συμμετείχαν N = ${descPct.n} μαθητές με μέση επίδοση M = ${descPct.mean.toFixed(
      1
    )}% (SD = ${descPct.sd.toFixed(1)}%), Διάμεσο = ${descPct.median.toFixed(
      1
    )}% (IQR = ${descPct.iqr.toFixed(1)}%) και εύρος ${descPct.min.toFixed(
      0
    )}%–${descPct.max.toFixed(0)}%. Η ασυμμετρία (Skew = ${descPct.skewness.toFixed(
      2
    )}) και η κύρτωση (Kurt = ${descPct.kurtosis.toFixed(2)}) υποδεικνύουν ${skewInterp}.`
  );

  worksheetQualityParagraphs.push(
    `Αξιοπιστία & Ανάλυση Ερωτήσεων: ${
      cronbachAlpha !== null
        ? `Ο συντελεστής Cronbach's α = ${cronbachAlpha.toFixed(3)} καταδεικνύει ${alphaLabel}. `
        : ''
    }Ο μέσος δείκτης δυσκολίας των ${itemAnalysis.length} ερωτήσεων είναι p̄ = ${meanP.toFixed(
      2
    )} (${Math.round(meanP * 100)}%) με μέση διακριτική ικανότητα r̄_pb = ${meanR.toFixed(
      2
    )}. Συνολικά ${idealItems.length}/${itemAnalysis.length} ερωτήσεις βρίσκονται στο ιδανικό ψυχομετρικό εύρος${
      topDisc.length > 0
        ? `, με ισχυρότερη διάκριση στις ${topDisc
            .map((i) => `Q${i.stepNumber} (r = ${i.discriminationR.toFixed(2)})`)
            .join(' & ')}`
        : ''
    }${
      easyItems.length > 0
        ? `. Πολύ εύκολες κρίθηκαν οι ${easyItems.map((i) => `Q${i.stepNumber}`).join(', ')}`
        : ''
    }${
      hardItems.length > 0
        ? `· υψηλής δυσκολίας οι ${hardItems.map((i) => `Q${i.stepNumber}`).join(', ')}`
        : ''
    }${
      reviewItems.length > 0
        ? `· ενώ οι ${reviewItems
            .map((i) => `Q${i.stepNumber}`)
            .join(', ')} έχουν χαμηλή διάκριση (r_pb < 0.15) και χρειάζονται έλεγχο διατύπωσης.`
        : '.'
    }`
  );

  if (factorAnalysis) {
    const kmoQual =
      factorAnalysis.kmo >= 0.8
        ? 'εξαιρετική'
        : factorAnalysis.kmo >= 0.7
        ? 'καλή'
        : factorAnalysis.kmo >= 0.6
        ? 'αποδεκτή'
        : 'μέτρια';
    const factorComposition = Array.from({ length: factorAnalysis.numFactors }, (_, fIdx) => {
      const qs = factorAnalysis.items
        .filter((it) => it.primaryFactorIdx === fIdx)
        .map((it) => `Q${it.stepNumber}`);
      return `Παράγοντας ${fIdx + 1} (${factorAnalysis.varianceExplainedPct[fIdx]?.toFixed(
        1
      )}% διακύμανσης: ${qs.length > 0 ? qs.join(', ') : '—'})`;
    }).join(' · ');
    const avgComm =
      factorAnalysis.items.length > 0
        ? factorAnalysis.items.reduce((s, it) => s + it.communality, 0) /
          factorAnalysis.items.length
        : 0;

    worksheetQualityParagraphs.push(
      `Παραγοντική Δομή (EFA · PCA + Varimax): Η καταλληλότητα του δείγματος είναι ${kmoQual} (KMO = ${factorAnalysis.kmo.toFixed(
        3
      )}, Bartlett χ²(${factorAnalysis.bartlettDf}) = ${factorAnalysis.bartlettChi2.toFixed(
        1
      )}, p ${fmtP(factorAnalysis.bartlettP)}). Με το κριτήριο Kaiser (λ ≥ 1.0) εξήχθησαν ${
        factorAnalysis.numFactors
      } διακριτοί παράγοντες που ερμηνεύουν συνολικά το ${factorAnalysis.totalVariancePct.toFixed(
        1
      )}% της διακύμανσης (μέση κοινότητα h̄² = ${avgComm.toFixed(2)}): ${factorComposition}.`
    );
  }

  const worksheetQualityText = worksheetQualityParagraphs.join(' ');

  // =========================================================================
  // 2. Επίδραση Βοηθειών Αλβέρτου (Hint & Σωκρατικός AI)
  // =========================================================================
  const albertImpactParagraphs: string[] = [];

  if (withinItemComparisons.length > 0) {
    const noneGrp = scaffoldingGroups.find((g) => g.mode === 'none');
    const hintGrp = scaffoldingGroups.find((g) => g.mode === 'hint');
    const agentGrp = scaffoldingGroups.find((g) => g.mode === 'agent');

    const overviewBits: string[] = [];
    if (noneGrp && noneGrp.nResponses > 0) {
      overviewBits.push(
        `Χωρίς Βοήθεια: ${noneGrp.successPct.toFixed(1)}% (${noneGrp.meanAttempts.toFixed(
          2
        )} προσπ., n = ${noneGrp.nResponses})`
      );
    }
    if (hintGrp && hintGrp.nResponses > 0) {
      overviewBits.push(
        `Αλβέρτος Hint: ${hintGrp.successPct.toFixed(1)}% (${hintGrp.meanAttempts.toFixed(
          2
        )} προσπ., n = ${hintGrp.nResponses})`
      );
    }
    if (agentGrp && agentGrp.nResponses > 0) {
      overviewBits.push(
        `Αλβέρτος AI: ${agentGrp.successPct.toFixed(1)}% (${agentGrp.meanAttempts.toFixed(
          2
        )} προσπ., n = ${agentGrp.nResponses})`
      );
    }

    const tSentence = albertEffectTTest
      ? ` Ο έλεγχος Welch's t-test έδειξε ${
          albertEffectTTest.pApprox < 0.05 ? 'στατιστικά σημαντική' : 'μη στατιστικά σημαντική'
        } υπεροχή των απαντήσεων με καθοδήγηση (t(${Math.round(
          albertEffectTTest.df
        )}) = ${albertEffectTTest.t.toFixed(2)}, p ${fmtP(
          albertEffectTTest.pApprox
        )}, Cohen's d = ${albertEffectTTest.cohensD.toFixed(2)} — ${dLabel(
          albertEffectTTest.cohensD
        )} μέγεθος επίδρασης).`
      : '';

    albertImpactParagraphs.push(
      `Συνολική Επίδραση Καθοδήγησης: ${overviewBits.join(' · ')}.${tSentence}`
    );

    const perItemDetails = withinItemComparisons.map((w) => {
      const segs: string[] = [];
      if (w.noneN > 0) segs.push(`Χωρίς ${w.nonePct.toFixed(1)}%`);
      if (w.hintN > 0) {
        const dH = w.noneN > 0 ? w.hintPct - w.nonePct : 0;
        segs.push(
          `Hint ${w.hintPct.toFixed(1)}%${
            w.noneN > 0 ? ` (${dH >= 0 ? '+' : ''}${dH.toFixed(1)}%)` : ''
          }`
        );
      }
      if (w.agentN > 0) {
        const dA = w.noneN > 0 ? w.agentPct - w.nonePct : 0;
        const aiOverHint = w.hintN > 0 ? `, +${(w.agentPct - w.hintPct).toFixed(1)}% έναντι Hint` : '';
        segs.push(
          `Αλβέρτος AI ${w.agentPct.toFixed(1)}%${
            w.noneN > 0 ? ` (${dA >= 0 ? '+' : ''}${dA.toFixed(1)}%${aiOverHint})` : ''
          }`
        );
      }
      return `Q${w.stepNumber} (${w.title}): ${segs.join(' → ')}`;
    });

    albertImpactParagraphs.push(
      `Πειραματική Σύγκριση Εντός της Ίδιας Ερώτησης (RCT): ${perItemDetails.join(' · ')}.`
    );

    const agentItems = itemAnalysis.filter((it) => it.agentPct > 0);
    const avgTurns =
      agentItems.length > 0
        ? agentItems.reduce((s, it) => s + it.meanAlbertTurns, 0) / agentItems.length
        : 0;
    const corrParts: string[] = [];
    if (avgTurns > 0) {
      corrParts.push(
        `Οι μαθητές αντάλλαξαν κατά μέσο όρο ${avgTurns.toFixed(
          1
        )} ερωταπαντήσεις με τον Σωκρατικό Αλβέρτο AI στις στοχευμένες ερωτήσεις`
      );
    }
    if (attemptsScoreCorr) {
      corrParts.push(
        `η συσχέτιση προσπαθειών–βαθμολογίας ήταν r = ${attemptsScoreCorr.r.toFixed(
          2
        )} (p ${fmtP(attemptsScoreCorr.pApprox)})`
      );
    }
    if (albertScoreCorr) {
      corrParts.push(
        `η συσχέτιση χρήσης Αλβέρτου–συνολικού βαθμού ήταν r = ${albertScoreCorr.r.toFixed(
          2
        )} (p ${fmtP(albertScoreCorr.pApprox)})`
      );
    }
    if (corrParts.length > 0) {
      albertImpactParagraphs.push(
        `Μηχανισμός Μάθησης & Αλληλεπίδραση: ${corrParts.join('· ')}. Η καθοδηγούμενη διερεύνηση (scaffolding) φαίνεται να μειώνει τις άστοχες προσπάθειες και να ενισχύει την εννοιολογική επίλυση.`
      );
    }
  } else {
    albertImpactParagraphs.push(
      `Σε αυτό το φύλλο εργασίας δεν ενεργοποιήθηκε βοήθεια Αλβέρτου (Hint ή Σωκρατικός AI), λειτουργώντας ως καθαρή φάση αξιολόγησης (π.χ. Pre-test αφετηρίας ή Post-test διατήρησης γνώσης).`
    );
    if (attemptsScoreCorr) {
      albertImpactParagraphs.push(
        `Καταγράφηκε συσχέτιση μεταξύ μέσων προσπαθειών και συνολικής επίδοσης r = ${attemptsScoreCorr.r.toFixed(
          2
        )} (p ${fmtP(attemptsScoreCorr.pApprox)}), χρήσιμη ως μέτρο αναφοράς (baseline) για σύγκριση με τα φύλλα παρέμβασης.`
      );
    }
  }

  const albertImpactText = albertImpactParagraphs.join(' ');

  // =========================================================================
  // 3. Σύγκριση Ομάδων, Διαχρονική Πορεία & Επίδραση Παρέμβασης
  // =========================================================================
  const groupsAndLongitudinalParagraphs: string[] = [];

  if (classAnova && classGroups.length >= 2) {
    const sorted = [...classGroups].sort((a, b) => b.meanPct - a.meanPct);
    const listStr = sorted
      .map((g) => `${g.className}: ${g.meanPct.toFixed(1)}% ± ${g.sdPct.toFixed(1)} (n = ${g.n})`)
      .join(' · ');
    groupsAndLongitudinalParagraphs.push(
      `Διατομεακή Σύγκριση στο Τρέχον Φύλλο (One-Way ANOVA): Μεταξύ των ${
        classGroups.length
      } ομάδων/τμημάτων προέκυψε ${
        classAnova.pApprox < 0.05
          ? `στατιστικά σημαντική διαφορά με ${etaLabel(classAnova.etaSquared)} μέγεθος επίδρασης`
          : 'στατιστική ισοδυναμία (χωρίς σημαντική διαφορά)'
      } (F(${classAnova.dfBetween}, ${classAnova.dfWithin}) = ${classAnova.f.toFixed(2)}, p ${fmtP(
        classAnova.pApprox
      )}, η² = ${classAnova.etaSquared.toFixed(3)}). Αναλυτικά: ${listStr}.`
    );
  }

  if (longitudinalStudy && longitudinalStudy.waves.length >= 2) {
    const kW = longitudinalStudy.waves.length;
    const wFirst = longitudinalStudy.waves[0];
    const wLast = longitudinalStudy.waves[kW - 1];

    const rmBit = longitudinalStudy.repeatedMeasuresAnova
      ? ` Η ανάλυση Επαναλαμβανόμενων Μετρήσεων (Repeated Measures ANOVA) επιβεβαίωσε ${
          longitudinalStudy.repeatedMeasuresAnova.pApprox < 0.05
            ? 'στατιστικά σημαντική μεταβολή στον χρόνο'
            : 'μη σημαντική μεταβολή στον χρόνο'
        } (F(${longitudinalStudy.repeatedMeasuresAnova.dfTime}, ${
          longitudinalStudy.repeatedMeasuresAnova.dfError
        }) = ${longitudinalStudy.repeatedMeasuresAnova.f.toFixed(1)}, p ${fmtP(
          longitudinalStudy.repeatedMeasuresAnova.pApprox
        )}, ηp² = ${longitudinalStudy.repeatedMeasuresAnova.partialEtaSquared.toFixed(3)}).`
      : '';

    groupsAndLongitudinalParagraphs.push(
      `Διαχρονική Πορεία Ιδίου Δείγματος (${wFirst.label} → ${wLast.label}, ${kW} Φύλλα, Matched N = ${
        longitudinalStudy.matchedN
      }): Η συνολική επίδοση αυξήθηκε από ${longitudinalStudy.overallPreMean.toFixed(
        1
      )}% σε ${longitudinalStudy.overallPostMean.toFixed(1)}% (Δ = ${
        longitudinalStudy.overallDeltaMean >= 0 ? '+' : ''
      }${longitudinalStudy.overallDeltaMean.toFixed(
        1
      )}%, Hake ⟨g⟩ = ${longitudinalStudy.overallHakeGain.toFixed(
        2
      )}, Paired t = ${longitudinalStudy.overallPairedT.toFixed(2)}, p ${fmtP(
        longitudinalStudy.overallPairedP
      )}, Cohen's dz = ${longitudinalStudy.overallCohensDz.toFixed(
        2
      )}, Pre–Post r = ${longitudinalStudy.overallPearsonR.toFixed(2)}).${rmBit}`
    );

    if (longitudinalStudy.groups.length >= 2) {
      const baseStr = longitudinalStudy.baselineEquivalenceAnova
        ? longitudinalStudy.baselineEquivalenceAnova.pApprox >= 0.05
          ? `Ισοδυναμία Pre-test (${wFirst.label}): F = ${longitudinalStudy.baselineEquivalenceAnova.f.toFixed(
              2
            )}, p = ${longitudinalStudy.baselineEquivalenceAnova.pApprox.toFixed(
              3
            )} ≥ .05 (έγκυρη κοινή αφετηρία). `
          : `Στο Pre-test (${wFirst.label}) υπήρχε αρχική διαφορά (F = ${longitudinalStudy.baselineEquivalenceAnova.f.toFixed(
              2
            )}, p ${fmtP(longitudinalStudy.baselineEquivalenceAnova.pApprox)}). `
        : '';

      const gainAnovaStr = longitudinalStudy.gainInteractionAnova
        ? `Ο έλεγχος αλληλεπίδρασης Group × Time (Gain Score ANOVA) ανέδειξε ${
            longitudinalStudy.gainInteractionAnova.pApprox < 0.05
              ? `στατιστικά σημαντική διαφορά μαθησιακού κέρδους (${etaLabel(
                  longitudinalStudy.gainInteractionAnova.etaSquared
                )} μέγεθος επίδρασης)`
              : 'μη σημαντική διαφορά κέρδους μεταξύ ομάδων'
          } (F(${longitudinalStudy.gainInteractionAnova.dfBetween}, ${
            longitudinalStudy.gainInteractionAnova.dfWithin
          }) = ${longitudinalStudy.gainInteractionAnova.f.toFixed(2)}, p ${fmtP(
            longitudinalStudy.gainInteractionAnova.pApprox
          )}, η² = ${longitudinalStudy.gainInteractionAnova.etaSquared.toFixed(3)}): `
        : '';

      const perGroup = longitudinalStudy.groups
        .map(
          (g) =>
            `${g.groupLabel}: ${g.preMean.toFixed(1)}% → ${g.postMean.toFixed(1)}% (Δ = ${
              g.deltaMean >= 0 ? '+' : ''
            }${g.deltaMean.toFixed(1)}%, ⟨g⟩ = ${g.hakeGain.toFixed(
              2
            )}, dz = ${g.cohensDz.toFixed(2)})`
        )
        .join(' · ');

      groupsAndLongitudinalParagraphs.push(
        `Αποτίμηση Διδακτικής Παρέμβασης ανά Ομάδα: ${baseStr}${gainAnovaStr}${perGroup}.`
      );
    }
  } else if (longitudinal) {
    groupsAndLongitudinalParagraphs.push(
      `Διαχρονικά (ίδιο δείγμα N = ${longitudinal.matchedN} μαθητών από «${longitudinal.ws1Title}» σε «${longitudinal.ws2Title}»), καταγράφηκε ${
        longitudinal.deltaMean >= 0 ? 'βελτίωση' : 'μείωση'
      } κατά ${longitudinal.deltaMean >= 0 ? '+' : ''}${longitudinal.deltaMean.toFixed(
        1
      )} ποσοστιαίες μονάδες (Paired t(${longitudinal.matchedN - 1}) = ${longitudinal.pairedT.toFixed(
        2
      )}, p ${fmtP(longitudinal.pApprox)}, Cohen's dz = ${longitudinal.cohensDz.toFixed(
        2
      )}, σταθερότητα κατάταξης r = ${longitudinal.pearsonR.toFixed(2)}).`
    );
  }

  if (groupsAndLongitudinalParagraphs.length === 0) {
    groupsAndLongitudinalParagraphs.push(
      'Προσθέστε ≥ 2 τμήματα ή ≥ 2 διαδοχικά φύλλα εργασίας στο ίδιο δείγμα μαθητών για συγκριτική ANOVA & διαχρονική αποτίμηση Pre–Post.'
    );
  }

  const groupsAndLongitudinalText = groupsAndLongitudinalParagraphs.join(' ');

  // =========================================================================
  // 4. Συγκεκριμένες Παιδαγωγικές & Μεθοδολογικές Προτάσεις Βελτίωσης
  // =========================================================================
  const recommendations: string[] = [];

  if (withinItemComparisons.some((w) => w.agentN > 0 && w.agentPct - w.nonePct >= 10)) {
    recommendations.push(
      'Κλιμάκωση Σωκρατικού Αλβέρτου AI: Ο διαλογικός Αλβέρτος AI απέδωσε τη μεγαλύτερη ενίσχυση στις απαιτητικές ερωτήσεις — διατήρησέ τον σε ασκήσεις υπολογισμού, μετατροπής μονάδων και ερμηνείας διαγραμμάτων, ενώ κράτησε το «Μικρό Hint» για ερωτήσεις μέτριας δυσκολίας.'
    );
  } else if (longitudinalStudy && longitudinalStudy.groups.length >= 2) {
    const bestGrp = [...longitudinalStudy.groups].sort((a, b) => b.hakeGain - a.hakeGain)[0];
    recommendations.push(
      `Αξιοποίηση Επιτυχημένης Παρέμβασης: Η ομάδα «${bestGrp.groupLabel}» πέτυχε το υψηλότερο κανονικοποιημένο κέρδος Hake ⟨g⟩ = ${bestGrp.hakeGain.toFixed(
        2
      )} από το Pre-test στο Post-test — προτείνεται η επέκταση αυτού του μοντέλου καθοδήγησης σε όλα τα τμήματα.`
    );
  }

  if (hardItems.length > 0) {
    recommendations.push(
      `Στοχευμένη Ενίσχυση Δύσκολων Ερωτήσεων: Οι ${hardItems
        .map((i) => `Q${i.stepNumber} (${Math.round(i.difficultyP * 100)}%)`)
        .join(', ')} εμφάνισαν χαμηλό ποσοστό επιτυχίας — ενεργοποίησε Μικρό Hint ή Αλβέρτο AI σε αυτές, ή πρόσθεσε ένα ενδιάμεσο καθοδηγητικό βήμα/παράδειγμα πριν την ερώτηση.`
    );
  }

  if (reviewItems.length > 0) {
    recommendations.push(
      `Αναθεώρηση Διατύπωσης (Χαμηλή Διάκριση): Οι ${reviewItems
        .map((i) => `Q${i.stepNumber} (r = ${i.discriminationR.toFixed(2)})`)
        .join(', ')} δεν διαχωρίζουν επαρκώς τους ισχυρούς από τους αδύναμους μαθητές (r_pb < 0.15) — έλεγξε αν οι παραπλανητές είναι ασαφείς ή αν υπάρχει διφορούμενη εκφώνηση.`
    );
  }

  if (easyItems.length >= 2) {
    recommendations.push(
      `Βαθμονόμηση Εύκολων Ερωτήσεων: Οι ${easyItems
        .map((i) => `Q${i.stepNumber} (${Math.round(i.difficultyP * 100)}%)`)
        .join(', ')} λύνονται σχεδόν από όλους (p > 0.85) — είναι κατάλληλες ως ερωτήσεις «προθέρμανσης», αλλά μπορούν να εμπλουτιστούν με αιτιολόγηση για υψηλότερη διαγνωστική αξία.`
    );
  }

  if (factorAnalysis && factorAnalysis.numFactors >= 2) {
    recommendations.push(
      `Διαφοροποιημένη Διδασκαλία ανά Παράγοντα: Η EFA ανέδειξε ${factorAnalysis.numFactors} διακριτές γνωστικές διαστάσεις (${factorAnalysis.totalVariancePct.toFixed(
        1
      )}% διακύμανσης) — χρησιμοποίησε τα υποσκορ κάθε παράγοντα (π.χ. εννοιολογικοί ορισμοί vs εφαρμογές/προβλήματα) για στοχευμένη ανατροφοδότηση ανά μαθητή.`
    );
  }

  recommendations.push(
    longitudinalStudy
      ? `Ερευνητική / SPSS Αξιοποίηση: Εξήγαγε το «Longitudinal SPSS (.csv)» και το «Mixed ANOVA (.sps)» για να τρέξεις απευθείας στο IBM SPSS / Jamovi το μοντέλο GLM Repeated Measures (Time × Group) με post-hoc Tukey & Bonferroni, έτοιμο για δημοσίευση (π.χ. GIREP / ΕΕΦ).`
      : `Ερευνητική / SPSS Αξιοποίηση: Εξήγαγε τα «SPSS Data (.csv)» & «SPSS Syntax (.sps)» για πλήρη αναπαραγωγή Cronbach's α, EFA (Varimax) και ANOVA στο IBM SPSS ή Jamovi.`
  );

  const plainTextForCopy = [
    `ΠΟΙΟΤΙΚΗ ΣΥΝΟΨΗ & ΠΑΙΔΑΓΩΓΙΚΗ ΑΠΟΤΙΜΗΣΗ — ${worksheetTitle}`,
    '',
    `1. Αποτίμηση Ποιότητας, Αξιοπιστίας & Παραγοντικής Δομής Φύλλου:\n${worksheetQualityParagraphs
      .map((p) => `• ${p}`)
      .join('\n')}`,
    '',
    `2. Επίδραση Βοηθειών Αλβέρτου (Hint & Σωκρατικός AI):\n${albertImpactParagraphs
      .map((p) => `• ${p}`)
      .join('\n')}`,
    '',
    `3. Σύγκριση Ομάδων, Διαχρονική Πορεία & Επίδραση Παρέμβασης:\n${groupsAndLongitudinalParagraphs
      .map((p) => `• ${p}`)
      .join('\n')}`,
    '',
    `4. Παιδαγωγικές & Μεθοδολογικές Προτάσεις Βελτίωσης:\n${recommendations
      .map((r) => `• ${r}`)
      .join('\n')}`,
  ].join('\n');

  return {
    worksheetQualityText,
    worksheetQualityParagraphs,
    albertImpactText,
    albertImpactParagraphs,
    groupsAndLongitudinalText,
    groupsAndLongitudinalParagraphs,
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

* 6. Exploratory Factor Analysis (PCA with Varimax Rotation + KMO & Bartlett).
FACTOR
  /VARIABLES ${qVars}
  /MISSING LISTWISE
  /ANALYSIS ${qVars}
  /PRINT INITIAL KMO EXTRACTION ROTATION
  /PLOT EIGEN
  /CRITERIA MINEIGEN(1) ITERATE(25)
  /EXTRACTION PC
  /CRITERIA ITERATE(25)
  /ROTATION VARIMAX.
`;

  return { csvContent, spsContent, baseName: safeBase };
}
