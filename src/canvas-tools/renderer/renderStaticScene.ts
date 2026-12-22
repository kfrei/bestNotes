import type React from "react";
import type { Notebook, NotePage, ForceSimConfig } from "../../types/note";
import { drawInteractiveAngleOverlay, isSameAngleEditor } from "../../utils/interactiveAngleTool";
import type { ActiveAngleEditor } from "../../utils/interactiveAngleTool";
import { ImageObject, StrokeObject, getEffectivePaperColor, getPageLogicalHeight, getPageLogicalWidth, isDarkPaperColor } from "../../types/note";
import { analyzeCircuitForSimulation, getCircuitComponentsWithTerminals, getSimExpandedStrokeSet, getValidCircuitSims, renderHeatSimulation } from "../../simulations";
import { computeFreehandKeyNodeIndices, distance } from "../../utils/geometryAndAlgorithms";
import { drawPaperBackground } from "./drawPaperBackground";
import { getCachedGravityEngine } from "../../simulations/modules/gravity/lazyGravityEngine";
import { renderGravityGraphsOverlay } from "../../simulations/modules/gravity/gravityGraphsRenderer";
import { computeHiddenHookeAnnotationIds, isHookeMultiSpringPage } from "../../features/livePdf/hookeLivePdfLock";
import { selectionRotateHoverState } from "../hitTest/canvasHitTestHelpers";

export interface RenderStaticSceneContext {
  activeNotebook: Notebook;
  activeNotebookLiveRef: React.MutableRefObject<Notebook>;
  activePageIndex: number;
  selectedStrokeIds: string[];
  selectedImageId: string | null;
  selectedImageIds: string[];
  selectedLassoTextIds: string[];
  getValidForceSims: (page: NotePage) => ForceSimConfig[];
  getStrokeBounds: (stroke: StrokeObject) => { minX: number; minY: number; maxX: number; maxY: number };
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
  heatSim: any;
  [key: string]: any;
}

export function renderStaticSceneImpl(forceActive: boolean, ctxParams: RenderStaticSceneContext): void {
  const {
    activeAngleEditor,
    activeBezierNodeRef,
    activeDeleteNodeRef,
    activeDrawingPageIndexRef,
    activeNodeStrokeId,
    activeNotebook,
    activeNotebookLiveRef,
    activePageIndex,
    autoSwitchHitRef,
    autoSwitchHitsRef,
    draggingSpringMassRef,
    drawStrokeOnContext,
    getSelectionBounds,
    getStrokeBounds,
    getValidForceSims,
    getValidFreehandKeyNodeIndices,
    gravityBodiesRef,
    gravitySegmentsRef,
    gravityConfigRef,
    gravityGraphSamplesRef,
    gravityOverlayHitRef,
    draggingGravityGraphRef,
    draggingGravityGraphResizeRef,
    selectedGravityGraphKeys,
    gravityOffsetsRef,
    gravityV0FlashIntensityRef,
    heatSim,
    imageElementsCacheRef,
    isActivelyErasingRef,
    isDirectNodeTool,
    isGravityRunningRef,
    isHeatSelectTool,
    isLassoTool,
    isMoveOnlyLassoSelection,
    isShapeTool,
    isShapeWithoutNodes,
    isSimulating,
    isSpringSimulating,
    lastCreatedShapeIdsRef,
    overCanvasDirtyMapRef,
    overTextCanvasMapRef,
    overTextCanvasRef,
    renderStaticSceneRef,
    resolveMathGraphDiagram,
    resolveWaveAxesDiagram,
    rulerState,
    selectedImageId,
    selectedImageIds,
    selectedLassoTextIds,
    selectedReactionSimIds = [],
    selectedStrokeIds,
    selectionTransformRef,
    setNotebooks,
    showSimulationPanel,
    simActiveCategory,
    springPhaseShiftAnim,
    springSettleAnim,
    springSettleAnimRef,
    staticCanvasMapRef,
    staticCanvasRef,
    staticPageRenderCacheRef,
    zoomRef,
    CANVAS_DPR
  } = ctxParams;

    const pagesSource = isActivelyErasingRef.current
      ? activeNotebookLiveRef.current.pages
      : activeNotebook.pages;
    const effectiveActiveIdx = activeDrawingPageIndexRef.current ?? activePageIndex;

    pagesSource.forEach((pageObj, pageIdx) => {
      const canvas = staticCanvasMapRef.current.get(pageObj.id) || (pageIdx === effectiveActiveIdx ? staticCanvasRef.current : null);
      if (!canvas) return;
      const overCanvas =
        overTextCanvasMapRef.current.get(pageObj.id) ||
        (pageIdx === effectiveActiveIdx ? overTextCanvasRef.current : null);

      const isCurrentActivePage = pageIdx === effectiveActiveIdx;
      const cachedPage = staticPageRenderCacheRef.current.get(pageObj.id);

      let activeOverlaySig = '';
      if (isCurrentActivePage) {
        const hasAnySelectionOrOverlay =
          selectedStrokeIds.length > 0 ||
          Boolean(selectedImageId) ||
          selectedImageIds.length > 0 ||
          selectedLassoTextIds.length > 0 ||
          selectedReactionSimIds.length > 0 ||
          Boolean(activeNodeStrokeId) ||
          Boolean(activeAngleEditor && activeAngleEditor.pageId === pageObj.id) ||
          Boolean(pageObj.angleMarks?.length) ||
          rulerState.visible ||
          (isShapeTool && lastCreatedShapeIdsRef.current.length > 0) ||
          (isSimulating && Boolean(pageObj.circuitSims?.length)) ||
          Boolean(pageObj.springSims?.length) ||
          Boolean(pageObj.forceSims?.some((fs) => fs.mode === 'pendulum')) ||
          Boolean(pageObj.heatSims?.length);
        if (hasAnySelectionOrOverlay) {
          const sb =
            selectedStrokeIds.length > 0 ||
            Boolean(selectedImageId) ||
            selectedImageIds.length > 0 ||
            selectedLassoTextIds.length > 0 ||
            selectedReactionSimIds.length > 0
              ? getSelectionBounds()
              : null;
          const sbSig = sb
            ? `${sb.cx.toFixed(1)},${sb.cy.toFixed(1)},${sb.hw.toFixed(1)},${sb.hh.toFixed(1)},${(
                sb.angle || 0
              ).toFixed(3)}`
            : '';
          activeOverlaySig = `${isDirectNodeTool ? 1 : 0}|${isLassoTool ? 1 : 0}|${
            isShapeTool ? 1 : 0
          }|${activeNodeStrokeId || ''}|${selectedStrokeIds.join(',')}|${
            selectedImageId || ''
          }|${selectedImageIds.join(',')}|${selectedLassoTextIds.join(',')}|${selectedReactionSimIds.join(',')}|${
            isMoveOnlyLassoSelection ? 1 : 0
          }|${sbSig}|${isSimulating ? 1 : 0}|${isSpringSimulating ? 1 : 0}|${
            springSettleAnim ? springSettleAnim.simId : ''
          }|${springPhaseShiftAnim ? springPhaseShiftAnim.simId : ''}|${
            rulerState.visible ? 1 : 0
          }|${rulerState.showMm ? 1 : 0}|${
            showSimulationPanel && simActiveCategory === 'heat' ? 1 : 0
          }|${
            activeAngleEditor && activeAngleEditor.pageId === pageObj.id
              ? `${activeAngleEditor.armA.strokeId}:${activeAngleEditor.armA.armPointIdx}:${activeAngleEditor.armB.strokeId}:${activeAngleEditor.armB.armPointIdx}:${activeAngleEditor.draggingArm || ''}:${activeAngleEditor.snappedDeg ?? ''}`
              : ''
          }|${(pageObj.angleMarks || []).map((m) => m.id).join(',')}|${(
            selectedGravityGraphKeys || []
          ).join(',')}`;
        }
      }

      const activeVisualsDiffer =
        Boolean(pageObj.heatSims?.length) ||
        Boolean(pageObj.springSims?.length) ||
        Boolean(pageObj.forceSims?.some((fs) => fs.mode === 'pendulum')) ||
        (isSimulating && Boolean(pageObj.circuitSims?.length)) ||
        Boolean(cachedPage?.activeOverlaySig) ||
        Boolean(activeOverlaySig);

      // O(1) zero-allocation skip BEFORE building/sorting entries whenever page arrays & overlay signatures match!
      if (
        (!isCurrentActivePage || !forceActive) &&
        cachedPage &&
        (!activeVisualsDiffer || cachedPage.wasActive === isCurrentActivePage) &&
        cachedPage.canvas === canvas &&
        cachedPage.overCanvas === overCanvas &&
        cachedPage.canvasW === canvas.width &&
        cachedPage.canvasH === canvas.height &&
        cachedPage.strokes === pageObj.strokes &&
        cachedPage.images === pageObj.images &&
        cachedPage.texts === pageObj.texts &&
        cachedPage.tapes === pageObj.tapes &&
        cachedPage.layers === pageObj.layers &&
        cachedPage.template === pageObj.template &&
        cachedPage.paperColor === pageObj.paperColor &&
        cachedPage.backgroundDataUrl === pageObj.backgroundDataUrl &&
        cachedPage.pdfPageNumber === pageObj.pdfPageNumber &&
        cachedPage.circuitSims === pageObj.circuitSims &&
        cachedPage.springSims === pageObj.springSims &&
        cachedPage.forceSims === pageObj.forceSims &&
        cachedPage.heatSims === pageObj.heatSims &&
        cachedPage.gravityGraphs === pageObj.gravityGraphs &&
        cachedPage.gravityGraphOriginMode === pageObj.gravityGraphOriginMode &&
        cachedPage.activeOverlaySig === activeOverlaySig
      ) {
        cachedPage.pageRef = pageObj;
        cachedPage.wasActive = isCurrentActivePage;
        if (isCurrentActivePage && cachedPage.autoSwitches.length > 0) {
          autoSwitchHitsRef.current = cachedPage.autoSwitches;
          autoSwitchHitRef.current =
            cachedPage.autoSwitches.find((h: any) => h.simId === pageObj.activeCircuitSimId) ||
            cachedPage.autoSwitches[0] ||
            null;
        }
        return;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const visibleLayerMap = new Map(pageObj.layers.map((l) => [l.id, l]));
      // Top of pageObj.layers list (index 0) has the highest layerRank -> rendered ON TOP of layers below it!
      const layerRankMap = new Map(
        pageObj.layers.map((l, lIdx) => [l.id, pageObj.layers.length - lIdx])
      );

      const imgList = pageObj.images || [];
      const strokeList = pageObj.strokes || [];

      type RenderEntry =
        | { kind: 'image'; layerRank: number; z: number; img: ImageObject }
        | { kind: 'stroke'; layerRank: number; z: number; stroke: StrokeObject };
      const entries: RenderEntry[] = [];

      imgList.forEach((imgObj, idx) => {
        entries.push({
          kind: 'image',
          layerRank: layerRankMap.get(imgObj.layerId) ?? 1,
          z: imgObj.zOrder ?? idx + 1,
          img: imgObj,
        });
      });

      strokeList.forEach((s, idx) => {
        const isHighlighter = s.tool === 'highlighter';
        const defaultZ = isHighlighter
          ? -100000 + idx
          : imgList.length + idx + 1;
        entries.push({
          kind: 'stroke',
          layerRank: layerRankMap.get(s.layerId) ?? 1,
          z:
            s.zOrder !== undefined && s.zOrder < 0
              ? s.zOrder
              : isHighlighter
              ? -100000 + idx
              : s.zOrder ?? defaultZ,
          stroke: s,
        });
      });

      entries.sort((a, b) => {
        // Highlighters always render at the very bottom / back behind all handwriting, shapes, and images
        // so that they never obscure handwriting, stencils, or shapes!
        const aIsHl = Boolean(a.kind === 'stroke' && a.stroke.tool === 'highlighter');
        const bIsHl = Boolean(b.kind === 'stroke' && b.stroke.tool === 'highlighter');
        if (aIsHl !== bIsHl) {
          return aIsHl ? -1 : 1;
        }

        if (a.layerRank !== b.layerRank) return a.layerRank - b.layerRank;
        return a.z - b.z;
      });

      const pageTextsForZ = (pageObj.texts || []).filter((t) => {
        const l = visibleLayerMap.get(t.layerId);
        return !l || l.visible;
      });

      const overFrontFlags = new Uint8Array(entries.length);
      let overRoutingSig = '';
      if (overCanvas && pageTextsForZ.length > 0) {
        const routedIds: string[] = [];
        for (let eIdx = 0; eIdx < entries.length; eIdx++) {
          const entry = entries[eIdx];
          const entryBounds =
            entry.kind === 'stroke'
              ? getStrokeBounds(entry.stroke)
              : {
                  minX: entry.img.x,
                  minY: entry.img.y,
                  maxX: entry.img.x + entry.img.width,
                  maxY: entry.img.y + entry.img.height,
                };
          const isFrontOfText = pageTextsForZ.some((t) => {
            const tRank = layerRankMap.get(t.layerId) ?? 1;
            const tZ = t.zOrder ?? 0;
            const isAbove = entry.layerRank > tRank || (entry.layerRank === tRank && entry.z > tZ);
            if (!isAbove) return false;
            const tw = t.boxWidth || (Math.max(t.text.length, 1) * (t.fontSize || 20) * 0.6);
            const th = t.boxHeight || ((t.fontSize || 20) * 1.5);
            return (
              entryBounds.minX <= t.x + tw &&
              entryBounds.maxX >= t.x &&
              entryBounds.minY <= t.y + th &&
              entryBounds.maxY >= t.y
            );
          });
          if (isFrontOfText) {
            overFrontFlags[eIdx] = 1;
            routedIds.push(entry.kind === 'stroke' ? entry.stroke.id : entry.img.id);
          }
        }
        overRoutingSig = routedIds.join(',');
      }

      // Secondary cache hit when only DOM text content changed without altering overTextCanvas z-routing!
      if (
        (!isCurrentActivePage || !forceActive) &&
        cachedPage &&
        (!activeVisualsDiffer || cachedPage.wasActive === isCurrentActivePage) &&
        cachedPage.canvas === canvas &&
        cachedPage.overCanvas === overCanvas &&
        cachedPage.canvasW === canvas.width &&
        cachedPage.canvasH === canvas.height &&
        cachedPage.strokes === pageObj.strokes &&
        cachedPage.images === pageObj.images &&
        cachedPage.tapes === pageObj.tapes &&
        cachedPage.layers === pageObj.layers &&
        cachedPage.template === pageObj.template &&
        cachedPage.paperColor === pageObj.paperColor &&
        cachedPage.backgroundDataUrl === pageObj.backgroundDataUrl &&
        cachedPage.pdfPageNumber === pageObj.pdfPageNumber &&
        cachedPage.circuitSims === pageObj.circuitSims &&
        cachedPage.springSims === pageObj.springSims &&
        cachedPage.forceSims === pageObj.forceSims &&
        cachedPage.heatSims === pageObj.heatSims &&
        cachedPage.overRoutingSig === overRoutingSig &&
        cachedPage.activeOverlaySig === activeOverlaySig
      ) {
        cachedPage.pageRef = pageObj;
        cachedPage.texts = pageObj.texts;
        cachedPage.wasActive = isCurrentActivePage;
        if (isCurrentActivePage && cachedPage.autoSwitches.length > 0) {
          autoSwitchHitsRef.current = cachedPage.autoSwitches;
          autoSwitchHitRef.current =
            cachedPage.autoSwitches.find((h: any) => h.simId === pageObj.activeCircuitSimId) ||
            cachedPage.autoSwitches[0] ||
            null;
        }
        return;
      }

      const needsOverCtx =
        Boolean(overCanvas) &&
        (overRoutingSig.length > 0 || Boolean(overCanvasDirtyMapRef.current.get(pageObj.id)));
      const overCtx = needsOverCtx && overCanvas ? overCanvas.getContext('2d') : null;

      const cacheEntry = {
        pageRef: pageObj,
        wasActive: isCurrentActivePage,
        canvas,
        overCanvas,
        canvasW: canvas.width,
        canvasH: canvas.height,
        strokes: pageObj.strokes,
        images: pageObj.images,
        texts: pageObj.texts,
        tapes: pageObj.tapes,
        layers: pageObj.layers,
        template: pageObj.template,
        paperColor: pageObj.paperColor,
        backgroundDataUrl: pageObj.backgroundDataUrl,
        pdfPageNumber: pageObj.pdfPageNumber,
        circuitSims: pageObj.circuitSims,
        springSims: pageObj.springSims,
        forceSims: pageObj.forceSims,
        heatSims: pageObj.heatSims,
        gravityGraphs: pageObj.gravityGraphs,
        gravityGraphOriginMode: pageObj.gravityGraphOriginMode,
        overRoutingSig,
        activeOverlaySig,
        autoSwitches: [] as Array<{
          simId: string;
          x: number;
          yCenter: number;
          yTop: number;
          yBottom: number;
          closed: boolean;
        }>,
      };
      staticPageRenderCacheRef.current.set(pageObj.id, cacheEntry);

      const pWidth = getPageLogicalWidth(pageObj);
      const pHeight = getPageLogicalHeight(pageObj);
      ctx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.clearRect(0, 0, pWidth, pHeight);

      if (overCtx) {
        overCtx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);
        overCtx.imageSmoothingEnabled = true;
        overCtx.imageSmoothingQuality = 'high';
        overCtx.clearRect(0, 0, pWidth, pHeight);
        overCanvasDirtyMapRef.current.set(pageObj.id, overRoutingSig.length > 0);
      }

      // 0. Full-Page PDF or JPG/PNG Document Background:
      // Leave staticCanvas transparent over the hardware-accelerated <img> layer so we never duplicate 2x bitmaps in VRAM!
      if (pageObj.backgroundDataUrl || pageObj.pdfPageNumber) {
        // Transparent canvas; underlying <img> renders the PDF/image page
      } else {
        drawPaperBackground(ctx, pWidth, pHeight, pageObj.template, pageObj.paperColor);
      }

      // 0.5. Heat Simulation Apparatus Base (rendered directly on paper, under handwriting & pencil so user can color apparatus with pencil/highlighter)
      if (pageObj.heatSims && pageObj.heatSims.length > 0) {
        const isDark = isDarkPaperColor(getEffectivePaperColor(pageObj));
        for (const hSim of pageObj.heatSims) {
          const liveSim = (isCurrentActivePage && (heatSim as any).getLiveSim)
            ? (heatSim as any).getLiveSim()
            : hSim;
          // On the active page, Layer 1.5 (simCanvas) renders the entire Heat Simulation ('all' layer),
          // so never double-render the apparatus on staticCanvas (which would double the alpha of blurred elements)!
          if (isCurrentActivePage) {
            continue;
          }
          renderHeatSimulation(ctx, liveSim || hSim, { isDark, layer: 'apparatus' });
        }
      }

      // 1-3. Unified Layer-Order + Z-Order Rendering for BOTH Images and Strokes/Shapes!
      // Moving a Layer UP in the Layers panel brings all its contents in front of lower Layers,
      // while within the same Layer items sort by their individual zOrder (-1 / +1 / Πίσω / Μπροστά).
      const pageValidSims = getValidCircuitSims(pageObj);
      const allSimBaseSet = new Set<string>();
      for (const sim of pageValidSims) {
        const simSet = getSimExpandedStrokeSet(pageObj, sim);
        for (const id of simSet) allSimBaseSet.add(id);
      }
      const isStrokeInAnySim = (s: StrokeObject) => allSimBaseSet.has(s.id);

      const faintVoltmeterStrokeIds = new Set<string>();
      if (pageValidSims.length > 0) {
        const simStrokesAll = strokeList.filter((s) => isStrokeInAnySim(s));
        for (const s of simStrokesAll) {
          if (
            s.shapeType === 'voltmeter' ||
            s.shapeType === 'voltmeter-needle' ||
            s.shapeType === 'voltmeter-label' ||
            Boolean(s.groupId && s.groupId.startsWith('voltmeter-')) ||
            s.id.includes('par-vm-')
          ) {
            faintVoltmeterStrokeIds.add(s.id);
          }
        }
        const simCompsAll = getCircuitComponentsWithTerminals(simStrokesAll);
        const vmCompsAll = simCompsAll.filter((c) => c.kind === 'voltmeter');
        if (vmCompsAll.length > 0) {
          const compStrokeIdsAll = new Set(simCompsAll.flatMap((c) => c.strokeIds));
          for (const vm of vmCompsAll) {
            for (const sid of vm.strokeIds) faintVoltmeterStrokeIds.add(sid);
          }
          const wireStrokesAll = simStrokesAll.filter(
            (s) =>
              !compStrokeIdsAll.has(s.id) &&
              s.points.length >= 2 &&
              (!s.shapeType || s.shapeType === 'line')
          );
          const outerHorizEndpoints: { x: number; y: number }[] = [];
          for (const vm of vmCompsAll) {
            const terms = [vm.leftTerm, vm.rightTerm];
            if (vm.topTerm) terms.push(vm.topTerm);
            if (vm.bottomTerm) terms.push(vm.bottomTerm);
            for (const w of wireStrokesAll) {
              const p0 = w.points[0];
              const p1 = w.points[w.points.length - 1];
              const d0 = Math.min(...terms.map((t) => Math.hypot(p0.x - t.x, p0.y - t.y)));
              const d1 = Math.min(...terms.map((t) => Math.hypot(p1.x - t.x, p1.y - t.y)));
              if (d0 <= 22 || d1 <= 22) {
                faintVoltmeterStrokeIds.add(w.id);
                outerHorizEndpoints.push(d0 <= d1 ? p1 : p0);
              }
            }
          }
          for (const ep of outerHorizEndpoints) {
            for (const w of wireStrokesAll) {
              if (faintVoltmeterStrokeIds.has(w.id)) continue;
              const p0 = w.points[0];
              const p1 = w.points[w.points.length - 1];
              const isVertWire = Math.abs(p1.y - p0.y) > Math.abs(p1.x - p0.x) * 1.5;
              if (!isVertWire) continue;
              if (
                Math.hypot(p0.x - ep.x, p0.y - ep.y) <= 22 ||
                Math.hypot(p1.x - ep.x, p1.y - ep.y) <= 22
              ) {
                faintVoltmeterStrokeIds.add(w.id);
              }
            }
          }
        }
      }

      const pageValidSpringSims = (pageObj.springSims || []).filter(
        (sm) =>
          strokeList.some((s) => s.id === sm.eqSpringStrokeId) &&
          strokeList.some((s) => s.id === sm.massStrokeId)
      );
      const hiddenNaturalSpringIds = new Set(
        pageValidSpringSims
          .filter((sm) => sm.naturalSpringStrokeId && !sm.showNaturalSpring)
          .map((sm) => sm.naturalSpringStrokeId!)
      );
      const hiddenHookeAnnotationIds = isHookeMultiSpringPage(pageObj)
        ? computeHiddenHookeAnnotationIds(pageObj)
        : null;
      const pageForceSims = getValidForceSims(pageObj);
      const activePageForceSim =
        pageForceSims.find((fs) => fs.id === pageObj.activeForceSimId) || pageForceSims[0] || null;
      if (isCurrentActivePage && activePageForceSim && activePageForceSim.mode === 'pendulum') {
        if (activePageForceSim.primaryStrokeId) {
          hiddenNaturalSpringIds.add(activePageForceSim.primaryStrokeId);
        }
        if (activePageForceSim.secondaryStrokeId) {
          hiddenNaturalSpringIds.add(activePageForceSim.secondaryStrokeId);
        }
      }
      const activePageSpringSim =
        pageValidSpringSims.find((sm) => sm.id === pageObj.activeSpringSimId) ||
        pageValidSpringSims[0] ||
        null;
      const activeSpringChainSet = new Set<string>();
      if (activePageSpringSim) {
        const q = [activePageSpringSim.massStrokeId];
        while (q.length > 0) {
          const cid = q.shift()!;
          if (activeSpringChainSet.has(cid)) continue;
          activeSpringChainSet.add(cid);
          for (const st of strokeList) {
            if (st.attachedToWeightId === cid && !activeSpringChainSet.has(st.id)) {
              q.push(st.id);
            }
          }
        }
      }

      const pageAutoSwitches: Array<{
        simId: string;
        x: number;
        yCenter: number;
        yTop: number;
        yBottom: number;
        closed: boolean;
      }> = [];
      if (pageValidSims.length > 0) {
        for (const sim of pageValidSims) {
          const simSet = getSimExpandedStrokeSet(pageObj, sim);
          const sStrokes = strokeList.filter((st) => simSet.has(st.id));
          const sData = analyzeCircuitForSimulation(sStrokes, Boolean(sim.switchClosed));
          if (sData.autoSwitch) {
            pageAutoSwitches.push({
              simId: sim.id,
              x: sData.autoSwitch.x,
              yCenter: sData.autoSwitch.yCenter,
              yTop: sData.autoSwitch.yTop,
              yBottom: sData.autoSwitch.yBottom,
              closed: sData.autoSwitch.closed,
            });
          }
        }
        cacheEntry.autoSwitches = pageAutoSwitches;
        if (isCurrentActivePage) {
          autoSwitchHitsRef.current = pageAutoSwitches;
          autoSwitchHitRef.current =
            pageAutoSwitches.find((h) => h.simId === pageObj.activeCircuitSimId) ||
            pageAutoSwitches[0] ||
            null;
        }
      }

      for (let eIdx = 0; eIdx < entries.length; eIdx++) {
        const entry = entries[eIdx];
        const targetCtx = overCtx && overFrontFlags[eIdx] === 1 ? overCtx : ctx;

        if (entry.kind === 'image') {
          const imgObj = entry.img;
          const layer = visibleLayerMap.get(imgObj.layerId);
          if (layer && !layer.visible) continue;

          let imgEl = imageElementsCacheRef.current.get(imgObj.dataUrl);
          if (!imgEl) {
            imgEl = new Image();
            if (imgObj.dataUrl.startsWith('http')) {
              imgEl.crossOrigin = 'anonymous';
            }
            imgEl.onload = () => {
              staticPageRenderCacheRef.current.clear();
              renderStaticSceneRef.current(true);
            };
            imgEl.src = imgObj.dataUrl.startsWith('/mind_maps/')
              ? imgObj.dataUrl.replace(/\.png(\?.*)?$/i, '.webp$1')
              : imgObj.dataUrl;
            imageElementsCacheRef.current.set(imgObj.dataUrl, imgEl);
          }

          if (!imgEl.complete) {
            staticPageRenderCacheRef.current.delete(pageObj.id);
            if (!imgEl.onload) {
              imgEl.onload = () => {
                staticPageRenderCacheRef.current.clear();
                renderStaticSceneRef.current(true);
              };
            }
          }

          if (imgEl.complete && imgEl.naturalWidth > 0 && imgEl.naturalHeight > 0) {
            const natW = imgEl.naturalWidth;
            const natH = imgEl.naturalHeight;
            let drawW = imgObj.width;
            let drawH = imgObj.height;

            // Auto-repair any existing image that lacked naturalWidth/naturalHeight (e.g. old hardcoded 340x240)
            if (!imgObj.naturalWidth || !imgObj.naturalHeight) {
              const longest = Math.max(imgObj.width, imgObj.height, 280);
              const scale = longest / Math.max(1, natW, natH);
              drawW = Math.max(24, Math.round(natW * scale));
              drawH = Math.max(24, Math.round(natH * scale));
              const targetPageId = pageObj.id;
              const targetImgId = imgObj.id;
              window.setTimeout(() => {
                setNotebooks((prev) =>
                  prev.map((nb) =>
                    nb.id !== activeNotebook.id
                      ? nb
                      : {
                          ...nb,
                          pages: nb.pages.map((p) =>
                            p.id !== targetPageId
                              ? p
                              : {
                                  ...p,
                                  images: (p.images || []).map((im) =>
                                    im.id === targetImgId && (!im.naturalWidth || !im.naturalHeight)
                                      ? {
                                          ...im,
                                          width: drawW,
                                          height: drawH,
                                          naturalWidth: natW,
                                          naturalHeight: natH,
                                        }
                                      : im
                                  ),
                                }
                          ),
                        }
                  )
                );
              }, 0);
            }

            targetCtx.save();
            targetCtx.globalAlpha = layer?.opacity ?? 1;
            const gOff = isCurrentActivePage ? gravityOffsetsRef?.current?.get(imgObj.id) : undefined;
            if (gOff) {
              const px = gOff.pivotX ?? (imgObj.x + drawW / 2);
              const py = gOff.pivotY ?? (imgObj.y + drawH / 2);
              targetCtx.translate(px + gOff.dx, py + gOff.dy);
              if (gOff.dAngle) {
                targetCtx.rotate(gOff.dAngle);
              }
              targetCtx.translate(-px, -py);
            }
            if (imgObj.rotation) {
              const icx = imgObj.x + drawW / 2;
              const icy = imgObj.y + drawH / 2;
              targetCtx.translate(icx, icy);
              targetCtx.rotate((imgObj.rotation * Math.PI) / 180);
              targetCtx.translate(-icx, -icy);
            }
            if (imgObj.clipPolygon && imgObj.clipPolygon.length >= 3) {
              targetCtx.beginPath();
              targetCtx.moveTo(imgObj.x + imgObj.clipPolygon[0].x, imgObj.y + imgObj.clipPolygon[0].y);
              for (let i = 1; i < imgObj.clipPolygon.length; i++) {
                targetCtx.lineTo(imgObj.x + imgObj.clipPolygon[i].x, imgObj.y + imgObj.clipPolygon[i].y);
              }
              targetCtx.closePath();
              targetCtx.clip();
            }
            targetCtx.drawImage(imgEl, imgObj.x, imgObj.y, drawW, drawH);
            targetCtx.restore();
          }
        } else {
          const s = entry.stroke;
          const layer = visibleLayerMap.get(s.layerId);
          if (layer && !layer.visible) continue;
          // Never render legacy M-shaped bulb filament strokes ('-bulb-fil' or 5-point bulb filament)
          if (s.id.includes('-bulb-fil') || (s.shapeType === 'bulb' && s.points.length === 5)) {
            continue;
          }
          // Hide natural length (l0) spring when user unchecks "Εμφάνιση Φυσικού Μήκους (l₀)"
          if (hiddenNaturalSpringIds.has(s.id)) {
            continue;
          }
          // While spring oscillation (or live mass pulling / initial l0->Θ.Ι. settling / initial position shift to +A or -A) is active, hide the static equilibrium spring & mass block so only the 60fps animated/displaced version renders!
          const curSettleAnim = springSettleAnim || springSettleAnimRef.current;
          if (
            isCurrentActivePage &&
            curSettleAnim?.springStrokeId &&
            (s.id === curSettleAnim.springStrokeId ||
              s.attachedToSpringId === curSettleAnim.springStrokeId)
          ) {
            continue;
          }
          if (
            isCurrentActivePage &&
            activePageSpringSim &&
            (isSpringSimulating ||
              draggingSpringMassRef.current?.simId === activePageSpringSim.id ||
              curSettleAnim?.simId === activePageSpringSim.id ||
              springPhaseShiftAnim?.simId === activePageSpringSim.id ||
              (activePageSpringSim.initialPhaseMode !== 'eq' &&
                activePageSpringSim.initialPhaseMode !== 'eqDown')) &&
            (s.id === activePageSpringSim.eqSpringStrokeId ||
              s.attachedToSpringId === activePageSpringSim.eqSpringStrokeId ||
              activeSpringChainSet.has(s.id))
          ) {
            continue;
          }
          // In Live PDF Hooke's Law mode, hide l₁/l₂/l₃ & elongation lines for any spring whose weights were unhooked
          if (hiddenHookeAnnotationIds?.has(s.id)) {
            continue;
          }
          // While simulation is running, hide static Fan & Meter Needle strokes for all running circuit simulations on the page!
          if (
            isCurrentActivePage &&
            isSimulating &&
            isStrokeInAnySim(s) &&
            (s.shapeType === 'fan' ||
              s.shapeType === 'fan-blade' ||
              s.shapeType === 'fan-hub' ||
              s.shapeType === 'ammeter-needle' ||
              s.shapeType === 'voltmeter-needle')
          ) {
            continue;
          }

          // If this stroke is a vertical wire passing straight through an automatic knife switch gap,
          // clip it so the region between sw.yTop and sw.yBottom is completely clear paper (no black line behind the switch)!
          if (pageAutoSwitches.length > 0 && s.points.length >= 2 && isStrokeInAnySim(s)) {
            const sb = getStrokeBounds(s);
            const swHit = pageAutoSwitches.find((sw) => {
              const p0 = s.points[0];
              const p1 = s.points[s.points.length - 1];
              const isVert = Math.abs(p1.y - p0.y) >= 12;
              if (!isVert) return false;
              if (sw.x < sb.minX - 28 || sw.x > sb.maxX + 28) return false;
              const yMin = Math.min(p0.y, p1.y);
              const yMax = Math.max(p0.y, p1.y);
              return (
                (yMin <= sw.yTop + 6 && yMax >= sw.yBottom - 6) ||
                (yMin >= sw.yTop - 6 && yMax <= sw.yBottom + 6)
              );
            });
            if (swHit) {
              const p0 = s.points[0];
              const p1 = s.points[s.points.length - 1];
              const yMin = Math.min(p0.y, p1.y);
              const yMax = Math.max(p0.y, p1.y);
              if (!(yMin >= swHit.yTop - 6 && yMax <= swHit.yBottom + 6)) {
                targetCtx.save();
                targetCtx.beginPath();
                targetCtx.rect(0, 0, pWidth, swHit.yTop);
                targetCtx.rect(0, swHit.yBottom, pWidth, pHeight - swHit.yBottom);
                targetCtx.clip();
                drawStrokeOnContext(
                  targetCtx,
                  faintVoltmeterStrokeIds.has(s.id)
                    ? { ...s, opacity: Math.min(s.opacity ?? 1, 0.38) }
                    : s,
                  false
                );
                targetCtx.restore();
              }
              continue;
            }
          }
          // While a pendulum force simulation is active on the current page, hide the static rod & bob strokes so only the interactive pendulum renders on the overlay!
          if (isCurrentActivePage) {
            const validForceSims = getValidForceSims(pageObj);
            const actForceSim =
              validForceSims.find((fs) => fs.id === pageObj.activeForceSimId) ||
              validForceSims[0];
            if (
              actForceSim &&
              actForceSim.mode === 'pendulum' &&
              (s.id === actForceSim.primaryStrokeId || s.id === actForceSim.secondaryStrokeId)
            ) {
              continue;
            }
          }
          drawStrokeOnContext(
            targetCtx,
            faintVoltmeterStrokeIds.has(s.id)
              ? { ...s, opacity: Math.min(s.opacity ?? 1, 0.38) }
              : s,
            false
          );
        }
      }

      // 3b. When simulation is paused (`!isSimulating` or on inactive pages), render any automatic knife switches
      // directly on `staticCanvas` so the switch NEVER disappears when pressing Pause!
      if (pageAutoSwitches.length > 0 && !(isCurrentActivePage && isSimulating)) {
        const paperBg = getEffectivePaperColor(pageObj);
        for (const swHit of pageAutoSwitches) {
          ctx.save();
          ctx.strokeStyle = paperBg;
          ctx.lineWidth = 16;
          ctx.lineCap = 'butt';
          ctx.beginPath();
          ctx.moveTo(swHit.x, swHit.yTop + 2);
          ctx.lineTo(swHit.x, swHit.yBottom - 2);
          ctx.stroke();

          for (const ty of [swHit.yTop, swHit.yBottom]) {
            ctx.beginPath();
            ctx.arc(swHit.x, ty, 4.2, 0, Math.PI * 2);
            ctx.fillStyle = '#334155';
            ctx.fill();
            ctx.strokeStyle = '#94a3b8';
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
          if (!swHit.closed) {
            const bladeTipX = swHit.x + 25;
            const bladeTipY = swHit.yTop + 4;
            ctx.strokeStyle = '#334155';
            ctx.lineWidth = 3.6;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(swHit.x, swHit.yBottom);
            ctx.lineTo(bladeTipX, bladeTipY);
            ctx.stroke();

            const knobX = swHit.x + (bladeTipX - swHit.x) * 0.78;
            const knobY = swHit.yBottom + (bladeTipY - swHit.yBottom) * 0.78;
            ctx.beginPath();
            ctx.arc(knobX, knobY, 6.4, 0, Math.PI * 2);
            ctx.fillStyle = '#ef4444';
            ctx.fill();
            ctx.strokeStyle = '#fecaca';
            ctx.lineWidth = 1.6;
            ctx.stroke();
          } else {
            ctx.strokeStyle = '#334155';
            ctx.lineWidth = 3.8;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(swHit.x, swHit.yBottom);
            ctx.lineTo(swHit.x, swHit.yTop);
            ctx.stroke();

            const knobX = swHit.x + 14.5;
            const knobY = swHit.yCenter;
            ctx.beginPath();
            ctx.arc(knobX, knobY, 6.4, 0, Math.PI * 2);
            ctx.fillStyle = '#22c55e';
            ctx.fill();
            ctx.strokeStyle = '#bbf7d0';
            ctx.lineWidth = 1.6;
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      // 4. Goodnotes Select / Lasso Transform Bounding Box (Oriented Bounding Box that rotates with the shape + Semicircular Rotation Arrow!)
      if (isCurrentActivePage) {
        const selBounds = getSelectionBounds();
        const activeNodeTarget = activeNodeStrokeId
          ? pageObj.strokes.find((s) => s.id === activeNodeStrokeId)
          : undefined;
        const isSelectedForceSimVector =
          selectedImageIds.length === 0 &&
          !selectedImageId &&
          selectedStrokeIds.length === 1 &&
          (pageObj.forceSims || []).some((fs) =>
            (fs.mode === 'analysis' || fs.mode === 'synthesis') &&
            selectedStrokeIds.some(
              (sid) => fs.primaryStrokeId === sid || fs.secondaryStrokeId === sid
            )
          );
        if (
          selBounds &&
          !ctx.isLivePdfMode &&
          !isSelectedForceSimVector &&
          (!isDirectNodeTool || isShapeWithoutNodes(activeNodeTarget))
        ) {
          const pad = 8;
          const hw = selBounds.hw + pad;
          const hh = selBounds.hh + pad;
          const bcx = selBounds.cx;
          const bcy = selBounds.cy;
          const angle = selBounds.angle || 0;

          const effectiveImgIds =
            selectedImageIds.length > 0 ? selectedImageIds : selectedImageId ? [selectedImageId] : [];
          const selStrokesList = pageObj.strokes.filter((st) => selectedStrokeIds.includes(st.id));
          const selImagesList = (pageObj.images || []).filter((im) => effectiveImgIds.includes(im.id));
          const selAllGrpIds = new Set<string>();
          for (const st of selStrokesList) {
            if (st.groupId) selAllGrpIds.add(st.groupId);
          }
          for (const im of selImagesList) {
            if (im.groupId) selAllGrpIds.add(im.groupId);
          }
          const selTextsList = (pageObj.texts || []).filter(
            (t) =>
              selectedLassoTextIds.includes(t.id) ||
              (t.groupId && !t.groupId.startsWith('math-graph-grp-') && selAllGrpIds.has(t.groupId))
          );
          const totalSelObjects = selStrokesList.length + selImagesList.length + selTextsList.length;

          const isSelectedAttachedWeight =
            selImagesList.length === 0 &&
            selStrokesList.length > 0 &&
            selStrokesList.every(
              (st) =>
                st.shapeType === 'spring-pointer' ||
                Boolean(st.attachedToWeightId)
            );

          ctx.save();
          ctx.translate(bcx, bcy);
          ctx.rotate(angle);

          // Oriented Dashed Selection Frame (follows shape rotation!) — crisp slate-500 with longer [7, 4.5] dashes
          ctx.strokeStyle = 'rgba(100, 116, 139, 0.92)';
          ctx.lineWidth = 1.45;
          ctx.setLineDash([7, 4.5]);
          ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);
          ctx.setLineDash([]);

          if (!isMoveOnlyLassoSelection && !isSelectedAttachedWeight) {
          if (selTextsList.length === 0) {
          // Top-Right Curved Rotation Arc with Arrowhead hugging the NE corner (hw, -hh)
          const degNorm = (Math.round((angle * 180) / Math.PI) % 360 + 360) % 360;
          const isCardinalSnap = degNorm === 0 || degNorm === 90 || degNorm === 180 || degNorm === 270;
          const isActivelyRotating = selectionTransformRef.current?.mode === 'rotate';
          const isRotateHovered = selectionRotateHoverState.hovered;
          const isRotateGreen = (isActivelyRotating && isCardinalSnap) || isRotateHovered;
          const badgeStrokeColor = isRotateGreen ? '#10b981' : '#64748b';

          const rotArcR = 15.5;
          const rotStartAng = -0.68 * Math.PI;
          const rotEndAng = 0.18 * Math.PI;
          const rotTipX = hw + rotArcR * Math.cos(rotEndAng);
          const rotTipY = -hh + rotArcR * Math.sin(rotEndAng);
          const rotTangentAng = rotEndAng + Math.PI / 2;
          const rotHeadLen = 6.2;

          ctx.save();
          ctx.setLineDash([]);
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          // Crisp subtle white halo behind the arc so it stays clear over grid/strokes
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
          ctx.lineWidth = 4.4;
          ctx.beginPath();
          ctx.arc(hw, -hh, rotArcR, rotStartAng, rotEndAng, false);
          ctx.stroke();

          // Curved rotation arc
          ctx.strokeStyle = badgeStrokeColor;
          ctx.lineWidth = isRotateGreen ? 2.4 : 2.0;
          ctx.beginPath();
          ctx.arc(hw, -hh, rotArcR, rotStartAng, rotEndAng, false);
          ctx.stroke();

          // Crisp arrowhead at the tip of the arc
          ctx.fillStyle = badgeStrokeColor;
          ctx.beginPath();
          ctx.moveTo(
            rotTipX + 1.8 * Math.cos(rotTangentAng),
            rotTipY + 1.8 * Math.sin(rotTangentAng)
          );
          ctx.lineTo(
            rotTipX - rotHeadLen * Math.cos(rotTangentAng - 0.62),
            rotTipY - rotHeadLen * Math.sin(rotTangentAng - 0.62)
          );
          ctx.lineTo(
            rotTipX - rotHeadLen * Math.cos(rotTangentAng + 0.62),
            rotTipY - rotHeadLen * Math.sin(rotTangentAng + 0.62)
          );
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          // Live Degree Readout Pill while rotating (or when rotated away from 0°)
          if (isActivelyRotating || degNorm !== 0) {
            ctx.save();
            ctx.translate(hw + 38, -hh - 16);
            ctx.rotate(-angle); // Keep text upright!
            ctx.fillStyle = isCardinalSnap ? '#059669' : '#1b2a4a';
            ctx.beginPath();
            ctx.roundRect(-20, -10, 40, 20, 10);
            ctx.fill();
            ctx.font = 'bold 11px sans-serif';
            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`${degNorm}°`, 0, 0.5);
            ctx.restore();
          }
          }

          // Helper to draw small orange double-headed resize arrows (↕ / ↔) next to Orange Stretch Dots
          const _drawOrangeResizeArrow = (ax: number, ay: number, isVertical: boolean) => {
            ctx.save();
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            const halfLen = 5.5;
            const head = 2.8;
            const drawPath = () => {
              ctx.beginPath();
              if (isVertical) {
                ctx.moveTo(ax, ay - halfLen);
                ctx.lineTo(ax, ay + halfLen);
                ctx.moveTo(ax - head, ay - halfLen + head);
                ctx.lineTo(ax, ay - halfLen);
                ctx.lineTo(ax + head, ay - halfLen + head);
                ctx.moveTo(ax - head, ay + halfLen - head);
                ctx.lineTo(ax, ay + halfLen);
                ctx.lineTo(ax + head, ay + halfLen - head);
              } else {
                ctx.moveTo(ax - halfLen, ay);
                ctx.lineTo(ax + halfLen, ay);
                ctx.moveTo(ax - halfLen + head, ay - head);
                ctx.lineTo(ax - halfLen, ay);
                ctx.lineTo(ax - halfLen + head, ay + head);
                ctx.moveTo(ax + halfLen - head, ay - head);
                ctx.lineTo(ax + halfLen, ay);
                ctx.lineTo(ax + halfLen - head, ay + head);
              }
            };
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 3.8;
            drawPath();
            ctx.stroke();
            ctx.strokeStyle = '#f97316';
            ctx.lineWidth = 1.9;
            drawPath();
            ctx.stroke();
            ctx.restore();
          };
          void _drawOrangeResizeArrow;

          // Helper to draw the classic green Crop symbol (two interlocking L-brackets) outside the frame next to Green Crop Bars
          const drawGreenCropIcon = (ix: number, iy: number, isActive: boolean) => {
            ctx.save();
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            const drawCropPath = () => {
              ctx.beginPath();
              // Bottom-left L bracket
              ctx.moveTo(ix - 3.0, iy - 5.8);
              ctx.lineTo(ix - 3.0, iy + 3.0);
              ctx.lineTo(ix + 5.8, iy + 3.0);
              // Top-right L bracket
              ctx.moveTo(ix - 5.8, iy - 3.0);
              ctx.lineTo(ix + 3.0, iy - 3.0);
              ctx.lineTo(ix + 3.0, iy + 5.8);
            };
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 3.8;
            drawCropPath();
            ctx.stroke();
            ctx.strokeStyle = isActive ? '#f59e0b' : '#0d9488';
            ctx.lineWidth = 1.9;
            drawCropPath();
            ctx.stroke();
            ctx.restore();
          };

          if (selectedImageId && selImagesList.length === 1 && selStrokesList.length === 0) {
            // Live Side-Crop Overlay when dragging any of the 4 Side Crop Bars inward!
            const activeTf = selectionTransformRef.current;
            const isCroppingSide = activeTf?.mode === 'crop-side' && (activeTf.cropInsetPx || 0) > 0;
            const activeEdge = isCroppingSide ? activeTf?.cropEdge : undefined;
            const cropInset = isCroppingSide ? activeTf?.cropInsetPx || 0 : 0;
            const imgHalfW = selBounds.hw;
            const imgHalfH = selBounds.hh;

            if (isCroppingSide && cropInset > 0) {
              ctx.save();
              ctx.fillStyle = 'rgba(15, 23, 42, 0.56)';
              ctx.strokeStyle = '#f59e0b';
              ctx.lineWidth = 2.2;
              ctx.setLineDash([5, 4]);
              if (activeEdge === 'left') {
                ctx.fillRect(-imgHalfW, -imgHalfH, cropInset, imgHalfH * 2);
                ctx.beginPath();
                ctx.moveTo(-imgHalfW + cropInset, -imgHalfH);
                ctx.lineTo(-imgHalfW + cropInset, imgHalfH);
                ctx.stroke();
              } else if (activeEdge === 'right') {
                ctx.fillRect(imgHalfW - cropInset, -imgHalfH, cropInset, imgHalfH * 2);
                ctx.beginPath();
                ctx.moveTo(imgHalfW - cropInset, -imgHalfH);
                ctx.lineTo(imgHalfW - cropInset, imgHalfH);
                ctx.stroke();
              } else if (activeEdge === 'top') {
                ctx.fillRect(-imgHalfW, -imgHalfH, imgHalfW * 2, cropInset);
                ctx.beginPath();
                ctx.moveTo(-imgHalfW, -imgHalfH + cropInset);
                ctx.lineTo(imgHalfW, -imgHalfH + cropInset);
                ctx.stroke();
              } else if (activeEdge === 'bottom') {
                ctx.fillRect(-imgHalfW, imgHalfH - cropInset, imgHalfW * 2, cropInset);
                ctx.beginPath();
                ctx.moveTo(-imgHalfW, imgHalfH - cropInset);
                ctx.lineTo(imgHalfW, imgHalfH - cropInset);
                ctx.stroke();
              }

              // Floating live crop badge showing remaining width x height
              const remW = Math.round(
                imgHalfW * 2 - (activeEdge === 'left' || activeEdge === 'right' ? cropInset : 0)
              );
              const remH = Math.round(
                imgHalfH * 2 - (activeEdge === 'top' || activeEdge === 'bottom' ? cropInset : 0)
              );
              ctx.setLineDash([]);
              ctx.fillStyle = '#d97706';
              ctx.beginPath();
              ctx.roundRect(-56, -13, 112, 26, 13);
              ctx.fill();
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 1.8;
              ctx.stroke();
              ctx.fillStyle = '#ffffff';
              ctx.font = 'bold 11.5px sans-serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(`✂️ ${remW}×${remH}px`, 0, 0.5);
              ctx.restore();
            }

            // Side handle offset so BOTH Orange Stretch Dots (●) and Green Crop Bars (▬/▮) sit side-by-side on every edge!
            const sideOffX = Math.min(22, Math.max(12, hw * 0.34));
            const sideOffY = Math.min(22, Math.max(12, hh * 0.34));

            // 1. 4 Orange Stretch Dots (● #f97316) without external arrows
            const isImgCenteredOnPageX =
              Math.abs(bcx - getPageLogicalWidth(pageObj) / 2) <= 2.0;
            const imgStretchDots = [
              { x: -sideOffX, y: -hh, ax: -sideOffX, ay: -hh - 14, isVert: true, showIcon: false, isTopMid: true }, // Top stretch
              { x: hw, y: -sideOffY, ax: hw + 14, ay: -sideOffY, isVert: false, showIcon: false, isTopMid: false },   // Right stretch
              { x: -sideOffX, y: hh, ax: -sideOffX, ay: hh + 14, isVert: true, showIcon: false, isTopMid: false },   // Bottom stretch
              { x: -hw, y: -sideOffY, ax: -hw - 14, ay: -sideOffY, isVert: false, showIcon: false, isTopMid: false }, // Left stretch
            ];
            for (const m of imgStretchDots) {
              ctx.fillStyle = m.isTopMid && isImgCenteredOnPageX ? '#ef4444' : '#f97316';
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 2.2;
              ctx.beginPath();
              ctx.arc(m.x, m.y, m.isTopMid && isImgCenteredOnPageX ? 7.8 : 6.8, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            }

            // 2. 4 Green Side Crop Bars (Top ▬, Right ▮, Bottom ▬, Left ▮) + Green Crop Symbol ONLY on the Right side outside the frame!
            const sideCropBars: {
              edge: 'top' | 'right' | 'bottom' | 'left';
              cx: number;
              cy: number;
              ix: number;
              iy: number;
              bw: number;
              bh: number;
            }[] = [
              {
                edge: 'top',
                cx: sideOffX,
                cy: activeEdge === 'top' ? -imgHalfH + cropInset : -hh,
                ix: sideOffX,
                iy: (activeEdge === 'top' ? -imgHalfH + cropInset : -hh) - 15,
                bw: 24,
                bh: 9,
              },
              {
                edge: 'right',
                cx: activeEdge === 'right' ? imgHalfW - cropInset : hw,
                cy: sideOffY,
                ix: (activeEdge === 'right' ? imgHalfW - cropInset : hw) + 15,
                iy: sideOffY,
                bw: 9,
                bh: 24,
              },
              {
                edge: 'bottom',
                cx: sideOffX,
                cy: activeEdge === 'bottom' ? imgHalfH - cropInset : hh,
                ix: sideOffX,
                iy: (activeEdge === 'bottom' ? imgHalfH - cropInset : hh) + 15,
                bw: 24,
                bh: 9,
              },
              {
                edge: 'left',
                cx: activeEdge === 'left' ? -imgHalfW + cropInset : -hw,
                cy: sideOffY,
                ix: (activeEdge === 'left' ? -imgHalfW + cropInset : -hw) - 15,
                iy: sideOffY,
                bw: 9,
                bh: 24,
              },
            ];

            for (const bar of sideCropBars) {
              const isThisActive = activeEdge === bar.edge;
              if (bar.edge === 'right') {
                drawGreenCropIcon(bar.ix, bar.iy, isThisActive);
              }
              ctx.fillStyle = isThisActive ? '#f59e0b' : '#0d9488';
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 2.0;
              ctx.beginPath();
              ctx.roundRect(bar.cx - bar.bw / 2, bar.cy - bar.bh / 2, bar.bw, bar.bh, 4.5);
              ctx.fill();
              ctx.stroke();

              // Inner white grip line inside the Crop Bar
              ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              if (bar.bw > bar.bh) {
                ctx.moveTo(bar.cx - 6, bar.cy);
                ctx.lineTo(bar.cx + 6, bar.cy);
              } else {
                ctx.moveTo(bar.cx, bar.cy - 6);
                ctx.lineTo(bar.cx, bar.cy + 6);
              }
              ctx.stroke();
            }
          } else {
            const mathDiagForFrame = resolveMathGraphDiagram(pageObj, selectedStrokeIds);
            const hide1DStretchForOrthonormalXY =
              Boolean(mathDiagForFrame?.isOrthonormalXY) || selTextsList.length > 0;
            const isSmallSelForHandles = selBounds.hw < 30 || selBounds.hh < 30;
            const sideDotR = isSmallSelForHandles ? 4.2 : 5.2;
            const isShapeCenteredOnPageX =
              Math.abs(bcx - getPageLogicalWidth(pageObj) / 2) <= 2.0;
            if (!hide1DStretchForOrthonormalXY) {
              // 4 Mid-Side Aspect-Ratio Stretch Handles for Shapes/Strokes (Top, Right, Bottom, Left — Orange #f97316 dots only)
              const localSideMidpoints = [
                { x: 0, y: -hh, isTopMid: true },  // Top (height stretch)
                { x: hw, y: 0, isTopMid: false },  // Right (width stretch)
                { x: 0, y: hh, isTopMid: false },  // Bottom (height stretch)
                { x: -hw, y: 0, isTopMid: false }, // Left (width stretch)
              ];
              for (const m of localSideMidpoints) {
                ctx.fillStyle = m.isTopMid && isShapeCenteredOnPageX ? '#ef4444' : '#f97316';
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.arc(
                  m.x,
                  m.y,
                  m.isTopMid && isShapeCenteredOnPageX ? sideDotR + 0.8 : sideDotR,
                  0,
                  Math.PI * 2
                );
                ctx.fill();
                ctx.stroke();
              }
            } else if (isShapeCenteredOnPageX) {
              ctx.fillStyle = '#ef4444';
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.arc(0, -hh, sideDotR + 0.8, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            }
          }

          // 4 Corner Proportional Resize Handles (NW, NE, SE, SW — discreet smooth gray spheres;
          // NE corner dot stays gray for Resize while only the outer curved arrow turns green on Rotate hover!)
          const cornerDotR = selBounds.hw < 30 || selBounds.hh < 30 ? 4.2 : 5.0;
          const localCorners = [
            { x: -hw, y: -hh },
            { x: hw, y: -hh },
            { x: hw, y: hh },
            { x: -hw, y: hh },
          ];
          ctx.setLineDash([]);
          for (const c of localCorners) {
            ctx.fillStyle = '#64748b';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.45;
            ctx.beginPath();
            ctx.arc(c.x, c.y, cornerDotR, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }

          // 4b. Floating "Group" / "Ungroup", "Κείμενο μόνο" & "Κέντραρε" Quick Action Pills
          // are rendered as a crisp z-[61] DOM overlay above all text layers so text never obscures them.
          }

          ctx.restore();
        }

        // 4b. When a single Sine or Cosine wave is selected in Lasso mode, highlight open endpoints of other matching waves on the page!
        if (!isMoveOnlyLassoSelection && isLassoTool && selectedStrokeIds.length === 1 && selectedImageIds.length === 0) {
          const selWave = pageObj.strokes.find((s) => s.id === selectedStrokeIds[0]);
          if (
            selWave &&
            (selWave.shapeType === 'sine' || selWave.shapeType === 'cosine') &&
            selWave.points.length >= 2 &&
            selWave.points[0]?.twist !== 999
          ) {
            for (const other of pageObj.strokes) {
              if (
                other.id === selWave.id ||
                other.shapeType !== selWave.shapeType ||
                other.points.length < 2 ||
                other.points[0]?.twist === 999
              ) {
                continue;
              }
              const pStart = other.points[0];
              const pEnd = other.points[other.points.length - 1];
              for (const ep of [pStart, pEnd, selWave.points[0], selWave.points[selWave.points.length - 1]]) {
                if (!ep) continue;
                ctx.save();
                ctx.fillStyle = 'rgba(209, 250, 229, 0.85)';
                ctx.strokeStyle = '#10b981';
                ctx.lineWidth = 2;
                ctx.setLineDash([3, 2]);
                ctx.beginPath();
                ctx.arc(ep.x, ep.y, 7.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.restore();
              }
            }
          }
        }

        // 4c. Oscillation / Wave-Axes Interactive Dashed Guide Handles (`[ ↕ ]` independent, `[ ±A ]` symmetric, `[ ⇅ ]` parallel)
        const waveCandIds =
          selectedStrokeIds.length > 0
            ? selectedStrokeIds
            : activeNodeStrokeId
            ? [activeNodeStrokeId]
            : isShapeTool
            ? lastCreatedShapeIdsRef.current
            : [];
        const activeWaveDiag = !isMoveOnlyLassoSelection
          ? resolveWaveAxesDiagram(pageObj, waveCandIds)
          : null;
        if (activeWaveDiag) {
          const guideCol =
            activeWaveDiag.guideTop?.color || activeWaveDiag.guideBottom?.color || '#2563eb';
          const topAmpPx = Math.round(Math.abs(activeWaveDiag.tMid - activeWaveDiag.tTop));
          const botAmpPx = Math.round(Math.abs(activeWaveDiag.tBot - activeWaveDiag.tMid));
          const isSym = Math.abs(topAmpPx - botAmpPx) <= 2;

          ctx.save();
          ctx.setLineDash([]);

          // 1. Center Independent Slider Pills (`[ ↕ ]`) on Top & Bottom Dashed Lines
          const drawIndepPill = (hx: number, hy: number) => {
            const pw = 30;
            const ph = 18;
            ctx.save();
            ctx.shadowColor = 'rgba(15, 23, 42, 0.2)';
            ctx.shadowBlur = 5;
            ctx.shadowOffsetY = 1.5;
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = guideCol;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(hx - pw / 2, hy - ph / 2, pw, ph, 9);
            ctx.fill();
            ctx.stroke();

            ctx.shadowColor = 'transparent';
            ctx.strokeStyle = guideCol;
            ctx.lineWidth = 1.8;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(hx, hy - 5.2);
            ctx.lineTo(hx, hy + 5.2);
            ctx.moveTo(hx - 3, hy - 2.4);
            ctx.lineTo(hx, hy - 5.2);
            ctx.lineTo(hx + 3, hy - 2.4);
            ctx.moveTo(hx - 3, hy + 2.4);
            ctx.lineTo(hx, hy + 5.2);
            ctx.lineTo(hx + 3, hy + 2.4);
            ctx.stroke();
            ctx.restore();
          };

          if (activeWaveDiag.guideTop) {
            drawIndepPill(activeWaveDiag.topIndepHandle.x, activeWaveDiag.topIndepHandle.y);
          }
          if (activeWaveDiag.guideBottom) {
            drawIndepPill(activeWaveDiag.botIndepHandle.x, activeWaveDiag.botIndepHandle.y);
          }

          // 2. Right-Tip Symmetric Height Pills (`±A`) on Top & Bottom Dashed Lines
          const drawSymPill = (hx: number, hy: number, label: string) => {
            const pw = 34;
            const ph = 19;
            ctx.save();
            ctx.shadowColor = 'rgba(15, 23, 42, 0.22)';
            ctx.shadowBlur = 5;
            ctx.shadowOffsetY = 1.5;
            ctx.fillStyle = isSym ? guideCol : '#334155';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.roundRect(hx - pw / 2, hy - ph / 2, pw, ph, 9.5);
            ctx.fill();
            ctx.stroke();

            ctx.shadowColor = 'transparent';
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 10.5px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, hx, hy + 0.5);
            ctx.restore();
          };

          if (activeWaveDiag.guideTop) {
            drawSymPill(activeWaveDiag.topSymHandle.x, activeWaveDiag.topSymHandle.y, '±A');
          }
          if (activeWaveDiag.guideBottom) {
            drawSymPill(activeWaveDiag.botSymHandle.x, activeWaveDiag.botSymHandle.y, '±A');
          }

          // 3. Left Parallel Move Pill (`⇅`) on the left of the Y-axis
          {
            const hx = activeWaveDiag.parallelHandle.x;
            const hy = activeWaveDiag.parallelHandle.y;
            const pw = 28;
            const ph = 22;
            ctx.save();
            ctx.shadowColor = 'rgba(15, 23, 42, 0.22)';
            ctx.shadowBlur = 5;
            ctx.shadowOffsetY = 1.5;
            ctx.fillStyle = '#4f46e5';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.roundRect(hx - pw / 2, hy - ph / 2, pw, ph, 9);
            ctx.fill();
            ctx.stroke();

            ctx.shadowColor = 'transparent';
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 12px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('⇅', hx, hy + 0.5);
            ctx.restore();
          }

          ctx.restore();
        }

        // 4d. Generated Math & Oscillation Diagram Interactive Extrema Handles (`[ ↕ ]` vertical amplitude/K_max, `[ ↔ ]` horizontal ±u_max/±A, `[ ±A ]` both)
        const activeMathDiag = !isMoveOnlyLassoSelection
          ? resolveMathGraphDiagram(pageObj, waveCandIds)
          : null;
        if (activeMathDiag) {
          const hCol = activeMathDiag.handleColor;
          ctx.save();
          ctx.setLineDash([]);

          const drawMathArrowPill = (hx: number, hy: number, isVertical: boolean) => {
            const pw = 30;
            const ph = 18;
            ctx.save();
            ctx.shadowColor = 'rgba(15, 23, 42, 0.2)';
            ctx.shadowBlur = 5;
            ctx.shadowOffsetY = 1.5;
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = hCol;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(hx - pw / 2, hy - ph / 2, pw, ph, 9);
            ctx.fill();
            ctx.stroke();

            ctx.shadowColor = 'transparent';
            ctx.strokeStyle = hCol;
            ctx.lineWidth = 1.8;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            if (isVertical) {
              ctx.moveTo(hx, hy - 5.2);
              ctx.lineTo(hx, hy + 5.2);
              ctx.moveTo(hx - 3, hy - 2.4);
              ctx.lineTo(hx, hy - 5.2);
              ctx.lineTo(hx + 3, hy - 2.4);
              ctx.moveTo(hx - 3, hy + 2.4);
              ctx.lineTo(hx, hy + 5.2);
              ctx.lineTo(hx + 3, hy + 2.4);
            } else {
              ctx.moveTo(hx - 5.5, hy);
              ctx.lineTo(hx + 5.5, hy);
              ctx.moveTo(hx - 2.6, hy - 3);
              ctx.lineTo(hx - 5.5, hy);
              ctx.lineTo(hx - 2.6, hy + 3);
              ctx.moveTo(hx + 2.6, hy - 3);
              ctx.lineTo(hx + 5.5, hy);
              ctx.lineTo(hx + 2.6, hy + 3);
            }
            ctx.stroke();
            ctx.restore();
          };

          if (activeMathDiag.topHandle) {
            drawMathArrowPill(activeMathDiag.topHandle.x, activeMathDiag.topHandle.y, true);
          }
          if (activeMathDiag.botHandle) {
            drawMathArrowPill(activeMathDiag.botHandle.x, activeMathDiag.botHandle.y, true);
          }
          if (activeMathDiag.leftHandle) {
            drawMathArrowPill(activeMathDiag.leftHandle.x, activeMathDiag.leftHandle.y, false);
          }
          if (activeMathDiag.rightHandle) {
            drawMathArrowPill(activeMathDiag.rightHandle.x, activeMathDiag.rightHandle.y, false);
          }

          // Corner Diagonal Proportional Resize Pill (double diagonal arrow `⤡` inside dark button)
          {
            const hx = activeMathDiag.symCornerHandle.x;
            const hy = activeMathDiag.symCornerHandle.y;
            const pw = 32;
            const ph = 20;
            ctx.save();
            ctx.shadowColor = 'rgba(15, 23, 42, 0.22)';
            ctx.shadowBlur = 5;
            ctx.shadowOffsetY = 1.5;
            ctx.fillStyle = '#334155';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.roundRect(hx - pw / 2, hy - ph / 2, pw, ph, 10);
            ctx.fill();
            ctx.stroke();

            ctx.shadowColor = 'transparent';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.85;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            // Diagonal shaft from top-left (hx - 4.8, hy - 4.8) to bottom-right (hx + 4.8, hy + 4.8)
            ctx.moveTo(hx - 4.8, hy - 4.8);
            ctx.lineTo(hx + 4.8, hy + 4.8);
            // Top-left arrowhead
            ctx.moveTo(hx - 4.8, hy - 1.1);
            ctx.lineTo(hx - 4.8, hy - 4.8);
            ctx.lineTo(hx - 1.1, hy - 4.8);
            // Bottom-right arrowhead
            ctx.moveTo(hx + 4.8, hy + 1.1);
            ctx.lineTo(hx + 4.8, hy + 4.8);
            ctx.lineTo(hx + 1.1, hy + 4.8);
            ctx.stroke();
            ctx.restore();
          }

          ctx.restore();
        }

        // 5. Direct Node Handles ("Λευκό Βελάκι"):
        if (isDirectNodeTool && activeNodeStrokeId) {
          const target = pageObj.strokes.find((s) => s.id === activeNodeStrokeId);
          if (target && !isShapeWithoutNodes(target)) {
            // Cap inverse scale at 2.4x so canvas node squares & Bézier handles stay crisp & legible even at 600%-1000% zoom!
            const nodeUiScale = 1 / Math.min(2.4, Math.max(0.85, zoomRef.current));
            const nodeHalf = 5 * nodeUiScale;
            const nodeSize = 10 * nodeUiScale;
            ctx.save();
            // Highlight open endpoints of OTHER open strokes on the same page so the user can easily see where to drag & magnetically weld!
            const targetIsOpen =
              (!target.isShape && target.points[0]?.twist !== 999) ||
              (target.isShape &&
                (target.shapeType === 'line' ||
                  target.shapeType === 'arrow' ||
                  target.shapeType === 'double-arrow' ||
                  target.shapeType === 'sine' ||
                  target.shapeType === 'cosine' ||
                  target.shapeType === 'parabola' ||
                  target.shapeType === 'hyperbola' ||
                  target.shapeType === 'arc') &&
                target.points[0]?.twist !== 999);
            if (targetIsOpen) {
              for (const other of pageObj.strokes) {
                if (other.id === target.id || other.points.length < 2) continue;
                const otherIsOpen =
                  (!other.isShape && other.points[0]?.twist !== 999) ||
                  (other.isShape &&
                    (other.shapeType === 'line' ||
                      other.shapeType === 'arrow' ||
                      other.shapeType === 'double-arrow' ||
                      other.shapeType === 'sine' ||
                      other.shapeType === 'cosine' ||
                      other.shapeType === 'parabola' ||
                      other.shapeType === 'hyperbola' ||
                      other.shapeType === 'arc') &&
                    other.points[0]?.twist !== 999);
                if (!otherIsOpen) continue;
                const pStart = other.points[0];
                const pEnd = other.points[other.points.length - 1];
                for (const ep of [pStart, pEnd]) {
                  if (!ep) continue;
                  ctx.save();
                  ctx.fillStyle = 'rgba(209, 250, 229, 0.85)';
                  ctx.strokeStyle = '#10b981';
                  ctx.lineWidth = 2 * nodeUiScale;
                  ctx.setLineDash([3 * nodeUiScale, 2 * nodeUiScale]);
                  ctx.beginPath();
                  ctx.arc(ep.x, ep.y, 7.5 * nodeUiScale, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.stroke();
                  ctx.restore();
                }
              }
            }

            if (!target.isShape) {
              const keyIndices = getValidFreehandKeyNodeIndices(target);
              const isWeldedClosed =
                target.points[0]?.twist === 999 &&
                keyIndices.length >= 3 &&
                distance(target.points[0], target.points[target.points.length - 1]) <= 8;
              for (let k = 0; k < keyIndices.length; k++) {
                // If endpoints were magnetically welded into 1 single node, skip the duplicate last endpoint node!
                if (isWeldedClosed && k === keyIndices.length - 1) continue;
                const ptIdx = keyIndices[k];
                const p = target.points[ptIdx];
                if (!p) continue;
                const isEndpoint = k === 0 || k === keyIndices.length - 1;
                ctx.fillStyle = isWeldedClosed && k === 0 ? '#d1fae5' : isEndpoint ? '#ffffff' : '#fef08a';
                ctx.strokeStyle = isWeldedClosed && k === 0 ? '#059669' : '#2563eb';
                ctx.lineWidth = 1.9 * nodeUiScale;
                ctx.fillRect(p.x - nodeHalf, p.y - nodeHalf, nodeSize, nodeSize);
                ctx.strokeRect(p.x - nodeHalf, p.y - nodeHalf, nodeSize, nodeSize);
              }
            } else {
              const isThreePtCurve =
                target.shapeType === 'parabola' ||
                target.shapeType === 'hyperbola' ||
                target.shapeType === 'arc';
              const isWeldedSplineClosed =
                (target.shapeType === 'line' ||
                  target.shapeType === 'sine' ||
                  target.shapeType === 'cosine') &&
                target.points.length >= 3 &&
                target.points[0]?.twist === 999;
              const isClosedPoly =
                isWeldedSplineClosed ||
                target.shapeType === 'rectangle' ||
                target.shapeType === 'parallelogram' ||
                target.shapeType === 'trapezoid' ||
                target.shapeType === 'triangle' ||
                target.shapeType === 'cuboid' ||
                target.shapeType === 'cylinder' ||
                target.shapeType === 'sphere' ||
                target.shapeType === 'pyramid' ||
                target.shapeType === 'resistor' ||
                target.shapeType === 'spring';
              const nodeCount = isThreePtCurve
                ? Math.min(3, target.points.length)
                : isClosedPoly
                ? Math.max(1, target.points.length - 1)
                : target.points.length;

              for (let i = 0; i < nodeCount; i++) {
                const p = target.points[i];
                ctx.fillStyle =
                  isWeldedSplineClosed && i === 0
                    ? '#d1fae5'
                    : isThreePtCurve && i === 1
                    ? '#fef08a'
                    : '#ffffff';
                ctx.strokeStyle = isWeldedSplineClosed && i === 0 ? '#059669' : '#2563eb';
                ctx.lineWidth = 1.9 * nodeUiScale;
                ctx.fillRect(p.x - nodeHalf, p.y - nodeHalf, nodeSize, nodeSize);
                ctx.strokeRect(p.x - nodeHalf, p.y - nodeHalf, nodeSize, nodeSize);
              }
            }

            // Draw Illustrator-style Dashed Bézier Tangent Line (o - - - [□] - - - o) ONLY for the single active Bézier node!
            const bezNode = activeBezierNodeRef.current;
            if (bezNode && bezNode.strokeId === target.id && target.isShape) {
              const bp = target.points[bezNode.nodeIdx];
              if (bp && ((bp.inDx !== undefined && bp.inDy !== undefined) || (bp.outDx !== undefined && bp.outDy !== undefined))) {
                const isClosedShape =
                  (target.shapeType === 'line' &&
                    target.points.length >= 3 &&
                    target.points[0]?.twist === 999) ||
                  target.shapeType === 'circle' ||
                  target.shapeType === 'ellipse' ||
                  target.shapeType === 'square' ||
                  target.shapeType === 'rectangle' ||
                  target.shapeType === 'parallelogram' ||
                  target.shapeType === 'trapezoid' ||
                  target.shapeType === 'triangle' ||
                  target.shapeType === 'rhombus' ||
                  target.shapeType === 'diamond' ||
                  target.shapeType === 'pentagon' ||
                  target.shapeType === 'hexagon' ||
                  target.shapeType === 'star' ||
                  target.shapeType === 'polygon';
                const showIn = bp.inDx !== undefined && bp.inDy !== undefined && (bezNode.nodeIdx > 0 || isClosedShape);
                const showOut =
                  bp.outDx !== undefined &&
                  bp.outDy !== undefined &&
                  (bezNode.nodeIdx < target.points.length - 1 || isClosedShape);

                ctx.save();
                ctx.strokeStyle = '#7c3aed';
                ctx.lineWidth = 1.8 * nodeUiScale;
                ctx.setLineDash([5 * nodeUiScale, 4 * nodeUiScale]);
                ctx.beginPath();
                if (showIn) {
                  ctx.moveTo(bp.x, bp.y);
                  ctx.lineTo(bp.x + (bp.inDx as number), bp.y + (bp.inDy as number));
                }
                if (showOut) {
                  ctx.moveTo(bp.x, bp.y);
                  ctx.lineTo(bp.x + (bp.outDx as number), bp.y + (bp.outDy as number));
                }
                ctx.stroke();
                ctx.setLineDash([]);

                const drawBezierGrip = (hx: number, hy: number) => {
                  ctx.shadowColor = 'rgba(124, 58, 237, 0.28)';
                  ctx.shadowBlur = 4 * nodeUiScale;
                  ctx.fillStyle = '#ffffff';
                  ctx.strokeStyle = '#7c3aed';
                  ctx.lineWidth = 2.2 * nodeUiScale;
                  ctx.beginPath();
                  ctx.arc(hx, hy, 6.2 * nodeUiScale, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.stroke();
                  ctx.shadowColor = 'transparent';
                  ctx.fillStyle = '#7c3aed';
                  ctx.beginPath();
                  ctx.arc(hx, hy, 2.2 * nodeUiScale, 0, Math.PI * 2);
                  ctx.fill();
                };

                if (showIn) {
                  drawBezierGrip(bp.x + (bp.inDx as number), bp.y + (bp.inDy as number));
                }
                if (showOut) {
                  drawBezierGrip(bp.x + (bp.outDx as number), bp.y + (bp.outDy as number));
                }
                ctx.restore();
              }
            }

            // Focused node indicator ring (the Purple Bézier & Red Delete buttons are now rendered as crisp Retina DOM/SVG buttons at z-[62]!)
            const delNode = activeDeleteNodeRef.current;
            if (delNode && delNode.strokeId === target.id) {
              let liveNodePt: { x: number; y: number } | undefined;
              if (!target.isShape) {
                const kIndices =
                  target.keyNodeIndices && target.keyNodeIndices.length >= 2
                    ? target.keyNodeIndices
                    : computeFreehandKeyNodeIndices(target.points);
                const ptIdx = kIndices[delNode.nodeIdx];
                if (ptIdx !== undefined) liveNodePt = target.points[ptIdx];
              } else {
                liveNodePt = target.points[delNode.nodeIdx];
              }
              if (liveNodePt && target.shapeType !== 'stickman' && target.shapeType !== 'stickman-3d') {
                delNode.x = liveNodePt.x;
                delNode.y = liveNodePt.y;
                ctx.save();
                ctx.strokeStyle = 'rgba(37, 99, 235, 0.42)';
                ctx.lineWidth = 2.2 * nodeUiScale;
                ctx.beginPath();
                ctx.arc(liveNodePt.x, liveNodePt.y, 9.5 * nodeUiScale, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
              }
            }

            ctx.restore();
          }
        }
      }

      // 6. Tape Strips
      for (const tape of pageObj.tapes || []) {
        ctx.save();
        ctx.strokeStyle = tape.color || '#f59e0b';
        ctx.lineWidth = tape.width || 28;
        ctx.lineCap = 'butt';
        ctx.globalAlpha = tape.revealed ? 0.22 : 0.96;
        ctx.beginPath();
        ctx.moveTo(tape.x1, tape.y1);
        ctx.lineTo(tape.x2, tape.y2);
        ctx.stroke();
        ctx.restore();
      }

      // 7. Heat & Thermodynamics Simulation UI Controls & Dynamic Graph (floating above strokes)
      if (pageObj.heatSims && pageObj.heatSims.length > 0) {
        const isDark = isDarkPaperColor(getEffectivePaperColor(pageObj));
        for (const hSim of pageObj.heatSims) {
          const liveSim = (isCurrentActivePage && (heatSim as any).getLiveSim)
            ? (heatSim as any).getLiveSim()
            : hSim;
          // On the active page, Layer 1.5 (simCanvas) animates at 60fps and renders UI controls
          if (isCurrentActivePage) {
            continue;
          }
          renderHeatSimulation(ctx, liveSim || hSim, {
            isDark,
            layer: 'ui',
            isSelectActive:
              isHeatSelectTool ||
              (showSimulationPanel && simActiveCategory === 'heat'),
          });
        }
      }

      // 8. Unified Gravity Lab Overlay (trails, live tether strings, v/W/N vectors, pinned badges)
      if (
        isCurrentActivePage &&
        (showSimulationPanel ||
          Boolean(pageObj.savedGravityPreset) ||
          Boolean(pageObj.savedGravityPresets?.length)) &&
        simActiveCategory === 'gravity' &&
        gravityBodiesRef.current.length > 0
      ) {
        getCachedGravityEngine()?.renderGravityOverlay(
          ctx,
          gravityBodiesRef.current,
          gravityConfigRef.current,
          isGravityRunningRef.current,
          gravityV0FlashIntensityRef.current
        );
      }

      // 8B. Transparent On-Canvas Mechanics Graphs (x-t, y-t, u-t, ux-t, uy-t, K & U - t) — independent per page!
      if (gravityOverlayHitRef) {
        const gGraphs = isCurrentActivePage
          ? gravityConfigRef.current?.graphs
          : pageObj.gravityGraphs;
        const hasVisibleGravityGraph = Boolean(
          gGraphs?.xt?.visible ||
          gGraphs?.yt?.visible ||
          gGraphs?.ut?.visible ||
          gGraphs?.uxt?.visible ||
          gGraphs?.uyt?.visible ||
          gGraphs?.ku?.visible
        );
        if (hasVisibleGravityGraph) {
          if (isCurrentActivePage) {
            const dragState = draggingGravityGraphRef?.current;
            const draggingKeys = dragState
              ? dragState.multiItems && dragState.multiItems.length > 0
                ? dragState.multiItems.map((m: any) => m.graphKey)
                : [dragState.graphKey]
              : [];
            const resizeState = draggingGravityGraphResizeRef?.current
              ? {
                  mode: draggingGravityGraphResizeRef.current.mode,
                  stackedKeys: draggingGravityGraphResizeRef.current.stackedKeys,
                }
              : null;
            renderGravityGraphsOverlay({
              ctx,
              pageWidth: getPageLogicalWidth(pageObj),
              pageHeight: getPageLogicalHeight(pageObj),
              isDarkPaper: isDarkPaperColor(getEffectivePaperColor(pageObj)),
              bodies: gravityBodiesRef.current,
              segments: gravitySegmentsRef?.current || [],
              config: gravityConfigRef.current,
              samples: gravityGraphSamplesRef?.current || [],
              selectedKeys: selectedGravityGraphKeys || [],
              isLassoTool: Boolean(isLassoTool),
              draggingKeys,
              resizingState: resizeState,
              hitRef: gravityOverlayHitRef,
            });
          } else {
            // Secondary page in 2-page Spread View: render its own saved layout/size independently!
            renderGravityGraphsOverlay({
              ctx,
              pageWidth: getPageLogicalWidth(pageObj),
              pageHeight: getPageLogicalHeight(pageObj),
              isDarkPaper: isDarkPaperColor(getEffectivePaperColor(pageObj)),
              bodies: [],
              segments: [],
              config: {
                ...gravityConfigRef.current,
                graphs: gGraphs!,
                graphOriginMode: pageObj.gravityGraphOriginMode ?? 'bottom-left',
              },
              samples: [],
              selectedKeys: [],
              isLassoTool: false,
              draggingKeys: [],
              resizingState: null,
              hitRef: { current: null },
            });
          }
        } else if (isCurrentActivePage) {
          gravityOverlayHitRef.current = null;
        }
      }

      // 9. Persistent & Interactive Green Angle Marks (Double-click vertex to toggle; stays visible after deselecting!)
      const savedAngles = pageObj.angleMarks || [];
      let renderedActiveEditor = false;
      for (const mark of savedAngles) {
        const markAsEditor: ActiveAngleEditor = {
          pageId: pageObj.id,
          armA: mark.armA,
          armB: mark.armB,
        };
        const isCurrentEd =
          isCurrentActivePage &&
          activeAngleEditor &&
          activeAngleEditor.pageId === pageObj.id &&
          isSameAngleEditor(activeAngleEditor, markAsEditor);
        if (isCurrentEd) {
          renderedActiveEditor = true;
          drawInteractiveAngleOverlay(ctx, pageObj.strokes, activeAngleEditor);
        } else {
          drawInteractiveAngleOverlay(ctx, pageObj.strokes, markAsEditor);
        }
      }
      if (
        !renderedActiveEditor &&
        isCurrentActivePage &&
        activeAngleEditor &&
        activeAngleEditor.pageId === pageObj.id
      ) {
        drawInteractiveAngleOverlay(ctx, pageObj.strokes, activeAngleEditor);
      }
    });
}
