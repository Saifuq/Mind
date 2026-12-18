"""Backend Frontiers Math Engines: Vector Calculus, Optimization/Lagrange, Discrete Math/RSA/Graph/K-Map."""

import math
import re
from typing import Any, Dict, List, Optional, Tuple
import numpy as np
import sympy as sp

from backend.engines.math_engine import safe_parse


def _split_components(raw: str) -> List[str]:
    cleaned = raw.strip()
    if (cleaned.startswith("(") and cleaned.endswith(")")) or (cleaned.startswith("[") and cleaned.endswith("]")):
        cleaned = cleaned[1:-1]
    parts: List[str] = []
    depth = 0
    start = 0
    for idx, ch in enumerate(cleaned):
        if ch in "([{":
            depth += 1
        elif ch in ")]}":
            depth = max(0, depth - 1)
        elif ch == "," and depth == 0:
            parts.append(cleaned[start:idx].strip())
            start = idx + 1
    parts.append(cleaned[start:].strip())
    return [p for p in parts if p]


def compute_vector_calculus(op: str, expr_text: str) -> Dict[str, Any]:
    """Compute SymPy grad, div, curl, jacobian, hessian, or line integral + 3D/2D field data."""
    x, y, z, t = sp.symbols("x y z t", real=True)
    locals_map = {"x": x, "y": y, "z": z, "t": t}
    kind = op.lower().strip()

    if kind in ("grad", "gradient", "hessian"):
        expr = safe_parse(expr_text, locals_map)
        vars_used = [v for v in (x, y, z) if v in expr.free_symbols] or [x, y]
        grad_vec = sp.Matrix([sp.simplify(sp.diff(expr, v)) for v in vars_used])
        if kind == "hessian":
            hess = sp.hessian(expr, vars_used)
            return {
                "op": "Hessian Matrix",
                "input_latex": f"f({','.join(str(v) for v in vars_used)}) = {sp.latex(expr)}",
                "result_latex": f"H_f = {sp.latex(hess)}",
                "primary": f"Hessian matrix {hess.shape[0]}×{hess.shape[1]}",
                "conservative": None,
                "steps": [
                    f"Scalar field f = {expr}",
                    "Compute all second-order partial derivatives ∂²f / (∂x_i ∂x_j).",
                    f"Gradient at critical points solves ∇f = 0 -> {list(grad_vec)}.",
                ],
                "field_plot": _sample_scalar_2d_plot(expr, x, y),
            }
        # Gradient
        return {
            "op": "Gradient ∇f",
            "input_latex": f"f({','.join(str(v) for v in vars_used)}) = {sp.latex(expr)}",
            "result_latex": f"\\nabla f = {sp.latex(grad_vec)}",
            "primary": f"∇f = ({', '.join(str(g) for g in grad_vec)})",
            "conservative": True,
            "steps": [
                f"Differentiate {expr} partially with respect to each coordinate ({', '.join(str(v) for v in vars_used)}).",
                f"Steepest ascent direction: ∇f = {tuple(grad_vec)}.",
                "Any vector field F = ∇f automatically satisfies curl(F) = 0.",
            ],
            "field_plot": _sample_quiver_or_2d(
                grad_vec[0], grad_vec[1] if len(grad_vec) > 1 else sp.Integer(0),
                grad_vec[2] if len(grad_vec) > 2 else sp.Integer(0), x, y, z,
            ),
        }

    # Vector operators: div, curl, jacobian, line_integral
    parts = _split_components(expr_text)
    if len(parts) < 2:
        raise ValueError("Provide vector components separated by commas, e.g. (-y, x, z^2).")
    comps = [safe_parse(p, locals_map) for p in parts]

    if kind == "jacobian":
        vars_used = [v for v in (x, y, z) if any(v in c.free_symbols for c in comps)] or [x, y]
        mat = sp.Matrix(comps).jacobian(vars_used)
        det_str = f"det(J) = {sp.simplify(mat.det())}" if mat.rows == mat.cols else f"shape {mat.rows}×{mat.cols}"
        return {
            "op": "Jacobian Matrix",
            "input_latex": f"\\mathbf{{F}} = {sp.latex(sp.Matrix(comps))}",
            "result_latex": f"J = {sp.latex(mat)}",
            "primary": f"Jacobian ({det_str})",
            "conservative": None,
            "steps": [f"Compute J[i,j] = ∂F_i / ∂x_j for variables ({', '.join(str(v) for v in vars_used)}).", det_str],
            "field_plot": None,
        }

    f1, f2 = comps[0], comps[1]
    f3 = comps[2] if len(comps) > 2 else sp.Integer(0)

    if kind in ("div", "divergence"):
        div_expr = sp.simplify(sp.diff(f1, x) + sp.diff(f2, y) + sp.diff(f3, z))
        incomp = div_expr == 0
        return {
            "op": "Divergence ∇·F",
            "input_latex": f"\\mathbf{{F}} = \\langle {sp.latex(f1)},\\,{sp.latex(f2)},\\,{sp.latex(f3)} \\rangle",
            "result_latex": f"\\nabla \\cdot \\mathbf{{F}} = {sp.latex(div_expr)}",
            "primary": f"∇·F = {div_expr}" + (" (Solenoidal / Incompressible)" if incomp else ""),
            "conservative": None,
            "steps": [
                f"∂F₁/∂x = {sp.diff(f1, x)}",
                f"∂F₂/∂y = {sp.diff(f2, y)}",
                f"∂F₃/∂z = {sp.diff(f3, z)}",
                f"Sum divergence = {div_expr}.",
            ],
            "field_plot": _sample_quiver_or_2d(f1, f2, f3, x, y, z),
        }

    # Curl (default vector op) + conservative check + potential attempt
    c_x = sp.simplify(sp.diff(f3, y) - sp.diff(f2, z))
    c_y = sp.simplify(sp.diff(f1, z) - sp.diff(f3, x))
    c_z = sp.simplify(sp.diff(f2, x) - sp.diff(f1, y))
    curl_vec = sp.Matrix([c_x, c_y, c_z])
    is_cons = c_x == 0 and c_y == 0 and c_z == 0

    potential_latex = ""
    if is_cons:
        try:
            phi_x = sp.integrate(f1, x)
            rem_y = sp.simplify(f2 - sp.diff(phi_x, y))
            phi_xy = phi_x + sp.integrate(rem_y, y)
            rem_z = sp.simplify(f3 - sp.diff(phi_xy, z))
            phi = sp.simplify(phi_xy + sp.integrate(rem_z, z))
            if sp.simplify(sp.diff(phi, x) - f1) == 0 and sp.simplify(sp.diff(phi, y) - f2) == 0:
                potential_latex = f"\\phi(x,y,z) = {sp.latex(phi)}"
        except Exception:
            pass

    return {
        "op": "Curl ∇×F & Field Classification",
        "input_latex": f"\\mathbf{{F}} = \\langle {sp.latex(f1)},\\,{sp.latex(f2)},\\,{sp.latex(f3)} \\rangle",
        "result_latex": f"\\nabla \\times \\mathbf{{F}} = {sp.latex(curl_vec)}" + (f",\\quad {potential_latex}" if potential_latex else ""),
        "primary": "Conservative / Irrotational (∇×F = 0)" if is_cons else f"Rotational Field: curl = ({c_x}, {c_y}, {c_z})",
        "conservative": is_cons,
        "steps": [
            f"(∇×F)_x = ∂F₃/∂y − ∂F₂/∂z = {c_x}",
            f"(∇×F)_y = ∂F₁/∂z − ∂F₃/∂x = {c_y}",
            f"(∇×F)_z = ∂F₂/∂x − ∂F₁/∂y = {c_z}",
            "Zero curl guarantees path-independent line integrals (F = ∇φ)." if is_cons else "Non-zero curl implies net circulation around closed loops.",
        ],
        "field_plot": _sample_quiver_or_2d(f1, f2, f3, x, y, z),
    }


def _sample_scalar_2d_plot(expr: sp.Expr, x: sp.Symbol, y: sp.Symbol) -> Dict[str, Any]:
    expr2 = expr.subs(sp.Symbol("z", real=True), 0)
    xs = np.linspace(-4, 4, 28)
    ys = np.linspace(-4, 4, 28)
    X, Y = np.meshgrid(xs, ys)
    fn = sp.lambdify((x, y), expr2, modules=["numpy"])
    with np.errstate(all="ignore"):
        Z = np.nan_to_num(np.real(fn(X, Y)), nan=0.0, posinf=20.0, neginf=-20.0)
    if np.ndim(Z) == 0:
        Z = np.full_like(X, float(Z))
    return {
        "kind": "3d",
        "data": [{"type": "surface", "x": xs.round(3).tolist(), "y": ys.round(3).tolist(), "z": np.round(Z, 3).tolist(), "colorscale": "Viridis"}],
        "layout": {"title": "Scalar Surface (z_coord = 0 slice)"},
    }


def _sample_quiver_or_2d(
    f1: sp.Expr, f2: sp.Expr, f3: sp.Expr, x: sp.Symbol, y: sp.Symbol, z: sp.Symbol
) -> Dict[str, Any]:
    has_z = (z in f1.free_symbols) or (z in f2.free_symbols) or (f3 != 0)
    grid = np.linspace(-2.5, 2.5, 5 if has_z else 9)
    fn1 = sp.lambdify((x, y, z), f1, modules=["numpy"])
    fn2 = sp.lambdify((x, y, z), f2, modules=["numpy"])
    fn3 = sp.lambdify((x, y, z), f3, modules=["numpy"])

    if has_z:
        X, Y, Z = np.meshgrid(grid, grid, [-1.5, 0.0, 1.5])
        with np.errstate(all="ignore"):
            U = np.nan_to_num(np.broadcast_to(fn1(X, Y, Z), X.shape), nan=0.0)
            V = np.nan_to_num(np.broadcast_to(fn2(X, Y, Z), X.shape), nan=0.0)
            W = np.nan_to_num(np.broadcast_to(fn3(X, Y, Z), X.shape), nan=0.0)
        return {
            "kind": "3d",
            "data": [{
                "type": "cone",
                "x": X.flatten().round(2).tolist(),
                "y": Y.flatten().round(2).tolist(),
                "z": Z.flatten().round(2).tolist(),
                "u": np.real(U).flatten().round(3).tolist(),
                "v": np.real(V).flatten().round(3).tolist(),
                "w": np.real(W).flatten().round(3).tolist(),
                "colorscale": "Portland",
                "sizemode": "scaled",
                "sizeref": 0.45,
            }],
            "layout": {"title": "3D Vector Field Cone Plot"},
        }

    xs = np.linspace(-3, 3, 9)
    ys = np.linspace(-3, 3, 9)
    X2, Y2 = np.meshgrid(xs, ys)
    with np.errstate(all="ignore"):
        U2 = np.real(np.nan_to_num(np.broadcast_to(fn1(X2, Y2, 0), X2.shape), nan=0.0))
        V2 = np.real(np.nan_to_num(np.broadcast_to(fn2(X2, Y2, 0), X2.shape), nan=0.0))
    ax_x: List[Optional[float]] = []
    ax_y: List[Optional[float]] = []
    for x0, y0, u0, v0 in zip(X2.flatten(), Y2.flatten(), U2.flatten(), V2.flatten()):
        mag = math.hypot(float(u0), float(v0))
        sc = 0.52 / max(1.0, mag)
        ax_x.extend([round(float(x0), 3), round(float(x0 + u0 * sc), 3), None])
        ax_y.extend([round(float(y0), 3), round(float(y0 + v0 * sc), 3), None])
    return {
        "kind": "2d",
        "data": [{"type": "scatter", "mode": "lines", "name": "Vector Field", "x": ax_x, "y": ax_y, "line": {"color": "#7c3aed", "width": 1.8}}],
        "layout": {"title": "2D Vector Field Stream Arrows", "xaxis": {"title": "x"}, "yaxis": {"title": "y"}},
    }


def compute_line_integral(f_text: str, curve_text: str, t0_s: str = "0", t1_s: str = "2*pi") -> Dict[str, Any]:
    x, y, z, t = sp.symbols("x y z t", real=True)
    locals_map = {"x": x, "y": y, "z": z, "t": t}
    f_parts = [safe_parse(p, locals_map) for p in _split_components(f_text)]
    r_parts = [safe_parse(p, locals_map) for p in _split_components(curve_text)]
    while len(f_parts) < 3:
        f_parts.append(sp.Integer(0))
    while len(r_parts) < 3:
        r_parts.append(sp.Integer(0))

    subs_map = {x: r_parts[0], y: r_parts[1], z: r_parts[2]}
    f_r = sp.Matrix([fp.subs(subs_map) for fp in f_parts])
    dr = sp.Matrix([sp.diff(rp, t) for rp in r_parts])
    integrand = sp.simplify(f_r.dot(dr))
    t0 = safe_parse(t0_s)
    t1 = safe_parse(t1_s)
    exact_val = sp.simplify(sp.integrate(integrand, (t, t0, t1)))
    num_val = float(exact_val.evalf()) if exact_val.is_real else 0.0
    return {
        "op": "Vector Line Integral ∫ F·dr",
        "input_latex": f"\\int_C \\mathbf{{F}} \\cdot d\\mathbf{{r}},\\quad \\mathbf{{r}}(t) = {sp.latex(sp.Matrix(r_parts))}",
        "result_latex": f"\\int_{{{sp.latex(t0)}}}^{{{sp.latex(t1)}}} ({sp.latex(integrand)})\\,dt = {sp.latex(exact_val)} \\approx {num_val:.5g}",
        "primary": f"Line Integral = {exact_val} (≈ {num_val:.5g})",
        "conservative": None,
        "steps": [
            f"Tangent velocity r'(t) = {tuple(dr)}.",
            f"Substitute r(t) and compute F(r(t)) · r'(t) = {integrand}.",
            f"Integrate over t ∈ [{t0}, {t1}] -> {exact_val} ≈ {num_val:.5g}.",
        ],
        "field_plot": None,
    }


def solve_newton_and_lagrange(
    fx_text: str = "x^3 - 2*x - 5",
    x0: float = 2.5,
    steps_n: int = 7,
    obj_text: str = "x*y",
    constr_text: str = "x^2 + y^2 - 8",
) -> Dict[str, Any]:
    """Run SymPy Newton-Raphson tangent iterations + 2D constrained Lagrange Multiplier solver."""
    x, y, lam = sp.symbols("x y lam", real=True)
    f_expr = safe_parse(fx_text, {"x": x})
    df_expr = sp.diff(f_expr, x)
    fn = sp.lambdify(x, f_expr, modules=["numpy"])
    dfn = sp.lambdify(x, df_expr, modules=["numpy"])

    newton_rows: List[Dict[str, float]] = []
    cur = float(x0)
    for it in range(max(2, min(14, steps_n))):
        fx_v = float(fn(cur))
        dfx_v = float(dfn(cur))
        nxt = cur - fx_v / dfx_v if abs(dfx_v) > 1e-12 else cur
        newton_rows.append({"iter": it, "x": round(cur, 7), "fx": round(fx_v, 7), "dfx": round(dfx_v, 6), "x_next": round(nxt, 7)})
        cur = nxt

    # Lagrange multipliers
    lag_sols: List[str] = []
    lag_latex = ""
    try:
        f2 = safe_parse(obj_text, {"x": x, "y": y})
        g2 = safe_parse(constr_text, {"x": x, "y": y})
        L = f2 - lam * g2
        eqs = [sp.diff(L, x), sp.diff(L, y), g2]
        sols = sp.solve(eqs, (x, y, lam), dict=True)
        for s in sols[:6]:
            xv, yv = s[x], s[y]
            fval = sp.simplify(f2.subs({x: xv, y: yv}))
            lag_sols.append(f"({xv}, {yv}) → f = {fval}")
        lag_latex = f"\\nabla ({sp.latex(f2)}) = \\lambda\\nabla ({sp.latex(g2)}) \\implies " + (
            ",\\; ".join(lag_sols[:4]) if lag_sols else "\\text{No real extrema}"
        )
    except Exception as exc:
        lag_latex = f"\\text{{Lagrange parser: {exc}}}"

    return {
        "fx_latex": sp.latex(f_expr),
        "dfx_latex": sp.latex(df_expr),
        "root_approx": newton_rows[-1]["x_next"],
        "newton_rows": newton_rows,
        "lagrange_solutions": lag_sols,
        "lagrange_latex": lag_latex,
    }


def compute_rsa_and_discrete(p: int = 61, q: int = 53, msg: int = 65, adj_matrix: Optional[List[List[float]]] = None) -> Dict[str, Any]:
    """Compute RSA keypair, Extended Euclidean steps, and optional Adjacency Matrix eigenvalues."""
    n = p * q
    phi = (p - 1) * (q - 1)
    # Pick smallest valid coprime public exponent e >= 17
    e = next((cand for cand in (17, 65537, 3, 5, 7, 11, 13) if math.gcd(cand, phi) == 1 and cand < phi), 3)
    while math.gcd(e, phi) != 1:
        e += 2

    # Extended Euclidean trace for d = e^-1 mod phi
    gcd_steps: List[str] = []
    old_r, r = e, phi
    old_s, s = 1, 0
    while r != 0:
        quot = old_r // r
        gcd_steps.append(f"{old_r} = {quot}·{r} + {old_r - quot * r}")
        old_r, r = r, old_r - quot * r
        old_s, s = s, old_s - quot * s
    d = old_s % phi
    cipher = pow(msg % n, e, n)
    decrypted = pow(cipher, d, n)

    eigs_list: List[float] = []
    if adj_matrix:
        A_np = np.array(adj_matrix, dtype=float)
        evals = np.linalg.eigvals(A_np)
        eigs_list = [round(float(np.real(v)), 4) for v in sorted(evals, key=lambda z: -np.real(z))]

    return {
        "n": n,
        "phi": phi,
        "e": e,
        "d": d,
        "cipher": cipher,
        "decrypted": decrypted,
        "gcd_steps": gcd_steps,
        "adj_eigenvalues": eigs_list,
    }


def try_frontiers_math_query(query: str) -> Optional[Dict[str, Any]]:
    """Enable typing Vector Calc, RSA, or Lagrange queries straight into Mind's main search bar."""
    q = query.strip()
    ql = q.lower()

    m_vec = re.match(r"^(grad|gradient|div|divergence|curl|jacobian|hessian)\s+(.+)$", q, flags=re.IGNORECASE)
    if m_vec:
        try:
            res = compute_vector_calculus(m_vec.group(1), m_vec.group(2))
            pods: List[Dict[str, Any]] = [
                {
                    "id": "result",
                    "title": res["op"],
                    "type": "result",
                    "primary": res["primary"],
                    "latex": res["result_latex"],
                    "subtitle": "Computed symbolically with SymPy",
                },
                {"id": "steps", "title": "Step-by-Step Derivation", "type": "steps", "steps": res["steps"]},
            ]
            if res.get("field_plot"):
                fp = res["field_plot"]
                pods.append({
                    "id": "plot",
                    "title": "Field Plot",
                    "type": "plotly",
                    "plot_kind": fp["kind"],
                    "data": fp["data"],
                    "layout": fp["layout"],
                })
            return {
                "domain": "Vector Calculus & Multivariable Analysis",
                "accent": "math",
                "input_interpretation": f"{res['op']} of {m_vec.group(2)}",
                "input_latex": res["input_latex"],
                "pods": pods,
                "suggestions": ["curl (-y, x, 0)", "grad x^2*y + sin(z)", "div (x^2, y^2, z^2)", "hessian x^3 - 3*x*y + y^3"],
            }
        except Exception:
            return None

    m_rsa = re.match(r"^rsa\s+p\s*=?\s*(\d+)\s+q\s*=?\s*(\d+)(?:\s+m\s*=?\s*(\d+))?$", ql)
    if m_rsa:
        p_v, q_v = int(m_rsa.group(1)), int(m_rsa.group(2))
        m_v = int(m_rsa.group(3)) if m_rsa.group(3) else 42
        if p_v < 2 or q_v < 2:
            return None
        res = compute_rsa_and_discrete(p_v, q_v, m_v)
        return {
            "domain": "Cryptography & Modular Arithmetic — RSA",
            "accent": "math",
            "input_interpretation": f"RSA Key Generation & Encryption (p={p_v}, q={q_v}, m={m_v})",
            "input_latex": f"n = {p_v}\\cdot{q_v} = {res['n']},\\; e = {res['e']},\\; d = {res['d']}",
            "pods": [
                {
                    "id": "result",
                    "title": "RSA Keys & Cipher Verification",
                    "type": "result",
                    "primary": f"Public (n={res['n']}, e={res['e']}) • Private d={res['d']} • Cipher={res['cipher']} → Decrypted={res['decrypted']}",
                    "latex": f"c = {m_v}^{{{res['e']}}} \\bmod {res['n']} = {res['cipher']},\\quad m = {res['cipher']}^{{{res['d']}}} \\bmod {res['n']} = {res['decrypted']}",
                },
                {"id": "steps", "title": "Extended Euclidean Algorithm Steps", "type": "steps", "steps": res["gcd_steps"]},
            ],
            "suggestions": ["rsa p=61 q=53 m=65", "grad x^2*y + z^3", "curl (-y, x, 0)"],
        }

    return None
