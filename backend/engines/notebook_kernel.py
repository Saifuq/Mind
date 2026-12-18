"""Chained Multi-Cell Symbolic Computational Worksheet ('Mind Notebook Kernel')."""

import ast
import math
from typing import Any, Dict, List, Optional
import numpy as np
import sympy as sp

from backend.engines.math_engine import normalize_math_text

_ALLOWED_SYMPY_LOCALS: Dict[str, Any] = {
    "x": sp.Symbol("x", real=True),
    "y": sp.Symbol("y", real=True),
    "z": sp.Symbol("z", real=True),
    "t": sp.Symbol("t", real=True),
    "n": sp.Symbol("n", integer=True),
    "k": sp.Symbol("k", integer=True),
    "pi": sp.pi,
    "e": sp.E,
    "E": sp.E,
    "I": sp.I,
    "oo": sp.oo,
    "sin": sp.sin,
    "cos": sp.cos,
    "tan": sp.tan,
    "sec": sp.sec,
    "csc": sp.csc,
    "cot": sp.cot,
    "asin": sp.asin,
    "acos": sp.acos,
    "atan": sp.atan,
    "sinh": sp.sinh,
    "cosh": sp.cosh,
    "tanh": sp.tanh,
    "exp": sp.exp,
    "log": sp.log,
    "ln": sp.log,
    "sqrt": sp.sqrt,
    "Abs": sp.Abs,
    "abs": sp.Abs,
    "diff": sp.diff,
    "integrate": sp.integrate,
    "limit": sp.limit,
    "series": sp.series,
    "simplify": sp.simplify,
    "expand": sp.expand,
    "factor": sp.factor,
    "solve": sp.solve,
    "det": lambda m: sp.Matrix(m).det(),
    "Matrix": sp.Matrix,
    "N": lambda expr, digits=15: expr.evalf(int(digits)) if hasattr(expr, "evalf") else expr,
    "sum_expr": sp.summation,
    "factorial": sp.factorial,
}


_SAFE_AST_NODES = (
    ast.Expression,
    ast.BinOp,
    ast.UnaryOp,
    ast.Add,
    ast.Sub,
    ast.Mult,
    ast.Div,
    ast.Pow,
    ast.Mod,
    ast.USub,
    ast.UAdd,
    ast.Constant,
    ast.Name,
    ast.Load,
    ast.Call,
    ast.keyword,
    ast.Tuple,
    ast.List,
)


def _validate_ast(node: ast.AST) -> None:
    """Reject attribute access, subscripts, imports, lambdas, or non-math AST constructs."""
    for sub in ast.walk(node):
        if not isinstance(sub, _SAFE_AST_NODES):
            raise ValueError(f"Unsupported syntax in notebook cell: {type(sub).__name__}")
        if isinstance(sub, ast.Name) and sub.id.startswith("__"):
            raise ValueError("Protected identifier not allowed.")


def _eval_safe_expr(expr_str: str, env: Dict[str, Any]) -> Any:
    cleaned = normalize_math_text(expr_str).replace("^", "**")
    tree = ast.parse(cleaned, mode="eval")
    _validate_ast(tree)
    code_obj = compile(tree, "<mind-cell>", "eval")
    return eval(code_obj, {"__builtins__": {}}, env)


def _extract_plot_call(raw: str) -> Optional[Dict[str, Any]]:
    """Detect plot(expr1, expr2, (x, xmin, xmax)) or plot(expr, (x, xmin, xmax))."""
    s = raw.strip()
    if not s.startswith("plot(") or not s.endswith(")"):
        return None
    inner = s[5:-1].strip()
    return {"raw_args": inner}


def evaluate_notebook_cells(cells: List[Dict[str, str]]) -> List[Dict[str, Any]]:
    """Execute chained worksheet cells top-to-bottom sharing immutable variable bindings."""
    env: Dict[str, Any] = dict(_ALLOWED_SYMPY_LOCALS)
    results: List[Dict[str, Any]] = []

    for idx, cell in enumerate(cells[:24]):
        cid = str(cell.get("id", f"cell-{idx}"))
        code = (cell.get("code") or "").strip()
        if not code:
            results.append({"id": cid, "status": "empty", "text": "", "latex": "", "plot_traces": None})
            continue

        # Support multi-line cells sequentially
        lines = [ln.strip() for ln in code.splitlines() if ln.strip() and not ln.strip().startswith("#")]
        last_val: Any = None
        last_var: Optional[str] = None
        plot_traces = None
        err_msg: Optional[str] = None

        try:
            for ln in lines:
                plot_spec = _extract_plot_call(ln)
                if plot_spec:
                    parsed_tuple = _eval_safe_expr(f"({plot_spec['raw_args']},)", env)
                    items = list(parsed_tuple)
                    # Determine range tuple at end if present
                    var_sym = env["x"]
                    xmin, xmax = -6.0, 6.0
                    exprs: List[sp.Basic] = []
                    if items and isinstance(items[-1], tuple) and len(items[-1]) == 3:
                        r_var, r_min, r_max = items[-1]
                        if isinstance(r_var, sp.Symbol):
                            var_sym = r_var
                        xmin = float(sp.sympify(r_min).evalf())
                        xmax = float(sp.sympify(r_max).evalf())
                        exprs = [sp.sympify(e) for e in items[:-1]]
                    else:
                        exprs = [sp.sympify(e) for e in items]

                    xs = np.linspace(xmin, xmax, 220)
                    colors = ["#7c3aed", "#059669", "#e11d48", "#0891b2"]
                    traces: List[Dict[str, Any]] = []
                    for e_i, expr in enumerate(exprs[:4]):
                        fn = sp.lambdify(var_sym, expr, modules=["numpy"])
                        with np.errstate(all="ignore"):
                            ys_raw = fn(xs)
                            if np.isscalar(ys_raw):
                                ys_raw = np.full_like(xs, float(ys_raw), dtype=float)
                            ys = np.real(np.asarray(ys_raw, dtype=np.complex128))
                        y_clean = [
                            None if (math.isnan(float(v)) or math.isinf(float(v)) or abs(float(v)) > 1e4) else round(float(v), 5)
                            for v in ys
                        ]
                        traces.append({
                            "type": "scatter",
                            "mode": "lines",
                            "name": str(expr),
                            "x": xs.round(4).tolist(),
                            "y": y_clean,
                            "line": {"color": colors[e_i % len(colors)], "width": 2.4},
                        })
                    plot_traces = traces
                    last_val = exprs[0] if len(exprs) == 1 else sp.Tuple(*exprs)
                    continue

                if "=" in ln and not any(op in ln for op in ("==", "!=", "<=", ">=")):
                    lhs, rhs = ln.split("=", 1)
                    var_name = lhs.strip()
                    if not var_name.isidentifier() or var_name in ("diff", "integrate", "solve", "plot", "Matrix"):
                        raise ValueError(f"Invalid variable name '{var_name}'")
                    val = _eval_safe_expr(rhs.strip(), env)
                    env[var_name] = val
                    last_var = var_name
                    last_val = val
                else:
                    last_val = _eval_safe_expr(ln, env)
                    last_var = None

            if isinstance(last_val, (sp.Basic, sp.MatrixBase)):
                ltx = sp.latex(last_val)
                txt = str(last_val)
                if last_var:
                    ltx = f"{last_var} = {ltx}"
                    txt = f"{last_var} = {txt}"
            elif isinstance(last_val, list):
                ltx = sp.latex(last_val)
                txt = str(last_val)
            else:
                txt = str(last_val) if last_val is not None else "OK"
                ltx = sp.latex(sp.sympify(last_val)) if isinstance(last_val, (int, float)) else txt

            results.append({
                "id": cid,
                "status": "ok",
                "text": txt,
                "latex": ltx,
                "plot_traces": plot_traces,
            })
        except Exception as exc:
            err_msg = str(exc)
            results.append({
                "id": cid,
                "status": "error",
                "text": err_msg,
                "latex": "",
                "plot_traces": None,
            })

    return results
