import React, { useState, useMemo } from 'react';
import {
  Search,
  ArrowUpDown,
  Download,
  Calendar,
  HardDrive,
  FileText,
  Clock,
  UserCheck,
  RefreshCw,
  Crown,
  GraduationCap,
  Eye,
  EyeOff,
} from 'lucide-react';
import type { UserProfileStats } from '../types';
import type { SubscriptionPlan } from '../../plans/types';
import { formatBytes, formatMinutesLabel, ADMIN_EMAIL } from '../services/userStatsService';

export interface AdminUsersTableProps {
  users: UserProfileStats[];
  plans?: SubscriptionPlan[];
  onChangeUserPlan?: (user: UserProfileStats, nextPlanId: string) => Promise<void>;
  onChangeUserRole?: (user: UserProfileStats, nextRole: 'teacher' | 'student') => Promise<void>;
  onToggleAdminViewer?: (user: UserProfileStats, enabled: boolean) => Promise<void>;
  onRefresh: () => void;
  isRefreshing?: boolean;
}

type SortField = 'displayName' | 'accountRole' | 'planId' | 'createdAt' | 'notebooksCount' | 'totalSizeBytes' | 'avgDailyMinutes' | 'lastSeenAt';

export const AdminUsersTable: React.FC<AdminUsersTableProps> = ({
  users,
  plans = [],
  onChangeUserPlan,
  onChangeUserRole,
  onToggleAdminViewer,
  onRefresh,
  isRefreshing,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortField, setSortField] = useState<SortField>('lastSeenAt');
  const [sortAsc, setSortAsc] = useState<boolean>(false);
  const [updatingPlanUid, setUpdatingPlanUid] = useState<string | null>(null);
  const [updatingRoleUid, setUpdatingRoleUid] = useState<string | null>(null);
  const [updatingViewerUid, setUpdatingViewerUid] = useState<string | null>(null);
  const [planStatusMsg, setPlanStatusMsg] = useState<string | null>(null);

  const filteredAndSortedUsers = useMemo(() => {
    let result = users.slice();

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (u) =>
          u.displayName.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.uid.toLowerCase().includes(q)
      );
    }

    result.sort((a, b) => {
      let valA: any =
        sortField === 'planId'
          ? a.email === ADMIN_EMAIL
            ? 'ultra'
            : a.planId || 'free'
          : sortField === 'accountRole'
            ? a.accountRole || 'teacher'
            : a[sortField];
      let valB: any =
        sortField === 'planId'
          ? b.email === ADMIN_EMAIL
            ? 'ultra'
            : b.planId || 'free'
          : sortField === 'accountRole'
            ? b.accountRole || 'teacher'
            : b[sortField];

      if (typeof valA === 'string') {
        const cmp = valA.localeCompare(valB, 'el');
        return sortAsc ? cmp : -cmp;
      }

      valA = valA || 0;
      valB = valB || 0;
      return sortAsc ? valA - valB : valB - valA;
    });

    return result;
  }, [users, searchQuery, sortField, sortAsc]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(false);
    }
  };

  const exportCsv = () => {
    if (users.length === 0) return;
    const headers = [
      'UID',
      'Ονοματεπώνυμο',
      'Email',
      'Ρόλος',
      'Πλάνο',
      'Ημ/νία Εγγραφής',
      'Τελευταία Σύνδεση',
      'Αποθηκευμένα Αρχεία',
      'Δεσμευμένος Χώρος (Bytes)',
      'Δεσμευμένος Χώρος (Αναγνώσιμο)',
      'Μέσος Χρόνος/Ημέρα (Λεπτά)',
    ];

    const rows = users.map((u) => [
      `"${u.uid}"`,
      `"${u.displayName || ''}"`,
      `"${u.email || ''}"`,
      `"${u.accountRole === 'student' ? 'Μαθητής' : 'Καθηγητής'}"`,
      `"${u.email === ADMIN_EMAIL ? 'ULTRA' : (u.planId || 'free').toUpperCase()}"`,
      `"${u.createdAt || ''}"`,
      `"${u.lastSeenAt || ''}"`,
      u.notebooksCount || 0,
      u.totalSizeBytes || 0,
      `"${formatBytes(u.totalSizeBytes)}"`,
      u.avgDailyMinutes || 0,
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `explainboards_users_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-4">
      {/* Search and Action Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Αναζήτηση ονόματος, email..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-[#dfd8cb] text-xs font-bold text-[#1b2a4a] placeholder:text-slate-400 focus:outline-none focus:border-[#1b2a4a] focus:ring-1 focus:ring-[#1b2a4a]/20 transition"
          />
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#dfd8cb] text-xs font-bold text-[#1b2a4a] hover:bg-[#efebe3] transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#1b2a4a] ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? 'Ανανέωση...' : 'Ανανέωση'}</span>
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1b2a4a] text-white text-xs font-bold hover:bg-[#152238] shadow-xs transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Εξαγωγή CSV</span>
          </button>
        </div>
      </div>

      {/* Plan change feedback */}
      {planStatusMsg && (
        <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
          {planStatusMsg}
        </div>
      )}

      {/* Table Container */}
      <div className="ipados-liquid-glass bg-[#fdfbf7]/80 backdrop-blur-2xl border border-white/85 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#dfd8cb] bg-[#efebe3]/40 text-[#64748b] font-bold uppercase tracking-wider text-[10.5px]">
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('displayName')}
                    className="flex items-center gap-1 hover:text-[#1b2a4a] cursor-pointer"
                  >
                    <span>Χρήστης</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('accountRole')}
                    className="flex items-center gap-1 hover:text-[#1b2a4a] cursor-pointer"
                  >
                    <GraduationCap className="w-3 h-3" />
                    <span>Ρόλος</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('planId')}
                    className="flex items-center gap-1 hover:text-[#1b2a4a] cursor-pointer"
                  >
                    <Crown className="w-3 h-3" />
                    <span>Πλάνο</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 text-center whitespace-nowrap">
                  <span className="inline-flex items-center gap-1 text-[#1b2a4a]" title="Δικαιώματα προβολής (μόνο ανάγνωση & προσομοιώσεις) του χώρου του Admin">
                    <Eye className="w-3 h-3" />
                    <span>Admin View</span>
                  </span>
                </th>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('createdAt')}
                    className="flex items-center gap-1 hover:text-[#1b2a4a] cursor-pointer"
                  >
                    <span>Εγγραφή</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-4 text-center">
                  <button
                    type="button"
                    onClick={() => toggleSort('notebooksCount')}
                    className="flex items-center gap-1 mx-auto hover:text-[#1b2a4a] cursor-pointer"
                  >
                    <span>Αρχεία</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('totalSizeBytes')}
                    className="flex items-center gap-1 hover:text-[#1b2a4a] cursor-pointer"
                  >
                    <span>Χώρος</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('avgDailyMinutes')}
                    className="flex items-center gap-1 hover:text-[#1b2a4a] cursor-pointer"
                  >
                    <span>Χρόνος / Ημέρα</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('lastSeenAt')}
                    className="flex items-center gap-1 hover:text-[#1b2a4a] cursor-pointer"
                  >
                    <span>Τελευταία Σύνδεση</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#dfd8cb]/60">
              {filteredAndSortedUsers.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500 font-semibold">
                    Δεν βρέθηκαν χρήστες που να ταιριάζουν με την αναζήτηση.
                  </td>
                </tr>
              ) : (
                filteredAndSortedUsers.map((u) => {
                  const regDate = u.createdAt
                    ? new Date(u.createdAt).toLocaleDateString('el-GR', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })
                    : '—';

                  const lastSeenDate = u.lastSeenAt
                    ? new Date(u.lastSeenAt).toLocaleString('el-GR', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '—';

                  const isAdminUser =
                    (u.email || '').trim().toLowerCase() === ADMIN_EMAIL.toLowerCase();
                  const rawPlanId = (u.planId || 'free').toLowerCase();
                  const effectiveSelectPlanId =
                    plans.length === 0 || plans.some((p) => p.id === rawPlanId)
                      ? rawPlanId
                      : 'free';
                  return (
                    <tr
                      key={u.uid}
                      className={`transition-colors text-[#2c3e50] ${
                        isAdminUser
                          ? 'bg-[#eef3f8]/90 hover:bg-[#eef3f8] border-l-4 border-l-[#1b2a4a] shadow-2xs'
                          : 'hover:bg-white/60'
                      }`}
                    >
                      {/* User Info (Avatar + Name + Email) */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          {u.photoURL ? (
                            <img
                              src={u.photoURL}
                              alt=""
                              className={`w-8 h-8 rounded-full object-cover shrink-0 ${
                                isAdminUser ? 'ring-2 ring-[#1b2a4a] border border-white' : 'border border-slate-200'
                              }`}
                            />
                          ) : (
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs ${
                              isAdminUser ? 'bg-[#1b2a4a] text-white ring-2 ring-[#1b2a4a]/40' : 'bg-slate-700 text-white'
                            }`}>
                              {(u.displayName || u.email || 'U')[0].toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="font-extrabold text-[#1b2a4a] truncate">
                                {u.displayName || 'Χρήστης'}
                              </p>
                              {isAdminUser && (
                                <span className="px-1.5 py-0.5 rounded-md bg-[#1b2a4a] text-white text-[9.5px] font-black uppercase tracking-wider shrink-0 shadow-2xs">
                                  Admin (Εσύ)
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 truncate" title={u.email || u.uid}>
                              {u.email || (
                                <span className="text-[10px] text-slate-400 font-mono">
                                  UID: {u.uid.slice(0, 12)}...
                                </span>
                              )}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Account Role Selector (Καθηγητής / Μαθητής) */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <select
                            aria-label={`Ρόλος χρήστη ${u.displayName || u.email}`}
                            value={u.accountRole === 'student' ? 'student' : 'teacher'}
                            disabled={updatingRoleUid === u.uid || !onChangeUserRole}
                            onChange={async (e) => {
                              if (!onChangeUserRole) return;
                              const nextRole = e.target.value === 'student' ? 'student' : 'teacher';
                              setUpdatingRoleUid(u.uid);
                              setPlanStatusMsg(null);
                              try {
                                await onChangeUserRole(u, nextRole);
                                setPlanStatusMsg(
                                  `✅ Ο ρόλος του χρήστη «${u.displayName || u.email}» αποθηκεύτηκε ως ${
                                    nextRole === 'teacher' ? 'Καθηγητής' : 'Μαθητής'
                                  }.`
                                );
                              } catch (err: any) {
                                setPlanStatusMsg(
                                  `⚠️ Σφάλμα αλλαγής ρόλου: ${err?.message || 'Δοκίμασε ξανά.'}`
                                );
                              } finally {
                                setUpdatingRoleUid(null);
                              }
                            }}
                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-extrabold focus:outline-none cursor-pointer disabled:opacity-50 ${
                              u.accountRole === 'student'
                                ? 'bg-[#f5f2eb] border-[#d6cfc2] text-[#4b6075]'
                                : 'bg-[#eef3f8] border-[#c8d6e5] text-[#1b2a4a]'
                            }`}
                          >
                            <option value="teacher">Καθηγητής</option>
                            <option value="student">Μαθητής</option>
                          </select>
                          {updatingRoleUid === u.uid && (
                            <RefreshCw className="w-3 h-3 animate-spin text-[#1b2a4a]" />
                          )}
                        </div>
                      </td>

                      {/* Plan Selector */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        {isAdminUser ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#7c3aed] text-white text-[10.5px] font-black uppercase tracking-wider shadow-2xs">
                            <Crown className="w-3 h-3" />
                            <span>ULTRA (Admin)</span>
                          </span>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <select
                              aria-label={`Πλάνο χρήστη ${u.displayName || u.email}`}
                              value={effectiveSelectPlanId}
                              disabled={updatingPlanUid === u.uid || !onChangeUserPlan}
                              onChange={async (e) => {
                                if (!onChangeUserPlan) return;
                                const nextPlanId = e.target.value;
                                setUpdatingPlanUid(u.uid);
                                setPlanStatusMsg(null);
                                try {
                                  await onChangeUserPlan(u, nextPlanId);
                                  const matchedPlan = plans.find((p) => p.id === nextPlanId);
                                  setPlanStatusMsg(
                                    `✅ Το πλάνο του χρήστη «${u.displayName || u.email}» άλλαξε σε ${
                                      matchedPlan?.name || nextPlanId.toUpperCase()
                                    }.`
                                  );
                                } catch (err: any) {
                                  setPlanStatusMsg(
                                    `⚠️ Σφάλμα αλλαγής πλάνου: ${err?.message || 'Δοκίμασε ξανά.'}`
                                  );
                                } finally {
                                  setUpdatingPlanUid(null);
                                }
                              }}
                              className="px-2.5 py-1 rounded-lg bg-white border border-[#dfd8cb] text-[11px] font-extrabold text-[#1b2a4a] focus:outline-none focus:border-[#1b2a4a] cursor-pointer disabled:opacity-50"
                            >
                              {(plans.length > 0
                                ? plans
                                : [
                                    { id: 'free', name: 'FREE' },
                                    { id: 'plus', name: 'PLUS' },
                                    { id: 'ultra', name: 'ULTRA' },
                                  ]
                              ).map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name}
                                </option>
                              ))}
                            </select>
                            {updatingPlanUid === u.uid && (
                              <RefreshCw className="w-3 h-3 animate-spin text-[#1b2a4a]" />
                            )}
                          </div>
                        )}
                      </td>

                      {/* Admin Workspace Read-Only Viewer Toggle (Ματάκι) */}
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        {isAdminUser ? (
                          <span className="text-[10.5px] font-bold text-slate-400">—</span>
                        ) : (
                          <button
                            type="button"
                            disabled={updatingViewerUid === u.uid || !onToggleAdminViewer}
                            onClick={async () => {
                              if (!onToggleAdminViewer) return;
                              const nextEnabled = !Boolean(u.canViewAdminWorkspace);
                              setUpdatingViewerUid(u.uid);
                              setPlanStatusMsg(null);
                              try {
                                await onToggleAdminViewer(u, nextEnabled);
                                setPlanStatusMsg(
                                  nextEnabled
                                    ? `👁️ Ενεργοποιήθηκε το Admin View (μόνο προβολή & Sim) για «${u.displayName || u.email}».`
                                    : `🔒 Απενεργοποιήθηκε το Admin View για «${u.displayName || u.email}».`
                                );
                              } catch (err: any) {
                                setPlanStatusMsg(
                                  `⚠️ Σφάλμα αλλαγής Admin View: ${err?.message || 'Δοκίμασε ξανά.'}`
                                );
                              } finally {
                                setUpdatingViewerUid(null);
                              }
                            }}
                            title={
                              u.canViewAdminWorkspace
                                ? 'Ενεργό Admin View (Μόνο προβολή & Sim των αρχείων σου) — Κλικ για απενεργοποίηση'
                                : 'Ανενεργό — Κλικ για να μπορεί ο χρήστης να βλέπει μόνο για ανάγνωση & Sim όλα τα δικά σου αρχεία'
                            }
                            aria-label={`Admin View για ${u.displayName || u.email}`}
                            className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-extrabold transition cursor-pointer disabled:opacity-50 ${
                              u.canViewAdminWorkspace
                                ? 'bg-[#1b2a4a] text-white border-[#1b2a4a] shadow-xs hover:bg-[#234978]'
                                : 'bg-[#fdfbf7]/85 text-slate-500 border-[#dfd8cb] hover:bg-white hover:text-[#1b2a4a] hover:border-[#1b2a4a]/40'
                            }`}
                          >
                            {updatingViewerUid === u.uid ? (
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            ) : u.canViewAdminWorkspace ? (
                              <Eye className="w-3.5 h-3.5" />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5" />
                            )}
                            <span>{u.canViewAdminWorkspace ? 'ON' : 'OFF'}</span>
                          </button>
                        )}
                      </td>

                      {/* Registration Date */}
                      <td className="py-3 px-4 whitespace-nowrap text-slate-600 font-medium">
                        {regDate}
                      </td>

                      {/* Saved Notebooks Count */}
                      <td className="py-3 px-4 text-center">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg font-extrabold tabular-nums border ${
                          isAdminUser
                            ? 'bg-[#1b2a4a] border-[#1b2a4a] text-white shadow-2xs'
                            : 'bg-[#eef3f8] border border-[#1b2a4a]/20 text-[#1b2a4a]'
                        }`}>
                          <FileText className={`w-3 h-3 ${isAdminUser ? 'text-white' : 'text-[#1b2a4a]'}`} />
                          <span>{u.notebooksCount || 0}</span>
                        </span>
                      </td>

                      {/* Storage Occupied */}
                      <td className="py-3 px-4 whitespace-nowrap tabular-nums">
                        <div className="flex items-center gap-1.5">
                          <span className={`font-extrabold ${isAdminUser ? 'text-[#1b2a4a]' : 'text-slate-800'}`}>
                            {formatBytes(u.totalSizeBytes)}
                          </span>
                          {isAdminUser && (
                            <span className="text-[10px] font-bold text-[#1b2a4a]/70">
                              (Admin)
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Average Daily Time */}
                      <td className="py-3 px-4 whitespace-nowrap font-bold text-[#1b2a4a] tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-[#1b2a4a]/60" />
                          <span>{formatMinutesLabel(u.avgDailyMinutes)}</span>
                        </span>
                      </td>

                      {/* Last Seen */}
                      <td className="py-3 px-4 whitespace-nowrap text-[11px] text-slate-500 font-semibold">
                        {lastSeenDate}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
