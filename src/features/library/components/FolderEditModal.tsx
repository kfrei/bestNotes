import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Star, X, Folder, Home } from 'lucide-react';
import {
  FOLDER_PRESET_COLORS,
  FOLDER_PRESET_ICONS,
  renderFolderCustomIcon,
} from '../constants/folderPresets';

export interface EditingFolderModalData {
  mode?: 'create' | 'edit';
  name: string;
  originalPath: string;
  parentPath: string;
  color: string;
  icon: string;
  favorite: boolean;
  showMoveTree?: boolean;
  anchorRect?: { top: number; left: number; right: number; bottom: number; width: number; height: number } | null;
}

export interface FolderNodeInfo {
  path: string;
  name: string;
  parentPath: string;
  color?: string;
  icon?: string;
}

export interface FolderEditModalProps {
  editingFolderModal: EditingFolderModalData | null;
  folderMap: Map<string, FolderNodeInfo>;
  onClose: () => void;
  onUpdateModal: (
    updater: (prev: EditingFolderModalData | null) => EditingFolderModalData | null
  ) => void;
  onSave: (
    originalPath: string,
    name: string,
    parentPath: string,
    color: string,
    icon: string,
    favorite: boolean,
    silent?: boolean
  ) => string | void;
}

export const FolderEditModal: React.FC<FolderEditModalProps> = ({
  editingFolderModal,
  folderMap,
  onClose,
  onUpdateModal,
  onSave,
}) => {
  const [pos, setPos] = useState<{ top: number; left: number; width: number; maxHeight: number; originX: number; originY: number }>({
    top: 84,
    left: 200,
    width: 460,
    maxHeight: 680,
    originX: 230,
    originY: 0,
  });
  const [entered, setEntered] = useState(false);
  const [settled, setSettled] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const latestModalRef = useRef<EditingFolderModalData | null>(editingFolderModal);
  latestModalRef.current = editingFolderModal;
  const nameDebounceTimerRef = useRef<number | null>(null);

  const isOpen = Boolean(editingFolderModal);
  const anchorRect = editingFolderModal?.anchorRect ?? null;

  const commitLiveEdit = (next: EditingFolderModalData) => {
    if (next.mode === 'create' || !next.originalPath) return;
    if (nameDebounceTimerRef.current !== null) {
      window.clearTimeout(nameDebounceTimerRef.current);
      nameDebounceTimerRef.current = null;
    }
    const savedPath = onSave(
      next.originalPath,
      next.name,
      next.parentPath,
      next.color,
      next.icon,
      next.favorite,
      true
    );
    if (typeof savedPath === 'string' && savedPath && savedPath !== next.originalPath) {
      onUpdateModal((prev) =>
        prev ? { ...prev, originalPath: savedPath } : null
      );
    }
  };

  const handleCloseWithCommit = () => {
    const cur = latestModalRef.current;
    if (cur && cur.mode !== 'create' && cur.originalPath) {
      if (nameDebounceTimerRef.current !== null) {
        window.clearTimeout(nameDebounceTimerRef.current);
        nameDebounceTimerRef.current = null;
      }
      onSave(
        cur.originalPath,
        cur.name,
        cur.parentPath,
        cur.color,
        cur.icon,
        cur.favorite,
        true
      );
    }
    onClose();
  };

  useLayoutEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;
    const computePos = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const width = Math.min(460, vw - 24);
      const estH = Math.min(540, vh - 32);

      let left: number;
      let top: number;
      let originX = Math.round(width / 2);
      let originY = 0;

      if (anchorRect) {
        // Prefer positioning near the clicked gear button (aligned slightly left of the gear so it opens neatly over/below the folder)
        const desiredLeft = Math.round(anchorRect.right - width + 18);
        left = Math.max(12, Math.min(vw - width - 12, desiredLeft));
        originX = Math.max(20, Math.min(width - 20, Math.round(anchorRect.left + anchorRect.width / 2 - left)));

        const spaceBelow = vh - anchorRect.bottom - 16;
        const spaceAbove = anchorRect.top - 16;
        if (spaceBelow >= estH || spaceBelow >= spaceAbove) {
          top = Math.max(12, Math.min(vh - estH - 12, Math.round(anchorRect.bottom + 8)));
          originY = 0;
        } else {
          top = Math.max(12, Math.round(anchorRect.top - estH - 8));
          originY = estH;
        }
      } else {
        left = Math.max(12, Math.round((vw - width) / 2));
        top = Math.max(16, Math.round((vh - estH) / 2));
      }

      const maxHeight = Math.max(300, vh - top - 16);
      setPos({ top, left, width, maxHeight, originX, originY });
    };
    computePos();
    window.addEventListener('resize', computePos);
    return () => window.removeEventListener('resize', computePos);
  }, [isOpen, anchorRect]);

  useEffect(() => {
    if (!isOpen) {
      setEntered(false);
      setSettled(false);
      return;
    }
    setEntered(false);
    setSettled(false);
    let settleTimer: number | null = null;
    const rafId = window.requestAnimationFrame(() => {
      setEntered(true);
      settleTimer = window.setTimeout(() => setSettled(true), 290);
    });
    const onOutside = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (panelRef.current?.contains(target)) return;
      handleCloseWithCommit();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleCloseWithCommit();
    };
    window.addEventListener('pointerdown', onOutside, true);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      if (nameDebounceTimerRef.current !== null) {
        window.clearTimeout(nameDebounceTimerRef.current);
        nameDebounceTimerRef.current = null;
      }
      window.removeEventListener('pointerdown', onOutside, true);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!editingFolderModal || typeof document === 'undefined') return null;

  const isCreateMode =
    editingFolderModal.mode === 'create' || !editingFolderModal.originalPath;

  return createPortal(
    <>
      <div
        onClick={handleCloseWithCommit}
        style={{
          backdropFilter: 'blur(5px)',
          WebkitBackdropFilter: 'blur(5px)',
          background: 'rgba(251, 249, 244, 0.22)',
          opacity: entered ? 1 : 0,
          transition: 'opacity 200ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className="fixed inset-0 z-[239]"
      />
      <div
        ref={panelRef}
        data-ui-panel="true"
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
        style={{
          top: pos.top,
          left: pos.left,
          width: pos.width,
          maxHeight: pos.maxHeight,
          transformOrigin: `${pos.originX}px ${pos.originY}px`,
          backdropFilter: 'blur(24px) saturate(190%)',
          WebkitBackdropFilter: 'blur(24px) saturate(190%)',
          opacity: entered ? 1 : 0,
          transform: settled
            ? undefined
            : entered
              ? 'translate3d(0, 0, 0) scale(1)'
              : 'translate3d(0, -8px, 0) scale(0.94)',
          transition: settled
            ? undefined
            : 'opacity 190ms cubic-bezier(0.22, 1, 0.36, 1), transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className="fixed z-[240] overflow-y-auto ipados-liquid-glass bg-[#fdfbf7]/36 rounded-2xl shadow-[0_22px_54px_-12px_rgba(27,42,74,0.24),0_6px_18px_-4px_rgba(27,42,74,0.08),inset_0_1px_1px_rgba(255,255,255,0.95)] border border-white/85 ring-1 ring-black/5 p-5 space-y-4 text-[#2c3e50]"
      >
        {/* Header with Live Preview + Favorite Star + Close */}
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#dfd8cb]">
          <div className="flex items-center gap-3 min-w-0">
            <div
              style={{
                backgroundColor: `${editingFolderModal.color}1f`,
                borderColor: `${editingFolderModal.color}55`,
              }}
              className="w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0"
            >
              {renderFolderCustomIcon(
                editingFolderModal.icon,
                editingFolderModal.color,
                'w-7 h-7'
              )}
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-extrabold text-[#234978] truncate">
                {isCreateMode ? 'Δημιουργία Φακέλου' : 'Επεξεργασία Φακέλου'}
              </h3>
              <p className="text-xs text-[#64748b] truncate">
                {editingFolderModal.parentPath
                  ? `Βιβλιοθήκη › ${editingFolderModal.parentPath.replace(
                      /\//g,
                      ' › '
                    )} › `
                  : 'Βιβλιοθήκη › '}
                <span className="font-bold text-[#234978]">
                  {editingFolderModal.name || (isCreateMode ? 'Νέος Φάκελος' : 'Φάκελος')}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                const next = { ...editingFolderModal, favorite: !editingFolderModal.favorite };
                onUpdateModal(() => next);
                commitLiveEdit(next);
              }}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer focus:outline-none ${
                editingFolderModal.favorite
                  ? 'bg-amber-50 border-amber-300 text-amber-700'
                  : 'bg-[#efebe3] border-[#dfd8cb] text-[#64748b] hover:text-amber-600'
              }`}
              title="Προσθήκη / Αφαίρεση από τα Αγαπημένα"
            >
              <Star
                className={`w-4 h-4 ${
                  editingFolderModal.favorite
                    ? 'fill-amber-400 text-amber-500'
                    : ''
                }`}
              />
              <span>Αγαπημένο</span>
            </button>
            <button
              type="button"
              onClick={handleCloseWithCommit}
              className="p-1.5 rounded-xl text-[#a8a29e] hover:text-[#234978] hover:bg-[#efebe3] cursor-pointer transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 1. Folder Name Input */}
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-[#234978]">
            Όνομα Φακέλου
          </label>
          <input
            type="text"
            autoFocus
            value={editingFolderModal.name}
            onChange={(e) => {
              const nextName = e.target.value;
              const next = { ...editingFolderModal, name: nextName };
              onUpdateModal(() => next);
              if (!isCreateMode && nextName.trim()) {
                if (nameDebounceTimerRef.current !== null) {
                  window.clearTimeout(nameDebounceTimerRef.current);
                }
                nameDebounceTimerRef.current = window.setTimeout(() => {
                  nameDebounceTimerRef.current = null;
                  const cur = latestModalRef.current;
                  if (cur && cur.mode !== 'create' && cur.originalPath && cur.name.trim()) {
                    commitLiveEdit(cur);
                  }
                }, 450);
              }
            }}
            onBlur={() => {
              if (!isCreateMode && editingFolderModal.name.trim()) {
                commitLiveEdit(editingFolderModal);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                onSave(
                  editingFolderModal.originalPath,
                  editingFolderModal.name,
                  editingFolderModal.parentPath,
                  editingFolderModal.color,
                  editingFolderModal.icon,
                  editingFolderModal.favorite,
                  !isCreateMode
                );
                onClose();
              } else if (e.key === 'Escape') {
                handleCloseWithCommit();
              }
            }}
            placeholder="Πληκτρολόγησε όνομα φακέλου..."
            className="w-full px-3 py-2 rounded-xl bg-[#fdfbf7] border border-[#dfd8cb] text-sm font-bold text-[#234978] focus:outline-none focus:border-[#234978] focus:ring-1 focus:ring-[#234978]/30"
          />
        </div>

        {/* 2. Folder Color (12 Two-Tone Colors matching the Folder Card) */}
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-[#234978]">
            Χρώμα Φακέλου
          </label>
          <div className="grid grid-cols-6 sm:grid-cols-12 gap-2">
            {FOLDER_PRESET_COLORS.map((col) => {
              const isSelectedColor =
                editingFolderModal.color.toLowerCase() === col.hex.toLowerCase();
              return (
                <button
                  key={col.hex}
                  type="button"
                  onClick={() => {
                    const next = { ...editingFolderModal, color: col.hex };
                    onUpdateModal(() => next);
                    commitLiveEdit(next);
                  }}
                  style={{ borderColor: `${col.hex}88` }}
                  className={`relative w-full h-8 rounded-md bg-white border overflow-hidden flex flex-col transition cursor-pointer focus:outline-none ${
                    isSelectedColor
                      ? 'ring-2 ring-[#234978] scale-105 shadow-md'
                      : 'opacity-90 hover:opacity-100 hover:scale-105'
                  }`}
                  title={col.label}
                >
                  <span
                    style={{ backgroundColor: col.hex, opacity: 0.68 }}
                    className="w-full h-2 shrink-0 border-b border-black/5"
                  />
                  <span
                    style={{ backgroundColor: col.hex, opacity: 0.28 }}
                    className="w-full flex-1"
                  />
                  {isSelectedColor && (
                    <span
                      style={{ backgroundColor: col.hex }}
                      className="absolute inset-0 m-auto w-2.5 h-2.5 rounded-full ring-2 ring-white shadow-xs"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Folder Icon (Ready-Made Icons) */}
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-[#234978]">
            Εικονίδιο Φακέλου
          </label>
          <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
            {FOLDER_PRESET_ICONS.map((ic) => {
              const isSelectedIcon = editingFolderModal.icon === ic.id;
              return (
                <button
                  key={ic.id}
                  type="button"
                  onClick={() => {
                    const next = { ...editingFolderModal, icon: ic.id };
                    onUpdateModal(() => next);
                    commitLiveEdit(next);
                  }}
                  className={`h-10 rounded-xl border flex items-center justify-center transition cursor-pointer focus:outline-none ${
                    isSelectedIcon
                      ? 'bg-[#efebe3] border-[#234978] ring-2 ring-[#234978]/30 scale-105 shadow-xs'
                      : 'bg-[#fdfbf7] hover:bg-[#efebe3] border-[#dfd8cb]'
                  }`}
                  title={ic.label}
                >
                  {renderFolderCustomIcon(
                    ic.id,
                    editingFolderModal.color,
                    'w-5 h-5'
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* 4. Move Folder Dropdown (Collapsible Hierarchical Folder Tree) */}
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() =>
              onUpdateModal((prev) =>
                prev ? { ...prev, showMoveTree: !prev.showMoveTree } : null
              )
            }
            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#efebe3] hover:bg-[#e4ded2] border border-[#dfd8cb] text-xs font-bold text-[#234978] transition cursor-pointer focus:outline-none"
          >
            <span className="flex items-center gap-2 min-w-0 truncate">
              <span className="text-[#64748b] font-semibold">
                {isCreateMode ? 'Τοποθεσία σε:' : 'Μετακίνηση σε:'}
              </span>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-[#fdfbf7] border border-[#dfd8cb] text-[#234978] font-bold truncate">
                {editingFolderModal.parentPath ? (
                  <>
                    <Folder className="w-3.5 h-3.5 shrink-0 text-[#234978]" />
                    <span className="truncate">
                      {editingFolderModal.parentPath.replace(/\//g, ' › ')}
                    </span>
                  </>
                ) : (
                  <>
                    <Home className="w-3.5 h-3.5 shrink-0 text-[#234978]" />
                    <span>Βιβλιοθήκη (Αρχικός)</span>
                  </>
                )}
              </span>
            </span>
            <span className="text-[11px] font-semibold text-[#64748b] shrink-0">
              {editingFolderModal.showMoveTree ? 'Κλείσιμο ▴' : 'Δέντρο ▾'}
            </span>
          </button>

          {editingFolderModal.showMoveTree &&
            (() => {
              type TreeItem = {
                path: string;
                name: string;
                parentPath: string;
                depth: number;
                isLastSibling: boolean;
                color?: string;
                icon?: string;
              };
              const externalFolders = Array.from(folderMap.values()).filter((f) =>
                isCreateMode
                  ? true
                  : f.path !== editingFolderModal.originalPath &&
                    !f.path.startsWith(`${editingFolderModal.originalPath}/`)
              );
              const childrenByParent = new Map<string, typeof externalFolders>();
              for (const f of externalFolders) {
                const pKey = f.parentPath || '';
                const arr = childrenByParent.get(pKey) || [];
                arr.push(f);
                childrenByParent.set(pKey, arr);
              }
              for (const arr of childrenByParent.values()) {
                arr.sort((a, b) => a.name.localeCompare(b.name, 'el'));
              }
              const treeRows: TreeItem[] = [];
              const buildTreeDfs = (parentKey: string, depth: number) => {
                const kids = childrenByParent.get(parentKey) || [];
                kids.forEach((kid, idx) => {
                  treeRows.push({
                    path: kid.path,
                    name: kid.name,
                    parentPath: kid.parentPath,
                    depth,
                    isLastSibling: idx === kids.length - 1,
                    color: kid.color,
                    icon: kid.icon,
                  });
                  buildTreeDfs(kid.path, depth + 1);
                });
              };
              buildTreeDfs('', 0);

              const isRootSelected = editingFolderModal.parentPath === '';
              return (
                <div className="max-h-56 overflow-y-auto p-2 bg-[#efebe3]/40 rounded-2xl border border-[#dfd8cb] space-y-1">
                  {/* Root Node: Βιβλιοθήκη */}
                  <button
                    type="button"
                    onClick={() => {
                      const next = { ...editingFolderModal, parentPath: '' };
                      onUpdateModal(() => next);
                      commitLiveEdit(next);
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer focus:outline-none ${
                      isRootSelected
                        ? 'bg-[#234978] text-white shadow-2xs'
                        : 'bg-[#fdfbf7] hover:bg-[#efebe3] text-[#2c3e50] border border-[#dfd8cb]/70'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Home
                        className={`w-4 h-4 ${
                          isRootSelected ? 'text-white' : 'text-[#234978]'
                        }`}
                      />
                      <span>Βιβλιοθήκη (Αρχικός Φάκελος)</span>
                    </span>
                    {isRootSelected ? (
                      <span className="text-[10px] font-semibold bg-white/20 text-white px-1.5 py-0.5 rounded-md">
                        Επιλεγμένο
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold text-[#234978] opacity-85">
                        {isCreateMode ? 'Επιλογή' : 'Μετακίνηση εδώ'}
                      </span>
                    )}
                  </button>

                  {/* External Hierarchical Folder Tree Nodes */}
                  {treeRows.map((node) => {
                    const isSelectedParent =
                      editingFolderModal.parentPath === node.path;
                    return (
                      <button
                        key={node.path}
                        type="button"
                        onClick={() => {
                          const next = { ...editingFolderModal, parentPath: node.path };
                          onUpdateModal(() => next);
                          commitLiveEdit(next);
                        }}
                        style={{ paddingLeft: `${(node.depth + 1) * 18 + 8}px` }}
                        className={`w-full flex items-center justify-between pr-2.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer focus:outline-none ${
                          isSelectedParent
                            ? 'bg-[#234978] text-white shadow-2xs'
                            : 'bg-[#fdfbf7] hover:bg-[#efebe3] text-[#2c3e50] border border-[#dfd8cb]/70'
                        }`}
                      >
                        <span className="flex items-center gap-1.5 min-w-0 truncate">
                          <span
                            className={`font-mono text-[11px] select-none ${
                              isSelectedParent ? 'text-white/70' : 'text-[#a8a29e]'
                            }`}
                          >
                            {node.isLastSibling ? '└─' : '├─'}
                          </span>
                          <span className="shrink-0">
                            {renderFolderCustomIcon(
                              node.icon,
                              node.color || '#f59e0b',
                              'w-4 h-4'
                            )}
                          </span>
                          <span className="truncate font-bold">{node.name}</span>
                        </span>
                        {isSelectedParent ? (
                          <span className="text-[10px] font-semibold bg-white/20 text-white px-1.5 py-0.5 rounded-md shrink-0 ml-2">
                            Επιλεγμένο
                          </span>
                        ) : (
                          <span className="text-[10px] font-semibold text-[#234978] opacity-85 shrink-0 ml-2">
                            {isCreateMode ? 'Επιλογή' : 'Μετακίνηση εδώ'}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })()}
        </div>

        {/* Create-mode only primary button (Edit mode auto-saves live to Firebase without Cancel/Save) */}
        {isCreateMode && (
          <div className="pt-1">
            <button
              type="button"
              onClick={() => {
                onSave(
                  editingFolderModal.originalPath,
                  editingFolderModal.name,
                  editingFolderModal.parentPath,
                  editingFolderModal.color,
                  editingFolderModal.icon,
                  editingFolderModal.favorite
                );
                onClose();
              }}
              className="w-full px-4 py-2.5 rounded-xl bg-[#234978] hover:bg-[#1c3c63] text-white text-xs font-bold shadow-xs transition cursor-pointer"
            >
              Δημιουργία Φακέλου
            </button>
          </div>
        )}
      </div>
    </>,
    document.body
  );
};
