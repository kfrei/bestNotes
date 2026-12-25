import type React from "react";
import { loadFirebase } from "../../services/firebaseLazy";
import { ACTIVE_NOTEBOOK_STORAGE_KEY, AUTH_FLAG_STORAGE_KEY, DEFAULT_SHOWCASE_FOLDER_COLOR, DEFAULT_SHOWCASE_FOLDER_ICON, DEFAULT_SHOWCASE_FOLDER_NAME, UI_SESSION_STORAGE_KEY, buildShowcaseCloneFromNotebook, cleanNotebookForStorage, findInitialShowcaseSeedMatches, hasNotebookCloudDirtyPages, isShowcaseNotebook, saveLibraryShelfCache, saveNotebooksToLocalAndIdb, saveShowcaseMetaToFirestore, saveShowcaseNotebookToFirestoreChunked, serializeNotebookForFirestore } from "../../services/storage";
import { normalizeGreekSearchText } from "../../utils/search/greekSmartNotebookSearch";
import { ACIDS_NOTEBOOK_ID, BASES_NOTEBOOK_ID, CELL_BIOLOGY_NOTEBOOK_ID, CONDUCTORS_CURRENT_NOTEBOOK_ID, DAVINCI_NOTEBOOK_ID, EINSTEIN_NOTEBOOK_ID, ELECTRICAL_RESISTANCE_NOTEBOOK_ID, ELECTRIC_CIRCUIT_NOTEBOOK_ID, PHOTOSYNTHESIS_NOTEBOOK_ID, VOLCANO_NOTEBOOK_ID, WATER_CHEMISTRY_NOTEBOOK_ID, WATER_PHASES_NOTEBOOK_ID, WATER_PHASE_CHANGES_NOTEBOOK_ID, WEIGHT_NOTEBOOK_ID } from "../../data/seedIds";
import { NotePage, Notebook, TextObject, getPageLogicalHeight, getPageLogicalWidth } from "../../types/note";
import { loadGravityEngine } from "../../simulations/modules/gravity/lazyGravityEngine";
import { trackFeatureUse } from "../../utils/featureUsageTracker";
import type { StrokeObject } from "../../types/note";


export function runAppEffect_18(fnCtx: Record<string, any> & {
  activeNotebookLiveRef: React.MutableRefObject<Notebook>;
}): void | (() => void) {
  const {
    activeNotebookLiveRef,
    activePageIndexLiveRef,
    gravityBodiesRef,
    gravityConfigRef,
    gravityElapsedSecRef,
    gravityGraphSamplesRef,
    gravityHiddenStrokeIdsRef,
    gravityOffsetsRef,
    gravitySegmentsRef,
    gravityStepHistoryRef,
    isGravityRunning,
    liveTvSenderRef,
    renderStaticSceneRef,
    setGravityEnergyStats,
    setGravityStepMeta,
    setIsGravityRunning,
    showSimulationPanel,
    simActiveCategory
  } = fnCtx;

    const curActivePage =
      activeNotebookLiveRef.current.pages[activePageIndexLiveRef.current] ||
      activeNotebookLiveRef.current.pages[0];
    const hasSavedPreset = Boolean(
      curActivePage?.savedGravityPreset || curActivePage?.savedGravityPresets?.length
    );
    if (!isGravityRunning || (!showSimulationPanel && !hasSavedPreset) || simActiveCategory !== 'gravity') return;
    let rafId = 0;
    let cancelled = false;
    let lastTs = performance.now();
    let lastUiTs = 0;
    let outOfBoundsSinceMs: number | null = null;

    let gravityEngCached: Awaited<ReturnType<typeof loadGravityEngine>> | null = null;
    void loadGravityEngine().then((gravityEng) => {
      if (cancelled) return;
      gravityEngCached = gravityEng;
      if (gravityStepHistoryRef?.current && gravityStepHistoryRef.current.snapshots.length === 0) {
        gravityEng.recordGravitySnapshot(
          gravityStepHistoryRef.current,
          gravityBodiesRef.current,
          gravityElapsedSecRef?.current ?? 0,
          gravityGraphSamplesRef?.current ?? [],
          true
        );
      }
      lastTs = performance.now();
      const tick = (now: number) => {
        if (cancelled) return;
        const dtSec = Math.min(0.033, Math.max(0.001, (now - lastTs) / 1000));
        lastTs = now;
        const curPage =
          activeNotebookLiveRef.current.pages[activePageIndexLiveRef.current] ||
          activeNotebookLiveRef.current.pages[0];
        const pW = curPage ? getPageLogicalWidth(curPage) : 794;
        const pH = curPage ? getPageLogicalHeight(curPage) : 1123;

        gravityEng.stepGravityScene(
          gravityBodiesRef.current,
          gravitySegmentsRef.current,
          gravityConfigRef.current,
          dtSec,
          pW,
          pH
        );

        // Record live telemetry sample for Mechanics transparent graphs (x-t, u-t, K/U-t)
        if (gravityElapsedSecRef && gravityGraphSamplesRef) {
          gravityElapsedSecRef.current += dtSec;
          const samplesArr = gravityGraphSamplesRef.current;
          const prevSample = samplesArr.length > 0 ? samplesArr[samplesArr.length - 1] : null;
          if (!prevSample || gravityElapsedSecRef.current - prevSample.t >= 0.025) {
            const eStats = gravityEng.computeGravityEnergyStats(
              gravityBodiesRef.current,
              gravitySegmentsRef.current,
              gravityConfigRef.current,
              pH
            );
            samplesArr.push(
              gravityEng.sampleGravityGraphPoint(
                gravityBodiesRef.current,
                eStats.kineticJ,
                eStats.potentialJ,
                gravityElapsedSecRef.current,
                gravitySegmentsRef.current,
                eStats.refFloorY,
                gravityConfigRef.current.gravity
              )
            );
            if (samplesArr.length > 900) {
              samplesArr.splice(0, samplesArr.length - 900);
            }
          }
          if (gravityStepHistoryRef?.current) {
            gravityEng.recordGravitySnapshot(
              gravityStepHistoryRef.current,
              gravityBodiesRef.current,
              gravityElapsedSecRef.current,
              samplesArr,
              false
            );
          }
        }

        const offsets = gravityOffsetsRef.current;
        offsets.clear();
        let hasDynamicBody = false;
        let allDynamicOutOfPage = true;
        let allDynamicAtRest = true;
        const curCfg = gravityConfigRef.current;
        const isDeadStopFriction =
          curCfg.restitution <= 0.05 && curCfg.frictionEnabled && curCfg.frictionMu >= 1.5;
        const restFreezeThreshold =
          isDeadStopFriction && gravityElapsedSecRef.current > 0.08 ? 0.04 : 0.75;
        for (const b of gravityBodiesRef.current) {
          if (!b.pinned) {
            hasDynamicBody = true;
            if (!b.onGround || (b.restSeconds ?? 0) < restFreezeThreshold) {
              allDynamicAtRest = false;
            }
            const halfW = b.shapeKind === 'ball' ? b.radius : b.halfW;
            const halfH = b.shapeKind === 'ball' ? b.radius : b.halfH;
            const isOutsidePage =
              b.cx + halfW < 0 ||
              b.cx - halfW > pW ||
              b.cy + halfH < 0 ||
              b.cy - halfH > pH;
            if (!isOutsidePage) {
              allDynamicOutOfPage = false;
            }

            const dx = b.cx - b.initCx;
            const dy = b.cy - b.initCy;
            const dAngle =
              b.shapeKind === 'box' ? (b.angle ?? b.initAngle ?? 0) - (b.initAngle ?? 0) : 0;
            offsets.set(b.strokeId, {
              dx,
              dy,
              dAngle,
              pivotX: b.initCx,
              pivotY: b.initCy,
            });
            if (b.pushers && b.pushers.length > 0) {
              for (const p of b.pushers) {
                offsets.set(p.strokeId, { dx, dy });
              }
            }
          }
        }

        renderStaticSceneRef.current();
        if (liveTvSenderRef?.current) {
          liveTvSenderRef.current.sendGravityOffsets(
            Array.from(offsets.entries()),
            gravityHiddenStrokeIdsRef?.current
              ? Array.from(gravityHiddenStrokeIdsRef.current)
              : undefined
          );
        }

        // Auto-pause cleanly once all dynamic bodies have come to complete rest (friction / drag / inelastic stop)
        if (hasDynamicBody && allDynamicAtRest) {
          for (const b of gravityBodiesRef.current) {
            if (!b.pinned) {
              b.vx = 0;
              b.vy = 0;
              if (!isDeadStopFriction) {
                b.trail = [{ x: b.cx, y: b.cy }];
              }
            }
          }
          setGravityEnergyStats(
            gravityEng.computeGravityEnergyStats(
              gravityBodiesRef.current,
              gravitySegmentsRef.current,
              gravityConfigRef.current,
              pH
            )
          );
          renderStaticSceneRef.current();
          cancelled = true;
          setIsGravityRunning(false);
          return;
        }

        // Auto-pause 1 second after all dynamic bodies have exited the page bounds
        if (hasDynamicBody && allDynamicOutOfPage) {
          if (outOfBoundsSinceMs === null) {
            outOfBoundsSinceMs = now;
          } else if (now - outOfBoundsSinceMs >= 1000) {
            setGravityEnergyStats(
              gravityEng.computeGravityEnergyStats(
                gravityBodiesRef.current,
                gravitySegmentsRef.current,
                gravityConfigRef.current,
                pH
              )
            );
            cancelled = true;
            setIsGravityRunning(false);
            return;
          }
        } else {
          outOfBoundsSinceMs = null;
        }

        if (now - lastUiTs >= 70) {
          lastUiTs = now;
          setGravityEnergyStats(
            gravityEng.computeGravityEnergyStats(
              gravityBodiesRef.current,
              gravitySegmentsRef.current,
              gravityConfigRef.current,
              pH
            )
          );
        }

        rafId = window.requestAnimationFrame(tick);
      };

      rafId = window.requestAnimationFrame(tick);
    });
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      if (gravityEngCached && gravityStepHistoryRef?.current && gravityBodiesRef.current.length > 0) {
        gravityEngCached.recordGravitySnapshot(
          gravityStepHistoryRef.current,
          gravityBodiesRef.current,
          gravityElapsedSecRef?.current ?? 0,
          gravityGraphSamplesRef?.current ?? [],
          true
        );
        setGravityStepMeta?.({
          elapsedSec: gravityElapsedSecRef?.current ?? 0,
          canStepBack: gravityStepHistoryRef.current.cursorIdx > 0,
        });
      }
    };
  
}


export function runAppEffect_22(fnCtx: Record<string, any> & {
  activePage: NotePage;
  getStrokeBounds: (stroke: StrokeObject) => { minX: number; minY: number; maxX: number; maxY: number };
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
}): void | (() => void) {
  const {
    activePage,
    applySpringSimParametersToStrokes,
    computeEquilibriumLengthPx,
    getReferenceNaturalLengthPxForSpring,
    getSpringTerminalsAndWidthVec,
    getStrokeBounds,
    getValidSpringSims,
    getWeightChainIds,
    isDrawingRef,
    isSpringSimulating,
    scaleAndMoveMassStrokeToBox,
    springSettleAnim,
    updateActivePage
  } = fnCtx;

    if (isSpringSimulating || springSettleAnim || isDrawingRef.current) return;
    const sims = getValidSpringSims(activePage);
    if (
      sims.length === 0 &&
      !activePage.strokes.some((s) => s.shapeType === 'hooked-weight')
    ) {
      return;
    }
    const hasOversizedHookedWeight = activePage.strokes.some((s) => {
      if (s.shapeType !== 'hooked-weight') return false;
      const b = getStrokeBounds(s);
      return Math.abs(b.maxX - b.minX - 25) > 1.5 || Math.abs(b.maxY - b.minY - 48) > 1.5;
    });
    const needsSimSync = sims.some((sm: any) => {
      if (sm.showAmplitudeLines) return false;
      const eqSp = activePage.strokes.find((s) => s.id === sm.eqSpringStrokeId);
      const massSt = activePage.strokes.find((s) => s.id === sm.massStrokeId);
      if (!eqSp || !massSt) return false;
      const chainCount = getWeightChainIds(activePage, sm.massStrokeId).length;
      if (chainCount <= 0) return false;
      const expectedMass = chainCount * 1.0;
      const spInfo = getSpringTerminalsAndWidthVec(eqSp);
      const fixedPt = sm.fixedEnd === 'start' ? spInfo.startTerm : spInfo.endTerm;
      const freePt = sm.fixedEnd === 'start' ? spInfo.endTerm : spInfo.startTerm;
      const dLen = Math.max(12, spInfo.length);
      const ux = (freePt.x - fixedPt.x) / dLen;
      const uy = (freePt.y - fixedPt.y) / dLen;
      const refNatLen = getReferenceNaturalLengthPxForSpring(
        activePage,
        eqSp.id,
        fixedPt,
        freePt,
        sm.naturalLengthPx
      );
      const expectedEqLen = computeEquilibriumLengthPx(
        refNatLen,
        ux,
        uy,
        expectedMass,
        1.0
      );
      return (
        Math.abs(spInfo.length - expectedEqLen) > 0.5 ||
        Math.abs(sm.naturalLengthPx - refNatLen) > 0.5 ||
        Math.abs(sm.mass - expectedMass) > 0.01 ||
        Math.abs(sm.stiffness - 1.0) > 0.01
      );
    });

    if (!needsSimSync && !hasOversizedHookedWeight) return;

    updateActivePage((page) => {
      let curPage: NotePage = {
        ...page,
        strokes: page.strokes.map((s) => {
          if (s.shapeType !== 'hooked-weight') return s;
          const b = getStrokeBounds(s);
          if (Math.abs(b.maxX - b.minX - 25) <= 1.5 && Math.abs(b.maxY - b.minY - 48) <= 1.5) {
            return s;
          }
          return scaleAndMoveMassStrokeToBox(
            s,
            (b.minX + b.maxX) / 2,
            (b.minY + b.maxY) / 2,
            25,
            48
          );
        }),
      };
      const curActiveId = page.activeSpringSimId;
      for (const sm of getValidSpringSims(curPage)) {
        if (sm.showAmplitudeLines) continue;
        const eqSp = curPage.strokes.find((s) => s.id === sm.eqSpringStrokeId);
        if (!eqSp) continue;
        const chainCount = getWeightChainIds(curPage, sm.massStrokeId).length;
        if (chainCount <= 0) continue;
        const expectedMass = chainCount * 1.0;
        const spInfo = getSpringTerminalsAndWidthVec(eqSp);
        const fixedPt = sm.fixedEnd === 'start' ? spInfo.startTerm : spInfo.endTerm;
        const freePt = sm.fixedEnd === 'start' ? spInfo.endTerm : spInfo.startTerm;
        const refNatLen = getReferenceNaturalLengthPxForSpring(
          curPage,
          eqSp.id,
          fixedPt,
          freePt,
          sm.naturalLengthPx
        );
        curPage = applySpringSimParametersToStrokes(curPage, {
          ...sm,
          naturalLengthPx: refNatLen,
          baseMassWidthPx: 25,
          baseMassHeightPx: 48,
          mass: expectedMass,
          stiffness: 1.0,
        });
      }
      return {
        ...curPage,
        activeSpringSimId: curActiveId || curPage.activeSpringSimId,
      };
    }, false);
  
}

