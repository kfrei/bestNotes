import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Loader2, Trash2, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import { deleteCurrentUserAccountCompletely } from '../../services/accountDeletionService';
import { ADMIN_EMAIL } from '../../features/admin/services/userStatsService';

export interface DeleteAccountModalProps {
  user: User;
  onClose: () => void;
  onAccountDeleted: () => void;
}

export const DeleteAccountModal: React.FC<DeleteAccountModalProps> = ({
  user,
  onClose,
  onAccountDeleted,
}) => {
  const [confirmWord, setConfirmWord] = useState('');
  const [password, setPassword] = useState('');
  const [needsPassword, setNeedsPassword] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isAdmin = (user.email || '').trim().toLowerCase() === ADMIN_EMAIL.toLowerCase();
  const normalized = confirmWord
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
  const isConfirmed = normalized === 'ΔΙΑΓΡΑΦΗ' || normalized === 'DELETE';

  const handleConfirmDelete = async () => {
    if (!isConfirmed || isDeleting) return;
    setErrorMsg(null);
    setIsDeleting(true);
    try {
      const res = await deleteCurrentUserAccountCompletely(
        user,
        needsPassword ? password : undefined
      );
      if (res.requiresPasswordReauth) {
        setNeedsPassword(true);
        setErrorMsg(
          'Για λόγους ασφαλείας της Google/Firebase, πληκτρολόγησε τον κωδικό πρόσβασής σου για να ολοκληρωθεί η διαγραφή.'
        );
        setIsDeleting(false);
        return;
      }
      onAccountDeleted();
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        setErrorMsg('Ο κωδικός πρόσβασης δεν είναι σωστός. Δοκίμασε ξανά.');
      } else if (code === 'auth/popup-closed-by-user') {
        setErrorMsg('Η επιβεβαίωση σύνδεσης ακυρώθηκε. Δοκίμασε ξανά για να ολοκληρωθεί η διαγραφή.');
      } else {
        setErrorMsg(err?.message || 'Αδυναμία διαγραφής λογαριασμού. Δοκίμασε ξανά.');
      }
      setIsDeleting(false);
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100020] flex items-center justify-center p-4 bg-[#1b2a4a]/35 backdrop-blur-md"
      onClick={() => {
        if (!isDeleting) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Οριστική Διαγραφή Λογαριασμού"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md ipados-liquid-glass bg-[#fdfbf7]/95 backdrop-blur-2xl border border-white/90 rounded-2xl shadow-[0_24px_60px_-14px_rgba(27,42,74,0.34),inset_0_1px_0_rgba(255,255,255,0.96)] p-5 sm:p-6 space-y-4 text-[#1b2a4a]"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#fdf2f2] border border-[#f5c2c2] text-[#991b1b] flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-black text-[#1b2a4a] leading-tight">
                Οριστική Διαγραφή Λογαριασμού
              </h2>
              <p className="text-[11px] text-[#64748b] font-medium truncate max-w-[260px]">
                {user.email || user.displayName || user.uid}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isDeleting}
            onClick={onClose}
            className="p-1.5 rounded-lg bg-[#f3efe6] hover:bg-[#e7e1d4] border border-[#dfd8cb] text-[#475569] transition cursor-pointer disabled:opacity-50"
            aria-label="Κλείσιμο"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isAdmin && (
          <div className="p-2.5 rounded-lg bg-[#fff7ed] border border-[#fed7aa] text-[11px] font-bold text-[#9a3412]">
            ⚠️ Προσοχή: Αυτός είναι ο λογαριασμός διαχειριστή (Admin). Βεβαιώσου ότι δεν πατάς διαγραφή κατά λάθος.
          </div>
        )}

        {/* Explanation */}
        <div className="p-3 rounded-xl bg-[#f7f4ee] border border-[#dfd8cb] text-xs text-[#334155] space-y-1.5 leading-relaxed">
          <p className="font-bold text-[#1b2a4a]">
            Η ενέργεια αυτή δεν αναιρείται και θα διαγράψει μόνιμα από το Firebase:
          </p>
          <ul className="list-disc pl-4 space-y-0.5 text-[11.5px]">
            <li>Τον λογαριασμό σύνδεσής σου (Firebase Authentication)</li>
            <li>Όλα τα προσωπικά σου τετράδια, φύλλα εργασίας και φακέλους</li>
            <li>Τους δημοσιευμένους συνδέσμους Live PDF και το προφίλ σου</li>
          </ul>
        </div>

        {/* Confirmation Input */}
        <div className="space-y-1.5">
          <label className="block text-[11.5px] font-bold text-[#1b2a4a]">
            Για επιβεβαίωση, πληκτρολόγησε <span className="text-[#991b1b] font-black">ΔΙΑΓΡΑΦΗ</span>:
          </label>
          <input
            type="text"
            value={confirmWord}
            disabled={isDeleting}
            onChange={(e) => setConfirmWord(e.target.value)}
            placeholder="ΔΙΑΓΡΑΦΗ"
            autoComplete="off"
            className="w-full px-3 py-2 rounded-lg bg-white border border-[#d6cfc2] text-xs font-bold text-[#1b2a4a] placeholder:text-slate-400 focus:outline-none focus:border-[#991b1b]"
          />
        </div>

        {/* Password re-auth input when Firebase requires recent login for email/password accounts */}
        {needsPassword && (
          <div className="space-y-1.5">
            <label className="block text-[11.5px] font-bold text-[#1b2a4a]">
              Κωδικός πρόσβασης (επιβεβαίωση ασφαλείας):
            </label>
            <input
              type="password"
              value={password}
              disabled={isDeleting}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3 py-2 rounded-lg bg-white border border-[#d6cfc2] text-xs font-bold text-[#1b2a4a] focus:outline-none focus:border-[#1b2a4a]"
            />
          </div>
        )}

        {errorMsg && (
          <div className="p-2.5 rounded-lg bg-[#fdf2f2] border border-[#f5c2c2] text-[11.5px] font-bold text-[#991b1b]">
            {errorMsg}
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg bg-[#f3efe6] hover:bg-[#e7e1d4] border border-[#dfd8cb] text-xs font-bold text-[#1b2a4a] transition cursor-pointer disabled:opacity-50"
          >
            Ακύρωση
          </button>
          <button
            type="button"
            disabled={!isConfirmed || isDeleting || (needsPassword && !password.trim())}
            onClick={handleConfirmDelete}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#991b1b] hover:bg-[#7f1d1d] disabled:opacity-45 text-white text-xs font-bold shadow-xs transition cursor-pointer"
          >
            {isDeleting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Διαγραφή...</span>
              </>
            ) : (
              <>
                <Trash2 className="w-3.5 h-3.5" />
                <span>Οριστική Διαγραφή</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default DeleteAccountModal;
