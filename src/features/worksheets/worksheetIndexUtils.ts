import type { NotePage } from '../../types/note';
import type { WorksheetBlockKind, WorksheetBlockObject } from './types';
import { deriveWorksheetBlockLabel } from './favoriteWorksheetBlocksStore';

export type WorksheetBlockCheckStatus = 'pending' | 'correct' | 'wrong';

export interface WorksheetIndexedItem {
  blockId: string;
  pageId: string;
  pageIdx: number;
  kind: WorksheetBlockKind;
  /** Sequential 1-based number for interactive blocks; null for passive videos */
  number: number | null;
  label: string;
  sectionTitle: string;
  x: number;
  y: number;
}

export interface WorksheetIndexedSection {
  sectionId: string;
  title: string;
  items: WorksheetIndexedItem[];
}

export interface NotebookWorksheetIndex {
  numberByBlockId: Record<string, number>;
  sections: WorksheetIndexedSection[];
  allItems: WorksheetIndexedItem[];
  totalNumbered: number;
}

const STATUS_EVENT = 'eb-worksheet-status-changed';
const statusMap: Record<string, WorksheetBlockCheckStatus> = {};

export function setWorksheetBlockStatus(
  blockId: string,
  status: WorksheetBlockCheckStatus
): void {
  if (statusMap[blockId] === status) return;
  statusMap[blockId] = status;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(STATUS_EVENT, { detail: { blockId, status } }));
  }
}

export function getWorksheetBlockStatusMap(): Record<string, WorksheetBlockCheckStatus> {
  return { ...statusMap };
}

export function subscribeWorksheetStatus(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(STATUS_EVENT, listener);
  return () => window.removeEventListener(STATUS_EVENT, listener);
}

/** Sort blocks in reading order: top-to-bottom (44px row band), then left-to-right */
export function sortWorksheetBlocksReadingOrder(
  blocks: WorksheetBlockObject[]
): WorksheetBlockObject[] {
  return [...blocks].sort((a, b) => {
    const rowA = Math.floor((a.y || 0) / 44);
    const rowB = Math.floor((b.y || 0) / 44);
    if (rowA !== rowB) return rowA - rowB;
    return (a.x || 0) - (b.x || 0);
  });
}

export function computeNotebookWorksheetIndex(
  pages: NotePage[],
  locale: 'el' | 'en'
): NotebookWorksheetIndex {
  const isEl = locale === 'el';
  const defaultSectionTitle = isEl ? 'Γενικά' : 'General';
  const numberByBlockId: Record<string, number> = {};
  const sections: WorksheetIndexedSection[] = [];
  const allItems: WorksheetIndexedItem[] = [];

  let currentSection: WorksheetIndexedSection | null = null;
  let seq = 0;

  const ensureSection = (title: string, sectionId: string) => {
    if (!currentSection) {
      currentSection = { sectionId, title, items: [] };
      sections.push(currentSection);
    }
    return currentSection;
  };

  (pages || []).forEach((page, pageIdx) => {
    const blocks = sortWorksheetBlocksReadingOrder(page.worksheetBlocks || []);
    blocks.forEach((b) => {
      if (b.kind === 'section-header') {
        const cleanTitle = (b.title || '').trim() || (isEl ? 'Ενότητα' : 'Section');
        currentSection = {
          sectionId: b.id,
          title: cleanTitle,
          items: [],
        };
        sections.push(currentSection);
        return;
      }

      const sec = ensureSection(defaultSectionTitle, 'sec-default');
      const isNumbered = b.kind !== 'youtube-video';
      const num = isNumbered ? ++seq : null;
      if (num !== null) {
        numberByBlockId[b.id] = num;
      }

      const item: WorksheetIndexedItem = {
        blockId: b.id,
        pageId: page.id,
        pageIdx,
        kind: b.kind,
        number: num,
        label: deriveWorksheetBlockLabel(b, locale),
        sectionTitle: sec.title,
        x: b.x,
        y: b.y,
      };
      sec.items.push(item);
      allItems.push(item);
    });
  });

  // Drop empty sections only if there are other sections or no items at all
  const nonEmptySections = sections.filter((s) => s.items.length > 0);

  return {
    numberByBlockId,
    sections: nonEmptySections,
    allItems,
    totalNumbered: seq,
  };
}

/** Smoothly scroll to a worksheet block and apply a brief Navy highlight ring */
export function scrollToWorksheetBlock(blockId: string): void {
  if (typeof document === 'undefined') return;
  const el = document.querySelector(`[data-worksheet-block-id="${blockId}"]`) as HTMLElement | null;
  if (!el) return;
  el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
  el.style.transition = 'box-shadow 220ms ease';
  const prevShadow = el.style.boxShadow;
  el.style.boxShadow = '0 0 0 3px rgba(35, 73, 120, 0.55)';
  window.setTimeout(() => {
    el.style.boxShadow = prevShadow;
  }, 1150);
}
