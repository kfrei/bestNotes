import React, { useEffect, useState } from 'react';
import { ClipboardPaste, X } from 'lucide-react';
import {
  clearEmbeddedSimClipboard,
  getEmbeddedSimClipboard,
  subscribeEmbeddedSimClipboard,
  type EmbeddedSimClipboardEntry,
} from './embeddedSimClipboard';
import { getSimLibraryItemById } from './simLibraryCatalog';

export interface EmbeddedSimPastePillProps {
  onPasteSim: (entry: EmbeddedSimClipboardEntry) => void;
}

export const EmbeddedSimPastePill: React.FC<EmbeddedSimPastePillProps> = ({ onPasteSim }) => {
  const [entry, setEntry] = useState<EmbeddedSimClipboardEntry | null>(() =>
    getEmbeddedSimClipboard()
  );

  useEffect(() => {
    const sync = () => setEntry(getEmbeddedSimClipboard());
    return subscribeEmbeddedSimClipboard(sync);
  }, []);

  // Support Cmd+V / Ctrl+V to paste the cut/copied simulation onto the current page
  useEffect(() => {
    if (!entry) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'v') return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      e.preventDefault();
      e.stopImmediatePropagation();
      onPasteSim(entry);
      if (entry.mode === 'cut') clearEmbeddedSimClipboard();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [entry, onPasteSim]);

  if (!entry) return null;
  const meta = getSimLibraryItemById(entry.simId);
  if (!meta) return null;

  return (
    <div
      data-ui-panel="true"
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed bottom-6 right-5 z-[99950] flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl ipados-liquid-glass bg-[#fdfbf7]/92 backdrop-blur-xl border border-white/85 ring-1 ring-[#1b2a4a]/15 shadow-[0_12px_30px_-8px_rgba(15,23,42,0.28)] select-none"
    >
      <button
        type="button"
        onClick={() => {
          onPasteSim(entry);
          if (entry.mode === 'cut') clearEmbeddedSimClipboard();
        }}
        className="flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#1b2a4a] hover:bg-[#234978] text-white text-xs font-bold cursor-pointer transition"
        title="Επικόλληση της προσομοίωσης στην τρέχουσα σελίδα"
      >
        <ClipboardPaste className="w-3.5 h-3.5" />
        <span>Επικόλληση: {meta.title}</span>
      </button>
      <button
        type="button"
        onClick={() => clearEmbeddedSimClipboard()}
        className="p-1 rounded-lg text-[#64748b] hover:text-[#1b2a4a] hover:bg-[#ede8dd] cursor-pointer transition"
        title="Ακύρωση"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};

export default EmbeddedSimPastePill;
