import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { MathText } from './MathText';
import { PlotlyChart } from './PlotlyChart';
import { Pod } from '../types';

interface VariationalLabProps {
  darkMode: boolean;
}

interface LagrangianAnalysis {
  coords: string[];
  lagrangian_latex: string;
  hamiltonian_latex: string;
  momenta_latex: string[];
  eom_latex: string[];
  cyclic_coords: string[];
  conserved_latex: string[];
  t: number[];
  q_traj: number[][];
  v_traj: number[][];
  energy: number[];
}

interface SchrodingerState {
  n: number;
  energy: number;
  psi: number[];
  prob: number[];
}

interface SchrodingerResult {
  potential_latex: string;
  x: number[];
  V: number[];
  states: SchrodingerState[];
}

const LAG_PRESETS = [
  {
    id: 'pendulum',
    name: 'Simple Pendulum',
    coords: 'theta',
    lagrangian: '0.5 * (theta_dot)**2 - 9.81 * (1 - cos(theta))',
    q0: '1.4',
    v0: '0.0',
  },
  {
    id: 'kepler_2d',
    name: 'Planar Central Force (Cyclic φ)',
    coords: 'r, phi',
    lagrangian: '0.5 * (r_dot**2 + r**2 * phi_dot**2) + 8.0 / r',
    q0: '2.2, 0.0',
    v0: '0.0, 1.05',
  },
  {
    id: 'coupled_osc',
    name: 'Coupled Oscillators',
    coords: 'x, y',
    lagrangian: '0.5*(x_dot**2 + y_dot**2) - 2.0*(x**2 + y**2 + (x - y)**2)',
    q0: '1.2, -0.2',
    v0: '0.0, 0.0',
  },
];

const SCHROD_PRESETS = [
  {
    id: 'double_well',
    name: 'Double Well (Tunneling)',
    potential: '0.35 * (x**2 - 4)**2',
    xmin: -4.2,
    xmax: 4.2,
  },
  {
    id: 'harmonic',
    name: 'Harmonic Oscillator',
    potential: '2.0 * x**2',
    xmin: -4.0,
    xmax: 4.0,
  },
  {
    id: 'morse',
    name: 'Asymmetric Morse Well',
    potential: '18 * (1 - exp(-0.7*(x + 0.8)))**2',
    xmin: -2.5,
    xmax: 5.5,
  },
  {
    id: 'periodic',
    name: 'Cosine Crystal Lattice',
    potential: '6.0 * (1 - cos(2.2 * x))',
    xmin: -5.0,
    xmax: 5.0,
  },
];

export const VariationalLab: React.FC<VariationalLabProps> = ({ darkMode }) => {
  const [subTab, setSubTab] = useState<'lagrangian' | 'schrodinger'>('lagrangian');

  // Lagrangian state
  const [coordsTxt, setCoordsTxt] = useState(LAG_PRESETS[1].coords);
  const [lagTxt, setLagTxt] = useState(LAG_PRESETS[1].lagrangian);
  const [q0Txt, setQ0Txt] = useState(LAG_PRESETS[1].q0);
  const [v0Txt, setV0Txt] = useState(LAG_PRESETS[1].v0);
  const [lagRes, setLagRes] = useState<LagrangianAnalysis | null>(null);
  const [lagErr, setLagErr] = useState<string | null>(null);
  const [lagLoading, setLagLoading] = useState(false);

  // Schrodinger state
  const [potTxt, setPotTxt] = useState(SCHROD_PRESETS[0].potential);
  const [xMin, setXMin] = useState(SCHROD_PRESETS[0].xmin);
  const [xMax, setXMax] = useState(SCHROD_PRESETS[0].xmax);
  const [showProbDensity, setShowProbDensity] = useState(true);
  const [schRes, setSchRes] = useState<SchrodingerResult | null>(null);
  const [schErr, setSchErr] = useState<string | null>(null);
  const [schLoading, setSchLoading] = useState(false);

  const runLagrangian = useCallback(async (cStr: string, lStr: string, qStr: string, vStr: string) => {
    setLagLoading(true);
    setLagErr(null);
    try {
      const coords = cStr.split(',').map((s) => s.trim()).filter(Boolean);
      const q0 = qStr.split(',').map((s) => Number(s.trim()) || 0);
      const v0 = vStr.split(',').map((s) => Number(s.trim()) || 0);
      const resp = await fetch('/api/variational/lagrangian', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ coords, lagrangian: lStr, q0, v0, t_max: 8.5 }),
      });
      const json = await resp.json();
      if (!resp.ok) setLagErr(json.error || 'Euler-Lagrange derivation error');
      else setLagRes(json as LagrangianAnalysis);
    } catch {
      setLagErr('Variational service offline.');
    } finally {
      setLagLoading(false);
    }
  }, []);

  const runSchrodinger = useCallback(async (pot: string, lo: number, hi: number) => {
    setSchLoading(true);
    setSchErr(null);
    try {
      const resp = await fetch('/api/variational/schrodinger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ potential: pot, xmin: lo, xmax: hi, num_states: 5 }),
      });
      const json = await resp.json();
      if (!resp.ok) setSchErr(json.error || 'Schrodinger eigensolver failed');
      else setSchRes(json as SchrodingerResult);
    } catch {
      setSchErr('Schrodinger solver offline.');
    } finally {
      setSchLoading(false);
    }
  }, []);

  useEffect(() => {
    runLagrangian(LAG_PRESETS[1].coords, LAG_PRESETS[1].lagrangian, LAG_PRESETS[1].q0, LAG_PRESETS[1].v0);
    runSchrodinger(SCHROD_PRESETS[0].potential, SCHROD_PRESETS[0].xmin, SCHROD_PRESETS[0].xmax);
  }, [runLagrangian, runSchrodinger]);

  const lagTrajPod: Pod | null = useMemo(() => {
    if (!lagRes || lagRes.t.length === 0) return null;
    const colors = ['#6366f1', '#10b981'];
    const traces: Record<string, unknown>[] = lagRes.coords.map((c, idx) => ({
      type: 'scatter',
      mode: 'lines',
      name: `${c}(t)`,
      x: lagRes.t,
      y: lagRes.q_traj[idx] ?? [],
      line: { color: colors[idx % colors.length], width: 2.5 },
    }));
    if (lagRes.energy.length > 0) {
      traces.push({
        type: 'scatter',
        mode: 'lines',
        name: 'Energy H(t)',
        x: lagRes.t,
        y: lagRes.energy,
        yaxis: 'y2',
        line: { color: '#f59e0b', width: 1.9, dash: 'dot' },
      });
    }
    return {
      id: 'var-traj',
      title: 'RK45 Generalized Coordinates & Hamiltonian Conservation',
      type: 'plotly',
      plot_kind: '2d',
      data: traces,
      layout: {
        height: 310,
        margin: { l: 48, r: 48, t: 22, b: 38 },
        xaxis: { title: 'Time t (s)' },
        yaxis: { title: 'Coordinate q(t)' },
        yaxis2: { title: 'Total Energy H', overlaying: 'y', side: 'right' },
      },
    };
  }, [lagRes]);

  const schPod: Pod | null = useMemo(() => {
    if (!schRes) return null;
    const palette = ['#3b82f6', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'];
    const maxVVis = Math.max(12, (schRes.states[schRes.states.length - 1]?.energy ?? 8) * 1.45);
    const vClipped = schRes.V.map((v) => Math.min(maxVVis, v));
    const traces: Record<string, unknown>[] = [
      {
        type: 'scatter',
        mode: 'lines',
        name: 'V(x)',
        x: schRes.x,
        y: vClipped,
        line: { color: darkMode ? '#94a3b8' : '#334155', width: 2.6 },
      },
    ];
    for (const st of schRes.states) {
      const col = palette[st.n % palette.length];
      const scale = 1.65;
      const yCurve = (showProbDensity ? st.prob : st.psi).map((val) => st.energy + val * scale);
      traces.push({
        type: 'scatter',
        mode: 'lines',
        name: `n=${st.n} (E=${st.energy.toFixed(2)})`,
        x: schRes.x,
        y: yCurve,
        line: { color: col, width: 2.1 },
      });
    }
    return {
      id: 'var-schrodinger',
      title: `Bound Energy Levels & ${showProbDensity ? '|ψₙ(x)|²' : 'ψₙ(x)'}`,
      type: 'plotly',
      plot_kind: '2d',
      data: traces,
      layout: {
        height: 360,
        margin: { l: 48, r: 20, t: 24, b: 38 },
        xaxis: { title: 'Position x' },
        yaxis: { title: 'Energy E / V(x)' },
      },
    };
  }, [darkMode, schRes, showProbDensity]);

  return (
    <section className="topic-page" style={{ animation: 'fadeIn 0.25s ease' }}>
      <div className="topic-hero-banner" style={{ borderLeft: '4px solid #6366f1' }}>
        <div>
          <span className="topic-category-label" style={{ color: '#6366f1' }}>
            Analytical Mechanics &amp; Spectral Quantum Mechanics
          </span>
          <h1 className="topic-title-main">Variational Mechanics &amp; Schrödinger Eigensolver</h1>
          <p className="topic-subtitle-text">
            Derive exact Euler-Lagrange equations, Noether cyclic conservation laws, and Legendre Hamiltonians symbolically in SymPy — or diagonalize arbitrary 1D quantum potentials V(x) in SciPy.
          </p>
        </div>
        <div className="topic-header-actions" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`filter-pill ${subTab === 'lagrangian' ? 'active' : ''}`}
            onClick={() => setSubTab('lagrangian')}
          >
            Euler-Lagrange &amp; Noether
          </button>
          <button
            type="button"
            className={`filter-pill ${subTab === 'schrodinger' ? 'active' : ''}`}
            onClick={() => setSubTab('schrodinger')}
          >
            1D Schrödinger Solver
          </button>
        </div>
      </div>

      {subTab === 'lagrangian' && (
        <div className="frontier-two-col">
          <div className="pod-card" style={{ padding: '16px' }}>
            <h3 style={{ marginTop: 0, marginBottom: '10px', fontSize: '0.98rem' }}>Lagrangian L(q, q_dot, t) Specification</h3>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '12px' }}>
              {LAG_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="btn-secondary-sm"
                  onClick={() => {
                    setCoordsTxt(p.coords);
                    setLagTxt(p.lagrangian);
                    setQ0Txt(p.q0);
                    setV0Txt(p.v0);
                    runLagrangian(p.coords, p.lagrangian, p.q0, p.v0);
                  }}
                >
                  {p.name}
                </button>
              ))}
            </div>

            <div style={{ display: 'grid', gap: '10px' }}>
              <label style={{ fontSize: '0.84rem' }}>
                Generalized Coordinates (use `_dot` suffix for velocities):
                <input type="text" value={coordsTxt} onChange={(e) => setCoordsTxt(e.target.value)} style={{ width: '100%', padding: '7px', marginTop: '3px', borderRadius: '8px', border: '1px solid var(--border)', fontFamily: 'monospace' }} />
              </label>
              <label style={{ fontSize: '0.84rem' }}>
                Lagrangian ℒ:
                <input type="text" value={lagTxt} onChange={(e) => setLagTxt(e.target.value)} style={{ width: '100%', padding: '7px', marginTop: '3px', borderRadius: '8px', border: '1px solid var(--border)', fontFamily: 'monospace' }} />
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <label style={{ fontSize: '0.84rem' }}>
                  Initial q(0):
                  <input type="text" value={q0Txt} onChange={(e) => setQ0Txt(e.target.value)} style={{ width: '100%', padding: '7px', marginTop: '3px', borderRadius: '8px', border: '1px solid var(--border)', fontFamily: 'monospace' }} />
                </label>
                <label style={{ fontSize: '0.84rem' }}>
                  Initial q_dot(0):
                  <input type="text" value={v0Txt} onChange={(e) => setV0Txt(e.target.value)} style={{ width: '100%', padding: '7px', marginTop: '3px', borderRadius: '8px', border: '1px solid var(--border)', fontFamily: 'monospace' }} />
                </label>
              </div>
              <button
                type="button"
                disabled={lagLoading}
                onClick={() => runLagrangian(coordsTxt, lagTxt, q0Txt, v0Txt)}
                style={{ padding: '9px', borderRadius: '8px', border: 'none', background: '#6366f1', color: '#fff', fontWeight: 700, cursor: lagLoading ? 'wait' : 'pointer' }}
              >
                {lagLoading ? 'Deriving EOM & Integrating...' : 'Derive Euler-Lagrange & Integrate'}
              </button>
              {lagErr && <div style={{ color: '#ef4444', fontSize: '0.84rem' }}>{lagErr}</div>}
            </div>

            {lagRes && (
              <div style={{ marginTop: '14px', display: 'flex', flexDirection: 'column', gap: '8px', borderTop: '1px solid var(--border)', paddingTop: '12px' }}>
                <div><strong>Euler-Lagrange Equations of Motion:</strong></div>
                {lagRes.eom_latex.map((eq, i) => (
                  <MathText key={i} latex={eq} displayMode />
                ))}
                <div><strong>Legendre Hamiltonian ℋ(q, p):</strong></div>
                <MathText latex={`\\mathcal{H} = ${lagRes.hamiltonian_latex}`} displayMode />
                <div><strong>Conjugate Momenta:</strong></div>
                {lagRes.momenta_latex.map((m, i) => (
                  <MathText key={i} latex={m} />
                ))}
                {lagRes.conserved_latex.length > 0 && (
                  <div style={{ padding: '8px 10px', borderRadius: '8px', background: 'rgba(16,185,129,0.12)' }}>
                    <strong style={{ color: '#10b981', display: 'block', marginBottom: '4px' }}>
                      Noether Cyclic Symmetries ({lagRes.cyclic_coords.join(', ')}):
                    </strong>
                    {lagRes.conserved_latex.map((c, i) => (
                      <MathText key={i} latex={c} />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="pod-card" style={{ padding: '16px' }}>
            {lagTrajPod ? (
              <PlotlyChart pod={lagTrajPod} darkMode={darkMode} />
            ) : (
              <p style={{ color: 'var(--text-secondary)' }}>Enter a Lagrangian to integrate generalized trajectories.</p>
            )}
          </div>
        </div>
      )}

      {subTab === 'schrodinger' && (
        <div className="frontier-two-col">
          <div className="pod-card" style={{ padding: '16px' }}>
            <h3 style={{ marginTop: 0, marginBottom: '10px', fontSize: '0.98rem' }}>Arbitrary 1D Potential V(x) Eigensolver</h3>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '12px' }}>
              {SCHROD_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="btn-secondary-sm"
                  onClick={() => {
                    setPotTxt(p.potential);
                    setXMin(p.xmin);
                    setXMax(p.xmax);
                    runSchrodinger(p.potential, p.xmin, p.xmax);
                  }}
                >
                  {p.name}
                </button>
              ))}
            </div>

            <div style={{ display: 'grid', gap: '10px' }}>
              <label style={{ fontSize: '0.84rem' }}>
                Potential Energy V(x):
                <input type="text" value={potTxt} onChange={(e) => setPotTxt(e.target.value)} style={{ width: '100%', padding: '7px', marginTop: '3px', borderRadius: '8px', border: '1px solid var(--border)', fontFamily: 'monospace' }} />
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <label style={{ fontSize: '0.84rem' }}>
                  x_min:
                  <input type="number" step={0.5} value={xMin} onChange={(e) => setXMin(Number(e.target.value))} style={{ width: '100%', padding: '6px' }} />
                </label>
                <label style={{ fontSize: '0.84rem' }}>
                  x_max:
                  <input type="number" step={0.5} value={xMax} onChange={(e) => setXMax(Number(e.target.value))} style={{ width: '100%', padding: '6px' }} />
                </label>
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  disabled={schLoading}
                  onClick={() => runSchrodinger(potTxt, xMin, xMax)}
                  style={{ flex: 1, padding: '9px', borderRadius: '8px', border: 'none', background: '#6366f1', color: '#fff', fontWeight: 700, cursor: schLoading ? 'wait' : 'pointer' }}
                >
                  {schLoading ? 'Diagonalizing H...' : 'Solve Eigenvalues (SciPy)'}
                </button>
                <button type="button" className="btn-secondary-sm" onClick={() => setShowProbDensity((s) => !s)}>
                  {showProbDensity ? 'Show ψₙ(x)' : 'Show |ψₙ(x)|²'}
                </button>
              </div>
              {schErr && <div style={{ color: '#ef4444', fontSize: '0.84rem' }}>{schErr}</div>}
            </div>

            {schRes && (
              <div style={{ marginTop: '14px' }}>
                <MathText latex={`V(x) = ${schRes.potential_latex}`} displayMode />
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: '8px', marginTop: '8px' }}>
                  {schRes.states.map((st) => (
                    <div key={st.n} className="kpi-chip">
                      <span>Level n = {st.n}</span>
                      <strong>E_{st.n} = {st.energy.toFixed(4)}</strong>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="pod-card" style={{ padding: '16px' }}>
            {schPod ? (
              <PlotlyChart pod={schPod} darkMode={darkMode} />
            ) : (
              <p style={{ color: 'var(--text-secondary)' }}>Enter V(x) to compute eigenstates.</p>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
