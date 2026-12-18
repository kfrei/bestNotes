import type {
  AiLibrarySketchMode,
  AiLibrarySketchVariant,
} from './aiLibrarySketchGenerator';
import type { AiWorksheetGenerateRequest } from '../../features/worksheets/importer/aiWorksheetGenerator';
import type {
  RawWorksheetDocument,
  WorksheetDraftItem,
} from '../../features/worksheets/importer/types';

export type BgJobStatus = 'idle' | 'running' | 'done' | 'error';

export interface AiSketchBgState {
  status: BgJobStatus;
  query: string;
  mode: AiLibrarySketchMode;
  variants: AiLibrarySketchVariant[];
  error: string | null;
  startedAt: number;
  finishedAt: number;
}

export interface AiWorksheetBgState {
  status: BgJobStatus;
  progress: string;
  startedAt: number;
  rawDoc: RawWorksheetDocument | null;
  drafts: WorksheetDraftItem[];
  generatedModel: string;
  error: string | null;
  lastGenerateReq: AiWorksheetGenerateRequest | null;
  importEngine: 'local' | 'ai';
}

type Listener = () => void;

const sketchListeners = new Set<Listener>();
const worksheetListeners = new Set<Listener>();

let sketchState: AiSketchBgState = {
  status: 'idle',
  query: '',
  mode: 'svg',
  variants: [],
  error: null,
  startedAt: 0,
  finishedAt: 0,
};

let sketchRunSeq = 0;

function emitSketch() {
  sketchListeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore listener errors
    }
  });
}

export function getAiSketchBgState(): AiSketchBgState {
  return sketchState;
}

export function subscribeAiSketchBg(listener: Listener): () => void {
  sketchListeners.add(listener);
  return () => {
    sketchListeners.delete(listener);
  };
}

export function setAiSketchPreferredMode(mode: AiLibrarySketchMode): void {
  if (sketchState.mode === mode) return;
  sketchState = { ...sketchState, mode };
  emitSketch();
}

function normSketchKey(q: string, m: AiLibrarySketchMode): string {
  return `${m}::${q.trim().toLowerCase()}`;
}

export function startAiSketchBackgroundJob(opts: {
  query: string;
  mode: AiLibrarySketchMode;
  locale: 'el' | 'en';
  styleReferenceUrls: string[];
  forceRegenerate: boolean;
  showToast: (msg: string) => void;
}): void {
  const trimmed = opts.query.trim();
  if (trimmed.length < 2) return;

  // Never double-fire (and double-spend tokens) if the exact same sketch job is already running
  if (
    sketchState.status === 'running' &&
    normSketchKey(sketchState.query, sketchState.mode) === normSketchKey(trimmed, opts.mode)
  ) {
    return;
  }

  const runId = ++sketchRunSeq;
  const isEl = opts.locale === 'el';
  sketchState = {
    status: 'running',
    query: trimmed,
    mode: opts.mode,
    variants: [],
    error: null,
    startedAt: Date.now(),
    finishedAt: 0,
  };
  emitSketch();

  void (async () => {
    try {
      const { generateAiLibrarySketches } = await import('./aiLibrarySketchGenerator');
      const out = await generateAiLibrarySketches({
        query: trimmed,
        locale: opts.locale,
        styleReferenceUrls: opts.styleReferenceUrls,
        mode: opts.mode,
        forceRegenerate: opts.forceRegenerate,
        onProgress: (m) => opts.showToast(m),
      });
      if (runId !== sketchRunSeq) return;
      if (out.length === 0) {
        sketchState = {
          ...sketchState,
          status: 'error',
          variants: [],
          error: isEl
            ? 'Δεν ήταν δυνατή η δημιουργία σκίτσου αυτή τη στιγμή. Δοκίμασε ξανά!'
            : 'Could not create a sketch right now. Please try again!',
          finishedAt: Date.now(),
        };
        opts.showToast(
          isEl
            ? '⚠️ Δεν ήταν δυνατή η δημιουργία σκίτσου αυτή τη στιγμή. Δοκίμασε ξανά!'
            : '⚠️ Could not create a sketch right now. Please try again!'
        );
      } else {
        sketchState = {
          ...sketchState,
          status: 'done',
          variants: out,
          error: null,
          finishedAt: Date.now(),
        };
        opts.showToast(
          isEl
            ? `✨ Έτοιμα ${out.length} AI σκίτσα για «${trimmed}» — άνοιξε τη Συλλογή Εικόνων για εισαγωγή!`
            : `✨ ${out.length} AI sketches ready for "${trimmed}" — open the Library to insert!`
        );
      }
      emitSketch();
    } catch (err: any) {
      if (runId !== sketchRunSeq) return;
      const msg = String(err?.message || '');
      const friendly = msg.startsWith('QUOTA_')
        ? isEl
          ? '⚠️ Έφτασες το όριο AI του πλάνου σου για σήμερα.'
          : '⚠️ You reached your plan AI quota for today.'
        : msg === 'AUTH_REQUIRED'
        ? isEl
          ? '⚠️ Συνδέσου για να δημιουργήσεις AI σκίτσα.'
          : '⚠️ Sign in to create AI sketches.'
        : isEl
        ? '⚠️ Σφάλμα κατά τη δημιουργία σκίτσου.'
        : '⚠️ Error creating the sketch.';
      sketchState = {
        ...sketchState,
        status: 'error',
        error: friendly,
        finishedAt: Date.now(),
      };
      opts.showToast(friendly);
      emitSketch();
    }
  })();
}

// ============================================================================
// Worksheet AI (Generate & Word/PDF Import) Persistent Background Store
// ============================================================================

const makeInitialWorksheetState = (): AiWorksheetBgState => ({
  status: 'idle',
  progress: '',
  startedAt: 0,
  rawDoc: null,
  drafts: [],
  generatedModel: '',
  error: null,
  lastGenerateReq: null,
  importEngine: 'ai',
});

const worksheetStates: Record<'generate' | 'import', AiWorksheetBgState> = {
  generate: makeInitialWorksheetState(),
  import: makeInitialWorksheetState(),
};

const worksheetRunSeq: Record<'generate' | 'import', number> = {
  generate: 0,
  import: 0,
};

let worksheetModalOpenMode: 'generate' | 'import' | null = null;

function emitWorksheet() {
  worksheetListeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore listener errors
    }
  });
}

export function setWorksheetModalOpenMode(mode: 'generate' | 'import' | null): void {
  worksheetModalOpenMode = mode;
}

export function getWorksheetBgState(mode: 'generate' | 'import'): AiWorksheetBgState {
  return worksheetStates[mode];
}

export function subscribeWorksheetBg(listener: Listener): () => void {
  worksheetListeners.add(listener);
  return () => {
    worksheetListeners.delete(listener);
  };
}

export function updateWorksheetBgDrafts(
  mode: 'generate' | 'import',
  updater: (prev: WorksheetDraftItem[]) => WorksheetDraftItem[]
): void {
  const cur = worksheetStates[mode];
  worksheetStates[mode] = { ...cur, drafts: updater(cur.drafts) };
  emitWorksheet();
}

export function setWorksheetBgImportEngine(engine: 'local' | 'ai'): void {
  if (worksheetStates.import.importEngine === engine) return;
  worksheetStates.import = { ...worksheetStates.import, importEngine: engine };
  emitWorksheet();
}

export function clearWorksheetBgJob(mode: 'generate' | 'import'): void {
  worksheetRunSeq[mode]++;
  const prevEngine = worksheetStates[mode].importEngine;
  const prevReq = worksheetStates[mode].lastGenerateReq;
  worksheetStates[mode] = {
    ...makeInitialWorksheetState(),
    importEngine: prevEngine,
    lastGenerateReq: prevReq,
  };
  emitWorksheet();
}

export function startWorksheetGenerateBackgroundJob(
  req: AiWorksheetGenerateRequest,
  showToast?: (msg: string) => void
): void {
  if (worksheetStates.generate.status === 'running') return;
  const runId = ++worksheetRunSeq.generate;
  const isEl = req.locale === 'el';
  worksheetStates.generate = {
    ...worksheetStates.generate,
    status: 'running',
    progress: '',
    startedAt: Date.now(),
    error: null,
    lastGenerateReq: req,
  };
  emitWorksheet();

  void (async () => {
    try {
      const { generateWorksheetWithGeminiAi } = await import(
        '../../features/worksheets/importer/aiWorksheetGenerator'
      );
      const res = await generateWorksheetWithGeminiAi(req, (m) => {
        if (runId !== worksheetRunSeq.generate) return;
        worksheetStates.generate = { ...worksheetStates.generate, progress: m };
        emitWorksheet();
      });
      if (runId !== worksheetRunSeq.generate) return;
      worksheetStates.generate = {
        ...worksheetStates.generate,
        status: 'done',
        progress: '',
        rawDoc: res.rawDoc,
        drafts: res.drafts,
        generatedModel: res.modelUsed,
        error: null,
      };
      emitWorksheet();
      if (worksheetModalOpenMode !== 'generate') {
        showToast?.(
          isEl
            ? `✨ Έτοιμο το AI Φύλλο Εργασίας (${res.drafts.length} στοιχεία) — πάτα «Δημιουργία με AI» για έλεγχο & εισαγωγή!`
            : `✨ AI Worksheet ready (${res.drafts.length} items) — open «Generate with AI» to review & insert!`
        );
      }
    } catch (err: any) {
      if (runId !== worksheetRunSeq.generate) return;
      const msg =
        err?.message ||
        (isEl ? 'Αδυναμία δημιουργίας φύλλου. Δοκίμασε ξανά.' : 'Could not generate the worksheet. Please retry.');
      worksheetStates.generate = {
        ...worksheetStates.generate,
        status: 'error',
        progress: '',
        error: msg,
      };
      emitWorksheet();
      if (worksheetModalOpenMode !== 'generate') {
        showToast?.(`⚠️ ${msg}`);
      }
    }
  })();
}

export function startWorksheetImportBackgroundJob(opts: {
  file: File;
  engine: 'local' | 'ai';
  locale: 'el' | 'en';
  showToast?: (msg: string) => void;
}): void {
  if (worksheetStates.import.status === 'running') return;
  const runId = ++worksheetRunSeq.import;
  const isEl = opts.locale === 'el';
  const lower = opts.file.name.toLowerCase();

  worksheetStates.import = {
    ...worksheetStates.import,
    status: 'running',
    progress: '',
    startedAt: Date.now(),
    error: null,
    importEngine: opts.engine,
  };
  emitWorksheet();

  void (async () => {
    try {
      if (opts.engine === 'ai') {
        const { convertWorksheetWithGeminiAi } = await import(
          '../../features/worksheets/importer/aiWorksheetConverter'
        );
        const res = await convertWorksheetWithGeminiAi(opts.file, opts.locale);
        if (runId !== worksheetRunSeq.import) return;
        worksheetStates.import = {
          ...worksheetStates.import,
          status: 'done',
          rawDoc: res.rawDoc,
          drafts: res.drafts,
          error: null,
        };
      } else {
        const [{ readDocxWorksheetDocument }, { readPdfWorksheetDocument }, { parseRawDocumentToWorksheetDrafts }] =
          await Promise.all([
            import('../../features/worksheets/importer/docxReader'),
            import('../../features/worksheets/importer/pdfWorksheetReader'),
            import('../../features/worksheets/importer/worksheetStructureParser'),
          ]);
        const parsedDoc = lower.endsWith('.docx')
          ? await readDocxWorksheetDocument(opts.file)
          : await readPdfWorksheetDocument(opts.file);
        const parsedDrafts = parseRawDocumentToWorksheetDrafts(parsedDoc);
        if (runId !== worksheetRunSeq.import) return;
        worksheetStates.import = {
          ...worksheetStates.import,
          status: 'done',
          rawDoc: parsedDoc,
          drafts: parsedDrafts,
          error: null,
        };
      }
      emitWorksheet();
      if (worksheetModalOpenMode !== 'import') {
        const cnt = worksheetStates.import.drafts.length;
        opts.showToast?.(
          isEl
            ? `✨ Έτοιμη η μετατροπή «${opts.file.name}» (${cnt} στοιχεία) — πάτα «Εισαγωγή Word / PDF» για εισαγωγή!`
            : `✨ "${opts.file.name}" converted (${cnt} items) — open «Import Word / PDF» to insert!`
        );
      }
    } catch (err: any) {
      if (runId !== worksheetRunSeq.import) return;
      const msg =
        err?.message ||
        (isEl
          ? 'Αδυναμία ανάγνωσης του αρχείου. Βεβαιώσου ότι δεν είναι κατεστραμμένο ή κλειδωμένο.'
          : 'Could not read this file. Please check that it is not corrupted or encrypted.');
      worksheetStates.import = {
        ...worksheetStates.import,
        status: 'error',
        error: msg,
      };
      emitWorksheet();
      if (worksheetModalOpenMode !== 'import') {
        opts.showToast?.(`⚠️ ${msg}`);
      }
    }
  })();
}
