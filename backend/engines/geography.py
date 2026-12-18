"""Geography, Geodesic Distance & World Atlas Engine for Mind."""

import math
import re
from datetime import datetime
from typing import Dict, List, Optional, Tuple
import pytz

from backend.data.countries import (
    CITIES_BY_NAME,
    COUNTRIES,
    COUNTRIES_BY_ISO2,
    COUNTRIES_BY_ISO3,
    COUNTRIES_BY_NAME,
    COUNTRY_ALIASES,
)


def _find_place(name: str) -> Optional[Dict]:
    key = name.strip().lower()
    if not key:
        return None
    if key in COUNTRY_ALIASES:
        key = COUNTRY_ALIASES[key]
    if key in COUNTRIES_BY_NAME:
        c = COUNTRIES_BY_NAME[key]
        return {"kind": "country", "name": c["name"], "lat": c["lat"], "lon": c["lon"], "record": c}
    if key in COUNTRIES_BY_ISO2:
        c = COUNTRIES_BY_ISO2[key]
        return {"kind": "country", "name": c["name"], "lat": c["lat"], "lon": c["lon"], "record": c}
    if key in COUNTRIES_BY_ISO3:
        c = COUNTRIES_BY_ISO3[key]
        return {"kind": "country", "name": c["name"], "lat": c["lat"], "lon": c["lon"], "record": c}
    if key in CITIES_BY_NAME:
        city = CITIES_BY_NAME[key]
        return {"kind": "city", "name": city["name"], "lat": city["lat"], "lon": city["lon"], "record": city}
    return None


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    R = 6371.0088  # IUGG mean Earth radius in km
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return 2 * R * math.asin(min(1.0, math.sqrt(a)))


def initial_bearing_deg(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dlambda = math.radians(lon2 - lon1)
    y = math.sin(dlambda) * math.cos(phi2)
    x = math.cos(phi1) * math.sin(phi2) - math.sin(phi1) * math.cos(phi2) * math.cos(dlambda)
    return (math.degrees(math.atan2(y, x)) + 360.0) % 360.0


def _compass(deg: float) -> str:
    dirs = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"]
    return dirs[round(deg / 22.5) % 16]


def _country_pod(c: Dict) -> Dict:
    density = c["population"] / c["area_km2"]
    gdp_pc = (c["gdp_billion_usd"] * 1e9) / c["population"]
    top_peers = sorted(COUNTRIES, key=lambda x: x["population"], reverse=True)[:10]

    return {
        "domain": "Political Geography",
        "accent": "society",
        "input_interpretation": f"Country profile: {c['name']} ({c['iso2']} / {c['iso3']})",
        "input_latex": f"\\text{{{c['name']}}}:\\; ({c['lat']:.2f}^\\circ,\\; {c['lon']:.2f}^\\circ)",
        "pods": [
            {
                "id": "result",
                "title": f"{c['name']} — National Profile",
                "type": "result",
                "primary": f"Pop. {c['population']:,} • GDP ${c['gdp_billion_usd']:,.1f}B",
                "subtitle": f"Capital: {c['capital']} • {c['subregion']}, {c['region']} • HDI {c['hdi']:.3f}",
            },
            {
                "id": "map",
                "title": "Interactive Vector Map & Global Location",
                "type": "map",
                "mode": "country",
                "focus": {"lat": c["lat"], "lon": c["lon"], "zoom": 2.4},
                "highlighted_iso": [c["iso_num"]],
                "markers": [
                    {
                        "name": f"{c['capital']} (Capital of {c['name']})",
                        "lat": c["lat"],
                        "lon": c["lon"],
                        "subtitle": f"Pop {c['population']:,}",
                    }
                ],
                "routes": [],
            },
            {
                "id": "metrics",
                "title": "Demographic, Geographic & Economic Indicators",
                "type": "table",
                "headers": ["Indicator", "Value"],
                "rows": [
                    ["Capital City", c["capital"]],
                    ["Population", f"{c['population']:,}"],
                    ["Total Area", f"{c['area_km2']:,.0f} km² ({c['area_km2'] * 0.386102:,.0f} sq mi)"],
                    ["Population Density", f"{density:,.1f} people/km²"],
                    ["Nominal GDP", f"${c['gdp_billion_usd']:,.1f} billion USD"],
                    ["GDP per Capita (Nominal)", f"${gdp_pc:,.0f} USD"],
                    ["Human Development Index (HDI)", f"{c['hdi']:.3f}"],
                    ["Coordinates", f"{abs(c['lat']):.4f}° {'N' if c['lat'] >= 0 else 'S'}, {abs(c['lon']):.4f}° {'E' if c['lon'] >= 0 else 'W'}"],
                    ["Currency & Calling Code", f"{c['currency']} • {c['calling_code']}"],
                    ["Timezone(s) & Languages", f"{c['timezone']} • {c['languages']}"],
                ],
            },
            {
                "id": "chart",
                "title": "Global Context — Top Countries vs Selection (Population in Millions)",
                "type": "plotly",
                "plot_kind": "bar",
                "data": [
                    {
                        "type": "bar",
                        "x": [p["name"] for p in top_peers] + ([] if c in top_peers else [c["name"]]),
                        "y": [round(p["population"] / 1e6, 2) for p in top_peers]
                        + ([] if c in top_peers else [round(c["population"] / 1e6, 2)]),
                        "marker": {
                            "color": [
                                "#e11d48" if p["name"] == c["name"] else "#94a3b8"
                                for p in (top_peers + ([] if c in top_peers else [c]))
                            ]
                        },
                    }
                ],
                "layout": {
                    "title": f"{c['name']} Population in Global Context (Millions)",
                    "yaxis": {"title": "Population (Millions)"},
                },
            },
        ],
    }


def _city_pod(city: Dict) -> Dict:
    tz = pytz.timezone(city["timezone"])
    local_now = datetime.now(tz)
    country = COUNTRIES_BY_NAME.get(city["country"].lower())
    return {
        "domain": "Political Geography — Cities",
        "accent": "society",
        "input_interpretation": f"City profile: {city['name']}, {city['country']}",
        "input_latex": f"\\text{{{city['name']}}}:\\; ({city['lat']:.4f}^\\circ,\\; {city['lon']:.4f}^\\circ)",
        "pods": [
            {
                "id": "result",
                "title": f"{city['name']}, {city['country']}",
                "type": "result",
                "primary": f"Metro Pop. {city['population_metro']:,}",
                "subtitle": f"Local Time: {local_now.strftime('%H:%M %Z (%Y-%m-%d)')} • {city['lat']:.4f}°, {city['lon']:.4f}°",
            },
            {
                "id": "map",
                "title": "Interactive Vector Map & Coordinates",
                "type": "map",
                "mode": "city",
                "focus": {"lat": city["lat"], "lon": city["lon"], "zoom": 2.6},
                "highlighted_iso": [country["iso_num"]] if country else [],
                "markers": [
                    {
                        "name": city["name"],
                        "lat": city["lat"],
                        "lon": city["lon"],
                        "subtitle": f"{city['country']} • Metro {city['population_metro']:,}",
                    }
                ],
                "routes": [],
            },
            {
                "id": "details",
                "title": "Geographic & Timezone Telemetry",
                "type": "table",
                "headers": ["Attribute", "Value"],
                "rows": [
                    ["Country", city["country"]],
                    ["Metro Population", f"{city['population_metro']:,}"],
                    ["Latitude", f"{city['lat']:.4f}°"],
                    ["Longitude", f"{city['lon']:.4f}°"],
                    ["IANA Timezone", city["timezone"]],
                    ["Current Local Time", local_now.strftime("%A, %Y-%m-%d %H:%M:%S %Z")],
                ],
            },
        ],
    }


def _compare_countries(c1: Dict, c2: Dict) -> Dict:
    d1 = c1["population"] / c1["area_km2"]
    d2 = c2["population"] / c2["area_km2"]
    g1 = (c1["gdp_billion_usd"] * 1e9) / c1["population"]
    g2 = (c2["gdp_billion_usd"] * 1e9) / c2["population"]
    dist = haversine_km(c1["lat"], c1["lon"], c2["lat"], c2["lon"])

    return {
        "domain": "Political Geography — Comparison",
        "accent": "society",
        "input_interpretation": f"Compare {c1['name']} vs {c2['name']}",
        "input_latex": f"\\text{{{c1['name']}}} \\;\\text{{vs.}}\\; \\text{{{c2['name']}}}",
        "pods": [
            {
                "id": "result",
                "title": f"{c1['name']} vs {c2['name']}",
                "type": "result",
                "primary": f"Pop ratio {c1['population']/c2['population']:.2f}× • Centroid distance {dist:,.0f} km",
                "subtitle": f"{c1['name']} ({c1['capital']}) vs {c2['name']} ({c2['capital']})",
            },
            {
                "id": "map",
                "title": "Comparative Geodesic Map",
                "type": "map",
                "mode": "route",
                "focus": {"lat": (c1["lat"] + c2["lat"]) / 2, "lon": (c1["lon"] + c2["lon"]) / 2, "zoom": 1.3},
                "highlighted_iso": [c1["iso_num"], c2["iso_num"]],
                "markers": [
                    {"name": c1["name"], "lat": c1["lat"], "lon": c1["lon"], "subtitle": f"Capital: {c1['capital']}"},
                    {"name": c2["name"], "lat": c2["lat"], "lon": c2["lon"], "subtitle": f"Capital: {c2['capital']}"},
                ],
                "routes": [
                    {"from": [c1["lon"], c1["lat"]], "to": [c2["lon"], c2["lat"]], "label": f"{dist:,.0f} km"}
                ],
            },
            {
                "id": "table",
                "title": "Side-by-Side Metrics",
                "type": "table",
                "headers": ["Indicator", c1["name"], c2["name"]],
                "rows": [
                    ["Capital", c1["capital"], c2["capital"]],
                    ["Population", f"{c1['population']:,}", f"{c2['population']:,}"],
                    ["Area (km²)", f"{c1['area_km2']:,.0f}", f"{c2['area_km2']:,.0f}"],
                    ["Density (/km²)", f"{d1:,.1f}", f"{d2:,.1f}"],
                    ["Nominal GDP ($B)", f"${c1['gdp_billion_usd']:,.1f}B", f"${c2['gdp_billion_usd']:,.1f}B"],
                    ["GDP per Capita", f"${g1:,.0f}", f"${g2:,.0f}"],
                    ["HDI", f"{c1['hdi']:.3f}", f"{c2['hdi']:.3f}"],
                ],
            },
            {
                "id": "chart",
                "title": "Normalized Visual Comparison",
                "type": "plotly",
                "plot_kind": "bar",
                "data": [
                    {
                        "type": "bar",
                        "name": c1["name"],
                        "x": ["Population (10M)", "Area (100k km²)", "GDP ($100B)", "GDP/cap ($k)"],
                        "y": [c1["population"] / 1e7, c1["area_km2"] / 1e5, c1["gdp_billion_usd"] / 100, g1 / 1000],
                        "marker": {"color": "#e11d48"},
                    },
                    {
                        "type": "bar",
                        "name": c2["name"],
                        "x": ["Population (10M)", "Area (100k km²)", "GDP ($100B)", "GDP/cap ($k)"],
                        "y": [c2["population"] / 1e7, c2["area_km2"] / 1e5, c2["gdp_billion_usd"] / 100, g2 / 1000],
                        "marker": {"color": "#2563eb"},
                    },
                ],
                "layout": {"title": f"{c1['name']} vs {c2['name']} Scaled Indicators", "barmode": "group"},
            },
        ],
    }


def _distance_response(p1: Dict, p2: Dict) -> Dict:
    dist_km = haversine_km(p1["lat"], p1["lon"], p2["lat"], p2["lon"])
    dist_mi = dist_km * 0.62137119
    dist_nmi = dist_km / 1.852
    bearing = initial_bearing_deg(p1["lat"], p1["lon"], p2["lat"], p2["lon"])
    flight_hrs = dist_km / 880.0 + 0.45
    light_ms = (dist_km * 1000.0 / 299792458.0) * 1000.0

    hl: List[str] = []
    for p in (p1, p2):
        if p["kind"] == "country":
            hl.append(p["record"]["iso_num"])
        else:
            c = COUNTRIES_BY_NAME.get(p["record"]["country"].lower())
            if c:
                hl.append(c["iso_num"])

    return {
        "domain": "Geography & Geodesy",
        "accent": "society",
        "input_interpretation": f"Great-circle geodesic distance from {p1['name']} to {p2['name']}",
        "input_latex": f"d_\\text{{great-circle}}(\\text{{{p1['name']}}},\\;\\text{{{p2['name']}}}) = {dist_km:,.2f}\\,\\text{{km}}",
        "pods": [
            {
                "id": "result",
                "title": "Geodesic Distance",
                "type": "result",
                "primary": f"{dist_km:,.1f} km ({dist_mi:,.1f} miles)",
                "subtitle": f"{dist_nmi:,.0f} nautical miles • Initial bearing {bearing:.1f}° ({_compass(bearing)}) • ~{flight_hrs:.1f} hr jet flight",
            },
            {
                "id": "map",
                "title": "Great-Circle Geodesic Path on World Atlas",
                "type": "map",
                "mode": "route",
                "focus": {"lat": (p1["lat"] + p2["lat"]) / 2, "lon": (p1["lon"] + p2["lon"]) / 2, "zoom": 1.3},
                "highlighted_iso": hl,
                "markers": [
                    {"name": p1["name"], "lat": p1["lat"], "lon": p1["lon"], "subtitle": f"{p1['lat']:.2f}°, {p1['lon']:.2f}°"},
                    {"name": p2["name"], "lat": p2["lat"], "lon": p2["lon"], "subtitle": f"{p2['lat']:.2f}°, {p2['lon']:.2f}°"},
                ],
                "routes": [
                    {"from": [p1["lon"], p1["lat"]], "to": [p2["lon"], p2["lat"]], "label": f"{dist_km:,.0f} km"}
                ],
            },
            {
                "id": "steps",
                "title": "Spherical Trigonometry (Haversine) Derivation",
                "type": "steps",
                "steps": [
                    f"Coordinates: P₁ = ({p1['lat']:.4f}°, {p1['lon']:.4f}°), P₂ = ({p2['lat']:.4f}°, {p2['lon']:.4f}°).",
                    "Convert latitudes φ₁, φ₂ and longitude delta Δλ to radians.",
                    "Evaluate Haversine central angle: c = 2 · arcsin(√(sin²(Δφ/2) + cos φ₁ · cos φ₂ · sin²(Δλ/2))).",
                    f"Multiply by IUGG mean Earth radius R = 6,371.0088 km → d = {dist_km:,.2f} km.",
                    f"Speed-of-light vacuum propagation along chord/surface path: {light_ms:.2f} ms.",
                ],
            },
        ],
    }


def try_geography_query(query: str) -> Optional[Dict]:
    q = query.strip()
    ql = q.lower()

    if ql in ("world map", "world", "atlas", "world atlas", "global population", "countries"):
        top = sorted(COUNTRIES, key=lambda x: x["population"], reverse=True)[:15]
        return {
            "domain": "Political Geography — World Atlas",
            "accent": "society",
            "input_interpretation": "Interactive World Atlas & Demographic Overview",
            "input_latex": "\\text{Global Atlas } (N = " + str(len(COUNTRIES)) + "\\text{ featured sovereign profiles})",
            "pods": [
                {
                    "id": "result",
                    "title": "World Atlas Explorer",
                    "type": "result",
                    "primary": "Global Population ~8.1 Billion • 195 Sovereign States",
                    "subtitle": "Pan, zoom, switch between 2D Natural Earth & 3D Orthographic Globe, or click any country.",
                },
                {
                    "id": "map",
                    "title": "Interactive 2D / 3D Globe Vector Atlas",
                    "type": "map",
                    "mode": "world",
                    "focus": {"lat": 20.0, "lon": 15.0, "zoom": 1.0},
                    "highlighted_iso": [c["iso_num"] for c in top[:8]],
                    "markers": [
                        {"name": c["name"], "lat": c["lat"], "lon": c["lon"], "subtitle": f"Pop {c['population']/1e6:.1f}M"}
                        for c in top[:12]
                    ],
                    "routes": [],
                },
                {
                    "id": "table",
                    "title": "Most Populous Featured Nations",
                    "type": "table",
                    "headers": ["Country", "Capital", "Population", "GDP ($B)", "HDI"],
                    "rows": [[c["name"], c["capital"], f"{c['population']:,}", f"${c['gdp_billion_usd']:,.1f}B", f"{c['hdi']:.3f}"] for c in top],
                },
            ],
        }

    # Distance query: "distance from Tokyo to New York", "distance between London and Delhi"
    m_dist = re.match(
        r"^(?:distance\s+(?:from|between)\s+)(.+?)\s+(?:to|and)\s+(.+)$",
        ql,
    )
    if m_dist:
        p1 = _find_place(m_dist.group(1))
        p2 = _find_place(m_dist.group(2))
        if p1 and p2:
            return _distance_response(p1, p2)

    # Compare query: "compare India vs Japan", "India vs China"
    m_cmp = re.match(r"^(?:compare\s+)?(.+?)\s+(?:vs\.?|versus|and)\s+(.+)$", ql)
    if m_cmp:
        p1 = _find_place(m_cmp.group(1))
        p2 = _find_place(m_cmp.group(2))
        if p1 and p2 and p1["kind"] == "country" and p2["kind"] == "country":
            return _compare_countries(p1["record"], p2["record"])

    # Direct country or city lookup or "population of X" / "gdp of X" / "capital of X"
    cleaned = re.sub(r"^(?:population of|gdp of|capital of|area of|map of|country|city|weather in|time in)\s+", "", ql).strip()
    place = _find_place(cleaned)
    if place:
        if place["kind"] == "country":
            return _country_pod(place["record"])
        return _city_pod(place["record"])

    return None
