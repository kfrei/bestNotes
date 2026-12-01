import type React from "react";
import type { LiveTvReceiverEngine } from "../../utils/liveTvSync";
import { Notebook } from "../../types/note";

export interface runLiveTvReceiverEffectCtx {
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
  setOpenNotebookIds: React.Dispatch<React.SetStateAction<string[]>>;
  [key: string]: any;
}

export function runLiveTvReceiverEffect(ctx: runLiveTvReceiverEffectCtx): void | (() => void) {
  const {
    activeCanvasRef,
    activeCtxRef,
    activeDrawingPageIndexRef,
    clearGlobalLaserCanvas,
    currentStrokePtsRef,
    drawStrokeOnContext,
    isTvReceiverMode,
    laserStrokesRef,
    liveTvReceiverRef,
    pageWidth,
    panRef,
    paperTransformElRef,
    renderLaserOverlay,
    renderStaticSceneRef,
    setActiveNotebookId,
    setActivePageIndex,
    setIsSimulating,
    setIsSpringPaused,
    setIsSpringSimulating,
    setLiveTvRxMode,
    setNotebooks,
    setOpenNotebookIds,
    setSimCircuitSwitchClosed,
    setSimFlowDirection,
    setSimParticleStyle,
    setSimShowDarkWireTrack,
    setSimShowElectrons,
    setSimSpeedMultiplier,
    setViewMode,
    springSimElapsedRef,
    pendulumPhysRef,
    pendulumStopwatchAccumMsRef,
    heatStopwatchLiveMsRef,
    setShowPendulumStopwatch,
    setPendulumStopwatchRunning,
    setPendulumStopwatchElapsedMs,
    setPendulumStopwatchPos,
    setPendulumStopwatchWidth,
    setShowHeatStopwatch,
    setHeatStopwatchRunning,
    setHeatStopwatchElapsedMs,
    setHeatStopwatchPos,
    setHeatStopwatchWidth,
    setHeatSimSpeed,
    setForceSimAnim,
    setAtomReactionAnim,
    heatSimLiveRef,
    gravityOffsetsRef,
    gravityHiddenStrokeIdsRef,
    wakeSimCanvas,
    tvHasReceivedViewportRef,
    tvLastVpPacketRef,
    tvTargetTransformRef,
    tvTransformRafRef,
    workspaceRef,
    zoomRef,
    CANVAS_DPR
  } = ctx;

    if (!isTvReceiverMode) {
      liveTvReceiverRef.current?.destroy();
      liveTvReceiverRef.current = null;
      if (tvTransformRafRef.current !== null) {
        window.cancelAnimationFrame(tvTransformRafRef.current);
        tvTransformRafRef.current = null;
      }
      return;
    }

    const startSmoothViewportLoop = (lerpSpeed: number) => {
      if (tvTransformRafRef.current !== null) return;
      const step = () => {
        const target = tvTargetTransformRef.current;
        if (!target) {
          tvTransformRafRef.current = null;
          return;
        }
        const curZ = zoomRef.current;
        const curX = panRef.current.x;
        const curY = panRef.current.y;
        const dz = target.z - curZ;
        const dx = target.px - curX;
        const dy = target.py - curY;

        if (Math.abs(dz) < 0.0015 && Math.abs(dx) < 0.35 && Math.abs(dy) < 0.35) {
          zoomRef.current = target.z;
          panRef.current = { x: target.px, y: target.py };
          if (paperTransformElRef.current) {
            paperTransformElRef.current.style.transform = `translate3d(${target.px}px, ${target.py}px, 0) scale(${target.z})`;
          }
          tvTransformRafRef.current = null;
          return;
        }

        const nextZ = curZ + dz * lerpSpeed;
        const nextX = curX + dx * lerpSpeed;
        const nextY = curY + dy * lerpSpeed;
        zoomRef.current = nextZ;
        panRef.current = { x: nextX, y: nextY };
        if (paperTransformElRef.current) {
          paperTransformElRef.current.style.transform = `translate3d(${nextX}px, ${nextY}px, 0) scale(${nextZ})`;
        }
        tvTransformRafRef.current = window.requestAnimationFrame(step);
      };
      tvTransformRafRef.current = window.requestAnimationFrame(step);
    };

    let cancelledRx = false;
    let receiver: LiveTvReceiverEngine | null = null;
    const rxBlobCache = new Map<string, string>();
    const HDMI_CACHED_BLOB_SENTINEL = '__EB_HDMI_CACHED__';
    void import('../../utils/liveTvSync').then(({ LiveTvReceiverEngine: ReceiverCtor }) => {
      if (cancelledRx) return;
      receiver = new ReceiverCtor(
        'default',
        (packet: any, via: any) => {
        if (packet.t === 'pages') {
          const nbId = packet.notebookId || 'nb-tv-live';
          const hydratedPages = (packet.pages || []).map((p: any) => {
            let nextBg = p.backgroundDataUrl;
            const bgKey = `bg:${p.id}`;
            if (nextBg === HDMI_CACHED_BLOB_SENTINEL) {
              nextBg = rxBlobCache.get(bgKey);
            } else if (typeof nextBg === 'string' && nextBg.length > 2000) {
              rxBlobCache.set(bgKey, nextBg);
            }
            const nextImgs = (p.images || []).map((im: any) => {
              const imgKey = `img:${im.id}`;
              if (im.dataUrl === HDMI_CACHED_BLOB_SENTINEL) {
                return { ...im, dataUrl: rxBlobCache.get(imgKey) || '' };
              }
              if (typeof im.dataUrl === 'string' && im.dataUrl.length > 2000) {
                rxBlobCache.set(imgKey, im.dataUrl);
              }
              return im;
            });
            return { ...p, backgroundDataUrl: nextBg, images: nextImgs };
          });
          const tvNb: Notebook = {
            id: nbId,
            title: packet.notebookTitle || 'Live 16:9',
            folder: '',
            coverColor: '#1b2a4a',
            updatedAt: new Date().toISOString(),
            pages: hydratedPages,
          };
          setNotebooks([tvNb]);
          setOpenNotebookIds([nbId]);
          setActiveNotebookId(nbId);
          if (typeof packet.activePageIndex === 'number') {
            setActivePageIndex(packet.activePageIndex);
            activeDrawingPageIndexRef.current = packet.activePageIndex;
          }
          setViewMode('editor');
          window.requestAnimationFrame(() => {
            renderStaticSceneRef.current();
            wakeSimCanvas?.();
          });
        } else if (packet.t === 'stroke-add' && packet.stroke && packet.pageId) {
          setNotebooks((prev) =>
            prev.map((nb) => {
              if (packet.notebookId && nb.id !== packet.notebookId) return nb;
              let changed = false;
              const nextPages = nb.pages.map((p) => {
                if (p.id !== packet.pageId) return p;
                if (p.strokes.some((s) => s.id === packet.stroke.id)) return p;
                changed = true;
                return { ...p, strokes: [...p.strokes, packet.stroke] };
              });
              return changed ? { ...nb, pages: nextPages } : nb;
            })
          );
          window.requestAnimationFrame(() => {
            renderStaticSceneRef.current();
          });
        } else if (packet.t === 'gravity' && gravityOffsetsRef) {
          const map = gravityOffsetsRef.current;
          map.clear();
          if (Array.isArray(packet.offsets)) {
            for (const entry of packet.offsets) {
              if (Array.isArray(entry) && entry.length === 2 && typeof entry[0] === 'string') {
                map.set(entry[0], entry[1]);
              }
            }
          }
          if (gravityHiddenStrokeIdsRef && Array.isArray(packet.hiddenIds)) {
            const hSet = gravityHiddenStrokeIdsRef.current;
            hSet.clear();
            for (const hid of packet.hiddenIds) {
              if (typeof hid === 'string') hSet.add(hid);
            }
          }
          renderStaticSceneRef.current();
        } else if (packet.t === 'sim') {
          setIsSimulating(packet.isSimulating);
          setSimCircuitSwitchClosed(packet.simCircuitSwitchClosed);
          setSimShowElectrons(packet.simShowElectrons);
          setSimParticleStyle(packet.simParticleStyle);
          setSimFlowDirection(packet.simFlowDirection);
          setSimShowDarkWireTrack(packet.simShowDarkWireTrack);
          setSimSpeedMultiplier(packet.simSpeedMultiplier);
          setIsSpringSimulating(packet.isSpringSimulating);
          setIsSpringPaused(packet.isSpringPaused);
          springSimElapsedRef.current = packet.springElapsedSec;

          const mapStopwatchRect = (sw: {
            pos: { x: number; y: number };
            width: number;
            senderViewport?: { w: number; h: number };
          }) => {
            const rxW = window.innerWidth || 1920;
            const rxH = window.innerHeight || 1080;
            const srcW = Math.max(320, sw.senderViewport?.w || rxW);
            const srcH = Math.max(240, sw.senderViewport?.h || rxH);
            const uniformScale = Math.min(rxW / srcW, rxH / srcH);
            const mappedW = Math.max(220, Math.min(600, Math.round(sw.width * uniformScale)));
            const mappedX = Math.max(
              12,
              Math.min(rxW - mappedW - 12, Math.round((sw.pos.x / srcW) * rxW))
            );
            const mappedY = Math.max(
              12,
              Math.min(rxH - 140, Math.round((sw.pos.y / srcH) * rxH))
            );
            return { x: mappedX, y: mappedY, width: mappedW };
          };

          if (packet.pendulumStopwatch && setShowPendulumStopwatch) {
            const sw = packet.pendulumStopwatch;
            setShowPendulumStopwatch(Boolean(sw.show));
            setPendulumStopwatchRunning?.(Boolean(sw.running));
            if (pendulumStopwatchAccumMsRef) {
              pendulumStopwatchAccumMsRef.current = sw.elapsedMs || 0;
            }
            setPendulumStopwatchElapsedMs?.(sw.elapsedMs || 0);
            if (!sw.running && (sw.elapsedMs || 0) === 0 && pendulumPhysRef?.current) {
              // Reset pendulum physics state on receiver when teacher presses Reset on iPad
              pendulumPhysRef.current = {};
            }
            if (sw.pos && typeof sw.width === 'number') {
              const mapped = mapStopwatchRect(sw);
              setPendulumStopwatchWidth?.(mapped.width);
              setPendulumStopwatchPos?.({ x: mapped.x, y: mapped.y });
            }
          }

          if (packet.heatStopwatch && setShowHeatStopwatch) {
            const sw = packet.heatStopwatch;
            setShowHeatStopwatch(Boolean(sw.show));
            setHeatStopwatchRunning?.(Boolean(sw.running));
            if (heatStopwatchLiveMsRef) {
              heatStopwatchLiveMsRef.current = sw.elapsedMs || 0;
            }
            setHeatStopwatchElapsedMs?.(sw.elapsedMs || 0);
            if (sw.speedMultiplier) {
              setHeatSimSpeed?.(sw.speedMultiplier);
            }
            if (sw.pos && typeof sw.width === 'number') {
              const mapped = mapStopwatchRect(sw);
              setHeatStopwatchWidth?.(mapped.width);
              setHeatStopwatchPos?.({ x: mapped.x, y: mapped.y });
            }
          }

          if ('forceSimAnim' in packet && setForceSimAnim) {
            setForceSimAnim(packet.forceSimAnim ?? null);
          }
          if ('atomReactionAnim' in packet && setAtomReactionAnim) {
            setAtomReactionAnim(packet.atomReactionAnim ?? null);
          }
          if (typeof packet.heatSimRunning === 'boolean' && heatSimLiveRef?.current) {
            if (packet.heatSimRunning && !heatSimLiveRef.current.activeHeatSim?.isRunning) {
              heatSimLiveRef.current.startHeatingAndSim?.();
            } else if (!packet.heatSimRunning && heatSimLiveRef.current.activeHeatSim?.isRunning) {
              heatSimLiveRef.current.pauseHeatingAndSim?.();
            }
          }
          window.requestAnimationFrame(() => {
            wakeSimCanvas?.();
          });
        } else if (packet.t === 'erase') {
          const c = activeCanvasRef.current;
          const ctx = activeCtxRef.current;
          if (c && ctx) {
            ctx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);
            ctx.clearRect(0, 0, c.width / CANVAS_DPR, c.height / CANVAS_DPR);
            if (packet.cursorPt) {
              ctx.save();
              ctx.beginPath();
              ctx.arc(packet.cursorPt.x, packet.cursorPt.y, packet.cursorPt.r, 0, Math.PI * 2);
              ctx.fillStyle = 'rgba(148, 163, 184, 0.2)';
              ctx.fill();
              ctx.lineWidth = 1.5;
              ctx.strokeStyle = 'rgba(71, 85, 105, 0.78)';
              ctx.stroke();
              ctx.restore();
            }
          }
          if (
            packet.removedIds.length > 0 ||
            (packet.addedStrokes && packet.addedStrokes.length > 0)
          ) {
            const remSet = new Set(packet.removedIds);
            const added = packet.addedStrokes || [];
            setNotebooks((prev) =>
              prev.map((nb) => ({
                ...nb,
                pages: nb.pages.map((p) => {
                  if (p.id !== packet.pageId) return p;
                  const kept = p.strokes.filter((s) => !remSet.has(s.id));
                  return {
                    ...p,
                    strokes: added.length > 0 ? [...kept, ...added] : kept,
                  };
                }),
              }))
            );
            window.requestAnimationFrame(() => {
              renderStaticSceneRef.current();
            });
          }
        } else if (packet.t === 'ink') {
          if (!packet.active) {
            laserStrokesRef.current = [];
            currentStrokePtsRef.current = [];
            clearGlobalLaserCanvas();
            const c = activeCanvasRef.current;
            const ctx = activeCtxRef.current;
            if (c && ctx) {
              ctx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);
              ctx.clearRect(0, 0, c.width / CANVAS_DPR, c.height / CANVAS_DPR);
            }
          } else if (packet.isLaser) {
            const vw = packet.viewportWidth;
            const vh = packet.viewportHeight;
            if (
              vw &&
              vh &&
              (vw !== window.innerWidth || vh !== window.innerHeight)
            ) {
              const sx = window.innerWidth / vw;
              const sy = window.innerHeight / vh;
              laserStrokesRef.current = (packet.laserPaths || []).map((path: any[]) =>
                path.map((p: any) => ({ ...p, x: p.x * sx, y: p.y * sy }))
              );
              currentStrokePtsRef.current = (packet.pts || []).map((p: any) => ({
                ...p,
                x: p.x * sx,
                y: p.y * sy,
              }));
            } else {
              laserStrokesRef.current = packet.laserPaths || [];
              currentStrokePtsRef.current = packet.pts || [];
            }
            renderLaserOverlay(packet.laserAlpha ?? 1);
          } else if (packet.pts && packet.pts.length > 0) {
            const c = activeCanvasRef.current;
            const ctx = activeCtxRef.current;
            if (c && ctx) {
              ctx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);
              ctx.clearRect(0, 0, c.width / CANVAS_DPR, c.height / CANVAS_DPR);
              drawStrokeOnContext(ctx, {
                id: 'tv-live-ink',
                tool: (packet.tool as any) || 'pen',
                penType: packet.penType as any,
                lineStyle: packet.lineStyle,
                color: packet.color || '#111827',
                width: packet.width || 2,
                opacity: packet.opacity ?? 1,
                points: packet.pts,
                layerId: 'layer-1',
              });
            }
          }
        } else if (packet.t === 'vp') {
          tvLastVpPacketRef.current = {
            z: packet.z,
            baseZ: packet.baseZ,
            px: packet.px,
            py: packet.py,
            pW: packet.pW,
          };
          const isNativeHdmiRx =
            typeof window !== 'undefined' && window.location.search.includes('nativeHdmi=1');
          if (isNativeHdmiRx && packet.h && packet.h > 80) {
            // GoodNotes-style 16:9 Height-Matched Aspect Expansion:
            // Preserve the exact vertical page span shown on the 4:3 iPad while naturally
            // revealing more horizontal page width across the wider 16:9 external display.
            const wsH = workspaceRef.current?.clientHeight || window.innerHeight || 1080;
            const senderH = Math.max(200, packet.h);
            const heightRatio = wsH / senderH;
            const senderZ = Math.max(0.2, packet.z);
            const targetBoardZ = Math.min(6, Math.max(0.2, senderZ * heightRatio));
            const scaleRatio = targetBoardZ / senderZ;
            const targetBoardPanX = packet.px * scaleRatio;
            const targetBoardPanY = packet.py * scaleRatio;

            tvHasReceivedViewportRef.current = true;
            zoomRef.current = targetBoardZ;
            panRef.current = { x: targetBoardPanX, y: targetBoardPanY };
            tvTargetTransformRef.current = null;
            if (paperTransformElRef.current) {
              paperTransformElRef.current.style.transform = `translate3d(${targetBoardPanX}px, ${targetBoardPanY}px, 0) scale(${targetBoardZ})`;
            }
            return;
          }

          const wsW = workspaceRef.current?.clientWidth || window.innerWidth || 1920;
          const logicalPW = Math.max(200, packet.pW || pageWidth || 794);
          const boardFitZ = wsW / logicalPW;
          const senderBaseZ = Math.max(0.2, packet.baseZ || 1);
          const relZoom = Math.max(0.2, packet.z) / senderBaseZ;
          const targetBoardZ = Math.min(4.5, Math.max(0.2, boardFitZ * relZoom));
          const scaleRatio = targetBoardZ / Math.max(0.2, packet.z);
          const targetBoardPanX = packet.px * scaleRatio;
          const targetBoardPanY = packet.py * scaleRatio;

          if (!tvHasReceivedViewportRef.current) {
            tvHasReceivedViewportRef.current = true;
            zoomRef.current = targetBoardZ;
            panRef.current = { x: targetBoardPanX, y: targetBoardPanY };
            if (paperTransformElRef.current) {
              paperTransformElRef.current.style.transform = `translate3d(${targetBoardPanX}px, ${targetBoardPanY}px, 0) scale(${targetBoardZ})`;
            }
          }
          tvTargetTransformRef.current = {
            z: targetBoardZ,
            px: targetBoardPanX,
            py: targetBoardPanY,
          };
          startSmoothViewportLoop(via === 'webrtc' ? 0.65 : 0.35);
        }
      },
      (mode: any) => {
        setLiveTvRxMode(mode);
      }
    );
      liveTvReceiverRef.current = receiver;
    });

    return () => {
      cancelledRx = true;
      receiver?.destroy();
      if (receiver && liveTvReceiverRef.current === receiver) {
        liveTvReceiverRef.current = null;
      }
      if (tvTransformRafRef.current !== null) {
        window.cancelAnimationFrame(tvTransformRafRef.current);
        tvTransformRafRef.current = null;
      }
    };
  
}
