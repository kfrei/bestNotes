import type React from 'react';

export function startExternalProjectorCanvasMirror(opts: {
  projectorWinRef: React.MutableRefObject<Window | null>;
  staticCanvasRef: React.MutableRefObject<HTMLCanvasElement | null>;
  simCanvasRef: React.MutableRefObject<HTMLCanvasElement | null>;
  activeCanvasRef: React.MutableRefObject<HTMLCanvasElement | null>;
  isSimulating: boolean;
  setIsExternalProjectorOpen: React.Dispatch<React.SetStateAction<boolean>>;
}): () => void {
  let raf = 0;
  const syncProjector = () => {
    const win = opts.projectorWinRef.current;
    if (!win || win.closed) {
      opts.setIsExternalProjectorOpen(false);
      return;
    }
    const projCanvas = win.document.getElementById('proj-canvas') as HTMLCanvasElement | null;
    const stCanvas = opts.staticCanvasRef.current;
    if (projCanvas && stCanvas) {
      if (projCanvas.width !== stCanvas.width || projCanvas.height !== stCanvas.height) {
        projCanvas.width = stCanvas.width;
        projCanvas.height = stCanvas.height;
      }
      const pCtx = projCanvas.getContext('2d');
      if (pCtx) {
        pCtx.clearRect(0, 0, projCanvas.width, projCanvas.height);
        pCtx.drawImage(stCanvas, 0, 0);
        if (opts.simCanvasRef.current && opts.isSimulating) {
          pCtx.drawImage(opts.simCanvasRef.current, 0, 0);
        }
        if (opts.activeCanvasRef.current) {
          pCtx.drawImage(opts.activeCanvasRef.current, 0, 0);
        }
      }
    }
    raf = window.requestAnimationFrame(syncProjector);
  };
  raf = window.requestAnimationFrame(syncProjector);
  return () => window.cancelAnimationFrame(raf);
}
