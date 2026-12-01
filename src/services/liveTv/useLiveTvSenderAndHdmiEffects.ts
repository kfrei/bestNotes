/**
 * Live 16:9 Interactive Board Sender (WebRTC-first, 0 Firestore writes while P2P open),
 * Browser Fullscreen Tracker, HDMI BroadcastChannel & External Projector Window Mirror.
 */

import { useEffect, useRef, useState } from 'react';
import type React from 'react';
import type { Notebook, NotePage } from '../../types/note';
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
  showPendulumStopwatch: boolean;
  pendulumStopwatchRunning: boolean;
  pendulumStopwatchElapsedMs: number;
  pendulumStopwatchPos: { x: number; y: number };
  pendulumStopwatchWidth: number;
  pendulumStopwatchAccumMsRef: React.MutableRefObject<number>;
  showHeatStopwatch: boolean;
  heatStopwatchRunning: boolean;
  heatStopwatchElapsedMs: number;
  heatStopwatchPos: { x: number; y: number };
  heatStopwatchWidth: number;
  heatStopwatchLiveMsRef: React.MutableRefObject<number>;
  heatSimSpeed: 1 | 2 | 5;
  forceSimAnim: any;
  atomReactionAnim: any;
  heatSimRunning: boolean;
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
    showPendulumStopwatch,
    pendulumStopwatchRunning,
    pendulumStopwatchElapsedMs,
    pendulumStopwatchPos,
    pendulumStopwatchWidth,
    pendulumStopwatchAccumMsRef,
    showHeatStopwatch,
    heatStopwatchRunning,
    heatStopwatchElapsedMs,
    heatStopwatchPos,
    heatStopwatchWidth,
    heatStopwatchLiveMsRef,
    heatSimSpeed,
    forceSimAnim,
    atomReactionAnim,
    heatSimRunning,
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

  // BroadcastChannel sync when local clean-projector tab is open (Native iPadOS HDMI uses LiveTvSenderEngine below)
  useEffect(() => {
    if (isCleanProjectorMode || !hasHdmiReceiverRef.current) return;
    if (hdmiChannelRef.current && !(window as any).__bnNativeHdmiConnected) {
      hdmiChannelRef.current.postMessage(latestHdmiPayloadRef.current);
    }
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

  const [senderReadyTick, setSenderReadyTick] = useState(0);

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
      setSenderReadyTick((t) => t + 1);
    });
    const onHdmiReady = () => {
      void import('../../utils/liveTvSync').then((m) => m.resetNativeHdmiBlobCache());
      setSenderReadyTick((t) => t + 1);
    };
    window.addEventListener('explainboards:hdmi-ready', onHdmiReady);
    return () => {
      cancelled = true;
      window.removeEventListener('explainboards:hdmi-ready', onHdmiReady);
      sender?.destroy();
      if (sender && liveTvSenderRef.current === sender) {
        liveTvSenderRef.current = null;
      }
    };
  }, [isLiveTvBroadcasting, isTvReceiverMode, isCleanProjectorMode, liveTvSenderRef, setLiveTvStatus]);

  const lastSentPagesSnapRef = useRef<{
    notebookId: string;
    activePageIndex: number;
    pages: NotePage[];
    readyTick: number;
  } | null>(null);

  // Committed pages & viewport sync from Sender (uses O(1) single-stroke delta when only 1 stroke was appended!)
  useEffect(() => {
    const sender = liveTvSenderRef.current;
    if (
      !isLiveTvBroadcasting ||
      !sender ||
      isTvReceiverMode ||
      isCleanProjectorMode ||
      viewMode !== 'editor'
    ) {
      lastSentPagesSnapRef.current = null;
      return;
    }
    if (!activeNotebook || activeNotebook.pages.length === 0) return;

    const nbId = activeNotebook.id || 'nb-tv-live';
    const prevSnap = lastSentPagesSnapRef.current;
    const isActivelyErasing = Boolean(isDrawingRef.current && lastEraserPtRef.current !== null);

    // Fast path: check if ONLY 1 single stroke was appended on 1 page of the same notebook
    let sentIncrementalStroke = false;
    if (
      !isActivelyErasing &&
      prevSnap &&
      prevSnap.notebookId === nbId &&
      prevSnap.activePageIndex === activePageIndex &&
      prevSnap.readyTick === senderReadyTick &&
      prevSnap.pages.length === activeNotebook.pages.length
    ) {
      let changedIdx = -1;
      let multipleChanged = false;
      for (let i = 0; i < activeNotebook.pages.length; i++) {
        if (activeNotebook.pages[i] !== prevSnap.pages[i]) {
          if (changedIdx !== -1) {
            multipleChanged = true;
            break;
          }
          changedIdx = i;
        }
      }
      if (!multipleChanged && changedIdx !== -1) {
        const prevP = prevSnap.pages[changedIdx];
        const nextP = activeNotebook.pages[changedIdx];
        const prevLen = prevP.strokes.length;
        const nextLen = nextP.strokes.length;
        if (
          nextP.id === prevP.id &&
          nextLen === prevLen + 1 &&
          nextP.texts === prevP.texts &&
          nextP.images === prevP.images &&
          nextP.layers === prevP.layers &&
          nextP.tapes === prevP.tapes &&
          nextP.angleMarks === prevP.angleMarks &&
          nextP.backgroundDataUrl === prevP.backgroundDataUrl &&
          nextP.heatSims === prevP.heatSims &&
          nextP.springSims === prevP.springSims &&
          nextP.circuitSims === prevP.circuitSims &&
          nextP.forceSims === prevP.forceSims &&
          nextP.atomSims === prevP.atomSims &&
          (prevLen === 0 || nextP.strokes[prevLen - 1]?.id === prevP.strokes[prevLen - 1]?.id)
        ) {
          const addedStroke = nextP.strokes[nextLen - 1];
          sender.sendStrokeAdd({
            notebookId: nbId,
            pageId: nextP.id,
            stroke: addedStroke,
          });
          sentIncrementalStroke = true;
        }
      }
    }

    if (!sentIncrementalStroke) {
      if (!isActivelyErasing) {
        sender.sendPages({
          notebookId: nbId,
          notebookTitle: activeNotebook.title || 'Live Σημείωση',
          activePageIndex,
          pages: activeNotebook.pages,
        });
      }
      const wsWidth = workspaceRef.current?.clientWidth || window.innerWidth || 980;
      const wsHeight = workspaceRef.current?.clientHeight || window.innerHeight || 820;
      const senderBaseZ = isFullBleedWidth ? wsWidth / Math.max(200, pageWidth) : 1;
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
    }

    if (!isActivelyErasing) {
      lastSentPagesSnapRef.current = {
        notebookId: nbId,
        activePageIndex,
        pages: activeNotebook.pages,
        readyTick: senderReadyTick,
      };
    }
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
    senderReadyTick,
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
    const senderViewport = {
      w: typeof window !== 'undefined' ? window.innerWidth || 1024 : 1024,
      h: typeof window !== 'undefined' ? window.innerHeight || 768 : 768,
    };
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
      pendulumStopwatch: {
        show: showPendulumStopwatch,
        running: pendulumStopwatchRunning,
        elapsedMs: Math.round(
          pendulumStopwatchRunning
            ? pendulumStopwatchAccumMsRef.current
            : pendulumStopwatchElapsedMs
        ),
        pos: pendulumStopwatchPos,
        width: pendulumStopwatchWidth,
        senderViewport,
      },
      heatStopwatch: {
        show: showHeatStopwatch,
        running: heatStopwatchRunning,
        elapsedMs: Math.round(
          heatStopwatchRunning
            ? heatStopwatchLiveMsRef.current
            : heatStopwatchElapsedMs
        ),
        pos: heatStopwatchPos,
        width: heatStopwatchWidth,
        speedMultiplier: heatSimSpeed,
        senderViewport,
      },
      forceSimAnim,
      atomReactionAnim,
      heatSimRunning,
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
    showPendulumStopwatch,
    pendulumStopwatchRunning,
    pendulumStopwatchElapsedMs,
    pendulumStopwatchPos,
    pendulumStopwatchWidth,
    pendulumStopwatchAccumMsRef,
    showHeatStopwatch,
    heatStopwatchRunning,
    heatStopwatchElapsedMs,
    heatStopwatchPos,
    heatStopwatchWidth,
    heatStopwatchLiveMsRef,
    heatSimSpeed,
    forceSimAnim,
    atomReactionAnim,
    heatSimRunning,
    draggingSpringMassRef,
    liveTvSenderRef,
    senderReadyTick,
    springSimElapsedRef,
  ]);

  // External Projector popup window canvas mirror (lazy-loaded only when opened)
  useEffect(() => {
    if (!isExternalProjectorOpen) return;
    let cleanup: (() => void) | undefined;
    let cancelled = false;
    void import('./externalProjectorMirror').then(({ startExternalProjectorCanvasMirror }) => {
      if (!cancelled) {
        cleanup = startExternalProjectorCanvasMirror({
          projectorWinRef,
          staticCanvasRef,
          simCanvasRef,
          activeCanvasRef,
          isSimulating,
          setIsExternalProjectorOpen,
        });
      }
    });
    return () => {
      cancelled = true;
      cleanup?.();
    };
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
