import JSZip from 'jszip';
import type { ImageObject, NotePage, TextObject } from '../../types/note';

/**
 * Client-side PowerPoint (.pptx) Importer for ExplainBoards.
 *
 * Parses OOXML slides (presentation.xml, slideN.xml, theme1.xml, media/*) via JSZip:
 * - Preserves exact slide aspect ratio (e.g. 16:9 -> 1280x720, 4:3 -> 1280x960)
 * - Imports slide background color & background images
 * - Imports embedded pictures as editable ImageObjects
 * - Imports text boxes & bullet lists as editable TextObjects (position, size, bold, color, align)
 * - Renders filled decorative shapes & tables crisply onto the slide background layer
 * - Every resulting slide is a full ExplainBoards NotePage supporting ALL PDF & editor tools
 */

const BASE_SLIDE_WIDTH = 1280;
const DEFAULT_SLIDE_CX = 12192000; // 16:9 widescreen in EMU
const DEFAULT_SLIDE_CY = 6858000;

interface ThemeColorMap {
  [scheme: string]: string;
}

const DEFAULT_THEME_COLORS: ThemeColorMap = {
  dk1: '#1b2a4a',
  tx1: '#1b2a4a',
  lt1: '#ffffff',
  bg1: '#ffffff',
  dk2: '#334155',
  tx2: '#334155',
  lt2: '#f1f5f9',
  bg2: '#f1f5f9',
  accent1: '#234978',
  accent2: '#d97706',
  accent3: '#0f766e',
  accent4: '#7c3aed',
  accent5: '#2563eb',
  accent6: '#16a34a',
  hlink: '#2563eb',
  folHlink: '#7c3aed',
};

function parseXml(xmlText: string): Document {
  return new DOMParser().parseFromString(xmlText, 'application/xml');
}

function getLocalChildren(el: Element | Document, localName: string): Element[] {
  const out: Element[] = [];
  const children = el.children;
  for (let i = 0; i < children.length; i++) {
    const ch = children[i];
    if (ch.localName === localName) out.push(ch);
  }
  return out;
}

function findFirstByLocal(el: Element | Document, localName: string): Element | null {
  const all = el.getElementsByTagName('*');
  for (let i = 0; i < all.length; i++) {
    if (all[i].localName === localName) return all[i];
  }
  return null;
}

function findAllByLocal(el: Element | Document, localName: string): Element[] {
  const all = el.getElementsByTagName('*');
  const out: Element[] = [];
  for (let i = 0; i < all.length; i++) {
    if (all[i].localName === localName) out.push(all[i]);
  }
  return out;
}

function resolveColorElement(parent: Element | null, theme: ThemeColorMap): string | null {
  if (!parent) return null;
  const srgb = findFirstByLocal(parent, 'srgbClr');
  if (srgb) {
    const val = srgb.getAttribute('val');
    if (val && /^[0-9a-fA-F]{6}$/.test(val)) return `#${val}`;
  }
  const scheme = findFirstByLocal(parent, 'schemeClr');
  if (scheme) {
    const val = scheme.getAttribute('val') || '';
    if (theme[val]) return theme[val];
  }
  const sys = findFirstByLocal(parent, 'sysClr');
  if (sys) {
    const last = sys.getAttribute('lastClr');
    if (last && /^[0-9a-fA-F]{6}$/.test(last)) return `#${last}`;
  }
  return null;
}

function parseRelsMap(relsXml: string | null): Map<string, string> {
  const map = new Map<string, string>();
  if (!relsXml) return map;
  const doc = parseXml(relsXml);
  for (const rel of findAllByLocal(doc, 'Relationship')) {
    const id = rel.getAttribute('Id');
    const target = rel.getAttribute('Target');
    if (id && target) map.set(id, target);
  }
  return map;
}

function resolveZipTarget(baseDir: string, target: string): string {
  if (target.startsWith('/')) return target.slice(1);
  const parts = `${baseDir}/${target}`.split('/');
  const resolved: string[] = [];
  for (const p of parts) {
    if (!p || p === '.') continue;
    if (p === '..') resolved.pop();
    else resolved.push(p);
  }
  return resolved.join('/');
}

function guessMimeFromPath(path: string): string {
  const low = path.toLowerCase();
  if (low.endsWith('.png')) return 'image/png';
  if (low.endsWith('.jpg') || low.endsWith('.jpeg')) return 'image/jpeg';
  if (low.endsWith('.gif')) return 'image/gif';
  if (low.endsWith('.webp')) return 'image/webp';
  if (low.endsWith('.svg')) return 'image/svg+xml';
  return 'image/png';
}

async function loadImageDataUrlFromZip(
  zip: JSZip,
  zipPath: string,
  maxDim = 1400
): Promise<{ dataUrl: string; naturalWidth: number; naturalHeight: number } | null> {
  const entry = zip.file(zipPath);
  if (!entry) return null;
  const mime = guessMimeFromPath(zipPath);
  // Skip unsupported EMF/WMF vector binaries gracefully
  if (zipPath.toLowerCase().endsWith('.emf') || zipPath.toLowerCase().endsWith('.wmf')) {
    return null;
  }
  const base64 = await entry.async('base64');
  const rawUrl = `data:${mime};base64,${base64}`;
  if (typeof document === 'undefined' || mime === 'image/svg+xml' || mime === 'image/gif') {
    return { dataUrl: rawUrl, naturalWidth: 600, naturalHeight: 400 };
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const nw = img.naturalWidth || 600;
      const nh = img.naturalHeight || 400;
      if (nw <= maxDim && nh <= maxDim && base64.length < 320_000) {
        resolve({ dataUrl: rawUrl, naturalWidth: nw, naturalHeight: nh });
        return;
      }
      const scale = Math.min(1, maxDim / Math.max(nw, nh));
      const cw = Math.max(1, Math.round(nw * scale));
      const ch = Math.max(1, Math.round(nh * scale));
      const canvas = document.createElement('canvas');
      canvas.width = cw;
      canvas.height = ch;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ dataUrl: rawUrl, naturalWidth: nw, naturalHeight: nh });
        return;
      }
      ctx.drawImage(img, 0, 0, cw, ch);
      const outMime = mime === 'image/png' ? 'image/png' : 'image/jpeg';
      resolve({
        dataUrl: canvas.toDataURL(outMime, 0.86),
        naturalWidth: cw,
        naturalHeight: ch,
      });
    };
    img.onerror = () => resolve(null);
    img.src = rawUrl;
  });
}

async function parseThemeColors(zip: JSZip): Promise<ThemeColorMap> {
  const theme: ThemeColorMap = { ...DEFAULT_THEME_COLORS };
  const themeEntry = zip.file('ppt/theme/theme1.xml');
  if (!themeEntry) return theme;
  try {
    const xml = await themeEntry.async('string');
    const doc = parseXml(xml);
    const clrScheme = findFirstByLocal(doc, 'clrScheme');
    if (!clrScheme) return theme;
    for (let i = 0; i < clrScheme.children.length; i++) {
      const node = clrScheme.children[i];
      const key = node.localName;
      const hex = resolveColorElement(node, theme);
      if (key && hex) {
        theme[key] = hex;
      }
    }
    theme.tx1 = theme.dk1 || theme.tx1;
    theme.bg1 = theme.lt1 || theme.bg1;
    theme.tx2 = theme.dk2 || theme.tx2;
    theme.bg2 = theme.lt2 || theme.bg2;
  } catch {
    // fallback to defaults
  }
  return theme;
}

interface BoxRect {
  x: number;
  y: number;
  w: number;
  h: number;
  rotDeg: number;
}

function readXfrmRect(el: Element, scaleX: number, scaleY: number): BoxRect | null {
  const xfrm = findFirstByLocal(el, 'xfrm');
  if (!xfrm) return null;
  const off = findFirstByLocal(xfrm, 'off');
  const ext = findFirstByLocal(xfrm, 'ext');
  if (!off || !ext) return null;
  const xEmu = Number(off.getAttribute('x') || 0);
  const yEmu = Number(off.getAttribute('y') || 0);
  const cxEmu = Number(ext.getAttribute('cx') || 0);
  const cyEmu = Number(ext.getAttribute('cy') || 0);
  if (cxEmu <= 0 || cyEmu <= 0) return null;
  const rotRaw = Number(xfrm.getAttribute('rot') || 0);
  return {
    x: Math.round(xEmu * scaleX),
    y: Math.round(yEmu * scaleY),
    w: Math.max(24, Math.round(cxEmu * scaleX)),
    h: Math.max(18, Math.round(cyEmu * scaleY)),
    rotDeg: rotRaw ? Math.round(rotRaw / 60000) : 0,
  };
}

function isDarkHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b < 135;
}

export async function importPptxFileToPages(
  file: File,
  onProgress?: (current: number, total: number) => void
): Promise<NotePage[]> {
  const buffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buffer);

  const presEntry = zip.file('ppt/presentation.xml');
  if (!presEntry) {
    throw new Error('Δεν βρέθηκε έγκυρη δομή PowerPoint (.pptx).');
  }

  const theme = await parseThemeColors(zip);
  const presDoc = parseXml(await presEntry.async('string'));
  const presRelsEntry = zip.file('ppt/_rels/presentation.xml.rels');
  const presRels = parseRelsMap(presRelsEntry ? await presRelsEntry.async('string') : null);

  // Slide size in EMU
  const sldSz = findFirstByLocal(presDoc, 'sldSz');
  const slideCx = Number(sldSz?.getAttribute('cx') || DEFAULT_SLIDE_CX) || DEFAULT_SLIDE_CX;
  const slideCy = Number(sldSz?.getAttribute('cy') || DEFAULT_SLIDE_CY) || DEFAULT_SLIDE_CY;

  const pageW = BASE_SLIDE_WIDTH;
  const pageH = Math.max(480, Math.round((BASE_SLIDE_WIDTH * slideCy) / slideCx));
  const scaleX = pageW / slideCx;
  const scaleY = pageH / slideCy;
  // 1 pt = 12700 EMU -> convert pt to logical px
  const ptToPx = 12700 * scaleX;

  // Ordered slide zip paths from sldIdLst
  const slidePaths: string[] = [];
  for (const sldId of findAllByLocal(presDoc, 'sldId')) {
    const rId =
      sldId.getAttribute('r:id') ||
      sldId.getAttributeNS(
        'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
        'id'
      );
    if (!rId) continue;
    const relTarget = presRels.get(rId);
    if (relTarget) {
      slidePaths.push(resolveZipTarget('ppt', relTarget));
    }
  }

  // Fallback: discover slides numerically if sldIdLst is missing
  if (slidePaths.length === 0) {
    zip.forEach((relPath) => {
      if (/^ppt\/slides\/slide\d+\.xml$/i.test(relPath)) slidePaths.push(relPath);
    });
    slidePaths.sort((a, b) => {
      const na = Number(a.match(/slide(\d+)\.xml/i)?.[1] || 0);
      const nb = Number(b.match(/slide(\d+)\.xml/i)?.[1] || 0);
      return na - nb;
    });
  }

  if (slidePaths.length === 0) {
    throw new Error('Το αρχείο .pptx δεν περιέχει διαφάνειες.');
  }

  const pages: NotePage[] = [];
  const total = slidePaths.length;

  for (let sIdx = 0; sIdx < total; sIdx++) {
    onProgress?.(sIdx + 1, total);
    const slidePath = slidePaths[sIdx];
    const slideFile = zip.file(slidePath);
    if (!slideFile) continue;

    const slideDoc = parseXml(await slideFile.async('string'));
    const slideFileName = slidePath.split('/').pop() || '';
    const slideRelsPath = `ppt/slides/_rels/${slideFileName}.rels`;
    const slideRelsEntry = zip.file(slideRelsPath);
    const slideRels = parseRelsMap(
      slideRelsEntry ? await slideRelsEntry.async('string') : null
    );

    const layerId = 'layer-1';
    let paperColor = '#ffffff';
    let bgImageDataUrl: string | undefined;

    // 1. Background color or background image
    const bgEl = findFirstByLocal(slideDoc, 'bg');
    if (bgEl) {
      const solidFill = findFirstByLocal(bgEl, 'solidFill');
      const bgHex = resolveColorElement(solidFill, theme);
      if (bgHex) paperColor = bgHex;

      const bgBlip = findFirstByLocal(bgEl, 'blip');
      if (bgBlip) {
        const rEmbed =
          bgBlip.getAttribute('r:embed') ||
          bgBlip.getAttributeNS(
            'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
            'embed'
          );
        const relTarget = rEmbed ? slideRels.get(rEmbed) : null;
        if (relTarget) {
          const mediaPath = resolveZipTarget('ppt/slides', relTarget);
          const loaded = await loadImageDataUrlFromZip(zip, mediaPath, 1600);
          if (loaded) bgImageDataUrl = loaded.dataUrl;
        }
      }
    }

    const texts: TextObject[] = [];
    const images: ImageObject[] = [];

    // Offscreen canvas for decorative filled shapes & tables (only exported if drawn onto)
    let bgCanvas: HTMLCanvasElement | null = null;
    let bgCtx: CanvasRenderingContext2D | null = null;
    let drewOnBgCanvas = false;

    const ensureBgCanvas = () => {
      if (bgCtx) return bgCtx;
      if (typeof document === 'undefined') return null;
      bgCanvas = document.createElement('canvas');
      bgCanvas.width = pageW;
      bgCanvas.height = pageH;
      bgCtx = bgCanvas.getContext('2d');
      if (bgCtx) {
        bgCtx.fillStyle = paperColor;
        bgCtx.fillRect(0, 0, pageW, pageH);
      }
      return bgCtx;
    };

    const spTree = findFirstByLocal(slideDoc, 'spTree');
    const nodes = spTree ? Array.from(spTree.children) : [];
    let zCursor = 10;

    for (let nIdx = 0; nIdx < nodes.length; nIdx++) {
      const node = nodes[nIdx];
      const tag = node.localName;

      // 2. Picture (<p:pic>)
      if (tag === 'pic') {
        const rect = readXfrmRect(node, scaleX, scaleY);
        const blip = findFirstByLocal(node, 'blip');
        const rEmbed =
          blip?.getAttribute('r:embed') ||
          blip?.getAttributeNS(
            'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
            'embed'
          );
        const relTarget = rEmbed ? slideRels.get(rEmbed) : null;
        if (rect && relTarget) {
          const mediaPath = resolveZipTarget('ppt/slides', relTarget);
          const loaded = await loadImageDataUrlFromZip(zip, mediaPath);
          if (loaded) {
            images.push({
              id: `pptx-img-${sIdx}-${nIdx}-${Date.now().toString(36)}`,
              x: rect.x,
              y: rect.y,
              width: rect.w,
              height: rect.h,
              naturalWidth: loaded.naturalWidth,
              naturalHeight: loaded.naturalHeight,
              rotation: rect.rotDeg || undefined,
              dataUrl: loaded.dataUrl,
              layerId,
              zOrder: zCursor++,
            });
          }
        }
        continue;
      }

      // 3. Shape / TextBox (<p:sp>)
      if (tag === 'sp') {
        const rect = readXfrmRect(node, scaleX, scaleY);
        if (!rect) continue;

        const spPr = findFirstByLocal(node, 'spPr');
        const shapeFillHex = spPr
          ? resolveColorElement(getLocalChildren(spPr, 'solidFill')[0] || null, theme)
          : null;
        const lnEl = spPr ? getLocalChildren(spPr, 'ln')[0] || null : null;
        const strokeHex = lnEl
          ? resolveColorElement(findFirstByLocal(lnEl, 'solidFill'), theme)
          : null;
        const prstGeom = spPr
          ? findFirstByLocal(spPr, 'prstGeom')?.getAttribute('prst') || 'rect'
          : 'rect';

        // Draw filled/bordered shape onto background layer so boxes, headers & callouts look crisp
        if (shapeFillHex || strokeHex) {
          const ctx = ensureBgCanvas();
          if (ctx) {
            drewOnBgCanvas = true;
            ctx.save();
            ctx.beginPath();
            if (prstGeom === 'ellipse') {
              ctx.ellipse(
                rect.x + rect.w / 2,
                rect.y + rect.h / 2,
                rect.w / 2,
                rect.h / 2,
                0,
                0,
                Math.PI * 2
              );
            } else if (prstGeom === 'roundRect') {
              ctx.roundRect(rect.x, rect.y, rect.w, rect.h, Math.min(18, rect.h * 0.2));
            } else {
              ctx.rect(rect.x, rect.y, rect.w, rect.h);
            }
            if (shapeFillHex) {
              ctx.fillStyle = shapeFillHex;
              ctx.fill();
            }
            if (strokeHex) {
              ctx.strokeStyle = strokeHex;
              ctx.lineWidth = 2;
              ctx.stroke();
            }
            ctx.restore();
          }
        }

        // Extract text body (<p:txBody>) as editable TextObject
        const txBody = findFirstByLocal(node, 'txBody');
        if (!txBody) continue;

        const paragraphs = getLocalChildren(txBody, 'p');
        const lines: string[] = [];
        let dominantSizePx = 0;
        let dominantColor: string | null = null;
        let anyBold = false;
        let align: 'left' | 'center' | 'right' = 'left';

        // Check placeholder type (title / ctrTitle / subTitle) for sensible default font size
        const phType = findFirstByLocal(node, 'ph')?.getAttribute('type') || '';
        const isTitlePh = phType === 'title' || phType === 'ctrTitle';

        paragraphs.forEach((pEl, pIdx) => {
          const pPr = getLocalChildren(pEl, 'pPr')[0] || null;
          if (pIdx === 0 && pPr) {
            const algn = pPr.getAttribute('algn');
            if (algn === 'ctr') align = 'center';
            else if (algn === 'r') align = 'right';
          }
          const hasBullet =
            Boolean(pPr && (findFirstByLocal(pPr, 'buChar') || findFirstByLocal(pPr, 'buAutoNum'))) &&
            !(pPr && findFirstByLocal(pPr, 'buNone'));

          let lineText = '';
          const runs = getLocalChildren(pEl, 'r');
          for (const rEl of runs) {
            const rPr = getLocalChildren(rEl, 'rPr')[0] || null;
            const tEl = getLocalChildren(rEl, 't')[0] || null;
            const txt = tEl?.textContent || '';
            if (!txt) continue;
            lineText += txt;
            if (rPr) {
              const szAttr = Number(rPr.getAttribute('sz') || 0);
              if (szAttr > 0 && !dominantSizePx) {
                dominantSizePx = Math.round((szAttr / 100) * ptToPx);
              }
              if (rPr.getAttribute('b') === '1') anyBold = true;
              if (!dominantColor) {
                const c = resolveColorElement(findFirstByLocal(rPr, 'solidFill'), theme);
                if (c) dominantColor = c;
              }
            }
          }
          // Also check <a:fld> (slide number / date fields)
          for (const fld of getLocalChildren(pEl, 'fld')) {
            const tEl = getLocalChildren(fld, 't')[0];
            if (tEl?.textContent) lineText += tEl.textContent;
          }
          const trimmedLine = lineText.trimEnd();
          if (trimmedLine.length > 0) {
            lines.push(hasBullet ? `• ${trimmedLine}` : trimmedLine);
          }
        });

        const fullText = lines.join('\n').trim();
        if (!fullText) continue;

        const effectiveBg = shapeFillHex || paperColor;
        const fallbackColor = isDarkHex(effectiveBg) ? '#ffffff' : '#1b2a4a';
        const fontSize = Math.max(
          13,
          Math.min(72, dominantSizePx || (isTitlePh ? 40 : 22))
        );

        texts.push({
          id: `pptx-txt-${sIdx}-${nIdx}-${Date.now().toString(36)}`,
          x: rect.x + (shapeFillHex ? 12 : 4),
          y: rect.y + (shapeFillHex ? 10 : 4),
          boxWidth: Math.max(80, rect.w - (shapeFillHex ? 24 : 8)),
          boxHeight: rect.h,
          text: fullText,
          color: dominantColor || fallbackColor,
          fontSize,
          bold: anyBold || isTitlePh,
          fontFamily: 'sans',
          textAlign: align,
          layerId,
          zOrder: zCursor++,
        });
        continue;
      }

      // 4. Table (<p:graphicFrame> containing <a:tbl>)
      if (tag === 'graphicFrame') {
        const tbl = findFirstByLocal(node, 'tbl');
        const rect = readXfrmRect(node, scaleX, scaleY);
        if (tbl && rect) {
          const rows = getLocalChildren(tbl, 'tr');
          const ctx = ensureBgCanvas();
          if (ctx && rows.length > 0) {
            drewOnBgCanvas = true;
            const rowH = Math.max(28, Math.round(rect.h / rows.length));
            ctx.save();
            ctx.font = '600 15px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
            ctx.textBaseline = 'middle';
            rows.forEach((tr, rIdx) => {
              const cells = getLocalChildren(tr, 'tc');
              const colW = cells.length > 0 ? rect.w / cells.length : rect.w;
              const ry = rect.y + rIdx * rowH;
              cells.forEach((tc, cIdx) => {
                const cx = rect.x + cIdx * colW;
                ctx.fillStyle = rIdx === 0 ? '#1b2a4a' : rIdx % 2 === 0 ? '#f8fafc' : '#ffffff';
                ctx.fillRect(cx, ry, colW, rowH);
                ctx.strokeStyle = '#cbd5e1';
                ctx.lineWidth = 1;
                ctx.strokeRect(cx, ry, colW, rowH);
                const cellText = findAllByLocal(tc, 't')
                  .map((t) => t.textContent || '')
                  .join(' ')
                  .trim();
                if (cellText) {
                  ctx.fillStyle = rIdx === 0 ? '#ffffff' : '#1b2a4a';
                  ctx.fillText(cellText.slice(0, 36), cx + 8, ry + rowH / 2, colW - 14);
                }
              });
            });
            ctx.restore();
          }
        }
      }
    }

    let finalBgDataUrl = bgImageDataUrl;
    if (drewOnBgCanvas && bgCanvas) {
      // Composite bgImage under drawn shapes if both exist
      if (bgImageDataUrl && bgCtx) {
        const compositeUrl = await new Promise<string>((resolve) => {
          const bgImg = new Image();
          bgImg.onload = () => {
            const comp = document.createElement('canvas');
            comp.width = pageW;
            comp.height = pageH;
            const c = comp.getContext('2d');
            if (c) {
              c.drawImage(bgImg, 0, 0, pageW, pageH);
              c.drawImage(bgCanvas!, 0, 0);
              resolve(comp.toDataURL('image/jpeg', 0.86));
            } else {
              resolve(bgCanvas!.toDataURL('image/png'));
            }
          };
          bgImg.onerror = () => resolve(bgCanvas!.toDataURL('image/png'));
          bgImg.src = bgImageDataUrl!;
        });
        finalBgDataUrl = compositeUrl;
      } else {
        finalBgDataUrl = (bgCanvas as HTMLCanvasElement).toDataURL('image/png');
      }
    }

    pages.push({
      id: `pptx-p-${Date.now()}-${sIdx}-${Math.random().toString(36).slice(2, 5)}`,
      title: `Διαφάνεια ${sIdx + 1}`,
      template: 'blank',
      paperColor,
      orientation: 'landscape',
      customWidth: pageW,
      customHeight: pageH,
      ...(finalBgDataUrl ? { backgroundDataUrl: finalBgDataUrl } : {}),
      layers: [{ id: layerId, name: 'Layer 1', visible: true, locked: false, opacity: 1 }],
      strokes: [],
      texts,
      images,
      tapes: [],
    });
  }

  return pages;
}
