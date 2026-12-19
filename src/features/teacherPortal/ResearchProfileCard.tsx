import React from 'react';
import { Building2, ShieldCheck, Users } from 'lucide-react';
import {
  SCHOOL_PROFILE_LABELS,
  type ClassEquityProfile,
  type ClassInterventionArm,
  type SchoolSocioProfile,
  type TeacherResearchProfile,
} from './types';

export interface ResearchProfileCardProps {
  classes: string[];
  value: TeacherResearchProfile;
  onChange: (next: TeacherResearchProfile) => void;
}

const SCHOOL_PROFILE_OPTIONS: Array<{ value: SchoolSocioProfile | ''; label: string }> = [
  { value: '', label: '— Χωρίς ορισμό (προαιρετικό) —' },
  { value: 'urban_high', label: SCHOOL_PROFILE_LABELS.urban_high },
  { value: 'suburban_middle', label: SCHOOL_PROFILE_LABELS.suburban_middle },
  { value: 'island_remote', label: SCHOOL_PROFILE_LABELS.island_remote },
  { value: 'rural', label: SCHOOL_PROFILE_LABELS.rural },
  { value: 'zep_roma', label: SCHOOL_PROFILE_LABELS.zep_roma },
];

const GRADE_OPTIONS: Array<{
  value: NonNullable<ClassEquityProfile['gradeLevel']>;
  label: string;
}> = [
  { value: 'A_GYM', label: "Α' Γυμνασίου (12–13)" },
  { value: 'B_GYM', label: "Β' Γυμνασίου (13–14)" },
  { value: 'G_GYM', label: "Γ' Γυμνασίου (14–15)" },
  { value: 'LYKEIO', label: 'Λύκειο (15–18)' },
  { value: 'OTHER', label: 'Άλλο / Δημοτικό' },
];

const ARM_OPTIONS: Array<{ value: ClassInterventionArm; label: string }> = [
  { value: 'mixed', label: 'Μικτή / Κανονική' },
  { value: 'control', label: 'Έλεγχος (Χωρίς)' },
  { value: 'hint', label: 'Πειραματική (Hint)' },
  { value: 'agent', label: 'Πειραματική (Αλβέρτος AI)' },
];

export const ResearchProfileCard: React.FC<ResearchProfileCardProps> = ({
  classes,
  value,
  onChange,
}) => {
  const updateClassProfile = (cls: string, patch: Partial<ClassEquityProfile>) => {
    const prev = value.classProfiles[cls] || {};
    onChange({
      ...value,
      classProfiles: {
        ...value.classProfiles,
        [cls]: { ...prev, ...patch },
      },
    });
  };

  return (
    <div className="rounded-xl bg-[#eef4fa]/60 border border-[#bfd1e6] p-4 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#1b2a4a] text-white flex items-center justify-center shrink-0">
            <Building2 className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-extrabold text-[#1b2a4a]">
              Κάρτα Ερευνητικού Προφίλ Σχολείου &amp; Τμημάτων (Ισότητα / Equity)
            </h3>
            <p className="text-[11px] text-[#4a6278]">
              Ορίζεται μία φορά εδώ — κληρονομείται αυτόματα σε όλα τα φύλλα εργασίας και τη Στατιστική Μελέτη (SPSS).
            </p>
          </div>
        </div>
        <span className="px-2 py-0.5 rounded-[5px] bg-white border border-[#bfd1e6] text-[10px] font-bold text-[#234978] shrink-0">
          GDPR-Safe
        </span>
      </div>

      {/* School-Level Socioeconomic / Geographic Context */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="block text-[11.5px] font-extrabold text-[#1b2a4a]">
            Προφίλ Σχολείου (Γεωγραφικό / Κοινωνικο-οικονομικό Πλαίσιο)
          </label>
          <select
            value={value.schoolProfile}
            onChange={(e) =>
              onChange({
                ...value,
                schoolProfile: e.target.value as SchoolSocioProfile | '',
              })
            }
            className="w-full px-3 py-2 rounded-lg bg-white border border-[#c8d6e5] text-xs font-semibold text-[#1b2a4a] focus:outline-none focus:border-[#234978]"
          >
            {SCHOOL_PROFILE_OPTIONS.map((opt) => (
              <option key={opt.value || 'none'} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Anonymous 1-time Student Demographic Toggles */}
        <div className="rounded-lg bg-white/90 border border-[#d6e0ec] p-2.5 space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-[#1b2a4a]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#234978]" />
            <span>Ανώνυμη Ερώτηση Μαθητή (μόνο την 1η φορά)</span>
          </div>
          <label className="flex items-center gap-2 text-[11px] text-[#334155] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={value.askStudentGenderOnce}
              onChange={(e) => onChange({ ...value, askStudentGenderOnce: e.target.checked })}
              className="rounded border-[#94a3b8] text-[#1b2a4a]"
            />
            <span>Φύλο (Αγόρι / Κορίτσι / Δεν δηλώνω)</span>
          </label>
          <label className="flex items-center gap-2 text-[11px] text-[#334155] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={value.askStudentHomeLangOnce}
              onChange={(e) => onChange({ ...value, askStudentHomeLangOnce: e.target.checked })}
              className="rounded border-[#94a3b8] text-[#1b2a4a]"
            />
            <span>Γλώσσα στο σπίτι (Ελληνικά / Διγλωσσία ή άλλη γλώσσα)</span>
          </label>
        </div>
      </div>

      {/* Per-Class Equity & Intervention Metadata */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11.5px] font-extrabold text-[#1b2a4a]">
            <Users className="w-3.5 h-3.5 text-[#234978]" />
            <span>Πληροφορίες Ισότητας &amp; Ομάδας ανά Τμήμα</span>
          </span>
          <span className="text-[10.5px] text-[#5c768d]">
            Κάθε τμήμα κληρονομεί το προφίλ σχολείου (ή μπορεί να έχει ειδικό override)
          </span>
        </div>

        {classes.length === 0 ? (
          <div className="rounded-lg bg-white/80 border border-dashed border-[#c8d6e5] px-3 py-2.5 text-[11px] text-[#5c768d]">
            Πρόσθεσε τμήματα στο πεδίο «Τμήματα» παραπάνω (π.χ. Α1, Β2, Γ1) για να ορίσεις εδώ το προφίλ ισότητας κάθε τμήματος.
          </div>
        ) : (
          <div className="space-y-2">
            {classes.map((cls) => {
              const cp = value.classProfiles[cls] || {};
              return (
                <div
                  key={cls}
                  className="rounded-lg bg-white border border-[#d6e0ec] p-2.5 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                >
                  <div className="sm:col-span-2 flex items-center gap-1.5">
                    <span className="px-2 py-1 rounded-[5px] bg-[#1b2a4a] text-white text-xs font-black">
                      {cls}
                    </span>
                  </div>

                  <div className="sm:col-span-3">
                    <select
                      aria-label={`Τάξη τμήματος ${cls}`}
                      value={cp.gradeLevel || 'B_GYM'}
                      onChange={(e) =>
                        updateClassProfile(cls, {
                          gradeLevel: e.target.value as ClassEquityProfile['gradeLevel'],
                        })
                      }
                      className="w-full px-2 py-1.5 rounded-md bg-[#faf8f4] border border-[#dfd8cb] text-[11px] font-semibold text-[#1b2a4a]"
                    >
                      {GRADE_OPTIONS.map((g) => (
                        <option key={g.value} value={g.value}>
                          {g.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-4">
                    <select
                      aria-label={`Προφίλ τμήματος ${cls}`}
                      value={cp.schoolProfileOverride || ''}
                      onChange={(e) =>
                        updateClassProfile(cls, {
                          schoolProfileOverride: e.target.value as SchoolSocioProfile | '',
                        })
                      }
                      className="w-full px-2 py-1.5 rounded-md bg-[#faf8f4] border border-[#dfd8cb] text-[11px] font-semibold text-[#1b2a4a]"
                    >
                      <option value="">
                        Ίδιο με Σχολείο
                        {value.schoolProfile
                          ? ` (${SCHOOL_PROFILE_LABELS[value.schoolProfile].split('·')[0].trim()})`
                          : ''}
                      </option>
                      {SCHOOL_PROFILE_OPTIONS.filter((o) => o.value !== '').map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-3">
                    <select
                      aria-label={`Ομάδα παρέμβασης ${cls}`}
                      value={cp.interventionArm || 'mixed'}
                      onChange={(e) =>
                        updateClassProfile(cls, {
                          interventionArm: e.target.value as ClassInterventionArm,
                        })
                      }
                      className="w-full px-2 py-1.5 rounded-md bg-[#faf8f4] border border-[#dfd8cb] text-[11px] font-semibold text-[#1b2a4a]"
                    >
                      {ARM_OPTIONS.map((arm) => (
                        <option key={arm.value} value={arm.value}>
                          {arm.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
