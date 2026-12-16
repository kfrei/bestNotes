import React, { useEffect, useRef, useState } from "react";
import { Image as ImageIcon, Lasso, Search, Shapes, Star, Tag, Trash2, X } from "lucide-react";
import type {
  FillStyleType,
  ImageObject,
  NotePage,
  StrokeObject,
  TextObject,
  ToolType,
} from "../../types/note";

export interface SavedLibraryItem {
  id: string;
  title: string;
  createdAt: string;
  thumbnailDataUrl: string;
  sourceCatalogKey?: string;
  tags?: string[];
  strokes?: StrokeObject[];
  image?: ImageObject;
  images?: ImageObject[];
  texts?: TextObject[];
}
import type { MindMapGrade, MindMapSubject } from "../../data/mindMapsCatalog";
import type {
  StickerCatalogItem,
  StickerCategory,
  StickerColorStyle,
} from "../../data/stickersCatalog";
import { createStickmanStrokePoints } from "../../data/stickFiguresSvg";
import {
  getCachedLibraryCatalogs,
  loadLibraryCatalogs,
  type LoadedLibraryCatalogs,
} from "../../data/lazyLibraryCatalogs";
import {
  getStickerNormalizedHaystack,
  matchesGreekSearchTokens,
  normalizeGreekText,
} from "../../utils/greekSearchHelpers";
import { useI18n } from "../../i18n/I18nContext";
import { AiSketchSuggestionStrip } from "./AiSketchSuggestionStrip";
import {
  getLocalizedStemVectorUrl,
  hasBakedGreekRasterText,
  localizeCatalogChapter,
  localizeCatalogTag,
  localizeCatalogTitle,
  localizeGradeAndChapterBadge,
  matchesLocalizedFavoriteSearch,
  matchesLocalizedStickerSearch,
  scoreLocalizedScienceSearch,
  useShapeLibraryLocaleCatalog,
} from "../../i18n/shapeLibraryI18n";

export interface ShapeLibraryPanelProps {
  onClose: () => void;
  libraryTab: "all" | "educational" | "sketches" | "stickers" | "custom";
  setLibraryTab: React.Dispatch<
    React.SetStateAction<"all" | "educational" | "sketches" | "stickers" | "custom">
  >;
  librarySubjectFilter: "Όλα" | MindMapSubject;
  setLibrarySubjectFilter: React.Dispatch<React.SetStateAction<"Όλα" | MindMapSubject>>;
  setLibraryGradeFilter: React.Dispatch<React.SetStateAction<"Όλες" | MindMapGrade>>;
  stickerCategoryFilter: StickerCategory;
  setStickerCategoryFilter: React.Dispatch<React.SetStateAction<StickerCategory>>;
  stickerColorStyleFilter: StickerColorStyle;
  setStickerColorStyleFilter: React.Dispatch<React.SetStateAction<StickerColorStyle>>;
  shapeLibrary: SavedLibraryItem[];
  setShapeLibrary: React.Dispatch<React.SetStateAction<SavedLibraryItem[]>>;
  editingLibItemId: string | null;
  setEditingLibItemId: React.Dispatch<React.SetStateAction<string | null>>;
  editingLibTitle: string;
  setEditingLibTitle: React.Dispatch<React.SetStateAction<string>>;
  editingLibTagsInput: string;
  setEditingLibTagsInput: React.Dispatch<React.SetStateAction<string>>;
  activePage: NotePage;
  activeLayerId: string;
  pan: { x: number; y: number };
  strokeColor: string;
  setStrokeColor: React.Dispatch<React.SetStateAction<string>>;
  strokeWidth: number;
  fillStyle: FillStyleType;
  fillTransparency: number;
  fillGradient: number;
  setActiveTool: React.Dispatch<React.SetStateAction<ToolType>>;
  setSelectedStrokeIds: React.Dispatch<React.SetStateAction<string[]>>;
  setSelectedImageId: React.Dispatch<React.SetStateAction<string | null>>;
  setSelectedTextId: React.Dispatch<React.SetStateAction<string | null>>;
  lastLassoEmptyTapPtRef: React.MutableRefObject<any>;
  suppressNextUndoRecordRef: React.MutableRefObject<boolean>;
  getNextPageZOrder: (page: NotePage) => number;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  insertImageDataUrlOnPage: (dataUrl: string, customToast?: string) => void;
  handleInsertFromShapeLibrary: (
    item: SavedLibraryItem,
    opts?: { dropPoint?: { x: number; y: number }; keepPanelOpen?: boolean }
  ) => void;
  showToast: (msg: string) => void;
}

const ShapeLibraryPanelInner: React.FC<ShapeLibraryPanelProps> = ({
  onClose,
  libraryTab,
  setLibraryTab,
  librarySubjectFilter,
  setLibrarySubjectFilter,
  setLibraryGradeFilter,
  stickerCategoryFilter,
  setStickerCategoryFilter,
  stickerColorStyleFilter,
  setStickerColorStyleFilter,
  shapeLibrary,
  setShapeLibrary,
  editingLibItemId,
  setEditingLibItemId,
  editingLibTitle,
  setEditingLibTitle,
  editingLibTagsInput,
  setEditingLibTagsInput,
  activePage,
  activeLayerId,
  pan,
  strokeColor,
  setStrokeColor,
  strokeWidth,
  fillStyle,
  fillTransparency,
  fillGradient,
  setActiveTool,
  setSelectedStrokeIds,
  setSelectedImageId,
  setSelectedTextId,
  lastLassoEmptyTapPtRef,
  suppressNextUndoRecordRef,
  getNextPageZOrder,
  updateActivePage,
  insertImageDataUrlOnPage,
  handleInsertFromShapeLibrary,
  showToast,
}) => {
  const { locale, isGreek } = useI18n();
  const shapeLibLocaleDict = useShapeLibraryLocaleCatalog(locale);
  const setShowShapeLibraryPanel = (v: boolean) => {
    if (!v) onClose();
  };

  const getShapeLibHeightStorageKey = (): string => {
    if (typeof window === 'undefined') {
      return 'bestnotes_shape_lib_height_v1:desktop_landscape';
    }
    const isTouch =
      navigator.maxTouchPoints > 0 ||
      /iPad|iPhone|iPod|Android/i.test(navigator.userAgent || '');
    const orientation =
      window.innerHeight >= window.innerWidth ? 'portrait' : 'landscape';
    return `bestnotes_shape_lib_height_v1:${isTouch ? 'touch' : 'desktop'}_${orientation}`;
  };

  const readSavedShapeLibHeight = (): number | null => {
    try {
      const raw = localStorage.getItem(getShapeLibHeightStorageKey());
      if (!raw) return null;
      const parsed = Number(raw);
      return Number.isFinite(parsed) && parsed >= 320 ? Math.round(parsed) : null;
    } catch {
      return null;
    }
  };

  const [shapeLibPos, setShapeLibPos] = useState<{ x: number; y: number } | null>(() => {
    try {
      const raw = localStorage.getItem('bestnotes_shape_lib_pos_v1');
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
  useEffect(() => {
    if (!shapeLibPos) return;
    try {
      localStorage.setItem('bestnotes_shape_lib_pos_v1', JSON.stringify(shapeLibPos));
    } catch {
      // ignore
    }
  }, [shapeLibPos]);
  const [shapeLibHeight, setShapeLibHeight] = useState<number | null>(() =>
    readSavedShapeLibHeight()
  );
  const shapeLibDragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const shapeLibResizeRef = useRef<{
    startY: number;
    startHeight: number;
    panelTop: number;
    lastHeight: number;
  } | null>(null);

  useEffect(() => {
    const syncSavedHeightForViewport = () => {
      setShapeLibHeight(readSavedShapeLibHeight());
    };
    window.addEventListener('orientationchange', syncSavedHeightForViewport);
    window.addEventListener('resize', syncSavedHeightForViewport);
    return () => {
      window.removeEventListener('orientationchange', syncSavedHeightForViewport);
      window.removeEventListener('resize', syncSavedHeightForViewport);
    };
  }, []);
  const [shapeLibSearchQuery, setShapeLibSearchQuery] = useState<string>(() => {
    try {
      return localStorage.getItem('bestnotes_shape_lib_search_v1') || '';
    } catch {
      return '';
    }
  });
  const [sketchSubFilter, setSketchSubFilter] = useState<
    "all" | "scientists" | "physics" | "springs" | "nature"
  >(() => {
    try {
      const saved = localStorage.getItem('bestnotes_shape_lib_sketch_sub_v1');
      if (
        saved === 'all' ||
        saved === 'scientists' ||
        saved === 'physics' ||
        saved === 'springs' ||
        saved === 'nature'
      ) {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'all';
  });
  useEffect(() => {
    try {
      localStorage.setItem('bestnotes_shape_lib_search_v1', shapeLibSearchQuery);
    } catch {
      // ignore
    }
  }, [shapeLibSearchQuery]);
  useEffect(() => {
    try {
      localStorage.setItem('bestnotes_shape_lib_sketch_sub_v1', sketchSubFilter);
    } catch {
      // ignore
    }
  }, [sketchSubFilter]);

  // One-time sync for previously favorited dynamometer titles & updated sketch assets
  useEffect(() => {
    const DYNAMOMETER_MIGRATIONS: Record<
      string,
      { oldTitles: string[]; nextTitle: string; nextThumbUrl?: string }
    > = {
      'sticker:sk-dynamometer-unloaded-0n': {
        oldTitles: ['Δυναμόμετρο Χωρίς Βάρος (0 N)'],
        nextTitle: 'Δυναμόμετρο 5 N — Χωρίς Βάρος (0 N)',
      },
      'sticker:sk-dynamometer-batteries-bag-1n': {
        oldTitles: [
          'Δυναμόμετρο με Σακουλάκι & 4 Μπαταρίες (1 N)',
          'Δυναμόμετρο (μέγ. 1 N) με Σακουλάκι & 4 Μπαταρίες',
          'Δυναμόμετρο 1 N — Σακουλάκι & 4 Μπαταρίες (~0,9 N)',
        ],
        nextTitle: 'Δυναμόμετρο 1 N — Σακουλάκι & 4 Μπαταρίες (0,96 N)',
        nextThumbUrl: '/mind_maps/premium_pdf/sketch_dynamometer_batteries_bag_1n.webp?v=3',
      },
      'sticker:sk-dynamometer-two-weights-1n': {
        oldTitles: ['Δυναμόμετρο με 2 Βάρη σε Σειρά (1 N)'],
        nextTitle: 'Δυναμόμετρο 5 N — 2 Βάρη σε Σειρά (1 N)',
        nextThumbUrl: '/mind_maps/premium_pdf/sketch_dynamometer_two_weights_1n.webp?v=2',
      },
      'sticker:sk-dynamometer-loaded-elongated-3n': {
        oldTitles: ['Δυναμόμετρο με Βάρος & Επιμήκυνση (3 N)'],
        nextTitle: 'Δυναμόμετρο 5 N — Βάρος & Επιμήκυνση (3 N)',
      },
    };
    setShapeLibrary((prev) => {
      let changed = false;
      const next = prev.map((it) => {
        const rule = it.sourceCatalogKey ? DYNAMOMETER_MIGRATIONS[it.sourceCatalogKey] : undefined;
        if (!rule) return it;
        const shouldUpdateTitle = rule.oldTitles.includes(it.title);
        const shouldUpdateThumb = Boolean(
          rule.nextThumbUrl && it.thumbnailDataUrl !== rule.nextThumbUrl
        );
        if (shouldUpdateTitle || shouldUpdateThumb) {
          changed = true;
          return {
            ...it,
            title: shouldUpdateTitle ? rule.nextTitle : it.title,
            thumbnailDataUrl: shouldUpdateThumb ? rule.nextThumbUrl! : it.thumbnailDataUrl,
          };
        }
        return it;
      });
      return changed ? next : prev;
    });
  }, [setShapeLibrary]);
  const [libVisibleCount, setLibVisibleCount] = useState<number>(36);
  const [stickerCustomColor, setStickerCustomColor] = useState<string | null>(null);
  const panelRootRef = useRef<HTMLDivElement | null>(null);
  const pendingFavoriteKeysRef = useRef<Set<string>>(new Set());

  const getStickerFavoriteKey = (stItem: StickerCatalogItem): string =>
    `sticker:${stItem.id || stItem.iconifyId}`;

  const isStickerSavedInFavorites = (
    item: SavedLibraryItem,
    stItem: StickerCatalogItem
  ): boolean => {
    const favKey = getStickerFavoriteKey(stItem);
    if (item.sourceCatalogKey) {
      return item.sourceCatalogKey === favKey;
    }
    const isPureStickerSnapshot =
      (!item.strokes || item.strokes.length === 0) &&
      !item.image &&
      (!item.images || item.images.length === 0) &&
      (!item.texts || item.texts.length === 0);
    if (!isPureStickerSnapshot) return false;
    return normalizeGreekText(item.title) === normalizeGreekText(stItem.title);
  };

  const toggleStickerFavorite = async (
    e: React.MouseEvent,
    stItem: StickerCatalogItem,
    getIconifySvgUrl: LoadedLibraryCatalogs['stickersMod']['getIconifySvgUrl'],
    rasterizeStickerUrlToPngDataUrl: LoadedLibraryCatalogs['stickersMod']['rasterizeStickerUrlToPngDataUrl']
  ) => {
    e.stopPropagation();
    const favKey = getStickerFavoriteKey(stItem);
    const alreadySaved = shapeLibrary.some((it) => isStickerSavedInFavorites(it, stItem));
    if (alreadySaved) {
      setShapeLibrary((prev) => prev.filter((it) => !isStickerSavedInFavorites(it, stItem)));
      showToast(`☆ Αφαιρέθηκε το «${stItem.title}» από τα Αγαπημένα.`);
      return;
    }
    if (pendingFavoriteKeysRef.current.has(favKey)) return;
    pendingFavoriteKeysRef.current.add(favKey);
    const svgUrl = getIconifySvgUrl(
      stItem.iconifyId,
      stItem.colorStyle,
      strokeColor || '#1e293b',
      stickerCustomColor,
      stickerCustomWidth
    );
    try {
      const pngDataUrl = await rasterizeStickerUrlToPngDataUrl(
        svgUrl,
        stItem.iconifyId,
        stItem.colorStyle,
        strokeColor || '#1e293b',
        stickerCustomColor,
        stickerCustomWidth
      );
      const newLibItem: SavedLibraryItem = {
        id: `lib-stk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sourceCatalogKey: favKey,
        title: stItem.title,
        createdAt: new Date().toLocaleTimeString('el-GR', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        strokes: [],
        thumbnailDataUrl: pngDataUrl,
      };
      setShapeLibrary((prev) =>
        prev.some((it) => isStickerSavedInFavorites(it, stItem)) ? prev : [newLibItem, ...prev]
      );
      showToast(`⭐ Προστέθηκε το «${stItem.title}» στα Αγαπημένα!`);
    } catch {
      showToast('⚠️ Δεν ήταν δυνατή η αποθήκευση του εικονιδίου.');
    } finally {
      pendingFavoriteKeysRef.current.delete(favKey);
    }
  };

  const getLessonFavoriteKey = (lessonItem: { id: string }): string =>
    `lesson:${lessonItem.id}`;

  const isLessonSavedInFavorites = (
    saved: SavedLibraryItem,
    lessonItem: { id: string; title: string; url: string }
  ): boolean => {
    const favKey = getLessonFavoriteKey(lessonItem);
    if (saved.sourceCatalogKey) {
      return saved.sourceCatalogKey === favKey;
    }
    const normSaved = (saved.thumbnailDataUrl || '').replace(/^\/vectors_stem_[a-z]+\//, '/vectors_stem/');
    const normLesson = (lessonItem.url || '').replace(/^\/vectors_stem_[a-z]+\//, '/vectors_stem/');
    return normSaved === normLesson;
  };

  const toggleLessonFavorite = (
    e: React.MouseEvent,
    lessonItem: { id: string; title: string; url: string; tags?: string[]; subject?: string }
  ) => {
    e.stopPropagation();
    const favKey = getLessonFavoriteKey(lessonItem);
    const alreadySaved = shapeLibrary.some((it) => isLessonSavedInFavorites(it, lessonItem));
    if (alreadySaved) {
      setShapeLibrary((prev) => prev.filter((it) => !isLessonSavedInFavorites(it, lessonItem)));
      showToast(`☆ Αφαιρέθηκε το «${lessonItem.title}» από τα Αγαπημένα.`);
      return;
    }
    const newLibItem: SavedLibraryItem = {
      id: `lib-edu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sourceCatalogKey: favKey,
      title: lessonItem.title,
      createdAt: new Date().toLocaleTimeString('el-GR', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      tags: lessonItem.subject
        ? Array.from(new Set([lessonItem.subject, ...(lessonItem.tags || []).slice(0, 3)]))
        : undefined,
      strokes: [],
      thumbnailDataUrl: lessonItem.url,
    };
    setShapeLibrary((prev) =>
      prev.some((it) => isLessonSavedInFavorites(it, lessonItem)) ? prev : [newLibItem, ...prev]
    );
    showToast(`⭐ Προστέθηκε το «${lessonItem.title}» στα Αγαπημένα!`);
  };

  /**
   * Universal 120Hz Pointer Drag-and-Drop (Mouse + Trackpad + iPad Touch + Apple Pencil)
   * Uses a pure-DOM `translate3d` ghost preview (`0` React state re-renders during drag) and drops
   * the saved snippet accurately at the hovered `<canvas data-eb-page-canvas="true">` page coordinates.
   */
  const startSnippetPointerDrag = (
    e: React.PointerEvent<HTMLDivElement>,
    item: SavedLibraryItem
  ) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const targetEl = e.target as HTMLElement | null;
    if (targetEl?.closest('button, input, textarea')) return;

    const startX = e.clientX;
    const startY = e.clientY;
    let dragging = false;
    let ghostEl: HTMLDivElement | null = null;

    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      if (ghostEl) {
        ghostEl.remove();
        ghostEl = null;
      }
    };

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!dragging) {
        if (Math.hypot(dx, dy) < 10) return;
        dragging = true;
        ghostEl = document.createElement('div');
        ghostEl.style.cssText =
          'position:fixed;left:0;top:0;width:116px;padding:6px;border-radius:10px;background:rgba(253,251,247,0.94);border:1.5px solid #234978;box-shadow:0 16px 36px rgba(15,23,42,0.24);pointer-events:none;z-index:100020;display:flex;flex-direction:column;align-items:center;gap:4px;backdrop-filter:blur(10px);will-change:transform;';
        const img = document.createElement('img');
        img.src = item.thumbnailDataUrl;
        img.style.cssText = 'width:96px;height:64px;object-fit:contain;display:block;';
        const lbl = document.createElement('div');
        lbl.textContent = item.title;
        lbl.style.cssText =
          'font-size:10px;font-weight:700;color:#1b2a4a;max-width:100px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
        ghostEl.appendChild(img);
        ghostEl.appendChild(lbl);
        document.body.appendChild(ghostEl);
      }
      if (ghostEl) {
        ghostEl.style.transform = `translate3d(${Math.round(ev.clientX - 58)}px, ${Math.round(
          ev.clientY - 44
        )}px, 0)`;
      }
    };

    const onUp = (ev: PointerEvent) => {
      const wasDragging = dragging;
      cleanup();
      if (!wasDragging) {
        handleInsertFromShapeLibrary(item);
        return;
      }
      // Ignore if released back inside the ShapeLibraryPanel itself
      if (panelRootRef.current) {
        const pRect = panelRootRef.current.getBoundingClientRect();
        if (
          ev.clientX >= pRect.left &&
          ev.clientX <= pRect.right &&
          ev.clientY >= pRect.top &&
          ev.clientY <= pRect.bottom
        ) {
          return;
        }
      }
      const hitEls = document.elementsFromPoint(ev.clientX, ev.clientY);
      const canvasEl = hitEls.find(
        (el) => el instanceof HTMLCanvasElement && el.dataset.ebPageCanvas === 'true'
      ) as HTMLCanvasElement | undefined;
      if (canvasEl) {
        const rect = canvasEl.getBoundingClientRect();
        const pageW = Number(canvasEl.dataset.ebPageW) || 794;
        const pageH = Number(canvasEl.dataset.ebPageH) || 1123;
        if (rect.width > 0 && rect.height > 0) {
          const dropX = Math.max(24, Math.min(pageW - 24, (ev.clientX - rect.left) * (pageW / rect.width)));
          const dropY = Math.max(24, Math.min(pageH - 24, (ev.clientY - rect.top) * (pageH / rect.height)));
          handleInsertFromShapeLibrary(item, {
            dropPoint: { x: Math.round(dropX), y: Math.round(dropY) },
            keepPanelOpen: true,
          });
          return;
        }
      }
      handleInsertFromShapeLibrary(item, { keepPanelOpen: true });
    };

    const onCancel = () => {
      cleanup();
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
  };
  const [stickerCustomWidth, setStickerCustomWidth] = useState<number | null>(null);
  const [stickerSearchQuery, setStickerSearchQuery] = useState<string>("");
  const [onlineStickerResults, setOnlineStickerResults] = useState<StickerCatalogItem[]>([]);
  const [isSearchingOnlineStickers, setIsSearchingOnlineStickers] = useState<boolean>(false);
  const [stickerCacheVersion, setStickerCacheVersion] = useState<number>(0);
  const [failedStickerIds, setFailedStickerIds] = useState<Set<string>>(() => new Set());
  const stickersPreloadedOnceRef = useRef(false);

  const [loadedLibraryCatalogs, setLoadedLibraryCatalogs] = useState<LoadedLibraryCatalogs | null>(
    () => getCachedLibraryCatalogs()
  );

  useEffect(() => {
    setLibVisibleCount(36);
  }, [
    libraryTab,
    librarySubjectFilter,
    stickerCategoryFilter,
    sketchSubFilter,
    shapeLibSearchQuery,
    stickerSearchQuery,
  ]);

  useEffect(() => {
    let active = true;
    void loadLibraryCatalogs().then((mods) => {
      if (!active) return;
      setLoadedLibraryCatalogs(mods);
      if (!stickersPreloadedOnceRef.current) {
        void mods.stickersMod
          .preloadIconifyStickersBatch(
            mods.stickersMod.CURATED_STICKERS_CATALOG.map((s) => s.iconifyId)
          )
          .then(() => {
            stickersPreloadedOnceRef.current = true;
            if (active) setStickerCacheVersion((v) => v + 1);
          });
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const rawQ = libraryTab === "all" ? shapeLibSearchQuery : stickerSearchQuery;
    const q = rawQ.trim();
    if ((libraryTab !== "stickers" && libraryTab !== "all") || q.length < 2) {
      setOnlineStickerResults([]);
      setIsSearchingOnlineStickers(false);
      return;
    }
    let cancelled = false;
    setIsSearchingOnlineStickers(true);
    const timer = window.setTimeout(async () => {
      const mods = await loadLibraryCatalogs();
      const results = await mods.stickersMod.searchOnlineIconifyStickers(
        q,
        libraryTab === "all" ? "all" : stickerColorStyleFilter
      );
      if (!cancelled) {
        setOnlineStickerResults(results);
        setStickerCacheVersion((v) => v + 1);
        setIsSearchingOnlineStickers(false);
      }
    }, 320);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [libraryTab, shapeLibSearchQuery, stickerSearchQuery, stickerColorStyleFilter]);

  const panelTopPx = shapeLibPos ? shapeLibPos.y : 116;
  const maxAvailHeight =
    typeof window !== 'undefined'
      ? Math.max(320, window.innerHeight - panelTopPx - 12)
      : 720;
  const effectiveHeight =
    shapeLibHeight !== null
      ? Math.max(320, Math.min(maxAvailHeight, shapeLibHeight))
      : null;

  return (
  <div
    ref={panelRootRef}
    data-ui-panel="true"
    data-popover-panel="library"
    onPointerDown={(e) => e.stopPropagation()}
    onWheel={(e) => e.stopPropagation()}
    style={{
      ...(shapeLibPos
        ? { left: `${shapeLibPos.x}px`, top: `${shapeLibPos.y}px` }
        : { top: '116px' }),
      maxHeight: `${maxAvailHeight}px`,
      ...(effectiveHeight !== null ? { height: `${effectiveHeight}px` } : {}),
    }}
    className={`fixed ${
      shapeLibPos ? '' : 'right-4 sm:right-12'
    } z-[100012] w-[360px] sm:w-[465px] rounded-2xl ipados-liquid-glass bg-[#fdfbf7]/38 backdrop-blur-2xl backdrop-saturate-200 border border-white/85 shadow-[0_16px_40px_-8px_rgba(0,0,0,0.14),0_4px_16px_-2px_rgba(0,0,0,0.05),inset_0_1px_1px_rgba(255,255,255,0.95)] ring-1 ring-black/5 p-4 text-[#2c3e50] flex flex-col`}
  >
    {(() => {
      const skHex = (stickerCustomColor || '#1d4ed8').replace('#', '');
      const skR = parseInt(skHex.slice(0, 2) || '1d', 16) / 255;
      const skG = parseInt(skHex.slice(2, 4) || '4e', 16) / 255;
      const skB = parseInt(skHex.slice(4, 6) || 'd8', 16) / 255;
      // Source sketch PNGs have darkest ink R_min = 29/255 = 0.1137 => L = 1.1283 * R - 0.1283
      const mR = 1.1283 * (1 - skR);
      const bR = skR - 0.1283 * (1 - skR);
      const mG = 1.1283 * (1 - skG);
      const bG = skG - 0.1283 * (1 - skG);
      const mB = 1.1283 * (1 - skB);
      const bB = skB - 0.1283 * (1 - skB);
      const matrixStr = [
        mR, 0, 0, 0, bR,
        mG, 0, 0, 0, bG,
        mB, 0, 0, 0, bB,
        0, 0, 0, 1, 0,
      ]
        .map((v) => v.toFixed(4))
        .join(' ');
      return (
        <svg width="0" height="0" className="absolute pointer-events-none">
          <defs>
            <filter id="bestnotes-sketch-tint" colorInterpolationFilters="sRGB">
              <feColorMatrix type="matrix" values={matrixStr} />
            </filter>
          </defs>
        </svg>
      );
    })()}
    <div
      onPointerDown={(e) => {
        const targetEl = e.target as HTMLElement;
        if (targetEl.closest('button')) return;
        const panelEl = e.currentTarget.closest('[data-popover-panel="library"]') as HTMLElement | null;
        const rect = panelEl?.getBoundingClientRect();
        const curX = shapeLibPos ? shapeLibPos.x : rect ? rect.left : Math.max(16, window.innerWidth - 480);
        const curY = shapeLibPos ? shapeLibPos.y : rect ? rect.top : 146;
        e.currentTarget.setPointerCapture(e.pointerId);
        shapeLibDragRef.current = {
          startX: e.clientX,
          startY: e.clientY,
          origX: curX,
          origY: curY,
        };
      }}
      onPointerMove={(e) => {
        const drag = shapeLibDragRef.current;
        if (!drag) return;
        const nextX = Math.max(
          8,
          Math.min(window.innerWidth - 280, drag.origX + (e.clientX - drag.startX))
        );
        const nextY = Math.max(
          8,
          Math.min(window.innerHeight - 120, drag.origY + (e.clientY - drag.startY))
        );
        setShapeLibPos({ x: nextX, y: nextY });
      }}
      onPointerUp={() => {
        shapeLibDragRef.current = null;
      }}
      onPointerCancel={() => {
        shapeLibDragRef.current = null;
      }}
      style={{ touchAction: 'none' }}
      title="Σύρε από εδώ για μετακίνηση του παραθύρου"
      className="flex items-center justify-between pb-2.5 mb-2 border-b border-[#dfd8cb] shrink-0 cursor-grab active:cursor-grabbing select-none"
    >
      <div className="flex flex-col">
        <span className="text-xs font-bold text-[#234978]">
          Συλλογή Εικόνων & Σχημάτων
        </span>
        <span className="text-[10px] text-[#64748b]">
          Σύρε τον τίτλο για μετακίνηση • Πάτα σε εικόνα για εισαγωγή
        </span>
      </div>
      <button
        onClick={() => setShowShapeLibraryPanel(false)}
        className="p-1 rounded-lg text-[#64748b] hover:text-[#234978] hover:bg-[#efebe3] cursor-pointer transition"
        title="Κλείσιμο Συλλογής Εικόνων"
      >
        <X className="w-4 h-4" />
      </button>
    </div>

    {/* Mode Tabs: Όλα | Επιστήμες | Σκίτσα | Εικονίδια | Δικά μου (Lazy-loaded chunks) */}
    {!loadedLibraryCatalogs ? (
      <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-[#64748b]">
        <div className="w-5 h-5 rounded-full border-2 border-[#234978]/25 border-t-[#234978] animate-spin" />
        <span>Φόρτωση Βιβλιοθήκης...</span>
      </div>
    ) : (() => {
      const RAW_SCIENCE_CATALOG = loadedLibraryCatalogs.scienceCatalog;
      const {
        CURATED_STICKERS_CATALOG: RAW_CURATED_STICKERS_CATALOG,
        getIconifySvgUrl,
        rasterizeStickerUrlToPngDataUrl,
      } = loadedLibraryCatalogs.stickersMod;
      const { createBannerFrameStrokes } = loadedLibraryCatalogs.bannerFramesMod;

      const ALL_SCIENCE_CATALOG = isGreek
        ? RAW_SCIENCE_CATALOG
        : RAW_SCIENCE_CATALOG.filter((it) => !hasBakedGreekRasterText(it.url)).map((it) => ({
            ...it,
            url: getLocalizedStemVectorUrl(it.url, locale),
            title: localizeCatalogTitle(it.title, locale, shapeLibLocaleDict),
            chapterTitle: localizeCatalogChapter(it.chapterTitle, locale, shapeLibLocaleDict),
            tags: Array.from(
              new Set(it.tags.map((tg) => localizeCatalogTag(tg, locale, shapeLibLocaleDict)))
            ),
          }));

      const CURATED_STICKERS_CATALOG = isGreek
        ? RAW_CURATED_STICKERS_CATALOG
        : RAW_CURATED_STICKERS_CATALOG.filter((st) => !hasBakedGreekRasterText(st.iconifyId)).map(
            (st) => ({
              ...st,
              title: localizeCatalogTitle(st.title, locale, shapeLibLocaleDict),
              tags: Array.from(
                new Set(st.tags.map((tg) => localizeCatalogTag(tg, locale, shapeLibLocaleDict)))
              ),
            })
          );

      const visibleShapeLibrary: SavedLibraryItem[] = isGreek
        ? shapeLibrary
        : shapeLibrary
            .filter((fav) => !hasBakedGreekRasterText(fav.thumbnailDataUrl))
            .map((fav) => ({
              ...fav,
              thumbnailDataUrl: getLocalizedStemVectorUrl(fav.thumbnailDataUrl, locale),
              title: localizeCatalogTitle(fav.title, locale, shapeLibLocaleDict),
              tags: fav.tags
                ? Array.from(
                    new Set(fav.tags.map((tg) => localizeCatalogTag(tg, locale, shapeLibLocaleDict)))
                  )
                : fav.tags,
              image: fav.image
                ? { ...fav.image, dataUrl: getLocalizedStemVectorUrl(fav.image.dataUrl, locale) }
                : fav.image,
              images: fav.images
                ? fav.images.map((im) => ({
                    ...im,
                    dataUrl: getLocalizedStemVectorUrl(im.dataUrl, locale),
                  }))
                : fav.images,
            }));

      return (
        <>
    {(() => {
      const sketchesTotal = CURATED_STICKERS_CATALOG.filter(
        (s) => s.category === 'Μονόχρωμα Σκίτσα'
      ).length;
      const iconsTotal = CURATED_STICKERS_CATALOG.length - sketchesTotal;
      return (
        <div
          style={{ WebkitOverflowScrolling: 'touch' }}
          className="flex items-center gap-1 p-1 bg-[#efebe3] rounded-xl mb-2.5 shrink-0 border border-[#dfd8cb] overflow-x-auto touch-pan-x no-scrollbar"
        >
          <button
            onClick={() => setLibraryTab('all')}
            className={`shrink-0 flex-1 py-1.5 px-2.5 rounded-lg text-[10px] font-bold transition cursor-pointer whitespace-nowrap text-center ${
              libraryTab === 'all'
                ? 'bg-[#234978] text-white shadow-xs'
                : 'text-[#475569] hover:text-[#234978]'
            }`}
          >
            Όλα ({ALL_SCIENCE_CATALOG.length + CURATED_STICKERS_CATALOG.length + visibleShapeLibrary.length})
          </button>
          <button
            onClick={() => setLibraryTab('educational')}
            className={`shrink-0 flex-1 py-1.5 px-2.5 rounded-lg text-[10px] font-bold transition cursor-pointer whitespace-nowrap text-center ${
              libraryTab === 'educational'
                ? 'bg-[#234978] text-white shadow-xs'
                : 'text-[#475569] hover:text-[#234978]'
            }`}
          >
            Επιστήμες ({ALL_SCIENCE_CATALOG.length})
          </button>
          <button
            onClick={() => setLibraryTab('sketches')}
            className={`shrink-0 flex-1 py-1.5 px-2.5 rounded-lg text-[10px] font-bold transition cursor-pointer whitespace-nowrap text-center ${
              libraryTab === 'sketches'
                ? 'bg-[#234978] text-white shadow-xs'
                : 'text-[#475569] hover:text-[#234978]'
            }`}
          >
            Σκίτσα ({sketchesTotal})
          </button>
          <button
            onClick={() => setLibraryTab('stickers')}
            className={`shrink-0 flex-1 py-1.5 px-2.5 rounded-lg text-[10px] font-bold transition cursor-pointer whitespace-nowrap text-center ${
              libraryTab === 'stickers'
                ? 'bg-[#234978] text-white shadow-xs'
                : 'text-[#475569] hover:text-[#234978]'
            }`}
          >
            Εικονίδια ({iconsTotal})
          </button>
          <button
            onClick={() => setLibraryTab('custom')}
            className={`shrink-0 flex-1 py-1.5 px-2.5 rounded-lg text-[10px] font-bold transition cursor-pointer whitespace-nowrap text-center ${
              libraryTab === 'custom'
                ? 'bg-[#234978] text-white shadow-xs'
                : 'text-[#475569] hover:text-[#234978]'
            }`}
          >
            Αγαπημένα ({visibleShapeLibrary.length})
          </button>
        </div>
      );
    })()}

    {libraryTab === 'all' ? (
      (() => {
        const rawAllQ = shapeLibSearchQuery.trim();
        const qNorm = normalizeGreekText(rawAllQ);

        const matchedLessons = rawAllQ
          ? ALL_SCIENCE_CATALOG.map((item) => ({
              item,
              score: scoreLocalizedScienceSearch(item, rawAllQ, qNorm, locale, shapeLibLocaleDict),
            }))
              .filter((x) => x.score > 0)
              .sort((a, b) => b.score - a.score)
              .map((x) => x.item)
          : ALL_SCIENCE_CATALOG;

        const matchedCuratedStickers = CURATED_STICKERS_CATALOG.filter((item) => {
          if (!rawAllQ) return true;
          return matchesLocalizedStickerSearch(item, rawAllQ, qNorm, locale, shapeLibLocaleDict);
        });

        void stickerCacheVersion;
        const seenIconify = new Set(matchedCuratedStickers.map((c) => c.iconifyId));
        const extraOnline = rawAllQ
          ? onlineStickerResults.filter((o) => !seenIconify.has(o.iconifyId))
          : [];
        const matchedStickers = [...matchedCuratedStickers, ...extraOnline].filter(
          (s) => !failedStickerIds.has(s.id)
        );

        const matchedCustom = visibleShapeLibrary.filter((item) => {
          if (!rawAllQ) return true;
          return matchesLocalizedFavoriteSearch(item, rawAllQ, qNorm, locale, shapeLibLocaleDict);
        });

        const subjectColors: Record<MindMapSubject, string> = {
          Φυσική: 'bg-sky-50 text-sky-700 border-sky-200',
          Χημεία: 'bg-amber-50 text-amber-700 border-amber-200',
          Βιολογία: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          Γεωγραφία: 'bg-indigo-50 text-indigo-700 border-indigo-200',
        };

        const styleBadgeMap: Record<Exclude<StickerColorStyle, 'all'>, { label: string; cls: string }> = {
          multicolor: {
            label: 'Πολύχρωμο / 3D',
            cls: 'bg-amber-50 text-amber-700 border-amber-200',
          },
          duotone: {
            label: 'Δίχρωμο',
            cls: 'bg-sky-50 text-[#234978] border-sky-200',
          },
          monochrome: {
            label: 'Μονόχρωμο',
            cls: 'bg-slate-100 text-slate-700 border-slate-300',
          },
        };

        const handleInsertStickerFromAll = async (stItem: StickerCatalogItem) => {
          if (
            stItem.iconifyId.startsWith('custom-svg:stickman-') ||
            stItem.iconifyId.startsWith('custom-svg:stick3d-')
          ) {
            const is3D = stItem.iconifyId.startsWith('custom-svg:stick3d-');
            const parts = stItem.iconifyId.split(':');
            const rawKey = parts[1] || 'stickman-standing';
            const poseKey = is3D ? rawKey.replace('stick3d-', 'stickman-') : rawKey;
            const effectiveColor =
              stickerCustomColor || (is3D ? '#475569' : strokeColor || '#1e293b');
            const effectiveWidth = Math.max(3, Math.round((stickerCustomWidth || 10) * 0.65));
            const tapPt = lastLassoEmptyTapPtRef.current;
            const cx = tapPt ? tapPt.x : 340;
            const cy = tapPt ? tapPt.y : 280;
            if (tapPt) {
              lastLassoEmptyTapPtRef.current = { x: tapPt.x + 28, y: tapPt.y + 28 };
            }
            const newStickStroke: StrokeObject = {
              id: `stk-man-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              tool: 'pen',
              color: effectiveColor,
              width: effectiveWidth,
              opacity: 1,
              layerId: activeLayerId,
              isShape: true,
              shapeType: is3D ? 'stickman-3d' : 'stickman',
              points: createStickmanStrokePoints(poseKey, cx, cy, 165),
            };
            updateActivePage((page) => ({
              ...page,
              strokes: [...page.strokes, { ...newStickStroke, zOrder: getNextPageZOrder(page) }],
            }));
            setSelectedImageId(null);
            setSelectedTextId(null);
            setSelectedStrokeIds([newStickStroke.id]);
            setActiveTool('lasso');
            showToast(`🤸 Προστέθηκε «${stItem.title}» — σύρε τα 11 nodes για να κινήσεις χέρια/πόδια!`);
            return;
          }
          const svgUrl = getIconifySvgUrl(
            stItem.iconifyId,
            stItem.colorStyle,
            strokeColor || '#1e293b',
            stickerCustomColor,
            stickerCustomWidth
          );
          if (stItem.iconifyId.startsWith('custom-svg:callout3d-')) {
            insertImageDataUrlOnPage(
              svgUrl,
              `✨ Προστέθηκε 3D Vector: «${stItem.title}»`
            );
            return;
          }
          if (
            stItem.iconifyId.startsWith('local-png:') ||
            (stItem.iconifyId.startsWith('sketch-png:') && !stickerCustomColor)
          ) {
            insertImageDataUrlOnPage(
              svgUrl,
              `🎨 Προστέθηκε: «${stItem.title}» (${stItem.category})`
            );
            return;
          }
          try {
            showToast(`⏳ Φόρτωση «${stItem.title}»...`);
            const pngDataUrl = await rasterizeStickerUrlToPngDataUrl(
              svgUrl,
              stItem.iconifyId,
              stItem.colorStyle,
              strokeColor || '#1e293b',
              stickerCustomColor,
              stickerCustomWidth
            );
            insertImageDataUrlOnPage(
              pngDataUrl,
              `🎨 Προστέθηκε: «${stItem.title}» (${stItem.category})`
            );
          } catch {
            showToast('⚠️ Δεν ήταν δυνατή η φόρτωση αυτού του εικονιδίου.');
          }
        };

        const handleSaveStickerFromAll = async (
          e: React.MouseEvent,
          stItem: StickerCatalogItem
        ) => {
          await toggleStickerFavorite(
            e,
            stItem,
            getIconifySvgUrl,
            rasterizeStickerUrlToPngDataUrl
          );
        };

        const displayedLessons = qNorm
          ? matchedLessons.slice(0, libVisibleCount)
          : matchedLessons.slice(0, 8);
        const displayedStickers = qNorm
          ? matchedStickers.slice(0, libVisibleCount)
          : matchedStickers.slice(0, 12);
        const totalFound =
          matchedLessons.length +
          matchedStickers.length +
          matchedCustom.length;

        return (
          <div key="tab-all" className="flex flex-col min-h-0 flex-1">
            {/* Unified Search Input across Lessons + Stickers + Online Iconify + Custom */}
            <div className="relative mb-2 shrink-0">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={shapeLibSearchQuery}
                onChange={(e) => {
                  setShapeLibSearchQuery(e.target.value);
                  setStickerSearchQuery(e.target.value);
                }}
                placeholder="Αναζήτηση σε όλα (π.χ. φορτίο, βάρκα, τροφή, κύτταρο, βέλος)..."
                className="w-full pl-8 pr-7 py-1.5 rounded-xl bg-[#fdfbf7] border border-[#dfd8cb] text-xs text-[#2c3e50] placeholder:text-[#a8a29e] focus:outline-none focus:border-[#234978] focus:ring-1 focus:ring-[#234978]/30"
              />
              {shapeLibSearchQuery && (
                <button
                  onClick={() => {
                    setShapeLibSearchQuery('');
                    setStickerSearchQuery('');
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#a8a29e] hover:text-[#234978] cursor-pointer"
                  title="Καθαρισμός αναζήτησης"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Live Category Breakdown Bar */}
            <div className="flex items-center justify-between gap-1 mb-2 pb-1.5 border-b border-[#dfd8cb] shrink-0 flex-wrap text-[10px]">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setLibraryTab('educational')}
                  className="px-2 py-0.5 rounded-full bg-[#efebe3] text-[#234978] border border-[#dfd8cb] font-bold hover:bg-[#e4ded2] cursor-pointer"
                >
                  {matchedLessons.length} επιστήμες
                </button>
                <button
                  type="button"
                  onClick={() => setLibraryTab('stickers')}
                  className="px-2 py-0.5 rounded-full bg-[#efebe3] text-[#234978] border border-[#dfd8cb] font-bold hover:bg-[#e4ded2] cursor-pointer"
                >
                  {matchedStickers.length} εικονίδια
                  {isSearchingOnlineStickers ? ' (...)' : ''}
                </button>
                {matchedCustom.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setLibraryTab('custom')}
                    className="px-2 py-0.5 rounded-full bg-[#efebe3] text-[#234978] border border-[#dfd8cb] font-bold hover:bg-[#e4ded2] cursor-pointer"
                  >
                    {matchedCustom.length} αγαπημένα
                  </button>
                )}
              </div>
              <span className="font-bold text-[#234978] shrink-0">
                {totalFound} σύνολο
              </span>
            </div>

            {/* ✨ AI Sketch Suggestion (Option B): 2 variants in our curated library style */}
            {rawAllQ.length >= 2 && (
              <AiSketchSuggestionStrip
                query={rawAllQ}
                locale={isGreek ? 'el' : 'en'}
                styleReferenceUrls={matchedLessons
                  .slice(0, 6)
                  .map((it) => getLocalizedStemVectorUrl(it.url, locale))
                  .filter((u) => Boolean(u) && !hasBakedGreekRasterText(u))
                  .slice(0, 2)}
                showToast={showToast}
                onInsert={(v) =>
                  insertImageDataUrlOnPage(
                    v.dataUrl,
                    isGreek
                      ? `✨ Προστέθηκε AI σκίτσο «${v.title}»`
                      : `✨ Added AI sketch "${v.title}"`
                  )
                }
                onSaveToFavorites={(v) => {
                  const newLibItem: SavedLibraryItem = {
                    id: `lib-aisk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                    sourceCatalogKey: `ai-sketch:${v.id}`,
                    title: v.title,
                    createdAt: new Date().toLocaleTimeString('el-GR', {
                      hour: '2-digit',
                      minute: '2-digit',
                    }),
                    tags: [isGreek ? 'AI σκίτσο' : 'AI sketch', v.title],
                    strokes: [],
                    thumbnailDataUrl: v.dataUrl,
                  };
                  setShapeLibrary((prev) => [newLibItem, ...prev]);
                  showToast(
                    isGreek
                      ? `⭐ Το AI σκίτσο «${v.title}» αποθηκεύτηκε στα Αγαπημένα!`
                      : `⭐ AI sketch "${v.title}" saved to Favorites!`
                  );
                }}
              />
            )}

            {totalFound === 0 && !isSearchingOnlineStickers ? (
              <div className="py-8 px-3 text-center flex flex-col items-center gap-2 bg-[#efebe3]/30 rounded-xl border border-dashed border-[#dfd8cb]">
                <Search className="w-6 h-6 text-[#a8a29e]" />
                <p className="text-xs font-semibold text-[#2c3e50]">
                  Δεν βρέθηκαν αποτελέσματα για «{shapeLibSearchQuery}»
                </p>
                <button
                  onClick={() => {
                    setShapeLibSearchQuery('');
                    setStickerSearchQuery('');
                  }}
                  className="px-3 py-1 rounded-full bg-[#234978] hover:bg-[#1c3c63] text-white text-[11px] font-semibold cursor-pointer shadow-xs transition"
                >
                  Καθαρισμός Αναζήτησης
                </button>
              </div>
            ) : (
              <div
                style={{ WebkitOverflowScrolling: 'touch' }}
                className="overflow-y-auto pr-1 space-y-3 flex-1 min-h-0"
              >
                {/* 1. Matching Favorites (shown only if > 0; shows up to 3 rows when not searching, with Δες όλα → link) */}
                {matchedCustom.length > 0 && (() => {
                  const displayedCustom = qNorm ? matchedCustom : matchedCustom.slice(0, 6);
                  return (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[10.5px] font-bold text-[#234978]">
                        Αγαπημένα ({matchedCustom.length})
                      </span>
                      {!qNorm && matchedCustom.length > displayedCustom.length && (
                        <button
                          type="button"
                          onClick={() => setLibraryTab('custom')}
                          className="text-[10px] font-bold text-[#234978] hover:underline cursor-pointer"
                        >
                          Δες όλα ({matchedCustom.length}) →
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {displayedCustom.map((item) => (
                        <div
                          key={item.id}
                          onPointerDown={(e) => startSnippetPointerDrag(e, item)}
                          style={{ touchAction: 'none' }}
                          className="group relative flex flex-col items-center justify-between p-2 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-emerald-50/60 hover:border-emerald-400 transition cursor-grab active:cursor-grabbing shadow-2xs select-none"
                          title={`Σύρε στη σελίδα (Drag & Drop) ή πάτα για εισαγωγή: «${item.title}»`}
                        >
                          <div className="absolute top-1.5 right-1.5 flex flex-col items-center gap-1 z-10">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (editingLibItemId === item.id) {
                                  setEditingLibItemId(null);
                                }
                                setShapeLibrary((prev) => prev.filter((x) => x.id !== item.id));
                                showToast(`☆ Αφαιρέθηκε το «${item.title}» από τα Αγαπημένα.`);
                              }}
                              aria-pressed={true}
                              className="w-6 h-6 rounded-md bg-amber-50 hover:bg-amber-100 text-amber-500 border border-amber-300 shadow-2xs transition cursor-pointer flex items-center justify-center"
                              title="Αφαίρεση από τα Αγαπημένα"
                            >
                              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setLibraryTab('custom');
                                setEditingLibItemId(item.id);
                                setEditingLibTitle(item.title);
                                setEditingLibTagsInput((item.tags || []).join(', '));
                              }}
                              className="w-6 h-6 rounded-md bg-white/90 hover:bg-emerald-50 text-emerald-700 border border-slate-200 text-[11px] leading-none shadow-2xs transition cursor-pointer flex items-center justify-center"
                              title="Επεξεργασία ονόματος & tags"
                            >
                              ✏️
                            </button>
                          </div>
                          <div className="w-full h-20 rounded-lg bg-[#fffdf7] border border-slate-200/80 flex items-center justify-center overflow-hidden p-1.5">
                            <img
                              src={item.thumbnailDataUrl}
                              alt={item.title}
                              className="max-w-full max-h-full object-contain pointer-events-none select-none"
                            />
                          </div>
                          <span className="mt-1 text-[10px] font-semibold text-slate-700 truncate w-full text-center">
                            {item.title}
                          </span>
                          {item.tags && item.tags.length > 0 && (
                            <div className="mt-0.5 flex flex-wrap items-center justify-center gap-0.5 w-full">
                              {item.tags.slice(0, 3).map((tg) => (
                                <span
                                  key={tg}
                                  className="px-1.5 py-0.2 rounded-[5px] bg-emerald-50 text-emerald-700 border border-emerald-200 text-[8.5px] font-semibold"
                                >
                                  #{tg}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                  );
                })()}

                {/* 2. Matching Educational Mind Maps */}
                {matchedLessons.length > 0 && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[10.5px] font-bold text-emerald-800">
                        Επιστήμες & Σχεδιαγράμματα ({matchedLessons.length})
                      </span>
                      {!qNorm && matchedLessons.length > displayedLessons.length && (
                        <button
                          type="button"
                          onClick={() => setLibraryTab('educational')}
                          className="text-[10px] font-bold text-emerald-700 hover:underline cursor-pointer"
                        >
                          Δες όλα ({matchedLessons.length}) →
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {displayedLessons.map((item) => {
                        const isLessonFav = shapeLibrary.some((it) =>
                          isLessonSavedInFavorites(it, item)
                        );
                        return (
                        <div
                          key={item.id}
                          onClick={() => {
                            insertImageDataUrlOnPage(
                              item.url,
                              `📚 Προστέθηκε: «${item.title}» (${item.subject} ${item.grade})`
                            );
                          }}
                          className="group relative flex flex-col justify-between p-2 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-emerald-50/60 hover:border-emerald-400 transition cursor-pointer shadow-2xs"
                          title={`${item.title} — ${item.description}\nΚλικ για εισαγωγή στη σελίδα`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-1 mb-1">
                              <span
                                className={`px-1.5 py-0.5 rounded-md text-[9px] font-bold border ${subjectColors[item.subject]}`}
                              >
                                {item.subject}
                              </span>
                              <span className="text-[9px] font-semibold text-slate-400 truncate">
                                {localizeGradeAndChapterBadge(item.grade, item.chapter, locale)}
                              </span>
                            </div>

                            <div
                              className="relative w-full h-24 rounded-lg bg-slate-100/60 border border-slate-200/80 flex items-center justify-center overflow-hidden p-1.5"
                              style={{
                                backgroundImage: 'radial-gradient(#cbd5e1 1px, transparent 1px)',
                                backgroundSize: '10px 10px',
                              }}
                            >
                              <button
                                type="button"
                                onClick={(e) => toggleLessonFavorite(e, item)}
                                aria-pressed={isLessonFav}
                                className={`absolute top-1 right-1 p-1 rounded-md border shadow-2xs transition cursor-pointer z-10 flex items-center justify-center ${
                                  isLessonFav
                                    ? 'bg-amber-50 hover:bg-amber-100 text-amber-500 border-amber-300'
                                    : 'bg-white/90 hover:bg-amber-50 text-slate-400 hover:text-amber-500 border-slate-200/90 hover:border-amber-300'
                                }`}
                                title={
                                  isLessonFav
                                    ? 'Αφαίρεση από τα Αγαπημένα'
                                    : 'Προσθήκη στα Αγαπημένα'
                                }
                              >
                                <Star
                                  className={`w-3.5 h-3.5 ${
                                    isLessonFav ? 'fill-amber-400 text-amber-500' : ''
                                  }`}
                                />
                              </button>
                              <img
                                src={item.url}
                                alt={item.title}
                                loading="lazy"
                                className="max-w-full max-h-full object-contain pointer-events-none select-none group-hover:scale-105 transition-transform"
                              />
                            </div>

                            <p className="mt-1.5 text-[10.5px] font-bold text-slate-800 line-clamp-2 leading-tight">
                              {item.title}
                            </p>
                            <p className="mt-0.5 text-[9px] text-slate-500 line-clamp-1">
                              {item.chapterTitle}
                            </p>
                          </div>

                          <div className="flex flex-wrap gap-1 mt-1.5 pt-1 border-t border-slate-200/60">
                            {item.tags.slice(0, 10).map((tag) => (
                              <button
                                key={tag}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setShapeLibSearchQuery(tag);
                                  setStickerSearchQuery(tag);
                                }}
                                className={`px-1.5 py-0.5 rounded border text-[9px] transition cursor-pointer ${
                                  tag === 'premium'
                                    ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300 font-bold'
                                    : 'bg-white hover:bg-emerald-100 text-emerald-700 border-slate-200/90 font-medium'
                                }`}
                                title={`Φιλτράρισμα με ${tag}`}
                              >
                                {tag}
                              </button>
                            ))}
                          </div>
                        </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 3. Matching Stickers & 3D Icons */}
                {(matchedStickers.length > 0 || isSearchingOnlineStickers) && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[10.5px] font-bold text-sky-800">
                        Εικονίδια & 3D ({matchedStickers.length})
                        {isSearchingOnlineStickers ? ' • Online αναζήτηση...' : ''}
                      </span>
                      {!qNorm && matchedStickers.length > displayedStickers.length && (
                        <button
                          type="button"
                          onClick={() => setLibraryTab('stickers')}
                          className="text-[10px] font-bold text-sky-700 hover:underline cursor-pointer"
                        >
                          Δες όλα ({matchedStickers.length}) →
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {displayedStickers.map((stItem) => {
                        const svgUrl = getIconifySvgUrl(
                          stItem.iconifyId,
                          stItem.colorStyle,
                          strokeColor || '#1e293b',
                          stickerCustomColor,
                          stickerCustomWidth
                        );
                        const badge = styleBadgeMap[stItem.colorStyle];
                        const isFav = shapeLibrary.some((it) =>
                          isStickerSavedInFavorites(it, stItem)
                        );
                        return (
                          <div
                            key={stItem.id}
                            onClick={() => void handleInsertStickerFromAll(stItem)}
                            className="group relative flex flex-col items-center justify-between p-2 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-emerald-50/60 hover:border-emerald-400 transition cursor-pointer shadow-2xs"
                            title={`${stItem.title} (${badge.label})\nΚλικ για εισαγωγή στη σελίδα`}
                          >
                            <button
                              type="button"
                              onClick={(e) => void handleSaveStickerFromAll(e, stItem)}
                              aria-pressed={isFav}
                              className={`absolute top-1.5 right-1.5 p-1 rounded-md border shadow-2xs transition cursor-pointer z-10 flex items-center justify-center ${
                                isFav
                                  ? 'bg-amber-50 hover:bg-amber-100 text-amber-500 border-amber-300'
                                  : 'bg-white/90 hover:bg-amber-50 text-slate-400 hover:text-amber-500 border-slate-200/90 hover:border-amber-300'
                              }`}
                              title={
                                isFav
                                  ? 'Αφαίρεση από τα Αγαπημένα'
                                  : 'Προσθήκη στα Αγαπημένα'
                              }
                            >
                              <Star
                                className={`w-3.5 h-3.5 ${
                                  isFav ? 'fill-amber-400 text-amber-500' : ''
                                }`}
                              />
                            </button>

                            <div
                              className="w-full h-16 rounded-lg bg-white border border-slate-200/80 flex items-center justify-center overflow-hidden p-1.5"
                              style={{
                                backgroundImage: 'radial-gradient(#cbd5e1 1px, transparent 1px)',
                                backgroundSize: '8px 8px',
                              }}
                            >
                              <img
                                src={svgUrl}
                                alt={stItem.title}
                                loading="lazy"
                                style={
                                  stItem.iconifyId.startsWith('sketch-png:') &&
                                  stickerCustomColor
                                    ? { filter: 'url(#bestnotes-sketch-tint)' }
                                    : undefined
                                }
                                onError={() =>
                                  setFailedStickerIds((prev) => {
                                    const next = new Set(prev);
                                    next.add(stItem.id);
                                    return next;
                                  })
                                }
                                className={`${
                                  stItem.iconifyId.startsWith('sketch-png:')
                                    ? 'w-full h-full'
                                    : 'w-12 h-12'
                                } object-contain pointer-events-none select-none group-hover:scale-110 transition-transform`}
                              />
                            </div>

                            <p className="mt-1.5 text-[10px] font-bold text-slate-800 text-center line-clamp-1 w-full">
                              {stItem.title}
                            </p>
                            <span
                              className={`mt-0.5 px-1.5 py-0.2 rounded text-[8.5px] font-bold border ${badge.cls}`}
                            >
                              {badge.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })()
    ) : libraryTab === 'educational' ? (
      (() => {
        const rawEduQ = shapeLibSearchQuery.trim();
        const qNorm = normalizeGreekText(rawEduQ);
        const baseFilteredCatalog = ALL_SCIENCE_CATALOG.filter((item) => {
          if (librarySubjectFilter !== 'Όλα' && item.subject !== librarySubjectFilter) {
            return false;
          }
          return true;
        });
        const filteredCatalog = rawEduQ
          ? baseFilteredCatalog
              .map((item) => ({
                item,
                score: scoreLocalizedScienceSearch(item, rawEduQ, qNorm, locale, shapeLibLocaleDict),
              }))
              .filter((x) => x.score > 0)
              .sort((a, b) => b.score - a.score)
              .map((x) => x.item)
          : baseFilteredCatalog;

        const subjectColors: Record<MindMapSubject, string> = {
          Φυσική: 'bg-sky-50 text-sky-700 border-sky-200',
          Χημεία: 'bg-amber-50 text-amber-700 border-amber-200',
          Βιολογία: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          Γεωγραφία: 'bg-indigo-50 text-indigo-700 border-indigo-200',
        };

        const visibleEduCatalog = filteredCatalog.slice(0, libVisibleCount);

        return (
          <div key="tab-educational" className="flex flex-col min-h-0 flex-1">
            {/* Search Input */}
            <div className="relative mb-2 shrink-0">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={shapeLibSearchQuery}
                onChange={(e) => {
                  setShapeLibSearchQuery(e.target.value);
                  setStickerSearchQuery(e.target.value);
                }}
                placeholder="Αναζήτηση (π.χ. κύτταρο, δύναμη, φορτίο, τροφή, χάρτης)..."
                className="w-full pl-8 pr-7 py-1.5 rounded-xl bg-[#fdfbf7] border border-[#dfd8cb] text-xs text-[#2c3e50] placeholder:text-[#a8a29e] focus:outline-none focus:border-[#234978] focus:ring-1 focus:ring-[#234978]/30"
              />
              {shapeLibSearchQuery && (
                <button
                  onClick={() => {
                    setShapeLibSearchQuery('');
                    setStickerSearchQuery('');
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#a8a29e] hover:text-[#234978] cursor-pointer"
                  title="Καθαρισμός αναζήτησης"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Subject Filter Pills */}
            <div className="flex items-center justify-between gap-1 mb-2 pb-2 border-b border-[#dfd8cb] shrink-0">
              <div className="flex items-center gap-1 flex-wrap">
                {(
                  [
                    { id: 'Όλα', label: 'Όλα' },
                    { id: 'Φυσική', label: 'Φυσική' },
                    { id: 'Χημεία', label: 'Χημεία' },
                    { id: 'Βιολογία', label: 'Βιολογία' },
                    { id: 'Γεωγραφία', label: 'Γεωγραφία' },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setLibrarySubjectFilter(s.id)}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border transition cursor-pointer ${
                      librarySubjectFilter === s.id
                        ? 'bg-[#234978] text-white border-[#234978] shadow-2xs'
                        : 'bg-[#efebe3] text-[#2c3e50] border-[#dfd8cb] hover:bg-[#e4ded2]'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    const nextQ = shapeLibSearchQuery.trim().toLowerCase() === 'premium' ? '' : 'premium';
                    setShapeLibSearchQuery(nextQ);
                    setStickerSearchQuery(nextQ);
                  }}
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border transition cursor-pointer ${
                    shapeLibSearchQuery.trim().toLowerCase() === 'premium'
                      ? 'bg-[#234978] text-white border-[#234978] shadow-2xs'
                      : 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                  }`}
                  title="Εμφάνιση όλων των Premium εικονιδίων"
                >
                  Premium
                </button>
              </div>
              <span className="text-[10px] font-bold text-[#234978] shrink-0">
                {`${filteredCatalog.length} εικόνες`}
              </span>
            </div>

            {/* Results Grid */}
            {filteredCatalog.length === 0 ? (
              <div className="py-8 px-3 text-center flex flex-col items-center gap-2 bg-[#efebe3]/30 rounded-xl border border-dashed border-[#dfd8cb]">
                <Search className="w-6 h-6 text-[#a8a29e]" />
                <p className="text-xs font-semibold text-[#2c3e50]">
                  Δεν βρέθηκαν εικόνες με αυτά τα φίλτρα
                </p>
                <button
                  onClick={() => {
                    setLibrarySubjectFilter('Όλα');
                    setLibraryGradeFilter('Όλες');
                    setShapeLibSearchQuery('');
                    setStickerSearchQuery('');
                  }}
                  className="px-3 py-1 rounded-full bg-[#234978] hover:bg-[#1c3c63] text-white text-[11px] font-semibold cursor-pointer shadow-xs transition"
                >
                  Επαναφορά Φίλτρων
                </button>
              </div>
            ) : (
              <div
                key={`edu-grid-${librarySubjectFilter}-${qNorm}`}
                style={{ WebkitOverflowScrolling: 'touch' }}
                onScroll={(e) => {
                  const el = e.currentTarget;
                  if (
                    el.scrollTop + el.clientHeight >= el.scrollHeight - 240 &&
                    libVisibleCount < filteredCatalog.length
                  ) {
                    setLibVisibleCount((prev) =>
                      Math.min(filteredCatalog.length, prev + 36)
                    );
                  }
                }}
                className="overflow-y-auto pr-1 grid grid-cols-2 gap-2 content-start auto-rows-max flex-1 min-h-0"
              >
                {visibleEduCatalog.map((item) => {
                  const isLessonFav = shapeLibrary.some((it) =>
                    isLessonSavedInFavorites(it, item)
                  );
                  return (
                  <div
                    key={item.id}
                    onClick={() => {
                      insertImageDataUrlOnPage(
                        item.url,
                        `📚 Προστέθηκε: «${item.title}» (${item.subject} ${item.grade})`
                      );
                    }}
                    className="group relative flex flex-col justify-between p-2 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-emerald-50/60 hover:border-emerald-400 transition cursor-pointer shadow-2xs"
                    title={`${item.title} — ${item.description}\nΚλικ για εισαγωγή στη σελίδα`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span
                          className={`px-1.5 py-0.5 rounded-md text-[9px] font-bold border ${subjectColors[item.subject]}`}
                        >
                          {item.subject}
                        </span>
                        <span className="text-[9px] font-semibold text-slate-400 truncate">
                          {localizeGradeAndChapterBadge(item.grade, item.chapter, locale)}
                        </span>
                      </div>

                      <div
                        className="relative w-full h-24 rounded-lg bg-slate-100/60 border border-slate-200/80 flex items-center justify-center overflow-hidden p-1.5"
                        style={{
                          backgroundImage: 'radial-gradient(#cbd5e1 1px, transparent 1px)',
                          backgroundSize: '10px 10px',
                        }}
                      >
                        <button
                          type="button"
                          onClick={(e) => toggleLessonFavorite(e, item)}
                          aria-pressed={isLessonFav}
                          className={`absolute top-1 right-1 p-1 rounded-md border shadow-2xs transition cursor-pointer z-10 flex items-center justify-center ${
                            isLessonFav
                              ? 'bg-amber-50 hover:bg-amber-100 text-amber-500 border-amber-300'
                              : 'bg-white/90 hover:bg-amber-50 text-slate-400 hover:text-amber-500 border-slate-200/90 hover:border-amber-300'
                          }`}
                          title={
                            isLessonFav
                              ? 'Αφαίρεση από τα Αγαπημένα'
                              : 'Προσθήκη στα Αγαπημένα'
                          }
                        >
                          <Star
                            className={`w-3.5 h-3.5 ${
                              isLessonFav ? 'fill-amber-400 text-amber-500' : ''
                            }`}
                          />
                        </button>
                        <img
                          src={item.url}
                          alt={item.title}
                          loading="lazy"
                          decoding="async"
                          className="max-w-full max-h-full object-contain pointer-events-none select-none group-hover:scale-105 transition-transform"
                        />
                      </div>

                      <p className="mt-1.5 text-[10.5px] font-bold text-slate-800 line-clamp-2 leading-tight">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-[9px] text-slate-500 line-clamp-1">
                        {item.chapterTitle}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-1 mt-1.5 pt-1 border-t border-slate-200/60">
                      {item.tags.slice(0, 6).map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setShapeLibSearchQuery(tag);
                            setStickerSearchQuery(tag);
                          }}
                          className={`px-1.5 py-0.5 rounded border text-[9px] transition cursor-pointer ${
                            tag === 'premium'
                              ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300 font-bold'
                              : 'bg-white hover:bg-emerald-100 text-emerald-700 border-slate-200/90 font-medium'
                          }`}
                          title={`Φιλτράρισμα με ${tag}`}
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  </div>
                  );
                })}
                {libVisibleCount < filteredCatalog.length && (
                  <button
                    type="button"
                    onClick={() =>
                      setLibVisibleCount((prev) =>
                        Math.min(filteredCatalog.length, prev + 48)
                      )
                    }
                    className="col-span-2 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold cursor-pointer transition"
                  >
                    Εμφάνιση περισσότερων ({visibleEduCatalog.length} από{' '}
                    {filteredCatalog.length})
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })()
    ) : libraryTab === 'sketches' || libraryTab === 'stickers' ? (
      (() => {
        const isSketchesMode = libraryTab === 'sketches';
        const isScientistSketch = (item: StickerCatalogItem) =>
          item.id.startsWith('sk-davinci-') ||
          item.id.startsWith('sk-newton-') ||
          item.id.startsWith('sk-einstein-') ||
          item.id.startsWith('sk-curie-') ||
          item.id.startsWith('sk-scientist-');
        const isNatureSketch = (item: StickerCatalogItem) =>
          item.id.startsWith('sk-water-cycle-') ||
          item.id.startsWith('sk-rain-cloud-') ||
          item.id.startsWith('sk-condensation-cloud') ||
          item.id.startsWith('sk-sun-solar-') ||
          item.id.startsWith('sk-drought-') ||
          item.id.startsWith('sk-volcano-');
        const isSpringAppSketch = (item: StickerCatalogItem) =>
          item.id.startsWith('sk-spring-');
        const rawStkQ = stickerSearchQuery.trim();
        const qNorm = normalizeGreekText(rawStkQ);
        const filteredCurated = CURATED_STICKERS_CATALOG.filter((item) => {
          if (isSketchesMode) {
            if (item.category !== 'Μονόχρωμα Σκίτσα') return false;
            if (sketchSubFilter === 'scientists' && !isScientistSketch(item)) return false;
            if (sketchSubFilter === 'nature' && !isNatureSketch(item)) return false;
            if (sketchSubFilter === 'springs' && !isSpringAppSketch(item)) return false;
            if (
              sketchSubFilter === 'physics' &&
              (isScientistSketch(item) || isNatureSketch(item) || isSpringAppSketch(item))
            ) {
              return false;
            }
          } else {
            if (item.category === 'Μονόχρωμα Σκίτσα') return false;
            if (stickerCategoryFilter === 'Πλαίσια & Κορδέλες') {
              if (item.category !== 'Πλαίσια & Κορδέλες') return false;
            } else if (stickerCategoryFilter === 'Σχολικά & Εργαστήριο') {
              if (item.category !== 'Σχολικά & Εργαστήριο') return false;
            } else if (stickerCategoryFilter === 'Βελάκια') {
              if (item.category !== 'Βελάκια' && item.category !== 'Κεραυνοί & Εφέ') return false;
            } else if (stickerCategoryFilter === 'Μηχανική & Οχήματα') {
              if (item.category !== 'Μηχανική & Οχήματα' && item.category !== 'Επαγγέλματα') return false;
            } else if (stickerCategoryFilter === 'Emoticons') {
              if (item.category !== 'Emoticons' && item.category !== 'Σχήματα & 3D') return false;
            }
          }
          if (!rawStkQ) return true;
          return matchesLocalizedStickerSearch(item, rawStkQ, qNorm, locale, shapeLibLocaleDict);
        });

        void stickerCacheVersion;
        const seenIconify = new Set(filteredCurated.map((c) => c.iconifyId));
        const extraOnline = isSketchesMode
          ? []
          : onlineStickerResults.filter((o) => !seenIconify.has(o.iconifyId));
        const combinedStickers = [...filteredCurated, ...extraOnline].filter(
          (s) => !failedStickerIds.has(s.id)
        );
        const visibleStickers = combinedStickers.slice(0, libVisibleCount);

        const styleBadgeMap: Record<Exclude<StickerColorStyle, 'all'>, { label: string; cls: string }> = {
          multicolor: {
            label: 'Πολύχρωμο / 3D',
            cls: 'bg-amber-50 text-amber-700 border-amber-200',
          },
          duotone: {
            label: 'Δίχρωμο',
            cls: 'bg-sky-50 text-[#234978] border-sky-200',
          },
          monochrome: {
            label: 'Μονόχρωμο',
            cls: 'bg-slate-100 text-slate-700 border-slate-300',
          },
        };

        const handleInsertStickerItem = async (stItem: StickerCatalogItem) => {
          if (stItem.iconifyId.startsWith('custom-svg:banner-')) {
            const parts = stItem.iconifyId.split(':');
            const bannerKey = (parts[1] || 'banner-ribbon-classic').slice('banner-'.length);
            const effectiveColor = stickerCustomColor || strokeColor || '#1e293b';
            const tapPt = lastLassoEmptyTapPtRef.current;
            const cx = tapPt ? tapPt.x : 380;
            const cy = tapPt ? tapPt.y : 260;
            if (tapPt) {
              lastLassoEmptyTapPtRef.current = { x: tapPt.x + 24, y: tapPt.y + 24 };
            }
            const baseZ = getNextPageZOrder(activePage);
            const bannerStrokes = createBannerFrameStrokes(
              bannerKey,
              cx,
              cy,
              effectiveColor,
              strokeWidth || 2.4,
              activeLayerId,
              baseZ,
              fillStyle,
              fillTransparency,
              fillGradient
            );
            if (bannerStrokes.length > 0) {
              suppressNextUndoRecordRef.current = false;
              updateActivePage(
                (page) => ({
                  ...page,
                  strokes: [...page.strokes, ...bannerStrokes],
                }),
                true
              );
              setSelectedImageId(null);
              setSelectedTextId(null);
              setSelectedStrokeIds(bannerStrokes.map((s) => s.id));
              setActiveTool('lasso');
              showToast(`🎀 Προστέθηκε «${stItem.title}» — γράψε μέσα ή βάλε Γέμισμα & Διαβάθμιση!`);
            }
            return;
          }
          if (
            stItem.iconifyId.startsWith('custom-svg:stickman-') ||
            stItem.iconifyId.startsWith('custom-svg:stick3d-')
          ) {
            const is3D = stItem.iconifyId.startsWith('custom-svg:stick3d-');
            const parts = stItem.iconifyId.split(':');
            const rawKey = parts[1] || 'stickman-standing';
            const poseKey = is3D ? rawKey.replace('stick3d-', 'stickman-') : rawKey;
            const effectiveColor =
              stickerCustomColor || (is3D ? '#475569' : strokeColor || '#1e293b');
            const effectiveWidth = Math.max(3, Math.round((stickerCustomWidth || 10) * 0.65));
            const tapPt = lastLassoEmptyTapPtRef.current;
            const cx = tapPt ? tapPt.x : 340;
            const cy = tapPt ? tapPt.y : 280;
            if (tapPt) {
              lastLassoEmptyTapPtRef.current = { x: tapPt.x + 28, y: tapPt.y + 28 };
            }
            const newStickStroke: StrokeObject = {
              id: `stk-man-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              tool: 'pen',
              color: effectiveColor,
              width: effectiveWidth,
              opacity: 1,
              layerId: activeLayerId,
              isShape: true,
              shapeType: is3D ? 'stickman-3d' : 'stickman',
              points: createStickmanStrokePoints(poseKey, cx, cy, 165),
            };
            updateActivePage((page) => ({
              ...page,
              strokes: [...page.strokes, { ...newStickStroke, zOrder: getNextPageZOrder(page) }],
            }));
            setSelectedImageId(null);
            setSelectedTextId(null);
            setSelectedStrokeIds([newStickStroke.id]);
            setActiveTool('lasso');
            showToast(`🤸 Προστέθηκε «${stItem.title}» — σύρε τα 11 nodes για να κινήσεις χέρια/πόδια!`);
            return;
          }
          const svgUrl = getIconifySvgUrl(
            stItem.iconifyId,
            stItem.colorStyle,
            strokeColor || '#1e293b',
            stickerCustomColor,
            stickerCustomWidth
          );
          if (stItem.iconifyId.startsWith('custom-svg:callout3d-')) {
            insertImageDataUrlOnPage(
              svgUrl,
              `✨ Προστέθηκε 3D Vector: «${stItem.title}»`
            );
            return;
          }
          if (
            stItem.iconifyId.startsWith('local-png:') ||
            (stItem.iconifyId.startsWith('sketch-png:') && !stickerCustomColor)
          ) {
            insertImageDataUrlOnPage(
              svgUrl,
              `🎨 Προστέθηκε: «${stItem.title}» (${stItem.category})`
            );
            return;
          }
          try {
            showToast(`⏳ Φόρτωση «${stItem.title}»...`);
            const pngDataUrl = await rasterizeStickerUrlToPngDataUrl(
              svgUrl,
              stItem.iconifyId,
              stItem.colorStyle,
              strokeColor || '#1e293b',
              stickerCustomColor,
              stickerCustomWidth
            );
            insertImageDataUrlOnPage(
              pngDataUrl,
              `🎨 Προστέθηκε: «${stItem.title}» (${stItem.category})`
            );
          } catch {
            showToast('⚠️ Δεν ήταν δυνατή η φόρτωση αυτού του εικονιδίου.');
          }
        };

        const handleSaveStickerToMyLibrary = async (
          e: React.MouseEvent,
          stItem: StickerCatalogItem
        ) => {
          await toggleStickerFavorite(
            e,
            stItem,
            getIconifySvgUrl,
            rasterizeStickerUrlToPngDataUrl
          );
        };

        const compactIconCategories: { id: StickerCategory; label: string }[] = [
          { id: 'Όλα', label: 'Όλα' },
          { id: 'Πλαίσια & Κορδέλες', label: 'Πλαίσια & Κορδέλες' },
          { id: 'Σχολικά & Εργαστήριο', label: 'Σχολικά & Εργαστήριο' },
          { id: 'Βελάκια', label: 'Βελάκια & Εφέ' },
          { id: 'Μηχανική & Οχήματα', label: 'Οχήματα & Επαγγέλματα' },
          { id: 'Emoticons', label: 'Emoticons & 3D' },
        ];

        return (
          <div key={`tab-${libraryTab}`} className="flex flex-col min-h-0 flex-1">
            {/* Search Input */}
            <div className="relative mb-2 shrink-0">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={stickerSearchQuery}
                onChange={(e) => {
                  setStickerSearchQuery(e.target.value);
                  setShapeLibSearchQuery(e.target.value);
                }}
                placeholder={
                  isSketchesMode
                    ? 'Αναζήτηση σε σκίτσα (π.χ. Νεύτωνας, Αϊνστάιν, βρασμός, νερό)...'
                    : 'Αναζήτηση (π.χ. βέλος, βάρκα, φορτίο, τροφή, γρανάζι)...'
                }
                className="w-full pl-8 pr-7 py-1.5 rounded-xl bg-[#fdfbf7] border border-[#dfd8cb] text-xs text-[#2c3e50] placeholder:text-[#a8a29e] focus:outline-none focus:border-[#234978] focus:ring-1 focus:ring-[#234978]/30"
              />
              {stickerSearchQuery && (
                <button
                  onClick={() => {
                    setStickerSearchQuery('');
                    setShapeLibSearchQuery('');
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#a8a29e] hover:text-[#234978] cursor-pointer"
                  title="Καθαρισμός αναζήτησης"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* 4 Compact Category Filter Pills (for Εικονίδια & Σκίτσα) + Count */}
            <div className="flex items-center justify-between gap-1 mb-2 pb-1.5 border-b border-[#dfd8cb] shrink-0 flex-wrap">
              {!isSketchesMode ? (
                <div className="flex items-center gap-1 flex-wrap">
                  {compactIconCategories.map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => setStickerCategoryFilter(cat.id)}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border transition cursor-pointer ${
                        stickerCategoryFilter === cat.id
                          ? 'bg-[#234978] text-white border-[#234978] shadow-2xs'
                          : 'bg-[#efebe3] text-[#2c3e50] border-[#dfd8cb] hover:bg-[#e4ded2]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex items-center gap-1 flex-wrap">
                  {(
                    [
                      { id: 'all', label: 'Όλα' },
                      { id: 'scientists', label: 'Φυσικοί & Επιστήμονες' },
                      { id: 'springs', label: 'Εφαρμογές Ελατηρίων' },
                      { id: 'physics', label: 'Φυσική & Πειράματα' },
                      { id: 'nature', label: 'Κύκλος Νερού & Γεωλογία' },
                    ] as const
                  ).map((sub) => (
                    <button
                      key={sub.id}
                      onClick={() => setSketchSubFilter(sub.id)}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border transition cursor-pointer ${
                        sketchSubFilter === sub.id
                          ? 'bg-[#234978] text-white border-[#234978] shadow-2xs'
                          : 'bg-[#efebe3] text-[#2c3e50] border-[#dfd8cb] hover:bg-[#e4ded2]'
                      }`}
                    >
                      {sub.label}
                    </button>
                  ))}
                </div>
              )}
              <span className="text-[10px] font-bold text-[#234978] shrink-0">
                {isSearchingOnlineStickers && !isSketchesMode
                  ? 'Online αναζήτηση...'
                  : `${combinedStickers.length} ${isSketchesMode ? 'σκίτσα' : 'εικονίδια'}`}
              </span>
            </div>

            {/* Quick Color Selector for Monochrome Stickers & Icons */}
            <div className="flex items-center justify-between gap-1 mb-2 px-1 text-[11px] text-[#2c3e50] shrink-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] font-semibold text-slate-500">
                  {isSketchesMode ? 'Χρώμα Σκίτσων:' : 'Χρώμα Εικονιδίων:'}
                </span>
                {[
                  { label: 'Κόκκινο', color: '#dc2626' },
                  { label: 'Μπλε', color: '#2563eb' },
                  { label: 'Πράσινο', color: '#16a34a' },
                  { label: 'Πορτοκαλί', color: '#ea580c' },
                  { label: 'Μωβ', color: '#8b5cf6' },
                  { label: 'Κίτρινο', color: '#eab308' },
                  { label: 'Μαύρο', color: '#0f172a' },
                ].map((c) => {
                  const active =
                    (stickerCustomColor || strokeColor || '#0f172a').toLowerCase() ===
                    c.color.toLowerCase();
                  return (
                    <button
                      key={c.color}
                      type="button"
                      onClick={() => {
                        setStickerCustomColor(c.color);
                        setStrokeColor(c.color);
                      }}
                      className={`w-3.5 h-3.5 rounded-full transition-transform cursor-pointer border ${
                        active
                          ? 'scale-125 ring-2 ring-offset-1 ring-[#234978] border-white shadow-2xs'
                          : 'border-black/15 hover:scale-110'
                      }`}
                      style={{ backgroundColor: c.color }}
                      title={`Χρώμα: ${c.label}`}
                    />
                  );
                })}
                {stickerCustomColor && (
                  <button
                    type="button"
                    onClick={() => setStickerCustomColor(null)}
                    className="text-[9px] text-slate-400 hover:text-[#234978] underline ml-1 cursor-pointer font-medium"
                    title="Επαναφορά στο προεπιλεγμένο χρώμα μαρκαδόρου"
                  >
                    επαναφορά
                  </button>
                )}
              </div>
            </div>

            {/* Stickers Results Grid */}
            {combinedStickers.length === 0 ? (
              <div className="py-8 px-3 text-center flex flex-col items-center gap-2 bg-[#efebe3]/30 rounded-xl border border-dashed border-[#dfd8cb]">
                <Search className="w-6 h-6 text-[#a8a29e]" />
                <p className="text-xs font-semibold text-[#2c3e50]">
                  Δεν βρέθηκαν εικονίδια με αυτά τα φίλτρα
                </p>
                <button
                  onClick={() => {
                    setStickerCategoryFilter('Όλα');
                    setSketchSubFilter('all');
                    setStickerColorStyleFilter('all');
                    setStickerSearchQuery('');
                  }}
                  className="px-3 py-1 rounded-full bg-[#234978] hover:bg-[#1c3c63] text-white text-[11px] font-semibold cursor-pointer shadow-xs transition"
                >
                  Επαναφορά Φίλτρων
                </button>
              </div>
            ) : (
              <div
                key={`stk-grid-${libraryTab}-${sketchSubFilter}-${stickerCategoryFilter}-${qNorm}`}
                style={{ WebkitOverflowScrolling: 'touch' }}
                onScroll={(e) => {
                  const el = e.currentTarget;
                  if (
                    el.scrollTop + el.clientHeight >= el.scrollHeight - 220 &&
                    libVisibleCount < combinedStickers.length
                  ) {
                    setLibVisibleCount((prev) =>
                      Math.min(combinedStickers.length, prev + 36)
                    );
                  }
                }}
                className="overflow-y-auto pr-1 grid grid-cols-3 gap-2 content-start auto-rows-max flex-1 min-h-0"
              >
                {visibleStickers.map((stItem) => {
                  const svgUrl = getIconifySvgUrl(
                    stItem.iconifyId,
                    stItem.colorStyle,
                    strokeColor || '#1e293b',
                    stickerCustomColor,
                    stickerCustomWidth
                  );
                  const badge = styleBadgeMap[stItem.colorStyle];
                  const isFav = shapeLibrary.some((it) =>
                    isStickerSavedInFavorites(it, stItem)
                  );
                  return (
                    <div
                      key={stItem.id}
                      onClick={() => void handleInsertStickerItem(stItem)}
                      className="group relative flex flex-col items-center justify-between p-2 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-emerald-50/60 hover:border-emerald-400 transition cursor-pointer shadow-2xs"
                      title={`${stItem.title} (${badge.label})\nΚλικ για εισαγωγή στη σελίδα`}
                    >
                      <button
                        type="button"
                        onClick={(e) => void handleSaveStickerToMyLibrary(e, stItem)}
                        aria-pressed={isFav}
                        className={`absolute top-1.5 right-1.5 p-1 rounded-md border shadow-2xs transition cursor-pointer z-10 flex items-center justify-center ${
                          isFav
                            ? 'bg-amber-50 hover:bg-amber-100 text-amber-500 border-amber-300'
                            : 'bg-white/90 hover:bg-amber-50 text-slate-400 hover:text-amber-500 border-slate-200/90 hover:border-amber-300'
                        }`}
                        title={
                          isFav
                            ? 'Αφαίρεση από τα Αγαπημένα'
                            : 'Προσθήκη στα Αγαπημένα'
                        }
                      >
                        <Star
                          className={`w-3.5 h-3.5 ${
                            isFav ? 'fill-amber-400 text-amber-500' : ''
                          }`}
                        />
                      </button>

                      <div
                        className="w-full h-16 rounded-lg bg-white border border-slate-200/80 flex items-center justify-center overflow-hidden p-1.5"
                        style={{
                          backgroundImage: 'radial-gradient(#cbd5e1 1px, transparent 1px)',
                          backgroundSize: '8px 8px',
                        }}
                      >
                        <img
                          src={svgUrl}
                          alt={stItem.title}
                          loading="lazy"
                          decoding="async"
                          style={
                            stItem.iconifyId.startsWith('sketch-png:') &&
                            stickerCustomColor
                              ? { filter: 'url(#bestnotes-sketch-tint)' }
                              : undefined
                          }
                          onError={() =>
                            setFailedStickerIds((prev) => {
                              const next = new Set(prev);
                              next.add(stItem.id);
                              return next;
                            })
                          }
                          className={`${
                            stItem.iconifyId.startsWith('sketch-png:')
                              ? 'w-full h-full'
                              : 'w-12 h-12'
                          } object-contain pointer-events-none select-none group-hover:scale-110 transition-transform`}
                        />
                      </div>

                      <p className="mt-1.5 text-[10px] font-bold text-slate-800 text-center line-clamp-1 w-full">
                        {stItem.title}
                      </p>
                      <span
                        className={`mt-0.5 px-1.5 py-0.2 rounded text-[8.5px] font-bold border ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                    </div>
                  );
                })}
                {libVisibleCount < combinedStickers.length && (
                  <button
                    type="button"
                    onClick={() =>
                      setLibVisibleCount((prev) =>
                        Math.min(combinedStickers.length, prev + 48)
                      )
                    }
                    className="col-span-3 py-2 rounded-xl bg-[#efebe3] hover:bg-[#e4ded2] text-[#234978] border border-[#dfd8cb] text-xs font-bold cursor-pointer transition shadow-2xs"
                  >
                    Εμφάνιση περισσότερων ({visibleStickers.length} από{' '}
                    {combinedStickers.length})
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })()
    ) : visibleShapeLibrary.length === 0 ? (
      <div className="py-8 px-3 text-center flex flex-col items-center gap-2 bg-slate-50 rounded-xl border border-dashed border-slate-200">
        <ImageIcon className="w-7 h-7 text-[#234978]" />
        <p className="text-xs font-semibold text-slate-600">Τα Αγαπημένα είναι κενά</p>
        <p className="text-[11px] text-slate-400 leading-relaxed">
          Πάτα το αστεράκι σε οποιοδήποτε εικονίδιο ή επίλεξε σχήματα με το <b>Λάσο</b> και πάτα{' '}
          <span className="text-[#234978] font-bold">«+ Αγαπημένα»</span> για να είναι διαθέσιμα παντού με Drag &amp; Drop!
        </p>
      </div>
    ) : (
      (() => {
        const editingItem = editingLibItemId
          ? shapeLibrary.find((it) => it.id === editingLibItemId)
          : undefined;
        const saveEditingLibItem = () => {
          if (!editingItem) return;
          const cleanTitle = editingLibTitle.trim() || editingItem.title;
          const cleanTags = Array.from(
            new Set(
              editingLibTagsInput
                .split(/[,;#]+/)
                .map((t) => t.trim())
                .filter(Boolean)
            )
          );
          setShapeLibrary((prev) =>
            prev.map((it) =>
              it.id === editingItem.id
                ? { ...it, title: cleanTitle, tags: cleanTags }
                : it
            )
          );
          setEditingLibItemId(null);
          showToast(
            `✅ Αποθηκεύτηκε ως «${cleanTitle}»${
              cleanTags.length > 0 ? ` (${cleanTags.map((t) => `#${t}`).join(' ')})` : ''
            }!`
          );
        };
        const quickTagPresets = [
          'Φυσική',
          'Χημεία',
          'Μαθηματικά',
          'Βιολογία',
          'Κύκλωμα',
          'Μηχανική',
          'Άσκηση',
        ];
        const rawFavQ = shapeLibSearchQuery.trim();
        const customQueryNorm = normalizeGreekText(rawFavQ);
        const filteredCustom = visibleShapeLibrary.filter((item) => {
          if (!rawFavQ) return true;
          return matchesLocalizedFavoriteSearch(item, rawFavQ, qNormForFav(customQueryNorm), locale, shapeLibLocaleDict);
        });
        function qNormForFav(s: string) {
          return s;
        }

        return (
          <div className="flex flex-col min-h-0 flex-1 space-y-2.5">
            {/* Inline Name & Tags Editor Panel (auto-opens when +Βιβλιοθήκη is clicked or ✏️ is pressed) */}
            {editingItem && (
              <div className="p-2.5 rounded-xl bg-[#efebe3] border border-[#dfd8cb] shadow-sm space-y-2 shrink-0">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#234978]">
                    ✏️ Ονομασία & Tags Σχήματος
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditingLibItemId(null)}
                    className="text-[#a8a29e] hover:text-[#234978] p-0.5 rounded cursor-pointer"
                    title="Κλείσιμο επεξεργασίας"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex items-start gap-2.5">
                  <div className="w-16 h-16 rounded-lg bg-[#fdfbf7] border border-[#dfd8cb] flex items-center justify-center overflow-hidden p-1 shrink-0">
                    <img
                      src={editingItem.thumbnailDataUrl}
                      alt={editingItem.title}
                      className="max-w-full max-h-full object-contain"
                    />
                  </div>
                  <div className="flex-1 space-y-1.5">
                    <div>
                      <label className="block text-[9.5px] font-bold text-[#234978] mb-0.5">
                        Όνομα:
                      </label>
                      <input
                        type="text"
                        autoFocus
                        onFocus={(e) => e.currentTarget.select()}
                        value={editingLibTitle}
                        onChange={(e) => setEditingLibTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            saveEditingLibItem();
                          }
                        }}
                        placeholder="π.χ. Ελατήριο με μάζα, Κύκλωμα..."
                        className="w-full px-2 py-1 rounded-lg bg-[#fdfbf7] border border-[#dfd8cb] text-xs font-semibold text-[#234978] focus:outline-none focus:border-[#234978] focus:ring-1 focus:ring-[#234978]/30"
                      />
                    </div>
                    <div>
                      <label className="block text-[9.5px] font-bold text-[#234978] mb-0.5">
                        Tags (χωρισμένα με κόμμα):
                      </label>
                      <input
                        type="text"
                        value={editingLibTagsInput}
                        onChange={(e) => setEditingLibTagsInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            saveEditingLibItem();
                          }
                        }}
                        placeholder="π.χ. φυσική, ταλάντωση, ελατήριο..."
                        className="w-full px-2 py-1 rounded-lg bg-[#fdfbf7] border border-[#dfd8cb] text-[11px] text-[#2c3e50] focus:outline-none focus:border-[#234978] focus:ring-1 focus:ring-[#234978]/30"
                      />
                    </div>
                  </div>
                </div>

                {/* Quick 1-click Tag Presets */}
                <div className="flex items-center flex-wrap gap-1 pt-0.5">
                  <span className="text-[9px] font-semibold text-[#234978] mr-0.5">
                    Γρήγορα tags:
                  </span>
                  {quickTagPresets.map((preset) => {
                    const currentTags = editingLibTagsInput
                      .split(/[,;#]+/)
                      .map((t) => t.trim())
                      .filter(Boolean);
                    const isAdded = currentTags.some(
                      (t) => t.toLowerCase() === preset.toLowerCase()
                    );
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          const nextTags = isAdded
                            ? currentTags.filter(
                                (t) => t.toLowerCase() !== preset.toLowerCase()
                              )
                            : [...currentTags, preset];
                          setEditingLibTagsInput(nextTags.join(', '));
                        }}
                        className={`px-1.5 py-0.5 rounded-[5px] text-[9px] font-semibold border transition cursor-pointer ${
                          isAdded
                            ? 'bg-[#234978] text-white border-[#234978]'
                            : 'bg-[#fdfbf7] text-[#234978] border-[#dfd8cb] hover:bg-[#efebe3]'
                        }`}
                      >
                        {isAdded ? `✓ ${preset}` : `+ ${preset}`}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-end gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setEditingLibItemId(null)}
                    className="px-2.5 py-1 rounded-lg bg-[#fdfbf7] hover:bg-[#efebe3] text-[#2c3e50] border border-[#dfd8cb] text-[10.5px] font-semibold cursor-pointer"
                  >
                    Ακύρωση
                  </button>
                  <button
                    type="button"
                    onClick={saveEditingLibItem}
                    className="px-3 py-1 rounded-lg bg-[#234978] hover:bg-[#1c3c63] text-white text-[10.5px] font-bold shadow-xs cursor-pointer"
                  >
                    ✓ Αποθήκευση
                  </button>
                </div>
              </div>
            )}

            {/* Search input inside Custom Tab */}
            <div className="relative shrink-0">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={shapeLibSearchQuery}
                onChange={(e) => setShapeLibSearchQuery(e.target.value)}
                placeholder="Αναζήτηση στα αγαπημένα (όνομα ή #tag)..."
                className="w-full pl-8 pr-7 py-1.5 rounded-xl bg-[#fdfbf7] border border-[#dfd8cb] text-xs text-[#2c3e50] placeholder:text-[#a8a29e] focus:outline-none focus:border-[#234978] focus:ring-1 focus:ring-[#234978]/30"
              />
              {shapeLibSearchQuery && (
                <button
                  type="button"
                  onClick={() => setShapeLibSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#a8a29e] hover:text-[#234978] cursor-pointer"
                  title="Καθαρισμός αναζήτησης"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div
              style={{ WebkitOverflowScrolling: 'touch' }}
              className="flex-1 min-h-0 overflow-y-auto pr-1 grid grid-cols-2 gap-2.5 content-start auto-rows-max"
            >
              {filteredCustom.map((item) => {
                const isBeingEdited = editingLibItemId === item.id;
                return (
                  <div
                    key={item.id}
                    onPointerDown={(e) => startSnippetPointerDrag(e, item)}
                    style={{ touchAction: 'none' }}
                    className={`group relative flex flex-col items-center justify-between p-2 rounded-xl border transition cursor-grab active:cursor-grabbing shadow-2xs select-none ${
                      isBeingEdited
                        ? 'border-[#234978] bg-[#efebe3] ring-2 ring-[#234978]/30'
                        : 'border-[#dfd8cb] bg-[#fdfbf7] hover:bg-[#efebe3]/50 hover:border-[#234978]/40'
                    }`}
                    title={`Σύρε στη σελίδα (Drag & Drop) ή πάτα για εισαγωγή: «${item.title}»`}
                  >
                    <div className="absolute top-1.5 right-1.5 flex items-center gap-1 z-10">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingLibItemId(item.id);
                          setEditingLibTitle(item.title);
                          setEditingLibTagsInput((item.tags || []).join(', '));
                        }}
                        className="p-1 rounded-lg bg-[#fdfbf7] hover:bg-[#efebe3] text-[#234978] border border-[#dfd8cb] text-[10px] leading-none transition cursor-pointer"
                        title="Μετονομασία & επεξεργασία tags"
                      >
                        ✏️
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (editingLibItemId === item.id) {
                            setEditingLibItemId(null);
                          }
                          setShapeLibrary((prev) => prev.filter((x) => x.id !== item.id));
                          showToast('🗑️ Αφαιρέθηκε από τη Βιβλιοθήκη Σχημάτων!');
                        }}
                        className="p-1 rounded-lg bg-[#fdf6f6] hover:bg-[#fae8e8] text-[#b91c1c] border border-[#f3d4d4] transition cursor-pointer"
                        title="Διαγραφή αυτού του σχήματος από τη Βιβλιοθήκη"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="w-full h-24 rounded-lg bg-[#fffdf7] border border-[#dfd8cb] flex items-center justify-center overflow-hidden p-1.5">
                      <img
                        src={item.thumbnailDataUrl}
                        alt={item.title}
                        className="max-w-full max-h-full object-contain pointer-events-none select-none"
                      />
                    </div>

                    <div className="w-full flex items-center justify-between mt-1.5 px-0.5 gap-1">
                      <span className="text-[10.5px] font-bold text-[#2c3e50] truncate">
                        {item.title}
                      </span>
                      <span className="text-[9px] text-[#64748b] shrink-0">
                        {item.createdAt}
                      </span>
                    </div>

                    {item.tags && item.tags.length > 0 && (
                      <div className="w-full flex flex-wrap items-center gap-1 mt-1 px-0.5">
                        {item.tags.map((tg) => (
                          <span
                            key={tg}
                            onClick={(e) => {
                              e.stopPropagation();
                              setShapeLibSearchQuery(tg);
                            }}
                            className="px-1.5 py-0.2 rounded-[5px] bg-[#efebe3] hover:bg-[#e4ded2] text-[#234978] border border-[#dfd8cb] text-[8.5px] font-semibold cursor-pointer transition"
                            title={`Φιλτράρισμα με #${tg}`}
                          >
                            #{tg}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()
    )}
        </>
      );
    })()}

    {/* Bottom Vertical Resize Handle (persisted per device & orientation) */}
    <div
      onPointerDown={(e) => {
        e.stopPropagation();
        const panelEl = panelRootRef.current;
        if (!panelEl) return;
        const rect = panelEl.getBoundingClientRect();
        e.currentTarget.setPointerCapture(e.pointerId);
        shapeLibResizeRef.current = {
          startY: e.clientY,
          startHeight: rect.height,
          panelTop: rect.top,
          lastHeight: Math.round(rect.height),
        };
      }}
      onPointerMove={(e) => {
        const rz = shapeLibResizeRef.current;
        const panelEl = panelRootRef.current;
        if (!rz || !panelEl) return;
        const maxH = Math.max(320, window.innerHeight - rz.panelTop - 12);
        const nextH = Math.max(
          320,
          Math.min(maxH, Math.round(rz.startHeight + (e.clientY - rz.startY)))
        );
        rz.lastHeight = nextH;
        panelEl.style.height = `${nextH}px`;
        panelEl.style.maxHeight = `${maxH}px`;
      }}
      onPointerUp={() => {
        const rz = shapeLibResizeRef.current;
        if (!rz) return;
        shapeLibResizeRef.current = null;
        setShapeLibHeight(rz.lastHeight);
        try {
          localStorage.setItem(getShapeLibHeightStorageKey(), String(rz.lastHeight));
        } catch {
          // ignore storage errors
        }
      }}
      onPointerCancel={() => {
        shapeLibResizeRef.current = null;
      }}
      onDoubleClick={() => {
        setShapeLibHeight(null);
        if (panelRootRef.current) {
          panelRootRef.current.style.height = '';
        }
        try {
          localStorage.removeItem(getShapeLibHeightStorageKey());
        } catch {
          // ignore
        }
      }}
      style={{ touchAction: 'none' }}
      title="Σύρε πάνω/κάτω για αλλαγή ύψους (αποθηκεύεται ανά συσκευή) • Διπλό κλικ για επαναφορά"
      className="group shrink-0 pt-2.5 -mb-2 pb-1 flex items-center justify-center cursor-ns-resize select-none"
    >
      <div className="w-12 h-1.5 rounded-[3px] bg-[#234978]/20 group-hover:bg-[#234978]/55 group-active:bg-[#234978] transition-colors" />
    </div>
  </div>
  );
};

export const ShapeLibraryPanel = React.memo(ShapeLibraryPanelInner);
