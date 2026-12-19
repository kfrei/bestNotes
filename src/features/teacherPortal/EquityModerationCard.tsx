import React from 'react';
import { Download, FileCode2, Scale } from 'lucide-react';
import {
  buildEquitySpssFiles,
  type EquityAndSubgroupReport,
} from './equityAndSubgroupEngine';

export interface EquityModerationCardProps {
  report: EquityAndSubgroupReport;
}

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

export const EquityModerationCard: React.FC<EquityModerationCardProps> = ({ report }) => {
  const handleExportCsv = () => {
    const { csvContent, baseName } = buildEquitySpssFiles(report);
    downloadTextFile(`${baseName}.csv`, csvContent, 'text/csv;charset=utf-8;');
  };
  const handleExportSps = () => {
    const { spsContent, baseName } = buildEquitySpssFiles(report);
    downloadTextFile(`${baseName}.sps`, spsContent, 'text/plain;charset=utf-8;');
  };

  return (
    <div className="rounded-xl bg-white border border-[#d4c4eb] shadow-xs overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 bg-[#f5f1fa] border-b border-[#d4c4eb] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[#5b21b6] text-white flex items-center justify-center shrink-0">
            <Scale className="w-4.5 h-4.5" />
          </div>
          <div>
            <h4 className="text-xs sm:text-sm font-extrabold text-[#1b2a4a]">
              Ανάλυση Υποομάδων &amp; Ισότητας (Equity / Moderation · SPSS)
            </h4>
            <p className="text-[11px] text-[#4a6278]">
              Σύγκριση ανά Φύλο, Κοινωνικο-Γεωγραφικό Προφίλ Σχολείου/Τμήματος &amp; Γλώσσα — έλεγχος μείωσης χάσματος από τον Αλβέρτο AI
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#5b21b6] hover:bg-[#4c1d95] text-white text-[11px] font-bold transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Equity SPSS (.csv)</span>
          </button>
          <button
            type="button"
            onClick={handleExportSps}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#faf8f4] border border-[#d4c4eb] text-[#5b21b6] text-[11px] font-bold transition cursor-pointer"
          >
            <FileCode2 className="w-3.5 h-3.5" />
            <span>2-Way Moderation (.sps)</span>
          </button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {/* Equity Gap Closure Highlight Strip */}
        {report.gapClosure && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="rounded-lg bg-[#faf8f4] border border-[#e6e0d5] p-2.5">
              <div className="text-[10px] font-bold text-[#5c768d]">ΑΡΧΙΚΟ ΧΑΣΜΑ (PRE-TEST)</div>
              <div className="text-base font-black text-[#1b2a4a] mt-0.5 tabular-nums">
                {report.gapClosure.preGap.toFixed(1)} μον.
              </div>
              <div className="text-[10px] text-[#5c768d] truncate" title={`${report.gapClosure.highestLabel} vs ${report.gapClosure.lowestLabel}`}>
                Υψηλότερο vs Χαμηλότερο προφίλ
              </div>
            </div>

            <div className="rounded-lg bg-emerald-50/70 border border-emerald-200 p-2.5">
              <div className="text-[10px] font-bold text-emerald-800">ΜΕΙΩΣΗ ΧΑΣΜΑΤΟΣ (POST-TEST)</div>
              <div className="text-base font-black text-emerald-900 mt-0.5 tabular-nums">
                {report.gapClosure.postGap.toFixed(1)} μον.{' '}
                <span className="text-xs font-extrabold">
                  ({report.gapClosure.gapReduction >= 0 ? '−' : '+'}
                  {Math.abs(report.gapClosure.gapReduction).toFixed(1)})
                </span>
              </div>
              <div className="text-[10px] text-emerald-700">
                Σύγκλιση επίδοσης μετά την παρέμβαση
              </div>
            </div>

            <div className="rounded-lg bg-[#f5f1fa] border border-[#d4c4eb] p-2.5">
              <div className="text-[10px] font-bold text-[#5b21b6]">ΩΦΕΛΟΣ ΑΛΒΕΡΤΟΥ AI (ΕΥΑΛΩΤΗ ΟΜΑΔΑ)</div>
              <div className="text-base font-black text-[#5b21b6] mt-0.5 tabular-nums">
                {report.gapClosure.aiExtraLiftForLowest !== null
                  ? `${report.gapClosure.aiExtraLiftForLowest >= 0 ? '+' : ''}${report.gapClosure.aiExtraLiftForLowest.toFixed(1)}%`
                  : '—'}
              </div>
              <div className="text-[10px] text-[#5b21b6]/80">
                Επιπλέον κέρδος AI έναντι Ελέγχου στο {report.gapClosure.lowestLabel.split('·')[0].trim()}
              </div>
            </div>
          </div>
        )}

        {/* School / Class Socio-Geographic Profile Table */}
        {report.schoolProfileRows.length > 0 && (
          <div className="rounded-lg border border-[#e6e0d5] overflow-hidden">
            <div className="px-3 py-2 bg-[#f7f5f0] border-b border-[#e6e0d5] flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11.5px] font-extrabold text-[#1b2a4a]">
                Ανά Κοινωνικο-Γεωγραφικό Προφίλ Σχολείου / Τμήματος
              </span>
              {report.schoolGainAnova && (
                <span className="text-[10.5px] font-bold text-[#5b21b6] tabular-nums">
                  Gain ANOVA: F({report.schoolGainAnova.dfBetween}, {report.schoolGainAnova.dfWithin}) ={' '}
                  {report.schoolGainAnova.f.toFixed(2)}, p {formatP(report.schoolGainAnova.pApprox)}, η² ={' '}
                  {report.schoolGainAnova.etaSquared.toFixed(3)}
                </span>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-[#faf8f4] border-b border-[#e6e0d5] text-[10.5px] text-[#5c768d]">
                    <th className="py-2 px-3 font-bold">Προφίλ Σχολείου / Τμήματος</th>
                    <th className="py-2 px-2 font-bold text-center">n</th>
                    <th className="py-2 px-2 font-bold text-center">Pre-test</th>
                    <th className="py-2 px-2 font-bold text-center">Post-test</th>
                    <th className="py-2 px-2 font-bold text-center">Κέρδος (Δ)</th>
                    <th className="py-2 px-2 font-bold text-center">Hake ⟨g⟩</th>
                    <th className="py-2 px-2 font-bold text-center">Δ Έλεγχος</th>
                    <th className="py-2 px-3 font-bold text-right">Δ Αλβέρτος AI</th>
                  </tr>
                </thead>
                <tbody>
                  {report.schoolProfileRows.map((row) => (
                    <tr
                      key={row.key}
                      className="border-b border-[#f0ece3] last:border-0 hover:bg-[#faf8f4]"
                    >
                      <td className="py-2 px-3 font-bold text-[#1b2a4a]">{row.label}</td>
                      <td className="py-2 px-2 text-center tabular-nums">{row.n}</td>
                      <td className="py-2 px-2 text-center tabular-nums">
                        {row.preMean.toFixed(1)}%
                      </td>
                      <td className="py-2 px-2 text-center font-bold text-[#1b2a4a] tabular-nums">
                        {row.postMean.toFixed(1)}%
                      </td>
                      <td className="py-2 px-2 text-center font-extrabold text-emerald-800 tabular-nums">
                        {row.deltaMean >= 0 ? '+' : ''}
                        {row.deltaMean.toFixed(1)}%
                      </td>
                      <td className="py-2 px-2 text-center font-bold text-[#234978] tabular-nums">
                        {row.hakeGain.toFixed(2)}
                      </td>
                      <td className="py-2 px-2 text-center text-[#64748b] tabular-nums">
                        {row.controlDelta !== null
                          ? `${row.controlDelta >= 0 ? '+' : ''}${row.controlDelta.toFixed(1)}%`
                          : '—'}
                      </td>
                      <td className="py-2 px-3 text-right font-extrabold text-[#5b21b6] tabular-nums">
                        {row.aiDelta !== null
                          ? `${row.aiDelta >= 0 ? '+' : ''}${row.aiDelta.toFixed(1)}%`
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Gender + Home Language Side-by-Side Tables */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {report.genderRows.length > 0 && (
            <div className="rounded-lg border border-[#e6e0d5] overflow-hidden">
              <div className="px-3 py-2 bg-[#f7f5f0] border-b border-[#e6e0d5] flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-[11px] font-extrabold text-[#1b2a4a]">
                  Ισότητα Φύλων (Αγόρια vs Κορίτσια)
                </span>
                {report.genderPostTTest && (
                  <span className="text-[10px] font-bold text-[#4a6278] tabular-nums">
                    t = {report.genderPostTTest.t.toFixed(2)}, p {formatP(report.genderPostTTest.pApprox)}, d ={' '}
                    {report.genderPostTTest.cohensD.toFixed(2)}
                  </span>
                )}
              </div>
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-[#faf8f4] border-b border-[#e6e0d5] text-[10px] text-[#5c768d]">
                    <th className="py-1.5 px-2.5 font-bold">Φύλο</th>
                    <th className="py-1.5 px-2 font-bold text-center">n</th>
                    <th className="py-1.5 px-2 font-bold text-center">Pre</th>
                    <th className="py-1.5 px-2 font-bold text-center">Post</th>
                    <th className="py-1.5 px-2 font-bold text-center">Δ</th>
                    <th className="py-1.5 px-2.5 font-bold text-right">⟨g⟩</th>
                  </tr>
                </thead>
                <tbody>
                  {report.genderRows.map((row) => (
                    <tr key={row.key} className="border-b border-[#f0ece3] last:border-0">
                      <td className="py-1.5 px-2.5 font-bold text-[#1b2a4a]">{row.label}</td>
                      <td className="py-1.5 px-2 text-center tabular-nums">{row.n}</td>
                      <td className="py-1.5 px-2 text-center tabular-nums">{row.preMean.toFixed(1)}%</td>
                      <td className="py-1.5 px-2 text-center font-bold tabular-nums">{row.postMean.toFixed(1)}%</td>
                      <td className="py-1.5 px-2 text-center font-extrabold text-emerald-800 tabular-nums">
                        {row.deltaMean >= 0 ? '+' : ''}
                        {row.deltaMean.toFixed(1)}%
                      </td>
                      <td className="py-1.5 px-2.5 text-right font-bold text-[#234978] tabular-nums">
                        {row.hakeGain.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {report.homeLangRows.length > 0 && (
            <div className="rounded-lg border border-[#e6e0d5] overflow-hidden">
              <div className="px-3 py-2 bg-[#f7f5f0] border-b border-[#e6e0d5] flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-[11px] font-extrabold text-[#1b2a4a]">
                  Γλωσσικό Υπόβαθρο στο Σπίτι
                </span>
                {report.homeLangGainTTest && (
                  <span className="text-[10px] font-bold text-[#4a6278] tabular-nums">
                    Gain t = {report.homeLangGainTTest.t.toFixed(2)}, p{' '}
                    {formatP(report.homeLangGainTTest.pApprox)}
                  </span>
                )}
              </div>
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-[#faf8f4] border-b border-[#e6e0d5] text-[10px] text-[#5c768d]">
                    <th className="py-1.5 px-2.5 font-bold">Γλώσσα</th>
                    <th className="py-1.5 px-2 font-bold text-center">n</th>
                    <th className="py-1.5 px-2 font-bold text-center">Pre</th>
                    <th className="py-1.5 px-2 font-bold text-center">Post</th>
                    <th className="py-1.5 px-2 font-bold text-center">Δ</th>
                    <th className="py-1.5 px-2.5 font-bold text-right">⟨g⟩</th>
                  </tr>
                </thead>
                <tbody>
                  {report.homeLangRows.map((row) => (
                    <tr key={row.key} className="border-b border-[#f0ece3] last:border-0">
                      <td className="py-1.5 px-2.5 font-bold text-[#1b2a4a]">{row.label}</td>
                      <td className="py-1.5 px-2 text-center tabular-nums">{row.n}</td>
                      <td className="py-1.5 px-2 text-center tabular-nums">{row.preMean.toFixed(1)}%</td>
                      <td className="py-1.5 px-2 text-center font-bold tabular-nums">{row.postMean.toFixed(1)}%</td>
                      <td className="py-1.5 px-2 text-center font-extrabold text-emerald-800 tabular-nums">
                        {row.deltaMean >= 0 ? '+' : ''}
                        {row.deltaMean.toFixed(1)}%
                      </td>
                      <td className="py-1.5 px-2.5 text-right font-bold text-[#234978] tabular-nums">
                        {row.hakeGain.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* APA Equity Takeaway */}
        <div className="rounded-lg bg-[#f5f1fa]/70 border border-[#d4c4eb] px-3.5 py-2.5 text-xs leading-relaxed text-[#334155]">
          <strong className="text-[#5b21b6]">Αποτίμηση Ισότητας (Equity / Moderation):</strong>{' '}
          {report.equityNarrative}
        </div>
      </div>
    </div>
  );
};
