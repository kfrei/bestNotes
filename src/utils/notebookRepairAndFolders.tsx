import React from 'react';
import {
  Atom,
  Backpack,
  BookOpen,
  Brain,
  Calculator,
  ClipboardList,
  Compass,
  Dna,
  FlaskConical,
  FlaskRound,
  Folder,
  Globe,
  GraduationCap,
  Heart,
  HeartPulse,
  Leaf,
  Library,
  Lightbulb,
  Magnet,
  Microscope,
  Music,
  NotebookPen,
  Orbit,
  Pen,
  Rocket,
  School,
  Star,
  Target,
  TestTubes,
  Thermometer,
  Trophy,
  Zap,
} from 'lucide-react';
import type { CustomFolderMeta, Notebook } from '../types/note';
import { getCachedEditorEngines } from '../canvas-tools/lazyEditorEngines';

// Safe internal fallback object when notebooks array is empty (0 notes)
export const FALLBACK_EMPTY_NOTEBOOK: Notebook = {
  id: 'nb-empty-fallback',
  title: 'Σημείωση 1',
  folder: '',
  updatedAt: '',
  coverColor: '#234978',
  pages: [
    {
      id: 'page-1',
      title: 'Σελίδα 1',
      template: 'grid',
      orientation: 'portrait',
      layers: [
        {
          id: 'layer-1',
          name: 'Layer 1',
          visible: true,
          locked: false,
          opacity: 1,
        },
      ],
      strokes: [],
      images: [],
      texts: [],
      tapes: [],
    },
  ],
};

// New users and guests start completely empty: 0 notebooks and 0 folders
export const createDefaultBlankNotebooks = (): Notebook[] => [];

export const RESTORED_USER_FOLDERS_PRESET: CustomFolderMeta[] = [
  {
    name: 'Γενικά',
    color: '#6366f1',
    icon: 'flask',
    favorite: false,
    updatedAt: '2026-11-06T22:55:00.000Z',
  },
  {
    name: 'Γυμνάσιο Αρναίας',
    color: '#475569',
    icon: 'book',
    favorite: true,
    updatedAt: '2026-11-06T22:55:00.000Z',
  },
  {
    name: 'Γυμνάσιο Αρναίας/Α1',
    color: '#f59e0b',
    icon: 'leaf',
    favorite: false,
    updatedAt: '2026-11-06T22:55:00.000Z',
  },
  {
    name: 'Γυμνάσιο Αρναίας/Β1',
    color: '#234978',
    icon: 'rocket',
    favorite: false,
    updatedAt: '2026-11-06T22:55:00.000Z',
  },
  {
    name: 'Γυμνάσιο Αρναίας/Β2',
    color: '#234978',
    icon: 'rocket',
    favorite: false,
    updatedAt: '2026-11-06T22:55:00.000Z',
  },
  {
    name: 'Γυμνάσιο Αρναίας/Γ1',
    color: '#10b981',
    icon: 'zap',
    favorite: false,
    updatedAt: '2026-11-06T22:55:00.000Z',
  },
  {
    name: 'Γυμνάσιο Αρναίας/Γ2',
    color: '#10b981',
    icon: 'zap',
    favorite: false,
    updatedAt: '2026-11-06T22:55:00.000Z',
  },
];

export const createDefaultFolders = (): CustomFolderMeta[] => [];

export const FOLDER_PRESET_COLORS: { hex: string; label: string }[] = [
  { hex: '#e11d48', label: 'Κόκκινο' },
  { hex: '#ec4899', label: 'Ροζ' },
  { hex: '#ea580c', label: 'Πορτοκαλί' },
  { hex: '#f59e0b', label: 'Κεχριμπάρι' },
  { hex: '#65a30d', label: 'Λαχανί' },
  { hex: '#10b981', label: 'Σμαραγδί' },
  { hex: '#06b6d4', label: 'Τιρκουάζ' },
  { hex: '#234978', label: 'Μπλε' },
  { hex: '#8b5cf6', label: 'Μωβ' },
  { hex: '#a21caf', label: 'Δαμασκηνί' },
  { hex: '#92400e', label: 'Καφέ' },
  { hex: '#475569', label: 'Γκρι-Μπλε' },
];

export const FOLDER_PRESET_ICONS: { id: string; label: string }[] = [
  { id: 'folder', label: 'Φάκελος' },
  { id: 'school', label: 'Καπέλο Αποφοίτησης' },
  { id: 'book', label: 'Ανοιχτό Βιβλίο' },
  { id: 'atom', label: 'Φυσική / Άτομο' },
  { id: 'flask', label: 'Χημεία / Κωνική Φιάλη' },
  { id: 'dna', label: 'Βιολογία / DNA' },
  { id: 'leaf', label: 'Βιολογία / Φυτό' },
  { id: 'calculator', label: 'Μαθηματικά' },
  { id: 'compass', label: 'Γεωμετρία / Πυξίδα' },
  { id: 'zap', label: 'Φυσική / Ηλεκτρισμός' },
  { id: 'magnet', label: 'Φυσική / Μαγνητισμός' },
  { id: 'globe', label: 'Γεωγραφία / Υδρόγειος' },
  { id: 'rocket', label: 'Φυσική / Διάστημα' },
  { id: 'lightbulb', label: 'Ιδέες / Οπτική' },
  { id: 'microscope', label: 'Βιολογία / Μικροσκόπιο' },
  { id: 'pen', label: 'Σημειώσεις / Στυλό' },
  { id: 'clipboard', label: 'Διαγωνίσματα / Ασκήσεις' },
  { id: 'trophy', label: 'Επιτυχίες' },
  { id: 'target', label: 'Στόχοι' },
  { id: 'music', label: 'Μουσική' },
  { id: 'school-building', label: 'Σχολείο / Τάξη' },
  { id: 'notebook', label: 'Τετράδιο' },
  { id: 'library', label: 'Βιβλία / Βιβλιοθήκη' },
  { id: 'backpack', label: 'Σχολική Τσάντα' },
  { id: 'orbit', label: 'Φυσική / Τροχιές & Δυνάμεις' },
  { id: 'thermometer', label: 'Φυσική / Θερμότητα' },
  { id: 'test-tubes', label: 'Χημεία / Δοκιμαστικοί Σωλήνες' },
  { id: 'flask-round', label: 'Χημεία / Σφαιρική Φιάλη' },
  { id: 'brain', label: 'Βιολογία / Εγκέφαλος' },
  { id: 'heart-pulse', label: 'Βιολογία / Καρδιά & Υγεία' },
];

export function renderFolderCustomIcon(
  iconId: string | undefined,
  colorHex: string | undefined,
  sizeClass = 'w-7 h-7'
) {
  const c = colorHex || '#f59e0b';
  const style = { color: c };
  switch (iconId) {
    case 'school':
      return <GraduationCap className={sizeClass} style={style} />;
    case 'book':
      return <BookOpen className={sizeClass} style={style} />;
    case 'atom':
      return <Atom className={sizeClass} style={style} />;
    case 'flask':
      return <FlaskConical className={sizeClass} style={style} />;
    case 'dna':
      return <Dna className={sizeClass} style={style} />;
    case 'leaf':
      return <Leaf className={sizeClass} style={style} />;
    case 'calculator':
      return <Calculator className={sizeClass} style={style} />;
    case 'compass':
      return <Compass className={sizeClass} style={style} />;
    case 'zap':
      return <Zap className={sizeClass} style={{ color: c, fill: `${c}33` }} />;
    case 'magnet':
      return <Magnet className={sizeClass} style={style} />;
    case 'globe':
      return <Globe className={sizeClass} style={style} />;
    case 'rocket':
      return <Rocket className={sizeClass} style={style} />;
    case 'lightbulb':
      return <Lightbulb className={sizeClass} style={{ color: c, fill: `${c}33` }} />;
    case 'microscope':
      return <Microscope className={sizeClass} style={style} />;
    case 'pen':
      return <Pen className={sizeClass} style={style} />;
    case 'clipboard':
      return <ClipboardList className={sizeClass} style={style} />;
    case 'trophy':
      return <Trophy className={sizeClass} style={style} />;
    case 'target':
      return <Target className={sizeClass} style={style} />;
    case 'music':
      return <Music className={sizeClass} style={style} />;
    case 'school-building':
      return <School className={sizeClass} style={style} />;
    case 'notebook':
      return <NotebookPen className={sizeClass} style={style} />;
    case 'library':
      return <Library className={sizeClass} style={style} />;
    case 'backpack':
      return <Backpack className={sizeClass} style={style} />;
    case 'orbit':
      return <Orbit className={sizeClass} style={style} />;
    case 'thermometer':
      return <Thermometer className={sizeClass} style={style} />;
    case 'test-tubes':
      return <TestTubes className={sizeClass} style={style} />;
    case 'flask-round':
      return <FlaskRound className={sizeClass} style={style} />;
    case 'brain':
      return <Brain className={sizeClass} style={style} />;
    case 'heart-pulse':
      return <HeartPulse className={sizeClass} style={style} />;
    case 'heart':
      return <Heart className={sizeClass} style={{ color: c, fill: `${c}33` }} />;
    case 'star':
      return <Star className={sizeClass} style={{ color: c, fill: `${c}33` }} />;
    case 'folder':
    default:
      return <Folder className={sizeClass} style={{ color: c, fill: c }} />;
  }
}

export function normalizeFolderKeyForMerge(raw: string): string {
  return (raw || '')
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean)
    .join('/');
}

export function mergeSingleFolderEntry(
  k: string,
  p: CustomFolderMeta,
  s: CustomFolderMeta,
  preferPrimaryOnTie: boolean,
  allowSecondaryWhenNewer = true
): CustomFolderMeta {
  const pTime = p.updatedAt || '';
  const sTime = s.updatedAt || '';
  const sIsNewer =
    allowSecondaryWhenNewer && (sTime > pTime || (sTime === pTime && !preferPrimaryOnTie));
  const newer = sIsNewer ? s : p;
  const older = sIsNewer ? p : s;

  const isCustomColor = (c?: string) => Boolean(c && c.toLowerCase() !== '#f59e0b');
  const isCustomIcon = (ic?: string) => Boolean(ic && ic !== 'folder');

  const resolvedColor = isCustomColor(newer.color)
    ? newer.color
    : isCustomColor(older.color)
    ? older.color
    : newer.color ?? older.color;

  const resolvedIcon = isCustomIcon(newer.icon)
    ? newer.icon
    : isCustomIcon(older.icon)
    ? older.icon
    : newer.icon ?? older.icon;

  const resolvedFavorite =
    newer.favorite !== undefined ? newer.favorite : older.favorite;

  return {
    name: k,
    updatedAt: sIsNewer ? sTime : pTime || sTime,
    color: resolvedColor,
    icon: resolvedIcon,
    favorite: resolvedFavorite,
    deleted: Boolean(newer.deleted),
  };
}

export function ensureGymnasioArnaiasSubfolders(
  folders: CustomFolderMeta[]
): CustomFolderMeta[] {
  const byKey = new Map<string, CustomFolderMeta>();
  const classNames = ['Α1', 'Β1', 'Β2', 'Γ1', 'Γ2'];

  for (const f of folders) {
    let k = (f.name || '')
      .split('/')
      .map((s) => s.trim())
      .filter(Boolean)
      .join('/');
    if (!k) continue;
    if (classNames.includes(k)) {
      k = `Γυμνάσιο Αρναίας/${k}`;
    }
    const existing = byKey.get(k);
    if (!existing) {
      byKey.set(k, { ...f, name: k });
    } else {
      byKey.set(k, mergeSingleFolderEntry(k, { ...f, name: k }, existing, true));
    }
  }

  const hasArnaiaOrGenika = Array.from(byKey.keys()).some(
    (k) => k === 'Γενικά' || k === 'Γυμνάσιο Αρναίας' || k.startsWith('Γυμνάσιο Αρναίας/')
  );
  if (hasArnaiaOrGenika) {
    for (const preset of RESTORED_USER_FOLDERS_PRESET) {
      const cur = byKey.get(preset.name);
      if (!cur) {
        byKey.set(preset.name, { ...preset });
      } else if (!cur.deleted) {
        const wasUnstyledReset =
          (!cur.color || cur.color.toLowerCase() === '#f59e0b') &&
          (!cur.icon || cur.icon === 'folder');
        const nextColor =
          cur.color && cur.color.toLowerCase() !== '#f59e0b' ? cur.color : preset.color;
        const nextIcon = cur.icon && cur.icon !== 'folder' ? cur.icon : preset.icon;
        const nextFav = wasUnstyledReset
          ? preset.favorite
          : cur.favorite !== undefined
          ? cur.favorite
          : preset.favorite;
        const nextTs =
          cur.updatedAt && cur.updatedAt > (preset.updatedAt || '')
            ? cur.updatedAt
            : preset.updatedAt;
        byKey.set(preset.name, {
          ...cur,
          name: preset.name,
          color: nextColor,
          icon: nextIcon,
          favorite: nextFav,
          updatedAt: nextTs,
        });
      }
    }
  }

  return Array.from(byKey.values());
}

export function mergeCustomFoldersNewest(
  primaryList: CustomFolderMeta[],
  secondaryList: CustomFolderMeta[],
  allowSecondaryStylingOverrideWhenNewer = true
): CustomFolderMeta[] {
  const primaryMap = new Map<string, CustomFolderMeta>();
  for (const item of primaryList) {
    const k = normalizeFolderKeyForMerge(item.name);
    if (!k) continue;
    const prev = primaryMap.get(k);
    primaryMap.set(
      k,
      prev ? mergeSingleFolderEntry(k, { ...item, name: k }, prev, true, true) : { ...item, name: k }
    );
  }

  const secondaryMap = new Map<string, CustomFolderMeta>();
  for (const item of secondaryList) {
    const k = normalizeFolderKeyForMerge(item.name);
    if (!k) continue;
    const prev = secondaryMap.get(k);
    secondaryMap.set(
      k,
      prev ? mergeSingleFolderEntry(k, { ...item, name: k }, prev, true, true) : { ...item, name: k }
    );
  }

  const seen = new Set<string>();
  const result: CustomFolderMeta[] = [];

  for (const [k, p] of primaryMap.entries()) {
    seen.add(k);
    const s = secondaryMap.get(k);
    if (!s) {
      result.push(p);
    } else {
      result.push(
        mergeSingleFolderEntry(k, p, s, true, allowSecondaryStylingOverrideWhenNewer)
      );
    }
  }

  for (const [k, s] of secondaryMap.entries()) {
    if (seen.has(k)) continue;
    seen.add(k);
    result.push(s);
  }

  return result;
}

export function isVirtualLibraryFolderSentinel(rawPath: string | null | undefined): boolean {
  const trimmed = (rawPath || '').trim().toLowerCase();
  if (!trimmed) return false;
  const firstSeg = trimmed.split('/')[0]?.trim() || '';
  return (
    firstSeg === '__live_pdf__' ||
    firstSeg === '__worksheets__' ||
    firstSeg === '__root__'
  );
}

export function sanitizePersistedFolderPath(rawPath: string | null | undefined): string {
  const trimmed = (rawPath || '').trim();
  if (!trimmed || isVirtualLibraryFolderSentinel(trimmed)) return '';
  return trimmed;
}

export function repairNotebookPagesAndMetrisiMazas(nb: Notebook): { nb: Notebook; repaired: boolean } {
  if (!nb || !Array.isArray(nb.pages) || nb.pages.length === 0) {
    return { nb, repaired: false };
  }
  const seenIds = new Set<string>();
  let repaired = false;
  const nextPages = nb.pages.map((p, idx) => {
    let pid = p.id || `page-${idx + 1}`;
    if (seenIds.has(pid)) {
      pid = `page-${idx + 1}-${Math.random().toString(36).slice(2, 6)}`;
      repaired = true;
    }
    seenIds.add(pid);
    let pageModified = pid !== p.id;
    const eng = getCachedEditorEngines();
    const nextStrokes = (p.strokes || []).map((s) => {
      if (
        eng &&
        (s.shapeType === 'sine' || s.shapeType === 'cosine') &&
        s.points.length >= 2 &&
        s.points.length <= 3 &&
        s.points[0]?.outDx === undefined
      ) {
        pageModified = true;
        repaired = true;
        return { ...s, points: eng.ensureWaveBezierPoints(s) };
      }
      if (!s.isShape && s.points && s.points.length >= 5 && s.points[0]?.twist !== 999) {
        // Only strip legacy accidental exact-duplicate closing vertex (P_last === P_0) on freehand strokes;
        // NEVER run retroactive spike-filtering or point-dropping on already-committed handwriting during Sync!
        if (
          Math.abs(s.points[s.points.length - 1].x - s.points[0].x) < 1e-3 &&
          Math.abs(s.points[s.points.length - 1].y - s.points[0].y) < 1e-3
        ) {
          pageModified = true;
          repaired = true;
          return {
            ...s,
            points: s.points.slice(0, -1),
            fillStyle: 'none' as const,
            fillColor: undefined,
          };
        }
      }
      return s;
    });
    const meterRepair = eng
      ? eng.repairCircuitMeterStrokes(nextStrokes)
      : { strokes: nextStrokes, repaired: false };
    const finalPageStrokes = meterRepair.repaired ? meterRepair.strokes : nextStrokes;
    if (meterRepair.repaired) {
      pageModified = true;
      repaired = true;
    }
    const origHeatSims = p.heatSims || [];
    const nextHeatSims = origHeatSims.filter((hs) => {
      if (!hs || !Array.isArray(hs.objects) || hs.objects.length === 0) return false;
      const isAllAutoDefault =
        (hs.elapsedSec || 0) === 0 &&
        hs.objects.every((o) => typeof o.id === 'string' && o.id.endsWith('-default'));
      return !isAllAutoDefault;
    });
    if (nextHeatSims.length !== origHeatSims.length) {
      pageModified = true;
      repaired = true;
    }
    const origTexts = p.texts || [];
    const nextTexts = origTexts.filter((t) => {
      if (!t) return false;
      if (t.isMath) {
        return Boolean(
          (t.text && t.text.trim().length > 0) || (t.latex && t.latex.trim().length > 0)
        );
      }
      return Boolean(t.text && t.text.trim().length > 0);
    });
    if (nextTexts.length !== origTexts.length) {
      pageModified = true;
      repaired = true;
    }
    return pageModified
      ? {
          ...p,
          id: pid,
          strokes: finalPageStrokes,
          texts: nextTexts,
          heatSims: nextHeatSims,
          activeHeatSimId: nextHeatSims[0]?.id,
        }
      : p;
  });

  const isMultiPagePdfDoc =
    nb.pages.length > 10 && nb.pages.some((p) => Boolean(p.backgroundDataUrl || p.pdfPageNumber));
  const nextSourceFormat =
    nb.sourceFormat === '.pdf' || nb.sourceFormat === '.image'
      ? nb.sourceFormat
      : isMultiPagePdfDoc
      ? '.pdf'
      : nb.sourceFormat;
  const nextNativeBytes =
    typeof nb.nativeFileSizeBytes === 'number' && nb.nativeFileSizeBytes > 0
      ? nb.nativeFileSizeBytes
      : isMultiPagePdfDoc
      ? Math.round(nb.pages.length * 77100)
      : nb.nativeFileSizeBytes;

  const sanitizedFolder = sanitizePersistedFolderPath(nb.folder);
  const folderRepaired = (nb.folder || '') !== sanitizedFolder;
  let nextFolderStyles = nb.folderStyles;
  if (nb.folderStyles && typeof nb.folderStyles === 'object') {
    const keys = Object.keys(nb.folderStyles);
    if (keys.some((k) => isVirtualLibraryFolderSentinel(k))) {
      nextFolderStyles = Object.fromEntries(
        Object.entries(nb.folderStyles).filter(([k]) => !isVirtualLibraryFolderSentinel(k))
      );
      repaired = true;
    }
  }
  if (
    folderRepaired ||
    nextSourceFormat !== nb.sourceFormat ||
    nextNativeBytes !== nb.nativeFileSizeBytes
  ) {
    repaired = true;
  }

  if (!repaired) return { nb, repaired: false };
  return {
    nb: {
      ...nb,
      folder: sanitizedFolder,
      ...(nextFolderStyles !== nb.folderStyles ? { folderStyles: nextFolderStyles } : {}),
      sourceFormat: nextSourceFormat,
      nativeFileSizeBytes: nextNativeBytes,
      updatedAt: nb.updatedAt || '2026-11-04T18:00:00.000Z',
      pages: nextPages,
    },
    repaired: true,
  };
}
