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
  sendNativeHdmiSync,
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
  showToast: (msg: string) => void;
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
      if (p.latestHdmiPayloadRef.current) {
        sendNativeHdmiSync(p.latestHdmiPayloadRef.current);
      }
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
    if (p.latestHdmiPayloadRef.current) {
      sendNativeHdmiSync(p.latestHdmiPayloadRef.current);
    }
  };

  (window as any).__bnNativeHdmiSend = sendNativeHdmiSync;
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
  window.addEventListener('explainboards:hdmi-status', onHdmiStatus);
  window.addEventListener('explainboards:hdmi-ready', onHdmiReady);
  queryNativeHdmiStatus();

  return () => {
    delete (window as any).__bnNativeHdmiSend;
    delete (window as any).__bnSetHdmiViewMode;
    window.removeEventListener('explainboards:pencil-double-tap', onDoubleTap);
    window.removeEventListener('explainboards:pencil-squeeze', onSqueeze);
    window.removeEventListener('explainboards:hdmi-status', onHdmiStatus);
    window.removeEventListener('explainboards:hdmi-ready', onHdmiReady);
  };
}
