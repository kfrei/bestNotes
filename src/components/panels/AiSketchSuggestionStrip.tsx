import React, { useEffect, useState } from 'react';
import { Loader2, Plus, Sparkles, Star } from 'lucide-react';
import type {
  AiLibrarySketchMode,
  AiLibrarySketchVariant,
} from '../../stem-engines/ai/aiLibrarySketchGenerator';

interface AiSketchSuggestionStripProps {
  query: string;
  locale: 'el' | 'en';
  styleReferenceUrls: string[];
  onInsert: (variant: AiLibrarySketchVariant) => void;
  onSaveToFavorites: (variant: AiLibrarySketchVariant) => void;
  showToast: (msg: string) => void;
}

/**
 * Option B: Two-Tier Liquid Glass strip above the Library search results.
 * "Δεν βρήκες το σωστό; ✨ Φτιάξε" -> 2 AI sketch variants in our library style (Insert / ☆ Save).
 */
export const AiSketchSuggestionStrip: React.FC<AiSketchSuggestionStripProps> = ({
  query,
  locale,
  styleReferenceUrls,
  onInsert,
  onSaveToFavorites,
  showToast,
}) => {
  const isEl = locale === 'el';
  const trimmed = query.trim();
  const [mode, setMode] = useState<AiLibrarySketchMode>('svg');
  const [variants, setVariants] = useState<AiLibrarySketchVariant[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [savedIds, setSavedIds] = useState<Set<string>>(() => new Set());

  // Restore cached variants for this keyword + mode (0 AI calls) whenever query or mode changes
  useEffect(() => {
    let cancelled = false;
    setSavedIds(new Set());
    import('../../stem-engines/ai/aiLibrarySketchGenerator').then((m) => {
      if (cancelled) return;
      setVariants(m.getCachedAiLibrarySketches(trimmed, mode) || []);
    });
    return () => {
      cancelled = true;
    };
  }, [trimmed, mode]);

  if (trimmed.length < 2) return null;

  const handleGenerate = async () => {
    if (isLoading) return;
    setIsLoading(true);
    try {
      const { generateAiLibrarySketches } = await import(
        '../../stem-engines/ai/aiLibrarySketchGenerator'
      );
      const out = await generateAiLibrarySketches({
        query: trimmed,
        locale,
        styleReferenceUrls,
        mode,
        forceRegenerate: variants.length > 0,
        onProgress: (m) => showToast(m),
      });
      if (out.length === 0) {
        showToast(
          isEl
            ? '⚠️ Δεν ήταν δυνατή η δημιουργία σκίτσου αυτή τη στιγμή. Δοκίμασε ξανά!'
            : '⚠️ Could not create a sketch right now. Please try again!'
        );
      } else {
        showToast(
          isEl
            ? `✨ ${out.length} AI σκίτσα για «${trimmed}» — πάτα για εισαγωγή!`
            : `✨ ${out.length} AI sketches for "${trimmed}" — tap to insert!`
        );
      }
      setVariants(out);
    } catch (err: any) {
      const msg = String(err?.message || '');
      showToast(
        msg.startsWith('QUOTA_')
          ? isEl
            ? '⚠️ Έφτασες το όριο AI του πλάνου σου για σήμερα.'
            : '⚠️ You reached your plan AI quota for today.'
          : msg === 'AUTH_REQUIRED'
          ? isEl
            ? '⚠️ Συνδέσου για να δημιουργήσεις AI σκίτσα.'
            : '⚠️ Sign in to create AI sketches.'
          : isEl
          ? '⚠️ Σφάλμα κατά τη δημιουργία σκίτσου.'
          : '⚠️ Error creating the sketch.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const showGrid = isLoading || variants.length > 0;

  return (
    <div className="mb-2 shrink-0">
      <div className="ipados-liquid-glass px-2.5 py-2 rounded-lg bg-[#fdfbf7]/85 backdrop-blur-md border border-white/85 shadow-[0_6px_22px_-8px_rgba(27,42,74,0.12),inset_0_1px_0_rgba(255,255,255,0.92)]">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11.5px] font-bold text-[#1b2a4a] leading-tight">
              {isEl ? 'Δεν βρήκες το σωστό;' : "Didn't find the right one?"}
            </div>
            <div className="text-[10.5px] text-slate-500 leading-tight mt-0.5 truncate">
              {isEl
                ? `✨ AI σκίτσο «${trimmed}» στο στυλ της βιβλιοθήκης`
                : `✨ AI sketch "${trimmed}" in our library style`}
            </div>
          </div>
          <button
            type="button"
            onClick={handleGenerate}
            disabled={isLoading}
            className="shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1b2a4a] hover:bg-[#234978] disabled:opacity-60 text-white text-[10.5px] font-bold transition cursor-pointer shadow-xs"
          >
            {isLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>
              {isLoading
                ? isEl
                  ? 'Σχεδιάζει...'
                  : 'Drawing...'
                : variants.length > 0
                ? isEl
                  ? 'Ξανά'
                  : 'Again'
                : isEl
                ? 'Φτιάξε'
                : 'Create'}
            </span>
          </button>
        </div>

        {/* 2-mode style selector: Crisp Scientific Vector SVG vs Fast Watercolor FLUX (both €0) */}
        <div className="grid grid-cols-2 gap-1 mt-1.5 pt-1.5 border-t border-[#dfd8cb]/70">
          <button
            type="button"
            disabled={isLoading}
            onClick={() => setMode('svg')}
            className={`py-1 px-2 rounded-md text-[10.5px] font-bold transition cursor-pointer border ${
              mode === 'svg'
                ? 'bg-[#234978]/12 border-[#234978] text-[#1b2a4a]'
                : 'bg-white/60 border-[#dfd8cb]/80 text-slate-500 hover:text-[#1b2a4a]'
            }`}
          >
            {isEl ? '✏️ Σχέδιο (Επιστημονικό)' : '✏️ Vector Diagram'}
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => setMode('flux')}
            className={`py-1 px-2 rounded-md text-[10.5px] font-bold transition cursor-pointer border ${
              mode === 'flux'
                ? 'bg-[#234978]/12 border-[#234978] text-[#1b2a4a]'
                : 'bg-white/60 border-[#dfd8cb]/80 text-slate-500 hover:text-[#1b2a4a]'
            }`}
          >
            {isEl ? '🎨 Ακουαρέλα (Γρήγορο)' : '🎨 Watercolor (Fast)'}
          </button>
        </div>
      </div>

      {showGrid && (
        <div className="grid grid-cols-2 gap-2 mt-2">
          {(isLoading ? [0, 1] : variants).map((v, idx) => {
            if (isLoading || typeof v === 'number') {
              return (
                <div key={`sk-load-${idx}`} className="rounded-lg border border-[#dfd8cb] bg-white/80 p-1.5">
                  <div className="h-[96px] rounded-md bg-[#efe9dd] animate-pulse" />
                  <div className="text-[10.5px] font-semibold mt-1 text-center text-slate-500">
                    {isEl ? 'Δημιουργείται…' : 'Generating…'}
                  </div>
                </div>
              );
            }
            const isSaved = savedIds.has(v.id);
            return (
              <div
                key={v.id}
                className="group relative rounded-lg border border-[#234978]/30 bg-white/85 p-1.5 hover:border-[#234978] transition"
              >
                <button
                  type="button"
                  onClick={() => onInsert(v)}
                  className="block w-full cursor-pointer"
                  title={isEl ? 'Πάτα για εισαγωγή στη σελίδα' : 'Tap to insert on the page'}
                >
                  <div
                    className="h-[96px] rounded-md flex items-center justify-center overflow-hidden"
                    style={{
                      backgroundColor: '#fdfbf7',
                      backgroundImage: 'radial-gradient(#ddd6c8 1px, transparent 1px)',
                      backgroundSize: '12px 12px',
                    }}
                  >
                    <img
                      src={v.dataUrl}
                      alt={v.title}
                      className="max-h-[90px] max-w-full object-contain"
                      draggable={false}
                    />
                  </div>
                </button>
                <span className="absolute top-2.5 left-2.5 px-1.5 py-[1px] rounded-[5px] text-[9.5px] font-bold bg-[#1b2a4a] text-white">
                  ✨ AI
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (isSaved) return;
                    onSaveToFavorites(v);
                    setSavedIds((prev) => new Set(prev).add(v.id));
                  }}
                  className="absolute top-2.5 right-2.5 p-1 rounded-md bg-white/90 border border-[#dfd8cb] hover:bg-amber-50 cursor-pointer"
                  title={isEl ? 'Αποθήκευση στα Αγαπημένα' : 'Save to Favorites'}
                >
                  <Star className={`w-3 h-3 ${isSaved ? 'fill-amber-400 text-amber-500' : 'text-slate-500'}`} />
                </button>
                <button
                  type="button"
                  onClick={() => onInsert(v)}
                  className="mt-1 w-full flex items-center justify-center gap-1 rounded-md bg-[#ece7dc]/80 hover:bg-[#e4ded2] text-[#1b2a4a] text-[10.5px] font-bold py-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>
                    {isEl ? `Παραλλαγή ${idx + 1} · Εισαγωγή` : `Variant ${idx + 1} · Insert`}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default AiSketchSuggestionStrip;
