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
import { renderSvgSimEmbedsPreview } from "../../../simulations/ui/renderSvgSimEmbedsPreview";
import { PageHeatSimsThumbCanvas } from "../../../components/PageHeatSimsThumbCanvas";
import { renderSvgWorksheetBlocksPreview } from "../../worksheets/renderSvgWorksheetBlocksPreview";
import { buildLibraryFilterChips, formatRecentRelativeLabel } from "../../../utils/libraryUiHelpers";
import { computeNotebookSizeBytes } from "../../../utils/notebookStorageSize";
import { computeResistorOrSpringPoints } from "../../../utils/geometry/resistorAndSpringThumbPoints";
import { matchesGreekSmartQuery, matchesNotebookSmartSearch } from "../../../utils/search/greekSmartNotebookSearch";
import { loadFirebase } from "../../../services/firebaseLazy";
import { loadRawPdfFromIndexedDB, saveRawPdfToIndexedDB } from "../../../utils/lazyPdfAndDrive";
import { trackFileCreation } from "../../admin";
import { useI18n } from "../../../i18n/I18nContext";


import type { LibraryWorkspaceViewCtx } from "../LibraryWorkspaceView";

export const LibraryGridView: React.FC<{ ctx: LibraryWorkspaceViewCtx; viewCtx: any }> = ({ ctx, viewCtx }) => {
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
                      key={`grid-${activeLibraryFolder || 'root'}`}
                      className="space-y-6"
                    >
                      {/* Folders Section in Grid Mode */}
                      {visibleFolders.length > 0 && (
                        <div className="bn-library-cascade-4">
                          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                            Φάκελοι ({visibleFolders.length})
                          </h2>
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5">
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
                                  key={folder.path}
                                  draggable={!isLockedShowcaseFolder && !isShowcaseRoot}
                                  onDragStart={(e) => {
                                    if (isLockedShowcaseFolder || isShowcaseRoot) {
                                      e.preventDefault();
                                      return;
                                    }
                                    e.dataTransfer.setData(
                                      'text/bestnotes-folder-path',
                                      folder.path
                                    );
                                    e.dataTransfer.effectAllowed = 'move';
                                  }}
                                  data-library-folder-drop={folder.path}
                                  onDragEnter={(e) => handleFolderDragOver(e, folder.path)}
                                  onDragOver={(e) => handleFolderDragOver(e, folder.path)}
                                  onDragLeave={(e) => handleFolderDragLeave(e, folder.path)}
                                  onDrop={(e) => handleFolderDrop(e, folder.path)}
                                  onClick={() => navigateToLibraryFolder(folder.path)}
                                  className={`group relative pt-9.5 pb-3.5 px-3.5 transition-all duration-200 cursor-pointer flex flex-col justify-between h-38 select-none ${
                                    isDropHover
                                      ? '-translate-y-1.5 scale-[1.03] drop-shadow-xl'
                                      : 'hover:-translate-y-1 drop-shadow-xs hover:drop-shadow-md'
                                  }`}
                                >
                                  {/* Authentic Two-Tone Folder Silhouette SVG (Back Tab Flap + Front Crisp Pocket) */}
                                  <svg
                                    viewBox="0 0 240 160"
                                    preserveAspectRatio="none"
                                    className="absolute inset-0 w-full h-full pointer-events-none"
                                  >
                                    {/* 1. Back Flap + Top-Left Folder Tab (Richer Shade of Chosen Color, Less Rounded Corners) */}
                                    <path
                                      d="M 0,42 L 0,11 Q 0,0 11,0 L 68,0 C 84,0 88,20 104,20 L 229,20 Q 240,20 240,31 L 240,149 Q 240,160 229,160 L 11,160 Q 0,160 0,149 Z"
                                      fill="#ffffff"
                                    />
                                    <path
                                      d="M 0,42 L 0,11 Q 0,0 11,0 L 68,0 C 84,0 88,20 104,20 L 229,20 Q 240,20 240,31 L 240,149 Q 240,160 229,160 L 11,160 Q 0,160 0,149 Z"
                                      fill={folderColor}
                                      fillOpacity="0.56"
                                    />

                                    {/* 2. Front Folder Pocket (Lighter Shade of Chosen Color) */}
                                    <g>
                                      <rect
                                        x="0"
                                        y="30"
                                        width="240"
                                        height="130"
                                        rx="11"
                                        ry="11"
                                        fill="#ffffff"
                                      />
                                      <rect
                                        x="0"
                                        y="30"
                                        width="240"
                                        height="130"
                                        rx="11"
                                        ry="11"
                                        fill={folderColor}
                                        fillOpacity="0.28"
                                        stroke={isDropHover ? '#234978' : folderColor}
                                        strokeOpacity={isDropHover ? '0.95' : '0.42'}
                                        strokeWidth={isDropHover ? '3.5' : '1.5'}
                                        strokeDasharray={
                                          draggingLibraryNbId && !isDropHover ? '6 4' : undefined
                                        }
                                      />
                                    </g>
                                  </svg>

                                  {/* Favorite Star Badge directly on the top-left folder tab (no box/border; black on light folders, white on dark folders) */}
                                  {folder.favorite && (() => {
                                    const hex = String(folderColor || '#f59e0b').replace('#', '');
                                    const fullHex = hex.length === 3 ? hex.split('').map((c: string) => c + c).join('') : hex;
                                    const r = parseInt(fullHex.slice(0, 2), 16) || 0;
                                    const g = parseInt(fullHex.slice(2, 4), 16) || 0;
                                    const b = parseInt(fullHex.slice(4, 6), 16) || 0;
                                    // Tab is 56% folderColor blended over white (#ffffff)
                                    const br = r * 0.56 + 255 * 0.44;
                                    const bg = g * 0.56 + 255 * 0.44;
                                    const bb = b * 0.56 + 255 * 0.44;
                                    const tabLum = (0.299 * br + 0.587 * bg + 0.114 * bb) / 255;
                                    const isDarkTab = tabLum < 0.62;
                                    return (
                                      <span
                                        className="absolute top-[7px] left-[12px] z-10 pointer-events-none flex items-center justify-center"
                                        title={isEn ? 'Favorite folder' : 'Αγαπημένος φάκελος'}
                                      >
                                        <Star
                                          className={`w-4 h-4 ${
                                            isDarkTab
                                              ? 'fill-white text-white'
                                              : 'fill-[#111827] text-[#111827]'
                                          }`}
                                        />
                                      </span>
                                    );
                                  })()}

                                  <div className="relative z-10 flex items-start justify-between">
                                    {/* Custom Folder Icon directly on the folder pocket (larger & slightly lower) */}
                                    <div
                                      className={`mt-1.5 ml-0.5 flex items-center justify-center transition duration-200 ${
                                        isDropHover
                                          ? 'scale-110'
                                          : 'group-hover:scale-105'
                                      }`}
                                    >
                                      {renderFolderCustomIcon(
                                        folder.icon,
                                        folderColor,
                                        'w-8.5 h-8.5'
                                      )}
                                    </div>
                                    {/* Star Favorite Toggle + Pencil Edit (Name/Color/Icon/Parent) + Red Trash Delete (slightly lower) */}
                                    {isDropHover ? (
                                      <span className="mt-1 px-2.5 py-1 rounded-xl bg-[#234978] text-white text-[11px] font-bold shadow-sm">
                                        📥 Άφησε εδώ
                                      </span>
                                    ) : (
                                      <div className="mt-1 -mr-1.5 flex items-center gap-1.5">
                                        {isShowcaseRoot && (
                                          <span className="text-[10px] font-bold tracking-wide text-slate-700/75 whitespace-nowrap">
                                            {isEn ? 'Public' : 'Δημόσιο'}
                                          </span>
                                        )}
                                        {(() => {
                                          if (isLockedShowcaseFolder) return null;
                                          if (!driveAccessToken && !driveEmail) return null;
                                          const isFolderDriveSyncing = Boolean(
                                            driveSyncingAll ||
                                              (syncingDriveFolderPath &&
                                                (folder.path === syncingDriveFolderPath ||
                                                  folder.path.startsWith(
                                                    `${syncingDriveFolderPath}/`
                                                  ) ||
                                                  syncingDriveFolderPath.startsWith(
                                                    `${folder.path}/`
                                                  )))
                                          );
                                          const isOtherFolderDriveSyncing = Boolean(
                                            (syncingDriveFolderPath || driveSyncingAll) &&
                                              !isFolderDriveSyncing
                                          );
                                          const effBase = driveBasePath.trim();
                                          const folderAllNotes = notebooks.filter((n) => {
                                            const nf = normalizeFolderPath(n.folder || '');
                                            return (
                                              nf === folder.path ||
                                              nf.startsWith(`${folder.path}/`)
                                            );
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
                                              disabled={
                                                isFolderDriveSyncing || isOtherFolderDriveSyncing
                                              }
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                void handleSyncFolderTreeToGoogleDrive(folder.path);
                                              }}
                                              className={`relative overflow-visible p-1.5 rounded-lg border transition cursor-pointer focus:outline-none backdrop-blur-xs ${
                                                isFolderDriveSyncing
                                                  ? 'bg-red-50/95 border-red-300 text-red-600 shadow-xs opacity-100 cursor-wait'
                                                  : isOtherFolderDriveSyncing
                                                  ? `bg-white/75 border-white/80 ${
                                                      needsDriveSync
                                                        ? 'text-red-500'
                                                        : 'text-slate-700'
                                                    } opacity-50 cursor-not-allowed`
                                                  : needsDriveSync
                                                  ? 'bg-white/75 hover:bg-red-50 text-red-500 hover:text-red-600 border-white/80 hover:border-red-200 shadow-2xs'
                                                  : 'bg-white/75 hover:bg-[#234978] text-slate-700 hover:text-white border-white/80'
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
                                                className={`w-3.5 h-3.5 ${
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
                                                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-red-600 border border-white shadow-xs pointer-events-none z-10" />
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
                                            className="p-1.5 rounded-lg bg-white/75 hover:bg-[#234978] text-slate-700 hover:text-white border border-white/80 transition cursor-pointer focus:outline-none backdrop-blur-xs"
                                            title={
                                              isEn
                                                ? `Folder settings "${folder.name}" (Name, Color, Icon, Favorite, Move)`
                                                : `Ρυθμίσεις φακέλου "${folder.name}" (Όνομα, Χρώμα, Εικονίδιο, Αγαπημένο, Μετακίνηση)`
                                            }
                                          >
                                            <Settings className="w-3.5 h-3.5" />
                                          </button>
                                        )}
                                        {!isLockedShowcaseFolder && !isShowcaseRoot && (
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              deleteFolderByName(folder.path);
                                            }}
                                            className="p-1.5 rounded-lg bg-white/75 hover:bg-rose-600 text-rose-600 hover:text-white border border-white/80 transition cursor-pointer focus:outline-none backdrop-blur-xs"
                                            title={`Διαγραφή φακέλου "${folder.name}"`}
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        )}
                                      </div>
                                    )}
                                  </div>

                                  <div className="relative z-10">
                                    <p className="text-sm font-extrabold text-[#1b2a4a] group-hover:text-[#234978] transition truncate">
                                      {isShowcaseRoot && isEn ? 'Ideas' : folder.name}
                                    </p>
                                    <p className="text-[11px] font-medium text-slate-600 truncate">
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
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Notes Section in Grid Mode */}
                      <div className="bn-library-cascade-5">
                        <div className="flex items-center gap-2.5 mb-3 flex-wrap">
                          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                            Σημειώσεις ({isLibraryDataLoading && visibleNotebooks.length === 0 ? '...' : visibleNotebooks.length})
                          </h2>
                          <span className="text-[11px] font-bold text-slate-600 bg-slate-200/80 border border-slate-300/70 px-2 py-0.5 rounded-md">
                            {isLibraryDataLoading && visibleNotebooks.length === 0
                              ? 'Φόρτωση...'
                              : `Σύνολο: ${formatNotebookSizeLabel(totalVisibleBytes)}`}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 2xl:grid-cols-6 gap-4 sm:gap-5">
                          {/* Symmetrical Faint-Gray Drag & Drop New Document Card right before the first Note! */}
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
                              if (
                                !e.currentTarget.contains(e.relatedTarget as Node | null)
                              ) {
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
                            className="group cursor-pointer flex flex-col items-stretch w-full"
                          >
                            <div
                              className={`w-full aspect-[3/4] rounded-r-2xl rounded-l-md transition-all relative overflow-hidden border-2 border-dashed flex flex-col items-center justify-center px-4 text-center ${
                                isLibraryDropZoneActive
                                  ? 'bg-sky-50/90 border-[#234978] shadow-lg -translate-y-1 scale-[1.02]'
                                  : 'bg-slate-200/45 hover:bg-slate-200/75 border-slate-300/90 hover:border-slate-400 shadow-xs group-hover:shadow-md group-hover:-translate-y-1'
                              }`}
                            >
                              {/* Faint Spine on Left to mirror Notebook symmetry */}
                              <div
                                className={`absolute left-0 top-0 bottom-0 w-3 transition-colors ${
                                  isLibraryDropZoneActive
                                    ? 'bg-[#234978]/60'
                                    : 'bg-slate-300/75 group-hover:bg-slate-400/75'
                                }`}
                              />

                              <div
                                className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-3 transition ${
                                  isLibraryDropZoneActive
                                    ? 'bg-[#234978] text-white scale-110 shadow-md'
                                    : 'bg-white/80 text-slate-400 group-hover:text-slate-600 border border-slate-300/70 shadow-2xs'
                                }`}
                              >
                                <Upload className="w-6 h-6" />
                              </div>

                              <span
                                className={`text-sm font-bold tracking-tight ${
                                  isLibraryDropZoneActive
                                    ? 'text-[#234978]'
                                    : 'text-slate-500 group-hover:text-slate-700'
                                }`}
                              >
                                Drag &amp; Drop
                              </span>
                              <span
                                className={`mt-1 text-[11px] font-semibold leading-tight ${
                                  isLibraryDropZoneActive
                                    ? 'text-sky-700'
                                    : 'text-slate-400 group-hover:text-slate-600'
                                }`}
                              >
                                .bestNotes • .pdf • .docx • .pptx • .png • .jpg • .gif
                              </span>
                              <span className="mt-3 px-2.5 py-1 rounded-lg bg-white/70 border border-slate-300/60 text-[10px] font-semibold text-slate-400 group-hover:text-slate-600">
                                + Άνοιγμα Αρχείου
                              </span>
                            </div>

                            <div className="mt-2 w-full px-2.5 py-1.5 rounded-xl bg-slate-100/80 border border-dashed border-slate-300/80 flex flex-col items-center">
                              <span className="text-xs font-semibold text-slate-500 group-hover:text-slate-700 truncate max-w-full">
                                Νέο Έγγραφο / Αρχείο
                              </span>
                              <span className="text-[10px] text-slate-400 truncate max-w-full">
                                Σύρε αρχείο ή πάτα εδώ
                              </span>
                            </div>
                          </div>

                          {/* At root level, wait for IndexedDB before showing root notes so stale/deleted cache notes never flash next to Drag & Drop */}
                          {isEffectiveSignedIn && !isIndexedDbLoaded && currentFolderPath === '' && !query && effSubjectFilter === 'all'
                            ? null
                            : isLibraryDataLoading && visibleNotebooks.length === 0 && currentFolderPath !== ''
                            ? [0, 1, 2, 3, 4, 5, 6].map((skIdx) => (
                                <div
                                  key={`sk-note-${skIdx}`}
                                  className="flex flex-col items-stretch w-full select-none pointer-events-none bn-fast-fade-in"
                                >
                                  <div className="w-full aspect-[3/4] rounded-r-2xl rounded-l-md relative overflow-hidden bn-shimmer border border-slate-200/90 shadow-2xs">
                                    <div className="absolute left-0 top-0 bottom-0 w-3 bg-slate-300/60" />
                                  </div>
                                  <div className="mt-2 w-full px-2.5 py-2 rounded-xl bg-white/80 border border-slate-200/80 flex flex-col gap-1.5 shadow-2xs">
                                    <div className="h-3.5 w-4/5 rounded bn-shimmer" />
                                    <div className="h-2.5 w-3/5 rounded bn-shimmer" />
                                    <div className="h-3 w-1/3 rounded-full bn-shimmer mt-0.5" />
                                  </div>
                                </div>
                              ))
                            : visibleNotebooks.map((nb: Notebook) => {
                            const p0 = nb.pages[0];
                            const pW = getPageLogicalWidth(p0);
                            const pH = getPageLogicalHeight(p0);
                            const isLandscapeNb = pW > pH;
                            const p0BgUrl = resolvePageBackgroundUrl(nb.id, p0, 'thumb');
                            const hasDocBg = Boolean(p0BgUrl || p0?.pdfPageNumber);
                            const isDraggingThisNb = draggingLibraryNbId === nb.id;
                            const nbBytes = getNotebookSizeBytes(nb);
                            const nbSizeLabel = formatNotebookSizeLabel(nbBytes);
                            const paperBgColor = hasDocBg
                              ? '#ffffff'
                              : getEffectivePaperColor(p0);
                            const p0Rules = getPaperRuleColors(paperBgColor);
                            const paperBgImage = hasDocBg
                              ? undefined
                              : p0?.template === 'grid' || p0?.template === 'dark-grid' || !p0?.template
                              ? `linear-gradient(to right, ${p0Rules.grid} 1px, transparent 1px), linear-gradient(to bottom, ${p0Rules.grid} 1px, transparent 1px)`
                              : p0?.template === 'ruled' || p0?.template === 'cornell'
                              ? `linear-gradient(to bottom, ${p0Rules.grid} 1px, transparent 1px)`
                              : p0?.template === 'dotted'
                              ? `radial-gradient(${p0Rules.dot} 1px, transparent 1px)`
                              : undefined;

                            const renderPageSvgContent = () => (
                              <>
                                {p0BgUrl && (
                                  <img
                                    src={p0BgUrl}
                                    alt={nb.title}
                                    draggable={false}
                                    className="absolute inset-0 w-full h-full object-cover pointer-events-none pl-3"
                                  />
                                )}
                                {p0 && (
                                  <svg
                                    viewBox={`0 0 ${pW} ${pH}`}
                                    preserveAspectRatio="xMidYMid meet"
                                    className="absolute inset-0 w-full h-full pointer-events-none pl-3"
                                  >
                                    {(p0.images || []).map((im) => (
                                      <image
                                        key={im.id}
                                        href={
                                          im.dataUrl?.startsWith('/mind_maps/')
                                            ? im.dataUrl.replace(/\.png(\?.*)?$/i, '.webp$1')
                                            : im.dataUrl
                                        }
                                        x={im.x}
                                        y={im.y}
                                        width={im.width}
                                        height={im.height}
                                      />
                                    ))}
                                    {renderSvgSimEmbedsPreview(p0.simEmbeds, pW, pH, `grid-${nb.id}`)}
                                    {(p0.strokes || []).map((st) => {
                                      if (!st.points || st.points.length === 0) return null;
                                      if (st.points.length === 1) {
                                        return (
                                          <circle
                                            key={st.id}
                                            cx={st.points[0].x}
                                            cy={st.points[0].y}
                                            r={Math.max(3, st.width * 1.2)}
                                            fill={st.color}
                                          />
                                        );
                                      }
                                      const renderPts =
                                        (st.shapeType === 'resistor' || st.shapeType === 'spring') &&
                                        st.points.length >= 4
                                          ? computeResistorOrSpringPoints(st.shapeType, st.points)
                                          : st.points;
                                      const ptsStr = renderPts
                                        .map((pt) => `${Math.round(pt.x)},${Math.round(pt.y)}`)
                                        .join(' ');
                                      return (
                                        <polyline
                                          key={st.id}
                                          fill={st.fillStyle && st.fillStyle !== 'none' ? st.color : 'none'}
                                          fillOpacity={Math.max(
                                            0.05,
                                            Math.min(0.95, (100 - (st.fillTransparency ?? 90)) / 100)
                                          )}
                                          stroke={st.color}
                                          strokeWidth={Math.max(2, st.width * 1.15)}
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                          opacity={st.opacity ?? 1}
                                          points={ptsStr}
                                        />
                                      );
                                    })}
                                    {renderSvgPageTextsPreview(p0.texts, pW, pH, p0.atomSims)}
                                    {renderSvgWorksheetBlocksPreview(p0)}
                                  </svg>
                                )}
                                {p0?.heatSims && p0.heatSims.length > 0 && (
                                  <PageHeatSimsThumbCanvas
                                    page={p0}
                                    width={pW}
                                    height={pH}
                                    scale={0.45}
                                    className="pl-3"
                                  />
                                )}
                              </>
                            );

                            const nbCardTutorialVideo = resolveNotebookTutorialVideo(nb);
                            return (
                              <div
                                key={nb.id}
                                onPointerDown={(e) => startLibraryNotebookPointerDrag(e, nb)}
                                onClick={() => openNotebookDirectly(nb)}
                                title="Πάτα για άνοιγμα ή σύρε (Drag & Drop) μέσα σε φάκελο"
                                className={`group relative cursor-grab active:cursor-grabbing flex flex-col items-stretch w-full select-none [-webkit-touch-callout:none] transition ${
                                  isDraggingThisNb ? 'opacity-45 scale-95' : ''
                                }`}
                              >
                                {!isLandscapeNb && isNotebookPublishedAsLivePdf(nb) && (
                                  <LivePdfBookmarkBadge
                                    title={nb.title}
                                    className="absolute -top-[6px] left-[12px]"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      enterStudentLivePdfView?.(nb);
                                    }}
                                  />
                                )}
                                {!isLandscapeNb && nbCardTutorialVideo && (
                                  <VideoBookmarkBadge
                                    video={nbCardTutorialVideo}
                                    className={
                                      isNotebookPublishedAsLivePdf(nb)
                                        ? 'absolute -top-[6px] left-[45px]'
                                        : 'absolute -top-[6px] left-[12px]'
                                    }
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openTutorialModal?.({
                                        videoId: nbCardTutorialVideo.id,
                                        notebookId: nb.id,
                                      });
                                    }}
                                  />
                                )}
                                <div
                                  className={`w-full aspect-[3/4] [contain:layout_style] ${
                                    isLandscapeNb
                                      ? 'rounded-2xl bg-transparent border-transparent shadow-none'
                                      : 'rounded-r-2xl rounded-l-md shadow-md border border-slate-300/90 group-hover:shadow-xl'
                                  } group-hover:-translate-y-1 transition relative overflow-hidden flex flex-col justify-between select-none ${
                                    isDraggingThisNb
                                      ? 'border-[#234978] ring-2 ring-[#234978] ring-dashed'
                                      : ''
                                  }`}
                                  style={
                                    isLandscapeNb
                                      ? undefined
                                      : {
                                          backgroundColor: paperBgColor,
                                          backgroundImage: paperBgImage,
                                          backgroundSize: '14px 14px',
                                        }
                                  }
                                >
                                  {(() => {
                                    const isLockedShowcaseNb = isShowcaseNotebook(nb) && !isAdminUser;
                                    const isNbDriveUpToDate = isNotebookDriveSynced(
                                      nb,
                                      driveBasePath
                                    );
                                    const isThisNbUploading = activeDriveUploadingNbId === nb.id;
                                    const needsNbDriveSync =
                                      !isLockedShowcaseNb &&
                                      Boolean(driveAccessToken || driveEmail) &&
                                      (!isNbDriveUpToDate || isThisNbUploading);
                                    const renderNbDriveBadge = (posClass: string) =>
                                      needsNbDriveSync ? (
                                        <button
                                          type="button"
                                          onPointerDown={(e) => e.stopPropagation()}
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            if (!isThisNbUploading) {
                                              void performDrivePdfSync(true, undefined, nb, true);
                                            }
                                          }}
                                          className={`${posClass} z-20 pointer-events-auto inline-flex items-center justify-center p-1 rounded-full border shadow-xs backdrop-blur-xs transition cursor-pointer ${
                                            isThisNbUploading
                                              ? 'bg-red-50/95 border-red-300 text-red-600 cursor-wait'
                                              : 'bg-white/95 hover:bg-red-50 border-red-200 text-red-500 hover:text-red-600'
                                          }`}
                                          title={
                                            isThisNbUploading
                                              ? `Συγχρονισμός «${nb.title}» με το Google Drive...`
                                              : `Εκκρεμεί συγχρονισμός με το Google Drive — Πάτα για άμεση ενημέρωση`
                                          }
                                        >
                                          <RefreshCw
                                            className={`w-3 h-3 ${
                                              isThisNbUploading ? 'bn-drive-sync-spin text-red-600' : ''
                                            }`}
                                          />
                                        </button>
                                      ) : null;
                                    const nbTutorialVideo = resolveNotebookTutorialVideo(nb);
                                    const renderNbVideoBookmark = (posClass: string) =>
                                      nbTutorialVideo ? (
                                        <VideoBookmarkBadge
                                          video={nbTutorialVideo}
                                          className={posClass}
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            openTutorialModal?.({
                                              videoId: nbTutorialVideo.id,
                                              notebookId: nb.id,
                                            });
                                          }}
                                        />
                                      ) : null;

                                    return isLandscapeNb ? (
                                      /* IDEA 2: Authentic GoodNotes-Style Horizontal Notebook (4:3 / A4 Landscape) floating cleanly with no vertical background frame */
                                      <div className="absolute inset-x-0 top-0 bottom-[18%] flex items-center justify-center pointer-events-none">
                                        <div
                                          className="relative w-full rounded-r-xl rounded-l-md shadow-md group-hover:shadow-xl border border-slate-300/95 overflow-hidden transition"
                                          style={{
                                            aspectRatio: `${pW} / ${pH}`,
                                            backgroundColor: paperBgColor,
                                            backgroundImage: paperBgImage,
                                            backgroundSize: '12px 12px',
                                            boxShadow:
                                              '0 6px 16px -4px rgba(15, 23, 42, 0.16), 0 2px 0 0 #e2e8f0, 0 4px 0 0 #cbd5e1',
                                          }}
                                        >
                                          {/* Colored Spine on Left of Landscape Notebook */}
                                          <div
                                            className="absolute left-0 top-0 bottom-0 w-2.5 z-20 shadow-xs"
                                            style={{ backgroundColor: resolveNotebookSpineColor(nb) }}
                                          />
                                          {isNotebookPublishedAsLivePdf(nb) && (
                                            <LivePdfBookmarkBadge
                                              title={nb.title}
                                              className="absolute top-0 left-[10px]"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                enterStudentLivePdfView?.(nb);
                                              }}
                                            />
                                          )}
                                          {renderNbVideoBookmark(
                                            isNotebookPublishedAsLivePdf(nb)
                                              ? 'absolute top-0 left-[43px]'
                                              : 'absolute top-0 left-[10px]'
                                          )}
                                          {renderNbDriveBadge('absolute top-1.5 right-1.5')}
                                          {renderPageSvgContent()}
                                        </div>
                                      </div>
                                    ) : (
                                      <>
                                        {/* Colored Spine on Left of Portrait Notebook */}
                                        <div
                                          className="absolute left-0 top-0 bottom-0 w-3 z-20 shadow-xs"
                                          style={{ backgroundColor: resolveNotebookSpineColor(nb) }}
                                        />
                                        {renderNbDriveBadge('absolute top-2 right-2')}
                                        {renderPageSvgContent()}
                                      </>
                                    );
                                  })()}

                                  {/* Slim Ribbon at bottom of Card: Folder/.bestNotes Badge + Compact Download, Share PDF & Trash Delete */}
                                  <div
                                    className={`absolute left-0 right-0 top-[86%] -translate-y-1/2 z-20 flex items-center justify-between pl-3.5 pr-2 py-1 bg-slate-200/75 backdrop-blur-[2px] shadow-2xs ${
                                      isLandscapeNb
                                        ? 'rounded-xl border border-slate-300/70'
                                        : 'border-y border-slate-300/70'
                                    }`}
                                  >
                                    <div className="relative">
                                      <button
                                        type="button"
                                        data-popover-trigger="lib-folder"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          if (isShowcaseNotebook(nb) && !isAdminUser) {
                                            showToast(
                                              '🔒 Demo σημείωση — πάτα «Αντίγραφο» για δική σου έκδοση!'
                                            );
                                            return;
                                          }
                                          setFolderPickerNbId((prev: any) =>
                                            prev === nb.id ? null : nb.id
                                          );
                                        }}
                                        className="text-[9px] tracking-wider px-2 py-0.5 rounded-md text-white font-bold shadow-2xs truncate max-w-[92px] cursor-pointer hover:opacity-90"
                                        style={{ backgroundColor: resolveNotebookSpineColor(nb) }}
                                        title={
                                          isShowcaseNotebook(nb) && !isAdminUser
                                            ? 'Demo σημείωση (μόνο για δοκιμή — κάνε Αντίγραφο για δικό σου αρχείο)'
                                            : nb.folder
                                            ? `Φάκελος: ${nb.folder} (Πάτα για αλλαγή)`
                                            : 'Πάτα για μετακίνηση σε Φάκελο'
                                        }
                                      >
                                        {isShowcaseNotebook(nb) && !isAdminUser
                                          ? 'Demo'
                                          : nb.sourceFormat === '.docx'
                                          ? '.docx'
                                          : nb.sourceFormat === '.pptx'
                                          ? '.pptx'
                                          : nb.sourceFormat === '.pdf'
                                          ? '.pdf'
                                          : nb.sourceFormat === '.image'
                                          ? '.jpg / .png'
                                          : nb.folder
                                          ? nb.folder.includes('/')
                                            ? nb.folder.split('/').slice(-1)[0]
                                            : nb.folder
                                          : '.bestNotes'}
                                      </button>
                                      {folderPickerNbId === nb.id && (
                                        <div
                                          data-popover-panel="lib-folder"
                                          onClick={(e) => e.stopPropagation()}
                                          className="absolute left-0 bottom-full mb-1.5 w-48 max-h-56 overflow-y-auto ipados-liquid-glass bg-[#fdfbf7]/38 backdrop-blur-2xl backdrop-saturate-200 border border-white/85 rounded-2xl shadow-[0_16px_40px_-8px_rgba(0,0,0,0.14),0_4px_16px_-2px_rgba(0,0,0,0.05),inset_0_1px_1px_rgba(255,255,255,0.95)] ring-1 ring-black/5 p-1.5 z-50 space-y-1 text-left"
                                        >
                                          <div className="px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-400">
                                            Μετακίνηση σε Φάκελο
                                          </div>
                                          <button
                                            onClick={() => changeNotebookFolder(nb.id, '')}
                                            className={`w-full text-left px-2 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                                              !nb.folder
                                                ? 'bg-sky-50 text-[#234978]'
                                                : 'text-slate-600 hover:bg-slate-100'
                                            }`}
                                          >
                                            Χωρίς Φάκελο (.bestNotes)
                                          </button>
                                          {(Array.from(folderMap.keys()) as string[])
                                            .filter(
                                              (fPath) =>
                                                isAdminUser ||
                                                !isShowcaseFolderPath(fPath, showcaseFolderName)
                                            )
                                            .sort((a, b) => a.localeCompare(b, 'el'))
                                            .map((fPath) => (
                                              <button
                                                key={fPath}
                                                onClick={() => changeNotebookFolder(nb.id, fPath)}
                                                className={`w-full flex items-center gap-1.5 text-left px-2 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                                                  normalizeFolderPath(nb.folder || '') === fPath
                                                    ? 'bg-amber-50 text-amber-800'
                                                    : 'text-slate-700 hover:bg-slate-100'
                                                }`}
                                              >
                                                <Folder className="w-3 h-3 fill-amber-400 text-amber-500 shrink-0" />
                                                <span className="truncate">
                                                  {fPath.replace(/\//g, ' › ')}
                                                </span>
                                              </button>
                                            ))}
                                        </div>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-1">
                                      {isNotebookPublishedAsLivePdf(nb) && (
                                        <button
                                          type="button"
                                          onPointerDown={(e) => e.stopPropagation()}
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            void handlePublishAndCopyLivePdfLink?.(nb);
                                          }}
                                          className="p-1.5 rounded-lg bg-white/95 hover:bg-emerald-600 text-emerald-600 hover:text-white border border-slate-200/80 shadow-2xs transition cursor-pointer"
                                          title={`Αντιγραφή συνδέσμου Live PDF μαθητή για «${nb.title}» (?live=...)`}
                                        >
                                          <Globe className="w-3.5 h-3.5" />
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
                                            className="p-1.5 rounded-lg bg-white/95 hover:bg-[#234978] text-[#0284c7] hover:text-white border border-slate-200/80 shadow-2xs transition cursor-pointer"
                                            title={`Δες σε βίντεο πώς δημιουργήθηκε: «${nbTutorial.title}» (${nbTutorial.durationLabel})`}
                                          >
                                            <Play className="w-3.5 h-3.5 fill-current translate-x-[0.5px]" />
                                          </button>
                                        );
                                      })()}
                                      <button
                                        type="button"
                                        data-popover-trigger="share-menu"
                                        onClick={(e) => toggleLibraryGearMenuForButton(e, nb.id)}
                                        className={`p-1.5 rounded-lg border shadow-2xs transition cursor-pointer focus:outline-none ${
                                          shareMenuTarget?.notebookId === nb.id &&
                                          shareMenuTarget?.mode === 'library-gear'
                                            ? 'bg-[#234978] text-white border-[#234978]'
                                            : 'bg-white/95 hover:bg-[#efebe3] text-[#2c3e50] hover:text-[#234978] border-slate-200/80'
                                        }`}
                                        title={`Επιλογές αρχείου «${nb.title}» (Διαμοιρασμός, Λήψη PDF, Αγαπημένο, Αντίγραφο, Μετακίνηση)`}
                                      >
                                        <Settings className="w-3.5 h-3.5" />
                                      </button>
                                      {isShowcaseNotebook(nb) && !isAdminUser ? (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            duplicateNotebookInLibrary(nb);
                                          }}
                                          className="p-1.5 rounded-lg bg-white/95 hover:bg-[#234978] text-[#234978] hover:text-white border border-slate-200/80 shadow-2xs transition cursor-pointer"
                                          title={`Αντίγραφο της demo σημείωσης "${nb.title}" στη Βιβλιοθήκη σου`}
                                        >
                                          <Copy className="w-3.5 h-3.5" />
                                        </button>
                                      ) : (
                                        <button
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            deleteNotebookById(nb);
                                          }}
                                          className="p-1.5 rounded-lg bg-white/95 hover:bg-rose-600 text-rose-600 hover:text-white border border-slate-200/80 shadow-2xs transition cursor-pointer"
                                          title={`Διαγραφή σημείωσης "${nb.title}"`}
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                </div>
                                <div className="mt-2 w-full px-2.5 py-1.5 rounded-xl bg-white/95 border border-slate-200/80 shadow-2xs flex flex-col items-center">
                                  {renamingNotebookId === nb.id && renamingNotebookContext === 'grid-below' ? (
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
                                      className="w-full px-2 py-0.5 rounded-lg bg-white text-[#1b2a4a] text-xs font-semibold text-center border border-[#234978] shadow-xs focus:outline-none"
                                    />
                                  ) : (
                                    <span
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        startRenamingNotebook(nb, 'grid-below');
                                      }}
                                      title="Πάτα για μετονομασία σημείωσης"
                                      className="text-xs font-bold text-[#1b2a4a] hover:text-[#234978] hover:underline text-center max-w-full truncate cursor-text"
                                    >
                                      {nb.title}
                                    </span>
                                  )}
                                  <span className="text-[10px] text-slate-500 truncate max-w-full tabular-nums">
                                    {formatLibraryTimestamp(nb.updatedAt, nb.id)} ({nb.pages.length} σελ.)
                                    <span className="ml-1.5 font-semibold text-slate-700">{nbSizeLabel}</span>
                                  </span>
                                </div>

                                {/* Tags & "+ Tag" inline control under each Notebook in Grid View */}
                                <div
                                  className="mt-1 flex items-center justify-center gap-1 flex-wrap w-full"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {(nb.tags || []).slice(0, 4).map((tag) => {
                                    const isMatched = searchMatchMap
                                      .get(nb.id)
                                      ?.matchedTags.includes(tag);
                                    return (
                                      <span
                                        key={tag}
                                        onClick={() => setLibrarySearchQuery(tag)}
                                        className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[5px] text-[10px] font-semibold transition cursor-pointer ${
                                          isMatched
                                            ? 'bg-emerald-500 text-white shadow-2xs'
                                            : 'bg-sky-50 hover:bg-sky-100 text-[#234978] border border-sky-200/80'
                                        }`}
                                        title={`Φιλτράρισμα με ${tag}`}
                                      >
                                        <span>{tag}</span>
                                        {!(isShowcaseNotebook(nb) && !isAdminUser) && (
                                          <button
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              removeTagFromNotebook(nb.id, tag);
                                            }}
                                            className={`ml-0.5 ${
                                              isMatched
                                                ? 'text-white/80 hover:text-white'
                                                : 'text-sky-400 hover:text-rose-600'
                                            } cursor-pointer`}
                                            title={`Αφαίρεση ${tag}`}
                                          >
                                            ×
                                          </button>
                                        )}
                                      </span>
                                    );
                                  })}
                                  {(nb.tags || []).length > 4 && (
                                    <span className="text-[10px] text-slate-400 font-semibold">
                                      +{(nb.tags || []).length - 4}
                                    </span>
                                  )}
                                  {!(isShowcaseNotebook(nb) && !isAdminUser) && (
                                    <button
                                      data-popover-trigger="lib-tags"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setLibraryTagEditorNbId((prev: any) =>
                                          prev === nb.id ? null : nb.id
                                        );
                                        setLibraryTagInputDraft('');
                                      }}
                                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[5px] bg-slate-100 hover:bg-[#234978] text-slate-600 hover:text-white text-[10px] font-semibold transition cursor-pointer"
                                      title="Προσθήκη λέξεων-κλειδιών (Tags) για αναζήτηση"
                                    >
                                      <Tag className="w-2.5 h-2.5" />
                                      <span>+Tag</span>
                                    </button>
                                  )}
                                </div>

                                {searchMatchMap.get(nb.id)?.matchedTextSnippet && (
                                  <span className="mt-0.5 text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-md max-w-[190px] truncate">
                                    🔍 «{searchMatchMap.get(nb.id)?.matchedTextSnippet}»
                                  </span>
                                )}

                                {libraryTagEditorNbId === nb.id && (
                                  <div
                                    data-popover-panel="lib-tags"
                                    onClick={(e) => e.stopPropagation()}
                                    className="mt-1.5 w-48 ipados-liquid-glass bg-[#fdfbf7]/38 backdrop-blur-2xl backdrop-saturate-200 border border-white/85 rounded-2xl shadow-[0_16px_40px_-8px_rgba(0,0,0,0.14),0_4px_16px_-2px_rgba(0,0,0,0.05),inset_0_1px_1px_rgba(255,255,255,0.95)] ring-1 ring-black/5 p-2 space-y-1.5 z-30"
                                  >
                                    <div className="flex items-center gap-1">
                                      <input
                                        type="text"
                                        autoFocus
                                        value={libraryTagInputDraft}
                                        onChange={(e) => setLibraryTagInputDraft(e.target.value)}
                                        onKeyDown={(e) => {
                                          e.stopPropagation();
                                          if (e.key === 'Enter' && libraryTagInputDraft.trim()) {
                                            e.preventDefault();
                                            addTagsToNotebook(nb.id, libraryTagInputDraft);
                                            setLibraryTagInputDraft('');
                                            setLibraryTagEditorNbId(null);
                                          } else if (e.key === 'Escape') {
                                            setLibraryTagEditorNbId(null);
                                          }
                                        }}
                                        placeholder="π.χ. βροχή, νερό..."
                                        className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-800 focus:outline-none focus:border-[#234978]"
                                      />
                                      <button
                                        onClick={() => {
                                          if (libraryTagInputDraft.trim()) {
                                            addTagsToNotebook(nb.id, libraryTagInputDraft);
                                            setLibraryTagInputDraft('');
                                            setLibraryTagEditorNbId(null);
                                          }
                                        }}
                                        className="px-2 py-1 rounded-lg bg-[#234978] text-white text-[10px] font-bold cursor-pointer"
                                      >
                                        OK
                                      </button>
                                    </div>
                                    <button
                                      type="button"
                                      disabled={isAutoTaggingNbId === nb.id}
                                      onClick={() => {
                                        void triggerSmartAutoTagsForNotebook(nb, [], false);
                                        setLibraryTagEditorNbId(null);
                                      }}
                                      className={`w-full flex items-center justify-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-bold disabled:opacity-50 transition cursor-pointer ${
                                        canUseAutoTags
                                          ? 'bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-700'
                                          : 'bg-slate-100/80 hover:bg-slate-200/80 border-slate-200 text-slate-500 opacity-65 hover:opacity-90'
                                      }`}
                                      title={
                                        canUseAutoTags
                                          ? 'Αυτόματη εξαγωγή 3–4 βασικών #tags από τα χειρόγραφα και τις εικόνες της σημείωσης'
                                          : 'Μόνο στο πλάνο ULTRA — Κλικ για πληροφορίες πλάνων'
                                      }
                                    >
                                      <Sparkles className="w-3 h-3" />
                                      <span>
                                        {isAutoTaggingNbId === nb.id
                                          ? 'Ανάλυση σημείωσης...'
                                          : canUseAutoTags
                                          ? '✨ Auto-Tags (Χειρόγραφα & Εικόνες)'
                                          : '🔒 Auto-Tags (ULTRA)'}
                                      </span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>

  );
};
