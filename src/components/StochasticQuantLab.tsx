import React, { useMemo, useState } from 'react';
import { MathText } from './MathText';
import { PlotlyChart } from './PlotlyChart';
import { Pod } from '../types';
import {
  blackScholesGreeks,
  buildOptionSurface,
  SdeModelKind,
  simulateSdeEnsemble,
} from '../utils/stochasticQuant';

interface StochasticQuantLabProps {
  darkMode: boolean;
}

export const StochasticQuantLab: React.FC<StochasticQuantLabProps> = ({ darkMode }) => {
  const [tab, setTab] = useState<'sde' | 'options'>('sde');

  // SDE parameters
  const [model, setModel] = useState<SdeModelKind>('gbm');
  const [muTheta, setMuTheta] = useState(0.22);
  const [sigmaSde, setSigmaSde] = useState(0.35);
  const [x0, setX0] = useState(1.0);

  // Black-Scholes parameters
  const [isCall, setIsCall] = useState(true);
  const [spot, setSpot] = useState(105);
  const [strike, setStrike] = useState(100);
  const [vol, setVol] = useState(0.28);
  const [rate, setRate] = useState(0.045);
  const [maturity, setMaturity] = useState(1.0);

  const ensemble = useMemo(
    () => simulateSdeEnsemble(model, muTheta, sigmaSde, x0, 2.0, 420),
    [model, muTheta, sigmaSde, x0],
  );

  const greeks = useMemo(
    () => blackScholesGreeks(isCall, spot, strike, rate, vol, maturity),
    [isCall, maturity, rate, spot, strike, vol],
  );

  const surface = useMemo(
    () => buildOptionSurface(isCall, strike, rate, vol, maturity),
    [isCall, maturity, rate, strike, vol],
  );

  const pathsPod: Pod = useMemo(() => {
    const sampleTraces = ensemble.samplePaths.slice(0, 12).map((path, i) => ({
      type: 'scatter',
      mode: 'lines',
      showlegend: i === 0,
      name: 'Sample Paths',
      x: ensemble.tGrid,
      y: path,
      line: { color: darkMode ? 'rgba(56, 189, 248, 0.35)' : 'rgba(2, 132, 199, 0.32)', width: 1.3 },
    }));
    sampleTraces.push(
      {
        type: 'scatter',
        mode: 'lines',
        name: 'Ensemble Mean',
        x: ensemble.tGrid,
        y: ensemble.meanPath,
        line: { color: '#f59e0b', width: 2.8 },
      } as unknown as (typeof sampleTraces)[0],
      {
        type: 'scatter',
        mode: 'lines',
        name: '10th–90th Pct',
        x: ensemble.tGrid,
        y: ensemble.p90Path,
        line: { color: '#ef4444', dash: 'dot', width: 1.7 },
      } as unknown as (typeof sampleTraces)[0],
      {
        type: 'scatter',
        mode: 'lines',
        showlegend: false,
        name: 'P10',
        x: ensemble.tGrid,
        y: ensemble.p10Path,
        line: { color: '#ef4444', dash: 'dot', width: 1.7 },
      } as unknown as (typeof sampleTraces)[0],
    );
    return {
      id: 'sde-paths',
      title: 'Itô Euler-Maruyama Monte Carlo Ensemble (420 Paths)',
      type: 'plotly',
      plot_kind: '2d',
      data: sampleTraces,
      layout: {
        height: 310,
        margin: { l: 48, r: 20, t: 22, b: 36 },
        xaxis: { title: 'Time t' },
        yaxis: { title: 'State X(t)' },
      },
    };
  }, [darkMode, ensemble]);

  const fpPod: Pod = useMemo(
    () => ({
      id: 'sde-fokker',
      title: 'Terminal Density vs Analytical Fokker-Planck Solution',
      type: 'plotly',
      plot_kind: '2d',
      data: [
        {
          type: 'bar',
          name: 'Monte Carlo Histogram',
          x: ensemble.histCenters,
          y: ensemble.histDensity,
          marker: { color: 'rgba(99, 102, 241, 0.55)' },
        },
        {
          type: 'scatter',
          mode: 'lines',
          name: 'Fokker-Planck PDF',
          x: ensemble.histCenters,
          y: ensemble.fokkerPlanckCurve,
          line: { color: '#ec4899', width: 2.6 },
        },
      ],
      layout: {
        height: 270,
        margin: { l: 48, r: 20, t: 22, b: 36 },
        xaxis: { title: 'Terminal Value X(T)' },
        yaxis: { title: 'Probability Density p(x, T)' },
      },
    }),
    [ensemble],
  );

  const surfacePod: Pod = useMemo(
    () => ({
      id: 'bs-surface',
      title: `Black-Scholes ${isCall ? 'Call' : 'Put'} Valuation Surface V(S, τ)`,
      type: 'plotly',
      plot_kind: '3d',
      data: [
        {
          type: 'surface',
          x: surface.spots,
          y: surface.times,
          z: surface.pricesZ,
          colorscale: darkMode ? 'Viridis' : 'YlGnBu',
        },
      ],
      layout: {
        height: 410,
        margin: { l: 10, r: 10, t: 24, b: 10 },
        scene: {
          xaxis: { title: 'Spot S' },
          yaxis: { title: 'Time to Expiry τ' },
          zaxis: { title: 'Price V' },
        },
      },
    }),
    [darkMode, isCall, surface],
  );

  return (
    <section className="topic-page" style={{ animation: 'fadeIn 0.25s ease' }}>
      <div className="topic-hero-banner" style={{ borderLeft: '4px solid #f59e0b' }}>
        <div>
          <span className="topic-category-label" style={{ color: '#f59e0b' }}>
            Stochastic Processes &amp; Quantitative Finance
          </span>
          <h1 className="topic-title-main">Stochastic Calculus &amp; Black-Scholes Studio</h1>
          <p className="topic-subtitle-text">
            Simulate multi-path Itô SDE ensembles against Fokker-Planck probability densities, or explore 3D Black-Scholes option surfaces and analytical Greeks (Δ, Γ, Θ, ν, ρ).
          </p>
        </div>
        <div className="topic-header-actions" style={{ display: 'flex', gap: '8px' }}>
          <button type="button" className={`filter-pill ${tab === 'sde' ? 'active' : ''}`} onClick={() => setTab('sde')}>
            Itô SDE &amp; Fokker-Planck
          </button>
          <button type="button" className={`filter-pill ${tab === 'options' ? 'active' : ''}`} onClick={() => setTab('options')}>
            Black-Scholes Surface &amp; Greeks
          </button>
        </div>
      </div>

      {tab === 'sde' ? (
        <div className="frontier-two-col">
          <div className="pod-card" style={{ padding: '16px' }}>
            <h3 style={{ marginTop: 0, marginBottom: '10px', fontSize: '0.98rem' }}>SDE Dynamics &amp; Volatility Controls</h3>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '12px' }}>
              <button type="button" className={`filter-pill ${model === 'gbm' ? 'active' : ''}`} onClick={() => { setModel('gbm'); setX0(1.0); setMuTheta(0.22); setSigmaSde(0.35); }}>
                Geometric Brownian Motion
              </button>
              <button type="button" className={`filter-pill ${model === 'ou' ? 'active' : ''}`} onClick={() => { setModel('ou'); setX0(-1.2); setMuTheta(1.8); setSigmaSde(0.45); }}>
                Ornstein-Uhlenbeck
              </button>
              <button type="button" className={`filter-pill ${model === 'kramers' ? 'active' : ''}`} onClick={() => { setModel('kramers'); setX0(-0.8); setMuTheta(1.0); setSigmaSde(0.68); }}>
                Kramers Double Well
              </button>
            </div>

            <div style={{ marginBottom: '12px' }}>
              {model === 'gbm' && <MathText latex="dS_t = \mu S_t\,dt + \sigma S_t\,dW_t" displayMode />}
              {model === 'ou' && <MathText latex="dx_t = \theta(1 - x_t)\,dt + \sigma\,dW_t" displayMode />}
              {model === 'kramers' && <MathText latex="dx_t = (x_t - x_t^3)\,dt + \sigma\,dW_t" displayMode />}
            </div>

            <div style={{ display: 'grid', gap: '10px' }}>
              {model !== 'kramers' && (
                <label style={{ fontSize: '0.84rem' }}>
                  {model === 'gbm' ? 'Drift μ' : 'Mean-Reversion Rate θ'}: <strong>{muTheta.toFixed(2)}</strong>
                  <input type="range" min={-0.3} max={3.5} step={0.05} value={muTheta} onChange={(e) => setMuTheta(Number(e.target.value))} style={{ width: '100%' }} />
                </label>
              )}
              <label style={{ fontSize: '0.84rem' }}>
                Diffusion Volatility σ: <strong>{sigmaSde.toFixed(2)}</strong>
                <input type="range" min={0.05} max={1.1} step={0.03} value={sigmaSde} onChange={(e) => setSigmaSde(Number(e.target.value))} style={{ width: '100%' }} />
              </label>
              <label style={{ fontSize: '0.84rem' }}>
                Initial Condition x₀: <strong>{x0.toFixed(2)}</strong>
                <input type="range" min={model === 'gbm' ? 0.3 : -1.8} max={2.0} step={0.05} value={x0} onChange={(e) => setX0(Number(e.target.value))} style={{ width: '100%' }} />
              </label>
            </div>

            <div className="kpi-grid-3" style={{ marginTop: '12px' }}>
              <div className="kpi-chip"><span>E[X(T)]</span><strong>{ensemble.terminalMean}</strong></div>
              <div className="kpi-chip"><span>Std σ[X(T)]</span><strong>{ensemble.terminalStd}</strong></div>
              <div className="kpi-chip"><span>Paths</span><strong>420 Ensembles</strong></div>
            </div>

            <div style={{ marginTop: '14px' }}>
              <PlotlyChart pod={fpPod} darkMode={darkMode} />
            </div>
          </div>

          <div className="pod-card" style={{ padding: '16px' }}>
            <PlotlyChart pod={pathsPod} darkMode={darkMode} />
          </div>
        </div>
      ) : (
        <div className="frontier-two-col">
          <div className="pod-card" style={{ padding: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h3 style={{ margin: 0, fontSize: '0.98rem' }}>Option Parameters &amp; Live Greeks</h3>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button type="button" className={`filter-pill ${isCall ? 'active' : ''}`} onClick={() => setIsCall(true)}>European Call</button>
                <button type="button" className={`filter-pill ${!isCall ? 'active' : ''}`} onClick={() => setIsCall(false)}>European Put</button>
              </div>
            </div>

            <MathText
              latex="\frac{\partial V}{\partial t} + \frac{1}{2}\sigma^2 S^2 \frac{\partial^2 V}{\partial S^2} + r S \frac{\partial V}{\partial S} - r V = 0"
              displayMode
            />

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '12px' }}>
              <label style={{ fontSize: '0.84rem' }}>
                Spot Price S: <strong>${spot}</strong>
                <input type="range" min={50} max={160} step={1} value={spot} onChange={(e) => setSpot(Number(e.target.value))} style={{ width: '100%' }} />
              </label>
              <label style={{ fontSize: '0.84rem' }}>
                Strike K: <strong>${strike}</strong>
                <input type="range" min={60} max={150} step={2} value={strike} onChange={(e) => setStrike(Number(e.target.value))} style={{ width: '100%' }} />
              </label>
              <label style={{ fontSize: '0.84rem' }}>
                Implied Vol σ: <strong>{(vol * 100).toFixed(0)}%</strong>
                <input type="range" min={0.05} max={0.8} step={0.01} value={vol} onChange={(e) => setVol(Number(e.target.value))} style={{ width: '100%' }} />
              </label>
              <label style={{ fontSize: '0.84rem' }}>
                Risk-Free Rate r: <strong>{(rate * 100).toFixed(1)}%</strong>
                <input type="range" min={0} max={0.12} step={0.005} value={rate} onChange={(e) => setRate(Number(e.target.value))} style={{ width: '100%' }} />
              </label>
              <label style={{ fontSize: '0.84rem', gridColumn: '1 / -1' }}>
                Time to Expiry T: <strong>{maturity.toFixed(2)} yr</strong>
                <input type="range" min={0.05} max={3.0} step={0.05} value={maturity} onChange={(e) => setMaturity(Number(e.target.value))} style={{ width: '100%' }} />
              </label>
            </div>

            <div className="kpi-grid-3" style={{ marginTop: '14px' }}>
              <div className="kpi-chip"><span>Fair Price V</span><strong style={{ color: '#10b981' }}>${greeks.price.toFixed(2)}</strong></div>
              <div className="kpi-chip"><span>Delta Δ</span><strong>{greeks.delta}</strong></div>
              <div className="kpi-chip"><span>Gamma Γ</span><strong>{greeks.gamma}</strong></div>
              <div className="kpi-chip"><span>Vega ν (1%)</span><strong>{greeks.vega}</strong></div>
              <div className="kpi-chip"><span>Theta Θ (/day)</span><strong>{greeks.thetaDay}</strong></div>
              <div className="kpi-chip"><span>Rho ρ (1%)</span><strong>{greeks.rho}</strong></div>
            </div>
          </div>

          <div className="pod-card" style={{ padding: '16px' }}>
            <PlotlyChart pod={surfacePod} darkMode={darkMode} />
          </div>
        </div>
      )}
    </section>
  );
};
