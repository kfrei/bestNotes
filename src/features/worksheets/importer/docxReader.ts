import type { RawDocNode, RawWorksheetDocument } from './types';

const URL_REGEX = /https?:\/\/[^\s<>()"'[\]]+/gi;

function makeNodeId(prefix: string, idx: number): string {
  return `${prefix}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
}

function cleanText(raw: string): string {
  return raw
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .trim();
}

function extractUrls(text: string): string[] {
  const matches = text.match(URL_REGEX) || [];
  return Array.from(
    new Set(matches.map((u) => u.replace(/[.,;:)»”]+$/, '').trim()).filter(Boolean))
  );
}

/**
 * Deterministically converts a Word OMML (`<m:oMath>`) subtree into clean readable math text
 * (e.g., `<m:f>` -> `(num) / (den)`, `<m:sSub>` -> `x_1`, `<m:sSup>` -> `x^2`).
 */
function extractOmmlText(node: Element): string {
  const local = node.localName;
  if (local === 't') return node.textContent || '';
  if (local === 'f') {
    let num = '';
    let den = '';
    for (let i = 0; i < node.children.length; i++) {
      const ch = node.children[i];
      if (ch.localName === 'num') num = extractOmmlChildren(ch);
      if (ch.localName === 'den') den = extractOmmlChildren(ch);
    }
    return `${num.trim()} / ${den.trim()}`;
  }
  if (local === 'sSub') {
    let base = '';
    let sub = '';
    for (let i = 0; i < node.children.length; i++) {
      const ch = node.children[i];
      if (ch.localName === 'e') base = extractOmmlChildren(ch);
      if (ch.localName === 'sub') sub = extractOmmlChildren(ch);
    }
    return `${base}${sub}`;
  }
  if (local === 'sSup') {
    let base = '';
    let sup = '';
    for (let i = 0; i < node.children.length; i++) {
      const ch = node.children[i];
      if (ch.localName === 'e') base = extractOmmlChildren(ch);
      if (ch.localName === 'sup') sup = extractOmmlChildren(ch);
    }
    return `${base}^${sup}`;
  }
  return extractOmmlChildren(node);
}

function extractOmmlChildren(el: Element): string {
  let out = '';
  for (let i = 0; i < el.children.length; i++) {
    out += extractOmmlText(el.children[i]);
  }
  return out;
}

function mimeFromExt(path: string): string {
  const lower = path.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'image/png';
}

function measureImageDimensions(dataUrl: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve({ width: 420, height: 240 });
      return;
    }
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth || 420, height: img.naturalHeight || 240 });
    img.onerror = () => resolve({ width: 420, height: 240 });
    img.src = dataUrl;
  });
}

/**
 * Pure client-side `.docx` (Word OpenXML) reader using `JSZip` + browser `DOMParser`.
 * Zero AI, zero external server — extracts headings, paragraphs, list nesting, tables,
 * Word Text Boxes (`w:txbxContent` inside `mc:AlternateContent`/`w:drawing`/`w:pict`),
 * 1-column / 1x1 layout-box tables, OMML equations, hyperlinks (`word/_rels/document.xml.rels`),
 * Wingdings/Symbol checkboxes, and embedded images (`word/media/*`).
 */
export async function readDocxWorksheetDocument(file: File): Promise<RawWorksheetDocument> {
  const JSZip = (await import('jszip')).default;
  const buf = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buf);

  const docXmlFile = zip.file('word/document.xml');
  if (!docXmlFile) {
    throw new Error('Το αρχείο .docx δεν περιέχει έγκυρο word/document.xml.');
  }

  const docXmlText = await docXmlFile.async('string');
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(docXmlText, 'application/xml');

  // Parse relationships (hyperlinks + embedded media images)
  const relMap = new Map<string, { target: string; type: string }>();
  const relsFile = zip.file('word/_rels/document.xml.rels');
  if (relsFile) {
    const relsText = await relsFile.async('string');
    const relsDoc = parser.parseFromString(relsText, 'application/xml');
    const relEls = relsDoc.getElementsByTagName('Relationship');
    for (let i = 0; i < relEls.length; i++) {
      const r = relEls[i];
      const id = r.getAttribute('Id') || '';
      const target = r.getAttribute('Target') || '';
      const type = r.getAttribute('Type') || '';
      if (id && target) relMap.set(id, { target, type });
    }
  }

  // Helper to resolve an embedded image rId -> compressed dataUrl
  const mediaCache = new Map<string, { dataUrl: string; width: number; height: number } | null>();
  const loadEmbeddedImage = async (rId: string) => {
    if (mediaCache.has(rId)) return mediaCache.get(rId) || null;
    const rel = relMap.get(rId);
    if (!rel || !rel.target) {
      mediaCache.set(rId, null);
      return null;
    }
    const normalizedPath = rel.target.startsWith('word/')
      ? rel.target
      : `word/${rel.target.replace(/^\/+/, '')}`;
    const mediaEntry = zip.file(normalizedPath);
    if (!mediaEntry) {
      mediaCache.set(rId, null);
      return null;
    }
    const lower = normalizedPath.toLowerCase();
    // Skip legacy WMF/EMF vector blobs that browsers cannot render natively
    if (lower.endsWith('.wmf') || lower.endsWith('.emf')) {
      mediaCache.set(rId, null);
      return null;
    }
    const b64 = await mediaEntry.async('base64');
    const dataUrl = `data:${mimeFromExt(normalizedPath)};base64,${b64}`;
    const dims = await measureImageDimensions(dataUrl);
    const entry = { dataUrl, ...dims };
    mediaCache.set(rId, entry);
    return entry;
  };

  const body = xmlDoc.getElementsByTagNameNS('*', 'body')[0];
  if (!body) {
    throw new Error('Δεν βρέθηκε περιεχόμενο σώματος (w:body) στο έγγραφο Word.');
  }

  const nodes: RawDocNode[] = [];
  const warnings: string[] = [];
  let pageIndex = 0;
  let seq = 0;
  const emittedImageRidsInScope = new Set<string>();

  /** Collects embedded image rIds & nested `txbxContent` elements from a drawing/pict/AlternateContent subtree without duplicating Choice+Fallback */
  const collectDrawingArtifacts = (
    rootEl: Element,
    imageRidsOut: string[],
    txbxContentsOut: Element[]
  ) => {
    const walk = (el: Element) => {
      const ln = el.localName;
      if (ln === 'AlternateContent') {
        const choice = Array.from(el.children).find((c) => c.localName === 'Choice');
        const fallback = Array.from(el.children).find((c) => c.localName === 'Fallback');
        if (choice) walk(choice);
        else if (fallback) walk(fallback);
        return;
      }
      if (ln === 'txbxContent') {
        txbxContentsOut.push(el);
        // Do not descend here: `processBlockContainer` will walk `txbxContent` in full order!
        return;
      }
      if (ln === 'blip') {
        const emb = el.getAttribute('r:embed') || el.getAttribute('embed');
        if (emb) imageRidsOut.push(emb);
      } else if (ln === 'imagedata') {
        const rid = el.getAttribute('r:id') || el.getAttribute('id');
        if (rid) imageRidsOut.push(rid);
      }
      for (let i = 0; i < el.children.length; i++) {
        walk(el.children[i]);
      }
    };
    walk(rootEl);
  };

  const extractParagraphData = (pEl: Element) => {
    let textParts = '';
    let boldChars = 0;
    let totalChars = 0;
    let headingLevel = 0;
    let listLevel: number | undefined;
    const urls: string[] = [];
    const embeddedImageRids: string[] = [];
    const nestedTextBoxes: Element[] = [];
    let hasPageBreak = false;

    const pPr = Array.from(pEl.children).find((c) => c.localName === 'pPr');
    if (pPr) {
      const pStyle = Array.from(pPr.children).find((c) => c.localName === 'pStyle');
      const styleVal = (pStyle?.getAttribute('w:val') || pStyle?.getAttribute('val') || '').toLowerCase();
      if (styleVal.includes('title')) headingLevel = 1;
      else if (styleVal.startsWith('heading') || styleVal.startsWith('επικεφαλ')) {
        const m = styleVal.match(/(\d+)/);
        headingLevel = m ? Math.min(4, Math.max(1, Number(m[1]))) : 2;
      }

      const numPr = Array.from(pPr.children).find((c) => c.localName === 'numPr');
      if (numPr) {
        const ilvlEl = Array.from(numPr.children).find((c) => c.localName === 'ilvl');
        const ilvlVal = ilvlEl?.getAttribute('w:val') || ilvlEl?.getAttribute('val') || '0';
        listLevel = Math.max(0, Number(ilvlVal) || 0);
      }

      const pageBreakBefore = Array.from(pPr.children).find((c) => c.localName === 'pageBreakBefore');
      if (pageBreakBefore) hasPageBreak = true;
    }

    const walkInline = (el: Element) => {
      for (let i = 0; i < el.children.length; i++) {
        const ch = el.children[i];
        const ln = ch.localName;

        if (ln === 'AlternateContent') {
          const choice = Array.from(ch.children).find((c) => c.localName === 'Choice');
          const fallback = Array.from(ch.children).find((c) => c.localName === 'Fallback');
          if (choice) walkInline(choice);
          else if (fallback) walkInline(fallback);
          continue;
        }

        if (ln === 'hyperlink') {
          const rId = ch.getAttribute('r:id') || ch.getAttribute('id') || '';
          const rel = relMap.get(rId);
          if (rel?.target && /^https?:\/\//i.test(rel.target)) {
            urls.push(rel.target);
          }
          walkInline(ch);
          continue;
        }

        if (ln === 'oMath' || ln === 'oMathPara') {
          const mathTxt = cleanText(extractOmmlText(ch));
          if (mathTxt) {
            textParts += ` ${mathTxt} `;
            totalChars += mathTxt.length;
          }
          continue;
        }

        if (ln === 'r') {
          let runBold = false;
          for (let j = 0; j < ch.children.length; j++) {
            const rc = ch.children[j];
            const rln = rc.localName;
            if (rln === 'rPr') {
              const bEl = Array.from(rc.children).find((c) => c.localName === 'b');
              if (bEl) {
                const bv = (bEl.getAttribute('w:val') || bEl.getAttribute('val') || '').toLowerCase();
                if (bv !== '0' && bv !== 'false') runBold = true;
              }
            } else if (rln === 't') {
              const t = rc.textContent || '';
              textParts += t;
              const trimmedLen = t.trim().length;
              totalChars += trimmedLen;
              if (runBold) boldChars += trimmedLen;
            } else if (rln === 'sym') {
              // Preserve Word checkbox symbols (Wingdings 00A8 / 006F / 0071 / F06F / F0A8)
              const font = (rc.getAttribute('w:font') || rc.getAttribute('font') || '').toLowerCase();
              const charCode = (rc.getAttribute('w:char') || rc.getAttribute('char') || '').toUpperCase();
              if (
                font.includes('wingding') ||
                charCode === 'F0A8' ||
                charCode === 'F06F' ||
                charCode === 'F071' ||
                charCode === '2610' ||
                charCode === '25A1'
              ) {
                textParts += ' ☐ ';
                totalChars += 1;
              }
            } else if (rln === 'tab') {
              textParts += ' ';
            } else if (rln === 'br') {
              const bType = (rc.getAttribute('w:type') || rc.getAttribute('type') || '').toLowerCase();
              if (bType === 'page') hasPageBreak = true;
              else textParts += '\n';
            } else if (rln === 'lastRenderedPageBreak') {
              hasPageBreak = true;
            } else if (rln === 'drawing' || rln === 'pict' || rln === 'AlternateContent') {
              collectDrawingArtifacts(rc, embeddedImageRids, nestedTextBoxes);
            }
          }
          continue;
        }

        if (ln === 'drawing' || ln === 'pict') {
          collectDrawingArtifacts(ch, embeddedImageRids, nestedTextBoxes);
          continue;
        }

        if (ln === 'smartTag' || ln === 'sdt' || ln === 'sdtContent' || ln === 'ins') {
          walkInline(ch);
        }
      }
    };

    walkInline(pEl);

    const cleaned = cleanText(textParts);
    const allUrls = Array.from(new Set([...urls, ...extractUrls(cleaned)]));
    const isBold = totalChars > 0 && boldChars / totalChars >= 0.72;
    return {
      text: cleaned,
      isBold,
      headingLevel,
      listLevel,
      urls: allUrls,
      embeddedImageRids,
      nestedTextBoxes,
      hasPageBreak,
    };
  };

  const emitImages = async (rIds: string[]) => {
    for (const rId of rIds) {
      const dedupKey = `${pageIndex}:${rId}`;
      if (emittedImageRidsInScope.has(dedupKey)) continue;
      const img = await loadEmbeddedImage(rId);
      if (img && img.width >= 50 && img.height >= 40) {
        emittedImageRidsInScope.add(dedupKey);
        nodes.push({
          id: makeNodeId('docx-img', seq++),
          kind: 'image',
          pageIndex,
          text: '',
          imageDataUrl: img.dataUrl,
          imageWidth: img.width,
          imageHeight: img.height,
        });
      }
    }
  };

  /**
   * Decides whether a `<w:tbl>` is a visual layout/border container (e.g. 1x1 page frame,
   * 1-column worksheet box, or 1-row text+figure layout) that should be unwrapped into
   * normal paragraphs/questions/images rather than treated as a numeric data table.
   */
  const isLayoutWrapperTable = (tblEl: Element): boolean => {
    const trEls = Array.from(tblEl.children).filter((c) => c.localName === 'tr');
    if (trEls.length === 0) return true;
    const maxCols = Math.max(
      ...trEls.map((tr) => Array.from(tr.children).filter((c) => c.localName === 'tc').length)
    );
    // 1-row OR 1-column tables are ALWAYS visual boxes/frames, never numeric data tables!
    if (trEls.length <= 1 || maxCols <= 1) return true;
    // If any cell contains a nested table, text box, or 4+ paragraphs, it is a worksheet layout grid
    for (const tr of trEls) {
      const tcEls = Array.from(tr.children).filter((c) => c.localName === 'tc');
      for (const tc of tcEls) {
        const directPs = Array.from(tc.children).filter((c) => c.localName === 'p');
        const directTbls = Array.from(tc.children).filter((c) => c.localName === 'tbl');
        if (directTbls.length > 0 || directPs.length >= 4) return true;
        if (tc.getElementsByTagNameNS('*', 'txbxContent').length > 0) return true;
      }
    }
    return false;
  };

  /** Recursively walks `w:body`, `w:txbxContent`, `w:tc` (layout tables), and `w:sdtContent` */
  const processBlockContainer = async (containerEl: Element, depth = 0): Promise<void> => {
    if (depth > 8) return;

    for (let i = 0; i < containerEl.children.length; i++) {
      const child = containerEl.children[i];
      const ln = child.localName;

      if (ln === 'p') {
        const info = extractParagraphData(child);
        if (info.hasPageBreak && nodes.length > 0 && depth === 0) {
          pageIndex += 1;
        }

        // Skip pure dotted fill lines (e.g. "...........................") that waste prompt budget
        const isDottedFillOnly =
          info.text.length > 0 && /^[.\u2026_\-\s·•]+$/.test(info.text);

        if ((info.text && !isDottedFillOnly) || info.urls.length > 0) {
          const kind =
            info.headingLevel > 0
              ? 'heading'
              : info.listLevel !== undefined
              ? 'list-item'
              : 'paragraph';
          nodes.push({
            id: makeNodeId('docx-p', seq++),
            kind,
            pageIndex,
            text: info.text || info.urls[0] || '',
            isBold: info.isBold,
            headingLevel: info.headingLevel || undefined,
            listLevel: info.listLevel,
            urls: info.urls.length > 0 ? info.urls : undefined,
          });
        }

        if (info.embeddedImageRids.length > 0) {
          await emitImages(info.embeddedImageRids);
        }

        // Recursively extract ALL content inside Word Text Boxes (`w:txbxContent`)!
        for (const txbx of info.nestedTextBoxes) {
          await processBlockContainer(txbx, depth + 1);
        }
      } else if (ln === 'tbl') {
        if (isLayoutWrapperTable(child)) {
          const trEls = Array.from(child.children).filter((c) => c.localName === 'tr');
          for (const tr of trEls) {
            const tcEls = Array.from(tr.children).filter((c) => c.localName === 'tc');
            for (const tc of tcEls) {
              await processBlockContainer(tc, depth + 1);
            }
          }
        } else {
          const rows: string[][] = [];
          const tableImageRids: string[] = [];
          const trEls = Array.from(child.children).filter((c) => c.localName === 'tr');
          for (const tr of trEls) {
            const rowCells: string[] = [];
            const tcEls = Array.from(tr.children).filter((c) => c.localName === 'tc');
            for (const tc of tcEls) {
              const cellParagraphs = Array.from(tc.children).filter((c) => c.localName === 'p');
              const cellParts: string[] = [];
              for (const cp of cellParagraphs) {
                const pInfo = extractParagraphData(cp);
                if (pInfo.text) cellParts.push(pInfo.text);
                if (pInfo.embeddedImageRids.length > 0) {
                  tableImageRids.push(...pInfo.embeddedImageRids);
                }
              }
              rowCells.push(cleanText(cellParts.join(' ')));
            }
            if (rowCells.some((c) => c.length > 0) || rowCells.length >= 2) {
              rows.push(rowCells);
            }
          }
          if (rows.length >= 2) {
            nodes.push({
              id: makeNodeId('docx-tbl', seq++),
              kind: 'table',
              pageIndex,
              text: rows[0].join(' | '),
              tableRows: rows,
            });
          }
          if (tableImageRids.length > 0) {
            await emitImages(tableImageRids);
          }
        }
      } else if (ln === 'sdt') {
        const content = Array.from(child.children).find((c) => c.localName === 'sdtContent');
        if (content) await processBlockContainer(content, depth + 1);
      } else if (ln === 'sdtContent') {
        await processBlockContainer(child, depth + 1);
      }
    }
  };

  await processBlockContainer(body, 0);

  const firstHeading = nodes.find((n) => n.kind === 'heading' || n.isBold);
  const title =
    firstHeading?.text?.slice(0, 90) ||
    file.name.replace(/\.docx$/i, '').trim() ||
    'Φύλλο Εργασίας';

  return {
    fileName: file.name,
    sourceType: 'docx',
    title,
    pageCount: Math.max(1, pageIndex + 1),
    warnings,
    nodes,
  };
}
