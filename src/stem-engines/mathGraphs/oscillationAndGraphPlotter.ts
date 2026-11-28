import type { BezierPoint, StrokeObject, TextObject } from "../../types/note";
import { splitAndCleanMathLatexLines } from "../../utils/geometryAndAlgorithms";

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
function compileMathExprEvaluator(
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
function createMathGraphLabelText(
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

function normalizePhysicsEquationToCompact(rawInput: string): string {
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

function parseWaveTwoVarFromCompact(compact: string): WaveTwoVarDetection | null {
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

/**
 * Specialized Greek Physics Oscillation & Curriculum Diagram Builder:
 * Recognizes and plots textbook oscillation, wave, kinematics, dynamics, gas, electricity,
 * magnetism, optics, and quantum diagrams (qualitative or quantitative) with blue dashed
 * amplitude/extrema projection lines and textbook axis/extrema labels.
 */
export function tryBuildOscillationDiagramStrokes(
  rawInput: string,
  centerX: number,
  centerY: number,
  width: number,
  height: number,
  curveColor: string,
  axisColor: string,
  layerId: string,
  waveMode?: 'snapshot-x' | 'oscillation-t'
): { strokes: StrokeObject[]; texts: TextObject[]; groupId: string; kindLabel: string } | null {
  if (!rawInput || !rawInput.trim()) return null;

  const compact = normalizePhysicsEquationToCompact(rawInput);
  if (!compact) return null;
  const groupId = `math-graph-grp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const nowId = `${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
  const halfW = Math.max(85, width / 2);
  const halfH = Math.max(85, height / 2);
  const blueGuide = '#2563eb';
  const strokes: StrokeObject[] = [];
  const texts: TextObject[] = [];

  const addDashedGuide = (x1: number, y1: number, x2: number, y2: number, idx: number) => {
    strokes.push({
      id: `st-${nowId}-gd-${idx}`,
      tool: 'pen',
      color: blueGuide,
      width: 2.0,
      opacity: 1,
      lineStyle: 'dashed',
      points: [
        { x: x1, y: y1, pressure: 0.7 },
        { x: x2, y: y2, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'wave-guide-top',
    });
  };

  const addRulerTick = (x1: number, y1: number, x2: number, y2: number, tag: string) => {
    strokes.push({
      id: `math-graph-lbl-${nowId}-${tag}`,
      tool: 'pen',
      color: axisColor,
      width: 1.35,
      opacity: 1,
      points: [
        { x: x1, y: y1, pressure: 0.7 },
        { x: x2, y: y2, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'line',
    });
  };

  // Helper for Non-Negative Energy Parabola Diagrams (K-u, U-x, K-x, E-x) where vertical axis starts near the bottom!
  const buildEnergyParabolaDiagram = (opts: {
    yAxisLabel: string;
    xAxisLabel: string;
    leftXLabel: string;
    rightXLabel: string;
    topYLabel: string;
    inverted?: boolean;
    alsoPlotComplement?: boolean;
    kindLabel: string;
  }) => {
    const axisY = centerY + halfH * 0.48;
    const axisTopY = centerY - halfH * 0.88;
    const axisBotY = axisY + 24;
    const xMaxPx = halfW * 0.68;
    const yPeakPx = axisY - (axisY - axisTopY) * 0.74;

    // 1. Horizontal axis (u or x)
    strokes.push({
      id: `st-${nowId}-axx`,
      tool: 'pen',
      color: axisColor,
      width: 2.5,
      opacity: 1,
      arrowEnd: true,
      points: [
        { x: centerX - halfW, y: axisY, pressure: 0.7 },
        { x: centerX + halfW, y: axisY, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'wave-axis-x',
    });

    // 2. Vertical axis (K or U or E)
    strokes.push({
      id: `st-${nowId}-axy`,
      tool: 'pen',
      color: axisColor,
      width: 2.5,
      opacity: 1,
      arrowEnd: true,
      points: [
        { x: centerX, y: axisBotY, pressure: 0.7 },
        { x: centerX, y: axisTopY, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'wave-axis-y',
    });

    // 3. Ruler-style thin ticks on axes + Axis tip labels (K at top-right of vertical arrow, u/x at right of horizontal arrow)
    addRulerTick(centerX - xMaxPx, axisY - 4.5, centerX - xMaxPx, axisY + 4.5, 'xtick-0');
    addRulerTick(centerX + xMaxPx, axisY - 4.5, centerX + xMaxPx, axisY + 4.5, 'xtick-1');
    addRulerTick(centerX - 4.5, yPeakPx, centerX + 4.5, yPeakPx, 'ytick-0');

    texts.push(
      createMathGraphLabelText(
        opts.yAxisLabel,
        centerX + 8,
        axisTopY + 8,
        'left',
        18,
        axisColor,
        layerId,
        groupId,
        `st-${nowId}-ly`
      )
    );
    texts.push(
      createMathGraphLabelText(
        opts.xAxisLabel,
        centerX + halfW + 8,
        axisY,
        'left',
        18,
        axisColor,
        layerId,
        groupId,
        `st-${nowId}-lx`
      )
    );

    // 4. Blue dashed projection box
    if (!opts.inverted) {
      // Left & right vertical dashed lines from (-xMax, 0) and (+xMax, 0) up to yPeakPx + top horizontal dashed line
      addDashedGuide(centerX - xMaxPx, axisY, centerX - xMaxPx, yPeakPx, 1);
      addDashedGuide(centerX + xMaxPx, axisY, centerX + xMaxPx, yPeakPx, 2);
      addDashedGuide(centerX - xMaxPx, yPeakPx, centerX + xMaxPx, yPeakPx, 3);
    } else {
      // Top horizontal dashed guide at K_max
      addDashedGuide(centerX - xMaxPx, yPeakPx, centerX + xMaxPx, yPeakPx, 1);
      addDashedGuide(centerX - xMaxPx, axisY, centerX - xMaxPx, yPeakPx, 2);
      addDashedGuide(centerX + xMaxPx, axisY, centerX + xMaxPx, yPeakPx, 3);
    }

    // 5. Parabola curve (upward for K-u and U-x; downward for K-x)
    const steps = 72;
    const curvePts: { x: number; y: number; pressure: number }[] = [];
    const ampH = axisY - yPeakPx;
    for (let i = 0; i <= steps; i++) {
      const uNorm = -1 + (2 * i) / steps;
      const px = centerX + uNorm * xMaxPx;
      const py = opts.inverted
        ? axisY - (1 - uNorm * uNorm) * ampH
        : axisY - uNorm * uNorm * ampH;
      curvePts.push({ x: px, y: py, pressure: 0.7 });
    }
    strokes.push({
      id: `st-${nowId}-crv-main`,
      tool: 'pen',
      color: curveColor,
      width: 2.8,
      opacity: 1,
      points: curvePts,
      layerId,
      groupId,
      isShape: false,
    });

    if (opts.alsoPlotComplement) {
      const compPts: { x: number; y: number; pressure: number }[] = [];
      for (let i = 0; i <= steps; i++) {
        const uNorm = -1 + (2 * i) / steps;
        const px = centerX + uNorm * xMaxPx;
        const py = axisY - (1 - uNorm * uNorm) * ampH;
        compPts.push({ x: px, y: py, pressure: 0.7 });
      }
      strokes.push({
        id: `st-${nowId}-crv-comp`,
        tool: 'pen',
        color: '#16a34a',
        width: 2.6,
        opacity: 1,
        points: compPts,
        layerId,
        groupId,
        isShape: false,
      });
    }

    // 6. Extrema labels: `-u_max` / `-A` on left, `+u_max` / `+A` on right, `K_max` / `U_max` below top dashed line
    texts.push(
      createMathGraphLabelText(
        opts.leftXLabel,
        centerX - xMaxPx,
        axisY + 17,
        'center',
        16,
        axisColor,
        layerId,
        groupId,
        `st-${nowId}-ll`
      )
    );
    texts.push(
      createMathGraphLabelText(
        opts.rightXLabel,
        centerX + xMaxPx,
        axisY + 17,
        'center',
        16,
        axisColor,
        layerId,
        groupId,
        `st-${nowId}-lr`
      )
    );
    texts.push(
      createMathGraphLabelText(
        opts.topYLabel,
        centerX + 8,
        opts.inverted ? yPeakPx - 14 : yPeakPx + 15,
        'left',
        16,
        axisColor,
        layerId,
        groupId,
        `st-${nowId}-lt`
      )
    );

    return { strokes, texts, groupId, kindLabel: opts.kindLabel };
  };

  // CASE 1: Kinetic Energy vs Velocity `K = 1/2 m u^2` or `K - u`
  const isKineticVelocity =
    /^(?:[KΚκ]|E_?[kKκ])(?:\([uvυ]\))?=(?:(?:\(?1\/2\)?|0\.5)\*?[mμM]?\*?[uvυ]\^2|[mμM]?\*?[uvυ]\^2\/2|[0-9.]*\*?[mμM]?\*?[uvυ]\^2)$/i.test(
      compact
    ) || /^[KΚκ]-[uvυ]$/i.test(compact);

  if (isKineticVelocity) {
    return buildEnergyParabolaDiagram({
      yAxisLabel: 'K',
      xAxisLabel: 'u',
      leftXLabel: '-u_max',
      rightXLabel: '+u_max',
      topYLabel: 'E, K_max',
      inverted: false,
      kindLabel: 'Κινητική Ενέργεια K(u)',
    });
  }

  // CASE 2: Potential Energy vs Displacement `U = 1/2 D x^2` or `U = 1/2 k x^2` or `U - x`
  const isPotentialDisplacement =
    /^(?:U|E_?[pU])(?:\([xχ]\))?=(?:(?:\(?1\/2\)?|0\.5)\*?[DkκΔδ]?\*?[xχ]\^2|[DkκΔδ]?\*?[xχ]\^2\/2|[0-9.]*\*?[DkκΔδ]?\*?[xχ]\^2)$/i.test(
      compact
    ) || /^U-[xχ]$/i.test(compact);

  if (isPotentialDisplacement) {
    return buildEnergyParabolaDiagram({
      yAxisLabel: 'U',
      xAxisLabel: 'x',
      leftXLabel: '-A',
      rightXLabel: '+A',
      topYLabel: 'E, U_max',
      inverted: false,
      kindLabel: 'Δυναμική Ενέργεια U(x)',
    });
  }

  // CASE 3: Kinetic Energy vs Displacement `K = E - 1/2 D x^2` or `K = 1/2 D (A^2 - x^2)` or `K - x`
  const isKineticDisplacement =
    /^K\s*=\s*(?:(?:E|K_?max)\s*-\s*(?:\(?1\/2\)?|0\.5)?\s*\*?\s*[Dkκ]?\s*\*?\s*[xχ]\^2|(?:\(?1\/2\)?|0\.5)?\s*\*?\s*[Dkκ]?\s*\*?\s*\(\s*A\^2\s*-\s*[xχ]\^2\s*\))$/i.test(
      compact
    ) || /^K\s*-\s*[xχ]$/i.test(compact);

  if (isKineticDisplacement) {
    return buildEnergyParabolaDiagram({
      yAxisLabel: 'K',
      xAxisLabel: 'x',
      leftXLabel: '-A',
      rightXLabel: '+A',
      topYLabel: 'E, K_max',
      inverted: true,
      kindLabel: 'Κινητική Ενέργεια K(x)',
    });
  }

  // CASE 3B: Potential Energy vs Velocity `U = E - 1/2 m u^2` or `U = 1/2 m (u_max^2 - u^2)` or `U - u`
  const isPotentialVelocity =
    /^U\s*=\s*(?:(?:E|U_?max)\s*-\s*(?:\(?1\/2\)?|0\.5)?\s*\*?\s*[mμM]?\s*\*?\s*[uvυ]\^2|(?:\(?1\/2\)?|0\.5)?\s*\*?\s*[mμM]?\s*\*?\s*\(\s*[uvυ]_?max\^2\s*-\s*[uvυ]\^2\s*\))$/i.test(
      compact
    ) || /^U\s*-\s*[uvυ]$/i.test(compact);

  if (isPotentialVelocity) {
    return buildEnergyParabolaDiagram({
      yAxisLabel: 'U',
      xAxisLabel: 'u',
      leftXLabel: '-u_max',
      rightXLabel: '+u_max',
      topYLabel: 'E, U_max',
      inverted: true,
      kindLabel: 'Δυναμική Ενέργεια U(u) = E - ½m·u²',
    });
  }

  // CASE 4: Combined Energy `E = K + U` or `E = 1/2 D A^2` or `E - x`
  const isTotalEnergy =
    /^E\s*=\s*(?:K\s*\+\s*U|U\s*\+\s*K|(?:\(?1\/2\)?|0\.5)\s*\*?\s*[Dkκ]\s*\*?\s*A\^2)$/i.test(
      compact
    ) || /^E\s*-\s*[xχ]$/i.test(compact);

  if (isTotalEnergy) {
    return buildEnergyParabolaDiagram({
      yAxisLabel: 'E',
      xAxisLabel: 'x',
      leftXLabel: '-A',
      rightXLabel: '+A',
      topYLabel: 'E',
      inverted: false,
      alsoPlotComplement: /K\s*\+\s*U|U\s*\+\s*K/i.test(compact),
      kindLabel: 'Ενέργεια Ταλάντωσης E(x)',
    });
  }

  // CASE 5: Restoring Force `ΣF = -D x` / `F = -k x` / `ΣF - x` OR Acceleration `a = -ω^2 x` / `a_y = -ω^2 y` / `a - x` / `a_y - y`
  const isForceDisplacement =
    /^(?:ΣF|F)\s*=\s*-\s*(?:[Dkκ]|[0-9.]+)\s*\*?\s*([xχy])$/i.test(compact) ||
    /^(?:ΣF|F)\s*-\s*([xχy])$/i.test(compact);
  const isAccelDisplacement =
    /^(?:[aα]_?y|[aα])\s*=\s*-\s*(?:ω\^2|\(?2\*?π\/T\)?\^2|[0-9.]+)\s*\*?\s*([xχy])$/i.test(compact) ||
    /^(?:[aα]_?y|[aα])\s*-\s*([xχy])$/i.test(compact);

  if (isForceDisplacement || isAccelDisplacement) {
    const isSigmaF = /ΣF/i.test(compact);
    const isAy = /^[aα]_?y/i.test(compact);
    const isYDisp = /y$/i.test(compact);
    const yAxisTitle = isForceDisplacement ? (isSigmaF ? 'ΣF' : 'F') : isAy ? 'a_y' : 'a';
    const xAxisTitle = isYDisp ? 'y' : 'x';
    const topValLabel = isForceDisplacement
      ? isSigmaF
        ? '+ΣF_max'
        : '+F_max'
      : '+a_max';
    const botValLabel = isForceDisplacement
      ? isSigmaF
        ? '-ΣF_max'
        : '-F_max'
      : '-a_max';
    const xMaxPx = halfW * 0.64;
    const yMaxPx = halfH * 0.64;

    // 1. Horizontal x/y-axis
    strokes.push({
      id: `st-${nowId}-axx`,
      tool: 'pen',
      color: axisColor,
      width: 2.5,
      opacity: 1,
      arrowEnd: true,
      points: [
        { x: centerX - halfW, y: centerY, pressure: 0.7 },
        { x: centerX + halfW, y: centerY, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'wave-axis-x',
    });

    // 2. Vertical ΣF / F / a axis
    strokes.push({
      id: `st-${nowId}-axy`,
      tool: 'pen',
      color: axisColor,
      width: 2.5,
      opacity: 1,
      arrowEnd: true,
      points: [
        { x: centerX, y: centerY + halfH, pressure: 0.7 },
        { x: centerX, y: centerY - halfH, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'wave-axis-y',
    });

    // 3. Axis tip labels as independent TextObjects ('neohellenic' / Ρέουσα)
    texts.push(
      createMathGraphLabelText(
        yAxisTitle,
        centerX + 8,
        centerY - halfH + 8,
        'left',
        18,
        axisColor,
        layerId,
        groupId,
        `${nowId}-ly`
      ),
      createMathGraphLabelText(
        xAxisTitle,
        centerX + halfW + 8,
        centerY + 2,
        'left',
        18,
        axisColor,
        layerId,
        groupId,
        `${nowId}-lx`
      )
    );

    // 4. 4 Blue dashed projection lines from (-A, +F_max) and (+A, -F_max) to axes + ruler ticks
    const pTL = { x: centerX - xMaxPx, y: centerY - yMaxPx };
    const pBR = { x: centerX + xMaxPx, y: centerY + yMaxPx };
    addDashedGuide(pTL.x, pTL.y, pTL.x, centerY, 1);
    addDashedGuide(pTL.x, pTL.y, centerX, pTL.y, 2);
    addDashedGuide(pBR.x, pBR.y, pBR.x, centerY, 3);
    addDashedGuide(pBR.x, pBR.y, centerX, pBR.y, 4);
    addRulerTick(pTL.x, centerY - 4.5, pTL.x, centerY + 4.5, 'xtick-l');
    addRulerTick(pBR.x, centerY - 4.5, pBR.x, centerY + 4.5, 'xtick-r');
    addRulerTick(centerX - 4.5, pTL.y, centerX + 4.5, pTL.y, 'ytick-t');
    addRulerTick(centerX - 4.5, pBR.y, centerX + 4.5, pBR.y, 'ytick-b');

    // 5. Red negative-slope straight line from (-A, +F_max) through (0,0) to (+A, -F_max)
    strokes.push({
      id: `st-${nowId}-crv-line`,
      tool: 'pen',
      color: curveColor,
      width: 3.0,
      opacity: 1,
      points: [
        { x: pTL.x, y: pTL.y, pressure: 0.7 },
        { x: pBR.x, y: pBR.y, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'line',
    });

    // 6. Labels: `-A` below -A, `+A` above +A, `+F_max` right of axis, `-F_max` left of axis
    texts.push(
      createMathGraphLabelText(
        '-A',
        centerX - xMaxPx,
        centerY + 15,
        'center',
        16,
        axisColor,
        layerId,
        groupId,
        `${nowId}-la1`
      ),
      createMathGraphLabelText(
        '+A',
        centerX + xMaxPx,
        centerY - 15,
        'center',
        16,
        axisColor,
        layerId,
        groupId,
        `${nowId}-la2`
      ),
      createMathGraphLabelText(
        topValLabel,
        centerX + 8,
        centerY - yMaxPx,
        'left',
        16,
        axisColor,
        layerId,
        groupId,
        `${nowId}-lf1`
      ),
      createMathGraphLabelText(
        botValLabel,
        centerX - 8,
        centerY + yMaxPx,
        'right',
        16,
        axisColor,
        layerId,
        groupId,
        `${nowId}-lf2`
      )
    );

    return {
      strokes,
      texts,
      groupId,
      kindLabel: isForceDisplacement ? `Διάγραμμα ${yAxisTitle}(${xAxisTitle})` : `Διάγραμμα ${yAxisTitle}(${xAxisTitle})`,
    };
  }

  // CASE 5B: Damped Oscillation (Φθίνουσα Ταλάντωση) `x = A_0 e^(-Λt) συν(ωt)` / `ημ(ωt)`
  // and Exponential Amplitude / Energy Decay `A = A_0 e^(-Λt)`, `E = E_0 e^(-2Λt)`
  // Note: Also accepts optional `*` after `συν`/`ημ`, Greek omicron `ο` in `A_ο`, Greek `χ` on LHS, and any exponent format on `e^(...)`.
  const dampedOscMatch = compact.match(
    /^(x|χ|y|ψ|u|υ|v|a|α|ΣF|F)(?:\([tτxχ]\))?=(-?)([a-zA-Zα-ωΑ-Ω0-9._*]*?)\*?(?:[eε]\^\(?-?[a-zA-Zα-ωΑ-Ω0-9.*/_+-]+?\)?|exp\(-?[a-zA-Zα-ωΑ-Ω0-9.*/_+-]+?\))\*?(ημιτ|ημ|sin|συνημ|συν|cos)\*?\(?(.*?)[tτxχ]([^)]*)\)?$/i
  );
  const dampedOscRevMatch = !dampedOscMatch
    ? compact.match(
        /^(x|χ|y|ψ|u|υ|v|a|α|ΣF|F)(?:\([tτxχ]\))?=(-?)([a-zA-Zα-ωΑ-Ω0-9._*]*?)\*?(ημιτ|ημ|sin|συνημ|συν|cos)\*?\(?(.*?)[tτxχ]([^)]*)\)?\*?(?:[eε]\^\(?-?[a-zA-Zα-ωΑ-Ω0-9.*/_+-]+?\)?|exp\(-?[a-zA-Zα-ωΑ-Ω0-9.*/_+-]+?\))$/i
      )
    : null;

  if (dampedOscMatch || dampedOscRevMatch) {
    const m = (dampedOscMatch || dampedOscRevMatch)!;
    const rawVar = m[1].trim();
    const yVar =
      /^(?:u|υ|v)$/i.test(rawVar)
        ? 'u'
        : /^(?:a|α)$/i.test(rawVar)
        ? 'a'
        : /^ΣF$/i.test(rawVar)
        ? 'ΣF'
        : /^F$/i.test(rawVar)
        ? 'F'
        : /^y$/i.test(rawVar)
        ? 'y'
        : 'x';

    const isNeg = m[2] === '-';
    const ampStr = (m[3] || '').replace(/\*/g, '');
    const numAmp = /^(?:[0-9.]+|(?:[0-9.]+)?π(?:\^[0-9]+)?)$/.test(ampStr) ? ampStr : '';
    const trig = m[4].toLowerCase();
    const baseIsCos = trig === 'συν' || trig === 'συνημ' || trig === 'cos';
    const baseSign = isNeg ? -1 : 1;

    let phaseRad = 0;
    const rawPhase = (m[6] || '').replace(/[()\s{}]/g, '');
    if (rawPhase) {
      const phasePiMatch = rawPhase.match(/^([+-])(?:([0-9.]+)\*?)?π(?:\/([0-9.]+))?$/);
      if (phasePiMatch) {
        const sgn = phasePiMatch[1] === '-' ? -1 : 1;
        const pNum = phasePiMatch[2] ? parseFloat(phasePiMatch[2]) : 1;
        const pDen = phasePiMatch[3] ? parseFloat(phasePiMatch[3]) : 1;
        phaseRad = sgn * (pNum / Math.max(1e-6, pDen)) * Math.PI;
      } else {
        const parsedPhase = parseFloat(rawPhase);
        if (Number.isFinite(parsedPhase)) {
          phaseRad = parsedPhase;
        }
      }
    }

    const hasSubZero = /_?0|_?o/i.test(ampStr) || !ampStr || /^A_?0$/i.test(ampStr);
    const baseSym =
      yVar === 'u'
        ? 'u_0'
        : yVar === 'a'
        ? 'a_0'
        : yVar === 'ΣF'
        ? 'ΣF_0'
        : yVar === 'F'
        ? 'F_0'
        : hasSubZero
        ? 'A_0'
        : 'A';
    const posLabel = numAmp ? `+${numAmp}` : `+${baseSym}`;
    const negLabel = numAmp ? `-${numAmp}` : `-${baseSym}`;

    const axisLeftX = centerX - halfW * 0.74;
    const axisRightX = centerX + halfW * 0.92;
    const ampPx = halfH * 0.68;
    const waveW = axisRightX - axisLeftX - 16;
    const decayRate = 1.75; // Decays to ~17% across 3.25 periods

    // 1. Vertical axis on left
    strokes.push({
      id: `st-${nowId}-axy`,
      tool: 'pen',
      color: axisColor,
      width: 2.5,
      opacity: 1,
      arrowEnd: true,
      points: [
        { x: axisLeftX, y: centerY + halfH * 0.9, pressure: 0.7 },
        { x: axisLeftX, y: centerY - halfH * 0.9, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'wave-axis-y',
    });

    // 2. Horizontal t-axis from axisLeftX to axisRightX
    strokes.push({
      id: `st-${nowId}-axx`,
      tool: 'pen',
      color: axisColor,
      width: 2.5,
      opacity: 1,
      arrowEnd: true,
      points: [
        { x: axisLeftX, y: centerY, pressure: 0.7 },
        { x: axisRightX, y: centerY, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'wave-axis-x',
    });

    // 3. Upper & Lower Exponentially Decaying Blue Dashed Envelope Curves (+A_0 e^(-Λt) & -A_0 e^(-Λt))
    const envSteps = 64;
    const topEnvPts: { x: number; y: number; pressure: number }[] = [];
    const botEnvPts: { x: number; y: number; pressure: number }[] = [];
    for (let i = 0; i <= envSteps; i++) {
      const u = i / envSteps;
      const envAmp = ampPx * Math.exp(-decayRate * u);
      const px = axisLeftX + u * waveW;
      topEnvPts.push({ x: px, y: centerY - envAmp, pressure: 0.65 });
      botEnvPts.push({ x: px, y: centerY + envAmp, pressure: 0.65 });
    }
    strokes.push(
      {
        id: `st-${nowId}-gd-top`,
        tool: 'pen',
        color: blueGuide,
        width: 1.9,
        opacity: 0.95,
        lineStyle: 'dashed',
        points: topEnvPts,
        layerId,
        groupId,
        isShape: false,
      },
      {
        id: `st-${nowId}-gd-bot`,
        tool: 'pen',
        color: blueGuide,
        width: 1.9,
        opacity: 0.95,
        lineStyle: 'dashed',
        points: botEnvPts,
        layerId,
        groupId,
        isShape: false,
      }
    );

    addRulerTick(axisLeftX - 4.5, centerY - ampPx, axisLeftX + 4.5, centerY - ampPx, 'ytick-p');
    addRulerTick(axisLeftX - 4.5, centerY + ampPx, axisLeftX + 4.5, centerY + ampPx, 'ytick-n');

    // 4. Damped oscillating wave curve (3.25 periods inside the decaying envelope)
    const steps = 160;
    const wavePts: { x: number; y: number; pressure: number }[] = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const theta = u * Math.PI * 6.5; // 3.25 periods
      const env = Math.exp(-decayRate * u);
      const osc = baseSign * (baseIsCos ? Math.cos(theta + phaseRad) : Math.sin(theta + phaseRad));
      wavePts.push({
        x: axisLeftX + u * waveW,
        y: centerY - env * osc * ampPx,
        pressure: 0.7,
      });
    }
    strokes.push({
      id: `st-${nowId}-crv-wave`,
      tool: 'pen',
      color: curveColor,
      width: 2.8,
      opacity: 1,
      points: wavePts,
      layerId,
      groupId,
      isShape: false,
    });

    // 5. Labels: yVar at top, t at right, +A_0 and -A_0 to the left of vertical axis
    texts.push(
      createMathGraphLabelText(
        yVar,
        axisLeftX + 8,
        centerY - halfH * 0.9 + 6,
        'left',
        18,
        axisColor,
        layerId,
        groupId,
        `${nowId}-ly`
      ),
      createMathGraphLabelText(
        't',
        axisRightX + 7,
        centerY + 2,
        'left',
        18,
        axisColor,
        layerId,
        groupId,
        `${nowId}-lx`
      ),
      createMathGraphLabelText(
        posLabel,
        axisLeftX - 7,
        centerY - ampPx,
        'right',
        15,
        axisColor,
        layerId,
        groupId,
        `${nowId}-lp`
      ),
      createMathGraphLabelText(
        negLabel,
        axisLeftX - 7,
        centerY + ampPx,
        'right',
        15,
        axisColor,
        layerId,
        groupId,
        `${nowId}-ln`
      )
    );

    return {
      strokes,
      texts,
      groupId,
      kindLabel: `Διάγραμμα Φθίνουσας Ταλάντωσης ${yVar}(t)`,
    };
  }

  // CASE 5C: Damped Oscillation Amplitude/Energy Decay `A = A_0 e^(-Λt)`, `E = E_0 e^(-2Λt)` & Physics Exponential Decay `N = N_0 e^(-λt)`, `I = I_0 e^(-t/τ)`, `Q = Q_0 e^(-t/RC)`
  const ampDecayMatch = compact.match(
    /^(A|E|N|m|I|Q|q)(?:\([tτ]\))?=([0-9.]+|[AENmIQq]_?[0oO])?\*?(?:e\^\(?-[a-zA-Zα-ωΑ-Ω0-9.*/_+]*[tτ][a-zA-Zα-ωΑ-Ω0-9.*/_+]*\)?|exp\(-[a-zA-Zα-ωΑ-Ω0-9.*/_+]*[tτ][a-zA-Zα-ωΑ-Ω0-9.*/_+]*\))$/i
  );
  if (ampDecayMatch) {
    const rawLhs = ampDecayMatch[1];
    const yVar = /^[eE]$/.test(rawLhs)
      ? 'E'
      : /^[nN]$/.test(rawLhs)
      ? 'N'
      : /^[mM]$/.test(rawLhs)
      ? 'm'
      : /^[iI]$/.test(rawLhs)
      ? 'I'
      : /^[qQ]$/.test(rawLhs)
      ? rawLhs
      : 'A';
    const rawInit = (ampDecayMatch[2] || '').replace(/\*/g, '');
    const initLabel = /^[0-9.]+$/.test(rawInit) ? rawInit : `${yVar}_0`;

    const axisLeftX = centerX - halfW * 0.72;
    const axisRightX = centerX + halfW * 0.9;
    const axisBottomY = centerY + halfH * 0.62;
    const axisTopY = centerY - halfH * 0.85;
    const startY = centerY - halfH * 0.56;
    const ampH = axisBottomY - startY;
    const curveW = axisRightX - axisLeftX - 18;

    strokes.push(
      {
        id: `st-${nowId}-axy`,
        tool: 'pen',
        color: axisColor,
        width: 2.5,
        opacity: 1,
        arrowEnd: true,
        points: [
          { x: axisLeftX, y: axisBottomY + 14, pressure: 0.7 },
          { x: axisLeftX, y: axisTopY, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-axis-y',
      },
      {
        id: `st-${nowId}-axx`,
        tool: 'pen',
        color: axisColor,
        width: 2.5,
        opacity: 1,
        arrowEnd: true,
        points: [
          { x: axisLeftX - 14, y: axisBottomY, pressure: 0.7 },
          { x: axisRightX, y: axisBottomY, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-axis-x',
      }
    );

    addRulerTick(axisLeftX - 4.5, startY, axisLeftX + 4.5, startY, 'ytick-a0');

    const decayPts: { x: number; y: number; pressure: number }[] = [];
    const steps = 72;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      decayPts.push({
        x: axisLeftX + u * curveW,
        y: axisBottomY - ampH * Math.exp(-2.8 * u),
        pressure: 0.7,
      });
    }
    strokes.push({
      id: `st-${nowId}-crv-decay`,
      tool: 'pen',
      color: curveColor,
      width: 2.8,
      opacity: 1,
      points: decayPts,
      layerId,
      groupId,
      isShape: false,
    });

    texts.push(
      createMathGraphLabelText(
        yVar,
        axisLeftX + 8,
        axisTopY + 6,
        'left',
        18,
        axisColor,
        layerId,
        groupId,
        `${nowId}-ly`
      ),
      createMathGraphLabelText(
        't',
        axisRightX + 7,
        axisBottomY + 2,
        'left',
        18,
        axisColor,
        layerId,
        groupId,
        `${nowId}-lx`
      ),
      createMathGraphLabelText(
        initLabel,
        axisLeftX - 7,
        startY,
        'right',
        15,
        axisColor,
        layerId,
        groupId,
        `${nowId}-la0`
      ),
      createMathGraphLabelText(
        '0',
        axisLeftX - 8,
        axisBottomY + 13,
        'right',
        14,
        axisColor,
        layerId,
        groupId,
        `${nowId}-l0`
      )
    );

    return {
      strokes,
      texts,
      groupId,
      kindLabel: `Διάγραμμα Φθίνουσας Ταλάντωσης ${yVar}(t)`,
    };
  }

  // CASE 6W: Two-Variable Wave Equations in (x, t):
  // `y = A ημ(2πt/T - 2πx/λ)`, `y = A ημ(2π(t/T - x/λ))`, `y = A ημ(ωt - kx)`,
  // `u = u_max συν(2πt/T - 2πx/λ)`, `u_y = ωA συν(2π(t/T - x/λ))`,
  // `a = -a_max ημ(2πt/T - 2πx/λ)`, `a_y = -ω²A ημ(2π(t/T - x/λ))`,
  // Standing Wave `y = 2A συν(2πx/λ) ημ(2πt/T)` & Wave Phase `φ = 2π(t/T - x/λ)`
  const waveXT = parseWaveTwoVarFromCompact(compact);
  if (waveXT) {
    const mode: 'snapshot-x' | 'oscillation-t' = waveMode || waveXT.forcedMode || 'snapshot-x';
    const axisLeftX = centerX - halfW * 0.72;
    const axisRightX = centerX + halfW * 0.92;
    const ampPx = halfH * 0.62;
    const waveW = axisRightX - axisLeftX - 18;

    // Special case: Wave Phase φ(x, t) = 2π(t/T - x/λ)
    if (waveXT.yVar === 'φ') {
      const axisBottomY = centerY + halfH * 0.58;
      const axisTopY = centerY - halfH * 0.86;
      const plotW = axisRightX - axisLeftX - 20;
      const plotH = axisBottomY - axisTopY - 20;
      strokes.push(
        {
          id: `st-${nowId}-axy`,
          tool: 'pen',
          color: axisColor,
          width: 2.5,
          opacity: 1,
          arrowEnd: true,
          points: [
            { x: axisLeftX, y: axisBottomY + 16, pressure: 0.7 },
            { x: axisLeftX, y: axisTopY, pressure: 0.7 },
          ],
          layerId,
          groupId,
          isShape: true,
          shapeType: 'wave-axis-y',
        },
        {
          id: `st-${nowId}-axx`,
          tool: 'pen',
          color: axisColor,
          width: 2.5,
          opacity: 1,
          arrowEnd: true,
          points: [
            { x: axisLeftX - 16, y: axisBottomY, pressure: 0.7 },
            { x: axisRightX, y: axisBottomY, pressure: 0.7 },
          ],
          layerId,
          groupId,
          isShape: true,
          shapeType: 'wave-axis-x',
        }
      );
      if (mode === 'snapshot-x') {
        const startY = axisBottomY - plotH * 0.78;
        const endX = axisLeftX + plotW * 0.82;
        strokes.push({
          id: `st-${nowId}-crv-phix`,
          tool: 'pen',
          color: curveColor,
          width: 2.8,
          opacity: 1,
          points: [
            { x: axisLeftX, y: startY, pressure: 0.7 },
            { x: endX, y: axisBottomY, pressure: 0.7 },
          ],
          layerId,
          groupId,
          isShape: true,
          shapeType: 'line',
        });
        addRulerTick(axisLeftX - 4.5, startY, axisLeftX + 4.5, startY, 'ytick-ph0');
        addRulerTick(endX, axisBottomY - 4.5, endX, axisBottomY + 4.5, 'xtick-x1');
        texts.push(
          createMathGraphLabelText('φ', axisLeftX + 8, axisTopY + 6, 'left', 18, axisColor, layerId, groupId, `${nowId}-ly`),
          createMathGraphLabelText('x', axisRightX + 7, axisBottomY + 2, 'left', 18, axisColor, layerId, groupId, `${nowId}-lx`),
          createMathGraphLabelText('2πt_1/T', axisLeftX - 7, startY, 'right', 14, axisColor, layerId, groupId, `${nowId}-lph0`),
          createMathGraphLabelText('x_1 = u·t_1', endX, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-lx1`),
          createMathGraphLabelText('t = t_1 = σταθ.', axisLeftX + plotW * 0.54, axisTopY + 18, 'left', 14, axisColor, layerId, groupId, `${nowId}-lnote`)
        );
        return { strokes, texts, groupId, kindLabel: 'Φάση Κύματος φ(x) (t = σταθ.)' };
      } else {
        const xTaf = axisLeftX + plotW * 0.30;
        const endX = axisLeftX + plotW * 0.88;
        const endY = axisBottomY - plotH * 0.82;
        strokes.push({
          id: `st-${nowId}-crv-phit`,
          tool: 'pen',
          color: curveColor,
          width: 2.8,
          opacity: 1,
          points: [
            { x: xTaf, y: axisBottomY, pressure: 0.7 },
            { x: endX, y: endY, pressure: 0.7 },
          ],
          layerId,
          groupId,
          isShape: true,
          shapeType: 'line',
        });
        addRulerTick(xTaf, axisBottomY - 4.5, xTaf, axisBottomY + 4.5, 'xtick-taf');
        texts.push(
          createMathGraphLabelText('φ', axisLeftX + 8, axisTopY + 6, 'left', 18, axisColor, layerId, groupId, `${nowId}-ly`),
          createMathGraphLabelText('t', axisRightX + 7, axisBottomY + 2, 'left', 18, axisColor, layerId, groupId, `${nowId}-lx`),
          createMathGraphLabelText('t_αφ = x/u', xTaf, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-ltaf`),
          createMathGraphLabelText('x = σταθ.', axisLeftX + plotW * 0.58, axisTopY + 18, 'left', 14, axisColor, layerId, groupId, `${nowId}-lnote`)
        );
        return { strokes, texts, groupId, kindLabel: 'Φάση Κύματος φ(t) (x = σταθ., t ≥ t_αφ = x/u)' };
      }
    }

    // Standard Wave Quantities: y(x,t), u(x,t) / u_y(x,t), a(x,t) / a_y(x,t)
    strokes.push(
      {
        id: `st-${nowId}-axy`,
        tool: 'pen',
        color: axisColor,
        width: 2.5,
        opacity: 1,
        arrowEnd: true,
        points: [
          { x: axisLeftX, y: centerY + halfH * 0.9, pressure: 0.7 },
          { x: axisLeftX, y: centerY - halfH * 0.9, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-axis-y',
      },
      {
        id: `st-${nowId}-axx`,
        tool: 'pen',
        color: axisColor,
        width: 2.5,
        opacity: 1,
        arrowEnd: true,
        points: [
          { x: axisLeftX, y: centerY, pressure: 0.7 },
          { x: axisRightX, y: centerY, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-axis-x',
      }
    );

    addDashedGuide(axisLeftX, centerY - ampPx, axisRightX - 14, centerY - ampPx, 1);
    addDashedGuide(axisLeftX, centerY + ampPx, axisRightX - 14, centerY + ampPx, 2);
    addRulerTick(axisLeftX - 4.5, centerY - ampPx, axisLeftX + 4.5, centerY - ampPx, 'ytick-p');
    addRulerTick(axisLeftX - 4.5, centerY + ampPx, axisLeftX + 4.5, centerY + ampPx, 'ytick-n');

    const baseAmpSym =
      waveXT.yVar === 'u' || waveXT.yVar === 'u_y'
        ? 'u_max'
        : waveXT.yVar === 'a' || waveXT.yVar === 'a_y'
        ? 'a_max'
        : 'A';

    if (mode === 'snapshot-x') {
      const posLabel = waveXT.numAmp
        ? `+${waveXT.numAmp}`
        : waveXT.isStanding
        ? `+2${baseAmpSym}`
        : `+${baseAmpSym}`;
      const negLabel = waveXT.numAmp
        ? `-${waveXT.numAmp}`
        : waveXT.isStanding
        ? `-2${baseAmpSym}`
        : `-${baseAmpSym}`;

      const frontW = waveXT.isStanding ? waveW : waveW * 0.86;
      const wavePts: { x: number; y: number; pressure: number }[] = [];
      const steps = 96;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const theta = u * Math.PI * 3; // 1.5 wavelengths (up to x_1 = 1.5λ)
        const val =
          (waveXT.isNeg ? -1 : 1) * (waveXT.isCos ? Math.cos(theta) : Math.sin(theta));
        wavePts.push({
          x: axisLeftX + u * frontW,
          y: centerY - val * ampPx,
          pressure: 0.7,
        });
      }
      // For travelling wave: beyond wavefront x_1 = u·t_1 = 1.5λ, medium is undisturbed (μ = 0)
      if (!waveXT.isStanding) {
        if (waveXT.isCos) {
          addDashedGuide(
            axisLeftX + frontW,
            wavePts[wavePts.length - 1].y,
            axisLeftX + frontW,
            centerY,
            3
          );
        }
        strokes.push({
          id: `st-${nowId}-crv-xrest`,
          tool: 'pen',
          color: curveColor,
          width: 2.8,
          opacity: 1,
          points: [
            { x: axisLeftX + frontW, y: centerY, pressure: 0.7 },
            { x: axisLeftX + waveW, y: centerY, pressure: 0.7 },
          ],
          layerId,
          groupId,
          isShape: true,
          shapeType: 'line',
        });
      } else {
        // Standing wave opposite-phase dashed profile
        const oppPts: { x: number; y: number; pressure: number }[] = [];
        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          const theta = u * Math.PI * 3;
          const val =
            -(waveXT.isNeg ? -1 : 1) * (waveXT.isCos ? Math.cos(theta) : Math.sin(theta));
          oppPts.push({
            x: axisLeftX + u * frontW,
            y: centerY - val * ampPx,
            pressure: 0.65,
          });
        }
        strokes.push({
          id: `st-${nowId}-gd-st-opp`,
          tool: 'pen',
          color: blueGuide,
          width: 1.8,
          opacity: 0.85,
          lineStyle: 'dashed',
          points: oppPts,
          layerId,
          groupId,
          isShape: false,
        });
      }

      strokes.push({
        id: `st-${nowId}-crv-xwave`,
        tool: 'pen',
        color: curveColor,
        width: 2.8,
        opacity: 1,
        points: wavePts,
        layerId,
        groupId,
        isShape: false,
      });

      const xHalfL = axisLeftX + (1 / 3) * frontW;
      const xOneL = axisLeftX + (2 / 3) * frontW;
      const xThreeHalfL = axisLeftX + frontW;
      addRulerTick(xHalfL, centerY - 4.5, xHalfL, centerY + 4.5, 'xtick-lh');
      addRulerTick(xOneL, centerY - 4.5, xOneL, centerY + 4.5, 'xtick-l1');
      addRulerTick(xThreeHalfL, centerY - 4.5, xThreeHalfL, centerY + 4.5, 'xtick-l15');

      texts.push(
        createMathGraphLabelText(waveXT.yVar, axisLeftX + 8, centerY - halfH * 0.9 + 6, 'left', 18, axisColor, layerId, groupId, `${nowId}-ly`),
        createMathGraphLabelText('x', axisRightX + 7, centerY + 2, 'left', 18, axisColor, layerId, groupId, `${nowId}-lx`),
        createMathGraphLabelText(posLabel, axisLeftX - 7, centerY - ampPx, 'right', 15, axisColor, layerId, groupId, `${nowId}-lp`),
        createMathGraphLabelText(negLabel, axisLeftX - 7, centerY + ampPx, 'right', 15, axisColor, layerId, groupId, `${nowId}-ln`),
        createMathGraphLabelText('λ/2', xHalfL - 6, centerY + 15, 'center', 14, axisColor, layerId, groupId, `${nowId}-llh`),
        createMathGraphLabelText('λ', xOneL + 5, centerY + 15, 'center', 14, axisColor, layerId, groupId, `${nowId}-ll1`),
        createMathGraphLabelText('1.5λ', xThreeHalfL - 4, centerY + 15, 'center', 14, axisColor, layerId, groupId, `${nowId}-ll15`),
        createMathGraphLabelText('t = σταθ.', axisRightX - 6, centerY - halfH * 0.84, 'right', 13, axisColor, layerId, groupId, `${nowId}-ltnote`)
      );

      return {
        strokes,
        texts,
        groupId,
        kindLabel: `Στιγμιότυπο Κύματος ${waveXT.yVar}(x) (t = σταθ.)`,
      };
    } else {
      // mode === 'oscillation-t': Διάγραμμα Ταλάντωσης Σημείου μ = f(t) με x = σταθ.
      // Ξεκινάει από t = t_αφ = x/u και μετά (ακίνητο μ = 0 για 0 ≤ t < t_αφ)!
      const posLabel = waveXT.numAmp
        ? `+${waveXT.numAmp}`
        : waveXT.isStanding
        ? `+${baseAmpSym}'`
        : `+${baseAmpSym}`;
      const negLabel = waveXT.numAmp
        ? `-${waveXT.numAmp}`
        : waveXT.isStanding
        ? `-${baseAmpSym}'`
        : `-${baseAmpSym}`;

      const tafRatio = waveXT.isStanding ? 0 : 0.24;
      const xTaf = axisLeftX + tafRatio * waveW;
      const oscW = waveW - tafRatio * waveW;

      // 1. Undisturbed flat segment on t-axis from t = 0 to t = t_αφ = x/u
      if (!waveXT.isStanding) {
        strokes.push({
          id: `st-${nowId}-crv-trest`,
          tool: 'pen',
          color: curveColor,
          width: 3.0,
          opacity: 1,
          points: [
            { x: axisLeftX, y: centerY, pressure: 0.7 },
            { x: xTaf, y: centerY, pressure: 0.7 },
          ],
          layerId,
          groupId,
          isShape: true,
          shapeType: 'line',
        });
      }

      // 2. Harmonic oscillation starting at t = t_αφ = x/u over 1.5 periods
      const wavePts: { x: number; y: number; pressure: number }[] = [];
      const steps = 96;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const theta = u * Math.PI * 3; // 1.5 periods after t_αφ
        const val =
          (waveXT.isNeg ? -1 : 1) * (waveXT.isCos ? Math.cos(theta) : Math.sin(theta));
        wavePts.push({
          x: xTaf + u * oscW,
          y: centerY - val * ampPx,
          pressure: 0.7,
        });
      }
      if (!waveXT.isStanding && waveXT.isCos) {
        addDashedGuide(xTaf, centerY, xTaf, wavePts[0].y, 3);
      }

      strokes.push({
        id: `st-${nowId}-crv-twave`,
        tool: 'pen',
        color: curveColor,
        width: 2.8,
        opacity: 1,
        points: wavePts,
        layerId,
        groupId,
        isShape: false,
      });

      const xHalfT = xTaf + (1 / 3) * oscW;
      const xOneT = xTaf + (2 / 3) * oscW;
      const xThreeHalfT = xTaf + oscW;
      if (!waveXT.isStanding) {
        addRulerTick(xTaf, centerY - 4.5, xTaf, centerY + 4.5, 'xtick-taf');
      }
      addRulerTick(xHalfT, centerY - 4.5, xHalfT, centerY + 4.5, 'xtick-th');
      addRulerTick(xOneT, centerY - 4.5, xOneT, centerY + 4.5, 'xtick-t1');
      addRulerTick(xThreeHalfT, centerY - 4.5, xThreeHalfT, centerY + 4.5, 'xtick-t15');

      texts.push(
        createMathGraphLabelText(waveXT.yVar, axisLeftX + 8, centerY - halfH * 0.9 + 6, 'left', 18, axisColor, layerId, groupId, `${nowId}-ly`),
        createMathGraphLabelText('t', axisRightX + 7, centerY + 2, 'left', 18, axisColor, layerId, groupId, `${nowId}-lx`),
        createMathGraphLabelText(posLabel, axisLeftX - 7, centerY - ampPx, 'right', 15, axisColor, layerId, groupId, `${nowId}-lp`),
        createMathGraphLabelText(negLabel, axisLeftX - 7, centerY + ampPx, 'right', 15, axisColor, layerId, groupId, `${nowId}-ln`),
        createMathGraphLabelText(
          waveXT.isStanding ? 'x = σταθ.' : 'x = σταθ. (t_αφ = x/u)',
          axisRightX - 6,
          centerY - halfH * 0.84,
          'right',
          13,
          axisColor,
          layerId,
          groupId,
          `${nowId}-lxnote`
        )
      );

      if (!waveXT.isStanding) {
        texts.push(
          createMathGraphLabelText('t_αφ = x/u', xTaf - 2, centerY + 16, 'center', 13, axisColor, layerId, groupId, `${nowId}-ltaf`),
          createMathGraphLabelText('t_αφ+T', xOneT + 4, centerY + 16, 'center', 13, axisColor, layerId, groupId, `${nowId}-lt1`)
        );
      } else {
        texts.push(
          createMathGraphLabelText('T/2', xHalfT - 6, centerY + 15, 'center', 14, axisColor, layerId, groupId, `${nowId}-lth`),
          createMathGraphLabelText('T', xOneT + 5, centerY + 15, 'center', 14, axisColor, layerId, groupId, `${nowId}-lt1`),
          createMathGraphLabelText('1.5T', xThreeHalfT - 6, centerY + 15, 'center', 14, axisColor, layerId, groupId, `${nowId}-lt15`)
        );
      }

      return {
        strokes,
        texts,
        groupId,
        kindLabel: `Διάγραμμα Ταλάντωσης Σημείου ${waveXT.yVar}(t) (x = σταθ., από t_αφ = x/u)`,
      };
    }
  }

  // CASE 6: Time Oscillation & AC / Induction Diagrams `x(t)`, `y(t)`, `u(t)`, `a(t)`, `ΣF(t)`, `Φ(t)`, `E_επ(t)`, `i(t)`, `V(t)` (including initial phase φ_0)
  const timeOscMatch = compact.match(
    /^(x|y|u_?y|υ_?y|v_?y|u|υ|v|a_?y|α_?y|a|α|ΣF|F|Φ|E_?επ|I|i|V)\s*(?:\(\s*t\s*\))?\s*=\s*(-?)\s*((?:[0-9.]+\*?)?π(?:\^[0-9]+)?|[0-9.]+|A|[uvυ]_?max|[aα]_?max|ΣF_?max|F_?max|Φ_?max|B\*?A|N\*?B\*?A|E_?max|V_?max|I_?max|ω\*?A|ω\^2\*?A)?\s*\*?\s*(ημιτ|ημ|sin|συνημ|συν|cos)\s*\(?(.*?)[tτ]([^)]*)\)?$/i
  );
  const shorthandTimeMatch = compact.match(/^(x|y|u_?y|u|υ|v|a_?y|a|α|ΣF|F|Φ|E_?επ)\s*-\s*t$/i);

  if (timeOscMatch || shorthandTimeMatch) {
    const rawVar = (timeOscMatch ? timeOscMatch[1] : shorthandTimeMatch![1]).trim();
    const yVar =
      /^(?:u_?y|υ_?y|v_?y)$/i.test(rawVar)
        ? 'u_y'
        : /^(?:u|υ|v)$/i.test(rawVar)
        ? 'u'
        : /^(?:a_?y|α_?y)$/i.test(rawVar)
        ? 'a_y'
        : /^(?:a|α)$/i.test(rawVar)
        ? 'a'
        : /^y$/i.test(rawVar)
        ? 'y'
        : /^ΣF$/i.test(rawVar)
        ? 'ΣF'
        : /^F$/i.test(rawVar)
        ? 'F'
        : /^Φ$/i.test(rawVar)
        ? 'Φ'
        : /^E_?επ$/i.test(rawVar)
        ? 'E_επ'
        : /^I|i$/i.test(rawVar)
        ? 'i'
        : /^V$/i.test(rawVar)
        ? 'V'
        : 'x';

    let waveKind: 'sin' | 'cos' | '-sin' | '-cos' =
      yVar === 'u' || yVar === 'Φ'
        ? 'cos'
        : yVar === 'a' || yVar === 'ΣF' || yVar === 'F'
        ? '-sin'
        : 'sin';
    let baseIsCos = waveKind === 'cos';
    let baseSign = waveKind === '-sin' ? -1 : 1;
    let phaseRad = 0;

    let numAmp = '';
    let halfPeriodLabel = 'T/2';
    let periodLabel = '1T';
    let threeHalfPeriodLabel = '1.5T';
    if (timeOscMatch) {
      const isNeg = timeOscMatch[2] === '-';
      const ampStr = (timeOscMatch[3] || '').replace(/\*/g, '');
      if (/^(?:[0-9.]+|(?:[0-9.]+)?π(?:\^[0-9]+)?)$/.test(ampStr)) {
        numAmp = ampStr;
      }
      const trig = timeOscMatch[4].toLowerCase();
      const isCos = trig === 'συν' || trig === 'συνημ' || trig === 'cos';
      baseIsCos = isCos;
      baseSign = isNeg ? -1 : 1;

      // Parse optional initial phase φ_0 after `t` (e.g. `+π/2`, `+(π)/(2)`, `-π/2`, `+π`, `+3*π/2`, `+π/6`)
      const rawPhase = (timeOscMatch[6] || '').replace(/[()\s{}]/g, '');
      if (rawPhase) {
        const phasePiMatch = rawPhase.match(/^([+-])(?:([0-9.]+)\*?)?π(?:\/([0-9.]+))?$/);
        if (phasePiMatch) {
          const sgn = phasePiMatch[1] === '-' ? -1 : 1;
          const pNum = phasePiMatch[2] ? parseFloat(phasePiMatch[2]) : 1;
          const pDen = phasePiMatch[3] ? parseFloat(phasePiMatch[3]) : 1;
          phaseRad = sgn * (pNum / Math.max(1e-6, pDen)) * Math.PI;
        } else {
          const parsedPhase = parseFloat(rawPhase);
          if (Number.isFinite(parsedPhase)) {
            phaseRad = parsedPhase;
          }
        }
      }

      // Determine effective waveKind ('sin' | 'cos' | '-sin' | '-cos') after applying phase shift φ_0
      // e.g. for `u = u_max συν(ωt + π/2)`, cos(θ + π/2) = -sin(θ) -> effective waveKind is '-sin'!
      const v0 = baseSign * (baseIsCos ? Math.cos(phaseRad) : Math.sin(phaseRad));
      const dv0 = baseSign * (baseIsCos ? -Math.sin(phaseRad) : Math.cos(phaseRad));
      if (Math.abs(v0) >= 0.7) {
        waveKind = v0 >= 0 ? 'cos' : '-cos';
      } else {
        waveKind = dv0 >= 0 ? 'sin' : '-sin';
      }

      // Parse angular frequency ω multiplying `t` inside trig argument to determine quantitative vs qualitative period T = 2π/ω
      const rawOmega = (timeOscMatch[5] || '')
        .replace(/^[(*\s]+|[)*\s]+$/g, '')
        .trim();
      const gcdInt = (a: number, b: number): number => {
        let x = Math.abs(Math.round(a));
        let y = Math.abs(Math.round(b));
        while (y > 0) {
          const r = x % y;
          x = y;
          y = r;
        }
        return Math.max(1, x);
      };
      const formatPiFraction = (numInt: number, denInt: number): string => {
        const g = gcdInt(numInt, denInt);
        const pRed = Math.round(numInt / g);
        const qRed = Math.round(denInt / g);
        if (qRed === 1) {
          return pRed === 1 ? 'π' : `${pRed}π`;
        }
        return `${pRed === 1 ? 'π' : `${pRed}π`}/${qRed}`;
      };
      if (rawOmega && !/[ωfT]/i.test(rawOmega)) {
        const piMatch = rawOmega.match(/^([0-9.]+)?\s*\*?\s*π(?:\s*\/\s*([0-9.]+))?$/);
        const pureNumMatch = rawOmega.match(/^([0-9.]+)(?:\s*\/\s*([0-9.]+))?$/);
        if (piMatch) {
          const num = piMatch[1] ? parseFloat(piMatch[1]) : 1;
          const den = piMatch[2] ? parseFloat(piMatch[2]) : 1;
          const k = num / Math.max(1e-6, den); // ω = k * π => T = 2 / k
          if (k > 0) {
            const fullT = 2 / k;
            halfPeriodLabel = String(+(0.5 * fullT).toFixed(2));
            periodLabel = String(+fullT.toFixed(2));
            threeHalfPeriodLabel = String(+(1.5 * fullT).toFixed(2));
          }
        } else if (pureNumMatch) {
          const num = parseFloat(pureNumMatch[1]);
          const den = pureNumMatch[2] ? parseFloat(pureNumMatch[2]) : 1;
          const omegaVal = num / Math.max(1e-6, den); // ω = omegaVal => T = 2π / omegaVal (keep π symbolically!)
          if (omegaVal > 0) {
            if (
              Math.abs(num - Math.round(num)) < 1e-4 &&
              Math.abs(den - Math.round(den)) < 1e-4
            ) {
              const nInt = Math.round(num);
              const dInt = Math.round(den);
              halfPeriodLabel = formatPiFraction(1 * dInt, nInt);
              periodLabel = formatPiFraction(2 * dInt, nInt);
              threeHalfPeriodLabel = formatPiFraction(3 * dInt, nInt);
            } else {
              const ratioToPi = 2 / omegaVal;
              halfPeriodLabel = `${+(0.5 * ratioToPi).toFixed(2)}π`;
              periodLabel = `${+ratioToPi.toFixed(2)}π`;
              threeHalfPeriodLabel = `${+(1.5 * ratioToPi).toFixed(2)}π`;
            }
          }
        }
      } else if (!rawOmega && numAmp) {
        // e.g. u = 10 συν(t) where ω = 1 => T = 2π
        halfPeriodLabel = 'π';
        periodLabel = '2π';
        threeHalfPeriodLabel = '3π';
      }
    }

    const posLabel = numAmp
      ? `+${numAmp}`
      : yVar === 'x'
      ? '+A'
      : yVar === 'u'
      ? '+u_max'
      : yVar === 'a'
      ? '+a_max'
      : yVar === 'ΣF'
      ? '+ΣF_max'
      : yVar === 'Φ'
      ? '+Φ_max'
      : yVar === 'E_επ'
      ? '+E_max'
      : yVar === 'i'
      ? '+I_max'
      : yVar === 'V'
      ? '+V_max'
      : '+F_max';
    const negLabel = numAmp
      ? `-${numAmp}`
      : yVar === 'x'
      ? '-A'
      : yVar === 'u'
      ? '-u_max'
      : yVar === 'a'
      ? '-a_max'
      : yVar === 'ΣF'
      ? '-ΣF_max'
      : yVar === 'Φ'
      ? '-Φ_max'
      : yVar === 'E_επ'
      ? '-E_max'
      : yVar === 'i'
      ? '-I_max'
      : yVar === 'V'
      ? '-V_max'
      : '-F_max';

    const axisLeftX = centerX - halfW * 0.72;
    const axisRightX = centerX + halfW * 0.92;
    const ampPx = halfH * 0.62;

    // 1. Vertical axis on left
    strokes.push({
      id: `st-${nowId}-axy`,
      tool: 'pen',
      color: axisColor,
      width: 2.5,
      opacity: 1,
      arrowEnd: true,
      points: [
        { x: axisLeftX, y: centerY + halfH * 0.9, pressure: 0.7 },
        { x: axisLeftX, y: centerY - halfH * 0.9, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'wave-axis-y',
    });

    // 2. Horizontal t-axis from axisLeftX to axisRightX
    strokes.push({
      id: `st-${nowId}-axx`,
      tool: 'pen',
      color: axisColor,
      width: 2.5,
      opacity: 1,
      arrowEnd: true,
      points: [
        { x: axisLeftX, y: centerY, pressure: 0.7 },
        { x: axisRightX, y: centerY, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'wave-axis-x',
    });

    // 3. Upper & Lower Blue Dashed Envelope Lines + ruler ticks on vertical axis
    addDashedGuide(axisLeftX, centerY - ampPx, axisRightX - 14, centerY - ampPx, 1);
    addDashedGuide(axisLeftX, centerY + ampPx, axisRightX - 14, centerY + ampPx, 2);
    addRulerTick(axisLeftX - 4.5, centerY - ampPx, axisLeftX + 4.5, centerY - ampPx, 'ytick-p');
    addRulerTick(axisLeftX - 4.5, centerY + ampPx, axisLeftX + 4.5, centerY + ampPx, 'ytick-n');

    // 4. Wave curve (1.5 periods)
    const waveW = axisRightX - axisLeftX - 18;
    const steps = 96;
    const wavePts: { x: number; y: number; pressure: number }[] = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const theta = u * Math.PI * 3; // 1.5 periods
      const val = baseSign * (baseIsCos ? Math.cos(theta + phaseRad) : Math.sin(theta + phaseRad));
      wavePts.push({
        x: axisLeftX + u * waveW,
        y: centerY - val * ampPx,
        pressure: 0.7,
      });
    }
    strokes.push({
      id: `st-${nowId}-crv-wave`,
      tool: 'pen',
      color: curveColor,
      width: 2.8,
      opacity: 1,
      points: wavePts,
      layerId,
      groupId,
      isShape: false,
    });

    // 4b. Ticks & labels at T/2 (u = 1/3), 1T (u = 2/3), and 1.5T (u = 1) on the horizontal t-axis.
    // Only draw the vertical dashed projection line at 1T when the wave is at a peak (`cos` or `-cos`);
    // for `sin` / `-sin`, the curve is already on the t-axis at T/2, 1T, and 1.5T!
    const xHalfPeriod = axisLeftX + (1 / 3) * waveW;
    const xPeriod = axisLeftX + (2 / 3) * waveW;
    const xThreeHalfPeriod = axisLeftX + waveW;
    const isCosWave = waveKind === 'cos' || waveKind === '-cos';
    if (isCosWave) {
      const yPeakAtPeriod = waveKind === '-cos' ? centerY + ampPx : centerY - ampPx;
      strokes.push({
        id: `st-${nowId}-tguide-1`,
        tool: 'pen',
        color: axisColor,
        width: 1.4,
        opacity: 0.9,
        lineStyle: 'dashed',
        points: [
          { x: xPeriod, y: yPeakAtPeriod, pressure: 0.6 },
          { x: xPeriod, y: centerY, pressure: 0.6 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'line',
      });
    }
    addRulerTick(xHalfPeriod, centerY - 4.5, xHalfPeriod, centerY + 4.5, 'xtick-thalf');
    addRulerTick(xPeriod, centerY - 4.5, xPeriod, centerY + 4.5, 'xtick-t1');
    addRulerTick(xThreeHalfPeriod, centerY - 4.5, xThreeHalfPeriod, centerY + 4.5, 'xtick-t15');

    const halfLblDx = waveKind === 'sin' ? -6 : waveKind === '-sin' ? 6 : 0;
    const oneLblDx = waveKind === 'sin' ? 5 : waveKind === '-sin' ? -5 : 0;
    const threeHalfLblDx = waveKind === 'sin' ? -6 : waveKind === '-sin' ? 6 : 0;

    // 5. Labels: yVar at top, t at right, +Max and -Max to the left of vertical axis, and T/2, 1T, 1.5T (or numeric values) on t-axis
    texts.push(
      createMathGraphLabelText(
        yVar,
        axisLeftX + 8,
        centerY - halfH * 0.9 + 6,
        'left',
        18,
        axisColor,
        layerId,
        groupId,
        `${nowId}-ly`
      ),
      createMathGraphLabelText(
        't',
        axisRightX + 7,
        centerY + 2,
        'left',
        18,
        axisColor,
        layerId,
        groupId,
        `${nowId}-lx`
      ),
      createMathGraphLabelText(
        posLabel,
        axisLeftX - 7,
        centerY - ampPx,
        'right',
        15,
        axisColor,
        layerId,
        groupId,
        `${nowId}-lp`
      ),
      createMathGraphLabelText(
        negLabel,
        axisLeftX - 7,
        centerY + ampPx,
        'right',
        15,
        axisColor,
        layerId,
        groupId,
        `${nowId}-ln`
      ),
      createMathGraphLabelText(
        halfPeriodLabel,
        xHalfPeriod + halfLblDx,
        centerY + 15,
        'center',
        14,
        axisColor,
        layerId,
        groupId,
        `${nowId}-xlbl-thalf`
      ),
      createMathGraphLabelText(
        periodLabel,
        xPeriod + oneLblDx,
        waveKind === '-cos' ? centerY - 15 : centerY + 15,
        'center',
        14,
        axisColor,
        layerId,
        groupId,
        `${nowId}-xlbl-t1`
      ),
      createMathGraphLabelText(
        threeHalfPeriodLabel,
        xThreeHalfPeriod + threeHalfLblDx,
        centerY + 15,
        'center',
        14,
        axisColor,
        layerId,
        groupId,
        `${nowId}-xlbl-t15`
      )
    );

    return { strokes, texts, groupId, kindLabel: `Διάγραμμα Ταλάντωσης ${yVar}(t)` };
  }

  // CASE 6A: Squared-Trig Oscillation Energy & AC Instantaneous Power vs Time
  // `K = 1/2 m u_max^2 συν^2(ωt)`, `U = 1/2 D A^2 ημ^2(ωt)`, `U_E = E συν^2(ωt)`, `U_B = E ημ^2(ωt)`, `p = P_max ημ^2(ωt)`, `p = V I ημ^2(ωt)`, `K - t`, `U - t`, `p - t`
  const sqTrigTimeMatch = compact.match(
    /^(K|U|U_?[EB]|E_?[kKκpU]|E|p|P|x|y)(?:\([tτ]\))?=([^=]*?)(ημιτ|ημ|sin|συνημ|συν|cos)\^2\(?(.*?)[tτ]([^)]*)\)?$/i
  );
  const sqTrigShorthandMatch = compact.match(/^(K|U|U_?[EB]|p)-t$|^P-t\(Ε\.?Ρ\.?\)$/i);

  if (sqTrigTimeMatch || sqTrigShorthandMatch) {
    const rawLhs = (sqTrigTimeMatch ? sqTrigTimeMatch[1] : sqTrigShorthandMatch![1] || 'p').trim();
    const isACPower = /^[pP]$/.test(rawLhs);
    const yVar = isACPower
      ? 'p'
      : /^U_?E$/i.test(rawLhs)
      ? 'U_E'
      : /^U_?B$/i.test(rawLhs)
      ? 'U_B'
      : /^U|E_?[pU]$/i.test(rawLhs)
      ? 'U'
      : /^K|E_?[kKκ]$/i.test(rawLhs)
      ? 'K'
      : rawLhs;

    const trigStr = sqTrigTimeMatch
      ? sqTrigTimeMatch[3].toLowerCase()
      : yVar === 'U' || yVar === 'U_B' || isACPower
      ? 'ημ'
      : 'συν';
    const baseIsCos = trigStr === 'συν' || trigStr === 'συνημ' || trigStr === 'cos';

    let phaseRad = 0;
    const rawPhase = sqTrigTimeMatch ? (sqTrigTimeMatch[5] || '').replace(/[()\s{}]/g, '') : '';
    if (rawPhase) {
      const phasePiMatch = rawPhase.match(/^([+-])(?:([0-9.]+)\*?)?π(?:\/([0-9.]+))?$/);
      if (phasePiMatch) {
        const sgn = phasePiMatch[1] === '-' ? -1 : 1;
        const pNum = phasePiMatch[2] ? parseFloat(phasePiMatch[2]) : 1;
        const pDen = phasePiMatch[3] ? parseFloat(phasePiMatch[3]) : 1;
        phaseRad = sgn * (pNum / Math.max(1e-6, pDen)) * Math.PI;
      } else {
        const parsedPhase = parseFloat(rawPhase);
        if (Number.isFinite(parsedPhase)) {
          phaseRad = parsedPhase;
        }
      }
    }

    // Parse optional numerical amplitude or default to textbook `E, K_max` / `E, U_max` / `P_max`
    const prefactor = sqTrigTimeMatch ? (sqTrigTimeMatch[2] || '').replace(/^\*+|\*+$/g, '') : '';
    const isPureNumPrefactor =
      prefactor.length > 0 && /^[0-9.]+(?:\/[0-9.]+)?$/.test(prefactor) && prefactor !== '1/2' && prefactor !== '0.5';
    const topLabel = isPureNumPrefactor
      ? prefactor
      : isACPower
      ? 'P_max'
      : yVar === 'K'
      ? 'E, K_max'
      : yVar === 'U'
      ? 'E, U_max'
      : `${yVar}_max`;

    // Parse angular frequency ω for period labels T/2, 1T, 1.5T
    let halfPeriodLabel = 'T/2';
    let periodLabel = '1T';
    let threeHalfPeriodLabel = '1.5T';
    if (sqTrigTimeMatch) {
      const rawOmega = (sqTrigTimeMatch[4] || '').replace(/^[(*\s]+|[)*\s]+$/g, '').trim();
      const piMatch = rawOmega.match(/^([0-9.]+)?\s*\*?\s*π(?:\s*\/\s*([0-9.]+))?$/);
      if (piMatch) {
        const num = piMatch[1] ? parseFloat(piMatch[1]) : 1;
        const den = piMatch[2] ? parseFloat(piMatch[2]) : 1;
        const k = num / Math.max(1e-6, den);
        if (k > 0) {
          const fullT = 2 / k;
          halfPeriodLabel = String(+(0.5 * fullT).toFixed(2));
          periodLabel = String(+fullT.toFixed(2));
          threeHalfPeriodLabel = String(+(1.5 * fullT).toFixed(2));
        }
      }
    }

    const axisLeftX = centerX - halfW * 0.70;
    const axisRightX = centerX + halfW * 0.92;
    const axisBottomY = centerY + halfH * 0.56;
    const axisTopY = centerY - halfH * 0.88;
    const yPeakPx = centerY - halfH * 0.54;
    const ampPx = axisBottomY - yPeakPx;
    const waveW = axisRightX - axisLeftX - 18;

    // 1. Vertical K / U / p axis on left (non-negative diagram, horizontal t-axis at bottom)
    strokes.push(
      {
        id: `st-${nowId}-axy`,
        tool: 'pen',
        color: axisColor,
        width: 2.5,
        opacity: 1,
        arrowEnd: true,
        points: [
          { x: axisLeftX, y: axisBottomY + 16, pressure: 0.7 },
          { x: axisLeftX, y: axisTopY, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-axis-y',
      },
      {
        id: `st-${nowId}-axx`,
        tool: 'pen',
        color: axisColor,
        width: 2.5,
        opacity: 1,
        arrowEnd: true,
        points: [
          { x: axisLeftX - 14, y: axisBottomY, pressure: 0.7 },
          { x: axisRightX, y: axisBottomY, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-axis-x',
      }
    );

    // 2. Top horizontal blue dashed envelope at E, K_max / E, U_max / P_max (plus average power P_μ = P_max/2 for AC power)
    addDashedGuide(axisLeftX, yPeakPx, axisRightX - 14, yPeakPx, 1);
    addRulerTick(axisLeftX - 4.5, yPeakPx, axisLeftX + 4.5, yPeakPx, 'ytick-p');
    if (isACPower) {
      const yMidPx = axisBottomY - 0.5 * ampPx;
      addDashedGuide(axisLeftX, yMidPx, axisRightX - 14, yMidPx, 3);
      addRulerTick(axisLeftX - 4.5, yMidPx, axisLeftX + 4.5, yMidPx, 'ytick-pmid');
      texts.push(
        createMathGraphLabelText('P_μ', axisLeftX - 7, yMidPx, 'right', 14, axisColor, layerId, groupId, `${nowId}-lpmid`)
      );
    }

    // 3. Squared-trig wave curve over 1.5 oscillation periods (3 lobes since T_energy = T/2)
    const steps = 144;
    const wavePts: { x: number; y: number; pressure: number }[] = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const theta = u * Math.PI * 3; // 1.5 periods of x(t) = 3 full lobes of K(t) / U(t) / p(t)
      const trigVal = baseIsCos ? Math.cos(theta + phaseRad) : Math.sin(theta + phaseRad);
      const val = trigVal * trigVal; // Non-negative in [0, 1]
      wavePts.push({
        x: axisLeftX + u * waveW,
        y: axisBottomY - val * ampPx,
        pressure: 0.7,
      });
    }
    strokes.push({
      id: `st-${nowId}-crv-sqwave`,
      tool: 'pen',
      color: curveColor,
      width: 2.8,
      opacity: 1,
      points: wavePts,
      layerId,
      groupId,
      isShape: false,
    });

    // 4. Ticks & labels at T/2, 1T, 1.5T along bottom t-axis
    const xHalfPeriod = axisLeftX + (1 / 3) * waveW;
    const xPeriod = axisLeftX + (2 / 3) * waveW;
    const xThreeHalfPeriod = axisLeftX + waveW;
    addRulerTick(xHalfPeriod, axisBottomY - 4.5, xHalfPeriod, axisBottomY + 4.5, 'xtick-thalf');
    addRulerTick(xPeriod, axisBottomY - 4.5, xPeriod, axisBottomY + 4.5, 'xtick-t1');
    addRulerTick(xThreeHalfPeriod, axisBottomY - 4.5, xThreeHalfPeriod, axisBottomY + 4.5, 'xtick-t15');

    // Vertical dashed guide at 1T when cos^2 has a peak there
    const valAtPeriod = Math.pow(baseIsCos ? Math.cos(2 * Math.PI + phaseRad) : Math.sin(2 * Math.PI + phaseRad), 2);
    if (valAtPeriod > 0.85) {
      addDashedGuide(xPeriod, yPeakPx, xPeriod, axisBottomY, 2);
    }

    texts.push(
      createMathGraphLabelText(
        yVar,
        axisLeftX + 8,
        axisTopY + 6,
        'left',
        18,
        axisColor,
        layerId,
        groupId,
        `${nowId}-ly`
      ),
      createMathGraphLabelText(
        't',
        axisRightX + 7,
        axisBottomY + 2,
        'left',
        18,
        axisColor,
        layerId,
        groupId,
        `${nowId}-lx`
      ),
      createMathGraphLabelText(
        topLabel,
        axisLeftX - 7,
        yPeakPx,
        'right',
        15,
        axisColor,
        layerId,
        groupId,
        `${nowId}-lp`
      ),
      createMathGraphLabelText(
        '0',
        axisLeftX - 8,
        axisBottomY + 13,
        'right',
        14,
        axisColor,
        layerId,
        groupId,
        `${nowId}-l0`
      ),
      createMathGraphLabelText(
        halfPeriodLabel,
        xHalfPeriod,
        axisBottomY + 16,
        'center',
        14,
        axisColor,
        layerId,
        groupId,
        `${nowId}-xlbl-thalf`
      ),
      createMathGraphLabelText(
        periodLabel,
        xPeriod,
        axisBottomY + 16,
        'center',
        14,
        axisColor,
        layerId,
        groupId,
        `${nowId}-xlbl-t1`
      ),
      createMathGraphLabelText(
        threeHalfPeriodLabel,
        xThreeHalfPeriod,
        axisBottomY + 16,
        'center',
        14,
        axisColor,
        layerId,
        groupId,
        `${nowId}-xlbl-t15`
      )
    );

    return {
      strokes,
      texts,
      groupId,
      kindLabel: isACPower ? 'Στιγμιαία Ισχύς Ε.Ρ. p(t) = P_max·ημ²(ωt)' : `Διάγραμμα Ενέργειας ${yVar}(t)`,
    };
  }

  // CASE 6B: Phase-Space Ellipse for SHM & Waves (`u = ±ω√(A^2 - x^2)`, `u_y = ±ω√(A^2 - y^2)`, `u^2 = ω^2(A^2 - x^2)`, `u - x`, `u_y - y`),
  // SHM Acceleration-Velocity (`a = ±ω√(u_max^2 - u^2)`, `a^2 = ω^2(u_max^2 - u^2)`),
  // and LC Electrical Oscillation (`i = ±ω√(Q^2 - q^2)`, `i^2 = ω^2(Q^2 - q^2)`, `i - q`)
  const isSHMPhaseEllipse =
    /^(?:[uvυ]_?y|[uvυ])=(?:\+-|±|-)?ω\*?(?:SQRT|sqrt|√)\(A\^2-[xχy]\^2\)$/i.test(compact) ||
    /^(?:[uvυ]_?y|[uvυ])\^2=ω\^2\*?\(A\^2-[xχy]\^2\)$/i.test(compact) ||
    /^(?:[uvυ]_?y|[uvυ])-[xχy]$/i.test(compact);
  const isSHMAccelVelEllipse =
    /^[aα]=(?:\+-|±|-)?ω\*?(?:SQRT|sqrt|√)\([uvυ]_?max\^2-[uvυ]\^2\)$/i.test(compact) ||
    /^[aα]\^2=ω\^2\*?\([uvυ]_?max\^2-[uvυ]\^2\)$/i.test(compact);
  const isLCPhaseEllipse =
    /^[iI]=(?:\+-|±|-)?ω\*?(?:SQRT|sqrt|√)\(Q\^2-q\^2\)$/i.test(compact) ||
    /^[iI]\^2=ω\^2\*?\(Q\^2-q\^2\)$/i.test(compact) ||
    /^[iI]-q$/i.test(compact);

  if (isSHMPhaseEllipse || isSHMAccelVelEllipse || isLCPhaseEllipse) {
    const rx = halfW * 0.66;
    const ry = halfH * 0.56;
    const isWaveUy = /^[uvυ]_?y/i.test(compact);
    const isWaveY = /y\^2\)$|-y$/i.test(compact);
    const yTitle = isLCPhaseEllipse ? 'i' : isSHMAccelVelEllipse ? 'a' : isWaveUy ? 'u_y' : 'u';
    const xTitle = isLCPhaseEllipse ? 'q' : isSHMAccelVelEllipse ? 'u' : isWaveY ? 'y' : 'x';
    const leftX = isLCPhaseEllipse ? '-Q' : isSHMAccelVelEllipse ? '-u_max' : '-A';
    const rightX = isLCPhaseEllipse ? '+Q' : isSHMAccelVelEllipse ? '+u_max' : '+A';
    const topY = isLCPhaseEllipse ? '+I_max' : isSHMAccelVelEllipse ? '+a_max' : '+u_max';
    const botY = isLCPhaseEllipse ? '-I_max' : isSHMAccelVelEllipse ? '-a_max' : '-u_max';

    strokes.push(
      {
        id: `st-${nowId}-axx`,
        tool: 'pen',
        color: axisColor,
        width: 2.5,
        opacity: 1,
        arrowEnd: true,
        points: [
          { x: centerX - halfW, y: centerY, pressure: 0.7 },
          { x: centerX + halfW, y: centerY, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-axis-x',
      },
      {
        id: `st-${nowId}-axy`,
        tool: 'pen',
        color: axisColor,
        width: 2.5,
        opacity: 1,
        arrowEnd: true,
        points: [
          { x: centerX, y: centerY + halfH, pressure: 0.7 },
          { x: centerX, y: centerY - halfH, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-axis-y',
      }
    );

    const ellPts: { x: number; y: number; pressure: number }[] = [];
    for (let i = 0; i <= 96; i++) {
      const ang = (i / 96) * Math.PI * 2;
      ellPts.push({
        x: centerX + rx * Math.cos(ang),
        y: centerY - ry * Math.sin(ang),
        pressure: 0.7,
      });
    }
    strokes.push({
      id: `st-${nowId}-crv-phase-ell`,
      tool: 'pen',
      color: curveColor,
      width: 2.8,
      opacity: 1,
      points: ellPts,
      layerId,
      groupId,
      isShape: false,
    });

    addRulerTick(centerX - rx, centerY - 4.5, centerX - rx, centerY + 4.5, 'xtick-l');
    addRulerTick(centerX + rx, centerY - 4.5, centerX + rx, centerY + 4.5, 'xtick-r');
    addRulerTick(centerX - 4.5, centerY - ry, centerX + 4.5, centerY - ry, 'ytick-t');
    addRulerTick(centerX - 4.5, centerY + ry, centerX + 4.5, centerY + ry, 'ytick-b');

    texts.push(
      createMathGraphLabelText(yTitle, centerX + 8, centerY - halfH + 8, 'left', 18, axisColor, layerId, groupId, `${nowId}-ly`),
      createMathGraphLabelText(xTitle, centerX + halfW + 8, centerY + 2, 'left', 18, axisColor, layerId, groupId, `${nowId}-lx`),
      createMathGraphLabelText(leftX, centerX - rx - 6, centerY + 16, 'right', 15, axisColor, layerId, groupId, `${nowId}-lxl`),
      createMathGraphLabelText(rightX, centerX + rx + 6, centerY + 16, 'left', 15, axisColor, layerId, groupId, `${nowId}-lxr`),
      createMathGraphLabelText(topY, centerX + 8, centerY - ry - 12, 'left', 15, axisColor, layerId, groupId, `${nowId}-lyt`),
      createMathGraphLabelText(botY, centerX + 8, centerY + ry + 14, 'left', 15, axisColor, layerId, groupId, `${nowId}-lyb`)
    );

    return {
      strokes,
      texts,
      groupId,
      kindLabel: isLCPhaseEllipse
        ? 'Διάγραμμα Έντασης - Φορτίου i(q) = ±ω√(Q² - q²)'
        : isSHMAccelVelEllipse
        ? 'Διάγραμμα Επιτάχυνσης - Ταχύτητας ΑΑΤ a(u) = ±ω√(u_max² - u²)'
        : 'Διάγραμμα Ταχύτητας - Απομάκρυνσης u(x) = ±ω√(A² - x²)',
    };
  }

  // CASE 6C: Beats / Διακρότημα (`x = 2A συν((ω_1 - ω_2)/2 t) ημ((ω_1 + ω_2)/2 t)`, `διακρότημα`)
  if (
    /^x=2\*?A\*?(?:συνημ|συν|cos)\([^)]*\)\*?(?:ημιτ|ημ|sin)\([^)]*\)$/i.test(compact) ||
    /^διακρ[οό]τημα$/i.test(compact)
  ) {
    const axisLeftX = centerX - halfW * 0.74;
    const axisRightX = centerX + halfW * 0.92;
    const ampPx = halfH * 0.66;
    const waveW = axisRightX - axisLeftX - 16;

    strokes.push(
      {
        id: `st-${nowId}-axy`,
        tool: 'pen',
        color: axisColor,
        width: 2.5,
        opacity: 1,
        arrowEnd: true,
        points: [
          { x: axisLeftX, y: centerY + halfH * 0.9, pressure: 0.7 },
          { x: axisLeftX, y: centerY - halfH * 0.9, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-axis-y',
      },
      {
        id: `st-${nowId}-axx`,
        tool: 'pen',
        color: axisColor,
        width: 2.5,
        opacity: 1,
        arrowEnd: true,
        points: [
          { x: axisLeftX, y: centerY, pressure: 0.7 },
          { x: axisRightX, y: centerY, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-axis-x',
      }
    );

    const envSteps = 96;
    const topEnvPts: { x: number; y: number; pressure: number }[] = [];
    const botEnvPts: { x: number; y: number; pressure: number }[] = [];
    for (let i = 0; i <= envSteps; i++) {
      const u = i / envSteps;
      const env = Math.cos(u * Math.PI * 2); // 2 beat lobes
      const px = axisLeftX + u * waveW;
      topEnvPts.push({ x: px, y: centerY - env * ampPx, pressure: 0.65 });
      botEnvPts.push({ x: px, y: centerY + env * ampPx, pressure: 0.65 });
    }
    strokes.push(
      {
        id: `st-${nowId}-gd-top`,
        tool: 'pen',
        color: blueGuide,
        width: 1.8,
        opacity: 0.95,
        lineStyle: 'dashed',
        points: topEnvPts,
        layerId,
        groupId,
        isShape: false,
      },
      {
        id: `st-${nowId}-gd-bot`,
        tool: 'pen',
        color: blueGuide,
        width: 1.8,
        opacity: 0.95,
        lineStyle: 'dashed',
        points: botEnvPts,
        layerId,
        groupId,
        isShape: false,
      }
    );

    const wavePts: { x: number; y: number; pressure: number }[] = [];
    const steps = 220;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const env = Math.cos(u * Math.PI * 2);
      const carrier = Math.sin(u * Math.PI * 16);
      wavePts.push({
        x: axisLeftX + u * waveW,
        y: centerY - env * carrier * ampPx,
        pressure: 0.7,
      });
    }
    strokes.push({
      id: `st-${nowId}-crv-beats`,
      tool: 'pen',
      color: curveColor,
      width: 2.5,
      opacity: 1,
      points: wavePts,
      layerId,
      groupId,
      isShape: false,
    });

    addRulerTick(axisLeftX - 4.5, centerY - ampPx, axisLeftX + 4.5, centerY - ampPx, 'ytick-p');
    addRulerTick(axisLeftX - 4.5, centerY + ampPx, axisLeftX + 4.5, centerY + ampPx, 'ytick-n');
    const xTdelta = axisLeftX + 0.5 * waveW;
    addRulerTick(xTdelta, centerY - 4.5, xTdelta, centerY + 4.5, 'xtick-td');

    texts.push(
      createMathGraphLabelText('x', axisLeftX + 8, centerY - halfH * 0.9 + 6, 'left', 18, axisColor, layerId, groupId, `${nowId}-ly`),
      createMathGraphLabelText('t', axisRightX + 7, centerY + 2, 'left', 18, axisColor, layerId, groupId, `${nowId}-lx`),
      createMathGraphLabelText('+2A', axisLeftX - 7, centerY - ampPx, 'right', 15, axisColor, layerId, groupId, `${nowId}-lp`),
      createMathGraphLabelText('-2A', axisLeftX - 7, centerY + ampPx, 'right', 15, axisColor, layerId, groupId, `${nowId}-ln`),
      createMathGraphLabelText('T_δ', xTdelta, centerY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-ltd`)
    );

    return { strokes, texts, groupId, kindLabel: 'Διάγραμμα Διακροτήματος x(t)' };
  }

  // Helper for 1st-Quadrant Gymnasium & Lyceum Physics Library Diagrams (Kinematics, Dynamics, Gas Laws PV=nRT, Electricity, Waves, Rigid Body, Fluids, Quantum)
  const buildFirstQuadrantPhysicsDiagram = (opts: {
    yAxisLabel: string;
    xAxisLabel: string;
    curveKind:
      | 'hyperbola'
      | 'inverse-square'
      | 'inv-sqrt'
      | 'line-origin'
      | 'line-offset-up'
      | 'line-offset-down'
      | 'horizontal'
      | 'parabola-up'
      | 'parabola-u0-up'
      | 'parabola-u0-down'
      | 'parabola-offset-down'
      | 'parabola-offset-up'
      | 'projectile-arch'
      | 'resonance-peak'
      | 'standing-wave-amp'
      | 'collision-impulse'
      | 'exp-growth-asymptote'
      | 'closed-circuit-i-r'
      | 'closed-circuit-v-r'
      | 'optical-dispersion'
      | 'nuclear-binding'
      | 'blackbody-planck'
      | 'adiabatic-pv'
      | 'isobaric-pv'
      | 'isochoric-pv'
      | 'doppler-approach'
      | 'rlc-impedance'
      | 'sqrt';
    yInitLabel?: string;
    xEndLabel?: string;
    isGasPV?: boolean;
    gasLineSubLabels?: { x1: string; y1: string };
    topRightNote?: string;
    kindLabel: string;
  }) => {
    const axisLeftX = centerX - halfW * 0.70;
    const axisRightX = centerX + halfW * 0.90;
    const axisBottomY = centerY + halfH * 0.58;
    const axisTopY = centerY - halfH * 0.86;
    const plotW = axisRightX - axisLeftX - 20;
    const plotH = axisBottomY - axisTopY - 20;

    // 1. 1st-Quadrant Axes
    strokes.push(
      {
        id: `st-${nowId}-axy`,
        tool: 'pen',
        color: axisColor,
        width: 2.5,
        opacity: 1,
        arrowEnd: true,
        points: [
          { x: axisLeftX, y: axisBottomY + 16, pressure: 0.7 },
          { x: axisLeftX, y: axisTopY, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-axis-y',
      },
      {
        id: `st-${nowId}-axx`,
        tool: 'pen',
        color: axisColor,
        width: 2.5,
        opacity: 1,
        arrowEnd: true,
        points: [
          { x: axisLeftX - 16, y: axisBottomY, pressure: 0.7 },
          { x: axisRightX, y: axisBottomY, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-axis-x',
      }
    );

    texts.push(
      createMathGraphLabelText(
        opts.yAxisLabel,
        axisLeftX + 8,
        axisTopY + 6,
        'left',
        18,
        axisColor,
        layerId,
        groupId,
        `${nowId}-ly`
      ),
      createMathGraphLabelText(
        opts.xAxisLabel,
        axisRightX + 7,
        axisBottomY + 2,
        'left',
        18,
        axisColor,
        layerId,
        groupId,
        `${nowId}-lx`
      ),
      createMathGraphLabelText(
        '0',
        axisLeftX - 8,
        axisBottomY + 13,
        'right',
        14,
        axisColor,
        layerId,
        groupId,
        `${nowId}-l0`
      )
    );

    if (opts.topRightNote) {
      texts.push(
        createMathGraphLabelText(
          opts.topRightNote,
          axisLeftX + plotW * 0.58,
          axisTopY + plotH * 0.20,
          'left',
          14,
          axisColor,
          layerId,
          groupId,
          `${nowId}-lnote`
        )
      );
    }

    const curvePts: { x: number; y: number; pressure: number }[] = [];
    const steps = 72;

    if (opts.curveKind === 'hyperbola' || opts.curveKind === 'inverse-square' || opts.curveKind === 'adiabatic-pv') {
      const kConst = opts.curveKind === 'hyperbola' ? 0.21 : opts.curveKind === 'adiabatic-pv' ? 0.17 : 0.14;
      const uMin = opts.curveKind === 'hyperbola' ? 0.22 : opts.curveKind === 'adiabatic-pv' ? 0.28 : 0.36;
      const gammaExp = opts.curveKind === 'adiabatic-pv' ? 1.45 : opts.curveKind === 'inverse-square' ? 2.0 : 1.0;
      for (let i = 0; i <= steps; i++) {
        const u = uMin + (1 - uMin) * (i / steps);
        const v = kConst / Math.pow(u, gammaExp);
        if (v > 0.98) continue;
        curvePts.push({
          x: axisLeftX + u * plotW,
          y: axisBottomY - v * plotH,
          pressure: 0.7,
        });
      }
      if (opts.isGasPV) {
        const u1 = opts.curveKind === 'adiabatic-pv' ? 0.32 : 0.28;
        const v1 = kConst / Math.pow(u1, gammaExp);
        const u2 = 0.72;
        const v2 = kConst / Math.pow(u2, gammaExp);
        const x1 = axisLeftX + u1 * plotW;
        const y1 = axisBottomY - v1 * plotH;
        const x2 = axisLeftX + u2 * plotW;
        const y2 = axisBottomY - v2 * plotH;
        addDashedGuide(axisLeftX, y1, x1, y1, 1);
        addDashedGuide(x1, y1, x1, axisBottomY, 2);
        addDashedGuide(axisLeftX, y2, x2, y2, 3);
        addDashedGuide(x2, y2, x2, axisBottomY, 4);
        addRulerTick(axisLeftX - 4, y1, axisLeftX + 4, y1, 'ytick-p1');
        addRulerTick(axisLeftX - 4, y2, axisLeftX + 4, y2, 'ytick-p2');
        addRulerTick(x1, axisBottomY - 4, x1, axisBottomY + 4, 'xtick-v1');
        addRulerTick(x2, axisBottomY - 4, x2, axisBottomY + 4, 'xtick-v2');
        texts.push(
          createMathGraphLabelText('P_1', axisLeftX - 7, y1, 'right', 14, axisColor, layerId, groupId, `${nowId}-lp1`),
          createMathGraphLabelText('P_2', axisLeftX - 7, y2, 'right', 14, axisColor, layerId, groupId, `${nowId}-lp2`),
          createMathGraphLabelText('V_1', x1, axisBottomY + 15, 'center', 14, axisColor, layerId, groupId, `${nowId}-lv1`),
          createMathGraphLabelText('V_2', x2, axisBottomY + 15, 'center', 14, axisColor, layerId, groupId, `${nowId}-lv2`)
        );
      }
    } else if (opts.curveKind === 'isobaric-pv') {
      const yP0 = axisBottomY - plotH * 0.62;
      const x1 = axisLeftX + plotW * 0.26;
      const x2 = axisLeftX + plotW * 0.80;
      curvePts.push(
        { x: x1, y: yP0, pressure: 0.7 },
        { x: x2, y: yP0, pressure: 0.7 }
      );
      addDashedGuide(axisLeftX, yP0, x1, yP0, 1);
      addDashedGuide(x1, yP0, x1, axisBottomY, 2);
      addDashedGuide(x2, yP0, x2, axisBottomY, 3);
      addRulerTick(axisLeftX - 4, yP0, axisLeftX + 4, yP0, 'ytick-p0');
      addRulerTick(x1, axisBottomY - 4, x1, axisBottomY + 4, 'xtick-v1');
      addRulerTick(x2, axisBottomY - 4, x2, axisBottomY + 4, 'xtick-v2');
      texts.push(
        createMathGraphLabelText(opts.yInitLabel || 'P_0', axisLeftX - 7, yP0, 'right', 14, axisColor, layerId, groupId, `${nowId}-lp0`),
        createMathGraphLabelText('V_1', x1, axisBottomY + 15, 'center', 14, axisColor, layerId, groupId, `${nowId}-lv1`),
        createMathGraphLabelText('V_2', x2, axisBottomY + 15, 'center', 14, axisColor, layerId, groupId, `${nowId}-lv2`)
      );
    } else if (opts.curveKind === 'isochoric-pv') {
      const xV0 = axisLeftX + plotW * 0.52;
      const y1 = axisBottomY - plotH * 0.30;
      const y2 = axisBottomY - plotH * 0.80;
      curvePts.push(
        { x: xV0, y: y1, pressure: 0.7 },
        { x: xV0, y: y2, pressure: 0.7 }
      );
      addDashedGuide(axisLeftX, y1, xV0, y1, 1);
      addDashedGuide(axisLeftX, y2, xV0, y2, 2);
      addDashedGuide(xV0, y1, xV0, axisBottomY, 3);
      addRulerTick(axisLeftX - 4, y1, axisLeftX + 4, y1, 'ytick-p1');
      addRulerTick(axisLeftX - 4, y2, axisLeftX + 4, y2, 'ytick-p2');
      addRulerTick(xV0, axisBottomY - 4, xV0, axisBottomY + 4, 'xtick-v0');
      texts.push(
        createMathGraphLabelText('P_1', axisLeftX - 7, y1, 'right', 14, axisColor, layerId, groupId, `${nowId}-lp1`),
        createMathGraphLabelText('P_2', axisLeftX - 7, y2, 'right', 14, axisColor, layerId, groupId, `${nowId}-lp2`),
        createMathGraphLabelText(opts.xEndLabel || 'V_0', xV0, axisBottomY + 15, 'center', 14, axisColor, layerId, groupId, `${nowId}-lv0`)
      );
    } else if (opts.curveKind === 'line-origin') {
      const endX = axisLeftX + plotW * 0.86;
      const endY = axisBottomY - plotH * 0.82;
      curvePts.push(
        { x: axisLeftX, y: axisBottomY, pressure: 0.7 },
        { x: endX, y: endY, pressure: 0.7 }
      );
      if (opts.gasLineSubLabels) {
        const gx = axisLeftX + plotW * 0.68;
        const gy = axisBottomY - plotH * 0.65;
        addDashedGuide(axisLeftX, gy, gx, gy, 1);
        addDashedGuide(gx, gy, gx, axisBottomY, 2);
        addRulerTick(axisLeftX - 4, gy, axisLeftX + 4, gy, 'ytick-g1');
        addRulerTick(gx, axisBottomY - 4, gx, axisBottomY + 4, 'xtick-g1');
        texts.push(
          createMathGraphLabelText(opts.gasLineSubLabels.y1, axisLeftX - 7, gy, 'right', 14, axisColor, layerId, groupId, `${nowId}-lgy1`),
          createMathGraphLabelText(opts.gasLineSubLabels.x1, gx, axisBottomY + 15, 'center', 14, axisColor, layerId, groupId, `${nowId}-lgx1`)
        );
      }
    } else if (opts.curveKind === 'line-offset-up') {
      const startY = axisBottomY - plotH * 0.34;
      const endX = axisLeftX + plotW * 0.88;
      const endY = axisBottomY - plotH * 0.86;
      curvePts.push(
        { x: axisLeftX, y: startY, pressure: 0.7 },
        { x: endX, y: endY, pressure: 0.7 }
      );
      addRulerTick(axisLeftX - 4.5, startY, axisLeftX + 4.5, startY, 'ytick-init');
      if (opts.yInitLabel) {
        texts.push(
          createMathGraphLabelText(opts.yInitLabel, axisLeftX - 7, startY, 'right', 15, axisColor, layerId, groupId, `${nowId}-lyinit`)
        );
      }
    } else if (opts.curveKind === 'line-offset-down') {
      const startY = axisBottomY - plotH * 0.78;
      const endX = axisLeftX + plotW * 0.82;
      curvePts.push(
        { x: axisLeftX, y: startY, pressure: 0.7 },
        { x: endX, y: axisBottomY, pressure: 0.7 }
      );
      addRulerTick(axisLeftX - 4.5, startY, axisLeftX + 4.5, startY, 'ytick-init');
      addRulerTick(endX, axisBottomY - 4.5, endX, axisBottomY + 4.5, 'xtick-end');
      if (opts.yInitLabel) {
        texts.push(
          createMathGraphLabelText(opts.yInitLabel, axisLeftX - 7, startY, 'right', 15, axisColor, layerId, groupId, `${nowId}-lyinit`)
        );
      }
      if (opts.xEndLabel) {
        texts.push(
          createMathGraphLabelText(opts.xEndLabel, endX, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-lxend`)
        );
      }
    } else if (opts.curveKind === 'horizontal') {
      const constY = axisBottomY - plotH * 0.62;
      curvePts.push(
        { x: axisLeftX, y: constY, pressure: 0.7 },
        { x: axisLeftX + plotW * 0.90, y: constY, pressure: 0.7 }
      );
      addRulerTick(axisLeftX - 4.5, constY, axisLeftX + 4.5, constY, 'ytick-const');
      if (opts.yInitLabel) {
        texts.push(
          createMathGraphLabelText(opts.yInitLabel, axisLeftX - 7, constY, 'right', 15, axisColor, layerId, groupId, `${nowId}-lyconst`)
        );
      }
    } else if (opts.curveKind === 'parabola-up') {
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        curvePts.push({
          x: axisLeftX + u * plotW * 0.86,
          y: axisBottomY - u * u * plotH * 0.86,
          pressure: 0.7,
        });
      }
    } else if (opts.curveKind === 'parabola-u0-up') {
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const v = 0.32 * u + 0.68 * u * u;
        curvePts.push({
          x: axisLeftX + u * plotW * 0.86,
          y: axisBottomY - v * plotH * 0.86,
          pressure: 0.7,
        });
      }
    } else if (opts.curveKind === 'parabola-u0-down') {
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const v = 2 * u - u * u; // Concave down from (0,0) reaching maximum at u = 1
        curvePts.push({
          x: axisLeftX + u * plotW * 0.82,
          y: axisBottomY - v * plotH * 0.80,
          pressure: 0.7,
        });
      }
      const peakX = axisLeftX + plotW * 0.82;
      const peakY = axisBottomY - plotH * 0.80;
      addDashedGuide(axisLeftX, peakY, peakX, peakY, 1);
      addDashedGuide(peakX, peakY, peakX, axisBottomY, 2);
    } else if (opts.curveKind === 'parabola-offset-down') {
      // e.g. Free fall from height H (`y = H - 1/2 g t^2`) or horizontal projectile trajectory (`y = H - (g/2u_0^2) x^2`)
      const startY = axisBottomY - plotH * 0.80;
      const endX = axisLeftX + plotW * 0.82;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const v = 1 - u * u;
        curvePts.push({
          x: axisLeftX + u * (endX - axisLeftX),
          y: axisBottomY - v * (axisBottomY - startY),
          pressure: 0.7,
        });
      }
      addRulerTick(axisLeftX - 4.5, startY, axisLeftX + 4.5, startY, 'ytick-h');
      addRulerTick(endX, axisBottomY - 4.5, endX, axisBottomY + 4.5, 'xtick-end');
      if (opts.yInitLabel) {
        texts.push(
          createMathGraphLabelText(opts.yInitLabel, axisLeftX - 7, startY, 'right', 15, axisColor, layerId, groupId, `${nowId}-lyinit`)
        );
      }
      if (opts.xEndLabel) {
        texts.push(
          createMathGraphLabelText(opts.xEndLabel, endX, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-lxend`)
        );
      }
    } else if (opts.curveKind === 'parabola-offset-up') {
      // e.g. `x = x_0 + 1/2 a t^2` or `x = x_0 + u_0 t + 1/2 a t^2`
      const startY = axisBottomY - plotH * 0.28;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        curvePts.push({
          x: axisLeftX + u * plotW * 0.86,
          y: startY - u * u * plotH * 0.58,
          pressure: 0.7,
        });
      }
      addRulerTick(axisLeftX - 4.5, startY, axisLeftX + 4.5, startY, 'ytick-x0');
      if (opts.yInitLabel) {
        texts.push(
          createMathGraphLabelText(opts.yInitLabel, axisLeftX - 7, startY, 'right', 15, axisColor, layerId, groupId, `${nowId}-lyinit`)
        );
      }
    } else if (opts.curveKind === 'projectile-arch') {
      // Oblique projectile trajectory `y = x εφθ - (g / (2 u_0^2 συν^2θ)) x^2` from (0,0) to (S,0) with peak (S/2, h_max)
      const rangeW = plotW * 0.88;
      const peakH = plotH * 0.76;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const v = 4 * u * (1 - u);
        curvePts.push({
          x: axisLeftX + u * rangeW,
          y: axisBottomY - v * peakH,
          pressure: 0.7,
        });
      }
      const xHalf = axisLeftX + 0.5 * rangeW;
      const xRange = axisLeftX + rangeW;
      const yPeak = axisBottomY - peakH;
      addDashedGuide(axisLeftX, yPeak, xHalf, yPeak, 1);
      addDashedGuide(xHalf, yPeak, xHalf, axisBottomY, 2);
      addRulerTick(axisLeftX - 4.5, yPeak, axisLeftX + 4.5, yPeak, 'ytick-hmax');
      addRulerTick(xRange, axisBottomY - 4.5, xRange, axisBottomY + 4.5, 'xtick-s');
      texts.push(
        createMathGraphLabelText(opts.yInitLabel || 'h_max', axisLeftX - 7, yPeak, 'right', 14, axisColor, layerId, groupId, `${nowId}-lhmax`),
        createMathGraphLabelText(opts.xEndLabel || 'S', xRange, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-ls`)
      );
    } else if (opts.curveKind === 'resonance-peak') {
      // Forced Oscillation Resonance Curve `A(f)`: starts at (0, A_0), peaks at (f_0, A_max), decays toward 0
      const uRes = 0.46;
      const gammaW = 0.14;
      const baseAtZero = (gammaW * gammaW) / (uRes * uRes + gammaW * gammaW);
      for (let i = 0; i <= 96; i++) {
        const u = i / 96;
        const lorentz = (gammaW * gammaW) / ((u - uRes) * (u - uRes) + gammaW * gammaW);
        // Blend slightly at u=0 so A(0) = A_0 (~0.24 of peak) is clearly visible
        const v = Math.min(1, 0.16 * Math.exp(-3 * u) + 0.84 * lorentz);
        curvePts.push({
          x: axisLeftX + u * plotW * 0.92,
          y: axisBottomY - v * plotH * 0.84,
          pressure: 0.7,
        });
      }
      const startY = curvePts[0].y;
      const xF0 = axisLeftX + uRes * plotW * 0.92;
      const yAmax = axisBottomY - (0.16 * Math.exp(-3 * uRes) + 0.84) * plotH * 0.84;
      addDashedGuide(axisLeftX, yAmax, xF0, yAmax, 1);
      addDashedGuide(xF0, yAmax, xF0, axisBottomY, 2);
      addRulerTick(axisLeftX - 4.5, startY, axisLeftX + 4.5, startY, 'ytick-a0');
      addRulerTick(axisLeftX - 4.5, yAmax, axisLeftX + 4.5, yAmax, 'ytick-amax');
      addRulerTick(xF0, axisBottomY - 4.5, xF0, axisBottomY + 4.5, 'xtick-f0');
      texts.push(
        createMathGraphLabelText('A_0', axisLeftX - 7, startY, 'right', 14, axisColor, layerId, groupId, `${nowId}-la0`),
        createMathGraphLabelText('A_max', axisLeftX - 7, yAmax, 'right', 14, axisColor, layerId, groupId, `${nowId}-lamax`),
        createMathGraphLabelText(opts.xEndLabel || 'f_0', xF0, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-lf0`)
      );
      void baseAtZero;
    } else if (opts.curveKind === 'standing-wave-amp') {
      // Standing wave amplitude `A'(x) = |2A cos(2π x / λ)|`
      const waveW = plotW * 0.90;
      const peakH = plotH * 0.76;
      const yPeak = axisBottomY - peakH;
      addDashedGuide(axisLeftX, yPeak, axisLeftX + waveW, yPeak, 1);
      addRulerTick(axisLeftX - 4.5, yPeak, axisLeftX + 4.5, yPeak, 'ytick-2a');
      for (let i = 0; i <= 120; i++) {
        const u = i / 120;
        const v = Math.abs(Math.cos(u * Math.PI * 3)); // 1.5 wavelengths
        curvePts.push({
          x: axisLeftX + u * waveW,
          y: axisBottomY - v * peakH,
          pressure: 0.7,
        });
      }
      const xHalfL = axisLeftX + (1 / 3) * waveW;
      const xOneL = axisLeftX + (2 / 3) * waveW;
      const xThreeHalfL = axisLeftX + waveW;
      addRulerTick(xHalfL, axisBottomY - 4.5, xHalfL, axisBottomY + 4.5, 'xtick-lhalf');
      addRulerTick(xOneL, axisBottomY - 4.5, xOneL, axisBottomY + 4.5, 'xtick-l1');
      addRulerTick(xThreeHalfL, axisBottomY - 4.5, xThreeHalfL, axisBottomY + 4.5, 'xtick-l15');
      texts.push(
        createMathGraphLabelText('2A', axisLeftX - 7, yPeak, 'right', 15, axisColor, layerId, groupId, `${nowId}-l2a`),
        createMathGraphLabelText('λ/2', xHalfL, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-llhalf`),
        createMathGraphLabelText('λ', xOneL, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-ll1`),
        createMathGraphLabelText('1.5λ', xThreeHalfL, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-ll15`)
      );
    } else if (opts.curveKind === 'collision-impulse') {
      // Collision Force-Time pulse `F(t)` with area J = Δp
      const u1 = 0.20;
      const u2 = 0.76;
      const peakH = plotH * 0.78;
      const yPeak = axisBottomY - peakH;
      const xMid = axisLeftX + 0.5 * (u1 + u2) * plotW;
      for (let i = 0; i <= 80; i++) {
        const u = u1 + (u2 - u1) * (i / 80);
        const phase = ((u - u1) / (u2 - u1)) * Math.PI;
        const v = Math.pow(Math.sin(phase), 2);
        curvePts.push({
          x: axisLeftX + u * plotW,
          y: axisBottomY - v * peakH,
          pressure: 0.7,
        });
      }
      const x1 = axisLeftX + u1 * plotW;
      const x2 = axisLeftX + u2 * plotW;
      addDashedGuide(axisLeftX, yPeak, xMid, yPeak, 1);
      addDashedGuide(xMid, yPeak, xMid, axisBottomY, 2);
      addRulerTick(axisLeftX - 4.5, yPeak, axisLeftX + 4.5, yPeak, 'ytick-fmax');
      addRulerTick(x1, axisBottomY - 4.5, x1, axisBottomY + 4.5, 'xtick-t1');
      addRulerTick(x2, axisBottomY - 4.5, x2, axisBottomY + 4.5, 'xtick-t2');
      texts.push(
        createMathGraphLabelText('F_max', axisLeftX - 7, yPeak, 'right', 14, axisColor, layerId, groupId, `${nowId}-lfmax`),
        createMathGraphLabelText('t_1', x1, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-lt1`),
        createMathGraphLabelText('t_2', x2, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-lt2`),
        createMathGraphLabelText('J = Δp', xMid + 8, axisBottomY - peakH * 0.42, 'left', 14, axisColor, layerId, groupId, `${nowId}-lj`)
      );
    } else if (opts.curveKind === 'exp-growth-asymptote') {
      // Capacitor charging `Q = Q_0(1 - e^(-t/RC))` or inductor current growth `I = I_max(1 - e^(-t/τ))`
      const asymY = axisBottomY - plotH * 0.78;
      addDashedGuide(axisLeftX, asymY, axisLeftX + plotW * 0.92, asymY, 1);
      addRulerTick(axisLeftX - 4.5, asymY, axisLeftX + 4.5, asymY, 'ytick-asym');
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const v = 1 - Math.exp(-3.4 * u);
        curvePts.push({
          x: axisLeftX + u * plotW * 0.90,
          y: axisBottomY - v * (axisBottomY - asymY),
          pressure: 0.7,
        });
      }
      if (opts.yInitLabel) {
        texts.push(
          createMathGraphLabelText(opts.yInitLabel, axisLeftX - 7, asymY, 'right', 15, axisColor, layerId, groupId, `${nowId}-lyasym`)
        );
      }
    } else if (opts.curveKind === 'inv-sqrt') {
      const kConst = 0.36;
      const uMin = 0.20;
      for (let i = 0; i <= steps; i++) {
        const u = uMin + (1 - uMin) * (i / steps);
        const v = kConst / Math.sqrt(u);
        if (v > 0.96) continue;
        curvePts.push({
          x: axisLeftX + u * plotW * 0.92,
          y: axisBottomY - v * plotH,
          pressure: 0.7,
        });
      }
    } else if (opts.curveKind === 'closed-circuit-i-r') {
      // Closed circuit current vs external resistance: `I = E / (R + r)` starting at `I_βρ = E/r` at R = 0
      const v0 = 0.80;
      const startY = axisBottomY - v0 * plotH;
      addRulerTick(axisLeftX - 4.5, startY, axisLeftX + 4.5, startY, 'ytick-ibr');
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const v = v0 / (1 + 3.2 * u);
        curvePts.push({
          x: axisLeftX + u * plotW * 0.92,
          y: axisBottomY - v * plotH,
          pressure: 0.7,
        });
      }
      const xR = axisLeftX + (1 / 3.2) * plotW * 0.92;
      const yHalf = axisBottomY - 0.5 * v0 * plotH;
      addDashedGuide(axisLeftX, yHalf, xR, yHalf, 1);
      addDashedGuide(xR, yHalf, xR, axisBottomY, 2);
      addRulerTick(axisLeftX - 4.5, yHalf, axisLeftX + 4.5, yHalf, 'ytick-ihalf');
      addRulerTick(xR, axisBottomY - 4.5, xR, axisBottomY + 4.5, 'xtick-r');
      texts.push(
        createMathGraphLabelText(opts.yInitLabel || 'I_βρ', axisLeftX - 7, startY, 'right', 14, axisColor, layerId, groupId, `${nowId}-libr`),
        createMathGraphLabelText('I_βρ/2', axisLeftX - 7, yHalf, 'right', 13, axisColor, layerId, groupId, `${nowId}-lihalf`),
        createMathGraphLabelText('r', xR, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-lr`)
      );
    } else if (opts.curveKind === 'closed-circuit-v-r') {
      // Terminal voltage vs external resistance: `V_π = E * R / (R + r)` approaching E as R -> ∞
      const asymY = axisBottomY - plotH * 0.80;
      addDashedGuide(axisLeftX, asymY, axisLeftX + plotW * 0.92, asymY, 1);
      addRulerTick(axisLeftX - 4.5, asymY, axisLeftX + 4.5, asymY, 'ytick-e');
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const v = (3.5 * u) / (1 + 3.5 * u);
        curvePts.push({
          x: axisLeftX + u * plotW * 0.92,
          y: axisBottomY - v * (axisBottomY - asymY),
          pressure: 0.7,
        });
      }
      const xR = axisLeftX + (1 / 3.5) * plotW * 0.92;
      const yHalf = axisBottomY - 0.5 * (axisBottomY - asymY);
      addDashedGuide(axisLeftX, yHalf, xR, yHalf, 2);
      addDashedGuide(xR, yHalf, xR, axisBottomY, 3);
      addRulerTick(axisLeftX - 4.5, yHalf, axisLeftX + 4.5, yHalf, 'ytick-ehalf');
      addRulerTick(xR, axisBottomY - 4.5, xR, axisBottomY + 4.5, 'xtick-r');
      texts.push(
        createMathGraphLabelText(opts.yInitLabel || 'E', axisLeftX - 7, asymY, 'right', 15, axisColor, layerId, groupId, `${nowId}-le`),
        createMathGraphLabelText('E/2', axisLeftX - 7, yHalf, 'right', 13, axisColor, layerId, groupId, `${nowId}-lehalf`),
        createMathGraphLabelText('r', xR, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-lr`)
      );
    } else if (opts.curveKind === 'optical-dispersion') {
      // Optical Dispersion `n(λ) = A + B/λ^2` (Cauchy curve from violet λ_1 = 400nm to red λ_2 = 700nm)
      const u1 = 0.24;
      const u2 = 0.84;
      for (let i = 0; i <= steps; i++) {
        const u = u1 + (u2 - u1) * (i / steps);
        const norm = (u - u1) / (u2 - u1);
        const v = 0.36 + 0.44 * Math.pow(1 - norm, 1.85);
        curvePts.push({
          x: axisLeftX + u * plotW,
          y: axisBottomY - v * plotH,
          pressure: 0.7,
        });
      }
      const pStart = curvePts[0];
      const pEnd = curvePts[curvePts.length - 1];
      addDashedGuide(axisLeftX, pStart.y, pStart.x, pStart.y, 1);
      addDashedGuide(pStart.x, pStart.y, pStart.x, axisBottomY, 2);
      addDashedGuide(axisLeftX, pEnd.y, pEnd.x, pEnd.y, 3);
      addDashedGuide(pEnd.x, pEnd.y, pEnd.x, axisBottomY, 4);
      addRulerTick(axisLeftX - 4.5, pStart.y, axisLeftX + 4.5, pStart.y, 'ytick-n1');
      addRulerTick(axisLeftX - 4.5, pEnd.y, axisLeftX + 4.5, pEnd.y, 'ytick-n2');
      addRulerTick(pStart.x, axisBottomY - 4.5, pStart.x, axisBottomY + 4.5, 'xtick-l1');
      addRulerTick(pEnd.x, axisBottomY - 4.5, pEnd.x, axisBottomY + 4.5, 'xtick-l2');
      texts.push(
        createMathGraphLabelText('n_ι', axisLeftX - 7, pStart.y, 'right', 14, axisColor, layerId, groupId, `${nowId}-ln1`),
        createMathGraphLabelText('n_ε', axisLeftX - 7, pEnd.y, 'right', 14, axisColor, layerId, groupId, `${nowId}-ln2`),
        createMathGraphLabelText('λ_ι', pStart.x, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-ll1`),
        createMathGraphLabelText('λ_ε', pEnd.x, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-ll2`)
      );
    } else if (opts.curveKind === 'nuclear-binding') {
      // Nuclear Binding Energy per nucleon `E_B/A` vs mass number `A` (steep rise, peak at A=56 Fe ~8.8 MeV, gentle decline)
      const uPeak = 0.30;
      for (let i = 0; i <= 96; i++) {
        const u = 0.04 + 0.88 * (i / 96);
        const v =
          u <= uPeak
            ? 0.82 * (1 - Math.pow(1 - (u - 0.04) / (uPeak - 0.04), 2.4))
            : 0.82 - 0.16 * ((u - uPeak) / (0.92 - uPeak));
        curvePts.push({
          x: axisLeftX + u * plotW,
          y: axisBottomY - v * plotH,
          pressure: 0.7,
        });
      }
      const xFe = axisLeftX + uPeak * plotW;
      const yFe = axisBottomY - 0.82 * plotH;
      addDashedGuide(axisLeftX, yFe, xFe, yFe, 1);
      addDashedGuide(xFe, yFe, xFe, axisBottomY, 2);
      addRulerTick(axisLeftX - 4.5, yFe, axisLeftX + 4.5, yFe, 'ytick-fe');
      addRulerTick(xFe, axisBottomY - 4.5, xFe, axisBottomY + 4.5, 'xtick-fe');
      texts.push(
        createMathGraphLabelText('8.8', axisLeftX - 7, yFe, 'right', 14, axisColor, layerId, groupId, `${nowId}-lyfe`),
        createMathGraphLabelText('56', xFe, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-lxfe`)
      );
    } else if (opts.curveKind === 'blackbody-planck') {
      // Planck Blackbody spectral distribution `I(λ)` peaking at `λ_max`
      const uPeak = 0.34;
      const rawPeak = Math.pow(uPeak, -4) / (Math.exp(4 / (5 * uPeak)) - 1);
      for (let i = 1; i <= 96; i++) {
        const u = 0.08 + 0.84 * (i / 96);
        const rawVal = Math.pow(u, -4) / (Math.exp(4 / (5 * u)) - 1);
        const v = Math.min(1, rawVal / rawPeak) * 0.80;
        curvePts.push({
          x: axisLeftX + u * plotW,
          y: axisBottomY - v * plotH,
          pressure: 0.7,
        });
      }
      const xLmax = axisLeftX + uPeak * plotW;
      const yImax = axisBottomY - 0.80 * plotH;
      addDashedGuide(axisLeftX, yImax, xLmax, yImax, 1);
      addDashedGuide(xLmax, yImax, xLmax, axisBottomY, 2);
      addRulerTick(axisLeftX - 4.5, yImax, axisLeftX + 4.5, yImax, 'ytick-imax');
      addRulerTick(xLmax, axisBottomY - 4.5, xLmax, axisBottomY + 4.5, 'xtick-lmax');
      texts.push(
        createMathGraphLabelText('I_max', axisLeftX - 7, yImax, 'right', 14, axisColor, layerId, groupId, `${nowId}-limax`),
        createMathGraphLabelText('λ_max', xLmax, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-llmax`)
      );
    } else if (opts.curveKind === 'doppler-approach') {
      // Doppler effect when source approaches observer: `f_A = (u / (u - u_S)) f_S`
      const asymX = axisLeftX + plotW * 0.80;
      addDashedGuide(asymX, axisTopY + 10, asymX, axisBottomY, 1);
      addRulerTick(asymX, axisBottomY - 4.5, asymX, axisBottomY + 4.5, 'xtick-u');
      const v0 = 0.28;
      const startY = axisBottomY - v0 * plotH;
      addRulerTick(axisLeftX - 4.5, startY, axisLeftX + 4.5, startY, 'ytick-fs');
      for (let i = 0; i <= steps; i++) {
        const u = (i / steps) * 0.68; // u_S / u up to 0.68 of speed of sound
        const v = v0 / (1 - u / 0.80);
        if (v > 0.94) break;
        curvePts.push({
          x: axisLeftX + u * plotW,
          y: axisBottomY - v * plotH,
          pressure: 0.7,
        });
      }
      texts.push(
        createMathGraphLabelText(opts.yInitLabel || 'f_S', axisLeftX - 7, startY, 'right', 14, axisColor, layerId, groupId, `${nowId}-lfs`),
        createMathGraphLabelText(opts.xEndLabel || 'u', asymX, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-lu`)
      );
    } else if (opts.curveKind === 'rlc-impedance') {
      // RLC Total Impedance `Z(ω) = √(R² + (Lω - 1/(Cω))²)` with minimum `Z_min = R` at resonance `ω_0`
      const uRes = 0.44;
      const rMin = 0.30;
      for (let i = 0; i <= 96; i++) {
        const u = 0.14 + 0.80 * (i / 96);
        const xReact = 0.42 * (u / uRes - uRes / u);
        const v = Math.min(0.92, Math.sqrt(rMin * rMin + xReact * xReact));
        curvePts.push({
          x: axisLeftX + u * plotW,
          y: axisBottomY - v * plotH,
          pressure: 0.7,
        });
      }
      const xW0 = axisLeftX + uRes * plotW;
      const yR = axisBottomY - rMin * plotH;
      addDashedGuide(axisLeftX, yR, xW0, yR, 1);
      addDashedGuide(xW0, yR, xW0, axisBottomY, 2);
      addRulerTick(axisLeftX - 4.5, yR, axisLeftX + 4.5, yR, 'ytick-r');
      addRulerTick(xW0, axisBottomY - 4.5, xW0, axisBottomY + 4.5, 'xtick-w0');
      texts.push(
        createMathGraphLabelText('R', axisLeftX - 7, yR, 'right', 15, axisColor, layerId, groupId, `${nowId}-lr`),
        createMathGraphLabelText(opts.xEndLabel || 'ω_0', xW0, axisBottomY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-lw0`)
      );
    } else if (opts.curveKind === 'sqrt') {
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        curvePts.push({
          x: axisLeftX + u * plotW * 0.90,
          y: axisBottomY - Math.sqrt(u) * plotH * 0.84,
          pressure: 0.7,
        });
      }
    }

    strokes.push({
      id: `st-${nowId}-crv-phys`,
      tool: 'pen',
      color: curveColor,
      width: 2.8,
      opacity: 1,
      points: curvePts,
      layerId,
      groupId,
      isShape: curvePts.length === 2,
      shapeType: curvePts.length === 2 ? 'line' : undefined,
    });

    return { strokes, texts, groupId, kindLabel: opts.kindLabel };
  };

  // CASE 7: Ideal Gas Law (`PV = nRT`) with Two State Variables at a Time (`P - V`, `P - T`, `V - T`)
  // 7A. Isothermal (Boyle-Mariotte, T = σταθ.): `PV = nRT`, `P = nRT/V`, `V = nRT/P`, `PV = σταθ`, `PV = c`, `P - V`
  const isGasIsothermalPV =
    /^(?:P\*?V=n\*?R\*?T|p\*?V=n\*?R\*?T|P\*?V=N\*?k\*?T|P=n\*?R\*?T\/V|V=n\*?R\*?T\/P|P\*?V=(?:σταθ\.?|const|c|[0-9.]+)|P=(?:σταθ\.?|c)\/V|P-V)$/i.test(
      compact
    );
  if (isGasIsothermalPV) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'P',
      xAxisLabel: 'V',
      curveKind: 'hyperbola',
      isGasPV: true,
      topRightNote: 'T = σταθ.',
      kindLabel: 'Ισόθερμη Μεταβολή P(V) (PV = nRT)',
    });
  }

  // 7B. Isochoric (Charles, V = σταθ.): `P = (nR/V)*T`, `P/T = nR/V`, `P/T = σταθ`, `P = c*T`, `P(T) = ...`, `P - T`
  const isGasIsochoricPT =
    /^(?:P(?:\(T\))?=(?:\(?n\*?R\/V\)?\*?T|n\*?R\*?T\/V)|P\/T=(?:n\*?R\/V|σταθ\.?|const|c)|P-T)$/i.test(
      compact
    );
  if (isGasIsochoricPT) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'P',
      xAxisLabel: 'T',
      curveKind: 'line-origin',
      gasLineSubLabels: { x1: 'T_1', y1: 'P_1' },
      topRightNote: 'V = σταθ.',
      kindLabel: 'Ισόχωρη Μεταβολή P(T) (PV = nRT)',
    });
  }

  // 7C. Isobaric (Gay-Lussac, P = σταθ.): `V = (nR/P)*T`, `V/T = nR/P`, `V/T = σταθ`, `V(T) = ...`, `V - T`
  const isGasIsobaricVT =
    /^(?:V(?:\(T\))?=(?:\(?n\*?R\/P\)?\*?T|n\*?R\*?T\/P)|V\/T=(?:n\*?R\/P|σταθ\.?|const|c)|V-T)$/i.test(
      compact
    );
  if (isGasIsobaricVT) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'V',
      xAxisLabel: 'T',
      curveKind: 'line-origin',
      gasLineSubLabels: { x1: 'T_1', y1: 'V_1' },
      topRightNote: 'P = σταθ.',
      kindLabel: 'Ισοβαρής Μεταβολή V(T) (PV = nRT)',
    });
  }

  // 7D. Adiabatic (`PV^γ = σταθ`, `TV^(γ-1) = σταθ`), Isobaric P-V (`P = P_0` on P-V), Isochoric P-V (`V = V_0` on P-V),
  // Kinetic Theory of Gases (`u_εν = √(3RT/M_r)`, `K = 3/2 k T`, `U = n C_V T`), Carnot Efficiency (`n_c = 1 - T_2/T_1`)
  if (/^P\*?V\^[γg]=(?:σταθ\.?|const|c|[0-9.]+)$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'P',
      xAxisLabel: 'V',
      curveKind: 'adiabatic-pv',
      isGasPV: true,
      topRightNote: 'Q = 0 (Αδιαβατική)',
      kindLabel: 'Αδιαβατική Μεταβολή P(V) (PV^γ = σταθ.)',
    });
  }
  if (/^T\*?V\^\(?[γg]-1\)?=(?:σταθ\.?|const|c|[0-9.]+)$|^T-V\(αδιαβατικ[ηή]\)$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'T',
      xAxisLabel: 'V',
      curveKind: 'adiabatic-pv',
      topRightNote: 'T·V^(γ-1) = σταθ.',
      kindLabel: 'Αδιαβατική Μεταβολή T(V) (T·V^(γ-1) = σταθ.)',
    });
  }
  if (/^P(?:\(V\))?=(?:P_?[01]|σταθ\.?|const)$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'P',
      xAxisLabel: 'V',
      curveKind: 'isobaric-pv',
      yInitLabel: 'P_0',
      topRightNote: 'P = σταθ.',
      kindLabel: 'Ισοβαρής Μεταβολή P(V)',
    });
  }
  if (/^V=(?:V_?[01]|σταθ\.?|const)$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'P',
      xAxisLabel: 'V',
      curveKind: 'isochoric-pv',
      xEndLabel: 'V_0',
      topRightNote: 'V = σταθ.',
      kindLabel: 'Ισόχωρη Μεταβολή P(V)',
    });
  }
  if (
    /^[uvυ]_?(?:εν|rms)=(?:SQRT|sqrt|√)\(3\*?(?:R\*?T\/M_?r?|k\*?T\/[mμ])\)$/i.test(compact) ||
    /^[uvυ]_?(?:εν|rms)-T$/i.test(compact)
  ) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'u_εν',
      xAxisLabel: 'T',
      curveKind: 'sqrt',
      kindLabel: 'Ενεργός Ταχύτητα Μορίων Αερίου u_εν(T) = √(3RT/M_r)',
    });
  }
  if (
    /^K(?:_?[μm])?=\(?3\/2\)?\*?k\*?T$|^K=1\.5\*?k\*?T$|^K-T$/i.test(compact) ||
    /^(?:U|ΔU)=(?:\(?[356f]\/2\)?\*?n\*?R\*?(?:Δ?T)|n\*?C_?V\*?(?:Δ?T))$|^U-T$/i.test(compact)
  ) {
    const isInternal = /^U|^ΔU/i.test(compact);
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: isInternal ? 'U' : 'K',
      xAxisLabel: 'T',
      curveKind: 'line-origin',
      kindLabel: isInternal
        ? 'Εσωτερική Ενέργεια Ιδανικού Αερίου U(T) = n·C_V·T'
        : 'Μέση Κινητική Ενέργεια Μορίου K(T) = (3/2)·k·T',
    });
  }
  if (
    /^(?:n_?c|e_?c|η_?c)=1-T_?[c2ψ]\/T_?[h1θ]$/i.test(compact) ||
    /^(?:n_?c|e_?c|η_?c)-T_?[c2ψ]$/i.test(compact)
  ) {
    const ySym = /^e/i.test(compact) ? 'e_c' : 'n_c';
    const xSym = /T_?c/i.test(compact) ? 'T_c' : 'T_2';
    const endSym = /T_?c/i.test(compact) ? 'T_h' : 'T_1';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: ySym,
      xAxisLabel: xSym,
      curveKind: 'line-offset-down',
      yInitLabel: '1',
      xEndLabel: endSym,
      kindLabel: `Συντελεστής Απόδοσης Μηχανής Carnot ${ySym}(${xSym}) = 1 - ${xSym}/${endSym}`,
    });
  }

  // CASE 8: Built-in Gymnasium & Lyceum Physics Equations Library (Checked First Before Generic Math Plotter)
  // 8A. Kinematics (ΕΟΚ, ΕΟΜΚ, Ελεύθερη Πτώση, Κατακόρυφη/Οριζόντια/Πλάγια Βολή, Κυκλική Κίνηση):
  // - `x = u*t`, `s = u*t`, `x = v*t` (ΕΟΚ)
  if (/^([xsχ])(?:\(t\))?=[uvυ]\*?t$/i.test(compact)) {
    const ySym = /^s/i.test(compact) ? 's' : 'x';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: ySym,
      xAxisLabel: 't',
      curveKind: 'line-origin',
      kindLabel: `Ευθύγραμμη Ομαλή Κίνηση ${ySym}(t)`,
    });
  }
  // - `x = x_0 + u*t`, `x = x_0 + v*t`
  if (/^[xχ](?:\(t\))?=[xχ]_?0\+[uvυ]\*?t$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'x',
      xAxisLabel: 't',
      curveKind: 'line-offset-up',
      yInitLabel: 'x_0',
      kindLabel: 'Ευθύγραμμη Ομαλή Κίνηση x(t)',
    });
  }
  // - `u = σταθ`, `u_x = u_0`, `a = σταθ`, `ω = σταθ`
  if (/^([uvυaαω]|u_?x)(?:\(t\))?=(?:σταθ\.?|const|[uvυaαω]_?0)$/i.test(compact)) {
    const isOmega = /^ω/i.test(compact);
    const isUx = /^u_?x/i.test(compact);
    const isVel = /^[uvυ]/i.test(compact);
    const ySym = isOmega ? 'ω' : isUx ? 'u_x' : isVel ? 'u' : 'a';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: ySym,
      xAxisLabel: 't',
      curveKind: 'horizontal',
      yInitLabel: isUx ? 'u_0' : ySym,
      kindLabel: `Διάγραμμα ${ySym}(t)`,
    });
  }
  // - `u = a*t`, `u = g*t`, `u_y = g*t`
  if (/^(?:[uvυ]|u_?y)(?:\(t\))?=[aαg]\*?t$/i.test(compact)) {
    const ySym = /^u_?y/i.test(compact) ? 'u_y' : 'u';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: ySym,
      xAxisLabel: 't',
      curveKind: 'line-origin',
      kindLabel: `ΕΟΜΚ Ταχύτητα ${ySym}(t)`,
    });
  }
  // - `u = u_0 + a*t`, `u = u_0 + g*t`
  if (/^[uvυ](?:\(t\))?=[uvυ]_?0\+[aαg0-9.]*\*?t$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'u',
      xAxisLabel: 't',
      curveKind: 'line-offset-up',
      yInitLabel: 'u_0',
      kindLabel: 'ΕΟΜΚ Επιταχυνόμενη u(t) = u_0 + a·t',
    });
  }
  // - `u = u_0 - a*t`, `u = u_0 - g*t`
  if (/^[uvυ](?:\(t\))?=[uvυ]_?0-[aαg0-9.]*\*?t$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'u',
      xAxisLabel: 't',
      curveKind: 'line-offset-down',
      yInitLabel: 'u_0',
      xEndLabel: 't_ολ',
      kindLabel: 'ΕΟΜΚ Επιβραδυνόμενη u(t) = u_0 - a·t',
    });
  }
  // - `x = 1/2 a t^2`, `s = 1/2 a t^2`, `s = 1/2 g t^2`, `h = 1/2 g t^2`, `y = 1/2 g t^2`
  if (
    /^([xχshy])(?:\(t\))?=(?:(?:\(?1\/2\)?|0\.5)\*?[aαg]\*?t\^2|[aαg]\*?t\^2\/2)$/i.test(compact)
  ) {
    const rawL = compact[0];
    const ySym = /^[sS]$/.test(rawL) ? 's' : /^[hH]$/.test(rawL) ? 'h' : /^[yY]$/.test(rawL) ? 'y' : 'x';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: ySym,
      xAxisLabel: 't',
      curveKind: 'parabola-up',
      kindLabel: `ΕΟΜΚ Μετατόπιση ${ySym}(t)`,
    });
  }
  // - Free fall from height H: `y = H - 1/2 g t^2`, `h = H - 1/2 g t^2`, `y = y_0 - 1/2 g t^2`, `x = x_0 - 1/2 a t^2`
  if (
    /^([yhxχ])(?:\(t\))?=(?:H|h_?0|y_?0|x_?0)-(?:(?:\(?1\/2\)?|0\.5)\*?[aαg0-9.]*\*?t\^2|[aαg0-9.]*\*?t\^2\/2)$/i.test(
      compact
    )
  ) {
    const rawL = compact[0];
    const ySym = /^[hH]$/.test(rawL) ? 'h' : /^[xχX]$/.test(rawL) ? 'x' : 'y';
    const initSym = /H/i.test(compact) ? 'H' : `${ySym}_0`;
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: ySym,
      xAxisLabel: 't',
      curveKind: 'parabola-offset-down',
      yInitLabel: initSym,
      xEndLabel: 't_εδ',
      kindLabel: `Ελεύθερη Πτώση από Ύψος ${ySym}(t) = ${initSym} - ½g·t²`,
    });
  }
  // - ΕΟΜΚ from initial position x_0: `x = x_0 + 1/2 a t^2`, `x = x_0 + u_0 t + 1/2 a t^2`
  if (
    /^[xχy](?:\(t\))?=(?:[xχy]_?0)\+(?:[uvυ]_?0\*?t\+)?(?:(?:\(?1\/2\)?|0\.5)\*?[aαg0-9.]*\*?t\^2|[aαg0-9.]*\*?t\^2\/2)$/i.test(
      compact
    )
  ) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'x',
      xAxisLabel: 't',
      curveKind: 'parabola-offset-up',
      yInitLabel: 'x_0',
      kindLabel: 'ΕΟΜΚ με Αρχική Θέση x(t)',
    });
  }
  // - `x = u_0 t + 1/2 a t^2`, `s = u_0 t + 1/2 a t^2`
  if (
    /^([xχs])(?:\(t\))?=[uvυ]_?0\*?t\+(?:(?:\(?1\/2\)?|0\.5)\*?[aαg0-9.]*\*?t\^2|[aαg0-9.]*\*?t\^2\/2)$/i.test(
      compact
    )
  ) {
    const ySym = /^s/i.test(compact) ? 's' : 'x';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: ySym,
      xAxisLabel: 't',
      curveKind: 'parabola-u0-up',
      kindLabel: `ΕΟΜΚ Επιταχυνόμενη ${ySym}(t) = u_0·t + ½a·t²`,
    });
  }
  // - `x = u_0 t - 1/2 a t^2`, `s = u_0 t - 1/2 a t^2`, `y = u_0 t - 1/2 g t^2` (Κατακόρυφη βολή προς τα πάνω)
  if (
    /^([xχsyh])(?:\(t\))?=[uvυ]_?0\*?t-(?:(?:\(?1\/2\)?|0\.5)\*?[aαg0-9.]*\*?t\^2|[aαg0-9.]*\*?t\^2\/2)$/i.test(
      compact
    )
  ) {
    const rawL = compact[0];
    const ySym = /^[sS]$/.test(rawL) ? 's' : /^[yY]$/.test(rawL) ? 'y' : /^[hH]$/.test(rawL) ? 'h' : 'x';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: ySym,
      xAxisLabel: 't',
      curveKind: 'parabola-u0-down',
      kindLabel: `Επιβραδυνόμενη / Κατακόρυφη Βολή ${ySym}(t) = u_0·t - ½g·t²`,
    });
  }
  // - `u = sqrt(2 a x)`, `u = sqrt(2 g h)`, `u^2 = 2 a x`, `u^2 = 2 g h`
  if (
    /^[uvυ](?:\([xχsh]\))?=(?:SQRT|sqrt|√)\(2\*?[aαg]\*?([xχsh])\)$/i.test(compact) ||
    /^[uvυ]\^2=2\*?[aαg]\*?([xχsh])$/i.test(compact)
  ) {
    const xSym = /h\)?$/i.test(compact) ? 'h' : /s\)?$/i.test(compact) ? 's' : 'x';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'u',
      xAxisLabel: xSym,
      curveKind: 'sqrt',
      kindLabel: `Διάγραμμα Ταχύτητας - Θέσης u(${xSym})`,
    });
  }
  // - Horizontal Projectile Trajectory (`y = (g / (2 u_0^2)) x^2` or `y = H - (g / (2 u_0^2)) x^2`)
  if (
    /^y(?:\(x\))?=\(?g\/\(2\*?[uvυ]_?0\^2\)\)?\*?[xχ]\^2$/i.test(compact) ||
    /^y(?:\(x\))?=g\*?[xχ]\^2\/\(2\*?[uvυ]_?0\^2\)$/i.test(compact)
  ) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'y',
      xAxisLabel: 'x',
      curveKind: 'parabola-up',
      kindLabel: 'Εξίσωση Τροχιάς Οριζόντιας Βολής y(x)',
    });
  }
  if (
    /^y(?:\(x\))?=(?:H|h|y_?0)-(?:\(?g\/\(2\*?[uvυ]_?0\^2\)\)?\*?[xχ]\^2|g\*?[xχ]\^2\/\(2\*?[uvυ]_?0\^2\))$/i.test(
      compact
    )
  ) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'y',
      xAxisLabel: 'x',
      curveKind: 'parabola-offset-down',
      yInitLabel: 'H',
      xEndLabel: 'S',
      kindLabel: 'Τροχιά Οριζόντιας Βολής από Ύψος y(x)',
    });
  }
  // - Oblique Projectile Trajectory (`y = x*εφ(θ) - (g/(2*u_0^2*συν^2(θ)))*x^2`, `y = x*tan(θ) - c*x^2`)
  if (
    /^y(?:\(x\))?=[xχ]\*?(?:εφ|tan|tg)\(?[θφaα]\)?-[^=]*?[xχ]\^2$/i.test(compact) ||
    /^y(?:\(x\))?=(?:εφ|tan|tg)\(?[θφaα]\)?\*?[xχ]-[^=]*?[xχ]\^2$/i.test(compact)
  ) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'y',
      xAxisLabel: 'x',
      curveKind: 'projectile-arch',
      yInitLabel: 'h_max',
      xEndLabel: 'S',
      kindLabel: 'Εξίσωση Τροχιάς Πλάγιας Βολής y(x)',
    });
  }
  // - Circular Motion (Ομαλή & Μεταβαλλόμενη Κυκλική Κίνηση):
  //   `θ = ω*t`, `ω = α_γ*t`, `ω = ω_0 + α_γ*t`, `ω = ω_0 - α_γ*t`, `θ = 1/2 α_γ t^2`, `θ = ω_0 t + 1/2 α_γ t^2`
  if (/^θ(?:\(t\))?=ω\*?t$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'θ',
      xAxisLabel: 't',
      curveKind: 'line-origin',
      kindLabel: 'Ομαλή Κυκλική Κίνηση θ(t) = ω·t',
    });
  }
  if (/^ω(?:\(t\))?=(?:[aα]_?[γg]|[aα])\*?t$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'ω',
      xAxisLabel: 't',
      curveKind: 'line-origin',
      kindLabel: 'Κυκλική Κίνηση ω(t) = α_γ·t',
    });
  }
  if (/^ω(?:\(t\))?=ω_?0\+(?:[aα]_?[γg]|[aα])\*?t$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'ω',
      xAxisLabel: 't',
      curveKind: 'line-offset-up',
      yInitLabel: 'ω_0',
      kindLabel: 'Επιταχυνόμενη Κυκλική Κίνηση ω(t) = ω_0 + α_γ·t',
    });
  }
  if (/^ω(?:\(t\))?=ω_?0-(?:[aα]_?[γg]|[aα])\*?t$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'ω',
      xAxisLabel: 't',
      curveKind: 'line-offset-down',
      yInitLabel: 'ω_0',
      xEndLabel: 't_ολ',
      kindLabel: 'Επιβραδυνόμενη Κυκλική Κίνηση ω(t) = ω_0 - α_γ·t',
    });
  }
  if (/^θ(?:\(t\))?=(?:(?:\(?1\/2\)?|0\.5)\*?(?:[aα]_?[γg]|[aα])\*?t\^2|(?:[aα]_?[γg]|[aα])\*?t\^2\/2)$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'θ',
      xAxisLabel: 't',
      curveKind: 'parabola-up',
      kindLabel: 'Γωνιακή Μετατόπιση θ(t) = ½α_γ·t²',
    });
  }
  if (/^θ(?:\(t\))?=ω_?0\*?t\+(?:(?:\(?1\/2\)?|0\.5)\*?(?:[aα]_?[γg]|[aα])\*?t\^2|(?:[aα]_?[γg]|[aα])\*?t\^2\/2)$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'θ',
      xAxisLabel: 't',
      curveKind: 'parabola-u0-up',
      kindLabel: 'Γωνιακή Μετατόπιση θ(t) = ω_0·t + ½α_γ·t²',
    });
  }
  // - `u = ω*R`, `u = ω*r`, `ω = 2π*f`, `ω = 2π/T`, `a_κ = u^2/R`, `F_κ = m*u^2/R`, `a_κ = ω^2*R`, `F_κ = m*ω^2*R`
  if (/^[uvυ]=ω\*?([Rr])$/i.test(compact)) {
    const xSym = /R$/.test(compact) ? 'R' : 'r';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'u',
      xAxisLabel: xSym,
      curveKind: 'line-origin',
      kindLabel: `Γραμμική Ταχύτητα u(${xSym}) = ω·${xSym}`,
    });
  }
  if (/^ω=2\*?π\*?f$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'ω',
      xAxisLabel: 'f',
      curveKind: 'line-origin',
      kindLabel: 'Γωνιακή Ταχύτητα ω(f) = 2π·f',
    });
  }
  if (/^ω=2\*?π\/T$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'ω',
      xAxisLabel: 'T',
      curveKind: 'hyperbola',
      kindLabel: 'Γωνιακή Ταχύτητα ω(T) = 2π/T',
    });
  }
  if (/^(?:[aα]_?[κk]|F_?[κk])=(?:[mμ]\*?)?[uvυ]\^2\/[Rr]$/i.test(compact)) {
    const isForce = /^F/i.test(compact);
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: isForce ? 'F_κ' : 'a_κ',
      xAxisLabel: 'u',
      curveKind: 'parabola-up',
      kindLabel: isForce ? 'Κεντρομόλος Δύναμη F_κ(u)' : 'Κεντρομόλος Επιτάχυνση a_κ(u)',
    });
  }
  if (/^(?:[aα]_?[κk]|F_?[κk])-[Rr]$/i.test(compact)) {
    const isForce = /^F/i.test(compact);
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: isForce ? 'F_κ' : 'a_κ',
      xAxisLabel: 'R',
      curveKind: 'hyperbola',
      kindLabel: isForce ? 'Κεντρομόλος Δύναμη F_κ(R)' : 'Κεντρομόλος Επιτάχυνση a_κ(R)',
    });
  }
  if (/^(?:[aα]_?[κk]|F_?[κk])=(?:[mμ]\*?)?ω\^2\*?([Rr])$/i.test(compact)) {
    const isForce = /^F/i.test(compact);
    const xSym = /R$/.test(compact) ? 'R' : 'r';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: isForce ? 'F_κ' : 'a_κ',
      xAxisLabel: xSym,
      curveKind: 'line-origin',
      kindLabel: isForce ? `Κεντρομόλος Δύναμη F_κ(${xSym})` : `Κεντρομόλος Επιτάχυνση a_κ(${xSym})`,
    });
  }

  // 8B. Dynamics, Hooke's Law, Momentum, Collisions, Forced Oscillation Resonance, Work, Power, Friction:
  // - Forced Oscillation Resonance Curve (`A - f`, `A - f_δ`, `A(f)`, `A - ω`, `συντονισμός`):
  if (/^(?:A-f|A-f_?[δd]|A\(f\)|A-ω|A\(ω\)|συντονισμ[οό]ς)$/i.test(compact)) {
    const xSym = /ω/i.test(compact) ? 'ω' : 'f';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'A',
      xAxisLabel: xSym,
      curveKind: 'resonance-peak',
      xEndLabel: xSym === 'ω' ? 'ω_0' : 'f_0',
      kindLabel: `Καμπύλη Συντονισμού Εξαναγκασμένης Ταλάντωσης A(${xSym})`,
    });
  }
  // - Oscillation Period of Spring / Pendulum (`T = 2π sqrt(m/D)`, `T = 2π sqrt(m/k)`, `T = 2π sqrt(l/g)`):
  if (/^T=2\*?π\*?(?:SQRT|sqrt|√)\(([mμlL])\/[Dkκg]\)$/i.test(compact)) {
    const isPendulum = /l\/g/i.test(compact);
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'T',
      xAxisLabel: isPendulum ? 'l' : 'm',
      curveKind: 'sqrt',
      kindLabel: isPendulum ? 'Περίοδος Εκκρεμούς T(l) = 2π√(l/g)' : 'Περίοδος Ελατηρίου T(m) = 2π√(m/D)',
    });
  }
  // - Kinetic Energy vs Momentum (`K = p^2 / (2m)`, `p = sqrt(2mK)`) & Collision Impulse (`J = F*Δt`, `Δp = F*Δt`):
  if (/^K=p\^2\/\(2\*?[mμ]\)$|^K=p\^2\/2\*?[mμ]$|^K-p$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'K',
      xAxisLabel: 'p',
      curveKind: 'parabola-up',
      kindLabel: 'Κινητική Ενέργεια - Ορμή K(p) = p²/(2m)',
    });
  }
  if (/^p=(?:SQRT|sqrt|√)\(2\*?[mμ]\*?K\)$|^p-K$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'p',
      xAxisLabel: 'K',
      curveKind: 'sqrt',
      kindLabel: 'Ορμή - Κινητική Ενέργεια p(K) = √(2mK)',
    });
  }
  if (/^(?:J|Dp|Δp)=F\*?[DΔ]?t$|^F-t\(κρο[υύ]ση\)$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'F',
      xAxisLabel: 't',
      curveKind: 'collision-impulse',
      kindLabel: 'Διάγραμμα Δύναμης - Χρόνου Κρούσης F(t)',
    });
  }
  // - Hooke's Law (magnitude): `F = k*x`, `F = D*x`, `F_ελ = k*x`, `F_ελ = D*x`
  if (/^(?:F|F_?ελ)(?:\([xχl]\))?=[kκD]\*?([xχl])$/i.test(compact)) {
    const xSym = /l$/i.test(compact) ? 'Δl' : 'x';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'F',
      xAxisLabel: xSym,
      curveKind: 'line-origin',
      kindLabel: `Νόμος του Hooke F(${xSym})`,
    });
  }
  // - Newton's 2nd Law: `F = m*a`, `ΣF = m*a`, `a = F/m`, `a = ΣF/m`
  if (/^(?:ΣF|F)=[mμ]\*?[aα]$/i.test(compact)) {
    const ySym = /^ΣF/i.test(compact) ? 'ΣF' : 'F';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: ySym,
      xAxisLabel: 'a',
      curveKind: 'line-origin',
      kindLabel: `2ος Νόμος Νεύτωνα ${ySym}(a)`,
    });
  }
  if (/^[aα]=(?:ΣF|F)\/[mμ]$/i.test(compact)) {
    const xSym = /ΣF/i.test(compact) ? 'ΣF' : 'F';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'a',
      xAxisLabel: xSym,
      curveKind: 'line-origin',
      kindLabel: `2ος Νόμος Νεύτωνα a(${xSym})`,
    });
  }
  // - Momentum `p = m*u`, Work `W = F*x` / `W = F*s`, Power `P = F*u`, Friction `T = μ*N`
  if (/^p(?:\([uvυ]\))?=[mμ]\*?[uvυ]$|^p-[uvυ]$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'p',
      xAxisLabel: 'u',
      curveKind: 'line-origin',
      kindLabel: 'Ορμή p(u) = m·u',
    });
  }
  if (/^W=F\*?([xχs])$/i.test(compact)) {
    const xSym = /s$/i.test(compact) ? 's' : 'x';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'W',
      xAxisLabel: xSym,
      curveKind: 'line-origin',
      kindLabel: `Έργο Δύναμης W(${xSym})`,
    });
  }
  if (/^P=F\*?[uvυ]$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'P',
      xAxisLabel: 'u',
      curveKind: 'line-origin',
      kindLabel: 'Ισχύς P(u) = F·u',
    });
  }
  if (/^(?:T|T_?ολ)=[mμ]\*?N$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'T',
      xAxisLabel: 'N',
      curveKind: 'line-origin',
      kindLabel: 'Τριβή Ολίσθησης T(N) = μ·N',
    });
  }

  // 8C. Waves (Τρέχοντα & Στάσιμα Κύματα, Doppler):
  // - Standing wave amplitude `A' = |2A συν(2π x / λ)|`, `A' = 2A |συν(kx)|`, `A' - x`, `A_στ - x`:
  if (
    /^(?:A'|A_?στ)(?:\(x\))?=(?:ABS\(|2\*?A\*?(?:ABS\()?)?(?:2\*?A\*?)?(?:συνημ|συν|cos|ημιτ|ημ|sin)\([^)]*[xχ][^)]*\)\)?$/i.test(
      compact
    ) ||
    /^(?:A'|A_?στ)-[xχ]$/i.test(compact)
  ) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: "A'",
      xAxisLabel: 'x',
      curveKind: 'standing-wave-amp',
      kindLabel: "Πλάτος Στάσιμου Κύματος A'(x) = |2A·συν(2πx/λ)|",
    });
  }
  // - Traveling wave snapshot `y = A ημ(2π(t/T - x/λ))`, `y = A ημ(2π x / λ)`, `y = A ημ(kx)`:
  if (
    /^y(?:\(x\))?=(-?)A\*?(ημιτ|ημ|sin|συνημ|συν|cos)\((?:2\*?π\*?\(t\/T-[xχ]\/λ\)|2\*?π\*?[xχ]\/λ|k\*?[xχ]|ω\*?t-k\*?[xχ])\)$/i.test(
      compact
    )
  ) {
    const axisLeftX = centerX - halfW * 0.72;
    const axisRightX = centerX + halfW * 0.92;
    const ampPx = halfH * 0.62;
    const waveW = axisRightX - axisLeftX - 18;
    const isNeg = compact.includes('=-A');
    const isCos = /συν|cos/i.test(compact);
    strokes.push(
      {
        id: `st-${nowId}-axy`,
        tool: 'pen',
        color: axisColor,
        width: 2.5,
        opacity: 1,
        arrowEnd: true,
        points: [
          { x: axisLeftX, y: centerY + halfH * 0.9, pressure: 0.7 },
          { x: axisLeftX, y: centerY - halfH * 0.9, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-axis-y',
      },
      {
        id: `st-${nowId}-axx`,
        tool: 'pen',
        color: axisColor,
        width: 2.5,
        opacity: 1,
        arrowEnd: true,
        points: [
          { x: axisLeftX, y: centerY, pressure: 0.7 },
          { x: axisRightX, y: centerY, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-axis-x',
      }
    );
    addDashedGuide(axisLeftX, centerY - ampPx, axisRightX - 14, centerY - ampPx, 1);
    addDashedGuide(axisLeftX, centerY + ampPx, axisRightX - 14, centerY + ampPx, 2);
    addRulerTick(axisLeftX - 4.5, centerY - ampPx, axisLeftX + 4.5, centerY - ampPx, 'ytick-p');
    addRulerTick(axisLeftX - 4.5, centerY + ampPx, axisLeftX + 4.5, centerY + ampPx, 'ytick-n');
    const wavePts: { x: number; y: number; pressure: number }[] = [];
    for (let i = 0; i <= 96; i++) {
      const u = i / 96;
      const theta = u * Math.PI * 3;
      const val = (isNeg ? -1 : 1) * (isCos ? Math.cos(theta) : Math.sin(theta));
      wavePts.push({ x: axisLeftX + u * waveW, y: centerY - val * ampPx, pressure: 0.7 });
    }
    strokes.push({
      id: `st-${nowId}-crv-xwave`,
      tool: 'pen',
      color: curveColor,
      width: 2.8,
      opacity: 1,
      points: wavePts,
      layerId,
      groupId,
      isShape: false,
    });
    const xHalfL = axisLeftX + (1 / 3) * waveW;
    const xOneL = axisLeftX + (2 / 3) * waveW;
    const xThreeHalfL = axisLeftX + waveW;
    addRulerTick(xHalfL, centerY - 4.5, xHalfL, centerY + 4.5, 'xtick-lh');
    addRulerTick(xOneL, centerY - 4.5, xOneL, centerY + 4.5, 'xtick-l1');
    addRulerTick(xThreeHalfL, centerY - 4.5, xThreeHalfL, centerY + 4.5, 'xtick-l15');
    texts.push(
      createMathGraphLabelText('y', axisLeftX + 8, centerY - halfH * 0.9 + 6, 'left', 18, axisColor, layerId, groupId, `${nowId}-ly`),
      createMathGraphLabelText('x', axisRightX + 7, centerY + 2, 'left', 18, axisColor, layerId, groupId, `${nowId}-lx`),
      createMathGraphLabelText('+A', axisLeftX - 7, centerY - ampPx, 'right', 15, axisColor, layerId, groupId, `${nowId}-lp`),
      createMathGraphLabelText('-A', axisLeftX - 7, centerY + ampPx, 'right', 15, axisColor, layerId, groupId, `${nowId}-ln`),
      createMathGraphLabelText('λ/2', xHalfL - 6, centerY + 15, 'center', 14, axisColor, layerId, groupId, `${nowId}-llh`),
      createMathGraphLabelText('λ', xOneL + 5, centerY + 15, 'center', 14, axisColor, layerId, groupId, `${nowId}-ll1`),
      createMathGraphLabelText('1.5λ', xThreeHalfL - 6, centerY + 15, 'center', 14, axisColor, layerId, groupId, `${nowId}-ll15`)
    );
    return { strokes, texts, groupId, kindLabel: 'Στιγμιότυπο Αρμονικού Κύματος y(x)' };
  }
  // - Doppler Effect (`f_A = (u / (u - u_S)) f_S`, `f_A = (u / (u + u_S)) f_S`, `f_A = ((u ± u_A)/u) f_S` or `f_A - u_S`):
  if (/^f_?A=\(?[uvυ]\/\([uvυ]-[uvυ]_?S\)\)?\*?f_?S$|^f_?A-[uvυ]_?S$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'f_A',
      xAxisLabel: 'u_S',
      curveKind: 'doppler-approach',
      yInitLabel: 'f_S',
      xEndLabel: 'u',
      kindLabel: 'Φαινόμενο Doppler f_A(u_S) (Πλησιάζει η Πηγή)',
    });
  }
  if (/^f_?A=\(?[uvυ]\/\([uvυ]\+[uvυ]_?S\)\)?\*?f_?S$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'f_A',
      xAxisLabel: 'u_S',
      curveKind: 'closed-circuit-i-r',
      yInitLabel: 'f_S',
      kindLabel: 'Φαινόμενο Doppler f_A(u_S) (Απομακρύνεται η Πηγή)',
    });
  }
  if (/^f_?A=\(?\([uvυ]\+[uvυ]_?A\)\/[uvυ]\)?\*?f_?S$|^f_?A-[uvυ]_?A$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'f_A',
      xAxisLabel: 'u_A',
      curveKind: 'line-offset-up',
      yInitLabel: 'f_S',
      kindLabel: 'Φαινόμενο Doppler f_A(u_A) (Πλησιάζει ο Παρατηρητής)',
    });
  }
  if (/^f_?A=\(?\([uvυ]-[uvυ]_?A\)\/[uvυ]\)?\*?f_?S$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'f_A',
      xAxisLabel: 'u_A',
      curveKind: 'line-offset-down',
      yInitLabel: 'f_S',
      xEndLabel: 'u',
      kindLabel: 'Φαινόμενο Doppler f_A(u_A) (Απομακρύνεται ο Παρατηρητής)',
    });
  }
  // - Wave Phase Difference (`Δφ = 2π Δx / λ`, `Δφ = 2π Δt / T`), String Wave Speed (`u = √(F/μ)`), Spherical Wave Intensity (`I = P / (4π r^2)`):
  if (/^(?:Dφ|Δφ)=2\*?π\*?(?:Dx|Δx|[xχ])\/λ$|^(?:Dφ|Δφ)-(?:Dx|Δx|[xχ])$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'Δφ',
      xAxisLabel: 'Δx',
      curveKind: 'line-origin',
      kindLabel: 'Διαφορά Φάσης Κύματος Δφ(Δx) = 2π·Δx/λ',
    });
  }
  if (/^(?:Dφ|Δφ)=2\*?π\*?(?:Dt|Δt|t)\/T$|^(?:Dφ|Δφ)-(?:Dt|Δt|t)$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'Δφ',
      xAxisLabel: 'Δt',
      curveKind: 'line-origin',
      kindLabel: 'Διαφορά Φάσης Σημείου Δφ(Δt) = 2π·Δt/T',
    });
  }
  if (/^[uvυ]=(?:SQRT|sqrt|√)\(F\/[mμ]\)$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'u',
      xAxisLabel: 'F',
      curveKind: 'sqrt',
      kindLabel: 'Ταχύτητα Εγκάρσιου Κύματος σε Χορδή u(F) = √(F/μ)',
    });
  }
  if (/^I=P\/\(?\s*4\*?π\*?r\^2\s*\)?$|^I-r$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'I',
      xAxisLabel: 'r',
      curveKind: 'inverse-square',
      kindLabel: 'Ένταση Κύματος σε σχέση με την Απόσταση I(r) = P/(4πr²)',
    });
  }

  // 8D. Rigid Body (Στερεό Σώμα) & Fluid Mechanics (Μηχανική Ρευστών):
  // - Moment of Inertia `I = m*R^2`, `I = 1/2 m R^2`, `I = 2/5 m R^2`:
  if (/^I=(?:(?:\(?[0-9]+\/[0-9]+\)?|[0-9.]+)\*?)?[mμM]\*?[Rr]\^2$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'I',
      xAxisLabel: 'R',
      curveKind: 'parabola-up',
      kindLabel: 'Ροπή Αδράνειας I(R) ∝ m·R²',
    });
  }
  // - Steiner's Parallel-Axis Theorem: `I_p = I_cm + M*d^2`, `I = I_cm + m*d^2`, `I - d`
  if (/^I(?:_?[pπz])?=I_?(?:cm|0)\+[mμM]\*?d\^2$|^I_?p-d$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'I_p',
      xAxisLabel: 'd',
      curveKind: 'parabola-offset-up',
      yInitLabel: 'I_cm',
      kindLabel: 'Θεώρημα Steiner I_p(d) = I_cm + M·d²',
    });
  }
  // - Rotational Dynamics `Στ = I*α_γ`, `τ = I*α_γ`, Angular Momentum `L = I*ω`, Rotational KE `K_στρ = 1/2 I ω^2`, Work `W = τ*θ`, Power `P = τ*ω`:
  if (/^(?:Στ|τ)=I\*?(?:[aα]_?[γg]|[aα])$/i.test(compact)) {
    const ySym = /^Στ/i.test(compact) ? 'Στ' : 'τ';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: ySym,
      xAxisLabel: 'α_γ',
      curveKind: 'line-origin',
      kindLabel: `Θεμελιώδης Νόμος Στροφικής Κίνησης ${ySym}(α_γ) = I·α_γ`,
    });
  }
  if (/^L=I\*?ω$|^L-ω$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'L',
      xAxisLabel: 'ω',
      curveKind: 'line-origin',
      kindLabel: 'Στροφορμή Στερεού L(ω) = I·ω',
    });
  }
  if (/^K(?:_?(?:στρ|περ))?=(?:(?:\(?1\/2\)?|0\.5)\*?I\*?ω\^2|I\*?ω\^2\/2)$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'K_στρ',
      xAxisLabel: 'ω',
      curveKind: 'parabola-up',
      kindLabel: 'Στροφική Κινητική Ενέργεια K_στρ(ω) = ½I·ω²',
    });
  }
  if (/^W=τ\*?θ$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'W',
      xAxisLabel: 'θ',
      curveKind: 'line-origin',
      kindLabel: 'Έργο Σταθερής Ροπής W(θ) = τ·θ',
    });
  }
  if (/^(?:P|P_?F)=τ\*?ω$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'P',
      xAxisLabel: 'ω',
      curveKind: 'line-origin',
      kindLabel: 'Ισχύς Ροπής P(ω) = τ·ω',
    });
  }
  // - Conservation of Angular Momentum (`ω = L/I`, `I*ω = σταθ`, `ω - I`), Torque (`τ = F*d`, `τ = F*r`), Point Angular Momentum (`L = m*u*r`):
  if (/^ω=L\/I$|^I\*?ω=(?:L|σταθ\.?|const)$|^ω-I$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'ω',
      xAxisLabel: 'I',
      curveKind: 'hyperbola',
      topRightNote: 'L = I·ω = σταθ.',
      kindLabel: 'Διατήρηση Στροφορμής ω(I) = L/I',
    });
  }
  if (/^τ=F\*?([drl])(?:\*?(?:ημ|sin)\(?[φθ]\)?)?$|^τ-([Fdr])$/i.test(compact)) {
    const xSym = /-F$/i.test(compact) ? 'F' : /r/i.test(compact) ? 'r' : 'd';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'τ',
      xAxisLabel: xSym,
      curveKind: 'line-origin',
      kindLabel: `Ροπή Δύναμης τ(${xSym}) = F·d`,
    });
  }
  if (/^L=[mμ]\*?[uvυ]\*?[rR]$|^L-[rR]$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'L',
      xAxisLabel: 'r',
      curveKind: 'line-origin',
      kindLabel: 'Στροφορμή Υλικού Σημείου L(r) = m·u·r',
    });
  }
  // - Fluid Mechanics: Hydrostatic Pressure `P = ρ*g*h`, `Δp = ρ*g*h`, Total Pressure `P = P_atm + ρ*g*h`,
  //   Archimedes Buoyancy `F_A = ρ*g*V` / `A = ρ*g*V`, Pascal `F_2 = (A_2/A_1)*F_1`,
  //   Volume & Flow Rate `V = Π*t` / `Π = A*u`, Continuity `u = Π/A` / `A*u = σταθ`,
  //   Jet Impact Force `F = ρ*A*u^2`, Viscosity `F_ΤΡ = η*A*u/l`,
  //   Horizontal Bernoulli Pipe `P = P_0 - 1/2 ρ u^2` (`P - u`), Torricelli `u = √(2g(H-y))`:
  if (/^(?:P|p|P_?υδ|Dp|Δp)=[ρd]\*?g\*?h$|^P-h$/i.test(compact)) {
    const ySym = /^P_?υδ/i.test(compact) ? 'P_υδ' : /^D|^Δ/i.test(compact) ? 'Δp' : 'P';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: ySym,
      xAxisLabel: 'h',
      curveKind: 'line-origin',
      kindLabel: `Υδροστατική Πίεση ${ySym}(h) = ρ·g·h`,
    });
  }
  if (/^(?:P|p|P_?ολ)=(?:P_?(?:atm|εξ|0)|p_?(?:atm|εξ|0))\+[ρd]\*?g\*?h$/i.test(compact)) {
    const initSym = /atm/i.test(compact) ? 'P_atm' : /εξ/i.test(compact) ? 'p_εξ' : 'P_0';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'P',
      xAxisLabel: 'h',
      curveKind: 'line-offset-up',
      yInitLabel: initSym,
      kindLabel: `Ολική Πίεση Ρευστού P(h) = ${initSym} + ρ·g·h`,
    });
  }
  if (/^(?:F_?[AΑ]|A)=[ρd](?:_?υγρ)?\*?g\*?V(?:_?βυθ)?$|^(?:F_?[AΑ]|A_?αν)-V$/i.test(compact)) {
    const ySym = /^A$/i.test(compact.split('=')[0]) ? 'A' : 'F_A';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: ySym,
      xAxisLabel: 'V_βυθ',
      curveKind: 'line-origin',
      kindLabel: `Άνωση Αρχιμήδη ${ySym}(V_βυθ) = ρ_υγρ·g·V_βυθ`,
    });
  }
  if (/^F_?2=\(?[AS]_?2\/[AS]_?1\)?\*?F_?1$|^F_?2-F_?1$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'F_2',
      xAxisLabel: 'F_1',
      curveKind: 'line-origin',
      kindLabel: 'Αρχή του Pascal (Υδραυλικό Πιεστήριο) F_2(F_1) = (A_2/A_1)·F_1',
    });
  }
  if (/^(?:V|DV|ΔV)=Π\*?(?:t|Dt|Δt)$|^(?:V|ΔV)-t$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'ΔV',
      xAxisLabel: 't',
      curveKind: 'line-origin',
      kindLabel: 'Όγκος Ρευστού - Χρόνος ΔV(t) = Π·t',
    });
  }
  if (/^[uvυ]=Π\/A$|^A\*?[uvυ]=(?:Π|σταθ\.?|const)$|^Π=A\*?[uvυ]$/i.test(compact)) {
    if (/^Π=A\*?[uvυ]$/i.test(compact)) {
      return buildFirstQuadrantPhysicsDiagram({
        yAxisLabel: 'Π',
        xAxisLabel: 'u',
        curveKind: 'line-origin',
        kindLabel: 'Παροχή Ρευστού Π(u) = A·u',
      });
    }
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'u',
      xAxisLabel: 'A',
      curveKind: 'hyperbola',
      topRightNote: 'Π = A·u = σταθ.',
      kindLabel: 'Εξίσωση Συνέχειας Ρευστού u(A) = Π/A',
    });
  }
  if (/^F=[ρd]\*?[AS]\*?[uvυ]\^2$|^F-[uvυ]\(ρευστ[οό]\)$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'F',
      xAxisLabel: 'u',
      curveKind: 'parabola-up',
      kindLabel: 'Δύναμη Πρόσκρουσης Φλέβας Ρευστού F(u) = ρ·A·u²',
    });
  }
  if (/^F_?(?:ΤΡ|τρ|ΤΡΙΒΩΝ|ιξ)=[ηn]\*?[AS]\*?[uvυ]\/[lyd]$|^F_?(?:ΤΡ|τρ)-[uvυ]$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'F_ΤΡ',
      xAxisLabel: 'u',
      curveKind: 'line-origin',
      kindLabel: 'Δύναμη Εσωτερικής Τριβής (Ιξώδες) F_ΤΡ(u) = η·A·u/l',
    });
  }
  if (/^F_?(?:ΤΡ|τρ)-[ly]$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'F_ΤΡ',
      xAxisLabel: 'l',
      curveKind: 'hyperbola',
      kindLabel: 'Δύναμη Εσωτερικής Τριβής (Ιξώδες) F_ΤΡ(l) = η·A·u/l',
    });
  }
  if (
    /^(?:P|p)=(?:P_?[01]|p_?[01])-(?:(?:\(?1\/2\)?|0\.5)\*?[ρd]\*?[uvυ]\^2|[ρd]\*?[uvυ]\^2\/2)$/i.test(compact) ||
    /^(?:P|p)-[uvυ]\(Bernoulli\)$/i.test(compact) ||
    /^P-[uvυ]$/i.test(compact)
  ) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'P',
      xAxisLabel: 'u',
      curveKind: 'parabola-offset-down',
      yInitLabel: 'P_0',
      xEndLabel: 'u_max',
      kindLabel: 'Εξίσωση Bernoulli Οριζόντιου Σωλήνα P(u) = P_0 - ½ρ·u²',
    });
  }
  if (/^[uvυ](?:_?εκρ)?=(?:SQRT|sqrt|√)\(2\*?g\*?\(H-[yh]\)\)$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'u',
      xAxisLabel: 'h',
      curveKind: 'sqrt',
      kindLabel: 'Θεώρημα Torricelli (Ταχύτητα Εκροής) u(h) = √(2g·h)',
    });
  }

  // 8E. Electricity, Magnetism, Induction, AC/RLC/LC, Optics, Gravitation, Quantum & Nuclear Physics:
  // - Electric Current & Charge (`q = I*t`, `I = q/t`):
  if (/^q=I\*?t$|^q-t$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'q',
      xAxisLabel: 't',
      curveKind: 'line-origin',
      kindLabel: 'Ηλεκτρικό Φορτίο q(t) = I·t',
    });
  }
  // - Ohm's Law: `I = V/R`, `V = I*R`, `I - V`, `V - I`, `I - R`
  if (/^I=V\/R$|^I-V$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'I',
      xAxisLabel: 'V',
      curveKind: 'line-origin',
      kindLabel: 'Νόμος του Ohm I(V)',
    });
  }
  if (/^V=I\*?R$|^R\*?I=V$|^V-I$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'V',
      xAxisLabel: 'I',
      curveKind: 'line-origin',
      kindLabel: 'Νόμος του Ohm V(I)',
    });
  }
  if (/^I-R$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'I',
      xAxisLabel: 'R',
      curveKind: 'hyperbola',
      kindLabel: 'Ένταση Ρεύματος - Αντίσταση I(R)',
    });
  }
  // - Conductor Resistance vs Length, Cross-Sectional Area, Radius & Temperature (`R = ρ*l/S`, `R = R_0(1 + α*θ)`):
  if (/^R=[ρp]\*?[lL]\/[SA]$|^R-[lL]$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'R',
      xAxisLabel: 'l',
      curveKind: 'line-origin',
      kindLabel: 'Αντίσταση Αγωγού - Μήκος R(l) = ρ·l/S',
    });
  }
  if (/^R-[SA]$/i.test(compact)) {
    const xSym = /A$/i.test(compact) ? 'A' : 'S';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'R',
      xAxisLabel: xSym,
      curveKind: 'hyperbola',
      kindLabel: `Αντίσταση Αγωγού - Διατομή R(${xSym}) = ρ·l/${xSym}`,
    });
  }
  if (/^R=[ρp]\*?[lL]\/\(?\s*π\*?[rd]\^2\s*\)?$/i.test(compact)) {
    const xSym = /d\^2/i.test(compact) ? 'd' : 'r';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'R',
      xAxisLabel: xSym,
      curveKind: 'inverse-square',
      kindLabel: `Αντίσταση Αγωγού - Ακτίνα Διατομής R(${xSym}) ∝ 1/${xSym}²`,
    });
  }
  if (
    /^(R|ρ)=(?:R_?0|ρ_?0)\*?\(1\+[aα]\*?(?:D?θ|Δ?θ|T)\)$/i.test(compact) ||
    /^(R|ρ)-(?:θ|T)$/i.test(compact)
  ) {
    const isRho = /^ρ/i.test(compact);
    const ySym = isRho ? 'ρ' : 'R';
    const xSym = /T\)?$/i.test(compact) ? 'T' : 'θ';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: ySym,
      xAxisLabel: xSym,
      curveKind: 'line-offset-up',
      yInitLabel: isRho ? 'ρ_0' : 'R_0',
      kindLabel: `Εξάρτηση ${isRho ? 'Ειδικής Αντίστασης ρ' : 'Αντίστασης R'}(${xSym}) = ${isRho ? 'ρ_0' : 'R_0'}(1 + α·${xSym})`,
    });
  }
  // - Closed Circuit (Νόμος Ohm κλειστού κυκλώματος):
  //   `I = E/(R+r)`, `V_π = E - I*r`, `V_π = E*R/(R+r)`, `P_εξ = E*I - I^2*r`
  if (/^I=(?:E|ε)\/\(R\+r\)$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'I',
      xAxisLabel: 'R',
      curveKind: 'closed-circuit-i-r',
      yInitLabel: 'I_βρ',
      kindLabel: 'Νόμος Ohm Κλειστού Κυκλώματος I(R) = E/(R + r)',
    });
  }
  if (/^(?:V_?[πp]|U|V)=(?:E|ε)-I\*?r$|^V_?[πp]-I$/i.test(compact)) {
    const ySym = /^V_?[πp]/i.test(compact) ? 'V_π' : /^U/i.test(compact) ? 'U' : 'V';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: ySym,
      xAxisLabel: 'I',
      curveKind: 'line-offset-down',
      yInitLabel: 'E',
      xEndLabel: 'I_βρ',
      kindLabel: `Πολική Τάση ${ySym}(I) = E - I·r`,
    });
  }
  if (/^V_?[πp]=(?:E|ε)\*?R\/\(R\+r\)$|^V_?[πp]-R$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'V_π',
      xAxisLabel: 'R',
      curveKind: 'closed-circuit-v-r',
      yInitLabel: 'E',
      kindLabel: 'Πολική Τάση - Εξωτερική Αντίσταση V_π(R) = E·R/(R + r)',
    });
  }
  if (
    /^P(?:_?(?:εξ|R))?=(?:E|ε)\*?I-I\^2\*?r$/i.test(compact) ||
    /^P_?(?:εξ|R)-I$/i.test(compact)
  ) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'P_εξ',
      xAxisLabel: 'I',
      curveKind: 'projectile-arch',
      yInitLabel: 'P_max',
      xEndLabel: 'I_βρ',
      kindLabel: 'Ισχύς Εξωτερικού Κυκλώματος P_εξ(I) = E·I - I²·r',
    });
  }
  // - Joule Power / Energy & Capacitors (`Q = C*V`, `C = ε_0*S/d`, `U = 1/2 C V^2`, `U = Q^2/(2C)`, `U = 1/2 L I^2`):
  if (/^P=I\^2\*?R$|^P=R\*?I\^2$|^P-I$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'P',
      xAxisLabel: 'I',
      curveKind: 'parabola-up',
      kindLabel: 'Ηλεκτρική Ισχύς Joule P(I) = I²·R',
    });
  }
  if (/^P=V\^2\/R$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'P',
      xAxisLabel: 'V',
      curveKind: 'parabola-up',
      kindLabel: 'Ηλεκτρική Ισχύς P(V) = V²/R',
    });
  }
  if (/^P=V\*?I$|^P=I\*?V$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'P',
      xAxisLabel: 'I',
      curveKind: 'line-origin',
      kindLabel: 'Ηλεκτρική Ισχύς P(I) = V·I',
    });
  }
  if (/^(?:Q|W|E)=I\^2\*?R\*?t$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'Q',
      xAxisLabel: 't',
      curveKind: 'line-origin',
      kindLabel: 'Νόμος του Joule Q(t) = I²·R·t',
    });
  }
  if (/^[Qq]=C\*?V$|^C=[Qq]\/V$|^[Qq]-V$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'Q',
      xAxisLabel: 'V',
      curveKind: 'line-origin',
      kindLabel: 'Φορτίο Πυκνωτή Q(V) = C·V',
    });
  }
  if (/^C=ε_?0\*?(?:ε\*?)?([SA])\/([dl])$|^C-([SA])$/i.test(compact)) {
    const xSym = /A/i.test(compact) ? 'A' : 'S';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'C',
      xAxisLabel: xSym,
      curveKind: 'line-origin',
      kindLabel: `Χωρητικότητα Επίπεδου Πυκνωτή C(${xSym}) = ε_0·${xSym}/d`,
    });
  }
  if (/^C-([dl])$/i.test(compact)) {
    const xSym = /l$/i.test(compact) ? 'l' : 'd';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'C',
      xAxisLabel: xSym,
      curveKind: 'hyperbola',
      kindLabel: `Χωρητικότητα Επίπεδου Πυκνωτή C(${xSym}) = ε_0·S/${xSym}`,
    });
  }
  if (
    /^(?:U|U_?E|E)=(?:(?:\(?1\/2\)?|0\.5)\*?C\*?V\^2|C\*?V\^2\/2)$/i.test(compact) ||
    /^U_?E?-V$/i.test(compact)
  ) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'U',
      xAxisLabel: 'V',
      curveKind: 'parabola-up',
      kindLabel: 'Ενέργεια Πυκνωτή U(V) = ½C·V²',
    });
  }
  if (
    /^(?:U|U_?E|E)=[Qq]\^2\/\(?\s*2\*?C\s*\)?$/i.test(compact) ||
    /^U_?E?-[Qq]$/i.test(compact)
  ) {
    const xSym = /q/i.test(compact) && !/Q/.test(compact) ? 'q' : 'Q';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'U_E',
      xAxisLabel: xSym,
      curveKind: 'parabola-up',
      kindLabel: `Ηλεκτρική Ενέργεια Πυκνωτή U_E(${xSym}) = ${xSym}²/(2C)`,
    });
  }
  if (
    /^(?:U|U_?B|U_?L|E|E_?B)=(?:(?:\(?1\/2\)?|0\.5)\*?L\*?[Ii]\^2|L\*?[Ii]\^2\/2)$/i.test(compact) ||
    /^U_?[BL]-[Ii]$/i.test(compact)
  ) {
    const xSym = /i$/i.test(compact) && !/I/.test(compact) ? 'i' : 'I';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'U_B',
      xAxisLabel: xSym,
      curveKind: 'parabola-up',
      kindLabel: `Μαγνητική Ενέργεια Πηνίου U_B(${xSym}) = ½L·${xSym}²`,
    });
  }
  // - Capacitor Charging / RL Current Growth / Discharging Nuclei `N_δ = N_0(1 - e^(-λt))`:
  if (
    /^(Q|q|V_?C|I|N_?[δd])(?:\(t\))?=([Qq]_?0|E|I_?max|I_?0|N_?0)\*?\(1-e\^\(?-[a-zA-Zα-ωΑ-Ω0-9.*/_+]+\)?\)$/i.test(
      compact
    ) ||
    /^N_?[δd]-t$/i.test(compact)
  ) {
    const rawL = compact.includes('=') ? compact.split('=')[0].replace(/\(t\)/i, '') : 'N_δ';
    const initSym = /^N/i.test(rawL) ? 'N_0' : /^I/i.test(rawL) ? 'I_max' : /^V/i.test(rawL) ? 'E' : 'Q_0';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: rawL,
      xAxisLabel: 't',
      curveKind: 'exp-growth-asymptote',
      yInitLabel: initSym,
      kindLabel: /^N/i.test(rawL) ? 'Διασπασθέντες Πυρήνες N_δ(t) = N_0(1 - e^(-λt))' : `Εκθετική Αύξηση ${rawL}(t)`,
    });
  }
  // - Electric Field, Potential & Uniform Field (`F = q*E`, `V = E*d`):
  if (/^F=[qQ]\*?E$|^F-E$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'F',
      xAxisLabel: 'E',
      curveKind: 'line-origin',
      kindLabel: 'Ηλεκτρική Δύναμη F(E) = q·E',
    });
  }
  if (/^V=E\*?d$|^E=V\/d$|^V-d$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'V',
      xAxisLabel: 'd',
      curveKind: 'line-origin',
      kindLabel: 'Δυναμικό Ομογενούς Ηλεκτρικού Πεδίου V(d) = E·d',
    });
  }
  // - Laplace, Lorentz, Cyclotron & Electromagnetic Induction (`F_L = B*I*l`, `F_L = q*u*B`, `R = m*u/(q*B)`, `E_επ = B*u*l`, `E_επ = 1/2 B ω l^2`):
  if (/^(?:F|F_?L)=B\*?I\*?l(?:\*?(?:ημ|sin)\(?[φθ]\)?)?$|^F_?L-I$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'F_L',
      xAxisLabel: 'I',
      curveKind: 'line-origin',
      kindLabel: 'Δύναμη Laplace F_L(I) = B·I·l',
    });
  }
  if (/^(?:F|F_?L)=[qQ]\*?[uvυ]\*?B(?:\*?(?:ημ|sin)\(?[φθ]\)?)?$|^F_?L-[uvυ]$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'F_L',
      xAxisLabel: 'u',
      curveKind: 'line-origin',
      kindLabel: 'Δύναμη Lorentz F_L(u) = |q|·u·B',
    });
  }
  if (
    /^[Rr]=[mμ]\*?[uvυ]\/\(?(?:q\*?B|B\*?q)\)?$/i.test(compact) ||
    /^[Rr]-[uvυ]$/i.test(compact)
  ) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'R',
      xAxisLabel: 'u',
      curveKind: 'line-origin',
      kindLabel: 'Ακτίνα Κυκλικής Τροχιάς Φορτίου R(u) = m·u/(q·B)',
    });
  }
  if (/^[Rr]-B$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'R',
      xAxisLabel: 'B',
      curveKind: 'hyperbola',
      kindLabel: 'Ακτίνα Κυκλικής Τροχιάς Φορτίου R(B) = m·u/(q·B)',
    });
  }
  if (/^T=2\*?π\*?[mμ]\/\(?(?:q\*?B|B\*?q)\)?$|^T-B$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'T',
      xAxisLabel: 'B',
      curveKind: 'hyperbola',
      kindLabel: 'Περίοδος Κυκλικής Κίνησης Φορτίου T(B) = 2πm/(q·B)',
    });
  }
  if (
    /^(?:E_?επ|ε_?επ)=B\*?[uvυ]\*?l$|^E_?επ-[uvυ]$/i.test(compact) ||
    /^I_?επ=B\*?[uvυ]\*?l\/R$|^I_?επ-[uvυ]$/i.test(compact)
  ) {
    const isCurrent = /^I/i.test(compact);
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: isCurrent ? 'I_επ' : 'E_επ',
      xAxisLabel: 'u',
      curveKind: 'line-origin',
      kindLabel: isCurrent ? 'Επαγωγικό Ρεύμα I_επ(u) = B·u·l/R' : 'Επαγωγική ΗΕΔ Κινούμενου Αγωγού E_επ(u) = B·u·l',
    });
  }
  if (/^(?:E_?επ|ε_?επ)=(?:(?:\(?1\/2\)?|0\.5)\*?B\*?ω\*?l\^2|B\*?ω\*?l\^2\/2)$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'E_επ',
      xAxisLabel: 'ω',
      curveKind: 'line-origin',
      kindLabel: 'Επαγωγική ΗΕΔ Περιστρεφόμενης Ράβδου E_επ(ω) = ½B·ω·l²',
    });
  }
  if (/^(?:E_?επ|ε_?επ)-l$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'E_επ',
      xAxisLabel: 'l',
      curveKind: 'parabola-up',
      kindLabel: 'Επαγωγική ΗΕΔ Περιστρεφόμενης Ράβδου E_επ(l) = ½B·ω·l²',
    });
  }
  // - Neumann's Law (Επαγωγικό Φορτίο `q_επ = N * |ΔΦ| / R`):
  if (/^[Qq]_?επ=(?:N\*?)?(?:DΦ|ΔΦ|\|ΔΦ\|)\/R$|^[Qq]_?επ-(?:DΦ|ΔΦ)$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'q_επ',
      xAxisLabel: 'ΔΦ',
      curveKind: 'line-origin',
      kindLabel: 'Νόμος του Neumann (Επαγωγικό Φορτίο) q_επ(ΔΦ) = N·|ΔΦ|/R',
    });
  }
  if (/^[Qq]_?επ-R$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'q_επ',
      xAxisLabel: 'R',
      curveKind: 'hyperbola',
      kindLabel: 'Επαγωγικό Φορτίο - Αντίσταση q_επ(R) = N·|ΔΦ|/R',
    });
  }
  if (/^[Qq]_?επ-(?:Dt|Δt)$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'q_επ',
      xAxisLabel: 'Δt',
      curveKind: 'horizontal',
      yInitLabel: 'N·ΔΦ/R',
      topRightNote: 'Ανεξάρτητο του Δt',
      kindLabel: 'Επαγωγικό Φορτίο - Χρόνος Μεταβολής q_επ(Δt) = σταθ.',
    });
  }
  // - Solenoid Self-Inductance (`L = μ*μ_0*A*N^2/l`):
  if (/^L=(?:[μm]\*?)?[μm]_?0\*?[AS]\*?N\^2\/l$|^L-N$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'L',
      xAxisLabel: 'N',
      curveKind: 'parabola-up',
      kindLabel: 'Συντελεστής Αυτεπαγωγής Σωληνοειδούς L(N) = μ_0·A·N²/l',
    });
  }
  if (/^L-l$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'L',
      xAxisLabel: 'l',
      curveKind: 'hyperbola',
      kindLabel: 'Συντελεστής Αυτεπαγωγής Σωληνοειδούς L(l) = μ_0·A·N²/l',
    });
  }
  // - AC Impedances (`Z_C = 1/(C*ω)`, `Z_L = L*ω`, `Z = √(R^2 + (Lω - 1/(Cω))^2)`), RLC Resonance (`I - ω`, `I - f`), LC Period (`T = 2π√(LC)`):
  if (
    /^Z=(?:SQRT|sqrt|√)\(R\^2\+\(L\*?ω-1\/\(?\s*C\*?ω\s*\)?\)\^2\)$/i.test(compact) ||
    /^Z-[ωf]$/i.test(compact)
  ) {
    const xSym = /f$/i.test(compact) ? 'f' : 'ω';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'Z',
      xAxisLabel: xSym,
      curveKind: 'rlc-impedance',
      xEndLabel: xSym === 'f' ? 'f_0' : 'ω_0',
      kindLabel: `Ολική Εμπέδηση Κυκλώματος RLC Z(${xSym}) = √(R² + (Lω - 1/(Cω))²)`,
    });
  }
  if (
    /^(?:Z_?C|X_?C)=1\/\(?(?:C\*?ω|ω\*?C|2\*?π\*?f\*?C)\)?$/i.test(compact) ||
    /^(?:Z_?C|X_?C)-[ωf]$/i.test(compact)
  ) {
    const ySym = /^X/i.test(compact) ? 'X_C' : 'Z_C';
    const xSym = /f$/i.test(compact) ? 'f' : 'ω';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: ySym,
      xAxisLabel: xSym,
      curveKind: 'hyperbola',
      kindLabel: `Χωρητική Εμπέδηση Πυκνωτή ${ySym}(${xSym}) = 1/(C·ω)`,
    });
  }
  if (
    /^(?:Z_?L|X_?L)=L\*?ω$|^(?:Z_?L|X_?L)=2\*?π\*?f\*?L$/i.test(compact) ||
    /^(?:Z_?L|X_?L)-[ωf]$/i.test(compact)
  ) {
    const ySym = /^X/i.test(compact) ? 'X_L' : 'Z_L';
    const xSym = /f$/i.test(compact) ? 'f' : 'ω';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: ySym,
      xAxisLabel: xSym,
      curveKind: 'line-origin',
      kindLabel: `Επαγωγική Εμπέδηση Πηνίου ${ySym}(${xSym}) = L·ω`,
    });
  }
  if (/^(?:I|I_?εν)-[ωf]$|^συντονισμ[οό]ςRLC$/i.test(compact)) {
    const xSym = /ω/i.test(compact) ? 'ω' : 'f';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'I_εν',
      xAxisLabel: xSym,
      curveKind: 'resonance-peak',
      xEndLabel: xSym === 'ω' ? 'ω_0' : 'f_0',
      kindLabel: `Καμπύλη Συντονισμού Κυκλώματος RLC I_εν(${xSym})`,
    });
  }
  if (/^T=2\*?π\*?(?:SQRT|sqrt|√)\(L\*?C\)$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'T',
      xAxisLabel: 'C',
      curveKind: 'sqrt',
      kindLabel: 'Περίοδος Ηλεκτρικής Ταλάντωσης LC T(C) = 2π√(L·C)',
    });
  }
  // - Coulomb / Universal Gravitation / Electric & Gravitational Field (`1/r^2`):
  //   `F = k q_1 q_2 / r^2`, `F = k Q q / r^2`, `F = G m_1 m_2 / r^2`, `F = G M m / r^2`, `E = k Q / r^2`, `g = G M / r^2`, `E - r`, `g - r`, `F_C - r`
  if (
    /^(?:F|F_?C|E|g)=(?:[kκG](?:_?(?:ηλ|e))?\*?[a-zA-Z0-9_*]+\/r\^2)$/i.test(compact) ||
    /^(?:E|g|F_?C)-r$/i.test(compact)
  ) {
    const ySym = /^E/i.test(compact) ? 'E' : /^g/i.test(compact) ? 'g' : 'F';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: ySym,
      xAxisLabel: 'r',
      curveKind: 'inverse-square',
      kindLabel:
        ySym === 'E'
          ? 'Ένταση Ηλεκτρικού Πεδίου Σημειακού Φορτίου E(r) = k·Q/r²'
          : ySym === 'g'
          ? 'Ένταση Βαρυτικού Πεδίου g(r) = G·M/r²'
          : 'Νόμος Coulomb / Παγκόσμιας Έλξης F(r) ∝ 1/r²',
    });
  }
  // - Satellite & Escape Velocity (`u_δορ = sqrt(G*M/r)`, `u_δ = sqrt(2*G*M/r)`):
  if (
    /^[uvυ](?:_?(?:δορ|δ))?=(?:SQRT|sqrt|√)\((?:2\*?)?G\*?M\/[rR]\)$/i.test(compact) ||
    /^[uvυ]_?(?:δορ|δ)-[rR]$/i.test(compact)
  ) {
    const isEsc = /_?δ(?!ορ)/i.test(compact) || /2\*?G/i.test(compact);
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: isEsc ? 'u_δ' : 'u_δορ',
      xAxisLabel: 'r',
      curveKind: 'inv-sqrt',
      kindLabel: isEsc ? 'Ταχύτητα Διαφυγής u_δ(r) = √(2GM/r)' : 'Ταχύτητα Δορυφόρου u_δορ(r) = √(GM/r)',
    });
  }
  // - Gravitational Potential / Bohr Energy in 4th Quadrant (`V = -G*M/r`, `U = -G*M*m/r`, `E_n = -E_1/n^2`):
  if (
    /^(?:V|U)=-G\*?M(?:\*?[mμ])?\/[rR]$/i.test(compact) ||
    /^E_?n=-(?:E_?[10]|13\.6)\/n\^2$/i.test(compact) ||
    /^E_?n-n$/i.test(compact)
  ) {
    const isBohr = /^E_?n/i.test(compact);
    const ySym = isBohr ? 'E_n' : /^U/i.test(compact) ? 'U' : 'V';
    const xSym = isBohr ? 'n' : 'r';
    const axisLeftX = centerX - halfW * 0.70;
    const axisRightX = centerX + halfW * 0.90;
    const axisZeroY = centerY - halfH * 0.56;
    const axisBotY = centerY + halfH * 0.86;
    const plotW = axisRightX - axisLeftX - 20;
    const plotH = axisBotY - axisZeroY - 20;

    strokes.push(
      {
        id: `st-${nowId}-axy`,
        tool: 'pen',
        color: axisColor,
        width: 2.5,
        opacity: 1,
        arrowEnd: true,
        points: [
          { x: axisLeftX, y: axisBotY },
          { x: axisLeftX, y: axisZeroY - 18 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-axis-y',
      },
      {
        id: `st-${nowId}-axx`,
        tool: 'pen',
        color: axisColor,
        width: 2.5,
        opacity: 1,
        arrowEnd: true,
        points: [
          { x: axisLeftX - 16, y: axisZeroY },
          { x: axisRightX, y: axisZeroY },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-axis-x',
      }
    );

    const pts4Q: { x: number; y: number; pressure: number }[] = [];
    const uMin = isBohr ? 0.34 : 0.24;
    const kC = isBohr ? 0.14 : 0.21;
    const expP = isBohr ? 2 : 1;
    for (let i = 0; i <= 72; i++) {
      const u = uMin + (1 - uMin) * (i / 72);
      const v = kC / Math.pow(u, expP);
      if (v > 0.96) continue;
      pts4Q.push({
        x: axisLeftX + u * plotW,
        y: axisZeroY + v * plotH,
        pressure: 0.7,
      });
    }
    strokes.push({
      id: `st-${nowId}-crv-4q`,
      tool: 'pen',
      color: curveColor,
      width: 2.8,
      opacity: 1,
      points: pts4Q,
      layerId,
      groupId,
      isShape: false,
    });
    texts.push(
      createMathGraphLabelText(ySym, axisLeftX + 8, axisBotY - 10, 'left', 18, axisColor, layerId, groupId, `${nowId}-ly`),
      createMathGraphLabelText(xSym, axisRightX + 7, axisZeroY + 2, 'left', 18, axisColor, layerId, groupId, `${nowId}-lx`),
      createMathGraphLabelText('0', axisLeftX - 8, axisZeroY - 6, 'right', 14, axisColor, layerId, groupId, `${nowId}-l0`)
    );
    return {
      strokes,
      texts,
      groupId,
      kindLabel: isBohr ? 'Ενέργεια Τροχιάς Bohr E_n(n) = -E_1/n²' : `Βαρυτικό Δυναμικό / Ενέργεια ${ySym}(r) = -G·M/r`,
    };
  }
  // - Electric Potential `V = k Q / r`, Electric PE `U = k q_1 q_2 / r`, Magnetic Field `B = k_μ 2I / r` (straight/circular wire), Solenoid `B = μ_0 n I`, Wavelength `λ = u / f`, Period `T = 1 / f`:
  if (
    /^(?:V|U)=[kκ](?:_?(?:ηλ|e))?\*?[a-zA-Z0-9_*]+\/r$/i.test(compact) ||
    /^(?:V|U)-r$/i.test(compact)
  ) {
    const isU = /^U/i.test(compact);
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: isU ? 'U' : 'V',
      xAxisLabel: 'r',
      curveKind: 'hyperbola',
      kindLabel: isU ? 'Ηλεκτρική Δυναμική Ενέργεια U(r) = k·q_1·q_2/r' : 'Ηλεκτρικό Δυναμικό V(r) = k·Q/r',
    });
  }
  if (
    /^B=(?:[kκ](?:_?[μm]|_?μαγ)?\*?2(?:\*?π)?(?:\*?N)?\*?I\/r|[μm]_?0\*?I\/\(?\s*2(?:\*?π)?\*?r\s*\)?|[μm]_?0\/\(?\s*4\*?π\s*\)?\*?2(?:\*?π)?\*?I\/r)$/i.test(
      compact
    ) ||
    /^B-r$/i.test(compact) ||
    /^F=[kκ](?:_?[μm])?\*?2\*?I_?1\*?I_?2(?:\*?l)?\/r$/i.test(compact) ||
    /^F-r$/i.test(compact)
  ) {
    const isForce = /^F/i.test(compact);
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: isForce ? 'F' : 'B',
      xAxisLabel: 'r',
      curveKind: 'hyperbola',
      kindLabel: isForce
        ? 'Δύναμη Μεταξύ Παράλληλων Αγωγών F(r) = k_μ·2I_1·I_2·l/r'
        : 'Μαγνητικό Πεδίο Ρευματοφόρου Αγωγού B(r) = k_μ·2I/r',
    });
  }
  if (
    /^B=(?:[μm]\*?)?[μm]_?0\*?(?:n|N\/l)\*?I$/i.test(compact) ||
    /^B=[kκ](?:_?[μm])?\*?4\*?π\*?(?:n|N\/l)\*?I$/i.test(compact) ||
    /^B-I$/i.test(compact) ||
    /^B-n$/i.test(compact)
  ) {
    const xSym = /-n$/i.test(compact) ? 'n' : 'I';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'B',
      xAxisLabel: xSym,
      curveKind: 'line-origin',
      kindLabel: `Μαγνητικό Πεδίο B(${xSym}) ∝ ${xSym}`,
    });
  }
  if (/^λ=[uvυc]\/f$|^[uvυc]=λ\*?f$|^λ-f$|^f-λ$/i.test(compact)) {
    const isFL = /^f-λ$/i.test(compact);
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: isFL ? 'f' : 'λ',
      xAxisLabel: isFL ? 'λ' : 'f',
      curveKind: 'hyperbola',
      kindLabel: 'Θεμελιώδης Εξίσωση Κυματικής λ(f) = u/f',
    });
  }
  if (/^T=1\/f$|^f=1\/T$|^T-f$|^f-T$/i.test(compact)) {
    const isTF = /^T/i.test(compact);
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: isTF ? 'T' : 'f',
      xAxisLabel: isTF ? 'f' : 'T',
      curveKind: 'hyperbola',
      kindLabel: isTF ? 'Περίοδος - Συχνότητα T(f) = 1/f' : 'Συχνότητα - Περίοδος f(T) = 1/T',
    });
  }
  // - Optics & Dispersion (`n = c/u`, `n - λ`, `n = A + B/λ^2`):
  if (/^n=c(?:_?0)?\/[uvυc]$|^n-[uvυ]$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'n',
      xAxisLabel: 'u',
      curveKind: 'hyperbola',
      kindLabel: 'Δείκτης Διάθλασης n(u) = c_0/u',
    });
  }
  if (/^n(?:\(λ\))?=A\+B\/λ\^2$|^n-λ$|^διασκεδασμ[οό]ς$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'n',
      xAxisLabel: 'λ',
      curveKind: 'optical-dispersion',
      kindLabel: 'Καμπύλη Διασκεδασμού Φωτός n(λ)',
    });
  }
  // - Photoelectric Effect & Stopping Potential (Εξίσωση Einstein `K_max = h*f - φ`, `K_max = h*f - W_εξ`,
  //   Δυναμικό Αποκοπής `e*V_0 = h*f - φ`, `V_0 = (h/e)*f - W_εξ/e`, `V_απ = (h/e)*f - φ/e`, `V_0 - f`, `V_απ - f`, `K_max - f`):
  if (
    /^(?:K(?:_?max)?|E_?k(?:,?max)?|e\*?V_?(?:0|απ|ap))=h\*?(?:[fνu]-(?:φ|Φ|φ_?0|W_?εξ|W_?0|W|b)|\(f-f_?0\))$/i.test(
      compact
    ) ||
    /^V_?(?:0|απ|ap)=(?:h\/e\*?[fνu]-(?:φ|Φ|W_?εξ|W_?0|W)\/e|h\/e\*?\(f-f_?0\)|h\*?[fνu]\/e-(?:φ|Φ|W_?εξ|W_?0|W)\/e)$/i.test(
      compact
    ) ||
    /^(?:K_?max|V_?(?:0|απ|ap))-f$/i.test(compact) ||
    /^δυναμικ[οό]αποκοπ[ηή]ς$/i.test(compact)
  ) {
    const isStoppingPotential =
      /^V_?(?:0|απ|ap)/i.test(compact) ||
      /^e\*?V_?(?:0|απ|ap)/i.test(compact) ||
      /^δυναμικ[οό]αποκοπ[ηή]ς$/i.test(compact);
    const yAxisTitle = isStoppingPotential ? (/απ|ap/i.test(compact) ? 'V_απ' : 'V_0') : 'K_max';
    const hasW = /W/i.test(compact);
    const negInterceptLabel = isStoppingPotential
      ? hasW
        ? '-W_εξ/e'
        : '-φ/e'
      : hasW
      ? '-W_εξ'
      : '-φ';

    const axisLeftX = centerX - halfW * 0.68;
    const axisRightX = centerX + halfW * 0.90;
    const axisZeroY = centerY + halfH * 0.16;
    const axisTopY = centerY - halfH * 0.86;
    const axisBotY = centerY + halfH * 0.86;
    const yWorkFn = centerY + halfH * 0.68; // -W_εξ (-φ) or -W_εξ/e on negative vertical axis
    const xF0 = axisLeftX + (axisRightX - axisLeftX) * 0.36; // threshold frequency f_0
    const xEnd = axisLeftX + (axisRightX - axisLeftX) * 0.86;
    const slope = (axisZeroY - yWorkFn) / (xF0 - axisLeftX);
    const yEnd = axisZeroY + slope * (xEnd - xF0);

    strokes.push(
      {
        id: `st-${nowId}-axy`,
        tool: 'pen',
        color: axisColor,
        width: 2.5,
        opacity: 1,
        arrowEnd: true,
        points: [
          { x: axisLeftX, y: axisBotY, pressure: 0.7 },
          { x: axisLeftX, y: axisTopY, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-axis-y',
      },
      {
        id: `st-${nowId}-axx`,
        tool: 'pen',
        color: axisColor,
        width: 2.5,
        opacity: 1,
        arrowEnd: true,
        points: [
          { x: axisLeftX - 16, y: axisZeroY, pressure: 0.7 },
          { x: axisRightX, y: axisZeroY, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-axis-x',
      },
      {
        id: `st-${nowId}-photo-dash`,
        tool: 'pen',
        color: blueGuide,
        width: 2.2,
        opacity: 0.95,
        lineStyle: 'dashed',
        points: [
          { x: axisLeftX, y: yWorkFn, pressure: 0.7 },
          { x: xF0, y: axisZeroY, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'line',
      },
      {
        id: `st-${nowId}-crv-fn0-photo-solid`,
        tool: 'pen',
        color: curveColor,
        width: 2.9,
        opacity: 1,
        points: [
          { x: xF0, y: axisZeroY, pressure: 0.7 },
          { x: xEnd, y: yEnd, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'line',
      }
    );
    addRulerTick(axisLeftX - 4.5, yWorkFn, axisLeftX + 4.5, yWorkFn, 'ytick-w');
    addRulerTick(xF0, axisZeroY - 4.5, xF0, axisZeroY + 4.5, 'xtick-f0');
    texts.push(
      createMathGraphLabelText(yAxisTitle, axisLeftX + 8, axisTopY + 6, 'left', 18, axisColor, layerId, groupId, `${nowId}-ly`),
      createMathGraphLabelText('f', axisRightX + 7, axisZeroY + 2, 'left', 18, axisColor, layerId, groupId, `${nowId}-lx`),
      createMathGraphLabelText('0', axisLeftX - 8, axisZeroY + 13, 'right', 14, axisColor, layerId, groupId, `${nowId}-l0`),
      createMathGraphLabelText(negInterceptLabel, axisLeftX - 7, yWorkFn, 'right', 15, axisColor, layerId, groupId, `${nowId}-lw`),
      createMathGraphLabelText('f_0', xF0, axisZeroY + 16, 'center', 15, axisColor, layerId, groupId, `${nowId}-lf0`)
    );
    return {
      strokes,
      texts,
      groupId,
      kindLabel: isStoppingPotential
        ? `Δυναμικό Αποκοπής ${yAxisTitle}(f) = (h/e)·f - W_εξ/e`
        : 'Φωτοηλεκτρικό Φαινόμενο K_max(f) = h·f - φ',
    };
  }
  // - Photoelectric Current vs Voltage Characteristic (`I_φ - V`, `I - V (φωτοηλεκτρικό)`, `φωτοηλεκτρικό ρεύμα`):
  if (
    /^I_?φ-V$|^I-V\(φωτοηλεκτρικ[οό]\)$|^φωτοηλεκτρικ[οό]ρε[υύ]μα$/i.test(compact)
  ) {
    const axisMidX = centerX - halfW * 0.18;
    const axisLeftX = centerX - halfW * 0.88;
    const axisRightX = centerX + halfW * 0.90;
    const axisBotY = centerY + halfH * 0.56;
    const axisTopY = centerY - halfH * 0.86;
    const ySat = axisBotY - (axisBotY - axisTopY) * 0.68;
    const xStop = axisMidX - (axisMidX - axisLeftX) * 0.66; // -V_0

    strokes.push(
      {
        id: `st-${nowId}-axy`,
        tool: 'pen',
        color: axisColor,
        width: 2.5,
        opacity: 1,
        arrowEnd: true,
        points: [
          { x: axisMidX, y: axisBotY + 16 },
          { x: axisMidX, y: axisTopY },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-axis-y',
      },
      {
        id: `st-${nowId}-axx`,
        tool: 'pen',
        color: axisColor,
        width: 2.5,
        opacity: 1,
        arrowEnd: true,
        points: [
          { x: axisLeftX, y: axisBotY },
          { x: axisRightX, y: axisBotY },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-axis-x',
      }
    );
    addDashedGuide(axisMidX, ySat, axisRightX - 16, ySat, 1);
    addRulerTick(axisMidX - 4.5, ySat, axisMidX + 4.5, ySat, 'ytick-ikor');
    addRulerTick(xStop, axisBotY - 4.5, xStop, axisBotY + 4.5, 'xtick-v0');

    const ivPts: { x: number; y: number; pressure: number }[] = [];
    const spanX = axisRightX - 18 - xStop;
    for (let i = 0; i <= 80; i++) {
      const u = i / 80;
      const v = 1 - Math.exp(-4.2 * u);
      ivPts.push({
        x: xStop + u * spanX,
        y: axisBotY - v * (axisBotY - ySat),
        pressure: 0.7,
      });
    }
    strokes.push({
      id: `st-${nowId}-crv-photo-iv`,
      tool: 'pen',
      color: curveColor,
      width: 2.8,
      opacity: 1,
      points: ivPts,
      layerId,
      groupId,
      isShape: false,
    });
    texts.push(
      createMathGraphLabelText('I', axisMidX + 8, axisTopY + 6, 'left', 18, axisColor, layerId, groupId, `${nowId}-ly`),
      createMathGraphLabelText('V', axisRightX + 7, axisBotY + 2, 'left', 18, axisColor, layerId, groupId, `${nowId}-lx`),
      createMathGraphLabelText('I_κορ', axisMidX - 7, ySat - 4, 'right', 14, axisColor, layerId, groupId, `${nowId}-likor`),
      createMathGraphLabelText('-V_0', xStop, axisBotY + 16, 'center', 14, axisColor, layerId, groupId, `${nowId}-lv0`),
      createMathGraphLabelText('0', axisMidX + 8, axisBotY + 14, 'left', 14, axisColor, layerId, groupId, `${nowId}-l0`)
    );
    return { strokes, texts, groupId, kindLabel: 'Φωτοηλεκτρικό Ρεύμα - Τάση I(V) με Δυναμικό Αποκοπής -V_0' };
  }
  // - Photon Energy `E = h*f`, `E = h*c/λ`, de Broglie Wavelength `λ = h/p`, `λ = h/(m*u)`, Wien `λ_max = b/T`, Stefan-Boltzmann `P = σ*A*T^4`, Bohr `r_n = n^2*r_1`, `L_n = n*h/(2π)`, `u_n = u_1/n`:
  if (/^E=h\*?[fν]$|^E-f$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'E',
      xAxisLabel: 'f',
      curveKind: 'line-origin',
      kindLabel: 'Ενέργεια Φωτονίου E(f) = h·f',
    });
  }
  if (/^E=h\*?c\/λ$|^E-λ$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'E',
      xAxisLabel: 'λ',
      curveKind: 'hyperbola',
      kindLabel: 'Ενέργεια Φωτονίου E(λ) = h·c/λ',
    });
  }
  if (/^λ=h\/p$|^p=h\/λ$|^λ=h\/(?:\(?[mμ]\*?[uvυ]\)?)$|^λ-[puυv]$|^p-λ$/i.test(compact)) {
    const isP = /^p/i.test(compact);
    const xSym = isP ? 'λ' : /u|υ|v/i.test(compact) ? 'u' : 'p';
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: isP ? 'p' : 'λ',
      xAxisLabel: xSym,
      curveKind: 'hyperbola',
      kindLabel: `Μήκος Κύματος de Broglie ${isP ? 'p(λ)' : `λ(${xSym})`}`,
    });
  }
  if (/^λ_?max=b\/T$|^λ_?max\*?T=b$|^λ_?max-T$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'λ_max',
      xAxisLabel: 'T',
      curveKind: 'hyperbola',
      kindLabel: 'Νόμος Μετατόπισης του Wien λ_max(T) = b/T',
    });
  }
  if (/^I-λ\(μ[εέ]λανσ[ωώ]μα\)$|^μ[εέ]λανσ[ωώ]μα$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'I',
      xAxisLabel: 'λ',
      curveKind: 'blackbody-planck',
      kindLabel: 'Ακτινοβολία Μέλανος Σώματος (Καμπύλη Planck) I(λ)',
    });
  }
  if (/^r_?n=(?:n\^2\*?r_?[10]|r_?[10]\*?n\^2)$|^r_?n-n$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'r_n',
      xAxisLabel: 'n',
      curveKind: 'parabola-up',
      kindLabel: 'Ακτίνα Τροχιάς Bohr r_n(n) = n²·r_1',
    });
  }
  if (/^L_?n=n\*?h\/\(?\s*2\*?π\s*\)?$|^L_?n-n$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'L_n',
      xAxisLabel: 'n',
      curveKind: 'line-origin',
      kindLabel: 'Στροφορμή Ηλεκτρονίου Bohr L_n(n) = n·h/(2π)',
    });
  }
  if (/^[uvυ]_?n=[uvυ]_?[10]\/n$|^[uvυ]_?n-n$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'u_n',
      xAxisLabel: 'n',
      curveKind: 'hyperbola',
      kindLabel: 'Ταχύτητα Ηλεκτρονίου Bohr u_n(n) = u_1/n',
    });
  }
  // - Nuclear Binding Energy per nucleon (`E_B/A - A`, `ενέργεια σύνδεσης`):
  if (/^E_?B\/A-A$|^εν[εέ]ργειασ[υύ]νδεσης$/i.test(compact)) {
    return buildFirstQuadrantPhysicsDiagram({
      yAxisLabel: 'E_B/A',
      xAxisLabel: 'A',
      curveKind: 'nuclear-binding',
      kindLabel: 'Ενέργεια Σύνδεσης ανά Νουκλεόνιο E_B/A(A)',
    });
  }

  return null;
}

/**
 * Generates editable vector `StrokeObject[]` and independent `TextObject[]` (grouped under a single `math-graph-grp-...` ID)
 * representing a Cartesian $(x, y)$ coordinate diagram and plotted curve(s) for any equation:
 * - Physics Oscillation Diagrams (`K = 1/2 m u^2`, `U = 1/2 D x^2`, `ΣF = -D x`, `a = -ω^2 x`, `x = A ημ(ωt)`, etc.)
 * - Circle (`x^2 + y^2 = 1`, `(x - a)^2 + (y - b)^2 = R^2`)
 * - Ellipse (`(x^2)/9 + (y^2)/16 = 25`, `x^2/a^2 + y^2/b^2 = 1`)
 * - Hyperbola (`y = a/x`, `xy = c`, `x^2/a^2 - y^2/b^2 = 1`, `y^2/b^2 - x^2/a^2 = 1`)
 * - Parabola (`y = ax^2 + bx + c`, `y = x^2 - 4`, `y^2 = 2px`)
 * - Line (`y = ax + b`, `y = αχ + β`, `2x + 3y = 6`, `x = c`, `y = c`)
 * - Polynomials & Functions (`y = x^3 - 3x`, `y = x^4 - 2x^2`, `y = sin(x)`, `y = e^x`, `y = ln(x)`, `y = sqrt(x)`, `y = |x|`)
 * - General Implicit Curves (`F(x, y) = 0`)
 */
export function buildMathGraphStrokesFromEquation(
  rawEquation: string,
  centerX: number,
  centerY: number,
  width = 250,
  height = 250,
  curveColor = '#dc2626',
  axisColor = '#0f172a',
  layerId = 'layer-1'
): { strokes: StrokeObject[]; texts: TextObject[]; groupId: string; kindLabel: string } | null {
  const eqItems = extractEquationItemsForPlot(rawEquation);
  const singleCurveLabel = eqItems.length === 1 ? eqItems[0].curveLabel : null;
  const yAxisVar = (eqItems.find((it) => it.yAxisVar)?.yAxisVar || 'y').trim() || 'y';
  const xAxisVar = (eqItems.find((it) => it.xAxisVar)?.xAxisVar || 'x').trim() || 'x';
  const isOrthonormalAxes = xAxisVar.toLowerCase() === 'x' && yAxisVar.toLowerCase() === 'y';

  // First check specialized Physics Oscillation Diagrams (K-u, U-x, K-x, E-x, ΣF-x, a-x, x-t, u-t, a-t) when plotting a single equation
  if (eqItems.length <= 1) {
    const oscDiag = tryBuildOscillationDiagramStrokes(
      rawEquation,
      centerX,
      centerY,
      width,
      height,
      curveColor,
      axisColor,
      layerId
    );
    if (oscDiag) return oscDiag;
  }

  const normalized = eqItems.length > 0 ? eqItems[0].normalized : normalizeMathEquationForPlot(rawEquation);
  if (!normalized || !normalized.includes('=')) return null;

  const eqIdx = normalized.indexOf('=');
  const lhsStr = normalized.slice(0, eqIdx).trim();
  const rhsStr = normalized.slice(eqIdx + 1).trim();
  if (!lhsStr || !rhsStr) return null;

  // Check if symbolic ellipse/hyperbola with a^2 and b^2 so we give distinct semi-axes a != b
  const hasBothAB =
    (/[aαA]/.test(normalized) && /[bβB]/.test(normalized)) ||
    (/[aαA]/.test(lhsStr) && /[bβB]/.test(rhsStr));
  const paramOverrides: Record<string, number> = hasBothAB
    ? { a: 1.5, α: 1.5, A: 1.5, b: 1.0, β: 1.0, B: 1.0, c: 0.4, γ: 0.4, C: 0.4 }
    : { a: 1.2, α: 1.2, A: 1.2, b: 1.4, β: 1.4, B: 1.4, c: 0.5, γ: 0.5, C: 0.5 };

  const evalLhs = compileMathExprEvaluator(lhsStr, paramOverrides);
  const evalRhs = compileMathExprEvaluator(rhsStr, paramOverrides);
  const evalF = (x: number, y: number): number => evalLhs(x, y) - evalRhs(x, y);

  const halfW = Math.max(70, width / 2);
  const halfH = Math.max(70, height / 2);
  const plotHalfW = halfW * 0.85;
  const plotHalfH = halfH * 0.85;
  const groupId = `math-graph-grp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const nowId = `${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;

  const strokes: StrokeObject[] = [];
  const texts: TextObject[] = [];

  // 1. Horizontal X-axis with open arrow at right
  strokes.push({
    id: `st-${nowId}-axx`,
    tool: 'pen',
    color: axisColor,
    width: 2.5,
    opacity: 1,
    arrowEnd: true,
    points: [
      { x: centerX - halfW, y: centerY, pressure: 0.7 },
      { x: centerX + halfW, y: centerY, pressure: 0.7 },
    ],
    layerId,
    groupId,
    isShape: true,
    shapeType: 'wave-axis-x',
  });

  // 2. Vertical Y-axis with open arrow at top
  strokes.push({
    id: `st-${nowId}-axy`,
    tool: 'pen',
    color: axisColor,
    width: 2.5,
    opacity: 1,
    arrowEnd: true,
    points: [
      { x: centerX, y: centerY + halfH, pressure: 0.7 },
      { x: centerX, y: centerY - halfH, pressure: 0.7 },
    ],
    layerId,
    groupId,
    isShape: true,
    shapeType: 'wave-axis-y',
  });

  // 3. Independent TextObjects for horizontal (`xAxisVar`) and vertical (`yAxisVar`) axes near arrow tips ('neohellenic' / Ρέουσα)
  const lx = centerX + halfW + 9;
  const ly = centerY - 12;
  const yx = centerX - 16;
  const yy = centerY - halfH + 8;
  texts.push(
    createMathGraphLabelText(
      xAxisVar,
      lx,
      ly,
      'center',
      18,
      axisColor,
      layerId,
      groupId,
      `${nowId}-lx`
    ),
    createMathGraphLabelText(
      yAxisVar,
      yx,
      yy,
      'center',
      18,
      axisColor,
      layerId,
      groupId,
      `${nowId}-ly`
    )
  );

  const addCurveStroke = (
    pts: { x: number; y: number }[],
    idx: number,
    asLineShape = false,
    fnIdx = 0,
    customColor = curveColor
  ) => {
    if (pts.length < 2) return;
    strokes.push({
      id: `st-${nowId}-crv-fn${fnIdx}-${idx}`,
      tool: 'pen',
      color: customColor,
      width: 3.0,
      opacity: 1,
      points: pts.map((p) => ({ x: p.x, y: p.y, pressure: 0.7 })),
      layerId,
      groupId,
      isShape: asLineShape,
      shapeType: asLineShape ? 'line' : undefined,
    });
  };

  // Detect whether the equation is quantitative (numerical constants only, no symbolic parameters like a, b, c, R)
  // Note: exclude `x`, `y` (coordinate variables), `π` (Pi constant), and `e` (Euler's constant) from the symbolic parameter check!
  const strippedForVars = normalized
    .replace(/\b(SIN|COS|TAN|SQRT|ABS|EXP|LN|LOG|PI)\b/gi, '')
    .replace(/[πΠ]/g, '');
  const isQuantitative = !/[a-df-wzA-DF-WZα-ωΑ-Ω]/.test(strippedForVars);

  const formatNumLabel = (val: number): string => {
    if (!Number.isFinite(val) || Math.abs(val) < 1e-5) return '0';
    if (Math.abs(val - Math.round(val)) < 1e-3) {
      return String(Math.round(val));
    }
    // Check if `val` is a clean multiple or fraction of π (e.g. π, -π, 2π, π/2, 3π/2, π/3, π/4)
    const piRatio = val / Math.PI;
    const absPiRatio = Math.abs(piRatio);
    const signStr = piRatio < 0 ? '-' : '';
    const roundMult = Math.round(absPiRatio);
    if (roundMult >= 1 && roundMult <= 24 && Math.abs(absPiRatio - roundMult) < 1.5e-3) {
      return `${signStr}${roundMult === 1 ? 'π' : `${roundMult}π`}`;
    }
    for (const den of [2, 3, 4, 6]) {
      const numCand = Math.round(absPiRatio * den);
      if (numCand >= 1 && numCand <= 24 && Math.abs(absPiRatio * den - numCand) < 1.5e-3) {
        return `${signStr}${numCand === 1 ? 'π' : `${numCand}π`}/${den}`;
      }
    }
    const decimals = Math.abs(val) < 10 ? 2 : 1;
    return Number(val.toFixed(decimals)).toString();
  };

  let tickCounter = 0;
  const placedXTicksPx: number[] = [];
  const placedYTicksPx: number[] = [];
  const placedLabelBoxes: { minX: number; maxX: number; minY: number; maxY: number }[] = [
    // Reserve boxes around the 'x' and 'y' axis-tip labels so tick numbers never collide with them
    { minX: lx - 8, maxX: lx + 8, minY: ly - 8, maxY: ly + 8 },
    { minX: yx - 8, maxX: yx + 8, minY: yy - 8, maxY: yy + 10 },
  ];

  const getDenseCurvePointsForClearance = (): { x: number; y: number }[] => {
    const pts: { x: number; y: number }[] = [];
    for (const s of strokes) {
      if (
        !s.id.includes('-crv-') &&
        !s.id.includes('-proj') &&
        !s.id.includes('-trig-')
      ) {
        continue;
      }
      if ((s.shapeType === 'ellipse' || s.shapeType === 'circle') && s.points.length >= 4) {
        const [pTop, pRight, pBot, pLeft] = s.points;
        const ecx = (pLeft.x + pRight.x) / 2;
        const ecy = (pTop.y + pBot.y) / 2;
        const erx = Math.abs(pRight.x - pLeft.x) / 2;
        const ery = Math.abs(pBot.y - pTop.y) / 2;
        for (let k = 0; k < 64; k++) {
          const ang = (k / 64) * Math.PI * 2;
          pts.push({ x: ecx + erx * Math.cos(ang), y: ecy + ery * Math.sin(ang) });
        }
        continue;
      }
      for (let i = 0; i < s.points.length; i++) {
        const pA = s.points[i];
        pts.push({ x: pA.x, y: pA.y });
        if (i + 1 < s.points.length) {
          const pB = s.points[i + 1];
          const segLen = Math.hypot(pB.x - pA.x, pB.y - pA.y);
          if (segLen > 3.5) {
            const subSteps = Math.min(40, Math.ceil(segLen / 3.5));
            for (let k = 1; k < subSteps; k++) {
              const t = k / subSteps;
              pts.push({
                x: pA.x + (pB.x - pA.x) * t,
                y: pA.y + (pB.y - pA.y) * t,
              });
            }
          }
        }
      }
    }
    return pts;
  };

  const computeLabelBox = (
    labelText: string,
    anchorX: number,
    anchorY: number,
    align: 'left' | 'center' | 'right',
    fontH: number
  ) => {
    const [mainPart, subPart] = labelText.split('_');
    const measurePartW = (part: string, charH: number) => {
      let w = 0;
      for (let i = 0; i < part.length; i++) {
        const ch = part[i];
        w += ch === '-' || ch === '.' || ch === '1' ? charH * 0.4 : charH * 0.6;
      }
      return w;
    };
    const mainTotalW = mainPart.length > 0 ? measurePartW(mainPart, fontH) : 0;
    const subTotalW =
      subPart && subPart.length > 0 ? measurePartW(subPart, fontH * 0.65) + fontH * 0.06 : 0;
    const totalW = mainTotalW + subTotalW;
    const minX =
      align === 'center'
        ? anchorX - totalW / 2
        : align === 'right'
        ? anchorX - totalW
        : anchorX;
    return {
      minX: minX - 1.5,
      maxX: minX + totalW + 1.5,
      minY: anchorY - fontH / 2 - 1.5,
      maxY: anchorY + fontH / 2 + 1.5,
    };
  };

  const scoreCandidateBox = (
    box: { minX: number; maxX: number; minY: number; maxY: number },
    curvePts: { x: number; y: number }[]
  ): number => {
    let minClearance = 36;
    for (const p of curvePts) {
      const dx = Math.max(box.minX - p.x, 0, p.x - box.maxX);
      const dy = Math.max(box.minY - p.y, 0, p.y - box.maxY);
      let d: number;
      if (dx === 0 && dy === 0) {
        d = -Math.min(p.x - box.minX, box.maxX - p.x, p.y - box.minY, box.maxY - p.y) - 2;
      } else {
        d = Math.hypot(dx, dy);
      }
      if (d < minClearance) minClearance = d;
    }
    for (const ob of placedLabelBoxes) {
      const ox = Math.max(box.minX - ob.maxX, 0, ob.minX - box.maxX);
      const oy = Math.max(box.minY - ob.maxY, 0, ob.minY - box.maxY);
      const od = ox === 0 && oy === 0 ? -12 : Math.hypot(ox, oy);
      if (od < minClearance) minClearance = od;
    }
    // Also keep at least 5px clear of the two axes themselves so labels don't sit on the axis lines
    const distToXAxis = Math.max(box.minY - centerY, 0, centerY - box.maxY);
    const distToYAxis = Math.max(box.minX - centerX, 0, centerX - box.maxX);
    if (distToXAxis < 4) minClearance = Math.min(minClearance, distToXAxis - 4);
    if (distToYAxis < 4) minClearance = Math.min(minClearance, distToYAxis - 4);
    return minClearance;
  };

  const addXAxisTickAndLabel = (
    px: number,
    labelText: string,
    placeAbove = false,
    xLabelOffset = 0
  ) => {
    if (Math.abs(px - centerX) > halfW - 6 || Math.abs(px - centerX) < 11) return;
    if (placedXTicksPx.some((existingPx) => Math.abs(existingPx - px) < 4.5)) return;
    placedXTicksPx.push(px);
    const tId = tickCounter++;
    strokes.push({
      id: `math-graph-lbl-${nowId}-xtick-${tId}`,
      tool: 'pen',
      color: axisColor,
      width: 1.35,
      opacity: 1,
      points: [
        { x: px, y: centerY - 4.5, pressure: 0.7 },
        { x: px, y: centerY + 4.5, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'line',
    });

    const fontH = 15;
    const curvePts = getDenseCurvePointsForClearance();
    const outDir = px < centerX ? -1 : 1;
    const dxCandidates = [
      xLabelOffset,
      0,
      outDir * 3,
      -outDir * 3,
      outDir * 6,
      -outDir * 6,
    ];
    const aboveOptions = [placeAbove, !placeAbove];

    let bestAx = px + xLabelOffset;
    let bestAy = placeAbove ? centerY - 11 : centerY + 11.5;
    let bestBox = computeLabelBox(labelText, bestAx, bestAy, 'center', fontH);
    let bestScore = -Infinity;

    for (const isAbove of aboveOptions) {
      const candY = isAbove ? centerY - 11 : centerY + 11.5;
      for (const dx of dxCandidates) {
        const candX = px + dx;
        if (Math.abs(candX - centerX) < 9) continue;
        const box = computeLabelBox(labelText, candX, candY, 'center', fontH);
        const clearance = scoreCandidateBox(box, curvePts);
        const prefBonus =
          (isAbove === placeAbove ? 1.4 : 0) +
          (Math.abs(dx - xLabelOffset) < 1.5 ? 1.2 : 0) -
          Math.abs(dx) * 1.1;
        const score = Math.min(clearance, 2.2) * 3.5 + prefBonus;
        if (score > bestScore) {
          bestScore = score;
          bestAx = candX;
          bestAy = candY;
          bestBox = box;
        }
      }
    }

    placedLabelBoxes.push(bestBox);
    texts.push(
      createMathGraphLabelText(
        labelText,
        bestAx,
        bestAy,
        'center',
        16,
        axisColor,
        layerId,
        groupId,
        `${nowId}-xlbl-${tId}`
      )
    );
  };

  const addYAxisTickAndLabel = (
    py: number,
    labelText: string,
    placeLeft = false,
    yLabelOffset = 0
  ) => {
    if (Math.abs(py - centerY) > halfH - 6 || Math.abs(py - centerY) < 11) return;
    if (placedYTicksPx.some((existingPy) => Math.abs(existingPy - py) < 4.5)) return;
    placedYTicksPx.push(py);
    const tId = tickCounter++;
    strokes.push({
      id: `math-graph-lbl-${nowId}-ytick-${tId}`,
      tool: 'pen',
      color: axisColor,
      width: 1.35,
      opacity: 1,
      points: [
        { x: centerX - 4.5, y: py, pressure: 0.7 },
        { x: centerX + 4.5, y: py, pressure: 0.7 },
      ],
      layerId,
      groupId,
      isShape: true,
      shapeType: 'line',
    });

    const fontH = 15;
    const curvePts = getDenseCurvePointsForClearance();
    const outDirY = py < centerY ? -1 : 1;
    const dyCandidates = [
      yLabelOffset,
      0,
      outDirY * 3,
      -outDirY * 3,
      outDirY * 5,
      -outDirY * 5,
    ];
    const leftOptions = [placeLeft, !placeLeft];

    let bestAx = placeLeft ? centerX - 4.5 : centerX + 4.5;
    let bestAy = py + yLabelOffset;
    let bestAlign: 'left' | 'right' = placeLeft ? 'right' : 'left';
    let bestBox = computeLabelBox(labelText, bestAx, bestAy, bestAlign, fontH);
    let bestScore = -Infinity;

    for (const isLeft of leftOptions) {
      const candX = isLeft ? centerX - 4.5 : centerX + 4.5;
      const candAlign: 'left' | 'right' = isLeft ? 'right' : 'left';
      for (const dy of dyCandidates) {
        const candY = py + dy;
        if (Math.abs(candY - centerY) < 9) continue;
        const box = computeLabelBox(labelText, candX, candY, candAlign, fontH);
        const clearance = scoreCandidateBox(box, curvePts);
        const prefBonus =
          (isLeft === placeLeft ? 1.4 : 0) +
          (Math.abs(dy - yLabelOffset) < 1.5 ? 1.4 : 0) -
          Math.abs(dy) * 1.2;
        const score = Math.min(clearance, 2.0) * 3.2 + prefBonus;
        if (score > bestScore) {
          bestScore = score;
          bestAx = candX;
          bestAy = candY;
          bestAlign = candAlign;
          bestBox = box;
        }
      }
    }

    placedLabelBoxes.push(bestBox);
    texts.push(
      createMathGraphLabelText(
        labelText,
        bestAx,
        bestAy,
        bestAlign,
        16,
        axisColor,
        layerId,
        groupId,
        `${nowId}-ylbl-${tId}`
      )
    );
  };

  const addDashedCoordProjection = (
    px: number,
    py: number,
    vxLabel: string,
    vyLabel: string
  ) => {
    const tId = tickCounter++;
    if (Math.abs(px - centerX) >= 12 && Math.abs(py - centerY) >= 12) {
      strokes.push({
        id: `st-${nowId}-projv-${tId}`,
        tool: 'pen',
        color: '#2563eb',
        width: 1.7,
        opacity: 0.9,
        lineStyle: 'dashed',
        points: [
          { x: px, y: py, pressure: 0.7 },
          { x: px, y: centerY, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-guide-top',
      });
      strokes.push({
        id: `st-${nowId}-projh-${tId}`,
        tool: 'pen',
        color: '#2563eb',
        width: 1.7,
        opacity: 0.9,
        lineStyle: 'dashed',
        points: [
          { x: px, y: py, pressure: 0.7 },
          { x: centerX, y: py, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-guide-bottom',
      });
    }
    if (vxLabel && vxLabel !== '0') {
      addXAxisTickAndLabel(px, vxLabel, py > centerY);
    }
    if (vyLabel && vyLabel !== '0') {
      addYAxisTickAndLabel(py, vyLabel, px > centerX);
    }
  };

  const addCurveNameLabel = (fnIdx: number, labelText: string | null, fnColor: string) => {
    if (!labelText) return;
    const fnStrokes = strokes.filter((s) => s.id.includes(`-crv-fn${fnIdx}-`) || (fnIdx === 0 && s.id.includes('-crv-ellipse')));
    if (fnStrokes.length === 0) return;

    // Pick the best tip point (preferring rightmost endpoint in the upper half-plane, or rightmost endpoint overall)
    let tipPt: { x: number; y: number } | null = null;
    let bestTipMetric = -Infinity;
    for (const s of fnStrokes) {
      if ((s.shapeType === 'ellipse' || s.shapeType === 'circle') && s.points.length >= 4) {
        const [pTop, pRight] = s.points;
        const ecx = (s.points[3].x + pRight.x) / 2;
        const ecy = (pTop.y + s.points[2].y) / 2;
        const erx = Math.abs(pRight.x - s.points[3].x) / 2;
        const ery = Math.abs(s.points[2].y - pTop.y) / 2;
        tipPt = {
          x: ecx + erx * Math.cos(-Math.PI / 4),
          y: ecy + ery * Math.sin(-Math.PI / 4),
        };
        break;
      }
      const endpoints = [s.points[0], s.points[s.points.length - 1]].filter(Boolean);
      for (const ep of endpoints) {
        const metric = (ep.x - centerX) * 1.4 - (ep.y - centerY) * 0.8;
        if (metric > bestTipMetric) {
          bestTipMetric = metric;
          tipPt = { x: ep.x, y: ep.y };
        }
      }
    }
    if (!tipPt) return;

    const fontH = 16;
    const curvePts = getDenseCurvePointsForClearance();
    const candidates = [
      { x: tipPt.x + 2, y: tipPt.y - 13, pref: 2.0 },
      { x: tipPt.x + 11, y: tipPt.y - 11, pref: 1.8 },
      { x: tipPt.x - 9, y: tipPt.y - 13, pref: 1.5 },
      { x: tipPt.x + 14, y: tipPt.y - 2, pref: 1.4 },
      { x: tipPt.x + 12, y: tipPt.y + 11, pref: 1.0 },
      { x: tipPt.x - 14, y: tipPt.y - 4, pref: 0.9 },
    ];

    let bestAx = candidates[0].x;
    let bestAy = candidates[0].y;
    let bestBox = computeLabelBox(labelText, bestAx, bestAy, 'center', fontH);
    let bestScore = -Infinity;

    for (const c of candidates) {
      const box = computeLabelBox(labelText, c.x, c.y, 'center', fontH);
      const clearance = scoreCandidateBox(box, curvePts);
      const score = Math.min(clearance, 18) * 3.0 + c.pref;
      if (score > bestScore) {
        bestScore = score;
        bestAx = c.x;
        bestAy = c.y;
        bestBox = box;
      }
    }

    placedLabelBoxes.push(bestBox);
    texts.push(
      createMathGraphLabelText(
        labelText,
        bestAx,
        bestAy,
        'center',
        17,
        fnColor,
        layerId,
        groupId,
        `${nowId}-clbl-fn${fnIdx}`
      )
    );
  };

  // MULTI-FUNCTION SHARED COORDINATE SYSTEM PLOTTER (2 to 4 functions y_1, y_2, ... on shared axes!)
  if (eqItems.length >= 2) {
    const palette = [
      curveColor || '#dc2626',
      (curveColor || '').toLowerCase() === '#2563eb' ? '#dc2626' : '#2563eb',
      '#16a34a',
      '#7c3aed',
    ];

    type MultiFnSpec = {
      idx: number;
      curveLabel: string;
      color: string;
      normalized: string;
      isQuantitative: boolean;
      kind: 'line' | 'parabola' | 'explicit';
      evalF: (x: number, y: number) => number;
      fnEval: (x: number) => number;
      A: number;
      B: number;
      C: number;
      D: number;
      E: number;
      G: number;
      pa: number;
      pb: number;
      pc: number;
      xv: number;
      yv: number;
      disc: number;
      idealXSpan: number;
      idealYSpan: number;
      edgeTopY: number | null;
    };

    const specs: MultiFnSpec[] = [];

    for (let idx = 0; idx < eqItems.length; idx++) {
      const item = eqItems[idx];
      const norm = item.normalized;
      const eqPos = norm.indexOf('=');
      if (eqPos === -1) continue;
      const lStr = norm.slice(0, eqPos).trim();
      const rStr = norm.slice(eqPos + 1).trim();
      if (!lStr || !rStr) continue;

      const evL = compileMathExprEvaluator(lStr, paramOverrides);
      const evR = compileMathExprEvaluator(rStr, paramOverrides);
      const evF = (x: number, y: number) => evL(x, y) - evR(x, y);

      const stripped = norm
        .replace(/\b(SIN|COS|TAN|SQRT|ABS|EXP|LN|LOG|PI)\b/gi, '')
        .replace(/[πΠ]/g, '');
      const isQuant = !/[a-df-wzA-DF-WZα-ωΑ-Ω]/.test(stripped);

      const v00 = evF(0, 0);
      const v10 = evF(1, 0);
      const vm10 = evF(-1, 0);
      const v01 = evF(0, 1);
      const v0m1 = evF(0, -1);
      const v11 = evF(1, 1);
      const canConic =
        Number.isFinite(v00) &&
        Number.isFinite(v10) &&
        Number.isFinite(vm10) &&
        Number.isFinite(v01) &&
        Number.isFinite(v0m1) &&
        Number.isFinite(v11);

      const G = canConic ? v00 : 0;
      const D = canConic ? (v10 - vm10) / 2 : 0;
      const E = canConic ? (v01 - v0m1) / 2 : -1;
      const A = canConic ? (v10 + vm10) / 2 - G : 0;
      const C = canConic ? (v01 + v0m1) / 2 - G : 0;
      const B = canConic ? v11 - (A + C + D + E + G) : 0;

      const testPts = [
        [2.3, -1.7],
        [-0.7, 3.1],
        [1.4, 2.2],
      ];
      const isQuadOrLin =
        canConic &&
        testPts.every(([tx, ty]) => {
          const act = evF(tx, ty);
          if (!Number.isFinite(act)) return false;
          const pred = A * tx * tx + B * tx * ty + C * ty * ty + D * tx + E * ty + G;
          return Math.abs(act - pred) <= 1e-5 * Math.max(1, Math.abs(act), Math.abs(pred));
        });

      const eps = 1e-6;
      const hasQuad = Math.abs(A) > eps || Math.abs(B) > eps || Math.abs(C) > eps;

      if (isQuadOrLin && !hasQuad && (Math.abs(D) > eps || Math.abs(E) > eps)) {
        const xInt = Math.abs(D) > eps ? -G / D : 0;
        const yInt = Math.abs(E) > eps ? -G / E : 0;
        const idealX = Math.abs(D) > eps ? Math.max(1.4, Math.abs(xInt) * 1.38) : 0;
        const idealY = Math.abs(E) > eps ? Math.max(1.4, Math.abs(yInt) * 1.38) : 0;
        const fnEval = Math.abs(E) > eps ? (x: number) => (-D * x - G) / E : () => NaN;
        specs.push({
          idx,
          curveLabel: item.curveLabel || `${yAxisVar}_${idx + 1}`,
          color: palette[idx % palette.length],
          normalized: norm,
          isQuantitative: isQuant,
          kind: 'line',
          evalF: evF,
          fnEval,
          A,
          B,
          C,
          D,
          E,
          G,
          pa: 0,
          pb: Math.abs(E) > eps ? -D / E : 0,
          pc: yInt,
          xv: xInt,
          yv: yInt,
          disc: 0,
          idealXSpan: idealX,
          idealYSpan: idealY,
          edgeTopY: null,
        });
        continue;
      }

      if (isQuadOrLin && Math.abs(B) <= eps && Math.abs(A) > eps && Math.abs(C) <= eps && Math.abs(E) > eps) {
        const pa = -A / E;
        const pb = -D / E;
        const pc = -G / E;
        const xv = -pb / (2 * pa);
        const yv = pa * xv * xv + pb * xv + pc;
        const disc = pb * pb - 4 * pa * pc;
        const rootSpan = disc > 0 ? Math.sqrt(disc) / Math.abs(2 * pa) : 0;
        const halfDomainX = Math.max(1.45, rootSpan * 1.4, Math.abs(xv) * 0.6 + 1.35);
        const xSpan = Math.max(Math.abs(xv) + halfDomainX, 1.55);
        const yAtEdge1 = pa * (xv + halfDomainX) * (xv + halfDomainX) + pb * (xv + halfDomainX) + pc;
        const ySpan = Math.max(Math.abs(yv) * 1.3, Math.abs(yAtEdge1) * 0.96, Math.abs(pc) * 1.25, 1.25);
        specs.push({
          idx,
          curveLabel: item.curveLabel || `y_${idx + 1}`,
          color: palette[idx % palette.length],
          normalized: norm,
          isQuantitative: isQuant,
          kind: 'parabola',
          evalF: evF,
          fnEval: (x: number) => pa * x * x + pb * x + pc,
          A,
          B,
          C,
          D,
          E,
          G,
          pa,
          pb,
          pc,
          xv,
          yv,
          disc,
          idealXSpan: xSpan,
          idealYSpan: ySpan,
          edgeTopY: yAtEdge1,
        });
        continue;
      }

      // General explicit function y = f(x)
      const isLhsYFn = lStr === 'y' && !/\by\b/.test(rStr);
      const isRhsYFn = rStr === 'y' && !/\by\b/.test(lStr);
      const fnEval = isLhsYFn
        ? (x: number) => evR(x, 0)
        : isRhsYFn
        ? (x: number) => evL(x, 0)
        : (x: number) => -evF(x, 0);
      const fnStr = isLhsYFn ? rStr : lStr;
      let xSpan = /SIN|COS|TAN/i.test(fnStr) ? (fnStr.includes('π') ? 2.1 : 6.5) : 3.4;
      let maxExtremaX = 0;
      let maxExtremaY = 0;
      const sampleCheck: { x: number; y: number }[] = [];
      for (let sx = -5.0; sx <= 5.0; sx += 0.1) {
        const sy = fnEval(sx);
        if (Number.isFinite(sy) && Math.abs(sy) < 120) {
          sampleCheck.push({ x: sx, y: sy });
        }
      }
      for (let i = 1; i < sampleCheck.length - 1; i++) {
        const yPrev = sampleCheck[i - 1].y;
        const yCur = sampleCheck[i].y;
        const yNext = sampleCheck[i + 1].y;
        if ((yCur > yPrev && yCur > yNext) || (yCur < yPrev && yCur < yNext)) {
          maxExtremaX = Math.max(maxExtremaX, Math.abs(sampleCheck[i].x));
          maxExtremaY = Math.max(maxExtremaY, Math.abs(yCur));
        }
      }
      if (maxExtremaX > 0.2 && !/SIN|COS|TAN/i.test(fnStr)) {
        xSpan = Math.max(2.6, Math.min(6.5, maxExtremaX * 2.1));
      }
      const validAbsY: number[] = [];
      for (let i = 0; i <= 100; i++) {
        const wx = -xSpan + (2 * xSpan * i) / 100;
        if (Math.abs(wx) < 0.08) continue;
        const wy = fnEval(wx);
        if (Number.isFinite(wy) && Math.abs(wy) < 200) validAbsY.push(Math.abs(wy));
      }
      validAbsY.sort((a, b) => a - b);
      const p75 = validAbsY.length > 0 ? validAbsY[Math.floor(validAbsY.length * 0.75)] : 2.5;
      const ySpan =
        /SIN|COS/i.test(fnStr) && maxExtremaY > 1e-4
          ? maxExtremaY * 1.2
          : Math.max(1.2, maxExtremaY * 1.25, Math.min(24, p75 * 1.18));

      specs.push({
        idx,
        curveLabel: item.curveLabel || `y_${idx + 1}`,
        color: palette[idx % palette.length],
        normalized: norm,
        isQuantitative: isQuant,
        kind: 'explicit',
        evalF: evF,
        fnEval,
        A,
        B,
        C,
        D,
        E,
        G,
        pa: 0,
        pb: 0,
        pc: fnEval(0),
        xv: 0,
        yv: 0,
        disc: 0,
        idealXSpan: xSpan,
        idealYSpan: ySpan,
        edgeTopY: null,
      });
    }

    if (specs.length >= 2) {
      const sharedYSpan = Math.max(1.6, ...specs.map((s) => s.idealYSpan));
      const adjustedXSpans = specs.map((s) => {
        if (s.kind === 'line' && Math.abs(s.pb) > 1e-6) {
          const xAtTop = Math.abs((sharedYSpan - s.pc) / s.pb);
          const xAtBot = Math.abs((-sharedYSpan - s.pc) / s.pb);
          const xReach = Math.max(xAtTop, xAtBot, Math.abs(s.xv));
          if (!isOrthonormalAxes || Math.abs(s.pb) >= 2.0) {
            return Math.max(1.4, xReach * 1.25);
          }
          return Math.max(s.idealXSpan, xReach * 1.15);
        }
        return s.idealXSpan;
      });
      const rawMaxXSpan = Math.max(...adjustedXSpans);
      const sharedXSpan = rawMaxXSpan > 0.1 ? Math.max(1.4, rawMaxXSpan) : sharedYSpan;

      // Step 1: Plot all curve strokes on the shared (sharedXSpan, sharedYSpan) coordinate system
      for (const sp of specs) {
        if (sp.kind === 'line') {
          const eps = 1e-6;
          const wSpan = sharedXSpan;
          const hSpan = sharedYSpan;
          const boxHits: { x: number; y: number }[] = [];
          if (Math.abs(sp.E) > eps) {
            for (const bx of [-wSpan, wSpan]) {
              const by = (-sp.G - sp.D * bx) / sp.E;
              if (by >= -hSpan - 1e-5 && by <= hSpan + 1e-5) {
                boxHits.push({ x: bx, y: by });
              }
            }
          }
          if (Math.abs(sp.D) > eps) {
            for (const by of [-hSpan, hSpan]) {
              const bx = (-sp.G - sp.E * by) / sp.D;
              if (bx >= -wSpan - 1e-5 && bx <= wSpan + 1e-5) {
                if (!boxHits.some((p) => Math.hypot(p.x - bx, p.y - by) < 1e-4)) {
                  boxHits.push({ x: bx, y: by });
                }
              }
            }
          }
          if (boxHits.length >= 2) {
            const p0 = boxHits[0];
            const p1 = boxHits[boxHits.length - 1];
            addCurveStroke(
              [
                {
                  x: centerX + (p0.x / wSpan) * plotHalfW,
                  y: centerY - (p0.y / hSpan) * plotHalfH,
                },
                {
                  x: centerX + (p1.x / wSpan) * plotHalfW,
                  y: centerY - (p1.y / hSpan) * plotHalfH,
                },
              ],
              0,
              true,
              sp.idx,
              sp.color
            );
          }
          continue;
        }

        // For parabolas and explicit functions: sample across [-sharedXSpan * 0.96, sharedXSpan * 0.96]
        // and clip smoothly at ±yCapWorld so multiple parabolas reach a clean, harmonious height!
        const xMaxWorld = sharedXSpan * 0.96;
        const yCapWorld = sharedYSpan * 0.88;
        const numSteps = 160;
        let currentBranch: { x: number; y: number }[] = [];
        let branchIdx = 0;
        let prevWx: number | null = null;
        let prevWy: number | null = null;

        const toPx = (wx: number, wy: number) => ({
          x: centerX + (wx / sharedXSpan) * plotHalfW,
          y: centerY - (wy / sharedYSpan) * plotHalfH,
        });

        for (let i = 0; i <= numSteps; i++) {
          const wx = -xMaxWorld + (2 * xMaxWorld * i) / numSteps;
          const wy = sp.fnEval(wx);
          const isFiniteWy = Number.isFinite(wy);
          const isInside = isFiniteWy && Math.abs(wy) <= yCapWorld;
          const wasInside = prevWy !== null && Number.isFinite(prevWy) && Math.abs(prevWy) <= yCapWorld;
          const isAsymptoteJump =
            prevWy !== null &&
            isFiniteWy &&
            Math.abs(wy - prevWy) > sharedYSpan * 1.35 &&
            wy * prevWy < 0;

          if (isAsymptoteJump) {
            if (currentBranch.length >= 2) {
              addCurveStroke(currentBranch, branchIdx++, false, sp.idx, sp.color);
            }
            currentBranch = isInside ? [toPx(wx, wy)] : [];
            prevWx = wx;
            prevWy = isFiniteWy ? wy : null;
            continue;
          }

          if (isInside) {
            if (!wasInside && prevWx !== null && prevWy !== null && Number.isFinite(prevWy)) {
              const boundY = prevWy > yCapWorld ? yCapWorld : -yCapWorld;
              const t = (boundY - prevWy) / (wy - prevWy);
              if (t >= 0 && t <= 1) {
                currentBranch.push(toPx(prevWx + (wx - prevWx) * t, boundY));
              }
            }
            currentBranch.push(toPx(wx, wy));
          } else {
            if (wasInside && prevWx !== null && prevWy !== null && isFiniteWy) {
              const boundY = wy > yCapWorld ? yCapWorld : -yCapWorld;
              const t = (boundY - prevWy) / (wy - prevWy);
              if (t >= 0 && t <= 1) {
                currentBranch.push(toPx(prevWx + (wx - prevWx) * t, boundY));
              }
            }
            if (currentBranch.length >= 2) {
              addCurveStroke(currentBranch, branchIdx++, false, sp.idx, sp.color);
            }
            currentBranch = [];
          }

          prevWx = wx;
          prevWy = isFiniteWy ? wy : null;
        }
        if (currentBranch.length >= 2) {
          addCurveStroke(currentBranch, branchIdx++, false, sp.idx, sp.color);
        }
      }

      // Step 2: Add quantitative ticks & labels for all curves on the shared axes
      for (const sp of specs) {
        if (!sp.isQuantitative) continue;
        if (sp.kind === 'line') {
          const eps = 1e-6;
          const xInt = Math.abs(sp.D) > eps ? -sp.G / sp.D : 0;
          const yInt = Math.abs(sp.E) > eps ? -sp.G / sp.E : 0;
          if (Math.abs(sp.D) > eps && Math.abs(xInt) > 1e-4) {
            const pxInt = centerX + (xInt / sharedXSpan) * plotHalfW;
            addXAxisTickAndLabel(pxInt, formatNumLabel(xInt), yInt < -1e-4);
          }
          if (Math.abs(sp.E) > eps && Math.abs(yInt) > 1e-4) {
            const pyInt = centerY - (yInt / sharedYSpan) * plotHalfH;
            addYAxisTickAndLabel(pyInt, formatNumLabel(yInt), xInt > 1e-4);
          }
        } else if (sp.kind === 'parabola') {
          if (sp.disc > 1e-5) {
            const sqrtD = Math.sqrt(sp.disc);
            const r1 = (-sp.pb - sqrtD) / (2 * sp.pa);
            const r2 = (-sp.pb + sqrtD) / (2 * sp.pa);
            for (const r of [Math.min(r1, r2), Math.max(r1, r2)]) {
              if (Math.abs(r) > 1e-4) {
                const px = centerX + (r / sharedXSpan) * plotHalfW;
                addXAxisTickAndLabel(px, formatNumLabel(r), sp.pa < 0, r < sp.xv ? -4 : 4);
              }
            }
          } else if (Math.abs(sp.disc) <= 1e-5 && Math.abs(sp.xv) > 1e-4) {
            const px = centerX + (sp.xv / sharedXSpan) * plotHalfW;
            addXAxisTickAndLabel(px, formatNumLabel(sp.xv), sp.pa < 0);
          }
          if (Math.abs(sp.pc) > 1e-4) {
            const pyc = centerY - (sp.pc / sharedYSpan) * plotHalfH;
            addYAxisTickAndLabel(pyc, formatNumLabel(sp.pc), true, 0);
          }
        } else {
          const y0Val = sp.fnEval(0);
          if (Number.isFinite(y0Val) && Math.abs(y0Val) > 1e-4 && Math.abs(y0Val) <= sharedYSpan * 0.92) {
            const py0 = centerY - (y0Val / sharedYSpan) * plotHalfH;
            addYAxisTickAndLabel(py0, formatNumLabel(y0Val), true, 0);
          }
          const foundRoots: number[] = [];
          const rootScanSteps = 140;
          const scanRange = sharedXSpan * 0.92;
          for (let i = 0; i < rootScanSteps; i++) {
            const xA = -scanRange + (2 * scanRange * i) / rootScanSteps;
            const xB = -scanRange + (2 * scanRange * (i + 1)) / rootScanSteps;
            const yA = sp.fnEval(xA);
            const yB = sp.fnEval(xB);
            if (!Number.isFinite(yA) || !Number.isFinite(yB)) continue;
            if (Math.abs(yA - yB) > sharedYSpan * 1.2) continue;
            let rootCand: number | null = null;
            if (Math.abs(yA) <= 1e-5) {
              rootCand = xA;
            } else if (yA * yB < 0) {
              let lo = xA;
              let hi = xB;
              let fLo = yA;
              for (let iter = 0; iter < 14; iter++) {
                const mid = 0.5 * (lo + hi);
                const fMid = sp.fnEval(mid);
                if (!Number.isFinite(fMid)) break;
                if (fLo * fMid <= 0) hi = mid;
                else {
                  lo = mid;
                  fLo = fMid;
                }
              }
              rootCand = 0.5 * (lo + hi);
            }
            if (
              rootCand !== null &&
              Math.abs(rootCand) > 0.06 * sharedXSpan &&
              !foundRoots.some((r) => Math.abs(r - rootCand!) < 0.1 * sharedXSpan)
            ) {
              foundRoots.push(rootCand);
            }
          }
          if (foundRoots.length <= 4) {
            for (const r of foundRoots) {
              const px = centerX + (r / sharedXSpan) * plotHalfW;
              addXAxisTickAndLabel(px, formatNumLabel(r), false);
            }
          }
        }
      }

      // Step 3: Place colored curve labels (`y_1`, `y_2`, etc.) near the tip of each curve
      for (const sp of specs) {
        addCurveNameLabel(sp.idx, sp.curveLabel, sp.color);
      }

      if (strokes.length > 2) {
        const labelsSummary = specs.map((s) => s.curveLabel.replace('_', '')).join(', ');
        return {
          strokes,
          texts,
          groupId,
          kindLabel: `Κοινό Σύστημα Αξόνων (${labelsSummary})`,
        };
      }
    }
  }

  let kindLabel = 'Συνάρτηση';

  // Step A: Test if F(x, y) is an exact polynomial of degree <= 2 (Line, Circle, Ellipse, Parabola, or Conic Hyperbola):
  // F(x, y) = A*x^2 + B*x*y + C*y^2 + D*x + E*y + G
  const f00 = evalF(0, 0);
  const f10 = evalF(1, 0);
  const fm10 = evalF(-1, 0);
  const f01 = evalF(0, 1);
  const f0m1 = evalF(0, -1);
  const f11 = evalF(1, 1);

  const canBeConic =
    Number.isFinite(f00) &&
    Number.isFinite(f10) &&
    Number.isFinite(fm10) &&
    Number.isFinite(f01) &&
    Number.isFinite(f0m1) &&
    Number.isFinite(f11);

  if (canBeConic) {
    const G = f00;
    const D = (f10 - fm10) / 2;
    const E = (f01 - f0m1) / 2;
    const A = (f10 + fm10) / 2 - G;
    const C = (f01 + f0m1) / 2 - G;
    const B = f11 - (A + C + D + E + G);

    const testPts = [
      [2.3, -1.7],
      [-0.7, 3.1],
      [1.4, 2.2],
      [-2.1, -1.3],
      [0.6, -0.9],
    ];
    const isExactQuadraticOrLinear = testPts.every(([tx, ty]) => {
      const actual = evalF(tx, ty);
      if (!Number.isFinite(actual)) return false;
      const pred = A * tx * tx + B * tx * ty + C * ty * ty + D * tx + E * ty + G;
      const scale = Math.max(1, Math.abs(actual), Math.abs(pred));
      return Math.abs(actual - pred) <= 1e-5 * scale;
    });

    if (isExactQuadraticOrLinear) {
      const eps = 1e-6;
      const hasQuad = Math.abs(A) > eps || Math.abs(B) > eps || Math.abs(C) > eps;

      // 1. LINE: D*x + E*y + G = 0
      if (!hasQuad && (Math.abs(D) > eps || Math.abs(E) > eps)) {
        kindLabel = 'Ευθεία';
        const xInt = Math.abs(D) > eps ? -G / D : 0;
        const yInt = Math.abs(E) > eps ? -G / E : 0;
        const maxIntercept = Math.max(
          1.25,
          Math.abs(xInt) > eps ? Math.abs(xInt) * 1.35 : 0,
          Math.abs(yInt) > eps ? Math.abs(yInt) * 1.35 : 0
        );
        let wSpan = maxIntercept;
        let hSpan = maxIntercept;
        if (
          (!isOrthonormalAxes || Math.abs(D / (E || 1)) >= 2.2) &&
          Math.abs(D) > eps &&
          Math.abs(E) > eps
        ) {
          const slope = -D / E;
          hSpan = Math.max(1.4, Math.abs(yInt) > eps ? Math.abs(yInt) * 1.85 : 2.0);
          const xReach = Math.max(
            Math.abs((hSpan - yInt) / slope),
            Math.abs((-hSpan - yInt) / slope),
            Math.abs(xInt)
          );
          wSpan = Math.max(1.2, xReach * 1.25);
        }

        // Clip infinite line D*x + E*y + G = 0 to [-wSpan, wSpan] x [-hSpan, hSpan]
        const boxHits: { x: number; y: number }[] = [];
        if (Math.abs(E) > eps) {
          for (const bx of [-wSpan, wSpan]) {
            const by = (-G - D * bx) / E;
            if (by >= -hSpan - 1e-5 && by <= hSpan + 1e-5) {
              boxHits.push({ x: bx, y: by });
            }
          }
        }
        if (Math.abs(D) > eps) {
          for (const by of [-hSpan, hSpan]) {
            const bx = (-G - E * by) / D;
            if (bx >= -wSpan - 1e-5 && bx <= wSpan + 1e-5) {
              if (!boxHits.some((p) => Math.hypot(p.x - bx, p.y - by) < 1e-4)) {
                boxHits.push({ x: bx, y: by });
              }
            }
          }
        }
        if (boxHits.length >= 2) {
          const p0 = boxHits[0];
          const p1 = boxHits[boxHits.length - 1];
          addCurveStroke(
            [
              {
                x: centerX + (p0.x / wSpan) * plotHalfW,
                y: centerY - (p0.y / hSpan) * plotHalfH,
              },
              {
                x: centerX + (p1.x / wSpan) * plotHalfW,
                y: centerY - (p1.y / hSpan) * plotHalfH,
              },
            ],
            0,
            true
          );
          if (isQuantitative) {
            if (Math.abs(D) > eps && Math.abs(xInt) > 1e-4) {
              const pxInt = centerX + (xInt / wSpan) * plotHalfW;
              addXAxisTickAndLabel(pxInt, formatNumLabel(xInt), yInt < -1e-4);
            }
            if (Math.abs(E) > eps && Math.abs(yInt) > 1e-4) {
              const pyInt = centerY - (yInt / hSpan) * plotHalfH;
              addYAxisTickAndLabel(pyInt, formatNumLabel(yInt), xInt > 1e-4);
            }
            if (Math.abs(G) <= eps && Math.abs(D) > eps && Math.abs(E) > eps) {
              const slope = -D / E;
              const px1 = centerX + (1 / wSpan) * plotHalfW;
              const py1 = centerY - (slope / hSpan) * plotHalfH;
              addDashedCoordProjection(px1, py1, '1', formatNumLabel(slope));
            }
          }
          addCurveNameLabel(0, singleCurveLabel, curveColor);
          return { strokes, texts, groupId, kindLabel };
        }
      }

      // 2. CIRCLE OR ELLIPSE: B ≈ 0 and A * C > 0
      if (Math.abs(B) <= eps && A * C > eps * eps) {
        const x0 = -D / (2 * A);
        const y0 = -E / (2 * C);
        const rhsConst = A * x0 * x0 + C * y0 * y0 - G;
        const absK = Math.abs(rhsConst) > eps ? Math.abs(rhsConst) : Math.abs(A);
        const aSemi = Math.sqrt(absK / Math.abs(A));
        const bSemi = Math.sqrt(absK / Math.abs(C));
        const isCircle = Math.abs(aSemi - bSemi) <= 1e-3 * Math.max(aSemi, bSemi);
        kindLabel = isCircle ? 'Κύκλος' : 'Έλλειψη';

        const maxCenterOffset = Math.max(Math.abs(x0), Math.abs(y0));
        const baseRadiusPx = Math.min(plotHalfW, plotHalfH) * (maxCenterOffset > 0.05 ? 0.58 : 0.80);
        let rxPx = baseRadiusPx;
        let ryPx = baseRadiusPx;

        if (!isCircle) {
          if (aSemi > bSemi) {
            const ratio = Math.min(0.64, Math.max(0.34, bSemi / aSemi));
            rxPx = baseRadiusPx * 1.08;
            ryPx = rxPx * ratio;
          } else {
            const ratio = Math.min(0.64, Math.max(0.34, aSemi / bSemi));
            ryPx = baseRadiusPx * 1.08;
            rxPx = ryPx * ratio;
          }
        }

        const worldRef = Math.max(aSemi, bSemi, 1e-4);
        const cxPx = centerX + (x0 / (worldRef * 1.8)) * plotHalfW;
        const cyPx = centerY - (y0 / (worldRef * 1.8)) * plotHalfH;

        strokes.push({
          id: `st-${nowId}-crv-ellipse`,
          tool: 'pen',
          color: curveColor,
          width: 3.0,
          opacity: 1,
          points: [
            { x: cxPx, y: cyPx - ryPx, pressure: 0.7 },
            { x: cxPx + rxPx, y: cyPx, pressure: 0.7 },
            { x: cxPx, y: cyPx + ryPx, pressure: 0.7 },
            { x: cxPx - rxPx, y: cyPx, pressure: 0.7 },
          ],
          layerId,
          groupId,
          isShape: true,
          shapeType: 'ellipse',
        });

        if (maxCenterOffset <= 0.05) {
          let lblXPos = '';
          let lblXNeg = '';
          let lblYPos = '';
          let lblYNeg = '';
          if (isQuantitative) {
            const aStr = formatNumLabel(aSemi);
            const bStr = formatNumLabel(bSemi);
            lblXPos = aStr;
            lblXNeg = `-${aStr}`;
            lblYPos = bStr;
            lblYNeg = `-${bStr}`;
          } else if (/\b[rR]\b/.test(normalized)) {
            lblXPos = 'R';
            lblXNeg = '-R';
            lblYPos = 'R';
            lblYNeg = '-R';
          } else if (hasBothAB) {
            lblXPos = 'a';
            lblXNeg = '-a';
            lblYPos = 'b';
            lblYNeg = '-b';
          }
          if (lblXPos) {
            addXAxisTickAndLabel(cxPx - rxPx, lblXNeg, true, -6);
            addXAxisTickAndLabel(cxPx + rxPx, lblXPos, true, 6);
            addYAxisTickAndLabel(cyPx - ryPx, lblYPos, false, 0);
            addYAxisTickAndLabel(cyPx + ryPx, lblYNeg, false, 0);
          }
        } else if (isQuantitative) {
          addDashedCoordProjection(cxPx, cyPx, formatNumLabel(x0), formatNumLabel(y0));
        }

        addCurveNameLabel(0, singleCurveLabel, curveColor);
        return { strokes, texts, groupId, kindLabel };
      }

      // 3. VERTICAL PARABOLA: A != 0, C ≈ 0, B ≈ 0, E != 0 -> y = a*x^2 + b*x + c
      if (Math.abs(B) <= eps && Math.abs(A) > eps && Math.abs(C) <= eps && Math.abs(E) > eps) {
        kindLabel = 'Παραβολή';
        const pa = -A / E;
        const pb = -D / E;
        const pc = -G / E;
        const xv = -pb / (2 * pa);
        const yv = pa * xv * xv + pb * xv + pc;
        const disc = pb * pb - 4 * pa * pc;
        const rootSpan = disc > 0 ? Math.sqrt(disc) / Math.abs(2 * pa) : 0;
        const halfDomainX = Math.max(1.45, rootSpan * 1.4, Math.abs(xv) * 0.6 + 1.35);
        const xSpan = Math.max(Math.abs(xv) + halfDomainX, 1.55);
        const yAtEdge1 = pa * (xv + halfDomainX) * (xv + halfDomainX) + pb * (xv + halfDomainX) + pc;
        const ySpan = Math.max(Math.abs(yv) * 1.3, Math.abs(yAtEdge1) * 0.96, Math.abs(pc) * 1.25, 1.25);

        const pts: { x: number; y: number }[] = [];
        const steps = 80;
        const xMin = Math.max(-xSpan, xv - halfDomainX);
        const xMax = Math.min(xSpan, xv + halfDomainX);
        for (let i = 0; i <= steps; i++) {
          const wx = xMin + ((xMax - xMin) * i) / steps;
          const wy = pa * wx * wx + pb * wx + pc;
          if (Math.abs(wy) <= ySpan * 1.08) {
            pts.push({
              x: centerX + (wx / xSpan) * plotHalfW,
              y: centerY - (wy / ySpan) * plotHalfH,
            });
          }
        }
        addCurveStroke(pts, 0, false);

        if (isQuantitative) {
          // 1. Roots on X-axis (where y = 0)
          if (disc > 1e-5) {
            const sqrtD = Math.sqrt(disc);
            const r1 = (-pb - sqrtD) / (2 * pa);
            const r2 = (-pb + sqrtD) / (2 * pa);
            const roots = [Math.min(r1, r2), Math.max(r1, r2)];
            for (const r of roots) {
              if (Math.abs(r) > 1e-4) {
                const px = centerX + (r / xSpan) * plotHalfW;
                addXAxisTickAndLabel(px, formatNumLabel(r), pa < 0, r < xv ? -5 : 5);
              }
            }
          } else if (Math.abs(disc) <= 1e-5 && Math.abs(xv) > 1e-4) {
            const px = centerX + (xv / xSpan) * plotHalfW;
            addXAxisTickAndLabel(px, formatNumLabel(xv), pa < 0);
          }

          // 2. Y-intercept (x = 0, y = pc)
          if (Math.abs(pc) > 1e-4) {
            const pyc = centerY - (pc / ySpan) * plotHalfH;
            addYAxisTickAndLabel(pyc, formatNumLabel(pc), true, 0);
          }

          // 3. Off-axis vertex projection (xv, yv)
          if (Math.abs(xv) > 0.08 && Math.abs(yv) > 1e-4) {
            const pxv = centerX + (xv / xSpan) * plotHalfW;
            const pyv = centerY - (yv / ySpan) * plotHalfH;
            addDashedCoordProjection(pxv, pyv, formatNumLabel(xv), formatNumLabel(yv));
          }
        }

        addCurveNameLabel(0, singleCurveLabel, curveColor);
        return { strokes, texts, groupId, kindLabel };
      }

      // 4. HORIZONTAL PARABOLA: C != 0, A ≈ 0, B ≈ 0, D != 0 -> x = a*y^2 + b*y + c (e.g. y^2 = 2px)
      if (Math.abs(B) <= eps && Math.abs(C) > eps && Math.abs(A) <= eps && Math.abs(D) > eps) {
        kindLabel = 'Παραβολή';
        const pa = -C / D;
        const pb = -E / D;
        const pc = -G / D;
        const yv = -pb / (2 * pa);
        const xv = pa * yv * yv + pb * yv + pc;
        const disc = pb * pb - 4 * pa * pc;
        const rootSpan = disc > 0 ? Math.sqrt(disc) / Math.abs(2 * pa) : 0;
        const halfDomainY = Math.max(1.45, rootSpan * 1.4, Math.abs(yv) * 0.6 + 1.35);
        const ySpan = Math.max(Math.abs(yv) + halfDomainY, 1.55);
        const xAtEdge = pa * (yv + halfDomainY) * (yv + halfDomainY) + pb * (yv + halfDomainY) + pc;
        const xSpan = Math.max(Math.abs(xv) * 1.3, Math.abs(xAtEdge) * 0.96, Math.abs(pc) * 1.25, 1.25);

        const pts: { x: number; y: number }[] = [];
        const steps = 80;
        const yMin = Math.max(-ySpan, yv - halfDomainY);
        const yMax = Math.min(ySpan, yv + halfDomainY);
        for (let i = 0; i <= steps; i++) {
          const wy = yMin + ((yMax - yMin) * i) / steps;
          const wx = pa * wy * wy + pb * wy + pc;
          if (Math.abs(wx) <= xSpan * 1.08) {
            pts.push({
              x: centerX + (wx / xSpan) * plotHalfW,
              y: centerY - (wy / ySpan) * plotHalfH,
            });
          }
        }
        addCurveStroke(pts, 0, false);

        if (isQuantitative) {
          if (disc > 1e-5) {
            const sqrtD = Math.sqrt(disc);
            const r1 = (-pb - sqrtD) / (2 * pa);
            const r2 = (-pb + sqrtD) / (2 * pa);
            for (const r of [Math.min(r1, r2), Math.max(r1, r2)]) {
              if (Math.abs(r) > 1e-4) {
                const py = centerY - (r / ySpan) * plotHalfH;
                addYAxisTickAndLabel(py, formatNumLabel(r), pa > 0, r < yv ? 8 : -8);
              }
            }
          }
          if (Math.abs(pc) > 1e-4) {
            const pxc = centerX + (pc / xSpan) * plotHalfW;
            addXAxisTickAndLabel(pxc, formatNumLabel(pc), false);
          }
        }

        addCurveNameLabel(0, singleCurveLabel, curveColor);
        return { strokes, texts, groupId, kindLabel };
      }

      // 5. CONIC HYPERBOLA: B ≈ 0 and A * C < 0 (e.g. x^2/a^2 - y^2/b^2 = 1 or y^2/b^2 - x^2/a^2 = 1)
      if (Math.abs(B) <= eps && A * C < -eps * eps) {
        kindLabel = 'Υπερβολή';
        const x0 = -D / (2 * A);
        const y0 = -E / (2 * C);
        const K = A * x0 * x0 + C * y0 * y0 - G;
        const effK = Math.abs(K) > eps ? K : A;
        const aSemi = Math.sqrt(Math.abs(effK / A));
        const bSemi = Math.sqrt(Math.abs(effK / C));
        const opensEastWest = effK / A > 0;

        const xSpan = Math.max(aSemi * 2.15, Math.abs(x0) + aSemi * 1.95, 1.5);
        const ySpan = Math.max(bSemi * 2.15, Math.abs(y0) + bSemi * 1.95, 1.5);
        const steps = 72;

        if (opensEastWest) {
          // x = x0 ± a * sqrt(1 + (y - y0)^2 / b^2)
          const branchRight: { x: number; y: number }[] = [];
          const branchLeft: { x: number; y: number }[] = [];
          const yRange = ySpan * 0.92;
          for (let i = 0; i <= steps; i++) {
            const wy = -yRange + (2 * yRange * i) / steps;
            const rad = aSemi * Math.sqrt(1 + ((wy - y0) * (wy - y0)) / (bSemi * bSemi));
            const wxR = x0 + rad;
            const wxL = x0 - rad;
            if (Math.abs(wxR) <= xSpan * 1.08) {
              branchRight.push({
                x: centerX + (wxR / xSpan) * plotHalfW,
                y: centerY - (wy / ySpan) * plotHalfH,
              });
            }
            if (Math.abs(wxL) <= xSpan * 1.08) {
              branchLeft.push({
                x: centerX + (wxL / xSpan) * plotHalfW,
                y: centerY - (wy / ySpan) * plotHalfH,
              });
            }
          }
          addCurveStroke(branchRight, 0, false);
          addCurveStroke(branchLeft, 1, false);
          if (isQuantitative && Math.abs(y0) <= 0.05) {
            const pxL = centerX + ((x0 - aSemi) / xSpan) * plotHalfW;
            const pxR = centerX + ((x0 + aSemi) / xSpan) * plotHalfW;
            addXAxisTickAndLabel(pxL, formatNumLabel(x0 - aSemi), false, -6);
            addXAxisTickAndLabel(pxR, formatNumLabel(x0 + aSemi), false, 6);
          }
          addCurveNameLabel(0, singleCurveLabel, curveColor);
          return { strokes, texts, groupId, kindLabel };
        } else {
          // y = y0 ± b * sqrt(1 + (x - x0)^2 / a^2)
          const branchTop: { x: number; y: number }[] = [];
          const branchBot: { x: number; y: number }[] = [];
          const xRange = xSpan * 0.92;
          for (let i = 0; i <= steps; i++) {
            const wx = -xRange + (2 * xRange * i) / steps;
            const rad = bSemi * Math.sqrt(1 + ((wx - x0) * (wx - x0)) / (aSemi * aSemi));
            const wyT = y0 + rad;
            const wyB = y0 - rad;
            if (Math.abs(wyT) <= ySpan * 1.08) {
              branchTop.push({
                x: centerX + (wx / xSpan) * plotHalfW,
                y: centerY - (wyT / ySpan) * plotHalfH,
              });
            }
            if (Math.abs(wyB) <= ySpan * 1.08) {
              branchBot.push({
                x: centerX + (wx / xSpan) * plotHalfW,
                y: centerY - (wyB / ySpan) * plotHalfH,
              });
            }
          }
          addCurveStroke(branchTop, 0, false);
          addCurveStroke(branchBot, 1, false);
          if (isQuantitative && Math.abs(x0) <= 0.05) {
            const pyT = centerY - ((y0 + bSemi) / ySpan) * plotHalfH;
            const pyB = centerY - ((y0 - bSemi) / ySpan) * plotHalfH;
            addYAxisTickAndLabel(pyT, formatNumLabel(y0 + bSemi), false, -8);
            addYAxisTickAndLabel(pyB, formatNumLabel(y0 - bSemi), false, 8);
          }
          addCurveNameLabel(0, singleCurveLabel, curveColor);
          return { strokes, texts, groupId, kindLabel };
        }
      }

      // 6. RECTANGULAR HYPERBOLA: B != 0, A ≈ 0, C ≈ 0 -> B*x*y + D*x + E*y + G = 0 (e.g. x*y = c)
      if (Math.abs(B) > eps && Math.abs(A) <= eps && Math.abs(C) <= eps) {
        kindLabel = 'Υπερβολή';
        const xAsym = -E / B;
        const yAsym = -D / B;
        const numK = (D * E) / (B * B) - G / B;
        const effC = Math.abs(numK) > eps ? numK : 1.2;
        const sVal = Math.sqrt(Math.abs(effC));
        const span = Math.max(sVal * 3.0, Math.abs(xAsym) + sVal * 2.5, Math.abs(yAsym) + sVal * 2.5, 2.5);

        const branch1: { x: number; y: number }[] = [];
        const branch2: { x: number; y: number }[] = [];
        const steps = 64;
        const tMin = sVal * 0.36;
        const tMax = sVal * 2.75;
        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          const dx = tMin * Math.pow(tMax / tMin, u);
          const dy = effC / dx;
          // Positive dx branch
          branch1.push({
            x: centerX + ((xAsym + dx) / span) * plotHalfW,
            y: centerY - ((yAsym + dy) / span) * plotHalfH,
          });
          // Negative dx branch
          branch2.push({
            x: centerX + ((xAsym - dx) / span) * plotHalfW,
            y: centerY - ((yAsym - dy) / span) * plotHalfH,
          });
        }
        addCurveStroke(branch1, 0, false);
        addCurveStroke(branch2, 1, false);
        addCurveNameLabel(0, singleCurveLabel, curveColor);
        return { strokes, texts, groupId, kindLabel };
      }
    }
  }

  // Step B: Check if explicit function y = f(x) (either LHS is 'y' and RHS has no 'y', or RHS is 'y' and LHS has no 'y')
  const isLhsY = lhsStr === 'y' && !/\by\b/.test(rhsStr);
  const isRhsY = rhsStr === 'y' && !/\by\b/.test(lhsStr);
  if (isLhsY || isRhsY) {
    const fnEval = isLhsY ? (x: number) => evalRhs(x, 0) : (x: number) => evalLhs(x, 0);
    const fnStr = isLhsY ? rhsStr : lhsStr;

    if (/\//.test(fnStr) && /x/.test(fnStr.split('/')[1] || '')) {
      kindLabel = 'Υπερβολή';
    } else if (/\^/.test(fnStr)) {
      kindLabel = 'Πολυώνυμο';
    } else if (/SIN|COS|TAN/i.test(fnStr)) {
      kindLabel = 'Τριγωνομετρική';
    }

    // Choose domain xSpan and range ySpan to capture roots, extrema, or periods cleanly
    let xSpan = /SIN|COS|TAN/i.test(fnStr) ? (fnStr.includes('π') ? 2.1 : 6.5) : 3.2;
    const sampleCheck: { x: number; y: number }[] = [];
    for (let sx = -4.5; sx <= 4.5; sx += 0.1) {
      const sy = fnEval(sx);
      if (Number.isFinite(sy) && Math.abs(sy) < 80) {
        sampleCheck.push({ x: sx, y: sy });
      }
    }
    // Find turning points (local extrema) to size window cleanly
    let maxExtremaX = 0;
    let maxExtremaY = 0;
    for (let i = 1; i < sampleCheck.length - 1; i++) {
      const yPrev = sampleCheck[i - 1].y;
      const yCur = sampleCheck[i].y;
      const yNext = sampleCheck[i + 1].y;
      if ((yCur > yPrev && yCur > yNext) || (yCur < yPrev && yCur < yNext)) {
        maxExtremaX = Math.max(maxExtremaX, Math.abs(sampleCheck[i].x));
        maxExtremaY = Math.max(maxExtremaY, Math.abs(yCur));
      }
    }
    if (maxExtremaX > 0.2 && !/SIN|COS|TAN/i.test(fnStr)) {
      xSpan = Math.max(2.4, Math.min(6.0, maxExtremaX * 2.1));
    }

    // Compute robust ySpan (75th percentile / extrema so vertical asymptotes like 1/x don't flatten the curve!)
    const validAbsY: number[] = [];
    for (let i = 0; i <= 120; i++) {
      const wx = -xSpan + (2 * xSpan * i) / 120;
      if (Math.abs(wx) < 0.08) continue;
      const wy = fnEval(wx);
      if (Number.isFinite(wy) && Math.abs(wy) < 200) {
        validAbsY.push(Math.abs(wy));
      }
    }
    validAbsY.sort((a, b) => a - b);
    const p75 = validAbsY.length > 0 ? validAbsY[Math.floor(validAbsY.length * 0.75)] : 2.5;
    const ySpan =
      /SIN|COS/i.test(fnStr) && maxExtremaY > 1e-4
        ? maxExtremaY * 1.18
        : Math.max(1.1, maxExtremaY * 1.25, Math.min(18, p75 * 1.18));

    // Sample continuous branches, splitting across vertical asymptotes or domain gaps
    const numSteps = 160;
    let currentBranch: { x: number; y: number }[] = [];
    let branchIdx = 0;
    let prevWy: number | null = null;

    for (let i = 0; i <= numSteps; i++) {
      const wx = -xSpan + (2 * xSpan * i) / numSteps;
      const wy = fnEval(wx);
      const isJump =
        prevWy !== null &&
        Number.isFinite(wy) &&
        Math.abs(wy - prevWy) > ySpan * 1.35 &&
        wy * prevWy < 0;

      if (!Number.isFinite(wy) || Math.abs(wy) > ySpan * 1.06 || isJump) {
        if (currentBranch.length >= 2) {
          addCurveStroke(currentBranch, branchIdx++, false);
        }
        currentBranch = [];
        prevWy = Number.isFinite(wy) ? wy : null;
        if (Number.isFinite(wy) && Math.abs(wy) <= ySpan * 1.06 && isJump) {
          currentBranch.push({
            x: centerX + (wx / xSpan) * plotHalfW,
            y: centerY - (wy / ySpan) * plotHalfH,
          });
        }
        continue;
      }

      currentBranch.push({
        x: centerX + (wx / xSpan) * plotHalfW,
        y: centerY - (wy / ySpan) * plotHalfH,
      });
      prevWy = wy;
    }
    if (currentBranch.length >= 2) {
      addCurveStroke(currentBranch, branchIdx++, false);
    }

    if (strokes.length > 2 && /SIN|COS/i.test(fnStr) && maxExtremaY > 1e-4) {
      // For sine / cosine functions (sin(x), ημ(χ), cos(x), συν(χ)), mark +ymax and -ymax on Y-axis with dashed amplitude guides!
      const pyTop = centerY - (maxExtremaY / ySpan) * plotHalfH;
      const pyBot = centerY + (maxExtremaY / ySpan) * plotHalfH;
      const topLbl = isQuantitative ? formatNumLabel(maxExtremaY) : 'A';
      const botLbl = isQuantitative ? `-${formatNumLabel(maxExtremaY)}` : '-A';
      strokes.push({
        id: `st-${nowId}-trig-gtop`,
        tool: 'pen',
        color: '#2563eb',
        width: 1.6,
        opacity: 0.85,
        lineStyle: 'dashed',
        points: [
          { x: centerX - plotHalfW, y: pyTop, pressure: 0.7 },
          { x: centerX + plotHalfW, y: pyTop, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-guide-top',
      });
      strokes.push({
        id: `st-${nowId}-trig-gbot`,
        tool: 'pen',
        color: '#2563eb',
        width: 1.6,
        opacity: 0.85,
        lineStyle: 'dashed',
        points: [
          { x: centerX - plotHalfW, y: pyBot, pressure: 0.7 },
          { x: centerX + plotHalfW, y: pyBot, pressure: 0.7 },
        ],
        layerId,
        groupId,
        isShape: true,
        shapeType: 'wave-guide-bottom',
      });
      addYAxisTickAndLabel(pyTop, topLbl, true, 0);
      addYAxisTickAndLabel(pyBot, botLbl, true, 0);
    } else if (strokes.length > 2 && isQuantitative) {
      // 1. Y-intercept (x = 0, y0 = f(0))
      const y0Val = fnEval(0);
      if (Number.isFinite(y0Val) && Math.abs(y0Val) > 1e-4 && Math.abs(y0Val) <= ySpan * 0.95) {
        const py0 = centerY - (y0Val / ySpan) * plotHalfH;
        addYAxisTickAndLabel(py0, formatNumLabel(y0Val), true, 0);
      }

      // 2. X-intercepts (real roots f(x) = 0 in [-xSpan * 0.92, xSpan * 0.92])
      const foundRoots: number[] = [];
      const rootScanSteps = 160;
      const scanRange = xSpan * 0.92;
      for (let i = 0; i < rootScanSteps; i++) {
        const xA = -scanRange + (2 * scanRange * i) / rootScanSteps;
        const xB = -scanRange + (2 * scanRange * (i + 1)) / rootScanSteps;
        const yA = fnEval(xA);
        const yB = fnEval(xB);
        if (!Number.isFinite(yA) || !Number.isFinite(yB)) continue;
        if (Math.abs(yA - yB) > ySpan * 1.2) continue; // skip asymptote jumps
        let rootCand: number | null = null;
        if (Math.abs(yA) <= 1e-5) {
          rootCand = xA;
        } else if (yA * yB < 0) {
          let lo = xA;
          let hi = xB;
          let fLo = yA;
          for (let iter = 0; iter < 14; iter++) {
            const mid = 0.5 * (lo + hi);
            const fMid = fnEval(mid);
            if (!Number.isFinite(fMid)) break;
            if (fLo * fMid <= 0) {
              hi = mid;
            } else {
              lo = mid;
              fLo = fMid;
            }
          }
          rootCand = 0.5 * (lo + hi);
        }
        if (
          rootCand !== null &&
          Math.abs(rootCand) > 0.07 * xSpan &&
          !foundRoots.some((r) => Math.abs(r - rootCand!) < 0.14 * xSpan)
        ) {
          foundRoots.push(rootCand);
        }
      }
      if (foundRoots.length <= 4) {
        for (const r of foundRoots) {
          const px = centerX + (r / xSpan) * plotHalfW;
          addXAxisTickAndLabel(px, formatNumLabel(r), false);
        }
      }
    }

    if (strokes.length > 2) {
      addCurveNameLabel(0, singleCurveLabel, curveColor);
      return { strokes, texts, groupId, kindLabel };
    }
  }

  // Step C: General Implicit Contour Plotter (2-Pass Adaptive Marching Squares on F(x, y) = 0 so the curve fills ~80% of the axes!)
  const findContourExtent = (testSpan: number, nSteps: number) => {
    let maxAbsX = 0;
    let maxAbsY = 0;
    let count = 0;
    const vals: number[][] = [];
    for (let r = 0; r <= nSteps; r++) {
      const row: number[] = [];
      const wy = testSpan - (2 * testSpan * r) / nSteps;
      for (let c = 0; c <= nSteps; c++) {
        const wx = -testSpan + (2 * testSpan * c) / nSteps;
        row.push(evalF(wx, wy));
      }
      vals.push(row);
    }
    const updatePt = (x1: number, y1: number, v1: number, x2: number, y2: number, v2: number) => {
      const denom = v1 - v2;
      const t = Math.abs(denom) > 1e-9 ? Math.max(0, Math.min(1, v1 / denom)) : 0.5;
      const wx = x1 + (x2 - x1) * t;
      const wy = y1 + (y2 - y1) * t;
      maxAbsX = Math.max(maxAbsX, Math.abs(wx));
      maxAbsY = Math.max(maxAbsY, Math.abs(wy));
      count++;
    };
    for (let r = 0; r < nSteps; r++) {
      const wyTop = testSpan - (2 * testSpan * r) / nSteps;
      const wyBot = testSpan - (2 * testSpan * (r + 1)) / nSteps;
      for (let c = 0; c < nSteps; c++) {
        const wxLeft = -testSpan + (2 * testSpan * c) / nSteps;
        const wxRight = -testSpan + (2 * testSpan * (c + 1)) / nSteps;
        const vTL = vals[r][c];
        const vTR = vals[r][c + 1];
        const vBR = vals[r + 1][c + 1];
        const vBL = vals[r + 1][c];
        if (!Number.isFinite(vTL) || !Number.isFinite(vTR) || !Number.isFinite(vBR) || !Number.isFinite(vBL)) {
          continue;
        }
        if ((vTL >= 0) !== (vTR >= 0)) updatePt(wxLeft, wyTop, vTL, wxRight, wyTop, vTR);
        if ((vTR >= 0) !== (vBR >= 0)) updatePt(wxRight, wyTop, vTR, wxRight, wyBot, vBR);
        if ((vBR >= 0) !== (vBL >= 0)) updatePt(wxRight, wyBot, vBR, wxLeft, wyBot, vBL);
        if ((vBL >= 0) !== (vTL >= 0)) updatePt(wxLeft, wyBot, vBL, wxLeft, wyTop, vTL);
      }
    }
    return { maxAbsX, maxAbsY, count };
  };

  let scout = findContourExtent(3.2, 48);
  if (scout.count === 0) {
    scout = findContourExtent(10.0, 56);
  }

  const gridN = 76;
  const maxCurveSpan = Math.max(scout.maxAbsX, scout.maxAbsY, 0.4);
  const aspectRatio =
    scout.maxAbsX > 0.1 && scout.maxAbsY > 0.1
      ? Math.max(scout.maxAbsX / scout.maxAbsY, scout.maxAbsY / scout.maxAbsX)
      : 1;
  // Fit the contour tightly so it occupies ~80% of the coordinate axes!
  const wSpan =
    scout.count > 0
      ? (aspectRatio > 1.8 ? Math.max(0.25, scout.maxAbsX) : maxCurveSpan) * 1.04
      : 3.0;
  const hSpan =
    scout.count > 0
      ? (aspectRatio > 1.8 ? Math.max(0.25, scout.maxAbsY) : maxCurveSpan) * 1.04
      : 3.0;
  const gridVals: number[][] = [];
  for (let r = 0; r <= gridN; r++) {
    const row: number[] = [];
    const wy = hSpan - (2 * hSpan * r) / gridN;
    for (let c = 0; c <= gridN; c++) {
      const wx = -wSpan + (2 * wSpan * c) / gridN;
      row.push(evalF(wx, wy));
    }
    gridVals.push(row);
  }

  type Seg = { p1: { x: number; y: number }; p2: { x: number; y: number }; used?: boolean };
  const segs: Seg[] = [];

  const interpPt = (
    x1: number,
    y1: number,
    v1: number,
    x2: number,
    y2: number,
    v2: number
  ): { x: number; y: number } => {
    const denom = v1 - v2;
    const t = Math.abs(denom) > 1e-9 ? Math.max(0, Math.min(1, v1 / denom)) : 0.5;
    const wx = x1 + (x2 - x1) * t;
    const wy = y1 + (y2 - y1) * t;
    return {
      x: centerX + (wx / wSpan) * plotHalfW,
      y: centerY - (wy / hSpan) * plotHalfH,
    };
  };

  for (let r = 0; r < gridN; r++) {
    const wyTop = hSpan - (2 * hSpan * r) / gridN;
    const wyBot = hSpan - (2 * hSpan * (r + 1)) / gridN;
    for (let c = 0; c < gridN; c++) {
      const wxLeft = -wSpan + (2 * wSpan * c) / gridN;
      const wxRight = -wSpan + (2 * wSpan * (c + 1)) / gridN;
      const vTL = gridVals[r][c];
      const vTR = gridVals[r][c + 1];
      const vBR = gridVals[r + 1][c + 1];
      const vBL = gridVals[r + 1][c];
      if (
        !Number.isFinite(vTL) ||
        !Number.isFinite(vTR) ||
        !Number.isFinite(vBR) ||
        !Number.isFinite(vBL)
      ) {
        continue;
      }
      const edgePts: { x: number; y: number }[] = [];
      if ((vTL >= 0) !== (vTR >= 0)) {
        edgePts.push(interpPt(wxLeft, wyTop, vTL, wxRight, wyTop, vTR));
      }
      if ((vTR >= 0) !== (vBR >= 0)) {
        edgePts.push(interpPt(wxRight, wyTop, vTR, wxRight, wyBot, vBR));
      }
      if ((vBR >= 0) !== (vBL >= 0)) {
        edgePts.push(interpPt(wxRight, wyBot, vBR, wxLeft, wyBot, vBL));
      }
      if ((vBL >= 0) !== (vTL >= 0)) {
        edgePts.push(interpPt(wxLeft, wyBot, vBL, wxLeft, wyTop, vTL));
      }
      if (edgePts.length === 2) {
        segs.push({ p1: edgePts[0], p2: edgePts[1] });
      }
    }
  }

  // Chain segments into continuous polylines
  let chainIdx = 0;
  for (let i = 0; i < segs.length; i++) {
    if (segs[i].used) continue;
    segs[i].used = true;
    const poly: { x: number; y: number }[] = [segs[i].p1, segs[i].p2];
    let extended = true;
    while (extended) {
      extended = false;
      const tail = poly[poly.length - 1];
      const head = poly[0];
      for (let j = 0; j < segs.length; j++) {
        if (segs[j].used) continue;
        if (Math.hypot(segs[j].p1.x - tail.x, segs[j].p1.y - tail.y) < 3.5) {
          segs[j].used = true;
          poly.push(segs[j].p2);
          extended = true;
          break;
        }
        if (Math.hypot(segs[j].p2.x - tail.x, segs[j].p2.y - tail.y) < 3.5) {
          segs[j].used = true;
          poly.push(segs[j].p1);
          extended = true;
          break;
        }
        if (Math.hypot(segs[j].p1.x - head.x, segs[j].p1.y - head.y) < 3.5) {
          segs[j].used = true;
          poly.unshift(segs[j].p2);
          extended = true;
          break;
        }
        if (Math.hypot(segs[j].p2.x - head.x, segs[j].p2.y - head.y) < 3.5) {
          segs[j].used = true;
          poly.unshift(segs[j].p1);
          extended = true;
          break;
        }
      }
    }
    if (poly.length >= 3) {
      addCurveStroke(poly, chainIdx++, false);
    }
  }

  if (strokes.length <= 2) {
    return null;
  }

  // Quantitative Axis Intercepts for General Implicit Curves F(x, y) = 0
  // (e.g. Heart curve `(x^2+y^2-1)^3 - x^2*y^3 = 0` -> x-intercepts at -1, 1 and y-intercepts at -1, 1)
  if (isQuantitative) {
    const find1DRoots = (fn1D: (t: number) => number, span: number): number[] => {
      const roots: number[] = [];
      const steps = 200;
      const range = span * 0.98;
      for (let i = 0; i < steps; i++) {
        const tA = -range + (2 * range * i) / steps;
        const tB = -range + (2 * range * (i + 1)) / steps;
        const vA = fn1D(tA);
        const vB = fn1D(tB);
        if (!Number.isFinite(vA) || !Number.isFinite(vB)) continue;
        let rootCand: number | null = null;
        if (Math.abs(vA) <= 1e-6) {
          rootCand = tA;
        } else if ((vA > 0) !== (vB > 0)) {
          let lo = tA;
          let hi = tB;
          let fLo = vA;
          for (let iter = 0; iter < 18; iter++) {
            const mid = 0.5 * (lo + hi);
            const fMid = fn1D(mid);
            if (!Number.isFinite(fMid)) break;
            if ((fLo > 0) !== (fMid > 0) || fMid === 0) {
              hi = mid;
            } else {
              lo = mid;
              fLo = fMid;
            }
          }
          rootCand = 0.5 * (lo + hi);
        }
        if (
          rootCand !== null &&
          Math.abs(rootCand) > 0.08 * span &&
          !roots.some((r) => Math.abs(r - rootCand!) < 0.14 * span)
        ) {
          roots.push(rootCand);
        }
      }
      return roots;
    };

    const xIntercepts = find1DRoots((wx) => evalF(wx, 0), wSpan);
    if (xIntercepts.length <= 4) {
      for (const rx of xIntercepts) {
        const px = centerX + (rx / wSpan) * plotHalfW;
        addXAxisTickAndLabel(px, formatNumLabel(rx), true, rx < 0 ? -10 : 10);
      }
    }

    const yIntercepts = find1DRoots((wy) => evalF(0, wy), hSpan);
    if (yIntercepts.length <= 4) {
      for (const ry of yIntercepts) {
        const py = centerY - (ry / hSpan) * plotHalfH;
        addYAxisTickAndLabel(py, formatNumLabel(ry), false, ry > 0 ? -10 : 11);
      }
    }
  }

  addCurveNameLabel(0, singleCurveLabel, curveColor);
  return { strokes, texts, groupId, kindLabel };
}

/**
 * Prepares the strokes of a generated math diagram for progressive drawing animation:
 * - Closed contour loops (e.g. heart curve) are rotated so point 0 is at the top peak (minimum y).
 * - Open curves / lines are oriented left-to-right (or top-to-bottom if vertical).
 */
export function prepareMathGraphStrokesForAnimation(strokes: StrokeObject[]): StrokeObject[] {
  return strokes.map((s) => {
    if (!s.id.includes('-crv-') || s.shapeType === 'ellipse' || s.shapeType === 'circle') {
      return s;
    }
    const pts = s.points;
    if (pts.length < 2) return s;

    // Check if closed contour loop (start and end within 18px)
    const isClosedLoop =
      pts.length >= 6 &&
      Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y) <= 18;

    if (isClosedLoop) {
      let topIdx = 0;
      let minY = Infinity;
      for (let i = 0; i < pts.length; i++) {
        if (pts[i].y < minY) {
          minY = pts[i].y;
          topIdx = i;
        }
      }
      const corePts =
        Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y) < 2
          ? pts.slice(0, -1)
          : pts;
      const safeTopIdx = Math.min(topIdx, corePts.length - 1);
      const rotated = [
        ...corePts.slice(safeTopIdx),
        ...corePts.slice(0, safeTopIdx),
        { ...corePts[safeTopIdx] },
      ];
      return { ...s, points: rotated };
    }

    // For open curves / lines, ensure left-to-right drawing direction
    const first = pts[0];
    const last = pts[pts.length - 1];
    if (first.x > last.x + 2) {
      return { ...s, points: [...pts].reverse() };
    }
    return s;
  });
}

export interface MathGraphPenTipState {
  x: number;
  y: number;
  tiltDeg: number;
  opacity: number;
}

/**
 * Computes both the intermediate `StrokeObject[]` frame and the synchronized hand-pen nib position
 * (`penTip`) at `elapsedMs` (out of `totalDurationMs`, default 2840ms):
 * 1. 0ms - 350ms: Hand draws the horizontal X-axis (`-axx`) from left to right.
 * 2. 350ms - 700ms: Hand draws the vertical Y-axis (`-axy`) from bottom to top (total axes = 0.7s).
 * 3. 700ms - 2700ms: Hand draws each curve stroke (`-crv-`) sequentially from start to end (total graph = 2.0s)
 *    so the pen nib coincides with the exact point being drawn at every instant.
 * 4. 2350ms - 2840ms: Smooth fade-in of dashed projection guides and quantitative tick marks, while the hand lifts off.
 */
export function computeMathGraphAnimationFrameWithPen(
  preparedStrokes: StrokeObject[],
  elapsedMs: number,
  totalDurationMs = 2840
): { strokes: StrokeObject[]; penTip: MathGraphPenTipState | null } {
  if (elapsedMs >= totalDurationMs) {
    return { strokes: preparedStrokes, penTip: null };
  }

  const xAxisEndMs = 350;
  const yAxisEndMs = 700;
  const curveStartMs = 700;
  const curveEndMs = 2700;
  const curveDrawDuration = curveEndMs - curveStartMs;
  const guidesStartMs = 2350;
  const guidesFadeDuration = Math.max(1, totalDurationMs - guidesStartMs);

  const easeInOut = (u: number) => {
    const c = Math.min(1, Math.max(0, u));
    return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
  };

  const xAxisU = easeInOut(elapsedMs / xAxisEndMs);
  const yAxisU = easeInOut((elapsedMs - xAxisEndMs) / (yAxisEndMs - xAxisEndMs));
  const rawCurveTotalU = Math.min(1, Math.max(0, (elapsedMs - curveStartMs) / curveDrawDuration));
  const guidesAlpha = Math.min(1, Math.max(0, (elapsedMs - guidesStartMs) / guidesFadeDuration));

  const curveStrokes = preparedStrokes.filter((s) => s.id.includes('-crv-'));
  const numCurves = Math.max(1, curveStrokes.length);
  const curveIndexMap = new Map<string, number>();
  curveStrokes.forEach((cs, idx) => curveIndexMap.set(cs.id, idx));

  const out: StrokeObject[] = [];
  let penTip: MathGraphPenTipState | null = null;
  let lastCurveEndPt: { x: number; y: number } | null = null;

  const sliceStrokeWithTip = (
    s: StrokeObject,
    progress: number
  ): { stroke: StrokeObject | null; tip: { x: number; y: number; dx: number; dy: number } | null } => {
    // Circle or Ellipse: sweep clockwise starting from top peak (theta = -pi/2)
    if ((s.shapeType === 'ellipse' || s.shapeType === 'circle') && s.points.length >= 4) {
      const topPt = s.points[0];
      const rightPt = s.points[1];
      const botPt = s.points[2];
      const leftPt = s.points[3];
      const cx = (rightPt.x + leftPt.x) / 2;
      const cy = (botPt.y + topPt.y) / 2;
      const rx = Math.abs(rightPt.x - leftPt.x) / 2;
      const ry = Math.abs(botPt.y - topPt.y) / 2;
      if (progress <= 0.004) {
        return {
          stroke: null,
          tip: { x: topPt.x, y: topPt.y, dx: 1, dy: 0 },
        };
      }
      if (progress >= 0.998) {
        return {
          stroke: s,
          tip: { x: topPt.x, y: topPt.y, dx: 1, dy: 0 },
        };
      }
      const steps = Math.max(4, Math.ceil(76 * progress));
      const maxAngle = Math.PI * 2 * progress;
      const arcPts: BezierPoint[] = [];
      for (let i = 0; i <= steps; i++) {
        const theta = -Math.PI / 2 + (maxAngle * i) / steps;
        arcPts.push({
          x: cx + rx * Math.cos(theta),
          y: cy + ry * Math.sin(theta),
          pressure: 0.7,
        });
      }
      const endTheta = -Math.PI / 2 + maxAngle;
      const last = arcPts[arcPts.length - 1];
      return {
        stroke: {
          ...s,
          isShape: false,
          shapeType: undefined,
          points: arcPts,
        },
        tip: {
          x: last.x,
          y: last.y,
          dx: -rx * Math.sin(endTheta),
          dy: ry * Math.cos(endTheta),
        },
      };
    }

    const pts = s.points;
    if (pts.length === 2) {
      const p0 = pts[0];
      const p1 = pts[1];
      if (progress <= 0.004) {
        return {
          stroke: null,
          tip: { x: p0.x, y: p0.y, dx: p1.x - p0.x, dy: p1.y - p0.y },
        };
      }
      if (progress >= 0.998) {
        return {
          stroke: s,
          tip: { x: p1.x, y: p1.y, dx: p1.x - p0.x, dy: p1.y - p0.y },
        };
      }
      const tx = p0.x + (p1.x - p0.x) * progress;
      const ty = p0.y + (p1.y - p0.y) * progress;
      return {
        stroke: {
          ...s,
          arrowEnd: progress > 0.88 ? s.arrowEnd : false,
          points: [
            p0,
            {
              x: tx,
              y: ty,
              pressure: 0.7,
            },
          ],
        },
        tip: { x: tx, y: ty, dx: p1.x - p0.x, dy: p1.y - p0.y },
      };
    }

    if (pts.length > 2) {
      if (progress <= 0.004) {
        return {
          stroke: null,
          tip: {
            x: pts[0].x,
            y: pts[0].y,
            dx: pts[1].x - pts[0].x,
            dy: pts[1].y - pts[0].y,
          },
        };
      }
      const cumLen: number[] = [0];
      let totalLen = 0;
      for (let i = 1; i < pts.length; i++) {
        totalLen += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
        cumLen.push(totalLen);
      }
      if (totalLen <= 1e-4 || progress >= 0.998) {
        const last = pts[pts.length - 1];
        const prev = pts[Math.max(0, pts.length - 2)];
        return {
          stroke: s,
          tip: { x: last.x, y: last.y, dx: last.x - prev.x, dy: last.y - prev.y },
        };
      }
      const targetLen = totalLen * progress;
      const slicedPts: BezierPoint[] = [pts[0]];
      let segDx = pts[1].x - pts[0].x;
      let segDy = pts[1].y - pts[0].y;
      for (let i = 1; i < pts.length; i++) {
        if (cumLen[i] <= targetLen) {
          slicedPts.push(pts[i]);
          segDx = pts[i].x - pts[i - 1].x;
          segDy = pts[i].y - pts[i - 1].y;
        } else {
          const segLen = cumLen[i] - cumLen[i - 1];
          const frac = segLen > 1e-5 ? (targetLen - cumLen[i - 1]) / segLen : 1;
          segDx = pts[i].x - pts[i - 1].x;
          segDy = pts[i].y - pts[i - 1].y;
          slicedPts.push({
            x: pts[i - 1].x + segDx * frac,
            y: pts[i - 1].y + segDy * frac,
            pressure: 0.7,
          });
          break;
        }
      }
      const last = slicedPts[slicedPts.length - 1];
      return {
        stroke: slicedPts.length >= 2 ? { ...s, points: slicedPts } : null,
        tip: {
          x: last.x,
          y: last.y,
          dx: segDx,
          dy: segDy,
        },
      };
    }

    return { stroke: s, tip: null };
  };

  for (const s of preparedStrokes) {
    const isXAxis = s.id.includes('-axx');
    const isYAxis = s.id.includes('-axy');
    const isLegacyAxisLabel = /-lblx|-lbly|-ly-|-lx-|-lt-/.test(s.id);
    const isCurve = s.id.includes('-crv-');

    if (isXAxis) {
      const { stroke, tip } = sliceStrokeWithTip(s, xAxisU);
      if (stroke) out.push(stroke);
      if (elapsedMs < xAxisEndMs && tip) {
        penTip = {
          x: tip.x,
          y: tip.y,
          tiltDeg: 0,
          opacity: 1,
        };
      }
      continue;
    }

    if (isYAxis) {
      if (elapsedMs < xAxisEndMs) continue;
      const { stroke, tip } = sliceStrokeWithTip(s, yAxisU);
      if (stroke) out.push(stroke);
      if (elapsedMs >= xAxisEndMs && elapsedMs < yAxisEndMs && tip) {
        penTip = {
          x: tip.x,
          y: tip.y,
          tiltDeg: 0,
          opacity: 1,
        };
      }
      continue;
    }

    if (isLegacyAxisLabel) {
      if (elapsedMs >= xAxisEndMs) {
        out.push(s);
      }
      continue;
    }

    if (isCurve) {
      if (elapsedMs < curveStartMs) continue;
      const cIdx = curveIndexMap.get(s.id) ?? 0;
      const segStart = cIdx / numCurves;
      const segEnd = (cIdx + 1) / numCurves;

      if (rawCurveTotalU <= segStart) {
        if (!penTip && cIdx === 0) {
          const { tip } = sliceStrokeWithTip(s, 0);
          if (tip) {
            penTip = { x: tip.x, y: tip.y, tiltDeg: 0, opacity: 1 };
          }
        }
        continue;
      }
      if (rawCurveTotalU >= segEnd) {
        out.push(s);
        const { tip } = sliceStrokeWithTip(s, 1);
        if (tip) lastCurveEndPt = { x: tip.x, y: tip.y };
        continue;
      }

      const localRawU = (rawCurveTotalU - segStart) / Math.max(1e-5, segEnd - segStart);
      const localProgress = easeInOut(localRawU);
      const { stroke, tip } = sliceStrokeWithTip(s, localProgress);
      if (stroke) out.push(stroke);
      if (tip) {
        lastCurveEndPt = { x: tip.x, y: tip.y };
        penTip = {
          x: tip.x,
          y: tip.y,
          tiltDeg: 0,
          opacity: 1,
        };
      }
      continue;
    }

    // Dashed Projection Guides & Quantitative Tick Marks
    if (guidesAlpha > 0.01) {
      out.push(guidesAlpha >= 0.995 ? s : { ...s, opacity: (s.opacity ?? 1) * guidesAlpha });
    }
  }

  // Smooth lift-off fade after the curve finishes (2600ms .. 2740ms)
  if (!penTip && elapsedMs >= curveEndMs && elapsedMs < totalDurationMs && lastCurveEndPt) {
    const fadeOut = Math.max(0, 1 - (elapsedMs - curveEndMs) / Math.max(1, totalDurationMs - curveEndMs));
    if (fadeOut > 0.02) {
      penTip = {
        x: lastCurveEndPt.x + (1 - fadeOut) * 6,
        y: lastCurveEndPt.y - (1 - fadeOut) * 6,
        tiltDeg: 0,
        opacity: fadeOut,
      };
    }
  }

  return { strokes: out, penTip };
}

export function computeMathGraphAnimationFrame(
  preparedStrokes: StrokeObject[],
  elapsedMs: number,
  totalDurationMs = 2840
): StrokeObject[] {
  return computeMathGraphAnimationFrameWithPen(preparedStrokes, elapsedMs, totalDurationMs).strokes;
}

