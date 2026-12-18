"""Verification tests for Mind computational backend accuracy & coverage."""

import pytest
from backend.router import route_query


@pytest.mark.parametrize(
    "query,expected_domain_part,expected_substr",
    [
        ("solve x^2 - 5x + 6 = 0", "Algebra", "x = 2, x = 3"),
        ("d/dx sin(x^2) * exp(x)", "Calculus", "exp(x)"),
        ("integrate sin(x)^2 from 0 to pi", "Calculus", "pi/2"),
        ("limit sin(x)/x as x -> 0", "Limits", "1"),
        ("y'' + y = 0", "Differential Equations", "sin(x)"),
        ("det [[1,2],[3,4]]", "Linear Algebra", "-2"),
        ("100 km to miles", "Units", "62.137"),
        ("convert 32 F to C", "Units", "0 °C"),
        ("balance Fe + O2 -> Fe2O3", "Chemistry", "4 Fe + 3 O2 → 2 Fe2O3"),
        ("caffeine", "Chemistry", "194.19"),
        ("distance from Tokyo to New York", "Geography", "10,8"),
        ("compare India vs Japan", "Geography", "Tokyo"),
        ("Srinivasa Ramanujan", "People", "1729"),
        ("1729", "Number Theory", "Hardy–Ramanujan"),
        ("collatz 27", "Number Theory", "111 steps"),
        ("compound interest P=10000 r=8 t=10", "Personal Finance", "$"),
        ("bmi weight=70 height=175", "Personal Health", "22.9"),
        ("word epistemology", "Words", "syllable"),
    ],
)
def test_mind_computations(query: str, expected_domain_part: str, expected_substr: str):
    res = route_query(query, precision=50)
    assert expected_domain_part.lower() in res["domain"].lower()
    pods_text = " ".join(
        str(p.get("primary", "")) + " " + str(p.get("subtitle", "")) + " " + str(p.get("steps", "")) + " " + str(p.get("rows", ""))
        for p in res["pods"]
    )
    assert expected_substr in pods_text


def test_50_digit_precision_pi():
    res = route_query("pi", precision=50)
    val = res["pods"][0]["precision_value"]
    assert val.startswith("3.1415926535897932384626433832795028841971693993751")


def test_plot3d_surface_grid():
    res = route_query("plot3d sin(x)*cos(y)")
    assert res["pods"][1]["plot_kind"] == "3d"
    z = res["pods"][1]["data"][0]["z"]
    assert len(z) == 44 and len(z[0]) == 44


def test_chemistry_katex_valid():
    res = route_query("balance Fe + O2 -> Fe2O3")
    latex = res["pods"][0]["latex"]
    assert "\\text{" not in latex
    assert "\\mathrm{Fe}_{2}\\mathrm{O}_{3}" in latex
    res2 = route_query("CuSO4*5H2O")
    assert "\\mathrm{CuSO}_{4}\\cdot 5\\mathrm{H}_{2}\\mathrm{O}" in res2["pods"][0]["latex"]


def test_all_topic_catalog_examples_compute():
    from backend.data.topic_catalog import TOPIC_DETAILS

    failures = []
    for topic_id, detail in TOPIC_DETAILS.items():
        for sec in detail["sections"]:
            for ex in sec["examples"]:
                res = route_query(ex["query"], precision=30)
                if res["domain"] == "Query Assistant" or not res["pods"]:
                    failures.append((topic_id, sec["title"], ex["query"]))
    assert not failures, f"Unresolved topic examples: {failures}"


@pytest.mark.parametrize(
    "query,expected_domain",
    [
        ("riemann sum x^2 from 0 to 3 n=8", "Riemann Sums"),
        ("riemann zeta s=2", "Riemann Zeta"),
        ("riemann zeta critical line", "Riemann Zeta"),
        ("ramanujan pi 3", "Ramanujan"),
        ("maclaurin sin(x) order 7", "Maclaurin Series"),
        ("maclaurin cos(x) order 8", "Maclaurin Series"),
        ("maclaurin tan(x) order 7", "Maclaurin Series"),
        ("maclaurin sinh(x) order 7", "Maclaurin Series"),
        ("maclaurin ln(1 + x) order 6", "Maclaurin Series"),
        ("maclaurin 1/(1 - x) order 7", "Maclaurin Series"),
        ("taylor sqrt(x) around 1 order 5", "Taylor Series"),
        ("taylor ln(x) around 1 order 6", "Taylor Series"),
        ("time series demo", "Time Series"),
        ("time series co2", "Time Series"),
        ("time series solar", "Time Series"),
        ("time series web traffic", "Time Series"),
        ("scrape time series <tr><td>21.4</td><td>24.8</td><td>29.1</td><td>27.5</td><td>32.0</td></tr>", "Time Series"),
        ("time series temperature", "Time Series"),
        ("time series stock", "Time Series"),
        ("time series exponential decay", "Time Series"),
        ("autocorrelation 10, 14, 18, 14, 10, 14, 18, 14, 10", "Time Series"),
        ("fourier square wave n=9", "Fourier"),
        ("quantum well n=3", "Quantum Mechanics"),
        ("carnot Tc=300 Th=600", "Thermodynamics"),
        ("escape velocity Earth", "Escape Velocity"),
        ("bode rlc R=100 L=1 C=15e-6", "RLC Resonance"),
        ("laplace t^2 * exp(-3*t)", "Laplace"),
        ("slope field y' = x - y", "Slope Fields"),
        ("vector field (-y, x)", "Vector Fields"),
        ("contour x^2 - y^2", "Level Curves"),
        ("heatmap sin(x)*cos(y)", "Scalar Fields"),
        ("lissajous 3:2", "Lissajous"),
        ("parametric (cos(t), sin(t))", "Parametric Curves"),
        ("3d helix", "Space Curves"),
    ],
)
def test_advanced_series_and_physics(query: str, expected_domain: str):
    res = route_query(query, precision=40)
    assert expected_domain.lower() in res["domain"].lower()
    assert len(res["pods"]) >= 1


def test_falstad_full_catalog_bundle():
    import json
    from pathlib import Path

    bundle_path = Path(__file__).resolve().parent.parent / "public" / "data" / "falstad-circuits.json"
    assert bundle_path.exists()
    data = json.loads(bundle_path.read_text(encoding="utf-8"))
    assert len(data["circuits"]) >= 360
    top_names = [m["name"] for m in data["menu"]]
    for expected in ("Basics", "A/C Circuits", "Passive Filters", "Other Passive Circuits", "Diodes", "Op-Amps", "Transistors", "MOSFETs", "555 Timer Chip", "2-D Scope", "Blank Circuit"):
        assert expected in top_names
    for cid, circ in data["circuits"].items():
        if cid != "blank":
            assert len(circ["components"]) > 0, f"Empty circuit: {cid}"






def test_workbench_linalg_and_data_and_quizzes():
    from backend.engines.workbench import analyze_dataset, analyze_linear_system, generate_quiz_question

    # 1. Exact Linear Algebra: RREF steps, eigenvalues, SVD, Ax=b
    res_la = analyze_linear_system([[2, 1], [1, 2]], [5, 4])
    assert res_la["det_numeric"] == 3.0
    assert res_la["rank"] == 2
    assert len(res_la["rref_steps"]) >= 3
    assert len(res_la["eigenvalues"]) == 2
    assert res_la["solution"] == [2.0, 1.0]
    assert res_la["condition_number"] == 3.0

    # 2. Data Workbench: HTML table scraping + multi-model fits
    html_sample = "<table><tr><th>x</th><th>y</th></tr><tr><td>1</td><td>2.5</td></tr><tr><td>2</td><td>5.1</td></tr><tr><td>3</td><td>9.9</td></tr><tr><td>4</td><td>17.2</td></tr><tr><td>5</td><td>26.1</td></tr></table>"
    res_data = analyze_dataset(raw_text=html_sample, poly_degree=2, forecast_steps=3)
    assert res_data["count"] == 5
    model_ids = [m["id"] for m in res_data["models"]]
    assert "linear" in model_ids and "poly" in model_ids and "exp" in model_ids and "ema" in model_ids
    poly_m = next(m for m in res_data["models"] if m["id"] == "poly")
    assert poly_m["r2"] > 0.99

    # 3. Expanded Study Lab Quiz topics
    for topic in ("calculus", "algebra", "chemistry", "physics", "circuits", "diffeq", "series"):
        q = generate_quiz_question(topic)
        assert q["topic"] and q["question"] and q["answer"] and q["compute_query"]


def test_frontiers_vector_calc_discrete_and_research():
    from backend.engines.math_frontiers import (
        compute_line_integral,
        compute_rsa_and_discrete,
        compute_vector_calculus,
        solve_newton_and_lagrange,
    )
    from backend.engines.research_feed import explore_number_theory_frontiers, fetch_arxiv_papers

    # 1. Vector calculus: curl rotational vs conservative + grad + div + line integral
    rot = compute_vector_calculus("curl", "(-y, x, 0)")
    assert rot["conservative"] is False
    assert "2" in rot["primary"]
    cons = compute_vector_calculus("curl", "(2*x*y, x^2, z)")
    assert cons["conservative"] is True
    assert "Conservative" in cons["primary"]
    gr = compute_vector_calculus("grad", "x^2*y + sin(z)")
    assert "2*x*y" in gr["primary"] and "cos(z)" in gr["primary"]
    li = compute_line_integral("(-y, x, 0)", "(cos(t), sin(t), 0)", "0", "2*pi")
    assert "2*pi" in li["primary"]

    # 2. Newton & Lagrange optimization
    opt = solve_newton_and_lagrange("x^3 - 2*x - 5", 2.5, 6, "x*y", "x^2 + y^2 - 8")
    assert abs(opt["root_approx"] - 2.09455) < 0.001
    assert len(opt["lagrange_solutions"]) >= 2

    # 3. RSA & Extended GCD
    rsa = compute_rsa_and_discrete(61, 53, 65)
    assert rsa["n"] == 3233 and rsa["decrypted"] == 65

    # 4. Router integration
    assert "Curl" in route_query("curl (-y, x, 0)")["pods"][0]["title"]
    assert "RSA" in route_query("rsa p=61 q=53 m=65")["domain"]

    # 5. Research Number Theory & arXiv fallback-safe response
    nt = explore_number_theory_frontiers(100, 45.0, 120)
    assert len(nt["zeta_t"]) == 220 and [47, 53] in nt["goldbach_pairs"] or len(nt["goldbach_pairs"]) >= 3
    arx = fetch_arxiv_papers("quant-ph", 4)
    assert len(arx["papers"]) >= 1


def test_tensor_relativity_geometry():
    from backend.engines.tensor_relativity import METRIC_PRESETS, compute_tensor_geometry

    sph = compute_tensor_geometry(METRIC_PRESETS["sphere"]["coords"], METRIC_PRESETS["sphere"]["metric"])
    assert sph["ricci_scalar"] == "2"

    hyp = compute_tensor_geometry(METRIC_PRESETS["hyperbolic"]["coords"], METRIC_PRESETS["hyperbolic"]["metric"])
    assert hyp["ricci_scalar"] == "-2"

    schw = compute_tensor_geometry(METRIC_PRESETS["schwarzschild_eq"]["coords"], METRIC_PRESETS["schwarzschild_eq"]["metric"])
    assert schw["ricci_scalar"] == "0"
    assert len(schw["christoffel"]) > 0
    assert len(schw["riemann"]) > 0


def test_notebook_kernel_chained_and_safe():
    from backend.engines.notebook_kernel import evaluate_notebook_cells

    out = evaluate_notebook_cells([
        {"id": "c1", "code": "f = sin(x) * exp(-0.2*x)"},
        {"id": "c2", "code": "df = diff(f, x)"},
        {"id": "c3", "code": "area = integrate(x^2, (x, 0, 3))"},
        {"id": "c4", "code": "plot(f, df, (x, 0, 6))"},
        {"id": "c5", "code": "__import__('os').system('echo bad')"},
    ])
    assert out[0]["status"] == "ok"
    assert out[1]["status"] == "ok"
    assert out[2]["status"] == "ok" and "9" in out[2]["text"]
    assert out[3]["status"] == "ok" and len(out[3]["plot_traces"]) == 2
    assert out[4]["status"] == "error"


def test_tensor_and_notebook_http_routes():
    from fastapi.testclient import TestClient
    from backend.main import app

    client = TestClient(app)
    r_presets = client.get("/api/tensor/presets")
    assert r_presets.status_code == 200
    assert "schwarzschild_eq" in r_presets.json()

    r_tensor = client.post(
        "/api/tensor/analyze",
        json={"coords": ["theta", "phi"], "metric": [["1", "0"], ["0", "sin(theta)**2"]]},
    )
    assert r_tensor.status_code == 200
    assert r_tensor.json()["ricci_scalar"] == "2"

    r_nb = client.post(
        "/api/notebook/evaluate",
        json={"cells": [{"id": "a", "code": "f = x^3"}, {"id": "b", "code": "diff(f, x)"}]},
    )
    assert r_nb.status_code == 200
    assert "3*x**2" in r_nb.json()["results"][1]["text"]


def test_variational_lagrangian_and_schrodinger():
    from fastapi.testclient import TestClient
    from backend.main import app

    client = TestClient(app)
    r_pre = client.get("/api/variational/presets")
    assert r_pre.status_code == 200 and "kepler_2d" in r_pre.json()["lagrangian"]

    r_lag = client.post(
        "/api/variational/lagrangian",
        json={
            "coords": ["r", "phi"],
            "lagrangian": "0.5 * (r_dot**2 + r**2 * phi_dot**2) + 8.0 / r",
            "q0": [2.2, 0.0],
            "v0": [0.0, 1.05],
            "t_max": 5.0,
        },
    )
    assert r_lag.status_code == 200
    d_lag = r_lag.json()
    assert "phi" in d_lag["cyclic_coords"] and len(d_lag["t"]) > 50

    r_sch = client.post(
        "/api/variational/schrodinger",
        json={"potential": "2.0 * x**2", "xmin": -4.0, "xmax": 4.0, "num_states": 4},
    )
    assert r_sch.status_code == 200
    energies = [st["energy"] for st in r_sch.json()["states"]]
    assert abs(energies[0] - 1.0) < 0.02 and abs(energies[1] - 3.0) < 0.02
