import type { StrokeObject } from '../../types/note';

export function getStrokeBounds(s: StrokeObject): { minX: number; maxX: number; minY: number; maxY: number } {
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  for (const p of s.points || []) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return Number.isFinite(minX) ? { minX, maxX, minY, maxY } : { minX: 0, maxX: 0, minY: 0, maxY: 0 };
}

export interface PageRulerSnapshotState {
  visible: boolean;
  x: number;
  y: number;
  angle: number;
  showMm?: boolean;
  lengthPx?: number;
}

export interface PdfExportOptions {
  activePageId?: string;
  liveSimCanvas?: HTMLCanvasElement | null;
  rulersByPageId?: Record<string, PageRulerSnapshotState>;
  isCircuitSimulating?: boolean;
  circuitSwitchClosed?: boolean;
  circuitShowElectrons?: boolean;
  circuitFlowDirection?: 'electrons' | 'conventional';
  circuitShowDarkWireTrack?: boolean;
}

export const PDF_SCALE = 1.32; // Balanced high-clarity A4 PDF page render with ~65% smaller file size

export function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src.startsWith('/mind_maps/')
      ? src.replace(/\.png(\?.*)?$/i, '.webp$1')
      : src;
  });
}


export function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] || '';
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}


export function hasCanvasAnyVisiblePixels(srcCanvas: HTMLCanvasElement): boolean {
  try {
    if (srcCanvas.width <= 0 || srcCanvas.height <= 0) return false;
    const probe = document.createElement('canvas');
    probe.width = 48;
    probe.height = 48;
    const pCtx = probe.getContext('2d');
    if (!pCtx) return false;
    pCtx.drawImage(srcCanvas, 0, 0, 48, 48);
    const data = pCtx.getImageData(0, 0, 48, 48).data;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] > 4) return true;
    }
    return false;
  } catch {
    return true;
  }
}

/**
 * Renders all pages of a Notebook into a standard multi-page PDF-1.4 binary Blob (`application/pdf`).
 * Includes all live simulations (atoms, 3D molecules, circuits, springs, pendulums, force vectors) and the Ruler.
 */
/**
 * Draws the compact 2-line soft-green Liquid Glass "Ζωντανή Προσομοίωση / Πάτησε για εκκίνηση"
 * button-tag (with monochrome globe, subtle shadow & white pointer hand) top-right on Page 1 of
 * exported PDFs whenever the notebook has an active Live PDF link. Returns its logical bounding box.
 */
