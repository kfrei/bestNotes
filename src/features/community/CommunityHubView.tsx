import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ClipboardList,
  Copy,
  Eye,
  FileText,
  Folder,
  Globe,
  Heart,
  Loader2,
  Pencil,
  Plus,
  Search,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import type { Notebook } from '../../types/note';
import { getActiveCanvasLocale } from '../../i18n/canvasLocale';
import type { CommunityItem, CommunityItemKind } from './types';
import {
  deleteCommunityItem,
  formatCommunityDate,
  loadCommunityFavorites,
  loadCommunityItems,
  publishCommunityItem,
  toggleCommunityFavorite,
} from './communityLocalStore';
import {
  deleteCommunityItemFromFirestore,
  fetchCommunityItemPayloadFromFirestore,
  fetchCommunityItemsFromFirestore,
  publishCommunityItemToFirestore,
  updateCommunityItemCounterInFirestore,
} from './communityFirestoreService';
import { buildHookeDemoWorksheetPages } from '../worksheets/hookeDemoWorksheetBuilder';

export interface CommunityHubViewProps {
  notebooks: Notebook[];
  showcaseNotebooks: Notebook[];
  showcaseFolderName: string;
  availableFolders: string[];
  currentUserUid: string | null;
  currentUserName: string;
  isAdmin: boolean;
  initialPublishNotebookId?: string | null;
  onClearInitialPublish?: () => void;
  onClose: () => void;
  onOpenSandboxNotebook?: (nb: Notebook) => void;
  onOpenShowcaseNotebook?: (nbId: string) => void;
  onAdminEditCommunityItem?: (item: CommunityItem, resolvedNotebook: Notebook) => void;
  onCloneNotebooksToLibrary: (clones: Notebook[], folderName?: string) => void;
  showToast?: (msg: string) => void;
}

const KIND_META: Record<
  CommunityItemKind,
  { el: string; en: string; badgeCls: string; icon: React.FC<{ className?: string }> }
> = {
  folder: {
    el: 'ΦΑΚΕΛΟΣ',
    en: 'FOLDER',
    badgeCls: 'bg-[#ece9e1] text-[#4a6278] border-[#cfc8ba]',
    icon: Folder,
  },
  worksheet: {
    el: 'ΦΥΛΛΟ ΕΡΓΑΣΙΑΣ',
    en: 'WORKSHEET',
    badgeCls: 'bg-[#dfe7ef] text-[#1b2a4a] border-[#b9c4ce]',
    icon: ClipboardList,
  },
  note: {
    el: 'ΣΗΜΕΙΩΣΗ',
    en: 'NOTE',
    badgeCls: 'bg-[#e8f5ee] text-[#236b47] border-[#9bcbb1]',
    icon: FileText,
  },
};

function estimateNotebookSizeKb(nb: Notebook): number {
  try {
    const bytes = new Blob([JSON.stringify(nb)]).size;
    return Math.max(8, Math.round(bytes / 1024));
  } catch {
    return Math.max(12, (nb.pages?.length || 1) * 18);
  }
}

function detectNotebookKind(nb: Notebook): CommunityItemKind {
  const hasWorksheets = (nb.pages || []).some((p) => (p.worksheetBlocks?.length || 0) > 0);
  return hasWorksheets ? 'worksheet' : 'note';
}

export const CommunityHubView: React.FC<CommunityHubViewProps> = ({
  notebooks,
  showcaseNotebooks,
  showcaseFolderName,
  availableFolders,
  currentUserUid,
  currentUserName,
  isAdmin,
  initialPublishNotebookId,
  onClearInitialPublish,
  onClose,
  onOpenSandboxNotebook,
  onOpenShowcaseNotebook,
  onAdminEditCommunityItem,
  onCloneNotebooksToLibrary,
  showToast,
}) => {
  const locale = getActiveCanvasLocale() === 'el' ? 'el' : 'en';
  const isEl = locale === 'el';

  const [storedItems, setStoredItems] = useState<CommunityItem[]>(() => loadCommunityItems());
  const [isLoadingCloud, setIsLoadingCloud] = useState<boolean>(true);
  const [isPublishingCloud, setIsPublishingCloud] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    void fetchCommunityItemsFromFirestore()
      .then((cloudList) => {
        if (!active) return;
        setStoredItems(cloudList);
      })
      .finally(() => {
        if (active) setIsLoadingCloud(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Combine live Public Showcase folder ("Ιδέες") + Community items
  const items = useMemo<CommunityItem[]>(() => {
    if (!showcaseNotebooks || showcaseNotebooks.length === 0) return storedItems;
    const totalPages = showcaseNotebooks.reduce((acc, n) => acc + (n.pages?.length || 1), 0);
    const totalSizeKb = showcaseNotebooks.reduce((acc, n) => acc + estimateNotebookSizeKb(n), 0);
    const latestIso =
      showcaseNotebooks
        .map((n) => n.updatedAt || '')
        .filter(Boolean)
        .sort()
        .reverse()[0] || new Date().toISOString();

    const ideasFolderItem: CommunityItem = {
      id: 'public-showcase-ideas-folder',
      kind: 'folder',
      title: showcaseFolderName || (isEl ? 'Ιδέες' : 'Ideas'),
      description: isEl
        ? `Επίσημος δημόσιος φάκελος ιδεών με ${showcaseNotebooks.length} έτοιμα διαδραστικά μαθήματα και προσομοιώσεις. Μπορείς να ανοίξεις και να δοκιμάσεις όποιο θέλεις χωρίς να αποθηκεύονται αλλαγές — ή να το κάνεις κλώνο στη Βιβλιοθήκη σου.`
        : `Official public ideas folder with ${showcaseNotebooks.length} ready-made interactive lessons & simulations. Try any notebook freely (edits are not saved) or clone to your Library.`,
      authorName: 'ExplainBoards',
      authorSchool: isEl ? 'Δημόσια Βιβλιοθήκη' : 'Public Showcase',
      subject: isEl ? 'Όλα τα Μαθήματα' : 'All Subjects',
      tags: isEl
        ? ['ιδέες', 'δημόσιο', 'φυσική', 'χημεία', 'βιολογία']
        : ['ideas', 'public', 'physics', 'chemistry', 'biology'],
      pageCount: totalPages,
      noteCount: showcaseNotebooks.length,
      folderNoteTitles: showcaseNotebooks.map((n) => n.title),
      sizeKb: totalSizeKb,
      createdAt: latestIso,
      likesCount: 52,
      downloadsCount: 140,
      spineColor: '#475569',
      previewLines: showcaseNotebooks.slice(0, 3).map((n) => n.title),
      isDemoSeed: true,
      sourceFolderName: showcaseFolderName || (isEl ? 'Ιδέες' : 'Ideas'),
      sourceFolderNotebooks: showcaseNotebooks,
    };

    return [ideasFolderItem, ...storedItems];
  }, [showcaseNotebooks, showcaseFolderName, storedItems, isEl]);
  const [favorites, setFavorites] = useState<Set<string>>(() => loadCommunityFavorites());
  const [searchQuery, setSearchQuery] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | CommunityItemKind>('all');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [activeTagFilter, setActiveTagFilter] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<'newest' | 'popular' | 'size'>('newest');
  const [previewItem, setPreviewItem] = useState<CommunityItem | null>(null);
  const [clonedIds, setClonedIds] = useState<Set<string>>(() => new Set());

  // Publish modal state
  const [showPublishModal, setShowPublishModal] = useState<boolean>(() =>
    Boolean(initialPublishNotebookId)
  );
  const [publishMode, setPublishMode] = useState<'notebook' | 'folder'>('notebook');
  const [selectedNotebookId, setSelectedNotebookId] = useState<string>(
    () => initialPublishNotebookId || notebooks[0]?.id || ''
  );
  const [selectedFolder, setSelectedFolder] = useState<string>(() => availableFolders[0] || '');
  const [pubTitle, setPubTitle] = useState<string>(() => {
    const found = notebooks.find((n) => n.id === initialPublishNotebookId);
    return found?.title || '';
  });
  const [pubDescription, setPubDescription] = useState('');
  const [pubSubject, setPubSubject] = useState('Φυσική');
  const [pubTagsText, setPubTagsText] = useState('');
  const [pubSchool, setPubSchool] = useState('');

  // Collect top tags for quick filter strip
  const topTags = useMemo(() => {
    const counts = new Map<string, number>();
    items.forEach((it) => {
      it.tags.forEach((t) => {
        const clean = t.replace(/^#/, '').trim().toLowerCase();
        if (clean) counts.set(clean, (counts.get(clean) || 0) + 1);
      });
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);
  }, [items]);

  const kindCounts = useMemo(() => {
    let folder = 0;
    let worksheet = 0;
    let note = 0;
    items.forEach((it) => {
      if (it.kind === 'folder') folder++;
      else if (it.kind === 'worksheet') worksheet++;
      else note++;
    });
    return { all: items.length, folder, worksheet, note };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = items.filter((it) => {
      if (kindFilter !== 'all' && it.kind !== kindFilter) return false;
      if (onlyFavorites && !favorites.has(it.id)) return false;
      if (
        activeTagFilter &&
        !it.tags.some((t) => t.replace(/^#/, '').toLowerCase() === activeTagFilter) &&
        it.subject.toLowerCase() !== activeTagFilter
      ) {
        return false;
      }
      if (!q) return true;
      const hay = [
        it.title,
        it.description,
        it.authorName,
        it.authorSchool || '',
        it.subject,
        ...it.tags.map((t) => `#${t.replace(/^#/, '')}`),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'popular') return b.likesCount - a.likesCount;
      if (sortBy === 'size') return b.sizeKb - a.sizeKb;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [items, kindFilter, onlyFavorites, favorites, activeTagFilter, searchQuery, sortBy]);

  const handleToggleFav = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const wasFav = favorites.has(id);
    const next = toggleCommunityFavorite(id);
    setFavorites(new Set(next));
    const target = items.find((it) => it.id === id);
    if (target && !target.isDemoSeed && currentUserUid && id !== 'public-showcase-ideas-folder') {
      const nextLikes = Math.max(0, target.likesCount + (wasFav ? -1 : 1));
      void updateCommunityItemCounterInFirestore(id, { likesCount: nextLikes });
    }
  };

  const handleDeleteItem = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (id === 'public-showcase-ideas-folder') return;
    const target = items.find((it) => it.id === id);
    try {
      if (target && !target.isDemoSeed) {
        await deleteCommunityItemFromFirestore(id);
      }
    } catch (err) {
      console.warn('[Community] Cloud delete error:', err);
    }
    deleteCommunityItem(id);
    setStoredItems((prev) => prev.filter((c) => c.id !== id));
    if (previewItem?.id === id) setPreviewItem(null);
    showToast?.(isEl ? '🗑️ Αφαιρέθηκε από την Κοινότητα.' : '🗑️ Removed from Community.');
  };

  const resolveItemWithPayload = async (item: CommunityItem): Promise<CommunityItem> => {
    if (
      item.hasPayload &&
      !item.sourceNotebook &&
      (!item.sourceFolderNotebooks || item.sourceFolderNotebooks.length === 0)
    ) {
      const payload = await fetchCommunityItemPayloadFromFirestore(item.id);
      if (payload) {
        return {
          ...item,
          sourceNotebook: payload.sourceNotebook,
          sourceFolderNotebooks: payload.sourceFolderNotebooks,
        };
      }
    }
    return item;
  };

  /** Build an ephemeral sandbox Notebook for Read-Only / Try mode (NEVER saved to Library or Cloud) */
  const handleOpenSandboxItem = async (rawItem: CommunityItem) => {
    const item = await resolveItemWithPayload(rawItem);
    const nowIso = new Date().toISOString();
    if (item.id === 'public-showcase-ideas-folder' && item.sourceFolderNotebooks?.[0]) {
      onOpenShowcaseNotebook?.(item.sourceFolderNotebooks[0].id);
      setPreviewItem(null);
      return;
    }
    if (item.id === 'seed-hooke-worksheet') {
      const hookeNb: Notebook = {
        id: `sandbox-hooke-${Date.now()}`,
        title: item.title,
        folder: '',
        tags: item.tags,
        coverColor: item.spineColor,
        updatedAt: nowIso,
        pages: buildHookeDemoWorksheetPages([], locale),
      };
      onOpenSandboxNotebook?.(hookeNb);
      setPreviewItem(null);
      return;
    }
    if (item.sourceNotebook) {
      onOpenSandboxNotebook?.({
        ...JSON.parse(JSON.stringify(item.sourceNotebook)),
        id: `sandbox-${Date.now()}`,
      });
      setPreviewItem(null);
      return;
    }
    if (item.sourceFolderNotebooks?.[0]) {
      onOpenSandboxNotebook?.({
        ...JSON.parse(JSON.stringify(item.sourceFolderNotebooks[0])),
        id: `sandbox-${Date.now()}`,
      });
      setPreviewItem(null);
      return;
    }
    onOpenSandboxNotebook?.({
      id: `sandbox-${Date.now()}`,
      title: item.title,
      folder: '',
      tags: item.tags,
      coverColor: item.spineColor,
      updatedAt: nowIso,
      pages: [
        {
          id: `sandbox-p-${Date.now()}`,
          title: item.title,
          template: 'grid',
          strokes: [],
          images: [],
          texts: [],
          tapes: [],
          layers: [{ id: 'layer-1', name: isEl ? 'Επίπεδο 1' : 'Layer 1', visible: true, locked: false, opacity: 1 }],
        },
      ],
    });
    setPreviewItem(null);
  };

  /** Admin: open any Community item (including Hooke demo) directly in the Editor so edits auto-save globally for everyone */
  const handleAdminEditItem = async (rawItem: CommunityItem) => {
    if (!isAdmin || !onAdminEditCommunityItem) return;
    const item = await resolveItemWithPayload(rawItem);
    const nowIso = new Date().toISOString();
    let nb: Notebook;
    if (item.sourceNotebook) {
      nb = JSON.parse(JSON.stringify(item.sourceNotebook));
    } else if (item.id === 'seed-hooke-worksheet') {
      nb = {
        id: item.id,
        title: item.title,
        folder: '',
        tags: item.tags,
        coverColor: item.spineColor,
        updatedAt: nowIso,
        pages: buildHookeDemoWorksheetPages([], locale),
      };
    } else {
      nb = {
        id: item.id,
        title: item.title,
        folder: '',
        tags: item.tags,
        coverColor: item.spineColor,
        updatedAt: nowIso,
        pages: [
          {
            id: `p-${Date.now()}`,
            title: item.title,
            template: 'grid',
            strokes: [],
            images: [],
            texts: [],
            tapes: [],
            layers: [{ id: 'layer-1', name: isEl ? 'Επίπεδο 1' : 'Layer 1', visible: true, locked: false, opacity: 1 }],
          },
        ],
      };
    }
    onAdminEditCommunityItem(item, nb);
    setPreviewItem(null);
  };

  const handleCloneToLibrary = async (rawItem: CommunityItem) => {
    const item = await resolveItemWithPayload(rawItem);
    const nowIso = new Date().toISOString();
    const clones: Notebook[] = [];
    let targetFolder: string | undefined;

    if (item.kind === 'folder') {
      targetFolder = item.title;
      if (item.sourceFolderNotebooks && item.sourceFolderNotebooks.length > 0) {
        item.sourceFolderNotebooks.forEach((src, i) => {
          clones.push({
            ...JSON.parse(JSON.stringify(src)),
            id: `comm-clone-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
            folder: targetFolder,
            createdAt: nowIso,
            updatedAt: nowIso,
          });
        });
      } else {
        const titles = item.folderNoteTitles || [item.title];
        titles.forEach((t, i) => {
          clones.push({
            id: `comm-clone-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
            title: t,
            folder: targetFolder || '',
            tags: item.tags,
            coverColor: item.spineColor,
            updatedAt: nowIso,
            pages: [
              {
                id: `page-${Date.now()}-${i}`,
                title: t,
                template: 'grid',
                strokes: [],
                images: [],
                texts: [],
                tapes: [],
                layers: [{ id: 'layer-1', name: isEl ? 'Επίπεδο 1' : 'Layer 1', visible: true, locked: false, opacity: 1 }],
              },
            ],
          });
        });
      }
    } else if (item.id === 'seed-hooke-worksheet') {
      const hookePages = buildHookeDemoWorksheetPages([], locale);
      clones.push({
        id: `comm-clone-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: item.title,
        folder: '',
        tags: item.tags,
        coverColor: item.spineColor,
        updatedAt: nowIso,
        pages: hookePages,
      });
    } else if (item.sourceNotebook) {
      clones.push({
        ...JSON.parse(JSON.stringify(item.sourceNotebook)),
        id: `comm-clone-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: `${item.title}`,
        folder: '',
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    } else {
      clones.push({
        id: `comm-clone-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: item.title,
        folder: '',
        tags: item.tags,
        coverColor: item.spineColor,
        updatedAt: nowIso,
        pages: [
          {
            id: `page-${Date.now()}`,
            title: item.title,
            template: 'grid',
            strokes: [],
            images: [],
            texts: [],
            tapes: [],
            layers: [{ id: 'layer-1', name: isEl ? 'Επίπεδο 1' : 'Layer 1', visible: true, locked: false, opacity: 1 }],
          },
        ],
      });
    }

    onCloneNotebooksToLibrary(clones, targetFolder);
    setClonedIds((prev) => new Set(prev).add(item.id));
    showToast?.(
      isEl
        ? item.kind === 'folder'
          ? `📁 Ο φάκελος «${item.title}» (${clones.length} σημειώσεις) αντιγράφηκε στη Βιβλιοθήκη σου!`
          : `✅ Το «${item.title}» αντιγράφηκε στη Βιβλιοθήκη σου!`
        : `✅ Cloned "${item.title}" to your Library!`
    );
  };

  const handleOpenPublishModal = () => {
    const firstNb = notebooks[0];
    setPublishMode('notebook');
    setSelectedNotebookId(firstNb?.id || '');
    setPubTitle(firstNb?.title || '');
    setPubDescription('');
    setPubTagsText((firstNb?.tags || []).join(', '));
    setShowPublishModal(true);
  };

  const handleSubmitPublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserUid) {
      showToast?.(
        isEl
          ? '🔒 Συνδέσου στον λογαριασμό σου για να δημοσιεύσεις στην Κοινότητα.'
          : '🔒 Sign in to publish to the Community.'
      );
      return;
    }
    const parsedTags = pubTagsText
      .split(/[,\s#]+/)
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 6);

    const nowIso = new Date().toISOString();
    let newItem: CommunityItem;

    if (publishMode === 'folder') {
      const folderNbs = notebooks.filter(
        (n) => (n.folder || '').trim() === selectedFolder || (n.folder || '').startsWith(`${selectedFolder}/`)
      );
      if (!selectedFolder || folderNbs.length === 0) {
        showToast?.(isEl ? 'Επίλεξε έναν φάκελο με σημειώσεις.' : 'Select a non-empty folder.');
        return;
      }
      const totalPages = folderNbs.reduce((acc, n) => acc + (n.pages?.length || 1), 0);
      const totalSize = folderNbs.reduce((acc, n) => acc + estimateNotebookSizeKb(n), 0);
      newItem = {
        id: `comm-folder-${Date.now()}`,
        ownerUid: currentUserUid,
        hasPayload: true,
        kind: 'folder',
        title: pubTitle.trim() || selectedFolder,
        description:
          pubDescription.trim() ||
          (isEl
            ? `Ολοκληρωμένος φάκελος με ${folderNbs.length} σημειώσεις.`
            : `Complete folder with ${folderNbs.length} notebooks.`),
        authorName: currentUserName || (isEl ? 'Καθηγητής' : 'Teacher'),
        authorSchool: pubSchool.trim() || undefined,
        subject: pubSubject,
        tags: parsedTags.length > 0 ? parsedTags : [pubSubject.toLowerCase()],
        pageCount: totalPages,
        noteCount: folderNbs.length,
        folderNoteTitles: folderNbs.map((n) => n.title),
        sizeKb: totalSize,
        createdAt: nowIso,
        likesCount: 1,
        downloadsCount: 0,
        spineColor: '#4a6278',
        previewLines: folderNbs.slice(0, 3).map((n) => n.title),
        sourceFolderName: selectedFolder,
        sourceFolderNotebooks: folderNbs,
      };
    } else {
      const nb = notebooks.find((n) => n.id === selectedNotebookId);
      if (!nb) {
        showToast?.(isEl ? 'Επίλεξε μία σημείωση ή φύλλο εργασίας.' : 'Select a notebook or worksheet.');
        return;
      }
      const kind = detectNotebookKind(nb);
      newItem = {
        id: `comm-nb-${Date.now()}`,
        ownerUid: currentUserUid,
        hasPayload: true,
        kind,
        title: pubTitle.trim() || nb.title,
        description:
          pubDescription.trim() ||
          (isEl
            ? kind === 'worksheet'
              ? 'Διαδραστικό φύλλο εργασίας έτοιμο για χρήση στην τάξη.'
              : 'Οργανωμένες σημειώσεις μαθήματος.'
            : 'Ready-to-use classroom material.'),
        authorName: currentUserName || (isEl ? 'Καθηγητής' : 'Teacher'),
        authorSchool: pubSchool.trim() || undefined,
        subject: pubSubject,
        tags: parsedTags.length > 0 ? parsedTags : nb.tags || [pubSubject.toLowerCase()],
        pageCount: nb.pages?.length || 1,
        sizeKb: estimateNotebookSizeKb(nb),
        createdAt: nowIso,
        likesCount: 1,
        downloadsCount: 0,
        spineColor: nb.coverColor || (kind === 'worksheet' ? '#234978' : '#18a572'),
        previewLines: [nb.title, `${nb.pages?.length || 1} ${isEl ? 'σελ.' : 'pg.'}`],
        sourceNotebook: nb,
      };
    }

    setIsPublishingCloud(true);
    try {
      await publishCommunityItemToFirestore(newItem, currentUserUid);
      publishCommunityItem(newItem);
      setStoredItems((prev) => [newItem, ...prev.filter((c) => c.id !== newItem.id)]);
      setShowPublishModal(false);
      onClearInitialPublish?.();
      showToast?.(
        isEl
          ? '🌐 Δημοσιεύτηκε δημόσια στην Κοινότητα του ExplainBoards!'
          : '🌐 Published live to the ExplainBoards Community!'
      );
    } catch (err) {
      console.error('[Community] Publish to Firestore failed:', err);
      showToast?.(
        isEl
          ? '⚠️ Αποτυχία δημοσίευσης στο Cloud. Δοκίμασε ξανά.'
          : '⚠️ Cloud publish failed. Please try again.'
      );
    } finally {
      setIsPublishingCloud(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Action & Local Preview Notice Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-[#fdfbf7] border border-slate-200/90 text-xs font-bold text-[#4a6278] hover:text-[#1b2a4a] shadow-2xs transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{isEl ? 'Πίσω στη Βιβλιοθήκη' : 'Back to Library'}</span>
          </button>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#dfe7ef]/80 border border-[#b9c4ce] text-[11px] font-bold text-[#1b2a4a]">
            {isLoadingCloud ? (
              <Loader2 className="w-3.5 h-3.5 text-[#234978] animate-spin" />
            ) : (
              <Globe className="w-3.5 h-3.5 text-[#234978]" />
            )}
            <span>{isEl ? 'Κοινότητα Καθηγητών' : 'Teachers Community'}</span>
          </span>
        </div>

        <button
          type="button"
          onClick={handleOpenPublishModal}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1b2a4a] hover:bg-[#234978] text-white text-xs font-bold shadow-xs transition cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{isEl ? 'Μοιράσου Μάθημα' : 'Share Lesson'}</span>
        </button>
      </div>

      {/* Search Bar + Favorites + Sort (matches Library white bar) */}
      <div className="rounded-2xl bg-white/95 border border-slate-200/90 shadow-xs p-2.5 space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isEl
                  ? 'Αναζήτηση σε μαθήματα, φακέλους, #tags ή καθηγητή...'
                  : 'Search lessons, folders, #tags or teacher...'
              }
              className="w-full pl-9 pr-8 py-2 rounded-xl bg-slate-50/90 border border-slate-200/90 text-sm text-[#1b2a4a] placeholder:text-slate-400 focus:outline-none focus:border-[#234978] focus:bg-white transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setOnlyFavorites((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-bold transition cursor-pointer ${
              onlyFavorites
                ? 'bg-[#7f1d2d] border-[#7f1d2d] text-white shadow-xs'
                : 'bg-white hover:bg-[#fdfbf7] border-slate-200 text-[#4a6278] hover:text-[#1b2a4a]'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${onlyFavorites ? 'fill-current' : ''}`} />
            <span>
              {isEl ? 'Αγαπημένα' : 'Favorites'} ({favorites.size})
            </span>
          </button>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'newest' | 'popular' | 'size')}
            className="px-2.5 py-2 rounded-lg bg-white border border-slate-200 text-xs font-bold text-[#4a6278] focus:outline-none focus:border-[#234978] cursor-pointer"
          >
            <option value="newest">{isEl ? 'Πιο πρόσφατα' : 'Newest'}</option>
            <option value="popular">{isEl ? 'Πιο δημοφιλή' : 'Most liked'}</option>
            <option value="size">{isEl ? 'Μέγεθος' : 'Size'}</option>
          </select>
        </div>

        {/* Type Filter Strip + Tag Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: isEl ? `Όλα (${kindCounts.all})` : `All (${kindCounts.all})` },
              { id: 'folder', label: isEl ? `Φάκελοι (${kindCounts.folder})` : `Folders (${kindCounts.folder})` },
              {
                id: 'worksheet',
                label: isEl ? `Φύλλα Εργασίας (${kindCounts.worksheet})` : `Worksheets (${kindCounts.worksheet})`,
              },
              { id: 'note', label: isEl ? `Σημειώσεις (${kindCounts.note})` : `Notes (${kindCounts.note})` },
            ] as const
          ).map((tab) => {
            const active = kindFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setKindFilter(tab.id)}
                className={`px-2.5 py-1 rounded-md border text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'bg-[#1b2a4a] border-[#1b2a4a] text-white shadow-2xs'
                    : 'bg-[#fdfbf7] hover:bg-white border-[#dfd8cb] text-[#4a6278] hover:text-[#1b2a4a]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}

          {topTags.length > 0 && <span className="text-slate-300 mx-1">|</span>}

          {topTags.map(([tag, count]) => {
            const active = activeTagFilter === tag;
            return (
              <button
                key={tag}
                type="button"
                onClick={() => setActiveTagFilter(active ? null : tag)}
                className={`px-2 py-0.5 rounded-[5px] border text-[11px] font-bold transition cursor-pointer ${
                  active
                    ? 'bg-[#234978] border-[#234978] text-white'
                    : 'bg-[#f4f1ea] hover:bg-[#ece9e1] border-[#dfd8cb] text-[#4a6278]'
                }`}
              >
                #{tag} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* White Thumbnail Cards Grid (Matching Library Signature Card Style) */}
      {filteredItems.length === 0 ? (
        <div className="rounded-2xl bg-white/90 border border-dashed border-[#cfc8ba] p-10 text-center space-y-2">
          <BookOpen className="w-8 h-8 text-[#5c768d]/60 mx-auto" />
          <div className="text-sm font-bold text-[#1b2a4a]">
            {isEl ? 'Δεν βρέθηκαν μαθήματα με αυτά τα φίλτρα' : 'No matching community lessons found'}
          </div>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setKindFilter('all');
              setOnlyFavorites(false);
              setActiveTagFilter(null);
            }}
            className="px-3 py-1.5 rounded-lg bg-[#ece9e1] hover:bg-[#dfd8cb] text-xs font-bold text-[#1b2a4a] transition cursor-pointer"
          >
            {isEl ? 'Καθαρισμός φίλτρων' : 'Reset filters'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3">
          {filteredItems.map((item) => {
            const meta = KIND_META[item.kind];
            const KindIcon = meta.icon;
            const isFav = favorites.has(item.id);
            const isCloned = clonedIds.has(item.id);
            const displayLikes = item.likesCount + (isFav ? 1 : 0);

            return (
              <div
                key={item.id}
                onClick={() => setPreviewItem(item)}
                className="group relative rounded-2xl bg-white border border-slate-200/85 hover:border-[#b9c4ce] shadow-2xs hover:shadow-md transition-all p-2.5 flex items-center gap-2.5 cursor-pointer"
              >
                {/* Compact Miniature Thumbnail (matching RecentlyOpenedStrip proportions) */}
                <div className="relative w-[56px] h-[76px] shrink-0">
                  {item.kind === 'folder' && (
                    <div className="absolute -top-1 left-1.5 right-1.5 h-1.5 rounded-t-sm bg-[#dfd8cb] border border-b-0 border-[#cfc8ba]" />
                  )}
                  <div className="relative w-full h-full rounded-lg border border-slate-200/90 bg-[#fdfbf7] overflow-hidden flex shadow-2xs">
                    <div style={{ backgroundColor: item.spineColor }} className="w-2 shrink-0" />
                    <div
                      className="flex-1 p-1 flex flex-col justify-between"
                      style={{
                        backgroundImage:
                          'linear-gradient(to right, rgba(207,200,186,0.32) 1px, transparent 1px), linear-gradient(to bottom, rgba(207,200,186,0.32) 1px, transparent 1px)',
                        backgroundSize: '8px 8px',
                      }}
                    >
                      <div className="space-y-0.5">
                        {item.previewLines.slice(0, 2).map((line, i) => (
                          <div
                            key={i}
                            className={`text-[7.5px] leading-tight truncate ${
                              i === 0 ? 'font-extrabold text-[#1b2a4a]' : 'font-semibold text-[#5c768d]'
                            }`}
                          >
                            {line}
                          </div>
                        ))}
                      </div>
                      <div className="text-[7.5px] font-bold text-[#4a6278] bg-[#ece9e1]/90 rounded px-0.5 py-0.2 text-center truncate">
                        {item.kind === 'folder'
                          ? `${item.noteCount || 1} ${isEl ? 'αρχ.' : 'files'}`
                          : `${item.pageCount} ${isEl ? 'σελ.' : 'pg.'}`}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Compact Metadata Column */}
                <div className="flex-1 min-w-0 flex flex-col justify-between min-h-[76px] py-0.5">
                  <div className="space-y-1">
                    {/* Top Pill Row: Type Badge + Favorite + Hover Admin Delete */}
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] border text-[9px] font-extrabold tracking-wide truncate ${meta.badgeCls}`}
                      >
                        <KindIcon className="w-2.5 h-2.5 shrink-0" />
                        <span className="truncate">
                          {isEl ? meta.el : meta.en}
                          {item.kind === 'folder' && item.noteCount ? ` · ${item.noteCount}` : ''}
                        </span>
                      </span>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => handleToggleFav(e, item.id)}
                          className={`inline-flex items-center gap-0.5 px-1 py-0.5 rounded-[5px] text-[10px] font-bold transition cursor-pointer ${
                            isFav
                              ? 'text-[#7f1d2d] bg-[#f8ecee]'
                              : 'text-slate-400 hover:text-[#7f1d2d] hover:bg-[#f8ecee]/60'
                          }`}
                          title={isEl ? 'Αγαπημένο' : 'Favorite'}
                        >
                          <Heart className={`w-2.5 h-2.5 ${isFav ? 'fill-current' : ''}`} />
                          <span>{displayLikes}</span>
                        </button>

                        {(isAdmin || (currentUserUid && item.ownerUid === currentUserUid)) &&
                          item.id !== 'public-showcase-ideas-folder' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              void handleDeleteItem(e, item.id);
                            }}
                            className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-slate-400 hover:text-[#7f1d2d] transition cursor-pointer"
                            title={isEl ? 'Διαγραφή από Κοινότητα' : 'Delete from Community'}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Clean 2-Line Title */}
                    <h3 className="text-[12.5px] font-bold text-[#1b2a4a] leading-snug line-clamp-2 group-hover:text-[#234978] transition-colors">
                      {item.title}
                    </h3>
                  </div>

                  {/* Bottom Subtle Row: Size, Date, First Tag & Quick Clone */}
                  <div className="flex items-center justify-between gap-1.5 text-[10px] text-slate-400 font-semibold pt-1">
                    <span className="truncate">
                      {item.sizeKb} KB · {formatCommunityDate(item.createdAt, locale)}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCloneToLibrary(item);
                      }}
                      className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[5px] text-[9.5px] font-bold transition cursor-pointer shrink-0 ${
                        isCloned
                          ? 'bg-[#e8f5ee] text-[#236b47]'
                          : 'bg-[#f4f1ea] hover:bg-[#1b2a4a] text-[#4a6278] hover:text-white'
                      }`}
                      title={isEl ? 'Αντιγραφή στη Βιβλιοθήκη μου' : 'Copy to My Library'}
                    >
                      {isCloned ? <Check className="w-2.5 h-2.5" /> : <Copy className="w-2.5 h-2.5" />}
                      <span>{isCloned ? (isEl ? 'OK' : 'OK') : isEl ? 'Λήψη' : 'Copy'}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Read-Only Preview Modal */}
      {previewItem && (
        <div
          onClick={() => setPreviewItem(null)}
          className="fixed inset-0 z-[100060] bg-[#1b2a4a]/35 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl ipados-liquid-glass bg-[#fdfbf7]/95 backdrop-blur-2xl border border-white/90 shadow-2xl p-5 space-y-4 text-[#1b2a4a]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] border text-[10px] font-extrabold ${
                      KIND_META[previewItem.kind].badgeCls
                    }`}
                  >
                    {isEl ? KIND_META[previewItem.kind].el : KIND_META[previewItem.kind].en}
                  </span>
                  <span className="px-2 py-0.5 rounded-[5px] bg-[#f4f1ea] text-[#4a6278] text-[10px] font-bold">
                    {previewItem.subject}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleOpenSandboxItem(previewItem)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#dfe7ef] hover:bg-[#1b2a4a] border border-[#a9bac9] hover:border-[#1b2a4a] text-[#1b2a4a] hover:text-white text-[11px] font-bold shadow-2xs transition cursor-pointer"
                    title={isEl ? 'Προεπισκόπηση ως επισκέπτης (χωρίς αποθήκευση)' : 'Preview as guest (read-only)'}
                  >
                    <Eye className="w-3.5 h-3.5 shrink-0" />
                    <span>{isEl ? 'Προεπισκόπηση' : 'Preview'}</span>
                  </button>
                </div>
                <h2 className="text-lg font-extrabold leading-snug">{previewItem.title}</h2>
                <div className="text-xs font-semibold text-[#5c768d]">
                  {previewItem.authorName}
                  {previewItem.authorSchool ? ` · ${previewItem.authorSchool}` : ''} ·{' '}
                  {formatCommunityDate(previewItem.createdAt, locale)} · {previewItem.sizeKb} KB ·{' '}
                  {previewItem.pageCount} {isEl ? 'σελ.' : 'pages'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="p-1.5 rounded-lg hover:bg-white border border-transparent hover:border-[#dfd8cb] text-[#5c768d] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs leading-relaxed text-[#334155] bg-white/85 rounded-xl border border-[#e5dfd3] p-3">
              {previewItem.description}
            </p>

            <div className="rounded-lg bg-[#dfe7ef]/65 border border-[#b9c4ce] px-3 py-1.5 text-[11px] font-semibold text-[#1b2a4a]">
              {isEl
                ? '🔒 Δημόσιο υλικό: μπορείς να το ανοίξεις και να το δοκιμάσεις ελεύθερα — οι αλλαγές δεν αποθηκεύονται εκτός αν το κάνεις κλώνο στη Βιβλιοθήκη σου.'
                : '🔒 Public item: open and test freely — edits are not saved unless you clone it to your Library.'}
            </div>

            {previewItem.kind === 'folder' && previewItem.folderNoteTitles && (
              <div className="rounded-xl bg-white/85 border border-[#e5dfd3] p-3 space-y-1.5 max-h-[180px] overflow-y-auto">
                <div className="text-[11px] font-extrabold text-[#4a6278]">
                  {isEl
                    ? `Περιεχόμενα Φακέλου (${previewItem.folderNoteTitles.length} σημειώσεις)`
                    : `Folder Contents (${previewItem.folderNoteTitles.length} notes)`}
                </div>
                <ul className="space-y-1 text-xs font-semibold text-[#1b2a4a]">
                  {previewItem.folderNoteTitles.map((t, i) => {
                    const liveNb = previewItem.sourceFolderNotebooks?.[i];
                    return (
                      <li key={i} className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 min-w-0">
                          <FileText className="w-3.5 h-3.5 text-[#4a6278] shrink-0" />
                          <span className="truncate">{t}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (liveNb && previewItem.id === 'public-showcase-ideas-folder') {
                              onOpenShowcaseNotebook?.(liveNb.id);
                            } else if (liveNb) {
                              onOpenSandboxNotebook?.({
                                ...JSON.parse(JSON.stringify(liveNb)),
                                id: `sandbox-${Date.now()}`,
                              });
                            } else {
                              onOpenSandboxNotebook?.({
                                id: `sandbox-${Date.now()}-${i}`,
                                title: t,
                                folder: '',
                                tags: previewItem.tags,
                                coverColor: previewItem.spineColor,
                                updatedAt: previewItem.createdAt,
                                pages: [
                                  {
                                    id: `sandbox-p-${Date.now()}-${i}`,
                                    title: t,
                                    template: 'grid',
                                    strokes: [],
                                    images: [],
                                    texts: [],
                                    tapes: [],
                                    layers: [
                                      {
                                        id: 'layer-1',
                                        name: isEl ? 'Επίπεδο 1' : 'Layer 1',
                                        visible: true,
                                        locked: false,
                                        opacity: 1,
                                      },
                                    ],
                                  },
                                ],
                              });
                            }
                            setPreviewItem(null);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] bg-[#dfe7ef]/85 hover:bg-[#1b2a4a] border border-[#b9c4ce] hover:border-[#1b2a4a] text-[#1b2a4a] hover:text-white text-[10px] font-bold transition cursor-pointer shrink-0"
                        >
                          <Eye className="w-3 h-3 shrink-0" />
                          <span>{isEl ? 'Προεπισκόπηση' : 'Preview'}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <div className="flex flex-wrap gap-1.5">
              {previewItem.tags.map((t) => (
                <span
                  key={t}
                  className="px-2 py-0.5 rounded-[5px] bg-[#ece9e1] text-[#4a6278] text-[11px] font-bold"
                >
                  #{t.replace(/^#/, '')}
                </span>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#dfd8cb]">
              <button
                type="button"
                onClick={(e) => handleToggleFav(e, previewItem.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-bold transition cursor-pointer ${
                  favorites.has(previewItem.id)
                    ? 'bg-[#f8ecee] border-[#d9a5ae] text-[#7f1d2d]'
                    : 'bg-white border-[#cfc8ba] text-[#4a6278]'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${favorites.has(previewItem.id) ? 'fill-current' : ''}`} />
                <span>{isEl ? 'Αγαπημένο' : 'Favorite'}</span>
              </button>

              <div className="flex items-center gap-2 flex-wrap justify-end">
                {isAdmin && onAdminEditCommunityItem && previewItem.kind !== 'folder' && (
                  <button
                    type="button"
                    onClick={() => {
                      void handleAdminEditItem(previewItem);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#236b47] hover:bg-[#1c5739] text-white text-xs font-bold shadow-xs transition cursor-pointer"
                    title={isEl ? 'Επεξεργασία & αποθήκευση για όλους τους χρήστες (Admin)' : 'Edit & save globally for everyone (Admin)'}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>{isEl ? 'Επεξεργασία (Admin)' : 'Edit (Admin)'}</span>
                  </button>
                )}
                {(onOpenSandboxNotebook || onOpenShowcaseNotebook) && (
                  <button
                    type="button"
                    onClick={() => handleOpenSandboxItem(previewItem)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-[#ece9e1]/70 border border-[#cfc8ba] text-[#1b2a4a] text-xs font-bold transition cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 text-[#234978]" />
                    <span>{isEl ? 'Άνοιγμα / Δοκιμή' : 'Open / Try'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    handleCloneToLibrary(previewItem);
                    setPreviewItem(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1b2a4a] hover:bg-[#234978] text-white text-xs font-bold shadow-xs transition cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{isEl ? 'Κλώνος στη Βιβλιοθήκη μου' : 'Clone to My Library'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Share / Publish Lesson Modal */}
      {showPublishModal && (
        <div
          onClick={() => {
            setShowPublishModal(false);
            onClearInitialPublish?.();
          }}
          className="fixed inset-0 z-[100060] bg-[#1b2a4a]/35 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSubmitPublish}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl ipados-liquid-glass bg-[#fdfbf7]/95 backdrop-blur-2xl border border-white/90 shadow-2xl p-5 space-y-3.5 text-[#1b2a4a]"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Share2 className="w-4 h-4 text-[#234978]" />
                <h3 className="text-sm font-extrabold">
                  {isEl ? 'Κοινοποίηση στην Κοινότητα' : 'Share to Community'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowPublishModal(false);
                  onClearInitialPublish?.();
                }}
                className="p-1 rounded-lg hover:bg-white text-[#5c768d] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Choose Notebook/Worksheet OR Entire Folder */}
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[#ece9e1]/80 border border-[#dfd8cb]">
              <button
                type="button"
                onClick={() => setPublishMode('notebook')}
                className={`py-1.5 rounded-md text-xs font-bold transition cursor-pointer ${
                  publishMode === 'notebook'
                    ? 'bg-[#1b2a4a] text-white shadow-2xs'
                    : 'text-[#4a6278] hover:text-[#1b2a4a]'
                }`}
              >
                {isEl ? 'Σημείωση / Φύλλο' : 'Note / Worksheet'}
              </button>
              <button
                type="button"
                onClick={() => setPublishMode('folder')}
                className={`py-1.5 rounded-md text-xs font-bold transition cursor-pointer ${
                  publishMode === 'folder'
                    ? 'bg-[#1b2a4a] text-white shadow-2xs'
                    : 'text-[#4a6278] hover:text-[#1b2a4a]'
                }`}
              >
                {isEl ? 'Ολόκληρος Φάκελος' : 'Entire Folder'}
              </button>
            </div>

            {publishMode === 'notebook' ? (
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-[#4a6278]">
                  {isEl ? 'Επιλογή από τη Βιβλιοθήκη σου' : 'Pick from your Library'}
                </label>
                <select
                  value={selectedNotebookId}
                  onChange={(e) => {
                    setSelectedNotebookId(e.target.value);
                    const found = notebooks.find((n) => n.id === e.target.value);
                    if (found) {
                      setPubTitle(found.title);
                      setPubTagsText((found.tags || []).join(', '));
                    }
                  }}
                  className="w-full px-2.5 py-2 rounded-lg bg-white border border-[#cfc8ba] text-xs font-semibold text-[#1b2a4a] focus:outline-none focus:border-[#234978]"
                >
                  {notebooks.map((nb) => (
                    <option key={nb.id} value={nb.id}>
                      {detectNotebookKind(nb) === 'worksheet' ? '📋 ' : '📄 '}
                      {nb.title} ({nb.pages?.length || 1} {isEl ? 'σελ.' : 'pg.'})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-[#4a6278]">
                  {isEl ? 'Επιλογή Φακέλου' : 'Select Folder'}
                </label>
                <select
                  value={selectedFolder}
                  onChange={(e) => {
                    setSelectedFolder(e.target.value);
                    setPubTitle(e.target.value);
                  }}
                  className="w-full px-2.5 py-2 rounded-lg bg-white border border-[#cfc8ba] text-xs font-semibold text-[#1b2a4a] focus:outline-none focus:border-[#234978]"
                >
                  {availableFolders.length === 0 && (
                    <option value="">{isEl ? 'Δεν υπάρχουν φάκελοι' : 'No folders available'}</option>
                  )}
                  {availableFolders.map((f) => (
                    <option key={f} value={f}>
                      📁 {f}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[#4a6278]">
                {isEl ? 'Τίτλος στην Κοινότητα' : 'Community Title'}
              </label>
              <input
                type="text"
                value={pubTitle}
                onChange={(e) => setPubTitle(e.target.value)}
                required
                placeholder={isEl ? 'π.χ. Νόμος του Hooke — Πείραμα' : 'e.g. Hooke Law Lab'}
                className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#cfc8ba] text-xs font-semibold focus:outline-none focus:border-[#234978]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-[#4a6278]">
                  {isEl ? 'Μάθημα' : 'Subject'}
                </label>
                <select
                  value={pubSubject}
                  onChange={(e) => setPubSubject(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#cfc8ba] text-xs font-semibold focus:outline-none focus:border-[#234978]"
                >
                  <option value="Φυσική">Φυσική</option>
                  <option value="Χημεία">Χημεία</option>
                  <option value="Μαθηματικά">Μαθηματικά</option>
                  <option value="Βιολογία">Βιολογία</option>
                  <option value="Γεωγραφία">Γεωγραφία</option>
                  <option value="Άλλο">Άλλο</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-[#4a6278]">
                  {isEl ? 'Σχολείο / Τάξη (προαιρ.)' : 'School / Grade (opt.)'}
                </label>
                <input
                  type="text"
                  value={pubSchool}
                  onChange={(e) => setPubSchool(e.target.value)}
                  placeholder={isEl ? 'π.χ. Γυμνάσιο Αρναίας' : 'e.g. High School'}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#cfc8ba] text-xs font-semibold focus:outline-none focus:border-[#234978]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[#4a6278]">
                {isEl ? 'Tags (με κόμμα ή #)' : 'Tags (comma or # separated)'}
              </label>
              <input
                type="text"
                value={pubTagsText}
                onChange={(e) => setPubTagsText(e.target.value)}
                placeholder="φυσική, hooke, ελατήριο"
                className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#cfc8ba] text-xs font-semibold focus:outline-none focus:border-[#234978]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[#4a6278]">
                {isEl ? 'Σύντομη Περιγραφή' : 'Short Description'}
              </label>
              <textarea
                rows={2}
                value={pubDescription}
                onChange={(e) => setPubDescription(e.target.value)}
                placeholder={
                  isEl
                    ? 'Τι περιλαμβάνει το μάθημα και για ποια τάξη προτείνεται...'
                    : 'Brief description for other teachers...'
                }
                className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#cfc8ba] text-xs focus:outline-none focus:border-[#234978] resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowPublishModal(false);
                  onClearInitialPublish?.();
                }}
                className="px-3 py-1.5 rounded-lg bg-white border border-[#cfc8ba] text-xs font-bold text-[#4a6278] cursor-pointer"
              >
                {isEl ? 'Άκυρο' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={isPublishingCloud}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#1b2a4a] hover:bg-[#234978] disabled:opacity-60 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                {isPublishingCloud && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{isEl ? 'Δημοσίευση' : 'Publish'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default CommunityHubView;
