"""SI-rooted Unit Conversion & Dimensional Analysis Engine for Mind."""

import re
from typing import Dict, List, Optional, Tuple

# Each unit maps to (dimension_key, scale_to_si_base, display_name, symbol, si_formula)
UNIT_DEFS: Dict[str, Tuple[str, float, str, str]] = {
    # Length (base: meter)
    "m": ("length", 1.0, "meter", "m"),
    "meter": ("length", 1.0, "meter", "m"),
    "meters": ("length", 1.0, "meter", "m"),
    "km": ("length", 1000.0, "kilometer", "km"),
    "kilometer": ("length", 1000.0, "kilometer", "km"),
    "kilometers": ("length", 1000.0, "kilometer", "km"),
    "cm": ("length", 0.01, "centimeter", "cm"),
    "centimeter": ("length", 0.01, "centimeter", "cm"),
    "centimeters": ("length", 0.01, "centimeter", "cm"),
    "mm": ("length", 0.001, "millimeter", "mm"),
    "millimeter": ("length", 0.001, "millimeter", "mm"),
    "millimeters": ("length", 0.001, "millimeter", "mm"),
    "um": ("length", 1e-6, "micrometer", "μm"),
    "nm": ("length", 1e-9, "nanometer", "nm"),
    "angstrom": ("length", 1e-10, "ångström", "Å"),
    "mi": ("length", 1609.344, "mile", "mi"),
    "mile": ("length", 1609.344, "mile", "mi"),
    "miles": ("length", 1609.344, "mile", "mi"),
    "yd": ("length", 0.9144, "yard", "yd"),
    "yard": ("length", 0.9144, "yard", "yd"),
    "yards": ("length", 0.9144, "yard", "yd"),
    "ft": ("length", 0.3048, "foot", "ft"),
    "foot": ("length", 0.3048, "foot", "ft"),
    "feet": ("length", 0.3048, "foot", "ft"),
    "in": ("length", 0.0254, "inch", "in"),
    "inch": ("length", 0.0254, "inch", "in"),
    "inches": ("length", 0.0254, "inch", "in"),
    "nmi": ("length", 1852.0, "nautical mile", "nmi"),
    "au": ("length", 1.495978707e11, "astronomical unit", "AU"),
    "ly": ("length", 9.4607304725808e15, "light-year", "ly"),
    "light year": ("length", 9.4607304725808e15, "light-year", "ly"),
    "light years": ("length", 9.4607304725808e15, "light-year", "ly"),
    "parsec": ("length", 3.085677581491367e16, "parsec", "pc"),
    "pc": ("length", 3.085677581491367e16, "parsec", "pc"),

    # Mass (base: kilogram)
    "kg": ("mass", 1.0, "kilogram", "kg"),
    "kilogram": ("mass", 1.0, "kilogram", "kg"),
    "kilograms": ("mass", 1.0, "kilogram", "kg"),
    "g": ("mass", 0.001, "gram", "g"),
    "gram": ("mass", 0.001, "gram", "g"),
    "grams": ("mass", 0.001, "gram", "g"),
    "mg": ("mass", 1e-6, "milligram", "mg"),
    "ug": ("mass", 1e-9, "microgram", "μg"),
    "t": ("mass", 1000.0, "metric ton", "t"),
    "tonne": ("mass", 1000.0, "metric ton", "t"),
    "tonnes": ("mass", 1000.0, "metric ton", "t"),
    "lb": ("mass", 0.45359237, "pound", "lb"),
    "lbs": ("mass", 0.45359237, "pound", "lb"),
    "pound": ("mass", 0.45359237, "pound", "lb"),
    "pounds": ("mass", 0.45359237, "pound", "lb"),
    "oz": ("mass", 0.028349523125, "ounce", "oz"),
    "ounce": ("mass", 0.028349523125, "ounce", "oz"),
    "ounces": ("mass", 0.028349523125, "ounce", "oz"),
    "amu": ("mass", 1.6605390666e-27, "atomic mass unit", "u"),

    # Time (base: second)
    "s": ("time", 1.0, "second", "s"),
    "sec": ("time", 1.0, "second", "s"),
    "second": ("time", 1.0, "second", "s"),
    "seconds": ("time", 1.0, "second", "s"),
    "ms": ("time", 0.001, "millisecond", "ms"),
    "min": ("time", 60.0, "minute", "min"),
    "minute": ("time", 60.0, "minute", "min"),
    "minutes": ("time", 60.0, "minute", "min"),
    "h": ("time", 3600.0, "hour", "h"),
    "hr": ("time", 3600.0, "hour", "h"),
    "hour": ("time", 3600.0, "hour", "h"),
    "hours": ("time", 3600.0, "hour", "h"),
    "day": ("time", 86400.0, "day", "d"),
    "days": ("time", 86400.0, "day", "d"),
    "week": ("time", 604800.0, "week", "wk"),
    "weeks": ("time", 604800.0, "week", "wk"),
    "month": ("time", 2629746.0, "average month", "mo"),
    "months": ("time", 2629746.0, "average month", "mo"),
    "year": ("time", 31556952.0, "Gregorian year", "yr"),
    "years": ("time", 31556952.0, "Gregorian year", "yr"),
    "yr": ("time", 31556952.0, "Gregorian year", "yr"),

    # Speed (base: m/s)
    "m/s": ("speed", 1.0, "meters per second", "m/s"),
    "mps": ("speed", 1.0, "meters per second", "m/s"),
    "km/h": ("speed", 1.0 / 3.6, "kilometers per hour", "km/h"),
    "kph": ("speed", 1.0 / 3.6, "kilometers per hour", "km/h"),
    "kmh": ("speed", 1.0 / 3.6, "kilometers per hour", "km/h"),
    "mph": ("speed", 0.44704, "miles per hour", "mph"),
    "mi/h": ("speed", 0.44704, "miles per hour", "mph"),
    "knot": ("speed", 1852.0 / 3600.0, "knot", "kn"),
    "knots": ("speed", 1852.0 / 3600.0, "knot", "kn"),
    "mach": ("speed", 340.29, "Mach (sea level)", "Ma"),
    "c": ("speed", 299792458.0, "speed of light", "c"),

    # Area (base: m^2)
    "m2": ("area", 1.0, "square meter", "m²"),
    "m^2": ("area", 1.0, "square meter", "m²"),
    "sqm": ("area", 1.0, "square meter", "m²"),
    "km2": ("area", 1e6, "square kilometer", "km²"),
    "km^2": ("area", 1e6, "square kilometer", "km²"),
    "cm2": ("area", 1e-4, "square centimeter", "cm²"),
    "ft2": ("area", 0.09290304, "square foot", "ft²"),
    "sqft": ("area", 0.09290304, "square foot", "ft²"),
    "acre": ("area", 4046.8564224, "acre", "ac"),
    "acres": ("area", 4046.8564224, "acre", "ac"),
    "hectare": ("area", 10000.0, "hectare", "ha"),
    "hectares": ("area", 10000.0, "hectare", "ha"),
    "ha": ("area", 10000.0, "hectare", "ha"),

    # Volume (base: liter)
    "l": ("volume", 1.0, "liter", "L"),
    "liter": ("volume", 1.0, "liter", "L"),
    "liters": ("volume", 1.0, "liter", "L"),
    "ml": ("volume", 0.001, "milliliter", "mL"),
    "m3": ("volume", 1000.0, "cubic meter", "m³"),
    "m^3": ("volume", 1000.0, "cubic meter", "m³"),
    "gal": ("volume", 3.785411784, "US gallon", "gal"),
    "gallon": ("volume", 3.785411784, "US gallon", "gal"),
    "gallons": ("volume", 3.785411784, "US gallon", "gal"),
    "cup": ("volume", 0.2365882365, "US cup", "cup"),
    "cups": ("volume", 0.2365882365, "US cup", "cup"),
    "tbsp": ("volume", 0.0147867648, "tablespoon", "tbsp"),
    "tsp": ("volume", 0.00492892159, "teaspoon", "tsp"),
    "floz": ("volume", 0.0295735296, "US fluid ounce", "fl oz"),

    # Energy (base: joule)
    "j": ("energy", 1.0, "joule", "J"),
    "joule": ("energy", 1.0, "joule", "J"),
    "joules": ("energy", 1.0, "joule", "J"),
    "kj": ("energy", 1000.0, "kilojoule", "kJ"),
    "mj": ("energy", 1e6, "megajoule", "MJ"),
    "cal": ("energy", 4.184, "calorie", "cal"),
    "kcal": ("energy", 4184.0, "kilocalorie", "kcal"),
    "calories": ("energy", 4184.0, "dietary Calorie (kcal)", "kcal"),
    "wh": ("energy", 3600.0, "watt-hour", "Wh"),
    "kwh": ("energy", 3.6e6, "kilowatt-hour", "kWh"),
    "ev": ("energy", 1.602176634e-19, "electronvolt", "eV"),
    "kev": ("energy", 1.602176634e-16, "kiloelectronvolt", "keV"),
    "mev": ("energy", 1.602176634e-13, "megaelectronvolt", "MeV"),
    "gev": ("energy", 1.602176634e-10, "gigaelectronvolt", "GeV"),
    "btu": ("energy", 1055.05585, "British thermal unit", "BTU"),

    # Power (base: watt)
    "w": ("power", 1.0, "watt", "W"),
    "watt": ("power", 1.0, "watt", "W"),
    "watts": ("power", 1.0, "watt", "W"),
    "kw": ("power", 1000.0, "kilowatt", "kW"),
    "mw": ("power", 1e6, "megawatt", "MW"),
    "hp": ("power", 745.699872, "mechanical horsepower", "hp"),

    # Force (base: newton)
    "n": ("force", 1.0, "newton", "N"),
    "newton": ("force", 1.0, "newton", "N"),
    "newtons": ("force", 1.0, "newton", "N"),
    "kn": ("force", 1000.0, "kilonewton", "kN"),
    "lbf": ("force", 4.448221615, "pound-force", "lbf"),
    "dyne": ("force", 1e-5, "dyne", "dyn"),

    # Pressure (base: pascal)
    "pa": ("pressure", 1.0, "pascal", "Pa"),
    "pascal": ("pressure", 1.0, "pascal", "Pa"),
    "kpa": ("pressure", 1000.0, "kilopascal", "kPa"),
    "mpa": ("pressure", 1e6, "megapascal", "MPa"),
    "bar": ("pressure", 1e5, "bar", "bar"),
    "atm": ("pressure", 101325.0, "standard atmosphere", "atm"),
    "psi": ("pressure", 6894.757293, "pound per sq inch", "psi"),
    "torr": ("pressure", 101325.0 / 760.0, "torr / mmHg", "Torr"),
    "mmhg": ("pressure", 101325.0 / 760.0, "mmHg", "mmHg"),

    # Digital Data (base: byte)
    "b": ("data", 1.0, "byte", "B"),
    "byte": ("data", 1.0, "byte", "B"),
    "bytes": ("data", 1.0, "byte", "B"),
    "bit": ("data", 0.125, "bit", "bit"),
    "bits": ("data", 0.125, "bit", "bit"),
    "kb": ("data", 1000.0, "kilobyte", "KB"),
    "kib": ("data", 1024.0, "kibibyte", "KiB"),
    "mb": ("data", 1e6, "megabyte", "MB"),
    "mib": ("data", 1024.0 ** 2, "mebibyte", "MiB"),
    "gb": ("data", 1e9, "gigabyte", "GB"),
    "gib": ("data", 1024.0 ** 3, "gibibyte", "GiB"),
    "tb": ("data", 1e12, "terabyte", "TB"),
    "tib": ("data", 1024.0 ** 4, "tebibyte", "TiB"),

    # Angle (base: radian)
    "rad": ("angle", 1.0, "radian", "rad"),
    "radian": ("angle", 1.0, "radian", "rad"),
    "radians": ("angle", 1.0, "radian", "rad"),
    "deg": ("angle", 3.141592653589793 / 180.0, "degree", "°"),
    "degree": ("angle", 3.141592653589793 / 180.0, "degree", "°"),
    "degrees": ("angle", 3.141592653589793 / 180.0, "degree", "°"),
    "grad": ("angle", 3.141592653589793 / 200.0, "gradian", "gon"),
}

TEMP_UNITS = {
    "c": "celsius",
    "°c": "celsius",
    "celsius": "celsius",
    "centigrade": "celsius",
    "f": "fahrenheit",
    "°f": "fahrenheit",
    "fahrenheit": "fahrenheit",
    "k": "kelvin",
    "kelvin": "kelvin",
    "r": "rankine",
    "rankine": "rankine",
}

TEMP_LABELS = {
    "celsius": ("Celsius", "°C"),
    "fahrenheit": ("Fahrenheit", "°F"),
    "kelvin": ("Kelvin", "K"),
    "rankine": ("Rankine", "°R"),
}


def _to_kelvin(val: float, unit: str) -> float:
    if unit == "celsius":
        return val + 273.15
    if unit == "fahrenheit":
        return (val - 32.0) * 5.0 / 9.0 + 273.15
    if unit == "rankine":
        return val * 5.0 / 9.0
    return val


def _from_kelvin(k: float, unit: str) -> float:
    if unit == "celsius":
        return k - 273.15
    if unit == "fahrenheit":
        return (k - 273.15) * 9.0 / 5.0 + 32.0
    if unit == "rankine":
        return k * 9.0 / 5.0
    return k


def _fmt(val: float) -> str:
    if val == 0:
        return "0"
    abs_v = abs(val)
    if abs_v >= 1e7 or abs_v < 1e-4:
        return f"{val:.8g}"
    if abs(val - round(val)) < 1e-11:
        return f"{int(round(val)):,}"
    return f"{val:,.8g}".rstrip("0").rstrip(".")


def try_unit_conversion(query: str) -> Optional[Dict]:
    """Parse queries like '100 km to miles', 'convert 72 F to C', '5 eV in joules'."""
    cleaned = query.strip()
    cleaned = re.sub(r"^(convert|what is)\s+", "", cleaned, flags=re.IGNORECASE)
    m = re.match(
        r"^([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)\s*([a-zA-Z°µμ/^0-9\s]+?)\s+(?:to|in|into|as)\s+([a-zA-Z°µμ/^0-9\s]+)$",
        cleaned,
        flags=re.IGNORECASE,
    )
    if not m:
        return None

    val = float(m.group(1))
    src_raw = m.group(2).strip().lower().replace("µ", "u").replace("μ", "u")
    dst_raw = m.group(3).strip().lower().replace("µ", "u").replace("μ", "u")

    # Temperature affine conversion
    if src_raw in TEMP_UNITS and dst_raw in TEMP_UNITS:
        s_u = TEMP_UNITS[src_raw]
        d_u = TEMP_UNITS[dst_raw]
        k = _to_kelvin(val, s_u)
        res = _from_kelvin(k, d_u)
        s_name, s_sym = TEMP_LABELS[s_u]
        d_name, d_sym = TEMP_LABELS[d_u]
        all_temps = [
            {"unit": TEMP_LABELS[u][0], "symbol": TEMP_LABELS[u][1], "value": _fmt(_from_kelvin(k, u))}
            for u in ["celsius", "fahrenheit", "kelvin", "rankine"]
        ]
        steps = [
            f"Identify affine temperature scale conversion from {s_name} ({s_sym}) to {d_name} ({d_sym}).",
            f"Convert source to SI thermodynamic base Kelvin: T_K = {_fmt(k)} K.",
            f"Transform Kelvin to {d_name}: T = {_fmt(res)} {d_sym}.",
        ]
        return {
            "domain": "Units & Measures",
            "accent": "science",
            "input_interpretation": f"Convert {val} {s_name} ({s_sym}) to {d_name} ({d_sym})",
            "input_latex": f"{val}\\,{s_sym} \\to {d_sym}",
            "pods": [
                {
                    "id": "result",
                    "title": "Exact Unit Conversion",
                    "type": "result",
                    "primary": f"{_fmt(res)} {d_sym}",
                    "latex": f"{_fmt(val)}\\,{s_sym} = {_fmt(res)}\\,{d_sym}",
                    "subtitle": f"{s_name} → {d_name} (Thermodynamic Temperature)",
                },
                {
                    "id": "steps",
                    "title": "Dimensional Analysis & Derivation",
                    "type": "steps",
                    "steps": steps,
                },
                {
                    "id": "equivalents",
                    "title": "All Temperature Scales",
                    "type": "table",
                    "headers": ["Scale", "Symbol", "Value"],
                    "rows": [[t["unit"], t["symbol"], t["value"]] for t in all_temps],
                },
            ],
        }

    src = UNIT_DEFS.get(src_raw)
    dst = UNIT_DEFS.get(dst_raw)
    if not src or not dst or src[0] != dst[0]:
        return None

    dim, s_factor, s_name, s_sym = src
    _, d_factor, d_name, d_sym = dst
    si_val = val * s_factor
    res = si_val / d_factor
    ratio = s_factor / d_factor

    peers: List[List[str]] = []
    seen_sym = set()
    for _, (u_dim, u_factor, u_name, u_sym) in UNIT_DEFS.items():
        if u_dim == dim and u_sym not in seen_sym:
            seen_sym.add(u_sym)
            peers.append([u_name.title(), u_sym, _fmt(si_val / u_factor)])

    steps = [
        f"Verify dimensional compatibility: both {s_name} ({s_sym}) and {d_name} ({d_sym}) measure {dim}.",
        f"Convert to SI reference value: {_fmt(val)} {s_sym} × {s_factor:g} = {_fmt(si_val)} (SI base).",
        f"Divide by target unit factor ({d_factor:g}): {_fmt(si_val)} / {d_factor:g} = {_fmt(res)} {d_sym}.",
        f"Direct conversion multiplier: 1 {s_sym} = {_fmt(ratio)} {d_sym}.",
    ]

    return {
        "domain": "Units & Measures",
        "accent": "science",
        "input_interpretation": f"Convert {val} {s_name} ({s_sym}) to {d_name} ({d_sym})",
        "input_latex": f"{val}\\,\\text{{{s_sym}}} \\to \\text{{{d_sym}}}",
        "pods": [
            {
                "id": "result",
                "title": "Unit Conversion Result",
                "type": "result",
                "primary": f"{_fmt(res)} {d_sym}",
                "latex": f"{_fmt(val)}\\,\\text{{{s_sym}}} = {_fmt(res)}\\,\\text{{{d_sym}}}",
                "subtitle": f"Dimension: {dim.title()} • Multiplier: 1 {s_sym} = {_fmt(ratio)} {d_sym}",
            },
            {
                "id": "steps",
                "title": "Step-by-Step Dimensional Analysis",
                "type": "steps",
                "steps": steps,
            },
            {
                "id": "equivalents",
                "title": f"Equivalent {dim.title()} Measures",
                "type": "table",
                "headers": ["Unit", "Symbol", "Equivalent Value"],
                "rows": peers[:12],
            },
        ],
    }
