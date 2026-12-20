import React, { useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eraser,
  Highlighter,
  Lasso,
  Maximize2,
  Minimize2,
  PenTool,
  Pointer,
  Type,
  Undo2,
  X,
} from 'lucide-react';
import type { ToolType } from '../../types/note';

export interface PresentationControlBarProps {
  activePageIndex: number;
  totalPages: number;
  activeTool: ToolType;
  showFullToolbar: boolean;
  onPrevSlide: () => void;
  onNextSlide: () => void;
  onSelectTool: (tool: ToolType) => void;
  onUndo: () => void;
  onToggleFullToolbar: () => void;
  onExit: () => void;
}

/**
 * Floating Two-Tier Warm Liquid Glass Presentation Control Bar (Slideshow Mode).
 * Keeps ALL PDF annotation & editor tools accessible while presenting any .pptx, .pdf, or native notebook.
 */
export const PresentationControlBar: React.FC<PresentationControlBarProps> = ({
  activePageIndex,
  totalPages,
  activeTool,
  showFullToolbar,
  onPrevSlide,
  onNextSlide,
  onSelectTool,
  onUndo,
  onToggleFullToolbar,
  onExit,
}) => {
  // Keyboard navigation: ArrowLeft/Right, PageUp/PageDown (presentation clickers), Space, Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        onExit();
      } else if (
        e.key === 'ArrowRight' ||
        e.key === 'PageDown' ||
        (e.key === ' ' && !e.shiftKey)
      ) {
        e.preventDefault();
        onNextSlide();
      } else if (
        e.key === 'ArrowLeft' ||
        e.key === 'PageUp' ||
        (e.key === ' ' && e.shiftKey)
      ) {
        e.preventDefault();
        onPrevSlide();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onExit, onNextSlide, onPrevSlide]);

  // Sync if user exits browser fullscreen via browser UI
  useEffect(() => {
    const onFsChange = () => {
      // Allow staying in presentation mode if fullscreen was denied or manually toggled
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const quickTools: Array<{ id: ToolType; label: string; icon: React.ReactNode }> = [
    { id: 'laser', label: 'Laser (L)', icon: <Pointer className="w-4 h-4" /> },
    { id: 'pen', label: 'Πένα (P)', icon: <PenTool className="w-4 h-4" /> },
    { id: 'highlighter', label: 'Μαρκαδόρος (H)', icon: <Highlighter className="w-4 h-4" /> },
    { id: 'eraser', label: 'Γόμα (E)', icon: <Eraser className="w-4 h-4" /> },
    { id: 'lasso', label: 'Λάσο (S)', icon: <Lasso className="w-4 h-4" /> },
    { id: 'text', label: 'Κείμενο (T)', icon: <Type className="w-4 h-4" /> },
  ];

  return (
    <div
      style={{ zIndex: 99950 }}
      className="fixed bottom-4 left-1/2 -translate-x-1/2 max-w-[96vw] flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#f7f5f0]/82 backdrop-blur-2xl backdrop-saturate-180 border border-white/85 shadow-[0_12px_36px_-10px_rgba(27,42,74,0.28),inset_0_1px_0_rgba(255,255,255,0.95)] select-none"
    >
      {/* Slide Prev / Counter / Next */}
      <div className="flex items-center gap-1 pr-2 border-r border-[#dfd8cb]">
        <button
          type="button"
          onClick={onPrevSlide}
          disabled={activePageIndex <= 0}
          title="Προηγούμενη διαφάνεια (←)"
          className="p-1.5 rounded-lg bg-[#fdfbf7]/85 hover:bg-white border border-[#dfd8cb] text-[#1b2a4a] disabled:opacity-35 transition cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="px-2 text-[12px] font-extrabold text-[#1b2a4a] tabular-nums whitespace-nowrap">
          {activePageIndex + 1} / {Math.max(1, totalPages)}
        </span>
        <button
          type="button"
          onClick={onNextSlide}
          disabled={activePageIndex >= totalPages - 1}
          title="Επόμενη διαφάνεια (→)"
          className="p-1.5 rounded-lg bg-[#fdfbf7]/85 hover:bg-white border border-[#dfd8cb] text-[#1b2a4a] disabled:opacity-35 transition cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Quick PDF-parity annotation tools */}
      <div className="flex items-center gap-1 pr-2 border-r border-[#dfd8cb]">
        {quickTools.map((t) => {
          const isActive = activeTool === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelectTool(t.id)}
              title={t.label}
              className={`p-1.5 rounded-lg border transition cursor-pointer ${
                isActive
                  ? 'bg-[#1b2a4a] text-white border-[#1b2a4a] shadow-xs'
                  : 'bg-[#fdfbf7]/75 hover:bg-white text-[#1b2a4a] border-[#dfd8cb]'
              }`}
            >
              {t.icon}
            </button>
          );
        })}
        <button
          type="button"
          onClick={onUndo}
          title="Αναίρεση (Cmd/Ctrl+Z)"
          className="p-1.5 rounded-lg bg-[#fdfbf7]/75 hover:bg-white border border-[#dfd8cb] text-[#1b2a4a] transition cursor-pointer"
        >
          <Undo2 className="w-4 h-4" />
        </button>
      </div>

      {/* Toggle full top toolbar (Sim, Worksheets, Colors, etc.) + Exit */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onToggleFullToolbar}
          title={showFullToolbar ? 'Απόκρυψη άνω εργαλειοθήκης' : 'Εμφάνιση όλων των εργαλείων'}
          className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
            showFullToolbar
              ? 'bg-[#234978] text-white border-[#234978]'
              : 'bg-[#fdfbf7]/85 hover:bg-white text-[#1b2a4a] border-[#dfd8cb]'
          }`}
        >
          {showFullToolbar ? (
            <Minimize2 className="w-3.5 h-3.5" />
          ) : (
            <Maximize2 className="w-3.5 h-3.5" />
          )}
          <span className="hidden sm:inline">Εργαλεία</span>
        </button>
        <button
          type="button"
          onClick={onExit}
          title="Έξοδος από Παρουσίαση (Esc)"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1b2a4a] hover:bg-[#234978] text-white text-[11px] font-bold transition cursor-pointer whitespace-nowrap"
        >
          <X className="w-3.5 h-3.5" />
          <span>Έξοδος</span>
        </button>
      </div>
    </div>
  );
};

export default PresentationControlBar;
