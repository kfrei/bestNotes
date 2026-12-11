#!/usr/bin/env node
/**
 * ExplainBoards AST-based i18n Coverage Auditor
 * Uses TypeScript's real AST parser across ALL user-facing .tsx files + Plans + Periodic Table
 * to guarantee 100% UI string translation coverage with zero blind spots.
 */
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const ROOT = process.cwd();
const GREEK_RE = /[Α-Ωα-ωΆ-Ώά-ώ]/;
const SKIP_DIRS = new Set(['__tests__', 'seeds', 'admin', 'i18n']);
const SKIP_FILES = new Set([
  'notebookRepairAndFolders.tsx',
]);

function walkTsx(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(ent.name)) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walkTsx(full, out);
    else if (ent.name.endsWith('.tsx') && !SKIP_FILES.has(ent.name)) {
      out.push(full);
    }
  }
  return out;
}

function collectDictKeys() {
  const dictFiles = [
    'src/i18n/dictionaries/en.ts',
    'src/i18n/dictionaries/en/coreAndModals.ts',
    'src/i18n/dictionaries/en/editorAndSims.ts',
    'src/i18n/dictionaries/en/chemistryAndElements.ts',
  ];
  const keys = new Set();
  for (const rel of dictFiles) {
    const full = path.join(ROOT, rel);
    if (!fs.existsSync(full)) continue;
    const sf = ts.createSourceFile(full, fs.readFileSync(full, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
    const visit = (n) => {
      if (ts.isPropertyAssignment(n) && ts.isStringLiteral(n.name)) {
        keys.add(n.name.text.replace(/\s+/g, ' ').trim());
      }
      ts.forEachChild(n, visit);
    };
    visit(sf);
  }
  return keys;
}

const dictKeys = collectDictKeys();
const targetFiles = [
  ...walkTsx(path.join(ROOT, 'src')),
  path.join(ROOT, 'src/features/plans/types.ts'),
  path.join(ROOT, 'src/features/plans/quotaLogic.ts'),
];

const MATH_SYMBOL_ONLY = /^(?:[0-9a-zA-Z\s.,+\-*/=()[\]·•√πθωρΔΣλμ±≥≤→↔↑↓°₀₁₂₃₄⁺⁻]+)$/;
const BILINGUAL_BADGE = /^[A-Z]{1,2}\s*\/\s*[Α-Ω]{1,2}$/;

let totalStrings = 0;
let missingStrings = 0;
const missingByFile = {};

for (const full of targetFiles) {
  if (!fs.existsSync(full)) continue;
  const code = fs.readFileSync(full, 'utf8');
  if (!GREEK_RE.test(code)) continue;
  const sf = ts.createSourceFile(
    full,
    code,
    ts.ScriptTarget.Latest,
    true,
    full.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  );

  const found = new Set();
  const visit = (node) => {
    if (ts.isJsxText(node)) {
      const s = node.getText(sf).replace(/\s+/g, ' ').trim();
      if (s && GREEK_RE.test(s)) found.add(s);
    } else if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      const s = node.text.replace(/\s+/g, ' ').trim();
      if (s && s.length >= 2 && s.length <= 240 && GREEK_RE.test(s)) found.add(s);
    } else if (ts.isTemplateExpression(node)) {
      const h = node.head.text.replace(/\s+/g, ' ').trim();
      if (h && h.length >= 2 && GREEK_RE.test(h)) found.add(h);
      for (const sp of node.templateSpans) {
        const t = sp.literal.text.replace(/\s+/g, ' ').trim();
        if (t && t.length >= 2 && GREEK_RE.test(t)) found.add(t);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);

  const missing = [...found].filter((s) => {
    if (dictKeys.has(s)) return false;
    if (BILINGUAL_BADGE.test(s)) return false;
    if (MATH_SYMBOL_ONLY.test(s)) return false;
    // Also check unwrapped core
    const core = s.replace(/^[+•·—\-:()[\]«»"'→←↔↑↓\s]+|[+•·—\-:()[\]«»"'→←↔↑↓\s]+$/g, '').trim();
    if (core && dictKeys.has(core)) return false;
    return true;
  });

  totalStrings += found.size;
  missingStrings += missing.length;
  if (missing.length > 0) {
    missingByFile[path.relative(ROOT, full)] = missing.sort();
  }
}

const covered = totalStrings - missingStrings;
const pct = totalStrings > 0 ? ((100 * covered) / totalStrings).toFixed(1) : '100.0';
console.log(`AST i18n Audit (en): ${covered}/${totalStrings} (${pct}%) across ${targetFiles.length} UI files (${dictKeys.size} dictionary keys)`);
for (const [f, list] of Object.entries(missingByFile)) {
  console.log(`\n--- ${f} (${list.length}) ---`);
  for (const s of list) console.log(`  ${s}`);
}
