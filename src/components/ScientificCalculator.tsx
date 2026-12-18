import React, { useMemo, useState } from 'react';
import { Calculator, X, ArrowRight, RotateCcw, BookOpen, Delete } from 'lucide-react';

interface ScientificCalculatorProps {
  isOpen: boolean;
  onClose: () => void;
  onComputeInMind: (query: string) => void;
}

type Tok =
  | { type: 'num'; val: number }
  | { type: 'id'; val: string }
  | { type: 'op'; val: string };

function factorial(n: number): number {
  if (!Number.isFinite(n) || n < 0 || n > 170) return NaN;
  if (Math.abs(n - Math.round(n)) > 1e-9) return NaN;
  const k = Math.round(n);
  let res = 1;
  for (let i = 2; i <= k; i++) res *= i;
  return res;
}

function tokenizeMath(input: string): Tok[] {
  const s = input
    .replace(/\u00D7/g, '*')
    .replace(/\u00F7/g, '/')
    .replace(/\u2212/g, '-')
    .replace(/\u03C0/g, 'pi')
    .replace(/\u221A\s*\(/g, 'sqrt(')
    .replace(/\u221A([0-9.]+)/g, 'sqrt($1)');

  const raw: Tok[] = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if ((ch >= '0' && ch <= '9') || (ch === '.' && i + 1 < s.length && /[0-9]/.test(s[i + 1]))) {
      let j = i;
      while (j < s.length && /[0-9.]/.test(s[j])) j++;
      // Handle scientific notation 1.5e-6 or 1e+3 only when digit or +/- follows 'e'/'E'
      if (j < s.length && (s[j] === 'e' || s[j] === 'E')) {
        const afterE = s[j + 1];
        if (afterE && (/[0-9]/.test(afterE) || ((afterE === '+' || afterE === '-') && j + 2 < s.length && /[0-9]/.test(s[j + 2])))) {
          j++;
          if (s[j] === '+' || s[j] === '-') j++;
          while (j < s.length && /[0-9]/.test(s[j])) j++;
        }
      }
      const num = Number(s.slice(i, j));
      if (!Number.isFinite(num)) throw new Error(`Invalid number near "${s.slice(i, j)}"`);
      raw.push({ type: 'num', val: num });
      i = j;
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let j = i;
      while (j < s.length && /[a-zA-Z0-9_]/.test(s[j])) j++;
      raw.push({ type: 'id', val: s.slice(i, j).toLowerCase() });
      i = j;
      continue;
    }
    if (ch === '*' && s[i + 1] === '*') {
      raw.push({ type: 'op', val: '^' });
      i += 2;
      continue;
    }
    if ('+-*/^()!%,'.includes(ch)) {
      raw.push({ type: 'op', val: ch });
      i++;
      continue;
    }
    throw new Error(`Unsupported symbol "${ch}"`);
  }

  // Insert implicit multiplication: e.g. 2pi, 2(3), (2)(3), pi(2), 5!2, sin(x)cos(x)
  const CONSTS = new Set(['pi', 'e', 'tau', 'phi', 'ans', 'mem']);
  const isValueEnd = (t: Tok) =>
    t.type === 'num' ||
    (t.type === 'op' && (t.val === ')' || t.val === '!' || t.val === '%')) ||
    (t.type === 'id' && CONSTS.has(t.val));
  const isValueStart = (t: Tok) =>
    t.type === 'num' ||
    t.type === 'id' ||
    (t.type === 'op' && t.val === '(');

  const toks: Tok[] = [];
  for (let k = 0; k < raw.length; k++) {
    const cur = raw[k];
    if (toks.length > 0 && isValueEnd(toks[toks.length - 1]) && isValueStart(cur)) {
      toks.push({ type: 'op', val: '*' });
    }
    toks.push(cur);
  }
  return toks;
}

export function evaluateMathExpression(
  raw: string,
  degMode: boolean,
  ansValue: number,
  memValue: number
): { value?: number; formatted: string; error?: string } {
  const cleaned = raw.trim();
  if (!cleaned) return { value: 0, formatted: '0' };

  try {
    const toks = tokenizeMath(cleaned);
    let pos = 0;

    const toRad = (v: number) => (degMode ? (v * Math.PI) / 180 : v);
    const fromRad = (v: number) => (degMode ? (v * 180) / Math.PI : v);

    const peek = (): Tok | undefined => toks[pos];
    const consume = (): Tok => toks[pos++];

    const parseExpr = (): number => parseAddSub();

    const parseAddSub = (): number => {
      let left = parseMulDiv();
      while (true) {
        const t = peek();
        if (t?.type === 'op' && (t.val === '+' || t.val === '-')) {
          consume();
          const right = parseMulDiv();
          left = t.val === '+' ? left + right : left - right;
        } else {
          break;
        }
      }
      return left;
    };

    const parseMulDiv = (): number => {
      let left = parseUnary();
      while (true) {
        const t = peek();
        if (t?.type === 'op' && (t.val === '*' || t.val === '/')) {
          consume();
          const right = parseUnary();
          if (t.val === '/') {
            if (right === 0) throw new Error('Division by zero');
            left = left / right;
          } else {
            left = left * right;
          }
        } else {
          break;
        }
      }
      return left;
    };

    // Unary +/- wraps lower than postfix/exponentiation so -2^2 = -(2^2) = -4
    const parseUnary = (): number => {
      const t = peek();
      if (t?.type === 'op' && (t.val === '+' || t.val === '-')) {
        consume();
        const inner = parseUnary();
        return t.val === '-' ? -inner : inner;
      }
      return parsePower();
    };

    // Right-associative ^ (e.g. 2^3^2 = 512)
    const parsePower = (): number => {
      const base = parsePostfix();
      const t = peek();
      if (t?.type === 'op' && t.val === '^') {
        consume();
        const exp = parseUnary();
        return Math.pow(base, exp);
      }
      return base;
    };

    const parsePostfix = (): number => {
      let v = parsePrimary();
      while (true) {
        const t = peek();
        if (t?.type === 'op' && t.val === '!') {
          consume();
          v = factorial(v);
        } else if (t?.type === 'op' && t.val === '%') {
          consume();
          v = v / 100.0;
        } else {
          break;
        }
      }
      return v;
    };

    const applyFn = (name: string, args: number[]): number => {
      const x = args[0];
      if (x === undefined) throw new Error(`Missing argument for ${name}()`);
      switch (name) {
        case 'sin': return Math.sin(toRad(x));
        case 'cos': return Math.cos(toRad(x));
        case 'tan': return Math.tan(toRad(x));
        case 'csc': return 1 / Math.sin(toRad(x));
        case 'sec': return 1 / Math.cos(toRad(x));
        case 'cot': return 1 / Math.tan(toRad(x));
        case 'asin':
        case 'arcsin': return fromRad(Math.asin(x));
        case 'acos':
        case 'arccos': return fromRad(Math.acos(x));
        case 'atan':
        case 'arctan': return fromRad(Math.atan(x));
        case 'sinh': return Math.sinh(x);
        case 'cosh': return Math.cosh(x);
        case 'tanh': return Math.tanh(x);
        case 'ln': return Math.log(x);
        case 'log':
        case 'log10': return Math.log10(x);
        case 'log2': return Math.log2(x);
        case 'sqrt': return Math.sqrt(x);
        case 'cbrt': return Math.cbrt(x);
        case 'abs': return Math.abs(x);
        case 'exp': return Math.exp(x);
        case 'floor': return Math.floor(x);
        case 'ceil': return Math.ceil(x);
        case 'round': return Math.round(x);
        case 'fact': return factorial(x);
        case 'pow': return Math.pow(args[0], args[1] ?? 1);
        case 'max': return Math.max(...args);
        case 'min': return Math.min(...args);
        default: throw new Error(`Unknown function "${name}". Click Solve in Mind for symbolic math.`);
      }
    };

    const parsePrimary = (): number => {
      const t = peek();
      if (!t) throw new Error('Unexpected end of expression');
      if (t.type === 'num') {
        consume();
        return t.val;
      }
      if (t.type === 'op' && t.val === '(') {
        consume();
        const val = parseExpr();
        const close = peek();
        if (close?.type !== 'op' || close.val !== ')') throw new Error('Missing closing ")"');
        consume();
        return val;
      }
      if (t.type === 'id') {
        consume();
        const next = peek();
        if (next?.type === 'op' && next.val === '(') {
          consume();
          const args: number[] = [];
          if (!(peek()?.type === 'op' && peek()?.val === ')')) {
            args.push(parseExpr());
            while (peek()?.type === 'op' && peek()?.val === ',') {
              consume();
              args.push(parseExpr());
            }
          }
          const close = peek();
          if (close?.type !== 'op' || close.val !== ')') throw new Error(`Missing ")" after ${t.val}(`);
          consume();
          return applyFn(t.val, args);
        }
        if (t.val === 'pi') return Math.PI;
        if (t.val === 'e') return Math.E;
        if (t.val === 'tau') return 2 * Math.PI;
        if (t.val === 'phi') return (1 + Math.sqrt(5)) / 2;
        if (t.val === 'ans') return ansValue;
        if (t.val === 'mem') return memValue;
        throw new Error(`Variable "${t.val}" needs Solve Symbolically in Mind.`);
      }
      throw new Error(`Unexpected token "${t.val}"`);
    };

    const val = parseExpr();
    if (pos < toks.length) {
      throw new Error(`Unexpected trailing "${toks[pos].val}"`);
    }
    if (!Number.isFinite(val)) {
      return { formatted: 'Undefined', error: 'Result is undefined (NaN or Infinity).' };
    }
    const clean = Math.abs(val) < 1e-13 ? 0 : Number(val.toPrecision(12));
    return { value: clean, formatted: String(clean) };
  } catch (err) {
    return {
      formatted: '',
      error: err instanceof Error ? err.message : 'Check syntax or click Solve in Mind.',
    };
  }
}

const REFERENCE_SHEETS = [
  {
    group: 'Series & Expansions',
    items: [
      { label: 'e^x = Σ x^n / n!', query: 'maclaurin exp(x) order 7' },
      { label: 'cos(x) = 1 − x²/2! + x⁴/4! − …', query: 'maclaurin cos(x) order 8' },
      { label: 'sin(x) = x − x³/3! + x⁵/5! − …', query: 'taylor sin(x) around 0 order 7' },
      { label: 'tan(x) = x + x³/3 + 2x⁵/15 + …', query: 'maclaurin tan(x) order 7' },
      { label: 'ln(1+x) = x − x²/2 + x³/3 − …', query: 'maclaurin ln(1 + x) order 6' },
      { label: 'arctan(x) = x − x³/3 + x⁵/5 − …', query: 'maclaurin atan(x) order 9' },
      { label: 'Ramanujan 1/π infinite series', query: 'ramanujan pi 3' },
    ],
  },
  {
    group: 'Time Series & Field Graphs',
    items: [
      { label: 'Mauna Loa CO₂ Empirical Time Series', query: 'time series co2' },
      { label: 'Solar Sunspot 11-Year Cycle FFT', query: 'time series solar' },
      { label: "Slope Field: y' = x − y", query: "slope field y' = x - y" },
      { label: 'Vector Field: F(x,y) = (−y, x)', query: 'vector field (-y, x)' },
      { label: 'Surface Contour: z = x² − y²', query: 'contour x^2 - y^2' },
    ],
  },
  {
    group: 'Electronics & Physics Formulas',
    items: [
      { label: 'f₀ = 1 / (2π √(LC))  [1H, 15μF]', query: 'bode rlc R=100 L=1 C=15e-6' },
      { label: "Ohm's Law: V = I · R", query: 'ohms law V=12 R=4' },
      { label: 'Carnot Efficiency: η = 1 − T_c / T_h', query: 'carnot Tc=300 Th=600' },
      { label: 'Escape Velocity: v_e = √(2GM / R)', query: 'escape velocity Earth' },
    ],
  },
];

const KEYPAD_BUTTONS: { label: string; insert: string; kind?: 'fn' | 'op' | 'num' | 'action' }[] = [
  { label: 'sin', insert: 'sin(', kind: 'fn' },
  { label: 'cos', insert: 'cos(', kind: 'fn' },
  { label: 'tan', insert: 'tan(', kind: 'fn' },
  { label: '(', insert: '(', kind: 'fn' },
  { label: ')', insert: ')', kind: 'fn' },

  { label: 'asin', insert: 'asin(', kind: 'fn' },
  { label: 'acos', insert: 'acos(', kind: 'fn' },
  { label: 'atan', insert: 'atan(', kind: 'fn' },
  { label: 'ln', insert: 'ln(', kind: 'fn' },
  { label: 'log₁₀', insert: 'log10(', kind: 'fn' },

  { label: '√', insert: 'sqrt(', kind: 'fn' },
  { label: 'x²', insert: '^2', kind: 'fn' },
  { label: 'xʸ', insert: '^', kind: 'op' },
  { label: '1/x', insert: 'INV', kind: 'fn' },
  { label: 'n!', insert: '!', kind: 'fn' },

  { label: '10ˣ', insert: '10^', kind: 'fn' },
  { label: 'eˣ', insert: 'exp(', kind: 'fn' },
  { label: '±', insert: 'NEG', kind: 'fn' },
  { label: '%', insert: '%', kind: 'op' },
  { label: '÷', insert: '/', kind: 'op' },

  { label: '7', insert: '7', kind: 'num' },
  { label: '8', insert: '8', kind: 'num' },
  { label: '9', insert: '9', kind: 'num' },
  { label: 'π', insert: 'pi', kind: 'fn' },
  { label: '×', insert: '*', kind: 'op' },

  { label: '4', insert: '4', kind: 'num' },
  { label: '5', insert: '5', kind: 'num' },
  { label: '6', insert: '6', kind: 'num' },
  { label: 'e', insert: 'e', kind: 'fn' },
  { label: '−', insert: '-', kind: 'op' },

  { label: '1', insert: '1', kind: 'num' },
  { label: '2', insert: '2', kind: 'num' },
  { label: '3', insert: '3', kind: 'num' },
  { label: 'abs', insert: 'abs(', kind: 'fn' },
  { label: '+', insert: '+', kind: 'op' },

  { label: '0', insert: '0', kind: 'num' },
  { label: '.', insert: '.', kind: 'num' },
  { label: 'ANS', insert: 'ans', kind: 'fn' },
  { label: 'EE', insert: 'e', kind: 'fn' },
  { label: '=', insert: 'EVAL', kind: 'action' },
];

export const ScientificCalculator: React.FC<ScientificCalculatorProps> = ({
  isOpen,
  onClose,
  onComputeInMind,
}) => {
  const [expr, setExpr] = useState<string>('2 * pi * sqrt(1 * 15e-6)');
  const [degMode, setDegMode] = useState<boolean>(false);
  const [ans, setAns] = useState<number>(0);
  const [mem, setMem] = useState<number>(0);
  const [committedOut, setCommittedOut] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string>('');
  const [history, setHistory] = useState<{ expr: string; result: string }[]>([]);
  const [activeTab, setActiveTab] = useState<'calc' | 'formulas'>('calc');

  const liveEval = useMemo(
    () => evaluateMathExpression(expr, degMode, ans, mem),
    [expr, degMode, ans, mem]
  );

  if (!isOpen) return null;

  const commitEval = (text?: string) => {
    const target = text ?? expr;
    const res = evaluateMathExpression(target, degMode, ans, mem);
    if (res.error) {
      setErrMsg(res.error);
      setCommittedOut(null);
      return;
    }
    setErrMsg('');
    setCommittedOut(res.formatted);
    if (res.value !== undefined) setAns(res.value);
    setHistory((h) => [{ expr: target, result: res.formatted }, ...h.slice(0, 6)]);
  };

  const smartBackspace = () => {
    setCommittedOut(null);
    setErrMsg('');
    setExpr((prev) => {
      const mFn = prev.match(/[a-zA-Z0-9_]+\($/);
      if (mFn) return prev.slice(0, -mFn[0].length);
      return prev.slice(0, -1);
    });
  };

  const handleKeyPress = (btn: (typeof KEYPAD_BUTTONS)[number]) => {
    setErrMsg('');
    if (btn.insert === 'EVAL') {
      commitEval();
      return;
    }
    setCommittedOut(null);
    if (btn.insert === 'NEG') {
      setExpr((prev) => {
        const trimmed = prev.trim();
        if (!trimmed) return '-';
        if (trimmed.startsWith('-(') && trimmed.endsWith(')')) return trimmed.slice(2, -1);
        return `-(${trimmed})`;
      });
      return;
    }
    if (btn.insert === 'INV') {
      setExpr((prev) => (prev.trim() ? `1/(${prev.trim()})` : '1/'));
      return;
    }
    // Special handling for 'EE' button appending exponent notation cleanly
    if (btn.label === 'EE') {
      setExpr((prev) => (/[0-9)]$/.test(prev) ? `${prev}e` : `${prev}1e`));
      return;
    }
    setExpr((prev) => prev + btn.insert);
  };

  const displayedResult = committedOut ?? (liveEval.error ? '' : liveEval.formatted);

  return (
    <div className="calc-backdrop" role="dialog" aria-modal="true" aria-label="Scientific Calculator">
      <div className="calc-modal">
        <div className="calc-header">
          <div className="calc-title">
            <Calculator size={17} />
            <span>Scientific Calculator &amp; Reference</span>
          </div>
          <div className="calc-tabs">
            <button
              type="button"
              className={`calc-tab ${activeTab === 'calc' ? 'active' : ''}`}
              onClick={() => setActiveTab('calc')}
            >
              Calculator
            </button>
            <button
              type="button"
              className={`calc-tab ${activeTab === 'formulas' ? 'active' : ''}`}
              onClick={() => setActiveTab('formulas')}
            >
              <BookOpen size={13} />
              <span>Formula Sheet</span>
            </button>
          </div>
          <button type="button" className="calc-close" onClick={onClose} aria-label="Close calculator">
            <X size={18} />
          </button>
        </div>

        {activeTab === 'calc' ? (
          <div className="calc-body">
            <div className="calc-display-box">
              <div className="calc-mode-row">
                <button
                  type="button"
                  className={`calc-deg-btn ${!degMode ? 'active' : ''}`}
                  onClick={() => {
                    setDegMode(false);
                    setCommittedOut(null);
                  }}
                >
                  RAD
                </button>
                <button
                  type="button"
                  className={`calc-deg-btn ${degMode ? 'active' : ''}`}
                  onClick={() => {
                    setDegMode(true);
                    setCommittedOut(null);
                  }}
                >
                  DEG
                </button>
                <button type="button" className="calc-deg-btn" onClick={() => setMem(0)} title="Memory Clear">
                  MC
                </button>
                <button type="button" className="calc-deg-btn" onClick={() => setExpr((p) => `${p}${mem}`)} title="Memory Recall">
                  MR
                </button>
                <button
                  type="button"
                  className="calc-deg-btn"
                  onClick={() => {
                    if (liveEval.value !== undefined) setMem((m) => m + (liveEval.value ?? 0));
                  }}
                  title="Add current value to Memory"
                >
                  M+
                </button>
                <button
                  type="button"
                  className="calc-clear-btn"
                  onClick={() => {
                    setExpr('');
                    setCommittedOut('0');
                    setErrMsg('');
                  }}
                >
                  <RotateCcw size={12} /> C
                </button>
                <button type="button" className="calc-clear-btn" onClick={smartBackspace} title="Backspace">
                  <Delete size={12} />
                </button>
              </div>
              <input
                type="text"
                className="calc-input mono"
                value={expr}
                onChange={(e) => {
                  setExpr(e.target.value);
                  setCommittedOut(null);
                  setErrMsg('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    commitEval();
                  }
                }}
                placeholder="e.g. 2pi*sqrt(15e-6), sin(30), -2^2, 5!"
              />
              <div className="calc-output mono">
                {errMsg ? (
                  <span className="calc-err">{errMsg}</span>
                ) : liveEval.error && committedOut === null ? (
                  <span className="calc-preview-hint">{liveEval.error}</span>
                ) : (
                  `= ${displayedResult}`
                )}
              </div>
            </div>

            <div className="calc-keypad">
              {KEYPAD_BUTTONS.map((btn) => (
                <button
                  key={`${btn.label}-${btn.insert}`}
                  type="button"
                  className={`calc-key ${btn.kind ?? 'num'}`}
                  onClick={() => handleKeyPress(btn)}
                >
                  {btn.label}
                </button>
              ))}
            </div>

            <div className="calc-footer-actions">
              <button
                type="button"
                className="calc-mind-btn"
                onClick={() => {
                  if (!expr.trim()) return;
                  onComputeInMind(expr.trim());
                  onClose();
                }}
              >
                <span>Solve / Plot Symbolically in Mind</span>
                <ArrowRight size={14} />
              </button>
            </div>

            {history.length > 0 && (
              <div className="calc-history">
                <div className="calc-history-label">Recent Evaluations (ANS = {ans}, MEM = {mem})</div>
                {history.map((h, i) => (
                  <button
                    key={`${h.expr}-${i}`}
                    type="button"
                    className="calc-history-item mono"
                    onClick={() => {
                      setExpr(h.expr);
                      setCommittedOut(h.result);
                      setErrMsg('');
                    }}
                  >
                    <span>{h.expr}</span>
                    <strong>= {h.result}</strong>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="calc-formulas-pane">
            {REFERENCE_SHEETS.map((grp) => (
              <div key={grp.group} className="calc-ref-group">
                <h5>{grp.group}</h5>
                <div className="calc-ref-list">
                  {grp.items.map((item) => (
                    <button
                      key={item.query}
                      type="button"
                      className="calc-ref-item"
                      onClick={() => {
                        onComputeInMind(item.query);
                        onClose();
                      }}
                    >
                      <span className="mono">{item.label}</span>
                      <ArrowRight size={13} />
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
