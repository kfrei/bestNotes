import {
  beginLogicalGeminiOperation,
  callGeminiViaCloudProxy,
  readStoredUserByokGeminiKey,
} from '../../../services/ai/geminiClientProxy';
import { getPrioritizedVisionModels } from '../../../utils/geometryAndAlgorithms';
import { resolveSmartEmbedUrl } from '../types';
import { readDocxWorksheetDocument } from './docxReader';
import type { DraftItemKind, RawWorksheetDocument, WorksheetDraftItem } from './types';

const MAX_AI_PDF_PAGES = 6;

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

interface ExtractedPdfFigure {
  pageNumber: number;
  dataUrl: string;
  width: number;
  height: number;
  /** Approximate vertical position on page (0..100%) to help AI place it accurately */
  yPct: number;
  /** Approximate horizontal position on page (0..100%) */
  xPct: number;
}

function pdfImageObjToDataUrl(imgObj: any): { dataUrl: string; width: number; height: number } | null {
  if (!imgObj) return null;
  try {
    // Modern pdfjs-dist v4+ exposes an ImageBitmap directly on `imgObj.bitmap`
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
    // Fallback: raw Uint8ClampedArray / Uint8Array pixel buffer (`data`, `width`, `height`, `kind`)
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

async function renderPdfPagesForAiVision(file: File): Promise<{
  pageImagesBase64: string[];
  extractedFigures: ExtractedPdfFigure[];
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
  const extractedFigures: ExtractedPdfFigure[] = [];
  const linkSet = new Set<string>();
  const OPS = pdfjsLib.OPS;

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

    const unscaled = page.getViewport({ scale: 1 });
    const targetWidth = pagesToRender >= 4 ? 920 : 1080;
    const scale = Math.min(1.85, Math.max(1.0, targetWidth / Math.max(1, unscaled.width)));
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d', { alpha: false })!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport }).promise;

    // Extract clean raw embedded raster figures directly from `page.objs` (0 overlapping page text!)
    try {
      const opList = await page.getOperatorList();
      const seenObjNames = new Set<string>();

      for (let k = 0; k < opList.fnArray.length; k++) {
        const fn = opList.fnArray[k];
        const args = opList.argsArray[k];
        if (
          (fn === OPS.paintImageXObject || fn === OPS.paintImageXObjectRepeat) &&
          Array.isArray(args) &&
          typeof args[0] === 'string'
        ) {
          const objName = args[0];
          if (seenObjNames.has(objName)) continue;
          seenObjNames.add(objName);

          let rawObj: any = null;
          try {
            rawObj = page.objs.has(objName)
              ? page.objs.get(objName)
              : page.commonObjs.has(objName)
              ? page.commonObjs.get(objName)
              : null;
          } catch {
            rawObj = null;
          }
          const extracted = pdfImageObjToDataUrl(rawObj);
          if (
            extracted &&
            extracted.width >= 72 &&
            extracted.height >= 58 &&
            extracted.width <= 1600 &&
            extracted.height <= 1600
          ) {
            extractedFigures.push({
              pageNumber: pNum,
              dataUrl: extracted.dataUrl,
              width: extracted.width,
              height: extracted.height,
              yPct: 50,
              xPct: 50,
            });
          }
        }
      }
    } catch {
      // ignore operator-list extraction errors on exotic PDFs
    }

    const dataUrl = canvas.toDataURL('image/jpeg', pagesToRender >= 4 ? 0.72 : 0.8);
    const b64 = dataUrl.split(',')[1] || '';
    if (b64) {
      pageImagesBase64.push(b64);
    }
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
    extractedFigures,
    pageCount: totalPages,
    extractedLinks: Array.from(linkSet),
  };
}

function buildWorksheetAiSystemPrompt(
  locale: 'el' | 'en',
  extractedLinks: string[],
  extractedFigures: ExtractedPdfFigure[] = []
): string {
  const linksHint =
    extractedLinks.length > 0
      ? `\nExact clickable URLs found in the document:\n${extractedLinks.map((u) => `- ${u}`).join('\n')}\n`
      : '';
  const figuresHint =
    extractedFigures.length > 0
      ? `\nExact pixel-perfect embedded figures already extracted from the PDF (reference by "figureIndex"):\n${extractedFigures
          .map(
            (f, idx) =>
              `- figureIndex ${idx}: PDF page ${f.pageNumber}, position ~(${f.xPct}% from left, ${f.yPct}% from top), size ${f.width}x${f.height}px`
          )
          .join('\n')}\n`
      : '';

  return `You are an expert Greek/English Physics, Science & STEM teacher converting an existing school worksheet into structured ExplainBoards interactive worksheet blocks.
Analyze the provided worksheet carefully and return ONLY a valid JSON object matching this exact schema:
{
  "title": "Clean worksheet title",
  "items": [
    {
      "kind": "section-header" | "text" | "embed" | "image" | "data-table" | "graph" | "multiple-choice" | "true-false" | "cloze-drag" | "open-response",
      "included": true,
      "title": "Short clean label",
      "bodyText": "Full clean prompt, instructions, or statement (merge wrapped lines into natural sentences!)",
      "embedUrl": "Full https:// URL (ONLY when kind === 'embed', e.g. PhET, YouTube, GeoGebra)",
      "figureIndex": 0,
      "options": ["Option A", "Option B", "Option C"],
      "correctOptionIdx": 0,
      "correctBoolean": true,
      "clozeTemplate": "Sentence with [correct word] inside square brackets for each blank",
      "tableColumns": ["Column 1 header (clean, single-line)", "Column 2 header", "..."],
      "tableRows": [["cell00", "cell01", "..."]],
      "tableLockedCols": [true, true, false],
      "graphXLabel": "X axis label with unit",
      "graphYLabel": "Y axis label with unit",
      "graphXMax": 3.5,
      "graphYMax": 50,
      "graphXColIdx": 2,
      "graphYColIdx": 3,
      "linkToPreviousTable": true
    }
  ]
}

STRICT RULES:
1. Preserve the exact pedagogical language of the worksheet (${locale === 'el' ? 'Greek' : 'English'}) and keep all numbers, units, and physics symbols clean (use Δl, ΔL, F, k, m·g, cm, m, N, N/m, kg).
2. NEVER omit numbered experimental steps, simulation setup instructions (e.g. which tab to open, which checkboxes to tick, spring constant values like 200 N/m or 500 N/m), or ANY student question from the worksheet! Group consecutive numbered procedure steps for the same part into one clean multi-line "text" block placed right before its table or simulation.
3. EXCLUDE ONLY paper-only admin lines ("Ονοματεπώνυμο: ...", "Ημερομηνία", "Αποθηκεύστε στο φάκελο Έγγραφα", running page headers/footers like "Κεφάλαιο 3 ... 2", cover-only decorative pages) — do NOT emit them or set "included": false.
4. For every PhET / YouTube / GeoGebra simulation link, emit ONE "embed" item with the exact full URL (never duplicate the same URL).
5. Map EVERY question accurately to its best interactive block:
   - YES/NO or True/False questions (e.g. "ΝΑΙ/ΟΧΙ", "Σωστό/Λάθος") -> "true-false" with accurate "correctBoolean".
   - Multiple choice questions -> "multiple-choice" with accurate "correctOptionIdx" (double-check physics! E.g. on an I vs V graph with I on the vertical axis, slope = I/V = 1/R, so the steeper line has SMALLER resistance R!).
   - Formula or sentence blanks ("k = ..... N/m", "F = ..... · ΔL") -> "cloze-drag" with "[exact answer]" in square brackets.
   - Open-ended observation, comparison, or conclusion questions with lined answer spaces ("Ποια άλλα ελαστικά σώματα...", "Τι παρατηρείς...", "Ποιο ελατήριο είναι πιο σκληρό;", "Συμπεράσματα") -> "open-response" (keep the exact question text in "bodyText").
6. VISUAL FIGURES & DIAGRAMS IN PDF PAGES ("kind": "image"): ONLY emit an "image" item if it corresponds to one of the listed "figureIndex" values above AND matches the EXACT SAME PDF pageNumber! NEVER place a figure from PDF page 4 inside items from PDF page 1! Place each figure right before the question/instruction on that SAME PDF page that references it, using ONLY "figureIndex": <number>. Never invent bounding boxes!
7. For EVERY table: extract ALL columns (including trailing empty columns meant for students!), merge multi-line column headers cleanly into concise single-line headers, set "tableLockedCols" to true for given/reference columns and false for student-fill columns. Compute and fill the accurate physics/math expected answers in "tableRows" for the student columns so they serve as the hidden auto-grade key!
8. For any graph/plot activity following a table: emit a "graph" item with "linkToPreviousTable": true, set "graphXColIdx" and "graphYColIdx" to the EXACT 0-based column indices of the preceding table to plot, and set "graphXMax" / "graphYMax" to clean rounded limits fitting those columns.
9. Emit clean "section-header" items matching the worksheet's real headings (e.g. title, theory, Part A, Part B, Conclusions) and keep key theory/definitions/formulas intact in readable "text" blocks (concise, not truncated).
10. Return ONLY raw JSON — no markdown fences, no commentary.${linksHint}${figuresHint}`;
}

function buildAiWorksheetGenerationConfig(model: string): Record<string, unknown> {
  if (model.startsWith('gemini-4')) {
    return { responseMimeType: 'application/json', thinkingConfig: { thinkingLevel: 'low' } };
  }
  if (model.includes('lite')) {
    // Flash Lite models (500 RPD each) reject `thinkingConfig` with HTTP 400!
    return { responseMimeType: 'application/json', mediaResolution: 'MEDIA_RESOLUTION_LOW' };
  }
  return { responseMimeType: 'application/json', thinkingConfig: { thinkingBudget: 0 } };
}

async function invokeGeminiJsonCascade(parts: unknown[]): Promise<string> {
  const opId = beginLogicalGeminiOperation('worksheet_import');
  const byokKey = readStoredUserByokGeminiKey();
  const models = getPrioritizedVisionModels();
  const contents = [{ parts }];

  let lastError = 'Αδυναμία επικοινωνίας με το Gemini AI.';
  const triedStatuses: string[] = [];

  for (const model of models) {
    const generationConfig = buildAiWorksheetGenerationConfig(model);

    // 1. Direct BYOK key if user configured one
    if (byokKey) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(byokKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contents, generationConfig }),
          }
        );
        if (res.ok) {
          const data = await res.json();
          const txt = data?.candidates?.[0]?.content?.parts
            ?.map((p: any) => p?.text || '')
            .join('')
            .trim();
          if (txt) return txt;
        } else {
          triedStatuses.push(`${model}:${res.status}`);
          if (res.status === 429) {
            lastError = 'Εξαντλήθηκε προσωρινά το όριο κλήσεων Gemini (429).';
          }
          continue;
        }
      } catch {
        triedStatuses.push(`${model}:net`);
      }
      continue;
    }

    // 2. Secure Cloud Function Proxy (`europe-west1`)
    const proxyRes = await callGeminiViaCloudProxy({
      model,
      contents,
      generationConfig,
      feature: 'worksheet_import',
      operationId: opId,
    });

    if (proxyRes.ok && proxyRes.rawText) {
      return proxyRes.rawText.trim();
    }
    triedStatuses.push(`${model}:${proxyRes.status || 'err'}`);
    if (proxyRes.status === 401) {
      throw new Error('Συνδέσου στον λογαριασμό σου για να χρησιμοποιήσεις την Έξυπνη Εισαγωγή (Gemini AI).');
    }
    if (proxyRes.quotaError === 'ai_daily' || proxyRes.quotaError === 'ai_weekly') {
      throw new Error('Έφτασες το όριο AI κλήσεων του πλάνου σου — δοκίμασε τη λειτουργία «⚡ Χωρίς AI».');
    }
    if (proxyRes.error) {
      lastError = proxyRes.error;
    }
  }

  throw new Error(
    triedStatuses.length > 0 ? `${lastError} (${triedStatuses.slice(0, 4).join(', ')})` : lastError
  );
}

function parseAiJsonResponse(rawText: string): { title?: string; items?: any[] } {
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  return JSON.parse(cleaned);
}

/**
 * Smart Gemini AI worksheet converter: accepts `.pdf` (including scanned PDFs!) or `.docx`,
 * calls the pure Gemini model cascade (`gemini-4-hydrogen` -> Flash -> Flash Lite), and outputs
 * the exact same `WorksheetDraftItem[]` consumed by `WorksheetImportPreviewModal` & `worksheetNotebookBuilder`.
 */
export async function convertWorksheetWithGeminiAi(
  file: File,
  locale: 'el' | 'en' = 'el'
): Promise<{ rawDoc: RawWorksheetDocument; drafts: WorksheetDraftItem[] }> {
  const lower = file.name.toLowerCase();
  const isDocx = lower.endsWith('.docx');

  const parts: unknown[] = [];
  let pageCount = 1;
  let extractedLinks: string[] = [];
  let extractedPdfFigures: ExtractedPdfFigure[] = [];
  const docxEmbeddedImages: Array<{ dataUrl: string; width?: number; height?: number; pageIndex: number }> = [];
  const warnings: string[] = [];

  if (isDocx) {
    const docxRaw = await readDocxWorksheetDocument(file);
    pageCount = docxRaw.pageCount;
    const textSummaryLines: string[] = [];
    for (const n of docxRaw.nodes) {
      if (n.urls) extractedLinks.push(...n.urls);
      if (n.kind === 'image' && n.imageDataUrl) {
        docxEmbeddedImages.push({
          dataUrl: n.imageDataUrl,
          width: n.imageWidth,
          height: n.imageHeight,
          pageIndex: n.pageIndex,
        });
      } else if (n.kind === 'table' && n.tableRows) {
        textSummaryLines.push('[TABLE]');
        n.tableRows.forEach((r) => textSummaryLines.push(`| ${r.join(' | ')} |`));
        textSummaryLines.push('[/TABLE]');
      } else if (n.text) {
        textSummaryLines.push(n.kind === 'heading' ? `## ${n.text}` : n.text);
      }
    }
    extractedLinks = Array.from(new Set(extractedLinks));
    parts.push({ text: buildWorksheetAiSystemPrompt(locale, extractedLinks) });
    parts.push({
      text: `WORKSHEET CONTENT (.docx):\n${textSummaryLines.join('\n').slice(0, 28_000)}`,
    });
  } else {
    const rendered = await renderPdfPagesForAiVision(file);
    pageCount = rendered.pageCount;
    extractedLinks = rendered.extractedLinks;
    extractedPdfFigures = rendered.extractedFigures;
    if (pageCount > MAX_AI_PDF_PAGES) {
      warnings.push(
        `Με το AI αναλύθηκαν οι πρώτες ${MAX_AI_PDF_PAGES} από ${pageCount} σελίδες για ταχύτητα.`
      );
    }
    parts.push({ text: buildWorksheetAiSystemPrompt(locale, extractedLinks, extractedPdfFigures) });
    for (let pIdx = 0; pIdx < rendered.pageImagesBase64.length; pIdx++) {
      parts.push({ text: `--- PDF PAGE ${pIdx + 1} ---` });
      parts.push({
        inlineData: {
          mimeType: 'image/jpeg',
          data: rendered.pageImagesBase64[pIdx],
        },
      });
    }
  }

  const rawJsonText = await invokeGeminiJsonCascade(parts);
  const parsed: any = parseAiJsonResponse(rawJsonText);
  const aiItems: any[] = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.items)
    ? parsed.items
    : Array.isArray(parsed?.blocks)
    ? parsed.blocks
    : Array.isArray(parsed?.elements)
    ? parsed.elements
    : [];

  const drafts: WorksheetDraftItem[] = [];
  let lastTableDraftId: string | undefined;
  const seenEmbedUrls = new Set<string>();
  const usedFigureIndices = new Set<number>();

  for (let idx = 0; idx < aiItems.length; idx++) {
    const raw = aiItems[idx];
    if (!raw || typeof raw !== 'object') continue;
    const kind: DraftItemKind = VALID_KINDS.has(raw.kind) ? raw.kind : 'text';
    const id = makeAiDraftId(kind, idx);
    const included = raw.included !== false;

    if (kind === 'image') {
      const fIdx = typeof raw.figureIndex === 'number' ? Math.round(raw.figureIndex) : -1;
      const fig = fIdx >= 0 && fIdx < extractedPdfFigures.length ? extractedPdfFigures[fIdx] : null;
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
      const cols = rawCols.map((c: any) => String(c ?? '').trim() || 'Στήλη');
      const safeRows = rawRows.length > 0 ? rawRows : [cols.map(() => '')];
      const rows = safeRows.map((r: any) =>
        cols.map((_: string, cIdx: number) => String(Array.isArray(r) ? r[cIdx] ?? '' : '').trim())
      );
      const lockedCols = cols.map((_: string, cIdx: number) =>
        Array.isArray(raw.tableLockedCols) ? Boolean(raw.tableLockedCols[cIdx]) : cIdx < cols.length - 1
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
      // Malformed AI table without columns/rows: fall back cleanly to text instead of a ghost block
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

  // Preserve real embedded DOCX images if any
  docxEmbeddedImages.forEach((img, idx) => {
    drafts.push({
      id: makeAiDraftId('img', idx),
      kind: 'image',
      pageIndex: img.pageIndex,
      included: true,
      title: 'Εικόνα από Word',
      bodyText: '',
      imageDataUrl: img.dataUrl,
      imageWidth: img.width,
      imageHeight: img.height,
    });
  });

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

  return { rawDoc, drafts };
}
