import {
  downscaleImageDataUrlForVision,
  fetchVisionCompletionRawText,
  getAllCandidateGeminiApiKeys,
  getPrioritizedVisionModels,
  runVisionWithStaggeredHedge,
  safeParseVisionJson,
  syncVisionQuotaWithActiveKeys,
} from '../../utils/geometryAndAlgorithms';

export interface AiMathEvalResult {
  expression: string;
  latex: string;
  verticalLatex?: string;
  formattedResult: string;
  isVerticalColumn: boolean;
  hasTrailingEquals: boolean;
}

/**
 * Formats a vertical column arithmetic expression (e.g. `19.1 + 15.2 + 16.3 + 15.1`)
 * into a clean right-aligned KaTeX LaTeX array with Greek decimal commas (`{,}`) and horizontal sum bar (`\hline`).
 */
function buildVerticalColumnLatex(expression: string, formattedResult: string): string | undefined {
  const clean = expression
    .replace(/,/g, '.')
    .replace(/[×·]/g, '*')
    .replace(/[÷:]/g, '/')
    .trim();
  const tokenRe = /([+-]?\d+(?:\.\d+)?)|([+\-*/])/g;
  const nums: string[] = [];
  const ops: string[] = [];
  let m: RegExpExecArray | null;
  let expectNum = true;
  while ((m = tokenRe.exec(clean)) !== null) {
    if (expectNum && m[1]) {
      nums.push(m[1]);
      expectNum = false;
    } else if (!expectNum && m[2]) {
      ops.push(m[2]);
      expectNum = true;
    } else {
      return undefined;
    }
  }
  if (nums.length < 2 || ops.length !== nums.length - 1) return undefined;

  const fmtNum = (s: string) => s.replace('.', '{,}');
  const opLatex = (op: string) => (op === '*' ? '\\times' : op === '/' ? '\\div' : op);
  const allSameOp = ops.every((o) => o === ops[0]);

  const rows: string[] = [];
  if (allSameOp) {
    for (let i = 0; i < nums.length; i++) {
      if (i === nums.length - 1) {
        rows.push(`${opLatex(ops[0])}\\; ${fmtNum(nums[i])}`);
      } else {
        rows.push(fmtNum(nums[i]));
      }
    }
  } else {
    rows.push(fmtNum(nums[0]));
    for (let i = 1; i < nums.length; i++) {
      rows.push(`${opLatex(ops[i - 1])}\\; ${fmtNum(nums[i])}`);
    }
  }

  const resLatex = formattedResult.replace(/,/g, '{,}').replace(/\./g, '{,}');
  return `\\begin{array}{r} ${rows.join(' \\\\ ')} \\\\ \\hline ${resLatex} \\end{array}`;
}

/** Safe recursive-descent arithmetic evaluator (supports +, -, *, /, ^, sqrt(), parentheses). */
function evaluateSafeArithmetic(expr: string): number | null {
  const clean = expr
    .replace(/,/g, '.')
    .replace(/[×·]/g, '*')
    .replace(/[÷:]/g, '/')
    .replace(/\s+/g, '');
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
    const base = parseUnary();
    if (pos < clean.length && clean[pos] === '^') {
      pos++;
      const exp = parsePower();
      return Math.pow(base, exp);
    }
    return base;
  };

  const parseUnary = (): number => {
    if (clean[pos] === '+') {
      pos++;
      return parseUnary();
    }
    if (clean[pos] === '-') {
      pos++;
      return -parseUnary();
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

function formatGreekNumber(val: number): string {
  const rounded = Math.round(val * 1e6) / 1e6;
  return String(rounded).replace('.', ',');
}

/**
 * Evaluates a handwritten arithmetic expression, fraction, root, or vertical column
 * calculation using Gemini Vision OCR + deterministic JS arithmetic verification.
 */
export async function evaluateHandwrittenMathWithGemini(
  imageDataUrl: string,
  notebookTitle = ''
): Promise<AiMathEvalResult | null> {
  const apiKeys = getAllCandidateGeminiApiKeys();
  syncVisionQuotaWithActiveKeys(apiKeys);

  const compact = await downscaleImageDataUrlForVision(imageDataUrl);
  if (!compact) return null;

  const contextHint =
    notebookTitle && !/^(νέα\s+)?σημείωση\s*\d*$/i.test(notebookTitle.trim())
      ? ` (από σημείωση "${notebookTitle}")`
      : '';

  const parts: any[] = [
    {
      text: `Είσαι ακριβής αναγνώστης & υπολογιστής χειρόγραφων μαθηματικών πράξεων${contextHint}.
Διάβασε τη χειρόγραφη αριθμητική παράσταση, κλάσμα, ρίζα, δύναμη ή κάθετη πράξη (κάθετη πρόσθεση, αφαίρεση, πολλαπλασιασμός) στην εικόνα και υπολόγισε το ακριβές αποτέλεσμα.

Κανόνες:
1. Στην ελληνική γραφή, το κόμμα «,» μέσα σε αριθμό είναι δεκαδική υποδιαστολή (π.χ. 19,1 σημαίνει 19.1).
2. Στο πεδίο "expression", γράψε την παράσταση σε καθαρό ASCII με "." για δεκαδικά και τελεστές +, -, *, /, ^, sqrt(...), ( ), ώστε να υπολογίζεται αλγεβρικά (π.χ. "(sqrt(36) + 4) / (2 + 3)" ή "19.1 + 15.2 + 16.3 + 15.1").
3. Στο πεδίο "latex", γράψε την ίδια παράσταση σε έγκυρο KaTeX LaTeX ΧΩΡΙΣ εξωτερικά $$ και ΧΩΡΙΣ "=" στο τέλος (π.χ. "\\frac{\\sqrt{36} + 4}{2 + 3}"), χρησιμοποιώντας ελληνικό κόμμα "," για δεκαδικούς.
4. Στο πεδίο "result", δώσε το ακριβές αριθμητικό αποτέλεσμα με ελληνικό δεκαδικό κόμμα "," (π.χ. "2", "65,7", "-0,909091"), χωρίς περιττά μηδενικά στο τέλος.
5. Βάλε "isVerticalColumn": true ΜΟΝΟ αν πρόκειται για κάθετη πράξη (αριθμοί ο ένας κάτω από τον άλλο, συνήθως με οριζόντια γραμμή από κάτω), αλλιώς false.
6. Βάλε "hasTrailingEquals": true αν ο χρήστης έχει ήδη γράψει "=" στο τέλος, αλλιώς false.

Επέστρεψε ΑΥΣΤΗΡΑ έγκυρο JSON της μορφής:
{"expression": "...", "latex": "...", "result": "...", "isVerticalColumn": false, "hasTrailingEquals": false}
χωρίς κανένα άλλο κείμενο.`,
    },
    {
      inlineData: {
        mimeType: compact.mimeType,
        data: compact.base64,
      },
    },
  ];

  const candidateModels = getPrioritizedVisionModels();

  const tryWithModel = async (modelName: string, timeoutMs = 22000): Promise<AiMathEvalResult | null> => {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const cleanName = modelName.replace(/^models\//, '');
      const { ok, rawText } = await fetchVisionCompletionRawText(cleanName, parts, apiKeys, ctrl.signal);
      if (!ok || !rawText) return null;
      const parsed = safeParseVisionJson(rawText);
      const expr = typeof parsed?.expression === 'string' ? parsed.expression.trim() : '';
      const rawLatex = typeof parsed?.latex === 'string' ? parsed.latex.trim() : '';
      const rawRes = typeof parsed?.result === 'string' ? parsed.result.trim() : '';
      if (!expr && !rawRes) return null;

      // Prefer deterministic JS evaluation of the recognized expression to guarantee 0 arithmetic slips
      const deterministic = expr ? evaluateSafeArithmetic(expr) : null;
      const formattedResult =
        deterministic !== null
          ? formatGreekNumber(deterministic)
          : rawRes.replace(/\./g, ',').replace(/\s+/g, '');

      if (!formattedResult) return null;

      const cleanLatex = rawLatex
        .replace(/^\$\$?|\$\$?$/g, '')
        .replace(/\s*=\s*$/, '')
        .trim();

      const isVerticalColumn = Boolean(parsed?.isVerticalColumn);
      const verticalLatex =
        isVerticalColumn && expr ? buildVerticalColumnLatex(expr, formattedResult) : undefined;

      return {
        expression: (expr || rawRes).replace(/\./g, ','),
        latex: cleanLatex || (expr || rawRes).replace(/\./g, ','),
        verticalLatex,
        formattedResult,
        isVerticalColumn,
        hasTrailingEquals: Boolean(parsed?.hasTrailingEquals),
      };
    } catch {
      return null;
    } finally {
      window.clearTimeout(timer);
    }
  };

  return runVisionWithStaggeredHedge(candidateModels, tryWithModel, 1200, 22000);
}
