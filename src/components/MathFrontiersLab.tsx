import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Binary,
  Compass,
  Cpu,
  Dice5,
  Network,
  Play,
  RotateCcw,
  Share2,
  Sigma,
  TrendingUp,
} from 'lucide-react';
import { Pod } from '../types';
import { CircuitComponent } from '../utils/circuitSolver';
import {
  buildKMapCircuitSchematic,
  minimizeKMap4Var,
  runGraphAlgorithm,
  solveMarkovChain,
  type GraphEdge,
  type GraphNode,
} from '../utils/discreteMath';
import { MathText } from './MathText';
import { PlotlyChart } from './PlotlyChart';

interface MathFrontiersLabProps {
  darkMode: boolean;
  onSolveInMind: (query: string) => void;
  onOpenCircuitWithComponents?: (name: string, components: CircuitComponent[]) => void;
  onShareLink?: () => void;
}

type MathTab = 'vector' | 'optimize' | 'discrete' | 'stochastic';

interface VectorCalcResponse {
  op: string;
  input_latex: string;
  result_latex: string;
  primary: string;
  conservative: boolean | null;
  steps: string[];
  field_plot: { kind: '2d' | '3d'; data: Record<string, unknown>[]; layout: Record<string, unknown> } | null;
}

interface OptimizeResponse {
  fx_latex: string;
  dfx_latex: string;
  root_approx: number;
  newton_rows: { iter: number; x: number; fx: number; dfx: number; x_next: number }[];
  lagrange_solutions: string[];
  lagrange_latex: string;
}

interface DiscreteRsaResponse {
  n: number;
  phi: number;
  e: number;
  d: number;
  cipher: number;
  decrypted: number;
  gcd_steps: string[];
  adj_eigenvalues: number[];
}

const VECTOR_PRESETS: { label: string; op: string; expr: string; curve?: string }[] = [
  { label: 'Vortex Curl (-y, x, 0)', op: 'curl', expr: '(-y, x, 0)' },
  { label: 'Conservative (2*x*y, x^2, z)', op: 'curl', expr: '(2*x*y, x^2, z)' },
  { label: 'Gradient ∇(x²y + sin(z))', op: 'grad', expr: 'x^2*y + sin(z)' },
  { label: 'Divergence (x², y², z²)', op: 'div', expr: '(x^2, y^2, z^2)' },
  { label: 'Saddle Hessian', op: 'hessian', expr: 'x^3 + y^3 - 3*x*y' },
  { label: 'Closed Line Integral ∮ F·dr', op: 'line_integral', expr: '(-y, x, 0)', curve: '(cos(t), sin(t), 0)' },
];

const GRAY_ORDER = [0, 1, 3, 2];

const INITIAL_GRAPH_NODES: GraphNode[] = [
  { id: 0, label: 'A', x: 80, y: 150 },
  { id: 1, label: 'B', x: 200, y: 65 },
  { id: 2, label: 'C', x: 210, y: 235 },
  { id: 3, label: 'D', x: 350, y: 75 },
  { id: 4, label: 'E', x: 360, y: 230 },
  { id: 5, label: 'F', x: 475, y: 150 },
];

const INITIAL_GRAPH_EDGES: GraphEdge[] = [
  { from: 0, to: 1, weight: 4 },
  { from: 0, to: 2, weight: 2 },
  { from: 1, to: 2, weight: 1 },
  { from: 1, to: 3, weight: 5 },
  { from: 2, to: 4, weight: 8 },
  { from: 2, to: 3, weight: 6 },
  { from: 3, to: 4, weight: 2 },
  { from: 3, to: 5, weight: 3 },
  { from: 4, to: 5, weight: 4 },
];

const MARKOV_PRESETS: { name: string; labels: string[]; P: number[][] }[] = [
  { name: 'Weather (Sun/Cloud/Rain)', labels: ['Sun', 'Cloud', 'Rain'], P: [[0.7, 0.2, 0.1], [0.3, 0.4, 0.3], [0.2, 0.4, 0.4]] },
  { name: 'Web PageRank (A/B/C)', labels: ['Hub A', 'Site B', 'Site C'], P: [[0.1, 0.6, 0.3], [0.5, 0.2, 0.3], [0.7, 0.1, 0.2]] },
  { name: 'Absorbing / Mixed', labels: ['State 0', 'State 1', 'State 2'], P: [[0.8, 0.15, 0.05], [0.1, 0.7, 0.2], [0.15, 0.25, 0.6]] },
];

export const MathFrontiersLab: React.FC<MathFrontiersLabProps> = ({
  darkMode,
  onSolveInMind,
  onOpenCircuitWithComponents,
  onShareLink,
}) => {
  const [tab, setTab] = useState<MathTab>('vector');
  const [copiedShare, setCopiedShare] = useState(false);

  // 1. Vector Calculus state
  const [vecOp, setVecOp] = useState<string>('curl');
  const [vecExpr, setVecExpr] = useState<string>('(-y, x, 0)');
  const [vecCurve, setVecCurve] = useState<string>('(cos(t), sin(t), 0)');
  const [vecRes, setVecRes] = useState<VectorCalcResponse | null>(null);
  const [vecErr, setVecErr] = useState<string | null>(null);

  // 2. Optimization & Newton state
  const [newtonFx, setNewtonFx] = useState<string>('x^3 - 2*x - 5');
  const [newtonX0, setNewtonX0] = useState<number>(3.0);
  const [newtonSteps, setNewtonSteps] = useState<number>(6);
  const [lagObj, setLagObj] = useState<string>('x*y');
  const [lagConstr, setLagConstr] = useState<string>('x^2 + y^2 - 8');
  const [optRes, setOptRes] = useState<OptimizeResponse | null>(null);
  const [gdSurface, setGdSurface] = useState<'bowl' | 'saddle'>('bowl');
  const [gdEta, setGdEta] = useState<number>(0.14);
  const [gdStartX, setGdStartX] = useState<number>(2.4);
  const [gdStartY, setGdStartY] = useState<number>(-1.8);
  const newtonCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const gdCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // 3. Discrete Math (Graph Canvas + K-Map + RSA)
  const [graphNodes, setGraphNodes] = useState<GraphNode[]>(INITIAL_GRAPH_NODES);
  const [graphAlgo, setGraphAlgo] = useState<'dijkstra' | 'kruskal' | 'bfs'>('dijkstra');
  const [dragNodeId, setDragNodeId] = useState<number | null>(null);
  const [kmapMinterms, setKmapMinterms] = useState<number[]>([2, 3, 6, 7, 10, 14]);
  const [rsaP, setRsaP] = useState<number>(61);
  const [rsaQ, setRsaQ] = useState<number>(53);
  const [rsaMsg, setRsaMsg] = useState<number>(65);
  const [rsaRes, setRsaRes] = useState<DiscreteRsaResponse | null>(null);
  const graphCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // 4. Stochastic (Markov + Monte Carlo / CLT)
  const [markovPresetIdx, setMarkovPresetIdx] = useState<number>(0);
  const [markovP, setMarkovP] = useState<number[][]>(MARKOV_PRESETS[0].P);
  const [markovStep, setMarkovStep] = useState<number>(3);
  const [mcTotal, setMcTotal] = useState<number>(0);
  const [mcIn, setMcIn] = useState<number>(0);
  const [mcRunning, setMcRunning] = useState<boolean>(true);
  const [cltMeans, setCltMeans] = useState<number[]>([]);
  const mcCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const runVectorCalc = useCallback(async () => {
    setVecErr(null);
    try {
      const resp = await fetch('/api/math/vector_calc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ op: vecOp, expr: vecExpr, curve: vecOp === 'line_integral' ? vecCurve : null }),
      });
      const json = await resp.json();
      if (!resp.ok) setVecErr(json.error || 'Invalid vector expression');
      else setVecRes(json as VectorCalcResponse);
    } catch {
      setVecErr('Unable to reach Mind SymPy backend.');
    }
  }, [vecOp, vecExpr, vecCurve]);

  useEffect(() => {
    if (tab === 'vector') runVectorCalc();
  }, [tab, runVectorCalc]);

  const vecPlotPod = useMemo<Pod | null>(() => {
    if (!vecRes?.field_plot) return null;
    return {
      id: 'vec-plot',
      title: vecRes.field_plot.layout.title as string,
      type: 'plotly',
      plot_kind: vecRes.field_plot.kind,
      data: vecRes.field_plot.data,
      layout: vecRes.field_plot.layout,
    };
  }, [vecRes]);

  const runOptimize = useCallback(async () => {
    try {
      const resp = await fetch('/api/math/optimize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fx: newtonFx, x0: newtonX0, steps: newtonSteps, obj: lagObj, constr: lagConstr }),
      });
      if (resp.ok) setOptRes(await resp.json());
    } catch {
      // ignore offline
    }
  }, [newtonFx, newtonX0, newtonSteps, lagObj, lagConstr]);

  useEffect(() => {
    if (tab === 'optimize') runOptimize();
  }, [tab, runOptimize]);

  // Draw Newton-Raphson & Gradient Descent Canvases
  useEffect(() => {
    if (tab !== 'optimize') return;
    const nc = newtonCanvasRef.current;
    if (nc) {
      const ctx = nc.getContext('2d');
      if (ctx) {
        const W = nc.width;
        const H = nc.height;
        ctx.fillStyle = '#070b14';
        ctx.fillRect(0, 0, W, H);
        const toPx = (x: number, y: number): [number, number] => [((x + 1.5) / 5.5) * W, H / 2 - y * 12];
        // Axes
        ctx.strokeStyle = '#334155';
        ctx.beginPath();
        const [, ay] = toPx(0, 0);
        const [ax] = toPx(0, 0);
        ctx.moveTo(0, ay);
        ctx.lineTo(W, ay);
        ctx.moveTo(ax, 0);
        ctx.lineTo(ax, H);
        ctx.stroke();

        // Plot polynomial x^3 - 2x - 5 approx or cos(x) - x based on string
        const evalFn = (x: number) =>
          newtonFx.includes('cos') ? Math.cos(x) - x : newtonFx.includes('^2 - 2') ? x * x - 2 : x * x * x - 2 * x - 5;
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let i = 0; i <= 120; i++) {
          const x = -1.5 + (5.5 * i) / 120;
          const [px, py] = toPx(x, evalFn(x));
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();

        // Tangent steps from backend newton_rows
        if (optRes?.newton_rows) {
          optRes.newton_rows.forEach((row) => {
            const [x1, y1] = toPx(row.x, row.fx);
            const [x2, y0] = toPx(row.x_next, 0);
            ctx.strokeStyle = 'rgba(245,158,11,0.55)';
            ctx.setLineDash([4, 3]);
            ctx.beginPath();
            ctx.moveTo(x1, ay);
            ctx.lineTo(x1, y1);
            ctx.stroke();
            ctx.setLineDash([]);

            ctx.strokeStyle = '#22c55e';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y0);
            ctx.stroke();

            ctx.fillStyle = '#f43f5e';
            ctx.beginPath();
            ctx.arc(x1, y1, 4, 0, Math.PI * 2);
            ctx.fill();
          });
        }
      }
    }

    const gc = gdCanvasRef.current;
    if (gc) {
      const ctx = gc.getContext('2d');
      if (ctx) {
        const W = gc.width;
        const H = gc.height;
        ctx.fillStyle = '#070b14';
        ctx.fillRect(0, 0, W, H);
        const cx = W / 2;
        const cy = H / 2;
        const sc = 48;
        // Draw level contours
        for (let r = 0.6; r <= 3.0; r += 0.6) {
          ctx.strokeStyle = gdSurface === 'bowl' ? 'rgba(56,189,248,0.28)' : 'rgba(244,63,94,0.26)';
          ctx.beginPath();
          if (gdSurface === 'bowl') {
            ctx.ellipse(cx, cy, r * sc, (r / Math.sqrt(3)) * sc, 0, 0, Math.PI * 2);
          } else {
            ctx.moveTo(cx - r * sc, cy - r * sc);
            ctx.lineTo(cx + r * sc, cy + r * sc);
          }
          ctx.stroke();
        }
        // Trace gradient descent steps
        let px = gdStartX;
        let py = gdStartY;
        ctx.strokeStyle = '#22c55e';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(cx + px * sc, cy - py * sc);
        for (let k = 0; k < 22; k++) {
          const gx = 2 * px;
          const gy = gdSurface === 'bowl' ? 6 * py : -2 * py;
          px = Math.max(-3.8, Math.min(3.8, px - gdEta * gx));
          py = Math.max(-3.2, Math.min(3.2, py - gdEta * gy));
          ctx.lineTo(cx + px * sc, cy - py * sc);
        }
        ctx.stroke();
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(cx + px * sc, cy - py * sc, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, [tab, optRes, newtonFx, gdSurface, gdEta, gdStartX, gdStartY]);

  // Discrete Graph + RSA
  const graphRes = useMemo(
    () => runGraphAlgorithm(graphNodes, INITIAL_GRAPH_EDGES, graphAlgo, 0, 5),
    [graphNodes, graphAlgo]
  );

  useEffect(() => {
    if (tab !== 'discrete') return;
    fetch('/api/math/discrete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ p: rsaP, q: rsaQ, msg: rsaMsg, adj_matrix: graphRes.adjMatrix }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setRsaRes(d);
      })
      .catch(() => {});
  }, [tab, rsaP, rsaQ, rsaMsg, graphRes.adjMatrix]);

  useEffect(() => {
    if (tab !== 'discrete') return;
    const gc = graphCanvasRef.current;
    if (!gc) return;
    const ctx = gc.getContext('2d');
    if (!ctx) return;
    const W = gc.width;
    const H = gc.height;
    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, W, H);

    INITIAL_GRAPH_EDGES.forEach((e) => {
      const a = graphNodes.find((n) => n.id === e.from);
      const b = graphNodes.find((n) => n.id === e.to);
      if (!a || !b) return;
      const hi = graphRes.highlightedEdges.some(
        ([u, v]) => (u === e.from && v === e.to) || (u === e.to && v === e.from)
      );
      ctx.strokeStyle = hi ? '#22c55e' : '#334155';
      ctx.lineWidth = hi ? 3.4 : 1.6;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      ctx.fillStyle = hi ? '#86efac' : '#94a3b8';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(String(e.weight), (a.x + b.x) / 2 - 4, (a.y + b.y) / 2 - 5);
    });

    graphNodes.forEach((nd) => {
      const vis = graphRes.visitedOrder.includes(nd.id);
      ctx.fillStyle = nd.id === 0 ? '#7c3aed' : nd.id === 5 && graphAlgo === 'dijkstra' ? '#e11d48' : vis ? '#0284c7' : '#1e293b';
      ctx.beginPath();
      ctx.arc(nd.x, nd.y, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(nd.label, nd.x, nd.y);
    });
  }, [tab, graphNodes, graphRes, graphAlgo]);

  const kmap = useMemo(() => minimizeKMap4Var(kmapMinterms), [kmapMinterms]);

  // Stochastic Monte Carlo pi + CLT loop
  useEffect(() => {
    if (tab !== 'stochastic' || !mcRunning) return;
    const id = window.setInterval(() => {
      const c = mcCanvasRef.current;
      const ctx = c?.getContext('2d');
      let addIn = 0;
      const batch = 25;
      for (let i = 0; i < batch; i++) {
        const x = Math.random();
        const y = Math.random();
        const inside = x * x + y * y <= 1;
        if (inside) addIn++;
        if (ctx && c) {
          ctx.fillStyle = inside ? '#22c55e' : '#f43f5e';
          ctx.fillRect(x * c.width, (1 - y) * c.height, 2.2, 2.2);
        }
      }
      // Sample batch mean of 8 U(0,1) variables for CLT
      let sumU = 0;
      for (let j = 0; j < 8; j++) sumU += Math.random();
      setCltMeans((prev) => [...prev.slice(-220), sumU / 8]);
      setMcTotal((t) => t + batch);
      setMcIn((v) => v + addIn);
    }, 90);
    return () => window.clearInterval(id);
  }, [tab, mcRunning]);

  const resetMonteCarlo = () => {
    const c = mcCanvasRef.current;
    const ctx = c?.getContext('2d');
    if (ctx && c) {
      ctx.fillStyle = '#070b14';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, c.height, c.width, -Math.PI / 2, 0);
      ctx.stroke();
    }
    setMcTotal(0);
    setMcIn(0);
    setCltMeans([]);
  };

  useEffect(() => {
    if (tab === 'stochastic') resetMonteCarlo();
  }, [tab]);

  const markovOut = useMemo(() => solveMarkovChain(markovP, [1, 0, 0], markovStep), [markovP, markovStep]);

  const cltHistogramPod = useMemo<Pod>(() => {
    const bins = new Array(16).fill(0);
    cltMeans.forEach((m) => {
      const idx = Math.max(0, Math.min(15, Math.floor(m * 16)));
      bins[idx]++;
    });
    const labels = bins.map((_, i) => ((i + 0.5) / 16).toFixed(2));
    return {
      id: 'clt-hist',
      title: 'Central Limit Theorem Sampler (Mean of 8 U(0,1) Draws)',
      type: 'plotly',
      plot_kind: 'bar',
      data: [{ type: 'bar', name: 'Sample Means', x: labels, y: bins, marker: { color: '#7c3aed' } }],
      layout: { title: `Convergence to Gaussian Bell Curve (${cltMeans.length} samples)`, xaxis: { title: 'Sample Mean' }, yaxis: { title: 'Frequency' } },
    };
  }, [cltMeans]);

  const piEst = mcTotal > 0 ? (4 * mcIn) / mcTotal : 0;

  return (
    <section className="workbench-shell" aria-label="Math Frontiers Visual Studio">
      <div className="workbench-header">
        <div className="workbench-title-group">
          <Sigma size={20} className="wb-ico-violet" />
          <div>
            <h2>Mathematics Frontiers Visual Studio</h2>
            <p>Vector Calculus (∇f, ∇·F, ∇×F), Numerical Optimization, Weighted Graphs, Karnaugh Maps, RSA, and Markov/CLT.</p>
          </div>
        </div>
        <div className="workbench-actions">
          <button
            type="button"
            className="cl-solve-btn"
            onClick={() => onSolveInMind(tab === 'vector' ? `${vecOp} ${vecExpr}` : tab === 'discrete' ? `rsa p=${rsaP} q=${rsaQ} m=${rsaMsg}` : `solve ${newtonFx} = 0`)}
          >
            <span>Open in Main Search Pods →</span>
          </button>
          {onShareLink && (
            <button
              type="button"
              className="cl-tool-btn"
              onClick={() => {
                onShareLink();
                setCopiedShare(true);
                window.setTimeout(() => setCopiedShare(false), 1800);
              }}
            >
              <Share2 size={14} />
              <span>{copiedShare ? 'Copied!' : 'Share'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="wb-tabs">
        <button type="button" className={`wb-tab ${tab === 'vector' ? 'active' : ''}`} onClick={() => setTab('vector')}>
          <Compass size={15} />
          <span>Vector Calculus (∇f, div, curl)</span>
        </button>
        <button type="button" className={`wb-tab ${tab === 'optimize' ? 'active' : ''}`} onClick={() => setTab('optimize')}>
          <TrendingUp size={15} />
          <span>Newton, Gradient Descent &amp; Lagrange</span>
        </button>
        <button type="button" className={`wb-tab ${tab === 'discrete' ? 'active' : ''}`} onClick={() => setTab('discrete')}>
          <Network size={15} />
          <span>Graphs, K-Map &amp; RSA Crypto</span>
        </button>
        <button type="button" className={`wb-tab ${tab === 'stochastic' ? 'active' : ''}`} onClick={() => setTab('stochastic')}>
          <Dice5 size={15} />
          <span>Markov Chains &amp; Monte Carlo π</span>
        </button>
      </div>

      {tab === 'vector' && (
        <div className="wb-data-grid">
          <aside className="wb-controls-card">
            <h3>Multivariable Operator</h3>
            <div className="wb-presets-row">
              {VECTOR_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  className="cl-mini-btn"
                  onClick={() => {
                    setVecOp(p.op);
                    setVecExpr(p.expr);
                    if (p.curve) setVecCurve(p.curve);
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <label className="wb-field">
              <span>Operator</span>
              <select value={vecOp} onChange={(e) => setVecOp(e.target.value)}>
                <option value="curl">Curl (∇×F) &amp; Conservative Check</option>
                <option value="div">Divergence (∇·F)</option>
                <option value="grad">Gradient (∇f)</option>
                <option value="jacobian">Jacobian Matrix J</option>
                <option value="hessian">Hessian Matrix H</option>
                <option value="line_integral">Line Integral ∫ F·dr</option>
              </select>
            </label>
            <label className="wb-field">
              <span>Scalar / Vector Expression</span>
              <input type="text" className="wb-data-input mono" value={vecExpr} onChange={(e) => setVecExpr(e.target.value)} />
            </label>
            {vecOp === 'line_integral' && (
              <label className="wb-field">
                <span>Curve r(t), t ∈ [0, 2π]</span>
                <input type="text" className="wb-data-input mono" value={vecCurve} onChange={(e) => setVecCurve(e.target.value)} />
              </label>
            )}
            <button type="button" className="cl-solve-btn" onClick={runVectorCalc}>
              <Play size={14} /> Compute Symbolically
            </button>
            {vecErr && <div className="error-banner">{vecErr}</div>}
          </aside>

          <div className="wb-data-main">
            {vecRes && (
              <div className="wb-controls-card">
                <div className="wb-row-between">
                  <h3>{vecRes.op}</h3>
                  {vecRes.conservative !== null && (
                    <span className={`cl-law-pill ${vecRes.conservative ? '' : 'warn-pill'}`}>
                      {vecRes.conservative ? 'Conservative Field (∇×F = 0)' : 'Non-Conservative (Rotational)'}
                    </span>
                  )}
                </div>
                <div className="wb-katex-row">
                  <MathText latex={vecRes.result_latex} displayMode />
                </div>
                <div className="wb-steps-box">
                  {vecRes.steps.map((s, i) => (
                    <div key={i} className="wb-step-line mono">{i + 1}. {s}</div>
                  ))}
                </div>
                {vecPlotPod && <PlotlyChart pod={vecPlotPod} darkMode={darkMode} />}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'optimize' && (
        <div className="wb-la-layout">
          <div className="wb-controls-card">
            <h3>Newton–Raphson Tangent Stepper</h3>
            <div className="wb-presets-row">
              {['x^3 - 2*x - 5', 'cos(x) - x', 'x^2 - 2'].map((fnStr) => (
                <button key={fnStr} type="button" className="cl-mini-btn" onClick={() => setNewtonFx(fnStr)}>{fnStr}</button>
              ))}
            </div>
            <label className="wb-field">
              <span>Initial Guess x₀ = {newtonX0.toFixed(1)} | Iterations = {newtonSteps}</span>
              <input type="range" min={0.2} max={3.5} step={0.1} value={newtonX0} onChange={(e) => setNewtonX0(Number(e.target.value))} />
              <input type="range" min={2} max={10} step={1} value={newtonSteps} onChange={(e) => setNewtonSteps(Number(e.target.value))} />
            </label>
            <canvas ref={newtonCanvasRef} width={520} height={250} className="wb-canvas" />
            {optRes && (
              <div className="cl-tt-scroll">
                <table className="cl-tt-table mono">
                  <thead>
                    <tr><th>k</th><th>xₖ</th><th>f(xₖ)</th><th>xₖ₊₁</th></tr>
                  </thead>
                  <tbody>
                    {optRes.newton_rows.slice(0, newtonSteps).map((r) => (
                      <tr key={r.iter}><td>{r.iter}</td><td>{r.x.toFixed(5)}</td><td>{r.fx.toFixed(5)}</td><td>{r.x_next.toFixed(5)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="wb-controls-card">
            <div className="wb-row-between">
              <h3>Gradient Descent &amp; Lagrange Multipliers</h3>
              <div className="wb-seg">
                <button type="button" className={gdSurface === 'bowl' ? 'active' : ''} onClick={() => setGdSurface('bowl')}>Convex Bowl</button>
                <button type="button" className={gdSurface === 'saddle' ? 'active' : ''} onClick={() => setGdSurface('saddle')}>Saddle x²−y²</button>
              </div>
            </div>
            <label className="wb-field">
              <span>Learning Rate η = {gdEta.toFixed(2)} | Start ({gdStartX.toFixed(1)}, {gdStartY.toFixed(1)})</span>
              <input type="range" min={0.02} max={0.34} step={0.02} value={gdEta} onChange={(e) => setGdEta(Number(e.target.value))} />
              <input type="range" min={-3} max={3} step={0.2} value={gdStartX} onChange={(e) => setGdStartX(Number(e.target.value))} />
              <input type="range" min={-3} max={3} step={0.2} value={gdStartY} onChange={(e) => setGdStartY(Number(e.target.value))} />
            </label>
            <canvas ref={gdCanvasRef} width={520} height={250} className="wb-canvas" />
            <div className="wb-katex-row">
              <span className="wb-k-lbl">Constrained Lagrange Solver: max/min f(x,y) = {lagObj} s.t. {lagConstr} = 0</span>
              <div className="wb-row-between">
                <input type="text" className="wb-mat-cell mono" value={lagObj} onChange={(e) => setLagObj(e.target.value)} aria-label="Objective f" />
                <input type="text" className="wb-mat-cell mono" value={lagConstr} onChange={(e) => setLagConstr(e.target.value)} aria-label="Constraint g" />
              </div>
              {optRes && <MathText latex={optRes.lagrange_latex} />}
            </div>
          </div>
        </div>
      )}

      {tab === 'discrete' && (
        <div className="wb-la-layout">
          <div className="wb-controls-card">
            <div className="wb-row-between">
              <h3>Interactive Graph Algorithms Canvas</h3>
              <div className="wb-seg">
                <button type="button" className={graphAlgo === 'dijkstra' ? 'active' : ''} onClick={() => setGraphAlgo('dijkstra')}>Dijkstra (A→F)</button>
                <button type="button" className={graphAlgo === 'kruskal' ? 'active' : ''} onClick={() => setGraphAlgo('kruskal')}>Kruskal MST</button>
                <button type="button" className={graphAlgo === 'bfs' ? 'active' : ''} onClick={() => setGraphAlgo('bfs')}>BFS</button>
              </div>
            </div>
            <canvas
              ref={graphCanvasRef}
              width={540}
              height={300}
              className="wb-canvas"
              style={{ cursor: dragNodeId !== null ? 'grabbing' : 'grab' }}
              onPointerDown={(e) => {
                const c = graphCanvasRef.current;
                if (!c) return;
                const r = c.getBoundingClientRect();
                const px = ((e.clientX - r.left) / r.width) * c.width;
                const py = ((e.clientY - r.top) / r.height) * c.height;
                const hit = graphNodes.find((n) => Math.hypot(n.x - px, n.y - py) < 22);
                if (hit) setDragNodeId(hit.id);
              }}
              onPointerMove={(e) => {
                if (dragNodeId === null || !graphCanvasRef.current) return;
                const r = graphCanvasRef.current.getBoundingClientRect();
                const px = Math.max(20, Math.min(520, ((e.clientX - r.left) / r.width) * graphCanvasRef.current.width));
                const py = Math.max(20, Math.min(280, ((e.clientY - r.top) / r.height) * graphCanvasRef.current.height));
                setGraphNodes((prev) => prev.map((n) => (n.id === dragNodeId ? { ...n, x: px, y: py } : n)));
              }}
              onPointerUp={() => setDragNodeId(null)}
              onPointerLeave={() => setDragNodeId(null)}
            />
            <div className="wb-hud mono">
              <span>{graphRes.summary}</span>
              {rsaRes && rsaRes.adj_eigenvalues.length > 0 && (
                <span>Spec(A): [{rsaRes.adj_eigenvalues.slice(0, 4).join(', ')}…]</span>
              )}
            </div>

            <h3>RSA Public-Key Crypto Stepper</h3>
            <div className="wb-metrics-grid mono">
              <label className="wb-field"><span>Prime p</span><select value={rsaP} onChange={(e) => setRsaP(Number(e.target.value))}>{[17, 29, 43, 61].map((v) => <option key={v} value={v}>{v}</option>)}</select></label>
              <label className="wb-field"><span>Prime q</span><select value={rsaQ} onChange={(e) => setRsaQ(Number(e.target.value))}>{[19, 31, 47, 53].map((v) => <option key={v} value={v}>{v}</option>)}</select></label>
              <label className="wb-field"><span>Message m</span><input type="number" className="wb-mat-cell" value={rsaMsg} onChange={(e) => setRsaMsg(Number(e.target.value))} /></label>
            </div>
            {rsaRes && (
              <div className="wb-katex-row mono">
                <div>n = {rsaRes.n}, φ(n) = {rsaRes.phi}, Public e = {rsaRes.e}, Private d = {rsaRes.d}</div>
                <div>Cipher c = {rsaRes.cipher} → Decrypted = {rsaRes.decrypted}</div>
              </div>
            )}
          </div>

          <div className="wb-controls-card">
            <div className="wb-row-between">
              <h3>4-Variable Karnaugh Map (K-Map) Minimizer</h3>
              <button
                type="button"
                className="cl-mini-btn"
                onClick={() => setKmapMinterms([0, 2, 5, 7, 8, 10, 13, 15])}
              >
                Sample 4-Var
              </button>
            </div>
            <p className="cl-panel-sub">Click grid cells to toggle minterms (Gray code CD columns × AB rows):</p>
            <div className="kmap-grid mono">
              <div className="kmap-corner">AB \ CD</div>
              {['00', '01', '11', '10'].map((cd) => <div key={cd} className="kmap-hdr">{cd}</div>)}
              {['00', '01', '11', '10'].map((ab, rIdx) => (
                <React.Fragment key={ab}>
                  <div className="kmap-hdr">{ab}</div>
                  {GRAY_ORDER.map((cVal) => {
                    const m = (GRAY_ORDER[rIdx] << 2) | cVal;
                    const active = kmapMinterms.includes(m);
                    return (
                      <button
                        key={m}
                        type="button"
                        className={`kmap-cell ${active ? 'hi' : ''}`}
                        onClick={() =>
                          setKmapMinterms((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]))
                        }
                      >
                        <strong>{active ? 1 : 0}</strong>
                        <span className="kmap-idx">m{m}</span>
                      </button>
                    );
                  })}
                </React.Fragment>
              ))}
            </div>
            <div className="wb-katex-row">
              <span className="wb-k-lbl">Quine–McCluskey Minimized SOP</span>
              <MathText latex={kmap.latex} displayMode />
            </div>
            {onOpenCircuitWithComponents && (
              <button
                type="button"
                className="cl-next-quest-btn"
                onClick={() => {
                  const synth = buildKMapCircuitSchematic(kmap);
                  onOpenCircuitWithComponents(synth.name, synth.components);
                }}
              >
                <Cpu size={14} /> Build &amp; Test in Circuit Lab →
              </button>
            )}
          </div>
        </div>
      )}

      {tab === 'stochastic' && (
        <div className="wb-la-layout">
          <div className="wb-controls-card">
            <div className="wb-row-between">
              <h3>3-State Markov Chain P^k Explorer</h3>
              <div className="wb-presets-row">
                {MARKOV_PRESETS.map((p, idx) => (
                  <button
                    key={p.name}
                    type="button"
                    className={`cl-mini-btn ${markovPresetIdx === idx ? 'active' : ''}`}
                    onClick={() => {
                      setMarkovPresetIdx(idx);
                      setMarkovP(p.P.map((r) => [...r]));
                    }}
                  >
                    {p.name.split(' ')[0]}
                  </button>
                ))}
              </div>
            </div>

            <div className="wb-mat-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
              {markovP.map((row, r) =>
                row.map((val, c) => (
                  <input
                    key={`${r}-${c}`}
                    type="number"
                    step="0.05"
                    min="0"
                    max="1"
                    className="wb-mat-cell mono"
                    value={val}
                    onChange={(e) => {
                      const nv = Math.max(0, Number(e.target.value));
                      setMarkovP((prev) => prev.map((rw, ri) => (ri === r ? rw.map((cv, ci) => (ci === c ? nv : cv)) : rw)));
                    }}
                  />
                ))
              )}
            </div>

            <label className="wb-field">
              <span>Transition Step k = {markovStep} (starting in State 0)</span>
              <input type="range" min={0} max={25} value={markovStep} onChange={(e) => setMarkovStep(Number(e.target.value))} />
            </label>

            <div className="wb-metrics-grid mono">
              {MARKOV_PRESETS[markovPresetIdx].labels.map((lbl, idx) => (
                <div key={lbl} className="wb-metric">
                  <span>{lbl} @ k={markovStep}</span>
                  <strong>{(markovOut.stateAtStep[idx] * 100).toFixed(1)}% (π={(markovOut.stationary[idx] * 100).toFixed(1)}%)</strong>
                </div>
              ))}
            </div>

            <div className="wb-katex-row">
              <Binary size={14} /> <MathText latex={`v^{(k)} = v^{(0)} P^{${markovStep}} \\to \\pi = \\pi P`} />
            </div>
          </div>

          <div className="wb-controls-card">
            <div className="wb-row-between">
              <h3>Monte Carlo π Estimator &amp; CLT Bell Curve</h3>
              <div className="wb-presets-row">
                <button type="button" className="cl-mini-btn" onClick={() => setMcRunning((r) => !r)}>
                  {mcRunning ? 'Pause' : 'Resume'}
                </button>
                <button type="button" className="cl-mini-btn" onClick={resetMonteCarlo}>
                  <RotateCcw size={13} /> Reset
                </button>
              </div>
            </div>
            <div className="wb-grid">
              <canvas ref={mcCanvasRef} width={220} height={220} className="wb-canvas" />
              <div className="wb-katex-row mono">
                <div>Total Darts N: <strong>{mcTotal}</strong></div>
                <div>Inside Quadrant: <strong>{mcIn}</strong></div>
                <div>π ≈ 4·(in/N): <strong>{piEst.toFixed(5)}</strong></div>
                <div>True π: <strong>3.14159</strong></div>
              </div>
            </div>
            <PlotlyChart pod={cltHistogramPod} darkMode={darkMode} />
          </div>
        </div>
      )}
    </section>
  );
};
