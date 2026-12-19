import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import type { Notebook } from '../../types/note';
import { isNotebookPublishedAsLivePdf } from '../livePdf/livePdfCloudService';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  FileSpreadsheet,
  FlaskConical,
  GraduationCap,
  LayoutDashboard,
  Loader2,
  Lock,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import {
  checkTeacherNicknameAvailability,
  deleteTeacherSubmission,
  fetchTeacherProfile,
  fetchTeacherSubmissions,
  saveTeacherProfileWithUniqueNickname,
} from './teacherPortalService';
import {
  clearDemoSandboxSubmissions,
  generateDemo100StudentsSandbox,
  listDemoSandboxSubmissions,
} from './demoSandboxService';
import { StatisticalStudyPanel } from './StatisticalStudyPanel';
import { ResearchProfileCard } from './ResearchProfileCard';
import type { TeacherResearchProfile } from './types';

const DEFAULT_RESEARCH_PROFILE: TeacherResearchProfile = {
  schoolProfile: '',
  askStudentGenderOnce: true,
  askStudentHomeLangOnce: false,
  classProfiles: {},
};
import {
  normalizeClassSection,
  normalizeTeacherNickname,
  type TeacherProfile,
  type WorksheetSubmission,
} from './types';

export type TeacherPortalTab = 'overview' | 'worksheets' | 'students' | 'stats' | 'profile';

export interface TeacherPortalViewProps {
  currentUser: User | null;
  isAdminViewerMode?: boolean;
  adminOwnerUid?: string;
  teacherWorksheets?: Notebook[];
  onOpenWorksheetNotebook?: (nb: Notebook) => void;
  onBackToLibrary: () => void;
  showToast?: (msg: string) => void;
}

export const TeacherPortalView: React.FC<TeacherPortalViewProps> = ({
  currentUser,
  isAdminViewerMode = false,
  adminOwnerUid,
  teacherWorksheets = [],
  onOpenWorksheetNotebook,
  onBackToLibrary,
  showToast,
}) => {
  const [activeTab, setActiveTab] = useState<TeacherPortalTab>('overview');
  const [profile, setProfile] = useState<TeacherProfile | null>(null);
  const [realSubmissions, setRealSubmissions] = useState<WorksheetSubmission[]>([]);
  const [demoSubmissions, setDemoSubmissions] = useState<WorksheetSubmission[]>([]);
  const [dataSource, setDataSource] = useState<'real' | 'demo'>('real');
  const [isBusyDemo, setIsBusyDemo] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const submissions = dataSource === 'demo' ? demoSubmissions : realSubmissions;
  const setSubmissions = dataSource === 'demo' ? setDemoSubmissions : setRealSubmissions;

  // Profile editor state
  const [firstNameDraft, setFirstNameDraft] = useState('');
  const [lastNameDraft, setLastNameDraft] = useState('');
  const [schoolDraft, setSchoolDraft] = useState('');
  const [specialtyDraft, setSpecialtyDraft] = useState('');
  const [nicknameDraft, setNicknameDraft] = useState('');
  const [classesDraftText, setClassesDraftText] = useState('');
  const [researchProfileDraft, setResearchProfileDraft] =
    useState<TeacherResearchProfile>(DEFAULT_RESEARCH_PROFILE);
  const [nickCheckState, setNickCheckState] = useState<{
    status: 'idle' | 'checking' | 'available' | 'taken';
    message?: string;
  }>({ status: 'idle' });
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Drill-down filters & selections
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedWorksheetSlug, setSelectedWorksheetSlug] = useState<string | null>(null);
  const [selectedStudentKey, setSelectedStudentKey] = useState<string | null>(null);

  const effectiveRealOwnerUid =
    isAdminViewerMode && adminOwnerUid ? adminOwnerUid : currentUser?.uid || '';

  const loadAll = async () => {
    if (!currentUser?.uid) return;
    setIsLoading(true);
    try {
      const [prof, subs, demoSubs] = await Promise.all([
        fetchTeacherProfile(effectiveRealOwnerUid),
        fetchTeacherSubmissions(effectiveRealOwnerUid).catch(() => [] as WorksheetSubmission[]),
        listDemoSandboxSubmissions(currentUser.uid).catch(() => [] as WorksheetSubmission[]),
      ]);
      setProfile(prof);
      setRealSubmissions(subs);
      setDemoSubmissions(demoSubs);
      if (prof) {
        const parts = (prof.displayName || currentUser.displayName || '').trim().split(/\s+/).filter(Boolean);
        setFirstNameDraft(parts[0] || '');
        setLastNameDraft(parts.slice(1).join(' '));
        setSchoolDraft(prof.school || '');
        setSpecialtyDraft(prof.specialty || '');
        setNicknameDraft(prof.nickname || '');
        setClassesDraftText((prof.classes || []).join(', '));
        setResearchProfileDraft(prof.researchProfile || DEFAULT_RESEARCH_PROFILE);
      } else if (!isAdminViewerMode) {
        const parts = (currentUser.displayName || '').trim().split(/\s+/).filter(Boolean);
        setFirstNameDraft(parts[0] || '');
        setLastNameDraft(parts.slice(1).join(' '));
        // First-time teacher: open Profile tab immediately so they can claim their unique nickname
        setActiveTab('profile');
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, [currentUser?.uid, effectiveRealOwnerUid, isAdminViewerMode]);

  // Debounced live nickname uniqueness check
  useEffect(() => {
    if (activeTab !== 'profile' || !currentUser?.uid) return;
    const norm = normalizeTeacherNickname(nicknameDraft);
    if (!norm) {
      setNickCheckState({ status: 'idle' });
      return;
    }
    if (norm.length < 3) {
      setNickCheckState({
        status: 'taken',
        message: 'Τουλάχιστον 3 λατινικοί χαρακτήρες (π.χ. freiderikosK).',
      });
      return;
    }
    if (profile && norm === profile.nicknameLower) {
      setNickCheckState({ status: 'available', message: 'Το ενεργό σου nickname ✓' });
      return;
    }
    setNickCheckState({ status: 'checking' });
    const t = window.setTimeout(async () => {
      const res = await checkTeacherNicknameAvailability(nicknameDraft, currentUser.uid);
      setNickCheckState(
        res.available
          ? { status: 'available', message: `Διαθέσιμο (@${nicknameDraft.trim()}) ✓` }
          : { status: 'taken', message: res.reason || 'Χρησιμοποιείται ήδη.' }
      );
    }, 360);
    return () => window.clearTimeout(t);
  }, [nicknameDraft, activeTab, currentUser?.uid, profile?.nicknameLower]);

  // All normalized class sections from both Teacher Profile and incoming Student submissions
  const allClasses = useMemo(() => {
    const set = new Set<string>();
    (profile?.classes || []).forEach((c) => {
      const n = normalizeClassSection(c);
      if (n) set.add(n);
    });
    submissions.forEach((s) => {
      const n = s.classSectionNorm || normalizeClassSection(s.classSection);
      if (n) set.add(n);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'el'));
  }, [profile?.classes, submissions]);

  const filteredSubmissions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return submissions.filter((s) => {
      const cls = s.classSectionNorm || normalizeClassSection(s.classSection);
      if (classFilter !== 'ALL' && cls !== classFilter) return false;
      if (!q) return true;
      return (
        s.studentCode.toLowerCase().includes(q) ||
        s.worksheetTitle.toLowerCase().includes(q) ||
        cls.toLowerCase().includes(q)
      );
    });
  }, [submissions, classFilter, searchQuery]);

  // Merge ALL teacher-created worksheets with incoming student submissions (grouped by slug/id)
  const worksheetsSummary = useMemo(() => {
    const map = new Map<
      string,
      {
        slug: string;
        title: string;
        notebook?: Notebook;
        pageCount: number;
        stepsCount: number;
        isPublishedLive: boolean;
        submissions: WorksheetSubmission[];
        submittedCount: number;
        avgPct: number;
        lastUpdated: string;
      }
    >();

    const q = searchQuery.trim().toLowerCase();

    // 1. Seed every worksheet notebook created by the teacher so it ALWAYS appears
    for (const nb of teacherWorksheets) {
      const slug = nb.livePdfSlug || nb.id;
      const stepsCount = nb.pages.reduce(
        (sum, p) =>
          sum +
          (p.worksheetBlocks || []).filter(
            (b) => b.kind !== 'section-header' && b.kind !== 'youtube-video'
          ).length,
        0
      );
      map.set(slug, {
        slug,
        title: nb.title || 'Φύλλο Εργασίας',
        notebook: nb,
        pageCount: nb.pages.length,
        stepsCount,
        isPublishedLive: isNotebookPublishedAsLivePdf(nb),
        submissions: [],
        submittedCount: 0,
        avgPct: 0,
        lastUpdated: nb.updatedAt || '',
      });
    }

    // 2. Attach filtered student submissions (matching by livePdfSlug OR notebook.id)
    for (const s of filteredSubmissions) {
      let key = s.worksheetSlug;
      if (!map.has(key)) {
        const matchedNb = teacherWorksheets.find(
          (nb) => nb.id === s.worksheetSlug || nb.livePdfSlug === s.worksheetSlug
        );
        if (matchedNb) key = matchedNb.livePdfSlug || matchedNb.id;
      }
      const cur = map.get(key) || {
        slug: key,
        title: s.worksheetTitle,
        pageCount: 1,
        stepsCount: s.totalGradable || 0,
        isPublishedLive: true,
        submissions: [],
        submittedCount: 0,
        avgPct: 0,
        lastUpdated: s.updatedAt,
      };
      cur.submissions.push(s);
      if (s.submitted) cur.submittedCount++;
      if ((s.updatedAt || '') > (cur.lastUpdated || '')) cur.lastUpdated = s.updatedAt;
      map.set(key, cur);
    }

    let list = Array.from(map.values());
    if (q) {
      list = list.filter(
        (w) =>
          w.title.toLowerCase().includes(q) ||
          w.submissions.some(
            (s) =>
              s.studentCode.toLowerCase().includes(q) ||
              (s.classSectionNorm || '').toLowerCase().includes(q)
          )
      );
    }
    list.forEach((w) => {
      const pcts = w.submissions
        .filter((s) => s.totalGradable > 0)
        .map((s) => Math.round((s.correctCount / s.totalGradable) * 100));
      w.avgPct = pcts.length > 0 ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : 0;
    });
    return list.sort((a, b) => (b.lastUpdated || '').localeCompare(a.lastUpdated || ''));
  }, [teacherWorksheets, filteredSubmissions, searchQuery]);

  // Group submissions by Student (`classNorm::studentNorm`)
  const studentsSummary = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        studentCode: string;
        classSection: string;
        submissions: WorksheetSubmission[];
        submittedCount: number;
        avgPct: number;
        lastSeen: string;
      }
    >();
    for (const s of filteredSubmissions) {
      const cls = s.classSectionNorm || normalizeClassSection(s.classSection) || '—';
      const key = `${cls}::${s.studentCodeNorm || s.studentCode.toLowerCase()}`;
      const cur = map.get(key) || {
        key,
        studentCode: s.studentCode,
        classSection: cls,
        submissions: [],
        submittedCount: 0,
        avgPct: 0,
        lastSeen: s.updatedAt,
      };
      cur.submissions.push(s);
      if (s.submitted) cur.submittedCount++;
      if ((s.updatedAt || '') > (cur.lastSeen || '')) cur.lastSeen = s.updatedAt;
      map.set(key, cur);
    }
    const list = Array.from(map.values());
    list.forEach((st) => {
      const pcts = st.submissions
        .filter((s) => s.totalGradable > 0)
        .map((s) => Math.round((s.correctCount / s.totalGradable) * 100));
      st.avgPct = pcts.length > 0 ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : 0;
    });
    return list.sort((a, b) => (b.lastSeen || '').localeCompare(a.lastSeen || ''));
  }, [filteredSubmissions]);

  const kpis = useMemo(() => {
    const uniqueStudents = new Set(
      submissions.map((s) => `${s.classSectionNorm}::${s.studentCodeNorm}`)
    ).size;
    const totalSubmitted = submissions.filter((s) => s.submitted).length;
    const scored = submissions.filter((s) => s.totalGradable > 0);
    const avgScorePct =
      scored.length > 0
        ? Math.round(
            scored.reduce((acc, s) => acc + (s.correctCount / s.totalGradable) * 100, 0) /
              scored.length
          )
        : 0;
    return {
      uniqueStudents,
      totalSubmissions: submissions.length,
      totalSubmitted,
      avgScorePct,
      classesCount: allClasses.length,
    };
  }, [submissions, allClasses.length]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isAdminViewerMode) {
      showToast?.('🔒 Admin View: Μόνο προβολή — δεν επιτρέπεται αλλαγή προφίλ Admin.');
      return;
    }
    if (!currentUser?.uid) return;
    setIsSavingProfile(true);
    try {
      const parsedClasses = classesDraftText
        .split(/[,;\n]+/)
        .map((c) => normalizeClassSection(c))
        .filter(Boolean);
      const combinedDisplayName = `${firstNameDraft.trim()} ${lastNameDraft.trim()}`.trim();
      const saved = await saveTeacherProfileWithUniqueNickname(
        currentUser.uid,
        {
          displayName: combinedDisplayName,
          school: schoolDraft,
          specialty: specialtyDraft,
          nickname: nicknameDraft,
          classes: parsedClasses,
          researchProfile: researchProfileDraft,
        },
        profile?.nicknameLower
      );
      setProfile(saved);
      setClassesDraftText(saved.classes.join(', '));
      setNickCheckState({ status: 'available', message: 'Αποθηκεύτηκε & δεσμεύτηκε ✓' });
      showToast?.(`✅ Το προφίλ καθηγητή (@${saved.nickname}) αποθηκεύτηκε!`);
    } catch (err: any) {
      showToast?.(`⚠️ ${err?.message || 'Αδυναμία αποθήκευσης προφίλ.'}`);
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleDeleteSubmission = async (subId: string) => {
    if (isAdminViewerMode && dataSource === 'real') {
      showToast?.('🔒 Admin View: Μόνο προβολή πραγματικών υποβολών — χρησιμοποίησε το Fake Data (Demo Sandbox) για δοκιμές.');
      return;
    }
    try {
      await deleteTeacherSubmission(subId);
      setSubmissions((prev) => prev.filter((s) => s.id !== subId));
      showToast?.('🗑️ Η υποβολή διαγράφηκε.');
    } catch {
      showToast?.('⚠️ Αδυναμία διαγραφής υποβολής.');
    }
  };

  const selectedWorksheet = useMemo(
    () => worksheetsSummary.find((w) => w.slug === selectedWorksheetSlug) || null,
    [worksheetsSummary, selectedWorksheetSlug]
  );

  const selectedStudent = useMemo(
    () => studentsSummary.find((st) => st.key === selectedStudentKey) || null,
    [studentsSummary, selectedStudentKey]
  );

  const exportWorksheetCsv = (ws: NonNullable<typeof selectedWorksheet>) => {
    const stepKeys = Array.from(
      new Set(
        ws.submissions.flatMap((s) => Object.values(s.answers).map((a) => a.stepNumber || 0))
      )
    )
      .filter((n) => n > 0)
      .sort((a, b) => a - b);

    const headers = [
      'Μαθητής',
      'Τμήμα',
      'Κατάσταση',
      'Σωστά',
      'Σύνολο',
      'Ποσοστό (%)',
      ...stepKeys.map((n) => `Βήμα ${n}`),
    ];
    const rows = ws.submissions.map((s) => {
      const pct = s.totalGradable > 0 ? Math.round((s.correctCount / s.totalGradable) * 100) : 0;
      const byStep = new Map<number, string>();
      Object.values(s.answers).forEach((a) => {
        const tag = a.status === 'correct' ? 'Σωστό' : a.status === 'wrong' ? 'Λάθος' : 'Απαντήθηκε';
        const albertNote = a.albertTurnsCount
          ? ` [Αλβέρτος: ${a.albertTurnsCount}]`
          : a.albertHintOpened
          ? ' [Hint Αλβέρτου]'
          : '';
        byStep.set(a.stepNumber, `${tag} (${a.attempts}π)${albertNote} ${a.answerSummary || ''}`.trim());
      });
      return [
        `"${s.studentCode}"`,
        `"${s.classSectionNorm || '—'}"`,
        `"${s.submitted ? 'Υποβλήθηκε' : 'Σε εξέλιξη'}"`,
        s.correctCount,
        s.totalGradable,
        pct,
        ...stepKeys.map((n) => `"${(byStep.get(n) || '—').replace(/"/g, '""')}"`),
      ];
    });
    const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `explainboards_${ws.slug}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleGenerateDemo100 = async () => {
    if (!currentUser?.uid || isBusyDemo) return;
    setIsBusyDemo(true);
    try {
      const { createdCount } = await generateDemo100StudentsSandbox({
        teacherUid: currentUser.uid,
        teacherNickname: profile?.nickname || 'demo',
      });
      const freshDemo = await listDemoSandboxSubmissions(currentUser.uid);
      setDemoSubmissions(freshDemo);
      setDataSource('demo');
      showToast?.(
        `✨ Δημιουργήθηκαν ${createdCount} δοκιμαστικές υποβολές (100 μαθητές × 2 φύλλα) στο απομονωμένο Demo Sandbox!`
      );
    } catch (err: any) {
      showToast?.(`⚠️ Σφάλμα δημιουργίας Demo Sandbox: ${err?.message || 'Δοκίμασε ξανά.'}`);
    } finally {
      setIsBusyDemo(false);
    }
  };

  const handleClearDemoSandbox = async () => {
    if (!currentUser?.uid || isBusyDemo) return;
    setIsBusyDemo(true);
    try {
      const deleted = await clearDemoSandboxSubmissions(currentUser.uid);
      setDemoSubmissions([]);
      setDataSource('real');
      showToast?.(`🗑️ Καθαρίστηκαν ${deleted} demo εγγραφές — τα πραγματικά δεδομένα έμειναν ανέπαφα.`);
    } catch (err: any) {
      showToast?.(`⚠️ Σφάλμα καθαρισμού Demo Sandbox: ${err?.message || 'Δοκίμασε ξανά.'}`);
    } finally {
      setIsBusyDemo(false);
    }
  };

  const navItems: Array<{
    id: TeacherPortalTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    { id: 'profile', label: 'Προφίλ Καθηγητή', icon: <UserCheck className="w-4 h-4" /> },
    { id: 'overview', label: 'Επισκόπηση', icon: <LayoutDashboard className="w-4 h-4" /> },
    {
      id: 'worksheets',
      label: 'Φύλλα Εργασίας',
      icon: <ClipboardList className="w-4 h-4" />,
      badge: worksheetsSummary.length || undefined,
    },
    {
      id: 'students',
      label: 'Μαθητές',
      icon: <Users className="w-4 h-4" />,
      badge: kpis.uniqueStudents || undefined,
    },
    {
      id: 'stats',
      label: 'Στατιστική Μελέτη (SPSS)',
      icon: <BarChart3 className="w-4 h-4" />,
    },
  ];

  return (
    <div className="min-h-screen w-full bg-[#f7f5f0] text-[#1b2a4a] flex flex-col md:flex-row">
      {/* Left Vertical Sidebar (Admin-Panel-inspired Warm Liquid Glass) */}
      <aside className="w-full md:w-64 shrink-0 ipados-liquid-glass bg-[#fdfbf7]/88 backdrop-blur-2xl border-b md:border-b-0 md:border-r border-[#dfd8cb] p-4 flex flex-col justify-between gap-4">
        <div className="space-y-4">
          {/* Brand Header */}
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#dfd8cb]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-[#1b2a4a] text-white flex items-center justify-center shadow-xs shrink-0">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-sm font-black text-[#1b2a4a] truncate">Διαχείριση Δεδομένων</h1>
                <p className="text-[11px] font-semibold text-[#5a7691] truncate">
                  {profile?.nickname ? `@${profile.nickname}` : 'Πάνελ Καθηγητή'}
                </p>
              </div>
            </div>
          </div>

          {/* Teacher Nickname Quick Copy Pill */}
          {profile?.nickname && (
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(profile.nickname);
                showToast?.(`📋 Αντιγράφηκε ο κωδικός καθηγητή: ${profile.nickname}`);
              }}
              className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#eef3f8] hover:bg-[#e2ebf4] border border-[#c8d6e5] text-left transition cursor-pointer"
              title="Πάτα για αντιγραφή του κωδικού καθηγητή"
            >
              <div className="min-w-0">
                <div className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#5a7691]">
                  ΚΩΔΙΚΟΣ ΚΑΘΗΓΗΤΗ
                </div>
                <div className="text-xs font-black text-[#1b2a4a] truncate">
                  {profile.nickname}
                </div>
              </div>
              <Copy className="w-3.5 h-3.5 text-[#234978] shrink-0" />
            </button>
          )}

          {/* Sidebar Nav Items */}
          <nav className="flex md:flex-col gap-1.5 overflow-x-auto md:overflow-visible">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    if (item.id !== 'worksheets') setSelectedWorksheetSlug(null);
                    if (item.id !== 'students') setSelectedStudentKey(null);
                  }}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#1b2a4a] text-white shadow-xs'
                      : 'text-[#334155] hover:bg-[#efebe3] hover:text-[#1b2a4a]'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span
                      className={`px-1.5 py-0.5 rounded-[5px] text-[10px] font-black tabular-nums ${
                        active ? 'bg-white/20 text-white' : 'bg-[#e9e3d7] text-[#1b2a4a]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Back Button */}
        <div className="pt-3 border-t border-[#dfd8cb] flex md:flex-col gap-2">
          <button
            type="button"
            onClick={onBackToLibrary}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#efebe3] hover:bg-[#e3dccf] border border-[#d6cfc2] text-xs font-bold text-[#1b2a4a] transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Επιστροφή στη Βιβλιοθήκη</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 overflow-y-auto space-y-6">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-black text-[#1b2a4a]">
              {activeTab === 'overview' && 'Επισκόπηση Τάξης & Φύλλων'}
              {activeTab === 'worksheets' &&
                (selectedWorksheet ? selectedWorksheet.title : 'Αποτελέσματα ανά Φύλλο Εργασίας')}
              {activeTab === 'students' &&
                (selectedStudent
                  ? `Μαθητής: ${selectedStudent.studentCode} (${selectedStudent.classSection})`
                  : 'Μαθητές & Ατομική Πρόοδος')}
              {activeTab === 'stats' && 'Στατιστική Μελέτη & Ψυχομετρική Ανάλυση (SPSS)'}
              {activeTab === 'profile' && 'Προφίλ Καθηγητή & Μοναδικό Nickname'}
            </h2>
            {dataSource === 'demo' && activeTab !== 'stats' && (
              <div className="inline-flex items-center gap-1.5 mt-1 px-2 py-0.5 rounded-[5px] bg-[#efe9f7] border border-[#d4c4eb] text-[10.5px] font-bold text-[#4b3178]">
                <FlaskConical className="w-3 h-3" />
                <span>Προβολή Demo Sandbox (100 δοκιμαστικοί μαθητές)</span>
                <button
                  type="button"
                  onClick={() => setDataSource('real')}
                  className="underline ml-1 cursor-pointer"
                >
                  Επιστροφή στα πραγματικά
                </button>
              </div>
            )}
            <p className="text-xs text-[#5a7691] mt-0.5">
              {profile?.school || profile?.specialty
                ? [profile.displayName, profile.specialty, profile.school].filter(Boolean).join(' · ')
                : 'Συμπλήρωσε το προφίλ και το μοναδικό σου nickname για να συνδέονται οι μαθητές στα φύλλα σου.'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadAll()}
            disabled={isLoading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-[#efebe3] border border-[#dfd8cb] text-xs font-bold text-[#1b2a4a] transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Ανανέωση</span>
          </button>
        </div>

        {/* Missing Nickname Prompt Banner */}
        {!isLoading && !profile?.nickname && activeTab !== 'profile' && (
          <div className="p-4 rounded-xl bg-[#eef3f8] border border-[#c8d6e5] flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#1b2a4a]">
              <span className="font-black">Δεν έχεις ορίσει ακόμα Κωδικό Καθηγητή (Nickname).</span>{' '}
              Όρισε ένα μοναδικό nickname (π.χ. <code className="font-bold">freiderikosK</code>) για να αποθηκεύονται οι απαντήσεις των μαθητών σου.
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className="px-3 py-1.5 rounded-lg bg-[#1b2a4a] hover:bg-[#234978] text-white text-xs font-bold transition cursor-pointer"
            >
              Ορισμός Nickname
            </button>
          </div>
        )}

        {/* Filter Bar (for Worksheets & Students tabs) */}
        {(activeTab === 'worksheets' || activeTab === 'students') && (
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Αναζήτηση μαθητή, φύλλου ή τμήματος..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-white border border-[#dfd8cb] text-xs font-semibold text-[#1b2a4a] focus:outline-none focus:border-[#234978]"
              />
            </div>

            {allClasses.length > 0 && (
              <div className="flex items-center gap-1 flex-wrap">
                <button
                  type="button"
                  onClick={() => setClassFilter('ALL')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition cursor-pointer ${
                    classFilter === 'ALL'
                      ? 'bg-[#1b2a4a] text-white border-[#1b2a4a]'
                      : 'bg-white text-[#475569] border-[#dfd8cb] hover:bg-[#efebe3]'
                  }`}
                >
                  Όλα τα τμήματα
                </button>
                {allClasses.map((cls) => (
                  <button
                    key={cls}
                    type="button"
                    onClick={() => setClassFilter(cls)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition cursor-pointer ${
                      classFilter === cls
                        ? 'bg-[#1b2a4a] text-white border-[#1b2a4a]'
                        : 'bg-white text-[#475569] border-[#dfd8cb] hover:bg-[#efebe3]'
                    }`}
                  >
                    {cls}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 1: OVERVIEW ==================== */}
        {activeTab === 'stats' && (
          <StatisticalStudyPanel
            realSubmissions={realSubmissions}
            demoSubmissions={demoSubmissions}
            dataSource={dataSource}
            onChangeDataSource={(src) => {
              setDataSource(src);
              setSelectedWorksheetSlug(null);
              setSelectedStudentKey(null);
              setClassFilter('ALL');
            }}
            isBusyDemo={isBusyDemo}
            onGenerateDemo100={() => void handleGenerateDemo100()}
            onClearDemo={() => void handleClearDemoSandbox()}
            teacherResearchProfile={profile?.researchProfile}
          />
        )}

        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* KPI Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              {[
                { label: 'Μαθητές', value: kpis.uniqueStudents, sub: `σε ${kpis.classesCount || 1} τμήματα`, icon: <Users className="w-4 h-4" /> },
                { label: 'Υποβολές Φύλλων', value: kpis.totalSubmitted, sub: `από ${kpis.totalSubmissions} προσπάθειες`, icon: <ClipboardList className="w-4 h-4" /> },
                { label: 'Μέσο Σκορ', value: `${kpis.avgScorePct}%`, sub: 'σε βαθμολογούμενα βήματα', icon: <CheckCircle2 className="w-4 h-4" /> },
                { label: 'Ενεργά Φύλλα', value: worksheetsSummary.length, sub: 'με απαντήσεις μαθητών', icon: <BookOpen className="w-4 h-4" /> },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="ipados-liquid-glass bg-[#fdfbf7]/85 backdrop-blur-xl border border-white/90 rounded-2xl p-4 shadow-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between text-[#5a7691]">
                    <span className="text-[11px] font-bold">{kpi.label}</span>
                    {kpi.icon}
                  </div>
                  <div className="text-2xl font-black text-[#1b2a4a] tabular-nums">{kpi.value}</div>
                  <div className="text-[10.5px] font-semibold text-[#64748b]">{kpi.sub}</div>
                </div>
              ))}
            </div>

            {/* Recent Submissions */}
            <div className="ipados-liquid-glass bg-[#fdfbf7]/88 backdrop-blur-xl border border-white/90 rounded-2xl p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-[#1b2a4a]">Πρόσφατη Δραστηριότητα Μαθητών</h3>
                <span className="text-[11px] font-semibold text-[#5a7691]">
                  {submissions.length} εγγραφές
                </span>
              </div>

              {submissions.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#64748b] space-y-1">
                  <p className="font-bold text-[#1b2a4a]">Δεν υπάρχουν ακόμα απαντήσεις μαθητών.</p>
                  <p>
                    Μοιράσου ένα Ζωντανό Φύλλο Εργασίας (`Live PDF`) και πες στους μαθητές να επιλέξουν{' '}
                    <strong>Μαθητής</strong> με κωδικό καθηγητή{' '}
                    <code className="px-1.5 py-0.5 rounded bg-[#eef3f8] text-[#1b2a4a] font-bold">
                      {profile?.nickname || 'freiderikosK'}
                    </code>.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#ece6db]">
                  {submissions.slice(0, 12).map((s) => {
                    const pct = s.totalGradable > 0 ? Math.round((s.correctCount / s.totalGradable) * 100) : 0;
                    return (
                      <div
                        key={s.id}
                        className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="px-2 py-0.5 rounded-[5px] bg-[#eef3f8] border border-[#c8d6e5] text-[10.5px] font-black text-[#1b2a4a]">
                            {s.classSectionNorm || '—'}
                          </span>
                          <div className="min-w-0">
                            <p className="font-extrabold text-[#1b2a4a] truncate">
                              {s.studentCode}
                            </p>
                            <p className="text-[11px] text-[#5a7691] truncate">{s.worksheetTitle}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-[5px] text-[10.5px] font-bold tabular-nums ${
                              pct >= 70
                                ? 'bg-emerald-50 text-[#166534] border border-emerald-200'
                                : 'bg-[#fdf2f2] text-[#881337] border border-[#f5c2c2]'
                            }`}
                          >
                            {s.correctCount}/{s.totalGradable} ({pct}%)
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-[5px] text-[10px] font-bold ${
                              s.submitted
                                ? 'bg-[#1b2a4a] text-white'
                                : 'bg-[#efebe3] text-[#475569]'
                            }`}
                          >
                            {s.submitted ? 'Υποβλήθηκε' : 'Σε εξέλιξη'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== TAB 2: WORKSHEETS ==================== */}
        {activeTab === 'worksheets' && (
          <div className="space-y-4">
            {selectedWorksheet ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedWorksheetSlug(null)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-[#efebe3] border border-[#dfd8cb] text-xs font-bold text-[#1b2a4a] cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Όλα τα Φύλλα</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => exportWorksheetCsv(selectedWorksheet)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1b2a4a] hover:bg-[#234978] text-white text-xs font-bold cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Εξαγωγή CSV</span>
                  </button>
                </div>

                {selectedWorksheet.submissions.length === 0 ? (
                  <div className="ipados-liquid-glass bg-[#fdfbf7]/90 border border-white/90 rounded-2xl p-8 text-center text-xs text-[#64748b] space-y-2">
                    <p className="font-extrabold text-[#1b2a4a]">
                      Δεν υπάρχουν ακόμα υποβολές μαθητών για το «{selectedWorksheet.title}».
                    </p>
                    <p>
                      Δημοσίευσέ το ως <strong>Ζωντανό Φύλλο Εργασίας (Live PDF)</strong> και μοιράσου το link με τους μαθητές σου (Κωδικός Καθηγητή:{' '}
                      <code className="px-1.5 py-0.5 rounded bg-[#eef3f8] text-[#1b2a4a] font-bold">
                        {profile?.nickname || '—'}
                      </code>
                      ).
                    </p>
                    {selectedWorksheet.notebook && onOpenWorksheetNotebook && (
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => onOpenWorksheetNotebook(selectedWorksheet.notebook!)}
                          className="px-3.5 py-1.5 rounded-lg bg-[#1b2a4a] hover:bg-[#234978] text-white text-xs font-bold cursor-pointer"
                        >
                          Άνοιγμα Φύλλου στον Editor →
                        </button>
                      </div>
                    )}
                  </div>
                ) : (() => {
                  const stepNumbers = Array.from(
                    new Set(
                      selectedWorksheet.submissions.flatMap((s) =>
                        Object.values(s.answers).map((a) => a.stepNumber || 0)
                      )
                    )
                  )
                    .filter((n) => n > 0)
                    .sort((a, b) => a - b);

                  return (
                    <div className="ipados-liquid-glass bg-[#fdfbf7]/90 border border-white/90 rounded-2xl shadow-xs overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="border-b border-[#dfd8cb] bg-[#efebe3]/55 text-[#5a7691] font-extrabold text-[10.5px] uppercase">
                              <th className="py-3 px-4">Μαθητής</th>
                              <th className="py-3 px-3">Τμήμα</th>
                              <th className="py-3 px-3">Σκορ</th>
                              {stepNumbers.map((sn) => (
                                <th key={sn} className="py-3 px-2.5 text-center">
                                  Β.{sn}
                                </th>
                              ))}
                              <th className="py-3 px-3 text-right">Ενέργειες</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#ece6db]">
                            {selectedWorksheet.submissions.map((s) => {
                              const pct =
                                s.totalGradable > 0
                                  ? Math.round((s.correctCount / s.totalGradable) * 100)
                                  : 0;
                              const byStep = new Map<number, (typeof s.answers)[string]>();
                              Object.values(s.answers).forEach((a) => {
                                if (a.stepNumber > 0) byStep.set(a.stepNumber, a);
                              });
                              return (
                                <tr key={s.id} className="hover:bg-white/70 transition">
                                  <td className="py-2.5 px-4 font-extrabold text-[#1b2a4a]">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const cls = s.classSectionNorm || '—';
                                        setSelectedStudentKey(
                                          `${cls}::${s.studentCodeNorm || s.studentCode.toLowerCase()}`
                                        );
                                        setActiveTab('students');
                                      }}
                                      className="hover:underline cursor-pointer text-left"
                                    >
                                      {s.studentCode}
                                    </button>
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <span className="px-2 py-0.5 rounded-[5px] bg-[#eef3f8] text-[#1b2a4a] font-bold text-[10.5px]">
                                      {s.classSectionNorm || '—'}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3 tabular-nums font-bold">
                                    <span
                                      className={
                                        pct >= 70 ? 'text-[#166534]' : 'text-[#881337]'
                                      }
                                    >
                                      {s.correctCount}/{s.totalGradable} ({pct}%)
                                    </span>
                                  </td>
                                  {stepNumbers.map((sn) => {
                                    const rec = byStep.get(sn);
                                    if (!rec) {
                                      return (
                                        <td key={sn} className="py-2.5 px-2.5 text-center text-slate-300">
                                          —
                                        </td>
                                      );
                                    }
                                    return (
                                      <td
                                        key={sn}
                                        className="py-2.5 px-2.5 text-center"
                                        title={`${rec.blockTitle || `Βήμα ${sn}`}: ${rec.answerSummary || rec.status} (${rec.attempts} προσπάθειες${
                                          rec.albertTurnsCount
                                            ? `, Αλβέρτος: ${rec.albertTurnsCount} ερωταπαντήσεις`
                                            : rec.albertHintOpened
                                            ? ', είδε Hint Αλβέρτου'
                                            : ''
                                        })`}
                                      >
                                        <span className="inline-flex items-center gap-1">
                                          <span
                                            className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[5px] text-[10px] font-black ${
                                              rec.status === 'correct'
                                                ? 'bg-emerald-50 text-[#166534] border border-emerald-200'
                                                : rec.status === 'wrong'
                                                  ? 'bg-[#fdf2f2] text-[#881337] border border-[#f5c2c2]'
                                                  : 'bg-[#eef3f8] text-[#1b2a4a] border border-[#c8d6e5]'
                                            }`}
                                          >
                                            {rec.status === 'correct'
                                              ? '✓'
                                              : rec.status === 'wrong'
                                                ? '✕'
                                                : '•'}
                                            {rec.attempts > 1 && (
                                              <span className="text-[9px] opacity-75">
                                                ×{rec.attempts}
                                              </span>
                                            )}
                                          </span>
                                          {(rec.albertTurnsCount || rec.albertHintOpened) && (
                                            <span className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded-[5px] bg-[#efe9f7] text-[#4b3178] border border-[#d4c4eb] text-[9px] font-extrabold">
                                              <img
                                                src="/images/albert-avatar.webp"
                                                alt="Αλβέρτος"
                                                className="w-3 h-3 rounded-full object-cover"
                                              />
                                              {rec.albertTurnsCount ? rec.albertTurnsCount : 'H'}
                                            </span>
                                          )}
                                        </span>
                                      </td>
                                    );
                                  })}
                                  <td className="py-2.5 px-3 text-right">
                                    <button
                                      type="button"
                                      onClick={() => void handleDeleteSubmission(s.id)}
                                      className="p-1 rounded-md hover:bg-[#fdf2f2] text-slate-400 hover:text-[#991b1b] transition cursor-pointer"
                                      title="Διαγραφή υποβολής"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })()}
              </div>
            ) : worksheetsSummary.length === 0 ? (
              <div className="ipados-liquid-glass bg-[#fdfbf7]/85 border border-white/90 rounded-2xl p-10 text-center text-xs text-[#64748b]">
                Δεν βρέθηκαν υποβολές σε φύλλα εργασίας με τα τρέχοντα φίλτρα.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {worksheetsSummary.map((ws) => (
                  <div
                    key={ws.slug}
                    onClick={() => setSelectedWorksheetSlug(ws.slug)}
                    className="text-left ipados-liquid-glass bg-[#fdfbf7]/88 hover:bg-white border border-[#dfd8cb] hover:border-[#234978] rounded-2xl p-4 shadow-xs transition cursor-pointer space-y-2.5 flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-[5px] bg-[#eef3f8] text-[#1b2a4a] text-[10px] font-black uppercase">
                            ΦΥΛΛΟ ΕΡΓΑΣΙΑΣ
                          </span>
                          {ws.isPublishedLive ? (
                            <span className="px-1.5 py-0.5 rounded-[5px] bg-emerald-50 border border-emerald-200 text-[#166534] text-[9.5px] font-bold">
                              Live PDF
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded-[5px] bg-[#f3efe6] border border-[#dfd8cb] text-[#64748b] text-[9.5px] font-bold">
                              Πρόχειρο
                            </span>
                          )}
                        </div>
                        {ws.submissions.length > 0 && (
                          <span className="text-[11px] font-extrabold text-[#166534] tabular-nums">
                            Μ.Ο. {ws.avgPct}%
                          </span>
                        )}
                      </div>
                      <h4 className="text-sm font-black text-[#1b2a4a] line-clamp-2">{ws.title}</h4>
                      <p className="text-[11px] text-[#5a7691] font-medium">
                        {ws.pageCount} {ws.pageCount === 1 ? 'σελίδα' : 'σελίδες'} · {ws.stepsCount}{' '}
                        {ws.stepsCount === 1 ? 'δραστηριότητα' : 'δραστηριότητες'}
                      </p>
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-semibold text-[#5a7691] pt-2 border-t border-[#ece6db]">
                      <span>
                        {ws.submissions.length} μαθητές · {ws.submittedCount} υποβολές
                      </span>
                      <div className="flex items-center gap-1.5">
                        {ws.notebook && onOpenWorksheetNotebook && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenWorksheetNotebook(ws.notebook!);
                            }}
                            className="px-2 py-0.5 rounded-[5px] bg-[#efebe3] hover:bg-[#e2dcd0] text-[#1b2a4a] text-[10.5px] font-bold transition cursor-pointer"
                          >
                            Άνοιγμα
                          </button>
                        )}
                        <span className="font-bold text-[#234978]">Αποτελέσματα →</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 3: STUDENTS ==================== */}
        {activeTab === 'students' && (
          <div className="space-y-4">
            {selectedStudent ? (
              <div className="space-y-4">
                <button
                  type="button"
                  onClick={() => setSelectedStudentKey(null)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-[#efebe3] border border-[#dfd8cb] text-xs font-bold text-[#1b2a4a] cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Όλοι οι Μαθητές</span>
                </button>

                <div className="space-y-3.5">
                  {selectedStudent.submissions.map((sub) => {
                    const pct =
                      sub.totalGradable > 0
                        ? Math.round((sub.correctCount / sub.totalGradable) * 100)
                        : 0;
                    const steps = Object.values(sub.answers).sort(
                      (a, b) => (a.stepNumber || 0) - (b.stepNumber || 0)
                    );
                    return (
                      <div
                        key={sub.id}
                        className="ipados-liquid-glass bg-[#fdfbf7]/90 border border-white/90 rounded-2xl p-4 shadow-xs space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#ece6db]">
                          <div>
                            <h4 className="text-sm font-black text-[#1b2a4a]">
                              {sub.worksheetTitle}
                            </h4>
                            <p className="text-[11px] text-[#5a7691]">
                              {sub.submitted ? 'Υποβλήθηκε' : 'Σε εξέλιξη'} ·{' '}
                              {sub.updatedAt
                                ? new Date(sub.updatedAt).toLocaleString('el-GR', {
                                    day: '2-digit',
                                    month: 'short',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })
                                : ''}
                            </p>
                          </div>
                          <span
                            className={`px-2.5 py-1 rounded-lg text-xs font-black tabular-nums ${
                              pct >= 70
                                ? 'bg-emerald-50 text-[#166534] border border-emerald-200'
                                : 'bg-[#fdf2f2] text-[#881337] border border-[#f5c2c2]'
                            }`}
                          >
                            {sub.correctCount}/{sub.totalGradable} ({pct}%)
                          </span>
                        </div>

                        {steps.length === 0 ? (
                          <p className="text-xs text-[#64748b]">Δεν καταγράφηκαν απαντήσεις βημάτων ακόμα.</p>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                            {steps.map((st) => (
                              <div
                                key={st.blockId}
                                className="p-2.5 rounded-xl bg-white border border-[#e6e0d5] flex flex-col gap-2 text-xs"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="font-extrabold text-[#1b2a4a] truncate">
                                      Βήμα {st.stepNumber || '•'} · {st.blockTitle || st.blockKind}
                                    </p>
                                    {st.answerSummary && (
                                      <p className="text-[11px] text-[#475569] mt-0.5 break-words">
                                        Απάντηση: {st.answerSummary}
                                      </p>
                                    )}
                                    <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                      <span className="text-[10px] text-[#64748b]">
                                        {st.attempts} {st.attempts === 1 ? 'προσπάθεια' : 'προσπάθειες'}
                                      </span>
                                      {st.albertHintOpened && (
                                        <span className="inline-flex items-center gap-1 px-1.5 py-[1px] rounded-[5px] bg-[#e8eef6] text-[#234978] border border-[#bfd0e2] text-[9.5px] font-bold">
                                          <img
                                            src="/images/albert-avatar.webp"
                                            alt="Αλβέρτος"
                                            className="w-3 h-3 rounded-full object-cover"
                                          />
                                          Είδε Hint
                                        </span>
                                      )}
                                      {Boolean(st.albertTurnsCount && st.albertTurnsCount > 0) && (
                                        <span className="inline-flex items-center gap-1 px-1.5 py-[1px] rounded-[5px] bg-[#efe9f7] text-[#4b3178] border border-[#d4c4eb] text-[9.5px] font-bold">
                                          <img
                                            src="/images/albert-avatar.webp"
                                            alt="Αλβέρτος"
                                            className="w-3 h-3 rounded-full object-cover"
                                          />
                                          Αλβέρτος AI ({st.albertTurnsCount}{' '}
                                          {st.albertTurnsCount === 1 ? 'ερώτηση' : 'ερωταπαντήσεις'})
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  <span
                                    className={`px-2 py-0.5 rounded-[5px] text-[10px] font-black shrink-0 ${
                                      st.status === 'correct'
                                        ? 'bg-emerald-50 text-[#166534] border border-emerald-200'
                                        : st.status === 'wrong'
                                          ? 'bg-[#fdf2f2] text-[#881337] border border-[#f5c2c2]'
                                          : 'bg-[#eef3f8] text-[#1b2a4a] border border-[#c8d6e5]'
                                    }`}
                                  >
                                    {st.status === 'correct'
                                      ? '✓ Σωστό'
                                      : st.status === 'wrong'
                                        ? '✕ Λάθος'
                                        : 'Καταγράφηκε'}
                                  </span>
                                </div>

                                {st.albertTranscript && st.albertTranscript.length > 0 && (
                                  <details className="rounded-lg bg-[#f7f5f0] border border-[#dfd8cb] px-2.5 py-1.5">
                                    <summary className="text-[11px] font-bold text-[#234978] cursor-pointer select-none">
                                      Προβολή διαλόγου με τον Αλβέρτο ({st.albertTurnsCount || Math.ceil(st.albertTranscript.length / 2)})
                                    </summary>
                                    <div className="mt-2 space-y-1.5 max-h-56 overflow-y-auto pr-1">
                                      {st.albertTranscript.map((turn, tIdx) => (
                                        <div
                                          key={tIdx}
                                          className={`text-[11px] leading-snug px-2 py-1.5 rounded-lg ${
                                            turn.role === 'student'
                                              ? 'bg-[#1b2a4a] text-white ml-4'
                                              : 'bg-white border border-[#dfd8cb] text-[#1b2a4a] mr-4'
                                          }`}
                                        >
                                          <span className="font-extrabold mr-1">
                                            {turn.role === 'student' ? 'Μαθητής:' : 'Αλβέρτος:'}
                                          </span>
                                          <span>{turn.text}</span>
                                        </div>
                                      ))}
                                    </div>
                                  </details>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : studentsSummary.length === 0 ? (
              <div className="ipados-liquid-glass bg-[#fdfbf7]/85 border border-white/90 rounded-2xl p-10 text-center text-xs text-[#64748b]">
                Δεν υπάρχουν ακόμα συνδεδεμένοι μαθητές.
              </div>
            ) : (
              <div className="ipados-liquid-glass bg-[#fdfbf7]/90 border border-white/90 rounded-2xl shadow-xs overflow-hidden">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#dfd8cb] bg-[#efebe3]/55 text-[#5a7691] font-extrabold text-[10.5px] uppercase">
                      <th className="py-3 px-4">Μαθητής (Nickname / Κωδικός)</th>
                      <th className="py-3 px-4">Τμήμα</th>
                      <th className="py-3 px-4 text-center">Φύλλα</th>
                      <th className="py-3 px-4">Μέσο Σκορ</th>
                      <th className="py-3 px-4 text-right">Προβολή</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ece6db]">
                    {studentsSummary.map((st) => (
                      <tr
                        key={st.key}
                        onClick={() => setSelectedStudentKey(st.key)}
                        className="hover:bg-white/75 transition cursor-pointer"
                      >
                        <td className="py-3 px-4 font-extrabold text-[#1b2a4a]">{st.studentCode}</td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded-[5px] bg-[#eef3f8] text-[#1b2a4a] font-bold text-[10.5px]">
                            {st.classSection}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center font-bold tabular-nums">
                          {st.submissions.length}
                        </td>
                        <td className="py-3 px-4 font-extrabold tabular-nums">
                          <span className={st.avgPct >= 70 ? 'text-[#166534]' : 'text-[#881337]'}>
                            {st.avgPct}%
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-[#234978]">
                          Αναλυτικά →
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 4: TEACHER PROFILE ==================== */}
        {activeTab === 'profile' && (
          <form
            onSubmit={handleSaveProfile}
            className="max-w-xl ipados-liquid-glass bg-[#fdfbf7]/92 backdrop-blur-2xl border border-white/90 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4"
          >
            <div className="space-y-1">
              <label className="block text-xs font-extrabold text-[#1b2a4a]">
                Μοναδικό Nickname Καθηγητή (Κωδικός Σύνδεσης Μαθητών) *
              </label>
              <input
                type="text"
                required
                value={nicknameDraft}
                onChange={(e) => setNicknameDraft(e.target.value)}
                placeholder="π.χ. freiderikosK"
                className="w-full px-3 py-2 rounded-lg bg-white border border-[#d6cfc2] text-xs font-bold text-[#1b2a4a] focus:outline-none focus:border-[#234978]"
              />
              {nickCheckState.status !== 'idle' && (
                <div
                  className={`flex items-center gap-1.5 text-[11px] font-bold pt-0.5 ${
                    nickCheckState.status === 'available'
                      ? 'text-[#166534]'
                      : nickCheckState.status === 'taken'
                        ? 'text-[#881337]'
                        : 'text-[#5a7691]'
                  }`}
                >
                  {nickCheckState.status === 'checking' && (
                    <>
                      <Loader2 className="w-3 h-3 animate-spin" />
                      <span>Έλεγχος διαθεσιμότητας στο Firebase...</span>
                    </>
                  )}
                  {nickCheckState.status === 'available' && (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>{nickCheckState.message}</span>
                    </>
                  )}
                  {nickCheckState.status === 'taken' && (
                    <>
                      <XCircle className="w-3.5 h-3.5" />
                      <span>{nickCheckState.message}</span>
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <label className="block text-xs font-extrabold text-[#1b2a4a]">
                  Επώνυμο *
                </label>
                <input
                  type="text"
                  required
                  value={lastNameDraft}
                  onChange={(e) => setLastNameDraft(e.target.value)}
                  placeholder="π.χ. Φρειδερίκος"
                  className="w-full px-3 py-2 rounded-lg bg-white border border-[#d6cfc2] text-xs font-semibold text-[#1b2a4a] focus:outline-none focus:border-[#234978]"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-extrabold text-[#1b2a4a]">
                  Όνομα *
                </label>
                <input
                  type="text"
                  required
                  value={firstNameDraft}
                  onChange={(e) => setFirstNameDraft(e.target.value)}
                  placeholder="π.χ. Κωνσταντίνος"
                  className="w-full px-3 py-2 rounded-lg bg-white border border-[#d6cfc2] text-xs font-semibold text-[#1b2a4a] focus:outline-none focus:border-[#234978]"
                />
              </div>
            </div>

            {currentUser?.email && (
              <div className="space-y-1">
                <label className="flex items-center gap-1.5 text-xs font-extrabold text-[#1b2a4a]">
                  <span>Email Λογαριασμού</span>
                  <span className="text-[10px] font-semibold text-[#5a7691]">(μόνο προβολή)</span>
                </label>
                <div className="relative">
                  <input
                    type="email"
                    readOnly
                    tabIndex={-1}
                    value={currentUser.email}
                    className="w-full pl-3 pr-8 py-2 rounded-lg bg-[#f3efe6]/80 border border-[#dfd8cb] text-xs font-semibold text-[#475569] cursor-default select-all focus:outline-none"
                  />
                  <Lock className="w-3.5 h-3.5 text-[#64748b] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <label className="block text-xs font-extrabold text-[#1b2a4a]">Ειδικότητα</label>
                <input
                  type="text"
                  value={specialtyDraft}
                  onChange={(e) => setSpecialtyDraft(e.target.value)}
                  placeholder="π.χ. Φυσικός (ΠΕ04.01)"
                  className="w-full px-3 py-2 rounded-lg bg-white border border-[#d6cfc2] text-xs font-semibold text-[#1b2a4a] focus:outline-none focus:border-[#234978]"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-extrabold text-[#1b2a4a]">Σχολείο</label>
                <input
                  type="text"
                  value={schoolDraft}
                  onChange={(e) => setSchoolDraft(e.target.value)}
                  placeholder="π.χ. 1ο Γυμνάσιο ..."
                  className="w-full px-3 py-2 rounded-lg bg-white border border-[#d6cfc2] text-xs font-semibold text-[#1b2a4a] focus:outline-none focus:border-[#234978]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-extrabold text-[#1b2a4a]">
                Τμήματα (χωρισμένα με κόμμα — π.χ. Α1, Α2, Β1, Γ1)
              </label>
              <input
                type="text"
                value={classesDraftText}
                onChange={(e) => setClassesDraftText(e.target.value)}
                placeholder="Α1, Α2, Β1, Β2, Γ1"
                className="w-full px-3 py-2 rounded-lg bg-white border border-[#d6cfc2] text-xs font-semibold text-[#1b2a4a] focus:outline-none focus:border-[#234978]"
              />
              <p className="text-[10.5px] text-[#5a7691]">
                Τα τμήματα κανονικοποιούνται αυτόματα: <strong>α1</strong>, <strong>Α1</strong>,{' '}
                <strong>a1</strong>, <strong>A1</strong> αναγνωρίζονται όλα ως <strong>Α1</strong>.
              </p>
            </div>

            <ResearchProfileCard
              classes={Array.from(
                new Set(
                  classesDraftText
                    .split(/[,;\n]+/)
                    .map((c) => normalizeClassSection(c))
                    .filter(Boolean)
                )
              )}
              value={researchProfileDraft}
              onChange={setResearchProfileDraft}
            />

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={
                  isSavingProfile ||
                  nickCheckState.status === 'taken' ||
                  nickCheckState.status === 'checking'
                }
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1b2a4a] hover:bg-[#234978] disabled:opacity-50 text-white text-xs font-bold shadow-xs transition cursor-pointer"
              >
                {isSavingProfile ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Αποθήκευση...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Αποθήκευση Προφίλ Καθηγητή</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
};

export default TeacherPortalView;
