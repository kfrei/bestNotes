import type { WorksheetSubmission } from './types';

export type WorksheetStudyRole =
  | 'pretest'
  | 'intervention'
  | 'posttest'
  | 'delayed_posttest'
  | 'excluded';

export const WORKSHEET_ROLE_ORDER: Record<WorksheetStudyRole, number> = {
  pretest: 0,
  intervention: 1,
  posttest: 2,
  delayed_posttest: 3,
  excluded: 99,
};

export const WORKSHEET_ROLE_LABELS: Record<WorksheetStudyRole, string> = {
  pretest: 'Pre-test',
  intervention: 'Παρέμβαση',
  posttest: 'Post-test',
  delayed_posttest: 'Delayed Post',
  excluded: 'Εκτός Μελέτης',
};

export interface LongitudinalWaveMeta {
  index: number; // 0-based (T1 = 0, T2 = 1, ...)
  label: string; // T1, T2, ...
  role: Exclude<WorksheetStudyRole, 'excluded'>;
  roleAxisLabel: string; // e.g. Pre-test, Παρέμβαση 1, Post-test, Delayed Post
  slug: string;
  title: string;
  shortTitle: string;
  earliestIso: string;
  nTotal: number;
}

export interface LongitudinalGroupTrajectory {
  groupKey: string;
  groupLabel: string;
  nMatched: number;
  waveMeans: number[];
  waveSds: number[];
  preMean: number;
  preSd: number;
  postMean: number;
  postSd: number;
  deltaMean: number; // Post - Pre
  deltaSd: number;
  hakeGain: number; // (Post - Pre) / (100 - Pre)
  pairedT: number;
  pairedP: number;
  cohensDz: number;
  pearsonR: number;
}

export interface StudentTrajectoryRow {
  studentKey: string;
  studentCode: string;
  classSection: string;
  groupKey: string;
  groupLabel: string;
  scores: number[]; // aligned with waves[0..K-1]
  prePct: number;
  postPct: number;
  deltaPct: number;
  hakeGain: number;
  totalAlbertHints: number;
  totalAlbertTurns: number;
}

export interface RepeatedMeasuresAnovaResult {
  f: number;
  dfTime: number;
  dfError: number;
  pApprox: number;
  partialEtaSquared: number;
}

export interface GroupAnovaSimpleResult {
  f: number;
  dfBetween: number;
  dfWithin: number;
  pApprox: number;
  etaSquared: number;
}

export interface LongitudinalCohortStudy {
  waves: LongitudinalWaveMeta[];
  matchedN: number;
  overallWaveMeans: number[];
  overallWaveSds: number[];
  overallPreMean: number;
  overallPreSd: number;
  overallPostMean: number;
  overallPostSd: number;
  overallDeltaMean: number;
  overallHakeGain: number;
  overallPairedT: number;
  overallPairedP: number;
  overallCohensDz: number;
  overallPearsonR: number;
  repeatedMeasuresAnova: RepeatedMeasuresAnovaResult | null;
  baselineEquivalenceAnova: GroupAnovaSimpleResult | null;
  gainInteractionAnova: GroupAnovaSimpleResult | null;
  groups: LongitudinalGroupTrajectory[];
  students: StudentTrajectoryRow[];
  narrativeSummary: string;
}

function pctOf(sub: WorksheetSubmission): number {
  const denom = Math.max(1, sub.totalGradable);
  return (sub.correctCount / denom) * 100;
}

function mean(xs: number[]): number {
  if (xs.length === 0) return 0;
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

function sampleSd(xs: number[], m?: number): number {
  if (xs.length < 2) return 0;
  const mu = m ?? mean(xs);
  let s = 0;
  for (const x of xs) s += (x - mu) * (x - mu);
  return Math.sqrt(s / (xs.length - 1));
}

function erfApprox(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t +
      0.254829592) *
      t) *
      Math.exp(-ax * ax);
  return sign * y;
}

function twoTailedNormalP(z: number): number {
  const az = Math.abs(z);
  const p = 1 - erfApprox(az / Math.SQRT2);
  return Math.max(0.0001, Math.min(1, p));
}

function approxFPValue(f: number, df1: number, df2: number): number {
  if (!Number.isFinite(f) || f <= 0 || df1 < 1 || df2 < 1) return 1;
  const a = 2 / (9 * df1);
  const b = 2 / (9 * df2);
  const num = (1 - b) * Math.cbrt(f) - (1 - a);
  const den = Math.sqrt(b * Math.cbrt(f) * Math.cbrt(f) + a);
  if (den <= 1e-12) return 1;
  const z = num / den;
  return Math.max(0.0001, Math.min(1, 0.5 * (1 - erfApprox(z / Math.SQRT2))));
}

function computeOneWayAnova(groups: number[][]): GroupAnovaSimpleResult | null {
  const valid = groups.filter((g) => g.length >= 2);
  if (valid.length < 2) return null;
  const all = valid.flat();
  const nTotal = all.length;
  const k = valid.length;
  if (nTotal <= k) return null;

  const grandMean = mean(all);
  let ssBetween = 0;
  let ssWithin = 0;
  for (const g of valid) {
    const gm = mean(g);
    ssBetween += g.length * (gm - grandMean) ** 2;
    for (const v of g) ssWithin += (v - gm) ** 2;
  }
  const dfBetween = k - 1;
  const dfWithin = nTotal - k;
  const msBetween = ssBetween / dfBetween;
  const msWithin = ssWithin / dfWithin;
  const f = msWithin > 1e-9 ? msBetween / msWithin : 0;
  const ssTotal = ssBetween + ssWithin;
  const etaSquared = ssTotal > 1e-9 ? ssBetween / ssTotal : 0;
  return {
    f,
    dfBetween,
    dfWithin,
    pApprox: approxFPValue(f, dfBetween, dfWithin),
    etaSquared,
  };
}

function computePairedMetrics(pre: number[], post: number[]): {
  deltaMean: number;
  deltaSd: number;
  hakeGain: number;
  pairedT: number;
  pairedP: number;
  cohensDz: number;
  pearsonR: number;
} {
  const n = Math.min(pre.length, post.length);
  if (n < 2) {
    return {
      deltaMean: 0,
      deltaSd: 0,
      hakeGain: 0,
      pairedT: 0,
      pairedP: 1,
      cohensDz: 0,
      pearsonR: 0,
    };
  }
  const diffs = pre.map((p, i) => post[i] - p);
  const preM = mean(pre);
  const postM = mean(post);
  const dM = mean(diffs);
  const dSd = sampleSd(diffs, dM);
  const se = dSd / Math.sqrt(n);
  const pairedT = se > 1e-9 ? dM / se : 0;
  const pairedP = twoTailedNormalP(pairedT);
  const cohensDz = dSd > 1e-9 ? dM / dSd : 0;
  const hakeGain = 100 - preM > 1e-6 ? (postM - preM) / (100 - preM) : 0;

  let num = 0;
  let dx2 = 0;
  let dy2 = 0;
  for (let i = 0; i < n; i++) {
    const dx = pre[i] - preM;
    const dy = post[i] - postM;
    num += dx * dy;
    dx2 += dx * dx;
    dy2 += dy * dy;
  }
  const pearsonR = dx2 > 1e-9 && dy2 > 1e-9 ? num / Math.sqrt(dx2 * dy2) : 0;

  return { deltaMean: dM, deltaSd: dSd, hakeGain, pairedT, pairedP, cohensDz, pearsonR };
}

/** One-way Repeated Measures ANOVA across K timepoints for N matched subjects */
function computeRepeatedMeasuresAnova(matrix: number[][]): RepeatedMeasuresAnovaResult | null {
  const n = matrix.length;
  const k = matrix[0]?.length || 0;
  if (n < 4 || k < 2) return null;

  let grandSum = 0;
  const subjMeans = new Array<number>(n).fill(0);
  const timeMeans = new Array<number>(k).fill(0);
  for (let i = 0; i < n; i++) {
    let rowSum = 0;
    for (let j = 0; j < k; j++) {
      const v = matrix[i][j];
      rowSum += v;
      timeMeans[j] += v;
      grandSum += v;
    }
    subjMeans[i] = rowSum / k;
  }
  for (let j = 0; j < k; j++) timeMeans[j] /= n;
  const grandMean = grandSum / (n * k);

  let ssTime = 0;
  for (let j = 0; j < k; j++) ssTime += n * (timeMeans[j] - grandMean) ** 2;

  let ssError = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < k; j++) {
      const resid = matrix[i][j] - subjMeans[i] - timeMeans[j] + grandMean;
      ssError += resid * resid;
    }
  }

  const dfTime = k - 1;
  const dfError = (n - 1) * (k - 1);
  const msTime = ssTime / dfTime;
  const msError = ssError / dfError;
  const f = msError > 1e-9 ? msTime / msError : 0;
  const partialEtaSquared = ssTime + ssError > 1e-9 ? ssTime / (ssTime + ssError) : 0;

  return {
    f,
    dfTime,
    dfError,
    pApprox: approxFPValue(f, dfTime, dfError),
    partialEtaSquared,
  };
}

function prettifyGroupLabel(groupKey: string): string {
  const up = groupKey.toUpperCase();
  if (up === 'ΟΜ.Α') return 'Ομ.Α · Χωρίς Βοήθεια (Έλεγχος)';
  if (up === 'ΟΜ.Β') return 'Ομ.Β · Αλβέρτος Hint';
  if (up === 'ΟΜ.Γ') return 'Ομ.Γ · Αλβέρτος AI';
  return `Τμήμα ${groupKey}`;
}

function shortenWorksheetTitle(title: string, idx: number): string {
  const clean = title.replace(/\s*\[DEMO[^\]]*\]/gi, '').trim();
  if (clean.length <= 24) return clean;
  return `T${idx + 1}: ${clean.slice(0, 20)}…`;
}

/**
 * Tracks the exact same student cohort across 2..N chronologically ordered worksheets:
 * Pre-test -> Intervention Worksheets -> Post-test, computing learning trajectories,
 * Hake Normalized Learning Gain <g>, Repeated Measures ANOVA, Baseline Equivalence,
 * and Group x Time Gain-Score Interaction ANOVA.
 */
export function computeLongitudinalCohortStudy(
  worksheetGroups: Array<{
    slug: string;
    title: string;
    subs: WorksheetSubmission[];
    role?: WorksheetStudyRole;
  }>
): LongitudinalCohortStudy | null {
  const included = worksheetGroups.filter((g) => g.role !== 'excluded');
  if (included.length < 2) return null;

  // Order by explicit role priority first (Pre-test -> Intervention -> Post-test -> Delayed), then chronologically
  const ordered = [...included]
    .map((g) => {
      let earliest = '9999';
      for (const s of g.subs) {
        if (s.createdAt && s.createdAt < earliest) earliest = s.createdAt;
      }
      return { ...g, earliest };
    })
    .sort((a, b) => {
      const ra = a.role ? WORKSHEET_ROLE_ORDER[a.role] : 1;
      const rb = b.role ? WORKSHEET_ROLE_ORDER[b.role] : 1;
      if (ra !== rb) return ra - rb;
      return a.earliest.localeCompare(b.earliest);
    });

  let interventionCounter = 0;
  const waves: LongitudinalWaveMeta[] = ordered.map((g, idx) => {
    const resolvedRole: Exclude<WorksheetStudyRole, 'excluded'> =
      g.role && g.role !== 'excluded'
        ? g.role
        : idx === 0
        ? 'pretest'
        : idx === ordered.length - 1
        ? 'posttest'
        : 'intervention';
    let roleAxisLabel = WORKSHEET_ROLE_LABELS[resolvedRole];
    if (resolvedRole === 'intervention') {
      interventionCounter += 1;
      roleAxisLabel = `Παρέμβαση ${interventionCounter}`;
    }
    return {
      index: idx,
      label: `T${idx + 1}`,
      role: resolvedRole,
      roleAxisLabel,
      slug: g.slug,
      title: g.title,
      shortTitle: shortenWorksheetTitle(g.title, idx),
      earliestIso: g.earliest,
      nTotal: g.subs.length,
    };
  });

  // Index each wave by normalized student key
  const waveMaps = ordered.map((g) => {
    const map = new Map<string, WorksheetSubmission>();
    for (const s of g.subs) {
      const key = (s.studentCodeNorm || s.studentCode || '').trim().toLowerCase();
      if (key) map.set(key, s);
    }
    return map;
  });

  // Find students who completed ALL waves (strict matched cohort for Repeated Measures)
  const firstMap = waveMaps[0];
  const matchedStudents: StudentTrajectoryRow[] = [];

  for (const [key, firstSub] of firstMap.entries()) {
    const subsForStudent: WorksheetSubmission[] = [firstSub];
    let complete = true;
    for (let w = 1; w < waveMaps.length; w++) {
      const found = waveMaps[w].get(key);
      if (!found) {
        complete = false;
        break;
      }
      subsForStudent.push(found);
    }
    if (!complete) continue;

    const scores = subsForStudent.map((s) => pctOf(s));
    const prePct = scores[0];
    const postPct = scores[scores.length - 1];
    const deltaPct = postPct - prePct;
    const hakeGain = 100 - prePct > 1e-6 ? deltaPct / (100 - prePct) : 0;

    let totalAlbertHints = 0;
    let totalAlbertTurns = 0;
    for (const s of subsForStudent) {
      for (const ans of Object.values(s.answers || {})) {
        if (ans.albertHintOpened) totalAlbertHints++;
        if (ans.albertTurnsCount && ans.albertTurnsCount > 0) {
          totalAlbertTurns += ans.albertTurnsCount;
        }
      }
    }

    const cls = (firstSub.classSection || 'Γενικό').trim();
    matchedStudents.push({
      studentKey: key,
      studentCode: firstSub.studentCode || key,
      classSection: cls,
      groupKey: cls,
      groupLabel: prettifyGroupLabel(cls),
      scores,
      prePct,
      postPct,
      deltaPct,
      hakeGain,
      totalAlbertHints,
      totalAlbertTurns,
    });
  }

  if (matchedStudents.length < 3) return null;

  matchedStudents.sort((a, b) => a.studentCode.localeCompare(b.studentCode, 'el'));

  const k = waves.length;
  const overallWaveMeans = Array.from({ length: k }, (_, w) =>
    mean(matchedStudents.map((s) => s.scores[w]))
  );
  const overallWaveSds = Array.from({ length: k }, (_, w) =>
    sampleSd(matchedStudents.map((s) => s.scores[w]), overallWaveMeans[w])
  );

  const allPre = matchedStudents.map((s) => s.prePct);
  const allPost = matchedStudents.map((s) => s.postPct);
  const overallPaired = computePairedMetrics(allPre, allPost);
  const rmAnova = computeRepeatedMeasuresAnova(matchedStudents.map((s) => s.scores));

  // Group breakdown (by classSection / experimental arm)
  const byGroup = new Map<string, StudentTrajectoryRow[]>();
  for (const st of matchedStudents) {
    const arr = byGroup.get(st.groupKey);
    if (arr) arr.push(st);
    else byGroup.set(st.groupKey, [st]);
  }

  const groupKeys = Array.from(byGroup.keys()).sort((a, b) => a.localeCompare(b, 'el'));
  const groups: LongitudinalGroupTrajectory[] = groupKeys.map((gk) => {
    const rows = byGroup.get(gk)!;
    const waveMeans = Array.from({ length: k }, (_, w) => mean(rows.map((r) => r.scores[w])));
    const waveSds = Array.from({ length: k }, (_, w) =>
      sampleSd(rows.map((r) => r.scores[w]), waveMeans[w])
    );
    const preArr = rows.map((r) => r.prePct);
    const postArr = rows.map((r) => r.postPct);
    const paired = computePairedMetrics(preArr, postArr);
    return {
      groupKey: gk,
      groupLabel: prettifyGroupLabel(gk),
      nMatched: rows.length,
      waveMeans,
      waveSds,
      preMean: waveMeans[0],
      preSd: waveSds[0],
      postMean: waveMeans[k - 1],
      postSd: waveSds[k - 1],
      deltaMean: paired.deltaMean,
      deltaSd: paired.deltaSd,
      hakeGain: paired.hakeGain,
      pairedT: paired.pairedT,
      pairedP: paired.pairedP,
      cohensDz: paired.cohensDz,
      pearsonR: paired.pearsonR,
    };
  });

  const baselineEquivalenceAnova =
    groups.length >= 2
      ? computeOneWayAnova(groups.map((g) => byGroup.get(g.groupKey)!.map((r) => r.prePct)))
      : null;

  const gainInteractionAnova =
    groups.length >= 2
      ? computeOneWayAnova(groups.map((g) => byGroup.get(g.groupKey)!.map((r) => r.deltaPct)))
      : null;

  // Build concise Greek APA-style narrative summary of the intervention
  const parts: string[] = [];
  parts.push(
    `Το ίδιο δείγμα N = ${matchedStudents.length} μαθητών παρακολουθήθηκε σε ${k} διαδοχικά φύλλα εργασίας (${waves[0].label} → ${waves[k - 1].label}), σημειώνοντας συνολική βελτίωση από ${overallWaveMeans[0].toFixed(1)}% σε ${overallWaveMeans[k - 1].toFixed(1)}% (Δ = ${overallPaired.deltaMean >= 0 ? '+' : ''}${overallPaired.deltaMean.toFixed(1)}%, Hake ⟨g⟩ = ${overallPaired.hakeGain.toFixed(2)}, paired t = ${overallPaired.pairedT.toFixed(2)}, p ${overallPaired.pairedP < 0.001 ? '< .001' : `= ${overallPaired.pairedP.toFixed(3)}`}, Cohen's dz = ${overallPaired.cohensDz.toFixed(2)}).`
  );
  if (baselineEquivalenceAnova) {
    parts.push(
      baselineEquivalenceAnova.pApprox >= 0.05
        ? `Στο αρχικό Pre-test (${waves[0].label}) οι ομάδες ήταν στατιστικά ισοδύναμες (F = ${baselineEquivalenceAnova.f.toFixed(2)}, p = ${baselineEquivalenceAnova.pApprox.toFixed(3)} ≥ .05), επιβεβαιώνοντας έγκυρη βάση σύγκρισης.`
        : `Στο αρχικό Pre-test (${waves[0].label}) καταγράφηκε αρχική διαφοροποίηση μεταξύ ομάδων (F = ${baselineEquivalenceAnova.f.toFixed(2)}, p = ${baselineEquivalenceAnova.pApprox.toFixed(3)}).`
    );
  }
  if (gainInteractionAnova && groups.length >= 2) {
    const best = [...groups].sort((a, b) => b.deltaMean - a.deltaMean)[0];
    const worst = [...groups].sort((a, b) => a.deltaMean - b.deltaMean)[0];
    parts.push(
      `Η σύγκριση μαθησιακού κέρδους (Gain Score ANOVA · Group × Time) ${
        gainInteractionAnova.pApprox < 0.05 ? 'ανέδειξε στατιστικά σημαντική υπεροχή της παρέμβασης' : 'δεν έδειξε στατιστικά σημαντική διαφορά μεταξύ ομάδων'
      } (F(${gainInteractionAnova.dfBetween}, ${gainInteractionAnova.dfWithin}) = ${gainInteractionAnova.f.toFixed(2)}, p ${
        gainInteractionAnova.pApprox < 0.001 ? '< .001' : `= ${gainInteractionAnova.pApprox.toFixed(3)}`
      }, η² = ${gainInteractionAnova.etaSquared.toFixed(3)}): η ομάδα «${best.groupLabel}» πέτυχε κέρδος +${best.deltaMean.toFixed(1)}% (⟨g⟩ = ${best.hakeGain.toFixed(2)}) έναντι +${worst.deltaMean.toFixed(1)}% (⟨g⟩ = ${worst.hakeGain.toFixed(2)}) της «${worst.groupLabel}».`
    );
  }

  return {
    waves,
    matchedN: matchedStudents.length,
    overallWaveMeans,
    overallWaveSds,
    overallPreMean: overallWaveMeans[0],
    overallPreSd: overallWaveSds[0],
    overallPostMean: overallWaveMeans[k - 1],
    overallPostSd: overallWaveSds[k - 1],
    overallDeltaMean: overallPaired.deltaMean,
    overallHakeGain: overallPaired.hakeGain,
    overallPairedT: overallPaired.pairedT,
    overallPairedP: overallPaired.pairedP,
    overallCohensDz: overallPaired.cohensDz,
    overallPearsonR: overallPaired.pearsonR,
    repeatedMeasuresAnova: rmAnova,
    baselineEquivalenceAnova,
    gainInteractionAnova,
    groups,
    students: matchedStudents,
    narrativeSummary: parts.join(' '),
  };
}

/**
 * Generates SPSS Wide-Format Longitudinal CSV + SPSS Mixed Repeated Measures ANOVA Syntax (.sps)
 */
export function buildLongitudinalSpssFiles(study: LongitudinalCohortStudy): {
  csvContent: string;
  spsContent: string;
  baseName: string;
} {
  const k = study.waves.length;
  const waveCols = study.waves.map((w) => `${w.label}_pct`);
  const headers = [
    'student_id',
    'group_code',
    'group_label',
    ...waveCols,
    'gain_post_minus_pre',
    'hake_gain',
    'albert_hints_total',
    'albert_turns_total',
  ];

  const groupIndexMap = new Map<string, number>();
  study.groups.forEach((g, idx) => groupIndexMap.set(g.groupKey, idx + 1));

  const esc = (v: string | number) => {
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };

  const lines = [headers.join(',')];
  for (const st of study.students) {
    lines.push(
      [
        st.studentCode,
        groupIndexMap.get(st.groupKey) || 1,
        st.groupLabel,
        ...st.scores.map((sc) => sc.toFixed(2)),
        st.deltaPct.toFixed(2),
        st.hakeGain.toFixed(4),
        st.totalAlbertHints,
        st.totalAlbertTurns,
      ]
        .map(esc)
        .join(',')
    );
  }

  const baseName = `explainboards_longitudinal_${k}waves_N${study.matchedN}`;
  const valueLabels = study.groups
    .map((g, i) => `  ${i + 1} '${g.groupLabel.replace(/'/g, "''")}'`)
    .join('\n');

  const spsContent = `* ExplainBoards Longitudinal Pre-Post & Repeated Measures SPSS Syntax.
* Matched Cohort: N = ${study.matchedN} students across ${k} worksheets.
* Import ${baseName}.csv first via File -> Import Data -> CSV Data.

VARIABLE LABELS
  group_code 'Intervention Group'
${study.waves.map((w) => `  ${w.label}_pct '${w.title.replace(/'/g, "''")} (%)'`).join('\n')}
  gain_post_minus_pre 'Learning Gain (Post - Pre %)'
  hake_gain 'Hake Normalized Learning Gain <g>'.

VALUE LABELS group_code
${valueLabels}.

* 1. Pre-test Baseline Equivalence Check (One-Way ANOVA).
ONEWAY ${waveCols[0]} BY group_code
  /STATISTICS DESCRIPTIVES HOMOGENEITY.

* 2. Pre-test vs Post-test Paired Samples t-test (Overall & Split by Group).
T-TEST PAIRS=${waveCols[0]} WITH ${waveCols[k - 1]} (PAIRED).

* 3. Learning Gain & Hake <g> Comparison Across Intervention Groups.
ONEWAY gain_post_minus_pre hake_gain BY group_code
  /STATISTICS DESCRIPTIVES HOMOGENEITY
  /POSTHOC=TUKEY ALPHA(0.05).

* 4. Mixed Repeated Measures ANOVA (Time x Intervention Group).
GLM ${waveCols.join(' ')} BY group_code
  /WSFACTOR=Time ${k} Polynomial
  /METHOD=SSTYPE(3)
  /PLOT=PROFILE(Time*group_code)
  /EMMEANS=TABLES(group_code*Time) COMPARE(group_code) ADJ(BONFERRONI)
  /PRINT=DESCRIPTIVE ETASQ OPOWER HOMOGENEITY
  /WSDESIGN=Time
  /DESIGN=group_code.
`;

  return { csvContent: '\uFEFF' + lines.join('\n'), spsContent, baseName };
}
