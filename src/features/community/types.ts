import type { Notebook } from '../../types/note';

export type CommunityItemKind = 'folder' | 'worksheet' | 'note';

export interface CommunityItem {
  id: string;
  ownerUid?: string;
  hasPayload?: boolean;
  kind: CommunityItemKind;
  title: string;
  description: string;
  authorName: string;
  authorSchool?: string;
  subject: string;
  tags: string[];
  pageCount: number;
  noteCount?: number;
  folderNoteTitles?: string[];
  sizeKb: number;
  createdAt: string;
  likesCount: number;
  downloadsCount: number;
  spineColor: string;
  previewLines: string[];
  thumbnailDataUrl?: string;
  isDemoSeed?: boolean;
  /** Optional real cloned payload when published locally from the teacher's own Library */
  sourceNotebook?: Notebook;
  sourceFolderNotebooks?: Notebook[];
  sourceFolderName?: string;
}
