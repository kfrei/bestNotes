import type { Notebook } from '../../types/note';

/**
 * Strips Greek diacritics/accents (τόνους, διαλυτικά) and normalizes final sigma (ς -> σ).
 */
export function normalizeGreekSearchText(input: string): string {
  return (input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/ς/g, 'σ')
    .trim();
}

const GREEKLISH_DIGRAPHS: [string, string][] = [
  ['th', 'θ'],
  ['ch', 'χ'],
  ['kh', 'χ'],
  ['ps', 'ψ'],
  ['ks', 'ξ'],
  ['ph', 'φ'],
  ['ou', 'ου'],
  ['oy', 'ου'],
  ['mp', 'μπ'],
  ['nt', 'ντ'],
  ['gk', 'γκ'],
  ['gg', 'γκ'],
  ['tz', 'τζ'],
  ['ts', 'τσ'],
  ['ai', 'αι'],
  ['ei', 'ει'],
  ['oi', 'οι'],
];

const LATIN_TO_GREEK_PHONETIC_MAP: Record<string, string> = {
  a: 'α',
  b: 'β',
  v: 'β',
  g: 'γ',
  d: 'δ',
  e: 'ε',
  z: 'ζ',
  h: 'η',
  '8': 'θ',
  i: 'ι',
  k: 'κ',
  c: 'κ',
  l: 'λ',
  m: 'μ',
  n: 'ν',
  j: 'ξ',
  '3': 'ξ',
  o: 'ο',
  p: 'π',
  r: 'ρ',
  s: 'σ',
  t: 'τ',
  u: 'υ',
  y: 'υ',
  f: 'φ',
  x: 'χ',
  '4': 'ψ',
  w: 'ω',
  q: 'κ',
};

const QWERTY_TO_GREEK_LAYOUT_MAP: Record<string, string> = {
  a: 'α',
  b: 'β',
  c: 'ψ',
  d: 'δ',
  e: 'ε',
  f: 'φ',
  g: 'γ',
  h: 'η',
  i: 'ι',
  j: 'ξ',
  k: 'κ',
  l: 'λ',
  m: 'μ',
  n: 'ν',
  o: 'ο',
  p: 'π',
  q: 'κ',
  r: 'ρ',
  s: 'σ',
  t: 'τ',
  u: 'θ',
  v: 'ω',
  w: 'σ',
  x: 'χ',
  y: 'υ',
  z: 'ζ',
};

function mapCharsWithTable(str: string, table: Record<string, string>): string {
  let out = '';
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    out += table[ch] ?? ch;
  }
  return out;
}

/**
 * Generates Greeklish & Greek-QWERTY keyboard variants for tokens typed with Latin characters
 * (e.g. "xartes" -> ["xartes", "χαρτεσ", "ξαρτεσ"], "mikitas" -> ["mikitas", "μικιτασ"],
 *  "hfaisteio" -> ["hfaisteio", "ηφαιστειο"], "uermokrasia" -> [..., "θερμοκρασια"]).
 */
export function expandGreeklishAndKeyboardVariants(rawToken: string): string[] {
  const t = normalizeGreekSearchText(rawToken);
  if (!t) return [];
  const variants: string[] = [t];
  if (/[a-z348]/.test(t)) {
    let s = t;
    for (const [dg, gr] of GREEKLISH_DIGRAPHS) {
      if (s.includes(dg)) s = s.split(dg).join(gr);
    }
    const v1 = mapCharsWithTable(s, LATIN_TO_GREEK_PHONETIC_MAP);
    if (!variants.includes(v1)) variants.push(v1);
    if (t.includes('x')) {
      const v2 = mapCharsWithTable(s.replace(/x/g, 'ξ'), LATIN_TO_GREEK_PHONETIC_MAP);
      if (!variants.includes(v2)) variants.push(v2);
    }
    const v3 = mapCharsWithTable(t, QWERTY_TO_GREEK_LAYOUT_MAP);
    if (!variants.includes(v3)) variants.push(v3);
  }
  return variants;
}

/**
 * Folds Greek orthographic vowel/consonant equivalences into a single phonetic representation:
 * - "ου" -> "u" (protected before vowel collapsing)
 * - "αυ"/"αβ"/"αφ" -> "αφ", "ευ"/"εβ"/"εφ" -> "εφ"
 * - "ει", "οι", "υι", "η", "υ", "ι" -> "ι" (so "μηκιτας" === "μύκητας", "κιταρο" === "κύτταρο")
 * - "αι", "ε" -> "ε" (so "ηφεστιο" === "ηφαίστειο")
 * - "ω", "ο" -> "ο" (so "φοτοσινθεσι" === "φωτοσύνθεση", "αγογος" === "αγωγός")
 * - "γγ" -> "γκ", "τζ" -> "τσ", and collapses double letters ("λλ" -> "λ", "ττ" -> "τ", etc.)
 */
export function toGreekPhonetic(rawWord: string): string {
  let s = normalizeGreekSearchText(rawWord);
  if (!s) return '';
  s = s.replace(/ου/g, 'u');
  s = s.replace(/α[υβφ]/g, 'αφ');
  s = s.replace(/ε[υβφ]/g, 'εφ');
  s = s.replace(/ει|οι|υι/g, 'ι');
  s = s.replace(/[ηυ]/g, 'ι');
  s = s.replace(/αι/g, 'ε');
  s = s.replace(/ω/g, 'ο');
  s = s.replace(/γγ/g, 'γκ');
  s = s.replace(/τζ/g, 'τσ');
  s = s.replace(/(.)\1+/g, '$1');
  return s;
}

const RAW_GREEK_SUFFIXES = [
  'ιουσ',
  'ιων',
  'ιου',
  'ουδ',
  'ματ',
  'αδων',
  'ηδων',
  'εων',
  'ουσ',
  'ων',
  'ου',
  'οι',
  'εσ',
  'ησ',
  'ασ',
  'οσ',
  'ια',
  'ιο',
  'εισ',
  'ησε',
  'ησα',
  'α',
  'ο',
  'η',
  'ε',
  'υ',
  'ι',
  'ω',
];

const PHONETIC_GREEK_SUFFIXES = [
  'ιuσ',
  'ιu',
  'ιον',
  'ιεσ',
  'ματ',
  'αδον',
  'ιδον',
  'εον',
  'uσ',
  'ον',
  'u',
  'εσ',
  'ισ',
  'οσ',
  'ασ',
  'ια',
  'ιο',
  'α',
  'ο',
  'ι',
  'ε',
];

/**
 * Computes the inflection-insensitive Greek stem of a single normalized word
 * so e.g. "νερο", "νερου", "νερα" -> "νερ" and "χαρτης", "χαρτες" -> "χαρτ".
 */
export function stemGreekWord(rawWord: string): string {
  const w = normalizeGreekSearchText(rawWord).replace(/[^a-zα-ω0-9]/g, '');
  if (w.length <= 3) return w;

  for (const suf of RAW_GREEK_SUFFIXES) {
    if (w.endsWith(suf) && w.length - suf.length >= 3) {
      return w.slice(0, w.length - suf.length);
    }
  }
  return w;
}

export function stemGreekPhonetic(phoneticWord: string): string {
  if (phoneticWord.length <= 3) return phoneticWord;
  for (const suf of PHONETIC_GREEK_SUFFIXES) {
    if (phoneticWord.endsWith(suf) && phoneticWord.length - suf.length >= 3) {
      return phoneticWord.slice(0, phoneticWord.length - suf.length);
    }
  }
  return phoneticWord;
}

function damerauLevenshteinDistance(a: string, b: string): number {
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > 2) return 99;
  const d: number[][] = Array.from({ length: la + 1 }, () => new Array(lb + 1).fill(0));
  for (let i = 0; i <= la; i++) d[i][0] = i;
  for (let j = 0; j <= lb; j++) d[0][j] = j;
  for (let i = 1; i <= la; i++) {
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, d[i - 2][j - 2] + 1);
      }
      d[i][j] = best;
    }
  }
  return d[la][lb];
}

function isOrderedSubsequence(sub: string, full: string): boolean {
  let si = 0;
  for (let fi = 0; fi < full.length && si < sub.length; fi++) {
    if (sub[si] === full[fi]) si++;
  }
  return si === sub.length;
}

interface ParsedSearchWord {
  raw: string;
  rStem: string;
  phon: string;
  pStem: string;
}

const PARSED_HAYSTACK_CACHE = new Map<string, ParsedSearchWord[]>();

function getParsedHaystackWords(normCandidate: string): ParsedSearchWord[] {
  const cached = PARSED_HAYSTACK_CACHE.get(normCandidate);
  if (cached) return cached;
  const rawWords = normCandidate.split(/[^a-zα-ω0-9]+/).filter(Boolean);
  const parsed: ParsedSearchWord[] = [];
  const seen = new Set<string>();
  for (const rw of rawWords) {
    if (seen.has(rw)) continue;
    seen.add(rw);
    const phon = toGreekPhonetic(rw);
    parsed.push({
      raw: rw,
      rStem: stemGreekWord(rw),
      phon,
      pStem: stemGreekPhonetic(phon),
    });
  }
  if (PARSED_HAYSTACK_CACHE.size > 2500) {
    PARSED_HAYSTACK_CACHE.clear();
  }
  PARSED_HAYSTACK_CACHE.set(normCandidate, parsed);
  return parsed;
}

function scoreWordPair(q: ParsedSearchWord, w: ParsedSearchWord): number {
  if (!q.phon || !w.phon) return 0;

  // Prevent "χάρτης" / "χάρτες" ("xartes") from colliding with "χαρτί" / "χαρτιού" (litmus paper)
  if (
    (w.raw === 'χαρτι' || w.raw === 'χαρτιου' || w.raw === 'χαρτια') &&
    (q.raw.endsWith('ησ') || q.raw.endsWith('εσ'))
  ) {
    return 0;
  }

  // 1. Exact raw word match
  if (w.raw === q.raw) return 100;
  // 2. Exact phonetic word match (e.g. "μηκιτας" === "μύκητας", "xartes" === "χάρτες")
  if (w.phon === q.phon) return 96;
  // 3. Exact raw prefix match (while typing)
  if (w.raw.startsWith(q.raw) && q.raw.length >= 2) return 92;
  // 4. Exact raw stem match (e.g. singular <-> plural "χάρτες" <-> "χάρτης")
  if (q.rStem.length >= 3 && w.rStem === q.rStem && Math.abs(q.raw.length - w.raw.length) <= 3) {
    return 90;
  }
  // 5. Phonetic prefix match (for queries >= 3 chars)
  if (q.phon.length >= 3 && w.phon.startsWith(q.phon)) return 86;
  // 6. Phonetic stem match (e.g. "ηφαιστια" -> "ιφεστ" === "ηφαίστειο" -> "ιφεστ", "xartes" -> "χαρτ" === "χάρτης" -> "χαρτ")
  if (q.pStem.length >= 3 && w.pStem === q.pStem && Math.abs(q.phon.length - w.phon.length) <= 3) {
    return 82;
  }

  // 7. Fuzzy matching requires same starting sound or adjacent transposition of first 2 letters
  const sameStart =
    q.phon[0] === w.phon[0] ||
    (q.phon.length >= 2 &&
      w.phon.length >= 2 &&
      q.phon[0] === w.phon[1] &&
      q.phon[1] === w.phon[0]);
  if (!sameStart) return 0;

  // 8. Omitted 1-2 internal letters while typing fast (ordered subsequence where start & end match)
  const maxSkipWord = w.phon.length >= 6 ? 2 : 1;
  if (
    q.phon.length >= 4 &&
    q.phon.length < w.phon.length &&
    w.phon.length <= q.phon.length + maxSkipWord &&
    q.phon[q.phon.length - 1] === w.phon[w.phon.length - 1] &&
    isOrderedSubsequence(q.phon, w.phon)
  ) {
    return 74;
  }
  const maxSkipStem = w.pStem.length >= 6 ? 2 : 1;
  if (
    q.pStem.length >= 4 &&
    q.pStem.length < w.pStem.length &&
    w.pStem.length <= q.pStem.length + maxSkipStem &&
    Math.abs(q.phon.length - w.phon.length) <= 2 &&
    q.pStem[q.pStem.length - 1] === w.pStem[w.pStem.length - 1] &&
    isOrderedSubsequence(q.pStem, w.pStem)
  ) {
    return 72;
  }

  // 9. Damerau-Levenshtein distance <= 1 (1 typo, 1 missing letter, or 1 swapped adjacent pair)
  if (Math.abs(q.phon.length - w.phon.length) <= 1) {
    const pairs: [string, string][] = [
      [q.phon, w.phon],
      [q.pStem, w.pStem],
    ];
    for (const [a, b] of pairs) {
      const minL = Math.min(a.length, b.length);
      const maxL = Math.max(a.length, b.length);
      if (minL < 4 || maxL < 5 || maxL - minL > 1) continue;
      // Avoid treating a shorter complete stem (e.g. "κικλ" from "κυκλος") as a 1-letter deletion of a different derivative stem ("κικλο" / "κικλομ")
      if (b.length > a.length && b.startsWith(a)) continue;
      if (damerauLevenshteinDistance(a, b) <= 1) {
        return 68;
      }
    }
  }

  // 10. Damerau-Levenshtein distance <= 2 on longer words (stem >= 6 chars)
  if (Math.min(q.pStem.length, w.pStem.length) >= 6 && Math.abs(q.phon.length - w.phon.length) <= 2) {
    if (
      damerauLevenshteinDistance(q.phon, w.phon) <= 2 ||
      damerauLevenshteinDistance(q.pStem, w.pStem) <= 2
    ) {
      return 62;
    }
  }

  return 0;
}

/**
 * Returns a match quality score (0 = no match, 60..100 = fuzzy to exact match)
 * for a single query token against a candidate text string.
 */
export function scoreSingleGreekTokenMatch(candidateText: string, rawToken: string): number {
  const normCandidate = normalizeGreekSearchText(candidateText);
  const cleanToken = normalizeGreekSearchText(rawToken).replace(/^#+/, '');
  if (!cleanToken) return 100;
  if (!normCandidate) return 0;

  if (cleanToken.length <= 2) {
    return normCandidate.includes(cleanToken) ? 90 : 0;
  }

  const candidateWords = getParsedHaystackWords(normCandidate);
  const queryVariants = expandGreeklishAndKeyboardVariants(cleanToken).map((v) => {
    const phon = toGreekPhonetic(v);
    return {
      raw: v,
      rStem: stemGreekWord(v),
      phon,
      pStem: stemGreekPhonetic(phon),
    };
  });

  let bestScore = 0;
  for (const qv of queryVariants) {
    for (const cw of candidateWords) {
      const sc = scoreWordPair(qv, cw);
      if (sc > bestScore) {
        bestScore = sc;
        if (bestScore === 100) return 100;
      }
    }
  }
  return bestScore;
}

/**
 * Checks whether a single normalized query token matches a candidate text string
 * using Greeklish conversion, phonetic/orthographic folding (η/ι/υ/ει/οι, ω/ο, αι/ε),
 * Greek inflectional stem matching, and 1-2 letter omission/typo tolerance.
 */
export function matchesSingleGreekToken(candidateText: string, rawToken: string): boolean {
  return scoreSingleGreekTokenMatch(candidateText, rawToken) > 0;
}

/**
 * Returns the overall smart search match score (0 = no match, > 0 = match score)
 * for comma-separated OR groups of space-separated AND tokens.
 */
export function scoreGreekSmartQuery(candidateText: string, rawQuery: string): number {
  const q = rawQuery.trim();
  if (!q) return 100;
  const orGroups = q
    .split(',')
    .map((g) => g.trim())
    .filter(Boolean);
  if (orGroups.length === 0) return 100;

  let bestGroupScore = 0;
  for (const group of orGroups) {
    const andTokens = group
      .split(/\s+/)
      .map((t) => t.replace(/^#+/, '').trim())
      .filter(Boolean);
    if (andTokens.length === 0) continue;
    let groupSum = 0;
    let allMatched = true;
    for (const tok of andTokens) {
      const sc = scoreSingleGreekTokenMatch(candidateText, tok);
      if (sc <= 0) {
        allMatched = false;
        break;
      }
      groupSum += sc;
    }
    if (allMatched) {
      const avg = groupSum / andTokens.length;
      if (avg > bestGroupScore) bestGroupScore = avg;
    }
  }
  return bestGroupScore;
}

/**
 * Smart Greek query matcher for folders, titles, or catalog items.
 * - Comma-separated groups ("βροχη, νερο") act as OR.
 * - Space-separated words within a group ("κυκλος νερο") act as AND.
 */
export function matchesGreekSmartQuery(candidateText: string, rawQuery: string): boolean {
  return scoreGreekSmartQuery(candidateText, rawQuery) > 0;
}

/**
 * Searches across a Notebook's title, folder, tags, page titles, page tags, and typed page texts/LaTeX.
 * Returns whether it matches and a list of matched tags/snippets to highlight in the UI.
 */
export function matchesNotebookSmartSearch(
  nb: Notebook,
  rawQuery: string
): { matched: boolean; matchedTags: string[]; matchedTextSnippet?: string } {
  const q = rawQuery.trim();
  if (!q) return { matched: true, matchedTags: [] };

  const allTags = Array.from(
    new Set([
      ...(nb.tags || []),
      ...nb.pages.flatMap((p) => p.tags || []),
    ])
  );
  const pageTitles = nb.pages.map((p) => p.title || '');
  const pageTexts = nb.pages.flatMap((p) =>
    (p.texts || []).flatMap((t) => [t.text || '', t.latex || ''])
  );

  const combinedCorpus = [
    nb.title || '',
    nb.folder || '',
    ...allTags,
    ...pageTitles,
    ...pageTexts,
  ].join(' ');

  const orGroups = q
    .split(',')
    .map((g) => g.trim())
    .filter(Boolean);
  if (orGroups.length === 0) return { matched: true, matchedTags: [] };

  const matched = orGroups.some((group) => {
    const andTokens = group
      .split(/\s+/)
      .map((t) => t.replace(/^#+/, '').trim())
      .filter(Boolean);
    return andTokens.every((tok) => matchesSingleGreekToken(combinedCorpus, tok));
  });

  if (!matched) {
    return { matched: false, matchedTags: [] };
  }

  const allQueryTokens = q
    .split(/[\s,]+/)
    .map((t) => t.replace(/^#+/, '').trim())
    .filter(Boolean);

  const matchedTags = allTags.filter((tag) =>
    allQueryTokens.some((tok) => matchesSingleGreekToken(tag, tok))
  );

  let matchedTextSnippet: string | undefined;
  for (const txt of pageTexts) {
    if (txt && allQueryTokens.some((tok) => matchesSingleGreekToken(txt, tok))) {
      matchedTextSnippet = txt.length > 48 ? txt.slice(0, 48) + '…' : txt;
      break;
    }
  }

  return { matched: true, matchedTags, matchedTextSnippet };
}
