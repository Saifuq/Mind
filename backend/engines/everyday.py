"""Society, Culture & Everyday Life Engines for Mind: Words, Dates, Nutrition, Finance, Health, People & History."""

import math
import re
from collections import Counter
from datetime import date, datetime
from typing import Dict, List, Optional
import pytz

from backend.data.knowledge import HISTORY_EVENTS, NUTRITION_DB, PEOPLE_DB

MORSE_MAP = {
    "A": ".-", "B": "-...", "C": "-.-.", "D": "-..", "E": ".", "F": "..-.", "G": "--.", "H": "....",
    "I": "..", "J": ".---", "K": "-.-", "L": ".-..", "M": "--", "N": "-.", "O": "---", "P": ".--.",
    "Q": "--.-", "R": ".-.", "S": "...", "T": "-", "U": "..-", "V": "...-", "W": ".--", "X": "-..-",
    "Y": "-.--", "Z": "--..", "0": "-----", "1": ".----", "2": "..---", "3": "...--", "4": "....-",
    "5": ".....", "6": "-....", "7": "--...", "8": "---..", "9": "----.",
}

NATO_MAP = {
    "A": "Alfa", "B": "Bravo", "C": "Charlie", "D": "Delta", "E": "Echo", "F": "Foxtrot", "G": "Golf",
    "H": "Hotel", "I": "India", "J": "Juliett", "K": "Kilo", "L": "Lima", "M": "Mike", "N": "November",
    "O": "Oscar", "P": "Papa", "Q": "Quebec", "R": "Romeo", "S": "Sierra", "T": "Tango", "U": "Uniform",
    "V": "Victor", "W": "Whiskey", "X": "X-ray", "Y": "Yankee", "Z": "Zulu",
}

SCRABBLE_SCORES = {
    **{c: 1 for c in "AEILNORSTU"},
    **{c: 2 for c in "DG"},
    **{c: 3 for c in "BCMP"},
    **{c: 4 for c in "FHVWY"},
    "K": 5,
    "J": 8, "X": 8,
    "Q": 10, "Z": 10,
}


def _count_syllables(word: str) -> int:
    w = re.sub(r"[^a-z]", "", word.lower())
    if not w:
        return 0
    if len(w) <= 3:
        return 1
    w = re.sub(r"(?:[^laeiouy]es|ed|[^laeiouy]e)$", "", w)
    w = re.sub(r"^y", "", w)
    groups = re.findall(r"[aeiouy]{1,2}", w)
    return max(1, len(groups))


def _shannon_entropy(text: str) -> float:
    if not text:
        return 0.0
    counts = Counter(text)
    n = len(text)
    return -sum((c / n) * math.log2(c / n) for c in counts.values())


def _parse_date_str(s: str) -> Optional[date]:
    s = s.strip().lower()
    if s in ("today", "now"):
        return date.today()
    for fmt in ("%Y-%m-%d", "%d-%m-%Y", "%m/%d/%Y", "%Y/%m/%d", "%B %d, %Y", "%b %d, %Y", "%d %B %Y", "%d %b %Y"):
        try:
            return datetime.strptime(s, fmt).date()
        except ValueError:
            continue
    return None


def try_everyday_query(query: str) -> Optional[Dict]:
    q = query.strip()
    ql = q.lower()

    # 1. People (Mathematicians, Scientists, Inventors)
    p_key = re.sub(r"^(?:who is|who was|biography of|person)\s+", "", ql).strip().rstrip("?")
    for k, person in PEOPLE_DB.items():
        if p_key == k or p_key in k.split():
            return {
                "domain": "Society & Culture — People",
                "accent": "society",
                "input_interpretation": f"Biographical & Academic Profile: {person['name']}",
                "input_latex": person["equation"],
                "pods": [
                    {
                        "id": "result",
                        "title": person["name"],
                        "type": "result",
                        "primary": f"{person['nationality']} • {person['fields']}",
                        "latex": person["equation"],
                        "subtitle": f"Born {person['born']} • Died {person['died']}",
                    },
                    {
                        "id": "bio",
                        "title": "Contributions & Legacy",
                        "type": "table",
                        "headers": ["Attribute", "Details"],
                        "rows": [
                            ["Lifespan", f"{person['born']} to {person['died']}"],
                            ["Fields", person["fields"]],
                            ["Landmark Contributions", person["famous_for"]],
                            ["Notable Quote", f"\"{person['quote']}\""],
                        ],
                    },
                ],
            }

    # 2. History timeline
    if ql in ("history", "scientific history", "timeline", "historical timeline"):
        return {
            "domain": "Society & Culture — History",
            "accent": "society",
            "input_interpretation": "Milestones in Science, Mathematics & Civilization",
            "input_latex": "\\text{Chronology } (300\\,\\text{BCE} \\to 2015\\,\\text{CE})",
            "pods": [
                {
                    "id": "result",
                    "title": "Academic & Scientific Timeline",
                    "type": "result",
                    "primary": f"{len(HISTORY_EVENTS)} Landmark Breakthroughs",
                    "subtitle": "From Euclid's Elements to LIGO Gravitational Waves",
                },
                {
                    "id": "table",
                    "title": "Chronological Milestones",
                    "type": "table",
                    "headers": ["Year", "Milestone", "Domain", "Significance"],
                    "rows": [[f"{abs(e['year'])} BCE" if e["year"] < 0 else str(e["year"]), e["title"], e["domain"], e["summary"]] for e in HISTORY_EVENTS],
                },
            ],
        }

    # 3. Food & Nutrition (e.g., "nutrition apple", "2 eggs", "compare apple vs banana", "calories in salmon")
    m_food_cmp = re.match(r"^(?:compare\s+)?([a-z\s]+?)\s+vs\.?\s+([a-z\s]+)$", ql)
    if m_food_cmp and m_food_cmp.group(1).strip() in NUTRITION_DB and m_food_cmp.group(2).strip() in NUTRITION_DB:
        f1 = NUTRITION_DB[m_food_cmp.group(1).strip()]
        f2 = NUTRITION_DB[m_food_cmp.group(2).strip()]
        return {
            "domain": "Food & Nutrition",
            "accent": "society",
            "input_interpretation": f"Compare Nutrition: {f1['name']} vs {f2['name']}",
            "input_latex": f"\\text{{{f1['name']}}} \\;\\text{{vs.}}\\; \\text{{{f2['name']}}}",
            "pods": [
                {
                    "id": "result",
                    "title": "Nutritional Comparison",
                    "type": "result",
                    "primary": f"{f1['kcal']} kcal vs {f2['kcal']} kcal",
                    "subtitle": f"Serving 1: {f1['serving_label']} • Serving 2: {f2['serving_label']}",
                },
                {
                    "id": "table",
                    "title": "Macronutrient Breakdown",
                    "type": "table",
                    "headers": ["Nutrient", f1["name"], f2["name"]],
                    "rows": [
                        ["Calories (kcal)", str(f1["kcal"]), str(f2["kcal"])],
                        ["Protein (g)", str(f1["protein_g"]), str(f2["protein_g"])],
                        ["Carbohydrates (g)", str(f1["carbs_g"]), str(f2["carbs_g"])],
                        ["Dietary Fiber (g)", str(f1["fiber_g"]), str(f2["fiber_g"])],
                        ["Total Fat (g)", str(f1["fat_g"]), str(f2["fat_g"])],
                        ["Potassium (mg)", str(f1["potassium_mg"]), str(f2["potassium_mg"])],
                    ],
                },
                {
                    "id": "chart",
                    "title": "Macronutrient Chart (g)",
                    "type": "plotly",
                    "plot_kind": "bar",
                    "data": [
                        {"type": "bar", "name": f1["name"], "x": ["Protein", "Carbs", "Fiber", "Fat"], "y": [f1["protein_g"], f1["carbs_g"], f1["fiber_g"], f1["fat_g"]], "marker": {"color": "#e11d48"}},
                        {"type": "bar", "name": f2["name"], "x": ["Protein", "Carbs", "Fiber", "Fat"], "y": [f2["protein_g"], f2["carbs_g"], f2["fiber_g"], f2["fat_g"]], "marker": {"color": "#0891b2"}},
                    ],
                    "layout": {"title": "Macronutrients Comparison (grams)", "barmode": "group"},
                },
            ],
        }

    m_food = re.match(r"^(?:calories in|nutrition(?: of| in)?|macros(?: of| in)?\s+)?(?:(\d+(?:\.\d+)?)\s+)?([a-z\s]+)$", ql)
    if m_food:
        qty = float(m_food.group(1)) if m_food.group(1) else 1.0
        food_key = m_food.group(2).strip().rstrip("s") if m_food.group(2).strip() not in NUTRITION_DB else m_food.group(2).strip()
        if food_key in NUTRITION_DB:
            f = NUTRITION_DB[food_key]
            kcal = f["kcal"] * qty
            p_g = f["protein_g"] * qty
            c_g = f["carbs_g"] * qty
            fat_g = f["fat_g"] * qty
            return {
                "domain": "Food & Nutrition",
                "accent": "society",
                "input_interpretation": f"Nutritional facts for {qty:g} × {f['serving_label']} of {f['name']}",
                "input_latex": f"{kcal:.0f}\\,\\text{{kcal}}\\; (P:{p_g:.1f}\\text{{g}},\\; C:{c_g:.1f}\\text{{g}},\\; F:{fat_g:.1f}\\text{{g}})",
                "pods": [
                    {
                        "id": "result",
                        "title": f"{f['name']}",
                        "type": "result",
                        "primary": f"{kcal:.0f} kcal • Protein {p_g:.1f} g • Carbs {c_g:.1f} g • Fat {fat_g:.1f} g",
                        "subtitle": f"Based on {qty:g} × {f['serving_label']} ({kcal/20:.1f}% of 2,000 kcal Daily Value)",
                    },
                    {
                        "id": "table",
                        "title": "Nutrition Facts & % Daily Value",
                        "type": "table",
                        "headers": ["Nutrient", "Amount", "% Daily Value (2000 kcal)"],
                        "rows": [
                            ["Energy", f"{kcal:.1f} kcal ({kcal*4.184:.0f} kJ)", f"{kcal/20:.1f}%"],
                            ["Protein", f"{p_g:.1f} g", f"{(p_g/50)*100:.1f}%"],
                            ["Carbohydrates", f"{c_g:.1f} g", f"{(c_g/275)*100:.1f}%"],
                            ["Dietary Fiber", f"{f['fiber_g']*qty:.1f} g", f"{(f['fiber_g']*qty/28)*100:.1f}%"],
                            ["Sugars", f"{f['sugar_g']*qty:.1f} g", "—"],
                            ["Total Fat", f"{fat_g:.1f} g", f"{(fat_g/78)*100:.1f}%"],
                            ["Potassium", f"{f['potassium_mg']*qty:.0f} mg", f"{(f['potassium_mg']*qty/4700)*100:.1f}%"],
                            ["Vitamin C", f"{f['vitamin_c_mg']*qty:.1f} mg", f"{(f['vitamin_c_mg']*qty/90)*100:.1f}%"],
                        ],
                    },
                    {
                        "id": "chart",
                        "title": "Caloric Contribution by Macronutrient",
                        "type": "plotly",
                        "plot_kind": "pie",
                        "data": [
                            {
                                "type": "pie",
                                "labels": ["Protein (4 kcal/g)", "Carbs (4 kcal/g)", "Fat (9 kcal/g)"],
                                "values": [round(p_g * 4, 1), round(c_g * 4, 1), round(fat_g * 9, 1)],
                                "hole": 0.45,
                                "marker": {"colors": ["#059669", "#7c3aed", "#f59e0b"]},
                            }
                        ],
                        "layout": {"title": f"Energy Breakdown of {f['name']}"},
                    },
                ],
            }

    # 4. Dates & Times: "days between 2020-01-01 and 2026-12-13", "day of week 1969-07-20", "days until 2027-01-01"
    m_dbet = re.match(r"^(?:days\s+between|difference\s+between)\s+(.+?)\s+and\s+(.+)$", ql)
    if m_dbet:
        d1, d2 = _parse_date_str(m_dbet.group(1)), _parse_date_str(m_dbet.group(2))
        if d1 and d2:
            diff = abs((d2 - d1).days)
            return {
                "domain": "Dates & Times",
                "accent": "society",
                "input_interpretation": f"Calendar span from {d1.isoformat()} to {d2.isoformat()}",
                "input_latex": f"\\Delta t = {diff:,}\\,\\text{{days}}",
                "pods": [
                    {
                        "id": "result",
                        "title": "Date Difference",
                        "type": "result",
                        "primary": f"{diff:,} days ({diff/7:.2f} weeks • {diff/365.2425:.3f} years)",
                        "subtitle": f"{d1.strftime('%A, %B %d, %Y')} → {d2.strftime('%A, %B %d, %Y')}",
                    }
                ],
            }

    m_duntil = re.match(r"^days\s+(?:until|since|from)\s+(.+)$", ql)
    if m_duntil:
        d_target = _parse_date_str(m_duntil.group(1))
        if d_target:
            today_d = date.today()
            delta = (d_target - today_d).days
            return {
                "domain": "Dates & Times",
                "accent": "society",
                "input_interpretation": f"Days relative to {d_target.strftime('%B %d, %Y')}",
                "input_latex": f"\\Delta t = {delta:+,}\\,\\text{{days}}",
                "pods": [
                    {
                        "id": "result",
                        "title": "Calendar Interval",
                        "type": "result",
                        "primary": f"{abs(delta):,} days {'remaining' if delta >= 0 else 'ago'}",
                        "subtitle": f"Target falls on {d_target.strftime('%A, %B %d, %Y')} (Week {d_target.isocalendar()[1]})",
                    }
                ],
            }

    m_dow = re.match(r"^(?:day of week|date info|weekday)\s+(?:for\s+)?(.+)$", ql)
    if m_dow:
        dt = _parse_date_str(m_dow.group(1))
        if dt:
            is_leap = (dt.year % 4 == 0 and dt.year % 100 != 0) or (dt.year % 400 == 0)
            return {
                "domain": "Dates & Times",
                "accent": "society",
                "input_interpretation": f"Calendar properties of {dt.isoformat()}",
                "pods": [
                    {
                        "id": "result",
                        "title": dt.strftime("%A, %B %d, %Y"),
                        "type": "result",
                        "primary": dt.strftime("%A"),
                        "subtitle": f"Day {dt.timetuple().tm_yday} of {dt.year} • ISO Week {dt.isocalendar()[1]} • {'Leap Year' if is_leap else 'Common Year'}",
                    }
                ],
            }

    # 5. Personal Finance & Loans: "compound interest P=10000 r=7 t=10" or "mortgage P=300000 r=6.5 t=30"
    m_ci = re.match(r"^compound\s+interest\s+p\s*=?\s*([\d.]+)\s+r\s*=?\s*([\d.]+)%?\s+t\s*=?\s*([\d.]+)(?:\s+n\s*=?\s*(\d+))?$", ql)
    if m_ci:
        P = float(m_ci.group(1))
        r = float(m_ci.group(2)) / 100.0
        t_yrs = float(m_ci.group(3))
        n_comp = int(m_ci.group(4)) if m_ci.group(4) else 12
        A = P * (1 + r / n_comp) ** (n_comp * t_yrs)
        yrs = list(range(0, int(t_yrs) + 1))
        vals = [round(P * (1 + r / n_comp) ** (n_comp * y), 2) for y in yrs]
        principals = [round(P, 2) for _ in yrs]
        return {
            "domain": "Personal Finance — Compound Growth",
            "accent": "life",
            "input_interpretation": f"Compound interest: Principal ${P:,.2f} at {r*100:.2f}%/yr for {t_yrs:g} yrs (n={n_comp})",
            "input_latex": f"A = {P:,.0f}\\left(1 + \\frac{{{r:.4f}}}{{{n_comp}}}\\right)^{{{n_comp}\\cdot {t_yrs:g}}} = \\${A:,.2f}",
            "pods": [
                {
                    "id": "result",
                    "title": "Future Investment Value",
                    "type": "result",
                    "primary": f"${A:,.2f} (Interest earned: ${A-P:,.2f})",
                    "latex": f"A = \\${A:,.2f}",
                    "subtitle": f"Total return multiple: {A/P:.3f}× • Effective annual yield (APY): {((1+r/n_comp)**n_comp - 1)*100:.2f}%",
                },
                {
                    "id": "plot",
                    "title": "Compounding Curve (Principal vs Interest)",
                    "type": "plotly",
                    "plot_kind": "bar",
                    "data": [
                        {"type": "bar", "name": "Principal", "x": yrs, "y": principals, "marker": {"color": "#0891b2"}},
                        {"type": "bar", "name": "Compounded Interest", "x": yrs, "y": [round(v - P, 2) for v in vals], "marker": {"color": "#059669"}},
                    ],
                    "layout": {"title": "Year-by-Year Compound Growth", "barmode": "stack", "xaxis": {"title": "Year"}, "yaxis": {"title": "Balance ($)"}},
                },
            ],
        }

    m_mort = re.match(r"^(?:mortgage|loan)\s+p\s*=?\s*([\d.]+)\s+r\s*=?\s*([\d.]+)%?\s+t\s*=?\s*(\d+)$", ql)
    if m_mort:
        P = float(m_mort.group(1))
        annual_r = float(m_mort.group(2)) / 100.0
        years = max(1, min(50, int(m_mort.group(3))))
        mr = annual_r / 12.0
        n_m = years * 12
        pmt = P * (mr * (1 + mr) ** n_m) / ((1 + mr) ** n_m - 1) if mr > 0 else P / n_m
        total_paid = pmt * n_m
        total_int = total_paid - P
        # Amortization yearly breakdown
        bal = P
        yrs_lbl, p_paid_yr, i_paid_yr = [], [], []
        for y in range(1, years + 1):
            p_acc = i_acc = 0.0
            for _ in range(12):
                intr = bal * mr
                prin = pmt - intr
                bal = max(0.0, bal - prin)
                p_acc += prin
                i_acc += intr
            yrs_lbl.append(y)
            p_paid_yr.append(round(p_acc, 2))
            i_paid_yr.append(round(i_acc, 2))

        return {
            "domain": "Personal Finance — Loan Amortization",
            "accent": "life",
            "input_interpretation": f"Amortizing loan: ${P:,.0f} at {annual_r*100:.2f}% APR over {years} years",
            "input_latex": f"M = P\\frac{{r(1+r)^n}}{{(1+r)^n - 1}} = \\${pmt:,.2f}/\\text{{mo}}",
            "pods": [
                {
                    "id": "result",
                    "title": "Monthly Payment & Total Cost",
                    "type": "result",
                    "primary": f"${pmt:,.2f} / month",
                    "subtitle": f"Total Interest: ${total_int:,.2f} • Total Paid: ${total_paid:,.2f}",
                },
                {
                    "id": "plot",
                    "title": "Annual Principal vs Interest Amortization",
                    "type": "plotly",
                    "plot_kind": "bar",
                    "data": [
                        {"type": "bar", "name": "Principal Paid", "x": yrs_lbl, "y": p_paid_yr, "marker": {"color": "#0891b2"}},
                        {"type": "bar", "name": "Interest Paid", "x": yrs_lbl, "y": i_paid_yr, "marker": {"color": "#e11d48"}},
                    ],
                    "layout": {"title": "Annual Payment Composition", "barmode": "stack", "xaxis": {"title": "Year"}, "yaxis": {"title": "Annual Amount ($)"}},
                },
            ],
        }

    # 6. Personal Health: "bmi weight=70 height=175" or "bmi 70kg 175cm"
    m_bmi = re.match(r"^bmi\s+(?:weight\s*=?\s*)?([\d.]+)\s*(?:kg)?\s+(?:height\s*=?\s*)?([\d.]+)\s*(?:cm|m)?$", ql)
    if m_bmi:
        w = float(m_bmi.group(1))
        h_raw = float(m_bmi.group(2))
        h_m = h_raw / 100.0 if h_raw > 3.0 else h_raw
        bmi = w / (h_m ** 2)
        cat = "Underweight" if bmi < 18.5 else ("Normal weight" if bmi < 25 else ("Overweight" if bmi < 30 else "Obesity"))
        healthy_lo, healthy_hi = 18.5 * (h_m ** 2), 24.9 * (h_m ** 2)
        return {
            "domain": "Personal Health",
            "accent": "life",
            "input_interpretation": f"Body Mass Index for weight = {w:g} kg, height = {h_m:.2f} m",
            "input_latex": f"\\text{{BMI}} = \\frac{{{w:g}}}{{({h_m:.2f})^2}} = {bmi:.2f}\\,\\text{{kg/m}}^2",
            "pods": [
                {
                    "id": "result",
                    "title": "BMI & Healthy Weight Range",
                    "type": "result",
                    "primary": f"BMI = {bmi:.1f} kg/m² ({cat})",
                    "subtitle": f"WHO normal weight band for {h_m*100:.0f} cm: {healthy_lo:.1f} – {healthy_hi:.1f} kg",
                }
            ],
        }

    # 7. Words & Linguistics: "word quantum" or "analyze word mathematics" or "morse hello"
    m_word = re.match(r"^(?:word|linguistics|analyze word|morse|scrabble)\s+([a-zA-Z\s-]+)$", ql)
    if m_word:
        txt = m_word.group(1).strip()
        upper = txt.upper()
        letters = [c for c in upper if c.isalpha()]
        vowels = sum(1 for c in letters if c in "AEIOU")
        consonants = len(letters) - vowels
        scrabble = sum(SCRABBLE_SCORES.get(c, 0) for c in letters)
        morse = " / ".join(" ".join(MORSE_MAP.get(c, "") for c in w) for w in upper.split())
        nato = " · ".join(NATO_MAP.get(c, c) for c in letters[:14])
        bin_rep = " ".join(format(ord(c), "08b") for c in txt[:8])
        entropy = _shannon_entropy(txt)
        is_pal = "".join(letters) == "".join(letters)[::-1] and len(letters) > 1
        return {
            "domain": "Words & Linguistics",
            "accent": "society",
            "input_interpretation": f"Linguistic & information-theoretic analysis of \"{txt}\"",
            "input_latex": f"\\text{{\"{txt}\"}}:\\; H = {entropy:.3f}\\,\\text{{bits/char}}",
            "pods": [
                {
                    "id": "result",
                    "title": f"\"{txt}\" — Word Intelligence",
                    "type": "result",
                    "primary": f"{len(txt)} chars • {_count_syllables(txt)} syllable(s) • Scrabble {scrabble} pts",
                    "subtitle": f"Vowels: {vowels}, Consonants: {consonants} • Shannon Entropy: {entropy:.3f} bits/char" + (" • Palindrome!" if is_pal else ""),
                },
                {
                    "id": "table",
                    "title": "Encodings & Phonetics",
                    "type": "table",
                    "headers": ["Representation", "Value"],
                    "rows": [
                        ["Morse Code", morse],
                        ["NATO Phonetic", nato + ("..." if len(letters) > 14 else "")],
                        ["ASCII Binary (first 8 chars)", bin_rep],
                        ["Reversed", txt[::-1]],
                        ["Sorted Letters", "".join(sorted(letters))],
                    ],
                },
            ],
        }

    # 8. Today's World / Now
    if ql in ("today", "today's world", "now", "current time"):
        now_utc = datetime.now(pytz.UTC)
        zones = [("New York", "America/New_York"), ("London", "Europe/London"), ("Zurich", "Europe/Zurich"), ("New Delhi", "Asia/Kolkata"), ("Tokyo", "Asia/Tokyo"), ("Sydney", "Australia/Sydney")]
        rows = [[city, datetime.now(pytz.timezone(z)).strftime("%a %Y-%m-%d %H:%M:%S %Z")] for city, z in zones]
        return {
            "domain": "Today's World & Timezones",
            "accent": "life",
            "input_interpretation": "Global Real-Time Synchronization & Astronomical Calendar",
            "pods": [
                {
                    "id": "result",
                    "title": "Universal Time (UTC)",
                    "type": "result",
                    "primary": now_utc.strftime("%Y-%m-%d %H:%M:%S UTC"),
                    "subtitle": f"Unix Epoch: {int(now_utc.timestamp()):,} s • Day {now_utc.timetuple().tm_yday} of {now_utc.year}",
                },
                {
                    "id": "world_clocks",
                    "title": "World Financial & Research Hubs",
                    "type": "table",
                    "headers": ["City", "Local Date & Time"],
                    "rows": rows,
                },
            ],
        }

    return None
