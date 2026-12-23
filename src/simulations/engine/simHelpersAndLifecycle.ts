export type ExternalSimJumpTarget = {
    notebookId: string;
    notebookTitle: string;
    notebookFolder: string;
    pageId: string;
    pageIdx: number;
    simId: string;
    simName: string;
    category: 'circuits' | 'springs' | 'forces' | 'heat' | 'atoms';
    switchClosed?: boolean;
    flowDirection?: 'electrons' | 'conventional';
    forceMode?: ForceSimConfig['mode'];
    strokeIds?: string[];
    centerY?: number;
  };

import type React from "react";
import { A4_GRID_STEP_PX, AtomBond, AtomNode, BezierPoint, CircuitSimConfig, ForceSimConfig, HookeMeasurementRow, NotePage, SpringSimConfig, StrokeObject, getPageLogicalHeight, getPageLogicalWidth } from "../../types/note";
import { evictHeatSimCaches, getValidCircuitSims } from "..";
import type { PageRulerState } from "../../components/canvas/RulerOverlay";
import { evictPdfCachesForNotebook } from "../../utils/lazyPdfAndDrive";
import { getCachedGravityEngine } from "../modules/gravity/lazyGravityEngine";
import {
  SPRING_MASS_SHAPE_TYPES,
  findBestPerpendicularSupportForSpring,
  findPerpendicularSupportForTerminal,
} from "../modules/springs/springSupportGeometry";
import { getPeriodicElementByZ, inferReactionFromCanvasAtoms, normalizeCovalentAtomPositions } from "../../utils/periodicTableData";
import type { AtomSimConfig, Notebook } from "../../types/note";

export interface createSyncSimCategoryToPageCtx {
  getValidAtomSims: (page: NotePage) => AtomSimConfig[];
  [key: string]: any;
}

export function createSyncSimCategoryToPage(fnCtx: createSyncSimCategoryToPageCtx) {
  const {
    getActiveForceSim,
    getValidAtomSims,
    getValidSpringSims,
    setForceSimSubTab,
    setSimActiveCategory
  } = fnCtx;

  const syncSimCategoryToPage = (page: NotePage) => {
    const hasHeat = Boolean(page.heatSims && page.heatSims.length > 0);
    const activeF = getActiveForceSim(page);
    const hasForces = Boolean(activeF || (page.forceSims && page.forceSims.length > 0));
    const hasCircuits = getValidCircuitSims(page).length > 0;
    const hasSprings = getValidSpringSims(page).length > 0;
    const hasAtoms = getValidAtomSims(page).length > 0;

    if (activeF) {
      setForceSimSubTab(activeF.mode);
    } else if (page.forceSims && page.forceSims.length > 0) {
      setForceSimSubTab(page.forceSims[0].mode);
    }

    setSimActiveCategory((cur: any) => {
      // If current tab already matches a simulation on this page, keep it
      if (
        (cur === 'heat' && hasHeat) ||
        (cur === 'forces' && hasForces) ||
        (cur === 'circuits' && hasCircuits) ||
        (cur === 'springs' && hasSprings) ||
        (cur === 'atoms' && hasAtoms)
      ) {
        return cur;
      }
      // Otherwise automatically switch to the simulation present on this page!
      if (hasHeat) return 'heat';
      if (hasForces) return 'forces';
      if (hasCircuits) return 'circuits';
      if (hasSprings) return 'springs';
      if (hasAtoms) return 'atoms';
      // Plain page with no simulations yet -> preserve last selected category
      if (cur) return cur;
      try {
        const saved = localStorage.getItem('bestnotes_last_sim_category') as any;
        if (saved && ['circuits', 'springs', 'forces', 'atoms', 'heat'].includes(saved)) {
          return saved;
        }
      } catch {
        // ignore
      }
      return 'circuits';
    });
  };

  return syncSimCategoryToPage;
}

export interface createSetRulerStateCtx {
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
  [key: string]: any;
}

export function createSetRulerState(fnCtx: createSetRulerStateCtx) {
  const {
    DEFAULT_PAGE_RULER_STATE,
    activeNotebookForRuler,
    currentActivePageIdForRuler,
    setIsDirty,
    setNotebooks,
    setRulersByPageId,
    setSyncStatus
  } = fnCtx;

  const setRulerState = (
      updater: PageRulerState | ((prev: PageRulerState) => PageRulerState),
      targetPageId?: string
    ) => {
      const pid = targetPageId || currentActivePageIdForRuler;
      if (!pid) return;
      let computedNext: PageRulerState | null = null;
      setRulersByPageId((prevMap: any) => {
        const pageFallback = activeNotebookForRuler.pages.find((pg: any) => pg.id === pid)?.ruler;
        const cur = prevMap[pid] || pageFallback || DEFAULT_PAGE_RULER_STATE;
        const next = typeof updater === 'function' ? updater(cur) : updater;
        computedNext = next;
        const nextMap = { ...prevMap, [pid]: next };
        try {
          localStorage.setItem('bestnotes_rulers_by_page_v1', JSON.stringify(nextMap));
        } catch {
          // ignore
        }
        return nextMap;
      });
      setNotebooks((prevNotebooks) =>
        prevNotebooks.map((nb) => {
          if (!nb.pages.some((pg) => pg.id === pid)) return nb;
          return {
            ...nb,
            updatedAt: new Date().toISOString(),
            pages: nb.pages.map((pg) => {
              if (pg.id !== pid) return pg;
              const cur = pg.ruler || DEFAULT_PAGE_RULER_STATE;
              const nextRuler =
                computedNext || (typeof updater === 'function' ? updater(cur) : updater);
              return { ...pg, ruler: { ...nextRuler } };
            }),
          };
        })
      );
      setIsDirty(true);
      setSyncStatus('dirty');
    };

  return setRulerState;
}

export interface createPauseAndReleaseSimulationsCtx {
  activeNotebook: Notebook;
  activeNotebookLiveRef: React.MutableRefObject<Notebook>;
  notebooksRef: React.MutableRefObject<Notebook[]>;
  openNotebookIds: string[];
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
  [key: string]: any;
}

export function createPauseAndReleaseSimulations(fnCtx: createPauseAndReleaseSimulationsCtx) {
  const {
    activeCanvasMapRef,
    activeNotebook,
    activeNotebookId,
    activeNotebookLiveRef,
    atomReactionAnimRef,
    forceSimAnimRef,
    heatSimLastFrameRef,
    heatSimLiveRef,
    imageElementsCacheRef,
    mol3DAutoYawRef,
    notebooksRef,
    openNotebookIds,
    overCanvasDirtyMapRef,
    overTextCanvasMapRef,
    pendulumPhysRef,
    setAtomReactionAnim,
    setCircuitAlignFlashStart,
    setCircuitProposal,
    setForceSimAnim,
    setHeatStopwatchRunning,
    setHookeLineAnim,
    setIsSimulating,
    setIsSpringPaused,
    setIsSpringSimulating,
    setNotebooks,
    setPendulumStopwatchRunning,
    setShowHeatStopwatch,
    setShowPendulumStopwatch,
    setShowPeriodicTableModal,
    setSpringPhaseShiftAnim,
    setSpringSettleAnim,
    springSettleAnimRef,
    staticCanvasMapRef,
    staticPageRenderCacheRef
  } = fnCtx;

  const pauseAndReleaseSimulations = (opts?: { targetNotebookId?: string; closingTab?: boolean; leavingEditor?: boolean }) => {
      const targetNbId = opts?.targetNotebookId || activeNotebookId || activeNotebook.id;
      const isTargetActive = !opts?.targetNotebookId || opts.targetNotebookId === activeNotebook.id;
      const flushedLiveHeat = isTargetActive ? heatSimLiveRef.current.flushAndPauseLiveSim() : null;

      if (isTargetActive || opts?.leavingEditor) {
        heatSimLastFrameRef.current = null;
        setIsSimulating(false);
        setIsSpringSimulating(false);
        setIsSpringPaused(true);
        springSettleAnimRef.current = null;
        setSpringSettleAnim(null);
        setSpringPhaseShiftAnim(null);
        setHookeLineAnim(null);
        forceSimAnimRef.current = null;
        setForceSimAnim(null);
        atomReactionAnimRef.current = null;
        setAtomReactionAnim(null);
        setCircuitAlignFlashStart(null);
        setCircuitProposal(null);
        setHeatStopwatchRunning(false);
        setPendulumStopwatchRunning(false);
        setShowHeatStopwatch(false);
        setShowPendulumStopwatch(false);
        if (opts?.closingTab) {
          setShowPeriodicTableModal(false);
        }
      }

      // Update notebook pages so no simulation remains `isRunning: true` or swinging in background/closed tabs
      setNotebooks((prev) => {
        let anyNbChanged = false;
        const nextNbs = prev.map((nb) => {
          if (nb.id !== targetNbId) return nb;
          let nbChanged = false;
          const nextPages = nb.pages.map((p) => {
            let pChanged = false;
            let nextHeatSims = p.heatSims;
            if (p.heatSims && p.heatSims.length > 0) {
              nextHeatSims = p.heatSims.map((hs) => {
                if (flushedLiveHeat && hs.id === flushedLiveHeat.id) {
                  pChanged = true;
                  return { ...flushedLiveHeat, isRunning: false };
                }
                if (hs.isRunning) {
                  pChanged = true;
                  return { ...hs, isRunning: false };
                }
                return hs;
              });
            }
            let nextForceSims = p.forceSims;
            if (p.forceSims && p.forceSims.some((fs) => fs.mode === 'pendulum' && !fs.isPaused)) {
              pChanged = true;
              nextForceSims = p.forceSims.map((fs) => {
                if (fs.mode === 'pendulum' && !fs.isPaused) {
                  const phys = pendulumPhysRef.current[fs.id];
                  return {
                    ...fs,
                    isPaused: true,
                    pendulumAngleRad: phys ? phys.ang : fs.pendulumAngleRad,
                  };
                }
                return fs;
              });
            }
            let nextAtomSims = p.atomSims;
            if (p.atomSims && p.atomSims.some((as) => as.isRotating !== false)) {
              pChanged = true;
              nextAtomSims = p.atomSims.map((as) =>
                as.isRotating !== false ? { ...as, isRotating: false } : as
              );
            }
            if (!pChanged) return p;
            nbChanged = true;
            return {
              ...p,
              heatSims: nextHeatSims,
              forceSims: nextForceSims,
              atomSims: nextAtomSims,
            };
          });
          if (!nbChanged) return nb;
          anyNbChanged = true;
          return { ...nb, pages: nextPages };
        });
        if (!anyNbChanged) return prev;
        notebooksRef.current = nextNbs;
        const liveCur = nextNbs.find((n) => n.id === activeNotebook.id);
        if (liveCur) activeNotebookLiveRef.current = liveCur;
        return nextNbs;
      });

      // Evict Canvas, Blur, Physics, Image, and PDF memory for the outgoing/closed notebook!
      const targetNbObj = notebooksRef.current.find((n) => n.id === targetNbId);
      if (targetNbObj) {
        const remainingOpenIds = new Set(
          openNotebookIds.filter((id) => !opts?.closingTab || id !== targetNbId)
        );
        const usedImageUrls = new Set<string>();
        if (opts?.closingTab) {
          for (const nb of notebooksRef.current) {
            if (!remainingOpenIds.has(nb.id) || nb.id === targetNbId) continue;
            for (const p of nb.pages) {
              for (const im of p.images || []) {
                if (im.dataUrl) usedImageUrls.add(im.dataUrl);
              }
            }
          }
        }

        for (const p of targetNbObj.pages) {
          const cachedRender = staticPageRenderCacheRef.current.get(p.id);
          if (cachedRender) {
            staticPageRenderCacheRef.current.delete(p.id);
          }
          overCanvasDirtyMapRef.current.delete(p.id);
          if (opts?.closingTab || targetNbId !== activeNotebook.id) {
            const stC = staticCanvasMapRef.current.get(p.id);
            if (stC && !stC.isConnected) {
              staticCanvasMapRef.current.delete(p.id);
            }
            const acC = activeCanvasMapRef.current.get(p.id);
            if (acC && !acC.isConnected) {
              activeCanvasMapRef.current.delete(p.id);
            }
            const ovC = overTextCanvasMapRef.current.get(p.id);
            if (ovC && !ovC.isConnected) {
              overTextCanvasMapRef.current.delete(p.id);
            }
          }
          if (opts?.closingTab) {
            for (const fs of p.forceSims || []) {
              delete pendulumPhysRef.current[fs.id];
            }
            for (const as of p.atomSims || []) {
              delete mol3DAutoYawRef.current[as.id];
            }
            for (const im of p.images || []) {
              if (im.dataUrl && !usedImageUrls.has(im.dataUrl)) {
                imageElementsCacheRef.current.delete(im.dataUrl);
              }
            }
          }
        }

        if (opts?.closingTab) {
          evictPdfCachesForNotebook(targetNbId, true);
        }
      }
      evictHeatSimCaches();
    };

  return pauseAndReleaseSimulations;
}

export interface createSetGravityInitialSpeedCtx {
  activeNotebookLiveRef: React.MutableRefObject<Notebook>;
  [key: string]: any;
}

export function createSetGravityInitialSpeed(fnCtx: createSetGravityInitialSpeedCtx) {
  const {
    activeNotebookLiveRef,
    activePageIndexLiveRef,
    gravityBodiesRef,
    gravityConfigRef,
    gravitySegmentsRef,
    gravityV0FlashArrowIdsRef,
    gravityV0FlashIntensityRef,
    gravityV0FlashRafRef,
    renderStaticSceneRef,
    setGravityBodiesUi,
    setGravityConfig,
    setGravityEnergyStats,
    staticPageRenderCacheRef
  } = fnCtx;

  const setGravityInitialSpeed = (speedMs: number) => {
    const clampedMs = Number(Math.max(0, Math.min(30, speedMs)).toFixed(2));
    if (gravityConfigRef?.current) {
      gravityConfigRef.current = {
        ...gravityConfigRef.current,
        initialSpeedMs: clampedMs,
      };
    }
    setGravityConfig?.((c: any) => ({ ...c, initialSpeedMs: clampedMs }));
    const curPage =
      activeNotebookLiveRef.current.pages[activePageIndexLiveRef.current] ||
      activeNotebookLiveRef.current.pages[0];
    const pH = curPage ? getPageLogicalHeight(curPage) : 1123;
    const vPx = clampedMs * 60; // GRAVITY_PX_PER_M = 60
    const arrowIds = new Set<string>();

    for (const b of gravityBodiesRef.current) {
      if (b.pinned) continue;
      let ux = 1;
      let uy = 0;
      const curMag = Math.hypot(b.initVx, b.initVy);
      if (curMag > 1e-3) {
        ux = b.initVx / curMag;
        uy = b.initVy / curMag;
      } else if (b.v0ArrowStrokeId && curPage) {
        const arr = curPage.strokes.find((st) => st.id === b.v0ArrowStrokeId);
        if (arr && arr.points.length >= 2) {
          const tail = arr.arrowStart && !arr.arrowEnd ? arr.points[arr.points.length - 1] : arr.points[0];
          const tip = arr.arrowStart && !arr.arrowEnd ? arr.points[0] : arr.points[arr.points.length - 1];
          const adx = tip.x - tail.x;
          const ady = tip.y - tail.y;
          const alen = Math.hypot(adx, ady);
          if (alen > 1) {
            ux = adx / alen;
            uy = ady / alen;
          }
        }
      }
      b.initVx = ux * vPx;
      b.initVy = uy * vPx;
      b.vx = b.initVx;
      b.vy = b.initVy;
      if (b.v0ArrowStrokeId) {
        arrowIds.add(b.v0ArrowStrokeId);
      }
    }
    setGravityBodiesUi?.(gravityBodiesRef.current.map((b: any) => ({ ...b })));

    const gravityEngV0 = getCachedGravityEngine();
    if (gravityEngV0) {
      setGravityEnergyStats(
        gravityEngV0.computeGravityEnergyStats(
          gravityBodiesRef.current,
          gravitySegmentsRef.current,
          gravityConfigRef.current,
          pH
        )
      );
    }

    // Brief 560ms double-pulse flash on both the u₀ label and the user's drawn arrow (0 RAF once done!)
    if (gravityV0FlashRafRef.current) {
      window.cancelAnimationFrame(gravityV0FlashRafRef.current);
      gravityV0FlashRafRef.current = 0;
    }
    gravityV0FlashArrowIdsRef.current = arrowIds;
    const startTs = performance.now();
    const DURATION_MS = 560;
    const stepFlash = (now: number) => {
      const t = (now - startTs) / DURATION_MS;
      if (t >= 1) {
        gravityV0FlashIntensityRef.current = 0;
        gravityV0FlashArrowIdsRef.current.clear();
        gravityV0FlashRafRef.current = 0;
        if (curPage) staticPageRenderCacheRef.current.delete(curPage.id);
        renderStaticSceneRef.current();
        return;
      }
      gravityV0FlashIntensityRef.current = Math.abs(Math.sin(t * Math.PI * 2));
      if (curPage) staticPageRenderCacheRef.current.delete(curPage.id);
      renderStaticSceneRef.current();
      gravityV0FlashRafRef.current = window.requestAnimationFrame(stepFlash);
    };
    gravityV0FlashRafRef.current = window.requestAnimationFrame(stepFlash);
  };

  return setGravityInitialSpeed;
}

export interface createCheckScrollSpyActiveCircuitCtx {
  activeNotebookLiveRef: React.MutableRefObject<Notebook>;
  getStrokeBounds: (stroke: StrokeObject) => { minX: number; minY: number; maxX: number; maxY: number };
  notebooksRef: React.MutableRefObject<Notebook[]>;
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
  [key: string]: any;
}

export function createCheckScrollSpyActiveCircuit(fnCtx: createCheckScrollSpyActiveCircuitCtx) {
  const {
    activeNotebookLiveRef,
    getAllNotebookCircuitSims,
    getPageTopOffset,
    getStrokeBounds,
    lastDetectedSimIdRef,
    lastScrollSpyCheckMsRef,
    notebooksRef,
    setNotebooks,
    setSimCircuitSwitchClosed,
    setSimFlowDirection,
    setSimParticleStyle,
    setSimShowDarkWireTrack,
    setSimShowElectrons,
    setSimSpeedMultiplier,
    showSimulationPanel,
    simActiveCategory,
    simScrollAnimRef
  } = fnCtx;

  const checkScrollSpyActiveCircuit = (panY: number, zoom: number, wsH: number) => {
      if (!showSimulationPanel || simActiveCategory !== 'circuits') return;
      if (simScrollAnimRef.current !== null) return;
      const now = performance.now();
      if (now - lastScrollSpyCheckMsRef.current < 120) return;
      lastScrollSpyCheckMsRef.current = now;

      const nb = activeNotebookLiveRef.current;
      const allSims = getAllNotebookCircuitSims(nb);
      if (allSims.length === 0) return;

      const screenCenterY = wsH * 0.46;
      let closestEntry: { pageId: string; pageIdx: number; sim: CircuitSimConfig } | null = null;
      let closestDist = Infinity;

      for (const entry of allSims) {
        const { sim, pageIdx } = entry;
        const page = nb.pages[pageIdx];
        if (!page) continue;
        const pageTopY = getPageTopOffset(pageIdx, zoom);
        const strokeIdSet = new Set(sim.strokeIds);
        let minY = Infinity;
        let maxY = -Infinity;
        for (const s of page.strokes) {
          if (!strokeIdSet.has(s.id)) continue;
          const sb = getStrokeBounds(s);
          if (sb.minY < minY) minY = sb.minY;
          if (sb.maxY > maxY) maxY = sb.maxY;
        }
        const simCenterY = Number.isFinite(minY)
          ? (minY + maxY) / 2
          : getPageLogicalHeight(page) * 0.45;
        const docSimCenterY = pageTopY + simCenterY;
        const screenSimCenterY = docSimCenterY * zoom + panY;

        const dist = Math.abs(screenSimCenterY - screenCenterY);
        const isNearViewport = screenSimCenterY >= -120 && screenSimCenterY <= wsH + 120;
        if (isNearViewport && dist < closestDist) {
          closestDist = dist;
          closestEntry = entry;
        }
      }

      if (!closestEntry) return;

      if (closestEntry.sim.id !== lastDetectedSimIdRef.current) {
        lastDetectedSimIdRef.current = closestEntry.sim.id;
        const targetSim = closestEntry.sim;
        const targetPageId = closestEntry.pageId;

        setNotebooks((prev) => {
          const nextNbs = prev.map((n) =>
            n.id !== nb.id
              ? n
              : {
                  ...n,
                  pages: n.pages.map((p) =>
                    p.id !== targetPageId
                      ? p
                      : {
                          ...p,
                          activeCircuitSimId: targetSim.id,
                        }
                  ),
                }
          );
          notebooksRef.current = nextNbs;
          const updatedNb = nextNbs.find((n) => n.id === nb.id);
          if (updatedNb) activeNotebookLiveRef.current = updatedNb;
          return nextNbs;
        });

        // Synchronize the panel controls to reflect the newly scrolled circuit's own saved parameters!
        setSimCircuitSwitchClosed(Boolean(targetSim.switchClosed));
        setSimFlowDirection(targetSim.flowDirection || 'electrons');
        setSimShowElectrons(typeof targetSim.showElectrons === 'boolean' ? targetSim.showElectrons : true);
        setSimSpeedMultiplier(typeof targetSim.speedMultiplier === 'number' ? targetSim.speedMultiplier : 1.0);
        setSimShowDarkWireTrack(typeof targetSim.showDarkWireTrack === 'boolean' ? targetSim.showDarkWireTrack : false);
        setSimParticleStyle(targetSim.flowDirection === 'conventional' ? 'blue-electrons' : 'green-energy');
      }
    };

  return checkScrollSpyActiveCircuit;
}

export interface createScrollToCircuitSimCtx {
  activeNotebook: Notebook;
  [key: string]: any;
}

export function createScrollToCircuitSim(fnCtx: createScrollToCircuitSimCtx) {
  const {
    activeDrawingPageIndexRef,
    activeNotebook,
    applyPaperTransformDirect,
    getPageTopOffset,
    lastDetectedSimIdRef,
    panRef,
    setActivePageIndex,
    simScrollAnimRef,
    workspaceRef,
    zoomRef
  } = fnCtx;

  const scrollToCircuitSim = (targetPageIdx: number, sim: CircuitSimConfig) => {
      const clampedIdx = Math.max(0, Math.min(activeNotebook.pages.length - 1, targetPageIdx));
      const targetPage = activeNotebook.pages[clampedIdx];
      if (!targetPage) return;

      lastDetectedSimIdRef.current = sim.id;
      setActivePageIndex(clampedIdx);
      activeDrawingPageIndexRef.current = clampedIdx;

      const pageTopY = getPageTopOffset(clampedIdx);
      const idSet = new Set(sim.strokeIds);
      let minY = Infinity;
      let maxY = -Infinity;
      for (const s of targetPage.strokes) {
        if (!idSet.has(s.id)) continue;
        for (const p of s.points) {
          if (p.y < minY) minY = p.y;
          if (p.y > maxY) maxY = p.y;
        }
      }
      const simCenterY = Number.isFinite(minY)
        ? (minY + maxY) / 2
        : getPageLogicalHeight(targetPage) * 0.45;
      const docTargetY = pageTopY + simCenterY;
      const wsHeight = workspaceRef.current?.clientHeight || window.innerHeight || 820;
      const targetPanY = Math.min(40, Math.round(wsHeight * 0.46 - docTargetY * zoomRef.current));
      const startPanY = panRef.current.y;
      const curPanX = panRef.current.x;

      if (simScrollAnimRef.current !== null) {
        cancelAnimationFrame(simScrollAnimRef.current);
        simScrollAnimRef.current = null;
      }

      if (Math.abs(targetPanY - startPanY) < 3) {
        applyPaperTransformDirect(zoomRef.current, curPanX, targetPanY, true, true);
        return;
      }

      const startTime = performance.now();
      const duration = 400;
      const step = (now: number) => {
        const t = Math.min(1, (now - startTime) / duration);
        const ease = 1 - Math.pow(1 - t, 3);
        const curPanY = startPanY + (targetPanY - startPanY) * ease;
        applyPaperTransformDirect(zoomRef.current, curPanX, curPanY, t >= 1, true);
        if (t < 1) {
          simScrollAnimRef.current = requestAnimationFrame(step);
        } else {
          simScrollAnimRef.current = null;
        }
      };
      simScrollAnimRef.current = requestAnimationFrame(step);
    };

  return scrollToCircuitSim;
}

export interface createIsForceSimAtIntegerValuesCtx {

  [key: string]: any;
}

export function createIsForceSimAtIntegerValues(fnCtx: createIsForceSimAtIntegerValuesCtx) {
  const {
    isNearExactInt
  } = fnCtx;

  const isForceSimAtIntegerValues = (fSim: ForceSimConfig | null, page: NotePage): boolean => {
    if (!fSim) return false;
    const U = A4_GRID_STEP_PX;
    if (fSim.mode === 'analysis') {
      const pStroke = page.strokes.find((st) => st.id === fSim.primaryStrokeId);
      const ox = pStroke && pStroke.points.length >= 2 ? pStroke.points[0].x : fSim.originX;
      const oy = pStroke && pStroke.points.length >= 2 ? pStroke.points[0].y : fSim.originY;
      const tx =
        pStroke && pStroke.points.length >= 2
          ? pStroke.points[pStroke.points.length - 1].x
          : ox + (fSim.fxUnits ?? 8) * U;
      const ty =
        pStroke && pStroke.points.length >= 2
          ? pStroke.points[pStroke.points.length - 1].y
          : oy - (fSim.fyUnits ?? 6) * U;
      const cx = (tx - ox) / U;
      const cy = (oy - ty) / U;
      const fMag = Math.hypot(cx, cy);
      return (
        Math.abs(cx) >= 0.95 &&
        Math.abs(cy) >= 0.95 &&
        isNearExactInt(cx) &&
        isNearExactInt(cy) &&
        isNearExactInt(fMag)
      );
    }
    if (fSim.mode === 'synthesis') {
      const s1 = page.strokes.find((st) => st.id === fSim.primaryStrokeId);
      const s2 = page.strokes.find((st) => st.id === fSim.secondaryStrokeId);
      const ox = s1 && s1.points.length >= 2 ? s1.points[0].x : fSim.originX;
      const oy = s1 && s1.points.length >= 2 ? s1.points[0].y : fSim.originY;
      const p1x =
        s1 && s1.points.length >= 2
          ? s1.points[s1.points.length - 1].x
          : ox + (fSim.f1xUnits ?? 8) * U;
      const p1y =
        s1 && s1.points.length >= 2
          ? s1.points[s1.points.length - 1].y
          : oy - (fSim.f1yUnits ?? 0) * U;
      const p2x =
        s2 && s2.points.length >= 2
          ? s2.points[s2.points.length - 1].x
          : ox + (fSim.f2xUnits ?? 0) * U;
      const p2y =
        s2 && s2.points.length >= 2
          ? s2.points[s2.points.length - 1].y
          : oy - (fSim.f2yUnits ?? 6) * U;
      const f1x = (p1x - ox) / U;
      const f1y = (oy - p1y) / U;
      const f2x = (p2x - ox) / U;
      const f2y = (oy - p2y) / U;
      const m1 = Math.hypot(f1x, f1y);
      const m2 = Math.hypot(f2x, f2y);
      const mS = Math.hypot(f1x + f2x, f1y + f2y);
      return (
        m1 >= 0.95 &&
        m2 >= 0.95 &&
        isNearExactInt(f1x) &&
        isNearExactInt(f1y) &&
        isNearExactInt(f2x) &&
        isNearExactInt(f2y) &&
        isNearExactInt(m1) &&
        isNearExactInt(m2) &&
        isNearExactInt(mS)
      );
    }
    return false;
  };

  return isForceSimAtIntegerValues;
}

export interface createAttachVectorsForSynthesisCtx {
  getValidForceSims: (page: NotePage) => ForceSimConfig[];
  setSelectedStrokeIds: React.Dispatch<React.SetStateAction<string[]>>;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createAttachVectorsForSynthesis(fnCtx: createAttachVectorsForSynthesisCtx) {
  const {
    buildForceArrowStroke,
    forceSimAnimRef,
    getNextDefaultForceSimName,
    getValidForceSims,
    setActiveNodeStrokeId,
    setForceSimAnim,
    setForceSimSubTab,
    setSelectedStrokeIds,
    showToast,
    updateActivePage
  } = fnCtx;

  const attachVectorsForSynthesis = (primaryId: string, secondaryId: string) => {
    if (primaryId === secondaryId) return;
    const U = A4_GRID_STEP_PX;
    setSelectedStrokeIds([]);
    setActiveNodeStrokeId(null);
    setForceSimSubTab('synthesis');
    forceSimAnimRef.current = null;
    setForceSimAnim(null);

    updateActivePage((page) => {
      const s1 = page.strokes.find((s) => s.id === primaryId);
      const s2 = page.strokes.find((s) => s.id === secondaryId);
      if (!s1 || !s2 || s1.points.length < 2 || s2.points.length < 2) return page;

      const ox = Math.round(s1.points[0].x);
      const oy = Math.round(s1.points[0].y);
      const p1End = s1.points[s1.points.length - 1];
      const p2End = s2.points[s2.points.length - 1];

      const raw1x = (p1End.x - s1.points[0].x) / U;
      const raw1y = (s1.points[0].y - p1End.y) / U;
      const raw2x = (p2End.x - s2.points[0].x) / U;
      const raw2y = (s2.points[0].y - p2End.y) / U;

      let f1x = Math.round(raw1x * 10) / 10;
      let f1y = Math.round(raw1y * 10) / 10;
      if (Math.hypot(f1x, f1y) < 0.4) {
        f1x = 4;
        f1y = 0;
      }
      let f2x = Math.round(raw2x * 10) / 10;
      let f2y = Math.round(raw2y * 10) / 10;
      if (Math.hypot(f2x, f2y) < 0.4) {
        f2x = 0;
        f2y = 4;
      }

      const col1 = s1.color || '#dc2626';
      const col2 = s2.color || '#2563eb';

      const nextStrokes = page.strokes.map((st) => {
        if (st.id === s1.id) {
          return buildForceArrowStroke(
            st.id,
            ox,
            oy,
            ox + f1x * U,
            oy - f1y * U,
            col1,
            st.layerId,
            st.groupId,
            st.shapeType === 'arrow' ? 'arrow' : 'spring-pointer'
          );
        }
        if (st.id === s2.id) {
          return buildForceArrowStroke(
            st.id,
            ox,
            oy,
            ox + f2x * U,
            oy - f2y * U,
            col2,
            st.layerId,
            st.groupId,
            st.shapeType === 'arrow' ? 'arrow' : 'spring-pointer'
          );
        }
        return st;
      });

      const curValid = getValidForceSims(page);
      const existingSyn = curValid.find(
        (sm) =>
          sm.mode === 'synthesis' &&
          ((sm.primaryStrokeId === s1.id && sm.secondaryStrokeId === s2.id) ||
            (sm.primaryStrokeId === s2.id && sm.secondaryStrokeId === s1.id))
      );
      const filteredSims = curValid.filter(
        (sm) =>
          sm.id === existingSyn?.id ||
          (sm.primaryStrokeId !== s1.id &&
            sm.primaryStrokeId !== s2.id &&
            sm.secondaryStrokeId !== s1.id &&
            sm.secondaryStrokeId !== s2.id)
      );

      const targetSimId =
        existingSyn?.id || `fsim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const targetSimName = existingSyn?.name || getNextDefaultForceSimName(page, 'synthesis');
      const newSim: ForceSimConfig = {
        id: targetSimId,
        name: targetSimName,
        mode: 'synthesis',
        originX: ox,
        originY: oy,
        primaryStrokeId: s1.id,
        secondaryStrokeId: s2.id,
        f1xUnits: f1x,
        f1yUnits: f1y,
        f2xUnits: f2x,
        f2yUnits: f2y,
        synthesisStepMode: existingSyn?.synthesisStepMode ?? false,
        step: 0,
        showCalc: false,
      };

      const nextSims = existingSyn
        ? filteredSims.map((sm) => (sm.id === existingSyn.id ? newSim : sm))
        : [...filteredSims, newSim];

      return {
        ...page,
        strokes: nextStrokes,
        forceSims: nextSims,
        activeForceSimId: targetSimId,
      };
    }, true);
    showToast('🧲 Τα 2 διανύσματα ενώθηκαν στην ίδια αρχή — Πατήστε «Σύνθεση» για τη συνισταμένη ΣF!');
  };

  return attachVectorsForSynthesis;
}

export interface createSnapAndAttachRodToSupportCtx {
  setSelectedStrokeIds: React.Dispatch<React.SetStateAction<string[]>>;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createSnapAndAttachRodToSupport(fnCtx: createSnapAndAttachRodToSupportCtx) {
  const {
    setActiveNodeStrokeId,
    setSelectedStrokeIds,
    showToast,
    updateActivePage
  } = fnCtx;

  const snapAndAttachRodToSupport = (
    rodStrokeId: string,
    supportStrokeId: string,
    fixedEnd: 'start' | 'end',
    snapPt: { x: number; y: number }
  ) => {
    setSelectedStrokeIds([]);
    setActiveNodeStrokeId(null);
    updateActivePage((page) => {
      const rodSt = page.strokes.find((s) => s.id === rodStrokeId);
      const supSt = page.strokes.find((s) => s.id === supportStrokeId);
      if (!rodSt || !supSt || rodSt.points.length < 2) return page;
      const p0 = rodSt.points[0];
      const p1 = rodSt.points[rodSt.points.length - 1];
      const fixedPt = fixedEnd === 'start' ? p0 : p1;
      const dx = snapPt.x - fixedPt.x;
      const dy = snapPt.y - fixedPt.y;
      const nextPts =
        fixedEnd === 'start'
          ? [
              { x: snapPt.x, y: snapPt.y, pressure: 0.7 },
              {
                x: p1.x + dx,
                y: p1.y + dy,
                cx: (snapPt.x + p1.x + dx) / 2,
                cy: (snapPt.y + p1.y + dy) / 2,
                pressure: 0.7,
              },
            ]
          : [
              { x: p0.x + dx, y: p0.y + dy, pressure: 0.7 },
              {
                x: snapPt.x,
                y: snapPt.y,
                cx: (p0.x + dx + snapPt.x) / 2,
                cy: (p0.y + dy + snapPt.y) / 2,
                pressure: 0.7,
              },
            ];
      return {
        ...page,
        strokes: page.strokes.map((st) =>
          st.id === rodStrokeId
            ? {
                ...st,
                isShape: true,
                shapeType: 'line',
                points: nextPts,
                rodSupport: { supportStrokeId, fixedEnd },
              }
            : st
        ),
      };
    }, true);
    showToast('🧲 Το νήμα αγκιστρώθηκε στο ταβάνι! Κολλήστε σφαιρίδιο στην κάτω άκρη για Εκκρεμές.');
  };

  return snapAndAttachRodToSupport;
}

export interface createToggleHeatStopwatchCtx {

  [key: string]: any;
}

export function createToggleHeatStopwatch(fnCtx: createToggleHeatStopwatchCtx) {
  const {
    hasUserCustomizedHeatStopwatchRef,
    heatSim,
    heatStopwatchWidth,
    setHeatStopwatchElapsedMs,
    setHeatStopwatchPos,
    setHeatStopwatchRunning,
    setHeatStopwatchWidth,
    setShowHeatStopwatch,
    showPendulumStopwatch,
    simPanelPos
  } = fnCtx;

  const toggleHeatStopwatch = (forceRunning?: boolean) => {
    setShowHeatStopwatch((prev: any) => {
      const next = forceRunning === true ? true : !prev;
      if (next) {
        const nextRun =
          typeof forceRunning === 'boolean'
            ? forceRunning
            : (heatSim.activeHeatSim?.isRunning ?? false);
        setHeatStopwatchRunning(nextRun);
        if (heatSim.activeHeatSim?.elapsedSec) {
          setHeatStopwatchElapsedMs(Math.round(heatSim.activeHeatSim.elapsedSec * 1000));
        }
        if (!hasUserCustomizedHeatStopwatchRef.current) {
          let simEl: HTMLElement | null = null;
          if (typeof document !== 'undefined') {
            simEl = document.querySelector('[data-popover-panel="simulation"]');
          }
          const simRect = simEl?.getBoundingClientRect();
          const simW = simRect ? Math.round(simRect.width) : 304;
          const simLeft = simRect ? Math.round(simRect.left) : simPanelPos.x;
          const simBottom = simRect ? Math.round(simRect.bottom) : simPanelPos.y + 430;
          // Offset slightly if pendulum stopwatch is already open so both can be seen simultaneously
          const offsetY = showPendulumStopwatch ? 160 : 12;
          const targetY = Math.max(16, Math.min(window.innerHeight - 200, simBottom + offsetY));
          setHeatStopwatchWidth(simW);
          setHeatStopwatchPos({ x: simLeft, y: targetY });
        } else {
          setHeatStopwatchPos((cur: any) => {
            if (
              cur.x > window.innerWidth - 60 ||
              cur.y > window.innerHeight - 60 ||
              cur.x < 10
            ) {
              return {
                x: Math.max(10, Math.min(window.innerWidth - heatStopwatchWidth - 10, cur.x)),
                y: Math.max(10, Math.min(window.innerHeight - 120, cur.y)),
              };
            }
            return cur;
          });
        }
      } else {
        setHeatStopwatchRunning(false);
        heatSim.pauseHeatingAndSim();
      }
      return next;
    });
  };

  return toggleHeatStopwatch;
}

export interface createComputeReactionBondsForAtomSimCtx {

  [key: string]: any;
}

export function createComputeReactionBondsForAtomSim(fnCtx: createComputeReactionBondsForAtomSimCtx) {

  const computeReactionBondsForAtomSim = (
      atoms: AtomNode[]
    ): {
      nextAtoms: AtomNode[];
      nextBonds: AtomBond[];
      equationText: string;
    } => {
      if (atoms.length < 2) {
        const el = getPeriodicElementByZ(atoms[0]?.z || 2);
        return {
          nextAtoms: atoms.map((a) => ({ ...a, extraElectrons: 0 })),
          nextBonds: [],
          equationText: el.symbol,
        };
      }
      const sorted = [...atoms].sort((a, b) => a.x - b.x);
      const inferred = inferReactionFromCanvasAtoms(sorted.map((a) => a.z));
      // Αντιστοίχιση των θέσεων του inferred.atomZList με τα πραγματικά AtomNode (ώστε π.χ. C, O, O να συνδεθεί σωστά ως O=C=O)
      const usedIds = new Set<string>();
      const mappedAtoms: AtomNode[] = [];
      for (const targetZ of inferred.atomZList) {
        const match =
          sorted.find((a) => a.z === targetZ && !usedIds.has(a.id)) ||
          sorted.find((a) => !usedIds.has(a.id)) ||
          sorted[0];
        if (match) {
          usedIds.add(match.id);
          mappedAtoms.push(match);
        }
      }
      while (mappedAtoms.length < sorted.length) {
        const rem = sorted.find((a) => !usedIds.has(a.id));
        if (!rem) break;
        usedIds.add(rem.id);
        mappedAtoms.push(rem);
      }

      const extraMap = new Map<string, number>();
      const nextBonds: AtomBond[] = [];
      const ts = Date.now();

      inferred.transfers.forEach((tr, idx) => {
        const fromAt = mappedAtoms[tr.fromAtomIdx];
        const toAt = mappedAtoms[tr.toAtomIdx];
        if (fromAt && toAt && fromAt.id !== toAt.id) {
          nextBonds.push({
            id: `abond-${ts}-ion-${idx}`,
            kind: 'ionic',
            fromAtomId: fromAt.id,
            toAtomId: toAt.id,
            count: tr.count,
          });
          extraMap.set(fromAt.id, (extraMap.get(fromAt.id) || 0) - tr.count);
          extraMap.set(toAt.id, (extraMap.get(toAt.id) || 0) + tr.count);
        }
      });

      inferred.sharedPairs.forEach((sp, idx) => {
        const atA = mappedAtoms[sp.atomAIdx];
        const atB = mappedAtoms[sp.atomBIdx];
        if (atA && atB && atA.id !== atB.id) {
          nextBonds.push({
            id: `abond-${ts}-cov-${idx}`,
            kind: 'covalent',
            fromAtomId: atA.id,
            toAtomId: atB.id,
            count: sp.pairsCount,
          });
        }
      });

      // Αν έχουμε 3 άτομα (π.χ. CO2 ή H2O ή MgCl2) και το κεντρικό άτομο δεν είναι στη μέση οριζόντια, τακτοποίησέ τα ομαλά
      let arrangedAtoms = atoms.map((a) => ({
        ...a,
        extraElectrons: extraMap.get(a.id) || 0,
      }));
      if (mappedAtoms.length === 3 && mappedAtoms[0].z === mappedAtoms[2].z && mappedAtoms[1].z !== mappedAtoms[0].z) {
        const xs = [...atoms.map((a) => a.x)].sort((x1, x2) => x1 - x2);
        const avgY = atoms.reduce((acc, a) => acc + a.y, 0) / atoms.length;
        const posById = new Map<string, { x: number; y: number }>();
        posById.set(mappedAtoms[0].id, { x: xs[0], y: avgY });
        posById.set(mappedAtoms[1].id, { x: xs[1], y: avgY });
        posById.set(mappedAtoms[2].id, { x: xs[2], y: avgY });
        arrangedAtoms = arrangedAtoms.map((a) => {
          const p = posById.get(a.id);
          return p ? { ...a, x: p.x, y: p.y } : a;
        });
      }

      return {
        nextAtoms: normalizeCovalentAtomPositions(arrangedAtoms, nextBonds),
        nextBonds,
        equationText: inferred.equationDisplay,
      };
    };

  return computeReactionBondsForAtomSim;
}

export interface createTriggerAtomReactionAnimationCtx {
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createTriggerAtomReactionAnimation(fnCtx: createTriggerAtomReactionAnimationCtx) {
  const {
    atomReactionAnimRef,
    computeReactionBondsForAtomSim,
    setAtomReactionAnim,
    updateActivePage
  } = fnCtx;

  const triggerAtomReactionAnimation = (simId: string, durationMs = 2000) => {
      // Αν δεν υπάρχουν ακόμα δεσμοί και έχουμε >=2 άτομα, υπολόγισε αυτόματα τους δεσμούς ώστε το 2s animation να μετακινήσει τα ηλεκτρόνια!
      updateActivePage((page) => {
        const targetSim = (page.atomSims || []).find((s) => s.id === simId);
        if (!targetSim || targetSim.atoms.length < 2) return page;
        if ((targetSim.bonds || []).length > 0) {
          return {
            ...page,
            atomSims: (page.atomSims || []).map((s) =>
              s.id === simId ? { ...s, showReactionEquation: true } : s
            ),
          };
        }
        const { nextAtoms, nextBonds, equationText } = computeReactionBondsForAtomSim(
          targetSim.atoms
        );
        return {
          ...page,
          atomSims: (page.atomSims || []).map((s) =>
            s.id === simId
              ? {
                  ...s,
                  atoms: nextAtoms,
                  bonds: nextBonds,
                  showReactionEquation: true,
                  reactionEquationText: s.reactionEquationText || equationText,
                }
              : s
          ),
        };
      }, false);

      const nextAnim = {
        simId,
        startTime: performance.now(),
        durationMs,
      };
      atomReactionAnimRef.current = nextAnim;
      setAtomReactionAnim(nextAnim);
    };

  return triggerAtomReactionAnimation;
}

export interface createBondAtomsByElectronDragCtx {
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createBondAtomsByElectronDrag(fnCtx: createBondAtomsByElectronDragCtx) {
  const {
    updateActivePage
  } = fnCtx;

  const bondAtomsByElectronDrag = (simId: string, fromAtomId: string, toAtomId: string) => {
      if (fromAtomId === toAtomId) return;
      updateActivePage((page) => {
        const targetSim = (page.atomSims || []).find((s) => s.id === simId);
        if (!targetSim) return page;
        const fromAtom = targetSim.atoms.find((a) => a.id === fromAtomId);
        const toAtom = targetSim.atoms.find((a) => a.id === toAtomId);
        if (!fromAtom || !toAtom) return page;

        const elFrom = getPeriodicElementByZ(fromAtom.z);
        const elTo = getPeriodicElementByZ(toAtom.z);
        const isIonic =
          (elFrom.category === 'metal' && elTo.category !== 'metal') ||
          (elTo.category === 'metal' && elFrom.category !== 'metal');

        const curBonds = [...(targetSim.bonds || [])];
        let nextAtoms = [...targetSim.atoms];
        const ts = Date.now();

        if (isIonic) {
          // Μεταφορά ηλεκτρονίου (Ετεροπολικός δεσμός)
          const donor = elFrom.category === 'metal' ? fromAtom : toAtom;
          const acceptor = donor.id === fromAtom.id ? toAtom : fromAtom;
          const donorEl = getPeriodicElementByZ(donor.z);
          const donorValence =
            (donorEl.shells[donorEl.shells.length - 1] || 1) +
            (donor.extraElectrons || 0);
          if (donorValence <= 0) return page;

          const existingIdx = curBonds.findIndex(
            (b) =>
              b.kind === 'ionic' &&
              b.fromAtomId === donor.id &&
              b.toAtomId === acceptor.id
          );
          if (existingIdx >= 0) {
            curBonds[existingIdx] = {
              ...curBonds[existingIdx],
              count: Math.min(3, curBonds[existingIdx].count + 1),
            };
          } else {
            curBonds.push({
              id: `abond-${ts}`,
              kind: 'ionic',
              fromAtomId: donor.id,
              toAtomId: acceptor.id,
              count: 1,
            });
          }
          nextAtoms = nextAtoms.map((a) => {
            if (a.id === donor.id)
              return { ...a, extraElectrons: (a.extraElectrons || 0) - 1 };
            if (a.id === acceptor.id)
              return { ...a, extraElectrons: (a.extraElectrons || 0) + 1 };
            return a;
          });
        } else {
          // Αμοιβαία συνεισφορά ζεύγους ηλεκτρονίων (Ομοιοπολικός δεσμός)
          const existingIdx = curBonds.findIndex(
            (b) =>
              b.kind === 'covalent' &&
              ((b.fromAtomId === fromAtomId && b.toAtomId === toAtomId) ||
                (b.fromAtomId === toAtomId && b.toAtomId === fromAtomId))
          );
          if (existingIdx >= 0) {
            curBonds[existingIdx] = {
              ...curBonds[existingIdx],
              count: curBonds[existingIdx].count >= 3 ? 1 : curBonds[existingIdx].count + 1,
            };
          } else {
            curBonds.push({
              id: `abond-${ts}`,
              kind: 'covalent',
              fromAtomId,
              toAtomId,
              count: 1,
            });
          }
        }

        const normalizedNextAtoms = normalizeCovalentAtomPositions(nextAtoms, curBonds);
        const inferred = inferReactionFromCanvasAtoms(normalizedNextAtoms.map((a) => a.z));
        return {
          ...page,
          atomSims: (page.atomSims || []).map((s) =>
            s.id === simId
              ? {
                  ...s,
                  atoms: normalizedNextAtoms,
                  bonds: curBonds,
                  showReactionEquation: true,
                  reactionEquationText: s.reactionEquationText || inferred.equationDisplay,
                }
              : s
          ),
        };
      });
    };

  return bondAtomsByElectronDrag;
}

export interface createScrollToSpringSimCtx {
  activeNotebook: Notebook;
  [key: string]: any;
}

export function createScrollToSpringSim(fnCtx: createScrollToSpringSimCtx) {
  const {
    activeDrawingPageIndexRef,
    activeNotebook,
    applyPaperTransformDirect,
    getPageTopOffset,
    panRef,
    setActivePageIndex,
    simScrollAnimRef,
    workspaceRef,
    zoomRef
  } = fnCtx;

  const scrollToSpringSim = (targetPageIdx: number, sim: SpringSimConfig) => {
      const clampedIdx = Math.max(0, Math.min(activeNotebook.pages.length - 1, targetPageIdx));
      const targetPage = activeNotebook.pages[clampedIdx];
      if (!targetPage) return;

      setActivePageIndex(clampedIdx);
      activeDrawingPageIndexRef.current = clampedIdx;

      const pageTopY = getPageTopOffset(clampedIdx);
      const idSet = new Set(
        [sim.eqSpringStrokeId, sim.massStrokeId, sim.naturalSpringStrokeId, sim.supportStrokeId].filter(
          Boolean
        ) as string[]
      );
      let minY = Infinity;
      let maxY = -Infinity;
      for (const s of targetPage.strokes) {
        if (!idSet.has(s.id)) continue;
        for (const p of s.points) {
          if (p.y < minY) minY = p.y;
          if (p.y > maxY) maxY = p.y;
        }
      }
      const simCenterY = Number.isFinite(minY)
        ? (minY + maxY) / 2
        : getPageLogicalHeight(targetPage) * 0.45;
      const docTargetY = pageTopY + simCenterY;
      const wsHeight = workspaceRef.current?.clientHeight || window.innerHeight || 820;
      const targetPanY = Math.min(40, Math.round(wsHeight * 0.44 - docTargetY * zoomRef.current));
      const startPanY = panRef.current.y;

      if (simScrollAnimRef.current !== null) {
        cancelAnimationFrame(simScrollAnimRef.current);
        simScrollAnimRef.current = null;
      }

      if (Math.abs(targetPanY - startPanY) < 2) {
        applyPaperTransformDirect(zoomRef.current, 0, targetPanY, true);
        return;
      }

      const startTime = performance.now();
      const duration = 420;
      const step = (now: number) => {
        const t = Math.min(1, (now - startTime) / duration);
        const ease = 1 - Math.pow(1 - t, 3);
        const curPanY = startPanY + (targetPanY - startPanY) * ease;
        applyPaperTransformDirect(zoomRef.current, 0, curPanY, t >= 1);
        if (t < 1) {
          simScrollAnimRef.current = requestAnimationFrame(step);
        } else {
          simScrollAnimRef.current = null;
        }
      };
      simScrollAnimRef.current = requestAnimationFrame(step);
    };

  return scrollToSpringSim;
}

export interface createPerformScrollToSimOnActiveNotebookCtx {
  activeNotebookLiveRef: React.MutableRefObject<Notebook>;
  [key: string]: any;
}

export function createPerformScrollToSimOnActiveNotebook(fnCtx: createPerformScrollToSimOnActiveNotebookCtx) {
  const {
    activeDrawingPageIndexRef,
    activeNotebookLiveRef,
    activePageIndexLiveRef,
    applyPaperTransformDirect,
    getPageTopOffset,
    panRef,
    setActivePageIndex,
    simScrollAnimRef,
    workspaceRef,
    zoomRef
  } = fnCtx;

  const performScrollToSimOnActiveNotebook = (entry: ExternalSimJumpTarget) => {
      const nb = activeNotebookLiveRef.current;
      if (!nb || nb.id !== entry.notebookId) return;
      const clampedIdx = Math.max(0, Math.min(nb.pages.length - 1, entry.pageIdx));
      const targetPage = nb.pages[clampedIdx];
      if (!targetPage) return;

      setActivePageIndex(clampedIdx);
      activeDrawingPageIndexRef.current = clampedIdx;
      activePageIndexLiveRef.current = clampedIdx;

      const pageTopY = getPageTopOffset(clampedIdx);
      let minY = Infinity;
      let maxY = -Infinity;
      if (entry.strokeIds && entry.strokeIds.length > 0) {
        const idSet = new Set(entry.strokeIds);
        for (const s of targetPage.strokes) {
          if (!idSet.has(s.id)) continue;
          for (const p of s.points) {
            if (p.y < minY) minY = p.y;
            if (p.y > maxY) maxY = p.y;
          }
        }
      }
      const simCenterY = Number.isFinite(minY)
        ? (minY + maxY) / 2
        : typeof entry.centerY === 'number' && Number.isFinite(entry.centerY)
        ? entry.centerY
        : getPageLogicalHeight(targetPage) * 0.45;
      const docTargetY = pageTopY + simCenterY;
      const wsHeight = workspaceRef.current?.clientHeight || window.innerHeight || 820;
      const targetPanY = Math.min(40, Math.round(wsHeight * 0.45 - docTargetY * zoomRef.current));
      const startPanY = panRef.current.y;
      const curPanX = panRef.current.x;

      if (simScrollAnimRef.current !== null) {
        cancelAnimationFrame(simScrollAnimRef.current);
        simScrollAnimRef.current = null;
      }
      if (Math.abs(targetPanY - startPanY) < 3) {
        applyPaperTransformDirect(zoomRef.current, curPanX, targetPanY, true, true);
        return;
      }
      const startTime = performance.now();
      const duration = 420;
      const step = (now: number) => {
        const t = Math.min(1, (now - startTime) / duration);
        const ease = 1 - Math.pow(1 - t, 3);
        const curPanY = startPanY + (targetPanY - startPanY) * ease;
        applyPaperTransformDirect(zoomRef.current, curPanX, curPanY, t >= 1, t >= 1);
        if (t < 1) {
          simScrollAnimRef.current = requestAnimationFrame(step);
        } else {
          simScrollAnimRef.current = null;
        }
      };
      simScrollAnimRef.current = requestAnimationFrame(step);
    };

  return performScrollToSimOnActiveNotebook;
}

export interface createJumpToExternalSimCtx {
  activeNotebook: Notebook;
  activeNotebookLiveRef: React.MutableRefObject<Notebook>;
  notebooksRef: React.MutableRefObject<Notebook[]>;
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
  setOpenNotebookIds: React.Dispatch<React.SetStateAction<string[]>>;
  setSelectedStrokeIds: React.Dispatch<React.SetStateAction<string[]>>;
  [key: string]: any;
}

export function createJumpToExternalSim(fnCtx: createJumpToExternalSimCtx) {
  const {
    activeDrawingPageIndexRef,
    activeNotebook,
    activeNotebookLiveRef,
    activePageIndexLiveRef,
    lastDetectedSimIdRef,
    notebooksRef,
    pendingExternalSimScrollRef,
    performScrollToSimOnActiveNotebook,
    setActiveNotebookId,
    setActivePageIndex,
    setForceSimSubTab,
    setNotebooks,
    setOpenNotebookIds,
    setSelectedStrokeIds,
    setSimCircuitSwitchClosed,
    setViewMode,
    showToast
  } = fnCtx;

  const jumpToExternalSim = (entry: ExternalSimJumpTarget) => {
      const targetNb = notebooksRef.current.find((n) => n.id === entry.notebookId);
      if (!targetNb) return;

      // Activate the specific simulation on its page inside the target notebook
      const nextNbs = notebooksRef.current.map((nb) => {
        if (nb.id !== entry.notebookId) return nb;
        return {
          ...nb,
          pages: nb.pages.map((p) => {
            if (p.id !== entry.pageId) return p;
            if (entry.category === 'circuits') return { ...p, activeCircuitSimId: entry.simId };
            if (entry.category === 'springs') return { ...p, activeSpringSimId: entry.simId };
            if (entry.category === 'forces') return { ...p, activeForceSimId: entry.simId };
            if (entry.category === 'heat') return { ...p, activeHeatSimId: entry.simId };
            if (entry.category === 'atoms') return { ...p, activeAtomSimId: entry.simId };
            return p;
          }),
        };
      });
      notebooksRef.current = nextNbs;
      const updatedTargetNb = nextNbs.find((n) => n.id === entry.notebookId);
      if (updatedTargetNb) {
        activeNotebookLiveRef.current = updatedTargetNb;
      }
      setNotebooks(nextNbs);
      setSelectedStrokeIds([]);

      if (entry.category === 'circuits') {
        lastDetectedSimIdRef.current = entry.simId;
        setSimCircuitSwitchClosed(Boolean(entry.switchClosed));
      } else if (entry.category === 'forces' && entry.forceMode) {
        setForceSimSubTab(entry.forceMode);
      }

      const isSameNotebook = activeNotebook.id === entry.notebookId;
      setOpenNotebookIds((prev) =>
        prev.includes(entry.notebookId) ? prev : [...prev, entry.notebookId]
      );
      setViewMode('editor');
      setActiveNotebookId(entry.notebookId);
      setActivePageIndex(entry.pageIdx);
      activeDrawingPageIndexRef.current = entry.pageIdx;
      activePageIndexLiveRef.current = entry.pageIdx;

      if (isSameNotebook) {
        window.requestAnimationFrame(() => {
          performScrollToSimOnActiveNotebook(entry);
        });
      } else {
        pendingExternalSimScrollRef.current = entry;
      }
      showToast(
        `📂 Άνοιγμα: ${entry.notebookFolder || 'Γενικά'} / ${entry.notebookTitle} (Σελ. ${entry.pageIdx + 1}) → ${entry.simName}`
      );
    };

  return jumpToExternalSim;
}

export interface createGetCombinedHookeRowsForPageCtx {

  [key: string]: any;
}

export function createGetCombinedHookeRowsForPage(fnCtx: createGetCombinedHookeRowsForPageCtx) {
  const {
    computeRulerPointerReadout,
    getSpringTerminalsAndWidthVec,
    getValidSpringSims,
    getWeightChainIds
  } = fnCtx;

  const getCombinedHookeRowsForPage = (
    page: NotePage,
    activeSim: SpringSimConfig
  ): HookeMeasurementRow[] => {
    const oneMmPx = 4.6;
    const pW = getPageLogicalWidth(page);
    const allSims = getValidSpringSims(page);
    const plottedSet = new Set<number>(activeSim.hookePlottedWeights || []);
    for (const sm of allSims) {
      for (const w of sm.hookePlottedWeights || []) {
        plottedSet.add(w);
      }
    }

    const byWeight = new Map<number, HookeMeasurementRow>();
    const allSprings = page.strokes.filter((s) => s.shapeType === 'spring');

    for (const sp of allSprings) {
      const ptr = page.strokes.find(
        (s) => s.attachedToSpringId === sp.id && s.points.length >= 2
      );
      if (!ptr) continue;
      const readout = computeRulerPointerReadout(ptr, 0, 0, pW, page);
      if (!readout) continue;

      const spInfo = getSpringTerminalsAndWidthVec(sp);
      const sm = allSims.find((m: any) => m.eqSpringStrokeId === sp.id);
      const ptrColor = ptr.color || '#dc2626';

      if (sm) {
        const chainCount = getWeightChainIds(page, sm.massStrokeId).length;
        const forceN = chainCount * 1.0;
        const smL0Mm = Math.round(sm.naturalLengthPx / oneMmPx);
        const smDeltaLMm = Math.round(Math.abs(spInfo.length - sm.naturalLengthPx) / oneMmPx);
        const smCurLMm = smL0Mm + smDeltaLMm;
        byWeight.set(chainCount, {
          id: `hm-live-${sp.id}-${chainCount}`,
          weightsCount: chainCount,
          forceN,
          lengthMm: smCurLMm,
          deltaLMm: smDeltaLMm,
          plotted: plottedSet.has(chainCount),
          springStrokeId: sp.id,
          pointerColor: ptrColor,
        });
      } else {
        const spLMm = Math.round(spInfo.length / oneMmPx);
        byWeight.set(0, {
          id: `hm-live-${sp.id}-0`,
          weightsCount: 0,
          forceN: 0,
          lengthMm: spLMm,
          deltaLMm: 0,
          plotted: plottedSet.has(0),
          springStrokeId: sp.id,
          pointerColor: ptrColor,
        });
      }
    }

    return Array.from(byWeight.values()).sort(
      (a, b) => a.weightsCount - b.weightsCount || a.deltaLMm - b.deltaLMm
    );
  };

  return getCombinedHookeRowsForPage;
}

export interface createGetReferenceNaturalLengthPxForSpringCtx {

  [key: string]: any;
}

export function createGetReferenceNaturalLengthPxForSpring(fnCtx: createGetReferenceNaturalLengthPxForSpringCtx) {
  const {
    getSpringTerminalsAndWidthVec,
    getValidSpringSims
  } = fnCtx;

  const getReferenceNaturalLengthPxForSpring = (
    page: NotePage,
    springId: string,
    fixedPt: { x: number; y: number },
    freePt: { x: number; y: number },
    fallbackNatLen: number
  ): number => {
    const dLen = Math.max(12, Math.hypot(freePt.x - fixedPt.x, freePt.y - fixedPt.y));
    const uy = (freePt.y - fixedPt.y) / dLen;
    if (uy <= 0.78) return fallbackNatLen;

    const validSims = getValidSpringSims(page);
    const simSpringIds = new Set<string>();
    for (const sm of validSims) {
      if (sm.eqSpringStrokeId) simSpringIds.add(sm.eqSpringStrokeId);
      if (sm.naturalSpringStrokeId) simSpringIds.add(sm.naturalSpringStrokeId);
    }

    // 1. Prefer an unloaded vertical reference spring hanging from the same ceiling row (Φυσικό Μήκος = 0 cm)
    let bestUnloadedFreeY: number | null = null;
    let bestHasPtr = false;
    let bestDistX = Infinity;

    for (const s of page.strokes) {
      if (s.shapeType !== 'spring' || s.id === springId || simSpringIds.has(s.id)) continue;
      const uInfo = getSpringTerminalsAndWidthVec(s);
      const uFixedEnd =
        s.springSupport?.fixedEnd || (uInfo.startTerm.y <= uInfo.endTerm.y ? 'start' : 'end');
      const uFixed = uFixedEnd === 'start' ? uInfo.startTerm : uInfo.endTerm;
      const uFree = uFixedEnd === 'start' ? uInfo.endTerm : uInfo.startTerm;
      const uLen = Math.max(12, uInfo.length);
      const uUy = (uFree.y - uFixed.y) / uLen;
      if (uUy <= 0.78) continue;
      if (Math.abs(uFixed.y - fixedPt.y) > 32) continue;
      const impliedNatLen = (uFree.y - fixedPt.y) / uy;
      if (impliedNatLen < 30 || Math.abs(impliedNatLen - fallbackNatLen) > 42) continue;

      const hasPtr = page.strokes.some((p) => p.attachedToSpringId === s.id);
      const distX = Math.abs(uFixed.x - fixedPt.x);
      if (
        bestUnloadedFreeY === null ||
        (hasPtr && !bestHasPtr) ||
        (hasPtr === bestHasPtr && distX < bestDistX)
      ) {
        bestUnloadedFreeY = uFree.y;
        bestHasPtr = hasPtr;
        bestDistX = distX;
      }
    }

    if (bestUnloadedFreeY !== null) {
      return (bestUnloadedFreeY - fixedPt.y) / uy;
    }

    // 2. Otherwise, if multiple loaded Hooke springs hang from the same ceiling row, share a common y0 baseline
    for (const sm of validSims) {
      if (sm.showAmplitudeLines) continue;
      const otherSp = page.strokes.find((s) => s.id === sm.eqSpringStrokeId);
      if (!otherSp) continue;
      const oInfo = getSpringTerminalsAndWidthVec(otherSp);
      const oFixed = sm.fixedEnd === 'start' ? oInfo.startTerm : oInfo.endTerm;
      const oFree = sm.fixedEnd === 'start' ? oInfo.endTerm : oInfo.startTerm;
      const oLen = Math.max(12, oInfo.length);
      const oUy = (oFree.y - oFixed.y) / oLen;
      if (oUy <= 0.78) continue;
      if (Math.abs(oFixed.y - fixedPt.y) > 32) continue;
      const targetY0 = oFixed.y + oUy * sm.naturalLengthPx;
      const impliedNatLen = (targetY0 - fixedPt.y) / uy;
      if (impliedNatLen >= 30 && Math.abs(impliedNatLen - fallbackNatLen) <= 42) {
        return impliedNatLen;
      }
    }

    return fallbackNatLen;
  };

  return getReferenceNaturalLengthPxForSpring;
}

export interface createSnapAndAttachSpringToSupportCtx {
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createSnapAndAttachSpringToSupport(fnCtx: createSnapAndAttachSpringToSupportCtx) {
  const {
    applySpringSimParametersToStrokes,
    buildSpringQuadCorners,
    getSpringTerminalsAndWidthVec,
    getValidSpringSims,
    orientSpringWidthVec,
    setSelectedHookeSpringId,
    showToast,
    syncAttachedPointersOnSpring,
    updateActivePage
  } = fnCtx;

  const snapAndAttachSpringToSupport = (
    springId: string,
    supportId: string,
    fixedEnd: 'start' | 'end',
    attachPt: { x: number; y: number }
  ) => {
    setSelectedHookeSpringId(springId);
    updateActivePage((page) => {
      const sp = page.strokes.find((s) => s.id === springId);
      const sup = page.strokes.find((s) => s.id === supportId);
      if (!sp || !sup) return page;

      const info = getSpringTerminalsAndWidthVec(sp);
      const curFixed = fixedEnd === 'start' ? info.startTerm : info.endTerm;
      const curFree = fixedEnd === 'start' ? info.endTerm : info.startTerm;
      let ux = (curFree.x - curFixed.x) / info.length;
      let uy = (curFree.y - curFixed.y) / info.length;

      // Align spring cleanly at 90° to the closest perpendicular support segment (supports L-shaped polylines!)
      if (sup.points.length >= 2) {
        const sAx = (info.endTerm.x - info.startTerm.x) / Math.max(1e-4, info.length);
        const sAy = (info.endTerm.y - info.startTerm.y) / Math.max(1e-4, info.length);
        const segHit = findPerpendicularSupportForTerminal(
          attachPt,
          fixedEnd,
          sAx,
          sAy,
          [sup],
          new Set<string>([sp.id]),
          48
        );
        const p0 = segHit ? segHit.segP0 : sup.points[0];
        const p1 = segHit ? segHit.segP1 : sup.points[sup.points.length - 1];
        const sdx = p1.x - p0.x;
        const sdy = p1.y - p0.y;
        const sLen = Math.hypot(sdx, sdy);
        if (sLen >= 20) {
          const tx = sdx / sLen;
          const ty = sdy / sLen;
          // Two unit normals to the support segment
          const n1x = -ty;
          const n1y = tx;
          const dot1 = ux * n1x + uy * n1y;
          if (Math.abs(dot1) >= Math.cos((32 * Math.PI) / 180)) {
            const sign = dot1 >= 0 ? 1 : -1;
            ux = n1x * sign;
            uy = n1y * sign;
          }
        }
      }

      const newFixed = { x: attachPt.x, y: attachPt.y };
      const newFree = {
        x: newFixed.x + ux * info.length,
        y: newFixed.y + uy * info.length,
      };
      const newStart = fixedEnd === 'start' ? newFixed : newFree;
      const newEnd = fixedEnd === 'start' ? newFree : newFixed;
      const wVec = orientSpringWidthVec(ux, uy, info.springWidth, info.widthVec);
      const nextCorners = buildSpringQuadCorners(newStart, newEnd, wVec);

      const nextPageBase: NotePage = {
        ...page,
        strokes: syncAttachedPointersOnSpring(
          page.strokes.map((s) =>
            s.id === sp.id
              ? {
                  ...s,
                  points: nextCorners,
                  springSupport: { supportStrokeId: sup.id, fixedEnd },
                }
              : s
          ),
          sp.id,
          newFree
        ),
      };
      const existingSim = getValidSpringSims(nextPageBase).find(
        (sm: any) => sm.eqSpringStrokeId === sp.id
      );
      if (existingSim) {
        return applySpringSimParametersToStrokes(nextPageBase, {
          ...existingSim,
          supportStrokeId: sup.id,
          fixedEnd,
        });
      }
      return nextPageBase;
    }, true);
    showToast('🧲 Το ελατήριο συνδέθηκε μαγνητικά στη βάση στήριξης!');
  };

  return snapAndAttachSpringToSupport;
}

export interface createAttachPointerToSpringCtx {
  setSelectedStrokeIds: React.Dispatch<React.SetStateAction<string[]>>;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createAttachPointerToSpring(fnCtx: createAttachPointerToSpringCtx) {
  const {
    getSpringTerminalsAndWidthVec,
    getValidSpringSims,
    setActiveNodeStrokeId,
    setSelectedHookeSpringId,
    setSelectedStrokeIds,
    showToast,
    updateActivePage
  } = fnCtx;

  const attachPointerToSpring = (springId: string, pointerId: string) => {
    setSelectedStrokeIds([]);
    setActiveNodeStrokeId(null);
    setSelectedHookeSpringId(springId);
    updateActivePage((page) => {
      const sp = page.strokes.find((s) => s.id === springId);
      const ptr = page.strokes.find((s) => s.id === pointerId);
      if (!sp || !ptr || ptr.points.length < 2) return page;

      const info = getSpringTerminalsAndWidthVec(sp);
      const existingSim = getValidSpringSims(page).find(
        (sm: any) => sm.eqSpringStrokeId === sp.id || sm.naturalSpringStrokeId === sp.id
      );
      const fixedEnd = existingSim?.fixedEnd || sp.springSupport?.fixedEnd || 'start';
      const freePt = fixedEnd === 'start' ? info.endTerm : info.startTerm;

      let pts = ptr.points.map((p) => ({ ...p }));
      const pFirst = pts[0];
      const pLast = pts[pts.length - 1];
      if (
        ptr.shapeType !== 'spring-pointer' &&
        Math.hypot(pLast.x - freePt.x, pLast.y - freePt.y) <
          Math.hypot(pFirst.x - freePt.x, pFirst.y - freePt.y) - 8
      ) {
        pts = [...pts].reverse();
      }
      const dirX = pts[pts.length - 1].x >= pts[0].x ? 1 : -1;
      const rawHorizSpan = Math.abs(pts[pts.length - 1].x - pts[0].x);
      const ptrLen = rawHorizSpan >= 42 && rawHorizSpan <= 78 ? rawHorizSpan : 55;
      const endX = freePt.x + dirX * ptrLen;
      const shiftedPts: BezierPoint[] = [
        { x: freePt.x, y: freePt.y, pressure: 0.7 },
        {
          x: endX,
          y: freePt.y,
          cx: (freePt.x + endX) / 2,
          cy: freePt.y,
          pressure: 0.7,
        },
      ];

      const springPtrPalette = ['#dc2626', '#9333ea', '#16a34a', '#2563eb', '#ea580c'];
      const usedPtrColors = new Set(
        page.strokes
          .filter((s) => s.id !== ptr.id && Boolean(s.attachedToSpringId) && s.color)
          .map((s) => s.color.toLowerCase())
      );
      const curColLower = (ptr.color || '').toLowerCase();
      const isDefaultDarkColor =
        !curColLower ||
        curColLower === '#111827' ||
        curColLower === '#000000' ||
        curColLower === '#0f172a' ||
        curColLower === '#1e293b' ||
        curColLower === '#334155';
      const nextPtrColor =
        !isDefaultDarkColor && !usedPtrColors.has(curColLower)
          ? ptr.color
          : springPtrPalette.find((c) => !usedPtrColors.has(c.toLowerCase())) ||
            springPtrPalette[usedPtrColors.size % springPtrPalette.length];

      return {
        ...page,
        activeSpringSimId: existingSim ? existingSim.id : page.activeSpringSimId,
        strokes: page.strokes.map((s) =>
          s.id === ptr.id
            ? {
                ...s,
                shapeType: 'spring-pointer',
                color: nextPtrColor,
                arrowEnd: true,
                attachedToSpringId: sp.id,
                points: shiftedPts,
              }
            : s
        ),
      };
    }, true);
    showToast('📍 Ο δείκτης συνδέθηκε στο ελατήριο!');
  };

  return attachPointerToSpring;
}

export interface createGetEffectiveRulerGeometryCtx {

  [key: string]: any;
}

export function createGetEffectiveRulerGeometry(fnCtx: createGetEffectiveRulerGeometryCtx) {

  const getEffectiveRulerGeometry = (
    rState: PageRulerState,
    pW: number,
    pH: number
  ): {
    userLength: number;
    effectiveRulerW: number;
    maxLenToPageEdge: number;
    rulerH: number;
    originX: number;
    originY: number;
    centerX: number;
    centerY: number;
    cosA: number;
    sinA: number;
  } => {
    const defaultLen = Math.round(pW * 0.8);
    const userLength = Math.max(69, Math.min(Math.max(pW, pH), rState.lengthPx ?? defaultLen));
    const rulerH = 54;
    const rad = (rState.angle * Math.PI) / 180;
    const cosA = Math.cos(rad);
    const sinA = Math.sin(rad);
    const EDGE_PAD = 0; // Allow the ruler's 0-end & far-end to sit flush right at the page edge without spilling outside
    const marginX = Math.abs(sinA) * (rulerH / 2) + EDGE_PAD;
    const marginY = Math.abs(cosA) * (rulerH / 2) + EDGE_PAD;

    const rawOriginX = rState.x - (userLength / 2) * cosA;
    const rawOriginY = rState.y - (userLength / 2) * sinA;
    const originX = Math.max(marginX, Math.min(pW - marginX, rawOriginX));
    const originY = Math.max(marginY, Math.min(pH - marginY, rawOriginY));

    let maxLenToPageEdge = Math.max(pW, pH) * 1.5;
    if (cosA > 1e-4) {
      maxLenToPageEdge = Math.min(maxLenToPageEdge, (pW - marginX - originX) / cosA);
    } else if (cosA < -1e-4) {
      maxLenToPageEdge = Math.min(maxLenToPageEdge, (marginX - originX) / cosA);
    }
    if (sinA > 1e-4) {
      maxLenToPageEdge = Math.min(maxLenToPageEdge, (pH - marginY - originY) / sinA);
    } else if (sinA < -1e-4) {
      maxLenToPageEdge = Math.min(maxLenToPageEdge, (marginY - originY) / sinA);
    }
    maxLenToPageEdge = Math.max(69, Math.floor(maxLenToPageEdge));

    const effectiveRulerW = Math.max(69, Math.min(userLength, maxLenToPageEdge));
    const centerX = originX + (effectiveRulerW / 2) * cosA;
    const centerY = originY + (effectiveRulerW / 2) * sinA;

    return {
      userLength,
      effectiveRulerW,
      maxLenToPageEdge,
      rulerH,
      originX,
      originY,
      centerX,
      centerY,
      cosA,
      sinA,
    };
  };

  return getEffectiveRulerGeometry;
}

export interface createSyncRulerPointerDomReadoutCtx {

  [key: string]: any;
}

export function createSyncRulerPointerDomReadout(fnCtx: createSyncRulerPointerDomReadoutCtx) {
  const {
    computeRulerPointerReadout
  } = fnCtx;

  const syncRulerPointerDomReadout = (ptrStroke: StrokeObject, dispDx: number, dispDy: number) => {
    const lineEl = document.querySelector(
      `[data-ruler-ptr-line="${ptrStroke.id}"]`
    ) as HTMLElement | null;
    const badgeEl = document.querySelector(
      `[data-ruler-ptr-badge="${ptrStroke.id}"]`
    ) as HTMLElement | null;
    const dashEl = document.querySelector(
      `[data-ruler-ptr-dash="${ptrStroke.id}"]`
    ) as HTMLElement | null;
    if (!lineEl && !badgeEl && !dashEl) return;
    const info = computeRulerPointerReadout(ptrStroke, dispDx, dispDy);
    if (!info) {
      if (lineEl) lineEl.style.display = 'none';
      if (badgeEl) badgeEl.style.display = 'none';
      if (dashEl) dashEl.style.display = 'none';
      return;
    }
    if (lineEl) {
      lineEl.style.display = 'block';
      lineEl.style.left = `${info.clampedXPos}px`;
      lineEl.style.backgroundColor = info.ptrColor;
    }
    if (badgeEl) {
      badgeEl.style.display = 'flex';
      badgeEl.style.left = `${info.badgeX}px`;
      badgeEl.style.top = `${info.badgeY}px`;
      badgeEl.style.color = info.ptrColor;
      badgeEl.style.borderColor = info.ptrColor;
      const arrSpan = badgeEl.querySelector('[data-ruler-ptr-arr="true"]') as HTMLElement | null;
      if (arrSpan) {
        arrSpan.style.color = info.ptrColor;
      }
      const valSpan = badgeEl.querySelector('[data-ruler-ptr-val="true"]');
      if (valSpan) {
        valSpan.textContent = info.cmStr;
      }
    }
    if (dashEl) {
      if (info.isLockedAtZero && info.dashLen > 1) {
        dashEl.style.display = 'block';
        dashEl.style.left = `${info.tipX}px`;
        dashEl.style.top = `${info.tipY}px`;
        dashEl.style.width = `${info.dashLen}px`;
        dashEl.style.transform = `translateY(-50%) rotate(${info.dashAngleDeg}deg)`;
        const svgEl = dashEl.querySelector('svg');
        if (svgEl) {
          svgEl.setAttribute('width', `${Math.max(1, info.dashLen)}`);
        }
        const svgLine = dashEl.querySelector('[data-ruler-ptr-dash-svgline="true"]');
        if (svgLine) {
          svgLine.setAttribute('x2', `${Math.max(1, info.dashLen)}`);
          svgLine.setAttribute('stroke', info.ptrColor);
        }
      } else {
        dashEl.style.display = 'none';
      }
    }
  };

  return syncRulerPointerDomReadout;
}

export interface createAttachWeightToWeightChainCtx {
  getStrokeBounds: (stroke: StrokeObject) => { minX: number; minY: number; maxX: number; maxY: number };
  setSelectedStrokeIds: React.Dispatch<React.SetStateAction<string[]>>;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createAttachWeightToWeightChain(fnCtx: createAttachWeightToWeightChainCtx) {
  const {
    applySpringSimParametersToStrokes,
    getSpringTerminalsAndWidthVec,
    getStrokeBounds,
    getValidSpringSims,
    getWeightChainIds,
    getWeightChainRootId,
    scaleAndMoveMassStrokeToBox,
    setActiveNodeStrokeId,
    setSelectedStrokeIds,
    setSpringSettleAnim,
    showToast,
    springSettleAnimRef,
    updateActivePage
  } = fnCtx;

  const attachWeightToWeightChain = (parentWeightId: string, childWeightId: string) => {
    let didScheduleSettle = false;
    setSelectedStrokeIds([]);
    setActiveNodeStrokeId(null);
    updateActivePage((page) => {
      const parentSt = page.strokes.find((s) => s.id === parentWeightId);
      const childSt = page.strokes.find((s) => s.id === childWeightId);
      if (!parentSt || !childSt || parentSt.id === childSt.id) return page;

      // Prevent circular attachment
      const childSubChain = getWeightChainIds(page, childSt.id);
      if (childSubChain.includes(parentSt.id)) return page;

      const rootIdBefore = getWeightChainRootId(page, parentSt.id);
      const attachedSimBefore = getValidSpringSims(page).find(
        (sm: any) => sm.massStrokeId === rootIdBefore
      );
      let ux = 0;
      let uy = 1;
      if (attachedSimBefore) {
        const eqSp = page.strokes.find((s) => s.id === attachedSimBefore.eqSpringStrokeId);
        if (eqSp) {
          const spInfo = getSpringTerminalsAndWidthVec(eqSp);
          const fixedPt =
            attachedSimBefore.fixedEnd === 'start' ? spInfo.startTerm : spInfo.endTerm;
          const freePt =
            attachedSimBefore.fixedEnd === 'start' ? spInfo.endTerm : spInfo.startTerm;
          ux = (freePt.x - fixedPt.x) / spInfo.length;
          uy = (freePt.y - fixedPt.y) / spInfo.length;
        }
      }
      const halfSpanAlongAxis = (w: number, h: number) =>
        Math.abs(ux) * (w / 2) + Math.abs(uy) * (h / 2);

      const pb = getStrokeBounds(parentSt);
      const pw = Math.max(14, pb.maxX - pb.minX);
      const ph = Math.max(14, pb.maxY - pb.minY);
      const parentCx = (pb.minX + pb.maxX) / 2;
      const parentCy = (pb.minY + pb.maxY) / 2;
      const parentHalfSpan = halfSpanAlongAxis(pw, ph);
      let prevEndX = parentCx + ux * parentHalfSpan;
      let prevEndY = parentCy + uy * parentHalfSpan;

      const updatedMap = new Map<string, StrokeObject>();
      for (let k = 0; k < childSubChain.length; k++) {
        const subId = childSubChain[k];
        const subSt = page.strokes.find((s) => s.id === subId);
        if (!subSt) continue;
        const sb = getStrokeBounds(subSt);
        const sw = Math.max(14, sb.maxX - sb.minX);
        const sh = Math.max(14, sb.maxY - sb.minY);
        const subHalfSpan = halfSpanAlongAxis(sw, sh);
        const hookOverlap = subSt.shapeType === 'hooked-weight' ? -4 : 0;
        const targetCx = prevEndX + ux * (subHalfSpan + hookOverlap);
        const targetCy = prevEndY + uy * (subHalfSpan + hookOverlap);
        const movedSub = scaleAndMoveMassStrokeToBox(subSt, targetCx, targetCy, sw, sh);
        updatedMap.set(subId, {
          ...movedSub,
          attachedToWeightId: k === 0 ? parentSt.id : subSt.attachedToWeightId,
        });
        prevEndX = targetCx + ux * subHalfSpan;
        prevEndY = targetCy + uy * subHalfSpan;
      }

      const nextPage: NotePage = {
        ...page,
        strokes: page.strokes.map((s) => updatedMap.get(s.id) || s),
      };

      const rootId = getWeightChainRootId(nextPage, parentSt.id);
      const fullChain = getWeightChainIds(nextPage, rootId);
      const totalChainedCount = fullChain.length;

      // Check if the root weight of this chain is attached to a SpringSimConfig!
      const attachedSim = getValidSpringSims(nextPage).find((sm: any) => sm.massStrokeId === rootId);
      if (attachedSim) {
        const settledSimId = attachedSim.id;
        let prevSpringLengthPx = 0;
        const eqSp = nextPage.strokes.find((s) => s.id === attachedSim.eqSpringStrokeId);
        if (eqSp) {
          prevSpringLengthPx = getSpringTerminalsAndWidthVec(eqSp).length;
        }
        if (!didScheduleSettle) {
          didScheduleSettle = true;
          const nextAnim = {
            simId: settledSimId,
            startTime: performance.now(),
            fromLengthPx: prevSpringLengthPx > 0 ? prevSpringLengthPx : undefined,
          };
          springSettleAnimRef.current = nextAnim;
          queueMicrotask(() => {
            setSpringSettleAnim(nextAnim);
            showToast(
              `🪝 Συνδέθηκαν ${totalChainedCount} βαρίδια σε σειρά (m = ${(totalChainedCount * 0.1).toFixed(1).replace('.', ',')} kg, W = Fελ = ${totalChainedCount} N)`
            );
          });
        }
        const updatedSim: SpringSimConfig = {
          ...attachedSim,
          mass: Math.max(1.0, fullChain.length * 1.0),
        };
        return applySpringSimParametersToStrokes(nextPage, updatedSim);
      }

      if (!didScheduleSettle) {
        didScheduleSettle = true;
        queueMicrotask(() => {
          showToast(`🪝 Συνδέθηκαν ${totalChainedCount} βαρίδια σε σειρά!`);
        });
      }
      return nextPage;
    }, true);
  };

  return attachWeightToWeightChain;
}

export interface createRegisterOrActivateSpringSimFromLassoCtx {
  activePage: NotePage;
  selectedStrokeIds: string[];
  setSelectedStrokeIds: React.Dispatch<React.SetStateAction<string[]>>;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createRegisterOrActivateSpringSimFromLasso(fnCtx: createRegisterOrActivateSpringSimFromLassoCtx) {
  const {
    activePage,
    attachMassToSpringAndCreateEquilibriumClone,
    attachPointerToSpring,
    getSpringTerminalsAndWidthVec,
    getValidSpringSims,
    pushUndoSnapshot,
    selectedStrokeIds,
    setSelectedStrokeIds,
    setShowSimulationPanel,
    setSimActiveCategory,
    showToast,
    updateActivePage,
    withSuppressedUndo
  } = fnCtx;

  const registerOrActivateSpringSimFromLasso = (): boolean => {
    const rawSelSet = new Set(selectedStrokeIds);
    const selStrokes = activePage.strokes.filter((s) => rawSelSet.has(s.id));
    const springsInSel = selStrokes.filter((s) => s.shapeType === 'spring');
    if (springsInSel.length === 0) {
      showToast('🎯 Επιλέξτε με το Λάσο στο χαρτί το ελατήριο και το βαρίδιο και πατήστε «+ Νέο Ελατήριο»!');
      return false;
    }

    // Check if any selected spring already belongs to a SpringSimConfig
    const existing = getValidSpringSims(activePage).find((sm: any) =>
      springsInSel.some(
        (sp) => sp.id === sm.eqSpringStrokeId || sp.id === sm.naturalSpringStrokeId
      )
    );
    if (existing) {
      updateActivePage((page) => ({ ...page, activeSpringSimId: existing.id }), false);
      setSelectedStrokeIds([]);
      setSimActiveCategory('springs');
      setShowSimulationPanel(true);
      showToast(`🌀 Ενεργοποιήθηκε το ελατήριο "${existing.name}"!`);
      return true;
    }

    // Look for a mass block strictly inside the user's Lasso selection
    const sp = springsInSel[springsInSel.length - 1];
    const info = getSpringTerminalsAndWidthVec(sp);
    const mass = selStrokes.find(
      (s) => s.id !== sp.id && SPRING_MASS_SHAPE_TYPES.includes(s.shapeType || '')
    );
    const pointerInSel = selStrokes.find(
      (s) =>
        s.id !== sp.id &&
        (s.shapeType === 'spring-pointer' || s.shapeType === 'arrow' || Boolean(s.arrowEnd))
    );

    if (mass) {
      pushUndoSnapshot(activePage);
      withSuppressedUndo(() => attachMassToSpringAndCreateEquilibriumClone(sp.id, mass.id));
      if (pointerInSel) {
        withSuppressedUndo(() => attachPointerToSpring(sp.id, pointerInSel.id));
      }
      return true;
    }

    // If only a spring was selected without a mass block, create a clean grey mass block and attach it in ONE Undo step!
    pushUndoSnapshot(activePage);
    const autoSupHit = findBestPerpendicularSupportForSpring(
      info.startTerm,
      info.endTerm,
      activePage.strokes,
      new Set<string>([sp.id]),
      28
    );
    const fixedEnd: 'start' | 'end' = autoSupHit?.fixedEnd || sp.springSupport?.fixedEnd || 'start';
    const freePt = fixedEnd === 'start' ? info.endTerm : info.startTerm;
    const fixedPt = fixedEnd === 'start' ? info.startTerm : info.endTerm;
    const ux = (freePt.x - fixedPt.x) / info.length;
    const uy = (freePt.y - fixedPt.y) / info.length;
    const bw = 69;
    const bh = 46;
    const mCx = freePt.x + ux * (bw / 2);
    const mCy = freePt.y + uy * (bh / 2);
    const newMassId = `mass-auto-${Date.now()}`;
    const newMassStroke: StrokeObject = {
      id: newMassId,
      tool: 'pen',
      penType: 'ballpoint',
      color: '#0f172a',
      fillColor: '#cbd5e1',
      fillStyle: 'solid',
      fillTransparency: 45,
      width: 2.0,
      opacity: 1,
      lineStyle: 'solid',
      isShape: true,
      shapeType: 'rectangle',
      layerId: sp.layerId,
      points: [
        { x: mCx - bw / 2, y: mCy - bh / 2, pressure: 0.7 },
        { x: mCx + bw / 2, y: mCy - bh / 2, pressure: 0.7 },
        { x: mCx + bw / 2, y: mCy + bh / 2, pressure: 0.7 },
        { x: mCx - bw / 2, y: mCy + bh / 2, pressure: 0.7 },
        { x: mCx - bw / 2, y: mCy - bh / 2, pressure: 0.7 },
      ],
    };
    updateActivePage((page) => ({ ...page, strokes: [...page.strokes, newMassStroke] }), false);
    withSuppressedUndo(() => attachMassToSpringAndCreateEquilibriumClone(sp.id, newMassId));
    if (pointerInSel) {
      withSuppressedUndo(() => attachPointerToSpring(sp.id, pointerInSel.id));
    }
    return true;
  };

  return registerOrActivateSpringSimFromLasso;
}

export interface createEvalCircuitProposalSpanCtx {

  [key: string]: any;
}

export function createEvalCircuitProposalSpan(fnCtx: createEvalCircuitProposalSpanCtx) {
  const {
    circuitProposal
  } = fnCtx;

  const evalCircuitProposalSpan = (
    prop: NonNullable<typeof circuitProposal>,
    span: NonNullable<typeof circuitProposal>['spans'][number]
  ): { x1: number; y1: number; x2: number; y2: number } => {
    if (span.kind === 'h-top') {
      const x1 = span.fixedX1 !== undefined ? span.fixedX1 : prop.xLeft;
      const x2 = span.fixedX2 !== undefined ? span.fixedX2 : prop.xRight;
      const y1 = prop.yTop + (span.yOffset || 0);
      const y2 = prop.yTop + (span.yOffset2 !== undefined ? span.yOffset2 : span.yOffset || 0);
      return { x1, y1, x2, y2 };
    }
    if (span.kind === 'h-bot') {
      const x1 = span.fixedX1 !== undefined ? span.fixedX1 : prop.xLeft;
      const x2 = span.fixedX2 !== undefined ? span.fixedX2 : prop.xRight;
      const y1 = prop.yBot + (span.yOffset || 0);
      const y2 = prop.yBot + (span.yOffset2 !== undefined ? span.yOffset2 : span.yOffset || 0);
      return { x1, y1, x2, y2 };
    }
    if (span.kind === 'v-left') {
      const swStartY = prop.yTop + (prop.leftSwitchTopYOffset || 0);
      const swYCenter = (swStartY + prop.yBot) / 2;
      const swHalfGap = Math.min(21, Math.max(14, Math.abs(prop.yBot - swStartY) * 0.18));
      const swYTop = Math.round(swYCenter - swHalfGap);
      const swYBot = Math.round(swYCenter + swHalfGap);
      if (span.id === 'v-left-top') {
        const y1 = span.fixedY1 !== undefined ? span.fixedY1 : prop.yTop;
        const y2 = span.fixedY2 !== undefined ? span.fixedY2 : swYTop;
        return { x1: prop.xLeft, y1, x2: prop.xLeft, y2: Math.min(y2, swYTop) };
      }
      if (span.id === 'v-left-bot') {
        const y1 = span.fixedY1 !== undefined ? span.fixedY1 : swYBot;
        const y2 = span.fixedY2 !== undefined ? span.fixedY2 : prop.yBot;
        return { x1: prop.xLeft, y1: Math.max(y1, swYBot), x2: prop.xLeft, y2 };
      }
      const y1 = span.fixedY1 !== undefined ? span.fixedY1 : prop.yTop;
      const y2 = span.fixedY2 !== undefined ? span.fixedY2 : prop.yBot;
      return { x1: prop.xLeft, y1, x2: prop.xLeft, y2 };
    }
    const y1 =
      span.fixedY1 !== undefined
        ? span.fixedY1
        : prop.yTop + (prop.topRightYOffset || 0);
    const y2 =
      span.fixedY2 !== undefined
        ? span.fixedY2
        : prop.yBot + (prop.botRightYOffset || 0);
    return {
      x1: prop.xRight,
      y1,
      x2: prop.xRight,
      y2,
    };
  };

  return evalCircuitProposalSpan;
}

export interface createGetCircuitGlowSpritesCtx {

  [key: string]: any;
}

export function createGetCircuitGlowSprites(fnCtx: createGetCircuitGlowSpritesCtx) {
  const {
    circuitGlowSpritesRef
  } = fnCtx;

  const getCircuitGlowSprites = () => {
    if (circuitGlowSpritesRef.current) return circuitGlowSpritesRef.current;
    if (typeof document === 'undefined') return null;

    const makeDotSprite = (fill: string, glow: string, r: number, blur: number, stroke?: string) => {
      const logicalSize = 36;
      const dpr = 2;
      const c = document.createElement('canvas');
      c.width = logicalSize * dpr;
      c.height = logicalSize * dpr;
      const sCtx = c.getContext('2d');
      if (sCtx) {
        sCtx.scale(dpr, dpr);
        const mid = logicalSize / 2;
        sCtx.save();
        sCtx.fillStyle = fill;
        sCtx.shadowColor = glow;
        sCtx.shadowBlur = blur;
        sCtx.beginPath();
        sCtx.arc(mid, mid, r, 0, Math.PI * 2);
        sCtx.fill();
        sCtx.restore();
        if (stroke) {
          sCtx.strokeStyle = stroke;
          sCtx.lineWidth = 1.6;
          sCtx.beginPath();
          sCtx.arc(mid, mid, r, 0, Math.PI * 2);
          sCtx.stroke();
        }
      }
      return c;
    };

    const haloCanvas = document.createElement('canvas');
    haloCanvas.width = 128;
    haloCanvas.height = 128;
    const hCtx = haloCanvas.getContext('2d');
    if (hCtx) {
      const grad = hCtx.createRadialGradient(64, 64, 5, 64, 64, 64);
      grad.addColorStop(0, 'rgba(254, 240, 138, 1)');
      grad.addColorStop(0.45, 'rgba(250, 204, 21, 0.62)');
      grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
      hCtx.fillStyle = grad;
      hCtx.beginPath();
      hCtx.arc(64, 64, 64, 0, Math.PI * 2);
      hCtx.fill();
    }

    circuitGlowSpritesRef.current = {
      electronGreen: makeDotSprite('#84cc16', '#4ade80', 4.8, 9),
      electronCyan: makeDotSprite('#38bdf8', '#0ea5e9', 4.8, 9),
      electronEmerald: makeDotSprite('#10b981', '#059669', 4.8, 9),
      electronViolet: makeDotSprite('#a78bfa', '#7c3aed', 4.8, 9),
      bulbHalo: haloCanvas,
      switchRed: makeDotSprite('#ef4444', 'rgba(239, 68, 68, 0.55)', 6.4, 6, '#fecaca'),
      switchGreen: makeDotSprite('#22c55e', 'rgba(34, 197, 94, 0.5)', 6.4, 6, '#bbf7d0'),
    };
    return circuitGlowSpritesRef.current;
  };

  return getCircuitGlowSprites;
}
