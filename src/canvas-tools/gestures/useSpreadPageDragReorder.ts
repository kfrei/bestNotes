import { useEffect, useRef, useState } from 'react';
import type React from 'react';

export interface SpreadDragState {
  fromIdx: number;
  overIdx: number;
  dx: number;
  dy: number;
}

interface UseSpreadPageDragReorderOpts {
  enabled: boolean;
  isLightweightDocMode: boolean;
  pageCount: number;
  tool: string;
  pencilOnlyMode: boolean;
  zoomRef: React.MutableRefObject<number>;
  workspaceRef: React.RefObject<HTMLDivElement | null>;
  reorderPageAtIndex?: (fromIdx: number, toIdx: number) => void;
}

export function useSpreadPageDragReorder({
  enabled,
  isLightweightDocMode,
  pageCount,
  tool,
  pencilOnlyMode,
  zoomRef,
  workspaceRef,
  reorderPageAtIndex,
}: UseSpreadPageDragReorderOpts) {
  const [spreadDrag, setSpreadDrag] = useState<SpreadDragState | null>(null);
  const spreadDragRef = useRef<SpreadDragState | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const pressOriginRef = useRef<{
    idx: number;
    startX: number;
    startY: number;
    pointerId: number;
  } | null>(null);

  const clearTimer = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  useEffect(() => {
    if (!enabled) {
      clearTimer();
      pressOriginRef.current = null;
      spreadDragRef.current = null;
      setSpreadDrag(null);
      return;
    }

    const findSpreadPageAtPoint = (clientX: number, clientY: number): number | null => {
      const ws = workspaceRef.current;
      if (!ws) return null;
      const cards = ws.querySelectorAll<HTMLElement>('[data-spread-page-idx]');
      for (let i = 0; i < cards.length; i++) {
        const rect = cards[i].getBoundingClientRect();
        if (
          clientX >= rect.left &&
          clientX <= rect.right &&
          clientY >= rect.top &&
          clientY <= rect.bottom
        ) {
          const idx = Number(cards[i].dataset.spreadPageIdx);
          if (Number.isFinite(idx)) return idx;
        }
      }
      return null;
    };

    const onWinPointerMove = (ev: PointerEvent) => {
      const press = pressOriginRef.current;
      if (!press || ev.pointerId !== press.pointerId) return;

      if (!spreadDragRef.current) {
        if (Math.hypot(ev.clientX - press.startX, ev.clientY - press.startY) > 10) {
          clearTimer();
          pressOriginRef.current = null;
        }
        return;
      }

      ev.preventDefault();
      ev.stopPropagation();
      const dx = ev.clientX - press.startX;
      const dy = ev.clientY - press.startY;
      const hitIdx = findSpreadPageAtPoint(ev.clientX, ev.clientY);
      const nextOver = hitIdx !== null ? hitIdx : spreadDragRef.current.overIdx;
      const nextState: SpreadDragState = {
        fromIdx: spreadDragRef.current.fromIdx,
        overIdx: nextOver,
        dx,
        dy,
      };
      spreadDragRef.current = nextState;
      setSpreadDrag(nextState);
    };

    const finishDrag = (ev: PointerEvent) => {
      const press = pressOriginRef.current;
      if (press && ev.pointerId !== press.pointerId) return;
      clearTimer();
      const active = spreadDragRef.current;
      pressOriginRef.current = null;
      if (active) {
        ev.preventDefault();
        ev.stopPropagation();
        if (reorderPageAtIndex && active.overIdx !== active.fromIdx) {
          reorderPageAtIndex(active.fromIdx, active.overIdx);
        }
        spreadDragRef.current = null;
        setSpreadDrag(null);
      }
    };

    window.addEventListener('pointermove', onWinPointerMove, { capture: true, passive: false });
    window.addEventListener('pointerup', finishDrag, { capture: true });
    window.addEventListener('pointercancel', finishDrag, { capture: true });
    return () => {
      clearTimer();
      window.removeEventListener('pointermove', onWinPointerMove, { capture: true });
      window.removeEventListener('pointerup', finishDrag, { capture: true });
      window.removeEventListener('pointercancel', finishDrag, { capture: true });
    };
  }, [enabled, reorderPageAtIndex, workspaceRef]);

  const handlePageCardPointerDown = (
    pageIdx: number,
    e: React.PointerEvent,
    immediate = false
  ) => {
    if (!enabled || isLightweightDocMode || !reorderPageAtIndex || pageCount <= 1) return;
    if (!immediate && (e.target as HTMLElement | null)?.closest('button')) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    if (!immediate) {
      // Never interfere with Apple Pencil / active Pen drawing
      const isTouchAllowed =
        e.pointerType === 'touch' && (pencilOnlyMode || tool === 'pan' || tool === 'lasso');
      const isMouseAllowed = e.pointerType === 'mouse' && (tool === 'pan' || tool === 'lasso');
      if (!isTouchAllowed && !isMouseAllowed) return;
    } else {
      e.preventDefault();
      e.stopPropagation();
    }

    clearTimer();
    const startX = e.clientX;
    const startY = e.clientY;
    const pointerId = e.pointerId;
    pressOriginRef.current = { idx: pageIdx, startX, startY, pointerId };

    if (immediate) {
      const nextDrag: SpreadDragState = { fromIdx: pageIdx, overIdx: pageIdx, dx: 0, dy: 0 };
      spreadDragRef.current = nextDrag;
      setSpreadDrag(nextDrag);
      return;
    }

    longPressTimerRef.current = window.setTimeout(() => {
      const nextDrag: SpreadDragState = { fromIdx: pageIdx, overIdx: pageIdx, dx: 0, dy: 0 };
      spreadDragRef.current = nextDrag;
      setSpreadDrag(nextDrag);
      try {
        (window as any)?.webkit?.messageHandlers?.explainboardsNative?.postMessage?.({
          type: 'haptic',
          style: 'medium',
        });
      } catch {
        // ignore
      }
    }, 340);
  };

  const getSpreadDragCardStyle = (pageIdx: number): React.CSSProperties | undefined => {
    if (!spreadDrag || spreadDrag.fromIdx !== pageIdx) return undefined;
    const z = Math.max(0.15, zoomRef.current || 1);
    return {
      transform: `translate3d(${spreadDrag.dx / z}px, ${spreadDrag.dy / z}px, 0) scale(1.03)`,
      zIndex: 60,
      pointerEvents: 'none',
      boxShadow: '0 24px 48px -12px rgba(27,42,74,0.35)',
    };
  };

  return {
    spreadDrag,
    spreadDragRef,
    handlePageCardPointerDown,
    getSpreadDragCardStyle,
  };
}
