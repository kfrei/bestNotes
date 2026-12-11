import type { ImageObject, StrokeObject, TextObject } from '../../types/note';
import { computeSavedSnippetBounds } from '../../features/snippets/customSnippetsEngine';
import { renderStrokeOnContext } from '../renderer/drawStrokeOnContext';

export interface CopySelectionToSystemClipboardArgs {
  strokes: StrokeObject[];
  images: ImageObject[];
  texts: TextObject[];
  pageStrokes: StrokeObject[];
  onPngByteLength?: (byteLength: number) => void;
  onPngMeta?: (meta: { byteLength?: number; width: number; height: number }) => void;
  onPlainTextCopied?: (text: string) => void;
}

/**
 * Reads PNG IHDR pixel width & height from the first 24 bytes of a Blob/File.
 * OS pasteboards (macOS / iPadOS) frequently re-encode PNGs and change byte length,
 * but preserve exact IHDR pixel dimensions, allowing reliable detection of our own copied PNG.
 */
export async function readPngDimensionsFromBlob(
  blob: Blob
): Promise<{ width: number; height: number } | null> {
  try {
    if (!blob || blob.size < 24) return null;
    const buf = await blob.slice(0, 24).arrayBuffer();
    if (buf.byteLength < 24) return null;
    const bytes = new Uint8Array(buf);
    if (
      bytes[0] !== 0x89 ||
      bytes[1] !== 0x50 ||
      bytes[2] !== 0x4e ||
      bytes[3] !== 0x47 ||
      bytes[4] !== 0x0d ||
      bytes[5] !== 0x0a ||
      bytes[6] !== 0x1a ||
      bytes[7] !== 0x0a
    ) {
      return null;
    }
    const dv = new DataView(buf);
    const width = dv.getUint32(16, false);
    const height = dv.getUint32(20, false);
    if (width <= 0 || height <= 0) return null;
    return { width, height };
  } catch {
    return null;
  }
}

function computeSelectionPngLayout(
  strokes: StrokeObject[],
  images: ImageObject[],
  texts: TextObject[]
) {
  const bounds = computeSavedSnippetBounds({ strokes, images, texts });
  if (!bounds) return null;
  const pad = 12;
  const logicalW = Math.max(24, Math.ceil(bounds.width + pad * 2));
  const logicalH = Math.max(24, Math.ceil(bounds.height + pad * 2));
  const maxDim = 1600;
  const scale = Math.min(2, maxDim / Math.max(1, logicalW, logicalH));
  const width = Math.max(1, Math.round(logicalW * scale));
  const height = Math.max(1, Math.round(logicalH * scale));
  return { bounds, pad, scale, width, height };
}

function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (src.startsWith('http') || src.startsWith('/')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function renderSelectionToPngBlob(
  strokes: StrokeObject[],
  images: ImageObject[],
  texts: TextObject[],
  pageStrokes: StrokeObject[]
): Promise<{ blob: Blob; width: number; height: number } | null> {
  const layout = computeSelectionPngLayout(strokes, images, texts);
  if (!layout) return null;
  const { bounds, pad, scale, width, height } = layout;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Preload any selected images in parallel
  const loadedImages = new Map<string, HTMLImageElement>();
  if (images.length > 0) {
    await Promise.all(
      images.map(async (im) => {
        const el = await loadImageElement(im.dataUrl);
        if (el) loadedImages.set(im.id, el);
      })
    );
  }

  ctx.save();
  ctx.scale(scale, scale);
  ctx.translate(-bounds.minX + pad, -bounds.minY + pad);

  // Merge all selected elements sorted by zOrder so layering matches the page accurately
  type DrawEntry =
    | { kind: 'image'; z: number; item: ImageObject }
    | { kind: 'stroke'; z: number; item: StrokeObject }
    | { kind: 'text'; z: number; item: TextObject };

  const entries: DrawEntry[] = [
    ...images.map((item, idx) => ({ kind: 'image' as const, z: item.zOrder ?? idx * 0.001, item })),
    ...strokes.map((item, idx) => ({ kind: 'stroke' as const, z: item.zOrder ?? 1000 + idx * 0.001, item })),
    ...texts.map((item, idx) => ({ kind: 'text' as const, z: item.zOrder ?? 2000 + idx * 0.001, item })),
  ];
  entries.sort((a, b) => a.z - b.z);

  for (const entry of entries) {
    if (entry.kind === 'image') {
      const im = entry.item;
      const el = loadedImages.get(im.id);
      if (!el) continue;
      ctx.save();
      const cx = im.x + im.width / 2;
      const cy = im.y + im.height / 2;
      ctx.translate(cx, cy);
      if (im.rotation) ctx.rotate(im.rotation);
      ctx.drawImage(el, -im.width / 2, -im.height / 2, im.width, im.height);
      ctx.restore();
    } else if (entry.kind === 'stroke') {
      renderStrokeOnContext(ctx, entry.item, false, undefined, pageStrokes);
    } else if (entry.kind === 'text') {
      const t = entry.item;
      const fontSize = t.fontSize || 18;
      const isBold = Boolean(t.bold) || t.fontFamily === 'calligraphic-bold';
      const fontWeight = isBold ? '700' : '400';
      const resolvedFontFamily = (() => {
        switch (t.fontFamily) {
          case 'marker':
            return isBold
              ? '"ExplainBoardsPenBold", "ExplainBoardsPen", cursive, sans-serif'
              : '"ExplainBoardsPen", cursive, sans-serif';
          case 'niki':
            return isBold
              ? '"ExplainBoardsNikiBold", "ExplainBoardsNiki", cursive, sans-serif'
              : '"ExplainBoardsNiki", cursive, sans-serif';
          case 'akrivi':
            return isBold
              ? '"ExplainBoardsAkriviBold", "ExplainBoardsAkrivi", cursive, sans-serif'
              : '"ExplainBoardsAkrivi", cursive, sans-serif';
          case 'calligraphic':
          case 'calligraphic-bold':
            return isBold
              ? '"ExplainBoardsHandBold", "ExplainBoardsHand", cursive, sans-serif'
              : '"ExplainBoardsHand", cursive, sans-serif';
          case 'fun':
          case 'pop':
            return isBold
              ? '"ExplainBoardsFunBold", "ExplainBoardsFun", cursive, sans-serif'
              : '"ExplainBoardsFun", cursive, sans-serif';
          case 'diary':
            return isBold
              ? '"ExplainBoardsDiaryBold", "ExplainBoardsDiary", cursive, sans-serif'
              : '"ExplainBoardsDiary", cursive, sans-serif';
          case 'mansalva':
            return '"Mansalva", "ExplainBoardsPenLegacy", cursive, sans-serif';
          case 'handwritten':
            return '"Playpen Sans", "ExplainBoardsHand", cursive, sans-serif';
          case 'neohellenic':
            return '"GFS Neohellenic", "Ysabeau Infant", cursive, sans-serif';
          default:
            return '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';
        }
      })();
      ctx.save();
      ctx.font = `${fontWeight} ${fontSize}px ${resolvedFontFamily}`;
      ctx.fillStyle = t.color || '#1b2a4a';
      ctx.textBaseline = 'top';
      const lines = (t.text || '').split(/\r?\n/);
      const lineH = fontSize * 1.32;
      lines.forEach((line, i) => {
        ctx.fillText(line, t.x, t.y + i * lineH);
      });
      ctx.restore();
    }
  }

  ctx.restore();

  const blob = await new Promise<Blob | null>((resolve) => {
    try {
      canvas.toBlob((b) => resolve(b), 'image/png');
    } catch {
      resolve(null);
    }
  });
  if (!blob) return null;
  return { blob, width, height };
}

/**
 * Writes the current ExplainBoards selection to the OS system clipboard so pasting into
 * Word / Pages / Keynote / Google Docs / Mail inserts a crisp transparent 2x PNG image
 * (or clean plain text for pure-text selections) instead of any internal marker string.
 *
 * Uses `new ClipboardItem({ 'image/png': blobPromise })` synchronously inside the user
 * gesture so Safari / iPadOS WKWebView never loses user activation.
 */
export function writeSelectionToSystemClipboard(args: CopySelectionToSystemClipboardArgs): void {
  const { strokes, images, texts, pageStrokes, onPngByteLength, onPngMeta, onPlainTextCopied } = args;
  const cb = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
  if (!cb) return;

  // Pure text selection -> copy the real text to the OS clipboard
  if (strokes.length === 0 && images.length === 0 && texts.length > 0) {
    const plain = texts
      .map((t) => (t.text || '').trim())
      .filter(Boolean)
      .join('\n');
    if (plain) {
      onPlainTextCopied?.(plain);
      try {
        void cb.writeText?.(plain)?.catch(() => {});
      } catch {
        // ignore
      }
    }
    return;
  }

  if (strokes.length === 0 && images.length === 0 && texts.length === 0) {
    return;
  }

  // Record expected PNG pixel dimensions synchronously so an immediate Cmd+V matches even before toBlob resolves
  const preLayout = computeSelectionPngLayout(strokes, images, texts);
  if (preLayout) {
    onPngMeta?.({ width: preLayout.width, height: preLayout.height });
  }

  // Visual selection (strokes, shapes, images, or mixed group) -> crisp transparent PNG
  const ClipboardItemCtor =
    typeof window !== 'undefined' ? (window as unknown as { ClipboardItem?: typeof ClipboardItem }).ClipboardItem : undefined;
  if (!ClipboardItemCtor || typeof cb.write !== 'function') {
    return;
  }

  try {
    const pngPromise = renderSelectionToPngBlob(strokes, images, texts, pageStrokes).then((res) => {
      if (!res || !res.blob || res.blob.size === 0) {
        throw new Error('empty-png-blob');
      }
      onPngByteLength?.(res.blob.size);
      onPngMeta?.({ byteLength: res.blob.size, width: res.width, height: res.height });
      return res.blob;
    });
    const item = new ClipboardItemCtor({ 'image/png': pngPromise });
    void cb.write([item]).catch(() => {
      // Fallback for older browsers that require a resolved Blob instead of Promise<Blob>
      void pngPromise
        .then((blob) => cb.write([new ClipboardItemCtor({ 'image/png': blob })]))
        .catch(() => {});
    });
  } catch {
    // ignore clipboard permission errors silently
  }
}
