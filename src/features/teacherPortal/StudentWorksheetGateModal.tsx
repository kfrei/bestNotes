import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, CheckCircle2, Eye, GraduationCap, Loader2, User, Users, XCircle } from 'lucide-react';
import {
  checkStudentNicknameAvailability,
  claimStudentNickname,
  fetchTeacherProfile,
  resolveTeacherByNickname,
} from './teacherPortalService';
import {
  readSavedStudentPrefs,
  setActiveStudentIdentity,
} from './studentSessionStore';
import {
  normalizeClassSection,
  normalizeStudentCode,
  type ResolvedTeacherPublicInfo,
  type StudentDemographicMeta,
  type StudentGender,
  type StudentHomeLanguage,
} from './types';

export interface StudentWorksheetGateModalProps {
  /** Worksheet ID used to enforce unique student nicknames per live worksheet */
  worksheetId?: string;
  worksheetTitle: string;
  /** Optional ownerUid from published Live PDF so we auto-prefill the teacher's nickname */
  publishedOwnerUid?: string | null;
  /** Individual vs collaborative group worksheet */
  workMode?: 'individual' | 'group';
  onDone: () => void;
}

export const StudentWorksheetGateModal: React.FC<StudentWorksheetGateModalProps> = ({
  worksheetId = '',
  worksheetTitle,
  publishedOwnerUid,
  workMode = 'individual',
  onDone,
}) => {
  const isGroup = workMode === 'group';
  const saved = readSavedStudentPrefs();
  const [step, setStep] = useState<'choice' | 'student-form'>('choice');
  const [teacherNick, setTeacherNick] = useState(saved.teacherNickname || '');
  const [studentCode, setStudentCode] = useState(saved.studentCode || '');
  const [groupMembers, setGroupMembers] = useState('');
  const [classSection, setClassSection] = useState(saved.classSection || '');
  const [studentGender, setStudentGender] = useState<StudentGender>(saved.gender || 'unspecified');
  const [studentHomeLang, setStudentHomeLang] = useState<StudentHomeLanguage>(
    saved.homeLanguage || 'unspecified'
  );
  const [resolvedTeacher, setResolvedTeacher] = useState<ResolvedTeacherPublicInfo | null>(null);
  const [lookupStatus, setLookupStatus] = useState<'idle' | 'loading' | 'found' | 'not-found'>('idle');
  const [studentNickStatus, setStudentNickStatus] = useState<
    'idle' | 'checking' | 'available' | 'own-device' | 'taken'
  >('idle');
  const [studentNickReason, setStudentNickReason] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Auto-prefill teacher nickname when opening a teacher's published Live Worksheet link
  useEffect(() => {
    if (!publishedOwnerUid) return;
    let cancelled = false;
    void fetchTeacherProfile(publishedOwnerUid).then((prof) => {
      if (cancelled || !prof?.nickname) return;
      setTeacherNick((prev) => prev || prof.nickname);
      setResolvedTeacher({
        teacherUid: prof.uid,
        nickname: prof.nickname,
        nicknameLower: prof.nicknameLower,
        displayName: prof.displayName,
        school: prof.school,
        specialty: prof.specialty,
        classes: prof.classes,
        researchProfile: prof.researchProfile,
      });
      setLookupStatus('found');
    });
    return () => {
      cancelled = true;
    };
  }, [publishedOwnerUid]);

  // Live resolve teacher nickname as student types
  useEffect(() => {
    if (step !== 'student-form') return;
    const clean = teacherNick.trim();
    if (clean.length < 3) {
      setResolvedTeacher(null);
      setLookupStatus('idle');
      return;
    }
    setLookupStatus('loading');
    const t = window.setTimeout(async () => {
      const found = await resolveTeacherByNickname(clean);
      if (found) {
        setResolvedTeacher(found);
        setLookupStatus('found');
      } else {
        setResolvedTeacher(null);
        setLookupStatus('not-found');
      }
    }, 350);
    return () => window.clearTimeout(t);
  }, [teacherNick, step]);

  // Live uniqueness check for student nickname on this Live Worksheet
  useEffect(() => {
    if (step !== 'student-form') return;
    const teacherUid = resolvedTeacher?.teacherUid || '';
    const norm = normalizeStudentCode(studentCode);
    if (!teacherUid || !worksheetId || norm.length < 2) {
      setStudentNickStatus('idle');
      setStudentNickReason(null);
      return;
    }
    let cancelled = false;
    setStudentNickStatus('checking');
    setStudentNickReason(null);
    const t = window.setTimeout(async () => {
      const res = await checkStudentNicknameAvailability(teacherUid, worksheetId, studentCode);
      if (cancelled) return;
      if (res.available) {
        setStudentNickStatus(res.isOwnDevice ? 'own-device' : 'available');
        setStudentNickReason(null);
      } else {
        setStudentNickStatus('taken');
        setStudentNickReason(
          res.reason || 'Αυτό το nickname χρησιμοποιείται ήδη σε αυτό το φύλλο εργασίας.'
        );
      }
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [resolvedTeacher?.teacherUid, step, studentCode, worksheetId]);

  const handleEnterAsGuest = () => {
    setActiveStudentIdentity({
      mode: 'guest',
      teacherUid: '',
      teacherNickname: '',
      teacherName: '',
      studentCode: '',
      studentCodeNorm: '',
      classSection: '',
      classSectionNorm: '',
    });
    onDone();
  };

  const handleSubmitStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    let teacher = resolvedTeacher;
    if (!teacher) {
      setLookupStatus('loading');
      teacher = await resolveTeacherByNickname(teacherNick);
    }
    if (!teacher) {
      setLookupStatus('not-found');
      setErrorMsg('Δεν βρέθηκε καθηγητής με αυτό το nickname. Έλεγξε τον κωδικό καθηγητή.');
      return;
    }
    const rawStudent = studentCode.trim();
    const cleanMembers = isGroup ? groupMembers.trim() : '';
    const cleanStudent = cleanMembers ? `${rawStudent} (${cleanMembers})` : rawStudent;
    const studentNorm = normalizeStudentCode(rawStudent);
    if (studentNorm.length < 2) {
      setErrorMsg(
        isGroup
          ? 'Γράψε το όνομα της ομάδας (τουλάχιστον 2 χαρακτήρες).'
          : 'Γράψε το δικό σου nickname / κωδικό μαθητή (τουλάχιστον 2 χαρακτήρες).'
      );
      return;
    }

    // Enforce unique student nickname per Live Worksheet before entering
    if (worksheetId) {
      setStudentNickStatus('checking');
      const claim = await claimStudentNickname(teacher.teacherUid, worksheetId, rawStudent);
      if (!claim.ok) {
        setStudentNickStatus('taken');
        const msg =
          claim.reason ||
          `Το nickname «${rawStudent}» χρησιμοποιείται ήδη σε αυτό το φύλλο εργασίας. Διάλεξε ένα διαφορετικό.`;
        setStudentNickReason(msg);
        setErrorMsg(msg);
        return;
      }
      setStudentNickStatus('available');
    }
    const normClass = normalizeClassSection(classSection);
    const rp = teacher.researchProfile;
    const clsProf = normClass && rp?.classProfiles ? rp.classProfiles[normClass] : undefined;
    const inheritedSchoolProfile =
      (clsProf?.schoolProfileOverride || rp?.schoolProfile || '') || undefined;
    const studentProfile: StudentDemographicMeta | undefined =
      inheritedSchoolProfile ||
      clsProf?.gradeLevel ||
      studentGender !== 'unspecified' ||
      studentHomeLang !== 'unspecified'
        ? {
            ...(studentGender !== 'unspecified' ? { gender: studentGender } : {}),
            ...(studentHomeLang !== 'unspecified' ? { homeLanguage: studentHomeLang } : {}),
            ...(inheritedSchoolProfile ? { schoolProfile: inheritedSchoolProfile } : {}),
            ...(clsProf?.gradeLevel ? { gradeLevel: clsProf.gradeLevel } : {}),
          }
        : undefined;

    setActiveStudentIdentity({
      mode: 'student',
      teacherUid: teacher.teacherUid,
      teacherNickname: teacher.nickname,
      teacherName: teacher.displayName,
      studentCode: cleanStudent,
      studentCodeNorm: studentNorm,
      classSection: normClass || classSection.trim(),
      classSectionNorm: normClass,
      ...(studentProfile ? { studentProfile } : {}),
    });
    onDone();
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100025] flex items-center justify-center p-4 bg-[#1b2a4a]/40 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Είσοδος στο Φύλλο Εργασίας"
    >
      <div className="w-full max-w-md ipados-liquid-glass bg-[#fdfbf7]/95 backdrop-blur-2xl border border-white/90 rounded-2xl shadow-[0_24px_60px_-14px_rgba(27,42,74,0.34),inset_0_1px_0_rgba(255,255,255,0.96)] p-5 sm:p-6 space-y-5 text-[#1b2a4a]">
        {/* Header */}
        <div className="space-y-1">
          <span className="inline-block px-2 py-0.5 rounded-[5px] bg-[#eef3f8] border border-[#c8d6e5] text-[10px] font-black uppercase tracking-wider text-[#234978]">
            ΖΩΝΤΑΝΟ ΦΥΛΛΟ ΕΡΓΑΣΙΑΣ
          </span>
          <h2 className="text-base sm:text-lg font-black text-[#1b2a4a] leading-snug">
            {worksheetTitle || 'Φύλλο Εργασίας'}
          </h2>
          <p className="text-xs text-[#5a7691]">
            {step === 'choice'
              ? 'Επίλεξε πώς θέλεις να συνεχίσεις:'
              : 'Συμπλήρωσε τον κωδικό του καθηγητή σου και το δικό σου nickname (το τμήμα είναι προαιρετικό).'}
          </p>
        </div>

        {step === 'choice' ? (
          <div className="grid grid-cols-1 gap-2.5">
            <button
              type="button"
              onClick={() => setStep('student-form')}
              className="w-full flex items-center justify-between gap-3 p-4 rounded-xl bg-[#1b2a4a] hover:bg-[#234978] text-white text-left shadow-xs transition cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-black">Είμαι Μαθητής</div>
                  <div className="text-[11px] text-sky-200/90 font-medium">
                    Αποθήκευση απαντήσεων στον καθηγητή μου
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>

            <button
              type="button"
              onClick={handleEnterAsGuest}
              className="w-full flex items-center justify-between gap-3 p-4 rounded-xl bg-[#f3efe6] hover:bg-[#e8e2d5] border border-[#dfd8cb] text-[#1b2a4a] text-left transition cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-white border border-[#dfd8cb] flex items-center justify-center shrink-0 text-[#4a6278]">
                  <Eye className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-extrabold">Συνέχεια ως Επισκέπτης</div>
                  <div className="text-[11px] text-[#5a7691] font-medium">
                    Άμεση δοκιμή χωρίς αποθήκευση δεδομένων
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#5a7691] shrink-0" />
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmitStudent} className="space-y-3.5">
            {/* Teacher Nickname */}
            <div className="space-y-1">
              <label className="block text-[11.5px] font-extrabold text-[#1b2a4a]">
                Nickname Καθηγητή *
              </label>
              <input
                type="text"
                required
                value={teacherNick}
                onChange={(e) => setTeacherNick(e.target.value)}
                placeholder="π.χ. freiderikosK"
                className="w-full px-3 py-2 rounded-lg bg-white border border-[#d6cfc2] text-xs font-bold text-[#1b2a4a] focus:outline-none focus:border-[#234978]"
              />
              {lookupStatus === 'loading' && (
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#5a7691]">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>Αναζήτηση καθηγητή...</span>
                </div>
              )}
              {lookupStatus === 'found' && resolvedTeacher && (
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#166534]">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {resolvedTeacher.displayName}
                    {resolvedTeacher.school ? ` · ${resolvedTeacher.school}` : ''}
                  </span>
                </div>
              )}
              {lookupStatus === 'not-found' && (
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#881337]">
                  <XCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>Δεν βρέθηκε καθηγητής με αυτό το nickname.</span>
                </div>
              )}
            </div>

            {/* Class Section (Optional) */}
            <div className="space-y-1">
              <label className="block text-[11.5px] font-extrabold text-[#1b2a4a]">
                Τμήμα (προαιρετικό — π.χ. Α1, Β2, Γ1)
              </label>
              <input
                type="text"
                value={classSection}
                onChange={(e) => setClassSection(e.target.value)}
                placeholder="π.χ. Α1 (προαιρετικό)"
                className="w-full px-3 py-2 rounded-lg bg-white border border-[#d6cfc2] text-xs font-bold text-[#1b2a4a] focus:outline-none focus:border-[#234978]"
              />
              {resolvedTeacher && resolvedTeacher.classes.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {resolvedTeacher.classes.map((cls) => {
                    const active = normalizeClassSection(classSection) === cls;
                    return (
                      <button
                        key={cls}
                        type="button"
                        onClick={() => setClassSection(cls)}
                        className={`px-2 py-0.5 rounded-[5px] text-[10.5px] font-bold border transition cursor-pointer ${
                          active
                            ? 'bg-[#1b2a4a] text-white border-[#1b2a4a]'
                            : 'bg-[#eef3f8] text-[#1b2a4a] border-[#c8d6e5] hover:bg-[#dce7f2]'
                        }`}
                      >
                        {cls}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Student Nickname / Code (or Group Name + Members) */}
            <div className="space-y-1">
              <label className="block text-[11.5px] font-extrabold text-[#1b2a4a]">
                {isGroup ? 'Όνομα Ομάδας *' : 'Δικό σου Nickname / Κωδικός Μαθητή *'}
              </label>
              <div className="relative">
                {isGroup ? (
                  <Users className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                ) : (
                  <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                )}
                <input
                  type="text"
                  required
                  value={studentCode}
                  onChange={(e) => setStudentCode(e.target.value)}
                  placeholder={isGroup ? 'π.χ. Ομάδα Α ή Οι Φυσικοί' : 'π.χ. nikos14 ή Μαρία Κ.'}
                  className="w-full pl-8 pr-3 py-2 rounded-lg bg-white border border-[#d6cfc2] text-xs font-bold text-[#1b2a4a] focus:outline-none focus:border-[#234978]"
                />
              </div>
              {studentNickStatus === 'checking' && (
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#5a7691]">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>Έλεγχος μοναδικότητας nickname...</span>
                </div>
              )}
              {studentNickStatus === 'available' && (
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#166534]">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {isGroup ? 'Διαθέσιμο όνομα ομάδας!' : 'Διαθέσιμο nickname!'}
                  </span>
                </div>
              )}
              {studentNickStatus === 'own-device' && (
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#166534]">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Συνέχεια με το δικό σου nickname από αυτή τη συσκευή.</span>
                </div>
              )}
              {studentNickStatus === 'taken' && (
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#881337]">
                  <XCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {studentNickReason ||
                      'Χρησιμοποιείται ήδη σε αυτό το φύλλο εργασίας — διάλεξε άλλο.'}
                  </span>
                </div>
              )}
            </div>

            {isGroup && (
              <div className="space-y-1">
                <label className="block text-[11.5px] font-extrabold text-[#1b2a4a]">
                  Μέλη Ομάδας (προαιρετικό)
                </label>
                <input
                  type="text"
                  value={groupMembers}
                  onChange={(e) => setGroupMembers(e.target.value)}
                  placeholder="π.χ. Μαρία Κ., Νίκος Π., Ελένη Δ."
                  className="w-full px-3 py-2 rounded-lg bg-white border border-[#d6cfc2] text-xs font-bold text-[#1b2a4a] focus:outline-none focus:border-[#234978]"
                />
              </div>
            )}

            {/* Optional 1-time Anonymous Student Demographic Fields (only when enabled in Teacher Research Profile) */}
            {(resolvedTeacher?.researchProfile?.askStudentGenderOnce ||
              resolvedTeacher?.researchProfile?.askStudentHomeLangOnce) && (
              <div className="rounded-lg bg-[#eef4fa]/70 border border-[#c8d6e5] p-2.5 space-y-2">
                <div className="text-[10.5px] font-bold text-[#234978]">
                  Ανώνυμα στοιχεία έρευνας (συμπληρώνονται μόνο την 1η φορά)
                </div>
                {resolvedTeacher?.researchProfile?.askStudentGenderOnce && (
                  <div className="space-y-1">
                    <div className="text-[11px] font-bold text-[#1b2a4a]">Φύλο (προαιρετικό)</div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { v: 'boy', l: 'Αγόρι' },
                          { v: 'girl', l: 'Κορίτσι' },
                          { v: 'unspecified', l: 'Δεν δηλώνω' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.v}
                          type="button"
                          onClick={() => setStudentGender(opt.v)}
                          className={`py-1.5 px-2 rounded-md text-[11px] font-bold border transition cursor-pointer ${
                            studentGender === opt.v
                              ? 'bg-[#1b2a4a] text-white border-[#1b2a4a]'
                              : 'bg-white text-[#4a6278] border-[#c8d6e5] hover:border-[#234978]'
                          }`}
                        >
                          {opt.l}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {resolvedTeacher?.researchProfile?.askStudentHomeLangOnce && (
                  <div className="space-y-1">
                    <div className="text-[11px] font-bold text-[#1b2a4a]">
                      Κύρια γλώσσα στο σπίτι (προαιρετικό)
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { v: 'greek', l: 'Ελληνικά' },
                          { v: 'bilingual_other', l: 'Διγλωσσία / Άλλη' },
                          { v: 'unspecified', l: 'Δεν δηλώνω' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.v}
                          type="button"
                          onClick={() => setStudentHomeLang(opt.v)}
                          className={`py-1.5 px-1.5 rounded-md text-[10.5px] font-bold border transition cursor-pointer ${
                            studentHomeLang === opt.v
                              ? 'bg-[#1b2a4a] text-white border-[#1b2a4a]'
                              : 'bg-white text-[#4a6278] border-[#c8d6e5] hover:border-[#234978]'
                          }`}
                        >
                          {opt.l}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {errorMsg && (
              <div className="p-2.5 rounded-lg bg-[#fdf2f2] border border-[#f5c2c2] text-[11px] font-bold text-[#881337]">
                {errorMsg}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => setStep('choice')}
                className="px-3 py-2 rounded-lg bg-[#f3efe6] hover:bg-[#e8e2d5] border border-[#dfd8cb] text-xs font-bold text-[#1b2a4a] cursor-pointer"
              >
                Πίσω
              </button>
              <button
                type="submit"
                disabled={lookupStatus === 'loading'}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1b2a4a] hover:bg-[#234978] disabled:opacity-50 text-white text-xs font-bold shadow-xs transition cursor-pointer"
              >
                <span>Είσοδος στο Φύλλο</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
};

export default StudentWorksheetGateModal;
