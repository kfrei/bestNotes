/**
 * Client-side Word (.docx) Canvas Importer for ExplainBoards.
 *
 * Converts any `.docx` file (paragraphs, headings, lists, Word Text Boxes, 1x1 framed boxes,
 * tables, Wingdings checkboxes, and embedded images) into crisp A4 `NotePage`s that open
 * directly in ExplainBoards' PDF Reader / Annotator toolbar (Pen, Highlighter, Eraser, Text, Lasso, Laser).
 */
import {
  A4_LONG_PX,
  A4_SHORT_PX,
  type ImageObject,
  type NotePage,
  type TextObject,
} from '../../types/note';
import { readDocxWorksheetDocument } from '../../features/worksheets/importer/docxReader';

function makeDocxId(prefix: string, seq: number): string {
  return `${prefix}-${Date.now().toString(36)}-${seq}-${Math.random().toString(36).slice(2, 5)}`;
}

function estimateWrappedTextHeight(text: string, boxWidth: number, fontSize: number, lineHeight = 1.42): number {
  const avgCharW = fontSize * 0.56;
  const charsPerLine = Math.max(18, Math.floor(boxWidth / avgCharW));
  let totalLines = 0;
  for (const para of text.split('\n')) {
    totalLines += Math.max(1, Math.ceil(para.length / charsPerLine));
  }
  return Math.ceil(totalLines * fontSize * lineHeight) + 8;
}

/**
 * Renders a Word table into a crisp high-DPI PNG dataUrl so column borders, headers,
 * and wrapped cell text stay pixel-sharp on the A4 canvas (and highlightable with Pen/Highlighter).
 */
function renderTableToDataUrl(
  headers: string[],
  rows: string[][],
  maxWidth: number
): { dataUrl: string; width: number; height: number } | null {
  if (typeof document === 'undefined') return null;
  const colCount = Math.max(
    headers.length,
    rows.reduce((m, r) => Math.max(m, r.length), 0)
  );
  if (colCount === 0) return null;

  const allRows: string[][] = [];
  if (headers.some((h) => h.trim().length > 0)) {
    allRows.push(headers);
  }
  for (const r of rows) {
    if (r.some((c) => c.trim().length > 0)) allRows.push(r);
  }
  if (allRows.length === 0) return null;

  const hasHeader = headers.some((h) => h.trim().length > 0);
  const padX = 10;
  const padY = 8;
  const fontSize = 13;
  const lineH = 18;
  const colW = Math.floor(maxWidth / colCount);
  const tableW = colW * colCount;

  const dpr = 2;
  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d');
  if (!mCtx) return null;

  const wrapCell = (txt: string, bold: boolean): string[] => {
    mCtx.font = `${bold ? '600 ' : ''}${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
    const usable = Math.max(32, colW - padX * 2);
    const words = txt.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return [''];
    const lines: string[] = [];
    let cur = '';
    for (const w of words) {
      const cand = cur ? `${cur} ${w}` : w;
      if (mCtx.measureText(cand).width <= usable) {
        cur = cand;
      } else {
        if (cur) lines.push(cur);
        cur = w;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  };

  const wrappedRows = allRows.map((r, rIdx) => {
    const isHdr = hasHeader && rIdx === 0;
    const cells = Array.from({ length: colCount }, (_, cIdx) => wrapCell(r[cIdx] || '', isHdr));
    const maxLines = Math.max(1, ...cells.map((c) => c.length));
    return { cells, isHdr, rowH: maxLines * lineH + padY * 2 };
  });

  const totalH = wrappedRows.reduce((s, r) => s + r.rowH, 0) + 2;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(tableW * dpr);
  canvas.height = Math.round(totalH * dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.scale(dpr, dpr);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, tableW, totalH);

  let y = 1;
  for (const row of wrappedRows) {
    if (row.isHdr) {
      ctx.fillStyle = '#eef3f9';
      ctx.fillRect(1, y, tableW - 2, row.rowH);
    }
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, y, tableW - 1, row.rowH);

    ctx.fillStyle = row.isHdr ? '#1b2a4a' : '#1e293b';
    ctx.font = `${row.isHdr ? '700 ' : ''}${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
    ctx.textBaseline = 'top';

    for (let cIdx = 0; cIdx < colCount; cIdx++) {
      const x = cIdx * colW;
      if (cIdx > 0) {
        ctx.beginPath();
        ctx.moveTo(x + 0.5, y);
        ctx.lineTo(x + 0.5, y + row.rowH);
        ctx.stroke();
      }
      const lines = row.cells[cIdx];
      lines.forEach((ln, lIdx) => {
        ctx.fillText(ln, x + padX, y + padY + lIdx * lineH);
      });
    }
    y += row.rowH;
  }

  return {
    dataUrl: canvas.toDataURL('image/png'),
    width: tableW,
    height: totalH,
  };
}

export async function importDocxFileToPages(
  file: File,
  onProgress?: (curr: number, total: number) => void
): Promise<NotePage[]> {
  onProgress?.(1, 1);
  const doc = await readDocxWorksheetDocument(file);

  const pageW = A4_SHORT_PX; // 943
  const pageH = A4_LONG_PX;  // 1334
  const marginX = 56;
  const marginTop = 58;
  const marginBottom = 64;
  const contentW = pageW - marginX * 2; // 831
  const maxY = pageH - marginBottom;

  const outPages: NotePage[] = [];
  let seq = 0;

  const createBlankPage = (pageNum: number): NotePage => ({
    id: makeDocxId('docx-p', pageNum),
    title: `Σελίδα ${pageNum}`,
    template: 'blank',
    paperColor: '#ffffff',
    orientation: 'portrait',
    layers: [{ id: 'layer-1', name: 'Στρώση 1', visible: true, locked: false, opacity: 1 }],
    strokes: [],
    texts: [],
    images: [],
    tapes: [],
  });

  let curPage = createBlankPage(1);
  let cursorY = marginTop;
  let zOrder = 10;

  const hasContentOnCurPage = () =>
    curPage.texts.length > 0 || curPage.images.length > 0;

  const startNextPage = () => {
    outPages.push(curPage);
    curPage = createBlankPage(outPages.length + 1);
    cursorY = marginTop;
    zOrder = 10;
  };

  const ensureSpace = (neededH: number) => {
    if (cursorY > marginTop && cursorY + neededH > maxY) {
      startNextPage();
    }
  };

  const totalSourcePages = Math.max(1, doc.pageCount || 1);
  let lastSourcePageIndex = -1;

  for (const node of doc.nodes) {
    if (node.pageIndex !== lastSourcePageIndex) {
      if (lastSourcePageIndex >= 0 && hasContentOnCurPage()) {
        startNextPage();
      }
      lastSourcePageIndex = node.pageIndex;
      onProgress?.(Math.min(totalSourcePages, node.pageIndex + 1), totalSourcePages);
    }

    if (
      node.kind === 'heading' ||
      node.kind === 'paragraph' ||
      node.kind === 'list-item' ||
      node.kind === 'link'
    ) {
      const raw = (node.text || '').trim();
      if (!raw) continue;
      const text = node.kind === 'list-item' && !/^[-•–\d]/.test(raw) ? `• ${raw}` : raw;
      const isHeading = node.kind === 'heading';
      const fontSize = isHeading ? (node.headingLevel === 1 ? 21 : 18) : 15;
      const lineHeight = isHeading ? 1.32 : 1.46;
      const h = estimateWrappedTextHeight(text, contentW, fontSize, lineHeight);
      ensureSpace(h);

      const textObj: TextObject = {
        id: makeDocxId('docx-txt', ++seq),
        x: marginX,
        y: Math.round(cursorY),
        boxWidth: contentW,
        text,
        color: node.kind === 'link' ? '#2563eb' : isHeading ? '#1b2a4a' : '#1e293b',
        fontSize,
        lineHeight,
        fontFamily: 'akrivi',
        bold: isHeading || Boolean(node.isBold),
        textAlign: 'left',
        layerId: 'layer-1',
        zOrder: zOrder++,
      };
      curPage.texts.push(textObj);
      cursorY += h + (isHeading ? 14 : 10);
      continue;
    }

    if (node.kind === 'table') {
      const allRows = node.tableRows || [];
      const headers = allRows.length > 0 ? allRows[0] : [];
      const bodyRows = allRows.length > 1 ? allRows.slice(1) : [];
      const rendered = renderTableToDataUrl(headers, bodyRows, contentW);
      if (!rendered) continue;
      const maxTableH = maxY - marginTop - 20;
      const scale = rendered.height > maxTableH ? maxTableH / rendered.height : 1;
      const w = Math.round(rendered.width * scale);
      const h = Math.round(rendered.height * scale);
      ensureSpace(h);
      const imgObj: ImageObject = {
        id: makeDocxId('docx-tbl', ++seq),
        x: Math.round(marginX + (contentW - w) / 2),
        y: Math.round(cursorY),
        width: w,
        height: h,
        dataUrl: rendered.dataUrl,
        layerId: 'layer-1',
        zOrder: zOrder++,
      };
      curPage.images.push(imgObj);
      cursorY += h + 16;
      continue;
    }

    if (node.kind === 'image' && node.imageDataUrl) {
      const natW = node.imageWidth || 480;
      const natH = node.imageHeight || 300;
      const maxImgW = Math.min(contentW, 540);
      const maxImgH = 380;
      const scale = Math.min(1, maxImgW / natW, maxImgH / natH);
      const w = Math.max(96, Math.round(natW * scale));
      const h = Math.max(72, Math.round(natH * scale));
      ensureSpace(h);
      const imgObj: ImageObject = {
        id: makeDocxId('docx-img', ++seq),
        x: Math.round(marginX + (contentW - w) / 2),
        y: Math.round(cursorY),
        width: w,
        height: h,
        dataUrl: node.imageDataUrl,
        layerId: 'layer-1',
        zOrder: zOrder++,
      };
      curPage.images.push(imgObj);
      cursorY += h + 16;
    }
  }

  if (hasContentOnCurPage() || outPages.length === 0) {
    outPages.push(curPage);
  }

  return outPages;
}
