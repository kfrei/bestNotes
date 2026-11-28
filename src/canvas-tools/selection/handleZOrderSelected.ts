import React from "react";
import { ImageObject, StrokeObject, TextObject } from "../../types/note";
import type { NotePage } from "../../types/note";

export interface createZOrderSelectedHandlerCtx {
  getStrokeBounds: (stroke: StrokeObject) => { minX: number; minY: number; maxX: number; maxY: number };
  selectedImageId: string | null;
  selectedLassoTextIds: string[];
  selectedStrokeIds: string[];
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createZOrderSelectedHandler(ctx: createZOrderSelectedHandlerCtx) {
  const {
    activeNodeStrokeId,
    getStrokeBounds,
    heatSim,
    renderStaticSceneRef,
    scheduleCoalescedStaticRender,
    selectedImageId,
    selectedLassoTextIds,
    selectedStrokeIds,
    selectedTextId,
    showToast,
    updateActivePage
  } = ctx;

  const handleZOrderSelected = (action: 'to-back' | 'step-back' | 'step-front' | 'to-front') => {
    // 0. Heat simulation objects z-ordering
    if (
      heatSim.activeHeatSim?.selectedObjectId ||
      (heatSim.activeHeatSim?.selectedObjectIds && heatSim.activeHeatSim.selectedObjectIds.length > 0)
    ) {
      if (heatSim.handleZOrderSelected(action)) {
        renderStaticSceneRef.current?.();
        return;
      }
    }

    const baseStrokeIds =
      selectedStrokeIds.length > 0
        ? selectedStrokeIds
        : activeNodeStrokeId
        ? [activeNodeStrokeId]
        : [];
    const baseTxtIds =
      selectedLassoTextIds.length > 0
        ? selectedLassoTextIds
        : selectedTextId
        ? [selectedTextId]
        : [];
    if (!selectedImageId && baseStrokeIds.length === 0 && baseTxtIds.length === 0) return;

    updateActivePage((page) => {
      const imgList = page.images || [];
      const strokeList = page.strokes || [];
      const txtList = page.texts || [];

      const baseSet = new Set(baseStrokeIds);
      const baseTxtSet = new Set(baseTxtIds);

      const groupIds = new Set<string>();
      for (const s of strokeList) {
        if (baseSet.has(s.id) && s.groupId) groupIds.add(s.groupId);
      }
      for (const t of txtList) {
        if (baseTxtSet.has(t.id) && t.groupId && !t.groupId.startsWith('math-graph-grp-')) {
          groupIds.add(t.groupId);
        }
      }
      for (const im of imgList) {
        if (selectedImageId === im.id && im.groupId) groupIds.add(im.groupId);
      }

      const targetStrokeIds = new Set(
        strokeList
          .filter((s) => baseSet.has(s.id) || (s.groupId && groupIds.has(s.groupId)))
          .map((s) => s.id)
      );
      const targetTxtIds = new Set(
        txtList
          .filter(
            (t) =>
              baseTxtSet.has(t.id) ||
              (t.groupId && !t.groupId.startsWith('math-graph-grp-') && groupIds.has(t.groupId))
          )
          .map((t) => t.id)
      );
      const targetImgIds = new Set(
        imgList
          .filter(
            (im) =>
              (selectedImageId && im.id === selectedImageId) ||
              (im.groupId && groupIds.has(im.groupId))
          )
          .map((im) => im.id)
      );

      type ZUnit = {
        isTarget: boolean;
        z: number;
        images: ImageObject[];
        strokes: StrokeObject[];
        texts: TextObject[];
        bounds: { minX: number; minY: number; maxX: number; maxY: number };
      };

      const computeStrokesBounds = (items: StrokeObject[]) => {
        let minX = Infinity,
          minY = Infinity,
          maxX = -Infinity,
          maxY = -Infinity;
        for (const st of items) {
          const sb = getStrokeBounds(st);
          if (sb.minX < minX) minX = sb.minX;
          if (sb.minY < minY) minY = sb.minY;
          if (sb.maxX > maxX) maxX = sb.maxX;
          if (sb.maxY > maxY) maxY = sb.maxY;
        }
        return { minX, minY, maxX, maxY };
      };

      const computeTextBounds = (t: TextObject) => {
        const tw = t.boxWidth || Math.max(t.text.length, 1) * (t.fontSize || 20) * 0.6;
        const th = t.boxHeight || (t.fontSize || 20) * 1.5;
        return {
          minX: t.x,
          minY: t.y,
          maxX: t.x + tw,
          maxY: t.y + th,
        };
      };

      const computeTextsBounds = (items: TextObject[]) => {
        let minX = Infinity,
          minY = Infinity,
          maxX = -Infinity,
          maxY = -Infinity;
        for (const t of items) {
          const tb = computeTextBounds(t);
          if (tb.minX < minX) minX = tb.minX;
          if (tb.minY < minY) minY = tb.minY;
          if (tb.maxX > maxX) maxX = tb.maxX;
          if (tb.maxY > maxY) maxY = tb.maxY;
        }
        return { minX, minY, maxX, maxY };
      };

      const targetImages = imgList.filter((im) => targetImgIds.has(im.id));
      const targetStrokes = strokeList.filter((s) => targetStrokeIds.has(s.id));
      const targetTexts = txtList.filter((t) => targetTxtIds.has(t.id));

      let targetMinX = Infinity,
        targetMinY = Infinity,
        targetMaxX = -Infinity,
        targetMaxY = -Infinity;
      let maxTargetZ = 0;

      for (const im of targetImages) {
        targetMinX = Math.min(targetMinX, im.x);
        targetMinY = Math.min(targetMinY, im.y);
        targetMaxX = Math.max(targetMaxX, im.x + im.width);
        targetMaxY = Math.max(targetMaxY, im.y + im.height);
        const z = im.zOrder ?? imgList.indexOf(im) + 1;
        if (z > maxTargetZ) maxTargetZ = z;
      }
      if (targetStrokes.length > 0) {
        const sb = computeStrokesBounds(targetStrokes);
        targetMinX = Math.min(targetMinX, sb.minX);
        targetMinY = Math.min(targetMinY, sb.minY);
        targetMaxX = Math.max(targetMaxX, sb.maxX);
        targetMaxY = Math.max(targetMaxY, sb.maxY);
        for (const st of targetStrokes) {
          const z = st.zOrder ?? imgList.length + strokeList.indexOf(st) + 1;
          if (z > maxTargetZ) maxTargetZ = z;
        }
      }
      if (targetTexts.length > 0) {
        const tb = computeTextsBounds(targetTexts);
        targetMinX = Math.min(targetMinX, tb.minX);
        targetMinY = Math.min(targetMinY, tb.minY);
        targetMaxX = Math.max(targetMaxX, tb.maxX);
        targetMaxY = Math.max(targetMaxY, tb.maxY);
        for (const tx of targetTexts) {
          const z = tx.zOrder ?? imgList.length + strokeList.length + txtList.indexOf(tx) + 1;
          if (z > maxTargetZ) maxTargetZ = z;
        }
      }

      const units: ZUnit[] = [];

      // Add target group if there are selected targets
      if (targetImages.length > 0 || targetStrokes.length > 0 || targetTexts.length > 0) {
        units.push({
          isTarget: true,
          z: maxTargetZ,
          images: targetImages,
          strokes: targetStrokes,
          texts: targetTexts,
          bounds: {
            minX: targetMinX === Infinity ? 0 : targetMinX,
            minY: targetMinY === Infinity ? 0 : targetMinY,
            maxX: targetMaxX === -Infinity ? 0 : targetMaxX,
            maxY: targetMaxY === -Infinity ? 0 : targetMaxY,
          },
        });
      }

      // Add non-target Images into unified ZUnit list
      imgList.forEach((im, idx) => {
        if (targetImgIds.has(im.id)) return;
        const z = im.zOrder ?? idx + 1;
        units.push({
          isTarget: false,
          z,
          images: [im],
          strokes: [],
          texts: [],
          bounds: {
            minX: im.x,
            minY: im.y,
            maxX: im.x + im.width,
            maxY: im.y + im.height,
          },
        });
      });

      // Add non-target Strokes / Stroke Groups into unified ZUnit list
      const visitedStrokeGroupIds = new Set<string>();
      strokeList.forEach((s, idx) => {
        if (targetStrokeIds.has(s.id)) return;
        const defaultZ = imgList.length + idx + 1;
        const z = s.zOrder ?? defaultZ;

        if (s.groupId) {
          if (visitedStrokeGroupIds.has(s.groupId)) return;
          visitedStrokeGroupIds.add(s.groupId);
          const grpMembers = strokeList.filter(
            (m) => m.groupId === s.groupId && !targetStrokeIds.has(m.id)
          );
          if (grpMembers.length > 0) {
            units.push({
              isTarget: false,
              z,
              images: [],
              strokes: grpMembers,
              texts: [],
              bounds: computeStrokesBounds(grpMembers),
            });
          }
        } else {
          units.push({
            isTarget: false,
            z,
            images: [],
            strokes: [s],
            texts: [],
            bounds: computeStrokesBounds([s]),
          });
        }
      });

      // Add non-target Texts / Text Groups into unified ZUnit list
      const visitedTextGroupIds = new Set<string>();
      txtList.forEach((t, idx) => {
        if (targetTxtIds.has(t.id)) return;
        const defaultZ = imgList.length + strokeList.length + idx + 1;
        const z = t.zOrder ?? defaultZ;

        if (t.groupId && !t.groupId.startsWith('math-graph-grp-')) {
          if (visitedTextGroupIds.has(t.groupId)) return;
          visitedTextGroupIds.add(t.groupId);
          const grpMembers = txtList.filter(
            (m) => m.groupId === t.groupId && !targetTxtIds.has(m.id)
          );
          if (grpMembers.length > 0) {
            units.push({
              isTarget: false,
              z,
              images: [],
              strokes: [],
              texts: grpMembers,
              bounds: computeTextsBounds(grpMembers),
            });
          }
        } else {
          units.push({
            isTarget: false,
            z,
            images: [],
            strokes: [],
            texts: [t],
            bounds: computeTextBounds(t),
          });
        }
      });

      // Sort all units by their current visual zOrder (back-to-front)
      units.sort((a, b) => a.z - b.z);

      const tIdx = units.findIndex((u) => u.isTarget);
      if (tIdx === -1) return page;

      const boxesOverlap = (
        a: { minX: number; minY: number; maxX: number; maxY: number },
        b: { minX: number; minY: number; maxX: number; maxY: number }
      ) => a.minX <= b.maxX + 8 && a.maxX >= b.minX - 8 && a.minY <= b.maxY + 8 && a.maxY >= b.minY - 8;

      const [removed] = units.splice(tIdx, 1);

      if (action === 'to-back') {
        units.unshift(removed);
      } else if (action === 'to-front') {
        units.push(removed);
      } else if (action === 'step-back') {
        let insertAt = Math.max(0, tIdx - 1);
        for (let i = tIdx - 1; i >= 0; i--) {
          if (boxesOverlap(removed.bounds, units[i].bounds)) {
            insertAt = i;
            break;
          }
        }
        units.splice(insertAt, 0, removed);
      } else if (action === 'step-front') {
        let insertAt = Math.min(units.length, tIdx + 1);
        for (let i = tIdx; i < units.length; i++) {
          if (boxesOverlap(removed.bounds, units[i].bounds)) {
            insertAt = i + 1;
            break;
          }
        }
        units.splice(insertAt, 0, removed);
      }

      // Reassign clean sequential zOrder (1, 2, 3, ...) across all Images, Strokes, and Texts
      let nextZ = 1;
      const nextImagesMap = new Map<string, number>();
      const nextStrokesMap = new Map<string, number>();
      const nextTextsMap = new Map<string, number>();

      for (const u of units) {
        for (const im of u.images) {
          nextImagesMap.set(im.id, nextZ++);
        }
        for (const st of u.strokes) {
          nextStrokesMap.set(st.id, nextZ++);
        }
        for (const tx of u.texts) {
          nextTextsMap.set(tx.id, nextZ++);
        }
      }

      const nextImages = imgList.map((im) => ({
        ...im,
        zOrder: nextImagesMap.get(im.id) ?? im.zOrder ?? nextZ++,
      }));
      const nextStrokes = strokeList.map((s) => ({
        ...s,
        zOrder: nextStrokesMap.get(s.id) ?? s.zOrder ?? nextZ++,
      }));
      const nextTexts = txtList.map((t) => ({
        ...t,
        zOrder: nextTextsMap.get(t.id) ?? t.zOrder ?? nextZ++,
      }));

      return {
        ...page,
        images: nextImages,
        strokes: nextStrokes,
        texts: nextTexts,
      };
    });

    scheduleCoalescedStaticRender();

    showToast(
      action === 'to-back'
        ? '⏬ Send to Back: Μεταφέρθηκε εντελώς πίσω!'
        : action === 'to-front'
        ? '⏫ Bring to Front: Μεταφέρθηκε εντελώς μπροστά!'
        : action === 'step-back'
        ? '🔽 -1 Επίπεδο Πίσω (πίσω από το επικαλυπτόμενο αντικείμενο)!'
        : '🔼 +1 Επίπεδο Μπροστά (μπροστά από το επικαλυπτόμενο αντικείμενο)!'
    );
  };

  return handleZOrderSelected;
}
