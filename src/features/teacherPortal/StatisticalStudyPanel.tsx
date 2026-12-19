import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Check,
  Copy,
  Download,
  FileCode2,
  FlaskConical,
  Loader2,
  Sparkles,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import type { TeacherResearchProfile, WorksheetSubmission } from './types';
import {
  buildQualitativeEvaluationSummary,
  buildSpssExportFiles,
  computeLongitudinalComparison,
  computeWorksheetStatisticalReport,
} from './psychometricsAndSpss';
import {
  computeLongitudinalCohortStudy,
  WORKSHEET_ROLE_LABELS,
  WORKSHEET_ROLE_ORDER,
  type WorksheetStudyRole,
} from './longitudinalStudyEngine';
import { LongitudinalTrajectoryCard } from './LongitudinalTrajectoryCard';
import { computeEquityAndSubgroupReport } from './equityAndSubgroupEngine';
import { EquityModerationCard } from './EquityModerationCard';

export interface StatisticalStudyPanelProps {
  realSubmissions: WorksheetSubmission[];
  demoSubmissions: WorksheetSubmission[];
  dataSource: 'real' | 'demo';
  onChangeDataSource: (src: 'real' | 'demo') => void;
  isBusyDemo: boolean;
  onGenerateDemo100: () => void;
  onClearDemo: () => void;
  teacherResearchProfile?: TeacherResearchProfile;
}

function formatP(p: number): string {
  if (p < 0.001) return '< .001';
  return `= ${p.toFixed(3).replace(/^0/, '')}`;
}

function renderLabeledText(text: string): React.ReactNode {
  const colonIdx = text.indexOf(':');
  if (colonIdx > 0 && colonIdx <= 72) {
    return (
      <>
        <strong className="font-bold text-[#1b2a4a]">{text.slice(0, colonIdx + 1)}</strong>
        {text.slice(colonIdx + 1)}
      </>
    );
  }
  return text;
}

function downloadTextFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const StatisticalStudyPanel: React.FC<StatisticalStudyPanelProps> = ({
  realSubmissions,
  demoSubmissions,
  dataSource,
  onChangeDataSource,
  isBusyDemo,
  onGenerateDemo100,
  onClearDemo,
  teacherResearchProfile,
}) => {
  const activeSubs = dataSource === 'demo' ? demoSubmissions : realSubmissions;

  // Group submissions by worksheetSlug (ordered chronologically: T1 Pre-test -> ... -> Tk Post-test)
  const worksheetGroups = useMemo(() => {
    const map = new Map<
      string,
      { slug: string; title: string; subs: WorksheetSubmission[]; earliest: string }
    >();
    for (const s of activeSubs) {
      const g = map.get(s.worksheetSlug);
      if (g) {
        g.subs.push(s);
        if (s.createdAt && s.createdAt < g.earliest) g.earliest = s.createdAt;
      } else {
        map.set(s.worksheetSlug, {
          slug: s.worksheetSlug,
          title: s.worksheetTitle,
          subs: [s],
          earliest: s.createdAt || '9999',
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.earliest.localeCompare(b.earliest));
  }, [activeSubs]);

  const [selectedSlug, setSelectedSlug] = useState<string>('');
  const [copiedSummary, setCopiedSummary] = useState(false);

  // Retroactive per-worksheet study role overrides (Pre-test / Intervention / Post-test / Delayed / Excluded)
  const rolesStorageKey = `explainboards_spss_ws_roles_v1_${dataSource}`;
  const [roleOverrides, setRoleOverrides] = useState<Record<string, WorksheetStudyRole>>(() => {
    if (typeof window === 'undefined') return {};
    try {
      const raw = localStorage.getItem(rolesStorageKey);
      return raw ? (JSON.parse(raw) as Record<string, WorksheetStudyRole>) : {};
    } catch {
      return {};
    }
  });

  // Sync overrides when switching between Real and Demo data sources
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = localStorage.getItem(rolesStorageKey);
      setRoleOverrides(raw ? (JSON.parse(raw) as Record<string, WorksheetStudyRole>) : {});
    } catch {
      setRoleOverrides({});
    }
  }, [rolesStorageKey]);

  const setWorksheetRole = (slug: string, role: WorksheetStudyRole) => {
    setRoleOverrides((prev) => {
      const next = { ...prev, [slug]: role };
      try {
        localStorage.setItem(rolesStorageKey, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const resetWorksheetRoles = () => {
    setRoleOverrides({});
    try {
      localStorage.removeItem(rolesStorageKey);
    } catch {
      // ignore
    }
  };

  // Resolve effective role for every worksheet (explicit override -> title heuristic -> chronological position)
  const worksheetGroupsWithRoles = useMemo(() => {
    const n = worksheetGroups.length;
    return worksheetGroups.map((g, idx) => {
      const explicit = roleOverrides[g.slug];
      if (explicit) return { ...g, role: explicit };
      const low = g.title.toLowerCase();
      if (/delayed|διατήρησ|επαναληπτ/.test(low)) return { ...g, role: 'delayed_posttest' as WorksheetStudyRole };
      if (/pre[\s-]*test|αρχικ|προ[\s-]*τεστ/.test(low)) return { ...g, role: 'pretest' as WorksheetStudyRole };
      if (/post[\s-]*test|τελικ|μετα[\s-]*τεστ/.test(low)) return { ...g, role: 'posttest' as WorksheetStudyRole };
      if (n >= 2 && idx === 0) return { ...g, role: 'pretest' as WorksheetStudyRole };
      if (n >= 2 && idx === n - 1) return { ...g, role: 'posttest' as WorksheetStudyRole };
      return { ...g, role: 'intervention' as WorksheetStudyRole };
    });
  }, [worksheetGroups, roleOverrides]);

  // Included worksheets ordered by role priority (Pre-test -> Intervention -> Post-test -> Delayed)
  const orderedStudyGroups = useMemo(
    () =>
      worksheetGroupsWithRoles
        .filter((g) => g.role !== 'excluded')
        .sort((a, b) => {
          const ra = WORKSHEET_ROLE_ORDER[a.role];
          const rb = WORKSHEET_ROLE_ORDER[b.role];
          if (ra !== rb) return ra - rb;
          return a.earliest.localeCompare(b.earliest);
        }),
    [worksheetGroupsWithRoles]
  );

  const currentGroup =
    worksheetGroupsWithRoles.find((g) => g.slug === selectedSlug) ||
    worksheetGroupsWithRoles[0] ||
    null;

  const report = useMemo(
    () => (currentGroup ? computeWorksheetStatisticalReport(currentGroup.subs) : null),
    [currentGroup]
  );

  // Full multi-wave Longitudinal Cohort Study (T1 Pre-test -> Intervention -> Tk Post-test)
  const longitudinalStudy = useMemo(
    () => computeLongitudinalCohortStudy(worksheetGroupsWithRoles),
    [worksheetGroupsWithRoles]
  );

  // Equity & Subgroup Moderation Analysis (Gender, School/Class Socio-Geographic Profile, Home Language)
  const equityReport = useMemo(
    () => computeEquityAndSubgroupReport(orderedStudyGroups, teacherResearchProfile),
    [orderedStudyGroups, teacherResearchProfile]
  );

  // Pairwise Pre-test vs Post-test comparison for Qualitative Summary card
  const longitudinal = useMemo(() => {
    if (orderedStudyGroups.length < 2) return null;
    return computeLongitudinalComparison(
      orderedStudyGroups[0].subs,
      orderedStudyGroups[orderedStudyGroups.length - 1].subs
    );
  }, [orderedStudyGroups]);

  const qualitativeSummary = useMemo(
    () =>
      currentGroup && report
        ? buildQualitativeEvaluationSummary(
            currentGroup.title,
            report,
            longitudinal,
            longitudinalStudy
          )
        : null,
    [currentGroup, report, longitudinal, longitudinalStudy]
  );

  const handleExportSpssCsv = () => {
    if (!currentGroup) return;
    const { csvContent, baseName } = buildSpssExportFiles(currentGroup.title, currentGroup.subs);
    downloadTextFile(`${baseName}.csv`, csvContent, 'text/csv;charset=utf-8;');
  };

  const handleExportSpssSyntax = () => {
    if (!currentGroup) return;
    const { spsContent, baseName } = buildSpssExportFiles(currentGroup.title, currentGroup.subs);
    downloadTextFile(`${baseName}.sps`, spsContent, 'text/plain;charset=utf-8;');
  };

  const maxHistCount = report ? Math.max(1, ...report.histogramBins.map((b) => b.count)) : 1;

  return (
    <div className="space-y-4 text-[#1b2a4a]">
      {/* Isolated Demo Sandbox Control Bar */}
      <div className="rounded-xl bg-[#f7f5f0]/95 border border-[#dfd8cb] p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center p-0.5 rounded-lg bg-[#e6e1d7] border border-[#d5cbb8] text-xs">
            <button
              type="button"
              onClick={() => onChangeDataSource('real')}
              className={`px-3 py-1.5 rounded-md font-bold transition cursor-pointer ${
                dataSource === 'real'
                  ? 'bg-[#1b2a4a] text-white shadow-xs'
                  : 'text-[#4a6278] hover:text-[#1b2a4a]'
              }`}
            >
              Πραγματικά ({realSubmissions.length})
            </button>
            <button
              type="button"
              onClick={() => onChangeDataSource('demo')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-bold transition cursor-pointer ${
                dataSource === 'demo'
                  ? 'bg-[#5b3f8c] text-white shadow-xs'
                  : 'text-[#4a6278] hover:text-[#1b2a4a]'
              }`}
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span>Demo Sandbox ({demoSubmissions.length})</span>
            </button>
          </div>
          <span className="text-[11px] text-[#5c768d]">
            {dataSource === 'demo'
              ? 'Ξεχωριστή συλλογή demo_worksheet_submissions — 0% ανάμειξη με πραγματικούς μαθητές.'
              : 'Εμφάνιση πραγματικών υποβολών μαθητών.'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isBusyDemo}
            onClick={onGenerateDemo100}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1b2a4a] hover:bg-[#234978] disabled:opacity-55 text-white text-xs font-bold transition cursor-pointer shadow-xs"
          >
            {isBusyDemo ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            <span>Δημιουργία 300 Demo (5 Φύλλα: Pre → Post)</span>
          </button>
          {demoSubmissions.length > 0 && (
            <button
              type="button"
              disabled={isBusyDemo}
              onClick={onClearDemo}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 text-xs font-bold transition cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Καθαρισμός Demo</span>
            </button>
          )}
        </div>
      </div>

      {/* Empty State */}
      {!currentGroup || !report ? (
        <div className="rounded-xl bg-white/85 border border-[#e6e0d5] p-10 text-center space-y-2.5">
          <BarChart3 className="w-8 h-8 text-[#5c768d] mx-auto" />
          <div className="text-sm font-extrabold text-[#1b2a4a]">
            {dataSource === 'demo'
              ? 'Το Demo Sandbox είναι άδειο'
              : 'Δεν υπάρχουν ακόμα αρκετές υποβολές για στατιστική μελέτη'}
          </div>
          <p className="text-xs text-[#5c768d] max-w-md mx-auto">
            Πάτα «Δημιουργία 300 Demo (5 Φύλλα: Pre → Post)» για να δεις αμέσως μαθησιακή πορεία 5 φύλλων (Pre-test → Παρέμβαση → Post-test), Hake Gain ⟨g⟩, Repeated Measures ANOVA, Παραγοντική Ανάλυση (EFA · Varimax), Cronbach&apos;s α &amp; εξαγωγή SPSS.
          </p>
        </div>
      ) : (
        <>
          {/* Worksheet Picker + SPSS Export Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {worksheetGroupsWithRoles.map((g) => {
                const roleTone =
                  g.role === 'pretest'
                    ? 'bg-sky-100 text-sky-900'
                    : g.role === 'posttest' || g.role === 'delayed_posttest'
                    ? 'bg-emerald-100 text-emerald-900'
                    : g.role === 'excluded'
                    ? 'bg-slate-200 text-slate-600'
                    : 'bg-[#efe9f7] text-[#5b21b6]';
                return (
                  <button
                    key={g.slug}
                    type="button"
                    onClick={() => setSelectedSlug(g.slug)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                      g.slug === currentGroup.slug
                        ? 'bg-[#1b2a4a] text-white border-[#1b2a4a]'
                        : 'bg-white text-[#4a6278] border-[#dfd8cb] hover:border-[#234978]'
                    }`}
                  >
                    <span
                      className={`px-1.5 py-0.5 rounded-[4px] text-[9.5px] font-extrabold ${
                        g.slug === currentGroup.slug ? 'bg-white/20 text-white' : roleTone
                      }`}
                    >
                      {WORKSHEET_ROLE_LABELS[g.role]}
                    </span>
                    <span>
                      {g.title} ({g.subs.length})
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportSpssCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#e8eef6] hover:bg-[#dce6f3] border border-[#b9c9dd] text-[#1b2a4a] text-xs font-bold transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>SPSS Data (.csv)</span>
              </button>
              <button
                type="button"
                onClick={handleExportSpssSyntax}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-[#f7f5f0] border border-[#dfd8cb] text-[#1b2a4a] text-xs font-bold transition cursor-pointer"
              >
                <FileCode2 className="w-3.5 h-3.5" />
                <span>SPSS Syntax (.sps)</span>
              </button>
            </div>
          </div>

          {/* Retroactive Study Role Assigner (Pre-test / Intervention / Post-test / Delayed / Excluded) */}
          {worksheetGroupsWithRoles.length >= 2 && (
            <div className="rounded-xl bg-[#faf8f4] border border-[#dfd8cb] px-3.5 py-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] font-extrabold text-[#1b2a4a]">
                  Ρόλος Φύλλων στη Διαχρονική Μελέτη (Αναδρομική Δήλωση: Pre-test / Παρέμβαση / Post-test)
                </div>
                {Object.keys(roleOverrides).length > 0 && (
                  <button
                    type="button"
                    onClick={resetWorksheetRoles}
                    className="text-[10.5px] font-bold text-[#234978] hover:underline cursor-pointer"
                  >
                    Επαναφορά αυτόματης ανίχνευσης
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {worksheetGroupsWithRoles.map((g) => (
                  <div
                    key={g.slug}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-[#e2dcd0] px-2.5 py-1 text-[11px]"
                  >
                    <span className="font-bold text-[#1b2a4a] max-w-[180px] truncate" title={g.title}>
                      {g.title.replace(/\s*\[DEMO[^\]]*\]/gi, '')}
                    </span>
                    <select
                      aria-label={`Ρόλος φύλλου ${g.title}`}
                      value={g.role}
                      onChange={(e) =>
                        setWorksheetRole(g.slug, e.target.value as WorksheetStudyRole)
                      }
                      className="px-1.5 py-0.5 rounded-[5px] bg-[#eef4fa] border border-[#c8d6e5] text-[10.5px] font-extrabold text-[#1b2a4a] cursor-pointer focus:outline-none focus:border-[#234978]"
                    >
                      <option value="pretest">Pre-test</option>
                      <option value="intervention">Παρέμβαση</option>
                      <option value="posttest">Post-test</option>
                      <option value="delayed_posttest">Delayed Post</option>
                      <option value="excluded">Εκτός Μελέτης</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5 Psychometric KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5">
            <div className="rounded-xl bg-white border border-[#e6e0d5] p-3">
              <div className="text-[10.5px] font-bold text-[#5c768d]">ΔΕΙΓΜΑ &amp; ΔΙΑΜΕΣΟΣ</div>
              <div className="text-lg font-black text-[#1b2a4a] mt-0.5 tabular-nums">
                N = {report.descPct.n}
              </div>
              <div className="text-[10.5px] text-[#5c768d] mt-0.5">
                Median {report.descPct.median.toFixed(1)}% · IQR {report.descPct.iqr.toFixed(1)}
              </div>
            </div>

            <div className="rounded-xl bg-white border border-[#e6e0d5] p-3">
              <div className="text-[10.5px] font-bold text-[#5c768d]">ΜΕΣΟΣ ΟΡΟΣ ± SD</div>
              <div className="text-lg font-black text-[#1b2a4a] mt-0.5 tabular-nums">
                {report.descPct.mean.toFixed(1)}% ± {report.descPct.sd.toFixed(1)}
              </div>
              <div className="text-[10.5px] text-[#5c768d] mt-0.5">
                Skew {report.descPct.skewness.toFixed(2)} · Kurt {report.descPct.kurtosis.toFixed(2)}
              </div>
            </div>

            <div className="rounded-xl bg-white border border-[#e6e0d5] p-3">
              <div className="text-[10.5px] font-bold text-[#5c768d]">CRONBACH&apos;S ALPHA (α)</div>
              <div className="text-lg font-black text-[#1b2a4a] mt-0.5 tabular-nums">
                {report.cronbachAlpha !== null ? `α = ${report.cronbachAlpha.toFixed(3)}` : '—'}
              </div>
              <div className="text-[10.5px] text-[#5c768d] mt-0.5">
                {report.cronbachAlpha === null
                  ? 'Χρειάζονται ≥ 5 μαθητές'
                  : report.cronbachAlpha >= 0.8
                  ? 'Πολύ καλή αξιοπιστία'
                  : report.cronbachAlpha >= 0.7
                  ? 'Καλή αξιοπιστία (α ≥ 0.70)'
                  : report.cronbachAlpha >= 0.6
                  ? 'Αποδεκτή (διερευνητική)'
                  : 'Χαμηλή συνοχή ερωτήσεων'}
              </div>
            </div>

            <div className="rounded-xl bg-white border border-[#e6e0d5] p-3">
              <div className="text-[10.5px] font-bold text-[#5c768d]">ΕΠΙΔΡΑΣΗ ΑΛΒΕΡΤΟΥ</div>
              {report.albertEffectTTest ? (
                <>
                  <div className="text-lg font-black text-[#234978] mt-0.5 tabular-nums">
                    d = {report.albertEffectTTest.cohensD.toFixed(2)}
                  </div>
                  <div className="text-[10.5px] text-[#5c768d] mt-0.5 tabular-nums">
                    t = {report.albertEffectTTest.t.toFixed(2)}, p {formatP(report.albertEffectTTest.pApprox)}
                  </div>
                </>
              ) : (
                <div className="text-xs text-[#5c768d] mt-1">Χωρίς χρήση Αλβέρτου ακόμα</div>
              )}
            </div>

            <div className="rounded-xl bg-white border border-[#e6e0d5] p-3">
              <div className="text-[10.5px] font-bold text-[#5c768d]">ANOVA ΤΜΗΜΑΤΩΝ</div>
              {report.classAnova ? (
                <>
                  <div className="text-lg font-black text-[#1b2a4a] mt-0.5 tabular-nums">
                    F = {report.classAnova.f.toFixed(2)}
                  </div>
                  <div className="text-[10.5px] text-[#5c768d] mt-0.5 tabular-nums">
                    p {formatP(report.classAnova.pApprox)} · η² = {report.classAnova.etaSquared.toFixed(3)}
                  </div>
                </>
              ) : (
                <div className="text-xs text-[#5c768d] mt-1">Χρειάζονται ≥ 2 τμήματα</div>
              )}
            </div>
          </div>

          {/* 2x2 Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            {/* Chart 1: Score Distribution Histogram */}
            <div className="rounded-xl bg-white border border-[#e6e0d5] p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-extrabold text-[#1b2a4a]">
                  Κατανομή Βαθμολογιών (Ιστόγραμμα 0–100%)
                </h4>
                <span className="text-[10.5px] font-bold text-[#234978]">
                  Μ.Ο. = {report.descPct.mean.toFixed(1)}%
                </span>
              </div>
              <div className="h-[150px] flex items-end gap-1.5 pt-4 pb-1 px-1">
                {report.histogramBins.map((b) => {
                  const hPct = Math.round((b.count / maxHistCount) * 100);
                  return (
                    <div key={b.label} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                      <span className="text-[9.5px] font-bold text-[#4a6278] tabular-nums">
                        {b.count > 0 ? b.count : ''}
                      </span>
                      <div
                        style={{ height: `${Math.max(b.count > 0 ? 6 : 1, hPct)}%` }}
                        className="w-full rounded-t-md bg-[#234978]/85 hover:bg-[#1b2a4a] transition-all"
                        title={`${b.label}%: ${b.count} μαθητές`}
                      />
                      <span className="text-[8.5px] font-semibold text-[#5c768d] truncate">
                        {b.min}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Chart 2: Item Difficulty Bar Chart */}
            <div className="rounded-xl bg-white border border-[#e6e0d5] p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-extrabold text-[#1b2a4a]">
                  Ποσοστό Επιτυχίας ανά Ερώτηση (Item Difficulty p)
                </h4>
                <div className="flex items-center gap-2 text-[9.5px] font-bold">
                  <span className="inline-flex items-center gap-1 text-[#234978]">
                    <span className="w-2 h-2 rounded-[3px] bg-[#234978]" /> Κανονική
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#0d9488]">
                    <span className="w-2 h-2 rounded-[3px] bg-[#0d9488]" /> Hint
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#6d28d9]">
                    <span className="w-2 h-2 rounded-[3px] bg-[#6d28d9]" /> Αλβέρτος AI
                  </span>
                </div>
              </div>
              <div className="h-[150px] flex items-end gap-1.5 pt-4 pb-1 px-1">
                {report.itemAnalysis.map((it) => {
                  const pct = Math.round(it.difficultyP * 100);
                  const barColor =
                    it.agentPct > 0
                      ? 'bg-[#6d28d9]'
                      : it.hintPct > 0
                      ? 'bg-[#0d9488]'
                      : 'bg-[#234978]/80';
                  return (
                    <div
                      key={it.stepNumber}
                      className="flex-1 flex flex-col items-center gap-1 h-full justify-end"
                      title={`Βήμα ${it.stepNumber} · ${it.title}: ${pct}% επιτυχία (r=${it.discriminationR.toFixed(2)})`}
                    >
                      <span className="text-[9.5px] font-bold text-[#4a6278] tabular-nums">
                        {pct}%
                      </span>
                      <div
                        style={{ height: `${Math.max(4, pct)}%` }}
                        className={`w-full rounded-t-md ${barColor} transition-all`}
                      />
                      <span className="text-[9px] font-bold text-[#1b2a4a]">Q{it.stepNumber}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Chart 3: Albert Scaffolding Comparison */}
            <div className="rounded-xl bg-white border border-[#e6e0d5] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-extrabold text-[#1b2a4a]">
                  Επίδραση Αλβέρτου (Χωρίς vs Hint vs Αλβέρτος AI)
                </h4>
                {report.attemptsScoreCorr && (
                  <span className="text-[10px] font-bold text-[#5c768d]">
                    r(προσπ., βαθμός) = {report.attemptsScoreCorr.r.toFixed(2)}
                  </span>
                )}
              </div>
              <div className="space-y-2.5 pt-1">
                {report.scaffoldingGroups.map((g) => {
                  const color =
                    g.mode === 'agent'
                      ? 'bg-[#6d28d9]'
                      : g.mode === 'hint'
                      ? 'bg-[#0d9488]'
                      : 'bg-[#64748b]';
                  return (
                    <div key={g.mode} className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-[#1b2a4a]">
                          {g.labelEl}{' '}
                          <span className="text-[#5c768d] font-medium">(n = {g.nResponses})</span>
                        </span>
                        <span className="font-extrabold text-[#1b2a4a] tabular-nums">
                          {g.nResponses > 0 ? `${g.successPct.toFixed(1)}%` : '—'}{' '}
                          {g.nResponses > 0 && (
                            <span className="text-[10px] font-medium text-[#5c768d]">
                              · {g.meanAttempts.toFixed(2)} προσπ.
                            </span>
                          )}
                        </span>
                      </div>
                      <div className="h-3 rounded-md bg-[#f1ede4] overflow-hidden">
                        <div
                          style={{ width: `${Math.min(100, Math.round(g.successPct))}%` }}
                          className={`h-full rounded-md ${color} transition-all`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Chart 4: Class Comparison (M ± SD) */}
            <div className="rounded-xl bg-white border border-[#e6e0d5] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-extrabold text-[#1b2a4a]">
                  Σύγκριση Τμημάτων (Μέσος Όρος ± SD)
                </h4>
                {report.classAnova && (
                  <span className="text-[10px] font-bold text-[#5c768d] tabular-nums">
                    F({report.classAnova.dfBetween}, {report.classAnova.dfWithin}) = {report.classAnova.f.toFixed(2)}, p {formatP(report.classAnova.pApprox)}
                  </span>
                )}
              </div>
              <div className="space-y-2.5 pt-1">
                {report.classGroups.map((cg) => (
                  <div key={cg.className} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-[#1b2a4a]">
                        Τμήμα {cg.className}{' '}
                        <span className="text-[#5c768d] font-medium">(n = {cg.n})</span>
                      </span>
                      <span className="font-extrabold text-[#1b2a4a] tabular-nums">
                        {cg.meanPct.toFixed(1)}% ± {cg.sdPct.toFixed(1)}
                      </span>
                    </div>
                    <div className="h-3 rounded-md bg-[#f1ede4] overflow-hidden">
                      <div
                        style={{ width: `${Math.min(100, Math.round(cg.meanPct))}%` }}
                        className="h-full rounded-md bg-[#234978] transition-all"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Within-Item RCT Scaffolding Comparison (Same Question: None vs Hint vs Albert AI) */}
          {report.withinItemComparisons.length > 0 && (
            <div className="rounded-xl bg-white border border-[#e6e0d5] p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-extrabold text-[#1b2a4a]">
                  Σύγκριση Εντός της Ίδιας Ερώτησης (Χωρίς vs Hint vs Αλβέρτος AI)
                </h4>
                <span className="text-[10.5px] font-semibold text-[#5c768d]">
                  Καθαρή πειραματική σύγκριση (ίδια ερώτηση, 3 ισοδύναμες ομάδες)
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {report.withinItemComparisons.map((row) => (
                  <div
                    key={row.stepNumber}
                    className="rounded-xl bg-[#faf8f4] border border-[#e6e0d5] p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#1b2a4a] truncate">
                        Q{row.stepNumber} · {row.title}
                      </span>
                      {row.agentN > 0 && row.noneN > 0 && (
                        <span className="px-1.5 py-0.5 rounded-[5px] bg-[#efe9f7] text-[#5b21b6] border border-[#d4c4eb] text-[10px] font-extrabold shrink-0 tabular-nums">
                          AI {row.agentPct - row.nonePct >= 0 ? '+' : ''}
                          {(row.agentPct - row.nonePct).toFixed(1)}%
                        </span>
                      )}
                    </div>
                    {[
                      { label: 'Χωρίς Βοήθεια', n: row.noneN, pct: row.nonePct, cls: 'bg-[#64748b]' },
                      { label: 'Αλβέρτος Hint', n: row.hintN, pct: row.hintPct, cls: 'bg-[#0d9488]' },
                      { label: 'Αλβέρτος AI', n: row.agentN, pct: row.agentPct, cls: 'bg-[#6d28d9]' },
                    ]
                      .filter((g) => g.n > 0)
                      .map((g) => (
                        <div key={g.label} className="space-y-0.5">
                          <div className="flex items-center justify-between text-[10.5px]">
                            <span className="font-bold text-[#334155]">
                              {g.label} <span className="text-[#64748b] font-normal">(n={g.n})</span>
                            </span>
                            <span className="font-extrabold text-[#1b2a4a] tabular-nums">
                              {g.pct.toFixed(1)}%
                            </span>
                          </div>
                          <div className="h-2.5 rounded bg-[#ece7dc] overflow-hidden">
                            <div
                              style={{ width: `${Math.min(100, Math.round(g.pct))}%` }}
                              className={`h-full rounded ${g.cls}`}
                            />
                          </div>
                        </div>
                      ))}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Full Multi-Wave Longitudinal Trajectory & Pre-Post Intervention Study */}
          {longitudinalStudy ? (
            <LongitudinalTrajectoryCard study={longitudinalStudy} />
          ) : longitudinal ? (
            <div className="rounded-xl bg-[#eef4fa]/80 border border-[#bfd1e6] p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-[#1b2a4a] text-white flex items-center justify-center shrink-0">
                  <TrendingUp className="w-4.5 h-4.5" />
                </div>
                <div>
                  <div className="text-xs font-extrabold text-[#1b2a4a]">
                    Διαχρονική Μελέτη Ιδίου Δείγματος (Matched N = {longitudinal.matchedN} μαθητές)
                  </div>
                  <div className="text-[11px] text-[#4a6278]">
                    {longitudinal.ws1Title} ({longitudinal.mean1.toFixed(1)}%) → {longitudinal.ws2Title} ({longitudinal.mean2.toFixed(1)}%)
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold tabular-nums">
                <span
                  className={`px-2.5 py-1 rounded-lg border ${
                    longitudinal.deltaMean >= 0
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-rose-50 text-rose-800 border-rose-200'
                  }`}
                >
                  Δ = {longitudinal.deltaMean >= 0 ? '+' : ''}
                  {longitudinal.deltaMean.toFixed(1)}%
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white border border-[#cbd5e1] text-[#1b2a4a]">
                  Paired t = {longitudinal.pairedT.toFixed(2)} (p {formatP(longitudinal.pApprox)})
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white border border-[#cbd5e1] text-[#234978]">
                  Cohen&apos;s dz = {longitudinal.cohensDz.toFixed(2)} · r = {longitudinal.pearsonR.toFixed(2)}
                </span>
              </div>
            </div>
          ) : null}

          {/* Psychometric Item Analysis Table */}
          <div className="rounded-xl bg-white border border-[#e6e0d5] overflow-hidden">
            <div className="px-3.5 py-2.5 bg-[#f7f5f0] border-b border-[#e6e0d5] flex items-center justify-between">
              <h4 className="text-xs font-extrabold text-[#1b2a4a]">
                Ψυχομετρική Ανάλυση Ερωτήσεων (Item Analysis · SPSS Style)
              </h4>
              <span className="text-[10.5px] text-[#5c768d]">
                p: Δυσκολία (0.35–0.85 ιδανικό) · r_pb: Δείκτης Διάκρισης (&gt; 0.20 καλό)
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-[#faf8f4] border-b border-[#e6e0d5] text-[10.5px] text-[#5c768d]">
                    <th className="py-2 px-3 font-bold">Ερώτηση</th>
                    <th className="py-2 px-2.5 font-bold text-center">Δυσκολία (p)</th>
                    <th className="py-2 px-2.5 font-bold text-center">Διάκριση (r_pb)</th>
                    <th className="py-2 px-2.5 font-bold text-center">Μ.Ο. Προσπ.</th>
                    <th className="py-2 px-2.5 font-bold text-center">Hint %</th>
                    <th className="py-2 px-2.5 font-bold text-center">Αλβέρτος AI</th>
                    <th className="py-2 px-3 font-bold text-right">Κρίση</th>
                  </tr>
                </thead>
                <tbody>
                  {report.itemAnalysis.map((it) => (
                    <tr key={it.stepNumber} className="border-b border-[#f0ece3] last:border-0 hover:bg-[#faf8f4]">
                      <td className="py-2 px-3 font-bold text-[#1b2a4a]">
                        Q{it.stepNumber} · {it.title}
                      </td>
                      <td className="py-2 px-2.5 text-center font-bold tabular-nums">
                        {it.difficultyP.toFixed(2)} ({Math.round(it.difficultyP * 100)}%)
                      </td>
                      <td
                        className={`py-2 px-2.5 text-center font-bold tabular-nums ${
                          it.discriminationR >= 0.25
                            ? 'text-emerald-700'
                            : it.discriminationR >= 0.15
                            ? 'text-[#234978]'
                            : 'text-rose-700'
                        }`}
                      >
                        {it.discriminationR.toFixed(2)}
                      </td>
                      <td className="py-2 px-2.5 text-center tabular-nums">
                        {it.meanAttempts.toFixed(2)}
                      </td>
                      <td className="py-2 px-2.5 text-center tabular-nums">
                        {it.hintPct > 0 ? `${Math.round(it.hintPct)}%` : '—'}
                      </td>
                      <td className="py-2 px-2.5 text-center tabular-nums">
                        {it.agentPct > 0
                          ? `${Math.round(it.agentPct)}% (${it.meanAlbertTurns.toFixed(1)} ερωτ.)`
                          : '—'}
                      </td>
                      <td className="py-2 px-3 text-right">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-[5px] text-[10px] font-bold ${
                            it.verdict === 'ideal'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : it.verdict === 'easy'
                              ? 'bg-sky-50 text-sky-800 border border-sky-200'
                              : it.verdict === 'hard'
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-rose-50 text-rose-800 border border-rose-200'
                          }`}
                        >
                          {it.verdict === 'ideal'
                            ? 'Ιδανική'
                            : it.verdict === 'easy'
                            ? 'Εύκολη'
                            : it.verdict === 'hard'
                            ? 'Δύσκολη'
                            : 'Θέλει έλεγχο'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Exploratory Factor Analysis (PCA + Varimax Rotation · SPSS Style) */}
          {report.factorAnalysis ? (
            (() => {
              const fa = report.factorAnalysis;
              const maxEig = Math.max(2, ...fa.eigenvalues);
              const svgW = 360;
              const svgH = 172;
              const padL = 34;
              const padR = 14;
              const padT = 18;
              const padB = 26;
              const plotW = svgW - padL - padR;
              const plotH = svgH - padT - padB;
              const nEig = fa.eigenvalues.length;
              const xFor = (i: number) =>
                nEig <= 1 ? padL + plotW / 2 : padL + (i / (nEig - 1)) * plotW;
              const yFor = (v: number) =>
                padT + plotH - Math.max(0, Math.min(1, v / maxEig)) * plotH;
              const kaiserY = yFor(1.0);
              const polyPoints = fa.eigenvalues
                .map((v, i) => `${xFor(i).toFixed(1)},${yFor(v).toFixed(1)}`)
                .join(' ');
              const factorBadgeStyles = [
                'bg-[#e8eef6] text-[#1b2a4a] border-[#b9c9dd]',
                'bg-[#efe9f7] text-[#5b21b6] border-[#d4c4eb]',
                'bg-[#e6f6f4] text-[#0f766e] border-[#a7e0d8]',
                'bg-amber-50 text-amber-800 border-amber-200',
              ];

              return (
                <div className="rounded-xl bg-white border border-[#e6e0d5] overflow-hidden">
                  <div className="px-3.5 py-2.5 bg-[#f7f5f0] border-b border-[#e6e0d5] flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-extrabold text-[#1b2a4a]">
                        Διερευνητική Παραγοντική Ανάλυση Ερωτήσεων (EFA · PCA + Varimax)
                      </h4>
                      <div className="text-[10.5px] text-[#5c768d]">
                        Ομαδοποίηση ερωτήσεων σε λανθάνοντες παράγοντες (Κριτήριο Kaiser λ ≥ 1.0)
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-bold tabular-nums">
                      <span
                        className={`px-2 py-0.5 rounded-[5px] border ${
                          fa.kmo >= 0.6
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                        title="Kaiser-Meyer-Olkin Measure of Sampling Adequacy (≥ 0.60 αποδεκτό, ≥ 0.80 εξαιρετικό)"
                      >
                        KMO = {fa.kmo.toFixed(3)}
                      </span>
                      <span
                        className="px-2 py-0.5 rounded-[5px] bg-white text-[#1b2a4a] border border-[#cbd5e1]"
                        title="Bartlett's Test of Sphericity"
                      >
                        Bartlett χ²({fa.bartlettDf}) = {fa.bartlettChi2.toFixed(1)}, p {formatP(fa.bartlettP)}
                      </span>
                      <span className="px-2 py-0.5 rounded-[5px] bg-[#e8eef6] text-[#1b2a4a] border border-[#b9c9dd]">
                        {fa.numFactors} Παράγοντες · {fa.totalVariancePct.toFixed(1)}% διακ.
                      </span>
                    </div>
                  </div>

                  <div className="p-3.5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                    {/* Left: Scree Plot + Factor Composition */}
                    <div className="lg:col-span-5 space-y-2.5">
                      <div className="rounded-lg bg-[#faf8f4] border border-[#e6e0d5] p-2.5">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[11px] font-extrabold text-[#1b2a4a]">
                            Scree Plot (Ιδιοτιμές λ)
                          </span>
                          <span className="text-[10px] font-semibold text-rose-700">
                            --- Kaiser λ = 1.0
                          </span>
                        </div>
                        <svg
                          viewBox={`0 0 ${svgW} ${svgH}`}
                          className="w-full h-auto block select-none"
                          role="img"
                          aria-label="Scree Plot Ιδιοτιμών"
                        >
                          {/* Horizontal grid lines */}
                          {[0, 1, Math.ceil(maxEig)].map((tick) => {
                            const ty = yFor(tick);
                            return (
                              <g key={tick}>
                                <line
                                  x1={padL}
                                  y1={ty}
                                  x2={svgW - padR}
                                  y2={ty}
                                  stroke={tick === 1 ? '#dc2626' : '#e2ddd2'}
                                  strokeWidth={tick === 1 ? 1.2 : 0.8}
                                  strokeDasharray={tick === 1 ? '4 3' : undefined}
                                />
                                <text
                                  x={padL - 6}
                                  y={ty + 3}
                                  textAnchor="end"
                                  fontSize="9"
                                  fontWeight={tick === 1 ? '700' : '600'}
                                  fill={tick === 1 ? '#b91c1c' : '#64748b'}
                                >
                                  {tick.toFixed(0)}
                                </text>
                              </g>
                            );
                          })}
                          {/* Axes */}
                          <line
                            x1={padL}
                            y1={padT}
                            x2={padL}
                            y2={svgH - padB}
                            stroke="#cbd5e1"
                            strokeWidth="1"
                          />
                          <line
                            x1={padL}
                            y1={svgH - padB}
                            x2={svgW - padR}
                            y2={svgH - padB}
                            stroke="#cbd5e1"
                            strokeWidth="1"
                          />
                          {/* Scree polyline */}
                          <polyline
                            fill="none"
                            stroke="#234978"
                            strokeWidth="2"
                            points={polyPoints}
                          />
                          {/* Eigenvalue dots + labels */}
                          {fa.eigenvalues.map((val, i) => {
                            const cx = xFor(i);
                            const cy = yFor(val);
                            const extracted = i < fa.numFactors;
                            return (
                              <g key={i}>
                                <rect
                                  x={cx - (extracted ? 4 : 3)}
                                  y={cy - (extracted ? 4 : 3)}
                                  width={extracted ? 8 : 6}
                                  height={extracted ? 8 : 6}
                                  rx="2"
                                  fill={extracted ? '#1b2a4a' : '#94a3b8'}
                                  stroke="#ffffff"
                                  strokeWidth="1.2"
                                />
                                {(extracted || i === fa.numFactors) && (
                                  <text
                                    x={cx}
                                    y={Math.max(11, cy - 7)}
                                    textAnchor="middle"
                                    fontSize="9"
                                    fontWeight="700"
                                    fill={extracted ? '#1b2a4a' : '#64748b'}
                                  >
                                    {val.toFixed(2)}
                                  </text>
                                )}
                                <text
                                  x={cx}
                                  y={svgH - 9}
                                  textAnchor="middle"
                                  fontSize="9"
                                  fontWeight={extracted ? '700' : '500'}
                                  fill={extracted ? '#1b2a4a' : '#64748b'}
                                >
                                  C{i + 1}
                                </text>
                              </g>
                            );
                          })}
                          {/* Subtle Kaiser label */}
                          <text
                            x={svgW - padR - 2}
                            y={kaiserY - 4}
                            textAnchor="end"
                            fontSize="8.5"
                            fontWeight="700"
                            fill="#b91c1c"
                          >
                            λ = 1.0
                          </text>
                        </svg>
                      </div>

                      {/* Extracted Factor Composition Chips */}
                      <div className="space-y-1.5">
                        {Array.from({ length: fa.numFactors }, (_, fIdx) => {
                          const memberQs = fa.items
                            .filter((it) => it.primaryFactorIdx === fIdx)
                            .map((it) => `Q${it.stepNumber}`);
                          const badgeCls = factorBadgeStyles[fIdx % factorBadgeStyles.length];
                          return (
                            <div
                              key={fIdx}
                              className="rounded-lg bg-[#faf8f4] border border-[#e6e0d5] px-2.5 py-2 flex items-center justify-between gap-2 text-[11px]"
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span
                                  className={`px-1.5 py-0.5 rounded-[5px] border text-[10px] font-extrabold shrink-0 ${badgeCls}`}
                                >
                                  F{fIdx + 1}
                                </span>
                                <span className="font-bold text-[#1b2a4a] truncate">
                                  {memberQs.length > 0 ? memberQs.join(', ') : '—'}
                                </span>
                              </div>
                              <span className="text-[10.5px] font-extrabold text-[#4a6278] tabular-nums shrink-0">
                                {fa.varianceExplainedPct[fIdx]?.toFixed(1)}%
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Right: SPSS Rotated Component Matrix */}
                    <div className="lg:col-span-7 overflow-x-auto rounded-lg border border-[#e6e0d5]">
                      <table className="w-full text-xs text-left border-collapse">
                        <thead>
                          <tr className="bg-[#faf8f4] border-b border-[#e6e0d5] text-[10.5px] text-[#5c768d]">
                            <th className="py-2 px-2.5 font-bold">Ερώτηση</th>
                            {Array.from({ length: fa.numFactors }, (_, fIdx) => (
                              <th key={fIdx} className="py-2 px-2 font-bold text-center whitespace-nowrap">
                                Παρ. {fIdx + 1}
                                <span className="block text-[9.5px] font-semibold text-[#64748b]">
                                  ({fa.varianceExplainedPct[fIdx]?.toFixed(1)}%)
                                </span>
                              </th>
                            ))}
                            <th className="py-2 px-2 font-bold text-center">h²</th>
                            <th className="py-2 px-2.5 font-bold text-right">Κύριος</th>
                          </tr>
                        </thead>
                        <tbody>
                          {fa.items.map((it) => {
                            const primaryCls =
                              factorBadgeStyles[it.primaryFactorIdx % factorBadgeStyles.length];
                            return (
                              <tr
                                key={it.stepNumber}
                                className="border-b border-[#f0ece3] last:border-0 hover:bg-[#faf8f4]"
                              >
                                <td className="py-1.5 px-2.5 font-bold text-[#1b2a4a] max-w-[200px] truncate">
                                  Q{it.stepNumber} · {it.title}
                                </td>
                                {it.loadings.map((val, fIdx) => {
                                  const absV = Math.abs(val);
                                  const strong = absV >= 0.4;
                                  const medium = absV >= 0.3 && absV < 0.4;
                                  const pillCls =
                                    factorBadgeStyles[fIdx % factorBadgeStyles.length];
                                  return (
                                    <td
                                      key={fIdx}
                                      className="py-1.5 px-2 text-center tabular-nums"
                                    >
                                      {strong ? (
                                        <span
                                          className={`inline-block px-1.5 py-0.5 rounded-[5px] border font-extrabold text-[11px] ${pillCls}`}
                                        >
                                          {val.toFixed(3)}
                                        </span>
                                      ) : (
                                        <span
                                          className={
                                            medium
                                              ? 'font-semibold text-[#334155]'
                                              : 'text-[#94a3b8]'
                                          }
                                        >
                                          {val.toFixed(3)}
                                        </span>
                                      )}
                                    </td>
                                  );
                                })}
                                <td className="py-1.5 px-2 text-center font-semibold text-[#4a6278] tabular-nums">
                                  {it.communality.toFixed(2)}
                                </td>
                                <td className="py-1.5 px-2.5 text-right">
                                  <span
                                    className={`inline-block px-1.5 py-0.5 rounded-[5px] border text-[10px] font-extrabold ${primaryCls}`}
                                  >
                                    F{it.primaryFactorIdx + 1}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                      <div className="px-2.5 py-1.5 bg-[#faf8f4] border-t border-[#e6e0d5] text-[10px] text-[#5c768d]">
                        Rotated Component Matrix (Varimax) · Τονίζονται οι ισχυρές φορτίσεις |loading| ≥ 0.40 · h² = κοινότητα (communality).
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()
          ) : (
            <div className="rounded-xl bg-[#faf8f4] border border-[#e6e0d5] px-3.5 py-2.5 text-xs text-[#5c768d]">
              <strong className="text-[#1b2a4a]">Παραγοντική Ανάλυση (EFA):</strong> Απαιτούνται τουλάχιστον 20 υποβολές και 4 ερωτήσεις με μη μηδενική διακύμανση.
            </div>
          )}

          {/* Equity & Subgroup Moderation Analysis (Gender, School/Class Profile, Gap Closure) */}
          {equityReport && <EquityModerationCard report={equityReport} />}

          {/* Qualitative Summary & Pedagogical Evaluation Card (APA-ready + 1-click copy) */}
          {qualitativeSummary && (
            <div className="rounded-xl bg-[#fdfbf7] border border-[#cfd8e3] shadow-xs overflow-hidden">
              <div className="px-4 py-3 bg-[#eef4fa]/85 border-b border-[#cfd8e3] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#234978] shrink-0" />
                  <div>
                    <h4 className="text-xs sm:text-sm font-extrabold text-[#1b2a4a]">
                      Ποιοτική Σύνοψη &amp; Παιδαγωγική Αποτίμηση Φύλλου
                    </h4>
                    <p className="text-[10.5px] text-[#4a6278]">
                      Αυτόματη ερμηνεία των στατιστικών δεικτών (APA-ready) &amp; επίδρασης των βοηθειών του Αλβέρτου
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(qualitativeSummary.plainTextForCopy);
                    setCopiedSummary(true);
                    window.setTimeout(() => setCopiedSummary(false), 2000);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1b2a4a] hover:bg-[#234978] text-white text-xs font-bold transition cursor-pointer"
                >
                  {copiedSummary ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedSummary ? 'Αντιγράφηκε!' : 'Αντιγραφή Σύνοψης'}</span>
                </button>
              </div>

              <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs leading-relaxed text-[#1b2a4a]">
                <div className="rounded-lg bg-white border border-[#e6e0d5] p-3.5 space-y-2">
                  <div className="text-[11.5px] font-extrabold text-[#234978] border-b border-[#f0ece3] pb-1.5">
                    1. Αποτίμηση Ποιότητας, Αξιοπιστίας &amp; Παραγοντικής Δομής
                  </div>
                  <div className="space-y-2 text-[#334155]">
                    {qualitativeSummary.worksheetQualityParagraphs.map((p, i) => (
                      <p key={i}>{renderLabeledText(p)}</p>
                    ))}
                  </div>
                </div>

                <div className="rounded-lg bg-white border border-[#d4c4eb] p-3.5 space-y-2">
                  <div className="text-[11.5px] font-extrabold text-[#5b21b6] border-b border-[#efe9f7] pb-1.5">
                    2. Επίδραση Βοηθειών Αλβέρτου (Hint &amp; Σωκρατικός AI)
                  </div>
                  <div className="space-y-2 text-[#334155]">
                    {qualitativeSummary.albertImpactParagraphs.map((p, i) => (
                      <p key={i}>{renderLabeledText(p)}</p>
                    ))}
                  </div>
                </div>

                <div className="rounded-lg bg-white border border-[#e6e0d5] p-3.5 space-y-2">
                  <div className="text-[11.5px] font-extrabold text-[#1b2a4a] border-b border-[#f0ece3] pb-1.5">
                    3. Σύγκριση Ομάδων, Διαχρονική Πορεία &amp; Παρέμβαση
                  </div>
                  <div className="space-y-2 text-[#334155]">
                    {qualitativeSummary.groupsAndLongitudinalParagraphs.map((p, i) => (
                      <p key={i}>{renderLabeledText(p)}</p>
                    ))}
                  </div>
                </div>

                <div className="rounded-lg bg-[#f7f5f0] border border-[#dfd8cb] p-3.5 space-y-2">
                  <div className="text-[11.5px] font-extrabold text-[#166534] border-b border-[#e2dcd0] pb-1.5">
                    4. Παιδαγωγικές &amp; Μεθοδολογικές Προτάσεις Βελτίωσης
                  </div>
                  <ul className="list-disc pl-4 space-y-1.5 text-[#334155]">
                    {qualitativeSummary.recommendations.map((rec, i) => (
                      <li key={i}>{renderLabeledText(rec)}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
