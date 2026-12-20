/**
 * High-resolution Canvas2D PDF Renderer for Digital Worksheet Blocks & Interactive Embeds.
 * Renders every worksheet block type + native ExplainBoards AI Animation cards onto each
 * independent PDF page (including real YouTube thumbnails and branded PhET / GeoGebra previews).
 */

import type { AiAnimationObject, Notebook, NotePage } from '../../types/note';
import type {
  ClozeDragWorksheetBlock,
  DataTableWorksheetBlock,
  GraphWorksheetBlock,
  HypothesisPuzzleWorksheetBlock,
  MultipleChoiceWorksheetBlock,
  StudentUploadWorksheetBlock,
  TableGraphWorksheetBlock,
  TrueFalseWorksheetBlock,
  VariableControlWorksheetBlock,
  YouTubeVideoWorksheetBlock,
} from './types';
import { computeNotebookWorksheetIndex } from './worksheetIndexUtils';

function computeNiceAxisTicks(maxVal: number, customStep?: number): number[] {
  const safeMax = Math.max(0.1, maxVal || 10);
  let step = customStep && customStep > 0 ? customStep : 0;
  if (!step) {
    const raw = safeMax / 5;
    const pow = Math.pow(10, Math.floor(Math.log10(raw)));
    const norm = raw / pow;
    step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * pow;
  }
  const ticks: number[] = [];
  for (let v = step; v <= safeMax + step * 0.001 && ticks.length < 12; v += step) {
    ticks.push(Math.round(v * 1000) / 1000);
  }
  return ticks;
}

const NAVY = '#1b2a4a';
const NAVY_MID = '#234978';
const SLATE = '#5a7691';
const MUTED = '#6b7b8f';
const BORDER = '#dfd8cb';
const CARD_BG = 'rgba(253, 251, 247, 0.94)';
const TINT_BLUE = '#eef3f8';
const TINT_WARM = '#f5f2eb';

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 6
): string[] {
  if (!text) return [];
  const words = text.replace(/\s+/g, ' ').trim().split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width <= maxWidth || !cur) {
      cur = test;
    } else {
      lines.push(cur);
      cur = w;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  return lines;
}

function resolveBlockFontCss(fontKey?: string): string {
  switch (fontKey) {
    case 'marker':
      return '"ExplainBoardsPen", "Caveat", cursive, sans-serif';
    case 'niki':
      return '"ExplainBoardsNiki", cursive, sans-serif';
    case 'akrivi':
      return '"ExplainBoardsAkrivi", cursive, sans-serif';
    case 'calligraphic':
      return '"ExplainBoardsCalligraphic", cursive, sans-serif';
    case 'neohellenic':
      return '"GFS Neohellenic", Georgia, serif';
    default:
      return '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  }
}

function loadCorsImage(url: string, timeoutMs = 2600): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!url || typeof Image === 'undefined') {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    let settled = false;
    const done = (res: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(res);
    };
    const timer = window.setTimeout(() => done(null), timeoutMs);
    img.onload = () => done(img);
    img.onerror = () => done(null);
    img.src = url;
  });
}

function extractYouTubeId(url: string, fallbackId?: string): string | null {
  if (fallbackId && /^[a-zA-Z0-9_-]{11}$/.test(fallbackId)) return fallbackId;
  if (!url) return null;
  const m = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  );
  return m ? m[1] : null;
}

function detectEmbedProvider(url: string): {
  kind: 'youtube' | 'phet' | 'geogebra' | 'desmos' | 'generic';
  label: string;
  host: string;
} {
  const lower = (url || '').toLowerCase();
  let host = '';
  try {
    host = new URL(url).hostname.replace(/^www\./, '');
  } catch {
    host = url.slice(0, 36);
  }
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) {
    return { kind: 'youtube', label: 'YouTube', host: host || 'youtube.com' };
  }
  if (lower.includes('phet.colorado.edu')) {
    return { kind: 'phet', label: 'PhET Interactive Simulation', host: host || 'phet.colorado.edu' };
  }
  if (lower.includes('geogebra.org')) {
    return { kind: 'geogebra', label: 'GeoGebra Interactive', host: host || 'geogebra.org' };
  }
  if (lower.includes('desmos.com')) {
    return { kind: 'desmos', label: 'Desmos Lab', host: host || 'desmos.com' };
  }
  return { kind: 'generic', label: host || 'Interactive Embed', host };
}

function drawStepHeader(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  stepNum: number | undefined,
  title: string,
  locale: 'el' | 'en'
): void {
  const badgeR = 11;
  const cx = x + badgeR;
  const cy = y - 14;
  if (typeof stepNum === 'number') {
    ctx.save();
    ctx.fillStyle = NAVY;
    ctx.beginPath();
    ctx.arc(cx, cy, badgeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 11px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(stepNum), cx, cy + 0.5);
    ctx.restore();
  }
  ctx.save();
  ctx.fillStyle = NAVY;
  ctx.font = '800 12.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const prefix =
    typeof stepNum === 'number'
      ? locale === 'el'
        ? `Βήμα ${stepNum} · `
        : `Step ${stepNum} · `
      : '';
  const textX = typeof stepNum === 'number' ? x + badgeR * 2 + 8 : x;
  const maxTextW = Math.max(80, w - (textX - x));
  let fullTitle = `${prefix}${title || ''}`.trim();
  while (fullTitle.length > 6 && ctx.measureText(fullTitle).width > maxTextW) {
    fullTitle = fullTitle.slice(0, -2).trimEnd() + '…';
  }
  ctx.fillText(fullTitle, textX, cy + 0.5);
  ctx.restore();
}

function drawCardShell(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  ctx.save();
  ctx.shadowColor = 'rgba(27, 42, 74, 0.08)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  roundedRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = CARD_BG;
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundedRect(ctx, x, y, w, h, 12);
  ctx.strokeStyle = BORDER;
  ctx.lineWidth = 1.15;
  ctx.stroke();
  ctx.restore();
}

function drawSpringIllustration(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  ctx.save();
  // Ceiling bar
  const spX = x + w * 0.25;
  const topY = y + 14;
  ctx.strokeStyle = NAVY;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(spX - 24, topY);
  ctx.lineTo(spX + 24, topY);
  ctx.stroke();

  // Zigzag spring
  ctx.strokeStyle = NAVY_MID;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(spX, topY);
  const coils = 7;
  const springH = Math.min(62, h * 0.44);
  for (let i = 1; i <= coils; i++) {
    const cy = topY + (springH / coils) * i;
    const dx = i === coils ? 0 : i % 2 === 1 ? -9 : 9;
    ctx.lineTo(spX + dx, cy);
  }
  ctx.stroke();

  // Mass box
  const massW = 36;
  const massH = 26;
  const massY = topY + springH;
  roundedRect(ctx, spX - massW / 2, massY, massW, massH, 5);
  ctx.fillStyle = TINT_BLUE;
  ctx.fill();
  ctx.strokeStyle = NAVY;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = NAVY;
  ctx.font = '700 10px -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('m', spX, massY + massH / 2);

  // Sine wave y(t) on the right side
  const gx = x + w * 0.48;
  const gy = y + h * 0.5;
  const gw = w * 0.44;
  const amp = Math.min(24, h * 0.22);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(gx, gy);
  ctx.lineTo(gx + gw, gy);
  ctx.moveTo(gx, gy - amp - 8);
  ctx.lineTo(gx, gy + amp + 8);
  ctx.stroke();

  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const px = gx + t * gw;
    const py = gy - Math.sin(t * Math.PI * 2.5) * amp;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();
}

function drawAiAnimationCardForPdf(
  ctx: CanvasRenderingContext2D,
  anim: AiAnimationObject
): void {
  const { x, y, width: w, height: h } = anim;
  drawCardShell(ctx, x, y, w, h);

  // Header bar
  ctx.save();
  ctx.fillStyle = NAVY;
  ctx.font = '800 11.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  let title = anim.title || 'Προσομοίωση (ExplainBoards)';
  while (title.length > 8 && ctx.measureText(title).width > w - 102) {
    title = title.slice(0, -2).trimEnd() + '…';
  }
  ctx.fillText(`✦ ${title}`, x + 12, y + 18);

  // Interactive badge
  const badgeW = 72;
  roundedRect(ctx, x + w - badgeW - 10, y + 9, badgeW, 18, 5);
  ctx.fillStyle = TINT_BLUE;
  ctx.fill();
  ctx.strokeStyle = '#c8d6e5';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.fillStyle = NAVY_MID;
  ctx.font = '700 9.5px -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Διαδραστικό', x + w - badgeW / 2 - 10, y + 18);

  // Divider
  ctx.strokeStyle = '#ece6db';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 10, y + 32);
  ctx.lineTo(x + w - 10, y + 32);
  ctx.stroke();

  // Inner illustration area
  const innerY = y + 36;
  const innerH = Math.max(70, h - 66);
  drawSpringIllustration(ctx, x + 10, innerY, w - 20, innerH);

  // Footer caption
  ctx.fillStyle = MUTED;
  ctx.font = '600 9.5px -apple-system, sans-serif';
  ctx.textAlign = 'left';
  const sub = anim.subtitle || 'Διαδραστική προσομοίωση — διαθέσιμη στο Ζωντανό Φύλλο Εργασίας';
  const lines = wrapTextLines(ctx, sub, w - 24, 1);
  if (lines[0]) {
    ctx.fillText(lines[0], x + 12, y + h - 14);
  }
  ctx.restore();
}

async function drawYouTubeOrEmbedBlock(
  ctx: CanvasRenderingContext2D,
  block: YouTubeVideoWorksheetBlock,
  x: number,
  y: number,
  w: number,
  h: number
): Promise<void> {
  drawCardShell(ctx, x, y, w, h);
  const pad = 10;
  const innerX = x + pad;
  const innerY = y + pad;
  const innerW = w - pad * 2;
  const innerH = Math.max(96, h - pad * 2);
  const provider = detectEmbedProvider(block.youtubeUrl);

  if (provider.kind === 'youtube') {
    const vid = extractYouTubeId(block.youtubeUrl, block.videoId);
    const thumbUrl = vid ? `https://i.ytimg.com/vi/${vid}/hqdefault.jpg` : '';
    const img = thumbUrl ? await loadCorsImage(thumbUrl) : null;

    ctx.save();
    roundedRect(ctx, innerX, innerY, innerW, innerH, 9);
    ctx.clip();
    if (img) {
      // Cover-fit thumbnail inside frame
      const imgRatio = img.width / Math.max(1, img.height);
      const boxRatio = innerW / Math.max(1, innerH);
      let dw = innerW;
      let dh = innerH;
      let dx = innerX;
      let dy = innerY;
      if (imgRatio > boxRatio) {
        dw = innerH * imgRatio;
        dx = innerX - (dw - innerW) / 2;
      } else {
        dh = innerW / imgRatio;
        dy = innerY - (dh - innerH) / 2;
      }
      ctx.drawImage(img, dx, dy, dw, dh);
      // Subtle dark scrim for crisp play button contrast
      ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
      ctx.fillRect(innerX, innerY, innerW, innerH);
    } else {
      const grad = ctx.createLinearGradient(innerX, innerY, innerX + innerW, innerY + innerH);
      grad.addColorStop(0, '#1b2a4a');
      grad.addColorStop(1, '#2b4772');
      ctx.fillStyle = grad;
      ctx.fillRect(innerX, innerY, innerW, innerH);
    }

    // Centered Navy Play circle
    const cx = innerX + innerW / 2;
    const cy = innerY + innerH / 2;
    const pr = Math.min(24, Math.max(16, innerH * 0.14));
    ctx.fillStyle = 'rgba(27, 42, 74, 0.90)';
    ctx.beginPath();
    ctx.arc(cx, cy, pr, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(cx - pr * 0.28, cy - pr * 0.4);
    ctx.lineTo(cx + pr * 0.46, cy);
    ctx.lineTo(cx - pr * 0.28, cy + pr * 0.4);
    ctx.closePath();
    ctx.fill();

    // Bottom YouTube pill caption
    const barH = 22;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fillRect(innerX, innerY + innerH - barH, innerW, barH);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 9.5px -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      `▶ YouTube · ${block.title || (vid ? `youtu.be/${vid}` : 'Video')}`.slice(0, 56),
      innerX + 8,
      innerY + innerH - barH / 2
    );
    ctx.restore();
    return;
  }

  // Branded Interactive Embed Preview (PhET / GeoGebra / Desmos / Generic)
  ctx.save();
  roundedRect(ctx, innerX, innerY, innerW, innerH, 9);
  ctx.fillStyle = '#f8fafc';
  ctx.fill();
  ctx.strokeStyle = '#d5dfea';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Subtle lab grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
  ctx.lineWidth = 0.7;
  for (let gx = innerX + 20; gx < innerX + innerW; gx += 20) {
    ctx.beginPath();
    ctx.moveTo(gx, innerY + 30);
    ctx.lineTo(gx, innerY + innerH - 26);
    ctx.stroke();
  }
  for (let gy = innerY + 46; gy < innerY + innerH - 26; gy += 20) {
    ctx.beginPath();
    ctx.moveTo(innerX, gy);
    ctx.lineTo(innerX + innerW, gy);
    ctx.stroke();
  }

  // Top provider banner
  roundedRect(ctx, innerX + 8, innerY + 8, Math.min(innerW - 16, 190), 20, 5);
  ctx.fillStyle = provider.kind === 'phet' ? '#1b2a4a' : provider.kind === 'geogebra' ? '#234978' : '#4a6278';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 9.5px -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(provider.label, innerX + 16, innerY + 18);

  // Center illustration
  if (provider.kind === 'phet') {
    drawSpringIllustration(ctx, innerX + 12, innerY + 32, innerW - 24, Math.max(70, innerH - 64));
  } else {
    // Coordinate graph preview for GeoGebra / Desmos / Generic
    const cx = innerX + innerW * 0.5;
    const cy = innerY + innerH * 0.52;
    const rw = Math.min(180, innerW * 0.65);
    const rh = Math.min(72, innerH * 0.42);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx - rw / 2, cy);
    ctx.lineTo(cx + rw / 2, cy);
    ctx.moveTo(cx, cy - rh / 2);
    ctx.lineTo(cx, cy + rh / 2);
    ctx.stroke();
    ctx.strokeStyle = NAVY_MID;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cx - rw / 2 + 12, cy + rh * 0.34);
    ctx.lineTo(cx + rw / 2 - 12, cy - rh * 0.36);
    ctx.stroke();
  }

  // Bottom URL & live hint bar
  ctx.fillStyle = TINT_BLUE;
  ctx.fillRect(innerX + 1, innerY + innerH - 25, innerW - 2, 24);
  ctx.fillStyle = NAVY;
  ctx.font = '700 9.5px -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const hint =
    block.locale === 'el'
      ? `🌐 ${provider.host} · Διαδραστική εφαρμογή (άνοιγμα στο Live PDF)`
      : `🌐 ${provider.host} · Interactive embed (open in Live PDF)`;
  ctx.fillText(hint.slice(0, 62), innerX + 10, innerY + innerH - 13);
  ctx.restore();
}

function drawVariableControlBlock(
  ctx: CanvasRenderingContext2D,
  block: VariableControlWorksheetBlock,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  drawCardShell(ctx, x, y, w, h);
  const pad = 14;
  const isEl = block.locale === 'el';
  ctx.save();
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';

  // Prompt
  ctx.font = '600 11px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillStyle = '#1b2a4a';
  const promptText = block.prompt || (isEl ? 'Στρατηγική Ελέγχου Μεταβλητών' : 'Variable Control Strategy');
  ctx.fillText(promptText.slice(0, 86), x + pad, y + pad);

  // Measured variable box on right
  const rightW = Math.min(185, Math.max(120, Math.round(w * 0.32)));
  const leftW = w - pad * 3 - rightW;
  const topY = y + pad + 22;

  ctx.fillStyle = '#f0fdfa';
  ctx.strokeStyle = '#5eead4';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(x + pad * 2 + leftW, topY, rightW, 66, 8);
  ctx.fill();
  ctx.stroke();

  ctx.font = '700 9px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillStyle = '#0f766e';
  ctx.fillText(isEl ? 'ΜΕΤΡΩ (ΑΠΟΤΕΛΕΣΜΑ)' : 'MEASURE (RESULT)', x + pad * 2 + leftW + 10, topY + 10);

  ctx.font = '700 12px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillStyle = '#134e4a';
  const measuredLabel = `${block.measuredName}${block.measuredUnit ? ` (${block.measuredUnit})` : ''}`;
  ctx.fillText(measuredLabel.slice(0, 26), x + pad * 2 + leftW + 10, topY + 28);

  // Variable rows on left
  let curY = topY;
  const rowH = 44;
  for (const v of block.variables) {
    if (curY + rowH > y + h - 10) break;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#dfd8cb';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x + pad, curY, leftW, rowH - 6, 8);
    ctx.fill();
    ctx.stroke();

    ctx.font = '700 11px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillStyle = '#1b2a4a';
    const vTitle = `${v.name}${v.unit ? ` (${v.unit})` : ''}`;
    ctx.fillText(vTitle.slice(0, 34), x + pad + 10, curY + 7);

    ctx.font = '500 9.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillStyle = '#64748b';
    const valsLine = `${isEl ? 'Τιμές:' : 'Values:'} ${v.sliderValues.join(' · ')}`;
    ctx.fillText(valsLine.slice(0, 48), x + pad + 10, curY + 22);

    curY += rowH;
  }

  ctx.restore();
}

function drawHypothesisPuzzleBlock(
  ctx: CanvasRenderingContext2D,
  block: HypothesisPuzzleWorksheetBlock,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  drawCardShell(ctx, x, y, w, h);
  const pad = 14;
  let curX = x + pad;
  let curY = y + pad;
  const chipH = 26;

  // 1. Puzzle sentence slots
  ctx.save();
  ctx.font = '700 11px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const p of block.pieces) {
    const isFixed = p.role === 'fixed';
    const label = isFixed
      ? p.text
      : p.role === 'verb'
        ? block.locale === 'el'
          ? '… μεταβολή …'
          : '… change …'
        : block.locale === 'el'
          ? '… μέγεθος …'
          : '… variable …';
    const cw = Math.max(52, Math.ceil(ctx.measureText(label).width) + 20);
    if (curX + cw > x + w - pad) {
      curX = x + pad;
      curY += chipH + 8;
    }
    roundedRect(ctx, curX, curY, cw, chipH, 6);
    if (isFixed) {
      ctx.fillStyle = NAVY;
      ctx.fill();
      ctx.fillStyle = '#ffffff';
    } else {
      ctx.fillStyle = p.role === 'verb' ? TINT_BLUE : TINT_WARM;
      ctx.fill();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = p.role === 'verb' ? '#9cb3cb' : '#cfc5b4';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = MUTED;
    }
    ctx.fillText(label, curX + cw / 2, curY + chipH / 2 + 0.5);
    curX += cw + 6;
  }

  // 2. Word bank chips underneath
  const bankY = curY + chipH + 16;
  if (bankY + 28 < y + h - 8) {
    const verbs = Array.from(
      new Set([
        ...block.pieces.filter((p) => p.role === 'verb').map((p) => p.text),
        ...(block.verbAlternatives || []),
      ])
    );
    const vars = Array.from(
      new Set([
        ...block.pieces.filter((p) => p.role === 'variable').map((p) => p.text),
        ...(block.variableAlternatives || []),
      ])
    );
    const midX = x + w * 0.5;
    ctx.fillStyle = MUTED;
    ctx.font = '800 8.5px -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(block.locale === 'el' ? 'ΜΕΤΑΒΟΛΗ (ΡΗΜΑΤΑ)' : 'VERBS / CHANGE', x + pad, bankY);
    ctx.fillText(block.locale === 'el' ? 'ΜΕΤΑΒΛΗΤΕΣ / ΜΕΓΕΘΗ' : 'VARIABLES', midX + 6, bankY);

    const drawChips = (words: string[], startX: number, maxRight: number, fill: string, stroke: string) => {
      let cx = startX;
      let cy = bankY + 10;
      ctx.font = '700 10.5px -apple-system, sans-serif';
      ctx.textAlign = 'center';
      for (const word of words) {
        const cw = Math.max(46, Math.ceil(ctx.measureText(word).width) + 16);
        if (cx + cw > maxRight) {
          cx = startX;
          cy += 26;
        }
        if (cy + 22 > y + h - 10) break;
        roundedRect(ctx, cx, cy, cw, 22, 6);
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = NAVY;
        ctx.fillText(word, cx + cw / 2, cy + 11.5);
        cx += cw + 6;
      }
    };
    drawChips(verbs, x + pad, midX - 8, TINT_BLUE, '#bfd0e2');
    drawChips(vars, midX + 6, x + w - pad, TINT_WARM, '#d6cdc0');
  }
  ctx.restore();
}

function drawDataTableBlock(
  ctx: CanvasRenderingContext2D,
  block: DataTableWorksheetBlock,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  drawCardShell(ctx, x, y, w, h);
  const pad = 12;
  const cols = block.columns.length > 0 ? block.columns : ['x', 'y'];
  const colW = (w - pad * 2) / cols.length;
  const headerH = 26;
  const rows = block.rows || [];
  const rowH = Math.min(28, Math.max(20, (h - pad * 2 - headerH) / Math.max(1, rows.length)));

  ctx.save();
  // Header row
  roundedRect(ctx, x + pad, y + pad, w - pad * 2, headerH, 6);
  ctx.fillStyle = TINT_BLUE;
  ctx.fill();
  ctx.strokeStyle = '#cfdbe8';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = NAVY;
  ctx.font = '800 11px -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  cols.forEach((col, ci) => {
    ctx.fillText(col, x + pad + colW * (ci + 0.5), y + pad + headerH / 2);
  });

  // Data rows
  rows.forEach((row, ri) => {
    const ry = y + pad + headerH + ri * rowH;
    if (ry + rowH > y + h - 4) return;
    ctx.strokeStyle = '#e7e1d6';
    ctx.lineWidth = 0.9;
    ctx.strokeRect(x + pad, ry, w - pad * 2, rowH);
    cols.forEach((_, ci) => {
      const cx = x + pad + ci * colW;
      if (ci > 0) {
        ctx.beginPath();
        ctx.moveTo(cx, ry);
        ctx.lineTo(cx, ry + rowH);
        ctx.stroke();
      }
      const cell = row.cells[ci];
      if (cell?.locked && cell.value) {
        ctx.fillStyle = NAVY;
        ctx.font = '700 11px -apple-system, sans-serif';
        ctx.fillText(cell.value, cx + colW / 2, ry + rowH / 2);
      } else {
        roundedRect(ctx, cx + 8, ry + 4, colW - 16, rowH - 8, 4);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = '#d6cfc2';
        ctx.stroke();
      }
    });
  });
  ctx.restore();
}

function drawGraphAxesAndPoints(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  xLabel: string,
  yLabel: string,
  xMax: number,
  yMax: number,
  xStep?: number,
  yStep?: number,
  points: Array<{ x: number; y: number }> = []
): void {
  const padL = 38;
  const padR = 16;
  const padT = 22;
  const padB = 30;
  const gx = x + padL;
  const gy = y + padT;
  const gw = Math.max(60, w - padL - padR);
  const gh = Math.max(60, h - padT - padB);

  const safeXMax = Math.max(0.1, xMax || 10);
  const safeYMax = Math.max(0.1, yMax || 10);
  const xTicks = computeNiceAxisTicks(safeXMax, xStep);
  const yTicks = computeNiceAxisTicks(safeYMax, yStep);

  ctx.save();
  // Grid lines
  ctx.strokeStyle = '#e5dfd4';
  ctx.lineWidth = 0.8;
  ctx.setLineDash([3, 3]);
  for (const xv of xTicks) {
    const px = gx + (xv / safeXMax) * gw;
    ctx.beginPath();
    ctx.moveTo(px, gy);
    ctx.lineTo(px, gy + gh);
    ctx.stroke();
  }
  for (const yv of yTicks) {
    const py = gy + gh - (yv / safeYMax) * gh;
    ctx.beginPath();
    ctx.moveTo(gx, py);
    ctx.lineTo(gx + gw, py);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Axes
  ctx.strokeStyle = NAVY;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(gx, gy);
  ctx.lineTo(gx, gy + gh);
  ctx.lineTo(gx + gw, gy + gh);
  ctx.stroke();

  // Tick labels
  ctx.fillStyle = MUTED;
  ctx.font = '600 9.5px -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (const xv of xTicks) {
    const px = gx + (xv / safeXMax) * gw;
    ctx.fillText(String(xv), px, gy + gh + 4);
  }
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (const yv of yTicks) {
    const py = gy + gh - (yv / safeYMax) * gh;
    ctx.fillText(String(yv), gx - 5, py);
  }

  // Axis names
  ctx.fillStyle = NAVY;
  ctx.font = '800 10px -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText(yLabel || 'y', gx - 18, gy - 4);
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText(xLabel || 'x', gx + gw, y + h - 4);

  // Plotted reference points
  for (const pt of points) {
    const px = gx + Math.max(0, Math.min(1, pt.x / safeXMax)) * gw;
    const py = gy + gh - Math.max(0, Math.min(1, pt.y / safeYMax)) * gh;
    ctx.fillStyle = NAVY_MID;
    ctx.beginPath();
    ctx.arc(px, py, 3.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawGraphBlock(
  ctx: CanvasRenderingContext2D,
  block: GraphWorksheetBlock,
  page: NotePage,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  drawCardShell(ctx, x, y, w, h);
  const pts: Array<{ x: number; y: number }> = [];
  if (block.linkedTableId) {
    const tbl = (page.worksheetBlocks || []).find(
      (b): b is DataTableWorksheetBlock => b.id === block.linkedTableId && b.kind === 'data-table'
    );
    if (tbl) {
      const xi = block.xColIdx ?? 0;
      const yi = block.yColIdx ?? 1;
      for (const r of tbl.rows || []) {
        const cx = r.cells[xi];
        const cy = r.cells[yi];
        if (cx?.locked && cy?.locked) {
          const xv = parseFloat(cx.value.replace(',', '.'));
          const yv = parseFloat(cy.value.replace(',', '.'));
          if (Number.isFinite(xv) && Number.isFinite(yv)) pts.push({ x: xv, y: yv });
        }
      }
    }
  } else if (block.standalonePoints) {
    for (const sp of block.standalonePoints) {
      if (sp.locked) pts.push({ x: sp.x, y: sp.y });
    }
  }
  drawGraphAxesAndPoints(
    ctx,
    x + 6,
    y + 6,
    w - 12,
    h - 12,
    block.xLabel,
    block.yLabel,
    block.xMax,
    block.yMax,
    block.xStep,
    block.yStep,
    pts
  );
}

function drawTableGraphBlock(
  ctx: CanvasRenderingContext2D,
  block: TableGraphWorksheetBlock,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  drawCardShell(ctx, x, y, w, h);
  const splitW = Math.round(w * 0.44);
  const pts = (block.rows || [])
    .filter((r) => r.locked)
    .map((r) => ({ x: r.x, y: r.yExpected }));
  drawGraphAxesAndPoints(
    ctx,
    x + splitW,
    y + 6,
    w - splitW - 6,
    h - 12,
    block.xLabel,
    block.yLabel,
    block.xMax,
    block.yMax,
    block.xStep,
    block.yStep,
    pts
  );
  // Compact table on left
  const fakeTable: DataTableWorksheetBlock = {
    ...block,
    kind: 'data-table',
    columns: [block.xLabel || 'x', block.yLabel || 'y'],
    rows: (block.rows || []).map((r) => ({
      id: r.id,
      cells: [
        { value: String(r.x), locked: true },
        { value: String(r.yExpected), locked: Boolean(r.locked) },
      ],
    })),
  };
  drawDataTableBlock(ctx, fakeTable, x, y, splitW, h);
}

function drawMultipleChoiceBlock(
  ctx: CanvasRenderingContext2D,
  block: MultipleChoiceWorksheetBlock,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  drawCardShell(ctx, x, y, w, h);
  const pad = 14;
  const fontFamily = resolveBlockFontCss(block.fontFamily);
  ctx.save();
  ctx.fillStyle = block.titleColor || NAVY;
  ctx.font = `${block.isBold === false ? '500' : '700'} 13px ${fontFamily}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const promptLines = wrapTextLines(ctx, block.prompt || '', w - pad * 2, 4);
  let curY = y + pad;
  for (const ln of promptLines) {
    ctx.fillText(ln, x + pad, curY);
    curY += 18;
  }
  curY += 8;

  const letters = block.locale === 'el' ? ['Α', 'Β', 'Γ', 'Δ', 'Ε', 'ΣΤ'] : ['A', 'B', 'C', 'D', 'E', 'F'];
  const isStack = block.layout === 'stack';
  const cols = isStack ? 1 : 2;
  const gap = 8;
  const optW = (w - pad * 2 - gap * (cols - 1)) / cols;
  const optH = 28;

  ctx.font = `600 11.5px ${fontFamily}`;
  ctx.textBaseline = 'middle';
  (block.options || []).forEach((opt, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const ox = x + pad + col * (optW + gap);
    const oy = curY + row * (optH + gap);
    if (oy + optH > y + h - 6) return;
    roundedRect(ctx, ox, oy, optW, optH, 7);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#d6cfc2';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = NAVY;
    const label = `${letters[idx] || idx + 1}. ${opt.text}`;
    ctx.fillText(label.slice(0, isStack ? 76 : 36), ox + 10, oy + optH / 2);
  });
  ctx.restore();
}

function drawTrueFalseBlock(
  ctx: CanvasRenderingContext2D,
  block: TrueFalseWorksheetBlock,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  drawCardShell(ctx, x, y, w, h);
  const pad = 14;
  const fontFamily = resolveBlockFontCss(block.fontFamily);
  ctx.save();
  ctx.fillStyle = block.titleColor || NAVY;
  ctx.font = `${block.isBold === false ? '500' : '700'} 13px ${fontFamily}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const lines = wrapTextLines(ctx, block.statement || '', w - pad * 2, 4);
  let curY = y + pad;
  for (const ln of lines) {
    ctx.fillText(ln, x + pad, curY);
    curY += 18;
  }
  curY += 10;

  const gap = 10;
  const btnW = (w - pad * 2 - gap) / 2;
  const btnH = 28;
  const labels = block.locale === 'el' ? ['✓ Σωστό', '✕ Λάθος'] : ['✓ True', '✕ False'];
  ctx.font = '700 11.5px -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  labels.forEach((lbl, i) => {
    const bx = x + pad + i * (btnW + gap);
    roundedRect(ctx, bx, curY, btnW, btnH, 7);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#d6cfc2';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = NAVY;
    ctx.fillText(lbl, bx + btnW / 2, curY + btnH / 2);
  });
  ctx.restore();
}

function drawClozeDragBlock(
  ctx: CanvasRenderingContext2D,
  block: ClozeDragWorksheetBlock,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  drawCardShell(ctx, x, y, w, h);
  const pad = 14;
  const fontFamily = resolveBlockFontCss(block.fontFamily);
  const blanks: string[] = [];
  const displaySentence = (block.template || '').replace(/\[([^\]]+)\]/g, (_, word) => {
    blanks.push(word.trim());
    return '  [  ________  ]  ';
  });

  ctx.save();
  ctx.fillStyle = block.titleColor || NAVY;
  ctx.font = `${block.isBold === false ? '500' : '700'} 12.5px ${fontFamily}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const lines = wrapTextLines(ctx, displaySentence, w - pad * 2, 4);
  let curY = y + pad;
  for (const ln of lines) {
    ctx.fillText(ln, x + pad, curY);
    curY += 20;
  }

  // Word bank pills
  curY += 10;
  const bank = Array.from(new Set([...blanks, ...(block.distractors || [])]));
  let cx = x + pad;
  ctx.font = '700 10.5px -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const word of bank) {
    const cw = Math.max(46, Math.ceil(ctx.measureText(word).width) + 18);
    if (cx + cw > x + w - pad) {
      cx = x + pad;
      curY += 28;
    }
    if (curY + 22 > y + h - 8) break;
    roundedRect(ctx, cx, curY, cw, 22, 6);
    ctx.fillStyle = TINT_BLUE;
    ctx.fill();
    ctx.strokeStyle = '#c5d4e3';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = NAVY;
    ctx.fillText(word, cx + cw / 2, curY + 11.5);
    cx += cw + 6;
  }
  ctx.restore();
}

function drawStudentUploadBlock(
  ctx: CanvasRenderingContext2D,
  block: StudentUploadWorksheetBlock,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  drawCardShell(ctx, x, y, w, h);
  const pad = 14;
  const fontFamily = resolveBlockFontCss(block.fontFamily);
  ctx.save();
  ctx.fillStyle = block.titleColor || NAVY;
  ctx.font = `${block.isBold === false ? '500' : '700'} 12.5px ${fontFamily}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const lines = wrapTextLines(ctx, block.prompt || '', w - pad * 2, 3);
  let curY = y + pad;
  for (const ln of lines) {
    ctx.fillText(ln, x + pad, curY);
    curY += 18;
  }
  curY += 8;

  // Dashed answer box with subtle writing lines
  const boxH = Math.max(46, y + h - curY - pad);
  roundedRect(ctx, x + pad, curY, w - pad * 2, boxH, 8);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = '#c9c1b2';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.setLineDash([]);

  // Subtle horizontal lines for handwritten print response
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.55)';
  ctx.lineWidth = 0.8;
  for (let ly = curY + 22; ly < curY + boxH - 8; ly += 20) {
    ctx.beginPath();
    ctx.moveTo(x + pad + 12, ly);
    ctx.lineTo(x + w - pad - 12, ly);
    ctx.stroke();
  }
  ctx.fillStyle = SLATE;
  ctx.font = '600 9.5px -apple-system, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText(
    block.locale === 'el' ? 'Χώρος απάντησης μαθητή' : 'Student response area',
    x + w - pad - 8,
    curY + boxH - 5
  );
  ctx.restore();
}

/**
 * Renders all `page.aiAnimations` and `page.worksheetBlocks` onto the exported PDF page canvas.
 */
export async function drawPageWorksheetBlocksForPdf(
  ctx: CanvasRenderingContext2D,
  page: NotePage,
  notebook: Notebook,
  visibleLayerIds: Set<string>
): Promise<void> {
  const animations = (page.aiAnimations || []).filter(
    (a) => !(visibleLayerIds.size > 0 && a.layerId && !visibleLayerIds.has(a.layerId))
  );
  for (const anim of animations) {
    try {
      drawAiAnimationCardForPdf(ctx, anim);
    } catch {
      // ignore animation card error
    }
  }

  const blocks = (page.worksheetBlocks || []).filter(
    (b) => !(visibleLayerIds.size > 0 && b.layerId && !visibleLayerIds.has(b.layerId))
  );
  if (blocks.length === 0) return;

  const wsIndex = computeNotebookWorksheetIndex(notebook.pages, blocks[0]?.locale || 'el');
  const sorted = [...blocks].sort((a, b) => a.y - b.y || a.x - b.x);

  for (const block of sorted) {
    const scale = typeof block.scale === 'number' && Number.isFinite(block.scale) ? block.scale : 1;
    const x = block.x;
    const y = block.y;
    const w = block.width;
    const h = block.height;

    ctx.save();
    if (scale !== 1) {
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.translate(-x, -y);
    }

    if (block.kind === 'section-header') {
      const label = (block.title || (block.locale === 'el' ? 'Ενότητα' : 'Section')).trim();
      ctx.font = '800 12.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      const pillW = Math.min(w, Math.max(96, Math.ceil(ctx.measureText(label).width) + 28));
      roundedRect(ctx, x, y + 6, pillW, 26, 7);
      ctx.fillStyle = NAVY;
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, x + pillW / 2, y + 19.5);

      ctx.strokeStyle = '#dfd8cb';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x + pillW + 10, y + 19);
      ctx.lineTo(x + w, y + 19);
      ctx.stroke();
      ctx.restore();
      continue;
    }

    const stepNum = wsIndex.numberByBlockId[block.id];
    drawStepHeader(ctx, x, y, w, stepNum, block.title, block.locale);

    switch (block.kind) {
      case 'youtube-video':
        await drawYouTubeOrEmbedBlock(ctx, block, x, y, w, h);
        break;
      case 'hypothesis-puzzle':
        drawHypothesisPuzzleBlock(ctx, block, x, y, w, h);
        break;
      case 'variable-control':
        drawVariableControlBlock(ctx, block, x, y, w, h);
        break;
      case 'data-table':
        drawDataTableBlock(ctx, block, x, y, w, h);
        break;
      case 'graph':
        drawGraphBlock(ctx, block, page, x, y, w, h);
        break;
      case 'table-graph':
        drawTableGraphBlock(ctx, block, x, y, w, h);
        break;
      case 'multiple-choice':
        drawMultipleChoiceBlock(ctx, block, x, y, w, h);
        break;
      case 'true-false':
        drawTrueFalseBlock(ctx, block, x, y, w, h);
        break;
      case 'cloze-drag':
        drawClozeDragBlock(ctx, block, x, y, w, h);
        break;
      case 'student-upload':
        drawStudentUploadBlock(ctx, block, x, y, w, h);
        break;
    }
    ctx.restore();
  }
}
