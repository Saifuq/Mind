"""Analytical Lagrangian/Hamiltonian Euler-Lagrange Generator & 1D SciPy Schrödinger Eigensolver."""

from typing import Any, Dict, List
import numpy as np
from scipy.linalg import eigh_tridiagonal
from scipy.integrate import solve_ivp
import sympy as sp

from backend.engines.math_engine import safe_parse, normalize_math_text


VARIATIONAL_PRESETS: Dict[str, Dict[str, Any]] = {
    "pendulum": {
        "name": "Simple Pendulum (L=1, g=9.81)",
        "coords": ["theta"],
        "lagrangian": "0.5 * (theta_dot)**2 - 9.81 * (1 - cos(theta))",
        "q0": [1.4],
        "v0": [0.0],
        "t_max": 8.0,
    },
    "spring_pendulum": {
        "name": "Harmonic Oscillator (k=9, m=1)",
        "coords": ["x"],
        "lagrangian": "0.5 * (x_dot)**2 - 4.5 * x**2",
        "q0": [1.5],
        "v0": [0.0],
        "t_max": 8.0,
    },
    "kepler_2d": {
        "name": "Planar Central Gravity (Cyclic φ)",
        "coords": ["r", "phi"],
        "lagrangian": "0.5 * (r_dot**2 + r**2 * phi_dot**2) + 8.0 / r",
        "q0": [2.2, 0.0],
        "v0": [0.0, 1.05],
        "t_max": 10.0,
    },
    "coupled_osc": {
        "name": "Coupled Dual Oscillators",
        "coords": ["x", "y"],
        "lagrangian": "0.5*(x_dot**2 + y_dot**2) - 2.0*(x**2 + y**2 + (x - y)**2)",
        "q0": [1.2, -0.2],
        "v0": [0.0, 0.0],
        "t_max": 8.0,
    },
}

SCHRODINGER_PRESETS: Dict[str, Dict[str, Any]] = {
    "double_well": {
        "name": "Symmetric Double Well (Tunneling Splitting)",
        "potential": "0.35 * (x**2 - 4)**2",
        "xmin": -4.2,
        "xmax": 4.2,
    },
    "harmonic": {
        "name": "Quantum Harmonic Oscillator (ω = 2)",
        "potential": "2.0 * x**2",
        "xmin": -4.0,
        "xmax": 4.0,
    },
    "morse": {
        "name": "Asymmetric Morse Molecular Well",
        "potential": "18 * (1 - exp(-0.7*(x + 0.8)))**2",
        "xmin": -2.5,
        "xmax": 5.5,
    },
    "periodic": {
        "name": "Optical Lattice / Cosine Crystal",
        "potential": "6.0 * (1 - cos(2.2 * x))",
        "xmin": -5.0,
        "xmax": 5.0,
    },
}


def analyze_lagrangian_system(
    coords: List[str],
    lagrangian_str: str,
    q0: List[float],
    v0: List[float],
    t_max: float = 8.0,
) -> Dict[str, Any]:
    """Derive Euler-Lagrange ODEs, Noether cyclic invariants, Hamiltonian & RK45 trajectory."""
    n = len(coords)
    if n < 1 or n > 2:
        raise ValueError("Provide 1 or 2 generalized coordinates (e.g. ['theta'] or ['r', 'phi']).")

    t_sym = sp.Symbol("t", real=True)
    q_funcs = [sp.Function(c.strip())(t_sym) for c in coords]
    qd_funcs = [sp.diff(qf, t_sym) for qf in q_funcs]
    q_syms = [sp.Symbol(c.strip(), real=True) for c in coords]
    qd_syms = [sp.Symbol(f"{c.strip()}_dot", real=True) for c in coords]
    p_syms = [sp.Symbol(f"p_{c.strip()}", real=True) for c in coords]

    locs: Dict[str, Any] = {"t": t_sym}
    for c, qs, qds in zip(coords, q_syms, qd_syms):
        locs[c.strip()] = qs
        locs[f"{c.strip()}_dot"] = qds

    L_static = safe_parse(normalize_math_text(lagrangian_str), locs)

    # Substitute time functions to take total d/dt(dL/dq_dot) cleanly
    sub_to_func = {}
    sub_to_static = {}
    for qs, qds, qf, qdf in zip(q_syms, qd_syms, q_funcs, qd_funcs):
        sub_to_func[qs] = qf
        sub_to_func[qds] = qdf
        sub_to_static[qf] = qs
        sub_to_static[qdf] = qds

    qdd_syms = [sp.Symbol(f"{c.strip()}_ddot", real=True) for c in coords]
    sub_qdd_static = {sp.diff(qf, t_sym, 2): qdd for qf, qdd in zip(q_funcs, qdd_syms)}
    L_t = L_static.subs(sub_to_func)

    eom_latex: List[str] = []
    momenta_latex: List[str] = []
    cyclic_coords: List[str] = []
    conserved_qtys: List[str] = []
    accel_eqs: List[sp.Basic] = []

    p_exprs = []
    for i, c in enumerate(coords):
        pi = sp.simplify(sp.diff(L_static, qd_syms[i]))
        p_exprs.append(pi)
        momenta_latex.append(f"{sp.latex(p_syms[i])} = {sp.latex(pi)}")

        # Cyclic check: dL/dq_i == 0
        dL_dq = sp.simplify(sp.diff(L_static, q_syms[i]))
        if dL_dq == 0:
            cyclic_coords.append(c.strip())
            conserved_qtys.append(f"{sp.latex(p_syms[i])} = {sp.latex(pi)} = \\text{{const}}")

        el_t = sp.diff(sp.diff(L_t, qd_funcs[i]), t_sym) - sp.diff(L_t, q_funcs[i])
        el_static = sp.simplify(el_t.subs(sub_qdd_static).subs(sub_to_static))
        accel_eqs.append(el_static)
        eom_latex.append(f"{sp.latex(el_static)} = 0")

    # Solve algebraically for q_dot in terms of p to construct Hamiltonian H(q, p)
    qd_solutions = sp.solve([sp.Eq(p_exprs[i], p_syms[i]) for i in range(n)], qd_syms, dict=True)
    if qd_solutions:
        qd_sub = qd_solutions[0]
        H_expr = sp.simplify((sum(p_syms[i] * qd_syms[i] for i in range(n)) - L_static).subs(qd_sub))
    else:
        H_expr = sp.simplify(sum(qd_syms[i] * p_exprs[i] for i in range(n)) - L_static)

    # Solve for q_ddot numerically for trajectory integration
    qdd_sol = sp.solve([sp.Eq(eq, 0) for eq in accel_eqs], qdd_syms, dict=True)
    t_vals: List[float] = []
    q_traj: List[List[float]] = [[] for _ in range(n)]
    v_traj: List[List[float]] = [[] for _ in range(n)]
    energy_vals: List[float] = []

    if qdd_sol:
        sol_dict = qdd_sol[0] if isinstance(qdd_sol, list) else qdd_sol
        rhs_exprs = [sp.simplify(sol_dict[qdd_syms[i]]) for i in range(n)]
        args_vars = q_syms + qd_syms
        accel_fns = [sp.lambdify(args_vars, rhs, modules=["numpy"]) for rhs in rhs_exprs]
        E_expr = sp.simplify(sum(qd_syms[i] * p_exprs[i] for i in range(n)) - L_static)
        E_fn = sp.lambdify(args_vars, E_expr, modules=["numpy"])

        y_init = list(q0[:n]) + list(v0[:n])
        t_eval = np.linspace(0.0, max(1.0, min(20.0, float(t_max))), 180)

        def ode_rhs(_t: float, state: np.ndarray) -> List[float]:
            qs = state[:n]
            vs = state[n:]
            vals = list(qs) + list(vs)
            acc = [float(np.real(fn(*vals))) for fn in accel_fns]
            return list(vs) + acc

        ivp = solve_ivp(ode_rhs, (0.0, float(t_eval[-1])), y_init, t_eval=t_eval, rtol=1e-6, atol=1e-8)
        t_vals = ivp.t.round(4).tolist()
        for i in range(n):
            q_traj[i] = ivp.y[i].round(5).tolist()
            v_traj[i] = ivp.y[n + i].round(5).tolist()
        for step_k in range(len(t_vals)):
            vals = [float(ivp.y[i, step_k]) for i in range(2 * n)]
            energy_vals.append(round(float(np.real(E_fn(*vals))), 5))

    return {
        "coords": [c.strip() for c in coords],
        "lagrangian_latex": sp.latex(L_static),
        "hamiltonian_latex": sp.latex(H_expr),
        "momenta_latex": momenta_latex,
        "eom_latex": eom_latex,
        "cyclic_coords": cyclic_coords,
        "conserved_latex": conserved_qtys,
        "t": t_vals,
        "q_traj": q_traj,
        "v_traj": v_traj,
        "energy": energy_vals,
    }


def solve_schrodinger_1d(
    potential_str: str,
    xmin: float = -4.2,
    xmax: float = 4.2,
    num_states: int = 5,
) -> Dict[str, Any]:
    """Solve time-independent 1D Schrodinger equation (-0.5 d^2/dx^2 + V(x)) psi = E psi via SciPy."""
    if xmax <= xmin:
        raise ValueError("xmax must be greater than xmin.")
    n_pts = 260
    x_sym = sp.Symbol("x", real=True)
    V_expr = safe_parse(normalize_math_text(potential_str), {"x": x_sym})
    V_fn = sp.lambdify(x_sym, V_expr, modules=["numpy"])

    xs = np.linspace(float(xmin), float(xmax), n_pts)
    dx = xs[1] - xs[0]
    with np.errstate(all="ignore"):
        vx_raw = V_fn(xs)
        if np.isscalar(vx_raw):
            vx_raw = np.full_like(xs, float(vx_raw), dtype=float)
        V_arr = np.clip(np.real(np.asarray(vx_raw, dtype=float)), -500.0, 500.0)

    # Interior grid points (Dirichlet zero boundary walls at endpoints)
    V_int = V_arr[1:-1]
    t_kin = 0.5 / (dx * dx)  # hbar = 1, m = 1
    diag = 2.0 * t_kin + V_int
    off_diag = np.full(len(V_int) - 1, -t_kin, dtype=float)

    k = max(1, min(6, int(num_states)))
    evals, evecs = eigh_tridiagonal(diag, off_diag, select="i", select_range=(0, k - 1))

    states: List[Dict[str, Any]] = []
    for n_idx in range(k):
        psi = np.zeros(n_pts, dtype=float)
        psi[1:-1] = evecs[:, n_idx]
        norm = np.sqrt(np.trapezoid(psi * psi, xs)) if hasattr(np, "trapezoid") else np.sqrt(np.trapz(psi * psi, xs))
        if norm > 1e-12:
            psi /= norm
        # Deterministic sign convention
        max_idx = int(np.argmax(np.abs(psi)))
        if psi[max_idx] < 0:
            psi = -psi
        prob = psi * psi
        states.append({
            "n": n_idx,
            "energy": round(float(evals[n_idx]), 5),
            "psi": psi.round(5).tolist(),
            "prob": prob.round(5).tolist(),
        })

    return {
        "potential_latex": sp.latex(V_expr),
        "x": xs.round(4).tolist(),
        "V": V_arr.round(4).tolist(),
        "states": states,
    }
