import React from "react";
import { areColorsSimilar } from "..";
import { tintMonochromeSketchDataUrl } from "../../utils/canvasImageTrim";
import type { NotePage } from "../../types/note";

export interface createApplyColorToSelectionCtx {
  activePage: NotePage;
  selectedImageId: string | null;
  selectedImageIds: string[];
  selectedLassoTextIds: string[];
  selectedStrokeIds: string[];
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createApplyColorToSelection(ctx: createApplyColorToSelectionCtx) {
  const {
    activeNodeStrokeId,
    activePage,
    activeTextRangeRef,
    activeTool,
    applyColorToEditingReactionRef,
    applyStyleToTextRange,
    colorSlots,
    colorStripRef,
    editingTextId,
    getActiveRangeForText,
    heatSim,
    imageElementsCacheRef,
    lastCreatedShapeIdsRef,
    recordRecentColor,
    renderStaticSceneRef,
    selectedImageId,
    selectedImageIds,
    selectedLassoTextIds,
    selectedReactionSimIdRef,
    selectedReactionSimIdsRef,
    selectedStrokeIds,
    selectedTextId,
    setActiveTextRange,
    setColorStripPage,
    setEditingTextId,
    setFillColor,
    setSelectedTextId,
    setStrokeColor,
    setWaveGuideColor,
    suppressNextUndoRecordRef,
    updateActivePage
  } = ctx;

  const applyColorToSelection = (
      c: string,
      options?: {
        skipRecentRecord?: boolean;
        overrideStrokeIds?: string[];
        overrideTextId?: string | null;
        overrideLassoTextIds?: string[];
        overrideActiveNodeId?: string | null;
      }
    ) => {
      setStrokeColor(c);
      if (
        activeTool !== 'highlighter' &&
        colorSlots.slice(0, 5).some((pc: any) => areColorsSimilar(pc, c, 22))
      ) {
        setColorStripPage(0);
        colorStripRef.current?.scrollTo({ left: 0, behavior: 'smooth' });
      }
      setFillColor(c);
      if (!options?.skipRecentRecord) {
        recordRecentColor(c);
      }

      // Αν γίνεται inline επεξεργασία κειμένου χημικής αντίδρασης, χρωμάτισε ΜΟΝΟ τα επιλεγμένα γράμματα (ή όλη την αντίδραση αν δεν υπάρχει επιλογή)!
      if (applyColorToEditingReactionRef?.current) {
        if (applyColorToEditingReactionRef.current(c)) {
          return;
        }
      }

      // Αν υπάρχουν επιλεγμένες χημικές αντιδράσεις (είτε μεμονωμένη είτε σε ενιαία επιλογή Λάσο), άλλαξε το χρώμα κειμένου τους!
      const selRxSimId = selectedReactionSimIdRef?.current || null;
      const selRxSimIds: string[] = selectedReactionSimIdsRef?.current || [];
      if (selRxSimId || selRxSimIds.length > 0) {
        const rxIdSet = new Set<string>(selRxSimId ? [selRxSimId, ...selRxSimIds] : selRxSimIds);
        if (suppressNextUndoRecordRef) {
          suppressNextUndoRecordRef.current = false;
        }
        updateActivePage((page) => {
          if (!page.atomSims || !page.atomSims.some((s) => rxIdSet.has(s.id))) {
            return page;
          }
          return {
            ...page,
            atomSims: page.atomSims.map((s) =>
              rxIdSet.has(s.id) ? { ...s, reactionTextColor: c, reactionCharColors: undefined } : s
            ),
          };
        }, true);
        // Αν είναι ΜΟΝΟ μία αντίδραση (όχι μικτή επιλογή με κείμενα/strokes), ολοκληρώσαμε εδώ
        if (selRxSimId && selRxSimIds.length === 0) {
          return;
        }
      }

      // Αν υπάρχει επιλεγμένος πυρήνας ατόμου (selectedAtomId), άλλαξε όλες τις αποχρώσεις του ατόμου (και των ίδιων ατόμων Z στην ένωση) στο επιλεγμένο χρώμα!
      updateActivePage((page) => {
        if (!page.atomSims || !page.atomSims.some((s) => Boolean(s.selectedAtomId))) {
          return page;
        }
        return {
          ...page,
          atomSims: page.atomSims.map((s) => {
            if (!s.selectedAtomId) return s;
            const selAtom = s.atoms.find((a) => a.id === s.selectedAtomId);
            return {
              ...s,
              atoms: s.atoms.map((a) =>
                a.id === s.selectedAtomId || (selAtom && a.z === selAtom.z)
                  ? { ...a, color: c, customColor: true }
                  : a
              ),
            };
          }),
        };
      });

      const activeTxtId =
        options?.overrideTextId !== undefined ? options.overrideTextId : selectedTextId || editingTextId;
      if (activeTxtId) {
        const curPageTxt = (activePage.texts || []).find((t) => t.id === activeTxtId);
        const selRange = curPageTxt
          ? getActiveRangeForText(activeTxtId, (curPageTxt.text || '').length)
          : null;
        if (selRange && curPageTxt && !curPageTxt.isMath) {
          const nextRange = { textId: activeTxtId, start: selRange.start, end: selRange.end };
          activeTextRangeRef.current = nextRange;
          setActiveTextRange(nextRange);
          setSelectedTextId(activeTxtId);
          setEditingTextId(null);
          updateActivePage((page) => ({
            ...page,
            texts: (page.texts || []).map((t) =>
              t.id === activeTxtId
                ? {
                    ...t,
                    spans: applyStyleToTextRange(t, selRange.start, selRange.end, { color: c }),
                  }
                : t
            ),
          }));
        } else {
          updateActivePage((page) => {
            const targetTxt = (page.texts || []).find((t) => t.id === activeTxtId);
            const clblMatch = targetTxt?.id.match(/-clbl-fn(\d+)$/);
            const mathGrp = targetTxt?.groupId?.startsWith('math-graph-grp-')
              ? targetTxt.groupId
              : null;
            return {
              ...page,
              texts: (page.texts || []).map((t) =>
                t.id === activeTxtId
                  ? {
                      ...t,
                      color: c,
                      spans: t.spans
                        ? t.spans.map((sp) => {
                            const { color: _unusedColor, ...rest } = sp;
                            return rest;
                          })
                        : undefined,
                    }
                  : t
              ),
              strokes:
                mathGrp && clblMatch
                  ? page.strokes.map((s) =>
                      s.groupId === mathGrp && s.id.includes(`-crv-fn${clblMatch[1]}-`)
                        ? { ...s, color: c }
                        : s
                    )
                  : page.strokes,
            };
          });
        }
      }
      const selImgIds =
        selectedImageIds.length > 0
          ? selectedImageIds
          : selectedImageId
          ? [selectedImageId]
          : [];
      if (selImgIds.length > 0) {
        const selImgSet = new Set(selImgIds);
        const imgsToTint = (activePage.images || []).filter((im) => selImgSet.has(im.id));
        if (imgsToTint.length > 0) {
          void Promise.all(
            imgsToTint.map(async (im) => {
              const src = im.originalDataUrl || im.dataUrl;
              const tintedDataUrl = await tintMonochromeSketchDataUrl(src, c);
              const preloaded = new Image();
              preloaded.src = tintedDataUrl;
              imageElementsCacheRef.current.set(tintedDataUrl, preloaded);
              return { id: im.id, tintedDataUrl, origUrl: src };
            })
          ).then((results) => {
            const byId = new Map(results.map((r) => [r.id, r]));
            updateActivePage((page) => ({
              ...page,
              images: (page.images || []).map((im) => {
                const hit = byId.get(im.id);
                if (!hit) return im;
                return {
                  ...im,
                  dataUrl: hit.tintedDataUrl,
                  originalDataUrl: im.originalDataUrl || hit.origUrl,
                };
              }),
            }));
          });
        }
      }

      // Recolor ready-made heat simulation apparatus objects (burner, beaker, tripod, flask, basin, thermometer)
      if (
        heatSim.activeHeatSim?.selectedObjectId ||
        (heatSim.activeHeatSim?.selectedObjectIds && heatSim.activeHeatSim.selectedObjectIds.length > 0)
      ) {
        const selIds =
          heatSim.activeHeatSim.selectedObjectIds && heatSim.activeHeatSim.selectedObjectIds.length > 0
            ? heatSim.activeHeatSim.selectedObjectIds
            : heatSim.activeHeatSim.selectedObjectId
            ? [heatSim.activeHeatSim.selectedObjectId]
            : [];
        heatSim.updateActiveHeatSim((prev: any) => ({
          ...prev,
          objects: prev.objects.map((o: any) =>
            selIds.includes(o.id) ? { ...o, strokeColor: c } : o
          ),
        }));
        renderStaticSceneRef.current?.();
      }

      const effStrokeIds = options?.overrideStrokeIds ?? selectedStrokeIds;
      const effActiveNodeId =
        options?.overrideActiveNodeId !== undefined ? options.overrideActiveNodeId : activeNodeStrokeId;
      const effLassoTxtIds = options?.overrideLassoTextIds ?? selectedLassoTextIds;
      const baseIds =
        effStrokeIds.length > 0
          ? effStrokeIds
          : effActiveNodeId
          ? [effActiveNodeId]
          : activeTool === 'shape' && lastCreatedShapeIdsRef.current.length > 0
          ? lastCreatedShapeIdsRef.current
          : [];
      if (baseIds.length === 0 && effLassoTxtIds.length === 0) return;

      updateActivePage((page) => {
        const baseSet = new Set(baseIds);
        const lassoTxtSet = new Set(effLassoTxtIds);
        // Only expand a groupId to all its members if it's NOT a single-curve selection inside `math-graph-grp-...`
        const fullMathGroups = new Set(
          page.strokes
            .filter(
              (s) =>
                baseSet.has(s.id) &&
                s.groupId?.startsWith('math-graph-grp-') &&
                (s.id.endsWith('-axx') || s.id.endsWith('-axy'))
            )
            .map((s) => s.groupId as string)
        );
        const groupIds = new Set(
          page.strokes
            .filter(
              (s) =>
                baseSet.has(s.id) &&
                s.groupId &&
                (!s.groupId.startsWith('math-graph-grp-') || fullMathGroups.has(s.groupId))
            )
            .map((s) => s.groupId as string)
        );
        for (const t of page.texts || []) {
          if (
            lassoTxtSet.has(t.id) &&
            t.groupId &&
            !t.groupId.startsWith('math-graph-grp-')
          ) {
            groupIds.add(t.groupId);
          }
        }
        const targetedCurveFnKeys = new Set<string>();
        for (const s of page.strokes) {
          if (baseSet.has(s.id) && s.groupId?.startsWith('math-graph-grp-')) {
            const fnM = s.id.match(/-crv-fn(\d+)-/);
            if (fnM) {
              targetedCurveFnKeys.add(`${s.groupId}::${fnM[1]}`);
            } else if (s.id.includes('-crv-')) {
              targetedCurveFnKeys.add(`${s.groupId}::0`);
            }
          }
        }
        const hasWaveAxesGroup = Array.from(groupIds).some((g) => g.startsWith('wave-axes-'));
        if (hasWaveAxesGroup) {
          setWaveGuideColor(c);
        }
        return {
          ...page,
          texts:
            fullMathGroups.size > 0 ||
            targetedCurveFnKeys.size > 0 ||
            lassoTxtSet.size > 0 ||
            groupIds.size > 0
              ? (page.texts || []).map((t) => {
                  if (
                    lassoTxtSet.has(t.id) ||
                    (t.groupId &&
                      !t.groupId.startsWith('math-graph-grp-') &&
                      groupIds.has(t.groupId))
                  ) {
                    return { ...t, color: c };
                  }
                  const eqTxtM = t.id.match(/-(math-graph-grp-[a-z0-9-]+)-fn(\d+)$/);
                  if (eqTxtM) {
                    const [, eqGrp, eqFn] = eqTxtM;
                    if (fullMathGroups.has(eqGrp) || targetedCurveFnKeys.has(`${eqGrp}::${eqFn}`)) {
                      return { ...t, color: c };
                    }
                  }
                  if (!t.groupId?.startsWith('math-graph-grp-')) return t;
                  const clblM = t.id.match(/-clbl-fn(\d+)$/);
                  if (!clblM) return t;
                  if (
                    fullMathGroups.has(t.groupId) ||
                    targetedCurveFnKeys.has(`${t.groupId}::${clblM[1]}`)
                  ) {
                    return { ...t, color: c };
                  }
                  return t;
                })
              : page.texts,
          strokes: page.strokes.map((s) => {
            const eqSrcM = s.id.match(/-eqsrc-(math-graph-grp-[a-z0-9-]+)-fn(\d+)$/);
            if (eqSrcM) {
              const [, eqGrp, eqFn] = eqSrcM;
              if (fullMathGroups.has(eqGrp) || targetedCurveFnKeys.has(`${eqGrp}::${eqFn}`)) {
                return { ...s, color: c };
              }
            }
            if (baseSet.has(s.id) || (s.groupId && groupIds.has(s.groupId))) {
              if (s.groupId && s.groupId.startsWith('wave-axes-')) {
                if (s.shapeType === 'wave-guide-top' || s.shapeType === 'wave-guide-bottom') {
                  return { ...s, color: c };
                }
                return s;
              }
              if (s.groupId && s.groupId.startsWith('math-graph-grp-')) {
                if (
                  s.shapeType === 'wave-axis-x' ||
                  s.shapeType === 'wave-axis-y' ||
                  s.shapeType === 'wave-guide-top' ||
                  s.shapeType === 'wave-guide-bottom' ||
                  s.id.startsWith('math-graph-lbl-')
                ) {
                  return s;
                }
                return {
                  ...s,
                  color: c,
                  fillColor: s.fillStyle && s.fillStyle !== 'none' ? c : undefined,
                };
              }
              if (s.shapeType === 'fan') {
                // Keep fan wire leads dark; for the round circle perimeter, change its border color `c` while keeping soft grey background!
                if (s.points.length === 2) {
                  return { ...s, color: '#111827', fillStyle: 'none', fillColor: undefined };
                }
                return {
                  ...s,
                  color: c,
                  fillColor: '#cbd5e1',
                  fillStyle: 'solid',
                  fillTransparency: 20,
                };
              }
              if (s.shapeType === 'fan-blade' || s.shapeType === 'fan-hub') {
                return {
                  ...s,
                  color: c,
                  fillColor: s.fillStyle && s.fillStyle !== 'none' ? c : undefined,
                  fillTransparency: 0,
                };
              }
              if (s.shapeType === 'ammeter-needle' || s.shapeType === 'voltmeter-needle') {
                return {
                  ...s,
                  color: c,
                  fillColor: s.fillStyle && s.fillStyle !== 'none' ? c : undefined,
                  fillTransparency: s.fillStyle && s.fillStyle !== 'none' ? 0 : undefined,
                };
              }
              if (s.shapeType === 'banner-body') {
                // Always keep crisp black outline (#111827); selected color changes the fill!
                return {
                  ...s,
                  color: '#111827',
                  fillStyle: 'solid',
                  fillColor: c,
                };
              }
              if (s.shapeType === 'banner-accent-shade' || s.shapeType === 'banner-shade-soft') {
                return {
                  ...s,
                  color: '#111827',
                  fillColor: c,
                };
              }
              if (s.shapeType === 'banner-accent-solid' || s.shapeType === 'banner-detail') {
                return {
                  ...s,
                  color: '#111827',
                  fillColor: s.shapeType === 'banner-accent-solid' ? '#111827' : undefined,
                };
              }
              return {
                ...s,
                color: c,
                fillColor: s.fillStyle && s.fillStyle !== 'none' ? c : undefined,
              };
            }
            return s;
          }),
        };
      });
    };

  return applyColorToSelection;
}
