import { useEffect, useRef } from 'react';
import type React from 'react';

interface UseFloatingPanelPageShiftArgs {
  viewMode: string;
  isCleanProjectorMode: boolean;
  showSimulationPanel: boolean;
  showShapeLibraryPanel: boolean;
  showLayersPanel: boolean;
  simPanelX: number;
  zoomRef: React.MutableRefObject<number>;
  panRef: React.MutableRefObject<{ x: number; y: number }>;
  paperTransformElRef: React.MutableRefObject<HTMLDivElement | null>;
  applyPaperTransformDirect: (
    nextZoom: number,
    nextPanX: number,
    nextPanY: number,
    commitReactState?: boolean,
    keepActivePage?: boolean
  ) => void;
}

/**
 * Smoothly re-evaluates the paper's horizontal resting offset whenever a floating panel
 * (Simulation, Shape Library, or Layers) opens, closes, or finishes being dragged to the opposite side.
 * Applies a brief 200ms transform transition ONLY during the shift, then clears it immediately
 * so 120Hz pinch-zoom & scrolling remain 100% instant.
 */
export function useFloatingPanelPageShiftEffect({
  viewMode,
  isCleanProjectorMode,
  showSimulationPanel,
  showShapeLibraryPanel,
  showLayersPanel,
  simPanelX,
  zoomRef,
  panRef,
  paperTransformElRef,
  applyPaperTransformDirect,
}: UseFloatingPanelPageShiftArgs) {
  const clearTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (viewMode !== 'editor' || isCleanProjectorMode) return;

    const triggerSmoothReshift = () => {
      const el = paperTransformElRef.current;
      const prevX = panRef.current.x;
      if (el) {
        el.style.transition = 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1)';
      }
      applyPaperTransformDirect(zoomRef.current, prevX, panRef.current.y, false, true);
      if (el) {
        if (clearTimerRef.current !== null) {
          window.clearTimeout(clearTimerRef.current);
        }
        clearTimerRef.current = window.setTimeout(() => {
          if (paperTransformElRef.current) {
            paperTransformElRef.current.style.transition = '';
          }
          clearTimerRef.current = null;
        }, 220);
      }
    };

    // Wait one animation frame so newly mounted/repositioned panels have valid getBoundingClientRect()
    const rafId = window.requestAnimationFrame(triggerSmoothReshift);

    // Also re-check after dragging Shape Library or Layers panels (which manage their own DOM pos)
    const onPointerUp = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target?.closest(
          '[data-popover-panel="library"], [data-popover-panel="layers"], [data-popover-panel="simulation"]'
        )
      ) {
        window.requestAnimationFrame(triggerSmoothReshift);
      }
    };

    const anyPanelOpen = showSimulationPanel || showShapeLibraryPanel || showLayersPanel;
    if (anyPanelOpen) {
      window.addEventListener('pointerup', onPointerUp, { passive: true });
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      if (anyPanelOpen) {
        window.removeEventListener('pointerup', onPointerUp);
      }
    };
  }, [
    viewMode,
    isCleanProjectorMode,
    showSimulationPanel,
    showShapeLibraryPanel,
    showLayersPanel,
    simPanelX,
    zoomRef,
    panRef,
    paperTransformElRef,
    applyPaperTransformDirect,
  ]);
}
