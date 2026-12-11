#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

// Generates localized STEM Vector SVG assets (public/vectors_stem_<lang>/.../*.svg)
// from public/vectors_stem/ using src/i18n/dictionaries/<lang>/svgDiagramTexts.<lang>.json.
// Usage: node scripts/build-localized-svgs.mjs en
const lang = (process.argv[2] || 'en').toLowerCase();
const dictPath = path.resolve(`src/i18n/dictionaries/${lang}/svgDiagramTexts.${lang}.json`);
if (!fs.existsSync(dictPath)) {
  console.error(`Missing dictionary: ${dictPath}`);
  process.exit(1);
}

const dict = JSON.parse(fs.readFileSync(dictPath, 'utf8'));
const srcRoot = path.resolve('public/vectors_stem');
const dstRoot = path.resolve(`public/vectors_stem_${lang}`);

function escapeXmlText(str) {
  // Preserve already-escaped XML entities while escaping bare &, <, >
  return str
    .replace(/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function unescapeXmlEntities(str) {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function walk(dir) {
  let out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) out = out.concat(walk(p));
    else if (entry.name.endsWith('.svg')) out.push(p);
  }
  return out;
}

const files = walk(srcRoot);
let replacedNodes = 0;

for (const srcFile of files) {
  const rel = path.relative(srcRoot, srcFile);
  const dstFile = path.join(dstRoot, rel);
  fs.mkdirSync(path.dirname(dstFile), { recursive: true });

  const rawSvg = fs.readFileSync(srcFile, 'utf8');

  // Replace text inside <text ...>...</text> and <tspan ...>...</tspan>, scaling font-size slightly if much longer
  const localizedSvg = rawSvg.replace(
    /(<(?:text|tspan)\b[^>]*>)([^<]+)(<\/(?:text|tspan)>)/g,
    (full, openTag, innerRaw, closeTag) => {
      const normalized = unescapeXmlEntities(innerRaw).replace(/\s+/g, ' ').trim();
      if (!normalized) return full;
      const translated = dict[normalized] || dict[innerRaw.replace(/\s+/g, ' ').trim()];
      if (!translated || translated === normalized) return full;

      replacedNodes++;
      let nextOpenTag = openTag;
      // Gently tighten font-size only if the translated label is >30% longer than original (>10 chars)
      if (translated.length > 10 && translated.length > normalized.length * 1.32) {
        nextOpenTag = openTag.replace(/font-size="([0-9.]+)"/, (_, sz) => {
          const num = parseFloat(sz);
          if (!Number.isFinite(num)) return `font-size="${sz}"`;
          const ratio = Math.max(0.78, Math.min(0.92, (normalized.length * 1.15) / translated.length));
          return `font-size="${(num * ratio).toFixed(1)}"`;
        });
      }
      return `${nextOpenTag}${escapeXmlText(translated)}${closeTag}`;
    }
  );

  fs.writeFileSync(dstFile, localizedSvg, 'utf8');
}

console.log(
  `Built ${files.length} localized SVGs in public/vectors_stem_${lang}/ (${replacedNodes} <text>/<tspan> labels translated).`
);
