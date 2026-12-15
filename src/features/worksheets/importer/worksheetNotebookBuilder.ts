import {
  A4_LONG_PX,
  A4_SHORT_PX,
  type ImageObject,
  type NotePage,
  type PaperTemplateType,
  type TextObject,
} from '../../../types/note';
import {
  createDefaultClozeBlock,
  createDefaultDataTableBlock,
  createDefaultGraphBlock,
  createDefaultMultipleChoiceBlock,
  createDefaultSectionHeaderBlock,
  createDefaultStudentUploadBlock,
  createDefaultTrueFalseBlock,
  createDefaultYouTubeBlock,
  resolveSmartEmbedUrl,
  type WorksheetBlockObject,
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

function estimateTextHeight(text: string, widthPx: number, fontSize = 16): number {
  const charsPerLine = Math.max(24, Math.floor(widthPx / (fontSize * 0.56)));
  const paragraphs = (text || '').split('\n');
  let lines = 0;
  for (const p of paragraphs) {
    lines += Math.max(1, Math.ceil(p.length / charsPerLine));
  }
  return Math.max(36, lines * Math.round(fontSize * 1.48) + 16);
}

/**
 * Converts reviewed `WorksheetDraftItem[]` into real ExplainBoards `NotePage[]`
 * using 100% existing transparent `WorksheetBlockObject`s, `NotePage.texts`, and `NotePage.images`.
 * Automatically lays out items vertically without overlap, paginates cleanly, and links
 * `GraphWorksheetBlock.linkedTableId` to its preceding `DataTableWorksheetBlock.id`.
 */
export function buildWorksheetPagesFromDrafts(
  drafts: WorksheetDraftItem[],
  options: WorksheetImportOptions,
  template: PaperTemplateType = 'grid',
  paperColor?: string,
  startingPageNumber = 1
): NotePage[] {
  const activeDrafts = drafts.filter((d) => d.included);
  if (activeDrafts.length === 0) return [];

  const pageW = A4_SHORT_PX; // 794px
  const pageH = A4_LONG_PX; // 1123px
  const marginX = 52;
  const contentW = pageW - marginX * 2; // 690px
  const topStartY = 48;
  const bottomLimitY = pageH - 56;
  const gapY = 20;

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

  for (let i = 0; i < activeDrafts.length; i++) {
    const item = activeDrafts[i];
    const isMajorSectionBreak =
      options.paginationMode === 'auto-sections' &&
      item.kind === 'section-header' &&
      cursorY > pageH * 0.42;

    if (item.kind === 'section-header') {
      const h = 54;
      ensureSpace(h + 90, isMajorSectionBreak);
      const blk = createDefaultSectionHeaderBlock(loc, marginX, cursorY, layerId, zOrder++);
      blk.width = contentW;
      blk.height = h;
      blk.fontFamily = 'akrivi';
      blk.title = item.title || item.bodyText || (loc === 'el' ? 'Ενότητα' : 'Section');
      blk.subtitle = '';
      currentPage.worksheetBlocks = [...(currentPage.worksheetBlocks || []), blk];
      draftIdToRealBlockId.set(item.id, blk.id);
      cursorY += h + gapY;
      continue;
    }

    if (item.kind === 'text') {
      const txt = item.bodyText || item.title;
      const h = estimateTextHeight(txt, contentW, 16);
      ensureSpace(h);
      const textObj: TextObject = {
        id: makeId('txt-ws'),
        x: marginX,
        y: cursorY,
        boxWidth: contentW,
        text: txt,
        color: '#1b2a4a',
        fontSize: 18,
        lineHeight: 1.4,
        fontFamily: 'akrivi',
        bold: false,
        textAlign: 'left',
        layerId,
        zOrder: zOrder++,
      };
      currentPage.texts = [...currentPage.texts, textObj];
      cursorY += h + 14;
      continue;
    }

    if (item.kind === 'image' && item.imageDataUrl) {
      const natW = item.imageWidth || 480;
      const natH = item.imageHeight || 280;
      const maxImgW = Math.min(contentW, 560);
      const maxImgH = 340;
      const scale = Math.min(1, maxImgW / natW, maxImgH / natH);
      const w = Math.max(120, Math.round(natW * scale));
      const h = Math.max(80, Math.round(natH * scale));
      ensureSpace(h);
      const imgObj: ImageObject = {
        id: makeId('img-ws'),
        x: Math.round(marginX + (contentW - w) / 2),
        y: cursorY,
        width: w,
        height: h,
        dataUrl: item.imageDataUrl,
        layerId,
        zOrder: zOrder++,
      };
      currentPage.images = [...currentPage.images, imgObj];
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
      const h = iframeH + 128;
      ensureSpace(h);
      const blk = createDefaultYouTubeBlock(loc, embedX, cursorY, layerId, zOrder++);
      blk.width = w;
      blk.height = h;
      blk.fontFamily = 'akrivi';
      blk.title = item.title || resolved.label || 'Προσομοίωση / Βίντεο';
      blk.youtubeUrl = item.embedUrl;
      blk.videoId = resolved.videoId || '';
      currentPage.worksheetBlocks = [...(currentPage.worksheetBlocks || []), blk];
      draftIdToRealBlockId.set(item.id, blk.id);
      cursorY += h + gapY + 14;
      continue;
    }

    if (item.kind === 'data-table' && item.tableColumns && item.tableRows) {
      const rowCount = Math.max(1, item.tableRows.length);
      const h = Math.min(520, 155 + rowCount * 38);
      ensureSpace(h);
      const blk = createDefaultDataTableBlock(loc, marginX, cursorY, layerId, zOrder++);
      blk.width = contentW;
      blk.height = h;
      blk.fontFamily = 'akrivi';
      blk.title = item.title || (loc === 'el' ? 'Πίνακας Δεδομένων' : 'Data Table');
      blk.allowSelfCheck = options.allowSelfCheck;
      blk.columns = [...item.tableColumns];
      const lockedCols = item.tableLockedCols || [];
      blk.rows = item.tableRows.map((r, rIdx) => ({
        id: `r-${rIdx}-${Math.random().toString(36).slice(2, 5)}`,
        cells: item.tableColumns!.map((_, cIdx) => {
          const val = (r[cIdx] || '').trim();
          const colLocked = Boolean(lockedCols[cIdx]);
          return {
            value: val,
            locked: colLocked && val.length > 0,
          };
        }),
      }));
      currentPage.worksheetBlocks = [...(currentPage.worksheetBlocks || []), blk];
      draftIdToRealBlockId.set(item.id, blk.id);
      cursorY += h + gapY + 8;
      continue;
    }

    if (item.kind === 'graph') {
      const h = 430;
      ensureSpace(h);
      const linkedRealId = item.linkedTableDraftId
        ? draftIdToRealBlockId.get(item.linkedTableDraftId)
        : undefined;
      const blk = createDefaultGraphBlock(loc, marginX, cursorY, undefined, layerId, zOrder++);
      blk.width = contentW;
      blk.height = h;
      blk.fontFamily = 'akrivi';
      blk.title = item.title || (loc === 'el' ? 'Διάγραμμα' : 'Graph');
      blk.allowSelfCheck = options.allowSelfCheck;
      blk.linkedTableId = linkedRealId;
      if (typeof item.graphXColIdx === 'number') blk.xColIdx = item.graphXColIdx;
      if (typeof item.graphYColIdx === 'number') blk.yColIdx = item.graphYColIdx;
      blk.xLabel = item.graphXLabel || 'F (N)';
      blk.yLabel = item.graphYLabel || 'Δl (cm)';
      blk.xMax = item.graphXMax || 10;
      blk.yMax = item.graphYMax || 10;
      blk.graphMode = linkedRealId ? 'auto-plot' : 'student-drag';
      currentPage.worksheetBlocks = [...(currentPage.worksheetBlocks || []), blk];
      draftIdToRealBlockId.set(item.id, blk.id);
      cursorY += h + gapY + 12;
      continue;
    }

    if (item.kind === 'multiple-choice') {
      const opts = (item.options && item.options.length >= 2 ? item.options : ['Επιλογή Α', 'Επιλογή Β']);
      const avgOptLen = opts.reduce((a, o) => a + o.length, 0) / opts.length;
      const layout: 'grid' | 'stack' = avgOptLen <= 34 && opts.length <= 4 ? 'grid' : 'stack';
      const promptH = estimateTextHeight(item.bodyText || item.title, contentW - 32, 15);
      const optsH = layout === 'grid' ? Math.ceil(opts.length / 2) * 54 : opts.length * 50;
      const h = Math.min(480, 118 + promptH + optsH);
      ensureSpace(h);
      const blk = createDefaultMultipleChoiceBlock(loc, marginX, cursorY, layerId, zOrder++);
      blk.width = contentW;
      blk.height = h;
      blk.fontFamily = 'akrivi';
      blk.title = item.title || (loc === 'el' ? 'Πολλαπλής Επιλογής' : 'Multiple Choice');
      blk.prompt = item.bodyText || item.title;
      blk.allowSelfCheck = options.allowSelfCheck;
      blk.layout = layout;
      blk.options = opts.map((optText, oIdx) => ({
        id: `opt-${oIdx}-${Math.random().toString(36).slice(2, 5)}`,
        text: optText,
      }));
      const safeKeyIdx = Math.max(0, Math.min(blk.options.length - 1, item.correctOptionIdx ?? 0));
      blk.correctOptionId = blk.options[safeKeyIdx].id;
      currentPage.worksheetBlocks = [...(currentPage.worksheetBlocks || []), blk];
      draftIdToRealBlockId.set(item.id, blk.id);
      cursorY += h + gapY + 8;
      continue;
    }

    if (item.kind === 'true-false') {
      const stmt = item.bodyText || item.title;
      const h = Math.min(260, 140 + estimateTextHeight(stmt, contentW - 32, 15));
      ensureSpace(h);
      const blk = createDefaultTrueFalseBlock(loc, marginX, cursorY, layerId, zOrder++);
      blk.width = contentW;
      blk.height = h;
      blk.fontFamily = 'akrivi';
      blk.title = item.title || (loc === 'el' ? 'Σωστό / Λάθος' : 'True / False');
      blk.statement = stmt;
      blk.correctAnswer = item.correctBoolean ?? true;
      blk.allowSelfCheck = options.allowSelfCheck;
      currentPage.worksheetBlocks = [...(currentPage.worksheetBlocks || []), blk];
      draftIdToRealBlockId.set(item.id, blk.id);
      cursorY += h + gapY + 8;
      continue;
    }

    if (item.kind === 'cloze-drag') {
      const tmpl = item.clozeTemplate || item.bodyText;
      const h = Math.min(320, 162 + estimateTextHeight(tmpl, contentW - 32, 15));
      ensureSpace(h);
      const blk = createDefaultClozeBlock(loc, marginX, cursorY, layerId, zOrder++);
      blk.width = contentW;
      blk.height = h;
      blk.fontFamily = 'akrivi';
      blk.title = item.title || (loc === 'el' ? 'Συμπλήρωση Κενών' : 'Fill in the Blanks');
      blk.template = tmpl;
      blk.distractors = [];
      blk.allowSelfCheck = options.allowSelfCheck;
      currentPage.worksheetBlocks = [...(currentPage.worksheetBlocks || []), blk];
      draftIdToRealBlockId.set(item.id, blk.id);
      cursorY += h + gapY + 8;
      continue;
    }

    if (item.kind === 'open-response') {
      const prompt = item.bodyText || item.title;
      const h = Math.min(280, 185 + estimateTextHeight(prompt, contentW - 32, 15));
      ensureSpace(h);
      const blk = createDefaultStudentUploadBlock(loc, marginX, cursorY, layerId, zOrder++);
      blk.width = contentW;
      blk.height = h;
      blk.fontFamily = 'akrivi';
      blk.title = item.title || (loc === 'el' ? 'Απάντηση Μαθητή' : 'Student Response');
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
