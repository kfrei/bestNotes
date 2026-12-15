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
      const chosenFont: TextFontStyle = 'akrivi';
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
      showToast('✍️ Κείμενο OCR: Το χειρόγραφο μετατράπηκε σε Ακριβή! (Ctrl+Z για αναίρεση)');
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
      const chosenFont: TextFontStyle = 'akrivi';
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

