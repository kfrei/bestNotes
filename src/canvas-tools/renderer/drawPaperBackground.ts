import type React from 'react';
import {
  A4_GRID_STEP_PX,
  getEffectivePaperColor,
  getPaperRuleColors,
  type PaperTemplateType,
} from '../../types/note';

/**
 * Zero-cost pure CSS background style matching `drawPaperBackground` pixel-for-pixel,
 * so virtualized / preview / frame-0 pages ALWAYS show crisp grid, ruled, cornell, or dotted
 * paper immediately on refresh and during fast scrolling (0 blank-paper flash, 0 VRAM).
 */
export function getPaperTemplateCssStyle(
  page: { template?: PaperTemplateType; paperColor?: string },
  hasImageOrPdfBg = false
): React.CSSProperties {
  if (hasImageOrPdfBg) {
    return { backgroundColor: '#ffffff' };
  }
  const template: PaperTemplateType = page.template || 'blank';
  const bgHex = getEffectivePaperColor({ template, paperColor: page.paperColor });
  const ruleColors = getPaperRuleColors(bgHex);
  const step = A4_GRID_STEP_PX;

  if (template === 'grid' || template === 'dark-grid') {
    return {
      backgroundColor: bgHex,
      backgroundImage: `linear-gradient(to right, ${ruleColors.grid} 1px, transparent 1px), linear-gradient(to bottom, ${ruleColors.grid} 1px, transparent 1px)`,
      backgroundSize: `${step}px ${step}px`,
      backgroundPosition: '-0.5px -0.5px',
    };
  }
  if (template === 'ruled' || template === 'cornell') {
    return {
      backgroundColor: bgHex,
      backgroundImage: `linear-gradient(to bottom, ${ruleColors.grid} 1px, transparent 1px)`,
      backgroundSize: '100% 29px',
      backgroundPosition: '0 0',
    };
  }
  if (template === 'dotted') {
    return {
      backgroundColor: bgHex,
      backgroundImage: `radial-gradient(circle, ${ruleColors.dot} 1.3px, transparent 1.3px)`,
      backgroundSize: `${step}px ${step}px`,
      backgroundPosition: `${Math.round(step / 2)}px ${Math.round(step / 2)}px`,
    };
  }
  return { backgroundColor: bgHex };
}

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
