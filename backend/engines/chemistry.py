"""Chemistry Engine for Mind: Periodic Table, Formula Molar Mass Parser & SymPy Stoichiometry Balancer."""

import re
from math import gcd
from functools import reduce
from typing import Dict, List, Optional, Tuple
import sympy as sp

from backend.data.elements import (
    BY_NAME,
    BY_SYMBOL,
    BY_SYMBOL_EXACT,
    BY_Z,
    COMMON_COMPOUNDS,
    ELEMENTS,
)


def parse_chemical_formula(formula: str) -> Optional[Dict[str, int]]:
    """Parse chemical formula like H2SO4, Fe2(SO4)3, CuSO4*5H2O into element counts."""
    clean = formula.strip().replace("·", "*").replace(".", "*")
    if not clean or not re.match(r"^[A-Za-z0-9()\[\]*]+$", clean):
        return None

    parts = clean.split("*")
    total: Dict[str, int] = {}

    for part in parts:
        part = part.strip()
        if not part:
            return None
        mult_match = re.match(r"^(\d+)(.+)$", part)
        part_mult = 1
        body = part
        if mult_match:
            part_mult = int(mult_match.group(1))
            body = mult_match.group(2)

        counts = _parse_group(body)
        if not counts:
            return None
        for el, cnt in counts.items():
            total[el] = total.get(el, 0) + cnt * part_mult

    return total if total else None


def _parse_group(expr: str) -> Optional[Dict[str, int]]:
    expr = expr.replace("[", "(").replace("]", ")")
    stack: List[Dict[str, int]] = [{}]
    i = 0
    n = len(expr)
    while i < n:
        ch = expr[i]
        if ch == "(":
            stack.append({})
            i += 1
        elif ch == ")":
            if len(stack) == 1:
                return None
            top = stack.pop()
            i += 1
            num_start = i
            while i < n and expr[i].isdigit():
                i += 1
            mult = int(expr[num_start:i]) if i > num_start else 1
            for el, cnt in top.items():
                stack[-1][el] = stack[-1].get(el, 0) + cnt * mult
        elif ch.isupper():
            sym = ch
            i += 1
            if i < n and expr[i].islower():
                sym += expr[i]
                i += 1
            if sym not in BY_SYMBOL_EXACT:
                return None
            num_start = i
            while i < n and expr[i].isdigit():
                i += 1
            cnt = int(expr[num_start:i]) if i > num_start else 1
            stack[-1][sym] = stack[-1].get(sym, 0) + cnt
        else:
            return None

    if len(stack) != 1:
        return None
    return stack[0]


def _latex_chem_formula(f: str) -> str:
    clean_f = re.sub(r"^\d+\s*", "", f.strip())
    out = re.sub(r"([A-Za-z]+)", r"\\mathrm{\1}", clean_f)
    out = re.sub(r"(?<=[})])(\d+)", r"_{\1}", out)
    return out.replace("*", "\\cdot ")


def _balance_reaction(lhs_str: str, rhs_str: str) -> Optional[Dict]:
    """Balance chemical equation using SymPy nullspace of elemental conservation matrix."""
    lhs_species = [s.strip() for s in lhs_str.split("+") if s.strip()]
    rhs_species = [s.strip() for s in rhs_str.split("+") if s.strip()]
    if not lhs_species or not rhs_species:
        return None

    all_species = lhs_species + rhs_species
    parsed: List[Dict[str, int]] = []
    elements_set: List[str] = []
    for sp_str in all_species:
        # Strip optional leading stoichiometric coefficient
        sp_clean = re.sub(r"^\d+\s*", "", sp_str)
        counts = parse_chemical_formula(sp_clean)
        if not counts:
            return None
        parsed.append(counts)
        for el in counts:
            if el not in elements_set:
                elements_set.append(el)

    n_lhs = len(lhs_species)
    matrix_rows: List[List[int]] = []
    for el in elements_set:
        row: List[int] = []
        for idx, counts in enumerate(parsed):
            sign = 1 if idx < n_lhs else -1
            row.append(sign * counts.get(el, 0))
        matrix_rows.append(row)

    M = sp.Matrix(matrix_rows)
    ns = M.nullspace()
    if not ns:
        return None

    vec = ns[0]
    lcm_den = sp.ilcm(*[sp.fraction(v)[1] for v in vec])
    coeffs = [int(v * lcm_den) for v in vec]
    if all(c < 0 for c in coeffs):
        coeffs = [-c for c in coeffs]
    if any(c <= 0 for c in coeffs):
        return None

    g = reduce(gcd, coeffs)
    coeffs = [c // g for c in coeffs]

    def fmt_side(species_list: List[str], side_coeffs: List[int]) -> str:
        parts = []
        for c, sp_name in zip(side_coeffs, species_list):
            sp_clean = re.sub(r"^\d+\s*", "", sp_name)
            parts.append(f"{c} {sp_clean}" if c > 1 else sp_clean)
        return " + ".join(parts)

    lhs_c = coeffs[:n_lhs]
    rhs_c = coeffs[n_lhs:]
    balanced_text = f"{fmt_side(lhs_species, lhs_c)} → {fmt_side(rhs_species, rhs_c)}"
    balanced_latex = (
        " + ".join(
            (f"{c}\\," if c > 1 else "") + _latex_chem_formula(s)
            for c, s in zip(lhs_c, lhs_species)
        )
        + " \\longrightarrow "
        + " + ".join(
            (f"{c}\\," if c > 1 else "") + _latex_chem_formula(s)
            for c, s in zip(rhs_c, rhs_species)
        )
    )

    atom_balance_rows = []
    for el in elements_set:
        l_total = sum(lhs_c[i] * parsed[i].get(el, 0) for i in range(n_lhs))
        r_total = sum(rhs_c[i] * parsed[n_lhs + i].get(el, 0) for i in range(len(rhs_species)))
        atom_balance_rows.append([el, BY_SYMBOL_EXACT[el]["name"], str(l_total), str(r_total), "Balanced"])

    steps = [
        f"Assign stoichiometric unknowns c₁, ..., c_{len(all_species)} to each chemical species.",
        f"Construct elemental conservation system A·c = 0 across {len(elements_set)} elements ({', '.join(elements_set)}).",
        f"Compute the integer kernel (nullspace) of the {len(elements_set)}×{len(all_species)} matrix via exact rational elimination.",
        f"Normalize primitive positive integer coefficients: {coeffs}.",
        f"Verify atom conservation on both sides: {balanced_text}.",
    ]

    return {
        "domain": "Chemistry — Stoichiometry",
        "accent": "science",
        "input_interpretation": f"Balance chemical equation: {lhs_str.strip()} → {rhs_str.strip()}",
        "input_latex": balanced_latex,
        "pods": [
            {
                "id": "result",
                "title": "Balanced Chemical Equation",
                "type": "result",
                "primary": balanced_text,
                "latex": balanced_latex,
                "subtitle": f"Stoichiometric coefficients: {coeffs}",
            },
            {
                "id": "steps",
                "title": "Linear Algebra Stoichiometry Derivation",
                "type": "steps",
                "steps": steps,
            },
            {
                "id": "conservation",
                "title": "Atom Conservation Audit",
                "type": "table",
                "headers": ["Symbol", "Element", "Reactants", "Products", "Status"],
                "rows": atom_balance_rows,
            },
        ],
    }


def _element_response(el: Dict) -> Dict:
    melt_c = f"{el['melt_k'] - 273.15:.2f} °C ({el['melt_k']} K)" if el["melt_k"] is not None else "Unknown"
    boil_c = f"{el['boil_k'] - 273.15:.2f} °C ({el['boil_k']} K)" if el["boil_k"] is not None else "Unknown"
    shells_str = " · ".join(str(s) for s in el["shells"])

    return {
        "domain": "Chemistry — Periodic Table",
        "accent": "science",
        "input_interpretation": f"Chemical element: {el['name']} ({el['symbol']}, Z = {el['z']})",
        "input_latex": f"^{{{el['mass']:.4g}}}_{{{el['z']}}}\\text{{{el['symbol']}}}",
        "pods": [
            {
                "id": "result",
                "title": f"{el['name']} ({el['symbol']})",
                "type": "result",
                "primary": f"Atomic Number {el['z']} • {el['mass']} u",
                "latex": f"\\text{{{el['name']}}}: Z = {el['z']},\\; m_a = {el['mass']}\\,\\text{{u}},\\; {el['config']}",
                "subtitle": f"{el['category']} • Period {el['period']}, Group {el['group']} ({el['block']}-block) • {el['phase']} at STP",
            },
            {
                "id": "element_card",
                "title": "Atomic & Electron Shell Structure",
                "type": "element",
                "element": el,
            },
            {
                "id": "properties",
                "title": "Physical & Chemical Properties",
                "type": "table",
                "headers": ["Property", "Value"],
                "rows": [
                    ["Atomic Mass (IUPAC)", f"{el['mass']} g/mol"],
                    ["Electron Configuration", el["config"]],
                    ["Electron Shells", shells_str],
                    ["Pauling Electronegativity", str(el["en"]) if el["en"] is not None else "N/A"],
                    ["Melting Point", melt_c],
                    ["Boiling Point", boil_c],
                    ["Density (STP)", f"{el['density']} g/cm³" if el["density"] is not None else "Unknown"],
                    ["Discovery Year", el["discovered"]],
                ],
            },
        ],
    }


def _compound_response(formula: str, counts: Dict[str, int], compound_meta: Optional[Dict] = None) -> Dict:
    total_mass = sum(BY_SYMBOL_EXACT[el]["mass"] * cnt for el, cnt in counts.items())
    total_atoms = sum(counts.values())
    rows = []
    labels = []
    masses = []
    steps = [f"Parse molecular formula '{formula}' into constituent atomic counts: {counts}."]
    for el, cnt in counts.items():
        rec = BY_SYMBOL_EXACT[el]
        sub_mass = rec["mass"] * cnt
        pct = (sub_mass / total_mass) * 100.0 if total_mass > 0 else 0.0
        rows.append([rec["name"], el, str(cnt), f"{rec['mass']:.4f}", f"{sub_mass:.4f}", f"{pct:.2f}%"])
        labels.append(f"{el} ({pct:.1f}%)")
        masses.append(round(pct, 2))
        steps.append(f"{el} ({rec['name']}): {cnt} × {rec['mass']:.4f} g/mol = {sub_mass:.4f} g/mol ({pct:.2f}% by mass).")

    steps.append(f"Sum elemental contributions: M = {total_mass:.4f} g/mol.")
    latex_formula = _latex_chem_formula(formula)
    title_name = compound_meta["iupac"] if compound_meta else formula

    pods = [
        {
            "id": "result",
            "title": "Molar Mass & Molecular Composition",
            "type": "result",
            "primary": f"{total_mass:.4f} g/mol",
            "latex": f"M({latex_formula}) = {total_mass:.4f}\\,\\text{{g/mol}}",
            "subtitle": f"{title_name} • {total_atoms} atoms per formula unit"
            + (f" • {compound_meta['notes']}" if compound_meta else ""),
        },
        {
            "id": "steps",
            "title": "Molar Mass Step-by-Step Breakdown",
            "type": "steps",
            "steps": steps,
        },
        {
            "id": "composition",
            "title": "Elemental Mass Fraction Table",
            "type": "table",
            "headers": ["Element", "Symbol", "Atoms", "Atomic Mass", "Contribution (g/mol)", "Mass %"],
            "rows": rows,
        },
        {
            "id": "chart",
            "title": "Elemental Mass Composition Chart",
            "type": "plotly",
            "plot_kind": "bar",
            "data": [
                {
                    "type": "bar",
                    "x": labels,
                    "y": masses,
                    "marker": {"color": ["#059669", "#7c3aed", "#0891b2", "#e11d48", "#f59e0b"][: len(labels)]},
                }
            ],
            "layout": {
                "title": f"Mass Composition of {formula} (%)",
                "yaxis": {"title": "Mass Percentage (%)"},
            },
        },
    ]

    return {
        "domain": "Chemistry — Molecular Analysis",
        "accent": "science",
        "input_interpretation": f"Chemical formula analysis: {formula}",
        "input_latex": latex_formula,
        "pods": pods,
    }


def try_chemistry_query(query: str) -> Optional[Dict]:
    q = query.strip()
    ql = q.lower()

    # 1. Chemical equation balancing: e.g. "balance Fe + O2 -> Fe2O3" or "Fe + O2 = Fe2O3"
    bal_q = re.sub(r"^(balance|balance equation)\s+", "", q, flags=re.IGNORECASE).strip()
    if "->" in bal_q or "=>" in bal_q or "-->" in bal_q:
        sep = "-->" if "-->" in bal_q else ("=>" if "=>" in bal_q else "->")
        lhs, rhs = bal_q.split(sep, 1)
        res = _balance_reaction(lhs, rhs)
        if res:
            return res

    # Also support "H2 + O2 = H2O" if both sides parse as chemical formulas
    if "=" in bal_q and "+" in bal_q and not any(ch in bal_q for ch in ["x", "y", "z", "sin", "cos"]):
        lhs, rhs = bal_q.split("=", 1)
        res = _balance_reaction(lhs, rhs)
        if res:
            return res

    # 2. Periodic table query
    if ql in ("periodic table", "elements"):
        return {
            "domain": "Chemistry — Periodic Table",
            "accent": "science",
            "input_interpretation": "Periodic Table of All 118 IUPAC Elements",
            "input_latex": "\\text{IUPAC Periodic System } (Z = 1 \\dots 118)",
            "pods": [
                {
                    "id": "result",
                    "title": "Periodic System Overview",
                    "type": "result",
                    "primary": "118 Elements • 7 Periods • 18 Groups",
                    "subtitle": "Click any element below or search any element name/symbol (e.g., 'gold', 'Fe', 'uranium')",
                },
                {
                    "id": "periodic_table",
                    "title": "Interactive Periodic Table",
                    "type": "periodic_table",
                    "elements": ELEMENTS,
                },
            ],
        }

    # 3. Element by atomic number: "element 79", "atomic number 6"
    m_z = re.match(r"^(?:element|atomic number|z\s*=)\s*(\d+)$", ql)
    if m_z:
        z = int(m_z.group(1))
        if z in BY_Z:
            return _element_response(BY_Z[z])

    # 4. Element by name or symbol
    clean_el = re.sub(r"^(element|molar mass of|properties of|atom)\s+", "", ql).strip()
    if clean_el in BY_NAME:
        return _element_response(BY_NAME[clean_el])
    if len(q.strip()) <= 3 and q.strip() in BY_SYMBOL_EXACT:
        return _element_response(BY_SYMBOL_EXACT[q.strip()])
    if clean_el in BY_SYMBOL and clean_el not in ("c", "i", "e", "n", "s", "w", "h", "v", "p", "f", "b", "k", "u", "o", "y"):
        return _element_response(BY_SYMBOL[clean_el])
    if ql.startswith("element ") and ql[8:].strip() in BY_SYMBOL:
        return _element_response(BY_SYMBOL[ql[8:].strip()])

    # 5. Common named compounds
    comp_key = re.sub(r"^(molar mass of|molecular weight of|formula of|chemistry of)\s+", "", ql).strip()
    if comp_key in COMMON_COMPOUNDS:
        meta = COMMON_COMPOUNDS[comp_key]
        counts = parse_chemical_formula(meta["formula"])
        if counts:
            return _compound_response(meta["formula"], counts, meta)

    # 6. Arbitrary chemical formula (require at least one digit or two distinct capitalized elements so plain words don't match)
    formula_candidate = re.sub(r"^(molar mass of|molecular weight of|formula)\s+", "", q, flags=re.IGNORECASE).strip()
    if re.search(r"\d", formula_candidate) or sum(1 for c in formula_candidate if c.isupper()) >= 2:
        counts = parse_chemical_formula(formula_candidate)
        if counts and (len(counts) >= 2 or any(v > 1 for v in counts.values())):
            return _compound_response(formula_candidate, counts)

    return None
