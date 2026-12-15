import type { RawDocNode, RawWorksheetDocument } from './types';

const URL_REGEX = /https?:\/\/[^\s<>()"'[\]]+/gi;

function makeNodeId(prefix: string, idx: number): string {
  return `${prefix}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
}

function cleanText(raw: string): string {
  return raw
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

function extractUrls(text: string): string[] {
  const matches = text.match(URL_REGEX) || [];
  return Array.from(
    new Set(matches.map((u) => u.replace(/[.,;:)»”]+$/, '').trim()).filter(Boolean))
  );
}

interface PositionedSpan {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
  isBold: boolean;
}

interface VisualLine {
  y: number;
  x: number;
  maxX: number;
  height: number;
  text: string;
  isBold: boolean;
  spans: PositionedSpan[];
}

interface DetectedTableBox {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  colEdges: number[];
  rowEdges: number[];
}

function clusterValues(vals: number[], tol = 3.5): number[] {
  if (vals.length === 0) return [];
  const sorted = [...vals].sort((a, b) => a - b);
  const clusters: number[][] = [[sorted[0]]];
  for (let i = 1; i < sorted.length; i++) {
    const cur = clusters[clusters.length - 1];
    if (sorted[i] - cur[cur.length - 1] <= tol) {
      cur.push(sorted[i]);
    } else {
      clusters.push([sorted[i]]);
    }
  }
  return clusters.map((c) => c.reduce((a, b) => a + b, 0) / c.length);
}

/**
 * Extracts bordered table grids from a PDF page's vector operator list (`rectangle`, `moveTo`/`lineTo`).
 * Handles standard Word-exported PDF tables accurately without AI.
 */
async function detectBorderedTablesOnPage(
  pdfPage: any,
  OPS: Record<string, number>
): Promise<DetectedTableBox[]> {
  try {
    const opList = await pdfPage.getOperatorList();
    const hSegs: Array<{ y: number; x1: number; x2: number }> = [];
    const vSegs: Array<{ x: number; y1: number; y2: number }> = [];

    let curX = 0;
    let curY = 0;

    for (let i = 0; i < opList.fnArray.length; i++) {
      const fn = opList.fnArray[i];
      const args = opList.argsArray[i];

      if (fn === OPS.constructPath && Array.isArray(args) && args.length >= 2) {
        const subOps: number[] = args[0] || [];
        const coords: number[] = args[1] || [];
        let ci = 0;
        for (let s = 0; s < subOps.length; s++) {
          const sop = subOps[s];
          if (sop === OPS.moveTo) {
            curX = coords[ci++];
            curY = coords[ci++];
          } else if (sop === OPS.lineTo) {
            const nx = coords[ci++];
            const ny = coords[ci++];
            if (Math.abs(ny - curY) < 1.5 && Math.abs(nx - curX) > 25) {
              hSegs.push({ y: (curY + ny) / 2, x1: Math.min(curX, nx), x2: Math.max(curX, nx) });
            } else if (Math.abs(nx - curX) < 1.5 && Math.abs(ny - curY) > 10) {
              vSegs.push({ x: (curX + nx) / 2, y1: Math.min(curY, ny), y2: Math.max(curY, ny) });
            }
            curX = nx;
            curY = ny;
          } else if (sop === OPS.curveTo) {
            ci += 6;
          } else if (sop === OPS.curveTo2 || sop === OPS.curveTo3) {
            ci += 4;
          } else if (sop === OPS.rectangle) {
            const rx = coords[ci++];
            const ry = coords[ci++];
            const rw = coords[ci++];
            const rh = coords[ci++];
            const x1 = Math.min(rx, rx + rw);
            const x2 = Math.max(rx, rx + rw);
            const y1 = Math.min(ry, ry + rh);
            const y2 = Math.max(ry, ry + rh);
            const w = x2 - x1;
            const h = y2 - y1;
            // Thin filled line rectangles (Word exports table borders as 0.5-2px filled rects!)
            if (w > 25 && h <= 3.5) {
              hSegs.push({ y: (y1 + y2) / 2, x1, x2 });
            } else if (h > 10 && w <= 3.5) {
              vSegs.push({ x: (x1 + x2) / 2, y1, y2 });
            } else if (w > 25 && h > 10 && w < 580 && h < 500) {
              hSegs.push({ y: y1, x1, x2 }, { y: y2, x1, x2 });
              vSegs.push({ x: x1, y1, y2 }, { x: x2, y1, y2 });
            }
          }
        }
      }
    }

    if (hSegs.length < 3 || vSegs.length < 3) return [];

    // Group horizontal segments into distinct vertical table bands
    const allH = [...hSegs].sort((a, b) => b.y - a.y);
    const bands: Array<typeof hSegs> = [];
    for (const seg of allH) {
      let placed = false;
      for (const band of bands) {
        const bMinY = Math.min(...band.map((s) => s.y));
        const bMaxY = Math.max(...band.map((s) => s.y));
        const bMinX = Math.min(...band.map((s) => s.x1));
        const bMaxX = Math.max(...band.map((s) => s.x2));
        const overlapX = Math.min(bMaxX, seg.x2) - Math.max(bMinX, seg.x1);
        if (overlapX > 40 && seg.y >= bMinY - 75 && seg.y <= bMaxY + 75) {
          band.push(seg);
          placed = true;
          break;
        }
      }
      if (!placed) bands.push([seg]);
    }

    const tables: DetectedTableBox[] = [];
    for (const band of bands) {
      const rowEdgesDesc = clusterValues(
        band.map((s) => s.y),
        4
      ).sort((a, b) => b - a);
      if (rowEdgesDesc.length < 3) continue;
      const yMax = rowEdgesDesc[0];
      const yMin = rowEdgesDesc[rowEdgesDesc.length - 1];
      const xMin = Math.min(...band.map((s) => s.x1));
      const xMax = Math.max(...band.map((s) => s.x2));

      const matchingV = vSegs.filter(
        (v) => v.x >= xMin - 4 && v.x <= xMax + 4 && v.y2 >= yMin - 4 && v.y1 <= yMax + 4
      );
      const colEdges = clusterValues(
        matchingV.map((v) => v.x),
        4
      );
      if (colEdges.length < 3 || colEdges.length > 10) continue;
      // Exclude dense millimeter graph paper grids (> 14 rows)
      if (rowEdgesDesc.length > 15) continue;

      tables.push({
        xMin: colEdges[0],
        xMax: colEdges[colEdges.length - 1],
        yMin,
        yMax,
        colEdges,
        rowEdges: rowEdgesDesc,
      });
    }

    return tables;
  } catch {
    return [];
  }
}

/**
 * Pure client-side digital `.pdf` reader using `pdfjs-dist` (already bundled in ExplainBoards).
 * Extracts visual lines, bold/heading heuristics, bordered tables, clickable link annotations,
 * hyphen-wrapped URLs, and detects scanned (image-only) PDFs cleanly.
 */
export async function readPdfWorksheetDocument(file: File): Promise<RawWorksheetDocument> {
  const pdfjsLib = await import('pdfjs-dist');
  if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url
    ).toString();
  }

  const buf = await file.arrayBuffer();
  const pdfDoc = await pdfjsLib.getDocument({ data: buf }).promise;
  const numPages = pdfDoc.numPages;

  const nodes: RawDocNode[] = [];
  const warnings: string[] = [];
  let seq = 0;
  let totalTextChars = 0;

  for (let pNum = 1; pNum <= numPages; pNum++) {
    const page = await pdfDoc.getPage(pNum);
    const pageIdx = pNum - 1;
    const textContent = await page.getTextContent();
    const styles = (textContent.styles || {}) as Record<string, { fontFamily?: string }>;

    // Extract clickable link URLs from annotations (recovers exact URLs even when visually wrapped!)
    const annotationUrls: Array<{ url: string; y: number }> = [];
    try {
      const annots = await page.getAnnotations();
      for (const an of annots) {
        if (an?.url && typeof an.url === 'string' && /^https?:\/\//i.test(an.url)) {
          const rect = Array.isArray(an.rect) ? an.rect : [0, 0, 0, 0];
          annotationUrls.push({ url: an.url.trim(), y: (rect[1] + rect[3]) / 2 });
        }
      }
    } catch {
      // ignore annotation errors
    }

    const spans: PositionedSpan[] = [];
    for (const rawItem of textContent.items as any[]) {
      if (!rawItem || typeof rawItem.str !== 'string') continue;
      const str = rawItem.str;
      if (!str.trim()) continue;
      totalTextChars += str.trim().length;
      const tx = rawItem.transform || [1, 0, 0, 1, 0, 0];
      const fontSize = Math.max(6, Math.hypot(tx[2] || 0, tx[3] || 0) || Math.abs(tx[0]) || 11);
      const fontName = String(rawItem.fontName || '').toLowerCase();
      const fontFamily = String(styles[rawItem.fontName]?.fontFamily || '').toLowerCase();
      const isBold =
        fontName.includes('bold') ||
        fontName.includes('black') ||
        fontName.includes('heavy') ||
        fontFamily.includes('bold');
      spans.push({
        str,
        x: Number(tx[4]) || 0,
        y: Number(tx[5]) || 0,
        width: Number(rawItem.width) || str.length * fontSize * 0.5,
        height: fontSize,
        isBold,
      });
    }

    // Detect bordered tables first so we can pull table spans out of the linear flow
    const tables = await detectBorderedTablesOnPage(page, pdfjsLib.OPS as unknown as Record<string, number>);
    const consumedSpanSet = new Set<PositionedSpan>();
    const pageEvents: Array<{ sortY: number; node: RawDocNode }> = [];

    for (const tbl of tables) {
      const rows: string[][] = [];
      for (let r = 0; r < tbl.rowEdges.length - 1; r++) {
        const rTop = tbl.rowEdges[r] + 3;
        const rBot = tbl.rowEdges[r + 1] - 3;
        const rowCells: string[] = [];
        for (let c = 0; c < tbl.colEdges.length - 1; c++) {
          const cLeft = tbl.colEdges[c] - 3;
          const cRight = tbl.colEdges[c + 1] + 3;
          const cellSpans = spans
            .filter(
              (sp) =>
                !consumedSpanSet.has(sp) &&
                sp.x + sp.width * 0.25 >= cLeft &&
                sp.x <= cRight &&
                sp.y >= rBot &&
                sp.y <= rTop
            )
            .sort((a, b) => (Math.abs(b.y - a.y) > 4 ? b.y - a.y : a.x - b.x));
          cellSpans.forEach((sp) => consumedSpanSet.add(sp));
          rowCells.push(cleanText(cellSpans.map((sp) => sp.str).join(' ')));
        }
        rows.push(rowCells);
      }

      if (rows.length >= 2 && rows.some((r) => r.some((c) => c.length > 0))) {
        pageEvents.push({
          sortY: tbl.yMax,
          node: {
            id: makeNodeId('pdf-tbl', seq++),
            kind: 'table',
            pageIndex: pageIdx,
            text: rows[0].join(' | '),
            tableRows: rows,
          },
        });
      }
    }

    // Group remaining spans into visual lines (top-to-bottom: higher PDF Y = higher on page)
    const freeSpans = spans
      .filter((sp) => !consumedSpanSet.has(sp))
      .sort((a, b) => (Math.abs(b.y - a.y) > 4 ? b.y - a.y : a.x - b.x));

    const lines: VisualLine[] = [];
    for (const sp of freeSpans) {
      const last = lines[lines.length - 1];
      if (last && Math.abs(last.y - sp.y) <= Math.max(4.5, last.height * 0.48)) {
        last.spans.push(sp);
        last.maxX = Math.max(last.maxX, sp.x + sp.width);
        last.height = Math.max(last.height, sp.height);
      } else {
        lines.push({
          y: sp.y,
          x: sp.x,
          maxX: sp.x + sp.width,
          height: sp.height,
          text: '',
          isBold: false,
          spans: [sp],
        });
      }
    }

    const medianHeight =
      lines.length > 0
        ? [...lines].map((l) => l.height).sort((a, b) => a - b)[Math.floor(lines.length / 2)]
        : 11;

    for (const ln of lines) {
      ln.spans.sort((a, b) => a.x - b.x);
      let joined = '';
      let boldChars = 0;
      let totalLnChars = 0;
      for (let i = 0; i < ln.spans.length; i++) {
        const sp = ln.spans[i];
        if (i > 0) {
          const prev = ln.spans[i - 1];
          const gap = sp.x - (prev.x + prev.width);
          if (gap > Math.max(2, sp.height * 0.18) && !joined.endsWith(' ') && !sp.str.startsWith(' ')) {
            joined += ' ';
          }
        }
        joined += sp.str;
        const tLen = sp.str.trim().length;
        totalLnChars += tLen;
        if (sp.isBold) boldChars += tLen;
      }
      ln.text = cleanText(joined);
      ln.isBold = totalLnChars > 0 && boldChars / totalLnChars >= 0.72;
    }

    // Stitch hyphenated/broken URLs spanning 2 consecutive lines (common in Greek PhET PDFs!)
    for (let i = 0; i < lines.length - 1; i++) {
      const cur = lines[i];
      const nxt = lines[i + 1];
      if (/https?:\/\/\S+$/i.test(cur.text) && /^[a-z0-9._~:/?#[\]@!$&'()*+,;=-]+$/i.test(nxt.text)) {
        cur.text = `${cur.text.replace(/[\uFFFD-]$/, '-')}${nxt.text}`;
        nxt.text = '';
      }
    }

    const usedAnnotUrls = new Set<string>();
    for (const ln of lines) {
      if (!ln.text) continue;
      // Attach any annotation URL near this line's Y coordinate
      const nearAnnotUrls = annotationUrls
        .filter((a) => Math.abs(a.y - ln.y) <= 18)
        .map((a) => a.url);
      nearAnnotUrls.forEach((u) => usedAnnotUrls.add(u));
      const lineUrls = Array.from(new Set([...nearAnnotUrls, ...extractUrls(ln.text)]));

      const isHeading =
        ln.height >= medianHeight * 1.24 ||
        (ln.isBold &&
          ln.text.length <= 95 &&
          /^(ΦΥΛΛΟ|ΜΕΡΟΣ|Φάση|ΕΝΟΤΗΤΑ|1ο|2ο|3ο|Μαθησιακοί|Εισαγωγή|ΘΕΜΑ)/i.test(ln.text));

      pageEvents.push({
        sortY: ln.y,
        node: {
          id: makeNodeId('pdf-ln', seq++),
          kind: isHeading ? 'heading' : 'paragraph',
          pageIndex: pageIdx,
          text: ln.text,
          isBold: ln.isBold,
          headingLevel: isHeading ? (ln.height >= medianHeight * 1.4 ? 1 : 2) : undefined,
          urls: lineUrls.length > 0 ? lineUrls : undefined,
        },
      });
    }

    // Include any annotation URL that wasn't matched to a text line
    for (const a of annotationUrls) {
      if (!usedAnnotUrls.has(a.url)) {
        pageEvents.push({
          sortY: a.y,
          node: {
            id: makeNodeId('pdf-url', seq++),
            kind: 'link',
            pageIndex: pageIdx,
            text: a.url,
            urls: [a.url],
          },
        });
      }
    }

    // Sort page events strictly top-to-bottom (higher PDF Y first)
    pageEvents.sort((a, b) => b.sortY - a.sortY);
    pageEvents.forEach((ev) => nodes.push(ev.node));
  }

  const isScannedPdf = totalTextChars < 40 && numPages >= 1;
  if (isScannedPdf) {
    warnings.push(
      'Το PDF φαίνεται να είναι σκαναρισμένη εικόνα χωρίς επιλέξιμο κείμενο. Για μετατροπή χωρίς AI προτίμησε ψηφιακό PDF ή αρχείο Word (.docx).'
    );
  }

  const baseTitle = file.name.replace(/\.pdf$/i, '').trim() || 'Φύλλο Εργασίας';
  const firstHeading = nodes.find((n) => n.kind === 'heading' && n.text.length <= 90);

  return {
    fileName: file.name,
    sourceType: 'pdf',
    title: firstHeading?.text || baseTitle,
    pageCount: numPages,
    isScannedPdf,
    warnings,
    nodes,
  };
}
