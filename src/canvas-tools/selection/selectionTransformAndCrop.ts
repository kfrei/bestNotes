import type React from "react";
import {
  loadPersistedInternalClipboardSnapshot,
} from "../clipboard/clipboardAndSelectionOps";
import { FillStyleType, ImageObject, StrokeObject, TextObject } from "../../types/note";
import { encodeCanvasOptimizedDataUrl, isFreehandLoopClosed } from "../../utils/geometryAndAlgorithms";
import type { NotePage, Notebook } from "../../types/note";

export interface createHandleDuplicateSelectedCtx {
  activePage: NotePage;
  selectedImageId: string | null;
  selectedImageIds: string[];
  selectedLassoTextIds: string[];
  selectedStrokeIds: string[];
  setSelectedImageIds: React.Dispatch<React.SetStateAction<string[]>>;
  setSelectedLassoTextIds: React.Dispatch<React.SetStateAction<string[]>>;
  setSelectedStrokeIds: React.Dispatch<React.SetStateAction<string[]>>;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createHandleDuplicateSelected(fnCtx: createHandleDuplicateSelectedCtx) {
  const {
    activeNodeStrokeId,
    activePage,
    getNextPageZOrder,
    heatSim,
    selectedImageId,
    selectedImageIds,
    selectedLassoTextIds,
    selectedStrokeIds,
    selectedTextId,
    setActiveNodeStrokeId,
    setActiveTool,
    setSelectedImageId,
    setSelectedImageIds,
    setSelectedLassoTextIds,
    setSelectedStrokeIds,
    setSelectedTextId,
    showToast,
    updateActivePage
  } = fnCtx;

  const handleDuplicateSelected = () => {
    // 0. Heat & Thermodynamics simulation apparatus selection
    const selHeatObjects = heatSim.getSelectedObjects ? heatSim.getSelectedObjects() : [];
    if (selHeatObjects.length > 0) {
      heatSim.handleDuplicateSelected();
      const label =
        selHeatObjects.length === 1
          ? selHeatObjects[0].type === 'thermometer'
            ? 'θερμομέτρου'
            : selHeatObjects[0].type === 'beaker'
            ? 'ποτηριού ζέσεως'
            : selHeatObjects[0].type === 'flask'
            ? 'κωνικής φιάλης'
            : selHeatObjects[0].type === 'burner'
            ? 'λυχνίας Bunsen'
            : selHeatObjects[0].type === 'tripod'
            ? 'τρίποδα'
            : selHeatObjects[0].type === 'wide-basin'
            ? 'υδατόλουτρου'
            : 'αντικειμένου εργαστηρίου'
          : `${selHeatObjects.length} αντικειμένων εργαστηρίου`;
      showToast(`📑 Δημιουργήθηκε αντίγραφο (${label})! (Cmd+D)`);
      return;
    }

    const baseIds =
      selectedStrokeIds.length > 0
        ? selectedStrokeIds
        : activeNodeStrokeId
        ? [activeNodeStrokeId]
        : [];
    const effectiveImgIds =
      selectedImageIds.length > 0 ? selectedImageIds : selectedImageId ? [selectedImageId] : [];
    const effectiveTxtIds =
      selectedLassoTextIds.length > 0
        ? selectedLassoTextIds
        : selectedTextId
        ? [selectedTextId]
        : [];
    const baseSet = new Set(baseIds);
    const imgSet = new Set(effectiveImgIds);
    const txtSet = new Set(effectiveTxtIds);
    const groupIds = new Set<string>();
    for (const s of activePage.strokes) {
      if (baseSet.has(s.id) && s.groupId) groupIds.add(s.groupId);
    }
    for (const im of activePage.images || []) {
      if (imgSet.has(im.id) && im.groupId) groupIds.add(im.groupId);
    }
    for (const t of activePage.texts || []) {
      if (txtSet.has(t.id) && t.groupId) groupIds.add(t.groupId);
    }
    const selStrokes = activePage.strokes.filter(
      (s) => baseSet.has(s.id) || (s.groupId && groupIds.has(s.groupId))
    );
    const selImgs = (activePage.images || []).filter(
      (im) => imgSet.has(im.id) || (im.groupId && groupIds.has(im.groupId))
    );
    const selTexts = (activePage.texts || []).filter(
      (t) =>
        txtSet.has(t.id) ||
        (t.groupId && groupIds.has(t.groupId))
    );

    if (selImgs.length > 0 || selStrokes.length > 0 || selTexts.length > 0) {
      const hadGroup =
        selStrokes.some((s) => s.groupId) ||
        selImgs.some((im) => im.groupId) ||
        selTexts.some((t) => t.groupId);
      const isMathGraphGrp =
        selStrokes.length > 0 &&
        selStrokes.every((s) => s.groupId?.startsWith('math-graph-grp-'));
      const newGroupId = hadGroup
        ? `${isMathGraphGrp ? 'math-graph-grp' : 'grp'}-${Date.now()}`
        : undefined;
      const duplicatedImgs: ImageObject[] = selImgs.map((im) => ({
        ...structuredClone(im),
        id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        groupId: im.groupId ? newGroupId : undefined,
        x: im.x + 28,
        y: im.y + 28,
      }));
      const duplicatedStrokes: StrokeObject[] = selStrokes.map((s) => {
        const circuitSuffixMatch = s.id.match(/(-(bulb|fan|switch|battery|resistor|ammeter|voltmeter)-[a-z0-9-]+)$/i);
        const preservedSuffix = circuitSuffixMatch ? circuitSuffixMatch[1] : '';
        return {
          ...structuredClone(s),
          id: `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}${preservedSuffix}`,
          groupId: s.groupId ? newGroupId : undefined,
          attachedToWeightId: undefined,
          springSupport: undefined,
          points: s.points.map((p) => ({
            ...p,
            x: p.x + 28,
            y: p.y + 28,
            cx: p.cx !== undefined ? p.cx + 28 : undefined,
            cy: p.cy !== undefined ? p.cy + 28 : undefined,
          })),
        };
      });
      const duplicatedTexts: TextObject[] = selTexts.map((t) => ({
        ...structuredClone(t),
        id: `${t.id.startsWith('math-graph-txt-') ? 'math-graph-txt-' : 'txt-'}${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        groupId: t.groupId ? newGroupId : undefined,
        x: t.x + 28,
        y: t.y + 28,
      }));

      updateActivePage((page) => {
        const baseZ = getNextPageZOrder(page);
        return {
          ...page,
          images: [
            ...(page.images || []),
            ...duplicatedImgs.map((im, idx) => ({ ...im, zOrder: baseZ + idx })),
          ],
          strokes: [
            ...page.strokes,
            ...duplicatedStrokes.map((s, idx) => ({
              ...s,
              zOrder: baseZ + duplicatedImgs.length + idx,
            })),
          ],
          texts: [
            ...(page.texts || []),
            ...duplicatedTexts.map((t, idx) => ({
              ...t,
              zOrder: baseZ + duplicatedImgs.length + duplicatedStrokes.length + idx,
            })),
          ],
        };
      });

      const dupStrokeIds = duplicatedStrokes.map((s) => s.id);
      const dupImgIds = duplicatedImgs.map((im) => im.id);
      const dupTxtIds = duplicatedTexts.map((t) => t.id);
      setSelectedStrokeIds(dupStrokeIds);
      setSelectedImageIds(dupImgIds);
      setSelectedImageId(dupImgIds[0] || null);
      setSelectedLassoTextIds(dupTxtIds);
      setSelectedTextId(null);
      setActiveNodeStrokeId(
        dupStrokeIds.length === 1 && dupImgIds.length === 0 && dupTxtIds.length === 0
          ? dupStrokeIds[0]
          : null
      );
      setActiveTool('lasso');
      showToast('📑 Δημιουργήθηκε αντίγραφο της επιλογής!');
      return;
    }

    showToast('ℹ️ Επίλεξε πρώτα σχήμα ή εικόνα για Αντίγραφο!');
  };

  return handleDuplicateSelected;
}

export interface createHandleMirrorSelectedCtx {
  activePage: NotePage;
  selectedImageId: string | null;
  selectedStrokeIds: string[];
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createHandleMirrorSelected(fnCtx: createHandleMirrorSelectedCtx) {
  const {
    activeNodeStrokeId,
    activePage,
    activeTool,
    getStrokeSamplePoints,
    lastCreatedShapeIdsRef,
    selectedImageId,
    selectedStrokeIds,
    showToast,
    updateActivePage
  } = fnCtx;

  const handleMirrorSelected = (axis: 'horizontal' | 'vertical') => {
      const baseIds =
        selectedStrokeIds.length > 0
          ? selectedStrokeIds
          : activeNodeStrokeId
          ? [activeNodeStrokeId]
          : activeTool === 'shape' && lastCreatedShapeIdsRef.current.length > 0
          ? lastCreatedShapeIdsRef.current
          : [];
      const baseSet = new Set(baseIds);
      const groupIds = new Set(
        activePage.strokes
          .filter((s) => baseSet.has(s.id) && s.groupId)
          .map((s) => s.groupId as string)
      );
      const targetStrokes = activePage.strokes.filter(
        (s) => baseSet.has(s.id) || (s.groupId && groupIds.has(s.groupId))
      );
      const selImg = selectedImageId ? activePage.images?.find((im) => im.id === selectedImageId) : undefined;

      if (selImg) {
        const flipDataUrl = (srcUrl: string): Promise<string> =>
          new Promise((resolve) => {
            const img = new Image();
            if (srcUrl.startsWith('http')) {
              img.crossOrigin = 'anonymous';
            }
            img.onload = () => {
              const w = Math.max(1, img.naturalWidth || img.width || selImg.width);
              const h = Math.max(1, img.naturalHeight || img.height || selImg.height);
              const c = document.createElement('canvas');
              c.width = w;
              c.height = h;
              const ctx = c.getContext('2d');
              if (!ctx) {
                resolve(srcUrl);
                return;
              }

              // For horizontal mirror on captioned scientist portraits (transparent gap ~70-85px from bottom
              // separating bust above from Name + Years caption below), flip ONLY the portrait bust
              // and keep the Name + Years caption upright & readable!
              let captionSplitY = -1;
              if (axis === 'horizontal' && w >= 240 && h >= 320) {
                try {
                  ctx.drawImage(img, 0, 0, w, h);
                  const scanTop = Math.max(0, h - Math.round(h * 0.22));
                  const scanH = h - scanTop;
                  const data = ctx.getImageData(0, scanTop, w, scanH).data;
                  const rowHasInk = new Uint8Array(scanH);
                  for (let r = 0; r < scanH; r++) {
                    const rowOff = r * w * 4;
                    for (let x = 0; x < w; x++) {
                      if (data[rowOff + x * 4 + 3] > 18) {
                        rowHasInk[r] = 1;
                        break;
                      }
                    }
                  }
                  // Find a >= 4px completely transparent horizontal gap that has ink both above and below it
                  let firstInk = -1;
                  let lastInk = -1;
                  for (let r = 0; r < scanH; r++) {
                    if (rowHasInk[r]) {
                      if (firstInk === -1) firstInk = r;
                      lastInk = r;
                    }
                  }
                  if (firstInk !== -1 && lastInk > firstInk + 24) {
                    let runStart = -1;
                    for (let r = firstInk + 1; r < lastInk; r++) {
                      if (!rowHasInk[r]) {
                        if (runStart === -1) runStart = r;
                      } else {
                        if (runStart !== -1 && r - runStart >= 4) {
                          const belowH = lastInk - r + 1;
                          if (belowH >= 28 && belowH <= Math.round(h * 0.17)) {
                            captionSplitY = scanTop + Math.floor((runStart + r) / 2);
                            break;
                          }
                        }
                        runStart = -1;
                      }
                    }
                  }
                  ctx.clearRect(0, 0, w, h);
                } catch {
                  ctx.clearRect(0, 0, w, h);
                  captionSplitY = -1;
                }
              }

              if (axis === 'horizontal' && captionSplitY > 0 && captionSplitY < h) {
                // 1. Flip ONLY the portrait bust above captionSplitY
                ctx.save();
                ctx.translate(w, 0);
                ctx.scale(-1, 1);
                ctx.drawImage(img, 0, 0, w, captionSplitY, 0, 0, w, captionSplitY);
                ctx.restore();
                // 2. Keep the bottom Name + Years caption un-flipped and readable!
                ctx.drawImage(
                  img,
                  0,
                  captionSplitY,
                  w,
                  h - captionSplitY,
                  0,
                  captionSplitY,
                  w,
                  h - captionSplitY
                );
              } else {
                ctx.save();
                if (axis === 'horizontal') {
                  ctx.translate(w, 0);
                  ctx.scale(-1, 1);
                } else {
                  ctx.translate(0, h);
                  ctx.scale(1, -1);
                }
                ctx.drawImage(img, 0, 0, w, h);
                ctx.restore();
              }
              resolve(c.toDataURL('image/png'));
            };
            img.onerror = () => resolve(srcUrl);
            img.src = srcUrl;
          });

        void (async () => {
          const flippedUrl = await flipDataUrl(selImg.dataUrl);
          const flippedOrigUrl = selImg.originalDataUrl
            ? await flipDataUrl(selImg.originalDataUrl)
            : flippedUrl;
          updateActivePage((page) => ({
            ...page,
            images: (page.images || []).map((im) =>
              im.id === selImg.id
                ? {
                    ...im,
                    dataUrl: flippedUrl,
                    originalDataUrl: flippedOrigUrl,
                    rotation: im.rotation ? -im.rotation : 0,
                    clipPolygon: im.clipPolygon?.map((cp) =>
                      axis === 'horizontal'
                        ? { x: im.width - cp.x, y: cp.y }
                        : { x: cp.x, y: im.height - cp.y }
                    ),
                  }
                : im
            ),
          }));
          showToast(
            axis === 'horizontal'
              ? '↔️ Mirror Εικόνας Αριστερά ↔ Δεξιά (Κατακόρυφος άξονας)!'
              : '↕️ Mirror Εικόνας Πάνω ↕ Κάτω (Οριζόντιος άξονας)!'
          );
        })();
        return;
      }

      if (targetStrokes.length > 0) {
        let minX = Infinity,
          minY = Infinity,
          maxX = -Infinity,
          maxY = -Infinity;
        for (const s of targetStrokes) {
          const samplePts = getStrokeSamplePoints(s);
          for (const p of samplePts) {
            if (p.x < minX) minX = p.x;
            if (p.y < minY) minY = p.y;
            if (p.x > maxX) maxX = p.x;
            if (p.y > maxY) maxY = p.y;
          }
        }
        const cx = (minX + maxX) / 2;
        const cy = (minY + maxY) / 2;
        const targetIdSet = new Set(targetStrokes.map((s) => s.id));

        updateActivePage((page) => ({
          ...page,
          strokes: page.strokes.map((s) => {
            if (!targetIdSet.has(s.id)) return s;
            const srcPoints =
              (s.shapeType === 'sine' || s.shapeType === 'cosine') && s.points.length === 2
                ? [
                    s.points[0],
                    s.points[1],
                    {
                      x: s.points[0].x - (s.points[1].x - s.points[0].x) / 3,
                      y: s.points[1].y,
                      twist: 2,
                      pressure: s.points[0].pressure ?? 0.7,
                    },
                  ]
                : s.points;

            return {
              ...s,
              rotation: s.rotation !== undefined ? -s.rotation : undefined,
              points: srcPoints.map((p) =>
                axis === 'horizontal'
                  ? {
                      ...p,
                      x: 2 * cx - p.x,
                      cx: p.cx !== undefined ? 2 * cx - p.cx : undefined,
                      inDx: p.inDx !== undefined ? -p.inDx : undefined,
                      outDx: p.outDx !== undefined ? -p.outDx : undefined,
                    }
                  : {
                      ...p,
                      y: 2 * cy - p.y,
                      cy: p.cy !== undefined ? 2 * cy - p.cy : undefined,
                      inDy: p.inDy !== undefined ? -p.inDy : undefined,
                      outDy: p.outDy !== undefined ? -p.outDy : undefined,
                    }
              ),
            };
          }),
        }));

        showToast(
          axis === 'horizontal'
            ? '↔️ Mirror Αριστερά ↔ Δεξιά (Κατακόρυφος άξονας συμμετρίας)!'
            : '↕️ Mirror Πάνω ↕ Κάτω (Οριζόντιος άξονας συμμετρίας)!'
        );
        return;
      }

      showToast('ℹ️ Επίλεξε πρώτα ένα σχήμα με το Lasso για Mirror!');
    };

  return handleMirrorSelected;
}

export interface createHandleAlignSelectedCtx {
  activePage: NotePage;
  selectedImageId: string | null;
  selectedImageIds: string[];
  selectedLassoTextIds: string[];
  selectedStrokeIds: string[];
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createHandleAlignSelected(fnCtx: createHandleAlignSelectedCtx) {
  const {
    activePage,
    atomOverlayHitRef,
    getStrokeSamplePoints,
    getTextVisualBounds,
    selectedImageId,
    selectedImageIds,
    selectedLassoTextIds,
    selectedReactionSimIds = [],
    selectedStrokeIds,
    selectedTextId,
    showToast,
    suppressNextUndoRecordRef,
    updateActivePage
  } = fnCtx;

  const handleAlignSelected = (
      mode:
        | 'left'
        | 'center-x'
        | 'right'
        | 'top'
        | 'center-y'
        | 'bottom'
        | 'center-both'
        | 'distribute-x'
        | 'distribute-y'
    ) => {
      const effectiveImgIds =
        selectedImageIds.length > 0
          ? selectedImageIds
          : selectedImageId
          ? [selectedImageId]
          : [];
      const effectiveTxtIds =
        selectedLassoTextIds.length > 0
          ? selectedLassoTextIds
          : selectedTextId
          ? [selectedTextId]
          : [];
      const selStrokeSet = new Set(selectedStrokeIds);
      const selImgSet = new Set(effectiveImgIds);
      const selTxtSet = new Set(effectiveTxtIds);

      const selStrokes = activePage.strokes.filter((s) => selStrokeSet.has(s.id));
      const selImgs = (activePage.images || []).filter((im) => selImgSet.has(im.id));
      const selGrpIdsFromStrokesAndImgs = new Set<string>();
      for (const s of selStrokes) {
        if (s.groupId && !s.groupId.startsWith('math-graph-grp-')) {
          selGrpIdsFromStrokesAndImgs.add(s.groupId);
        }
      }
      for (const im of selImgs) {
        if (im.groupId) selGrpIdsFromStrokesAndImgs.add(im.groupId);
      }
      const selTexts = (activePage.texts || []).filter(
        (t) =>
          selTxtSet.has(t.id) ||
          (t.groupId &&
            !t.groupId.startsWith('math-graph-grp-') &&
            selGrpIdsFromStrokesAndImgs.has(t.groupId))
      );

      // Check if all selected objects belong to a single groupId; if so, align each member individually!
      const distinctGroupIds = new Set<string>();
      let hasUngrouped = false;
      for (const s of selStrokes) {
        if (s.groupId) distinctGroupIds.add(s.groupId);
        else hasUngrouped = true;
      }
      for (const im of selImgs) {
        if (im.groupId) distinctGroupIds.add(im.groupId);
        else hasUngrouped = true;
      }
      for (const t of selTexts) {
        if (t.groupId) distinctGroupIds.add(t.groupId);
        else hasUngrouped = true;
      }
      const treatGroupsAsUnits = distinctGroupIds.size > 1 || (distinctGroupIds.size === 1 && hasUngrouped);

      type AlignUnit = {
        key: string;
        strokeIds: string[];
        imageIds: string[];
        textIds: string[];
        reactionSimIds: string[];
        minX: number;
        minY: number;
        maxX: number;
        maxY: number;
        cx: number;
        cy: number;
        opticalCy?: number;
      };

      const unitMap = new Map<string, AlignUnit>();
      const ensureUnit = (key: string): AlignUnit => {
        let u = unitMap.get(key);
        if (!u) {
          u = {
            key,
            strokeIds: [],
            imageIds: [],
            textIds: [],
            reactionSimIds: [],
            minX: Infinity,
            minY: Infinity,
            maxX: -Infinity,
            maxY: -Infinity,
            cx: 0,
            cy: 0,
          };
          unitMap.set(key, u);
        }
        return u;
      };

      for (const s of selStrokes) {
        const key = treatGroupsAsUnits && s.groupId ? `grp:${s.groupId}` : `st:${s.id}`;
        const u = ensureUnit(key);
        u.strokeIds.push(s.id);
        const pts = getStrokeSamplePoints(s);
        for (const p of pts) {
          if (p.x < u.minX) u.minX = p.x;
          if (p.y < u.minY) u.minY = p.y;
          if (p.x > u.maxX) u.maxX = p.x;
          if (p.y > u.maxY) u.maxY = p.y;
        }
      }

      for (const im of selImgs) {
        const key = treatGroupsAsUnits && im.groupId ? `grp:${im.groupId}` : `im:${im.id}`;
        const u = ensureUnit(key);
        u.imageIds.push(im.id);
        if (im.x < u.minX) u.minX = im.x;
        if (im.y < u.minY) u.minY = im.y;
        if (im.x + im.width > u.maxX) u.maxX = im.x + im.width;
        if (im.y + im.height > u.maxY) u.maxY = im.y + im.height;
      }

      for (const t of selTexts) {
        const key = treatGroupsAsUnits && t.groupId ? `grp:${t.groupId}` : `txt:${t.id}`;
        const u = ensureUnit(key);
        u.textIds.push(t.id);
        const tb = getTextVisualBounds(t);
        if (tb.minX < u.minX) u.minX = tb.minX;
        if (tb.minY < u.minY) u.minY = tb.minY;
        if (tb.maxX > u.maxX) u.maxX = tb.maxX;
        if (tb.maxY > u.maxY) u.maxY = tb.maxY;
        if (
          typeof tb.opticalCy === 'number' &&
          u.textIds.length === 1 &&
          u.strokeIds.length === 0 &&
          u.imageIds.length === 0
        ) {
          u.opticalCy = tb.opticalCy;
        } else {
          u.opticalCy = undefined;
        }
      }

      const selReactionSet = new Set<string>(selectedReactionSimIds || []);
      if (selReactionSet.size > 0) {
        for (const aSim of activePage.atomSims || []) {
          if (!selReactionSet.has(aSim.id) || !aSim.showReactionEquation) continue;
          const u = ensureUnit(`rx:${aSim.id}`);
          u.reactionSimIds.push(aSim.id);
          const hitRc = atomOverlayHitRef?.current?.reactionCards?.find(
            (rc: any) => rc.simId === aSim.id
          );
          if (hitRc) {
            u.minX = Math.min(u.minX, hitRc.x);
            u.minY = Math.min(u.minY, hitRc.y);
            u.maxX = Math.max(u.maxX, hitRc.x + hitRc.w);
            u.maxY = Math.max(u.maxY, hitRc.y + hitRc.h);
          } else {
            const rScale = Math.max(0.55, Math.min(3.0, aSim.reactionScale || 1));
            const cx = aSim.reactionBarX ?? 360;
            const topY = aSim.reactionBarY ?? 120;
            const halfW = 70 * rScale;
            u.minX = Math.min(u.minX, cx - halfW);
            u.minY = Math.min(u.minY, topY);
            u.maxX = Math.max(u.maxX, cx + halfW);
            u.maxY = Math.max(u.maxY, topY + 34 * rScale);
          }
        }
      }

      const units = Array.from(unitMap.values()).filter(
        (u) => Number.isFinite(u.minX) && Number.isFinite(u.minY)
      );
      for (const u of units) {
        u.cx = (u.minX + u.maxX) / 2;
        u.cy = (u.minY + u.maxY) / 2;
      }

      if (units.length < 2) {
        showToast('ℹ️ Επίλεξε τουλάχιστον 2 αντικείμενα (με Λάσο ή Shift+Click) για στοίχιση!');
        return;
      }

      if ((mode === 'distribute-x' || mode === 'distribute-y') && units.length < 3) {
        showToast('ℹ️ Για ισότιμη κατανομή (Distribute) επίλεξε τουλάχιστον 3 αντικείμενα!');
        return;
      }

      let overallMinX = Infinity;
      let overallMinY = Infinity;
      let overallMaxX = -Infinity;
      let overallMaxY = -Infinity;
      for (const u of units) {
        if (u.minX < overallMinX) overallMinX = u.minX;
        if (u.minY < overallMinY) overallMinY = u.minY;
        if (u.maxX > overallMaxX) overallMaxX = u.maxX;
        if (u.maxY > overallMaxY) overallMaxY = u.maxY;
      }
      let overallCx = (overallMinX + overallMaxX) / 2;
      let overallCy = (overallMinY + overallMaxY) / 2;

      // When centering a Text box with a Shape/Image (e.g. a number "2" and a circle),
      // anchor the center to the Shape/Image so the shape stays stationary on the grid and the text snaps into its exact center!
      const shapeOrImgUnits = units.filter((u) => u.strokeIds.length > 0 || u.imageIds.length > 0);
      const pureTextUnits = units.filter(
        (u) => u.textIds.length > 0 && u.strokeIds.length === 0 && u.imageIds.length === 0
      );
      if (shapeOrImgUnits.length === 1 && pureTextUnits.length >= 1) {
        overallCx = shapeOrImgUnits[0].cx;
        overallCy = shapeOrImgUnits[0].cy;
      }

      const deltaByStrokeId = new Map<string, { dx: number; dy: number }>();
      const deltaByImageId = new Map<string, { dx: number; dy: number }>();
      const deltaByTextId = new Map<string, { dx: number; dy: number }>();
      const deltaByReactionSimId = new Map<string, { dx: number; dy: number }>();

      const assignDelta = (u: AlignUnit, dx: number, dy: number) => {
        for (const sid of u.strokeIds) deltaByStrokeId.set(sid, { dx, dy });
        for (const iid of u.imageIds) deltaByImageId.set(iid, { dx, dy });
        for (const tid of u.textIds) deltaByTextId.set(tid, { dx, dy });
        for (const rid of u.reactionSimIds) deltaByReactionSimId.set(rid, { dx, dy });
      };

      if (mode === 'distribute-x') {
        const sorted = [...units].sort((a, b) => a.cx - b.cx);
        const firstCx = sorted[0].cx;
        const lastCx = sorted[sorted.length - 1].cx;
        const step = (lastCx - firstCx) / (sorted.length - 1);
        sorted.forEach((u, idx) => {
          const targetCx = firstCx + idx * step;
          assignDelta(u, targetCx - u.cx, 0);
        });
      } else if (mode === 'distribute-y') {
        const sorted = [...units].sort((a, b) => a.cy - b.cy);
        const firstCy = sorted[0].cy;
        const lastCy = sorted[sorted.length - 1].cy;
        const step = (lastCy - firstCy) / (sorted.length - 1);
        sorted.forEach((u, idx) => {
          const targetCy = firstCy + idx * step;
          assignDelta(u, 0, targetCy - u.cy);
        });
      } else {
        for (const u of units) {
          let dx = 0;
          let dy = 0;
          if (mode === 'left') dx = overallMinX - u.minX;
          else if (mode === 'center-x') dx = overallCx - u.cx;
          else if (mode === 'right') dx = overallMaxX - u.maxX;
          else if (mode === 'top') dy = overallMinY - u.minY;
          else if (mode === 'center-y') dy = overallCy - (u.opticalCy ?? u.cy);
          else if (mode === 'bottom') dy = overallMaxY - u.maxY;
          else if (mode === 'center-both') {
            dx = overallCx - u.cx;
            dy = overallCy - (u.opticalCy ?? u.cy);
          }
          assignDelta(u, dx, dy);
        }
      }

      if (suppressNextUndoRecordRef) {
        suppressNextUndoRecordRef.current = false;
      }
      updateActivePage((page) => ({
        ...page,
        strokes: page.strokes.map((s) => {
          const d = deltaByStrokeId.get(s.id);
          if (!d || (Math.abs(d.dx) < 0.01 && Math.abs(d.dy) < 0.01)) return s;
          return {
            ...s,
            points: s.points.map((p) => ({
              ...p,
              x: p.x + d.dx,
              y: p.y + d.dy,
              cx: p.cx !== undefined ? p.cx + d.dx : undefined,
              cy: p.cy !== undefined ? p.cy + d.dy : undefined,
            })),
          };
        }),
        images: (page.images || []).map((im) => {
          const d = deltaByImageId.get(im.id);
          if (!d || (Math.abs(d.dx) < 0.01 && Math.abs(d.dy) < 0.01)) return im;
          return {
            ...im,
            x: im.x + d.dx,
            y: im.y + d.dy,
          };
        }),
        texts: (page.texts || []).map((t) => {
          const d = deltaByTextId.get(t.id);
          if (!d || (Math.abs(d.dx) < 0.01 && Math.abs(d.dy) < 0.01)) return t;
          return {
            ...t,
            x: t.x + d.dx,
            y: t.y + d.dy,
          };
        }),
        ...(deltaByReactionSimId.size > 0
          ? {
              atomSims: (page.atomSims || []).map((aSim) => {
                const d = deltaByReactionSimId.get(aSim.id);
                if (!d || (Math.abs(d.dx) < 0.01 && Math.abs(d.dy) < 0.01)) return aSim;
                const hitRc = atomOverlayHitRef?.current?.reactionCards?.find(
                  (rc: any) => rc.simId === aSim.id
                );
                const baseX = aSim.reactionBarX ?? (hitRc ? hitRc.x + hitRc.w / 2 : 360);
                const baseY = aSim.reactionBarY ?? (hitRc ? hitRc.y : 120);
                return {
                  ...aSim,
                  reactionBarX: baseX + d.dx,
                  reactionBarY: baseY + d.dy,
                };
              }),
            }
          : {}),
      }), true);

      const labelMap: Record<typeof mode, string> = {
        left: '┣ Στοίχιση Αριστερά',
        'center-x': '╂ Κεντράρισμα Οριζόντια (X)',
        right: '┫ Στοίχιση Δεξιά',
        top: '┳ Στοίχιση Πάνω',
        'center-y': '╋ Κεντράρισμα Κατακόρυφα (Y)',
        bottom: '┻ Στοίχιση Κάτω',
        'center-both': '🎯 Απόλυτο Κεντράρισμα (X & Y)',
        'distribute-x': '↔ Ισότιμη Κατανομή Οριζόντια',
        'distribute-y': '↕ Ισότιμη Κατανομή Κατακόρυφα',
      };
      showToast(`${labelMap[mode]} (${units.length} αντικείμενα)!`);
    };

  return handleAlignSelected;
}

export interface createApplyTightLassoCropToImageCtx {
  activeNotebook: Notebook;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createApplyTightLassoCropToImage(fnCtx: createApplyTightLassoCropToImageCtx) {
  const {
    activeNotebook,
    imageElementsCacheRef,
    triggerSmartAutoTagsForNotebook,
    updateActivePage
  } = fnCtx;

  const applyTightLassoCropToImage = (imgObj: ImageObject, poly: { x: number; y: number }[], isMagnetic = false) => {
      const relPoly = poly.map((p) => ({
        x: Math.max(0, Math.min(imgObj.width, p.x - imgObj.x)),
        y: Math.max(0, Math.min(imgObj.height, p.y - imgObj.y)),
      }));
      let minRelX = Infinity,
        minRelY = Infinity,
        maxRelX = -Infinity,
        maxRelY = -Infinity;
      for (const rp of relPoly) {
        if (rp.x < minRelX) minRelX = rp.x;
        if (rp.y < minRelY) minRelY = rp.y;
        if (rp.x > maxRelX) maxRelX = rp.x;
        if (rp.y > maxRelY) maxRelY = rp.y;
      }
      minRelX = Math.max(0, Math.floor(minRelX));
      minRelY = Math.max(0, Math.floor(minRelY));
      maxRelX = Math.min(imgObj.width, Math.ceil(maxRelX));
      maxRelY = Math.min(imgObj.height, Math.ceil(maxRelY));

      const cropW = Math.max(16, maxRelX - minRelX);
      const cropH = Math.max(16, maxRelY - minRelY);
      const shiftedPoly = relPoly.map((rp) => ({
        x: rp.x - minRelX,
        y: rp.y - minRelY,
      }));

      const cachedEl = imageElementsCacheRef.current.get(imgObj.dataUrl);
      if (cachedEl && cachedEl.complete && cachedEl.naturalWidth > 0 && cachedEl.naturalHeight > 0) {
        const rawScaleX = cachedEl.naturalWidth / Math.max(1, imgObj.width);
        const rawScaleY = cachedEl.naturalHeight / Math.max(1, imgObj.height);
        const maxCropScale = Math.min(2.0, 880 / Math.max(1, cropW, cropH));
        const scaleX = Math.min(rawScaleX, Math.max(1.15, maxCropScale));
        const scaleY = Math.min(rawScaleY, Math.max(1.15, maxCropScale));
        const natCropW = Math.max(16, Math.round(cropW * scaleX));
        const natCropH = Math.max(16, Math.round(cropH * scaleY));

        const offCanvas = document.createElement('canvas');
        offCanvas.width = natCropW;
        offCanvas.height = natCropH;
        const offCtx = offCanvas.getContext('2d');
        if (offCtx && shiftedPoly.length >= 3) {
          offCtx.save();
          offCtx.beginPath();
          offCtx.moveTo(shiftedPoly[0].x * scaleX, shiftedPoly[0].y * scaleY);
          for (let i = 1; i < shiftedPoly.length; i++) {
            offCtx.lineTo(shiftedPoly[i].x * scaleX, shiftedPoly[i].y * scaleY);
          }
          offCtx.closePath();
          offCtx.clip();

          if (imgObj.clipPolygon && imgObj.clipPolygon.length >= 3) {
            offCtx.beginPath();
            offCtx.moveTo(
              (imgObj.clipPolygon[0].x - minRelX) * scaleX,
              (imgObj.clipPolygon[0].y - minRelY) * scaleY
            );
            for (let i = 1; i < imgObj.clipPolygon.length; i++) {
              offCtx.lineTo(
                (imgObj.clipPolygon[i].x - minRelX) * scaleX,
                (imgObj.clipPolygon[i].y - minRelY) * scaleY
              );
            }
            offCtx.closePath();
            offCtx.clip();
          }

          offCtx.drawImage(
            cachedEl,
            -minRelX * scaleX,
            -minRelY * scaleY,
            imgObj.width * scaleX,
            imgObj.height * scaleY
          );
          offCtx.restore();

          try {
            let finalCanvas = offCanvas;
            let finalX = imgObj.x + minRelX;
            let finalY = imgObj.y + minRelY;
            let finalW = cropW;
            let finalH = cropH;
            let finalNatW = natCropW;
            let finalNatH = natCropH;

            // Magnetic Shrink-Wrap + Outer Paper/Chalkboard Background Trim:
            // 1. In Magnetic mode, flood-fill inward from the clipped boundary to strip any paper-white or chalkboard-black halo
            // 2. In both modes, shrink-wrap the bounding box tightly to non-transparent pixels inside the crop!
            const imgData = offCtx.getImageData(0, 0, natCropW, natCropH);
            const data = imgData.data;

            if (isMagnetic) {
              const visited = new Uint8Array(natCropW * natCropH);
              const queue = new Int32Array(natCropW * natCropH);
              let qHead = 0;
              let qTail = 0;

              const isPaperBgPixel = (idx4: number) => {
                const a = data[idx4 + 3];
                if (a < 20) return true;
                const r = data[idx4];
                const g = data[idx4 + 1];
                const b = data[idx4 + 2];
                const isLightPaper = r > 234 && g > 234 && b > 230 && Math.max(r, g, b) - Math.min(r, g, b) < 18;
                const isDarkChalkboard = r < 24 && g < 24 && b < 28 && Math.max(r, g, b) - Math.min(r, g, b) < 14;
                return isLightPaper || isDarkChalkboard;
              };

              // Seed flood-fill from all transparent or border pixels along the polygon perimeter
              for (let y = 0; y < natCropH; y++) {
                for (let x = 0; x < natCropW; x++) {
                  const pIdx = y * natCropW + x;
                  const idx4 = pIdx * 4;
                  const onBorder = x === 0 || y === 0 || x === natCropW - 1 || y === natCropH - 1;
                  if (data[idx4 + 3] === 0 || (onBorder && isPaperBgPixel(idx4))) {
                    visited[pIdx] = 1;
                    queue[qTail++] = pIdx;
                  }
                }
              }

              while (qHead < qTail) {
                const curr = queue[qHead++];
                const cx = curr % natCropW;
                const cy = (curr / natCropW) | 0;
                const neighbors = [
                  cx > 0 ? curr - 1 : -1,
                  cx < natCropW - 1 ? curr + 1 : -1,
                  cy > 0 ? curr - natCropW : -1,
                  cy < natCropH - 1 ? curr + natCropW : -1,
                ];
                for (let n = 0; n < 4; n++) {
                  const nbIdx = neighbors[n];
                  if (nbIdx < 0 || visited[nbIdx]) continue;
                  const nb4 = nbIdx * 4;
                  if (isPaperBgPixel(nb4)) {
                    visited[nbIdx] = 1;
                    data[nb4 + 3] = 0;
                    queue[qTail++] = nbIdx;
                  }
                }
              }
              offCtx.putImageData(imgData, 0, 0);
            }

            // Find tight non-transparent pixel bounds (alpha > 16)
            let minPxX = natCropW,
              minPxY = natCropH,
              maxPxX = -1,
              maxPxY = -1;
            for (let y = 0; y < natCropH; y++) {
              for (let x = 0; x < natCropW; x++) {
                if (data[(y * natCropW + x) * 4 + 3] > 16) {
                  if (x < minPxX) minPxX = x;
                  if (y < minPxY) minPxY = y;
                  if (x > maxPxX) maxPxX = x;
                  if (y > maxPxY) maxPxY = y;
                }
              }
            }

            if (maxPxX >= minPxX && maxPxY >= minPxY) {
              const padPx = 2;
              minPxX = Math.max(0, minPxX - padPx);
              minPxY = Math.max(0, minPxY - padPx);
              maxPxX = Math.min(natCropW - 1, maxPxX + padPx);
              maxPxY = Math.min(natCropH - 1, maxPxY + padPx);
              const tightNatW = Math.max(12, maxPxX - minPxX + 1);
              const tightNatH = Math.max(12, maxPxY - minPxY + 1);

              if (tightNatW < natCropW || tightNatH < natCropH) {
                const trimCanvas = document.createElement('canvas');
                trimCanvas.width = tightNatW;
                trimCanvas.height = tightNatH;
                const trimCtx = trimCanvas.getContext('2d');
                if (trimCtx) {
                  trimCtx.drawImage(
                    offCanvas,
                    minPxX,
                    minPxY,
                    tightNatW,
                    tightNatH,
                    0,
                    0,
                    tightNatW,
                    tightNatH
                  );
                  finalCanvas = trimCanvas;
                  finalX = imgObj.x + minRelX + minPxX / scaleX;
                  finalY = imgObj.y + minRelY + minPxY / scaleY;
                  finalW = Math.max(16, tightNatW / scaleX);
                  finalH = Math.max(16, tightNatH / scaleY);
                  finalNatW = tightNatW;
                  finalNatH = tightNatH;
                }
              }
            }

            const croppedDataUrl = encodeCanvasOptimizedDataUrl(finalCanvas);
            const preloaded = new Image();
            preloaded.src = croppedDataUrl;
            imageElementsCacheRef.current.set(croppedDataUrl, preloaded);

            updateActivePage((page) => ({
              ...page,
              images: page.images.map((im) =>
                im.id === imgObj.id
                  ? {
                      ...im,
                      x: Math.round(finalX),
                      y: Math.round(finalY),
                      width: Math.round(finalW),
                      height: Math.round(finalH),
                      naturalWidth: finalNatW,
                      naturalHeight: finalNatH,
                      dataUrl: croppedDataUrl,
                      originalDataUrl: croppedDataUrl,
                      transparentBg: false,
                      clipPolygon: undefined,
                    }
                  : im
              ),
            }));
            if ((activeNotebook.tags?.length || 0) < 4) {
              void triggerSmartAutoTagsForNotebook(activeNotebook, [croppedDataUrl], true);
            }
            return;
          } catch {
            // Fall through to tight bounding-box clipPolygon if canvas is tainted
          }
        }
      }

      updateActivePage((page) => ({
        ...page,
        images: page.images.map((im) =>
          im.id === imgObj.id
            ? {
                ...im,
                x: Math.round(imgObj.x + minRelX),
                y: Math.round(imgObj.y + minRelY),
                width: Math.round(cropW),
                height: Math.round(cropH),
                clipPolygon: shiftedPoly,
              }
            : im
        ),
      }));
    };

  return applyTightLassoCropToImage;
}

export interface createApplySideEdgeCropToImageCtx {
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createApplySideEdgeCropToImage(fnCtx: createApplySideEdgeCropToImageCtx) {
  const {
    imageElementsCacheRef,
    showToast,
    updateActivePage
  } = fnCtx;

  const applySideEdgeCropToImage = (imgObj: ImageObject, edge: 'top' | 'right' | 'bottom' | 'left', insetPx: number) => {
      const clampedInset = Math.round(
        Math.max(
          0,
          Math.min(
            edge === 'left' || edge === 'right' ? imgObj.width - 24 : imgObj.height - 24,
            insetPx
          )
        )
      );
      if (clampedInset < 4) return;

      const minRelX = edge === 'left' ? clampedInset : 0;
      const minRelY = edge === 'top' ? clampedInset : 0;
      const cropW = Math.max(20, imgObj.width - (edge === 'left' || edge === 'right' ? clampedInset : 0));
      const cropH = Math.max(20, imgObj.height - (edge === 'top' || edge === 'bottom' ? clampedInset : 0));

      // Compute new world (x, y) accounting for image rotation so the remaining part stays anchored in place!
      const fAngle = ((imgObj.rotation || 0) * Math.PI) / 180;
      const cosF = Math.cos(fAngle);
      const sinF = Math.sin(fAngle);
      const localShiftX = edge === 'left' ? clampedInset / 2 : edge === 'right' ? -clampedInset / 2 : 0;
      const localShiftY = edge === 'top' ? clampedInset / 2 : edge === 'bottom' ? -clampedInset / 2 : 0;
      const oldCx = imgObj.x + imgObj.width / 2;
      const oldCy = imgObj.y + imgObj.height / 2;
      const nextCx = oldCx + localShiftX * cosF - localShiftY * sinF;
      const nextCy = oldCy + localShiftX * sinF + localShiftY * cosF;
      const nextX = Math.round(nextCx - cropW / 2);
      const nextY = Math.round(nextCy - cropH / 2);

      const cachedEl = imageElementsCacheRef.current.get(imgObj.dataUrl);
      if (cachedEl && cachedEl.complete && cachedEl.naturalWidth > 0 && cachedEl.naturalHeight > 0) {
        const rawScaleX = cachedEl.naturalWidth / Math.max(1, imgObj.width);
        const rawScaleY = cachedEl.naturalHeight / Math.max(1, imgObj.height);
        const maxCropScale = Math.min(2.0, 950 / Math.max(1, cropW, cropH));
        const scaleX = Math.min(rawScaleX, Math.max(1.15, maxCropScale));
        const scaleY = Math.min(rawScaleY, Math.max(1.15, maxCropScale));
        const natCropW = Math.max(16, Math.round(cropW * scaleX));
        const natCropH = Math.max(16, Math.round(cropH * scaleY));

        const offCanvas = document.createElement('canvas');
        offCanvas.width = natCropW;
        offCanvas.height = natCropH;
        const offCtx = offCanvas.getContext('2d');
        if (offCtx) {
          offCtx.save();
          if (imgObj.clipPolygon && imgObj.clipPolygon.length >= 3) {
            offCtx.beginPath();
            offCtx.moveTo(
              (imgObj.clipPolygon[0].x - minRelX) * scaleX,
              (imgObj.clipPolygon[0].y - minRelY) * scaleY
            );
            for (let i = 1; i < imgObj.clipPolygon.length; i++) {
              offCtx.lineTo(
                (imgObj.clipPolygon[i].x - minRelX) * scaleX,
                (imgObj.clipPolygon[i].y - minRelY) * scaleY
              );
            }
            offCtx.closePath();
            offCtx.clip();
          }
          offCtx.drawImage(
            cachedEl,
            -minRelX * scaleX,
            -minRelY * scaleY,
            imgObj.width * scaleX,
            imgObj.height * scaleY
          );
          offCtx.restore();

          try {
            const croppedDataUrl = encodeCanvasOptimizedDataUrl(offCanvas);
            const preloaded = new Image();
            preloaded.src = croppedDataUrl;
            imageElementsCacheRef.current.set(croppedDataUrl, preloaded);

            updateActivePage(
              (page) => ({
                ...page,
                images: page.images.map((im) =>
                  im.id === imgObj.id
                    ? {
                        ...im,
                        x: nextX,
                        y: nextY,
                        width: Math.round(cropW),
                        height: Math.round(cropH),
                        naturalWidth: natCropW,
                        naturalHeight: natCropH,
                        dataUrl: croppedDataUrl,
                        originalDataUrl: croppedDataUrl,
                        transparentBg: false,
                        clipPolygon: undefined,
                      }
                    : im
                ),
              }),
              false
            );
            showToast(`✂️ Κόπηκε η πλευρά (${Math.round(cropW)}×${Math.round(cropH)}px)!`);
            return;
          } catch {
            // Fall through to clipPolygon if canvas is tainted
          }
        }
      }

      const rectPoly = [
        { x: 0, y: 0 },
        { x: cropW, y: 0 },
        { x: cropW, y: cropH },
        { x: 0, y: cropH },
      ];
      updateActivePage(
        (page) => ({
          ...page,
          images: page.images.map((im) =>
            im.id === imgObj.id
              ? {
                  ...im,
                  x: nextX,
                  y: nextY,
                  width: Math.round(cropW),
                  height: Math.round(cropH),
                  clipPolygon: rectPoly,
                }
              : im
          ),
        }),
        false
      );
      showToast(`✂️ Κόπηκε η πλευρά (${Math.round(cropW)}×${Math.round(cropH)}px)!`);
    };

  return applySideEdgeCropToImage;
}

export interface createPasteFromInternalClipboardCtx {
  activePage: NotePage;
  setSelectedImageIds: React.Dispatch<React.SetStateAction<string[]>>;
  setSelectedLassoTextIds: React.Dispatch<React.SetStateAction<string[]>>;
  setSelectedStrokeIds: React.Dispatch<React.SetStateAction<string[]>>;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createPasteFromInternalClipboard(fnCtx: createPasteFromInternalClipboardCtx) {
  const {
    activeLayerId,
    activePage,
    getNextPageZOrder,
    heatSim,
    internalClipboardRef,
    lastLassoEmptyTapPtRef,
    setActiveNodeStrokeId,
    setActiveTool,
    setSelectedImageId,
    setSelectedImageIds,
    setSelectedLassoTextIds,
    setSelectedStrokeIds,
    setSelectedTextId,
    showToast,
    updateActivePage
  } = fnCtx;

  const pasteFromInternalClipboard = (overrideLayerId?: string): boolean => {
    if (!internalClipboardRef.current) {
      const restored = loadPersistedInternalClipboardSnapshot();
      if (restored) {
        internalClipboardRef.current = restored;
      } else {
        return false;
      }
    }

    // 0. Heat & Thermodynamics simulation apparatus clipboard
    if (
      internalClipboardRef.current.heatObjects &&
      internalClipboardRef.current.heatObjects.length > 0
    ) {
      const tapPt = lastLassoEmptyTapPtRef.current;
      const targetPos = tapPt ? { x: tapPt.x, y: tapPt.y } : undefined;
      const pastedIds = heatSim.handlePasteObjects(
        internalClipboardRef.current.heatObjects,
        targetPos
      );
      if (tapPt) {
        lastLassoEmptyTapPtRef.current = { x: tapPt.x + 26, y: tapPt.y + 26 };
      }
      if (internalClipboardRef.current.wasCut) {
        internalClipboardRef.current = {
          ...internalClipboardRef.current,
          wasCut: false,
        };
      }
      const label =
        pastedIds.length === 1
          ? 'αντικειμένου εργαστηρίου'
          : `${pastedIds.length} αντικειμένων εργαστηρίου`;
      showToast(`📥 Επικόλληση (${label})! (Cmd+V)`);
      return true;
    }

    const {
      strokes: copiedStrokes,
      image: copiedImg,
      images: copiedImages,
      text: copiedTxt,
      texts: copiedTexts,
      wasCut,
    } = internalClipboardRef.current;
    const effectiveCopiedImgs =
      copiedImages && copiedImages.length > 0
        ? copiedImages
        : copiedImg
        ? [copiedImg]
        : [];
    const tapPt = lastLassoEmptyTapPtRef.current;
    const desiredLayerId =
      typeof overrideLayerId === 'string' && overrideLayerId ? overrideLayerId : activeLayerId;
    const targetLayerObj =
      activePage.layers.find((l) => l.id === desiredLayerId) || activePage.layers[0];
    const targetLayerId = targetLayerObj?.id || desiredLayerId;
    const targetLayerName = targetLayerObj?.name || 'Ενεργό Layer';

    if (
      effectiveCopiedImgs.length === 1 &&
      copiedStrokes.length === 0 &&
      !(copiedTexts && copiedTexts.length > 0)
    ) {
      const srcImg = effectiveCopiedImgs[0];
      const keepExactSpot = Boolean(wasCut) || srcImg.layerId !== targetLayerId;
      const targetX = tapPt
        ? Math.round(tapPt.x - srcImg.width / 2)
        : keepExactSpot
        ? srcImg.x
        : srcImg.x + 28;
      const targetY = tapPt
        ? Math.round(tapPt.y - srcImg.height / 2)
        : keepExactSpot
        ? srcImg.y
        : srcImg.y + 28;
      if (tapPt) {
        lastLassoEmptyTapPtRef.current = { x: tapPt.x + 26, y: tapPt.y + 26 };
      }
      const newImg: ImageObject = {
        ...structuredClone(srcImg),
        id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        x: targetX,
        y: targetY,
        layerId: targetLayerId,
      };
      internalClipboardRef.current = {
        ...internalClipboardRef.current,
        image: structuredClone(newImg),
        images: [structuredClone(newImg)],
        wasCut: false,
      };
      updateActivePage((page) => ({
        ...page,
        images: [...(page.images || []), { ...newImg, zOrder: getNextPageZOrder(page) }],
      }));
      setSelectedImageId(newImg.id);
      setSelectedImageIds([newImg.id]);
      setSelectedStrokeIds([]);
      setSelectedLassoTextIds([]);
      setActiveNodeStrokeId(null);
      setSelectedTextId(null);
      setActiveTool('lasso');
      showToast(`📥 Επικόλληση εικόνας στο "${targetLayerName}"!`);
      return true;
    }

    if (
      copiedStrokes.length > 0 ||
      effectiveCopiedImgs.length > 0 ||
      (copiedTexts && copiedTexts.length > 0)
    ) {
      const allOnDifferentLayer =
        copiedStrokes.every((s: any) => s.layerId !== targetLayerId) &&
        effectiveCopiedImgs.every((im: any) => im.layerId !== targetLayerId) &&
        (copiedTexts || []).every((t: any) => t.layerId !== targetLayerId);
      const keepExactSpot = Boolean(wasCut) || allOnDifferentLayer;
      let dx = keepExactSpot ? 0 : 26;
      let dy = keepExactSpot ? 0 : 26;
      if (tapPt) {
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        for (const s of copiedStrokes) {
          for (const p of s.points) {
            if (p.x < minX) minX = p.x;
            if (p.y < minY) minY = p.y;
            if (p.x > maxX) maxX = p.x;
            if (p.y > maxY) maxY = p.y;
          }
        }
        for (const im of effectiveCopiedImgs) {
          if (im.x < minX) minX = im.x;
          if (im.y < minY) minY = im.y;
          if (im.x + im.width > maxX) maxX = im.x + im.width;
          if (im.y + im.height > maxY) maxY = im.y + im.height;
        }
        for (const t of copiedTexts || []) {
          if (t.x < minX) minX = t.x;
          if (t.y < minY) minY = t.y;
          if (t.x + 36 > maxX) maxX = t.x + 36;
          if (t.y + 28 > maxY) maxY = t.y + 28;
        }
        if (Number.isFinite(minX) && Number.isFinite(minY)) {
          dx = tapPt.x - (minX + maxX) / 2;
          dy = tapPt.y - (minY + maxY) / 2;
        }
        lastLassoEmptyTapPtRef.current = { x: tapPt.x + 26, y: tapPt.y + 26 };
      }
      const hasGrp =
        copiedStrokes.some((s: any) => s.groupId) ||
        effectiveCopiedImgs.some((im: any) => im.groupId) ||
        (copiedTexts || []).some((t: any) => t.groupId);
      const isMathGraphGrp =
        copiedStrokes.length > 0 &&
        copiedStrokes.every((s: any) => s.groupId?.startsWith('math-graph-grp-'));
      const newGroupId = hasGrp
        ? `${isMathGraphGrp ? 'math-graph-grp' : 'grp'}-${Date.now()}`
        : undefined;
      const pastedImgs = effectiveCopiedImgs.map((im: any) => ({
        ...structuredClone(im),
        id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        groupId: im.groupId ? newGroupId : undefined,
        x: Math.round(im.x + dx),
        y: Math.round(im.y + dy),
        layerId: targetLayerId,
      }));
      const pasted = copiedStrokes.map((s: any) => ({
        ...structuredClone(s),
        id: `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        groupId: s.groupId ? newGroupId : undefined,
        layerId: targetLayerId,
        attachedToWeightId: undefined,
        springSupport: undefined,
        points: s.points.map((p: any) => ({
          ...p,
          x: p.x + dx,
          y: p.y + dy,
          cx: p.cx !== undefined ? p.cx + dx : undefined,
          cy: p.cy !== undefined ? p.cy + dy : undefined,
        })),
      }));
      const pastedTxts = (copiedTexts || []).map((t: any) => ({
        ...structuredClone(t),
        id: `${t.id?.startsWith?.('math-graph-txt-') ? 'math-graph-txt-' : 'txt-'}${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        groupId: t.groupId ? newGroupId : undefined,
        layerId: targetLayerId,
        x: Math.round(t.x + dx),
        y: Math.round(t.y + dy),
      }));
      internalClipboardRef.current = {
        ...internalClipboardRef.current,
        strokes: structuredClone(pasted),
        image: pastedImgs[0] ? structuredClone(pastedImgs[0]) : undefined,
        images: pastedImgs.length > 0 ? structuredClone(pastedImgs) : undefined,
        texts: pastedTxts.length > 0 ? structuredClone(pastedTxts) : undefined,
        wasCut: false,
      };
      updateActivePage((page) => {
        const baseZ = getNextPageZOrder(page);
        return {
          ...page,
          images: [
            ...(page.images || []),
            ...pastedImgs.map((im: any, idx: any) => ({ ...im, zOrder: baseZ + idx })),
          ],
          strokes: [
            ...page.strokes,
            ...pasted.map((s: any, idx: any) => ({
              ...s,
              zOrder: baseZ + pastedImgs.length + idx,
            })),
          ],
          texts: [...(page.texts || []), ...pastedTxts],
        };
      });
      const pastedIds = pasted.map((s: any) => s.id);
      const pastedImgIds = pastedImgs.map((im: any) => im.id);
      const pastedTxtIds = pastedTxts.map((t: any) => t.id);
      setSelectedStrokeIds(pastedIds);
      setSelectedImageIds(pastedImgIds);
      setSelectedImageId(pastedImgIds[0] || null);
      setSelectedLassoTextIds(pastedTxtIds);
      setActiveNodeStrokeId(
        pastedIds.length === 1 && pastedImgIds.length === 0 && pastedTxtIds.length === 0
          ? pastedIds[0]
          : null
      );
      setSelectedTextId(null);
      setActiveTool('lasso');
      showToast(
        `📥 Επικόλληση (${pasted.length + pastedImgs.length + pastedTxts.length} αντικείμενα) στο "${targetLayerName}"!`
      );
      return true;
    }

    if (copiedTxt) {
      const keepExactSpot = Boolean(wasCut) || copiedTxt.layerId !== targetLayerId;
      const targetX = tapPt
        ? Math.round(tapPt.x - 40)
        : keepExactSpot
        ? copiedTxt.x
        : copiedTxt.x + 24;
      const targetY = tapPt
        ? Math.round(tapPt.y - 16)
        : keepExactSpot
        ? copiedTxt.y
        : copiedTxt.y + 24;
      if (tapPt) {
        lastLassoEmptyTapPtRef.current = { x: tapPt.x + 24, y: tapPt.y + 24 };
      }
      const newTxt: TextObject = {
        ...structuredClone(copiedTxt),
        id: `txt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        x: targetX,
        y: targetY,
        layerId: targetLayerId,
      };
      internalClipboardRef.current = {
        ...internalClipboardRef.current,
        text: structuredClone(newTxt),
        wasCut: false,
      };
      updateActivePage((page) => ({
        ...page,
        texts: [...(page.texts || []), newTxt],
      }));
      setSelectedTextId(newTxt.id);
      setSelectedStrokeIds([]);
      setSelectedImageId(null);
      setSelectedImageIds([]);
      showToast(`📥 Επικόλληση κειμένου στο "${targetLayerName}"!`);
      return true;
    }

    return false;
  };

  return pasteFromInternalClipboard;
}

export interface createToggleFillStyleToSelectionCtx {
  activePage: NotePage;
  selectedStrokeIds: string[];
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createToggleFillStyleToSelection(fnCtx: createToggleFillStyleToSelectionCtx) {
  const {
    activeNodeStrokeId,
    activePage,
    activeTool,
    editingTextId,
    fillColor,
    fillGradient,
    fillStyle,
    fillTransparency,
    lastCreatedShapeIdsRef,
    selectedStrokeIds,
    selectedTextId,
    setFillStyle,
    showToast,
    strokeColor,
    suppressNextUndoRecordRef,
    updateActivePage
  } = fnCtx;

  const toggleFillStyleToSelection = (showFeedbackToast = false) => {
      const baseIds =
        selectedStrokeIds.length > 0
          ? selectedStrokeIds
          : activeNodeStrokeId
          ? [activeNodeStrokeId]
          : activeTool === 'shape' && lastCreatedShapeIdsRef.current.length > 0
          ? lastCreatedShapeIdsRef.current
          : [];

      const baseSet = new Set(baseIds);
      const groupIds = new Set(
        activePage.strokes
          .filter((s) => baseSet.has(s.id) && s.groupId)
          .map((s) => s.groupId as string)
      );
      const targetStrokes = activePage.strokes.filter(
        (s) => baseSet.has(s.id) || (s.groupId && groupIds.has(s.groupId))
      );

      const targetTextId = selectedTextId || editingTextId;
      const targetTextObj = targetTextId
        ? (activePage.texts || []).find((t) => t.id === targetTextId)
        : undefined;

      if (targetStrokes.length === 0 && targetTextObj && targetTextObj.fontFamily === 'pop') {
        const currentlyFilled = targetTextObj.fillStyle !== 'none';
        const nextFill: FillStyleType = currentlyFilled ? 'none' : 'solid';
        setFillStyle(nextFill);
        suppressNextUndoRecordRef.current = false;
        updateActivePage(
          (page) => ({
            ...page,
            texts: (page.texts || []).map((t) =>
              t.id === targetTextObj.id
                ? {
                    ...t,
                    fillStyle: nextFill,
                    fillTransparency: t.fillTransparency ?? 0,
                  }
                : t
            ),
          }),
          true
        );
        if (showFeedbackToast) {
          showToast(nextFill !== 'none' ? 'Γεμάτο (Pop — F / Φ)' : 'Διάφανο (Μόνο περίγραμμα — F / Φ)');
        }
        return;
      }

      // Determine next fill state: if a fan or banner/icon group is selected, check its main fillable body; otherwise check targetStrokes
      const fanBladesInSelection = targetStrokes.filter((s) => s.shapeType === 'fan-blade');
      const bannerBodiesInSelection = targetStrokes.filter((s) => s.shapeType === 'banner-body');
      const currentlyFilled =
        fanBladesInSelection.length > 0
          ? fanBladesInSelection.some((s) => s.fillStyle && s.fillStyle !== 'none')
          : bannerBodiesInSelection.length > 0
          ? bannerBodiesInSelection.some((s) => s.fillStyle && s.fillStyle !== 'none')
          : targetStrokes.length > 0
          ? targetStrokes.some((s) => s.fillStyle && s.fillStyle !== 'none')
          : fillStyle !== 'none';
      const nextFill: FillStyleType = currentlyFilled ? 'none' : 'solid';
      setFillStyle(nextFill);

      if (targetStrokes.length > 0) {
        const canAnyFill = targetStrokes.some(
          (s) => s.isShape || isFreehandLoopClosed(s.points, true)
        );
        if (!canAnyFill && nextFill !== 'none') {
          showToast('ℹ️ Η γραμμή πρέπει να είναι κλειστή (να ενώνονται οι άκρες της) για να πάρει γέμισμα!');
          return;
        }
        updateActivePage((page) => ({
          ...page,
          strokes: page.strokes.map((s) => {
            if (!(baseSet.has(s.id) || (s.groupId && groupIds.has(s.groupId)))) return s;
            if (s.shapeType === 'fan') {
              // Never overwrite the soft grey circular background (#cbd5e1) or 2-point wire leads of a fan!
              if (s.points.length === 2) return s;
              return {
                ...s,
                fillStyle: 'solid',
                fillColor: '#cbd5e1',
                fillTransparency: 20,
              };
            }
            if (s.shapeType === 'fan-blade' || s.shapeType === 'fan-hub') {
              return {
                ...s,
                fillStyle: nextFill,
                fillColor: nextFill !== 'none' ? s.color : undefined,
                fillTransparency: 0,
              };
            }
            if (s.shapeType === 'ammeter-needle' || s.shapeType === 'voltmeter-needle') {
              if (s.points.length >= 3) {
                return {
                  ...s,
                  fillStyle: 'solid',
                  fillColor: s.color,
                  fillTransparency: 0,
                };
              }
              return s;
            }
            if (s.shapeType === 'banner-accent-solid') {
              return {
                ...s,
                fillStyle: 'solid',
                fillColor: s.color,
                fillTransparency: 0,
                fillGradient: 0,
              };
            }
            if (s.shapeType === 'banner-detail' || s.shapeType === 'banner-shade-soft' || s.shapeType === 'banner-accent-shade') {
              return s;
            }
            if (s.shapeType === 'banner-body') {
              return {
                ...s,
                color: '#111827',
                fillStyle: nextFill,
                fillColor: nextFill !== 'none' ? s.fillColor || fillColor || strokeColor || '#2563eb' : undefined,
                fillTransparency: s.fillTransparency ?? fillTransparency,
                fillGradient: s.fillGradient ?? fillGradient,
              };
            }
            if (s.isShape || isFreehandLoopClosed(s.points, true)) {
              return {
                ...s,
                fillStyle: nextFill,
                fillColor: nextFill !== 'none' ? s.color : undefined,
                fillTransparency: s.fillTransparency ?? fillTransparency,
                fillGradient: s.fillGradient ?? fillGradient,
              };
            }
            return s;
          }),
        }));
      }

      if (showFeedbackToast) {
        showToast(
          nextFill !== 'none'
            ? `Γεμάτο (${fillTransparency}% — F / Φ)`
            : 'Διάφανο (F / Φ)'
        );
      }
    };

  return toggleFillStyleToSelection;
}
