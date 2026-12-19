import {
  SCHOOL_PROFILE_LABELS,
  type SchoolSocioProfile,
  type StudentGender,
  type StudentHomeLanguage,
  type TeacherResearchProfile,
  type WorksheetSubmission,
} from './types';

export interface SubgroupEquityRow {
  key: string;
  label: string;
  n: number;
  preMean: number;
  preSd: number;
  postMean: number;
  postSd: number;
  deltaMean: number;
  hakeGain: number;
  /** Gain among students in this subgroup WITHOUT Albert AI (Control) */
  controlDelta: number | null;
  /** Gain among students in this subgroup WITH Albert AI */
  aiDelta: number | null;
}

export interface SimpleTTestStats {
  t: number;
  df: number;
  pApprox: number;
  cohensD: number;
}

export interface SimpleAnovaStats {
  f: number;
  dfBetween: number;
  dfWithin: number;
  pApprox: number;
  etaSquared: number;
}

export interface EquityModerationRecord {
  studentKey: string;
  studentCode: string;
  classSection: string;
  interventionGroup: 'control' | 'hint' | 'agent' | 'mixed';
  gender: StudentGender;
  homeLanguage: StudentHomeLanguage;
  schoolProfile: SchoolSocioProfile | 'unspecified';
  prePct: number;
  postPct: number;
  deltaPct: number;
  hakeGain: number;
}

export interface EquityAndSubgroupReport {
  hasLongitudinal: boolean;
  totalStudents: number;
  genderRows: SubgroupEquityRow[];
  genderPostTTest: SimpleTTestStats | null;
  genderGainTTest: SimpleTTestStats | null;
  schoolProfileRows: SubgroupEquityRow[];
  schoolPreAnova: SimpleAnovaStats | null;
  schoolPostAnova: SimpleAnovaStats | null;
  schoolGainAnova: SimpleAnovaStats | null;
  homeLangRows: SubgroupEquityRow[];
  homeLangGainTTest: SimpleTTestStats | null;
  gapClosure: {
    highestLabel: string;
    lowestLabel: string;
    preGap: number;
    postGap: number;
    gapReduction: number;
    aiExtraLiftForLowest: number | null;
  } | null;
  records: EquityModerationRecord[];
  equityNarrative: string;
}

function pctOf(sub: WorksheetSubmission): number {
  return (sub.correctCount / Math.max(1, sub.totalGradable)) * 100;
}

function mean(xs: number[]): number {
  if (xs.length === 0) return 0;
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

function sd(xs: number[], m?: number): number {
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

function welchTTest(a: number[], b: number[]): SimpleTTestStats | null {
  if (a.length < 3 || b.length < 3) return null;
  const ma = mean(a);
  const mb = mean(b);
  const va = sd(a, ma) ** 2;
  const vb = sd(b, mb) ** 2;
  const se = Math.sqrt(va / a.length + vb / b.length);
  if (se <= 1e-9) return null;
  const t = (ma - mb) / se;
  const num = (va / a.length + vb / b.length) ** 2;
  const den =
    (va / a.length) ** 2 / Math.max(1, a.length - 1) +
    (vb / b.length) ** 2 / Math.max(1, b.length - 1);
  const df = den > 1e-9 ? num / den : a.length + b.length - 2;
  const pApprox = Math.max(0.0001, Math.min(1, 1 - erfApprox(Math.abs(t) / Math.SQRT2)));
  const pooledSd = Math.sqrt(
    ((a.length - 1) * va + (b.length - 1) * vb) / Math.max(1, a.length + b.length - 2)
  );
  const cohensD = pooledSd > 1e-9 ? (ma - mb) / pooledSd : 0;
  return { t, df, pApprox, cohensD };
}

function oneWayAnova(groups: number[][]): SimpleAnovaStats | null {
  const valid = groups.filter((g) => g.length >= 2);
  if (valid.length < 2) return null;
  const all = valid.flat();
  const nTotal = all.length;
  const k = valid.length;
  if (nTotal <= k) return null;
  const gm = mean(all);
  let ssB = 0;
  let ssW = 0;
  for (const g of valid) {
    const m = mean(g);
    ssB += g.length * (m - gm) ** 2;
    for (const v of g) ssW += (v - m) ** 2;
  }
  const dfBetween = k - 1;
  const dfWithin = nTotal - k;
  const f = ssW > 1e-9 ? (ssB / dfBetween) / (ssW / dfWithin) : 0;
  const a = 2 / (9 * dfBetween);
  const b = 2 / (9 * dfWithin);
  const zDen = Math.sqrt(b * Math.cbrt(f) ** 2 + a);
  const pApprox =
    f <= 0 || zDen <= 1e-12
      ? 1
      : Math.max(
          0.0001,
          Math.min(
            1,
            0.5 * (1 - erfApprox((((1 - b) * Math.cbrt(f) - (1 - a)) / zDen) / Math.SQRT2))
          )
        );
  const etaSquared = ssB + ssW > 1e-9 ? ssB / (ssB + ssW) : 0;
  return { f, dfBetween, dfWithin, pApprox, etaSquared };
}

function buildRows(
  records: EquityModerationRecord[],
  keyFn: (r: EquityModerationRecord) => string,
  labelMap: Record<string, string>,
  order?: string[]
): SubgroupEquityRow[] {
  const map = new Map<string, EquityModerationRecord[]>();
  for (const r of records) {
    const k = keyFn(r);
    if (!k || k === 'unspecified') continue;
    const arr = map.get(k);
    if (arr) arr.push(r);
    else map.set(k, [r]);
  }
  const keys = Array.from(map.keys()).sort((a, b) => {
    if (order) {
      const ia = order.indexOf(a);
      const ib = order.indexOf(b);
      if (ia !== -1 || ib !== -1) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    }
    return a.localeCompare(b, 'el');
  });

  return keys.map((k) => {
    const arr = map.get(k)!;
    const pres = arr.map((r) => r.prePct);
    const posts = arr.map((r) => r.postPct);
    const deltas = arr.map((r) => r.deltaPct);
    const preMean = mean(pres);
    const postMean = mean(posts);
    const hakeGain = 100 - preMean > 1e-6 ? (postMean - preMean) / (100 - preMean) : 0;
    const ctrl = arr.filter((r) => r.interventionGroup === 'control').map((r) => r.deltaPct);
    const ai = arr.filter((r) => r.interventionGroup === 'agent').map((r) => r.deltaPct);
    return {
      key: k,
      label: labelMap[k] || k,
      n: arr.length,
      preMean,
      preSd: sd(pres, preMean),
      postMean,
      postSd: sd(posts, postMean),
      deltaMean: mean(deltas),
      hakeGain,
      controlDelta: ctrl.length >= 2 ? mean(ctrl) : null,
      aiDelta: ai.length >= 2 ? mean(ai) : null,
    };
  });
}

function inferInterventionArm(
  subs: WorksheetSubmission[],
  classSection: string,
  teacherProfile?: TeacherResearchProfile
): 'control' | 'hint' | 'agent' | 'mixed' {
  const up = classSection.toUpperCase();
  if (up === 'ΟΜ.Α') return 'control';
  if (up === 'ΟΜ.Β') return 'hint';
  if (up === 'ΟΜ.Γ') return 'agent';
  const configured = teacherProfile?.classProfiles?.[classSection]?.interventionArm;
  if (configured && configured !== 'mixed') return configured;

  let anyAi = false;
  let anyHint = false;
  for (const s of subs) {
    for (const ans of Object.values(s.answers || {})) {
      if (ans.albertTurnsCount && ans.albertTurnsCount > 0) anyAi = true;
      if (ans.albertHintOpened) anyHint = true;
    }
  }
  if (anyAi) return 'agent';
  if (anyHint) return 'hint';
  return 'control';
}

/**
 * Computes Equity & Subgroup Moderation analysis (Gender, School/Class Socioeconomic Profile,
 * Home Language, and Gap Closure under Albert AI scaffolding) across matched students.
 * Automatically inherits School/Class equity metadata from `teacherResearchProfile` when
 * individual submissions don't override it.
 */
export function computeEquityAndSubgroupReport(
  worksheetGroups: Array<{ slug: string; title: string; subs: WorksheetSubmission[] }>,
  teacherResearchProfile?: TeacherResearchProfile
): EquityAndSubgroupReport | null {
  if (worksheetGroups.length === 0) return null;

  const hasLongitudinal = worksheetGroups.length >= 2;
  const firstSubs = worksheetGroups[0].subs;
  const lastSubs = worksheetGroups[worksheetGroups.length - 1].subs;

  const firstMap = new Map<string, WorksheetSubmission>();
  for (const s of firstSubs) {
    const key = (s.studentCodeNorm || s.studentCode || '').trim().toLowerCase();
    if (key) firstMap.set(key, s);
  }

  const allByStudent = new Map<string, WorksheetSubmission[]>();
  for (const g of worksheetGroups) {
    for (const s of g.subs) {
      const key = (s.studentCodeNorm || s.studentCode || '').trim().toLowerCase();
      if (!key) continue;
      const arr = allByStudent.get(key);
      if (arr) arr.push(s);
      else allByStudent.set(key, [s]);
    }
  }

  const records: EquityModerationRecord[] = [];
  for (const lastSub of lastSubs) {
    const key = (lastSub.studentCodeNorm || lastSub.studentCode || '').trim().toLowerCase();
    if (!key) continue;
    const preSub = hasLongitudinal ? firstMap.get(key) : lastSub;
    if (!preSub) continue;

    const studentAll = allByStudent.get(key) || [lastSub];
    const cls = (lastSub.classSectionNorm || lastSub.classSection || '').trim();
    const clsMeta = cls ? teacherResearchProfile?.classProfiles?.[cls] : undefined;

    // Resolve demographics from submission first, falling back to Teacher's School/Class Research Profile
    const spFromSub =
      studentAll.find((s) => s.studentProfile?.schoolProfile)?.studentProfile?.schoolProfile;
    const genderFromSub =
      studentAll.find((s) => s.studentProfile?.gender && s.studentProfile.gender !== 'unspecified')
        ?.studentProfile?.gender || 'unspecified';
    const langFromSub =
      studentAll.find(
        (s) => s.studentProfile?.homeLanguage && s.studentProfile.homeLanguage !== 'unspecified'
      )?.studentProfile?.homeLanguage || 'unspecified';

    const schoolProfile: SchoolSocioProfile | 'unspecified' =
      spFromSub ||
      (clsMeta?.schoolProfileOverride as SchoolSocioProfile | undefined) ||
      (teacherResearchProfile?.schoolProfile as SchoolSocioProfile | undefined) ||
      'unspecified';

    const prePct = pctOf(preSub);
    const postPct = pctOf(lastSub);
    const deltaPct = postPct - prePct;
    const hakeGain = 100 - prePct > 1e-6 ? deltaPct / (100 - prePct) : 0;

    records.push({
      studentKey: key,
      studentCode: lastSub.studentCode || key,
      classSection: cls || 'Γενικό',
      interventionGroup: inferInterventionArm(studentAll, cls, teacherResearchProfile),
      gender: genderFromSub,
      homeLanguage: langFromSub,
      schoolProfile,
      prePct,
      postPct,
      deltaPct,
      hakeGain,
    });
  }

  if (records.length < 4) return null;

  const genderLabels: Record<string, string> = {
    boy: 'Αγόρια',
    girl: 'Κορίτσια',
  };
  const homeLangLabels: Record<string, string> = {
    greek: 'Ελληνικά (Κύρια Γλώσσα)',
    bilingual_other: 'Διγλωσσία / Άλλη Γλώσσα',
  };

  const genderRows = buildRows(records, (r) => r.gender, genderLabels, ['boy', 'girl']);
  const schoolProfileRows = buildRows(
    records,
    (r) => r.schoolProfile,
    SCHOOL_PROFILE_LABELS,
    ['zep_roma', 'island_remote', 'rural', 'suburban_middle', 'urban_high']
  );
  const homeLangRows = buildRows(
    records,
    (r) => r.homeLanguage,
    homeLangLabels,
    ['greek', 'bilingual_other']
  );

  // Need at least one demographic dimension with data to show the Equity card
  if (genderRows.length === 0 && schoolProfileRows.length === 0 && homeLangRows.length === 0) {
    return null;
  }

  const boys = records.filter((r) => r.gender === 'boy');
  const girls = records.filter((r) => r.gender === 'girl');
  const genderPostTTest = welchTTest(
    boys.map((r) => r.postPct),
    girls.map((r) => r.postPct)
  );
  const genderGainTTest = hasLongitudinal
    ? welchTTest(
        boys.map((r) => r.deltaPct),
        girls.map((r) => r.deltaPct)
      )
    : null;

  const spGroups = schoolProfileRows.map((row) =>
    records.filter((r) => r.schoolProfile === row.key)
  );
  const schoolPreAnova = oneWayAnova(spGroups.map((g) => g.map((r) => r.prePct)));
  const schoolPostAnova = oneWayAnova(spGroups.map((g) => g.map((r) => r.postPct)));
  const schoolGainAnova = hasLongitudinal
    ? oneWayAnova(spGroups.map((g) => g.map((r) => r.deltaPct)))
    : null;

  const grLang = records.filter((r) => r.homeLanguage === 'greek');
  const biLang = records.filter((r) => r.homeLanguage === 'bilingual_other');
  const homeLangGainTTest = hasLongitudinal
    ? welchTTest(
        grLang.map((r) => r.deltaPct),
        biLang.map((r) => r.deltaPct)
      )
    : null;

  // Equity Gap Closure calculation (between school profiles when 2+ exist, otherwise home language subgroups)
  let gapClosure: EquityAndSubgroupReport['gapClosure'] = null;
  const gapSourceRows =
    schoolProfileRows.length >= 2
      ? schoolProfileRows
      : homeLangRows.length >= 2
      ? homeLangRows
      : [];
  if (hasLongitudinal && gapSourceRows.length >= 2) {
    const byPre = [...gapSourceRows].sort((a, b) => a.preMean - b.preMean);
    const lowest = byPre[0];
    const highest = byPre[byPre.length - 1];
    const preGap = highest.preMean - lowest.preMean;
    const postGap = highest.postMean - lowest.postMean;
    const gapReduction = preGap - postGap;
    const aiExtraLiftForLowest =
      lowest.aiDelta !== null && lowest.controlDelta !== null
        ? lowest.aiDelta - lowest.controlDelta
        : null;
    gapClosure = {
      highestLabel: highest.label,
      lowestLabel: lowest.label,
      preGap,
      postGap,
      gapReduction,
      aiExtraLiftForLowest,
    };
  }

  // Build APA Equity Narrative
  const parts: string[] = [];
  if (genderRows.length === 2 && genderPostTTest) {
    const bRow = genderRows.find((r) => r.key === 'boy');
    const gRow = genderRows.find((r) => r.key === 'girl');
    if (bRow && gRow) {
      parts.push(
        `Ισότητα Φύλων: Αγόρια (${bRow.postMean.toFixed(1)}%, Δ = +${bRow.deltaMean.toFixed(
          1
        )}%) έναντι Κοριτσιών (${gRow.postMean.toFixed(1)}%, Δ = +${gRow.deltaMean.toFixed(
          1
        )}%) — ${
          genderPostTTest.pApprox >= 0.05
            ? `ισότιμη επίδοση χωρίς στατιστικά σημαντικό χάσμα φύλου (t = ${genderPostTTest.t.toFixed(
                2
              )}, p = ${genderPostTTest.pApprox.toFixed(3)}, d = ${genderPostTTest.cohensD.toFixed(
                2
              )})`
            : `καταγράφηκε διαφορά φύλου (t = ${genderPostTTest.t.toFixed(
                2
              )}, p = ${genderPostTTest.pApprox.toFixed(3)}, d = ${genderPostTTest.cohensD.toFixed(
                2
              )})`
        }.`
      );
    }
  }
  if (gapClosure) {
    parts.push(
      `Μείωση Κοινωνικο-Γεωγραφικού Χάσματος (Equity Moderation): Το αρχικό χάσμα στο Pre-test μεταξύ «${gapClosure.highestLabel}» και «${gapClosure.lowestLabel}» ήταν ${gapClosure.preGap.toFixed(
        1
      )} μονάδες και στο Post-test ${
        gapClosure.gapReduction > 0
          ? `μειώθηκε σε ${gapClosure.postGap.toFixed(1)} μονάδες (κλείσιμο χάσματος κατά ${gapClosure.gapReduction.toFixed(
              1
            )} μονάδες)`
          : `διαμορφώθηκε σε ${gapClosure.postGap.toFixed(1)} μονάδες`
      }${
        gapClosure.aiExtraLiftForLowest !== null
          ? `, με τον Σωκρατικό Αλβέρτο AI να προσφέρει επιπλέον +${gapClosure.aiExtraLiftForLowest.toFixed(
              1
            )}% μαθησιακό κέρδος στην πιο ευάλωτη ομάδα σε σχέση με την ομάδα ελέγχου.`
          : '.'
      }`
    );
  }

  return {
    hasLongitudinal,
    totalStudents: records.length,
    genderRows,
    genderPostTTest,
    genderGainTTest,
    schoolProfileRows,
    schoolPreAnova,
    schoolPostAnova,
    schoolGainAnova,
    homeLangRows,
    homeLangGainTTest,
    gapClosure,
    records,
    equityNarrative:
      parts.join(' ') ||
      'Τα δεδομένα προφίλ σχολείου/τμήματος καταγράφηκαν και είναι έτοιμα για εξαγωγή SPSS.',
  };
}

/** Exports Equity & Moderation dataset (CSV + SPSS 2-Way Moderation ANOVA Syntax) */
export function buildEquitySpssFiles(report: EquityAndSubgroupReport): {
  csvContent: string;
  spsContent: string;
  baseName: string;
} {
  const spCodeMap: Record<string, number> = {
    zep_roma: 1,
    island_remote: 2,
    rural: 3,
    suburban_middle: 4,
    urban_high: 5,
    unspecified: 9,
  };
  const armCodeMap: Record<string, number> = {
    control: 1,
    hint: 2,
    agent: 3,
    mixed: 0,
  };
  const genderCodeMap: Record<string, number> = { boy: 1, girl: 2, unspecified: 9 };
  const langCodeMap: Record<string, number> = { greek: 1, bilingual_other: 2, unspecified: 9 };

  const headers = [
    'student_id',
    'class',
    'intervention_arm',
    'gender_code',
    'home_lang_code',
    'school_profile_code',
    'pre_pct',
    'post_pct',
    'gain_pct',
    'hake_gain',
  ];

  const lines = [headers.join(',')];
  for (const r of report.records) {
    lines.push(
      [
        `"${r.studentCode.replace(/"/g, '""')}"`,
        `"${r.classSection.replace(/"/g, '""')}"`,
        armCodeMap[r.interventionGroup] ?? 0,
        genderCodeMap[r.gender] ?? 9,
        langCodeMap[r.homeLanguage] ?? 9,
        spCodeMap[r.schoolProfile] ?? 9,
        r.prePct.toFixed(2),
        r.postPct.toFixed(2),
        r.deltaPct.toFixed(2),
        r.hakeGain.toFixed(4),
      ].join(',')
    );
  }

  const baseName = `explainboards_equity_moderation_N${report.totalStudents}`;
  const spsContent = `* ExplainBoards Equity & Subgroup Moderation SPSS Syntax (N = ${report.totalStudents}).
* Import ${baseName}.csv first via File -> Import Data -> CSV Data.

VALUE LABELS
  intervention_arm 1 'Control (No Help)' 2 'Albert Hint' 3 'Albert AI'
  gender_code 1 'Boy' 2 'Girl' 9 'Unspecified'
  home_lang_code 1 'Greek' 2 'Bilingual / Other' 9 'Unspecified'
  school_profile_code 1 'ZEP / Roma' 2 'Island / Cyclades' 3 'Rural' 4 'Suburban Middle' 5 'Urban High SES'.

* 1. Gender Equity Check (Independent Samples t-test).
T-TEST GROUPS=gender_code(1 2)
  /VARIABLES=pre_pct post_pct gain_pct hake_gain.

* 2. Socio-Geographic Profile Comparison (One-Way ANOVA).
ONEWAY pre_pct post_pct gain_pct hake_gain BY school_profile_code
  /STATISTICS DESCRIPTIVES HOMOGENEITY
  /POSTHOC=TUKEY ALPHA(0.05).

* 3. Equity Moderation: 2-Way ANOVA (School Profile x Intervention Arm on Learning Gain).
UNIANOVA gain_pct BY school_profile_code intervention_arm
  /METHOD=SSTYPE(3)
  /PLOT=PROFILE(school_profile_code*intervention_arm)
  /EMMEANS=TABLES(school_profile_code*intervention_arm) COMPARE(intervention_arm) ADJ(BONFERRONI)
  /PRINT=DESCRIPTIVE ETASQ HOMOGENEITY.
`;

  return { csvContent: '\uFEFF' + lines.join('\n'), spsContent, baseName };
}
