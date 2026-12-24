import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { ClipboardList } from 'lucide-react';
import { getActiveCanvasLocale } from '../../../i18n/canvasLocale';
import type { EditorTopToolbarCtx } from '../../../components/toolbar/EditorTopToolbar';

const LazyWorksheetLeftDock = lazy(() => import('./WorksheetLeftDock'));
const DOCK_OPEN_SESSION_KEY = 'explainboards_worksheet_dock_open_v1';

const isWorksheetNotebook = (nb?: { pages?: Array<{ worksheetBlocks?: unknown[] }> } | null): boolean =>
  Boolean(nb?.pages?.some((p) => Array.isArray(p.worksheetBlocks) && p.worksheetBlocks.length > 0));

export const WorksheetToolbarButton: React.FC<{ ctx: EditorTopToolbarCtx }> = ({ ctx }) => {
  const [isOpen, setIsOpen] = useState<boolean>(() => {
    if (isWorksheetNotebook(ctx.activeNotebook)) return true;
    if (typeof window === 'undefined') return false;
    try {
      return sessionStorage.getItem(DOCK_OPEN_SESSION_KEY) === '1';
    } catch {
      return false;
    }
  });
  const locale = getActiveCanvasLocale() === 'el' ? 'el' : 'en';
  const isEl = locale === 'el';
  const prevNbIdRef = useRef<string | undefined>(ctx.activeNotebook?.id);

  // Persist open state across browser refreshes in the same tab
  useEffect(() => {
    try {
      sessionStorage.setItem(DOCK_OPEN_SESSION_KEY, isOpen ? '1' : '0');
    } catch {
      // ignore
    }
  }, [isOpen]);

  // Auto-open left Worksheet dock when switching to a Worksheet notebook; close when switching to a regular note
  // (Skip initial hydration transition from placeholder 'nb-blank-1' so refresh preserves the user's open dock!)
  useEffect(() => {
    const curId = ctx.activeNotebook?.id;
    if (
      prevNbIdRef.current &&
      prevNbIdRef.current !== 'nb-blank-1' &&
      curId &&
      prevNbIdRef.current !== curId
    ) {
      setIsOpen(isWorksheetNotebook(ctx.activeNotebook));
    }
    prevNbIdRef.current = curId;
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
        title={isEl ? 'Διδακτικά Σενάρια (Εργαλειοθήκη Καθηγητή)' : 'Interactive Scenarios Builder'}
        aria-label={isEl ? 'Σενάρια' : 'Scenarios'}
      >
        <ClipboardList className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden xl:inline">{isEl ? 'Σενάρια' : 'Scenarios'}</span>
      </button>

      {isOpen && (
        <Suspense fallback={null}>
          <LazyWorksheetLeftDock ctx={ctx} onClose={() => setIsOpen(false)} />
        </Suspense>
      )}
    </>
  );
};
