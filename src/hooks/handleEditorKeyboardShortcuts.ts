import type React from "react";
import type { Notebook, NotePage } from "../types/note";
import { getOrCreateHiddenPasteSink } from "../canvas-tools/clipboard/clipboardAndSelectionOps";
import { AtomSimConfig, ToolType, getPageLogicalHeight, getPageLogicalWidth } from "../types/note";
import { adaptCircuitWiresOnComponentMove } from "../simulations";
import { convertPlainTextToMathLatex } from "../utils/geometryAndAlgorithms";
import { saveNotebooksToLocalAndIdb } from "../services/storage";
import { trackFeatureUse } from "../utils/featureUsageTracker";
import {
  cloneWorksheetBlocksForPaste,
  getCopiedWorksheetBlocks,
} from "../features/worksheets/favoriteWorksheetBlocksStore";

/** Deferred single-tap B (Battery) / G (Spring or Group/Ungroup) so BB / GG color shortcuts never trigger or flash the single-tap action. */
let pendingShapeKeyTimer: number | null = null;
let pendingGWasGroupToggle = false;

export interface EditorKeyboardShortcutsContext {
  activePage: NotePage;
  activeLayerId: string;
  selectedStrokeIds: string[];
  selectedImageId: string | null;
  selectedImageIds: string[];
  selectedLassoTextIds: string[];
  notebooksRef: React.MutableRefObject<Notebook[]>;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  setSelectedStrokeIds: React.Dispatch<React.SetStateAction<string[]>>;
  setSelectedImageIds: React.Dispatch<React.SetStateAction<string[]>>;
  setSelectedLassoTextIds: React.Dispatch<React.SetStateAction<string[]>>;
  heatSim: any;
  selectedSpringGraphKey: 'xt' | 'vt' | 'at' | 'ku' | 'hooke' | null;
  handleCloseCurrentTab: () => void;
  [key: string]: any;
}

export function handleEditorKeyboardShortcuts(e: KeyboardEvent, ctxParams: EditorKeyboardShortcutsContext): void {
  const {
    activeLayerId,
    activeNodeStrokeId,
    activePage,
    activeTextRangeRef,
    activeTool,
    adjustTextSpansOnEdit,
    applyColorToSelection,
    atomOverlayHitRef,
    computeFitWidthZoom,
    currentUser,
    editingTextId,
    focusAndPlaceCaretInTextBox,
    getWeightChainIds,
    handleAlignSelected,
    handleCloseCurrentTab,
    handleCopySelected,
    handleCutSelected,
    handleDuplicateSelected,
    handleGroupSelected,
    handlePaste,
    handleUngroupSelected,
    heatSim,
    isShapeWithoutNodes,
    lassoMode,
    lassoModeRef,
    lassoPolygonRef,
    lastArrowNudgeAtRef,
    lastColorKeyTapRef,
    lastCreatedShapeIdsRef,
    lastPasteHandledAtRef,
    notebooksRef,
    pendingCropTimerRef,
    pendingRulerTimerRef,
    renderStaticSceneRef,
    selectedImageId,
    selectedImageIds,
    selectedLassoTextIds,
    selectedReactionSimId,
    selectedReactionSimIdRef,
    selectedReactionSimIds = [],
    selectedReactionSimIdsRef,
    setSelectedReactionSimId,
    setSelectedReactionSimIds,
    suppressNextUndoRecordRef,
    selectedSpringGraphKey,
    selectedSpringGraphKeys,
    selectedGravityGraphKeys,
    setSelectedSpringGraphKeys,
    setSelectedGravityGraphKeys,
    gravityOverlayHitRef,
    gravityConfigRef,
    setGravityConfig,
    selectedStrokeIds,
    selectedTextId,
    setActiveNodeStrokeId,
    setActiveTextRange,
    setActiveTool,
    setDraggingNodeIdx,
    setEditingTextId,
    setEraserSubType,
    setFillStyle,
    setImageCropMode,
    setLassoMode,
    setSelectedImageId,
    setSelectedImageIds,
    setSelectedLassoTextIds,
    setSelectedStrokeIds,
    setSelectedTextId,
    setShapePreset,
    setShowAlignSubBar,
    setShowToolSubBar,
    shapePreset,
    shiftKeyPressedRef,
    showAlignSubBar,
    showMathModal,
    showSettingsModal,
    showShapeLibraryPanel,
    showThumbnailsModal,
    showToast,
    springOverlayHitRef,
    toggleFillStyleToSelection,
    toggleImagesLibrary,
    toggleRuler,
    updateActivePage,
    viewMode,
    zoomAroundViewportCenter,
    zoomRef
  } = ctxParams;

      if (viewMode !== 'editor') return;
      if (e.key === 'Shift') {
        shiftKeyPressedRef.current = true;
      }

      // Always intercept Cmd/Ctrl + Minus / Plus / 0 in editor so Mac mini & desktop keyboard zoom
      // smoothly zooms the BestNotes canvas instead of zooming the browser UI!
      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        if (e.code === 'Minus' || e.code === 'NumpadSubtract' || e.key === '-' || e.key === '_') {
          e.preventDefault();
          const zNow = zoomRef.current;
          const step = zNow > 4 ? 0.6 : zNow > 2 ? 0.3 : 0.15;
          zoomAroundViewportCenter(zNow - step);
          return;
        }
        if (e.code === 'Equal' || e.code === 'NumpadAdd' || e.key === '=' || e.key === '+') {
          e.preventDefault();
          const zNow = zoomRef.current;
          const step = zNow >= 4 ? 0.6 : zNow >= 2 ? 0.3 : 0.15;
          zoomAroundViewportCenter(zNow + step);
          return;
        }
        if (e.code === 'Digit0' || e.code === 'Numpad0' || e.key === '0') {
          e.preventDefault();
          const fitZ = Math.min(1.4, computeFitWidthZoom());
          zoomAroundViewportCenter(Math.abs(zoomRef.current - fitZ) < 0.03 ? 1.0 : fitZ);
          return;
        }
      }

      if (showMathModal) return;
      if (editingTextId !== null) {
        const ta = document.querySelector(
          `[data-text-id="${editingTextId}"] textarea`
        ) as HTMLTextAreaElement | null;
        if (ta && document.activeElement !== ta && !e.ctrlKey && !e.metaKey && !e.altKey) {
          try {
            ta.focus({ preventScroll: true });
          } catch {
            ta.focus();
          }
        }
        return;
      }

      const target = e.target as HTMLElement | null;
      const isTextInput =
        target?.tagName === 'INPUT' &&
        !['checkbox', 'radio', 'range', 'button', 'submit', 'reset', 'color'].includes(
          ((target as HTMLInputElement).type || '').toLowerCase()
        );
      if (
        target &&
        (isTextInput ||
          (target.tagName === 'TEXTAREA' && (!target.closest('[data-text-id]') || editingTextId !== null)) ||
          target.tagName === 'SELECT' ||
          target.isContentEditable ||
          target.closest('[contenteditable="true"]'))
      ) {
        return;
      }

      const code = e.code;
      const key = e.key.toLowerCase();

      // Support Ctrl+C / Cmd+C (Copy), Ctrl+X / Cmd+X (Cut), Ctrl+V / Cmd+V (Paste), Ctrl+D / Cmd+D (Duplicate)
      // (Note: Cmd/Ctrl+Z Undo and Cmd/Ctrl+Shift+Z / Ctrl+Y Redo are handled globally in capture phase above!)
      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        // Ctrl+C / Cmd+C -> Copy selected shape/stroke/group, image, text box, or heat object
        if (code === 'KeyC' || key === 'c' || key === 'ψ') {
          const nativeSel = window.getSelection?.()?.toString().trim();
          const hasHeatSelected = Boolean(
            heatSim.getSelectedObjects && heatSim.getSelectedObjects().length > 0
          );
          if (
            nativeSel &&
            selectedStrokeIds.length === 0 &&
            !selectedImageId &&
            !selectedTextId &&
            !activeNodeStrokeId &&
            !hasHeatSelected
          ) {
            return;
          }
          e.preventDefault();
          handleCopySelected();
          return;
        }

        // Ctrl+X / Cmd+X -> Cut selected shape/stroke/group, image, or text box
        if (code === 'KeyX' || key === 'x' || key === 'χ') {
          e.preventDefault();
          handleCutSelected();
          return;
        }

        // Ctrl+V / Cmd+V -> Paste
        if (code === 'KeyV' || key === 'v' || key === 'ω') {
          if (e.repeat) {
            e.preventDefault();
            return;
          }
          // If the user copied/cut worksheet block(s), paste them directly onto the active page (even on blank pages & Greek keyboard!)
          const copiedWsBlocks = getCopiedWorksheetBlocks();
          if (copiedWsBlocks.length > 0 && activePage && updateActivePage) {
            e.preventDefault();
            lastPasteHandledAtRef.current = performance.now();
            const pW = getPageLogicalWidth(activePage);
            const pH = getPageLogicalHeight(activePage);
            const existing = activePage.worksheetBlocks || [];
            const layerId = activeLayerId || activePage.layers?.[0]?.id || 'layer-1';
            const pasted = cloneWorksheetBlocksForPaste(copiedWsBlocks, existing, pW, pH, layerId);
            if (pasted.length > 0) {
              if (suppressNextUndoRecordRef) suppressNextUndoRecordRef.current = false;
              updateActivePage(
                (p) => ({
                  ...p,
                  worksheetBlocks: [...(p.worksheetBlocks || []), ...pasted],
                }),
                true
              );
              showToast(
                pasted.length > 1
                  ? `📋 Επικολλήθηκαν ${pasted.length} αντικείμενα Φύλλου Εργασίας (1-κλικ Undo).`
                  : '📋 Έγινε επικόλληση του αντικειμένου Φύλλου Εργασίας (1-κλικ Undo).'
              );
            }
            return;
          }
          // On macOS, pressing physical Control+V (ctrlKey without metaKey) does NOT fire the native 'paste' event,
          // so we invoke handlePaste() directly.
          // On iPadOS Safari / Safari Home Screen PWA / iPad Chrome, Cmd+V only fires the native 'paste' event if a
          // contentEditable element is focused — focusing the invisible offscreen paste sink synchronously (without
          // preventDefault) lets WebKit deliver the full native image paste event immediately with ZERO popups!
          if (e.ctrlKey && !e.metaKey && navigator.platform?.toLowerCase().includes('mac')) {
            e.preventDefault();
            void handlePaste();
          } else {
            const sink = getOrCreateHiddenPasteSink();
            if (sink) {
              sink.innerHTML = '';
              try {
                sink.focus({ preventScroll: true });
              } catch {
                sink.focus();
              }
            }
            window.setTimeout(() => {
              if (sink && document.activeElement === sink) {
                sink.blur();
              }
              if (performance.now() - lastPasteHandledAtRef.current > 260) {
                void handlePaste();
              }
            }, 140);
          }
          return;
        }

        // Ctrl+D / Cmd+D -> Duplicate selected item
        if (code === 'KeyD' || key === 'd' || key === 'δ') {
          e.preventDefault();
          handleDuplicateSelected();
          return;
        }

        // Ctrl+A / Cmd+A -> Select all objects (strokes, images, texts) of the active layer!
        if (code === 'KeyA' || key === 'a' || key === 'α') {
          e.preventDefault();
          const targetLayer =
            activePage.layers.find((l) => l.id === activeLayerId) || activePage.layers[0];
          if (!targetLayer) return;
          if (!targetLayer.visible || targetLayer.locked) {
            showToast(
              `🔒 Το ενεργό Layer «${targetLayer.name}» είναι ${
                targetLayer.locked ? 'κλειδωμένο' : 'κρυφό'
              }!`
            );
            return;
          }
          const layerStrokeIds = activePage.strokes
            .filter((s) => s.layerId === targetLayer.id)
            .map((s) => s.id);
          const layerImageIds = (activePage.images || [])
            .filter((im) => im.layerId === targetLayer.id)
            .map((im) => im.id);
          const layerTextIds = (activePage.texts || [])
            .filter((t) => t.layerId === targetLayer.id)
            .map((t) => t.id);
          const totalCount = layerStrokeIds.length + layerImageIds.length + layerTextIds.length;
          if (totalCount === 0) {
            showToast(`ℹ️ Δεν υπάρχουν αντικείμενα στο ενεργό Layer «${targetLayer.name}».`);
            return;
          }
          setActiveTool('lasso');
          setShowToolSubBar(true);
          setShowAlignSubBar(false);
          setImageCropMode('none');
          setActiveNodeStrokeId(null);
          setSelectedTextId(null);
          setEditingTextId(null);
          setSelectedStrokeIds(layerStrokeIds);
          setSelectedImageIds(layerImageIds);
          setSelectedImageId(
            layerImageIds.length > 0 ? layerImageIds[layerImageIds.length - 1] : null
          );
          setSelectedLassoTextIds(layerTextIds);
          showToast(
            `✅ Επιλέχθηκαν όλα (${totalCount} αντικείμενα) του ενεργού Layer «${targetLayer.name}»!`
          );
          return;
        }

        return;
      }

      if (e.altKey) return;

      // ArrowUp / ArrowDown / ArrowLeft / ArrowRight -> Micro-movement (μικρο-μετατόπιση) of any selected object on canvas!
      if (
        (e.key === 'ArrowLeft' ||
          e.key === 'ArrowRight' ||
          e.key === 'ArrowUp' ||
          e.key === 'ArrowDown') &&
        !showThumbnailsModal &&
        !showSettingsModal &&
        !showShapeLibraryPanel &&
        !target?.closest('[data-ruler-root="true"]')
      ) {
        const nudgeStep = e.shiftKey ? 5 : 1.5;
        const dx = e.key === 'ArrowLeft' ? -nudgeStep : e.key === 'ArrowRight' ? nudgeStep : 0;
        const dy = e.key === 'ArrowUp' ? -nudgeStep : e.key === 'ArrowDown' ? nudgeStep : 0;

        const effectiveImgIds =
          selectedImageIds.length > 0
            ? selectedImageIds
            : selectedImageId
              ? [selectedImageId]
              : [];
        const baseIds =
          selectedStrokeIds.length > 0
            ? selectedStrokeIds
            : activeNodeStrokeId
              ? [activeNodeStrokeId]
              : [];
        const effectiveTxtIds =
          selectedLassoTextIds.length > 0
            ? selectedLassoTextIds
            : selectedTextId !== null
              ? [selectedTextId]
              : [];

        if (effectiveImgIds.length > 0 || baseIds.length > 0 || effectiveTxtIds.length > 0) {
          e.preventDefault();
          const now = performance.now();
          const shouldRecordUndo = !e.repeat && now - lastArrowNudgeAtRef.current > 650;
          lastArrowNudgeAtRef.current = now;

          updateActivePage((page) => {
            const baseSet = new Set(baseIds);
            const imgSet = new Set(effectiveImgIds);
            const txtSet = new Set(effectiveTxtIds);

            const selUserGroupIds = new Set<string>();
            const selMathGroupIds = new Set<string>();
            for (const s of page.strokes) {
              if (baseSet.has(s.id) && s.groupId) {
                if (s.groupId.startsWith('math-graph-grp-')) {
                  selMathGroupIds.add(s.groupId);
                } else {
                  selUserGroupIds.add(s.groupId);
                }
              }
            }
            for (const im of page.images || []) {
              if (imgSet.has(im.id) && im.groupId && !im.groupId.startsWith('math-graph-grp-')) {
                selUserGroupIds.add(im.groupId);
              }
            }
            for (const t of page.texts || []) {
              if (txtSet.has(t.id) && t.groupId && !t.groupId.startsWith('math-graph-grp-')) {
                selUserGroupIds.add(t.groupId);
              }
            }

            const movingStrokeSet = new Set<string>();
            for (const s of page.strokes) {
              if (
                baseSet.has(s.id) ||
                (s.groupId && (selUserGroupIds.has(s.groupId) || selMathGroupIds.has(s.groupId)))
              ) {
                movingStrokeSet.add(s.id);
              }
            }

            // Keep attached weight chains and spring pointers moving cohesively with their parent
            for (const sid of Array.from(movingStrokeSet)) {
              const st = page.strokes.find((s) => s.id === sid);
              if (!st) continue;
              const isAttachedToSpringOrParent =
                Boolean(st.attachedToWeightId) ||
                Boolean(st.attachedToSpringId) ||
                (page.springSims || []).some((sm) => sm.massStrokeId === sid);
              if (!isAttachedToSpringOrParent) {
                for (const cid of getWeightChainIds(page, sid)) {
                  movingStrokeSet.add(cid);
                }
              }
              if (st.shapeType === 'spring') {
                for (const ps of page.strokes) {
                  if (ps.attachedToSpringId === st.id) {
                    movingStrokeSet.add(ps.id);
                  }
                }
                for (const sm of page.springSims || []) {
                  if (sm.eqSpringStrokeId === st.id || sm.naturalSpringStrokeId === st.id) {
                    for (const wid of getWeightChainIds(page, sm.massStrokeId)) {
                      movingStrokeSet.add(wid);
                    }
                  }
                }
              }
            }

            const nextStrokes =
              movingStrokeSet.size > 0
                ? adaptCircuitWiresOnComponentMove(
                    page.strokes,
                    page.strokes.map((s) =>
                      movingStrokeSet.has(s.id)
                        ? {
                            ...s,
                            circuitBox: s.circuitBox
                              ? {
                                  ...s.circuitBox,
                                  cx: s.circuitBox.cx + dx,
                                  termY: s.circuitBox.termY + dy,
                                }
                              : undefined,
                            points: s.points.map((p) => ({
                              ...p,
                              x: p.x + dx,
                              y: p.y + dy,
                              cx: p.cx !== undefined ? p.cx + dx : undefined,
                              cy: p.cy !== undefined ? p.cy + dy : undefined,
                            })),
                          }
                        : s
                    ),
                    movingStrokeSet,
                    dx,
                    dy
                  )
                : page.strokes;

            return {
              ...page,
              strokes: nextStrokes,
              images:
                imgSet.size > 0 || selUserGroupIds.size > 0
                  ? (page.images || []).map((im) =>
                      imgSet.has(im.id) || (im.groupId && selUserGroupIds.has(im.groupId))
                        ? { ...im, x: im.x + dx, y: im.y + dy }
                        : im
                    )
                  : page.images,
              texts:
                txtSet.size > 0 || selUserGroupIds.size > 0 || selMathGroupIds.size > 0
                  ? (page.texts || []).map((t) =>
                      txtSet.has(t.id) ||
                      (t.groupId &&
                        (selUserGroupIds.has(t.groupId) || selMathGroupIds.has(t.groupId)))
                        ? { ...t, x: t.x + dx, y: t.y + dy }
                        : t
                    )
                  : page.texts,
            };
          }, shouldRecordUndo);
          return;
        }

        // Selected Reaction Equation Card micro-nudge
        const activeReactionId = selectedReactionSimId || selectedReactionSimIdRef.current;
        if (
          activeReactionId &&
          (activePage.atomSims || []).some((s) => s.id === activeReactionId && s.showReactionEquation)
        ) {
          e.preventDefault();
          const now = performance.now();
          const shouldRecordUndo = !e.repeat && now - lastArrowNudgeAtRef.current > 650;
          lastArrowNudgeAtRef.current = now;
          const hitRc = atomOverlayHitRef.current?.reactionCards?.find(
            (rc: any) => rc.simId === activeReactionId
          );
          const pW = getPageLogicalWidth(activePage);
          const pH = getPageLogicalHeight(activePage);

          updateActivePage((page) => ({
            ...page,
            atomSims: (page.atomSims || []).map((s) => {
              if (s.id !== activeReactionId) return s;
              const baseBarX = s.reactionBarX ?? hitRc?.cx ?? pW / 2;
              const baseBarY = s.reactionBarY ?? hitRc?.topY ?? 90;
              const nextBarX = Math.max(70, Math.min(pW - 70, baseBarX + dx));
              const nextBarY = Math.max(10, Math.min(pH - 48, baseBarY + dy));
              const actualDx = nextBarX - baseBarX;
              const actualDy = nextBarY - baseBarY;
              return {
                ...s,
                reactionBarX: nextBarX,
                reactionBarY: nextBarY,
                mol3DBoxX: s.mol3DBoxX !== undefined ? s.mol3DBoxX + actualDx : undefined,
                mol3DBoxY: s.mol3DBoxY !== undefined ? s.mol3DBoxY + actualDy : undefined,
                atoms: s.atoms.map((a) => ({
                  ...a,
                  x: a.x + actualDx,
                  y: a.y + actualDy,
                })),
              };
            }),
          }), shouldRecordUndo);
          return;
        }

        // Selected Atom in Chemistry/Bohr simulation micro-nudge
        const simWithSelectedAtom = (activePage.atomSims || []).find(
          (s) => Boolean(s.selectedAtomId) && s.showAtomsBelowReaction !== false
        );
        if (simWithSelectedAtom && simWithSelectedAtom.selectedAtomId) {
          e.preventDefault();
          const now = performance.now();
          const shouldRecordUndo = !e.repeat && now - lastArrowNudgeAtRef.current > 650;
          lastArrowNudgeAtRef.current = now;
          const selAtomId = simWithSelectedAtom.selectedAtomId;
          const targetSimId = simWithSelectedAtom.id;
          updateActivePage((page) => ({
            ...page,
            atomSims: (page.atomSims || []).map((s) =>
              s.id !== targetSimId
                ? s
                : {
                    ...s,
                    atoms: s.atoms.map((a) =>
                      a.id === selAtomId ? { ...a, x: a.x + dx, y: a.y + dy } : a
                    ),
                  }
            ),
          }), shouldRecordUndo);
          return;
        }

        // Selected Spring / Hooke Graph Boxes micro-nudge (supports multi-select!)
        const selSpringKeys: ('xt' | 'vt' | 'at' | 'ku' | 'hooke')[] =
          Array.isArray(selectedSpringGraphKeys) && selectedSpringGraphKeys.length > 0
            ? selectedSpringGraphKeys
            : selectedSpringGraphKey
            ? [selectedSpringGraphKey]
            : [];
        if (selSpringKeys.length > 0 && (activePage.springSims || []).length > 0) {
          const targetSimId = activePage.activeSpringSimId || activePage.springSims?.[0]?.id;
          if (targetSimId) {
            e.preventDefault();
            const now = performance.now();
            const shouldRecordUndo = !e.repeat && now - lastArrowNudgeAtRef.current > 650;
            lastArrowNudgeAtRef.current = now;
            const pW = getPageLogicalWidth(activePage);
            const pH = getPageLogicalHeight(activePage);
            updateActivePage((page) => ({
              ...page,
              springSims: (page.springSims || []).map((sim) => {
                if (sim.id !== targetSimId) return sim;
                const nextGraphs = { ...sim.graphs };
                for (const sk of selSpringKeys) {
                  const hitGb = springOverlayHitRef.current?.graphBoxes.find(
                    (gb: any) => gb.key === sk
                  );
                  const curCfg = nextGraphs[sk] || { visible: true };
                  const baseX = curCfg.x ?? hitGb?.origX ?? hitGb?.x ?? 40;
                  const baseY = curCfg.y ?? hitGb?.origY ?? hitGb?.y ?? 40;
                  nextGraphs[sk] = {
                    ...curCfg,
                    x: Math.max(8, Math.min(pW - 140, baseX + dx)),
                    y: Math.max(8, Math.min(pH - 90, baseY + dy)),
                    customMoved: true,
                  };
                }
                return { ...sim, graphs: nextGraphs };
              }),
            }), shouldRecordUndo);
            return;
          }
        }

        // Selected Mechanics (Gravity) Graph Boxes micro-nudge (supports multi-select!)
        if (
          Array.isArray(selectedGravityGraphKeys) &&
          selectedGravityGraphKeys.length > 0 &&
          gravityConfigRef?.current &&
          setGravityConfig
        ) {
          e.preventDefault();
          const pW = getPageLogicalWidth(activePage);
          const pH = getPageLogicalHeight(activePage);
          const nextGraphs = { ...gravityConfigRef.current.graphs };
          for (const gk of selectedGravityGraphKeys) {
            const hitGb = gravityOverlayHitRef?.current?.graphBoxes?.find(
              (gb: any) => gb.key === gk
            );
            const curCfg = nextGraphs[gk] || { visible: true };
            const baseX = curCfg.x ?? hitGb?.origX ?? hitGb?.x ?? 40;
            const baseY = curCfg.y ?? hitGb?.origY ?? hitGb?.y ?? 40;
            nextGraphs[gk] = {
              ...curCfg,
              x: Math.max(8, Math.min(pW - 140, baseX + dx)),
              y: Math.max(8, Math.min(pH - 90, baseY + dy)),
              customMoved: true,
            };
          }
          gravityConfigRef.current = { ...gravityConfigRef.current, graphs: nextGraphs };
          setGravityConfig((c: any) => ({ ...c, graphs: nextGraphs }));
          renderStaticSceneRef.current?.();
          return;
        }
      }

      // Backspace (<-- above Enter) or Delete -> Delete selected strokes/shapes/groups, images, or text box!
      if (code === 'Backspace' || code === 'Delete' || e.key === 'Backspace' || e.key === 'Delete') {
        if (heatSim.activeHeatSim?.selectedObjectId || (heatSim.activeHeatSim?.selectedObjectIds && heatSim.activeHeatSim.selectedObjectIds.length > 0)) {
          e.preventDefault();
          heatSim.handleDeleteSelectedObject();
          renderStaticSceneRef.current?.();
          return;
        }
        const selSpringForDel: ('xt' | 'vt' | 'at' | 'ku' | 'hooke')[] =
          Array.isArray(selectedSpringGraphKeys) && selectedSpringGraphKeys.length > 0
            ? selectedSpringGraphKeys
            : selectedSpringGraphKey
            ? [selectedSpringGraphKey]
            : [];
        const hasOtherCanvasSel =
          selectedStrokeIds.length > 0 ||
          selectedImageIds.length > 0 ||
          Boolean(selectedImageId) ||
          selectedLassoTextIds.length > 0 ||
          Boolean(selectedTextId);

        if (selSpringForDel.length > 0) {
          e.preventDefault();
          const targetSimId = activePage.activeSpringSimId || activePage.springSims?.[0]?.id;
          if (targetSimId) {
            updateActivePage((page) => ({
              ...page,
              springSims: (page.springSims || []).map((sim) => {
                if (sim.id !== targetSimId) return sim;
                const nextGraphs = { ...sim.graphs };
                for (const sk of selSpringForDel) {
                  nextGraphs[sk] = { ...(nextGraphs[sk] || { visible: false }), visible: false };
                }
                return { ...sim, graphs: nextGraphs };
              }),
            }), true);
          }
          setSelectedSpringGraphKeys?.([]);
          if (!hasOtherCanvasSel && (!Array.isArray(selectedGravityGraphKeys) || selectedGravityGraphKeys.length === 0)) {
            return;
          }
        }
        if (
          Array.isArray(selectedGravityGraphKeys) &&
          selectedGravityGraphKeys.length > 0 &&
          gravityConfigRef?.current &&
          setGravityConfig
        ) {
          e.preventDefault();
          const nextGraphs = { ...gravityConfigRef.current.graphs };
          for (const gk of selectedGravityGraphKeys) {
            nextGraphs[gk] = { ...(nextGraphs[gk] || { visible: false }), visible: false };
          }
          gravityConfigRef.current = { ...gravityConfigRef.current, graphs: nextGraphs };
          setGravityConfig((c: any) => ({ ...c, graphs: nextGraphs }));
          setSelectedGravityGraphKeys?.([]);
          renderStaticSceneRef.current?.();
          if (!hasOtherCanvasSel) {
            return;
          }
        }
        const effectiveImgIds =
          selectedImageIds.length > 0 ? selectedImageIds : selectedImageId ? [selectedImageId] : [];
        const baseIds =
          selectedStrokeIds.length > 0
            ? selectedStrokeIds
            : activeNodeStrokeId
            ? [activeNodeStrokeId]
            : [];

        const singleRxId = selectedReactionSimId || selectedReactionSimIdRef?.current || null;
        const baseMultiRxIds: string[] =
          selectedReactionSimIdsRef?.current?.length > 0
            ? selectedReactionSimIdsRef.current
            : selectedReactionSimIds;
        const effMultiRxIds: string[] = singleRxId
          ? Array.from(new Set([singleRxId, ...baseMultiRxIds]))
          : baseMultiRxIds;

        if (
          effectiveImgIds.length > 0 ||
          baseIds.length > 0 ||
          selectedLassoTextIds.length > 0 ||
          effMultiRxIds.length > 0
        ) {
          e.preventDefault();
          const imgSet = new Set(effectiveImgIds);
          const baseSet = new Set(baseIds);
          const lassoTxtSet = new Set(selectedLassoTextIds);
          const multiRxSet = new Set(effMultiRxIds);
          const groupIds = new Set<string>();
          for (const s of activePage.strokes) {
            if (baseSet.has(s.id) && s.groupId) groupIds.add(s.groupId);
          }
          for (const im of activePage.images || []) {
            if (imgSet.has(im.id) && im.groupId) groupIds.add(im.groupId);
          }
          for (const t of activePage.texts || []) {
            if (lassoTxtSet.has(t.id) && t.groupId && !t.groupId.startsWith('math-graph-grp-')) {
              groupIds.add(t.groupId);
            }
          }
          if (suppressNextUndoRecordRef) {
            suppressNextUndoRecordRef.current = false;
          }
          updateActivePage((page) => ({
            ...page,
            atomSims:
              multiRxSet.size > 0
                ? (page.atomSims || []).filter((s) => !multiRxSet.has(s.id))
                : page.atomSims,
            texts: (page.texts || []).filter(
              (t) => !lassoTxtSet.has(t.id) && !(t.groupId && groupIds.has(t.groupId))
            ),
            images: (page.images || []).filter(
              (im) => !imgSet.has(im.id) && !(im.groupId && groupIds.has(im.groupId))
            ),
            strokes: page.strokes.filter(
              (s) => !baseSet.has(s.id) && !(s.groupId && groupIds.has(s.groupId))
            ),
          }), true);
          if (selectedReactionSimIdRef) selectedReactionSimIdRef.current = null;
          setSelectedReactionSimId?.(null);
          if (selectedReactionSimIdsRef) selectedReactionSimIdsRef.current = [];
          setSelectedReactionSimIds?.([]);
          setSelectedLassoTextIds([]);
          setSelectedImageIds([]);
          setSelectedImageId(null);
          setSelectedStrokeIds([]);
          setActiveNodeStrokeId(null);
          setDraggingNodeIdx(null);
          setImageCropMode('none');
          showToast('🗑️ Διαγράφηκε η επιλογή!');
          return;
        }

        if (selectedTextId !== null) {
          e.preventDefault();
          const targetTxtId = selectedTextId;
          const savedRng = activeTextRangeRef.current;
          if (savedRng && savedRng.textId === targetTxtId && savedRng.end > savedRng.start) {
            const targetObj = (activePage.texts || []).find((t) => t.id === targetTxtId);
            if (targetObj) {
              const curStr = targetObj.text || '';
              const s = Math.max(0, Math.min(curStr.length, savedRng.start));
              const endIdx = Math.max(s, Math.min(curStr.length, savedRng.end));
              const nextStr = curStr.slice(0, s) + curStr.slice(endIdx);
              activeTextRangeRef.current = null;
              setActiveTextRange(null);
              updateActivePage((page) => ({
                ...page,
                texts: (page.texts || []).map((t) =>
                  t.id === targetTxtId
                    ? {
                        ...t,
                        text: nextStr,
                        latex: t.isMath ? convertPlainTextToMathLatex(nextStr) : t.latex,
                        spans: adjustTextSpansOnEdit(curStr, nextStr, t.spans),
                      }
                    : t
                ),
              }));
              focusAndPlaceCaretInTextBox(targetTxtId, s, s);
              return;
            }
          }
          updateActivePage((page) => ({
            ...page,
            texts: (page.texts || []).filter(
              (t) => t.id !== targetTxtId && (t.isMath || (t.text && t.text.trim().length > 0))
            ),
          }));
          setSelectedTextId(null);
          setEditingTextId(null);
          if (currentUser) {
            saveNotebooksToLocalAndIdb(currentUser.uid, notebooksRef.current);
          }
          showToast('🗑️ Διαγράφηκε το πλαίσιο κειμένου!');
          return;
        }

        // Αν υπάρχει επιλεγμένο Άτομο στον καμβά, το Delete / Backspace διαγράφει το άτομο!
        const simWithSelectedAtom = (activePage.atomSims || []).find(
          (s) => Boolean(s.selectedAtomId) && s.showAtomsBelowReaction !== false
        );
        if (simWithSelectedAtom && simWithSelectedAtom.selectedAtomId) {
          e.preventDefault();
          const delAtomId = simWithSelectedAtom.selectedAtomId;
          const targetSimId = simWithSelectedAtom.id;
          updateActivePage((page) => {
            const nextSims = (page.atomSims || [])
              .map((s) => {
                if (s.id !== targetSimId) return s;
                const remAtoms = s.atoms.filter((a) => a.id !== delAtomId);
                const remBonds = (s.bonds || []).filter(
                  (b) => b.fromAtomId !== delAtomId && b.toAtomId !== delAtomId
                );
                if (remAtoms.length === 0 && !s.showReactionEquation) {
                  return null;
                }
                return {
                  ...s,
                  atoms: remAtoms,
                  bonds: remBonds,
                  selectedAtomId: undefined,
                  showAtomsBelowReaction: remAtoms.length > 0,
                };
              })
              .filter((s): s is AtomSimConfig => s !== null);
            return {
              ...page,
              atomSims: nextSims,
              activeAtomSimId:
                page.activeAtomSimId === targetSimId &&
                !nextSims.some((s) => s.id === targetSimId)
                  ? nextSims[0]?.id
                  : page.activeAtomSimId,
            };
          });
          showToast('🗑️ Διαγράφηκε το επιλεγμένο άτομο!');
          return;
        }
      }

      const switchToTool = (nextTool: ToolType, labelToast: string) => {
        e.preventDefault();
        setShowAlignSubBar(false);
        setActiveTool(nextTool);
        setShowToolSubBar(true);
        if (nextTool !== 'lasso' && nextTool !== 'direct-node') {
          setSelectedStrokeIds([]);
          setSelectedLassoTextIds([]);
          setActiveNodeStrokeId(null);
          setSelectedImageId(null);
        }
        if (nextTool !== 'text') {
          setSelectedTextId(null);
          setEditingTextId(null);
        }
        setImageCropMode('none');
        showToast(labelToast);
      };

      // J / Ξ -> Justification / Κεντράρισμα & Στοίχιση ομαδοποιημένων/επιλεγμένων αντικειμένων
      if (code === 'KeyJ' || key === 'j' || key === 'ξ') {
        e.preventDefault();
        const effectiveImgIds =
          selectedImageIds.length > 0 ? selectedImageIds : selectedImageId ? [selectedImageId] : [];
        const totalSelected =
          selectedStrokeIds.length + effectiveImgIds.length + selectedLassoTextIds.length;
        if (activeTool === 'lasso' && showAlignSubBar && totalSelected >= 2) {
          handleAlignSelected('center-both');
          return;
        }
        setActiveTool('lasso');
        setShowAlignSubBar(true);
        setShowToolSubBar(true);
        setSelectedTextId(null);
        setEditingTextId(null);
        setImageCropMode('none');
        showToast(
          totalSelected >= 2
            ? '🎯 Justification / Κεντράρισμα — J / Ξ (Πάτησε ξανά J για Απόλυτο Κέντρο X+Y)'
            : '🎯 Justification (Κεντράρισμα & Στοίχιση) — J / Ξ'
        );
        return;
      }

      // P / Π -> Pen (Μολύβι / Στυλό) — πάντα γυρνάει σε Χωρίς Γέμισμα ('none')
      if (code === 'KeyP' || key === 'p' || key === 'π') {
        setFillStyle('none');
        switchToTool('pen', '✏️ Pen (Μολύβι) — P / Π');
        return;
      }

      // E / Ε -> Erase (Σβήστρα)
      if (code === 'KeyE' || key === 'e' || key === 'ε') {
        setEraserSubType('stroke');
        switchToTool('eraser', '🧹 Erase (Σβήστρα) — E / Ε');
        return;
      }

      // L / Λ -> Laser (Κόκκινο Laser)
      if (code === 'KeyL' || key === 'l' || key === 'λ') {
        switchToTool('laser', '🔴 Laser (Κόκκινο Laser) — L / Λ');
        return;
      }

      // F / Φ -> Fill (Εναλλαγή Γέμισμα <-> Ξεγέμισμα)
      if (code === 'KeyF' || key === 'f' || key === 'φ') {
        e.preventDefault();
        toggleFillStyleToSelection(true);
        return;
      }

      // S / Σ / ς -> 1ο πάτημα (από άλλο εργαλείο): Ορθογώνια Επιλογή ('rect'), επόμενο πάτημα: εναλλαγή Ορθογώνιο <-> Ελεύθερο Λάσο ('freehand')
      if (code === 'KeyS' || key === 's' || key === 'σ' || key === 'ς') {
        if (activeTool === 'lasso' && !showAlignSubBar && lassoMode === 'rect') {
          lassoModeRef.current = 'freehand';
          setLassoMode('freehand');
          switchToTool('lasso', '🪢 Select (Ελεύθερο Λάσο) — S / Σ (ξανά S για Ορθογώνιο)');
        } else {
          lassoModeRef.current = 'rect';
          setLassoMode('rect');
          switchToTool('lasso', '⬚ Ορθογώνια Επιλογή (Διαγώνια Έλξη) — S / Σ (ξανά S για Λάσο)');
        }
        return;
      }

      // C / Ψ -> Crop (Ξάκρισμα — Lasso Crop) | Fast double-tap CC / ΨΨ (<=320ms) -> Blue (#2563eb) without flashing Crop
      if (code === 'KeyC' || key === 'c' || key === 'ψ') {
        e.preventDefault();
        if (e.repeat) return;
        const now = performance.now();
        const prev = lastColorKeyTapRef.current;
        if (prev && prev.keyId === 'C' && now - prev.time <= 320) {
          lastColorKeyTapRef.current = null;
          if (pendingCropTimerRef.current !== null) {
            window.clearTimeout(pendingCropTimerRef.current);
            pendingCropTimerRef.current = null;
          } else {
            // Edge case (280..320ms): timer already fired, revert tool & selection
            setActiveTool(prev.prevTool);
            setShapePreset(prev.prevShapePreset);
            setSelectedStrokeIds(prev.prevStrokeIds);
            setSelectedTextId(prev.prevTextId);
            setSelectedLassoTextIds(prev.prevLassoTextIds);
            setActiveNodeStrokeId(prev.prevActiveNodeId);
            setImageCropMode('none');
          }
          applyColorToSelection('#2563eb', {
            overrideStrokeIds: prev.prevStrokeIds,
            overrideTextId: prev.prevTextId,
            overrideLassoTextIds: prev.prevLassoTextIds,
            overrideActiveNodeId: prev.prevActiveNodeId,
          });
          trackFeatureUse('color_shortcut_CC');
          showToast('🔵 Μπλε — CC / ΨΨ');
          return;
        }
        if (pendingCropTimerRef.current !== null) {
          window.clearTimeout(pendingCropTimerRef.current);
          pendingCropTimerRef.current = null;
        }
        lastColorKeyTapRef.current = {
          keyId: 'C',
          time: now,
          prevTool: activeTool,
          prevShapePreset: shapePreset,
          prevStrokeIds: selectedStrokeIds,
          prevTextId: selectedTextId,
          prevLassoTextIds: selectedLassoTextIds,
          prevActiveNodeId: activeNodeStrokeId,
        };
        const targetImgId =
          selectedImageId ||
          (activePage.images.length > 0 ? activePage.images[activePage.images.length - 1].id : null);
        pendingCropTimerRef.current = window.setTimeout(() => {
          pendingCropTimerRef.current = null;
          setActiveTool('lasso');
          setShowToolSubBar(true);
          setSelectedTextId(null);
          setEditingTextId(null);
          setActiveNodeStrokeId(null);
          if (targetImgId) {
            setSelectedImageId(targetImgId);
            setImageCropMode('freehand');
            lassoPolygonRef.current = [];
            showToast('✂️ Crop (Ξάκρισμα) — C / Ψ: Σχεδίασε γύρω από την εικόνα για Lasso Crop!');
          } else {
            setImageCropMode('none');
            showToast('✂️ Crop (Ξάκρισμα) — C / Ψ: Επίλεξε ή επικόλλησε πρώτα μια εικόνα!');
          }
        }, 280);
        return;
      }

      // H / Η -> Highlight (Υπογραμμιστής)
      if (code === 'KeyH' || key === 'h' || key === 'η') {
        switchToTool('highlighter', '🖍️ Highlight (Υπογραμμιστής) — H / Η');
        return;
      }

      // T / Τ -> Text (Κείμενο)
      if (code === 'KeyT' || key === 't' || key === 'τ') {
        const existingTxtId =
          editingTextId ||
          selectedTextId ||
          (selectedLassoTextIds.length > 0 ? selectedLassoTextIds[0] : null);
        switchToTool('text', '🔤 Text (Κείμενο) — T / Τ');
        if (existingTxtId) {
          const existingTxtObj = (activePage.texts || []).find((t) => t.id === existingTxtId);
          if (existingTxtObj) {
            const txtLen = (existingTxtObj.text || '').length;
            const savedRng = activeTextRangeRef.current;
            const caretStart =
              savedRng && savedRng.textId === existingTxtObj.id
                ? Math.max(0, Math.min(txtLen, savedRng.start))
                : txtLen;
            const caretEnd =
              savedRng &&
              savedRng.textId === existingTxtObj.id &&
              savedRng.end > savedRng.start
                ? Math.max(caretStart, Math.min(txtLen, savedRng.end))
                : caretStart;
            focusAndPlaceCaretInTextBox(existingTxtObj.id, caretStart, caretEnd);
          }
        }
        return;
      }

      // O / Ο -> Objects (Σχήματα — προεπιλογή Πλαίσιο με Σκιά)
      if (code === 'KeyO' || key === 'o' || key === 'ο') {
        setShapePreset('title-box');
        lastCreatedShapeIdsRef.current = [];
        switchToTool('shape', '📐 Σχήματα (Πλαίσιο με Σκιά) — O / Ο');
        return;
      }

      // A / Α -> Arrow (Βελάκι)
      if (code === 'KeyA' || key === 'a' || key === 'α' || key === 'ά') {
        setShapePreset('arrow');
        lastCreatedShapeIdsRef.current = [];
        switchToTool('shape', '➡️ Arrow (Βελάκι) — A / Α');
        return;
      }

      // B / Β -> Battery (Μπαταρία) | Fast double-tap BB / ΒΒ (<=320ms) -> Black (#111827)
      // The Battery switch is deferred 280ms (like RR / Ruler) so BB never flashes the Objects menu.
      if (code === 'KeyB' || key === 'b' || key === 'β') {
        e.preventDefault();
        if (e.repeat) return;
        const now = performance.now();
        const prev = lastColorKeyTapRef.current;
        if (prev && prev.keyId === 'B' && now - prev.time <= 320) {
          lastColorKeyTapRef.current = null;
          const batteryAlreadyShown = pendingShapeKeyTimer === null;
          if (pendingShapeKeyTimer !== null) {
            window.clearTimeout(pendingShapeKeyTimer);
            pendingShapeKeyTimer = null;
          }
          if (batteryAlreadyShown) {
            // Edge case (280..320ms): Battery already shown -> revert to previous tool & selection
            setActiveTool(prev.prevTool);
            setShapePreset(prev.prevShapePreset);
            setSelectedStrokeIds(prev.prevStrokeIds);
            setSelectedTextId(prev.prevTextId);
            setSelectedLassoTextIds(prev.prevLassoTextIds);
            setActiveNodeStrokeId(prev.prevActiveNodeId);
          }
          applyColorToSelection('#111827', {
            overrideStrokeIds: prev.prevStrokeIds,
            overrideTextId: prev.prevTextId,
            overrideLassoTextIds: prev.prevLassoTextIds,
            overrideActiveNodeId: prev.prevActiveNodeId,
          });
          trackFeatureUse('color_shortcut_BB');
          showToast('⚫ Μαύρο — BB / ΒΒ');
          return;
        }
        if (pendingShapeKeyTimer !== null) {
          window.clearTimeout(pendingShapeKeyTimer);
          pendingShapeKeyTimer = null;
        }
        lastColorKeyTapRef.current = {
          keyId: 'B',
          time: now,
          prevTool: activeTool,
          prevShapePreset: shapePreset,
          prevStrokeIds: selectedStrokeIds,
          prevTextId: selectedTextId,
          prevLassoTextIds: selectedLassoTextIds,
          prevActiveNodeId: activeNodeStrokeId,
        };
        pendingShapeKeyTimer = window.setTimeout(() => {
          pendingShapeKeyTimer = null;
          setShapePreset('battery');
          lastCreatedShapeIdsRef.current = [];
          switchToTool('shape', '🔋 Battery (Μπαταρία) — B / Β');
        }, 280);
        return;
      }

      // G / Γ -> Group/Ungroup (2+ selected) or Spring (Ελατήριο) | Fast double-tap GG / ΓΓ (<=320ms) -> Green (#16a34a)
      // Single-tap G action is always deferred 280ms so GG bypasses BOTH Group/Ungroup and Spring without flashing.
      if (code === 'KeyG' || key === 'g' || key === 'γ') {
        e.preventDefault();
        if (e.repeat) return;
        const now = performance.now();
        const prev = lastColorKeyTapRef.current;
        const hasMultiSelection =
          selectedStrokeIds.length + selectedImageIds.length + selectedLassoTextIds.length >= 2;
        if (prev && prev.keyId === 'G' && now - prev.time <= 320) {
          lastColorKeyTapRef.current = null;
          const singleActionAlreadyFired = pendingShapeKeyTimer === null;
          if (pendingShapeKeyTimer !== null) {
            window.clearTimeout(pendingShapeKeyTimer);
            pendingShapeKeyTimer = null;
          }
          if (singleActionAlreadyFired) {
            if (pendingGWasGroupToggle) {
              // Edge case (280..320ms): Group/Ungroup just fired -> toggle back before coloring
              const selStrokes = activePage.strokes.filter((s) => prev.prevStrokeIds.includes(s.id));
              const selImgs = (activePage.images || []).filter((im) => selectedImageIds.includes(im.id));
              const selTxts = (activePage.texts || []).filter((t) => prev.prevLassoTextIds.includes(t.id));
              const firstGrp = selStrokes[0]?.groupId || selImgs[0]?.groupId || selTxts[0]?.groupId;
              const allInSameGroup =
                Boolean(firstGrp) &&
                selStrokes.every((s) => s.groupId === firstGrp) &&
                selImgs.every((im) => im.groupId === firstGrp) &&
                selTxts.every((t) => t.groupId === firstGrp);
              if (allInSameGroup) {
                handleUngroupSelected();
              } else {
                handleGroupSelected();
              }
            } else {
              setActiveTool(prev.prevTool);
              setShapePreset(prev.prevShapePreset);
              setSelectedStrokeIds(prev.prevStrokeIds);
              setSelectedTextId(prev.prevTextId);
              setSelectedLassoTextIds(prev.prevLassoTextIds);
              setActiveNodeStrokeId(prev.prevActiveNodeId);
            }
          }
          pendingGWasGroupToggle = false;
          applyColorToSelection('#16a34a', {
            overrideStrokeIds: prev.prevStrokeIds,
            overrideTextId: prev.prevTextId,
            overrideLassoTextIds: prev.prevLassoTextIds,
            overrideActiveNodeId: prev.prevActiveNodeId,
          });
          trackFeatureUse('color_shortcut_GG');
          showToast('🟢 Πράσινο — GG / ΓΓ');
          return;
        }
        if (pendingShapeKeyTimer !== null) {
          window.clearTimeout(pendingShapeKeyTimer);
          pendingShapeKeyTimer = null;
        }
        pendingGWasGroupToggle = hasMultiSelection;
        lastColorKeyTapRef.current = {
          keyId: 'G',
          time: now,
          prevTool: activeTool,
          prevShapePreset: shapePreset,
          prevStrokeIds: selectedStrokeIds,
          prevTextId: selectedTextId,
          prevLassoTextIds: selectedLassoTextIds,
          prevActiveNodeId: activeNodeStrokeId,
        };
        pendingShapeKeyTimer = window.setTimeout(() => {
          pendingShapeKeyTimer = null;
          if (hasMultiSelection) {
            const selStrokes = activePage.strokes.filter((s) => selectedStrokeIds.includes(s.id));
            const selImgs = (activePage.images || []).filter((im) => selectedImageIds.includes(im.id));
            const selTxts = (activePage.texts || []).filter((t) => selectedLassoTextIds.includes(t.id));
            const firstGrp = selStrokes[0]?.groupId || selImgs[0]?.groupId || selTxts[0]?.groupId;
            const allInSameGroup =
              Boolean(firstGrp) &&
              selStrokes.every((s) => s.groupId === firstGrp) &&
              selImgs.every((im) => im.groupId === firstGrp) &&
              selTxts.every((t) => t.groupId === firstGrp);
            if (allInSameGroup) {
              handleUngroupSelected();
            } else {
              handleGroupSelected();
            }
          } else {
            setShapePreset('spring');
            lastCreatedShapeIdsRef.current = [];
            switchToTool('shape', '🌀 Spring (Ελατήριο) — G / Γ');
          }
        }, 280);
        return;
      }

      // N / Ν -> Nodes (Κόμβοι)
      if (code === 'KeyN' || key === 'n' || key === 'ν') {
        e.preventDefault();
        const selCandidate =
          selectedStrokeIds.length > 0
            ? activePage.strokes.find((s) => s.id === selectedStrokeIds[0])
            : activeNodeStrokeId
            ? activePage.strokes.find((s) => s.id === activeNodeStrokeId)
            : undefined;
        if (selCandidate && isShapeWithoutNodes(selCandidate)) {
          setActiveNodeStrokeId(null);
          setActiveTool('lasso');
          showToast('ℹ️ Το ελατήριο, η αντίσταση και τα 3D σχήματα δεν έχουν Nodes (μετασχηματίζονται με το Λάσο).');
          return;
        }
        setShowAlignSubBar(false);
        setActiveTool('direct-node');
        setShowToolSubBar(true);
        if (selectedStrokeIds.length > 0 && !activeNodeStrokeId) {
          setActiveNodeStrokeId(selectedStrokeIds[0]);
        }
        setSelectedTextId(null);
        setEditingTextId(null);
        setImageCropMode('none');
        showToast('✒️ Nodes (Κόμβοι) — N / Ν');
        return;
      }

      // I / Ι -> Images / Library (Συλλογή Εικόνων & Σχημάτων)
      if (code === 'KeyI' || key === 'i' || key === 'ι' || key === 'ί') {
        e.preventDefault();
        toggleImagesLibrary();
        return;
      }

      // R / Ρ -> Ruler (Χάρακας) | Fast double-tap RR / ΡΡ (<=320ms) -> Red (#dc2626) without flashing the ruler
      if (code === 'KeyR' || key === 'r' || key === 'ρ') {
        e.preventDefault();
        if (e.repeat) return;
        const now = performance.now();
        const prev = lastColorKeyTapRef.current;
        if (prev && prev.keyId === 'R' && now - prev.time <= 320) {
          lastColorKeyTapRef.current = null;
          if (pendingRulerTimerRef.current !== null) {
            window.clearTimeout(pendingRulerTimerRef.current);
            pendingRulerTimerRef.current = null;
          } else {
            // Edge case (280..320ms): timer already fired, revert it
            toggleRuler();
          }
          applyColorToSelection('#dc2626', {
            overrideStrokeIds: prev.prevStrokeIds,
            overrideTextId: prev.prevTextId,
            overrideLassoTextIds: prev.prevLassoTextIds,
            overrideActiveNodeId: prev.prevActiveNodeId,
          });
          trackFeatureUse('color_shortcut_RR');
          showToast('🔴 Κόκκινο — RR / ΡΡ');
          return;
        }
        if (pendingRulerTimerRef.current !== null) {
          window.clearTimeout(pendingRulerTimerRef.current);
          pendingRulerTimerRef.current = null;
        }
        lastColorKeyTapRef.current = {
          keyId: 'R',
          time: now,
          prevTool: activeTool,
          prevShapePreset: shapePreset,
          prevStrokeIds: selectedStrokeIds,
          prevTextId: selectedTextId,
          prevLassoTextIds: selectedLassoTextIds,
          prevActiveNodeId: activeNodeStrokeId,
        };
        pendingRulerTimerRef.current = window.setTimeout(() => {
          pendingRulerTimerRef.current = null;
          toggleRuler();
        }, 280);
        return;
      }

      // X / Χ -> Close (Κλείσιμο ενεργού αρχείου / καρτέλας)
      if (
        (code === 'KeyX' || key === 'x' || key === 'χ') &&
        !showSettingsModal &&
        !showThumbnailsModal &&
        !showMathModal
      ) {
        e.preventDefault();
        if (e.repeat) return;
        handleCloseCurrentTab();
        return;
      }
}
