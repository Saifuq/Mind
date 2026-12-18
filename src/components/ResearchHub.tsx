import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Atom,
  BookOpen,
  BookmarkPlus,
  ExternalLink,
  FlaskConical,
  Microscope,
  Orbit,
  Plus,
  RotateCcw,
  Share2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Pod } from '../types';
import { MathText } from './MathText';
import { PlotlyChart } from './PlotlyChart';

interface ResearchHubProps {
  darkMode: boolean;
  onSolveInMind: (query: string) => void;
  onPinCitation?: (title: string, domain: string, query: string, summary: string) => void;
  onShareLink?: () => void;
}

type ResearchTab = 'nt' | 'chaos' | 'quantum' | 'astro' | 'arxiv';

interface NumberTheoryData {
  zeta_t: number[];
  zeta_abs: number[];
  known_zeros: number[];
  prime_x: number[];
  prime_pi: number[];
  prime_li: number[];
  goldbach_n: number;
  goldbach_pairs: number[][];
  collatz_n: number[];
  collatz_steps: number[];
  collatz_max: number;
}

interface ArxivPaper {
  id: string;
  title: string;
  authors: string;
  published: string;
  summary: string;
  link: string;
}

interface ExperimentNote {
  id: string;
  domain: string;
  hypothesis: string;
  params: string;
  createdAt: string;
}

// Complex helper for 2-state Qubit spinor [re0, im0, re1, im1]
interface QubitState {
  aRe: number;
  aIm: number;
  bRe: number;
  bIm: number;
}

const SQRT1_2 = Math.SQRT1_2;

function applyGate(q: QubitState, gate: 'H' | 'X' | 'Y' | 'Z' | 'S' | 'T' | 'RX45' | 'RY45'): QubitState {
  const { aRe, aIm, bRe, bIm } = q;
  if (gate === 'H') {
    return {
      aRe: SQRT1_2 * (aRe + bRe),
      aIm: SQRT1_2 * (aIm + bIm),
      bRe: SQRT1_2 * (aRe - bRe),
      bIm: SQRT1_2 * (aIm - bIm),
    };
  }
  if (gate === 'X') return { aRe: bRe, aIm: bIm, bRe: aRe, bIm: aIm };
  if (gate === 'Y') return { aRe: bIm, aIm: -bRe, bRe: -aIm, bIm: aRe };
  if (gate === 'Z') return { aRe, aIm, bRe: -bRe, bIm: -bIm };
  if (gate === 'S') return { aRe, aIm, bRe: -bIm, bIm: bRe };
  if (gate === 'T') {
    const c = Math.SQRT1_2;
    return { aRe, aIm, bRe: c * (bRe - bIm), bIm: c * (bRe + bIm) };
  }
  if (gate === 'RX45') {
    const c = Math.cos(Math.PI / 8);
    const s = Math.sin(Math.PI / 8);
    return {
      aRe: c * aRe + s * bIm,
      aIm: c * aIm - s * bRe,
      bRe: c * bRe + s * aIm,
      bIm: c * bIm - s * aRe,
    };
  }
  // RY45
  const c = Math.cos(Math.PI / 8);
  const s = Math.sin(Math.PI / 8);
  return {
    aRe: c * aRe - s * bRe,
    aIm: c * aIm - s * bIm,
    bRe: s * aRe + c * bRe,
    bIm: s * aIm + c * bIm,
  };
}

const HOHMANN_TARGETS: { name: string; au: number; dv1: number; dv2: number; days: number }[] = [
  { name: 'Venus (0.723 AU)', au: 0.723, dv1: 2.50, dv2: 2.71, days: 146 },
  { name: 'Mars (1.524 AU)', au: 1.524, dv1: 2.94, dv2: 2.65, days: 259 },
  { name: 'Ceres Belt (2.77 AU)', au: 2.77, dv1: 4.89, dv2: 4.80, days: 465 },
  { name: 'Jupiter (5.204 AU)', au: 5.204, dv1: 8.79, dv2: 5.64, days: 997 },
  { name: 'Saturn (9.58 AU)', au: 9.58, dv1: 10.29, dv2: 5.44, days: 2210 },
];

export const ResearchHub: React.FC<ResearchHubProps> = ({
  darkMode,
  onSolveInMind,
  onPinCitation,
  onShareLink,
}) => {
  const [tab, setTab] = useState<ResearchTab>('nt');
  const [copiedShare, setCopiedShare] = useState(false);

  // 1. Number Theory Frontiers
  const [goldbachN, setGoldbachN] = useState<number>(128);
  const [tMax, setTMax] = useState<number>(55);
  const [collatzLim, setCollatzLim] = useState<number>(220);
  const [ntData, setNtData] = useState<NumberTheoryData | null>(null);

  // 2. Chaos & Lorenz / Bifurcation
  const [rhoParam, setRhoParam] = useState<number>(28);
  const [bifMinR, setBifMinR] = useState<number>(2.8);
  const lorenzCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const bifCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lorenzA = useRef<{ x: number; y: number; z: number }[]>([{ x: 0.1, y: 0, z: 0 }]);
  const lorenzB = useRef<{ x: number; y: number; z: number }[]>([{ x: 0.1005, y: 0, z: 0 }]);

  // 3. Bloch Sphere Qubit
  const [qubit, setQubit] = useState<QubitState>({ aRe: 1, aIm: 0, bRe: 0, bIm: 0 });
  const [gateTape, setGateTape] = useState<string[]>([]);
  const blochCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // 4. Astrophysics Chirp & Hohmann
  const [bhMass1, setBhMass1] = useState<number>(36);
  const [bhMass2, setBhMass2] = useState<number>(29);
  const [targetPlanetIdx, setTargetPlanetIdx] = useState<number>(1);

  // 5. arXiv Live Feed
  const [arxivCat, setArxivCat] = useState<string>('quant-ph');
  const [arxivRes, setArxivRes] = useState<{ category: string; live: boolean; papers: ArxivPaper[] } | null>(null);
  const [arxivLoading, setArxivLoading] = useState<boolean>(false);

  // 6. Experiment Log
  const [notes, setNotes] = useState<ExperimentNote[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('mind_research_log') || '[]');
    } catch {
      return [];
    }
  });
  const [hypText, setHypText] = useState<string>('');
  const [hypDomain, setHypDomain] = useState<string>('Quantum & Frontiers');

  const fetchNt = useCallback(() => {
    fetch(`/api/research/number_theory?even_n=${goldbachN}&t_max=${tMax}&collatz_n=${collatzLim}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setNtData(d);
      })
      .catch(() => {});
  }, [goldbachN, tMax, collatzLim]);

  useEffect(() => {
    if (tab === 'nt') fetchNt();
  }, [tab, fetchNt]);

  const fetchArxiv = useCallback((cat: string) => {
    setArxivLoading(true);
    fetch(`/api/research/arxiv?category=${encodeURIComponent(cat)}&max_results=6`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setArxivRes(d);
      })
      .catch(() => {})
      .finally(() => setArxivLoading(false));
  }, []);

  useEffect(() => {
    if (tab === 'arxiv') fetchArxiv(arxivCat);
  }, [tab, arxivCat, fetchArxiv]);

  // Animate Lorenz 2-trajectory Butterfly Divergence + render Bifurcation diagram
  useEffect(() => {
    if (tab !== 'chaos') return;
    lorenzA.current = [{ x: 1.0, y: 1.0, z: 1.0 }];
    lorenzB.current = [{ x: 1.001, y: 1.0, z: 1.0 }];

    const bc = bifCanvasRef.current;
    const bCtx = bc?.getContext('2d');
    if (bc && bCtx) {
      const W = bc.width;
      const H = bc.height;
      bCtx.fillStyle = '#070b14';
      bCtx.fillRect(0, 0, W, H);
      bCtx.fillStyle = 'rgba(56,189,248,0.55)';
      for (let px = 0; px < W; px++) {
        const r = bifMinR + ((4.0 - bifMinR) * px) / W;
        let x = 0.5;
        for (let i = 0; i < 90; i++) x = r * x * (1 - x);
        for (let i = 0; i < 42; i++) {
          x = r * x * (1 - x);
          bCtx.fillRect(px, H - 10 - x * (H - 20), 1.2, 1.2);
        }
      }
      bCtx.fillStyle = '#facc15';
      bCtx.font = '11px monospace';
      bCtx.fillText(`r ∈ [${bifMinR.toFixed(1)}, 4.0] • Feigenbaum Chaos ≈ 3.57`, 10, 18);
    }

    let raf = 0;
    const stepLor = (pt: { x: number; y: number; z: number }) => {
      const sigma = 10;
      const beta = 8 / 3;
      const dt = 0.009;
      return {
        x: pt.x + sigma * (pt.y - pt.x) * dt,
        y: pt.y + (pt.x * (rhoParam - pt.z) - pt.y) * dt,
        z: pt.z + (pt.x * pt.y - beta * pt.z) * dt,
      };
    };

    const tick = () => {
      const lc = lorenzCanvasRef.current;
      const ctx = lc?.getContext('2d');
      if (lc && ctx) {
        for (let s = 0; s < 2; s++) {
          const nxtA = stepLor(lorenzA.current[lorenzA.current.length - 1]);
          const nxtB = stepLor(lorenzB.current[lorenzB.current.length - 1]);
          lorenzA.current.push(nxtA);
          lorenzB.current.push(nxtB);
          if (lorenzA.current.length > 520) lorenzA.current.shift();
          if (lorenzB.current.length > 520) lorenzB.current.shift();
        }
        const W = lc.width;
        const H = lc.height;
        ctx.fillStyle = '#070b14';
        ctx.fillRect(0, 0, W, H);
        const drawTrace = (arr: { x: number; y: number; z: number }[], col: string) => {
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          arr.forEach((p, i) => {
            const px = W / 2 + p.x * 7.2;
            const py = H - 22 - p.z * 5.6;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.stroke();
        };
        drawTrace(lorenzA.current, '#38bdf8');
        drawTrace(lorenzB.current, '#f43f5e');
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [tab, rhoParam, bifMinR]);

  // Draw Isometric Bloch Sphere
  const blochVec = useMemo(() => {
    const x = 2 * (qubit.aRe * qubit.bRe + qubit.aIm * qubit.bIm);
    const y = 2 * (qubit.aRe * qubit.bIm - qubit.aIm * qubit.bRe);
    const p0 = qubit.aRe * qubit.aRe + qubit.aIm * qubit.aIm;
    const p1 = qubit.bRe * qubit.bRe + qubit.bIm * qubit.bIm;
    const z = p0 - p1;
    return { x, y, z, p0, p1 };
  }, [qubit]);

  useEffect(() => {
    if (tab !== 'quantum') return;
    const bc = blochCanvasRef.current;
    const ctx = bc?.getContext('2d');
    if (!bc || !ctx) return;
    const W = bc.width;
    const H = bc.height;
    const cx = W / 2;
    const cy = H / 2;
    const R = 135;

    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, W, H);

    // Outer circle & equator ellipse
    ctx.strokeStyle = 'rgba(148,163,184,0.35)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(56,189,248,0.28)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, R, R * 0.34, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Isometric projection (x -> down-left, y -> right, z -> up)
    const proj = (bx: number, by: number, bz: number): [number, number] => [
      cx + (by - bx * 0.48) * R * 0.85,
      cy - (bz - bx * 0.32) * R,
    ];

    // Axes & basis labels
    const drawAxis = (bx: number, by: number, bz: number, lbl: string, col: string) => {
      const [px, py] = proj(bx, by, bz);
      ctx.strokeStyle = 'rgba(148,163,184,0.28)';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(px, py);
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.font = 'bold 12px monospace';
      ctx.fillText(lbl, px + 6, py);
    };
    drawAxis(0, 0, 1.08, '|0⟩', '#38bdf8');
    drawAxis(0, 0, -1.08, '|1⟩', '#f43f5e');
    drawAxis(1.05, 0, 0, '|+⟩', '#94a3b8');
    drawAxis(0, 1.05, 0, '|+i⟩', '#94a3b8');

    // Qubit state vector |psi>
    const [qx, qy] = proj(blochVec.x, blochVec.y, blochVec.z);
    ctx.strokeStyle = '#22c55e';
    ctx.fillStyle = '#22c55e';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(qx, qy);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(qx, qy, 7, 0, Math.PI * 2);
    ctx.fill();
  }, [tab, blochVec]);

  const zetaPlotPod = useMemo<Pod | null>(() => {
    if (!ntData) return null;
    return {
      id: 'res-zeta',
      title: 'Riemann Zeta |ζ(1/2 + it)| Along Critical Line',
      type: 'plotly',
      plot_kind: '2d',
      data: [
        { type: 'scatter', mode: 'lines', name: '|ζ(1/2 + it)|', x: ntData.zeta_t, y: ntData.zeta_abs, line: { color: '#7c3aed', width: 2.3 } },
        {
          type: 'scatter',
          mode: 'markers',
          name: 'Known Non-Trivial Zeros',
          x: ntData.known_zeros.filter((z) => z <= tMax),
          y: ntData.known_zeros.filter((z) => z <= tMax).map(() => 0),
          marker: { color: '#e11d48', size: 8 },
        },
      ],
      layout: { title: 'Critical Line Re(s) = 1/2 Zero Crossings', xaxis: { title: 'Imaginary Part t' }, yaxis: { title: '|ζ(1/2 + it)|' } },
    };
  }, [ntData, tMax]);

  const collatzPlotPod = useMemo<Pod | null>(() => {
    if (!ntData) return null;
    return {
      id: 'res-collatz',
      title: 'Collatz 3n+1 Stopping Time Distribution vs Prime π(x)',
      type: 'plotly',
      plot_kind: '2d',
      data: [
        { type: 'scatter', mode: 'markers', name: 'Collatz Steps(n)', x: ntData.collatz_n, y: ntData.collatz_steps, marker: { color: '#0891b2', size: 4.5, opacity: 0.75 } },
      ],
      layout: { title: `Collatz 3n+1 Stopping Times (Max = ${ntData.collatz_max} steps)`, xaxis: { title: 'Starting Integer n' }, yaxis: { title: 'Steps to Reach 1' } },
    };
  }, [ntData]);

  // Gravitational-Wave Chirp Waveform h(t)
  const gwPod = useMemo<Pod>(() => {
    const mTot = bhMass1 + bhMass2;
    const mChirp = Math.pow(bhMass1 * bhMass2, 0.6) / Math.pow(mTot, 0.2);
    const tauArr: number[] = [];
    const hArr: number[] = [];
    for (let i = 0; i <= 260; i++) {
      const t = -0.35 + (0.345 * i) / 260; // seconds before merger
      const tau = Math.max(0.005, -t);
      tauArr.push(Number(t.toFixed(4)));
      const amp = Math.pow(mChirp / 30, 5 / 4) * Math.pow(tau, -0.25) * 0.22;
      const phase = -2 * Math.pow(tau / (0.04 * (mChirp / 30)), 5 / 8) * 6.5;
      hArr.push(Number((Math.min(1.6, amp) * Math.cos(phase)).toFixed(4)));
    }
    return {
      id: 'gw-chirp',
      title: `Binary Inspiral Gravitational Strain Chirp (Mc = ${mChirp.toFixed(1)} M☉)`,
      type: 'plotly',
      plot_kind: '2d',
      data: [{ type: 'scatter', mode: 'lines', name: 'Strain h(t) (10⁻²¹)', x: tauArr, y: hArr, line: { color: '#e11d48', width: 2.2 } }],
      layout: { title: `BBH Inspiral Chirp (${bhMass1} M☉ + ${bhMass2} M☉)`, xaxis: { title: 'Time to Merger t (s)' }, yaxis: { title: 'Normalized Strain h(t)' } },
    };
  }, [bhMass1, bhMass2]);

  const handleSaveHypothesis = () => {
    if (!hypText.trim()) return;
    const entry: ExperimentNote = {
      id: `hyp-${Date.now()}`,
      domain: hypDomain,
      hypothesis: hypText.trim(),
      params:
        tab === 'nt'
          ? `Goldbach N=${goldbachN}, Zeta t_max=${tMax}`
          : tab === 'chaos'
            ? `Lorenz rho=${rhoParam}, Bifurcation r>=${bifMinR}`
            : tab === 'quantum'
              ? `Gates=[${gateTape.join(' ') || 'Init'}], P(|1>)=${(blochVec.p1 * 100).toFixed(0)}%`
              : `BBH ${bhMass1}+${bhMass2} M_sun`,
      createdAt: new Date().toLocaleTimeString(),
    };
    const next = [entry, ...notes].slice(0, 20);
    setNotes(next);
    localStorage.setItem('mind_research_log', JSON.stringify(next));
    setHypText('');
  };

  const hohmann = HOHMANN_TARGETS[targetPlanetIdx] || HOHMANN_TARGETS[1];
  const aTrans = (1.0 + hohmann.au) / 2;

  return (
    <section className="workbench-shell" aria-label="Ongoing Research Frontiers Workbench">
      <div className="workbench-header">
        <div className="workbench-title-group">
          <Microscope size={20} className="wb-ico-violet" />
          <div>
            <h2>Ongoing Research &amp; Scientific Frontiers Workbench</h2>
            <p>Interactive experiments on open problems, strange attractors, single-qubit Bloch gates, gravitational chirps, and live arXiv preprints.</p>
          </div>
        </div>
        <div className="workbench-actions">
          <button type="button" className="cl-solve-btn" onClick={() => onSolveInMind('riemann zeta critical line')}>
            <span>Open Zeta Critical Line in Search →</span>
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
        <button type="button" className={`wb-tab ${tab === 'nt' ? 'active' : ''}`} onClick={() => setTab('nt')}>
          <Sparkles size={15} /> <span>Riemann Zeta, Primes &amp; Collatz</span>
        </button>
        <button type="button" className={`wb-tab ${tab === 'chaos' ? 'active' : ''}`} onClick={() => setTab('chaos')}>
          <FlaskConical size={15} /> <span>Lorenz Chaos &amp; Bifurcation</span>
        </button>
        <button type="button" className={`wb-tab ${tab === 'quantum' ? 'active' : ''}`} onClick={() => setTab('quantum')}>
          <Atom size={15} /> <span>Quantum Bloch Sphere</span>
        </button>
        <button type="button" className={`wb-tab ${tab === 'astro' ? 'active' : ''}`} onClick={() => setTab('astro')}>
          <Orbit size={15} /> <span>GW Chirp &amp; Hohmann</span>
        </button>
        <button type="button" className={`wb-tab ${tab === 'arxiv' ? 'active' : ''}`} onClick={() => setTab('arxiv')}>
          <BookOpen size={15} /> <span>arXiv Preprints &amp; Citations</span>
        </button>
      </div>

      {tab === 'nt' && (
        <div className="wb-data-grid">
          <aside className="wb-controls-card">
            <h3>Number Theory Frontiers</h3>
            <label className="wb-field">
              <span>Riemann Critical Line t_max = {tMax}</span>
              <input type="range" min={25} max={85} step={5} value={tMax} onChange={(e) => setTMax(Number(e.target.value))} />
            </label>
            <label className="wb-field">
              <span>Collatz Stopping Horizon N = {collatzLim}</span>
              <input type="range" min={50} max={500} step={25} value={collatzLim} onChange={(e) => setCollatzLim(Number(e.target.value))} />
            </label>
            <label className="wb-field">
              <span>Goldbach Even Test N = {goldbachN}</span>
              <input type="number" step={2} min={4} max={10000} className="wb-mat-cell mono" value={goldbachN} onChange={(e) => setGoldbachN(Number(e.target.value))} />
            </label>

            {ntData && (
              <div className="wb-katex-row">
                <span className="wb-k-lbl">Verified Goldbach Partitions for {ntData.goldbach_n}</span>
                <div className="wb-presets-row mono">
                  {ntData.goldbach_pairs.map(([p, q], i) => (
                    <span key={i} className="wb-eig-chip">{p} + {q}</span>
                  ))}
                </div>
              </div>
            )}
          </aside>

          <div className="wb-data-main">
            {zetaPlotPod && <div className="wb-controls-card"><PlotlyChart pod={zetaPlotPod} darkMode={darkMode} /></div>}
            {collatzPlotPod && <div className="wb-controls-card"><PlotlyChart pod={collatzPlotPod} darkMode={darkMode} /></div>}
          </div>
        </div>
      )}

      {tab === 'chaos' && (
        <div className="wb-la-layout">
          <div className="wb-controls-card">
            <h3>Lorenz Attractor: Butterfly Sensitivity (Δx₀ = 10⁻³)</h3>
            <label className="wb-field">
              <span>Rayleigh Convection ρ = {rhoParam} (Chaos onset ≈ 24.74)</span>
              <input type="range" min={12} max={42} step={1} value={rhoParam} onChange={(e) => setRhoParam(Number(e.target.value))} />
            </label>
            <canvas ref={lorenzCanvasRef} width={540} height={330} className="wb-canvas" />
            <div className="wb-hud mono">Cyan vs Red start Δ=0.001 apart → exponential Lyapunov divergence</div>
          </div>

          <div className="wb-controls-card">
            <h3>Logistic Map r·x(1−x) Bifurcation Route to Chaos</h3>
            <label className="wb-field">
              <span>Zoom Lower Bound r_min = {bifMinR.toFixed(2)}</span>
              <input type="range" min={2.4} max={3.8} step={0.1} value={bifMinR} onChange={(e) => setBifMinR(Number(e.target.value))} />
            </label>
            <canvas ref={bifCanvasRef} width={540} height={330} className="wb-canvas" />
            <div className="wb-hud mono">Period-doubling cascade → Feigenbaum constant δ ≈ 4.6692</div>
          </div>
        </div>
      )}

      {tab === 'quantum' && (
        <div className="wb-grid">
          <div className="wb-canvas-card">
            <canvas ref={blochCanvasRef} width={760} height={420} className="wb-canvas" />
            <div className="wb-hud mono">
              <span>P(|0⟩) = {(blochVec.p0 * 100).toFixed(1)}%</span>
              <span>P(|1⟩) = {(blochVec.p1 * 100).toFixed(1)}%</span>
              <span>Gate Sequence: {gateTape.length ? gateTape.join(' → ') : '|0⟩'}</span>
            </div>
          </div>

          <aside className="wb-controls-card">
            <h3>Quantum Circuit Gates</h3>
            <div className="wb-presets-row">
              {(['H', 'X', 'Y', 'Z', 'S', 'T', 'RX45', 'RY45'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  className="cl-mini-btn"
                  onClick={() => {
                    setQubit((prev) => applyGate(prev, g));
                    setGateTape((t) => [...t.slice(-9), g]);
                  }}
                >
                  {g}
                </button>
              ))}
              <button
                type="button"
                className="cl-mini-btn"
                onClick={() => {
                  setQubit({ aRe: 1, aIm: 0, bRe: 0, bIm: 0 });
                  setGateTape([]);
                }}
              >
                <RotateCcw size={13} /> Reset |0⟩
              </button>
            </div>
            <div className="wb-katex-row mono">
              <span>α = {qubit.aRe.toFixed(3)} {qubit.aIm >= 0 ? '+' : '−'} {Math.abs(qubit.aIm).toFixed(3)}i</span>
              <span>β = {qubit.bRe.toFixed(3)} {qubit.bIm >= 0 ? '+' : '−'} {Math.abs(qubit.bIm).toFixed(3)}i</span>
            </div>
            <div className="wb-energy-box mono">
              <div>Measurement Probabilities: |0⟩ vs |1⟩</div>
              <div className="wb-energy-bar">
                <div className="wb-pe-fill" style={{ width: `${blochVec.p0 * 100}%` }} />
                <div className="wb-ke-fill" style={{ width: `${blochVec.p1 * 100}%` }} />
              </div>
            </div>
          </aside>
        </div>
      )}

      {tab === 'astro' && (
        <div className="wb-la-layout">
          <div className="wb-controls-card">
            <h3>Binary Black-Hole Gravitational Wave Chirp</h3>
            <label className="wb-field">
              <span>Primary BH Mass m₁ = {bhMass1} M☉ | Secondary m₂ = {bhMass2} M☉</span>
              <input type="range" min={5} max={60} value={bhMass1} onChange={(e) => setBhMass1(Number(e.target.value))} />
              <input type="range" min={5} max={60} value={bhMass2} onChange={(e) => setBhMass2(Number(e.target.value))} />
            </label>
            <PlotlyChart pod={gwPod} darkMode={darkMode} />
          </div>

          <div className="wb-controls-card">
            <h3>Interplanetary Hohmann Transfer Calculator</h3>
            <label className="wb-field">
              <span>Destination Body (from Earth 1.000 AU)</span>
              <select value={targetPlanetIdx} onChange={(e) => setTargetPlanetIdx(Number(e.target.value))}>
                {HOHMANN_TARGETS.map((h, i) => <option key={h.name} value={i}>{h.name}</option>)}
              </select>
            </label>
            <div className="wb-metrics-grid mono">
              <div className="wb-metric"><span>Transfer Semi-Major</span><strong>{aTrans.toFixed(3)} AU</strong></div>
              <div className="wb-metric"><span>Departure Δv₁</span><strong>{hohmann.dv1.toFixed(2)} km/s</strong></div>
              <div className="wb-metric"><span>Capture Δv₂</span><strong>{hohmann.dv2.toFixed(2)} km/s</strong></div>
              <div className="wb-metric"><span>Flight Time</span><strong>{hohmann.days} days</strong></div>
            </div>
            <div className="wb-katex-row">
              <MathText latex={`a_t = \\frac{r_1 + r_2}{2} = ${aTrans.toFixed(3)}\\,\\text{AU},\\quad \\Delta v_{\\text{total}} = ${(hohmann.dv1 + hohmann.dv2).toFixed(2)}\\,\\text{km/s}`} displayMode />
            </div>
          </div>
        </div>
      )}

      {tab === 'arxiv' && (
        <div className="wb-controls-card">
          <div className="wb-row-between">
            <div className="wb-presets-row">
              {[
                { id: 'quant-ph', label: 'Quantum Physics' },
                { id: 'math.NT', label: 'Number Theory' },
                { id: 'physics.optics', label: 'Optics & Photonics' },
                { id: 'astro-ph.CO', label: 'Cosmology & GW' },
              ].map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`cl-mini-btn ${arxivCat === c.id ? 'active' : ''}`}
                  onClick={() => setArxivCat(c.id)}
                >
                  {c.label}
                </button>
              ))}
            </div>
            {arxivRes && (
              <span className={`cl-law-pill ${arxivRes.live ? '' : 'warn-pill'}`}>
                {arxivRes.live ? 'Live arXiv Atom Feed' : 'Offline Curated Landmark Papers'}
              </span>
            )}
          </div>

          {arxivLoading && <p className="cl-panel-sub">Fetching open-access preprints…</p>}
          <div className="arxiv-grid">
            {arxivRes?.papers.map((paper) => (
              <article key={paper.id} className="arxiv-card">
                <div className="arxiv-meta mono">{paper.published} • {paper.id}</div>
                <h4>{paper.title}</h4>
                <div className="arxiv-authors">{paper.authors}</div>
                <p className="arxiv-summary">{paper.summary}</p>
                <div className="arxiv-actions">
                  <a href={paper.link} target="_blank" rel="noreferrer" className="cl-mini-btn">
                    <ExternalLink size={12} /> Open arXiv
                  </a>
                  {onPinCitation && (
                    <button
                      type="button"
                      className="cl-next-quest-btn"
                      onClick={() => onPinCitation(paper.title, arxivCat, `quantum well n=3`, `${paper.authors} (${paper.published}) — ${paper.link}`)}
                    >
                      <BookmarkPlus size={12} /> Save to Notebook
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* Personal Hypothesis & Experiment Research Log */}
      <div className="wb-controls-card" style={{ marginTop: '1rem' }}>
        <h3>Personal Hypothesis &amp; Experiment Log ({notes.length})</h3>
        <div className="wb-row-between">
          <select value={hypDomain} onChange={(e) => setHypDomain(e.target.value)} className="wb-mat-cell" style={{ maxWidth: 200 }}>
            <option value="Quantum & Frontiers">Quantum &amp; Frontiers</option>
            <option value="Number Theory">Number Theory</option>
            <option value="Chaos & Orbital">Chaos &amp; Orbital</option>
            <option value="Circuits & Optics">Circuits &amp; Optics</option>
          </select>
          <input
            type="text"
            className="wb-data-input"
            placeholder="Record hypothesis, observation, or anomaly from live sliders…"
            value={hypText}
            onChange={(e) => setHypText(e.target.value)}
          />
          <button type="button" className="cl-solve-btn" onClick={handleSaveHypothesis}>
            <Plus size={14} /> Log Note
          </button>
        </div>

        {notes.length > 0 && (
          <div className="notebook-list" style={{ marginTop: '0.5rem' }}>
            {notes.map((nt) => (
              <div key={nt.id} className="notebook-card">
                <div className="notebook-card-top">
                  <div>
                    <span className="notebook-domain">{nt.domain} • {nt.createdAt}</span>
                    <div style={{ fontWeight: 600, marginTop: '0.2rem' }}>{nt.hypothesis}</div>
                    <div className="mono" style={{ fontSize: '0.75rem', opacity: 0.75 }}>{nt.params}</div>
                  </div>
                  <button
                    type="button"
                    className="notebook-del"
                    onClick={() => {
                      const next = notes.filter((x) => x.id !== nt.id);
                      setNotes(next);
                      localStorage.setItem('mind_research_log', JSON.stringify(next));
                    }}
                    title="Delete log note"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
