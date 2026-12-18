import React, { useMemo, useState } from 'react';
import { MathText } from './MathText';
import { PlotlyChart } from './PlotlyChart';
import { Pod } from '../types';
import {
  computeMarkowitzFrontier,
  LpConstraint,
  runEdmondsKarp,
  solve2dSimplexLp,
} from '../utils/convexOpt';

interface ConvexSimplexLabProps {
  darkMode: boolean;
}

export const ConvexSimplexLab: React.FC<ConvexSimplexLabProps> = ({ darkMode }) => {
  const [subTab, setSubTab] = useState<'simplex' | 'markowitz' | 'maxflow'>('simplex');

  // Simplex LP controls
  const [c1, setC1] = useState(5);
  const [c2, setC2] = useState(4);
  const [rhs1, setRhs1] = useState(24);
  const [rhs2, setRhs2] = useState(18);
  const [pivotIdx, setPivotIdx] = useState(99);

  // Markowitz controls
  const [volScale, setVolScale] = useState(1.0);
  const [rfPct, setRfPct] = useState(3.5);

  // Max-flow controls
  const [bridgeCap, setBridgeCap] = useState(5);
  const [topOutCap, setTopOutCap] = useState(14);

  const constraints: LpConstraint[] = useMemo(
    () => [
      { a: 6, b: 4, rhs: rhs1, label: `6x + 4y ≤ ${rhs1}` },
      { a: 1, b: 2, rhs: rhs2, label: `x + 2y ≤ ${rhs2}` },
      { a: 1, b: 0, rhs: 3.5, label: 'x ≤ 3.5' },
    ],
    [rhs1, rhs2],
  );

  const simplex = useMemo(() => solve2dSimplexLp(c1, c2, constraints), [c1, c2, constraints]);
  const activeStep = simplex.steps[Math.min(pivotIdx, simplex.steps.length - 1)];

  const markowitz = useMemo(() => computeMarkowitzFrontier(volScale, rfPct), [rfPct, volScale]);
  const maxFlow = useMemo(() => runEdmondsKarp(bridgeCap, topOutCap), [bridgeCap, topOutCap]);

  const simplexPod: Pod = useMemo(() => {
    const px = simplex.polyVertices.map((p) => p.x);
    const py = simplex.polyVertices.map((p) => p.y);
    if (px.length > 0) {
      px.push(px[0]);
      py.push(py[0]);
    }
    return {
      id: 'lp-polytope',
      title: 'Feasible Polytope & Simplex Vertex Walk',
      type: 'plotly',
      plot_kind: '2d',
      data: [
        {
          type: 'scatter',
          mode: 'lines',
          fill: 'toself',
          name: 'Feasible Region',
          x: px,
          y: py,
          fillcolor: 'rgba(99, 102, 241, 0.16)',
          line: { color: '#6366f1', width: 2 },
        },
        {
          type: 'scatter',
          mode: 'lines+markers',
          name: 'Simplex Pivot Path',
          x: simplex.steps.map((s) => s.x),
          y: simplex.steps.map((s) => s.y),
          line: { color: '#f59e0b', width: 2.2, dash: 'dot' },
          marker: { color: '#f59e0b', size: 8 },
        },
        {
          type: 'scatter',
          mode: 'markers',
          name: `Active Vertex (${activeStep.x}, ${activeStep.y})`,
          x: [activeStep.x],
          y: [activeStep.y],
          marker: { color: '#ef4444', size: 13 },
        },
      ],
      layout: {
        height: 330,
        margin: { l: 48, r: 20, t: 22, b: 40 },
        xaxis: { title: 'Decision x₁', range: [0, 5.5] },
        yaxis: { title: 'Decision x₂', range: [0, 7] },
      },
    };
  }, [activeStep, simplex]);

  const markowitzPod: Pod = useMemo(
    () => ({
      id: 'markowitz-frontier',
      title: 'Markowitz Mean-Variance Efficient Frontier',
      type: 'plotly',
      plot_kind: '2d',
      data: [
        {
          type: 'scatter',
          mode: 'lines',
          name: 'Minimum-Variance Bullet',
          x: markowitz.frontierRiskPct,
          y: markowitz.frontierReturnPct,
          line: { color: '#10b981', width: 3 },
        },
        {
          type: 'scatter',
          mode: 'markers',
          name: 'Min Variance (MVP)',
          x: [markowitz.mvpRiskPct],
          y: [markowitz.mvpReturnPct],
          marker: { color: '#3b82f6', size: 11 },
        },
        {
          type: 'scatter',
          mode: 'markers',
          name: 'Max Sharpe Tangency',
          x: [markowitz.tangencyRiskPct],
          y: [markowitz.tangencyReturnPct],
          marker: { color: '#ef4444', size: 12, symbol: 'star' },
        },
      ],
      layout: {
        height: 330,
        margin: { l: 50, r: 20, t: 22, b: 40 },
        xaxis: { title: 'Portfolio Volatility σ (%)' },
        yaxis: { title: 'Expected Return E[R] (%)' },
      },
    }),
    [markowitz],
  );

  // Network layout coordinates for clean SVG drawing
  const netCoords: Record<number, { x: number; y: number }> = {
    0: { x: 65, y: 145 },
    1: { x: 185, y: 65 },
    2: { x: 185, y: 225 },
    3: { x: 335, y: 65 },
    4: { x: 335, y: 225 },
    5: { x: 455, y: 145 },
  };

  return (
    <section className="topic-page" style={{ animation: 'fadeIn 0.25s ease' }}>
      <div className="topic-hero-banner" style={{ borderLeft: '4px solid #3b82f6' }}>
        <div>
          <span className="topic-category-label" style={{ color: '#3b82f6' }}>
            Operations Research, Portfolio Optimization &amp; Graph Flows
          </span>
          <h1 className="topic-title-main">Convex Optimization, Simplex LP &amp; Max-Flow Lab</h1>
          <p className="topic-subtitle-text">
            Step through Simplex tableau pivots along feasible polytopes with dual shadow prices, compute Markowitz efficient frontiers via KKT covariance inversion, or trace Edmonds-Karp Max-Flow / Min-Cut cuts.
          </p>
        </div>
        <div className="topic-header-actions" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" className={`filter-pill ${subTab === 'simplex' ? 'active' : ''}`} onClick={() => setSubTab('simplex')}>
            Simplex LP &amp; Polytope
          </button>
          <button type="button" className={`filter-pill ${subTab === 'markowitz' ? 'active' : ''}`} onClick={() => setSubTab('markowitz')}>
            Markowitz Frontier
          </button>
          <button type="button" className={`filter-pill ${subTab === 'maxflow' ? 'active' : ''}`} onClick={() => setSubTab('maxflow')}>
            Edmonds-Karp Max-Flow
          </button>
        </div>
      </div>

      {subTab === 'simplex' && (
        <div className="frontier-two-col">
          <div className="pod-card" style={{ padding: '16px' }}>
            <h3 style={{ marginTop: 0, marginBottom: '8px', fontSize: '0.98rem' }}>Linear Program &amp; Shadow Prices</h3>
            <MathText latex={`\\max\\; z = ${c1}x + ${c2}y \\quad\\text{s.t. } 6x + 4y \\le ${rhs1},\\; x + 2y \\le ${rhs2},\\; x \\le 3.5`} displayMode />

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '10px' }}>
              <label style={{ fontSize: '0.82rem' }}>Objective c₁: <strong>{c1}</strong><input type="range" min={1} max={10} value={c1} onChange={(e) => setC1(Number(e.target.value))} style={{ width: '100%' }} /></label>
              <label style={{ fontSize: '0.82rem' }}>Objective c₂: <strong>{c2}</strong><input type="range" min={1} max={10} value={c2} onChange={(e) => setC2(Number(e.target.value))} style={{ width: '100%' }} /></label>
              <label style={{ fontSize: '0.82rem' }}>Resource RHS₁: <strong>{rhs1}</strong><input type="range" min={12} max={34} value={rhs1} onChange={(e) => setRhs1(Number(e.target.value))} style={{ width: '100%' }} /></label>
              <label style={{ fontSize: '0.82rem' }}>Resource RHS₂: <strong>{rhs2}</strong><input type="range" min={8} max={24} value={rhs2} onChange={(e) => setRhs2(Number(e.target.value))} style={{ width: '100%' }} /></label>
            </div>

            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '12px' }}>
              {simplex.steps.map((st) => (
                <button
                  key={st.iter}
                  type="button"
                  className={`filter-pill ${activeStep.iter === st.iter ? 'active' : ''}`}
                  onClick={() => setPivotIdx(st.iter)}
                >
                  Step {st.iter}: z={st.z}
                </button>
              ))}
            </div>

            <div className="kpi-grid-3" style={{ marginTop: '12px' }}>
              <div className="kpi-chip"><span>Optimum (x*, y*)</span><strong>({simplex.optX}, {simplex.optY})</strong></div>
              <div className="kpi-chip"><span>Max Profit z*</span><strong style={{ color: '#10b981' }}>{simplex.optZ}</strong></div>
              <div className="kpi-chip"><span>Shadow Prices y*</span><strong>[{simplex.shadowPrices.join(', ')}]</strong></div>
            </div>
          </div>

          <div className="pod-card" style={{ padding: '16px' }}>
            <PlotlyChart pod={simplexPod} darkMode={darkMode} />
          </div>
        </div>
      )}

      {subTab === 'markowitz' && (
        <div className="frontier-two-col">
          <div className="pod-card" style={{ padding: '16px' }}>
            <h3 style={{ marginTop: 0, marginBottom: '8px', fontSize: '0.98rem' }}>3-Asset Quadratic KKT Frontier (Equities / Bonds / Gold)</h3>
            <MathText latex="\min_{w}\; w^\top \Sigma w \qquad\text{s.t. } w^\top \mu = R_p,\; w^\top \mathbf{1} = 1" displayMode />

            <div style={{ display: 'grid', gap: '10px', marginTop: '12px' }}>
              <label style={{ fontSize: '0.84rem' }}>
                Market Volatility Regime Scale: <strong>{volScale.toFixed(2)}×</strong>
                <input type="range" min={0.6} max={1.8} step={0.05} value={volScale} onChange={(e) => setVolScale(Number(e.target.value))} style={{ width: '100%' }} />
              </label>
              <label style={{ fontSize: '0.84rem' }}>
                Risk-Free T-Bill Rate r_f: <strong>{rfPct.toFixed(1)}%</strong>
                <input type="range" min={0.5} max={5.5} step={0.25} value={rfPct} onChange={(e) => setRfPct(Number(e.target.value))} style={{ width: '100%' }} />
              </label>
            </div>

            <div className="kpi-grid-3" style={{ marginTop: '14px' }}>
              <div className="kpi-chip"><span>MVP Risk / Ret</span><strong>{markowitz.mvpRiskPct}% / {markowitz.mvpReturnPct}%</strong></div>
              <div className="kpi-chip"><span>Max Sharpe Ratio</span><strong style={{ color: '#ef4444' }}>{markowitz.sharpeMax}</strong></div>
              <div className="kpi-chip"><span>Tangency Weights</span><strong>{markowitz.tangencyWeightsPct.map((w) => `${w}%`).join(' / ')}</strong></div>
            </div>
          </div>

          <div className="pod-card" style={{ padding: '16px' }}>
            <PlotlyChart pod={markowitzPod} darkMode={darkMode} />
          </div>
        </div>
      )}

      {subTab === 'maxflow' && (
        <div className="frontier-two-col">
          <div className="pod-card" style={{ padding: '16px' }}>
            <h3 style={{ marginTop: 0, marginBottom: '10px', fontSize: '0.98rem' }}>Edmonds-Karp Network Max-Flow / Min-Cut</h3>
            <div style={{ display: 'grid', gap: '10px', marginBottom: '12px' }}>
              <label style={{ fontSize: '0.84rem' }}>
                Cross-Bridge Capacity (B → A): <strong>{bridgeCap}</strong>
                <input type="range" min={1} max={18} value={bridgeCap} onChange={(e) => setBridgeCap(Number(e.target.value))} style={{ width: '100%' }} />
              </label>
              <label style={{ fontSize: '0.84rem' }}>
                Upper Sink Capacity (C → T): <strong>{topOutCap}</strong>
                <input type="range" min={4} max={24} value={topOutCap} onChange={(e) => setTopOutCap(Number(e.target.value))} style={{ width: '100%' }} />
              </label>
            </div>

            <div className="kpi-grid-3" style={{ marginBottom: '12px' }}>
              <div className="kpi-chip"><span>Max Flow = Min Cut</span><strong style={{ color: '#10b981' }}>{maxFlow.maxFlow} units</strong></div>
              <div className="kpi-chip"><span>Source Side S</span><strong>{maxFlow.minCutNodesS.map((i) => maxFlow.nodes[i]).join(', ')}</strong></div>
              <div className="kpi-chip"><span>Augmenting Paths</span><strong>{maxFlow.augmentingLog.length} BFS steps</strong></div>
            </div>

            <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <strong>BFS Augmenting Path Log:</strong>
              {maxFlow.augmentingLog.map((ln, idx) => (
                <code key={idx}>{ln}</code>
              ))}
            </div>
          </div>

          <div className="canvas-stage-card">
            <strong style={{ display: 'block', marginBottom: '8px' }}>Flow Saturation &amp; Dashed Red Min-Cut Boundaries</strong>
            <svg viewBox="0 0 520 290" style={{ width: '100%', height: 'auto', borderRadius: '10px', background: darkMode ? '#090d16' : '#f8fafc', border: '1px solid var(--border)' }}>
              {maxFlow.edges.map((e) => {
                const p1 = netCoords[e.u];
                const p2 = netCoords[e.v];
                const mx = (p1.x + p2.x) * 0.5;
                const my = (p1.y + p2.y) * 0.5;
                return (
                  <g key={e.id}>
                    <line
                      x1={p1.x}
                      y1={p1.y}
                      x2={p2.x}
                      y2={p2.y}
                      stroke={e.inCut ? '#ef4444' : e.flow === e.cap ? '#10b981' : '#3b82f6'}
                      strokeWidth={e.flow > 0 ? 3.2 : 1.6}
                      strokeDasharray={e.inCut ? '6 4' : undefined}
                    />
                    <rect x={mx - 20} y={my - 10} width={40} height={18} rx={4} fill={darkMode ? '#1e293b' : '#ffffff'} stroke="var(--border)" />
                    <text x={mx} y={my + 3} textAnchor="middle" fontSize="11" fontWeight="700" fill={darkMode ? '#e2e8f0' : '#0f172a'}>
                      {e.flow}/{e.cap}
                    </text>
                  </g>
                );
              })}
              {maxFlow.nodes.map((lbl, idx) => {
                const p = netCoords[idx];
                const inS = maxFlow.minCutNodesS.includes(idx);
                return (
                  <g key={lbl}>
                    <circle cx={p.x} cy={p.y} r={20} fill={inS ? '#3b82f6' : '#8b5cf6'} stroke="#ffffff" strokeWidth={2} />
                    <text x={p.x} y={p.y + 4} textAnchor="middle" fontSize="13" fontWeight="700" fill="#ffffff">
                      {lbl}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      )}
    </section>
  );
};
