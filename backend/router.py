"""Unified Computational Query Router & Academic Category Catalog for Mind."""

import random
import re
from typing import Any, Dict, List, Optional

from backend.data.topic_catalog import TOPIC_DETAILS
from backend.engines.advanced_math import try_advanced_math_query
from backend.engines.chemistry import try_chemistry_query
from backend.engines.elementary import try_elementary_query
from backend.engines.everyday import try_everyday_query
from backend.engines.geography import try_geography_query
from backend.engines.math_engine import try_math_query
from backend.engines.math_frontiers import try_frontiers_math_query
from backend.engines.science import try_science_query
from backend.engines.units import try_unit_conversion

CATEGORY_PILLARS: List[Dict[str, Any]] = [
    {
        "id": "mathematics",
        "title": "Mathematics",
        "accent": "math",
        "color": "#7c3aed",
        "topics": [
            {"id": "step-by-step", "label": "Step-by-Step Solutions", "icon": "ListChecks", "query": "solve x^2 - 5x + 6 = 0", "examples": ["solve x^2 - 5x + 6 = 0", "d/dx sin(x^2) * exp(x)", "integrate x^2 * exp(-x)", "balance KMnO4 + HCl -> KCl + MnCl2 + Cl2 + H2O"]},
            {"id": "elementary-math", "label": "Elementary Math", "icon": "PieChart", "query": "factorize 3600", "examples": ["3/4 + 5/6", "factorize 3600", "is 104729 prime", "1729"]},
            {"id": "algebra", "label": "Algebra", "icon": "Variable", "query": "solve x + y = 10, x - y = 2", "examples": ["solve x^3 - 6x^2 + 11x - 6 = 0", "factor x^4 - 1", "expand (x + 2)^5", "solve x + y = 10, x - y = 2"]},
            {"id": "plotting", "label": "Plotting & Graphics", "icon": "Spline", "query": "plot a*sin(b*x)", "examples": ["plot sin(x), cos(x)", "plot3d sin(sqrt(x^2 + y^2))", "polar 1 + cos(theta)", "plot a*sin(b*x)"]},
            {"id": "calculus", "label": "Calculus & Analysis", "icon": "Sigma", "query": "integrate sin(x)^2 from 0 to pi", "examples": ["d/dx x^3 * ln(x)", "integrate sin(x)^2 from 0 to pi", "limit sin(x)/x as x -> 0", "taylor sin(x) around 0 order 7"]},
            {"id": "geometry", "label": "Geometry", "icon": "Triangle", "query": "triangle 3, 4, 5", "examples": ["triangle 3, 4, 5", "circle radius 5", "sphere radius 3", "triangle 5, 12, 13"]},
            {"id": "diff-eq", "label": "Differential Equations", "icon": "Activity", "query": "y'' + y = 0", "examples": ["y'' + y = 0", "y'' - 3*y' + 2*y = 0, y(0)=1, y'(0)=0", "y' + 2*y = exp(-x)"]},
            {"id": "statistics", "label": "Statistics", "icon": "BarChart3", "query": "normal distribution mean=0 sd=1", "examples": ["stats 12, 15, 18, 22, 25, 29, 31", "normal distribution mean=0 sd=1", "binomial n=12 p=0.4", "fit (1,2), (2,3.9), (3,6.1), (4,8.2)"]},
        ],
        "more_topics": [
            {"label": "Number Theory", "query": "collatz 27", "examples": ["prime 1000", "fibonacci 25", "collatz 27"]},
            {"label": "Linear Algebra & Matrices", "query": "eigenvalues [[2, 1], [1, 2]]", "examples": ["det [[1,2,3],[0,1,4],[5,6,0]]", "eigenvalues [[2, 1], [1, 2]]", "inverse [[4, 7], [2, 6]]", "rref [[1,2,3],[4,5,6]]"]},
            {"label": "Mathematical Constants", "query": "golden ratio", "examples": ["pi", "e", "golden ratio", "euler gamma"]},
            {"label": "Series & Summations", "query": "sum 1/n^2 for n=1 to oo", "examples": ["sum 1/n^2 for n=1 to oo", "sum k^3 from k=1 to 50"]},
        ],
    },
    {
        "id": "science",
        "title": "Science & Technology",
        "accent": "science",
        "color": "#059669",
        "topics": [
            {"id": "units", "label": "Units & Measures", "icon": "Scale", "query": "100 km to miles", "examples": ["100 km to miles", "convert 72 F to C", "5 eV in joules", "1 atm to psi"]},
            {"id": "physics", "label": "Physics", "icon": "Orbit", "query": "projectile v=40 angle=45", "examples": ["projectile v=40 angle=45", "lorentz 0.85c", "speed of light", "planck constant"]},
            {"id": "chemistry", "label": "Chemistry", "icon": "Atom", "query": "balance Fe + O2 -> Fe2O3", "examples": ["periodic table", "caffeine", "Fe2(SO4)3", "balance Fe + O2 -> Fe2O3"]},
            {"id": "engineering", "label": "Engineering", "icon": "Cog", "query": "rref [[1, 2, -1], [2, 1, 1], [1, -1, 2]]", "examples": ["10 kW to hp", "120 mph to m/s", "eigenvalues [[4, 2], [1, 3]]"]},
            {"id": "computational", "label": "Computational Sciences", "icon": "Cpu", "query": "1024 GiB to TB", "examples": ["1024 GiB to TB", "collatz 27", "word algorithm", "fibonacci 30"]},
            {"id": "earth-sciences", "label": "Earth Sciences", "icon": "Globe2", "query": "solar system", "examples": ["solar system", "earth", "mars", "schwarzschild 10 solar masses"]},
            {"id": "materials", "label": "Materials", "icon": "Gem", "query": "Carbon", "examples": ["Carbon", "Titanium", "Silicon", "Gold"]},
            {"id": "transportation", "label": "Transportation", "icon": "Plane", "query": "distance from Tokyo to New York", "examples": ["distance from Tokyo to New York", "distance from London to New Delhi", "880 km/h to mach"]},
        ],
        "more_topics": [
            {"label": "Astrophysics & Relativity", "query": "compare Earth vs Mars", "examples": ["compare Earth vs Mars", "jupiter", "schwarzschild 10 solar masses"]},
            {"label": "Fundamental Constants", "query": "fine structure constant", "examples": ["gravitational constant", "boltzmann constant", "avogadro constant", "fine structure constant"]},
            {"label": "Stoichiometry Lab", "query": "balance C3H8 + O2 -> CO2 + H2O", "examples": ["balance C3H8 + O2 -> CO2 + H2O", "CuSO4*5H2O", "glucose"]},
        ],
    },
    {
        "id": "society",
        "title": "Society & Culture",
        "accent": "society",
        "color": "#e11d48",
        "topics": [
            {"id": "people", "label": "People", "icon": "UserCheck", "query": "Srinivasa Ramanujan", "examples": ["Leonhard Euler", "Srinivasa Ramanujan", "Emmy Noether", "Alan Turing"]},
            {"id": "arts-media", "label": "Arts & Media", "icon": "Film", "query": "golden ratio", "examples": ["golden ratio", "Ada Lovelace", "word symphony"]},
            {"id": "dates-times", "label": "Dates & Times", "icon": "CalendarDays", "query": "day of week 1969-07-20", "examples": ["day of week 1969-07-20", "days between 2000-01-01 and 2026-12-13", "days until 2027-01-01"]},
            {"id": "words", "label": "Words & Linguistics", "icon": "Languages", "query": "word epistemology", "examples": ["word epistemology", "word mathematics", "word palindrome", "word entropy"]},
            {"id": "money-finance", "label": "Money & Finance", "icon": "Landmark", "query": "compare India vs United States", "examples": ["United States", "India", "compare India vs United States", "Singapore"]},
            {"id": "food-nutrition", "label": "Food & Nutrition", "icon": "Apple", "query": "compare apple vs banana", "examples": ["apple", "200g? 2 egg", "salmon", "compare apple vs banana"]},
            {"id": "geography", "label": "Political Geography", "icon": "MapPinned", "query": "world map", "examples": ["world map", "Japan", "compare Germany vs France", "Brazil"]},
            {"id": "history", "label": "History", "icon": "BookOpen", "query": "history", "examples": ["history", "Marie Curie", "Isaac Newton"]},
        ],
        "more_topics": [
            {"label": "Global Cities & Timezones", "query": "Tokyo", "examples": ["Tokyo", "London", "New Delhi", "Zurich"]},
            {"label": "Geodesic Routes", "query": "distance from Paris to Cairo", "examples": ["distance from Paris to Cairo", "distance from New York to Sydney"]},
        ],
    },
    {
        "id": "everyday",
        "title": "Everyday Life",
        "accent": "life",
        "color": "#0891b2",
        "topics": [
            {"id": "health", "label": "Personal Health", "icon": "HeartPulse", "query": "bmi weight=70 height=175", "examples": ["bmi weight=70 height=175", "avocado", "oats"]},
            {"id": "personal-finance", "label": "Personal Finance", "icon": "Wallet", "query": "compound interest P=10000 r=8 t=15", "examples": ["compound interest P=10000 r=8 t=15", "mortgage P=400000 r=6.5 t=30"]},
            {"id": "surprises", "label": "Surprises", "icon": "Sparkles", "query": "1729", "examples": ["1729", "collatz 27", "polar sin(5*theta)", "plot3d sin(x)*cos(y)"]},
            {"id": "entertainment", "label": "Entertainment", "icon": "Music", "query": "binomial n=10 p=0.5", "examples": ["binomial n=10 p=0.5", "word serendipity"]},
            {"id": "household-science", "label": "Household Science", "icon": "FlaskConical", "query": "baking soda", "examples": ["water", "baking soda", "convert 350 F to C", "caffeine"]},
            {"id": "household-math", "label": "Household Math", "icon": "Calculator", "query": "2.5 cups to ml", "examples": ["2.5 cups to ml", "15 acres to hectares", "1000 * 1.18"]},
            {"id": "hobbies", "label": "Hobbies", "icon": "Compass", "query": "polar 1 + cos(theta)", "examples": ["polar 1 + cos(theta)", "triangle 6, 8, 10", "circle radius 12"]},
            {"id": "todays-world", "label": "Today's World", "icon": "Globe", "query": "today's world", "examples": ["today's world", "world map", "distance from Mumbai to San Francisco"]},
        ],
        "more_topics": [
            {"label": "Cooking Conversions", "query": "3 tbsp to ml", "examples": ["3 tbsp to ml", "500 g to oz", "400 F to C"]},
            {"label": "Study & Quick Numbers", "query": "stats 88, 92, 79, 95, 84, 91", "examples": ["stats 88, 92, 79, 95, 84, 91"]},
        ],
    },
]

SURPRISE_QUERIES: List[str] = [
    "solve x^2 - 5x + 6 = 0",
    "plot3d sin(sqrt(x^2 + y^2))",
    "integrate x^2 * exp(-x) from 0 to 5",
    "balance KMnO4 + HCl -> KCl + MnCl2 + Cl2 + H2O",
    "distance from Tokyo to New York",
    "compare India vs Japan",
    "Srinivasa Ramanujan",
    "1729",
    "collatz 27",
    "polar sin(4*theta)",
    "projectile v=45 angle=40",
    "lorentz 0.86c",
    "eigenvalues [[4, 1], [2, 3]]",
    "y'' + y = 0",
    "compound interest P=10000 r=8 t=20",
    "caffeine",
]

SUGGESTIONS_INDEX: List[str] = sorted(
    set(
        SURPRISE_QUERIES
        + [
            ex
            for pillar in CATEGORY_PILLARS
            for t in pillar["topics"]
            for ex in t["examples"]
        ]
        + [
            ex["query"]
            for detail in TOPIC_DETAILS.values()
            for sec in detail["sections"]
            for ex in sec["examples"]
        ]
        + [
            "d/dx sin(x^2) * exp(x)",
            "integrate sin(x)^2 from 0 to pi",
            "limit sin(x)/x as x -> 0",
            "taylor sin(x) around 0 order 7",
            "sum 1/n^2 for n=1 to oo",
            "plot sin(x), cos(x)",
            "plot a*sin(b*x)",
            "100 km to miles",
            "convert 72 F to C",
            "periodic table",
            "world map",
            "solar system",
            "normal distribution mean=0 sd=1",
            "fit (1,2), (2,3.9), (3,6.1), (4,8.2)",
            "word epistemology",
            "bmi weight=70 height=175",
            "mortgage P=350000 r=6.5 t=30",
        ]
    )
)


def route_query(query: str, precision: int = 50) -> Dict[str, Any]:
    q = query.strip()
    if not q:
        return {
            "query": "",
            "domain": "Mind",
            "accent": "math",
            "input_interpretation": "Enter any equation, integral, country, element, or unit conversion.",
            "pods": [],
            "suggestions": SURPRISE_QUERIES[:6],
        }

    # Try domain engines in specificity order
    for fn in (
        try_unit_conversion,
        try_chemistry_query,
        try_geography_query,
        lambda s: try_science_query(s, precision=precision),
        try_everyday_query,
        try_frontiers_math_query,
        try_advanced_math_query,
        try_elementary_query,
        lambda s: try_math_query(s, precision=precision),
    ):
        res = fn(q)
        if res is not None:
            res["query"] = q
            res["precision"] = precision
            return res

    # Fallback helpful academic suggestions
    tokens = [w for w in re.findall(r"[a-zA-Z0-9]+", q.lower()) if len(w) > 2]
    related = [s for s in SUGGESTIONS_INDEX if any(t in s.lower() for t in tokens)][:6]
    if not related:
        related = random.sample(SURPRISE_QUERIES, 6)

    return {
        "query": q,
        "domain": "Query Assistant",
        "accent": "math",
        "input_interpretation": f"No exact computation matched \"{q}\"",
        "pods": [
            {
                "id": "fallback",
                "title": "Mind Computational Parser",
                "type": "result",
                "primary": "Try rephrasing with mathematical, scientific, or geographic syntax",
                "subtitle": "Examples: 'solve x^2 - 5x + 6 = 0', 'integrate sin(x) from 0 to pi', 'balance Fe + O2 -> Fe2O3', 'distance from Tokyo to New York', '100 km to miles'",
            }
        ],
        "suggestions": related,
    }
