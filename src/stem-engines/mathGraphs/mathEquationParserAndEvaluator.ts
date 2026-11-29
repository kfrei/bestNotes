import type { TextObject } from '../../types/note';
import { splitAndCleanMathLatexLines } from '../../utils/geometryAndAlgorithms';

// Mathematical & Physics Equation Normalizer, Tokenizer, Safe Evaluator & Wave Detector
/**
 * Helper to replace LaTeX `\frac{A}{B}` (including nested braces) with `((A)/(B))`
 * and `\sqrt{A}` with `SQRT(A)`.
 */
function expandLatexConstructs(input: string): string {
  let s = input;
  const extractBraceGroup = (str: string, startIdx: number): { content: string; nextIdx: number } | null => {
    let i = startIdx;
    while (i < str.length && /\s/.test(str[i])) i++;
    if (str[i] !== '{') return null;
    let depth = 0;
    const contentStart = i + 1;
    for (; i < str.length; i++) {
      if (str[i] === '{') depth++;
      else if (str[i] === '}') {
        depth--;
        if (depth === 0) {
          return { content: str.slice(contentStart, i), nextIdx: i + 1 };
        }
      }
    }
    return null;
  };

  // Expand \frac{A}{B}, \dfrac{A}{B}, \tfrac{A}{B}
  for (let pass = 0; pass < 8; pass++) {
    const fracMatch = s.match(/\\(?:d|t)?frac\b/);
    if (!fracMatch || fracMatch.index === undefined) break;
    const start = fracMatch.index;
    const afterCmd = start + fracMatch[0].length;
    const num = extractBraceGroup(s, afterCmd);
    if (!num) break;
    const den = extractBraceGroup(s, num.nextIdx);
    if (!den) break;
    s = `${s.slice(0, start)}((${num.content})/(${den.content}))${s.slice(den.nextIdx)}`;
  }

  // Expand \sqrt{A}
  for (let pass = 0; pass < 6; pass++) {
    const sqrtMatch = s.match(/\\sqrt\b/);
    if (!sqrtMatch || sqrtMatch.index === undefined) break;
    const start = sqrtMatch.index;
    const afterCmd = start + sqrtMatch[0].length;
    const arg = extractBraceGroup(s, afterCmd);
    if (!arg) break;
    s = `${s.slice(0, start)}SQRT(${arg.content})${s.slice(arg.nextIdx)}`;
  }

  // Expand ^{...} -> ^(...)
  for (let pass = 0; pass < 8; pass++) {
    const powMatch = s.match(/\^\s*\{/);
    if (!powMatch || powMatch.index === undefined) break;
    const start = powMatch.index;
    const braceStart = s.indexOf('{', start);
    const grp = extractBraceGroup(s, braceStart);
    if (!grp) break;
    s = `${s.slice(0, start)}^(${grp.content})${s.slice(grp.nextIdx)}`;
  }

  return s;
}

/**
 * Normalizes a raw math equation string (from Text box, MathOCR LaTeX, or Gemini Vision)
 * into a clean algebraic equation in `x` and `y` with positive symbolic parameter substitution.
 */
export function normalizeMathEquationForPlot(rawInput: string): string {
  if (!rawInput || !rawInput.trim()) return '';

  // Take the last non-empty equation line or last implication step
  const lines = splitAndCleanMathLatexLines(rawInput);
  let line = lines.length > 0 ? lines[lines.length - 1] : rawInput.trim();
  const arrowParts = line.split(/\\Rightarrow|\\Leftrightarrow|\\implies|⇒|⇔|->/);
  if (arrowParts.length > 1) {
    const lastPart = arrowParts[arrowParts.length - 1].trim();
    if (lastPart) line = lastPart;
  }

  // Repair any legacy `x^{2y}^{3}` (where a digit and a variable were merged inside `^{...}` before another `^`)
  line = line.replace(/\^\{(-?\d+(?:\.\d+)?)([a-zA-Zα-ωΑ-Ω])\}\s*\^/g, '^{$1}*$2^');

  let s = expandLatexConstructs(line);

  // Strip LaTeX formatting wrappers and normalize Unicode Greek math symbol variants
  s = s
    .replace(/ϕ/g, 'φ')
    .replace(/ϑ/g, 'θ')
    .replace(/ϰ/g, 'κ')
    .replace(/ϱ/g, 'ρ')
    .replace(/ϵ/g, 'ε')
    .replace(/ϖ/g, 'π')
    .replace(/\\left\s*\|([^|]+)\\right\s*\|/g, 'ABS($1)')
    .replace(/\|([^|=]+)\|/g, 'ABS($1)')
    .replace(/\\left\b|\\right\b|\\displaystyle\b/g, '')
    .replace(/\\(?:text|operatorname|mathrm|mathit|mathbf)\{([^}]*)\}/g, '$1')
    .replace(/\\(?:cdot|times)\b/g, '*')
    .replace(/[·×∙]/g, '*')
    .replace(/÷/g, '/')
    .replace(/[−–—]/g, '-')
    .replace(/\\sigma\s*\\upsilon\s*\\nu/gi, 'συν')
    .replace(/\\eta\s*\\mu/gi, 'ημ')
    .replace(/\\Sigma\b/g, 'Σ')
    .replace(/\\Delta\b/g, 'Δ')
    .replace(/\\Lambda\b/g, 'Λ')
    .replace(/\\alpha\b/g, 'α')
    .replace(/\\beta\b/g, 'β')
    .replace(/\\gamma\b/g, 'γ')
    .replace(/\\delta\b/g, 'δ')
    .replace(/\\(?:varepsilon|epsilon)\b/g, 'ε')
    .replace(/\\eta\b/g, 'η')
    .replace(/\\theta\b/g, 'θ')
    .replace(/\\kappa\b/g, 'κ')
    .replace(/\\lambda\b/g, 'λ')
    .replace(/\\mu\b/g, 'μ')
    .replace(/\\nu\b/g, 'ν')
    .replace(/\\rho\b/g, 'ρ')
    .replace(/\\sigma\b/g, 'σ')
    .replace(/\\tau\b/g, 'τ')
    .replace(/\\upsilon\b/g, 'υ')
    .replace(/\\(?:phi|varphi)\b/g, 'φ')
    .replace(/\\Phi\b/g, 'Φ')
    .replace(/\\omega\b/g, 'ω')
    .replace(/\\pi\b|\bpi\b|Π/gi, 'π');

  // Convert Unicode superscripts (e.g. x², y³, x⁻²) to ^(2), ^(3), ^(-2)
  const supMap: Record<string, string> = {
    '⁰': '0',
    '¹': '1',
    '²': '2',
    '³': '3',
    '⁴': '4',
    '⁵': '5',
    '⁶': '6',
    '⁷': '7',
    '⁸': '8',
    '⁹': '9',
    '⁺': '+',
    '⁻': '-',
  };
  s = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+/g, (match) => {
    const digits = match
      .split('')
      .map((ch) => supMap[ch] ?? '')
      .join('');
    return `^(${digits})`;
  });

  // Convert Unicode subscripts (e.g. y₁, y₂, x₀) to _1, _2, _0
  const subMap: Record<string, string> = {
    '₀': '_0',
    '₁': '_1',
    '₂': '_2',
    '₃': '_3',
    '₄': '_4',
    '₅': '_5',
    '₆': '_6',
    '₇': '_7',
    '₈': '_8',
    '₉': '_9',
  };
  s = s.replace(/[₀₁₂₃₄₅₆₇₈₉]/g, (ch) => subMap[ch] ?? ch);

  // Normalize trig & standard functions into uppercase tokens before single-letter variable splitting
  // Note: Do NOT use `\b` after Greek words (`ημ`, `συν`, `εφ`) or unparenthesized `sinx`/`cosx` because JS `\b` only matches ASCII!
  // Also rescue handwritten `συν` misread by OCR as `6uv`, `6*u*v`, `cuv` and handwritten `ημ` misread as `nk`, `np`, `uμ`, `n|r` before `(` or `^`!
  s = s
    .replace(/(?:[6σςcCgGsS]\s*\*?\s*[uυv]\s*\*?\s*[vνn])\s*\*?(?=\s*[\^(])/gi, 'COS')
    .replace(/(?:[ηnnhuυv]\s*\*?\s*\|?\s*\*?\s*[μmkprlI1|])\s*\*?(?=\s*[\^(])/gi, 'SIN')
    .replace(/\\?(?:sin(?!h)|ημιτ|ημ)/gi, 'SIN')
    .replace(/\\?(?:cos(?!h)|συνημ|συν|σ[uυv][vν])/gi, 'COS')
    .replace(/\\?(?:tan(?!h)|tg|εφ)/gi, 'TAN')
    .replace(/\\?(?:ln)\b/gi, 'LN')
    .replace(/\\?(?:log)\b/gi, 'LOG')
    .replace(/\\?(?:exp)\b/gi, 'EXP')
    .replace(/\\?(?:sqrt)\b/gi, 'SQRT')
    .replace(/√\s*\(([^)]+)\)/g, 'SQRT($1)')
    .replace(/√\s*([a-zA-Zα-ωΑ-Ω0-9]+)/g, 'SQRT($1)')
    .replace(/\\?(?:abs)\b/gi, 'ABS');

  // Convert f(x), g(x), y(x), f_1(x), y_1(x), x(t), u(t), v(t), y(t) (also accepting Greek χ)
  s = s
    .replace(/(?<![A-Z])\b[fghyFGH](?:\s*_\s*\{?\s*[0-9a-zA-Z]+\s*\}?|[0-9]+)?\s*\(\s*[xχ]\s*\)/g, 'y')
    .replace(/(?<![A-Z])\b[xuvyXUVY](?:\s*_\s*\{?\s*[0-9a-zA-Z]+\s*\}?|[0-9]+)?\s*\(\s*t\s*\)/g, 'y');

  // Remove subscripts like x_0, y_0, u_0, v_0, A_0 -> treat as symbolic positive constant b,
  // and amplitude/extrema subscripts like u_{max}, u^2_{max}, u_{mαx}, K_{m\alpha x}, x_{max}, a_{max}, F_{max}, K_{max}, U_{max} -> treat as symbolic amplitude A
  // (CRITICAL: also handles when `\alpha` was converted to `α ` with a trailing space inside `{m\alpha x}` or when the exponent precedes `_max` like `u^(2)_max` or `u^2_max`, preventing the trailing 'x' in 'max'/'mαx' from being mistaken for the horizontal coordinate variable x!)
  s = s
    .replace(/\\(?:max|min)\b/gi, (m) => m.slice(1).toLowerCase())
    .replace(/[μm]\s*[aα]\s*[xχ]/gi, 'max')
    .replace(/[μm]\s*[iι]\s*[nν]/gi, 'min')
    .replace(/([xyuvα-ωa-zA-Z])\s*(\^\s*(?:\([^)]+\)|[0-9.]+))\s*_\s*\{?\s*max\s*\}?/gi, 'A$2')
    .replace(/([xyuvα-ωa-zA-Z])\s*(\^\s*(?:\([^)]+\)|[0-9.]+))\s*_\s*\{?\s*min\s*\}?/gi, 'b$2')
    .replace(/([xyuvα-ωa-zA-Z])\s*(\^\s*(?:\([^)]+\)|[0-9.]+))\s*_\s*\{?\s*(?:0|o|αρχ|ολ|π|κ)\s*\}?/gi, 'b$2')
    .replace(/([xyuvα-ωa-zA-Z])\s*_\s*\{?\s*max\s*\}?/gi, 'A')
    .replace(/([xyuvα-ωa-zA-Z])\s*_\s*\{?\s*min\s*\}?/gi, 'b')
    .replace(/([xyuvα-ωa-zA-Z])\s*_\s*\{?\s*(?:0|o|αρχ|ολ)\s*\}?/gi, 'b')
    .replace(/_\s*\{?\s*max\s*\}?/gi, '')
    .replace(/_\s*\{?\s*min\s*\}?/gi, '')
    .replace(/\\[a-zA-Z]+/g, '');

  // Rewrite trig powers like `COS^(2)(ωt)` or `SIN^2(ωt)` into `((COS(ωt))^(2))`
  s = s.replace(
    /\b(SIN|COS|TAN)\s*\^\s*(\([0-9.+-]+\)|[0-9.]+)\s*\(([^()]+)\)/g,
    '(($1($3))^$2)'
  );

  // Replace Greek χ/Χ with x, and ψ/Ψ with y
  s = s.replace(/[χΧ]/g, 'x').replace(/[ψΨ]/g, 'y');

  // If equation has 't' on RHS (e.g. x = 2t + 1, y = 5t - 2, u = a*t, u = A*COS(ωt + π/2), K = 1/2 m u_max^2 συν^2(ωt)),
  // map LHS variable to y, treat any incidental x on RHS as constant A, and map t to x!
  // Note: use (?<![a-zA-Z])t(?![a-zA-Z]) instead of \bt\b so `2t`, `ωt`, `πt` also match cleanly!
  if (/(?<![a-zA-Z])t(?![a-zA-Z])/.test(s) && s.includes('=')) {
    const [lhs, rhs] = s.split('=');
    if (lhs && rhs && !/\b[yY]\b/.test(rhs) && /(?<![a-zA-Z])t(?![a-zA-Z])/.test(rhs)) {
      const rhsWithoutX = rhs.replace(/[xX]/g, 'A');
      s = `y = ${rhsWithoutX.replace(/(?<![a-zA-Z])t(?![a-zA-Z])/g, 'x')}`;
    }
  }

  // Handle uppercase X, Y as x, y
  s = s.replace(/X/g, 'x').replace(/Y/g, 'y');

  // Replace comma decimals (e.g. 1,5 -> 1.5)
  s = s.replace(/(\d),(\d)/g, '$1.$2');

  // If no '=' sign is present, treat the expression as `y = <expr>`
  if (!s.includes('=')) {
    s = `y = ${s}`;
  } else {
    // If multiple '=' exist (e.g. f(x) = y = 2x + 1), keep last two parts
    const eqParts = s.split('=').map((p) => p.trim()).filter(Boolean);
    if (eqParts.length >= 2) {
      s = `${eqParts[eqParts.length - 2]} = ${eqParts[eqParts.length - 1]}`;
    }
  }

  // Smart Physical / Non-(x,y) Variable & Indexed Function (y_1, y_2, u_1, u_2, x_1, x_2, f_1, g) Mapping:
  if (s.includes('=')) {
    const eqPos = s.indexOf('=');
    let lhsPart = s.slice(0, eqPos).trim();
    let rhsPart = s.slice(eqPos + 1).trim();

    // Normalize indexed LHS function identifiers like y_1, y_{1}, y1, u_1, u_2, x_1, x_2, f_1, f1, f, g, h -> y
    if (
      /^(?:Σ?[a-zA-Zα-ωΑ-Ω]\s*(?:_\s*\{?\s*[0-9a-zA-Zα-ωΑ-Ω]+\s*\}?|[1-9][0-9]*)|[fFgGhH])$/.test(lhsPart) &&
      !/\by\b/.test(rhsPart)
    ) {
      lhsPart = 'y';
    }

    const hasY = /\by\b/.test(`${lhsPart} = ${rhsPart}`);
    const hasX = /\bx\b/.test(`${lhsPart} = ${rhsPart}`);

    // 1. If there is no `y` in the equation and the LHS is a single variable/symbol (e.g. K, U, E, F, ΣF, P, V, a, u, v, s), map LHS -> `y`
    if (
      !hasY &&
      /^(?:Σ?[a-zA-Zα-ωΑ-Ω](?:_[a-zA-Z0-9α-ωΑ-Ω]+)?)$/.test(lhsPart) &&
      lhsPart !== 'x' &&
      lhsPart !== 'π'
    ) {
      lhsPart = 'y';
    }

    // 2. Universal Physics Independent Variable Hierarchy when `t` and `x` are not already present:
    // Priority: (a) velocity `u` / `υ` / `v` (e.g. K = 1/2 m u^2, p = m u, P = F u)
    //           (b) state/circuit/wave variables `V`, `T`, `P`, `I`, `R`, `r`, `f`, `h`, `s`, `q`
    //           (c) variable raised to a power
    if (!hasX) {
      const strippedRhs = rhsPart
        .replace(/\b(SIN|COS|TAN|SQRT|ABS|EXP|LN|LOG)\b/g, '')
        .replace(/[πΠ]/g, '');
      const velMatch = strippedRhs.match(/[uvυ]/);
      if (velMatch && velMatch[0]) {
        rhsPart = rhsPart.replace(new RegExp(velMatch[0], 'g'), 'x');
      } else {
        const powVarMatch = strippedRhs.match(/([a-zA-Zα-ωΑ-Ω])\s*\^/);
        if (
          powVarMatch &&
          powVarMatch[1] &&
          powVarMatch[1] !== 'y' &&
          powVarMatch[1] !== 'e' &&
          powVarMatch[1] !== 'A' &&
          powVarMatch[1] !== 'b' &&
          powVarMatch[1] !== 'π'
        ) {
          const targetVar = powVarMatch[1];
          rhsPart = rhsPart.replace(new RegExp(targetVar, 'g'), 'x');
        } else {
          const orderedPhysicsVars = [
            'r',
            'd',
            'l',
            's',
            'ω',
            'f',
            'λ',
            'θ',
            'T',
            'V',
            'I',
            'R',
            'q',
            'Q',
            'B',
            'P',
            'p',
            'n',
            'N',
            'A',
            'S',
            'h',
          ];
          const chosenVar = orderedPhysicsVars.find((v) => strippedRhs.includes(v));
          if (chosenVar) {
            rhsPart = rhsPart.replace(new RegExp(chosenVar, 'g'), 'x');
          }
        }
      }
    }

    s = `${lhsPart} = ${rhsPart}`;
  }

  return s.trim();
}

/**
 * Splits a raw multi-line or multi-function input (e.g. `"y_1 = x^2 - 9\ny_2 = x^2 - 16"` or `"u_1 = 10\nu_2 = 2 + 5t"`)
 * into distinct plottable equation items, extracting each function's display label (`y_1`, `y_2`, `u_1`, `u_2`, `f`, `g`, etc.)
 * as well as the vertical (`yAxisVar`) and horizontal (`xAxisVar`) axis variable symbols.
 */
export function extractEquationItemsForPlot(
  rawInput: string
): {
  rawLine: string;
  normalized: string;
  curveLabel: string | null;
  yAxisVar?: string;
  xAxisVar?: string;
}[] {
  if (!rawInput || !rawInput.trim()) return [];

  const subMap: Record<string, string> = {
    '₀': '_0',
    '₁': '_1',
    '₂': '_2',
    '₃': '_3',
    '₄': '_4',
    '₅': '_5',
    '₆': '_6',
    '₇': '_7',
    '₈': '_8',
    '₉': '_9',
  };

  const normalizeAxisVarSymbol = (sym: string): string => {
    const clean = sym.replace(/^\\Sigma\s*/i, 'Σ').trim();
    if (/^[yYψΨ]$/.test(clean)) return 'y';
    if (/^[uυv]$/.test(clean)) return 'u';
    if (/^[xχXΧ]$/.test(clean)) return 'x';
    if (/^Σ\s*F$/i.test(clean)) return 'ΣF';
    return clean;
  };

  // 1. Split by newlines and semicolons, merging lines that start with an implication arrow (⇒) into the previous line
  const initialLines = splitAndCleanMathLatexLines(rawInput)
    .flatMap((l) => l.split(/\s*;\s*/))
    .map((l) => l.trim())
    .filter(Boolean);

  const mergedDerivationLines: string[] = [];
  for (const l of initialLines) {
    if (/^(?:\\Rightarrow|\\Leftrightarrow|\\implies|⇒|⇔|->)/.test(l) && mergedDerivationLines.length > 0) {
      mergedDerivationLines[mergedDerivationLines.length - 1] += ` ${l}`;
    } else {
      mergedDerivationLines.push(l);
    }
  }

  // 2. Further split lines that contain multiple separate equations on one row (e.g. `y_1 = x^2 - 9, y_2 = x^2 - 16` or `u_1 = 10   u_2 = 2 + 5t`)
  const expandedLines: string[] = [];
  for (const rawL of mergedDerivationLines) {
    // Take last implication step if line has ⇒
    const arrowParts = rawL.split(/\\Rightarrow|\\Leftrightarrow|\\implies|⇒|⇔|->/);
    const effectiveLine = (arrowParts[arrowParts.length - 1] || rawL).trim();

    // Check comma-separated equations where each part has '='
    if (effectiveLine.includes(',')) {
      const commaParts = effectiveLine.split(/\s*,\s*/).filter(Boolean);
      if (commaParts.length >= 2 && commaParts.every((p) => p.includes('='))) {
        expandedLines.push(...commaParts);
        continue;
      }
    }

    // Check space-separated indexed functions like `y_1 = x^2 - 9 y_2 = x^2 - 16` or `u_1 = 10 u_2 = 2 + 5t`
    const spaceSplit = effectiveLine
      .split(/\s+(?=(?:Σ?[a-zA-Zα-ωΑ-Ω]\s*(?:_\s*\{?\s*[0-9a-zA-Z]+\s*\}?|[0-9₁₂₃₄])?(?:\s*\(\s*[xχt]\s*\))?)\s*=)/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (spaceSplit.length >= 2 && spaceSplit.every((p) => p.includes('='))) {
      expandedLines.push(...spaceSplit);
      continue;
    }

    expandedLines.push(effectiveLine);
  }

  const results: {
    rawLine: string;
    normalized: string;
    curveLabel: string | null;
    yAxisVar?: string;
    xAxisVar?: string;
  }[] = [];

  for (const line of expandedLines) {
    const cleanSubLine = line.replace(/[₀₁₂₃₄₅₆₇₈₉]/g, (ch) => subMap[ch] ?? ch);
    let explicitLabel: string | null = null;
    let itemYVar: string | undefined;
    let itemXVar: string | undefined;

    if (cleanSubLine.includes('=')) {
      const eqPos = cleanSubLine.indexOf('=');
      const rawLhs = cleanSubLine
        .slice(0, eqPos)
        .replace(/\\(?:text|mathrm|operatorname|mathit|mathbf)\{([^}]*)\}/g, '$1')
        .replace(/\\Sigma\b/g, 'Σ')
        .replace(/\\alpha\b/g, 'α')
        .replace(/\\(?:max|min)\b/gi, (m) => m.slice(1).toLowerCase())
        .replace(/[μm]\s*[aα]\s*[xχ]/gi, 'max')
        .replace(/[μm]\s*[iι]\s*[nν]/gi, 'min')
        .replace(/\\left|\\right/g, '')
        .trim();
      const rawRhs = cleanSubLine
        .slice(eqPos + 1)
        .replace(/\\(?:text|mathrm|operatorname|mathit|mathbf)\{([^}]*)\}/g, '$1')
        .replace(/\\left|\\right/g, '')
        .trim();

      const subMatch = rawLhs.match(
        /^(Σ?[a-zA-Zα-ωΑ-Ω])\s*_\s*\{?\s*([0-9a-zA-Zα-ωΑ-Ω]+)\s*\}?(?:\s*\(\s*([xχt])\s*\))?$/
      );
      const digitMatch = rawLhs.match(/^(Σ?[a-zA-Zα-ωΑ-Ω])([1-9])(?:\s*\(\s*([xχt])\s*\))?$/);
      const fnNameMatch = rawLhs.match(/^(Σ?[a-zA-Zα-ωΑ-Ω])\s*\(\s*([xχt])\s*\)$/);
      const plainLhsMatch = rawLhs.match(/^(Σ?[a-zA-Zα-ωΑ-Ω])$/);

      if (subMatch && subMatch[2] !== '0') {
        const rawBase = subMatch[1];
        const sub = subMatch[2];
        const argVar = subMatch[3];
        if (/^[fFgGhH]$/.test(rawBase)) {
          explicitLabel = `${rawBase}_${sub}`;
          itemYVar = 'y';
        } else if (/^[1-9]$/.test(sub)) {
          // Indexed functions like y_1, y_2, u_1, u_2, x_1, x_2
          const normBase = normalizeAxisVarSymbol(rawBase);
          explicitLabel = `${normBase}_${sub}`;
          itemYVar = normBase;
        } else {
          // Physical subscript like K_max, U_max, V_0, V_απ, P_εξ, E_επ, I_εν, a_κ, F_κ
          const normBase = normalizeAxisVarSymbol(rawBase);
          itemYVar = `${normBase}_${sub}`;
        }
        if (argVar) itemXVar = normalizeAxisVarSymbol(argVar);
      } else if (digitMatch) {
        const rawBase = digitMatch[1];
        const sub = digitMatch[2];
        const argVar = digitMatch[3];
        if (/^[fFgGhH]$/.test(rawBase)) {
          explicitLabel = `${rawBase}_${sub}`;
          itemYVar = 'y';
        } else {
          const normBase = normalizeAxisVarSymbol(rawBase);
          explicitLabel = `${normBase}_${sub}`;
          itemYVar = normBase;
        }
        if (argVar) itemXVar = normalizeAxisVarSymbol(argVar);
      } else if (fnNameMatch) {
        const rawBase = fnNameMatch[1];
        const argVar = fnNameMatch[2];
        itemXVar = normalizeAxisVarSymbol(argVar);
        if (/^[fFgGhH]$/.test(rawBase)) {
          explicitLabel = rawBase;
          itemYVar = 'y';
        } else {
          itemYVar = normalizeAxisVarSymbol(rawBase);
        }
      } else if (plainLhsMatch) {
        const rawBase = plainLhsMatch[1];
        if (/^[fFgGhH]$/.test(rawBase)) {
          explicitLabel = rawBase;
          itemYVar = 'y';
        } else if (/^[yYψΨ]$/.test(rawBase)) {
          itemYVar = 'y';
        } else if (/^[xχXΧ]$/.test(rawBase)) {
          if (/\bt\b/.test(rawRhs)) {
            itemYVar = 'x';
          }
        } else if (!/\b[yYψΨ]\b/.test(rawRhs)) {
          itemYVar = normalizeAxisVarSymbol(rawBase);
        }
      }

      if (!itemXVar) {
        const strippedRhs = rawRhs
          .replace(/\\omega\b/g, 'ω')
          .replace(/\\lambda\b/g, 'λ')
          .replace(/\\theta\b/g, 'θ')
          .replace(/\\(?:phi|varphi)\b/g, 'φ')
          .replace(/\\Phi\b/g, 'Φ')
          .replace(/\\alpha\b/g, 'α')
          .replace(/\\?(?:sin|cos|tan|tg|ln|log|exp|sqrt|abs|ημιτ|ημ|συνημ|συν|εφ|max|min|pi|cdot|times|frac|dfrac|tfrac)\b/gi, '')
          .replace(/\\?(?:ημιτ|ημ|συνημ|συν|εφ|[μm]\s*[aα]\s*[xχ]|[μm]\s*[iι]\s*[nν])/gi, '')
          .replace(/\\[a-zA-Z]+/g, '')
          .replace(/[πΠ]/g, '')
          .replace(/[a-zA-Zα-ωΑ-Ω]\s*(?:\^\s*\{?[0-9.+-]+\}?)?\s*_\s*\{?[0-9a-zA-Zα-ωΑ-Ω]+\}?/g, '')
          .replace(/_\{?[0-9a-zA-Zα-ωΑ-Ω]+\}?/g, '');
        // Universal Physics Independent Variable Hierarchy: t -> x -> u -> state variables
        if (/(?<![a-zA-Z])t(?![a-zA-Z])/.test(strippedRhs)) {
          itemXVar = 't';
        } else if (/[xχXΧ]/.test(strippedRhs)) {
          itemXVar = 'x';
        } else if (/[uυv]/.test(strippedRhs)) {
          itemXVar = 'u';
        } else {
          const powMatch = strippedRhs.match(/([a-zA-Zα-ωΑ-Ω])\s*\^/);
          if (powMatch && powMatch[1] && !/^[yYeEAπΠ]$/.test(powMatch[1])) {
            itemXVar = normalizeAxisVarSymbol(powMatch[1]);
          } else {
            const orderedPhysicsVars = [
              'r',
              'd',
              'l',
              's',
              'ω',
              'f',
              'λ',
              'θ',
              'T',
              'V',
              'I',
              'R',
              'q',
              'Q',
              'B',
              'P',
              'p',
              'n',
              'N',
              'A',
              'S',
              'h',
            ];
            const chosenVar = orderedPhysicsVars.find((v) => strippedRhs.includes(v));
            if (chosenVar) {
              itemXVar = normalizeAxisVarSymbol(chosenVar);
            }
          }
        }
      }
    }

    const norm = normalizeMathEquationForPlot(cleanSubLine);
    if (!norm || !norm.includes('=')) continue;
    // Avoid duplicate identical normalized equations unless they have different explicit labels
    if (
      results.some(
        (r) =>
          r.normalized.replace(/\s+/g, '') === norm.replace(/\s+/g, '') &&
          r.curveLabel === explicitLabel
      )
    ) {
      continue;
    }
    results.push({
      rawLine: line,
      normalized: norm,
      curveLabel: explicitLabel,
      yAxisVar: itemYVar,
      xAxisVar: itemXVar,
    });
  }

  const sharedYVar =
    results.find((r) => r.yAxisVar && r.yAxisVar !== 'y')?.yAxisVar ||
    results.find((r) => r.yAxisVar)?.yAxisVar ||
    'y';
  const sharedXVar =
    results.find((r) => r.xAxisVar && r.xAxisVar !== 'x')?.xAxisVar ||
    results.find((r) => r.xAxisVar)?.xAxisVar ||
    (sharedYVar === 'u' || sharedYVar === 'v' || sharedYVar === 's' ? 't' : 'x');

  if (results.length >= 2) {
    return results.slice(0, 4).map((item, idx) => ({
      ...item,
      curveLabel: item.curveLabel || `${sharedYVar}_${idx + 1}`,
      yAxisVar: sharedYVar,
      xAxisVar: sharedXVar,
    }));
  }

  return results.map((item) => ({
    ...item,
    yAxisVar: item.yAxisVar || sharedYVar,
    xAxisVar: item.xAxisVar || sharedXVar,
  }));
}

type MathExprToken =
  | { type: 'num'; value: number }
  | { type: 'var'; name: 'x' | 'y' }
  | { type: 'func'; name: 'SIN' | 'COS' | 'TAN' | 'LN' | 'LOG' | 'EXP' | 'SQRT' | 'ABS' }
  | { type: 'op'; value: '+' | '-' | '*' | '/' | '^' }
  | { type: 'paren'; value: '(' | ')' };

/**
 * Compiles an algebraic expression string (after `normalizeMathEquationForPlot`)
 * into a fast numerical evaluator `(x: number, y: number) => number`.
 * Automatically substitutes positive constants for symbolic parameters (`a, b, c, α, β, γ, k, m, p, R, r...`)
 * and inserts implicit multiplication (`2x` -> `2*x`, `ax` -> `a*x`, `(x+1)(x-1)` -> `(x+1)*(x-1)`).
 */
export function compileMathExprEvaluator(
  exprStr: string,
  paramOverrides?: Record<string, number>
): (x: number, y: number) => number {
  const defaultParams: Record<string, number> = {
    a: 1.35,
    α: 1.35,
    A: 1.35,
    b: 1.5,
    β: 1.5,
    B: 1.5,
    c: 0.8,
    γ: 0.8,
    C: 0.8,
    d: 1.0,
    δ: 1.0,
    k: 1.2,
    κ: 1.2,
    l: 1.0,
    λ: 1.0,
    m: 1.2,
    μ: 1.2,
    n: 1.0,
    ν: 1.0,
    p: 1.2,
    q: 1.0,
    r: 1.5,
    ρ: 1.5,
    R: 1.5,
    u: 1.2,
    v: 1.2,
    w: 1.0,
    ω: 1.0,
    π: Math.PI,
    Π: Math.PI,
    e: Math.E,
    ...(paramOverrides || {}),
  };

  const rawTokens: MathExprToken[] = [];
  const fnNames = ['SIN', 'COS', 'TAN', 'SQRT', 'ABS', 'EXP', 'LOG', 'LN'] as const;
  let i = 0;
  while (i < exprStr.length) {
    const ch = exprStr[i];
    if (/\s/.test(ch) || ch === '{' || ch === '}') {
      i++;
      continue;
    }
    // Check function names first
    let matchedFn: (typeof fnNames)[number] | null = null;
    for (const fn of fnNames) {
      if (exprStr.startsWith(fn, i)) {
        matchedFn = fn;
        break;
      }
    }
    if (matchedFn) {
      rawTokens.push({ type: 'func', name: matchedFn });
      i += matchedFn.length;
      continue;
    }

    // Number literal
    if (/\d/.test(ch) || (ch === '.' && i + 1 < exprStr.length && /\d/.test(exprStr[i + 1]))) {
      let j = i;
      while (j < exprStr.length && /[\d.]/.test(exprStr[j])) j++;
      const numVal = parseFloat(exprStr.slice(i, j));
      rawTokens.push({ type: 'num', value: Number.isFinite(numVal) ? numVal : 1 });
      i = j;
      continue;
    }

    // Operators
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
      rawTokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }

    // Parentheses / brackets
    if (ch === '(' || ch === '[') {
      rawTokens.push({ type: 'paren', value: '(' });
      i++;
      continue;
    }
    if (ch === ')' || ch === ']') {
      rawTokens.push({ type: 'paren', value: ')' });
      i++;
      continue;
    }

    // Variable x or y
    if (ch === 'x' || ch === 'y') {
      rawTokens.push({ type: 'var', name: ch });
      i++;
      continue;
    }

    // Any symbolic parameter letter (Latin or Greek: a, b, c, α, β, γ, R, r, k, m, etc.) -> positive constant!
    if (/[a-zA-Zα-ωΑ-Ω]/.test(ch)) {
      const val = defaultParams[ch] ?? 1.2;
      rawTokens.push({ type: 'num', value: val });
      i++;
      continue;
    }

    i++;
  }

  // Insert implicit '*' tokens where needed:
  // Left is ('num' | 'var' | ')') and Right is ('num' | 'var' | 'func' | '(')
  const tokens: MathExprToken[] = [];
  for (let k = 0; k < rawTokens.length; k++) {
    const cur = rawTokens[k];
    if (tokens.length > 0) {
      const prev = tokens[tokens.length - 1];
      const leftCanMul =
        prev.type === 'num' ||
        prev.type === 'var' ||
        (prev.type === 'paren' && prev.value === ')');
      const rightCanMul =
        cur.type === 'num' ||
        cur.type === 'var' ||
        cur.type === 'func' ||
        (cur.type === 'paren' && cur.value === '(');
      if (leftCanMul && rightCanMul) {
        tokens.push({ type: 'op', value: '*' });
      }
    }
    tokens.push(cur);
  }

  // Recursive descent AST compiler so `-x^2` is evaluated as `-(x^2)` (power binds tighter than unary minus!)
  type EvalNode = (x: number, y: number) => number;
  let pos = 0;

  const parseExpr = (): EvalNode => {
    let left = parseTerm();
    while (pos < tokens.length) {
      const tok = tokens[pos];
      if (tok.type === 'op' && (tok.value === '+' || tok.value === '-')) {
        pos++;
        const op = tok.value;
        const right = parseTerm();
        const prevLeft = left;
        left = op === '+' ? (x, y) => prevLeft(x, y) + right(x, y) : (x, y) => prevLeft(x, y) - right(x, y);
      } else {
        break;
      }
    }
    return left;
  };

  const parseTerm = (): EvalNode => {
    let left = parseUnary();
    while (pos < tokens.length) {
      const tok = tokens[pos];
      if (tok.type === 'op' && (tok.value === '*' || tok.value === '/')) {
        pos++;
        const op = tok.value;
        const right = parseUnary();
        const prevLeft = left;
        left =
          op === '*'
            ? (x, y) => prevLeft(x, y) * right(x, y)
            : (x, y) => {
                const den = right(x, y);
                return Math.abs(den) < 1e-9 ? NaN : prevLeft(x, y) / den;
              };
      } else {
        break;
      }
    }
    return left;
  };

  // Unary +/- is LOWER precedence than Power (`^`), so `-x^2` = `-(x^2)`!
  const parseUnary = (): EvalNode => {
    if (pos < tokens.length) {
      const tok = tokens[pos];
      if (tok.type === 'op' && (tok.value === '+' || tok.value === '-')) {
        pos++;
        const operand = parseUnary();
        return tok.value === '-' ? (x, y) => -operand(x, y) : operand;
      }
    }
    return parsePower();
  };

  const parsePower = (): EvalNode => {
    const base = parsePrimary();
    if (pos < tokens.length) {
      const tok = tokens[pos];
      if (tok.type === 'op' && tok.value === '^') {
        pos++;
        const exp = parseUnary();
        return (x, y) => {
          const bVal = base(x, y);
          const eVal = exp(x, y);
          if (!Number.isFinite(bVal) || !Number.isFinite(eVal)) return NaN;
          // Handle integer powers (including odd powers of negative numbers like (-2)^3 = -8)
          const roundedExp = Math.round(eVal);
          if (Math.abs(eVal - roundedExp) < 1e-7) {
            return Math.pow(bVal, roundedExp);
          }
          return bVal < 0 ? NaN : Math.pow(bVal, eVal);
        };
      }
    }
    return base;
  };

  const parsePrimary = (): EvalNode => {
    if (pos >= tokens.length) return () => 0;
    const tok = tokens[pos];
    if (tok.type === 'num') {
      pos++;
      const v = tok.value;
      return () => v;
    }
    if (tok.type === 'var') {
      pos++;
      return tok.name === 'x' ? (x) => x : (_x, y) => y;
    }
    if (tok.type === 'func') {
      pos++;
      const fnName = tok.name;
      // Support trig/function powers like `COS^(2)(x)` or `SIN^2(x)` where `^ exp` precedes `(arg)`
      let fnExpNode: EvalNode | null = null;
      const powTok = tokens[pos];
      if (powTok && powTok.type === 'op' && powTok.value === '^') {
        pos++;
        fnExpNode = parseUnary();
        // If implicit '*' was inserted between `^(2)` and `(arg)`, consume it
        const mulTok = tokens[pos];
        if (mulTok && mulTok.type === 'op' && mulTok.value === '*') {
          pos++;
        }
      }
      let argNode: EvalNode;
      const openTok = tokens[pos];
      if (openTok && openTok.type === 'paren' && openTok.value === '(') {
        pos++;
        argNode = parseExpr();
        const closeTok = tokens[pos];
        if (closeTok && closeTok.type === 'paren' && closeTok.value === ')') {
          pos++;
        }
      } else {
        argNode = parseTerm();
      }
      const baseFnNode: EvalNode = (x, y) => {
        const val = argNode(x, y);
        if (!Number.isFinite(val)) return NaN;
        switch (fnName) {
          case 'SIN':
            return Math.sin(val);
          case 'COS':
            return Math.cos(val);
          case 'TAN': {
            const c = Math.cos(val);
            return Math.abs(c) < 1e-3 ? NaN : Math.tan(val);
          }
          case 'SQRT':
            return val < 0 ? NaN : Math.sqrt(val);
          case 'ABS':
            return Math.abs(val);
          case 'EXP':
            return Math.exp(val);
          case 'LN':
            return val <= 0 ? NaN : Math.log(val);
          case 'LOG':
            return val <= 0 ? NaN : Math.log10(val);
        }
      };
      if (fnExpNode) {
        const expEval = fnExpNode;
        return (x, y) => {
          const bVal = baseFnNode(x, y);
          const eVal = expEval(x, y);
          if (!Number.isFinite(bVal) || !Number.isFinite(eVal)) return NaN;
          const roundedExp = Math.round(eVal);
          if (Math.abs(eVal - roundedExp) < 1e-7) {
            return Math.pow(bVal, roundedExp);
          }
          return bVal < 0 ? NaN : Math.pow(bVal, eVal);
        };
      }
      return baseFnNode;
    }
    if (tok.type === 'paren' && tok.value === '(') {
      pos++;
      const inner = parseExpr();
      const closeTok = tokens[pos];
      if (closeTok && closeTok.type === 'paren' && closeTok.value === ')') {
        pos++;
      }
      return inner;
    }
    pos++;
    return () => 0;
  };

  const root = parseExpr();
  return root;
}

/**
 * Creates an independent editable `TextObject` in the flowing "🖋️ Ρέουσα" (`'neohellenic'`) font
 * for diagram axis titles & quantitative/qualitative extrema annotations
 * (e.g. `K`, `U`, `E`, `F`, `ΣF`, `x`, `y`, `u`, `a`, `t`, `-u_max`, `+u_max`, `K_max`, `-A`, `+A`, `-3`, `3`, `-9`).
 */
export function createMathGraphLabelText(
  label: string,
  anchorX: number,
  anchorY: number,
  align: 'left' | 'center' | 'right',
  fontSize: number,
  color: string,
  layerId: string,
  groupId: string,
  idPrefix: string
): TextObject {
  const [mainPart, subPart] = label.split('_');
  const measureStrW = (str: string, sz: number) => {
    let w = 0;
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (ch === '-' || ch === '.' || ch === ',' || ch === '/' || ch === ' ') {
        w += sz * 0.34;
      } else if (ch === '1' || ch === 'i' || ch === 'l' || ch === 'I') {
        w += sz * 0.4;
      } else {
        w += sz * 0.54;
      }
    }
    return w;
  };
  const mainW = measureStrW(mainPart, fontSize);
  const subW = subPart ? measureStrW(subPart, fontSize * 0.72) + 1.5 : 0;
  const estW = mainW + subW + 1;
  const estH = fontSize * 1.05;
  const x =
    align === 'center'
      ? Math.round(anchorX - estW / 2)
      : align === 'right'
      ? Math.round(anchorX - estW)
      : Math.round(anchorX);
  const y = Math.round(anchorY - estH / 2);
  return {
    id: `math-graph-txt-${idPrefix}`,
    x,
    y,
    text: label,
    color,
    fontSize: Math.round(fontSize),
    bold: true,
    fontFamily: 'neohellenic',
    layerId,
    groupId,
  };
}

/**
 * Specialized Greek Physics Oscillation Diagram Builder:
 * Recognizes and plots textbook oscillation diagrams (qualitative or quantitative) with blue dashed
 * amplitude/extrema projection lines and textbook axis/extrema labels.
 */
export interface WaveTwoVarDetection {
  isWaveXT: boolean;
  yVar: 'y' | 'u_y' | 'u' | 'a_y' | 'a' | 'φ';
  depSymbol: string;
  depName: string;
  isStanding: boolean;
  isCos: boolean;
  isNeg: boolean;
  numAmp: string;
  forcedMode?: 'snapshot-x' | 'oscillation-t';
  compact: string;
}

export function normalizePhysicsEquationToCompact(rawInput: string): string {
  if (!rawInput || !rawInput.trim()) return '';
  const lines = splitAndCleanMathLatexLines(rawInput);
  let raw = lines.length > 0 ? lines[lines.length - 1] : rawInput.trim();
  const arrowParts = raw.split(/\\Rightarrow|\\Leftrightarrow|\\implies|⇒|⇔|->/);
  if (arrowParts.length > 1) {
    const lastPart = arrowParts[arrowParts.length - 1].trim();
    if (lastPart) raw = lastPart;
  }

  let expanded = expandLatexConstructs(raw)
    .replace(/ϕ/g, 'φ')
    .replace(/ϑ/g, 'θ')
    .replace(/ϰ/g, 'κ')
    .replace(/ϱ/g, 'ρ')
    .replace(/ϵ/g, 'ε')
    .replace(/ϖ/g, 'π')
    .replace(/\\Sigma\b/g, 'Σ')
    .replace(/\\Delta\b/g, 'D')
    .replace(/\\Lambda\b/g, 'Λ')
    .replace(/\\lambda\b/g, 'λ')
    .replace(/\\omega\b/g, 'ω')
    .replace(/\\pi\b|\bpi\b|Π/gi, 'π')
    .replace(/3\.14159\d*|3\.14\b/g, 'π')
    .replace(/6\.283\d*|6\.28\b/g, '2*π')
    .replace(/\\alpha\b/g, 'α')
    .replace(/\\beta\b/g, 'β')
    .replace(/\\gamma\b/g, 'γ')
    .replace(/\\(?:varepsilon|epsilon)\b/g, 'ε')
    .replace(/\\mathcal\{E\}/g, 'E')
    .replace(/\\sigma\s*\\upsilon\s*\\nu/gi, 'συν')
    .replace(/\\eta\s*\\mu/gi, 'ημ')
    .replace(/\\eta\b/g, 'η')
    .replace(/\\theta\b/g, 'θ')
    .replace(/\\rho\b/g, 'ρ')
    .replace(/\\sigma\b/g, 'σ')
    .replace(/\\tau\b/g, 'τ')
    .replace(/\\Phi\b/g, 'Φ')
    .replace(/\\(?:phi|varphi)\b/g, 'φ')
    .replace(/\\mu\b/g, 'm')
    .replace(/\\(?:upsilon|nu)\b/g, 'u')
    .replace(/\\kappa\b/g, 'k')
    .replace(/\\(?:text|mathrm|operatorname|mathit|mathbf)\{([^}]*)\}/g, '$1')
    .replace(/\\(?:max|min)\b/gi, (m) => m.slice(1).toLowerCase())
    .replace(/(?:[6σςcCgGsS]\s*\*?\s*[uυv]\s*\*?\s*[vνn])(?=\s*\*?\s*[\^(ωπtτxχ0-9])/gi, 'συν')
    .replace(/(?:[4ηnnhuυv]\s*\*?\s*\|?\s*\*?\s*[μmkprlI1|h])(?=\s*\*?\s*[\^(ωπtτxχ0-9])/gi, 'ημ')
    .replace(/σ\s*[uυv]\s*[vν]/gi, 'συν')
    .replace(/η\s*[μm]/gi, 'ημ')
    .replace(/\\left\b|\\right\b|\\displaystyle\b/g, '')
    .replace(/\\[,;!]\s*/g, '')
    .replace(/_\{([^}]*)\}/g, (_, sub) => `_${sub.replace(/\s+/g, '')}`)
    .replace(/₀/g, '_0')
    .replace(/₁/g, '_1')
    .replace(/₂/g, '_2')
    .replace(/_[oO0οΟ](?![a-zA-Zα-ωΑ-Ω])/g, '_0')
    .replace(/\b([AEΑΕxχuυv])\s*_\s*[oO0οΟ](?![a-zA-Zα-ωΑ-Ω])/g, '$1_0')
    .replace(/\b([AEΑΕ])[oO0οΟ](?![a-zA-Zα-ωΑ-Ω])/g, '$1_0')
    .replace(/[μm]\s*[αa]\s*[xχ]/gi, 'max')
    .replace(/[μm]\s*[iι]\s*[nν]/gi, 'min')
    .replace(/\\(?:cdot|times)\b/g, '*')
    .replace(/[·×∙]/g, '*')
    .replace(/[−–—]/g, '-')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/⁴/g, '^4')
    .replace(/\^\(\s*([0-9]+)\s*\)/g, '^$1')
    .replace(/([a-zA-Zα-ωΑ-Ω])\s*\^2\s*_\s*max/gi, '$1_max^2')
    .replace(/([a-zA-Zα-ωΑ-Ω])\s*\^2\s*_\s*0/gi, '$1_0^2')
    .replace(/Κ/g, 'K')
    .replace(/Ε/g, 'E')
    .replace(/Α/g, 'A')
    .replace(/Υ/g, 'U')
    .replace(/[χΧ]/g, 'x')
    .replace(/[ψΨ]/g, 'y')
    .replace(/τ(?=\s*[)+-])/g, 't')
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/\s+/g, '')
    .trim();

  for (let pass = 0; pass < 5; pass++) {
    expanded = expanded
      .replace(/(?<![a-zA-Zα-ωΑ-Ω0-9_^])\(\s*([a-zA-Zα-ωΑ-Ω0-9_.*^/]+)\s*\)/g, '$1')
      .replace(
        /(?<![a-zA-Zα-ωΑ-Ω0-9_^])\(\s*([a-zA-Zα-ωΑ-Ω0-9_.*^]+\s*\/\s*\([a-zA-Zα-ωΑ-Ω0-9_.*^+-]+\))\s*\)/g,
        '$1'
      )
      .replace(/\(\s*(1\/2|0\.5)\s*\)/g, '$1');
  }

  expanded = expanded
    .replace(/[μm][αa][xχ]/gi, 'max')
    .replace(/[μm][iι][nν]/gi, 'min')
    // Rescue handwritten λ in wave fraction denominators (e.g. 2πx/7 or 2πx/A -> 2πx/λ when paired with /T)
    .replace(
      /(\/T\s*[-+]\s*\(?(?:2\*?π\*?)?[xχ]\)?\/)(?:7|A|X|r|1|l)(?=[)+-]|$)/g,
      '$1λ'
    );

  // Only attempt to rescue mangled handwritten trig tokens if NO valid trig function (`συν`, `ημ`, `cos`, `sin`) is already present before `(`!
  // (Previously, a lazy `\*?` before `(?!συν)` caused `*συν(ωt)` to match `[...*]{1,5}` and get overwritten with `ημ`!)
  if (!/(?:συν|συνημ|cos|ημ|ημιτ|sin)\^?2?\*?\(/i.test(expanded)) {
    expanded = expanded
      // Rescue any mangled handwritten συν / ημ after e^(...) in Damped Oscillation before `(ωt` or `(2π`
      .replace(
        /(e\^(?:\([^)]+\)|-?[a-zA-Zα-ωΑ-Ω0-9._]+\*?[tτ])\*+)(?!συν|συνημ|cos|ημ|ημιτ|sin)([6σςcCgGsS][a-zA-Zα-ωΑ-Ω|]{1,4})(?=\(?\(?(?:ω|2\*?π|[0-9.]+\*?[tτ]|[tτ]))/i,
        '$1συν'
      )
      .replace(
        /(e\^(?:\([^)]+\)|-?[a-zA-Zα-ωΑ-Ω0-9._]+\*?[tτ]))(?!\*)(?!συν|συνημ|cos|ημ|ημιτ|sin)([6σςcCgGsS][a-zA-Zα-ωΑ-Ω|]{1,4})(?=\(?\(?(?:ω|2\*?π|[0-9.]+\*?[tτ]|[tτ]))/i,
        '$1συν'
      )
      .replace(
        /(e\^(?:\([^)]+\)|-?[a-zA-Zα-ωΑ-Ω0-9._]+\*?[tτ])\*+)(?!συν|συνημ|cos|ημ|ημιτ|sin)([a-zA-Zα-ωΑ-Ω0-9|]{1,5})(?=\(\(?(?:ω|2\*?π|[0-9.]+\*?[tτ]|[tτ]))/i,
        '$1ημ'
      )
      .replace(
        /(e\^(?:\([^)]+\)|-?[a-zA-Zα-ωΑ-Ω0-9._]+\*?[tτ]))(?!\*)(?!συν|συνημ|cos|ημ|ημιτ|sin)([a-zA-Zα-ωΑ-Ω0-9|]{1,5})(?=\(\(?(?:ω|2\*?π|[0-9.]+\*?[tτ]|[tτ]))/i,
        '$1ημ'
      )
      // Rescue any mangled handwritten ημ after amplitude A before wave phase `(2πt/T` or `(t/T` or `(ωt`
      .replace(
        /(=-?(?:[0-9.]+|[AΑaαuυv](?:_max|_0)?)\*+)(?!συν|συνημ|cos|ημ|ημιτ|sin)([a-zA-Zα-ωΑ-Ω|]{1,5})(?=\(\(?(?:2\*?π|[tτ]\/T|ω\*?[tτ]))/i,
        '$1ημ'
      )
      .replace(
        /(=-?(?:[0-9.]+|[AΑaαuυv](?:_max|_0)?))(?!\*)(?!συν|συνημ|cos|ημ|ημιτ|sin)([a-zA-Zα-ωΑ-Ω|]{1,5})(?=\(\(?(?:2\*?π|[tτ]\/T|ω\*?[tτ]))/i,
        '$1ημ'
      );
  }

  return expanded.replace(/\\+([a-zA-Z]+)/g, '$1');
}

export function parseWaveTwoVarFromCompact(compact: string): WaveTwoVarDetection | null {
  if (!compact) return null;
  const eqIdx = compact.indexOf('=');
  if (eqIdx <= 0) return null;
  const lhs = compact.slice(0, eqIdx).trim();
  const rhs = compact.slice(eqIdx + 1).trim();

  const lhsM = lhs.match(/^(y|u_?y|υ_?y|v_?y|u|υ|v|a_?y|α_?y|a|α|φ)(?:\(([xχtτ,\s]+)\))?$/i);
  if (!lhsM) return null;

  const rawSym = lhsM[1];
  const yVar: WaveTwoVarDetection['yVar'] = /^u_?y|υ_?y|v_?y$/i.test(rawSym)
    ? 'u_y'
    : /^u|υ|v$/i.test(rawSym)
    ? 'u'
    : /^a_?y|α_?y$/i.test(rawSym)
    ? 'a_y'
    : /^a|α$/i.test(rawSym)
    ? 'a'
    : /^φ$/i.test(rawSym)
    ? 'φ'
    : 'y';

  const arg = (lhsM[2] || '').replace(/\s+/g, '');
  const forcedMode: WaveTwoVarDetection['forcedMode'] = /^[xχ]$/i.test(arg)
    ? 'snapshot-x'
    : /^[tτ]$/i.test(arg)
    ? 'oscillation-t'
    : undefined;

  const rhsClean = rhs.replace(/max|min|exp|text|σταθ|const|sqrt|abs/gi, '');
  const trigMatches = rhsClean.match(/συνημ|συν|cos|ημιτ|ημ|sin/gi) || [];

  const rhsVars = rhsClean.replace(/συνημ|συν|cos|ημιτ|ημ|sin/gi, '');
  const hasT =
    /(?:^|[^a-zA-Zα-ωΑ-Ω_])[tτ](?:$|[^a-zA-Zα-ωΑ-Ω_])|[0-9πωf]\*?[tτ]|[tτ]\/T/.test(rhsVars);
  const hasX =
    /(?:^|[^a-zA-Zα-ωΑ-Ω_])[xχ](?:$|[^a-zA-Zα-ωΑ-Ω_])|[0-9πk]\*?[xχ]|[xχ]\/[λuυv7A]/.test(rhsVars);
  const hasTandLambda =
    /\/T(?:[^a-zA-Zα-ωΑ-Ω_]|$)/.test(rhsVars) && /\/[λ7A](?:[^a-zA-Zα-ωΑ-Ω_]|$)/.test(rhsVars);
  const hasCanonicalWavePhase =
    hasTandLambda ||
    (/2\*?π\*?[tτ]/.test(rhsVars) && /2\*?π\*?[xχ]/.test(rhsVars)) ||
    (/[tτ]\/T/.test(rhsVars) && /[xχ]\/[λuυv7A]/.test(rhsVars)) ||
    (/ω\*?[tτ]/.test(rhsVars) && /k\*?[xχ]/.test(rhsVars));
  const hasInterferenceR = /r_?1/.test(rhsVars) && /r_?2/.test(rhsVars) && hasT;

  if (yVar !== 'φ' && trigMatches.length === 0 && !hasCanonicalWavePhase) return null;
  if (!((hasT && hasX) || hasTandLambda || hasCanonicalWavePhase || hasInterferenceR)) return null;

  const isStanding = trigMatches.length >= 2;
  const isNeg = rhs.startsWith('-');
  const relevantTrig = (
    isStanding ? trigMatches[trigMatches.length - 1] : trigMatches[0] || ''
  ).toLowerCase();
  const isCos =
    relevantTrig === 'συν' ||
    relevantTrig === 'συνημ' ||
    relevantTrig === 'cos' ||
    ((yVar === 'u' || yVar === 'u_y') && !relevantTrig);

  const ampM = rhs.match(/^-?([0-9.]+)\*?(?:συνημ|συν|cos|ημιτ|ημ|sin)/i);
  const numAmp = ampM && !isStanding ? ampM[1] : '';

  const depName =
    yVar === 'u' || yVar === 'u_y'
      ? 'Ταχύτητα ταλάντωσης'
      : yVar === 'a' || yVar === 'a_y'
      ? 'Επιτάχυνση ταλάντωσης'
      : yVar === 'φ'
      ? 'Φάση κύματος'
      : isStanding
      ? 'Απομάκρυνση στάσιμου κύματος'
      : 'Απομάκρυνση κύματος';

  return {
    isWaveXT: true,
    yVar,
    depSymbol: yVar,
    depName,
    isStanding,
    isCos,
    isNeg,
    numAmp,
    forcedMode,
    compact,
  };
}

/**
 * Detects whether a handwritten or typed equation is a 2-variable Wave Equation in (x, t)
 * (`y(x,t)`, `u(x,t)`, `u_y(x,t)`, `a(x,t)`, `a_y(x,t)`, `φ(x,t)` — travelling or standing wave)
 * so the UI can ask the user whether they want:
 * - `snapshot-x`: Στιγμιότυπο Κύματος f(x) με t = σταθ.
 * - `oscillation-t`: Διάγραμμα Ταλάντωσης Σημείου f(t) με x = σταθ. (από t = t_αφ = x/u και μετά)
 */
export function detectWaveTwoVarEquation(rawInput: string): WaveTwoVarDetection | null {
  const compact = normalizePhysicsEquationToCompact(rawInput);
  return parseWaveTwoVarFromCompact(compact);
}
