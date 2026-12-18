"""Symbolic & Arbitrary-Precision Mathematics Engine (SymPy + mpmath + NumPy + SciPy) for Mind."""

import math
import re
from typing import Any, Dict, List, Optional, Tuple
import mpmath
import numpy as np
import sympy as sp
from scipy import optimize as sp_opt, stats as sp_stats
from sympy.parsing.sympy_parser import (
    convert_xor,
    implicit_multiplication_application,
    parse_expr,
    standard_transformations,
)

TRANSFORMATIONS = standard_transformations + (
    implicit_multiplication_application,
    convert_xor,
)

SAFE_LOCALS: Dict[str, Any] = {
    "x": sp.Symbol("x", real=True),
    "y": sp.Symbol("y", real=True),
    "z": sp.Symbol("z", real=True),
    "t": sp.Symbol("t", real=True),
    "n": sp.Symbol("n", integer=True),
    "k": sp.Symbol("k", integer=True),
    "a": sp.Symbol("a", real=True),
    "b": sp.Symbol("b", real=True),
    "c": sp.Symbol("c", real=True),
    "theta": sp.Symbol("theta", real=True),
    "pi": sp.pi,
    "e": sp.E,
    "E": sp.E,
    "i": sp.I,
    "I": sp.I,
    "oo": sp.oo,
    "inf": sp.oo,
    "sin": sp.sin,
    "cos": sp.cos,
    "tan": sp.tan,
    "csc": sp.csc,
    "sec": sp.sec,
    "cot": sp.cot,
    "asin": sp.asin,
    "acos": sp.acos,
    "atan": sp.atan,
    "arcsin": sp.asin,
    "arccos": sp.acos,
    "arctan": sp.atan,
    "sinh": sp.sinh,
    "cosh": sp.cosh,
    "tanh": sp.tanh,
    "asinh": sp.asinh,
    "acosh": sp.acosh,
    "atanh": sp.atanh,
    "exp": sp.exp,
    "ln": sp.log,
    "log": sp.log,
    "log10": lambda v: sp.log(v, 10),
    "log2": lambda v: sp.log(v, 2),
    "sqrt": sp.sqrt,
    "cbrt": sp.cbrt,
    "abs": sp.Abs,
    "Abs": sp.Abs,
    "floor": sp.floor,
    "ceiling": sp.ceiling,
    "ceil": sp.ceiling,
    "factorial": sp.factorial,
    "gamma": sp.gamma,
    "zeta": sp.zeta,
    "erf": sp.erf,
    "binomial": sp.binomial,
    "gcd": sp.gcd,
    "lcm": sp.lcm,
    "phi": sp.GoldenRatio,
    "GoldenRatio": sp.GoldenRatio,
    "EulerGamma": sp.EulerGamma,
    "Catalan": sp.Catalan,
}


def normalize_math_text(raw: str) -> str:
    s = raw.strip()
    replacements = [
        ("π", "pi"),
        ("θ", "theta"),
        ("φ", "phi"),
        ("∞", "oo"),
        ("√", "sqrt"),
        ("×", "*"),
        ("·", "*"),
        ("÷", "/"),
        ("−", "-"),
        ("²", "^2"),
        ("³", "^3"),
        ("⁴", "^4"),
        ("≤", "<="),
        ("≥", ">="),
        ("≠", "!="),
    ]
    for old, new in replacements:
        s = s.replace(old, new)
    # Support e^x cleanly -> exp(x) or E^x
    s = re.sub(r"\be\^([A-Za-z0-9_]+|\([^)]+\))", r"exp(\1)", s)
    return s


def safe_parse(expr_str: str, extra_locals: Optional[Dict[str, Any]] = None) -> sp.Basic:
    loc = dict(SAFE_LOCALS)
    if extra_locals:
        loc.update(extra_locals)
    cleaned = normalize_math_text(expr_str)
    # Replace log(x, base) / standard log
    return parse_expr(cleaned, local_dict=loc, transformations=TRANSFORMATIONS, evaluate=True)


def eval_mpmath(expr: sp.Basic, precision: int = 50) -> Optional[str]:
    if expr.free_symbols:
        return None
    try:
        mpmath.mp.dps = max(15, min(precision, 120))
        val = expr.evalf(n=precision)
        if val.is_real is False and not val.has(sp.I):
            return str(val)
        return str(val)
    except Exception:
        return None


def _latex(expr: Any) -> str:
    try:
        return sp.latex(expr)
    except Exception:
        return str(expr)


def _sample_1d_plot(
    expr: sp.Expr,
    var: sp.Symbol,
    xmin: float = -8.0,
    xmax: float = 8.0,
    points: int = 420,
    name: str = "f(x)",
    color: str = "#7c3aed",
    fill: Optional[str] = None,
) -> Optional[Dict]:
    try:
        fn = sp.lambdify(var, expr, modules=["numpy"])
        xs = np.linspace(xmin, xmax, points)
        with np.errstate(all="ignore"):
            ys_raw = fn(xs)
        if np.isscalar(ys_raw):
            ys_raw = np.full_like(xs, float(ys_raw), dtype=float)
        ys_arr = np.asarray(ys_raw, dtype=np.complex128)
        ys_out: List[Optional[float]] = []
        for val in ys_arr:
            if np.isnan(val.real) or np.isinf(val.real) or abs(val.imag) > 1e-6 or abs(val.real) > 1e5:
                ys_out.append(None)
            else:
                ys_out.append(round(float(val.real), 6))
        trace: Dict[str, Any] = {
            "type": "scatter",
            "mode": "lines",
            "name": name,
            "x": [round(float(v), 5) for v in xs],
            "y": ys_out,
            "line": {"color": color, "width": 2.6},
        }
        if fill:
            trace["fill"] = fill
            trace["fillcolor"] = "rgba(124, 58, 237, 0.16)"
        return trace
    except Exception:
        return None


def _find_real_roots_numeric(expr: sp.Expr, var: sp.Symbol, xmin: float = -8.0, xmax: float = 8.0) -> List[float]:
    if expr.free_symbols - {var}:
        return []
    roots: List[float] = []
    if expr.is_polynomial(var):
        try:
            sols = sp.solve(expr, var)
            for s in sols:
                if s.is_real:
                    v = float(s.evalf())
                    if xmin <= v <= xmax:
                        roots.append(round(v, 5))
        except Exception:
            pass
    if not roots:
        try:
            fn = sp.lambdify(var, expr, modules=["numpy"])
            xs = np.linspace(xmin, xmax, 220)
            with np.errstate(all="ignore"):
                ys = np.real(fn(xs))
            for idx in range(len(xs) - 1):
                if np.isfinite(ys[idx]) and np.isfinite(ys[idx + 1]) and ys[idx] * ys[idx + 1] <= 0:
                    try:
                        r = float(sp_opt.brentq(lambda t: float(np.real(fn(t))), float(xs[idx]), float(xs[idx + 1])))
                        if xmin <= r <= xmax and all(abs(r - prev) > 1e-3 for prev in roots):
                            roots.append(round(r, 5))
                    except Exception:
                        pass
        except Exception:
            pass
    return sorted(roots)[:10]


def _differentiate_steps(expr: sp.Expr, var: sp.Symbol, order: int = 1) -> List[str]:
    steps: List[str] = [f"Differentiate f({var}) = {expr} with respect to {var}."]

    def explain(node: sp.Expr, depth: int = 0) -> None:
        if depth > 2:
            return
        if node.is_Add:
            steps.append(f"Apply Sum/Difference Rule: d/d{var} (u + v) = du/d{var} + dv/d{var} across {len(node.args)} terms.")
            for arg in node.args[:4]:
                explain(arg, depth + 1)
        elif node.is_Mul:
            const_factors = [a for a in node.args if not a.has(var)]
            var_factors = [a for a in node.args if a.has(var)]
            if const_factors and len(var_factors) == 1:
                steps.append(f"Apply Constant Multiple Rule to {sp.Mul(*const_factors)} · ({var_factors[0]}).")
                explain(var_factors[0], depth + 1)
            elif len(var_factors) >= 2:
                steps.append(f"Apply Product Rule: d/d{var}[u·v] = u'·v + u·v' on {var_factors[0]} and {sp.Mul(*var_factors[1:])}.")
        elif node.is_Pow:
            base, exp_part = node.as_base_exp()
            if exp_part.has(var) and not base.has(var):
                steps.append(f"Apply Exponential Rule: d/d{var}[a^u] = a^u · ln(a) · u' for {node}.")
            elif base == var and not exp_part.has(var):
                steps.append(f"Apply Power Rule: d/d{var}[{var}^n] = n·{var}^(n-1) for {node} → {sp.diff(node, var)}.")
            elif base.has(var) and not exp_part.has(var):
                steps.append(f"Apply Chain + Power Rule on ({base})^({exp_part}): multiply by {exp_part}·({base})^({exp_part - 1}) and d/d{var}({base}).")
        elif isinstance(node, sp.Function):
            inner = node.args[0]
            steps.append(f"Differentiate elementary function {type(node).__name__}({inner})" + (f" via Chain Rule with inner derivative d/d{var}({inner}) = {sp.diff(inner, var)}." if inner != var else "."))

    explain(expr)
    d1 = sp.simplify(sp.diff(expr, var))
    steps.append(f"Combine & simplify terms → f'({var}) = {d1}.")
    if order > 1:
        cur = d1
        for k in range(2, order + 1):
            cur = sp.simplify(sp.diff(cur, var))
            steps.append(f"Differentiate again for order-{k} derivative → f^({k})({var}) = {cur}.")
    return steps


def _integrate_steps(expr: sp.Expr, var: sp.Symbol, a: Optional[sp.Basic] = None, b: Optional[sp.Basic] = None) -> List[str]:
    steps: List[str] = [f"Integrate ∫ ({expr}) d{var}."]
    if expr.is_Add:
        steps.append(f"Apply Linearity of Integration: split into {len(expr.args)} additive terms.")
    elif expr.is_Mul and any(a_item.has(var) for a_item in expr.args) and sum(1 for a_item in expr.args if a_item.has(var)) >= 2:
        steps.append("Product of functions detected: evaluate via integration by parts (∫ u dv = uv − ∫ v du) or algebraic substitution.")
    elif expr.is_Pow and expr.base == var:
        steps.append(f"Apply Power Rule: ∫ {var}^n d{var} = {var}^(n+1)/(n+1) (n ≠ -1).")
    elif isinstance(expr, sp.Function):
        steps.append(f"Apply elementary antiderivative table / u-substitution for {type(expr).__name__}.")

    antideriv = sp.integrate(expr, var)
    steps.append(f"Symbolic antiderivative: F({var}) = {antideriv} + C.")
    if a is not None and b is not None:
        steps.append(f"Apply Fundamental Theorem of Calculus on [{a}, {b}]: F({b}) − F({a}).")
    return steps


def _to_roman(num: int) -> str:
    if not (0 < num < 4000):
        return "Out of standard range (1–3999)"
    vals = [(1000, "M"), (900, "CM"), (500, "D"), (400, "CD"), (100, "C"), (90, "XC"), (50, "L"), (40, "XL"), (10, "X"), (9, "IX"), (5, "V"), (4, "IV"), (1, "I")]
    out = []
    for v, sym in vals:
        while num >= v:
            out.append(sym)
            num -= v
    return "".join(out)


def _continued_fraction(expr: sp.Basic, terms: int = 10) -> str:
    try:
        cf = list(sp.continued_fraction_iterator(sp.nsimplify(expr) if expr.is_Rational else expr))
        sliced = []
        for idx, val in enumerate(cf):
            sliced.append(str(val))
            if idx >= terms - 1:
                break
        if len(sliced) >= 2:
            return f"[{sliced[0]}; {', '.join(sliced[1:])}" + (", ...]" if len(sliced) == terms else "]")
        return str(sliced)
    except Exception:
        try:
            f = float(expr.evalf())
            res = []
            for _ in range(terms):
                fl = math.floor(f)
                res.append(str(fl))
                rem = f - fl
                if abs(rem) < 1e-9:
                    break
                f = 1.0 / rem
            return f"[{res[0]}; {', '.join(res[1:])}]" if len(res) > 1 else f"[{res[0]}]"
        except Exception:
            return "N/A"


def _handle_number_properties(n_val: int) -> Dict:
    is_prime = sp.isprime(n_val)
    factors = sp.factorint(abs(n_val)) if n_val != 0 else {}
    factor_str = " × ".join(f"{p}^{e}" if e > 1 else str(p) for p, e in sorted(factors.items())) if factors else "0"
    divs = sp.divisors(abs(n_val)) if 0 < abs(n_val) <= 10**9 else []
    facts = []
    if is_prime:
        facts.append("Prime number")
    elif abs(n_val) > 1:
        facts.append("Composite number")
    if n_val == 1729:
        facts.append("Hardy–Ramanujan taxicab number: smallest integer expressible as sum of two cubes in two ways (1³+12³ = 9³+10³)")
    if n_val > 0 and math.isqrt(n_val) ** 2 == n_val:
        facts.append(f"Perfect square ({math.isqrt(n_val)}²)")
    if n_val >= 0 and (math.isqrt(5 * n_val * n_val + 4) ** 2 == 5 * n_val * n_val + 4 or math.isqrt(5 * n_val * n_val - 4) ** 2 == 5 * n_val * n_val - 4):
        facts.append("Fibonacci number")

    return {
        "domain": "Number Theory",
        "accent": "math",
        "input_interpretation": f"Integer analysis: {n_val:,}",
        "input_latex": str(n_val),
        "pods": [
            {
                "id": "result",
                "title": "Integer & Number Theory Properties",
                "type": "result",
                "primary": f"{n_val:,}" + (f" = {factor_str}" if abs(n_val) > 1 and not is_prime else (" (Prime)" if is_prime else "")),
                "latex": f"{n_val} = {factor_str}" if factors else str(n_val),
                "subtitle": " • ".join(facts) if facts else "Integer",
            },
            {
                "id": "bases",
                "title": "Number Bases & Representations",
                "type": "table",
                "headers": ["System", "Representation"],
                "rows": [
                    ["Decimal (Base 10)", f"{n_val:,}"],
                    ["Binary (Base 2)", bin(n_val)],
                    ["Octal (Base 8)", oct(n_val)],
                    ["Hexadecimal (Base 16)", hex(n_val).upper().replace("0X", "0x")],
                    ["Roman Numerals", _to_roman(n_val)],
                    ["Prime Factorization", factor_str],
                    ["Euler Totient φ(n)", str(sp.totient(abs(n_val))) if abs(n_val) > 0 else "N/A"],
                    ["Divisor Count / List", f"{len(divs)} divisors: {', '.join(map(str, divs[:16]))}{'...' if len(divs) > 16 else ''}" if divs else "Too large or 0"],
                ],
            },
        ],
    }


def _handle_matrix(q: str) -> Optional[Dict]:
    op = "analyze"
    body = q.strip()
    m_op = re.match(r"^(det|determinant|inv|inverse|eigenvalues|eigenvectors|rref|rank|transpose|trace)\s+(?:of\s+)?(.+)$", body, flags=re.IGNORECASE)
    if m_op:
        op = m_op.group(1).lower()
        body = m_op.group(2).strip()

    if not (body.startswith("[[") and body.endswith("]]")):
        return None

    try:
        parsed_rows = eval(body, {"__builtins__": {}}, {})  # safe list literal of numbers
        M = sp.Matrix(parsed_rows)
    except Exception:
        return None

    rows_n, cols_n = M.shape
    is_square = rows_n == cols_n
    rref_m, pivots = M.rref()

    pods: List[Dict[str, Any]] = []
    primary_latex = sp.latex(M)
    primary_text = f"{rows_n}×{cols_n} Matrix (Rank {M.rank()})"

    if op in ("det", "determinant") and is_square:
        det_val = sp.simplify(M.det())
        primary_text = f"det(A) = {det_val}"
        primary_latex = f"\\det{sp.latex(M)} = {sp.latex(det_val)}"
    elif op in ("inv", "inverse") and is_square:
        if M.det() != 0:
            inv_m = sp.simplify(M.inv())
            primary_text = f"A⁻¹ computed ({rows_n}×{cols_n})"
            primary_latex = f"{sp.latex(M)}^{{-1}} = {sp.latex(inv_m)}"
        else:
            primary_text = "Singular matrix (det = 0, inverse does not exist)"
    elif op in ("eigenvalues", "eigenvectors") and is_square:
        eigs = M.eigenvals()
        eig_str = ", ".join(f"{k} (mult. {v})" for k, v in eigs.items())
        primary_text = f"Eigenvalues: {eig_str}"
        primary_latex = "\\lambda \\in \\{" + ",\\; ".join(sp.latex(k) for k in eigs.keys()) + "\\}"
    elif op == "rref":
        primary_text = f"RREF Computed (Pivot columns: {list(pivots)})"
        primary_latex = f"\\operatorname{{rref}}{sp.latex(M)} = {sp.latex(rref_m)}"

    pods.append({
        "id": "result",
        "title": "Matrix Analysis Result",
        "type": "result",
        "primary": primary_text,
        "latex": primary_latex,
        "subtitle": f"Dimensions {rows_n}×{cols_n} • Rank = {M.rank()} • Nullity = {cols_n - M.rank()}",
    })

    matrix_rows: List[List[str]] = [
        ["Dimensions", f"{rows_n} × {cols_n}"],
        ["Rank / Nullity", f"rank = {M.rank()}, nullity = {cols_n - M.rank()}"],
        ["RREF (Row-Reduced)", f"$${sp.latex(rref_m)}$$"],
        ["Transpose Aᵀ", f"$${sp.latex(M.T)}$$"],
    ]
    if is_square:
        det_v = sp.simplify(M.det())
        tr_v = sp.simplify(M.trace())
        matrix_rows.extend([
            ["Determinant det(A)", f"$${sp.latex(det_v)}$$ (= {det_v})"],
            ["Trace tr(A)", f"$${sp.latex(tr_v)}$$ (= {tr_v})"],
        ])
        if det_v != 0:
            matrix_rows.append(["Inverse A⁻¹", f"$${sp.latex(sp.simplify(M.inv()))}$$"])
        try:
            lam = sp.Symbol("lambda")
            charpoly = sp.factor(M.charpoly(lam).as_expr())
            eigs = M.eigenvals()
            matrix_rows.append(["Characteristic Polynomial", f"$${sp.latex(charpoly)} = 0$$"])
            matrix_rows.append(["Eigenvalues", ", ".join(f"{k} (×{v})" for k, v in eigs.items())])
        except Exception:
            pass

    pods.append({
        "id": "matrix_props",
        "title": "Linear Algebra Decomposition",
        "type": "table",
        "headers": ["Property", "Exact Result"],
        "rows": matrix_rows,
    })

    steps = [
        f"Construct {rows_n}×{cols_n} matrix A over exact rational/symbolic ring.",
        f"Perform Gauss–Jordan elimination to obtain Reduced Row Echelon Form with {len(pivots)} pivot(s) at columns {list(pivots)}.",
    ]
    if is_square:
        steps.append(f"Compute determinant det(A) = {sp.simplify(M.det())} and trace tr(A) = {sp.simplify(M.trace())}.")
        steps.append("Solve characteristic equation det(A − λI) = 0 for eigenvalues.")

    pods.append({"id": "steps", "title": "Step-by-Step Linear Algebra", "type": "steps", "steps": steps})

    return {
        "domain": "Linear Algebra & Matrices",
        "accent": "math",
        "input_interpretation": f"Matrix operation ({op}): {rows_n}×{cols_n}",
        "input_latex": sp.latex(M),
        "pods": pods,
    }


def _handle_statistics(query: str) -> Optional[Dict]:
    ql = query.strip().lower()

    # Probability distributions
    m_norm = re.match(r"^(?:normal|gaussian)(?:\s+distribution)?(?:\s+mean\s*=?\s*([-+]?\d*\.?\d+))?(?:\s+(?:sd|std|sigma)\s*=?\s*([-+]?\d*\.?\d+))?$", ql)
    if m_norm:
        mu = float(m_norm.group(1)) if m_norm.group(1) else 0.0
        sd = max(1e-6, float(m_norm.group(2))) if m_norm.group(2) else 1.0
        xs = np.linspace(mu - 4 * sd, mu + 4 * sd, 240)
        pdf = sp_stats.norm.pdf(xs, loc=mu, scale=sd)
        cdf = sp_stats.norm.cdf(xs, loc=mu, scale=sd)
        return {
            "domain": "Statistics & Probability",
            "accent": "math",
            "input_interpretation": f"Normal (Gaussian) Distribution N(μ={mu}, σ²={sd**2:g})",
            "input_latex": f"X \\sim \\mathcal{{N}}(\\mu={mu},\\; \\sigma={sd})",
            "pods": [
                {
                    "id": "result",
                    "title": "Distribution Summary",
                    "type": "result",
                    "primary": f"Mean μ = {mu} • Std Dev σ = {sd}",
                    "latex": f"f(x) = \\frac{{1}}{{{sd}\\sqrt{{2\\pi}}}} \\exp\\!\\left(-\\frac{{(x-{mu})^2}}{{2({sd})^2}}\\right)",
                    "subtitle": f"68% within [{mu-sd:.3g}, {mu+sd:.3g}] • 95% within [{mu-1.96*sd:.3g}, {mu+1.96*sd:.3g}]",
                },
                {
                    "id": "plot",
                    "title": "Interactive PDF & CDF Curves",
                    "type": "plotly",
                    "plot_kind": "2d",
                    "data": [
                        {"type": "scatter", "mode": "lines", "name": "PDF f(x)", "x": xs.round(4).tolist(), "y": pdf.round(6).tolist(), "fill": "tozeroy", "line": {"color": "#7c3aed", "width": 2.5}},
                        {"type": "scatter", "mode": "lines", "name": "CDF F(x)", "x": xs.round(4).tolist(), "y": cdf.round(6).tolist(), "yaxis": "y2", "line": {"color": "#0891b2", "width": 2, "dash": "dot"}},
                    ],
                    "layout": {"title": f"Normal Distribution N({mu}, {sd}²)", "xaxis": {"title": "x"}, "yaxis": {"title": "Density f(x)"}, "yaxis2": {"title": "Cumulative P(X≤x)", "overlaying": "y", "side": "right"}},
                },
            ],
        }

    m_binom = re.match(r"^binomial(?:\s+distribution)?\s+n\s*=?\s*(\d+)\s+p\s*=?\s*(0?\.\d+|1|0)$", ql)
    if m_binom:
        n_val = min(100, max(1, int(m_binom.group(1))))
        p_val = float(m_binom.group(2))
        ks = np.arange(0, n_val + 1)
        pmf = sp_stats.binom.pmf(ks, n_val, p_val)
        return {
            "domain": "Statistics & Probability",
            "accent": "math",
            "input_interpretation": f"Binomial Distribution B(n={n_val}, p={p_val})",
            "input_latex": f"X \\sim \\operatorname{{Bin}}(n={n_val},\\; p={p_val})",
            "pods": [
                {
                    "id": "result",
                    "title": "Binomial Moments",
                    "type": "result",
                    "primary": f"E[X] = {n_val*p_val:.4g} • Var(X) = {n_val*p_val*(1-p_val):.4g}",
                    "subtitle": f"Std Dev σ = {math.sqrt(n_val*p_val*(1-p_val)):.4g}",
                },
                {
                    "id": "plot",
                    "title": "Probability Mass Function (PMF)",
                    "type": "plotly",
                    "plot_kind": "bar",
                    "data": [{"type": "bar", "name": "P(X = k)", "x": ks.tolist(), "y": pmf.round(6).tolist(), "marker": {"color": "#7c3aed"}}],
                    "layout": {"title": f"Binomial PMF (n={n_val}, p={p_val})", "xaxis": {"title": "Successes k"}, "yaxis": {"title": "Probability P(X=k)"}},
                },
            ],
        }

    m_pois = re.match(r"^poisson(?:\s+distribution)?\s+(?:lambda|lam|mu)\s*=?\s*([\d.]+)$", ql)
    if m_pois:
        lam = max(0.1, min(60.0, float(m_pois.group(1))))
        ks = np.arange(0, int(max(12, lam + 4 * math.sqrt(lam) + 3)))
        pmf = sp_stats.poisson.pmf(ks, lam)
        return {
            "domain": "Statistics & Probability",
            "accent": "math",
            "input_interpretation": f"Poisson Distribution Pois(λ = {lam:g})",
            "input_latex": f"X \\sim \\operatorname{{Pois}}(\\lambda = {lam:g})",
            "pods": [
                {
                    "id": "result",
                    "title": "Poisson Moments",
                    "type": "result",
                    "primary": f"E[X] = {lam:g} • Var(X) = {lam:g} • σ = {math.sqrt(lam):.4g}",
                    "latex": f"P(X = k) = \\frac{{{lam:g}^k e^{{-{lam:g}}}}}{{k!}}",
                },
                {
                    "id": "plot",
                    "title": "Poisson Probability Mass Function",
                    "type": "plotly",
                    "plot_kind": "bar",
                    "data": [{"type": "bar", "name": "P(X = k)", "x": ks.tolist(), "y": pmf.round(6).tolist(), "marker": {"color": "#7c3aed"}}],
                    "layout": {"title": f"Poisson PMF (λ = {lam:g})", "xaxis": {"title": "Events k"}, "yaxis": {"title": "Probability P(X=k)"}},
                },
            ],
        }

    # Linear regression: "fit (1,2), (2,4), (3,6)"
    if ql.startswith(("fit ", "regression ", "linear regression ")):
        pts = re.findall(r"\(\s*([-+]?\d*\.?\d+)\s*,\s*([-+]?\d*\.?\d+)\s*\)", query)
        if len(pts) >= 2:
            xs = np.array([float(a) for a, _ in pts])
            ys = np.array([float(b) for _, b in pts])
            res = sp_stats.linregress(xs, ys)
            x_line = np.linspace(float(xs.min()), float(xs.max()), 50)
            y_line = res.slope * x_line + res.intercept
            return {
                "domain": "Statistics — Linear Regression",
                "accent": "math",
                "input_interpretation": f"Ordinary Least Squares regression over {len(pts)} points",
                "input_latex": f"\\hat{{y}} = {res.slope:.5g}x + {res.intercept:.5g}",
                "pods": [
                    {
                        "id": "result",
                        "title": "Best-Fit Regression Line",
                        "type": "result",
                        "primary": f"y = {res.slope:.5g}x + {res.intercept:.5g}",
                        "latex": f"\\hat{{y}} = {res.slope:.5g}x {'+' if res.intercept >= 0 else '-'} {abs(res.intercept):.5g},\\quad R^2 = {res.rvalue**2:.5f}",
                        "subtitle": f"Pearson r = {res.rvalue:.5f} • R² = {res.rvalue**2:.5f} • p-value = {res.pvalue:.4g}",
                    },
                    {
                        "id": "plot",
                        "title": "Scatter & Least-Squares Regression Fit",
                        "type": "plotly",
                        "plot_kind": "2d",
                        "data": [
                            {"type": "scatter", "mode": "markers", "name": "Data Points", "x": xs.tolist(), "y": ys.tolist(), "marker": {"color": "#e11d48", "size": 9}},
                            {"type": "scatter", "mode": "lines", "name": "OLS Fit", "x": x_line.round(5).tolist(), "y": y_line.round(5).tolist(), "line": {"color": "#7c3aed", "width": 2.5}},
                        ],
                        "layout": {"title": f"Linear Fit (R² = {res.rvalue**2:.4f})", "xaxis": {"title": "x"}, "yaxis": {"title": "y"}},
                    },
                ],
            }

    # Sample summary statistics: "stats 12, 15, 18, 22, 25" or "mean 10 20 30 40"
    m_st = re.match(r"^(?:stats|statistics|mean|median|std|stdev|variance|summary)\s+(?:of\s+)?(.+)$", ql)
    if m_st:
        nums = [float(v) for v in re.findall(r"[-+]?\d*\.?\d+", m_st.group(1))]
        if len(nums) >= 2:
            arr = np.array(nums)
            mean_v = float(np.mean(arr))
            med_v = float(np.median(arr))
            std_s = float(np.std(arr, ddof=1))
            std_p = float(np.std(arr, ddof=0))
            q1, q3 = float(np.percentile(arr, 25)), float(np.percentile(arr, 75))
            return {
                "domain": "Statistics & Data Analysis",
                "accent": "math",
                "input_interpretation": f"Descriptive statistics for N = {len(nums)} observations",
                "input_latex": f"\\bar{{x}} = {mean_v:.5g},\\; s = {std_s:.5g},\\; \\text{{median}} = {med_v:.5g}",
                "pods": [
                    {
                        "id": "result",
                        "title": "Summary Statistics",
                        "type": "result",
                        "primary": f"Mean = {mean_v:.6g} • Median = {med_v:.6g} • s = {std_s:.6g}",
                        "subtitle": f"N = {len(nums)} • Range [{arr.min():g}, {arr.max():g}] • Sum = {arr.sum():g}",
                    },
                    {
                        "id": "table",
                        "title": "Distribution & Quartile Metrics",
                        "type": "table",
                        "headers": ["Statistic", "Value"],
                        "rows": [
                            ["Count (N)", str(len(nums))],
                            ["Sum (∑x)", f"{arr.sum():g}"],
                            ["Mean (x̄)", f"{mean_v:.8g}"],
                            ["Median (Q2)", f"{med_v:.8g}"],
                            ["Sample Std Dev (s)", f"{std_s:.8g}"],
                            ["Population Std Dev (σ)", f"{std_p:.8g}"],
                            ["Sample Variance (s²)", f"{std_s**2:.8g}"],
                            ["Q1 / Q3 / IQR", f"{q1:.6g} / {q3:.6g} / {q3-q1:.6g}"],
                            ["Skewness", f"{float(sp_stats.skew(arr)):.5f}"],
                        ],
                    },
                    {
                        "id": "plot",
                        "title": "Histogram & Box Distribution",
                        "type": "plotly",
                        "plot_kind": "histogram",
                        "data": [
                            {"type": "histogram", "name": "Frequency", "x": nums, "marker": {"color": "#7c3aed", "opacity": 0.85}},
                        ],
                        "layout": {"title": "Sample Histogram", "xaxis": {"title": "Value"}, "yaxis": {"title": "Frequency"}},
                    },
                ],
            }
    return None


def _handle_geometry(query: str) -> Optional[Dict]:
    ql = query.strip().lower()

    # Triangle with 3 sides: "triangle 3, 4, 5" or "triangle sides 5 6 7"
    m_tri = re.match(r"^triangle(?:\s+sides)?\s+([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)$", ql)
    if m_tri:
        a, b, c = float(m_tri.group(1)), float(m_tri.group(2)), float(m_tri.group(3))
        if a + b > c and a + c > b and b + c > a:
            s = (a + b + c) / 2.0
            area = math.sqrt(s * (s - a) * (s - b) * (s - c))
            A = math.degrees(math.acos((b**2 + c**2 - a**2) / (2 * b * c)))
            B = math.degrees(math.acos((a**2 + c**2 - b**2) / (2 * a * c)))
            C = 180.0 - A - B
            inradius = area / s
            circumradius = (a * b * c) / (4 * area)
            # Coordinates for triangle plot
            cx = (b**2 + c**2 - a**2) / (2 * c)
            cy = math.sqrt(max(0.0, b**2 - cx**2))
            return {
                "domain": "Euclidean Geometry",
                "accent": "math",
                "input_interpretation": f"Triangle with side lengths a={a:g}, b={b:g}, c={c:g}",
                "input_latex": f"\\triangle ABC:\\; a={a:g},\\; b={b:g},\\; c={c:g}",
                "pods": [
                    {
                        "id": "result",
                        "title": "Triangle Properties",
                        "type": "result",
                        "primary": f"Area = {area:.6g} • Perimeter = {a+b+c:g}",
                        "latex": f"A = \\sqrt{{s(s-a)(s-b)(s-c)}} = {area:.6g}",
                        "subtitle": f"Angles: {A:.2f}°, {B:.2f}°, {C:.2f}° • Inradius r = {inradius:.4g}, Circumradius R = {circumradius:.4g}",
                    },
                    {
                        "id": "plot",
                        "title": "Geometric Construction Diagram",
                        "type": "plotly",
                        "plot_kind": "2d",
                        "data": [
                            {"type": "scatter", "mode": "lines+markers+text", "x": [0, c, cx, 0], "y": [0, 0, cy, 0], "text": ["A", "B", "C", ""], "textposition": "top center", "fill": "toself", "fillcolor": "rgba(124, 58, 237, 0.14)", "line": {"color": "#7c3aed", "width": 3}, "name": "Triangle"},
                        ],
                        "layout": {"title": f"Triangle ({a:g}, {b:g}, {c:g})", "yaxis": {"scaleanchor": "x", "scaleratio": 1}},
                    },
                ],
            }

    m_circ = re.match(r"^circle(?:\s+radius|\s+r\s*=)?\s*([\d.]+)$", ql)
    if m_circ:
        r = sp.nsimplify(m_circ.group(1))
        area = sp.pi * r**2
        circ = 2 * sp.pi * r
        theta = np.linspace(0, 2 * np.pi, 180)
        rf = float(r.evalf())
        return {
            "domain": "Euclidean Geometry",
            "accent": "math",
            "input_interpretation": f"Circle of radius r = {r}",
            "input_latex": f"x^2 + y^2 = ({sp.latex(r)})^2",
            "pods": [
                {
                    "id": "result",
                    "title": "Circle Exact & Numeric Properties",
                    "type": "result",
                    "primary": f"Area = {area} ≈ {float(area.evalf()):.6g} • Circumference = {circ} ≈ {float(circ.evalf()):.6g}",
                    "latex": f"A = \\pi r^2 = {sp.latex(area)},\\quad C = 2\\pi r = {sp.latex(circ)}",
                    "subtitle": f"Diameter d = {2*rf:g}",
                },
                {
                    "id": "plot",
                    "title": "Geometric Plot",
                    "type": "plotly",
                    "plot_kind": "2d",
                    "data": [
                        {"type": "scatter", "mode": "lines", "x": (rf * np.cos(theta)).round(4).tolist(), "y": (rf * np.sin(theta)).round(4).tolist(), "fill": "toself", "fillcolor": "rgba(124,58,237,0.14)", "line": {"color": "#7c3aed", "width": 2.8}, "name": f"r = {rf:g}"}
                    ],
                    "layout": {"title": f"Circle (r = {rf:g})", "yaxis": {"scaleanchor": "x", "scaleratio": 1}},
                },
            ],
        }

    m_sph = re.match(r"^sphere(?:\s+radius|\s+r\s*=)?\s*([\d.]+)$", ql)
    if m_sph:
        r = sp.nsimplify(m_sph.group(1))
        vol = sp.Rational(4, 3) * sp.pi * r**3
        sa = 4 * sp.pi * r**2
        return {
            "domain": "Solid Geometry",
            "accent": "math",
            "input_interpretation": f"Sphere of radius r = {r}",
            "input_latex": f"x^2 + y^2 + z^2 = ({sp.latex(r)})^2",
            "pods": [
                {
                    "id": "result",
                    "title": "Sphere Volume & Surface Area",
                    "type": "result",
                    "primary": f"V = {vol} ≈ {float(vol.evalf()):.6g} • S = {sa} ≈ {float(sa.evalf()):.6g}",
                    "latex": f"V = \\frac{{4}}{{3}}\\pi r^3 = {sp.latex(vol)},\\quad S = 4\\pi r^2 = {sp.latex(sa)}",
                }
            ],
        }

    m_cone = re.match(r"^cone\s+r\s*=?\s*([\d.]+)\s+h\s*=?\s*([\d.]+)$", ql)
    if m_cone:
        r, h = sp.nsimplify(m_cone.group(1)), sp.nsimplify(m_cone.group(2))
        slant = sp.sqrt(r**2 + h**2)
        vol = sp.Rational(1, 3) * sp.pi * r**2 * h
        sa = sp.pi * r * (r + slant)
        return {
            "domain": "Solid Geometry",
            "accent": "math",
            "input_interpretation": f"Right circular cone (r = {r}, h = {h})",
            "input_latex": f"r = {sp.latex(r)},\\; h = {sp.latex(h)},\\; \\ell = {sp.latex(slant)}",
            "pods": [
                {
                    "id": "result",
                    "title": "Cone Volume & Surface Area",
                    "type": "result",
                    "primary": f"V = {vol} ≈ {float(vol.evalf()):.6g} • Total SA ≈ {float(sa.evalf()):.6g} • Slant ℓ = {slant}",
                    "latex": f"V = \\frac{{1}}{{3}}\\pi r^2 h = {sp.latex(vol)},\\quad S = \\pi r(r + \\ell) = {sp.latex(sp.simplify(sa))}",
                }
            ],
        }

    m_cyl = re.match(r"^cylinder\s+r\s*=?\s*([\d.]+)\s+h\s*=?\s*([\d.]+)$", ql)
    if m_cyl:
        r, h = sp.nsimplify(m_cyl.group(1)), sp.nsimplify(m_cyl.group(2))
        vol = sp.pi * r**2 * h
        sa = 2 * sp.pi * r * (r + h)
        return {
            "domain": "Solid Geometry",
            "accent": "math",
            "input_interpretation": f"Right circular cylinder (r = {r}, h = {h})",
            "input_latex": f"r = {sp.latex(r)},\\; h = {sp.latex(h)}",
            "pods": [
                {
                    "id": "result",
                    "title": "Cylinder Volume & Surface Area",
                    "type": "result",
                    "primary": f"V = {vol} ≈ {float(vol.evalf()):.6g} • S = {sa} ≈ {float(sa.evalf()):.6g}",
                    "latex": f"V = \\pi r^2 h = {sp.latex(vol)},\\quad S = 2\\pi r(r + h) = {sp.latex(sa)}",
                }
            ],
        }

    m_pyth = re.match(r"^pythagorean\s+([\d.]+)\s*[,\s]\s*([\d.]+)$", ql)
    if m_pyth:
        a, b = sp.nsimplify(m_pyth.group(1)), sp.nsimplify(m_pyth.group(2))
        c = sp.sqrt(a**2 + b**2)
        return {
            "domain": "Euclidean Geometry",
            "accent": "math",
            "input_interpretation": f"Pythagorean right triangle with legs a = {a}, b = {b}",
            "input_latex": f"c = \\sqrt{{{sp.latex(a)}^2 + {sp.latex(b)}^2}} = {sp.latex(c)}",
            "pods": [
                {
                    "id": "result",
                    "title": "Hypotenuse & Triangle Metrics",
                    "type": "result",
                    "primary": f"c = {c} (≈ {float(c.evalf()):.6g}) • Area = {float((a*b/2).evalf()):.6g}",
                    "latex": f"c = {sp.latex(c)}",
                }
            ],
        }
    return None


def try_math_query(query: str, precision: int = 50) -> Optional[Dict]:
    q = query.strip()
    ql = q.lower()
    if not q:
        return None

    # 1. Matrix queries
    mat_res = _handle_matrix(q)
    if mat_res:
        return mat_res

    # 2. Statistics & distributions
    stat_res = _handle_statistics(q)
    if stat_res:
        return stat_res

    # 3. Geometry
    geom_res = _handle_geometry(q)
    if geom_res:
        return geom_res

    # 4. Number theory keywords
    m_fib = re.match(r"^(?:fibonacci|fib)\s+(\d+)$", ql)
    if m_fib:
        idx = min(200, int(m_fib.group(1)))
        val = int(sp.fibonacci(idx))
        seq = [int(sp.fibonacci(k)) for k in range(1, min(idx, 25) + 1)]
        return {
            "domain": "Number Theory — Sequences",
            "accent": "math",
            "input_interpretation": f"Fibonacci number F_{idx}",
            "input_latex": f"F_{{{idx}}} = {val}",
            "pods": [
                {"id": "result", "title": f"F_{idx}", "type": "result", "primary": f"{val:,}", "subtitle": f"Ratio F_{idx}/F_{idx-1} ≈ {val/int(sp.fibonacci(idx-1)):.10f}" if idx > 1 else ""},
                {"id": "plot", "title": "Fibonacci Growth (Log Scale)", "type": "plotly", "plot_kind": "bar", "data": [{"type": "bar", "x": list(range(1, len(seq) + 1)), "y": seq, "marker": {"color": "#7c3aed"}}], "layout": {"title": "Fibonacci Sequence", "yaxis": {"type": "log", "title": "F_n"}}},
            ],
        }

    m_col = re.match(r"^collatz\s+(\d+)$", ql)
    if m_col:
        n_cur = max(1, int(m_col.group(1)))
        seq = [n_cur]
        while n_cur != 1 and len(seq) < 500:
            n_cur = n_cur // 2 if n_cur % 2 == 0 else 3 * n_cur + 1
            seq.append(n_cur)
        return {
            "domain": "Number Theory — Dynamical Systems",
            "accent": "math",
            "input_interpretation": f"Collatz (3n + 1) hailstone trajectory starting at {seq[0]}",
            "input_latex": f"n_0 = {seq[0]} \\to \\dots \\to 1\\; ({len(seq)-1}\\text{{ steps}})",
            "pods": [
                {"id": "result", "title": "Collatz Stopping Time", "type": "result", "primary": f"{len(seq)-1} steps • Peak value {max(seq):,}", "subtitle": f"Trajectory: {' → '.join(map(str, seq[:14]))}{' → ...' if len(seq) > 14 else ''}"},
                {"id": "plot", "title": "Hailstone Trajectory Plot", "type": "plotly", "plot_kind": "2d", "data": [{"type": "scatter", "mode": "lines+markers", "x": list(range(len(seq))), "y": seq, "line": {"color": "#7c3aed", "width": 2}, "marker": {"size": 5}}], "layout": {"title": f"Collatz Orbit for n = {seq[0]}", "xaxis": {"title": "Step k"}, "yaxis": {"title": "Value"}}},
            ],
        }

    m_prime_nth = re.match(r"^(?:prime|nth prime)\s+(\d+)$", ql)
    if m_prime_nth:
        n_idx = min(100000, max(1, int(m_prime_nth.group(1))))
        p_val = int(sp.prime(n_idx))
        return {
            "domain": "Number Theory — Primes",
            "accent": "math",
            "input_interpretation": f"The {n_idx}-th prime number",
            "input_latex": f"p_{{{n_idx}}} = {p_val}",
            "pods": [{"id": "result", "title": f"Prime #{n_idx:,}", "type": "result", "primary": f"{p_val:,}", "subtitle": f"Prime-counting π({p_val}) = {n_idx:,}"}],
        }

    m_isprime = re.match(r"^(?:is\s+(\d+)\s+prime\??|factorize\s+(\d+)|divisors\s+(?:of\s+)?(\d+))$", ql)
    if m_isprime:
        num = int(next(g for g in m_isprime.groups() if g is not None))
        return _handle_number_properties(num)

    # 5. ODEs (differential equations containing y' or dy/dx)
    if ("y'" in q or "dy/dx" in ql or ql.startswith(("ode ", "dsolve "))) and "=" in q:
        try:
            ode_raw = re.sub(r"^(?:solve|ode|dsolve)\s+", "", q, flags=re.IGNORECASE).strip()
            parts = [p.strip() for p in ode_raw.split(",")]
            eq_str = parts[0]
            x_sym = sp.Symbol("x", real=True)
            y_fn = sp.Function("y")
            # Convert y'' -> Derivative(y(x), x, 2), y' -> Derivative(y(x), x), y -> y(x)
            conv = normalize_math_text(eq_str)
            conv = conv.replace("dy/dx", "Derivative(y(x), x)")
            conv = conv.replace("y''", "Derivative(y(x), x, 2)")
            conv = conv.replace("y'", "Derivative(y(x), x)")
            conv = re.sub(r"\by\b(?!\s*\()", "y(x)", conv)
            lhs_s, rhs_s = conv.split("=", 1)
            loc = dict(SAFE_LOCALS)
            loc["y"] = y_fn
            loc["Derivative"] = sp.Derivative
            ode_eq = sp.Eq(parse_expr(lhs_s, local_dict=loc, transformations=TRANSFORMATIONS), parse_expr(rhs_s, local_dict=loc, transformations=TRANSFORMATIONS))

            ics = {}
            for cond in parts[1:]:
                m_ic = re.match(r"y('?)\(([^)]+)\)\s*=\s*(.+)", cond.strip())
                if m_ic:
                    deriv_order = len(m_ic.group(1))
                    pt = safe_parse(m_ic.group(2))
                    val = safe_parse(m_ic.group(3))
                    key = sp.Derivative(y_fn(x_sym), x_sym) if deriv_order == 1 else y_fn(pt)
                    if deriv_order == 1:
                        key = y_fn(x_sym).diff(x_sym).subs(x_sym, pt)
                    ics[key] = val

            sol = sp.dsolve(ode_eq, y_fn(x_sym), ics=ics if ics else None)
            sol_rhs = sp.simplify(sol.rhs)
            steps = [
                f"Parse ordinary differential equation: {sp.Eq(ode_eq.lhs, ode_eq.rhs)}.",
                "Identify linearity and order, then construct characteristic polynomial / integrating factor.",
                f"General symbolic solution: y(x) = {sol_rhs}.",
            ]
            if ics:
                steps.append(f"Apply initial condition(s) {parts[1:]} to determine integration constants.")

            traces = []
            free_consts = [s for s in sol_rhs.free_symbols if s != x_sym]
            if not free_consts:
                tr = _sample_1d_plot(sol_rhs, x_sym, -5, 5, name="y(x)")
                if tr:
                    traces.append(tr)
            else:
                colors = ["#7c3aed", "#0891b2", "#059669", "#e11d48", "#d97706"]
                for idx, c_val in enumerate([-2, -1, 0, 1, 2]):
                    subs_map = {c_sym: c_val for c_sym in free_consts}
                    tr = _sample_1d_plot(sol_rhs.subs(subs_map), x_sym, -5, 5, name=f"C={c_val}", color=colors[idx])
                    if tr:
                        traces.append(tr)

            pods: List[Dict[str, Any]] = [
                {"id": "result", "title": "Exact Differential Equation Solution", "type": "result", "primary": f"y(x) = {sol_rhs}", "latex": sp.latex(sol)},
                {"id": "steps", "title": "Step-by-Step ODE Derivation", "type": "steps", "steps": steps},
            ]
            if traces:
                pods.append({"id": "plot", "title": "Solution Curve(s)", "type": "plotly", "plot_kind": "2d", "data": traces, "layout": {"title": "ODE Solution Family", "xaxis": {"title": "x"}, "yaxis": {"title": "y(x)"}}})

            return {
                "domain": "Differential Equations",
                "accent": "math",
                "input_interpretation": f"Solve ODE: {eq_str}",
                "input_latex": sp.latex(ode_eq),
                "pods": pods,
            }
        except Exception:
            pass

    # 6. Calculus: Derivatives
    m_diff = re.match(
        r"^(?:d/d([a-z])|second derivative of|partial derivative of|derivative of|differentiate|diff)\s+(.+?)(?:\s+wrt\s+([a-z]))?$",
        ql,
    )
    if m_diff:
        is_second = ql.startswith("second derivative")
        var_name = m_diff.group(1) or m_diff.group(3) or "x"
        expr_raw = m_diff.group(2).strip()
        try:
            var_sym = sp.Symbol(var_name, real=True)
            expr = safe_parse(expr_raw, {var_name: var_sym})
            order = 2 if is_second else 1
            deriv = sp.simplify(sp.diff(expr, var_sym, order))
            steps = _differentiate_steps(expr, var_sym, order=order)
            is_univariate = not (expr.free_symbols - {var_sym})
            crit_pts = _find_real_roots_numeric(sp.diff(expr, var_sym), var_sym, -6, 6) if is_univariate else []

            traces = []
            if is_univariate:
                tr_f = _sample_1d_plot(expr, var_sym, -6, 6, name=f"f({var_name})", color="#94a3b8")
                tr_d = _sample_1d_plot(deriv, var_sym, -6, 6, name=f"f{'′′' if order==2 else '′'}({var_name})", color="#7c3aed")
                if tr_f:
                    traces.append(tr_f)
                if tr_d:
                    traces.append(tr_d)

            op_sym = "\\partial" if not is_univariate else "d"
            pods: List[Dict[str, Any]] = [
                {
                    "id": "result",
                    "title": f"{'Partial ' if not is_univariate else ('Second ' if order == 2 else '')}Derivative",
                    "type": "result",
                    "primary": f"{deriv}",
                    "latex": f"\\frac{{{op_sym}{f'^{order}' if order>1 else ''}}}{{{op_sym}{var_name}{f'^{order}' if order>1 else ''}}}\\left({sp.latex(expr)}\\right) = {sp.latex(deriv)}",
                    "subtitle": (f"Critical points f'({var_name})=0 near [-6,6]: {', '.join(map(str, crit_pts))}" if crit_pts else ("Exact symbolic partial derivative" if not is_univariate else "Exact symbolic derivative")),
                },
                {"id": "steps", "title": "Step-by-Step Differentiation Rules", "type": "steps", "steps": steps},
            ]
            if traces:
                pods.append({"id": "plot", "title": "Function vs Derivative Comparison", "type": "plotly", "plot_kind": "2d", "data": traces, "layout": {"title": f"f({var_name}) and Derivative", "xaxis": {"title": var_name}, "yaxis": {"title": "y"}}})

            return {
                "domain": "Calculus & Analysis",
                "accent": "math",
                "input_interpretation": f"{'Partial derivative' if not is_univariate else ('Second derivative' if order==2 else 'Derivative')} of {expr} with respect to {var_name}",
                "input_latex": f"\\frac{{{op_sym}}}{{{op_sym}{var_name}}}\\left({sp.latex(expr)}\\right)",
                "pods": pods,
            }
        except Exception:
            pass

    # 7. Calculus: Integrals
    m_int = re.match(
        r"^(?:integrate|integral of|antiderivative of|∫)\s+(.+?)(?:\s+d([a-z]))?(?:\s+from\s+([^\s]+)\s+to\s+([^\s]+))?$",
        ql,
    )
    if m_int:
        expr_raw = m_int.group(1).strip()
        var_name = m_int.group(2) or "x"
        a_str, b_str = m_int.group(3), m_int.group(4)
        # strip trailing dx if attached without bounds
        expr_raw = re.sub(r"\s*d([a-z])$", "", expr_raw)
        try:
            var_sym = sp.Symbol(var_name, real=True)
            expr = safe_parse(expr_raw, {var_name: var_sym})
            if a_str and b_str:
                a_val = safe_parse(a_str)
                b_val = safe_parse(b_str)
                res_exact = sp.simplify(sp.integrate(expr, (var_sym, a_val, b_val)))
                num_str = eval_mpmath(res_exact, precision=precision)
                if num_str is None and a_val.is_finite and b_val.is_finite:
                    mpmath.mp.dps = precision
                    f_num = sp.lambdify(var_sym, expr, modules=["mpmath"])
                    num_str = str(mpmath.quad(f_num, [float(a_val.evalf()), float(b_val.evalf())]))
                steps = _integrate_steps(expr, var_sym, a_val, b_val)
                steps.append(f"Definite value = {res_exact}" + (f" ≈ {num_str[:24]}" if num_str else ""))
                pods = [
                    {
                        "id": "result",
                        "title": "Definite Integral",
                        "type": "result",
                        "primary": f"{res_exact}" + (f" ≈ {num_str[:18]}" if num_str and str(res_exact) != num_str else ""),
                        "latex": f"\\int_{{{sp.latex(a_val)}}}^{{{sp.latex(b_val)}}} {sp.latex(expr)}\\,d{var_name} = {sp.latex(res_exact)}",
                        "precision_value": num_str,
                    },
                    {"id": "steps", "title": "Step-by-Step Integration", "type": "steps", "steps": steps},
                ]
                if a_val.is_real and b_val.is_real and a_val.is_finite and b_val.is_finite:
                    af, bf = float(a_val.evalf()), float(b_val.evalf())
                    pad = max(1.0, abs(bf - af) * 0.4)
                    tr_full = _sample_1d_plot(expr, var_sym, min(af, bf) - pad, max(af, bf) + pad, name=f"f({var_name})", color="#94a3b8")
                    tr_area = _sample_1d_plot(expr, var_sym, min(af, bf), max(af, bf), points=220, name="Shaded Area", color="#7c3aed", fill="tozeroy")
                    traces = [t for t in (tr_full, tr_area) if t]
                    if traces:
                        pods.append({"id": "plot", "title": "Area Under Curve Visualization", "type": "plotly", "plot_kind": "2d", "data": traces, "layout": {"title": f"Definite Integral on [{af:g}, {bf:g}]", "xaxis": {"title": var_name}, "yaxis": {"title": "f(x)"}}})
            else:
                antideriv = sp.integrate(expr, var_sym)
                steps = _integrate_steps(expr, var_sym)
                tr_f = _sample_1d_plot(expr, var_sym, -6, 6, name=f"Integrand f({var_name})", color="#94a3b8")
                tr_a = _sample_1d_plot(antideriv, var_sym, -6, 6, name=f"Antiderivative F({var_name})", color="#7c3aed")
                pods = [
                    {
                        "id": "result",
                        "title": "Indefinite Integral",
                        "type": "result",
                        "primary": f"{antideriv} + C",
                        "latex": f"\\int {sp.latex(expr)}\\,d{var_name} = {sp.latex(antideriv)} + C",
                    },
                    {"id": "steps", "title": "Step-by-Step Integration", "type": "steps", "steps": steps},
                ]
                traces = [t for t in (tr_f, tr_a) if t]
                if traces:
                    pods.append({"id": "plot", "title": "Integrand & Antiderivative Plot", "type": "plotly", "plot_kind": "2d", "data": traces, "layout": {"title": "Antiderivative Visualization", "xaxis": {"title": var_name}, "yaxis": {"title": "y"}}})

            return {
                "domain": "Calculus & Analysis",
                "accent": "math",
                "input_interpretation": f"Integral of {expr} d{var_name}",
                "input_latex": f"\\int {sp.latex(expr)}\\,d{var_name}",
                "pods": pods,
            }
        except Exception:
            pass

    # 8. Calculus: Limits
    m_lim = re.match(r"^(?:limit|lim)\s+(?:of\s+)?(.+?)\s+as\s+([a-z])\s*(?:->|to|approaches)\s*(.+)$", ql)
    if m_lim:
        try:
            expr_raw, var_name, target_raw = m_lim.group(1), m_lim.group(2), m_lim.group(3)
            var_sym = sp.Symbol(var_name, real=True)
            expr = safe_parse(expr_raw, {var_name: var_sym})
            target = safe_parse(target_raw)
            lim_val = sp.limit(expr, var_sym, target)
            lim_l = sp.limit(expr, var_sym, target, dir="-") if target.is_finite else lim_val
            lim_r = sp.limit(expr, var_sym, target, dir="+") if target.is_finite else lim_val
            steps = [
                f"Evaluate lim_({var_name} → {target}) {expr}.",
                f"Compute left-hand limit ({target}⁻) = {lim_l} and right-hand limit ({target}⁺) = {lim_r}.",
                f"Conclude bilateral limit = {lim_val}.",
            ]
            pods: List[Dict[str, Any]] = [
                {
                    "id": "result",
                    "title": "Exact Limit",
                    "type": "result",
                    "primary": str(lim_val),
                    "latex": f"\\lim_{{{var_name} \\to {sp.latex(target)}}} {sp.latex(expr)} = {sp.latex(lim_val)}",
                    "subtitle": f"Left: {lim_l} • Right: {lim_r}",
                },
                {"id": "steps", "title": "Step-by-Step Limit Evaluation", "type": "steps", "steps": steps},
            ]
            if target.is_real and target.is_finite:
                tf = float(target.evalf())
                tr = _sample_1d_plot(expr, var_sym, tf - 4, tf + 4, name=f"f({var_name})")
                if tr:
                    pods.append({"id": "plot", "title": "Neighborhood Plot Around Limit Point", "type": "plotly", "plot_kind": "2d", "data": [tr], "layout": {"title": f"Behavior near {var_name} = {tf:g}"}})
            return {
                "domain": "Calculus & Analysis — Limits",
                "accent": "math",
                "input_interpretation": f"Limit of {expr} as {var_name} → {target}",
                "input_latex": f"\\lim_{{{var_name} \\to {sp.latex(target)}}} {sp.latex(expr)}",
                "pods": pods,
            }
        except Exception:
            pass

    # 9. Taylor / Maclaurin Series
    m_ser = re.match(r"^(?:taylor|maclaurin|series)\s+(?:series\s+)?(?:of\s+)?(.+?)(?:\s+around\s+([^\s]+))?(?:\s+order\s+(\d+))?$", ql)
    if m_ser:
        try:
            is_maclaurin = ql.startswith("maclaurin")
            expr = safe_parse(m_ser.group(1))
            var_sym = sorted(expr.free_symbols, key=lambda s: s.name)[0] if expr.free_symbols else sp.Symbol("x", real=True)
            pt = sp.Integer(0) if is_maclaurin or not m_ser.group(2) else safe_parse(m_ser.group(2))
            order = min(14, max(3, int(m_ser.group(3)))) if m_ser.group(3) else 7
            ser = sp.series(expr, var_sym, pt, order + 1)
            poly = ser.removeO()

            steps = [
                f"Expand {expr} around {var_sym} = {pt} using ∑ f^(k)({pt})/k! · ({var_sym} − {pt})^k." if pt != 0 else f"Compute Maclaurin expansion around {var_sym} = 0 using ∑ f^(k)(0)/k! · {var_sym}^k."
            ]
            deriv_cur = expr
            for k in range(min(order + 1, 6)):
                val_at_pt = sp.simplify(deriv_cur.subs(var_sym, pt))
                coeff = sp.simplify(val_at_pt / math.factorial(k))
                if coeff != 0:
                    steps.append(f"k = {k}: f^({k})({pt}) = {val_at_pt} → coefficient a_{k} = {coeff}.")
                deriv_cur = sp.diff(deriv_cur, var_sym)

            traces = []
            center_f = float(pt.evalf()) if pt.is_real else 0.0
            span = 2.0 if (expr.has(sp.log) or any(a.is_Pow and a.exp == sp.Rational(1, 2) for a in sp.preorder_traversal(expr)) or any(a.is_Pow and a.exp.is_negative for a in sp.preorder_traversal(expr))) else 4.0
            xmin_p, xmax_p = center_f - span, center_f + span
            tr_exact = _sample_1d_plot(expr, var_sym, xmin_p, xmax_p, name="Exact f(x)", color="#0f172a")
            if tr_exact:
                traces.append(tr_exact)
            overlay_orders = sorted({1, 3, order} - {0})
            palette = {1: "#f59e0b", 3: "#0891b2", order: "#7c3aed"}
            for ord_k in overlay_orders:
                p_k = sp.series(expr, var_sym, pt, ord_k + 1).removeO()
                tr_k = _sample_1d_plot(p_k, var_sym, xmin_p, xmax_p, name=f"Order {ord_k}", color=palette.get(ord_k, "#7c3aed"))
                if tr_k:
                    traces.append(tr_k)

            series_label = "Maclaurin" if pt == 0 else "Taylor"
            return {
                "domain": f"Calculus & Analysis — {series_label} Series",
                "accent": "math",
                "input_interpretation": f"{series_label} series expansion of {expr} around {var_sym} = {pt} (order {order})",
                "input_latex": sp.latex(ser),
                "pods": [
                    {"id": "result", "title": f"{series_label} Expansion (Order {order})", "type": "result", "primary": str(poly), "latex": f"{sp.latex(expr)} = {sp.latex(ser)}"},
                    {"id": "steps", "title": "Step-by-Step Coefficient Derivation", "type": "steps", "steps": steps},
                    {"id": "plot", "title": "Multi-Order Convergence Comparison", "type": "plotly", "plot_kind": "2d", "data": traces, "layout": {"title": f"Exact vs {series_label} Polynomials (Order 1, 3, {order})"}},
                ],
            }
        except Exception:
            pass

    # 10. Infinite or finite sums: "sum 1/n^2 for n=1 to oo"
    m_sum = re.match(r"^(?:sum|summation|∑)\s+(.+?)\s+(?:for|from)\s+([a-z])\s*=\s*([^\s]+)\s+to\s+([^\s]+)$", ql)
    if m_sum:
        try:
            expr_raw, v_name, lo_s, hi_s = m_sum.group(1), m_sum.group(2), m_sum.group(3), m_sum.group(4)
            v_sym = sp.Symbol(v_name, integer=True)
            expr = safe_parse(expr_raw, {v_name: v_sym})
            lo = safe_parse(lo_s)
            hi = safe_parse(hi_s)
            res = sp.simplify(sp.summation(expr, (v_sym, lo, hi)))
            num_str = eval_mpmath(res, precision)
            return {
                "domain": "Calculus & Discrete Math — Series",
                "accent": "math",
                "input_interpretation": f"Sum of {expr} for {v_name} = {lo} to {hi}",
                "input_latex": f"\\sum_{{{v_name}={sp.latex(lo)}}}^{{{sp.latex(hi)}}} {sp.latex(expr)} = {sp.latex(res)}",
                "pods": [{"id": "result", "title": "Exact Summation", "type": "result", "primary": f"{res}" + (f" ≈ {num_str[:18]}" if num_str else ""), "latex": f"\\sum_{{{v_name}={sp.latex(lo)}}}^{{{sp.latex(hi)}}} {sp.latex(expr)} = {sp.latex(res)}", "precision_value": num_str}],
            }
        except Exception:
            pass

    # 11. Explicit 3D surface plot: "plot3d ..." or "3d plot ..."
    m_3d = re.match(r"^(?:plot3d|3d\s+plot|surface)\s+(.+)$", ql)
    if m_3d:
        try:
            expr = safe_parse(m_3d.group(1))
            x_sym, y_sym = sp.Symbol("x", real=True), sp.Symbol("y", real=True)
            fn = sp.lambdify((x_sym, y_sym), expr, modules=["numpy"])
            grid = np.linspace(-4.5, 4.5, 44)
            X, Y = np.meshgrid(grid, grid)
            Z = np.real(fn(X, Y))
            Z = np.where(np.isfinite(Z) & (np.abs(Z) < 1e4), Z, np.nan)
            return {
                "domain": "Plotting & Graphics — 3D Surface",
                "accent": "math",
                "input_interpretation": f"3D surface plot of z = {expr}",
                "input_latex": f"z(x, y) = {sp.latex(expr)}",
                "pods": [
                    {"id": "result", "title": "3D Surface Equation", "type": "result", "primary": f"z = {expr}", "latex": f"z = {sp.latex(expr)}", "subtitle": "Drag to rotate, scroll to zoom in 3D space"},
                    {"id": "plot3d", "title": "Interactive 3D Surface & Contours", "type": "plotly", "plot_kind": "3d", "data": [{"type": "surface", "x": grid.round(3).tolist(), "y": grid.round(3).tolist(), "z": np.nan_to_num(Z, nan=0.0).round(4).tolist(), "colorscale": "Viridis", "contours": {"z": {"show": True, "usecolormap": True, "project": {"z": True}}}}], "layout": {"title": f"z = {expr}", "scene": {"xaxis": {"title": "x"}, "yaxis": {"title": "y"}, "zaxis": {"title": "z"}}}},
                ],
            }
        except Exception:
            pass

    # 12. Polar plot: "polar ..."
    m_pol = re.match(r"^(?:polar(?:\s+plot)?)\s+(?:r\s*=\s*)?(.+)$", ql)
    if m_pol:
        try:
            th = sp.Symbol("theta", real=True)
            expr = safe_parse(m_pol.group(1), {"theta": th})
            fn = sp.lambdify(th, expr, modules=["numpy"])
            thetas = np.linspace(0, 2 * np.pi, 400)
            rs = np.real(fn(thetas))
            xs = rs * np.cos(thetas)
            ys = rs * np.sin(thetas)
            return {
                "domain": "Plotting & Graphics — Polar",
                "accent": "math",
                "input_interpretation": f"Polar curve r(θ) = {expr}",
                "input_latex": f"r(\\theta) = {sp.latex(expr)}",
                "pods": [
                    {"id": "result", "title": "Polar Curve", "type": "result", "primary": f"r(θ) = {expr}", "latex": f"r(\\theta) = {sp.latex(expr)}"},
                    {"id": "plot", "title": "Polar & Cartesian Projection", "type": "plotly", "plot_kind": "2d", "data": [{"type": "scatter", "mode": "lines", "x": xs.round(4).tolist(), "y": ys.round(4).tolist(), "line": {"color": "#7c3aed", "width": 2.6}, "name": f"r = {expr}"}], "layout": {"title": f"Polar Plot: r = {expr}", "yaxis": {"scaleanchor": "x", "scaleratio": 1}}},
                ],
            }
        except Exception:
            pass

    # 13. Explicit 2D plot: "plot f(x), g(x)"
    m_p2 = re.match(r"^(?:plot|graph)\s+(.+)$", ql)
    if m_p2:
        raw_list = [p.strip() for p in m_p2.group(1).split(",") if p.strip()]
        x_sym = sp.Symbol("x", real=True)
        palette = ["#7c3aed", "#0891b2", "#e11d48", "#059669"]
        traces = []
        exprs = []
        for idx, item in enumerate(raw_list[:4]):
            try:
                clean_item = re.sub(r"^[yf]\(x\)\s*=\s*|^y\s*=\s*", "", item, flags=re.IGNORECASE)
                ex = safe_parse(clean_item)
                # Detect if 2 variables x, y -> redirect to 3d!
                if ex.free_symbols == {sp.Symbol("x", real=True), sp.Symbol("y", real=True)}:
                    return try_math_query(f"plot3d {clean_item}", precision=precision)
                exprs.append(ex)
                # If free parameter like a, b, sub defaults 1.0 for initial trace and attach interactive sliders!
                params = sorted([s for s in ex.free_symbols if s.name != "x"], key=lambda s: s.name)
                if params:
                    sub_ex = ex.subs({p: 1 for p in params})
                    tr = _sample_1d_plot(sub_ex, x_sym, -8, 8, name=str(ex), color=palette[idx % len(palette)])
                else:
                    tr = _sample_1d_plot(ex, x_sym, -8, 8, name=str(ex), color=palette[idx % len(palette)])
                if tr:
                    traces.append(tr)
            except Exception:
                pass

        if traces:
            # Check for interactive parameters on first expr
            params = sorted([s.name for s in exprs[0].free_symbols if s.name != "x"]) if exprs else []
            pods: List[Dict[str, Any]] = [
                {"id": "result", "title": "Function Plot", "type": "result", "primary": ", ".join(map(str, exprs)), "latex": ",\\; ".join(sp.latex(e) for e in exprs)},
                {
                    "id": "plot",
                    "title": "Interactive 2D Graph",
                    "type": "plotly",
                    "plot_kind": "2d",
                    "data": traces,
                    "interactive_expr": str(exprs[0]) if len(exprs) == 1 else None,
                    "interactive_params": params,
                    "layout": {"title": "Interactive Plot", "xaxis": {"title": "x"}, "yaxis": {"title": "y"}},
                },
            ]
            return {
                "domain": "Plotting & Graphics",
                "accent": "math",
                "input_interpretation": f"Plot {', '.join(map(str, exprs))}",
                "input_latex": ",\\; ".join(sp.latex(e) for e in exprs),
                "pods": pods,
            }

    # 14. Algebra: factor / expand / simplify
    m_alg = re.match(r"^(factor|expand|simplify|apart|partial fractions)\s+(.+)$", ql)
    if m_alg:
        op, raw_e = m_alg.group(1), m_alg.group(2)
        try:
            expr = safe_parse(raw_e)
            if op == "factor":
                res = sp.factor(expr)
                step_txt = f"Factor polynomial/rational expression {expr} over rationals → {res}."
            elif op == "expand":
                res = sp.expand(expr)
                step_txt = f"Expand products and powers in {expr} → {res}."
            elif op in ("apart", "partial fractions"):
                res = sp.apart(expr)
                step_txt = f"Decompose rational expression {expr} into partial fractions → {res}."
            else:
                res = sp.simplify(expr)
                step_txt = f"Simplify algebraic & trigonometric identities in {expr} → {res}."
            return {
                "domain": "Algebra",
                "accent": "math",
                "input_interpretation": f"{op.title()} {expr}",
                "input_latex": sp.latex(expr),
                "pods": [
                    {"id": "result", "title": f"{op.title()} Result", "type": "result", "primary": str(res), "latex": f"{sp.latex(expr)} = {sp.latex(res)}"},
                    {"id": "steps", "title": "Algebraic Transformation", "type": "steps", "steps": [f"Input expression: {expr}.", step_txt]},
                ],
            }
        except Exception:
            pass

    # 15. Equations & Systems of Equations: "solve ...", or any "lhs = rhs"
    is_solve = ql.startswith("solve ")
    eq_body = re.sub(r"^solve\s+", "", q, flags=re.IGNORECASE).strip()
    if "=" in eq_body or is_solve:
        try:
            parts = [p.strip() for p in eq_body.split(",") if p.strip()]
            eqs = []
            all_syms = set()
            for p in parts:
                if "=" in p:
                    l_s, r_s = p.split("=", 1)
                    l_e, r_e = safe_parse(l_s), safe_parse(r_s)
                    eqs.append(sp.Eq(l_e, r_e))
                    all_syms |= l_e.free_symbols | r_e.free_symbols
                else:
                    e_p = safe_parse(p)
                    eqs.append(sp.Eq(e_p, 0))
                    all_syms |= e_p.free_symbols

            syms = sorted(all_syms, key=lambda s: s.name)
            if len(eqs) == 1 and len(syms) <= 1:
                var_sym = syms[0] if syms else sp.Symbol("x", real=True)
                poly_expr = sp.simplify(eqs[0].lhs - eqs[0].rhs)
                sols = sp.solve(eqs[0], var_sym)
                steps = [f"Rewrite equation in standard form: {poly_expr} = 0."]
                try:
                    poly = sp.Poly(poly_expr, var_sym)
                    deg = poly.degree()
                    if deg == 1:
                        a_c, b_c = poly.all_coeffs()
                        steps.append(f"Linear equation {a_c}{var_sym} + ({b_c}) = 0 → isolate {var_sym} = {-b_c}/{a_c}.")
                    elif deg == 2:
                        a_c, b_c, c_c = poly.all_coeffs()
                        disc = sp.simplify(b_c**2 - 4 * a_c * c_c)
                        steps.append(f"Quadratic coefficients: a = {a_c}, b = {b_c}, c = {c_c}.")
                        steps.append(f"Compute discriminant Δ = b² − 4ac = ({b_c})² − 4({a_c})({c_c}) = {disc}.")
                        steps.append(f"Apply Quadratic Formula: {var_sym} = (−b ± √Δ) / (2a) = ({-b_c} ± √({disc})) / ({2*a_c}).")
                    elif deg >= 3:
                        steps.append(f"Factor degree-{deg} polynomial: {sp.factor(poly_expr)} = 0.")
                except Exception:
                    steps.append(f"Solve symbolically for {var_sym}.")

                steps.append("Solution set: " + ", ".join(f"{var_sym} = {s}" for s in sols) if sols else "No closed-form symbolic roots found.")
                sol_latex = ",\\quad ".join(f"{var_sym.name} = {sp.latex(s)}" for s in sols) if sols else "\\emptyset"
                sol_text = ", ".join(f"{var_sym.name} = {s}" for s in sols) if sols else "No algebraic solution"

                pods: List[Dict[str, Any]] = [
                    {"id": "result", "title": "Exact Solutions", "type": "result", "primary": sol_text, "latex": sol_latex},
                    {"id": "steps", "title": "Step-by-Step Equation Derivation", "type": "steps", "steps": steps},
                ]
                # Plot polynomial / function + real roots
                tr = _sample_1d_plot(poly_expr, var_sym, -8, 8, name=f"{poly_expr}")
                if tr:
                    traces = [tr]
                    real_roots = [float(s.evalf()) for s in sols if s.is_real]
                    if real_roots:
                        traces.append({"type": "scatter", "mode": "markers", "name": "Real Roots", "x": real_roots, "y": [0] * len(real_roots), "marker": {"color": "#e11d48", "size": 10}})
                    pods.append({"id": "plot", "title": "Function & Roots Plot", "type": "plotly", "plot_kind": "2d", "data": traces, "layout": {"title": f"Graph of {poly_expr} = 0", "xaxis": {"title": var_sym.name}, "yaxis": {"title": "y"}}})

                # If complex roots exist, plot Argand diagram
                complex_pts = [(float(sp.re(s).evalf()), float(sp.im(s).evalf()), str(s)) for s in sols if not s.is_real]
                if complex_pts:
                    pods.append({
                        "id": "complex_plot",
                        "title": "Complex Plane (Argand Diagram)",
                        "type": "plotly",
                        "plot_kind": "2d",
                        "data": [{"type": "scatter", "mode": "markers+text", "x": [p[0] for p in complex_pts], "y": [p[1] for p in complex_pts], "text": [p[2] for p in complex_pts], "textposition": "top center", "marker": {"color": "#0891b2", "size": 11}, "name": "Complex Roots"}],
                        "layout": {"title": "Roots in Complex Plane (ℂ)", "xaxis": {"title": "Re(z)"}, "yaxis": {"title": "Im(z)", "scaleanchor": "x", "scaleratio": 1}},
                    })

                return {
                    "domain": "Algebra — Equations",
                    "accent": "math",
                    "input_interpretation": f"Solve {eqs[0].lhs} = {eqs[0].rhs} for {var_sym}",
                    "input_latex": sp.latex(eqs[0]),
                    "pods": pods,
                }
            elif len(eqs) >= 2 and syms:
                sol_sys = sp.solve(eqs, syms, dict=True)
                sol_str = "; ".join(", ".join(f"{k}={v}" for k, v in d.items()) for d in sol_sys) if sol_sys else "No solution"
                sol_latex = ",\\; ".join(",\\; ".join(f"{k.name} = {sp.latex(v)}" for k, v in d.items()) for d in sol_sys)
                return {
                    "domain": "Algebra — Systems of Equations",
                    "accent": "math",
                    "input_interpretation": f"Solve system of {len(eqs)} equations",
                    "input_latex": "\\begin{cases} " + " \\\\ ".join(sp.latex(e) for e in eqs) + " \\end{cases}",
                    "pods": [
                        {"id": "result", "title": "System Solution", "type": "result", "primary": sol_str, "latex": sol_latex},
                        {"id": "steps", "title": "System Solving Steps", "type": "steps", "steps": [f"Equations: {'; '.join(str(e) for e in eqs)}.", f"Solve simultaneously for {[s.name for s in syms]}.", f"Result: {sol_str}."]},
                    ],
                }
        except Exception:
            pass

    # 16. Bare integer
    if re.fullmatch(r"[-+]?\d{1,18}", q):
        return _handle_number_properties(int(q))

    # 17. General symbolic expression evaluation / auto-plot!
    try:
        expr = safe_parse(q)
        syms = sorted(expr.free_symbols, key=lambda s: s.name)
        if not syms:
            simplified = sp.simplify(expr)
            num_str = eval_mpmath(simplified, precision=precision)
            cf = _continued_fraction(simplified)
            is_exact_int = simplified.is_Integer
            pods: List[Dict[str, Any]] = [
                {
                    "id": "result",
                    "title": "Exact & High-Precision Result",
                    "type": "result",
                    "primary": str(simplified) if (is_exact_int or num_str is None) else (f"{simplified} ≈ {num_str[:24]}" if str(simplified) != num_str else num_str[:28]),
                    "latex": f"{sp.latex(expr)} = {sp.latex(simplified)}" if expr != simplified else sp.latex(simplified),
                    "precision_value": num_str,
                    "subtitle": f"{precision}-digit decimal approximation • Continued fraction: {cf}",
                }
            ]
            if is_exact_int and abs(int(simplified)) < 10**18:
                num_pods = _handle_number_properties(int(simplified))["pods"]
                pods.append(num_pods[1])
            elif num_str:
                pods.append({
                    "id": "precision_pod",
                    "title": f"Arbitrary-Precision Decimal ({precision} Digits)",
                    "type": "table",
                    "headers": ["Representation", "Value"],
                    "rows": [
                        ["Exact Symbolic", f"$${sp.latex(simplified)}$$"],
                        [f"Decimal ({precision} digits)", num_str],
                        ["Continued Fraction", cf],
                    ],
                })
            return {
                "domain": "Mathematics — Exact Computation",
                "accent": "math",
                "input_interpretation": f"Evaluate {expr}",
                "input_latex": sp.latex(expr),
                "pods": pods,
            }
        elif len(syms) == 1:
            v = syms[0]
            fact = sp.factor(expr)
            deriv = sp.simplify(sp.diff(expr, v))
            integ = sp.integrate(expr, v)
            roots = _find_real_roots_numeric(expr, v, -8, 8)
            tr = _sample_1d_plot(expr, v, -8, 8, name=f"f({v.name}) = {expr}")
            pods = [
                {
                    "id": "result",
                    "title": "Mathematical Expression Analysis",
                    "type": "result",
                    "primary": f"f({v.name}) = {expr}",
                    "latex": f"f({v.name}) = {sp.latex(expr)}",
                    "subtitle": f"d/d{v.name} = {deriv} • ∫ = {integ}",
                },
                {
                    "id": "calculus_table",
                    "title": "Algebraic & Calculus Properties",
                    "type": "table",
                    "headers": ["Property", "Result"],
                    "rows": [
                        ["Factored Form", f"$${sp.latex(fact)}$$"],
                        ["Expanded Form", f"$${sp.latex(sp.expand(expr))}$$"],
                        [f"Derivative d/d{v.name}", f"$${sp.latex(deriv)}$$"],
                        [f"Indefinite Integral", f"$${sp.latex(integ)} + C$$"],
                        ["Real Roots in [-8, 8]", ", ".join(map(str, roots)) if roots else "None detected in [-8, 8]"],
                    ],
                },
            ]
            if tr:
                traces = [tr]
                if roots:
                    traces.append({"type": "scatter", "mode": "markers", "name": "Roots", "x": roots, "y": [0] * len(roots), "marker": {"color": "#e11d48", "size": 9}})
                pods.append({"id": "plot", "title": "Interactive 2D Graph", "type": "plotly", "plot_kind": "2d", "data": traces, "layout": {"title": f"y = {expr}", "xaxis": {"title": v.name}, "yaxis": {"title": "y"}}})
            return {
                "domain": "Mathematics — Function Analysis",
                "accent": "math",
                "input_interpretation": f"Analyze function f({v.name}) = {expr}",
                "input_latex": f"f({v.name}) = {sp.latex(expr)}",
                "pods": pods,
            }
        elif {s.name for s in syms} == {"x", "y"}:
            return try_math_query(f"plot3d {q}", precision=precision)
    except Exception:
        pass

    return None
