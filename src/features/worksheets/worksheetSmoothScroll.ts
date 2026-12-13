/**
 * Smooth GPU-accelerated vertical glide scroll for Digital Worksheet Navigation.
 * Animates the workspace `panY` transform smoothly through all intermediate pages
 * and blocks so students & teachers always feel spatial orientation (e.g. Step 1 -> 10),
 * while live-updating the left navigation highlight on every frame and using 0 RAF when idle.
 */

export interface SmoothWorksheetScrollDeps {
  applyPaperTransformDirect: (
    nextZoom: number,
    nextPanX: number,
    nextPanY: number,
    commitReactState?: boolean,
    syncPageIndex?: boolean
  ) => void;
  cancelScrollMomentum?: () => void;
  panRef: { current: { x: number; y: number } };
  zoomRef: { current: number };
  getPageTopOffset?: (pageIdx: number) => number;
  setActivePageIndex?: (idx: number) => void;
  activeDrawingPageIndexRef?: { current: number };
}

let activeGlideRafId = 0;
let activeCancelCleanup: (() => void) | null = null;

export function cancelWorksheetSmoothGlide(): void {
  if (activeGlideRafId) {
    window.cancelAnimationFrame(activeGlideRafId);
    activeGlideRafId = 0;
  }
  if (activeCancelCleanup) {
    activeCancelCleanup();
    activeCancelCleanup = null;
  }
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function highlightWorksheetBlockBriefly(blockId: string): void {
  if (typeof document === 'undefined') return;
  const el = document.querySelector(`[data-worksheet-block-id="${blockId}"]`) as HTMLElement | null;
  if (!el) return;
  el.style.transition = 'box-shadow 220ms ease';
  const prevShadow = el.style.boxShadow;
  el.style.boxShadow = '0 0 0 3px rgba(35, 73, 120, 0.52)';
  window.setTimeout(() => {
    el.style.boxShadow = prevShadow;
  }, 1050);
}

/**
 * Smoothly glides the GPU-transformed paper stack to `blockId` on `pageIdx`,
 * invoking `onFrame()` while travelling so the left `Ενότητες` menu highlights
 * every intermediate step as it passes through the viewport.
 */
export function smoothGlideToWorksheetBlock(
  deps: SmoothWorksheetScrollDeps,
  params: {
    blockId: string;
    pageIdx: number;
    blockY: number;
    isLivePdfMode: boolean;
    onFrame?: () => void;
    onDone?: () => void;
  }
): void {
  if (typeof window === 'undefined') return;
  cancelWorksheetSmoothGlide();
  deps.cancelScrollMomentum?.();

  const { blockId, pageIdx, blockY, isLivePdfMode, onFrame, onDone } = params;
  const zoom = deps.zoomRef.current || 1;
  const startPanY = deps.panRef.current.y;
  const panX = deps.panRef.current.x;

  // Prefer exact live DOM measurement (captures Student Mode anti-overlap offsets & exact gaps)
  const targetViewportTop = isLivePdfMode ? 88 : 138;
  const el = document.querySelector<HTMLElement>(`[data-worksheet-block-id="${blockId}"]`);
  let targetPanY: number;

  if (el) {
    const rect = el.getBoundingClientRect();
    const deltaScreenY = rect.top - targetViewportTop;
    targetPanY = startPanY - deltaScreenY;
  } else {
    const pageTop = deps.getPageTopOffset ? deps.getPageTopOffset(pageIdx) : pageIdx * 1240;
    const docY = pageTop + Math.max(0, blockY - 64);
    targetPanY = -docY * zoom;
  }

  // Clamp top margin cleanly so page 0 never overshoots past the top paper cushion
  const maxTopPanY = Math.round(32 * zoom);
  if (targetPanY > maxTopPanY) {
    targetPanY = maxTopPanY;
  }

  const dist = Math.abs(targetPanY - startPanY);
  if (dist < 6) {
    deps.setActivePageIndex?.(pageIdx);
    if (deps.activeDrawingPageIndexRef) deps.activeDrawingPageIndexRef.current = pageIdx;
    deps.applyPaperTransformDirect(zoom, panX, targetPanY, true, true);
    highlightWorksheetBlockBriefly(blockId);
    onDone?.();
    return;
  }

  // Snappy, distance-aware glide duration: ~280ms nearby, ~560-720ms across multiple pages
  const durationMs = Math.max(280, Math.min(720, Math.round(240 + dist * 0.19)));
  const startTime = performance.now();

  const onUserInterrupt = () => {
    cancelWorksheetSmoothGlide();
  };
  window.addEventListener('wheel', onUserInterrupt, { passive: true, once: true });
  window.addEventListener('touchstart', onUserInterrupt, { passive: true, once: true });
  activeCancelCleanup = () => {
    window.removeEventListener('wheel', onUserInterrupt);
    window.removeEventListener('touchstart', onUserInterrupt);
  };

  const step = (now: number) => {
    const elapsed = now - startTime;
    const progress = Math.min(1, elapsed / durationMs);
    const eased = easeInOutCubic(progress);
    const curPanY = startPanY + (targetPanY - startPanY) * eased;

    if (progress < 1) {
      deps.applyPaperTransformDirect(zoom, panX, curPanY, false, false);
      onFrame?.();
      activeGlideRafId = window.requestAnimationFrame(step);
    } else {
      cancelWorksheetSmoothGlide();
      deps.setActivePageIndex?.(pageIdx);
      if (deps.activeDrawingPageIndexRef) deps.activeDrawingPageIndexRef.current = pageIdx;
      deps.applyPaperTransformDirect(zoom, panX, targetPanY, true, true);
      highlightWorksheetBlockBriefly(blockId);
      onDone?.();
    }
  };

  activeGlideRafId = window.requestAnimationFrame(step);
}
