import React, { useCallback, useEffect, useState } from "react";
import { ACIDS_NOTEBOOK_ID, BASES_NOTEBOOK_ID, CELL_BIOLOGY_NOTEBOOK_ID, CONDUCTORS_CURRENT_NOTEBOOK_ID, DAVINCI_NOTEBOOK_ID, EINSTEIN_NOTEBOOK_ID, ELECTRICAL_RESISTANCE_NOTEBOOK_ID, ELECTRIC_CIRCUIT_NOTEBOOK_ID, PHOTOSYNTHESIS_NOTEBOOK_ID, VOLCANO_NOTEBOOK_ID, WATER_CHEMISTRY_NOTEBOOK_ID, WATER_PHASES_NOTEBOOK_ID, WATER_PHASE_CHANGES_NOTEBOOK_ID, WEIGHT_NOTEBOOK_ID } from "../../data/seedIds";
import { ArrowUpDown, Check, ChevronDown, ChevronRight, ClipboardList, Copy, Download, Eye, FileText, Folder, FolderInput, FolderPlus, Globe, GraduationCap, Home, LayoutGrid, Link2, List, PanelLeft, PanelLeftClose, Pen, Play, Plus, RefreshCw, RotateCcw, Search, Settings, Share2, Sparkles, Star, Tag, Trash2, Upload, X } from "lucide-react";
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
import {
  LibraryFolderTreeSidebar,
  WORKSHEETS_LIBRARY_FOLDER_KEY,
  isWorksheetNotebookForLibrary,
} from "./components/LibraryFolderTreeSidebar";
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

import { LibraryGridView } from "./components/LibraryGridView";
import { LibraryListView } from "./components/LibraryListView";
import { LibraryFileGearDropdown } from "./components/LibraryFileGearDropdown";
import {
  isVirtualLibraryFolderSentinel,
  sanitizePersistedFolderPath,
} from "../../utils/notebookRepairAndFolders";
import { LanguageSwitcher } from "../../i18n/LanguageSwitcher";
import {
  buildCommunityAdminEditNotebookId,
  registerCommunityAdminEditSession,
} from "../community/communityAdminSync";

const LazyCommunityHubView = React.lazy(
  () => import("../community/CommunityHubView")
);
const LazyTeacherPortalView = React.lazy(
  () => import("../teacherPortal/TeacherPortalView")
);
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
    canViewAdminWorkspace,
    adminWorkspaceOwnerUid,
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
    enterAdminViewerMode,
    enterStudentLivePdfView,
    isAdminViewerMode,
    isLoadingAdminViewer,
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
    anchorRect?: { top: number; left: number; right: number; bottom: number; width: number; height: number } | null;
  } | null>(null);
  const [isCreatingFolder, setIsCreatingFolder] = useState<boolean>(false);
  const [newFolderNameInput, setNewFolderNameInput] = useState<string>("");
  const [pendingDeleteNotebook, setPendingDeleteNotebook] = useState<Notebook | null>(null);
  const [libraryTagInputDraft, setLibraryTagInputDraft] = useState<string>("");
  const [showRecycleBinBar, setShowRecycleBinBar] = useState<boolean>(false);
  const [showCommunityHub, setShowCommunityHub] = useState<boolean>(false);
  const [showTeacherPortal, setShowTeacherPortal] = useState<boolean>(false);
  const [communityPublishNbId, setCommunityPublishNbId] = useState<string | null>(null);

  useEffect(() => {
    const onOpenTeacher = () => {
      setShowCommunityHub(false);
      setShowTeacherPortal(true);
    };
    const onReturnToLibraryRoot = () => {
      setShowTeacherPortal(false);
      setShowCommunityHub(false);
      setShowLibraryTreeSidebar(false);
    };
    window.addEventListener('eb-open-teacher-portal', onOpenTeacher);
    window.addEventListener('eb-return-to-library-root', onReturnToLibraryRoot);
    return () => {
      window.removeEventListener('eb-open-teacher-portal', onOpenTeacher);
      window.removeEventListener('eb-return-to-library-root', onReturnToLibraryRoot);
    };
  }, []);

  const openCommunityPublishForNotebook = useCallback((nbId: string) => {
    setCommunityPublishNbId(nbId);
    setShowCommunityHub(true);
  }, []);

  const handleCloneCommunityNotebooks = useCallback(
    (clones: Notebook[], folderName?: string) => {
      if (!clones.length) return;
      if (folderName) {
        const exists = (customFolders || []).some(
          (f: CustomFolderMeta) => f.name.toLowerCase() === folderName.toLowerCase()
        );
        if (!exists && commitUserFoldersChange) {
          commitUserFoldersChange([
            ...(customFolders || []),
            { name: folderName, color: '#4a6278', icon: 'folder', favorite: false },
          ]);
        }
      }
      const nextList = [...clones, ...(notebooksRef.current || [])];
      setNotebooks(nextList);
      clones.forEach((c) => {
        userEditedInSessionRef?.current?.add(c.id);
        if (currentUser && pushNotebookToCloudTracked) {
          pushNotebookToCloudTracked(currentUser.uid, c);
        }
      });
      if (userEditedInSessionRef?.current) {
        saveUserEditedSessionIds(userEditedInSessionRef.current);
      }
    },
    [commitUserFoldersChange, currentUser, customFolders, notebooksRef, pushNotebookToCloudTracked, setNotebooks, userEditedInSessionRef]
  );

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

  if (showTeacherPortal) {
    return (
      <React.Suspense
        fallback={
          <div className="min-h-screen w-full bg-[#f7f5f0] flex items-center justify-center text-xs font-bold text-[#5a7691]">
            Φόρτωση Πάνελ Διαχείρισης Καθηγητή...
          </div>
        }
      >
        <LazyTeacherPortalView
          currentUser={currentUser}
          isAdminViewerMode={Boolean(isAdminViewerMode)}
          adminOwnerUid={isAdminViewerMode ? adminWorkspaceOwnerUid : undefined}
          teacherWorksheets={notebooks.filter(
            (n) =>
              !isShowcaseNotebook(n) &&
              !n.id.startsWith('sandbox-') &&
              n.pages.some((p) => (p.worksheetBlocks?.length || 0) > 0)
          )}
          onOpenWorksheetNotebook={(nb) => {
            setShowTeacherPortal(false);
            if (!openNotebookIds.includes(nb.id)) setOpenNotebookIds((p: any) => [...p, nb.id]);
            setActiveNotebookId(nb.id);
            setActivePageIndex(0);
            activeDrawingPageIndexRef.current = 0;
            panRef.current = { x: 0, y: 0 };
            setPan({ x: 0, y: 0 });
            setViewMode('editor');
          }}
          onBackToLibrary={() => {
            setShowLibraryTreeSidebar(false);
            setShowTeacherPortal(false);
          }}
          showToast={showToast}
        />
      </React.Suspense>
    );
  }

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
              const isWorksheetsCollectionActive =
                activeLibraryFolder === WORKSHEETS_LIBRARY_FOLDER_KEY;
              const isVirtualCollectionActive =
                isLivePdfCollectionActive || isWorksheetsCollectionActive;
              const currentFolderPath = isVirtualCollectionActive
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
                if (!norm || isVirtualLibraryFolderSentinel(norm)) return;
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

              const activeCustomFolderPaths = new Set<string>();
              const deletedCustomFolderPaths = new Set<string>();
              for (const cf of customFolders) {
                const nf = normalizeFolderPath(cf.name);
                if (!nf) continue;
                if (cf.deleted) {
                  deletedCustomFolderPaths.add(nf);
                } else {
                  activeCustomFolderPaths.add(nf);
                }
              }
              const isDeletedByFolderTombstone = (rawPath: string): boolean => {
                const norm = normalizeFolderPath(rawPath);
                if (!norm || activeCustomFolderPaths.has(norm)) return false;
                if (deletedCustomFolderPaths.has(norm)) return true;
                const parts = norm.split('/');
                let acc = '';
                for (let i = 0; i < parts.length - 1; i++) {
                  acc = acc ? `${acc}/${parts[i]}` : parts[i];
                  if (deletedCustomFolderPaths.has(acc) && !activeCustomFolderPaths.has(acc)) {
                    return true;
                  }
                }
                return false;
              };

              for (const nb of notebooks) {
                if (nb.folderStyles && typeof nb.folderStyles === 'object') {
                  const nbFolderNorm = normalizeFolderPath(nb.folder || '');
                  for (const [stPath, stMeta] of Object.entries(nb.folderStyles)) {
                    const normSt = normalizeFolderPath(stPath);
                    if (!normSt || !stMeta) continue;
                    // Never resurrect a deleted/renamed folder from stale notebook folderStyles
                    if (isDeletedByFolderTombstone(normSt)) continue;
                    // Only allow nb.folderStyles to populate folders that actually own this notebook
                    // (or already exist as active customFolders) — prevents ghost empty folders after rename/move
                    const belongsToNotebook =
                      Boolean(nbFolderNorm) &&
                      (nbFolderNorm === normSt || nbFolderNorm.startsWith(`${normSt}/`));
                    if (!belongsToNotebook && !activeCustomFolderPaths.has(normSt)) continue;
                    ensureFolderHierarchy(normSt, stMeta.updatedAt || nb.updatedAt, {
                      name: normSt,
                      updatedAt: stMeta.updatedAt || nb.updatedAt || '',
                      color: stMeta.color,
                      icon: stMeta.icon,
                      favorite: stMeta.favorite,
                    });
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
                notebooks.filter((nb) => !nb.id.startsWith('sandbox-') && nb.favorite).length;
              const totalLivePdfCount = notebooks.filter(
                (nb) => !nb.id.startsWith('sandbox-') && isNotebookPublishedAsLivePdf(nb)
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
                if (nb.id.startsWith('sandbox-')) return false;
                if (isLivePdfCollectionActive && !isNotebookPublishedAsLivePdf(nb)) return false;
                if (isWorksheetsCollectionActive && !isWorksheetNotebookForLibrary(nb)) return false;
                if (showLibraryFavoritesOnly && !nb.favorite) return false;
                if (isVirtualCollectionActive || !currentFolderPath) return true;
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
                  if (isVirtualCollectionActive) {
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
                  if (nb.id.startsWith('sandbox-')) {
                    return false;
                  }
                  if (isLivePdfCollectionActive && !isNotebookPublishedAsLivePdf(nb)) {
                    return false;
                  }
                  if (isWorksheetsCollectionActive && !isWorksheetNotebookForLibrary(nb)) {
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
                  if (!showLibraryFavoritesOnly && !isVirtualCollectionActive) {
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
                !isVirtualCollectionActive &&
                !query &&
                !showLibraryFavoritesOnly &&
                effSubjectFilter === 'all' &&
                notebooks.length > 0
                  ? notebooks
                      .filter((nb) => {
                        if (nb.id.startsWith('sandbox-')) {
                          return false;
                        }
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
                !isVirtualCollectionActive &&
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
                if (!nb.id.startsWith('sandbox-')) {
                  recordNotebookOpened(nb.id);
                }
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

              const openFolderEditorModal = (
                folder: {
                  path: string;
                  name: string;
                  parentPath: string;
                  color?: string;
                  icon?: string;
                  favorite?: boolean;
                },
                anchorRect?: { top: number; left: number; right: number; bottom: number; width: number; height: number } | null
              ) => {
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
                  anchorRect: anchorRect || null,
                });
              };

              const saveOrMoveFolderHierarchy = (
                originalPath: string,
                newLeafName: string,
                newParentPath: string,
                nextColor?: string,
                nextIcon?: string,
                nextFav?: boolean,
                silent?: boolean
              ): string | undefined => {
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
                  if (!silent) {
                    showToast(
                      `🌐 Ενημερώθηκε ο δημόσιος φάκελος Demo «${newFullPath}» για όλους τους χρήστες!`
                    );
                  }
                  return newFullPath;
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
                    if (normOrig !== newFullPath) {
                      for (const key of Object.keys(nextStyles)) {
                        const nk = normalizeFolderPath(key);
                        if (nk === normOrig || nk.startsWith(`${normOrig}/`)) {
                          delete nextStyles[key];
                        }
                      }
                    }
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
                    if (normOrig !== newFullPath) {
                      for (const key of Object.keys(nextStyles)) {
                        const nk = normalizeFolderPath(key);
                        if (nk === normOrig || nk.startsWith(`${normOrig}/`)) {
                          delete nextStyles[key];
                        }
                      }
                    }
                    movedNbs.push({
                      ...nb,
                      folder: targetNbFolder,
                      folderStyles: nextStyles,
                      updatedAt: nowIso,
                    });
                  } else if (normOrig !== newFullPath && nb.folderStyles && typeof nb.folderStyles === 'object') {
                    // Clean up stale folderStyles references to the renamed folder on unrelated notebooks
                    const staleKeys = Object.keys(nb.folderStyles).filter((k) => {
                      const nk = normalizeFolderPath(k);
                      return nk === normOrig || nk.startsWith(`${normOrig}/`);
                    });
                    if (staleKeys.length > 0) {
                      userEditedInSessionRef.current.add(nb.id);
                      const nextStyles = { ...nb.folderStyles };
                      for (const k of staleKeys) delete nextStyles[k];
                      movedNbs.push({
                        ...nb,
                        folderStyles: nextStyles,
                        updatedAt: nowIso,
                      });
                    }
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
                if (!silent) {
                  showToast(`✅ Αποθηκεύτηκε ο φάκελος «${newFullPath.replace(/\//g, ' › ')}»!`);
                }
                return newFullPath;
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
                // Move any notebooks inside this folder (or its subfolders) to its parent folder so no user work is lost,
                // and strip stale folderStyles references to the deleted folder from all notebooks.
                const movedNbs: Notebook[] = [];
                for (const nb of notebooks) {
                  const nbF = normalizeFolderPath(nb.folder || '');
                  const isInsideDeleted = nbF === normTarget || nbF.startsWith(`${normTarget}/`);
                  const staleStyleKeys =
                    nb.folderStyles && typeof nb.folderStyles === 'object'
                      ? Object.keys(nb.folderStyles).filter((k) => {
                          const nk = normalizeFolderPath(k);
                          return nk === normTarget || nk.startsWith(`${normTarget}/`);
                        })
                      : [];
                  if (isInsideDeleted || staleStyleKeys.length > 0) {
                    userEditedInSessionRef.current.add(nb.id);
                    const nextStyles =
                      staleStyleKeys.length > 0 && nb.folderStyles
                        ? { ...nb.folderStyles }
                        : nb.folderStyles;
                    if (nextStyles && staleStyleKeys.length > 0) {
                      for (const k of staleStyleKeys) delete nextStyles[k];
                    }
                    movedNbs.push({
                      ...nb,
                      ...(isInsideDeleted ? { folder: parentOfDeleted } : {}),
                      ...(staleStyleKeys.length > 0 ? { folderStyles: nextStyles } : {}),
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
                    isWorksheetsCollectionActive={isWorksheetsCollectionActive}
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
                  {/* Top Header Block: Row 1 = Tree + Breadcrumb (left) & GR Language Switcher (far right); Row 2 = Actions aligned far right */}
                  <div className="flex flex-col gap-3 bn-library-cascade-1">
                    <div className="flex items-start justify-between gap-3 w-full">
                      <div className="min-w-0">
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
                            setShowCommunityHub(false);
                            navigateToLibraryFolder(null, true);
                            setShowLibraryFavoritesOnly(false);
                          }}
                          className={`flex items-center gap-1.5 text-2xl font-bold transition cursor-pointer rounded-xl px-2 py-0.5 focus:outline-none ${
                            activeLibraryFolder && dragOverFolderName === '__ROOT__'
                              ? 'bg-sky-100 text-[#234978] ring-2 ring-[#234978]'
                              : activeLibraryFolder || showLibraryFavoritesOnly || showCommunityHub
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
                        {isWorksheetsCollectionActive && (
                          <>
                            <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
                            <span className="flex items-center gap-1.5 text-xl font-bold text-[#1b2a4a] bg-[#eef3f8] border border-[#c8d6e5] px-2.5 py-0.5 rounded-lg">
                              <ClipboardList className="w-4 h-4 text-[#234978] shrink-0" />
                              <span>Φύλλα Εργασίας</span>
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

                      <div className="shrink-0">
                        <LanguageSwitcher variant="library" />
                      </div>
                    </div>

                    <div className="flex gap-1.5 sm:gap-2 flex-wrap items-center justify-start sm:justify-end w-full">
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

                      {currentUser && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowCommunityHub(false);
                            setShowTeacherPortal(true);
                          }}
                          className="flex-1 sm:flex-initial flex items-center justify-center gap-1 sm:gap-2 px-2 sm:px-4 py-2 sm:py-2.5 rounded-xl border bg-white hover:bg-[#eef3f8] border-slate-300/90 text-[#1b2a4a] text-[11.5px] sm:text-[14px] font-semibold whitespace-nowrap shadow-2xs transition cursor-pointer"
                          title="Διαχείριση Τάξης, Μαθητών, Στατιστικών & Κωδικού Καθηγητή"
                        >
                          <GraduationCap className="w-3.5 h-3.5 sm:w-[17px] sm:h-[17px] shrink-0 text-[#234978]" />
                          <span>Διαχείριση</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setShowCommunityHub((v) => !v)}
                        className={`flex-1 sm:flex-initial flex items-center justify-center gap-1 sm:gap-2 px-2 sm:px-4 py-2 sm:py-2.5 rounded-xl border text-[11.5px] sm:text-[14px] font-semibold whitespace-nowrap shadow-2xs transition cursor-pointer ${
                          showCommunityHub
                            ? 'bg-[#1b2a4a] border-[#1b2a4a] text-white'
                            : 'bg-white hover:bg-[#fdfbf7] border-slate-300/90 text-[#4a6278] hover:text-[#1b2a4a]'
                        }`}
                        title="Κοινότητα Καθηγητών — Μοιραστείτε φακέλους, σημειώσεις και φύλλα εργασίας"
                      >
                        <Globe className="w-3.5 h-3.5 sm:w-[17px] sm:h-[17px] shrink-0" />
                        <span>Κοινότητα</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setUpgradeModalContext({
                            reason: 'view_plans',
                            featureLabel: activePlan?.name || 'Επισκέπτης',
                          })
                        }
                        className="flex-1 sm:flex-initial flex items-center justify-center gap-1 sm:gap-2 px-2 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-white hover:bg-purple-50/70 border border-purple-500/80 text-purple-700 text-[11.5px] sm:text-[14px] font-semibold whitespace-nowrap shadow-2xs transition cursor-pointer"
                        data-popover-trigger="plans"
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

                      {canViewAdminWorkspace && !isAdminViewerMode && (
                        <button
                          type="button"
                          disabled={isLoadingAdminViewer}
                          onClick={() => void enterAdminViewerMode?.()}
                          title="Άνοιγμα χώρου Admin σε λειτουργία μόνο προβολής & προσομοιώσεων (μακριά από τα δικά σου αρχεία)"
                          className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 sm:py-2.5 rounded-lg bg-[#1b2a4a] hover:bg-[#234978] border border-amber-300/60 text-white text-[11.5px] sm:text-[13.5px] font-bold whitespace-nowrap shadow-xs transition cursor-pointer disabled:opacity-50"
                        >
                          <Eye className="w-3.5 h-3.5 sm:w-[17px] sm:h-[17px] text-amber-300 shrink-0" />
                          <span>{isLoadingAdminViewer ? 'Φόρτωση...' : 'Admin View'}</span>
                        </button>
                      )}

                      {!isAdminViewerMode && (
                      <button
                        onClick={() => {
                          const rawTargetFolder = sanitizePersistedFolderPath(activeLibraryFolder);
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
                      )}

                      {!isAdminViewerMode && (
                      <button
                        type="button"
                        onClick={(e) => {
                          const r = e.currentTarget.getBoundingClientRect();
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
                            anchorRect: {
                              top: r.top,
                              left: r.left,
                              right: r.right,
                              bottom: r.bottom,
                              width: r.width,
                              height: r.height,
                            },
                          });
                        }}
                        className="flex-1 sm:flex-initial flex items-center justify-center gap-1 sm:gap-2 px-2 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300/90 text-slate-700 text-[11.5px] sm:text-[14px] font-semibold whitespace-nowrap shadow-2xs transition cursor-pointer"
                      >
                        <FolderPlus className="w-3.5 h-3.5 sm:w-[17px] sm:h-[17px] text-slate-600 stroke-[2] shrink-0" />
                        <span>Νέος Φάκελος</span>
                      </button>
                      )}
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

                  {showCommunityHub ? (
                    <React.Suspense
                      fallback={
                        <div className="rounded-2xl bg-white/90 border border-slate-200 p-10 text-center text-xs font-bold text-[#5c768d]">
                          Φόρτωση Κοινότητας...
                        </div>
                      }
                    >
                      <LazyCommunityHubView
                        notebooks={notebooks.filter((n) => !isShowcaseNotebook(n) && !n.id.startsWith('sandbox-'))}
                        showcaseNotebooks={notebooks.filter((n) => isShowcaseNotebook(n))}
                        showcaseFolderName={showcaseFolderName}
                        availableFolders={Array.from(
                          new Set(
                            [
                              ...(customFolders || []).map((f: CustomFolderMeta) => f.name),
                              ...notebooks.map((n) => (n.folder || '').trim()),
                            ].filter((f) => Boolean(f) && !isShowcaseFolderPath(f, showcaseFolderName))
                          )
                        )}
                        currentUserUid={currentUser?.uid || null}
                        currentUserName={
                          currentUser?.displayName ||
                          currentUser?.email?.split('@')[0] ||
                          'Καθηγητής'
                        }
                        isAdmin={Boolean(isAdminUser)}
                        initialPublishNotebookId={communityPublishNbId}
                        onClearInitialPublish={() => setCommunityPublishNbId(null)}
                        onClose={() => {
                          setShowCommunityHub(false);
                          setCommunityPublishNbId(null);
                        }}
                        onOpenSandboxNotebook={(nb) => {
                          const nextList = [
                            nb,
                            ...(notebooksRef.current || []).filter((n) => !n.id.startsWith('sandbox-')),
                          ];
                          notebooksRef.current = nextList;
                          setNotebooks(nextList);
                          openNotebookDirectly?.(nb);
                          showToast?.(
                            '👁️ Προεπισκόπηση Κοινότητας — δοκίμασε ελεύθερα! Για αποθήκευση στη Βιβλιοθήκη σου πάτησε «Λήψη».'
                          );
                        }}
                        onOpenShowcaseNotebook={(nbId) => {
                          const target = notebooks.find((n) => n.id === nbId);
                          if (target) openNotebookDirectly?.(target);
                        }}
                        onAdminEditCommunityItem={(item, resolvedNb) => {
                          if (!isAdminUser || !currentUser?.uid) return;
                          const editNbId = buildCommunityAdminEditNotebookId(item.id);
                          const editNb: Notebook = {
                            ...resolvedNb,
                            id: editNbId,
                            folder: '',
                            updatedAt: new Date().toISOString(),
                          };
                          registerCommunityAdminEditSession(editNbId, item, currentUser.uid);
                          setNotebooks((prev) => {
                            const exists = prev.some((n) => n.id === editNbId);
                            return exists
                              ? prev.map((n) => (n.id === editNbId ? editNb : n))
                              : [editNb, ...prev];
                          });
                          openNotebookDirectly?.(editNb);
                          showToast?.(
                            '🌐 Άνοιξε για επεξεργασία (Admin) — οι αλλαγές αποθηκεύονται αυτόματα για όλους στην Κοινότητα!'
                          );
                        }}
                        onCloneNotebooksToLibrary={handleCloneCommunityNotebooks}
                        showToast={showToast}
                      />
                    </React.Suspense>
                  ) : (
                  <>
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
                    !isVirtualCollectionActive &&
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
                    <LibraryGridView ctx={ctx} viewCtx={{ handleLibraryThumbPointerEnter, clearLibraryThumbHoverPreview, normalizeFolderPath, currentFolderPath, folderMap, query, effSubjectFilter, visibleFolders, searchMatchMap, visibleNotebooks, isEffectiveSignedIn, isLibraryDataLoading, totalVisibleBytes, formatLibraryTimestamp, formatLibraryTimestampParts, openNotebookDirectly, toggleFolderFavorite, toggleNotebookFavorite, duplicateNotebookInLibrary, openFolderEditorModal, handleFolderDragOver, handleFolderDragLeave, handleFolderDrop, deleteNotebookById, deleteFolderByName, resolveNotebookSpineColor, isLibraryDropZoneActive, setIsLibraryDropZoneActive, setLibrarySearchQuery, libraryTagInputDraft, setLibraryTagInputDraft }} />
                  ) : (
                    <LibraryListView ctx={ctx} viewCtx={{ handleLibraryThumbPointerEnter, clearLibraryThumbHoverPreview, normalizeFolderPath, currentFolderPath, folderMap, query, effSubjectFilter, visibleFolders, searchMatchMap, visibleNotebooks, isEffectiveSignedIn, isLibraryDataLoading, totalVisibleBytes, formatLibraryTimestamp, formatLibraryTimestampParts, openNotebookDirectly, toggleFolderFavorite, toggleNotebookFavorite, duplicateNotebookInLibrary, openFolderEditorModal, handleFolderDragOver, handleFolderDragLeave, handleFolderDrop, deleteNotebookById, deleteFolderByName, resolveNotebookSpineColor, isLibraryDropZoneActive, setIsLibraryDropZoneActive, setLibrarySearchQuery, libraryTagInputDraft, setLibraryTagInputDraft }} />
                  )}

                  <LibraryFileGearDropdown ctx={ctx} viewCtx={{ handleLibraryThumbPointerEnter, clearLibraryThumbHoverPreview, normalizeFolderPath, currentFolderPath, folderMap, query, effSubjectFilter, visibleFolders, searchMatchMap, visibleNotebooks, isEffectiveSignedIn, isLibraryDataLoading, totalVisibleBytes, formatLibraryTimestamp, formatLibraryTimestampParts, openNotebookDirectly, toggleFolderFavorite, toggleNotebookFavorite, duplicateNotebookInLibrary, openFolderEditorModal, handleFolderDragOver, handleFolderDragLeave, handleFolderDrop, deleteNotebookById, deleteFolderByName, resolveNotebookSpineColor, isLibraryDropZoneActive, setIsLibraryDropZoneActive, setLibrarySearchQuery, libraryTagInputDraft, setLibraryTagInputDraft, openCommunityPublishForNotebook }} />
                  </>
                  )}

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
