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

