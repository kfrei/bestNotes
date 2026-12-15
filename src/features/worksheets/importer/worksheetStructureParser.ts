import { resolveSmartEmbedUrl } from '../types';
import type { RawDocNode, RawWorksheetDocument, WorksheetDraftItem } from './types';

function makeDraftId(prefix: string, idx: number): string {
  return `draft-${prefix}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
}

const DOT_LINE_ONLY_RE = /^[\s._…\-–—•·]{8,}$/;
const INLINE_BLANK_RE = /(?:\.{4,}|…{2,}|_{4,})/;
const BRACKET_OPT_RE = /^\s*\[\s*([α-ωΑ-Ωa-zA-Z])\s*\]\s+(.+)$/;
const SUB_BULLET_OPT_RE = /^\s*[oο◦▪▫]\s+(.+)$/;
const LETTER_DOT_OPT_RE = /^\s*([αβγδεa-e])[.)]\s+(.+)$/i;
const INLINE_MCQ_SPLIT_RE = /(?:^|\s)([αβγδεa-d])\.\s*/gi;
const TF_END_MARKER_RE = /(?:\[\s*[\s._…]*\s*\]|\(\s*Σ\s*\/\s*Λ\s*\)|ΣΩΣΤΟ\s*\/\s*ΛΑΘΟΣ)\s*\.?$/i;
const YES_NO_PROMPT_RE =
  /(?:^|[\s;(])(ΝΑΙ\s*[,/]\s*ΟΧΙ|ΣΩΣΤΟ\s*[,/]\s*ΛΑΘΟΣ|TRUE\s*[,/]\s*FALSE)(?=$|[\s.,;)?!…_])/i;

const ADMIN_SKIP_PATTERNS: Array<{ re: RegExp; reason: string }> = [
  { re: /^(?:ονοματεπ[ώω]νυμο|όνομα\s*\/?\s*επώνυμο|onoma\s*\/?\s*επωνυμο)\s*[:.]?/i, reason: 'Καλύπτεται αυτόματα από την είσοδο Μαθητή' },
  { re: /^ονόματα\s+μελών\s+ομάδας/i, reason: 'Καλύπτεται από την είσοδο Μαθητή' },
  { re: /^ημερομηνία\s*:.*τμήμα\s*:/i, reason: 'Καλύπτεται αυτόματα από την είσοδο Μαθητή' },
  { re: /^\d+\.\s*_{4,}.*(?:αναλυτής|καταγραφέας|εκπρόσωπος)/i, reason: 'Πεδίο ονομάτων ομάδας' },
  { re: /όταν\s+συμπληρώσετε\s+το\s+φύλλο.*αποθηκεύσετε/i, reason: 'Η υποβολή γίνεται αυτόματα στο ExplainBoards' },
  { re: /να\s+δημιουργήσετε\s+μέσα\s+στο\s+φάκελο\s+έγγραφα/i, reason: 'Η υποβολή γίνεται αυτόματα στο ExplainBoards' },
  { re: /να\s+αποθηκεύσετε\s+εκεί\s+το\s+αρχείο/i, reason: 'Η υποβολή γίνεται αυτόματα στο ExplainBoards' },
];

const SECTION_HEADER_RE =
  /^(?:ΜΕΡΟΣ\s+\d|Φάση\s+\d|ΦΥΛΛΟ\s+(?:ΕΡΓΑΣΙΑΣ|ΑΞΙΟΛΟΓΗΣΗΣ)|\d+ο?\s+ΦΥΛΛΟ\s+(?:ΕΡΓΑΣΙΑΣ|ΑΞΙΟΛΟΓΗΣΗΣ)|Μαθησιακοί\s+Στόχοι|Εισαγωγή|Εφαρμόζω|ΘΕΜΑ\s*:|ΕΝΟΤΗΤΑ\s+\d|PART\s+\d|PHASE\s+\d|WORKSHEET)/i;

const GRAPH_PROMPT_RE =
  /(?:διάγραμμα|γραφική\s+παράσταση|γράφημα|τοποθετήστε\s+τα\s+πειραματικά\s+σημεία|σχηματίστε\s+ένα\s+γράφημα|plot\s+(?:the\s+)?graph)/i;

const TF_INTRO_RE =
  /(?:σωστ[έήόά][ςσ]?\s*\(?\s*σ\s*\)?\s*[ήη/]\s*λανθασμ|σωστό\s*\/\s*λάθος|με\s*\(\s*σ\s*\)\s*ή\s*\(\s*λ\s*\)|true\s*\/\s*false)/i;

function isBlankTableCell(cell: string): boolean {
  const c = (cell || '').trim();
  if (!c) return true;
  if (/^[._…\-–—]+$/.test(c)) return true;
  return false;
}

function extractWordBankFromText(text: string): string[] {
  const m = text.match(/(?:έννοιες|λέξεις|words|terms)\s*:\s*([^):.\n]+)/i);
  if (!m?.[1]) return [];
  return m[1]
    .split(/[,;·/]+/)
    .map((w) => w.trim().replace(/\.$/, ''))
    .filter((w) => w.length >= 2 && w.length <= 40);
}

function buildClozeTemplateFromSentence(text: string, wordBank: string[], bankCursor: { idx: number }): string {
  let blankNum = 0;
  return text.replace(/(?:\.{4,}|…{2,}|_{4,})/g, () => {
    blankNum += 1;
    if (bankCursor.idx < wordBank.length) {
      return `[${wordBank[bankCursor.idx++]}]`;
    }
    return `[κενό_${blankNum}]`;
  });
}

function parseInlineMultipleChoiceOptions(line: string): string[] {
  const matches = Array.from(line.matchAll(INLINE_MCQ_SPLIT_RE));
  if (matches.length < 2) return [];
  const opts: string[] = [];
  for (let i = 0; i < matches.length; i++) {
    const start = (matches[i].index ?? 0) + matches[i][0].length;
    const end = i + 1 < matches.length ? (matches[i + 1].index ?? line.length) : line.length;
    const val = line.slice(start, end).trim();
    if (val) opts.push(val);
  }
  return opts.length >= 2 ? opts : [];
}

function stripUrlsFromDisplayText(text: string, urls: string[]): string {
  let out = text;
  for (const u of urls) {
    out = out.split(u).join('');
  }
  return out
    .replace(/\(\s*επισκεφτείτε\s+εδώ\s+την\s+προσομοίωση\s*\)/gi, '')
    .replace(/\(\s*\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function inferNumericColMax(rows: string[][], colIdx: number, fallback: number): number {
  let maxVal = 0;
  for (const r of rows) {
    const raw = (r[colIdx] || '').trim().replace(',', '.');
    const n = Number(raw);
    if (Number.isFinite(n) && n > maxVal) maxVal = n;
  }
  if (maxVal <= 0) return fallback;
  // Round up cleanly for readable graph axis
  if (maxVal <= 5) return Math.ceil(maxVal * 2) / 2 + 0.5;
  if (maxVal <= 20) return Math.ceil(maxVal / 5) * 5;
  return Math.ceil(maxVal / 10) * 10;
}

function isEmbeddableInteractiveUrl(url: string): { ok: boolean; label: string } {
  const res = resolveSmartEmbedUrl(url, 'el');
  if (
    res.provider === 'phet' ||
    res.provider === 'youtube' ||
    res.provider === 'geogebra' ||
    res.provider === 'vimeo'
  ) {
    return { ok: true, label: res.label || res.provider };
  }
  const lower = url.toLowerCase();
  if (
    lower.includes('desmos.com') ||
    lower.includes('wordwall.net') ||
    lower.includes('learningapps.org') ||
    lower.includes('genial.ly')
  ) {
    return { ok: true, label: res.label || 'Interactive Embed' };
  }
  return { ok: false, label: '' };
}

/**
 * Shared 100% deterministic, zero-AI rule engine that converts `RawWorksheetDocument`
 * (from either `docxReader` or `pdfWorksheetReader`) into editable `WorksheetDraftItem[]`
 * mapped 1-to-1 onto ExplainBoards' existing transparent Worksheet Blocks.
 */
export function parseRawDocumentToWorksheetDrafts(doc: RawWorksheetDocument): WorksheetDraftItem[] {
  const drafts: WorksheetDraftItem[] = [];
  const nodes = doc.nodes;
  let seq = 0;
  let inTrueFalseSection = false;
  let pendingWordBank: string[] = [];
  let lastTableDraft: WorksheetDraftItem | null = null;
  const emittedEmbedUrls = new Set<string>();
  let i = 0;

  while (i < nodes.length) {
    const node = nodes[i];
    const text = (node.text || '').trim();

    // 1. Embedded figure image
    if (node.kind === 'image' && node.imageDataUrl) {
      drafts.push({
        id: makeDraftId('img', seq++),
        kind: 'image',
        pageIndex: node.pageIndex,
        included: true,
        title: 'Εικόνα / Διάγραμμα',
        bodyText: '',
        imageDataUrl: node.imageDataUrl,
        imageWidth: node.imageWidth,
        imageHeight: node.imageHeight,
      });
      i++;
      continue;
    }

    // 2. Structured Data Table
    if (node.kind === 'table' && node.tableRows && node.tableRows.length >= 2) {
      inTrueFalseSection = false;
      const rawRows = node.tableRows;
      const colCount = Math.max(...rawRows.map((r) => r.length), 2);
      const columns = Array.from({ length: colCount }, (_, cIdx) => rawRows[0][cIdx] || `Στήλη ${cIdx + 1}`);
      const dataRows = rawRows.slice(1).map((r) =>
        Array.from({ length: colCount }, (_, cIdx) => {
          const cell = (r[cIdx] || '').trim();
          return isBlankTableCell(cell) ? '' : cell;
        })
      );

      // Auto-lock columns that have pre-filled reference values; unlock empty columns for students
      const lockedCols = Array.from({ length: colCount }, (_, cIdx) => {
        const nonEmpty = dataRows.filter((r) => r[cIdx].length > 0).length;
        return nonEmpty >= Math.ceil(dataRows.length * 0.5);
      });
      // Ensure at least the last column is editable if ALL columns came prefilled with teacher answer key
      if (lockedCols.every(Boolean) && colCount >= 2) {
        lockedCols[colCount - 1] = false;
      }

      const tblDraft: WorksheetDraftItem = {
        id: makeDraftId('tbl', seq++),
        kind: 'data-table',
        pageIndex: node.pageIndex,
        included: true,
        title: `Πίνακας Δεδομένων (${columns.slice(0, 3).join(' · ')})`.slice(0, 72),
        bodyText: '',
        tableColumns: columns,
        tableRows: dataRows,
        tableLockedCols: lockedCols,
      };
      drafts.push(tblDraft);
      lastTableDraft = tblDraft;
      i++;
      continue;
    }

    // Skip standalone dotted lines (already attached to preceding open question)
    if (!text || DOT_LINE_ONLY_RE.test(text)) {
      i++;
      continue;
    }

    // 3. Auto-excluded administrative paper lines (student name, save to Documents folder, etc.)
    const adminMatch = ADMIN_SKIP_PATTERNS.find((p) => p.re.test(text));
    if (adminMatch) {
      drafts.push({
        id: makeDraftId('skip', seq++),
        kind: 'text',
        pageIndex: node.pageIndex,
        included: false,
        autoExcludedReason: adminMatch.reason,
        title: text.slice(0, 64),
        bodyText: text,
      });
      i++;
      continue;
    }

    // 4. Section Header
    if (
      (node.kind === 'heading' || (node.isBold && text.length <= 95 && SECTION_HEADER_RE.test(text))) &&
      !INLINE_BLANK_RE.test(text)
    ) {
      inTrueFalseSection = false;
      pendingWordBank = [];
      drafts.push({
        id: makeDraftId('sec', seq++),
        kind: 'section-header',
        pageIndex: node.pageIndex,
        included: true,
        title: text.slice(0, 96),
        bodyText: '',
      });
      i++;
      continue;
    }

    // 5. Embedded PhET / YouTube / GeoGebra URLs inside paragraph or link node
    const embedUrls = (node.urls || [])
      .map((u) => ({ url: u, info: isEmbeddableInteractiveUrl(u) }))
      .filter((x) => x.info.ok);

    if (embedUrls.length > 0) {
      const remainingText = stripUrlsFromDisplayText(
        text,
        embedUrls.map((e) => e.url)
      );
      if (remainingText.length >= 10) {
        drafts.push({
          id: makeDraftId('txt', seq++),
          kind: 'text',
          pageIndex: node.pageIndex,
          included: true,
          title: 'Οδηγία Πειραματισμού',
          bodyText: remainingText,
        });
      }
      for (const emb of embedUrls) {
        const normUrl = emb.url.trim().toLowerCase();
        if (emittedEmbedUrls.has(normUrl)) continue;
        emittedEmbedUrls.add(normUrl);
        drafts.push({
          id: makeDraftId('emb', seq++),
          kind: 'embed',
          pageIndex: node.pageIndex,
          included: true,
          title: `Προσομοίωση / Βίντεο (${emb.info.label})`,
          bodyText: emb.url,
          embedUrl: emb.url,
          embedProviderLabel: emb.info.label,
        });
      }
      i++;
      continue;
    }

    // 6. True/False section intro or standalone True/False / Yes-No question
    if (TF_INTRO_RE.test(text) && !TF_END_MARKER_RE.test(text) && !YES_NO_PROMPT_RE.test(text)) {
      inTrueFalseSection = true;
      drafts.push({
        id: makeDraftId('txt', seq++),
        kind: 'text',
        pageIndex: node.pageIndex,
        included: true,
        title: 'Οδηγία Σωστό / Λάθος',
        bodyText: text,
      });
      i++;
      continue;
    }

    if (
      (inTrueFalseSection && (TF_END_MARKER_RE.test(text) || node.kind === 'list-item' || /^[•·\-]/.test(text))) ||
      TF_END_MARKER_RE.test(text) ||
      YES_NO_PROMPT_RE.test(text)
    ) {
      const cleanedStatement = text
        .replace(/^[•·\-]\s*/, '')
        .replace(/^\[\s*[α-ωΑ-Ωa-zA-Z]\s*\]\s*/, '')
        .replace(TF_END_MARKER_RE, '')
        .replace(/(?:^|\s)ΝΑΙ\s*[,/]\s*ΟΧΙ\s*[._…]*$/i, '')
        .trim();

      if (cleanedStatement.length >= 8) {
        drafts.push({
          id: makeDraftId('tf', seq++),
          kind: 'true-false',
          pageIndex: node.pageIndex,
          included: true,
          title: 'Σωστό / Λάθος',
          bodyText: cleanedStatement,
          correctBoolean: true,
        });
        i++;
        continue;
      }
    }

    // Check if this paragraph announces a word bank for upcoming cloze blanks
    const extractedBank = extractWordBankFromText(text);
    if (extractedBank.length >= 2) {
      pendingWordBank = extractedBank;
      // If the SAME paragraph also contains blanks, handle immediately below
      if (!INLINE_BLANK_RE.test(text)) {
        drafts.push({
          id: makeDraftId('txt', seq++),
          kind: 'text',
          pageIndex: node.pageIndex,
          included: true,
          title: 'Οδηγία Συμπλήρωσης',
          bodyText: text,
        });
        i++;
        continue;
      }
    }

    // 7. Multiple Choice detection (lookahead for `[ α ]`, `o ...`, `α. ... β. ...`, or sub-bullets)
    const collectedOptions: string[] = [];
    let lookahead = i + 1;
    let promptText = text;

    // Case 7a: Inline single-line options on the NEXT line (`α. 6cm β. 15cm γ. 30cm δ. 5cm`)
    if (lookahead < nodes.length && nodes[lookahead].kind !== 'table' && nodes[lookahead].kind !== 'image') {
      const inlineNextOpts = parseInlineMultipleChoiceOptions(nodes[lookahead].text);
      if (inlineNextOpts.length >= 2) {
        collectedOptions.push(...inlineNextOpts);
        lookahead += 1;
      }
    }

    // Case 7b: Multi-line options (`[ α ] ...`, `o ...`, `α) ...`, or nested listLevel > parent listLevel)
    if (collectedOptions.length === 0) {
      while (lookahead < nodes.length) {
        const nextNode = nodes[lookahead];
        if (nextNode.kind === 'table' || nextNode.kind === 'image' || nextNode.kind === 'heading') break;
        const nt = (nextNode.text || '').trim();
        if (!nt) {
          lookahead++;
          continue;
        }
        const mBracket = nt.match(BRACKET_OPT_RE);
        const mSub = nt.match(SUB_BULLET_OPT_RE);
        const mLetter = nt.match(LETTER_DOT_OPT_RE);
        const isNestedBullet =
          typeof nextNode.listLevel === 'number' &&
          nextNode.listLevel > (typeof node.listLevel === 'number' ? node.listLevel : -1) &&
          nextNode.listLevel >= 1;

        if (mBracket) {
          collectedOptions.push(mBracket[2].trim());
          lookahead++;
        } else if (mSub) {
          collectedOptions.push(mSub[1].trim());
          lookahead++;
        } else if (isNestedBullet) {
          collectedOptions.push(nt);
          lookahead++;
        } else if (mLetter && (collectedOptions.length > 0 || /[;:?]\s*$/.test(promptText))) {
          collectedOptions.push(mLetter[2].trim());
          lookahead++;
        } else {
          break;
        }
      }
    }

    if (collectedOptions.length >= 2) {
      inTrueFalseSection = false;
      drafts.push({
        id: makeDraftId('mcq', seq++),
        kind: 'multiple-choice',
        pageIndex: node.pageIndex,
        included: true,
        title: 'Πολλαπλής Επιλογής',
        bodyText: promptText.replace(/^[•·\-]\s*/, '').trim(),
        options: collectedOptions.slice(0, 6),
        correctOptionIdx: 0,
      });
      i = lookahead;
      continue;
    }

    // 8. Interactive Graph prompt (linked to preceding table when available)
    if (GRAPH_PROMPT_RE.test(text) && !INLINE_BLANK_RE.test(text)) {
      inTrueFalseSection = false;
      let xLabel = 'F (N)';
      let yLabel = 'Δl (cm)';
      let xMax = 10;
      let yMax = 10;
      let xColIdx: number | undefined;
      let yColIdx: number | undefined;
      let linkedId: string | undefined;

      if (lastTableDraft && lastTableDraft.tableColumns && lastTableDraft.tableRows) {
        linkedId = lastTableDraft.id;
        const cols = lastTableDraft.tableColumns;
        const nCols = cols.length;
        if (nCols >= 2) {
          xColIdx = Math.max(0, nCols - 2);
          yColIdx = nCols - 1;
          xLabel = cols[xColIdx].slice(0, 32) || xLabel;
          yLabel = cols[yColIdx].slice(0, 32) || yLabel;
          xMax = inferNumericColMax(lastTableDraft.tableRows, xColIdx, 10);
          yMax = inferNumericColMax(lastTableDraft.tableRows, yColIdx, 10);
        }
      }

      drafts.push({
        id: makeDraftId('grf', seq++),
        kind: 'graph',
        pageIndex: node.pageIndex,
        included: true,
        title: text.slice(0, 84),
        bodyText: text,
        graphXLabel: xLabel,
        graphYLabel: yLabel,
        graphXMax: xMax,
        graphYMax: yMax,
        graphXColIdx: xColIdx,
        graphYColIdx: yColIdx,
        linkedTableDraftId: linkedId,
      });
      i++;
      continue;
    }

    // 9. Open-ended Question (`Απάντηση: .......` or followed by standalone dot lines)
    const nextNode = nodes[i + 1];
    const nextIsAnswerDots =
      nextNode &&
      nextNode.kind === 'paragraph' &&
      (DOT_LINE_ONLY_RE.test(nextNode.text) || /^απάντηση\s*:\s*[._…\s]*$/i.test(nextNode.text));

    if (nextIsAnswerDots) {
      inTrueFalseSection = false;
      // Consume all consecutive answer/dot lines
      let endIdx = i + 1;
      while (
        endIdx < nodes.length &&
        nodes[endIdx].kind === 'paragraph' &&
        (DOT_LINE_ONLY_RE.test(nodes[endIdx].text) || /^απάντηση\s*:\s*[._…\s]*$/i.test(nodes[endIdx].text))
      ) {
        endIdx++;
      }
      drafts.push({
        id: makeDraftId('open', seq++),
        kind: 'open-response',
        pageIndex: node.pageIndex,
        included: true,
        title: 'Ανοιχτή Απάντηση',
        bodyText: text.replace(/^[•·\-]\s*/, '').trim(),
      });
      i = endIdx;
      continue;
    }

    // 10. Cloze / Fill-in-the-blanks (`........` inside sentence)
    if (INLINE_BLANK_RE.test(text) && !/^απάντηση\s*:/i.test(text)) {
      inTrueFalseSection = false;
      // Merge consecutive short cloze lines into one clean Cloze block
      const clozeLines = [text];
      let endIdx = i + 1;
      while (
        endIdx < nodes.length &&
        nodes[endIdx].kind === 'paragraph' &&
        INLINE_BLANK_RE.test(nodes[endIdx].text) &&
        !DOT_LINE_ONLY_RE.test(nodes[endIdx].text) &&
        !/^απάντηση\s*:/i.test(nodes[endIdx].text) &&
        clozeLines.length < 4
      ) {
        clozeLines.push(nodes[endIdx].text.trim());
        endIdx++;
      }
      const combined = clozeLines.join(' ');
      const bankCursor = { idx: 0 };
      const template = buildClozeTemplateFromSentence(combined, pendingWordBank, bankCursor);
      drafts.push({
        id: makeDraftId('clz', seq++),
        kind: 'cloze-drag',
        pageIndex: node.pageIndex,
        included: true,
        title: 'Συμπλήρωση Κενών',
        bodyText: combined,
        clozeTemplate: template,
        clozeWordBank: pendingWordBank.length > 0 ? [...pendingWordBank] : undefined,
      });
      pendingWordBank = [];
      i = endIdx;
      continue;
    }

    // 11. Standard instructional paragraph / question text
    drafts.push({
      id: makeDraftId('txt', seq++),
      kind: 'text',
      pageIndex: node.pageIndex,
      included: true,
      title: node.isBold ? text.slice(0, 60) : 'Κείμενο / Οδηγία',
      bodyText: text,
    });
    i++;
  }

  return drafts;
}
