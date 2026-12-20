import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Bookmark,
  Check,
  CheckSquare,
  FileText,
  FileUp,
  Image as ImageIcon,
  LineChart,
  ListChecks,
  Loader2,
  Lock,
  MessageSquare,
  Sparkles,
  Table2,
  Type,
  Unlock,
  Video,
  X,
  Zap,
} from 'lucide-react';
import type { AiWorksheetGenerateRequest } from './aiWorksheetGenerator';
import { AiWorksheetGenerateForm, type ScenarioTemplateApplyParams } from './AiWorksheetGenerateForm';
import {
  clearWorksheetBgJob,
  getWorksheetBgState,
  setWorksheetBgImportEngine,
  setWorksheetModalOpenMode,
  startWorksheetGenerateBackgroundJob,
  startWorksheetImportBackgroundJob,
  subscribeWorksheetBg,
  updateWorksheetBgDrafts,
  type AiWorksheetBgState,
} from '../../../stem-engines/ai/aiBackgroundJobsStore';
import type {
  DraftItemKind,
  WorksheetDraftItem,
  WorksheetImportOptions,
} from './types';

export interface WorksheetImportPreviewModalProps {
  isOpen: boolean;
  locale: 'el' | 'en';
  /** 'import' = Word/PDF conversion (default); 'generate' = new worksheet from topic / textbook link with AI */
  mode?: 'import' | 'generate';
  onClose: () => void;
  onConfirmImport: (
    drafts: WorksheetDraftItem[],
    docTitle: string,
    options: WorksheetImportOptions
  ) => boolean | void;
  onApplyTemplate?: (params: ScenarioTemplateApplyParams) => void;
  showToast?: (msg: string) => void;
}

const KIND_OPTIONS: Array<{ value: DraftItemKind; labelEl: string; labelEn: string }> = [
  { value: 'section-header', labelEl: 'Κεφαλίδα Ενότητας', labelEn: 'Section Header' },
  { value: 'text', labelEl: 'Κείμενο / Οδηγία', labelEn: 'Text / Instruction' },
  { value: 'embed', labelEl: 'Προσομοίωση / Βίντεο', labelEn: 'Embed (PhET / Video)' },
  { value: 'data-table', labelEl: 'Πίνακας Τιμών', labelEn: 'Data Table' },
  { value: 'graph', labelEl: 'Διάγραμμα', labelEn: 'Interactive Graph' },
  { value: 'multiple-choice', labelEl: 'Πολλαπλής Επιλογής', labelEn: 'Multiple Choice' },
  { value: 'true-false', labelEl: 'Σωστό / Λάθος', labelEn: 'True / False' },
  { value: 'cloze-drag', labelEl: 'Συμπλήρωση Κενών', labelEn: 'Fill in Blanks' },
  { value: 'open-response', labelEl: 'Ανοιχτή Απάντηση', labelEn: 'Open Response' },
  { value: 'hypothesis-puzzle', labelEl: 'Υπόθεση (Puzzle)', labelEn: 'Hypothesis (Puzzle)' },
  { value: 'image', labelEl: 'Εικόνα', labelEn: 'Image' },
];

const KIND_BADGE_MAP: Record<DraftItemKind, { labelEl: string; labelEn: string; cls: string }> = {
  'section-header': { labelEl: 'ΚΕΦΑΛΙΔΑ', labelEn: 'SECTION', cls: 'bg-[#1b2a4a] text-white' },
  text: { labelEl: 'ΚΕΙΜΕΝΟ', labelEn: 'TEXT', cls: 'bg-[#ebe6dc] text-[#334155]' },
  embed: { labelEl: 'EMBED', labelEn: 'EMBED', cls: 'bg-[#e0f2fe] text-[#0369a1]' },
  'data-table': { labelEl: 'ΠΙΝΑΚΑΣ', labelEn: 'TABLE', cls: 'bg-[#e8eef6] text-[#234978]' },
  graph: { labelEl: 'ΔΙΑΓΡΑΜΜΑ', labelEn: 'GRAPH', cls: 'bg-[#ede9fe] text-[#5b21b6]' },
  'multiple-choice': { labelEl: 'ΠΟΛΛΑΠΛΗΣ', labelEn: 'MCQ', cls: 'bg-[#e0f2fe] text-[#1d4ed8]' },
  'true-false': { labelEl: 'ΣΩΣΤΟ / ΛΑΘΟΣ', labelEn: 'TRUE / FALSE', cls: 'bg-[#dcfce7] text-[#166534]' },
  'cloze-drag': { labelEl: 'ΚΕΝΑ', labelEn: 'CLOZE', cls: 'bg-[#fef3c7] text-[#92400e]' },
  'open-response': { labelEl: 'ΑΝΟΙΧΤΗ', labelEn: 'OPEN', cls: 'bg-[#f1f5f9] text-[#334155]' },
  'hypothesis-puzzle': { labelEl: 'ΥΠΟΘΕΣΗ', labelEn: 'HYPOTHESIS', cls: 'bg-[#fae8ff] text-[#86198f]' },
  image: { labelEl: 'ΕΙΚΟΝΑ', labelEn: 'IMAGE', cls: 'bg-[#fce7f3] text-[#9d174d]' },
};

const OPTION_LETTERS_EL = ['Α', 'Β', 'Γ', 'Δ', 'Ε', 'ΣΤ'];
const OPTION_LETTERS_EN = ['A', 'B', 'C', 'D', 'E', 'F'];

function renderKindIcon(kind: DraftItemKind) {
  const cls = 'w-3.5 h-3.5 shrink-0';
  switch (kind) {
    case 'section-header':
      return <Bookmark className={cls} />;
    case 'embed':
      return <Video className={cls} />;
    case 'data-table':
      return <Table2 className={cls} />;
    case 'graph':
      return <LineChart className={cls} />;
    case 'multiple-choice':
      return <ListChecks className={cls} />;
    case 'true-false':
      return <CheckSquare className={cls} />;
    case 'cloze-drag':
      return <Type className={cls} />;
    case 'open-response':
      return <MessageSquare className={cls} />;
    case 'image':
      return <ImageIcon className={cls} />;
    default:
      return <FileText className={cls} />;
  }
}

export const WorksheetImportPreviewModal: React.FC<WorksheetImportPreviewModalProps> = ({
  isOpen,
  locale,
  mode = 'import',
  onClose,
  onConfirmImport,
  onApplyTemplate,
  showToast,
}) => {
  const isEl = locale === 'el';
  const isGenerateMode = mode === 'generate';
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastFileRef = useRef<File | null>(null);
  const [showGenerateForm, setShowGenerateForm] = useState(false);
  const [bgState, setBgState] = useState<AiWorksheetBgState>(() => getWorksheetBgState(mode));
  const [elapsedSec, setElapsedSec] = useState(0);
  const [localError, setLocalError] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  // Subscribe to persistent background job store so closing/reopening NEVER cancels AI or loses tokens
  useEffect(() => {
    const sync = () => setBgState(getWorksheetBgState(mode));
    sync();
    return subscribeWorksheetBg(sync);
  }, [mode]);

  useEffect(() => {
    setWorksheetModalOpenMode(isOpen ? mode : null);
    return () => setWorksheetModalOpenMode(null);
  }, [isOpen, mode]);

  const isParsing = bgState.status === 'running';
  const rawDoc = bgState.rawDoc;
  const drafts = bgState.drafts;
  const generateProgress = bgState.progress;
  const generatedModel = bgState.generatedModel;
  const importEngine = bgState.importEngine;
  const parseError = localError || bgState.error;
  const lastGenerateReqRef = useRef<AiWorksheetGenerateRequest | null>(bgState.lastGenerateReq);
  lastGenerateReqRef.current = bgState.lastGenerateReq;

  const [allowSelfCheck, setAllowSelfCheck] = useState(true);
  const [paginationMode, setPaginationMode] = useState<'auto-sections' | 'compact'>(
    isGenerateMode ? 'compact' : 'auto-sections'
  );

  useEffect(() => {
    setPaginationMode(isGenerateMode ? 'compact' : 'auto-sections');
  }, [isGenerateMode]);

  const stats = useMemo(() => {
    const included = drafts.filter((d) => d.included);
    const interactiveCount = included.filter(
      (d) =>
        d.kind === 'multiple-choice' ||
        d.kind === 'true-false' ||
        d.kind === 'cloze-drag' ||
        d.kind === 'data-table' ||
        d.kind === 'graph' ||
        d.kind === 'embed' ||
        d.kind === 'open-response'
    ).length;
    return {
      total: drafts.length,
      included: included.length,
      interactive: interactiveCount,
    };
  }, [drafts]);

  // Live elapsed-seconds counter while the AI generates (synced to bgState.startedAt so reopen keeps accurate time)
  useEffect(() => {
    if (!(isGenerateMode && isParsing)) {
      setElapsedSec(0);
      return;
    }
    const startedAt = bgState.startedAt || Date.now();
    setElapsedSec(Math.max(0, Math.round((Date.now() - startedAt) / 1000)));
    const timer = window.setInterval(() => {
      setElapsedSec(Math.max(0, Math.round((Date.now() - startedAt) / 1000)));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isGenerateMode, isParsing, bgState.startedAt]);

  if (!isOpen || typeof document === 'undefined') return null;

  const handleCloseModal = () => {
    if (isParsing) {
      showToast?.(
        isEl
          ? '⏳ Η δημιουργία συνεχίζει στο παρασκήνιο — θα ειδοποιηθείς μόλις ετοιμαστεί!'
          : '⏳ AI generation continues in the background — you’ll be notified when ready!'
      );
    }
    onClose();
  };

  const handleSelectedFile = (
    file: File | null | undefined,
    explicitEngine?: 'local' | 'ai'
  ) => {
    if (!file) return;
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.docx') && !lower.endsWith('.pdf')) {
      setLocalError(
        isEl
          ? 'Υποστηρίζονται αρχεία Word (.docx) και ψηφιακά PDF (.pdf).'
          : 'Supported formats: Word (.docx) and digital PDF (.pdf).'
      );
      return;
    }
    setLocalError(null);
    lastFileRef.current = file;
    const activeEngine = explicitEngine ?? importEngine;
    startWorksheetImportBackgroundJob({
      file,
      engine: activeEngine,
      locale,
      showToast,
    });
  };

  const handleSwitchEngine = (nextEngine: 'local' | 'ai') => {
    if (nextEngine === importEngine || isParsing) return;
    setWorksheetBgImportEngine(nextEngine);
    if (lastFileRef.current) {
      handleSelectedFile(lastFileRef.current, nextEngine);
    }
  };

  const handleGenerate = (req: AiWorksheetGenerateRequest) => {
    setLocalError(null);
    setShowGenerateForm(false);
    startWorksheetGenerateBackgroundJob(req, showToast);
  };

  const updateDraft = (id: string, patch: Partial<WorksheetDraftItem>) => {
    updateWorksheetBgDrafts(mode, (prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  };

  const handleChangeKind = (item: WorksheetDraftItem, nextKind: DraftItemKind) => {
    const patch: Partial<WorksheetDraftItem> = { kind: nextKind };
    if (nextKind === 'multiple-choice' && (!item.options || item.options.length < 2)) {
      patch.options = [
        isEl ? 'Επιλογή Α' : 'Option A',
        isEl ? 'Επιλογή Β' : 'Option B',
        isEl ? 'Επιλογή Γ' : 'Option C',
      ];
      patch.correctOptionIdx = 0;
    }
    if (nextKind === 'true-false' && typeof item.correctBoolean !== 'boolean') {
      patch.correctBoolean = true;
    }
    if (nextKind === 'cloze-drag' && !item.clozeTemplate) {
      patch.clozeTemplate = item.bodyText.includes('[')
        ? item.bodyText
        : `${item.bodyText} [${isEl ? 'λέξη' : 'word'}]`;
    }
    if (nextKind === 'hypothesis-puzzle' && !item.hypothesisSentence) {
      patch.hypothesisSentence = item.bodyText;
    }
    updateDraft(item.id, patch);
  };

  const handleConfirm = () => {
    if (!rawDoc || stats.included === 0) return;
    const res = onConfirmImport(drafts, rawDoc.title, {
      allowSelfCheck,
      paginationMode,
      insertTarget: 'replace-if-empty',
      locale,
    });
    if (res !== false) {
      clearWorksheetBgJob(mode);
      onClose();
    }
  };

  const letters = isEl ? OPTION_LETTERS_EL : OPTION_LETTERS_EN;

  return createPortal(
    <div
      data-ui-panel="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleCloseModal();
        }
      }}
      style={{ zIndex: 100080 }}
      className="fixed inset-0 bg-[#1b2a4a]/35 backdrop-blur-md flex items-center justify-center p-3 sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[88vh] flex flex-col ipados-liquid-glass bg-[#fdfbf7]/92 backdrop-blur-2xl backdrop-saturate-200 rounded-2xl border border-white/85 ring-1 ring-[#dfd8cb]/80 shadow-[0_24px_64px_-12px_rgba(27,42,74,0.28),inset_0_1px_1px_rgba(255,255,255,0.95)] overflow-hidden text-[#1b2a4a]"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 bg-[#f7f5f0]/80 border-b border-[#dfd8cb] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#1b2a4a] text-white flex items-center justify-center shrink-0 shadow-xs">
              {isGenerateMode ? <Sparkles className="w-4.5 h-4.5" /> : <FileUp className="w-4.5 h-4.5" />}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-extrabold text-[#1b2a4a] truncate">
                  {isGenerateMode
                    ? isEl
                      ? 'Δημιουργία Σεναρίου (Template ή AI)'
                      : 'Create Scenario (Template or AI)'
                    : isEl
                    ? 'Ζωντάνεμα Σεναρίου (Word / PDF)'
                    : 'Convert Word / PDF to Live Scenario'}
                </h2>
                {!isGenerateMode && (
                <div className="inline-flex items-center p-0.5 rounded-lg bg-[#e6e1d7]/90 border border-[#d5cbb8] shrink-0">
                  <button
                    type="button"
                    disabled={isParsing}
                    onClick={() => handleSwitchEngine('local')}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-bold transition cursor-pointer ${
                      importEngine === 'local'
                        ? 'bg-[#1b2a4a] text-white shadow-2xs'
                        : 'text-[#4a6278] hover:text-[#1b2a4a]'
                    }`}
                    title={isEl ? 'Τοπική μετατροπή χωρίς AI (0 credits, άμεση)' : 'Local non-AI conversion (0 credits, instant)'}
                  >
                    <Zap className="w-3 h-3" />
                    <span>{isEl ? 'Χωρίς AI' : 'No AI'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={isParsing}
                    onClick={() => handleSwitchEngine('ai')}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-bold transition cursor-pointer ${
                      importEngine === 'ai'
                        ? 'bg-[#234978] text-white shadow-2xs'
                        : 'text-[#4a6278] hover:text-[#1b2a4a]'
                    }`}
                    title={isEl ? 'Έξυπνη μετατροπή με Gemini AI (αυτόματοι πίνακες, εξισώσεις, κλειδί απαντήσεων & scan PDF)' : 'Smart Gemini AI conversion (tables, equations, auto answer-key & scanned PDFs)'}
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>{isEl ? 'Έξυπνη (AI)' : 'Smart (AI)'}</span>
                  </button>
                </div>
                )}
              </div>
              <p className="text-[11px] text-[#5c768d] truncate">
                {rawDoc
                  ? `${isGenerateMode ? '' : `${rawDoc.fileName} • ${rawDoc.pageCount} ${isEl ? 'σελ.' : 'pg.'} • `}${stats.included}/${stats.total} ${isEl ? 'στοιχεία' : 'items'} (${stats.interactive} ${isEl ? 'διαδραστικά' : 'interactive'})${isGenerateMode && generatedModel ? ` • ${generatedModel.replace('gemini-', 'Gemini ')}` : ''}`
                  : isGenerateMode
                  ? isEl
                    ? 'Θέμα ή link βιβλίου → νέο διαδραστικό σενάριο σε Ενιαία Σελίδα (Template χωρίς AI ή με AI)'
                    : 'Topic or textbook link → new interactive scenario (Template without AI or with AI)'
                  : isEl
                  ? 'Εισαγωγή .docx ή ψηφιακού .pdf → αυτόματη μετατροπή σε διαδραστικό σενάριο ExplainBoards'
                  : 'Import .docx or digital .pdf → automatic conversion into ExplainBoards blocks'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCloseModal}
            className="p-1.5 rounded-lg hover:bg-white/80 text-[#5c768d] hover:text-[#1b2a4a] transition cursor-pointer shrink-0"
            title={isParsing ? (isEl ? 'Συνέχεια στο παρασκήνιο' : 'Continue in background') : isEl ? 'Κλείσιμο' : 'Close'}
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Hidden File Input */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".docx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            void handleSelectedFile(f);
          }}
        />

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
          {isGenerateMode && !isParsing && (!rawDoc || showGenerateForm) && (
            <AiWorksheetGenerateForm
              locale={locale}
              initial={lastGenerateReqRef.current}
              onGenerate={(req) => void handleGenerate(req)}
              onApplyTemplate={
                onApplyTemplate
                  ? (params) => {
                      onApplyTemplate(params);
                      onClose();
                    }
                  : undefined
              }
            />
          )}

          {!isGenerateMode && !rawDoc && !isParsing && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingFile(true);
              }}
              onDragLeave={() => setIsDraggingFile(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingFile(false);
                void handleSelectedFile(e.dataTransfer.files?.[0]);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`rounded-xl border-2 border-dashed p-8 sm:p-10 text-center transition cursor-pointer ${
                isDraggingFile
                  ? 'border-[#234978] bg-[#e8eef6]/60'
                  : 'border-[#cfc6b6] bg-[#f7f5f0]/70 hover:border-[#234978] hover:bg-white/80'
              }`}
            >
              <div className="w-12 h-12 rounded-xl bg-[#e8eef6] text-[#234978] flex items-center justify-center mx-auto mb-3">
                <FileUp className="w-6 h-6" />
              </div>
              <div className="text-sm font-extrabold text-[#1b2a4a]">
                {isEl
                  ? 'Επίλεξε ή σύρε εδώ ένα Φύλλο Εργασίας (.docx ή .pdf)'
                  : 'Choose or drag a Worksheet file here (.docx or .pdf)'}
              </div>
              <p className="mt-1.5 text-xs text-[#5c768d] max-w-md mx-auto leading-relaxed">
                {isEl
                  ? 'Αναγνωρίζει αυτόματα Ενότητες, Πίνακες Τιμών, Γραφήματα, Πολλαπλής Επιλογής, Σωστό/Λάθος, Κενά, Εικόνες και ενσωματώνει ζωντανά links PhET / YouTube / GeoGebra.'
                  : 'Automatically detects Sections, Data Tables, Graphs, Multiple Choice, True/False, Fill-in-Blanks, Images, and live PhET / YouTube / GeoGebra embeds.'}
              </p>
              <div className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1b2a4a] hover:bg-[#234978] text-white text-xs font-bold shadow-xs transition">
                <FileUp className="w-3.5 h-3.5" />
                <span>{isEl ? 'Επιλογή Αρχείου Word / PDF' : 'Select Word / PDF File'}</span>
              </div>
            </div>
          )}

          {isParsing && (
            <div className="py-14 flex flex-col items-center justify-center gap-3 text-center">
              <Loader2 className="w-8 h-8 animate-spin text-[#234978]" />
              <div className="text-sm font-bold text-[#1b2a4a]">
                {isGenerateMode
                  ? isEl
                    ? 'Δημιουργία ερωτήσεων, πίνακα & κλειδιού απαντήσεων...'
                    : 'Creating questions, table & answer key...'
                  : isEl
                  ? 'Ανάγνωση δομής, πινάκων & ερωτήσεων...'
                  : 'Reading structure, tables & questions...'}
              </div>
              <div className="text-xs text-[#5c768d]">
                {isGenerateMode
                  ? `${generateProgress ||
                      (isEl
                        ? 'Συνήθως 15–40 δευτερόλεπτα...'
                        : 'Usually 15–40 seconds...')} • ${elapsedSec}s`
                  : importEngine === 'ai'
                  ? isEl
                    ? 'Έξυπνη ανάλυση με Gemini AI (πίνακες, εξισώσεις & αυτόματο κλειδί απαντήσεων)...'
                    : 'Smart Gemini AI analysis (tables, equations & automatic answer key)...'
                  : isEl
                  ? '100% τοπικά στον browser — χωρίς AI'
                  : '100% locally in your browser — no AI'}
              </div>
              <div className="text-[11px] text-[#4a6278]/85 mt-1">
                {isEl
                  ? 'Μπορείς να κλείσεις το παράθυρο — η δημιουργία συνεχίζει στο παρασκήνιο.'
                  : 'You can close this window — generation keeps running in the background.'}
              </div>
            </div>
          )}

          {parseError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 flex items-start gap-2.5 text-xs text-rose-800">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <div className="flex-1">{parseError}</div>
            </div>
          )}

          {rawDoc && !isParsing && !(isGenerateMode && showGenerateForm) && (
            <>
              {/* Warnings (e.g. Scanned PDF) */}
              {rawDoc.warnings.length > 0 && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 space-y-1 text-xs text-amber-900">
                  {rawDoc.warnings.map((w, idx) => (
                    <div key={idx} className="flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                      <span>{w}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Global Options Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#f7f5f0] border border-[#dfd8cb]">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-2 text-xs font-bold text-[#1b2a4a] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allowSelfCheck}
                      onChange={(e) => setAllowSelfCheck(e.target.checked)}
                      className="rounded accent-[#234978] w-3.5 h-3.5 cursor-pointer"
                    />
                    <span>
                      {isEl ? 'Κουμπί «Έλεγχος» για μαθητή' : 'Allow student self-check'}
                    </span>
                  </label>

                  <div className="flex items-center gap-1 bg-white/80 p-0.5 rounded-lg border border-[#dfd8cb]">
                    <button
                      type="button"
                      onClick={() => setPaginationMode('auto-sections')}
                      className={`px-2 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                        paginationMode === 'auto-sections'
                          ? 'bg-[#1b2a4a] text-white'
                          : 'text-[#5c768d] hover:text-[#1b2a4a]'
                      }`}
                    >
                      {isEl ? 'Σελίδα ανά Ενότητα' : 'Page per Section'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaginationMode('compact')}
                      className={`px-2 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                        paginationMode === 'compact'
                          ? 'bg-[#1b2a4a] text-white'
                          : 'text-[#5c768d] hover:text-[#1b2a4a]'
                      }`}
                    >
                      {isEl ? 'Συμπαγής Διάταξη' : 'Compact Layout'}
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (isGenerateMode) {
                      setShowGenerateForm(true);
                    } else {
                      fileInputRef.current?.click();
                    }
                  }}
                  className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#e8eef6] border border-[#dfd8cb] text-[11px] font-bold text-[#234978] transition cursor-pointer"
                >
                  {isGenerateMode
                    ? isEl
                      ? 'Αλλαγή θέματος / Ξανά'
                      : 'Change topic / Retry'
                    : isEl
                    ? 'Αλλαγή Αρχείου'
                    : 'Change File'}
                </button>
              </div>

              {/* Draft Cards List */}
              {drafts.length === 0 ? (
                <div className="rounded-xl bg-[#f7f5f0] border border-[#dfd8cb] p-6 text-center text-xs text-[#5c768d]">
                  {isEl
                    ? 'Δεν εντοπίστηκε δομημένο κείμενο στο αρχείο.'
                    : 'No structured text was detected in this file.'}
                </div>
              ) : (
                <div className="space-y-2">
                  {drafts.map((item, idx) => {
                    const badge = KIND_BADGE_MAP[item.kind];
                    return (
                      <div
                        key={item.id}
                        className={`rounded-xl border p-3 transition ${
                          item.included
                            ? 'bg-white/90 border-[#dfd8cb] shadow-2xs'
                            : 'bg-[#f4f1ea]/60 border-[#e5dfd3] opacity-65'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={item.included}
                              onChange={(e) => updateDraft(item.id, { included: e.target.checked })}
                              className="w-3.5 h-3.5 accent-[#234978] cursor-pointer shrink-0"
                            />
                            <span className="text-[11px] font-mono text-[#64748b] shrink-0">
                              #{idx + 1}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] text-[10px] font-bold shrink-0 ${badge.cls}`}
                            >
                              {renderKindIcon(item.kind)}
                              <span>{isEl ? badge.labelEl : badge.labelEn}</span>
                            </span>
                            {item.autoExcludedReason && !item.included && (
                              <span className="text-[10.5px] text-[#64748b] italic truncate">
                                ({item.autoExcludedReason})
                              </span>
                            )}
                          </div>

                          <select
                            value={item.kind}
                            onChange={(e) => handleChangeKind(item, e.target.value as DraftItemKind)}
                            disabled={item.kind === 'image'}
                            className="px-2 py-1 rounded-lg bg-[#f7f5f0] border border-[#dfd8cb] text-[11px] font-semibold text-[#1b2a4a] cursor-pointer outline-none"
                          >
                            {KIND_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {isEl ? opt.labelEl : opt.labelEn}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Item Content & Quick Answer-Key Controls */}
                        {item.included && (
                          <div className="mt-2 pl-5.5 space-y-2">
                            {item.kind === 'section-header' && (
                              <input
                                type="text"
                                value={item.title}
                                onChange={(e) => updateDraft(item.id, { title: e.target.value })}
                                className="w-full px-2.5 py-1 rounded-lg bg-[#f7f5f0] border border-[#dfd8cb] text-xs font-extrabold text-[#1b2a4a] outline-none focus:border-[#234978]"
                              />
                            )}

                            {(item.kind === 'text' || item.kind === 'open-response') && (
                              <p className="text-xs text-[#334155] leading-relaxed whitespace-pre-line">
                                {item.bodyText}
                              </p>
                            )}

                            {item.kind === 'embed' && (
                              <div className="flex flex-wrap items-center gap-2 text-xs text-[#0369a1] bg-[#f0f9ff] border border-[#bae6fd] rounded-lg px-2.5 py-1.5">
                                <Video className="w-3.5 h-3.5 shrink-0" />
                                <span className="font-bold">{item.embedProviderLabel}:</span>
                                <span className="truncate font-mono text-[11px] text-[#0c4a6e]">
                                  {item.embedUrl}
                                </span>
                              </div>
                            )}

                            {item.kind === 'multiple-choice' && (
                              <div className="space-y-1.5">
                                <div className="text-xs font-bold text-[#1b2a4a]">{item.bodyText}</div>
                                <div className="flex flex-wrap gap-1.5">
                                  {(item.options || []).map((optText, oIdx) => {
                                    const isKey = (item.correctOptionIdx ?? 0) === oIdx;
                                    return (
                                      <button
                                        key={oIdx}
                                        type="button"
                                        onClick={() => updateDraft(item.id, { correctOptionIdx: oIdx })}
                                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                                          isKey
                                            ? 'bg-[#dcfce7] border-[#16a34a] text-[#166534]'
                                            : 'bg-[#f7f5f0] border-[#dfd8cb] text-[#334155] hover:border-[#234978]'
                                        }`}
                                        title={isEl ? 'Κλικ για ορισμό ως σωστή απάντηση' : 'Click to mark correct'}
                                      >
                                        <span className="font-extrabold">{letters[oIdx] || oIdx + 1}.</span>
                                        <span className="max-w-[260px] truncate">{optText}</span>
                                        {isKey && <Check className="w-3 h-3 shrink-0" />}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}

                            {item.kind === 'true-false' && (
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-[#1b2a4a] flex-1 min-w-[220px]">
                                  {item.bodyText}
                                </span>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => updateDraft(item.id, { correctBoolean: true })}
                                    className={`px-2.5 py-1 rounded-lg border text-xs font-bold cursor-pointer transition ${
                                      item.correctBoolean !== false
                                        ? 'bg-[#dcfce7] border-[#16a34a] text-[#166534]'
                                        : 'bg-[#f7f5f0] border-[#dfd8cb] text-[#64748b]'
                                    }`}
                                  >
                                    {isEl ? 'Σωστό ✓' : 'True ✓'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => updateDraft(item.id, { correctBoolean: false })}
                                    className={`px-2.5 py-1 rounded-lg border text-xs font-bold cursor-pointer transition ${
                                      item.correctBoolean === false
                                        ? 'bg-rose-100 border-rose-500 text-rose-800'
                                        : 'bg-[#f7f5f0] border-[#dfd8cb] text-[#64748b]'
                                    }`}
                                  >
                                    {isEl ? 'Λάθος ✓' : 'False ✓'}
                                  </button>
                                </div>
                              </div>
                            )}

                            {item.kind === 'cloze-drag' && (
                              <div className="space-y-1">
                                <div className="text-[10.5px] font-semibold text-[#92400e]">
                                  {isEl
                                    ? 'Οι λέξεις μέσα σε [αγκύλες] γίνονται Drag & Drop κενά:'
                                    : 'Words in [brackets] become Drag & Drop blanks:'}
                                </div>
                                <textarea
                                  rows={2}
                                  value={item.clozeTemplate || item.bodyText}
                                  onChange={(e) => updateDraft(item.id, { clozeTemplate: e.target.value })}
                                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#fffbeb]/80 border border-[#fde68a] text-xs text-[#1b2a4a] outline-none focus:border-[#d97706]"
                                />
                                {(item.clozeDistractors?.length || 0) > 0 && (
                                  <div className="text-[10.5px] text-[#64748b]">
                                    {isEl ? 'Λάθος λέξεις στην τράπεζα:' : 'Distractor words:'}{' '}
                                    {item.clozeDistractors!.join(' • ')}
                                  </div>
                                )}
                              </div>
                            )}

                            {item.kind === 'hypothesis-puzzle' && (
                              <div className="space-y-1">
                                <div className="text-[10.5px] font-semibold text-[#86198f]">
                                  {isEl
                                    ? 'Ο μαθητής συνθέτει την υπόθεση «Όταν …, τότε …» με κουμπώματα:'
                                    : 'Student builds the hypothesis “When …, then …” from pieces:'}
                                </div>
                                <input
                                  type="text"
                                  value={item.hypothesisSentence || item.bodyText}
                                  onChange={(e) =>
                                    updateDraft(item.id, { hypothesisSentence: e.target.value, bodyText: e.target.value })
                                  }
                                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#fdf4ff]/80 border border-[#f0abfc] text-xs text-[#1b2a4a] outline-none focus:border-[#a21caf]"
                                />
                                {(item.hypothesisVerbAlts?.length || 0) + (item.hypothesisVariableAlts?.length || 0) > 0 && (
                                  <div className="text-[10.5px] text-[#64748b]">
                                    {isEl ? 'Λάθος εναλλακτικά:' : 'Wrong alternatives:'}{' '}
                                    {[...(item.hypothesisVerbAlts || []), ...(item.hypothesisVariableAlts || [])].join(' • ')}
                                  </div>
                                )}
                              </div>
                            )}

                            {item.kind === 'data-table' && item.tableColumns && item.tableRows && (
                              <div className="space-y-1.5">
                                <div className="text-[10.5px] text-[#5c768d]">
                                  {isEl
                                    ? 'Πάτησε 🔒 / ✎ στη στήλη για να διαλέξεις ποιες στήλες συμπληρώνει ο μαθητής:'
                                    : 'Click 🔒 / ✎ on a column header to toggle locked hint vs student input:'}
                                </div>
                                <div className="overflow-x-auto">
                                  <table className="w-full text-[11px] border-collapse">
                                    <thead>
                                      <tr>
                                        {item.tableColumns.map((col, cIdx) => {
                                          const isLocked = Boolean(item.tableLockedCols?.[cIdx]);
                                          return (
                                            <th
                                              key={cIdx}
                                              className="border border-[#dfd8cb] bg-[#f7f5f0] px-2 py-1 text-left"
                                            >
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  const nextLocks = [...(item.tableLockedCols || [])];
                                                  nextLocks[cIdx] = !isLocked;
                                                  updateDraft(item.id, { tableLockedCols: nextLocks });
                                                }}
                                                className="inline-flex items-center gap-1 font-bold text-[#1b2a4a] hover:text-[#234978] cursor-pointer"
                                                title={
                                                  isLocked
                                                    ? isEl
                                                      ? 'Κλειδωμένη στήλη (κλικ για ξεκλείδωμα στον μαθητή)'
                                                      : 'Locked column (click to make student editable)'
                                                    : isEl
                                                    ? 'Συμπληρώνει ο μαθητής (κλικ για κλείδωμα)'
                                                    : 'Student fills this column (click to lock)'
                                                }
                                              >
                                                {isLocked ? (
                                                  <Lock className="w-3 h-3 text-[#5c768d] shrink-0" />
                                                ) : (
                                                  <Unlock className="w-3 h-3 text-[#234978] shrink-0" />
                                                )}
                                                <span className="truncate max-w-[140px]">{col}</span>
                                              </button>
                                            </th>
                                          );
                                        })}
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {item.tableRows.slice(0, 3).map((r, rIdx) => (
                                        <tr key={rIdx}>
                                          {item.tableColumns!.map((_, cIdx) => {
                                            const isLocked = Boolean(item.tableLockedCols?.[cIdx]);
                                            return (
                                              <td
                                                key={cIdx}
                                                className={`border border-[#dfd8cb] px-2 py-0.5 ${
                                                  isLocked ? 'bg-[#f7f5f0]/60 text-[#334155]' : 'bg-white text-[#234978] font-semibold'
                                                }`}
                                              >
                                                {r[cIdx] || (isLocked ? '—' : '✎')}
                                              </td>
                                            );
                                          })}
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                                {item.tableRows.length > 3 && (
                                  <div className="text-[10.5px] text-[#64748b]">
                                    + {item.tableRows.length - 3} {isEl ? 'ακόμα γραμμές' : 'more rows'}
                                  </div>
                                )}
                              </div>
                            )}

                            {item.kind === 'graph' && (
                              <div className="text-xs text-[#5b21b6] bg-[#f5f3ff] border border-[#ddd6fe] rounded-lg px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2">
                                <span>
                                  <b>{item.graphXLabel}</b> × <b>{item.graphYLabel}</b> (0..{item.graphXMax}, 0..{item.graphYMax})
                                </span>
                                {item.linkedTableDraftId && (
                                  <span className="px-1.5 py-0.5 rounded-[5px] bg-white text-[#5b21b6] text-[10px] font-bold border border-[#ddd6fe]">
                                    {isEl ? 'Συνδεδεμένο με Πίνακα ✓' : 'Linked to Table ✓'}
                                  </span>
                                )}
                              </div>
                            )}

                            {item.kind === 'image' && item.imageDataUrl && (
                              <img
                                src={item.imageDataUrl}
                                alt="Extracted figure"
                                className="max-h-28 rounded-lg border border-[#dfd8cb] bg-white object-contain"
                              />
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-5 py-3 bg-[#f7f5f0]/85 border-t border-[#dfd8cb] shrink-0">
          <div className="text-[11px] text-[#5c768d]">
            {rawDoc
              ? isEl
                ? 'Υποστηρίζει 100% επεξεργασία μετά την εισαγωγή (κίνηση, αλλαγή, Undo).'
                : 'Fully editable after import (move, edit, Undo).'
              : isEl
              ? 'Τοπική επεξεργασία • 0 € κόστος • Διάφανα εργαλεία ExplainBoards'
              : 'Local parsing • Zero AI cost • Native ExplainBoards blocks'}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCloseModal}
              className="px-3.5 py-2 rounded-lg bg-white hover:bg-[#efebe3] border border-[#dfd8cb] text-xs font-bold text-[#1b2a4a] transition cursor-pointer"
            >
              {isParsing
                ? isEl
                  ? 'Στο παρασκήνιο'
                  : 'Run in background'
                : isEl
                ? 'Κλείσιμο'
                : 'Close'}
            </button>
            <button
              type="button"
              disabled={!rawDoc || stats.included === 0 || isParsing}
              onClick={handleConfirm}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1b2a4a] hover:bg-[#234978] disabled:opacity-45 text-white text-xs font-bold shadow-xs transition cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>
                {isEl
                  ? `Δημιουργία Σεναρίου (${stats.included})`
                  : `Create Scenario (${stats.included})`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default WorksheetImportPreviewModal;
