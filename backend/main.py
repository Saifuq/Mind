"""FastAPI Application Entrypoint for Mind Computational Engine."""

import os
import random
from typing import Dict, List, Optional
import numpy as np
import plotly as plotly_pkg
import sympy as sp
from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from backend.data.topic_catalog import TOPIC_ALIASES, TOPIC_DETAILS
from backend.engines.math_engine import safe_parse
from backend.engines.math_frontiers import (
    compute_line_integral,
    compute_rsa_and_discrete,
    compute_vector_calculus,
    solve_newton_and_lagrange,
)
from backend.engines.notebook_kernel import evaluate_notebook_cells
from backend.engines.research_feed import explore_number_theory_frontiers, fetch_arxiv_papers
from backend.engines.tensor_relativity import METRIC_PRESETS, compute_tensor_geometry
from backend.engines.variational_engine import (
    SCHRODINGER_PRESETS,
    VARIATIONAL_PRESETS,
    analyze_lagrangian_system,
    solve_schrodinger_1d,
)
from backend.engines.workbench import analyze_dataset, analyze_linear_system, generate_quiz_question
from backend.router import CATEGORY_PILLARS, SUGGESTIONS_INDEX, SURPRISE_QUERIES, route_query

app = FastAPI(title="Mind Computational Knowledge Engine", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class ComputeRequest(BaseModel):
    query: str
    precision: int = 50


class PlotEvalRequest(BaseModel):
    expr: str
    params: Dict[str, float] = {}
    xmin: float = -8.0
    xmax: float = 8.0
    x0: Optional[float] = None


class LinAlgRequest(BaseModel):
    matrix: List[List[float]]
    b: Optional[List[float]] = None


class DataPointInput(BaseModel):
    x: float
    y: float


class DataAnalyzeRequest(BaseModel):
    raw_text: str = ""
    points: Optional[List[DataPointInput]] = None
    poly_degree: int = 2
    forecast_steps: int = 6


class VectorCalcRequest(BaseModel):
    op: str = "curl"
    expr: str = "(-y, x, 0)"
    curve: Optional[str] = None
    t0: str = "0"
    t1: str = "2*pi"


class OptimizeRequest(BaseModel):
    fx: str = "x^3 - 2*x - 5"
    x0: float = 2.5
    steps: int = 7
    obj: str = "x*y"
    constr: str = "x^2 + y^2 - 8"


class DiscreteRequest(BaseModel):
    p: int = 61
    q: int = 53
    msg: int = 65
    adj_matrix: Optional[List[List[float]]] = None


class TensorRequest(BaseModel):
    coords: List[str] = ["theta", "phi"]
    metric: List[List[str]] = [["1", "0"], ["0", "sin(theta)**2"]]


class NotebookCellInput(BaseModel):
    id: str = "cell-0"
    code: str = ""


class NotebookEvalRequest(BaseModel):
    cells: List[NotebookCellInput]


class LagrangianRequest(BaseModel):
    coords: List[str] = ["theta"]
    lagrangian: str = "0.5 * (theta_dot)**2 - 9.81 * (1 - cos(theta))"
    q0: List[float] = [1.4]
    v0: List[float] = [0.0]
    t_max: float = 8.0


class SchrodingerRequest(BaseModel):
    potential: str = "0.35 * (x**2 - 4)**2"
    xmin: float = -4.2
    xmax: float = 4.2
    num_states: int = 5


@app.get("/api/health")
def health() -> Dict[str, str]:
    return {"status": "ok", "engine": "Mind SymPy + mpmath + SciPy"}


@app.post("/api/compute")
def compute_post(req: ComputeRequest):
    return route_query(req.query, precision=max(15, min(100, req.precision)))


@app.get("/api/compute")
def compute_get(q: str = Query(..., min_length=1), precision: int = 50):
    return route_query(q, precision=max(15, min(100, precision)))


@app.get("/api/examples")
def get_examples():
    return {
        "pillars": CATEGORY_PILLARS,
        "topic_details": TOPIC_DETAILS,
        "topic_aliases": TOPIC_ALIASES,
        "surprises": SURPRISE_QUERIES,
    }


@app.get("/api/topics/{topic_id}")
def get_topic_detail(topic_id: str):
    resolved = TOPIC_ALIASES.get(topic_id, topic_id)
    if resolved not in TOPIC_DETAILS:
        return JSONResponse(status_code=404, content={"error": "Topic not found"})
    return TOPIC_DETAILS[resolved]


@app.get("/api/surprise")
def get_surprise():
    q = random.choice(SURPRISE_QUERIES)
    return {"query": q, "result": route_query(q)}


@app.get("/api/suggest")
def get_suggestions(q: str = ""):
    ql = q.strip().lower()
    if not ql:
        return {"suggestions": SURPRISE_QUERIES[:8]}
    starts = [s for s in SUGGESTIONS_INDEX if s.lower().startswith(ql)]
    contains = [s for s in SUGGESTIONS_INDEX if ql in s.lower() and s not in starts]
    return {"suggestions": (starts + contains)[:8]}


@app.post("/api/evaluate_plot")
def evaluate_plot(req: PlotEvalRequest):
    """Live re-evaluation of parameterized 2D functions + optional tangent line at x0."""
    try:
        x_sym = sp.Symbol("x", real=True)
        expr = safe_parse(req.expr)
        for k, v in req.params.items():
            expr = expr.subs(sp.Symbol(k, real=True), v)

        xs = np.linspace(req.xmin, req.xmax, 400)
        fn = sp.lambdify(x_sym, expr, modules=["numpy"])
        with np.errstate(all="ignore"):
            ys_raw = fn(xs)
        if np.isscalar(ys_raw):
            ys_raw = np.full_like(xs, float(ys_raw), dtype=float)
        ys_arr = np.asarray(ys_raw, dtype=np.complex128)
        ys_out: List[Optional[float]] = [
            None if (np.isnan(v.real) or np.isinf(v.real) or abs(v.imag) > 1e-6 or abs(v.real) > 1e5) else round(float(v.real), 6)
            for v in ys_arr
        ]
        traces = [
            {
                "type": "scatter",
                "mode": "lines",
                "name": f"f(x) = {sp.simplify(expr)}",
                "x": [round(float(v), 5) for v in xs],
                "y": ys_out,
                "line": {"color": "#7c3aed", "width": 2.6},
            }
        ]
        # Optional tangent line at x0
        if req.x0 is not None:
            deriv = sp.diff(expr, x_sym)
            y0 = float(expr.subs(x_sym, req.x0).evalf())
            slope = float(deriv.subs(x_sym, req.x0).evalf())
            span = (req.xmax - req.xmin) * 0.25
            tx = np.linspace(req.x0 - span, req.x0 + span, 30)
            ty = y0 + slope * (tx - req.x0)
            traces.append(
                {
                    "type": "scatter",
                    "mode": "lines",
                    "name": f"Tangent at x={req.x0:g} (m={slope:.3g})",
                    "x": tx.round(4).tolist(),
                    "y": ty.round(4).tolist(),
                    "line": {"color": "#e11d48", "width": 2, "dash": "dash"},
                }
            )
            traces.append(
                {
                    "type": "scatter",
                    "mode": "markers",
                    "name": f"({req.x0:g}, {y0:.3g})",
                    "x": [req.x0],
                    "y": [y0],
                    "marker": {"color": "#e11d48", "size": 9},
                }
            )
        return {"data": traces, "latex": sp.latex(expr)}
    except Exception as exc:
        return JSONResponse(status_code=400, content={"error": str(exc)})


@app.post("/api/linalg/analyze")
def linalg_analyze(req: LinAlgRequest):
    """Exact SymPy RREF step-by-step, eigenvalues/eigenvectors, SVD, condition number, and Ax=b."""
    try:
        return analyze_linear_system(req.matrix, req.b)
    except Exception as exc:
        return JSONResponse(status_code=400, content={"error": str(exc)})


@app.post("/api/data/analyze")
def data_analyze(req: DataAnalyzeRequest):
    """Parse CSV/HTML/JSON data and fit OLS, Polynomial, Exponential, EMA & FFT spectrum."""
    try:
        pts = [{"x": p.x, "y": p.y} for p in req.points] if req.points else None
        return analyze_dataset(
            raw_text=req.raw_text,
            points=pts,
            poly_degree=req.poly_degree,
            forecast_steps=req.forecast_steps,
        )
    except Exception as exc:
        return JSONResponse(status_code=400, content={"error": str(exc)})


@app.get("/api/quiz")
def generate_quiz(topic: str = "calculus"):
    """Interactive Study Mode: generate fresh math/science/circuits/ODE/series practice questions."""
    return generate_quiz_question(topic)


@app.post("/api/math/vector_calc")
def math_vector_calc(req: VectorCalcRequest):
    try:
        if req.op == "line_integral" and req.curve:
            return compute_line_integral(req.expr, req.curve, req.t0, req.t1)
        return compute_vector_calculus(req.op, req.expr)
    except Exception as exc:
        return JSONResponse(status_code=400, content={"error": str(exc)})


@app.post("/api/math/optimize")
def math_optimize(req: OptimizeRequest):
    try:
        return solve_newton_and_lagrange(req.fx, req.x0, req.steps, req.obj, req.constr)
    except Exception as exc:
        return JSONResponse(status_code=400, content={"error": str(exc)})


@app.post("/api/math/discrete")
def math_discrete(req: DiscreteRequest):
    try:
        return compute_rsa_and_discrete(req.p, req.q, req.msg, req.adj_matrix)
    except Exception as exc:
        return JSONResponse(status_code=400, content={"error": str(exc)})


@app.get("/api/research/arxiv")
def research_arxiv(category: str = "quant-ph", max_results: int = 6):
    return fetch_arxiv_papers(category=category, max_results=max_results)


@app.get("/api/research/number_theory")
def research_number_theory(even_n: int = 100, t_max: float = 55.0, collatz_n: int = 250):
    return explore_number_theory_frontiers(even_goldbach=even_n, t_max=t_max, collatz_limit=collatz_n)


@app.get("/api/tensor/presets")
def tensor_presets():
    return METRIC_PRESETS


@app.post("/api/tensor/analyze")
def tensor_analyze(req: TensorRequest):
    try:
        return compute_tensor_geometry(req.coords, req.metric)
    except Exception as exc:
        return JSONResponse(status_code=400, content={"error": str(exc)})


@app.post("/api/notebook/evaluate")
def notebook_evaluate(req: NotebookEvalRequest):
    try:
        cells_payload = [{"id": c.id, "code": c.code} for c in req.cells]
        return {"results": evaluate_notebook_cells(cells_payload)}
    except Exception as exc:
        return JSONResponse(status_code=400, content={"error": str(exc)})


@app.get("/api/variational/presets")
def variational_presets():
    return {"lagrangian": VARIATIONAL_PRESETS, "schrodinger": SCHRODINGER_PRESETS}


@app.post("/api/variational/lagrangian")
def variational_lagrangian(req: LagrangianRequest):
    try:
        return analyze_lagrangian_system(req.coords, req.lagrangian, req.q0, req.v0, req.t_max)
    except Exception as exc:
        return JSONResponse(status_code=400, content={"error": str(exc)})


@app.post("/api/variational/schrodinger")
def variational_schrodinger(req: SchrodingerRequest):
    try:
        return solve_schrodinger_1d(req.potential, req.xmin, req.xmax, req.num_states)
    except Exception as exc:
        return JSONResponse(status_code=400, content={"error": str(exc)})


@app.get("/vendor/plotly.min.js")
def serve_plotly_js():
    """Serve plotly.min.js directly from Python's installed plotly package."""
    js_path = os.path.join(os.path.dirname(plotly_pkg.__file__), "package_data", "plotly.min.js")
    return FileResponse(js_path, media_type="application/javascript")


_DIST_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "dist"))
if os.path.isdir(_DIST_DIR):
    app.mount("/", StaticFiles(directory=_DIST_DIR, html=True), name="static")
