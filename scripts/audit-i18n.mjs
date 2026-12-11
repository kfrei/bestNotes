#!/usr/bin/env node
/**
 * ExplainBoards i18n Coverage Auditor
 * Scans core UI components and reports any Greek UI strings missing from a locale dictionary.
 * Usage: node scripts/audit-i18n.mjs [en]
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const GREEK_RE = /[Α-Ωα-ωΆ-Ώά-ώ]/;

const TARGET_FILES = [
  'src/components/LandingPage.tsx',
  'src/components/RichHoverTooltip.tsx',
  'src/components/modals/PageSettingsModal.tsx',
  'src/components/modals/MathLatexModal.tsx',
  'src/components/panels/LayersFloatingPanel.tsx',
  'src/components/panels/SimulationHostPanel.tsx',
  'src/components/panels/ShapeLibraryPanel.tsx',
  'src/components/header/EditorNavHeader.tsx',
  'src/components/toolbar/EditorTopToolbar.tsx',
  'src/components/toolbar/StrokeAndFillStylePill.tsx',
  'src/components/toolbar/ToolbarStylePopovers.tsx',
  'src/components/toolbar/TextFormatSubBar.tsx',
  'src/components/toolbar/ShapesObjectsSubBar.tsx',
  'src/components/toolbar/LassoSelectionSubBar.tsx',
  'src/components/workspace/EditorPagesWorkspace.tsx',
  'src/features/library/LibraryWorkspaceView.tsx',
  'src/features/library/components/RecentlyOpenedStrip.tsx',
  'src/features/library/components/TutorialVideosStrip.tsx',
  'src/simulations/modules/circuits/CircuitControlPanel.tsx',
  'src/simulations/modules/springs/SpringControlPanel.tsx',
  'src/simulations/modules/forces/ForceAndPendulumControlPanel.tsx',
  'src/simulations/modules/gravity/GravityControlPanel.tsx',
  'src/simulations/modules/heat/HeatControlPanel.tsx',
  'src/simulations/modules/atoms/AtomReactionControlPanel.tsx',
];

const dictSrc = fs.readFileSync(path.join(ROOT, 'src/i18n/dictionaries/en.ts'), 'utf8');
const dictKeys = new Set();
for (const m of dictSrc.matchAll(/^\s*'((?:\\'|[^'])+)'\s*:/gm)) {
  dictKeys.add(m[1].replace(/\\'/g, "'"));
}

let totalFound = 0;
let totalMissing = 0;
const missingByFile = {};

for (const rel of TARGET_FILES) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) continue;
  const txt = fs.readFileSync(full, 'utf8');
  const found = new Set();

  // JSX text between > ... <
  for (const m of txt.matchAll(/>([^<>{}\n][^<>{}]*)</g)) {
    const s = m[1].replace(/\s+/g, ' ').trim();
    if (s.length >= 2 && GREEK_RE.test(s) && !s.startsWith('//') && !s.includes('=>')) {
      found.add(s);
    }
  }
  // Single/double quoted attributes & strings
  for (const m of txt.matchAll(/(?:title|placeholder|aria-label|label)=["']([^"'\n]+)["']/g)) {
    const s = m[1].replace(/\s+/g, ' ').trim();
    if (s.length >= 2 && GREEK_RE.test(s)) {
      found.add(s);
    }
  }

  const missing = [...found].filter((s) => !dictKeys.has(s)).sort();
  totalFound += found.size;
  totalMissing += missing.length;
  if (missing.length > 0) {
    missingByFile[rel] = missing;
  }
}

console.log(`i18n Audit (en): ${totalFound - totalMissing}/${totalFound} covered (${totalMissing} missing)`);
for (const [file, list] of Object.entries(missingByFile)) {
  console.log(`\n--- ${file} (${list.length}) ---`);
  for (const s of list) {
    console.log(`  ${s}`);
  }
}
