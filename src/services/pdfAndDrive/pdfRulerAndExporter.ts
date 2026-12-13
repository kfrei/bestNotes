import {
  Notebook,
  NotePage,
  StrokeObject,
  getPageLogicalWidth,
  getPageLogicalHeight,
  getEffectivePaperColor,
  isDarkPaperColor,
} from '../../types/note';
import { ensurePdfPageDataUrl } from '../../utils/pdfAndImageImporter';
import { tc } from '../../i18n/canvasLocale';
import {
  buildLivePdfShareUrl,
  isNotebookPublishedAsLivePdf,
} from '../../features/livePdf/livePdfCloudService';
import {
  PDF_SCALE,
  dataUrlToUint8Array,
  loadImageElement,
  type PageRulerSnapshotState,
  type PdfExportOptions,
} from './pdfTypesAndHelpers';
import {
  drawPaperTemplateForPdf,
  drawStrokeForPdf,
} from './pdfPaperAndStrokeRenderer';
import {
  drawPageSimulationsSnapshotForPdf,
  getActiveForceSimForPdf,
} from './pdfSimulationsSnapshot';
import {
  drawKatexMathObjectForPdf,
  drawTextObjectForPdf,
  ensureKatexFontsLoadedForPdf,
  ensureNotebookFontsLoadedForPdf,
} from './pdfTextAndKatexRenderer';

function getStoredRulersByPageId(
  options?: PdfExportOptions
): Record<string, PageRulerSnapshotState> {
  if (options?.rulersByPageId) return options.rulersByPageId;
  try {
    const raw = localStorage.getItem('bestnotes_rulers_by_page_v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return parsed as Record<string, PageRulerSnapshotState>;
      }
    }
  } catch {
    // ignore storage parse errors
  }
  return {};
}

function getEffectiveRulerGeometryForPdf(
  rState: PageRulerSnapshotState,
  pW: number,
  pH: number
) {
  const defaultLen = Math.round(pW * 0.8);
  const userLength = Math.max(69, Math.min(Math.max(pW, pH), rState.lengthPx ?? defaultLen));
  const rulerH = 54;
  const rad = (rState.angle * Math.PI) / 180;
  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);
  const EDGE_PAD = 10;
  const marginX = Math.abs(sinA) * (rulerH / 2) + EDGE_PAD;
  const marginY = Math.abs(cosA) * (rulerH / 2) + EDGE_PAD;

  const rawOriginX = rState.x - (userLength / 2) * cosA;
  const rawOriginY = rState.y - (userLength / 2) * sinA;
  const originX = Math.max(marginX, Math.min(pW - marginX, rawOriginX));
  const originY = Math.max(marginY, Math.min(pH - marginY, rawOriginY));

  let maxLenToPageEdge = Math.max(pW, pH) * 1.5;
  if (cosA > 1e-4) {
    maxLenToPageEdge = Math.min(maxLenToPageEdge, (pW - marginX - originX) / cosA);
  } else if (cosA < -1e-4) {
    maxLenToPageEdge = Math.min(maxLenToPageEdge, (marginX - originX) / cosA);
  }
  if (sinA > 1e-4) {
    maxLenToPageEdge = Math.min(maxLenToPageEdge, (pH - marginY - originY) / sinA);
  } else if (sinA < -1e-4) {
    maxLenToPageEdge = Math.min(maxLenToPageEdge, (marginY - originY) / sinA);
  }
  maxLenToPageEdge = Math.max(69, Math.floor(maxLenToPageEdge));

  const effectiveRulerW = Math.max(69, Math.min(userLength, maxLenToPageEdge));
  const centerX = originX + (effectiveRulerW / 2) * cosA;
  const centerY = originY + (effectiveRulerW / 2) * sinA;

  return {
    userLength,
    effectiveRulerW,
    maxLenToPageEdge,
    rulerH,
    originX,
    originY,
    centerX,
    centerY,
    cosA,
    sinA,
  };
}

function computeRulerPointerReadoutForPdf(
  ptrStroke: StrokeObject,
  rState: PageRulerSnapshotState,
  pW: number,
  targetPage: NotePage
) {
  if (!rState.visible || ptrStroke.points.length < 2) return null;
  if (!ptrStroke.attachedToSpringId) return null;

  const pH = getPageLogicalHeight(targetPage);
  const rGeom = getEffectiveRulerGeometryForPdf(rState, pW, pH);
  const rulerW = rGeom.effectiveRulerW;
  const rulerH = rGeom.rulerH;
  const oneMmPx = 920 / 20 / 10; // 4.6px per 1mm (46px per 1cm)
  const cosA = rGeom.cosA;
  const sinA = rGeom.sinA;

  if (Math.abs(sinA) < 0.96) return null;

  const closeEdgeThreshold = rulerH / 2 + 36;
  const maxPerp = 880;
  let isLockedAtZero = false;
  let zeroRefXPos = 0;
  let bestZeroAbs = Infinity;
  const validCandidates: { id: string; xPos: number }[] = [];

  for (const cand of targetPage.strokes || []) {
    if (!cand.attachedToSpringId || cand.points.length < 2) continue;
    const cP0 = cand.points[0];
    const cPEnd = cand.points[cand.points.length - 1];
    const sPerp0 = -(cP0.x - rGeom.centerX) * sinA + (cP0.y - rGeom.centerY) * cosA;
    const sPerpEnd = -(cPEnd.x - rGeom.centerX) * sinA + (cPEnd.y - rGeom.centerY) * cosA;
    const segPerpDist =
      sPerp0 * sPerpEnd <= 0 ? 0 : Math.min(Math.abs(sPerp0), Math.abs(sPerpEnd));
    const cTip = Math.abs(sPerpEnd) <= Math.abs(sPerp0) ? cPEnd : cP0;
    const cLocalX = (cTip.x - rGeom.centerX) * cosA + (cTip.y - rGeom.centerY) * sinA;
    const cLocalY = -(cTip.x - rGeom.centerX) * sinA + (cTip.y - rGeom.centerY) * cosA;
    const cXPos = cLocalX + rulerW / 2;
    if (cXPos >= -6 && cXPos <= rulerW + 6 && Math.abs(cLocalY) <= maxPerp) {
      validCandidates.push({ id: cand.id, xPos: cXPos });
      if (segPerpDist <= closeEdgeThreshold && Math.abs(cXPos) <= 2.3) {
        isLockedAtZero = true;
        if (Math.abs(cXPos) < bestZeroAbs) {
          bestZeroAbs = Math.abs(cXPos);
          zeroRefXPos = cXPos;
        }
      }
    }
  }
  if (!isLockedAtZero) return null;

  const p0 = ptrStroke.points[0];
  const pEnd = ptrStroke.points[ptrStroke.points.length - 1];
  const sPerp0Self = -(p0.x - rGeom.centerX) * sinA + (p0.y - rGeom.centerY) * cosA;
  const sPerpEndSelf = -(pEnd.x - rGeom.centerX) * sinA + (pEnd.y - rGeom.centerY) * cosA;
  const tipPt = Math.abs(sPerpEndSelf) <= Math.abs(sPerp0Self) ? pEnd : p0;

  const dx = tipPt.x - rGeom.centerX;
  const dy = tipPt.y - rGeom.centerY;
  const localX = dx * cosA + dy * sinA;
  const localY = -dx * sinA + dy * cosA;
  const xPos = localX + rulerW / 2;

  if (xPos < -6 || xPos > rulerW + 6 || Math.abs(localY) > maxPerp) {
    return null;
  }

  const clampedXPos = Math.max(0, Math.min(rulerW, xPos));
  const relXPos = Math.max(0, xPos - zeroRefXPos);
  const mmVal = Math.max(0, Math.round(relXPos / oneMmPx));
  const cmVal = Number((mmVal / 10).toFixed(1));
  const cmStr = `${cmVal.toString().replace('.', ',')} cm`;
  const ptrColor = ptrStroke.color || '#dc2626';
  const localAlong = clampedXPos - rulerW / 2;
  const axisPtX = rGeom.centerX + localAlong * cosA;
  const axisPtY = rGeom.centerY + localAlong * sinA;

  const isMostlyVertical = Math.abs(sinA) >= 0.35;
  const rightNormalSign = isMostlyVertical ? (-sinA >= 0 ? 1 : -1) : -1;
  const normX = rightNormalSign * -sinA;
  const normY = rightNormalSign * cosA;
  const badgeX = axisPtX + normX * (rulerH / 2 + 8);
  const badgeY = axisPtY + normY * (rulerH / 2 + 8);

  const toTipDotNorm = (tipPt.x - axisPtX) * normX + (tipPt.y - axisPtY) * normY;
  const edgeSign = toTipDotNorm >= 0 ? 1 : -1;
  const rulerEdgeX = axisPtX + edgeSign * normX * (rulerH / 2);
  const rulerEdgeY = axisPtY + edgeSign * normY * (rulerH / 2);
  const dashDx = rulerEdgeX - tipPt.x;
  const dashDy = rulerEdgeY - tipPt.y;
  const dashLen = Math.abs(localY) > rulerH / 2 + 1 ? Math.hypot(dashDx, dashDy) : 0;

  return {
    clampedXPos,
    cmStr,
    ptrColor,
    badgeX,
    badgeY,
    isMostlyVertical,
    isLockedAtZero,
    tipX: tipPt.x,
    tipY: tipPt.y,
    rulerEdgeX,
    rulerEdgeY,
    dashLen,
  };
}

function drawRulerAndPointersForPdf(
  ctx: CanvasRenderingContext2D,
  page: NotePage,
  options?: PdfExportOptions
) {
  const rulersMap = getStoredRulersByPageId(options);
  const pageRuler = rulersMap[page.id] || page.ruler;
  if (!pageRuler || !pageRuler.visible) return;

  const pW = getPageLogicalWidth(page);
  const pH = getPageLogicalHeight(page);
  const rGeom = getEffectiveRulerGeometryForPdf(pageRuler, pW, pH);
  const rulerW = rGeom.effectiveRulerW;
  const rulerH = rGeom.rulerH;
  const oneCmPx = 920 / 20; // 46px
  const halfCmPx = oneCmPx / 2; // 23px
  const totalHalfCmSteps = Math.floor(rulerW / halfCmPx);
  const showMm = pageRuler.showMm !== false;
  const rad = (pageRuler.angle * Math.PI) / 180;

  const pointerCandidates = (page.strokes || []).filter(
    (s) =>
      (s.shapeType === 'spring-pointer' ||
        Boolean(s.attachedToSpringId) ||
        s.shapeType === 'arrow' ||
        Boolean(s.arrowEnd)) &&
      s.points.length >= 2 &&
      !(
        s.groupId &&
        (s.groupId.startsWith('axes-') ||
          s.groupId.startsWith('wave-axes-') ||
          s.groupId.startsWith('math-graph-'))
      )
  );
  const pointerInfos = pointerCandidates
    .map((pSt) => computeRulerPointerReadoutForPdf(pSt, pageRuler, pW, page))
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  // 1. Dashed Projection Lines from Pointer Arrow Tips to Ruler Edge
  for (const info of pointerInfos) {
    if (info.isLockedAtZero && info.dashLen > 1) {
      ctx.save();
      ctx.strokeStyle = info.ptrColor;
      ctx.lineWidth = 1.45;
      ctx.setLineDash([5, 3.5]);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(info.tipX, info.tipY);
      ctx.lineTo(info.rulerEdgeX, info.rulerEdgeY);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 2. Ruler Body, Ticks, Upright cm Labels, Center Buttons & Colored Indicator Lines
  ctx.save();
  ctx.translate(rGeom.centerX, rGeom.centerY);
  ctx.rotate(rad);
  ctx.translate(-rulerW / 2, -rulerH / 2);

  ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.75)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.roundRect(0, 0, rulerW, rulerH, 6);
  ctx.fill();
  ctx.stroke();

  // Subtle center groove
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(12, rulerH / 2);
  ctx.lineTo(rulerW - 12, rulerH / 2);
  ctx.stroke();

  if (showMm) {
    // 0 cm origin label
    ctx.save();
    ctx.translate(7, rulerH / 2);
    ctx.rotate(-rad);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.9)';
    ctx.beginPath();
    ctx.roundRect(-4.5, -5.5, 9, 11, 2);
    ctx.fill();
    ctx.font = 'bold 8.5px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
    ctx.fillStyle = '#334155';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('0', 0, 0.5);
    ctx.restore();

    const maxMm = Math.floor(rulerW / (oneCmPx / 10)) - 1;
    for (let mmIdx = 1; mmIdx <= maxMm; mmIdx++) {
      const isFullCm = mmIdx % 10 === 0;
      const isHalfCm = mmIdx % 5 === 0 && !isFullCm;
      const xPos = mmIdx * (oneCmPx / 10);
      const tickH = isFullCm ? 13 : isHalfCm ? 8.5 : 4.5;
      const tickW = isFullCm ? 1.5 : isHalfCm ? 1.15 : 0.85;
      ctx.fillStyle = isFullCm
        ? 'rgba(51, 65, 85, 0.85)'
        : isHalfCm
        ? 'rgba(71, 85, 105, 0.68)'
        : 'rgba(100, 116, 139, 0.48)';
      ctx.fillRect(xPos - tickW / 2, 0, tickW, tickH);
      ctx.fillRect(xPos - tickW / 2, rulerH - tickH, tickW, tickH);

      if (isFullCm && xPos < rulerW - 14) {
        const cmNumStr = String(mmIdx / 10);
        ctx.save();
        ctx.translate(xPos, rulerH / 2);
        ctx.rotate(-rad);
        const pillW = cmNumStr.length > 1 ? 13 : 9;
        ctx.fillStyle = 'rgba(226, 232, 240, 0.9)';
        ctx.beginPath();
        ctx.roundRect(-pillW / 2, -5.5, pillW, 11, 2);
        ctx.fill();
        ctx.font = '800 9px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
        ctx.fillStyle = '#1e293b';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(cmNumStr, 0, 0.5);
        ctx.restore();
      }
    }
  } else {
    for (let stepIdx = 1; stepIdx < totalHalfCmSteps; stepIdx++) {
      const isFullCm = stepIdx % 2 === 0;
      const xPos = stepIdx * halfCmPx;
      const tickH = isFullCm ? 12 : 6;
      const tickW = isFullCm ? 1.5 : 1;
      ctx.fillStyle = isFullCm ? 'rgba(100, 116, 139, 0.6)' : 'rgba(148, 163, 184, 0.45)';
      ctx.fillRect(xPos - tickW / 2, 0, tickW, tickH);
      ctx.fillRect(xPos - tickW / 2, rulerH - tickH, tickW, tickH);
    }
  }

  // Colored indicator lines across the ruler
  for (const info of pointerInfos) {
    ctx.fillStyle = info.ptrColor;
    ctx.fillRect(info.clampedXPos - 1, 0, 2, rulerH);
  }

  // Center 'cm' badge on the right edge of the ruler
  ctx.save();
  ctx.translate(rulerW / 2, rulerH - 13);
  ctx.rotate(-rad);
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fillStyle = showMm ? '#0066ff' : 'rgba(255, 255, 255, 0.9)';
  ctx.fill();
  ctx.strokeStyle = showMm ? '#60a5fa' : '#cbd5e1';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.font = '800 7.5px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
  ctx.fillStyle = showMm ? '#ffffff' : '#334155';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('cm', 0, 0.5);
  ctx.restore();

  ctx.restore();

  // 3. Colored Readout Badges (◀ 0 cm, ◀ 1 cm, ◀ 2 cm, ◀ 3 cm) outside the Ruler
  for (const info of pointerInfos) {
    ctx.save();
    ctx.font = '800 11px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
    const valW = ctx.measureText(info.cmStr).width;
    const pillW = Math.ceil(valW + 22);
    const pillH = 19;
    const bx = info.isMostlyVertical ? info.badgeX : info.badgeX - pillW / 2;
    const by = info.isMostlyVertical ? info.badgeY - pillH / 2 : info.badgeY - pillH;

    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.strokeStyle = info.ptrColor;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.roundRect(bx, by, pillW, pillH, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = info.ptrColor;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = 'bold 8.5px system-ui, -apple-system, sans-serif';
    ctx.fillText('◀', bx + 5, by + pillH / 2 + 0.5);
    ctx.font = '800 11px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
    ctx.fillText(info.cmStr, bx + 15, by + pillH / 2 + 0.5);
    ctx.restore();
  }
}


function drawLivePdfBadgeForPdf(
  ctx: CanvasRenderingContext2D,
  logicalW: number,
  isWorksheet = false
): { x: number; y: number; w: number; h: number } {
  ctx.save();
  const titleText = isWorksheet
    ? tc('Ζωντανό Φύλλο Εργασίας', 'Live Worksheet')
    : tc('Ζωντανή Προσομοίωση', 'Live Simulation');
  const subText = tc('Πάτησε για εκκίνηση', 'Tap to launch');
  ctx.font = '800 11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  const titleW = ctx.measureText(titleText).width;
  ctx.font = '600 9.5px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  const subW = ctx.measureText(subText).width;

  const iconBoxSize = 24;
  const padX = 10;
  const gap = 8;
  const rightExtra = 5;
  const w = Math.ceil(padX + iconBoxSize + gap + Math.max(titleW, subW) + rightExtra + padX);
  const h = 38;
  const x = logicalW - w - 18;
  const y = 16;

  // Soft elevation shadow so it reads immediately as a clickable button inside PDF readers
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.14)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 3;
  const bgGrad = ctx.createLinearGradient(x, y, x, y + h);
  bgGrad.addColorStop(0, 'rgba(236, 253, 245, 0.97)');
  bgGrad.addColorStop(1, 'rgba(209, 250, 229, 0.94)');
  ctx.fillStyle = bgGrad;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.restore();

  // Crisp soft-green border + top Liquid Glass specular highlight
  ctx.strokeStyle = 'rgba(110, 231, 183, 0.95)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 7, y + 1.2);
  ctx.lineTo(x + w - 7, y + 1.2);
  ctx.stroke();

  // Left icon tile with monochrome emerald Globe
  const ix = x + padX;
  const iy = y + (h - iconBoxSize) / 2;
  ctx.fillStyle = 'rgba(5, 150, 105, 0.12)';
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.48)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(ix, iy, iconBoxSize, iconBoxSize, 6);
  ctx.fill();
  ctx.stroke();

  const gcx = ix + iconBoxSize / 2;
  const gcy = iy + iconBoxSize / 2;
  const gr = 6.2;
  ctx.strokeStyle = '#059669';
  ctx.lineWidth = 1.35;
  ctx.beginPath();
  ctx.arc(gcx, gcy, gr, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(gcx, gcy, gr * 0.46, gr, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(gcx - gr, gcy);
  ctx.lineTo(gcx + gr, gcy);
  ctx.stroke();

  // 2-line Greek label
  const tx = ix + iconBoxSize + gap;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '800 11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillStyle = '#064e3b';
  ctx.fillText(titleText, tx, y + h * 0.36);

  ctx.font = '600 9.5px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillStyle = 'rgba(4, 120, 87, 0.88)';
  ctx.fillText(subText, tx, y + h * 0.69);

  // Crisp white pointer hand touching the bottom-right corner
  ctx.save();
  const handScale = 20 / 24;
  ctx.translate(x + w - 14, y + h - 9);
  ctx.scale(handScale, handScale);
  ctx.shadowColor = 'rgba(15, 23, 42, 0.22)';
  ctx.shadowBlur = 3;
  ctx.shadowOffsetY = 1.5;
  const handPath = new Path2D(
    'M9 11V4.5a1.5 1.5 0 0 1 3 0V10m0-1.5a1.5 1.5 0 0 1 3 0V11m0-1a1.5 1.5 0 0 1 3 0v1.5m0-0.5a1.5 1.5 0 0 1 3 0v3.5c0 4-2.5 6.5-6.5 6.5H12c-2.6 0-4.4-1.3-5.8-3.4l-2.3-3.5a1.4 1.4 0 0 1 2.2-1.7L9 13.5V11z'
  );
  ctx.fillStyle = '#ffffff';
  ctx.fill(handPath);
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#1b2a4a';
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke(handPath);
  ctx.restore();

  ctx.restore();
  return { x, y, w, h };
}

export async function exportNotebookToPdfBlob(
  notebook: Notebook,
  options?: PdfExportOptions
): Promise<Blob> {
  await ensureNotebookFontsLoadedForPdf(notebook);

  const hasPublishedLivePdf = isNotebookPublishedAsLivePdf(notebook);
  const livePdfShareUrl = hasPublishedLivePdf ? buildLivePdfShareUrl(notebook) : null;

  const pageImages: {
    jpegBytes: Uint8Array;
    pixelW: number;
    pixelH: number;
    ptW: number;
    ptH: number;
    uriLink?: { rectPdf: [number, number, number, number]; url: string };
  }[] = [];

  for (let pageIdx = 0; pageIdx < notebook.pages.length; pageIdx++) {
    const page = notebook.pages[pageIdx];
    const logicalW = getPageLogicalWidth(page);
    const logicalH = getPageLogicalHeight(page);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(logicalW * PDF_SCALE);
    canvas.height = Math.round(logicalH * PDF_SCALE);
    const ctx = canvas.getContext('2d')!;
    ctx.scale(PDF_SCALE, PDF_SCALE);

    const effectiveBgUrl =
      page.backgroundDataUrl ||
      (page.pdfPageNumber
        ? await ensurePdfPageDataUrl(page.pdfSourceId || notebook.id, page.pdfPageNumber, 'full')
        : null);

    if (effectiveBgUrl) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, logicalW, logicalH);
      const bgImg = await loadImageElement(effectiveBgUrl);
      if (bgImg) {
        ctx.drawImage(bgImg, 0, 0, logicalW, logicalH);
      }
    } else {
      drawPaperTemplateForPdf(ctx, page.template, logicalW, logicalH, page.paperColor);
    }

    const visibleLayerIds = new Set(
      (page.layers || []).filter((l) => l.visible).map((l) => l.id)
    );

    for (const im of page.images || []) {
      if (!im || !im.dataUrl) continue;
      if (visibleLayerIds.size > 0 && im.layerId && !visibleLayerIds.has(im.layerId)) continue;
      try {
        const imgEl = await loadImageElement(im.dataUrl);
        if (!imgEl) continue;
        ctx.save();
        if (im.rotation) {
          const cx = im.x + im.width / 2;
          const cy = im.y + im.height / 2;
          ctx.translate(cx, cy);
          ctx.rotate((im.rotation * Math.PI) / 180);
          ctx.translate(-cx, -cy);
        }
        ctx.drawImage(imgEl, im.x, im.y, im.width, im.height);
        ctx.restore();
      } catch {
        // ignore broken image
      }
    }

    const activeForceSim = getActiveForceSimForPdf(page, visibleLayerIds);
    const skipForceStrokeIds = new Set<string>();
    if (activeForceSim && activeForceSim.mode === 'pendulum') {
      if (activeForceSim.primaryStrokeId) skipForceStrokeIds.add(activeForceSim.primaryStrokeId);
      if (activeForceSim.secondaryStrokeId) skipForceStrokeIds.add(activeForceSim.secondaryStrokeId);
    }

    for (const st of page.strokes || []) {
      if (visibleLayerIds.size > 0 && st.layerId && !visibleLayerIds.has(st.layerId)) continue;
      if (skipForceStrokeIds.has(st.id)) continue;
      try {
        drawStrokeForPdf(ctx, st);
      } catch {
        // ignore malformed stroke
      }
    }

    // Render all active simulations (circuits, bulbs, switches, electrons, Hooke tables/graphs, pendulums, forces, atoms & 3D molecules) in crisp vector quality!
    try {
      drawPageSimulationsSnapshotForPdf(ctx, page, options, false);
    } catch {
      // ignore simulation render error
    }

    // Render Ruler (Χάρακας) and its Pointer Laser Projections & < X cm Readouts if visible on this page!
    try {
      drawRulerAndPointersForPdf(ctx, page, options);
    } catch {
      // ignore ruler render error
    }

    for (const tx of page.texts || []) {
      if (visibleLayerIds.size > 0 && tx.layerId && !visibleLayerIds.has(tx.layerId)) continue;
      try {
        await drawTextObjectForPdf(ctx, tx, page);
      } catch {
        // ignore text render error
      }
    }

    // Render Digital Worksheet blocks (tables, graphs, quizzes, puzzle, YouTube thumbnails & PhET/GeoGebra cards) + AI Animations
    if ((page.worksheetBlocks?.length || 0) > 0 || (page.aiAnimations?.length || 0) > 0) {
      try {
        const { drawPageWorksheetBlocksForPdf } = await import('../../features/worksheets/worksheetPdfRenderer');
        await drawPageWorksheetBlocksForPdf(ctx, page, notebook, visibleLayerIds);
      } catch {
        // ignore worksheet PDF render error
      }
    }

    // Draw clickable "Ζωντανή Προσομοίωση" button-tag top-right on Page 1 when Live PDF is published
    let pageBadgeBox: { x: number; y: number; w: number; h: number } | null = null;
    if (pageIdx === 0 && livePdfShareUrl) {
      const hasWorksheets = notebook.pages.some((p) => (p.worksheetBlocks?.length || 0) > 0);
      pageBadgeBox = drawLivePdfBadgeForPdf(ctx, logicalW, hasWorksheets);
    }

    // Use 0.75 JPEG quality (enables 4:2:0 chroma subsampling in browsers vs 4:4:4 at >0.90),
    // reducing exported PDF size by ~65-70% while keeping vector strokes & text sharp!
    const hasPhotos = Boolean(page.backgroundDataUrl || (page.images && page.images.length > 0));
    const jpegDataUrl = canvas.toDataURL('image/jpeg', hasPhotos ? 0.76 : 0.72);
    const jpegBytes = dataUrlToUint8Array(jpegDataUrl);
    const isLandscape = logicalW > logicalH;
    const ptLong = 841.89;
    const ptShortA4 = 595.28;
    const isStandardA4Ratio =
      Math.abs(Math.max(logicalW, logicalH) / Math.max(1, Math.min(logicalW, logicalH)) - 1334 / 943) < 0.015;
    const ptW = isLandscape
      ? ptLong
      : isStandardA4Ratio
      ? ptShortA4
      : Math.round(ptLong * (logicalW / Math.max(1, logicalH)) * 100) / 100;
    const ptH = isLandscape
      ? isStandardA4Ratio
        ? ptShortA4
        : Math.round(ptLong * (logicalH / Math.max(1, logicalW)) * 100) / 100
      : ptLong;
    const uriLink =
      pageBadgeBox && livePdfShareUrl
        ? {
            rectPdf: [
              pageBadgeBox.x * (ptW / logicalW),
              ptH - (pageBadgeBox.y + pageBadgeBox.h + 8) * (ptH / logicalH),
              (pageBadgeBox.x + pageBadgeBox.w + 6) * (ptW / logicalW),
              ptH - pageBadgeBox.y * (ptH / logicalH),
            ] as [number, number, number, number],
            url: livePdfShareUrl,
          }
        : undefined;
    pageImages.push({
      jpegBytes,
      pixelW: canvas.width,
      pixelH: canvas.height,
      ptW,
      ptH,
      uriLink,
    });
  }

  // Construct valid multi-page PDF-1.4 binary stream
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let offset = 0;
  const xrefOffsets: number[] = [0]; // obj 0 is free

  const pushStr = (s: string) => {
    const b = encoder.encode(s);
    chunks.push(b);
    offset += b.byteLength;
  };
  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    offset += b.byteLength;
  };

  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  // Object 1: Catalog
  xrefOffsets[1] = offset;
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // Pre-assign object IDs per page: Page, Content, Image, and optional URI Link Annotation
  let nextObjId = 3;
  const pageObjPlan = pageImages.map((pg) => {
    const pageId = nextObjId++;
    const contentId = nextObjId++;
    const imgId = nextObjId++;
    const annotId = pg.uriLink ? nextObjId++ : null;
    return { pageId, contentId, imgId, annotId };
  });

  // Object 2: Pages
  xrefOffsets[2] = offset;
  pushStr(
    `2 0 obj\n<< /Type /Pages /Count ${pageImages.length} /Kids [${pageObjPlan
      .map((p) => `${p.pageId} 0 R`)
      .join(' ')}] >>\nendobj\n`
  );

  pageImages.forEach((pg, idx) => {
    const { pageId, contentId, imgId, annotId } = pageObjPlan[idx];
    const imgName = `/Im${idx + 1}`;
    const annotsField = annotId ? ` /Annots [${annotId} 0 R]` : '';

    xrefOffsets[pageId] = offset;
    pushStr(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pg.ptW.toFixed(
        2
      )} ${pg.ptH.toFixed(
        2
      )}] /Resources << /XObject << ${imgName} ${imgId} 0 R >> >> /Contents ${contentId} 0 R${annotsField} >>\nendobj\n`
    );

    const contentStream = `q\n${pg.ptW.toFixed(2)} 0 0 ${pg.ptH.toFixed(
      2
    )} 0 0 cm\n${imgName} Do\nQ\n`;
    const contentBytes = encoder.encode(contentStream);
    xrefOffsets[contentId] = offset;
    pushStr(`${contentId} 0 obj\n<< /Length ${contentBytes.byteLength} >>\nstream\n`);
    pushBytes(contentBytes);
    pushStr('\nendstream\nendobj\n');

    xrefOffsets[imgId] = offset;
    pushStr(
      `${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pg.pixelW} /Height ${pg.pixelH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.jpegBytes.byteLength} >>\nstream\n`
    );
    pushBytes(pg.jpegBytes);
    pushStr('\nendstream\nendobj\n');

    if (annotId && pg.uriLink) {
      const [rx1, ry1, rx2, ry2] = pg.uriLink.rectPdf;
      const escapedUrl = pg.uriLink.url.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
      xrefOffsets[annotId] = offset;
      pushStr(
        `${annotId} 0 obj\n<< /Type /Annot /Subtype /Link /Rect [${rx1.toFixed(2)} ${ry1.toFixed(
          2
        )} ${rx2.toFixed(2)} ${ry2.toFixed(
          2
        )}] /Border [0 0 0] /A << /S /URI /URI (${escapedUrl}) >> >>\nendobj\n`
      );
    }
  });

  const xrefStart = offset;
  const totalObjs = xrefOffsets.length;
  pushStr(`xref\n0 ${totalObjs}\n0000000000 65535 f \n`);
  for (let i = 1; i < totalObjs; i++) {
    const offStr = String(xrefOffsets[i]).padStart(10, '0');
    pushStr(`${offStr} 00000 n \n`);
  }
  pushStr(
    `trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`
  );

  return new Blob(chunks, { type: 'application/pdf' });
}

