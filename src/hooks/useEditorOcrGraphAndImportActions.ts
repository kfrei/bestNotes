/**
 * Editor OCR, Math Graph, Custom Snippets & File Import Action Hook
 * Extracts the async OCR/Math/3D-Molecule/File-Import callback wrappers out of `src/App.tsx`.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  loadLassoOcrHandlers,
  type LassoOcrHandlersMod,
} from '../stem-engines/ocr/lazyLassoOcrHandlers';
import { type WaveTwoVarDetection } from '../stem-engines/mathGraphs/lazyMathGraphs';
import {
  getCachedEditorEngines,
  loadEditorEngines,
  type EditorEnginesRuntimeMod,
} from '../canvas-tools/lazyEditorEngines';
import { createHandleInsertFromShapeLibrary } from '../features/library/librarySyncAndFolderOps';
import { createImportFilesAsDocument } from '../services/import/importFilesAsDocument';
import { importGoodnotesFile } from '../utils/lazyPdfAndDrive';
import { trackFileCreation } from '../features/admin';
import {
  SHAPE_LIBRARY_STORAGE_KEY,
  loadCustomSnippetsFromIndexedDB,
  saveCustomSnippetsToIndexedDB,
} from '../services/storage';
import type { SavedLibraryItem } from '../components/panels/ShapeLibraryPanel';

export function useEditorOcrGraphAndImportActions(deps: Record<string, any>) {
  const {
    CANVAS_DPR,
    PAGE_GAP,
    activeDrawingPageIndexRef,
    activeLayerId,
    activeLibraryFolder,
    activeNodeStrokeId,
    activeNotebook,
    activePage,
    activePageIndex,
    activePlan,
    applyPaperTransformDirect,
    checkFileAndStorageOrOpenModal,
    checkPageLimitOrOpenModal,
    computeMaxFitFontSizeForBox,
    consumeAiQuotaOrOpenModal,
    currentUser,
    customGeminiKey,
    drawStrokeOnContext,
    editingTextId,
    fillStyle,
    fillTransparency,
    getNextDefaultAtomSimName,
    getNextPageZOrder,
    getStrokeBounds,
    getStrokeSamplePoints,
    getValidAtomSims,
    imageElementsCacheRef,
    initialAuthUid,
    insertImageDataUrlOnPage,
    isAdminUserRef,
    isAiUnavailable,
    isConvertingHandwriting,
    mathGraphHandImgObjRef,
    measureWrappedTextLayout,
    notebooks,
    pdfImportModeRef,
    pushNotebookToCloudTracked,
    reflowTextForResponsiveBox,
    selectedImageId,
    selectedImageIds,
    selectedLassoTextIds,
    selectedStrokeIds,
    selectedTextId,
    setActiveNodeStrokeId,
    setActiveNotebookId,
    setActivePageIndex,
    setActiveTool,
    setAiAnimateModal,
    setEditingLibItemId,
    setEditingLibTagsInput,
    setEditingLibTitle,
    setEditingTextId,
    setIsConvertingHandwriting,
    setLibraryTab,
    setNotebooks,
    setOpenNotebookIds,
    setSelectedImageId,
    setSelectedImageIds,
    setSelectedLassoTextIds,
    setSelectedStrokeIds,
    setSelectedTextId,
    setShapeLibrary,
    setShowShapeLibraryPanel,
    setShowSimulationPanel,
    setShowThumbnailsModal,
    setShowToolSubBar,
    setSimActiveCategory,
    setStatusBanner,
    setTextBold,
    setTextFontFamily,
    setTextFontSize,
    setUpgradeModalContext,
    setUserAiUsage,
    setViewMode,
    shapeLibrary,
    showToast,
    showcaseFolderNameRef,
    showcaseMasterNotebooksRef,
    strokeColor,
    strokeWidth,
    suppressNextUndoRecordRef,
    textAlign,
    textBold,
    textFontFamily,
    textFontSize,
    textShadow,
    triggerSmartAutoTagsForNotebook,
    updateActivePage,
    userAiUsageRef,
    userEditedInSessionRef,
    viewMode,
    zoomRef,
  } = deps;

  const loadImageElementForOcr = useCallback(
    async (dataUrl: string): Promise<HTMLImageElement | null> => {
      const cached = imageElementsCacheRef.current.get(dataUrl);
      if (cached && cached.complete && cached.naturalWidth > 0) {
        return cached;
      }
      return new Promise((resolve) => {
        const img = new Image();
        if (dataUrl.startsWith('http')) {
          img.crossOrigin = 'anonymous';
        }
        img.onload = () => {
          imageElementsCacheRef.current.set(dataUrl, img);
          resolve(img);
        };
        img.onerror = () => resolve(null);
        img.src = dataUrl.startsWith('/mind_maps/')
          ? dataUrl.replace(/\.png(\?.*)?$/i, '.webp$1')
          : dataUrl;
      });
    },
    [imageElementsCacheRef]
  );

  const handleConvertLassoToCalligraphic = useCallback(
    (...args: Parameters<ReturnType<LassoOcrHandlersMod['createHandleConvertLassoToCalligraphic']>>) => {
      void loadLassoOcrHandlers().then((m) =>
        m.createHandleConvertLassoToCalligraphic({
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
          updateActivePage,
        })(...args)
      );
    },
    [
      isConvertingHandwriting,
      selectedStrokeIds,
      selectedImageIds,
      selectedImageId,
      activeNodeStrokeId,
      activePage,
      activeNotebook?.title,
      strokeColor,
      activeLayerId,
      loadImageElementForOcr,
      computeMaxFitFontSizeForBox,
      updateActivePage,
      showToast,
      isAiUnavailable,
      consumeAiQuotaOrOpenModal,
      currentUser,
    ]
  );

  const handleConvertLassoToCodeOCR = useCallback(
    (...args: Parameters<ReturnType<LassoOcrHandlersMod['createHandleConvertLassoToCodeOCR']>>) => {
      void loadLassoOcrHandlers().then((m) =>
        m.createHandleConvertLassoToCodeOCR({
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
          updateActivePage,
        })(...args)
      );
    },
    [
      isConvertingHandwriting,
      selectedStrokeIds,
      selectedImageIds,
      selectedImageId,
      activeNodeStrokeId,
      activePage,
      activeNotebook?.title,
      strokeColor,
      activeLayerId,
      loadImageElementForOcr,
      computeMaxFitFontSizeForBox,
      measureWrappedTextLayout,
      updateActivePage,
      showToast,
      isAiUnavailable,
      consumeAiQuotaOrOpenModal,
      currentUser,
    ]
  );

  const handleEvaluateLassoMathOCR = useCallback(
    (...args: Parameters<ReturnType<LassoOcrHandlersMod['createHandleEvaluateLassoMathOCR']>>) => {
      void loadLassoOcrHandlers().then((m) =>
        m.createHandleEvaluateLassoMathOCR({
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
          suppressNextUndoRecordRef,
          updateActivePage,
        })(...args)
      );
    },
    [
      isConvertingHandwriting,
      selectedStrokeIds,
      selectedImageIds,
      selectedImageId,
      activeNodeStrokeId,
      activePage,
      activeNotebook?.title,
      activeLayerId,
      loadImageElementForOcr,
      updateActivePage,
      showToast,
      isAiUnavailable,
      consumeAiQuotaOrOpenModal,
      currentUser,
    ]
  );

  const [waveDiagramPrompt, setWaveDiagramPrompt] = useState<{
    candEq: string;
    displayEq: string;
    info: WaveTwoVarDetection;
    centerX: number;
    centerY: number;
    diagW: number;
    diagH: number;
    axisInk: string;
    targetLayerId: string;
    sourceStrokeIds?: string[];
    sourceTextId?: string;
  } | null>(null);

  const handleConvertLassoToMathOCR = useCallback(
    (...args: Parameters<ReturnType<LassoOcrHandlersMod['createHandleConvertLassoToMathOCR']>>) => {
      void loadLassoOcrHandlers().then((m) =>
        m.createHandleConvertLassoToMathOCR({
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
          suppressNextUndoRecordRef,
          updateActivePage,
        })(...args)
      );
    },
    [
      isConvertingHandwriting,
      selectedStrokeIds,
      selectedImageIds,
      selectedImageId,
      activeNodeStrokeId,
      activePage,
      activeNotebook?.title,
      strokeColor,
      activeLayerId,
      loadImageElementForOcr,
      updateActivePage,
      showToast,
      isAiUnavailable,
      consumeAiQuotaOrOpenModal,
      currentUser,
    ]
  );

  const handleConvertLassoToChemOCR = useCallback(
    (...args: Parameters<ReturnType<LassoOcrHandlersMod['createHandleConvertLassoToChemOCR']>>) => {
      void loadLassoOcrHandlers().then((m) =>
        m.createHandleConvertLassoToChemOCR({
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
          updateActivePage,
        })(...args)
      );
    },
    [
      isConvertingHandwriting,
      selectedStrokeIds,
      activeNodeStrokeId,
      activePage,
      activeNotebook?.title,
      getNextDefaultAtomSimName,
      getValidAtomSims,
      updateActivePage,
      showToast,
      isAiUnavailable,
      consumeAiQuotaOrOpenModal,
      activePlan,
      currentUser,
    ]
  );

  const handleCheckChemistryInTextBox = useCallback(
    (...args: Parameters<ReturnType<LassoOcrHandlersMod['createHandleCheckChemistryInTextBox']>>) => {
      void loadLassoOcrHandlers().then((m) =>
        m.createHandleCheckChemistryInTextBox({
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
          userAiUsageRef,
        })(...args)
      );
    },
    [
      selectedTextId,
      editingTextId,
      activePage,
      getNextDefaultAtomSimName,
      getValidAtomSims,
      updateActivePage,
      showToast,
    ]
  );

  const handleConvertLassoTo3DMoleculeOCR = useCallback(
    (...args: Parameters<ReturnType<LassoOcrHandlersMod['createHandleConvertLassoTo3DMoleculeOCR']>>) => {
      void loadLassoOcrHandlers().then((m) =>
        m.createHandleConvertLassoTo3DMoleculeOCR({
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
          suppressNextUndoRecordRef,
          updateActivePage,
        })(...args)
      );
    },
    [
      isConvertingHandwriting,
      selectedStrokeIds,
      activeNodeStrokeId,
      activePage,
      activeNotebook?.title,
      getNextDefaultAtomSimName,
      getValidAtomSims,
      updateActivePage,
      showToast,
    ]
  );

  const handleCreate3DMoleculeFromTextBox = useCallback(
    (...args: Parameters<ReturnType<EditorEnginesRuntimeMod['createHandleCreate3DMoleculeFromTextBox']>>) => {
      const run = (m: EditorEnginesRuntimeMod) =>
        m.createHandleCreate3DMoleculeFromTextBox({
          activePage,
          editingTextId,
          getNextDefaultAtomSimName,
          getValidAtomSims,
          selectedTextId,
          setEditingTextId,
          setSelectedTextId,
          showToast,
          suppressNextUndoRecordRef,
          updateActivePage,
        })(...args);
      const cached = getCachedEditorEngines();
      if (cached) return run(cached);
      void loadEditorEngines().then(run);
    },
    [selectedTextId, editingTextId, activePage, getNextDefaultAtomSimName, getValidAtomSims, updateActivePage, showToast]
  );

  const mathGraphAnimRafRef = useRef<number | null>(null);
  const mathGraphAnimCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isMathGraphAnimating, setIsMathGraphAnimating] = useState<boolean>(false);

  const animateAndCommitMathGraph = useCallback(
    (...args: Parameters<ReturnType<LassoOcrHandlersMod['createAnimateAndCommitMathGraph']>>) => {
      void loadLassoOcrHandlers().then((m) =>
        m.createAnimateAndCommitMathGraph({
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
          CANVAS_DPR,
        })(...args)
      );
    },
    [updateActivePage]
  );

  const handleConfirmWaveDiagramMode = useCallback(
    (...args: Parameters<ReturnType<LassoOcrHandlersMod['createHandleConfirmWaveDiagramMode']>>) => {
      void loadLassoOcrHandlers().then((m) =>
        m.createHandleConfirmWaveDiagramMode({
          activePage,
          animateAndCommitMathGraph,
          getStrokeBounds,
          setWaveDiagramPrompt,
          showToast,
          waveDiagramPrompt,
        })(...args)
      );
    },
    [waveDiagramPrompt, activePage, animateAndCommitMathGraph, showToast]
  );

  const handleConvertLassoToMathGraph = useCallback(
    (...args: Parameters<ReturnType<LassoOcrHandlersMod['createHandleConvertLassoToMathGraph']>>) => {
      void loadLassoOcrHandlers().then((m) =>
        m.createHandleConvertLassoToMathGraph({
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
          showToast,
        })(...args)
      );
    },
    [
      isConvertingHandwriting,
      selectedStrokeIds,
      activeNodeStrokeId,
      activePage,
      activeNotebook?.title,
      activeLayerId,
      animateAndCommitMathGraph,
      showToast,
    ]
  );

  const handleCreateMathGraphFromTextBox = useCallback(
    (...args: Parameters<ReturnType<LassoOcrHandlersMod['createHandleCreateMathGraphFromTextBox']>>) => {
      void loadLassoOcrHandlers().then((m) =>
        m.createHandleCreateMathGraphFromTextBox({
          activeLayerId,
          activePage,
          animateAndCommitMathGraph,
          editingTextId,
          getStrokeBounds,
          selectedTextId,
          setWaveDiagramPrompt,
          showToast,
        })(...args)
      );
    },
    [selectedTextId, editingTextId, activePage, activeLayerId, animateAndCommitMathGraph, showToast]
  );

  const handleInsertPowerCaretInText = useCallback(
    (...args: Parameters<ReturnType<EditorEnginesRuntimeMod['createHandleInsertPowerCaretInText']>>) => {
      const run = (m: EditorEnginesRuntimeMod) =>
        m.createHandleInsertPowerCaretInText({
          activeLayerId,
          activePage,
          editingTextId,
          selectedTextId,
          setEditingTextId,
          setSelectedTextId,
          strokeColor,
          textBold,
          textFontFamily,
          textFontSize,
          textShadow,
          updateActivePage,
        })(...args);
      const cached = getCachedEditorEngines();
      if (cached) return run(cached);
      void loadEditorEngines().then(run);
    },
    [
      editingTextId,
      selectedTextId,
      activePage,
      strokeColor,
      textFontSize,
      textBold,
      textShadow,
      textFontFamily,
      textAlign,
      activeLayerId,
      updateActivePage,
    ]
  );

  const handleInsertSubscriptInText = useCallback(
    (...args: Parameters<ReturnType<EditorEnginesRuntimeMod['createHandleInsertSubscriptInText']>>) => {
      const run = (m: EditorEnginesRuntimeMod) =>
        m.createHandleInsertSubscriptInText({
          activeLayerId,
          activePage,
          editingTextId,
          selectedTextId,
          setEditingTextId,
          setSelectedTextId,
          strokeColor,
          textBold,
          textFontFamily,
          textFontSize,
          textShadow,
          updateActivePage,
        })(...args);
      const cached = getCachedEditorEngines();
      if (cached) return run(cached);
      void loadEditorEngines().then(run);
    },
    [
      editingTextId,
      selectedTextId,
      activePage,
      strokeColor,
      textFontSize,
      textBold,
      textShadow,
      textFontFamily,
      textAlign,
      activeLayerId,
      updateActivePage,
    ]
  );

  const handleConvertTextToMath = useCallback(
    (...args: Parameters<ReturnType<EditorEnginesRuntimeMod['createHandleConvertTextToMath']>>) => {
      const run = (m: EditorEnginesRuntimeMod) =>
        m.createHandleConvertTextToMath({
          activePage,
          editingTextId,
          selectedTextId,
          setEditingTextId,
          setSelectedTextId,
          showToast,
          suppressNextUndoRecordRef,
          updateActivePage,
        })(...args);
      const cached = getCachedEditorEngines();
      if (cached) return run(cached);
      void loadEditorEngines().then(run);
    },
    [editingTextId, selectedTextId, activePage.texts, updateActivePage, showToast]
  );

  const handleConvertSelectedStrokesToPolygon = useCallback(
    (...args: Parameters<ReturnType<EditorEnginesRuntimeMod['createConvertSelectedStrokesToPolygon']>>) => {
      const run = (m: EditorEnginesRuntimeMod) =>
        m.createConvertSelectedStrokesToPolygon({
          activeLayerId,
          activeNodeStrokeId,
          activePage,
          fillStyle,
          fillTransparency,
          selectedStrokeIds,
          setActiveNodeStrokeId,
          setSelectedStrokeIds,
          showToast,
          strokeColor,
          strokeWidth,
          updateActivePage,
        })(...args);
      const cached = getCachedEditorEngines();
      if (cached) return run(cached);
      void loadEditorEngines().then(run);
    },
    [
      selectedStrokeIds,
      activeNodeStrokeId,
      activePage,
      strokeColor,
      strokeWidth,
      fillStyle,
      fillTransparency,
      activeLayerId,
      updateActivePage,
      showToast,
    ]
  );

  useEffect(() => {
    const ownerKey = currentUser?.uid || initialAuthUid || '__guest__';
    let cancelled = false;
    void loadCustomSnippetsFromIndexedDB<SavedLibraryItem>(ownerKey).then((idbItems) => {
      if (cancelled || !idbItems || idbItems.length === 0) return;
      setShapeLibrary((prev: SavedLibraryItem[]) => (prev.length >= idbItems.length ? prev : idbItems));
    });
    return () => {
      cancelled = true;
    };
  }, [currentUser?.uid, initialAuthUid, setShapeLibrary]);

  useEffect(() => {
    const ownerKey = currentUser?.uid || '__guest__';
    void saveCustomSnippetsToIndexedDB(ownerKey, shapeLibrary);
    try {
      localStorage.setItem(`${SHAPE_LIBRARY_STORAGE_KEY}_${ownerKey}`, JSON.stringify(shapeLibrary));
    } catch {
      // IndexedDB preserves full snippets even if 5MB localStorage quota is exceeded
    }
  }, [currentUser, shapeLibrary]);

  const handleAddSelectedToShapeLibrary = (
    ...args: Parameters<ReturnType<LassoOcrHandlersMod['createHandleAddSelectedToShapeLibrary']>>
  ) => {
    void loadLassoOcrHandlers().then((m) =>
      m.createHandleAddSelectedToShapeLibrary({
        activeNodeStrokeId,
        activePage,
        drawStrokeOnContext,
        editingTextId,
        getStrokeSamplePoints,
        imageElementsCacheRef,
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
        showToast,
      })(...args)
    );
  };

  const handleOpenAiAnimateForSelection = (
    ...args: Parameters<ReturnType<LassoOcrHandlersMod['createHandleOpenAiAnimateForSelection']>>
  ) => {
    void loadLassoOcrHandlers().then((m) =>
      m.createHandleOpenAiAnimateForSelection({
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
        updateActivePage,
      })(...args)
    );
  };

  const handleInsertFromShapeLibrary = (
    ...args: Parameters<ReturnType<typeof createHandleInsertFromShapeLibrary>>
  ) =>
    createHandleInsertFromShapeLibrary({
      activeLayerId,
      activePage,
      getNextPageZOrder,
      insertImageDataUrlOnPage,
      setActiveNodeStrokeId,
      setActiveTool,
      setSelectedImageId,
      setSelectedImageIds,
      setSelectedLassoTextIds,
      setSelectedStrokeIds,
      setShowShapeLibraryPanel,
      showToast,
      suppressNextUndoRecordRef,
      updateActivePage,
    })(...args);

  const importFilesAsDocument = (
    ...args: Parameters<ReturnType<typeof createImportFilesAsDocument>>
  ) =>
    createImportFilesAsDocument({
      activeDrawingPageIndexRef,
      activeLibraryFolder,
      activeNotebook,
      activePage,
      activePageIndex,
      activePlan,
      applyPaperTransformDirect,
      checkFileAndStorageOrOpenModal,
      checkPageLimitOrOpenModal,
      currentUser,
      isAdminUserRef,
      notebooks,
      pdfImportModeRef,
      pushNotebookToCloudTracked,
      setActiveNotebookId,
      setActivePageIndex,
      setNotebooks,
      setOpenNotebookIds,
      setShowThumbnailsModal,
      setStatusBanner,
      setUpgradeModalContext,
      setViewMode,
      showToast,
      showcaseFolderNameRef,
      showcaseMasterNotebooksRef,
      triggerSmartAutoTagsForNotebook,
      userEditedInSessionRef,
      viewMode,
      zoomRef,
      PAGE_GAP,
    })(...args);

  const handlePdfOrDocFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    e.target.value = '';
    await importFilesAsDocument(files, false);
  };

  const handleGoodnotesFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const lowerName = file.name.toLowerCase();
    if (
      file.type === 'application/pdf' ||
      lowerName.endsWith('.pdf') ||
      lowerName.endsWith('.jpg') ||
      lowerName.endsWith('.jpeg') ||
      lowerName.endsWith('.png') ||
      lowerName.endsWith('.webp')
    ) {
      pdfImportModeRef.current = 'new-notebook';
      await handlePdfOrDocFileChange(e);
      return;
    }
    if (!checkFileAndStorageOrOpenModal(1, file.size || 0)) {
      e.target.value = '';
      return;
    }
    try {
      const importedNb = await importGoodnotesFile(file);
      userEditedInSessionRef.current.add(importedNb.id);
      trackFileCreation(currentUser);
      setNotebooks((prev: any[]) => [importedNb, ...prev]);
      setOpenNotebookIds((prev: string[]) =>
        prev.includes(importedNb.id) ? prev : [...prev, importedNb.id]
      );
      setActiveNotebookId(importedNb.id);
      setActivePageIndex(0);
      setViewMode('editor');
      showToast(`📂 Φορτώθηκε το "${file.name}" (${importedNb.pages.length} σελ.)!`);
    } catch {
      showToast('⚠️ Σφάλμα ανάγνωσης αρχείου .bestNotes');
    }
    e.target.value = '';
  };

  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const lowerName = file.name.toLowerCase();
    if (
      lowerName.endsWith('.bestnotes') ||
      lowerName.endsWith('.goodnotes') ||
      lowerName.endsWith('.zip')
    ) {
      void handleGoodnotesFileChange(e);
      return;
    }
    if (file.type === 'application/pdf' || lowerName.endsWith('.pdf')) {
      pdfImportModeRef.current = 'insert-pages';
      void handlePdfOrDocFileChange(e);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        insertImageDataUrlOnPage(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return {
    animateAndCommitMathGraph,
    handleAddSelectedToShapeLibrary,
    handleCheckChemistryInTextBox,
    handleConfirmWaveDiagramMode,
    handleConvertLassoTo3DMoleculeOCR,
    handleConvertLassoToCalligraphic,
    handleConvertLassoToChemOCR,
    handleConvertLassoToCodeOCR,
    handleConvertLassoToMathGraph,
    handleConvertLassoToMathOCR,
    handleEvaluateLassoMathOCR,
    handleConvertSelectedStrokesToPolygon,
    handleConvertTextToMath,
    handleCreate3DMoleculeFromTextBox,
    handleCreateMathGraphFromTextBox,
    handleGoodnotesFileChange,
    handleImageFileChange,
    handleInsertFromShapeLibrary,
    handleInsertPowerCaretInText,
    handleInsertSubscriptInText,
    handleOpenAiAnimateForSelection,
    handlePdfOrDocFileChange,
    importFilesAsDocument,
    isMathGraphAnimating,
    mathGraphAnimCanvasRef,
    setWaveDiagramPrompt,
    waveDiagramPrompt,
  };
}
