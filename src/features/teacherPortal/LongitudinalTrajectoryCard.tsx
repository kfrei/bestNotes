import React, { useMemo, useState } from 'react';
import { Download, FileCode2, TrendingUp, UserSearch } from 'lucide-react';
import {
  buildLongitudinalSpssFiles,
  type LongitudinalCohortStudy,
} from './longitudinalStudyEngine';

export interface LongitudinalTrajectoryCardProps {
  study: LongitudinalCohortStudy;
}

const GROUP_STROKE_COLORS = ['#64748b', '#0d9488', '#6d28d9', '#234978', '#b45309'];
const GROUP_BADGE_CLASSES = [
  'bg-slate-100 text-slate-700 border-slate-300',
  'bg-[#e6f6f4] text-[#0f766e] border-[#a7e0d8]',
  'bg-[#efe9f7] text-[#5b21b6] border-[#d4c4eb]',
  'bg-[#e8eef6] text-[#1b2a4a] border-[#b9c9dd]',
  'bg-amber-50 text-amber-800 border-amber-200',
];

function formatP(p: number): string {
  if (p < 0.001) return '< .001';
  return `= ${p.toFixed(3).replace(/^0/, '')}`;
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

function hakeLabel(g: number): { text: string; cls: string } {
  if (g >= 0.7) return { text: 'Υψηλό', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' };
  if (g >= 0.3) return { text: 'Μέτριο', cls: 'bg-[#e8eef6] text-[#1b2a4a] border-[#b9c9dd]' };
  return { text: 'Χαμηλό', cls: 'bg-amber-50 text-amber-800 border-amber-200' };
}

export const LongitudinalTrajectoryCard: React.FC<LongitudinalTrajectoryCardProps> = ({
  study,
}) => {
  const [selectedStudentKey, setSelectedStudentKey] = useState<string>('');
  const [studentQuery, setStudentQuery] = useState<string>('');

  const filteredStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    if (!q) return study.students.slice(0, 60);
    return study.students
      .filter(
        (s) =>
          s.studentCode.toLowerCase().includes(q) ||
          s.groupLabel.toLowerCase().includes(q)
      )
      .slice(0, 60);
  }, [study.students, studentQuery]);

  const selectedStudent = useMemo(
    () => study.students.find((s) => s.studentKey === selectedStudentKey) || null,
    [study.students, selectedStudentKey]
  );

  const handleExportCsv = () => {
    const { csvContent, baseName } = buildLongitudinalSpssFiles(study);
    downloadTextFile(`${baseName}.csv`, csvContent, 'text/csv;charset=utf-8;');
  };

  const handleExportSps = () => {
    const { spsContent, baseName } = buildLongitudinalSpssFiles(study);
    downloadTextFile(`${baseName}.sps`, spsContent, 'text/plain;charset=utf-8;');
  };

  // SVG chart geometry
  const svgW = 640;
  const svgH = 235;
  const padL = 42;
  const padR = 26;
  const padT = 22;
  const padB = 42;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const k = study.waves.length;
  const xFor = (i: number) => (k <= 1 ? padL + plotW / 2 : padL + (i / (k - 1)) * plotW);
  const yFor = (pct: number) => padT + plotH - (Math.max(0, Math.min(100, pct)) / 100) * plotH;

  return (
    <div className="rounded-xl bg-white border border-[#bfd1e6] shadow-xs overflow-hidden">
      {/* Header Bar */}
      <div className="px-4 py-3 bg-[#eef4fa]/90 border-b border-[#bfd1e6] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[#1b2a4a] text-white flex items-center justify-center shrink-0">
            <TrendingUp className="w-4.5 h-4.5" />
          </div>
          <div>
            <h4 className="text-xs sm:text-sm font-extrabold text-[#1b2a4a]">
              Διαχρονική Μαθησιακή Πορεία &amp; Επίδραση Παρέμβασης ({study.waves[0].label} →{' '}
              {study.waves[k - 1].label} · {k} Φύλλα)
            </h4>
            <p className="text-[11px] text-[#4a6278]">
              Ίδιο δείγμα N = {study.matchedN} μαθητών · Pre-test → Παρέμβαση → Post-test · Hake ⟨g⟩ &amp; Repeated Measures ANOVA
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1b2a4a] hover:bg-[#234978] text-white text-[11px] font-bold transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Longitudinal SPSS (.csv)</span>
          </button>
          <button
            type="button"
            onClick={handleExportSps}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#f7f5f0] border border-[#bfd1e6] text-[#1b2a4a] text-[11px] font-bold transition cursor-pointer"
          >
            <FileCode2 className="w-3.5 h-3.5" />
            <span>Mixed ANOVA (.sps)</span>
          </button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {/* 5 Longitudinal KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div className="rounded-lg bg-[#faf8f4] border border-[#e6e0d5] p-2.5">
            <div className="text-[10px] font-bold text-[#5c768d]">ΚΕΡΔΟΣ PRE → POST</div>
            <div className="text-base font-black text-emerald-800 mt-0.5 tabular-nums">
              {study.overallDeltaMean >= 0 ? '+' : ''}
              {study.overallDeltaMean.toFixed(1)}%
            </div>
            <div className="text-[10px] text-[#5c768d] tabular-nums">
              {study.overallPreMean.toFixed(1)}% → {study.overallPostMean.toFixed(1)}%
            </div>
          </div>

          <div className="rounded-lg bg-[#faf8f4] border border-[#e6e0d5] p-2.5">
            <div className="text-[10px] font-bold text-[#5c768d]">HAKE GAIN ⟨g⟩</div>
            <div className="text-base font-black text-[#1b2a4a] mt-0.5 tabular-nums">
              ⟨g⟩ = {study.overallHakeGain.toFixed(2)}
            </div>
            <div className="text-[10px] text-[#5c768d] tabular-nums">
              Paired t = {study.overallPairedT.toFixed(2)}, p {formatP(study.overallPairedP)}
            </div>
          </div>

          <div className="rounded-lg bg-[#faf8f4] border border-[#e6e0d5] p-2.5">
            <div className="text-[10px] font-bold text-[#5c768d]">COHEN&apos;S dz &amp; r</div>
            <div className="text-base font-black text-[#234978] mt-0.5 tabular-nums">
              dz = {study.overallCohensDz.toFixed(2)}
            </div>
            <div className="text-[10px] text-[#5c768d] tabular-nums">
              Pre–Post r = {study.overallPearsonR.toFixed(2)}
            </div>
          </div>

          <div className="rounded-lg bg-[#faf8f4] border border-[#e6e0d5] p-2.5">
            <div className="text-[10px] font-bold text-[#5c768d]">REPEATED MEASURES</div>
            {study.repeatedMeasuresAnova ? (
              <>
                <div className="text-base font-black text-[#1b2a4a] mt-0.5 tabular-nums">
                  F = {study.repeatedMeasuresAnova.f.toFixed(1)}
                </div>
                <div className="text-[10px] text-[#5c768d] tabular-nums">
                  p {formatP(study.repeatedMeasuresAnova.pApprox)} · ηp² ={' '}
                  {study.repeatedMeasuresAnova.partialEtaSquared.toFixed(3)}
                </div>
              </>
            ) : (
              <div className="text-xs text-[#5c768d] mt-1">—</div>
            )}
          </div>

          <div className="rounded-lg bg-[#faf8f4] border border-[#e6e0d5] p-2.5">
            <div className="text-[10px] font-bold text-[#5c768d]">GROUP × TIME (GAIN)</div>
            {study.gainInteractionAnova ? (
              <>
                <div className="text-base font-black text-[#5b21b6] mt-0.5 tabular-nums">
                  F = {study.gainInteractionAnova.f.toFixed(1)}
                </div>
                <div className="text-[10px] text-[#5c768d] tabular-nums">
                  p {formatP(study.gainInteractionAnova.pApprox)} · η² ={' '}
                  {study.gainInteractionAnova.etaSquared.toFixed(3)}
                </div>
              </>
            ) : (
              <div className="text-xs text-[#5c768d] mt-1">1 ομάδα</div>
            )}
          </div>
        </div>

        {/* Multi-Line Learning Trajectory Chart + Student Lookup */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-8 rounded-lg bg-[#faf8f4] border border-[#e6e0d5] p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#1b2a4a]">
                Καμπύλη Μαθησιακής Πορείας ανά Ομάδα Παρέμβασης ({study.waves[0].label}–
                {study.waves[k - 1].label})
              </span>
              <div className="flex flex-wrap items-center gap-2.5 text-[10px] font-bold">
                {study.groups.map((g, idx) => (
                  <span key={g.groupKey} className="inline-flex items-center gap-1 text-[#1b2a4a]">
                    <span
                      className="w-2.5 h-2.5 rounded-[3px]"
                      style={{
                        backgroundColor: GROUP_STROKE_COLORS[idx % GROUP_STROKE_COLORS.length],
                      }}
                    />
                    <span>{g.groupLabel}</span>
                  </span>
                ))}
                {selectedStudent && (
                  <span className="inline-flex items-center gap-1 text-amber-700">
                    <span className="w-2.5 h-2.5 rounded-[3px] bg-amber-600" />
                    <span>{selectedStudent.studentCode}</span>
                  </span>
                )}
              </div>
            </div>

            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="w-full h-auto block select-none"
              role="img"
              aria-label="Διάγραμμα Μαθησιακής Πορείας"
            >
              {/* Horizontal percentage grid */}
              {[0, 25, 50, 75, 100].map((tick) => {
                const ty = yFor(tick);
                return (
                  <g key={tick}>
                    <line
                      x1={padL}
                      y1={ty}
                      x2={svgW - padR}
                      y2={ty}
                      stroke="#e2ddd2"
                      strokeWidth="0.9"
                      strokeDasharray={tick === 50 ? '3 3' : undefined}
                    />
                    <text
                      x={padL - 7}
                      y={ty + 3}
                      textAnchor="end"
                      fontSize="9.5"
                      fontWeight="600"
                      fill="#64748b"
                    >
                      {tick}%
                    </text>
                  </g>
                );
              })}

              {/* Vertical wave guidelines & X labels */}
              {study.waves.map((w, i) => {
                const cx = xFor(i);
                return (
                  <g key={w.slug}>
                    <line
                      x1={cx}
                      y1={padT}
                      x2={cx}
                      y2={svgH - padB}
                      stroke="#ece7dc"
                      strokeWidth="1"
                    />
                    <text
                      x={cx}
                      y={svgH - padB + 15}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="800"
                      fill="#1b2a4a"
                    >
                      {w.label}
                    </text>
                    <text
                      x={cx}
                      y={svgH - padB + 28}
                      textAnchor="middle"
                      fontSize="8.5"
                      fontWeight="500"
                      fill="#5c768d"
                    >
                      {i === 0
                        ? 'Pre-test'
                        : i === k - 1
                        ? 'Post-test'
                        : `Φύλλο ${i}`}
                    </text>
                  </g>
                );
              })}

              {/* Group trajectory polylines */}
              {study.groups.map((g, gIdx) => {
                const color = GROUP_STROKE_COLORS[gIdx % GROUP_STROKE_COLORS.length];
                const pts = g.waveMeans
                  .map((m, i) => `${xFor(i).toFixed(1)},${yFor(m).toFixed(1)}`)
                  .join(' ');
                return (
                  <g key={g.groupKey}>
                    <polyline
                      fill="none"
                      stroke={color}
                      strokeWidth="2.6"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      points={pts}
                    />
                    {g.waveMeans.map((m, i) => {
                      const cx = xFor(i);
                      const cy = yFor(m);
                      return (
                        <g key={i}>
                          <rect
                            x={cx - 4}
                            y={cy - 4}
                            width="8"
                            height="8"
                            rx="2"
                            fill={color}
                            stroke="#ffffff"
                            strokeWidth="1.4"
                          />
                          {(i === 0 || i === k - 1) && (
                            <text
                              x={i === 0 ? cx + 8 : cx - 8}
                              y={cy - 7 + gIdx * 1}
                              textAnchor={i === 0 ? 'start' : 'end'}
                              fontSize="9"
                              fontWeight="800"
                              fill={color}
                            >
                              {m.toFixed(0)}%
                            </text>
                          )}
                        </g>
                      );
                    })}
                  </g>
                );
              })}

              {/* Optional Individual Student Trajectory Overlay */}
              {selectedStudent && (
                <g>
                  <polyline
                    fill="none"
                    stroke="#d97706"
                    strokeWidth="2.2"
                    strokeDasharray="5 3"
                    points={selectedStudent.scores
                      .map((sc, i) => `${xFor(i).toFixed(1)},${yFor(sc).toFixed(1)}`)
                      .join(' ')}
                  />
                  {selectedStudent.scores.map((sc, i) => {
                    const cx = xFor(i);
                    const cy = yFor(sc);
                    return (
                      <rect
                        key={i}
                        x={cx - 3.5}
                        y={cy - 3.5}
                        width="7"
                        height="7"
                        rx="1.5"
                        fill="#d97706"
                        stroke="#ffffff"
                        strokeWidth="1.2"
                      />
                    );
                  })}
                </g>
              )}
            </svg>

            {/* Wave Legend Strip */}
            <div className="flex flex-wrap gap-1.5 pt-0.5 text-[10px] text-[#4a6278]">
              {study.waves.map((w) => (
                <span
                  key={w.slug}
                  className="px-2 py-0.5 rounded-[5px] bg-white border border-[#e6e0d5]"
                  title={w.title}
                >
                  <strong className="text-[#1b2a4a]">{w.label}:</strong> {w.shortTitle}
                </span>
              ))}
            </div>
          </div>

          {/* Right: Individual Student Trajectory Inspector */}
          <div className="lg:col-span-4 rounded-lg bg-[#faf8f4] border border-[#e6e0d5] p-3 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#1b2a4a]">
              <UserSearch className="w-4 h-4 text-[#234978]" />
              <span>Ατομική Πορεία Μαθητή</span>
            </div>
            <input
              type="text"
              value={studentQuery}
              onChange={(e) => setStudentQuery(e.target.value)}
              placeholder="Αναζήτηση π.χ. Μαθητής 015 ή ΟΜ.Γ..."
              className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#d5cbb8] text-xs text-[#1b2a4a] focus:outline-none focus:border-[#234978]"
            />
            <select
              value={selectedStudentKey}
              onChange={(e) => setSelectedStudentKey(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#d5cbb8] text-xs font-semibold text-[#1b2a4a] focus:outline-none focus:border-[#234978]"
            >
              <option value="">— Επίλεξε μαθητή για προβολή στο γράφημα —</option>
              {filteredStudents.map((st) => (
                <option key={st.studentKey} value={st.studentKey}>
                  {st.studentCode} ({st.classSection}) · {st.prePct.toFixed(0)}% →{' '}
                  {st.postPct.toFixed(0)}% ({st.deltaPct >= 0 ? '+' : ''}
                  {st.deltaPct.toFixed(0)}%)
                </option>
              ))}
            </select>

            {selectedStudent ? (
              <div className="rounded-lg bg-white border border-amber-200 p-2.5 space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-[#1b2a4a]">
                    {selectedStudent.studentCode}
                  </span>
                  <span className="px-1.5 py-0.5 rounded-[5px] bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold">
                    {selectedStudent.groupLabel}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 text-center pt-1">
                  <div className="rounded bg-[#faf8f4] p-1.5">
                    <div className="text-[9.5px] text-[#5c768d]">Pre</div>
                    <div className="font-extrabold text-[#1b2a4a] tabular-nums">
                      {selectedStudent.prePct.toFixed(0)}%
                    </div>
                  </div>
                  <div className="rounded bg-[#faf8f4] p-1.5">
                    <div className="text-[9.5px] text-[#5c768d]">Post</div>
                    <div className="font-extrabold text-[#1b2a4a] tabular-nums">
                      {selectedStudent.postPct.toFixed(0)}%
                    </div>
                  </div>
                  <div className="rounded bg-emerald-50 p-1.5">
                    <div className="text-[9.5px] text-emerald-700">Κέρδος Δ</div>
                    <div className="font-extrabold text-emerald-800 tabular-nums">
                      {selectedStudent.deltaPct >= 0 ? '+' : ''}
                      {selectedStudent.deltaPct.toFixed(0)}%
                    </div>
                  </div>
                </div>
                <div className="text-[10.5px] text-[#4a6278] pt-0.5 flex items-center justify-between">
                  <span>Hake g = {selectedStudent.hakeGain.toFixed(2)}</span>
                  <span>
                    Αλβέρτος: {selectedStudent.totalAlbertHints} hints ·{' '}
                    {selectedStudent.totalAlbertTurns} ερωτ.
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-[11px] text-[#5c768d] leading-relaxed">
                Επίλεξε οποιονδήποτε από τους {study.matchedN} μαθητές για να δεις τη διακεκομμένη πορτοκαλί καμπύλη του πάνω από τους μέσους όρους των ομάδων.
              </p>
            )}
          </div>
        </div>

        {/* Pre-test -> Post-test Group Comparison Table */}
        <div className="rounded-lg border border-[#e6e0d5] overflow-hidden">
          <div className="px-3 py-2 bg-[#f7f5f0] border-b border-[#e6e0d5] flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11.5px] font-extrabold text-[#1b2a4a]">
              Αποτίμηση Παρέμβασης ανά Ομάδα (Pre-test {study.waves[0].label} vs Post-test{' '}
              {study.waves[k - 1].label})
            </span>
            {study.baselineEquivalenceAnova && (
              <span
                className={`px-2 py-0.5 rounded-[5px] border text-[10px] font-bold tabular-nums ${
                  study.baselineEquivalenceAnova.pApprox >= 0.05
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                Pre-test Baseline: F = {study.baselineEquivalenceAnova.f.toFixed(2)}, p{' '}
                {formatP(study.baselineEquivalenceAnova.pApprox)}{' '}
                {study.baselineEquivalenceAnova.pApprox >= 0.05
                  ? '(Ισοδύναμες Ομάδες)'
                  : '(Αρχική Διαφορά)'}
              </span>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-[#faf8f4] border-b border-[#e6e0d5] text-[10.5px] text-[#5c768d]">
                  <th className="py-2 px-3 font-bold">Ομάδα Παρέμβασης</th>
                  <th className="py-2 px-2 font-bold text-center">n</th>
                  <th className="py-2 px-2 font-bold text-center">Pre ({study.waves[0].label})</th>
                  <th className="py-2 px-2 font-bold text-center">
                    Post ({study.waves[k - 1].label})
                  </th>
                  <th className="py-2 px-2 font-bold text-center">Κέρδος (Δ)</th>
                  <th className="py-2 px-2 font-bold text-center">Hake ⟨g⟩</th>
                  <th className="py-2 px-2 font-bold text-center">Paired t (p)</th>
                  <th className="py-2 px-3 font-bold text-right">Cohen&apos;s dz</th>
                </tr>
              </thead>
              <tbody>
                {study.groups.map((g, idx) => {
                  const badgeCls = GROUP_BADGE_CLASSES[idx % GROUP_BADGE_CLASSES.length];
                  const hk = hakeLabel(g.hakeGain);
                  return (
                    <tr
                      key={g.groupKey}
                      className="border-b border-[#f0ece3] last:border-0 hover:bg-[#faf8f4]"
                    >
                      <td className="py-2 px-3">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-[5px] border text-[11px] font-extrabold ${badgeCls}`}
                        >
                          {g.groupLabel}
                        </span>
                      </td>
                      <td className="py-2 px-2 text-center font-semibold tabular-nums">
                        {g.nMatched}
                      </td>
                      <td className="py-2 px-2 text-center tabular-nums">
                        {g.preMean.toFixed(1)}% ± {g.preSd.toFixed(1)}
                      </td>
                      <td className="py-2 px-2 text-center font-bold text-[#1b2a4a] tabular-nums">
                        {g.postMean.toFixed(1)}% ± {g.postSd.toFixed(1)}
                      </td>
                      <td className="py-2 px-2 text-center font-extrabold text-emerald-800 tabular-nums">
                        {g.deltaMean >= 0 ? '+' : ''}
                        {g.deltaMean.toFixed(1)}%
                      </td>
                      <td className="py-2 px-2 text-center tabular-nums">
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded-[5px] border text-[10.5px] font-extrabold ${hk.cls}`}
                        >
                          {g.hakeGain.toFixed(2)} · {hk.text}
                        </span>
                      </td>
                      <td className="py-2 px-2 text-center tabular-nums">
                        t = {g.pairedT.toFixed(2)} (p {formatP(g.pairedP)})
                      </td>
                      <td className="py-2 px-3 text-right font-extrabold text-[#234978] tabular-nums">
                        {g.cohensDz.toFixed(2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Concise APA Intervention Takeaway */}
        <div className="rounded-lg bg-[#f7f5f0] border border-[#dfd8cb] px-3.5 py-2.5 text-xs leading-relaxed text-[#334155]">
          <strong className="text-[#1b2a4a]">Συμπέρασμα Παρέμβασης (APA):</strong>{' '}
          {study.narrativeSummary}
        </div>
      </div>
    </div>
  );
};
