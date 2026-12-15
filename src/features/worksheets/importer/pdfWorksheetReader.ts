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

type Matrix6 = [number, number, number, number, number, number];

function multiplyMatrix(m1: Matrix6, m2: Matrix6): Matrix6 {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
  ];
}

function applyMatrix(m: Matrix6, x: number, y: number): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

function clusterValues(vals: number[], tol = 4): number[] {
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
 * Extracts bordered table grids from a PDF page's vector operator list while tracking
 * the full PDF CTM graphics state (`save`, `restore`, `transform`) so coordinates match
 * `textContent.items` exactly even in Word/LibreOffice-exported PDFs.
 */
async function detectBorderedTablesOnPage(
  pdfPage: any,
  OPS: Record<string, number>
): Promise<DetectedTableBox[]> {
  try {
    const opList = await pdfPage.getOperatorList();
    const hSegs: Array<{ y: number; x1: number; x2: number }> = [];
    const vSegs: Array<{ x: number; y1: number; y2: number }> = [];

    let ctm: Matrix6 = [1, 0, 0, 1, 0, 0];
    const ctmStack: Matrix6[] = [];
    let curX = 0;
    let curY = 0;

    const pushSeg = (xA: number, yA: number, xB: number, yB: number) => {
      const [tx1, ty1] = applyMatrix(ctm, xA, yA);
      const [tx2, ty2] = applyMatrix(ctm, xB, yB);
      if (Math.abs(ty2 - ty1) < 2.2 && Math.abs(tx2 - tx1) > 22) {
        hSegs.push({ y: (ty1 + ty2) / 2, x1: Math.min(tx1, tx2), x2: Math.max(tx1, tx2) });
      } else if (Math.abs(tx2 - tx1) < 2.2 && Math.abs(ty2 - ty1) > 8) {
        vSegs.push({ x: (tx1 + tx2) / 2, y1: Math.min(ty1, ty2), y2: Math.max(ty1, ty2) });
      }
    };

    const pushRect = (rx: number, ry: number, rw: number, rh: number) => {
      const [p1x, p1y] = applyMatrix(ctm, rx, ry);
      const [p2x, p2y] = applyMatrix(ctm, rx + rw, ry + rh);
      const x1 = Math.min(p1x, p2x);
      const x2 = Math.max(p1x, p2x);
      const y1 = Math.min(p1y, p2y);
      const y2 = Math.max(p1y, p2y);
      const w = x2 - x1;
      const h = y2 - y1;
      // Thin filled border lines (Word exports table borders as 0.5-3px filled rects!)
      if (w > 22 && h <= 4) {
        hSegs.push({ y: (y1 + y2) / 2, x1, x2 });
      } else if (h > 8 && w <= 4) {
        vSegs.push({ x: (x1 + x2) / 2, y1, y2 });
      } else if (w > 22 && h > 8 && w < 590 && h < 540) {
        hSegs.push({ y: y1, x1, x2 }, { y: y2, x1, x2 });
        vSegs.push({ x: x1, y1, y2 }, { x: x2, y1, y2 });
      }
    };

    for (let i = 0; i < opList.fnArray.length; i++) {
      const fn = opList.fnArray[i];
      const args = opList.argsArray[i];

      if (fn === OPS.save) {
        ctmStack.push([...ctm]);
      } else if (fn === OPS.restore) {
        const popped = ctmStack.pop();
        if (popped) ctm = popped;
      } else if (fn === OPS.transform && Array.isArray(args) && args.length >= 6) {
        ctm = multiplyMatrix(ctm, [args[0], args[1], args[2], args[3], args[4], args[5]]);
      } else if (fn === OPS.rectangle && Array.isArray(args) && args.length >= 4) {
        pushRect(args[0], args[1], args[2], args[3]);
      } else if (fn === OPS.constructPath && Array.isArray(args) && args.length >= 2) {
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
            pushSeg(curX, curY, nx, ny);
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
            pushRect(rx, ry, rw, rh);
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
        if (overlapX > 36 && seg.y >= bMinY - 95 && seg.y <= bMaxY + 95) {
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
        4.5
      ).sort((a, b) => b - a);
      if (rowEdgesDesc.length < 3) continue;
      // Exclude dense millimeter graph paper grids (> 15 rows)
      if (rowEdgesDesc.length > 15) continue;

      const yMax = rowEdgesDesc[0];
      const yMin = rowEdgesDesc[rowEdgesDesc.length - 1];
      const xMin = Math.min(...band.map((s) => s.x1));
      const xMax = Math.max(...band.map((s) => s.x2));

      const matchingV = vSegs.filter(
        (v) => v.x >= xMin - 5 && v.x <= xMax + 5 && v.y2 >= yMin - 5 && v.y1 <= yMax + 5
      );
      const colEdges = clusterValues(
        matchingV.map((v) => v.x),
        5
      );
      if (colEdges.length < 3 || colEdges.length > 10) continue;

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
 * Spatial fallback table detector for PDFs whose vector borders were skipped or drawn as strokes:
 * detects consecutive lines with >= 2 widely separated horizontal columns (e.g. `0  0  0  0` /
 * `50  0,05  0,5  8,5` or `θαλασσί  10`).
 */
function splitLineIntoSpatialColumns(
  ln: VisualLine,
  minGapPx = 22
): Array<{ x: number; centerX: number; text: string }> {
  const cols: Array<{ x: number; maxX: number; parts: string[] }> = [];
  for (const sp of ln.spans) {
    const last = cols[cols.length - 1];
    if (last && sp.x - last.maxX < minGapPx) {
      last.parts.push(sp.str);
      last.maxX = Math.max(last.maxX, sp.x + sp.width);
    } else {
      cols.push({ x: sp.x, maxX: sp.x + sp.width, parts: [sp.str] });
    }
  }
  return cols
    .map((c) => ({ x: c.x, centerX: (c.x + c.maxX) / 2, text: cleanText(c.parts.join(' ')) }))
    .filter((c) => c.text.length > 0);
}

function isNewBlockStartLine(text: string): boolean {
  return (
    /^(?:\d+[αβγ]?[.)]|•|·|-|\[\s*[α-ωΑ-Ωa-zA-Z]\s*\]|[α-δ][.)]\s|ΜΕΡΟΣ|Φάση|ΦΥΛΛΟ|Πίνακας|Κλίση\s*=|k\s*=|F\s*=|Απάντηση\s*:|Επομένως|Παρατηρήστε|Άρα\s)/i.test(
      text
    ) ||
    /^https?:\/\//i.test(text)
  );
}

/**
 * Pure client-side digital `.pdf` reader using `pdfjs-dist`.
 * Features CTM-accurate bordered table extraction, spatial column-table fallback,
 * superscript stitching (`1ο`), per-page URL deduplication, and natural paragraph merging.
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

    // Extract clickable link URLs from annotations (deduplicated per page!)
    const annotationUrls: Array<{ url: string; y: number; used: boolean }> = [];
    const seenAnnotSet = new Set<string>();
    try {
      const annots = await page.getAnnotations();
      for (const an of annots) {
        if (an?.url && typeof an.url === 'string' && /^https?:\/\//i.test(an.url)) {
          const cleanUrl = an.url.trim();
          if (seenAnnotSet.has(cleanUrl)) continue;
          seenAnnotSet.add(cleanUrl);
          const rect = Array.isArray(an.rect) ? an.rect : [0, 0, 0, 0];
          annotationUrls.push({ url: cleanUrl, y: (rect[1] + rect[3]) / 2, used: false });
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

    // 1. Detect bordered tables with full CTM transform tracking
    const tables = await detectBorderedTablesOnPage(page, pdfjsLib.OPS as unknown as Record<string, number>);
    const consumedSpanSet = new Set<PositionedSpan>();
    const pageEvents: Array<{ sortY: number; node: RawDocNode }> = [];

    for (const tbl of tables) {
      const rows: string[][] = [];
      for (let r = 0; r < tbl.rowEdges.length - 1; r++) {
        const rTop = tbl.rowEdges[r] + 3.5;
        const rBot = tbl.rowEdges[r + 1] - 3.5;
        const rowCells: string[] = [];
        for (let c = 0; c < tbl.colEdges.length - 1; c++) {
          const cLeft = tbl.colEdges[c] - 3.5;
          const cRight = tbl.colEdges[c + 1] + 3.5;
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

    // 2. Group remaining spans into visual lines (with generous tolerance for superscripts like `1ο`, `m/s²`)
    const freeSpans = spans
      .filter((sp) => !consumedSpanSet.has(sp))
      .sort((a, b) => (Math.abs(b.y - a.y) > 4.2 ? b.y - a.y : a.x - b.x));

    const lines: VisualLine[] = [];
    for (const sp of freeSpans) {
      // Check if this span is a tiny superscript/subscript belonging to an adjacent line
      const isTinySuper = sp.str.trim().length <= 2 && sp.height <= 9.5;
      const yTol = isTinySuper ? 8.5 : 4.8;
      const matchLine = lines.find((ln) => Math.abs(ln.y - sp.y) <= Math.max(yTol, ln.height * 0.45));
      if (matchLine) {
        matchLine.spans.push(sp);
        matchLine.x = Math.min(matchLine.x, sp.x);
        matchLine.maxX = Math.max(matchLine.maxX, sp.x + sp.width);
        matchLine.height = Math.max(matchLine.height, sp.height);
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

    lines.sort((a, b) => b.y - a.y);

    // Stitch stray 1-2 char superscript line right above a heading/line (e.g. `ο` above `1 ΦΥΛΛΟ ΕΡΓΑΣΙΑΣ`)
    for (let i = 0; i < lines.length - 1; i++) {
      const cur = lines[i];
      const nxt = lines[i + 1];
      const curRaw = cur.spans.map((s) => s.str).join('').trim();
      if (curRaw.length <= 2 && cur.y - nxt.y <= 10 && cur.y - nxt.y >= 0) {
        nxt.spans.push(...cur.spans);
        nxt.x = Math.min(nxt.x, cur.x);
        nxt.maxX = Math.max(nxt.maxX, cur.maxX);
        cur.spans = [];
      }
    }

    const activeLines = lines.filter((l) => l.spans.length > 0);

    const medianHeight =
      activeLines.length > 0
        ? [...activeLines].map((l) => l.height).sort((a, b) => a - b)[Math.floor(activeLines.length / 2)]
        : 11;

    for (const ln of activeLines) {
      ln.spans.sort((a, b) => a.x - b.x);
      let joined = '';
      let boldChars = 0;
      let totalLnChars = 0;
      for (let i = 0; i < ln.spans.length; i++) {
        const sp = ln.spans[i];
        if (i > 0) {
          const prev = ln.spans[i - 1];
          const gap = sp.x - (prev.x + prev.width);
          const isSuperPiece = sp.str.trim().length <= 2 && Math.abs(sp.y - prev.y) > 2;
          if (!isSuperPiece && gap > Math.max(2, sp.height * 0.18) && !joined.endsWith(' ') && !sp.str.startsWith(' ')) {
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

    // Stitch hyphenated/broken URLs spanning 2 consecutive lines
    for (let i = 0; i < activeLines.length - 1; i++) {
      const cur = activeLines[i];
      const nxt = activeLines[i + 1];
      if (/https?:\/\/\S+$/i.test(cur.text) && /^[a-z0-9._~:/?#[\]@!$&'()*+,;=-]+$/i.test(nxt.text)) {
        cur.text = `${cur.text.replace(/[\uFFFD-]$/, '-')}${nxt.text}`;
        nxt.text = '';
      }
    }

    // 3. Spatial fallback: detect un-bordered multi-column numeric/data tables (if vector borders weren't captured)
    const consumedLineIdx = new Set<number>();
    if (tables.length === 0) {
      let li = 0;
      while (li < activeLines.length) {
        const cols0 = splitLineIntoSpatialColumns(activeLines[li], 26);
        if (cols0.length >= 2 && cols0.length <= 6 && !/https?:\/\//i.test(activeLines[li].text)) {
          let lj = li + 1;
          const runCols: Array<{ lineIdx: number; cols: Array<{ x: number; centerX: number; text: string }> }> = [
            { lineIdx: li, cols: cols0 },
          ];
          while (lj < activeLines.length) {
            const gapY = activeLines[lj - 1].y - activeLines[lj].y;
            if (gapY > 36) break;
            const cNext = splitLineIntoSpatialColumns(activeLines[lj], 26);
            if (cNext.length >= 2 && cNext.length <= 6 && Math.abs(cNext.length - cols0.length) <= 1) {
              runCols.push({ lineIdx: lj, cols: cNext });
              lj++;
            } else {
              break;
            }
          }
          const numericRows = runCols.filter((r) =>
            r.cols.some((c) => /^\d+(?:[.,]\d+)?$/.test(c.text))
          ).length;
          if (runCols.length >= 3 && numericRows >= 2) {
            const maxC = Math.max(...runCols.map((r) => r.cols.length));
            // Compute representative horizontal center X for each column from full-width data rows
            const fullRows = runCols.filter((r) => r.cols.length === maxC);
            const colCenters = Array.from({ length: maxC }, (_, cIdx) => {
              const xs = fullRows.map((r) => r.cols[cIdx].centerX);
              return xs.length > 0 ? xs.reduce((a, b) => a + b, 0) / xs.length : cIdx * 120;
            });

            // Compute midpoint split boundaries between adjacent columns
            const colMidpoints: number[] = [];
            for (let c = 0; c < maxC - 1; c++) {
              colMidpoints.push((colCenters[c] + colCenters[c + 1]) / 2);
            }
            const bucketColIndex = (spanCenterX: number): number => {
              for (let c = 0; c < colMidpoints.length; c++) {
                if (spanCenterX < colMidpoints[c]) return c;
              }
              return maxC - 1;
            };

            const tableRows = runCols.map((r) => {
              const row = r.cols.map((c) => c.text);
              while (row.length < maxC) row.push('');
              return row;
            });

            // If row 0 is already data (numeric or short values), walk UPWARD to collect
            // multi-line bold column headers (e.g. "Μάζα (m) / βαριδιών / (g)") bucketed by X!
            const firstRowIsData =
              tableRows[0].every((c) => /^\d+(?:[.,]\d+)?$/.test(c) || !c) ||
              (tableRows[0].some((c) => /^\d+(?:[.,]\d+)?$/.test(c)) && !activeLines[li].isBold);

            if (firstRowIsData) {
              const headerLineIndices: number[] = [];
              let prevHeaderY = activeLines[li].y;
              for (let hIdx = li - 1; hIdx >= Math.max(0, li - 7); hIdx--) {
                if (consumedLineIdx.has(hIdx)) break;
                const hLine = activeLines[hIdx];
                if (!hLine.text) continue;
                const vGap = hLine.y - prevHeaderY;
                // Stop if there's a big paragraph gap or a numbered instruction / prose sentence
                if (vGap > 36 || vGap < -4) break;
                if (
                  /^(?:(?:[1-9]|[12]\d)[αβγ]?[.)]\s|Τέλος\s|Στη\s+συνέχεια|Επιλέξτε|Τοποθετήστε|Ρυθμίστε|Παρατηρήστε|δεύτερο\s+πίνακα|https?:\/\/)/i.test(
                    hLine.text
                  )
                ) {
                  break;
                }
                const looksLikeHeaderLine =
                  hLine.isBold ||
                  splitLineIntoSpatialColumns(hLine, 16).length >= 2 ||
                  /\((?:g|kg|N|cm|m|s)\)|\d{3,4}\)|^(?:Μάζα|Δύναμη|Βάρος|Επιμήκυνση|Σώματα|Μήκος|Λόγος|Βαρίδια)/i.test(
                    hLine.text
                  );
                if (!looksLikeHeaderLine) break;
                headerLineIndices.push(hIdx);
                prevHeaderY = hLine.y;
              }

              if (headerLineIndices.length > 0) {
                headerLineIndices.reverse(); // top-to-bottom

                // Detect trailing empty student columns present in the header (e.g. "Δύναμη (F) (N)"
                // centered to the right of "θαλασσί | 10") using `centerX` so centered sub-lines
                // like `(N)` merge into the same column instead of spawning an extra column!
                const allHeaderChunks: Array<{ x: number; centerX: number; text: string }> = [];
                for (const hIdx of headerLineIndices) {
                  allHeaderChunks.push(...splitLineIntoSpatialColumns(activeLines[hIdx], 16));
                }
                const lastDataColX = colCenters[colCenters.length - 1] ?? 0;
                const trailingCenters = allHeaderChunks
                  .filter((ch) => ch.centerX > lastDataColX + 65)
                  .map((ch) => ch.centerX);
                if (trailingCenters.length > 0) {
                  const extraCenters = clusterValues(trailingCenters, 55);
                  for (const ec of extraCenters) {
                    colCenters.push(ec);
                  }
                  const newMaxC = colCenters.length;
                  // Rebuild midpoints & pad all data rows with empty student cells
                  colMidpoints.length = 0;
                  for (let c = 0; c < newMaxC - 1; c++) {
                    colMidpoints.push((colCenters[c] + colCenters[c + 1]) / 2);
                  }
                  for (const row of tableRows) {
                    while (row.length < newMaxC) row.push('');
                  }
                }

                const finalColCount = colCenters.length;
                const bucketFinalCol = (spanCenterX: number): number => {
                  for (let c = 0; c < colMidpoints.length; c++) {
                    if (spanCenterX < colMidpoints[c]) return c;
                  }
                  return finalColCount - 1;
                };

                const headerBuckets: string[][] = Array.from({ length: finalColCount }, () => []);
                for (const hIdx of headerLineIndices) {
                  consumedLineIdx.add(hIdx);
                  const hLine = activeLines[hIdx];
                  const chunks = splitLineIntoSpatialColumns(hLine, 16);
                  for (const ch of chunks) {
                    const colIdx = bucketFinalCol(ch.centerX);
                    headerBuckets[colIdx].push(ch.text);
                  }
                }
                const extractedHeaders = headerBuckets.map((parts, k) => {
                  const joined = cleanText(parts.join(' '));
                  return joined || `Στήλη ${k + 1}`;
                });
                tableRows.unshift(extractedHeaders);
              } else {
                tableRows.unshift(Array.from({ length: maxC }, (_, k) => `Στήλη ${k + 1}`));
              }
            }

            runCols.forEach((r) => consumedLineIdx.add(r.lineIdx));
            pageEvents.push({
              sortY: activeLines[li].y,
              node: {
                id: makeNodeId('pdf-stbl', seq++),
                kind: 'table',
                pageIndex: pageIdx,
                text: tableRows[0].join(' | '),
                tableRows,
              },
            });
            li = lj;
            continue;
          }
        }
        li++;
      }
    }

    // 4. Merge wrapped visual lines into natural paragraphs & deduplicate URLs per page!
    const emittedUrlsOnPage = new Set<string>();
    const remainingLines = activeLines.filter((ln, idx) => ln.text && !consumedLineIdx.has(idx));

    // Attach each annotation URL ONLY to the single closest line on the page
    const lineIdToAnnotUrls = new Map<VisualLine, string[]>();
    for (const a of annotationUrls) {
      let bestLine: VisualLine | null = null;
      let bestDist = 14;
      for (const ln of remainingLines) {
        const d = Math.abs(ln.y - a.y);
        if (d < bestDist) {
          bestDist = d;
          bestLine = ln;
        }
      }
      if (bestLine) {
        a.used = true;
        const arr = lineIdToAnnotUrls.get(bestLine) || [];
        arr.push(a.url);
        lineIdToAnnotUrls.set(bestLine, arr);
      }
    }

    // Group wrapped lines into paragraphs
    const mergedBlocks: Array<{
      sortY: number;
      text: string;
      isBold: boolean;
      isHeading: boolean;
      headingLevel?: number;
      urls: string[];
    }> = [];

    for (let i = 0; i < remainingLines.length; i++) {
      const ln = remainingLines[i];
      const rawUrls = [...(lineIdToAnnotUrls.get(ln) || []), ...extractUrls(ln.text)];
      const freshUrls = rawUrls.filter((u) => {
        if (emittedUrlsOnPage.has(u)) return false;
        emittedUrlsOnPage.add(u);
        return true;
      });

      const isHeading =
        ln.height >= medianHeight * 1.2 ||
        (ln.isBold &&
          ln.text.length <= 95 &&
          /^(ΦΥΛΛΟ|ΜΕΡΟΣ|Φάση|ΕΝΟΤΗΤΑ|\d+ο\s+ΦΥΛΛΟ|Μαθησιακοί|Εισαγωγή|ΘΕΜΑ)/i.test(ln.text));

      const prev = mergedBlocks[mergedBlocks.length - 1];
      const prevLine = i > 0 ? remainingLines[i - 1] : null;
      const verticalGap = prevLine ? prevLine.y - ln.y : 999;

      // Skip standalone graph axis labels like `F`, `(N)`, `[0,0]`, `Δl (cm)` scattered over millimeter paper
      if (/^(?:F|\(N\)|\[0,0\]|Δ[lL]\s*\(cm\)|\(cm\))$/i.test(ln.text)) {
        continue;
      }

      const canMergeIntoPrev =
        prev &&
        !prev.isHeading &&
        !isHeading &&
        freshUrls.length === 0 &&
        prev.urls.length === 0 &&
        verticalGap >= 0 &&
        verticalGap <= Math.max(19, ln.height * 1.75) &&
        !isNewBlockStartLine(ln.text) &&
        !/[._…]{8,}$/.test(prev.text) &&
        !/[._…]{8,}$/.test(ln.text) &&
        !/^(?:[α-δ]\.|o\s|\[)/i.test(ln.text);

      if (canMergeIntoPrev) {
        prev.text = `${prev.text} ${ln.text}`.replace(/\s{2,}/g, ' ').trim();
      } else {
        mergedBlocks.push({
          sortY: ln.y,
          text: ln.text,
          isBold: ln.isBold,
          isHeading,
          headingLevel: isHeading ? (ln.height >= medianHeight * 1.32 ? 1 : 2) : undefined,
          urls: freshUrls,
        });
      }
    }

    for (const mb of mergedBlocks) {
      pageEvents.push({
        sortY: mb.sortY,
        node: {
          id: makeNodeId('pdf-p', seq++),
          kind: mb.isHeading ? 'heading' : 'paragraph',
          pageIndex: pageIdx,
          text: mb.text,
          isBold: mb.isBold,
          headingLevel: mb.headingLevel,
          urls: mb.urls.length > 0 ? mb.urls : undefined,
        },
      });
    }

    // Include any unused annotation URL once
    for (const a of annotationUrls) {
      if (!a.used && !emittedUrlsOnPage.has(a.url)) {
        emittedUrlsOnPage.add(a.url);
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

    // Sort strictly top-to-bottom (higher PDF Y first)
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
