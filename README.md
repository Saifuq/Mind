# Mind

**Mind** is a full-stack computational knowledge and simulation platform created by **Saifuddin Farooqui**, combining a symbolic and scientific computing Python backend (`SymPy`, `mpmath`, `SciPy`, `NumPy`, `FastAPI`) with an interactive React + TypeScript frontend (`KaTeX`, `Plotly`, `D3-Geo/TopoJSON`, HTML5 Canvas, and WebAudio DSP).

## Core Studios & Research Frontiers (A–Z)

- **Symbolic Engine & 4-Pillar Knowledge Explorer**: Exact algebra, calculus derivations, Taylor/Maclaurin/Fourier series, Riemann zeta, ODEs, matrices, units, stoichiometry, and arbitrary-precision constants (15, 50, or 100 digits).
- **Interactive Electronics Lab**: 367 Falstad-class circuits solved live with Modified Nodal Analysis (MNA), Bode frequency sweep plotter, Digital Logic timing & truth-table analyzer, symbolic KCL/Thevenin steps, SPICE import/export, and 14 guided engineering quests.
- **Physics, Linear Algebra & Math Frontiers Studios**: RK4 orbital mechanics & 3-body lensing, double pendulum, EM cyclotron, quantum tunneling wavepacket, Snell/lens optics, RREF/SVD/eigenvector morphs, Argand conformal maps, vector calculus ($\nabla f$, div, curl), Dijkstra/Kruskal graphs, K-Map synthesizer, and Markov chains.
- **3D World Globe & Atlas**: Interactive 3D Orthographic Globe + 2D Natural Earth projection with live UTC Solar Day/Night terminator and geodesic distances.
- **13 Graduate Research Frontiers (`A–Z`)**:
  - **3D VSEPR & Titration Lab** (`#/chem`)
  - **Biophysics Neuron (Hodgkin–Huxley) & Gray–Scott Morphogenesis** (`#/biophysics`)
  - **Compressive Sensing ($L_1$ FISTA) & Morlet Wavelet Scalograms** (`#/sparse`)
  - **Control $s$-Plane Pole–Zero & WebAudio Biquad DSP Studio** (`#/control`)
  - **Convex Simplex Tableau, Markowitz Frontier & Edmonds–Karp Max-Flow** (`#/simplex`)
  - **Mind Multi-Cell Chained Symbolic Notebook** (`#/notebook`)
  - **Multi-Qubit Entanglement Circuit Composer** (`#/qcircuit`)
  - **Neural Network & Adam Backpropagation Manifold Lab** (`#/neural`)
  - **Real-Time 2D Navier–Stokes Fluids, Heat Diffusion & Chladni Plate** (`#/pde`)
  - **Quantum Error Correction (Kraus Channels & $3\times 3$ Surface Code)** (`#/qec`)
  - **Stochastic Calculus (Itô SDEs, Fokker–Planck & Black–Scholes Greeks)** (`#/stochastic`)
  - **Tensor Calculus & General Relativity Curvature / Geodesics** (`#/tensor`)
  - **Variational Mechanics (Euler–Lagrange / Noether) & 1D Schrödinger Eigensolver** (`#/variational`)

## Running Locally

```powershell
npm install
pip install -r requirements.txt
npm.cmd run dev
```

- **FastAPI Backend Kernel**: `http://127.0.0.1:8765` (`/api/health`, `/vendor/plotly.min.js`)
- **Vite Frontend**: `http://127.0.0.1:5173`

## Verification

```powershell
npm.cmd run build
python -m pytest tests/test_engine.py -v
```

## Deploying from GitHub (Docker / Render Blueprint)

When built (`npm run build`), FastAPI automatically serves both `/api/*` and the compiled `dist/` bundle from a single server on port `8765` (`${PORT}`). Push this repository to GitHub and deploy directly via [Dockerfile](Dockerfile) or [render.yaml](render.yaml) (with automated CI checks configured in [.github/workflows/ci.yml](.github/workflows/ci.yml)).
