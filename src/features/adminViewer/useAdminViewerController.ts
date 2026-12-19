import { useCallback, useEffect, useRef, useState } from 'react';
import type React from 'react';
import type { User } from 'firebase/auth';
import type { CustomFolderMeta, Notebook } from '../../types/note';
import { isShowcaseNotebook } from '../../services/storage';
import { ADMIN_EMAIL } from '../admin/services/userStatsService';
import {
  fetchAdminWorkspaceReadOnly,
  fetchMyAdminViewerEntitlement,
} from './adminViewerService';

interface SavedPersonalWorkspaceSnapshot {
  notebooks: Notebook[];
  customFolders: CustomFolderMeta[];
  openNotebookIds: string[];
  activeNotebookId: string;
  activePageIndex: number;
  activeLibraryFolder: string | null;
  viewMode: 'landing' | 'editor' | 'library';
}

export interface UseAdminViewerControllerParams {
  currentUser: User | null;
  notebooksRef: React.MutableRefObject<Notebook[]>;
  customFoldersRef: React.MutableRefObject<CustomFolderMeta[]>;
  openNotebookIds: string[];
  activeNotebookId: string;
  activePageIndex: number;
  activeLibraryFolder: string | null;
  viewMode: 'landing' | 'editor' | 'library';
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
  setCustomFolders: React.Dispatch<React.SetStateAction<CustomFolderMeta[]>>;
  setOpenNotebookIds: React.Dispatch<React.SetStateAction<string[]>>;
  setActiveNotebookId: React.Dispatch<React.SetStateAction<string>>;
  setActivePageIndex: React.Dispatch<React.SetStateAction<number>>;
  setActiveLibraryFolder: React.Dispatch<React.SetStateAction<string | null>>;
  setViewMode: React.Dispatch<React.SetStateAction<'landing' | 'editor' | 'library'>>;
  setIsLivePdfMode: React.Dispatch<React.SetStateAction<boolean>>;
  isLivePdfModeRef: React.MutableRefObject<boolean>;
  pauseAndReleaseSimulationsRef: React.MutableRefObject<(opts?: { closingTab?: boolean }) => void>;
  showToast: (msg: string) => void;
}

export function useAdminViewerController(params: UseAdminViewerControllerParams) {
  const {
    currentUser,
    notebooksRef,
    customFoldersRef,
    openNotebookIds,
    activeNotebookId,
    activePageIndex,
    activeLibraryFolder,
    viewMode,
    setNotebooks,
    setCustomFolders,
    setOpenNotebookIds,
    setActiveNotebookId,
    setActivePageIndex,
    setActiveLibraryFolder,
    setViewMode,
    setIsLivePdfMode,
    isLivePdfModeRef,
    pauseAndReleaseSimulationsRef,
    showToast,
  } = params;

  const [canViewAdminWorkspace, setCanViewAdminWorkspace] = useState<boolean>(false);
  const [adminWorkspaceOwnerUid, setAdminWorkspaceOwnerUid] = useState<string>('');
  const [isAdminViewerMode, setIsAdminViewerMode] = useState<boolean>(false);
  const [isLoadingAdminViewer, setIsLoadingAdminViewer] = useState<boolean>(false);

  const isAdminViewerModeRef = useRef<boolean>(false);
  isAdminViewerModeRef.current = isAdminViewerMode;

  const savedPersonalWorkspaceRef = useRef<SavedPersonalWorkspaceSnapshot | null>(null);

  // Resolve Admin Viewer entitlement whenever auth state changes
  useEffect(() => {
    const email = (currentUser?.email || '').trim().toLowerCase();
    const isSelfAdmin = email === ADMIN_EMAIL.toLowerCase();
    if (!currentUser?.uid || isSelfAdmin) {
      setCanViewAdminWorkspace(false);
      setAdminWorkspaceOwnerUid('');
      if (isAdminViewerModeRef.current) {
        isAdminViewerModeRef.current = false;
        setIsAdminViewerMode(false);
        savedPersonalWorkspaceRef.current = null;
      }
      return;
    }

    let cancelled = false;
    void fetchMyAdminViewerEntitlement(currentUser.uid).then((ent) => {
      if (cancelled) return;
      setCanViewAdminWorkspace(ent.canView);
      setAdminWorkspaceOwnerUid(ent.adminOwnerUid);
      if (!ent.canView && isAdminViewerModeRef.current) {
        // Permission was revoked while active -> restore personal workspace
        const saved = savedPersonalWorkspaceRef.current;
        isAdminViewerModeRef.current = false;
        setIsAdminViewerMode(false);
        if (saved) {
          savedPersonalWorkspaceRef.current = null;
          notebooksRef.current = saved.notebooks;
          customFoldersRef.current = saved.customFolders;
          setNotebooks(saved.notebooks);
          setCustomFolders(saved.customFolders);
          setOpenNotebookIds(saved.openNotebookIds);
          setActiveNotebookId(saved.activeNotebookId);
          setActivePageIndex(saved.activePageIndex);
          setActiveLibraryFolder(saved.activeLibraryFolder);
          setViewMode('library');
        }
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    currentUser?.uid,
    currentUser?.email,
    customFoldersRef,
    notebooksRef,
    setActiveLibraryFolder,
    setActiveNotebookId,
    setActivePageIndex,
    setCustomFolders,
    setNotebooks,
    setOpenNotebookIds,
    setViewMode,
  ]);

  const enterAdminViewerMode = useCallback(async () => {
    if (!canViewAdminWorkspace || !adminWorkspaceOwnerUid) {
      showToast('🔒 Δεν έχεις ενεργή πρόσβαση Admin View.');
      return;
    }
    setIsLoadingAdminViewer(true);
    try {
      pauseAndReleaseSimulationsRef.current({ closingTab: true });
      const { notebooks: adminNotebooks, customFolders: adminFolders } =
        await fetchAdminWorkspaceReadOnly(adminWorkspaceOwnerUid);

      // Snapshot personal workspace ONLY when entering from normal mode (not on refresh)
      if (!isAdminViewerModeRef.current) {
        savedPersonalWorkspaceRef.current = {
          notebooks: notebooksRef.current,
          customFolders: customFoldersRef.current,
          openNotebookIds: [...openNotebookIds],
          activeNotebookId,
          activePageIndex,
          activeLibraryFolder,
          viewMode,
        };
      }

      isAdminViewerModeRef.current = true;
      setIsAdminViewerMode(true);
      isLivePdfModeRef.current = false;
      setIsLivePdfMode(false);

      // Keep the public Showcase (`Ιδέες`) notebooks visible alongside Admin's workspace
      const currentShowcase = notebooksRef.current.filter((n) => isShowcaseNotebook(n));
      const adminIds = new Set(adminNotebooks.map((n) => n.id));
      const combinedAdminNotebooks = [
        ...adminNotebooks,
        ...currentShowcase.filter((n) => !adminIds.has(n.id)),
      ];

      notebooksRef.current = combinedAdminNotebooks;
      customFoldersRef.current = adminFolders;
      setNotebooks(combinedAdminNotebooks);
      setCustomFolders(adminFolders);
      setOpenNotebookIds([]);
      setActiveNotebookId(combinedAdminNotebooks[0]?.id || '');
      setActivePageIndex(0);
      setActiveLibraryFolder(null);
      setViewMode('library');
      showToast(
        `👁️ Admin View ενεργό (${adminNotebooks.length} αρχεία — μόνο προβολή, Sim & Live PDF).`
      );
    } catch (err: any) {
      console.error('[AdminViewer] Failed to load Admin workspace:', err);
      showToast(
        `⚠️ Αδυναμία φόρτωσης Admin View: ${err?.message || 'Έλεγξε τα δικαιώματα πρόσβασης.'}`
      );
    } finally {
      setIsLoadingAdminViewer(false);
    }
  }, [
    activeLibraryFolder,
    activeNotebookId,
    activePageIndex,
    adminWorkspaceOwnerUid,
    canViewAdminWorkspace,
    customFoldersRef,
    isLivePdfModeRef,
    notebooksRef,
    openNotebookIds,
    pauseAndReleaseSimulationsRef,
    setActiveLibraryFolder,
    setActiveNotebookId,
    setActivePageIndex,
    setCustomFolders,
    setIsLivePdfMode,
    setNotebooks,
    setOpenNotebookIds,
    setViewMode,
    showToast,
    viewMode,
  ]);

  const exitAdminViewerMode = useCallback(() => {
    if (!isAdminViewerModeRef.current) return;
    pauseAndReleaseSimulationsRef.current({ closingTab: true });
    isLivePdfModeRef.current = false;
    setIsLivePdfMode(false);
    isAdminViewerModeRef.current = false;
    setIsAdminViewerMode(false);

    const saved = savedPersonalWorkspaceRef.current;
    savedPersonalWorkspaceRef.current = null;
    if (saved) {
      notebooksRef.current = saved.notebooks;
      customFoldersRef.current = saved.customFolders;
      setNotebooks(saved.notebooks);
      setCustomFolders(saved.customFolders);
      setOpenNotebookIds(saved.openNotebookIds);
      setActiveNotebookId(saved.activeNotebookId);
      setActivePageIndex(saved.activePageIndex);
      setActiveLibraryFolder(saved.activeLibraryFolder);
      setViewMode('library');
    } else {
      setViewMode('library');
    }
    showToast('↩️ Επέστρεψες στη δική σου Βιβλιοθήκη.');
  }, [
    customFoldersRef,
    isLivePdfModeRef,
    notebooksRef,
    pauseAndReleaseSimulationsRef,
    setActiveLibraryFolder,
    setActiveNotebookId,
    setActivePageIndex,
    setCustomFolders,
    setIsLivePdfMode,
    setNotebooks,
    setOpenNotebookIds,
    setViewMode,
    showToast,
  ]);

  return {
    canViewAdminWorkspace,
    adminWorkspaceOwnerUid,
    isAdminViewerMode,
    isAdminViewerModeRef,
    isLoadingAdminViewer,
    enterAdminViewerMode,
    exitAdminViewerMode,
  };
}
