import React, { useCallback, useEffect, useState } from "react";
import { ACIDS_NOTEBOOK_ID, BASES_NOTEBOOK_ID, CELL_BIOLOGY_NOTEBOOK_ID, CONDUCTORS_CURRENT_NOTEBOOK_ID, DAVINCI_NOTEBOOK_ID, EINSTEIN_NOTEBOOK_ID, ELECTRICAL_RESISTANCE_NOTEBOOK_ID, ELECTRIC_CIRCUIT_NOTEBOOK_ID, PHOTOSYNTHESIS_NOTEBOOK_ID, VOLCANO_NOTEBOOK_ID, WATER_CHEMISTRY_NOTEBOOK_ID, WATER_PHASES_NOTEBOOK_ID, WATER_PHASE_CHANGES_NOTEBOOK_ID, WEIGHT_NOTEBOOK_ID } from "../../../data/seedIds";
import { ArrowUpDown, Check, ChevronDown, ChevronRight, Copy, Download, Eye, FileText, Folder, FolderInput, FolderPlus, Globe, Home, LayoutGrid, Link2, List, PanelLeft, PanelLeftClose, Pen, Play, Plus, RefreshCw, RotateCcw, Search, Settings, Share2, Sparkles, Star, Tag, Trash2, Upload, X } from "lucide-react";
import { buildShowcaseShareUrl, copyShareUrlToClipboard } from "../../share/deepLinkSharing";
import {
  LIVE_PDF_LIBRARY_FOLDER_KEY,
  isNotebookPublishedAsLivePdf,
} from "../../livePdf/livePdfCloudService";
import { resolveNotebookTutorialVideo } from "../../tutorials/tutorialVideosCatalog";
import { CustomFolderMeta, Notebook, getEffectivePaperColor, getPageLogicalHeight, getPageLogicalWidth, getPaperRuleColors } from "../../../types/note";
import { DEFAULT_SHOWCASE_FOLDER_COLOR, DEFAULT_SHOWCASE_FOLDER_ICON, DEFAULT_SHOWCASE_FOLDER_NAME, FIRESTORE_SINGLE_DOC_LIMIT, SHOWCASE_ID_PREFIX, buildPersonalCopyFromShowcase, buildShowcaseCloneFromNotebook, clearNotebookWrittenChunksCache, getMonotonicIsoTimestamp, getNotebookContentScore, isExactShowcaseRootFolder, isShowcaseFolderPath, isShowcaseNotebook, saveCachedPublicShowcaseMeta, saveNotebooksToIndexedDB, saveNotebooksToLocalAndIdb, saveShowcaseMetaToFirestore, saveUserEditedSessionIds, serializeNotebookForFirestore, sessionDeletedNotebookIds, sessionRestoredNotebookIds, softDeleteShowcaseNotebookInFirestore } from "../../../services/storage";
import type { PublicShowcaseMeta } from "../../../services/storage";
import { FolderEditModal, LibraryDeleteModal, RecentlyOpenedStrip } from "../";
import { LibraryAmbientArcDial } from "../../../components/LibraryAmbientArcDial";
import { LibraryFolderTreeSidebar } from "./LibraryFolderTreeSidebar";
import { TutorialVideosStrip } from "./TutorialVideosStrip";
import { VideoBookmarkBadge } from "./VideoBookmarkBadge";
import { LivePdfBookmarkBadge } from "./LivePdfBookmarkBadge";
import { LibraryNoteMiniThumb } from "../../../components/LibraryNoteMiniThumb";
import { PageHeatSimsThumbCanvas } from "../../../components/PageHeatSimsThumbCanvas";
import { buildLibraryFilterChips, formatRecentRelativeLabel } from "../../../utils/libraryUiHelpers";
import { computeNotebookSizeBytes } from "../../../utils/notebookStorageSize";
import { computeResistorOrSpringPoints } from "../../../utils/geometry/resistorAndSpringThumbPoints";
import { matchesGreekSmartQuery, matchesNotebookSmartSearch } from "../../../utils/search/greekSmartNotebookSearch";
import { loadFirebase } from "../../../services/firebaseLazy";
import { loadRawPdfFromIndexedDB, saveRawPdfToIndexedDB } from "../../../utils/lazyPdfAndDrive";
import { trackFileCreation } from "../../admin";


import type { LibraryWorkspaceViewCtx } from "../LibraryWorkspaceView";

export const LibraryFileGearDropdown: React.FC<{ ctx: LibraryWorkspaceViewCtx; viewCtx: any }> = ({ ctx, viewCtx }) => {
  const {
    activeDrawingPageIndexRef,
    activeDriveUploadingNbId,
    activeLibraryFolder,
    activeNotebookId,
    activePlan,
    addTagsToNotebook,
    canUseAutoTags,
    changeNotebookFolder,
    checkFileAndStorageOrOpenModal,
    commitRenamingNotebook,
    commitUserFoldersChange,
    confirmDeleteNotebookInLibraryRef,
    currentUser,
    customFolders,
    deletedCloudNotebooks,
    deviceIdRef,
    dragOverFolderName,
    dragOverFolderNameRef,
    draggingLibraryNbId,
    draggingLibraryNbIdRef,
    driveAccessToken,
    driveBasePath,
    driveEmail,
    driveSyncedFolders,
    driveSyncedRecords,
    driveSyncingAll,
    duplicateNotebookInLibraryRef,
    enterStudentLivePdfView,
    fileInputPdfOrDocRef,
    folderPickerNbId,
    formatNotebookSizeLabel,
    getNextAvailableNoteTitle,
    getNotebookSizeBytes,
    handleDownloadActiveNotebookPdf,
    handlePublishAndCopyLivePdfLink,
    handleSelectLibrarySort,
    handleShareNotebookPdf,
    handleSyncFolderTreeToGoogleDrive,
    handleUnpublishLivePdfLink,
    importFilesAsDocument,
    initialAuthUid,
    isAdminUser,
    isAuthResolved,
    isAutoTaggingNbId,
    isIndexedDbLoaded,
    isNotebookDriveSynced,
    lastLibraryDragEndAtRef,
    lastSyncedJsonMapRef,
    libraryBgEffect,
    libraryLayoutMode,
    libraryRightPaneRef,
    librarySortAsc,
    librarySortBy,
    libraryTagEditorNbId,
    libraryTouchDrag,
    libraryTreeAsideRef,
    localDeletedNotebooksRef,
    navigateToLibraryFolder,
    notebooks,
    notebooksRef,
    openNotebookIds,
    openTutorialModal,
    panRef,
    pauseAndReleaseSimulations,
    pdfImportModeRef,
    performDrivePdfSync,
    publicShowcaseMeta,
    publicShowcaseMetaRef,
    pushNotebookToCloudTracked,
    recentOpenedAtMap,
    recordNotebookOpened,
    remoteDeletedIdsRef,
    remoteUpdatedAtMapRef,
    removeTagFromNotebook,
    renamingNotebookContext,
    renamingNotebookId,
    renamingTitleDraft,
    renderSvgPageTextsPreview,
    resolvePageBackgroundUrl,
    restoreShowcaseNotebookToMaster,
    setActiveLibraryFolder,
    setActiveNotebookId,
    setActivePageIndex,
    setDeletedCloudNotebooks,
    setDragOverFolderName,
    setDraggingLibraryNbId,
    setFolderPickerNbId,
    setIsDirty,
    setLibraryLayoutMode,
    setLibraryTagEditorNbId,
    setLibraryTouchDrag,
    setNotebooks,
    setOpenNotebookIds,
    setPan,
    setPublicShowcaseMeta,
    setRenamingNotebookContext,
    setRenamingNotebookId,
    setRenamingTitleDraft,
    setShareMenuTarget,
    setShowLibraryFavoritesOnly,
    setShowLibraryTreeSidebar,
    setSyncStatus,
    setUpgradeModalContext,
    setViewMode,
    shareMenuTarget,
    showLibraryFavoritesOnly,
    showLibraryTreeSidebar,
    showToast,
    showcaseFolderName,
    showcaseFolderNameRef,
    showcaseMasterNotebooksRef,
    startLibraryNotebookPointerDrag,
    startRenamingNotebook,
    syncingDriveFolderPath,
    toggleLibraryGearMenuForButton,
    triggerSmartAutoTagsForNotebook,
    userEditedInSessionRef,
    mergeSingleFolderEntry,
    renderFolderCustomIcon
  } = ctx;

  const {
    handleLibraryThumbPointerEnter,
    clearLibraryThumbHoverPreview,
    normalizeFolderPath,
    currentFolderPath,
    folderMap,
    query,
    effSubjectFilter,
    visibleFolders,
    searchMatchMap,
    visibleNotebooks,
    isEffectiveSignedIn,
    isLibraryDataLoading,
    totalVisibleBytes,
    formatLibraryTimestamp,
    formatLibraryTimestampParts,
    openNotebookDirectly,
    toggleFolderFavorite,
    toggleNotebookFavorite,
    duplicateNotebookInLibrary,
    openFolderEditorModal,
    handleFolderDragOver,
    handleFolderDragLeave,
    handleFolderDrop,
    deleteNotebookById,
    deleteFolderByName,
    resolveNotebookSpineColor,
    isLibraryDropZoneActive,
    setIsLibraryDropZoneActive,
    setLibrarySearchQuery,
    libraryTagInputDraft,
    setLibraryTagInputDraft,
  } = viewCtx;

  return (
    <>
                  {/* Library File Gear Liquid Glass Dropdown (Διαμοιρασμός, Λήψη PDF, Αγαπημένο, Αντίγραφο, Μετακίνηση με Δέντρο Φακέλων) */}
                  {shareMenuTarget &&
                    shareMenuTarget.mode === 'library-gear' &&
                    (() => {
                      const targetNb = notebooks.find((n) => n.id === shareMenuTarget.notebookId);
                      if (!targetNb) return null;
                      const targetIsLockedShowcase = isShowcaseNotebook(targetNb) && !isAdminUser;

                      type MoveTreeItem = {
                        path: string;
                        name: string;
                        parentPath: string;
                        depth: number;
                        isLastSibling: boolean;
                      };
                      const allFolders = (Array.from(folderMap.values()) as any[]).filter(
                        (f: any) => isAdminUser || !isShowcaseFolderPath(f.path, showcaseFolderName)
                      );
                      const childrenByParent = new Map<string, typeof allFolders>();
                      for (const f of allFolders) {
                        const pKey = f.parentPath || '';
                        const arr = childrenByParent.get(pKey) || [];
                        arr.push(f);
                        childrenByParent.set(pKey, arr);
                      }
                      for (const arr of childrenByParent.values()) {
                        arr.sort((a: any, b: any) => a.name.localeCompare(b.name, 'el'));
                      }
                      const moveTreeRows: MoveTreeItem[] = [];
                      const buildMoveTreeDfs = (parentKey: string, depth: number) => {
                        const kids = childrenByParent.get(parentKey) || [];
                        kids.forEach((kid, idx) => {
                          moveTreeRows.push({
                            path: kid.path,
                            name: kid.name,
                            parentPath: kid.parentPath,
                            depth,
                            isLastSibling: idx === kids.length - 1,
                          });
                          buildMoveTreeDfs(kid.path, depth + 1);
                        });
                      };
                      buildMoveTreeDfs('', 0);
                      const curNbFolder = normalizeFolderPath(targetNb.folder || '');

                      return (
                        <div
                          data-popover-panel="share-menu"
                          onClick={(e) => e.stopPropagation()}
                          style={{
                            position: 'fixed',
                            left: shareMenuTarget.x,
                            top: shareMenuTarget.openUpward ? undefined : shareMenuTarget.y,
                            bottom: shareMenuTarget.openUpward
                              ? window.innerHeight - shareMenuTarget.y
                              : undefined,
                            width: 248,
                          }}
                          className="ipados-liquid-glass bg-[#fdfbf7]/38 backdrop-blur-2xl backdrop-saturate-200 border border-white/85 rounded-2xl shadow-[0_16px_40px_-8px_rgba(0,0,0,0.14),0_4px_16px_-2px_rgba(0,0,0,0.05),inset_0_1px_1px_rgba(255,255,255,0.95)] ring-1 ring-black/5 p-2 z-[9999] space-y-0.5 text-left"
                        >
                          <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#64748b] truncate">
                            {targetNb.title}
                          </div>

                          {/* 0A. Live PDF Μαθητή: Προβολή Μαθητή (Student View) & Link Διαμοιρασμού (?live=...) */}
                          <button
                            type="button"
                            onClick={() => {
                              setShareMenuTarget(null);
                              enterStudentLivePdfView?.(targetNb);
                            }}
                            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-emerald-50 text-[#1b2a4a] hover:text-emerald-800 text-xs font-semibold transition cursor-pointer text-left"
                          >
                            <Eye className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span>Προβολή Μαθητή (Live PDF)</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setShareMenuTarget(null);
                              void handlePublishAndCopyLivePdfLink?.(targetNb);
                            }}
                            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-emerald-50 text-emerald-800 text-xs font-semibold transition cursor-pointer text-left"
                          >
                            <Link2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span>
                              {isNotebookPublishedAsLivePdf(targetNb)
                                ? 'Αντιγραφή Link Live PDF'
                                : 'Δημοσίευση & Link Live PDF'}
                            </span>
                          </button>

                          {viewCtx?.openCommunityPublishForNotebook && (
                            <button
                              type="button"
                              onClick={() => {
                                setShareMenuTarget(null);
                                viewCtx.openCommunityPublishForNotebook(targetNb.id);
                              }}
                              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-[#dfe7ef]/70 text-[#1b2a4a] text-xs font-semibold transition cursor-pointer text-left"
                            >
                              <Globe className="w-4 h-4 text-[#234978] shrink-0" />
                              <span>Κοινοποίηση στην Κοινότητα</span>
                            </button>
                          )}

                          {isNotebookPublishedAsLivePdf(targetNb) && !isShowcaseNotebook(targetNb) && (
                            <button
                              type="button"
                              onClick={() => {
                                setShareMenuTarget(null);
                                void handleUnpublishLivePdfLink?.(targetNb);
                              }}
                              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-rose-50 text-rose-700 text-xs font-semibold transition cursor-pointer text-left"
                            >
                              <X className="w-4 h-4 text-rose-600 shrink-0" />
                              <span>Διακοπή Link Live PDF</span>
                            </button>
                          )}

                          {/* 0B. Αντιγραφή Συνδέσμου (για όλες τις Δημόσιες Σημειώσεις) */}
                          {isShowcaseNotebook(targetNb) && (
                            <button
                              type="button"
                              onClick={async () => {
                                setShareMenuTarget(null);
                                const url = buildShowcaseShareUrl(targetNb);
                                const ok = await copyShareUrlToClipboard(url);
                                if (ok) {
                                  showToast(
                                    `🔗 Αντιγράφηκε ο σύνδεσμος της σημείωσης «${targetNb.title}» για αποστολή σε μαθητές!`
                                  );
                                }
                              }}
                              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-[#efebe3] text-[#234978] text-xs font-semibold transition cursor-pointer text-left"
                            >
                              <Link2 className="w-4 h-4 text-[#234978] shrink-0" />
                              <span>Αντιγραφή Συνδέσμου</span>
                            </button>
                          )}

                          {/* 1. Διαμοιρασμός */}
                          <button
                            type="button"
                            onClick={() => {
                              setShareMenuTarget(null);
                              void handleShareNotebookPdf(targetNb);
                            }}
                            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-[#efebe3] text-[#2c3e50] hover:text-[#234978] text-xs font-semibold transition cursor-pointer text-left"
                          >
                            <Share2 className="w-4 h-4 text-[#2c3e50] shrink-0" />
                            <span>Διαμοιρασμός</span>
                          </button>

                          {/* 2. Λήψη PDF */}
                          <button
                            type="button"
                            onClick={() => {
                              setShareMenuTarget(null);
                              void handleDownloadActiveNotebookPdf(targetNb);
                            }}
                            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-[#efebe3] text-[#2c3e50] hover:text-[#234978] text-xs font-semibold transition cursor-pointer text-left"
                          >
                            <Download className="w-4 h-4 text-[#2c3e50] shrink-0" />
                            <span>Λήψη PDF</span>
                          </button>

                          {/* 3. Αγαπημένο */}
                          {!targetIsLockedShowcase && (
                            <button
                              type="button"
                              onClick={() => {
                                setShareMenuTarget(null);
                                toggleNotebookFavorite(targetNb);
                              }}
                              className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl hover:bg-[#efebe3] text-[#2c3e50] hover:text-[#234978] text-xs font-semibold transition cursor-pointer text-left"
                            >
                              <span className="flex items-center gap-2.5">
                                <Star
                                  className={`w-4 h-4 text-[#2c3e50] shrink-0 ${
                                    targetNb.favorite ? 'fill-[#2c3e50]' : ''
                                  }`}
                                />
                                <span>Αγαπημένο</span>
                              </span>
                              {targetNb.favorite && (
                                <Check className="w-3.5 h-3.5 text-[#234978] shrink-0" />
                              )}
                            </button>
                          )}

                          {/* 4. Αντίγραφο (opens Folder Tree to copy into same or any folder) */}
                          <button
                            type="button"
                            onClick={() =>
                              setShareMenuTarget((prev: any) =>
                                prev
                                  ? {
                                      ...prev,
                                      showCopyTree: !prev.showCopyTree,
                                      showMoveTree: false,
                                    }
                                  : null
                              )
                            }
                            className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer text-left ${
                              shareMenuTarget.showCopyTree
                                ? 'bg-[#efebe3] text-[#234978]'
                                : 'hover:bg-[#efebe3] text-[#2c3e50] hover:text-[#234978]'
                            }`}
                          >
                            <span className="flex items-center gap-2.5">
                              <Copy className="w-4 h-4 text-[#2c3e50] shrink-0" />
                              <span>
                                {targetIsLockedShowcase ? 'Αντίγραφο (Δικό μου)' : 'Αντίγραφο'}
                              </span>
                            </span>
                            <ChevronDown
                              className={`w-3.5 h-3.5 text-[#64748b] transition-transform ${
                                shareMenuTarget.showCopyTree ? 'rotate-180' : ''
                              }`}
                            />
                          </button>

                          {shareMenuTarget.showCopyTree && (
                            <div className="mt-1 max-h-48 overflow-y-auto p-1.5 bg-[#efebe3]/45 rounded-xl border border-[#dfd8cb] space-y-1">
                              {!targetIsLockedShowcase && curNbFolder !== '' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    duplicateNotebookInLibrary(targetNb, curNbFolder);
                                    setShareMenuTarget(null);
                                  }}
                                  className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-[11px] font-semibold transition cursor-pointer text-left bg-[#234978]/10 hover:bg-[#234978]/20 text-[#234978] border border-[#234978]/25"
                                >
                                  <span className="flex items-center gap-1.5 truncate">
                                    <Copy className="w-3.5 h-3.5 shrink-0 text-[#234978]" />
                                    <span className="truncate">Ίδιος φάκελος (-Copy)</span>
                                  </span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  duplicateNotebookInLibrary(targetNb, '');
                                  setShareMenuTarget(null);
                                }}
                                className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-[11px] font-semibold transition cursor-pointer text-left ${
                                  !targetIsLockedShowcase && curNbFolder === ''
                                    ? 'bg-[#234978]/10 hover:bg-[#234978]/20 text-[#234978] border border-[#234978]/25'
                                    : 'bg-[#fdfbf7] hover:bg-[#efebe3] text-[#2c3e50] border border-[#dfd8cb]/70'
                                }`}
                              >
                                <span className="flex items-center gap-1.5 truncate">
                                  <Home className="w-3.5 h-3.5 shrink-0 text-[#2c3e50]" />
                                  <span className="truncate">
                                    {!targetIsLockedShowcase && curNbFolder === ''
                                      ? 'Βιβλιοθήκη (-Copy)'
                                      : 'Βιβλιοθήκη (Αρχικός)'}
                                  </span>
                                </span>
                              </button>

                              {moveTreeRows.map((node) => {
                                const isCurrentFolder = curNbFolder === node.path;
                                return (
                                  <button
                                    key={`copy-${node.path}`}
                                    type="button"
                                    onClick={() => {
                                      duplicateNotebookInLibrary(targetNb, node.path);
                                      setShareMenuTarget(null);
                                    }}
                                    style={{ paddingLeft: `${(node.depth + 1) * 14 + 6}px` }}
                                    className="w-full flex items-center justify-between pr-2 py-1.5 rounded-lg text-[11px] font-semibold transition cursor-pointer text-left bg-[#fdfbf7] hover:bg-[#efebe3] text-[#2c3e50] border border-[#dfd8cb]/70"
                                  >
                                    <span className="flex items-center gap-1.5 min-w-0 truncate">
                                      <span className="font-mono text-[10px] select-none text-[#a8a29e]">
                                        {node.isLastSibling ? '└─' : '├─'}
                                      </span>
                                      <Folder className="w-3.5 h-3.5 shrink-0 text-[#2c3e50]" />
                                      <span className="truncate">
                                        {node.name}
                                        {isCurrentFolder ? ' (-Copy)' : ''}
                                      </span>
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {!targetIsLockedShowcase && (
                            <>
                              <div className="my-1 border-t border-[#dfd8cb]/80" />

                              {/* 5. Μετακίνηση (opens Folder Tree) */}
                              <button
                                type="button"
                                onClick={() =>
                                  setShareMenuTarget((prev: any) =>
                                    prev
                                      ? {
                                          ...prev,
                                          showMoveTree: !prev.showMoveTree,
                                          showCopyTree: false,
                                        }
                                      : null
                                  )
                                }
                                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer text-left ${
                                  shareMenuTarget.showMoveTree
                                    ? 'bg-[#efebe3] text-[#234978]'
                                    : 'hover:bg-[#efebe3] text-[#2c3e50] hover:text-[#234978]'
                                }`}
                              >
                                <span className="flex items-center gap-2.5">
                                  <FolderInput className="w-4 h-4 text-[#2c3e50] shrink-0" />
                                  <span>Μετακίνηση</span>
                                </span>
                                <ChevronDown
                                  className={`w-3.5 h-3.5 text-[#64748b] transition-transform ${
                                    shareMenuTarget.showMoveTree ? 'rotate-180' : ''
                                  }`}
                                />
                              </button>

                              {shareMenuTarget.showMoveTree && (
                            <div className="mt-1 max-h-48 overflow-y-auto p-1.5 bg-[#efebe3]/45 rounded-xl border border-[#dfd8cb] space-y-1">
                              <button
                                type="button"
                                onClick={() => {
                                  changeNotebookFolder(targetNb.id, '');
                                  setShareMenuTarget(null);
                                }}
                                className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-[11px] font-semibold transition cursor-pointer text-left ${
                                  curNbFolder === ''
                                    ? 'bg-[#234978] text-white shadow-2xs'
                                    : 'bg-[#fdfbf7] hover:bg-[#efebe3] text-[#2c3e50] border border-[#dfd8cb]/70'
                                }`}
                              >
                                <span className="flex items-center gap-1.5 truncate">
                                  <Home
                                    className={`w-3.5 h-3.5 shrink-0 ${
                                      curNbFolder === '' ? 'text-white' : 'text-[#2c3e50]'
                                    }`}
                                  />
                                  <span className="truncate">Βιβλιοθήκη (Αρχικός)</span>
                                </span>
                                {curNbFolder === '' && (
                                  <Check className="w-3 h-3 text-white shrink-0 ml-1" />
                                )}
                              </button>

                              {moveTreeRows.map((node) => {
                                const isCurrentFolder = curNbFolder === node.path;
                                return (
                                  <button
                                    key={node.path}
                                    type="button"
                                    onClick={() => {
                                      changeNotebookFolder(targetNb.id, node.path);
                                      setShareMenuTarget(null);
                                    }}
                                    style={{ paddingLeft: `${(node.depth + 1) * 14 + 6}px` }}
                                    className={`w-full flex items-center justify-between pr-2 py-1.5 rounded-lg text-[11px] font-semibold transition cursor-pointer text-left ${
                                      isCurrentFolder
                                        ? 'bg-[#234978] text-white shadow-2xs'
                                        : 'bg-[#fdfbf7] hover:bg-[#efebe3] text-[#2c3e50] border border-[#dfd8cb]/70'
                                    }`}
                                  >
                                    <span className="flex items-center gap-1.5 min-w-0 truncate">
                                      <span
                                        className={`font-mono text-[10px] select-none ${
                                          isCurrentFolder ? 'text-white/70' : 'text-[#a8a29e]'
                                        }`}
                                      >
                                        {node.isLastSibling ? '└─' : '├─'}
                                      </span>
                                      <Folder
                                        className={`w-3.5 h-3.5 shrink-0 ${
                                          isCurrentFolder ? 'text-white' : 'text-[#2c3e50]'
                                        }`}
                                      />
                                      <span className="truncate">{node.name}</span>
                                    </span>
                                    {isCurrentFolder && (
                                      <Check className="w-3 h-3 text-white shrink-0 ml-1" />
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                            </>
                          )}
                        </div>
                      );
                    })()}

    </>
  );
};
