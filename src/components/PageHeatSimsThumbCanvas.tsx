import React, { useEffect, useRef } from 'react';
import { getEffectivePaperColor, isDarkPaperColor, type NotePage } from '../types/note';

export interface PageHeatSimsThumbCanvasProps {
  page?: NotePage;
  width: number;
  height: number;
  scale?: number;
  className?: string;
}

export const PageHeatSimsThumbCanvas: React.FC<PageHeatSimsThumbCanvasProps> = React.memo(
  ({ page, width, height, scale = 0.45, className = '' }) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const heatSims = page?.heatSims;
    const effectivePaperColor = getEffectivePaperColor(page);

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas || !heatSims || heatSims.length === 0) return;
      let cancelled = false;
      void import('../simulations/modules/heat/HeatRenderer').then(({ renderHeatSimulation }) => {
        if (cancelled || !canvasRef.current) return;
        const ctx = canvasRef.current.getContext('2d');
        if (!ctx) return;

        const cw = Math.max(1, Math.round(width * scale));
        const ch = Math.max(1, Math.round(height * scale));
        if (canvasRef.current.width !== cw) canvasRef.current.width = cw;
        if (canvasRef.current.height !== ch) canvasRef.current.height = ch;

        ctx.save();
        ctx.clearRect(0, 0, cw, ch);
        ctx.scale(scale, scale);

        const isDark = isDarkPaperColor(effectivePaperColor);
        for (const hSim of heatSims) {
          if (!hSim) continue;
          renderHeatSimulation(
            ctx,
            {
              ...hSim,
              selectedObjectId: null,
              selectedObjectIds: [],
            },
            { isDark, layer: 'all' }
          );
        }
        ctx.restore();
      });
      return () => {
        cancelled = true;
      };
    }, [heatSims, width, height, scale, effectivePaperColor]);

    if (!heatSims || heatSims.length === 0) return null;

    return (
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={`pointer-events-none ${className}`}
      />
    );
  }
);
