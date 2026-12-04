import type React from "react";
import { AtomSimConfig, ImageObject, NotePage, StrokeObject, TextFontStyle, TextObject, getEffectivePaperColor, getPageLogicalHeight, getPageLogicalWidth, isDarkPaperColor } from "../../types/note";
import { analyzeTypedChemistryWithGemini, formatGreekPseudocodeIfDetected, getUnifiedOcrErrorMessage, splitAndCleanMathLatexLines, transcribeEquationForGraphWithGemini, transcribeHandwrittenChemistryWithGemini, transcribeHandwrittenCodeWithGemini, transcribeHandwrittenMathWithGemini, transcribeHandwrittenStrokesWithGemini } from "../../utils/geometryAndAlgorithms";
import { trackAiAction } from "../../features/admin";
import { getCachedMathGraphEngine, loadMathGraphEngine } from "../mathGraphs/lazyMathGraphs";
import type { MathGraphModule } from "../mathGraphs/lazyMathGraphs";
import { buildAtomNodesAndBondsForTerm, formatChemEquationText, get3DMoleculeModel, normalizeHandwrittenCompoundFormula, parseChemicalReactionToAtomSetup, registerAiChemValidation, validateAndCorrectChemicalEquation } from "../../utils/periodicTableData";
import { extractReactionCharColorsFromStrokes } from "./chemReactionColorExtractor";
import { checkAiCallAllowed, incrementAiUsage, syncUserAiUsageToCloud } from "../../features/plans";
import type { SavedLibraryItem } from "../../components/panels/ShapeLibraryPanel";
import type { Notebook } from "../../types/note";

export interface createHandleConvertLassoToCalligraphicCtx {
  activeNotebook: Notebook;
  activePage: NotePage;
  getStrokeBounds: (stroke: StrokeObject) => { minX: number; minY: number; maxX: number; maxY: number };
  selectedImageId: string | null;
  selectedImageIds: string[];
  selectedStrokeIds: string[];
  setSelectedImageIds: React.Dispatch<React.SetStateAction<string[]>>;
  setSelectedStrokeIds: React.Dispatch<React.SetStateAction<string[]>>;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createHandleConvertLassoToCalligraphic(fnCtx: createHandleConvertLassoToCalligraphicCtx) {
  const {
    activeLayerId,
    activeNodeStrokeId,
    activeNotebook,
    activePage,
    computeMaxFitFontSizeForBox,
    consumeAiQuotaOrOpenModal,
    currentUser,
    drawStrokeOnContext,
    getStrokeBounds,
    isAiUnavailable,
    isConvertingHandwriting,
    loadImageElementForOcr,
    reflowTextForResponsiveBox,
    selectedImageId,
    selectedImageIds,
    selectedStrokeIds,
    setActiveNodeStrokeId,
    setIsConvertingHandwriting,
    setSelectedImageId,
    setSelectedImageIds,
    setSelectedStrokeIds,
    setSelectedTextId,
    setShowToolSubBar,
    setTextBold,
    setTextFontFamily,
    setTextFontSize,
    showToast,
    strokeColor,
    updateActivePage
  } = fnCtx;

  const handleConvertLassoToCalligraphic = async () => {
    if (isConvertingHandwriting) return;
    const baseIds =
      selectedStrokeIds.length > 0
        ? selectedStrokeIds
        : activeNodeStrokeId
        ? [activeNodeStrokeId]
        : [];
    const effImgIds =
      selectedImageIds.length > 0
        ? selectedImageIds
        : selectedImageId
        ? [selectedImageId]
        : [];
    const baseSet = new Set(baseIds);
    const imgIdSet = new Set(effImgIds);
    const groupIds = new Set<string>();
    for (const s of activePage.strokes) {
      if (baseSet.has(s.id) && s.groupId) groupIds.add(s.groupId);
    }
    for (const im of activePage.images || []) {
      if (imgIdSet.has(im.id) && im.groupId) groupIds.add(im.groupId);
    }
    const selStrokes = activePage.strokes.filter(
      (s) => baseSet.has(s.id) || (s.groupId && groupIds.has(s.groupId))
    );
    const selImages = (activePage.images || []).filter(
      (im) => imgIdSet.has(im.id) || (im.groupId && groupIds.has(im.groupId))
    );
    if (selStrokes.length === 0 && selImages.length === 0) {
      if (isAiUnavailable) {
        consumeAiQuotaOrOpenModal('textOCR');
        return;
      }
      showToast('ℹ️ Επίλεξε πρώτα με το Λάσο το χειρόγραφο κείμενο ή μια εικόνα με κείμενο για μετατροπή σε Κείμενο OCR!');
      return;
    }
    if (!consumeAiQuotaOrOpenModal('textOCR')) return;
    trackAiAction('text', currentUser);

    // Filter out tiny accidental stray dots (w < 9 && h < 9) that sit far (> 24px) above/below the main equation strokes
    // so an accidental pen tap on the canvas never makes the OCR model hallucinate a 2nd line
    const strokeWithBounds = selStrokes.map((st) => ({ st, b: getStrokeBounds(st) }));
    const substantialBounds = strokeWithBounds.filter(
      ({ b }) => b.maxX - b.minX >= 9 || b.maxY - b.minY >= 9
    );
    let mainMinY = Infinity;
    let mainMaxY = -Infinity;
    for (const { b } of substantialBounds) {
      if (b.minY < mainMinY) mainMinY = b.minY;
      if (b.maxY > mainMaxY) mainMaxY = b.maxY;
    }
    const ocrStrokes =
      substantialBounds.length > 0
        ? strokeWithBounds
            .filter(({ b }) => {
              const isTinyDot = b.maxX - b.minX < 9 && b.maxY - b.minY < 9;
              if (!isTinyDot) return true;
              return b.maxY >= mainMinY - 24 && b.minY <= mainMaxY + 24;
            })
            .map(({ st }) => st)
        : selStrokes;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const st of ocrStrokes) {
      const b = getStrokeBounds(st);
      if (b.minX < minX) minX = b.minX;
      if (b.minY < minY) minY = b.minY;
      if (b.maxX > maxX) maxX = b.maxX;
      if (b.maxY > maxY) maxY = b.maxY;
    }
    for (const im of selImages) {
      if (im.clipPolygon && im.clipPolygon.length >= 3) {
        for (const pt of im.clipPolygon) {
          const px = im.x + pt.x;
          const py = im.y + pt.y;
          if (px < minX) minX = px;
          if (py < minY) minY = py;
          if (px > maxX) maxX = px;
          if (py > maxY) maxY = py;
        }
      } else {
        if (im.x < minX) minX = im.x;
        if (im.y < minY) minY = im.y;
        if (im.x + im.width > maxX) maxX = im.x + im.width;
        if (im.y + im.height > maxY) maxY = im.y + im.height;
      }
    }
    if (!Number.isFinite(minX) || !Number.isFinite(minY)) return;

    setIsConvertingHandwriting(true);
    showToast('✍️ Κείμενο OCR: Αναγνώριση ελληνικού χειρόγραφου κειμένου...');

    try {
      const loadedImgs = await Promise.all(
        selImages.map(async (im) => ({
          im,
          el: await loadImageElementForOcr(im.dataUrl),
        }))
      );

      const pad = 32;
      const rawW = Math.max(48, Math.ceil(maxX - minX));
      const rawH = Math.max(32, Math.ceil(maxY - minY));
      const scale = 2;
      const cropCanvas = document.createElement('canvas');
      cropCanvas.width = (rawW + pad * 2) * scale;
      cropCanvas.height = (rawH + pad * 2) * scale;
      const cropCtx = cropCanvas.getContext('2d');
      if (!cropCtx) return;

      cropCtx.fillStyle = '#ffffff';
      cropCtx.fillRect(0, 0, cropCanvas.width, cropCanvas.height);
      cropCtx.save();
      cropCtx.scale(scale, scale);
      cropCtx.translate(-minX + pad, -minY + pad);
      for (const { im, el } of loadedImgs) {
        if (!el) continue;
        cropCtx.save();
        if (im.rotation) {
          const icx = im.x + im.width / 2;
          const icy = im.y + im.height / 2;
          cropCtx.translate(icx, icy);
          cropCtx.rotate((im.rotation * Math.PI) / 180);
          cropCtx.translate(-icx, -icy);
        }
        if (im.clipPolygon && im.clipPolygon.length >= 3) {
          cropCtx.beginPath();
          cropCtx.moveTo(im.x + im.clipPolygon[0].x, im.y + im.clipPolygon[0].y);
          for (let i = 1; i < im.clipPolygon.length; i++) {
            cropCtx.lineTo(im.x + im.clipPolygon[i].x, im.y + im.clipPolygon[i].y);
          }
          cropCtx.closePath();
          cropCtx.clip();
        }
        cropCtx.drawImage(el, im.x, im.y, im.width, im.height);
        cropCtx.restore();
      }
      for (const st of ocrStrokes) {
        drawStrokeOnContext(cropCtx, st);
      }
      cropCtx.restore();

      const cropDataUrl = cropCanvas.toDataURL('image/png');
      const transcribed = await Promise.race([
        transcribeHandwrittenStrokesWithGemini(cropDataUrl, activeNotebook?.title || ''),
        new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 28000)),
      ]);
      if (!transcribed || !transcribed.trim()) {
        showToast(getUnifiedOcrErrorMessage());
        return;
      }

      const rawCleanText = transcribed.trim();
      const reflowedText = reflowTextForResponsiveBox(rawCleanText);
      const dominantColor = selStrokes[0]?.color || strokeColor || '#1e293b';
      const targetLayerId = selStrokes[0]?.layerId || selImages[0]?.layerId || activeLayerId;
      const chosenFont: TextFontStyle = 'marker';
      const boxX = Math.max(12, Math.round(minX));
      const boxY = Math.max(12, Math.round(minY));
      const pW = getPageLogicalWidth(activePage);
      const pH = getPageLogicalHeight(activePage);
      const initBoxW = Math.max(160, Math.min(pW - boxX - 12, Math.round(maxX - minX + 32)));
      const initBoxH = Math.max(48, Math.min(pH - boxY - 12, Math.round(maxY - minY + 24)));
      const finalFontSize = Math.max(
        18,
        Math.min(
          64,
          computeMaxFitFontSizeForBox(reflowedText, chosenFont, false, initBoxW, initBoxH)
        )
      );

      const newTxt: TextObject = {
        id: `txt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        x: boxX,
        y: boxY,
        boxWidth: initBoxW,
        boxHeight: initBoxH,
        text: reflowedText,
        isMath: false,
        color: dominantColor,
        fontSize: finalFontSize,
        bold: false,
        fontFamily: chosenFont,
        layerId: targetLayerId,
      };

      const removeStrokeSet = new Set(selStrokes.map((s) => s.id));
      const removeImageSet = new Set(selImages.map((im) => im.id));
      updateActivePage((page) => ({
        ...page,
        strokes: page.strokes.filter((s) => !removeStrokeSet.has(s.id)),
        images: (page.images || []).filter((im) => !removeImageSet.has(im.id)),
        texts: [...(page.texts || []), newTxt],
      }));

      setSelectedStrokeIds([]);
      setSelectedImageIds([]);
      setSelectedImageId(null);
      setActiveNodeStrokeId(null);
      setSelectedTextId(newTxt.id);
      setTextFontFamily(chosenFont);
      setTextBold(false);
      setTextFontSize(finalFontSize);
      setShowToolSubBar(true);
      showToast('✍️ Κείμενο OCR: Το χειρόγραφο μετατράπηκε σε Πένα! (Ctrl+Z για αναίρεση)');
    } finally {
      setIsConvertingHandwriting(false);
    }
  };

  return handleConvertLassoToCalligraphic;
}

export interface createHandleConvertLassoToCodeOCRCtx {
  activeNotebook: Notebook;
  activePage: NotePage;
  getStrokeBounds: (stroke: StrokeObject) => { minX: number; minY: number; maxX: number; maxY: number };
  selectedImageId: string | null;
  selectedImageIds: string[];
  selectedStrokeIds: string[];
  setSelectedImageIds: React.Dispatch<React.SetStateAction<string[]>>;
  setSelectedStrokeIds: React.Dispatch<React.SetStateAction<string[]>>;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createHandleConvertLassoToCodeOCR(fnCtx: createHandleConvertLassoToCodeOCRCtx) {
  const {
    activeLayerId,
    activeNodeStrokeId,
    activeNotebook,
    activePage,
    computeMaxFitFontSizeForBox,
    consumeAiQuotaOrOpenModal,
    currentUser,
    drawStrokeOnContext,
    getStrokeBounds,
    isAiUnavailable,
    isConvertingHandwriting,
    loadImageElementForOcr,
    measureWrappedTextLayout,
    selectedImageId,
    selectedImageIds,
    selectedStrokeIds,
    setActiveNodeStrokeId,
    setIsConvertingHandwriting,
    setSelectedImageId,
    setSelectedImageIds,
    setSelectedStrokeIds,
    setSelectedTextId,
    setShowToolSubBar,
    setTextBold,
    setTextFontFamily,
    setTextFontSize,
    showToast,
    strokeColor,
    updateActivePage
  } = fnCtx;

  const handleConvertLassoToCodeOCR = async () => {
    if (isConvertingHandwriting) return;
    const baseIds =
      selectedStrokeIds.length > 0
        ? selectedStrokeIds
        : activeNodeStrokeId
        ? [activeNodeStrokeId]
        : [];
    const effImgIds =
      selectedImageIds.length > 0
        ? selectedImageIds
        : selectedImageId
        ? [selectedImageId]
        : [];
    const baseSet = new Set(baseIds);
    const imgIdSet = new Set(effImgIds);
    const groupIds = new Set<string>();
    for (const s of activePage.strokes) {
      if (baseSet.has(s.id) && s.groupId) groupIds.add(s.groupId);
    }
    for (const im of activePage.images || []) {
      if (imgIdSet.has(im.id) && im.groupId) groupIds.add(im.groupId);
    }
    const selStrokes = activePage.strokes.filter(
      (s) => baseSet.has(s.id) || (s.groupId && groupIds.has(s.groupId))
    );
    const selImages = (activePage.images || []).filter(
      (im) => imgIdSet.has(im.id) || (im.groupId && groupIds.has(im.groupId))
    );
    if (selStrokes.length === 0 && selImages.length === 0) {
      if (isAiUnavailable) {
        consumeAiQuotaOrOpenModal('Κώδικας OCR');
        return;
      }
      showToast('ℹ️ Επίλεξε πρώτα με το Λάσο τον χειρόγραφο κώδικα ή μια εικόνα με Ψευδογλώσσα/Κώδικα!');
      return;
    }
    if (!consumeAiQuotaOrOpenModal('Κώδικας OCR')) return;
    trackAiAction('math', currentUser);

    const strokeWithBounds = selStrokes.map((st) => ({ st, b: getStrokeBounds(st) }));
    const substantialBounds = strokeWithBounds.filter(
      ({ b }) => b.maxX - b.minX >= 9 || b.maxY - b.minY >= 9
    );
    let mainMinY = Infinity;
    let mainMaxY = -Infinity;
    for (const { b } of substantialBounds) {
      if (b.minY < mainMinY) mainMinY = b.minY;
      if (b.maxY > mainMaxY) mainMaxY = b.maxY;
    }
    const ocrStrokes =
      substantialBounds.length > 0
        ? strokeWithBounds
            .filter(({ b }) => {
              const isTinyDot = b.maxX - b.minX < 9 && b.maxY - b.minY < 9;
              if (!isTinyDot) return true;
              return b.maxY >= mainMinY - 24 && b.minY <= mainMaxY + 24;
            })
            .map(({ st }) => st)
        : selStrokes;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const st of ocrStrokes) {
      const b = getStrokeBounds(st);
      if (b.minX < minX) minX = b.minX;
      if (b.minY < minY) minY = b.minY;
      if (b.maxX > maxX) maxX = b.maxX;
      if (b.maxY > maxY) maxY = b.maxY;
    }
    for (const im of selImages) {
      if (im.clipPolygon && im.clipPolygon.length >= 3) {
        for (const pt of im.clipPolygon) {
          const px = im.x + pt.x;
          const py = im.y + pt.y;
          if (px < minX) minX = px;
          if (py < minY) minY = py;
          if (px > maxX) maxX = px;
          if (py > maxY) maxY = py;
        }
      } else {
        if (im.x < minX) minX = im.x;
        if (im.y < minY) minY = im.y;
        if (im.x + im.width > maxX) maxX = im.x + im.width;
        if (im.y + im.height > maxY) maxY = im.y + im.height;
      }
    }
    if (!Number.isFinite(minX) || !Number.isFinite(minY)) return;

    setIsConvertingHandwriting(true);
    showToast('💻 Κώδικας OCR: Αναγνώριση κώδικα / Ψευδογλώσσας ΑΕΠΠ με εσοχές...');

    try {
      const loadedImgs = await Promise.all(
        selImages.map(async (im) => ({
          im,
          el: await loadImageElementForOcr(im.dataUrl),
        }))
      );

      const pad = 32;
      const rawW = Math.max(48, Math.ceil(maxX - minX));
      const rawH = Math.max(32, Math.ceil(maxY - minY));
      const scale = 2;
      const cropCanvas = document.createElement('canvas');
      cropCanvas.width = (rawW + pad * 2) * scale;
      cropCanvas.height = (rawH + pad * 2) * scale;
      const cropCtx = cropCanvas.getContext('2d');
      if (!cropCtx) return;

      cropCtx.fillStyle = '#ffffff';
      cropCtx.fillRect(0, 0, cropCanvas.width, cropCanvas.height);
      cropCtx.save();
      cropCtx.scale(scale, scale);
      cropCtx.translate(-minX + pad, -minY + pad);
      for (const { im, el } of loadedImgs) {
        if (!el) continue;
        cropCtx.save();
        if (im.rotation) {
          const icx = im.x + im.width / 2;
          const icy = im.y + im.height / 2;
          cropCtx.translate(icx, icy);
          cropCtx.rotate((im.rotation * Math.PI) / 180);
          cropCtx.translate(-icx, -icy);
        }
        if (im.clipPolygon && im.clipPolygon.length >= 3) {
          cropCtx.beginPath();
          cropCtx.moveTo(im.x + im.clipPolygon[0].x, im.y + im.clipPolygon[0].y);
          for (let i = 1; i < im.clipPolygon.length; i++) {
            cropCtx.lineTo(im.x + im.clipPolygon[i].x, im.y + im.clipPolygon[i].y);
          }
          cropCtx.closePath();
          cropCtx.clip();
        }
        cropCtx.drawImage(el, im.x, im.y, im.width, im.height);
        cropCtx.restore();
      }
      for (const st of ocrStrokes) {
        drawStrokeOnContext(cropCtx, st);
      }
      cropCtx.restore();

      const cropDataUrl = cropCanvas.toDataURL('image/png');
      const transcribed = await Promise.race([
        transcribeHandwrittenCodeWithGemini(cropDataUrl, activeNotebook?.title || ''),
        new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 28000)),
      ]);
      if (!transcribed || !transcribed.trim()) {
        showToast(getUnifiedOcrErrorMessage());
        return;
      }

      const rawCleanText = transcribed
        .replace(/\r\n?/g, '\n')
        .replace(/^\n+|\n+$/g, '')
        .trimEnd();
      const { text: formattedCode, isPseudocode } = formatGreekPseudocodeIfDetected(rawCleanText);
      const finalCodeText = isPseudocode
        ? formattedCode
        : rawCleanText
            .split('\n')
            .map((line) => `${line.replace(/\t/g, '    ')}\u200B`)
            .join('\n');
      const dominantColor =
        selStrokes.length > 0 ? selStrokes[0]?.color || strokeColor || '#1e293b' : '#1e293b';
      const targetLayerId = selStrokes[0]?.layerId || selImages[0]?.layerId || activeLayerId;
      const chosenFont: TextFontStyle = 'marker';
      const boxX = Math.max(12, Math.round(minX));
      const boxY = Math.max(12, Math.round(minY));
      const pW = getPageLogicalWidth(activePage);
      const pH = getPageLogicalHeight(activePage);
      const maxAvailW = Math.max(160, pW - boxX - 12);
      const maxAvailH = Math.max(48, pH - boxY - 12);
      const baseBoxW = Math.max(260, Math.min(maxAvailW, Math.round(maxX - minX + 96)));
      const baseBoxH = Math.max(48, Math.min(maxAvailH, Math.round(maxY - minY + 24)));
      const finalFontSize = Math.max(
        18,
        Math.min(
          64,
          computeMaxFitFontSizeForBox(finalCodeText, chosenFont, false, baseBoxW, baseBoxH)
        )
      );
      const measuredLayout = measureWrappedTextLayout(
        finalCodeText,
        chosenFont,
        false,
        finalFontSize,
        maxAvailW
      );
      const initBoxW = Math.max(baseBoxW, Math.min(maxAvailW, measuredLayout.tightW + 16));
      const initBoxH = Math.max(baseBoxH, Math.min(maxAvailH, measuredLayout.tightH + 8));

      const newTxt: TextObject = {
        id: `txt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        x: boxX,
        y: boxY,
        boxWidth: initBoxW,
        boxHeight: initBoxH,
        text: finalCodeText,
        isMath: false,
        color: dominantColor,
        fontSize: finalFontSize,
        bold: false,
        fontFamily: chosenFont,
        layerId: targetLayerId,
      };

      const removeStrokeSet = new Set(selStrokes.map((s) => s.id));
      const removeImageSet = new Set(selImages.map((im) => im.id));
      updateActivePage((page) => ({
        ...page,
        strokes: page.strokes.filter((s) => !removeStrokeSet.has(s.id)),
        images: (page.images || []).filter((im) => !removeImageSet.has(im.id)),
        texts: [...(page.texts || []), newTxt],
      }));

      setSelectedStrokeIds([]);
      setSelectedImageIds([]);
      setSelectedImageId(null);
      setActiveNodeStrokeId(null);
      setSelectedTextId(newTxt.id);
      setTextFontFamily(chosenFont);
      setTextBold(false);
      setTextFontSize(finalFontSize);
      setShowToolSubBar(true);
      showToast(
        isPseudocode
          ? "💻 Κώδικας OCR: Αναγνωρίστηκε Ψευδογλώσσα ΑΕΠΠ με αυτόματες εσοχές! (Ctrl+Z για αναίρεση)"
          : '💻 Κώδικας OCR: Ο κώδικας μετατράπηκε με διατήρηση εσοχών! (Ctrl+Z για αναίρεση)'
      );
    } finally {
      setIsConvertingHandwriting(false);
    }
  };

  return handleConvertLassoToCodeOCR;
}

export interface createHandleConvertLassoToMathOCRCtx {
  activeNotebook: Notebook;
  activePage: NotePage;
  getStrokeBounds: (stroke: StrokeObject) => { minX: number; minY: number; maxX: number; maxY: number };
  selectedImageId: string | null;
  selectedImageIds: string[];
  selectedStrokeIds: string[];
  setSelectedImageIds: React.Dispatch<React.SetStateAction<string[]>>;
  setSelectedStrokeIds: React.Dispatch<React.SetStateAction<string[]>>;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createHandleConvertLassoToMathOCR(fnCtx: createHandleConvertLassoToMathOCRCtx) {
  const {
    activeLayerId,
    activeNodeStrokeId,
    activeNotebook,
    activePage,
    consumeAiQuotaOrOpenModal,
    currentUser,
    drawStrokeOnContext,
    getStrokeBounds,
    isAiUnavailable,
    isConvertingHandwriting,
    loadImageElementForOcr,
    selectedImageId,
    selectedImageIds,
    selectedStrokeIds,
    setActiveNodeStrokeId,
    setIsConvertingHandwriting,
    setSelectedImageId,
    setSelectedImageIds,
    setSelectedStrokeIds,
    setSelectedTextId,
    setShowToolSubBar,
    setTextFontSize,
    setWaveDiagramPrompt,
    showToast,
    updateActivePage
  } = fnCtx;

  const handleConvertLassoToMathOCR = async () => {
    if (isConvertingHandwriting) return;
    const baseIds =
      selectedStrokeIds.length > 0
        ? selectedStrokeIds
        : activeNodeStrokeId
        ? [activeNodeStrokeId]
        : [];
    const effImgIds =
      selectedImageIds.length > 0
        ? selectedImageIds
        : selectedImageId
        ? [selectedImageId]
        : [];
    const baseSet = new Set(baseIds);
    const imgIdSet = new Set(effImgIds);
    const groupIds = new Set<string>();
    for (const s of activePage.strokes) {
      if (baseSet.has(s.id) && s.groupId) groupIds.add(s.groupId);
    }
    for (const im of activePage.images || []) {
      if (imgIdSet.has(im.id) && im.groupId) groupIds.add(im.groupId);
    }
    const selStrokes = activePage.strokes.filter(
      (s) => baseSet.has(s.id) || (s.groupId && groupIds.has(s.groupId))
    );
    const selImages = (activePage.images || []).filter(
      (im) => imgIdSet.has(im.id) || (im.groupId && groupIds.has(im.groupId))
    );
    if (selStrokes.length === 0 && selImages.length === 0) {
      if (isAiUnavailable) {
        consumeAiQuotaOrOpenModal('MathOCR (Εξίσωση)');
        return;
      }
      showToast('ℹ️ Επίλεξε πρώτα με το Λάσο την εξίσωση ή το κλάσμα που θέλεις να γίνει MathOCR!');
      return;
    }
    if (!consumeAiQuotaOrOpenModal('MathOCR (Εξίσωση)')) return;
    trackAiAction('math', currentUser);

    // Filter out tiny accidental stray dots (w < 9 && h < 9) that sit far (> 24px) above/below the main equation strokes
    // so an accidental pen tap on the canvas never makes the OCR model hallucinate a 2nd line
    const strokeWithBounds = selStrokes.map((st) => ({ st, b: getStrokeBounds(st) }));
    const substantialBounds = strokeWithBounds.filter(
      ({ b }) => b.maxX - b.minX >= 9 || b.maxY - b.minY >= 9
    );
    let mainMinY = Infinity;
    let mainMaxY = -Infinity;
    for (const { b } of substantialBounds) {
      if (b.minY < mainMinY) mainMinY = b.minY;
      if (b.maxY > mainMaxY) mainMaxY = b.maxY;
    }
    const ocrStrokes =
      substantialBounds.length > 0
        ? strokeWithBounds
            .filter(({ b }) => {
              const isTinyDot = b.maxX - b.minX < 9 && b.maxY - b.minY < 9;
              if (!isTinyDot) return true;
              return b.maxY >= mainMinY - 24 && b.minY <= mainMaxY + 24;
            })
            .map(({ st }) => st)
        : selStrokes;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const st of ocrStrokes) {
      const b = getStrokeBounds(st);
      if (b.minX < minX) minX = b.minX;
      if (b.minY < minY) minY = b.minY;
      if (b.maxX > maxX) maxX = b.maxX;
      if (b.maxY > maxY) maxY = b.maxY;
    }
    for (const im of selImages) {
      if (im.clipPolygon && im.clipPolygon.length >= 3) {
        for (const pt of im.clipPolygon) {
          const px = im.x + pt.x;
          const py = im.y + pt.y;
          if (px < minX) minX = px;
          if (py < minY) minY = py;
          if (px > maxX) maxX = px;
          if (py > maxY) maxY = py;
        }
      } else {
        if (im.x < minX) minX = im.x;
        if (im.y < minY) minY = im.y;
        if (im.x + im.width > maxX) maxX = im.x + im.width;
        if (im.y + im.height > maxY) maxY = im.y + im.height;
      }
    }
    if (!Number.isFinite(minX) || !Number.isFinite(minY)) return;

    setIsConvertingHandwriting(true);
    showToast('🧮 MathOCR: Αναγνώριση εξισώσεων, κλασμάτων, συνεπαγωγών & μονάδων...');

    try {
      const loadedImgs = await Promise.all(
        selImages.map(async (im) => ({
          im,
          el: await loadImageElementForOcr(im.dataUrl),
        }))
      );

      const pad = 32;
      const rawW = Math.max(48, Math.ceil(maxX - minX));
      const rawH = Math.max(32, Math.ceil(maxY - minY));
      const scale = 2;
      const cropCanvas = document.createElement('canvas');
      cropCanvas.width = (rawW + pad * 2) * scale;
      cropCanvas.height = (rawH + pad * 2) * scale;
      const cropCtx = cropCanvas.getContext('2d');
      if (!cropCtx) return;

      cropCtx.fillStyle = '#ffffff';
      cropCtx.fillRect(0, 0, cropCanvas.width, cropCanvas.height);
      cropCtx.save();
      cropCtx.scale(scale, scale);
      cropCtx.translate(-minX + pad, -minY + pad);
      for (const { im, el } of loadedImgs) {
        if (!el) continue;
        cropCtx.save();
        if (im.rotation) {
          const icx = im.x + im.width / 2;
          const icy = im.y + im.height / 2;
          cropCtx.translate(icx, icy);
          cropCtx.rotate((im.rotation * Math.PI) / 180);
          cropCtx.translate(-icx, -icy);
        }
        if (im.clipPolygon && im.clipPolygon.length >= 3) {
          cropCtx.beginPath();
          cropCtx.moveTo(im.x + im.clipPolygon[0].x, im.y + im.clipPolygon[0].y);
          for (let i = 1; i < im.clipPolygon.length; i++) {
            cropCtx.lineTo(im.x + im.clipPolygon[i].x, im.y + im.clipPolygon[i].y);
          }
          cropCtx.closePath();
          cropCtx.clip();
        }
        cropCtx.drawImage(el, im.x, im.y, im.width, im.height);
        cropCtx.restore();
      }
      for (const st of ocrStrokes) {
        drawStrokeOnContext(cropCtx, st);
      }
      cropCtx.restore();

      const cropDataUrl = cropCanvas.toDataURL('image/png');
      const mathRes = await Promise.race([
        transcribeHandwrittenMathWithGemini(cropDataUrl, activeNotebook?.title || ''),
        new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 28000)),
      ]);
      if (!mathRes || !mathRes.latex.trim()) {
        showToast(getUnifiedOcrErrorMessage());
        return;
      }

      const cleanedRows = splitAndCleanMathLatexLines(mathRes.latex);
      const cleanLatex = cleanedRows.join('\n').trim();
      const plainText = splitAndCleanMathLatexLines(mathRes.plainText || cleanLatex)
        .join('\n')
        .trim();
      const lineCount = Math.max(1, cleanedRows.length);
      const estimatedSize = Math.round(((maxY - minY) / lineCount) * 0.42);
      const finalFontSize = Math.max(18, Math.min(34, estimatedSize || 22));
      const dominantColor = selStrokes[0]?.color || '#1e293b';
      const targetLayerId = selStrokes[0]?.layerId || selImages[0]?.layerId || activeLayerId;

      let inheritedGraphSuffix = '';
      for (const st of selStrokes) {
        const m = st.id.match(/-(math-graph-grp-[a-z0-9-]+)-fn\d+$/);
        if (m && m[1]) {
          inheritedGraphSuffix = `-${m[1]}-fn0`;
          break;
        }
      }

      const newTxt: TextObject = {
        id: `math-${Date.now()}-${Math.random().toString(36).slice(2, 6)}${inheritedGraphSuffix}`,
        x: Math.max(12, Math.round(minX)),
        y: Math.max(12, Math.round(minY)),
        text: plainText,
        latex: cleanLatex,
        isMath: true,
        color: dominantColor,
        fontSize: finalFontSize,
        bold: false,
        layerId: targetLayerId,
      };

      const removeIdSet = new Set(selStrokes.map((s) => s.id));
      const removeImgSet = new Set(selImages.map((im) => im.id));
      updateActivePage((page) => ({
        ...page,
        strokes: page.strokes.filter((s) => !removeIdSet.has(s.id)),
        images: (page.images || []).filter((im) => !removeImgSet.has(im.id)),
        texts: [...(page.texts || []), newTxt],
      }));

      setSelectedStrokeIds([]);
      setSelectedImageIds([]);
      setSelectedImageId(null);
      setActiveNodeStrokeId(null);
      setSelectedTextId(newTxt.id);
      setTextFontSize(finalFontSize);
      setShowToolSubBar(true);

      // If the handwritten equation already had a diagram next to it, automatically refresh/replace that diagram
      // using the newly recognized MathOCR LaTeX (or prompt for Wave mode if it's a 2-variable wave equation)!
      if (inheritedGraphSuffix) {
        const pW = getPageLogicalWidth(activePage);
        const pH = getPageLogicalHeight(activePage);
        const diagW = 240;
        const diagH = 240;
        const eqMidY = (minY + maxY) / 2;
        let centerX = maxX + 56 + diagW / 2;
        let centerY = Math.max(diagH / 2 + 24, Math.min(pH - diagH / 2 - 24, eqMidY));
        if (centerX + diagW / 2 + 24 > pW) {
          centerX = Math.max(diagW / 2 + 24, Math.min(pW - diagW / 2 - 24, (minX + maxX) / 2));
          centerY = Math.min(pH - diagH / 2 - 24, maxY + 48 + diagH / 2);
        }
        const axisInk = isDarkPaperColor(getEffectivePaperColor(activePage)) ? '#f8fafc' : '#0f172a';
        const { detectWaveTwoVarEquation } = await loadMathGraphEngine();
        const wDet = detectWaveTwoVarEquation(cleanLatex) || detectWaveTwoVarEquation(plainText);
        if (wDet && wDet.isWaveXT && !wDet.forcedMode) {
          setWaveDiagramPrompt({
            candEq: cleanLatex,
            displayEq: plainText || cleanLatex,
            info: wDet,
            centerX,
            centerY,
            diagW,
            diagH,
            axisInk,
            targetLayerId,
            sourceTextId: newTxt.id,
          });
          return;
        }
      }

      showToast('🧮 MathOCR: Οι εξισώσεις & τα κλάσματα μετατράπηκαν σε μαθηματική μορφή! (Ctrl+Z για αναίρεση)');
    } finally {
      setIsConvertingHandwriting(false);
    }
  };

  return handleConvertLassoToMathOCR;
}

export function createHandleEvaluateLassoMathOCR(fnCtx: createHandleConvertLassoToMathOCRCtx) {
  const {
    activeLayerId,
    activeNodeStrokeId,
    activeNotebook,
    activePage,
    consumeAiQuotaOrOpenModal,
    currentUser,
    drawStrokeOnContext,
    getStrokeBounds,
    isAiUnavailable,
    isConvertingHandwriting,
    loadImageElementForOcr,
    selectedImageId,
    selectedImageIds,
    selectedStrokeIds,
    setIsConvertingHandwriting,
    setSelectedStrokeIds,
    setSelectedTextId,
    showToast,
    updateActivePage,
  } = fnCtx;

  const handleEvaluateLassoMathOCR = async () => {
    if (isConvertingHandwriting) return;
    const baseIds =
      selectedStrokeIds.length > 0
        ? selectedStrokeIds
        : activeNodeStrokeId
        ? [activeNodeStrokeId]
        : [];
    const effImgIds =
      selectedImageIds.length > 0
        ? selectedImageIds
        : selectedImageId
        ? [selectedImageId]
        : [];
    const selStrokes = activePage.strokes.filter((s) => baseIds.includes(s.id));
    const selImages = (activePage.images || []).filter((im) => effImgIds.includes(im.id));

    if (selStrokes.length === 0 && selImages.length === 0) {
      if (isAiUnavailable) {
        consumeAiQuotaOrOpenModal('Υπολογισμός MathOCR');
        return;
      }
      showToast('ℹ️ Επίλεξε πρώτα με το Λάσο την πράξη ή την κάθετη πρόσθεση που θέλεις να υπολογιστεί!');
      return;
    }
    if (!consumeAiQuotaOrOpenModal('Υπολογισμός MathOCR')) return;
    trackAiAction('math', currentUser);

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const st of selStrokes) {
      const b = getStrokeBounds(st);
      if (b.minX < minX) minX = b.minX;
      if (b.minY < minY) minY = b.minY;
      if (b.maxX > maxX) maxX = b.maxX;
      if (b.maxY > maxY) maxY = b.maxY;
    }
    for (const im of selImages) {
      if (im.x < minX) minX = im.x;
      if (im.y < minY) minY = im.y;
      if (im.x + im.width > maxX) maxX = im.x + im.width;
      if (im.y + im.height > maxY) maxY = im.y + im.height;
    }
    if (!Number.isFinite(minX) || !Number.isFinite(minY)) return;

    setIsConvertingHandwriting(true);
    showToast('🧮 Υπολογισμός MathOCR: Ανάγνωση & υπολογισμός πράξης...');

    try {
      const loadedImgs = await Promise.all(
        selImages.map(async (im) => ({
          im,
          el: await loadImageElementForOcr(im.dataUrl),
        }))
      );

      const pad = 28;
      const rawW = Math.max(48, Math.ceil(maxX - minX));
      const rawH = Math.max(32, Math.ceil(maxY - minY));
      const scale = 2;
      const cropCanvas = document.createElement('canvas');
      cropCanvas.width = (rawW + pad * 2) * scale;
      cropCanvas.height = (rawH + pad * 2) * scale;
      const cropCtx = cropCanvas.getContext('2d');
      if (!cropCtx) return;

      cropCtx.fillStyle = '#ffffff';
      cropCtx.fillRect(0, 0, cropCanvas.width, cropCanvas.height);
      cropCtx.save();
      cropCtx.scale(scale, scale);
      cropCtx.translate(-minX + pad, -minY + pad);
      for (const { im, el } of loadedImgs) {
        if (!el) continue;
        cropCtx.drawImage(el, im.x, im.y, im.width, im.height);
      }
      for (const st of selStrokes) {
        drawStrokeOnContext(cropCtx, st);
      }
      cropCtx.restore();

      const cropDataUrl = cropCanvas.toDataURL('image/png');
      const { evaluateHandwrittenMathWithGemini } = await import('../math/aiHandwrittenMathEval');
      const res = await Promise.race([
        evaluateHandwrittenMathWithGemini(cropDataUrl, activeNotebook?.title || ''),
        new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 24000)),
      ]);
      if (!res || !res.formattedResult) {
        showToast(getUnifiedOcrErrorMessage());
        return;
      }

      const dominantColor = selStrokes[0]?.color || '#1b2a4a';
      const targetLayerId = selStrokes[0]?.layerId || selImages[0]?.layerId || activeLayerId;
      const newTxtId = `txt-math-eval-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      if (res.isVerticalColumn && res.verticalLatex) {
        const rowCount = Math.max(3, (res.verticalLatex.match(/\\\\/g)?.length || 2) + 1);
        const fontSize = Math.max(20, Math.min(30, Math.round((maxY - minY) / (rowCount * 1.18))));
        const fullPlain = `${res.expression} = ${res.formattedResult}`;
        const strokeIdSet = new Set(selStrokes.map((s) => s.id));
        const imgIdSet = new Set(selImages.map((im) => im.id));
        const newTxt: TextObject = {
          id: newTxtId,
          x: Math.max(12, Math.round(minX)),
          y: Math.max(12, Math.round(minY)),
          text: fullPlain,
          latex: res.verticalLatex,
          isMath: true,
          color: dominantColor,
          fontSize,
          layerId: targetLayerId,
        };
        updateActivePage((page) => ({
          ...page,
          strokes: page.strokes.filter((s) => !strokeIdSet.has(s.id)),
          images: (page.images || []).filter((im) => !imgIdSet.has(im.id)),
          texts: [...(page.texts || []), newTxt],
        }), true);
      } else if (res.isVerticalColumn) {
        const fontSize = 24;
        const insertX = Math.max(12, Math.round(maxX - fontSize * res.formattedResult.length * 0.58));
        const insertY = Math.round(maxY + 10);
        const newTxt: TextObject = {
          id: newTxtId,
          x: insertX,
          y: insertY,
          text: res.formattedResult,
          latex: res.formattedResult.replace(/,/g, '{,}'),
          isMath: true,
          color: dominantColor,
          fontSize,
          layerId: targetLayerId,
        };
        updateActivePage((page) => ({
          ...page,
          texts: [...(page.texts || []), newTxt],
        }), true);
      } else {
        const fontSize = Math.max(20, Math.min(34, Math.round((maxY - minY) * 0.42)));
        const fullLatex = `${res.latex} = ${res.formattedResult}`;
        const fullPlain = `${res.expression} = ${res.formattedResult}`;
        const strokeIdSet = new Set(selStrokes.map((s) => s.id));
        const imgIdSet = new Set(selImages.map((im) => im.id));
        const newTxt: TextObject = {
          id: newTxtId,
          x: Math.max(12, Math.round(minX)),
          y: Math.max(12, Math.round(minY)),
          text: fullPlain,
          latex: fullLatex,
          isMath: true,
          color: dominantColor,
          fontSize,
          layerId: targetLayerId,
        };
        updateActivePage((page) => ({
          ...page,
          strokes: page.strokes.filter((s) => !strokeIdSet.has(s.id)),
          images: (page.images || []).filter((im) => !imgIdSet.has(im.id)),
          texts: [...(page.texts || []), newTxt],
        }), true);
      }

      setSelectedStrokeIds([]);
      setSelectedTextId(newTxtId);
      showToast(`🧮 ${res.expression} = ${res.formattedResult}`);
    } finally {
      setIsConvertingHandwriting(false);
    }
  };

  return handleEvaluateLassoMathOCR;
}

export interface createHandleConvertLassoToChemOCRCtx {
  activeNotebook: Notebook;
  activePage: NotePage;
  getStrokeBounds: (stroke: StrokeObject) => { minX: number; minY: number; maxX: number; maxY: number };
  getValidAtomSims: (page: NotePage) => AtomSimConfig[];
  selectedStrokeIds: string[];
  setSelectedStrokeIds: React.Dispatch<React.SetStateAction<string[]>>;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createHandleConvertLassoToChemOCR(fnCtx: createHandleConvertLassoToChemOCRCtx) {
  const {
    activeNodeStrokeId,
    activeNotebook,
    activePage,
    consumeAiQuotaOrOpenModal,
    currentUser,
    drawStrokeOnContext,
    getNextDefaultAtomSimName,
    getStrokeBounds,
    getValidAtomSims,
    isAiUnavailable,
    isConvertingHandwriting,
    selectedStrokeIds,
    setActiveNodeStrokeId,
    setIsConvertingHandwriting,
    setSelectedStrokeIds,
    setShowSimulationPanel,
    setSimActiveCategory,
    showToast,
    suppressNextUndoRecordRef,
    updateActivePage
  } = fnCtx;

  const handleConvertLassoToChemOCR = async () => {
    if (isConvertingHandwriting) return;
    const baseIds =
      selectedStrokeIds.length > 0
        ? selectedStrokeIds
        : activeNodeStrokeId
        ? [activeNodeStrokeId]
        : [];
    const baseSet = new Set(baseIds);
    const groupIds = new Set(
      activePage.strokes
        .filter((s) => baseSet.has(s.id) && s.groupId)
        .map((s) => s.groupId as string)
    );
    const selStrokes = activePage.strokes.filter(
      (s) => baseSet.has(s.id) || (s.groupId && groupIds.has(s.groupId))
    );
    if (selStrokes.length === 0) {
      if (isAiUnavailable) {
        consumeAiQuotaOrOpenModal('ChemOCR (Αντιδράσεις)');
        return;
      }
      showToast('ℹ️ Επίλεξε πρώτα με το Λάσο τη χειρόγραφη χημική αντίδραση (π.χ. C + O2 -> CO2)!');
      return;
    }
    if (!consumeAiQuotaOrOpenModal('ChemOCR (Αντιδράσεις)')) return;
    trackAiAction('chem', currentUser);

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const st of selStrokes) {
      const b = getStrokeBounds(st);
      if (b.minX < minX) minX = b.minX;
      if (b.minY < minY) minY = b.minY;
      if (b.maxX > maxX) maxX = b.maxX;
      if (b.maxY > maxY) maxY = b.maxY;
    }
    if (!Number.isFinite(minX) || !Number.isFinite(minY)) return;

    const pad = 32;
    const rawW = Math.max(48, Math.ceil(maxX - minX));
    const rawH = Math.max(32, Math.ceil(maxY - minY));
    const scale = 2;
    const cropCanvas = document.createElement('canvas');
    cropCanvas.width = (rawW + pad * 2) * scale;
    cropCanvas.height = (rawH + pad * 2) * scale;
    const cropCtx = cropCanvas.getContext('2d');
    if (!cropCtx) return;

    cropCtx.fillStyle = '#ffffff';
    cropCtx.fillRect(0, 0, cropCanvas.width, cropCanvas.height);
    cropCtx.save();
    cropCtx.scale(scale, scale);
    cropCtx.translate(-minX + pad, -minY + pad);
    for (const st of selStrokes) {
      drawStrokeOnContext(cropCtx, st);
    }
    cropCtx.restore();

    const cropDataUrl = cropCanvas.toDataURL('image/png');
    setIsConvertingHandwriting(true);
    showToast('🧪 ChemOCR: Αναγνώριση χημικής αντίδρασης & δημιουργία δομής ατόμων...');

    try {
      const chemRes = await Promise.race([
        transcribeHandwrittenChemistryWithGemini(cropDataUrl, activeNotebook?.title || ''),
        new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 28000)),
      ]);

      const rawReaction =
        chemRes?.rawEquation?.trim() || chemRes?.formattedText?.trim() || 'C + O2 -> CO2';
      const aiCorrected = chemRes?.correctedEquation?.trim();
      if (aiCorrected) {
        registerAiChemValidation(rawReaction, aiCorrected, chemRes?.explanationNotes || []);
      }
      const parsed = parseChemicalReactionToAtomSetup(aiCorrected || rawReaction);
      const validation = validateAndCorrectChemicalEquation(rawReaction, aiCorrected);
      const finalEq =
        validation.correctedEquation ||
        (aiCorrected ? formatChemEquationText(aiCorrected) : parsed.equationDisplay);
      const rhsPart = (finalEq.split(/→|->|-->/)[1] || finalEq).trim();
      const primaryProduct = (rhsPart.split('+')[0] || rhsPart).trim();

      const ts = Date.now();
      const newSimId = `asim-${ts}-${Math.random().toString(36).slice(2, 6)}`;
      const pW = getPageLogicalWidth(activePage);
      const pH = getPageLogicalHeight(activePage);
      const centerX = Math.max(180, Math.min(pW - 180, Math.round((minX + maxX) / 2)));
      const barY = Math.max(24, Math.min(pH - 54, Math.round(minY)));
      const atomsY =
        barY + 260 <= pH - 16
          ? Math.max(180, Math.round(barY + 145))
          : Math.max(120, Math.round(barY - 155));

      const builtProduct = buildAtomNodesAndBondsForTerm(primaryProduct, centerX, atomsY);
      const extractedColors = extractReactionCharColorsFromStrokes(selStrokes, finalEq);

      const newAtomSim: AtomSimConfig = {
        id: newSimId,
        name: getNextDefaultAtomSimName(activePage),
        atoms: builtProduct.atoms,
        selectedAtomId: builtProduct.atoms[0]?.id,
        bonds: builtProduct.bonds,
        shellDisplayMode: 'auto',
        isRotating: false,
        showReactionEquation: true,
        reactionEquationText: finalEq,
        reactionTextColor: extractedColors.baseColor,
        reactionCharColors: extractedColors.charColors,
        userRawReactionText: rawReaction,
        reactionBarX: centerX,
        reactionBarY: barY,
        activeReactionTerm: undefined,
        reactionArrowStep: 0,
        showAtomsBelowReaction: false, // Αρχικά μετά τη μετατροπή φαίνεται ΜΟΝΟ η αντίδραση! Με κλικ σε αντιδρών ή προϊόν εμφανίζεται από κάτω.
        show3DMolecule: false,
        showChargeCloud: true,
      };

      const removeIdSet = new Set(selStrokes.map((s) => s.id));
      if (suppressNextUndoRecordRef) {
        suppressNextUndoRecordRef.current = false;
      }
      updateActivePage((page) => {
        const curValid = getValidAtomSims(page);
        return {
          ...page,
          strokes: page.strokes.filter((s) => !removeIdSet.has(s.id)),
          atomSims: [...curValid, newAtomSim],
          activeAtomSimId: newSimId,
        };
      }, true);

      setSelectedStrokeIds([]);
      setActiveNodeStrokeId(null);
      setShowSimulationPanel(true);
      setSimActiveCategory('atoms');
      if (validation.hasCorrections) {
        showToast(
          `🧪 ChemOCR: Συμπληρώθηκαν με ΚΟΚΚΙΝΟ οι δείκτες/συντελεστές → «${finalEq}»! Κάνε κλικ σε αντιδρών/προϊόν ή στο ➔.`
        );
      } else {
        showToast(
          `🧪 ChemOCR: Αναγνωρίστηκε «${finalEq}»! Κάνε κλικ σε οποιοδήποτε αντιδρών ή προϊόν (π.χ. ${primaryProduct}) ή στο βέλος ➔.`
        );
      }
    } finally {
      setIsConvertingHandwriting(false);
    }
  };

  return handleConvertLassoToChemOCR;
}

export interface createHandleCheckChemistryInTextBoxCtx {
  activePage: NotePage;
  getValidAtomSims: (page: NotePage) => AtomSimConfig[];
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createHandleCheckChemistryInTextBox(fnCtx: createHandleCheckChemistryInTextBoxCtx) {
  const {
    activePage,
    activePlan,
    currentUser,
    editingTextId,
    getNextDefaultAtomSimName,
    getValidAtomSims,
    selectedTextId,
    setEditingTextId,
    setSelectedTextId,
    setShowSimulationPanel,
    setSimActiveCategory,
    setUserAiUsage,
    showToast,
    suppressNextUndoRecordRef,
    updateActivePage,
    userAiUsageRef
  } = fnCtx;

  const handleCheckChemistryInTextBox = (targetTxtId?: string) => {
      const txtId = targetTxtId || selectedTextId || editingTextId;
      if (!txtId) return;
      const targetTxt = (activePage.texts || []).find((t) => t.id === txtId);
      if (!targetTxt || !targetTxt.text.trim()) return;

      const rawUserStr = targetTxt.chemRawInput || targetTxt.text.trim();
      const validation = validateAndCorrectChemicalEquation(rawUserStr);
      const parsed = parseChemicalReactionToAtomSetup(rawUserStr);
      const finalEq = validation.correctedEquation || parsed.equationDisplay;
      const rhsPart = (finalEq.split(/→|->|-->/)[1] || finalEq).trim();
      const primaryProduct = (rhsPart.split('+')[0] || rhsPart).trim();

      const ts = Date.now();
      const newSimId = `asim-${ts}-${Math.random().toString(36).slice(2, 6)}`;
      const pW = getPageLogicalWidth(activePage);
      const pH = getPageLogicalHeight(activePage);
      const centerX = Math.max(180, Math.min(pW - 180, Math.round(targetTxt.x + 150)));
      const barY = Math.max(24, Math.min(pH - 54, Math.round(targetTxt.y)));
      const atomsY =
        barY + 260 <= pH - 16
          ? Math.max(180, Math.round(barY + 145))
          : Math.max(120, Math.round(barY - 155));
      const builtProduct = buildAtomNodesAndBondsForTerm(primaryProduct, centerX, atomsY);

      const newAtomSim: AtomSimConfig = {
        id: newSimId,
        name: getNextDefaultAtomSimName(activePage),
        atoms: builtProduct.atoms,
        selectedAtomId: builtProduct.atoms[0]?.id,
        bonds: builtProduct.bonds,
        shellDisplayMode: 'auto',
        isRotating: false,
        showReactionEquation: true,
        reactionEquationText: finalEq,
        userRawReactionText: rawUserStr,
        reactionBarX: centerX,
        reactionBarY: barY,
        activeReactionTerm: undefined,
        reactionArrowStep: 0,
        showAtomsBelowReaction: false, // Αρχικά φαίνεται μόνο η αντίδραση· με κλικ σε αντιδρών/προϊόν εμφανίζεται από κάτω!
        show3DMolecule: false,
        showChargeCloud: true,
      };

      if (suppressNextUndoRecordRef) {
        suppressNextUndoRecordRef.current = false;
      }
      updateActivePage((page) => {
        const curValid = getValidAtomSims(page);
        return {
          ...page,
          texts: (page.texts || []).filter((t) => t.id !== txtId),
          atomSims: [...curValid, newAtomSim],
          activeAtomSimId: newSimId,
        };
      }, true);

      setEditingTextId(null);
      setSelectedTextId(null);
      setShowSimulationPanel(true);
      setSimActiveCategory('atoms');
      if (validation.hasCorrections) {
        showToast(
          `🧪 Έλεγχος Δεικτών: Συμπληρώθηκαν με ΚΟΚΚΙΝΟ οι δείκτες/συντελεστές → «${finalEq}»! Κάνε κλικ σε αντιδρών/προϊόν.`
        );
      } else {
        showToast(
          `🧪 Έλεγχος Αντίδρασης («${finalEq}»)... Κάνε κλικ σε οποιοδήποτε αντιδρών ή προϊόν για εμφάνιση της δομής του.`
        );
        // Αν η εξίσωση είναι σύνθετη (π.χ. Οξειδοαναγωγή ή Οργανική Χημεία) και δεν βρέθηκε τοπική διόρθωση, ρώτα το Gemini AI (μόνο αν υπάρχει διαθέσιμο AI quota)!
        if (rawUserStr.includes('->') || rawUserStr.includes('→') || rawUserStr.includes('+')) {
          const chemAiCheck = checkAiCallAllowed({
            isAuthenticated: Boolean(currentUser),
            plan: activePlan,
            usage: userAiUsageRef.current,
          });
          if (!chemAiCheck.allowed) {
            return;
          }
          if (currentUser) {
            const nextUsage = incrementAiUsage(userAiUsageRef.current);
            userAiUsageRef.current = nextUsage;
            setUserAiUsage(nextUsage);
            void syncUserAiUsageToCloud(currentUser.uid, nextUsage, {
              email: currentUser.email,
              displayName: currentUser.displayName,
            });
          }
          trackAiAction('chem', currentUser);
          void analyzeTypedChemistryWithGemini(rawUserStr).then((aiRes) => {
            const aiCorr = aiRes?.correctedEquation?.trim();
            if (!aiCorr) return;
            const aiVal = registerAiChemValidation(
              rawUserStr,
              aiCorr,
              aiRes?.explanationNotes || []
            );
            if (aiVal.hasCorrections) {
              const formattedAiEq = aiVal.correctedEquation;
              const aiRhs = (formattedAiEq.split(/→|->|-->/)[1] || formattedAiEq).trim();
              const aiPrimaryProd = (aiRhs.split('+')[0] || aiRhs).trim();
              const aiBuilt = buildAtomNodesAndBondsForTerm(aiPrimaryProd, centerX, atomsY);
              updateActivePage((page) => ({
                ...page,
                atomSims: (page.atomSims || []).map((s) =>
                  s.id === newSimId
                    ? {
                        ...s,
                        reactionEquationText: formattedAiEq,
                        atoms: aiBuilt.atoms,
                        selectedAtomId: aiBuilt.atoms[0]?.id,
                        bonds: aiBuilt.bonds,
                      }
                    : s
                ),
              }));
              showToast(
                `🧪 AI Χημεία: Συμπληρώθηκαν με ΚΟΚΚΙΝΟ οι δείκτες/συντελεστές → «${formattedAiEq}»!`
              );
            }
          });
        }
      }
    };

  return handleCheckChemistryInTextBox;
}

export interface createHandleConvertLassoTo3DMoleculeOCRCtx {
  activeNotebook: Notebook;
  activePage: NotePage;
  getStrokeBounds: (stroke: StrokeObject) => { minX: number; minY: number; maxX: number; maxY: number };
  getValidAtomSims: (page: NotePage) => AtomSimConfig[];
  selectedStrokeIds: string[];
  setSelectedStrokeIds: React.Dispatch<React.SetStateAction<string[]>>;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createHandleConvertLassoTo3DMoleculeOCR(fnCtx: createHandleConvertLassoTo3DMoleculeOCRCtx) {
  const {
    activeNodeStrokeId,
    activeNotebook,
    activePage,
    consumeAiQuotaOrOpenModal,
    currentUser,
    drawStrokeOnContext,
    getNextDefaultAtomSimName,
    getStrokeBounds,
    getValidAtomSims,
    isAiUnavailable,
    isConvertingHandwriting,
    selectedStrokeIds,
    setActiveNodeStrokeId,
    setIsConvertingHandwriting,
    setSelectedStrokeIds,
    showToast,
    updateActivePage
  } = fnCtx;

  const handleConvertLassoTo3DMoleculeOCR = async () => {
    if (isConvertingHandwriting) return;
    const baseIds =
      selectedStrokeIds.length > 0
        ? selectedStrokeIds
        : activeNodeStrokeId
        ? [activeNodeStrokeId]
        : [];
    const baseSet = new Set(baseIds);
    const groupIds = new Set(
      activePage.strokes
        .filter((s) => baseSet.has(s.id) && s.groupId)
        .map((s) => s.groupId as string)
    );
    const selStrokes = activePage.strokes.filter(
      (s) => baseSet.has(s.id) || (s.groupId && groupIds.has(s.groupId))
    );
    if (selStrokes.length === 0) {
      if (isAiUnavailable) {
        consumeAiQuotaOrOpenModal('3D Μόριο OCR');
        return;
      }
      showToast('ℹ️ Επίλεξε πρώτα με το Λάσο τη χειρόγραφη χημική ένωση (π.χ. H2O, CH4, CO2, NH3)!');
      return;
    }
    if (!consumeAiQuotaOrOpenModal('3D Μόριο OCR')) return;
    trackAiAction('chem', currentUser);

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const st of selStrokes) {
      const b = getStrokeBounds(st);
      if (b.minX < minX) minX = b.minX;
      if (b.minY < minY) minY = b.minY;
      if (b.maxX > maxX) maxX = b.maxX;
      if (b.maxY > maxY) maxY = b.maxY;
    }
    if (!Number.isFinite(minX) || !Number.isFinite(minY)) return;

    const pad = 32;
    const rawW = Math.max(48, Math.ceil(maxX - minX));
    const rawH = Math.max(32, Math.ceil(maxY - minY));
    const scale = 2;
    const cropCanvas = document.createElement('canvas');
    cropCanvas.width = (rawW + pad * 2) * scale;
    cropCanvas.height = (rawH + pad * 2) * scale;
    const cropCtx = cropCanvas.getContext('2d');
    if (!cropCtx) return;

    cropCtx.fillStyle = '#ffffff';
    cropCtx.fillRect(0, 0, cropCanvas.width, cropCanvas.height);
    cropCtx.save();
    cropCtx.scale(scale, scale);
    cropCtx.translate(-minX + pad, -minY + pad);
    for (const st of selStrokes) {
      drawStrokeOnContext(cropCtx, st);
    }
    cropCtx.restore();

    const cropDataUrl = cropCanvas.toDataURL('image/png');
    setIsConvertingHandwriting(true);
    showToast('🧊 3D.OCR: Αναγνώριση χημικής ένωσης & δημιουργία 3D Μορίου...');

    try {
      const chemRes = await Promise.race([
        transcribeHandwrittenChemistryWithGemini(cropDataUrl, activeNotebook?.title || ''),
        new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 28000)),
      ]);

      const rawRecognized =
        chemRes?.rawEquation?.trim() || chemRes?.formattedText?.trim() || 'H2O';
      const cleanFormula = normalizeHandwrittenCompoundFormula(rawRecognized) || 'H2O';
      const mol3D = get3DMoleculeModel(cleanFormula, undefined, cleanFormula);

      const ts = Date.now();
      const newSimId = `asim-${ts}-${Math.random().toString(36).slice(2, 6)}`;
      const pW = getPageLogicalWidth(activePage);
      const pH = getPageLogicalHeight(activePage);
      const centerX = Math.max(240, Math.min(pW - 240, Math.round((minX + maxX) / 2)));
      const boxX = Math.max(16, Math.min(pW - 456, Math.round(centerX - 220)));
      const boxY = Math.max(24, Math.min(pH - 240, Math.round(maxY + 16)));

      const builtCompound = buildAtomNodesAndBondsForTerm(cleanFormula, centerX, boxY + 110);

      const newAtomSim: AtomSimConfig = {
        id: newSimId,
        name: getNextDefaultAtomSimName(activePage),
        atoms: builtCompound.atoms,
        selectedAtomId: undefined,
        bonds: builtCompound.bonds,
        shellDisplayMode: 'auto',
        isRotating: false,
        showReactionEquation: false,
        reactionEquationText: mol3D.formula,
        userRawReactionText: cleanFormula,
        activeReactionTerm: cleanFormula,
        reactionArrowStep: 2,
        showAtomsBelowReaction: false,
        show3DMolecule: true,
        showChargeCloud: true,
        selected3DMolId: cleanFormula,
        mol3DBoxX: boxX,
        mol3DBoxY: boxY,
      };

      // Κρατάμε τη χειρόγραφη ένωση με μολύβι στον καμβά (δεν τη σβήνουμε ούτε την κάνουμε αντίδραση) και εμφανίζουμε μόνο το 3D μοντέλο!
      updateActivePage((page) => {
        const curValid = getValidAtomSims(page);
        return {
          ...page,
          atomSims: [...curValid, newAtomSim],
          activeAtomSimId: newSimId,
        };
      });

      setSelectedStrokeIds([]);
      setActiveNodeStrokeId(null);
      showToast(`🧊 3D.OCR: Δημιουργήθηκε το 3D Μόριο «${mol3D.nameEl}» (${mol3D.polarityLabel})! Σύρε το πλαίσιο ελεύθερα.`);
    } finally {
      setIsConvertingHandwriting(false);
    }
  };

  return handleConvertLassoTo3DMoleculeOCR;
}

export interface createAnimateAndCommitMathGraphCtx {
  setSelectedStrokeIds: React.Dispatch<React.SetStateAction<string[]>>;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createAnimateAndCommitMathGraph(fnCtx: createAnimateAndCommitMathGraphCtx) {
  const {
    drawStrokeOnContext,
    mathGraphAnimCanvasRef,
    mathGraphAnimRafRef,
    mathGraphHandImgObjRef,
    setActiveNodeStrokeId,
    setActiveTool,
    setEditingTextId,
    setIsMathGraphAnimating,
    setSelectedStrokeIds,
    setSelectedTextId,
    setShowToolSubBar,
    updateActivePage,
    CANVAS_DPR
  } = fnCtx;

  const animateAndCommitMathGraph = (
      graphBuilt: {
        strokes: StrokeObject[];
        texts?: TextObject[];
        groupId: string;
        kindLabel: string;
      },
      extraUpdater?: (page: NotePage) => NotePage
    ) => {
      if (mathGraphAnimRafRef.current !== null) {
        cancelAnimationFrame(mathGraphAnimRafRef.current);
        mathGraphAnimRafRef.current = null;
      }
      const mathGraphMod = getCachedMathGraphEngine();
      if (!mathGraphMod) {
        void loadMathGraphEngine().then(() => animateAndCommitMathGraph(graphBuilt, extraUpdater));
        return;
      }
      const { prepareMathGraphStrokesForAnimation, computeMathGraphAnimationFrameWithPen } = mathGraphMod;
      const totalDurationMs = 2840;
      const prepared = prepareMathGraphStrokesForAnimation(graphBuilt.strokes);
      const allTexts = graphBuilt.texts || [];
      const axisTipTexts = allTexts.filter((t) => t.id.endsWith('-lx') || t.id.endsWith('-ly'));
      const nonAxisTipTexts = allTexts.filter((t) => !t.id.endsWith('-lx') && !t.id.endsWith('-ly'));
      const targetGroupId = graphBuilt.groupId;

      setEditingTextId(null);
      setSelectedTextId(null);
      setActiveNodeStrokeId(null);
      setSelectedStrokeIds([]);

      if (extraUpdater) {
        updateActivePage((page) => extraUpdater(page), true);
      }

      setIsMathGraphAnimating(true);
      const startTime = performance.now();
      const step = (now: number) => {
        const elapsed = now - startTime;
        const animCanvas = mathGraphAnimCanvasRef.current;

        if (elapsed >= totalDurationMs) {
          mathGraphAnimRafRef.current = null;
          updateActivePage(
            (page) => ({
              ...page,
              strokes: [...page.strokes.filter((s) => s.groupId !== targetGroupId), ...prepared],
              texts: [...(page.texts || []).filter((t) => t.groupId !== targetGroupId), ...allTexts],
            }),
            !extraUpdater
          );
          setActiveTool('lasso');
          setSelectedStrokeIds(prepared.map((s) => s.id));
          setShowToolSubBar(true);
          requestAnimationFrame(() => {
            if (animCanvas) {
              const ctx = animCanvas.getContext('2d');
              if (ctx) {
                ctx.setTransform(1, 0, 0, 1, 0, 0);
                ctx.clearRect(0, 0, animCanvas.width, animCanvas.height);
              }
            }
            setIsMathGraphAnimating(false);
          });
          return;
        }

        const frame = computeMathGraphAnimationFrameWithPen(prepared, elapsed, totalDurationMs);
        if (animCanvas) {
          const ctx = animCanvas.getContext('2d');
          if (ctx) {
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.clearRect(0, 0, animCanvas.width, animCanvas.height);
            ctx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';

            for (const s of frame.strokes) {
              drawStrokeOnContext(ctx, s, false);
            }

            const drawAnimTextObj = (t: TextObject, alpha: number) => {
              if (alpha <= 0.01) return;
              ctx.save();
              ctx.globalAlpha = alpha;
              ctx.fillStyle = t.color || '#111827';
              ctx.font = `600 ${t.fontSize}px ${t.fontFamily || 'Inter, system-ui, sans-serif'}`;
              ctx.textBaseline = 'top';
              ctx.fillText(t.text, t.x + 2, t.y + 1);
              ctx.restore();
            };

            if (elapsed >= 660) {
              const axAlpha = Math.min(1, (elapsed - 660) / 90);
              for (const t of axisTipTexts) {
                drawAnimTextObj(t, axAlpha);
              }
            }
            if (elapsed >= 2350) {
              const tkAlpha = Math.min(1, (elapsed - 2350) / 380);
              for (const t of nonAxisTipTexts) {
                drawAnimTextObj(t, tkAlpha);
              }
            }

            const handImg = mathGraphHandImgObjRef.current;
            if (frame.penTip && handImg && handImg.complete && handImg.naturalWidth > 0) {
              ctx.save();
              ctx.globalAlpha = frame.penTip.opacity;
              ctx.shadowColor = 'rgba(15, 23, 42, 0.22)';
              ctx.shadowBlur = 5;
              ctx.shadowOffsetX = 2;
              ctx.shadowOffsetY = 4;
              ctx.drawImage(
                handImg,
                frame.penTip.x - 3.71,
                frame.penTip.y - 18.17,
                112,
                84.56
              );
              ctx.restore();
            }
          }
        }

        mathGraphAnimRafRef.current = requestAnimationFrame(step);
      };
      mathGraphAnimRafRef.current = requestAnimationFrame(step);
    };

  return animateAndCommitMathGraph;
}

export interface createHandleConfirmWaveDiagramModeCtx {
  activePage: NotePage;
  getStrokeBounds: (stroke: StrokeObject) => { minX: number; minY: number; maxX: number; maxY: number };
  [key: string]: any;
}

export function createHandleConfirmWaveDiagramMode(fnCtx: createHandleConfirmWaveDiagramModeCtx) {
  const {
    activePage,
    animateAndCommitMathGraph,
    getStrokeBounds,
    setWaveDiagramPrompt,
    showToast,
    waveDiagramPrompt
  } = fnCtx;

  const handleConfirmWaveDiagramMode = async (mode: 'snapshot-x' | 'oscillation-t' | 'both') => {
      if (!waveDiagramPrompt) return;
      const prompt = waveDiagramPrompt;
      setWaveDiagramPrompt(null);

      const { tryBuildOscillationDiagramStrokes } = await loadMathGraphEngine();
      const pH = getPageLogicalHeight(activePage);
      let graphBuilt: ReturnType<MathGraphModule['buildMathGraphStrokesFromEquation']> = null;

      if (mode === 'both') {
        const snap = tryBuildOscillationDiagramStrokes(
          prompt.candEq,
          prompt.centerX,
          prompt.centerY,
          prompt.diagW,
          prompt.diagH,
          '#dc2626',
          prompt.axisInk,
          prompt.targetLayerId,
          'snapshot-x'
        );
        const secondCenterY = Math.min(
          pH - prompt.diagH / 2 - 24,
          prompt.centerY + prompt.diagH + 36
        );
        const osc = tryBuildOscillationDiagramStrokes(
          prompt.candEq,
          prompt.centerX,
          secondCenterY,
          prompt.diagW,
          prompt.diagH,
          '#dc2626',
          prompt.axisInk,
          prompt.targetLayerId,
          'oscillation-t'
        );
        if (snap && osc) {
          graphBuilt = {
            strokes: [...snap.strokes, ...osc.strokes],
            texts: [...snap.texts, ...osc.texts],
            groupId: snap.groupId,
            kindLabel: `${snap.kindLabel} & ${osc.kindLabel}`,
          };
        } else {
          graphBuilt = snap || osc;
        }
      } else {
        graphBuilt = tryBuildOscillationDiagramStrokes(
          prompt.candEq,
          prompt.centerX,
          prompt.centerY,
          prompt.diagW,
          prompt.diagH,
          '#dc2626',
          prompt.axisInk,
          prompt.targetLayerId,
          mode
        );
      }

      if (!graphBuilt) {
        showToast(`⚠️ Δεν ήταν δυνατή η σχεδίαση διαγράμματος για: ${prompt.displayEq}`);
        return;
      }

      animateAndCommitMathGraph(graphBuilt, (page: any) => {
        const findNearbyOrphanGraphGroupIds = () => {
          const nearby = new Set<string>();
          const grpBounds = new Map<string, { minX: number; minY: number; maxX: number; maxY: number }>();
          for (const s of page.strokes) {
            if (!s.groupId?.startsWith('math-graph-grp-')) continue;
            const b = getStrokeBounds(s);
            const cur = grpBounds.get(s.groupId);
            if (!cur) {
              grpBounds.set(s.groupId, { ...b });
            } else {
              cur.minX = Math.min(cur.minX, b.minX);
              cur.minY = Math.min(cur.minY, b.minY);
              cur.maxX = Math.max(cur.maxX, b.maxX);
              cur.maxY = Math.max(cur.maxY, b.maxY);
            }
          }
          for (const [gid, b] of grpBounds.entries()) {
            const gx = (b.minX + b.maxX) / 2;
            const gy = (b.minY + b.maxY) / 2;
            if (Math.hypot(gx - prompt.centerX, gy - prompt.centerY) <= 180) {
              nearby.add(gid);
            }
          }
          return nearby;
        };

        if (prompt.sourceStrokeIds && prompt.sourceStrokeIds.length > 0) {
          const srcSet = new Set(prompt.sourceStrokeIds);
          const oldGraphGroupIds = findNearbyOrphanGraphGroupIds();
          for (const s of page.strokes) {
            if (!srcSet.has(s.id)) continue;
            const m = s.id.match(/-eqsrc-(math-graph-grp-[a-z0-9-]+)-fn\d+$/);
            if (m && m[1]) oldGraphGroupIds.add(m[1]);
          }
          return {
            ...page,
            strokes: page.strokes
              .filter((s: any) => !(s.groupId && oldGraphGroupIds.has(s.groupId)))
              .map((s: any) => {
                if (!srcSet.has(s.id)) return s;
                const cleanBaseId = s.id.replace(/-eqsrc-math-graph-grp-[a-z0-9-]+-fn\d+$/, '');
                return {
                  ...s,
                  id: `${cleanBaseId}-eqsrc-${graphBuilt!.groupId}-fn0`,
                };
              }),
            texts: (page.texts || []).filter((t: any) => !(t.groupId && oldGraphGroupIds.has(t.groupId))),
          };
        }
        if (prompt.sourceTextId) {
          const oldGraphGroupIds = findNearbyOrphanGraphGroupIds();
          for (const t of page.texts || []) {
            if (t.id !== prompt.sourceTextId) continue;
            const m = t.id.match(/-(math-graph-grp-[a-z0-9-]+)-(?:fn\d+|multi)$/);
            if (m && m[1]) oldGraphGroupIds.add(m[1]);
          }
          const cleanTargetId = prompt.sourceTextId.replace(/-(math-graph-grp-[a-z0-9-]+)-(?:fn\d+|multi)$/, '');
          return {
            ...page,
            strokes: page.strokes.filter((s: any) => !(s.groupId && oldGraphGroupIds.has(s.groupId))),
            texts: (page.texts || [])
              .filter((t: any) => !(t.groupId && oldGraphGroupIds.has(t.groupId)))
              .map((t: any) => {
                const tClean = t.id.replace(/-(math-graph-grp-[a-z0-9-]+)-(?:fn\d+|multi)$/, '');
                if (t.id !== prompt.sourceTextId && tClean !== cleanTargetId) return t;
                return {
                  ...t,
                  id: `${tClean}-${graphBuilt!.groupId}-fn0`,
                };
              }),
          };
        }
        return page;
      });

      showToast(
        `📈 Διάγραμμα (${graphBuilt.kindLabel}): Σχεδιάζεται δίπλα στην εξίσωση!`
      );
    };

  return handleConfirmWaveDiagramMode;
}

export interface createHandleConvertLassoToMathGraphCtx {
  activeNotebook: Notebook;
  activePage: NotePage;
  getStrokeBounds: (stroke: StrokeObject) => { minX: number; minY: number; maxX: number; maxY: number };
  selectedStrokeIds: string[];
  [key: string]: any;
}

export function createHandleConvertLassoToMathGraph(fnCtx: createHandleConvertLassoToMathGraphCtx) {
  const {
    activeLayerId,
    activeNodeStrokeId,
    activeNotebook,
    activePage,
    animateAndCommitMathGraph,
    consumeAiQuotaOrOpenModal,
    currentUser,
    drawStrokeOnContext,
    getStrokeBounds,
    isAiUnavailable,
    isConvertingHandwriting,
    selectedStrokeIds,
    setIsConvertingHandwriting,
    setWaveDiagramPrompt,
    showToast
  } = fnCtx;

  const handleConvertLassoToMathGraph = async () => {
    if (isConvertingHandwriting) return;
    const baseIds =
      selectedStrokeIds.length > 0
        ? selectedStrokeIds
        : activeNodeStrokeId
        ? [activeNodeStrokeId]
        : [];
    const baseSet = new Set(baseIds);
    const groupIds = new Set(
      activePage.strokes
        .filter((s) => baseSet.has(s.id) && s.groupId)
        .map((s) => s.groupId as string)
    );
    const rawSelStrokes = activePage.strokes.filter(
      (s) => baseSet.has(s.id) || (s.groupId && groupIds.has(s.groupId))
    );
    const nonGraphStrokes = rawSelStrokes.filter(
      (s) => !s.groupId?.startsWith('math-graph-grp-')
    );
    const selStrokes = nonGraphStrokes.length > 0 ? nonGraphStrokes : rawSelStrokes;
    if (selStrokes.length === 0) {
      if (isAiUnavailable) {
        consumeAiQuotaOrOpenModal('Διάγραμμα OCR');
        return;
      }
      showToast('ℹ️ Επίλεξε πρώτα με το Λάσο την εξίσωση για την οποία θέλεις Διάγραμμα!');
      return;
    }
    if (!consumeAiQuotaOrOpenModal('Διάγραμμα OCR')) return;
    trackAiAction('math', currentUser);

    // Filter out tiny accidental stray dots (w < 9 && h < 9) that sit far (> 24px) above/below the main equation strokes
    // so an accidental pen tap on the canvas never makes the OCR model hallucinate a 2nd line
    const strokeWithBounds = selStrokes.map((st) => ({ st, b: getStrokeBounds(st) }));
    const substantialBounds = strokeWithBounds.filter(
      ({ b }) => b.maxX - b.minX >= 9 || b.maxY - b.minY >= 9
    );
    let mainMinY = Infinity;
    let mainMaxY = -Infinity;
    for (const { b } of substantialBounds) {
      if (b.minY < mainMinY) mainMinY = b.minY;
      if (b.maxY > mainMaxY) mainMaxY = b.maxY;
    }
    const ocrStrokes =
      substantialBounds.length > 0
        ? strokeWithBounds
            .filter(({ b }) => {
              const isTinyDot = b.maxX - b.minX < 9 && b.maxY - b.minY < 9;
              if (!isTinyDot) return true;
              return b.maxY >= mainMinY - 24 && b.minY <= mainMaxY + 24;
            })
            .map(({ st }) => st)
        : selStrokes;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const st of ocrStrokes) {
      const b = getStrokeBounds(st);
      if (b.minX < minX) minX = b.minX;
      if (b.minY < minY) minY = b.minY;
      if (b.maxX > maxX) maxX = b.maxX;
      if (b.maxY > maxY) maxY = b.maxY;
    }
    if (!Number.isFinite(minX) || !Number.isFinite(minY)) return;

    const pad = 32;
    const rawW = Math.max(48, Math.ceil(maxX - minX));
    const rawH = Math.max(32, Math.ceil(maxY - minY));
    const scale = 2;
    const cropCanvas = document.createElement('canvas');
    cropCanvas.width = (rawW + pad * 2) * scale;
    cropCanvas.height = (rawH + pad * 2) * scale;
    const cropCtx = cropCanvas.getContext('2d');
    if (!cropCtx) return;

    cropCtx.fillStyle = '#ffffff';
    cropCtx.fillRect(0, 0, cropCanvas.width, cropCanvas.height);
    cropCtx.save();
    cropCtx.scale(scale, scale);
    cropCtx.translate(-minX + pad, -minY + pad);
    for (const st of ocrStrokes) {
      drawStrokeOnContext(cropCtx, st);
    }
    cropCtx.restore();

    const cropDataUrl = cropCanvas.toDataURL('image/png');
    setIsConvertingHandwriting(true);
    showToast('📈 Διάγραμμα OCR: Αναγνώριση εξίσωσης & σχεδίαση διαγράμματος...');

    try {
      const aiRes = await Promise.race([
        transcribeEquationForGraphWithGemini(cropDataUrl, activeNotebook?.title || ''),
        new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 28000)),
      ]);

      const eqStr = aiRes?.equation || aiRes?.normalizedEquation || aiRes?.latex || '';

      if (!eqStr.trim()) {
        showToast(getUnifiedOcrErrorMessage());
        return;
      }

      const pW = getPageLogicalWidth(activePage);
      const pH = getPageLogicalHeight(activePage);
      const diagW = 240;
      const diagH = 240;
      const eqMidY = (minY + maxY) / 2;
      // Place diagram right next to the equation (or below if near the right margin of the page)
      let centerX = maxX + 56 + diagW / 2;
      let centerY = Math.max(diagH / 2 + 24, Math.min(pH - diagH / 2 - 24, eqMidY));
      if (centerX + diagW / 2 + 24 > pW) {
        centerX = Math.max(diagW / 2 + 24, Math.min(pW - diagW / 2 - 24, (minX + maxX) / 2));
        centerY = Math.min(pH - diagH / 2 - 24, maxY + 48 + diagH / 2);
      }

      const axisInk = isDarkPaperColor(getEffectivePaperColor(activePage)) ? '#f8fafc' : '#0f172a';
      const targetLayerId = selStrokes[0]?.layerId || activeLayerId;

      const candidateEquations = Array.from(
        new Set(
          [eqStr, aiRes?.normalizedEquation, aiRes?.latex]
            .map((c) => (c || '').trim())
            .filter(Boolean)
        )
      );

      const {
        detectWaveTwoVarEquation,
        tryBuildOscillationDiagramStrokes,
        buildMathGraphStrokesFromEquation,
      } = await loadMathGraphEngine();

      // 0. Αν η εξίσωση είναι κύματος δύο μεταβλητών (x, t) — π.χ. y = A·ημ(2πt/T - 2πx/λ), u_y(x,t), a_y(x,t), φ(x,t) —
      // ρώτα τον χρήστη αν θέλει Στιγμιότυπο Κύματος f(x) με t=σταθ. ή Διάγραμμα Ταλάντωσης f(t) με x=σταθ. (από t_αφ = x/u)!
      for (const candEq of candidateEquations) {
        const wDet = detectWaveTwoVarEquation(candEq);
        if (wDet && wDet.isWaveXT && !wDet.forcedMode) {
          setWaveDiagramPrompt({
            candEq,
            displayEq: aiRes?.normalizedEquation || eqStr,
            info: wDet,
            centerX,
            centerY,
            diagW,
            diagH,
            axisInk,
            targetLayerId,
            sourceStrokeIds: selStrokes.map((s) => s.id),
          });
          return;
        }
      }

      let graphBuilt: ReturnType<MathGraphModule['buildMathGraphStrokesFromEquation']> = null;
      // 1. Check Physics Equations Library across ALL candidate transcriptions first!
      for (const candEq of candidateEquations) {
        graphBuilt = tryBuildOscillationDiagramStrokes(
          candEq,
          centerX,
          centerY,
          diagW,
          diagH,
          '#dc2626',
          axisInk,
          targetLayerId
        );
        if (graphBuilt) break;
      }
      // 2. Fall back to generic 2D math plotter if not in Physics Library
      if (!graphBuilt) {
        for (const candEq of candidateEquations) {
          graphBuilt = buildMathGraphStrokesFromEquation(
            candEq,
            centerX,
            centerY,
            diagW,
            diagH,
            '#dc2626',
            axisInk,
            targetLayerId
          );
          if (graphBuilt) break;
        }
      }

      if (!graphBuilt) {
        showToast(`⚠️ Δεν ήταν δυνατή η σχεδίαση διαγράμματος για: ${eqStr}`);
        return;
      }

      // Extract the curve colors (fn1 -> #dc2626, fn2 -> #2563eb, ...) from the generated diagram
      const curveColorEntries: { fnIdx: number; color: string }[] = [];
      const seenFn = new Set<number>();
      for (const gs of graphBuilt.strokes) {
        if (!gs.id.includes('-crv-')) continue;
        const fnM = gs.id.match(/-crv-fn(\d+)-/);
        const fnIdx = fnM ? parseInt(fnM[1], 10) : 0;
        if (!seenFn.has(fnIdx)) {
          seenFn.add(fnIdx);
          curveColorEntries.push({ fnIdx, color: gs.color || '#dc2626' });
        }
      }
      curveColorEntries.sort((a, b) => a.fnIdx - b.fnIdx);

      // Partition handwritten strokes into horizontal equation rows (top to bottom) with 0 AI calls!
      const strokeColorAndTagMap = new Map<string, { color?: string; newId: string }>();
      if (curveColorEntries.length >= 2 && selStrokes.length >= 2) {
        const numRows = curveColorEntries.length;
        const items = selStrokes
          .map((st) => {
            const b = getStrokeBounds(st);
            return { st, minY: b.minY, maxY: b.maxY, cy: (b.minY + b.maxY) / 2 };
          })
          .sort((a, b) => a.cy - b.cy);

        // Merge strokes whose vertical spans overlap (within 4px) into natural horizontal bands
        const bands: { items: typeof items; minY: number; maxY: number; cy: number }[] = [];
        for (const it of items) {
          const last = bands[bands.length - 1];
          if (last && it.minY <= last.maxY + 4) {
            last.items.push(it);
            last.minY = Math.min(last.minY, it.minY);
            last.maxY = Math.max(last.maxY, it.maxY);
            last.cy = (last.minY + last.maxY) / 2;
          } else {
            bands.push({ items: [it], minY: it.minY, maxY: it.maxY, cy: it.cy });
          }
        }

        // If more bands than numRows (e.g. a high superscript or low subscript), merge closest adjacent bands
        while (bands.length > numRows) {
          let bestIdx = 0;
          let bestDist = Infinity;
          for (let i = 0; i < bands.length - 1; i++) {
            const gap = bands[i + 1].cy - bands[i].cy;
            if (gap < bestDist) {
              bestDist = gap;
              bestIdx = i;
            }
          }
          const mergedItems = [...bands[bestIdx].items, ...bands[bestIdx + 1].items];
          const minY = Math.min(bands[bestIdx].minY, bands[bestIdx + 1].minY);
          const maxY = Math.max(bands[bestIdx].maxY, bands[bestIdx + 1].maxY);
          bands.splice(bestIdx, 2, {
            items: mergedItems,
            minY,
            maxY,
            cy: (minY + maxY) / 2,
          });
        }

        // Fallback if all strokes merged into fewer bands than numRows: split at the largest cy gaps
        let rowGroups: (typeof items)[] = bands.map((b) => b.items);
        if (rowGroups.length < numRows && items.length >= numRows) {
          const gaps: { splitAfter: number; gap: number }[] = [];
          for (let i = 0; i < items.length - 1; i++) {
            gaps.push({ splitAfter: i, gap: items[i + 1].cy - items[i].cy });
          }
          gaps.sort((a, b) => b.gap - a.gap);
          const splitPoints = gaps
            .slice(0, numRows - 1)
            .map((g) => g.splitAfter)
            .sort((a, b) => a - b);
          rowGroups = [];
          let start = 0;
          for (const sp of splitPoints) {
            rowGroups.push(items.slice(start, sp + 1));
            start = sp + 1;
          }
          rowGroups.push(items.slice(start));
        }

        rowGroups.forEach((grp, rIdx) => {
          const entry = curveColorEntries[Math.min(rIdx, curveColorEntries.length - 1)];
          for (const it of grp) {
            const cleanBaseId = it.st.id.replace(/-eqsrc-math-graph-grp-[a-z0-9-]+-fn\d+$/, '');
            strokeColorAndTagMap.set(it.st.id, {
              color: entry.color,
              newId: `${cleanBaseId}-eqsrc-${graphBuilt.groupId}-fn${entry.fnIdx}`,
            });
          }
        });
      } else if (curveColorEntries.length === 1) {
        const entry = curveColorEntries[0];
        for (const st of selStrokes) {
          const cleanBaseId = st.id.replace(/-eqsrc-math-graph-grp-[a-z0-9-]+-fn\d+$/, '');
          strokeColorAndTagMap.set(st.id, {
            newId: `${cleanBaseId}-eqsrc-${graphBuilt.groupId}-fn${entry.fnIdx}`,
          });
        }
      }

      const oldGraphGroupIds = new Set<string>();
      for (const st of rawSelStrokes) {
        if (st.groupId?.startsWith('math-graph-grp-')) {
          oldGraphGroupIds.add(st.groupId);
        }
        const m = st.id.match(/-eqsrc-(math-graph-grp-[a-z0-9-]+)-fn\d+$/);
        if (m && m[1]) oldGraphGroupIds.add(m[1]);
      }

      animateAndCommitMathGraph(graphBuilt, (page: any) => ({
        ...page,
        strokes: page.strokes
          .filter((s: any) => !(s.groupId && oldGraphGroupIds.has(s.groupId)))
          .map((s: any) => {
            const mapped = strokeColorAndTagMap.get(s.id);
            if (!mapped) return s;
            return {
              ...s,
              id: mapped.newId,
              color: mapped.color || s.color,
            };
          }),
        texts: (page.texts || []).filter((t: any) => !(t.groupId && oldGraphGroupIds.has(t.groupId))),
      }));
      showToast(
        `📈 Διάγραμμα (${graphBuilt.kindLabel}): Σχεδιάζεται δίπλα στην εξίσωση! Είναι πλήρως επεξεργάσιμο σε μέγεθος, χρώμα & θέση.`
      );
    } finally {
      setIsConvertingHandwriting(false);
    }
  };

  return handleConvertLassoToMathGraph;
}

export interface createHandleCreateMathGraphFromTextBoxCtx {
  activePage: NotePage;
  getStrokeBounds: (stroke: StrokeObject) => { minX: number; minY: number; maxX: number; maxY: number };
  [key: string]: any;
}

export function createHandleCreateMathGraphFromTextBox(fnCtx: createHandleCreateMathGraphFromTextBoxCtx) {
  const {
    activeLayerId,
    activePage,
    animateAndCommitMathGraph,
    editingTextId,
    getStrokeBounds,
    selectedTextId,
    setWaveDiagramPrompt,
    showToast
  } = fnCtx;

  const handleCreateMathGraphFromTextBox = async (targetTxtId?: string) => {
      const txtId = targetTxtId || selectedTextId || editingTextId;
      const txtObj = (activePage.texts || []).find((t) => t.id === txtId);
      if (!txtObj) {
        showToast('ℹ️ Γράψε πρώτα μια εξίσωση στο πλαίσιο κειμένου (π.χ. (x^2)/9 + (y^2)/16 = 25 ή y = ax + b)!');
        return;
      }
      let rawEq = (
        (txtObj.isMath ? txtObj.latex || txtObj.text : txtObj.text || txtObj.latex) || ''
      ).trim();
      if (!rawEq) {
        showToast('ℹ️ Το πλαίσιο κειμένου είναι κενό — γράψε πρώτα την εξίσωση (π.χ. x^2 + y^2 = 1)!');
        return;
      }

      // If this text box has a single indexed equation (e.g. y_1 = ... or u_1 = ...), check if there are sibling indexed equations right above/below it!
      const isIndexedFnText = (s: string) =>
        /^\s*(?:\\text\{)?Σ?[a-zA-Zα-ωΑ-Ω]\s*(?:_\s*\{?\s*[1-9]\s*\}?|[1-9₁₂₃₄])(?:\s*\(\s*[xχt]\s*\))?\s*=/m.test(s);
      let matchedSiblingTxts: TextObject[] = [];
      if (!rawEq.includes('\n') && isIndexedFnText(rawEq)) {
        const siblingTxts = (activePage.texts || [])
          .filter((t) => {
            if (t.groupId?.startsWith('math-graph-grp-')) return false;
            const tContent = ((t.isMath ? t.latex || t.text : t.text || t.latex) || '').trim();
            if (!tContent || !isIndexedFnText(tContent)) return false;
            return Math.abs(t.x - txtObj.x) <= 240 && Math.abs(t.y - txtObj.y) <= 280;
          })
          .sort((a, b) => a.y - b.y);
        if (siblingTxts.length >= 2) {
          matchedSiblingTxts = siblingTxts;
          rawEq = siblingTxts
            .map((t) => ((t.isMath ? t.latex || t.text : t.text || t.latex) || '').trim())
            .join('\n');
        }
      }

      const domEl = document.querySelector(`[data-text-id="${txtObj.id}"]`) as HTMLElement | null;
      const boxW = txtObj.boxWidth || domEl?.offsetWidth || 180;
      const boxH = txtObj.boxHeight || domEl?.offsetHeight || 48;

      const pW = getPageLogicalWidth(activePage);
      const pH = getPageLogicalHeight(activePage);
      const diagW = 240;
      const diagH = 240;
      let centerX = txtObj.x + boxW + 56 + diagW / 2;
      let centerY = Math.max(diagH / 2 + 24, Math.min(pH - diagH / 2 - 24, txtObj.y + boxH / 2));
      if (centerX + diagW / 2 + 24 > pW) {
        centerX = Math.max(diagW / 2 + 24, Math.min(pW - diagW / 2 - 24, txtObj.x + boxW / 2));
        centerY = Math.min(pH - diagH / 2 - 24, txtObj.y + boxH + 48 + diagH / 2);
      }

      const axisInk = isDarkPaperColor(getEffectivePaperColor(activePage)) ? '#f8fafc' : '#0f172a';
      const targetLayerId = txtObj.layerId || activeLayerId;

      const candidateEquations = Array.from(
        new Set(
          (matchedSiblingTxts.length > 0 ? [rawEq] : [rawEq, txtObj.latex, txtObj.text])
            .map((c) => (c || '').trim())
            .filter(Boolean)
        )
      );

      const {
        detectWaveTwoVarEquation,
        tryBuildOscillationDiagramStrokes,
        buildMathGraphStrokesFromEquation,
      } = await loadMathGraphEngine();

      // 0. Αν η εξίσωση είναι κύματος δύο μεταβλητών (x, t) — π.χ. y = A·ημ(2πt/T - 2πx/λ), u_y(x,t), a_y(x,t), φ(x,t) —
      // ρώτα τον χρήστη αν θέλει Στιγμιότυπο Κύματος f(x) με t=σταθ. ή Διάγραμμα Ταλάντωσης f(t) με x=σταθ. (από t_αφ = x/u)!
      for (const candEq of candidateEquations) {
        const wDet = detectWaveTwoVarEquation(candEq);
        if (wDet && wDet.isWaveXT && !wDet.forcedMode) {
          setWaveDiagramPrompt({
            candEq,
            displayEq: rawEq,
            info: wDet,
            centerX,
            centerY,
            diagW,
            diagH,
            axisInk,
            targetLayerId,
            sourceTextId: txtObj.id,
          });
          return;
        }
      }

      let graphBuilt: ReturnType<MathGraphModule['buildMathGraphStrokesFromEquation']> = null;
      // 1. Check Physics Equations Library across ALL candidate transcriptions first!
      for (const candEq of candidateEquations) {
        graphBuilt = tryBuildOscillationDiagramStrokes(
          candEq,
          centerX,
          centerY,
          diagW,
          diagH,
          '#dc2626',
          axisInk,
          targetLayerId
        );
        if (graphBuilt) break;
      }
      // 2. Fall back to generic 2D math plotter if not in Physics Library
      if (!graphBuilt) {
        for (const candEq of candidateEquations) {
          graphBuilt = buildMathGraphStrokesFromEquation(
            candEq,
            centerX,
            centerY,
            diagW,
            diagH,
            '#dc2626',
            axisInk,
            targetLayerId
          );
          if (graphBuilt) break;
        }
      }

      if (!graphBuilt) {
        showToast(
          '⚠️ Δεν αναγνωρίστηκε έγκυρη εξίσωση (π.χ. δοκίμασε K = 1/2 m u^2, U = 1/2 D x^2, ΣF = -D x, y = ax + b ή (x^2)/9 + (y^2)/16 = 25)!'
        );
        return;
      }

      const curveColorEntries: { fnIdx: number; color: string }[] = [];
      const seenFn = new Set<number>();
      for (const gs of graphBuilt.strokes) {
        if (!gs.id.includes('-crv-')) continue;
        const fnM = gs.id.match(/-crv-fn(\d+)-/);
        const fnIdx = fnM ? parseInt(fnM[1], 10) : 0;
        if (!seenFn.has(fnIdx)) {
          seenFn.add(fnIdx);
          curveColorEntries.push({ fnIdx, color: gs.color || '#dc2626' });
        }
      }
      curveColorEntries.sort((a, b) => a.fnIdx - b.fnIdx);

      animateAndCommitMathGraph(graphBuilt, (page: any) => {
        const oldGraphGroupIds = new Set<string>();
        const targetTxts = matchedSiblingTxts.length >= 2 ? matchedSiblingTxts : [txtObj];
        for (const tt of targetTxts) {
          const m = tt.id.match(/-(math-graph-grp-[a-z0-9-]+)-(?:fn\d+|multi)$/);
          if (m && m[1]) oldGraphGroupIds.add(m[1]);
        }
        const grpBounds = new Map<string, { minX: number; minY: number; maxX: number; maxY: number }>();
        for (const s of page.strokes) {
          if (!s.groupId?.startsWith('math-graph-grp-')) continue;
          const b = getStrokeBounds(s);
          const cur = grpBounds.get(s.groupId);
          if (!cur) {
            grpBounds.set(s.groupId, { ...b });
          } else {
            cur.minX = Math.min(cur.minX, b.minX);
            cur.minY = Math.min(cur.minY, b.minY);
            cur.maxX = Math.max(cur.maxX, b.maxX);
            cur.maxY = Math.max(cur.maxY, b.maxY);
          }
        }
        for (const [gid, b] of grpBounds.entries()) {
          const gx = (b.minX + b.maxX) / 2;
          const gy = (b.minY + b.maxY) / 2;
          if (Math.hypot(gx - centerX, gy - centerY) <= 180) {
            oldGraphGroupIds.add(gid);
          }
        }

        return {
          ...page,
          strokes: page.strokes.filter((s: any) => !(s.groupId && oldGraphGroupIds.has(s.groupId))),
          texts: (page.texts || [])
            .filter((t: any) => !(t.groupId && oldGraphGroupIds.has(t.groupId)))
            .map((t: any) => {
              if (matchedSiblingTxts.length >= 2 && curveColorEntries.length >= 2) {
                const sibIdx = matchedSiblingTxts.findIndex((st) => st.id === t.id);
                if (sibIdx !== -1) {
                  const entry = curveColorEntries[Math.min(sibIdx, curveColorEntries.length - 1)];
                  const cleanBaseId = t.id.replace(/-(math-graph-grp-[a-z0-9-]+)-(?:fn\d+|multi)$/, '');
                  return {
                    ...t,
                    id: `${cleanBaseId}-${graphBuilt.groupId}-fn${entry.fnIdx}`,
                    color: entry.color,
                  };
                }
              }
              if (t.id === txtObj.id) {
                const cleanBaseId = t.id.replace(/-(math-graph-grp-[a-z0-9-]+)-(?:fn\d+|multi)$/, '');
                if (curveColorEntries.length >= 2) {
                  return {
                    ...t,
                    id: `${cleanBaseId}-${graphBuilt.groupId}-multi`,
                  };
                }
                if (curveColorEntries.length === 1) {
                  return {
                    ...t,
                    id: `${cleanBaseId}-${graphBuilt.groupId}-fn${curveColorEntries[0].fnIdx}`,
                  };
                }
              }
              return t;
            }),
        };
      });
      showToast(
        `📈 Διάγραμμα (${graphBuilt.kindLabel}): Σχεδιάζεται δίπλα στην εξίσωση! Είναι πλήρως επεξεργάσιμο σε μέγεθος, χρώμα & θέση.`
      );
    };

  return handleCreateMathGraphFromTextBox;
}

export interface createHandleAddSelectedToShapeLibraryCtx {
  activePage: NotePage;
  selectedImageId: string | null;
  selectedImageIds: string[];
  selectedLassoTextIds: string[];
  selectedStrokeIds: string[];
  [key: string]: any;
}

export function createHandleAddSelectedToShapeLibrary(fnCtx: createHandleAddSelectedToShapeLibraryCtx) {
  const {
    activeNodeStrokeId,
    activePage,
    drawStrokeOnContext,
    editingTextId,
    getStrokeSamplePoints,
    selectedImageId,
    selectedImageIds,
    selectedLassoTextIds,
    selectedStrokeIds,
    selectedTextId,
    setEditingLibItemId,
    setEditingLibTagsInput,
    setEditingLibTitle,
    setLibraryTab,
    setShapeLibrary,
    setShowShapeLibraryPanel,
    shapeLibrary,
    showToast
  } = fnCtx;

  const handleAddSelectedToShapeLibrary = () => {
    const baseIds =
      selectedStrokeIds.length > 0
        ? selectedStrokeIds
        : activeNodeStrokeId
        ? [activeNodeStrokeId]
        : [];
    const baseSet = new Set(baseIds);
    const textBaseIds =
      selectedLassoTextIds.length > 0
        ? selectedLassoTextIds
        : selectedTextId
        ? [selectedTextId]
        : editingTextId
        ? [editingTextId]
        : [];
    const textBaseSet = new Set(textBaseIds);
    const groupIds = new Set<string>();
    for (const s of activePage.strokes) {
      if (baseSet.has(s.id) && s.groupId) groupIds.add(s.groupId);
    }
    for (const t of activePage.texts || []) {
      if (textBaseSet.has(t.id) && t.groupId) groupIds.add(t.groupId);
    }
    const selStrokes = activePage.strokes.filter(
      (s) => baseSet.has(s.id) || (s.groupId && groupIds.has(s.groupId))
    );
    const selTexts = (activePage.texts || []).filter(
      (t) => textBaseSet.has(t.id) || (t.groupId && groupIds.has(t.groupId))
    );
    const imgIdSet = new Set<string>(selectedImageIds || []);
    if (selectedImageId) imgIdSet.add(selectedImageId);
    const selImages = (activePage.images || []).filter((im) => imgIdSet.has(im.id));

    if (selImages.length === 1 && selStrokes.length === 0 && selTexts.length === 0) {
      const selImg = selImages[0];
      const newItem: SavedLibraryItem = {
        id: `lib-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: `Στοιχείο #${shapeLibrary.length + 1}`,
        createdAt: new Date().toLocaleTimeString('el-GR', { hour: '2-digit', minute: '2-digit' }),
        thumbnailDataUrl: selImg.dataUrl,
        tags: [],
        image: structuredClone(selImg),
        images: [structuredClone(selImg)],
      };
      setShapeLibrary((prev: any) => [newItem, ...prev]);
      setShowShapeLibraryPanel(true);
      setLibraryTab('custom');
      setEditingLibItemId(newItem.id);
      setEditingLibTitle(newItem.title);
      setEditingLibTagsInput('');
      showToast('⭐ Αποθηκεύτηκε στα «Αγαπημένα» — σύρε το παντού με Drag & Drop!');
      return;
    }

    if (selStrokes.length === 0 && selTexts.length === 0 && selImages.length === 0) {
      showToast('ℹ️ Επίλεξε πρώτα σχήματα, μολυβιές, κείμενα ή εικόνες με το Λάσο!');
      return;
    }

    // Compute tight bounding box across all selected strokes, texts, and images
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (const s of selStrokes) {
      const pts = getStrokeSamplePoints(s);
      for (const p of pts) {
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
      }
    }
    for (const t of selTexts) {
      const tw = t.boxWidth || Math.max(80, (t.text?.length || 4) * ((t.fontSize || 24) * 0.55));
      const th = t.boxHeight || Math.max(32, (t.fontSize || 24) * 1.35);
      if (t.x < minX) minX = t.x;
      if (t.y < minY) minY = t.y;
      if (t.x + tw > maxX) maxX = t.x + tw;
      if (t.y + th > maxY) maxY = t.y + th;
    }
    for (const im of selImages) {
      const iw = Math.max(16, im.width || 160);
      const ih = Math.max(16, im.height || 120);
      if (im.x < minX) minX = im.x;
      if (im.y < minY) minY = im.y;
      if (im.x + iw > maxX) maxX = im.x + iw;
      if (im.y + ih > maxY) maxY = im.y + ih;
    }
    const spanW = Math.max(24, maxX - minX);
    const spanH = Math.max(24, maxY - minY);
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    // Render 2x Retina miniature thumbnail using the exact drawStrokeOnContext engine
    const thumbW = 180;
    const thumbH = 128;
    const c = document.createElement('canvas');
    c.width = thumbW * 2;
    c.height = thumbH * 2;
    const ctx = c.getContext('2d')!;
    ctx.scale(2, 2);
    const pad = 18;
    const scale = Math.min((thumbW - pad * 2) / spanW, (thumbH - pad * 2) / spanH, 2.2);
    ctx.save();
    ctx.translate(thumbW / 2, thumbH / 2);
    ctx.scale(scale, scale);
    ctx.translate(-centerX, -centerY);
    for (const im of selImages) {
      const cachedEl = fnCtx.imageElementsCacheRef?.current?.get(im.dataUrl);
      if (cachedEl && cachedEl.complete && cachedEl.naturalWidth > 0) {
        try {
          ctx.drawImage(cachedEl, im.x, im.y, im.width || 160, im.height || 120);
        } catch {
          // ignore tainted/incomplete image
        }
      }
    }
    for (const s of selStrokes) {
      drawStrokeOnContext(ctx, s, false);
    }
    for (const t of selTexts) {
      const fs = t.fontSize || 24;
      ctx.save();
      ctx.font = `${t.bold ? 'bold ' : ''}${fs}px sans-serif`;
      ctx.fillStyle = t.color || '#1e293b';
      ctx.textBaseline = 'top';
      const lines = (t.text || '').split('\n');
      lines.forEach((ln, idx) => {
        ctx.fillText(ln, t.x + 4, t.y + 2 + idx * (fs * 1.18));
      });
      ctx.restore();
    }
    ctx.restore();

    let thumbnailDataUrl = c.toDataURL('image/webp', 0.85);
    if (!thumbnailDataUrl.startsWith('data:image/webp')) {
      thumbnailDataUrl = c.toDataURL('image/png');
    }
    const defaultTitle =
      selTexts.length > 0 && selTexts[0].text?.trim()
        ? selTexts[0].text.trim().split('\n')[0].slice(0, 28)
        : `Στοιχείο #${shapeLibrary.length + 1}`;
    const newItem: SavedLibraryItem = {
      id: `lib-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: defaultTitle,
      createdAt: new Date().toLocaleTimeString('el-GR', { hour: '2-digit', minute: '2-digit' }),
      thumbnailDataUrl,
      tags: [],
      strokes: selStrokes.length > 0 ? structuredClone(selStrokes) : undefined,
      texts: selTexts.length > 0 ? structuredClone(selTexts) : undefined,
      images: selImages.length > 0 ? structuredClone(selImages) : undefined,
    };

    setShapeLibrary((prev: any) => [newItem, ...prev]);
    setShowShapeLibraryPanel(true);
    setLibraryTab('custom');
    setEditingLibItemId(newItem.id);
    setEditingLibTitle(newItem.title);
    setEditingLibTagsInput('');
    showToast('⭐ Αποθηκεύτηκε στα «Αγαπημένα» — σύρε το παντού με Drag & Drop!');
  };

  return handleAddSelectedToShapeLibrary;
}

export interface createHandleOpenAiAnimateForSelectionCtx {
  activePage: NotePage;
  getStrokeBounds: (stroke: StrokeObject) => { minX: number; minY: number; maxX: number; maxY: number };
  selectedImageId: string | null;
  selectedImageIds: string[];
  selectedStrokeIds: string[];
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createHandleOpenAiAnimateForSelection(fnCtx: createHandleOpenAiAnimateForSelectionCtx) {
  const {
    activePage,
    consumeAiQuotaOrOpenModal,
    currentUser,
    customGeminiKey,
    drawStrokeOnContext,
    getStrokeBounds,
    imageElementsCacheRef,
    isAiUnavailable,
    selectedImageId,
    selectedImageIds,
    selectedStrokeIds,
    setAiAnimateModal,
    showToast,
    updateActivePage
  } = fnCtx;

  const handleOpenAiAnimateForSelection = async (targetImgOverride?: ImageObject) => {
    const effImgIds =
      selectedImageIds.length > 0
        ? selectedImageIds
        : selectedImageId
        ? [selectedImageId]
        : [];
    let selImgs = targetImgOverride
      ? [targetImgOverride]
      : (activePage.images || []).filter((im) => effImgIds.includes(im.id));
    let selStrokes = targetImgOverride
      ? []
      : activePage.strokes.filter((s) => selectedStrokeIds.includes(s.id));

    if (selImgs.length === 0 && selStrokes.length === 0) {
      if (isAiUnavailable) {
        consumeAiQuotaOrOpenModal('✨ Ζωντάνεμα');
        return;
      }
      showToast('ℹ️ Επίλεξε πρώτα μια εικόνα ή ένα σχέδιο με το Lasso!');
      return;
    }

    // If opened from ⚙️ on an image that animates a composite diagram layer with companion strokes, include all objects on that layer
    if (targetImgOverride) {
      const layerImgs = (activePage.images || []).filter((im) => im.layerId === targetImgOverride.layerId);
      const layerStrokes = (activePage.strokes || []).filter((s) => s.layerId === targetImgOverride.layerId);
      const hasCompositeBox =
        layerStrokes.length > 0 &&
        targetImgOverride.aiAnimBox &&
        (Math.abs(targetImgOverride.aiAnimBox.width - targetImgOverride.width) > 12 ||
          Math.abs(targetImgOverride.aiAnimBox.height - targetImgOverride.height) > 12);
      if (hasCompositeBox) {
        selImgs = layerImgs;
        selStrokes = layerStrokes;
      }
    }

    // Compute exact tight bounding box (zero padding so it never expands right/left/top/bottom)
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (const im of selImgs) {
      if (im.x < minX) minX = im.x;
      if (im.y < minY) minY = im.y;
      if (im.x + im.width > maxX) maxX = im.x + im.width;
      if (im.y + im.height > maxY) maxY = im.y + im.height;
    }
    for (const s of selStrokes) {
      const b = getStrokeBounds(s);
      if (b.minX < minX) minX = b.minX;
      if (b.minY < minY) minY = b.minY;
      if (b.maxX > maxX) maxX = b.maxX;
      if (b.maxY > maxY) maxY = b.maxY;
    }
    minX = Math.round(minX);
    minY = Math.round(minY);
    const boxW = Math.max(40, Math.round(maxX - minX));
    const boxH = Math.max(40, Math.round(maxY - minY));
    const targetBox = { x: minX, y: minY, width: boxW, height: boxH };

    // Render exact on-page visual snapshot (preserving transparency, exact aspect ratio, and clipPolygon)
    let snapshotUrl = selImgs.length === 1 && selStrokes.length === 0 ? selImgs[0].dataUrl : '';
    const c = document.createElement('canvas');
    const scale = Math.min(2, 1280 / Math.max(boxW, boxH, 1));
    c.width = Math.max(1, Math.round(boxW * scale));
    c.height = Math.max(1, Math.round(boxH * scale));
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.scale(scale, scale);
      ctx.translate(-minX, -minY);
      let drewAny = false;
      for (const im of selImgs) {
        const el = imageElementsCacheRef.current.get(im.dataUrl);
        if (el) {
          ctx.save();
          if (im.rotation) {
            const icx = im.x + im.width / 2;
            const icy = im.y + im.height / 2;
            ctx.translate(icx, icy);
            ctx.rotate((im.rotation * Math.PI) / 180);
            ctx.translate(-icx, -icy);
          }
          if (im.clipPolygon && im.clipPolygon.length >= 3) {
            ctx.beginPath();
            ctx.moveTo(im.x + im.clipPolygon[0].x, im.y + im.clipPolygon[0].y);
            for (let i = 1; i < im.clipPolygon.length; i++) {
              ctx.lineTo(im.x + im.clipPolygon[i].x, im.y + im.clipPolygon[i].y);
            }
            ctx.closePath();
            ctx.clip();
          }
          ctx.drawImage(el, im.x, im.y, im.width, im.height);
          ctx.restore();
          drewAny = true;
        }
      }
      for (const s of selStrokes) {
        drawStrokeOnContext(ctx, s, false);
        drewAny = true;
      }
      if (drewAny) {
        snapshotUrl = c.toDataURL('image/png');
      }
    }

    const primaryImg =
      targetImgOverride ||
      selImgs.find((im) => im.aiAnimation) ||
      (selImgs.length > 0 ? selImgs[0] : null);
    const primaryImgId = primaryImg ? primaryImg.id : null;
    const existingSpec = primaryImg?.aiAnimation || null;

    // If the image already has a Vision animation spec, immediately ensure it is playing on the page too
    if (existingSpec && primaryImgId) {
      updateActivePage((page) => ({
        ...page,
        images: (page.images || []).map((im) =>
          im.id === primaryImgId
            ? { ...im, aiAnimBox: targetBox, aiAnimMode: 'sketch' }
            : im
        ),
      }));
    }

    if (!existingSpec) {
      if (!consumeAiQuotaOrOpenModal('✨ Ζωντάνεμα')) {
        return;
      }
    }

    setAiAnimateModal({
      targetImageId: primaryImgId,
      snapshotDataUrl: snapshotUrl,
      box: targetBox,
      spec: existingSpec,
      isAnalyzing: !existingSpec,
    });

    if (!existingSpec) {
      trackAiAction('anim', currentUser);
      const { analyzeImageForSmartSketchAnimation } = await import(
        '../ai/smartSketchAnimator'
      );
      const analyzed = await analyzeImageForSmartSketchAnimation(snapshotUrl, customGeminiKey);
      if (analyzed) {
        setAiAnimateModal((prev: any) =>
          prev
            ? {
                ...prev,
                spec: analyzed,
                isAnalyzing: false,
              }
            : null
        );
        if (primaryImgId) {
          updateActivePage((page) => ({
            ...page,
            images: (page.images || []).map((im) =>
              im.id === primaryImgId
                ? {
                    ...im,
                    aiAnimation: analyzed,
                    aiAnimBox: targetBox,
                    aiAnimMode: 'sketch',
                  }
                : im
            ),
          }));
        }
        showToast(`✨ Ζωντάνεμα «${analyzed.sceneTitle}» έτοιμο με ήχο!`);
      } else {
        setAiAnimateModal((prev: any) => (prev ? { ...prev, isAnalyzing: false } : null));
        showToast('⚠️ Δεν ήταν δυνατή η ανάλυση της εικόνας από το Gemini Vision.');
      }
    }
  };

  return handleOpenAiAnimateForSelection;
}
