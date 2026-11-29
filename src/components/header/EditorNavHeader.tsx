import React from "react";
import { AUTH_FLAG_STORAGE_KEY, AUTH_UID_STORAGE_KEY, SHOWCASE_ID_PREFIX, UI_SESSION_STORAGE_KEY, USER_EDITED_SESSION_STORAGE_KEY, isShowcaseNotebook, saveLibraryShelfCache, saveNotebooksToLocalAndIdb } from "../../services/storage";
import { ChevronLeft, ChevronRight, Cloud, Download, ExternalLink, Film, Home, Link2, LogIn, LogOut, Play, Plus, Redo2, RefreshCw, Share2, ShieldCheck, SlidersHorizontal, Square, Undo2, User as UserIcon, X, ZoomIn, ZoomOut } from "lucide-react";
import { resolveNotebookTutorialVideo } from "../../features/tutorials/tutorialVideosCatalog";
import { buildShowcaseShareUrl, copyShareUrlToClipboard } from "../../features/share/deepLinkSharing";
import { isNotebookPublishedAsLivePdf } from "../../features/livePdf/livePdfCloudService";
import { loadFirebase } from "../../services/firebaseLazy";
import { isExplainBoardsBrand } from "../../utils/brand";
import { markSimLoopStopped } from "../../utils/perfTelemetry";
import type { Notebook, NotePage } from "../../types/note";

const LazyAdminPerfPill = React.lazy(() =>
  import("../AdminPerfPill").then((m) => ({ default: m.AdminPerfPill }))
);
const LazyAdminPerfDropdownButton = React.lazy(() =>
  import("../AdminPerfPill").then((m) => ({ default: m.AdminPerfDropdownButton }))
);

export interface EditorNavHeaderCtx {
  notebooks: Notebook[];
  activeNotebook: Notebook;
  activePage: NotePage;
  openNotebookIds: string[];
  setOpenNotebookIds: React.Dispatch<React.SetStateAction<string[]>>;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export const EditorNavHeader: React.FC<{ ctx: EditorNavHeaderCtx }> = ({ ctx }) => {
  const {
    activeDrawingPageIndexRef,
    activeLibraryFolder,
    activeNotebook,
    activeNotebookId,
    activePage,
    activePageIndex,
    activePlan,
    applyPaperTransformDirect,
    buildCurrentSessionSnapshot,
    canUseGoogleDriveSync,
    canUseLiveBroadcast,
    clearGuestEphemeralWorkspace,
    commitRenamingNotebook,
    computeFitWidthZoom,
    currentUser,
    currentUserPhotoUrl,
    customFoldersRef,
    driveAccessToken,
    driveBasePath,
    driveEmail,
    driveOfflineLinked,
    driveSyncProgressText,
    driveSyncingAll,
    explicitLandingNavRef,
    getMultiPageSpreadCols,
    enterStudentLivePdfView,
    getPageTopOffset,
    handleCreateNewNoteTab,
    handlePublishAndCopyLivePdfLink,
    handleRedo,
    handleShareNotebookPdf,
    handleSyncFolderTreeToGoogleDrive,
    handleUndo,
    heatSimLiveRef,
    initialAuthUid,
    isAdminUser,
    isAdminUserRef,
    isAuthResolved,
    isCleanProjectorMode,
    isDirty,
    isFullBleedWidth,
    isKnownAuthenticated,
    isLivePdfMode,
    isLiveTvBroadcasting,
    isMultiPageSpreadEnabledRef,
    isPublishingLivePdf,
    isTvReceiverMode,
    isTvReceiverModeRef,
    lastDrivePdfLink,
    libraryBgEffect,
    liveTvJustSynced,
    liveTvSenderRef,
    liveTvStatus,
    localDeletedNotebooksRef,
    multiPageSpreadCols,
    notebooks,
    notebooksRef,
    openAdmin,
    openTutorialModal,
    openNotebookIds,
    openNotebookIdsRef,
    pageHeight,
    pageWidth,
    panRef,
    pauseAndReleaseSimulations,
    performAllNotebooksDrivePdfSync,
    performCloudFirestoreSyncNow,
    performDrivePdfSync,
    redoStack,
    renamingNotebookContext,
    renamingNotebookId,
    renamingTitleDraft,
    restoreShowcaseNotebookToMaster,
    saveDriveBasePath,
    saveDriveCredentials,
    scrollToPageIndex,
    selectLibraryBgEffect,
    setActiveLibraryFolder,
    setActiveNodeStrokeId,
    setActiveNotebookId,
    setActivePageIndex,
    setAdminInitialTab,
    setAuthMode,
    setCustomFolders,
    setDeletedCloudNotebooks,
    setDriveOfflineLinked,
    setEditingTextId,
    setIsCleanProjectorMode,
    setIsClosingDocument,
    setIsFullBleedWidth,
    setIsLivePdfMode,
    setIsLiveTvBroadcasting,
    setIsMultiPageSpreadEnabled,
    setIsSimulating,
    setIsSpringPaused,
    setIsSpringSimulating,
    setIsTvReceiverMode,
    setLiveTvJustSynced,
    setOpenNotebookIds,
    setPan,
    setRenamingNotebookContext,
    setRenamingNotebookId,
    setRenamingTitleDraft,
    setSelectedStrokeIds,
    setSelectedTextId,
    setShowAdminPerfPanel,
    setShowAuthModal,
    setShowLayersPanel,
    setShowLibraryFavoritesOnly,
    setShowLiveTvMenu,
    setShowSettingsModal,
    setShowShapeLibraryPanel,
    setShowSimulationPanel,
    setShowThumbnailsModal,
    setShowUserDropdown,
    setUpgradeModalContext,
    setUserAvatarFailed,
    setViewMode,
    showAdminPerfPanel,
    showLiveTvMenu,
    showToast,
    showUserDropdown,
    showcaseFolderNameRef,
    startRenamingNotebook,
    syncStatus,
    syncingDriveFolderPath,
    toggleDownloadMenuForButton,
    undoStack,
    updateActivePage,
    userAvatarFailed,
    userEditedInSessionRef,
    viewMode,
    workspaceRef,
    zoom,
    zoomAroundViewportCenter,
    zoomRef,
    PAGE_GAP
  } = ctx;

  return (
      <header
        data-sticky-app-nav="true"
        style={{
          touchAction: 'manipulation',
          zIndex: 100010,
          ...(typeof window !== 'undefined' &&
          ((window.navigator as any)?.standalone === true ||
            window.matchMedia?.('(display-mode: standalone)')?.matches ||
            window.matchMedia?.('(display-mode: fullscreen)')?.matches ||
            window.matchMedia?.('(display-mode: minimal-ui)')?.matches ||
            ((/iPad|iPhone|iPod/i.test(navigator.userAgent || '') ||
              (/Macintosh/i.test(navigator.userAgent || '') && navigator.maxTouchPoints > 1)) &&
              !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(navigator.userAgent || '')))
            ? { paddingTop: 'max(env(safe-area-inset-top, 0px), 46px)', paddingBottom: '4px' }
            : {}),
        }}
        className={`${
          isCleanProjectorMode && viewMode === 'editor' ? 'hidden' : 'sticky top-0 z-[80] flex'
        } items-center justify-between px-3 pt-1.5 bg-[#1b2a4a] text-white shrink-0 select-none bn-safe-top-header`}
      >
        {/* Left Navigation Icons (BestNotes Logo -> Landing Page, Home -> Documents/Notes Library, Page Thumbnails Grid) */}
        <div className="flex items-center gap-1 pb-1.5">
          <button
            onClick={() => {
              explicitLandingNavRef.current = true;
              pauseAndReleaseSimulations({ leavingEditor: true });
              if (!currentUser && viewMode === 'editor') {
                clearGuestEphemeralWorkspace();
              }
              setViewMode('landing');
            }}
            className="flex items-center justify-center p-1 rounded-lg hover:bg-white/10 transition cursor-pointer"
            title={`Αρχική Σελίδα Παρουσίασης ${isExplainBoardsBrand ? 'ExplainBoards' : 'BestNotes'} (Landing Page)`}
          >
            <img
              src={isExplainBoardsBrand ? '/explainboards-icon.png' : '/icon.svg'}
              alt={isExplainBoardsBrand ? 'ExplainBoards' : 'BestNotes'}
              className="w-6 h-6 rounded-md shadow-xs shrink-0"
            />
          </button>
          <button
            onClick={() => {
              if (viewMode === 'editor') {
                pauseAndReleaseSimulations({ leavingEditor: true });
                setIsClosingDocument(true);
                window.setTimeout(() => {
                  setActiveLibraryFolder(null);
                  setShowLibraryFavoritesOnly(false);
                  setIsClosingDocument(false);
                  if (!currentUser) {
                    clearGuestEphemeralWorkspace();
                  } else if (!isAdminUserRef.current) {
                    const openShowcaseIds = openNotebookIdsRef.current.filter((id: any) =>
                      id.startsWith(SHOWCASE_ID_PREFIX)
                    );
                    if (openShowcaseIds.length > 0) {
                      for (const scId of openShowcaseIds) {
                        restoreShowcaseNotebookToMaster(scId);
                      }
                      setOpenNotebookIds((prev) =>
                        prev.filter((id) => !id.startsWith(SHOWCASE_ID_PREFIX))
                      );
                      if (activeNotebookId.startsWith(SHOWCASE_ID_PREFIX)) {
                        setActiveNotebookId('');
                      }
                    }
                  }
                  setViewMode('library');
                }, 110);
              } else {
                setActiveLibraryFolder(null);
                setShowLibraryFavoritesOnly(false);
                setViewMode('library');
              }
            }}
            className={`flex items-center justify-center p-1.5 rounded-lg hover:bg-white/10 transition cursor-pointer ${
              viewMode === 'library' ? 'bg-white/15 text-white' : 'text-white/90'
            }`}
            title="Βιβλιοθήκη — Επιστροφή στην Αρχική Βιβλιοθήκη"
          >
            <Home className="w-4 h-4 text-sky-300" />
          </button>

          {/* 1-Tap Safe Refresh Button for iPad Home-Screen Web App (PWA) & Desktop */}
          <button
            onClick={async () => {
              showToast('🔄 Ανανέωση εφαρμογής & συγχρονισμός Cloud...');
              try {
                const uid = currentUser?.uid || initialAuthUid;
                if (uid) {
                  const serialized = JSON.stringify(buildCurrentSessionSnapshot());
                  localStorage.setItem(`${UI_SESSION_STORAGE_KEY}_latest`, serialized);
                  localStorage.setItem(`${UI_SESSION_STORAGE_KEY}_${uid}`, serialized);
                  if (notebooksRef.current.length > 0) {
                    saveLibraryShelfCache(uid, notebooksRef.current);
                  }
                }
              } catch {
                // ignore
              }
              if (currentUser && userEditedInSessionRef.current.size > 0) {
                try {
                  saveNotebooksToLocalAndIdb(currentUser.uid, notebooksRef.current);
                  if (performCloudFirestoreSyncNow()) {
                    await new Promise((r) => window.setTimeout(r, 650));
                  }
                } catch {
                  // ignore
                }
              }
              await fetch(`${window.location.origin}/?_cb=${Date.now()}`, { cache: 'reload' }).catch(
                () => {}
              );
              await fetch(window.location.href, { cache: 'reload' }).catch(() => {});
              window.location.reload();
            }}
            className="flex items-center justify-center p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
            title="Ανανέωση εφαρμογής & λήψη τελευταίων αλλαγών από το Cloud (ιδανικό για iPad Web App)"
          >
            <RefreshCw className="w-4 h-4 text-sky-300" />
          </button>
        </div>

        {/* Center: Authentic Goodnotes 6 / Chrome-Style Elastic Document Tabs */}
        <div className="flex-1 min-w-0 flex items-end gap-1.5 overflow-x-auto px-3">
          {(() => {
            const validOpenIds = openNotebookIds.filter((id) =>
              notebooks.some((n) => n.id === id)
            );
            const displayedTabIds =
              validOpenIds.length > 0
                ? validOpenIds
                : viewMode === 'editor' &&
                  activeNotebookId &&
                  notebooks.some((n) => n.id === activeNotebookId)
                ? [activeNotebookId]
                : [];
            return displayedTabIds.map((nbId) => {
              const nb = notebooks.find((n) => n.id === nbId);
              if (!nb) return null;
              const isActive = nb.id === activeNotebook.id && viewMode === 'editor';
              const cleanFolder = (nb.folder || '').trim();
              const folderBreadcrumb =
                cleanFolder && cleanFolder !== 'root' && cleanFolder !== '/'
                  ? cleanFolder
                      .split('/')
                      .map((s) => s.trim())
                      .filter((s) => s && s !== 'root')
                      .join(' › ')
                  : null;
              const tabMaxWidthClass =
                displayedTabIds.length === 1
                  ? 'max-w-[440px]'
                  : displayedTabIds.length <= 3
                  ? 'max-w-[340px]'
                  : displayedTabIds.length === 4
                  ? 'max-w-[270px]'
                  : 'max-w-[210px]';
              return (
                <div
                  key={nb.id}
                  onClick={() => {
                    if (isActive) return;
                    pauseAndReleaseSimulations({ closingTab: false });
                    setActiveNotebookId(nb.id);
                    setActivePageIndex(0);
                    activeDrawingPageIndexRef.current = 0;
                    panRef.current = { x: 0, y: 0 };
                    setPan({ x: 0, y: 0 });
                    setViewMode('editor');
                  }}
                  title={
                    folderBreadcrumb
                      ? `${nb.title}\n📁 ${folderBreadcrumb}\n(Πάτα πάνω στο όνομα για μετονομασία)`
                      : `${nb.title} (Πάτα πάνω στο όνομα για μετονομασία)`
                  }
                  className={`w-fit shrink-0 ${tabMaxWidthClass} flex items-center gap-1.5 pl-2 pr-2 py-1 rounded-t-lg text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                    isActive
                      ? 'bg-[#f4f5f7] text-[#1b2a4a] font-semibold shadow-sm'
                      : 'bg-[#263961] text-slate-300 hover:bg-[#2f4573]'
                  }`}
                >
                  {renamingNotebookId === nb.id && renamingNotebookContext === 'tab' ? (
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
                      className="w-44 min-w-[70px] px-1.5 py-0.5 rounded bg-white text-[#1b2a4a] text-xs font-semibold border border-[#234978] focus:outline-none"
                    />
                  ) : (
                    <div className="flex flex-col min-w-0 justify-center">
                      {folderBreadcrumb && (
                        <div
                          className={`text-[9.5px] leading-tight font-normal truncate max-w-full flex items-center gap-1 ${
                            isActive ? 'text-slate-500 font-medium' : 'text-slate-400'
                          }`}
                          title={`Φάκελος: ${folderBreadcrumb}`}
                        >
                          <span className="text-[9px] opacity-75">📁</span>
                          <span className="truncate">{folderBreadcrumb}</span>
                        </div>
                      )}
                      <span
                        onClick={(e) => {
                          if (isActive) {
                            e.stopPropagation();
                            startRenamingNotebook(nb, 'tab');
                          }
                        }}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          startRenamingNotebook(nb, 'tab');
                        }}
                        title={
                          isShowcaseNotebook(nb) && !isAdminUser
                            ? 'Demo σημείωση (οι αλλαγές δεν αποθηκεύονται)'
                            : 'Πάτα για μετονομασία σημείωσης'
                        }
                        className={`min-w-0 truncate text-left leading-tight ${
                          isActive && !(isShowcaseNotebook(nb) && !isAdminUser)
                            ? 'hover:underline decoration-[#234978]/50 cursor-text'
                            : ''
                        }`}
                      >
                        {nb.title}
                      </span>
                      {isShowcaseNotebook(nb) && !isAdminUser && (
                        <span className="shrink-0 px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 border border-amber-300/80 text-[9px] font-extrabold uppercase tracking-wider">
                          Demo
                        </span>
                      )}
                    </div>
                  )}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      const closingIsShowcase = isShowcaseNotebook(nb);
                      pauseAndReleaseSimulations({ targetNotebookId: nb.id, closingTab: true });
                      if (!currentUser) {
                        setIsClosingDocument(true);
                        window.setTimeout(() => {
                          setIsClosingDocument(false);
                          if (closingIsShowcase) {
                            restoreShowcaseNotebookToMaster(nb.id);
                            const remGuest = openNotebookIds.filter(
                              (id) => id !== nb.id && notebooks.some((n) => n.id === id)
                            );
                            setOpenNotebookIds(remGuest);
                            if (remGuest.length === 0) {
                              setActiveNotebookId('');
                              setActiveLibraryFolder(nb.folder || showcaseFolderNameRef.current);
                              setViewMode('library');
                            } else if (activeNotebook.id === nb.id || activeNotebookId === nb.id) {
                              setActiveNotebookId(remGuest[remGuest.length - 1]);
                              setActivePageIndex(0);
                              activeDrawingPageIndexRef.current = 0;
                            }
                            showToast(
                              '🔄 Οι αλλαγές στη demo σημείωση δεν αποθηκεύτηκαν — επανήλθε στην αρχική κατάσταση.'
                            );
                          } else {
                            clearGuestEphemeralWorkspace();
                            setViewMode('landing');
                            showToast('ℹ️ Η προσωρινή σημείωση επισκέπτη διαγράφηκε (χωρίς αποθήκευση).');
                          }
                        }, 110);
                        return;
                      }
                      const rem = openNotebookIds.filter(
                        (id) => id !== nb.id && notebooks.some((n) => n.id === id)
                      );
                      setIsClosingDocument(true);
                      window.setTimeout(() => {
                        setIsClosingDocument(false);
                        if (closingIsShowcase && !isAdminUserRef.current) {
                          restoreShowcaseNotebookToMaster(nb.id);
                          showToast(
                            '🔄 Οι αλλαγές στη demo σημείωση δεν αποθηκεύτηκαν — επανήλθε στην αρχική κατάσταση.'
                          );
                        }
                        setOpenNotebookIds(rem);
                        if (rem.length === 0) {
                          if (!activeLibraryFolder && nb.folder) {
                            setActiveLibraryFolder(nb.folder);
                          }
                          setActiveNotebookId('');
                          setViewMode('library');
                        } else if (activeNotebook.id === nb.id || activeNotebookId === nb.id) {
                          setActiveNotebookId(rem[rem.length - 1]);
                          setActivePageIndex(0);
                          activeDrawingPageIndexRef.current = 0;
                        }
                      }, 110);
                    }}
                    title="Κλείσιμο καρτέλας εγγράφου (X / Χ ή Ctrl+W / Alt+W / Cmd+W)"
                    className="shrink-0 ml-0.5 opacity-65 hover:opacity-100 hover:bg-black/10 p-0.5 rounded transition cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            });
          })()}
          {viewMode === 'editor' && (
            <button
              type="button"
              onClick={handleCreateNewNoteTab}
              title="Νέα Σημείωση σε νέα καρτέλα (Ctrl+T / Alt+T / Cmd+T)"
              className="mb-1 p-1.5 rounded-lg bg-[#263961] hover:bg-[#2f4573] text-slate-200 hover:text-white transition cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Right: Undo / Redo, Page Switcher, Insert/Delete Page, Drive Sync & Settings */}
        <div className="flex items-center gap-1.5 pb-1.5">
          {viewMode === 'editor' && notebooks.length > 0 && (
            <>
              {/* Undo / Redo just like Goodnotes top-right */}
              <button
                onClick={handleUndo}
                disabled={undoStack.length === 0}
                className="p-1.5 rounded-lg hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                title="Undo (ή Tap με 2 δάχτυλα)"
              >
                <Undo2 className="w-4 h-4" />
              </button>
              <button
                onClick={handleRedo}
                disabled={redoStack.length === 0}
                className="p-1.5 rounded-lg hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                title="Redo (ή Tap με 3 δάχτυλα)"
              >
                <Redo2 className="w-4 h-4" />
              </button>

              {/* 2-Finger Pinch Zoom Pill (- / 100% Reset / +) */}
              <div className="flex items-center bg-[#263961] rounded-lg px-1 py-0.5 text-xs">
                <button
                  onClick={() => {
                    const zNow = zoomRef.current;
                    const step = zNow <= 0.45 ? 0.05 : zNow <= 1.25 ? 0.1 : zNow <= 2.5 ? 0.2 : zNow <= 5 ? 0.5 : 1.0;
                    zoomAroundViewportCenter(zNow - step);
                  }}
                  className="p-0.5 text-slate-300 hover:text-white cursor-pointer"
                  title="Σμίκρυνση (Zoom Out — ή Cmd - / Ctrl -)"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => {
                    const fitWidthZ = Math.min(1.4, computeFitWidthZoom());
                    const wsH = workspaceRef.current?.clientHeight || window.innerHeight || 820;
                    const fitPageZ = Math.min(fitWidthZ, Math.max(0.35, (wsH - 36) / Math.max(200, pageHeight)));
                    const targetZ = Math.abs(zoomRef.current - fitWidthZ) <= 0.03 ? fitPageZ : fitWidthZ;
                    zoomAroundViewportCenter(targetZ);
                  }}
                  className="px-1.5 font-semibold text-sky-200 hover:text-white cursor-pointer"
                  title="Εναλλαγή Προσαρμογής Πλάτους (Fit Width) / Ολόκληρης Σελίδας (Fit Full Page)"
                >
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  onClick={() => {
                    const zNow = zoomRef.current;
                    const step = zNow < 0.45 ? 0.05 : zNow < 1.2 ? 0.1 : zNow < 2.5 ? 0.2 : zNow < 5 ? 0.5 : 1.0;
                    zoomAroundViewportCenter(zNow + step);
                  }}
                  className="p-0.5 text-slate-300 hover:text-white cursor-pointer"
                  title="Μεγέθυνση (Zoom In — ή Cmd + / Ctrl +)"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Multi-Page Side-by-Side Spread Button (Gradually steps 1 <-> 2 <-> 3 <-> 4 <-> 5+ pages per row depending on zoom!) */}
              <button
                type="button"
                onClick={() => {
                  if (multiPageSpreadCols > 1) {
                    const fitZ = computeFitWidthZoom(pageWidth, isFullBleedWidth);
                    const targetY = -getPageTopOffset(activePageIndex, fitZ) * fitZ + 8;
                    applyPaperTransformDirect(fitZ, 0, targetY, true, true);
                  } else {
                    isMultiPageSpreadEnabledRef.current = true;
                    setIsMultiPageSpreadEnabled(true);
                    const wsW =
                      workspaceRef.current?.clientWidth ||
                      (typeof window !== 'undefined' ? window.innerWidth : 1440);
                    const availW = Math.max(320, wsW - 24);
                    const pW = Math.max(200, pageWidth);
                    const twoColZ = Math.min(
                      0.8,
                      Math.max(0.35, (availW - 16) / (2 * pW + PAGE_GAP))
                    );
                    const currentCols = getMultiPageSpreadCols(
                      zoomRef.current,
                      true,
                      activeNotebook.pages.length
                    );
                    const targetZ = currentCols >= 2 ? zoomRef.current : twoColZ;
                    const targetY = -getPageTopOffset(activePageIndex, targetZ) * targetZ + 12;
                    applyPaperTransformDirect(targetZ, 0, targetY, true, true);
                  }
                }}
                className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                  multiPageSpreadCols > 1
                    ? 'bg-[#31487a] text-white ring-1 ring-sky-400/60'
                    : 'bg-[#263961] hover:bg-[#31487a] text-sky-200 hover:text-white'
                }`}
                title="Προβολή Πολλών Σελίδων Δίπλα-Δίπλα (μεταβαίνει σταδιακά σε 1 ↔ 2 ↔ 3 ↔ 4 ↔ 5+ σελίδες ανά γραμμή ανάλογα με το Zoom!)"
              >
                <svg
                  viewBox="0 0 18 14"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="w-4 h-3.5 shrink-0"
                >
                  <rect x="1.5" y="1.5" width="6.5" height="11" rx="1" />
                  <rect x="10" y="1.5" width="6.5" height="11" rx="1" />
                </svg>
                {multiPageSpreadCols > 1 && <span>×{multiPageSpreadCols}</span>}
              </button>

              {/* PARKED FEATURE (hidden temporarily to save top-bar space — see ARCHITECTURE_AND_ROADMAP.md Section 14):
                  16:9 Full-Width & Fullscreen Direct 1-Click Button (isFullBleedWidth + requestFullscreen).
                  All underlying state & logic (isFullBleedWidth, computeFitWidthZoom, applyPaperTransformDirect) remain intact for 1-step restore. */}

              {/* Page Indicator (Click to open Thumbnail Grid!) */}
              <div className="flex items-center bg-[#263961] rounded-lg px-1.5 py-0.5 text-xs">
                <button
                  onClick={() => scrollToPageIndex(activePageIndex - 1)}
                  disabled={activePageIndex === 0}
                  className="p-0.5 disabled:opacity-30 cursor-pointer"
                  title="Προηγούμενη Σελίδα"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  data-popover-trigger="thumbnails"
                  onClick={() => setShowThumbnailsModal((v: any) => !v)}
                  className="px-1.5 font-semibold text-sky-200 hover:text-white cursor-pointer"
                  title="Πάτησε για Προβολή Μικρογραφιών Σελίδων (Grid View)"
                >
                  {activePageIndex + 1}/{activeNotebook.pages.length}
                </button>
                <button
                  onClick={() => scrollToPageIndex(activePageIndex + 1)}
                  disabled={activePageIndex >= activeNotebook.pages.length - 1}
                  className="p-0.5 disabled:opacity-30 cursor-pointer"
                  title="Επόμενη Σελίδα"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* Cloud Firestore & Google Drive PDF Sync Pill */}
              <button
                onClick={() => {
                  const pushed = performCloudFirestoreSyncNow();
                  if (pushed) {
                    showToast('☁️ Αποθήκευση αλλαγών στο Cloud…');
                  }
                  void performDrivePdfSync(true);
                }}
                className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] transition cursor-pointer ${
                  isDirty || syncStatus === 'dirty'
                    ? 'bg-amber-500/25 hover:bg-amber-500/35 text-amber-200 border border-amber-400/40'
                    : 'bg-[#263961] hover:bg-[#31487a] text-sky-200'
                }`}
                title={
                  isDirty || syncStatus === 'dirty'
                    ? 'Υπάρχουν μη συγχρονισμένες αλλαγές — Πάτησε για άμεσο συγχρονισμό στο Cloud'
                    : 'Συγχρονισμένο με το Cloud (Πάτησε για άμεσο συγχρονισμό & PDF στο Google Drive)'
                }
              >
                <Cloud
                  className={`w-3.5 h-3.5 ${
                    syncStatus === 'syncing'
                      ? 'text-amber-300 animate-pulse'
                      : isDirty || syncStatus === 'dirty'
                      ? 'text-amber-400'
                      : 'text-emerald-400'
                  }`}
                />
                <span className="hidden md:inline">
                  {syncStatus === 'syncing'
                    ? 'Sync…'
                    : isDirty || syncStatus === 'dirty'
                    ? 'Εκκρεμεί'
                    : 'Synced'}
                </span>
              </button>

              {/* Step-by-Step Video Tutorial Button (strictly shown ONLY on the 3 notebooks that have a video) */}
              {(() => {
                const matchedVideo = resolveNotebookTutorialVideo(activeNotebook);
                if (!matchedVideo) return null;
                return (
                  <button
                    type="button"
                    onClick={() =>
                      openTutorialModal?.({
                        videoId: matchedVideo.id,
                        notebookId: activeNotebook.id,
                      })
                    }
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#263961] hover:bg-[#31487a] text-amber-200 hover:text-white border border-amber-300/35 text-[11px] font-semibold transition cursor-pointer"
                    title={`Βίντεο Οδηγός (${matchedVideo.durationLabel}): «${matchedVideo.title}»`}
                  >
                    <Film className="w-3.5 h-3.5 text-amber-300" />
                    <span className="hidden sm:inline">Βίντεο</span>
                  </button>
                );
              })()}

              {/* Download Arrow Button (opens PDF & .bestnotes Download Menu) */}
              <button
                type="button"
                data-popover-trigger="share-menu"
                onClick={(e) => toggleDownloadMenuForButton(e, activeNotebook.id)}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#263961] hover:bg-[#31487a] text-[11px] font-semibold text-sky-200 hover:text-white transition cursor-pointer"
                title={`Λήψη PDF (.pdf) ή Πρωτοτύπου (.bestnotes) «${activeNotebook.title}»`}
              >
                <Download className="w-3.5 h-3.5 text-emerald-300" />
                <span className="hidden sm:inline">Λήψη</span>
              </button>

              {/* Live TV Interactive Board Sender Control (iPad) / Receiver Mode Button */}
              <div className="relative flex items-center">
                <button
                  type="button"
                  onClick={() => {
                    if (!canUseLiveBroadcast) {
                      setUpgradeModalContext({
                        reason: 'live_broadcast',
                        featureLabel: 'Live Αναμετάδοση (Live TV)',
                        currentValue: activePlan?.name || 'Επισκέπτης',
                        limitValue: 'PLUS / ULTRA',
                      });
                      return;
                    }
                    setShowLiveTvMenu((v: any) => !v);
                  }}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer focus:outline-none ${
                    !canUseLiveBroadcast
                      ? 'bg-[#263961]/55 text-slate-300/60 hover:bg-[#31487a]/75'
                      : isLiveTvBroadcasting
                      ? 'bg-emerald-600/35 hover:bg-emerald-600/45 text-emerald-100 border border-emerald-400/45 shadow-2xs'
                      : 'bg-[#263961] hover:bg-[#31487a] text-slate-200 hover:text-white'
                  }`}
                  title={
                    showLiveTvMenu
                      ? undefined
                      : 'Μενού Live 16:9 Μετάδοσης στον Διαδραστικό Πίνακα'
                  }
                >
                  <span className="flex items-center gap-1.5">
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        !isLiveTvBroadcasting
                          ? 'bg-slate-400'
                          : liveTvStatus.connected
                          ? 'bg-emerald-300 animate-pulse'
                          : 'bg-amber-300 animate-ping'
                      }`}
                    />
                    <span>
                      {!isLiveTvBroadcasting
                        ? 'Live TV'
                        : liveTvStatus.connected
                        ? `Live TV${liveTvStatus.latencyMs ? ` • ${liveTvStatus.latencyMs}ms` : ''}`
                        : 'Live TV...'}
                    </span>
                  </span>
                </button>

                {currentUser && showLiveTvMenu && (
                  <div
                    data-ui-panel="true"
                    onPointerDown={(e) => e.stopPropagation()}
                    className="absolute right-0 top-full mt-2 z-50 w-72 rounded-2xl ipados-liquid-glass bg-[#fdfbf7]/92 backdrop-blur-2xl text-[#1b2a4a] border border-white/85 ring-1 ring-black/5 shadow-[0_16px_40px_-8px_rgba(0,0,0,0.18)] p-3.5 text-xs"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2 font-bold text-[12px] text-[#1b2a4a]">
                        <span
                          className={`w-2.5 h-2.5 rounded-full ${
                            !isLiveTvBroadcasting
                              ? 'bg-slate-400'
                              : liveTvStatus.connected
                              ? 'bg-emerald-500 animate-pulse'
                              : 'bg-amber-400 animate-ping'
                          }`}
                        />
                        <span>
                          {!isLiveTvBroadcasting
                            ? 'Live TV 16:9 (Ανενεργό)'
                            : liveTvStatus.connected
                            ? `Συνδεδεμένο (${
                                liveTvStatus.mode === 'webrtc'
                                  ? `P2P • ${liveTvStatus.latencyMs ?? 10}ms`
                                  : 'Live Cloud'
                              })`
                            : 'Εκπέμπει από το iPad σας...'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowLiveTvMenu(false)}
                        className="text-slate-400 hover:text-[#1b2a4a] px-1.5 py-0.5 rounded-lg hover:bg-[#efebe3] transition cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <p className="text-[11px] text-[#5c687a] leading-snug mb-3">
                      Στον Διαδραστικό Πίνακα ανοίξτε το{' '}
                      <span className="font-bold text-[#234978]">explainboards.web.app</span> και
                      πατήστε <span className="font-bold text-emerald-700">«Live (Προβολή 16:9)»</span>{' '}
                      από το Προφίλ.
                    </p>

                    <div className="flex flex-col gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (!isLiveTvBroadcasting) {
                            setIsLiveTvBroadcasting(true);
                            setLiveTvJustSynced(false);
                            showToast(
                              'Ξεκίνησε η Live TV Εκπομπή! Στον Διαδραστικό πάτα «Live (Προβολή 16:9)» από το Προφίλ.'
                            );
                          }
                        }}
                        className={`w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border font-bold text-[11px] transition cursor-pointer ${
                          isLiveTvBroadcasting
                            ? 'bg-emerald-100/85 border-emerald-300/90 text-emerald-800 shadow-2xs'
                            : 'bg-[#efebe3] hover:bg-[#e4ded2] border-[#dfd8cb] text-[#1b2a4a]'
                        }`}
                      >
                        {isLiveTvBroadcasting ? (
                          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        ) : (
                          <Play className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {isLiveTvBroadcasting ? 'Μετάδοση Ενεργή' : 'Έναρξη Μετάδοσης TV'}
                        </span>
                      </button>

                      {isLiveTvBroadcasting && (
                        <button
                          type="button"
                          onClick={() => {
                            if (liveTvSenderRef.current && activeNotebook) {
                              const wsWidth =
                                workspaceRef.current?.clientWidth || window.innerWidth || 980;
                              const wsHeight =
                                workspaceRef.current?.clientHeight || window.innerHeight || 820;
                              const senderBaseZ = isFullBleedWidth
                                ? wsWidth / Math.max(200, pageWidth)
                                : 1;
                              liveTvSenderRef.current.sendPages({
                                notebookId: activeNotebook.id || 'nb-tv-live',
                                notebookTitle: activeNotebook.title || 'Live Σημείωση',
                                activePageIndex,
                                pages: activeNotebook.pages,
                              });
                              liveTvSenderRef.current.sendViewport({
                                z: zoomRef.current,
                                baseZ: senderBaseZ,
                                px: panRef.current.x,
                                py: panRef.current.y,
                                w: wsWidth,
                                h: wsHeight,
                                pIdx: activePageIndex,
                                pW: pageWidth,
                              });
                              liveTvSenderRef.current.forceHandshake();
                              setLiveTvJustSynced(true);
                              showToast('🔄 Στάλθηκε άμεσος συγχρονισμός στον Διαδραστικό Πίνακα!');
                            }
                          }}
                          className={`w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl border font-bold text-[11px] transition cursor-pointer ${
                            liveTvJustSynced
                              ? 'bg-emerald-100/85 border-emerald-300/90 text-emerald-800'
                              : 'bg-[#efebe3] hover:bg-[#e4ded2] border-[#dfd8cb] text-[#1b2a4a]'
                          }`}
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>
                            {liveTvJustSynced ? 'Συγχρονίστηκε Τώρα' : 'Άμεσος Συγχρονισμός Τώρα'}
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={!isLiveTvBroadcasting}
                        onClick={() => {
                          try {
                            window.sessionStorage.removeItem('bn-live-tv-broadcasting');
                          } catch {
                            // ignore
                          }
                          liveTvSenderRef.current?.stopBroadcast();
                          liveTvSenderRef.current = null;
                          setIsLiveTvBroadcasting(false);
                          setLiveTvJustSynced(false);
                          setShowLiveTvMenu(false);
                          showToast('⏹ Η Live 16:9 Μετάδοση σταμάτησε.');
                        }}
                        className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl bg-[#efebe3] hover:bg-[#fae8e8] border border-[#dfd8cb] hover:border-[#f3d4d4] text-[#475569] hover:text-[#b91c1c] disabled:opacity-45 disabled:pointer-events-none font-bold text-[11px] transition cursor-pointer"
                      >
                        <Square className="w-3 h-3 fill-current" />
                        <span>Διακοπή Μετάδοσης TV</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Live PDF Student View Preview + 1-Click Shareable Student Link (?live=...) */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => enterStudentLivePdfView(activeNotebook)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                    !canUseLiveBroadcast && !isShowcaseNotebook(activeNotebook)
                      ? 'bg-[#263961]/55 text-sky-200/60 hover:bg-[#31487a]/75'
                      : isNotebookPublishedAsLivePdf(activeNotebook)
                      ? 'bg-[#263961] hover:bg-[#31487a] text-white ring-1 ring-emerald-400/50'
                      : 'bg-[#263961] hover:bg-[#31487a] text-sky-200 hover:text-white'
                  }`}
                  title="Προβολή Μαθητή (Live PDF): Δες ακριβώς ό,τι βλέπει ο μαθητής (ελατήρια, βαρίδια, διακόπτες, χάρακας — χωρίς εργαλεία επεξεργασίας & χωρίς αλλοίωση αρχείου)"
                >
                  {isNotebookPublishedAsLivePdf(activeNotebook) && (
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                  )}
                  <span>Live PDF</span>
                </button>

                {(canUseLiveBroadcast || isShowcaseNotebook(activeNotebook)) && (
                  <button
                    type="button"
                    disabled={isPublishingLivePdf}
                    onClick={() => void handlePublishAndCopyLivePdfLink(activeNotebook)}
                    className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[#263961] hover:bg-[#234978] disabled:opacity-60 text-[11px] font-semibold text-emerald-200 hover:text-white transition cursor-pointer"
                    title={
                      isNotebookPublishedAsLivePdf(activeNotebook)
                        ? `Αντιγραφή & Ενημέρωση συνδέσμου Live PDF μαθητή για «${activeNotebook.title}» (?live=...)`
                        : `Δημοσίευση & Αντιγραφή συνδέσμου Live PDF μαθητή για «${activeNotebook.title}» (?live=...)`
                    }
                  >
                    <Link2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                    <span className="hidden xl:inline">Link Live</span>
                  </button>
                )}
              </div>

              {/* Direct 1-Click Share Link Button for Public Showcase Notebooks */}
              {isShowcaseNotebook(activeNotebook) && (
                <button
                  type="button"
                  onClick={async () => {
                    const url = buildShowcaseShareUrl(activeNotebook);
                    const ok = await copyShareUrlToClipboard(url);
                    if (ok) {
                      showToast(
                        `🔗 Αντιγράφηκε ο σύνδεσμος της σημείωσης «${activeNotebook.title}» για αποστολή σε μαθητές!`
                      );
                    }
                  }}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#263961] hover:bg-[#234978] text-[11px] font-semibold text-sky-100 hover:text-white transition cursor-pointer"
                  title={`Αντιγραφή συνδέσμου σημείωσης «${activeNotebook.title}» για αποστολή σε μαθητές`}
                >
                  <Link2 className="w-3.5 h-3.5 text-sky-300" />
                  <span className="hidden lg:inline">Σύνδεσμος</span>
                </button>
              )}

              {/* Classic Direct 1-Click Native PDF Share Button (AirDrop, Viber, Messenger, Goodnotes, Mail, Files) */}
              <button
                type="button"
                onClick={() => void handleShareNotebookPdf(activeNotebook)}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#263961] hover:bg-[#234978] text-[11px] font-semibold text-sky-100 hover:text-white transition cursor-pointer"
                title={`Κοινοποίηση PDF «${activeNotebook.title}.pdf» (AirDrop, Viber, Messenger, Goodnotes, Mail, Αρχεία)`}
              >
                <Share2 className="w-3.5 h-3.5 text-sky-300" />
                <span className="hidden sm:inline">Share</span>
              </button>

              <button
                data-popover-trigger="settings"
                onClick={() => setShowSettingsModal((v: any) => !v)}
                className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
                title="Ρυθμίσεις Χαρτιού, Προσανατολισμού (Portrait/Landscape) & Apple Pencil"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            </>
          )}

          {/* Direct Login / Sign-Up Pill when in Guest Mode (only in editor when verified not logged in) */}
          {viewMode === 'editor' && isAuthResolved && !currentUser && !isKnownAuthenticated && (
            <>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('signup');
                  setShowAuthModal(true);
                }}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#234978] hover:bg-blue-600 text-[11px] font-bold text-white shadow-xs transition cursor-pointer"
                title="Σύνδεση ή Εγγραφή για μόνιμη αποθήκευση στο Cloud"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Εγγραφή / Σύνδεση</span>
              </button>
            </>
          )}

          {/* Persistent Admin Live Performance Portal (trigger lives inside User Profile dropdown) */}
          {isAdminUser && (
            <React.Suspense fallback={null}>
              <LazyAdminPerfPill
                renderTrigger={false}
                isOpen={showAdminPerfPanel}
                onOpenChange={setShowAdminPerfPanel}
                openTabsCount={openNotebookIds.length}
                activePageCount={activeNotebook?.pages?.length || 0}
                activePageStrokeCount={activePage?.strokes?.length || 0}
                onPauseAllSimulations={() => {
                  setIsSimulating(false);
                  setIsSpringPaused(true);
                  heatSimLiveRef.current?.pauseHeatingAndSim?.();
                  updateActivePage((p) => ({
                    ...p,
                    forceSims: (p.forceSims || []).map((fs) => ({ ...fs, isPaused: true })),
                    atomSims: (p.atomSims || []).map((as) => ({ ...as, isRotating: false })),
                  }));
                  markSimLoopStopped();
                  showToast('⏸ Όλες οι ενεργές προσομοιώσεις μπήκαν σε παύση (0% CPU)');
                }}
                onOpenAdminPerfTab={() => {
                  setAdminInitialTab('perf');
                  openAdmin();
                }}
              />
            </React.Suspense>
          )}

          {/* Classic Person Icon Button & Profile + Google Drive PDF Sync Dropdown */}
          <div className="relative">
            <button
              data-popover-trigger="user"
              onClick={() => setShowUserDropdown((v: any) => !v)}
              className={`relative p-1.5 rounded-lg transition cursor-pointer ${
                showUserDropdown ? 'bg-[#1b2a4a] text-white shadow-xs' : 'hover:bg-white/10 text-slate-100'
              }`}
              title={
                currentUser
                  ? `Λογαριασμός (${currentUser.displayName || currentUser.email || 'Χρήστης'}) & Google Drive Sync`
                  : 'Λογαριασμός & Google Drive Sync (/BestNotes)'
              }
            >
              {currentUserPhotoUrl && !userAvatarFailed ? (
                <img
                  src={currentUserPhotoUrl}
                  alt={currentUser?.displayName || 'Προφίλ'}
                  referrerPolicy="no-referrer"
                  onError={() => setUserAvatarFailed(true)}
                  className="w-5 h-5 rounded-full object-cover ring-1 ring-white/40"
                />
              ) : (
                <UserIcon className="w-4 h-4" />
              )}
              {(currentUser || driveAccessToken || driveEmail || isKnownAuthenticated) && (
                <span
                  className={`absolute top-1 right-1 w-2 h-2 rounded-full border border-[#1b2a4a] ${
                    driveAccessToken || driveEmail ? 'bg-emerald-400' : 'bg-sky-400'
                  }`}
                />
              )}
            </button>

            {showUserDropdown && (
              <div
                data-popover-panel="user"
                className="absolute right-0 top-full mt-2 w-72 ipados-liquid-glass bg-[#fdfbf7]/38 backdrop-blur-2xl backdrop-saturate-200 text-[#2c3e50] rounded-2xl shadow-[0_16px_40px_-8px_rgba(0,0,0,0.14),0_4px_16px_-2px_rgba(0,0,0,0.05),inset_0_1px_1px_rgba(255,255,255,0.95)] border border-white/85 ring-1 ring-black/5 p-3.5 z-50 space-y-3"
              >
                {/* 1. User Account Info (Name + Email) & Logout */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-full bg-[#1b2a4a] text-white flex items-center justify-center shrink-0 overflow-hidden ring-1 ring-[#1b2a4a]/15 shadow-2xs">
                      {currentUserPhotoUrl && !userAvatarFailed ? (
                        <img
                          src={currentUserPhotoUrl}
                          alt={currentUser?.displayName || 'Προφίλ'}
                          referrerPolicy="no-referrer"
                          onError={() => setUserAvatarFailed(true)}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <UserIcon className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-[#1b2a4a] truncate">
                        {currentUser
                          ? currentUser.displayName || currentUser.email?.split('@')[0] || 'Χρήστης BestNotes'
                          : isKnownAuthenticated
                          ? 'Σύνδεση...'
                          : 'Επισκέπτης (Guest)'}
                      </div>
                      <div className="text-[11px] text-[#64748b] truncate">
                        {currentUser?.email || (isKnownAuthenticated ? 'Ανάκτηση λογαριασμού...' : 'Χωρίς σύνδεση λογαριασμού')}
                      </div>
                    </div>
                  </div>

                  {currentUser ? (
                    <>
                      {isAdminUser && (
                        <div className="grid grid-cols-2 gap-1.5">
                          <React.Suspense fallback={<div className="h-8 rounded-xl bg-slate-100" />}>
                            <LazyAdminPerfDropdownButton
                              isOpen={showAdminPerfPanel}
                              onClick={() => {
                                setShowAdminPerfPanel((v: any) => !v);
                                setShowUserDropdown(false);
                              }}
                            />
                          </React.Suspense>
                          <button
                            type="button"
                            onClick={() => {
                              setShowUserDropdown(false);
                              setAdminInitialTab('overview');
                              openAdmin();
                            }}
                            className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#1b2a4a] hover:bg-[#152238] text-white text-[11px] font-bold transition cursor-pointer border border-white/10 shadow-xs active:scale-98"
                            title="ExplainBoards Admin Dashboard (freiderikoskostas@gmail.com)"
                          >
                            <ShieldCheck className="w-3.5 h-3.5 text-white shrink-0" />
                            <span>Admin</span>
                          </button>
                        </div>
                      )}
                      {canUseLiveBroadcast && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowUserDropdown(false);
                            const docEl = document.documentElement as any;
                            if (
                              !document.fullscreenElement &&
                              !(document as any).webkitFullscreenElement
                            ) {
                              if (docEl.requestFullscreen)
                                void docEl.requestFullscreen().catch(() => {});
                              else if (docEl.webkitRequestFullscreen)
                                docEl.webkitRequestFullscreen();
                            }
                            isTvReceiverModeRef.current = true;
                            setIsTvReceiverMode(true);
                            setIsCleanProjectorMode(true);
                            setIsFullBleedWidth(true);
                            setViewMode('editor');
                          }}
                          className={`w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer shadow-2xs ${
                            isTvReceiverMode || isLiveTvBroadcasting
                              ? 'bg-emerald-100/90 hover:bg-emerald-200/90 border-emerald-300/90 text-emerald-800'
                              : 'bg-slate-100 hover:bg-slate-200/80 border-slate-300/90 text-slate-700'
                          }`}
                          title="Ζωντανή Προβολή 16:9 στον Διαδραστικό Πίνακα (PLUS & ULTRA)"
                        >
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              isTvReceiverMode || isLiveTvBroadcasting
                                ? 'bg-emerald-500 animate-pulse'
                                : 'bg-slate-400'
                            }`}
                          />
                          <span>Live (Προβολή 16:9)</span>
                        </button>
                      )}
                      <button
                        onClick={async () => {
                        setShowUserDropdown(false);
                        explicitLandingNavRef.current = true;
                        try {
                          localStorage.removeItem(AUTH_FLAG_STORAGE_KEY);
                          localStorage.removeItem(AUTH_UID_STORAGE_KEY);
                          localStorage.removeItem(`${UI_SESSION_STORAGE_KEY}_latest`);
                          sessionStorage.removeItem(USER_EDITED_SESSION_STORAGE_KEY);
                          userEditedInSessionRef.current.clear();
                        } catch {
                          // ignore
                        }
                        customFoldersRef.current = [];
                        setCustomFolders([]);
                        setActiveLibraryFolder(null);
                        localDeletedNotebooksRef.current = [];
                        setDeletedCloudNotebooks([]);
                        const { auth, signOut } = await loadFirebase();
                        await signOut(auth);
                        setViewMode('landing');
                        showToast('👋 Αποσυνδέθηκες και επέστρεψες στην Αρχική Σελίδα.');
                      }}
                      className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#fdf6f6] hover:bg-[#fae8e8] border border-[#f3d4d4] text-xs font-bold text-[#b91c1c] transition cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Logout (Αποσύνδεση)</span>
                    </button>
                      {canUseGoogleDriveSync && (driveAccessToken || driveEmail) && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const { signInToGoogleDrive } = await loadFirebase();
                              const res = await signInToGoogleDrive(null, true);
                              saveDriveCredentials(res.accessToken, res.email || res.displayName);
                              await performDrivePdfSync(true, res.accessToken, undefined, true);
                            } catch (err: any) {
                              showToast(`⚠️ Google Drive Login: ${err?.message || 'Ακυρώθηκε'}`);
                            }
                          }}
                          className="w-full py-1.5 rounded-xl bg-[#efebe3] hover:bg-[#e4ded2] border border-[#dfd8cb] text-[11px] font-semibold text-[#475569] transition cursor-pointer"
                          title="Αλλαγή ή ανανέωση λογαριασμού Google Drive"
                        >
                          Αλλαγή Λογαριασμού
                        </button>
                      )}
                  </>
                ) : (
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        onClick={() => {
                          setShowUserDropdown(false);
                          setAuthMode('signin');
                          setShowAuthModal(true);
                        }}
                        className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#234978] hover:bg-[#1c3c63] text-xs font-bold text-white transition cursor-pointer"
                      >
                        <LogIn className="w-3.5 h-3.5" />
                        <span>Σύνδεση</span>
                      </button>
                      <button
                        onClick={() => {
                          setShowUserDropdown(false);
                          setAuthMode('signup');
                          setShowAuthModal(true);
                        }}
                        className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#efebe3] hover:bg-[#e4ded2] border border-[#dfd8cb] text-xs font-bold text-[#234978] transition cursor-pointer"
                      >
                        <UserIcon className="w-3.5 h-3.5" />
                        <span>Εγγραφή</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* 2. Google Drive Login & GoodNotes / Custom Folder Same-Name PDF Sync */}
                <div className="pt-2.5 border-t border-[#dfd8cb] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#234978] flex items-center gap-1.5">
                      <Cloud className="w-3.5 h-3.5 text-[#234978]" />
                      <span>Google Drive Sync (PDF)</span>
                    </span>
                    {!canUseGoogleDriveSync ? (
                      <span className="px-1.5 py-0.5 rounded-full border border-amber-300 bg-amber-50 text-amber-800 text-[9px] font-extrabold">
                        PLUS / ULTRA
                      </span>
                    ) : (
                      (driveAccessToken || driveEmail) && (
                        <span
                          className={`px-1.5 py-0.5 rounded-full border text-[9px] font-bold ${
                            driveOfflineLinked
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                              : 'bg-[#efebe3] border-[#dfd8cb] text-[#234978]'
                          }`}
                        >
                          {driveOfflineLinked ? '🟢 Αθόρυβο Sync' : 'Συνδεδεμένο'}
                        </span>
                      )
                    )}
                  </div>

                  {!canUseGoogleDriveSync ? (
                    <div className="space-y-2">
                      <p className="text-[11px] text-[#64748b] leading-snug">
                        Η σύνδεση και ο αυτόματος συγχρονισμός σημειώσεων σε <b>PDF</b> με το Google Drive διατίθεται αποκλειστικά στα πλάνα <b>PLUS</b> και <b>ULTRA</b>.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setShowUserDropdown(false);
                          setUpgradeModalContext({
                            reason: 'drive_sync',
                            featureLabel: 'Google Drive Sync (PDF)',
                            currentValue: activePlan?.name || 'Επισκέπτης',
                            limitValue: 'PLUS / ULTRA',
                          });
                        }}
                        className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-[#234978]/55 hover:bg-[#234978]/75 text-white text-xs font-bold shadow-xs transition cursor-pointer"
                        title="Διαθέσιμο στα πλάνα PLUS & ULTRA"
                      >
                        <Cloud className="w-4 h-4 opacity-80" />
                        <span>🔒 Google Drive Sync (PLUS / ULTRA)</span>
                      </button>
                    </div>
                  ) : (
                    <>
                  <div className="bg-[#f7f5f0] border border-[#dfd8cb] rounded-xl px-2.5 py-1.5 space-y-1">
                    <div className="text-[10px] font-semibold text-[#64748b] flex items-center justify-between">
                      <span>Φάκελος Προορισμού Google Drive:</span>
                    </div>
                    <input
                      type="text"
                      value={driveBasePath}
                      onChange={(e) => saveDriveBasePath(e.target.value)}
                      placeholder="GoodNotes/x Σ Χ Ο Λ Ε Ι Α/2025-2026/Γυμνάσιο Αρναίας"
                      className="w-full px-2 py-1 rounded-lg bg-[#fdfbf7] border border-[#dfd8cb] text-[10.5px] font-semibold text-[#234978] focus:outline-none focus:border-[#234978]"
                      title="Διαδρομή φακέλου στο Google Drive (ή επικόλληση Link φακέλου Drive)"
                    />
                  </div>

                  {driveAccessToken || driveEmail ? (
                    <div className="space-y-2">
                      <div className="bg-[#f7f5f0] border border-[#dfd8cb] rounded-xl px-2.5 py-1.5 text-[11px]">
                        <div className="text-[#64748b]">Λογαριασμός Google Drive:</div>
                        <div className="font-semibold text-[#2c3e50] truncate">
                          {driveEmail || currentUser?.email || 'Google Drive Account'}
                        </div>
                        <div className="text-[10px] text-[#234978] font-medium mt-0.5 break-words leading-tight">
                          {viewMode === 'library' && activeLibraryFolder ? (
                            <>
                              📁 {driveBasePath}
                              {!driveBasePath.endsWith(activeLibraryFolder.split('/')[0])
                                ? ` / ${activeLibraryFolder}`
                                : activeLibraryFolder.includes('/')
                                ? ` / ${activeLibraryFolder.split('/').slice(1).join(' / ')}`
                                : ''}{' '}
                              <span className="text-[#234978] font-semibold">
                                (Φάκελος «{activeLibraryFolder.split('/').pop()}»)
                              </span>
                            </>
                          ) : (
                            <>
                              📁 {driveBasePath}
                              {activeNotebook.folder &&
                              !driveBasePath.endsWith(activeNotebook.folder.split('/')[0])
                                ? ` / ${activeNotebook.folder}`
                                : activeNotebook.folder && activeNotebook.folder.includes('/')
                                ? ` / ${activeNotebook.folder.split('/').slice(1).join(' / ')}`
                                : ''}{' '}
                              / {activeNotebook.title}.pdf
                            </>
                          )}
                        </div>
                      </div>

                      {!driveOfflineLinked && currentUser && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const { signInToGoogleDrive } = await loadFirebase();
                              const res = await signInToGoogleDrive(
                                driveEmail || currentUser.email || null,
                                false
                              );
                              saveDriveCredentials(res.accessToken, res.email || res.displayName);
                              if (res.offlineLinked) {
                                setDriveOfflineLinked(true);
                                try {
                                  localStorage.setItem('bestnotes_drive_offline_linked_v1', '1');
                                } catch {
                                  // ignore
                                }
                                showToast(
                                  '✅ Ενεργοποιήθηκε μόνιμα το Αθόρυβο Sync (όπως στο GoodNotes)! Τέλος στα αναδυόμενα παράθυρα σε Mac & iPad.'
                                );
                              }
                            } catch (err: any) {
                              showToast(`⚠️ ${err?.message || 'Ακυρώθηκε η σύνδεση'}`);
                            }
                          }}
                          className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-800 text-[10.5px] font-extrabold transition cursor-pointer"
                        >
                          <span>⚡ Μόνιμη Αθόρυβη Σύνδεση (1 φορά — χωρίς παράθυρα)</span>
                        </button>
                      )}

                      <button
                        onClick={() => {
                          if (viewMode === 'library' && activeLibraryFolder) {
                            void handleSyncFolderTreeToGoogleDrive(activeLibraryFolder);
                          } else {
                            void performDrivePdfSync(true);
                          }
                        }}
                        disabled={syncStatus === 'syncing' || driveSyncingAll || Boolean(syncingDriveFolderPath)}
                        className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#234978] hover:bg-[#1c3c63] disabled:opacity-50 text-white text-xs font-bold shadow-2xs transition cursor-pointer"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${syncStatus === 'syncing' && !driveSyncingAll ? 'animate-spin' : ''}`} />
                        <span className="truncate">
                          {syncStatus === 'syncing' && !driveSyncingAll
                            ? driveSyncProgressText || 'Συγχρονισμός PDF...'
                            : viewMode === 'library' && activeLibraryFolder
                            ? `Συγχρονισμός Φακέλου «${activeLibraryFolder.split('/').pop()}»`
                            : 'Συγχρονισμός Τρέχουσας Σημείωσης'}
                        </span>
                      </button>

                      <button
                        onClick={() => void performAllNotebooksDrivePdfSync()}
                        disabled={driveSyncingAll || syncStatus === 'syncing'}
                        className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#efebe3] hover:bg-[#e4ded2] border border-[#dfd8cb] disabled:opacity-50 text-[#234978] text-[11px] font-semibold transition cursor-pointer"
                      >
                        <Cloud className={`w-3.5 h-3.5 text-[#234978] ${driveSyncingAll ? 'animate-pulse' : ''}`} />
                        <span className="truncate">
                          {driveSyncingAll
                            ? driveSyncProgressText || 'Συγχρονισμός όλων των φακέλων...'
                            : 'Συγχρονισμός Όλων των Σημειώσεων & Φακέλων'}
                        </span>
                      </button>

                      {lastDrivePdfLink && (
                        <div className="flex items-center gap-1.5">
                          <a
                            href={lastDrivePdfLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#efebe3] hover:bg-[#e4ded2] border border-[#dfd8cb] text-[11px] font-semibold text-[#234978] transition"
                            title="Άνοιγμα του συγχρονισμένου PDF στο Google Drive"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Άνοιγμα στο Drive</span>
                          </a>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-[11px] text-[#64748b] leading-snug">
                        Συνδέσου στο Google Drive για να συγχρονίζονται αυτόματα οι σημειώσεις και οι υποφάκελοί σου (<b>Α1, Β1, Γ1, Γ2</b>) σε <b>PDF</b> μέσα στον φάκελο του GoodNotes σου, χωρίς να διαγράφεται τίποτα.
                      </p>
                      <button
                        onClick={async () => {
                          try {
                            const { signInToGoogleDrive } = await loadFirebase();
                            const res = await signInToGoogleDrive(currentUser?.email || null, false);
                            saveDriveCredentials(res.accessToken, res.email || res.displayName);
                            showToast(`✅ Συνδέθηκες στο Google Drive (${res.email})! Συγχρονισμός στο ${driveBasePath}...`);
                            await performDrivePdfSync(true, res.accessToken, undefined, true);
                          } catch (err: any) {
                            showToast(`⚠️ Σφάλμα Google Drive Login: ${err?.message || 'Ακυρώθηκε'}`);
                          }
                        }}
                        className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-[#234978] hover:bg-[#1c3c63] text-white text-xs font-bold shadow-xs transition cursor-pointer"
                      >
                        <Cloud className="w-4 h-4" />
                        <span>Google Drive Login</span>
                      </button>
                    </div>
                  )}
                    </>
                  )}
                </div>

                {/* 3. Library Ambient Background Effect Selector */}
                <div className="pt-2.5 border-t border-[#dfd8cb]">
                  <div className="bg-[#f7f5f0] border border-[#dfd8cb] rounded-xl px-2.5 py-1.5 space-y-1.5">
                    <div className="text-[10.5px] font-semibold text-[#64748b]">
                      Κινούμενο Φόντο:
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 'arcs', label: 'Δακτύλιοι' },
                          { id: 'plexus', label: 'Κόμβοι' },
                          { id: 'off', label: 'OFF' },
                        ] as const
                      ).map((opt) => {
                        const active = libraryBgEffect === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => selectLibraryBgEffect(opt.id)}
                            className={`py-1 rounded-lg text-[10.5px] font-bold transition cursor-pointer border ${
                              active
                                ? 'bg-[#234978] text-white border-[#234978] shadow-2xs'
                                : 'bg-[#fdfbf7] text-[#475569] border-[#dfd8cb] hover:bg-[#efebe3]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>
  );
};

export default EditorNavHeader;
