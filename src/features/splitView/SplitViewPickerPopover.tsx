import React, { useMemo, useState } from 'react';
import { Columns2, FileText, Plus, Search, X } from 'lucide-react';
import type { Notebook } from '../../types/note';
import { isShowcaseNotebook } from '../../services/storage';

export interface SplitViewPickerPopoverProps {
  isOpen: boolean;
  isSplitActive: boolean;
  activeNotebookId: string;
  secondaryNotebookId?: string;
  openNotebookIds: string[];
  notebooks: Notebook[];
  isAdminViewerMode?: boolean;
  onSelectNotebook: (notebookId: string) => void;
  onCreateNewBlankRight?: () => void;
  onCloseSplitView: () => void;
  onClosePopover: () => void;
}

/**
 * Warm Liquid Glass file picker anchored to the Split View (Option A: Columns2) button
 * right next to the `+` tab button in the top Editor bar.
 */
export const SplitViewPickerPopover: React.FC<SplitViewPickerPopoverProps> = ({
  isOpen,
  isSplitActive,
  activeNotebookId,
  secondaryNotebookId,
  openNotebookIds,
  notebooks,
  isAdminViewerMode = false,
  onSelectNotebook,
  onCreateNewBlankRight,
  onCloseSplitView,
  onClosePopover,
}) => {
  const [query, setQuery] = useState('');

  const { openTabs, libraryNotes } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const eligible = notebooks.filter((nb) => {
      if (nb.id === activeNotebookId) return false;
      if (!q) return true;
      return (
        (nb.title || '').toLowerCase().includes(q) ||
        (nb.folder || '').toLowerCase().includes(q)
      );
    });

    const openSet = new Set(openNotebookIds);
    const tabs = eligible.filter((nb) => openSet.has(nb.id));
    const rest = eligible
      .filter((nb) => !openSet.has(nb.id))
      .sort((a, b) => {
        const aShow = isShowcaseNotebook(a) ? 1 : 0;
        const bShow = isShowcaseNotebook(b) ? 1 : 0;
        if (aShow !== bShow) return aShow - bShow;
        return (b.updatedAt || '').localeCompare(a.updatedAt || '');
      })
      .slice(0, 30);

    return { openTabs: tabs, libraryNotes: rest };
  }, [notebooks, activeNotebookId, openNotebookIds, query]);

  if (!isOpen) return null;

  return (
    <div
      data-ui-panel="true"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed top-[46px] left-3 sm:left-auto z-[100035] w-[300px] sm:w-[320px] max-w-[92vw] rounded-xl bg-[#fdfbf7]/95 backdrop-blur-2xl border border-[#dfd8cb] shadow-[0_18px_45px_-12px_rgba(27,42,74,0.32)] text-[#1b2a4a] overflow-hidden"
    >
      {/* Header */}
      <div className="px-3 py-2 bg-[#f4f1ea]/90 border-b border-[#dfd8cb] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#1b2a4a]">
          <Columns2 className="w-3.5 h-3.5 text-[#234978]" />
          <span>Προβολή 2 Αρχείων Δίπλα-Δίπλα</span>
        </div>
        <button
          type="button"
          onClick={onClosePopover}
          className="p-1 rounded-lg hover:bg-black/5 text-slate-500 hover:text-[#1b2a4a] transition cursor-pointer"
          aria-label="Κλείσιμο"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Search */}
      <div className="p-2 border-b border-[#e8e2d6]">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Αναζήτηση αρχείου ή φακέλου..."
            className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-white border border-[#dfd8cb] text-xs font-medium text-[#1b2a4a] placeholder:text-slate-400 focus:outline-none focus:border-[#234978]"
            autoFocus
          />
        </div>
      </div>

      {/* Quick actions */}
      <div className="px-2 pt-2 space-y-1">
        {isSplitActive && (
          <button
            type="button"
            onClick={onCloseSplitView}
            className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold transition cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Κλείσιμο Διπλής Προβολής (1 Αρχείο)</span>
          </button>
        )}
        {activeNotebookId && (
          <button
            type="button"
            onClick={() => onSelectNotebook(activeNotebookId)}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#1b2a4a] hover:bg-[#234978] border border-[#1b2a4a] text-white text-xs font-bold transition cursor-pointer"
          >
            <Columns2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span>Άνοιγμα Ιδίου Αρχείου Δίπλα (2η Προβολή)</span>
          </button>
        )}
        {!isAdminViewerMode && onCreateNewBlankRight && (
          <button
            type="button"
            onClick={onCreateNewBlankRight}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#eef3f8] hover:bg-[#e1ebf5] border border-[#c8d6e5] text-[#1b2a4a] text-xs font-bold transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#234978]" />
            <span>Νέα Κενή Σημείωση Δεξιά</span>
          </button>
        )}
      </div>

      {/* Notebook List */}
      <div className="max-h-[290px] overflow-y-auto p-2 space-y-2">
        {openTabs.length > 0 && (
          <div className="space-y-1">
            <div className="px-1.5 text-[10px] font-extrabold text-slate-400 tracking-wider">
              ΑΝΟΙΧΤΕΣ ΚΑΡΤΕΛΕΣ
            </div>
            {openTabs.map((nb) => {
              const isCurrentSecondary = nb.id === secondaryNotebookId;
              return (
                <button
                  key={nb.id}
                  type="button"
                  onClick={() => onSelectNotebook(nb.id)}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg border transition flex items-center justify-between gap-2 cursor-pointer ${
                    isCurrentSecondary
                      ? 'bg-[#1b2a4a] text-white border-[#1b2a4a]'
                      : 'bg-white/80 hover:bg-[#eef3f8] border-transparent hover:border-[#c8d6e5] text-[#1b2a4a]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-3.5 h-3.5 shrink-0 opacity-75" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{nb.title || 'Χωρίς τίτλο'}</div>
                      {nb.folder && (
                        <div className={`text-[10px] truncate ${isCurrentSecondary ? 'text-sky-200' : 'text-slate-400'}`}>
                          {nb.folder}
                        </div>
                      )}
                    </div>
                  </div>
                  <span className={`text-[10px] font-semibold shrink-0 ${isCurrentSecondary ? 'text-amber-200' : 'text-slate-400'}`}>
                    {nb.pages.length} σελ.
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <div className="space-y-1">
          <div className="px-1.5 text-[10px] font-extrabold text-slate-400 tracking-wider">
            ΒΙΒΛΙΟΘΗΚΗ
          </div>
          {libraryNotes.length === 0 ? (
            <div className="px-2 py-3 text-center text-xs text-slate-400">
              Δεν βρέθηκαν άλλα αρχεία.
            </div>
          ) : (
            libraryNotes.map((nb) => {
              const isCurrentSecondary = nb.id === secondaryNotebookId;
              return (
                <button
                  key={nb.id}
                  type="button"
                  onClick={() => onSelectNotebook(nb.id)}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg border transition flex items-center justify-between gap-2 cursor-pointer ${
                    isCurrentSecondary
                      ? 'bg-[#1b2a4a] text-white border-[#1b2a4a]'
                      : 'bg-white/80 hover:bg-[#eef3f8] border-transparent hover:border-[#c8d6e5] text-[#1b2a4a]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-3.5 h-3.5 shrink-0 opacity-75" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{nb.title || 'Χωρίς τίτλο'}</div>
                      {nb.folder && (
                        <div className={`text-[10px] truncate ${isCurrentSecondary ? 'text-sky-200' : 'text-slate-400'}`}>
                          {nb.folder}
                        </div>
                      )}
                    </div>
                  </div>
                  <span className={`text-[10px] font-semibold shrink-0 ${isCurrentSecondary ? 'text-amber-200' : 'text-slate-400'}`}>
                    {nb.pages.length} σελ.
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
