**Mind**

             **Live App: https://mind-cfrh.onrender.com/#/circuits**

**Full-Stack Computational Knowledge Engine, Symbolic Mathematics Kernel & Real-Time STEM Simulator
Crafted by Saifuddin Farooqui · Python (FastAPI, SymPy, SciPy, NumPy, mpmath) · React 18 · TypeScript · Docker · GitHub Actions CI/CD**

**Core Capabilities**
Symbolic Engine & 4-Pillar Knowledge Explorer: Exact algebra, step-by-step calculus derivations, Taylor/Maclaurin/Fourier series, Riemann zeta, ODEs, linear algebra (RREF, eigenvalues, SVD), unit conversions, stoichiometry, and arbitrary-precision evaluation (15, 50, or 100 digits).
Interactive Electronics & Circuit Lab (Launch Live): 367 Falstad-class circuits solved live with Modified Nodal Analysis (MNA), AC Bode sweep plotter, Digital Logic timing & truth-table verifier, symbolic KCL/Thevenin analysis, SPICE import/export, and 14 engineering quests.
Physics, Linear Algebra & Math Frontiers: Orbital mechanics & 3-body lensing, double pendulum phase space, EM cyclotron, quantum tunneling, Snell lens optics, eigenvector/SVD transformations, Argand conformal maps, vector calculus (∇f, div, curl), Dijkstra/Kruskal graphs, K-Map minimizer, and Markov chains.
3D World Globe & Atlas: Interactive 3D Orthographic Globe & 2D Natural Earth vector map (D3-Geo, TopoJSON) with live UTC Solar Day/Night terminator and geodesics.
**13 Research Frontiers (A–Z)**
Frontier Workbench	Route	Core Methods & Models
3D VSEPR & Titration Lab	#/chem	Rotatable 3D molecular geometry & acid–base titration curves
Biophysics & Turing	#/biophysics	Hodgkin–Huxley spiking neuron ODEs & Gray–Scott morphogenesis
Compressive L₁ & Wavelets	#/sparse	Sub-Nyquist L₁ (FISTA) sparse recovery & Morlet wavelets
Control & Audio DSP	#/control	Draggable s-plane pole–zero root locus, Nyquist & WebAudio DSP
Convex LP & Max-Flow	#/simplex	Simplex tableau stepper, shadow prices, Markowitz & Edmonds–Karp
Mind Notebook Kernel	#/notebook	Multi-cell chained symbolic & numerical computation worksheets
Multi-Qubit Composer	#/qcircuit	2–4 qubit quantum statevector gates, density matrices & entropy
Neural Net & Backprop	#/neural	Live 2D MLP training, gradient flow & decision manifolds
PDE & Fluid Tunnel	#/pde	Real-time 2D Navier–Stokes vorticity, heat diffusion & Chladni modes
Quantum Error Correction	#/qec	Kraus/Lindblad decoherence channels & 3×3 surface-code decoding
Stochastic & Options	#/stochastic	Itô SDE ensembles, Fokker–Planck PDEs & Black–Scholes Greeks
Tensor & Relativity	#/tensor	Symbolic metric inverse, Christoffel/Riemann/Einstein tensors & geodesics
Variational & Schrödinger	#/variational	SymPy Euler–Lagrange / Noether derivations & 1D SciPy eigensolver
Tech Stack
Backend & Compute: Python 3.11, FastAPI, Uvicorn, SymPy, SciPy, NumPy, mpmath, Pydantic
Frontend & Visuals: React 18, TypeScript, Vite 6, KaTeX, Plotly, D3-Geo, TopoJSON, Lucide Icons, HTML5 Canvas, WebAudio API, PWA
Testing & DevOps: Pytest (63 automated tests), Docker (multi-stage build), Render Blueprint, GitHub Actions CI/CD

**Quick Start & Tests**

Start both the FastAPI compute server (:8765) and Vite frontend (:5173):

npm install
  pip install -r requirements.txt
  npm run dev

Run TypeScript typecheck, production bundle build, and all 63 automated backend tests:

npm run build
  python -m pytest tests/test_engine.py -v
  
**Cloud Deployment**

Multi-stage Dockerfile compiles the React app into dist/ and runs FastAPI + Uvicorn on port 8765 (${PORT}) serving both /api/* and the frontend together. Push to GitHub to run GitHub Actions CI and auto-deploy via Render Blueprint.

Crafted by Saifuddin Farooqui · https://mind-cfrh.onrender.com/#/circuits
