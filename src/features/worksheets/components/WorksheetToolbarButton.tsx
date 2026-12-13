import React, { Suspense, lazy, useEffect, useState } from 'react';
import { ClipboardList } from 'lucide-react';
import { getActiveCanvasLocale } from '../../../i18n/canvasLocale';
import type { EditorTopToolbarCtx } from '../../../components/toolbar/EditorTopToolbar';

const LazyWorksheetLeftDock = lazy(() => import('./WorksheetLeftDock'));

export const WorksheetToolbarButton: React.FC<{ ctx: EditorTopToolbarCtx }> = ({ ctx }) => {
  const [isOpen, setIsOpen] = useState(false);
  const locale = getActiveCanvasLocale() === 'el' ? 'el' : 'en';
  const isEl = locale === 'el';

  // Close dock when switching notebooks
  useEffect(() => {
    setIsOpen(false);
  }, [ctx.activeNotebook?.id]);

  return (
    <>
      <button
        type="button"
        data-popover-trigger="worksheet"
        onClick={() => {
          ctx.setShowLayersPanel?.(false);
          ctx.setShowShapeLibraryPanel?.(false);
          ctx.setShowWidthPopover?.(false);
          ctx.setShowColorPopover?.(false);
          setIsOpen((v) => !v);
        }}
        className={`relative flex items-center justify-center p-1.5 xl:gap-1.5 xl:px-2.5 xl:py-1.5 rounded-lg font-bold text-[11px] transition cursor-pointer ${
          isOpen
            ? 'bg-[#4a6278] text-white shadow-xs'
            : 'bg-[#f4efe6]/85 hover:bg-[#e9e3d7] text-[#1b2a4a] border border-[#dfd8cb]'
        }`}
        title={isEl ? 'Ψηφιακό Φύλλο Εργασίας (Εργαλειοθήκη Καθηγητή)' : 'Digital Worksheet Builder'}
        aria-label={isEl ? 'Φύλλο Εργασίας' : 'Worksheet'}
      >
        <ClipboardList className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden xl:inline">{isEl ? 'Φύλλο' : 'Sheet'}</span>
      </button>

      {isOpen && (
        <Suspense fallback={null}>
          <LazyWorksheetLeftDock ctx={ctx} onClose={() => setIsOpen(false)} />
        </Suspense>
      )}
    </>
  );
};
