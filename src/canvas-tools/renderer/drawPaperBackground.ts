import {
  A4_GRID_STEP_PX,
  getEffectivePaperColor,
  getPaperRuleColors,
  type PaperTemplateType,
} from '../../types/note';

/**
 * Pure 2D Canvas renderer for page paper background & rule lines
 * (grid, dark-grid, ruled, cornell, dotted, blank).
 */
export function drawPaperBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  template: PaperTemplateType,
  paperColor?: string
): void {
  ctx.save();
  const bgHex = getEffectivePaperColor({ template, paperColor });
  const ruleColors = getPaperRuleColors(bgHex);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, width, height);

  const gridColor = ruleColors.grid;
  const step = A4_GRID_STEP_PX;

  if (template === 'grid' || template === 'dark-grid') {
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = step; x < width; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = step; y < height; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();
  } else if (template === 'ruled' || template === 'cornell') {
    const lineStep = 29; // Divides 1334 (46*29) cleanly
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let y = lineStep * 3; y < height; y += lineStep) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();
    if (template === 'cornell') {
      ctx.strokeStyle = ruleColors.cornell;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(step * 10, lineStep * 3);
      ctx.lineTo(step * 10, height - lineStep * 5);
      ctx.moveTo(0, height - lineStep * 5);
      ctx.lineTo(width, height - lineStep * 5);
      ctx.stroke();
    }
  } else if (template === 'dotted') {
    ctx.fillStyle = ruleColors.dot;
    for (let x = step; x < width; x += step) {
      for (let y = step; y < height; y += step) {
        ctx.beginPath();
        ctx.arc(x, y, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}
