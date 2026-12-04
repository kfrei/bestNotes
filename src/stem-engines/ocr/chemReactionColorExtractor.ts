import type { StrokeObject } from '../../types/note';

interface StrokeSpan {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  cx: number;
  width: number;
  height: number;
  color: string;
  shapeType?: StrokeObject['shapeType'];
}

function getCharVisualWeight(ch: string): number {
  if (ch === ' ') return 0.72;
  if (ch === '+') return 1.1;
  if (ch === '→' || ch === '⟶') return 3.0;
  if ('()[]'.includes(ch)) return 0.45;
  if ('liI1.,'.includes(ch)) return 0.55;
  if (/[₀₁₂₃₄₅₆₇₈₉⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻0-9]/.test(ch)) return 0.62;
  if (/[a-z]/.test(ch)) return 0.76;
  return 1.05;
}

function pickStrokeColorAtX(spans: StrokeSpan[], targetX: number, fallbackColor: string): string {
  if (spans.length === 0) return fallbackColor;

  let bestCovering: StrokeSpan | null = null;
  let bestCoverDist = Infinity;
  let bestNearest: StrokeSpan | null = null;
  let bestNearDist = Infinity;

  for (const sp of spans) {
    const pad = Math.max(2.5, sp.width * 0.12);
    if (targetX >= sp.minX - pad && targetX <= sp.maxX + pad) {
      const dist = Math.abs(targetX - sp.cx);
      if (dist < bestCoverDist) {
        bestCoverDist = dist;
        bestCovering = sp;
      }
    }
    const edgeDist =
      targetX < sp.minX ? sp.minX - targetX : targetX > sp.maxX ? targetX - sp.maxX : 0;
    const score = edgeDist + Math.abs(targetX - sp.cx) * 0.08;
    if (score < bestNearDist) {
      bestNearDist = score;
      bestNearest = sp;
    }
  }

  return (bestCovering || bestNearest)?.color || fallbackColor;
}

function mapSegmentCharsToColors(
  segmentText: string,
  spans: StrokeSpan[],
  fallbackColor: string
): string[] {
  const normalized = segmentText.trim().replace(/\s+/g, ' ');
  if (!normalized) return [];
  const chars = Array.from(normalized);
  if (spans.length === 0) {
    return chars.filter((c) => !/\s/.test(c)).map(() => fallbackColor);
  }

  let minX = Infinity;
  let maxX = -Infinity;
  for (const sp of spans) {
    if (sp.minX < minX) minX = sp.minX;
    if (sp.maxX > maxX) maxX = sp.maxX;
  }
  const totalW = Math.max(1, maxX - minX);

  const weights = chars.map(getCharVisualWeight);
  const totalWeight = Math.max(
    0.01,
    weights.reduce((acc, w) => acc + w, 0)
  );

  const out: string[] = [];
  const nonWsChars: string[] = [];
  let accW = 0;
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const w = weights[i];
    if (!/\s/.test(ch)) {
      const frac = (accW + w * 0.5) / totalWeight;
      const targetX = minX + frac * totalW;
      out.push(pickStrokeColorAtX(spans, targetX, fallbackColor));
      nonWsChars.push(ch);
    }
    accW += w;
  }

  // Unify each IUPAC element token (`H₂`, `Cl`, `Na`, `Ba`, `Ca²⁺`, `O₄`) with its leading element letter's color
  // so narrow subscripts/lowercase letters on the boundary between two colored parts never pick up the neighbor's color!
  let k = 0;
  while (k < nonWsChars.length) {
    if (/[A-Z]/.test(nonWsChars[k])) {
      const elemCol = out[k];
      k++;
      while (k < nonWsChars.length && /[a-z₀₁₂₃₄₅₆₇₈₉⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]/.test(nonWsChars[k])) {
        out[k] = elemCol;
        k++;
      }
    } else {
      k++;
    }
  }

  return out;
}

/**
 * Extracts per-character colors from multi-color handwritten strokes for ChemOCR reactions
 * (e.g., red H, OH, H₂O alongside black Cl, Na, NaCl in `HCl + NaOH → NaCl + H₂O`).
 * Returns `charColors: undefined` if all strokes share a single uniform color.
 */
export function extractReactionCharColorsFromStrokes(
  strokes: StrokeObject[],
  equationText: string
): { baseColor: string; charColors?: string[] } {
  const spans: StrokeSpan[] = [];
  const colorWeights = new Map<string, { raw: string; score: number }>();

  for (const st of strokes) {
    if (!st.points || st.points.length === 0) continue;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const pt of st.points) {
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    }
    if (!Number.isFinite(minX)) continue;
    const width = Math.max(1, maxX - minX);
    const height = Math.max(1, maxY - minY);
    const color = st.color || '#0f172a';
    const norm = color.trim().toLowerCase();
    const prev = colorWeights.get(norm);
    colorWeights.set(norm, {
      raw: prev?.raw || color,
      score: (prev?.score || 0) + width + height * 0.5,
    });
    spans.push({
      minX,
      maxX,
      minY,
      maxY,
      cx: (minX + maxX) / 2,
      width,
      height,
      color,
      shapeType: st.shapeType,
    });
  }

  if (spans.length === 0) {
    return { baseColor: '#0f172a' };
  }

  // Pick dominant color as baseColor
  let baseColor = spans[0].color;
  let bestScore = -1;
  for (const entry of colorWeights.values()) {
    if (entry.score > bestScore) {
      bestScore = entry.score;
      baseColor = entry.raw;
    }
  }

  // Single-color handwriting → no per-character overrides needed
  if (colorWeights.size <= 1) {
    return { baseColor };
  }

  let allMinX = Infinity;
  let allMaxX = -Infinity;
  for (const sp of spans) {
    if (sp.minX < allMinX) allMinX = sp.minX;
    if (sp.maxX > allMaxX) allMaxX = sp.maxX;
  }
  const allW = Math.max(1, allMaxX - allMinX);

  const arrowSplit = equationText.split(/→|⟶|->|-->/);
  if (arrowSplit.length >= 2) {
    const lhsText = arrowSplit[0];
    const rhsText = arrowSplit.slice(1).join('→');

    // Locate the arrow stroke in the central horizontal zone (20%..80%)
    const midCandidates = spans.filter((sp) => {
      const frac = (sp.cx - allMinX) / allW;
      if (frac < 0.18 || frac > 0.82) return false;
      if (sp.shapeType === 'arrow') return true;
      return sp.width > sp.height * 1.75 && sp.width > allW * 0.045;
    });

    const arrowSpan =
      midCandidates.length > 0
        ? midCandidates.reduce((best, cur) => (cur.width > best.width ? cur : best), midCandidates[0])
        : null;

    if (arrowSpan) {
      const lhsSpans = spans.filter((sp) => sp !== arrowSpan && sp.cx < arrowSpan.minX + 4);
      const rhsSpans = spans.filter((sp) => sp !== arrowSpan && sp.cx > arrowSpan.maxX - 4);
      if (lhsSpans.length > 0 && rhsSpans.length > 0) {
        const lhsColors = mapSegmentCharsToColors(lhsText, lhsSpans, baseColor);
        const rhsColors = mapSegmentCharsToColors(rhsText, rhsSpans, baseColor);
        return {
          baseColor,
          charColors: [...lhsColors, arrowSpan.color, ...rhsColors],
        };
      }
    }
  }

  // Fallback: map full equation proportionally across all strokes
  const charColors = mapSegmentCharsToColors(
    equationText.replace(/-->|->|⟶/g, '→'),
    spans,
    baseColor
  );
  return { baseColor, charColors };
}
