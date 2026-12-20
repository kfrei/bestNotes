import type {
  WorksheetPedagogicalStrategy,
  WorksheetSkillTag,
  WorksheetWorkMode,
} from '../pedagogicalStrategies';
import type { WorksheetHelpMode } from '../types';

export type RawDocNodeKind = 'heading' | 'paragraph' | 'list-item' | 'table' | 'image' | 'link';

export interface RawDocNode {
  id: string;
  kind: RawDocNodeKind;
  pageIndex: number;
  text: string;
  /** True when the majority of runs in this paragraph are bold */
  isBold?: boolean;
  /** Heading level 1..4 when kind === 'heading' */
  headingLevel?: number;
  /** List nesting level 0..3 when kind === 'list-item' */
  listLevel?: number;
  /** Inline URLs found inside this paragraph or link annotation */
  urls?: string[];
  /** Extracted table rows (`rows[0]` is usually header row) */
  tableRows?: string[][];
  /** Embedded image data URL + natural dimensions */
  imageDataUrl?: string;
  imageWidth?: number;
  imageHeight?: number;
}

export interface RawWorksheetDocument {
  fileName: string;
  sourceType: 'docx' | 'pdf';
  title: string;
  pageCount: number;
  isScannedPdf?: boolean;
  warnings: string[];
  nodes: RawDocNode[];
}

export type DraftItemKind =
  | 'section-header'
  | 'text'
  | 'embed'
  | 'data-table'
  | 'graph'
  | 'multiple-choice'
  | 'true-false'
  | 'cloze-drag'
  | 'open-response'
  | 'hypothesis-puzzle'
  | 'image';

export interface WorksheetDraftItem {
  id: string;
  kind: DraftItemKind;
  pageIndex: number;
  included: boolean;
  autoExcludedReason?: string;
  title: string;
  /** Primary question prompt, body text, or subtitle */
  bodyText: string;
  /** Embed URL for `embed` (PhET / YouTube / GeoGebra / etc.) */
  embedUrl?: string;
  embedProviderLabel?: string;
  /** Multiple choice options & selected answer key index */
  options?: string[];
  correctOptionIdx?: number;
  /** True/False answer key */
  correctBoolean?: boolean;
  /** Cloze template with `[word]` slots & extracted word bank */
  clozeTemplate?: string;
  clozeWordBank?: string[];
  /** Extra wrong words mixed into the cloze word bank */
  clozeDistractors?: string[];
  /** Hypothesis puzzle («Όταν αυξάνεται …, τότε …») sentence & wrong alternatives */
  hypothesisSentence?: string;
  hypothesisVerbAlts?: string[];
  hypothesisVariableAlts?: string[];
  /** Table columns, rows, and per-column lock flags (`true` = fixed hint, `false` = student fills) */
  tableColumns?: string[];
  tableRows?: string[][];
  tableLockedCols?: boolean[];
  /** Graph axes & optional link to preceding table draft item */
  graphXLabel?: string;
  graphYLabel?: string;
  graphXMax?: number;
  graphYMax?: number;
  graphXColIdx?: number;
  graphYColIdx?: number;
  linkedTableDraftId?: string;
  /** Embedded figure image */
  imageDataUrl?: string;
  imageWidth?: number;
  imageHeight?: number;
  /** Pedagogical metadata & automatic Albert scaffolding from AI generator */
  pedagogicalStrategy?: WorksheetPedagogicalStrategy;
  skillTag?: WorksheetSkillTag;
  workMode?: WorksheetWorkMode;
  helpMode?: WorksheetHelpMode;
  hintText?: string;
}

export interface WorksheetImportOptions {
  /** Whether gradable blocks allow instant student self-check (`allowSelfCheck`) */
  allowSelfCheck: boolean;
  /** 'auto-sections' starts a new page on major sections or when vertical space fills; 'compact' packs pages tightly */
  paginationMode: 'auto-sections' | 'compact';
  /** 'replace-if-empty' populates current empty page + adds extra pages; 'append' appends new pages after current */
  insertTarget: 'replace-if-empty' | 'append';
  locale: 'el' | 'en';
}
