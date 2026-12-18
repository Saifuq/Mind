"""Differential Geometry & General Relativity Engine: Metric g_uv, Christoffel Symbols, Riemann/Ricci/Einstein Tensors."""

from typing import Any, Dict, List
import sympy as sp

from backend.engines.math_engine import safe_parse


METRIC_PRESETS: Dict[str, Dict[str, Any]] = {
    "sphere": {
        "name": "2-Sphere (Radius R = 1)",
        "coords": ["theta", "phi"],
        "metric": [["1", "0"], ["0", "sin(theta)**2"]],
        "description": "Positive constant Gaussian curvature K = +1 surface.",
    },
    "hyperbolic": {
        "name": "Poincaré Hyperbolic Half-Plane",
        "coords": ["x", "y"],
        "metric": [["1/(y**2)", "0"], ["0", "1/(y**2)"]],
        "description": "Constant negative Gaussian curvature K = -1 geometry (y > 0).",
    },
    "torus": {
        "name": "2D Embedded Torus (R=2, a=1)",
        "coords": ["theta", "phi"],
        "metric": [["1", "0"], ["0", "(2 + cos(theta))**2"]],
        "description": "Variable curvature surface: positive outer rim, negative inner saddle.",
    },
    "schwarzschild_eq": {
        "name": "Schwarzschild Equatorial Plane (t, r, φ; M=1)",
        "coords": ["t", "r", "phi"],
        "metric": [["-(1 - 2/r)", "0", "0"], ["0", "1/(1 - 2/r)", "0"], ["0", "0", "r**2"]],
        "description": "Vacuum solution around spherical mass M=1 (r_s = 2M); Ricci-flat R_uv = 0.",
    },
    "flrw": {
        "name": "FLRW Expanding Flat Universe (a(t) = t)",
        "coords": ["t", "x", "y"],
        "metric": [["-1", "0", "0"], ["0", "t**2", "0"], ["0", "0", "t**2"]],
        "description": "Expanding cosmological metric producing non-zero Einstein curvature.",
    },
}


def compute_tensor_geometry(
    coords_list: List[str],
    metric_rows: List[List[str]],
) -> Dict[str, Any]:
    """Compute exact g^{uv}, Christoffel symbols, Riemann, Ricci tensor/scalar & Einstein tensor."""
    n = len(coords_list)
    if n < 2 or n > 4 or len(metric_rows) != n or any(len(r) != n for r in metric_rows):
        raise ValueError("Provide 2 to 4 coordinates and a matching square metric matrix g_uv.")

    syms = [sp.Symbol(c.strip(), real=True) for c in coords_list]
    locs = {c.strip(): s for c, s in zip(coords_list, syms)}

    g = sp.Matrix([[safe_parse(str(cell), locs) for cell in row] for row in metric_rows])
    g_inv = sp.simplify(g.inv())
    det_g = sp.simplify(g.det())

    # Christoffel symbols of the second kind: Gamma^lam_{mu nu}
    gamma = [[[sp.Integer(0) for _ in range(n)] for _ in range(n)] for _ in range(n)]
    christoffel_list: List[Dict[str, str]] = []
    for lam in range(n):
        for mu in range(n):
            for nu in range(mu, n):
                val = sp.Integer(0)
                for sig in range(n):
                    val += sp.Rational(1, 2) * g_inv[lam, sig] * (
                        sp.diff(g[sig, nu], syms[mu])
                        + sp.diff(g[sig, mu], syms[nu])
                        - sp.diff(g[mu, nu], syms[sig])
                    )
                val = sp.simplify(val)
                gamma[lam][mu][nu] = val
                gamma[lam][nu][mu] = val
                if val != 0:
                    christoffel_list.append({
                        "symbol": f"Γ^{syms[lam]}_{{{syms[mu]},{syms[nu]}}}",
                        "latex": f"\\Gamma^{{{sp.latex(syms[lam])}}}_{{{sp.latex(syms[mu])}\\,{sp.latex(syms[nu])}}} = {sp.latex(val)}",
                    })

    # Riemann Curvature Tensor R^rho_{sigma mu nu}
    riemann = [[[[sp.Integer(0) for _ in range(n)] for _ in range(n)] for _ in range(n)] for _ in range(n)]
    riemann_nonzero: List[Dict[str, str]] = []
    for rho in range(n):
        for sig in range(n):
            for mu in range(n):
                for nu in range(mu + 1, n):
                    val = (
                        sp.diff(gamma[rho][nu][sig], syms[mu])
                        - sp.diff(gamma[rho][mu][sig], syms[nu])
                        + sum(gamma[rho][mu][k] * gamma[k][nu][sig] - gamma[rho][nu][k] * gamma[k][mu][sig] for k in range(n))
                    )
                    val = sp.simplify(val)
                    riemann[rho][sig][mu][nu] = val
                    riemann[rho][sig][nu][mu] = -val
                    if val != 0 and len(riemann_nonzero) < 16:
                        riemann_nonzero.append({
                            "symbol": f"R^{syms[rho]}_{{{syms[sig]},{syms[mu]},{syms[nu]}}}",
                            "latex": f"R^{{{sp.latex(syms[rho])}}}_{{{sp.latex(syms[sig])}\\,{sp.latex(syms[mu])}\\,{sp.latex(syms[nu])}}} = {sp.latex(val)}",
                        })

    # Ricci Tensor R_{mu nu} = R^rho_{mu rho nu}
    ricci = sp.Matrix.zeros(n, n)
    for mu in range(n):
        for nu in range(n):
            val = sum(riemann[rho][mu][rho][nu] for rho in range(n))
            ricci[mu, nu] = sp.simplify(val)

    # Ricci Scalar R = g^{mu nu} R_{mu nu}
    ricci_scalar = sp.simplify(sum(g_inv[mu, nu] * ricci[mu, nu] for mu in range(n) for nu in range(n)))

    # Einstein Tensor G_{mu nu} = R_{mu nu} - 1/2 R g_{mu nu}
    einstein = sp.simplify(ricci - sp.Rational(1, 2) * ricci_scalar * g)

    return {
        "coords": [str(s) for s in syms],
        "metric_latex": sp.latex(g),
        "inverse_metric_latex": sp.latex(g_inv),
        "det_latex": sp.latex(det_g),
        "christoffel": christoffel_list,
        "riemann": riemann_nonzero,
        "ricci_tensor_latex": sp.latex(ricci),
        "ricci_scalar": str(ricci_scalar),
        "ricci_scalar_latex": sp.latex(ricci_scalar),
        "einstein_tensor_latex": sp.latex(einstein),
    }
