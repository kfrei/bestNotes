import katex from 'katex';
import { ensureKatexStylesheet } from '../../utils/lazyKatex';
import { Notebook, NotePage, TextObject, getPageLogicalWidth } from '../../types/note';
import {
  convertPlainTextToMathLatex,
  splitAndCleanMathLatexLines,
} from '../../utils/geometryAndAlgorithms';
import {
  PDF_SCALE,
  hasCanvasAnyVisiblePixels,
  loadImageElement,
} from './pdfTypesAndHelpers';

let katexFontsReadyPromise: Promise<void> | null = null;

export function ensureKatexFontsLoadedForPdf(): Promise<void> {
  ensureKatexStylesheet();
  if (typeof document === 'undefined' || !document.fonts) return Promise.resolve();
  if (!katexFontsReadyPromise) {
    katexFontsReadyPromise = Promise.race([
      Promise.allSettled([
        document.fonts.ready,
        document.fonts.load('italic 20px KaTeX_Math'),
        document.fonts.load('20px KaTeX_Main'),
        document.fonts.load('bold 20px KaTeX_Main'),
        document.fonts.load('20px KaTeX_AMS'),
        document.fonts.load('20px KaTeX_Size1'),
        document.fonts.load('20px KaTeX_Size2'),
      ]).then(() => undefined),
      new Promise<void>((resolve) => setTimeout(resolve, 1500)),
    ]);
  }
  return katexFontsReadyPromise;
}

/**
 * Renders a MathOCR / LaTeX `TextObject` (`tx.isMath === true`) onto the 2D PDF canvas
 * using real KaTeX DOM layout + native 2D Canvas glyph/border/Path2D vector primitives
 * (zero `<foreignObject>` tainting, 100% Safari/iPadOS/Chrome compatible, identical to the editor!).
 */
export async function drawKatexMathObjectForPdf(
  ctx: CanvasRenderingContext2D,
  tx: TextObject,
  page: NotePage,
  isMathLabel: boolean,
  customFontStack: string
): Promise<boolean> {
  if (typeof document === 'undefined' || !document.body) return false;
  const effectiveLatex = (tx.latex || convertPlainTextToMathLatex(tx.text || '') || '').trim();
  if (!effectiveLatex) return false;

  await ensureKatexFontsLoadedForPdf();

  const fSize = tx.fontSize || 20;
  const mathRows = splitAndCleanMathLatexLines(effectiveLatex);
  const rowsToRender = mathRows.length > 0 ? mathRows : [effectiveLatex];
  const multiM = tx.id.match(/-(math-graph-grp-[a-z0-9-]+)-multi$/);
  const multiGrp = multiM ? multiM[1] : null;
  const useCustomFont = Boolean(tx.fontFamily && tx.fontFamily !== 'sans');

  const host = document.createElement('div');
  host.style.position = 'fixed';
  host.style.left = '0px';
  host.style.top = '0px';
  host.style.opacity = '0';
  host.style.pointerEvents = 'none';
  host.style.zIndex = '-9999';
  host.style.width = 'max-content';
  host.style.height = 'auto';
  host.style.padding = isMathLabel ? '0px 4px' : '2px 6px';
  host.style.border = '1px solid transparent';
  host.style.boxSizing = 'border-box';
  host.style.fontSize = `${fSize}px`;
  host.style.color = tx.color || '#111827';
  host.style.lineHeight = isMathLabel ? '1' : '1.18';
  if (useCustomFont) {
    host.style.fontFamily = customFontStack;
  }

  const innerDiv = document.createElement('div');
  innerDiv.style.display = 'flex';
  innerDiv.style.flexDirection = 'column';
  innerDiv.style.gap = '8px';
  innerDiv.style.alignItems =
    tx.textAlign === 'center' ? 'center' : tx.textAlign === 'right' ? 'flex-end' : 'flex-start';
  innerDiv.style.textAlign = tx.textAlign || 'left';

  rowsToRender.forEach((rowLatex, rIdx) => {
    const rowFnColor = multiGrp
      ? (page.strokes || []).find(
          (s) => s.groupId === multiGrp && s.id.includes(`-crv-fn${rIdx + 1}-`)
        )?.color
      : undefined;
    const rowEl = document.createElement('div');
    if (rowFnColor) {
      rowEl.style.color = rowFnColor;
    }
    rowEl.innerHTML = katex.renderToString(rowLatex, {
      throwOnError: false,
      strict: false,
      displayMode: true,
    });
    rowEl.querySelectorAll<HTMLElement>('.katex-display').forEach((dispEl) => {
      dispEl.style.margin = '0px';
      dispEl.style.textAlign = tx.textAlign || 'left';
    });
    if (useCustomFont) {
      rowEl.querySelectorAll<HTMLElement>('.katex, .katex *').forEach((kEl) => {
        kEl.style.fontFamily = 'inherit';
        kEl.style.fontWeight = 'normal';
      });
    }
    innerDiv.appendChild(rowEl);
  });

  host.appendChild(innerDiv);
  document.body.appendChild(host);

  try {
    const hostRect = host.getBoundingClientRect();
    const katexRoots = Array.from(host.querySelectorAll<HTMLElement>('.katex-html'));
    if (katexRoots.length === 0 || hostRect.width <= 0.5 || hostRect.height <= 0.5) {
      return false;
    }
    const originLeft = hostRect.left;
    const originTop = hostRect.top;
    let drawnItemsCount = 0;

    const getClippedBounds = (
      baseRect: DOMRect,
      startNode: HTMLElement | null
    ): { left: number; top: number; right: number; bottom: number } => {
      let left = baseRect.left;
      let top = baseRect.top;
      let right = baseRect.right;
      let bottom = baseRect.bottom;
      let anc = startNode;
      while (anc && anc !== host) {
        const acs = window.getComputedStyle(anc);
        const ov = `${acs.overflow} ${acs.overflowX} ${acs.overflowY}`;
        if (ov.includes('hidden') || ov.includes('clip')) {
          const ar = anc.getBoundingClientRect();
          if (ar.left > left) left = ar.left;
          if (ar.top > top) top = ar.top;
          if (ar.right < right) right = ar.right;
          if (ar.bottom < bottom) bottom = ar.bottom;
        }
        anc = anc.parentElement;
      }
      return { left, top, right, bottom };
    };

    ctx.save();
    if (tx.shadow) {
      ctx.shadowColor = 'rgba(71, 85, 105, 0.35)';
      ctx.shadowOffsetX = Math.max(0.7, fSize * 0.035);
      ctx.shadowOffsetY = Math.max(1.1, fSize * 0.055);
      ctx.shadowBlur = Math.max(2.0, fSize * 0.08);
    }
    for (const kRoot of katexRoots) {
      // 1. CSS backgrounds & borders (fraction bars `.frac-line`, overlines, underlines, matrix rules)
      const allEls: HTMLElement[] = [kRoot, ...Array.from(kRoot.querySelectorAll<HTMLElement>('*'))];
      for (const el of allEls) {
        if (el.closest('svg, .katex-mathml')) continue;
        const cs = window.getComputedStyle(el);
        if (cs.display === 'none') {
          continue;
        }
        const er = el.getBoundingClientRect();
        if (er.width <= 0.05 && er.height <= 0.05) continue;

        if (
          cs.backgroundColor &&
          cs.backgroundColor !== 'rgba(0, 0, 0, 0)' &&
          cs.backgroundColor !== 'transparent'
        ) {
          ctx.fillStyle = cs.backgroundColor;
          ctx.fillRect(
            tx.x + (er.left - originLeft),
            tx.y + (er.top - originTop),
            er.width,
            er.height
          );
          drawnItemsCount++;
        }

        const bbw = cs.borderBottomStyle !== 'none' ? parseFloat(cs.borderBottomWidth || '0') : 0;
        if (bbw > 0.05 && er.width > 0.2) {
          const drawH = Math.max(0.85, bbw);
          ctx.fillStyle = cs.borderBottomColor || cs.color || tx.color || '#111827';
          ctx.fillRect(
            tx.x + (er.left - originLeft),
            tx.y + (er.bottom - originTop) - drawH,
            er.width,
            drawH
          );
          drawnItemsCount++;
        }
        const btw = cs.borderTopStyle !== 'none' ? parseFloat(cs.borderTopWidth || '0') : 0;
        if (btw > 0.05 && er.width > 0.2) {
          const drawH = Math.max(0.85, btw);
          ctx.fillStyle = cs.borderTopColor || cs.color || tx.color || '#111827';
          ctx.fillRect(
            tx.x + (er.left - originLeft),
            tx.y + (er.top - originTop),
            er.width,
            drawH
          );
          drawnItemsCount++;
        }
        const blw = cs.borderLeftStyle !== 'none' ? parseFloat(cs.borderLeftWidth || '0') : 0;
        if (blw > 0.05 && er.height > 0.2) {
          const drawW = Math.max(0.85, blw);
          ctx.fillStyle = cs.borderLeftColor || cs.color || tx.color || '#111827';
          ctx.fillRect(
            tx.x + (er.left - originLeft),
            tx.y + (er.top - originTop),
            drawW,
            er.height
          );
          drawnItemsCount++;
        }
        const brw = cs.borderRightStyle !== 'none' ? parseFloat(cs.borderRightWidth || '0') : 0;
        if (brw > 0.05 && er.height > 0.2) {
          const drawW = Math.max(0.85, brw);
          ctx.fillStyle = cs.borderRightColor || cs.color || tx.color || '#111827';
          ctx.fillRect(
            tx.x + (er.right - originLeft) - drawW,
            tx.y + (er.top - originTop),
            drawW,
            er.height
          );
          drawnItemsCount++;
        }
      }

      // 2. Vector `<svg>` paths (`\sqrt{...}`, `\vec{...}`, `\widehat{...}`, extensible arrows, tall braces)
      for (const svgEl of Array.from(kRoot.querySelectorAll('svg'))) {
        const svgCs = window.getComputedStyle(svgEl);
        if (svgCs.display === 'none') continue;
        const sr = svgEl.getBoundingClientRect();
        if (sr.width <= 0.2 || sr.height <= 0.2) continue;
        const clip = getClippedBounds(sr, svgEl.parentElement);
        if (clip.right - clip.left <= 0.2 || clip.bottom - clip.top <= 0.2) continue;

        const vbAttr = (svgEl.getAttribute('viewBox') || '').trim();
        const vbParts = vbAttr ? vbAttr.split(/[\s,]+/).map(Number) : [];
        const vbMinX = vbParts.length === 4 && Number.isFinite(vbParts[0]) ? vbParts[0] : 0;
        const vbMinY = vbParts.length === 4 && Number.isFinite(vbParts[1]) ? vbParts[1] : 0;
        const vbW =
          vbParts.length === 4 && Number.isFinite(vbParts[2]) && vbParts[2] > 0
            ? vbParts[2]
            : sr.width;
        const vbH =
          vbParts.length === 4 && Number.isFinite(vbParts[3]) && vbParts[3] > 0
            ? vbParts[3]
            : sr.height;

        const par = (svgEl.getAttribute('preserveAspectRatio') || 'xMidYMid meet').trim();
        let scaleX = sr.width / vbW;
        let scaleY = sr.height / vbH;
        let mapOriginX = sr.left - vbMinX * scaleX;
        let mapOriginY = sr.top - vbMinY * scaleY;

        if (par !== 'none') {
          const isSlice = par.includes('slice');
          const uniScale = isSlice ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY);
          scaleX = uniScale;
          scaleY = uniScale;
          const extraW = sr.width - vbW * uniScale;
          const extraH = sr.height - vbH * uniScale;
          const xAlignOffset = par.includes('xMin') ? 0 : par.includes('xMax') ? extraW : extraW / 2;
          const yAlignOffset = par.includes('YMin') ? 0 : par.includes('YMax') ? extraH : extraH / 2;
          mapOriginX = sr.left + xAlignOffset - vbMinX * uniScale;
          mapOriginY = sr.top + yAlignOffset - vbMinY * uniScale;
        }

        const svgColor = svgCs.color || tx.color || '#111827';
        ctx.save();
        ctx.beginPath();
        ctx.rect(
          tx.x + (clip.left - originLeft),
          tx.y + (clip.top - originTop),
          clip.right - clip.left,
          clip.bottom - clip.top
        );
        ctx.clip();
        ctx.translate(tx.x + (mapOriginX - originLeft), tx.y + (mapOriginY - originTop));
        ctx.scale(scaleX, scaleY);
        ctx.fillStyle = svgColor;
        for (const pathEl of Array.from(svgEl.querySelectorAll('path'))) {
          const dAttr = pathEl.getAttribute('d');
          if (!dAttr) continue;
          try {
            ctx.fill(new Path2D(dAttr));
            drawnItemsCount++;
          } catch {
            // ignore malformed path
          }
        }
        ctx.restore();
      }

      // 3. KaTeX glyph runs (`Text` nodes inside `.katex-html`)
      const walker = document.createTreeWalker(kRoot, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      let curNode = walker.nextNode();
      while (curNode) {
        const targetTextNode = curNode;
        const rawStr = targetTextNode.nodeValue || '';
        const parentEl = targetTextNode.parentElement;
        curNode = walker.nextNode();
        if (!rawStr || /^[\u200B\s]*$/.test(rawStr) || !parentEl) continue;
        if (parentEl.closest('svg, .katex-mathml')) continue;
        const cs = window.getComputedStyle(parentEl);
        if (cs.display === 'none') {
          continue;
        }
        range.selectNodeContents(targetTextNode);
        let rRect = range.getBoundingClientRect();
        if (rRect.width <= 0.1 || rRect.height <= 0.1) {
          rRect = parentEl.getBoundingClientRect();
        }
        if (rRect.width <= 0.1 || rRect.height <= 0.1) continue;

        const fStyle = cs.fontStyle && cs.fontStyle !== 'normal' ? `${cs.fontStyle} ` : '';
        const fWeight =
          cs.fontWeight && cs.fontWeight !== 'normal' && cs.fontWeight !== '400'
            ? `${cs.fontWeight} `
            : '';
        const fSizeCss = cs.fontSize || `${fSize}px`;
        const fFam = cs.fontFamily || 'KaTeX_Main, "Times New Roman", serif';
        ctx.font = `${fStyle}${fWeight}${fSizeCss} ${fFam}`;
        ctx.fillStyle = cs.color || tx.color || '#111827';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';

        const m = ctx.measureText(rawStr);
        let baseY: number;
        if (
          typeof m.fontBoundingBoxAscent === 'number' &&
          typeof m.fontBoundingBoxDescent === 'number' &&
          m.fontBoundingBoxAscent + m.fontBoundingBoxDescent > 0
        ) {
          const fontBoxH = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent;
          baseY =
            tx.y + (rRect.top - originTop) + (rRect.height - fontBoxH) / 2 + m.fontBoundingBoxAscent;
        } else if (typeof m.actualBoundingBoxAscent === 'number') {
          baseY =
            tx.y +
            (rRect.top - originTop) +
            m.actualBoundingBoxAscent +
            Math.max(0, (rRect.height - (m.actualBoundingBoxAscent + (m.actualBoundingBoxDescent || 0))) * 0.5);
        } else {
          baseY = tx.y + (rRect.top - originTop) + rRect.height * 0.8;
        }

        ctx.fillText(rawStr, tx.x + (rRect.left - originLeft), baseY);
        drawnItemsCount++;
      }
    }
    ctx.restore();
    return drawnItemsCount > 0;
  } catch {
    return false;
  } finally {
    host.remove();
  }
}

/**
 * Renders a `TextObject` onto the PDF 2D canvas context with:
 * - Authentic KaTeX layout & typography when `tx.isMath` is true
 * - Valid CSS `ctx.font` ordering (`italic` BEFORE `bold ${fSize}px`, preventing Canvas fallback to 10px!)
 * - Exact padding matching the canvas DOM (`px-1 py-0` for `math-graph-txt-` labels vs `px-3 py-1.5` for text boxes)
 * - True superscripts (`^2`, `^{2}`), subscripts (`_max`, `_0`, `_1`, `_{max}`), stacked fractions (`\frac{1}{2}`), and math symbols!
 */
interface PdfTextFontSpec {
  style: string;
  weight: string;
  stack: string;
  primaryFamily: string;
}

function getPdfTextFontSpec(
  fontFamily: TextObject['fontFamily'],
  isBold?: boolean,
  isMath?: boolean
): PdfTextFontSpec {
  const boldActive = Boolean(isBold) || fontFamily === 'calligraphic-bold';
  switch (fontFamily) {
    case 'calligraphic':
    case 'calligraphic-bold':
      return boldActive
        ? {
            style: '',
            weight: '700',
            stack: '"ExplainBoardsHandBold", "ExplainBoardsHand", "Alegreya Sans", cursive, sans-serif',
            primaryFamily: '"ExplainBoardsHandBold"',
          }
        : {
            style: '',
            weight: '500',
            stack: '"ExplainBoardsHand", "Alegreya Sans", cursive, sans-serif',
            primaryFamily: '"ExplainBoardsHand"',
          };
    case 'marker':
      return boldActive
        ? {
            style: '',
            weight: '700',
            stack: '"ExplainBoardsPenBold", "ExplainBoardsPen", "Alegreya Sans", cursive, sans-serif',
            primaryFamily: '"ExplainBoardsPenBold"',
          }
        : {
            style: '',
            weight: '400',
            stack: '"ExplainBoardsPen", "Alegreya Sans", cursive, sans-serif',
            primaryFamily: '"ExplainBoardsPen"',
          };
    case 'niki':
      return boldActive
        ? {
            style: '',
            weight: '700',
            stack: '"ExplainBoardsNikiBold", "ExplainBoardsNiki", "ExplainBoardsHand", cursive, sans-serif',
            primaryFamily: '"ExplainBoardsNikiBold"',
          }
        : {
            style: '',
            weight: '400',
            stack: '"ExplainBoardsNiki", "ExplainBoardsHand", cursive, sans-serif',
            primaryFamily: '"ExplainBoardsNiki"',
          };
    case 'akrivi':
      return boldActive
        ? {
            style: '',
            weight: '700',
            stack: '"ExplainBoardsAkriviBold", "ExplainBoardsAkrivi", "ExplainBoardsHand", cursive, sans-serif',
            primaryFamily: '"ExplainBoardsAkriviBold"',
          }
        : {
            style: '',
            weight: '400',
            stack: '"ExplainBoardsAkrivi", "ExplainBoardsHand", cursive, sans-serif',
            primaryFamily: '"ExplainBoardsAkrivi"',
          };
    case 'fun':
      return boldActive
        ? {
            style: '',
            weight: '700',
            stack: '"ExplainBoardsFunBold", "ExplainBoardsFun", "ExplainBoardsHand", cursive, sans-serif',
            primaryFamily: '"ExplainBoardsFunBold"',
          }
        : {
            style: '',
            weight: '400',
            stack: '"ExplainBoardsFun", "ExplainBoardsHand", cursive, sans-serif',
            primaryFamily: '"ExplainBoardsFun"',
          };
    case 'pop':
      return boldActive
        ? {
            style: '',
            weight: '700',
            stack: '"ExplainBoardsFunBold", "ExplainBoardsFun", "ExplainBoardsHand", cursive, sans-serif',
            primaryFamily: '"ExplainBoardsFunBold"',
          }
        : {
            style: '',
            weight: '400',
            stack: '"ExplainBoardsFun", "ExplainBoardsHand", cursive, sans-serif',
            primaryFamily: '"ExplainBoardsFun"',
          };
    case 'diary':
      return boldActive
        ? {
            style: '',
            weight: '700',
            stack: '"ExplainBoardsDiaryBold", "ExplainBoardsDiary", "ExplainBoardsHand", cursive, sans-serif',
            primaryFamily: '"ExplainBoardsDiaryBold"',
          }
        : {
            style: '',
            weight: '400',
            stack: '"ExplainBoardsDiary", "ExplainBoardsHand", cursive, sans-serif',
            primaryFamily: '"ExplainBoardsDiary"',
          };
    case 'mansalva':
      return {
        style: 'oblique',
        weight: '400',
        stack: '"Mansalva", "ExplainBoardsPenLegacy", cursive, sans-serif',
        primaryFamily: '"Mansalva"',
      };
    case 'handwritten':
      return {
        style: 'oblique',
        weight: boldActive ? '800' : '400',
        stack: '"Playpen Sans", "ExplainBoardsHand", cursive, sans-serif',
        primaryFamily: '"Playpen Sans"',
      };
    case 'neohellenic':
      return {
        style: 'italic',
        weight: boldActive ? '700' : '400',
        stack: '"GFS Neohellenic", "Ysabeau Infant", Georgia, "Times New Roman", serif',
        primaryFamily: '"GFS Neohellenic"',
      };
    case 'sans':
      return {
        style: '',
        weight: boldActive ? '800' : '500',
        stack: '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        primaryFamily: '"Plus Jakarta Sans"',
      };
    default:
      if (isMath) {
        return {
          style: 'italic',
          weight: boldActive ? '700' : '600',
          stack: '"GFS Neohellenic", Georgia, "Times New Roman", serif',
          primaryFamily: '"GFS Neohellenic"',
        };
      }
      return {
        style: '',
        weight: boldActive ? '800' : '500',
        stack: '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        primaryFamily: '"Plus Jakarta Sans"',
      };
  }
}

export async function ensureNotebookFontsLoadedForPdf(notebook: Notebook): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  const queries = new Set<string>();
  const addSpec = (spec: PdfTextFontSpec) => {
    const stylePrefix = spec.style === 'italic' ? 'italic ' : '';
    queries.add(`${stylePrefix}${spec.weight} 20px ${spec.primaryFamily}`);
  };

  for (const page of notebook.pages || []) {
    for (const tx of page.texts || []) {
      addSpec(getPdfTextFontSpec(tx.fontFamily, tx.bold, Boolean(tx.isMath)));
      const rawSource = (tx.isMath ? tx.latex || tx.text : tx.text || tx.latex) || '';
      if (rawSource.includes('\\frac{')) {
        addSpec(getPdfTextFontSpec(tx.fontFamily, true, Boolean(tx.isMath)));
      }
      if (!tx.isMath && tx.spans && tx.spans.length > 0) {
        const bSet = new Set<number>([0, rawSource.length]);
        for (const sp of tx.spans) {
          if (sp.start >= 0 && sp.start <= rawSource.length) bSet.add(sp.start);
          if (sp.end >= 0 && sp.end <= rawSource.length) bSet.add(sp.end);
        }
        const bounds = Array.from(bSet).sort((a, b) => a - b);
        for (let i = 0; i < bounds.length - 1; i++) {
          const rs = bounds[i];
          if (bounds[i + 1] <= rs) continue;
          let segBold = Boolean(tx.bold || tx.fontFamily === 'calligraphic-bold');
          let segFam = tx.fontFamily;
          for (const sp of tx.spans) {
            if (rs >= sp.start && rs < sp.end) {
              if (sp.bold !== undefined) segBold = sp.bold;
              if (sp.fontFamily !== undefined) segFam = sp.fontFamily;
            }
          }
          addSpec(getPdfTextFontSpec(segFam, segBold, false));
        }
      }
    }
  }

  if (queries.size === 0) return;
  try {
    await Promise.race([
      Promise.allSettled([
        document.fonts.ready,
        ...Array.from(queries).map((q) => document.fonts.load(q, 'ΑαΒβΓγΔδΕεΩωAaBb0123')),
      ]),
      new Promise<void>((resolve) => setTimeout(resolve, 2500)),
    ]);
  } catch {
    // ignore font load errors and proceed with export
  }
}

export async function drawTextObjectForPdf(
  ctx: CanvasRenderingContext2D,
  tx: TextObject,
  page: NotePage
) {
  const rawSource = (tx.isMath ? tx.latex || tx.text : tx.text || tx.latex) || '';
  if (!rawSource.trim()) return;

  const isMathLabel =
    tx.id.startsWith('math-graph-txt-') || Boolean(tx.groupId?.startsWith('math-graph-grp-'));
  const fSize = tx.fontSize || 20;
  const baseFontSpec = getPdfTextFontSpec(tx.fontFamily, tx.bold, Boolean(tx.isMath));
  const boldFontSpec = getPdfTextFontSpec(tx.fontFamily, true, Boolean(tx.isMath));

  if (tx.isMath) {
    const renderedKatex = await drawKatexMathObjectForPdf(ctx, tx, page, isMathLabel, baseFontSpec.stack);
    if (renderedKatex) return;
  }

  ctx.save();
  if (tx.shadow) {
    ctx.shadowColor = 'rgba(71, 85, 105, 0.35)';
    ctx.shadowOffsetX = Math.max(0.7, fSize * 0.035);
    ctx.shadowOffsetY = Math.max(1.1, fSize * 0.055);
    ctx.shadowBlur = Math.max(2.0, fSize * 0.08);
  }
  const makeFont = (sz: number, boldOverride?: boolean) => {
    const spec = boldOverride ? boldFontSpec : baseFontSpec;
    return `${spec.style ? `${spec.style} ` : ''}${spec.weight} ${Math.max(7, sz).toFixed(1)}px ${spec.stack}`;
  };

  const cleanLatexLine = (str: string): string =>
    str
      .replace(/\\displaystyle\b|\\textstyle\b|\\left\b|\\right\b/g, '')
      .replace(/\\(?:text|mathrm|mathbf|mathit|operatorname)\{([^}]*)\}/g, '$1')
      .replace(/\\vec\{([^}]*)\}/g, '$1\u20D7')
      .replace(/\\sqrt\{([^}]*)\}/g, '√($1)')
      .replace(/\\,/g, '\u2009')
      .replace(/\\;|\\:/g, ' ')
      .replace(/\\!/g, '')
      .replace(/\\qquad(?![A-Za-z])/g, '    ')
      .replace(/\\quad(?![A-Za-z])/g, '  ')
      .replace(/\\sigma\s*\\upsilon\s*\\nu/gi, 'συν')
      .replace(/\\eta\s*\\mu/gi, 'ημ')
      .replace(/\\(?:varepsilon|epsilon)(?![A-Za-z])/g, 'ε')
      .replace(/\\(?:varphi|phi)(?![A-Za-z])/g, 'φ')
      .replace(/\\(?:vartheta|theta)(?![A-Za-z])/g, 'θ')
      .replace(/\\omega(?![A-Za-z])/g, 'ω')
      .replace(/\\Omega(?![A-Za-z])/g, 'Ω')
      .replace(/\\Lambda(?![A-Za-z])/g, 'Λ')
      .replace(/\\lambda(?![A-Za-z])/g, 'λ')
      .replace(/\\Delta(?![A-Za-z])/g, 'Δ')
      .replace(/\\delta(?![A-Za-z])/g, 'δ')
      .replace(/\\Sigma(?![A-Za-z])/g, 'Σ')
      .replace(/\\sigma(?![A-Za-z])/g, 'σ')
      .replace(/\\Gamma(?![A-Za-z])/g, 'Γ')
      .replace(/\\Theta(?![A-Za-z])/g, 'Θ')
      .replace(/\\Phi(?![A-Za-z])/g, 'Φ')
      .replace(/\\Psi(?![A-Za-z])/g, 'Ψ')
      .replace(/\\pi(?![A-Za-z])/g, 'π')
      .replace(/\\alpha(?![A-Za-z])/g, 'α')
      .replace(/\\beta(?![A-Za-z])/g, 'β')
      .replace(/\\gamma(?![A-Za-z])/g, 'γ')
      .replace(/\\mu(?![A-Za-z])/g, 'μ')
      .replace(/\\nu(?![A-Za-z])/g, 'ν')
      .replace(/\\rho(?![A-Za-z])/g, 'ρ')
      .replace(/\\tau(?![A-Za-z])/g, 'τ')
      .replace(/\\kappa(?![A-Za-z])/g, 'κ')
      .replace(/\\zeta(?![A-Za-z])/g, 'ζ')
      .replace(/\\eta(?![A-Za-z])/g, 'η')
      .replace(/\\xi(?![A-Za-z])/g, 'ξ')
      .replace(/\\chi(?![A-Za-z])/g, 'χ')
      .replace(/\\psi(?![A-Za-z])/g, 'ψ')
      .replace(/\\cdot(?![A-Za-z])/g, '·')
      .replace(/\\times(?![A-Za-z])/g, '×')
      .replace(/\\div(?![A-Za-z])/g, '÷')
      .replace(/\\(?:le|leq)(?![A-Za-z])/g, '≤')
      .replace(/\\(?:ge|geq)(?![A-Za-z])/g, '≥')
      .replace(/\\(?:ne|neq)(?![A-Za-z])/g, '≠')
      .replace(/\\simeq(?![A-Za-z])/g, '≃')
      .replace(/\\cong(?![A-Za-z])/g, '≅')
      .replace(/\\sim(?![A-Za-z])/g, '∼')
      .replace(/\\approx(?![A-Za-z])/g, '≈')
      .replace(/\\propto(?![A-Za-z])/g, '∝')
      .replace(/\\equiv(?![A-Za-z])/g, '≡')
      .replace(/\\perp(?![A-Za-z])/g, '⊥')
      .replace(/\\parallel(?![A-Za-z])/g, '∥')
      .replace(/\\(?:circ|degree)(?![A-Za-z])/g, '°')
      .replace(/\\pm(?![A-Za-z])/g, '±')
      .replace(/\\(?:rightarrow|to)(?![A-Za-z])/g, '→')
      .replace(/\\leftarrow(?![A-Za-z])/g, '←')
      .replace(/\\Rightarrow(?![A-Za-z])/g, '⇒')
      .replace(/\\Leftrightarrow(?![A-Za-z])/g, '⇔')
      .replace(/\\infty(?![A-Za-z])/g, '∞')
      .replace(/\\partial(?![A-Za-z])/g, '∂')
      .replace(/\\nabla(?![A-Za-z])/g, '∇')
      .replace(/\\sin(?![A-Za-z])/g, 'sin')
      .replace(/\\cos(?![A-Za-z])/g, 'cos')
      .replace(/\\tan(?![A-Za-z])/g, 'tan')
      .replace(/\\ln(?![A-Za-z])/g, 'ln')
      .replace(/\\log(?![A-Za-z])/g, 'log');

  const drawRichMathLine = (lineStr: string, startX: number, baseY: number, lineColor: string) => {
    const cleaned = cleanLatexLine(lineStr);
    const tokenRe =
      /(\\frac\{[^{}]*\}\{[^{}]*\}|\^(?:\([^)]+\)|\{[^}]+\}|[+-]?[A-Za-zΑ-Ωα-ω0-9.,]+)|_(?:\([^)]+\)|\{[^}]+\}|[+-]?[A-Za-zΑ-Ωα-ω0-9.,]+))/g;
    const parts = cleaned.split(tokenRe).filter(Boolean);
    let curX = startX;

    ctx.fillStyle = lineColor;
    ctx.strokeStyle = lineColor;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    for (const part of parts) {
      if (part.startsWith('\\frac{')) {
        const m = part.match(/^\\frac\{([^{}]*)\}\{([^{}]*)\}$/);
        if (m) {
          const numTxt = m[1].trim();
          const denTxt = m[2].trim();
          const fracSz = fSize * 0.74;
          ctx.font = makeFont(fracSz, true);
          const numW = ctx.measureText(numTxt).width;
          const denW = ctx.measureText(denTxt).width;
          const barW = Math.max(numW, denW) + 4;
          const midX = curX + barW / 2;
          ctx.textAlign = 'center';
          ctx.fillText(numTxt, midX, baseY - fSize * 0.34);
          ctx.fillText(denTxt, midX, baseY + fSize * 0.36);
          ctx.lineWidth = Math.max(1.2, fSize * 0.07);
          ctx.beginPath();
          ctx.moveTo(curX + 1, baseY - fSize * 0.24);
          ctx.lineTo(curX + barW - 1, baseY - fSize * 0.24);
          ctx.stroke();
          ctx.textAlign = 'left';
          curX += barW + 2;
          continue;
        }
      }
      if ((part.startsWith('^') || part.startsWith('_')) && part.length > 1) {
        const isSup = part[0] === '^';
        let inner = part.slice(1);
        if (
          (inner.startsWith('(') && inner.endsWith(')')) ||
          (inner.startsWith('{') && inner.endsWith('}'))
        ) {
          inner = inner.slice(1, -1);
        }
        const subSz = fSize * 0.72;
        ctx.font = makeFont(subSz);
        const yOff = isSup ? -fSize * 0.36 : fSize * 0.22;
        ctx.fillText(inner, curX, baseY + yOff);
        curX += ctx.measureText(inner).width + 0.8;
        continue;
      }
      const plain = part.replace(/[{}]/g, '');
      if (!plain) continue;
      ctx.font = makeFont(fSize);
      ctx.fillText(plain, curX, baseY);
      curX += ctx.measureText(plain).width;
    }
  };

  const logicalW = getPageLogicalWidth(page);
  const padX = isMathLabel ? 4 : 6;
  const padY = isMathLabel ? 0 : 2;
  const effectiveBoxW =
    !tx.isMath
      ? tx.boxWidth && tx.boxWidth > 20
        ? Math.min(tx.boxWidth, Math.max(48, logicalW - tx.x))
        : Math.max(48, logicalW - tx.x)
      : 0;
  const maxLineW = !tx.isMath ? Math.max(36, effectiveBoxW - padX * 2) : 0;

  if (!tx.isMath && tx.spans && tx.spans.length > 0) {
    const getStyleAt = (charIdx: number) => {
      let segSz = fSize;
      let segBold = Boolean(tx.bold || tx.fontFamily === 'calligraphic-bold');
      let segShadow = Boolean(tx.shadow);
      let segColor = tx.color || '#111827';
      let segFam = tx.fontFamily;
      for (const sp of tx.spans || []) {
        if (charIdx >= sp.start && charIdx < sp.end) {
          if (sp.fontSize !== undefined) segSz = sp.fontSize;
          if (sp.bold !== undefined) segBold = sp.bold;
          if (sp.shadow !== undefined) segShadow = sp.shadow;
          if (sp.color !== undefined) segColor = sp.color;
          if (sp.fontFamily !== undefined) segFam = sp.fontFamily;
        }
      }
      const segSpec = getPdfTextFontSpec(segFam, segBold, false);
      const segFont = `${segSpec.style ? `${segSpec.style} ` : ''}${segSpec.weight} ${Math.max(
        7,
        segSz
      ).toFixed(1)}px ${segSpec.stack}`;
      return { sz: segSz, bold: segBold, shadow: segShadow, color: segColor, font: segFont, fontFamily: segFam };
    };

    const splitIntoStyleRuns = (s: number, e: number) => {
      const bSet = new Set<number>([s, e]);
      for (const sp of tx.spans || []) {
        if (sp.start > s && sp.start < e) bSet.add(sp.start);
        if (sp.end > s && sp.end < e) bSet.add(sp.end);
      }
      const bounds = Array.from(bSet).sort((a, b) => a - b);
      const runs: { text: string; sz: number; bold: boolean; shadow: boolean; color: string; font: string; fontFamily?: string; width: number }[] = [];
      for (let i = 0; i < bounds.length - 1; i++) {
        const rs = bounds[i];
        const re = bounds[i + 1];
        if (re <= rs) continue;
        const st = getStyleAt(rs);
        const txt = rawSource.slice(rs, re);
        ctx.font = st.font;
        const w = ctx.measureText(txt).width;
        runs.push({ text: txt, ...st, width: w });
      }
      return runs;
    };

    const measureRangeWidth = (s: number, e: number): number => {
      if (e <= s) return 0;
      const runs = splitIntoStyleRuns(s, e);
      let totalW = 0;
      for (const r of runs) totalW += r.width;
      return totalW;
    };

    const rawLines = rawSource.split('\n');
    let charOffset = 0;
    const visualLines: { start: number; end: number }[] = [];

    for (let lIdx = 0; lIdx < rawLines.length; lIdx++) {
      const ln = rawLines[lIdx];
      const lineStart = charOffset;
      const lineEnd = lineStart + ln.length;
      charOffset = lineEnd + 1;

      if (lineEnd <= lineStart) {
        visualLines.push({ start: lineStart, end: lineEnd });
        continue;
      }

      const tokRe = /\s+|\S+/g;
      const tokens: { start: number; end: number; isSpace: boolean }[] = [];
      let m: RegExpExecArray | null;
      while ((m = tokRe.exec(ln)) !== null) {
        tokens.push({
          start: lineStart + m.index,
          end: lineStart + m.index + m[0].length,
          isSpace: /^\s+$/.test(m[0]),
        });
      }

      let curStart: number | null = null;
      let curEnd = lineStart;
      for (const tok of tokens) {
        if (curStart === null) {
          if (tok.isSpace && visualLines.length > 0) continue;
          curStart = tok.start;
          curEnd = tok.end;
          continue;
        }
        if (tok.isSpace) {
          continue;
        }
        const candidateW = measureRangeWidth(curStart, tok.end);
        if (maxLineW > 0 && candidateW > maxLineW) {
          visualLines.push({ start: curStart, end: curEnd });
          curStart = tok.start;
          curEnd = tok.end;
        } else {
          curEnd = tok.end;
        }
      }
      if (curStart !== null) {
        visualLines.push({ start: curStart, end: curEnd });
      } else {
        visualLines.push({ start: lineStart, end: lineStart });
      }
    }

    const alignMode = tx.textAlign || 'left';
    const renderedLines = visualLines.map((vl) => {
      const runs = splitIntoStyleRuns(vl.start, vl.end);
      let maxSzInLine = fSize;
      let lineW = 0;
      for (const r of runs) {
        if (r.sz > maxSzInLine) maxSzInLine = r.sz;
        lineW += r.width;
      }
      return { runs, maxSzInLine, lineW };
    });
    const contentAreaW =
      tx.boxWidth && tx.boxWidth > 20
        ? Math.max(maxLineW, ...renderedLines.map((rl) => rl.lineW))
        : Math.max(0, ...renderedLines.map((rl) => rl.lineW));

    let curTopY = tx.y + padY;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    for (const rl of renderedLines) {
      const hasMarkerRun = tx.fontFamily === 'marker' || rl.runs.some((r) => r.font.includes('ExplainBoardsPen'));
      const rowH = rl.maxSzInLine * (tx.lineHeight || (hasMarkerRun ? 1.44 : 1.18));
      const baseY = curTopY + rl.maxSzInLine * (hasMarkerRun ? 1.06 : 0.92);
      const alignOffsetX =
        alignMode === 'center'
          ? Math.max(0, (contentAreaW - rl.lineW) / 2)
          : alignMode === 'right'
          ? Math.max(0, contentAreaW - rl.lineW)
          : 0;
      let curX = tx.x + padX + alignOffsetX;
      for (const seg of rl.runs) {
        ctx.font = seg.font;
        if (seg.shadow) {
          ctx.shadowColor = 'rgba(71, 85, 105, 0.35)';
          ctx.shadowOffsetX = Math.max(0.7, seg.sz * 0.035);
          ctx.shadowOffsetY = Math.max(1.1, seg.sz * 0.055);
          ctx.shadowBlur = Math.max(2.0, seg.sz * 0.08);
        } else {
          ctx.shadowColor = 'transparent';
        }
        if (seg.fontFamily === 'pop') {
          ctx.save();
          ctx.lineJoin = 'round';
          ctx.miterLimit = 2;
          ctx.strokeStyle = '#111827';
          ctx.lineWidth = Math.max(1.2, Math.min(3.4, seg.sz * 0.045));
          ctx.strokeText(seg.text, curX, baseY);
          if (tx.fillStyle !== 'none') {
            ctx.shadowColor = 'transparent';
            ctx.globalAlpha = Math.max(0.05, Math.min(1, (100 - (tx.fillTransparency ?? 0)) / 100));
            const hex = (seg.color || '#2563eb').replace(/^#/, '');
            const n = parseInt(hex.length === 3 ? hex.split('').map((c) => c + c).join('') : hex, 16);
            const r = Number.isNaN(n) ? 37 : (n >> 16) & 255;
            const g = Number.isNaN(n) ? 99 : (n >> 8) & 255;
            const b = Number.isNaN(n) ? 235 : n & 255;
            const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
            const grad = ctx.createLinearGradient(curX, baseY - seg.sz * 0.76, curX, baseY + seg.sz * 0.08);
            if (lum < 0.16) {
              grad.addColorStop(0, '#0f172a');
              grad.addColorStop(0.5, '#475569');
              grad.addColorStop(1, '#cbd5e1');
            } else {
              const topR = Math.max(0, Math.round(r * 0.52));
              const topG = Math.max(0, Math.round(g * 0.52));
              const topB = Math.max(0, Math.round(b * 0.52));
              const botR = Math.min(255, Math.round(r + (255 - r) * 0.68));
              const botG = Math.min(255, Math.round(g + (255 - g) * 0.68));
              const botB = Math.min(255, Math.round(b + (255 - b) * 0.68));
              grad.addColorStop(0, `rgb(${topR},${topG},${topB})`);
              grad.addColorStop(0.5, `rgb(${r},${g},${b})`);
              grad.addColorStop(1, `rgb(${botR},${botG},${botB})`);
            }
            ctx.fillStyle = grad;
            ctx.fillText(seg.text, curX, baseY);
          }
          ctx.restore();
        } else {
          ctx.fillStyle = seg.color;
          ctx.fillText(seg.text, curX, baseY);
        }
        curX += seg.width;
      }
      curTopY += rowH;
    }
    ctx.restore();
    return;
  }

  ctx.font = makeFont(fSize);
  const rawParas = rawSource.split(/\r?\n/);
  const wrappedLines: string[] = [];

  for (const para of rawParas) {
    if (!maxLineW || para.includes('^') || para.includes('_') || para.includes('\\')) {
      wrappedLines.push(para);
      continue;
    }
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      wrappedLines.push('');
      continue;
    }
    let currentLine = words[0];
    for (let wIdx = 1; wIdx < words.length; wIdx++) {
      const candidate = `${currentLine} ${words[wIdx]}`;
      if (ctx.measureText(candidate).width <= maxLineW) {
        currentLine = candidate;
      } else {
        wrappedLines.push(currentLine);
        currentLine = words[wIdx];
      }
    }
    wrappedLines.push(currentLine);
  }

  const lineH = isMathLabel
    ? fSize * 1.05
    : fSize * (tx.lineHeight || (tx.fontFamily === 'marker' ? 1.44 : 1.18));
  const multiM = tx.id.match(/-(math-graph-grp-[a-z0-9-]+)-multi$/);
  const multiGrp = multiM ? multiM[1] : null;
  const alignMode = tx.textAlign || 'left';

  // Compute max rendered line width for center / right alignment when boxWidth is not explicitly set
  ctx.font = makeFont(fSize);
  const lineWidths = wrappedLines.map((ln) => ctx.measureText(cleanLatexLine(ln).replace(/[{}]/g, '')).width);
  const contentAreaW = Math.max(0, ...lineWidths);

  wrappedLines.forEach((line, idx) => {
    const rowFnColor = multiGrp
      ? (page.strokes || []).find(
          (s) => s.groupId === multiGrp && s.id.includes(`-crv-fn${idx + 1}-`)
        )?.color
      : undefined;
    const effectiveColor = rowFnColor || tx.color || '#111827';
    const baseY = tx.y + padY + (idx + 0.82) * lineH;
    const lnW = lineWidths[idx] || 0;
    const alignOffsetX =
      alignMode === 'center'
        ? Math.max(0, (contentAreaW - lnW) / 2)
        : alignMode === 'right'
        ? Math.max(0, contentAreaW - lnW)
        : 0;
    drawRichMathLine(line, tx.x + padX + alignOffsetX, baseY, effectiveColor);
  });

  ctx.restore();
}

