"""Advanced Mathematics & Physics Engine: Time Series, Riemann Sums, Riemann Zeta, Fourier Series, Laplace, Quantum & Complex Problems."""

import math
import re
from typing import Any, Dict, List, Optional, Tuple
import mpmath
import numpy as np
import sympy as sp
from scipy import stats as sp_stats

from backend.engines.math_engine import _sample_1d_plot, safe_parse


def _handle_riemann_sum(query: str) -> Optional[Dict[str, Any]]:
    ql = query.strip().lower()
    m = re.match(
        r"^(?:riemann(?:\s+sum)?|raymon(?:\s+sum)?)\s+(?:of\s+)?(.+?)\s+from\s+([^\s]+)\s+to\s+([^\s]+)(?:\s+n\s*=?\s*(\d+))?(?:\s+(left|right|midpoint))?$",
        ql,
    )
    if not m:
        return None
    try:
        expr_raw, a_s, b_s = m.group(1).strip(), m.group(2), m.group(3)
        n_rects = min(60, max(2, int(m.group(4)))) if m.group(4) else 8
        method = (m.group(5) or "midpoint").lower()

        x = sp.Symbol("x", real=True)
        expr = safe_parse(expr_raw, {"x": x})
        a_val = float(safe_parse(a_s).evalf())
        b_val = float(safe_parse(b_s).evalf())
        if a_val >= b_val:
            return None

        fn = sp.lambdify(x, expr, modules=["numpy"])
        dx = (b_val - a_val) / n_rects
        if method == "left":
            sample_xs = np.array([a_val + i * dx for i in range(n_rects)])
        elif method == "right":
            sample_xs = np.array([a_val + (i + 1) * dx for i in range(n_rects)])
        else:
            sample_xs = np.array([a_val + (i + 0.5) * dx for i in range(n_rects)])

        with np.errstate(all="ignore"):
            heights = np.real(fn(sample_xs))
        approx = float(np.sum(heights * dx))
        exact_expr = sp.simplify(sp.integrate(expr, (x, safe_parse(a_s), safe_parse(b_s))))
        exact_num = float(exact_expr.evalf()) if exact_expr.is_real else approx
        abs_err = abs(exact_num - approx)

        centers = np.array([a_val + (i + 0.5) * dx for i in range(n_rects)])
        pad = max(0.5, (b_val - a_val) * 0.2)
        tr_curve = _sample_1d_plot(expr, x, a_val - pad, b_val + pad, name=f"f(x) = {expr}", color="#0f172a")
        bar_trace = {
            "type": "bar",
            "name": f"{method.title()} Riemann ({n_rects} rects)",
            "x": centers.round(4).tolist(),
            "y": np.nan_to_num(heights, nan=0.0).round(5).tolist(),
            "width": dx * 0.96,
            "marker": {"color": "rgba(124, 58, 237, 0.35)", "line": {"color": "#7c3aed", "width": 1.5}},
        }
        traces = [bar_trace] + ([tr_curve] if tr_curve else [])

        steps = [
            f"Partition interval [{a_val:g}, {b_val:g}] into N = {n_rects} equal subintervals of width Δx = ({b_val:g} − {a_val:g}) / {n_rects} = {dx:.5g}.",
            f"Evaluate {method} sample points x*_i and heights f(x*_i).",
            f"Sum rectangular areas ∑ f(x*_i)·Δx = {approx:.6g}.",
            f"Compare against exact definite integral ∫ f(x) dx = {exact_expr} ≈ {exact_num:.6g} (error = {abs_err:.4e}).",
        ]
        return {
            "domain": "Calculus & Analysis — Riemann Sums",
            "accent": "math",
            "input_interpretation": f"{method.title()} Riemann sum of {expr} on [{a_val:g}, {b_val:g}] with N = {n_rects}",
            "input_latex": f"\\sum_{{i=1}}^{{{n_rects}}} f(x_i^*)\\,\\Delta x \\approx {approx:.6g}",
            "pods": [
                {
                    "id": "result",
                    "title": "Riemann Sum vs Exact Integral",
                    "type": "result",
                    "primary": f"Riemann ({method}) = {approx:.6g} • Exact = {exact_expr} (≈ {exact_num:.6g})",
                    "latex": f"S_{{{n_rects}}} = {approx:.6g},\\quad \\int_{{{a_val:g}}}^{{{b_val:g}}} {sp.latex(expr)}\\,dx = {sp.latex(exact_expr)}",
                    "subtitle": f"Step width Δx = {dx:.5g} • Absolute Error |I − S_N| = {abs_err:.4e}",
                },
                {"id": "steps", "title": "Step-by-Step Riemann Partition", "type": "steps", "steps": steps},
                {
                    "id": "plot",
                    "title": "Riemann Rectangles Overlay",
                    "type": "plotly",
                    "plot_kind": "2d",
                    "data": traces,
                    "layout": {"title": f"{method.title()} Riemann Sum (N={n_rects})", "xaxis": {"title": "x"}, "yaxis": {"title": "f(x)"}, "bargap": 0.02},
                },
            ],
        }
    except Exception:
        return None


def _handle_riemann_zeta(query: str) -> Optional[Dict[str, Any]]:
    ql = query.strip().lower()
    if ql in (
        "riemann zeta",
        "raymon zeta",
        "riemann series",
        "raymon series",
        "riemann zeta critical line",
        "raymon zeta critical line",
        "zeta critical line",
    ):
        ts = np.linspace(0.5, 42.0, 420)
        vals = [abs(complex(mpmath.zeta(0.5 + 1j * float(t)))) for t in ts]
        zeros_t = [14.1347, 21.0220, 25.0109, 30.4249, 32.9351, 37.5862, 40.9187]
        return {
            "domain": "Complex Analysis & Number Theory — Riemann Zeta",
            "accent": "math",
            "input_interpretation": "Riemann Zeta function ζ(1/2 + it) along the critical line Re(s) = 1/2",
            "input_latex": "\\zeta(s) = \\sum_{n=1}^{\\infty} \\frac{1}{n^s} = \\prod_{p\\text{ prime}} \\frac{1}{1 - p^{-s}}",
            "pods": [
                {
                    "id": "result",
                    "title": "Riemann Zeta Series & Critical Line",
                    "type": "result",
                    "primary": "First 4 Non-Trivial Zeros: t ≈ 14.1347, 21.0220, 25.0109, 30.4249",
                    "latex": "\\zeta\\!\\left(\\frac{1}{2} + it\\right) = 0 \\implies t_1 \\approx 14.134725",
                    "subtitle": "Analytic continuation of the Dirichlet series ζ(s) linking primes to complex zeros (Riemann Hypothesis).",
                },
                {
                    "id": "plot",
                    "title": "|ζ(1/2 + it)| Along the Critical Line (Zeros Marked)",
                    "type": "plotly",
                    "plot_kind": "2d",
                    "data": [
                        {"type": "scatter", "mode": "lines", "name": "|ζ(1/2 + it)|", "x": ts.round(3).tolist(), "y": [round(v, 5) for v in vals], "line": {"color": "#7c3aed", "width": 2.4}},
                        {"type": "scatter", "mode": "markers", "name": "Non-trivial Zeros", "x": zeros_t, "y": [0] * len(zeros_t), "marker": {"color": "#e11d48", "size": 9}},
                    ],
                    "layout": {"title": "Riemann Zeta Magnitude on Critical Line Re(s) = 1/2", "xaxis": {"title": "Imaginary part t"}, "yaxis": {"title": "|ζ(1/2 + it)|"}},
                },
            ],
        }

    m_s = re.match(r"^(?:riemann\s+zeta|raymon\s+zeta|riemann\s+series|raymon\s+series|zeta)\s+(?:s\s*=?\s*)?([\d.]+)$", ql)
    if m_s:
        s_val = float(m_s.group(1))
        if s_val == 1.0:
            return {
                "domain": "Complex Analysis — Riemann Zeta",
                "accent": "math",
                "input_interpretation": "Riemann Zeta at pole s = 1 (Harmonic Series)",
                "input_latex": "\\zeta(1) = \\sum_{n=1}^{\\infty} \\frac{1}{n} = \\infty",
                "pods": [{"id": "result", "title": "Harmonic Series Divergence", "type": "result", "primary": "Diverges to +∞ (Simple pole at s = 1)", "subtitle": "Partial sums H_N grow asymptotically as ln(N) + γ."}],
            }
        mpmath.mp.dps = 40
        z_exact = mpmath.zeta(s_val)
        ns = list(range(1, 31))
        partial = []
        acc = 0.0
        for n in ns:
            acc += n ** (-s_val)
            partial.append(round(acc, 6))
        sym_text = "π²/6" if s_val == 2 else ("π⁴/90" if s_val == 4 else f"ζ({s_val:g})")
        return {
            "domain": "Complex Analysis — Riemann Zeta",
            "accent": "math",
            "input_interpretation": f"Riemann Zeta series ζ({s_val:g}) = ∑ 1/n^{s_val:g}",
            "input_latex": f"\\zeta({s_val:g}) = \\sum_{{n=1}}^{{\\infty}} \\frac{{1}}{{n^{{{s_val:g}}}}} \\approx {str(z_exact)[:16]}",
            "pods": [
                {
                    "id": "result",
                    "title": f"Riemann Zeta ζ({s_val:g})",
                    "type": "result",
                    "primary": f"{sym_text} ≈ {str(z_exact)[:22]}",
                    "precision_value": str(z_exact),
                    "subtitle": f"Convergent Dirichlet series for Re(s) > 1 • 30th partial sum = {partial[-1]:.6f}",
                },
                {
                    "id": "plot",
                    "title": "Partial Sum Convergence S_N → ζ(s)",
                    "type": "plotly",
                    "plot_kind": "2d",
                    "data": [
                        {"type": "scatter", "mode": "lines+markers", "name": f"Partial Sum S_N", "x": ns, "y": partial, "line": {"color": "#7c3aed", "width": 2.4}},
                        {"type": "scatter", "mode": "lines", "name": f"Exact ζ({s_val:g})", "x": [1, 30], "y": [float(z_exact), float(z_exact)], "line": {"color": "#059669", "dash": "dash", "width": 2}},
                    ],
                    "layout": {"title": f"Convergence of ∑ n^(-{s_val:g})", "xaxis": {"title": "N terms"}, "yaxis": {"title": "Partial Sum"}},
                },
            ],
        }
    return None


def _handle_time_series(query: str) -> Optional[Dict[str, Any]]:
    ql = query.strip().lower()
    ts = np.arange(0, 48, dtype=float)
    if ql in ("time series", "time series demo", "fft time series"):
        vals = 20.0 + 0.45 * ts + 4.5 * np.sin(2 * np.pi * ts / 12.0) + 1.5 * np.cos(2 * np.pi * ts / 6.0)
        return _build_time_series_response(vals.round(3).tolist(), label="Synthetic Seasonal + Trend Series (N=48)")

    if ql in ("time series temperature", "temperature time series"):
        vals = 16.0 + 9.5 * np.sin(2 * np.pi * ts / 12.0 - 1.2) + 0.08 * ts + 1.1 * np.cos(2 * np.pi * ts / 6.0)
        return _build_time_series_response(vals.round(3).tolist(), label="Monthly Temperature Cycle (°C, Period 12, N=48)")

    if ql in ("time series stock", "stock time series", "time series growth"):
        vals = 100.0 * np.exp(0.022 * ts) + 5.5 * np.sin(2 * np.pi * ts / 8.0) - 2.2 * np.cos(2 * np.pi * ts / 4.0)
        return _build_time_series_response(vals.round(3).tolist(), label="Compounding Growth + Cyclical Oscillation (N=48)")

    if ql in ("time series exponential decay", "time series damped"):
        vals = 50.0 * np.exp(-0.08 * ts) * np.cos(2 * np.pi * ts / 10.0) + 12.0 * np.exp(-0.03 * ts)
        return _build_time_series_response(vals.round(3).tolist(), label="Damped Transient Exponential Decay (N=48)")

    if ql in ("time series co2", "time series mauna loa", "scrape time series co2"):
        # Reference Keeling-curve atmospheric CO2 trajectory (ppm, monthly 4-year cycle sample)
        vals = 408.0 + 0.21 * ts + 2.85 * np.sin(2 * np.pi * ts / 12.0 + 0.6)
        return _build_time_series_response(vals.round(2).tolist(), label="Atmospheric CO₂ Keeling Curve Benchmark (ppm, N=48 months)")

    if ql in ("time series solar", "time series sunspots", "scrape time series solar"):
        ts_yr = np.arange(0, 44, dtype=float)
        vals = 65.0 + 58.0 * np.sin(2 * np.pi * ts_yr / 11.0 - 0.5) + 12.0 * np.cos(2 * np.pi * ts_yr / 5.5)
        vals = np.maximum(2.0, vals)
        return _build_time_series_response(vals.round(1).tolist(), label="Solar Sunspot 11-Year Schwabe Cycle (N=44 years)")

    if ql in ("time series web traffic", "time series requests", "scrape time series web"):
        vals = 140.0 + 1.8 * ts + 42.0 * np.sin(2 * np.pi * ts / 24.0 - 1.4) + 18.0 * np.sin(2 * np.pi * ts / 12.0)
        return _build_time_series_response(vals.round(1).tolist(), label="Hourly HTTP Traffic Telemetry Benchmark (req/s, N=48)")

    m = re.match(r"^(?:scrape\s+(?:time\s+series|table|numbers|data)|time\s+series|timeseries|forecast|moving\s+average|autocorrelation|acf)\s+(?:of\s+|from\s+)?(.+)$", ql, flags=re.DOTALL)
    if not m:
        return None
    stripped_html = re.sub(r"<[^>]+>", " ", m.group(1))
    nums = [float(v) for v in re.findall(r"[-+]?\d*\.?\d+", stripped_html)]
    if len(nums) < 4:
        return None
    is_scrape = ql.startswith("scrape") or "<" in m.group(1)
    src_lbl = f"Scraped HTML/CSV Data Series (N={len(nums)} points)" if is_scrape else f"Observed Time Series (N={len(nums)})"
    return _build_time_series_response(nums, label=src_lbl)


def _build_time_series_response(vals: List[float], label: str) -> Dict[str, Any]:
    y = np.array(vals, dtype=float)
    n = len(y)
    t = np.arange(n, dtype=float)
    reg = sp_stats.linregress(t, y)
    trend = reg.slope * t + reg.intercept

    # 3-point Simple Moving Average & Exponential Moving Average (alpha = 0.35)
    win = min(4, max(2, n // 4))
    sma = [round(float(np.mean(y[max(0, i - win + 1) : i + 1])), 4) for i in range(n)]
    ema = [float(y[0])]
    alpha = 0.35
    for i in range(1, n):
        ema.append(alpha * y[i] + (1 - alpha) * ema[-1])

    # Next 3-step trend + seasonal-residual forecast
    future_t = np.arange(n, n + 4, dtype=float)
    forecast = (reg.slope * future_t + reg.intercept).round(3).tolist()

    # FFT Spectrum (detrended)
    detrended = y - trend
    freqs = np.fft.rfftfreq(n, d=1.0)
    amps = (2.0 / n) * np.abs(np.fft.rfft(detrended))
    dom_idx = int(np.argmax(amps[1:])) + 1 if len(amps) > 1 else 0
    dom_period = (1.0 / freqs[dom_idx]) if dom_idx > 0 and freqs[dom_idx] > 0 else float("inf")

    # Autocorrelation Function (Lag 1 .. min(12, n//2))
    centered = y - np.mean(y)
    denom = float(np.sum(centered ** 2)) or 1.0
    max_lag = min(12, max(2, n // 2))
    lags = list(range(1, max_lag + 1))
    acf_vals = [round(float(np.sum(centered[:-k] * centered[k:]) / denom), 4) for k in lags]

    steps = [
        f"Fit linear OLS trend y_trend(t) = {reg.slope:.4f}t + {reg.intercept:.4f} (R² = {reg.rvalue**2:.4f}).",
        f"Compute {win}-period Simple Moving Average (SMA) and Exponential Moving Average (α = 0.35).",
        f"Perform Fast Fourier Transform (FFT) on detrended residuals → dominant cycle period ≈ {dom_period:.2f} steps." if math.isfinite(dom_period) else "Perform FFT on detrended residuals.",
        f"Compute sample autocorrelation r_1 = {acf_vals[0]:+.4f} across lags 1..{max_lag}.",
        f"Project 4-step linear forecast: {forecast}.",
    ]

    return {
        "domain": "Time Series & Signal Analysis",
        "accent": "math",
        "input_interpretation": label,
        "input_latex": f"\\hat{{y}}_t = {reg.slope:.4f}t + {reg.intercept:.4f},\\quad r_k = \\frac{{\\sum (y_t - \\bar{{y}})(y_{{t+k}} - \\bar{{y}})}}{{\\sum (y_t - \\bar{{y}})^2}}",
        "pods": [
            {
                "id": "result",
                "title": "Time Series Trend, ACF & Forecast",
                "type": "result",
                "primary": f"Slope {reg.slope:+.4f}/step • Lag-1 ACF {acf_vals[0]:+.3f} • Next: {forecast[0]}",
                "subtitle": f"Mean = {np.mean(y):.4g} • Std Dev = {np.std(y, ddof=1):.4g} • Trend R² = {reg.rvalue**2:.4f}" + (f" • Dominant period ≈ {dom_period:.2f}" if math.isfinite(dom_period) else ""),
            },
            {"id": "steps", "title": "Decomposition & Spectral Steps", "type": "steps", "steps": steps},
            {
                "id": "plot",
                "title": "Time Series, Trend, EMA & 4-Step Forecast",
                "type": "plotly",
                "plot_kind": "2d",
                "data": [
                    {"type": "scatter", "mode": "lines+markers", "name": "Observed y(t)", "x": t.tolist(), "y": vals, "line": {"color": "#0f172a", "width": 2.2}},
                    {"type": "scatter", "mode": "lines", "name": "EMA (α=0.35)", "x": t.tolist(), "y": [round(v, 4) for v in ema], "line": {"color": "#0891b2", "width": 2}},
                    {"type": "scatter", "mode": "lines", "name": "OLS Trend", "x": t.tolist(), "y": trend.round(4).tolist(), "line": {"color": "#7c3aed", "dash": "dash", "width": 2}},
                    {"type": "scatter", "mode": "lines+markers", "name": "Forecast", "x": future_t.tolist(), "y": forecast, "line": {"color": "#e11d48", "dash": "dot", "width": 2.5}},
                ],
                "layout": {"title": "Time Series Decomposition & Forecast", "xaxis": {"title": "Time Index t"}, "yaxis": {"title": "Value"}},
            },
            {
                "id": "fft_plot",
                "title": "FFT Frequency Amplitude Spectrum",
                "type": "plotly",
                "plot_kind": "bar",
                "data": [
                    {"type": "bar", "name": "Amplitude", "x": freqs[1:].round(4).tolist(), "y": amps[1:].round(4).tolist(), "marker": {"color": "#059669"}},
                ],
                "layout": {"title": "Detrended Spectral Harmonics", "xaxis": {"title": "Frequency (cycles/step)"}, "yaxis": {"title": "Amplitude"}},
            },
            {
                "id": "acf_plot",
                "title": "Autocorrelation Function (ACF by Lag k)",
                "type": "plotly",
                "plot_kind": "bar",
                "data": [
                    {"type": "bar", "name": "ACF r_k", "x": lags, "y": acf_vals, "marker": {"color": "#7c3aed"}},
                ],
                "layout": {"title": "Sample Autocorrelation r_k", "xaxis": {"title": "Lag k"}, "yaxis": {"title": "Correlation", "range": [-1.05, 1.05]}},
            },
        ],
    }


def _handle_fourier_series(query: str) -> Optional[Dict[str, Any]]:
    ql = query.strip().lower()
    m = re.match(r"^fourier(?:\s+series)?\s+(square|sawtooth|triangle)(?:\s+wave)?(?:\s+n\s*=?\s*(\d+))?$", ql)
    if not m:
        return None
    kind = m.group(1)
    n_harm = min(35, max(1, int(m.group(2)))) if m.group(2) else 7
    xs = np.linspace(-np.pi, np.pi, 500)
    ys = np.zeros_like(xs)

    if kind == "square":
        for k in range(1, 2 * n_harm, 2):
            ys += (4.0 / (np.pi * k)) * np.sin(k * xs)
        latex = f"f(x) \\approx \\frac{{4}}{{\\pi}} \\sum_{{k=1,\\,3,\\,5}}^{{{2*n_harm-1}}} \\frac{{\\sin(kx)}}{{k}}"
        exact = np.where(xs >= 0, 1.0, -1.0)
    elif kind == "sawtooth":
        for k in range(1, n_harm + 1):
            ys += (2.0 * ((-1) ** (k + 1)) / (np.pi * k)) * np.sin(k * xs)
        latex = f"f(x) \\approx \\frac{{2}}{{\\pi}} \\sum_{{k=1}}^{{{n_harm}}} \\frac{{(-1)^{{k+1}}}}{{k}} \\sin(kx)"
        exact = xs / np.pi
    else:
        for k in range(1, 2 * n_harm, 2):
            sign = (-1) ** ((k - 1) // 2)
            ys += (8.0 / (np.pi ** 2)) * (sign / (k ** 2)) * np.sin(k * xs)
        latex = f"f(x) \\approx \\frac{{8}}{{\\pi^2}} \\sum_{{k=1,\\,3,\\,5}}^{{{2*n_harm-1}}} \\frac{{(-1)^{{(k-1)/2}}}}{{k^2}} \\sin(kx)"
        exact = 1.0 - 2.0 * np.abs(np.abs(xs) - np.pi / 2) / np.pi

    return {
        "domain": "Fourier & Harmonic Analysis",
        "accent": "math",
        "input_interpretation": f"{n_harm}-harmonic Fourier series synthesis of {kind} wave",
        "input_latex": latex,
        "pods": [
            {
                "id": "result",
                "title": f"Fourier Expansion ({kind.title()} Wave, {n_harm} Harmonics)",
                "type": "result",
                "primary": f"Converges via trigonometric orthogonal basis on [−π, π]",
                "latex": latex,
                "subtitle": "Demonstrates Gibbs phenomenon overshoot (~9%) near jump discontinuities." if kind != "triangle" else "Continuous piecewise-linear wave with rapid 1/k² harmonic decay.",
            },
            {
                "id": "plot",
                "title": "Fourier Partial Sum vs Ideal Waveform",
                "type": "plotly",
                "plot_kind": "2d",
                "data": [
                    {"type": "scatter", "mode": "lines", "name": "Ideal Wave", "x": xs.round(4).tolist(), "y": exact.round(4).tolist(), "line": {"color": "#94a3b8", "dash": "dash", "width": 2}},
                    {"type": "scatter", "mode": "lines", "name": f"Fourier ({n_harm} harmonics)", "x": xs.round(4).tolist(), "y": ys.round(5).tolist(), "line": {"color": "#7c3aed", "width": 2.6}},
                ],
                "layout": {"title": f"Fourier Synthesis: {kind.title()} Wave", "xaxis": {"title": "x (radians)"}, "yaxis": {"title": "f(x)"}},
            },
        ],
    }


def _handle_quantum_and_laplace(query: str) -> Optional[Dict[str, Any]]:
    ql = query.strip().lower()

    # Quantum Particle in an Infinite Square Well: "quantum well n=3"
    m_qw = re.match(r"^(?:quantum\s+well|particle\s+in\s+a\s+box|schrodinger)\s*(?:n\s*=?\s*(\d+))?$", ql)
    if m_qw:
        n_lvl = min(10, max(1, int(m_qw.group(1)))) if m_qw.group(1) else 3
        xs = np.linspace(0, 1, 300)
        psi = np.sqrt(2.0) * np.sin(n_lvl * np.pi * xs)
        prob = psi ** 2
        return {
            "domain": "Quantum Mechanics — Schrödinger Equation",
            "accent": "science",
            "input_interpretation": f"1D Infinite Potential Well stationary state n = {n_lvl}",
            "input_latex": f"\\psi_{{{n_lvl}}}(x) = \\sqrt{{\\frac{{2}}{{L}}}}\\sin\\!\\left(\\frac{{{n_lvl}\\pi x}}{{L}}\\right),\\quad E_{{{n_lvl}}} = {n_lvl**2}\\,E_1",
            "pods": [
                {
                    "id": "result",
                    "title": f"Quantum Eigenstate n = {n_lvl}",
                    "type": "result",
                    "primary": f"Energy E_{n_lvl} = {n_lvl**2} E₁ • Nodes = {n_lvl - 1}",
                    "latex": f"\\psi_{{{n_lvl}}}(x) = \\sqrt{{2}}\\sin({n_lvl}\\pi x),\\quad |\\psi_{{{n_lvl}}}(x)|^2 = 2\\sin^2({n_lvl}\\pi x)",
                    "subtitle": f"Quantized energy scales as n² = {n_lvl**2}; probability density integrates to 1 over [0, L].",
                },
                {
                    "id": "plot",
                    "title": "Wavefunction ψ_n(x) & Probability Density |ψ_n(x)|²",
                    "type": "plotly",
                    "plot_kind": "2d",
                    "data": [
                        {"type": "scatter", "mode": "lines", "name": f"ψ_{n_lvl}(x)", "x": xs.round(4).tolist(), "y": psi.round(4).tolist(), "line": {"color": "#059669", "width": 2.4}},
                        {"type": "scatter", "mode": "lines", "name": f"|ψ_{n_lvl}(x)|²", "x": xs.round(4).tolist(), "y": prob.round(4).tolist(), "fill": "tozeroy", "fillcolor": "rgba(124, 58, 237, 0.16)", "line": {"color": "#7c3aed", "width": 2.5}},
                    ],
                    "layout": {"title": f"Quantum Box State n = {n_lvl}", "xaxis": {"title": "Normalized Position x / L"}, "yaxis": {"title": "Amplitude / Density"}},
                },
            ],
        }

    # Laplace Transform: "laplace t^2 * exp(-3*t)"
    m_lap = re.match(r"^(?:laplace(?:\s+transform)?)\s+(?:of\s+)?(.+)$", ql)
    if m_lap:
        try:
            t = sp.Symbol("t", positive=True)
            s = sp.Symbol("s")
            expr = safe_parse(m_lap.group(1), {"t": t})
            F_s, _, _ = sp.laplace_transform(expr, t, s)
            F_s = sp.simplify(F_s)
            return {
                "domain": "Integral Transforms — Laplace",
                "accent": "math",
                "input_interpretation": f"Laplace transform L{{{expr}}}",
                "input_latex": f"\\mathcal{{L}}\\{{{sp.latex(expr)}\\}}(s) = {sp.latex(F_s)}",
                "pods": [
                    {
                        "id": "result",
                        "title": "Laplace Transform F(s)",
                        "type": "result",
                        "primary": f"F(s) = {F_s}",
                        "latex": f"F(s) = \\int_0^\\infty e^{{-st}}\\left({sp.latex(expr)}\\right)dt = {sp.latex(F_s)}",
                    }
                ],
            }
        except Exception:
            pass

    # RLC Resonance & Bode Plot: "bode rlc R=100 L=1 C=15e-6" or "rlc R=100 L=1 C=15e-6"
    m_rlc = re.match(r"^(?:bode\s+rlc|rlc(?:\s+resonance)?)\s+r\s*=?\s*([\d.eE+-]+)\s+l\s*=?\s*([\d.eE+-]+)\s+c\s*=?\s*([\d.eE+-]+)$", ql)
    if m_rlc:
        R, L, C = float(m_rlc.group(1)), float(m_rlc.group(2)), float(m_rlc.group(3))
        f0 = 1.0 / (2.0 * math.pi * math.sqrt(L * C))
        q_fac = (1.0 / R) * math.sqrt(L / C)
        bw = f0 / q_fac if q_fac > 0 else 0.0
        freqs = np.logspace(max(-1, math.log10(f0) - 1.6), math.log10(f0) + 1.6, 260)
        w = 2.0 * np.pi * freqs
        z_mag = np.sqrt(R ** 2 + (w * L - 1.0 / (w * C)) ** 2)
        gain_db = 20.0 * np.log10(R / z_mag)
        return {
            "domain": "Electronics & Physics — RLC Resonance",
            "accent": "science",
            "input_interpretation": f"Series RLC Circuit Analysis (R = {R:g} Ω, L = {L:g} H, C = {C:g} F)",
            "input_latex": f"f_0 = \\frac{{1}}{{2\\pi\\sqrt{{LC}}}} = {f0:.3f}\\,\\text{{Hz}},\\quad Q = {q_fac:.3f}",
            "pods": [
                {
                    "id": "result",
                    "title": "Resonant Frequency & Quality Factor",
                    "type": "result",
                    "primary": f"f₀ = {f0:.3f} Hz • Q = {q_fac:.3f} • Bandwidth = {bw:.3f} Hz",
                    "latex": f"f_0 = {f0:.3f}\\,\\text{{Hz}},\\quad Q = \\frac{{1}}{{R}}\\sqrt{{\\frac{{L}}{{C}}}} = {q_fac:.3f}",
                    "subtitle": f"Minimum impedance at resonance Z(f₀) = R = {R:g} Ω",
                },
                {
                    "id": "plot",
                    "title": "Bode Magnitude Response (dB)",
                    "type": "plotly",
                    "plot_kind": "2d",
                    "data": [{"type": "scatter", "mode": "lines", "name": "|H(f)| dB", "x": freqs.round(3).tolist(), "y": gain_db.round(3).tolist(), "line": {"color": "#059669", "width": 2.5}}],
                    "layout": {"title": f"Series RLC Band-Pass Bode Plot (f₀ = {f0:.2f} Hz)", "xaxis": {"type": "log", "title": "Frequency (Hz)"}, "yaxis": {"title": "Magnitude (dB)"}},
                },
            ],
        }

    # Carnot Thermodynamic Engine: "carnot Tc=300 Th=600"
    m_car = re.match(r"^carnot(?:\s+efficiency)?\s+(?:t_?c\s*=?\s*([\d.]+))\s+(?:t_?h\s*=?\s*([\d.]+))$", ql)
    if m_car:
        tc, th = float(m_car.group(1)), float(m_car.group(2))
        if th > tc > 0:
            eta = 1.0 - tc / th
            cop_ref = tc / (th - tc)
            ths = np.linspace(tc + 20, tc + 900, 120)
            etas = (1.0 - tc / ths) * 100.0
            return {
                "domain": "Thermodynamics — Carnot Cycle",
                "accent": "science",
                "input_interpretation": f"Ideal Carnot heat engine between T_c = {tc:g} K and T_h = {th:g} K",
                "input_latex": f"\\eta_{{\\text{{Carnot}}}} = 1 - \\frac{{T_c}}{{T_h}} = 1 - \\frac{{{tc:g}}}{{{th:g}}} = {eta*100:.2f}\\%",
                "pods": [
                    {"id": "result", "title": "Maximum Thermodynamic Efficiency", "type": "result", "primary": f"η = {eta*100:.2f}% • Refrigerator COP = {cop_ref:.2f}", "latex": f"\\eta = {eta:.4f} \\;({eta*100:.2f}\\%)"},
                    {"id": "plot", "title": f"Carnot Efficiency vs Hot Reservoir T_h (T_c={tc:g} K)", "type": "plotly", "plot_kind": "2d", "data": [{"type": "scatter", "mode": "lines", "name": "η (%)", "x": ths.round(1).tolist(), "y": etas.round(2).tolist(), "line": {"color": "#e11d48", "width": 2.5}}], "layout": {"title": "Second Law Carnot Limit", "xaxis": {"title": "Hot Reservoir T_h (K)"}, "yaxis": {"title": "Efficiency (%)"}}},
                ],
            }

    # Planetary Escape Velocity: "escape velocity Earth"
    m_esc = re.match(r"^escape\s+velocity\s+(?:of\s+)?(mercury|venus|earth|moon|mars|jupiter|saturn|sun)$", ql)
    if m_esc:
        bodies = {
            "mercury": (3.301e23, 2.4397e6),
            "venus": (4.867e24, 6.0518e6),
            "earth": (5.972e24, 6.371e6),
            "moon": (7.342e22, 1.7374e6),
            "mars": (6.417e23, 3.3895e6),
            "jupiter": (1.898e27, 6.9911e7),
            "saturn": (5.683e26, 5.8232e7),
            "sun": (1.989e30, 6.9634e8),
        }
        G = 6.67430e-11
        target = m_esc.group(1)
        m_val, r_val = bodies[target]
        ve = math.sqrt(2.0 * G * m_val / r_val)
        ve_all = {k.title(): round(math.sqrt(2.0 * G * mv / rv) / 1000.0, 2) for k, (mv, rv) in bodies.items() if k != "sun"}
        return {
            "domain": "Astrophysics & Orbital Mechanics — Escape Velocity",
            "accent": "science",
            "input_interpretation": f"Escape velocity of {target.title()} (M = {m_val:.3e} kg, R = {r_val/1000:.0f} km)",
            "input_latex": f"v_e = \\sqrt{{\\frac{{2GM}}{{R}}}} = {ve/1000:.3f}\\,\\mathrm{{km/s}}",
            "pods": [
                {"id": "result", "title": f"{target.title()} Escape Velocity", "type": "result", "primary": f"v_e = {ve/1000:.3f} km/s ({ve:,.0f} m/s • {ve*2.23694:,.0f} mph)", "latex": f"v_e = {ve/1000:.3f}\\,\\mathrm{{km/s}}"},
                {"id": "plot", "title": "Solar System Escape Velocity Comparison (km/s)", "type": "plotly", "plot_kind": "bar", "data": [{"type": "bar", "name": "v_e (km/s)", "x": list(ve_all.keys()), "y": list(ve_all.values()), "marker": {"color": "#059669"}}], "layout": {"title": "Planetary Escape Velocities", "xaxis": {"title": "Celestial Body"}, "yaxis": {"title": "v_e (km/s)"}}},
            ],
        }

    return None


def _split_top_level_pair(text: str) -> Optional[Tuple[str, str]]:
    depth = 0
    for idx, ch in enumerate(text):
        if ch == "(":
            depth += 1
        elif ch == ")":
            depth -= 1
        elif ch == "," and depth == 0:
            return text[:idx].strip(), text[idx + 1 :].strip()
    return None


def _handle_advanced_graphs(query: str) -> Optional[Dict[str, Any]]:
    ql = query.strip().lower()

    # 1. Slope / Direction Field: "slope field y' = x - y" or "direction field dy/dx = -x/y"
    m_sf = re.match(r"^(?:slope\s+field|direction\s+field)\s+(?:of\s+)?(?:y'|dy/dx|y_x)\s*=\s*(.+)$", ql)
    if m_sf:
        try:
            x_sym, y_sym = sp.Symbol("x", real=True), sp.Symbol("y", real=True)
            expr = safe_parse(m_sf.group(1), {"x": x_sym, "y": y_sym})
            fn = sp.lambdify((x_sym, y_sym), expr, modules=["numpy"])
            grid = np.linspace(-3.6, 3.6, 15)
            seg_x: List[Optional[float]] = []
            seg_y: List[Optional[float]] = []
            half = 0.18
            for xv in grid:
                for yv in grid:
                    try:
                        with np.errstate(all="ignore"):
                            slope = float(np.real(fn(xv, yv)))
                        if not math.isfinite(slope):
                            continue
                        ang = math.atan(slope)
                        dx = half * math.cos(ang)
                        dy = half * math.sin(ang)
                        seg_x.extend([round(float(xv - dx), 4), round(float(xv + dx), 4), None])
                        seg_y.extend([round(float(yv - dy), 4), round(float(yv + dy), 4), None])
                    except Exception:
                        pass

            # Sample RK4 integral trajectories starting at x0 = -3
            traces: List[Dict[str, Any]] = [
                {"type": "scatter", "mode": "lines", "name": "Slope Segments", "x": seg_x, "y": seg_y, "line": {"color": "#64748b", "width": 1.6}}
            ]
            for idx, y0 in enumerate([-2.2, 0.0, 2.2]):
                xs_traj = [-3.0]
                ys_traj = [y0]
                h = 0.08
                xc, yc = -3.0, y0
                for _ in range(75):
                    try:
                        with np.errstate(all="ignore"):
                            k1 = float(np.real(fn(xc, yc)))
                            k2 = float(np.real(fn(xc + h / 2, yc + h * k1 / 2)))
                            k3 = float(np.real(fn(xc + h / 2, yc + h * k2 / 2)))
                            k4 = float(np.real(fn(xc + h, yc + h * k3)))
                        yc_new = yc + (h / 6.0) * (k1 + 2 * k2 + 2 * k3 + k4)
                        xc_new = xc + h
                        if not math.isfinite(yc_new) or abs(yc_new) > 5.0:
                            break
                        xc, yc = xc_new, yc_new
                        xs_traj.append(round(xc, 4))
                        ys_traj.append(round(yc, 4))
                    except Exception:
                        break
                colors = ["#7c3aed", "#059669", "#0891b2"]
                if len(xs_traj) > 3:
                    traces.append({"type": "scatter", "mode": "lines", "name": f"Integral curve y(-3)={y0}", "x": xs_traj, "y": ys_traj, "line": {"color": colors[idx % 3], "width": 2.4}})

            return {
                "domain": "Differential Equations — Phase & Slope Fields",
                "accent": "math",
                "input_interpretation": f"Slope field and integral curves for dy/dx = {expr}",
                "input_latex": f"\\frac{{dy}}{{dx}} = {sp.latex(expr)}",
                "pods": [
                    {"id": "result", "title": "Direction Field & RK4 Trajectories", "type": "result", "primary": f"dy/dx = {expr}", "subtitle": "Short tangent segments show slope f(x, y) across [-3.6, 3.6]^2 with 4th-order Runge-Kutta integral solutions."},
                    {"id": "plot", "title": f"Slope Field: dy/dx = {expr}", "type": "plotly", "plot_kind": "2d", "data": traces, "layout": {"title": f"Slope Field: y' = {expr}", "xaxis": {"title": "x", "range": [-4, 4]}, "yaxis": {"title": "y", "range": [-4, 4]}}},
                ],
            }
        except Exception:
            pass

    # 2. 2D Vector Field: "vector field (-y, x)"
    m_vf = re.match(r"^vector\s+field\s*\((.+)\)$", ql)
    if m_vf:
        pair = _split_top_level_pair(m_vf.group(1))
        if pair:
            try:
                x_sym, y_sym = sp.Symbol("x", real=True), sp.Symbol("y", real=True)
                fx_e = safe_parse(pair[0], {"x": x_sym, "y": y_sym})
                fy_e = safe_parse(pair[1], {"x": x_sym, "y": y_sym})
                fx_fn = sp.lambdify((x_sym, y_sym), fx_e, modules=["numpy"])
                fy_fn = sp.lambdify((x_sym, y_sym), fy_e, modules=["numpy"])
                div_expr = sp.simplify(sp.diff(fx_e, x_sym) + sp.diff(fy_e, y_sym))
                curl_expr = sp.simplify(sp.diff(fy_e, x_sym) - sp.diff(fx_e, y_sym))
                grid = np.linspace(-3.5, 3.5, 11)
                shaft_x: List[Optional[float]] = []
                shaft_y: List[Optional[float]] = []
                tip_x: List[float] = []
                tip_y: List[float] = []
                for xv in grid:
                    for yv in grid:
                        try:
                            with np.errstate(all="ignore"):
                                vx = float(np.real(fx_fn(xv, yv)))
                                vy = float(np.real(fy_fn(xv, yv)))
                            mag = math.hypot(vx, vy)
                            if not math.isfinite(mag) or mag < 1e-9:
                                continue
                            scale = min(0.45, 0.25 + 0.05 * mag) / mag
                            ex = xv + vx * scale
                            ey = yv + vy * scale
                            shaft_x.extend([round(float(xv), 4), round(float(ex), 4), None])
                            shaft_y.extend([round(float(yv), 4), round(float(ey), 4), None])
                            tip_x.append(round(float(ex), 4))
                            tip_y.append(round(float(ey), 4))
                        except Exception:
                            pass
                return {
                    "domain": "Vector Calculus — 2D Vector Fields",
                    "accent": "math",
                    "input_interpretation": f"Vector field F(x, y) = ({fx_e}, {fy_e})",
                    "input_latex": f"\\mathbf{{F}}(x,y) = \\langle {sp.latex(fx_e)},\\, {sp.latex(fy_e)} \\rangle,\\quad \\nabla\\cdot\\mathbf{{F}} = {sp.latex(div_expr)},\\quad (\\nabla\\times\\mathbf{{F}})_z = {sp.latex(curl_expr)}",
                    "pods": [
                        {"id": "result", "title": "Divergence & Curl", "type": "result", "primary": f"div(F) = {div_expr} • curl_z(F) = {curl_expr}", "subtitle": "Arrow length indicates scaled vector magnitude across [-3.5, 3.5]^2."},
                        {"id": "plot", "title": "2D Vector Field Arrows", "type": "plotly", "plot_kind": "2d", "data": [
                            {"type": "scatter", "mode": "lines", "name": "Vector Shafts", "x": shaft_x, "y": shaft_y, "line": {"color": "#0891b2", "width": 2}},
                            {"type": "scatter", "mode": "markers", "name": "Arrow Tips", "x": tip_x, "y": tip_y, "marker": {"color": "#7c3aed", "size": 5}},
                        ], "layout": {"title": f"F(x, y) = ({fx_e}, {fy_e})", "xaxis": {"title": "x", "range": [-4, 4]}, "yaxis": {"title": "y", "range": [-4, 4]}}},
                    ],
                }
            except Exception:
                pass

    # 3. Contour / Heatmap Plot: "contour x^2 - y^2" or "heatmap sin(x)*cos(y)"
    m_ch = re.match(r"^(contour|heatmap)\s+(?:of\s+)?(.+)$", ql)
    if m_ch:
        try:
            kind = m_ch.group(1)
            x_sym, y_sym = sp.Symbol("x", real=True), sp.Symbol("y", real=True)
            expr = safe_parse(m_ch.group(2), {"x": x_sym, "y": y_sym})
            fn = sp.lambdify((x_sym, y_sym), expr, modules=["numpy"])
            xs = np.linspace(-4, 4, 45)
            ys = np.linspace(-4, 4, 45)
            X, Y = np.meshgrid(xs, ys)
            with np.errstate(all="ignore"):
                Z = np.nan_to_num(np.real(fn(X, Y)), nan=0.0, posinf=10.0, neginf=-10.0)
            grad_x = sp.diff(expr, x_sym)
            grad_y = sp.diff(expr, y_sym)
            trace: Dict[str, Any] = {
                "type": kind,
                "x": xs.round(3).tolist(),
                "y": ys.round(3).tolist(),
                "z": np.round(Z, 4).tolist(),
                "colorscale": "Viridis",
            }
            if kind == "contour":
                trace["contours"] = {"coloring": "heatmap", "showlabels": True}
            return {
                "domain": "Multivariable Calculus — Level Curves & Scalar Fields",
                "accent": "math",
                "input_interpretation": f"{kind.title()} plot of f(x, y) = {expr}",
                "input_latex": f"z = f(x,y) = {sp.latex(expr)},\\quad \\nabla f = \\langle {sp.latex(grad_x)},\\, {sp.latex(grad_y)} \\rangle",
                "pods": [
                    {"id": "result", "title": "Gradient Vector", "type": "result", "primary": f"∇f(x, y) = ({grad_x}, {grad_y})", "subtitle": f"Level sets f(x, y) = c sampled on [-4, 4] × [-4, 4]."},
                    {"id": "plot", "title": f"{kind.title()} Visualization", "type": "plotly", "plot_kind": "2d", "data": [trace], "layout": {"title": f"{kind.title()}: z = {expr}", "xaxis": {"title": "x"}, "yaxis": {"title": "y"}}},
                ],
            }
        except Exception:
            pass

    # 4. Parametric / Lissajous / 3D Helix
    m_lis = re.match(r"^lissajous\s+(\d+)\s*[:/x]\s*(\d+)$", ql)
    if m_lis:
        a, b = int(m_lis.group(1)), int(m_lis.group(2))
        t_arr = np.linspace(0, 2 * np.pi, 500)
        xs = np.sin(a * t_arr + np.pi / 2)
        ys = np.sin(b * t_arr)
        return {
            "domain": "Parametric Geometry & Harmonics — Lissajous",
            "accent": "math",
            "input_interpretation": f"Lissajous curve with frequency ratio {a}:{b}",
            "input_latex": f"x(t) = \\sin({a}t + \\tfrac{{\\pi}}{{2}}),\\quad y(t) = \\sin({b}t)",
            "pods": [
                {"id": "result", "title": f"Lissajous Curve ({a}:{b})", "type": "result", "primary": f"x(t) = cos({a}t), y(t) = sin({b}t)", "subtitle": "Harmonic phase portrait of orthogonal oscillators."},
                {"id": "plot", "title": f"Lissajous Figure ({a}:{b})", "type": "plotly", "plot_kind": "2d", "data": [{"type": "scatter", "mode": "lines", "name": f"{a}:{b}", "x": xs.round(4).tolist(), "y": ys.round(4).tolist(), "line": {"color": "#7c3aed", "width": 2.6}}], "layout": {"title": f"Lissajous {a}:{b}", "xaxis": {"title": "x(t)"}, "yaxis": {"title": "y(t)", "scaleanchor": "x"}}},
            ],
        }

    m_par = re.match(r"^parametric\s*\((.+)\)$", ql)
    if m_par:
        pair = _split_top_level_pair(m_par.group(1))
        if pair:
            try:
                t_sym = sp.Symbol("t", real=True)
                fx_e = safe_parse(pair[0], {"t": t_sym})
                fy_e = safe_parse(pair[1], {"t": t_sym})
                fx_fn = sp.lambdify(t_sym, fx_e, modules=["numpy"])
                fy_fn = sp.lambdify(t_sym, fy_e, modules=["numpy"])
                ts = np.linspace(0, 2 * np.pi, 450)
                with np.errstate(all="ignore"):
                    xs = np.real(fx_fn(ts))
                    ys = np.real(fy_fn(ts))
                return {
                    "domain": "Parametric Curves",
                    "accent": "math",
                    "input_interpretation": f"Parametric curve (x(t), y(t)) = ({fx_e}, {fy_e})",
                    "input_latex": f"x(t) = {sp.latex(fx_e)},\\quad y(t) = {sp.latex(fy_e)}",
                    "pods": [
                        {"id": "result", "title": "Parametric Velocity Vector", "type": "result", "primary": f"(dx/dt, dy/dt) = ({sp.diff(fx_e, t_sym)}, {sp.diff(fy_e, t_sym)})"},
                        {"id": "plot", "title": "2D Parametric Trajectory", "type": "plotly", "plot_kind": "2d", "data": [{"type": "scatter", "mode": "lines", "name": "r(t)", "x": np.nan_to_num(xs).round(4).tolist(), "y": np.nan_to_num(ys).round(4).tolist(), "line": {"color": "#059669", "width": 2.6}}], "layout": {"title": f"Parametric ({fx_e}, {fy_e})", "xaxis": {"title": "x(t)"}, "yaxis": {"title": "y(t)", "scaleanchor": "x"}}},
                    ],
                }
            except Exception:
                pass

    if ql in ("3d helix", "helix 3d", "plot3d helix"):
        ts = np.linspace(0, 6 * np.pi, 360)
        xs = np.cos(ts)
        ys = np.sin(ts)
        zs = ts / (2 * np.pi)
        return {
            "domain": "3D Parametric Space Curves",
            "accent": "math",
            "input_interpretation": "3D Circular Helix r(t) = (cos t, sin t, t / 2π)",
            "input_latex": "\\mathbf{r}(t) = \\langle \\cos t,\\, \\sin t,\\, \\tfrac{t}{2\\pi} \\rangle",
            "pods": [
                {"id": "result", "title": "Curvature & Torsion", "type": "result", "primary": "Unit tangent, constant curvature κ & constant torsion τ", "subtitle": "Three complete helical turns ascending in 3D space."},
                {"id": "plot", "title": "Interactive 3D Helix", "type": "plotly", "plot_kind": "3d", "data": [{"type": "scatter3d", "mode": "lines", "x": xs.round(4).tolist(), "y": ys.round(4).tolist(), "z": zs.round(4).tolist(), "line": {"color": "#7c3aed", "width": 5}}], "layout": {"title": "3D Parametric Helix"}},
            ],
        }

    # 5. Ramanujan 1/pi Series: "ramanujan pi 3"
    m_ram = re.match(r"^(?:ramanujan(?:\s+pi|\s+series)?)\s*(?:pi)?\s*(\d+)?$", ql)
    if m_ram:
        n_terms = min(5, max(1, int(m_ram.group(1)))) if m_ram.group(1) else 3
        mpmath.mp.dps = 50
        pref = (2 * mpmath.sqrt(2)) / mpmath.mpf(9801)
        s = mpmath.mpf(0)
        partial_errs = []
        for k in range(n_terms):
            num = mpmath.factorial(4 * k) * (1103 + 26390 * k)
            den = (mpmath.factorial(k) ** 4) * (mpmath.mpf(396) ** (4 * k))
            s += num / den
            pi_approx = 1 / (pref * s)
            err = float(abs(pi_approx - mpmath.pi))
            partial_errs.append(max(err, 1e-48))
        pi_est = 1 / (pref * s)
        return {
            "domain": "Number Theory & Infinite Series — Ramanujan",
            "accent": "math",
            "input_interpretation": f"Ramanujan's 1/π infinite series evaluated to N = {n_terms} terms",
            "input_latex": "\\frac{1}{\\pi} = \\frac{2\\sqrt{2}}{9801}\\sum_{k=0}^{\\infty} \\frac{(4k)!(1103 + 26390k)}{(k!)^4\\, 396^{4k}}",
            "pods": [
                {"id": "result", "title": f"Ramanujan Approximation ({n_terms} terms)", "type": "result", "primary": f"π ≈ {str(pi_est)[:32]}", "precision_value": str(pi_est), "subtitle": f"Each additional term adds ~8 correct decimal digits! Absolute error = {partial_errs[-1]:.3e}."},
                {"id": "plot", "title": "Log10 Convergence Error per Term", "type": "plotly", "plot_kind": "bar", "data": [{"type": "bar", "name": "log10|π_k - π|", "x": list(range(1, n_terms + 1)), "y": [round(math.log10(e), 2) for e in partial_errs], "marker": {"color": "#7c3aed"}}], "layout": {"title": "Exponential Digit Convergence (~8 digits/term)", "xaxis": {"title": "Terms k"}, "yaxis": {"title": "log10 Error"}}},
            ],
        }

    return None


def try_advanced_math_query(query: str) -> Optional[Dict[str, Any]]:
    for fn in (
        _handle_riemann_sum,
        _handle_riemann_zeta,
        _handle_time_series,
        _handle_fourier_series,
        _handle_quantum_and_laplace,
        _handle_advanced_graphs,
    ):
        res = fn(query)
        if res is not None:
            return res
    return None
