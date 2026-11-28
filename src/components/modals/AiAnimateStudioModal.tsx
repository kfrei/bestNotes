import React from 'react';
import { RefreshCw, Sparkles, X } from 'lucide-react';
import type { ImageObject, NotePage, SmartSketchAnimationSpec } from '../../types/note';
import { analyzeImageForSmartSketchAnimation } from '../../stem-engines/ai/smartSketchAnimator';
import { trackAiAction } from '../../features/admin';
import { AiAnimatedImageOverlay } from '../canvas/AiAnimatedImageOverlay';

export interface AiAnimateModalState {
  targetImageId: string | null;
  snapshotDataUrl: string;
  box: { x: number; y: number; width: number; height: number };
  spec: SmartSketchAnimationSpec | null;
  sketchHint?: string;
  isAnalyzing: boolean;
}

export interface AiAnimateStudioModalProps {
  modal: AiAnimateModalState | null;
  setModal: React.Dispatch<React.SetStateAction<AiAnimateModalState | null>>;
  activePage: NotePage;
  activeLayerId: string;
  customGeminiKey: string;
  currentUser: any;
  isAiUnavailable: boolean;
  consumeAiQuotaOrOpenModal: (label: string) => boolean;
  getNextPageZOrder: (page: NotePage) => number;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  showToast: (msg: string) => void;
}

const AiAnimateStudioModalInner: React.FC<AiAnimateStudioModalProps> = ({
  modal,
  setModal,
  activePage,
  activeLayerId,
  customGeminiKey,
  currentUser,
  isAiUnavailable,
  consumeAiQuotaOrOpenModal,
  getNextPageZOrder,
  updateActivePage,
  showToast,
}) => {
  if (!modal) return null;

  const triggerReanalyze = async (quotaLabel: string) => {
    if (!consumeAiQuotaOrOpenModal(quotaLabel)) return;
    setModal((prev) => (prev ? { ...prev, isAnalyzing: true } : null));
    trackAiAction('anim', currentUser);
    const re = await analyzeImageForSmartSketchAnimation(
      modal.snapshotDataUrl,
      customGeminiKey,
      modal.sketchHint
    );
    setModal((prev) =>
      prev
        ? {
            ...prev,
            isAnalyzing: false,
            spec: re || prev.spec,
          }
        : null
    );
    if (re && modal.targetImageId) {
      updateActivePage((page) => ({
        ...page,
        images: (page.images || []).map((im) =>
          im.id === modal.targetImageId
            ? {
                ...im,
                aiAnimation: re,
                aiAnimBox: modal.box,
                aiAnimMode: 'sketch',
              }
            : im
        ),
      }));
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1060] bg-slate-950/40 backdrop-blur-md flex items-center justify-center p-4"
      onClick={() => setModal(null)}
    >
      <div
        data-ui-panel="true"
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl ipados-liquid-glass bg-[#fdfbf7]/38 backdrop-blur-2xl backdrop-saturate-200 text-[#2c3e50] border border-white/85 shadow-[0_24px_60px_-12px_rgba(0,0,0,0.22),inset_0_1px_1px_rgba(255,255,255,0.95)] ring-1 ring-black/5 p-5 flex flex-col gap-4"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-fuchsia-600 to-indigo-600 text-white flex items-center justify-center shadow-sm">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#1b2a4a] flex items-center gap-2">
                <span>✨ Ζωντάνεμα Εικόνας</span>
                {modal.spec?.sceneTitle && (
                  <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold">
                    {modal.spec.sceneTitle}
                  </span>
                )}
              </h2>
              <p className="text-xs text-slate-500">
                Άμεση κίνηση και φυσικός ήχος στην ακριβή τεχνοτροπία του δικού σας σκίτσου
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setModal(null)}
            className="p-1.5 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-500 hover:text-rose-600 transition cursor-pointer"
            title="Κλείσιμο"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Stage Preview */}
        <div className="relative w-full rounded-2xl bg-[#fdfcf7] border border-slate-200 overflow-hidden flex items-center justify-center min-h-[260px] max-h-[360px]">
          <div className="relative inline-block">
            <img
              src={modal.snapshotDataUrl}
              alt="Preview"
              className="max-h-[340px] w-auto object-contain block select-none"
            />
            {modal.spec && (
              <AiAnimatedImageOverlay
                fillParent
                image={{
                  id: 'modal-preview',
                  x: 0,
                  y: 0,
                  width: modal.box.width,
                  height: modal.box.height,
                  aiAnimBox: modal.box,
                  dataUrl: modal.snapshotDataUrl,
                  layerId: activeLayerId,
                  aiAnimation: modal.spec,
                  aiAnimMode: 'sketch',
                  aiAnimMuted: false,
                }}
                onUpdateImage={() => {}}
                onOpenStudio={() => {}}
              />
            )}
          </div>

          {modal.isAnalyzing && (
            <div className="absolute inset-0 bg-slate-900/45 backdrop-blur-[2px] flex flex-col items-center justify-center text-white gap-2">
              <RefreshCw className="w-6 h-6 animate-spin text-amber-300" />
              <span className="text-xs font-bold">
                Το Gemini Vision αναλύει το σκίτσο σας και ενεργοποιεί την κίνηση...
              </span>
            </div>
          )}
        </div>

        <div className="space-y-3">
          <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200/80 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-indigo-950">
                {modal.spec
                  ? `✨ Αναγνωρίστηκαν ${modal.spec.effects.length} ζώνες κίνησης & φυσικός ήχος:`
                  : modal.isAnalyzing
                    ? '⏳ Ανάλυση εικόνας με Gemini Vision...'
                    : '⚠️ Πατήστε Επανανάλυση για εντοπισμό ζωνών κίνησης:'}
              </span>
              <button
                type="button"
                disabled={modal.isAnalyzing}
                onClick={() => void triggerReanalyze('✨ Ζωντάνεμα (Επανανάλυση)')}
                className={`px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-[11px] font-bold shadow-2xs cursor-pointer shrink-0 ${
                  isAiUnavailable ? 'opacity-55 hover:opacity-85' : ''
                }`}
              >
                🔄 Επανανάλυση
              </button>
            </div>
            {modal.spec && (
              <div className="flex flex-wrap gap-1.5">
                {modal.spec.effects.map((ef) => (
                  <span
                    key={ef.id}
                    className="px-2 py-0.5 rounded-full bg-white border border-indigo-200 text-[11px] font-medium text-slate-700"
                  >
                    • {ef.label || ef.type}
                  </span>
                ))}
              </div>
            )}
            <div className="flex items-center gap-1.5 pt-0.5">
              <input
                type="text"
                value={modal.sketchHint || ''}
                onChange={(e) =>
                  setModal((prev) => (prev ? { ...prev, sketchHint: e.target.value } : null))
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void triggerReanalyze('✨ Ζωντάνεμα (Οδηγία)');
                  }
                }}
                placeholder="Προαιρετική οδηγία κίνησης (π.χ. Κίνηση ψαριού, βράγχια και φυσαλίδες)..."
                className="flex-1 px-2.5 py-1 rounded-lg bg-white border border-indigo-200 text-[11px] text-slate-800 outline-none focus:border-indigo-500 select-text"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={!modal.spec}
              onClick={() => {
                if (!modal.spec) return;
                const spec = modal.spec;
                const box = modal.box;
                if (modal.targetImageId) {
                  updateActivePage((page) => ({
                    ...page,
                    images: (page.images || []).map((im) =>
                      im.id === modal.targetImageId
                        ? {
                            ...im,
                            aiAnimation: spec,
                            aiAnimBox: box,
                            aiAnimMode: 'sketch',
                            aiAnimMuted: false,
                          }
                        : im
                    ),
                  }));
                } else {
                  const newImg: ImageObject = {
                    id: `img-anim-${Date.now()}`,
                    x: box.x,
                    y: box.y,
                    width: box.width,
                    height: box.height,
                    aiAnimBox: box,
                    dataUrl: modal.snapshotDataUrl,
                    layerId: activeLayerId,
                    zOrder: getNextPageZOrder(activePage),
                    aiAnimation: spec,
                    aiAnimMode: 'sketch',
                    aiAnimMuted: false,
                  };
                  updateActivePage((page) => ({
                    ...page,
                    images: [...(page.images || []), newImg],
                  }));
                }
                setModal(null);
                showToast('⚡ Το Ζωντανό Σκίτσο με Ήχο ενεργοποιήθηκε πάνω στη σελίδα!');
              }}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold shadow-sm cursor-pointer"
            >
              📌 Εφαρμογή Ζωντανού Σκίτσου στη Σελίδα
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const AiAnimateStudioModal = React.memo(AiAnimateStudioModalInner);
