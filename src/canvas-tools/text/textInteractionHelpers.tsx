import React from "react";
import { TextObject } from "../../types/note";
import type { AtomSimConfig, NotePage, Notebook } from "../../types/note";
import { renderSvgAtomReactionsPreview } from "./renderSvgAtomReactionsPreview";

export interface createRenderSvgPageTextsPreviewCtx {

  [key: string]: any;
}

export function createRenderSvgPageTextsPreview(fnCtx: createRenderSvgPageTextsPreviewCtx) {
  const {
    getDefaultTextLineHeight,
    getTextFontCss,
    textMeasureCtxRef
  } = fnCtx;

  const renderSvgPageTextsPreview = (
    texts: TextObject[] | undefined,
    pW: number,
    pH: number,
    atomSims?: AtomSimConfig[]
  ) => {
    const hasTexts = Boolean(texts && texts.length > 0);
    const reactionNodes = renderSvgAtomReactionsPreview(atomSims);
    if (!hasTexts && !reactionNodes) return null;
    if (!hasTexts) return <>{reactionNodes}</>;
    if (!textMeasureCtxRef.current && typeof document !== 'undefined') {
      const c = document.createElement('canvas');
      textMeasureCtxRef.current = c.getContext('2d');
    }
    const ctx = textMeasureCtxRef.current;
    const tokenRegex =
      /(\^(?:\([^)]+\)|\{[^}]+\}|[+-]?[A-Za-zΑ-Ωα-ω0-9.,+-]+)|_(?:\([^)]+\)|\{[^}]+\}|(?!(?:αν|Αν|ΑΝ|επανάληψης|επαναληψης|ότου|οτου|βήμα|βημα|επιλογών|επιλογων|προγράμματος|προγραμματος|συνάρτησης|συναρτησης|διαδικασίας|διαδικασιας)(?=$|[^A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ]))[+-]?(?:[0-9.,+-]+|[A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ]+(?![A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰ_]))))/g;

    const stripSubSupSyntax = (s: string) =>
      s.replace(tokenRegex, (m) => {
        let inner = m.slice(1);
        if (
          (inner.startsWith('(') && inner.endsWith(')')) ||
          (inner.startsWith('{') && inner.endsWith('}'))
        ) {
          inner = inner.slice(1, -1);
        }
        return inner;
      });

    const textNodes = texts!.map((tx) => {
      const fontCss = getTextFontCss(tx.fontFamily, tx.bold);
      const fSize = tx.fontSize || 20;
      const lineStep = fSize * (tx.lineHeight || getDefaultTextLineHeight(tx.fontFamily));
      const rawTxt = ((tx.isMath ? tx.latex || tx.text : tx.text || tx.latex) || '')
        .replace(/\u200B/g, '')
        .replace(/\\(?:displaystyle|textstyle|Left|Right|left|right)(?![A-Za-z])/g, '')
        .replace(/\\(?:text|mathrm|mathbf|mathit|operatorname)\{([^}]*)\}/g, '$1')
        .replace(/\\vec\{([^}]*)\}/g, '$1\u20D7')
        .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '($1)/($2)')
        .replace(/\\sqrt\{([^}]+)\}/g, '√($1)')
        .replace(/\\,/g, '\u2009')
        .replace(/\\;|\\:/g, ' ')
        .replace(/\\!/g, '')
        .replace(/\\qquad(?![A-Za-z])/g, '    ')
        .replace(/\\quad(?![A-Za-z])/g, '  ')
        .replace(/\\(?:Rightarrow|implies)(?![A-Za-z])/g, '⇒')
        .replace(/\\(?:Leftrightarrow|iff)(?![A-Za-z])/g, '⇔')
        .replace(/\\(?:rightarrow|to)(?![A-Za-z])/g, '→')
        .replace(/\\leftarrow(?![A-Za-z])/g, '←')
        .replace(/\\(?:geq|ge)(?![A-Za-z])/g, '≥')
        .replace(/\\(?:leq|le)(?![A-Za-z])/g, '≤')
        .replace(/\\(?:neq|ne)(?![A-Za-z])/g, '≠')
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
        .replace(/\\infty(?![A-Za-z])/g, '∞')
        .replace(/\\(?:varepsilon|epsilon)(?![A-Za-z])/g, 'ε')
        .replace(/\\lambda(?![A-Za-z])/g, 'λ')
        .replace(/\\Delta(?![A-Za-z])/g, 'Δ')
        .replace(/\\delta(?![A-Za-z])/g, 'δ')
        .replace(/\\omega(?![A-Za-z])/g, 'ω')
        .replace(/\\Omega(?![A-Za-z])/g, 'Ω')
        .replace(/\\pi(?![A-Za-z])/g, 'π')
        .replace(/\\alpha(?![A-Za-z])/g, 'α')
        .replace(/\\beta(?![A-Za-z])/g, 'β')
        .replace(/\\gamma(?![A-Za-z])/g, 'γ')
        .replace(/\\theta(?![A-Za-z])/g, 'θ')
        .replace(/\\mu(?![A-Za-z])/g, 'μ')
        .replace(/\\cdot(?![A-Za-z])/g, '·')
        .replace(/\\times(?![A-Za-z])/g, '×')
        .replace(/\\div(?![A-Za-z])/g, '÷');

      const maxBoxW =
        !tx.isMath && tx.boxWidth
          ? Math.min(tx.boxWidth, Math.max(48, pW - tx.x))
          : Math.max(48, pW - tx.x);
      const availW = Math.max(24, maxBoxW - 12);

      const isBoldActive =
        Boolean(tx.bold) || fontCss.fontWeight === 700 || fontCss.fontWeight === 800;
      const rawStyle = String(fontCss.fontStyle || 'normal');
      const svgFontStyle = rawStyle.startsWith('oblique') ? 'italic' : rawStyle;
      const svgFontFamily = String(fontCss.fontFamily || 'sans-serif');

      let measureWordWidth = (w: string): number => stripSubSupSyntax(w).length * (fSize * 0.54);
      let spaceW = fSize * 0.28;
      if (ctx) {
        const safeCanvasStyle = svgFontStyle !== 'normal' ? `${svgFontStyle} ` : '';
        const weightStr = isBoldActive ? '700 ' : '500 ';
        ctx.font = `${safeCanvasStyle}${weightStr}${fSize}px ${svgFontFamily}`;
        const safetyMul = isBoldActive ? 1.045 : 1.025;
        spaceW = ctx.measureText(' ').width * safetyMul;
        measureWordWidth = (w: string) => {
          const cleanW = tx.isMath ? w.replace(/[{}]/g, '') : stripSubSupSyntax(w);
          return ctx.measureText(cleanW).width * safetyMul;
        };
      }

      const wrappedLines: string[] = [];
      for (const rawLine of rawTxt.split(/\r?\n/)) {
        const leadingSpaceMatch = rawLine.match(/^[ \t]+/);
        const leadingSpaces = leadingSpaceMatch
          ? leadingSpaceMatch[0].replace(/\t/g, '    ').length
          : 0;
        const leadNbsp = '\u00A0'.repeat(leadingSpaces);
        const trimmed = rawLine.trim();
        if (!trimmed) {
          wrappedLines.push('');
          continue;
        }
        if (tx.isMath && !tx.boxWidth) {
          wrappedLines.push(leadNbsp + trimmed);
          continue;
        }
        const words = trimmed.split(/\s+/);
        let curLine = leadNbsp + words[0];
        let curW = leadingSpaces * spaceW + measureWordWidth(words[0]);
        for (let wIdx = 1; wIdx < words.length; wIdx++) {
          const word = words[wIdx];
          const wordW = measureWordWidth(word);
          if (curW + spaceW + wordW <= availW) {
            curLine += ' ' + word;
            curW += spaceW + wordW;
          } else {
            wrappedLines.push(curLine);
            curLine = word;
            curW = wordW;
          }
        }
        wrappedLines.push(curLine);
      }

      const textAnchor =
        tx.textAlign === 'center' && tx.boxWidth
          ? 'middle'
          : tx.textAlign === 'right' && tx.boxWidth
          ? 'end'
          : 'start';
      const anchorX =
        tx.textAlign === 'center' && tx.boxWidth
          ? tx.x + tx.boxWidth / 2
          : tx.textAlign === 'right' && tx.boxWidth
          ? tx.x + tx.boxWidth - 6
          : tx.x + 6;

      return (
        <text
          key={tx.id}
          x={anchorX}
          y={tx.y + 2 + fSize * 0.92}
          fill={tx.color}
          fontSize={fSize}
          fontFamily={svgFontFamily}
          fontStyle={svgFontStyle}
          fontWeight={isBoldActive ? 700 : 500}
          stroke={isBoldActive ? tx.color : undefined}
          strokeWidth={isBoldActive ? 0.45 : undefined}
          filter={tx.shadow ? 'drop-shadow(1.1px 1.5px 1.8px rgba(15,23,42,0.48))' : undefined}
          paintOrder="stroke fill"
          textAnchor={textAnchor}
        >
          {wrappedLines.slice(0, 42).map((line, lIdx) => {
            const lineY = tx.y + 2 + fSize * 0.92 + lIdx * lineStep;
            if (lineY - fSize > pH) return null;
            const parts = line.split(tokenRegex);
            let isFirstSeg = true;
            return (
              <React.Fragment key={lIdx}>
                {parts.map((part, pIdx) => {
                  if (!part) return null;
                  const xAttr = isFirstSeg ? anchorX : undefined;
                  isFirstSeg = false;
                  if (part.startsWith('^') && part.length > 1) {
                    let inner = part.slice(1);
                    if (
                      (inner.startsWith('(') && inner.endsWith(')')) ||
                      (inner.startsWith('{') && inner.endsWith('}'))
                    ) {
                      inner = inner.slice(1, -1);
                    }
                    return (
                      <tspan
                        key={pIdx}
                        x={xAttr}
                        y={lineY - fSize * 0.34}
                        fontSize={fSize * 0.72}
                      >
                        {inner}
                      </tspan>
                    );
                  }
                  if (part.startsWith('_') && part.length > 1) {
                    let inner = part.slice(1);
                    if (
                      (inner.startsWith('(') && inner.endsWith(')')) ||
                      (inner.startsWith('{') && inner.endsWith('}'))
                    ) {
                      inner = inner.slice(1, -1);
                    }
                    return (
                      <tspan
                        key={pIdx}
                        x={xAttr}
                        y={lineY + fSize * 0.22}
                        fontSize={fSize * 0.72}
                      >
                        {inner}
                      </tspan>
                    );
                  }
                  return (
                    <tspan key={pIdx} x={xAttr} y={lineY}>
                      {part.replace(/[{}]/g, '')}
                    </tspan>
                  );
                })}
              </React.Fragment>
            );
          })}
        </text>
      );
    });

    if (!reactionNodes) return textNodes;
    return (
      <>
        {textNodes}
        {reactionNodes}
      </>
    );
  };

  return renderSvgPageTextsPreview;
}

export interface createApplyTextDragMoveCtx {
  activeNotebook: Notebook;
  activePage: NotePage;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createApplyTextDragMove(fnCtx: createApplyTextDragMoveCtx) {
  const {
    activeNotebook,
    activePage,
    activePageIndex,
    adjustTextSpansOnEdit,
    bakeSoftWrappedLinesForBox,
    draggingTextRef,
    getDefaultTextLineHeight,
    measureWrappedTextLayout,
    pinchStateRef,
    pushUndoSnapshot,
    reflowTextForResponsiveBox,
    setTextFontSize,
    textSmartAlignBridgeRef,
    updateActivePage,
    zoomRef
  } = fnCtx;

  const applyTextDragMove = (clientX: number, clientY: number) => {
      if (pinchStateRef.current?.active) {
        draggingTextRef.current = null;
        return;
      }
      const d = draggingTextRef.current;
      if (!d) return;
      if (
        d.lastClientX !== undefined &&
        d.lastClientY !== undefined &&
        Math.abs(clientX - d.lastClientX) < 0.2 &&
        Math.abs(clientY - d.lastClientY) < 0.2
      ) {
        return;
      }
      d.lastClientX = clientX;
      d.lastClientY = clientY;

      const pW = d.pW || 920;
      const pH = d.pH || 1260;
      const dx = (clientX - d.startClientX) / zoomRef.current;
      const dy = (clientY - d.startClientY) / zoomRef.current;

      if (d.resizeHandle) {
        if (!d.moved && Math.hypot(clientX - d.startClientX, clientY - d.startClientY) > 3) {
          d.moved = true;
          pushUndoSnapshot(activeNotebook.pages[d.pageIdx] || activePage);
        }
        if (!d.moved) return;
        const origW = d.origW || 180;
        const origH = d.origH || 48;
        let nextX = d.origX;
        let nextY = d.origY;
        let nextW = origW;
        let nextH = origH;

        if (d.resizeHandle.includes('e')) {
          nextW = Math.max(22, Math.round(origW + dx));
        }
        if (d.resizeHandle.includes('w')) {
          const clampedDx = Math.min(origW - 22, dx);
          nextX = Math.round(d.origX + clampedDx);
          nextW = Math.max(22, Math.round(origW - clampedDx));
        }
        if (d.resizeHandle.includes('s')) {
          nextH = Math.max(14, Math.round(origH + dy));
        }
        if (d.resizeHandle.includes('n')) {
          const clampedDy = Math.min(origH - 14, dy);
          nextY = Math.round(d.origY + clampedDy);
          nextH = Math.max(14, Math.round(origH - clampedDy));
        }

        let nextAutoFs: number | null = null;
        updateActivePage(
          (page) => ({
            ...page,
            texts: (page.texts || []).map((t) => {
              if (t.id !== d.id) return t;
              if (t.isMath) {
                const hasHoriz = Boolean(d.resizeHandle && (d.resizeHandle.includes('e') || d.resizeHandle.includes('w')));
                const hasVert = Boolean(d.resizeHandle && (d.resizeHandle.includes('n') || d.resizeHandle.includes('s')));
                const wRatio = nextW / Math.max(48, origW);
                const hRatio = nextH / Math.max(24, origH);
                const ratio =
                  hasHoriz && hasVert
                    ? (wRatio + hRatio) / 2
                    : hasVert
                    ? hRatio
                    : wRatio;
                const baseFs = d.origFontSize || t.fontSize || 22;
                const mathFs = Math.max(10, Math.min(180, Math.round(baseFs * ratio)));
                nextAutoFs = mathFs;
                return {
                  ...t,
                  x: nextX,
                  y: nextY,
                  boxWidth: undefined,
                  boxHeight: undefined,
                  fontSize: mathFs,
                };
              }

              const rHandle = d.resizeHandle || '';
              const isCorner =
                rHandle === 'nw' ||
                rHandle === 'ne' ||
                rHandle === 'sw' ||
                rHandle === 'se';
              const isPureVert = rHandle === 'n' || rHandle === 's';
              const isPureHoriz = rHandle === 'e' || rHandle === 'w';

              // 1) DIAGONAL CORNERS (nw, ne, sw, se): Pure proportional fontSize scaling with lines 100% locked!
              if (isCorner) {
                const baseFs = d.origFontSize || t.fontSize || 20;
                if (d.lockedCornerText === undefined) {
                  const explicitLines = (t.text || '').split(/\r?\n/).length;
                  const curWrap = t.boxWidth
                    ? measureWrappedTextLayout(
                        t.text,
                        t.fontFamily,
                        t.bold,
                        baseFs,
                        t.boxWidth,
                        t.lineHeight
                      )
                    : null;
                  d.lockedCornerText =
                    curWrap && curWrap.totalLines > explicitLines
                      ? bakeSoftWrappedLinesForBox(
                          t.text,
                          t.fontFamily,
                          t.bold,
                          baseFs,
                          origW
                        )
                      : t.text;
                  d.origSpans = t.spans ? t.spans.map((sp) => ({ ...sp })) : undefined;
                }
                const sxSign = rHandle.includes('w') ? -1 : 1;
                const sySign = rHandle.includes('n') ? -1 : 1;
                const denom = Math.max(260, origW * origW + origH * origH);
                const rawScale = 1 + (sxSign * dx * origW + sySign * dy * origH) / denom;
                const autoFs = Math.max(6, Math.min(180, Math.round(baseFs * Math.max(0.12, rawScale))));
                const actualRatio = autoFs / Math.max(6, baseFs);
                nextAutoFs = autoFs;
                const lockedText = d.lockedCornerText ?? t.text;
                const finalX = rHandle.includes('w')
                  ? Math.round(d.origX + origW * (1 - actualRatio))
                  : d.origX;
                const finalY = rHandle.includes('n')
                  ? Math.round(d.origY + origH * (1 - actualRatio))
                  : d.origY;
                const adjustedSpans = adjustTextSpansOnEdit(
                  t.text || '',
                  lockedText,
                  d.origSpans || t.spans
                );
                const scaledSpans = adjustedSpans
                  ? adjustedSpans.map((sp: any) =>
                      sp.fontSize !== undefined
                        ? {
                            ...sp,
                            fontSize: Math.max(6, Math.min(180, Math.round(sp.fontSize * actualRatio))),
                          }
                        : sp
                    )
                  : undefined;
                return {
                  ...t,
                  text: lockedText,
                  x: finalX,
                  y: finalY,
                  boxWidth: undefined,
                  boxHeight: undefined,
                  fontSize: autoFs,
                  spans: scaledSpans,
                };
              }

              // 2) SIDE PILLS (e, w): Pure column width & word-wrap reflow (fontSize stays constant, Shift+Enter preserved!)
              if (isPureHoriz) {
                const visibleGlyphCount = (t.text || '').replace(/[\s\u200B]+/g, '').length;
                if (visibleGlyphCount <= 1 && !(t.text || '').includes('\n')) {
                  const baseFs = d.origFontSize || t.fontSize || 20;
                  if (d.origSpans === undefined) {
                    d.origSpans = t.spans ? t.spans.map((sp) => ({ ...sp })) : undefined;
                  }
                  const wRatio = nextW / Math.max(16, origW);
                  const autoFs = Math.max(6, Math.min(180, Math.round(baseFs * wRatio)));
                  const actualRatio = autoFs / Math.max(6, baseFs);
                  nextAutoFs = autoFs;
                  const finalX =
                    rHandle === 'w'
                      ? Math.round(d.origX + origW * (1 - actualRatio))
                      : d.origX;
                  const scaledSpans = d.origSpans
                    ? d.origSpans.map((sp: any) =>
                        sp.fontSize !== undefined
                          ? {
                              ...sp,
                              fontSize: Math.max(6, Math.min(180, Math.round(sp.fontSize * actualRatio))),
                            }
                          : sp
                      )
                    : t.spans;
                  return {
                    ...t,
                    x: finalX,
                    boxWidth: undefined,
                    boxHeight: undefined,
                    fontSize: autoFs,
                    spans: scaledSpans,
                  };
                }
                const reflowedText = reflowTextForResponsiveBox(t.text);
                const unwrapped = measureWrappedTextLayout(
                  reflowedText,
                  t.fontFamily,
                  t.bold,
                  t.fontSize,
                  99999,
                  t.lineHeight
                );
                const targetW =
                  rHandle === 'w'
                    ? Math.max(22, Math.min(Math.max(origW, unwrapped.tightW), Math.round(origW - dx)))
                    : Math.max(22, Math.round(origW + dx));
                const finalX =
                  rHandle === 'w'
                    ? Math.round(d.origX + (origW - targetW))
                    : d.origX;
                return {
                  ...t,
                  text: reflowedText,
                  x: finalX,
                  boxWidth: targetW,
                  boxHeight: undefined,
                  spans: adjustTextSpansOnEdit(t.text || '', reflowedText, t.spans),
                };
              }

              // 3) TOP / BOTTOM PILLS (n, s): Adjust line spacing (lineHeight) on 2+ lines, or vertical fontSize on 1 line!
              if (isPureVert) {
                const baseFs = d.origFontSize || t.fontSize || 20;
                if (d.origVisualLines === undefined) {
                  const curLh = t.lineHeight || getDefaultTextLineHeight(t.fontFamily);
                  const canWrapMultiLine =
                    (t.text || '').includes('\n') ||
                    (Boolean(t.boxWidth) && (t.text || '').replace(/[\s\u200B]+/g, '').length > 1);
                  const measuredVis = t.boxWidth
                    ? measureWrappedTextLayout(
                        t.text,
                        t.fontFamily,
                        t.bold,
                        baseFs,
                        t.boxWidth,
                        curLh
                      ).totalLines
                    : Math.max(1, (t.text || '').split(/\r?\n/).length);
                  const domEstLines = canWrapMultiLine
                    ? Math.max(1, Math.round((origH - 4) / Math.max(8, baseFs * curLh)))
                    : 1;
                  d.origVisualLines = Math.max(measuredVis, domEstLines);
                  d.origLineHeight = curLh;
                }
                const visLines = d.origVisualLines || 1;
                if (visLines >= 2) {
                  const rawLh = (nextH - 4) / Math.max(8, visLines * baseFs);
                  const nextLh = Math.max(0.88, Math.min(2.6, Number(rawLh.toFixed(3))));
                  const actualNewH = Math.round(visLines * baseFs * nextLh + 4);
                  const finalY =
                    rHandle === 'n'
                      ? Math.round(d.origY + (origH - actualNewH))
                      : d.origY;
                  return {
                    ...t,
                    y: finalY,
                    lineHeight: nextLh,
                    boxHeight: undefined,
                  };
                }
                if (d.origSpans === undefined) {
                  d.origSpans = t.spans ? t.spans.map((sp) => ({ ...sp })) : undefined;
                }
                const hRatio = nextH / Math.max(14, origH);
                const autoFs = Math.max(6, Math.min(180, Math.round(baseFs * hRatio)));
                const actualRatio = autoFs / Math.max(6, baseFs);
                nextAutoFs = autoFs;
                const finalY =
                  rHandle === 'n'
                    ? Math.round(d.origY + origH * (1 - actualRatio))
                    : d.origY;
                const finalX =
                  t.textAlign === 'center'
                    ? Math.round(d.origX + (origW * (1 - actualRatio)) / 2)
                    : d.origX;
                const scaledSpans = d.origSpans
                  ? d.origSpans.map((sp: any) =>
                      sp.fontSize !== undefined
                        ? {
                            ...sp,
                            fontSize: Math.max(6, Math.min(180, Math.round(sp.fontSize * actualRatio))),
                          }
                        : sp
                    )
                  : t.spans;
                return {
                  ...t,
                  x: finalX,
                  y: finalY,
                  boxWidth: undefined,
                  boxHeight: undefined,
                  fontSize: autoFs,
                  spans: scaledSpans,
                };
              }

              return t;
            }),
          }),
          false
        );
        if (nextAutoFs !== null) {
          setTextFontSize(nextAutoFs);
        }
        return;
      }

      const screenDist = Math.hypot(clientX - d.startClientX, clientY - d.startClientY);
      const dragThresholdPx = d.startedOnDragBar ? 3 : d.wasAlreadyEditing ? 18 : 10;
      if (!d.moved && screenDist > dragThresholdPx) {
        d.moved = true;
        pushUndoSnapshot(activeNotebook.pages[d.pageIdx] || activePage);
      }
      if (!d.moved) return;
      const pageCenterX = pW / 2;
      const liveTxtEl = document.querySelector(
        `[data-text-id="${d.id}"]`
      ) as HTMLElement | null;
      const curBoxW = liveTxtEl?.offsetWidth || d.origW || 180;
      const curBoxH = liveTxtEl?.offsetHeight || d.origH || 36;
      const rawX = d.origX + dx;
      const rawY = d.origY + dy;

      const alignBridge = textSmartAlignBridgeRef.current;
      const targetPageObj = activeNotebook.pages[d.pageIdx] || activePage;
      const refBoxes = alignBridge
        ? alignBridge.getReferenceSnapBoxes([], [], [d.id], targetPageObj)
        : [];

      const candMinX = rawX;
      const candMaxX = rawX + curBoxW;
      const candCx = rawX + curBoxW / 2;
      const candMinY = rawY;
      const candMaxY = rawY + curBoxH;
      const candCy = rawY + curBoxH / 2;

      let snapDx: number | null = null;
      let snapDy: number | null = null;

      // Magnetic Snap to Horizontal Page Center (pW / 2)
      if (Math.abs(candCx - pageCenterX) <= 6.5) {
        snapDx = pageCenterX - candCx;
      }

      let bestDiffX = 4.5;
      let bestDiffY = 4.5;

      for (const ref of refBoxes) {
        const thresh = ref.isText ? 4.5 : 2.6;
        const limitX = Math.min(bestDiffX, thresh);
        const limitY = Math.min(bestDiffY, thresh);

        // Left / Right edge snaps (αριστερά / δεξιά)
        for (const sx of [candMinX, candMaxX]) {
          for (const rx of [ref.minX, ref.maxX]) {
            const dEdgeX = Math.abs(sx - rx);
            if (dEdgeX <= limitX) {
              bestDiffX = dEdgeX;
              snapDx = rx - sx;
            }
          }
        }
        // Center X snap
        const dCx = Math.abs(candCx - ref.cx);
        if (dCx < Math.min(bestDiffX, thresh)) {
          bestDiffX = dCx;
          snapDx = ref.cx - candCx;
        }

        // Top / Bottom edge snaps (πάνω / κάτω)
        for (const sy of [candMinY, candMaxY]) {
          for (const ry of [ref.minY, ref.maxY]) {
            const dEdgeY = Math.abs(sy - ry);
            if (dEdgeY <= limitY) {
              bestDiffY = dEdgeY;
              snapDy = ry - sy;
            }
          }
        }
        // Center Y snap
        const dCy = Math.abs(candCy - ref.cy);
        if (dCy < Math.min(bestDiffY, thresh)) {
          bestDiffY = dCy;
          snapDy = ref.cy - candCy;
        }
      }

      const nextX = snapDx !== null ? rawX + snapDx : Math.round(rawX);
      const nextY = snapDy !== null ? rawY + snapDy : Math.round(rawY);

      if (alignBridge && d.pageIdx === activePageIndex) {
        alignBridge.drawSmartAlignmentGuidesForBox(
          {
            minX: nextX,
            maxX: nextX + curBoxW,
            minY: nextY,
            maxY: nextY + curBoxH,
            cx: nextX + curBoxW / 2,
            cy: nextY + curBoxH / 2,
          },
          refBoxes
        );
      }

      updateActivePage(
        (page) => ({
          ...page,
          texts: (page.texts || []).map((t) =>
            t.id === d.id ? { ...t, x: nextX, y: nextY } : t
          ),
        }),
        false
      );
    };

  return applyTextDragMove;
}

export interface createGetTextCaretAndWordAtPointCtx {

  [key: string]: any;
}

export function createGetTextCaretAndWordAtPoint(fnCtx: createGetTextCaretAndWordAtPointCtx) {

  const getTextCaretAndWordAtPoint = (
      txtId: string,
      fullText: string,
      clientX: number,
      clientY: number
    ): { caretIndex: number; wordStart: number; wordEnd: number } => {
      const text = fullText || '';
      if (text.length === 0) {
        return { caretIndex: 0, wordStart: 0, wordEnd: 0 };
      }
      const boxEl = document.querySelector(`[data-text-id="${txtId}"]`) as HTMLElement | null;
      if (!boxEl) {
        return { caretIndex: text.length, wordStart: 0, wordEnd: text.length };
      }

      const contentEl =
        (boxEl.querySelector('[data-text-content="true"]') as HTMLElement | null) ||
        (boxEl.querySelector('textarea') as HTMLElement | null) ||
        boxEl;
      const computed = window.getComputedStyle(contentEl);
      const boxComputed = window.getComputedStyle(boxEl);

      const mirror = document.createElement('div');
      mirror.style.position = 'absolute';
      mirror.style.left = `${contentEl === boxEl ? 0 : contentEl.offsetLeft}px`;
      mirror.style.top = `${contentEl === boxEl ? 0 : contentEl.offsetTop}px`;
      const targetW = contentEl.offsetWidth || boxEl.clientWidth;
      if (targetW > 0) {
        mirror.style.width = `${targetW + 2}px`;
      } else {
        mirror.style.width = 'max-content';
      }
      mirror.style.whiteSpace = 'pre-wrap';
      mirror.style.overflowWrap = 'break-word';
      mirror.style.fontFamily = computed.fontFamily || boxComputed.fontFamily;
      mirror.style.fontSize = computed.fontSize || boxComputed.fontSize;
      mirror.style.fontWeight = computed.fontWeight || boxComputed.fontWeight;
      mirror.style.fontStyle = computed.fontStyle || boxComputed.fontStyle;
      mirror.style.letterSpacing = computed.letterSpacing || boxComputed.letterSpacing;
      mirror.style.lineHeight = computed.lineHeight || boxComputed.lineHeight || '1.18';
      mirror.style.textAlign = computed.textAlign || boxComputed.textAlign || 'left';
      mirror.style.padding = contentEl === boxEl ? boxComputed.padding : '0px';
      mirror.style.margin = '0px';
      mirror.style.border = '0px';
      mirror.style.visibility = 'hidden';
      mirror.style.pointerEvents = 'none';
      mirror.style.zIndex = '-1';

      const textNode = document.createTextNode(text + '\u200B');
      mirror.appendChild(textNode);
      boxEl.appendChild(mirror);

      const range = document.createRange();
      type CharBox = {
        index: number;
        left: number;
        right: number;
        top: number;
        bottom: number;
        midX: number;
        midY: number;
      };
      const charBoxes: CharBox[] = [];
      for (let i = 0; i <= text.length; i++) {
        const ch = i < text.length ? text[i] : '\u200B';
        if (ch === '\r') continue;
        range.setStart(textNode, i);
        range.setEnd(textNode, i + 1);
        const rects = range.getClientRects();
        const r = rects.length > 0 ? rects[rects.length - 1] : range.getBoundingClientRect();
        if (r.height > 0 || r.width > 0) {
          charBoxes.push({
            index: i,
            left: r.left,
            right: r.right,
            top: r.top,
            bottom: r.bottom,
            midX: (r.left + r.right) / 2,
            midY: (r.top + r.bottom) / 2,
          });
        }
      }

      boxEl.removeChild(mirror);

      const visibleBoxes = charBoxes.filter(
        (b) =>
          b.index < text.length &&
          text[b.index] !== '\u200B' &&
          (text[b.index] !== '\n' || b.index === 0 || text[b.index - 1] === '\n')
      );
      if (visibleBoxes.length === 0) {
        return { caretIndex: text.length, wordStart: 0, wordEnd: text.length };
      }

      let bestYBox = visibleBoxes[0];
      let minVDist = Infinity;
      for (const b of visibleBoxes) {
        const vDist = clientY < b.top ? b.top - clientY : clientY > b.bottom ? clientY - b.bottom : 0;
        if (
          vDist < minVDist - 0.5 ||
          (Math.abs(vDist - minVDist) <= 0.5 &&
            Math.abs(clientY - b.midY) < Math.abs(clientY - bestYBox.midY))
        ) {
          minVDist = vDist;
          bestYBox = b;
        }
      }

      if (text.endsWith('\n')) {
        const trailBox = charBoxes.find((b) => b.index === text.length);
        const lastVis = visibleBoxes[visibleBoxes.length - 1];
        if (trailBox && clientY > lastVis.bottom && Math.abs(clientY - trailBox.midY) < Math.abs(clientY - bestYBox.midY)) {
          return { caretIndex: text.length, wordStart: text.length, wordEnd: text.length };
        }
      }

      const rowH = Math.max(8, bestYBox.bottom - bestYBox.top);
      const rowBoxes = visibleBoxes.filter((b) => Math.abs(b.midY - bestYBox.midY) <= rowH * 0.55);
      const nonNewlineRowBoxes = rowBoxes.filter((b) => text[b.index] !== '\n');
      const activeRow =
        nonNewlineRowBoxes.length > 0
          ? nonNewlineRowBoxes
          : rowBoxes.length > 0
          ? rowBoxes
          : [bestYBox];

      let closestChar = activeRow[0];
      let minHDist = Infinity;
      for (const b of activeRow) {
        const hDist = clientX < b.left ? b.left - clientX : clientX > b.right ? clientX - b.right : 0;
        if (
          hDist < minHDist ||
          (hDist === minHDist && Math.abs(clientX - b.midX) < Math.abs(clientX - closestChar.midX))
        ) {
          minHDist = hDist;
          closestChar = b;
        }
      }

      const caretIndex =
        text[closestChar.index] === '\n'
          ? closestChar.index
          : clientX <= closestChar.midX
          ? closestChar.index
          : closestChar.index + 1;

      const isWordChar = (ch: string) => /[\p{L}\p{N}_]/u.test(ch);
      let pivot = closestChar.index;
      if (!isWordChar(text[pivot] || '')) {
        if (pivot > 0 && isWordChar(text[pivot - 1])) {
          pivot = pivot - 1;
        } else if (pivot + 1 < text.length && isWordChar(text[pivot + 1])) {
          pivot = pivot + 1;
        }
      }
      let wordStart = pivot;
      let wordEnd = Math.min(text.length, pivot + 1);
      if (isWordChar(text[pivot] || '')) {
        while (wordStart > 0 && isWordChar(text[wordStart - 1])) {
          wordStart--;
        }
        while (wordEnd < text.length && isWordChar(text[wordEnd])) {
          wordEnd++;
        }
      } else if (text[pivot] && !/\s/.test(text[pivot])) {
        while (wordStart > 0 && !/\s/.test(text[wordStart - 1]) && !isWordChar(text[wordStart - 1])) {
          wordStart--;
        }
        while (wordEnd < text.length && !/\s/.test(text[wordEnd]) && !isWordChar(text[wordEnd])) {
          wordEnd++;
        }
      }

      return { caretIndex, wordStart, wordEnd };
    };

  return getTextCaretAndWordAtPoint;
}
