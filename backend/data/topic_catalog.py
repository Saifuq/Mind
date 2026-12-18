"""Comprehensive Wolfram|Alpha-style Topic & Sub-Section Catalog for Mind (Math, Science & Tech, Society, Everyday)."""

from typing import Any, Dict, List


TOPIC_DETAILS: Dict[str, Dict[str, Any]] = {
    # =========================================================================
    # MATHEMATICS
    # =========================================================================
    "step-by-step": {
        "id": "step-by-step",
        "pillar_id": "mathematics",
        "pillar_title": "Mathematics",
        "title": "Step-by-Step Solutions",
        "accent": "math",
        "color": "#7c3aed",
        "description": "Walk through complete intermediate reasoning for equations, derivatives, integrals, limits, differential equations, matrices, and chemical reactions.",
        "sections": [
            {
                "title": "Algebra & Equations",
                "desc": "Step-by-step linear, quadratic, polynomial, and simultaneous equation solving.",
                "examples": [
                    {"label": "Quadratic equation", "query": "solve x^2 - 5x + 6 = 0"},
                    {"label": "Complex roots", "query": "solve x^2 + 2x + 5 = 0"},
                    {"label": "Cubic equation", "query": "solve x^3 - 6x^2 + 11x - 6 = 0"},
                    {"label": "Linear system", "query": "solve x + y = 10, x - y = 2"},
                ],
            },
            {
                "title": "Calculus — Derivatives & Integrals",
                "desc": "Chain rule, product rule, power rule, and Fundamental Theorem of Calculus steps.",
                "examples": [
                    {"label": "Product + chain rule", "query": "d/dx sin(x^2) * exp(x)"},
                    {"label": "Integration by parts", "query": "integrate x^2 * exp(-x)"},
                    {"label": "Definite integral area", "query": "integrate sin(x)^2 from 0 to pi"},
                    {"label": "L'Hopital / limit", "query": "limit sin(x)/x as x -> 0"},
                ],
            },
            {
                "title": "Differential Equations & Linear Algebra",
                "desc": "Characteristic equations, initial value problems, and Gauss-Jordan RREF steps.",
                "examples": [
                    {"label": "2nd order ODE", "query": "y'' - 3*y' + 2*y = 0, y(0)=1, y'(0)=0"},
                    {"label": "1st order linear ODE", "query": "y' + 2*y = exp(-x)"},
                    {"label": "Matrix RREF & inverse", "query": "rref [[1,2,3],[4,5,6]]"},
                    {"label": "Determinant & eigenvalues", "query": "eigenvalues [[4, 1], [2, 3]]"},
                ],
            },
            {
                "title": "Chemistry & Dimensional Analysis",
                "desc": "Nullspace stoichiometry balancing and step-by-step SI unit conversion chains.",
                "examples": [
                    {"label": "Redox stoichiometry", "query": "balance KMnO4 + HCl -> KCl + MnCl2 + Cl2 + H2O"},
                    {"label": "Molar mass breakdown", "query": "Fe2(SO4)3"},
                    {"label": "SI unit derivation", "query": "100 km to miles"},
                    {"label": "Great-circle geodesy", "query": "distance from Tokyo to New York"},
                ],
            },
        ],
    },
    "elementary-math": {
        "id": "elementary-math",
        "pillar_id": "mathematics",
        "pillar_title": "Mathematics",
        "title": "Elementary Math",
        "accent": "math",
        "color": "#7c3aed",
        "description": "Compute exact arithmetic, fractions, percentages, ratios, primes, divisors, number lines, modular arithmetic, base conversions, and foundational word problems.",
        "key_formulas": [
            {"title": "Fundamental Theorem of Arithmetic", "latex": r"n = p_1^{a_1} p_2^{a_2} \cdots p_k^{a_k}", "note": "Every integer n > 1 has a unique prime factorization."},
            {"title": "Euclidean GCD-LCM Identity", "latex": r"\gcd(a, b)\cdot \operatorname{lcm}(a, b) = |a\cdot b|", "note": "Links greatest common divisor to least common multiple."},
            {"title": "Modular Congruence", "latex": r"a \equiv b \pmod{m} \iff m \mid (a - b)", "note": "Basis for clock arithmetic and public-key cryptography."},
        ],
        "sections": [
            {
                "title": "Arithmetic",
                "desc": "Exact integer, rational, decimal, and root calculations.",
                "examples": [
                    {"label": "Add & multiply", "query": "125 + 375 * 4"},
                    {"label": "Integer powers", "query": "2^20"},
                    {"label": "Exact radical", "query": "sqrt(144) + cbrt(27)"},
                    {"label": "Rounding & absolute", "query": "abs(-42) + floor(7.8)"},
                ],
            },
            {
                "title": "Fractions",
                "desc": "Add, multiply, reduce, compare, and convert fractions to decimals.",
                "examples": [
                    {"label": "Add fractions", "query": "3/4 + 5/6"},
                    {"label": "Multiply fractions", "query": "(7/8) * (12/35)"},
                    {"label": "Reduce fraction", "query": "reduce 48/64"},
                    {"label": "Compare fractions", "query": "compare 5/7 and 7/10"},
                    {"label": "Decimal to fraction", "query": "convert 0.375 to fraction"},
                ],
            },
            {
                "title": "Percentages & Ratios",
                "desc": "Find percentages, percent change, and simplified ratios.",
                "examples": [
                    {"label": "Percent of a number", "query": "15% of 240"},
                    {"label": "What percent is X of Y", "query": "25 is what percent of 80"},
                    {"label": "Percent increase", "query": "percent change from 40 to 52"},
                    {"label": "Simplify ratio", "query": "ratio 24:36"},
                ],
            },
            {
                "title": "Factors, Primes & Divisibility",
                "desc": "Prime factorization, greatest common divisor, LCM, and divisor lists.",
                "examples": [
                    {"label": "Prime factorization", "query": "factorize 3600"},
                    {"label": "Primality test", "query": "is 104729 prime"},
                    {"label": "GCD & LCM", "query": "gcd(84, 120)"},
                    {"label": "All divisors", "query": "divisors of 2520"},
                    {"label": "Ramanujan taxicab", "query": "1729"},
                ],
            },
            {
                "title": "Number Lines & Inequalities",
                "desc": "Plot values and intervals directly on an interactive number line.",
                "examples": [
                    {"label": "Solve linear inequality", "query": "solve inequality 2x - 3 < 7"},
                    {"label": "Compound interval", "query": "number line x > -2 and x <= 5"},
                    {"label": "Quadratic inequality", "query": "solve inequality x^2 - 4 < 0"},
                ],
            },
            {
                "title": "Number Bases & Roman Numerals",
                "desc": "Convert between decimal, binary, octal, hexadecimal, and Roman numerals.",
                "examples": [
                    {"label": "Decimal to binary", "query": "42 in binary"},
                    {"label": "Decimal to hex", "query": "255 in hex"},
                    {"label": "Binary to decimal", "query": "101101 binary to decimal"},
                    {"label": "Roman numerals", "query": "roman 2026"},
                ],
            },
            {
                "title": "Modular Arithmetic",
                "desc": "Remainders, modular exponentiation, and linear congruences.",
                "examples": [
                    {"label": "Modulo remainder", "query": "17 mod 5"},
                    {"label": "Modular power", "query": "2^100 mod 7"},
                    {"label": "Modular inverse / solve", "query": "solve 3x = 2 mod 7"},
                ],
            },
            {
                "title": "Word Problems & Averages",
                "desc": "Rate-distance-time problems and quick numerical averages.",
                "examples": [
                    {"label": "Speed from distance & time", "query": "if a train travels 120 km in 1.5 hours, what is its speed"},
                    {"label": "Mean & summary stats", "query": "stats 84, 90, 78, 92, 86"},
                    {"label": "Combinatorics", "query": "10 choose 3"},
                ],
            },
        ],
    },
    "algebra": {
        "id": "algebra",
        "pillar_id": "mathematics",
        "pillar_title": "Mathematics",
        "title": "Algebra",
        "accent": "math",
        "color": "#7c3aed",
        "description": "Solve polynomial and transcendental equations, systems of equations, inequalities, factoring, expansion, partial fractions, and matrix algebra.",
        "key_formulas": [
            {"title": "Quadratic Formula", "latex": r"x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}", "note": "Real or complex roots governed by discriminant Δ = b² − 4ac."},
            {"title": "Binomial Theorem", "latex": r"(x + y)^n = \sum_{k=0}^{n} \binom{n}{k} x^{n-k} y^k", "note": "Expands any integer power using Pascal's coefficients."},
            {"title": "Eigenvalue Equation", "latex": r"\det(A - \lambda I) = 0,\quad A\mathbf{v} = \lambda\mathbf{v}", "note": "Principal scaling modes of a linear transformation."},
        ],
        "sections": [
            {
                "title": "Polynomial Equations",
                "desc": "Find exact real and complex roots with discriminant analysis and Argand plots.",
                "examples": [
                    {"label": "Quadratic equation", "query": "solve x^2 - 5x + 6 = 0"},
                    {"label": "Complex roots", "query": "solve x^2 + 4x + 13 = 0"},
                    {"label": "Cubic roots", "query": "solve x^3 - 6x^2 + 11x - 6 = 0"},
                    {"label": "Quartic equation", "query": "solve x^4 - 5x^2 + 4 = 0"},
                ],
            },
            {
                "title": "Systems of Equations",
                "desc": "Solve simultaneous linear and nonlinear systems.",
                "examples": [
                    {"label": "2x2 Linear system", "query": "solve x + y = 10, x - y = 2"},
                    {"label": "3x3 Linear system", "query": "solve 2x + y - z = 8, -3x - y + 2z = -11, -2x + y + 2z = -3"},
                    {"label": "Nonlinear system", "query": "solve x^2 + y^2 = 25, x - y = 1"},
                ],
            },
            {
                "title": "Factoring & Expanding",
                "desc": "Factor polynomials over rationals and expand binomial powers.",
                "examples": [
                    {"label": "Factor difference of powers", "query": "factor x^4 - 1"},
                    {"label": "Factor trinomial", "query": "factor 6x^2 + 11x - 10"},
                    {"label": "Binomial expansion", "query": "expand (x + 2)^5"},
                    {"label": "Partial fractions", "query": "apart 1/(x^2 - 1)"},
                ],
            },
            {
                "title": "Simplification & Identities",
                "desc": "Simplify rational, radical, and trigonometric expressions.",
                "examples": [
                    {"label": "Rational simplify", "query": "simplify (x^2 - 1)/(x - 1)"},
                    {"label": "Trig identity", "query": "simplify sin(x)^2 + cos(x)^2"},
                    {"label": "Logarithm properties", "query": "simplify log(exp(3*x))"},
                ],
            },
            {
                "title": "Inequalities",
                "desc": "Solve linear and polynomial inequalities with interval and number-line plots.",
                "examples": [
                    {"label": "Linear inequality", "query": "solve inequality 3x + 5 >= 14"},
                    {"label": "Quadratic inequality", "query": "solve inequality x^2 - 9 <= 0"},
                    {"label": "Compound inequality", "query": "number line x > -2 and x <= 5"},
                ],
            },
            {
                "title": "Linear Algebra & Matrices",
                "desc": "Determinants, inverses, RREF Gaussian elimination, and eigenvalues.",
                "examples": [
                    {"label": "3x3 Determinant", "query": "det [[1,2,3],[0,1,4],[5,6,0]]"},
                    {"label": "Matrix inverse", "query": "inverse [[4, 7], [2, 6]]"},
                    {"label": "Eigenvalues", "query": "eigenvalues [[2, 1], [1, 2]]"},
                    {"label": "Row reduction (RREF)", "query": "rref [[1,2,3],[4,5,6]]"},
                ],
            },
        ],
    },
    "plotting": {
        "id": "plotting",
        "pillar_id": "mathematics",
        "pillar_title": "Mathematics",
        "title": "Plotting & Graphics",
        "accent": "math",
        "color": "#7c3aed",
        "description": "Generate interactive 2D curves, multi-function overlays, contour & heatmap surfaces, vector & slope fields, parametric Lissajous figures, and rotatable 3D surfaces.",
        "key_formulas": [
            {"title": "Gradient & Level Contours", "latex": r"\nabla f(x, y) = \left\langle \frac{\partial f}{\partial x},\, \frac{\partial f}{\partial y} \right\rangle", "note": "Always orthogonal to contour curves f(x, y) = c."},
            {"title": "2D Divergence & Curl", "latex": r"\nabla\cdot\mathbf{F} = \partial_x F_x + \partial_y F_y,\quad (\nabla\times\mathbf{F})_z = \partial_x F_y - \partial_y F_x", "note": "Measures local outward flux density and rotational circulation."},
            {"title": "Polar Coordinate Transform", "latex": r"x = r(\theta)\cos\theta,\quad y = r(\theta)\sin\theta", "note": "Maps radial roses, cardioids, and spirals into Cartesian space."},
        ],
        "sections": [
            {
                "title": "2D Function Plots",
                "desc": "Pan, zoom, hover coordinates, and inspect roots and tangent lines.",
                "examples": [
                    {"label": "Compare trig waves", "query": "plot sin(x), cos(x)"},
                    {"label": "Polynomial curve", "query": "plot x^3 - 3x"},
                    {"label": "Damped oscillation", "query": "plot exp(-0.3*x)*cos(4*x)"},
                    {"label": "Sinc function", "query": "plot sin(x)/x"},
                ],
            },
            {
                "title": "Interactive Parameter Sliders",
                "desc": "Functions with parameters automatically expose real-time interactive sliders.",
                "examples": [
                    {"label": "Amplitude & frequency", "query": "plot a*sin(b*x)"},
                    {"label": "Parabola explorer", "query": "plot a*x^2 + b*x + c"},
                    {"label": "Exponential decay", "query": "plot a*exp(-b*x)"},
                ],
            },
            {
                "title": "3D Surface & Contour Plots",
                "desc": "Interactive WebGL 3D surfaces with Viridis contours and free rotation.",
                "examples": [
                    {"label": "Radial wave ripple", "query": "plot3d sin(sqrt(x^2 + y^2))"},
                    {"label": "Hyperbolic paraboloid", "query": "plot3d x^2 - y^2"},
                    {"label": "Egg-carton lattice", "query": "plot3d sin(x)*cos(y)"},
                    {"label": "Gaussian peak", "query": "plot3d exp(-(x^2 + y^2)/3)"},
                ],
            },
            {
                "title": "Polar Curves",
                "desc": "Plot classic rose curves, cardioids, and spirals in polar coordinates.",
                "examples": [
                    {"label": "Cardioid", "query": "polar 1 + cos(theta)"},
                    {"label": "4-petal rose", "query": "polar cos(2*theta)"},
                    {"label": "5-petal rose", "query": "polar sin(5*theta)"},
                    {"label": "Archimedean spiral", "query": "polar 0.5*theta"},
                ],
            },
            {
                "title": "Contours, Heatmaps, Fields & Parametric Plots",
                "desc": "Level-set contours, scalar heatmaps, ODE slope fields, vector fields, Lissajous figures, and 3D space curves.",
                "examples": [
                    {"label": "Contour plot x² − y²", "query": "contour x^2 - y^2"},
                    {"label": "Heatmap sin(x)·cos(y)", "query": "heatmap sin(x)*cos(y)"},
                    {"label": "Slope field y' = x − y", "query": "slope field y' = x - y"},
                    {"label": "2D Vector field (−y, x)", "query": "vector field (-y, x)"},
                    {"label": "Lissajous figure (3:2)", "query": "lissajous 3:2"},
                    {"label": "Parametric circle", "query": "parametric (cos(t), sin(t))"},
                    {"label": "3D Circular Helix", "query": "3d helix"},
                ],
            },
        ],
    },
    "calculus": {
        "id": "calculus",
        "pillar_id": "mathematics",
        "pillar_title": "Mathematics",
        "title": "Calculus & Analysis",
        "accent": "math",
        "color": "#7c3aed",
        "description": "Compute symbolic derivatives, partial derivatives, indefinite and definite integrals, limits, Taylor/Maclaurin series, Riemann sums, and infinite summations.",
        "key_formulas": [
            {"title": "Fundamental Theorem of Calculus", "latex": r"\begin{gathered}\int_a^b f(x)\,dx = F(b) - F(a) \\ \frac{d}{dx}\int_a^x f(t)\,dt = f(x)\end{gathered}", "note": "Unifies antidifferentiation with signed area accumulation."},
            {"title": "Taylor & Maclaurin Series", "latex": r"f(x) = \sum_{n=0}^{\infty} \frac{f^{(n)}(a)}{n!}(x - a)^n", "note": "Local polynomial approximation converging within the radius R."},
            {"title": "Fourier Series Expansion", "latex": r"\begin{gathered}f(x) = \frac{a_0}{2} + \sum_{k=1}^{\infty} \big(a_k \cos kx + b_k \sin kx\big)\end{gathered}", "note": "Decomposes periodic signals into orthogonal harmonic modes."},
        ],
        "sections": [
            {
                "title": "Derivatives & Partial Derivatives",
                "desc": "Differentiation with rule breakdowns, critical points, and tangent visualization.",
                "examples": [
                    {"label": "Product & chain rule", "query": "d/dx sin(x^2) * exp(x)"},
                    {"label": "Logarithmic product", "query": "d/dx x^3 * ln(x)"},
                    {"label": "Second derivative", "query": "second derivative of exp(-x^2)"},
                    {"label": "Partial derivative", "query": "partial derivative of x^2*y + sin(x*y) wrt x"},
                ],
            },
            {
                "title": "Indefinite & Definite Integrals",
                "desc": "Exact symbolic antiderivatives, shaded areas, and high-precision quadrature.",
                "examples": [
                    {"label": "Integration by parts", "query": "integrate x^2 * exp(-x)"},
                    {"label": "Trig definite integral", "query": "integrate sin(x)^2 from 0 to pi"},
                    {"label": "Gaussian improper integral", "query": "integrate exp(-x^2) from -oo to oo"},
                    {"label": "Rational integral", "query": "integrate 1/(1 + x^2) from 0 to 1"},
                ],
            },
            {
                "title": "Limits & Continuity",
                "desc": "Evaluate bilateral, one-sided, and infinite limits.",
                "examples": [
                    {"label": "Classic sinc limit", "query": "limit sin(x)/x as x -> 0"},
                    {"label": "Euler's constant limit", "query": "limit (1 + 1/n)^n as n -> oo"},
                    {"label": "Algebraic indeterminate", "query": "limit (x^2 - 4)/(x - 2) as x -> 2"},
                ],
            },
            {
                "title": "Taylor, Maclaurin & Infinite Sums",
                "desc": "Multi-order convergence overlays, closed-form summations, and Ramanujan's 1/π series.",
                "examples": [
                    {"label": "Maclaurin sin(x)", "query": "maclaurin sin(x) order 7"},
                    {"label": "Maclaurin cos(x)", "query": "maclaurin cos(x) order 8"},
                    {"label": "Maclaurin tan(x)", "query": "maclaurin tan(x) order 7"},
                    {"label": "Maclaurin exp(x)", "query": "maclaurin exp(x) order 6"},
                    {"label": "Maclaurin sinh(x)", "query": "maclaurin sinh(x) order 7"},
                    {"label": "Maclaurin cosh(x)", "query": "maclaurin cosh(x) order 6"},
                    {"label": "Maclaurin ln(1 + x)", "query": "maclaurin ln(1 + x) order 6"},
                    {"label": "Geometric 1/(1 - x)", "query": "maclaurin 1/(1 - x) order 7"},
                    {"label": "Gregory-Leibniz atan(x)", "query": "maclaurin atan(x) order 9"},
                    {"label": "Taylor sqrt(x) around 1", "query": "taylor sqrt(x) around 1 order 5"},
                    {"label": "Taylor ln(x) around 1", "query": "taylor ln(x) around 1 order 6"},
                    {"label": "Taylor 1/x around 2", "query": "taylor 1/x around 2 order 5"},
                    {"label": "Taylor cos(x) around pi/4", "query": "taylor cos(x) around pi/4 order 5"},
                    {"label": "Basel problem Σ 1/n²", "query": "sum 1/n^2 for n=1 to oo"},
                    {"label": "Ramanujan 1/π series", "query": "ramanujan pi 3"},
                ],
            },
            {
                "title": "Riemann Sums & Riemann Zeta Series",
                "desc": "Partitioned Riemann rectangles, error bounds, and critical-line ζ(1/2 + it) zeros.",
                "examples": [
                    {"label": "Midpoint Riemann sum", "query": "riemann sum x^2 from 0 to 3 n=8"},
                    {"label": "Left Riemann partition", "query": "riemann sum sin(x) from 0 to pi n=10 left"},
                    {"label": "Riemann Zeta ζ(2)", "query": "riemann zeta s=2"},
                    {"label": "Riemann Zeta critical line", "query": "riemann zeta critical line"},
                ],
            },
            {
                "title": "Fourier Series & Laplace Transforms",
                "desc": "Harmonic waveform synthesis (Gibbs phenomenon) and s-domain Laplace transforms.",
                "examples": [
                    {"label": "Fourier square wave", "query": "fourier square wave n=9"},
                    {"label": "Fourier sawtooth wave", "query": "fourier sawtooth wave n=7"},
                    {"label": "Laplace transform", "query": "laplace t^2 * exp(-3*t)"},
                ],
            },
        ],
    },
    "geometry": {
        "id": "geometry",
        "pillar_id": "mathematics",
        "pillar_title": "Mathematics",
        "title": "Geometry",
        "accent": "math",
        "color": "#7c3aed",
        "description": "Compute exact areas, perimeters, angles, circumradii, volumes, and surface areas for 2D polygons and 3D solids with geometric plots.",
        "sections": [
            {
                "title": "Triangles & Polygons",
                "desc": "Solve triangles using Heron's formula and law of cosines.",
                "examples": [
                    {"label": "3-4-5 right triangle", "query": "triangle 3, 4, 5"},
                    {"label": "5-12-13 right triangle", "query": "triangle 5, 12, 13"},
                    {"label": "General scalene triangle", "query": "triangle 6, 7, 9"},
                    {"label": "Pythagorean hypotenuse", "query": "pythagorean 8, 15"},
                ],
            },
            {
                "title": "Circles & Planar Curves",
                "desc": "Exact pi expressions for circumference, area, and coordinate equations.",
                "examples": [
                    {"label": "Circle radius 5", "query": "circle radius 5"},
                    {"label": "Unit circle", "query": "circle radius 1"},
                    {"label": "Cardioid polar", "query": "polar 1 + cos(theta)"},
                ],
            },
            {
                "title": "3D Solids & Volumes",
                "desc": "Spheres, cones, and cylinders with exact symbolic volume and surface area.",
                "examples": [
                    {"label": "Sphere radius 3", "query": "sphere radius 3"},
                    {"label": "Right circular cone", "query": "cone r=3 h=4"},
                    {"label": "Cylinder", "query": "cylinder r=5 h=10"},
                ],
            },
        ],
    },
    "diff-eq": {
        "id": "diff-eq",
        "pillar_id": "mathematics",
        "pillar_title": "Mathematics",
        "title": "Differential Equations",
        "accent": "math",
        "color": "#7c3aed",
        "description": "Solve first-order and higher-order ordinary differential equations and initial value problems with solution family visualizations and slope fields.",
        "key_formulas": [
            {"title": "First-Order Integrating Factor", "latex": r"y' + P(x)y = Q(x) \implies \mu(x) = e^{\int P(x)\,dx}", "note": "Transforms linear first-order ODE into exact product derivative."},
            {"title": "Second-Order Damped Harmonic ODE", "latex": r"y'' + 2\zeta\omega_0 y' + \omega_0^2 y = 0", "note": "Underdamped oscillations occur when ζ < 1 (complex conjugate roots)."},
        ],
        "sections": [
            {
                "title": "First-Order ODEs",
                "desc": "Separable and integrating-factor linear differential equations.",
                "examples": [
                    {"label": "Exponential growth/decay", "query": "y' = -2*y"},
                    {"label": "Integrating factor", "query": "y' + 2*y = exp(-x)"},
                    {"label": "Separable ODE", "query": "dy/dx = x*y"},
                ],
            },
            {
                "title": "Second-Order & Oscillations",
                "desc": "Harmonic oscillators and characteristic polynomial derivations.",
                "examples": [
                    {"label": "Simple harmonic oscillator", "query": "y'' + y = 0"},
                    {"label": "Damped oscillator", "query": "y'' + 2*y' + 5*y = 0"},
                    {"label": "Forced resonance", "query": "y'' + y = cos(2*x)"},
                ],
            },
            {
                "title": "Initial Value Problems (IVP)",
                "desc": "Supply boundary conditions y(0) and y'(0) for unique solutions.",
                "examples": [
                    {"label": "2nd-order IVP", "query": "y'' - 3*y' + 2*y = 0, y(0)=1, y'(0)=0"},
                    {"label": "Harmonic IVP", "query": "y'' + 4*y = 0, y(0)=2, y'(0)=0"},
                ],
            },
            {
                "title": "Slope & Direction Fields (Numerical RK4)",
                "desc": "Visualize phase trajectories and tangent slope arrows directly in the (x, y) plane.",
                "examples": [
                    {"label": "Slope field y' = x − y", "query": "slope field y' = x - y"},
                    {"label": "Circular trajectories y' = -x/y", "query": "slope field y' = -x/y"},
                    {"label": "Rotational field (-y, x)", "query": "vector field (-y, x)"},
                ],
            },
        ],
    },
    "statistics": {
        "id": "statistics",
        "pillar_id": "mathematics",
        "pillar_title": "Mathematics",
        "title": "Statistics",
        "accent": "math",
        "color": "#7c3aed",
        "description": "Analyze sample datasets, probability distributions (Normal, Binomial, Poisson), ordinary least-squares regression, and time series spectral/autocorrelation decompositions.",
        "key_formulas": [
            {"title": "Sample Autocorrelation r_k", "latex": r"r_k = \frac{\sum_{t=1}^{N-k}(y_t - \bar{y})(y_{t+k} - \bar{y})}{\sum_{t=1}^{N}(y_t - \bar{y})^2}", "note": "Quantifies periodicity and serial correlation at time lag k."},
            {"title": "Exponential Moving Average", "latex": r"\mathrm{EMA}_t = \alpha y_t + (1 - \alpha)\mathrm{EMA}_{t-1}", "note": "Low-pass temporal smoother emphasizing recent observations."},
        ],
        "sections": [
            {
                "title": "Descriptive Statistics",
                "desc": "Compute mean, median, variance, standard deviation, quartiles, skewness, and histograms.",
                "examples": [
                    {"label": "Dataset summary", "query": "stats 12, 15, 18, 22, 25, 29, 31"},
                    {"label": "Exam scores", "query": "stats 88, 92, 79, 95, 84, 91, 87"},
                ],
            },
            {
                "title": "Probability Distributions",
                "desc": "Interactive PDF, PMF, and CDF plots with exact moments.",
                "examples": [
                    {"label": "Standard Normal N(0,1)", "query": "normal distribution mean=0 sd=1"},
                    {"label": "IQ distribution N(100,15)", "query": "normal distribution mean=100 sd=15"},
                    {"label": "Binomial B(12, 0.4)", "query": "binomial n=12 p=0.4"},
                    {"label": "Poisson(lambda=4)", "query": "poisson lambda=4"},
                ],
            },
            {
                "title": "Regression & Fitting",
                "desc": "Ordinary least-squares linear fit, R-squared, Pearson r, and p-values.",
                "examples": [
                    {"label": "Linear regression fit", "query": "fit (1,2), (2,3.9), (3,6.1), (4,8.2)"},
                    {"label": "Experimental calibration", "query": "fit (0,1.1), (1,2.8), (2,5.2), (3,7.1), (4,9.0)"},
                ],
            },
            {
                "title": "Time Series, Web Scraping & Spectral Analysis",
                "desc": "Empirical benchmarks, scraped HTML table & CSV series extraction, EMA smoothing, FFT spectrum, and ACF lags.",
                "examples": [
                    {"label": "Mauna Loa CO₂ curve", "query": "time series co2"},
                    {"label": "11-Year Solar Sunspot cycle", "query": "time series solar"},
                    {"label": "Web server request traffic", "query": "time series web traffic"},
                    {"label": "Scrape HTML <td> table data", "query": "scrape time series <tr><td>21.4</td><td>24.8</td><td>29.1</td><td>27.5</td><td>32.0</td><td>36.4</td><td>34.8</td><td>39.5</td></tr>"},
                    {"label": "Seasonal + trend telemetry", "query": "time series demo"},
                    {"label": "Monthly temperature cycle", "query": "time series temperature"},
                    {"label": "Compounding growth + cycles", "query": "time series stock"},
                    {"label": "Damped exponential decay", "query": "time series exponential decay"},
                    {"label": "Observed custom sequence", "query": "time series 14, 18, 16, 21, 25, 23, 29, 34, 31, 38"},
                    {"label": "Autocorrelation (lag ACF)", "query": "autocorrelation 10, 14, 18, 14, 10, 14, 18, 14, 10"},
                ],
            },
            {
                "title": "Combinatorics & Counting",
                "desc": "Binomial coefficients, permutations, and factorials.",
                "examples": [
                    {"label": "Combinations C(n,k)", "query": "10 choose 3"},
                    {"label": "Permutations P(n,k)", "query": "P(10, 3)"},
                    {"label": "Factorial", "query": "20!"},
                ],
            },
        ],
    },
    "number-theory": {
        "id": "number-theory",
        "pillar_id": "mathematics",
        "pillar_title": "Mathematics",
        "title": "Number Theory",
        "accent": "math",
        "color": "#7c3aed",
        "description": "Explore prime numbers, integer factorization, Euler's totient, continued fractions, Fibonacci numbers, and Collatz hailstone dynamics.",
        "key_formulas": [
            {"title": "Prime Number Asymptote", "latex": r"\pi(x) \sim \frac{x}{\ln x}", "note": "Estimates the density of prime numbers up to threshold x."},
            {"title": "Binet's Fibonacci Formula", "latex": r"F_n = \frac{\varphi^n - (1 - \varphi)^n}{\sqrt{5}},\quad \varphi = \frac{1 + \sqrt{5}}{2}", "note": "Closed-form golden-ratio expression for exact Fibonacci integers."},
        ],
        "sections": [
            {
                "title": "Primes & Factorization",
                "desc": "Nth prime lookup, primality tests, and canonical prime decompositions.",
                "examples": [
                    {"label": "1000th prime", "query": "prime 1000"},
                    {"label": "Primality test", "query": "is 104729 prime"},
                    {"label": "Factorize integer", "query": "factorize 3600"},
                    {"label": "Taxicab 1729", "query": "1729"},
                ],
            },
            {
                "title": "Sequences & Dynamical Systems",
                "desc": "Fibonacci growth and Collatz 3n+1 orbits.",
                "examples": [
                    {"label": "25th Fibonacci number", "query": "fibonacci 25"},
                    {"label": "Collatz 27 trajectory", "query": "collatz 27"},
                    {"label": "Collatz 871 trajectory", "query": "collatz 871"},
                ],
            },
        ],
    },

    # =========================================================================
    # SCIENCE & TECHNOLOGY
    # =========================================================================
    "units": {
        "id": "units",
        "pillar_id": "science",
        "pillar_title": "Science & Technology",
        "title": "Units & Measures",
        "accent": "science",
        "color": "#059669",
        "description": "Perform SI-rooted dimensional conversions across length, mass, temperature, velocity, energy, power, pressure, digital storage, and cooking measures.",
        "sections": [
            {
                "title": "Length & Astronomical Distance",
                "desc": "Convert metric, imperial, nautical, and light-year distances.",
                "examples": [
                    {"label": "Kilometers to miles", "query": "100 km to miles"},
                    {"label": "Light-years to AU", "query": "1 light year to au"},
                    {"label": "Feet to meters", "query": "5280 feet to km"},
                    {"label": "Nanometers to angstroms", "query": "550 nm to angstrom"},
                ],
            },
            {
                "title": "Temperature & Thermodynamics",
                "desc": "Affine conversions across Celsius, Fahrenheit, Kelvin, and Rankine.",
                "examples": [
                    {"label": "Fahrenheit to Celsius", "query": "convert 72 F to C"},
                    {"label": "Absolute zero / Kelvin", "query": "0 C to K"},
                    {"label": "Oven temperature", "query": "convert 350 F to C"},
                ],
            },
            {
                "title": "Energy, Power, Force & Pressure",
                "desc": "Convert mechanical, electrical, and atomic energy scales.",
                "examples": [
                    {"label": "Electronvolts to Joules", "query": "5 eV in joules"},
                    {"label": "kWh to MJ", "query": "10 kwh to mj"},
                    {"label": "Atmospheres to PSI", "query": "1 atm to psi"},
                    {"label": "Kilowatts to horsepower", "query": "100 kw to hp"},
                ],
            },
            {
                "title": "Speed, Mass, Volume & Data",
                "desc": "Velocity, Mach numbers, SI/binary bytes, and kitchen volumes.",
                "examples": [
                    {"label": "Airliner speed to Mach", "query": "880 km/h to mach"},
                    {"label": "Binary vs decimal data", "query": "1024 GiB to TB"},
                    {"label": "Pounds to kilograms", "query": "150 lbs to kg"},
                    {"label": "Cups to milliliters", "query": "2.5 cups to ml"},
                ],
            },
        ],
    },
    "physics": {
        "id": "physics",
        "pillar_id": "science",
        "pillar_title": "Science & Technology",
        "title": "Physics",
        "accent": "science",
        "color": "#059669",
        "description": "Compute classical mechanics trajectories, relativistic time dilation, quantum de Broglie wavelengths, electromagnetism, ideal gases, black holes, and CODATA 2022 constants.",
        "key_formulas": [
            {"title": "Lorentz Factor & Time Dilation", "latex": r"\gamma = \frac{1}{\sqrt{1 - v^2/c^2}},\quad \Delta t = \gamma \Delta \tau", "note": "Relativistic factor governing mass-energy and proper time."},
            {"title": "1D Quantum Particle in a Box", "latex": r"\psi_n(x) = \sqrt{\frac{2}{L}}\sin\left(\frac{n\pi x}{L}\right),\quad E_n = \frac{n^2 h^2}{8 m L^2}", "note": "Quantized stationary eigenstates of an infinite potential well."},
            {"title": "Schwarzschild Horizon Radius", "latex": r"r_s = \frac{2 G M}{c^2}", "note": "Event horizon radius where escape velocity equals light speed c."},
        ],
        "sections": [
            {
                "title": "Classical Mechanics & Kinematics",
                "desc": "Ballistic projectile paths, kinetic energy, and orbital velocities.",
                "examples": [
                    {"label": "Projectile trajectory", "query": "projectile v=40 angle=45"},
                    {"label": "Steep launch path", "query": "projectile v=60 angle=65"},
                    {"label": "Kinetic energy", "query": "kinetic energy m=1500 v=30"},
                ],
            },
            {
                "title": "Relativity & Astrophysics",
                "desc": "Lorentz time dilation, length contraction, and Schwarzschild radii.",
                "examples": [
                    {"label": "Lorentz factor at 0.85c", "query": "lorentz 0.85c"},
                    {"label": "Ultra-relativistic 0.99c", "query": "lorentz 0.99c"},
                    {"label": "Black hole horizon", "query": "schwarzschild 10 solar masses"},
                    {"label": "Earth escape velocity", "query": "escape velocity Earth"},
                    {"label": "Mars escape velocity", "query": "escape velocity Mars"},
                    {"label": "Carnot engine efficiency", "query": "carnot Tc=300 Th=600"},
                ],
            },
            {
                "title": "Quantum, Optics & Electromagnetism",
                "desc": "Schrödinger quantum wells, photon energy, Ohm's law, and RLC resonance.",
                "examples": [
                    {"label": "Quantum box state n=3", "query": "quantum well n=3"},
                    {"label": "Photon frequency/wavelength", "query": "wavelength freq=5e14"},
                    {"label": "Ohm's law V=12 R=4", "query": "ohms law V=12 R=4"},
                    {"label": "Ideal gas law", "query": "ideal gas n=1 T=273.15 V=0.0224"},
                ],
            },
            {
                "title": "CODATA Physical Constants",
                "desc": "Exact SI-defining constants and experimental fundamental parameters.",
                "examples": [
                    {"label": "Speed of light c", "query": "speed of light"},
                    {"label": "Planck constant h", "query": "planck constant"},
                    {"label": "Gravitational constant G", "query": "gravitational constant"},
                    {"label": "Fine-structure constant", "query": "fine structure constant"},
                    {"label": "Boltzmann constant k_B", "query": "boltzmann constant"},
                ],
            },
        ],
    },
    "chemistry": {
        "id": "chemistry",
        "pillar_id": "science",
        "pillar_title": "Science & Technology",
        "title": "Chemistry",
        "accent": "science",
        "color": "#059669",
        "description": "Explore the 118-element Periodic Table, Bohr electron shell diagrams, exact molar mass & mass fraction analysis, and linear-algebra chemical equation balancing.",
        "key_formulas": [
            {"title": "Ideal Gas Equation of State", "latex": r"P V = n R T,\quad R = 8.31446\,\mathrm{J\cdot mol^{-1}\cdot K^{-1}}", "note": "Relates macroscopic pressure, volume, molar amount, and Kelvin temperature."},
            {"title": "Stoichiometric Nullspace Conservation", "latex": r"\mathbf{A}\mathbf{x} = \mathbf{0},\quad 4\mathrm{Fe} + 3\mathrm{O}_{2} \rightarrow 2\mathrm{Fe}_{2}\mathrm{O}_{3}", "note": "Exact integer reaction coefficients solved via rational matrix kernel."},
        ],
        "sections": [
            {
                "title": "Periodic Table & Elements",
                "desc": "Interactive 118-element system with electron configurations and Bohr diagrams.",
                "examples": [
                    {"label": "Full Periodic Table", "query": "periodic table"},
                    {"label": "Gold (Au)", "query": "Gold"},
                    {"label": "Carbon (C)", "query": "Carbon"},
                    {"label": "Element Z = 92 (Uranium)", "query": "element 92"},
                ],
            },
            {
                "title": "Chemical Equation Balancing",
                "desc": "Exact SymPy matrix-kernel stoichiometry balancer with atom audit.",
                "examples": [
                    {"label": "Iron oxidation", "query": "balance Fe + O2 -> Fe2O3"},
                    {"label": "Propane combustion", "query": "balance C3H8 + O2 -> CO2 + H2O"},
                    {"label": "Redox permanganate", "query": "balance KMnO4 + HCl -> KCl + MnCl2 + Cl2 + H2O"},
                    {"label": "Photosynthesis", "query": "balance CO2 + H2O -> C6H12O6 + O2"},
                ],
            },
            {
                "title": "Molar Mass & Molecular Formulas",
                "desc": "Parse arbitrary brackets, hydrates, and named biochemical compounds.",
                "examples": [
                    {"label": "Caffeine", "query": "caffeine"},
                    {"label": "Aspirin", "query": "aspirin"},
                    {"label": "Iron(III) sulfate", "query": "Fe2(SO4)3"},
                    {"label": "Copper sulfate hydrate", "query": "CuSO4*5H2O"},
                    {"label": "Glucose", "query": "glucose"},
                ],
            },
        ],
    },
    "engineering": {
        "id": "engineering",
        "pillar_id": "science",
        "pillar_title": "Science & Technology",
        "title": "Engineering",
        "accent": "science",
        "color": "#059669",
        "description": "Analyze linear systems, structural eigenvalues, electrical circuits, RLC resonance, Bode magnitude plots, pressure tolerances, and dynamic ODE responses.",
        "key_formulas": [
            {"title": "Series RLC Resonant Frequency & Q", "latex": r"f_0 = \frac{1}{2\pi\sqrt{LC}},\quad Q = \frac{1}{R}\sqrt{\frac{L}{C}}", "note": "At resonance inductive reactance X_L equals capacitive reactance X_C."},
            {"title": "Kirchhoff & Ohm's Circuit Laws", "latex": r"V = I R,\quad P = I V = I^2 R = \frac{V^2}{R}", "note": "Conservation of charge (KCL) and energy (KVL) solve arbitrary linear nets."},
            {"title": "RLC Series ODE Dynamics", "latex": r"L\frac{d^2 i}{dt^2} + R\frac{di}{dt} + \frac{1}{C}i = \frac{dV}{dt}", "note": "Governs transient charging, ringing, and critical damping."},
        ],
        "sections": [
            {
                "title": "Electrical, RLC Resonance & Bode",
                "desc": "Ohm's law, power dissipation, RLC resonant frequency, and Bode response plots.",
                "examples": [
                    {"label": "RLC Resonance Bode plot", "query": "bode rlc R=100 L=1 C=15e-6"},
                    {"label": "Ohm's law & power", "query": "ohms law V=24 R=8"},
                    {"label": "Kilowatt-hours to MJ", "query": "50 kwh to mj"},
                    {"label": "Power to horsepower", "query": "150 kw to hp"},
                ],
            },
            {
                "title": "Control & Structural Systems",
                "desc": "Matrix RREF solvers, modal eigenvalues, and second-order damping.",
                "examples": [
                    {"label": "3x3 System RREF", "query": "rref [[1, 2, -1], [2, 1, 1], [1, -1, 2]]"},
                    {"label": "Modal eigenvalues", "query": "eigenvalues [[4, 2], [1, 3]]"},
                    {"label": "Damped oscillation ODE", "query": "y'' + 2*y' + 5*y = 0"},
                ],
            },
            {
                "title": "Fluids, Pressure & Mechanics",
                "desc": "Unit conversions and kinetic kinematics for mechanical systems.",
                "examples": [
                    {"label": "Bar to PSI", "query": "2.5 bar to psi"},
                    {"label": "Force conversion", "query": "500 N to lbf"},
                    {"label": "Trajectory simulation", "query": "projectile v=50 angle=35"},
                ],
            },
        ],
    },
    "computational": {
        "id": "computational",
        "pillar_id": "science",
        "pillar_title": "Science & Technology",
        "title": "Computational Sciences",
        "accent": "science",
        "color": "#059669",
        "description": "Compute binary/hex representations, information entropy, dynamical recurrences, discrete math, and data storage unit conversions.",
        "sections": [
            {
                "title": "Binary, Hex & Data Storage",
                "desc": "Convert bases and compare SI decimal vs IEC binary capacities.",
                "examples": [
                    {"label": "GiB to TB", "query": "1024 GiB to TB"},
                    {"label": "Number to binary", "query": "2026 in binary"},
                    {"label": "Number to hex", "query": "65535 in hex"},
                    {"label": "Binary to decimal", "query": "11111111 binary to decimal"},
                ],
            },
            {
                "title": "Information Theory & Strings",
                "desc": "Shannon entropy, ASCII binary, and character encoding analytics.",
                "examples": [
                    {"label": "Shannon entropy", "query": "word algorithm"},
                    {"label": "Cryptography word", "query": "word cryptography"},
                ],
            },
            {
                "title": "Algorithms, Chaos & Combinatorics",
                "desc": "Collatz trajectories, Fibonacci scaling, and combinatorial counts.",
                "examples": [
                    {"label": "Collatz 27 orbit", "query": "collatz 27"},
                    {"label": "Fibonacci F_30", "query": "fibonacci 30"},
                    {"label": "Binomial coefficient", "query": "20 choose 5"},
                ],
            },
        ],
    },
    "earth-sciences": {
        "id": "earth-sciences",
        "pillar_id": "science",
        "pillar_title": "Science & Technology",
        "title": "Earth Sciences",
        "accent": "science",
        "color": "#059669",
        "description": "Explore planetary science, Solar System Keplerian scaling, Earth geodesy, interactive 3D Globe with live solar terminator, and atmospheric conversions.",
        "sections": [
            {
                "title": "Solar System & Planetary Science",
                "desc": "Orbital mechanics, Kepler's 3rd law log-log plots, and planetary comparisons.",
                "examples": [
                    {"label": "Full Solar System", "query": "solar system"},
                    {"label": "Compare Earth vs Mars", "query": "compare Earth vs Mars"},
                    {"label": "Jupiter telemetry", "query": "jupiter"},
                    {"label": "Saturn telemetry", "query": "saturn"},
                ],
            },
            {
                "title": "Geodesy & Global Earth Atlas",
                "desc": "Interactive 3D globe with live UTC day/night terminator and Haversine distances.",
                "examples": [
                    {"label": "Interactive 3D World Globe", "query": "world map"},
                    {"label": "Great-circle route", "query": "distance from Reykjavik to Tokyo"},
                    {"label": "1 atm pressure", "query": "1 atm to kpa"},
                ],
            },
        ],
    },
    "materials": {
        "id": "materials",
        "pillar_id": "science",
        "pillar_title": "Science & Technology",
        "title": "Materials",
        "accent": "science",
        "color": "#059669",
        "description": "Inspect atomic density, melting and boiling points, electronegativity, and crystal-forming elements across metals, semiconductors, and ceramics.",
        "sections": [
            {
                "title": "Structural & Aerospace Metals",
                "desc": "Thermal, density, and electronic properties of engineering metals.",
                "examples": [
                    {"label": "Titanium (Ti)", "query": "Titanium"},
                    {"label": "Iron (Fe)", "query": "Iron"},
                    {"label": "Aluminum (Al)", "query": "Aluminum"},
                    {"label": "Tungsten (W)", "query": "Tungsten"},
                ],
            },
            {
                "title": "Semiconductors & Carbon Materials",
                "desc": "Key elements in microelectronics, batteries, and nanomaterials.",
                "examples": [
                    {"label": "Silicon (Si)", "query": "Silicon"},
                    {"label": "Carbon (C)", "query": "Carbon"},
                    {"label": "Lithium (Li)", "query": "Lithium"},
                    {"label": "Gallium (Ga)", "query": "Gallium"},
                ],
            },
        ],
    },
    "transportation": {
        "id": "transportation",
        "pillar_id": "science",
        "pillar_title": "Science & Technology",
        "title": "Transportation",
        "accent": "science",
        "color": "#059669",
        "description": "Compute great-circle flight paths, compass bearings, estimated flight durations, Mach speeds, and intercontinental distances.",
        "sections": [
            {
                "title": "Aviation & Great-Circle Routes",
                "desc": "Haversine geodesic distances plotted on interactive 2D and 3D globes.",
                "examples": [
                    {"label": "Tokyo to New York", "query": "distance from Tokyo to New York"},
                    {"label": "London to New Delhi", "query": "distance from London to New Delhi"},
                    {"label": "San Francisco to Mumbai", "query": "distance from San Francisco to Mumbai"},
                    {"label": "Paris to Cairo", "query": "distance from Paris to Cairo"},
                ],
            },
            {
                "title": "Speed, Velocity & Navigation",
                "desc": "Convert airspeed, nautical knots, mph, km/h, and Mach numbers.",
                "examples": [
                    {"label": "Cruise speed to Mach", "query": "880 km/h to mach"},
                    {"label": "Knots to mph", "query": "450 knots to mph"},
                    {"label": "Speed of sound / mph", "query": "120 mph to m/s"},
                ],
            },
        ],
    },

    # =========================================================================
    # SOCIETY & CULTURE & EVERYDAY LIFE (complete detail support)
    # =========================================================================
    "people": {
        "id": "people",
        "pillar_id": "society",
        "pillar_title": "Society & Culture",
        "title": "People",
        "accent": "society",
        "color": "#e11d48",
        "description": "Explore biographies, landmark equations, historical quotes, and scientific breakthroughs of mathematicians and physicists.",
        "sections": [
            {
                "title": "Mathematicians",
                "desc": "Pioneers of pure mathematics, algebra, analysis, and computing.",
                "examples": [
                    {"label": "Srinivasa Ramanujan", "query": "Srinivasa Ramanujan"},
                    {"label": "Leonhard Euler", "query": "Leonhard Euler"},
                    {"label": "Carl Friedrich Gauss", "query": "Carl Friedrich Gauss"},
                    {"label": "Emmy Noether", "query": "Emmy Noether"},
                    {"label": "Ada Lovelace", "query": "Ada Lovelace"},
                    {"label": "Alan Turing", "query": "Alan Turing"},
                ],
            },
            {
                "title": "Physicists & Chemists",
                "desc": "Founders of classical mechanics, relativity, radioactivity, and QED.",
                "examples": [
                    {"label": "Albert Einstein", "query": "Albert Einstein"},
                    {"label": "Isaac Newton", "query": "Isaac Newton"},
                    {"label": "Marie Curie", "query": "Marie Curie"},
                    {"label": "Richard Feynman", "query": "Richard Feynman"},
                ],
            },
        ],
    },
    "geography": {
        "id": "geography",
        "pillar_id": "society",
        "pillar_title": "Society & Culture",
        "title": "Political Geography",
        "accent": "society",
        "color": "#e11d48",
        "description": "Interactive vector world maps, 3D orthographic globe, country demographic and economic indicators, and side-by-side national comparisons.",
        "sections": [
            {
                "title": "World Atlas & Nations",
                "desc": "Population, nominal GDP, HDI, capitals, and interactive global map.",
                "examples": [
                    {"label": "Interactive World Atlas", "query": "world map"},
                    {"label": "India", "query": "India"},
                    {"label": "Japan", "query": "Japan"},
                    {"label": "United States", "query": "United States"},
                    {"label": "Switzerland", "query": "Switzerland"},
                ],
            },
            {
                "title": "Side-by-Side Country Comparisons",
                "desc": "Compare populations, land area, GDP per capita, HDI, and geodesic spacing.",
                "examples": [
                    {"label": "India vs Japan", "query": "compare India vs Japan"},
                    {"label": "Germany vs France", "query": "compare Germany vs France"},
                    {"label": "China vs United States", "query": "compare China vs United States"},
                ],
            },
        ],
    },
    "words": {
        "id": "words",
        "pillar_id": "society",
        "pillar_title": "Society & Culture",
        "title": "Words & Linguistics",
        "accent": "society",
        "color": "#e11d48",
        "description": "Syllable counts, Scrabble scores, Shannon information entropy, Morse code, NATO phonetic spelling, and ASCII binary encodings.",
        "sections": [
            {
                "title": "Word Intelligence & Encodings",
                "desc": "Analyze any English word or phrase.",
                "examples": [
                    {"label": "Epistemology", "query": "word epistemology"},
                    {"label": "Mathematics", "query": "word mathematics"},
                    {"label": "Serendipity", "query": "word serendipity"},
                    {"label": "Palindrome check", "query": "word racecar"},
                ],
            },
        ],
    },
    "dates-times": {
        "id": "dates-times",
        "pillar_id": "society",
        "pillar_title": "Society & Culture",
        "title": "Dates & Times",
        "accent": "society",
        "color": "#e11d48",
        "description": "Compute exact day counts, weekdays for historical dates, leap years, and real-time global research hub clocks.",
        "sections": [
            {
                "title": "Calendar Arithmetic & Timezones",
                "desc": "Date differences, countdowns, and world clocks.",
                "examples": [
                    {"label": "Apollo 11 weekday", "query": "day of week 1969-07-20"},
                    {"label": "Days between dates", "query": "days between 2000-01-01 and 2026-12-14"},
                    {"label": "Days until 2027", "query": "days until 2027-01-01"},
                    {"label": "Today's World clocks", "query": "today's world"},
                ],
            },
        ],
    },
    "food-nutrition": {
        "id": "food-nutrition",
        "pillar_id": "society",
        "pillar_title": "Society & Culture",
        "title": "Food & Nutrition",
        "accent": "society",
        "color": "#e11d48",
        "description": "Inspect calories, macronutrients, daily value percentages, and side-by-side nutritional charts.",
        "sections": [
            {
                "title": "Foods & Macro Breakdown",
                "desc": "Single-item nutrition facts and food comparisons.",
                "examples": [
                    {"label": "Apple vs Banana", "query": "compare apple vs banana"},
                    {"label": "Salmon", "query": "salmon"},
                    {"label": "2 Eggs", "query": "2 egg"},
                    {"label": "Avocado", "query": "avocado"},
                ],
            },
        ],
    },
    "history": {
        "id": "history",
        "pillar_id": "society",
        "pillar_title": "Society & Culture",
        "title": "History",
        "accent": "society",
        "color": "#e11d48",
        "description": "Chronological timeline of breakthroughs from Euclid and Al-Khwarizmi to LIGO gravitational waves.",
        "sections": [
            {
                "title": "Scientific & Academic Milestones",
                "desc": "Explore history timelines and landmark figures.",
                "examples": [
                    {"label": "Scientific timeline", "query": "history"},
                    {"label": "Apollo 11 date", "query": "day of week 1969-07-20"},
                    {"label": "Isaac Newton", "query": "Isaac Newton"},
                ],
            },
        ],
    },
    "personal-finance": {
        "id": "personal-finance",
        "pillar_id": "everyday",
        "pillar_title": "Everyday Life",
        "title": "Personal Finance",
        "accent": "life",
        "color": "#0891b2",
        "description": "Model compound investment growth, mortgage & loan amortization schedules, APY yields, and yearly principal vs interest charts.",
        "sections": [
            {
                "title": "Compounding & Mortgages",
                "desc": "Interactive financial calculators with stacked annual plots.",
                "examples": [
                    {"label": "Compound interest (8% / 15y)", "query": "compound interest P=10000 r=8 t=15"},
                    {"label": "30-year mortgage", "query": "mortgage P=400000 r=6.5 t=30"},
                    {"label": "15-year loan", "query": "mortgage P=200000 r=5.5 t=15"},
                ],
            },
        ],
    },
    "health": {
        "id": "health",
        "pillar_id": "everyday",
        "pillar_title": "Everyday Life",
        "title": "Personal Health",
        "accent": "life",
        "color": "#0891b2",
        "description": "Calculate Body Mass Index (BMI), healthy weight ranges, and daily nutritional profiles.",
        "sections": [
            {
                "title": "Body Metrics & Nutrition",
                "desc": "Quick health indicators and whole-food nutrition.",
                "examples": [
                    {"label": "BMI calculator", "query": "bmi weight=70 height=175"},
                    {"label": "Rolled oats", "query": "oats"},
                    {"label": "Dark chocolate", "query": "dark chocolate"},
                ],
            },
        ],
    },
    "surprises": {
        "id": "surprises",
        "pillar_id": "everyday",
        "pillar_title": "Everyday Life",
        "title": "Surprises",
        "accent": "life",
        "color": "#0891b2",
        "description": "Discover mathematical gems, chaotic trajectories, polar roses, and 3D wave surfaces.",
        "sections": [
            {
                "title": "Mathematical & Visual Gems",
                "desc": "Curated curiosities ready to compute.",
                "examples": [
                    {"label": "Taxicab 1729", "query": "1729"},
                    {"label": "Collatz 27 hailstone", "query": "collatz 27"},
                    {"label": "5-petal polar rose", "query": "polar sin(5*theta)"},
                    {"label": "3D egg-carton wave", "query": "plot3d sin(x)*cos(y)"},
                ],
            },
        ],
    },
}


# Map remaining tiles in Society & Everyday to detailed views so every tile has a rich detail page!
TOPIC_ALIASES: Dict[str, str] = {
    "arts-media": "words",
    "money-finance": "personal-finance",
    "entertainment": "surprises",
    "household-science": "chemistry",
    "household-math": "elementary-math",
    "hobbies": "plotting",
    "todays-world": "dates-times",
    "linear-algebra": "algebra",
    "constants": "physics",
}
