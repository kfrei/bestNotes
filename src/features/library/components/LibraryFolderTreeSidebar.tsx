import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  ClipboardList,
  Folder,
  FolderOpen,
  GripVertical,
  Home,
  PanelLeftClose,
  Play,
} from 'lucide-react';
import type { Notebook } from '../../../types/note';
import { isShowcaseFolderPath, isShowcaseNotebook } from '../../../services/storage';
import {
  LIVE_PDF_LIBRARY_FOLDER_KEY,
  isNotebookPublishedAsLivePdf,
} from '../../livePdf/livePdfCloudService';

export const WORKSHEETS_LIBRARY_FOLDER_KEY = '__worksheets__';

export function isWorksheetNotebookForLibrary(nb: Notebook): boolean {
  return (
    !nb.id.startsWith('sandbox-') &&
    Array.isArray(nb.pages) &&
    nb.pages.some((p) => Array.isArray(p.worksheetBlocks) && p.worksheetBlocks.length > 0)
  );
}

export interface LibraryTreeFolderEntry {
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

export interface LibraryFolderTreeSidebarProps {
  isOpen: boolean;
  asideRef?: React.RefObject<HTMLElement | null>;
  onClose: () => void;
  folderMap: Map<string, LibraryTreeFolderEntry>;
  notebooks: Notebook[];
  currentFolderPath: string;
  isLivePdfCollectionActive?: boolean;
  isWorksheetsCollectionActive?: boolean;
  draggingLibraryNbId: string | null;
  dragOverFolderName: string | null;
  isDragCopyMode: boolean;
  isAdminUser: boolean;
  showcaseFolderName: string;
  resolveNotebookSpineColor: (nb: Notebook) => string;
  onSelectFolder: (folderPath: string | null) => void;
  onOpenNotebook: (nb: Notebook) => void;
  onNotebookPointerDrag: (e: React.PointerEvent<HTMLElement>, nb: Notebook) => void;
  onThumbPointerEnter: (e: React.PointerEvent<HTMLDivElement>, nbId: string) => void;
  onClearThumbHover: (nbId?: string) => void;
}

const normalizePath = (raw: string) =>
  raw
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean)
    .join('/');

/** Pure CSS grid-row spring accordion (0 RAF when idle, smooth height + opacity reveal) */
const TreeAccordion: React.FC<{ open: boolean; children: React.ReactNode }> = ({
  open,
  children,
}) => (
  <div
    className={`grid transition-[grid-template-rows,opacity] duration-[320ms] ease-[cubic-bezier(0.32,1.06,0.42,1)] ${
      open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
    }`}
  >
    <div className="overflow-hidden">{children}</div>
  </div>
);

export const LibraryFolderTreeSidebar: React.FC<LibraryFolderTreeSidebarProps> = React.memo(({
  isOpen,
  asideRef,
  onClose,
  folderMap,
  notebooks,
  currentFolderPath,
  isLivePdfCollectionActive = false,
  isWorksheetsCollectionActive = false,
  draggingLibraryNbId,
  dragOverFolderName,
  isDragCopyMode,
  isAdminUser,
  showcaseFolderName,
  resolveNotebookSpineColor,
  onSelectFolder,
  onOpenNotebook,
  onNotebookPointerDrag,
  onThumbPointerEnter,
  onClearThumbHover,
}) => {
  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(() => new Set(['__ROOT__']));
  const [expandCycleMode, setExpandCycleMode] = useState<'collapsed' | 'folders' | 'all'>('collapsed');
  const [foldersOnlyOverrideNotes, setFoldersOnlyOverrideNotes] = useState<Set<string>>(() => new Set());
  const [focusedRowKey, setFocusedRowKey] = useState<string>('__ROOT__');
  const treeScrollRef = useRef<HTMLDivElement | null>(null);
  const [pillRect, setPillRect] = useState<{ top: number; height: number; visible: boolean }>({
    top: 0,
    height: 32,
    visible: false,
  });

  // Sync focused gliding pill with active folder / collection
  useEffect(() => {
    if (isLivePdfCollectionActive) setFocusedRowKey(LIVE_PDF_LIBRARY_FOLDER_KEY);
    else if (isWorksheetsCollectionActive) setFocusedRowKey(WORKSHEETS_LIBRARY_FOLDER_KEY);
    else if (currentFolderPath) setFocusedRowKey(currentFolderPath);
    else setFocusedRowKey('__ROOT__');
  }, [currentFolderPath, isLivePdfCollectionActive, isWorksheetsCollectionActive]);

  // Measure active row inside the tree container for the gliding Liquid Glass pill
  useLayoutEffect(() => {
    const container = treeScrollRef.current;
    if (!container) return;
    const measure = () => {
      const target = container.querySelector<HTMLElement>(
        `[data-tree-row-key="${CSS.escape(focusedRowKey)}"]`
      );
      if (!target) {
        setPillRect((prev) => (prev.visible ? { ...prev, visible: false } : prev));
        return;
      }
      const cRect = container.getBoundingClientRect();
      const tRect = target.getBoundingClientRect();
      const nextTop = Math.round(tRect.top - cRect.top + container.scrollTop);
      const nextHeight = Math.round(tRect.height);
      setPillRect((prev) =>
        prev.top === nextTop && prev.height === nextHeight && prev.visible
          ? prev
          : { top: nextTop, height: nextHeight, visible: true }
      );
    };
    measure();
    const tId = window.setTimeout(measure, 340);
    return () => window.clearTimeout(tId);
  }, [focusedRowKey, expandedPaths, isOpen, notebooks.length, folderMap.size]);

  // Ensure that whenever the sidebar mounts/remounts (e.g. returning from Teacher Portal or Community Hub)
  // while `isOpen` is false, it starts cleanly collapsed without waiting for parent App.tsx layout effect.
  useLayoutEffect(() => {
    const el = asideRef?.current;
    if (!el) return;
    if (!isOpen) {
      el.style.transition = 'none';
      el.style.visibility = 'hidden';
      el.style.transform = 'translate3d(-100%, 0, 0)';
    } else {
      el.style.transition = 'none';
      el.style.visibility = 'visible';
      el.style.transform = 'translate3d(0px, 0, 0)';
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-expand ancestors of the currently opened folder so the user always sees where they are
  useEffect(() => {
    if (!currentFolderPath) return;
    const parts = currentFolderPath.split('/');
    setExpandedPaths((prev) => {
      let changed = false;
      const next = new Set(prev);
      let acc = '';
      for (const seg of parts) {
        acc = acc ? `${acc}/${seg}` : seg;
        if (!next.has(acc)) {
          next.add(acc);
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [currentFolderPath]);

  // Build sorted children map & notebooks-by-folder map in O(N)
  const { childrenByParent, notesByFolder, allFolderPaths } = useMemo(() => {
    const childMap = new Map<string, LibraryTreeFolderEntry[]>();
    const paths: string[] = [];
    for (const entry of folderMap.values()) {
      paths.push(entry.path);
      const pKey = entry.parentPath || '';
      const list = childMap.get(pKey) || [];
      list.push(entry);
      childMap.set(pKey, list);
    }
    for (const list of childMap.values()) {
      list.sort((a, b) => a.name.localeCompare(b.name, 'el'));
    }

    const nMap = new Map<string, Notebook[]>();
    for (const nb of notebooks) {
      if (nb.id.startsWith('sandbox-') || nb.id.startsWith('community-admin-edit::')) continue;
      const fKey = normalizePath(nb.folder || '');
      const list = nMap.get(fKey) || [];
      list.push(nb);
      nMap.set(fKey, list);
    }
    for (const list of nMap.values()) {
      list.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    }

    return { childrenByParent: childMap, notesByFolder: nMap, allFolderPaths: paths };
  }, [folderMap, notebooks]);

  // Spring-loaded folders (macOS Finder style):
  // When dragging a note and hovering over a collapsed folder that has subfolders,
  // automatically expand it after 550ms so you can drill down into nested subfolders.
  useEffect(() => {
    if (!draggingLibraryNbId || !dragOverFolderName) return;
    const isRootTarget = dragOverFolderName === '__ROOT__';
    const hasSubfolders = isRootTarget
      ? (childrenByParent.get('') || []).length > 0
      : (childrenByParent.get(dragOverFolderName) || []).length > 0;
    if (!hasSubfolders || expandedPaths.has(dragOverFolderName)) return;

    const timer = window.setTimeout(() => {
      setExpandedPaths((prev) => {
        if (prev.has(dragOverFolderName)) return prev;
        const next = new Set(prev);
        next.add(dragOverFolderName);
        return next;
      });
    }, 550);

    return () => window.clearTimeout(timer);
  }, [draggingLibraryNbId, dragOverFolderName, childrenByParent, expandedPaths]);

  const toggleExpand = (pathKey: string) => {
    if (expandCycleMode === 'folders' && pathKey !== '__ROOT__') {
      // If user clicks a folder while in folders-only overview, reveal its notes on demand
      const alreadyShowingNotes = foldersOnlyOverrideNotes.has(pathKey);
      if (expandedPaths.has(pathKey) && !alreadyShowingNotes) {
        setFoldersOnlyOverrideNotes((prev) => {
          const next = new Set(prev);
          next.add(pathKey);
          return next;
        });
        return;
      }
      if (alreadyShowingNotes) {
        setFoldersOnlyOverrideNotes((prev) => {
          const next = new Set(prev);
          next.delete(pathKey);
          return next;
        });
      }
    }
    setExpandedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(pathKey)) next.delete(pathKey);
      else next.add(pathKey);
      return next;
    });
  };

  const handleToggleExpandAll = () => {
    if (expandCycleMode === 'collapsed') {
      // Step 1: Expand ONLY folders & subfolders (hide inner notes for clean hierarchy view)
      const folderPathsWithSubfolders = allFolderPaths.filter(
        (p) => (childrenByParent.get(p) || []).length > 0
      );
      setExpandedPaths(new Set(['__ROOT__', ...folderPathsWithSubfolders]));
      setFoldersOnlyOverrideNotes(new Set());
      setExpandCycleMode('folders');
    } else if (expandCycleMode === 'folders') {
      // Step 2: Expand ALL folders, subfolders AND their notes/contents
      setExpandedPaths(
        new Set([
          '__ROOT__',
          LIVE_PDF_LIBRARY_FOLDER_KEY,
          WORKSHEETS_LIBRARY_FOLDER_KEY,
          ...allFolderPaths,
        ])
      );
      setFoldersOnlyOverrideNotes(new Set());
      setExpandCycleMode('all');
    } else {
      // Step 3: Collapse everything back cleanly
      setExpandedPaths(new Set(['__ROOT__']));
      setFoldersOnlyOverrideNotes(new Set());
      setExpandCycleMode('collapsed');
    }
  };

  const rootNotes = notesByFolder.get('') || [];
  const rootFolders = childrenByParent.get('') || [];
  const livePdfNotes = useMemo(
    () =>
      notebooks.filter(
        (nb) =>
          !nb.id.startsWith('sandbox-') &&
          !nb.id.startsWith('community-admin-edit::') &&
          isNotebookPublishedAsLivePdf(nb)
      ),
    [notebooks]
  );
  const worksheetNotes = useMemo(
    () => notebooks.filter((nb) => isWorksheetNotebookForLibrary(nb)),
    [notebooks]
  );
  const isRootExpanded = expandedPaths.has('__ROOT__');
  const isLivePdfExpanded = expandedPaths.has(LIVE_PDF_LIBRARY_FOLDER_KEY);
  const isWorksheetsExpanded = expandedPaths.has(WORKSHEETS_LIBRARY_FOLDER_KEY);
  const isRootActive =
    !currentFolderPath && !isLivePdfCollectionActive && !isWorksheetsCollectionActive;
  const isRootDropHover = dragOverFolderName === '__ROOT__' && Boolean(draggingLibraryNbId);

  const renderNoteRow = (nb: Notebook, isNested = true) => {
    const spineColor = resolveNotebookSpineColor(nb);
    const isDraggingThis = draggingLibraryNbId === nb.id;
    const isLockedShowcase = isShowcaseNotebook(nb) && !isAdminUser;
    const isLivePdf = isNotebookPublishedAsLivePdf(nb);

    return (
      <div
        key={`tree-nb-${nb.id}`}
        onPointerDown={(e) => {
          onClearThumbHover();
          onNotebookPointerDrag(e, nb);
        }}
        onPointerEnter={(e) => onThumbPointerEnter(e, nb.id)}
        onPointerLeave={() => onClearThumbHover(nb.id)}
        onClick={(e) => {
          e.stopPropagation();
          onOpenNotebook(nb);
        }}
        style={{ paddingLeft: isNested ? '10px' : '22px' }}
        className={`group relative z-[1] flex items-center gap-2 pr-2 py-1.5 rounded-lg text-[12px] transition-all duration-150 active:scale-[0.985] select-none [-webkit-touch-callout:none] ${
          isLockedShowcase
            ? 'cursor-pointer text-slate-600 hover:bg-white/65'
            : 'cursor-grab active:cursor-grabbing text-[#1e293b] hover:bg-white/70 hover:text-[#1b2a4a]'
        } ${isDraggingThis ? 'opacity-40 bg-sky-50' : ''}`}
        title={
          isLockedShowcase
            ? `Άνοιγμα «${nb.title}» (Demo)`
            : `Κλικ για άνοιγμα · Σύρε για Μετακίνηση · +Shift για Αντιγραφή`
        }
      >
        <span
          className="w-1.5 h-4 rounded-full shrink-0 shadow-2xs"
          style={{ backgroundColor: spineColor }}
        />
        <span className="truncate flex-1 font-medium leading-tight">{nb.title}</span>
        {isLivePdf && (
          <span className="px-1 py-[1px] rounded-[4px] bg-emerald-600 text-white text-[8.5px] font-extrabold tracking-wide shrink-0">
            LIVE
          </span>
        )}
        {!isLockedShowcase && (
          <GripVertical className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-500 shrink-0 transition-colors" />
        )}
      </div>
    );
  };

  const renderFolderNode = (entry: LibraryTreeFolderEntry, depth: number) => {
    const isExpanded = expandedPaths.has(entry.path);
    const isActive = focusedRowKey === entry.path || currentFolderPath === entry.path;
    const childFolders = childrenByParent.get(entry.path) || [];
    const childNotes = notesByFolder.get(entry.path) || [];
    const hasChildren = childFolders.length > 0 || childNotes.length > 0;
    const folderColor = entry.color || '#f59e0b';
    const isLockedShowcase =
      isShowcaseFolderPath(entry.path, showcaseFolderName) && !isAdminUser;
    const isDropHover = dragOverFolderName === entry.path && Boolean(draggingLibraryNbId);

    return (
      <div key={`tree-folder-${entry.path}`}>
        <div
          data-tree-row-key={entry.path}
          data-library-folder-drop={isLockedShowcase ? undefined : entry.path}
          onClick={() => {
            setFocusedRowKey(entry.path);
            toggleExpand(entry.path);
          }}
          style={{ paddingLeft: depth === 1 ? '14px' : '6px' }}
          className={`group relative z-[1] flex items-center gap-1.5 pr-2 py-1.5 rounded-lg text-[12.5px] cursor-pointer transition-all duration-150 active:scale-[0.985] select-none ${
            isDropHover
              ? isDragCopyMode
                ? 'bg-sky-100/90 text-sky-900 ring-2 ring-sky-500 font-semibold shadow-xs'
                : 'bg-emerald-100/90 text-emerald-900 ring-2 ring-emerald-500 font-semibold shadow-xs'
              : isActive
              ? 'text-[#1b2a4a] font-semibold'
              : 'text-[#2c3e50] hover:bg-white/55 font-medium'
          }`}
          title={`Κλικ: άνοιγμα/κλείσιμο φακέλου «${entry.name}» (${entry.count} αρχεία)`}
        >
          <button
            type="button"
            data-no-card-drag="true"
            onClick={(e) => {
              e.stopPropagation();
              setFocusedRowKey(entry.path);
              toggleExpand(entry.path);
            }}
            className={`w-5 h-5 flex items-center justify-center rounded-md hover:bg-black/5 shrink-0 transition-transform duration-200 ${
              hasChildren ? 'text-slate-500' : 'text-transparent pointer-events-none'
            }`}
            aria-label={isExpanded ? 'Σύμπτυξη φακέλου' : 'Ανάπτυξη φακέλου'}
          >
            <ChevronRight
              className={`w-3.5 h-3.5 transition-transform duration-[260ms] ease-[cubic-bezier(0.32,1.15,0.42,1)] ${
                isExpanded ? 'rotate-90 text-[#1b2a4a]' : 'rotate-0'
              }`}
            />
          </button>

          {isExpanded ? (
            <FolderOpen
              className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-105"
              style={{ color: folderColor, fill: `${folderColor}30` }}
            />
          ) : (
            <Folder
              className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-105"
              style={{ color: folderColor, fill: `${folderColor}35` }}
            />
          )}

          <span className="truncate flex-1 leading-tight">{entry.name}</span>

          <span
            className={`text-[10px] font-semibold tabular-nums px-1.5 py-0.5 rounded-[5px] shrink-0 transition-colors ${
              isActive
                ? 'bg-[#234978]/12 text-[#234978]'
                : 'bg-[#ebe5d8]/80 text-slate-500'
            }`}
          >
            {entry.count}
          </span>
        </div>

        {hasChildren && (
          <TreeAccordion open={isExpanded}>
            <div
              className="mt-0.5 space-y-0.5 relative"
              style={{
                borderLeft: '1px solid rgba(214, 207, 194, 0.78)',
                marginLeft: depth === 1 ? '23px' : '15px',
                paddingLeft: '4px',
              }}
            >
              {childFolders.map((cf) => renderFolderNode(cf, depth + 1))}
              {(expandCycleMode !== 'folders' || foldersOnlyOverrideNotes.has(entry.path)) &&
                childNotes.map((nb) => renderNoteRow(nb, true))}
            </div>
          </TreeAccordion>
        )}
      </div>
    );
  };

  return (
    <>
      {/* Mobile backdrop overlay (smooth fade in/out) */}
      <div
        onClick={onClose}
        aria-hidden={!isOpen}
        className={`md:hidden fixed inset-0 z-30 bg-slate-900/20 backdrop-blur-[2px] transition-opacity duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      />

      {/* Floating Warm Liquid Glass Overlay Sidebar — glides smoothly OVER library content with frosted blur */}
      <aside
        ref={asideRef}
        aria-label="Δέντρο Φακέλων & Αρχείων"
        aria-hidden={!isOpen}
        className={`fixed md:absolute inset-y-0 left-0 z-40 w-[292px] max-w-[85vw] shrink-0 h-full p-2.5 flex flex-col ${
          isOpen ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
      >
        <div
          style={{
            backdropFilter: 'blur(22px) saturate(185%)',
            WebkitBackdropFilter: 'blur(22px) saturate(185%)',
          }}
          className="relative flex-1 min-h-0 flex flex-col rounded-2xl overflow-hidden bg-[#fdfbf7]/44 border border-white/80 shadow-[0_18px_46px_-14px_rgba(27,42,74,0.22),0_0_0_1px_rgba(223,216,203,0.52),inset_0_1px_0_rgba(255,255,255,0.92)]"
        >
          {/* Top Header */}
          <div className="flex items-center justify-between gap-2 px-3.5 py-3 border-b border-white/55 bg-[#fdfbf7]/24 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#1b2a4a] truncate">
                ΔΕΝΤΡΟ ΦΑΚΕΛΩΝ
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleToggleExpandAll}
                className={`p-1.5 rounded-lg transition active:scale-95 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#234978]/35 ${
                  expandCycleMode === 'folders'
                    ? 'bg-[#234978]/14 text-[#1b2a4a]'
                    : expandCycleMode === 'all'
                    ? 'bg-[#1b2a4a] text-white'
                    : 'text-slate-600 hover:text-[#1b2a4a] hover:bg-white/70'
                }`}
                title={
                  expandCycleMode === 'collapsed'
                    ? 'Άνοιγμα όλων των φακέλων & υποφακέλων'
                    : expandCycleMode === 'folders'
                    ? 'Εμφάνιση και των περιεχομένων (αρχείων)'
                    : 'Σύμπτυξη όλων'
                }
              >
                {expandCycleMode === 'all' ? (
                  <ChevronsDownUp className="w-4 h-4" />
                ) : (
                  <ChevronsUpDown className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-slate-600 hover:text-[#1b2a4a] hover:bg-white/70 transition active:scale-95 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#234978]/35"
                title="Κλείσιμο πλευρικού πίνακα"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Scrollable Hierarchical Tree with Gliding Liquid Glass Active Pill */}
          <div
            ref={treeScrollRef}
            className="relative flex-1 overflow-y-auto overscroll-contain px-2.5 py-2.5 space-y-1"
          >
            {/* Gliding Frosted Active Pill (measured via useLayoutEffect) */}
            <div
              aria-hidden="true"
              style={{
                transform: `translate3d(0, ${pillRect.top}px, 0)`,
                height: `${pillRect.height}px`,
                opacity: pillRect.visible ? 1 : 0,
              }}
              className="pointer-events-none absolute left-2.5 right-2.5 top-0 z-0 rounded-lg bg-white/88 border border-white/95 shadow-[0_4px_14px_-5px_rgba(27,42,74,0.16),0_0_0_1px_rgba(223,216,203,0.6),inset_0_1px_0_#ffffff] transition-[transform,height,opacity] duration-[360ms] ease-[cubic-bezier(0.32,1.14,0.42,1)]"
            />

              {/* Root: Βιβλιοθήκη */}
              <div>
                <div
                  data-tree-row-key="__ROOT__"
                  data-library-folder-drop="__ROOT__"
                  onClick={() => {
                    setFocusedRowKey('__ROOT__');
                    toggleExpand('__ROOT__');
                  }}
                  className={`relative z-[1] flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[12.5px] cursor-pointer transition-all duration-150 active:scale-[0.985] select-none ${
                    isRootDropHover
                      ? isDragCopyMode
                        ? 'bg-sky-100/90 text-sky-900 ring-2 ring-sky-500 font-semibold shadow-xs'
                        : 'bg-emerald-100/90 text-emerald-900 ring-2 ring-emerald-500 font-semibold shadow-xs'
                      : isRootActive || focusedRowKey === '__ROOT__'
                      ? 'text-[#1b2a4a] font-semibold'
                      : 'text-[#2c3e50] hover:bg-white/55 font-medium'
                  }`}
                  title="Κλικ: άνοιγμα/κλείσιμο δέντρου Βιβλιοθήκης"
                >
                  <button
                    type="button"
                    data-no-card-drag="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFocusedRowKey('__ROOT__');
                      toggleExpand('__ROOT__');
                    }}
                    className="w-5 h-5 flex items-center justify-center rounded-md hover:bg-black/5 text-slate-500 shrink-0"
                    aria-label={isRootExpanded ? 'Σύμπτυξη Βιβλιοθήκης' : 'Ανάπτυξη Βιβλιοθήκης'}
                  >
                    <ChevronRight
                      className={`w-3.5 h-3.5 transition-transform duration-[260ms] ease-[cubic-bezier(0.32,1.15,0.42,1)] ${
                        isRootExpanded ? 'rotate-90 text-[#1b2a4a]' : 'rotate-0'
                      }`}
                    />
                  </button>
                  <Home className="w-4 h-4 text-[#234978] shrink-0" />
                  <span className="truncate flex-1">Βιβλιοθήκη</span>
                  <span className="text-[10px] font-semibold tabular-nums px-1.5 py-0.5 rounded-[5px] bg-[#ebe5d8]/80 text-slate-600 shrink-0">
                    {notebooks.length}
                  </span>
                </div>

                <TreeAccordion open={isRootExpanded}>
                  <div className="mt-1 space-y-0.5">
                    {/* Smart Collection: Live PDF (Διαδραστικά Αρχεία Μαθητή) */}
                    {livePdfNotes.length > 0 && (
                      <div>
                        <div
                          data-tree-row-key={LIVE_PDF_LIBRARY_FOLDER_KEY}
                          onClick={() => {
                            setFocusedRowKey(LIVE_PDF_LIBRARY_FOLDER_KEY);
                            onSelectFolder(
                              isLivePdfCollectionActive ? null : LIVE_PDF_LIBRARY_FOLDER_KEY
                            );
                          }}
                          style={{ paddingLeft: '20px' }}
                          className={`group relative z-[1] flex items-center gap-1.5 pr-2 py-1.5 rounded-lg text-[12.5px] cursor-pointer transition-all duration-150 active:scale-[0.985] select-none ${
                            isLivePdfCollectionActive
                              ? 'text-emerald-900 font-semibold'
                              : 'text-[#1b2a4a] hover:bg-emerald-50/60 font-medium'
                          }`}
                          title="Συλλογή Live PDF: Προβολή όλων των διαδραστικών αρχείων με σύνδεσμο μαθητή"
                        >
                          <button
                            type="button"
                            data-no-card-drag="true"
                            onClick={(e) => {
                              e.stopPropagation();
                              setFocusedRowKey(LIVE_PDF_LIBRARY_FOLDER_KEY);
                              toggleExpand(LIVE_PDF_LIBRARY_FOLDER_KEY);
                            }}
                            className="w-5 h-5 flex items-center justify-center rounded-md hover:bg-black/5 text-slate-500 shrink-0 transition-colors"
                            aria-label={isLivePdfExpanded ? 'Σύμπτυξη Live PDF' : 'Ανάπτυξη Live PDF'}
                          >
                            <ChevronRight
                              className={`w-3.5 h-3.5 transition-transform duration-[260ms] ease-[cubic-bezier(0.32,1.15,0.42,1)] ${
                                isLivePdfExpanded ? 'rotate-90 text-emerald-700' : 'rotate-0'
                              }`}
                            />
                          </button>
                          <span className="inline-flex items-center justify-center w-4 h-4 rounded-[4px] bg-emerald-600 text-white shrink-0 shadow-2xs">
                            <Play className="w-2.5 h-2.5 fill-current translate-x-[0.5px]" />
                          </span>
                          <span className="truncate flex-1 leading-tight">Live PDF</span>
                          <span
                            className={`text-[10px] font-semibold tabular-nums px-1.5 py-0.5 rounded-[5px] shrink-0 ${
                              isLivePdfCollectionActive
                                ? 'bg-emerald-600 text-white'
                                : 'bg-emerald-100/90 text-emerald-800'
                            }`}
                          >
                            {livePdfNotes.length}
                          </span>
                        </div>
                        <TreeAccordion open={isLivePdfExpanded}>
                          <div
                            className="mt-0.5 space-y-0.5"
                            style={{
                              borderLeft: '1px solid rgba(16, 185, 129, 0.3)',
                              marginLeft: '29px',
                            }}
                          >
                            {livePdfNotes.map((nb) => renderNoteRow(nb, true))}
                          </div>
                        </TreeAccordion>
                      </div>
                    )}

                    {/* Smart Collection: Φύλλα Εργασίας */}
                    {worksheetNotes.length > 0 && (
                      <div>
                        <div
                          data-tree-row-key={WORKSHEETS_LIBRARY_FOLDER_KEY}
                          onClick={() => {
                            setFocusedRowKey(WORKSHEETS_LIBRARY_FOLDER_KEY);
                            onSelectFolder(
                              isWorksheetsCollectionActive ? null : WORKSHEETS_LIBRARY_FOLDER_KEY
                            );
                          }}
                          style={{ paddingLeft: '20px' }}
                          className={`group relative z-[1] flex items-center gap-1.5 pr-2 py-1.5 rounded-lg text-[12.5px] cursor-pointer transition-all duration-150 active:scale-[0.985] select-none ${
                            isWorksheetsCollectionActive
                              ? 'text-[#1b2a4a] font-semibold'
                              : 'text-[#1b2a4a] hover:bg-white/55 font-medium'
                          }`}
                          title="Συλλογή Φύλλων Εργασίας: Προβολή όλων των διαδραστικών φύλλων εργασίας"
                        >
                          <button
                            type="button"
                            data-no-card-drag="true"
                            onClick={(e) => {
                              e.stopPropagation();
                              setFocusedRowKey(WORKSHEETS_LIBRARY_FOLDER_KEY);
                              toggleExpand(WORKSHEETS_LIBRARY_FOLDER_KEY);
                            }}
                            className="w-5 h-5 flex items-center justify-center rounded-md hover:bg-black/5 text-slate-500 shrink-0 transition-colors"
                            aria-label={
                              isWorksheetsExpanded
                                ? 'Σύμπτυξη Φύλλων Εργασίας'
                                : 'Ανάπτυξη Φύλλων Εργασίας'
                            }
                          >
                            <ChevronRight
                              className={`w-3.5 h-3.5 transition-transform duration-[260ms] ease-[cubic-bezier(0.32,1.15,0.42,1)] ${
                                isWorksheetsExpanded ? 'rotate-90 text-[#1b2a4a]' : 'rotate-0'
                              }`}
                            />
                          </button>
                          <span className="inline-flex items-center justify-center w-4 h-4 rounded-[4px] bg-[#1b2a4a] text-white shrink-0 shadow-2xs">
                            <ClipboardList className="w-2.5 h-2.5" />
                          </span>
                          <span className="truncate flex-1 leading-tight">Φύλλα Εργασίας</span>
                          <span
                            className={`text-[10px] font-semibold tabular-nums px-1.5 py-0.5 rounded-[5px] shrink-0 ${
                              isWorksheetsCollectionActive
                                ? 'bg-[#1b2a4a] text-white'
                                : 'bg-[#eef3f8] text-[#1b2a4a]'
                            }`}
                          >
                            {worksheetNotes.length}
                          </span>
                        </div>
                        <TreeAccordion open={isWorksheetsExpanded}>
                          <div
                            className="mt-0.5 space-y-0.5"
                            style={{
                              borderLeft: '1px solid rgba(27, 42, 74, 0.2)',
                              marginLeft: '29px',
                            }}
                          >
                            {worksheetNotes.map((nb) => renderNoteRow(nb, true))}
                          </div>
                        </TreeAccordion>
                      </div>
                    )}

                    {rootFolders.map((entry) => renderFolderNode(entry, 1))}
                    {rootNotes.length > 0 && (
                      <div className="pt-1 mt-1 border-t border-[#dfd8cb]/60 space-y-0.5">
                        {rootNotes.map((nb) => renderNoteRow(nb, false))}
                      </div>
                    )}
                  </div>
                </TreeAccordion>
            </div>
          </div>

          {/* Bottom Drag & Drop + Shift Copy Hint */}
          <div className="px-3.5 py-2.5 border-t border-white/55 bg-[#f7f5f0]/26 shrink-0">
            <div className="flex items-center justify-between gap-2 text-[10.5px] font-medium text-slate-600">
              <span>Σύρε: Μετακίνηση</span>
              <span className="px-1.5 py-0.5 rounded-[5px] bg-white/80 border border-white/90 text-[#1b2a4a] font-semibold">
                + Shift: Αντιγραφή
              </span>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
});
LibraryFolderTreeSidebar.displayName = 'LibraryFolderTreeSidebar';
