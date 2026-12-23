import React from "react";
import { ImageObject, StrokeObject, TextObject } from "../../types/note";
import { distance, get3DShapeSubPaths } from "../../utils/geometryAndAlgorithms";
import { expandWholeCircuitStrokeIds, isPointOnHeatObject, toggleSwitchStrokeGroup } from "../../simulations";
import type { NotePage } from "../../types/note";
import type { GravityGraphKey } from "../../simulations/modules/gravity/types";

export interface createFinalizeLassoSelectionCtx {
  activePage: NotePage;
  getStrokeBounds: (stroke: StrokeObject) => { minX: number; minY: number; maxX: number; maxY: number };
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

export function createFinalizeLassoSelection(ctx: createFinalizeLassoSelectionCtx) {
  const {
    activePage,
    activePointerIdRef,
    activePointerTypeRef,
    atomOverlayHitRef,
    clearActiveOverlay,
    getEffectiveTextBold,
    getEffectiveTextFontFamily,
    getEffectiveTextShadow,
    getStrokeBounds,
    getStrokeSamplePoints,
    getTextVisualBounds,
    heatSim,
    isDrawingRef,
    isPagePointOnTextGlyphs,
    isPointInPolygon,
    isPointNearSegment,
    isPointNearStroke,
    lassoAdditiveRef,
    lassoModeRef,
    lassoPolygonRef,
    lastLassoEmptyTapPtRef,
    pageHeight,
    pageWidth,
    pendulumPhysRef,
    selectedImageId,
    selectedImageIds,
    selectedLassoTextIds,
    selectedReactionSimIdRef,
    selectedReactionSimIds = [],
    selectedReactionSimIdsRef,
    selectedStrokeIds,
    setActiveNodeStrokeId,
    setEditingTextId,
    setSelectedImageId,
    setSelectedImageIds,
    setSelectedLassoTextIds,
    setSelectedReactionSimId,
    setSelectedReactionSimIds,
    setSelectedSpringGraphKey,
    setSelectedSpringGraphKeys,
    setSelectedGravityGraphKeys,
    setSelectedStrokeIds,
    setSelectedTextId,
    setShowToolSubBar,
    setStrokeColor,
    setTextAlign,
    setTextBold,
    setTextFontFamily,
    setTextFontSize,
    setTextShadow,
    shiftKeyPressedRef,
    showToast,
    springOverlayHitRef,
    gravityOverlayHitRef,
    updateActivePage
  } = ctx;

  const finalizeLassoSelection = (rawPoly: { x: number; y: number }[], eventShiftKey = false) => {
    clearActiveOverlay();
    const isAdditive = Boolean(
      eventShiftKey || lassoAdditiveRef.current || shiftKeyPressedRef.current
    );
    lassoAdditiveRef.current = false;
    lassoPolygonRef.current = [];
    isDrawingRef.current = false;
    activePointerIdRef.current = null;
    activePointerTypeRef.current = null;

    if (rawPoly.length === 0) return;

    const isRectMarquee = lassoModeRef.current === 'rect' && rawPoly.length >= 5;
    const poly = isRectMarquee ? rawPoly.slice(1, 5) : rawPoly;

    let pathLen = 0;
    for (let i = 1; i < poly.length; i++) {
      pathLen += distance(poly[i - 1], poly[i]);
    }
    if (isRectMarquee && poly.length === 4) {
      pathLen += distance(poly[3], poly[0]);
    }

    const imgList = activePage.images || [];
    const strokeList = activePage.strokes || [];
    const lockedLayers = new Set(activePage.layers.filter((l) => l.locked).map((l) => l.id));

    // Case 1: Quick Tap (< 16px movement) -> Select the top-most tapped shape/stroke, text, or image at poly[0]!
    if (pathLen < 16 || poly.length < 3) {
      setSelectedSpringGraphKey(null);
      const pt = poly[0];
      let topHitImg: { img: ImageObject; z: number } | null = null;
      for (let idx = 0; idx < imgList.length; idx++) {
        const im = imgList[idx];
        if (lockedLayers.has(im.layerId)) continue;
        if (pt.x >= im.x && pt.x <= im.x + im.width && pt.y >= im.y && pt.y <= im.y + im.height) {
          const z = im.zOrder ?? idx + 1;
          if (!topHitImg || z >= topHitImg.z) {
            topHitImg = { img: im, z };
          }
        }
      }

      const txtList = activePage.texts || [];
      let topHitTxt: TextObject | null = null;
      for (let idx = txtList.length - 1; idx >= 0; idx--) {
        const txt = txtList[idx];
        if (lockedLayers.has(txt.layerId)) continue;
        const isLiveMathGraphText =
          (txt.groupId?.startsWith('math-graph-grp-') || txt.id.startsWith('math-graph-txt-')) &&
          Boolean(txt.groupId && activePage.strokes.some((s) => s.groupId === txt.groupId));
        if (isLiveMathGraphText) continue;
        if (isPagePointOnTextGlyphs(pt, txt, 6)) {
          topHitTxt = txt;
          break;
        }
      }

      let topHitStroke: { stroke: StrokeObject; z: number } | null = null;
      // Pass 1: Strictly match actual drawn edges/curves so inner shapes inside larger shapes always win!
      for (let idx = 0; idx < strokeList.length; idx++) {
        const s = strokeList[idx];
        if (lockedLayers.has(s.layerId)) continue;
        if (isPointNearStroke(pt, s, 9, false)) {
          const z = s.zOrder ?? imgList.length + idx + 1;
          if (!topHitStroke || z >= topHitStroke.z) {
            topHitStroke = { stroke: s, z };
          }
        }
      }
      // Pass 2: Fallback to interior fill hit-testing only if no drawn curve/edge and no text glyph was directly touched
      if (!topHitStroke && !topHitTxt) {
        for (let idx = 0; idx < strokeList.length; idx++) {
          const s = strokeList[idx];
          if (lockedLayers.has(s.layerId)) continue;
          if (isPointNearStroke(pt, s, 9, true)) {
            const z = s.zOrder ?? imgList.length + idx + 1;
            if (!topHitStroke || z >= topHitStroke.z) {
              topHitStroke = { stroke: s, z };
            }
          }
        }
      }

      // Check if tapping near active pendulum bob or pivot point
      if (!topHitStroke && !topHitTxt) {
        for (const fs of activePage.forceSims || []) {
          if (fs.mode === 'pendulum') {
            const pState = pendulumPhysRef.current[fs.id];
            const ang = pState?.ang ?? fs.pendulumAngleRad ?? 0;
            const L = fs.rodLengthPx || 230;
            const bx = fs.originX + L * Math.sin(ang);
            const by = fs.originY + L * Math.cos(ang);
            if (distance(pt, { x: bx, y: by }) <= 25) {
              const bSt = strokeList.find((s) => s.id === fs.secondaryStrokeId);
              if (bSt) {
                topHitStroke = { stroke: bSt, z: 999999 };
                break;
              }
            } else if (distance(pt, { x: fs.originX, y: fs.originY }) <= 20) {
              const pSt = strokeList.find((s) => s.id === fs.primaryStrokeId);
              if (pSt) {
                topHitStroke = { stroke: pSt, z: 999999 };
                break;
              }
            }
          }
        }
      }

      const curImgIds =
        selectedImageIds.length > 0 ? selectedImageIds : selectedImageId ? [selectedImageId] : [];
      const curTxtIds = selectedLassoTextIds;
      const hasExistingSel =
        selectedStrokeIds.length > 0 || curImgIds.length > 0 || curTxtIds.length > 0;

      if (topHitTxt && !topHitStroke) {
        const grpId =
          topHitTxt.groupId && !topHitTxt.groupId.startsWith('math-graph-grp-')
            ? topHitTxt.groupId
            : undefined;
        const memberTextIds = grpId
          ? txtList.filter((t) => t.groupId === grpId).map((t) => t.id)
          : [topHitTxt.id];
        const memberStrokeIds = grpId
          ? strokeList.filter((s) => s.groupId === grpId).map((s) => s.id)
          : [];
        const memberImgIds = grpId
          ? imgList.filter((im) => im.groupId === grpId).map((im) => im.id)
          : [];

        if (isAdditive && hasExistingSel) {
          const allAlreadySelected =
            memberStrokeIds.every((id) => selectedStrokeIds.includes(id)) &&
            memberImgIds.every((id) => curImgIds.includes(id)) &&
            memberTextIds.every((id) => curTxtIds.includes(id));
          const canRemove =
            allAlreadySelected &&
            selectedStrokeIds.length + curImgIds.length + curTxtIds.length >
              memberStrokeIds.length + memberImgIds.length + memberTextIds.length;
          const nextStrokeIds = canRemove
            ? selectedStrokeIds.filter((id) => !memberStrokeIds.includes(id))
            : Array.from(new Set([...selectedStrokeIds, ...memberStrokeIds]));
          const nextImgIds = canRemove
            ? curImgIds.filter((id) => !memberImgIds.includes(id))
            : Array.from(new Set([...curImgIds, ...memberImgIds]));
          const nextTxtIds = canRemove
            ? curTxtIds.filter((id) => !memberTextIds.includes(id))
            : Array.from(new Set([...curTxtIds, ...memberTextIds]));

          setSelectedStrokeIds(nextStrokeIds);
          setSelectedImageIds(nextImgIds);
          setSelectedImageId(nextImgIds[0] || null);
          setSelectedLassoTextIds(nextTxtIds);
          setSelectedTextId(null);
          setEditingTextId(null);
          setActiveNodeStrokeId(null);
          setShowToolSubBar(true);
          const totalCount = nextStrokeIds.length + nextImgIds.length + nextTxtIds.length;
          showToast(
            canRemove
              ? `➖ Αφαιρέθηκε από την επιλογή (${totalCount} επιλεγμένα)`
              : `➕ Επιλέχθηκαν ${totalCount} αντικείμενα! Πάτησε «Group» (ή πλήκτρο G) για ομαδοποίηση.`
          );
          return;
        }

        if (grpId && memberStrokeIds.length + memberImgIds.length + memberTextIds.length >= 2) {
          setSelectedLassoTextIds(memberTextIds);
          setSelectedStrokeIds(memberStrokeIds);
          setSelectedImageIds(memberImgIds);
          setSelectedImageId(memberImgIds[0] || null);
          setSelectedTextId(null);
          setEditingTextId(null);
          setActiveNodeStrokeId(null);
          setShowToolSubBar(true);
          return;
        }

        setSelectedLassoTextIds([]);
        setSelectedStrokeIds([]);
        setSelectedImageIds([]);
        setSelectedImageId(null);
        setActiveNodeStrokeId(null);
        setSelectedTextId(topHitTxt.id);
        setTextFontSize(topHitTxt.fontSize);
        setTextBold(getEffectiveTextBold(topHitTxt));
        setTextShadow(getEffectiveTextShadow(topHitTxt));
        setTextFontFamily(getEffectiveTextFontFamily(topHitTxt));
        setTextAlign(topHitTxt.textAlign || 'left');
        setShowToolSubBar(true);
        return;
      }

      if (topHitStroke && (!topHitImg || topHitStroke.z >= topHitImg.z)) {
        const tappedStroke = topHitStroke.stroke;
        const grpId = tappedStroke.groupId;
        const matchedFs = (activePage.forceSims || []).find(
          (fs) =>
            fs.mode === 'pendulum' &&
            (fs.primaryStrokeId === tappedStroke.id ||
              fs.secondaryStrokeId === tappedStroke.id ||
              fs.supportStrokeId === tappedStroke.id)
        );
        let memberStrokeIds = grpId
          ? strokeList.filter((s) => s.groupId === grpId).map((s) => s.id)
          : [tappedStroke.id];
        if (!grpId && matchedFs) {
          const pIds = [
            matchedFs.primaryStrokeId,
            matchedFs.secondaryStrokeId,
            matchedFs.supportStrokeId,
          ].filter(Boolean) as string[];
          memberStrokeIds = Array.from(new Set([...memberStrokeIds, ...pIds]));
        }
        const memberImgIds = grpId
          ? imgList.filter((im) => im.groupId === grpId).map((im) => im.id)
          : [];
        const memberTextIds =
          grpId && !grpId.startsWith('math-graph-grp-')
            ? txtList.filter((t) => t.groupId === grpId).map((t) => t.id)
            : [];

        if (isAdditive && hasExistingSel) {
          const allAlreadySelected =
            memberStrokeIds.every((id) => selectedStrokeIds.includes(id)) &&
            memberImgIds.every((id) => curImgIds.includes(id)) &&
            memberTextIds.every((id) => curTxtIds.includes(id));
          const canRemove =
            allAlreadySelected &&
            selectedStrokeIds.length + curImgIds.length + curTxtIds.length >
              memberStrokeIds.length + memberImgIds.length + memberTextIds.length;
          const nextStrokeIds = canRemove
            ? selectedStrokeIds.filter((id) => !memberStrokeIds.includes(id))
            : Array.from(new Set([...selectedStrokeIds, ...memberStrokeIds]));
          const nextImgIds = canRemove
            ? curImgIds.filter((id) => !memberImgIds.includes(id))
            : Array.from(new Set([...curImgIds, ...memberImgIds]));
          const nextTxtIds = canRemove
            ? curTxtIds.filter((id) => !memberTextIds.includes(id))
            : Array.from(new Set([...curTxtIds, ...memberTextIds]));

          setSelectedStrokeIds(nextStrokeIds);
          setSelectedImageIds(nextImgIds);
          setSelectedImageId(nextImgIds[0] || null);
          setSelectedLassoTextIds(nextTxtIds);
          setSelectedTextId(null);
          setEditingTextId(null);
          setActiveNodeStrokeId(
            nextStrokeIds.length === 1 && nextImgIds.length === 0 && nextTxtIds.length === 0
              ? nextStrokeIds[0]
              : null
          );
          setShowToolSubBar(true);
          const totalCount = nextStrokeIds.length + nextImgIds.length + nextTxtIds.length;
          showToast(
            canRemove
              ? `➖ Αφαιρέθηκε από την επιλογή (${totalCount} επιλεγμένα)`
              : `➕ Επιλέχθηκαν ${totalCount} αντικείμενα! Πάτησε «Group» (ή πλήκτρο G) για ομαδοποίηση.`
          );
          return;
        }

        // If a math diagram (`math-graph-grp-...`) is ALREADY selected and the user taps directly on one of its curves (`-crv-`),
        // select ONLY that specific curve so its color or solid/dashed style can be changed independently!
        if (
          !isAdditive &&
          grpId?.startsWith('math-graph-grp-') &&
          tappedStroke.id.includes('-crv-') &&
          strokeList.some((s) => s.groupId === grpId && selectedStrokeIds.includes(s.id))
        ) {
          const fnMatch = tappedStroke.id.match(/-crv-fn(\d+)-/);
          const curveStrokeIds = fnMatch
            ? strokeList
                .filter((s) => s.groupId === grpId && s.id.includes(`-crv-fn${fnMatch[1]}-`))
                .map((s) => s.id)
            : [tappedStroke.id];
          setSelectedStrokeIds(curveStrokeIds);
          setSelectedImageIds([]);
          setSelectedImageId(null);
          setActiveNodeStrokeId(tappedStroke.id);
          setStrokeColor(tappedStroke.color);
          return;
        }

        setSelectedLassoTextIds(memberTextIds);
        setSelectedStrokeIds(memberStrokeIds);
        setSelectedImageIds(memberImgIds);
        setSelectedImageId(memberImgIds[0] || null);
        setActiveNodeStrokeId(
          memberImgIds.length === 0 && memberTextIds.length === 0 ? tappedStroke.id : null
        );
        setShowToolSubBar(true);
        if (
          tappedStroke.shapeType === 'switch-knob' ||
          tappedStroke.shapeType === 'switch-blade' ||
          tappedStroke.shapeType === 'switch'
        ) {
          const swKey = tappedStroke.groupId || tappedStroke.id;
          updateActivePage((page) => {
            const toggled = toggleSwitchStrokeGroup(page.strokes, swKey);
            const nextIds = toggled.strokes
              .filter((s) => (s.groupId || s.id) === swKey)
              .map((s) => s.id);
            setSelectedStrokeIds(nextIds);
            return { ...page, strokes: toggled.strokes };
          });
        }
        return;
      }

      if (topHitImg) {
        const tappedImg = topHitImg.img;
        const grpId = tappedImg.groupId;
        const memberImgIds = grpId
          ? imgList.filter((im) => im.groupId === grpId).map((im) => im.id)
          : [tappedImg.id];
        const memberStrokeIds = grpId
          ? strokeList.filter((s) => s.groupId === grpId).map((s) => s.id)
          : [];
        const memberTextIds =
          grpId && !grpId.startsWith('math-graph-grp-')
            ? txtList.filter((t) => t.groupId === grpId).map((t) => t.id)
            : [];

        if (isAdditive && hasExistingSel) {
          const allAlreadySelected =
            memberImgIds.every((id) => curImgIds.includes(id)) &&
            memberStrokeIds.every((id) => selectedStrokeIds.includes(id)) &&
            memberTextIds.every((id) => curTxtIds.includes(id));
          const canRemove =
            allAlreadySelected &&
            selectedStrokeIds.length + curImgIds.length + curTxtIds.length >
              memberStrokeIds.length + memberImgIds.length + memberTextIds.length;
          const nextImgIds = canRemove
            ? curImgIds.filter((id) => !memberImgIds.includes(id))
            : Array.from(new Set([...curImgIds, ...memberImgIds]));
          const nextStrokeIds = canRemove
            ? selectedStrokeIds.filter((id) => !memberStrokeIds.includes(id))
            : Array.from(new Set([...selectedStrokeIds, ...memberStrokeIds]));
          const nextTxtIds = canRemove
            ? curTxtIds.filter((id) => !memberTextIds.includes(id))
            : Array.from(new Set([...curTxtIds, ...memberTextIds]));

          setSelectedImageIds(nextImgIds);
          setSelectedImageId(nextImgIds[0] || null);
          setSelectedStrokeIds(nextStrokeIds);
          setSelectedLassoTextIds(nextTxtIds);
          setSelectedTextId(null);
          setEditingTextId(null);
          setActiveNodeStrokeId(null);
          setShowToolSubBar(true);
          const totalCount = nextStrokeIds.length + nextImgIds.length + nextTxtIds.length;
          showToast(
            canRemove
              ? `➖ Αφαιρέθηκε από την επιλογή (${totalCount} επιλεγμένα)`
              : `➕ Επιλέχθηκαν ${totalCount} αντικείμενα! Πάτησε «Group» (ή πλήκτρο G) για ομαδοποίηση.`
          );
          return;
        }

        setSelectedLassoTextIds(memberTextIds);
        setSelectedImageIds(memberImgIds);
        setSelectedImageId(memberImgIds[0] || null);
        setSelectedStrokeIds(memberStrokeIds);
        setActiveNodeStrokeId(null);
        setShowToolSubBar(true);
        return;
      }

      if (isAdditive && hasExistingSel) {
        return;
      }

      lastLassoEmptyTapPtRef.current = { x: pt.x, y: pt.y };
      setSelectedLassoTextIds([]);
      setSelectedImageIds([]);
      setSelectedImageId(null);
      setSelectedStrokeIds([]);
      setActiveNodeStrokeId(null);
      if (heatSim.activeHeatSim?.selectedObjectId || (heatSim.activeHeatSim?.selectedObjectIds && heatSim.activeHeatSim.selectedObjectIds.length > 0)) {
        heatSim.setSelectedObjectIds([]);
      }
      return;
    }

    // Case 2: Drawn Lasso Loop -> Select ALL shapes/strokes/groups AND ALL images inside or intersected by the loop!
    // Build a densely interpolated polygon perimeter (including closing segment back to poly[0]) so fast strokes never skip over objects
    const densePoly: { x: number; y: number }[] = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      densePoly.push(a);
      const segLen = distance(a, b);
      if (segLen > 10) {
        const steps = Math.min(24, Math.ceil(segLen / 10));
        for (let k = 1; k < steps; k++) {
          const t = k / steps;
          densePoly.push({
            x: a.x + (b.x - a.x) * t,
            y: a.y + (b.y - a.y) * t,
          });
        }
      }
    }

    const directMatchedStrokes = strokeList.filter((s) => {
      if (lockedLayers.has(s.layerId)) return false;
      if (
        s.shapeType === 'cuboid' ||
        s.shapeType === 'cylinder' ||
        s.shapeType === 'sphere' ||
        s.shapeType === 'pyramid'
      ) {
        const subPaths = get3DShapeSubPaths(s);
        if (subPaths.some((path) => path.some((p) => isPointInPolygon(p, poly)))) return true;
        return densePoly.some((lp) => isPointNearStroke(lp, s, 14, true));
      }
      if (s.points.some((p) => isPointInPolygon(p, poly))) return true;
      for (let i = 1; i < s.points.length; i++) {
        const midPt = {
          x: (s.points[i - 1].x + s.points[i].x) / 2,
          y: (s.points[i - 1].y + s.points[i].y) / 2,
        };
        if (isPointInPolygon(midPt, poly)) return true;
      }
      const samplePts = getStrokeSamplePoints(s);
      if (samplePts.some((p: any) => isPointInPolygon(p, poly))) return true;
      const sb = getStrokeBounds(s);
      if (isPointInPolygon({ x: (sb.minX + sb.maxX) / 2, y: (sb.minY + sb.maxY) / 2 }, poly)) return true;
      return densePoly.some((lp) => isPointNearStroke(lp, s, 14, true));
    });

    // Ensure assembled pendulum components (support ceiling, string/rod, bob) are matched if circled
    for (const fs of activePage.forceSims || []) {
      if (fs.mode === 'pendulum') {
        const pSt = strokeList.find((s) => s.id === fs.primaryStrokeId);
        const bSt = strokeList.find((s) => s.id === fs.secondaryStrokeId);
        const supSt = fs.supportStrokeId ? strokeList.find((s) => s.id === fs.supportStrokeId) : null;
        const pState = pendulumPhysRef.current[fs.id];
        const ang = pState?.ang ?? fs.pendulumAngleRad ?? 0;
        const L = fs.rodLengthPx || 230;
        const bx = fs.originX + L * Math.sin(ang);
        const by = fs.originY + L * Math.cos(ang);
        const bobPt = { x: bx, y: by };
        const pivotPt = { x: fs.originX, y: fs.originY };
        const midPt = { x: (fs.originX + bx) / 2, y: (fs.originY + by) / 2 };
        const touchesPendulum =
          isPointInPolygon(pivotPt, poly) ||
          isPointInPolygon(bobPt, poly) ||
          isPointInPolygon(midPt, poly) ||
          densePoly.some((lp) => distance(lp, bobPt) <= 28 || distance(lp, pivotPt) <= 24) ||
          (pSt && directMatchedStrokes.some((m) => m.id === pSt.id)) ||
          (bSt && directMatchedStrokes.some((m) => m.id === bSt.id));
        if (touchesPendulum) {
          if (pSt && !directMatchedStrokes.some((m) => m.id === pSt.id)) {
            directMatchedStrokes.push(pSt);
          }
          if (bSt && !directMatchedStrokes.some((m) => m.id === bSt.id)) {
            directMatchedStrokes.push(bSt);
          }
          if (supSt && !directMatchedStrokes.some((m) => m.id === supSt.id)) {
            const supBounds = getStrokeBounds(supSt);
            if (
              isPointInPolygon({ x: (supBounds.minX + supBounds.maxX) / 2, y: (supBounds.minY + supBounds.maxY) / 2 }, poly) ||
              densePoly.some((lp) => isPointNearStroke(lp, supSt, 16, true)) ||
              isPointInPolygon(pivotPt, poly)
            ) {
              directMatchedStrokes.push(supSt);
            }
          }
        }
      }
    }

    // Match ALL images whose center, corners, edge midpoints, or interior grid points are inside the Lasso loop,
    // OR whose edges/interior are crossed by the Lasso loop!
    const directMatchedImgs = imgList.filter((im) => {
      if (lockedLayers.has(im.layerId)) return false;
      const gridRatios = [0, 0.2, 0.5, 0.8, 1];
      for (const u of gridRatios) {
        for (const v of gridRatios) {
          if (isPointInPolygon({ x: im.x + im.width * u, y: im.y + im.height * v }, poly)) {
            return true;
          }
        }
      }
      // Also check if the Lasso perimeter crosses any of the 4 edges of the image
      const c0 = { x: im.x, y: im.y };
      const c1 = { x: im.x + im.width, y: im.y };
      const c2 = { x: im.x + im.width, y: im.y + im.height };
      const c3 = { x: im.x, y: im.y + im.height };
      if (
        densePoly.some(
          (lp) =>
            isPointNearSegment(lp, c0, c1, 12) ||
            isPointNearSegment(lp, c1, c2, 12) ||
            isPointNearSegment(lp, c2, c3, 12) ||
            isPointNearSegment(lp, c3, c0, 12)
        )
      ) {
        return true;
      }
      // If the Lasso path passes inside a non-full-page image (or when no strokes were matched), select it too!
      const isFullPageSheet = im.width * im.height > pageWidth * pageHeight * 0.65;
      if (!isFullPageSheet || directMatchedStrokes.length === 0) {
        if (
          densePoly.some(
            (lp) => lp.x >= im.x && lp.x <= im.x + im.width && lp.y >= im.y && lp.y <= im.y + im.height
          )
        ) {
          return true;
        }
      }
      return false;
    });

    // Also check if the Lasso loop / Rectangular Marquee enclosed or crossed ANY Spring Diagrams (x-t, u-t, a-t, Hooke)
    // OR ANY Mechanics Diagrams (x-t, u-t, K/U-t) so users can multi-select & drag them together!
    const doesPolyHitRect = (rect: { x: number; y: number; width: number; height: number }) => {
      const gridRatios = [0, 0.25, 0.5, 0.75, 1];
      for (const u of gridRatios) {
        for (const v of gridRatios) {
          if (
            isPointInPolygon(
              { x: rect.x + rect.width * u, y: rect.y + rect.height * v },
              poly
            )
          ) {
            return true;
          }
        }
      }
      return densePoly.some(
        (lp) =>
          lp.x >= rect.x &&
          lp.x <= rect.x + rect.width &&
          lp.y >= rect.y &&
          lp.y <= rect.y + rect.height
      );
    };

    const matchedSpringGraphKeys: ('xt' | 'vt' | 'at' | 'ku' | 'hooke')[] = (
      springOverlayHitRef.current?.graphBoxes || []
    )
      .filter((gb: any) => doesPolyHitRect(gb))
      .map((gb: any) => gb.key);

    if (setSelectedSpringGraphKeys) {
      setSelectedSpringGraphKeys(matchedSpringGraphKeys);
    } else {
      setSelectedSpringGraphKey(matchedSpringGraphKeys[0] ?? null);
    }

    const matchedGravityGraphKeys: GravityGraphKey[] = (
      gravityOverlayHitRef?.current?.graphBoxes || []
    )
      .filter((gb: any) => doesPolyHitRect(gb))
      .map((gb: any) => gb.key);
    setSelectedGravityGraphKeys?.(matchedGravityGraphKeys);

    // Also check if the Lasso loop / Rectangular Marquee enclosed or crossed any standalone Text / MathOCR equation boxes!
    const matchedStandaloneTexts = (activePage.texts || []).filter((txt) => {
      if (lockedLayers.has(txt.layerId)) return false;
      const isLiveMathGraphText =
        (txt.groupId?.startsWith('math-graph-grp-') || txt.id.startsWith('math-graph-txt-')) &&
        Boolean(txt.groupId && activePage.strokes.some((s) => s.groupId === txt.groupId));
      if (isLiveMathGraphText) {
        return false;
      }
      const tb = getTextVisualBounds(txt);
      const checkPts = [
        { x: (tb.minX + tb.maxX) / 2, y: (tb.minY + tb.maxY) / 2 },
        { x: tb.minX + 2, y: tb.minY + 2 },
        { x: tb.maxX - 2, y: tb.minY + 2 },
        { x: tb.maxX - 2, y: tb.maxY - 2 },
        { x: tb.minX + 2, y: tb.maxY - 2 },
        { x: (tb.minX + tb.maxX) / 2, y: tb.minY + 2 },
        { x: (tb.minX + tb.maxX) / 2, y: tb.maxY - 2 },
        { x: tb.minX + 2, y: (tb.minY + tb.maxY) / 2 },
        { x: tb.maxX - 2, y: (tb.minY + tb.maxY) / 2 },
      ];
      if (checkPts.some((p) => isPointInPolygon(p, poly))) return true;
      return densePoly.some(
        (lp) => lp.x >= tb.minX - 4 && lp.x <= tb.maxX + 4 && lp.y >= tb.minY - 4 && lp.y <= tb.maxY + 4
      );
    });

    const groupIds = new Set<string>();
    for (const s of directMatchedStrokes) {
      if (s.groupId) groupIds.add(s.groupId);
    }
    for (const im of directMatchedImgs) {
      if (im.groupId) groupIds.add(im.groupId);
    }
    for (const txt of matchedStandaloneTexts) {
      if (txt.groupId && !txt.groupId.startsWith('math-graph-grp-')) groupIds.add(txt.groupId);
    }

    const rawFinalStrokeIds = strokeList
      .filter(
        (s) =>
          directMatchedStrokes.some((m) => m.id === s.id) || (s.groupId && groupIds.has(s.groupId))
      )
      .map((s) => s.id);
    const finalStrokeIds = expandWholeCircuitStrokeIds(activePage, rawFinalStrokeIds);

    const finalImgIds = imgList
      .filter(
        (im) =>
          directMatchedImgs.some((m) => m.id === im.id) || (im.groupId && groupIds.has(im.groupId))
      )
      .map((im) => im.id);

    const finalTextIds = (activePage.texts || [])
      .filter(
        (t) =>
          !t.groupId?.startsWith('math-graph-grp-') &&
          !t.id.startsWith('math-graph-txt-') &&
          (matchedStandaloneTexts.some((m) => m.id === t.id) || (t.groupId && groupIds.has(t.groupId)))
      )
      .map((t) => t.id);

    const curImgIds =
      selectedImageIds.length > 0 ? selectedImageIds : selectedImageId ? [selectedImageId] : [];

    const nextStrokeIds =
      isAdditive && selectedStrokeIds.length > 0
        ? Array.from(new Set([...selectedStrokeIds, ...finalStrokeIds]))
        : finalStrokeIds;
    const nextImgIds =
      isAdditive && curImgIds.length > 0
        ? Array.from(new Set([...curImgIds, ...finalImgIds]))
        : finalImgIds;
    const nextLassoTextIds =
      isAdditive && selectedLassoTextIds.length > 0
        ? Array.from(new Set([...selectedLassoTextIds, ...finalTextIds]))
        : finalTextIds;

    // Detect ALL Chemical Reaction Equation Cards enclosed or crossed by the Lasso loop
    const matchedReactionIdsRaw: string[] = (atomOverlayHitRef.current?.reactionCards || [])
      .filter((rc: any) => {
        const checkPts = [
          { x: rc.cx, y: (rc.y1 + rc.y2) / 2 },
          { x: rc.x1 + 8, y: rc.y1 + 8 },
          { x: rc.x2 - 8, y: rc.y1 + 8 },
          { x: rc.x2 - 8, y: rc.y2 - 8 },
          { x: rc.x1 + 8, y: rc.y2 - 8 },
        ];
        if (checkPts.some((p) => isPointInPolygon(p, poly))) return true;
        return densePoly.some(
          (lp) => lp.x >= rc.x1 && lp.x <= rc.x2 && lp.y >= rc.y1 && lp.y <= rc.y2
        );
      })
      .map((rc: any) => rc.simId);
    const nextReactionIds =
      isAdditive && selectedReactionSimIds.length > 0
        ? Array.from(new Set([...selectedReactionSimIds, ...matchedReactionIdsRaw]))
        : matchedReactionIdsRaw;

    // 0a. Worksheet-first: when the Lasso loop encloses 2+ Digital Worksheet Blocks, select those
    // blocks (the canvas texts / images lying inside the same vertical band move together with them on drag).
    const wsBlocksEarly = activePage.worksheetBlocks || [];
    if (wsBlocksEarly.length >= 2 && typeof window !== 'undefined') {
      const enclosedWsIds = wsBlocksEarly
        .filter((b: any) => {
          const sc = typeof b.scale === 'number' && Number.isFinite(b.scale) ? b.scale : 1;
          const bw = (b.width || 300) * sc;
          const bh = (b.height || 120) * sc;
          return isPointInPolygon({ x: b.x + bw / 2, y: b.y + bh / 2 }, poly);
        })
        .map((b: any) => b.id);
      if (enclosedWsIds.length >= 2) {
        setSelectedLassoTextIds([]);
        setSelectedImageIds([]);
        setSelectedImageId(null);
        setSelectedStrokeIds([]);
        setActiveNodeStrokeId(null);
        setSelectedTextId(null);
        window.dispatchEvent(
          new CustomEvent('eb-worksheet-lasso-select', {
            detail: { pageId: activePage.id, blockIds: enclosedWsIds },
          })
        );
        showToast(
          `✅ Επιλέχθηκαν ${enclosedWsIds.length} αντικείμενα φύλλου — σύρε από τη λαβή (⋮⋮) ενός για να μετακινηθούν όλα μαζί.`
        );
        return;
      }
    }

    // 0. Unified Selection including 1+ Chemical Reactions together with other reactions OR texts/strokes/images
    if (
      nextReactionIds.length > 0 &&
      (nextReactionIds.length >= 2 ||
        nextStrokeIds.length > 0 ||
        nextImgIds.length > 0 ||
        nextLassoTextIds.length > 0)
    ) {
      if (selectedReactionSimIdsRef) selectedReactionSimIdsRef.current = nextReactionIds;
      setSelectedReactionSimIds?.(nextReactionIds);
      selectedReactionSimIdRef.current = null;
      setSelectedReactionSimId(null);
      setSelectedLassoTextIds(nextLassoTextIds);
      setSelectedTextId(null);
      setEditingTextId(null);
      setSelectedStrokeIds(nextStrokeIds);
      setSelectedImageIds(nextImgIds);
      setSelectedImageId(nextImgIds[0] || null);
      setActiveNodeStrokeId(null);
      setShowToolSubBar(true);
      const totalSelected =
        nextStrokeIds.length + nextImgIds.length + nextLassoTextIds.length + nextReactionIds.length;
      showToast(
        `✅ Επιλέχθηκαν ${totalSelected} αντικείμενα (μαζί με χημικές αντιδράσεις)! Σύρε για μετακίνηση, άλλαξε μέγεθος ή χρώμα.`
      );
      return;
    }

    // Clear multi-reaction selection for non-mixed cases below
    if (selectedReactionSimIdsRef && selectedReactionSimIdsRef.current.length > 0) {
      selectedReactionSimIdsRef.current = [];
      setSelectedReactionSimIds?.([]);
    }

    // 1. Mixed selection (Text/Math box + Strokes/Diagram/Images) OR 2+ Text/Math boxes -> Unified Selection with Group, Center, Resize & Color!
    if (
      nextLassoTextIds.length > 0 &&
      (nextStrokeIds.length > 0 || nextImgIds.length > 0 || nextLassoTextIds.length >= 2)
    ) {
      setSelectedLassoTextIds(nextLassoTextIds);
      setSelectedTextId(null);
      setEditingTextId(null);
      setSelectedStrokeIds(nextStrokeIds);
      setSelectedImageIds(nextImgIds);
      setSelectedImageId(nextImgIds[0] || null);
      setActiveNodeStrokeId(null);
      setShowToolSubBar(true);
      const totalSelected = nextStrokeIds.length + nextImgIds.length + nextLassoTextIds.length;
      showToast(
        `✅ Επιλέχθηκαν ${totalSelected} αντικείμενα (Κείμενο + Σχήμα)! Πάτησε «Group» ή «Κέντραρε» ή άλλαξε μέγεθος/χρώμα.`
      );
      return;
    }

    // 2. Strokes / Images only (no standalone Text/Math box enclosed)
    if (nextStrokeIds.length > 0 || nextImgIds.length > 0) {
      setSelectedLassoTextIds([]);
      setSelectedTextId(null);
      setEditingTextId(null);
      setSelectedStrokeIds(nextStrokeIds);
      setSelectedImageIds(nextImgIds);
      setSelectedImageId(nextImgIds[0] || null);
      setActiveNodeStrokeId(
        nextStrokeIds.length === 1 && nextImgIds.length === 0 ? nextStrokeIds[0] : null
      );
      setShowToolSubBar(true);
      const totalSelected = nextStrokeIds.length + nextImgIds.length;
      if (totalSelected >= 2) {
        showToast(
          `✅ Επιλέχθηκαν ${totalSelected} αντικείμενα! Σύρε για μετακίνηση ή πάτησε «Group» (G).`
        );
      }
      return;
    }

    // 3. Single standalone Text / MathOCR equation box only
    if (nextLassoTextIds.length === 1) {
      setSelectedLassoTextIds([]);
      setSelectedImageIds([]);
      setSelectedImageId(null);
      setSelectedStrokeIds([]);
      setActiveNodeStrokeId(null);
      setSelectedTextId(nextLassoTextIds[0]);
      setShowToolSubBar(true);
      return;
    }

    // 4. Single Chemical Reaction Equation Card only
    if (nextReactionIds.length === 1) {
      setSelectedLassoTextIds([]);
      setSelectedImageIds([]);
      setSelectedImageId(null);
      setSelectedStrokeIds([]);
      setActiveNodeStrokeId(null);
      setSelectedTextId(null);
      selectedReactionSimIdRef.current = nextReactionIds[0];
      setSelectedReactionSimId(nextReactionIds[0]);
      return;
    }

    // 5b. Digital Worksheet Blocks enclosed or crossed by the Lasso loop
    const wsBlocks = activePage.worksheetBlocks || [];
    if (wsBlocks.length > 0 && typeof window !== 'undefined') {
      const matchedWsIds = wsBlocks
        .filter((b: any) => {
          const sc = typeof b.scale === 'number' && Number.isFinite(b.scale) ? b.scale : 1;
          const bw = (b.width || 300) * sc;
          const bh = (b.height || 120) * sc;
          const cx = b.x + bw / 2;
          const cy = b.y + bh / 2;
          if (isPointInPolygon({ x: cx, y: cy }, poly)) return true;
          const corners = [
            { x: b.x, y: b.y },
            { x: b.x + bw, y: b.y },
            { x: b.x + bw, y: b.y + bh },
            { x: b.x, y: b.y + bh },
          ];
          if (corners.some((pt) => isPointInPolygon(pt, poly))) return true;
          return densePoly.some(
            (lp) => lp.x >= b.x && lp.x <= b.x + bw && lp.y >= b.y && lp.y <= b.y + bh
          );
        })
        .map((b: any) => b.id);
      if (matchedWsIds.length > 0) {
        window.dispatchEvent(
          new CustomEvent('eb-worksheet-lasso-select', {
            detail: { pageId: activePage.id, blockIds: matchedWsIds },
          })
        );
      }
    }

    // 5. Heat Simulation Objects enclosed or crossed by the Lasso loop
    const liveHeat = heatSim.getLiveSim ? heatSim.getLiveSim() : heatSim.activeHeatSim;
    const heatObjs = liveHeat?.objects || [];
    const matchedHeatObjIds = heatObjs
      .filter((obj: any) => {
        if (obj.type === 'tripod') {
          // For tripod, the lasso must enclose or cross its actual lines/legs/collar, NOT merely the empty interior air!
          const collarCy = obj.y + 4 + Math.round(obj.width * 0.72 * 0.15 * 0.5);
          const topRingPt = { x: obj.x + obj.width / 2, y: collarCy };
          const leftFoot = { x: obj.x + obj.width * (0.5 - 0.72 * 0.62), y: obj.y + obj.height - 6 };
          const rightFoot = { x: obj.x + obj.width * (0.5 + 0.72 * 0.62), y: obj.y + obj.height - 6 };
          if (
            isPointInPolygon(topRingPt, poly) &&
            (isPointInPolygon(leftFoot, poly) || isPointInPolygon(rightFoot, poly))
          ) {
            return true;
          }
          return densePoly.some((lp) => isPointOnHeatObject(obj, lp.x, lp.y, 8));
        }

        const cx = obj.x + obj.width / 2;
        const cy = obj.y + obj.height / 2;
        if (isPointInPolygon({ x: cx, y: cy }, poly)) return true;
        const checkPts = [
          { x: obj.x, y: obj.y },
          { x: obj.x + obj.width, y: obj.y },
          { x: obj.x + obj.width, y: obj.y + obj.height },
          { x: obj.x, y: obj.y + obj.height },
        ];
        if (checkPts.some((p) => isPointInPolygon(p, poly))) return true;
        return densePoly.some((lp) => isPointOnHeatObject(obj, lp.x, lp.y, 8));
      })
      .map((o: any) => o.id);

    if (matchedHeatObjIds.length > 0) {
      const curSelected =
        heatSim.activeHeatSim?.selectedObjectIds && heatSim.activeHeatSim.selectedObjectIds.length > 0
          ? heatSim.activeHeatSim.selectedObjectIds
          : heatSim.activeHeatSim?.selectedObjectId
          ? [heatSim.activeHeatSim.selectedObjectId]
          : [];
      const finalHeatIds = isAdditive
        ? Array.from(new Set([...curSelected, ...matchedHeatObjIds]))
        : matchedHeatObjIds;

      heatSim.setSelectedObjectIds(finalHeatIds);
      setSelectedLassoTextIds([]);
      setSelectedImageIds([]);
      setSelectedImageId(null);
      setSelectedStrokeIds([]);
      setActiveNodeStrokeId(null);
      setSelectedTextId(null);
      showToast(
        finalHeatIds.length > 1
          ? `✨ Επιλέχθηκαν ${finalHeatIds.length} αντικείμενα προσομοίωσης θερμότητας!`
          : `✨ Επιλέχθηκε αντικείμενο προσομοίωσης θερμότητας!`
      );
      return;
    }

    if (!isAdditive) {
      setSelectedLassoTextIds([]);
      setSelectedImageIds([]);
      setSelectedImageId(null);
      setSelectedStrokeIds([]);
      setActiveNodeStrokeId(null);
      if (heatSim.activeHeatSim?.selectedObjectId || (heatSim.activeHeatSim?.selectedObjectIds && heatSim.activeHeatSim.selectedObjectIds.length > 0)) {
        heatSim.setSelectedObjectIds([]);
      }
    }
  };

  return finalizeLassoSelection;
}
