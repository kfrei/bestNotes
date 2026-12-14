/**
 * Dynamically loaded ONLY inside the native iPadOS Capacitor container (0 KB in Web initial bundle).
 * Wires Apple Pencil 2 Double-Tap -> Eraser, Apple Pencil Pro Squeeze -> Color/Tool Palette,
 * and HDMI External Display clean-canvas projector relay.
 */

import type React from 'react';
import type { Notebook, ToolType } from '../../types/note';
import {
  isNativeHdmiReceiver,
  notifyNativeHdmiReceiverReady,
  queryNativeHdmiStatus,
} from './ipadNativeBridge';

export interface IpadNativeBridgeContext {
  viewMode: 'landing' | 'editor' | 'library';
  isCleanProjectorMode: boolean;
  isLivePdfMode: boolean;
  activeTool: ToolType;
  setActiveTool: React.Dispatch<React.SetStateAction<ToolType>>;
  lastNonEraserToolRef: React.MutableRefObject<ToolType>;
  setSqueezePalettePos: React.Dispatch<React.SetStateAction<{ x: number; y: number } | null>>;
  activeCanvasRef: React.MutableRefObject<HTMLCanvasElement | null>;
  pageWidth: number;
  pageHeight: number;
  hasHdmiReceiverRef: React.MutableRefObject<boolean>;
  latestHdmiPayloadRef: React.MutableRefObject<any>;
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
  setActiveNotebookId: React.Dispatch<React.SetStateAction<string>>;
  setActivePageIndex: React.Dispatch<React.SetStateAction<number>>;
  setIsSimulating: React.Dispatch<React.SetStateAction<boolean>>;
  setSimCircuitSwitchClosed: React.Dispatch<React.SetStateAction<boolean>>;
  setSimShowElectrons: React.Dispatch<React.SetStateAction<boolean>>;
  setSimParticleStyle: React.Dispatch<React.SetStateAction<'blue-electrons' | 'green-energy'>>;
  setSimFlowDirection: React.Dispatch<React.SetStateAction<'electrons' | 'conventional'>>;
  setSimShowDarkWireTrack: React.Dispatch<React.SetStateAction<boolean>>;
  setSimSpeedMultiplier: React.Dispatch<React.SetStateAction<number>>;
  setViewMode: React.Dispatch<React.SetStateAction<'landing' | 'editor' | 'library'>>;
  setIsLiveTvBroadcasting?: React.Dispatch<React.SetStateAction<boolean>>;
  eraserSize?: 'small' | 'medium' | 'large';
  eraserSubType?: string;
  strokeColor?: string;
  zoomRef?: React.MutableRefObject<number>;
  isAuthResolved?: boolean;
  importFilesAsDocument?: (files: File[], forceNewNotebook?: boolean) => Promise<void> | void;
  showToast: (msg: string) => void;
}

/**
 * Apple Pencil hover preview (like GoodNotes): while the Pencil hovers just above the screen,
 * show a tiny dot for pen/pencil/highlighter or a circle matching the eraser size.
 * Pure DOM + transform updates (no React re-renders) to keep 120Hz drawing untouched.
 */
function attachPencilHoverPreview(
  ctxRef: React.MutableRefObject<IpadNativeBridgeContext>
): () => void {
  const el = document.createElement('div');
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText =
    'position:fixed;left:0;top:0;pointer-events:none;z-index:99999;border-radius:9999px;' +
    'display:none;will-change:transform;box-sizing:border-box;';
  document.body.appendChild(el);

  let hideTimer = 0;
  let visible = false;

  const hide = () => {
    if (visible) {
      el.style.display = 'none';
      visible = false;
    }
  };

  const eraserRadius = (p: IpadNativeBridgeContext) => {
    const precision = p.eraserSubType === 'precision';
    if (p.eraserSize === 'medium') return precision ? 13 : 18;
    if (p.eraserSize === 'large') return precision ? 46 : 60;
    return precision ? 6 : 10;
  };

  const onMove = (ev: PointerEvent) => {
    if (ev.pointerType !== 'pen') return;
    const p = ctxRef.current;
    const target = ev.target as Element | null;
    const overCanvas = Boolean(target && target.closest && target.closest('canvas'));
    const tool = p.activeTool;
    const isInkTool = tool === 'pen' || tool === 'pencil' || tool === 'highlighter';
    const isEraser = tool === 'eraser';
    // Only while hovering (Pencil not touching) over the page in the Editor
    if (ev.buttons !== 0 || !overCanvas || p.viewMode !== 'editor' || (!isInkTool && !isEraser)) {
      hide();
      return;
    }

    const zoom = Math.max(0.2, p.zoomRef?.current || 1);
    let size: number;
    if (isEraser) {
      size = Math.max(8, eraserRadius(p) * 2 * zoom);
      el.style.background = 'rgba(148, 163, 184, 0.16)';
      el.style.border = '1.5px solid rgba(71, 85, 105, 0.75)';
    } else {
      size = tool === 'highlighter' ? 6 : 3.5;
      el.style.background = p.strokeColor || '#111827';
      el.style.border = '0.5px solid rgba(255,255,255,0.85)';
    }
    el.style.width = `${size}px`;
    el.style.height = `${size}px`;
    el.style.transform = `translate3d(${ev.clientX - size / 2}px, ${ev.clientY - size / 2}px, 0)`;
    if (!visible) {
      el.style.display = 'block';
      visible = true;
    }

    // Hover events stop when the Pencil moves away from the screen
    window.clearTimeout(hideTimer);
    hideTimer = window.setTimeout(hide, 180);
  };

  const onDownOrLeave = (ev: PointerEvent) => {
    if (ev.pointerType === 'pen') hide();
  };

  window.addEventListener('pointermove', onMove, { passive: true, capture: true });
  window.addEventListener('pointerdown', onDownOrLeave, { passive: true, capture: true });
  window.addEventListener('pointerleave', onDownOrLeave, { passive: true, capture: true });
  window.addEventListener('pointercancel', onDownOrLeave, { passive: true, capture: true });

  return () => {
    window.clearTimeout(hideTimer);
    window.removeEventListener('pointermove', onMove, true);
    window.removeEventListener('pointerdown', onDownOrLeave, true);
    window.removeEventListener('pointerleave', onDownOrLeave, true);
    window.removeEventListener('pointercancel', onDownOrLeave, true);
    el.remove();
  };
}

export function attachIpadNativeBridge(
  ctxRef: React.MutableRefObject<IpadNativeBridgeContext>
): () => void {
  document.documentElement.classList.add('bn-native-ipad');
  const onDoubleTap = () => {
    const p = ctxRef.current;
    if (p.viewMode !== 'editor' || p.isCleanProjectorMode || p.isLivePdfMode) return;
    if (p.activeTool === 'eraser') {
      const restoreTool =
        p.lastNonEraserToolRef.current && p.lastNonEraserToolRef.current !== 'eraser'
          ? p.lastNonEraserToolRef.current
          : 'pen';
      p.setActiveTool(restoreTool);
      p.showToast(restoreTool === 'highlighter' ? 'Μαρκαδόρος' : 'Πένα');
    } else {
      p.lastNonEraserToolRef.current = p.activeTool;
      p.setActiveTool('eraser');
      p.showToast('Σβήστρα');
    }
  };

  const onSqueeze = (ev: Event) => {
    const p = ctxRef.current;
    if (p.viewMode !== 'editor' || p.isCleanProjectorMode || p.isLivePdfMode) return;
    const detail = (ev as CustomEvent<{ x?: number | null; y?: number | null }>).detail;

    p.setSqueezePalettePos((prev) => {
      if (prev) return null;

      let targetX = p.pageWidth / 2;
      let targetY = Math.min(p.pageHeight * 0.35, 360);

      const canvas = p.activeCanvasRef.current;
      if (canvas && typeof detail?.x === 'number' && typeof detail?.y === 'number') {
        const rect = canvas.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const relX = ((detail.x - rect.left) / rect.width) * p.pageWidth;
          const relY = ((detail.y - rect.top) / rect.height) * p.pageHeight;
          if (Number.isFinite(relX) && Number.isFinite(relY)) {
            targetX = relX;
            targetY = relY;
          }
        }
      }
      return { x: targetX, y: targetY };
    });
  };

  window.addEventListener('explainboards:pencil-double-tap', onDoubleTap);
  window.addEventListener('explainboards:pencil-squeeze', onSqueeze);

  if (ctxRef.current.isCleanProjectorMode && isNativeHdmiReceiver()) {
    const w = window as Window & { __explainboardsReceiveNativeHdmi?: (data: any) => void };
    w.__explainboardsReceiveNativeHdmi = (d: any) => {
      if (!d || d.type !== 'sync-state') return;
      const p = ctxRef.current;
      if (d.activeNotebook && d.activeNotebook.id) {
        p.setNotebooks((prev) => {
          const exists = prev.some((n) => n.id === d.activeNotebook.id);
          return exists
            ? prev.map((n) => (n.id === d.activeNotebook.id ? d.activeNotebook : n))
            : [d.activeNotebook, ...prev];
        });
      }
      if (d.activeNotebookId) p.setActiveNotebookId(d.activeNotebookId);
      if (typeof d.activePageIndex === 'number') p.setActivePageIndex(d.activePageIndex);
      if (typeof d.isSimulating === 'boolean') p.setIsSimulating(d.isSimulating);
      if (typeof d.simCircuitSwitchClosed === 'boolean') {
        p.setSimCircuitSwitchClosed(d.simCircuitSwitchClosed);
      }
      if (typeof d.simShowElectrons === 'boolean') p.setSimShowElectrons(d.simShowElectrons);
      if (d.simParticleStyle) p.setSimParticleStyle(d.simParticleStyle);
      if (d.simFlowDirection) p.setSimFlowDirection(d.simFlowDirection);
      if (typeof d.simShowDarkWireTrack === 'boolean') {
        p.setSimShowDarkWireTrack(d.simShowDarkWireTrack);
      }
      if (typeof d.simSpeedMultiplier === 'number') {
        p.setSimSpeedMultiplier(d.simSpeedMultiplier);
      }
      p.setViewMode('editor');
    };
    notifyNativeHdmiReceiverReady();

    return () => {
      window.removeEventListener('explainboards:pencil-double-tap', onDoubleTap);
      window.removeEventListener('explainboards:pencil-squeeze', onSqueeze);
      delete w.__explainboardsReceiveNativeHdmi;
    };
  }

  const onHdmiStatus = (ev: Event) => {
    const detail = (ev as CustomEvent<{ connected?: boolean }>).detail;
    const connected = Boolean(detail?.connected);
    const p = ctxRef.current;
    p.hasHdmiReceiverRef.current = connected;
    (window as any).__bnNativeHdmiConnected = connected;
    if (connected) {
      (window as any).__bnNativeHdmiOnly = true;
      p.setIsLiveTvBroadcasting?.(true);
      p.showToast('HDMI Προβολή 16:9: Ενεργή (Μόνο Σελίδα)');
    } else if ((window as any).__bnNativeHdmiOnly) {
      (window as any).__bnNativeHdmiOnly = false;
      p.setIsLiveTvBroadcasting?.(false);
    }
  };

  const onHdmiReady = () => {
    const p = ctxRef.current;
    p.hasHdmiReceiverRef.current = true;
    (window as any).__bnNativeHdmiConnected = true;
    (window as any).__bnNativeHdmiOnly = true;
    p.setIsLiveTvBroadcasting?.(true);
  };

  let queuedExternalFile: File | null = null;

  const flushQueuedExternalFile = () => {
    if (!queuedExternalFile) return;
    const p = ctxRef.current;
    if (!p.isAuthResolved || !p.importFilesAsDocument) return;
    const file = queuedExternalFile;
    queuedExternalFile = null;
    p.showToast(`📄 Εισαγωγή «${file.name}»...`);
    void p.importFilesAsDocument([file], true);
  };

  (window as any).__ebFlushQueuedExternalFile = flushQueuedExternalFile;

  const receiveExternalFile = (detail?: { name?: string; mimeType?: string; base64?: string }) => {
    if (!detail?.base64) return;
    const p = ctxRef.current;
    try {
      const bin = atob(detail.base64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) {
        bytes[i] = bin.charCodeAt(i);
      }
      const file = new File([bytes], detail.name || 'Imported.pdf', {
        type: detail.mimeType || 'application/pdf',
      });
      queuedExternalFile = file;
      if (p.isAuthResolved && p.importFilesAsDocument) {
        flushQueuedExternalFile();
      } else {
        p.showToast(`📄 Προετοιμασία «${file.name}»...`);
      }
    } catch (err) {
      console.warn('[iPadNative] Failed to decode incoming external file:', err);
      p.showToast('Αδυναμία ανάγνωσης του αρχείου.');
    }
  };

  const onExternalFileOpen = (ev: Event) => {
    receiveExternalFile((ev as CustomEvent<{ name?: string; mimeType?: string; base64?: string }>).detail);
  };
  (window as any).__ebReceiveExternalFile = receiveExternalFile;

  // NOTE: Native HDMI 16:9 receiver (`?tv=1&hdmi=1&nativeHdmi=1`) is driven exclusively by
  // LiveTvSenderEngine (with incremental stroke-add deltas & cached image blobs) — never
  // attach legacy `__bnNativeHdmiSend` full-notebook duplicate pushes!
  // Clean 16:9 page-only output only while a notebook is open in the Editor;
  // in Library / folders the external display mirrors the iPad exactly.
  const setHdmiViewMode = (mode: string) => {
    try {
      (window as any)?.webkit?.messageHandlers?.explainboardsNative?.postMessage({
        type: 'hdmi-accessory',
        enabled: mode === 'editor',
      });
    } catch {
      // ignore
    }
  };
  (window as any).__bnSetHdmiViewMode = setHdmiViewMode;
  setHdmiViewMode(ctxRef.current.viewMode);
  const detachPencilHover = attachPencilHoverPreview(ctxRef);
  window.addEventListener('explainboards:hdmi-status', onHdmiStatus);
  window.addEventListener('explainboards:hdmi-ready', onHdmiReady);
  window.addEventListener('explainboards:open-external-file', onExternalFileOpen);
  try {
    (window as any)?.webkit?.messageHandlers?.explainboardsNative?.postMessage({
      type: 'external-file-ready',
    });
  } catch {
    // ignore
  }
  queryNativeHdmiStatus();

  return () => {
    delete (window as any).__bnNativeHdmiSend;
    delete (window as any).__bnSetHdmiViewMode;
    delete (window as any).__ebReceiveExternalFile;
    delete (window as any).__ebFlushQueuedExternalFile;
    detachPencilHover();
    window.removeEventListener('explainboards:pencil-double-tap', onDoubleTap);
    window.removeEventListener('explainboards:pencil-squeeze', onSqueeze);
    window.removeEventListener('explainboards:hdmi-status', onHdmiStatus);
    window.removeEventListener('explainboards:hdmi-ready', onHdmiReady);
    window.removeEventListener('explainboards:open-external-file', onExternalFileOpen);
  };
}
