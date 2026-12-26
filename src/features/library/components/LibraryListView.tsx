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
import { useI18n } from "../../../i18n/I18nContext";


import type { LibraryWorkspaceViewCtx } from "../LibraryWorkspaceView";

export const LibraryListView: React.FC<{ ctx: LibraryWorkspaceViewCtx; viewCtx: any }> = ({ ctx, viewCtx }) => {
  const { locale } = useI18n();
  const isEn = locale !== 'el';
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
                    <div
                      key={`list-${activeLibraryFolder || 'root'}`}
                      className="space-y-3"
                    >
                      {/* Folders in List Mode — Adaptive 1-col / 2-col on wide screens */}
                      {visibleFolders.length > 0 && (
                        <div className="grid grid-cols-1 xl:grid-cols-2 gap-2.5 bn-library-cascade-4">
                          {visibleFolders.map((folder: any) => {
                        const isDropHover = dragOverFolderName === folder.path;
                        const folderColor = folder.color || '#f59e0b';
                        const isShowcaseFolder = isShowcaseFolderPath(
                          folder.path,
                          showcaseFolderName
                        );
                        const isShowcaseRoot = isExactShowcaseRootFolder(
                          folder.path,
                          showcaseFolderName
                        );
                        const isLockedShowcaseFolder = isShowcaseFolder && !isAdminUser;
                        return (
                          <div
                            key={`list-folder-${folder.path}`}
                            draggable={!isLockedShowcaseFolder && !isShowcaseRoot}
                            onDragStart={(e) => {
                              if (isLockedShowcaseFolder || isShowcaseRoot) {
                                e.preventDefault();
                                return;
                              }
                              e.dataTransfer.setData('text/bestnotes-folder-path', folder.path);
                              e.dataTransfer.effectAllowed = 'move';
                            }}
                            data-library-folder-drop={folder.path}
                            onDragEnter={(e) => handleFolderDragOver(e, folder.path)}
                            onDragOver={(e) => handleFolderDragOver(e, folder.path)}
                            onDragLeave={(e) => handleFolderDragLeave(e, folder.path)}
                            onDrop={(e) => handleFolderDrop(e, folder.path)}
                            onClick={() => navigateToLibraryFolder(folder.path)}
                            className={`flex items-center justify-between px-4 py-4 rounded-2xl border transition-all duration-200 cursor-pointer gap-3.5 shadow-2xs ${
                              isDropHover
                                ? 'bg-amber-100/90 border-[#234978] ring-2 ring-inset ring-[#234978]'
                                : draggingLibraryNbId
                                ? 'bg-amber-50/60 border-amber-200'
                                : 'bg-white/95 border-slate-200/90 hover:border-slate-300 hover:shadow-sm'
                            }`}
                          >
                            <div className="flex items-center gap-4 min-w-0 flex-1">
                              {/* Mini Two-Tone Classic Folder Silhouette with Custom Icon */}
                              <div
                                className={`relative w-14 h-11 flex items-center justify-center shrink-0 transition duration-200 ${
                                  isDropHover ? 'scale-110' : ''
                                }`}
                              >
                                <svg
                                  viewBox="0 0 240 160"
                                  preserveAspectRatio="none"
                                  className="absolute inset-0 w-full h-full pointer-events-none"
                                >
                                  <path
                                    d="M 0,44 L 0,14 Q 0,0 14,0 L 72,0 C 90,0 94,22 112,22 L 226,22 Q 240,22 240,36 L 240,146 Q 240,160 226,160 L 14,160 Q 0,160 0,146 Z"
                                    fill="#ffffff"
                                  />
                                  <path
                                    d="M 0,44 L 0,14 Q 0,0 14,0 L 72,0 C 90,0 94,22 112,22 L 226,22 Q 240,22 240,36 L 240,146 Q 240,160 226,160 L 14,160 Q 0,160 0,146 Z"
                                    fill={folderColor}
                                    fillOpacity="0.58"
                                  />
                                  <rect
                                    x="0"
                                    y="32"
                                    width="240"
                                    height="128"
                                    rx="14"
                                    ry="14"
                                    fill="#ffffff"
                                  />
                                  <rect
                                    x="0"
                                    y="32"
                                    width="240"
                                    height="128"
                                    rx="14"
                                    ry="14"
                                    fill={folderColor}
                                    fillOpacity="0.28"
                                    stroke={isDropHover ? '#234978' : folderColor}
                                    strokeOpacity={isDropHover ? '0.95' : '0.48'}
                                    strokeWidth={isDropHover ? '6' : '3'}
                                  />
                                </svg>
                                <div className="relative z-10 mt-1 flex items-center justify-center">
                                  {renderFolderCustomIcon(folder.icon, folderColor, 'w-4.5 h-4.5')}
                                </div>
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 min-w-0">
                                  <p className="text-sm font-bold text-[#1b2a4a] truncate">
                                    {isShowcaseRoot && isEn ? 'Ideas' : folder.name}
                                  </p>
                                  {isShowcaseRoot && (
                                    <span className="shrink-0 text-[10px] font-bold tracking-wide text-slate-600/80 whitespace-nowrap">
                                      {isEn ? 'Public' : 'Δημόσιο'}
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-slate-500">
                                  {isEn ? 'Folder' : 'Φάκελος'} •{' '}
                                  {folder.subfolderCount > 0
                                    ? `${folder.subfolderCount} ${
                                        isEn
                                          ? folder.subfolderCount === 1
                                            ? 'subfolder'
                                            : 'subfolders'
                                          : folder.subfolderCount === 1
                                          ? 'υποφάκελος'
                                          : 'υποφάκελοι'
                                      } • `
                                    : ''}
                                  {folder.count}{' '}
                                  {isEn
                                    ? folder.count === 1
                                      ? 'file'
                                      : 'files'
                                    : folder.count === 1
                                    ? 'αρχείο'
                                    : 'αρχεία'}{' '}
                                  ({formatNotebookSizeLabel(folder.totalBytes)})
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {isDropHover ? (
                                <span className="px-2.5 py-1 rounded-xl bg-[#234978] text-white text-[11px] font-bold shadow-xs">
                                  📥 Άφησε εδώ
                                </span>
                              ) : (
                                <>
                                  {!isLockedShowcaseFolder && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        toggleFolderFavorite(folder.path);
                                      }}
                                      className={`p-2 rounded-xl border transition cursor-pointer focus:outline-none ${
                                        folder.favorite
                                          ? 'bg-amber-50 border-amber-300 text-amber-500 hover:bg-amber-100'
                                          : 'bg-slate-100 border-transparent text-slate-700 hover:text-amber-500 hover:bg-amber-50/70'
                                      }`}
                                      title={
                                        folder.favorite
                                          ? 'Αφαίρεση από τα Αγαπημένα'
                                          : 'Προσθήκη στα Αγαπημένα'
                                      }
                                    >
                                      <Star
                                        className={`w-4 h-4 ${
                                          folder.favorite ? 'fill-amber-400 text-amber-500' : ''
                                        }`}
                                      />
                                    </button>
                                  )}
                                  {(() => {
                                    if (isLockedShowcaseFolder) return null;
                                    if (!driveAccessToken && !driveEmail) return null;
                                    const isFolderDriveSyncing = Boolean(
                                      driveSyncingAll ||
                                        (syncingDriveFolderPath &&
                                          (folder.path === syncingDriveFolderPath ||
                                            folder.path.startsWith(`${syncingDriveFolderPath}/`) ||
                                            syncingDriveFolderPath.startsWith(`${folder.path}/`)))
                                    );
                                    const isOtherFolderDriveSyncing = Boolean(
                                      (syncingDriveFolderPath || driveSyncingAll) &&
                                        !isFolderDriveSyncing
                                    );
                                    const effBase = driveBasePath.trim();
                                    const folderAllNotes = notebooks.filter((n) => {
                                      const nf = normalizeFolderPath(n.folder || '');
                                      return nf === folder.path || nf.startsWith(`${folder.path}/`);
                                    });
                                    const unsyncedFolderNotes = folderAllNotes.filter((n) => {
                                      void driveSyncedRecords[n.id];
                                      return !isNotebookDriveSynced(n, effBase);
                                    });
                                    const hasUnsyncedSubfolders = Array.from(
                                      folderMap.keys()
                                    ).some(
                                      (fp: any) =>
                                        (fp === folder.path ||
                                          fp.startsWith(`${folder.path}/`)) &&
                                        driveSyncedFolders[fp] !== effBase
                                    );
                                    const pendingDriveCount = unsyncedFolderNotes.length;
                                    const needsDriveSync =
                                      pendingDriveCount > 0 || hasUnsyncedSubfolders;
                                    const changedPreviewNames = unsyncedFolderNotes
                                      .slice(0, 4)
                                      .map((n) => `«${n.title}»`)
                                      .join(', ');
                                    return (
                                      <button
                                        type="button"
                                        disabled={isFolderDriveSyncing || isOtherFolderDriveSyncing}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          void handleSyncFolderTreeToGoogleDrive(folder.path);
                                        }}
                                        className={`relative overflow-visible p-2 rounded-xl transition cursor-pointer focus:outline-none ${
                                          isFolderDriveSyncing
                                            ? 'bg-red-50 border border-red-300 text-red-600 shadow-xs opacity-100 cursor-wait'
                                            : isOtherFolderDriveSyncing
                                            ? `bg-slate-100 ${
                                                needsDriveSync
                                                  ? 'text-red-500'
                                                  : 'text-slate-700'
                                              } opacity-50 cursor-not-allowed`
                                            : needsDriveSync
                                            ? 'bg-slate-100 hover:bg-red-50 text-red-500 hover:text-red-600 border border-transparent hover:border-red-200 shadow-2xs'
                                            : 'bg-slate-100 hover:bg-[#234978] text-slate-700 hover:text-white'
                                        }`}
                                        title={
                                          isFolderDriveSyncing
                                            ? `Σε εξέλιξη συγχρονισμός φακέλου "${folder.name}" με το Google Drive...`
                                            : !needsDriveSync
                                            ? `✅ Πλήρως συγχρονισμένος με το Google Drive (όλα τα αρχεία ενημερωμένα)`
                                            : pendingDriveCount > 0
                                            ? `Εκκρεμούν ${pendingDriveCount} αρχεία με αλλαγές (${changedPreviewNames}${
                                                pendingDriveCount > 4 ? '...' : ''
                                              }) — Πάτα για συγχρονισμό μόνο των αλλαγών!`
                                            : `Συγχρονισμός φακέλου "${folder.name}" & υποφακέλων με το Google Drive`
                                        }
                                      >
                                        <RefreshCw
                                          className={`w-4 h-4 ${
                                            isFolderDriveSyncing
                                              ? 'bn-drive-sync-spin text-red-600'
                                              : needsDriveSync
                                              ? 'text-red-500'
                                              : ''
                                          }`}
                                        />
                                        {pendingDriveCount > 0 && (
                                          <span
                                            className={`absolute -top-1.5 -right-1.5 min-w-[17px] h-[17px] px-1 rounded-full bg-red-600 text-white text-[9.5px] font-extrabold flex items-center justify-center border-[1.5px] border-white shadow-xs pointer-events-none z-20 leading-none ${
                                              isFolderDriveSyncing ? 'animate-pulse' : ''
                                            }`}
                                          >
                                            {pendingDriveCount}
                                          </span>
                                        )}
                                        {pendingDriveCount === 0 && hasUnsyncedSubfolders && (
                                          <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-red-600 border border-white shadow-xs pointer-events-none z-20" />
                                        )}
                                      </button>
                                    );
                                  })()}
                                  {!isLockedShowcaseFolder && (
                                    <button
                                      type="button"
                                      data-popover-trigger="folder-settings"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        const r = e.currentTarget.getBoundingClientRect();
                                        openFolderEditorModal(folder, {
                                          top: r.top,
                                          left: r.left,
                                          right: r.right,
                                          bottom: r.bottom,
                                          width: r.width,
                                          height: r.height,
                                        });
                                      }}
                                      className="p-2 rounded-xl bg-slate-100 hover:bg-[#234978] text-slate-700 hover:text-white transition cursor-pointer focus:outline-none"
                                      title={`Ρυθμίσεις φακέλου "${folder.name}" (Όνομα, Χρώμα, Εικονίδιο, Αγαπημένο, Θέση)`}
                                    >
                                      <Settings className="w-4 h-4" />
                                    </button>
                                  )}
                                  {!isLockedShowcaseFolder && !isShowcaseRoot && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        deleteFolderByName(folder.path);
                                      }}
                                      className="p-2 rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200/80 transition cursor-pointer focus:outline-none"
                                      title={`Διαγραφή φακέλου "${folder.name}"`}
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                        </div>
                      )}

                      {/* Unified Drag & Drop / Open File Card on its own 1-column row */}
                      <div className="grid grid-cols-1 xl:grid-cols-2 gap-2.5 bn-library-cascade-5">
                      <div
                        onClick={() => {
                          pdfImportModeRef.current = 'new-notebook';
                          fileInputPdfOrDocRef.current?.click();
                        }}
                        onDragEnter={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setIsLibraryDropZoneActive(true);
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (!isLibraryDropZoneActive) {
                            setIsLibraryDropZoneActive(true);
                          }
                        }}
                        onDragLeave={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                            setIsLibraryDropZoneActive(false);
                          }
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setIsLibraryDropZoneActive(false);
                          const droppedFiles = Array.from(e.dataTransfer?.files || []);
                          if (droppedFiles.length > 0) {
                            void importFilesAsDocument(droppedFiles, true);
                          }
                        }}
                        title="Σύρε (Drag & Drop) ή πάτα εδώ για άνοιγμα .bestNotes, .pdf, .docx, .pptx, .png, .jpg, .gif"
                        className={`flex items-center justify-between px-4 py-3.5 min-h-[76px] rounded-xl border border-dashed transition cursor-pointer select-none gap-3 ${
                          isLibraryDropZoneActive
                            ? 'bg-sky-100/90 border-[#234978] ring-2 ring-inset ring-[#234978]'
                            : 'bg-[#ebe8e0]/90 border-slate-400/65 hover:bg-[#e3dfd5] hover:border-slate-400 shadow-2xs'
                        }`}
                      >
                        <div className="flex items-center gap-4 min-w-0 flex-1 py-1">
                          <div className="w-[54px] h-[72px] rounded-xl border border-dashed border-slate-400/80 flex items-center justify-center shrink-0 bg-[#f7f5f0]/90 text-[#234978]">
                            <Upload className="w-5 h-5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[13px] font-bold text-[#1b2a4a] truncate">
                              + Άνοιγμα Αρχείου (Drag &amp; Drop)
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                              .bestNotes • .pdf • .docx • .pptx • .png • .jpg • .gif
                            </p>
                          </div>
                        </div>
                      </div>
                      </div>

                      {/* Notes in List Mode — Option A: Adaptive 1-col (iPad) / 2-col (Wide Desktop >= 1280px) */}
                      <div className="grid grid-cols-1 xl:grid-cols-2 gap-2.5 bn-library-cascade-5">
                      {/* Notes in List Mode */}
                      {isLibraryDataLoading && visibleNotebooks.length === 0
                        ? [0, 1, 2, 3, 4].map((skIdx) => (
                            <div
                              key={`sk-list-nb-${skIdx}`}
                              className="flex items-center justify-between px-4 py-3.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-2xs select-none pointer-events-none gap-4 bn-fast-fade-in"
                            >
                              <div className="flex items-center gap-4 min-w-0 flex-1">
                                <div className="w-[54px] h-[72px] rounded-r-xl rounded-l-[5px] relative overflow-hidden bn-shimmer border border-slate-200/80 shrink-0">
                                  <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-slate-300/60" />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="h-3.5 w-3/5 rounded bn-shimmer mb-1.5" />
                                  <div className="h-2.5 w-2/5 rounded bn-shimmer" />
                                </div>
                              </div>
                              <div className="w-16 h-4 rounded-md bn-shimmer shrink-0" />
                            </div>
                          ))
                        : visibleNotebooks.map((nb: Notebook) => {
                        const isDraggingThisNb = draggingLibraryNbId === nb.id;
                        const nbBytes = getNotebookSizeBytes(nb);
                        const nbSizeLabel = formatNotebookSizeLabel(nbBytes);
                        const nbTs = formatLibraryTimestampParts(nb.updatedAt, nb.id);
                        const p0BgUrl = resolvePageBackgroundUrl(nb.id, nb.pages[0], 'thumb');
                        const isLockedShowcaseNb = isShowcaseNotebook(nb) && !isAdminUser;
                        const isNbDriveUpToDate = isNotebookDriveSynced(nb, driveBasePath);
                        const isThisNbUploading = activeDriveUploadingNbId === nb.id;
                        const needsNbDriveSync =
                          !isLockedShowcaseNb &&
                          Boolean(driveAccessToken || driveEmail) &&
                          (!isNbDriveUpToDate || isThisNbUploading);
                        return (
                          <div
                            key={`list-nb-${nb.id}`}
                            onPointerDown={(e) => {
                              clearLibraryThumbHoverPreview();
                              startLibraryNotebookPointerDrag(e, nb);
                            }}
                            onClick={() => openNotebookDirectly(nb)}
                            style={{
                              contentVisibility: 'auto',
                              containIntrinsicSize: 'auto 98px',
                            }}
                            className={`flex items-center justify-between px-4 py-3.5 rounded-2xl border transition cursor-grab active:cursor-grabbing select-none [-webkit-touch-callout:none] gap-3.5 shadow-2xs ${
                              isDraggingThisNb
                                ? 'opacity-45 bg-sky-50 border-[#234978]'
                                : 'bg-white/95 hover:bg-white border-slate-200/90 hover:border-slate-300 hover:shadow-sm'
                            }`}
                          >
                            <div className="flex items-center gap-4 min-w-0 flex-1">
                              <div
                                onPointerEnter={(e) => handleLibraryThumbPointerEnter(e, nb.id)}
                                onPointerLeave={() => clearLibraryThumbHoverPreview(nb.id)}
                                className="shrink-0"
                              >
                                <LibraryNoteMiniThumb
                                  notebookId={nb.id}
                                  title={nb.title}
                                  updatedAt={nb.updatedAt}
                                  coverColor={resolveNotebookSpineColor(nb)}
                                  firstPage={nb.pages[0]}
                                  p0BgUrl={p0BgUrl}
                                  variant="list"
                                  className="hover:ring-2 hover:ring-[#234978]/30 transition"
                                />
                              </div>
                              <div
                                className="min-w-0 flex-1"
                                title="Πάτα για άνοιγμα ή σύρε (Drag & Drop) μέσα σε φάκελο"
                              >
                                <div className="flex items-center gap-2 flex-wrap">
                                  {renamingNotebookId === nb.id && renamingNotebookContext === 'list' ? (
                                    <input
                                      type="text"
                                      autoFocus
                                      value={renamingTitleDraft}
                                      onClick={(e) => e.stopPropagation()}
                                      onPointerDown={(e) => e.stopPropagation()}
                                      onFocus={(e) => e.currentTarget.select()}
                                      onChange={(e) => setRenamingTitleDraft(e.target.value)}
                                      onBlur={() => commitRenamingNotebook(nb.id, renamingTitleDraft)}
                                      onKeyDown={(e) => {
                                        e.stopPropagation();
                                        if (e.key === 'Enter') {
                                          e.preventDefault();
                                          commitRenamingNotebook(nb.id, renamingTitleDraft);
                                        } else if (e.key === 'Escape') {
                                          e.preventDefault();
                                          setRenamingNotebookId(null);
                                          setRenamingNotebookContext(null);
                                        }
                                      }}
                                      className="px-2 py-0.5 rounded-lg bg-white text-[#1b2a4a] text-sm font-bold border border-[#234978] shadow-xs focus:outline-none min-w-[180px]"
                                    />
                                  ) : (
                                    <p
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        startRenamingNotebook(nb, 'list');
                                      }}
                                      title="Πάτα για μετονομασία σημείωσης"
                                      className="text-sm font-bold text-[#0f172a] hover:text-[#234978] hover:underline truncate cursor-text"
                                    >
                                      {nb.title}
                                    </p>
                                  )}
                                  {isNotebookPublishedAsLivePdf(nb) && (
                                    <span
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        enterStudentLivePdfView?.(nb);
                                      }}
                                      title="Διαδραστικό Live PDF Μαθητή — Πάτα για Προβολή Μαθητή (Student View)"
                                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] bg-emerald-600 hover:bg-emerald-700 text-white text-[9.5px] font-extrabold tracking-wide shadow-2xs transition cursor-pointer shrink-0"
                                    >
                                      <span className="w-1.5 h-1.5 rounded-full bg-white" />
                                      LIVE PDF
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-slate-500 flex items-center tabular-nums mt-0.5">
                                  <span className="inline-block w-[55px] shrink-0">
                                    {nb.pages.length} {nb.pages.length === 1 ? 'σελίδα' : 'σελίδες'}
                                  </span>
                                  <span className="text-slate-300 mx-1 shrink-0">•</span>
                                  <span className="inline-block w-[46px] shrink-0 text-left font-semibold text-[#234978]">
                                    {nbSizeLabel}
                                  </span>
                                  <span className="text-slate-300 mx-1 shrink-0">•</span>
                                  <span className="inline-block w-[60px] shrink-0">{nbTs.datePart}</span>
                                  <span className="text-slate-300 mx-1 shrink-0">•</span>
                                  <span className="inline-block w-[34px] shrink-0">{nbTs.timePart}</span>
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <div className="w-8 flex items-center justify-center shrink-0">
                                {needsNbDriveSync && (
                                  <button
                                    type="button"
                                    onPointerDown={(e) => e.stopPropagation()}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (!isThisNbUploading) {
                                        void performDrivePdfSync(true, undefined, nb, true);
                                      }
                                    }}
                                    className={`p-1.5 rounded-lg transition cursor-pointer ${
                                      isThisNbUploading
                                        ? 'bg-red-50 text-red-600 cursor-wait'
                                        : 'text-red-500 hover:text-red-600 hover:bg-red-50'
                                    }`}
                                    title={
                                      isThisNbUploading
                                        ? `Συγχρονισμός «${nb.title}» με το Google Drive...`
                                        : `Εκκρεμεί συγχρονισμός με το Google Drive — Πάτα για άμεση ενημέρωση`
                                    }
                                  >
                                    <RefreshCw
                                      className={`w-4 h-4 ${
                                        isThisNbUploading ? 'bn-drive-sync-spin text-red-600' : ''
                                      }`}
                                    />
                                  </button>
                                )}
                              </div>
                              {isNotebookPublishedAsLivePdf(nb) && (
                                <button
                                  type="button"
                                  onPointerDown={(e) => e.stopPropagation()}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void handlePublishAndCopyLivePdfLink?.(nb);
                                  }}
                                  className="p-2 rounded-lg text-emerald-600 hover:bg-emerald-600 hover:text-white transition cursor-pointer"
                                  title={`Αντιγραφή συνδέσμου Live PDF μαθητή για «${nb.title}» (?live=...)`}
                                >
                                  <Globe className="w-4 h-4" />
                                </button>
                              )}
                              {(() => {
                                const nbTutorial = resolveNotebookTutorialVideo(nb);
                                if (!nbTutorial) return null;
                                return (
                                  <button
                                    type="button"
                                    onPointerDown={(e) => e.stopPropagation()}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openTutorialModal?.({
                                        videoId: nbTutorial.id,
                                        notebookId: nb.id,
                                      });
                                    }}
                                    className="p-2 rounded-lg text-[#0284c7] hover:bg-[#234978] hover:text-white transition cursor-pointer"
                                    title={`Δες σε βίντεο πώς δημιουργήθηκε: «${nbTutorial.title}» (${nbTutorial.durationLabel})`}
                                  >
                                    <Play className="w-4 h-4 fill-current translate-x-[0.5px]" />
                                  </button>
                                );
                              })()}
                              <button
                                type="button"
                                data-popover-trigger="share-menu"
                                onClick={(e) => toggleLibraryGearMenuForButton(e, nb.id)}
                                className={`p-2 rounded-lg transition cursor-pointer focus:outline-none ${
                                  shareMenuTarget?.notebookId === nb.id &&
                                  shareMenuTarget?.mode === 'library-gear'
                                    ? 'bg-[#234978] text-white shadow-2xs'
                                    : 'text-slate-500 hover:text-[#234978] hover:bg-slate-100'
                                }`}
                                title={`Επιλογές αρχείου «${nb.title}» (Διαμοιρασμός, Λήψη PDF, Αγαπημένο, Αντίγραφο, Μετακίνηση)`}
                              >
                                <Settings className="w-4 h-4" />
                              </button>
                              {isLockedShowcaseNb ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    duplicateNotebookInLibrary(nb);
                                  }}
                                  className="p-2 rounded-lg text-[#234978] hover:bg-[#234978] hover:text-white transition cursor-pointer"
                                  title={`Αντίγραφο της demo σημείωσης "${nb.title}" στη Βιβλιοθήκη σου`}
                                >
                                  <Copy className="w-4 h-4" />
                                </button>
                              ) : (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    deleteNotebookById(nb);
                                  }}
                                  className="p-2 rounded-lg text-rose-600 hover:bg-rose-600 hover:text-white transition cursor-pointer"
                                  title={`Διαγραφή σημείωσης "${nb.title}"`}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                      </div>

                      {visibleFolders.length === 0 && visibleNotebooks.length === 0 && !isLibraryDataLoading && (
                        <div className="p-8 text-center text-sm text-slate-400 bn-library-cascade-5">
                          Δεν βρέθηκαν σημειώσεις ή φάκελοι.
                        </div>
                      )}
                    </div>

  );
};
