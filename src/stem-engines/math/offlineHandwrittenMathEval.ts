import type { StrokeObject } from '../../types/note';

export interface OfflineMathEvalResult {
  ok: boolean;
  isVerticalColumn: boolean;
  expressionText: string;
  formattedResult: string;
  value: number;
  hasTrailingEquals: boolean;
  insertX: number;
  insertY: number;
  fontSize: number;
  color: string;
  reason?: string;
}

interface Pt {
  x: number;
  y: number;
}

interface BBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
}

interface Glyph {
  strokes: Pt[][];
  box: BBox;
  label?: string;
  confidence?: number;
}

function getStrokePts(s: StrokeObject): Pt[] {
  return (s.points || []).map((p: Pt) => ({ x: p.x, y: p.y }));
}

function computeBox(strokes: Pt[][]): BBox {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const pts of strokes) {
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
  }
  if (!Number.isFinite(minX)) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0, w: 0, h: 0, cx: 0, cy: 0 };
  }
  const w = maxX - minX;
  const h = maxY - minY;
  return { minX, minY, maxX, maxY, w, h, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
}

function resamplePts(pts: Pt[], n: number): Pt[] {
  if (pts.length === 0) return [];
  if (pts.length === 1) return Array.from({ length: n }, () => ({ ...pts[0] }));
  const lens: number[] = [0];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    lens.push(total);
  }
  if (total < 1e-4) return Array.from({ length: n }, () => ({ ...pts[0] }));
  const out: Pt[] = [];
  for (let k = 0; k < n; k++) {
    const target = (k / (n - 1)) * total;
    let idx = 1;
    while (idx < lens.length - 1 && lens[idx] < target) idx++;
    const prevL = lens[idx - 1];
    const segL = Math.max(1e-6, lens[idx] - prevL);
    const t = Math.max(0, Math.min(1, (target - prevL) / segL));
    out.push({
      x: pts[idx - 1].x + t * (pts[idx].x - pts[idx - 1].x),
      y: pts[idx - 1].y + t * (pts[idx].y - pts[idx - 1].y),
    });
  }
  return out;
}

/** Rasterizes normalized glyph strokes onto an N x N binary grid (with 1-cell border). */
function rasterizeGlyph(strokes: Pt[][], box: BBox, gridSize = 24): Uint8Array {
  const grid = new Uint8Array(gridSize * gridSize);
  const pad = 2;
  const inner = gridSize - pad * 2;
  const scale = Math.min(inner / Math.max(1, box.w), inner / Math.max(1, box.h));
  const ox = pad + (inner - box.w * scale) / 2;
  const oy = pad + (inner - box.h * scale) / 2;

  const mark = (gx: number, gy: number) => {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        // 4-connected + center thickening for clean topology
        if (Math.abs(dx) + Math.abs(dy) > 1) continue;
        const nx = gx + dx;
        const ny = gy + dy;
        if (nx >= 0 && nx < gridSize && ny >= 0 && ny < gridSize) {
          grid[ny * gridSize + nx] = 1;
        }
      }
    }
  };

  for (const raw of strokes) {
    const dense = resamplePts(raw, 48);
    for (let i = 0; i < dense.length; i++) {
      const gx = Math.round(ox + (dense[i].x - box.minX) * scale);
      const gy = Math.round(oy + (dense[i].y - box.minY) * scale);
      mark(gx, gy);
    }
  }
  return grid;
}

/** Counts enclosed background holes (loops) and returns their vertical centers in [0, 1]. */
function findEnclosedLoops(grid: Uint8Array, n: number): { count: number; centersY: number[] } {
  const visited = new Uint8Array(n * n);
  const queue: number[] = [];

  // Flood fill background starting from all border cells
  for (let i = 0; i < n; i++) {
    const top = i;
    const bot = (n - 1) * n + i;
    const left = i * n;
    const right = i * n + (n - 1);
    for (const idx of [top, bot, left, right]) {
      if (grid[idx] === 0 && !visited[idx]) {
        visited[idx] = 1;
        queue.push(idx);
      }
    }
  }
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const cx = cur % n;
    const cy = (cur / n) | 0;
    const neighbors = [
      cy > 0 ? cur - n : -1,
      cy < n - 1 ? cur + n : -1,
      cx > 0 ? cur - 1 : -1,
      cx < n - 1 ? cur + 1 : -1,
    ];
    for (const nb of neighbors) {
      if (nb >= 0 && grid[nb] === 0 && !visited[nb]) {
        visited[nb] = 1;
        queue.push(nb);
      }
    }
  }

  // Any remaining unvisited 0-cells are enclosed holes!
  const centersY: number[] = [];
  for (let idx = 0; idx < n * n; idx++) {
    if (grid[idx] === 0 && !visited[idx]) {
      const comp: number[] = [idx];
      visited[idx] = 1;
      let ch = 0;
      let sumY = 0;
      while (ch < comp.length) {
        const c = comp[ch++];
        const cx = c % n;
        const cy = (c / n) | 0;
        sumY += cy;
        const neighbors = [
          cy > 0 ? c - n : -1,
          cy < n - 1 ? c + n : -1,
          cx > 0 ? c - 1 : -1,
          cx < n - 1 ? c + 1 : -1,
        ];
        for (const nb of neighbors) {
          if (nb >= 0 && grid[nb] === 0 && !visited[nb]) {
            visited[nb] = 1;
            comp.push(nb);
          }
        }
      }
      if (comp.length >= 4) {
        centersY.push(sumY / comp.length / n);
      }
    }
  }
  return { count: centersY.length, centersY };
}

function countTransitions(arr: number[]): number {
  let c = 0;
  let inRun = false;
  for (const v of arr) {
    if (v > 0 && !inRun) {
      c++;
      inRun = true;
    } else if (v === 0) {
      inRun = false;
    }
  }
  return c;
}

function getRowCrossings(grid: Uint8Array, n: number, yNorm: number): number {
  const y = Math.max(0, Math.min(n - 1, Math.round(yNorm * (n - 1))));
  const row: number[] = [];
  for (let x = 0; x < n; x++) row.push(grid[y * n + x]);
  return countTransitions(row);
}

function getColCrossings(grid: Uint8Array, n: number, xNorm: number): number {
  const x = Math.max(0, Math.min(n - 1, Math.round(xNorm * (n - 1))));
  const col: number[] = [];
  for (let y = 0; y < n; y++) col.push(grid[y * n + x]);
  return countTransitions(col);
}

function regionDensity(
  grid: Uint8Array,
  n: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number
): number {
  const ix0 = Math.max(0, Math.floor(x0 * n));
  const iy0 = Math.max(0, Math.floor(y0 * n));
  const ix1 = Math.min(n, Math.ceil(x1 * n));
  const iy1 = Math.min(n, Math.ceil(y1 * n));
  let hits = 0;
  let total = 0;
  for (let y = iy0; y < iy1; y++) {
    for (let x = ix0; x < ix1; x++) {
      total++;
      if (grid[y * n + x] > 0) hits++;
    }
  }
  return total > 0 ? hits / total : 0;
}

/** Checks if a single stroke is a square root symbol `√` (down-up left hook + horizontal roof). */
function isSquareRootStroke(pts: Pt[], box: BBox): boolean {
  if (pts.length < 5 || box.w < 16 || box.h < 14) return false;
  // Find lowest point (valley of √)
  let minYIdx = 0;
  let valleyY = -Infinity;
  for (let i = 0; i < pts.length; i++) {
    if (pts[i].y > valleyY) {
      valleyY = pts[i].y;
      minYIdx = i;
    }
  }
  // Find top-corner peak after valley
  let peakIdx = minYIdx;
  let peakY = Infinity;
  for (let i = minYIdx; i < pts.length; i++) {
    if (pts[i].y < peakY) {
      peakY = pts[i].y;
      peakIdx = i;
    }
  }
  const valleyPt = pts[minYIdx];
  const peakPt = pts[peakIdx];
  const endPt = pts[pts.length - 1];
  const startPt = pts[0];
  const valleyRelX = (valleyPt.x - box.minX) / Math.max(1, box.w);
  const peakRelX = (peakPt.x - box.minX) / Math.max(1, box.w);
  const peakRelY = (peakPt.y - box.minY) / Math.max(1, box.h);
  const endRelX = (endPt.x - box.minX) / Math.max(1, box.w);
  const endRelY = (endPt.y - box.minY) / Math.max(1, box.h);
  const startRelY = (startPt.y - box.minY) / Math.max(1, box.h);

  return (
    valleyRelX < 0.45 &&
    startRelY > 0.2 &&
    startRelY < 0.85 &&
    peakRelX > valleyRelX &&
    peakRelX < 0.65 &&
    peakRelY < 0.25 &&
    endRelX > 0.72 &&
    endRelY < 0.35 &&
    endPt.x - peakPt.x > box.w * 0.35
  );
}

/** Classifies a single glyph (1 or 2 strokes) into digit/operator using topology + stroke geometry. */
function classifyGlyph(glyph: Glyph, lineHeight: number, lineTopY: number, lineBotY: number): string {
  const { strokes, box } = glyph;
  const aspect = box.w / Math.max(1, box.h);
  const relH = box.h / Math.max(1, lineHeight);

  // 1. Comma / decimal dot (small mark in lower half of line)
  if (strokes.length === 1 && relH < 0.48 && box.w < lineHeight * 0.45 && box.cy > lineTopY + lineHeight * 0.45) {
    return box.h > box.w * 1.15 || box.maxY > lineBotY - lineHeight * 0.05 ? ',' : '.';
  }

  // 2. Minus / horizontal bar
  if (strokes.length === 1 && aspect > 2.4 && box.h < lineHeight * 0.32) {
    return '-';
  }

  // 3. Multi-stroke operators: `+`, `=`, `×`
  if (strokes.length === 2) {
    const b0 = computeBox([strokes[0]]);
    const b1 = computeBox([strokes[1]]);
    const a0 = b0.w / Math.max(1, b0.h);
    const a1 = b1.w / Math.max(1, b1.h);
    // `=` two parallel horizontal bars
    if (a0 > 2.0 && a1 > 2.0 && Math.abs(b0.cy - b1.cy) > Math.max(b0.h, b1.h) * 0.6) {
      return '=';
    }
    // `+` one horizontal + one vertical bar intersecting near center
    const isH0 = a0 > 1.45 && a1 < 0.85;
    const isH1 = a1 > 1.45 && a0 < 0.85;
    if (isH0 || isH1) {
      const hBox = isH0 ? b0 : b1;
      const vBox = isH0 ? b1 : b0;
      if (
        Math.abs(hBox.cx - vBox.cx) < Math.max(hBox.w, vBox.h) * 0.45 &&
        Math.abs(hBox.cy - vBox.cy) < Math.max(hBox.w, vBox.h) * 0.45
      ) {
        return '+';
      }
    }
    // `5` written as body + top horizontal cap
    const topCap = b0.cy < b1.cy ? b0 : b1;
    const body = b0.cy < b1.cy ? b1 : b0;
    if (
      topCap.w / Math.max(1, topCap.h) > 1.2 &&
      topCap.h < box.h * 0.42 &&
      topCap.cy < box.minY + box.h * 0.32 &&
      body.h > box.h * 0.55
    ) {
      return '5';
    }
    // `4` written as L-shape + vertical stem
    if (
      (b0.h > box.h * 0.6 && b1.h > box.h * 0.6 && Math.abs(b0.cx - b1.cx) < box.w * 0.45) ||
      (b0.w > box.w * 0.55 && b1.h > box.h * 0.7)
    ) {
      const n = 24;
      const g = rasterizeGlyph(strokes, box, n);
      const loops = findEnclosedLoops(g, n);
      if (loops.count === 1 && loops.centersY[0] < 0.68) return '4';
      // Check if left-down-right + vertical right stem
      const s0 = strokes[0];
      const s1 = strokes[1];
      const vert = b0.h > b1.h ? s0 : s1;
      const vBox = computeBox([vert]);
      if (vBox.w / Math.max(1, vBox.h) < 0.45 && vBox.cx >= box.cx - box.w * 0.1) {
        return '4';
      }
    }
  }

  // 4. `1` (tall and narrow, single stroke)
  if (strokes.length === 1 && aspect < 0.44 && relH > 0.45) {
    return '1';
  }

  // 5. Parentheses `(` or `)`
  if (strokes.length === 1 && aspect < 0.48 && relH > 0.65) {
    const pts = strokes[0];
    const midX = pts[(pts.length / 2) | 0].x;
    const endsAvgX = (pts[0].x + pts[pts.length - 1].x) / 2;
    if (midX < endsAvgX - box.w * 0.25) return '(';
    if (midX > endsAvgX + box.w * 0.25) return ')';
  }

  // 6. Rasterize to 24x24 for topological loop + structural classification of digits 0-9
  const n = 24;
  const grid = rasterizeGlyph(strokes, box, n);
  const loops = findEnclosedLoops(grid, n);

  if (loops.count >= 2) {
    return '8';
  }

  if (loops.count === 1) {
    const ly = loops.centersY[0];
    // Distinguish 0, 6, 9, 4 (when closed triangle)
    const botRightBlank = regionDensity(grid, n, 0.55, 0.65, 1, 1);
    const topRightDens = regionDensity(grid, n, 0.58, 0, 1, 0.4);
    const botLeftDens = regionDensity(grid, n, 0, 0.6, 0.42, 1);

    if (ly < 0.46) {
      // Loop in upper half: 9 or 4
      if (botLeftDens < 0.12 && getColCrossings(grid, n, 0.7) >= 1) {
        // Check if upper loop has sharp L-angle (4) vs curved (9)
        if (strokes.length === 2) return '4';
        return '9';
      }
      return '9';
    }
    if (ly > 0.54) {
      // Loop in lower half: 6 or 4
      if (strokes.length === 2 || (topRightDens > 0.22 && getRowCrossings(grid, n, 0.25) === 2)) {
        return '4';
      }
      return '6';
    }
    // Center loop: 0 (unless very open bottom-left -> 9)
    if (botRightBlank < 0.08 && ly < 0.48) return '9';
    return '0';
  }

  // 0 loops: distinguish 1, 2, 3, 4, 5, 7 (and open 0/6/9)
  const pts = strokes[0];
  const res = resamplePts(pts, 24);
  const start = res[0];
  const end = res[res.length - 1];
  const startRelX = (start.x - box.minX) / Math.max(1, box.w);
  const startRelY = (start.y - box.minY) / Math.max(1, box.h);
  const endRelX = (end.x - box.minX) / Math.max(1, box.w);
  const endRelY = (end.y - box.minY) / Math.max(1, box.h);

  const topCross = getRowCrossings(grid, n, 0.22);
  const midCross = getRowCrossings(grid, n, 0.5);
  const botCross = getRowCrossings(grid, n, 0.8);
  const colMidCross = getColCrossings(grid, n, 0.5);

  const topLeftD = regionDensity(grid, n, 0, 0, 0.4, 0.35);
  const topRightD = regionDensity(grid, n, 0.6, 0, 1, 0.35);
  const midLeftD = regionDensity(grid, n, 0, 0.35, 0.35, 0.65);
  const midRightD = regionDensity(grid, n, 0.65, 0.35, 1, 0.65);
  const botLeftD = regionDensity(grid, n, 0, 0.7, 0.45, 1);
  const botRightD = regionDensity(grid, n, 0.55, 0.7, 1, 1);

  // `7`: strong top bar, almost empty bottom-right and bottom-left middle, ends at bottom
  if (
    topLeftD > 0.15 &&
    topRightD > 0.15 &&
    botRightD < 0.12 &&
    midLeftD < 0.14 &&
    endRelY > 0.65 &&
    colMidCross <= 2
  ) {
    return '7';
  }

  // `2`: ends at bottom-right (`endRelY > 0.75, endRelX > 0.55`), strong bottom bar, middle-left empty
  if (
    endRelY > 0.72 &&
    endRelX > 0.52 &&
    botLeftD > 0.14 &&
    botRightD > 0.14 &&
    midLeftD < 0.14 &&
    startRelY < 0.45
  ) {
    return '2';
  }

  // `5`: starts near top-right or top-left, has mid-left vertical segment, empty top-right below roof, ends bottom-left/mid
  if (
    midLeftD > 0.15 &&
    topRightD > 0.1 &&
    (startRelX > 0.45 || strokes.length === 2) &&
    botRightD > 0.12 &&
    endRelX < 0.6
  ) {
    return '5';
  }

  // `3`: 3 vertical crossings down the middle (`colMidCross >= 3`), empty mid-left (`midLeftD < 0.12`), strong right side
  if (colMidCross >= 3 && midLeftD < 0.15 && midRightD > 0.12) {
    return '3';
  }

  // Fallback heuristics for `3`, `5`, `2`, `6`, `4`, `1`
  if (colMidCross >= 3 && midLeftD > 0.18 && topRightD > 0.14) return '5';
  if (colMidCross >= 3 && midLeftD < 0.16) return '3';
  if (botLeftD > 0.18 && botRightD > 0.18 && topCross === 1 && midCross === 1) return '2';
  if (aspect < 0.52 && topCross === 1 && botCross === 1) return '1';
  if (midLeftD > 0.2 && midRightD > 0.2 && botCross <= 2 && topCross <= 2) return '4';
  return '3';
}

/** Groups strokes into glyphs (joining multi-stroke `+`, `=`, `4`, `5`, `7` while keeping separate digits apart). */
function groupStrokesIntoGlyphs(rawStrokes: Pt[][], medianH: number): Glyph[] {
  const items = rawStrokes.map((pts) => ({ pts, box: computeBox([pts]) }));
  items.sort((a, b) => a.box.minX - b.box.minX);

  const used = new Array<boolean>(items.length).fill(false);
  const glyphs: Glyph[] = [];

  for (let i = 0; i < items.length; i++) {
    if (used[i]) continue;
    used[i] = true;
    const curStrokes: Pt[][] = [items[i].pts];
    let curBox = items[i].box;

    // Look ahead for a second stroke belonging to the same character (`+`, `=`, `4`, `5`, `7`)
    for (let j = i + 1; j < items.length; j++) {
      if (used[j]) continue;
      const nb = items[j].box;
      if (nb.minX > curBox.maxX + medianH * 0.25) break;

      const xOverlap = Math.max(0, Math.min(curBox.maxX, nb.maxX) - Math.max(curBox.minX, nb.minX));
      const minW = Math.max(1, Math.min(curBox.w, nb.w));
      const yOverlap = Math.max(0, Math.min(curBox.maxY, nb.maxY) - Math.max(curBox.minY, nb.minY));
      const minH = Math.max(1, Math.min(curBox.h, nb.h));
      const vGap = Math.max(0, Math.max(curBox.minY, nb.minY) - Math.min(curBox.maxY, nb.maxY));
      if (vGap > medianH * 0.35) continue;

      const aCur = curBox.w / Math.max(1, curBox.h);
      const aNb = nb.w / Math.max(1, nb.h);

      const isPlusPair =
        ((aCur > 1.45 && aNb < 0.85) || (aNb > 1.45 && aCur < 0.85)) &&
        xOverlap > 0 &&
        yOverlap > 0 &&
        Math.abs(curBox.cx - nb.cx) < Math.max(curBox.w, nb.w) * 0.45 &&
        Math.abs(curBox.cy - nb.cy) < Math.max(curBox.h, nb.h) * 0.45;

      const isEqualsPair =
        aCur > 2.0 &&
        aNb > 2.0 &&
        xOverlap > minW * 0.5 &&
        Math.abs(curBox.cy - nb.cy) < medianH * 0.55;

      // Top horizontal cap of `5` or crossbar of `7`/`4`
      const isCapOrCrossbar =
        (aNb > 1.2 && nb.h < medianH * 0.42 && nb.cy < curBox.minY + curBox.h * 0.38 && xOverlap > nb.w * 0.2) ||
        (aCur > 1.2 && curBox.h < medianH * 0.42 && curBox.cy < nb.minY + nb.h * 0.38 && xOverlap > curBox.w * 0.2) ||
        // Vertical stem of `4`
        (nb.w / Math.max(1, nb.h) < 0.45 && nb.h > medianH * 0.55 && xOverlap > nb.w * 0.3 && yOverlap > minH * 0.4);

      if (isPlusPair || isEqualsPair || isCapOrCrossbar) {
        used[j] = true;
        curStrokes.push(items[j].pts);
        curBox = computeBox(curStrokes);
        break;
      }
    }

    glyphs.push({ strokes: curStrokes, box: curBox });
  }

  return glyphs;
}

/** Clusters glyphs into horizontal text rows by vertical overlap / Y-center proximity. */
function clusterGlyphsIntoRows(glyphs: Glyph[], medianH: number): Glyph[][] {
  if (glyphs.length === 0) return [];
  const sorted = [...glyphs].sort((a, b) => a.box.cy - b.box.cy);
  const rows: Glyph[][] = [];
  for (const g of sorted) {
    let placed = false;
    for (const row of rows) {
      const rBox = computeBox(row.flatMap((x) => x.strokes));
      const yOverlap = Math.min(rBox.maxY, g.box.maxY) - Math.max(rBox.minY, g.box.minY);
      if (yOverlap > -medianH * 0.15 && Math.abs(g.box.cy - rBox.cy) < medianH * 0.72) {
        row.push(g);
        placed = true;
        break;
      }
    }
    if (!placed) rows.push([g]);
  }
  for (const row of rows) {
    row.sort((a, b) => a.box.minX - b.box.minX);
  }
  rows.sort((a, b) => computeBox(a.flatMap((x) => x.strokes)).cy - computeBox(b.flatMap((x) => x.strokes)).cy);
  return rows;
}

function classifyRowToString(row: Glyph[], medianH: number): string {
  const rowBox = computeBox(row.flatMap((g) => g.strokes));
  const lineH = Math.max(medianH, rowBox.h);
  let out = '';
  for (const g of row) {
    out += classifyGlyph(g, lineH, rowBox.minY, rowBox.maxY);
  }
  return out;
}

/** Safe recursive-descent arithmetic evaluator (supports +, -, *, /, ^, sqrt(), parentheses). */
function evaluateArithmeticExpression(expr: string): number | null {
  const clean = expr.replace(/,/g, '.').replace(/×/g, '*').replace(/÷/g, '/').replace(/\s+/g, '');
  if (!clean) return null;
  let pos = 0;

  const parseExpr = (): number => {
    let val = parseTerm();
    while (pos < clean.length && (clean[pos] === '+' || clean[pos] === '-')) {
      const op = clean[pos++];
      const rhs = parseTerm();
      val = op === '+' ? val + rhs : val - rhs;
    }
    return val;
  };

  const parseTerm = (): number => {
    let val = parsePower();
    while (pos < clean.length && (clean[pos] === '*' || clean[pos] === '/')) {
      const op = clean[pos++];
      const rhs = parsePower();
      if (op === '/' && Math.abs(rhs) < 1e-12) throw new Error('div0');
      val = op === '*' ? val * rhs : val / rhs;
    }
    return val;
  };

  const parsePower = (): number => {
    let base = parseUnary();
    if (pos < clean.length && clean[pos] === '^') {
      pos++;
      const exp = parsePower();
      base = Math.pow(base, exp);
    }
    return base;
  };

  const parseUnary = (): number => {
    if (clean[pos] === '-') {
      pos++;
      return -parseUnary();
    }
    if (clean[pos] === '+') {
      pos++;
      return parseUnary();
    }
    return parsePrimary();
  };

  const parsePrimary = (): number => {
    if (clean.slice(pos, pos + 5) === 'sqrt(') {
      pos += 5;
      const inner = parseExpr();
      if (clean[pos] === ')') pos++;
      if (inner < 0) throw new Error('negSqrt');
      return Math.sqrt(inner);
    }
    if (clean[pos] === '(') {
      pos++;
      const inner = parseExpr();
      if (clean[pos] === ')') pos++;
      return inner;
    }
    const start = pos;
    while (pos < clean.length && /[0-9.]/.test(clean[pos])) pos++;
    if (pos === start) throw new Error('unexpected');
    const num = Number(clean.slice(start, pos));
    if (!Number.isFinite(num)) throw new Error('nan');
    return num;
  };

  try {
    const res = parseExpr();
    if (pos < clean.length || !Number.isFinite(res)) return null;
    return res;
  } catch {
    return null;
  }
}

function formatGreekNumber(val: number, preferComma: boolean): string {
  const rounded = Math.round(val * 1e6) / 1e6;
  const s = String(rounded);
  return preferComma ? s.replace('.', ',') : s;
}

/**
 * Evaluates selected handwritten strokes 100% locally (0 AI calls):
 * - Vertical column addition / subtraction (e.g. `19,1 / 15,2 / 16,3 / + 15,1 / ____`)
 * - Horizontal arithmetic, fractions (horizontal bar), and square roots (`√`).
 */
export function evaluateHandwrittenMathOffline(selectedStrokes: StrokeObject[]): OfflineMathEvalResult {
  const rawPtsList = selectedStrokes.map(getStrokePts).filter((pts) => pts.length >= 2);
  if (rawPtsList.length === 0) {
    return {
      ok: false,
      isVerticalColumn: false,
      expressionText: '',
      formattedResult: '',
      value: 0,
      hasTrailingEquals: false,
      insertX: 0,
      insertY: 0,
      fontSize: 22,
      color: '#1b2a4a',
      reason: 'Δεν επιλέχθηκαν strokes.',
    };
  }

  const allBox = computeBox(rawPtsList);
  const strokeBoxes = rawStrokesToBoxes(rawPtsList);
  const heights = strokeBoxes.map((b) => b.h).filter((h) => h > 6).sort((a, b) => a - b);
  const medianH = heights.length > 0 ? heights[(heights.length / 2) | 0] : Math.max(24, allBox.h * 0.35);
  const dominantColor = selectedStrokes[0]?.color || '#1b2a4a';
  const fontSize = Math.max(16, Math.min(38, Math.round(medianH * 0.85)));

  // 1. Detect long horizontal bars (either fraction bar OR vertical-sum underline)
  const horizBars: { idx: number; box: BBox }[] = [];
  for (let i = 0; i < strokeBoxes.length; i++) {
    const b = strokeBoxes[i];
    if (b.w > Math.max(medianH * 1.4, b.h * 3.5) && b.h < medianH * 0.5) {
      horizBars.push({ idx: i, box: b });
    }
  }

  // Check for Vertical Column Addition / Subtraction:
  // Either has a bottom underline bar (no strokes below it, 2+ rows above it)
  // OR 2+ stacked rows of numbers with `+`/`-` on the left.
  const bottomBar = horizBars.find(
    (hb) => !strokeBoxes.some((sb, idx) => idx !== hb.idx && sb.minY > hb.box.maxY + 4)
  );
  const nonBarStrokes = rawPtsList.filter((_, idx) => idx !== bottomBar?.idx);
  const glyphs = groupStrokesIntoGlyphs(nonBarStrokes, medianH);
  const rows = clusterGlyphsIntoRows(glyphs, medianH);

  const preferComma = true;

  if (rows.length >= 2) {
    const rowStrings = rows.map((r) => classifyRowToString(r, medianH));
    // Check if rows look like vertical column numbers (optionally with leading `+` or `-` on last/any row)
    const parsedRows: { op: '+' | '-'; num: number }[] = [];
    let isVertical = true;
    for (const rs of rowStrings) {
      const m = rs.match(/^([+-])?(\d+(?:[.,]\d+)?)$/);
      if (!m) {
        isVertical = false;
        break;
      }
      const op = (m[1] === '-' ? '-' : '+') as '+' | '-';
      const num = Number(m[2].replace(',', '.'));
      if (!Number.isFinite(num)) {
        isVertical = false;
        break;
      }
      parsedRows.push({ op, num });
    }

    if (isVertical && (bottomBar || parsedRows.some((_, idx) => idx > 0 && rowStrings[idx].startsWith('+')) || parsedRows.some((_, idx) => idx > 0 && rowStrings[idx].startsWith('-')))) {
      // Exact integer-scaled decimal sum/difference
      let maxDec = 0;
      for (const rs of rowStrings) {
        const clean = rs.replace(/^[+-]/, '').replace(',', '.');
        const dot = clean.indexOf('.');
        if (dot >= 0) maxDec = Math.max(maxDec, clean.length - dot - 1);
      }
      const factor = Math.pow(10, maxDec);
      let scaledTotal = 0;
      for (const r of parsedRows) {
        const sVal = Math.round(r.num * factor);
        scaledTotal += r.op === '-' ? -sVal : sVal;
      }
      const total = scaledTotal / factor;
      const formatted = formatGreekNumber(total, preferComma);
      const exprText = parsedRows
        .map((r, i) => (i === 0 ? formatGreekNumber(r.num, true) : `${r.op} ${formatGreekNumber(r.num, true)}`))
        .join(' ');
      const lastRowBox = computeBox(rows[rows.length - 1].flatMap((g) => g.strokes));
      return {
        ok: true,
        isVerticalColumn: true,
        expressionText: exprText,
        formattedResult: formatted,
        value: total,
        hasTrailingEquals: false,
        insertX: Math.round((bottomBar ? bottomBar.box.maxX : lastRowBox.maxX) - medianH * (formatted.length * 0.55)),
        insertY: Math.round((bottomBar ? bottomBar.box.maxY : lastRowBox.maxY) + 10),
        fontSize,
        color: dominantColor,
      };
    }
  }

  // 2. Horizontal / Structured Expression (supports fractions & √)
  const buildStructuredExpr = (ptsList: Pt[][]): string => {
    const boxes = rawStrokesToBoxes(ptsList);
    // Find a fraction bar: horizontal bar with strokes both above and below it
    const fracIdx = boxes.findIndex((b, idx) => {
      if (b.w <= Math.max(medianH * 1.4, b.h * 3.5) || b.h >= medianH * 0.5) return false;
      const hasAbove = boxes.some(
        (o, j) => j !== idx && o.maxY < b.cy && o.maxX > b.minX && o.minX < b.maxX
      );
      const hasBelow = boxes.some(
        (o, j) => j !== idx && o.minY > b.cy && o.maxX > b.minX && o.minX < b.maxX
      );
      return hasAbove && hasBelow;
    });

    if (fracIdx >= 0) {
      const bar = boxes[fracIdx];
      const above: Pt[][] = [];
      const below: Pt[][] = [];
      const rest: Pt[][] = [];
      for (let i = 0; i < ptsList.length; i++) {
        if (i === fracIdx) continue;
        const ob = boxes[i];
        if (ob.maxX > bar.minX - 6 && ob.minX < bar.maxX + 6) {
          if (ob.cy < bar.cy) above.push(ptsList[i]);
          else below.push(ptsList[i]);
        } else {
          rest.push(ptsList[i]);
        }
      }
      const numStr = buildStructuredExpr(above);
      const denStr = buildStructuredExpr(below);
      if (rest.length === 0) {
        return `(${numStr})/(${denStr})`;
      }
      const leftRest = rest.filter((p) => computeBox([p]).cx < bar.minX);
      const rightRest = rest.filter((p) => computeBox([p]).cx > bar.maxX);
      return `${leftRest.length ? buildStructuredExpr(leftRest) : ''}(${numStr})/(${denStr})${
        rightRest.length ? buildStructuredExpr(rightRest) : ''
      }`;
    }

    // Check for square root strokes `√`
    const sqrtIdx = ptsList.findIndex((pts, i) => isSquareRootStroke(pts, boxes[i]));
    if (sqrtIdx >= 0) {
      const sBox = boxes[sqrtIdx];
      const innerPts: Pt[][] = [];
      const outerLeft: Pt[][] = [];
      const outerRight: Pt[][] = [];
      for (let i = 0; i < ptsList.length; i++) {
        if (i === sqrtIdx) continue;
        const ob = boxes[i];
        if (ob.minX >= sBox.minX + sBox.w * 0.15 && ob.maxX <= sBox.maxX + medianH * 0.35 && ob.minY >= sBox.minY) {
          innerPts.push(ptsList[i]);
        } else if (ob.cx < sBox.cx) {
          outerLeft.push(ptsList[i]);
        } else {
          outerRight.push(ptsList[i]);
        }
      }
      const innerStr = buildStructuredExpr(innerPts);
      return `${outerLeft.length ? buildStructuredExpr(outerLeft) : ''}sqrt(${innerStr})${
        outerRight.length ? buildStructuredExpr(outerRight) : ''
      }`;
    }

    const gList = groupStrokesIntoGlyphs(ptsList, medianH);
    const rList = clusterGlyphsIntoRows(gList, medianH);
    return rList.map((r) => classifyRowToString(r, medianH)).join(' ');
  };

  let expr = buildStructuredExpr(rawPtsList).trim();
  const hasTrailingEquals = expr.endsWith('=');
  if (hasTrailingEquals) {
    expr = expr.slice(0, -1).trim();
  }

  const val = evaluateArithmeticExpression(expr);
  if (val === null) {
    return {
      ok: false,
      isVerticalColumn: false,
      expressionText: expr,
      formattedResult: '',
      value: 0,
      hasTrailingEquals,
      insertX: Math.round(allBox.maxX + 14),
      insertY: Math.round(allBox.cy - fontSize * 0.6),
      fontSize,
      color: dominantColor,
      reason: `Δεν αναγνωρίστηκε καθαρή αριθμητική παράσταση (${expr || '—'}).`,
    };
  }

  const formatted = formatGreekNumber(val, expr.includes(',') || preferComma);
  return {
    ok: true,
    isVerticalColumn: false,
    expressionText: expr,
    formattedResult: formatted,
    value: val,
    hasTrailingEquals,
    insertX: Math.round(allBox.maxX + 14),
    insertY: Math.round(allBox.cy - fontSize * 0.65),
    fontSize,
    color: dominantColor,
  };
}

function rawStrokesToBoxes(ptsList: Pt[][]): BBox[] {
  return ptsList.map((pts) => computeBox([pts]));
}
