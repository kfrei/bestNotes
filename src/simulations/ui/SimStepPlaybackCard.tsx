import React from 'react';

export interface SimStepPlaybackCardProps {
  stepSec: number;
  onStepSecChange: (nextStepSec: number) => void;
  onStepBack: () => void;
  onStepForward: () => void;
  canStepBack?: boolean;
  elapsedSec?: number;
}

/**
 * Shared Warm Studio step-by-step playback card (◀ / ▶ + discrete 0.01–0.10 s slider)
 * used across Mechanics (Gravity), Simple Pendulum, and Harmonic Oscillation (Springs)
 * whenever the simulation is paused.
 */
export const SimStepPlaybackCard: React.FC<SimStepPlaybackCardProps> = ({
  stepSec,
  onStepSecChange,
  onStepBack,
  onStepForward,
  canStepBack = true,
  elapsedSec,
}) => {
  const stepLabel = stepSec.toFixed(2).replace('.', ',');

  return (
    <div className="p-2 rounded-lg bg-[#f5f1e8] border border-[#e3ddd2] space-y-1.5">
      <div className="flex items-center justify-between gap-1.5">
        <button
          type="button"
          disabled={!canStepBack}
          onClick={onStepBack}
          title={`Προηγούμενο στιγμιότυπο (−${stepLabel} s)`}
          className={`px-2.5 py-1.5 rounded-lg border transition flex items-center justify-center ${
            canStepBack
              ? 'bg-white/85 hover:bg-[#e5ded1] text-[#1b2a4a] border-[#d6cbb8] cursor-pointer shadow-2xs'
              : 'bg-[#efebe3]/60 text-[#94a3b8] border-[#e3ddd2] cursor-not-allowed opacity-55'
          }`}
        >
          <svg className="w-3 h-3 fill-current" viewBox="0 0 12 12" aria-hidden="true">
            <path d="M9.5 1.75L2.5 6l7 4.25V1.75z" />
          </svg>
        </button>
        <div className="flex-1 text-center leading-tight">
          <div className="text-[11px] font-bold text-[#1b2a4a]">
            Βήμα:{' '}
            <span className="text-[#234978] tabular-nums">{stepLabel} s</span>
          </div>
          {typeof elapsedSec === 'number' && elapsedSec > 0.0005 && (
            <div className="text-[10px] text-[#64748b] tabular-nums">
              t = {elapsedSec.toFixed(2).replace('.', ',')} s
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={onStepForward}
          title={`Επόμενο στιγμιότυπο (+${stepLabel} s)`}
          className="px-2.5 py-1.5 rounded-lg bg-white/85 hover:bg-[#e5ded1] text-[#1b2a4a] border border-[#d6cbb8] transition cursor-pointer shadow-2xs flex items-center justify-center"
        >
          <svg className="w-3 h-3 fill-current" viewBox="0 0 12 12" aria-hidden="true">
            <path d="M2.5 1.75L9.5 6l-7 4.25V1.75z" />
          </svg>
        </button>
      </div>
      <div className="px-0.5">
        <input
          type="range"
          min={0.01}
          max={0.1}
          step={0.01}
          value={stepSec}
          onChange={(e) => onStepSecChange(Math.round(Number(e.target.value) * 100) / 100)}
          className="w-full accent-[#234978] h-1.5 cursor-pointer"
        />
        <div className="flex items-center justify-between text-[9px] text-[#64748b] font-medium tabular-nums -mt-0.5">
          <span>0,01</span>
          <span>0,03</span>
          <span>0,05</span>
          <span>0,07</span>
          <span>0,10</span>
        </div>
      </div>
    </div>
  );
};
