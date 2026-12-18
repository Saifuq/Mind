"""Workbench Computational Engines: Linear Algebra Studio, Data/Curve-Fitting Scraper & Expanded Quiz Generator."""

import json
import math
import random
import re
from typing import Any, Dict, List, Optional, Tuple
import numpy as np
import sympy as sp
from scipy import stats as sp_stats


def _to_exact_scalar(val: float) -> sp.Basic:
    """Convert a float to an exact rational/integer when cleanly representable."""
    if abs(val) < 1e-12:
        return sp.Integer(0)
    if abs(val - round(val)) < 1e-9:
        return sp.Integer(int(round(val)))
    rat = sp.Rational(val).limit_denominator(1000)
    if abs(float(rat) - val) < 1e-6:
        return rat
    return sp.nsimplify(sp.Float(round(val, 8)), rational=True, tolerance=1e-6)


def _gauss_jordan_steps(M: sp.Matrix) -> List[Dict[str, str]]:
    """Trace explicit elementary row operations from M to RREF in LaTeX."""
    A = M.copy()
    rows, cols = A.shape
    steps: List[Dict[str, str]] = [
        {"op": "Initial matrix A", "latex": f"A = {sp.latex(A)}"}
    ]
    r = 0
    for c in range(cols):
        if r >= rows:
            break
        piv = None
        for i in range(r, rows):
            if sp.simplify(A[i, c]) != 0:
                piv = i
                break
        if piv is None:
            continue
        if piv != r:
            A.row_swap(r, piv)
            steps.append({
                "op": f"Swap R_{r + 1} ↔ R_{piv + 1}",
                "latex": f"R_{{{r + 1}}} \\leftrightarrow R_{{{piv + 1}}} \\implies {sp.latex(A)}",
            })
        pval = sp.simplify(A[r, c])
        if pval != 1:
            A.row_op(r, lambda v, _: sp.simplify(v / pval))
            steps.append({
                "op": f"Scale R_{r + 1} ← ({sp.sstr(sp.simplify(1 / pval))}) · R_{r + 1}",
                "latex": f"R_{{{r + 1}}} \\leftarrow \\left({sp.latex(sp.simplify(1 / pval))}\\right) R_{{{r + 1}}} \\implies {sp.latex(A)}",
            })
        for i in range(rows):
            if i == r:
                continue
            factor = sp.simplify(A[i, c])
            if factor != 0:
                A.row_op(i, lambda v, j: sp.simplify(v - factor * A[r, j]))
                sign_lbl = f"- ({sp.sstr(factor)})" if factor > 0 else f"+ ({sp.sstr(-factor)})"
                steps.append({
                    "op": f"Eliminate: R_{i + 1} ← R_{i + 1} {sign_lbl}·R_{r + 1}",
                    "latex": f"R_{{{i + 1}}} \\leftarrow R_{{{i + 1}}} - \\left({sp.latex(factor)}\\right) R_{{{r + 1}}} \\implies {sp.latex(A)}",
                })
        r += 1
    return steps[:14]


def analyze_linear_system(
    matrix_rows: List[List[float]],
    vector_b: Optional[List[float]] = None,
) -> Dict[str, Any]:
    """Compute exact SymPy RREF + steps, eigenvalues/eigenvectors, SVD, condition number, and Ax=b."""
    if not matrix_rows or not matrix_rows[0]:
        raise ValueError("Matrix must be non-empty.")
    m = len(matrix_rows)
    n = len(matrix_rows[0])
    if any(len(r) != n for r in matrix_rows) or m > 5 or n > 5:
        raise ValueError("Provide a valid rectangular matrix up to 5×5.")

    sym_rows = [[_to_exact_scalar(float(v)) for v in row] for row in matrix_rows]
    M = sp.Matrix(sym_rows)
    A_np = np.array(matrix_rows, dtype=float)

    rref_m, pivots = M.rref()
    rank = int(M.rank())
    nullity = int(n - rank)
    rref_steps = _gauss_jordan_steps(M)

    # SVD & Condition number via NumPy
    u_np, s_vals, vt_np = np.linalg.svd(A_np, full_matrices=False)
    s_list = [round(float(sv), 6) for sv in s_vals]
    s_min = float(np.min(s_vals)) if len(s_vals) else 0.0
    s_max = float(np.max(s_vals)) if len(s_vals) else 0.0
    cond_num: Optional[float] = round(s_max / s_min, 5) if s_min > 1e-10 else None

    out: Dict[str, Any] = {
        "rows": m,
        "cols": n,
        "matrix_latex": sp.latex(M),
        "rref_latex": sp.latex(rref_m),
        "transpose_latex": sp.latex(M.T),
        "pivots": list(pivots),
        "rank": rank,
        "nullity": nullity,
        "rref_steps": rref_steps,
        "singular_values": s_list,
        "condition_number": cond_num,
        "svd_u": np.round(u_np, 4).tolist(),
        "svd_vt": np.round(vt_np, 4).tolist(),
        "eigenvalues": [],
        "eigenvectors_numeric": [],
    }

    if m == n:
        det_val = sp.simplify(M.det())
        tr_val = sp.simplify(M.trace())
        out["det"] = str(det_val)
        out["det_numeric"] = float(det_val.evalf())
        out["det_latex"] = sp.latex(det_val)
        out["trace"] = str(tr_val)
        out["trace_latex"] = sp.latex(tr_val)
        if det_val != 0:
            out["inverse_latex"] = sp.latex(sp.simplify(M.inv()))

        lam = sp.Symbol("lambda")
        try:
            cp = sp.factor(M.charpoly(lam).as_expr())
            out["charpoly_latex"] = f"{sp.latex(cp)} = 0"
        except Exception:
            out["charpoly_latex"] = None

        eig_records = []
        eig_num_vecs = []
        try:
            for ev_val, mult, vecs in M.eigenvects():
                ev_c = complex(ev_val.evalf())
                v_latex_list = [sp.latex(sp.simplify(v)) for v in vecs]
                eig_records.append({
                    "value": str(sp.simplify(ev_val)),
                    "latex": sp.latex(sp.simplify(ev_val)),
                    "multiplicity": int(mult),
                    "vectors_latex": v_latex_list,
                    "real": round(ev_c.real, 5),
                    "imag": round(ev_c.imag, 5),
                })
                if abs(ev_c.imag) < 1e-7:
                    for vec in vecs:
                        v_arr = [round(float(sp.re(x).evalf()), 5) for x in vec]
                        eig_num_vecs.append({"lambda": round(ev_c.real, 4), "vec": v_arr})
        except Exception:
            eig_vals_np, eig_vecs_np = np.linalg.eig(A_np)
            for idx in range(len(eig_vals_np)):
                ev_c = complex(eig_vals_np[idx])
                v_col = [round(float(np.real(c)), 4) for c in eig_vecs_np[:, idx]]
                eig_records.append({
                    "value": f"{ev_c.real:.4g}" + (f" + {ev_c.imag:.4g}i" if abs(ev_c.imag) > 1e-6 else ""),
                    "latex": f"{ev_c.real:.4g}" + (f" {'+' if ev_c.imag >= 0 else '-'} {abs(ev_c.imag):.4g}i" if abs(ev_c.imag) > 1e-6 else ""),
                    "multiplicity": 1,
                    "vectors_latex": [],
                    "real": round(ev_c.real, 5),
                    "imag": round(ev_c.imag, 5),
                })
                if abs(ev_c.imag) < 1e-7:
                    eig_num_vecs.append({"lambda": round(ev_c.real, 4), "vec": v_col})

        out["eigenvalues"] = eig_records
        out["eigenvectors_numeric"] = eig_num_vecs

    # Solve A x = b when vector_b provided
    if vector_b is not None and len(vector_b) == m:
        b_sym = sp.Matrix([_to_exact_scalar(float(v)) for v in vector_b])
        b_np = np.array(vector_b, dtype=float)
        if m == n and sp.simplify(M.det()) != 0:
            x_sym = sp.simplify(M.LUsolve(b_sym))
            out["solve_status"] = "Exact unique solution"
            out["solution"] = [round(float(v.evalf()), 6) for v in x_sym]
            out["solution_latex"] = f"x = {sp.latex(x_sym)}"
            out["residual_norm"] = 0.0
        else:
            x_lstsq, _, _, _ = np.linalg.lstsq(A_np, b_np, rcond=None)
            res = float(np.linalg.norm(A_np @ x_lstsq - b_np))
            out["solve_status"] = "Least-squares minimum-norm fit" if res > 1e-6 else "Consistent system solution"
            out["solution"] = [round(float(v), 5) for v in x_lstsq]
            vec_ltx = "\\begin{bmatrix}" + " \\\\ ".join(f"{v:.4g}" for v in x_lstsq) + "\\end{bmatrix}"
            out["solution_latex"] = f"x_{{LS}} \\approx {vec_ltx}"
            out["residual_norm"] = round(res, 6)

    return out


def _extract_xy_from_raw(raw_text: str) -> Tuple[np.ndarray, np.ndarray, str]:
    """Parse JSON, HTML <table>, CSV/TSV, or plain numbers into sorted (x, y) arrays."""
    txt = raw_text.strip()
    if not txt:
        raise ValueError("Input data is empty.")

    # 1. Try JSON first
    if txt.startswith("[") or txt.startswith("{"):
        try:
            parsed = json.loads(txt)
            if isinstance(parsed, dict):
                for key in ("data", "points", "values", "series", "y"):
                    if key in parsed and isinstance(parsed[key], list):
                        parsed = parsed[key]
                        break
            if isinstance(parsed, list) and len(parsed) >= 3:
                if all(isinstance(v, (int, float)) for v in parsed):
                    ys = np.array(parsed, dtype=float)
                    return np.arange(len(ys), dtype=float), ys, "JSON numeric array"
                if all(isinstance(v, (list, tuple)) and len(v) >= 2 for v in parsed):
                    pts = sorted([(float(v[0]), float(v[1])) for v in parsed], key=lambda p: p[0])
                    return np.array([p[0] for p in pts]), np.array([p[1] for p in pts]), "JSON (x, y) pairs"
                if all(isinstance(v, dict) for v in parsed):
                    xs_l: List[float] = []
                    ys_l: List[float] = []
                    for i, obj in enumerate(parsed):
                        num_vals = [float(val) for val in obj.values() if isinstance(val, (int, float))]
                        if "x" in obj and "y" in obj:
                            xs_l.append(float(obj["x"]))
                            ys_l.append(float(obj["y"]))
                        elif len(num_vals) >= 2:
                            xs_l.append(num_vals[0])
                            ys_l.append(num_vals[1])
                        elif len(num_vals) == 1:
                            xs_l.append(float(i))
                            ys_l.append(num_vals[0])
                    if len(ys_l) >= 3:
                        return np.array(xs_l), np.array(ys_l), "JSON object records"
        except Exception:
            pass

    # 2. Try HTML table row extraction
    if "<tr" in txt.lower() or "<td" in txt.lower():
        rows_html = re.findall(r"<tr[^>]*>([\s\S]*?)</tr>", txt, flags=re.IGNORECASE)
        pairs: List[Tuple[float, float]] = []
        single_vals: List[float] = []
        for row_h in rows_html:
            cells = re.findall(r"<t[dh][^>]*>([\s\S]*?)</t[dh]>", row_h, flags=re.IGNORECASE)
            nums_in_row: List[float] = []
            for cell in cells:
                clean_c = re.sub(r"<[^>]+>", " ", cell).replace(",", "").strip()
                m_num = re.search(r"[-+]?\d+(?:\.\d+)?", clean_c)
                if m_num:
                    nums_in_row.append(float(m_num.group(0)))
            if len(nums_in_row) >= 2:
                pairs.append((nums_in_row[0], nums_in_row[-1]))
            elif len(nums_in_row) == 1:
                single_vals.append(nums_in_row[0])
        if len(pairs) >= 3:
            pairs.sort(key=lambda p: p[0])
            return np.array([p[0] for p in pairs]), np.array([p[1] for p in pairs]), "HTML <table> (x, y) scrape"
        if len(single_vals) >= 3:
            return np.arange(len(single_vals), dtype=float), np.array(single_vals), "HTML <table> series scrape"

    # 3. Line-by-line CSV / TSV / (x, y) pairs
    lines = [ln.strip() for ln in txt.splitlines() if ln.strip()]
    line_pairs: List[Tuple[float, float]] = []
    single_series: List[float] = []
    for ln in lines:
        cleaned = re.sub(r"[()\[\]]", " ", ln)
        parts = [p.strip() for p in re.split(r"[\t,;]+|\s+", cleaned) if p.strip()]
        nums: List[float] = []
        for p in parts:
            try:
                nums.append(float(p))
            except ValueError:
                pass
        if len(nums) >= 2 and len(lines) >= 3:
            line_pairs.append((nums[0], nums[1]))
        elif len(nums) == 1:
            single_series.append(nums[0])
        elif len(nums) > 2 and len(lines) < 3:
            single_series.extend(nums)

    if len(line_pairs) >= 3:
        line_pairs.sort(key=lambda p: p[0])
        return np.array([p[0] for p in line_pairs]), np.array([p[1] for p in line_pairs]), "2-Column CSV/XY dataset"
    if len(single_series) >= 3:
        return np.arange(len(single_series), dtype=float), np.array(single_series), "1D Sequence"

    # 4. Fallback: all floating tokens
    tokens = [float(v) for v in re.findall(r"[-+]?\d*\.?\d+(?:[eE][-+]?\d+)?", re.sub(r"<[^>]+>", " ", txt))]
    if len(tokens) < 3:
        raise ValueError("Need at least 3 numeric data points (CSV, HTML table, JSON, or numbers).")
    return np.arange(len(tokens), dtype=float), np.array(tokens, dtype=float), "Extracted numeric stream"


def _r2_and_rmse(y_true: np.ndarray, y_pred: np.ndarray) -> Tuple[float, float]:
    ss_res = float(np.sum((y_true - y_pred) ** 2))
    ss_tot = float(np.sum((y_true - np.mean(y_true)) ** 2))
    r2 = 1.0 - (ss_res / ss_tot) if ss_tot > 1e-12 else 1.0
    rmse = float(np.sqrt(ss_res / max(1, len(y_true))))
    return round(r2, 5), round(rmse, 5)


def analyze_dataset(
    raw_text: str = "",
    points: Optional[List[Dict[str, float]]] = None,
    poly_degree: int = 2,
    forecast_steps: int = 6,
) -> Dict[str, Any]:
    """Extract CSV/HTML/JSON series and fit Linear, Polynomial, Exponential, EMA & FFT spectrum."""
    if points and len(points) >= 3:
        pts_sorted = sorted(points, key=lambda p: float(p["x"]))
        x = np.array([float(p["x"]) for p in pts_sorted], dtype=float)
        y = np.array([float(p["y"]) for p in pts_sorted], dtype=float)
        source_type = "Custom interactive points"
    else:
        x, y, source_type = _extract_xy_from_raw(raw_text)

    n = len(x)
    deg = max(2, min(4, int(poly_degree), n - 1))
    f_steps = max(1, min(24, int(forecast_steps)))
    dx = float(np.median(np.diff(x))) if n > 1 else 1.0
    if not math.isfinite(dx) or dx <= 0:
        dx = 1.0
    x_future = np.array([x[-1] + (i + 1) * dx for i in range(f_steps)], dtype=float)
    x_grid = np.linspace(float(x[0]), float(x[-1]), min(180, max(50, n * 6)))

    models: List[Dict[str, Any]] = []

    # 1. Linear OLS + 95% confidence band
    reg = sp_stats.linregress(x, y)
    y_lin = reg.slope * x + reg.intercept
    r2_lin, rmse_lin = _r2_and_rmse(y, y_lin)
    y_lin_fut = reg.slope * x_future + reg.intercept
    lin_band = 1.96 * rmse_lin * np.sqrt(1.0 + 1.0 / n + ((x_future - np.mean(x)) ** 2) / max(1e-9, float(np.sum((x - np.mean(x)) ** 2))))
    models.append({
        "id": "linear",
        "name": f"Linear OLS (m={reg.slope:.4g})",
        "equation": f"y = {reg.slope:.4g}x + {reg.intercept:.4g}",
        "latex": f"\\hat{{y}} = {reg.slope:.4g}x {'+' if reg.intercept >= 0 else '-'} {abs(reg.intercept):.4g}",
        "r2": r2_lin,
        "rmse": rmse_lin,
        "residuals": np.round(y - y_lin, 5).tolist(),
        "curve_x": np.round(np.concatenate([x, x_future]), 4).tolist(),
        "curve_y": np.round(np.concatenate([y_lin, y_lin_fut]), 5).tolist(),
        "ci_upper": np.round(y_lin_fut + lin_band, 5).tolist(),
        "ci_lower": np.round(y_lin_fut - lin_band, 5).tolist(),
        "future_x": np.round(x_future, 4).tolist(),
    })

    # 2. Polynomial Fit (deg 2..4)
    coeffs = np.polyfit(x, y, deg)
    p_fn = np.poly1d(coeffs)
    y_poly = p_fn(x)
    r2_poly, rmse_poly = _r2_and_rmse(y, y_poly)
    terms_ltx = []
    for idx_c, c_val in enumerate(coeffs):
        pwr = deg - idx_c
        if pwr == 0:
            terms_ltx.append(f"{c_val:+.3g}")
        elif pwr == 1:
            terms_ltx.append(f"{c_val:+.3g}x")
        else:
            terms_ltx.append(f"{c_val:+.3g}x^{{{pwr}}}")
    poly_latex = "\\hat{y} = " + " ".join(terms_ltx).lstrip("+")
    models.append({
        "id": "poly",
        "name": f"Polynomial (deg {deg})",
        "equation": "deg-" + str(deg) + " polynomial fit",
        "latex": poly_latex,
        "r2": r2_poly,
        "rmse": rmse_poly,
        "residuals": np.round(y - y_poly, 5).tolist(),
        "curve_x": np.round(np.concatenate([x_grid, x_future]), 4).tolist(),
        "curve_y": np.round(np.concatenate([p_fn(x_grid), p_fn(x_future)]), 5).tolist(),
    })

    # 3. Exponential Fit (when y > 0)
    if np.all(y > 1e-9):
        log_reg = sp_stats.linregress(x, np.log(y))
        a_exp = float(np.exp(log_reg.intercept))
        b_exp = float(log_reg.slope)
        y_exp = a_exp * np.exp(np.clip(b_exp * x, -30, 30))
        r2_exp, rmse_exp = _r2_and_rmse(y, y_exp)
        y_exp_grid = a_exp * np.exp(np.clip(b_exp * x_grid, -30, 30))
        y_exp_fut = a_exp * np.exp(np.clip(b_exp * x_future, -30, 30))
        models.append({
            "id": "exp",
            "name": f"Exponential ({a_exp:.3g}·e^({b_exp:.3g}x))",
            "equation": f"y = {a_exp:.4g} * exp({b_exp:.4g}x)",
            "latex": f"\\hat{{y}} = {a_exp:.4g}\\,e^{{{b_exp:.4g}x}}",
            "r2": r2_exp,
            "rmse": rmse_exp,
            "residuals": np.round(y - y_exp, 5).tolist(),
            "curve_x": np.round(np.concatenate([x_grid, x_future]), 4).tolist(),
            "curve_y": np.round(np.concatenate([y_exp_grid, y_exp_fut]), 5).tolist(),
        })

    # 4. EMA Smoothing (alpha = 0.35)
    ema_vals = [float(y[0])]
    for i in range(1, n):
        ema_vals.append(0.35 * float(y[i]) + 0.65 * ema_vals[-1])
    ema_arr = np.array(ema_vals)
    r2_ema, rmse_ema = _r2_and_rmse(y, ema_arr)
    models.append({
        "id": "ema",
        "name": "EMA Smoothing (α = 0.35)",
        "equation": "EMA_t = 0.35·y_t + 0.65·EMA_{t-1}",
        "latex": "\\text{EMA}_t = 0.35 y_t + 0.65\\,\\text{EMA}_{t-1}",
        "r2": r2_ema,
        "rmse": rmse_ema,
        "residuals": np.round(y - ema_arr, 5).tolist(),
        "curve_x": np.round(x, 4).tolist(),
        "curve_y": np.round(ema_arr, 5).tolist(),
    })

    # 5. FFT Spectral Periodogram of detrended series
    detrended = y - y_lin
    freqs = np.fft.rfftfreq(n, d=dx)
    amps = (2.0 / n) * np.abs(np.fft.rfft(detrended))
    dom_idx = int(np.argmax(amps[1:])) + 1 if len(amps) > 1 else 0
    dom_freq = float(freqs[dom_idx]) if dom_idx > 0 else 0.0
    dom_period = round(1.0 / dom_freq, 3) if dom_freq > 1e-12 else None

    return {
        "source_type": source_type,
        "count": n,
        "x": np.round(x, 4).tolist(),
        "y": np.round(y, 5).tolist(),
        "stats": {
            "mean": round(float(np.mean(y)), 5),
            "std": round(float(np.std(y, ddof=1)) if n > 1 else 0.0, 5),
            "min": round(float(np.min(y)), 5),
            "max": round(float(np.max(y)), 5),
        },
        "models": models,
        "fft": {
            "freqs": np.round(freqs[1:], 5).tolist(),
            "amps": np.round(amps[1:], 5).tolist(),
            "dominant_freq": round(dom_freq, 5),
            "dominant_period": dom_period,
        },
    }


def generate_quiz_question(topic: str = "calculus") -> Dict[str, str]:
    """Generate fresh random STEM problems across 7 topics with exact answers and hints."""
    t = topic.lower().strip()
    if "algebra" in t:
        r1, r2 = random.sample([-5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6], 2)
        b = -(r1 + r2)
        c = r1 * r2
        x = sp.Symbol("x")
        expr = x**2 + b * x + c
        return {
            "topic": "Algebra",
            "question": f"Find the exact roots of {expr} = 0.",
            "latex": f"{sp.latex(expr)} = 0",
            "answer": f"x = {min(r1, r2)}, {max(r1, r2)}",
            "hint": f"Factor into (x - r1)(x - r2) or use discriminant b^2 - 4ac = {b**2 - 4*c}.",
            "compute_query": f"solve {expr} = 0",
        }
    if "chem" in t:
        rxns = [
            ("Fe + O2 -> Fe2O3", "4 Fe + 3 O2 -> 2 Fe2O3"),
            ("C3H8 + O2 -> CO2 + H2O", "C3H8 + 5 O2 -> 3 CO2 + 4 H2O"),
            ("N2 + H2 -> NH3", "N2 + 3 H2 -> 2 NH3"),
            ("Al + HCl -> AlCl3 + H2", "2 Al + 6 HCl -> 2 AlCl3 + 3 H2"),
        ]
        q_rxn, a_rxn = random.choice(rxns)
        return {
            "topic": "Chemistry",
            "question": f"Balance the chemical reaction: {q_rxn}",
            "latex": q_rxn.replace("->", "\\longrightarrow"),
            "answer": a_rxn,
            "hint": "Conserve atom counts for every element across reactants and products.",
            "compute_query": f"balance {q_rxn}",
        }
    if "phys" in t:
        kind = random.choice(["projectile", "kinetic", "escape"])
        if kind == "projectile":
            v0 = random.choice([20, 30, 40, 50])
            ang = random.choice([30, 45, 60])
            rng = (v0**2 * math.sin(math.radians(2 * ang))) / 9.81
            return {
                "topic": "Physics",
                "question": f"A projectile launches at v0 = {v0} m/s and angle {ang} deg (g = 9.81 m/s^2). What is its horizontal range (m)?",
                "latex": f"R = \\frac{{v_0^2 \\sin(2\\theta)}}{{g}},\\quad v_0={v0},\\;\\theta={ang}^\\circ",
                "answer": f"{rng:.2f} m",
                "hint": "Compute v0^2 * sin(2*theta) / 9.81.",
                "compute_query": f"projectile v={v0} angle={ang}",
            }
        if kind == "kinetic":
            m = random.choice([2, 4, 5, 10])
            v = random.choice([3, 6, 8, 12])
            ke = 0.5 * m * v**2
            return {
                "topic": "Physics",
                "question": f"Compute the kinetic energy (in Joules) of a {m} kg mass moving at {v} m/s.",
                "latex": f"K = \\frac{{1}}{{2}} m v^2,\\quad m={m}\\,\\text{{kg}},\\; v={v}\\,\\text{{m/s}}",
                "answer": f"{ke:g} J",
                "hint": "Use K = 0.5 * m * v^2.",
                "compute_query": f"0.5 * {m} * {v}^2",
            }
        beta = random.choice([0.6, 0.8])
        gamma = 1.0 / math.sqrt(1.0 - beta**2)
        return {
            "topic": "Physics",
            "question": f"Compute the Lorentz factor gamma at speed v = {beta}c.",
            "latex": f"\\gamma = \\frac{{1}}{{\\sqrt{{1 - (v/c)^2}}}},\\quad v/c = {beta}",
            "answer": f"{gamma:.4f}",
            "hint": "Compute 1 / sqrt(1 - beta^2). Notice 3-4-5 triangles simplify 0.6c and 0.8c!",
            "compute_query": f"lorentz {beta}c",
        }
    if "circuit" in t:
        kind = random.choice(["divider", "rc", "parallel"])
        if kind == "divider":
            vin = random.choice([5, 10, 12])
            r1 = random.choice([1000, 2000, 3000])
            r2 = random.choice([1000, 2000, 4000])
            vout = vin * r2 / (r1 + r2)
            return {
                "topic": "Circuits",
                "question": f"A series voltage divider has Vin = {vin} V, top R1 = {r1} ohm, bottom R2 = {r2} ohm. What is Vout across R2?",
                "latex": f"V_{{out}} = V_{{in}}\\frac{{R_2}}{{R_1 + R_2}} = {vin}\\cdot\\frac{{{r2}}}{{{r1}+{r2}}}",
                "answer": f"{vout:.3f} V",
                "hint": "Multiply Vin by R2 / (R1 + R2).",
                "compute_query": f"{vin} * {r2} / ({r1} + {r2})",
            }
        if kind == "rc":
            r = random.choice([100, 1000, 1590])
            c_uf = random.choice([1, 10])
            fc = 1.0 / (2 * math.pi * r * (c_uf * 1e-6))
            return {
                "topic": "Circuits",
                "question": f"Find the -3 dB cutoff frequency (Hz) of an RC filter with R = {r} ohm and C = {c_uf} uF.",
                "latex": f"f_c = \\frac{{1}}{{2\\pi R C}},\\quad R={r}\\,\\Omega,\\; C={c_uf}\\,\\mu\\text{{F}}",
                "answer": f"{fc:.2f} Hz",
                "hint": "Compute 1 / (2 * pi * R * C) with C in Farads (1 uF = 1e-6 F).",
                "compute_query": f"1 / (2 * pi * {r} * {c_uf}e-6)",
            }
        r = random.choice([20, 60, 120])
        req = r / 2.0
        return {
            "topic": "Circuits",
            "question": f"Two identical {r} ohm resistors are connected in parallel. What is Req?",
            "latex": f"R_{{eq}} = \\left(\\frac{{1}}{{{r}}} + \\frac{{1}}{{{r}}}\\right)^{{-1}}",
            "answer": f"{req:g} ohm",
            "hint": "Two equal resistors in parallel halve the single resistance.",
            "compute_query": f"1 / (1/{r} + 1/{r})",
        }
    if "diff" in t or "ode" in t:
        k = random.choice([2, 3, 4, 5])
        y0 = random.choice([1, 2, 3, 5])
        t_sym = sp.Symbol("x")
        ans = y0 * sp.exp(-k * t_sym)
        return {
            "topic": "Diff Eq",
            "question": f"Solve the IVP: y' + {k}*y = 0 with y(0) = {y0}.",
            "latex": f"\\frac{{dy}}{{dx}} + {k}y = 0,\\quad y(0) = {y0}",
            "answer": f"y(x) = {ans}",
            "hint": f"Separate variables or use integrating factor e^({k}x).",
            "compute_query": f"y' + {k}*y = 0, y(0)={y0}",
        }
    if "series" in t or "taylor" in t:
        a = random.choice([2, 3, 4])
        fn_pick = random.choice(["exp", "sin", "cos"])
        x = sp.Symbol("x")
        expr = sp.exp(a * x) if fn_pick == "exp" else sp.sin(a * x) if fn_pick == "sin" else sp.cos(a * x)
        poly = expr.series(x, 0, 4).removeO()
        return {
            "topic": "Series",
            "question": f"Find the Maclaurin polynomial up to x^3 for f(x) = {expr}.",
            "latex": f"T_3(x) \\text{{ for }} f(x) = {sp.latex(expr)}",
            "answer": str(poly),
            "hint": "Substitute ax into the standard Maclaurin expansion of e^u, sin(u), or cos(u).",
            "compute_query": f"maclaurin {expr} order 5",
        }
    # Default: Calculus
    a = random.choice([2, 3, 4, 5])
    n = random.choice([2, 3, 4])
    x = sp.Symbol("x")
    expr = a * x**n + random.choice([sp.sin(x), sp.cos(x), sp.exp(x)])
    deriv = sp.diff(expr, x)
    return {
        "topic": "Calculus",
        "question": f"Compute the derivative d/dx ({expr}).",
        "latex": f"\\frac{{d}}{{dx}}\\left({sp.latex(expr)}\\right)",
        "answer": str(deriv),
        "hint": "Apply Linearity + Power Rule d/dx[x^n] = n*x^(n-1) and elementary trig/exp derivatives.",
        "compute_query": f"d/dx {expr}",
    }
