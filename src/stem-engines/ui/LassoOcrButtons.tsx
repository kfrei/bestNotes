import React, { useState } from 'react';
import { Type, ChevronDown, FlaskConical, Atom, Code2, Lock } from 'lucide-react';
import { OcrHoverPreviewCard, type OcrHoverPreviewMode } from './OcrHoverPreviewCard';

export interface LassoOcrButtonsProps {
  isConvertingHandwriting: boolean;
  isAiUnavailable?: boolean;
  aiUnavailableHint?: string;
  openMenu: 'math' | 'chem' | null;
  setOpenMenu: (menu: 'math' | 'chem' | null | ((prev: 'math' | 'chem' | null) => 'math' | 'chem' | null)) => void;
  onConvertTextOcr: () => void;
  onConvertMathOcr: () => void;
  onEvaluateMathOcr?: () => void;
  onConvertCodeOcr: () => void;
  onConvertMathGraph: () => void;
  onConvertToPolygon: () => void;
  onConvertChemOcr: () => void;
  onConvert3DMoleculeOcr: () => void;
  onActivateAtomSim: () => void;
}

export const LassoOcrButtons: React.FC<LassoOcrButtonsProps> = ({
  isConvertingHandwriting,
  isAiUnavailable = false,
  aiUnavailableHint,
  openMenu,
  setOpenMenu,
  onConvertTextOcr,
  onConvertMathOcr,
  onEvaluateMathOcr,
  onConvertCodeOcr,
  onConvertMathGraph,
  onConvertToPolygon,
  onConvertChemOcr,
  onConvert3DMoleculeOcr,
  onActivateAtomSim,
}) => {
  const [hoveredTextOcr, setHoveredTextOcr] = useState(false);
  const [hoveredMathMode, setHoveredMathMode] = useState<OcrHoverPreviewMode>('equation');
  const [hoveredChemMode, setHoveredChemMode] = useState<OcrHoverPreviewMode>('reaction');

  return (
    <div className="flex items-center gap-1 bg-[#efebe3] p-0.5 rounded-lg border border-[#dfd8cb] relative">
      {/* 1. Direct textOCR (Single Tap) with Photoshop-style hover preview */}
      <div
        className="relative"
        onMouseEnter={() => setHoveredTextOcr(true)}
        onMouseLeave={() => setHoveredTextOcr(false)}
      >
        <button
          type="button"
          onClick={() => {
            setHoveredTextOcr(false);
            setOpenMenu(null);
            onConvertTextOcr();
          }}
          disabled={isConvertingHandwriting}
          className={`flex items-center gap-1 px-2.5 py-0.5 rounded-[6px] border text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
            isConvertingHandwriting
              ? 'bg-[#e4ded2] text-[#64748b] border-[#dfd8cb] cursor-wait'
              : isAiUnavailable
              ? 'bg-[#fdfbf7]/60 hover:bg-[#e8e2d6]/80 text-[#234978]/55 border-[#dfd8cb]/80 opacity-60 hover:opacity-85'
              : 'bg-[#fdfbf7] hover:bg-[#e8e2d6] text-[#234978] border-[#dfd8cb] shadow-2xs'
          }`}
          title={isAiUnavailable ? aiUnavailableHint || 'Όριο AI — Κλικ για λεπτομέρειες πλάνων' : undefined}
          aria-label="textOCR: Άμεση μετατροπή χειρόγραφου κειμένου"
        >
          {isAiUnavailable ? <Lock className="w-3 h-3 opacity-80" /> : <Type className="w-3.5 h-3.5" />}
          <span>{isConvertingHandwriting ? 'OCR...' : 'textOCR'}</span>
        </button>
        {hoveredTextOcr && !openMenu && !isConvertingHandwriting && (
          <div className="hidden md:block absolute top-full left-0 mt-1.5 z-50 w-64 pointer-events-none bg-[#fdfbf7]/95 backdrop-blur-xl border border-[#dfd8cb] rounded-2xl shadow-xl px-2 pb-2 pt-0.5">
            <OcrHoverPreviewCard mode="text" />
          </div>
        )}
      </div>

      {/* 2. Math Dropdown (Εξίσωση, Διάγραμμα, Πολύγωνο, Κώδικας) */}
      <div className="relative">
        <button
          type="button"
          data-popover-trigger="lasso-ocr"
          onClick={() => setOpenMenu((v) => (v === 'math' ? null : 'math'))}
          disabled={isConvertingHandwriting}
          className={`flex items-center gap-1 px-2.5 py-0.5 rounded-[6px] border text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
            openMenu === 'math'
              ? 'bg-[#234978] text-white border-[#234978] shadow-xs'
              : 'bg-[#fdfbf7] hover:bg-[#e8e2d6] text-[#234978] border-[#dfd8cb]'
          }`}
          aria-label="Μαθηματικά, Γεωμετρία & Κώδικας OCR"
        >
          <span className="font-serif font-bold text-[12px] leading-none">Σ</span>
          <span>Math</span>
          <ChevronDown
            className={`w-3 h-3 transition-transform ${openMenu === 'math' ? 'rotate-180' : ''}`}
          />
        </button>

        {openMenu === 'math' && (
          <div
            data-ui-panel="true"
            data-popover-panel="lasso-ocr"
            onPointerDown={(e) => e.stopPropagation()}
            className="fixed md:absolute top-full left-0 mt-1.5 z-50 w-64 ipados-liquid-glass bg-[#fdfbf7]/38 backdrop-blur-2xl backdrop-saturate-200 border border-white/85 rounded-2xl shadow-[0_16px_40px_-8px_rgba(0,0,0,0.14),0_4px_16px_-2px_rgba(0,0,0,0.05),inset_0_1px_1px_rgba(255,255,255,0.95)] ring-1 ring-black/5 p-2 flex flex-col gap-1"
          >
            <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
              Math · Μαθηματικά & Γεωμετρία
            </div>
            <button
              type="button"
              onMouseEnter={() => setHoveredMathMode('equation')}
              onFocus={() => setHoveredMathMode('equation')}
              onClick={() => {
                setOpenMenu(null);
                onConvertMathOcr();
              }}
              disabled={isConvertingHandwriting}
              className={`flex items-center justify-between w-full px-2.5 py-2 rounded-xl text-left transition cursor-pointer ${
                hoveredMathMode === 'equation' ? 'bg-[#efebe3]' : 'hover:bg-[#efebe3]'
              } text-[#234978] ${isAiUnavailable ? 'opacity-55 hover:opacity-85' : ''}`}
              title={isAiUnavailable ? aiUnavailableHint : undefined}
              aria-label="MathOCR: Εξίσωση / LaTeX"
            >
              <span className="flex items-center gap-2 font-semibold text-xs">
                <span className="w-5 h-5 rounded-md bg-[#efebe3] border border-[#dfd8cb] flex items-center justify-center font-serif text-[12px]">
                  Σ
                </span>
                <span>Εξίσωση</span>
              </span>
              <span className="text-[10px] text-[#64748b] font-medium flex items-center gap-1">
                {isAiUnavailable && <Lock className="w-2.5 h-2.5" />}
                <span>MathOCR / LaTeX</span>
              </span>
            </button>
            {onEvaluateMathOcr && (
              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  onEvaluateMathOcr();
                }}
                disabled={isConvertingHandwriting}
                className={`flex items-center justify-between w-full px-2.5 py-2 rounded-xl text-left transition cursor-pointer hover:bg-[#efebe3] text-[#234978] ${isAiUnavailable ? 'opacity-55 hover:opacity-85' : ''}`}
                title={isAiUnavailable ? aiUnavailableHint : undefined}
                aria-label="Υπολογισμός Πράξης με MathOCR"
              >
                <span className="flex items-center gap-2 font-semibold text-xs">
                  <span className="w-5 h-5 rounded-md bg-[#efebe3] border border-[#dfd8cb] text-[#234978] flex items-center justify-center font-bold text-[12px]">
                    =
                  </span>
                  <span>Υπολογισμός</span>
                </span>
                <span className="text-[10px] text-[#64748b] font-medium flex items-center gap-1">
                  {isAiUnavailable && <Lock className="w-2.5 h-2.5" />}
                  <span>AI OCR</span>
                </span>
              </button>
            )}
            <button
              type="button"
              onMouseEnter={() => setHoveredMathMode('graph')}
              onFocus={() => setHoveredMathMode('graph')}
              onClick={() => {
                setOpenMenu(null);
                onConvertMathGraph();
              }}
              disabled={isConvertingHandwriting}
              className={`flex items-center justify-between w-full px-2.5 py-2 rounded-xl text-left transition cursor-pointer ${
                hoveredMathMode === 'graph' ? 'bg-[#efebe3]' : 'hover:bg-[#efebe3]'
              } text-[#234978] ${isAiUnavailable ? 'opacity-55 hover:opacity-85' : ''}`}
              title={isAiUnavailable ? aiUnavailableHint : undefined}
              aria-label="Διάγραμμα OCR"
            >
              <span className="flex items-center gap-2 font-semibold text-xs">
                <span className="w-5 h-5 rounded-md bg-[#efebe3] border border-[#dfd8cb] flex items-center justify-center text-[11px]">
                  📈
                </span>
                <span>Διάγραμμα</span>
              </span>
              <span className="text-[10px] text-[#64748b] font-medium flex items-center gap-1">
                {isAiUnavailable && <Lock className="w-2.5 h-2.5" />}
                <span>Συναρτήσεις / Άξονες</span>
              </span>
            </button>
            <button
              type="button"
              onMouseEnter={() => setHoveredMathMode('polygon')}
              onFocus={() => setHoveredMathMode('polygon')}
              onClick={() => {
                setOpenMenu(null);
                onConvertToPolygon();
              }}
              className={`flex items-center justify-between w-full px-2.5 py-2 rounded-xl text-left transition cursor-pointer ${
                hoveredMathMode === 'polygon' ? 'bg-[#efebe3]' : 'hover:bg-[#efebe3]'
              } text-[#234978]`}
              aria-label="Πολύγωνο"
            >
              <span className="flex items-center gap-2 font-semibold text-xs">
                <span className="w-5 h-5 rounded-md bg-[#efebe3] border border-[#dfd8cb] flex items-center justify-center text-[12px]">
                  ⬠
                </span>
                <span>Πολύγωνο</span>
              </span>
              <span className="text-[10px] text-[#64748b] font-medium">Ένωση γραμμών</span>
            </button>
            <button
              type="button"
              onMouseEnter={() => setHoveredMathMode('code')}
              onFocus={() => setHoveredMathMode('code')}
              onClick={() => {
                setOpenMenu(null);
                onConvertCodeOcr();
              }}
              disabled={isConvertingHandwriting}
              className={`flex items-center justify-between w-full px-2.5 py-2 rounded-xl text-left transition cursor-pointer ${
                hoveredMathMode === 'code' ? 'bg-[#efebe3]' : 'hover:bg-[#efebe3]'
              } text-[#234978] ${isAiUnavailable ? 'opacity-55 hover:opacity-85' : ''}`}
              title={isAiUnavailable ? aiUnavailableHint : undefined}
              aria-label="Κώδικας OCR"
            >
              <span className="flex items-center gap-2 font-semibold text-xs">
                <span className="w-5 h-5 rounded-md bg-[#efebe3] border border-[#dfd8cb] flex items-center justify-center">
                  <Code2 className="w-3.5 h-3.5" />
                </span>
                <span>Κώδικας</span>
              </span>
              <span className="text-[10px] text-[#64748b] font-medium flex items-center gap-1">
                {isAiUnavailable && <Lock className="w-2.5 h-2.5" />}
                <span>ΑΕΠΠ / Εσοχές</span>
              </span>
            </button>
            <OcrHoverPreviewCard mode={hoveredMathMode} />
          </div>
        )}
      </div>

      {/* 3. Chem Dropdown (Αντιδράσεις, 3D, 2D Άτομο) */}
      <div className="relative">
        <button
          type="button"
          data-popover-trigger="lasso-ocr"
          onClick={() => setOpenMenu((v) => (v === 'chem' ? null : 'chem'))}
          disabled={isConvertingHandwriting}
          className={`flex items-center gap-1 px-2.5 py-0.5 rounded-[6px] border text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
            openMenu === 'chem'
              ? 'bg-[#234978] text-white border-[#234978] shadow-xs'
              : 'bg-[#fdfbf7] hover:bg-[#e8e2d6] text-[#234978] border-[#dfd8cb]'
          }`}
          aria-label="Χημεία & Άτομο"
        >
          <FlaskConical className="w-3.5 h-3.5" />
          <span>Chem</span>
          <ChevronDown
            className={`w-3 h-3 transition-transform ${openMenu === 'chem' ? 'rotate-180' : ''}`}
          />
        </button>

        {openMenu === 'chem' && (
          <div
            data-ui-panel="true"
            data-popover-panel="lasso-ocr"
            onPointerDown={(e) => e.stopPropagation()}
            className="fixed md:absolute top-full left-0 mt-1.5 z-50 w-64 ipados-liquid-glass bg-[#fdfbf7]/38 backdrop-blur-2xl backdrop-saturate-200 border border-white/85 rounded-2xl shadow-[0_16px_40px_-8px_rgba(0,0,0,0.14),0_4px_16px_-2px_rgba(0,0,0,0.05),inset_0_1px_1px_rgba(255,255,255,0.95)] ring-1 ring-black/5 p-2 flex flex-col gap-1"
          >
            <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
              Chem · Χημεία & Άτομα
            </div>
            <button
              type="button"
              onMouseEnter={() => setHoveredChemMode('reaction')}
              onFocus={() => setHoveredChemMode('reaction')}
              onClick={() => {
                setOpenMenu(null);
                onConvertChemOcr();
              }}
              disabled={isConvertingHandwriting}
              className={`flex items-center justify-between w-full px-2.5 py-2 rounded-xl text-left transition cursor-pointer ${
                hoveredChemMode === 'reaction' ? 'bg-[#efebe3]' : 'hover:bg-[#efebe3]'
              } text-[#234978] ${isAiUnavailable ? 'opacity-55 hover:opacity-85' : ''}`}
              title={isAiUnavailable ? aiUnavailableHint : undefined}
              aria-label="ChemOCR: Αντιδράσεις"
            >
              <span className="flex items-center gap-2 font-semibold text-xs">
                <span className="w-5 h-5 rounded-md bg-[#efebe3] border border-[#dfd8cb] flex items-center justify-center">
                  <FlaskConical className="w-3.5 h-3.5" />
                </span>
                <span>Αντιδράσεις</span>
              </span>
              <span className="text-[10px] text-[#64748b] font-medium flex items-center gap-1">
                {isAiUnavailable && <Lock className="w-2.5 h-2.5" />}
                <span>ChemOCR</span>
              </span>
            </button>
            <button
              type="button"
              onMouseEnter={() => setHoveredChemMode('molecule3d')}
              onFocus={() => setHoveredChemMode('molecule3d')}
              onClick={() => {
                setOpenMenu(null);
                onConvert3DMoleculeOcr();
              }}
              disabled={isConvertingHandwriting}
              className={`flex items-center justify-between w-full px-2.5 py-2 rounded-xl text-left transition cursor-pointer ${
                hoveredChemMode === 'molecule3d' ? 'bg-[#efebe3]' : 'hover:bg-[#efebe3]'
              } text-[#234978] ${isAiUnavailable ? 'opacity-55 hover:opacity-85' : ''}`}
              title={isAiUnavailable ? aiUnavailableHint : undefined}
              aria-label="3D Μόριο"
            >
              <span className="flex items-center gap-2 font-semibold text-xs">
                <span className="w-5 h-5 rounded-md bg-[#efebe3] border border-[#dfd8cb] flex items-center justify-center text-[10px] font-bold">
                  3D
                </span>
                <span>3D Μόριο</span>
              </span>
              <span className="text-[10px] text-[#64748b] font-medium flex items-center gap-1">
                {isAiUnavailable && <Lock className="w-2.5 h-2.5" />}
                <span>3D.OCR / Νέφη</span>
              </span>
            </button>
            <button
              type="button"
              onMouseEnter={() => setHoveredChemMode('atom2d')}
              onFocus={() => setHoveredChemMode('atom2d')}
              onClick={() => {
                setOpenMenu(null);
                onActivateAtomSim();
              }}
              className={`flex items-center justify-between w-full px-2.5 py-2 rounded-xl text-left transition cursor-pointer ${
                hoveredChemMode === 'atom2d' ? 'bg-[#efebe3]' : 'hover:bg-[#efebe3]'
              } text-[#234978]`}
              aria-label="2D Άτομο"
            >
              <span className="flex items-center gap-2 font-semibold text-xs">
                <span className="w-5 h-5 rounded-md bg-[#efebe3] border border-[#dfd8cb] flex items-center justify-center">
                  <Atom className="w-3.5 h-3.5" />
                </span>
                <span>2D (Άτομο)</span>
              </span>
              <span className="text-[10px] text-[#64748b] font-medium">Μοντέλο Bohr Sim</span>
            </button>
            <OcrHoverPreviewCard mode={hoveredChemMode} />
          </div>
        )}
      </div>
    </div>
  );
};
