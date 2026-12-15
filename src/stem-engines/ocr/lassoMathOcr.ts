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
        bold: true,
        fontFamily: 'akrivi',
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
          bold: true,
          fontFamily: 'akrivi',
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
          bold: true,
          fontFamily: 'akrivi',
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
          bold: true,
          fontFamily: 'akrivi',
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

