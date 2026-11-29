/**
 * Live 16:9 Interactive Board Sender (WebRTC-first, 0 Firestore writes while P2P open),
 * Browser Fullscreen Tracker, HDMI BroadcastChannel & External Projector Window Mirror.
 */

import { useEffect } from 'react';
import type React from 'react';
import type { Notebook } from '../../types/note';
import type { LiveTvSenderEngine } from '../../utils/liveTvSync';

export interface UseLiveTvSenderAndProjectorParams {
  activeNotebook: Notebook;
  activeNotebookId: string;
  activePageIndex: number;
  pageWidth: number;
  viewMode: 'landing' | 'editor' | 'library';
  isFullBleedWidth: boolean;
  isLiveTvBroadcasting: boolean;
  isTvReceiverMode: boolean;
  isCleanProjectorMode: boolean;
  isExternalProjectorOpen: boolean;
  setIsExternalProjectorOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsBrowserFullscreen: React.Dispatch<React.SetStateAction<boolean>>;
  setLiveTvStatus: React.Dispatch<
    React.SetStateAction<{
      connected: boolean;
      mode: 'webrtc' | 'cloud' | 'waiting';
      latencyMs: number | null;
    }>
  >;
  isSimulating: boolean;
  simCircuitSwitchClosed: boolean;
  simShowElectrons: boolean;
  simParticleStyle: 'blue-electrons' | 'green-energy';
  simFlowDirection: 'electrons' | 'conventional';
  simShowDarkWireTrack: boolean;
  simSpeedMultiplier: number;
  isSpringSimulating: boolean;
  isSpringPaused: boolean;
  springSimElapsedRef: React.MutableRefObject<number>;
  draggingSpringMassRef: React.MutableRefObject<any>;
  isDrawingRef: React.MutableRefObject<boolean>;
  lastEraserPtRef: React.MutableRefObject<any>;
  liveTvSenderRef: React.MutableRefObject<LiveTvSenderEngine | null>;
  workspaceRef: React.MutableRefObject<HTMLDivElement | null>;
  zoomRef: React.MutableRefObject<number>;
  panRef: React.MutableRefObject<{ x: number; y: number }>;
  projectorWinRef: React.MutableRefObject<Window | null>;
  staticCanvasRef: React.MutableRefObject<HTMLCanvasElement | null>;
  simCanvasRef: React.MutableRefObject<HTMLCanvasElement | null>;
  activeCanvasRef: React.MutableRefObject<HTMLCanvasElement | null>;
  hdmiChannelRef: React.MutableRefObject<BroadcastChannel | null>;
  hasHdmiReceiverRef: React.MutableRefObject<boolean>;
  latestHdmiPayloadRef: React.MutableRefObject<any>;
}

export function useLiveTvSenderAndProjectorEffects(params: UseLiveTvSenderAndProjectorParams): void {
  const {
    activeNotebook,
    activeNotebookId,
    activePageIndex,
    pageWidth,
    viewMode,
    isFullBleedWidth,
    isLiveTvBroadcasting,
    isTvReceiverMode,
    isCleanProjectorMode,
    isExternalProjectorOpen,
    setIsExternalProjectorOpen,
    setIsBrowserFullscreen,
    setLiveTvStatus,
    isSimulating,
    simCircuitSwitchClosed,
    simShowElectrons,
    simParticleStyle,
    simFlowDirection,
    simShowDarkWireTrack,
    simSpeedMultiplier,
    isSpringSimulating,
    isSpringPaused,
    springSimElapsedRef,
    draggingSpringMassRef,
    isDrawingRef,
    lastEraserPtRef,
    liveTvSenderRef,
    workspaceRef,
    zoomRef,
    panRef,
    projectorWinRef,
    staticCanvasRef,
    simCanvasRef,
    activeCanvasRef,
    hdmiChannelRef,
    hasHdmiReceiverRef,
    latestHdmiPayloadRef,
  } = params;

  // BroadcastChannel + Native iPadOS HDMI sync when local receiver is open
  useEffect(() => {
    if (isCleanProjectorMode || !hasHdmiReceiverRef.current) return;
    if (hdmiChannelRef.current) {
      hdmiChannelRef.current.postMessage(latestHdmiPayloadRef.current);
    }
    (window as any).__bnNativeHdmiSend?.(latestHdmiPayloadRef.current);
  }, [
    isCleanProjectorMode,
    activeNotebook,
    activeNotebookId,
    activePageIndex,
    isSimulating,
    simCircuitSwitchClosed,
    simShowElectrons,
    simParticleStyle,
    simFlowDirection,
    simShowDarkWireTrack,
    simSpeedMultiplier,
    hasHdmiReceiverRef,
    hdmiChannelRef,
    latestHdmiPayloadRef,
  ]);

  // Browser Fullscreen state tracker
  useEffect(() => {
    const syncFs = () => {
      const fs = Boolean(document.fullscreenElement || (document as any).webkitFullscreenElement);
      setIsBrowserFullscreen(fs);
    };
    syncFs();
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs);
    return () => {
      document.removeEventListener('fullscreenchange', syncFs);
      document.removeEventListener('webkitfullscreenchange', syncFs);
    };
  }, [setIsBrowserFullscreen]);

  // WebRTC P2P Sender Engine lifecycle (starts OFF on startup, lazy-imports liveTvSync)
  useEffect(() => {
    if (!isLiveTvBroadcasting || isTvReceiverMode || isCleanProjectorMode) {
      liveTvSenderRef.current?.destroy();
      liveTvSenderRef.current = null;
      setLiveTvStatus({ connected: false, mode: 'waiting', latencyMs: null });
      return;
    }
    let cancelled = false;
    let sender: LiveTvSenderEngine | null = null;
    void import('../../utils/liveTvSync').then(({ LiveTvSenderEngine: SenderCtor }) => {
      if (cancelled) return;
      sender = new SenderCtor('default', (st) => {
        setLiveTvStatus(st);
      });
      liveTvSenderRef.current = sender;
    });
    return () => {
      cancelled = true;
      sender?.destroy();
      if (sender && liveTvSenderRef.current === sender) {
        liveTvSenderRef.current = null;
      }
    };
  }, [isLiveTvBroadcasting, isTvReceiverMode, isCleanProjectorMode, liveTvSenderRef, setLiveTvStatus]);

  // Committed pages & viewport sync from Sender
  useEffect(() => {
    const sender = liveTvSenderRef.current;
    if (
      !isLiveTvBroadcasting ||
      !sender ||
      isTvReceiverMode ||
      isCleanProjectorMode ||
      viewMode !== 'editor'
    ) {
      return;
    }
    if (!activeNotebook || activeNotebook.pages.length === 0) return;

    const wsWidth = workspaceRef.current?.clientWidth || window.innerWidth || 980;
    const wsHeight = workspaceRef.current?.clientHeight || window.innerHeight || 820;
    const senderBaseZ = isFullBleedWidth ? wsWidth / Math.max(200, pageWidth) : 1;

    if (!(isDrawingRef.current && lastEraserPtRef.current !== null)) {
      sender.sendPages({
        notebookId: activeNotebook.id || 'nb-tv-live',
        notebookTitle: activeNotebook.title || 'Live Σημείωση',
        activePageIndex,
        pages: activeNotebook.pages,
      });
    }
    sender.sendViewport({
      z: zoomRef.current,
      baseZ: senderBaseZ,
      px: panRef.current.x,
      py: panRef.current.y,
      w: wsWidth,
      h: wsHeight,
      pIdx: activePageIndex,
      pW: pageWidth,
    });
  }, [
    isLiveTvBroadcasting,
    isTvReceiverMode,
    isCleanProjectorMode,
    viewMode,
    activeNotebook,
    activePageIndex,
    pageWidth,
    isFullBleedWidth,
    isDrawingRef,
    lastEraserPtRef,
    liveTvSenderRef,
    panRef,
    workspaceRef,
    zoomRef,
  ]);

  // Decoupled simulation state push
  useEffect(() => {
    const sender = liveTvSenderRef.current;
    if (
      !isLiveTvBroadcasting ||
      !sender ||
      isTvReceiverMode ||
      isCleanProjectorMode ||
      viewMode !== 'editor'
    ) {
      return;
    }
    sender.sendSimState({
      isSimulating,
      simCircuitSwitchClosed,
      simShowElectrons,
      simParticleStyle,
      simFlowDirection,
      simShowDarkWireTrack,
      simSpeedMultiplier,
      isSpringSimulating,
      isSpringPaused,
      springElapsedSec: springSimElapsedRef.current,
      draggingSpringDispPx: draggingSpringMassRef.current?.currentDisplacementPx ?? null,
    });
  }, [
    isLiveTvBroadcasting,
    isTvReceiverMode,
    isCleanProjectorMode,
    viewMode,
    isSimulating,
    simCircuitSwitchClosed,
    simShowElectrons,
    simParticleStyle,
    simFlowDirection,
    simShowDarkWireTrack,
    simSpeedMultiplier,
    isSpringSimulating,
    isSpringPaused,
    draggingSpringMassRef,
    liveTvSenderRef,
    springSimElapsedRef,
  ]);

  // External Projector popup window canvas mirror
  useEffect(() => {
    if (!isExternalProjectorOpen) return;
    let raf = 0;
    const syncProjector = () => {
      const win = projectorWinRef.current;
      if (!win || win.closed) {
        setIsExternalProjectorOpen(false);
        return;
      }
      const projCanvas = win.document.getElementById('proj-canvas') as HTMLCanvasElement | null;
      const stCanvas = staticCanvasRef.current;
      if (projCanvas && stCanvas) {
        if (projCanvas.width !== stCanvas.width || projCanvas.height !== stCanvas.height) {
          projCanvas.width = stCanvas.width;
          projCanvas.height = stCanvas.height;
        }
        const pCtx = projCanvas.getContext('2d');
        if (pCtx) {
          pCtx.clearRect(0, 0, projCanvas.width, projCanvas.height);
          pCtx.drawImage(stCanvas, 0, 0);
          if (simCanvasRef.current && isSimulating) {
            pCtx.drawImage(simCanvasRef.current, 0, 0);
          }
          if (activeCanvasRef.current) {
            pCtx.drawImage(activeCanvasRef.current, 0, 0);
          }
        }
      }
      raf = window.requestAnimationFrame(syncProjector);
    };
    raf = window.requestAnimationFrame(syncProjector);
    return () => window.cancelAnimationFrame(raf);
  }, [
    isExternalProjectorOpen,
    isSimulating,
    activeCanvasRef,
    projectorWinRef,
    setIsExternalProjectorOpen,
    simCanvasRef,
    staticCanvasRef,
  ]);
}
