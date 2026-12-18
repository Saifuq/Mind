"""Physics, Constants, Astronomy & Engineering Computational Engine for Mind."""

import math
import re
from typing import Dict, List, Optional
import numpy as np

from backend.data.knowledge import CONSTANT_ALIASES, MATH_CONSTANTS, PHYSICAL_CONSTANTS, PLANETS
from backend.engines.math_engine import eval_mpmath, safe_parse
import sympy as sp


def try_science_query(query: str, precision: int = 50) -> Optional[Dict]:
    q = query.strip()
    ql = q.lower()

    # 1. Mathematical constants (pi, e, phi, golden ratio, euler gamma, catalan)
    c_key = re.sub(r"^(?:value of|constant|digits of)\s+", "", ql).strip()
    if c_key in MATH_CONSTANTS:
        mc = MATH_CONSTANTS[c_key]
        sym_expr = safe_parse(mc["sympy"])
        val_str = eval_mpmath(sym_expr, precision=precision) or ""
        return {
            "domain": "Mathematical Constants",
            "accent": "math",
            "input_interpretation": f"{mc['name']} ({mc['symbol']})",
            "input_latex": mc["latex"],
            "pods": [
                {
                    "id": "result",
                    "title": f"{mc['name']} — {precision}-Digit Precision",
                    "type": "result",
                    "primary": val_str[:32] + ("..." if len(val_str) > 32 else ""),
                    "latex": f"{mc['latex']} \\approx {val_str[:26]}",
                    "precision_value": val_str,
                    "subtitle": mc["desc"],
                },
                {
                    "id": "digits",
                    "title": f"Full {precision}-Digit Decimal Expansion",
                    "type": "table",
                    "headers": ["Property", "Value"],
                    "rows": [
                        ["Symbol", mc["symbol"]],
                        ["Full Decimal", val_str],
                        ["Description", mc["desc"]],
                    ],
                },
            ],
        }

    # 2. Physical constants (speed of light, planck constant, G, Boltzmann, Avogadro...)
    pc_key = re.sub(r"^(?:constant|value of|physics constant)\s+", "", ql).strip()
    resolved_pc = CONSTANT_ALIASES.get(pc_key, pc_key)
    if resolved_pc in PHYSICAL_CONSTANTS:
        rec = PHYSICAL_CONSTANTS[resolved_pc]
        return {
            "domain": f"Physics — {rec['category']}",
            "accent": "science",
            "input_interpretation": f"{rec['name']} ({rec['symbol']})",
            "input_latex": rec["latex"],
            "pods": [
                {
                    "id": "result",
                    "title": rec["name"],
                    "type": "result",
                    "primary": f"{rec['value']:.12g} {rec['unit']}",
                    "latex": f"{rec['latex']} = {rec['value']:.12g}\\,\\text{{{rec['unit']}}}",
                    "subtitle": f"Uncertainty: {rec['uncertainty']} • {rec['description']}",
                },
                {
                    "id": "table",
                    "title": "CODATA SI Reference Values",
                    "type": "table",
                    "headers": ["Constant", "Symbol", "Value", "Unit"],
                    "rows": [
                        [c["name"], c["symbol"], f"{c['value']:.10g}", c["unit"]]
                        for c in list(PHYSICAL_CONSTANTS.values())[:10]
                    ],
                },
            ],
        }

    # 3. Solar System overview or comparison
    if ql in ("solar system", "planets", "astronomy"):
        bodies = ["mercury", "venus", "earth", "mars", "jupiter", "saturn", "uranus", "neptune"]
        return {
            "domain": "Earth & Space Sciences — Solar System",
            "accent": "science",
            "input_interpretation": "Solar System Planetary Physical & Orbital Parameters",
            "input_latex": "\\text{Solar System } (a\\;\\text{in AU},\\; T\\;\\text{in days})",
            "pods": [
                {
                    "id": "result",
                    "title": "Solar System Overview",
                    "type": "result",
                    "primary": "8 Planets • 1 G2V Star • Kepler's 3rd Law T² ∝ a³",
                    "subtitle": "Click any planet name (e.g. 'Mars', 'Jupiter', 'compare Earth vs Mars') for full telemetry.",
                },
                {
                    "id": "table",
                    "title": "Planetary Metrics",
                    "type": "table",
                    "headers": ["Planet", "Dist (AU)", "Period (d)", "Radius (km)", "Gravity (m/s²)", "Mean Temp (°C)", "Moons"],
                    "rows": [
                        [PLANETS[b]["name"], str(PLANETS[b]["au"]), str(PLANETS[b]["orbital_days"]), f"{PLANETS[b]['radius_km']:,.1f}", str(PLANETS[b]["gravity_ms2"]), str(PLANETS[b]["temp_c"]), str(PLANETS[b]["moons"])]
                        for b in bodies
                    ],
                },
                {
                    "id": "plot",
                    "title": "Kepler's Third Law Verification (Log-Log a vs T)",
                    "type": "plotly",
                    "plot_kind": "2d",
                    "data": [
                        {
                            "type": "scatter",
                            "mode": "markers+text",
                            "x": [PLANETS[b]["au"] for b in bodies],
                            "y": [PLANETS[b]["orbital_days"] for b in bodies],
                            "text": [PLANETS[b]["name"] for b in bodies],
                            "textposition": "top center",
                            "marker": {"size": [max(8, min(28, math.sqrt(PLANETS[b]["radius_km"]) / 8)) for b in bodies], "color": [PLANETS[b]["color"] for b in bodies]},
                            "name": "Planets",
                        }
                    ],
                    "layout": {"title": "Orbital Semi-Major Axis vs Period (Log-Log)", "xaxis": {"type": "log", "title": "Semi-major axis (AU)"}, "yaxis": {"type": "log", "title": "Orbital Period (days)"}},
                },
            ],
        }

    # Compare two planets: "compare Earth vs Mars"
    m_pcmp = re.match(r"^(?:compare\s+)?([a-z]+)\s+(?:vs\.?|versus)\s+([a-z]+)$", ql)
    if m_pcmp and m_pcmp.group(1) in PLANETS and m_pcmp.group(2) in PLANETS:
        p1, p2 = PLANETS[m_pcmp.group(1)], PLANETS[m_pcmp.group(2)]
        return {
            "domain": "Planetary Science — Comparison",
            "accent": "science",
            "input_interpretation": f"Compare {p1['name']} vs {p2['name']}",
            "input_latex": f"\\text{{{p1['name']}}} \\;\\text{{vs.}}\\; \\text{{{p2['name']}}}",
            "pods": [
                {
                    "id": "result",
                    "title": f"{p1['name']} vs {p2['name']}",
                    "type": "result",
                    "primary": f"Radius ratio {p1['radius_km']/p2['radius_km']:.2f}× • Gravity ratio {p1['gravity_ms2']/p2['gravity_ms2']:.2f}×",
                    "subtitle": f"{p1['type']} vs {p2['type']}",
                },
                {
                    "id": "table",
                    "title": "Planetary Telemetry Comparison",
                    "type": "table",
                    "headers": ["Parameter", p1["name"], p2["name"]],
                    "rows": [
                        ["Mass (kg)", f"{p1['mass_kg']:.4e}", f"{p2['mass_kg']:.4e}"],
                        ["Mean Radius (km)", f"{p1['radius_km']:,.1f}", f"{p2['radius_km']:,.1f}"],
                        ["Semi-major Axis (AU)", str(p1["au"]), str(p2["au"])],
                        ["Orbital Period (days)", f"{p1['orbital_days']:,.2f}", f"{p2['orbital_days']:,.2f}"],
                        ["Surface Gravity (m/s²)", str(p1["gravity_ms2"]), str(p2["gravity_ms2"])],
                        ["Escape Velocity (km/s)", str(p1["escape_kms"]), str(p2["escape_kms"])],
                        ["Mean Temperature (°C)", str(p1["temp_c"]), str(p2["temp_c"])],
                        ["Known Moons", str(p1["moons"]), str(p2["moons"])],
                    ],
                },
            ],
        }

    # Single planet lookup
    pl_key = re.sub(r"^(?:planet|astronomy|orbit of)\s+", "", ql).strip()
    if pl_key in PLANETS:
        p = PLANETS[pl_key]
        earth = PLANETS["earth"]
        return {
            "domain": "Earth & Space Sciences",
            "accent": "science",
            "input_interpretation": f"Astronomical body: {p['name']} ({p['type']})",
            "input_latex": f"\\text{{{p['name']}}}:\\; R = {p['radius_km']:,.1f}\\,\\text{{km}},\\; g = {p['gravity_ms2']}\\,\\text{{m/s}}^2",
            "pods": [
                {
                    "id": "result",
                    "title": f"{p['name']} — {p['type']}",
                    "type": "result",
                    "primary": f"Radius {p['radius_km']:,.1f} km ({p['radius_km']/earth['radius_km']:.2f} R⊕) • g = {p['gravity_ms2']} m/s²",
                    "subtitle": f"Orbit {p['au']} AU • Period {p['orbital_days']:,.1f} days • {p['moons']} moon(s)",
                },
                {
                    "id": "table",
                    "title": "Physical & Orbital Parameters",
                    "type": "table",
                    "headers": ["Property", "Value", "Relative to Earth"],
                    "rows": [
                        ["Mass", f"{p['mass_kg']:.4e} kg", f"{p['mass_kg']/earth['mass_kg']:.4g} M⊕"],
                        ["Mean Radius", f"{p['radius_km']:,.1f} km", f"{p['radius_km']/earth['radius_km']:.3g} R⊕"],
                        ["Surface Gravity", f"{p['gravity_ms2']} m/s²", f"{p['gravity_ms2']/earth['gravity_ms2']:.3g} g₀"],
                        ["Escape Velocity", f"{p['escape_kms']} km/s", f"{p['escape_kms']/earth['escape_kms']:.3g}×"],
                        ["Mean Temperature", f"{p['temp_c']} °C ({p['temp_c']+273.15:.1f} K)", f"{p['temp_c']-earth['temp_c']:+d} °C"],
                        ["Orbital Eccentricity", str(p["eccentricity"]), "—"],
                        ["Axial Tilt", f"{p['axial_tilt_deg']}°", "—"],
                    ],
                },
            ],
        }

    # 4. Projectile Motion Physics Simulator: "projectile v=40 angle=45"
    m_proj = re.match(r"^projectile\s+(?:v\s*=?\s*([\d.]+))\s*(?:angle\s*=?\s*([\d.]+))?$", ql)
    if m_proj:
        v0 = float(m_proj.group(1))
        ang = float(m_proj.group(2)) if m_proj.group(2) else 45.0
        g = 9.80665
        rad = math.radians(ang)
        vx, vy = v0 * math.cos(rad), v0 * math.sin(rad)
        t_flight = (2 * vy) / g
        h_max = (vy ** 2) / (2 * g)
        r_max = vx * t_flight
        ts = np.linspace(0, t_flight, 120)
        xs = vx * ts
        ys = vy * ts - 0.5 * g * (ts ** 2)
        return {
            "domain": "Physics — Classical Mechanics",
            "accent": "science",
            "input_interpretation": f"Ideal projectile trajectory (v₀ = {v0} m/s, θ = {ang}°)",
            "input_latex": f"y(x) = x\\tan({ang}^\\circ) - \\frac{{g x^2}}{{2 v_0^2 \\cos^2({ang}^\\circ)}}",
            "pods": [
                {
                    "id": "result",
                    "title": "Kinematics Summary",
                    "type": "result",
                    "primary": f"Range = {r_max:.2f} m • Max Height = {h_max:.2f} m • Flight Time = {t_flight:.2f} s",
                    "subtitle": f"Initial components: v_x = {vx:.2f} m/s, v_y = {vy:.2f} m/s (g = 9.80665 m/s²)",
                },
                {
                    "id": "plot",
                    "title": "Ballistic Trajectory y(x)",
                    "type": "plotly",
                    "plot_kind": "2d",
                    "data": [{"type": "scatter", "mode": "lines", "x": xs.round(3).tolist(), "y": ys.round(3).tolist(), "fill": "tozeroy", "fillcolor": "rgba(5, 150, 105, 0.14)", "line": {"color": "#059669", "width": 3}, "name": "Trajectory"}],
                    "layout": {"title": f"Projectile Path (v₀={v0} m/s, θ={ang}°)", "xaxis": {"title": "Horizontal Distance x (m)"}, "yaxis": {"title": "Altitude y (m)"}},
                },
            ],
        }

    # 5. Relativistic Lorentz Factor: "lorentz 0.8c" or "relativity v=0.9c"
    m_rel = re.match(r"^(?:lorentz|relativity|time dilation)\s+(?:v\s*=?\s*)?(0?\.\d+)\s*c?$", ql)
    if m_rel:
        beta = min(0.99999999, max(0.0, float(m_rel.group(1))))
        gamma = 1.0 / math.sqrt(1.0 - beta ** 2)
        betas = np.linspace(0, 0.995, 250)
        gammas = 1.0 / np.sqrt(1.0 - betas ** 2)
        return {
            "domain": "Physics — Special Relativity",
            "accent": "science",
            "input_interpretation": f"Lorentz factor γ at velocity β = v/c = {beta}",
            "input_latex": f"\\gamma = \\frac{{1}}{{\\sqrt{{1 - ({beta})^2}}}} = {gamma:.6f}",
            "pods": [
                {
                    "id": "result",
                    "title": "Special Relativity Dilation & Contraction",
                    "type": "result",
                    "primary": f"γ = {gamma:.6f} • Time runs {gamma:.3f}× slower • Length {1/gamma:.4f} L₀",
                    "latex": f"\\gamma = {gamma:.6f},\\quad \\Delta t = {gamma:.4f}\\,\\Delta t_0",
                    "subtitle": f"Speed v = {beta * 299792.458:,.1f} km/s ({beta*100:.2f}% speed of light)",
                },
                {
                    "id": "plot",
                    "title": "Lorentz Factor γ(v/c) Curve",
                    "type": "plotly",
                    "plot_kind": "2d",
                    "data": [
                        {"type": "scatter", "mode": "lines", "x": betas.round(4).tolist(), "y": gammas.round(4).tolist(), "line": {"color": "#059669", "width": 2.6}, "name": "γ(β)"},
                        {"type": "scatter", "mode": "markers", "x": [beta], "y": [gamma], "marker": {"color": "#e11d48", "size": 11}, "name": f"v = {beta}c"},
                    ],
                    "layout": {"title": "Relativistic Lorentz Factor", "xaxis": {"title": "v / c"}, "yaxis": {"title": "γ"}},
                },
            ],
        }

    # 6. Ohm's Law / Kinetic Energy / Wavelength / Ideal Gas / Schwarzschild radius
    m_ohm = re.match(r"^(?:ohms?\s+law|ohm)\s+v\s*=?\s*([\d.]+)\s+r\s*=?\s*([\d.]+)$", ql)
    if m_ohm:
        V, R = float(m_ohm.group(1)), max(1e-9, float(m_ohm.group(2)))
        I = V / R
        P = V * I
        return {
            "domain": "Physics & Engineering — Circuits",
            "accent": "science",
            "input_interpretation": f"Ohm's law circuit calculation (V = {V:g} V, R = {R:g} Ω)",
            "input_latex": f"I = \\frac{{V}}{{R}} = \\frac{{{V:g}}}{{{R:g}}} = {I:.4g}\\,\\text{{A}},\\quad P = VI = {P:.4g}\\,\\text{{W}}",
            "pods": [
                {
                    "id": "result",
                    "title": "Current & Power Dissipation",
                    "type": "result",
                    "primary": f"Current I = {I:.5g} A • Power P = {P:.5g} W",
                    "latex": f"I = {I:.5g}\\,\\text{{A}},\\quad P = {P:.5g}\\,\\text{{W}}",
                },
                {
                    "id": "steps",
                    "title": "Step-by-Step Circuit Equations",
                    "type": "steps",
                    "steps": [
                        f"Apply Ohm's Law I = V / R = {V:g} V / {R:g} Ω = {I:.5g} A.",
                        f"Compute Joule heating power P = V · I = {V:g} × {I:.5g} = {P:.5g} W.",
                    ],
                },
            ],
        }

    m_ke = re.match(r"^kinetic\s+energy\s+m\s*=?\s*([\d.]+)\s+v\s*=?\s*([\d.]+)$", ql)
    if m_ke:
        m_val, v_val = float(m_ke.group(1)), float(m_ke.group(2))
        ke = 0.5 * m_val * (v_val ** 2)
        mom = m_val * v_val
        return {
            "domain": "Physics — Classical Mechanics",
            "accent": "science",
            "input_interpretation": f"Translational kinetic energy (m = {m_val:g} kg, v = {v_val:g} m/s)",
            "input_latex": f"K = \\frac{{1}}{{2}} m v^2 = \\frac{{1}}{{2}}({m_val:g})({v_val:g})^2 = {ke:,.6g}\\,\\text{{J}}",
            "pods": [
                {
                    "id": "result",
                    "title": "Kinetic Energy & Momentum",
                    "type": "result",
                    "primary": f"K = {ke:,.6g} J ({ke/1000:,.6g} kJ) • Momentum p = {mom:,.6g} kg·m/s",
                    "latex": f"K = {ke:,.6g}\\,\\text{{J}},\\quad p = {mom:,.6g}\\,\\text{{kg}}\\cdot\\text{{m/s}}",
                }
            ],
        }

    m_wave = re.match(r"^wavelength\s+(?:freq|f)\s*=?\s*([\d.eE+-]+)$", ql)
    if m_wave:
        freq = max(1e-9, float(m_wave.group(1)))
        c = 299792458.0
        h = 6.62607015e-34
        lam = c / freq
        E_j = h * freq
        E_ev = E_j / 1.602176634e-19
        return {
            "domain": "Physics — Optics & Quantum",
            "accent": "science",
            "input_interpretation": f"Electromagnetic wave properties at frequency ν = {freq:.4e} Hz",
            "input_latex": f"\\lambda = \\frac{{c}}{{\\nu}} = {lam:.4e}\\,\\text{{m}},\\quad E = h\\nu = {E_ev:.4g}\\,\\text{{eV}}",
            "pods": [
                {
                    "id": "result",
                    "title": "Wavelength & Photon Energy",
                    "type": "result",
                    "primary": f"λ = {lam*1e9:.4g} nm ({lam:.4e} m) • E = {E_ev:.4g} eV",
                    "latex": f"\\lambda = {lam*1e9:.4g}\\,\\text{{nm}},\\quad E = {E_ev:.4g}\\,\\text{{eV}}",
                }
            ],
        }

    m_gas = re.match(r"^ideal\s+gas\s+n\s*=?\s*([\d.]+)\s+t\s*=?\s*([\d.]+)\s+v\s*=?\s*([\d.]+)$", ql)
    if m_gas:
        n_m, T_k, V_m3 = float(m_gas.group(1)), float(m_gas.group(2)), max(1e-9, float(m_gas.group(3)))
        R = 8.314462618
        P_pa = (n_m * R * T_k) / V_m3
        P_atm = P_pa / 101325.0
        return {
            "domain": "Physics & Chemistry — Thermodynamics",
            "accent": "science",
            "input_interpretation": f"Ideal gas pressure (n = {n_m:g} mol, T = {T_k:g} K, V = {V_m3:g} m³)",
            "input_latex": f"P = \\frac{{nRT}}{{V}} = {P_pa:,.2f}\\,\\text{{Pa}} = {P_atm:.4f}\\,\\text{{atm}}",
            "pods": [
                {
                    "id": "result",
                    "title": "Ideal Gas Pressure (PV = nRT)",
                    "type": "result",
                    "primary": f"P = {P_pa:,.2f} Pa ({P_pa/1000:.3f} kPa • {P_atm:.4f} atm)",
                    "latex": f"P = {P_pa:,.2f}\\,\\text{{Pa}}",
                }
            ],
        }

    m_bh = re.match(r"^(?:schwarzschild|black hole)\s+(?:mass\s*=?\s*)?([\d.eE+-]+)\s*(kg|solar masses|msun)?$", ql)
    if m_bh:
        val = float(m_bh.group(1))
        unit = (m_bh.group(2) or "solar masses").strip()
        mass_kg = val if unit == "kg" else val * 1.9885e30
        G = 6.67430e-11
        c = 299792458.0
        rs = (2 * G * mass_kg) / (c ** 2)
        return {
            "domain": "Astrophysics — General Relativity",
            "accent": "science",
            "input_interpretation": f"Schwarzschild event horizon radius for M = {mass_kg:.4e} kg",
            "input_latex": f"r_s = \\frac{{2GM}}{{c^2}} = {rs:,.4g}\\,\\text{{m}}",
            "pods": [
                {
                    "id": "result",
                    "title": "Schwarzschild Radius",
                    "type": "result",
                    "primary": f"r_s = {rs:,.4g} m ({rs/1000:,.4g} km)",
                    "latex": f"r_s = \\frac{{2GM}}{{c^2}} = {rs:,.4g}\\,\\text{{m}}",
                    "subtitle": f"Mass = {mass_kg / 1.9885e30:.4g} Solar Masses",
                }
            ],
        }

    return None
