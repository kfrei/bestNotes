import React, { useEffect, useRef, useState } from 'react';
import {
  ClipboardPaste,
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  Lock,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import type { ImageObject, NotePage, StrokeObject, TextObject } from '../../types/note';

export interface CopiedLayerClip {
  name: string;
  opacity: number;
  strokes: StrokeObject[];
  images: ImageObject[];
  texts: TextObject[];
}

export interface InternalClipboardPayload {
  strokes: StrokeObject[];
  image?: ImageObject;
  images?: ImageObject[];
  text?: TextObject;
  texts?: TextObject[];
  heatObjects?: any[];
  wasCut?: boolean;
}

export interface LayersFloatingPanelProps {
  open: boolean;
  onClose: () => void;
  activePage: NotePage;
  activeLayerId: string;
  setActiveLayerId: React.Dispatch<React.SetStateAction<string>>;
  copiedLayerClip: CopiedLayerClip | null;
  setCopiedLayerClip: React.Dispatch<React.SetStateAction<CopiedLayerClip | null>>;
  internalClipboardRef: React.MutableRefObject<InternalClipboardPayload | null>;
  lastLassoEmptyTapPtRef: React.MutableRefObject<any>;
  selectedStrokeIds: string[];
  selectedImageId: string | null;
  selectedImageIds: string[];
  selectedLassoTextIds: string[];
  selectedTextId: string | null;
  setSelectedStrokeIds: React.Dispatch<React.SetStateAction<string[]>>;
  setSelectedImageId: React.Dispatch<React.SetStateAction<string | null>>;
  setActiveNodeStrokeId: React.Dispatch<React.SetStateAction<string | null>>;
  getStickyNavBottom: () => number;
  getNextPageZOrder: (page: NotePage) => number;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  pasteFromInternalClipboard: (targetLayerId?: string) => void;
  showToast: (msg: string) => void;
}

const LayersFloatingPanelInner: React.FC<LayersFloatingPanelProps> = ({
  open,
  onClose,
  activePage,
  activeLayerId,
  setActiveLayerId,
  copiedLayerClip,
  setCopiedLayerClip,
  internalClipboardRef,
  lastLassoEmptyTapPtRef,
  selectedStrokeIds,
  selectedImageId,
  selectedImageIds,
  selectedLassoTextIds,
  selectedTextId,
  setSelectedStrokeIds,
  setSelectedImageId,
  setActiveNodeStrokeId,
  getStickyNavBottom,
  getNextPageZOrder,
  updateActivePage,
  pasteFromInternalClipboard,
  showToast,
}) => {
  const [draggingLayerId, setDraggingLayerId] = useState<string | null>(null);
  const [editingLayerId, setEditingLayerId] = useState<string | null>(null);
  const layerDragStartYRef = useRef<number>(0);
  const layerDragClickedNameRef = useRef<boolean>(false);
  const layerDragMovedRef = useRef<boolean>(false);
  const [layersPanelPos, setLayersPanelPos] = useState<{ x: number; y: number } | null>(() => {
    try {
      const raw = localStorage.getItem('bestnotes_layers_panel_pos_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.x === 'number' && typeof parsed.y === 'number') {
          return { x: parsed.x, y: parsed.y };
        }
      }
    } catch {
      // ignore
    }
    return null;
  });
  const layersPanelDragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  useEffect(() => {
    if (!layersPanelPos) return;
    try {
      localStorage.setItem('bestnotes_layers_panel_pos_v1', JSON.stringify(layersPanelPos));
    } catch {
      // ignore
    }
  }, [layersPanelPos]);

  useEffect(() => {
    if (!open) return;
    const minTop = getStickyNavBottom();
    setLayersPanelPos((cur) => {
      const defaultX = Math.max(16, window.innerWidth - 340);
      if (!cur) return { x: defaultX, y: minTop + 6 };
      return {
        x: Math.max(8, Math.min(window.innerWidth - 328, cur.x)),
        y: Math.max(minTop, Math.min(window.innerHeight - 120, cur.y)),
      };
    });
  }, [open, getStickyNavBottom]);

  if (!open) return null;

  const safeNavBottom = getStickyNavBottom();
  const effLayersX = layersPanelPos
    ? Math.max(8, Math.min(window.innerWidth - 328, layersPanelPos.x))
    : Math.max(16, window.innerWidth - 340);
  const effLayersY = layersPanelPos
    ? Math.max(8, Math.min(window.innerHeight - 120, layersPanelPos.y))
    : safeNavBottom + 6;

  return (
    <div
      data-ui-panel="true"
      data-popover-panel="layers"
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      style={{
        left: `${effLayersX}px`,
        top: `${effLayersY}px`,
      }}
      className="fixed z-[100012] w-80 rounded-2xl ipados-liquid-glass bg-[#fdfbf7]/38 backdrop-blur-2xl backdrop-saturate-200 border border-white/85 shadow-[0_16px_40px_-8px_rgba(0,0,0,0.14),0_4px_16px_-2px_rgba(0,0,0,0.05),inset_0_1px_1px_rgba(255,255,255,0.95)] ring-1 ring-black/5 p-3.5 text-[#2c3e50]"
    >
      <div
        style={{ touchAction: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
        onDragStart={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          const targetEl = e.target as HTMLElement | null;
          if (targetEl?.closest('button') || targetEl?.closest('input')) return;
          e.stopPropagation();
          layersPanelDragRef.current = {
            startX: e.clientX,
            startY: e.clientY,
            origX: effLayersX,
            origY: effLayersY,
          };
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
        }}
        onPointerMove={(e) => {
          if (!layersPanelDragRef.current) return;
          e.stopPropagation();
          const dx = e.clientX - layersPanelDragRef.current.startX;
          const dy = e.clientY - layersPanelDragRef.current.startY;
          const nextX = Math.max(
            8,
            Math.min(window.innerWidth - 328, layersPanelDragRef.current.origX + dx)
          );
          const nextY = Math.max(
            8,
            Math.min(window.innerHeight - 120, layersPanelDragRef.current.origY + dy)
          );
          setLayersPanelPos({ x: Math.round(nextX), y: Math.round(nextY) });
        }}
        onPointerUp={(e) => {
          if (!layersPanelDragRef.current) return;
          e.stopPropagation();
          layersPanelDragRef.current = null;
          try {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
          } catch {
            // ignore
          }
        }}
        onPointerCancel={() => {
          layersPanelDragRef.current = null;
        }}
        className="flex items-center justify-between pb-2.5 mb-2 border-b border-[#dfd8cb] cursor-move select-none"
        title="Σύρετε από εδώ για να μετακινήσετε το παράθυρο των Layers"
      >
        <div className="flex flex-col">
          <span className="text-xs font-bold text-[#234978] flex items-center gap-1">
            <GripVertical className="w-3.5 h-3.5 text-[#a8a29e] -ml-1 shrink-0" />
            Layers (Επίπεδα Σελίδας)
          </span>
          <span className="text-[10px] text-[#64748b]">Σύρε πάνω/κάτω (Πάνω = Μπροστά)</span>
        </div>
        <div className="flex items-center gap-1.5">
          {copiedLayerClip && (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => {
                const newLayerId = `layer-${Date.now()}`;
                const grpMap = new Map<string, string>();
                const remapGrp = (gid?: string) => {
                  if (!gid) return undefined;
                  let mapped = grpMap.get(gid);
                  if (!mapped) {
                    mapped = `grp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
                    grpMap.set(gid, mapped);
                  }
                  return mapped;
                };
                updateActivePage((page) => {
                  let nextZ = getNextPageZOrder(page);
                  const newStrokes = copiedLayerClip.strokes.map((s) => ({
                    ...structuredClone(s),
                    id: `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                    layerId: newLayerId,
                    groupId: remapGrp(s.groupId),
                    zOrder: nextZ++,
                  }));
                  const newImages = copiedLayerClip.images.map((im) => ({
                    ...structuredClone(im),
                    id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                    layerId: newLayerId,
                    groupId: remapGrp(im.groupId),
                    zOrder: nextZ++,
                  }));
                  const newTexts = copiedLayerClip.texts.map((t) => ({
                    ...structuredClone(t),
                    id: `txt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                    layerId: newLayerId,
                    groupId: remapGrp(t.groupId),
                  }));
                  return {
                    ...page,
                    layers: [
                      {
                        id: newLayerId,
                        name: copiedLayerClip.name,
                        visible: true,
                        locked: false,
                        opacity: copiedLayerClip.opacity ?? 1,
                      },
                      ...page.layers,
                    ],
                    strokes: [...page.strokes, ...newStrokes],
                    images: [...(page.images || []), ...newImages],
                    texts: [...(page.texts || []), ...newTexts],
                  };
                });
                setActiveLayerId(newLayerId);
                showToast(`📥 Επικολλήθηκε ως νέο Layer «${copiedLayerClip.name}» στη σελίδα!`);
              }}
              className="px-2 py-1 rounded-lg bg-[#efebe3] hover:bg-[#e4ded2] text-[#234978] border border-[#dfd8cb] text-[11px] font-semibold cursor-pointer flex items-center gap-1 shadow-2xs transition"
              title={`Επικόλληση του αντιγραμμένου Layer «${copiedLayerClip.name}» ως νέο Layer σε αυτή τη σελίδα`}
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              <span>+Layer</span>
            </button>
          )}
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => {
              const newId = `layer-${Date.now()}`;
              updateActivePage((page) => ({
                ...page,
                layers: [
                  {
                    id: newId,
                    name: `Layer ${page.layers.length + 1}`,
                    visible: true,
                    locked: false,
                    opacity: 1,
                  },
                  ...page.layers,
                ],
              }));
              setActiveLayerId(newId);
            }}
            className="px-2.5 py-1 rounded-lg bg-[#234978] hover:bg-[#1c3c63] text-white text-[11px] font-semibold cursor-pointer shadow-2xs transition"
          >
            + Layer
          </button>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onClose}
            className="p-1 rounded-lg text-[#64748b] hover:text-[#234978] hover:bg-[#efebe3] transition cursor-pointer"
            title="Κλείσιμο παραθύρου Layers"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="space-y-1.5 max-h-80 overflow-y-auto pr-0.5">
        {activePage.layers.map((layer, layerIdx) => {
          const isCurrent = layer.id === activeLayerId;
          const isBeingDragged = draggingLayerId === layer.id;
          const matchesLayer = (lid?: string) =>
            lid === layer.id || (layerIdx === 0 && !activePage.layers.some((l) => l.id === lid));
          const strokeCount = activePage.strokes.filter((s) => matchesLayer(s.layerId)).length;
          const imgCount = (activePage.images || []).filter((im) => matchesLayer(im.layerId)).length;
          const txtCount = (activePage.texts || []).filter((t) => matchesLayer(t.layerId)).length;
          const count = strokeCount + imgCount + txtCount;

          const moveLayerToIndex = (fromIdx: number, toIdx: number) => {
            if (fromIdx === toIdx || toIdx < 0 || toIdx >= activePage.layers.length) return;
            updateActivePage((page) => {
              const nextLayers = [...page.layers];
              const [moved] = nextLayers.splice(fromIdx, 1);
              nextLayers.splice(toIdx, 0, moved);
              return { ...page, layers: nextLayers };
            });
          };

          const handleDeleteLayer = () => {
            if (activePage.layers.length <= 1) {
              updateActivePage((page) => ({
                ...page,
                strokes: page.strokes.filter((s) => s.layerId !== layer.id),
                images: (page.images || []).filter((im) => im.layerId !== layer.id),
                texts: (page.texts || []).filter((t) => t.layerId !== layer.id),
              }));
              setSelectedStrokeIds([]);
              setSelectedImageId(null);
              setActiveNodeStrokeId(null);
              showToast(`🗑️ Διαγράφηκαν όλα τα αντικείμενα του "${layer.name}"!`);
              return;
            }

            const remaining = activePage.layers.filter((l) => l.id !== layer.id);
            updateActivePage((page) => ({
              ...page,
              layers: page.layers.filter((l) => l.id !== layer.id),
              strokes: page.strokes.filter((s) => s.layerId !== layer.id),
              images: (page.images || []).filter((im) => im.layerId !== layer.id),
              texts: (page.texts || []).filter((t) => t.layerId !== layer.id),
            }));
            if (activeLayerId === layer.id && remaining.length > 0) {
              setActiveLayerId(remaining[0].id);
            }
            setSelectedStrokeIds([]);
            setSelectedImageId(null);
            setActiveNodeStrokeId(null);
            showToast(`🗑️ Διαγράφηκε το "${layer.name}" και όλα όσα περιείχε!`);
          };

          return (
            <div
              key={layer.id}
              data-layer-row-id={layer.id}
              onClick={() => setActiveLayerId(layer.id)}
              className={`flex items-center justify-between p-2.5 rounded-2xl border text-xs cursor-pointer select-none transition ${
                isBeingDragged
                  ? 'bg-white/95 border-[#234978] ring-2 ring-[#234978] shadow-md scale-[1.01]'
                  : isCurrent
                    ? 'bg-white/85 backdrop-blur-md border-[#234978] text-[#234978] ring-2 ring-[#234978]/25 shadow-xs'
                    : 'bg-white/55 backdrop-blur-md border-white/80 text-[#2c3e50] hover:bg-white/75 shadow-2xs'
              }`}
            >
              {/* Left: Drag Handle + Click-to-Edit Layer Name & Item Count */}
              <div
                style={{ touchAction: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
                onDragStart={(e) => e.preventDefault()}
                onPointerDown={(e) => {
                  if (editingLayerId === layer.id) return;
                  e.stopPropagation();
                  setActiveLayerId(layer.id);
                  const targetEl = e.target as HTMLElement | null;
                  layerDragClickedNameRef.current = Boolean(
                    targetEl?.closest('[data-layer-name="true"]')
                  );
                  layerDragMovedRef.current = false;
                  setDraggingLayerId(layer.id);
                  layerDragStartYRef.current = e.clientY;
                }}
                onPointerMove={(e) => {
                  if (draggingLayerId !== layer.id) return;
                  e.stopPropagation();
                  const dy = e.clientY - layerDragStartYRef.current;
                  if (Math.abs(dy) > 4 && !layerDragMovedRef.current) {
                    layerDragMovedRef.current = true;
                    try {
                      e.currentTarget.setPointerCapture(e.pointerId);
                    } catch {
                      // ignore
                    }
                  }
                  const currIdx = activePage.layers.findIndex((l) => l.id === layer.id);
                  if (currIdx === -1) return;
                  if (dy <= -26 && currIdx > 0) {
                    moveLayerToIndex(currIdx, currIdx - 1);
                    layerDragStartYRef.current = e.clientY;
                  } else if (dy >= 26 && currIdx < activePage.layers.length - 1) {
                    moveLayerToIndex(currIdx, currIdx + 1);
                    layerDragStartYRef.current = e.clientY;
                  }
                }}
                onPointerUp={(e) => {
                  if (editingLayerId === layer.id) return;
                  e.stopPropagation();
                  try {
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    }
                  } catch {
                    // ignore
                  }
                  const shouldEditName =
                    !layerDragMovedRef.current && layerDragClickedNameRef.current;
                  setDraggingLayerId(null);
                  layerDragClickedNameRef.current = false;
                  layerDragMovedRef.current = false;
                  if (shouldEditName) {
                    setEditingLayerId(layer.id);
                  }
                }}
                onPointerCancel={() => {
                  setDraggingLayerId(null);
                  layerDragClickedNameRef.current = false;
                  layerDragMovedRef.current = false;
                }}
                className="flex items-center gap-1.5 min-w-0 flex-1 pr-2 cursor-grab active:cursor-grabbing"
                title="Σύρε πάνω/κάτω για αλλαγή σειράς του Layer (ή κάνε κλικ στο όνομα για μετονομασία)"
              >
                <div className="p-1 -ml-0.5 rounded-lg text-[#a8a29e] hover:text-[#234978] hover:bg-[#efebe3] shrink-0">
                  <GripVertical className="w-4 h-4" />
                </div>

                <div className="flex flex-col min-w-0 flex-1">
                  {editingLayerId === layer.id ? (
                    <input
                      type="text"
                      autoFocus
                      value={layer.name}
                      onFocus={(e) => e.currentTarget.select()}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => {
                        const nextName = e.target.value;
                        updateActivePage(
                          (page) => ({
                            ...page,
                            layers: page.layers.map((l) =>
                              l.id === layer.id ? { ...l, name: nextName } : l
                            ),
                          }),
                          false
                        );
                      }}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.key === 'Enter' || e.key === 'Escape') {
                          if (!layer.name.trim()) {
                            updateActivePage(
                              (page) => ({
                                ...page,
                                layers: page.layers.map((l, idx) =>
                                  l.id === layer.id ? { ...l, name: `Layer ${idx + 1}` } : l
                                ),
                              }),
                              false
                            );
                          }
                          setEditingLayerId(null);
                        }
                      }}
                      onBlur={() => {
                        if (!layer.name.trim()) {
                          updateActivePage(
                            (page) => ({
                              ...page,
                              layers: page.layers.map((l, idx) =>
                                l.id === layer.id ? { ...l, name: `Layer ${idx + 1}` } : l
                              ),
                            }),
                            false
                          );
                        }
                        setEditingLayerId(null);
                      }}
                      className="w-full px-1.5 py-0.5 rounded bg-[#fdfbf7] border border-[#234978] text-xs font-semibold text-[#234978] outline-none shadow-2xs"
                    />
                  ) : (
                    <span
                      data-layer-name="true"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveLayerId(layer.id);
                        setEditingLayerId(layer.id);
                      }}
                      className="font-semibold truncate hover:text-[#234978] hover:underline decoration-dotted cursor-text"
                      title="Κλικ για μετονομασία του Layer"
                    >
                      {layer.name}
                    </span>
                  )}
                  <span className="text-[10px] text-[#64748b]">{count} αντικείμενα</span>
                </div>
              </div>

              {/* Right: Move Selection / Paste + Live + Copy + Lock + Eye + Delete */}
              <div
                onPointerDown={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                className="flex items-center gap-0.5 shrink-0"
              >
                <div className="flex flex-col items-stretch gap-0.5 mr-0.5">
                  {(selectedStrokeIds.length > 0 ||
                    selectedImageId !== null ||
                    selectedImageIds.length > 0 ||
                    selectedLassoTextIds.length > 0 ||
                    selectedTextId !== null) && (
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        const effImgIds =
                          selectedImageIds.length > 0
                            ? selectedImageIds
                            : selectedImageId
                              ? [selectedImageId]
                              : [];
                        const effTxtIds =
                          selectedLassoTextIds.length > 0
                            ? selectedLassoTextIds
                            : selectedTextId
                              ? [selectedTextId]
                              : [];
                        const stSet = new Set(selectedStrokeIds);
                        const imSet = new Set(effImgIds);
                        const txSet = new Set(effTxtIds);
                        const grpSet = new Set<string>();
                        for (const s of activePage.strokes) {
                          if (stSet.has(s.id) && s.groupId) grpSet.add(s.groupId);
                        }
                        for (const im of activePage.images || []) {
                          if (imSet.has(im.id) && im.groupId) grpSet.add(im.groupId);
                        }
                        for (const t of activePage.texts || []) {
                          if (txSet.has(t.id) && t.groupId) grpSet.add(t.groupId);
                        }
                        updateActivePage((page) => ({
                          ...page,
                          strokes: page.strokes.map((s) =>
                            stSet.has(s.id) || (s.groupId && grpSet.has(s.groupId))
                              ? { ...s, layerId: layer.id }
                              : s
                          ),
                          images: (page.images || []).map((im) =>
                            imSet.has(im.id) || (im.groupId && grpSet.has(im.groupId))
                              ? { ...im, layerId: layer.id }
                              : im
                          ),
                          texts: (page.texts || []).map((t) =>
                            txSet.has(t.id) || (t.groupId && grpSet.has(t.groupId))
                              ? { ...t, layerId: layer.id }
                              : t
                          ),
                        }));
                        setActiveLayerId(layer.id);
                        showToast(`📥 Το επιλεγμένο αντικείμενο μεταφέρθηκε στο "${layer.name}"!`);
                      }}
                      className="px-1.5 py-0.5 rounded-md bg-[#efebe3] hover:bg-[#e4ded2] text-[#234978] border border-[#dfd8cb] text-[10px] font-semibold text-center whitespace-nowrap transition cursor-pointer"
                      title={`Άμεση μεταφορά του επιλεγμένου αντικειμένου στο "${layer.name}"`}
                    >
                      📥 Εδώ
                    </button>
                  )}
                  {internalClipboardRef.current &&
                    selectedStrokeIds.length === 0 &&
                    selectedImageId === null &&
                    selectedImageIds.length === 0 &&
                    selectedLassoTextIds.length === 0 &&
                    selectedTextId === null && (
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveLayerId(layer.id);
                          pasteFromInternalClipboard(layer.id);
                        }}
                        className="px-1.5 py-0.5 rounded-md bg-[#efebe3] hover:bg-[#e4ded2] text-[#234978] border border-[#dfd8cb] text-[10px] font-semibold text-center whitespace-nowrap transition cursor-pointer"
                        title={`Επικόλληση (Paste) στο "${layer.name}"`}
                      >
                        📋 Paste
                      </button>
                    )}

                  {(() => {
                    const animImgOnLayer = (activePage.images || []).find(
                      (im) => matchesLayer(im.layerId) && Boolean(im.aiAnimation || im.aiVideoUrl)
                    );
                    if (!animImgOnLayer) return null;
                    const isAnimActive =
                      animImgOnLayer.aiAnimMode === 'sketch' ||
                      animImgOnLayer.aiAnimMode === 'video';
                    const nextMode: 'sketch' | 'video' | 'off' = isAnimActive
                      ? 'off'
                      : animImgOnLayer.aiVideoUrl && !animImgOnLayer.aiAnimation
                        ? 'video'
                        : 'sketch';
                    return (
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          updateActivePage((page) => ({
                            ...page,
                            images: (page.images || []).map((im) =>
                              im.id === animImgOnLayer.id ? { ...im, aiAnimMode: nextMode } : im
                            ),
                          }));
                        }}
                        className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold border text-center whitespace-nowrap transition cursor-pointer ${
                          isAnimActive
                            ? 'bg-amber-100 text-amber-800 border-amber-300'
                            : 'bg-[#efebe3] text-[#234978] border-[#dfd8cb] hover:bg-[#e4ded2]'
                        }`}
                        title={
                          isAnimActive
                            ? 'Παύση Live αυτού του Layer'
                            : 'Εκκίνηση αποθηκευμένου Live αυτού του Layer'
                        }
                      >
                        {isAnimActive ? '⏸ Live' : '▶️ Live'}
                      </button>
                    );
                  })()}
                </div>

                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    const layerStrokes = activePage.strokes.filter((s) => matchesLayer(s.layerId));
                    const layerImages = (activePage.images || []).filter((im) =>
                      matchesLayer(im.layerId)
                    );
                    const layerTexts = (activePage.texts || []).filter((t) =>
                      matchesLayer(t.layerId)
                    );
                    const totalItems = layerStrokes.length + layerImages.length + layerTexts.length;
                    if (totalItems === 0) {
                      showToast(`⚠️ Το Layer «${layer.name}» είναι άδειο!`);
                      return;
                    }
                    setCopiedLayerClip({
                      name: layer.name,
                      opacity: layer.opacity ?? 1,
                      strokes: structuredClone(layerStrokes),
                      images: structuredClone(layerImages),
                      texts: structuredClone(layerTexts),
                    });
                    lastLassoEmptyTapPtRef.current = null;
                    internalClipboardRef.current = {
                      strokes: structuredClone(layerStrokes),
                      images: structuredClone(layerImages),
                      image:
                        layerImages.length === 1 ? structuredClone(layerImages[0]) : undefined,
                      texts: structuredClone(layerTexts),
                      text: layerTexts.length === 1 ? structuredClone(layerTexts[0]) : undefined,
                      wasCut: true,
                    };
                    showToast(
                      `📋 Αντιγράφηκε το Layer «${layer.name}» (${totalItems} αντικείμενα) — πηγαίνετε σε άλλη σελίδα και πατήστε «+Layer» ή «📋 Paste»!`
                    );
                  }}
                  className="p-1.5 rounded-lg text-[#64748b] hover:text-[#234978] hover:bg-[#efebe3] transition cursor-pointer"
                  title={`Αντιγραφή ολόκληρου του Layer «${layer.name}» (${count} αντικείμενα)`}
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    updateActivePage((page) => ({
                      ...page,
                      layers: page.layers.map((l) =>
                        l.id === layer.id ? { ...l, locked: !l.locked } : l
                      ),
                    }));
                  }}
                  className={`p-1.5 rounded-lg cursor-pointer ${
                    layer.locked
                      ? 'bg-amber-100 text-amber-700 border border-amber-300'
                      : 'text-[#a8a29e] hover:text-[#234978] hover:bg-[#efebe3]'
                  }`}
                  title={layer.locked ? 'Ξεκλείδωμα Layer' : 'Κλείδωμα Layer'}
                >
                  {layer.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                </button>

                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    updateActivePage((page) => ({
                      ...page,
                      layers: page.layers.map((l) =>
                        l.id === layer.id ? { ...l, visible: !l.visible } : l
                      ),
                    }));
                  }}
                  className={`p-1.5 rounded-lg cursor-pointer ${
                    !layer.visible ? 'text-[#cbd5e1]' : 'text-[#234978] hover:bg-[#efebe3]'
                  }`}
                  title={layer.visible ? 'Απόκρυψη Layer' : 'Εμφάνιση Layer'}
                >
                  {layer.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                </button>

                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteLayer();
                  }}
                  className="p-1.5 rounded-lg bg-[#fdf6f6] hover:bg-[#fae8e8] text-[#b91c1c] border border-[#f3d4d4] transition cursor-pointer ml-0.5"
                  title="Διαγραφή Layer (σβήνει το Layer και ό,τι περιέχει!)"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const LayersFloatingPanel = React.memo(LayersFloatingPanelInner);
