import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { buildSimUrl, getSimDisplayTitle, type SimLibraryItem } from './simLibraryCatalog';
import { useI18n } from '../../i18n/I18nContext';

export const SIM_SHEET_MIN_ZOOM = 0.55;
export const SIM_SHEET_MAX_ZOOM = 2.2;

export function clampSimSheetZoom(z: number): number {
  return Math.max(SIM_SHEET_MIN_ZOOM, Math.min(SIM_SHEET_MAX_ZOOM, Math.round(z * 100) / 100));
}

export interface SimSheetTabWorkspaceProps {
  sim: SimLibraryItem;
  zoom: number;
  onZoomChange: (nextZoom: number) => void;
  onInsertChartImage?: (dataUrl: string, title?: string) => void;
}

export const SimSheetTabWorkspace: React.FC<SimSheetTabWorkspaceProps> = ({
  sim,
  zoom,
  onZoomChange,
  onInsertChartImage,
}) => {
  const { locale } = useI18n();
  const deskRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const initialLocaleRef = useRef(locale);
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const onZoomChangeRef = useRef(onZoomChange);
  onZoomChangeRef.current = onZoomChange;

  // Push live language updates into the simulation iframe without reloading state
  useEffect(() => {
    try {
      iframeRef.current?.contentWindow?.postMessage(
        { type: 'explainboards-set-lang', lang: locale === 'en' ? 'en' : 'el' },
        window.location.origin
      );
    } catch {
      // ignore
    }
  }, [locale]);

  const [baseSize, setBaseSize] = useState<{ w: number; h: number }>({ w: 1060, h: 720 });

  // Measure available desk area so the sheet matches the viewport cleanly at 100%
  // and scales proportionally when zoomed in/out (leaving the top header bar untouched).
  useLayoutEffect(() => {
    const el = deskRef.current;
    if (!el) return;
    const measure = () => {
      const padX = window.innerWidth >= 640 ? 40 : 24;
      const padY = window.innerWidth >= 640 ? 40 : 24;
      const availW = Math.max(320, el.clientWidth - padX);
      const availH = Math.max(420, el.clientHeight - padY);
      setBaseSize({
        w: Math.min(1060, availW),
        h: availH,
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Intercept trackpad pinch / Ctrl+wheel on the desk wrapper (never browser-zoom the top header)
  useEffect(() => {
    const el = deskRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      const factor = Math.exp(-e.deltaY * 0.0045);
      onZoomChangeRef.current(clampSimSheetZoom(zoomRef.current * factor));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  // Intercept Cmd/Ctrl + / - / 0 keyboard shortcuts to zoom ONLY the simulation sheet
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      if (e.key === '+' || e.key === '=' || e.code === 'Equal' || e.code === 'NumpadAdd') {
        e.preventDefault();
        onZoomChangeRef.current(clampSimSheetZoom(zoomRef.current + 0.1));
      } else if (e.key === '-' || e.code === 'Minus' || e.code === 'NumpadSubtract') {
        e.preventDefault();
        onZoomChangeRef.current(clampSimSheetZoom(zoomRef.current - 0.1));
      } else if (e.key === '0' || e.code === 'Digit0' || e.code === 'Numpad0') {
        e.preventDefault();
        onZoomChangeRef.current(1);
      }
    };
    window.addEventListener('keydown', onKeyDown, { passive: false });
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Listen for postMessage events from inside the simulation iframe (chart insert + pinch-zoom)
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      const data = e.data;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'explainboards-sim-zoom-delta') {
        const factor =
          typeof data.scaleFactor === 'number' && Number.isFinite(data.scaleFactor) && data.scaleFactor > 0.2
            ? Math.max(0.8, Math.min(1.25, data.scaleFactor))
            : typeof data.deltaY === 'number' && Number.isFinite(data.deltaY)
            ? Math.exp(-data.deltaY * 0.0045)
            : null;
        if (factor) {
          onZoomChangeRef.current(clampSimSheetZoom(zoomRef.current * factor));
        }
        return;
      }
      if (
        onInsertChartImage &&
        data.type === 'explainboards-insert-sim-image' &&
        typeof data.dataUrl === 'string'
      ) {
        onInsertChartImage(data.dataUrl, typeof data.title === 'string' ? data.title : undefined);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [onInsertChartImage]);

  const scaledW = Math.round(baseSize.w * zoom);
  const scaledH = Math.round(baseSize.h * zoom);

  return (
    <div
      ref={deskRef}
      className="flex-1 min-h-0 w-full overflow-auto bg-[#f1f3f6] p-3 sm:p-5"
    >
      <div
        className="mx-auto relative"
        style={{
          width: `${scaledW}px`,
          height: `${scaledH}px`,
        }}
      >
        <div
          className="rounded-xl bg-[#f5f3ee] border border-[#dfd8cb] shadow-[0_12px_36px_-12px_rgba(27,42,74,0.16)] overflow-hidden flex flex-col"
          style={{
            width: `${baseSize.w}px`,
            height: `${baseSize.h}px`,
            transform: `scale(${zoom})`,
            transformOrigin: 'top left',
          }}
        >
          <iframe
            ref={iframeRef}
            key={sim.id}
            src={buildSimUrl(sim.url, initialLocaleRef.current)}
            title={getSimDisplayTitle(sim, locale)}
            className="w-full h-full border-0 bg-[#f5f3ee]"
            allow="fullscreen"
          />
        </div>
      </div>
    </div>
  );
};

export default SimSheetTabWorkspace;
