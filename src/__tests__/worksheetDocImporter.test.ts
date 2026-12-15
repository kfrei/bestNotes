import { describe, expect, it } from 'vitest';
import { parseRawDocumentToWorksheetDrafts } from '../features/worksheets/importer/worksheetStructureParser';
import { buildWorksheetPagesFromDrafts } from '../features/worksheets/importer/worksheetNotebookBuilder';
import type { RawWorksheetDocument } from '../features/worksheets/importer/types';

describe('Non-AI Worksheet Importer (DOCX / PDF -> Native ExplainBoards Blocks)', () => {
  it('parses Greek Hooke worksheet patterns into native draft items with auto-exclusions', () => {
    const mockDoc: RawWorksheetDocument = {
      fileName: 'Nomos_Hooke.docx',
      sourceType: 'docx',
      title: 'ΦΥΛΛΟ ΕΡΓΑΣΙΑΣ: Ανακαλύπτοντας τον Νόμο του Hooke',
      pageCount: 2,
      warnings: [],
      nodes: [
        { id: 'n1', kind: 'heading', pageIndex: 0, text: 'ΦΥΛΛΟ ΕΡΓΑΣΙΑΣ: Ανακαλύπτοντας τον Νόμο του Hooke', headingLevel: 1 },
        { id: 'n2', kind: 'paragraph', pageIndex: 0, text: 'Ονοματεπώνυμο: ........................................' },
        { id: 'n3', kind: 'heading', pageIndex: 0, text: 'ΜΕΡΟΣ 1ο: Πειραματική Διερεύνηση', headingLevel: 2 },
        {
          id: 'n4',
          kind: 'paragraph',
          pageIndex: 0,
          text: '1. Ανοίξτε την προσομοίωση https://phet.colorado.edu/sims/html/hookes-law/latest/hookes-law_el.html και πειραματιστείτε.',
          urls: ['https://phet.colorado.edu/sims/html/hookes-law/latest/hookes-law_el.html'],
        },
        { id: 'n5', kind: 'paragraph', pageIndex: 0, text: '2. Πρόβλεψη: Τι συμβαίνει αν αυξήσουμε τη δύναμη F;' },
        { id: 'n6', kind: 'paragraph', pageIndex: 0, text: '[ α ] Η επιμήκυνση Δl αυξάνεται.' },
        { id: 'n7', kind: 'paragraph', pageIndex: 0, text: '[ β ] Παραμένει σταθερή.' },
        { id: 'n8', kind: 'paragraph', pageIndex: 0, text: '[ γ ] Μειώνεται.' },
        {
          id: 'n9',
          kind: 'table',
          pageIndex: 0,
          text: 'm | F | Δl',
          tableRows: [
            ['m (kg)', 'F (N)', 'Δl (cm)'],
            ['0,05', '0,5', '.........'],
            ['0,10', '1,0', '.........'],
            ['0,15', '1,5', '.........'],
          ],
        },
        { id: 'n10', kind: 'paragraph', pageIndex: 0, text: '3. Σχεδιάστε το διάγραμμα Επιμήκυνσης Δl – Δύναμης F.' },
        {
          id: 'n11',
          kind: 'paragraph',
          pageIndex: 1,
          text: '4. Συμπληρώστε τα κενά με τις έννοιες: ευθεία, ανάλογη.',
        },
        {
          id: 'n12',
          kind: 'paragraph',
          pageIndex: 1,
          text: 'Η γραφική παράσταση είναι ............. γραμμή και η Δl είναι ............. με τη F.',
        },
        {
          id: 'n13',
          kind: 'paragraph',
          pageIndex: 1,
          text: '5. Χαρακτηρίστε τις προτάσεις ως Σωστές (Σ) ή Λανθασμένες (Λ):',
        },
        {
          id: 'n14',
          kind: 'paragraph',
          pageIndex: 1,
          text: '• Όσο μεγαλύτερη η σταθερά k, τόσο πιο σκληρό το ελατήριο. [ ..... ]',
        },
        {
          id: 'n15',
          kind: 'paragraph',
          pageIndex: 1,
          text: '6. Γιατί δεν βάζουμε το ίδιο ελατήριο σε κανταράκι και ανελκυστήρα;',
        },
        {
          id: 'n16',
          kind: 'paragraph',
          pageIndex: 1,
          text: 'Απάντηση: ...................................................................',
        },
      ],
    };

    const drafts = parseRawDocumentToWorksheetDrafts(mockDoc);

    // Admin line auto-excluded
    const nameDraft = drafts.find((d) => d.bodyText.includes('Ονοματεπώνυμο'));
    expect(nameDraft?.included).toBe(false);

    // PhET embed detected
    const embedDraft = drafts.find((d) => d.kind === 'embed');
    expect(embedDraft?.embedUrl).toContain('phet.colorado.edu');

    // Multiple choice parsed with 3 options
    const mcq = drafts.find((d) => d.kind === 'multiple-choice');
    expect(mcq?.options).toEqual([
      'Η επιμήκυνση Δl αυξάνεται.',
      'Παραμένει σταθερή.',
      'Μειώνεται.',
    ]);

    // Data table locks cols 0 & 1 (prefilled) and unlocks col 2 (dots)
    const tbl = drafts.find((d) => d.kind === 'data-table');
    expect(tbl?.tableLockedCols).toEqual([true, true, false]);

    // Graph linked to preceding table
    const graph = drafts.find((d) => d.kind === 'graph');
    expect(graph?.linkedTableDraftId).toBe(tbl?.id);

    // Cloze extracted word bank into [word] slots
    const cloze = drafts.find((d) => d.kind === 'cloze-drag');
    expect(cloze?.clozeTemplate).toContain('[ευθεία]');
    expect(cloze?.clozeTemplate).toContain('[ανάλογη]');

    // True/False & Open response detected
    expect(drafts.some((d) => d.kind === 'true-false')).toBe(true);
    expect(drafts.some((d) => d.kind === 'open-response')).toBe(true);

    // Build real ExplainBoards pages & verify linkedTableId wiring
    const pages = buildWorksheetPagesFromDrafts(drafts, {
      allowSelfCheck: true,
      paginationMode: 'auto-sections',
      insertTarget: 'replace-if-empty',
      locale: 'el',
    });

    expect(pages.length).toBeGreaterThanOrEqual(1);
    const allBlocks = pages.flatMap((p) => p.worksheetBlocks || []);
    const builtTable = allBlocks.find((b) => b.kind === 'data-table');
    const builtGraph = allBlocks.find((b) => b.kind === 'graph');
    expect(builtTable).toBeDefined();
    expect(builtGraph && builtGraph.kind === 'graph' ? builtGraph.linkedTableId : undefined).toBe(
      builtTable?.id
    );
  });

  it('detects inline single-line Greek multiple-choice and YES/NO questions', () => {
    const mockDoc: RawWorksheetDocument = {
      fileName: 'Eval.pdf',
      sourceType: 'pdf',
      title: 'Εφαρμόζω',
      pageCount: 1,
      warnings: [],
      nodes: [
        { id: 'a1', kind: 'paragraph', pageIndex: 0, text: '1. Ποια θα είναι η παραμόρφωση για F1=60N;' },
        { id: 'a2', kind: 'paragraph', pageIndex: 0, text: 'α. 6cm β. 15cm γ. 30cm δ. παραμένει 5cm' },
        { id: 'a3', kind: 'paragraph', pageIndex: 0, text: '4. Με πιο σκληρό ελατήριο θα είχαμε ίδιες επιμηκύνσεις; ΝΑΙ, ΟΧΙ ………' },
      ],
    };

    const drafts = parseRawDocumentToWorksheetDrafts(mockDoc);
    const mcq = drafts.find((d) => d.kind === 'multiple-choice');
    expect(mcq?.options).toEqual(['6cm', '15cm', '30cm', 'παραμένει 5cm']);
    const tf = drafts.find((d) => d.kind === 'true-false');
    expect(tf?.bodyText).toContain('πιο σκληρό ελατήριο');
  });
});
