import React, { useEffect, useState } from 'react';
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

export interface SimLibraryModalProps {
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

  const modalContent = (
    <div
      data-ui-panel="true"
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[100060] flex items-center justify-center bg-[#0f172a]/38 backdrop-blur-md p-3 sm:p-5 select-none"
    >
      <div
        className={`flex flex-col overflow-hidden rounded-2xl ipados-liquid-glass bg-[#fdfbf7]/92 backdrop-blur-2xl backdrop-saturate-180 border border-white/85 ring-1 ring-[#1b2a4a]/12 shadow-[0_24px_60px_-14px_rgba(15,23,42,0.34),inset_0_1px_0_rgba(255,255,255,0.95)] transition-all duration-200 ${
          isFullscreen
            ? 'w-[98vw] h-[96vh]'
            : activeItem
            ? 'w-[94vw] max-w-[1120px] h-[90vh]'
            : 'w-[92vw] max-w-[920px] max-h-[86vh]'
        }`}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[#e5dfd2] bg-[#f7f5f0]/75 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {activeItem ? (
              <button
                type="button"
                onClick={() => setActiveItem(null)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#ede8dd] hover:bg-[#e2dacb] text-[#1b2a4a] text-xs font-bold cursor-pointer transition shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{isEn ? 'Library' : 'Βιβλιοθήκη'}</span>
              </button>
            ) : (
              <div className="w-8 h-8 rounded-lg bg-[#1b2a4a] text-white flex items-center justify-center shrink-0">
                <Library className="w-4 h-4" />
              </div>
            )}
            <div className="min-w-0">
              <div className="text-sm font-bold text-[#1b2a4a] truncate">
                {activeItem
                  ? getSimDisplayTitle(activeItem, locale)
                  : isEn
                  ? 'Simulation Library'
                  : 'Βιβλιοθήκη Προσομοιώσεων'}
              </div>
              <div className="text-[11px] text-[#64748b] truncate">
                {activeItem
                  ? getSimDisplaySubtitle(activeItem, locale)
                  : isEn
                  ? 'Interactive Physics, Chemistry & Biology labs'
                  : 'Διαδραστικά εργαστήρια Φυσικής, Χημείας & Βιολογίας'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!activeItem && onEmbedSimInPage && (
              <div className="relative grid grid-cols-2 p-1 rounded-lg bg-[#e6e0d3]/95 border border-[#d8d0c0] select-none w-[244px]">
                <div
                  className="absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-md bg-white border border-white/95 shadow-[0_2px_8px_rgba(27,42,74,0.16)] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{
                    transform: openMode === 'embed' ? 'translateX(100%)' : 'translateX(0%)',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setOpenMode('tab')}
                  className={`relative z-10 flex items-center justify-center gap-1.5 py-1 text-[11.5px] font-bold transition-colors cursor-pointer ${
                    openMode === 'tab' ? 'text-[#1b2a4a]' : 'text-[#64748b] hover:text-[#1b2a4a]'
                  }`}
                  title={isEn ? 'Open simulation in its own tab' : 'Άνοιγμα της προσομοίωσης σε δική της καρτέλα'}
                >
                  <PanelTop className={`w-3.5 h-3.5 ${openMode === 'tab' ? 'text-[#234978]' : ''}`} />
                  <span>{isEn ? 'New Tab' : 'Νέο Tab'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOpenMode('embed')}
                  className={`relative z-10 flex items-center justify-center gap-1.5 py-1 text-[11.5px] font-bold transition-colors cursor-pointer ${
                    openMode === 'embed' ? 'text-[#1b2a4a]' : 'text-[#64748b] hover:text-[#1b2a4a]'
                  }`}
                  title={
                    isEn
                      ? 'Embed simulation directly on the current page (supports laser & cut/paste)'
                      : 'Εισαγωγή της προσομοίωσης ως αντικείμενο μέσα στη σελίδα (με μολύβι, laser & cut/paste)'
                  }
                >
                  <FilePlus2 className={`w-3.5 h-3.5 ${openMode === 'embed' ? 'text-[#234978]' : ''}`} />
                  <span>{isEn ? 'On Page' : 'Στη σελίδα'}</span>
                </button>
              </div>
            )}
            {activeItem && (
              <>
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
              </>
            )}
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

        {/* Body: Either Library Grid or Active Lab Iframe */}
        {activeItem ? (
          <div className="flex-1 min-h-0 p-2 bg-[#f5f3ee]">
            <iframe
              key={`${activeItem.id}-${locale}`}
              src={buildSimUrl(activeItem.url, locale)}
              title={getSimDisplayTitle(activeItem, locale)}
              className="w-full h-full border border-[#dfd8cb] rounded-xl bg-[#f5f3ee]"
              allow="fullscreen"
            />
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* Top Bar: Category Filters */}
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
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                      isActive
                        ? 'shadow-xs'
                        : 'bg-[#ede8dd]/80 text-[#475569] hover:bg-[#e3ddd2] hover:text-[#1b2a4a]'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            {/* Cards Grid (Option B: Compact Horizontal Side Thumbnail) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleCardSelect(item)}
                  className="group text-left p-2.5 rounded-xl bg-white/88 hover:bg-white border border-[#dfd8cb] hover:border-[#234978]/50 shadow-2xs hover:shadow-md transition flex items-center gap-3 cursor-pointer"
                >
                  {/* Real Simulation Thumbnail */}
                  <div className="w-[100px] h-[88px] shrink-0 rounded-lg overflow-hidden border border-[#e3ddd2] bg-[#f8f5ee] flex items-center justify-center relative">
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
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] text-[10px] font-bold"
                        style={{
                          backgroundColor: `${item.accentColor}16`,
                          color: item.accentColor,
                        }}
                      >
                        {renderCategoryIcon(item.category, item.accentColor, 'w-3 h-3 shrink-0')}
                        <span>{getSimDisplayCategoryLabel(item, locale)}</span>
                      </span>
                      {item.badgeText && (
                        <span className="px-1.5 py-0.5 rounded-[5px] text-[10px] font-bold bg-[#1b2a4a]/10 text-[#1b2a4a]">
                          {item.badgeText}
                        </span>
                      )}
                    </div>
                    <div className="text-[13px] font-bold text-[#1b2a4a] group-hover:text-[#234978] leading-snug line-clamp-2">
                      {getSimDisplayTitle(item, locale)}
                    </div>
                    <div className="text-[11px] text-[#64748b] leading-snug line-clamp-2">
                      {getSimDisplaySubtitle(item, locale)}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};

export default SimLibraryModal;
