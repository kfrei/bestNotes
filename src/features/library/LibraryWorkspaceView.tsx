import React, { useCallback, useEffect, useState } from "react";
import { ACIDS_NOTEBOOK_ID, BASES_NOTEBOOK_ID, CELL_BIOLOGY_NOTEBOOK_ID, CONDUCTORS_CURRENT_NOTEBOOK_ID, DAVINCI_NOTEBOOK_ID, EINSTEIN_NOTEBOOK_ID, ELECTRICAL_RESISTANCE_NOTEBOOK_ID, ELECTRIC_CIRCUIT_NOTEBOOK_ID, PHOTOSYNTHESIS_NOTEBOOK_ID, VOLCANO_NOTEBOOK_ID, WATER_CHEMISTRY_NOTEBOOK_ID, WATER_PHASES_NOTEBOOK_ID, WATER_PHASE_CHANGES_NOTEBOOK_ID, WEIGHT_NOTEBOOK_ID } from "../../data/seedIds";
import { ArrowUpDown, Check, ChevronDown, ChevronRight, Copy, Download, Eye, FileText, Folder, FolderInput, FolderPlus, Globe, Home, LayoutGrid, Link2, List, PanelLeft, PanelLeftClose, Pen, Play, Plus, RefreshCw, RotateCcw, Search, Settings, Share2, Sparkles, Star, Tag, Trash2, Upload, X } from "lucide-react";
import { buildShowcaseShareUrl, copyShareUrlToClipboard } from "../share/deepLinkSharing";
import {
  LIVE_PDF_LIBRARY_FOLDER_KEY,
  isNotebookPublishedAsLivePdf,
} from "../livePdf/livePdfCloudService";
import { resolveNotebookTutorialVideo } from "../tutorials/tutorialVideosCatalog";
import { CustomFolderMeta, Notebook, getEffectivePaperColor, getPageLogicalHeight, getPageLogicalWidth, getPaperRuleColors } from "../../types/note";
import { DEFAULT_SHOWCASE_FOLDER_COLOR, DEFAULT_SHOWCASE_FOLDER_ICON, DEFAULT_SHOWCASE_FOLDER_NAME, FIRESTORE_SINGLE_DOC_LIMIT, SHOWCASE_ID_PREFIX, buildPersonalCopyFromShowcase, buildShowcaseCloneFromNotebook, clearNotebookWrittenChunksCache, getMonotonicIsoTimestamp, getNotebookContentScore, isExactShowcaseRootFolder, isShowcaseFolderPath, isShowcaseNotebook, saveCachedPublicShowcaseMeta, saveNotebooksToIndexedDB, saveNotebooksToLocalAndIdb, saveShowcaseMetaToFirestore, saveUserEditedSessionIds, serializeNotebookForFirestore, sessionDeletedNotebookIds, sessionRestoredNotebookIds, softDeleteShowcaseNotebookInFirestore } from "../../services/storage";
import type { PublicShowcaseMeta } from "../../services/storage";
import { FolderEditModal, LibraryDeleteModal, RecentlyOpenedStrip } from "./";
import { LibraryAmbientArcDial } from "../../components/LibraryAmbientArcDial";
import { LibraryFolderTreeSidebar } from "./components/LibraryFolderTreeSidebar";
import { TutorialVideosStrip } from "./components/TutorialVideosStrip";
import { VideoBookmarkBadge } from "./components/VideoBookmarkBadge";
import { LivePdfBookmarkBadge } from "./components/LivePdfBookmarkBadge";
import { LibraryNoteMiniThumb } from "../../components/LibraryNoteMiniThumb";
import { PageHeatSimsThumbCanvas } from "../../components/PageHeatSimsThumbCanvas";
import { buildLibraryFilterChips, formatRecentRelativeLabel } from "../../utils/libraryUiHelpers";
import { computeNotebookSizeBytes } from "../../utils/notebookStorageSize";
import { computeResistorOrSpringPoints } from "../../utils/geometry/resistorAndSpringThumbPoints";
import { matchesGreekSmartQuery, matchesNotebookSmartSearch } from "../../utils/search/greekSmartNotebookSearch";
import { loadFirebase } from "../../services/firebaseLazy";
import { loadRawPdfFromIndexedDB, saveRawPdfToIndexedDB } from "../../utils/lazyPdfAndDrive";
import { trackFileCreation } from "../admin";

export interface LibraryWorkspaceViewCtx {
  notebooks: Notebook[];
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
  notebooksRef: React.MutableRefObject<Notebook[]>;
  [key: string]: any;
}

export const LibraryWorkspaceView: React.FC<{ ctx: LibraryWorkspaceViewCtx }> = ({ ctx }) => {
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

  // Isolated UI-only Library states (0 App() re-renders on hover, search typing, filter chips, modals, or drop zone!)
  const [isLibraryDropZoneActive, setIsLibraryDropZoneActive] = useState(false);
  const [librarySearchQuery, setLibrarySearchQuery] = useState<string>("");
  const [activeLibrarySubjectFilter, setActiveLibrarySubjectFilter] = useState<string>("all");
  useEffect(() => {
    setActiveLibrarySubjectFilter("all");
  }, [activeLibraryFolder]);
  const [editingFolderModal, setEditingFolderModal] = useState<{
    mode?: "create" | "edit";
    originalPath: string;
    name: string;
    parentPath: string;
    color: string;
    icon: string;
    favorite: boolean;
    showMoveTree?: boolean;
    showCopyTree?: boolean;
  } | null>(null);
  const [isCreatingFolder, setIsCreatingFolder] = useState<boolean>(false);
  const [newFolderNameInput, setNewFolderNameInput] = useState<string>("");
  const [pendingDeleteNotebook, setPendingDeleteNotebook] = useState<Notebook | null>(null);
  const [libraryTagInputDraft, setLibraryTagInputDraft] = useState<string>("");
  const [showRecycleBinBar, setShowRecycleBinBar] = useState<boolean>(false);

  // Keyboard shortcut: pressing `x` / `χ` inside any open folder navigates up one level until root Βιβλιοθήκη
  useEffect(() => {
    if (!activeLibraryFolder) return;
    const handleLibraryParentFolderShortcut = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (editingFolderModal || isCreatingFolder || pendingDeleteNotebook || renamingNotebookId) {
        return;
      }
      const keyLower = (e.key || '').toLowerCase();
      if (keyLower !== 'x' && keyLower !== 'χ' && e.code !== 'KeyX') return;
      e.preventDefault();
      if (activeLibraryFolder === LIVE_PDF_LIBRARY_FOLDER_KEY) {
        navigateToLibraryFolder(null, true);
        return;
      }
      const parts = String(activeLibraryFolder)
        .split('/')
        .map((s: string) => s.trim())
        .filter(Boolean);
      const parentFolder = parts.length > 1 ? parts.slice(0, -1).join('/') : null;
      navigateToLibraryFolder(parentFolder, true);
    };
    window.addEventListener('keydown', handleLibraryParentFolderShortcut);
    return () => {
      window.removeEventListener('keydown', handleLibraryParentFolderShortcut);
    };
  }, [
    activeLibraryFolder,
    editingFolderModal,
    isCreatingFolder,
    pendingDeleteNotebook,
    renamingNotebookId,
    navigateToLibraryFolder,
  ]);
  const [libraryThumbHoverPreview, setLibraryThumbHoverPreview] = useState<{
    nbId: string;
    anchorRight: number;
    anchorTop: number;
  } | null>(null);
  const handleLibraryThumbPointerEnter = useCallback(
    (e: React.PointerEvent<HTMLElement>, nbId: string) => {
      if (e.pointerType !== "mouse" || draggingLibraryNbId) return;
      const rect = e.currentTarget.getBoundingClientRect();
      setLibraryThumbHoverPreview({
        nbId,
        anchorRight: rect.right,
        anchorTop: rect.top,
      });
    },
    [draggingLibraryNbId]
  );
  const clearLibraryThumbHoverPreview = useCallback((nbId?: string) => {
    setLibraryThumbHoverPreview((prev) =>
      !prev ? null : !nbId || prev.nbId === nbId ? null : prev
    );
  }, []);

  return (
        <div
          className="relative flex-1 flex min-h-0 overflow-hidden bg-[#f8f7f4]"
          style={{
            backgroundImage: 'radial-gradient(rgba(100, 116, 139, 0.16) 1px, transparent 1px)',
            backgroundSize: '20px 20px',
          }}
        >
            {(() => {
              const normalizeFolderPath = (rawPath: string) =>
                rawPath
                  .split('/')
                  .map((s) => s.trim())
                  .filter(Boolean)
                  .join('/');

              const isLivePdfCollectionActive =
                activeLibraryFolder === LIVE_PDF_LIBRARY_FOLDER_KEY;
              const currentFolderPath = isLivePdfCollectionActive
                ? ''
                : normalizeFolderPath(activeLibraryFolder || '');

              // Build unified hierarchical folder map from customFolders + notebooks (supports folders inside folders!)
              const folderMap = new Map<
                string,
                {
                  path: string;
                  name: string;
                  parentPath: string;
                  updatedAt: string;
                  count: number;
                  subfolderCount: number;
                  totalBytes: number;
                  color?: string;
                  icon?: string;
                  favorite?: boolean;
                }
              >();

              const ensureFolderHierarchy = (
                rawPath: string,
                updatedAtIso?: string,
                leafMeta?: CustomFolderMeta
              ) => {
                const norm = normalizeFolderPath(rawPath);
                if (!norm) return;
                const parts = norm.split('/');
                let acc = '';
                for (let i = 0; i < parts.length; i++) {
                  const seg = parts[i];
                  const parentPath = acc;
                  acc = acc ? `${acc}/${seg}` : seg;
                  const isLeaf = i === parts.length - 1;
                  const existing = folderMap.get(acc);
                  const ts = updatedAtIso || new Date().toISOString();
                  if (!existing) {
                    folderMap.set(acc, {
                      path: acc,
                      name: seg,
                      parentPath,
                      updatedAt: ts,
                      count: 0,
                      subfolderCount: 0,
                      totalBytes: 0,
                      color: isLeaf ? leafMeta?.color : undefined,
                      icon: isLeaf ? leafMeta?.icon : undefined,
                      favorite: isLeaf ? Boolean(leafMeta?.favorite) : false,
                    });
                  } else {
                    if (ts > existing.updatedAt) {
                      existing.updatedAt = ts;
                    }
                    if (isLeaf && leafMeta) {
                      if (leafMeta.color) existing.color = leafMeta.color;
                      if (leafMeta.icon) existing.icon = leafMeta.icon;
                      if (leafMeta.favorite !== undefined) {
                        existing.favorite = Boolean(leafMeta.favorite);
                      }
                    }
                  }
                }
              };

              for (const nb of notebooks) {
                if (nb.folderStyles && typeof nb.folderStyles === 'object') {
                  for (const [stPath, stMeta] of Object.entries(nb.folderStyles)) {
                    if (stPath && stMeta) {
                      ensureFolderHierarchy(stPath, stMeta.updatedAt || nb.updatedAt, {
                        name: stPath,
                        updatedAt: stMeta.updatedAt || nb.updatedAt || '',
                        color: stMeta.color,
                        icon: stMeta.icon,
                        favorite: stMeta.favorite,
                      });
                    }
                  }
                }
              }
              for (const cf of customFolders) {
                if (cf.deleted) continue;
                ensureFolderHierarchy(cf.name, cf.updatedAt, cf);
              }
              // Always ensure the Public Showcase folder (`Σημειώσεις` or Admin's renamed name)
              // is present with Admin's live color & icon for Guests, Users, and Admin!
              const hasShowcaseNotes = notebooks.some((n) => isShowcaseNotebook(n));
              if (publicShowcaseMeta || hasShowcaseNotes) {
                const scName = publicShowcaseMeta?.folderName || DEFAULT_SHOWCASE_FOLDER_NAME;
                ensureFolderHierarchy(
                  scName,
                  publicShowcaseMeta?.updatedAt || new Date().toISOString(),
                  {
                    name: scName,
                    updatedAt: publicShowcaseMeta?.updatedAt || new Date().toISOString(),
                    color: publicShowcaseMeta?.folderColor || DEFAULT_SHOWCASE_FOLDER_COLOR,
                    icon: publicShowcaseMeta?.folderIcon || DEFAULT_SHOWCASE_FOLDER_ICON,
                    favorite: false,
                  }
                );
              }
              for (const nb of notebooks) {
                const fPath = normalizeFolderPath(nb.folder || '');
                if (fPath) {
                  ensureFolderHierarchy(fPath, nb.updatedAt);
                  const nbBytes = getNotebookSizeBytes(nb);
                  const parts = fPath.split('/');
                  let acc = '';
                  for (const seg of parts) {
                    acc = acc ? `${acc}/${seg}` : seg;
                    const existing = folderMap.get(acc);
                    if (existing) {
                      existing.count += 1;
                      existing.totalBytes += nbBytes;
                      if (nb.updatedAt && nb.updatedAt > existing.updatedAt) {
                        existing.updatedAt = nb.updatedAt;
                      }
                    }
                  }
                }
              }

              for (const fEntry of folderMap.values()) {
                if (fEntry.parentPath) {
                  const parentEntry = folderMap.get(fEntry.parentPath);
                  if (parentEntry) parentEntry.subfolderCount += 1;
                }
              }

              const query = librarySearchQuery.trim();
              const totalFavoritesCount =
                Array.from(folderMap.values()).filter((f) => f.favorite).length +
                notebooks.filter((nb) => nb.favorite).length;
              const totalLivePdfCount = notebooks.filter((nb) =>
                isNotebookPublishedAsLivePdf(nb)
              ).length;

              // Collect all unique tags across notebooks (filtered by active folder or its subfolders if inside one)
              const allLibraryTags = Array.from(
                new Set(
                  notebooks
                    .filter((nb) => {
                      const nbF = normalizeFolderPath(nb.folder || '');
                      return (
                        !currentFolderPath ||
                        nbF === currentFolderPath ||
                        nbF.startsWith(`${currentFolderPath}/`)
                      );
                    })
                    .flatMap((nb) => [
                      ...(nb.tags || []),
                      ...nb.pages.flatMap((p) => p.tags || []),
                    ])
                    .map((t) => t.trim())
                    .filter(Boolean)
                )
              );

              // Collect filter chips (subjects + explicit #tags) across notebooks in the current Library scope
              const scopeNotebooksForChips = notebooks.filter((nb) => {
                if (isLivePdfCollectionActive && !isNotebookPublishedAsLivePdf(nb)) return false;
                if (showLibraryFavoritesOnly && !nb.favorite) return false;
                if (isLivePdfCollectionActive || !currentFolderPath) return true;
                const nbF = normalizeFolderPath(nb.folder || '');
                return nbF === currentFolderPath || nbF.startsWith(`${currentFolderPath}/`);
              });
              const { chips: libraryFilterChips, noteChipKeys: libraryNoteChipKeys } =
                buildLibraryFilterChips(scopeNotebooksForChips);
              const effSubjectFilter =
                activeLibrarySubjectFilter !== 'all' &&
                libraryFilterChips.some((c) => c.key === activeLibrarySubjectFilter)
                  ? activeLibrarySubjectFilter
                  : 'all';

              // Filter & Sort Folders (shows direct child folders of currentFolderPath, or matching folders when searching / filtering by Favorites)
              const visibleFolders = Array.from(folderMap.values())
                .filter((f) => {
                  if (isLivePdfCollectionActive) {
                    return false;
                  }
                  if (effSubjectFilter !== 'all' && currentFolderPath === '' && !query) {
                    return false;
                  }
                  if (showLibraryFavoritesOnly) {
                    if (!f.favorite) return false;
                    if (
                      currentFolderPath &&
                      f.parentPath !== currentFolderPath &&
                      !f.path.startsWith(`${currentFolderPath}/`)
                    ) {
                      return false;
                    }
                    return query ? matchesGreekSmartQuery(f.name, query) : true;
                  }
                  if (query) {
                    return (
                      (!currentFolderPath || f.path.startsWith(`${currentFolderPath}/`)) &&
                      matchesGreekSmartQuery(f.name, query)
                    );
                  }
                  return f.parentPath === currentFolderPath;
                })
                .sort((a, b) => {
                  const dir = librarySortAsc ? 1 : -1;
                  return librarySortBy === 'alpha'
                    ? dir * a.name.localeCompare(b.name, 'el')
                    : librarySortBy === 'size'
                    ? dir * ((a.totalBytes || 0) - (b.totalBytes || 0))
                    : dir * (new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime());
                });

              const searchMatchMap = new Map<
                string,
                { matchedTags: string[]; matchedTextSnippet?: string }
              >();

              // Filter & Sort Notes (Greek Smart Search: accent/case/inflection-insensitive across title, folder, #tags & page texts)
              const visibleNotebooks = notebooks
                .filter((nb) => {
                  if (isLivePdfCollectionActive && !isNotebookPublishedAsLivePdf(nb)) {
                    return false;
                  }
                  if (showLibraryFavoritesOnly && !nb.favorite) {
                    return false;
                  }
                  if (
                    effSubjectFilter !== 'all' &&
                    !libraryNoteChipKeys.get(nb.id)?.has(effSubjectFilter)
                  ) {
                    return false;
                  }
                  const nbF = normalizeFolderPath(nb.folder || '');
                  if (!showLibraryFavoritesOnly && !isLivePdfCollectionActive) {
                    if (currentFolderPath !== '' && nbF !== currentFolderPath) {
                      if ((!query && effSubjectFilter === 'all') || !nbF.startsWith(`${currentFolderPath}/`)) {
                        return false;
                      }
                    }
                    if (currentFolderPath === '' && !query && effSubjectFilter === 'all' && nbF !== '') {
                      return false;
                    }
                  } else if (
                    currentFolderPath !== '' &&
                    nbF !== currentFolderPath &&
                    !nbF.startsWith(`${currentFolderPath}/`)
                  ) {
                    return false;
                  }
                  if (query) {
                    const res = matchesNotebookSmartSearch(nb, query);
                    if (res.matched) {
                      searchMatchMap.set(nb.id, {
                        matchedTags: res.matchedTags,
                        matchedTextSnippet: res.matchedTextSnippet,
                      });
                    }
                    return res.matched;
                  }
                  return true;
                })
                .sort((a, b) => {
                  const dir = librarySortAsc ? 1 : -1;
                  return librarySortBy === 'alpha'
                    ? dir * a.title.localeCompare(b.title, 'el')
                    : librarySortBy === 'size'
                    ? dir * (getNotebookSizeBytes(a) - getNotebookSizeBytes(b))
                    : dir *
                      (new Date(a.updatedAt || 0).getTime() -
                        new Date(b.updatedAt || 0).getTime());
                });

              const isPendingSignedInAuth = !isAuthResolved && Boolean(initialAuthUid);
              const isEffectiveSignedIn = Boolean(currentUser || isPendingSignedInAuth);

              const recentlyOpenedNotebooks =
                currentFolderPath === '' &&
                !isLivePdfCollectionActive &&
                !query &&
                !showLibraryFavoritesOnly &&
                effSubjectFilter === 'all' &&
                notebooks.length > 0
                  ? notebooks
                      .filter((nb) => {
                        // Never show empty placeholder blank notebook in Recently Opened
                        if (nb.id === 'nb-blank-1' && getNotebookContentScore(nb) === 0) {
                          return false;
                        }
                        // Guests only see notebooks they actually opened during this session (starts 100% empty)
                        if (!isEffectiveSignedIn) {
                          return Boolean(recentOpenedAtMap[nb.id]);
                        }
                        // Public showcase demo notebooks appear in Recently Opened ONLY if the user actually opened them
                        if (isShowcaseNotebook(nb)) {
                          return Boolean(recentOpenedAtMap[nb.id]);
                        }
                        return true;
                      })
                      .sort((a, b) => {
                        const aMs = Math.max(
                          recentOpenedAtMap[a.id] || 0,
                          isShowcaseNotebook(a) ? 0 : new Date(a.updatedAt || 0).getTime() || 0
                        );
                        const bMs = Math.max(
                          recentOpenedAtMap[b.id] || 0,
                          isShowcaseNotebook(b) ? 0 : new Date(b.updatedAt || 0).getTime() || 0
                        );
                        return bMs - aMs;
                      })
                      .slice(0, 8)
                  : [];

              const hasValidNotebooks = notebooks.some(
                (n) => !(n.id === 'nb-blank-1' && getNotebookContentScore(n) === 0)
              );
              const isLibraryDataLoading = Boolean(
                isEffectiveSignedIn && !isIndexedDbLoaded && !hasValidNotebooks
              );
              const isRecentStripHydrating = Boolean(
                isEffectiveSignedIn && (!isAuthResolved || !isIndexedDbLoaded)
              );
              const personalNotebooksLoadedCount = notebooks.filter(
                (n) =>
                  !isShowcaseNotebook(n) &&
                  !(n.id === 'nb-blank-1' && getNotebookContentScore(n) === 0)
              ).length;
              const cachedRecentTopIds = Object.entries(recentOpenedAtMap)
                .sort((a, b) => Number(b[1] || 0) - Number(a[1] || 0))
                .slice(0, 6)
                .map(([id]) => id);
              const loadedNotebookIdSet = new Set(notebooks.map((n) => n.id));
              const hasAllCachedTopRecentsLoaded =
                cachedRecentTopIds.length > 0
                  ? cachedRecentTopIds.every((id) => loadedNotebookIdSet.has(id))
                  : personalNotebooksLoadedCount >= 5;
              const shouldShowRecentLoadingSkeleton =
                currentFolderPath === '' &&
                !isLivePdfCollectionActive &&
                !query &&
                !showLibraryFavoritesOnly &&
                effSubjectFilter === 'all' &&
                isRecentStripHydrating &&
                (recentlyOpenedNotebooks.length === 0 ||
                  personalNotebooksLoadedCount === 0 ||
                  !hasAllCachedTopRecentsLoaded);

              const totalVisibleBytes = visibleNotebooks.reduce(
                (acc, nb) => acc + getNotebookSizeBytes(nb),
                0
              );

              const formatLibraryTimestampParts = (isoStr?: string, fallbackId?: string) => {
                let d = isoStr ? new Date(isoStr) : null;
                if (!d || Number.isNaN(d.getTime())) {
                  const idMatch = fallbackId?.match(/(\d{12,14})/);
                  d = idMatch ? new Date(Number(idMatch[1])) : new Date();
                }
                const dd = String(d.getDate()).padStart(2, '0');
                const mm = String(d.getMonth() + 1).padStart(2, '0');
                const yyyy = d.getFullYear();
                const hh = String(d.getHours()).padStart(2, '0');
                const min = String(d.getMinutes()).padStart(2, '0');
                return {
                  datePart: `${dd}/${mm}/${yyyy}`,
                  timePart: `${hh}:${min}`,
                };
              };

              const formatLibraryTimestamp = (isoStr?: string, fallbackId?: string) => {
                const { datePart, timePart } = formatLibraryTimestampParts(isoStr, fallbackId);
                return `${datePart}, ${timePart}`;
              };

              const openNotebookDirectly = (nb: Notebook) => {
                if (Date.now() - lastLibraryDragEndAtRef.current < 350) return;
                clearLibraryThumbHoverPreview();
                if (activeNotebookId && activeNotebookId !== nb.id) {
                  pauseAndReleaseSimulations({ targetNotebookId: activeNotebookId, closingTab: false });
                }
                // For non-admins opening a showcase demo notebook fresh from the Library,
                // ALWAYS restore from the authoritative master snapshot so no prior edits persist!
                if (!isAdminUser && isShowcaseNotebook(nb) && !openNotebookIds.includes(nb.id)) {
                  restoreShowcaseNotebookToMaster(nb.id);
                }
                recordNotebookOpened(nb.id);
                if (!openNotebookIds.includes(nb.id)) setOpenNotebookIds((p: any) => [...p, nb.id]);
                setActiveNotebookId(nb.id);
                setActivePageIndex(0);
                activeDrawingPageIndexRef.current = 0;
                panRef.current = { x: 0, y: 0 };
                setPan({ x: 0, y: 0 });
                setViewMode('editor');
              };

              const toggleFolderFavorite = (targetPath: string) => {
                const normPath = normalizeFolderPath(targetPath);
                if (!normPath) return;
                if (!isAdminUser && isShowcaseFolderPath(normPath, showcaseFolderName)) {
                  return;
                }
                const nowIso = new Date().toISOString();
                const existingEntry = folderMap.get(normPath);
                const nextFav = !existingEntry?.favorite;
                const foundInCustom = customFolders.some(
                  (cf: any) => normalizeFolderPath(cf.name) === normPath
                );
                const nextCustom = foundInCustom
                  ? customFolders.map((cf: any) =>
                      normalizeFolderPath(cf.name) === normPath
                        ? { ...cf, favorite: nextFav, updatedAt: nowIso }
                        : cf
                    )
                  : [
                      {
                        name: normPath,
                        updatedAt: nowIso,
                        color: existingEntry?.color,
                        icon: existingEntry?.icon,
                        favorite: nextFav,
                      },
                      ...customFolders,
                    ];
                commitUserFoldersChange(nextCustom);
                setIsDirty(true);
                setSyncStatus('dirty');
                showToast(
                  nextFav
                    ? `⭐ Ο φάκελος «${existingEntry?.name || normPath}» προστέθηκε στα Αγαπημένα!`
                    : `Αφαιρέθηκε ο φάκελος «${existingEntry?.name || normPath}» από τα Αγαπημένα.`
                );
              };

              const toggleNotebookFavorite = (nb: Notebook) => {
                if (isShowcaseNotebook(nb) && !isAdminUser) {
                  showToast('🔒 Κάνε «Αντίγραφο» πρώτα για να αποθηκεύσεις τη σημείωση στα Αγαπημένα σου.');
                  return;
                }
                const nextFav = !nb.favorite;
                const nowIso = getMonotonicIsoTimestamp(
                  nb.updatedAt,
                  remoteUpdatedAtMapRef.current.get(nb.id)
                );
                const updatedNb: Notebook = { ...nb, favorite: nextFav, updatedAt: nowIso };
                userEditedInSessionRef.current.add(nb.id);
                saveUserEditedSessionIds(userEditedInSessionRef.current);
                setNotebooks((prev) =>
                  prev.map((item) => (item.id === nb.id ? updatedNb : item))
                );
                if (currentUser) {
                  pushNotebookToCloudTracked(currentUser.uid, updatedNb);
                }
                setIsDirty(true);
                setSyncStatus('dirty');
                showToast(
                  nextFav
                    ? `⭐ Η σημείωση «${nb.title}» προστέθηκε στα Αγαπημένα!`
                    : `Αφαιρέθηκε η σημείωση «${nb.title}» από τα Αγαπημένα.`
                );
              };

              const duplicateNotebookInLibrary = (nb: Notebook, targetFolderOverride?: string) => {
                const sourceIsShowcase = isShowcaseNotebook(nb);
                const curFolder = normalizeFolderPath(nb.folder || '');
                const hasExplicitTarget = targetFolderOverride !== undefined;
                const requestedFolder = hasExplicitTarget
                  ? normalizeFolderPath(targetFolderOverride)
                  : curFolder;
                const isSameFolderCopy = !hasExplicitTarget || requestedFolder === curFolder;

                // Non-admin duplicating a showcase demo notebook -> creates a personal user-owned copy in chosen personal folder (or Root)!
                if (sourceIsShowcase && !isAdminUser) {
                  const safeDestFolder = isShowcaseFolderPath(requestedFolder, showcaseFolderName)
                    ? ''
                    : hasExplicitTarget
                    ? requestedFolder
                    : '';
                  const masterNb = showcaseMasterNotebooksRef.current.get(nb.id) || nb;
                  if (!checkFileAndStorageOrOpenModal(1, computeNotebookSizeBytes(masterNb))) {
                    return;
                  }
                  const nowIso = new Date().toISOString();
                  const personalCopy: Notebook = {
                    ...buildPersonalCopyFromShowcase(masterNb, nowIso),
                    folder: safeDestFolder,
                  };
                  userEditedInSessionRef.current.add(personalCopy.id);
                  saveUserEditedSessionIds(userEditedInSessionRef.current);
                  trackFileCreation(currentUser);
                  setNotebooks((prev) => [personalCopy, ...prev]);
                  if (currentUser) {
                    pushNotebookToCloudTracked(currentUser.uid, personalCopy);
                  }
                  setIsDirty(true);
                  setSyncStatus('dirty');
                  const destLabel = safeDestFolder ? `στον φάκελο «${safeDestFolder}»` : 'στη Βιβλιοθήκη σου';
                  showToast(
                    `📋 Δημιουργήθηκε προσωπικό αντίγραφο «${personalCopy.title}» ${destLabel}!`
                  );
                  return;
                }

                // Admin copying ANY notebook into the showcase folder -> publishes a new public showcase demo notebook!
                if (isAdminUser && isShowcaseFolderPath(requestedFolder, showcaseFolderName)) {
                  const nowIso = new Date().toISOString();
                  const newShowcaseId = `${SHOWCASE_ID_PREFIX}${Date.now()}-${Math.random()
                    .toString(36)
                    .slice(2, 6)}`;
                  const clonedPages = structuredClone(nb.pages).map((p, idx) => ({
                    ...p,
                    id: `page-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
                  }));
                  const newShowcaseNb: Notebook = {
                    ...buildShowcaseCloneFromNotebook(
                      nb,
                      newShowcaseId,
                      requestedFolder || showcaseFolderName,
                      nowIso
                    ),
                    title: isSameFolderCopy ? `${nb.title}-Copy` : nb.title,
                    pages: clonedPages,
                  };
                  userEditedInSessionRef.current.add(newShowcaseNb.id);
                  saveUserEditedSessionIds(userEditedInSessionRef.current);
                  showcaseMasterNotebooksRef.current.set(
                    newShowcaseNb.id,
                    structuredClone(newShowcaseNb)
                  );
                  setNotebooks((prev) => {
                    const idx = prev.findIndex((item) => item.id === nb.id);
                    if (idx === -1) return [newShowcaseNb, ...prev];
                    const next = [...prev];
                    next.splice(idx + 1, 0, newShowcaseNb);
                    return next;
                  });
                  if (currentUser) {
                    pushNotebookToCloudTracked(currentUser.uid, newShowcaseNb);
                  }
                  setIsDirty(true);
                  setSyncStatus('dirty');
                  showToast(
                    `🌐 Αντιγράφηκε στον δημόσιο φάκελο «${requestedFolder || showcaseFolderName}»: «${newShowcaseNb.title}»!`
                  );
                  return;
                }

                const destFolder =
                  !isAdminUser && isShowcaseFolderPath(requestedFolder, showcaseFolderName)
                    ? ''
                    : requestedFolder;

                if (!checkFileAndStorageOrOpenModal(1, computeNotebookSizeBytes(nb))) {
                  return;
                }
                const newId = `nb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
                const origTime = nb.updatedAt ? new Date(nb.updatedAt).getTime() : Date.now();
                const adjacentIso = isSameFolderCopy
                  ? new Date(
                      Number.isFinite(origTime) && origTime > 1000 ? origTime - 1 : Date.now()
                    ).toISOString()
                  : new Date().toISOString();
                const clonedPages = structuredClone(nb.pages).map((p, idx) => ({
                  ...p,
                  id: `page-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
                }));
                const newNb: Notebook = {
                  ...structuredClone(nb),
                  id: newId,
                  isShowcase: undefined,
                  folder: destFolder,
                  title: isSameFolderCopy ? `${nb.title}-Copy` : nb.title,
                  updatedAt: adjacentIso,
                  pages: clonedPages,
                };
                if (currentUser) {
                  void loadRawPdfFromIndexedDB(nb.id).then((buf) => {
                    if (buf) {
                      void saveRawPdfToIndexedDB(newId, buf.slice(0));
                    }
                  });
                }
                userEditedInSessionRef.current.add(newId);
                trackFileCreation(currentUser);
                setNotebooks((prev) => {
                  const idx = prev.findIndex((item) => item.id === nb.id);
                  if (idx === -1) return [newNb, ...prev];
                  const next = [...prev];
                  next.splice(idx + 1, 0, newNb);
                  return next;
                });
                if (currentUser) {
                  pushNotebookToCloudTracked(currentUser.uid, newNb);
                }
                setIsDirty(true);
                setSyncStatus('dirty');
                const destLabel = destFolder ? ` στον φάκελο «${destFolder}»` : '';
                showToast(`📋 Δημιουργήθηκε αντίγραφο «${newNb.title}»${destLabel}!`);
              };

              const openFolderEditorModal = (folder: {
                path: string;
                name: string;
                parentPath: string;
                color?: string;
                icon?: string;
                favorite?: boolean;
              }) => {
                if (!isAdminUser && isShowcaseFolderPath(folder.path, showcaseFolderName)) {
                  showToast('🔒 Ο φάκελος Demo μπορεί να επεξεργαστεί μόνο από τον Διαχειριστή.');
                  return;
                }
                setEditingFolderModal({
                  originalPath: folder.path,
                  name: folder.name,
                  parentPath: folder.parentPath,
                  color: folder.color || '#f59e0b',
                  icon: folder.icon || 'folder',
                  favorite: Boolean(folder.favorite),
                });
              };

              const saveOrMoveFolderHierarchy = (
                originalPath: string,
                newLeafName: string,
                newParentPath: string,
                nextColor?: string,
                nextIcon?: string,
                nextFav?: boolean
              ) => {
                const normOrig = normalizeFolderPath(originalPath);
                if (!normOrig) {
                  // Create-folder mode from FolderEditModal ("Δημιουργία Φακέλου")
                  const rawInput =
                    newLeafName.trim().replace(/^\/+|\/+$/g, '') ||
                    `Νέος Φάκελος ${customFolders.filter((f: any) => !f.deleted).length + 1}`;
                  const subNames = rawInput
                    .split(',')
                    .map((s) => normalizeFolderPath(s.replace(/\//g, '-')))
                    .filter(Boolean);
                  const namesToCreate =
                    subNames.length > 0 ? subNames : [normalizeFolderPath(rawInput.replace(/\//g, '-'))];
                  const cleanParent = normalizeFolderPath(newParentPath);
                  const nowIso = new Date().toISOString();
                  const createdPaths = namesToCreate.map((n) =>
                    cleanParent ? `${cleanParent}/${n}` : n
                  );
                  if (
                    !isAdminUser &&
                    createdPaths.some((p) => isShowcaseFolderPath(p, showcaseFolderName))
                  ) {
                    showToast(
                      '🔒 Δεν επιτρέπεται η δημιουργία φακέλου μέσα ή με το όνομα του φακέλου Demo.'
                    );
                    return;
                  }
                  const nextCustom: CustomFolderMeta[] = [
                    ...createdPaths.map((p) => ({
                      name: p,
                      color: nextColor || '#f59e0b',
                      icon: nextIcon || 'folder',
                      favorite: Boolean(nextFav),
                      deleted: false,
                      updatedAt: nowIso,
                    })),
                    ...customFolders.filter(
                      (f: any) => !createdPaths.includes(normalizeFolderPath(f.name))
                    ),
                  ];
                  commitUserFoldersChange(nextCustom);
                  showToast(
                    createdPaths.length > 1
                      ? `📁 Δημιουργήθηκαν οι φάκελοι: ${namesToCreate.join(', ')}!`
                      : `📁 Δημιουργήθηκε ο φάκελος "${createdPaths[0]}"!`
                  );
                  return;
                }
                const editingShowcaseRoot = isExactShowcaseRootFolder(normOrig, showcaseFolderName);
                const editingInsideShowcase = isShowcaseFolderPath(normOrig, showcaseFolderName);
                if (!isAdminUser && editingInsideShowcase) {
                  showToast('🔒 Ο φάκελος Demo μπορεί να επεξεργαστεί μόνο από τον Διαχειριστή.');
                  return;
                }
                const cleanLeaf =
                  newLeafName.trim().replace(/^\/+|\/+$/g, '').replace(/\//g, '-') ||
                  normOrig.split('/').slice(-1)[0] ||
                  'Φάκελος';
                const cleanParent = editingShowcaseRoot ? '' : normalizeFolderPath(newParentPath);
                if (cleanParent === normOrig || cleanParent.startsWith(`${normOrig}/`)) {
                  showToast('⚠️ Δεν μπορείς να μετακινήσεις έναν φάκελο μέσα στον εαυτό του!');
                  return;
                }
                const newFullPath = cleanParent ? `${cleanParent}/${cleanLeaf}` : cleanLeaf;
                if (!isAdminUser && isShowcaseFolderPath(newFullPath, showcaseFolderName)) {
                  showToast('🔒 Δεν επιτρέπεται η μετακίνηση ή μετονομασία φακέλου μέσα στον φάκελο Demo.');
                  return;
                }
                const nowIso = new Date().toISOString();

                // Admin editing the Public Showcase root folder -> update `public_showcase_meta/config`
                // so EVERY Guest & signed-in user sees the new folder name, color & icon automatically!
                if (isAdminUser && editingShowcaseRoot) {
                  const nextMeta: PublicShowcaseMeta = {
                    id: 'config',
                    folderName: newFullPath,
                    folderColor:
                      nextColor ?? publicShowcaseMeta?.folderColor ?? DEFAULT_SHOWCASE_FOLDER_COLOR,
                    folderIcon:
                      nextIcon ?? publicShowcaseMeta?.folderIcon ?? DEFAULT_SHOWCASE_FOLDER_ICON,
                    seeded: publicShowcaseMeta?.seeded ?? true,
                    seededAt: publicShowcaseMeta?.seededAt,
                    updatedAt: nowIso,
                    deviceId: deviceIdRef.current,
                  };
                  saveCachedPublicShowcaseMeta(nextMeta);
                  setPublicShowcaseMeta(nextMeta);
                  showcaseFolderNameRef.current = newFullPath;
                  void saveShowcaseMetaToFirestore(nextMeta).catch((err) => {
                    console.error('[Showcase] Failed to save showcase folder meta:', err);
                  });

                  // Compute renamed showcase notebooks synchronously from notebooksRef.current
                  // (never populate side-effect arrays inside setNotebooks(prev => ...) in React 19!)
                  const updatedShowcaseById = new Map<string, Notebook>();
                  const renamedShowcaseNbs: Notebook[] = [];
                  for (const nb of notebooksRef.current) {
                    if (!isShowcaseNotebook(nb)) continue;
                    const nbF = normalizeFolderPath(nb.folder || '');
                    const nextNbFolder = nbF.startsWith(`${normOrig}/`)
                      ? `${newFullPath}${nbF.slice(normOrig.length)}`
                      : newFullPath;
                    const updatedNb: Notebook = {
                      ...nb,
                      folder: nextNbFolder,
                      updatedAt: nowIso,
                    };
                    updatedShowcaseById.set(updatedNb.id, updatedNb);
                    showcaseMasterNotebooksRef.current.set(
                      updatedNb.id,
                      structuredClone(updatedNb)
                    );
                    if (normOrig !== newFullPath) {
                      userEditedInSessionRef.current.add(updatedNb.id);
                      renamedShowcaseNbs.push(updatedNb);
                    }
                  }
                  setNotebooks((prev) =>
                    prev.map((nb) => {
                      const updated = updatedShowcaseById.get(nb.id);
                      if (updated) return updated;
                      if (!isShowcaseNotebook(nb)) return nb;
                      const nbF = normalizeFolderPath(nb.folder || '');
                      const nextNbFolder = nbF.startsWith(`${normOrig}/`)
                        ? `${newFullPath}${nbF.slice(normOrig.length)}`
                        : newFullPath;
                      return { ...nb, folder: nextNbFolder, updatedAt: nowIso };
                    })
                  );
                  if (currentUser && renamedShowcaseNbs.length > 0) {
                    for (const scNb of renamedShowcaseNbs) {
                      pushNotebookToCloudTracked(currentUser.uid, scNb);
                    }
                  }
                  if (normOrig !== newFullPath && activeLibraryFolder) {
                    const normActive = normalizeFolderPath(activeLibraryFolder);
                    if (normActive === normOrig) {
                      setActiveLibraryFolder(newFullPath);
                    } else if (normActive.startsWith(`${normOrig}/`)) {
                      setActiveLibraryFolder(`${newFullPath}${normActive.slice(normOrig.length)}`);
                    }
                  }
                  showToast(
                    `🌐 Ενημερώθηκε ο δημόσιος φάκελος Demo «${newFullPath}» για όλους τους χρήστες!`
                  );
                  return;
                }

                let foundExact = false;
                const updatedCustom = customFolders.map((cf: any) => {
                  const nf = normalizeFolderPath(cf.name);
                  if (nf === normOrig) {
                    foundExact = true;
                    return {
                      ...cf,
                      name: newFullPath,
                      updatedAt: nowIso,
                      color: nextColor ?? cf.color,
                      icon: nextIcon ?? cf.icon,
                      favorite: nextFav !== undefined ? nextFav : cf.favorite,
                      deleted: false,
                    };
                  }
                  if (nf.startsWith(`${normOrig}/`)) {
                    const suffix = nf.slice(normOrig.length);
                    return {
                      ...cf,
                      name: `${newFullPath}${suffix}`,
                      updatedAt: nowIso,
                      deleted: false,
                    };
                  }
                  return cf;
                });
                if (!foundExact) {
                  updatedCustom.unshift({
                    name: newFullPath,
                    updatedAt: nowIso,
                    color: nextColor,
                    icon: nextIcon,
                    favorite: nextFav,
                    deleted: false,
                  });
                }
                if (normOrig !== newFullPath) {
                  updatedCustom.push({
                    name: normOrig,
                    updatedAt: nowIso,
                    deleted: true,
                  });
                }
                // Snapshot all active folders from folderMap so every folder's styling is preserved in customFolders
                const existingCustomTsByPath = new Map<string, string>();
                for (const cf of customFolders) {
                  const nf = normalizeFolderPath(cf.name);
                  if (nf && cf.updatedAt) {
                    existingCustomTsByPath.set(nf, cf.updatedAt);
                  }
                }
                for (const existingF of folderMap.values()) {
                  if (existingF.path === normOrig) continue;
                  if (existingF.path.startsWith(`${normOrig}/`)) {
                    const suffix = existingF.path.slice(normOrig.length);
                    updatedCustom.push({
                      name: `${newFullPath}${suffix}`,
                      updatedAt: nowIso,
                      color: existingF.color,
                      icon: existingF.icon,
                      favorite: existingF.favorite,
                      deleted: false,
                    });
                  } else {
                    updatedCustom.push({
                      name: existingF.path,
                      updatedAt:
                        existingCustomTsByPath.get(existingF.path) || '2026-11-06T22:55:00.000Z',
                      color: existingF.color,
                      icon: existingF.icon,
                      favorite: existingF.favorite,
                      deleted: false,
                    });
                  }
                }
                // Deduplicate customFolders by normalized path while preserving metadata
                const dedupMap = new Map<string, CustomFolderMeta>();
                for (const item of updatedCustom) {
                  const k = normalizeFolderPath(item.name);
                  if (!k) continue;
                  const prev = dedupMap.get(k);
                  if (!prev) {
                    dedupMap.set(k, { ...item, name: k });
                  } else {
                    dedupMap.set(k, mergeSingleFolderEntry(k, prev, { ...item, name: k }, true));
                  }
                }
                const finalFoldersList = Array.from(dedupMap.values());
                commitUserFoldersChange(finalFoldersList);

                // Also embed folder styling directly inside the notebooks in this folder hierarchy and sync them!
                const styleEntry = {
                  color: nextColor ?? folderMap.get(normOrig)?.color,
                  icon: nextIcon ?? folderMap.get(normOrig)?.icon,
                  favorite: nextFav !== undefined ? nextFav : folderMap.get(normOrig)?.favorite,
                  updatedAt: nowIso,
                };
                const movedNbs: Notebook[] = [];
                for (const nb of notebooks) {
                  const nbF = normalizeFolderPath(nb.folder || '');
                  if (nbF === normOrig || nbF === newFullPath) {
                    userEditedInSessionRef.current.add(nb.id);
                    const nextStyles = { ...(nb.folderStyles || {}), [newFullPath]: styleEntry };
                    if (normOrig !== newFullPath) delete nextStyles[normOrig];
                    movedNbs.push({
                      ...nb,
                      folder: newFullPath,
                      folderStyles: nextStyles,
                      updatedAt: nowIso,
                    });
                  } else if (nbF.startsWith(`${normOrig}/`) || nbF.startsWith(`${newFullPath}/`)) {
                    userEditedInSessionRef.current.add(nb.id);
                    const targetNbFolder = nbF.startsWith(`${normOrig}/`)
                      ? `${newFullPath}${nbF.slice(normOrig.length)}`
                      : nbF;
                    const nextStyles = { ...(nb.folderStyles || {}), [newFullPath]: styleEntry };
                    if (normOrig !== newFullPath) delete nextStyles[normOrig];
                    movedNbs.push({
                      ...nb,
                      folder: targetNbFolder,
                      folderStyles: nextStyles,
                      updatedAt: nowIso,
                    });
                  }
                }
                if (movedNbs.length > 0) {
                  const movedById = new Map(movedNbs.map((m) => [m.id, m]));
                  setNotebooks((prev) => prev.map((nb) => movedById.get(nb.id) || nb));
                  if (currentUser) {
                    for (const movedNb of movedNbs) {
                      pushNotebookToCloudTracked(currentUser.uid, movedNb);
                    }
                  }
                }
                if (normOrig !== newFullPath && activeLibraryFolder) {
                  const normActive = normalizeFolderPath(activeLibraryFolder);
                  if (normActive === normOrig) {
                    setActiveLibraryFolder(newFullPath);
                  } else if (normActive.startsWith(`${normOrig}/`)) {
                    setActiveLibraryFolder(`${newFullPath}${normActive.slice(normOrig.length)}`);
                  }
                }

                setIsDirty(true);
                setSyncStatus('dirty');
                showToast(`✅ Αποθηκεύτηκε ο φάκελος «${newFullPath.replace(/\//g, ' › ')}»!`);
              };

              const handleFolderDragOver = (
                e: React.DragEvent<HTMLElement>,
                targetFolderKey: string
              ) => {
                e.preventDefault();
                e.stopPropagation();
                e.dataTransfer.dropEffect = 'move';
                if (dragOverFolderNameRef.current !== targetFolderKey) {
                  dragOverFolderNameRef.current = targetFolderKey;
                  setDragOverFolderName(targetFolderKey);
                }
              };

              const handleFolderDragLeave = (
                e: React.DragEvent<HTMLElement>,
                targetFolderKey: string
              ) => {
                e.preventDefault();
                e.stopPropagation();
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  if (dragOverFolderNameRef.current === targetFolderKey) {
                    dragOverFolderNameRef.current = null;
                    setDragOverFolderName(null);
                  }
                }
              };

              const handleFolderDrop = (
                e: React.DragEvent<HTMLElement>,
                targetFolderKey: string
              ) => {
                e.preventDefault();
                e.stopPropagation();
                dragOverFolderNameRef.current = null;
                setDragOverFolderName(null);
                const destFolder = targetFolderKey === '__ROOT__' ? '' : targetFolderKey;
                if (!isAdminUser && isShowcaseFolderPath(destFolder, showcaseFolderName)) {
                  showToast('🔒 Δεν επιτρέπεται η προσθήκη αρχείων στον φάκελο Demo.');
                  return;
                }
                const draggedFolderPath =
                  e.dataTransfer?.getData('text/bestnotes-folder-path') || '';
                if (draggedFolderPath) {
                  const normDragged = normalizeFolderPath(draggedFolderPath);
                  if (normDragged && normDragged !== destFolder) {
                    const meta = folderMap.get(normDragged);
                    const leaf = normDragged.split('/').slice(-1)[0] || normDragged;
                    saveOrMoveFolderHierarchy(
                      normDragged,
                      leaf,
                      destFolder,
                      meta?.color,
                      meta?.icon,
                      meta?.favorite
                    );
                  }
                  return;
                }
                const draggedNbId =
                  draggingLibraryNbIdRef.current ||
                  e.dataTransfer?.getData('text/bestnotes-nb-id') ||
                  '';
                if (draggedNbId) {
                  draggingLibraryNbIdRef.current = null;
                  setDraggingLibraryNbId(null);
                  setLibraryTouchDrag(null);
                  changeNotebookFolder(draggedNbId, destFolder);
                  return;
                }
                const droppedFiles = Array.from(e.dataTransfer?.files || []);
                if (droppedFiles.length > 0) {
                  void importFilesAsDocument(droppedFiles, true, destFolder);
                }
              };

              const deleteNotebookById = (nb: Notebook) => {
                if (isShowcaseNotebook(nb) && !isAdminUser) {
                  showToast('🔒 Οι demo σημειώσεις δεν διαγράφονται.');
                  return;
                }
                setPendingDeleteNotebook(nb);
              };

              const confirmDeleteNotebook = (nb: Notebook) => {
                setPendingDeleteNotebook(null);
                const deletingShowcase = isShowcaseNotebook(nb);
                if (deletingShowcase && !isAdminUser) {
                  return;
                }
                sessionDeletedNotebookIds.add(nb.id);
                sessionRestoredNotebookIds.delete(nb.id);
                userEditedInSessionRef.current.delete(nb.id);
                if (deletingShowcase) {
                  showcaseMasterNotebooksRef.current.delete(nb.id);
                }
                const nowIso = getMonotonicIsoTimestamp(
                  nb.updatedAt,
                  remoteUpdatedAtMapRef.current.get(nb.id)
                );
                const seedKeyById: Record<string, string> = {
                  [VOLCANO_NOTEBOOK_ID]: 'bestnotes_volcano_seeded_v1',
                  [PHOTOSYNTHESIS_NOTEBOOK_ID]: 'bestnotes_photosynthesis_seeded_v1',
                  [ACIDS_NOTEBOOK_ID]: 'bestnotes_acids_seeded_v1',
                  [BASES_NOTEBOOK_ID]: 'bestnotes_bases_seeded_v1',
                  [WEIGHT_NOTEBOOK_ID]: 'bestnotes_weight_seeded_v1',
                  [WATER_PHASES_NOTEBOOK_ID]: 'bestnotes_water_phases_seeded_v1',
                  [DAVINCI_NOTEBOOK_ID]: 'bestnotes_davinci_seeded_v1',
                  [EINSTEIN_NOTEBOOK_ID]: 'bestnotes_einstein_seeded_v1',
                  [WATER_CHEMISTRY_NOTEBOOK_ID]: 'bestnotes_water_chemistry_seeded_v1',
                  [WATER_PHASE_CHANGES_NOTEBOOK_ID]: 'bestnotes_water_phase_changes_seeded_v1',
                  [CELL_BIOLOGY_NOTEBOOK_ID]: 'bestnotes_cell_biology_seeded_v1',
                  [ELECTRICAL_RESISTANCE_NOTEBOOK_ID]: 'bestnotes_electrical_resistance_seeded_v1',
                  [ELECTRIC_CIRCUIT_NOTEBOOK_ID]: 'bestnotes_electric_circuit_seeded_v1',
                  [CONDUCTORS_CURRENT_NOTEBOOK_ID]: 'bestnotes_conductors_current_seeded_v1',
                };
                if (seedKeyById[nb.id]) {
                  try {
                    localStorage.setItem(seedKeyById[nb.id], 'deleted');
                  } catch {
                    // ignore
                  }
                }
                const nextLocalBin = [
                  nb,
                  ...localDeletedNotebooksRef.current.filter((d: any) => d.id !== nb.id),
                ];
                localDeletedNotebooksRef.current = nextLocalBin;
                setDeletedCloudNotebooks((prev: any) => [
                  nb,
                  ...prev.filter((d: any) => d.id !== nb.id),
                ]);
                remoteDeletedIdsRef.current.add(nb.id);
                remoteUpdatedAtMapRef.current.set(nb.id, nowIso);
                const remaining = notebooks.filter((n) => n.id !== nb.id);
                if (currentUser) {
                  saveNotebooksToLocalAndIdb(currentUser.uid, remaining);
                  lastSyncedJsonMapRef.current.delete(nb.id);
                  if (deletingShowcase) {
                    void softDeleteShowcaseNotebookInFirestore(
                      nb,
                      nowIso,
                      deviceIdRef.current
                    )
                      .then(() => {
                        const curMeta = publicShowcaseMetaRef.current;
                        return saveShowcaseMetaToFirestore({
                          folderName: curMeta?.folderName || showcaseFolderNameRef.current || DEFAULT_SHOWCASE_FOLDER_NAME,
                          folderColor: curMeta?.folderColor || DEFAULT_SHOWCASE_FOLDER_COLOR,
                          folderIcon: curMeta?.folderIcon || DEFAULT_SHOWCASE_FOLDER_ICON,
                          seeded: curMeta?.seeded ?? true,
                          seededAt: curMeta?.seededAt,
                          updatedAt: getMonotonicIsoTimestamp(nowIso, curMeta?.updatedAt),
                          deviceId: deviceIdRef.current,
                        });
                      })
                      .catch((err) => {
                        console.error('[Showcase] Failed to delete showcase notebook:', err);
                      });
                  } else {
                    clearNotebookWrittenChunksCache(currentUser.uid, nb.id);
                    void saveNotebooksToIndexedDB(`${currentUser.uid}__recycle_bin`, nextLocalBin);
                    const softDeleteJson = serializeNotebookForFirestore(nb);
                    const delUid = currentUser.uid;
                    void loadFirebase().then(({ db, doc, setDoc }) =>
                      setDoc(
                        doc(db, 'users', delUid, 'notebooks', nb.id),
                        {
                          id: nb.id,
                          title: (nb.title || 'Σημείωση').slice(0, 900),
                          updatedAt: nowIso,
                          ...(softDeleteJson.length <= FIRESTORE_SINGLE_DOC_LIMIT
                            ? { dataJson: softDeleteJson }
                            : {}),
                          deleted: true,
                          deviceId: deviceIdRef.current,
                        },
                        { merge: true }
                      )
                    );
                  }
                }
                pauseAndReleaseSimulations({ targetNotebookId: nb.id, closingTab: true });
                if (remaining.length === 0) {
                  setNotebooks([]);
                  setOpenNotebookIds([]);
                  setActiveNotebookId('');
                  setActivePageIndex(0);
                  setViewMode('library');
                } else {
                  setNotebooks(remaining);
                  const nextOpen = openNotebookIds.filter(
                    (id: any) => id !== nb.id && remaining.some((n) => n.id === id)
                  );
                  setOpenNotebookIds(nextOpen);
                  if (activeNotebookId === nb.id) {
                    setActiveNotebookId(nextOpen[0] || '');
                    setActivePageIndex(0);
                    if (nextOpen.length === 0) {
                      setViewMode('library');
                    }
                  }
                }
                showToast(`🗑️ Μεταφέρθηκε στον Κάδο η σημείωση "${nb.title}".`);
              };
              confirmDeleteNotebookInLibraryRef.current = confirmDeleteNotebook;

              const deleteFolderByName = (folderPathToDelete: string) => {
                const normTarget = normalizeFolderPath(folderPathToDelete);
                if (isShowcaseFolderPath(normTarget, showcaseFolderName)) {
                  if (!isAdminUser) {
                    showToast('🔒 Δεν επιτρέπεται η διαγραφή του φακέλου Demo.');
                    return;
                  }
                  if (isExactShowcaseRootFolder(normTarget, showcaseFolderName)) {
                    showToast(
                      'ℹ️ Ο δημόσιος φάκελος Demo δεν διαγράφεται — μπορείς να αλλάξεις το όνομα/χρώμα του ή να αφαιρέσεις αρχεία από μέσα.'
                    );
                    return;
                  }
                }
                const parentOfDeleted = normTarget.includes('/')
                  ? normTarget.split('/').slice(0, -1).join('/')
                  : '';
                const nowIso = new Date().toISOString();
                // Mark deleted folders with a tombstone (deleted: true + fresh updatedAt) so multi-device union merges never resurrect them
                const existingNames = new Set(customFolders.map((f: any) => normalizeFolderPath(f.name)));
                const nextCustom: CustomFolderMeta[] = customFolders.map((f: any) => {
                  const nf = normalizeFolderPath(f.name);
                  if (nf === normTarget || nf.startsWith(`${normTarget}/`)) {
                    return { ...f, deleted: true, updatedAt: nowIso };
                  }
                  return f;
                });
                if (!existingNames.has(normTarget)) {
                  nextCustom.push({ name: normTarget, deleted: true, updatedAt: nowIso });
                }
                commitUserFoldersChange(nextCustom);
                // Move any notebooks inside this folder (or its subfolders) to its parent folder so no user work is lost
                const movedNbs: Notebook[] = [];
                for (const nb of notebooks) {
                  const nbF = normalizeFolderPath(nb.folder || '');
                  if (nbF === normTarget || nbF.startsWith(`${normTarget}/`)) {
                    userEditedInSessionRef.current.add(nb.id);
                    movedNbs.push({ ...nb, folder: parentOfDeleted, updatedAt: nowIso });
                  }
                }
                if (movedNbs.length > 0) {
                  const movedById = new Map(movedNbs.map((m) => [m.id, m]));
                  setNotebooks((prev) => prev.map((nb) => movedById.get(nb.id) || nb));
                  if (currentUser) {
                    for (const movedNb of movedNbs) {
                      pushNotebookToCloudTracked(currentUser.uid, movedNb);
                    }
                  }
                }
                if (
                  activeLibraryFolder &&
                  (normalizeFolderPath(activeLibraryFolder) === normTarget ||
                    normalizeFolderPath(activeLibraryFolder).startsWith(`${normTarget}/`))
                ) {
                  setActiveLibraryFolder(parentOfDeleted || null);
                }
                showToast(`🗑️ Διαγράφηκε ο φάκελος "${normTarget}".`);
              };

              const handleCreateNewFolder = () => {
                const rawInput =
                  newFolderNameInput.trim().replace(/^\/+|\/+$/g, '') ||
                  `Νέος Φάκελος ${customFolders.filter((f: any) => !f.deleted).length + 1}`;
                const subNames = rawInput
                  .split(',')
                  .map((s: any) => normalizeFolderPath(s))
                  .filter(Boolean);
                const namesToCreate = subNames.length > 0 ? subNames : [normalizeFolderPath(rawInput)];
                const nowIso = new Date().toISOString();
                const createdPaths = namesToCreate.map((n: any) =>
                  currentFolderPath ? `${currentFolderPath}/${n}` : n
                );
                if (
                  !isAdminUser &&
                  createdPaths.some((p: any) => isShowcaseFolderPath(p, showcaseFolderName))
                ) {
                  showToast('🔒 Δεν επιτρέπεται η δημιουργία φακέλου μέσα ή με το όνομα του φακέλου Demo.');
                  return;
                }
                const nextCustom = [
                  ...createdPaths.map((p: any) => ({ name: p, deleted: false, updatedAt: nowIso })),
                  ...customFolders.filter(
                    (f: any) => !createdPaths.includes(normalizeFolderPath(f.name))
                  ),
                ];
                commitUserFoldersChange(nextCustom);
                setNewFolderNameInput('');
                setIsCreatingFolder(false);
                showToast(
                  createdPaths.length > 1
                    ? `📁 Δημιουργήθηκαν οι υποφάκελοι: ${namesToCreate.join(', ')}!`
                    : `📁 Δημιουργήθηκε ο φάκελος "${createdPaths[0]}"!`
                );
              };

              const activeBreadcrumbParts = currentFolderPath ? currentFolderPath.split('/') : [];

              // Resolve active folder's color for the ambient bottom-right rotating arc dial:
              // - Root Library → undefined (warm beige-grey palette)
              // - Inside a folder → soft desaturated tint of the folder's own color (falling back to parent if unset)
              let ambientFolderColor: string | undefined;
              if (currentFolderPath) {
                let probePath = currentFolderPath;
                while (probePath) {
                  const entry = folderMap.get(probePath);
                  if (entry?.color) {
                    ambientFolderColor = entry.color;
                    break;
                  }
                  probePath = entry?.parentPath || '';
                }
              }

              // Resolve each notebook's left spine & folder pill color from its most immediate folder
              // (matches the folder's exact displayed color, falling back to nb.coverColor at root).
              const resolveNotebookSpineColor = (nb: Notebook): string => {
                const fPath = normalizeFolderPath(nb.folder || '');
                if (fPath) {
                  const immediateEntry = folderMap.get(fPath);
                  return immediateEntry?.color || '#f59e0b';
                }
                return nb.coverColor || '#234978';
              };

              // Keep ref up to date so global pointer-drag (+Shift Copy) can duplicate into any target folder
              duplicateNotebookInLibraryRef.current = duplicateNotebookInLibrary;

              const isRightPaneDropActive =
                Boolean(libraryTouchDrag) &&
                dragOverFolderName === (currentFolderPath || '__ROOT__') &&
                (Boolean(libraryTouchDrag?.isCopyMode) ||
                  libraryTouchDrag?.sourceFolder !== (currentFolderPath || ''));

              return (
                <>
                  <LibraryAmbientArcDial
                    folderColor={ambientFolderColor}
                    effectMode={libraryBgEffect}
                  />

                  {/* Full-Height Collapsible Vertical Folder & Files Tree Sidebar */}
                  <LibraryFolderTreeSidebar
                    isOpen={showLibraryTreeSidebar}
                    asideRef={libraryTreeAsideRef}
                    onClose={() => {
                      clearLibraryThumbHoverPreview();
                      setShowLibraryTreeSidebar(false);
                    }}
                    folderMap={folderMap}
                    notebooks={notebooks}
                    currentFolderPath={currentFolderPath}
                    isLivePdfCollectionActive={isLivePdfCollectionActive}
                    draggingLibraryNbId={draggingLibraryNbId}
                    dragOverFolderName={dragOverFolderName}
                    isDragCopyMode={Boolean(libraryTouchDrag?.isCopyMode)}
                    isAdminUser={isAdminUser}
                    showcaseFolderName={showcaseFolderName}
                    resolveNotebookSpineColor={resolveNotebookSpineColor}
                    onSelectFolder={(path) => {
                      navigateToLibraryFolder(path || null, true);
                      setShowLibraryFavoritesOnly(false);
                    }}
                    onOpenNotebook={openNotebookDirectly}
                    onNotebookPointerDrag={startLibraryNotebookPointerDrag}
                    onThumbPointerEnter={handleLibraryThumbPointerEnter}
                    onClearThumbHover={clearLibraryThumbHoverPreview}
                  />

                  {/* Right Main Library Scroll Container (also serves as Drop Zone for the open folder) */}
                  <div
                    ref={libraryRightPaneRef}
                    data-library-scroll-container="true"
                    data-library-folder-drop={
                      currentFolderPath &&
                      isShowcaseFolderPath(currentFolderPath, showcaseFolderName) &&
                      !isAdminUser
                        ? undefined
                        : currentFolderPath || '__ROOT__'
                    }
                    onScroll={() => clearLibraryThumbHoverPreview()}
                    className={`relative z-10 flex-1 min-w-0 h-full overflow-y-auto overscroll-contain transition-[box-shadow,background-color] duration-150 ${
                      isRightPaneDropActive
                        ? libraryTouchDrag?.isCopyMode
                          ? 'ring-2 ring-inset ring-sky-500/80 bg-sky-50/20'
                          : 'ring-2 ring-inset ring-emerald-500/80 bg-emerald-50/20'
                        : ''
                    }`}
                  >
                    <div className="relative z-10 w-full max-w-[1680px] mx-auto p-6 sm:px-8 lg:px-10 space-y-5">
                  <div key={currentFolderPath || 'root'} className="relative z-10 space-y-5">
                  {/* Top Header Row: Title / Folder Breadcrumb + Create Note / Create Folder / Import Buttons */}
                  <div className="flex items-center justify-between flex-wrap gap-3 bn-library-cascade-1">
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => {
                            clearLibraryThumbHoverPreview();
                            setShowLibraryTreeSidebar((prev: any) => !prev);
                          }}
                          className={`flex items-center justify-center p-2 rounded-xl border transition cursor-pointer shrink-0 mr-1 focus:outline-none ${
                            showLibraryTreeSidebar
                              ? 'bg-[#234978] text-white border-[#234978] shadow-xs'
                              : 'bg-[#fdfbf7]/90 hover:bg-[#efebe3] text-[#1b2a4a] border-[#dfd8cb] shadow-2xs'
                          }`}
                          title={
                            showLibraryTreeSidebar
                              ? 'Κλείσιμο Δέντρου Φακέλων'
                              : 'Άνοιγμα Δέντρου Φακέλων & Αρχείων (Drag & Drop)'
                          }
                          aria-label={
                            showLibraryTreeSidebar
                              ? 'Κλείσιμο Δέντρου Φακέλων'
                              : 'Άνοιγμα Δέντρου Φακέλων'
                          }
                        >
                          {showLibraryTreeSidebar ? (
                            <PanelLeftClose className="w-5 h-5" />
                          ) : (
                            <PanelLeft className="w-5 h-5" />
                          )}
                        </button>
                        <button
                          type="button"
                          data-library-folder-drop={activeLibraryFolder ? '__ROOT__' : undefined}
                          onDragEnter={(e) => {
                            if (activeLibraryFolder) handleFolderDragOver(e, '__ROOT__');
                          }}
                          onDragOver={(e) => {
                            if (activeLibraryFolder) handleFolderDragOver(e, '__ROOT__');
                          }}
                          onDragLeave={(e) => {
                            if (activeLibraryFolder) handleFolderDragLeave(e, '__ROOT__');
                          }}
                          onDrop={(e) => {
                            if (activeLibraryFolder) handleFolderDrop(e, '__ROOT__');
                          }}
                          onClick={() => {
                            navigateToLibraryFolder(null, true);
                            setShowLibraryFavoritesOnly(false);
                          }}
                          className={`flex items-center gap-1.5 text-2xl font-bold transition cursor-pointer rounded-xl px-2 py-0.5 focus:outline-none ${
                            activeLibraryFolder && dragOverFolderName === '__ROOT__'
                              ? 'bg-sky-100 text-[#234978] ring-2 ring-[#234978]'
                              : activeLibraryFolder || showLibraryFavoritesOnly
                              ? 'text-slate-500 hover:text-[#1b2a4a] hover:bg-slate-200/60'
                              : 'text-[#1b2a4a]'
                          }`}
                          title="Μετάβαση στην Αρχική Βιβλιοθήκη"
                        >
                          <Home className="w-6 h-6 shrink-0" />
                          <span>Βιβλιοθήκη</span>
                        </button>
                        {activeBreadcrumbParts.map((seg, bIdx) => {
                          const crumbPath = activeBreadcrumbParts.slice(0, bIdx + 1).join('/');
                          const crumbMeta = folderMap.get(crumbPath);
                          const isLastCrumb =
                            bIdx === activeBreadcrumbParts.length - 1 && !showLibraryFavoritesOnly;
                          const isCrumbDropHover = dragOverFolderName === crumbPath;
                          return (
                            <React.Fragment key={crumbPath}>
                              <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
                              <button
                                type="button"
                                data-library-folder-drop={!isLastCrumb ? crumbPath : undefined}
                                onDragEnter={(e) => {
                                  if (!isLastCrumb) handleFolderDragOver(e, crumbPath);
                                }}
                                onDragOver={(e) => {
                                  if (!isLastCrumb) handleFolderDragOver(e, crumbPath);
                                }}
                                onDragLeave={(e) => {
                                  if (!isLastCrumb) handleFolderDragLeave(e, crumbPath);
                                }}
                                onDrop={(e) => {
                                  if (!isLastCrumb) handleFolderDrop(e, crumbPath);
                                }}
                                onClick={() => {
                                  navigateToLibraryFolder(crumbPath, true);
                                  setShowLibraryFavoritesOnly(false);
                                }}
                                className={`flex items-center gap-1.5 text-2xl font-bold rounded-xl px-2 py-0.5 transition cursor-pointer focus:outline-none ${
                                  isCrumbDropHover
                                    ? 'bg-amber-100 text-[#234978] ring-2 ring-[#234978]'
                                    : isLastCrumb
                                    ? 'text-[#234978] bg-white/90 border border-slate-300/80 shadow-2xs'
                                    : 'text-slate-600 hover:text-[#234978] hover:bg-slate-200/60'
                                }`}
                                title={`Μετάβαση στον φάκελο «${crumbPath.replace(/\//g, ' › ')}»`}
                              >
                                {renderFolderCustomIcon(
                                  crumbMeta?.icon,
                                  crumbMeta?.color || '#f59e0b',
                                  'w-6 h-6 shrink-0'
                                )}
                                <span>{seg}</span>
                              </button>
                            </React.Fragment>
                          );
                        })}
                        {isLivePdfCollectionActive && (
                          <>
                            <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
                            <span className="flex items-center gap-1.5 text-xl font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-lg">
                              <Globe className="w-4 h-4 text-emerald-600 shrink-0" />
                              <span>Live PDF</span>
                            </span>
                          </>
                        )}
                        {showLibraryFavoritesOnly && (
                          <>
                            <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
                            <span className="flex items-center gap-1.5 text-xl font-bold text-amber-600 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-lg">
                              <Star className="w-5 h-5 fill-amber-400 text-amber-500" />
                              <span>Αγαπημένα</span>
                            </span>
                          </>
                        )}
                      </div>
                      <p className="text-sm text-slate-500 mt-0.5">
                        Οργάνωσε τις σημειώσεις και τους φακέλους σου (σύρε οποιαδήποτε σημείωση μέσα σε φάκελο)
                      </p>
                    </div>

                    <div className="flex gap-1.5 sm:gap-2 flex-wrap items-center w-full sm:w-auto">
                      {(deletedCloudNotebooks.length > 0 || Boolean(draggingLibraryNbId)) && (
                        <button
                          type="button"
                          data-library-folder-drop="__TRASH__"
                          onClick={() => setShowRecycleBinBar((v: any) => !v)}
                          className={`flex items-center justify-center gap-1 sm:gap-2 px-2 sm:px-4 py-2 sm:py-2.5 rounded-xl border text-[11.5px] sm:text-[14px] font-semibold whitespace-nowrap transition-all cursor-pointer ${
                            dragOverFolderName === '__TRASH__'
                              ? 'bg-rose-100 border-rose-500 text-rose-800 ring-2 ring-rose-500/80 scale-105 shadow-md'
                              : draggingLibraryNbId
                              ? 'bg-rose-50/90 border-dashed border-rose-400 text-rose-700 shadow-xs'
                              : 'bg-rose-50 hover:bg-rose-100 border-rose-300 text-rose-700 shadow-2xs'
                          }`}
                          title="Κάδος Ανακύκλωσης (προσωρινός φάκελος — σύρε εδώ οποιοδήποτε αρχείο ή πάτησε για άνοιγμα)"
                        >
                          <Trash2
                            className={`w-3.5 h-3.5 sm:w-[17px] sm:h-[17px] shrink-0 transition-transform ${
                              dragOverFolderName === '__TRASH__' ? 'scale-110 text-rose-700' : ''
                            }`}
                          />
                          <span>
                            {deletedCloudNotebooks.length > 0
                              ? `Κάδος (${deletedCloudNotebooks.length})`
                              : 'Κάδος'}
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          setUpgradeModalContext({
                            reason: 'view_plans',
                            featureLabel: activePlan?.name || 'Επισκέπτης',
                          })
                        }
                        className="flex-1 sm:flex-initial flex items-center justify-center gap-1 sm:gap-2 px-2 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-white hover:bg-purple-50/70 border border-purple-500/80 text-purple-700 text-[11.5px] sm:text-[14px] font-semibold whitespace-nowrap shadow-2xs transition cursor-pointer"
                        title="Προβολή πλάνου & ορίων"
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="w-3.5 h-3.5 sm:w-[17px] sm:h-[17px] text-purple-700 shrink-0"
                          aria-hidden="true"
                        >
                          <path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z" />
                          <path d="M5 21h14" />
                        </svg>
                        <span>{activePlan ? `Πλάνο ${activePlan.name}` : 'Επισκέπτης'}</span>
                      </button>

                      <button
                        onClick={() => {
                          const rawTargetFolder = activeLibraryFolder || '';
                          const isTargetShowcase = isShowcaseFolderPath(
                            rawTargetFolder,
                            showcaseFolderName
                          );
                          const effectiveFolder =
                            !isAdminUser && isTargetShowcase ? '' : rawTargetFolder;
                          const creatingAsShowcase = isAdminUser && isTargetShowcase;
                          if (!creatingAsShowcase && !checkFileAndStorageOrOpenModal(1, 1024)) {
                            return;
                          }
                          const newNb: Notebook = {
                            id: creatingAsShowcase
                              ? `${SHOWCASE_ID_PREFIX}${Date.now()}-${Math.random()
                                  .toString(36)
                                  .slice(2, 6)}`
                              : `nb-${Date.now()}`,
                            title: getNextAvailableNoteTitle(notebooksRef.current),
                            folder: effectiveFolder,
                            coverColor: '#0284c7',
                            updatedAt: new Date().toISOString(),
                            sourceFormat: '.bestnotes',
                            ...(creatingAsShowcase ? { isShowcase: true } : {}),
                            pages: [
                              {
                                id: `p-${Date.now()}`,
                                title: 'Σελίδα 1',
                                template: 'grid',
                                orientation: 'portrait',
                                layers: [
                                  { id: 'layer-1', name: 'Σχήμα Άσκησης', visible: true, locked: false, opacity: 1 },
                                  { id: 'layer-2', name: 'Πράξεις & Λύση', visible: true, locked: false, opacity: 1 },
                                ],
                                strokes: [],
                                texts: [],
                                images: [],
                                tapes: [],
                              },
                            ],
                          };
                          userEditedInSessionRef.current.add(newNb.id);
                          if (creatingAsShowcase) {
                            showcaseMasterNotebooksRef.current.set(
                              newNb.id,
                              structuredClone(newNb)
                            );
                          }
                          trackFileCreation(currentUser);
                          recordNotebookOpened(newNb.id);
                          setNotebooks((prev) => [newNb, ...prev]);
                          setOpenNotebookIds((prev: any) => [...prev, newNb.id]);
                          setActiveNotebookId(newNb.id);
                          setActivePageIndex(0);
                          activeDrawingPageIndexRef.current = 0;
                          panRef.current = { x: 0, y: 0 };
                          setPan({ x: 0, y: 0 });
                          setViewMode('editor');
                        }}
                        className="flex-1 sm:flex-initial flex items-center justify-center gap-1 sm:gap-2 px-2 sm:px-5 py-2 sm:py-2.5 rounded-xl bg-[#234978] hover:bg-[#1c3c63] border border-[#234978] text-white text-[11.5px] sm:text-[14px] font-bold whitespace-nowrap shadow-xs transition cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 sm:w-[17px] sm:h-[17px] text-white stroke-[2.5] shrink-0" />
                        <span>Νέα Σημείωση</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsCreatingFolder(false);
                          setEditingFolderModal({
                            mode: 'create',
                            originalPath: '',
                            name: '',
                            parentPath:
                              !isAdminUser &&
                              isShowcaseFolderPath(currentFolderPath, showcaseFolderName)
                                ? ''
                                : currentFolderPath,
                            color: '#f59e0b',
                            icon: 'folder',
                            favorite: false,
                            showMoveTree: false,
                          });
                        }}
                        className="flex-1 sm:flex-initial flex items-center justify-center gap-1 sm:gap-2 px-2 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300/90 text-slate-700 text-[11.5px] sm:text-[14px] font-semibold whitespace-nowrap shadow-2xs transition cursor-pointer"
                      >
                        <FolderPlus className="w-3.5 h-3.5 sm:w-[17px] sm:h-[17px] text-slate-600 stroke-[2] shrink-0" />
                        <span>Νέος Φάκελος</span>
                      </button>
                    </div>
                  </div>

                  {/* Cloud Recycle Bin Recovery Bar */}
                  {showRecycleBinBar && deletedCloudNotebooks.length > 0 && (
                    <div className="bg-white border border-rose-300 rounded-2xl p-3.5 shadow-md space-y-2">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-xs font-bold text-rose-700 flex items-center gap-1.5">
                          <Trash2 className="w-4 h-4" />
                          <span>
                            {deletedCloudNotebooks.length > 0
                              ? 'Κάδος — Διαγραμμένες Σημειώσεις (πάτησε Επαναφορά για ανάκτηση)'
                              : 'Ο Κάδος είναι άδειος — σύρε οποιαδήποτε σημείωση πάνω στο κουμπί «Κάδος» για μεταφορά'}
                          </span>
                        </span>
                        <div className="flex items-center gap-2">
                          {deletedCloudNotebooks.length > 0 && (
                          <button
                            onClick={() => {
                              const toPurge = [...deletedCloudNotebooks];
                              localDeletedNotebooksRef.current = [];
                              setDeletedCloudNotebooks([]);
                              setShowRecycleBinBar(false);
                              for (const item of toPurge) {
                                sessionDeletedNotebookIds.delete(item.id);
                                remoteDeletedIdsRef.current.add(item.id);
                                userEditedInSessionRef.current.delete(item.id);
                              }
                              saveUserEditedSessionIds(userEditedInSessionRef.current);
                              if (currentUser) {
                                void saveNotebooksToIndexedDB(`${currentUser.uid}__recycle_bin`, []);
                                for (const item of toPurge) {
                                  const purgeIso = getMonotonicIsoTimestamp(
                                    item.updatedAt,
                                    remoteUpdatedAtMapRef.current.get(item.id)
                                  );
                                  remoteUpdatedAtMapRef.current.set(item.id, purgeIso);
                                  const purgeUid = currentUser.uid;
                                  void loadFirebase().then(({ db, doc, setDoc, deleteDoc }) => {
                                    const nbDocRef = doc(db, 'users', purgeUid, 'notebooks', item.id);
                                    void setDoc(nbDocRef, {
                                      id: item.id,
                                      title: '',
                                      updatedAt: purgeIso,
                                      dataJson: '',
                                      deleted: true,
                                      deviceId: deviceIdRef.current,
                                    }).catch(() => {
                                      void deleteDoc(nbDocRef).catch(() => {});
                                    });
                                  });
                                }
                              }
                              showToast('🗑️ Ο Κάδος άδειασε οριστικά!');
                            }}
                            className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs transition cursor-pointer"
                            title="Οριστική διαγραφή όλων των σημειώσεων από τον Κάδο"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Άδειασμα Κάδου</span>
                          </button>
                          )}
                          <button
                            onClick={() => setShowRecycleBinBar(false)}
                            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
                            title="Κλείσιμο Κάδου"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      <div className="divide-y divide-slate-100">
                        {deletedCloudNotebooks.map((delNb: any) => {
                          const delTs = formatLibraryTimestampParts(delNb.updatedAt, delNb.id);
                          return (
                          <div
                            key={delNb.id}
                            className="flex items-center justify-between py-2 gap-3"
                          >
                            <div>
                              <p className="text-sm font-bold text-[#1b2a4a]">{delNb.title}</p>
                              <p className="text-[11px] text-slate-500 flex items-center tabular-nums">
                                <span className="inline-block w-[55px] shrink-0">
                                  {delNb.pages.length} {delNb.pages.length === 1 ? 'σελίδα' : 'σελίδες'}
                                </span>
                                <span className="text-slate-300 mx-1 shrink-0">•</span>
                                <span className="inline-block w-[46px] shrink-0 text-left font-semibold text-sky-700">
                                  {formatNotebookSizeLabel(getNotebookSizeBytes(delNb))}
                                </span>
                                <span className="text-slate-300 mx-1 shrink-0">•</span>
                                <span className="inline-block w-[60px] shrink-0">{delTs.datePart}</span>
                                <span className="text-slate-300 mx-1 shrink-0">•</span>
                                <span className="inline-block w-[34px] shrink-0">{delTs.timePart}</span>
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                onClick={() => {
                                  if (
                                    !checkFileAndStorageOrOpenModal(
                                      1,
                                      computeNotebookSizeBytes(delNb)
                                    )
                                  ) {
                                    return;
                                  }
                                  sessionDeletedNotebookIds.delete(delNb.id);
                                  sessionRestoredNotebookIds.add(delNb.id);
                                  const nowIso = getMonotonicIsoTimestamp(
                                    delNb.updatedAt,
                                    remoteUpdatedAtMapRef.current.get(delNb.id)
                                  );
                                  const restoredNb: Notebook = { ...delNb, updatedAt: nowIso };
                                  const nextBin = localDeletedNotebooksRef.current.filter(
                                    (n: any) => n.id !== delNb.id
                                  );
                                  localDeletedNotebooksRef.current = nextBin;
                                  remoteDeletedIdsRef.current.delete(delNb.id);
                                  userEditedInSessionRef.current.add(delNb.id);
                                  saveUserEditedSessionIds(userEditedInSessionRef.current);
                                  if (currentUser) {
                                    clearNotebookWrittenChunksCache(currentUser.uid, delNb.id);
                                    void saveNotebooksToIndexedDB(`${currentUser.uid}__recycle_bin`, nextBin);
                                    pushNotebookToCloudTracked(currentUser.uid, restoredNb);
                                  }
                                  setNotebooks((prev) =>
                                    prev.some((n) => n.id === delNb.id)
                                      ? prev
                                      : [restoredNb, ...prev]
                                  );
                                  setDeletedCloudNotebooks((prev: any) =>
                                    prev.filter((n: any) => n.id !== delNb.id)
                                  );
                                  showToast(`🎉 Επαναφέρθηκε η σημείωση «${delNb.title}»!`);
                                }}
                                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Επαναφορά</span>
                              </button>
                              <button
                                onClick={() => {
                                  const nextBin = localDeletedNotebooksRef.current.filter(
                                    (n: any) => n.id !== delNb.id
                                  );
                                  localDeletedNotebooksRef.current = nextBin;
                                  sessionDeletedNotebookIds.delete(delNb.id);
                                  remoteDeletedIdsRef.current.add(delNb.id);
                                  userEditedInSessionRef.current.delete(delNb.id);
                                  saveUserEditedSessionIds(userEditedInSessionRef.current);
                                  if (currentUser) {
                                    clearNotebookWrittenChunksCache(currentUser.uid, delNb.id);
                                    void saveNotebooksToIndexedDB(`${currentUser.uid}__recycle_bin`, nextBin);
                                    const purgeIso = getMonotonicIsoTimestamp(
                                      delNb.updatedAt,
                                      remoteUpdatedAtMapRef.current.get(delNb.id)
                                    );
                                    remoteUpdatedAtMapRef.current.set(delNb.id, purgeIso);
                                    const purgeUid = currentUser.uid;
                                    void loadFirebase().then(({ db, doc, setDoc, deleteDoc }) => {
                                      const nbDocRef = doc(db, 'users', purgeUid, 'notebooks', delNb.id);
                                      void setDoc(nbDocRef, {
                                        id: delNb.id,
                                        title: '',
                                        updatedAt: purgeIso,
                                        dataJson: '',
                                        deleted: true,
                                        deviceId: deviceIdRef.current,
                                      }).catch(() => {
                                        void deleteDoc(nbDocRef).catch(() => {});
                                      });
                                    });
                                  }
                                  setDeletedCloudNotebooks((prev: any) =>
                                    prev.filter((n: any) => n.id !== delNb.id)
                                  );
                                  showToast(`🗑️ Διαγράφηκε οριστικά το «${delNb.title}» από τον Κάδο.`);
                                }}
                                className="p-1.5 rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 transition cursor-pointer"
                                title={`Οριστική διαγραφή «${delNb.title}» από τον Κάδο`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Inline New Folder Creation Bar (when "+ Νέος Φάκελος" is clicked) */}
                  {isCreatingFolder && (
                    <div className="flex items-center gap-2 bg-white border border-amber-300 rounded-2xl p-3 shadow-md">
                      <Folder className="w-5 h-5 fill-amber-400 text-amber-500 shrink-0" />
                      <input
                        type="text"
                        autoFocus
                        value={newFolderNameInput}
                        onChange={(e) => setNewFolderNameInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleCreateNewFolder();
                          if (e.key === 'Escape') setIsCreatingFolder(false);
                        }}
                        placeholder={
                          currentFolderPath
                            ? `Νέος υποφάκελος μέσα σε «${currentFolderPath}» (π.χ. Α1, Β1, Γ1, Γ2)...`
                            : 'Όνομα νέου φακέλου (π.χ. Γυμνάσιο Αρναίας, Άλγεβρα)...'
                        }
                        className="flex-1 text-sm text-slate-800 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-[#234978]"
                      />
                      <button
                        onClick={handleCreateNewFolder}
                        className="px-4 py-1.5 rounded-xl bg-[#234978] hover:bg-blue-600 text-white text-xs font-bold cursor-pointer"
                      >
                        Δημιουργία
                      </button>
                      <button
                        onClick={() => setIsCreatingFolder(false)}
                        className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  {/* Search Field + Sort Toggle (Alphabetical / Date) + View Toggle (Icons / List) */}
                  <div className="space-y-2.5">
                    <div className="bg-white/95 border border-slate-200/90 rounded-2xl px-3.5 py-2.5 shadow-2xs bn-library-cascade-2">
                      <div className="flex items-center justify-between gap-3 flex-wrap">
                        {/* Search Input */}
                        <div className="relative flex-1 min-w-[220px]">
                          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={librarySearchQuery}
                            onChange={(e) => setLibrarySearchQuery(e.target.value)}
                            placeholder="Αναζήτηση σε σημειώσεις, φακέλους ή #tags..."
                            className="w-full pl-9 pr-8 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#234978]"
                          />
                          {librarySearchQuery && (
                            <button
                              onClick={() => setLibrarySearchQuery('')}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        {/* Right Controls: Live PDF Collection + Favorites + Sort (Alphabetical vs Date) + View Mode (Icons vs List) */}
                        <div className="flex items-center gap-2.5 flex-wrap">
                          {/* Live PDF Collection Toggle Button */}
                          <button
                            type="button"
                            onClick={() => {
                              navigateToLibraryFolder(
                                isLivePdfCollectionActive ? null : LIVE_PDF_LIBRARY_FOLDER_KEY,
                                true
                              );
                              if (!isLivePdfCollectionActive) {
                                setShowLibraryFavoritesOnly(false);
                              }
                            }}
                            className={`hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer focus:outline-none ${
                              isLivePdfCollectionActive
                                ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                                : 'bg-emerald-50/85 hover:bg-emerald-100 text-emerald-900 border-emerald-200/95'
                            }`}
                            title="Συλλογή Live PDF: Προβολή όλων των διαδραστικών αρχείων με σύνδεσμο μαθητή (?live=...)"
                          >
                            <span>Live PDF</span>
                            {totalLivePdfCount > 0 && (
                              <span
                                className={`px-1.5 py-0.2 rounded-[5px] text-[10px] font-extrabold tabular-nums ${
                                  isLivePdfCollectionActive
                                    ? 'bg-white/20 text-white'
                                    : 'bg-emerald-200/85 text-emerald-950'
                                }`}
                              >
                                {totalLivePdfCount}
                              </span>
                            )}
                          </button>

                          {/* Favorites Toggle Button */}
                          <button
                            type="button"
                            onClick={() => setShowLibraryFavoritesOnly((v: any) => !v)}
                            className={`hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer focus:outline-none ${
                              showLibraryFavoritesOnly
                                ? 'bg-amber-400 text-slate-900 border-amber-500 shadow-xs'
                                : 'bg-amber-50/80 hover:bg-amber-100 text-amber-800 border-amber-200/90'
                            }`}
                            title="Προβολή μόνο των Αγαπημένων φακέλων και σημειώσεων"
                          >
                            <Star
                              className={`w-3.5 h-3.5 ${
                                showLibraryFavoritesOnly
                                  ? 'fill-slate-900 text-slate-900'
                                  : 'fill-amber-400 text-amber-500'
                              }`}
                            />
                            <span>Αγαπημένα</span>
                            {totalFavoritesCount > 0 && (
                              <span
                                className={`px-1.5 py-0.2 rounded-[5px] text-[10px] font-extrabold tabular-nums ${
                                  showLibraryFavoritesOnly
                                    ? 'bg-slate-900/15 text-slate-900'
                                    : 'bg-amber-200/80 text-amber-900'
                                }`}
                              >
                                {totalFavoritesCount}
                              </span>
                            )}
                          </button>

                          {/* Sort Selector (Left of View Toggle) — 2nd click on active sort toggles Ascending / Descending */}
                          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/80 text-xs">
                            <span className="flex items-center px-1.5 text-slate-400">
                              <ArrowUpDown className="w-3.5 h-3.5" />
                            </span>
                            <button
                              onClick={() => handleSelectLibrarySort('alpha')}
                              title="Ταξινόμηση Αλφαβητικά (2ο κλικ: Αύξουσα Α→Ω ↔ Φθίνουσα Ω→Α)"
                              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold transition cursor-pointer ${
                                librarySortBy === 'alpha'
                                  ? 'bg-white text-[#234978] shadow-2xs'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              <span>Αλφαβητικά</span>
                              {librarySortBy === 'alpha' && (
                                <span className="text-[10px] font-bold leading-none">
                                  {librarySortAsc ? '↑' : '↓'}
                                </span>
                              )}
                            </button>
                            <button
                              onClick={() => handleSelectLibrarySort('date')}
                              title="Ταξινόμηση κατά Ημερομηνία (2ο κλικ: Φθίνουσα ↔ Αύξουσα)"
                              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold transition cursor-pointer ${
                                librarySortBy === 'date'
                                  ? 'bg-white text-[#234978] shadow-2xs'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              <span>Ημερομηνία</span>
                              {librarySortBy === 'date' && (
                                <span className="text-[10px] font-bold leading-none">
                                  {librarySortAsc ? '↑' : '↓'}
                                </span>
                              )}
                            </button>
                            <button
                              onClick={() => handleSelectLibrarySort('size')}
                              title="Ταξινόμηση κατά Μέγεθος (2ο κλικ: Φθίνουσα ↔ Αύξουσα)"
                              className={`hidden sm:flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold transition cursor-pointer ${
                                librarySortBy === 'size'
                                  ? 'bg-white text-[#234978] shadow-2xs'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              <span>Μέγεθος</span>
                              {librarySortBy === 'size' && (
                                <span className="text-[10px] font-bold leading-none">
                                  {librarySortAsc ? '↑' : '↓'}
                                </span>
                              )}
                            </button>
                          </div>

                          {/* View Mode Toggle: Icons (Grid) vs List */}
                          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/80 text-xs">
                            <button
                              onClick={() => {
                                setLibraryLayoutMode('grid');
                                try {
                                  localStorage.setItem('bestnotes_lib_layout_v1', 'grid');
                                } catch {
                                  // ignore
                                }
                              }}
                              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-semibold transition cursor-pointer ${
                                libraryLayoutMode === 'grid'
                                  ? 'bg-[#234978] text-white shadow-2xs'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                              title="Προβολή σε Εικονίδια (Grid)"
                            >
                              <LayoutGrid className="w-3.5 h-3.5" />
                              <span>Εικονίδια</span>
                            </button>
                            <button
                              onClick={() => {
                                setLibraryLayoutMode('list');
                                try {
                                  localStorage.setItem('bestnotes_lib_layout_v1', 'list');
                                } catch {
                                  // ignore
                                }
                              }}
                              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-semibold transition cursor-pointer ${
                                libraryLayoutMode === 'list'
                                  ? 'bg-[#234978] text-white shadow-2xs'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                              title="Προβολή σε Λίστα (List)"
                            >
                              <List className="w-3.5 h-3.5" />
                              <span>Λίστα</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Subject & #Tag Quick Filter Chips Bar (hidden on narrow mobile screens) */}
                    {libraryFilterChips.length > 0 && (
                      <div className="hidden sm:flex items-center gap-2 flex-wrap px-0.5 bn-library-cascade-3">
                        <button
                          type="button"
                          onClick={() => setActiveLibrarySubjectFilter('all')}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                            effSubjectFilter === 'all'
                              ? 'bg-[#234978] border-[#234978] text-white shadow-2xs'
                              : 'bg-white/90 hover:bg-slate-50 border-slate-200/90 text-slate-600'
                          }`}
                        >
                          <span>Όλα ({scopeNotebooksForChips.length})</span>
                        </button>
                        {libraryFilterChips.map((chip) => {
                          const isActive = effSubjectFilter === chip.key;
                          return (
                            <button
                              key={chip.key}
                              type="button"
                              onClick={() =>
                                setActiveLibrarySubjectFilter(isActive ? 'all' : chip.key)
                              }
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                                isActive
                                  ? 'bg-[#234978] border-[#234978] text-white shadow-2xs'
                                  : 'bg-white/90 hover:bg-slate-50 border-slate-200/90 text-slate-700'
                              }`}
                              title={
                                chip.isSubject
                                  ? `Φιλτράρισμα σημειώσεων: ${chip.label}`
                                  : `Φιλτράρισμα με tag ${chip.label}`
                              }
                            >
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{
                                  backgroundColor: isActive ? '#93c5fd' : chip.color,
                                }}
                              />
                              <span>
                                {chip.label} ({chip.count})
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Collapsible Tutorial Videos Strip directly before Recently Opened (Home Screen) */}
                  {currentFolderPath === '' &&
                    !isLivePdfCollectionActive &&
                    !query &&
                    !showLibraryFavoritesOnly &&
                    effSubjectFilter === 'all' && (
                      <TutorialVideosStrip
                        onOpenTutorialVideo={(videoId) => openTutorialModal?.({ videoId })}
                        onShowToast={showToast}
                      />
                    )}

                  {/* Recently Opened Strip on Home Screen (Larger Vertical Thumbnails for 1-Tap Resume) */}
                  <RecentlyOpenedStrip
                    recentlyOpenedNotebooks={recentlyOpenedNotebooks}
                    recentOpenedAtMap={recentOpenedAtMap}
                    resolvePageBackgroundUrl={resolvePageBackgroundUrl}
                    resolveNotebookSpineColor={resolveNotebookSpineColor}
                    getNotebookSizeBytes={getNotebookSizeBytes}
                    formatNotebookSizeLabel={formatNotebookSizeLabel}
                    formatRecentRelativeLabel={formatRecentRelativeLabel}
                    onOpenNotebook={openNotebookDirectly}
                    onOpenTutorialVideo={openTutorialModal}
                    onNotebookPointerDrag={startLibraryNotebookPointerDrag}
                    onThumbPointerEnter={handleLibraryThumbPointerEnter}
                    onClearThumbHover={clearLibraryThumbHoverPreview}
                    isLoading={shouldShowRecentLoadingSkeleton}
                  />

                  {/* =================================================================
                      MODE A: ICONS VIEW (GRID) — Folder Icons & 1st-Page Note Thumbnails
                     ================================================================= */}
                  {libraryLayoutMode === 'grid' ? (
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
                            {visibleFolders.map((folder) => {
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
                                            Δημόσιο
                                          </span>
                                        )}
                                        {!isLockedShowcaseFolder && (
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              toggleFolderFavorite(folder.path);
                                            }}
                                            className={`p-1.5 rounded-lg border transition cursor-pointer focus:outline-none backdrop-blur-xs ${
                                              folder.favorite
                                                ? 'bg-amber-50/95 border-amber-300 text-amber-500 hover:bg-amber-100'
                                                : 'bg-white/75 border-white/80 text-slate-500 hover:text-amber-500 hover:bg-white'
                                            }`}
                                            title={
                                              folder.favorite
                                                ? 'Αφαίρεση από τα Αγαπημένα'
                                                : 'Προσθήκη στα Αγαπημένα'
                                            }
                                          >
                                            <Star
                                              className={`w-3.5 h-3.5 ${
                                                folder.favorite
                                                  ? 'fill-amber-400 text-amber-500'
                                                  : ''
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
                                            (fp) =>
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
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              openFolderEditorModal(folder);
                                            }}
                                            className="p-1.5 rounded-lg bg-white/75 hover:bg-[#234978] text-slate-700 hover:text-white border border-white/80 transition cursor-pointer focus:outline-none backdrop-blur-xs"
                                            title={`Επεξεργασία φακέλου "${folder.name}" (Όνομα, Χρώμα, Εικονίδιο, Μετακίνηση)`}
                                          >
                                            <Pen className="w-3.5 h-3.5" />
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
                                      {folder.name}
                                    </p>
                                    <p className="text-[11px] font-medium text-slate-600 truncate">
                                      {folder.subfolderCount > 0
                                        ? `${folder.subfolderCount} ${
                                            folder.subfolderCount === 1 ? 'υποφάκελος' : 'υποφάκελοι'
                                          } • `
                                        : ''}
                                      {folder.count} {folder.count === 1 ? 'αρχείο' : 'αρχεία'} (
                                      {formatNotebookSizeLabel(folder.totalBytes)})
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
                            title="Σύρε (Drag & Drop) ή πάτα εδώ για άνοιγμα .bestNotes, .pdf, .png, .jpg, .gif"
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
                                .bestNotes • .pdf • .png • .jpg • .gif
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
                            : visibleNotebooks.map((nb) => {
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
                                          {Array.from(folderMap.keys())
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
                  ) : (
                    /* =================================================================
                       MODE B: LIST VIEW — Compact Rows with Mini Folder Icon / Note Preview,
                       Pencil Edit (Direct Open) & Red Trash Delete on the Right
                       ================================================================= */
                    <div
                      key={`list-${activeLibraryFolder || 'root'}`}
                      className="space-y-3"
                    >
                      {/* Folders in List Mode — Adaptive 1-col / 2-col on wide screens */}
                      {visibleFolders.length > 0 && (
                        <div className="grid grid-cols-1 xl:grid-cols-2 gap-2.5 bn-library-cascade-4">
                          {visibleFolders.map((folder) => {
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
                                    {folder.name}
                                  </p>
                                  {isShowcaseRoot && (
                                    <span className="shrink-0 text-[10px] font-bold tracking-wide text-slate-600/80 whitespace-nowrap">
                                      Δημόσιο
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-slate-500">
                                  Φάκελος •{' '}
                                  {folder.subfolderCount > 0
                                    ? `${folder.subfolderCount} ${
                                        folder.subfolderCount === 1 ? 'υποφάκελος' : 'υποφάκελοι'
                                      } • `
                                    : ''}
                                  {folder.count} {folder.count === 1 ? 'αρχείο' : 'αρχεία'} (
                                  {formatNotebookSizeLabel(folder.totalBytes)})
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
                                      (fp) =>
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
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        openFolderEditorModal(folder);
                                      }}
                                      className="p-2 rounded-xl bg-slate-100 hover:bg-[#234978] text-slate-700 hover:text-white transition cursor-pointer focus:outline-none"
                                      title={`Επεξεργασία φακέλου "${folder.name}" (Όνομα, Χρώμα, Εικονίδιο, Θέση)`}
                                    >
                                      <Pen className="w-4 h-4" />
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
                        title="Σύρε (Drag & Drop) ή πάτα εδώ για άνοιγμα .bestNotes, .pdf, .png, .jpg, .gif"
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
                              .bestNotes • .pdf • .png • .jpg • .gif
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
                        : visibleNotebooks.map((nb) => {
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
                  )}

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
                      const allFolders = Array.from(folderMap.values()).filter(
                        (f) => isAdminUser || !isShowcaseFolderPath(f.path, showcaseFolderName)
                      );
                      const childrenByParent = new Map<string, typeof allFolders>();
                      for (const f of allFolders) {
                        const pKey = f.parentPath || '';
                        const arr = childrenByParent.get(pKey) || [];
                        arr.push(f);
                        childrenByParent.set(pKey, arr);
                      }
                      for (const arr of childrenByParent.values()) {
                        arr.sort((a, b) => a.name.localeCompare(b.name, 'el'));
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

                  {/* Edit Folder Modal (Name + 12 Preset Names + 10 Colors + 20 Icons + Parent Folder Move + Favorite Star) */}
                  <FolderEditModal
                    editingFolderModal={editingFolderModal}
                    folderMap={folderMap}
                    onClose={() => setEditingFolderModal(null)}
                    onUpdateModal={setEditingFolderModal}
                    onSave={saveOrMoveFolderHierarchy}
                  />

                  {/* Delete Notebook Confirmation Modal */}
                  <LibraryDeleteModal
                    pendingDeleteNotebook={pendingDeleteNotebook}
                    onCancel={() => setPendingDeleteNotebook(null)}
                    onConfirm={confirmDeleteNotebook}
                  />
                  </div>
                    </div>
                  </div>

                  {/* Top-Level Library Overlays (above both Left Tree Sidebar and Right Main Pane) */}
                  {libraryThumbHoverPreview &&
                    !draggingLibraryNbId &&
                    (() => {
                      const previewNb = notebooks.find(
                        (n) => n.id === libraryThumbHoverPreview.nbId
                      );
                      if (!previewNb) return null;
                      const p0 = previewNb.pages[0];
                      const pW = getPageLogicalWidth(p0);
                      const pH = getPageLogicalHeight(p0);
                      const isLandscape = pW > pH;
                      const winW = typeof window !== 'undefined' ? window.innerWidth : 1280;
                      const winH = typeof window !== 'undefined' ? window.innerHeight : 800;
                      const maxPreviewH = Math.min(580, Math.max(380, winH - 120));
                      const desiredW = isLandscape ? 540 : 410;
                      const rawH = Math.round((desiredW * pH) / Math.max(1, pW));
                      const pageH = Math.min(maxPreviewH, rawH);
                      const cardW =
                        rawH > maxPreviewH
                          ? Math.round((pageH * pW) / Math.max(1, pH))
                          : desiredW;
                      const left = Math.max(
                        16,
                        Math.min(libraryThumbHoverPreview.anchorRight + 16, winW - cardW - 36)
                      );
                      const top = Math.max(
                        52,
                        Math.min(libraryThumbHoverPreview.anchorTop - 24, winH - pageH - 80)
                      );
                      const p0PreviewUrl = resolvePageBackgroundUrl(previewNb.id, p0, 'full');
                      return (
                        <div
                          style={{ left, top }}
                          className="fixed z-[9990] pointer-events-none rounded-2xl bg-white/98 border border-slate-200/95 shadow-[0_20px_50px_rgba(15,23,42,0.22)] p-2.5 bn-fast-fade-in"
                        >
                          <LibraryNoteMiniThumb
                            notebookId={previewNb.id}
                            title={previewNb.title}
                            updatedAt={previewNb.updatedAt}
                            coverColor={resolveNotebookSpineColor(previewNb)}
                            firstPage={p0}
                            p0BgUrl={p0PreviewUrl}
                            variant="preview"
                            style={{ width: cardW, height: pageH }}
                          />
                          <div className="mt-2 px-0.5 flex items-center justify-between gap-2" style={{ maxWidth: cardW }}>
                            <span className="text-xs font-bold text-[#0f172a] truncate">
                              {previewNb.title}
                            </span>
                            <span className="text-[10.5px] font-semibold text-slate-400 shrink-0">
                              {previewNb.pages.length} {previewNb.pages.length === 1 ? 'σελ.' : 'σελ.'}
                            </span>
                          </div>
                        </div>
                      );
                    })()}

                  {/* Floating Ghost Card while Dragging a Notebook in Library (always above Sidebar & Main Pane) */}
                  {libraryTouchDrag && (() => {
                    const isTrashDrop = dragOverFolderName === '__TRASH__';
                    const resolvedDropDest =
                      dragOverFolderName === '__ROOT__' ? '' : dragOverFolderName || '';
                    const isMeaningfulDrop =
                      isTrashDrop ||
                      (dragOverFolderName !== null &&
                        (libraryTouchDrag.isCopyMode ||
                          resolvedDropDest !== libraryTouchDrag.sourceFolder));
                    const destDisplayName = isTrashDrop
                      ? 'Κάδος'
                      : dragOverFolderName === '__ROOT__'
                      ? 'Βιβλιοθήκη'
                      : dragOverFolderName || '';
                    const ghostSpineColor = libraryTouchDrag.sourceFolder
                      ? folderMap.get(libraryTouchDrag.sourceFolder)?.color || '#f59e0b'
                      : libraryTouchDrag.coverColor || '#234978';
                    return (
                      <div
                        style={{
                          left: libraryTouchDrag.currX,
                          top: libraryTouchDrag.currY,
                          pointerEvents: 'none',
                        }}
                        className="fixed z-[9999] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center select-none"
                      >
                        <div
                          className={`w-28 h-36 rounded-r-xl rounded-l-md bg-[#fffdf7] border-2 shadow-2xl relative overflow-hidden flex flex-col items-center justify-center px-2 text-center opacity-95 scale-105 ${
                            isTrashDrop
                              ? 'border-rose-500'
                              : libraryTouchDrag.isCopyMode
                              ? 'border-sky-600'
                              : 'border-[#234978]'
                          }`}
                        >
                          <div
                            className="absolute left-0 top-0 bottom-0 w-2.5"
                            style={{ backgroundColor: isTrashDrop ? '#e11d48' : ghostSpineColor }}
                          />
                          {!isTrashDrop && libraryTouchDrag.isCopyMode && (
                            <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-sky-600 text-white text-xs font-extrabold flex items-center justify-center shadow-sm">
                              +
                            </span>
                          )}
                          <FileText
                            className={`w-7 h-7 mb-1.5 ml-1 ${
                              isTrashDrop ? 'text-rose-600' : 'text-[#234978]'
                            }`}
                          />
                          <span className="text-[11px] font-bold text-[#1b2a4a] line-clamp-2 ml-1">
                            {libraryTouchDrag.title}
                          </span>
                        </div>
                        <div
                          className={`mt-1.5 px-3 py-1 rounded-full text-[11px] font-bold shadow-lg whitespace-nowrap ${
                            isTrashDrop
                              ? 'bg-rose-600 text-white ring-2 ring-white'
                              : libraryTouchDrag.isCopyMode
                              ? 'bg-sky-600 text-white ring-2 ring-white'
                              : isMeaningfulDrop
                              ? 'bg-emerald-600 text-white ring-2 ring-white'
                              : 'bg-[#1b2a4a]/92 text-white'
                          }`}
                        >
                          {isTrashDrop
                            ? '🗑️ Μεταφορά στον Κάδο'
                            : libraryTouchDrag.isCopyMode
                            ? dragOverFolderName
                              ? `➕ Αντιγραφή σε «${destDisplayName}»`
                              : '➕ Αντιγραφή (σύρε σε φάκελο)'
                            : isMeaningfulDrop
                            ? `↪ Μετακίνηση σε «${destDisplayName}»`
                            : '↪ Μετακίνηση · +Shift Αντιγραφή'}
                        </div>
                      </div>
                    );
                  })()}
                </>
              );
            })()}
        </div>
  );
};

export default LibraryWorkspaceView;
