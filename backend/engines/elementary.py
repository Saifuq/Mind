"""Elementary Math, Fractions, Percentages, Number Bases, Modular Arithmetic, Inequalities & Combinatorics Engine."""

import math
import re
from typing import Any, Dict, List, Optional
import sympy as sp

from backend.engines.math_engine import _to_roman, safe_parse


def _number_line_plot(intervals: List[Dict[str, Any]], title: str) -> Dict[str, Any]:
    """Generate a clean interactive Plotly number-line visualization."""
    traces: List[Dict[str, Any]] = [
        {
            "type": "scatter",
            "mode": "lines",
            "x": [-12, 12],
            "y": [0, 0],
            "line": {"color": "#94a3b8", "width": 2},
            "hoverinfo": "skip",
            "showlegend": False,
        }
    ]
    for iv in intervals:
        lo = -12.0 if iv["lo"] is None else max(-12.0, float(iv["lo"]))
        hi = 12.0 if iv["hi"] is None else min(12.0, float(iv["hi"]))
        traces.append(
            {
                "type": "scatter",
                "mode": "lines",
                "name": iv.get("label", "Solution Interval"),
                "x": [lo, hi],
                "y": [0, 0],
                "line": {"color": "#7c3aed", "width": 7},
            }
        )
        if iv["lo"] is not None:
            traces.append(
                {
                    "type": "scatter",
                    "mode": "markers",
                    "name": f"x = {iv['lo']:g}",
                    "x": [float(iv["lo"])],
                    "y": [0],
                    "marker": {
                        "size": 12,
                        "color": "#7c3aed" if iv.get("lo_closed") else "#ffffff",
                        "line": {"color": "#7c3aed", "width": 2.5},
                    },
                    "showlegend": False,
                }
            )
        if iv["hi"] is not None:
            traces.append(
                {
                    "type": "scatter",
                    "mode": "markers",
                    "name": f"x = {iv['hi']:g}",
                    "x": [float(iv["hi"])],
                    "y": [0],
                    "marker": {
                        "size": 12,
                        "color": "#7c3aed" if iv.get("hi_closed") else "#ffffff",
                        "line": {"color": "#7c3aed", "width": 2.5},
                    },
                    "showlegend": False,
                }
            )
    return {
        "id": "number_line",
        "title": "Number Line Visualization",
        "type": "plotly",
        "plot_kind": "2d",
        "data": traces,
        "layout": {
            "title": title,
            "xaxis": {"title": "x", "range": [-11, 11], "dtick": 2},
            "yaxis": {"visible": False, "range": [-0.8, 0.8]},
            "height": 220,
        },
    }


def try_elementary_query(query: str) -> Optional[Dict[str, Any]]:
    q = query.strip()
    ql = q.lower()

    # 1. Word problem: speed/distance/time
    m_speed = re.search(
        r"travels\s+([\d.]+)\s*(km|miles|mi|m)\s+in\s+([\d.]+)\s*(hours?|hrs?|h|minutes?|min|seconds?|s)\b",
        ql,
    )
    if m_speed:
        dist = float(m_speed.group(1))
        d_unit = m_speed.group(2)
        t_val = float(m_speed.group(3))
        t_unit = m_speed.group(4)
        hours = t_val / 60.0 if t_unit.startswith("m") else (t_val / 3600.0 if t_unit.startswith("s") else t_val)
        km = dist * 1.609344 if d_unit in ("miles", "mi") else (dist / 1000.0 if d_unit == "m" else dist)
        speed_kmh = km / hours
        speed_mph = speed_kmh * 0.62137119
        speed_ms = speed_kmh / 3.6
        return {
            "domain": "Elementary Math — Word Problem",
            "accent": "math",
            "input_interpretation": f"Average speed for {dist:g} {d_unit} in {t_val:g} {t_unit}",
            "input_latex": f"v = \\frac{{d}}{{t}} = \\frac{{{km:g}\\,\\text{{km}}}}{{{hours:g}\\,\\text{{h}}}} = {speed_kmh:.4g}\\,\\text{{km/h}}",
            "pods": [
                {
                    "id": "result",
                    "title": "Calculated Speed",
                    "type": "result",
                    "primary": f"{speed_kmh:.4g} km/h ({speed_mph:.4g} mph • {speed_ms:.4g} m/s)",
                    "latex": f"v = {speed_kmh:.4g}\\,\\text{{km/h}}",
                },
                {
                    "id": "steps",
                    "title": "Step-by-Step Word Problem Solution",
                    "type": "steps",
                    "steps": [
                        f"Identify distance d = {dist:g} {d_unit} ({km:g} km) and time t = {t_val:g} {t_unit} ({hours:g} hours).",
                        "Apply the uniform rate equation: speed = distance ÷ time.",
                        f"Compute v = {km:g} / {hours:g} = {speed_kmh:.4g} km/h ({speed_ms:.4g} m/s).",
                    ],
                },
            ],
        }

    # 2. Percentages: "15% of 240"
    m_pct_of = re.match(r"^([-+]?\d*\.?\d+)\s*%\s+of\s+([-+]?\d*\.?\d+)$", ql)
    if m_pct_of:
        p = float(m_pct_of.group(1))
        base = float(m_pct_of.group(2))
        val = (p / 100.0) * base
        return {
            "domain": "Elementary Math — Percentages",
            "accent": "math",
            "input_interpretation": f"Compute {p:g}% of {base:g}",
            "input_latex": f"{p:g}\\% \\times {base:g} = \\frac{{{p:g}}}{{100}} \\times {base:g} = {val:g}",
            "pods": [
                {
                    "id": "result",
                    "title": "Percentage Value",
                    "type": "result",
                    "primary": f"{val:g}",
                    "latex": f"\\frac{{{p:g}}}{{100}} \\cdot {base:g} = {val:g}",
                    "subtitle": f"Decimal multiplier: {p/100:g}",
                },
                {
                    "id": "steps",
                    "title": "Step-by-Step Percentage Calculation",
                    "type": "steps",
                    "steps": [
                        f"Convert {p:g}% to a decimal by dividing by 100: {p:g}/100 = {p/100:g}.",
                        f"Multiply by {base:g}: {p/100:g} × {base:g} = {val:g}.",
                    ],
                },
            ],
        }

    # "25 is what percent of 80"
    m_what_pct = re.match(r"^([-+]?\d*\.?\d+)\s+is\s+what\s+percent\s+of\s+([-+]?\d*\.?\d+)\??$", ql)
    if m_what_pct:
        part = float(m_what_pct.group(1))
        whole = float(m_what_pct.group(2))
        pct = (part / whole) * 100.0
        frac = sp.Rational(str(part)) / sp.Rational(str(whole))
        return {
            "domain": "Elementary Math — Percentages",
            "accent": "math",
            "input_interpretation": f"What percentage of {whole:g} is {part:g}?",
            "input_latex": f"\\frac{{{part:g}}}{{{whole:g}}} \\times 100\\% = {pct:.6g}\\%",
            "pods": [
                {
                    "id": "result",
                    "title": "Percentage Ratio",
                    "type": "result",
                    "primary": f"{pct:.6g}%",
                    "latex": f"\\frac{{{part:g}}}{{{whole:g}}} = {sp.latex(frac)} = {pct:.6g}\\%",
                    "subtitle": f"Reduced fraction: {frac}",
                },
                {
                    "id": "steps",
                    "title": "Step-by-Step Derivation",
                    "type": "steps",
                    "steps": [
                        f"Form the ratio {part:g} / {whole:g} = {frac} = {part/whole:.6g}.",
                        f"Multiply by 100% → {pct:.6g}%.",
                    ],
                },
            ],
        }

    # "percent change from 40 to 52"
    m_pch = re.match(r"^percent\s+change\s+from\s+([-+]?\d*\.?\d+)\s+to\s+([-+]?\d*\.?\d+)$", ql)
    if m_pch:
        a, b = float(m_pch.group(1)), float(m_pch.group(2))
        diff = b - a
        pct = (diff / abs(a)) * 100.0
        return {
            "domain": "Elementary Math — Percentages",
            "accent": "math",
            "input_interpretation": f"Percentage change from {a:g} to {b:g}",
            "input_latex": f"\\frac{{{b:g} - {a:g}}}{{|{a:g}|}} \\times 100\\% = {pct:+.4g}\\%",
            "pods": [
                {
                    "id": "result",
                    "title": "Percentage Change",
                    "type": "result",
                    "primary": f"{abs(pct):.4g}% {'increase' if diff >= 0 else 'decrease'} ({pct:+.4g}%)",
                    "subtitle": f"Absolute change: {diff:+g}",
                },
                {
                    "id": "steps",
                    "title": "Step-by-Step Percentage Change",
                    "type": "steps",
                    "steps": [
                        f"Compute absolute difference: {b:g} − {a:g} = {diff:+g}.",
                        f"Divide by initial baseline |{a:g}|: {diff/abs(a):+.6g}.",
                        f"Multiply by 100% → {pct:+.4g}%.",
                    ],
                },
            ],
        }

    # "ratio 24:36"
    m_rat = re.match(r"^ratio\s+(\d+)\s*:\s*(\d+)$", ql)
    if m_rat:
        a, b = int(m_rat.group(1)), int(m_rat.group(2))
        g = math.gcd(a, b)
        sa, sb = a // g, b // g
        return {
            "domain": "Elementary Math — Ratios",
            "accent": "math",
            "input_interpretation": f"Simplify ratio {a}:{b}",
            "input_latex": f"{a}:{b} = {sa}:{sb}",
            "pods": [
                {
                    "id": "result",
                    "title": "Simplified Ratio",
                    "type": "result",
                    "primary": f"{sa}:{sb} (Decimal {a/b:.6g})",
                    "latex": f"{a}:{b} = {sa}:{sb}",
                    "subtitle": f"Greatest common divisor gcd({a}, {b}) = {g}",
                },
                {
                    "id": "steps",
                    "title": "Ratio Simplification Steps",
                    "type": "steps",
                    "steps": [
                        f"Find gcd({a}, {b}) = {g}.",
                        f"Divide both parts by {g}: {a}÷{g} : {b}÷{g} = {sa}:{sb}.",
                    ],
                },
            ],
        }

    # 3. Fractions: reduce, compare, decimal -> fraction
    m_red = re.match(r"^(?:reduce|simplify fraction)\s+(-?\d+)\s*/\s*(-?\d+)$", ql)
    if m_red:
        num, den = int(m_red.group(1)), int(m_red.group(2))
        r = sp.Rational(num, den)
        g = math.gcd(abs(num), abs(den))
        return {
            "domain": "Elementary Math — Fractions",
            "accent": "math",
            "input_interpretation": f"Reduce fraction {num}/{den} to lowest terms",
            "input_latex": f"\\frac{{{num}}}{{{den}}} = {sp.latex(r)}",
            "pods": [
                {
                    "id": "result",
                    "title": "Reduced Fraction",
                    "type": "result",
                    "primary": f"{r} (= {float(r):.8g})",
                    "latex": f"\\frac{{{num}}}{{{den}}} = {sp.latex(r)}",
                    "subtitle": f"Divide numerator and denominator by gcd = {g}",
                },
                {
                    "id": "steps",
                    "title": "Fraction Reduction Steps",
                    "type": "steps",
                    "steps": [
                        f"Find greatest common divisor: gcd({abs(num)}, {abs(den)}) = {g}.",
                        f"Divide numerator and denominator by {g}: ({num}/{g}) / ({den}/{g}) = {r}.",
                    ],
                },
            ],
        }

    m_fcmp = re.match(r"^compare\s+(-?\d+/\d+)\s+and\s+(-?\d+/\d+)$", ql)
    if m_fcmp:
        f1, f2 = sp.Rational(m_fcmp.group(1)), sp.Rational(m_fcmp.group(2))
        lcm_d = sp.ilcm(f1.q, f2.q)
        rel = ">" if f1 > f2 else ("<" if f1 < f2 else "=")
        return {
            "domain": "Elementary Math — Fractions",
            "accent": "math",
            "input_interpretation": f"Compare fractions {f1} and {f2}",
            "input_latex": f"{sp.latex(f1)} {rel} {sp.latex(f2)}",
            "pods": [
                {
                    "id": "result",
                    "title": "Fraction Comparison",
                    "type": "result",
                    "primary": f"{f1} {rel} {f2}",
                    "latex": f"{sp.latex(f1)} {rel} {sp.latex(f2)}",
                    "subtitle": f"Decimal equivalents: {float(f1):.6f} vs {float(f2):.6f} • Common denominator: {lcm_d}",
                },
                {
                    "id": "steps",
                    "title": "Common Denominator Method",
                    "type": "steps",
                    "steps": [
                        f"Compute least common denominator lcm({f1.q}, {f2.q}) = {lcm_d}.",
                        f"Rewrite {f1} = {f1.p * (lcm_d // f1.q)}/{lcm_d} and {f2} = {f2.p * (lcm_d // f2.q)}/{lcm_d}.",
                        f"Compare numerators: {f1.p * (lcm_d // f1.q)} {rel} {f2.p * (lcm_d // f2.q)} → {f1} {rel} {f2}.",
                    ],
                },
            ],
        }

    m_d2f = re.match(r"^(?:convert\s+)?([-+]?\d*\.\d+)\s+to\s+fraction$", ql)
    if m_d2f:
        dec = m_d2f.group(1)
        r = sp.Rational(dec)
        return {
            "domain": "Elementary Math — Fractions",
            "accent": "math",
            "input_interpretation": f"Convert decimal {dec} to an exact fraction",
            "input_latex": f"{dec} = {sp.latex(r)}",
            "pods": [
                {
                    "id": "result",
                    "title": "Exact Rational Equivalent",
                    "type": "result",
                    "primary": f"{r}",
                    "latex": f"{dec} = {sp.latex(r)}",
                    "subtitle": f"Percentage: {float(r)*100:g}%",
                }
            ],
        }

    # 4. Number Bases & Roman Numerals
    m_tobase = re.match(r"^(\d+)\s+in\s+(binary|octal|hex|hexadecimal|roman|roman numerals)$", ql)
    if m_tobase:
        n_val = int(m_tobase.group(1))
        target = m_tobase.group(2)
        if "roman" in target:
            rom = _to_roman(n_val)
            return {
                "domain": "Elementary Math — Roman Numerals",
                "accent": "math",
                "input_interpretation": f"Convert {n_val} to Roman numerals",
                "input_latex": f"{n_val} = \\text{{{rom}}}",
                "pods": [{"id": "result", "title": "Roman Numeral", "type": "result", "primary": rom}],
            }
        base_map = {"binary": (2, bin(n_val)[2:]), "octal": (8, oct(n_val)[2:]), "hex": (16, hex(n_val)[2:].upper()), "hexadecimal": (16, hex(n_val)[2:].upper())}
        b_num, rep = base_map[target]
        steps = []
        cur = n_val
        while cur > 0 and len(steps) < 16:
            q_div, rem = divmod(cur, b_num)
            rem_ch = hex(rem)[2:].upper() if b_num == 16 else str(rem)
            steps.append(f"{cur} ÷ {b_num} = {q_div} remainder {rem_ch}")
            cur = q_div
        return {
            "domain": "Elementary Math — Number Bases",
            "accent": "math",
            "input_interpretation": f"Convert {n_val} (base 10) to base {b_num} ({target})",
            "input_latex": f"{n_val}_{{10}} = \\text{{{rep}}}_{{{b_num}}}",
            "pods": [
                {"id": "result", "title": f"Base-{b_num} Representation", "type": "result", "primary": rep, "subtitle": f"Binary: {bin(n_val)[2:]} • Octal: {oct(n_val)[2:]} • Hex: 0x{hex(n_val)[2:].upper()}"},
                {"id": "steps", "title": "Repeated Division by Base", "type": "steps", "steps": steps + [f"Read remainders bottom-to-top → {rep}."]},
            ],
        }

    m_rom = re.match(r"^roman\s+(\d+)$", ql)
    if m_rom:
        n_val = int(m_rom.group(1))
        rom = _to_roman(n_val)
        return {
            "domain": "Elementary Math — Roman Numerals",
            "accent": "math",
            "input_interpretation": f"Roman numeral representation of {n_val}",
            "input_latex": f"{n_val} = \\text{{{rom}}}",
            "pods": [{"id": "result", "title": "Roman Numeral", "type": "result", "primary": rom}],
        }

    m_frombin = re.match(r"^([01]+)\s+binary\s+to\s+decimal$", ql)
    if m_frombin:
        b_str = m_frombin.group(1)
        val = int(b_str, 2)
        terms = [f"2^{len(b_str) - 1 - i}" for i, ch in enumerate(b_str) if ch == "1"]
        return {
            "domain": "Elementary Math — Number Bases",
            "accent": "math",
            "input_interpretation": f"Convert binary {b_str}₂ to decimal",
            "input_latex": f"{b_str}_2 = {val}_{{10}}",
            "pods": [
                {"id": "result", "title": "Decimal Equivalent", "type": "result", "primary": f"{val:,}", "subtitle": f"Hex: 0x{hex(val)[2:].upper()} • Octal: {oct(val)[2:]}"},
                {"id": "steps", "title": "Positional Expansion", "type": "steps", "steps": [f"Sum powers of 2 at '1' bits: {' + '.join(terms)} = {val:,}."]},
            ],
        }

    # 5. Modular Arithmetic: "17 mod 5", "2^100 mod 7", "solve 3x = 2 mod 7"
    m_mod_solve = re.match(r"^solve\s+(\d+)\s*\*?\s*x\s*=\s*(-?\d+)\s+mod\s+(\d+)$", ql)
    if m_mod_solve:
        a_c, b_c, m_c = int(m_mod_solve.group(1)), int(m_mod_solve.group(2)), int(m_mod_solve.group(3))
        inv = sp.mod_inverse(a_c, m_c)
        x_sol = (inv * b_c) % m_c
        return {
            "domain": "Number Theory — Modular Arithmetic",
            "accent": "math",
            "input_interpretation": f"Solve linear congruence {a_c}x ≡ {b_c} (mod {m_c})",
            "input_latex": f"{a_c}x \\equiv {b_c} \\pmod{{{m_c}}} \\implies x \\equiv {x_sol} \\pmod{{{m_c}}}",
            "pods": [
                {"id": "result", "title": "Congruence Solution", "type": "result", "primary": f"x ≡ {x_sol} (mod {m_c})", "latex": f"x \\equiv {x_sol} \\pmod{{{m_c}}}"},
                {"id": "steps", "title": "Modular Inverse Steps", "type": "steps", "steps": [f"Compute modular inverse {a_c}⁻¹ ≡ {inv} (mod {m_c}) via Extended Euclidean Algorithm.", f"Multiply both sides by {inv}: x ≡ {inv}·{b_c} ≡ {x_sol} (mod {m_c})."]},
            ],
        }

    m_mod = re.match(r"^(.+?)\s+mod\s+(\d+)$", ql)
    if m_mod:
        base_str, mod_str = m_mod.group(1).strip(), m_mod.group(2).strip()
        m_val = int(mod_str)
        m_pow = re.match(r"^(\d+)\s*\^\s*(\d+)$", base_str)
        if m_pow:
            b_i, e_i = int(m_pow.group(1)), int(m_pow.group(2))
            res = pow(b_i, e_i, m_val)
            return {
                "domain": "Number Theory — Modular Arithmetic",
                "accent": "math",
                "input_interpretation": f"Compute {b_i}^{e_i} mod {m_val}",
                "input_latex": f"{b_i}^{{{e_i}}} \\bmod {m_val} = {res}",
                "pods": [
                    {"id": "result", "title": "Modular Remainder", "type": "result", "primary": f"{res}", "latex": f"{b_i}^{{{e_i}}} \\equiv {res} \\pmod{{{m_val}}}", "subtitle": "Computed via binary modular exponentiation"},
                ],
            }
        try:
            expr_val = int(safe_parse(base_str))
            res = expr_val % m_val
            return {
                "domain": "Number Theory — Modular Arithmetic",
                "accent": "math",
                "input_interpretation": f"Compute {expr_val} mod {m_val}",
                "input_latex": f"{expr_val} \\bmod {m_val} = {res}",
                "pods": [{"id": "result", "title": "Modular Remainder", "type": "result", "primary": f"{res}", "subtitle": f"{expr_val} = {expr_val // m_val} × {m_val} + {res}"}],
            }
        except Exception:
            pass

    # 6. Combinatorics: "10 choose 3", "C(10, 3)", "P(10, 3)", "20!"
    m_comb = re.match(r"^(?:(\d+)\s+choose\s+(\d+)|c\(\s*(\d+)\s*,\s*(\d+)\s*\)|p\(\s*(\d+)\s*,\s*(\d+)\s*\)|(\d+)!)$", ql)
    if m_comb:
        if m_comb.group(7) is not None:
            n_v = min(200, int(m_comb.group(7)))
            val = math.factorial(n_v)
            return {
                "domain": "Combinatorics",
                "accent": "math",
                "input_interpretation": f"Factorial {n_v}!",
                "input_latex": f"{n_v}! = {val}",
                "pods": [{"id": "result", "title": f"{n_v}!", "type": "result", "primary": f"{val:,}"}],
            }
        is_perm = m_comb.group(5) is not None
        n_v = int(m_comb.group(1) or m_comb.group(3) or m_comb.group(5))
        k_v = int(m_comb.group(2) or m_comb.group(4) or m_comb.group(6))
        if is_perm:
            val = math.perm(n_v, k_v)
            ltx = f"P({n_v}, {k_v}) = \\frac{{{n_v}!}}{{({n_v}-{k_v})!}} = {val:,}"
        else:
            val = math.comb(n_v, k_v)
            ltx = f"\\binom{{{n_v}}}{{{k_v}}} = \\frac{{{n_v}!}}{{{k_v}!({n_v}-{k_v})!}} = {val:,}"
        return {
            "domain": "Combinatorics",
            "accent": "math",
            "input_interpretation": f"{'Permutations' if is_perm else 'Binomial coefficient'}: n={n_v}, k={k_v}",
            "input_latex": ltx,
            "pods": [{"id": "result", "title": "Exact Combinatorial Count", "type": "result", "primary": f"{val:,}", "latex": ltx}],
        }

    # 7. Inequalities & Number Line: "solve inequality 2x - 3 < 7", "number line x > -2 and x <= 5"
    if ql.startswith(("solve inequality ", "number line ", "inequality ")) or re.search(r"[<>]=?", ql):
        if "->" not in ql and not ql.startswith(("plot", "d/d", "limit", "integrate")):
            try:
                body = re.sub(r"^(?:solve\s+inequality|number\s+line|inequality)\s+", "", q, flags=re.IGNORECASE).strip()
                x_sym = sp.Symbol("x", real=True)
                clauses = [c.strip() for c in re.split(r"\band\b", body, flags=re.IGNORECASE) if c.strip()]
                ineqs = [safe_parse(c, {"x": x_sym}) for c in clauses]
                sol = sp.reduce_inequalities(ineqs, x_sym)
                sol_set = sol.as_set()
                intervals_vis: List[Dict[str, Any]] = []
                if isinstance(sol_set, sp.Interval):
                    intervals_vis.append({
                        "lo": None if sol_set.start == -sp.oo else float(sol_set.start.evalf()),
                        "hi": None if sol_set.end == sp.oo else float(sol_set.end.evalf()),
                        "lo_closed": not sol_set.left_open,
                        "hi_closed": not sol_set.right_open,
                        "label": str(sol_set),
                    })
                elif isinstance(sol_set, sp.Union):
                    for part in sol_set.args:
                        if isinstance(part, sp.Interval):
                            intervals_vis.append({
                                "lo": None if part.start == -sp.oo else float(part.start.evalf()),
                                "hi": None if part.end == sp.oo else float(part.end.evalf()),
                                "lo_closed": not part.left_open,
                                "hi_closed": not part.right_open,
                                "label": str(part),
                            })

                pods: List[Dict[str, Any]] = [
                    {
                        "id": "result",
                        "title": "Inequality & Interval Solution",
                        "type": "result",
                        "primary": f"x ∈ {sol_set}",
                        "latex": f"x \\in {sp.latex(sol_set)}",
                        "subtitle": f"Logical form: {sol}",
                    },
                    {
                        "id": "steps",
                        "title": "Step-by-Step Inequality Solving",
                        "type": "steps",
                        "steps": [
                            f"Parse inequality constraint(s): {', '.join(clauses)}.",
                            f"Determine critical boundary points and test interval signs.",
                            f"Solution interval: x ∈ {sol_set}.",
                        ],
                    },
                ]
                if intervals_vis:
                    pods.append(_number_line_plot(intervals_vis, f"Number Line: x ∈ {sol_set}"))
                return {
                    "domain": "Elementary Math & Algebra — Inequalities",
                    "accent": "math",
                    "input_interpretation": f"Solve inequality: {body}",
                    "input_latex": sp.latex(sol),
                    "pods": pods,
                }
            except Exception:
                pass

    return None
