import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Atom,
  BookMarked,
  Calculator,
  ChevronDown,
  Compass,
  Cpu,
  Dices,
  Equal,
  Globe,
  Grid,
  History,
  Keyboard,
  Mail,
  Microscope,
  Moon,
  Search,
  Share2,
  Sigma,
  Sparkles,
  Sun,
} from 'lucide-react';
import { ComputeResult, Pillar, PinnedNote, Pod, TopicDetail } from './types';
import { CategoryGrid } from './components/CategoryGrid';
import { MathKeyboard } from './components/MathKeyboard';
import { MathText } from './components/MathText';
import { PodCard } from './components/PodCard';
import { ScientificCalculator } from './components/ScientificCalculator';
import { StudyLabModal } from './components/StudyLabModal';
import { TopicDetailPage } from './components/TopicDetailPage';
import { WorkspaceErrorBoundary } from './components/WorkspaceErrorBoundary';
import type { CircuitComponent } from './utils/circuitSolver';

const BiophysicsLab = lazy(() => import('./components/BiophysicsLab').then((m) => ({ default: m.BiophysicsLab })));
const ChemistryAdvancedLab = lazy(() => import('./components/ChemistryAdvancedLab').then((m) => ({ default: m.ChemistryAdvancedLab })));
const CircuitSimulator = lazy(() => import('./components/CircuitSimulator').then((m) => ({ default: m.CircuitSimulator })));
const ControlDspLab = lazy(() => import('./components/ControlDspLab').then((m) => ({ default: m.ControlDspLab })));
const ConvexSimplexLab = lazy(() => import('./components/ConvexSimplexLab').then((m) => ({ default: m.ConvexSimplexLab })));
const LinearAlgebraStudio = lazy(() => import('./components/LinearAlgebraStudio').then((m) => ({ default: m.LinearAlgebraStudio })));
const MathFrontiersLab = lazy(() => import('./components/MathFrontiersLab').then((m) => ({ default: m.MathFrontiersLab })));
const NeuralNetLab = lazy(() => import('./components/NeuralNetLab').then((m) => ({ default: m.NeuralNetLab })));
const NotebookWorksheet = lazy(() => import('./components/NotebookWorksheet').then((m) => ({ default: m.NotebookWorksheet })));
const PdeFluidLab = lazy(() => import('./components/PdeFluidLab').then((m) => ({ default: m.PdeFluidLab })));
const PhysicsLab = lazy(() => import('./components/PhysicsLab').then((m) => ({ default: m.PhysicsLab })));
const QecLab = lazy(() => import('./components/QecLab').then((m) => ({ default: m.QecLab })));
const QuantumCircuitLab = lazy(() => import('./components/QuantumCircuitLab').then((m) => ({ default: m.QuantumCircuitLab })));
const ResearchHub = lazy(() => import('./components/ResearchHub').then((m) => ({ default: m.ResearchHub })));
const SparseWaveletLab = lazy(() => import('./components/SparseWaveletLab').then((m) => ({ default: m.SparseWaveletLab })));
const StochasticQuantLab = lazy(() => import('./components/StochasticQuantLab').then((m) => ({ default: m.StochasticQuantLab })));
const TensorRelativityLab = lazy(() => import('./components/TensorRelativityLab').then((m) => ({ default: m.TensorRelativityLab })));
const VariationalLab = lazy(() => import('./components/VariationalLab').then((m) => ({ default: m.VariationalLab })));

function encodeSharePayload(obj: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let bin = '';
  bytes.forEach((b) => {
    bin += String.fromCharCode(b);
  });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeSharePayload<T>(b64url: string): T | null {
  try {
    const pad = b64url.length % 4 === 0 ? '' : '='.repeat(4 - (b64url.length % 4));
    const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/') + pad;
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return JSON.parse(new TextDecoder().decode(bytes)) as T;
  } catch {
    return null;
  }
}

const QUICK_PROMPTS = [
  'solve x^2 - 5x + 6 = 0',
  'integrate sin(x)^2 from 0 to pi',
  'plot3d sin(sqrt(x^2 + y^2))',
  'balance Fe + O2 -> Fe2O3',
  'distance from Tokyo to New York',
  'compare India vs Japan',
];

type WorkbenchView =
  | 'none'
  | 'circuits'
  | 'physics'
  | 'linalg'
  | 'mathlab'
  | 'research'
  | 'pde'
  | 'qcircuit'
  | 'control'
  | 'tensor'
  | 'neural'
  | 'notebook'
  | 'chem'
  | 'qec'
  | 'variational'
  | 'stochastic'
  | 'biophysics'
  | 'simplex'
  | 'sparse';

type FrontierRouteId = Exclude<WorkbenchView, 'none' | 'circuits' | 'physics' | 'linalg' | 'mathlab' | 'research'>;

interface FrontierRouteItem {
  id: FrontierRouteId;
  label: string;
  tag: string;
  desc: string;
}

const FRONTIER_RAW: FrontierRouteItem[] = [
  { id: 'chem', label: '3D VSEPR & Titration', tag: 'Chemistry Lab', desc: 'Rotatable 3D molecules & exact pH equilibrium indicator curve' },
  { id: 'biophysics', label: 'Biophysics & Turing', tag: 'HH Neuron / Morphogenesis', desc: 'Hodgkin-Huxley action potentials & Gray-Scott Turing patterns' },
  { id: 'sparse', label: 'Compressive L₁ & Wavelets', tag: 'FISTA / Morlet CWT', desc: 'Sub-Nyquist L₁ sparse recovery & time-frequency scalograms' },
  { id: 'control', label: 'Control & Audio DSP', tag: 's-Plane / Bode / Synth', desc: 'Draggable poles/zeros, Nyquist & WebAudio Biquad filter' },
  { id: 'simplex', label: 'Convex LP & Max-Flow', tag: 'Simplex / Markowitz', desc: 'Tableau vertex stepper, KKT efficient frontier & min-cut flows' },
  { id: 'notebook', label: 'Mind Notebook Kernel', tag: 'Chained Worksheets', desc: 'Connected multi-cell SymPy calculus & interactive LaTeX plots' },
  { id: 'qcircuit', label: 'Multi-Qubit Composer', tag: '2–4 Qubits / Density ρ', desc: 'Bell, GHZ, Grover, Deutsch-Jozsa & Von Neumann entropy' },
  { id: 'neural', label: 'Neural Net & Backprop', tag: 'MLP / 2D Manifold', desc: 'Live Adam training on Spiral/XOR manifolds & gradient norms' },
  { id: 'pde', label: 'PDE & Fluid Tunnel', tag: 'CFD / Heat / Chladni', desc: '2D Navier-Stokes vortex street, Heat diffusion & Chladni sand' },
  { id: 'qec', label: 'Quantum Error Correction', tag: 'Kraus / Surface Code', desc: 'Decoherence Bloch shrinkage & 3×3 stabilizer syndrome decoder' },
  { id: 'stochastic', label: 'Stochastic & Options', tag: 'SDE / Black-Scholes', desc: 'Itô ensembles vs Fokker-Planck & 3D option Greeks surface' },
  { id: 'tensor', label: 'Tensor & Relativity', tag: 'GR / SymPy Geodesics', desc: 'Metric g_μν, Christoffel, Riemann, Einstein & black hole rays' },
  { id: 'variational', label: 'Variational & Schrödinger', tag: 'Euler-Lagrange / SciPy', desc: 'SymPy Noether laws & arbitrary 1D potential eigensolver' },
];

const FRONTIER_ROUTES: FrontierRouteItem[] = [...FRONTIER_RAW].sort((a, b) => a.label.localeCompare(b.label));

export default function App() {
  const [query, setQuery] = useState('');
  const [precision, setPrecision] = useState<15 | 50 | 100>(50);
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [showKeyboard, setShowKeyboard] = useState<boolean>(false);
  const [pillars, setPillars] = useState<Pillar[]>([]);
  const [topicDetails, setTopicDetails] = useState<Record<string, TopicDetail>>({});
  const [topicAliases, setTopicAliases] = useState<Record<string, string>>({});
  const [activeTopicId, setActiveTopicId] = useState<string | null>(null);
  const [lastTopicId, setLastTopicId] = useState<string | null>(null);
  const [activeWorkbench, setActiveWorkbench] = useState<WorkbenchView>('none');
  const [showFrontiersMenu, setShowFrontiersMenu] = useState<boolean>(false);
  const [frontierFilter, setFrontierFilter] = useState<string>('');
  const [sharedCircuit, setSharedCircuit] = useState<{ name: string; components: CircuitComponent[] } | null>(null);
  const [copiedQueryLink, setCopiedQueryLink] = useState<boolean>(false);
  const [isOffline, setIsOffline] = useState<boolean>(typeof navigator !== 'undefined' ? !navigator.onLine : false);
  const [showCalculator, setShowCalculator] = useState<boolean>(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggest, setShowSuggest] = useState<boolean>(false);
  const [result, setResult] = useState<ComputeResult | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [history, setHistory] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('mind_history') || '[]');
    } catch {
      return [];
    }
  });
  const [pins, setPins] = useState<PinnedNote[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('mind_pins') || '[]');
    } catch {
      return [];
    }
  });
  const [labModal, setLabModal] = useState<{ open: boolean; tab: 'quiz' | 'notebook' | 'flashcards' }>({
    open: false,
    tab: 'quiz',
  });

  const inputRef = useRef<HTMLInputElement | null>(null);
  const frontiersMenuRef = useRef<HTMLDivElement | null>(null);
  const lastHashQueryRef = useRef<string>('');

  useEffect(() => {
    const onDocDown = (e: MouseEvent) => {
      if (frontiersMenuRef.current && !frontiersMenuRef.current.contains(e.target as Node)) {
        setShowFrontiersMenu(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowFrontiersMenu(false);
        setShowSuggest(false);
        setShowCalculator(false);
        setLabModal((m) => ({ ...m, open: false }));
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onDocDown);
    document.addEventListener('click', onDocDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDocDown);
      document.removeEventListener('click', onDocDown);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  useEffect(() => {
    const goOn = () => setIsOffline(false);
    const goOff = () => setIsOffline(true);
    window.addEventListener('online', goOn);
    window.addEventListener('offline', goOff);
    return () => {
      window.removeEventListener('online', goOn);
      window.removeEventListener('offline', goOff);
    };
  }, []);

  useEffect(() => {
    fetch('/api/examples')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.pillars)) setPillars(data.pillars);
        if (data.topic_details) setTopicDetails(data.topic_details);
        if (data.topic_aliases) setTopicAliases(data.topic_aliases);
      })
      .catch(() => {});
  }, []);

  const runCompute = useCallback(
    async (rawQuery: string, customPrecision?: number) => {
      const q = rawQuery.trim();
      if (!q) return;
      setQuery(q);
      setShowSuggest(false);
      setActiveTopicId(null);
      setActiveWorkbench('none');
      setLoading(true);
      setErrorMsg(null);
      lastHashQueryRef.current = q;
      window.location.hash = `#/q=${encodeURIComponent(q)}`;
      try {
        const resp = await fetch('/api/compute', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: q, precision: customPrecision ?? precision }),
        });
        if (!resp.ok) throw new Error('Computation failed');
        const data: ComputeResult = await resp.json();
        setResult(data);
        setHistory((prev) => {
          const next = [q, ...prev.filter((item) => item !== q)].slice(0, 12);
          localStorage.setItem('mind_history', JSON.stringify(next));
          return next;
        });
      } catch {
        setErrorMsg('Unable to reach Mind computation kernel. Ensure the FastAPI backend is running.');
      } finally {
        setLoading(false);
      }
    },
    [precision]
  );

  // Support URL hash navigation + shareable permalinks (#/circuits, #/circuits?c=..., #/physics, #/linalg, #/data, #/q=...)
  useEffect(() => {
    const syncFromHash = () => {
      setShowFrontiersMenu(false);
      const h = window.location.hash;
      if (h.startsWith('#/circuits')) {
        const qIdx = h.indexOf('?c=');
        if (qIdx >= 0) {
          const payload = decodeSharePayload<{ name: string; components: CircuitComponent[] }>(h.slice(qIdx + 3));
          if (payload && Array.isArray(payload.components)) setSharedCircuit(payload);
        }
        setActiveWorkbench('circuits');
        setActiveTopicId(null);
        setResult(null);
        return;
      }
      if (
        h === '#/physics' ||
        h === '#/linalg' ||
        h === '#/mathlab' ||
        h === '#/research' ||
        h === '#/pde' ||
        h === '#/qcircuit' ||
        h === '#/control' ||
        h === '#/tensor' ||
        h === '#/neural' ||
        h === '#/notebook' ||
        h === '#/chem' ||
        h === '#/qec' ||
        h === '#/variational' ||
        h === '#/stochastic' ||
        h === '#/biophysics' ||
        h === '#/simplex' ||
        h === '#/sparse'
      ) {
        setActiveWorkbench(h.slice(2) as WorkbenchView);
        setActiveTopicId(null);
        setResult(null);
        return;
      }
      if (h.startsWith('#/q=')) {
        const decoded = decodeURIComponent(h.slice(4));
        if (decoded && decoded !== lastHashQueryRef.current) {
          runCompute(decoded);
        }
        return;
      }
      setActiveWorkbench('none');
      const m = h.match(/^#\/examples\/[^/]+\/([^/?#]+)/);
      if (m) {
        const rawId = m[1];
        const resolved = topicAliases[rawId] || rawId;
        if (topicDetails[resolved]) {
          setActiveTopicId(resolved);
          setLastTopicId(resolved);
          setResult(null);
        }
      } else if (h === '' || h === '#/') {
        setActiveTopicId(null);
      }
    };
    syncFromHash();
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, [topicDetails, topicAliases, runCompute]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setSuggestions([]);
      return;
    }
    const timer = window.setTimeout(() => {
      fetch(`/api/suggest?q=${encodeURIComponent(trimmed)}`)
        .then((r) => r.json())
        .then((d) => {
          if (Array.isArray(d.suggestions)) setSuggestions(d.suggestions);
        })
        .catch(() => {});
    }, 120);
    return () => window.clearTimeout(timer);
  }, [query]);

  const openTopic = useCallback(
    (topicId: string) => {
      const resolved = topicAliases[topicId] || topicId;
      const detail = topicDetails[resolved];
      if (!detail) return;
      setResult(null);
      setActiveWorkbench('none');
      setActiveTopicId(resolved);
      setLastTopicId(resolved);
      window.location.hash = `#/examples/${detail.pillar_id}/${resolved}`;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [topicAliases, topicDetails]
  );

  const openWorkbench = useCallback((wb: Exclude<WorkbenchView, 'none'>) => {
    setResult(null);
    setActiveTopicId(null);
    setShowFrontiersMenu(false);
    if (wb === 'circuits') setSharedCircuit(null);
    setActiveWorkbench(wb);
    window.location.hash = `#/${wb}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openCircuitLab = useCallback(() => openWorkbench('circuits'), [openWorkbench]);

  const copyShareUrl = useCallback((hashStr?: string) => {
    const targetHash = hashStr ?? window.location.hash;
    if (hashStr) window.location.hash = hashStr;
    const fullUrl = `${window.location.origin}${window.location.pathname}${targetHash}`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(fullUrl).catch(() => {});
    }
  }, []);

  const goHome = useCallback(() => {
    setResult(null);
    setActiveTopicId(null);
    setLastTopicId(null);
    setActiveWorkbench('none');
    lastHashQueryRef.current = '';
    window.location.hash = '#/';
  }, []);

  const handleFillQuery = (qText: string) => {
    setQuery(qText);
    window.setTimeout(() => inputRef.current?.focus(), 0);
  };

  const handleSurprise = async () => {
    setLoading(true);
    setActiveTopicId(null);
    try {
      const resp = await fetch('/api/surprise');
      const data = await resp.json();
      if (data.query && data.result) {
        setQuery(data.query);
        setResult(data.result);
      }
    } catch {
      runCompute(QUICK_PROMPTS[Math.floor(Math.random() * QUICK_PROMPTS.length)]);
    } finally {
      setLoading(false);
    }
  };

  const insertSnippet = (snippet: string) => {
    const el = inputRef.current;
    if (!el) {
      setQuery((q) => q + snippet);
      return;
    }
    const start = el.selectionStart ?? query.length;
    const end = el.selectionEnd ?? query.length;
    const next = query.slice(0, start) + snippet + query.slice(end);
    setQuery(next);
    window.setTimeout(() => {
      el.focus();
      const pos = start + snippet.length;
      el.setSelectionRange(pos, pos);
    }, 0);
  };

  const togglePinPod = (pod: Pod) => {
    if (!result) return;
    const id = `${result.query}::${pod.id}`;
    setPins((prev) => {
      const exists = prev.some((p) => p.id === id);
      const next = exists
        ? prev.filter((p) => p.id !== id)
        : [
            {
              id,
              query: result.query,
              domain: result.domain,
              title: pod.title,
              primary: pod.primary,
              latex: pod.latex,
              timestamp: new Date().toISOString(),
            },
            ...prev,
          ];
      localStorage.setItem('mind_pins', JSON.stringify(next));
      return next;
    });
  };

  const removePin = (id: string) => {
    setPins((prev) => {
      const next = prev.filter((p) => p.id !== id);
      localStorage.setItem('mind_pins', JSON.stringify(next));
      return next;
    });
  };

  const activeTopicDetail = activeTopicId ? topicDetails[activeTopicId] : null;
  const lastTopicDetail = lastTopicId ? topicDetails[lastTopicId] : null;

  return (
    <div className="mind-app">
      {/* Top Academic Navigation Bar */}
      <header className="mind-topbar">
        <div className="topbar-inner">
          <button type="button" className="brand-btn" onClick={() => { goHome(); setQuery(''); }}>
            <svg className="brand-mark" viewBox="0 0 36 36" aria-hidden="true">
              <polygon
                points="18,2 32,10 32,26 18,34 4,26 4,10"
                fill="none"
                stroke="#e11d48"
                strokeWidth="2.2"
              />
              <path
                d="M11 23V13l7 6 7-6v10"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="brand-name">Mind</span>
          </button>

          <nav className="topbar-nav" aria-label="Primary Features">
            <button type="button" className="nav-link" onClick={goHome}>
              Topics
            </button>
            <button
              type="button"
              className={`nav-link ${activeWorkbench === 'circuits' ? 'nav-active' : ''}`}
              onClick={openCircuitLab}
              title="367 Falstad Circuits, Bode Plotter, Logic Analyzer, KCL, SPICE & Quests"
            >
              <Cpu size={14} />
              <span>Circuits</span>
            </button>
            <button
              type="button"
              className={`nav-link ${activeWorkbench === 'physics' ? 'nav-active' : ''}`}
              onClick={() => openWorkbench('physics')}
              title="RK4 Gravity/3-Body/Lensing, EM Cyclotron, Quantum Tunneling, Optics & Gas Kinetics"
            >
              <Atom size={14} />
              <span>Physics</span>
            </button>
            <button
              type="button"
              className={`nav-link ${activeWorkbench === 'linalg' ? 'nav-active' : ''}`}
              onClick={() => openWorkbench('linalg')}
              title="Matrix Transformation Morph, RREF/Eigen/SVD & Argand Conformal Maps"
            >
              <Grid size={14} />
              <span>Linear</span>
            </button>
            <button
              type="button"
              className={`nav-link ${activeWorkbench === 'mathlab' ? 'nav-active' : ''}`}
              onClick={() => openWorkbench('mathlab')}
              title="Vector Calculus, Newton & Gradient Descent, Graphs/K-Map/RSA, Markov/CLT"
            >
              <Sigma size={14} />
              <span>Math+</span>
            </button>
            <button
              type="button"
              className="nav-link"
              onClick={() => runCompute('world atlas')}
              title="Interactive 3D Orthographic Globe, Solar Terminator & Sovereign Atlas"
            >
              <Globe size={14} />
              <span>Globe</span>
            </button>
            <button
              type="button"
              className={`nav-link ${activeWorkbench === 'research' ? 'nav-active' : ''}`}
              onClick={() => openWorkbench('research')}
              title="Ongoing Research: Riemann/Collatz, Chaos, Bloch Sphere, GW Chirp & Live arXiv"
            >
              <Microscope size={14} />
              <span>Research</span>
            </button>
            <div className="frontiers-dropdown-wrap" ref={frontiersMenuRef}>
              <button
                type="button"
                className={`nav-link ${FRONTIER_ROUTES.some((f) => f.id === activeWorkbench) ? 'nav-active' : ''}`}
                aria-expanded={showFrontiersMenu}
                onClick={() => setShowFrontiersMenu((v) => !v)}
                title="Frontier Research Modules (A–Z)"
              >
                <Sparkles size={14} />
                <span>Frontiers</span>
                <ChevronDown size={13} />
              </button>
              {showFrontiersMenu && (
                <div className="frontiers-dropdown-menu" role="menu" aria-label="Frontier Research Labs (Ascending A-Z)">
                  {FRONTIER_ROUTES.map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      role="menuitem"
                      className={`frontiers-dropdown-item ${activeWorkbench === item.id ? 'active' : ''}`}
                      onClick={() => openWorkbench(item.id)}
                    >
                      <span className="f-drop-left">
                        <span className="f-drop-num">{String(idx + 1).padStart(2, '0')}</span>
                        <span className="f-drop-title">{item.label}</span>
                      </span>
                      <span className="f-drop-tag">{item.tag}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button
              type="button"
              className="nav-link"
              onClick={() => setShowCalculator(true)}
            >
              <Calculator size={14} />
              <span>Calc</span>
            </button>
            <button
              type="button"
              className="nav-link"
              onClick={() => setLabModal({ open: true, tab: 'quiz' })}
            >
              <Compass size={14} />
              <span>Study</span>
            </button>
            <button
              type="button"
              className="nav-link"
              onClick={() => setLabModal({ open: true, tab: 'notebook' })}
            >
              <BookMarked size={14} />
              <span>Notes ({pins.length})</span>
            </button>
          </nav>

          <div className="topbar-controls">
            <label className="precision-select-wrap" title="Floating-point decimal digits">
              <span>Precision</span>
              <select
                value={precision}
                onChange={(e) => {
                  const p = Number(e.target.value) as 15 | 50 | 100;
                  setPrecision(p);
                  if (result?.query) runCompute(result.query, p);
                }}
              >
                <option value={15}>15 digits</option>
                <option value={50}>50 digits</option>
                <option value={100}>100 digits</option>
              </select>
            </label>

            <button
              type="button"
              className="theme-btn"
              onClick={() => setDarkMode((d) => !d)}
              title={darkMode ? 'Switch to light paper theme' : 'Switch to dark theme'}
              aria-label="Toggle color theme"
            >
              {darkMode ? <Sun size={17} /> : <Moon size={17} />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mind-main">
        {isOffline && (
          <div className="offline-pill" role="status">
            Offline Mode — Cached Shell, Physics Sandbox, Scientific Calculator &amp; 367 Circuit Labs Active
          </div>
        )}
        {/* Hero / Search Header */}
        <section className={`hero-section ${result || activeTopicDetail || activeWorkbench !== 'none' ? 'compact' : ''}`}>
          {!result && !activeTopicDetail && activeWorkbench === 'none' && (
            <div className="hero-heading-block">
              <div className="hero-badge-row">
                <span className="hero-genz-pill">
                  <Sparkles size={12} /> Symbolic Engine · 3D Physics · 367 Circuits · Quantum Labs
                </span>
              </div>
              <h1 className="hero-title">Mind</h1>
              <p className="hero-subtitle">
                Computational intelligence workbench — exact symbolic math, quantum labs, circuits, simulation physics, and 3D world globe.
              </p>
            </div>
          )}

          <div className="search-shell">
            <form
              className="search-bar"
              onSubmit={(e) => {
                e.preventDefault();
                runCompute(query);
              }}
            >
              <input
                ref={inputRef}
                type="text"
                className="search-input"
                value={query}
                onFocus={() => setShowSuggest(true)}
                onBlur={() => window.setTimeout(() => setShowSuggest(false), 180)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setShowSuggest(true);
                }}
                placeholder="Enter an equation, integral, country, reaction, or unit conversion…"
                aria-label="Compute in Mind"
              />

              <button
                type="button"
                className={`bar-icon-btn ${showKeyboard ? 'active' : ''}`}
                onClick={() => setShowKeyboard((k) => !k)}
                title="Toggle Math Input Palette"
              >
                <Keyboard size={18} />
                <span className="hide-sm">Math Input</span>
              </button>

              <button
                type="button"
                className="bar-icon-btn"
                onClick={() => setShowCalculator(true)}
                title="Open Scientific Calculator & Formula Sheet"
              >
                <Calculator size={18} />
                <span className="hide-sm">Calc</span>
              </button>

              <button
                type="button"
                className="bar-icon-btn"
                onClick={handleSurprise}
                title="Try a random query"
              >
                <Dices size={18} />
              </button>

              <button type="submit" className="compute-btn" disabled={loading} title="Compute">
                <Equal size={20} />
              </button>
            </form>

            {showSuggest && suggestions.length > 0 && (
              <ul className="suggest-dropdown" role="listbox">
                {suggestions.map((s) => (
                  <li key={s}>
                    <button
                      type="button"
                      className="suggest-item"
                      onMouseDown={() => runCompute(s)}
                    >
                      <span className="mono">{s}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {showKeyboard && (
              <MathKeyboard onInsert={insertSnippet} onClear={() => setQuery('')} />
            )}

            {!result && !activeTopicDetail && activeWorkbench === 'none' && (
              <div className="quick-prompts">
                <span className="qp-label">Examples:</span>
                {QUICK_PROMPTS.map((qp) => (
                  <button
                    key={qp}
                    type="button"
                    className="qp-chip mono"
                    onClick={() => runCompute(qp)}
                  >
                    {qp}
                  </button>
                ))}
              </div>
            )}

            {history.length > 0 && !result && !activeTopicDetail && activeWorkbench === 'none' && (
              <div className="history-strip">
                <History size={13} />
                <span>Recent:</span>
                {history.slice(0, 5).map((h) => (
                  <button
                    key={h}
                    type="button"
                    className="history-chip"
                    onClick={() => runCompute(h)}
                  >
                    {h}
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {errorMsg && <div className="error-banner">{errorMsg}</div>}

        {loading && (
          <div className="loading-pods">
            <div className="spinner" />
            <span>Computing exact result…</span>
          </div>
        )}

        {/* Result Pods View */}
        {result && !loading && (
          <section className="results-workspace" aria-label="Computation Results">
            <div className="results-meta-bar">
              <div className="results-back-group">
                <button type="button" className="back-topics-btn" onClick={goHome}>
                  <ArrowLeft size={15} />
                  <span>All Topics</span>
                </button>
                {lastTopicDetail && (
                  <button
                    type="button"
                    className="back-topics-btn"
                    onClick={() => openTopic(lastTopicDetail.id)}
                  >
                    <ArrowLeft size={15} />
                    <span>{lastTopicDetail.title}</span>
                  </button>
                )}
              </div>
              <div className="results-meta-right">
                <button
                  type="button"
                  className="back-topics-btn"
                  onClick={() => {
                    copyShareUrl(`#/q=${encodeURIComponent(result.query)}`);
                    setCopiedQueryLink(true);
                    window.setTimeout(() => setCopiedQueryLink(false), 1800);
                  }}
                >
                  <Share2 size={14} />
                  <span>{copiedQueryLink ? 'Link Copied!' : 'Share Result'}</span>
                </button>
                <span className={`domain-badge accent-bg-${result.accent}`}>{result.domain}</span>
              </div>
            </div>

            <div className="interpretation-card">
              <div className="interp-label">Input Interpretation</div>
              <div className="interp-row">
                <div className="interp-text">{result.input_interpretation}</div>
                {result.input_latex && (
                  <div className="interp-latex">
                    <MathText latex={result.input_latex} />
                  </div>
                )}
              </div>
            </div>

            <div className="pods-column">
              {result.pods.map((pod) => (
                <PodCard
                  key={pod.id}
                  pod={pod}
                  accent={result.accent}
                  query={result.query}
                  domain={result.domain}
                  darkMode={darkMode}
                  isPinned={pins.some((p) => p.id === `${result.query}::${pod.id}`)}
                  onPin={togglePinPod}
                  onRunQuery={runCompute}
                />
              ))}
            </div>

            {result.suggestions && result.suggestions.length > 0 && (
              <div className="related-box">
                <div className="related-title">Related Queries</div>
                <div className="quick-prompts">
                  {result.suggestions.map((s) => (
                    <button
                      key={s}
                      type="button"
                      className="qp-chip mono"
                      onClick={() => runCompute(s)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {!result && !loading && activeWorkbench !== 'none' && (
          <WorkspaceErrorBoundary onReset={goHome}>
            <Suspense
              fallback={
                <div className="loading-pods">
                  <div className="spinner" />
                  <span>Loading interactive lab…</span>
                </div>
              }
            >
              {activeWorkbench === 'circuits' && (
                <CircuitSimulator
                  onSolveInMind={runCompute}
                  initialSharedCircuit={sharedCircuit}
                  onShareCircuit={(name, cList) => {
                    const slim = cList.map((c) => ({ ...c, prevCurrent: undefined, prevVoltage: undefined, pinVoltages: undefined }));
                    const encoded = encodeSharePayload({ name, components: slim });
                    copyShareUrl(`#/circuits?c=${encoded}`);
                  }}
                />
              )}

              {activeWorkbench === 'physics' && (
                <PhysicsLab onSolveInMind={runCompute} onShareLink={() => copyShareUrl('#/physics')} />
              )}

              {activeWorkbench === 'linalg' && (
                <LinearAlgebraStudio onSolveInMind={runCompute} onShareLink={() => copyShareUrl('#/linalg')} />
              )}

              {activeWorkbench === 'mathlab' && (
                <MathFrontiersLab
                  darkMode={darkMode}
                  onSolveInMind={runCompute}
                  onOpenCircuitWithComponents={(name, components) => {
                    setSharedCircuit({ name, components });
                    setActiveWorkbench('circuits');
                    window.location.hash = '#/circuits';
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  onShareLink={() => copyShareUrl('#/mathlab')}
                />
              )}

              {activeWorkbench === 'research' && (
                <ResearchHub
                  darkMode={darkMode}
                  onSolveInMind={runCompute}
                  onPinCitation={(title, domain, qText, summary) => {
                    const id = `arxiv::${title.slice(0, 32)}`;
                    setPins((prev) => {
                      if (prev.some((p) => p.id === id)) return prev;
                      const next: PinnedNote[] = [
                        { id, query: qText, domain: `arXiv (${domain})`, title, primary: summary, timestamp: new Date().toISOString() },
                        ...prev,
                      ];
                      localStorage.setItem('mind_pins', JSON.stringify(next));
                      return next;
                    });
                  }}
                  onShareLink={() => copyShareUrl('#/research')}
                />
              )}

              {activeWorkbench === 'pde' && <PdeFluidLab darkMode={darkMode} />}
              {activeWorkbench === 'qcircuit' && <QuantumCircuitLab darkMode={darkMode} />}
              {activeWorkbench === 'control' && <ControlDspLab darkMode={darkMode} />}
              {activeWorkbench === 'tensor' && <TensorRelativityLab darkMode={darkMode} />}
              {activeWorkbench === 'neural' && <NeuralNetLab darkMode={darkMode} />}
              {activeWorkbench === 'notebook' && <NotebookWorksheet darkMode={darkMode} />}
              {activeWorkbench === 'chem' && <ChemistryAdvancedLab darkMode={darkMode} />}
              {activeWorkbench === 'qec' && <QecLab darkMode={darkMode} />}
              {activeWorkbench === 'variational' && <VariationalLab darkMode={darkMode} />}
              {activeWorkbench === 'stochastic' && <StochasticQuantLab darkMode={darkMode} />}
              {activeWorkbench === 'biophysics' && <BiophysicsLab darkMode={darkMode} />}
              {activeWorkbench === 'simplex' && <ConvexSimplexLab darkMode={darkMode} />}
              {activeWorkbench === 'sparse' && <SparseWaveletLab darkMode={darkMode} />}
            </Suspense>
          </WorkspaceErrorBoundary>
        )}

        {/* Dedicated Topic Detail Page (Wolfram|Alpha /examples/... replica) */}
        {!result && !loading && activeWorkbench === 'none' && activeTopicDetail && (
          <TopicDetailPage
            detail={activeTopicDetail}
            pillars={pillars}
            topicDetailsMap={topicDetails}
            topicAliases={topicAliases}
            onBackHome={goHome}
            onSelectTopic={openTopic}
            onRunQuery={runCompute}
            onFillQuery={handleFillQuery}
            onOpenCircuitLab={openCircuitLab}
          />
        )}

        {/* Home Fun-and-Learn Featured Labs + 4-Column Category Grid */}
        {!result && !loading && !activeTopicDetail && activeWorkbench === 'none' && (
          <>
            <section className="interactive-labs-strip labs-six-grid" aria-label="Reference Workbenches">
              <button type="button" className="lab-spotlight-card lab-circuit" onClick={openCircuitLab}>
                <div className="lab-card-tag">Circuit Workbench</div>
                <div className="lab-card-title">Circuit Simulator</div>
                <div className="lab-card-desc">367 Falstad circuits, Bode Plotter, Logic Analyzer, KCL/Thevenin, SPICE &amp; 14 Quests</div>
              </button>
              <button type="button" className="lab-spotlight-card lab-series" onClick={() => openWorkbench('physics')}>
                <div className="lab-card-tag">Mechanics, EM &amp; Quantum</div>
                <div className="lab-card-title">Physics &amp; Chaos Lab</div>
                <div className="lab-card-desc">3-Body &amp; Black Hole lensing, Cyclotron, Quantum tunneling, Optics prism &amp; Gas kinetics</div>
              </button>
              <button type="button" className="lab-spotlight-card lab-timeseries" onClick={() => openWorkbench('mathlab')}>
                <div className="lab-card-tag">Vector, Optim &amp; Discrete</div>
                <div className="lab-card-title">Math Frontiers Studio</div>
                <div className="lab-card-desc">Vector ∇f/div/curl, Newton/Gradient Descent, Graph Dijkstra/MST, K-Map, RSA &amp; Markov</div>
              </button>
              <button type="button" className="lab-spotlight-card lab-quantum" onClick={() => openWorkbench('linalg')}>
                <div className="lab-card-tag">Matrices &amp; Complex</div>
                <div className="lab-card-title">Linear Algebra Studio</div>
                <div className="lab-card-desc">Animated coordinate warps, SymPy RREF steps, eigenvalues, SVD &amp; Argand conformal maps</div>
              </button>
              <button type="button" className="lab-spotlight-card lab-timeseries" onClick={() => runCompute('world atlas')}>
                <div className="lab-card-tag">3D Orthographic Atlas</div>
                <div className="lab-card-title">3D World Globe &amp; Atlas</div>
                <div className="lab-card-desc">Interactive spinning 3D globe, live UTC day/night terminator, geodesics &amp; nations</div>
              </button>
              <button type="button" className="lab-spotlight-card lab-series" onClick={() => openWorkbench('research')}>
                <div className="lab-card-tag">Frontiers &amp; Literature</div>
                <div className="lab-card-title">Ongoing Research Hub</div>
                <div className="lab-card-desc">Riemann critical line, Collatz, Lorenz chaos, Bloch qubit gates, GW chirp &amp; live arXiv</div>
              </button>
            </section>

            <div className="frontier-shelf-header">
              <div>
                <h2 className="frontier-shelf-title">Research Frontiers (A–Z)</h2>
                <p className="frontier-shelf-sub">13 specialized computational studios built for graduate math, physics, quantum &amp; ML</p>
              </div>
              <div className="frontier-filter-box">
                <Search size={14} />
                <input
                  type="text"
                  value={frontierFilter}
                  onChange={(e) => setFrontierFilter(e.target.value)}
                  placeholder="Filter frontiers..."
                  aria-label="Filter research frontier modules"
                />
              </div>
            </div>

            <section className="interactive-labs-strip labs-frontiers-grid" aria-label="Advanced Frontier Modules">
              {FRONTIER_ROUTES.filter(
                (item) =>
                  !frontierFilter.trim() ||
                  item.label.toLowerCase().includes(frontierFilter.toLowerCase()) ||
                  item.tag.toLowerCase().includes(frontierFilter.toLowerCase()),
              ).map((item) => (
                <button key={item.id} type="button" className="lab-spotlight-card lab-quantum" onClick={() => openWorkbench(item.id)}>
                  <div className="lab-card-tag">{item.tag}</div>
                  <div className="lab-card-title">{item.label}</div>
                  <div className="lab-card-desc">{item.desc}</div>
                </button>
              ))}
            </section>

            {pillars.length > 0 && (
              <CategoryGrid
                pillars={pillars}
                onSelectTopic={openTopic}
                onRunQuery={runCompute}
              />
            )}
          </>
        )}
      </main>

      <footer className="mind-footer">
        <div className="footer-grid">
          <div className="footer-brand-col">
            <div className="footer-brand-row">
              <strong>Mind</strong>
              <span className="footer-sub">Computational Knowledge &amp; Simulation</span>
            </div>
            <p className="footer-blurb">
              Symbolic algebra, arbitrary-precision math, interactive physics, quantum labs &amp; 367 circuits built for modern study and research.
            </p>
            <button
              type="button"
              className="footer-globe-btn"
              onClick={() => runCompute('world atlas')}
              title="Open interactive 3D World Globe & Solar Terminator Atlas"
            >
              <Globe size={16} className="footer-globe-spin" />
              <span>3D World Globe &amp; Atlas</span>
            </button>
          </div>

          <div className="footer-links-col">
            <h4>Explore</h4>
            <button type="button" onClick={goHome}>All Knowledge Topics</button>
            <button type="button" onClick={() => openTopic('elementary-math')}>Elementary Math</button>
            <button type="button" onClick={() => openTopic('calculus')}>Calculus &amp; Series</button>
            <button type="button" onClick={() => openTopic('physics')}>Physics &amp; Quantum</button>
          </div>

          <div className="footer-links-col">
            <h4>Interactive Labs</h4>
            <button type="button" onClick={openCircuitLab}>Circuit Simulator (367+)</button>
            <button type="button" onClick={() => openWorkbench('physics')}>Physics &amp; Chaos Lab</button>
            <button type="button" onClick={() => openWorkbench('mathlab')}>Math Frontiers Studio</button>
            <button type="button" onClick={() => runCompute('world atlas')}>Vector World Globe</button>
            <button type="button" onClick={() => openWorkbench('research')}>Research &amp; Frontiers</button>
          </div>

          <div className="footer-contact-col">
            <h4>Creator</h4>
            <div className="footer-creator-name">Saifuddin Farooqui</div>
            <a
              href="mailto:farooquimohmmedsaifuddin@gmail.com"
              className="footer-email-logo-only"
              title="Email Saifuddin Farooqui"
              aria-label="Send email to Saifuddin Farooqui"
            >
              <span className="email-logo-circle">
                <Mail size={18} />
              </span>
            </a>
          </div>
        </div>

        <div className="footer-bottom">
          <span>Mind Engine • SymPy • mpmath • SciPy • MNA Circuit Solver</span>
          <span>Crafted by Saifuddin Farooqui</span>
        </div>
      </footer>

      <ScientificCalculator
        isOpen={showCalculator}
        onClose={() => setShowCalculator(false)}
        onComputeInMind={runCompute}
      />

      <StudyLabModal
        open={labModal.open}
        initialTab={labModal.tab}
        pins={pins}
        onClose={() => setLabModal((m) => ({ ...m, open: false }))}
        onRemovePin={removePin}
        onRunQuery={runCompute}
      />
    </div>
  );
}
