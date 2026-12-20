import type React from "react";
import { GUEST_LIMITS, checkStorageAllowed } from "../../features/plans";
import { NotePage, Notebook, getPageLogicalHeight } from "../../types/note";
import { SHOWCASE_ID_PREFIX, buildShowcaseCloneFromNotebook, isShowcaseFolderPath, isShowcaseNotebook } from "../storage";
import { computeTotalNotebooksSizeBytes } from "../../utils/notebookStorageSize";
import { importGoodnotesFile, renderImageFileToPage, renderPdfFileToPages } from "../../utils/lazyPdfAndDrive";
import { ADMIN_EMAIL, trackFileCreation } from "../../features/admin";

export interface createImportFilesAsDocumentCtx {
  activeNotebook: Notebook;
  activePage: NotePage;
  notebooks: Notebook[];
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
  setOpenNotebookIds: React.Dispatch<React.SetStateAction<string[]>>;
  [key: string]: any;
}

export function createImportFilesAsDocument(ctx: createImportFilesAsDocumentCtx) {
  const {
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
    PAGE_GAP
  } = ctx;

  const importFilesAsDocument = async (
    files: File[],
    forceNewNotebook = false,
    targetFolderOverride?: string
  ): Promise<void> => {
    if (files.length === 0) return;

    // Check if any selected/dropped files are .bestnotes / .goodnotes / .zip archives
    const archiveFiles = files.filter((f) => {
      const low = f.name.toLowerCase();
      return low.endsWith('.bestnotes') || low.endsWith('.goodnotes') || low.endsWith('.zip');
    });
    if (archiveFiles.length > 0) {
      let lastImported: Notebook | null = null;
      let importedArchiveCount = 0;
      let importedArchiveBytes = 0;
      for (const archFile of archiveFiles) {
        const nextBytes = importedArchiveBytes + (archFile.size || 0);
        if (!checkFileAndStorageOrOpenModal(importedArchiveCount + 1, nextBytes)) {
          break;
        }
        try {
          const importedNb = await importGoodnotesFile(archFile);
          importedArchiveCount += 1;
          importedArchiveBytes = nextBytes;
          const rawFinalFolder =
            targetFolderOverride !== undefined
              ? targetFolderOverride
              : viewMode === 'library' && activeLibraryFolder
              ? activeLibraryFolder
              : importedNb.folder || '';
          const isFinalShowcase = isShowcaseFolderPath(
            rawFinalFolder,
            showcaseFolderNameRef.current
          );
          const finalFolder = !isAdminUserRef.current && isFinalShowcase ? '' : rawFinalFolder;
          const importingAsShowcase = isAdminUserRef.current && isFinalShowcase;
          const nowIso = new Date().toISOString();
          const nbWithFolder: Notebook = importingAsShowcase
            ? buildShowcaseCloneFromNotebook(
                importedNb,
                `${SHOWCASE_ID_PREFIX}${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                finalFolder,
                nowIso
              )
            : { ...importedNb, folder: finalFolder };
          if (importingAsShowcase) {
            showcaseMasterNotebooksRef.current.set(
              nbWithFolder.id,
              structuredClone(nbWithFolder)
            );
          }
          userEditedInSessionRef.current.add(nbWithFolder.id);
          setNotebooks((prev) => [nbWithFolder, ...prev]);
          setOpenNotebookIds((prev) =>
            prev.includes(nbWithFolder.id) ? prev : [...prev, nbWithFolder.id]
          );
          if (currentUser) {
            pushNotebookToCloudTracked(currentUser.uid, nbWithFolder);
          }
          trackFileCreation(currentUser);
          lastImported = nbWithFolder;
        } catch {
          showToast(`⚠️ Σφάλμα ανάγνωσης αρχείου "${archFile.name}"`);
        }
      }
      if (lastImported) {
        if (targetFolderOverride !== undefined && viewMode === 'library') {
          showToast(
            `📁 Το "${archiveFiles[0].name}" προστέθηκε στον φάκελο «${targetFolderOverride || 'Βιβλιοθήκη'}»!`
          );
        } else {
          setActiveNotebookId(lastImported.id);
          setActivePageIndex(0);
          setViewMode('editor');
          showToast(
            `📂 Φορτώθηκε το "${lastImported.title}" (${lastImported.pages.length} σελ.)!`
          );
        }
      }
      const remainingFiles = files.filter((f) => !archiveFiles.includes(f));
      if (remainingFiles.length === 0) return;
      files = remainingFiles;
    }

    try {
      const isNewDocMode =
        forceNewNotebook ||
        pdfImportModeRef.current === 'new-notebook' ||
        viewMode === 'library';
      const incomingRawBytes = files.reduce((acc, f) => acc + (f.size || 0), 0);
      if (isNewDocMode) {
        if (!checkFileAndStorageOrOpenModal(1, incomingRawBytes)) {
          return;
        }
      } else if (
        !isAdminUserRef?.current &&
        (currentUser?.email || '').trim().toLowerCase() !== ADMIN_EMAIL.toLowerCase()
      ) {
        const storageOk = checkStorageAllowed({
          isAuthenticated: Boolean(currentUser),
          plan: activePlan,
          currentTotalBytes: computeTotalNotebooksSizeBytes(
            notebooks.filter((n) => !isShowcaseNotebook(n))
          ),
          additionalBytes: incomingRawBytes,
        });
        if (!storageOk.allowed) {
          setUpgradeModalContext({
            reason: storageOk.reason || 'storage',
            currentValue: storageOk.currentValue,
            limitValue: storageOk.limitValue,
          });
          return;
        }
      }
      const targetNbId = isNewDocMode ? `nb-doc-${Date.now()}` : activeNotebook.id;
      let hasPdf = false;
      let hasPptx = false;
      let hasDocx = false;
      let hadLegacyPpt = false;
      let hadLegacyDoc = false;
      let totalNativeBytes = 0;
      const importedPages: NotePage[] = [];
      for (const file of files) {
        const lower = file.name.toLowerCase();
        if (lower.endsWith('.ppt') && !lower.endsWith('.pptx')) {
          hadLegacyPpt = true;
          continue;
        }
        if (lower.endsWith('.doc') && !lower.endsWith('.docx')) {
          hadLegacyDoc = true;
          continue;
        }
        const isDocx =
          lower.endsWith('.docx') ||
          file.type ===
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
        const isPptx =
          lower.endsWith('.pptx') ||
          file.type ===
            'application/vnd.openxmlformats-officedocument.presentationml.presentation';
        const isPdf = lower.endsWith('.pdf') || file.type === 'application/pdf';
        const isImg =
          file.type.startsWith('image/') ||
          lower.endsWith('.jpg') ||
          lower.endsWith('.jpeg') ||
          lower.endsWith('.png') ||
          lower.endsWith('.gif') ||
          lower.endsWith('.webp') ||
          lower.endsWith('.bmp') ||
          lower.endsWith('.svg');
        if (!isPdf && !isImg && !isPptx && !isDocx) continue;
        totalNativeBytes += file.size || 0;

        if (isDocx) {
          hasDocx = true;
          setStatusBanner(`⏳ Φόρτωση Word "${file.name}"...`);
          const { importDocxFileToPages } = await import('../../utils/docx/docxCanvasImporter');
          const docxPages = await importDocxFileToPages(file, (curr, total) => {
            setStatusBanner(
              `⏳ Φόρτωση Word "${file.name}": Σελίδα ${curr} από ${total}...`
            );
          });
          importedPages.push(...docxPages);
        } else if (isPptx) {
          hasPptx = true;
          setStatusBanner(`⏳ Φόρτωση PowerPoint "${file.name}"...`);
          const { importPptxFileToPages } = await import('../../utils/pptx/pptxImporter');
          const pptxPages = await importPptxFileToPages(file, (curr, total) => {
            setStatusBanner(
              `⏳ Φόρτωση PowerPoint "${file.name}": Διαφάνεια ${curr} από ${total}...`
            );
          });
          importedPages.push(...pptxPages);
        } else if (isPdf) {
          hasPdf = true;
          setStatusBanner(`⏳ Φόρτωση PDF "${file.name}"...`);
          const pdfPages = await renderPdfFileToPages(
            file,
            'blank',
            (curr, total) => {
              setStatusBanner(`⏳ Φόρτωση PDF "${file.name}": Σελίδα ${curr} από ${total}...`);
            },
            targetNbId,
            Boolean(currentUser)
          );
          importedPages.push(...pdfPages);
        } else {
          setStatusBanner(`⏳ Φόρτωση εικόνας "${file.name}" ως σελίδα εγγράφου...`);
          const imgPage = await renderImageFileToPage(file, 'blank');
          importedPages.push(imgPage);
        }
      }

      if (importedPages.length === 0) {
        setStatusBanner(null);
        if (hadLegacyDoc) {
          showToast(
            'ℹ️ Τα παλιά αρχεία .doc (1997–2003) δεν διαβάζονται απευθείας — αποθήκευσέ το ως .docx ή .pdf και εισήγαγέ το!'
          );
        } else if (hadLegacyPpt) {
          showToast(
            'ℹ️ Τα παλιά αρχεία .ppt (1997–2003) δεν διαβάζονται απευθείας — αποθήκευσέ το ως .pptx ή .pdf και εισήγαγέ το!'
          );
        } else {
          showToast('⚠️ Επίλεξε αρχείο .bestNotes, .pdf, .docx, .pptx, .png, .jpg ή .gif!');
        }
        return;
      }

      if (isNewDocMode) {
        // Guests are capped at GUEST_LIMITS.maxPagesPerNativeFile (3 pages) even on imported PDFs
        if (!currentUser && importedPages.length > GUEST_LIMITS.maxPagesPerNativeFile) {
          setStatusBanner(null);
          setUpgradeModalContext({
            reason: 'pages',
            currentValue: `${importedPages.length} / ${GUEST_LIMITS.maxPagesPerNativeFile} σελίδες (Επισκέπτης)`,
            limitValue: `${GUEST_LIMITS.maxPagesPerNativeFile} σελίδες`,
          });
          return;
        }
        const baseTitle = files[0].name.replace(/\.(pdf|docx|pptx|jpe?g|png|gif|webp|bmp|svg)$/i, '');
        const rawAssignedFolder =
          targetFolderOverride !== undefined ? targetFolderOverride : activeLibraryFolder || '';
        const isAssignedShowcase = isShowcaseFolderPath(
          rawAssignedFolder,
          showcaseFolderNameRef.current
        );
        const assignedFolder =
          !isAdminUserRef.current && isAssignedShowcase ? '' : rawAssignedFolder;
        const creatingShowcaseDoc = isAdminUserRef.current && isAssignedShowcase;
        const effectiveNewNbId = creatingShowcaseDoc
          ? `${SHOWCASE_ID_PREFIX}${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
          : targetNbId;
        const newNb: Notebook = {
          id: effectiveNewNbId,
          title: baseTitle,
          folder: assignedFolder,
          coverColor: hasDocx ? '#2563eb' : hasPptx ? '#d97706' : hasPdf ? '#dc2626' : '#0284c7',
          updatedAt: new Date().toISOString(),
          sourceFormat: hasDocx ? '.docx' : hasPptx ? '.pptx' : hasPdf ? '.pdf' : '.image',
          nativeFileSizeBytes: totalNativeBytes > 0 ? totalNativeBytes : undefined,
          ...(creatingShowcaseDoc ? { isShowcase: true } : {}),
          pages: importedPages,
        };
        if (creatingShowcaseDoc) {
          showcaseMasterNotebooksRef.current.set(newNb.id, structuredClone(newNb));
        }
        userEditedInSessionRef.current.add(newNb.id);
        trackFileCreation(currentUser);
        setNotebooks((prev) => [newNb, ...prev]);
        setOpenNotebookIds((prev) => (prev.includes(newNb.id) ? prev : [...prev, newNb.id]));
        if (targetFolderOverride !== undefined && viewMode === 'library') {
          setStatusBanner(null);
          showToast(
            `📁 Το "${baseTitle}" (${importedPages.length} σελ.) προστέθηκε στον φάκελο «${
              targetFolderOverride || 'Βιβλιοθήκη'
            }»!`
          );
        } else {
          setActiveNotebookId(newNb.id);
          setActivePageIndex(0);
          activeDrawingPageIndexRef.current = 0;
          setViewMode('editor');
          applyPaperTransformDirect(zoomRef.current, 0, 0, true);
          showToast(
            hasPptx
              ? `📽️ Ανοίχτηκε η παρουσίαση "${baseTitle}" (${importedPages.length} διαφ.) — πάτα «Παρουσίαση» για πλήρη οθόνη!`
              : `📄 Ανοίχτηκε το "${baseTitle}" (${importedPages.length} σελίδες) — Λειτουργία Ανάγνωσης & Υπογράμμισης!`
          );
        }
      } else {
        // Insert into current notebook right after activePageIndex (or replace current page if completely blank)
        const isCurrentPageEmpty =
          activePage.strokes.length === 0 &&
          !activePage.backgroundDataUrl &&
          (activePage.images?.length || 0) === 0 &&
          (activePage.texts?.length || 0) === 0;

        const netAddedPages = Math.max(0, importedPages.length - (isCurrentPageEmpty ? 1 : 0));
        if (netAddedPages > 0 && !checkPageLimitOrOpenModal(activeNotebook, netAddedPages)) {
          setStatusBanner(null);
          return;
        }

        const targetInsertIdx = isCurrentPageEmpty ? activePageIndex : activePageIndex + 1;
        let newTopY = 0;
        for (let i = 0; i < targetInsertIdx && i < activeNotebook.pages.length; i++) {
          const p = activeNotebook.pages[i];
          newTopY += getPageLogicalHeight(p) + PAGE_GAP;
        }

        userEditedInSessionRef.current.add(activeNotebook.id);
        setNotebooks((prev) =>
          prev.map((nb) => {
            if (nb.id !== activeNotebook.id) return nb;
            const nextPages = [...nb.pages];
            if (isCurrentPageEmpty) {
              nextPages.splice(activePageIndex, 1, ...importedPages);
            } else {
              nextPages.splice(targetInsertIdx, 0, ...importedPages);
            }
            return { ...nb, updatedAt: new Date().toISOString(), pages: nextPages };
          })
        );
        setActivePageIndex(targetInsertIdx);
        activeDrawingPageIndexRef.current = targetInsertIdx;
        applyPaperTransformDirect(zoomRef.current, 0, -newTopY * zoomRef.current, true);
        setShowThumbnailsModal(false);
        showToast(
          `📄 Προστέθηκαν ${importedPages.length} σελίδες (PDF/Εικόνα) — γράψε απευθείας πάνω τους!`
        );
        const totalAfterInsert =
          activeNotebook.pages.length - (isCurrentPageEmpty ? 1 : 0) + importedPages.length;
        if (totalAfterInsert <= 3 && (activeNotebook.tags?.length || 0) < 4) {
          const bgUrls = importedPages
            .map((p) => p.backgroundDataUrl)
            .filter((u): u is string => Boolean(u && u.startsWith('data:image/')));
          if (bgUrls.length > 0) {
            void triggerSmartAutoTagsForNotebook(activeNotebook, bgUrls, true);
          }
        }
      }
    } catch {
      showToast('⚠️ Σφάλμα κατά το άνοιγμα του PDF / Εικόνας');
    }
  };

  return importFilesAsDocument;
}
