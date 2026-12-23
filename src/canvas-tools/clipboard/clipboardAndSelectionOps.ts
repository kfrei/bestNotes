import type React from "react";
import { applyBooleanShapeOp, isClosedBooleanShape } from "../../utils/shapeBooleanOps";
import type { BooleanShapeOp } from "../../utils/shapeBooleanOps";
import { ImageObject, LineStyleType, TextObject } from "../../types/note";
import { autoTrimCanvasToVisibleBounds } from "../../utils/canvasImageTrim";
import { encodeCanvasOptimizedDataUrl, isFreehandLoopClosed } from "../../utils/geometryAndAlgorithms";
import { getCircuitComponentsWithTerminals } from "../../simulations";
import type { NotePage, Notebook } from "../../types/note";
import {
  readPngDimensionsFromBlob,
  writeSelectionToSystemClipboard,
} from "./copySelectionToSystemClipboard";
import { clearCopiedWorksheetBlocks } from "../../features/worksheets/favoriteWorksheetBlocksStore";

export const PERSISTED_INTERNAL_CLIPBOARD_KEY = 'explainboards_internal_clipboard_v1';

export function persistInternalClipboardSnapshot(payload: any): void {
  try {
    if (!payload) return;
    const raw = JSON.stringify(payload);
    if (raw.length <= 1_800_000) {
      localStorage.setItem(PERSISTED_INTERNAL_CLIPBOARD_KEY, raw);
    }
  } catch {
    // ignore storage quota errors
  }
}

export function loadPersistedInternalClipboardSnapshot(): any | null {
  try {
    const raw = localStorage.getItem(PERSISTED_INTERNAL_CLIPBOARD_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export interface createHandleCopySelectedCtx {
  activePage: NotePage;
  selectedImageId: string | null;
  selectedImageIds: string[];
  selectedLassoTextIds: string[];
  selectedStrokeIds: string[];
  [key: string]: any;
}

export function createHandleCopySelected(fnCtx: createHandleCopySelectedCtx) {
  const {
    activeNodeStrokeId,
    activePage,
    hasExternalFocusSinceInternalCopyRef,
    heatSim,
    internalClipboardRef,
    selectedImageId,
    selectedImageIds,
    selectedLassoTextIds,
    selectedStrokeIds,
    selectedTextId,
    showToast
  } = fnCtx;

  const handleCopySelected = () => {
    // 0. Heat & Thermodynamics simulation apparatus selection
    const selHeatObjects = heatSim.getSelectedObjects ? heatSim.getSelectedObjects() : [];
    if (selHeatObjects.length > 0) {
      internalClipboardRef.current = {
        strokes: [],
        heatObjects: heatSim.handleCopy(),
        wasCut: false,
      };
      persistInternalClipboardSnapshot(internalClipboardRef.current);
      clearCopiedWorksheetBlocks();
      hasExternalFocusSinceInternalCopyRef.current = false;
      try {
        void navigator.clipboard?.writeText?.('__EXPLAINBOARDS_INTERNAL__')?.catch(() => {});
      } catch {}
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
      showToast(`📋 Αντιγράφηκε (${label}) στο πρόχειρο! (Cmd+C)`);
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
    const baseSet = new Set(baseIds);
    const imgSet = new Set(effectiveImgIds);
    const lassoTxtSet = new Set(selectedLassoTextIds);
    const groupIds = new Set<string>();
    for (const s of activePage.strokes) {
      if (baseSet.has(s.id) && s.groupId) groupIds.add(s.groupId);
    }
    for (const im of activePage.images || []) {
      if (imgSet.has(im.id) && im.groupId) groupIds.add(im.groupId);
    }
    for (const t of activePage.texts || []) {
      if (lassoTxtSet.has(t.id) && t.groupId) groupIds.add(t.groupId);
    }
    const selStrokes = activePage.strokes.filter(
      (s) => baseSet.has(s.id) || (s.groupId && groupIds.has(s.groupId))
    );
    const selImgs = (activePage.images || []).filter(
      (im) => imgSet.has(im.id) || (im.groupId && groupIds.has(im.groupId))
    );
    const selTexts = (activePage.texts || []).filter(
      (t) =>
        lassoTxtSet.has(t.id) ||
        (t.groupId && groupIds.has(t.groupId))
    );
    const selImg = selImgs[0];
    const selTxt = selectedTextId ? (activePage.texts || []).find((t) => t.id === selectedTextId) : undefined;
    if (selStrokes.length === 0 && selImgs.length === 0 && !selTxt && selTexts.length === 0) {
      showToast('ℹ️ Επίλεξε πρώτα σχήμα, εικόνα ή κείμενο με το Lasso για Copy (Ctrl+C)!');
      return;
    }
    internalClipboardRef.current = {
      strokes: structuredClone(selStrokes),
      image: selImg ? structuredClone(selImg) : undefined,
      images: selImgs.length > 0 ? structuredClone(selImgs) : undefined,
      text: selTxt ? structuredClone(selTxt) : undefined,
      texts: selTexts.length > 0 ? structuredClone(selTexts) : undefined,
      wasCut: false,
    };
    persistInternalClipboardSnapshot(internalClipboardRef.current);
    clearCopiedWorksheetBlocks();
    hasExternalFocusSinceInternalCopyRef.current = false;
    const allCopiedTexts = selTxt
      ? [selTxt, ...selTexts.filter((t) => t.id !== selTxt.id)]
      : selTexts;
    writeSelectionToSystemClipboard({
      strokes: selStrokes,
      images: selImgs,
      texts: allCopiedTexts,
      pageStrokes: activePage.strokes,
      onPngMeta: ({ byteLength, width, height }) => {
        if (internalClipboardRef.current) {
          if (byteLength !== undefined) {
            internalClipboardRef.current.copiedPngByteLength = byteLength;
          }
          internalClipboardRef.current.copiedPngWidth = width;
          internalClipboardRef.current.copiedPngHeight = height;
        }
      },
      onPlainTextCopied: (plain) => {
        if (internalClipboardRef.current) {
          internalClipboardRef.current.copiedPlainText = plain;
        }
      },
    });
    showToast('📋 Αντιγράφηκε (Copy — Ctrl+C) στο πρόχειρο!');
  };

  return handleCopySelected;
}

export interface createHandleCutSelectedCtx {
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

export function createHandleCutSelected(fnCtx: createHandleCutSelectedCtx) {
  const {
    activeNodeStrokeId,
    activePage,
    hasExternalFocusSinceInternalCopyRef,
    heatSim,
    internalClipboardRef,
    selectedImageId,
    selectedImageIds,
    selectedLassoTextIds,
    selectedStrokeIds,
    selectedTextId,
    setActiveNodeStrokeId,
    setImageCropMode,
    setSelectedImageId,
    setSelectedImageIds,
    setSelectedLassoTextIds,
    setSelectedStrokeIds,
    setSelectedTextId,
    showToast,
    updateActivePage
  } = fnCtx;

  const handleCutSelected = () => {
    // 0. Heat & Thermodynamics simulation apparatus selection
    const selHeatObjects = heatSim.getSelectedObjects ? heatSim.getSelectedObjects() : [];
    if (selHeatObjects.length > 0) {
      internalClipboardRef.current = {
        strokes: [],
        heatObjects: heatSim.handleCut(),
        wasCut: true,
      };
      persistInternalClipboardSnapshot(internalClipboardRef.current);
      clearCopiedWorksheetBlocks();
      hasExternalFocusSinceInternalCopyRef.current = false;
      try {
        void navigator.clipboard?.writeText?.('__EXPLAINBOARDS_INTERNAL__')?.catch(() => {});
      } catch {}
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
      showToast(`✂️ Αποκόπηκε (${label})! (Cmd+X)`);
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
    const baseSet = new Set(baseIds);
    const imgSet = new Set(effectiveImgIds);
    const lassoTxtSet = new Set(selectedLassoTextIds);
    const groupIds = new Set<string>();
    for (const s of activePage.strokes) {
      if (baseSet.has(s.id) && s.groupId) groupIds.add(s.groupId);
    }
    for (const im of activePage.images || []) {
      if (imgSet.has(im.id) && im.groupId) groupIds.add(im.groupId);
    }
    for (const t of activePage.texts || []) {
      if (lassoTxtSet.has(t.id) && t.groupId) groupIds.add(t.groupId);
    }
    const selStrokes = activePage.strokes.filter(
      (s) => baseSet.has(s.id) || (s.groupId && groupIds.has(s.groupId))
    );
    const selImgs = (activePage.images || []).filter(
      (im) => imgSet.has(im.id) || (im.groupId && groupIds.has(im.groupId))
    );
    const selTexts = (activePage.texts || []).filter(
      (t) =>
        lassoTxtSet.has(t.id) ||
        (t.groupId && groupIds.has(t.groupId))
    );
    const selImg = selImgs[0];
    const selTxt = selectedTextId ? (activePage.texts || []).find((t) => t.id === selectedTextId) : undefined;
    if (selStrokes.length === 0 && selImgs.length === 0 && !selTxt && selTexts.length === 0) {
      showToast('ℹ️ Επίλεξε πρώτα σχήμα, εικόνα ή κείμενο με το Lasso για Cut (Ctrl+X)!');
      return;
    }
    internalClipboardRef.current = {
      strokes: structuredClone(selStrokes),
      image: selImg ? structuredClone(selImg) : undefined,
      images: selImgs.length > 0 ? structuredClone(selImgs) : undefined,
      text: selTxt ? structuredClone(selTxt) : undefined,
      texts: selTexts.length > 0 ? structuredClone(selTexts) : undefined,
      wasCut: true,
    };
    persistInternalClipboardSnapshot(internalClipboardRef.current);
    clearCopiedWorksheetBlocks();
    hasExternalFocusSinceInternalCopyRef.current = false;
    const allCutTexts = selTxt
      ? [selTxt, ...selTexts.filter((t) => t.id !== selTxt.id)]
      : selTexts;
    writeSelectionToSystemClipboard({
      strokes: selStrokes,
      images: selImgs,
      texts: allCutTexts,
      pageStrokes: activePage.strokes,
      onPngMeta: ({ byteLength, width, height }) => {
        if (internalClipboardRef.current) {
          if (byteLength !== undefined) {
            internalClipboardRef.current.copiedPngByteLength = byteLength;
          }
          internalClipboardRef.current.copiedPngWidth = width;
          internalClipboardRef.current.copiedPngHeight = height;
        }
      },
      onPlainTextCopied: (plain) => {
        if (internalClipboardRef.current) {
          internalClipboardRef.current.copiedPlainText = plain;
        }
      },
    });
    const targetStrokeIdSet = new Set(selStrokes.map((s) => s.id));
    const targetImgIdSet = new Set(selImgs.map((im) => im.id));
    const targetTextIdSet = new Set(selTexts.map((t) => t.id));
    if (selectedTextId) targetTextIdSet.add(selectedTextId);
    updateActivePage((page) => ({
      ...page,
      strokes: page.strokes.filter((s) => !targetStrokeIdSet.has(s.id)),
      images: (page.images || []).filter((im) => !targetImgIdSet.has(im.id)),
      texts: (page.texts || []).filter((t) => !targetTextIdSet.has(t.id)),
    }));
    setSelectedStrokeIds([]);
    setSelectedLassoTextIds([]);
    setActiveNodeStrokeId(null);
    setSelectedImageId(null);
    setSelectedImageIds([]);
    setSelectedTextId(null);
    setImageCropMode('none');
    showToast('✂️ Αποκόπηκε (Cut) — Επίλεξε Layer και πάτησε Paste για επικόλληση!');
  };

  return handleCutSelected;
}

export interface createHandleApplyBooleanShapeOpCtx {
  activePage: NotePage;
  selectedStrokeIds: string[];
  setSelectedStrokeIds: React.Dispatch<React.SetStateAction<string[]>>;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createHandleApplyBooleanShapeOp(fnCtx: createHandleApplyBooleanShapeOpCtx) {
  const {
    activePage,
    getNextPageZOrder,
    selectedStrokeIds,
    setSelectedStrokeIds,
    showToast,
    suppressNextUndoRecordRef,
    updateActivePage
  } = fnCtx;

  const handleApplyBooleanShapeOp = (op: BooleanShapeOp) => {
      if (selectedStrokeIds.length < 2) {
        showToast('ℹ️ Επίλεξε τουλάχιστον 2 κλειστά σχήματα με το Lasso!');
        return;
      }
      const selectedSet = new Set(selectedStrokeIds);
      const targetStrokes = activePage.strokes.filter(
        (s) => selectedSet.has(s.id) && isClosedBooleanShape(s)
      );
      if (targetStrokes.length < 2) {
        showToast('ℹ️ Χρειάζονται τουλάχιστον 2 κλειστά σχήματα (π.χ. ορθογώνιο & κύκλος)!');
        return;
      }
      const baseZ = Math.max(...targetStrokes.map((s) => s.zOrder ?? 0), getNextPageZOrder(activePage));
      const resultStrokes = applyBooleanShapeOp(targetStrokes, op, baseZ);
      if (resultStrokes.length === 0) {
        showToast(
          op === 'intersect'
            ? 'ℹ️ Τα επιλεγμένα σχήματα δεν έχουν κοινό τμήμα!'
            : 'ℹ️ Δεν προέκυψε νέο σχήμα από αυτή την πράξη.'
        );
        return;
      }
      const removedIds = new Set(targetStrokes.map((s) => s.id));
      // Guarantee Undo ALWAYS records the pre-boolean state even if a prior selection gesture set suppressNextUndoRecordRef
      suppressNextUndoRecordRef.current = false;
      updateActivePage(
        (page) => ({
          ...page,
          strokes: [...page.strokes.filter((s) => !removedIds.has(s.id)), ...resultStrokes],
        }),
        true
      );
      setSelectedStrokeIds(resultStrokes.map((s) => s.id));
      const labels: Record<BooleanShapeOp, string> = {
        union: 'Ένωση (εξωτερικό περίγραμμα)',
        intersect: 'Τομή (κοινό μέρος)',
        subtract: 'Αφαίρεση σχήματος',
        exclude: 'Εκτός Τομής',
        divide: `Τεμαχισμός σε ${resultStrokes.length} ανεξάρτητα κομμάτια`,
      };
      showToast(`✨ ${labels[op]}!`);
    };

  return handleApplyBooleanShapeOp;
}

export interface createInsertImageDataUrlOnPageCtx {
  activeNotebook: Notebook;
  setSelectedStrokeIds: React.Dispatch<React.SetStateAction<string[]>>;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createInsertImageDataUrlOnPage(fnCtx: createInsertImageDataUrlOnPageCtx) {
  const {
    activeLayerId,
    activeNotebook,
    getNextPageZOrder,
    imageElementsCacheRef,
    lastLassoEmptyTapPtRef,
    renderStaticSceneRef,
    setActiveTool,
    setSelectedImageId,
    setSelectedStrokeIds,
    showToast,
    staticPageRenderCacheRef,
    triggerSmartAutoTagsForNotebook,
    updateActivePage
  } = fnCtx;

  const insertImageDataUrlOnPage = (dataUrl: string, customToast?: string) => {
      const startLoad = (withCors: boolean) => {
      const img = new Image();
      if (withCors && (dataUrl.startsWith('http') || dataUrl.startsWith('/'))) {
        img.crossOrigin = 'anonymous';
      }
      img.onerror = () => {
        // External web images (e.g. copied from Chrome/Safari on iPad) often lack CORS headers:
        // retry cleanly without crossOrigin so the image still loads and renders on canvas!
        if (withCors && dataUrl.startsWith('http')) {
          startLoad(false);
        }
      };
      img.onload = () => {
        const rawNatW = Math.max(1, img.naturalWidth || img.width || 360);
        const rawNatH = Math.max(1, img.naturalHeight || img.height || 260);

        // Automatically auto-trim transparent padding and compress large clipboard/uploaded images
        // Preserve pure SVG vector assets as-is so they stay infinitely sharp at any zoom/resize!
        let finalDataUrl = dataUrl;
        let natW = rawNatW;
        let natH = rawNatH;
        const isSvgVector =
          /\.svg(\?|$)/i.test(dataUrl) || dataUrl.startsWith('data:image/svg+xml');
        // Keep built-in library assets (/sketches/, /mind_maps/, /vectors_stem/) as lightweight relative URLs (~30 bytes)
        // instead of re-encoding them into 120–300 KB base64 PNGs inside the notebook JSON!
        const isBuiltInStaticAsset = dataUrl.startsWith('/');

        if (!isSvgVector && !isBuiltInStaticAsset) {
        try {
          const maxDim = 1350;
          const optScale = Math.min(1, maxDim / Math.max(1, rawNatW, rawNatH));
          const scanW = Math.max(1, Math.round(rawNatW * optScale));
          const scanH = Math.max(1, Math.round(rawNatH * optScale));
          const testCanvas = document.createElement('canvas');
          testCanvas.width = scanW;
          testCanvas.height = scanH;
          const tCtx = testCanvas.getContext('2d');
          if (tCtx) {
            tCtx.drawImage(img, 0, 0, scanW, scanH);
            const trimmedCanvas = autoTrimCanvasToVisibleBounds(testCanvas, 6);
            if (trimmedCanvas.width < scanW || trimmedCanvas.height < scanH) {
              natW = trimmedCanvas.width;
              natH = trimmedCanvas.height;
              finalDataUrl = encodeCanvasOptimizedDataUrl(trimmedCanvas);
            } else if (
              dataUrl.startsWith('data:') &&
              (dataUrl.length > 160000 || rawNatW > 1350 || rawNatH > 1350)
            ) {
              const candidateUrl = encodeCanvasOptimizedDataUrl(testCanvas);
              if (candidateUrl.length < dataUrl.length) {
                natW = scanW;
                natH = scanH;
                finalDataUrl = candidateUrl;
              }
            }
          }
        } catch {
          // If cross-origin or canvas read error, fallback to original dataUrl & dimensions
        }
        }

        if (finalDataUrl === dataUrl && img.complete && img.naturalWidth > 0) {
          // Reuse the already-loaded & decoded HTMLImageElement so the image renders on frame 0 (no empty box flash!)
          imageElementsCacheRef.current.set(finalDataUrl, img);
        } else {
          const preloaded = new Image();
          if (withCors && (finalDataUrl.startsWith('http') || finalDataUrl.startsWith('/'))) {
            preloaded.crossOrigin = 'anonymous';
          }
          preloaded.onload = () => {
            staticPageRenderCacheRef.current.clear();
            renderStaticSceneRef.current(true);
          };
          preloaded.src = finalDataUrl;
          imageElementsCacheRef.current.set(finalDataUrl, preloaded);
        }

        const maxW = 440;
        const maxH = 540;
        let scale = Math.min(1, maxW / natW, maxH / natH);
        const longestScaled = Math.max(natW * scale, natH * scale);
        if (longestScaled < 180) {
          scale = 180 / Math.max(natW, natH);
        }
        const w = Math.max(24, Math.round(natW * scale));
        const h = Math.max(24, Math.round(natH * scale));
        const tapPt = lastLassoEmptyTapPtRef.current;
        const targetX = tapPt ? Math.max(12, Math.round(tapPt.x - w / 2)) : 160;
        const targetY = tapPt ? Math.max(12, Math.round(tapPt.y - h / 2)) : 180;
        if (tapPt) {
          lastLassoEmptyTapPtRef.current = { x: tapPt.x + 26, y: tapPt.y + 26 };
        }
        const newImg: ImageObject = {
          id: `img-${Date.now()}`,
          x: targetX,
          y: targetY,
          width: w,
          height: h,
          naturalWidth: natW,
          naturalHeight: natH,
          dataUrl: finalDataUrl,
          originalDataUrl: isBuiltInStaticAsset ? finalDataUrl : undefined,
          layerId: activeLayerId,
        };
        updateActivePage((page) => ({
          ...page,
          images: [...(page.images || []), { ...newImg, zOrder: getNextPageZOrder(page) }],
        }));
        setSelectedImageId(newImg.id);
        setSelectedStrokeIds([]);
        setActiveTool('lasso');
        showToast(customToast || `📥 Επικολλήθηκε εικόνα (${natW}×${natH}px) με ακριβείς αναλογίες!`);

        // Automatically extract 3–4 core Greek #tags in the background when pasting/inserting an image if notebook has < 4 tags
        if ((activeNotebook.tags?.length || 0) < 4) {
          void triggerSmartAutoTagsForNotebook(activeNotebook, [finalDataUrl], true);
        }
      };
      img.src = dataUrl;
      };
      startLoad(true);
    };

  return insertImageDataUrlOnPage;
}

/**
 * Returns a single invisible, offscreen `contentEditable` sink (with `inputMode="none"` so
 * the iOS virtual keyboard NEVER pops up). Focusing this synchronously on Cmd+V forces
 * iPadOS Safari, Safari Home Screen PWA, and iPad Chrome (WKWebView) to fire a genuine
 * native `paste` event with full image blobs/HTML without showing any extra UI menu.
 */
export function getOrCreateHiddenPasteSink(): HTMLDivElement | null {
  if (typeof document === 'undefined' || !document.body) return null;
  let sink = document.querySelector<HTMLDivElement>('[data-bg-paste-sink="true"]');
  if (!sink) {
    sink = document.createElement('div');
    sink.setAttribute('data-bg-paste-sink', 'true');
    sink.setAttribute('contenteditable', 'true');
    sink.setAttribute('inputmode', 'none');
    sink.setAttribute('aria-hidden', 'true');
    sink.tabIndex = -1;
    sink.style.position = 'fixed';
    sink.style.left = '-9999px';
    sink.style.top = '0px';
    sink.style.width = '1px';
    sink.style.height = '1px';
    sink.style.opacity = '0';
    sink.style.pointerEvents = 'none';
    sink.style.overflow = 'hidden';
    document.body.appendChild(sink);
  }
  return sink;
}

export interface createHandlePasteCtx {
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createHandlePaste(fnCtx: createHandlePasteCtx) {
  const {
    activeLayerId,
    hasExternalFocusSinceInternalCopyRef,
    insertImageDataUrlOnPage,
    internalClipboardRef,
    lastLassoEmptyTapPtRef,
    lastPasteHandledAtRef,
    pasteFromInternalClipboard,
    setSelectedTextId,
    showToast,
    strokeColor,
    updateActivePage
  } = fnCtx;

  const insertPastedTextOrImageUrl = (rawTxt: string): boolean => {
    const txt = rawTxt.trim();
    if (!txt) return false;
    if (
      txt === '__EXPLAINBOARDS_INTERNAL__' ||
      (internalClipboardRef.current?.copiedPlainText &&
        txt === internalClipboardRef.current.copiedPlainText)
    ) {
      return pasteFromInternalClipboard();
    }
    if (/^data:image\//i.test(txt) || /^https?:\/\/\S+\.(?:png|jpe?g|webp|gif|svg)(?:\?\S*)?$/i.test(txt)) {
      insertImageDataUrlOnPage(txt);
      return true;
    }
    const tapPt = lastLassoEmptyTapPtRef.current;
    const newTxt: TextObject = {
      id: `txt-${Date.now()}`,
      x: tapPt ? Math.max(12, Math.round(tapPt.x - 40)) : 160,
      y: tapPt ? Math.max(12, Math.round(tapPt.y - 16)) : 200,
      text: txt,
      color: strokeColor,
      fontSize: 18,
      layerId: activeLayerId,
    };
    updateActivePage((page) => ({ ...page, texts: [...(page.texts || []), newTxt] }));
    setSelectedTextId(newTxt.id);
    showToast('📥 Επικόλληση κειμένου από το πρόχειρο!');
    return true;
  };

  const readNativeIpadPasteboard = (): Promise<{ kind: 'image' | 'text' | 'empty'; dataUrl?: string; text?: string } | null> => {
    const handler = (window as any)?.webkit?.messageHandlers?.explainboardsNative;
    if (!handler || typeof handler.postMessage !== 'function') return Promise.resolve(null);
    return new Promise((resolve) => {
      let settled = false;
      const cleanup = () => {
        window.removeEventListener('explainboards:native-paste', onNativePaste as EventListener);
      };
      // Allow up to 12s for iOS 16+ "Allow Paste" confirmation dialog or Apple Universal Clipboard (Mac -> iPad) image transfer
      const timer = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(null);
      }, 12000);
      const onNativePaste = (ev: CustomEvent<{ kind: 'image' | 'text' | 'empty'; dataUrl?: string; text?: string }>) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        cleanup();
        resolve(ev.detail || null);
      };
      window.addEventListener('explainboards:native-paste', onNativePaste as EventListener);
      try {
        handler.postMessage({ type: 'read-pasteboard' });
      } catch {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          cleanup();
          resolve(null);
        }
      }
    });
  };

  let isPasteInFlight = false;

  const handlePaste = async () => {
    const nowMs = performance.now();
    if (isPasteInFlight || nowMs - lastPasteHandledAtRef.current < 260) {
      return;
    }
    isPasteInFlight = true;
    const markPasteDone = () => {
      lastPasteHandledAtRef.current = performance.now();
    };

    try {
    // 0a. Native iPadOS Capacitor bridge ONLY: check synchronously so Web/iPad Chrome/Safari NEVER lose WebKit user activation via an unnecessary await!
    const hasNativeBridge = Boolean(
      (window as any)?.webkit?.messageHandlers?.explainboardsNative &&
        typeof (window as any).webkit.messageHandlers.explainboardsNative.postMessage === 'function'
    );
    if (hasNativeBridge) {
      const nativePb = await readNativeIpadPasteboard();
      if (nativePb) {
        if (nativePb.kind === 'image' && nativePb.dataUrl) {
          markPasteDone();
          insertImageDataUrlOnPage(nativePb.dataUrl);
          return;
        }
        if (nativePb.kind === 'text' && nativePb.text && insertPastedTextOrImageUrl(nativePb.text)) {
          markPasteDone();
          return;
        }
      }
    }

    // 0b. If the user cut/copied an object inside BestNotes (or has an active Cut pending, or has NOT switched to another window/tab since then),
    //    paste directly from the internal clipboard in 0ms without calling navigator.clipboard.read() (zero browser popup!).
    //    On iPadOS/iOS Web (Chrome / Safari PWA, no native bridge) switching tabs/apps often does NOT fire blur/visibilitychange,
    //    so the "no external focus" heuristic is unreliable there: always consult the system clipboard first (our own copies
    //    write the '__EXPLAINBOARDS_INTERNAL__' marker, so internal objects are still pasted correctly when they are the newest).
    const isIosWebWithoutBridge =
      !hasNativeBridge &&
      typeof navigator !== 'undefined' &&
      (/iPad|iPhone|iPod/i.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1));
    if (!internalClipboardRef.current) {
      const restored = loadPersistedInternalClipboardSnapshot();
      if (restored) {
        internalClipboardRef.current = restored;
      }
    }
    if (
      internalClipboardRef.current &&
      (internalClipboardRef.current.wasCut ||
        (!isIosWebWithoutBridge && !hasExternalFocusSinceInternalCopyRef.current))
    ) {
      if (pasteFromInternalClipboard()) {
        markPasteDone();
        return;
      }
    }

    // 1. Single-pass read from System Clipboard (handles images, HTML <img> tags, URI lists, image URLs, and plain text in ONE call
    //    so the browser never shows a second Paste prompt or loses user activation between read() and readText()!)
    let clipboardPermissionBlocked = false;
    try {
      const cb = navigator.clipboard as Clipboard | undefined;
      if (cb && typeof cb.read === 'function') {
        const items = await cb.read();
        for (const item of items) {
          // 1a. Raw image blob — prefer browser-decodable formats first (never pick image/tiff before image/png on iPadOS!)
          const preferredImgOrder = [
            'image/png',
            'image/jpeg',
            'image/webp',
            'image/gif',
            'image/svg+xml',
          ];
          const candidateImgTypes = [
            ...preferredImgOrder.filter((t) => item.types.includes(t)),
            ...item.types.filter((t) => t.startsWith('image/') && !preferredImgOrder.includes(t)),
          ];
          for (const imgType of candidateImgTypes) {
            try {
              const blob = await item.getType(imgType);
              if (blob && blob.size > 0) {
                if (imgType === 'image/png' && internalClipboardRef.current) {
                  const ownLen = internalClipboardRef.current.copiedPngByteLength;
                  const ownW = internalClipboardRef.current.copiedPngWidth;
                  const ownH = internalClipboardRef.current.copiedPngHeight;
                  let isOwnCopiedPng = Boolean(ownLen && blob.size === ownLen);
                  if (!isOwnCopiedPng && ownW && ownH) {
                    const dims = await readPngDimensionsFromBlob(blob);
                    if (dims && dims.width === ownW && dims.height === ownH) {
                      isOwnCopiedPng = true;
                    }
                  }
                  if (isOwnCopiedPng && pasteFromInternalClipboard()) {
                    markPasteDone();
                    return;
                  }
                }
                markPasteDone();
                const reader = new FileReader();
                reader.onload = () => {
                  if (typeof reader.result === 'string') {
                    insertImageDataUrlOnPage(reader.result);
                  }
                };
                reader.readAsDataURL(blob);
                return;
              }
            } catch {
              // try next image type or fall through to text/html
            }
          }

          // 1b. HTML containing <img src="..."> (e.g. copied image from a webpage or document)
          if (item.types.includes('text/html')) {
            try {
              const htmlBlob = await item.getType('text/html');
              const htmlStr = await htmlBlob.text();
              const imgSrcMatch = htmlStr.match(/<img[^>]+src=["']([^"']+)["']/i);
              const decodedSrc = imgSrcMatch?.[1]?.replace(/&amp;/g, '&');
              if (decodedSrc && /^(?:data:image\/|https?:\/\/|blob:)/i.test(decodedSrc)) {
                markPasteDone();
                insertImageDataUrlOnPage(decodedSrc);
                return;
              }
            } catch {
              // continue to text/uri-list or text/plain
            }
          }

          // 1b-uri. text/uri-list (commonly populated by iPad Safari/Chrome on Copy Image)
          if (item.types.includes('text/uri-list')) {
            try {
              const uriBlob = await item.getType('text/uri-list');
              const uriLine = (await uriBlob.text())
                .split(/\r?\n/)
                .map((l) => l.trim())
                .find((l) => l && !l.startsWith('#'));
              if (uriLine && /^(?:data:image\/|https?:\/\/|blob:)/i.test(uriLine)) {
                markPasteDone();
                insertImageDataUrlOnPage(uriLine);
                return;
              }
            } catch {
              // continue to text/plain
            }
          }

          // 1c. Plain text inside the same ClipboardItem
          if (item.types.includes('text/plain')) {
            try {
              const txtBlob = await item.getType('text/plain');
              const txt = (await txtBlob.text()).trim();
              if (
                txt === '__EXPLAINBOARDS_INTERNAL__' ||
                (internalClipboardRef.current?.copiedPlainText &&
                  txt === internalClipboardRef.current.copiedPlainText)
              ) {
                if (pasteFromInternalClipboard()) {
                  markPasteDone();
                  return;
                }
                continue;
              }
              if (/^data:image\//i.test(txt) || /^https?:\/\/\S+\.(?:png|jpe?g|webp|gif|svg)(?:\?\S*)?$/i.test(txt)) {
                markPasteDone();
                insertImageDataUrlOnPage(txt);
                return;
              }
              if (txt) {
                markPasteDone();
                const tapPt = lastLassoEmptyTapPtRef.current;
                const newTxt: TextObject = {
                  id: `txt-${Date.now()}`,
                  x: tapPt ? Math.max(12, Math.round(tapPt.x - 40)) : 160,
                  y: tapPt ? Math.max(12, Math.round(tapPt.y - 16)) : 200,
                  text: txt,
                  color: strokeColor,
                  fontSize: 18,
                  layerId: activeLayerId,
                };
                updateActivePage((page) => ({ ...page, texts: [...(page.texts || []), newTxt] }));
                setSelectedTextId(newTxt.id);
                showToast('📥 Επικόλληση κειμένου από το πρόχειρο!');
                return;
              }
            } catch {
              // ignore
            }
          }
        }
      } else if (cb && typeof cb.readText === 'function') {
        const txt = (await cb.readText()).trim();
        if (
          txt === '__EXPLAINBOARDS_INTERNAL__' ||
          (internalClipboardRef.current?.copiedPlainText &&
            txt === internalClipboardRef.current.copiedPlainText)
        ) {
          if (pasteFromInternalClipboard()) {
            markPasteDone();
            return;
          }
        }
        if (txt && txt !== '__EXPLAINBOARDS_INTERNAL__') {
          if (/^data:image\//i.test(txt) || /^https?:\/\/\S+\.(?:png|jpe?g|webp|gif|svg)(?:\?\S*)?$/i.test(txt)) {
            insertImageDataUrlOnPage(txt);
            return;
          }
          const tapPt = lastLassoEmptyTapPtRef.current;
          const newTxt: TextObject = {
            id: `txt-${Date.now()}`,
            x: tapPt ? Math.max(12, Math.round(tapPt.x - 40)) : 160,
            y: tapPt ? Math.max(12, Math.round(tapPt.y - 16)) : 200,
            text: txt,
            color: strokeColor,
            fontSize: 18,
            layerId: activeLayerId,
          };
          updateActivePage((page) => ({ ...page, texts: [...(page.texts || []), newTxt] }));
          setSelectedTextId(newTxt.id);
          showToast('📥 Επικόλληση κειμένου από το πρόχειρο!');
          return;
        }
      }
    } catch (err: any) {
      const errName = String(err?.name || '');
      if (errName === 'NotAllowedError' || errName === 'SecurityError') {
        clipboardPermissionBlocked = true;
      }
      // Fall back to internal clipboard if system clipboard permission is declined or empty
    }

    // 2. Fallback: try triggering a native paste event via the invisible offscreen sink (works in some WKWebView contexts)
    try {
      const beforeTs = lastPasteHandledAtRef.current;
      const sink = getOrCreateHiddenPasteSink();
      if (sink) {
        sink.innerHTML = '';
        sink.focus({ preventScroll: true });
        document.execCommand?.('paste');
        sink.blur();
        if (lastPasteHandledAtRef.current > beforeTs) {
          return;
        }
      }
    } catch {
      // ignore
    }

    // 3. Fallback: Paste from Internal ExplainBoards Clipboard (strokes, image, or text box)
    //    On iPad Web, never resurrect a stale internal object when the browser blocked reading a NEWER external clipboard.
    const internalIsStaleOnIosWeb =
      isIosWebWithoutBridge &&
      clipboardPermissionBlocked &&
      hasExternalFocusSinceInternalCopyRef.current &&
      !internalClipboardRef.current?.wasCut;
    if (!internalIsStaleOnIosWeb && pasteFromInternalClipboard()) {
      markPasteDone();
      return;
    }

    if (clipboardPermissionBlocked) {
      showToast('ℹ️ Ο browser του iPad μπλοκάρει το κουμπί για εξωτερικές εικόνες — πάτα Cmd+V για άμεση επικόλληση!');
      return;
    }

    showToast('ℹ️ Το πρόχειρο είναι κενό (Κάνε Copy εικόνας/κειμένου ή επίλεξε σχήμα με Lasso)!');
    } finally {
      isPasteInFlight = false;
    }
  };

  return handlePaste;
}

export interface createHandleUngroupSelectedCtx {
  activePage: NotePage;
  selectedImageId: string | null;
  selectedImageIds: string[];
  selectedLassoTextIds: string[];
  selectedStrokeIds: string[];
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createHandleUngroupSelected(fnCtx: createHandleUngroupSelectedCtx) {
  const {
    activePage,
    isReadyMadeSimComponent,
    selectedImageId,
    selectedImageIds,
    selectedLassoTextIds,
    selectedStrokeIds,
    selectedTextId,
    showToast,
    updateActivePage
  } = fnCtx;

  const handleUngroupSelected = () => {
    const effectiveImgIds =
      selectedImageIds.length > 0 ? selectedImageIds : selectedImageId ? [selectedImageId] : [];
    const effectiveTextIds =
      selectedLassoTextIds.length > 0
        ? selectedLassoTextIds
        : selectedTextId
        ? [selectedTextId]
        : [];
    if (
      selectedStrokeIds.length === 0 &&
      effectiveImgIds.length === 0 &&
      effectiveTextIds.length === 0
    ) {
      return;
    }
    const grpSet = new Set<string>();
    for (const s of activePage.strokes) {
      if (selectedStrokeIds.includes(s.id) && s.groupId) grpSet.add(s.groupId);
    }
    for (const im of activePage.images || []) {
      if (effectiveImgIds.includes(im.id) && im.groupId) grpSet.add(im.groupId);
    }
    for (const t of activePage.texts || []) {
      if (effectiveTextIds.includes(t.id) && t.groupId && !t.groupId.startsWith('math-graph-grp-')) {
        grpSet.add(t.groupId);
      }
    }
    const targetStrokes = activePage.strokes.filter(
      (s) => selectedStrokeIds.includes(s.id) || (s.groupId && grpSet.has(s.groupId))
    );
    const comps = getCircuitComponentsWithTerminals(targetStrokes);
    const isMacroCircuitGroup =
      comps.length > 1 ||
      (comps.length === 1 &&
        targetStrokes.some((s) => !comps[0].strokeIds.includes(s.id)));

    // Prevent ungrouping a single ready-made simulation component / stencil
    if (
      effectiveImgIds.length === 0 &&
      effectiveTextIds.length === 0 &&
      !isMacroCircuitGroup &&
      isReadyMadeSimComponent(targetStrokes, activePage)
    ) {
      showToast('ℹ️ Τα έτοιμα στοιχεία προσομοίωσης παραμένουν ενιαία σχήματα.');
      return;
    }

    const compGroupMap = new Map<string, string>();
    if (isMacroCircuitGroup) {
      for (const c of comps) {
        if (c.strokeIds.length > 1) {
          const subGrpId = `grp-comp-${c.kind}-${c.strokeIds[0]}`;
          for (const sid of c.strokeIds) {
            compGroupMap.set(sid, subGrpId);
          }
        }
      }
    }
    updateActivePage((page) => ({
      ...page,
      strokes: page.strokes.map((s) =>
        selectedStrokeIds.includes(s.id) || (s.groupId && grpSet.has(s.groupId))
          ? { ...s, groupId: compGroupMap.get(s.id) }
          : s
      ),
      images: (page.images || []).map((im) =>
        effectiveImgIds.includes(im.id) || (im.groupId && grpSet.has(im.groupId))
          ? { ...im, groupId: undefined }
          : im
      ),
      texts: (page.texts || []).map((t) =>
        effectiveTextIds.includes(t.id) ||
        (t.groupId && !t.groupId.startsWith('math-graph-grp-') && grpSet.has(t.groupId))
          ? { ...t, groupId: undefined }
          : t
      ),
    }));
    showToast('🔓 Ungroup ολοκληρώθηκε!');
  };

  return handleUngroupSelected;
}

export interface createAdjustSelectedWaveAxesGuidesCtx {
  selectedStrokeIds: string[];
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createAdjustSelectedWaveAxesGuides(fnCtx: createAdjustSelectedWaveAxesGuidesCtx) {
  const {
    activeNodeStrokeId,
    lastCreatedShapeIdsRef,
    resolveWaveAxesDiagram,
    selectedStrokeIds,
    updateActivePage
  } = fnCtx;

  const adjustSelectedWaveAxesGuides = (action: 'narrow' | 'widen' | 'symmetrize') => {
      const candidateIds =
        selectedStrokeIds.length > 0
          ? selectedStrokeIds
          : activeNodeStrokeId
          ? [activeNodeStrokeId]
          : lastCreatedShapeIdsRef.current;
      updateActivePage((page) => {
        const diag = resolveWaveAxesDiagram(page, candidateIds);
        if (!diag || !diag.guideTop || !diag.guideBottom) return page;
        const maxAllowedAmp = Math.max(12, Math.min(diag.tMid - 8, diag.axisLen - 8 - diag.tMid));
        const curTopAmp = Math.max(8, diag.tMid - diag.tTop);
        const curBotAmp = Math.max(8, diag.tBot - diag.tMid);
        let nextTopT = diag.tTop;
        let nextBotT = diag.tBot;
        if (action === 'symmetrize') {
          const avgAmp = Math.max(10, Math.min(maxAllowedAmp, (curTopAmp + curBotAmp) / 2));
          nextTopT = diag.tMid - avgAmp;
          nextBotT = diag.tMid + avgAmp;
        } else {
          const step = Math.max(6, Math.round(diag.axisLen * 0.055));
          const delta = action === 'narrow' ? -step : step;
          const newTopAmp = Math.max(10, Math.min(maxAllowedAmp, curTopAmp + delta));
          const newBotAmp = Math.max(10, Math.min(maxAllowedAmp, curBotAmp + delta));
          nextTopT = diag.tMid - newTopAmp;
          nextBotT = diag.tMid + newBotAmp;
        }
        const dTop = nextTopT - diag.tTop;
        const dBot = nextBotT - diag.tBot;
        return {
          ...page,
          strokes: page.strokes.map((s) => {
            if (s.groupId !== diag.groupId) return s;
            if (s.shapeType === 'wave-guide-top') {
              return {
                ...s,
                points: s.points.map((p) => ({
                  ...p,
                  x: p.x + dTop * diag.ux,
                  y: p.y + dTop * diag.uy,
                  cx: undefined,
                  cy: undefined,
                  inDx: undefined,
                  inDy: undefined,
                  outDx: undefined,
                  outDy: undefined,
                })),
              };
            }
            if (s.shapeType === 'wave-guide-bottom') {
              return {
                ...s,
                points: s.points.map((p) => ({
                  ...p,
                  x: p.x + dBot * diag.ux,
                  y: p.y + dBot * diag.uy,
                  cx: undefined,
                  cy: undefined,
                  inDx: undefined,
                  inDy: undefined,
                  outDx: undefined,
                  outDy: undefined,
                })),
              };
            }
            return s;
          }),
        };
      });
    };

  return adjustSelectedWaveAxesGuides;
}

export interface createApplyWidthToSelectionCtx {
  selectedStrokeIds: string[];
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createApplyWidthToSelection(fnCtx: createApplyWidthToSelectionCtx) {
  const {
    activeNodeStrokeId,
    activeTool,
    lastCreatedShapeIdsRef,
    selectedStrokeIds,
    setStrokeWidth,
    updateActivePage
  } = fnCtx;

  const applyWidthToSelection = (w: number) => {
      setStrokeWidth(w);
      const baseIds =
        selectedStrokeIds.length > 0
          ? selectedStrokeIds
          : activeNodeStrokeId
          ? [activeNodeStrokeId]
          : activeTool === 'shape' && lastCreatedShapeIdsRef.current.length > 0
          ? lastCreatedShapeIdsRef.current
          : [];
      if (baseIds.length === 0) return;

      updateActivePage((page) => {
        const baseSet = new Set(baseIds);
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
        return {
          ...page,
          strokes: page.strokes.map((s) => {
            if (baseSet.has(s.id) || (s.groupId && groupIds.has(s.groupId))) {
              if (
                s.groupId &&
                s.groupId.startsWith('math-graph-grp-') &&
                (s.shapeType === 'wave-axis-x' ||
                  s.shapeType === 'wave-axis-y' ||
                  s.shapeType === 'wave-guide-top' ||
                  s.shapeType === 'wave-guide-bottom' ||
                  s.id.startsWith('math-graph-lbl-'))
              ) {
                return s;
              }
              return { ...s, width: w };
            }
            return s;
          }),
        };
      });
    };

  return applyWidthToSelection;
}

export interface createApplyLineStyleToSelectionCtx {
  selectedStrokeIds: string[];
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createApplyLineStyleToSelection(fnCtx: createApplyLineStyleToSelectionCtx) {
  const {
    activeNodeStrokeId,
    activeTool,
    lastCreatedShapeIdsRef,
    selectedStrokeIds,
    setArrowEnd,
    setLineStyle,
    updateActivePage
  } = fnCtx;

  const applyLineStyleToSelection = (ls: LineStyleType, nextArrowEnd?: boolean) => {
      setLineStyle(ls);
      if (nextArrowEnd !== undefined) {
        setArrowEnd(nextArrowEnd);
      }
      const baseIds =
        selectedStrokeIds.length > 0
          ? selectedStrokeIds
          : activeNodeStrokeId
          ? [activeNodeStrokeId]
          : activeTool === 'shape' && lastCreatedShapeIdsRef.current.length > 0
          ? lastCreatedShapeIdsRef.current
          : [];
      if (baseIds.length === 0) return;

      updateActivePage((page) => {
        const baseSet = new Set(baseIds);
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
        return {
          ...page,
          strokes: page.strokes.map((s) => {
            if (baseSet.has(s.id) || (s.groupId && groupIds.has(s.groupId))) {
              if (
                s.groupId &&
                s.groupId.startsWith('math-graph-grp-') &&
                (s.shapeType === 'wave-axis-x' ||
                  s.shapeType === 'wave-axis-y' ||
                  s.shapeType === 'wave-guide-top' ||
                  s.shapeType === 'wave-guide-bottom' ||
                  s.id.startsWith('math-graph-lbl-'))
              ) {
                return s;
              }
              return {
                ...s,
                lineStyle: ls,
                arrowEnd: nextArrowEnd !== undefined ? nextArrowEnd : s.arrowEnd,
              };
            }
            return s;
          }),
        };
      });
    };

  return applyLineStyleToSelection;
}

export interface createApplyFillTransparencyToSelectionCtx {
  activePage: NotePage;
  selectedStrokeIds: string[];
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createApplyFillTransparencyToSelection(fnCtx: createApplyFillTransparencyToSelectionCtx) {
  const {
    activeNodeStrokeId,
    activePage,
    activeTool,
    editingTextId,
    fillColor,
    lastCreatedShapeIdsRef,
    selectedStrokeIds,
    selectedTextId,
    setFillTransparency,
    strokeColor,
    suppressNextUndoRecordRef,
    updateActivePage
  } = fnCtx;

  const applyFillTransparencyToSelection = (rawNextTrans: number) => {
      const nextTrans = Math.max(0, Math.min(95, Math.round(rawNextTrans / 5) * 5));
      setFillTransparency(nextTrans);

      const baseIds =
        selectedStrokeIds.length > 0
          ? selectedStrokeIds
          : activeNodeStrokeId
          ? [activeNodeStrokeId]
          : (activeTool === 'shape' || activeTool === 'pen' || activeTool === 'pencil') &&
            lastCreatedShapeIdsRef.current.length > 0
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
        suppressNextUndoRecordRef.current = false;
        updateActivePage(
          (page) => ({
            ...page,
            texts: (page.texts || []).map((t) =>
              t.id === targetTextObj.id
                ? { ...t, fillStyle: 'solid', fillTransparency: nextTrans }
                : t
            ),
          }),
          true
        );
        return;
      }

      if (targetStrokes.length > 0) {
        updateActivePage((page) => ({
          ...page,
          strokes: page.strokes.map((s) => {
            if (!(baseSet.has(s.id) || (s.groupId && groupIds.has(s.groupId)))) return s;
            if (s.shapeType === 'fan') {
              if (s.points.length === 2) return s;
              return { ...s, fillStyle: 'solid', fillColor: '#cbd5e1', fillTransparency: 20 };
            }
            if (s.shapeType === 'fan-blade' || s.shapeType === 'fan-hub') {
              return {
                ...s,
                fillStyle: 'solid',
                fillColor: s.color,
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
              return { ...s, fillStyle: 'solid', fillColor: s.color, fillTransparency: 0, fillGradient: 0 };
            }
            if (s.shapeType === 'banner-detail' || s.shapeType === 'banner-shade-soft' || s.shapeType === 'banner-accent-shade') {
              return s;
            }
            if (s.shapeType === 'banner-body') {
              return {
                ...s,
                color: '#111827',
                fillStyle: s.fillStyle && s.fillStyle !== 'none' ? s.fillStyle : 'solid',
                fillColor: s.fillColor || fillColor || strokeColor || '#2563eb',
                fillTransparency: nextTrans,
              };
            }
            if (s.isShape || isFreehandLoopClosed(s.points, true)) {
              return {
                ...s,
                fillStyle: s.fillStyle && s.fillStyle !== 'none' ? s.fillStyle : 'solid',
                fillColor: s.color,
                fillTransparency: nextTrans,
              };
            }
            return s;
          }),
        }));
      }
    };

  return applyFillTransparencyToSelection;
}

export interface createApplyFillGradientToSelectionCtx {
  activePage: NotePage;
  selectedStrokeIds: string[];
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createApplyFillGradientToSelection(fnCtx: createApplyFillGradientToSelectionCtx) {
  const {
    activeNodeStrokeId,
    activePage,
    activeTool,
    fillTransparency,
    lastCreatedShapeIdsRef,
    selectedStrokeIds,
    setFillGradient,
    suppressNextUndoRecordRef,
    updateActivePage
  } = fnCtx;

  const applyFillGradientToSelection = (rawGrad: number) => {
      const nextGrad = Math.max(0, Math.min(100, Math.round(rawGrad / 5) * 5));
      setFillGradient(nextGrad);

      const baseIds =
        selectedStrokeIds.length > 0
          ? selectedStrokeIds
          : activeTool === 'direct-node' && activeNodeStrokeId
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

      if (targetStrokes.length > 0) {
        suppressNextUndoRecordRef.current = false;
        updateActivePage(
          (page) => ({
            ...page,
            strokes: page.strokes.map((s) => {
              if (!(baseSet.has(s.id) || (s.groupId && groupIds.has(s.groupId)))) return s;
              if (
                s.shapeType === 'fan' ||
                s.shapeType === 'fan-blade' ||
                s.shapeType === 'fan-hub' ||
                s.shapeType === 'ammeter-needle' ||
                s.shapeType === 'voltmeter-needle' ||
                s.shapeType === 'banner-accent-solid' ||
                s.shapeType === 'banner-accent-shade' ||
                s.shapeType === 'banner-shade-soft' ||
                s.shapeType === 'banner-detail'
              ) {
                return s;
              }
              if (s.isShape || isFreehandLoopClosed(s.points, true)) {
                return {
                  ...s,
                  fillStyle: s.fillStyle && s.fillStyle !== 'none' ? s.fillStyle : 'solid',
                  fillColor: s.fillColor || s.color,
                  fillTransparency: s.fillTransparency ?? fillTransparency,
                  fillGradient: nextGrad,
                };
              }
              return s;
            }),
          }),
          true
        );
      }
    };

  return applyFillGradientToSelection;
}
