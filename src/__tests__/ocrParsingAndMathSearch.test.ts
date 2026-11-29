import { describe, expect, it } from 'vitest';
import {
  convertPlainTextToMathLatex,
  formatGreekPseudocodeIfDetected,
  safeParseVisionJson,
  splitAndCleanMathLatexLines,
} from '../utils/geometryAndAlgorithms';
import {
  compileMathExprEvaluator,
  detectWaveTwoVarEquation,
  normalizeMathEquationForPlot,
} from '../stem-engines/mathGraphs/mathEquationParserAndEvaluator';
import {
  expandGreeklishAndKeyboardVariants,
  matchesNotebookSmartSearch,
  toGreekPhonetic,
} from '../utils/search/greekSmartNotebookSearch';
import type { Notebook } from '../types/note';

describe('OCR JSON Recovery, Math LaTeX Formatting, Wave Detection & Greek Smart Search', () => {
  it('parses clean JSON, fenced ```json blocks, and responses with trailing explanation in safeParseVisionJson', () => {
    expect(safeParseVisionJson('{"text":"Καλημέρα"}')).toEqual({ text: 'Καλημέρα' });
    expect(
      safeParseVisionJson('```json\n{"latex":"\\\\frac{x}{2} = 4"}\n```\nΟρίστε το αποτέλεσμα.')
    ).toEqual({ latex: '\\frac{x}{2} = 4' });
  });

  it('converts plain-text fractions, exponents, and subscripts into KaTeX LaTeX via convertPlainTextToMathLatex', () => {
    const latex = convertPlainTextToMathLatex('(x^2)/9 + y^3 = 1/8');
    expect(latex).toContain('\\frac');
    expect(latex).toContain('9');
    expect(latex).toContain('8');
  });

  it('splits multi-line MathOCR LaTeX environments cleanly in splitAndCleanMathLatexLines', () => {
    const raw = '\\begin{aligned}\n2x + 4 &= 10 \\\\\n\\Rightarrow x &= 3\n\\end{aligned}';
    const lines = splitAndCleanMathLatexLines(raw);
    expect(lines.length).toBe(2);
    expect(lines[0]).toContain('2x + 4');
    expect(lines[1]).toContain('x');
  });

  it('detects and auto-indents ΑΕΠΠ Greek pseudocode (ΓΛΩΣΣΑ) in formatGreekPseudocodeIfDetected', () => {
    const raw = [
      'ΑΛΓΟΡΙΘΜΟΣ Παράδειγμα',
      'ΔΙΑΒΑΣΕ χ',
      'ΑΝ χ > 0 ΤΟΤΕ',
      'ΕΜΦΑΝΙΣΕ χ',
      'ΤΕΛΟΣ_ΑΝ',
      'ΤΕΛΟΣ Παράδειγμα',
    ].join('\n');

    const res = formatGreekPseudocodeIfDetected(raw);
    expect(res.isPseudocode).toBe(true);
    expect(res.text).toContain('Διάβασε χ');
    expect(res.text).toContain('    Εμφάνισε χ');
    expect(res.text).toContain('Τέλος_αν');
  });

  it('normalizes plain text without turning prose notes into pseudocode', () => {
    const prose = 'Η διαφορά δυναμικού στα άκρα ενός αντιστάτη είναι ανάλογη της έντασης.';
    const res = formatGreekPseudocodeIfDetected(prose);
    expect(res.isPseudocode).toBe(false);
    expect(res.text).toBe(prose);
  });

  it('normalizes algebraic & Greek trigonometric equations for plotting and evaluates them accurately', () => {
    const norm = normalizeMathEquationForPlot('y = x² - 4');
    expect(norm).toContain('x^(2)');
    const rhs = norm.split('=')[1];
    const fn = compileMathExprEvaluator(rhs);
    expect(fn).not.toBeNull();
    expect(fn!(0, 0)).toBeCloseTo(-4, 5);
    expect(fn!(2, 0)).toBeCloseTo(0, 5);
    expect(fn!(3, 0)).toBeCloseTo(5, 5);

    const trigNorm = normalizeMathEquationForPlot('y = 2ημ(x)');
    const trigFn = compileMathExprEvaluator(trigNorm.split('=')[1]);
    expect(trigFn).not.toBeNull();
    expect(trigFn!(Math.PI / 2, 0)).toBeCloseTo(2, 4);
  });

  it('detects 2-variable travelling wave equations y = A ημ 2π(t/T - x/λ) for the wave diagram chooser', () => {
    const info = detectWaveTwoVarEquation('y = 4 ημ 2π (t/0.5 - x/2)');
    expect(info).not.toBeNull();
    expect(info?.isWaveXT).toBe(true);
    expect(info?.yVar).toBe('y');
    expect(info?.numAmp).toBe('4');
    expect(info?.isStanding).toBe(false);
  });

  it('detects standing wave equations y = 2A συν(2πx/λ) ημ(2πt/T)', () => {
    const info = detectWaveTwoVarEquation('y = 2A συν(2πx/λ) ημ(2πt/T)');
    expect(info).not.toBeNull();
    expect(info?.isWaveXT).toBe(true);
    expect(info?.isStanding).toBe(true);
  });

  it('folds Greek orthographic vowel/consonant homophones identically in toGreekPhonetic', () => {
    expect(toGreekPhonetic('Μύκητας')).toBe(toGreekPhonetic('μηκιτας'));
    expect(toGreekPhonetic('Φωτοσύνθεση')).toBe(toGreekPhonetic('φοτοσινθεσι'));
    expect(toGreekPhonetic('Ηφαίστειο')).toBe(toGreekPhonetic('ηφεστιο'));
  });

  it('expands Greeklish and wrong-keyboard-layout tokens into Greek equivalents', () => {
    const variants = expandGreeklishAndKeyboardVariants('uermokrasia');
    expect(variants).toContain('θερμοκρασια');
    const greeklish = expandGreeklishAndKeyboardVariants('hfaisteio');
    expect(greeklish).toContain('ηφαιστειο');
  });

  it('matches notebooks across accents, misspellings, tags, page texts, and Greeklish queries', () => {
    const nb: Notebook = {
      id: 'nb-phys',
      title: 'Ηλεκτρικό Κύκλωμα & Θερμοκρασία',
      folder: 'Φυσική',
      coverColor: '#1b2a4a',
      tags: ['αντίσταση', 'νόμος ωμ'],
      updatedAt: '2026-11-29T10:00:00.000Z',
      pages: [
        {
          id: 'p1',
          title: 'Σελίδα 1',
          template: 'grid',
          layers: [],
          strokes: [],
          images: [],
          tapes: [],
          texts: [
            {
              id: 't1',
              layerId: 'layer-1',
              x: 0,
              y: 0,
              text: 'Η φωτοσύνθεση στα φυτά και οι μύκητες.',
              color: '#000',
              fontSize: 18,
            },
          ],
        },
      ],
    };

    expect(matchesNotebookSmartSearch(nb, 'ηλεκτρικο κυκλωμα').matched).toBe(true);
    expect(matchesNotebookSmartSearch(nb, 'φοτοσινθεσι').matched).toBe(true);
    expect(matchesNotebookSmartSearch(nb, 'μηκιτασ').matched).toBe(true);
    const tagHit = matchesNotebookSmartSearch(nb, 'αντισταση');
    expect(tagHit.matched).toBe(true);
    expect(tagHit.matchedTags).toContain('αντίσταση');
    expect(matchesNotebookSmartSearch(nb, 'uermokrasia').matched).toBe(true);
    expect(matchesNotebookSmartSearch(nb, 'ολοκληρωμα τριγωνομετρια').matched).toBe(false);
  });
});
