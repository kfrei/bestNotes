import {
  A4_LONG_PX,
  A4_SHORT_PX,
  type NotePage,
  type PaperTemplateType,
} from '../../../types/note';
import {
  createDefaultClozeBlock,
  createDefaultDataTableBlock,
  createDefaultGraphBlock,
  createDefaultHypothesisPuzzleBlock,
  createDefaultMultipleChoiceBlock,
  createDefaultRichMediaBlock,
  createDefaultSectionHeaderBlock,
  createDefaultStudentUploadBlock,
  createDefaultTrueFalseBlock,
  createDefaultYouTubeBlock,
  resolveSmartEmbedUrl,
  splitSentenceIntoHypothesisPieces,
} from '../types';
import type { WorksheetDraftItem, WorksheetImportOptions } from './types';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function createFreshWorksheetPage(
  pageNumber: number,
  template: PaperTemplateType = 'grid',
  paperColor?: string
): NotePage {
  return {
    id: makeId('page-ws'),
    title: `Σελίδα ${pageNumber}`,
    template,
    paperColor,
    orientation: 'portrait',
    layers: [{ id: 'layer-1', name: 'Στρώση 1', visible: true, locked: false, opacity: 1 }],
    strokes: [],
    texts: [],
    images: [],
    tapes: [],
    worksheetBlocks: [],
  };
}

function estimateTextHeight(text: string, widthPx: number, fontSize = 15): number {
  const charsPerLine = Math.max(22, Math.floor(widthPx / (fontSize * 0.56)));
  const paragraphs = (text || '').split('\n');
  let lines = 0;
  for (const p of paragraphs) {
    lines += Math.max(1, Math.ceil(p.length / charsPerLine));
  }
  return Math.max(32, lines * Math.round(fontSize * 1.46) + 14);
}

/**
 * Compacts verbose multi-line PDF/Word table column headers so all 4 columns stay crisp & readable
 * (e.g. "Επιμήκυνση ( Δ L ) από το αρχικό μήκος του ελατηρίου ( cm )" -> "Επιμήκυνση ΔL (cm)").
 */
function compactColumnHeader(raw: string): string {
  let s = (raw || '')
    .replace(/\s+/g, ' ')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .replace(/Δ\s+[Ll]/g, 'ΔL')
    .replace(/Δ\s+l/g, 'Δl')
    .trim();
  if (s.length <= 26) return s;

  // Preserve trailing unit like (g), (kg), (N), (cm), (m), (s), (m/s), (N/cm), (V), (A), (Ω), (°C)
  const unitMatch = s.match(/\(([^()]{1,10})\)\s*$/);
  const unit = unitMatch ? `(${unitMatch[1].trim()})` : '';
  let core = unitMatch ? s.slice(0, unitMatch.index).trim() : s;

  // Strip long parenthetical hints such as "(διαίρεση με 1000)" or "(η μάζα σε kg, το g = 10)"
  core = core.replace(/\([^()]{10,}\)/g, '').replace(/\s{2,}/g, ' ').trim();
  // Strip verbose relative clauses ("που επιμηκύνει το ελατήριο", "από το αρχικό μήκος του ελατηρίου")
  core = core
    .replace(/\s+που\s+επιμηκύνει\s+το\s+ελατήριο/gi, '')
    .replace(/\s+από\s+το\s+αρχικό\s+μήκος\s+του\s+ελατηρίου/gi, '')
    .replace(/\s+βαριδιών/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  // Tidy "(m)" -> "m", "(F)" -> "F", "(ΔL)" -> "ΔL" when inline
  core = core.replace(/\(([A-Za-zΔ]{1,3})\)/g, '$1').replace(/\s{2,}/g, ' ').trim();

  const combined = unit && !core.includes(unit) ? `${core} ${unit}`.trim() : core;
  return combined.length > 34 ? `${combined.slice(0, 32).trim()}…` : combined || s;
}

const COLOR_LABEL_DOTS: Array<{ re: RegExp; dot: string }> = [
  { re: /^(?:θαλασσ[ίι]|γαλάζι[οα]|cyan)$/i, dot: '🩵' },
  { re: /^(?:μπλε|blue)$/i, dot: '🔵' },
  { re: /^(?:κόκκιν[οη]|red)$/i, dot: '🔴' },
  { re: /^(?:πράσιν[οη]|green)$/i, dot: '🟢' },
  { re: /^(?:κίτριν[οη]|yellow)$/i, dot: '🟡' },
  { re: /^(?:πορτοκαλ[ίι]|orange)$/i, dot: '🟠' },
  { re: /^(?:μωβ|μοβ|purple)$/i, dot: '🟣' },
];

function decorateColorLabelCell(val: string, colIdx: number): string {
  if (colIdx !== 0 || !val || val.length > 16) return val;
  for (const entry of COLOR_LABEL_DOTS) {
    if (entry.re.test(val)) {
      return `${entry.dot} ${val}`;
    }
  }
  return val;
}

function isZeroReferenceRow(row: string[]): boolean {
  const nonEmpty = row.map((c) => String(c ?? '').trim()).filter(Boolean);
  if (nonEmpty.length === 0) return false;
  return nonEmpty.every((c) => /^0(?:[.,]0+)?$/.test(c));
}

function stripRedundantQuestionNumberPrefix(raw: string): string {
  const s = (raw || '').trim();
  if (!s) return '';
  return s
    .replace(
      /^(?:Ερώτηση|Άσκηση|Δραστηριότητα|Θέμα|Question|Exercise|Task)\s*\d+\s*(?:[:.\-–—]\s*|$)/i,
      ''
    )
    .trim();
}

function looksLikeTopTitle(text: string): boolean {
  const t = (text || '').trim();
  if (!t || t.length > 96 || t.includes('\n')) return false;
  return (
    /φύλλο\s+(?:εργασίας|αξιολόγησης)/i.test(t) ||
    /worksheet/i.test(t) ||
    /ενότητα/i.test(t) ||
    (t.length <= 64 && !/[.?!]$/.test(t))
  );
}

/**
 * Converts reviewed `WorksheetDraftItem[]` into real ExplainBoards `NotePage[]`
 * using 100% existing transparent `WorksheetBlockObject`s, `NotePage.texts`, and `NotePage.images`.
 * Features:
 * - Automatic top `SectionHeaderWorksheetBlock` banner when the worksheet starts with a title
 * - Clean compact table column headers, color-dot labels, `0`-row reference locks & `±8%` check tolerance
 * - Automatic side-by-side 2-column layout pairing a `GraphWorksheetBlock` (right) with 1–2 compact `ClozeDragWorksheetBlock`s (left)
 * - Consecutive instruction `text` merging & zero-orphan pagination
 */
export function buildWorksheetPagesFromDrafts(
  drafts: WorksheetDraftItem[],
  options: WorksheetImportOptions,
  template: PaperTemplateType = 'grid',
  paperColor?: string,
  startingPageNumber = 1
): NotePage[] {
  const rawActive = drafts.filter((d) => d.included);
  if (rawActive.length === 0) return [];

  // Normalize & pre-merge consecutive plain `text` blocks so instructions stay cohesive
  // (while preserving the first item if it is the worksheet title so it becomes a Section Header banner).
  const activeDrafts: WorksheetDraftItem[] = [];
  for (let idx = 0; idx < rawActive.length; idx++) {
    const cur = rawActive[idx];
    if (idx === 0 && cur.kind === 'text' && looksLikeTopTitle(cur.bodyText || cur.title)) {
      activeDrafts.push({
        ...cur,
        kind: 'section-header',
        title: (cur.bodyText || cur.title).replace(/^(\d+)\s+(ΦΥΛΛΟ)/i, '$1ο $2').trim(),
        bodyText: '',
      });
      continue;
    }
    const prev = activeDrafts[activeDrafts.length - 1];
    if (
      cur.kind === 'text' &&
      prev &&
      prev.kind === 'text' &&
      ((prev.bodyText || '').length + (cur.bodyText || '').length) <= 520
    ) {
      prev.bodyText = `${(prev.bodyText || prev.title).trim()}\n${(cur.bodyText || cur.title).trim()}`;
      continue;
    }
    activeDrafts.push({ ...cur });
  }

  const pageW = A4_SHORT_PX; // 794px
  const pageH = A4_LONG_PX; // 1123px
  const marginX = 32;
  const contentW = pageW - marginX * 2; // 730px — spacious for 4-column tables & side-by-side blocks
  const topStartY = 38;
  const bottomLimitY = pageH - 42;
  const gapY = 26;

  const pages: NotePage[] = [];
  let currentPage = createFreshWorksheetPage(startingPageNumber, template, paperColor);
  let cursorY = topStartY;
  let zOrder = 100;
  const draftIdToRealBlockId = new Map<string, string>();

  const pushCurrentAndStartNext = () => {
    pages.push(currentPage);
    currentPage = createFreshWorksheetPage(startingPageNumber + pages.length, template, paperColor);
    cursorY = topStartY;
    zOrder = 100;
  };

  const ensureSpace = (neededH: number, forceBreak = false) => {
    const hasItemsOnPage =
      (currentPage.worksheetBlocks?.length || 0) > 0 ||
      currentPage.texts.length > 0 ||
      currentPage.images.length > 0;
    if (hasItemsOnPage && (forceBreak || cursorY + neededH > bottomLimitY)) {
      pushCurrentAndStartNext();
    }
  };

  const layerId = 'layer-1';
  const loc = options.locale;

  const applyPedagogicalMeta = (blk: any, item: WorksheetDraftItem) => {
    if (item.pedagogicalStrategy) blk.pedagogicalStrategy = item.pedagogicalStrategy;
    if (item.skillTag) blk.skillTag = item.skillTag;
    if (item.workMode) blk.workMode = item.workMode;
    if (item.helpMode && item.helpMode !== 'none') blk.helpMode = item.helpMode;
    if (item.hintText) blk.hintText = item.hintText;
  };

  for (let i = 0; i < activeDrafts.length; i++) {
    const item = activeDrafts[i];
    const isMajorSectionBreak =
      options.paginationMode === 'auto-sections' &&
      item.kind === 'section-header' &&
      cursorY > pageH * 0.45;

    if (item.kind === 'section-header') {
      const isTopBanner = pages.length === 0 && cursorY <= topStartY + 10;
      const h = isTopBanner ? 68 : 54;
      ensureSpace(h + 110, isMajorSectionBreak);
      const blk = createDefaultSectionHeaderBlock(loc, marginX, cursorY, layerId, zOrder++);
      blk.width = contentW;
      blk.height = h;
      blk.fontFamily = 'calligraphic';
      blk.isBold = true;
      blk.titleColor = '#1b2a4a';
      blk.title = item.title || item.bodyText || (loc === 'el' ? 'Ενότητα' : 'Section');
      blk.subtitle = isTopBanner
        ? loc === 'el'
          ? 'Διαδραστικό Φύλλο Εργασίας'
          : 'Interactive Worksheet'
        : '';
      currentPage.worksheetBlocks = [...(currentPage.worksheetBlocks || []), blk];
      draftIdToRealBlockId.set(item.id, blk.id);
      cursorY += h + 18;
      continue;
    }

    if (item.kind === 'text') {
      const txt = (item.bodyText || item.title || '').trim();
      if (!txt) continue;

      // Smart pairing: if the immediately following item is an image, pair text + image inside one RichMedia block!
      const nextItem = activeDrafts[i + 1];
      const pairWithNextImage = Boolean(nextItem && nextItem.kind === 'image' && nextItem.imageDataUrl);

      const textH = estimateTextHeight(txt, contentW - 28, 14);
      let imgExtraH = 0;
      if (pairWithNextImage && nextItem) {
        const natW = nextItem.imageWidth || 480;
        const natH = nextItem.imageHeight || 280;
        const scale = Math.min(1, Math.min(contentW - 28, 520) / natW, 300 / natH);
        imgExtraH = Math.max(90, Math.round(natH * scale)) + 20;
      }
      const h = Math.max(108, 66 + textH + imgExtraH);

      // Avoid leaving a short intro text orphaned at the bottom of a page before a table/graph/embed
      const keepWithNextExtra =
        !pairWithNextImage &&
        nextItem &&
        txt.length <= 220 &&
        (nextItem.kind === 'data-table' || nextItem.kind === 'graph' || nextItem.kind === 'embed')
          ? 180
          : 0;
      ensureSpace(h + keepWithNextExtra);

      const blk = createDefaultRichMediaBlock(loc, marginX, cursorY, layerId, zOrder++);
      blk.width = contentW;
      blk.height = h;
      blk.fontFamily = 'calligraphic';
      blk.title =
        (item.title && item.title.trim() !== txt ? item.title.trim() : '') ||
        (loc === 'el' ? 'Εκφώνηση / Πληροφορίες' : 'Prompt / Context');
      blk.bodyText = txt;
      if (pairWithNextImage && nextItem?.imageDataUrl) {
        blk.imageDataUrl = nextItem.imageDataUrl;
        blk.imageCaption = (nextItem.bodyText || nextItem.title || '').trim() || undefined;
        i += 1; // consumed paired image
      }
      currentPage.worksheetBlocks = [...(currentPage.worksheetBlocks || []), blk];
      draftIdToRealBlockId.set(item.id, blk.id);
      if (pairWithNextImage && nextItem) {
        draftIdToRealBlockId.set(nextItem.id, blk.id);
      }
      cursorY += h + gapY;
      continue;
    }

    if (item.kind === 'image' && item.imageDataUrl) {
      const natW = item.imageWidth || 480;
      const natH = item.imageHeight || 280;
      const maxImgW = Math.min(contentW - 28, 560);
      const maxImgH = 340;
      const scale = Math.min(1, maxImgW / natW, maxImgH / natH);
      const imgH = Math.max(96, Math.round(natH * scale));
      const h = imgH + 74;
      ensureSpace(h);
      const blk = createDefaultRichMediaBlock(loc, marginX, cursorY, layerId, zOrder++);
      blk.width = contentW;
      blk.height = h;
      blk.fontFamily = 'calligraphic';
      blk.title = item.title?.trim() || (loc === 'el' ? 'Εικόνα / Σχήμα' : 'Figure / Image');
      blk.bodyText = '';
      blk.imageDataUrl = item.imageDataUrl;
      blk.imageCaption = (item.bodyText || '').trim() || undefined;
      currentPage.worksheetBlocks = [...(currentPage.worksheetBlocks || []), blk];
      draftIdToRealBlockId.set(item.id, blk.id);
      cursorY += h + gapY;
      continue;
    }

    if (item.kind === 'embed' && item.embedUrl) {
      const resolved = resolveSmartEmbedUrl(item.embedUrl, loc);
      const isInteractiveSim =
        resolved.provider === 'phet' ||
        resolved.provider === 'geogebra' ||
        resolved.provider === 'embed';
      const embedX = isInteractiveSim ? 24 : marginX;
      const w = isInteractiveSim ? pageW - 48 : Math.min(contentW, 660);
      const iframeH = Math.round((w - 24) * (isInteractiveSim ? 10 / 16 : 9 / 16));
      const h = iframeH + 124;
      ensureSpace(h);
      const blk = createDefaultYouTubeBlock(loc, embedX, cursorY, layerId, zOrder++);
      blk.width = w;
      blk.height = h;
      blk.fontFamily = 'calligraphic';
      blk.title = item.title || resolved.label || 'Προσομοίωση / Βίντεο';
      blk.youtubeUrl = item.embedUrl;
      blk.videoId = resolved.videoId || '';
      currentPage.worksheetBlocks = [...(currentPage.worksheetBlocks || []), blk];
      draftIdToRealBlockId.set(item.id, blk.id);
      cursorY += h + gapY + 10;
      continue;
    }

    if (item.kind === 'data-table' && item.tableColumns && item.tableRows) {
      const rowCount = Math.max(1, item.tableRows.length);
      const h = Math.min(480, 124 + rowCount * 34);
      ensureSpace(h);
      const blk = createDefaultDataTableBlock(loc, marginX, cursorY, layerId, zOrder++);
      blk.width = contentW;
      blk.height = h;
      blk.fontFamily = 'calligraphic';
      blk.tolerancePct = 8;
      const compactCols = item.tableColumns.map((c) => compactColumnHeader(c));
      blk.columns = compactCols;
      const cleanedTitle = stripRedundantQuestionNumberPrefix(item.title || '');
      blk.title =
        cleanedTitle && !cleanedTitle.startsWith('Πίνακας Δεδομένων (')
          ? cleanedTitle
          : `${loc === 'el' ? 'Πίνακας Τιμών' : 'Data Table'} (${compactCols.slice(0, 3).join(' · ')})`.slice(0, 68);
      blk.allowSelfCheck = options.allowSelfCheck;
      const lockedCols = item.tableLockedCols || [];
      blk.rows = item.tableRows.map((r, rIdx) => {
        const isZeroRow = rIdx === 0 && isZeroReferenceRow(r);
        return {
          id: `r-${rIdx}-${Math.random().toString(36).slice(2, 5)}`,
          cells: compactCols.map((_, cIdx) => {
            const rawVal = String(r[cIdx] ?? '').trim();
            const displayVal = decorateColorLabelCell(rawVal, cIdx);
            const colLocked = Boolean(lockedCols[cIdx]);
            return {
              value: displayVal,
              locked: (colLocked || isZeroRow) && rawVal.length > 0,
            };
          }),
        };
      });
      currentPage.worksheetBlocks = [...(currentPage.worksheetBlocks || []), blk];
      draftIdToRealBlockId.set(item.id, blk.id);
      cursorY += h + gapY;
      continue;
    }

    if (item.kind === 'graph') {
      // Side-by-side 2-column layout (Mockup style!):
      // If 1 or 2 compact `cloze-drag` items follow immediately (optionally separated by a short 1-line text),
      // place the Cloze cards in the left column and the Graph in the right column so they sit together cleanly!
      const companionClozes: WorksheetDraftItem[] = [];
      let lookIdx = i + 1;
      let skippedShortBridgeText: WorksheetDraftItem | null = null;
      while (lookIdx < activeDrafts.length && companionClozes.length < 2) {
        const cand = activeDrafts[lookIdx];
        if (cand.kind === 'cloze-drag' && (cand.clozeTemplate || cand.bodyText || '').length <= 165) {
          companionClozes.push(cand);
          lookIdx++;
        } else if (
          cand.kind === 'text' &&
          companionClozes.length === 1 &&
          !skippedShortBridgeText &&
          (cand.bodyText || '').length <= 140 &&
          activeDrafts[lookIdx + 1]?.kind === 'cloze-drag'
        ) {
          skippedShortBridgeText = cand;
          lookIdx++;
        } else {
          break;
        }
      }

      const linkedRealId = item.linkedTableDraftId
        ? draftIdToRealBlockId.get(item.linkedTableDraftId)
        : undefined;

      if (companionClozes.length >= 1) {
        const colGap = 14;
        const leftW = 318;
        const rightW = contentW - leftW - colGap; // 398px
        const rightX = marginX + leftW + colGap;
        const clozeHeights = companionClozes.map((c) => {
          const tmpl = c.clozeTemplate || c.bodyText;
          return Math.min(230, 134 + estimateTextHeight(tmpl, leftW - 24, 14));
        });
        const leftTotalH =
          clozeHeights.reduce((a, b) => a + b, 0) + (companionClozes.length - 1) * 12;
        const graphH = Math.max(370, leftTotalH);
        const rowH = Math.max(graphH, leftTotalH);
        ensureSpace(rowH);

        // Place left-column Cloze blocks
        let leftY = cursorY;
        for (let cIdx = 0; cIdx < companionClozes.length; cIdx++) {
          const cItem = companionClozes[cIdx];
          const cH = clozeHeights[cIdx];
          const cBlk = createDefaultClozeBlock(loc, marginX, leftY, layerId, zOrder++);
          cBlk.width = leftW;
          cBlk.height = cH;
          cBlk.fontFamily = 'calligraphic';
          cBlk.title = cItem.title || (loc === 'el' ? 'Συμπλήρωση Κενών' : 'Fill in the Blanks');
          cBlk.template = cItem.clozeTemplate || cItem.bodyText;
          cBlk.distractors = (cItem.clozeDistractors || []).filter((w) => w && w.trim()).slice(0, 6);
          cBlk.allowSelfCheck = options.allowSelfCheck;
          currentPage.worksheetBlocks = [...(currentPage.worksheetBlocks || []), cBlk];
          draftIdToRealBlockId.set(cItem.id, cBlk.id);
          leftY += cH + 12;
        }

        // Place right-column Graph block
        const gBlk = createDefaultGraphBlock(loc, rightX, cursorY, undefined, layerId, zOrder++);
        gBlk.width = rightW;
        gBlk.height = graphH;
        gBlk.fontFamily = 'calligraphic';
        gBlk.title = item.title || (loc === 'el' ? 'Διάγραμμα' : 'Graph');
        gBlk.allowSelfCheck = options.allowSelfCheck;
        gBlk.linkedTableId = linkedRealId;
        if (typeof item.graphXColIdx === 'number') gBlk.xColIdx = item.graphXColIdx;
        if (typeof item.graphYColIdx === 'number') gBlk.yColIdx = item.graphYColIdx;
        gBlk.xLabel = compactColumnHeader(item.graphXLabel || 'F (N)');
        gBlk.yLabel = compactColumnHeader(item.graphYLabel || 'Δl (cm)');
        gBlk.xMax = item.graphXMax || 10;
        gBlk.yMax = item.graphYMax || 10;
        gBlk.graphMode = linkedRealId ? 'auto-plot' : 'student-drag';
        currentPage.worksheetBlocks = [...(currentPage.worksheetBlocks || []), gBlk];
        draftIdToRealBlockId.set(item.id, gBlk.id);

        cursorY += rowH + gapY + 8;
        // Advance past the consumed companion clozes
        i = lookIdx - 1;
        continue;
      }

      const h = 368;
      ensureSpace(h);
      const blk = createDefaultGraphBlock(loc, marginX, cursorY, undefined, layerId, zOrder++);
      blk.width = contentW;
      blk.height = h;
      blk.fontFamily = 'calligraphic';
      blk.title = stripRedundantQuestionNumberPrefix(item.title || '') || (loc === 'el' ? 'Διάγραμμα' : 'Graph');
      blk.allowSelfCheck = options.allowSelfCheck;
      blk.linkedTableId = linkedRealId;
      if (typeof item.graphXColIdx === 'number') blk.xColIdx = item.graphXColIdx;
      if (typeof item.graphYColIdx === 'number') blk.yColIdx = item.graphYColIdx;
      blk.xLabel = compactColumnHeader(item.graphXLabel || 'F (N)');
      blk.yLabel = compactColumnHeader(item.graphYLabel || 'Δl (cm)');
      blk.xMax = item.graphXMax || 10;
      blk.yMax = item.graphYMax || 10;
      blk.graphMode = linkedRealId ? 'auto-plot' : 'student-drag';
      currentPage.worksheetBlocks = [...(currentPage.worksheetBlocks || []), blk];
      draftIdToRealBlockId.set(item.id, blk.id);
      cursorY += h + gapY;
      continue;
    }

    if (item.kind === 'multiple-choice') {
      const opts = (item.options && item.options.length >= 2 ? item.options : ['Επιλογή Α', 'Επιλογή Β']);
      const avgOptLen = opts.reduce((a, o) => a + o.length, 0) / opts.length;
      const layout: 'grid' | 'stack' = avgOptLen <= 34 && opts.length <= 4 ? 'grid' : 'stack';
      const promptH = estimateTextHeight(item.bodyText || item.title, contentW - 36, 15);
      const optsRows = layout === 'grid' ? Math.ceil(opts.length / 2) : opts.length;
      const perRowH = layout === 'grid' ? 40 : 38;
      const wrapThreshold = layout === 'grid' ? 32 : 76;
      const longOptExtra = opts.reduce((acc, o) => acc + (o.length > wrapThreshold ? 18 : 0), 0);
      const h = Math.min(440, 74 + promptH + optsRows * perRowH + longOptExtra);
      ensureSpace(h);
      const blk = createDefaultMultipleChoiceBlock(loc, marginX, cursorY, layerId, zOrder++);
      blk.width = contentW;
      blk.height = h;
      blk.fontFamily = 'calligraphic';
      blk.title = stripRedundantQuestionNumberPrefix(item.title || '');
      blk.prompt = item.bodyText || item.title;
      blk.allowSelfCheck = options.allowSelfCheck;
      blk.layout = layout;
      blk.options = opts.map((optText, oIdx) => ({
        id: `opt-${oIdx}-${Math.random().toString(36).slice(2, 5)}`,
        text: optText,
      }));
      const safeKeyIdx = Math.max(0, Math.min(blk.options.length - 1, item.correctOptionIdx ?? 0));
      blk.correctOptionId = blk.options[safeKeyIdx].id;
      applyPedagogicalMeta(blk, item);
      currentPage.worksheetBlocks = [...(currentPage.worksheetBlocks || []), blk];
      draftIdToRealBlockId.set(item.id, blk.id);
      cursorY += h + gapY;
      continue;
    }

    if (item.kind === 'true-false') {
      const stmt = item.bodyText || item.title;
      const h = Math.min(230, 96 + estimateTextHeight(stmt, contentW - 36, 15));
      ensureSpace(h);
      const blk = createDefaultTrueFalseBlock(loc, marginX, cursorY, layerId, zOrder++);
      blk.width = contentW;
      blk.height = h;
      blk.fontFamily = 'calligraphic';
      blk.title = stripRedundantQuestionNumberPrefix(item.title || '');
      blk.statement = stmt;
      blk.correctAnswer = item.correctBoolean ?? true;
      blk.allowSelfCheck = options.allowSelfCheck;
      applyPedagogicalMeta(blk, item);
      currentPage.worksheetBlocks = [...(currentPage.worksheetBlocks || []), blk];
      draftIdToRealBlockId.set(item.id, blk.id);
      cursorY += h + gapY;
      continue;
    }

    if (item.kind === 'cloze-drag') {
      const tmpl = item.clozeTemplate || item.bodyText;
      const h = Math.min(280, 126 + estimateTextHeight(tmpl, contentW - 36, 15));
      ensureSpace(h);
      const blk = createDefaultClozeBlock(loc, marginX, cursorY, layerId, zOrder++);
      blk.width = contentW;
      blk.height = h;
      blk.fontFamily = 'calligraphic';
      blk.title = stripRedundantQuestionNumberPrefix(item.title || '');
      blk.template = tmpl;
      blk.distractors = (item.clozeDistractors || []).filter((w) => w && w.trim()).slice(0, 6);
      blk.allowSelfCheck = options.allowSelfCheck;
      applyPedagogicalMeta(blk, item);
      currentPage.worksheetBlocks = [...(currentPage.worksheetBlocks || []), blk];
      draftIdToRealBlockId.set(item.id, blk.id);
      cursorY += h + gapY;
      continue;
    }

    if (item.kind === 'hypothesis-puzzle' && (item.hypothesisSentence || item.bodyText)) {
      const sentence = (item.hypothesisSentence || item.bodyText).trim();
      const pieces = splitSentenceIntoHypothesisPieces(sentence);
      const estPiecesW = pieces.reduce((acc, p) => acc + Math.max(54, p.text.length * 8.2 + 26), 0);
      const pieceRows = estPiecesW > contentW - 44 ? 2 : 1;
      const h = 328 + (pieceRows - 1) * 42;
      ensureSpace(h);
      const blk = createDefaultHypothesisPuzzleBlock(loc, marginX, cursorY, layerId, zOrder++);
      blk.width = contentW;
      blk.height = h;
      blk.fontFamily = 'calligraphic';
      blk.title = stripRedundantQuestionNumberPrefix(item.title || '') || (loc === 'el' ? 'Υπόθεση' : 'Hypothesis');
      blk.sentence = sentence;
      blk.pieces = pieces;
      blk.verbAlternatives = (item.hypothesisVerbAlts || []).filter(Boolean).slice(0, 3);
      blk.variableAlternatives = (item.hypothesisVariableAlts || []).filter(Boolean).slice(0, 3);
      blk.gradingMode = 'check';
      blk.allowSelfCheck = options.allowSelfCheck;
      applyPedagogicalMeta(blk, item);
      currentPage.worksheetBlocks = [...(currentPage.worksheetBlocks || []), blk];
      draftIdToRealBlockId.set(item.id, blk.id);
      cursorY += h + gapY;
      continue;
    }

    if (item.kind === 'open-response') {
      const prompt = item.bodyText || item.title;
      const h = Math.min(260, 148 + estimateTextHeight(prompt, contentW - 36, 15));
      ensureSpace(h);
      const blk = createDefaultStudentUploadBlock(loc, marginX, cursorY, layerId, zOrder++);
      blk.width = contentW;
      blk.height = h;
      blk.fontFamily = 'calligraphic';
      blk.title = stripRedundantQuestionNumberPrefix(item.title || '');
      blk.prompt = prompt;
      blk.allowText = true;
      blk.allowSketch = true;
      blk.allowCamera = false;
      blk.allowFile = false;
      blk.allowLink = false;
      blk.allowVoice = false;
      currentPage.worksheetBlocks = [...(currentPage.worksheetBlocks || []), blk];
      draftIdToRealBlockId.set(item.id, blk.id);
      cursorY += h + gapY;
      continue;
    }
  }

  if (
    (currentPage.worksheetBlocks?.length || 0) > 0 ||
    currentPage.texts.length > 0 ||
    currentPage.images.length > 0
  ) {
    pages.push(currentPage);
  }

  return pages;
}

export function countGeneratedWorksheetBlocks(pages: NotePage[]): number {
  return pages.reduce((acc, p) => acc + (p.worksheetBlocks?.length || 0), 0);
}
