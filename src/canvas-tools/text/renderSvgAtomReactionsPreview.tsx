import React from 'react';
import type { AtomSimConfig } from '../../types/note';
import {
  getNaturalOuterOrbitRadiusPx,
  inferReactionFromCanvasAtoms,
  validateAndCorrectChemicalEquation,
} from '../../utils/periodicTableData';

/**
 * Renders visible chemical reaction equations (`page.atomSims` with `showReactionEquation`)
 * as lightweight SVG `<text>` elements for Library cards, Recently Opened mini-thumbs,
 * Page Thumbnails modal, and virtualized Editor pages.
 */
export function renderSvgAtomReactionsPreview(
  atomSims: AtomSimConfig[] | undefined
): React.ReactNode {
  if (!atomSims || atomSims.length === 0) return null;

  const visibleSims = atomSims.filter((aSim) => aSim.showReactionEquation);
  if (visibleSims.length === 0) return null;

  return visibleSims.map((aSim) => {
    const atoms = aSim.atoms || [];
    let minSimX = Infinity;
    let maxSimX = -Infinity;
    let minSimY = Infinity;
    for (const at of atoms) {
      const rOut = at.outerRadiusPx || getNaturalOuterOrbitRadiusPx(at.z);
      if (at.x - rOut < minSimX) minSimX = at.x - rOut;
      if (at.x + rOut > maxSimX) maxSimX = at.x + rOut;
      if (at.y - rOut < minSimY) minSimY = at.y - rOut;
    }

    const rScale = Math.max(0.55, Math.min(3.0, aSim.reactionScale || 1));
    const simCenterX =
      aSim.reactionBarX !== undefined
        ? aSim.reactionBarX
        : Number.isFinite(minSimX)
        ? (minSimX + maxSimX) / 2
        : 360;
    const topBarY =
      aSim.reactionBarY !== undefined
        ? aSim.reactionBarY
        : Number.isFinite(minSimY)
        ? Math.max(22, minSimY - 54)
        : 120;

    const rawForCheck =
      aSim.userRawReactionText ||
      aSim.reactionEquationText ||
      (atoms.length > 0 ? inferReactionFromCanvasAtoms(atoms.map((a) => a.z)).equationDisplay : '');
    if (!rawForCheck) return null;

    const chemVal = validateAndCorrectChemicalEquation(rawForCheck, aSim.reactionEquationText);
    const equationStr = chemVal.segments
      .map((sg) => {
        const t = sg.text.trim();
        if (t === '→' || t === '->' || t === '⟶') return '  ⟶  ';
        if (t === '+') return ' + ';
        return sg.text;
      })
      .join('')
      .replace(/\s{3,}/g, '  ')
      .trim();

    if (!equationStr) return null;

    const baseColor = aSim.reactionTextColor || '#0f172a';
    const charColors =
      Array.isArray(aSim.reactionCharColors) && aSim.reactionCharColors.length > 0
        ? aSim.reactionCharColors
        : null;

    let content: React.ReactNode = equationStr;
    if (charColors) {
      const runs: { text: string; color: string }[] = [];
      let cIdx = 0;
      for (const ch of Array.from(equationStr)) {
        const isWs = /\s/.test(ch);
        const col = isWs
          ? runs[runs.length - 1]?.color || baseColor
          : charColors[cIdx++] || baseColor;
        if (runs.length > 0 && runs[runs.length - 1].color === col) {
          runs[runs.length - 1].text += ch;
        } else {
          runs.push({ text: ch, color: col });
        }
      }
      content = runs.map((run, rIdx) => (
        <tspan key={rIdx} fill={run.color}>
          {run.text}
        </tspan>
      ));
    }

    return (
      <text
        key={`atom-rx-${aSim.id}`}
        x={Math.round(simCenterX)}
        y={Math.round(topBarY + 17 * rScale)}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={15.5 * rScale}
        fontWeight="700"
        fontFamily='-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
        fill={baseColor}
      >
        {content}
      </text>
    );
  });
}
