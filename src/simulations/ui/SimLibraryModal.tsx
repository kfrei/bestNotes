import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  ArrowLeft,
  Maximize2,
  Minimize2,
  Gauge,
  FlaskConical,
  Zap,
  Microscope,
  Library,
  ExternalLink,
  PanelTop,
  FilePlus2,
} from 'lucide-react';
import {
  SIM_LIBRARY_ITEMS,
  SIM_CATEGORY_META,
  buildSimUrl,
  getSimDisplayCategoryLabel,
  getSimDisplaySubtitle,
  getSimDisplayTitle,
  type SimLibraryCategory,
  type SimLibraryItem,
} from './simLibraryCatalog';
import { useI18n } from '../../i18n/I18nContext';

export type SimOpenMode = 'tab' | 'embed';

export interface SimLibraryAnchorRect {
  top: number;
  left: number;
  right: number;
  bottom: number;
}

export interface SimLibraryModalProps {
  anchorRect?: SimLibraryAnchorRect | null;
  onClose: () => void;
  onOpenSimTab?: (item: SimLibraryItem) => void;
  onEmbedSimInPage?: (item: SimLibraryItem) => void;
  onInsertChartImage?: (dataUrl: string, title?: string) => void;
}

const renderCategoryIcon = (
  category: SimLibraryItem['category'],
  color: string,
  cls = 'w-3 h-3'
) => {
  const style = { color };
  switch (category) {
    case 'mechanics':
      return <Gauge className={cls} style={style} />;
    case 'chemistry':
      return <FlaskConical className={cls} style={style} />;
    case 'electricity':
      return <Zap className={cls} style={style} />;
    case 'biology':
      return <Microscope className={cls} style={style} />;
  }
};

export const SimLibraryModal: React.FC<SimLibraryModalProps> = ({
  anchorRect,
  onClose,
  onOpenSimTab,
  onEmbedSimInPage,
  onInsertChartImage,
}) => {
  const { locale } = useI18n();
  const isEn = locale === 'en';
  const [selectedCategory, setSelectedCategory] = useState<SimLibraryCategory>('all');
  const [openMode, setOpenMode] = useState<SimOpenMode>('embed');
  const [activeItem, setActiveItem] = useState<SimLibraryItem | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  // Spring unfurl animation state: 'enter' -> 'open' -> 'settled' (clears transform so backdrop-filter is 100% crisp)
  const [animPhase, setAnimPhase] = useState<'enter' | 'open' | 'settled'>('enter');

  useEffect(() => {
    let settledTimer: number | null = null;
    const raf1 = requestAnimationFrame(() => {
      setAnimPhase('open');
      settledTimer = window.setTimeout(() => setAnimPhase('settled'), 390);
    });
    return () => {
      cancelAnimationFrame(raf1);
      if (settledTimer !== null) window.clearTimeout(settledTimer);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeItem) setActiveItem(null);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeItem, onClose]);

  useEffect(() => {
    if (!onInsertChartImage) return;
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      const data = e.data;
      if (data && data.type === 'explainboards-insert-sim-image' && typeof data.dataUrl === 'string') {
        onInsertChartImage(data.dataUrl, typeof data.title === 'string' ? data.title : undefined);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [onInsertChartImage]);

  const filteredItems =
    selectedCategory === 'all'
      ? SIM_LIBRARY_ITEMS
      : SIM_LIBRARY_ITEMS.filter((it) => it.category === selectedCategory);

  const handleCardSelect = (item: SimLibraryItem) => {
    if (openMode === 'embed' && onEmbedSimInPage) {
      onEmbedSimInPage(item);
      onClose();
      return;
    }
    if (onOpenSimTab) {
      onOpenSimTab(item);
      onClose();
    } else {
      setActiveItem(item);
    }
  };

  // Compute floating vertical-wide drawer geometry anchored right next to the "Βιβλιοθήκη" button
  // Sized so the first 9 simulation cards fit cleanly, with smooth scroll for the rest
  const drawerPos = useMemo(() => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 820;
    const panelW = Math.min(436, Math.max(300, vw - 24));
    const pad = 12;
    const TARGET_NINE_CARDS_HEIGHT = 1102;

    if (!anchorRect) {
      const availH = Math.max(420, vh - 86);
      const maxHeight = Math.min(availH, TARGET_NINE_CARDS_HEIGHT);
      return {
        left: Math.max(pad, Math.round((vw - panelW) / 2)),
        top: Math.max(58, Math.round((vh - maxHeight) / 2)),
        width: panelW,
        maxHeight,
        side: 'right' as const,
      };
    }

    const spaceRight = vw - anchorRect.right - pad;
    const openRight = spaceRight >= panelW || spaceRight >= anchorRect.left - pad;
    const rawLeft = openRight ? anchorRect.right + 12 : anchorRect.left - panelW - 12;
    const left = Math.max(pad, Math.min(vw - panelW - pad, Math.round(rawLeft)));
    const top = Math.max(58, Math.min(Math.max(58, vh - 420), Math.round(anchorRect.top - 48)));
    const maxAvailHeight = Math.max(360, vh - top - pad);
    const maxHeight = Math.min(maxAvailHeight, TARGET_NINE_CARDS_HEIGHT);

    return {
      left,
      top,
      width: panelW,
      maxHeight,
      side: openRight ? ('right' as const) : ('left' as const),
    };
  }, [anchorRect]);

  // If an active lab iframe is opened directly inside the modal (fallback when no tab handler)
  if (activeItem) {
    const activeModal = (
      <div
        data-ui-panel="true"
        onPointerDown={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="fixed inset-0 z-[100060] flex items-center justify-center bg-[#0f172a]/32 backdrop-blur-sm p-3 sm:p-5 select-none"
      >
        <div
          style={{
            backdropFilter: 'blur(24px) saturate(185%)',
            WebkitBackdropFilter: 'blur(24px) saturate(185%)',
          }}
          className={`flex flex-col overflow-hidden rounded-2xl bg-[#fdfbf7]/85 border border-white/85 ring-1 ring-[#1b2a4a]/12 shadow-[0_24px_60px_-14px_rgba(15,23,42,0.34),inset_0_1px_0_rgba(255,255,255,0.95)] transition-all duration-200 ${
            isFullscreen ? 'w-[98vw] h-[96vh]' : 'w-[94vw] max-w-[1120px] h-[90vh]'
          }`}
        >
          <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-white/60 bg-[#fdfbf7]/40 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setActiveItem(null)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#ede8dd] hover:bg-[#e2dacb] text-[#1b2a4a] text-xs font-semibold cursor-pointer transition shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{isEn ? 'Library' : 'Βιβλιοθήκη'}</span>
              </button>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#1b2a4a] truncate">
                  {getSimDisplayTitle(activeItem, locale)}
                </div>
                <div className="text-[11px] text-[#64748b] truncate">
                  {getSimDisplaySubtitle(activeItem, locale)}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <a
                href={buildSimUrl(activeItem.url, locale)}
                target="_blank"
                rel="noopener noreferrer"
                className="p-1.5 rounded-lg bg-[#ede8dd]/80 hover:bg-[#e2dacb] text-[#334155] hover:text-[#1b2a4a] transition"
                title={isEn ? 'Open in new browser tab' : 'Άνοιγμα σε νέα καρτέλα'}
              >
                <ExternalLink className="w-4 h-4" />
              </a>
              <button
                type="button"
                onClick={() => setIsFullscreen((v) => !v)}
                className="p-1.5 rounded-lg bg-[#ede8dd]/80 hover:bg-[#e2dacb] text-[#334155] hover:text-[#1b2a4a] cursor-pointer transition"
                title={isFullscreen ? (isEn ? 'Normal size' : 'Κανονικό μέγεθος') : (isEn ? 'Fullscreen' : 'Πλήρης οθόνη')}
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg bg-[#ede8dd]/80 hover:bg-[#e2dacb] text-[#475569] hover:text-[#1b2a4a] cursor-pointer transition"
                title={isEn ? 'Close' : 'Κλείσιμο'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="flex-1 min-h-0 p-2 bg-[#f5f3ee]">
            <iframe
              key={`${activeItem.id}-${locale}`}
              src={buildSimUrl(activeItem.url, locale)}
              title={getSimDisplayTitle(activeItem, locale)}
              className="w-full h-full border border-[#dfd8cb] rounded-xl bg-[#f5f3ee]"
              allow="fullscreen"
            />
          </div>
        </div>
      </div>
    );
    return createPortal(activeModal, document.body);
  }

  // Vertical-Wide Floating Warm Liquid Glass Panel expanding from the "Βιβλιοθήκη" button
  const enterShiftX = drawerPos.side === 'right' ? -20 : 20;
  const drawerStyle: React.CSSProperties = {
    left: `${drawerPos.left}px`,
    top: `${drawerPos.top}px`,
    width: `${drawerPos.width}px`,
    maxHeight: `${drawerPos.maxHeight}px`,
    backdropFilter: 'blur(24px) saturate(190%)',
    WebkitBackdropFilter: 'blur(24px) saturate(190%)',
    transformOrigin: drawerPos.side === 'right' ? 'left top' : 'right top',
    ...(animPhase === 'enter'
      ? {
          opacity: 0,
          transform: `translate3d(${enterShiftX}px, 0, 0) scaleX(0.84) scaleY(0.94)`,
        }
      : animPhase === 'open'
      ? {
          opacity: 1,
          transform: 'translate3d(0px, 0, 0) scale(1)',
          transition:
            'transform 360ms cubic-bezier(0.32, 1.12, 0.42, 1), opacity 220ms ease-out',
        }
      : {
          opacity: 1,
        }),
  };

  const drawerContent = (
    <div
      data-ui-panel="true"
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[100060] bg-transparent select-none"
    >
      <div
        style={drawerStyle}
        className="fixed flex flex-col overflow-hidden rounded-2xl bg-[#fdfbf7]/34 border border-white/80 shadow-[0_20px_54px_-14px_rgba(27,42,74,0.24),0_0_0_1px_rgba(223,216,203,0.52),inset_0_1px_0_rgba(255,255,255,0.92)]"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-white/50 bg-[#fdfbf7]/18 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#1b2a4a] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Library className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[13.5px] font-semibold text-[#1b2a4a] truncate leading-tight">
                {isEn ? 'Simulation Library' : 'Βιβλιοθήκη Προσομοιώσεων'}
              </div>
              <div className="text-[11px] text-[#526071] truncate leading-tight mt-0.5">
                {isEn
                  ? 'Interactive Physics, Chemistry & Biology labs'
                  : 'Διαδραστικά εργαστήρια Φυσικής, Χημείας & Βιολογίας'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/60 hover:bg-white/90 text-[#475569] hover:text-[#1b2a4a] border border-white/70 cursor-pointer transition active:scale-95 focus:outline-none"
            title={isEn ? 'Close' : 'Κλείσιμο'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher + Category Filter Strip */}
        <div className="px-3.5 pt-2.5 pb-2.5 space-y-2.5 border-b border-white/45 bg-[#fdfbf7]/12 shrink-0">
          {onEmbedSimInPage && (
            <div className="relative grid grid-cols-2 p-1 rounded-lg bg-[#e6e0d3]/65 border border-white/70 select-none">
              <div
                className="absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-md bg-white/95 border border-white shadow-[0_2px_8px_rgba(27,42,74,0.14)] transition-transform duration-200 ease-[cubic-bezier(0.32,1.12,0.42,1)]"
                style={{
                  transform: openMode === 'tab' ? 'translateX(100%)' : 'translateX(0%)',
                }}
              />
              <button
                type="button"
                onClick={() => setOpenMode('embed')}
                className={`relative z-10 flex items-center justify-center gap-1.5 py-1 text-[11.5px] font-semibold transition-colors cursor-pointer ${
                  openMode === 'embed' ? 'text-[#1b2a4a]' : 'text-[#526071] hover:text-[#1b2a4a]'
                }`}
                title={
                  isEn
                    ? 'Embed simulation directly on the current page'
                    : 'Εισαγωγή της προσομοίωσης ως αντικείμενο μέσα στη σελίδα'
                }
              >
                <FilePlus2 className={`w-3.5 h-3.5 ${openMode === 'embed' ? 'text-[#234978]' : ''}`} />
                <span>{isEn ? 'On Page' : 'Στη σελίδα'}</span>
              </button>
              <button
                type="button"
                onClick={() => setOpenMode('tab')}
                className={`relative z-10 flex items-center justify-center gap-1.5 py-1 text-[11.5px] font-semibold transition-colors cursor-pointer ${
                  openMode === 'tab' ? 'text-[#1b2a4a]' : 'text-[#526071] hover:text-[#1b2a4a]'
                }`}
                title={isEn ? 'Open simulation in its own tab' : 'Άνοιγμα της προσομοίωσης σε δική της καρτέλα'}
              >
                <PanelTop className={`w-3.5 h-3.5 ${openMode === 'tab' ? 'text-[#234978]' : ''}`} />
                <span>{isEn ? 'New Tab' : 'Νέο Tab'}</span>
              </button>
            </div>
          )}

          {/* Category Filters */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: 'all', label: `${isEn ? 'All' : 'Όλες'} (${SIM_LIBRARY_ITEMS.length})`, color: '#1b2a4a' },
                { id: 'mechanics', label: isEn ? SIM_CATEGORY_META.mechanics.labelEn : SIM_CATEGORY_META.mechanics.label, color: SIM_CATEGORY_META.mechanics.color },
                { id: 'chemistry', label: isEn ? SIM_CATEGORY_META.chemistry.labelEn : SIM_CATEGORY_META.chemistry.label, color: SIM_CATEGORY_META.chemistry.color },
                { id: 'electricity', label: isEn ? SIM_CATEGORY_META.electricity.labelEn : SIM_CATEGORY_META.electricity.label, color: SIM_CATEGORY_META.electricity.color },
                { id: 'biology', label: isEn ? SIM_CATEGORY_META.biology.labelEn : SIM_CATEGORY_META.biology.label, color: SIM_CATEGORY_META.biology.color },
              ] as const
            ).map((cat) => {
              const isActive = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  style={isActive ? { backgroundColor: cat.color, color: '#ffffff' } : undefined}
                  className={`px-2.5 py-1 rounded-lg text-[11.5px] font-medium transition active:scale-95 cursor-pointer ${
                    isActive
                      ? 'shadow-xs'
                      : 'bg-white/65 text-[#475569] border border-white/75 hover:bg-white/95 hover:text-[#1b2a4a]'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Vertical Wide Scrollable Cards List */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-3 space-y-2">
          {filteredItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleCardSelect(item)}
              className="group w-full text-left p-2.5 rounded-xl bg-[#fdfbf7]/62 hover:bg-white/92 border border-white/80 hover:border-[#234978]/40 shadow-[0_2px_10px_-4px_rgba(27,42,74,0.10)] hover:shadow-[0_8px_20px_-8px_rgba(27,42,74,0.18)] transition-all duration-150 active:scale-[0.985] flex items-center gap-3 cursor-pointer"
            >
              {/* Crisp Side Thumbnail */}
              <div className="w-[104px] h-[74px] shrink-0 rounded-lg overflow-hidden border border-[#dfd8cb]/85 bg-[#f8f5ee] flex items-center justify-center relative">
                <img
                  src={item.thumbnailUrl}
                  alt={getSimDisplayTitle(item, locale)}
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                />
              </div>

              {/* Category + Title + Subtitle */}
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-1 flex-wrap">
                  <span
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] text-[10px] font-semibold"
                    style={{
                      backgroundColor: `${item.accentColor}18`,
                      color: item.accentColor,
                    }}
                  >
                    {renderCategoryIcon(item.category, item.accentColor, 'w-3 h-3 shrink-0')}
                    <span>{getSimDisplayCategoryLabel(item, locale)}</span>
                  </span>
                  {item.badgeText && (
                    <span className="px-1.5 py-0.5 rounded-[5px] text-[10px] font-semibold bg-[#1b2a4a]/10 text-[#1b2a4a]">
                      {item.badgeText}
                    </span>
                  )}
                </div>
                <div className="text-[13px] font-semibold text-[#1b2a4a] group-hover:text-[#234978] leading-snug line-clamp-1">
                  {getSimDisplayTitle(item, locale)}
                </div>
                <div className="text-[11px] text-[#526071] leading-snug line-clamp-2">
                  {getSimDisplaySubtitle(item, locale)}
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  return createPortal(drawerContent, document.body);
};

export default SimLibraryModal;
