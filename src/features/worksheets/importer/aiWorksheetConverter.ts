import {
  beginLogicalGeminiOperation,
  callGeminiViaCloudProxy,
  readStoredUserByokGeminiKey,
} from '../../../services/ai/geminiClientProxy';
import { resolveSmartEmbedUrl } from '../types';
import { readDocxWorksheetDocument } from './docxReader';
import type { DraftItemKind, RawWorksheetDocument, WorksheetDraftItem } from './types';

const MAX_AI_PDF_PAGES = 6;
const MAX_FIGURE_CANDIDATES = 12;
/** Heavy multi-page vision + reasoning call: give strong models enough time (client callable timeout). */
const WORKSHEET_AI_TIMEOUT_MS = 170_000;

/**
 * Worksheet conversion is a complex document-understanding task (multi-column layouts, tables,
 * figures, answer keys). It MUST start from the strongest reasoning models in the project chain
 * (never from whichever fast Flash-Lite model last succeeded for handwriting OCR!).
 */
const WORKSHEET_MODEL_CHAIN = [
  'gemini-4-hydrogen',
  'gemini-3.8-flash',
  'gemini-3.6-flash',
  'gemini-3-flash-preview',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-2.5-flash',
  'gemma-4-31b-it',
  'gemma-4-26b-a4b-it',
];

const VALID_KINDS = new Set<DraftItemKind>([
  'section-header',
  'text',
  'embed',
  'image',
  'data-table',
  'graph',
  'multiple-choice',
  'true-false',
  'cloze-drag',
  'open-response',
]);

function makeAiDraftId(kind: string, idx: number): string {
  return `ai-${kind}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
}

interface FigureCandidate {
  pageNumber: number;
  source: 'raster' | 'vector' | 'docx';
  /** Full-quality image inserted onto the worksheet page */
  dataUrl: string;
  width: number;
  height: number;
  /** Approximate position on the page (0..100%) */
  yPct: number;
  xPct: number;
  /** Small JPEG thumbnail sent to Gemini so it can SEE each candidate and decide */
  aiThumbB64: string;
}

function mulMat6(a: number[], b: number[]): number[] {
  return [
    a[0] * b[0] + a[2] * b[1],
    a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3],
    a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4],
    a[1] * b[4] + a[3] * b[5] + a[5],
  ];
}

function applyMat6(m: number[], x: number, y: number): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

interface PxBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

function boxFromLocalRect(full: number[], x0: number, y0: number, x1: number, y1: number): PxBox {
  const pts = [
    applyMat6(full, x0, y0),
    applyMat6(full, x1, y0),
    applyMat6(full, x0, y1),
    applyMat6(full, x1, y1),
  ];
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

function boxesNear(a: PxBox, b: PxBox, gap: number): boolean {
  return a.x0 - gap <= b.x1 && b.x0 - gap <= a.x1 && a.y0 - gap <= b.y1 && b.y0 - gap <= a.y1;
}

function unionBox(a: PxBox, b: PxBox): PxBox {
  return {
    x0: Math.min(a.x0, b.x0),
    y0: Math.min(a.y0, b.y0),
    x1: Math.max(a.x1, b.x1),
    y1: Math.max(a.y1, b.y1),
  };
}

function overlapRatio(a: PxBox, b: PxBox): number {
  const ix = Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0));
  const iy = Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
  const inter = ix * iy;
  const areaA = Math.max(1, (a.x1 - a.x0) * (a.y1 - a.y0));
  return inter / areaA;
}

/** Greedy union-merge of nearby drawing boxes into figure clusters (O(n²), capped). */
function clusterBoxes(boxes: PxBox[], gap: number): Array<{ box: PxBox; count: number }> {
  const clusters: Array<{ box: PxBox; count: number }> = boxes.map((b) => ({ box: { ...b }, count: 1 }));
  let merged = true;
  let guard = 0;
  while (merged && guard < 30) {
    merged = false;
    guard++;
    for (let i = 0; i < clusters.length; i++) {
      for (let j = i + 1; j < clusters.length; j++) {
        if (boxesNear(clusters[i].box, clusters[j].box, gap)) {
          clusters[i] = {
            box: unionBox(clusters[i].box, clusters[j].box),
            count: clusters[i].count + clusters[j].count,
          };
          clusters.splice(j, 1);
          j--;
          merged = true;
        }
      }
    }
  }
  return clusters;
}

function canvasRegionToJpeg(
  src: HTMLCanvasElement,
  box: PxBox,
  maxSide: number,
  quality: number
): { dataUrl: string; width: number; height: number } | null {
  const sx = Math.max(0, Math.floor(box.x0));
  const sy = Math.max(0, Math.floor(box.y0));
  const sw = Math.min(src.width - sx, Math.ceil(box.x1 - box.x0));
  const sh = Math.min(src.height - sy, Math.ceil(box.y1 - box.y0));
  if (sw < 8 || sh < 8) return null;
  const k = Math.min(1, maxSide / Math.max(sw, sh));
  const w = Math.max(8, Math.round(sw * k));
  const h = Math.max(8, Math.round(sh * k));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { alpha: false });
  if (!ctx) return null;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, sx, sy, sw, sh, 0, 0, w, h);
  const dataUrl = c.toDataURL('image/jpeg', quality);
  c.width = 1;
  c.height = 1;
  return { dataUrl, width: w, height: h };
}

function dataUrlToThumbB64(dataUrl: string, maxSide = 420): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const k = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(8, Math.round(img.naturalWidth * k));
        const h = Math.max(8, Math.round(img.naturalHeight * k));
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d', { alpha: false });
        if (!ctx) return resolve('');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const out = c.toDataURL('image/jpeg', 0.82).split(',')[1] || '';
        c.width = 1;
        c.height = 1;
        resolve(out);
      } catch {
        resolve('');
      }
    };
    img.onerror = () => resolve('');
    img.src = dataUrl;
  });
}

function pdfImageObjToDataUrl(imgObj: any): { dataUrl: string; width: number; height: number } | null {
  if (!imgObj) return null;
  try {
    if (imgObj.bitmap && imgObj.bitmap.width > 0 && imgObj.bitmap.height > 0) {
      const w = imgObj.bitmap.width;
      const h = imgObj.bitmap.height;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      if (!ctx) return null;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(imgObj.bitmap, 0, 0);
      const dataUrl = c.toDataURL('image/png');
      c.width = 1;
      c.height = 1;
      return { dataUrl, width: w, height: h };
    }
    if (imgObj.data && imgObj.width > 0 && imgObj.height > 0) {
      const w = imgObj.width;
      const h = imgObj.height;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      if (!ctx) return null;
      const imageData = ctx.createImageData(w, h);
      const src: Uint8Array | Uint8ClampedArray = imgObj.data;
      const dst = imageData.data;
      const pxCount = w * h;
      if (src.length === pxCount * 4) {
        dst.set(src);
      } else if (src.length === pxCount * 3) {
        for (let p = 0, si = 0, di = 0; p < pxCount; p++, si += 3, di += 4) {
          dst[di] = src[si];
          dst[di + 1] = src[si + 1];
          dst[di + 2] = src[si + 2];
          dst[di + 3] = 255;
        }
      } else if (src.length === pxCount) {
        for (let p = 0, di = 0; p < pxCount; p++, di += 4) {
          const v = src[p];
          dst[di] = v;
          dst[di + 1] = v;
          dst[di + 2] = v;
          dst[di + 3] = 255;
        }
      } else {
        return null;
      }
      ctx.putImageData(imageData, 0, 0);
      const dataUrl = c.toDataURL('image/png');
      c.width = 1;
      c.height = 1;
      return { dataUrl, width: w, height: h };
    }
  } catch {
    return null;
  }
  return null;
}

interface PageTextItemPx {
  str: string;
  box: PxBox;
}

/** Exact table shape measured from the PDF's own border lines (used as a hint AND to repair AI tables). */
interface TableGridHint {
  pageNumber: number;
  xPct: number;
  yPct: number;
  cols: number;
  /** Rows below the header row (incl. reference rows like "0 | 0 | -" and footer rows like "Μέση τιμή") */
  dataRows: number;
}

function distinctSorted(vals: number[], tol: number): number[] {
  const s = [...vals].sort((a, b) => a - b);
  const out: number[] = [];
  for (const v of s) {
    if (out.length === 0 || v - out[out.length - 1] > tol) out.push(v);
  }
  return out;
}

/**
 * Detects bordered tables from thin painted line segments (Word/LibreOffice export cell borders as
 * hairline rectangles). Counts real cells per row band, ignores merged title rows ("ΠΙΝΑΚΑΣ Α"), and
 * returns column count + number of data rows below the header.
 */
function detectTableGrids(
  painted: PxBox[],
  scale: number
): Array<{ box: PxBox; cols: number; dataRows: number }> {
  const thin = 2.6 * scale;
  const hLines = painted.filter((b) => b.y1 - b.y0 <= thin && b.x1 - b.x0 >= 12 * scale);
  const vLines = painted.filter((b) => b.x1 - b.x0 <= thin && b.y1 - b.y0 >= 6 * scale);
  if (hLines.length < 3 || vLines.length < 2) return [];
  const hSet = new Set(hLines);
  const groups: Array<{ box: PxBox; items: PxBox[] }> = [...hLines, ...vLines].map((b) => ({
    box: { ...b },
    items: [b],
  }));
  const gap = 3 * scale;
  let merged = true;
  let guard = 0;
  while (merged && guard < 40) {
    merged = false;
    guard++;
    for (let i = 0; i < groups.length; i++) {
      for (let j = i + 1; j < groups.length; j++) {
        if (boxesNear(groups[i].box, groups[j].box, gap)) {
          groups[i] = {
            box: unionBox(groups[i].box, groups[j].box),
            items: groups[i].items.concat(groups[j].items),
          };
          groups.splice(j, 1);
          j--;
          merged = true;
        }
      }
    }
  }

  const tol = 2.5 * scale;
  const out: Array<{ box: PxBox; cols: number; dataRows: number }> = [];
  for (const g of groups) {
    const gh = g.items.filter((b) => hSet.has(b));
    const gv = g.items.filter((b) => !hSet.has(b));
    if (gh.length < 3 || gv.length < 2) continue;
    const ys = distinctSorted(gh.map((b) => (b.y0 + b.y1) / 2), tol);
    const cellsPerRow: number[] = [];
    for (let i = 0; i + 1 < ys.length; i++) {
      if (ys[i + 1] - ys[i] < 4 * scale) continue;
      const mid = (ys[i] + ys[i + 1]) / 2;
      const xs = distinctSorted(
        gv.filter((b) => b.y0 <= mid && b.y1 >= mid).map((b) => (b.x0 + b.x1) / 2),
        tol
      );
      cellsPerRow.push(Math.max(0, xs.length - 1));
    }
    const multi = cellsPerRow.filter((c) => c >= 2);
    if (multi.length < 2) continue;
    // First multi-cell row = header; the rest are data/footer rows
    out.push({ box: g.box, cols: Math.max(...multi), dataRows: multi.length - 1 });
  }
  return out.sort((a, b) => a.box.y0 - b.box.y0 || a.box.x0 - b.box.x0);
}

/**
 * Renders each PDF page at high resolution for Gemini Vision AND deterministically extracts:
 *  - the exact machine text layer (so the model never mis-reads Greek characters / numbers),
 *  - figure candidates: embedded raster images (clean pixels from `page.objs`) and
 *    vector drawings (circuits, apparatus) clustered from `constructPath` operators.
 */
async function analyzePdfForAiVision(file: File): Promise<{
  pageImagesBase64: string[];
  pageTextLayers: string[];
  figures: FigureCandidate[];
  tableGrids: TableGridHint[];
  pageCount: number;
  extractedLinks: string[];
}> {
  const pdfjsLib = await import('pdfjs-dist');
  if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url
    ).toString();
  }

  const buf = await file.arrayBuffer();
  const pdfDoc = await pdfjsLib.getDocument({ data: buf }).promise;
  const totalPages = pdfDoc.numPages;
  const pagesToRender = Math.min(totalPages, MAX_AI_PDF_PAGES);
  const pageImagesBase64: string[] = [];
  const pageTextLayers: string[] = [];
  const figures: FigureCandidate[] = [];
  const tableGrids: TableGridHint[] = [];
  const linkSet = new Set<string>();
  const OPS = pdfjsLib.OPS;
  const PAINT_OPS = new Set<number>([
    OPS.stroke,
    OPS.closeStroke,
    OPS.fill,
    OPS.eoFill,
    OPS.fillStroke,
    OPS.eoFillStroke,
    OPS.closeFillStroke,
    OPS.closeEOFillStroke,
  ]);

  for (let pNum = 1; pNum <= pagesToRender; pNum++) {
    const page = await pdfDoc.getPage(pNum);
    try {
      const annots = await page.getAnnotations();
      for (const an of annots) {
        if (an?.url && typeof an.url === 'string' && /^https?:\/\//i.test(an.url)) {
          linkSet.add(an.url.trim());
        }
      }
    } catch {
      // ignore
    }

    // High-resolution render: dense A4 worksheets need ~1400px width for crisp table grids & small labels
    const unscaled = page.getViewport({ scale: 1 });
    const scale = Math.min(2.4, Math.max(1.2, 1400 / Math.max(1, unscaled.width)));
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d', { alpha: false })!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport }).promise;
    const vpMat = viewport.transform as number[];
    const pageArea = canvas.width * canvas.height;

    // 1. Exact text layer (grouped into visual lines; '┆' marks wide gaps = columns / side-by-side layout)
    const textItemsPx: PageTextItemPx[] = [];
    try {
      const tc = await page.getTextContent();
      for (const it of tc.items as any[]) {
        if (!it || typeof it.str !== 'string' || !it.str.trim()) continue;
        const t = it.transform as number[];
        const [bx, by] = applyMat6(vpMat, t[4], t[5]);
        const wPx = Math.max(2, (it.width || 0) * scale);
        const hPx = Math.max(4, (it.height || Math.abs(t[3]) || 10) * scale);
        textItemsPx.push({ str: it.str, box: { x0: bx, y0: by - hPx, x1: bx + wPx, y1: by } });
      }
    } catch {
      // ignore
    }
    const sortedText = [...textItemsPx].sort((a, b) => a.box.y1 - b.box.y1 || a.box.x0 - b.box.x0);
    const lines: PageTextItemPx[][] = [];
    for (const it of sortedText) {
      const last = lines[lines.length - 1];
      const lineH = Math.max(6, it.box.y1 - it.box.y0);
      if (last && Math.abs(last[0].box.y1 - it.box.y1) <= lineH * 0.45) {
        last.push(it);
      } else {
        lines.push([it]);
      }
    }
    const lineStrings = lines.map((ln) => {
      const row = [...ln].sort((a, b) => a.box.x0 - b.box.x0);
      let out = '';
      let prevX1 = -1;
      for (const it of row) {
        const charW = Math.max(3, (it.box.x1 - it.box.x0) / Math.max(1, it.str.length));
        if (prevX1 >= 0) {
          const gap = it.box.x0 - prevX1;
          out += gap > charW * 3.2 ? ' ┆ ' : gap > charW * 0.25 ? ' ' : '';
        }
        out += it.str;
        prevX1 = it.box.x1;
      }
      return out.replace(/\s{2,}/g, ' ').trim();
    });
    pageTextLayers.push(lineStrings.filter(Boolean).join('\n'));

    // 2. Figure candidates from operator list (CTM tracked incl. Form XObjects)
    try {
      const opList = await page.getOperatorList();
      let ctm = [1, 0, 0, 1, 0, 0];
      const stack: number[][] = [];
      const pathBoxes: PxBox[] = [];
      const rasterHits: Array<{ box: PxBox; objName: string }> = [];

      for (let k = 0; k < opList.fnArray.length; k++) {
        const fn = opList.fnArray[k];
        const args = opList.argsArray[k] as any;
        if (fn === OPS.save) {
          stack.push([...ctm]);
        } else if (fn === OPS.restore) {
          ctm = stack.pop() || [1, 0, 0, 1, 0, 0];
        } else if (fn === OPS.transform && Array.isArray(args) && args.length >= 6) {
          ctm = mulMat6(ctm, args as number[]);
        } else if (fn === OPS.paintFormXObjectBegin) {
          stack.push([...ctm]);
          const m = args?.[0];
          if (m && m.length === 6) ctm = mulMat6(ctm, Array.from(m as ArrayLike<number>));
        } else if (fn === OPS.paintFormXObjectEnd) {
          ctm = stack.pop() || [1, 0, 0, 1, 0, 0];
        } else if (fn === OPS.constructPath) {
          // Only PAINTED paths are real drawings — skip clip regions (constructPath → clip/eoClip → endPath)
          if (!PAINT_OPS.has(opList.fnArray[k + 1])) continue;
          const mm = args?.[2];
          if (mm && mm.length >= 4) {
            const [mx0, my0, mx1, my1] = Array.from(mm as ArrayLike<number>);
            if ([mx0, my0, mx1, my1].every((v) => Number.isFinite(v))) {
              const b = boxFromLocalRect(mulMat6(vpMat, ctm), mx0, my0, mx1, my1);
              const bw = b.x1 - b.x0;
              const bh = b.y1 - b.y0;
              // Skip full-page frames / page-wide decorative bars
              if (!(bw > canvas.width * 0.85 && bh > canvas.height * 0.5) && pathBoxes.length < 3500) {
                pathBoxes.push(b);
              }
            }
          }
        } else if (
          (fn === OPS.paintImageXObject || fn === OPS.paintImageXObjectRepeat) &&
          Array.isArray(args) &&
          typeof args[0] === 'string'
        ) {
          const b = boxFromLocalRect(mulMat6(vpMat, ctm), 0, 0, 1, 1);
          rasterHits.push({ box: b, objName: args[0] });
        }
      }

      // 2.0 Deterministic table grids from thin painted border lines (exact column / row counts!)
      const pageGrids = detectTableGrids(pathBoxes, scale);
      for (const g of pageGrids) {
        tableGrids.push({
          pageNumber: pNum,
          xPct: Math.round((g.box.x0 / canvas.width) * 100),
          yPct: Math.round((g.box.y0 / canvas.height) * 100),
          cols: g.cols,
          dataRows: g.dataRows,
        });
      }
      const insideAnyGrid = (b: PxBox) =>
        pageGrids.some(
          (g) => b.x0 >= g.box.x0 - 3 && b.x1 <= g.box.x1 + 3 && b.y0 >= g.box.y0 - 3 && b.y1 <= g.box.y1 + 3
        );

      const pageFigures: FigureCandidate[] = [];
      const takenBoxes: PxBox[] = [...pageGrids.map((g) => g.box)];

      // 2a. Embedded raster images (photos, scanned diagrams, i–V graphs exported as pictures)
      const seenObj = new Set<string>();
      for (const hit of rasterHits) {
        const bw = hit.box.x1 - hit.box.x0;
        const bh = hit.box.y1 - hit.box.y0;
        if (bw < 60 || bh < 45) continue;
        if ((bw * bh) / pageArea > 0.6) continue; // full-page scan/background
        if (seenObj.has(hit.objName)) continue;
        seenObj.add(hit.objName);
        let rawObj: any = null;
        try {
          rawObj = page.objs.has(hit.objName)
            ? page.objs.get(hit.objName)
            : page.commonObjs.has(hit.objName)
            ? page.commonObjs.get(hit.objName)
            : null;
        } catch {
          rawObj = null;
        }
        const clean =
          pdfImageObjToDataUrl(rawObj) ||
          canvasRegionToJpeg(canvas, hit.box, 1400, 0.92);
        if (!clean) continue;
        takenBoxes.push(hit.box);
        pageFigures.push({
          pageNumber: pNum,
          source: 'raster',
          dataUrl: clean.dataUrl,
          width: clean.width,
          height: clean.height,
          xPct: Math.round((hit.box.x0 / canvas.width) * 100),
          yPct: Math.round((hit.box.y0 / canvas.height) * 100),
          aiThumbB64: '',
        });
      }

      // 2b. Vector drawings (Word/LibreOffice circuits, apparatus sketches drawn with lines)
      const drawingBoxes = pathBoxes.filter((b) => !insideAnyGrid(b));
      if (drawingBoxes.length > 0) {
        const clusters = clusterBoxes(drawingBoxes, Math.max(8, scale * 6));
        for (const cl of clusters) {
          let box = cl.box;
          const bw = box.x1 - box.x0;
          const bh = box.y1 - box.y0;
          if (bw < 70 || bh < 50) continue;
          if ((bw * bh) / pageArea > 0.55) continue;
          if (cl.count < 8) continue; // single frames, answer boxes, underlines, highlight bars
          if (takenBoxes.some((tb) => overlapRatio(box, tb) > 0.6)) continue;

          // Text inside the cluster: tables & labeled millimeter grids carry lots of text — real diagrams only short labels
          const insideChars = textItemsPx
            .filter((t) => {
              const cx = (t.box.x0 + t.box.x1) / 2;
              const cy = (t.box.y0 + t.box.y1) / 2;
              return cx >= box.x0 && cx <= box.x1 && cy >= box.y0 && cy <= box.y1;
            })
            .reduce((acc, t) => acc + t.str.trim().length, 0);
          if (insideChars > 70) continue;

          // Expand to include short nearby labels (e.g. "R", "V", "+", "τροφοδοτικό")
          const pad = Math.max(14, scale * 9);
          for (const t of textItemsPx) {
            const s = t.str.trim();
            if (!s || s.length > 14) continue;
            if (boxesNear(box, t.box, pad)) box = unionBox(box, t.box);
          }
          const padded: PxBox = {
            x0: Math.max(0, box.x0 - 8),
            y0: Math.max(0, box.y0 - 8),
            x1: Math.min(canvas.width, box.x1 + 8),
            y1: Math.min(canvas.height, box.y1 + 8),
          };
          const crop = canvasRegionToJpeg(canvas, padded, 1400, 0.92);
          if (!crop) continue;
          takenBoxes.push(padded);
          pageFigures.push({
            pageNumber: pNum,
            source: 'vector',
            dataUrl: crop.dataUrl,
            width: crop.width,
            height: crop.height,
            xPct: Math.round((padded.x0 / canvas.width) * 100),
            yPct: Math.round((padded.y0 / canvas.height) * 100),
            aiThumbB64: '',
          });
        }
      }

      pageFigures.sort((a, b) => a.yPct - b.yPct || a.xPct - b.xPct);
      figures.push(...pageFigures.slice(0, 6));
    } catch {
      // ignore operator-list extraction errors on exotic PDFs
    }

    const dataUrl = canvas.toDataURL('image/jpeg', pagesToRender >= 5 ? 0.78 : 0.85);
    const b64 = dataUrl.split(',')[1] || '';
    if (b64) pageImagesBase64.push(b64);
    canvas.width = 1;
    canvas.height = 1;
    try {
      page.cleanup();
    } catch {
      // ignore
    }
  }

  return {
    pageImagesBase64,
    pageTextLayers,
    figures: figures.slice(0, MAX_FIGURE_CANDIDATES),
    tableGrids,
    pageCount: totalPages,
    extractedLinks: Array.from(linkSet),
  };
}

function buildWorksheetAiSystemPrompt(
  locale: 'el' | 'en',
  extractedLinks: string[],
  figures: FigureCandidate[],
  sourceType: 'pdf' | 'docx',
  chunkNote = '',
  figureIndexOffset = 0
): string {
  const linksHint =
    extractedLinks.length > 0
      ? `\nExact clickable URLs found in the document:\n${extractedLinks.map((u) => `- ${u}`).join('\n')}\n`
      : '';
  const figuresHint =
    figures.length > 0
      ? `\nFIGURE CANDIDATES (each is also attached below as its own labeled image "FIGURE CANDIDATE n"):\n${figures
          .map(
            (f, idx) =>
              `- figureIndex ${idx + figureIndexOffset}: ${sourceType === 'pdf' ? `PDF page ${f.pageNumber}, at ~${f.xPct}% from left / ${f.yPct}% from top` : `inline marker [FIGURE ${idx + figureIndexOffset}] in the text`}`
          )
          .join('\n')}\n`
      : '';

  const inputDescription =
    sourceType === 'pdf'
      ? `INPUTS YOU RECEIVE:
(a) One high-resolution image per PDF page ("--- PDF PAGE n ---") — use it for LAYOUT: columns, table grid lines, which figure belongs to which step.
(b) The exact machine TEXT LAYER of each page ("--- TEXT LAYER PAGE n ---"). COPY all wording, Greek characters, numbers and units from the text layer — never re-type them from the image. "┆" marks a wide horizontal gap (table cell boundary or a side-by-side column). It may end with "DETECTED TABLE GRIDS": exact table shapes measured from the PDF border lines — these counts are ground truth.
(c) FIGURE CANDIDATE images automatically cut out of the PDF.${chunkNote ? `\n\n${chunkNote}` : ''}`
      : `INPUTS YOU RECEIVE:
(a) The structured text of a Word (.docx) worksheet, with tables marked [TABLE] ... [/TABLE] and inline images marked [FIGURE n].
(b) FIGURE CANDIDATE images (the real embedded Word pictures).`;

  return `You are an expert Greek/English Physics, Science & STEM teacher converting an existing school worksheet into structured ExplainBoards interactive worksheet blocks.

${inputDescription}

Return ONLY a valid JSON object matching this exact schema:
{
  "title": "Clean worksheet title",
  "items": [
    {
      "kind": "section-header" | "text" | "embed" | "image" | "data-table" | "graph" | "multiple-choice" | "true-false" | "cloze-drag" | "open-response",
      "pageNumber": 1,
      "included": true,
      "title": "Short clean label",
      "bodyText": "Full clean prompt, instructions, or statement (merge wrapped lines into natural sentences!)",
      "embedUrl": "Full https:// URL (ONLY when kind === 'embed')",
      "figureIndex": 0,
      "options": ["Option A", "Option B", "Option C"],
      "correctOptionIdx": 0,
      "correctBoolean": true,
      "clozeTemplate": "Sentence with [correct word] inside square brackets for each blank",
      "tableColumns": ["Column 1 header", "Column 2 header", "..."],
      "tableRows": [["cell00", "cell01", "..."]],
      "tableLockedCols": [true, true, false],
      "graphXLabel": "X axis label with unit",
      "graphYLabel": "Y axis label with unit",
      "graphXMax": 140,
      "graphYMax": 14,
      "graphXColIdx": 1,
      "graphYColIdx": 0,
      "linkToPreviousTable": true
    }
  ]
}

WORK IN TWO MENTAL PASSES before writing JSON:
PASS 1 — Inventory: for every page list (to yourself) every heading, every numbered step, every table (count its columns from the vertical grid lines in the image), every empty graph grid, every figure, every question and every answer space. Pages often use a TWO-COLUMN layout (instructions on the left, circuit + table on the right): follow the numbered steps in order and attach each table/figure to the step that mentions it (e.g. "πίνακα Α", "διπλανό κύκλωμα").
PASS 2 — Emit items in natural reading order, nothing skipped.

STRICT RULES:
1. Preserve the exact pedagogical language (${locale === 'el' ? 'Greek' : 'English'}); keep numbers, units and symbols exact (Δl, ΔL, F, k, I, V, R, Ω, mA, N/m, kg).
2. NEVER omit ANY problem narrative, introductory story/scenario (e.g. "Ο Βασίλης χάρισε...", "Ο Βασίλης και ο Κώστας είναι 2 αδέρφια..."), numbered experimental steps, simulation setup instructions, theory definitions/formulas, or ANY student question. Every introductory story/scenario paragraph MUST be emitted verbatim as a "text" item placed RIGHT BEFORE the first question that refers to it (never jump straight to a question like "Ποιο από τα δύο..." or "Σε ποια επιφάνεια..." without first emitting the story that introduces the two objects!). Group consecutive procedure steps of the same part into one multi-line "text" block placed right before its table/simulation.
3. EXCLUDE ONLY paper-admin lines ("Ονοματεπώνυμο", "Ημερομηνία", "Τμήμα", running headers/footers like "... | σελ. 2", decorative cover pages).
4. Every PhET / YouTube / GeoGebra link → ONE "embed" item with the exact full URL (no duplicates).
5. Questions → best interactive block:
   - YES/NO ("ΝΑΙ – ΟΧΙ") or True/False → "true-false" with the physically correct "correctBoolean". If the same question also asks to justify ("Να δικαιολογήσεις"), ALSO emit an "open-response" for the justification.
   - Multiple choice (α, β, γ, δ) → "multiple-choice" with ALL options verbatim and the physically correct "correctOptionIdx". Reason carefully: on an i–V graph with i on the vertical axis the slope is 1/R, so the steeper line has the SMALLER resistance.
   - Sentence/formula blanks ("_____", "……", "k = …… N/m") → "cloze-drag" with every blank replaced by "[correct answer]".
   - Open questions with answer lines, "Συμπεράσματα", calculations, "Σχεδίασε το κύκλωμα" → "open-response" with the exact question text.
6. TABLES (most important — do not lose columns!):
   - The number of columns = number of cells in the header row as seen in the image. A header cell that wraps onto 2–3 lines (e.g. "Ένδειξη βολτόμετρου (V) (Volt)") is ONE column — join its lines into one clean header like "Τάση V (Volt)".
   - Include EVERY column, especially empty student columns, and the ratio column (e.g. "R = V/I (Ω)", "F/ΔL (N/m)").
   - Every row must have exactly the same number of cells as "tableColumns". Keep the given reference rows (e.g. 0 | 0 | -) and add one row per empty printed row.
   - "tableLockedCols": true = values given by the worksheet, false = the student fills it in. For student columns fill in physically correct expected values when they can be computed (hidden answer key); otherwise leave "".
   - A footer row like "Μέση τιμή της αντίστασης R:" becomes the last row with the label in the first cell.
   - When a DETECTED TABLE GRID is listed for that page, the table MUST have exactly that many columns and exactly that many rows in "tableRows" (header excluded). Blank printed rows become rows of "" (or the computed answer key). A separate empty box next to a table (e.g. "Σχέδιο του κυκλώματος") is NOT a column — it is an "open-response".
   - Always set "pageNumber" (1-based PDF page) on EVERY item.
7. GRAPHS: every empty millimeter grid / axis system → "graph" item. Use the axis titles printed on the grid as graphXLabel/graphYLabel and the largest printed axis numbers as graphXMax/graphYMax (e.g. Ένταση ρεύματος I (mA) up to 140, Τάση V (Volt) up to 14). If it plots a preceding table, set "linkToPreviousTable": true and graphXColIdx/graphYColIdx to the 0-based table columns matching the HORIZONTAL and VERTICAL axis quantities. Never emit the grid itself as an "image".
8. FIGURES ("image"): Look at every FIGURE CANDIDATE.${
  sourceType === 'docx'
    ? ` For Word (.docx) worksheets, EVERY embedded [FIGURE n] (including problem illustrations, clipart such as glasses, cups, toy cars, apparatus, photos, diagrams) is real pedagogical content — MUST emit an "image" item using its "figureIndex", placed right after the introductory "text" (or right before the question) that belongs to it. Do NOT skip problem illustrations as decorations!`
    : ` Emit an "image" item ONLY for real content figures (circuit diagrams, apparatus, photos, illustrations, graphs with drawn lines/curves like the i–V lines (1),(2)), using only "figureIndex". Skip candidates that are empty grids, empty answer boxes, tables, logos or page-border decorations. Place each figure right after the introductory "text" or right before the step/question that refers to it, always on the SAME PDF page.`
}
9. Emit "section-header" items for the real headings (title, Θεωρητικές επισημάνσεις, Πειραματική διαδικασία, Εργασίες για το σπίτι, Ερωτήσεις, Άσκηση …).
10. Return ONLY raw JSON — no markdown fences, no commentary.${linksHint}${figuresHint}`;
}

function buildAiWorksheetGenerationConfig(model: string): Record<string, unknown> {
  const base: Record<string, unknown> = {
    responseMimeType: 'application/json',
    // Full-page documents need HIGH media resolution, otherwise thin table grid lines & small labels disappear
    mediaResolution: 'MEDIA_RESOLUTION_HIGH',
    maxOutputTokens: 32768,
  };
  if (model.startsWith('gemini-4')) {
    return { ...base, thinkingConfig: { thinkingLevel: 'medium' } };
  }
  if (model.includes('lite')) {
    // Flash Lite models reject `thinkingConfig` with HTTP 400
    return base;
  }
  // Layout + answer-key reasoning needs real thinking (thinkingBudget: 0 produced dropped columns & wrong keys)
  return { ...base, thinkingConfig: { thinkingBudget: 4096 } };
}

async function invokeGeminiJsonCascade(
  parts: unknown[],
  sharedOpId?: string
): Promise<{ text: string; model: string }> {
  const opId = sharedOpId || beginLogicalGeminiOperation('worksheet_import');
  const byokKey = readStoredUserByokGeminiKey();
  const contents = [{ role: 'user', parts }];

  let lastError = 'Αδυναμία επικοινωνίας με το Gemini AI.';
  const triedStatuses: string[] = [];

  for (const model of WORKSHEET_MODEL_CHAIN) {
    const generationConfig = buildAiWorksheetGenerationConfig(model);

    if (byokKey) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(byokKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contents, generationConfig }),
            signal: AbortSignal.timeout(WORKSHEET_AI_TIMEOUT_MS),
          }
        );
        if (res.ok) {
          const data = await res.json();
          const txt = (data?.candidates?.[0]?.content?.parts || [])
            .filter((p: any) => typeof p?.text === 'string' && !p.thought)
            .map((p: any) => p.text)
            .join('')
            .trim();
          if (txt) return { text: txt, model };
          triedStatuses.push(`${model}:empty`);
        } else {
          triedStatuses.push(`${model}:${res.status}`);
          if (res.status === 429) lastError = 'Εξαντλήθηκε προσωρινά το όριο κλήσεων Gemini (429).';
        }
      } catch {
        triedStatuses.push(`${model}:net`);
      }
      continue;
    }

    const proxyRes = await callGeminiViaCloudProxy({
      model,
      contents,
      generationConfig,
      feature: 'worksheet_import',
      operationId: opId,
      timeoutMs: WORKSHEET_AI_TIMEOUT_MS,
    });

    if (proxyRes.ok && proxyRes.rawText) {
      return { text: proxyRes.rawText.trim(), model };
    }
    triedStatuses.push(`${model}:${proxyRes.status || 'err'}`);
    if (proxyRes.status === 401) {
      throw new Error('Συνδέσου στον λογαριασμό σου για να χρησιμοποιήσεις την Έξυπνη Εισαγωγή (Gemini AI).');
    }
    if (proxyRes.quotaError === 'ai_daily' || proxyRes.quotaError === 'ai_weekly') {
      throw new Error('Έφτασες το όριο AI κλήσεων του πλάνου σου — δοκίμασε τη λειτουργία «⚡ Χωρίς AI».');
    }
    if (proxyRes.error) lastError = proxyRes.error;
  }

  throw new Error(
    triedStatuses.length > 0 ? `${lastError} (${triedStatuses.slice(0, 4).join(', ')})` : lastError
  );
}

function parseAiJsonResponse(rawText: string): any {
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    // Tolerate leading/trailing prose around the JSON object
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) return JSON.parse(cleaned.slice(start, end + 1));
    throw new Error('Το Gemini AI επέστρεψε μη έγκυρο JSON. Ξαναδοκίμασε.');
  }
}

/**
 * Smart Gemini AI worksheet converter: accepts `.pdf` (including scanned PDFs!) or `.docx`
 * and outputs the exact same `WorksheetDraftItem[]` consumed by `WorksheetImportPreviewModal`
 * & `worksheetNotebookBuilder` (100% existing ExplainBoards worksheet blocks).
 */
export async function convertWorksheetWithGeminiAi(
  file: File,
  locale: 'el' | 'en' = 'el'
): Promise<{ rawDoc: RawWorksheetDocument; drafts: WorksheetDraftItem[] }> {
  const lower = file.name.toLowerCase();
  const isDocx = lower.endsWith('.docx');

  let pageCount = 1;
  let extractedLinks: string[] = [];
  let figures: FigureCandidate[] = [];
  let tableGrids: TableGridHint[] = [];
  const warnings: string[] = [];
  /** One Gemini request per chunk (DOCX = 1 chunk, PDF = up to 2 pages per chunk) */
  const callPlans: unknown[][] = [];

  if (isDocx) {
    const docxRaw = await readDocxWorksheetDocument(file);
    pageCount = docxRaw.pageCount;
    const textSummaryLines: string[] = [];
    for (const n of docxRaw.nodes) {
      if (n.urls) extractedLinks.push(...n.urls);
      if (n.kind === 'image' && n.imageDataUrl) {
        if (figures.length < MAX_FIGURE_CANDIDATES) {
          const figIdx = figures.length;
          figures.push({
            pageNumber: n.pageIndex + 1,
            source: 'docx',
            dataUrl: n.imageDataUrl,
            width: n.imageWidth || 480,
            height: n.imageHeight || 320,
            xPct: 50,
            yPct: 50,
            aiThumbB64: '',
          });
          textSummaryLines.push(`[FIGURE ${figIdx}]`);
        }
      } else if (n.kind === 'table' && n.tableRows) {
        textSummaryLines.push('[TABLE]');
        n.tableRows.forEach((r) => textSummaryLines.push(`| ${r.join(' | ')} |`));
        textSummaryLines.push('[/TABLE]');
      } else if (n.text) {
        textSummaryLines.push(n.kind === 'heading' ? `## ${n.text}` : n.text);
      }
    }
    extractedLinks = Array.from(new Set(extractedLinks));
    for (const f of figures) f.aiThumbB64 = await dataUrlToThumbB64(f.dataUrl);
    const docParts: unknown[] = [];
    docParts.push({ text: buildWorksheetAiSystemPrompt(locale, extractedLinks, figures, 'docx') });
    docParts.push({
      text: `WORKSHEET CONTENT (.docx):\n${textSummaryLines.join('\n').slice(0, 40_000)}`,
    });
    figures.forEach((f, idx) => {
      if (!f.aiThumbB64) return;
      docParts.push({ text: `--- FIGURE CANDIDATE ${idx} ---` });
      docParts.push({ inlineData: { mimeType: 'image/jpeg', data: f.aiThumbB64 } });
    });
    callPlans.push(docParts);
  } else {
    const analyzed = await analyzePdfForAiVision(file);
    pageCount = analyzed.pageCount;
    extractedLinks = analyzed.extractedLinks;
    figures = analyzed.figures;
    tableGrids = analyzed.tableGrids;
    if (pageCount > MAX_AI_PDF_PAGES) {
      warnings.push(
        `Με το AI αναλύθηκαν οι πρώτες ${MAX_AI_PDF_PAGES} από ${pageCount} σελίδες για ταχύτητα.`
      );
    }
    for (const f of figures) f.aiThumbB64 = await dataUrlToThumbB64(f.dataUrl);

    // Long single-shot outputs make models "get lazy" and silently drop the last pages
    // (Q2, Άσκηση, homework…). Convert in focused 2-page chunks and merge in order.
    const renderedPages = analyzed.pageImagesBase64.length;
    const PAGES_PER_CHUNK = 2;
    for (let start = 1; start <= renderedPages; start += PAGES_PER_CHUNK) {
      const end = Math.min(renderedPages, start + PAGES_PER_CHUNK - 1);
      const chunkFigures = figures
        .map((f, gIdx) => ({ f, gIdx }))
        .filter(({ f }) => f.pageNumber >= start && f.pageNumber <= end);
      const figOffset = chunkFigures.length > 0 ? chunkFigures[0].gIdx : 0;
      const chunkNote =
        renderedPages > PAGES_PER_CHUNK
          ? `SCOPE: This request covers ONLY PDF pages ${start}–${end} of ${renderedPages}. Convert EVERYTHING on these pages and nothing from other pages. ${start > 1 ? 'Do not repeat the worksheet title/theory from earlier pages; start directly with the content of this page.' : ''} Use the GLOBAL figureIndex numbers listed.`
          : '';
      const chunkParts: unknown[] = [];
      chunkParts.push({
        text: buildWorksheetAiSystemPrompt(
          locale,
          extractedLinks,
          chunkFigures.map((c) => c.f),
          'pdf',
          chunkNote,
          figOffset
        ),
      });
      for (let pNum = start; pNum <= end; pNum++) {
        chunkParts.push({ text: `--- PDF PAGE ${pNum} ---` });
        chunkParts.push({
          inlineData: { mimeType: 'image/jpeg', data: analyzed.pageImagesBase64[pNum - 1] },
        });
        let layer = (analyzed.pageTextLayers[pNum - 1] || '').slice(0, 9000);
        const pageGrids = tableGrids.filter((g) => g.pageNumber === pNum);
        if (pageGrids.length > 0) {
          layer += `\n\nDETECTED TABLE GRIDS ON PAGE ${pNum} (exact, from PDF border lines):\n${pageGrids
            .map(
              (g, i) =>
                `- Table ${i + 1} at ~${g.yPct}% from top, ~${g.xPct}% from left: ${g.cols} columns, 1 header row + ${g.dataRows} rows below it (including given reference rows and footer rows)`
            )
            .join('\n')}`;
        }
        if (layer.trim()) {
          chunkParts.push({ text: `--- TEXT LAYER PAGE ${pNum} ---\n${layer}` });
        }
      }
      for (const { f, gIdx } of chunkFigures) {
        if (!f.aiThumbB64) continue;
        chunkParts.push({ text: `--- FIGURE CANDIDATE ${gIdx} ---` });
        chunkParts.push({ inlineData: { mimeType: 'image/jpeg', data: f.aiThumbB64 } });
      }
      callPlans.push(chunkParts);
    }
  }

  const opId = beginLogicalGeminiOperation('worksheet_import');
  const chunkResults = await Promise.all(
    callPlans.map(
      (plan, i) =>
        // Stagger parallel chunks slightly so the shared operationId is charged only once server-side
        new Promise<{ text: string; model: string }>((resolve, reject) => {
          window.setTimeout(() => {
            invokeGeminiJsonCascade(plan, opId).then(resolve, reject);
          }, i * 350);
        })
    )
  );
  const usedModels = Array.from(new Set(chunkResults.map((r) => r.model)));
  warnings.push(
    `✨ Μοντέλο AI: ${usedModels.join(', ')}${callPlans.length > 1 ? ` (${callPlans.length} τμήματα σελίδων)` : ''}`
  );
  let parsed: any = null;
  const aiItems: any[] = [];
  for (const r of chunkResults) {
    const p: any = parseAiJsonResponse(r.text);
    if (!parsed && p && !Array.isArray(p) && p.title) parsed = p;
    const items: any[] = Array.isArray(p)
      ? p
      : Array.isArray(p?.items)
      ? p.items
      : Array.isArray(p?.blocks)
      ? p.blocks
      : Array.isArray(p?.elements)
      ? p.elements
      : [];
    aiItems.push(...items);
  }

  const drafts: WorksheetDraftItem[] = [];
  let lastTableDraftId: string | undefined;
  const seenEmbedUrls = new Set<string>();
  const usedFigureIndices = new Set<number>();
  const draftIdToAiPage = new Map<string, number>();

  for (let idx = 0; idx < aiItems.length; idx++) {
    const raw = aiItems[idx];
    if (!raw || typeof raw !== 'object') continue;
    const kind: DraftItemKind = VALID_KINDS.has(raw.kind) ? raw.kind : 'text';
    const id = makeAiDraftId(kind, idx);
    const included = raw.included !== false;
    const aiPageNum = Math.round(Number(raw.pageNumber));
    if (Number.isFinite(aiPageNum) && aiPageNum >= 1) draftIdToAiPage.set(id, aiPageNum);

    if (kind === 'image') {
      const fIdx = Number.isFinite(Number(raw.figureIndex)) ? Math.round(Number(raw.figureIndex)) : -1;
      const fig = fIdx >= 0 && fIdx < figures.length ? figures[fIdx] : null;
      if (fig && !usedFigureIndices.has(fIdx)) {
        usedFigureIndices.add(fIdx);
        drafts.push({
          id,
          kind: 'image',
          pageIndex: fig.pageNumber - 1,
          included,
          title: String(raw.title || `Σχήμα (Σελ. ${fig.pageNumber})`),
          bodyText: '',
          imageDataUrl: fig.dataUrl,
          imageWidth: fig.width,
          imageHeight: fig.height,
        });
      }
      continue;
    }

    if (kind === 'embed') {
      const url = String(raw.embedUrl || raw.url || raw.bodyText || '').trim();
      if (!url || !/^https?:\/\//i.test(url)) continue;
      const norm = url.toLowerCase();
      if (seenEmbedUrls.has(norm)) continue;
      seenEmbedUrls.add(norm);
      const resolved = resolveSmartEmbedUrl(url, locale);
      drafts.push({
        id,
        kind: 'embed',
        pageIndex: 0,
        included,
        title: String(raw.title || resolved.label || 'Προσομοίωση / Βίντεο'),
        bodyText: url,
        embedUrl: url,
        embedProviderLabel: resolved.label || 'Embed',
      });
      continue;
    }

    const rawCols = Array.isArray(raw.tableColumns)
      ? raw.tableColumns
      : Array.isArray(raw.columns)
      ? raw.columns
      : null;
    const rawRows = Array.isArray(raw.tableRows)
      ? raw.tableRows
      : Array.isArray(raw.rows)
      ? raw.rows
      : null;

    if (kind === 'data-table' && rawCols && rawCols.length > 0 && rawRows) {
      // Never silently drop a column: widen to the longest row if the model returned extra cells
      const maxRowLen = rawRows.reduce(
        (m: number, r: any) => Math.max(m, Array.isArray(r) ? r.length : 0),
        0
      );
      const colCount = Math.max(rawCols.length, maxRowLen);
      const cols = Array.from({ length: colCount }, (_, cIdx) =>
        String(rawCols[cIdx] ?? '').trim() || `Στήλη ${cIdx + 1}`
      );
      const safeRows = rawRows.length > 0 ? rawRows : [cols.map(() => '')];
      const rows = safeRows.map((r: any) =>
        cols.map((_: string, cIdx: number) => String(Array.isArray(r) ? r[cIdx] ?? '' : '').trim())
      );
      const lockedCols = cols.map((_: string, cIdx: number) =>
        Array.isArray(raw.tableLockedCols) && cIdx < raw.tableLockedCols.length
          ? Boolean(raw.tableLockedCols[cIdx])
          : cIdx < cols.length - 1
      );
      lastTableDraftId = id;
      drafts.push({
        id,
        kind: 'data-table',
        pageIndex: 0,
        included,
        title: String(raw.title || `Πίνακας (${cols.slice(0, 3).join(' · ')})`).slice(0, 72),
        bodyText: '',
        tableColumns: cols,
        tableRows: rows,
        tableLockedCols: lockedCols,
      });
      continue;
    }
    if (kind === 'data-table') {
      const fallbackTxt = String(raw.bodyText || raw.title || '').trim();
      if (fallbackTxt) {
        drafts.push({ id, kind: 'text', pageIndex: 0, included, title: fallbackTxt.slice(0, 60), bodyText: fallbackTxt });
      }
      continue;
    }

    if (kind === 'graph') {
      drafts.push({
        id,
        kind: 'graph',
        pageIndex: 0,
        included,
        title: String(raw.title || 'Διάγραμμα'),
        bodyText: String(raw.bodyText || raw.title || ''),
        graphXLabel: String(raw.graphXLabel || 'F (N)'),
        graphYLabel: String(raw.graphYLabel || 'ΔL (cm)'),
        graphXMax: Number(raw.graphXMax) > 0 ? Number(raw.graphXMax) : 10,
        graphYMax: Number(raw.graphYMax) > 0 ? Number(raw.graphYMax) : 10,
        graphXColIdx: typeof raw.graphXColIdx === 'number' ? raw.graphXColIdx : undefined,
        graphYColIdx: typeof raw.graphYColIdx === 'number' ? raw.graphYColIdx : undefined,
        linkedTableDraftId: raw.linkToPreviousTable !== false ? lastTableDraftId : undefined,
      });
      continue;
    }

    if (kind === 'multiple-choice') {
      const opts = Array.isArray(raw.options)
        ? raw.options.map((o: any) => String(o || '').trim()).filter(Boolean)
        : [];
      drafts.push({
        id,
        kind: 'multiple-choice',
        pageIndex: 0,
        included,
        title: String(raw.title || 'Πολλαπλής Επιλογής'),
        bodyText: String(raw.bodyText || raw.title || ''),
        options: opts.length >= 2 ? opts : ['Επιλογή Α', 'Επιλογή Β'],
        correctOptionIdx:
          typeof raw.correctOptionIdx === 'number'
            ? Math.max(0, Math.min(Math.max(0, opts.length - 1), raw.correctOptionIdx))
            : 0,
      });
      continue;
    }

    if (kind === 'true-false') {
      drafts.push({
        id,
        kind: 'true-false',
        pageIndex: 0,
        included,
        title: String(raw.title || 'Σωστό / Λάθος'),
        bodyText: String(raw.bodyText || raw.title || ''),
        correctBoolean: typeof raw.correctBoolean === 'boolean' ? raw.correctBoolean : true,
      });
      continue;
    }

    if (kind === 'cloze-drag') {
      const tmpl = String(raw.clozeTemplate || raw.bodyText || '');
      drafts.push({
        id,
        kind: 'cloze-drag',
        pageIndex: 0,
        included,
        title: String(raw.title || 'Συμπλήρωση Κενών'),
        bodyText: tmpl,
        clozeTemplate: tmpl,
      });
      continue;
    }

    drafts.push({
      id,
      kind,
      pageIndex: 0,
      included,
      title: String(raw.title || ''),
      bodyText: String(raw.bodyText || raw.title || ''),
    });
  }

  // Repair AI tables with the deterministic PDF grid shapes (never lose columns or blank student rows)
  if (tableGrids.length > 0) {
    const aiTables = drafts.filter((d) => d.kind === 'data-table');
    const allHavePage = aiTables.every((t) => draftIdToAiPage.has(t.id));
    const pairs: Array<{ t: WorksheetDraftItem; g: TableGridHint }> = [];
    if (allHavePage) {
      const pages = Array.from(new Set(tableGrids.map((g) => g.pageNumber)));
      for (const p of pages) {
        const pg = tableGrids.filter((g) => g.pageNumber === p);
        const pt = aiTables.filter((t) => draftIdToAiPage.get(t.id) === p);
        for (let i = 0; i < Math.min(pg.length, pt.length); i++) pairs.push({ t: pt[i], g: pg[i] });
      }
    } else if (aiTables.length === tableGrids.length) {
      aiTables.forEach((t, i) => pairs.push({ t, g: tableGrids[i] }));
    }
    const isBlankCell = (v: string) => !v || /^[-–—_.\s]*$/.test(v);
    for (const { t, g } of pairs) {
      const cols = [...(t.tableColumns || [])];
      let rows = (t.tableRows || []).map((r) => [...r]);
      let locked = [...(t.tableLockedCols || [])];
      // Drop trailing phantom columns (e.g. an adjacent "Σχέδιο κυκλώματος" box) only when they are empty
      while (cols.length > g.cols && rows.every((r) => isBlankCell(r[cols.length - 1] || ''))) {
        cols.pop();
        locked = locked.slice(0, cols.length);
        rows = rows.map((r) => r.slice(0, cols.length));
      }
      while (cols.length < g.cols) {
        cols.push(`Στήλη ${cols.length + 1}`);
        locked.push(false);
        rows = rows.map((r) => [...r, '']);
      }
      while (rows.length < g.dataRows) {
        rows.push(cols.map(() => ''));
      }
      t.tableColumns = cols;
      t.tableRows = rows.map((r) => cols.map((_, c) => r[c] ?? ''));
      t.tableLockedCols = cols.map((_, c) => Boolean(locked[c]));
    }
  }
  // Carry the AI page number so figures/tables stay on their source page in the preview
  for (const d of drafts) {
    const p = draftIdToAiPage.get(d.id);
    if (p && d.kind !== 'image') d.pageIndex = p - 1;
  }

  // Word pictures are always real content: keep any the model forgot, inserted right into their source page!
  if (isDocx) {
    figures.forEach((f, fIdx) => {
      if (usedFigureIndices.has(fIdx)) return;
      const targetPageIdx = Math.max(0, f.pageNumber - 1);
      const rescuedItem: WorksheetDraftItem = {
        id: makeAiDraftId('img', fIdx),
        kind: 'image',
        pageIndex: targetPageIdx,
        included: true,
        title: 'Εικόνα από Word',
        bodyText: '',
        imageDataUrl: f.dataUrl,
        imageWidth: f.width,
        imageHeight: f.height,
      };
      // Insert right after the first 'text' or 'section-header' on the same page so it pairs cleanly with its scenario
      const anchorIdx = drafts.findIndex(
        (d) => d.pageIndex === targetPageIdx && (d.kind === 'text' || d.kind === 'section-header')
      );
      if (anchorIdx >= 0) {
        drafts.splice(anchorIdx + 1, 0, rescuedItem);
      } else {
        const firstOnPage = drafts.findIndex((d) => d.pageIndex === targetPageIdx);
        if (firstOnPage >= 0) {
          drafts.splice(firstOnPage, 0, rescuedItem);
        } else {
          drafts.push(rescuedItem);
        }
      }
    });
  }

  if (drafts.length === 0) {
    throw new Error(
      locale === 'el'
        ? 'Το Gemini AI δεν μπόρεσε να εξάγει στοιχεία από αυτό το αρχείο. Δοκίμασε «⚡ Χωρίς AI» ή ξαναδοκίμασε.'
        : 'Gemini AI could not extract worksheet items from this file. Try "No AI" or retry.'
    );
  }

  const baseTitle = file.name.replace(/\.(docx|pdf)$/i, '').trim() || 'Φύλλο Εργασίας';
  const rawDoc: RawWorksheetDocument = {
    fileName: file.name,
    sourceType: isDocx ? 'docx' : 'pdf',
    title: String(parsed?.title || baseTitle).trim() || baseTitle,
    pageCount,
    warnings,
    nodes: [],
  };

  void import('../../admin/services/trafficService').then((m) => m.trackAiAction('worksheet'));
  return { rawDoc, drafts };
}
