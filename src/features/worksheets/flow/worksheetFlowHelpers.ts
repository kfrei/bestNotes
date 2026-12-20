import {
  A4_LONG_PX,
  A4_SHORT_PX,
  type Notebook,
  type NotePage,
} from '../../../types/note';
import {
  createDefaultRichMediaBlock,
  type WorksheetBlockObject,
  type WorksheetFlowRow,
  type WorksheetFlowRowLayout,
} from '../types';

function makeFlowRowId(seed: number): string {
  return `frow-${Date.now().toString(36)}-${seed}-${Math.random().toString(36).slice(2, 5)}`;
}

/**
 * Collects all worksheet blocks across all pages of a notebook in natural reading order
 * (page 0 -> N, top -> bottom, left -> right).
 */
export function collectAllNotebookWorksheetBlocks(notebook: Notebook): WorksheetBlockObject[] {
  const out: WorksheetBlockObject[] = [];
  for (const page of notebook.pages || []) {
    const sorted = [...(page.worksheetBlocks || [])].sort((a, b) => {
      if (Math.abs(a.y - b.y) > 48) return a.y - b.y;
      return a.x - b.x;
    });
    out.push(...sorted);
  }
  return out;
}

/**
 * Non-destructively converts any existing A4-pages Worksheet notebook into Flow Page rows.
 * Blocks positioned side-by-side on the same page (similar Y) are automatically paired
 * into a 2-column row ('1-1', '1-2', or '2-1') based on their relative widths!
 */
export function buildInitialFlowRowsFromNotebook(notebook: Notebook): WorksheetFlowRow[] {
  const rows: WorksheetFlowRow[] = [];
  let seq = 0;

  for (const page of notebook.pages || []) {
    const blocks = [...(page.worksheetBlocks || [])].sort((a, b) => {
      if (Math.abs(a.y - b.y) > 55) return a.y - b.y;
      return a.x - b.x;
    });

    let i = 0;
    while (i < blocks.length) {
      const a = blocks[i];
      const b = blocks[i + 1];
      const aScale = a.scale ?? 1;
      const bScale = b ? b.scale ?? 1 : 1;
      const aW = (a.width || 400) * aScale;
      const bW = b ? (b.width || 400) * bScale : 0;

      // Pair into a 2-column row if the next block sits side-by-side (similar Y and non-section)
      const isSideBySide =
        Boolean(b) &&
        a.kind !== 'section-header' &&
        b.kind !== 'section-header' &&
        Math.abs(a.y - b.y) <= 70 &&
        b.x >= a.x + Math.min(aW * 0.45, 160);

      if (isSideBySide && b) {
        const ratio = aW / Math.max(1, aW + bW);
        let layout: WorksheetFlowRowLayout = '1-1';
        if (ratio < 0.41) layout = '1-2';
        else if (ratio > 0.59) layout = '2-1';
        rows.push({
          id: makeFlowRowId(seq++),
          layout,
          blockIds: [a.id, b.id],
        });
        i += 2;
      } else {
        rows.push({
          id: makeFlowRowId(seq++),
          layout: '1',
          blockIds: [a.id],
        });
        i += 1;
      }
    }
  }

  return rows;
}

/**
 * Ensures every existing block in the notebook appears in the Flow rows (appends any newly
 * added blocks that aren't in a row yet, and removes stale IDs of deleted blocks).
 */
export function reconcileFlowRows(
  existingRows: WorksheetFlowRow[] | undefined,
  notebook: Notebook
): WorksheetFlowRow[] {
  const allBlocks = collectAllNotebookWorksheetBlocks(notebook);
  const validIds = new Set(allBlocks.map((b) => b.id));

  if (!existingRows || existingRows.length === 0) {
    return buildInitialFlowRowsFromNotebook(notebook);
  }

  const seen = new Set<string>();
  const cleaned: WorksheetFlowRow[] = [];

  for (const row of existingRows) {
    const slotCount = row.layout === '1' ? 1 : 2;
    const nextIds: Array<string | null> = [];
    for (let s = 0; s < slotCount; s++) {
      const id = row.blockIds[s] ?? null;
      if (id && validIds.has(id) && !seen.has(id)) {
        seen.add(id);
        nextIds.push(id);
      } else {
        nextIds.push(null);
      }
    }
    if (nextIds.some((id) => id !== null)) {
      cleaned.push({ ...row, blockIds: nextIds });
    }
  }

  // Append any unplaced blocks as full-width rows
  let seq = cleaned.length;
  for (const blk of allBlocks) {
    if (!seen.has(blk.id)) {
      cleaned.push({
        id: makeFlowRowId(seq++),
        layout: '1',
        blockIds: [blk.id],
      });
    }
  }

  return cleaned;
}

export function getFlowRowColSpans(layout: WorksheetFlowRowLayout): number[] {
  switch (layout) {
    case '1-1':
      return [6, 6];
    case '1-2':
      return [4, 8];
    case '2-1':
      return [8, 4];
    case '1':
    default:
      return [12];
  }
}

function estimateBlockA4Height(blk: WorksheetBlockObject): number {
  if (blk.kind === 'section-header') return 68;
  if (blk.kind === 'true-false') return 155;
  if (blk.kind === 'rich-media') return blk.imageDataUrl ? 340 : 155;
  if (blk.kind === 'sketch-pad') return Math.max(260, (blk.canvasHeight || 220) + 95);
  if (blk.kind === 'variable-control') return Math.max(330, 140 + (blk.variables?.length || 3) * 72);
  if (blk.kind === 'hypothesis-puzzle') return 220;
  if (blk.kind === 'multiple-choice') return Math.max(195, 95 + (blk.options?.length || 4) * 38);
  if (blk.kind === 'cloze-drag') return 200;
  if (blk.kind === 'data-table') return Math.max(210, 95 + (blk.rows?.length || 4) * 36);
  if (blk.kind === 'graph') return 300;
  if (blk.kind === 'youtube-video') return 320;
  if (blk.kind === 'student-upload') return 210;
  return Math.max(180, blk.height || 220);
}

/**
 * Cleanly paginates a Flow Page scenario into crisp A4 portrait pages (943 x 1334 px):
 * - Preserves exact Flow row order and 1/1, 1/2|1/2, 1/3|2/3, 2/3|1/3 column proportions
 * - Never slices a block across page boundaries (leaves clean natural margin at bottom)
 * - Keeps section headers paired with the following row (orphan protection)
 */
export function paginateFlowRowsToA4Pages(notebook: Notebook): NotePage[] {
  const rows = reconcileFlowRows(notebook.worksheetFlowRows, notebook);
  const allBlocks = collectAllNotebookWorksheetBlocks(notebook);
  const byId = new Map<string, WorksheetBlockObject>();
  for (const b of allBlocks) byId.set(b.id, b);

  const firstPg = notebook.pages[0];
  const template = firstPg?.template || 'grid';
  const paperColor = firstPg?.paperColor;
  const layerId = firstPg?.layers?.[0]?.id || 'layer-1';

  const pageW = A4_SHORT_PX; // 943px
  const pageH = A4_LONG_PX; // 1334px
  const marginX = 36;
  const gapX = 20;
  const usableW = pageW - marginX * 2; // 871px
  const topStartY = 48;
  const bottomLimitY = pageH - 54;
  const rowGapY = 22;

  const makeBlankPage = (pageNum: number): NotePage => ({
    id:
      pageNum === 1 && firstPg?.id
        ? firstPg.id
        : `a4-p-${Date.now().toString(36)}-${pageNum}-${Math.random().toString(36).slice(2, 5)}`,
    title: `Σελίδα ${pageNum}`,
    template,
    ...(paperColor ? { paperColor } : {}),
    orientation: 'portrait',
    layers: firstPg?.layers?.length
      ? firstPg.layers.map((l) => ({ ...l }))
      : [{ id: layerId, name: 'Layer 1', visible: true, locked: false, opacity: 1 }],
    strokes: pageNum === 1 ? [...(firstPg?.strokes || [])] : [],
    texts: pageNum === 1 ? [...(firstPg?.texts || [])] : [],
    images: pageNum === 1 ? [...(firstPg?.images || [])] : [],
    tapes: pageNum === 1 ? [...(firstPg?.tapes || [])] : [],
    worksheetBlocks: [],
  });

  if (rows.length === 0) {
    return notebook.pages.length > 0 ? notebook.pages : [makeBlankPage(1)];
  }

  const outPages: NotePage[] = [];
  let curPage = makeBlankPage(1);
  let cursorY = topStartY;
  let zCursor = 130;

  const flushAndNewPage = () => {
    outPages.push(curPage);
    curPage = makeBlankPage(outPages.length + 1);
    cursorY = topStartY;
  };

  for (let rIdx = 0; rIdx < rows.length; rIdx++) {
    const row = rows[rIdx];
    const spans = getFlowRowColSpans(row.layout);
    const rowBlocks = row.blockIds.map((id) => (id ? byId.get(id) : undefined));
    const nonEmpty = rowBlocks.filter(Boolean) as WorksheetBlockObject[];
    if (nonEmpty.length === 0) continue;

    const rowHeight = Math.max(...nonEmpty.map((b) => estimateBlockA4Height(b)));
    const isSectionOnly = nonEmpty.length === 1 && nonEmpty[0].kind === 'section-header';

    // Orphan protection: if a section header would sit alone at the very bottom, push it to next A4 page
    const effectiveNeededH = isSectionOnly ? rowHeight + 190 : rowHeight;
    if (cursorY > topStartY && cursorY + effectiveNeededH > bottomLimitY) {
      flushAndNewPage();
    }

    // Compute exact column X & width for 1/1, 1/2|1/2, 1/3|2/3, 2/3|1/3
    const colCount = spans.length;
    const totalGap = gapX * (colCount - 1);
    let colX = marginX;

    spans.forEach((span, sIdx) => {
      const colW = Math.round(((usableW - totalGap) * span) / 12);
      const blk = rowBlocks[sIdx];
      if (blk) {
        const estH = estimateBlockA4Height(blk);
        const placed: WorksheetBlockObject = {
          ...blk,
          x: colX,
          y: Math.round(cursorY),
          width: colW,
          height: estH,
          scale: 1,
          layerId,
          zOrder: zCursor++,
        };
        curPage.worksheetBlocks = [...(curPage.worksheetBlocks || []), placed];
      }
      colX += colW + gapX;
    });

    cursorY += rowHeight + rowGapY;
  }

  outPages.push(curPage);
  return outPages;
}

/**
 * Promotes legacy canvas `page.texts` and `page.images` (e.g. from older A4 Word/PDF imports)
 * into proper `rich-media` WorksheetBlocks positioned at their original `(x, y)` coordinates,
 * so nothing is ever lost when switching a notebook into Continuous Flow Page mode.
 */
export function promoteLegacyCanvasMediaToFlowBlocks(
  notebook: Notebook,
  locale: 'el' | 'en' = 'el'
): Notebook {
  let changed = false;
  const nextPages = (notebook.pages || []).map((page) => {
    const texts = (page.texts || []).filter((t) => (t.text || '').trim().length > 0);
    const images = (page.images || []).filter((img) => Boolean(img.dataUrl));
    if (texts.length === 0 && images.length === 0) return page;

    changed = true;
    const existingBlocks = [...(page.worksheetBlocks || [])];
    const existingIds = new Set(existingBlocks.map((b) => b.id));
    const layerId = page.layers?.[0]?.id || 'layer-1';
    let maxZ = existingBlocks.reduce((m, b) => Math.max(m, b.zOrder ?? 0), 10);

    for (const t of texts) {
      const targetId = `ws-media-txt-${t.id}`;
      if (existingIds.has(targetId)) continue;
      const blk = createDefaultRichMediaBlock(locale, t.x ?? 48, t.y ?? 48, layerId, ++maxZ);
      blk.id = targetId;
      blk.width = Math.max(320, Math.min(700, t.boxWidth || 620));
      blk.height = 140;
      blk.fontFamily = 'calligraphic';
      blk.title = locale === 'el' ? 'Εκφώνηση / Πληροφορίες' : 'Prompt / Context';
      blk.bodyText = t.text.trim();
      existingBlocks.push(blk);
      existingIds.add(targetId);
    }

    for (const img of images) {
      const targetId = `ws-media-img-${img.id}`;
      if (existingIds.has(targetId)) continue;
      const blk = createDefaultRichMediaBlock(locale, img.x ?? 48, img.y ?? 48, layerId, ++maxZ);
      blk.id = targetId;
      blk.width = Math.max(320, Math.min(700, img.width || 560));
      blk.height = Math.max(180, (img.height || 240) + 72);
      blk.fontFamily = 'calligraphic';
      blk.title = locale === 'el' ? 'Εικόνα / Σχήμα' : 'Figure / Image';
      blk.bodyText = '';
      blk.imageDataUrl = img.dataUrl;
      existingBlocks.push(blk);
      existingIds.add(targetId);
    }

    return {
      ...page,
      texts: [],
      images: [],
      worksheetBlocks: existingBlocks,
    };
  });

  if (!changed) return notebook;
  return {
    ...notebook,
    pages: nextPages,
  };
}
