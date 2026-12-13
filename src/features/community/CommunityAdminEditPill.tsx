import React, { useEffect, useState } from 'react';
import { Check, Globe, Loader2, Save } from 'lucide-react';
import type { Notebook } from '../../types/note';
import {
  flushCommunityAdminEditNotebook,
  getCommunityAdminSaveStatus,
  scheduleCommunityAdminEditSync,
  subscribeCommunityAdminSaveStatus,
} from './communityAdminSync';

export const CommunityAdminEditPill: React.FC<{ activeNotebook: Notebook }> = ({ activeNotebook }) => {
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>(() =>
    getCommunityAdminSaveStatus()
  );

  useEffect(() => {
    return subscribeCommunityAdminSaveStatus(() => {
      setStatus(getCommunityAdminSaveStatus());
    });
  }, []);

  useEffect(() => {
    scheduleCommunityAdminEditSync(activeNotebook);
  }, [activeNotebook]);

  useEffect(() => {
    return () => {
      void flushCommunityAdminEditNotebook(activeNotebook);
    };
    // Flush latest snapshot when leaving the notebook/editor
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeNotebook.id]);

  return (
    <div
      data-ui-panel="true"
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed right-4 top-[104px] z-[99998] inline-flex items-center gap-2 px-3 py-1.5 rounded-xl ipados-liquid-glass bg-[#fdfbf7]/90 backdrop-blur-xl border border-[#b9c4ce] shadow-[0_8px_24px_-8px_rgba(27,42,74,0.22)] text-xs font-bold text-[#1b2a4a] select-none"
    >
      <Globe className="w-3.5 h-3.5 text-[#234978] shrink-0" />
      <span>Δημόσιο Κοινότητας (Admin)</span>
      <span className="text-[11px] font-semibold text-[#5c768d]">
        {status === 'saving' ? (
          <span className="inline-flex items-center gap-1 text-[#234978]">
            <Loader2 className="w-3 h-3 animate-spin" />
            Αποθήκευση...
          </span>
        ) : status === 'saved' ? (
          <span className="inline-flex items-center gap-1 text-[#236b47]">
            <Check className="w-3 h-3" />
            Αποθηκεύτηκε για όλους
          </span>
        ) : status === 'error' ? (
          <span className="text-[#7f1d2d]">Σφάλμα αποθήκευσης</span>
        ) : (
          <span>Αυτόματη αποθήκευση</span>
        )}
      </span>
      <button
        type="button"
        onClick={() => {
          void flushCommunityAdminEditNotebook(activeNotebook);
        }}
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#1b2a4a] hover:bg-[#234978] text-white text-[11px] font-bold transition cursor-pointer"
        title="Άμεση αποθήκευση αλλαγών για όλους τους χρήστες στην Κοινότητα"
      >
        <Save className="w-3 h-3" />
        <span>Αποθήκευση</span>
      </button>
    </div>
  );
};

export default CommunityAdminEditPill;
