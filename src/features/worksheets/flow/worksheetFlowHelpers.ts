import type { Notebook } from '../../../types/note';
import type {
  WorksheetBlockObject,
  WorksheetFlowRow,
  WorksheetFlowRowLayout,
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
