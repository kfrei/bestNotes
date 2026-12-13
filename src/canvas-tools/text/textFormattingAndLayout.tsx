import { AtomSimConfig, FillStyleType, TextFontStyle, TextObject, TextStyleSpan, getPageLogicalHeight, getPageLogicalWidth } from "../../types/note";
import React from "react";
import { parseHexColor } from "..";
import { convertPlainTextToMathLatex } from "../../utils/geometryAndAlgorithms";
import { buildAtomNodesAndBondsForTerm, get3DMoleculeModel, normalizeHandwrittenCompoundFormula } from "../../utils/periodicTableData";
import type { NotePage, Notebook } from "../../types/note";
import {
  detectCrossPageDropTarget,
  transferCanvasObjectsAcrossPages,
} from "../selection/crossPageTransfer";

export interface createRenderPopStyledWordsCtx {

  [key: string]: any;
}

export function createRenderPopStyledWords(fnCtx: createRenderPopStyledWordsCtx) {

  const renderPopStyledWords = (
    rawText: string,
    colorHex: string,
    fontSizePx: number,
    hasShadow?: boolean,
    txFillStyle?: FillStyleType,
    txFillTransparency?: number
  ) => {
    const popFilled = txFillStyle !== 'none';
    const popFillAlpha = Math.max(
      0.05,
      Math.min(1, (100 - (typeof txFillTransparency === 'number' ? txFillTransparency : 0)) / 100)
    );
    const [r, g, b] = parseHexColor(colorHex || '#2563eb');
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    const popGrad =
      lum < 0.16
        ? 'linear-gradient(180deg, #0f172a 24%, #475569 52%, #cbd5e1 80%)'
        : `linear-gradient(180deg, rgb(${Math.max(0, Math.round(r * 0.52))},${Math.max(0, Math.round(g * 0.52))},${Math.max(0, Math.round(b * 0.52))}) 24%, rgb(${r},${g},${b}) 52%, rgb(${Math.min(255, Math.round(r + (255 - r) * 0.68))},${Math.min(255, Math.round(g + (255 - g) * 0.68))},${Math.min(255, Math.round(b + (255 - b) * 0.68))}) 78%)`;
    const popStrokeW = Math.max(1.2, Math.min(3.2, fontSizePx * 0.042));
    const dropShadowFilter = hasShadow
      ? `drop-shadow(${Math.max(0.8, fontSizePx * 0.03).toFixed(1)}px ${Math.max(1.2, fontSizePx * 0.045).toFixed(1)}px ${Math.max(1.8, fontSizePx * 0.055).toFixed(1)}px rgba(15, 23, 42, 0.28))`
      : undefined;

    return rawText.split(/(\s+)/).map((tok, tIdx) => {
      if (!tok) return null;
      if (/^\s+$/.test(tok)) {
        return <React.Fragment key={tIdx}>{tok}</React.Fragment>;
      }
      return (
        <span
          key={tIdx}
          style={{
            position: 'relative',
            display: 'inline-block',
            padding: '0.2em 0.08em',
            margin: '-0.2em -0.08em',
            color: 'transparent',
            WebkitTextFillColor: 'transparent',
            WebkitTextStroke: `${popStrokeW.toFixed(1)}px #111827`,
            paintOrder: 'stroke fill',
            filter: dropShadowFilter,
          }}
        >
          {tok}
          {popFilled && (
            <span
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                padding: '0.2em 0.08em',
                backgroundImage: popGrad,
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                color: 'transparent',
                WebkitTextStroke: '0px transparent',
                opacity: popFillAlpha,
                pointerEvents: 'none',
              }}
            >
              {tok}
            </span>
          )}
        </span>
      );
    });
  };

  return renderPopStyledWords;
}

export interface createGetTextFontCssCtx {

  [key: string]: any;
}

export function createGetTextFontCss(fnCtx: createGetTextFontCssCtx) {

  const getTextFontCss = (fontFamily?: TextFontStyle, isBold?: boolean): React.CSSProperties => {
    const boldActive = Boolean(isBold) || fontFamily === 'calligraphic-bold';
    switch (fontFamily) {
      case 'calligraphic':
      case 'calligraphic-bold':
        return {
          fontFamily: boldActive
            ? "'ExplainBoardsHandBold', 'ExplainBoardsHand', 'Alegreya Sans', cursive"
            : "'ExplainBoardsHand', 'Alegreya Sans', cursive",
          fontStyle: 'normal',
          fontWeight: boldActive ? 700 : 500,
          letterSpacing: '0em',
          WebkitTextStroke: boldActive ? '0.5px currentColor' : '0.15px currentColor',
        };
      case 'marker':
        return {
          fontFamily: boldActive
            ? "'ExplainBoardsPenBold', 'ExplainBoardsPen', 'Alegreya Sans', cursive"
            : "'ExplainBoardsPen', 'Alegreya Sans', cursive",
          fontStyle: 'normal',
          fontWeight: boldActive ? 700 : 400,
          fontSynthesis: 'none',
          lineHeight: 1.44,
          letterSpacing: '0em',
          WebkitTextStroke: '0px',
        };
      case 'niki':
        return {
          fontFamily: boldActive
            ? "'ExplainBoardsNikiBold', 'ExplainBoardsNiki', 'ExplainBoardsHand', cursive"
            : "'ExplainBoardsNiki', 'ExplainBoardsHand', cursive",
          fontStyle: 'normal',
          fontWeight: boldActive ? 700 : 400,
          fontSynthesis: 'none',
          lineHeight: 1.4,
          letterSpacing: '0em',
          WebkitTextStroke: '0px',
        };
      case 'akrivi':
        return {
          fontFamily: boldActive
            ? "'ExplainBoardsAkriviBold', 'ExplainBoardsAkrivi', 'ExplainBoardsHand', cursive"
            : "'ExplainBoardsAkrivi', 'ExplainBoardsHand', cursive",
          fontStyle: 'normal',
          fontWeight: boldActive ? 700 : 400,
          fontSynthesis: 'none',
          lineHeight: 1.4,
          letterSpacing: '0em',
          WebkitTextStroke: '0px',
        };
      case 'fun':
        return {
          fontFamily: boldActive
            ? "'ExplainBoardsFunBold', 'ExplainBoardsFun', 'ExplainBoardsHand', cursive"
            : "'ExplainBoardsFun', 'ExplainBoardsHand', cursive",
          fontStyle: 'normal',
          fontWeight: boldActive ? 700 : 400,
          fontSynthesis: 'none',
          lineHeight: 1.38,
          letterSpacing: '0em',
          WebkitTextStroke: boldActive ? '0.35px currentColor' : '0px',
        };
      case 'pop':
        return {
          fontFamily: boldActive
            ? "'ExplainBoardsFunBold', 'ExplainBoardsFun', 'ExplainBoardsHand', cursive"
            : "'ExplainBoardsFun', 'ExplainBoardsHand', cursive",
          fontStyle: 'normal',
          fontWeight: boldActive ? 700 : 400,
          fontSynthesis: 'none',
          lineHeight: 1.42,
          letterSpacing: '0.02em',
          WebkitTextStroke: '0px',
        };
      case 'diary':
        return {
          fontFamily: boldActive
            ? "'ExplainBoardsDiaryBold', 'ExplainBoardsDiary', 'ExplainBoardsHand', cursive"
            : "'ExplainBoardsDiary', 'ExplainBoardsHand', cursive",
          fontStyle: 'normal',
          fontWeight: boldActive ? 700 : 400,
          fontSynthesis: 'none',
          lineHeight: 1.38,
          letterSpacing: '0.01em',
          WebkitTextStroke: boldActive ? '0.35px currentColor' : '0px',
        };
      case 'mansalva':
        return {
          fontFamily: "'Mansalva', 'ExplainBoardsPenLegacy', cursive",
          fontStyle: 'oblique 6deg',
          fontWeight: boldActive ? 700 : 400,
          letterSpacing: boldActive ? '0em' : '-0.015em',
          WebkitTextStroke: boldActive ? '1.2px currentColor' : '0px',
        };
      case 'handwritten':
        return {
          fontFamily: "'Playpen Sans', 'ExplainBoardsHand', cursive",
          fontStyle: 'oblique 7deg',
          fontWeight: boldActive ? 800 : 400,
          letterSpacing: boldActive ? '0em' : '-0.01em',
          WebkitTextStroke: boldActive ? '0.85px currentColor' : '0px',
        };
      case 'neohellenic':
        return {
          fontFamily: "'GFS Neohellenic', 'Ysabeau Infant', cursive",
          fontStyle: 'italic',
          fontWeight: boldActive ? 700 : 400,
          letterSpacing: boldActive ? '0.015em' : '0.005em',
          WebkitTextStroke: boldActive ? '0.9px currentColor' : '0px',
        };
      case 'sans':
      default:
        return {
          fontFamily: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif",
          fontStyle: 'normal',
          fontWeight: boldActive ? 800 : 500,
          letterSpacing: boldActive ? '0.01em' : '0em',
          WebkitTextStroke: boldActive ? '0.6px currentColor' : '0px',
        };
    }
  };

  return getTextFontCss;
}

export interface createGetRangeEffectiveStyleCtx {

  [key: string]: any;
}

export function createGetRangeEffectiveStyle(fnCtx: createGetRangeEffectiveStyleCtx) {

  const getRangeEffectiveStyle = (
      txt: TextObject,
      start: number,
      end: number
    ): {
      bold: boolean;
      shadow: boolean;
      fontSize: number;
      color: string;
      fontFamily: TextFontStyle;
    } => {
      const baseBold = Boolean(txt.bold) || txt.fontFamily === 'calligraphic-bold';
      const baseShadow = Boolean(txt.shadow);
      const baseFont: TextFontStyle =
        txt.fontFamily === 'calligraphic-bold' ? 'calligraphic' : txt.fontFamily || 'sans';
      const spans = txt.spans || [];
      if (spans.length === 0 || end <= start) {
        return {
          bold: baseBold,
          shadow: baseShadow,
          fontSize: txt.fontSize,
          color: txt.color,
          fontFamily: baseFont,
        };
      }
      let allBold = true;
      let allShadow = true;
      let firstFontSize = txt.fontSize;
      let firstColor = txt.color;
      let firstFontFamily: TextFontStyle = baseFont;
      for (let i = start; i < end; i++) {
        let chBold = baseBold;
        let chShadow = baseShadow;
        let chSize = txt.fontSize;
        let chColor = txt.color;
        let chFont: TextFontStyle = baseFont;
        for (const sp of spans) {
          if (i >= sp.start && i < sp.end) {
            if (sp.bold !== undefined) chBold = sp.bold;
            if (sp.shadow !== undefined) chShadow = sp.shadow;
            if (sp.fontSize !== undefined) chSize = sp.fontSize;
            if (sp.color !== undefined) chColor = sp.color;
            if (sp.fontFamily !== undefined) chFont = sp.fontFamily;
          }
        }
        if (!chBold) allBold = false;
        if (!chShadow) allShadow = false;
        if (i === start) {
          firstFontSize = chSize;
          firstColor = chColor;
          firstFontFamily = chFont;
        }
      }
      return {
        bold: allBold,
        shadow: allShadow,
        fontSize: firstFontSize,
        color: firstColor,
        fontFamily: firstFontFamily,
      };
    };

  return getRangeEffectiveStyle;
}

export interface createApplyStyleToTextRangeCtx {

  [key: string]: any;
}

export function createApplyStyleToTextRange(fnCtx: createApplyStyleToTextRangeCtx) {

  const applyStyleToTextRange = (
      txt: TextObject,
      start: number,
      end: number,
      patch: Partial<Omit<TextStyleSpan, 'start' | 'end'>>
    ): TextStyleSpan[] => {
      const len = (txt.text || '').length;
      if (len === 0) return [];
      const s0 = Math.max(0, Math.min(len, start));
      const e0 = Math.max(0, Math.min(len, end));
      if (e0 <= s0) return txt.spans || [];

      const chars: Partial<Omit<TextStyleSpan, 'start' | 'end'>>[] = Array.from(
        { length: len },
        () => ({})
      );
      for (const sp of txt.spans || []) {
        const spS = Math.max(0, Math.min(len, sp.start));
        const spE = Math.max(0, Math.min(len, sp.end));
        for (let i = spS; i < spE; i++) {
          if (sp.bold !== undefined) chars[i].bold = sp.bold;
          if (sp.shadow !== undefined) chars[i].shadow = sp.shadow;
          if (sp.fontSize !== undefined) chars[i].fontSize = sp.fontSize;
          if (sp.color !== undefined) chars[i].color = sp.color;
          if (sp.fontFamily !== undefined) chars[i].fontFamily = sp.fontFamily;
        }
      }
      for (let i = s0; i < e0; i++) {
        if (patch.bold !== undefined) chars[i].bold = patch.bold;
        if (patch.shadow !== undefined) chars[i].shadow = patch.shadow;
        if (patch.fontSize !== undefined) chars[i].fontSize = patch.fontSize;
        if (patch.color !== undefined) chars[i].color = patch.color;
        if (patch.fontFamily !== undefined) chars[i].fontFamily = patch.fontFamily;
      }

      const result: TextStyleSpan[] = [];
      let idx = 0;
      while (idx < len) {
        const c = chars[idx];
        const hasAny =
          c.bold !== undefined ||
          c.shadow !== undefined ||
          c.fontSize !== undefined ||
          c.color !== undefined ||
          c.fontFamily !== undefined;
        if (!hasAny) {
          idx++;
          continue;
        }
        let j = idx + 1;
        while (
          j < len &&
          chars[j].bold === c.bold &&
          chars[j].shadow === c.shadow &&
          chars[j].fontSize === c.fontSize &&
          chars[j].color === c.color &&
          chars[j].fontFamily === c.fontFamily
        ) {
          j++;
        }
        result.push({
          start: idx,
          end: j,
          ...(c.bold !== undefined ? { bold: c.bold } : {}),
          ...(c.shadow !== undefined ? { shadow: c.shadow } : {}),
          ...(c.fontSize !== undefined ? { fontSize: c.fontSize } : {}),
          ...(c.color !== undefined ? { color: c.color } : {}),
          ...(c.fontFamily !== undefined ? { fontFamily: c.fontFamily } : {}),
        });
        idx = j;
      }
      return result;
    };

  return applyStyleToTextRange;
}

export interface createAdjustTextSpansOnEditCtx {

  [key: string]: any;
}

export function createAdjustTextSpansOnEdit(fnCtx: createAdjustTextSpansOnEditCtx) {

  const adjustTextSpansOnEdit = (
      oldText: string,
      newText: string,
      spans?: TextStyleSpan[]
    ): TextStyleSpan[] | undefined => {
      if (!spans || spans.length === 0) return undefined;
      if (oldText === newText) return spans;
      const oldLen = oldText.length;
      const newLen = newText.length;
      let prefixLen = 0;
      const minLen = Math.min(oldLen, newLen);
      while (prefixLen < minLen && oldText[prefixLen] === newText[prefixLen]) {
        prefixLen++;
      }
      let suffixLen = 0;
      while (
        suffixLen < minLen - prefixLen &&
        oldText[oldLen - 1 - suffixLen] === newText[newLen - 1 - suffixLen]
      ) {
        suffixLen++;
      }
      const oldEditEnd = oldLen - suffixLen;
      const delta = newLen - oldLen;
      const adjusted: TextStyleSpan[] = [];
      for (const sp of spans) {
        const mapPos = (pos: number, isEnd: boolean): number => {
          if (pos < prefixLen) return pos;
          if (pos === prefixLen) return isEnd && delta > 0 && sp.start < prefixLen ? pos + delta : pos;
          if (pos >= oldEditEnd) return Math.max(0, Math.min(newLen, pos + delta));
          return Math.max(0, Math.min(newLen, prefixLen + (isEnd ? Math.max(0, delta) : 0)));
        };
        const ns = mapPos(sp.start, false);
        const ne = mapPos(sp.end, true);
        if (ne > ns) {
          adjusted.push({ ...sp, start: ns, end: ne });
        }
      }
      return adjusted.length > 0 ? adjusted : undefined;
    };

  return adjustTextSpansOnEdit;
}

export interface createComputeMaxFitFontSizeForBoxCtx {

  [key: string]: any;
}

export function createComputeMaxFitFontSizeForBox(fnCtx: createComputeMaxFitFontSizeForBoxCtx) {
  const {
    getDefaultTextLineHeight,
    getTextFontCss,
    textMeasureCtxRef
  } = fnCtx;

  const computeMaxFitFontSizeForBox = (
      rawText: string,
      fontFamily: TextFontStyle | undefined,
      bold: boolean | undefined,
      boxW: number,
      boxH: number,
      lineHeightOverride?: number
    ): number => {
      if (!textMeasureCtxRef.current) {
        const c = document.createElement('canvas');
        textMeasureCtxRef.current = c.getContext('2d');
      }
      const ctx = textMeasureCtxRef.current;
      const availW = Math.max(20, boxW - 14);
      const availH = Math.max(12, boxH - 4);
      const lh = lineHeightOverride || getDefaultTextLineHeight(fontFamily);
      const sampleText = rawText && rawText.trim().length > 0 ? rawText : 'Αβγ';
      if (!ctx) {
        return Math.max(8, Math.min(96, Math.round(availH / lh)));
      }

      const css = getTextFontCss(fontFamily, bold);
      const stylePrefix =
        css.fontStyle && css.fontStyle !== 'normal' ? `${css.fontStyle} ` : '';
      const weightPrefix = bold ? '700 ' : '500 ';
      const familyStr = String(css.fontFamily || 'sans-serif');
      const paragraphs = sampleText.split(/\r?\n/);

      const fitsAtSize = (sz: number): boolean => {
        ctx.font = `${stylePrefix}${weightPrefix}${sz}px ${familyStr}`;
        const spaceW = ctx.measureText(' ').width * 1.01;
        let totalLines = 0;

        for (const para of paragraphs) {
          const cleanPara = para.replace(/\u200B/g, '');
          const leadingMatch = cleanPara.match(/^[ \t]+/);
          const leadingSpaces = leadingMatch
            ? leadingMatch[0].replace(/\t/g, '    ').length
            : 0;
          const indentW = leadingSpaces * spaceW;
          const words = cleanPara.trim().split(/\s+/).filter(Boolean);
          if (words.length === 0) {
            totalLines += 1;
            continue;
          }
          let lineW = 0;
          let linesInPara = 1;
          for (let wIdx = 0; wIdx < words.length; wIdx++) {
            const word = words[wIdx];
            const wordW = ctx.measureText(word).width * 1.01;
            const reqW = wIdx === 0 ? indentW + wordW : wordW;
            if (reqW > availW) {
              return false;
            }
            if (lineW === 0) {
              lineW = reqW;
            } else if (lineW + spaceW + wordW <= availW) {
              lineW += spaceW + wordW;
            } else {
              linesInPara += 1;
              lineW = wordW;
            }
          }
          totalLines += linesInPara;
        }

        const totalH = totalLines * (sz * lh);
        return totalH <= availH;
      };

      let low = 8;
      let high = 96;
      let best = 8;
      while (low <= high) {
        const mid = (low + high) >> 1;
        if (fitsAtSize(mid)) {
          best = mid;
          low = mid + 1;
        } else {
          high = mid - 1;
        }
      }
      return best;
    };

  return computeMaxFitFontSizeForBox;
}

export interface createMeasureWrappedTextLayoutCtx {

  [key: string]: any;
}

export function createMeasureWrappedTextLayout(fnCtx: createMeasureWrappedTextLayoutCtx) {
  const {
    getDefaultTextLineHeight,
    getTextFontCss,
    textMeasureCtxRef
  } = fnCtx;

  const measureWrappedTextLayout = (
      rawText: string,
      fontFamily: TextFontStyle | undefined,
      bold: boolean | undefined,
      fontSize: number,
      maxBoxW: number,
      lineHeightOverride?: number
    ): { maxLineW: number; totalLines: number; tightW: number; tightH: number } => {
      if (!textMeasureCtxRef.current) {
        const c = document.createElement('canvas');
        textMeasureCtxRef.current = c.getContext('2d');
      }
      const ctx = textMeasureCtxRef.current;
      const availW = Math.max(10, maxBoxW - 12);
      const lh = lineHeightOverride || getDefaultTextLineHeight(fontFamily);
      const sampleText = rawText && rawText.trim().length > 0 ? rawText : 'Αβγ';
      if (!ctx) {
        return {
          maxLineW: availW,
          totalLines: 1,
          tightW: maxBoxW,
          tightH: Math.max(20, Math.ceil(fontSize * lh + 4)),
        };
      }
      const css = getTextFontCss(fontFamily, bold);
      const stylePrefix =
        css.fontStyle && css.fontStyle !== 'normal' ? `${css.fontStyle} ` : '';
      const weightPrefix = bold ? '700 ' : '500 ';
      const familyStr = String(css.fontFamily || 'sans-serif');
      ctx.font = `${stylePrefix}${weightPrefix}${fontSize}px ${familyStr}`;
      const spaceW = ctx.measureText(' ').width * 1.02;
      const paragraphs = sampleText.split(/\r?\n/);
      let totalLines = 0;
      let maxLineW = 0;

      for (const para of paragraphs) {
        const cleanPara = para.replace(/\u200B/g, '');
        const leadingMatch = cleanPara.match(/^[ \t]+/);
        const leadingSpaces = leadingMatch
          ? leadingMatch[0].replace(/\t/g, '    ').length
          : 0;
        const indentW = leadingSpaces * spaceW;
        const words = cleanPara.trim().split(/\s+/).filter(Boolean);
        if (words.length === 0) {
          totalLines += 1;
          continue;
        }
        let lineW = 0;
        let linesInPara = 1;
        for (let wIdx = 0; wIdx < words.length; wIdx++) {
          const word = words[wIdx];
          const wordW = ctx.measureText(word).width * 1.02;
          const firstReqW = wIdx === 0 ? indentW + wordW : wordW;
          if (lineW === 0) {
            lineW = firstReqW;
          } else if (lineW + spaceW + wordW <= availW) {
            lineW += spaceW + wordW;
          } else {
            if (lineW > maxLineW) maxLineW = lineW;
            linesInPara += 1;
            lineW = wordW;
          }
        }
        if (lineW > maxLineW) maxLineW = lineW;
        totalLines += linesInPara;
      }

      return {
        maxLineW,
        totalLines: Math.max(1, totalLines),
        tightW: Math.max(22, Math.ceil(maxLineW + 14)),
        tightH: Math.max(16, Math.ceil(Math.max(1, totalLines) * (fontSize * lh) + 4)),
      };
    };

  return measureWrappedTextLayout;
}

export interface createBakeSoftWrappedLinesForBoxCtx {

  [key: string]: any;
}

export function createBakeSoftWrappedLinesForBox(fnCtx: createBakeSoftWrappedLinesForBoxCtx) {
  const {
    getTextFontCss,
    textMeasureCtxRef
  } = fnCtx;

  const bakeSoftWrappedLinesForBox = (
      rawText: string,
      fontFamily: TextFontStyle | undefined,
      bold: boolean | undefined,
      fontSize: number,
      maxBoxW: number
    ): string => {
      if (!rawText || !rawText.trim()) return rawText;
      if (!textMeasureCtxRef.current) {
        const c = document.createElement('canvas');
        textMeasureCtxRef.current = c.getContext('2d');
      }
      const ctx = textMeasureCtxRef.current;
      if (!ctx) return rawText;
      const availW = Math.max(10, maxBoxW - 12);
      const css = getTextFontCss(fontFamily, bold);
      const stylePrefix =
        css.fontStyle && css.fontStyle !== 'normal' ? `${css.fontStyle} ` : '';
      const weightPrefix = bold ? '700 ' : '500 ';
      const familyStr = String(css.fontFamily || 'sans-serif');
      ctx.font = `${stylePrefix}${weightPrefix}${fontSize}px ${familyStr}`;
      const spaceW = ctx.measureText(' ').width * 1.01;
      const paragraphs = rawText.split(/\r?\n/);
      const outLines: string[] = [];

      for (const para of paragraphs) {
        const leadingMatch = para.match(/^[ \t]+/);
        const leadingWS = leadingMatch ? leadingMatch[0].replace(/\t/g, '    ') : '';
        const words = para.trim().split(/[ \t]+/).filter(Boolean);
        if (words.length === 0) {
          outLines.push('');
          continue;
        }
        let curLine = leadingWS + words[0];
        let lineW =
          leadingWS.length * spaceW +
          ctx.measureText(words[0].replace(/\u200B/g, '')).width * 1.01;
        for (let i = 1; i < words.length; i++) {
          const word = words[i];
          const wordW = ctx.measureText(word.replace(/\u200B/g, '')).width * 1.01;
          if (lineW + spaceW + wordW <= availW) {
            curLine += ' ' + word;
            lineW += spaceW + wordW;
          } else {
            outLines.push(curLine);
            curLine = word;
            lineW = wordW;
          }
        }
        outLines.push(curLine);
      }
      return outLines.join('\n');
    };

  return bakeSoftWrappedLinesForBox;
}

export interface createReleaseActiveTextBoxCtx {
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createReleaseActiveTextBox(fnCtx: createReleaseActiveTextBoxCtx) {
  const {
    draggingTextRef,
    editingTextId,
    isSamePageStateForUndo,
    lastTextCreatedTimeRef,
    pendingCaretSelectionRef,
    selectedTextId,
    setEditingCaretRange,
    setEditingTextId,
    setSelectedTextId,
    setUndoStack,
    textEditUndoRecordedForIdRef,
    undoStackRef,
    updateActivePage
  } = fnCtx;

  const releaseActiveTextBox = () => {
    const activeId = editingTextId || selectedTextId;
    if (!activeId) return false;
    draggingTextRef.current = null;
    pendingCaretSelectionRef.current = null;
    textEditUndoRecordedForIdRef.current = null;
    lastTextCreatedTimeRef.current = 0;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setEditingCaretRange(null);
    setEditingTextId(null);
    setSelectedTextId(null);
    updateActivePage(
      (page) => {
        const origTexts = page.texts || [];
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
          const nextPage = {
            ...page,
            texts: nextTexts,
          };
          const curStack = undoStackRef.current;
          if (
            curStack.length > 0 &&
            isSamePageStateForUndo(curStack[curStack.length - 1], nextPage)
          ) {
            const popped = curStack.slice(0, -1);
            undoStackRef.current = popped;
            setUndoStack(popped);
          }
          return nextPage;
        }
        return page;
      },
      false
    );
    return true;
  };

  return releaseActiveTextBox;
}

export interface createFocusAndPlaceCaretInTextBoxCtx {
  setSelectedLassoTextIds: React.Dispatch<React.SetStateAction<string[]>>;
  [key: string]: any;
}

export function createFocusAndPlaceCaretInTextBox(fnCtx: createFocusAndPlaceCaretInTextBoxCtx) {
  const {
    activeTextRangeRef,
    lastProgrammaticSelectionTimeRef,
    pendingCaretSelectionRef,
    setActiveTextRange,
    setEditingCaretRange,
    setEditingTextId,
    setSelectedLassoTextIds,
    setSelectedTextId
  } = fnCtx;

  const focusAndPlaceCaretInTextBox = (txtId: string, start: number, end: number = start) => {
      const s = Math.max(0, start);
      const e = Math.max(s, end);
      const nextRng = { textId: txtId, start: s, end: e };
      pendingCaretSelectionRef.current = nextRng;
      lastProgrammaticSelectionTimeRef.current = performance.now();
      setEditingCaretRange(nextRng);
      if (e > s) {
        activeTextRangeRef.current = nextRng;
        setActiveTextRange(nextRng);
      } else {
        activeTextRangeRef.current = null;
        setActiveTextRange(null);
      }
      setSelectedLassoTextIds([]);
      setSelectedTextId(txtId);
      setEditingTextId(txtId);

      const applyToDom = () => {
        const ta = document.querySelector(
          `[data-text-id="${txtId}"] textarea`
        ) as HTMLTextAreaElement | null;
        if (!ta) return;
        const maxLen = ta.value.length;
        const clampedS = Math.max(0, Math.min(maxLen, s));
        const clampedE = Math.max(clampedS, Math.min(maxLen, e));
        if (document.activeElement !== ta) {
          try {
            ta.focus({ preventScroll: true });
          } catch {
            ta.focus();
          }
        }
        try {
          ta.setSelectionRange(clampedS, clampedE);
        } catch {
          // ignore
        }
      };

      applyToDom();
      window.requestAnimationFrame(() => {
        applyToDom();
      });
      window.setTimeout(() => {
        if (
          pendingCaretSelectionRef.current &&
          pendingCaretSelectionRef.current.textId === txtId
        ) {
          applyToDom();
        }
      }, 60);
    };

  return focusAndPlaceCaretInTextBox;
}

export interface createFinishTextDragCtx {
  activeNotebook: Notebook;
  activePage: NotePage;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createFinishTextDrag(fnCtx: createFinishTextDragCtx) {
  const {
    activeNotebook,
    activePage,
    draggingTextRef,
    focusAndPlaceCaretInTextBox,
    getTextCaretAndWordAtPoint,
    lastTextTapRef,
    measureWrappedTextLayout,
    textSmartAlignBridgeRef,
    updateActivePage
  } = fnCtx;

  const finishTextDrag = () => {
    const d = draggingTextRef.current;
    if (!d) return;
    const didMove = d.moved;
    const targetId = d.id;
    const targetPageIdx = d.pageIdx;
    const tapX = d.lastClientX ?? d.startClientX;
    const tapY = d.lastClientY ?? d.startClientY;
    const resizeHandle = d.resizeHandle;
    const hadResizeOrDragBar = Boolean(resizeHandle || d.startedOnDragBar);
    draggingTextRef.current = null;
    if (didMove) {
      textSmartAlignBridgeRef.current?.clearActiveOverlay();
    }
    if (didMove && (resizeHandle === 'e' || resizeHandle === 'w')) {
      updateActivePage(
        (page) => ({
          ...page,
          texts: (page.texts || []).map((t) => {
            if (t.id !== targetId || t.isMath || !t.boxWidth) return t;
            const explicitLines = Math.max(1, (t.text || '').split(/\r?\n/).length);
            const unwrapped = measureWrappedTextLayout(
              t.text,
              t.fontFamily,
              t.bold,
              t.fontSize,
              99999,
              t.lineHeight
            );
            const wrapped = measureWrappedTextLayout(
              t.text,
              t.fontFamily,
              t.bold,
              t.fontSize,
              t.boxWidth,
              t.lineHeight
            );
            if (t.boxWidth >= unwrapped.tightW - 2 && wrapped.totalLines <= explicitLines) {
              return { ...t, boxWidth: undefined, boxHeight: undefined };
            }
            const snugW = Math.max(22, Math.min(t.boxWidth, wrapped.tightW));
            return { ...t, boxWidth: snugW, boxHeight: undefined };
          }),
        }),
        false
      );
      return;
    }
    if (didMove && !resizeHandle && fnCtx.notebooksRef && fnCtx.setNotebooks) {
      const crossTarget = detectCrossPageDropTarget(tapX, tapY, targetPageIdx);
      if (crossTarget) {
        transferCanvasObjectsAcrossPages({
          activeNotebookId: activeNotebook.id,
          sourcePageIdx: targetPageIdx,
          target: crossTarget,
          strokeIds: [],
          imageIds: [],
          textIds: [targetId],
          getStrokeBounds: fnCtx.getStrokeBounds,
          notebooksRef: fnCtx.notebooksRef,
          setNotebooks: fnCtx.setNotebooks,
          activeDrawingPageIndexRef: fnCtx.activeDrawingPageIndexRef,
          setActivePageIndex: fnCtx.setActivePageIndex,
          userEditedInSessionRef: fnCtx.userEditedInSessionRef,
          setIsDirty: fnCtx.setIsDirty,
          pushUndoSnapshot: fnCtx.pushUndoSnapshot,
          clonePageFast: fnCtx.clonePageFast,
          showToast: fnCtx.showToast,
        });
        return;
      }
    }
    if (!didMove && !hadResizeOrDragBar) {
      const targetPageObj = activeNotebook.pages[targetPageIdx] || activePage;
      const txtObj = (targetPageObj.texts || []).find((t) => t.id === targetId);
      const rawText = txtObj?.text || '';
      const now = performance.now();
      const prevTap = lastTextTapRef.current;
      const isDoubleTap = Boolean(
        prevTap &&
          prevTap.textId === targetId &&
          now - prevTap.time < 480 &&
          Math.hypot(tapX - prevTap.clientX, tapY - prevTap.clientY) <= 34
      );
      const { caretIndex, wordStart, wordEnd } = getTextCaretAndWordAtPoint(
        targetId,
        rawText,
        tapX,
        tapY
      );
      if (isDoubleTap && wordEnd > wordStart) {
        lastTextTapRef.current = null;
        focusAndPlaceCaretInTextBox(targetId, wordStart, wordEnd);
      } else {
        lastTextTapRef.current = {
          textId: targetId,
          time: now,
          clientX: tapX,
          clientY: tapY,
        };
        focusAndPlaceCaretInTextBox(targetId, caretIndex, caretIndex);
      }
    }
  };

  return finishTextDrag;
}

export interface createHandleInsertPowerCaretInTextCtx {
  activePage: NotePage;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createHandleInsertPowerCaretInText(fnCtx: createHandleInsertPowerCaretInTextCtx) {
  const {
    activeLayerId,
    activePage,
    editingTextId,
    selectedTextId,
    setEditingTextId,
    setSelectedTextId,
    strokeColor,
    textBold,
    textFontFamily,
    textFontSize,
    textShadow,
    updateActivePage
  } = fnCtx;

  const handleInsertPowerCaretInText = (targetTxtId?: string) => {
      const txtId = targetTxtId || editingTextId || selectedTextId;
      const txtObj = (activePage.texts || []).find((t) => t.id === txtId);
      if (!txtObj) {
        // Create a new text box in edit mode with '^' ready or empty
        const pW = getPageLogicalWidth(activePage);
        const pH = getPageLogicalHeight(activePage);
        const newTxt: TextObject = {
          id: `txt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          x: Math.round(pW * 0.25),
          y: Math.round(Math.min(pH * 0.25, 220)),
          text: '^',
          color: strokeColor,
          fontSize: textFontSize,
          bold: textBold,
        shadow: textShadow,
          fontFamily: textFontFamily,
          layerId: activeLayerId,
        };
        updateActivePage((page) => ({ ...page, texts: [...(page.texts || []), newTxt] }));
        setSelectedTextId(newTxt.id);
        setEditingTextId(newTxt.id);
        return;
      }

      const domBox = document.querySelector(`[data-text-id="${txtObj.id}"]`);
      const textarea = domBox?.querySelector('textarea') as HTMLTextAreaElement | null;
      const curText = txtObj.text || '';
      let nextText = `${curText}^`;
      let nextCursorPos = nextText.length;

      if (textarea) {
        const start = textarea.selectionStart ?? curText.length;
        const end = textarea.selectionEnd ?? curText.length;
        nextText = `${curText.slice(0, start)}^${curText.slice(end)}`;
        nextCursorPos = start + 1;
      }

      updateActivePage((page) => ({
        ...page,
        texts: (page.texts || []).map((t) => (t.id === txtObj.id ? { ...t, text: nextText } : t)),
      }));
      setSelectedTextId(txtObj.id);
      setEditingTextId(txtObj.id);

      window.requestAnimationFrame(() => {
        const updatedBox = document.querySelector(`[data-text-id="${txtObj.id}"]`);
        const ta = updatedBox?.querySelector('textarea') as HTMLTextAreaElement | null;
        if (ta) {
          ta.focus();
          try {
            ta.setSelectionRange(nextCursorPos, nextCursorPos);
          } catch {
            // ignore
          }
        }
      });
    };

  return handleInsertPowerCaretInText;
}

export interface createHandleInsertSubscriptInTextCtx {
  activePage: NotePage;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createHandleInsertSubscriptInText(fnCtx: createHandleInsertSubscriptInTextCtx) {
  const {
    activeLayerId,
    activePage,
    editingTextId,
    selectedTextId,
    setEditingTextId,
    setSelectedTextId,
    strokeColor,
    textBold,
    textFontFamily,
    textFontSize,
    textShadow,
    updateActivePage
  } = fnCtx;

  const handleInsertSubscriptInText = (targetTxtId?: string) => {
      const txtId = targetTxtId || editingTextId || selectedTextId;
      const txtObj = (activePage.texts || []).find((t) => t.id === txtId);
      if (!txtObj) {
        const pW = getPageLogicalWidth(activePage);
        const pH = getPageLogicalHeight(activePage);
        const newTxt: TextObject = {
          id: `txt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          x: Math.round(pW * 0.25),
          y: Math.round(Math.min(pH * 0.25, 220)),
          text: 'y_1',
          color: strokeColor,
          fontSize: textFontSize,
          bold: textBold,
        shadow: textShadow,
          fontFamily: textFontFamily,
          layerId: activeLayerId,
        };
        updateActivePage((page) => ({ ...page, texts: [...(page.texts || []), newTxt] }));
        setSelectedTextId(newTxt.id);
        setEditingTextId(newTxt.id);
        return;
      }

      const domBox = document.querySelector(`[data-text-id="${txtObj.id}"]`);
      const textarea = domBox?.querySelector('textarea') as HTMLTextAreaElement | null;
      const curText = txtObj.text || '';
      let nextText = `${curText}_`;
      let nextCursorPos = nextText.length;

      if (textarea) {
        const start = textarea.selectionStart ?? curText.length;
        const end = textarea.selectionEnd ?? curText.length;
        nextText = `${curText.slice(0, start)}_${curText.slice(end)}`;
        nextCursorPos = start + 1;
      }

      updateActivePage((page) => ({
        ...page,
        texts: (page.texts || []).map((t) => (t.id === txtObj.id ? { ...t, text: nextText } : t)),
      }));
      setSelectedTextId(txtObj.id);
      setEditingTextId(txtObj.id);

      window.requestAnimationFrame(() => {
        const updatedBox = document.querySelector(`[data-text-id="${txtObj.id}"]`);
        const ta = updatedBox?.querySelector('textarea') as HTMLTextAreaElement | null;
        if (ta) {
          ta.focus();
          try {
            ta.setSelectionRange(nextCursorPos, nextCursorPos);
          } catch {
            // ignore
          }
        }
      });
    };

  return handleInsertSubscriptInText;
}

export interface createHandleConvertTextToMathCtx {
  activePage: NotePage;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createHandleConvertTextToMath(fnCtx: createHandleConvertTextToMathCtx) {
  const {
    activePage,
    editingTextId,
    selectedTextId,
    setEditingTextId,
    setSelectedTextId,
    showToast,
    updateActivePage
  } = fnCtx;

  const handleConvertTextToMath = (targetTxtId?: string) => {
      const txtId = targetTxtId || editingTextId || selectedTextId;
      const txtObj = (activePage.texts || []).find((t) => t.id === txtId);
      if (!txtObj) {
        showToast('ℹ️ Γράψε πρώτα μια εξίσωση στο πλαίσιο κειμένου (π.χ. (x^2)/9 + y^3 = 1/8) και πάτησε Text2Math!');
        return;
      }
      const rawPlain = (txtObj.text || '').trim();
      if (!rawPlain) {
        showToast('ℹ️ Το πλαίσιο κειμένου είναι κενό — γράψε π.χ. (x^2)/9 + y^3 = 1/8!');
        return;
      }

      const wasEditing = editingTextId === txtObj.id;
      if (txtObj.isMath && !wasEditing) {
        // Toggle back to plain text view if already in rendered Math mode and not editing
        updateActivePage((page) => ({
          ...page,
          texts: (page.texts || []).map((t) =>
            t.id === txtObj.id ? { ...t, isMath: false, latex: undefined } : t
          ),
        }));
        showToast('🔤 Επιστροφή σε απλή μορφή κειμένου.');
        return;
      }

      const convertedLatex = convertPlainTextToMathLatex(rawPlain);
      updateActivePage((page) => ({
        ...page,
        texts: (page.texts || []).map((t) =>
          t.id === txtObj.id
            ? {
                ...t,
                text: rawPlain,
                latex: convertedLatex,
                isMath: true,
                boxWidth: undefined,
                boxHeight: undefined,
              }
            : t
        ),
      }));
      setSelectedTextId(txtObj.id);
      setEditingTextId(null);
      showToast('∑ Text2Math: Μετατράπηκε σε μαθηματική εξίσωση! (Κάνε διπλό κλικ ή πάτησε ✏️ για Edit στην αρχική μορφή)');
    };

  return handleConvertTextToMath;
}

export interface createHandleCreate3DMoleculeFromTextBoxCtx {
  activePage: NotePage;
  getValidAtomSims: (page: NotePage) => AtomSimConfig[];
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createHandleCreate3DMoleculeFromTextBox(fnCtx: createHandleCreate3DMoleculeFromTextBoxCtx) {
  const {
    activePage,
    editingTextId,
    getNextDefaultAtomSimName,
    getValidAtomSims,
    selectedTextId,
    setEditingTextId,
    setSelectedTextId,
    showToast,
    updateActivePage
  } = fnCtx;

  const handleCreate3DMoleculeFromTextBox = (targetTxtId?: string) => {
      const txtId = targetTxtId || selectedTextId || editingTextId;
      if (!txtId) return;
      const targetTxt = (activePage.texts || []).find((t) => t.id === txtId);
      if (!targetTxt || !targetTxt.text.trim()) return;

      const rawUserStr = targetTxt.chemRawInput || targetTxt.text.trim();
      const cleanFormula = normalizeHandwrittenCompoundFormula(rawUserStr) || 'H2O';
      const mol3D = get3DMoleculeModel(cleanFormula, undefined, cleanFormula);

      const ts = Date.now();
      const newSimId = `asim-${ts}-${Math.random().toString(36).slice(2, 6)}`;
      const pW = getPageLogicalWidth(activePage);
      const pH = getPageLogicalHeight(activePage);
      const boxX = Math.max(16, Math.min(pW - 456, Math.round(targetTxt.x)));
      const boxY = Math.max(24, Math.min(pH - 240, Math.round(targetTxt.y + 44)));
      const builtCompound = buildAtomNodesAndBondsForTerm(cleanFormula, boxX + 220, boxY + 110);

      const newAtomSim: AtomSimConfig = {
        id: newSimId,
        name: getNextDefaultAtomSimName(activePage),
        atoms: builtCompound.atoms,
        selectedAtomId: undefined,
        bonds: builtCompound.bonds,
        shellDisplayMode: 'auto',
        isRotating: false,
        showReactionEquation: false,
        reactionEquationText: mol3D.formula,
        userRawReactionText: rawUserStr,
        activeReactionTerm: cleanFormula,
        reactionArrowStep: 2,
        showAtomsBelowReaction: false,
        show3DMolecule: true,
        showChargeCloud: true,
        selected3DMolId: cleanFormula,
        mol3DBoxX: boxX,
        mol3DBoxY: boxY,
      };

      updateActivePage((page) => {
        const curValid = getValidAtomSims(page);
        return {
          ...page,
          atomSims: [...curValid, newAtomSim],
          activeAtomSimId: newSimId,
        };
      });

      setEditingTextId(null);
      setSelectedTextId(null);
      showToast(`🧊 3D.OCR: Δημιουργήθηκε το 3D Μόριο «${mol3D.nameEl}» (${mol3D.polarityLabel})! Σύρε το πλαίσιο ελεύθερα.`);
    };

  return handleCreate3DMoleculeFromTextBox;
}
