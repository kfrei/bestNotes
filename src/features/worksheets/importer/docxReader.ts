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
 * OMML equations, hyperlinks (`word/_rels/document.xml.rels`), and embedded images (`word/media/*`).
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

  const extractParagraphData = async (pEl: Element) => {
    let textParts = '';
    let boldChars = 0;
    let totalChars = 0;
    let headingLevel = 0;
    let listLevel: number | undefined;
    const urls: string[] = [];
    const embeddedImageRids: string[] = [];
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
            } else if (rln === 'tab') {
              textParts += ' ';
            } else if (rln === 'br') {
              const bType = (rc.getAttribute('w:type') || rc.getAttribute('type') || '').toLowerCase();
              if (bType === 'page') hasPageBreak = true;
              else textParts += '\n';
            } else if (rln === 'lastRenderedPageBreak') {
              hasPageBreak = true;
            } else if (rln === 'drawing' || rln === 'pict') {
              const blips = rc.getElementsByTagNameNS('*', 'blip');
              for (let k = 0; k < blips.length; k++) {
                const emb = blips[k].getAttribute('r:embed') || blips[k].getAttribute('embed');
                if (emb) embeddedImageRids.push(emb);
              }
              const imgDatas = rc.getElementsByTagNameNS('*', 'imagedata');
              for (let k = 0; k < imgDatas.length; k++) {
                const rid = imgDatas[k].getAttribute('r:id') || imgDatas[k].getAttribute('id');
                if (rid) embeddedImageRids.push(rid);
              }
            }
          }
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
      hasPageBreak,
    };
  };

  for (let i = 0; i < body.children.length; i++) {
    const child = body.children[i];
    const ln = child.localName;

    if (ln === 'p') {
      const info = await extractParagraphData(child);
      if (info.hasPageBreak && nodes.length > 0) {
        pageIndex += 1;
      }

      if (info.text || info.urls.length > 0) {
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

      for (const rId of info.embeddedImageRids) {
        const img = await loadEmbeddedImage(rId);
        if (img && img.width >= 60 && img.height >= 45) {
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
    } else if (ln === 'tbl') {
      const rows: string[][] = [];
      const trEls = Array.from(child.children).filter((c) => c.localName === 'tr');
      for (const tr of trEls) {
        const rowCells: string[] = [];
        const tcEls = Array.from(tr.children).filter((c) => c.localName === 'tc');
        for (const tc of tcEls) {
          const cellParagraphs = Array.from(tc.children).filter((c) => c.localName === 'p');
          const cellParts: string[] = [];
          for (const cp of cellParagraphs) {
            const pInfo = await extractParagraphData(cp);
            if (pInfo.text) cellParts.push(pInfo.text);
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
    }
  }

  const baseTitle = file.name.replace(/\.docx$/i, '').trim() || 'Φύλλο Εργασίας';
  const firstHeading = nodes.find((n) => n.kind === 'heading' || (n.isBold && n.text.length <= 90));

  return {
    fileName: file.name,
    sourceType: 'docx',
    title: firstHeading?.text && firstHeading.text.length <= 85 ? firstHeading.text : baseTitle,
    pageCount: pageIndex + 1,
    warnings,
    nodes,
  };
}
